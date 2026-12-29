import { useEffect, useState } from 'react'

export type Loaded<T> = { state: 'loading' } | { state: 'ready'; data: T } | { state: 'missing' } | { state: 'error' }

/** Loads public JSON once per URL. */
export function useFetch<T>(url: string): Loaded<T> {
  const [result, setResult] = useState<Loaded<T>>({ state: 'loading' })
  useEffect(() => {
    const abort = new AbortController()
    fetch(url, { signal: abort.signal })
      .then(async (response): Promise<Loaded<T>> => {
        if (response.status === 404) return { state: 'missing' }
        return response.ok ? { state: 'ready', data: (await response.json()) as T } : { state: 'error' }
      })
      .catch((): Loaded<T> => ({ state: 'error' }))
      .then((loaded) => {
        if (!abort.signal.aborted) setResult(loaded)
      })
    return () => abort.abort()
  }, [url])
  return result
}
