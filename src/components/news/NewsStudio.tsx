import { useEffect, useState, type FormEvent } from 'react'
import { NewspaperIcon } from 'lucide-react'
import { Link } from '@/components/Link'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { formatDate, formatTime } from '@/lib/format'
import {
  countPicks,
  MAX_NEWS_SOURCES,
  MIN_NEWS_SOURCES,
  NEWS_PER_RUN,
  NEWS_SCHEDULE_TEXT,
  STUDIO_NEWS_ENDPOINT,
  STUDIO_NEWS_SETTINGS_ENDPOINT,
  type NewsRun,
  type NewsRunItem,
  type NewsSettings,
  type StudioNews,
} from '@/lib/news-api'
import { api, ApiError, errorText } from '@/lib/studio-client'

const POLL_MS = 10_000
/** An older run without an end was broken off. */
const RUN_MS = 20 * 60 * 1000

const isRunning = (run: NewsRun | undefined) => run !== undefined && !run.finishedAt && Date.now() - run.startedAt < RUN_MS

const statusText: Record<NewsRunItem['status'], string> = {
  text: 'пишу пересказ…',
  picture: 'рисую картинку…',
  published: 'на сайте',
  skipped: 'пропущена',
}

function RunCard({ run }: { run: NewsRun }) {
  const { startedAt, finishedAt, trigger, feeds, candidates, repeats, votes, items, error } = run
  return (
    <li className="grid gap-2 rounded-2xl bg-muted p-3 text-sm [overflow-wrap:anywhere]">
      <p className="font-semibold">
        {formatDate(startedAt)}, {formatTime(startedAt)}, {trigger === 'button' ? 'кнопкой' : 'по расписанию'}
        {finishedAt ? `, ${Math.max(1, Math.round((finishedAt - startedAt) / 60_000))} мин` : isRunning(run) ? ', идёт…' : ', оборвался'}
      </p>
      {candidates.length > 0 && (
        <p className="text-muted-foreground">
          Нашлось {candidates.length} (
          {feeds.map(({ source, found, error: problem }) => `${source}: ${problem ?? found}`).join(', ')}), повторов {repeats.length}
        </p>
      )}
      <ul className="grid gap-1.5">
        {items.map(({ number, status, title, newsId, note }) => (
          <li key={number}>
            {newsId ? (
              <Link to={`/news/${newsId}`} className="font-semibold underline underline-offset-3">
                {title}
              </Link>
            ) : (
              (title ?? candidates.find((candidate) => candidate.number === number)?.title)
            )}{' '}
            <span className="text-muted-foreground">
              — голосов {countPicks(votes, number)} из {votes.length}, {statusText[status]}
              {note && `: ${note}`}
            </span>
          </li>
        ))}
      </ul>
      {error && <p className="font-medium text-destructive">{error}</p>}
    </li>
  )
}

function NewsSettingsForm({ settings }: { settings: NewsSettings }) {
  const [criteria, setCriteria] = useState(settings.criteria.join('\n'))
  const [sources, setSources] = useState(settings.sources.join('\n'))
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)

  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setResult(null)
    try {
      const body: NewsSettings = { criteria: criteria.split('\n'), sources: sources.split('\n') }
      const saved = await api<NewsSettings>(STUDIO_NEWS_SETTINGS_ENDPOINT, body)
      setCriteria(saved.criteria.join('\n'))
      setSources(saved.sources.join('\n'))
      setResult({ ok: true, text: 'Сохранено. Подействует со следующего запуска.' })
    } catch (error) {
      setResult({ ok: false, text: errorText(error) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="grid gap-4">
      <div className="grid gap-1.5">
        <label htmlFor="news-criteria" className="text-sm font-semibold">
          Что интересно вашему покупателю
        </label>
        <Textarea id="news-criteria" value={criteria} aria-describedby="news-criteria-hint" onChange={(event) => setCriteria(event.target.value)} />
        <p id="news-criteria-hint" className="text-sm text-muted-foreground">
          3–4 строки. По ним три модели голосуют за новости.
        </p>
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="news-sources" className="text-sm font-semibold">
          Источники
        </label>
        <Textarea id="news-sources" value={sources} aria-describedby="news-sources-hint" onChange={(event) => setSources(event.target.value)} />
        <p id="news-sources-hint" className="text-sm text-muted-foreground">
          Ссылки на RSS-ленты сайтов, от {MIN_NEWS_SOURCES} до {MAX_NEWS_SOURCES}, по одной на строке. Пустое поле вернёт стандартные.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={busy}>
          {busy ? 'Сохраняю…' : 'Сохранить'}
        </Button>
        <p role="status" className={`text-sm font-medium ${result && !result.ok ? 'text-destructive' : ''}`}>
          {result?.text}
        </p>
      </div>
    </form>
  )
}

/** News in the studio: the start button, the last runs and the settings. */
export function NewsStudio({ onLocked }: { onLocked: () => void }) {
  const [data, setData] = useState<StudioNews | null>(null)
  const [error, setError] = useState('')
  /** Time of the click: the run shows up in KV with a delay. */
  const [startedAt, setStartedAt] = useState(0)

  const latest = data?.runs[0]
  const waiting = startedAt > 0 && !(latest && latest.startedAt > startedAt - 60_000)
  const running = waiting || isRunning(latest)

  useEffect(() => {
    let cancelled = false
    const load = () =>
      api<StudioNews>(STUDIO_NEWS_ENDPOINT).then(
        (loaded) => {
          if (!cancelled) setData(loaded)
        },
        (reason: unknown) => {
          if (cancelled) return
          if (reason instanceof ApiError && reason.status === 401) onLocked()
          else setError(errorText(reason))
        },
      )
    if (!data) void load()
    const timer = running ? setInterval(load, POLL_MS) : undefined
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [data, running, onLocked])

  async function start() {
    setError('')
    setStartedAt(Date.now())
    try {
      await api(STUDIO_NEWS_ENDPOINT, {})
    } catch (reason) {
      setStartedAt(0)
      if (reason instanceof ApiError && reason.status === 401) onLocked()
      else setError(errorText(reason))
    }
  }

  return (
    <details className="mb-4 rounded-3xl border bg-card p-4 sm:px-6">
      <summary className="cursor-pointer font-semibold">Новости{running && ': идёт запуск'}</summary>
      <div className="mt-4 grid gap-4">
        <p className="text-sm text-muted-foreground">
          Конвейер сам публикует до {NEWS_PER_RUN} новостей {NEWS_SCHEDULE_TEXT}. Кнопка запускает его сейчас и тратит столько же: до
          половины дневного лимита моделей. Вкладку можно закрыть.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={!data || running} onClick={start}>
            <NewspaperIcon aria-hidden="true" />
            {running ? 'Собираю…' : 'Собрать новости'}
          </Button>
          <Link to="/news" className="text-sm font-semibold underline underline-offset-3">
            Страница новостей
          </Link>
          <p role="status" className="text-sm font-medium text-destructive empty:hidden">
            {error}
          </p>
        </div>
        {data && data.runs.length > 0 && (
          <div className="grid gap-2">
            <h3 className="text-sm font-semibold">Последние запуски</h3>
            <ul className="grid max-h-96 gap-2 overflow-y-auto">
              {data.runs.map((run) => (
                <RunCard key={run.id} run={run} />
              ))}
            </ul>
          </div>
        )}
        {data && <NewsSettingsForm settings={data.settings} />}
      </div>
    </details>
  )
}
