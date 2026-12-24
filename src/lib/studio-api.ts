/** Contract between the photo studio page, the shop pages and the Worker (worker/studio.ts). */

/** POST {password}: sets the session cookie. Everything else under /api/studio/ needs that cookie. */
export const STUDIO_LOGIN_ENDPOINT = '/api/studio/login'
export const STUDIO_TRANSLATE_ENDPOINT = '/api/studio/translate'
export const STUDIO_IMAGE_ENDPOINT = '/api/studio/image'
/** GET ?product=<id>: saved versions of one product, newest first. */
export const STUDIO_VERSIONS_ENDPOINT = '/api/studio/versions'
/** GET /api/studio/photo/<version id>: full-size photo of a version. */
export const STUDIO_PHOTO_PREFIX = '/api/studio/photo/'
/** POST: puts a version on the site, or the original photo back. */
export const STUDIO_REPLACE_ENDPOINT = '/api/studio/replace'

/** Public. GET: which products have a replaced photo (LivePhotos). */
export const LIVE_PHOTOS_ENDPOINT = '/api/photos'

export const MAX_STUDIO_PROMPT_LENGTH = 500
export const MAX_TRANSLATION_LENGTH = 2000
/** The model only takes input images smaller than 512×512. */
export const STUDIO_INPUT_SIZE = 504
export const STUDIO_OUTPUT_SIZE = 1024
/** Longest accepted photo, as base64 characters (about 450 KB). */
export const MAX_STUDIO_IMAGE_LENGTH = 600_000

/** Version id shown on the site, by product id. Products that are not here show the photo from public/images. */
export type LivePhotos = Record<string, string>

/** Public URL of a replaced photo. A version never changes, so browsers may cache it forever. */
export function livePhotoUrl(versionId: string, width: number) {
  return `${LIVE_PHOTOS_ENDPOINT}/${versionId}-${width}.webp`
}

export interface PhotoVersion {
  id: string
  /** Prompt as written, in Russian. */
  prompt: string
  /** English prompt the image model got. */
  translation: string
  createdAt: number
}

export interface TranslateResponse {
  translation: string
}

export interface StudioImageRequest {
  productId: string
  prompt: string
  translation: string
  /** Source photo: base64 JPEG without the data: prefix. */
  image: string
}

export interface StudioImageResponse {
  version: PhotoVersion
}

export interface VersionsResponse {
  versions: PhotoVersion[]
}

export interface ReplaceRequest {
  productId: string
  /** null puts the original photo back. */
  versionId: string | null
  /** Base64 WebP (no data: prefix) by width, one for every size in PRODUCT_WIDTHS. Not needed for the original. */
  files?: Record<string, string>
}

export interface ReplaceResponse {
  photos: LivePhotos
}
