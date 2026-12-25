// The pairing code never leaves the device. Access and encryption use different
// derivations, so an API token alone cannot read or forge a lesson.
const url = 'https://boardwise-progress.vercel.app/api/sync'
const utf8 = new TextEncoder()
const hex = (buf: ArrayBuffer) =>
  Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
const limit = 3_900_000

export function pairingCode(text: string) {
  const code = text.toUpperCase().replace(/[\s-]/g, '')
  return /^[0-9A-HJKMNP-TV-Z]{32}$/.test(code) ? code : ''
}

export class SyncError extends Error {}
export class Conflict extends Error {}

export async function keys(code: string) {
  if (!code || code !== pairingCode(code)) throw new SyncError('Check the 32 characters in your code.')
  const seed = await crypto.subtle.importKey('raw', utf8.encode(code), 'HKDF', false, ['deriveKey'])
  const key = await crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: utf8.encode('Boardwise/v1'),
      info: utf8.encode('progress'),
    },
    seed,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
  const token = hex(await crypto.subtle.digest('SHA-256', utf8.encode('Boardwise/access/v1/' + code)))
  return { token, key }
}

export async function encrypt(key: CryptoKey, text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf8.encode(text)))
  let raw = String.fromCharCode(...iv)
  for (let i = 0; i < body.length; i += 8192) raw += String.fromCharCode(...body.subarray(i, i + 8192))
  const data = btoa(raw)
  if (data.length > limit) throw new SyncError('Your learning record is too large to sync. It’s saved here.')
  return data
}

export async function decrypt(key: CryptoKey, data: string) {
  if (typeof data !== 'string' || data.length > limit) throw new SyncError('Unexpected sync data.')
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
  const result = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.slice(0, 12) },
    key,
    bytes.slice(12),
  )
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(result))
}

type Reply = { version: string; data?: string }

export async function exchange(token: string, version: string, signal: AbortSignal, data?: string) {
  const body = { op: data ? 'write' : 'read', version, data }
  const response = await fetch(url, {
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    keepalive: body.data ? data!.length < 58_000 : true,
    redirect: 'error',
    cache: 'no-store',
    signal,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body),
  })
  if (response.status === 409) throw new Conflict()
  if (response.status === 401) throw new SyncError('Code not recognised. Check the code on your laptop.')
  if (response.status === 413) throw new SyncError('Your learning record is too large to sync.')
  if (!response.ok) throw new TypeError('Service unavailable')
  const reply: Reply = await response.json()
  if (
    typeof reply.version !== 'string' ||
    (data && !reply.version) ||
    (!data && reply.version && reply.version !== version && !reply.data)
  )
    throw new SyncError('Couldn’t verify the latest save. Try again.')
  return reply
}
