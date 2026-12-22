import { bindings, defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'shop',
    compatibilityDate: '2026-12-08',
    // Serves /api/* and requests that match no static file; see worker/index.ts.
    entrypoint: './worker/index.ts',
    env: {
      ASSETS: bindings.assets(),
      // Workers AI for the shop consultant. In local dev it calls the real
      // Cloudflare service (there is no local model), so `npm run dev` needs a login.
      AI: bindings.ai({ dev: { remote: true } }),
      // Per visitor, for /api/studio/*: one photo takes two requests (translation and image).
      STUDIO_LIMIT: bindings.rateLimit({ namespace: '1001', simple: { limit: 10, period: 60 } }),
    },
    assets: {
      notFoundHandling: 'single-page-application',
      // API requests always go to the Worker, even browser navigations.
      runWorkerFirst: ['/api/*'],
    },
  },
})
