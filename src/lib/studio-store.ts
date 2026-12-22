/** Photo versions, kept in this browser only (IndexedDB: photos are too big for localStorage). */
export interface PhotoVersion {
  id: string
  productId: string
  /** Prompt as written, in Russian. */
  prompt: string
  /** English prompt the image model got. */
  translation: string
  /** data: URL */
  image: string
  createdAt: number
}

const STORE = 'versions'

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('shop-studio', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode)
      const request = action(transaction.objectStore(STORE))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    db.close()
  }
}

/** All versions, newest first. */
export async function loadVersions(): Promise<PhotoVersion[]> {
  const versions = await run<PhotoVersion[]>('readonly', (store) => store.getAll())
  return versions.sort((a, b) => b.createdAt - a.createdAt)
}

export async function saveVersion(version: PhotoVersion): Promise<void> {
  await run('readwrite', (store) => store.put(version))
}
