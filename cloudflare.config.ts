import { bindings, defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'shop',
    compatibilityDate: '2026-12-08',
    // Runs only for requests that match no static file; see worker/index.ts.
    entrypoint: './worker/index.ts',
    env: {
      ASSETS: bindings.assets(),
    },
    assets: {
      notFoundHandling: 'single-page-application',
    },
  },
})
