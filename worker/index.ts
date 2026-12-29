import { CONSULTANT_ENDPOINT } from '../src/lib/consultant-api.ts'
import { NEWS_ENDPOINT } from '../src/lib/news-api.ts'
import { LIVE_PHOTOS_ENDPOINT } from '../src/lib/studio-api.ts'
import { handleConsultant } from './consultant.ts'
import { handleNews } from './news.ts'
import type { NewsStarter } from './news-workflow.ts'
import { handleLivePhotos, handleStudio, type StudioEnv } from './studio.ts'

/** The news pipeline; its daily start is set in cloudflare.config.ts. */
export { NewsWorkflow } from './news-workflow.ts'

interface Context {
  exports: { NewsWorkflow: NewsStarter }
}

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
  async fetch(request: Request, env: Env, ctx: Context): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === CONSULTANT_ENDPOINT) {
      return handleConsultant(request, env.AI)
    }
    if (url.pathname.startsWith('/api/studio/')) {
      return handleStudio(request, env, ctx.exports.NewsWorkflow)
    }
    if (url.pathname === LIVE_PHOTOS_ENDPOINT || url.pathname.startsWith(`${LIVE_PHOTOS_ENDPOINT}/`)) {
      return handleLivePhotos(request, env.PHOTOS)
    }
    if (url.pathname === NEWS_ENDPOINT || url.pathname.startsWith(`${NEWS_ENDPOINT}/`)) {
      return handleNews(request, env.PHOTOS)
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

  /** Daily start of the news. */
  async scheduled(_event: unknown, _env: Env, ctx: Context): Promise<void> {
    await ctx.exports.NewsWorkflow.create({ params: { phase: 'collect', trigger: 'schedule' } })
  },
}
