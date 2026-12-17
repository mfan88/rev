/**
 * A paired device: the server it talks to, its device key and, when the server is behind
 * Cloudflare Access, the service token. Stored as one JSON value in secure storage.
 * Pure functions only, so they run under Vitest.
 */
import { type ClientOptions, createClient } from '@review/api'

export type Session = {
  baseUrl: string
  /** Device key from pairing, `rev_…`. */
  key: string
  deviceId: string
  access?: { id: string; secret: string }
}

export const SESSION_KEY = 'rev.session'

/** Trims a trailing slash and rejects anything that is not http(s). */
export function normalizeBaseUrl(raw: string): string | null {
  const s = raw.trim().replace(/\/+$/, '')
  return /^https?:\/\/[^\s/]+(\/\S*)?$/i.test(s) ? s : null
}

export function parseSession(raw: string | null): Session | null {
  if (!raw) return null
  try {
    const s = JSON.parse(raw) as Partial<Session>
    const baseUrl = typeof s.baseUrl === 'string' ? normalizeBaseUrl(s.baseUrl) : null
    if (!baseUrl || typeof s.key !== 'string' || !s.key.startsWith('rev_')) return null
    if (typeof s.deviceId !== 'string') return null
    const access =
      s.access && typeof s.access.id === 'string' && typeof s.access.secret === 'string'
        ? { id: s.access.id, secret: s.access.secret }
        : undefined
    return { baseUrl, key: s.key, deviceId: s.deviceId, ...(access ? { access } : {}) }
  } catch {
    return null
  }
}

export const serializeSession = (s: Session) => JSON.stringify(s)

/** Client options for a session, or for pairing (no key yet). */
export function clientOptions(
  s: Pick<Session, 'baseUrl' | 'access'> & { key?: string },
  fetchImpl?: typeof fetch,
): ClientOptions {
  return {
    baseUrl: s.baseUrl,
    ...(s.key ? { key: s.key } : {}),
    ...(s.access ? { access: s.access } : {}),
    ...(fetchImpl ? { fetch: fetchImpl } : {}),
  }
}

export const clientFor = (s: Parameters<typeof clientOptions>[0], fetchImpl?: typeof fetch) =>
  createClient(clientOptions(s, fetchImpl))
