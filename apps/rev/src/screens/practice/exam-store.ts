/**
 * Exam attempts and saved mocks use the web app's synchronous storage helpers (`createExam`,
 * `attemptStatus`, `listMocks`). This mirror makes AsyncStorage look synchronous: `preload`
 * reads the keys a screen needs, reads come from memory, and writes go through in the background.
 */
import { asyncKV, type KV } from '@/lib/progress'

export type SyncStorage = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export function createMirror(kv: KV) {
  const mem = new Map<string, string | null>()
  let writes: Promise<unknown> = Promise.resolve()
  const queue = (fn: () => Promise<unknown>) => {
    writes = writes.then(fn).catch(() => undefined)
  }
  const storage: SyncStorage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v)
      queue(() => kv.setItem(k, v))
    },
    removeItem: (k) => {
      mem.set(k, null)
      queue(() => kv.removeItem(k))
    },
  }
  return {
    storage,
    /** Reads `keys` into memory (once each). */
    async preload(keys: string[]): Promise<SyncStorage> {
      const missing = keys.filter((k) => !mem.has(k))
      const vals = await Promise.all(missing.map((k) => kv.getItem(k).catch(() => null)))
      missing.forEach((k, i) => {
        if (!mem.has(k)) mem.set(k, vals[i] ?? null)
      })
      return storage
    },
    /** Resolves when queued writes are stored (tests). */
    flushed: () => writes,
  }
}

export const examStore = createMirror(asyncKV)
