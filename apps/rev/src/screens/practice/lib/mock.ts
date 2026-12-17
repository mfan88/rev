import type { Bank, Difficulty, DocSection, Exam, Item, Mix } from '@review/schema'

/** 32-bit FNV-1a hash of a string. */
export function hashString(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** mulberry32: a small seeded PRNG returning floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle<T>(xs: T[], rnd: () => number): T[] {
  const out = [...xs]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    const tmp = out[i] as T
    out[i] = out[j] as T
    out[j] = tmp
  }
  return out
}

/** Doc section ids in tree order (depth first), for ordering drawn items by topic. */
export function flattenSections(sections: DocSection[]): string[] {
  return sections.flatMap((s) => [s.id, ...flattenSections(s.children ?? [])])
}

const SEED = /^[a-z0-9]{1,12}$/

/** Normalise a typed mock code; undefined when it can't be a seed. */
export function parseSeed(raw: string | undefined): string | undefined {
  const s = (raw ?? '').trim().toLowerCase()
  return SEED.test(s) ? s : undefined
}

/** A fresh 6-char lowercase base36 seed. */
export function newSeed(rnd: () => number = Math.random): string {
  // Hermes has no crypto.getRandomValues; a mock code needs no cryptographic randomness.
  return Array.from({ length: 6 }, () => Math.floor(rnd() * 36).toString(36)).join('')
}

/** Draw `n` items, spreading picks across docRef groups (round-robin over shuffled groups). */
function draw(items: Item[], n: number, rnd: () => number): Item[] {
  const groups = new Map<string, Item[]>()
  for (const item of items) {
    const key = item.docRef ?? ''
    const g = groups.get(key)
    if (g) g.push(item)
    else groups.set(key, [item])
  }
  const queues = shuffle(
    [...groups.values()].map((g) => shuffle(g, rnd)),
    rnd,
  )
  const out: Item[] = []
  let round = 0
  while (out.length < n) {
    let took = false
    for (const q of queues) {
      const item = q[round]
      if (item === undefined) continue
      took = true
      out.push(item)
      if (out.length >= n) break
    }
    if (!took) break
    round += 1
  }
  return out
}

/** docRef → id of its top-level manifest section (a top-level id maps to itself). */
export function topicMap(sections: DocSection[]): Map<string, string> {
  const out = new Map<string, string>()
  const walk = (s: DocSection, top: string) => {
    out.set(s.id, top)
    for (const c of s.children ?? []) walk(c, top)
  }
  for (const s of sections) walk(s, s.id)
  return out
}

const DIFFS: Difficulty[] = ['easy', 'medium', 'hard']

/** Split `total` by `sizes` proportionally (largest remainder, ties by index), each capped by its size. */
function apportion(sizes: number[], k: number, order: number[]): number[] {
  const total = sizes.reduce((a, b) => a + b, 0)
  const want = Math.min(Math.max(0, k), total)
  if (total === 0) return sizes.map(() => 0)
  const base = sizes.map((s) => Math.floor((s * want) / total))
  let extra = want - base.reduce((a, b) => a + b, 0)
  const byRem = [...order].sort(
    (a, b) =>
      (((sizes[b] as number) * want) % total) - (((sizes[a] as number) * want) % total) ||
      order.indexOf(a) - order.indexOf(b),
  )
  for (const i of byRem) {
    if (extra <= 0) break
    if ((base[i] as number) < (sizes[i] as number)) {
      base[i] = (base[i] as number) + 1
      extra -= 1
    }
  }
  return base
}

/** Split n by weights with largest remainder (ties: easy, medium, hard). */
export function mixQuota(weights: Mix['weights'], n: number): Record<Difficulty, number> {
  const w = DIFFS.map((d) => Math.max(0, weights[d] ?? 0))
  const sum = w.reduce((a, b) => a + b, 0)
  const out: Record<Difficulty, number> = { easy: 0, medium: 0, hard: 0 }
  if (sum <= 0 || n <= 0) return out
  const exact = w.map((x) => (x / sum) * n)
  const base = exact.map(Math.floor)
  let extra = n - base.reduce((a, b) => a + b, 0)
  const idx = [0, 1, 2].sort(
    (a, b) =>
      (exact[b] as number) - (base[b] as number) - ((exact[a] as number) - (base[a] as number)) ||
      a - b,
  )
  for (const i of idx) {
    if (extra <= 0) break
    if ((w[i] as number) > 0) {
      base[i] = (base[i] as number) + 1
      extra -= 1
    }
  }
  DIFFS.forEach((d, i) => {
    out[d] = base[i] as number
  })
  return out
}

/** Pick `n` from `pool`, spread across topics in proportion to pool size; random within a topic. */
function pickByTopic(
  pool: Item[],
  n: number,
  rnd: () => number,
  topics: Map<string, string> | undefined,
): Item[] {
  if (n <= 0 || pool.length === 0) return []
  const groups = new Map<string, Item[]>()
  for (const item of pool) {
    const key = topics?.get(item.docRef ?? '') ?? item.docRef ?? ''
    const g = groups.get(key)
    if (g) g.push(item)
    else groups.set(key, [item])
  }
  const lists = [...groups.values()]
  const order = shuffle(
    lists.map((_, i) => i),
    rnd,
  )
  const counts = apportion(
    lists.map((l) => l.length),
    n,
    order,
  )
  return lists.flatMap((l, i) => shuffle(l, rnd).slice(0, counts[i]))
}

