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
      // Photo studio: versions and the photos shown on the site. Cloudflare creates the namespace on the first deploy.
      PHOTOS: bindings.kv(),
      // Studio password. A deploy fails until the secret is set in Cloudflare; locally it comes from .dev.vars.
      STUDIO_PASSWORD: bindings.secret(),
      // Sign-in attempts per visitor.
      LOGIN_LIMIT: bindings.rateLimit({ namespace: '1001', simple: { limit: 10, period: 60 } }),
      // Other /api/studio/* requests: one photo with checks and three attempts takes up to nine.
      STUDIO_LIMIT: bindings.rateLimit({ namespace: '1002', simple: { limit: 30, period: 60 } }),
    },
    assets: {
      notFoundHandling: 'single-page-application',
      // API requests always go to the Worker, even browser navigations.
      runWorkerFirst: ['/api/*'],
    },
  },
})
