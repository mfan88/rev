import type { Item, ReviewEvent } from '@review/schema'
import { describe, expect, it, vi } from 'vitest'
import {
  applyEvents,
  type CardState,
  cardKey,
  createProgress,
  intervalLabel,
  isDue,
  type KV,
  nextCursor,
  orderAll,
  parsePull,
  pickDue,
  randomId,
  schedule,
} from './progress'

const DAY = 86_400_000
const ev = (id: string, item: string, at: number, grade: 1 | 2 | 3 | 4 = 3): ReviewEvent => ({
  id,
  course: 'SE3309',
  item,
  grade,
  at,
  device: 'd',
})
const mk = (id: string, retired?: boolean): Item => ({
  id,
  prompt: id,
  type: 'diagram',
  kind: 'x',
  retired,
})

describe('applyEvents', () => {
  it('dedupes by id and does not mutate input', () => {
    const start = new Map<string, CardState>()
    const out = applyEvents(start, [ev('1', 'a', 0), ev('1', 'a', 0)])
    expect(start.size).toBe(0)
    expect(out.get(cardKey('SE3309', 'a'))?.reps).toBe(1)
  })
  it('order independent: sorts by time', () => {
    const e = [ev('2', 'a', DAY), ev('1', 'a', 0)]
    const a = applyEvents(new Map(), e)
    const b = applyEvents(new Map(), [...e].reverse())
    expect(a).toEqual(b)
    expect(a.get('SE3309:a')?.reps).toBe(2)
  })
  it('ignores events older than the last review', () => {
    const s = applyEvents(new Map(), [ev('1', 'a', DAY)])
    const out = applyEvents(s, [ev('0', 'a', 0)])
    expect(out.get('SE3309:a')).toEqual(s.get('SE3309:a'))
  })
})

describe('orderAll', () => {
  it('puts due and new cards first, then the rest by due date, without a cap', () => {
    const st = (due: number): CardState => ({
      due,
      stability: 1,
      difficulty: 5,
      reps: 1,
      lapses: 0,
      last: 0,
    })
    const states = new Map([
      ['due', st(50)],
      ['late', st(900)],
      ['soon', st(200)],
    ])
    const items = [mk('late'), mk('new'), mk('soon'), mk('gone', true), mk('due')]
    expect(orderAll(states, items, 100).map((i) => i.id)).toEqual(['due', 'new', 'soon', 'late'])
  })
})

describe('pickDue', () => {
  const st = (due: number): CardState => ({
    due,
    stability: 1,
    difficulty: 5,
    reps: 1,
    lapses: 0,
    last: 0,
  })
  const states = new Map([
    ['a', st(50)],
    ['b', st(10)],
    ['c', st(500)],
  ])
  const items = [mk('n1'), mk('a'), mk('b'), mk('c'), mk('r', true), mk('n2')]
  it('due first (oldest), then new; skips not-due and retired', () => {
    expect(pickDue(states, items, 100).map((i) => i.id)).toEqual(['b', 'a', 'n1', 'n2'])
  })
  it('respects cap', () => {
    expect(pickDue(states, items, 100, 3).map((i) => i.id)).toEqual(['b', 'a', 'n1'])
  })
})

describe('cursor', () => {
  it('uses server now, never regresses, rejects bad bodies', () => {
    expect(nextCursor({ events: [ev('1', 'a', 999)], now: 50 }, 10)).toBe(50)
    expect(nextCursor({ events: [], now: 5 }, 10)).toBe(10)
    expect(parsePull({ events: [], now: 1 })).toEqual({ events: [], now: 1 })
    expect(parsePull([])).toBeUndefined()
  })
})

describe('fsrs', () => {
  it('new card again: 1 minute step, counts one rep', () => {
    const s = schedule(undefined, 1, 1000)
    expect(s.due).toBe(1000 + 60_000)
    expect(s.reps).toBe(1)
    expect(isDue(s, 1000)).toBe(false)
    expect(isDue(s, 61_000)).toBe(true)
  })
  it('new card good/easy use initial stability in days', () => {
    expect(schedule(undefined, 3, 0).due).toBe(4 * DAY)
    expect(schedule(undefined, 4, 0).due).toBe(14 * DAY)
    expect(schedule(undefined, 3, 0).difficulty).toBeCloseTo(5.1618)
  })
  it('successful review grows stability; harder grades grow less', () => {
    const s0 = schedule(undefined, 3, 0)
    const now = 4 * DAY
    const hard = schedule(s0, 2, now).stability
    const good = schedule(s0, 3, now).stability
    const easy = schedule(s0, 4, now).stability
    expect(good).toBeGreaterThan(s0.stability)
    expect(hard).toBeLessThan(good)
    expect(easy).toBeGreaterThan(good)
  })
  it('lapse lowers stability, counts lapse, due in a minute', () => {
    const s0 = schedule(undefined, 4, 0)
    const s = schedule(s0, 1, 14 * DAY)
    expect(s.stability).toBeLessThan(s0.stability)
    expect(s.lapses).toBe(1)
    expect(s.due).toBe(14 * DAY + 60_000)
  })
  it('difficulty stays within 1..10', () => {
    let s: CardState | undefined
    for (let i = 0; i < 30; i++) s = schedule(s, 1, i * DAY)
    expect(s?.difficulty).toBeLessThanOrEqual(10)
    for (let i = 0; i < 30; i++) s = schedule(s, 4, (40 + i) * DAY)
    expect(s?.difficulty).toBeGreaterThanOrEqual(1)
  })
})

