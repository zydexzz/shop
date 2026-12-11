import { defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'shop',
    compatibilityDate: '2026-12-08',
    assets: {
      notFoundHandling: 'single-page-application',
    },
  },
})
