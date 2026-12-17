import { describe, expect, it, vi } from 'vitest'
import { createPackCache, type Fetch, type KV } from './pack-cache'

const memKV = () => {
  const m = new Map<string, string>()
  const kv: KV = {
    getItem: async (k) => m.get(k) ?? null,
    setItem: async (k, v) => void m.set(k, v),
  }
  return { kv, m }
}

const flush = () => new Promise((r) => setTimeout(r, 0))

describe('pack cache', () => {
  it('fetches once, then serves from memory and from the device', async () => {
    const { kv } = memKV()
    const fetch = vi.fn<Fetch>(async () => ({ etag: '"1"', text: 'A' }))
    const a = createPackCache({ kv, now: () => 0 })
    expect(await a.text(fetch, 'X/manifest.json')).toBe('A')
    expect(await a.text(fetch, 'X/manifest.json')).toBe('A')
    expect(fetch).toHaveBeenCalledTimes(1)
    // A new app launch: memory is empty, the device copy is fresh, no request.
    const b = createPackCache({ kv, now: () => 1000 })
    expect(await b.text(fetch, 'X/manifest.json')).toBe('A')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('works offline from the device copy and refreshes stale copies in the background', async () => {
    const { kv } = memKV()
    let t = 0
    await createPackCache({ kv, now: () => t }).text(async () => ({ etag: '"1"', text: 'A' }), 'k')
    t = 10 * 3_600_000
    const offline = vi.fn<Fetch>(async () => {
      throw new Error('offline')
    })
    const c = createPackCache({ kv, now: () => t })
    expect(await c.text(offline, 'k')).toBe('A')
    await flush()
    expect(offline).toHaveBeenCalledWith('k', '"1"')

    const changed = vi.fn<Fetch>(async () => ({ etag: '"2"', text: 'B' }))
    const d = createPackCache({ kv, now: () => t })
    expect(await d.text(changed, 'k')).toBe('A')
    await flush()
    await flush()
    expect(await d.text(changed, 'k')).toBe('B')
  })

  it('keeps the copy and marks it checked on 304', async () => {
    const { kv, m } = memKV()
    let t = 0
    await createPackCache({ kv, now: () => t }).text(async () => ({ etag: '"1"', text: 'A' }), 'k')
    t = 7 * 3_600_000
    const same = vi.fn<Fetch>(async () => null)
    await createPackCache({ kv, now: () => t }).prefetch(same, ['k'])
    expect(JSON.parse(m.get('packs.k') ?? '{}')).toMatchObject({ text: 'A', checked: t })
  })

  it('prefetch saves new files and counts failures', async () => {
    const { kv, m } = memKV()
    const fetch: Fetch = async (k) => {
      if (k === 'bad') throw new Error('404')
      return { etag: null, text: k }
    }
    const failed = await createPackCache({ kv }).prefetch(fetch, ['a', 'b', 'bad'], 2)
    expect(failed).toBe(1)
    expect([...m.keys()].sort()).toEqual(['packs.a', 'packs.b'])
  })
})
