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
/** POST: a vision model compares a version with the original and answers the owner's questions. */
export const STUDIO_CHECK_ENDPOINT = '/api/studio/check'
/** POST: writes one more prompt line about a problem the check found. */
export const STUDIO_FIX_ENDPOINT = '/api/studio/fix'
/** POST: a vision model rewrites the prompt, before the first photo or after looking at a drawn one. */
export const STUDIO_IMPROVE_ENDPOINT = '/api/studio/improve'
/** POST: one judge picks the best photo on a sheet of numbered ones. */
export const STUDIO_VOTE_ENDPOINT = '/api/studio/vote'
/** POST: a question for the owner when the real size of the product is unclear. */
export const STUDIO_SIZE_ENDPOINT = '/api/studio/size'
/** POST: deletes versions for good. */
export const STUDIO_DELETE_ENDPOINT = '/api/studio/delete'

/** GET and POST StudioSettings: questions and prompt lines shared by all products. */
export const STUDIO_SETTINGS_ENDPOINT = '/api/studio/settings'

/** Public. GET: which products have a replaced photo (LivePhotos). */
export const LIVE_PHOTOS_ENDPOINT = '/api/photos'

export const MAX_STUDIO_PROMPT_LENGTH = 500
export const MAX_QUESTIONS = 10
export const MAX_QUESTION_LENGTH = 200
/** All permanent prompt lines together. */
export const MAX_RULES_LENGTH = 600
export const MAX_TRANSLATION_LENGTH = 3000
/** «Создать с проверкой»: photos made at most for one prompt. */
export const MAX_ATTEMPTS = 3
/** Longest line added after a failed check. */
export const MAX_FIX_LENGTH = 250
/** Product size as the owner wrote it. */
export const MAX_SIZE_LENGTH = 100
/** Goes to every prompt as its own line, so models that rewrite the prompt cannot change it. */
export const sizeLine = (size: string) => `Настоящий размер товара: ${size}`
/** The owner's prompt with the permanent lines and the size. */
export const MAX_RULED_PROMPT_LENGTH = MAX_STUDIO_PROMPT_LENGTH + 1 + MAX_RULES_LENGTH + 1 + sizeLine('').length + MAX_SIZE_LENGTH
/** The same with every line added after checks. */
export const MAX_FULL_PROMPT_LENGTH = MAX_RULED_PROMPT_LENGTH + (MAX_ATTEMPTS - 1) * (MAX_FIX_LENGTH + 1)
/** The model only takes input images smaller than 512×512. */
export const STUDIO_INPUT_SIZE = 504
export const STUDIO_OUTPUT_SIZE = 1024
/** Side of both photos sent for a check. */
export const STUDIO_CHECK_SIZE = 768
/** Longest accepted photo, as base64 characters (about 450 KB). */
export const MAX_STUDIO_IMAGE_LENGTH = 600_000

/** Tournament: a branch draws at least MIN photos and stops at MAX even if the check still finds problems. */
export const MIN_BRANCH_PHOTOS = 2
export const MAX_BRANCH_PHOTOS = 4
export const MAX_TOURNAMENT_PHOTOS = 2 * MAX_BRANCH_PHOTOS
/** Versions deleted by one request: every one takes two KV operations, and a free Worker has 50 per request. */
export const MAX_DELETE = 20
/** Side of one photo on the judges' sheet. */
export const SHEET_TILE_SIZE = 448
/** Longest accepted sheet, as base64 characters. */
export const MAX_SHEET_LENGTH = 2_000_000

/** Vision models that vote in the tournament. */
export const JUDGES = [
  { model: '@cf/google/gemma-4-26b-a4b-it', name: 'Gemma 4' },
  { model: '@cf/meta/llama-4-scout-17b-16e-instruct', name: 'Llama 4 Scout' },
  { model: '@cf/meta/llama-3.2-11b-vision-instruct', name: 'Llama 3.2 Vision' },
] as const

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
  /** The owner's first prompt, when models changed it later: checks compare the photo with this one. */
  request?: string
}

export interface TranslateRequest {
  productId: string
  prompt: string
}

export interface TranslateResponse {
  translation: string
}

export interface StudioImageRequest {
  productId: string
  prompt: string
  translation: string
  request: string
  /** Source photo: base64 JPEG without the data: prefix. */
  image: string
}

export interface StudioImageResponse {
  version: PhotoVersion
}

export interface StudioSettings {
  /** Asked about every new photo; «да» means no problem. */
  questions: string[]
  /** Added to every prompt. */
  rules: string[]
}

export interface CheckRequest {
  productId: string
  /** What the owner asked for, without the lines models added. */
  request: string
  /** Both photos: base64 JPEG without the data: prefix. */
  original: string
  result: string
  questions: string[]
}

export interface PhotoAnswer {
  question: string
  /** true for «да»: no problem. */
  ok: boolean
  reason: string
}

export type PhotoProblem = Pick<PhotoAnswer, 'question' | 'reason'>

export interface FixRequest {
  /** Prompt of the checked photo, with the lines added before. */
  prompt: string
  /** Questions answered «нет». */
  problems: PhotoProblem[]
}

export interface PromptFix {
  /** The question this line is about. */
  question: string
  line: string
  /** The same line for the image model, in English. */
  translation: string
}

export interface ImproveRequest {
  productId: string
  /** The owner's first prompt, without the general rules. */
  request: string
  /** Prompt to improve, without the general rules. */
  prompt: string
  /** Base64 JPEG. */
  original: string
  /** Photo drawn by `prompt`; null before the first photo. */
  result: string | null
  problems: PhotoProblem[]
  /** Real size of the product from the owner; empty when unknown. */
  size: string
}

export interface SizeRequest {
  productId: string
  prompt: string
  /** Base64 JPEG. */
  original: string
}

export interface SizeResponse {
  /** Empty when the size is clear. */
  question: string
}

export interface DeleteRequest {
  productId: string
  ids: string[]
}

export interface DeleteResponse {
  /** Deleted versions; the one shown on the site is never deleted. */
  deleted: string[]
}

export interface ImproveResponse {
  /** What was wrong or missing, in one phrase. */
  note: string
  prompt: string
  /** The same prompt for the image model, when the improving model translated it too. */
  english?: string
}

export interface VoteRequest {
  productId: string
  request: string
  /** One of JUDGES. */
  model: string
  /** Base64 JPEG: the original photo and numbered new ones. */
  sheet: string
  /** How many numbered photos there are. */
  count: number
}

export interface VoteResponse {
  /** Number on the sheet, from 1. */
  winner: number
  reason: string
}

export interface CheckResponse {
  answers: PhotoAnswer[]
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
