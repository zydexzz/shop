import { CONSULTANT_ENDPOINT } from '../src/lib/consultant-api.ts'
import { LIVE_PHOTOS_ENDPOINT } from '../src/lib/studio-api.ts'
import { handleConsultant } from './consultant.ts'
import { handleLivePhotos, handleStudio, type StudioEnv } from './studio.ts'

interface Env extends StudioEnv {
  ASSETS: { fetch(request: Request): Promise<Response> }
}

/**
 * Static files are served without running this Worker, and browser page
 * navigations to app routes get index.html from the SPA fallback.
 *
 * This Worker handles:
 * - /api/* (always routed here, see cloudflare.config.ts);
 * - everything else that matches no file (crawlers, fetch() calls): paths that
 *   look like files get a real 404 instead of the HTML app shell, so checks for
 *   robots.txt-style files and /.well-known/ see that nothing is there.
 *   Extension-less paths still get the app shell, so deep links work for crawlers.
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === CONSULTANT_ENDPOINT) {
      return handleConsultant(request, env.AI)
    }
    if (url.pathname.startsWith('/api/studio/')) {
      return handleStudio(request, env)
    }
    if (url.pathname === LIVE_PHOTOS_ENDPOINT || url.pathname.startsWith(`${LIVE_PHOTOS_ENDPOINT}/`)) {
      return handleLivePhotos(request, env.PHOTOS)
    }
    if (url.pathname.startsWith('/api/')) {
      return Response.json({ error: 'Not found' }, { status: 404 })
    }

    const looksLikeFile = url.pathname.startsWith('/.well-known/') || /\.[a-z0-9]+$/i.test(url.pathname)
    if (looksLikeFile) {
      return new Response('Not found', {
        status: 404,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      })
    }

    return env.ASSETS.fetch(new Request(new URL('/', url), request))
  },
}
