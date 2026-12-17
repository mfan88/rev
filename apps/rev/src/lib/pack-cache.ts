/**
 * Offline cache for pack files. Each file is kept on the device with its ETag. A read returns the
 * saved copy at once (so the app works offline), and checks the server in the background with
 * `If-None-Match` at most once per `fresh` window; a changed file replaces the saved copy for the
 * next read. With nothing saved it waits for the network. Pure: storage and fetch are injected.
 */

export type KV = {
  getItem(key: string): Promise<string | null>
  setItem(key: string, value: string): Promise<void>
}

/** The server call: a body, or `null` when the saved ETag is still current. */
export type Fetch = (
  key: string,
  etag?: string,
) => Promise<{ etag: string | null; text: string } | null>

type Entry = { etag: string | null; text: string; checked: number }

export type PackCacheOptions = {
  kv: KV
  /** How long a saved copy counts as current before it is checked again. Default 6 hours. */
  fresh?: number
  now?: () => number
  prefix?: string
}

export function createPackCache({
  kv,
  fresh = 6 * 3_600_000,
  now = Date.now,
  prefix = 'packs.',
}: PackCacheOptions) {
  const memory = new Map<string, Promise<string>>()
  const checking = new Map<string, Promise<void>>()

  const readEntry = async (key: string): Promise<Entry | null> => {
    try {
      const raw = await kv.getItem(prefix + key)
      return raw ? (JSON.parse(raw) as Entry) : null
    } catch {
      return null
    }
  }
  const writeEntry = (key: string, e: Entry) =>
    kv.setItem(prefix + key, JSON.stringify(e)).catch(() => undefined)

  /** Asks the server whether `saved` is current; stores a newer copy. Never throws. */
  function revalidate(fetch: Fetch, key: string, saved: Entry): Promise<void> {
    const running = checking.get(key)
    if (running) return running
    const p = fetch(key, saved.etag ?? undefined)
      .then(async (r) => {
        const e = r ? { etag: r.etag, text: r.text, checked: now() } : { ...saved, checked: now() }
        await writeEntry(key, e)
        if (r) memory.set(key, Promise.resolve(r.text))
      })
      .catch(() => undefined)
      .finally(() => checking.delete(key))
    checking.set(key, p)
    return p
  }

  /** The file's text: memory, then the device, then the server. */
  function text(fetch: Fetch, key: string): Promise<string> {
    const hit = memory.get(key)
    if (hit) return hit
    const p = (async () => {
      const saved = await readEntry(key)
      if (saved) {
        if (now() - saved.checked >= fresh) void revalidate(fetch, key, saved)
        return saved.text
      }
      const r = await fetch(key)
      if (!r) throw new Error(`unexpected 304 for ${key}`)
      await writeEntry(key, { etag: r.etag, text: r.text, checked: now() })
      return r.text
    })()
    p.catch(() => memory.delete(key))
    memory.set(key, p)
    return p
  }

  /**
   * Saves `keys` on the device for offline use, a few at a time. Files already saved are only
   * rechecked when stale. Resolves with how many could not be fetched.
   */
  async function prefetch(fetch: Fetch, keys: string[], concurrency = 4): Promise<number> {
    let failed = 0
    const queue = [...keys]
    const worker = async () => {
      for (let key = queue.shift(); key !== undefined; key = queue.shift()) {
        const saved = await readEntry(key)
        if (saved && now() - saved.checked < fresh) continue
        if (saved) await revalidate(fetch, key, saved)
        else await text(fetch, key).catch(() => failed++)
      }
    }
    await Promise.all(Array.from({ length: concurrency }, worker))
    return failed
  }

  return { text, prefetch, revalidate, clearMemory: () => memory.clear() }
}

export type PackCache = ReturnType<typeof createPackCache>
