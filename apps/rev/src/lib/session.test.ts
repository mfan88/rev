import { describe, expect, it } from 'vitest'
import { clientOptions, normalizeBaseUrl, parseSession, serializeSession } from './session'

describe('normalizeBaseUrl', () => {
  it('trims and drops trailing slashes', () => {
    expect(normalizeBaseUrl(' https://api.zuxi.me/ ')).toBe('https://api.zuxi.me')
  })
  it('rejects non-http values', () => {
    expect(normalizeBaseUrl('api.zuxi.me')).toBeNull()
    expect(normalizeBaseUrl('ftp://x')).toBeNull()
  })
})

describe('parseSession', () => {
  const ok = { baseUrl: 'https://api.zuxi.me', key: 'rev_abc', deviceId: 'd1' }
  it('round-trips a session', () => {
    expect(parseSession(serializeSession(ok))).toEqual(ok)
    const withAccess = { ...ok, access: { id: 'i', secret: 's' } }
    expect(parseSession(serializeSession(withAccess))).toEqual(withAccess)
  })
  it('rejects missing, broken or keyless values', () => {
    expect(parseSession(null)).toBeNull()
    expect(parseSession('{')).toBeNull()
    expect(parseSession(JSON.stringify({ ...ok, key: 'nope' }))).toBeNull()
    expect(parseSession(JSON.stringify({ ...ok, baseUrl: 'x' }))).toBeNull()
  })
})

describe('clientOptions', () => {
  it('leaves out what the session does not have', () => {
    expect(clientOptions({ baseUrl: 'https://a' })).toEqual({ baseUrl: 'https://a' })
  })
})
