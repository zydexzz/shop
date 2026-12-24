import { useSyncExternalStore } from 'react'
import { LIVE_PHOTOS_ENDPOINT, type LivePhotos } from './studio-api'

/**
 * Photos the owner replaced in the studio. They live in Workers KV, not in the build, so every page
 * asks for the list once. The last list is kept in localStorage: repeat visits do not flash the old photo.
 */
const STORAGE_KEY = 'impulse-photos'

const listeners = new Set<() => void>()
let requested = false
let photos = readStored()

function readStored(): LivePhotos {
  try {
    return toLivePhotos(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}'))
  } catch {
    return {}
  }
}

function toLivePhotos(value: unknown): LivePhotos {
  if (typeof value !== 'object' || value === null) return {}
  return Object.fromEntries(Object.entries(value).filter(([, id]) => typeof id === 'string'))
}

export function setLivePhotos(next: LivePhotos) {
  if (JSON.stringify(next) === JSON.stringify(photos)) return
  photos = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Storage is blocked: the list is simply loaded again next time.
  }
  for (const listener of listeners) listener()
}

async function load() {
  try {
    const response = await fetch(LIVE_PHOTOS_ENDPOINT)
    if (response.ok) setLivePhotos(toLivePhotos(await response.json()))
  } catch {
    // Offline: the photos already known stay.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!requested) {
    requested = true
    void load()
  }
  return () => {
    listeners.delete(listener)
  }
}

export function useLivePhotos(): LivePhotos {
  return useSyncExternalStore(subscribe, () => photos)
}
