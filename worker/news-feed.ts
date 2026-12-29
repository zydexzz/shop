/** Reads RSS and Atom feeds and the text of news pages. */

const HEADERS = { 'user-agent': 'Mozilla/5.0 (compatible; RSS reader)', accept: '*/*' }
const FRESH_MS = 48 * 60 * 60 * 1000
const MAX_PER_FEED = 6
/** Text of one news given to the models. */
const MAX_ARTICLE_LENGTH = 6000

export interface FeedItem {
  title: string
  summary: string
  url: string
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', mdash: '—', ndash: '–', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' }

const decodeEntities = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, name: string) => {
    if (!name.startsWith('#')) return ENTITIES[name.toLowerCase()] ?? whole
    const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1))
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
  })

const toText = (markup: string) =>
  decodeEntities(decodeEntities(markup.replace(/<!\[CDATA\[|\]\]>/g, '')).replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()

const readTag = (item: string, name: string) => new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(item)?.[1] ?? ''

export const sourceName = (url: string) => new URL(url).hostname.replace(/^www\./, '')

/** Fresh items of a feed, the newest first. */
export function readFeed(xml: string, now: number): FeedItem[] {
  return [...xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/g)]
    .flatMap(([item]) => {
      const time = Date.parse(toText(readTag(item, 'pubDate') || readTag(item, 'published') || readTag(item, 'updated')))
      const url = toText(readTag(item, 'link')) || decodeEntities(/<link[^>]*href="([^"]+)"/.exec(item)?.[1] ?? '')
      const title = toText(readTag(item, 'title')).slice(0, 200)
      if (!(now - time < FRESH_MS) || !url.startsWith('https://') || title === '') return []
      return [{ time, title, url, summary: toText(readTag(item, 'description') || readTag(item, 'summary')).slice(0, 220) }]
    })
    .sort((a, b) => b.time - a.time)
    .slice(0, MAX_PER_FEED)
    .map(({ title, url, summary }) => ({ title, url, summary }))
}

export async function loadFeed(url: string): Promise<FeedItem[]> {
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error(`сайт ответил ${response.status}`)
  return readFeed(await response.text(), Date.now())
}

interface TextChunk {
  text: string
  lastInTextNode: boolean
}

interface Rewriter {
  on(selector: string, handlers: { element?(): void; text?(chunk: TextChunk): void }): Rewriter
  transform(response: Response): Response
}

/** Paragraphs of the page; an empty string when there are none. */
export async function loadArticle(url: string): Promise<string> {
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20_000) })
  if (!response.ok) return ''
  const { HTMLRewriter } = globalThis as unknown as { HTMLRewriter: new () => Rewriter }
  const inArticle: string[] = []
  const anywhere: string[] = []
  const collect = (list: string[]) => ({
    element: () => void list.push(''),
    text: ({ text }: TextChunk) => void (list[list.length - 1] += text),
  })
  const page = new HTMLRewriter().on('article p', collect(inArticle)).on('p', collect(anywhere)).transform(response)
  // The parser works while the page is read; the page itself is not needed.
  await page.body?.pipeTo(new WritableStream())
  const join = (list: string[]) =>
    [...new Set(list.map(toText))].filter((text) => text.length > 60).join('\n').slice(0, MAX_ARTICLE_LENGTH)
  const article = join(inArticle)
  return article.length >= 400 ? article : join(anywhere)
}
