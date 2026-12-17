/**
 * The offline copy's storage on the Mac (and in a browser): IndexedDB, because localStorage holds
 * only a few MB. Database `rev-content`: store `files` (key → text) and store `meta`.
 */
import type { MirrorMeta, MirrorStore } from './content-mirror'

const DB = 'rev-content'
const FILES = 'files'
const META = 'meta'
const LEGACY = 'packs.'

let opened: Promise<IDBDatabase> | undefined

function db(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore(FILES)
      req.result.createObjectStore(META)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }).catch((e) => {
    opened = undefined
    throw e
  })
  return opened
}

async function request<T>(
  store: string,
  mode: IDBTransactionMode,
  op: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const d = await db()
  return new Promise<T>((resolve, reject) => {
    const tx = d.transaction(store, mode)
    const req = op(tx.objectStore(store))
    tx.oncomplete = () => resolve(req.result)
    tx.onerror = () => reject(tx.error ?? req.error)
    tx.onabort = () => reject(tx.error ?? new Error('aborted'))
  })
}

export const mirrorStore: MirrorStore = {
  async get(key) {
    const v = await request<unknown>(FILES, 'readonly', (s) => s.get(key))
    return typeof v === 'string' ? v : null
  },
  async put(key, text) {
    await request(FILES, 'readwrite', (s) => s.put(text, key))
  },
  async remove(key) {
    await request(FILES, 'readwrite', (s) => s.delete(key))
  },
  async keys() {
    const keys = await request(FILES, 'readonly', (s) => s.getAllKeys())
    return keys.map(String)
  },
  async getMeta() {
    const v = await request<unknown>(META, 'readonly', (s) => s.get('meta'))
    return (v as MirrorMeta | undefined) ?? null
  },
  async setMeta(meta) {
    await request(META, 'readwrite', (s) => s.put(meta, 'meta'))
  },
  async dropLegacy() {
    const ls = globalThis.localStorage
    if (!ls) return
    const old: string[] = []
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i)
      if (k?.startsWith(LEGACY)) old.push(k)
    }
    for (const k of old) ls.removeItem(k)
  },
}
