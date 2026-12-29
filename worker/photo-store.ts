import type { LivePhotos, PhotoVersion } from '../src/lib/studio-api.ts'

/** The part of the Workers KV API that the studio uses. */
export interface PhotoKv {
  get(key: string, type: 'json'): Promise<unknown>
  get(key: string, type: 'stream'): Promise<ReadableStream | null>
  get(keys: string[], type: 'json'): Promise<Map<string, unknown>>
  get(key: string, type: 'arrayBuffer'): Promise<ArrayBuffer | null>
  put(key: string, value: string | ArrayBuffer | Uint8Array<ArrayBuffer>, options?: { expirationTtl: number }): Promise<void>
  delete(key: string): Promise<void>
  list(options: { prefix: string; limit: number }): Promise<{ keys: { name: string }[] }>
}

/*
 * Keys:
 *   version:<product>:<newest-first time>:<id>  JSON PhotoVersion (prompts do not fit into the 1 KB of KV metadata)
 *   photo:<id>                                  full-size photo of a version
 *   live:<id>-<width>                           WebP shown on the site
 *   live-photos                                 JSON LivePhotos: which version each product shows
 */
const LIVE_PHOTOS_KEY = 'live-photos'
/** One bulk read takes at most 100 keys. */
const MAX_VERSIONS = 100

const versionPrefix = (productId: string) => `version:${productId}:`

/** KV lists keys alphabetically, so the time is inverted to get the newest versions first. */
export const newestFirst = (time: number) => String(9_999_999_999_999 - time).padStart(13, '0')

export async function saveVersion(kv: PhotoKv, productId: string, version: PhotoVersion, photo: Uint8Array<ArrayBuffer>) {
  // The photo goes first: a listed version always has one.
  await kv.put(`photo:${version.id}`, photo)
  await kv.put(`${versionPrefix(productId)}${newestFirst(version.createdAt)}:${version.id}`, JSON.stringify(version))
}

export async function listVersions(kv: PhotoKv, productId: string): Promise<PhotoVersion[]> {
  const { keys } = await kv.list({ prefix: versionPrefix(productId), limit: MAX_VERSIONS })
  if (keys.length === 0) return []
  const names = keys.map((key) => key.name)
  const records = await kv.get(names, 'json')
  return names.map((name) => records.get(name) as PhotoVersion | null).filter((version) => version != null)
}

/** Deletes versions for good, except the one on the site; returns the deleted ids. */
export async function deleteVersions(kv: PhotoKv, productId: string, ids: string[]): Promise<string[]> {
  const live = (await readLivePhotos(kv))[productId]
  const { keys } = await kv.list({ prefix: versionPrefix(productId), limit: 1000 })
  // Only versions of this product: the key ends with the id.
  const found = keys.flatMap(({ name }) => {
    const id = name.slice(name.lastIndexOf(':') + 1)
    return ids.includes(id) && id !== live ? [{ id, name }] : []
  })
  // The record goes first: a listed version always has a photo.
  await Promise.all(found.map(({ name }) => kv.delete(name)))
  await Promise.all(found.map(({ id }) => kv.delete(`photo:${id}`)))
  return found.map(({ id }) => id)
}

export function readVersionPhoto(kv: PhotoKv, id: string) {
  return kv.get(`photo:${id}`, 'stream')
}

export function readLivePhoto(kv: PhotoKv, name: string) {
  return kv.get(`live:${name}`, 'stream')
}

export async function readLivePhotos(kv: PhotoKv): Promise<LivePhotos> {
  return ((await kv.get(LIVE_PHOTOS_KEY, 'json')) as LivePhotos | null) ?? {}
}

export async function setLivePhoto(
  kv: PhotoKv,
  productId: string,
  versionId: string | null,
  files: { width: number; bytes: Uint8Array<ArrayBuffer> }[],
): Promise<LivePhotos> {
  // Files first, so the site never points to a photo that is not there yet.
  await Promise.all(files.map(({ width, bytes }) => kv.put(`live:${versionId}-${width}`, bytes)))
  const photos = { ...(await readLivePhotos(kv)) }
  if (versionId === null) delete photos[productId]
  else photos[productId] = versionId
  await kv.put(LIVE_PHOTOS_KEY, JSON.stringify(photos))
  return photos
}
