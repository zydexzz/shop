import { JUDGES, type ImproveResponse, type PhotoAnswer, type PhotoVersion, type VoteResponse } from './studio-api'

export type BranchId = 'А' | 'Б'

export interface Variant {
  /** Branch and number, e.g. «А1». */
  label: string
  branch: BranchId
  /** Prompt without the general rules. */
  prompt: string
  /** What the model changed in the prompt; empty for the owner's own one. */
  note: string
  version: PhotoVersion
  answers?: PhotoAnswer[]
}

export interface Vote {
  /** 2 is the second round, held only between variants with equal votes. */
  round: 1 | 2
  judge: string
  /** Label of the chosen variant. */
  winner?: string
  reason?: string
  error?: string
}

export interface Tournament {
  variants: Variant[]
  votes: Vote[]
  /** Why a branch stopped early. */
  problems: string[]
  finished: boolean
}

/** Server calls the tournament is made of. */
export interface TournamentSteps {
  draw(prompt: string): Promise<PhotoVersion>
  check(version: PhotoVersion): Promise<PhotoAnswer[]>
  /** Without a variant: improves the prompt before the first photo. */
  improve(prompt: string, seen: Variant | null): Promise<ImproveResponse>
  vote(model: string, versions: PhotoVersion[]): Promise<VoteResponse>
  isFatal(error: unknown): boolean
  errorText(error: unknown): string
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[other]] = [result[other], result[index]]
  }
  return result
}

const votesIn = (votes: Vote[], round: Vote['round'], label: string) =>
  votes.filter((vote) => vote.round === round && vote.winner === label).length

/** Votes in the main round. */
export const countVotes = (tournament: Tournament, label: string) => votesIn(tournament.votes, 1, label)

const countYes = (variant: Variant) => variant.answers?.filter((answer) => answer.ok).length ?? 0

/** Variants with votes, the most votes first. */
export function ranking(tournament: Tournament): Variant[] {
  return tournament.variants
    .filter((variant) => countVotes(tournament, variant.label) > 0)
    .sort((a, b) => countVotes(tournament, b.label) - countVotes(tournament, a.label))
}

/** Winner of the main round, then of the second one, then the one with more «да» in the check; no winner when all are equal. */
export function decide(tournament: Tournament): { winner?: Variant; by: 'votes' | 'round2' | 'check' } {
  let best = ranking(tournament)
  const keepTop = (score: (variant: Variant) => number) => {
    const top = Math.max(...best.map(score))
    best = best.filter((variant) => score(variant) === top)
    return best.length === 1
  }
  if (keepTop((variant) => countVotes(tournament, variant.label))) return { winner: best[0], by: 'votes' }
  if (keepTop((variant) => votesIn(tournament.votes, 2, variant.label))) return { winner: best[0], by: 'round2' }
  return { winner: keepTop(countYes) ? best[0] : undefined, by: 'check' }
}

/**
 * Two branches at once: А starts from the owner's prompt, Б from the one a model improved.
 * Each then draws `extra` more photos, every time looking at the last one. After that the judges vote.
 */
export async function runTournament(
  request: string,
  extra: number,
  steps: TournamentSteps,
  onChange: (tournament: Tournament) => void,
): Promise<Tournament> {
  const variants: Record<BranchId, Variant[]> = { А: [], Б: [] }
  const votes: Vote[] = []
  const problems: string[] = []
  const state = (finished = false): Tournament => ({
    variants: [...variants.А, ...variants.Б].map((variant) => ({ ...variant })),
    votes: [...votes],
    problems: [...problems],
    finished,
  })
  const show = () => onChange(state())

  async function runBranch(branch: BranchId) {
    try {
      let next: ImproveResponse = branch === 'А' ? { prompt: request, note: '' } : await steps.improve(request, null)
      for (let number = 1; ; number++) {
        const version = await steps.draw(next.prompt)
        const variant: Variant = { label: `${branch}${number}`, branch, ...next, version }
        variants[branch].push(variant)
        show()
        try {
          variant.answers = await steps.check(version)
        } catch (error) {
          // Without answers the next prompt is written from the photo alone.
          if (steps.isFatal(error)) throw error
        }
        show()
        if (number > extra) return
        next = await steps.improve(variant.prompt, variant)
      }
    } catch (error) {
      if (steps.isFatal(error)) throw error
      // The other branch and the photos that are ready still take part.
      problems.push(`Ветка ${branch} остановилась раньше: ${steps.errorText(error)}`)
      show()
    }
  }

  show()
  await Promise.all([runBranch('А'), runBranch('Б')])
  const all = state().variants
  if (all.length < 2) throw new Error(problems[0] ?? 'Для голосования нужно хотя бы два варианта.')

  const voteRound = (round: Vote['round'], candidates: Variant[]) =>
    Promise.all(
      JUDGES.map(async ({ model, name }) => {
        // Every judge gets its own order without branch names: small models tend to like the first numbers.
        const order = shuffle(candidates)
        try {
          const { winner, reason } = await steps.vote(model, order.map((variant) => variant.version))
          votes.push({ round, judge: name, winner: order[winner - 1].label, reason })
        } catch (error) {
          if (steps.isFatal(error)) throw error
          votes.push({ round, judge: name, error: steps.errorText(error) })
        }
        show()
      }),
    )
  await voteRound(1, all)
  const [first, ...others] = ranking(state())
  const tied = others.filter(({ label }) => first && countVotes(state(), label) === countVotes(state(), first.label))
  if (tied.length > 0) await voteRound(2, [first, ...tied])
  const result = state(true)
  onChange(result)
  return result
}
