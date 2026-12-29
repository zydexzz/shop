import { CheckIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { Arrow, Node } from '@/components/graph/parts'
import { TournamentGraph } from '@/components/studio/TournamentGraph'
import { plural } from '@/lib/format'
import { countPicks, newsPhotoUrl, type NewsDraft, type NewsItem } from '@/lib/news-api'

function DraftNode({ draft, number }: { draft: NewsDraft; number: number }) {
  const { title, lead, paragraphs, problems } = draft
  return (
    <Node title={`Пересказ ${number}`}>
      <p className="font-semibold">{title}</p>
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold">Текст</summary>
        {[lead, ...paragraphs].map((text) => (
          <p key={text} className="mt-2">
            {text}
          </p>
        ))}
      </details>
      <div className="rounded-2xl bg-muted p-3 text-sm">
        {problems.length === 0 ? (
          <p className="flex gap-2">
            <CheckIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            Проверка: в пересказе нет ничего, чего нет в источнике.
          </p>
        ) : (
          <>
            <p className="font-semibold">Проверка нашла проблемы:</p>
            <ul className="mt-1 grid gap-1">
              {problems.map((problem) => (
                <li key={problem} className="flex gap-2">
                  <XIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
                  <span className="min-w-0">{problem}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Node>
  )
}

/** The whole way of one news: sources → candidates → votes → retelling and check → picture branches → winner. */
export function NewsGraph({ item }: { item: NewsItem }) {
  const { feeds, candidates, repeats, votes, drafts, tournament } = item.path
  const repeated = new Map(repeats.map(({ number, reason }) => [number, reason]))
  const titleOf = (number: number) => candidates.find((candidate) => candidate.number === number)?.title
  const working = votes.filter(({ picks }) => picks.length > 0).length

  return (
    <div className="[overflow-wrap:anywhere]">
      <Node title="Источники">
        <ul className="flex flex-wrap justify-center gap-2 text-sm">
          {feeds.map(({ source, found, error }) => (
            <li key={source} className={cn('rounded-full bg-muted px-3 py-1', error && 'text-destructive')}>
              {source}: {error ?? found}
            </li>
          ))}
        </ul>
      </Node>
      <Arrow>Свежее за двое суток, чего ещё нет на сайте</Arrow>

      <Node title={`Кандидаты: ${candidates.length} ${plural(candidates.length, ['новость', 'новости', 'новостей'])}`}>
        <details className="text-sm">
          <summary className="cursor-pointer text-center font-semibold">Показать список</summary>
          <ol className="mt-2 grid gap-1.5">
            {candidates.map(({ number, title, url, source }) => (
              <li key={number} className={cn(number === item.number && 'font-semibold')}>
                № {number}.{' '}
                <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-3">
                  {title}
                </a>{' '}
                <span className="text-muted-foreground">
                  ({source}){repeated.has(number) && ` — повтор: ${repeated.get(number)}`}
                </span>
              </li>
            ))}
          </ol>
        </details>
      </Node>
      <Arrow>{repeats.length > 0 && `Повторов убрано: ${repeats.length}. `}Судьи не видят, откуда новость</Arrow>

      <Node title="Отбор: каждая модель выбирает три новости">
        <ul className="grid gap-3 text-sm sm:grid-cols-3">
          {votes.map(({ judge, picks, error }) => (
            <li key={judge} className="rounded-2xl bg-muted p-3">
              <p className="mb-1 text-muted-foreground">{judge}</p>
              {error && <p className="text-destructive">Голоса нет: {error}</p>}
              <ol className="grid gap-2">
                {picks.map(({ number, reason }) => (
                  <li key={number} className={cn(number === item.number && '-mx-2 rounded-xl bg-primary px-2 py-1 text-primary-foreground')}>
                    <strong>
                      № {number}. {titleOf(number)}
                    </strong>
                    <br />
                    {reason}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      </Node>
      <Arrow>
        Эта новость, № {item.number}: голосов {countPicks(votes, item.number)} из {working}
      </Arrow>

      {drafts.map((draft, index) => (
        <div key={index}>
          {index > 0 && <Arrow>Модель переписывает и исправляет: {drafts[index - 1].problems.join('; ')}</Arrow>}
          <DraftNode draft={draft} number={index + 1} />
        </div>
      ))}
      <Arrow>По готовому тексту модель придумала, что показать на картинке</Arrow>

      {tournament ? (
        <TournamentGraph
          tournament={tournament}
          photo={{ name: item.title, url: newsPhotoUrl, wide: true }}
          titles={{ А: 'Ветка А: первый промпт', Б: 'Ветка Б: улучшенный' }}
          root={<Node title="Турнир картинок" className="mx-auto max-w-xs" />}
        />
      ) : (
        <Node title="Картинка не получилась">
          <p className="text-center text-sm text-muted-foreground">Новость вышла без неё.</p>
        </Node>
      )}
    </div>
  )
}
