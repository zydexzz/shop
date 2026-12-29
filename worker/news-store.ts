import criteriaFile from '../src/data/news-criteria.txt?raw'
import sourcesFile from '../src/data/news-sources.txt?raw'
import {
  MAX_CRITERIA_LENGTH,
  MAX_NEWS_SOURCES,
  MIN_NEWS_SOURCES,
  type NewsItem,
  type NewsRun,
  type NewsSettings,
  type NewsSummary,
} from '../src/lib/news-api.ts'
import { newestFirst, type PhotoKv } from './photo-store.ts'
import { readLines, readList } from './studio-settings.ts'

/*
 * Keys, in the same KV as the studio photos:
 *   news-index                    JSON NewsSummary[], newest first: the public list and the memory of what was published
 *   news:<id>                     JSON NewsItem with its whole way
 *   news-photo:<id>               JPEG, every picture of every tournament
 *   news-run:<newest-first time>  JSON NewsRun
 *   news-settings                 JSON NewsSettings
 */
const INDEX_KEY = 'news-index'
const SETTINGS_KEY = 'news-settings'
const RUN_PREFIX = 'news-run:'
const MAX_INDEX = 100
const MAX_RUNS = 10
/** About eight pictures per news would fill the free 1 GB in a year, so everything lives half a year. */
const TTL_SECONDS = 180 * 24 * 60 * 60

const defaults: NewsSettings = { criteria: readLines(criteriaFile), sources: readLines(sourcesFile) }

export async function readNewsSettings(kv: PhotoKv): Promise<NewsSettings> {
  return ((await kv.get(SETTINGS_KEY, 'json')) as NewsSettings | null) ?? defaults
}

function isFeedUrl(value: string) {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

/** Empty fields bring the default lines back; null when the settings are unusable. */
export async function saveNewsSettings(kv: PhotoKv, body: Record<string, unknown>): Promise<NewsSettings | null> {
  const criteria = readList(body.criteria)
  const sources = readList(body.sources)
  if (!criteria || !sources) return null
  const settings: NewsSettings = {
    criteria: criteria.length > 0 ? criteria : defaults.criteria,
    sources: sources.length > 0 ? [...new Set(sources)] : defaults.sources,
  }
  const { length } = settings.sources
  if (settings.criteria.join('\n').length > MAX_CRITERIA_LENGTH || length < MIN_NEWS_SOURCES || length > MAX_NEWS_SOURCES) return null
  if (!settings.sources.every(isFeedUrl)) return null
  await kv.put(SETTINGS_KEY, JSON.stringify(settings))
  return settings
}

export async function readNewsIndex(kv: PhotoKv): Promise<NewsSummary[]> {
  const index = ((await kv.get(INDEX_KEY, 'json')) as NewsSummary[] | null) ?? []
  return index.filter((news) => news.publishedAt > Date.now() - TTL_SECONDS * 1000)
}

/** Returns false when this news is already on the site. */
export async function publishNews(kv: PhotoKv, item: NewsItem): Promise<boolean> {
  const index = await readNewsIndex(kv)
  if (index.some((news) => news.url === item.url && news.id !== item.id)) return false
  await kv.put(`news:${item.id}`, JSON.stringify(item), { expirationTtl: TTL_SECONDS })
  const { id, title, lead, photoId, publishedAt, source, url } = item
  const others = index.filter((news) => news.id !== id)
  await kv.put(INDEX_KEY, JSON.stringify([{ id, title, lead, photoId, publishedAt, source, url }, ...others].slice(0, MAX_INDEX)))
  return true
}

export async function readNewsItem(kv: PhotoKv, id: string): Promise<NewsItem | null> {
  return (await kv.get(`news:${id}`, 'json')) as NewsItem | null
}

export async function saveNewsPhoto(kv: PhotoKv, id: string, photo: Uint8Array<ArrayBuffer>) {
  await kv.put(`news-photo:${id}`, photo, { expirationTtl: TTL_SECONDS })
}

export function readNewsPhoto(kv: PhotoKv, id: string) {
  return kv.get(`news-photo:${id}`, 'arrayBuffer')
}

export async function saveNewsRun(kv: PhotoKv, run: NewsRun) {
  await kv.put(`${RUN_PREFIX}${newestFirst(run.startedAt)}`, JSON.stringify(run), { expirationTtl: TTL_SECONDS })
}

export async function listNewsRuns(kv: PhotoKv): Promise<NewsRun[]> {
  const { keys } = await kv.list({ prefix: RUN_PREFIX, limit: MAX_RUNS })
  if (keys.length === 0) return []
  const names = keys.map((key) => key.name)
  const runs = await kv.get(names, 'json')
  return names.map((name) => runs.get(name) as NewsRun | null).filter((run) => run != null)
}
