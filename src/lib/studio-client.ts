/** Requests of the studio pages. */
export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** GET without a body, POST with one. */
export async function api<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(
    url,
    body === undefined
      ? undefined
      : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
  )
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null
  if (!response.ok || !data) {
    throw new ApiError(data?.error ?? 'Сервер не ответил. Попробуйте ещё раз.', response.status)
  }
  return data
}

export function errorText(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Что-то пошло не так. Попробуйте ещё раз.'
}
