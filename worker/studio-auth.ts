/**
 * Owner sign-in for the photo studio: one password (secret STUDIO_PASSWORD) and a signed cookie.
 * The cookie holds only its expiry time and an HMAC keyed with the password, so changing
 * the password signs everyone out and nothing has to be stored.
 */

const COOKIE = 'studio_session'
const SESSION_SECONDS = 7 * 24 * 60 * 60

const encoder = new TextEncoder()

async function sign(password: string, text: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(text))
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Compares strings of equal length without stopping at the first difference. */
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let difference = 0
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return difference === 0
}

export async function isPasswordCorrect(attempt: string, password: string): Promise<boolean> {
  if (attempt === '') return false
  // Signatures have the same length whatever the passwords are.
  return sameText(await sign(attempt, 'studio-login'), await sign(password, 'studio-login'))
}

/** Set-Cookie value for a new session. SameSite=Strict keeps other websites from using it. */
export async function sessionCookie(password: string): Promise<string> {
  const expires = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS)
  const value = `${expires}.${await sign(password, `session:${expires}`)}`
  return `${COOKIE}=${value}; Path=/api/studio; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Strict`
}

export async function hasSession(request: Request, password: string): Promise<boolean> {
  const cookies = request.headers.get('cookie') ?? ''
  const match = new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d{1,12})\\.([0-9a-f]{64})(?:;|$)`).exec(cookies)
  if (!match || Number(match[1]) * 1000 < Date.now()) return false
  return sameText(match[2], await sign(password, `session:${match[1]}`))
}
