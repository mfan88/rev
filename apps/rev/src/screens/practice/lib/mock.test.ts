import type { Bank, BankSection, DocSection, Exam, Item, Mix } from '@review/schema'
import { describe, expect, it } from 'vitest'
import {
  buildMock,
  flattenSections,
  forgetMock,
  listMocks,
  mixQuota,
  mocksKey,
  newSeed,
  parseSeed,
  rememberMock,
  topicMap,
} from './mock'

const q = (id: string, docRef?: string, retired = false): Item => ({
  id,
  type: 'mcq',
  prompt: id,
  options: ['a', 'b'],
  answer: [0],
  ...(docRef && { docRef }),
  ...(retired && { retired }),
})

/** 4 topics × 5 items, plus a retired item and one with no docRef. */
const pool: Item[] = [
  ...['t1', 't2', 't3', 't4'].flatMap((t) => [1, 2, 3, 4, 5].map((n) => q(`${t}-${n}`, t))),
  q('old', 't1', true),
  q('loose'),
]

const bank: Bank = {
  version: 1,
  id: 'final',
  title: 'Final Exam',
  durationMin: 180,
  sections: [
    { id: 'a', title: 'A', draw: 8, marks: 2, scoring: 'grid', items: pool },
    { id: 'b', title: 'B', draw: 50, marks: 5, minutes: 20, items: [q('b1', 't2'), q('b2', 't1')] },
  ],
}
const order = ['t4', 't3', 't2', 't1']

const ids = (seed: string, i = 0) =>
  buildMock(bank, seed, order).sections[i]?.items.map((x) => x.id) ?? []

describe('buildMock', () => {
  it('is deterministic for a bank and seed', () => {
    expect(buildMock(bank, 'abc123', order)).toEqual(buildMock(bank, 'abc123', order))
  })

  it('names the exam after the seed and carries section metadata', () => {
    const m = buildMock(bank, 'k3x9q0', order)
    expect(m.id).toBe('final-mock-k3x9q0')
    expect(m.title).toBe('Final Exam · Mock K3X9Q0')
    expect(m.durationMin).toBe(180)
    expect(m.sections[0]).toMatchObject({ title: 'A', marks: 2, scoring: 'grid' })
    expect(m.sections[1]).toMatchObject({ title: 'B', marks: 5, minutes: 20 })
  })

  it('draws the requested count without duplicates, capped at the pool', () => {
    const a = ids('s1')
    expect(a).toHaveLength(8)
    expect(new Set(a).size).toBe(8)
    expect(ids('s1', 1).sort()).toEqual(['b1', 'b2'])
  })

  it('never draws retired items', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) expect(ids(seed)).not.toContain('old')
  })

  it('spreads picks across topics round-robin', () => {
    for (const seed of ['x1', 'x2', 'x3']) {
      const topics = ids(seed).map((id) => id.split('-')[0])
      // 5 groups (4 topics + no docRef), 8 picks: every group used, none more than twice.
      const counts = new Map<string, number>()
      for (const t of topics) counts.set(t as string, (counts.get(t as string) ?? 0) + 1)
      expect(counts.size).toBe(5)
      expect(Math.max(...counts.values())).toBeLessThanOrEqual(2)
    }
  })

  it('orders drawn items by doc section order, unknown last', () => {
    const rank = (id: string) => {
      const i = order.indexOf(id.split('-')[0] as string)
      return i < 0 ? 99 : i
    }
    const a = ids('ord').map(rank)
    expect(a).toEqual([...a].sort((x, y) => x - y))
    expect(ids('ord', 1)).toEqual(['b1', 'b2'])
  })

  it('usually differs between seeds', () => {
    const seen = new Set(['s1', 's2', 's3', 's4', 's5'].map((s) => ids(s).join()))
    expect(seen.size).toBeGreaterThan(1)
  })
})

