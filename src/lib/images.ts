/**
 * Responsive photo variants in public/images.
 *
 * Product photos are square and exist as <name>-200/400/600/900.webp.
 * The hero banner exists as hero-800/1200/1600.webp (16:9) and as a square
 * center crop hero-square-600/720/900.webp for phones.
 */

export const PRODUCT_WIDTHS = [200, 400, 600, 900] as const

export function productImageUrl(name: string, width: (typeof PRODUCT_WIDTHS)[number] = 900) {
  return `/images/${name}-${width}.webp`
}

export function productSrcSet(name: string) {
  return PRODUCT_WIDTHS.map((width) => `${productImageUrl(name, width)} ${width}w`).join(', ')
}

/** Rendered widths of product photos, matching the grid and page layouts in the components. */
export const productSizes = {
  // 2 columns on phones, 3 from 640px, 4 from 1024px, capped by the 1200px container.
  card: '(min-width: 1200px) 273px, (min-width: 1024px) calc(25vw - 27px), (min-width: 640px) calc(33vw - 27px), calc(50vw - 22px)',
  // Full width on phones, the left column of the two-column layout from 768px.
  page: '(min-width: 1200px) 578px, (min-width: 768px) calc(52vw - 50px), calc(100vw - 32px)',
  cart: '(min-width: 640px) 96px, 76px',
}

/**
 * Hero banner sources. index.html preloads the same srcset/sizes on the home page,
 * so the browser can start the LCP image request before the app script runs.
 */
export const hero = {
  mobileMedia: '(max-width: 767px)',
  desktopMedia: '(min-width: 768px)',
  mobileSrcSet:
    '/images/hero-square-600.webp 600w, /images/hero-square-720.webp 720w, /images/hero-square-900.webp 900w',
  mobileSizes: 'calc(100vw - 32px)',
  src: '/images/hero-1600.webp',
  srcSet: '/images/hero-800.webp 800w, /images/hero-1200.webp 1200w, /images/hero-1600.webp 1600w',
  sizes: '(min-width: 1200px) 1152px, calc(100vw - 48px)',
}