describe('intervalLabel', () => {
  it('minutes for a lapse, days for a new good card', () => {
    expect(intervalLabel(undefined, 1, 0)).toBe('1m')
    expect(intervalLabel(undefined, 3, 0)).toBe('4d')
    expect(intervalLabel(undefined, 4, 0)).toBe('14d')
  })
})

describe('randomId', () => {
  it('is uuid-shaped and varies', () => {
    expect(randomId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    )
    expect(randomId()).not.toBe(randomId())
  })
})

const memory = (): KV & { data: Map<string, string> } => {
  const data = new Map<string, string>()
  return {
    data,
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => {
      data.set(k, v)
    },
    removeItem: async (k) => {
      data.delete(k)
    },
  }
}

describe('createProgress', () => {
  it('records reviews, persists them and reloads', async () => {
    const kv = memory()
    const p = createProgress(kv)
    await p.record('SE3309', 'a', 3, 0)
    await p.record('SE3352', 'b', 1, 0)
    expect((await p.cardStates('SE3309')).get('a')?.reps).toBe(1)
    expect([...(await p.cardStates('SE3309')).keys()]).toEqual(['a'])
    const again = createProgress(kv)
    expect((await again.cardStates('SE3352')).get('b')?.lapses).toBe(0)
    expect(await again.pendingCount()).toBe(2)
  })

  it('pushes pending events, ignores its own echo and applies remote ones', async () => {
    const kv = memory()
    const p = createProgress(kv)
    const mine = await p.record('SE3309', 'a', 3, 0)
    const remote = { ...mine, id: 'remote-1', item: 'b', at: 10, device: 'other' }
    const api = {
      pushProgress: vi.fn(async (events: unknown[]) => ({ accepted: events.length })),
      progress: vi.fn(async () => ({ events: [mine, remote], now: 99 })),
    }
    expect(await p.sync(api)).toBe(true)
    expect(api.pushProgress).toHaveBeenCalledWith([mine])
    expect(api.progress).toHaveBeenCalledWith(0)
    const cards = await p.cardStates('SE3309')
    expect(cards.get('a')?.reps).toBe(1)
    expect(cards.get('b')?.reps).toBe(1)
    expect(await p.pendingCount()).toBe(0)
    await p.sync(api)
    expect(api.progress).toHaveBeenLastCalledWith(99)
    expect((await p.cardStates('SE3309')).get('b')?.reps).toBe(1)
  })

  it('keeps events pending when the push fails', async () => {
    const p = createProgress(memory())
    await p.record('SE3309', 'a', 3, 0)
    const api = {
      pushProgress: vi.fn(async () => {
        throw new Error('offline')
      }),
      progress: vi.fn(),
    }
    expect(await p.sync(api)).toBe(false)
    expect(await p.pendingCount()).toBe(1)
  })
  it('counts answers into per-day tallies, once each', async () => {
    const kv = memory()
    const p = createProgress(kv)
    const mine = await p.record('SE3309', 'a', 3, 1000)
    const remote = {
      ...mine,
      id: 'remote-1',
      item: 'b',
      grade: 1 as const,
      at: 61_000,
      device: 'other',
    }
    const api = {
      pushProgress: vi.fn(async (events: unknown[]) => ({ accepted: events.length })),
      progress: vi.fn(async () => ({ events: [mine, remote], now: 99 })),
    }
    await p.sync(api)
    await p.sync(api)
    const days = Object.values(await p.tallies('SE3309'))
    expect(days).toHaveLength(1)
    expect(days[0]).toMatchObject({ n: 2, ok: 1, ms: 30_000 + 60_000 })
  })

  it('rebuilds tallies once from the whole log for a store made before them', async () => {
    const kv = memory()
    const old = { v: 1, device: 'd', cursor: 50, pending: [], seen: ['e1'], cards: {} }
    await kv.setItem('rev:progress', JSON.stringify(old))
    const e1: ReviewEvent = {
      id: 'e1',
      course: 'SE3309',
      item: 'a',
      grade: 3,
      at: 1000,
      device: 'd',
    }
    const e2 = { ...e1, id: 'e2', item: 'b', at: 2000 }
    const api = {
      pushProgress: vi.fn(async () => ({ accepted: 0 })),
      progress: vi.fn(async (since = 0) =>
        since === 0 ? { events: [e1, e2], now: 60 } : { events: [e2], now: 60 },
      ),
    }
    const p = createProgress(kv)
    await p.sync(api)
    expect(api.progress).toHaveBeenCalledWith(0)
    expect(Object.values(await p.tallies('SE3309'))[0]?.n).toBe(2)
    api.progress.mockClear()
    await p.sync(api)
    expect(api.progress).not.toHaveBeenCalledWith(0)
    expect(Object.values(await p.tallies('SE3309'))[0]?.n).toBe(2)
  })
})