describe('seeds and saved mocks', () => {
  it('makes 6-char base36 seeds and validates typed codes', () => {
    const s = newSeed()
    expect(s).toMatch(/^[a-z0-9]{6}$/)
    expect(parseSeed('  K3X9Q0 ')).toBe('k3x9q0')
    expect(parseSeed('no way')).toBeUndefined()
    expect(parseSeed('')).toBeUndefined()
  })

  it('flattens the doc tree depth first', () => {
    expect(
      flattenSections([
        { id: 'a', title: 'A', children: [{ id: 'a1', title: '' }] },
        { id: 'b', title: 'B' },
      ]),
    ).toEqual(['a', 'a1', 'b'])
  })

  it('remembers mocks newest first and forgets them', () => {
    const m = new Map<string, string>()
    const st = {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
    }
    rememberMock(st, 'SE3310', 'final', 'aaa111', undefined, 1)
    rememberMock(st, 'SE3310', 'final', 'bbb222', undefined, 2)
    rememberMock(st, 'SE3310', 'final', 'aaa111', undefined, 3)
    expect(listMocks(st, 'SE3310', 'final').map((x) => x.seed)).toEqual(['bbb222', 'aaa111'])
    expect(forgetMock(st, 'SE3310', 'final', 'bbb222').map((x) => x.seed)).toEqual(['aaa111'])
    expect(listMocks(st, 'SE3310', 'other')).toEqual([])
  })
})

type Diff = 'easy' | 'medium' | 'hard'

const tag = (id: string, difficulty: Diff, docRef?: string, retired = false): Item => ({
  ...q(id, docRef, retired),
  difficulty,
})

/** n tagged items named `${prefix}1..n`, all in one docRef. */
const many = (prefix: string, difficulty: Diff, n: number, docRef = 't1'): Item[] =>
  Array.from({ length: n }, (_, i) => tag(`${prefix}${i + 1}`, difficulty, docRef))

const sec = (id: string, draw: number, items: Item[]): BankSection => ({
  id,
  title: id.toUpperCase(),
  draw,
  marks: 1,
  items,
})

const mixBank = (sections: BankSection[], mixes?: Mix[]): Bank => ({
  version: 1,
  id: 'final',
  title: 'Final Exam',
  durationMin: 180,
  ...(mixes && { mixes }),
  sections,
})

/** Count the drawn items of an exam by their bank difficulty. */
function drawnDifficulties(bank: Bank, exam: Exam): Record<Diff, number> {
  const diff = new Map<string, Diff | undefined>()
  for (const s of bank.sections) for (const x of s.items) diff.set(x.id, x.difficulty)
  const out: Record<Diff, number> = { easy: 0, medium: 0, hard: 0 }
  for (const s of exam.sections)
    for (const x of s.items) {
      const d = diff.get(x.id)
      if (d !== undefined) out[d] += 1
    }
  return out
}

/** In-memory KV fake, with the raw map exposed for shape checks. */
function kvStore() {
  const map = new Map<string, string>()
  return {
    map,
    storage: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
    },
  }
}

