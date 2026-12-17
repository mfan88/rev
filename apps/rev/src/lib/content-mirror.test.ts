import type { ManifestResult } from '@review/api'
import { describe, expect, it } from 'vitest'
import { nextRetry } from './background-sync-retry'
import {
  createContentMirror,
  type MirrorApi,
  type MirrorMeta,
  type MirrorStore,
} from './content-mirror'

function memoryStore(seed: Record<string, string> = {}) {
  const files = new Map(Object.entries(seed))
  let meta: MirrorMeta | null = null
  let legacyDropped = 0
  const store: MirrorStore = {
    get: async (k) => files.get(k) ?? null,
    put: async (k, v) => void files.set(k, v),
    remove: async (k) => void files.delete(k),
    keys: async () => [...files.keys()],
    getMeta: async () => (meta ? structuredClone(meta) : null),
    setMeta: async (m) => void (meta = structuredClone(m)),
    dropLegacy: async () => void legacyDropped++,
  }
  return { store, files, meta: () => meta, legacy: () => legacyDropped }
}

/** A fake server: `content` is what it holds; hashes are the text itself, which is enough here. */
function server(content: Record<string, string>) {
  const calls = { manifest: 0, files: [] as string[] }
  const failing = new Set<string>()
  const version = () => JSON.stringify(content)
  const api: MirrorApi = {
    async manifest(etag): Promise<ManifestResult> {
      calls.manifest++
      if (etag === version()) return { notModified: true }
      return {
        notModified: false,
        etag: version(),
        manifest: { version: version(), files: { ...content } },
      }
    },
    async file(key) {
      calls.files.push(key)
      if (failing.has(key) || !(key in content)) throw new Error(`no ${key}`)
      return content[key] as string
    },
  }
  return { api, calls, failing, content }
}

describe('content mirror', () => {
  it('downloads everything on the first sync, then nothing while unchanged', async () => {
    const s = server({ 'index.json': 'i1', 'A/manifest.json': 'm1' })
    const st = memoryStore()
    const m = createContentMirror({ store: st.store })
    expect(m.status().first).toBe(true)
    expect(await m.sync(s.api)).toEqual({ downloaded: 2, removed: 0, failed: 0 })
    expect(st.files.get('A/manifest.json')).toBe('m1')
    expect(m.status()).toMatchObject({ state: 'idle', first: false, done: 2, total: 2 })
    expect(st.legacy()).toBe(1)
    s.calls.files.length = 0
    expect(await m.sync(s.api)).toEqual({ downloaded: 0, removed: 0, failed: 0 })
    expect(s.calls.files).toEqual([])
  })

  it('fetches only changed keys and drops removed ones', async () => {
    const s = server({ 'index.json': 'i1', 'A/a.json': 'a1', 'A/b.json': 'b1' })
    const st = memoryStore()
    const m = createContentMirror({ store: st.store })
    await m.sync(s.api)
    s.content['A/a.json'] = 'a2'
    delete s.content['A/b.json']
    s.calls.files.length = 0
    expect(await m.sync(s.api)).toEqual({ downloaded: 1, removed: 1, failed: 0 })
    expect(s.calls.files).toEqual(['A/a.json'])
    expect([...st.files.keys()].sort()).toEqual(['A/a.json', 'index.json'])
    expect(await m.text(s.api, 'A/a.json')).toBe('a2')
  })

  it('reads from the device without the network, and falls back to the server once', async () => {
    const s = server({ 'index.json': 'i1' })
    const st = memoryStore({ 'index.json': 'saved' })
    const m = createContentMirror({ store: st.store })
    expect(await m.text(s.api, 'index.json')).toBe('saved')
    expect(s.calls.files).toEqual([])
    st.files.delete('index.json')
    m.clearMemory()
    expect(await m.text(s.api, 'index.json')).toBe('i1')
    expect(st.files.get('index.json')).toBe('i1')
  })

  it('keeps what it got when a download fails, and retries only that key with the full manifest', async () => {
    const s = server({ 'index.json': 'i1', 'A/a.json': 'a1' })
    s.failing.add('A/a.json')
    const st = memoryStore()
    const m = createContentMirror({ store: st.store })
    expect(await m.sync(s.api)).toEqual({ downloaded: 1, removed: 0, failed: 1 })
    expect(m.status().state).toBe('error')
    expect(st.meta()?.etag).toBeNull()
    expect(st.legacy()).toBe(0)
    s.failing.clear()
    s.calls.files.length = 0
    expect(await m.sync(s.api)).toEqual({ downloaded: 1, removed: 0, failed: 0 })
    expect(s.calls.files).toEqual(['A/a.json'])
    expect(m.status()).toMatchObject({ state: 'idle', first: false })
  })

  it('resumes from saved hashes after a restart', async () => {
    const s = server({ 'index.json': 'i1', 'A/a.json': 'a1' })
    const st = memoryStore()
    await createContentMirror({ store: st.store }).sync(s.api)
    s.content['A/a.json'] = 'a2'
    s.calls.files.length = 0
    const again = createContentMirror({ store: st.store })
    await again.sync(s.api)
    expect(s.calls.files).toEqual(['A/a.json'])
  })

  it('shares one sync between callers and reports errors from the manifest', async () => {
    const s = server({ 'index.json': 'i1' })
    const m = createContentMirror({ store: memoryStore().store })
    await Promise.all([m.sync(s.api), m.sync(s.api)])
    expect(s.calls.manifest).toBe(1)
    const down: MirrorApi = {
      manifest: () => Promise.reject(new Error('offline')),
      file: () => Promise.reject(new Error('offline')),
    }
    await expect(m.sync(down)).rejects.toThrow('offline')
    expect(m.status()).toMatchObject({ state: 'error', error: 'offline' })
  })
})

describe('retry backoff', () => {
  it('starts at 30 s and doubles up to 5 min', () => {
    const waits: number[] = []
    let w: number | null = null
    for (let i = 0; i < 6; i++) waits.push((w = nextRetry(w)))
    expect(waits).toEqual([30_000, 60_000, 120_000, 240_000, 300_000, 300_000])
  })
})
