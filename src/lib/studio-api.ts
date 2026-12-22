/** Contract between the photo studio page, the Worker (worker/studio.ts) and the dev server (config/studio-replace.ts). */

export const STUDIO_TRANSLATE_ENDPOINT = '/api/studio/translate'
export const STUDIO_IMAGE_ENDPOINT = '/api/studio/image'
/** Exists only on `npm run dev`: writes the photo into the project files. */
export const STUDIO_REPLACE_ENDPOINT = '/__studio/replace'

export const MAX_STUDIO_PROMPT_LENGTH = 500
export const MAX_TRANSLATION_LENGTH = 2000
/** The model only takes input images smaller than 512×512. */
export const STUDIO_INPUT_SIZE = 504
export const STUDIO_OUTPUT_SIZE = 1024
/** Longest accepted source photo, as base64 characters (about 450 KB of JPEG). */
export const MAX_STUDIO_IMAGE_LENGTH = 600_000

export interface TranslateResponse {
  translation: string
}

export interface StudioImageResponse {
  /** The new photo as a data: URL. */
  image: string
}

export interface ReplaceRequest {
  productId: string
  /** Base64 WebP (no data: prefix) by width, one for every size in PRODUCT_WIDTHS. */
  files: Record<string, string>
}

export interface ReplaceResponse {
  /** New photo base name written to src/data/products.ts. */
  image: string
}