function drawMixed(
  live: Item[],
  n: number,
  weights: Mix['weights'],
  rnd: () => number,
  topics: Map<string, string> | undefined,
): Item[] {
  const quota = mixQuota(weights, n)
  const taken = new Set<Item>()
  const out: Item[] = []
  const add = (xs: Item[]) => {
    for (const x of xs) {
      taken.add(x)
      out.push(x)
    }
  }
  const short: Record<Difficulty, number> = { easy: 0, medium: 0, hard: 0 }
  for (const d of DIFFS) {
    const got = pickByTopic(
      live.filter((i) => i.difficulty === d),
      quota[d],
      rnd,
      topics,
    )
    add(got)
    short[d] = quota[d] - got.length
  }
  for (const d of DIFFS) {
    for (const from of ['medium', 'easy', 'hard'] as const) {
      if (short[d] <= 0) break
      if (from === d) continue
      const got = pickByTopic(
        live.filter((i) => i.difficulty === from && !taken.has(i)),
        short[d],
        rnd,
        topics,
      )
      add(got)
      short[d] -= got.length
    }
  }
  const left = n - out.length
  if (left > 0) {
    add(
      pickByTopic(
        live.filter((i) => !taken.has(i)),
        left,
        rnd,
        topics,
      ),
    )
  }
  return out
}

/**
 * A mock exam drawn from `bank`, deterministic for (bank, seed).
 * Drawn items are ordered by their docRef's position in `sectionOrder` (unknown last, stable).
 */
export function buildMock(
  bank: Bank,
  seed: string,
  sectionOrder: string[] = [],
  mixId?: string,
  topics?: Map<string, string>,
): Exam {
  const mix = mixId === undefined ? undefined : bank.mixes?.find((m) => m.id === mixId)
  const rank = new Map(sectionOrder.map((id, i) => [id, i]))
  const pos = (item: Item) =>
    (item.docRef !== undefined ? rank.get(item.docRef) : undefined) ?? Number.MAX_SAFE_INTEGER
  return {
    version: 1,
    id: mix ? `${bank.id}-${mix.id}-mock-${seed}` : `${bank.id}-mock-${seed}`,
    title: mix
      ? `${bank.title} · ${mix.label} · Mock ${seed.toUpperCase()}`
      : `${bank.title} · Mock ${seed.toUpperCase()}`,
    durationMin: bank.durationMin,
    sections: bank.sections.map((sec) => {
      const live = sec.items.filter((i) => !i.retired)
      const rnd = mulberry32(
        hashString(mix ? `${bank.id}:${seed}:${mix.id}:${sec.id}` : `${bank.id}:${seed}:${sec.id}`),
      )
      const picked = mix
        ? drawMixed(live, sec.draw, mix.weights, rnd, topics)
        : draw(live, sec.draw, rnd)
      const items = picked
        .map((item, i) => ({ item, i, p: pos(item) }))
        .sort((a, b) => a.p - b.p || a.i - b.i)
        .map((x) => x.item)
      return {
        title: sec.title,
        ...(sec.description !== undefined && { description: sec.description }),
        marks: sec.marks,
        ...(sec.minutes !== undefined && { minutes: sec.minutes }),
        ...(sec.scoring !== undefined && { scoring: sec.scoring }),
        items,
      }
    }),
  }
}

export type SavedMock = { seed: string; createdAt: number; mix?: string }
const MIX_ID = /^[a-z0-9][a-z0-9-]*$/
type KV = Pick<Storage, 'getItem' | 'setItem'>

export const mocksKey = (course: string, bank: string) => `mocks:${course}:${bank}`
/** Storage key of a mock's exam state (same scheme as exams: `exam:<CODE>:<exam id>`). */
export const mockStateKey = (course: string, exam: Exam) => `exam:${course}:${exam.id}`

/** Saved mocks for a course bank, newest first. */
export function listMocks(storage: KV | undefined, course: string, bank: string): SavedMock[] {
  try {
    const raw = JSON.parse(storage?.getItem(mocksKey(course, bank)) ?? '[]') as unknown
    if (!Array.isArray(raw)) return []
    return raw
      .filter(
        (m): m is SavedMock =>
          typeof m?.seed === 'string' &&
          parseSeed(m.seed) === m.seed &&
          typeof m?.createdAt === 'number' &&
          (m.mix === undefined || (typeof m.mix === 'string' && MIX_ID.test(m.mix))),
      )
      .sort((a, b) => b.createdAt - a.createdAt)
  } catch {
    return []
  }
}

function writeMocks(storage: KV | undefined, course: string, bank: string, list: SavedMock[]) {
  try {
    storage?.setItem(mocksKey(course, bank), JSON.stringify(list))
  } catch {
    // storage full or unavailable: the list just won't persist
  }
}

/** Remember a mock (no-op when the (seed, mix) is already listed). Returns the new list. */
export function rememberMock(
  storage: KV | undefined,
  course: string,
  bank: string,
  seed: string,
  mix?: string,
  now: number = Date.now(),
): SavedMock[] {
  const list = listMocks(storage, course, bank)
  if (list.some((m) => m.seed === seed && m.mix === mix)) return list
  const next = [{ seed, createdAt: now, ...(mix !== undefined && { mix }) }, ...list]
  writeMocks(storage, course, bank, next)
  return next
}

export function forgetMock(
  storage: KV | undefined,
  course: string,
  bank: string,
  seed: string,
  mix?: string,
): SavedMock[] {
  const next = listMocks(storage, course, bank).filter((m) => !(m.seed === seed && m.mix === mix))
  writeMocks(storage, course, bank, next)
  return next
}