describe('mix-aware mocks', () => {
  it.each([
    {
      name: 'equal weights, extra seat goes to easy',
      weights: { easy: 1, medium: 1, hard: 1 },
      n: 10,
      want: { easy: 4, medium: 3, hard: 3 },
    },
    {
      name: 'zero-weight difficulty gets nothing',
      weights: { easy: 1, hard: 1 },
      n: 5,
      want: { easy: 3, medium: 0, hard: 2 },
    },
    {
      name: 'single weight takes everything',
      weights: { medium: 1 },
      n: 7,
      want: { easy: 0, medium: 7, hard: 0 },
    },
    {
      name: 'n=0 gives all zero',
      weights: { easy: 1, medium: 1, hard: 1 },
      n: 0,
      want: { easy: 0, medium: 0, hard: 0 },
    },
    {
      name: 'all-zero weights give all zero',
      weights: {},
      n: 5,
      want: { easy: 0, medium: 0, hard: 0 },
    },
  ])('T2: mixQuota $name', ({ weights, n, want }) => {
    expect(mixQuota(weights, n)).toEqual(want)
  })

  it('T1: topicMap maps nested docRefs to their top-level section', () => {
    const sections: DocSection[] = [
      {
        id: 'a',
        title: 'A',
        children: [{ id: 'a1', title: 'A1', children: [{ id: 'a1x', title: 'A1x' }] }],
      },
      { id: 'b', title: 'B' },
    ]
    expect(Object.fromEntries(topicMap(sections))).toEqual({ a: 'a', a1: 'a', a1x: 'a', b: 'b' })
  })

  it('T3: buildMock draws the mix quota per difficulty', () => {
    const spread: Mix = {
      id: 'spread',
      label: 'Spread',
      weights: { easy: 20, medium: 50, hard: 30 },
    }
    const b = mixBank(
      [
        sec('s', 10, [
          ...many('e', 'easy', 10),
          ...many('m', 'medium', 10),
          ...many('h', 'hard', 10),
        ]),
      ],
      [spread],
    )
    for (const seed of ['m1', 'm2', 'm3']) {
      expect(drawnDifficulties(b, buildMock(b, seed, [], 'spread'))).toEqual({
        easy: 2,
        medium: 5,
        hard: 3,
      })
    }
  })

  it('T4: buildMock spreads picks across top-level topics, rolling sub-docRefs up', () => {
    const topicTree: DocSection[] = [
      {
        id: 'p',
        title: 'P',
        children: [
          { id: 'p1', title: 'P1' },
          { id: 'p2', title: 'P2' },
        ],
      },
      { id: 'q', title: 'Q', children: [{ id: 'q1', title: 'Q1' }] },
      { id: 'r', title: 'R', children: [{ id: 'r1', title: 'R1' }] },
    ]
    const top: Record<string, string> = { p1: 'p', p2: 'p', q1: 'q', r1: 'r' }
    // Topic pools p=6, q=1, r=2; draw 4. Rolled up: p 3, q 0, r 1 (no ties). Per-docRef: p 2.
    const items = [
      ...Array.from({ length: 3 }, (_, i) => tag(`p1-${i + 1}`, 'medium', 'p1')),
      ...Array.from({ length: 3 }, (_, i) => tag(`p2-${i + 1}`, 'medium', 'p2')),
      tag('q1-1', 'medium', 'q1'),
      ...Array.from({ length: 2 }, (_, i) => tag(`r1-${i + 1}`, 'medium', 'r1')),
    ]
    const medium: Mix = { id: 'medium-only', label: 'Medium', weights: { medium: 1 } }
    const b = mixBank([sec('s', 4, items)], [medium])
    for (const seed of ['t4a', 't4b']) {
      const got =
        buildMock(b, seed, [], 'medium-only', topicMap(topicTree)).sections[0]?.items ?? []
      const count: Record<string, number> = { p: 0, q: 0, r: 0 }
      for (const x of got) {
        const t = top[x.docRef ?? '']
        if (t) count[t] = (count[t] ?? 0) + 1
      }
      expect(count).toEqual({ p: 3, q: 0, r: 1 })
    }
  })

  it('T5: buildMock backfills a short difficulty from medium, then easy, then hard', () => {
    const hardOnly: Mix = { id: 'hard-only', label: 'Hard', weights: { hard: 1 } }
    // Hard pool is 2 short of the quota of 4.
    const plenty = mixBank(
      [sec('s', 4, [...many('h', 'hard', 2), ...many('m', 'medium', 5), ...many('e', 'easy', 5)])],
      [hardOnly],
    )
    expect(drawnDifficulties(plenty, buildMock(plenty, 's5', [], 'hard-only'))).toEqual({
      easy: 0,
      medium: 2,
      hard: 2,
    })
    // Medium runs out after one, so the rest comes from easy.
    const thin = mixBank(
      [sec('s', 4, [...many('h', 'hard', 2), ...many('m', 'medium', 1), ...many('e', 'easy', 5)])],
      [hardOnly],
    )
    expect(drawnDifficulties(thin, buildMock(thin, 's5', [], 'hard-only'))).toEqual({
      easy: 1,
      medium: 1,
      hard: 2,
    })
  })

  it('T6: buildMock fills the draw from untagged items after tagged backfill, skipping retired', () => {
    const all: Mix = { id: 'all-three', label: 'All', weights: { easy: 1, medium: 1, hard: 1 } }
    // 8 live items (3 tagged, 5 untagged) and one retired item.
    const pool = [
      tag('e1', 'easy', 't1'),
      tag('m1', 'medium', 't1'),
      tag('h1', 'hard', 't1'),
      tag('h-old', 'hard', 't1', true),
      ...Array.from({ length: 5 }, (_, i) => q(`u${i + 1}`, 't1')),
    ]
    const b = mixBank([sec('s', 6, pool)], [all])
    const got = buildMock(b, 'z9', [], 'all-three').sections[0]?.items.map((x) => x.id) ?? []
    expect(got).toHaveLength(6)
    expect(new Set(got).size).toBe(6)
    expect(got).not.toContain('h-old')
    expect(got).toEqual(expect.arrayContaining(['e1', 'm1', 'h1']))
    expect(got.filter((id) => id.startsWith('u'))).toHaveLength(3)
    // Draw larger than the live pool: capped at the 8 live items, retired still excluded.
    const over = mixBank([sec('s', 20, pool)], [all])
    const capped = buildMock(over, 'z9', [], 'all-three').sections[0]?.items.map((x) => x.id) ?? []
    expect(capped).toHaveLength(8)
    expect(new Set(capped).size).toBe(8)
    expect(capped).not.toContain('h-old')
  })

  it('T7: buildMock is deterministic per (bank, seed, mix) and the mix id changes the draw', () => {
    const twins: Mix[] = [
      { id: 'a-mix', label: 'A', weights: { medium: 1 } },
      { id: 'b-mix', label: 'B', weights: { medium: 1 } },
    ]
    const b = mixBank([sec('s', 4, many('m', 'medium', 12))], twins)
    expect(buildMock(b, 's1', [], 'a-mix')).toEqual(buildMock(b, 's1', [], 'a-mix'))
    const ids = (mixId: string) => buildMock(b, 's1', [], mixId).sections[0]?.items.map((x) => x.id)
    expect(ids('a-mix')).not.toEqual(ids('b-mix'))
  })

  it('T8: an unknown mix id draws exactly like no mix, and a bank without mixes ignores the mix id', () => {
    const hardHeavy: Mix = { id: 'hard-heavy', label: 'Hard', weights: { hard: 1 } }
    const items = [...many('e', 'easy', 5), ...many('m', 'medium', 5), ...many('h', 'hard', 5)]
    const withMixes = mixBank([sec('s', 4, items)], [hardHeavy])
    const noMixes = mixBank([sec('s', 4, items)])
    expect(buildMock(withMixes, 'k3x9q0', [], 'nope')).toEqual(buildMock(withMixes, 'k3x9q0'))
    expect(buildMock(noMixes, 'k3x9q0', [], 'hard-heavy')).toEqual(buildMock(noMixes, 'k3x9q0'))
  })

  it('T9: a mix exam carries the mix in id and title and keeps sectionOrder', () => {
    const hardHeavy: Mix = { id: 'hard-heavy', label: 'Hard', weights: { hard: 1 } }
    // Input is in reverse rank order, with unknown docRefs, so only a real sort passes.
    const known = Array.from({ length: 8 }, (_, i) => tag(`h${i + 1}`, 'hard', order[3 - (i % 4)]))
    const unknown = [tag('x1', 'hard', 'zz'), tag('x2', 'hard')]
    const b = mixBank([sec('s', 10, [...known, ...unknown])], [hardHeavy])
    const exam = buildMock(b, 'abc123', order, 'hard-heavy')
    expect(exam.id).toBe('final-hard-heavy-mock-abc123')
    expect(exam.title).toBe('Final Exam · Hard · Mock ABC123')
    const docs = (exam.sections[0]?.items ?? []).map((x) => x.docRef)
    // All 10 are drawn (draw equals the pool); known docRefs in section order, unknown last.
    expect(docs).toHaveLength(10)
    expect(docs.slice(0, 8)).toEqual(['t4', 't4', 't3', 't3', 't2', 't2', 't1', 't1'])
    expect(docs.slice(8)).toEqual(expect.arrayContaining(['zz', undefined]))
  })

  it('T10: remember and forget tell apart the same seed under different mixes', () => {
    const { map, storage } = kvStore()
    rememberMock(storage, 'SE3310', 'final', 'aaa111', undefined, 1)
    const stored = JSON.parse(map.get(mocksKey('SE3310', 'final')) ?? '[]') as Record<
      string,
      unknown
    >[]
    expect(Object.keys(stored[0] ?? {})).not.toContain('mix')
    rememberMock(storage, 'SE3310', 'final', 'aaa111', 'x', 2)
    rememberMock(storage, 'SE3310', 'final', 'aaa111', 'x', 3)
    expect(listMocks(storage, 'SE3310', 'final').map((m) => m.mix)).toEqual(['x', undefined])
    expect(forgetMock(storage, 'SE3310', 'final', 'aaa111', 'x')).toEqual([
      { seed: 'aaa111', createdAt: 1 },
    ])
  })

  it('T11: listMocks drops saved entries with an invalid mix id', () => {
    const { map, storage } = kvStore()
    map.set(
      mocksKey('SE3310', 'final'),
      JSON.stringify([
        { seed: 'aaa111', createdAt: 1, mix: 'Bad Id' },
        { seed: 'bbb222', createdAt: 2, mix: 5 },
        { seed: 'ccc333', createdAt: 3, mix: 'ok-1' },
        { seed: 'ddd444', createdAt: 4 },
      ]),
    )
    const got = listMocks(storage, 'SE3310', 'final')
    expect(got.map((m) => m.seed)).toEqual(['ddd444', 'ccc333'])
    expect(got.map((m) => m.mix)).toEqual([undefined, 'ok-1'])
  })
})
