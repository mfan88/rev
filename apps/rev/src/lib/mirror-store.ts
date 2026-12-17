/**
 * The offline copy's storage on iOS: one AsyncStorage entry per pack file (`content.<key>`) and one
 * for the hashes (`content-meta`). The Mac uses IndexedDB instead (`mirror-store.web.ts`).
 */
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { MirrorMeta, MirrorStore } from './content-mirror'

const PREFIX = 'content.'
const META = 'content-meta'
/** The per-file cache this replaced (`pack-cache.ts`, keys `packs.<key>`). */
const LEGACY = 'packs.'

export const mirrorStore: MirrorStore = {
  get: (key) => AsyncStorage.getItem(PREFIX + key),
  put: (key, text) => AsyncStorage.setItem(PREFIX + key, text),
  remove: (key) => AsyncStorage.removeItem(PREFIX + key),
  async keys() {
    const all = await AsyncStorage.getAllKeys()
    return all.filter((k) => k.startsWith(PREFIX)).map((k) => k.slice(PREFIX.length))
  },
  async getMeta() {
    const raw = await AsyncStorage.getItem(META)
    return raw ? (JSON.parse(raw) as MirrorMeta) : null
  },
  setMeta: (meta) => AsyncStorage.setItem(META, JSON.stringify(meta)),
  async dropLegacy() {
    const all = await AsyncStorage.getAllKeys()
    const old = all.filter((k) => k.startsWith(LEGACY))
    if (old.length) await AsyncStorage.multiRemove(old)
  },
}
