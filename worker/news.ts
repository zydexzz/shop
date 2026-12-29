import { NEWS_ENDPOINT, NEWS_PHOTO_PREFIX, type NewsList } from '../src/lib/news-api.ts'
import { readNewsIndex, readNewsItem, readNewsPhoto } from './news-store.ts'
import type { PhotoKv } from './photo-store.ts'

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': status === 200 ? 'public, max-age=60' : 'no-store' } })

/** Public news: GET /api/news, /api/news/<id> and /api/news/photo/<id>. */
export async function handleNews(request: Request, kv: PhotoKv): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'Используйте GET.' }, 405)
  const { pathname } = new URL(request.url)
  if (pathname === NEWS_ENDPOINT) return json({ news: await readNewsIndex(kv) } satisfies NewsList)

  if (pathname.startsWith(NEWS_PHOTO_PREFIX)) {
    const id = pathname.slice(NEWS_PHOTO_PREFIX.length)
    const photo = /^[0-9a-f-]{36}$/.test(id) ? await readNewsPhoto(kv, id) : null
    if (!photo) return json({ error: 'Not found' }, 404)
    return new Response(photo, {
      headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' },
    })
  }
  const id = pathname.slice(NEWS_ENDPOINT.length + 1)
  const item = /^[0-9a-f]{8}-\d{1,3}$/.test(id) ? await readNewsItem(kv, id) : null
  return item ? json(item) : json({ error: 'Новость не найдена.' }, 404)
}
