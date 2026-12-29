import { WorkflowEntrypoint, type StepOptions, type WorkflowEvent, type WorkflowStep } from 'cloudflare:workers'
import { NonRetryableError } from 'cloudflare:workflows'
import {
  NEWS_PER_RUN,
  rankPicks,
  type NewsCandidate,
  type NewsDraft,
  type NewsFeed,
  type NewsItem,
  type NewsRun,
  type NewsRunItem,
  type NewsVote,
} from '../src/lib/news-api.ts'
import { JUDGES } from '../src/lib/studio-api.ts'
import { decide, isLiked, runTournament, shuffle, type Tournament } from '../src/lib/tournament.ts'
import type { AiBinding } from './consultant.ts'
import { loadArticle, loadFeed, sourceName } from './news-feed.ts'
import { checkPicture, drawPicture, improvePicturePrompt, votePicture } from './news-picture.ts'
import { publishNews, readNewsIndex, readNewsPhoto, readNewsSettings, saveNewsPhoto, saveNewsRun } from './news-store.ts'
import { checkText, findRepeats, pickNews, retell, type WrittenDraft } from './news-text.ts'
import type { PhotoKv } from './photo-store.ts'

interface NewsEnv {
  AI: AiBinding
  PHOTOS: PhotoKv
}

/**
 * A run is a chain of small workflows, because a free Worker has a limit of requests per instance:
 * collect → text of news 1 → picture of news 1 → text of news 2 → … The run itself travels along the chain,
 * KV only gets copies for the studio page.
 */
type Link =
  | { phase: 'text'; run: NewsRun; position: number }
  | { phase: 'picture'; run: NewsRun; position: number; drafts: NewsDraft[]; scene: string; english: string }
/** The first link: from the studio button, or from the schedule with nothing useful inside. */
type Params = Link | { phase: 'collect'; trigger: 'button' } | undefined

export interface NewsStarter {
  create(options: { id?: string; params: Params }): Promise<unknown>
}

const MAX_DRAFTS = 3
/** Shorter pages are a paywall or a video: there is nothing to retell. */
const MIN_ARTICLE_LENGTH = 300

const net: StepOptions = { retries: { limit: 1, delay: '3 seconds' }, timeout: '1 minute' }
const ai: StepOptions = { retries: { limit: 2, delay: '5 seconds', backoff: 'exponential' }, timeout: '2 minutes' }

const errorText = (error: unknown) => (error instanceof Error && error.message ? error.message : 'неизвестная ошибка').slice(0, 200)

/** Workers AI error code: the free neurons of the day are used up. */
const NO_QUOTA = /\b4006\b/
const NO_QUOTA_TEXT = 'Закончился дневной лимит моделей. Он обновится в 5:00 по Алматы, тогда запустите ещё раз.'

/** Built into the runtime; the TypeScript library does not know them yet. */
const toBase64 = (bytes: ArrayBuffer) => (new Uint8Array(bytes) as unknown as { toBase64(): string }).toBase64()
const fromBase64 = (value: string) => (Uint8Array as unknown as { fromBase64(value: string): Uint8Array<ArrayBuffer> }).fromBase64(value)

export class NewsWorkflow extends WorkflowEntrypoint<NewsEnv, Params> {
  async run(event: WorkflowEvent<Params>, step: WorkflowStep) {
    const { payload } = event
    if (payload?.phase === 'text') return this.write(payload, step)
    if (payload?.phase === 'picture') return this.illustrate(payload, step)
    return this.collect(payload?.phase === 'collect' ? 'button' : 'schedule', step)
  }

  private async save(run: NewsRun, step: WorkflowStep, name: string) {
    try {
      await step.do(`сохранить: ${name}`, net, () => saveNewsRun(this.env.PHOTOS, run))
    } catch (error) {
      // Only the copy for the studio page is late.
      console.error('news: run not saved', error)
    }
  }

  /** A step with a model: tried again after a failure, but not when the free neurons are used up. */
  private ask<T>(step: WorkflowStep, name: string, call: () => Promise<T>): Promise<T> {
    return step.do(name, ai, async () => {
      try {
        return await call()
      } catch (error) {
        throw NO_QUOTA.test(errorText(error)) ? new NonRetryableError(errorText(error)) : error
      }
    })
  }

  private async next(id: string, params: Link, step: WorkflowStep) {
    await step.do('следующее звено', net, async () => {
      const { NewsWorkflow: starter } = this.ctx.exports as { NewsWorkflow: NewsStarter }
      await starter.create({ id, params })
    })
  }

