/**
 * Device secrets on web. expo-secure-store has no web support, so the web build keeps them in
 * localStorage. The Mac app (Tauri, Phase E) replaces this file's backend with the macOS Keychain.
 */
export const secureStorage = {
  get: async (k: string) => globalThis.localStorage?.getItem(k) ?? null,
  set: async (k: string, v: string) => globalThis.localStorage?.setItem(k, v),
  remove: async (k: string) => globalThis.localStorage?.removeItem(k),
}
