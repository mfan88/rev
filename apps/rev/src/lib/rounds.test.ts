import { describe, expect, it, vi } from 'vitest'
import {
  answerMastery,
  cleared,
  createRounds,
  deferMastery,
  type MasteryState,
  mixQueue,
  newest,
  nextRound,
  parseMastery,
  reconcile,
  roundDone,
  shuffled,
  startMastery,
  struggled,
  turnKey,
} from './rounds'

const ids = ['a', 'b', 'c', 'd', 'e']

describe('answerMastery', () => {
  it('wrong re-queues the head 3 later and counts a miss, without mutating input', () => {
    const s = startMastery(ids, 1)
    const t = answerMastery(s, false, 2)
    expect(t.queue).toEqual(['b', 'c', 'd', 'a', 'e'])
    expect(t.misses).toEqual({ a: 1 })
    expect(t.updated).toBe(2)
    expect(s.queue).toEqual(ids)
    expect(s.misses).toEqual({})
  })
  it('wrong on a short queue puts the head last', () => {
    const t = answerMastery(startMastery(['a', 'b'], 1), false, 2)
    expect(t.queue).toEqual(['b', 'a'])
    expect(answerMastery(startMastery(['a'], 1), false, 2).queue).toEqual(['a'])
  })
  it('correct removes the head; cleared and roundDone follow; empty queue is a no-op', () => {
    let s = startMastery(['a', 'b'], 1)
    s = answerMastery(s, true, 2)
    expect(s.queue).toEqual(['b'])
    expect(cleared(s)).toBe(1)
    expect(roundDone(s)).toBe(false)
    s = answerMastery(s, true, 3)
    expect(roundDone(s)).toBe(true)
    expect(cleared(s)).toBe(2)
    expect(answerMastery(s, false, 9)).toBe(s)
  })
})

describe('turnKey', () => {
  it('changes when the last question left is missed and comes straight back', () => {
    const s = answerMastery(answerMastery(startMastery(['a', 'b'], 0), true, 1), false, 2)
    expect(s.queue).toEqual(['b'])
    const again = answerMastery(s, false, 3)
    expect(again.queue).toEqual(['b'])
    expect(turnKey(again)).not.toBe(turnKey(s))
  })
  it('changes on every move through the queue', () => {
    const s = startMastery(['a', 'b'], 0)
    expect(turnKey(answerMastery(s, true, 1))).not.toBe(turnKey(s))
  })
})

describe('struggled / nextRound', () => {
  const s = { ...startMastery(ids, 1), queue: [], misses: { d: 1, b: 2, a: 1 } }
  it('orders by misses desc, ties by round order', () => {
    expect(struggled(s)).toEqual([
      { id: 'b', misses: 2 },
      { id: 'a', misses: 1 },
      { id: 'd', misses: 1 },
    ])
  })
  it('nextRound starts round+1 with struggled ids, or undefined with no misses', () => {
    const n = nextRound(s, 5)
    expect(n).toEqual({
      v: 1,
      round: 2,
      order: ['b', 'a', 'd'],
      queue: ['b', 'a', 'd'],
      misses: {},
      updated: 5,
    })
    expect(nextRound({ ...s, misses: {} }, 5)).toBeUndefined()
  })
})

describe('reconcile', () => {
  it('drops ids no longer live and appends new ones in round 1', () => {
    const s = { ...startMastery(['a', 'b', 'c'], 1), queue: ['b', 'c'], misses: { b: 1, c: 2 } }
    const r = reconcile(s, ['x', 'a', 'b', 'y'], 7)
    expect(r.order).toEqual(['a', 'b', 'x', 'y'])
    expect(r.queue).toEqual(['b', 'x', 'y'])
    expect(r.misses).toEqual({ b: 1 })
    expect(r.updated).toBe(7)
  })
  it('does not append after round 1, and keeps the state when nothing changed', () => {
    const s = { ...startMastery(['a', 'b'], 1), round: 2 }
    expect(reconcile(s, ['a', 'b', 'z'], 9)).toBe(s)
    expect(reconcile(startMastery(['a'], 1), ['a'], 9).updated).toBe(1)
  })
})

describe('parseMastery / newest', () => {
  it('round-trips a valid state and rejects bad shapes', () => {
    const s = answerMastery(startMastery(ids, 1), false, 2)
    expect(parseMastery(JSON.parse(JSON.stringify(s)))).toEqual(s)
    for (const bad of [
      null,
      [],
      'x',
      { ...s, v: 2 },
      { ...s, round: 0 },
      { ...s, order: [1] },
      { ...s, queue: ['zz'] },
      { ...s, misses: { a: -1 } },
      { ...s, misses: [] },
      { ...s, updated: 'now' },
    ])
      expect(parseMastery(bad)).toBeUndefined()
  })
  it('newest picks the larger updated, a on ties, and handles missing sides', () => {
    const a = startMastery(['a'], 5)
    const b = startMastery(['b'], 5)
    expect(newest(a, b)).toBe(a)
    expect(newest(a, { ...b, updated: 6 })?.order).toEqual(['b'])
    expect(newest(undefined, b)).toBe(b)
    expect(newest(a, undefined)).toBe(a)
    expect(newest()).toBeUndefined()
  })
})