  private async collect(trigger: NewsRun['trigger'], step: WorkflowStep) {
    const kv = this.env.PHOTOS
    const { id, startedAt, settings, published } = await step.do('начало', net, async () => ({
      id: crypto.randomUUID(),
      startedAt: Date.now(),
      settings: await readNewsSettings(kv),
      published: (await readNewsIndex(kv)).map(({ title, url }) => ({ title, url })),
    }))
    const run: NewsRun = { id, trigger, startedAt, feeds: [], candidates: [], repeats: [], votes: [], queue: [], items: [] }
    await this.save(run, step, 'начало')

    const feeds = await Promise.all(
      settings.sources.map(async (url) => {
        const source = sourceName(url)
        try {
          return { source, items: await step.do(`лента ${url}`, net, () => loadFeed(url)) }
        } catch (error) {
          return { source, items: [], error: errorText(error) }
        }
      }),
    )
    run.feeds = feeds.map(({ source, items, error }): NewsFeed => ({ source, found: items.length, ...(error && { error }) }))
    const known = new Set(published.map(({ url }) => url))
    run.candidates = feeds
      .flatMap(({ source, items }) => items.filter(({ url }) => !known.has(url) && known.add(url)).map((item) => ({ ...item, source })))
      .map((item, index): NewsCandidate => ({ number: index + 1, ...item }))
    if (run.candidates.length < NEWS_PER_RUN) return this.finish(run, step, 'Свежих новостей меньше трёх, попробуйте позже.')

    try {
      const titles = published.slice(0, 30).map(({ title }) => title)
      run.repeats = await this.ask(step, 'повторы', () => findRepeats(this.env.AI, run.candidates, titles))
    } catch (error) {
      console.error('news: repeats not checked', error)
    }
    const repeated = new Set(run.repeats.map(({ number }) => number))
    const voted = run.candidates.filter(({ number }) => !repeated.has(number))
    await this.save(run, step, 'кандидаты')

    run.votes = await Promise.all(
      JUDGES.map(async ({ model, name }): Promise<NewsVote> => {
        try {
          // Every judge gets its own order and no sources.
          return { judge: name, picks: await this.ask(step, `голос ${name}`, () => pickNews(this.env.AI, model, settings.criteria, shuffle(voted))) }
        } catch (error) {
          return { judge: name, picks: [], error: errorText(error) }
        }
      }),
    )
    run.queue = rankPicks(run.votes)
    if (run.queue.length === 0) {
      const noQuota = run.votes.some(({ error }) => NO_QUOTA.test(error ?? ''))
      return this.finish(run, step, noQuota ? NO_QUOTA_TEXT : 'Ни один судья не проголосовал. Попробуйте ещё раз.')
    }
    await this.save(run, step, 'голоса')
    await this.next(`${run.id}-0-text`, { phase: 'text', run, position: 0 }, step)
  }

  private async write({ run, position }: Extract<Link, { phase: 'text' }>, step: WorkflowStep) {
    const candidate = run.candidates.find(({ number }) => number === run.queue[position])
    if (!candidate) return this.finish(run, step)
    const item: NewsRunItem = { number: candidate.number, status: 'text' }
    run.items.push(item)
    await this.save(run, step, 'пересказ')

    try {
      const article = await step.do('страница новости', net, () => loadArticle(candidate.url))
      const body = article.length >= MIN_ARTICLE_LENGTH ? article : candidate.summary
      if (body.length < MIN_ARTICLE_LENGTH) throw new Error('на странице источника слишком мало текста')
      const drafts: NewsDraft[] = []
      let written: WrittenDraft | undefined
      while (drafts.length < MAX_DRAFTS && (drafts.length === 0 || drafts[drafts.length - 1].problems.length > 0)) {
        const number = drafts.length + 1
        const last = drafts[drafts.length - 1]
        const draft = await this.ask(step, `пересказ ${number}`, () => retell(this.env.AI, candidate.title, body, last))
        const problems = await this.ask(step, `проверка пересказа ${number}`, () => checkText(this.env.AI, draft, `${candidate.title}\n${body}`))
        drafts.push({ title: draft.title, lead: draft.lead, paragraphs: draft.paragraphs, problems })
        written = draft
      }
      const last = drafts[drafts.length - 1]
      item.title = last.title
      if (!written || last.problems.length > 0) throw new Error(`после ${MAX_DRAFTS} попыток в пересказе есть то, чего нет в источнике: ${last.problems[0]}`)
      item.status = 'picture'
      await this.save(run, step, 'картинка')
      await this.next(`${run.id}-${position}-picture`, { phase: 'picture', run, position, drafts, scene: written.scene, english: written.english }, step)
    } catch (error) {
      item.status = 'skipped'
      item.note = errorText(error)
      await this.advance(run, position, step)
    }
  }

