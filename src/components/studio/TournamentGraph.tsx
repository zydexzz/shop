import type { ReactNode } from 'react'
import { TrophyIcon } from 'lucide-react'
import { Arrow, Fork, Line, Node } from '@/components/graph/parts'
import { countVotes, decide, isLiked, ranking, type BranchId, type Tournament, type Variant, type Vote } from '@/lib/tournament'
import { CheckAnswers } from './CheckAnswers'
import { ZoomPhoto } from './ZoomPhoto'

const branches: { id: BranchId; start: string }[] = [
  { id: 'А', start: 'Промпт как есть' },
  { id: 'Б', start: 'ИИ улучшает промпт' },
]

const votesText = (count: number) => `${count} ${count === 1 ? 'голос' : count > 1 && count < 5 ? 'голоса' : 'голосов'}`

interface PhotoView {
  /** What the pictures show, for their descriptions. */
  name: string
  url: (id: string) => string
  wide?: boolean
}

interface VariantNodeProps {
  variant: Variant
  votes: number
  winner: boolean
  /** The branch went on without the answers. */
  unchecked: boolean
  photo: PhotoView
}

function VariantNode({ variant, votes, winner, unchecked, photo }: VariantNodeProps) {
  const { label, version, prompt, answers } = variant
  return (
    <div className={`grid gap-2 rounded-3xl border bg-card p-2 sm:p-3 ${winner ? 'ring-3 ring-primary' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <h4 className="font-extrabold tracking-tight">{label}</h4>
        {votes > 0 && <p className="text-xs font-semibold sm:text-sm">{votesText(votes)}</p>}
      </div>
      <ZoomPhoto src={photo.url(version.id)} alt={`${photo.name}, вариант ${label}`} wide={photo.wide} />
      <details className="text-xs [overflow-wrap:anywhere] sm:text-sm">
        <summary className="cursor-pointer font-semibold">Промпт</summary>
        <p className="mt-1">{prompt}</p>
      </details>
      {answers && (
        <details className="text-xs sm:text-sm">
          <summary className="cursor-pointer font-semibold">
            {isLiked(variant)
              ? 'Проверка: всё хорошо'
              : `Проверка: «да» ${answers.filter((answer) => answer.ok).length} из ${answers.length}`}
          </summary>
          <div className="mt-2">
            <CheckAnswers answers={answers} />
          </div>
        </details>
      )}
      {unchecked && <p className="text-xs text-muted-foreground sm:text-sm">Проверка не ответила</p>}
    </div>
  )
}

function VoteNode({ vote }: { vote: Vote }) {
  return (
    <li className="rounded-2xl bg-muted p-3 text-sm [overflow-wrap:anywhere]">
      <p className="text-muted-foreground">
        {vote.judge}
        {vote.round === 2 && ', второй тур'}
      </p>
      {vote.winner ? (
        <p>
          <strong>За {vote.winner}.</strong> {vote.reason}
        </p>
      ) : (
        <p className="text-destructive">Голоса нет: {vote.error}</p>
      )}
    </li>
  )
}

interface TournamentGraphProps {
  tournament: Tournament
  photo: PhotoView
  /** The first node: the source photo, or the text a picture is drawn for. */
  root: ReactNode
  /** Branch titles; «А» draws by the first prompt, «Б» by the one a model improved. */
  titles?: Record<BranchId, string>
}

/** The way of a tournament from top to bottom: root, two branches, votes, winner. */
export function TournamentGraph({ tournament, photo, root, titles = { А: 'Ветка А: ваш промпт', Б: 'Ветка Б: промпт ИИ' } }: TournamentGraphProps) {
  const { variants, votes, stops, finished } = tournament
  const ranked = ranking(tournament)
  const { winner, by } = finished ? decide(tournament) : { winner: undefined, by: undefined }

  return (
    <div>
      {root}
      <Fork />

      <div className="grid grid-cols-2">
        {branches.map(({ id, start }) => {
          const title = titles[id]
          const own = variants.filter((variant) => variant.branch === id)
          const stop = stops[id]
          return (
            <section key={id} aria-label={title} className="flex min-w-0 flex-col px-1.5 sm:px-4">
              <h3 className="rounded-2xl bg-foreground px-2 py-1.5 text-center text-sm font-semibold text-background">{title}</h3>
              <ol className="grid">
                {own.map((variant, index) => (
                  <li key={variant.label}>
                    <Arrow>{variant.note || start}</Arrow>
                    <VariantNode
                      variant={variant}
                      votes={countVotes(tournament, variant.label)}
                      winner={variant.label === winner?.label}
                      unchecked={!variant.answers && (stop !== undefined || index < own.length - 1)}
                      photo={photo}
                    />
                  </li>
                ))}
              </ol>
              <Line />
              <p
                className={`rounded-2xl border border-dashed px-2 py-1.5 text-center text-xs [overflow-wrap:anywhere] sm:text-sm ${stop?.failed ? 'text-destructive' : 'text-muted-foreground'}`}
              >
                {stop?.text ?? (own.length === 0 ? `${start}, рисую первый вариант…` : 'Проверяю и рисую дальше…')}
              </p>
              {/* The shorter branch gets a longer line down to the votes. */}
              <Line className="min-h-4 flex-1" />
            </section>
          )
        })}
      </div>
      <Fork up />

      <Node title="Голосуют три модели">
        {votes.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-3">
            {votes.map((vote) => (
              <VoteNode key={vote.judge + vote.round} vote={vote} />
            ))}
          </ul>
        ) : (
          <p className="text-center text-sm text-muted-foreground">Ждут, пока обе ветки закончат.</p>
        )}
      </Node>

      {finished && ranked.length > 0 && (
        <>
          <Arrow />
          <div className="mx-auto grid max-w-sm gap-2 rounded-3xl border bg-card p-4 text-center">
            <h3 className="flex items-center justify-center gap-2 text-lg font-extrabold tracking-tight">
              <TrophyIcon className="size-5 shrink-0" aria-hidden="true" />
              {winner ? `Победил ${winner.label}, ветка ${winner.branch}` : 'Ничья: выберите сами'}
            </h3>
            {winner && <ZoomPhoto src={photo.url(winner.version.id)} alt={`${photo.name}, победитель ${winner.label}`} wide={photo.wide} />}
            <p className="text-sm">
              Счёт: {ranked.map(({ label }) => `${label} — ${votesText(countVotes(tournament, label))}`).join(', ')}
            </p>
            {by === 'round2' && <p className="text-sm text-muted-foreground">Голосов было поровну, победителя выбрал второй тур.</p>}
            {by === 'check' && (
              <p className="text-sm text-muted-foreground">
                {winner
                  ? 'Голосов поровну и во втором туре, поэтому победил вариант, у которого больше «да» в проверке.'
                  : 'Голосов поровну, и проверка тоже оценила варианты одинаково.'}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  )
}
