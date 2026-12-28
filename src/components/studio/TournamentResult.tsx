import { TrophyIcon } from 'lucide-react'
import { STUDIO_PHOTO_PREFIX } from '@/lib/studio-api'
import { countVotes, decide, ranking, type BranchId, type Tournament, type Variant } from '@/lib/tournament'
import { CheckAnswers } from './CheckAnswers'

const branches: { id: BranchId; title: string; hint: string }[] = [
  { id: 'А', title: 'Ветка А: ваш промпт', hint: 'Первая картинка по вашему промпту как есть, дальше его правит ИИ.' },
  { id: 'Б', title: 'Ветка Б: промпт ИИ', hint: 'ИИ поправил промпт ещё до первой картинки и правит его дальше.' },
]

const votesText = (count: number) => `${count} ${count === 1 ? 'голос' : count > 1 && count < 5 ? 'голоса' : 'голосов'}`

function VariantCard({ variant, votes, winner, productName }: { variant: Variant; votes: number; winner: boolean; productName: string }) {
  const { label, version, prompt, note, answers } = variant
  return (
    <li className={`flex flex-col gap-3 rounded-3xl border bg-card p-4 ${winner ? 'ring-2 ring-primary' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-extrabold tracking-tight">{label}</h4>
        {winner ? (
          <p className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">
            Победитель, {votesText(votes)}
          </p>
        ) : (
          votes > 0 && <p className="text-sm font-semibold">{votesText(votes)}</p>
        )}
      </div>
      <img
        src={STUDIO_PHOTO_PREFIX + version.id}
        alt={`${productName}, вариант ${label}`}
        width={1024}
        height={1024}
        className="aspect-square w-full rounded-2xl object-cover"
      />
      <div className="grid gap-2 text-sm [overflow-wrap:anywhere]">
        {note && (
          <p>
            <span className="text-muted-foreground">Что поправил ИИ: </span>
            {note}
          </p>
        )}
        <p>
          <span className="text-muted-foreground">Промпт: </span>
          {prompt}
        </p>
      </div>
      {answers && (
        <details className="mt-auto text-sm">
          <summary className="cursor-pointer font-semibold">
            Проверка: «да» {answers.filter((answer) => answer.ok).length} из {answers.length}
          </summary>
          <div className="mt-2">
            <CheckAnswers answers={answers} />
          </div>
        </details>
      )}
    </li>
  )
}

export function TournamentResult({ tournament, productName }: { tournament: Tournament; productName: string }) {
  const { variants, votes, problems, finished } = tournament
  const ranked = ranking(tournament)
  const { winner, by } = finished ? decide(tournament) : { winner: undefined, by: undefined }

  return (
    <section aria-labelledby="tournament-title" className="mt-6">
      <h2 id="tournament-title" className="mb-3 text-xl font-extrabold tracking-tight">
        Турнир: {productName}
      </h2>
      {problems.map((problem) => (
        <p key={problem} className="mb-3 text-sm font-medium text-destructive">
          {problem}
        </p>
      ))}

      {votes.length > 0 && (
        <div className="mb-6 grid gap-4 rounded-3xl border bg-card p-4 sm:p-6">
          {ranked.length > 0 && finished && (
            <div>
              <h3 className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
                <TrophyIcon className="size-5 shrink-0" aria-hidden="true" />
                {winner ? `Победил ${winner.label}, ветка ${winner.branch}` : 'Ничья: выберите сами'}
              </h3>
              <p className="mt-1">
                Счёт: {ranked.map(({ label }) => `${label} — ${votesText(countVotes(tournament, label))}`).join(', ')}
              </p>
              {by === 'round2' && <p className="mt-1 text-sm text-muted-foreground">Голосов было поровну, победителя выбрал второй тур.</p>}
              {by === 'check' && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {winner
                    ? 'Голосов поровну и во втором туре, поэтому победил вариант, у которого больше «да» в проверке.'
                    : 'Голосов поровну, и проверка тоже оценила варианты одинаково.'}
                </p>
              )}
            </div>
          )}
          <ul className="grid gap-3 text-sm [overflow-wrap:anywhere] sm:grid-cols-3">
            {votes.map((vote) => (
              <li key={vote.judge + vote.round}>
                <p className="text-muted-foreground">
                  {vote.judge}
                  {vote.round === 2 && ', второй тур'}
                </p>
                {vote.winner ? (
                  <p>
                    <strong>{vote.winner}.</strong> {vote.reason}
                  </p>
                ) : (
                  <p className="text-destructive">Голоса нет: {vote.error}</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {branches.map(({ id, title, hint }) => {
        const own = variants.filter((variant) => variant.branch === id)
        if (own.length === 0) return null
        return (
          <div key={id} className="mb-6">
            <h3 className="font-extrabold tracking-tight">{title}</h3>
            <p className="mb-3 text-sm text-muted-foreground">{hint}</p>
            <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {own.map((variant) => (
                <VariantCard
                  key={variant.label}
                  variant={variant}
                  votes={countVotes(tournament, variant.label)}
                  winner={variant.label === winner?.label}
                  productName={productName}
                />
              ))}
            </ol>
          </div>
        )
      })}
      <p className="text-sm text-muted-foreground">
        К каждому промпту студия дописала общие правила. Полный промпт и перевод видны ниже, у версий.
      </p>
      <h2 className="mt-8 text-xl font-extrabold tracking-tight">Все версии</h2>
    </section>
  )
}
