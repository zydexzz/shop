interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> }
}

/**
 * Static files are served without running this Worker, and browser page
 * navigations to app routes get index.html from the SPA fallback.
 *
 * Everything else that matches no file lands here (crawlers, fetch() calls):
 * paths that look like files get a real 404 instead of the HTML app shell,
 * so checks for robots.txt-style files and /.well-known/ see that nothing is there.
 * Extension-less paths still get the app shell, so deep links work for crawlers.
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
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
