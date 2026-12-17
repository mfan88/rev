import { invoke, isTauri } from '@tauri-apps/api/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { secureStorage } from './secure-storage.web'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(), isTauri: vi.fn() }))

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: vi.fn((k: string) => data.get(k) ?? null),
    setItem: vi.fn((k: string, v: string) => void data.set(k, v)),
    removeItem: vi.fn((k: string) => void data.delete(k)),
  }
}

beforeEach(() => {
  vi.mocked(invoke).mockReset()
  vi.mocked(isTauri).mockReset()
})

describe('secureStorage on web', () => {
  it('uses localStorage in a browser', async () => {
    vi.mocked(isTauri).mockReturnValue(false)
    const ls = fakeStorage()
    vi.stubGlobal('localStorage', ls)
    await secureStorage.set('rev.session', 'v')
    expect(await secureStorage.get('rev.session')).toBe('v')
    await secureStorage.remove('rev.session')
    expect(await secureStorage.get('rev.session')).toBeNull()
    expect(invoke).not.toHaveBeenCalled()
  })

  it('calls the keychain commands in Tauri', async () => {
    vi.mocked(isTauri).mockReturnValue(true)
    vi.stubGlobal('localStorage', fakeStorage())
    vi.mocked(invoke).mockResolvedValueOnce('secret')
    expect(await secureStorage.get('rev.session')).toBe('secret')
    await secureStorage.set('rev.session', 'v')
    await secureStorage.remove('rev.session')
    expect(vi.mocked(invoke).mock.calls).toEqual([
      ['secret_get', { key: 'rev.session' }],
      ['secret_set', { key: 'rev.session', value: 'v' }],
      ['secret_delete', { key: 'rev.session' }],
    ])
  })

  it('moves a localStorage value into the keychain once', async () => {
    vi.mocked(isTauri).mockReturnValue(true)
    const ls = fakeStorage({ 'rev.session': 'old' })
    vi.stubGlobal('localStorage', ls)
    vi.mocked(invoke).mockResolvedValueOnce(null).mockResolvedValueOnce(undefined)
    expect(await secureStorage.get('rev.session')).toBe('old')
    expect(invoke).toHaveBeenCalledWith('secret_set', { key: 'rev.session', value: 'old' })
    expect(ls.removeItem).toHaveBeenCalledWith('rev.session')
    vi.mocked(invoke).mockResolvedValueOnce('old')
    expect(await secureStorage.get('rev.session')).toBe('old')
    expect(vi.mocked(invoke).mock.calls.filter(([c]) => c === 'secret_set')).toHaveLength(1)
  })
})
