import type { Tournament } from './tournament.ts'

/** Contract between the news pages, the studio and the Worker (worker/news*.ts). */

/** Public. GET: published news, newest first; GET /api/news/<id>: one with its whole way. */
export const NEWS_ENDPOINT = '/api/news'
/** Public. GET /api/news/photo/<id>. */
export const NEWS_PHOTO_PREFIX = '/api/news/photo/'
/** Owner. GET StudioNews; POST starts a run. */
export const STUDIO_NEWS_ENDPOINT = '/api/studio/news'
/** Owner. POST NewsSettings. */
export const STUDIO_NEWS_SETTINGS_ENDPOINT = '/api/studio/news/settings'

export const NEWS_PER_RUN = 3
export const NEWS_PHOTO_WIDTH = 1024
export const NEWS_PHOTO_HEIGHT = 576
export const MIN_NEWS_SOURCES = 3
export const MAX_NEWS_SOURCES = 8
export const MAX_CRITERIA_LENGTH = 600
/** Daily start, see cloudflare.config.ts. */
export const NEWS_SCHEDULE_TEXT = 'каждый день в 9:00 по Алматы'

export const newsPhotoUrl = (id: string) => NEWS_PHOTO_PREFIX + id

export interface NewsSettings {
  /** What the shopper cares about, one line each. */
  criteria: string[]
  /** RSS links. */
  sources: string[]
}

export interface NewsFeed {
  source: string
  /** Fresh items taken from the feed. */
  found: number
  error?: string
}

export interface NewsCandidate {
  /** From 1; the same number everywhere in the run. */
  number: number
  title: string
  summary: string
  url: string
  source: string
}

export interface NewsPick {
  number: number
  reason: string
}

export interface NewsVote {
  judge: string
  /** The best first. */
  picks: NewsPick[]
  error?: string
}

export interface NewsDraft {
  title: string
  lead: string
  paragraphs: string[]
  /** What the check found; empty when the text says only what the source does. */
  problems: string[]
}

export interface NewsRunItem {
  number: number
  status: 'text' | 'picture' | 'published' | 'skipped'
  newsId?: string
  title?: string
  /** Why the news was skipped, or came out without a picture. */
  note?: string
}

export interface NewsRun {
  id: string
  trigger: 'schedule' | 'button'
  startedAt: number
  finishedAt?: number
  feeds: NewsFeed[]
  candidates: NewsCandidate[]
  /** Candidates that repeat another one or an already published one. */
  repeats: NewsPick[]
  votes: NewsVote[]
  /** Numbers of candidates with votes, the best first. */
  queue: number[]
  items: NewsRunItem[]
  error?: string
}

/** One line of the news list. */
export interface NewsSummary {
  id: string
  title: string
  lead: string
  /** null: the picture could not be drawn. */
  photoId: string | null
  publishedAt: number
  source: string
  url: string
}

export interface NewsItem extends NewsSummary {
  paragraphs: string[]
  /** Number of this news among the candidates. */
  number: number
  path: Pick<NewsRun, 'feeds' | 'candidates' | 'repeats' | 'votes'> & { drafts: NewsDraft[]; tournament: Tournament | null }
}

export interface NewsList {
  news: NewsSummary[]
}

export interface StudioNews {
  settings: NewsSettings
  /** Newest first. */
  runs: NewsRun[]
}

/** Votes for one candidate. */
export const countPicks = (votes: NewsVote[], number: number) =>
  votes.filter((vote) => vote.picks.some((pick) => pick.number === number)).length

/** Candidates with votes: more votes first, then a higher place in the judges' lists. */
export function rankPicks(votes: NewsVote[]): number[] {
  const places = new Map<number, number>()
  for (const { picks } of votes) {
    picks.forEach(({ number }, index) => places.set(number, (places.get(number) ?? 0) + index))
  }
  const average = (number: number) => (places.get(number) ?? 0) / countPicks(votes, number)
  return [...places.keys()].sort((a, b) => countPicks(votes, b) - countPicks(votes, a) || average(a) - average(b) || a - b)
}