  private async illustrate({ run, position, drafts, scene, english }: Extract<Link, { phase: 'picture' }>, step: WorkflowStep) {
    const kv = this.env.PHOTOS
    const candidate = run.candidates.find(({ number }) => number === run.queue[position])
    const item = run.items[run.items.length - 1]
    if (!candidate || !item) return this.finish(run, step)
    const { title, lead, paragraphs } = drafts[drafts.length - 1]
    const news = `${title}. ${lead}`
    const load = async (id: string) => {
      const photo = await readNewsPhoto(kv, id)
      if (!photo) throw new Error('Картинка ещё не сохранилась')
      return toBase64(photo)
    }

    let tournament: Tournament | null = null
    try {
      tournament = await runTournament(
        scene,
        {
          draw: (next, label) =>
            this.ask(step, `${label}: рисунок`, async () => {
              const translation = next.english ?? english
              const version = { id: crypto.randomUUID(), prompt: next.prompt, translation, createdAt: Date.now() }
              await saveNewsPhoto(kv, version.id, fromBase64(await drawPicture(this.env.AI, translation)))
              return version
            }),
          check: (version, label) => this.ask(step, `${label}: проверка`, async () => checkPicture(this.env.AI, news, await load(version.id))),
          improve: (prompt, seen) =>
            this.ask(step, `${seen?.label ?? 'Б0'}: новый промпт`, async () =>
              improvePicturePrompt(this.env.AI, {
                news,
                prompt,
                picture: seen && (await load(seen.version.id)),
                problems: seen?.answers?.filter((answer) => !answer.ok) ?? [],
              }),
            ),
          vote: (model, versions, round) =>
            this.ask(step, `голос ${model}, тур ${round}`, async () =>
              votePicture(this.env.AI, model, news, await Promise.all(versions.map(({ id }) => load(id)))),
            ),
          isFatal: () => false,
          errorText,
        },
        () => {},
      )
    } catch (error) {
      item.note = `без картинки: ${errorText(error)}`
    }
    // Without votes the first picture the check liked is still better than none.
    const picture = tournament && (decide(tournament).winner ?? tournament.variants.find(isLiked) ?? tournament.variants[0])

    try {
      const { feeds, candidates, repeats, votes } = run
      const newsId = await step.do('публикация', net, async () => {
        const news: NewsItem = {
          id: `${run.id.slice(0, 8)}-${candidate.number}`,
          title,
          lead,
          paragraphs,
          photoId: picture?.version.id ?? null,
          publishedAt: Date.now(),
          source: candidate.source,
          url: candidate.url,
          number: candidate.number,
          path: { feeds, candidates, repeats, votes, drafts, tournament },
        }
        return (await publishNews(kv, news)) ? news.id : null
      })
      item.status = newsId ? 'published' : 'skipped'
      if (newsId) item.newsId = newsId
      else item.note = 'эта новость уже есть на сайте'
    } catch (error) {
      item.status = 'skipped'
      item.note = errorText(error)
    }
    await this.advance(run, position, step)
  }

  /** The next news, until three are published or the votes run out. */
  private async advance(run: NewsRun, position: number, step: WorkflowStep) {
    // Without the models the next news would only fail the same way.
    const last = run.items[run.items.length - 1]
    if (NO_QUOTA.test(last?.note ?? '')) {
      last.note = 'закончился дневной лимит моделей'
      return this.finish(run, step, NO_QUOTA_TEXT)
    }
    const published = run.items.filter(({ status }) => status === 'published').length
    if (published >= NEWS_PER_RUN || position + 1 >= run.queue.length) return this.finish(run, step)
    await this.next(`${run.id}-${position + 1}-text`, { phase: 'text', run, position: position + 1 }, step)
  }

  private async finish(run: NewsRun, step: WorkflowStep, error?: string) {
    run.finishedAt = await step.do('время конца', net, async () => Date.now())
    if (error) run.error = error
    await this.save(run, step, 'конец')
  }
}