/** Deterministic generator for repeatable shuffles. */
const seq = (seed = 1) => {
  let h = seed
  return () => {
    h = (h * 16807) % 2147483647
    return h / 2147483647
  }
}
const many = Array.from({ length: 20 }, (_, i) => `q${i}`)

describe('shuffled', () => {
  it('keeps every id exactly once and changes the order', () => {
    const out = shuffled(many, seq(7))
    expect([...out].sort()).toEqual([...many].sort())
    expect(out).not.toEqual(many)
    expect(many[0]).toBe('q0') // input untouched
  })
})

describe('mixQueue', () => {
  it('shuffles a round still in deck order and bumps updated', () => {
    const s = { ...startMastery(many, 1), queue: many.slice(5) }
    const out = mixQueue(s, many, 2, seq(3))
    expect(out.queue).not.toEqual(s.queue)
    expect([...out.queue].sort()).toEqual([...s.queue].sort())
    expect(out.order).toEqual(s.order)
    expect(out.updated).toBe(2)
  })

  it('leaves an already mixed queue alone', () => {
    const s = startMastery(shuffled(many, seq(5)), 1)
    expect(mixQueue(s, many, 2, seq(9))).toBe(s)
  })

  it('leaves very short queues alone', () => {
    const s = { ...startMastery(many, 1), queue: ['q1', 'q2'] }
    expect(mixQueue(s, many, 2)).toBe(s)
  })
})

describe('createRounds', () => {
  const kv = () => {
    const data = new Map<string, string>()
    return {
      data,
      getItem: async (k: string) => data.get(k) ?? null,
      setItem: async (k: string, v: string) => {
        data.set(k, v)
      },
      removeItem: async (k: string) => {
        data.delete(k)
      },
    }
  }
  const s = (updated: number): MasteryState => ({ ...startMastery(['a', 'b'], updated) })

  it('adopts a newer server copy and stores it locally', async () => {
    const store = kv()
    const r = createRounds(store, { retryMs: 0 })
    const api = {
      round: vi.fn(async () => ({ state: s(5), updated: 5 })),
      putRound: vi.fn(async () => ({ stored: true, updated: 5 })),
    }
    const got = await r.load(api, 'SE3309', 'practice')
    expect(got).toEqual({ state: s(5), remote: true })
    expect(JSON.parse(store.data.get('mastery:SE3309:practice') ?? '')).toEqual(s(5))
    expect(api.putRound).not.toHaveBeenCalled()
  })

  it('pushes a newer local copy and falls back to it offline', async () => {
    const store = kv()
    const r = createRounds(store, { retryMs: 0 })
    const api = {
      round: vi.fn(async () => ({ state: s(1), updated: 1 })),
      putRound: vi.fn(async () => ({ stored: true, updated: 9 })),
    }
    await r.save(api, 'SE3309', 'practice', s(9), { push: false })
    expect((await r.load(api, 'SE3309', 'practice')).state?.updated).toBe(9)
    await r.flushed('SE3309', 'practice')
    expect(api.putRound).toHaveBeenCalledWith('SE3309', 'practice', s(9), 9)
    const offline = {
      round: vi.fn(async () => {
        throw new Error('offline')
      }),
      putRound: api.putRound,
    }
    expect(await r.load(offline, 'SE3309', 'practice')).toEqual({ state: s(9), remote: false })
  })

  it('retries a failed PUT once with the latest state', async () => {
    const r = createRounds(kv(), { retryMs: 0 })
    const putRound = vi
      .fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValue({ stored: true, updated: 3 })
    const api = { round: vi.fn(), putRound }
    await r.save(api, 'C', 'd', s(3))
    await r.flushed('C', 'd')
    expect(putRound).toHaveBeenCalledTimes(2)
  })
})

describe('deferMastery', () => {
  it('moves the head back without a miss; a lone question stays', () => {
    const s = startMastery(['a', 'b', 'c', 'd', 'e'], 1)
    const t = deferMastery(s, 2)
    expect(t.queue).toEqual(['b', 'c', 'd', 'a', 'e'])
    expect(t.misses).toEqual({})
    const one = startMastery(['a'], 1)
    expect(deferMastery(one, 2)).toBe(one)
  })
})
