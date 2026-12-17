/**
 * The device's offline copy of every course pack. Pairing starts a full download; each later sync
 * asks the server for its manifest (`GET /sync/manifest`, every downloadable key with its SHA-256)
 * and fetches only the keys whose hash changed, then drops the keys that are gone. Reads come from
 * the device and never wait for the network when a copy exists. Pure: storage and the server are
 * injected (`mirror-store.ts` on iOS, `mirror-store.web.ts` on the Mac).
 */
import type { ManifestResult } from '@review/api'

/** Where the files live: AsyncStorage on iOS, IndexedDB on the Mac. */
export type MirrorStore = {
  get(key: string): Promise<string | null>
  put(key: string, text: string): Promise<void>
  remove(key: string): Promise<void>
  keys(): Promise<string[]>
  getMeta(): Promise<MirrorMeta | null>
  setMeta(meta: MirrorMeta): Promise<void>
  /** Removes what the old per-file cache left behind. */
  dropLegacy(): Promise<void>
}

/** What is stored: the hash of each saved file, and the manifest ETag once everything matched it. */
export type MirrorMeta = { v: 1; etag: string | null; files: Record<string, string> }

/** The server calls a sync needs (a subset of `@review/api`'s client). */
export type MirrorApi = {
  manifest(etag?: string): Promise<ManifestResult>
  /** A file's text. */
  file(key: string): Promise<string>
}

export type MirrorStatus = {
  state: 'idle' | 'syncing' | 'error'
  /** Files fetched so far in this sync, and how many it needs. */
  done: number
  total: number
  /** True until a sync has completed once on this device. */
  first: boolean
  error: string | null
  /** When the last sync completed. */
  synced: number | null
}

export type SyncResult = { downloaded: number; removed: number; failed: number }

export type MirrorOptions = {
  store: MirrorStore
  concurrency?: number
  now?: () => number
}

const EMPTY: MirrorMeta = { v: 1, etag: null, files: {} }

export function createContentMirror({ store, concurrency = 4, now = Date.now }: MirrorOptions) {
  const memory = new Map<string, Promise<string>>()
  const listeners = new Set<(s: MirrorStatus) => void>()
  let status: MirrorStatus = {
    state: 'idle',
    done: 0,
    total: 0,
    first: true,
    error: null,
    synced: null,
  }
  let meta: Promise<MirrorMeta> | undefined
  let running: Promise<SyncResult> | undefined

  const set = (patch: Partial<MirrorStatus>) => {
    status = { ...status, ...patch }
    for (const l of listeners) l(status)
  }
  const loadMeta = () => {
    meta ??= store.getMeta().then(
      (m) => {
        if (m?.etag) set({ first: false })
        return m ?? { ...EMPTY, files: {} }
      },
      () => ({ ...EMPTY, files: {} }),
    )
    return meta
  }

  /** The file's text: this launch's memory, then the device, then the server (and kept). */
  function text(api: MirrorApi, key: string): Promise<string> {
    const hit = memory.get(key)
    if (hit) return hit
    const p = (async () => {
      const saved = await store.get(key).catch(() => null)
      if (saved !== null) return saved
      const body = await api.file(key)
      // Saved without a hash: the next sync fetches it again and records the hash.
      await store.put(key, body).catch(() => undefined)
      return body
    })()
    p.catch(() => memory.delete(key))
    memory.set(key, p)
    return p
  }

  async function run(api: MirrorApi): Promise<SyncResult> {
    const m = await loadMeta()
    set({ state: 'syncing', done: 0, total: 0, error: null })
    try {
      const r = await api.manifest(m.etag ?? undefined)
      if (r.notModified) {
        set({ state: 'idle', synced: now(), first: false })
        return { downloaded: 0, removed: 0, failed: 0 }
      }
      const wanted = r.manifest.files
      const fetch = Object.keys(wanted).filter((k) => m.files[k] !== wanted[k])
      set({ total: fetch.length })

      let failed = 0
      let sinceSave = 0
      const queue = [...fetch]
      const worker = async () => {
        for (let key = queue.shift(); key !== undefined; key = queue.shift()) {
          try {
            const body = await api.file(key)
            await store.put(key, body)
            m.files[key] = wanted[key] as string
            memory.set(key, Promise.resolve(body))
            // Keep progress across an interrupted first download.
            if (++sinceSave >= 25) {
              sinceSave = 0
              await store.setMeta(m).catch(() => undefined)
            }
          } catch {
            failed++
          }
          set({ done: status.done + 1 })
        }
      }
      await Promise.all(Array.from({ length: concurrency }, worker))

      // Gone from the server: drop it here too (also files saved by a read, outside the manifest).
      let removed = 0
      for (const key of await store.keys()) {
        if (key in wanted) continue
        await store.remove(key).catch(() => undefined)
        delete m.files[key]
        memory.delete(key)
        removed++
      }

      // Only a complete sync records the ETag; otherwise the next one asks for the full manifest.
      m.etag = failed ? null : r.etag
      await store.setMeta(m)
      if (!failed) {
        if (status.first) await store.dropLegacy().catch(() => undefined)
        set({ state: 'idle', synced: now(), first: false })
      } else set({ state: 'error', error: `${failed} file(s) could not be downloaded` })
      return { downloaded: fetch.length - failed, removed, failed }
    } catch (e) {
      set({ state: 'error', error: e instanceof Error ? e.message : String(e) })
      throw e
    }
  }

  /** Brings the device's copy in line with the server. One sync at a time; callers share it. */
  function sync(api: MirrorApi): Promise<SyncResult> {
    running ??= run(api).finally(() => {
      running = undefined
    })
    return running
  }

  return {
    text,
    sync,
    status: () => status,
    subscribe(fn: (s: MirrorStatus) => void) {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
    /** Forgets what this launch has read; the device copy stays. */
    clearMemory: () => memory.clear(),
  }
}

export type ContentMirror = ReturnType<typeof createContentMirror>
