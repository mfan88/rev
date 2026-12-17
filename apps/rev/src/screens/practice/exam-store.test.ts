import { describe, expect, it } from 'vitest'
import { createMirror } from './exam-store'

describe('exam storage mirror', () => {
  it('preloads, reads from memory and writes through', async () => {
    const data = new Map<string, string>([['a', '1']])
    const m = createMirror({
      getItem: async (k) => data.get(k) ?? null,
      setItem: async (k, v) => {
        data.set(k, v)
      },
      removeItem: async (k) => {
        data.delete(k)
      },
    })
    const s = await m.preload(['a', 'b'])
    expect(s.getItem('a')).toBe('1')
    expect(s.getItem('b')).toBeNull()
    s.setItem('b', '2')
    s.removeItem('a')
    expect(s.getItem('b')).toBe('2')
    await m.flushed()
    expect([...data.entries()]).toEqual([['b', '2']])
    data.set('a', 'stale')
    await m.preload(['a'])
    expect(s.getItem('a')).toBeNull()
  })
})
