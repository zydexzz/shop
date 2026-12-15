import path from 'node:path'
import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { heroPreload, staticSiteOutput } from './config/vite-plugins.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), heroPreload(), staticSiteOutput(), cloudflare()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
})
