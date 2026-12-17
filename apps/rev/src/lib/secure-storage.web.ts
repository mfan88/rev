import { invoke, isTauri } from '@tauri-apps/api/core'

/**
 * Device secrets on web. expo-secure-store has no web support, so a plain browser keeps them in
 * localStorage. Inside the Mac app (Tauri) they live in the macOS Keychain via the `secret_*`
 * commands in apps/desktop/src-tauri. A value found only in localStorage (saved before the app
 * ran in Tauri) moves into the Keychain on first read.
 */
export const secureStorage = {
  async get(k: string): Promise<string | null> {
    if (!isTauri()) return globalThis.localStorage?.getItem(k) ?? null
    const stored = await invoke<string | null>('secret_get', { key: k })
    if (stored !== null) return stored
    const legacy = globalThis.localStorage?.getItem(k) ?? null
    if (legacy === null) return null
    await invoke('secret_set', { key: k, value: legacy })
    globalThis.localStorage?.removeItem(k)
    return legacy
  },
  async set(k: string, v: string): Promise<void> {
    if (isTauri()) await invoke('secret_set', { key: k, value: v })
    else globalThis.localStorage?.setItem(k, v)
  },
  async remove(k: string): Promise<void> {
    if (isTauri()) await invoke('secret_delete', { key: k })
    else globalThis.localStorage?.removeItem(k)
  },
}
