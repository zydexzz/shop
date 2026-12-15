import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'
import { hero } from '../src/lib/images.ts'

/**
 * Preloads the hero banner on the home page from <head>, so the LCP image starts
 * downloading before the app script runs. Other routes skip it to save bandwidth.
 */
export function heroPreload(): Plugin {
  const sources = [
    [hero.mobileMedia, hero.mobileSrcSet, hero.mobileSizes],
    [hero.desktopMedia, hero.srcSet, hero.sizes],
  ]
  const script = `<script>
      // Start loading the hero banner early on the home page (generated from src/lib/images.ts).
      ;(function () {
        if (location.pathname !== '/') return
        ${JSON.stringify(sources)}.forEach(function (source) {
          var link = document.createElement('link')
          link.rel = 'preload'
          link.as = 'image'
          link.media = source[0]
          link.setAttribute('imagesrcset', source[1])
          link.setAttribute('imagesizes', source[2])
          link.setAttribute('fetchpriority', 'high')
          document.head.appendChild(link)
        })
      })()
    </script>`
  return {
    name: 'shop:hero-preload',
    // Right after <title>, ahead of the app script and styles.
    transformIndexHtml: (html) => html.replace('</title>', `</title>\n    ${script}`),
  }
}

/** Response headers for every path; the CSP is completed with hashes of the inline scripts. */
function headersFile(scriptHashes: string[]) {
  const csp = [
    "default-src 'self'",
    `script-src 'self' ${scriptHashes.join(' ')}`,
    // Inline <style> (see below) and React style attributes.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "require-trusted-types-for 'script'",
  ].join('; ')

  return `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
  Cross-Origin-Opener-Policy: same-origin
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/images/*
  Cache-Control: public, max-age=2592000
`
}

/**
 * Production-only HTML tweaks for Cloudflare static assets:
 * - inlines the stylesheet into index.html so it no longer blocks the first render;
 * - emits a `_headers` file with security headers whose CSP allows exactly the inline scripts.
 */
export function staticSiteOutput(): Plugin {
  return {
    name: 'shop:static-site-output',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const html = bundle['index.html']
      if (!html || html.type !== 'asset') return

      let source = String(html.source)
      source = source.replace(/<link rel="stylesheet"[^>]*href="\/([^"]+\.css)"[^>]*>/g, (tag, fileName: string) => {
        const css = bundle[fileName]
        if (!css || css.type !== 'asset') return tag
        const referencedByJs = Object.values(bundle).some(
          (item) => item.type === 'chunk' && item.code.includes(fileName),
        )
        if (!referencedByJs) delete bundle[fileName]
        return `<style>${String(css.source)}</style>`
      })
      html.source = source

      const scriptHashes = [...source.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
        ([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
      )
      this.emitFile({ type: 'asset', fileName: '_headers', source: headersFile(scriptHashes) })
    },
  }
}
