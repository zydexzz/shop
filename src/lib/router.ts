import { useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('popstate', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('popstate', listener)
  }
}

function getSnapshot() {
  return window.location.pathname + window.location.search
}

/** Current pathname and query, re-rendering on navigation. */
export function useLocation(): { pathname: string; query: URLSearchParams } {
  const href = useSyncExternalStore(subscribe, getSnapshot)
  const url = new URL(href, window.location.origin)
  return { pathname: url.pathname, query: url.searchParams }
}

/** Go to a new page (adds a history entry and scrolls to the top). */
export function navigate(to: string) {
  if (to === getSnapshot()) return
  window.history.pushState(null, '', to)
  notify()
  window.scrollTo({ top: 0, behavior: 'instant' })
}

/** Update the query string of the current page without adding a history entry. */
export function replaceQuery(params: Record<string, string | undefined>) {
  const url = new URL(window.location.href)
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value)
    else url.searchParams.delete(key)
  }
  window.history.replaceState(null, '', url.pathname + url.search)
  notify()
}
