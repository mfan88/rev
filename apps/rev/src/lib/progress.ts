/**
 * Review progress on this device: FSRS card states and the append-only event log that the
 * server merges across devices (`client.pushProgress` / `client.progress`), stored in
 * AsyncStorage. Pure parts (schedule, applyEvents, pickDue) are exported for tests.
 */
import type { Client } from '@review/api'
import type { Item, ReviewEvent } from '@review/schema'
import { addAnswer, buildTallies, type DayTally, type Tallies } from './study-stats'

// ---- storage ----------------------------------------------------------------

/** The slice of AsyncStorage this module needs; tests pass an in-memory one. */
export type KV = {
  getItem(key: string): Promise<string | null>
  setItem(key: string, value: string): Promise<void>
  removeItem(key: string): Promise<void>
}

// Loaded lazily so the pure functions here run under Vitest without React Native.
const store = () => import('@react-native-async-storage/async-storage').then((m) => m.default)

/** AsyncStorage on iOS, localStorage on web. */
export const asyncKV: KV = {
  getItem: (k) => store().then((s) => s.getItem(k)),
  setItem: (k, v) => store().then((s) => s.setItem(k, v)),
  removeItem: (k) => store().then((s) => s.removeItem(k)),
}

/** Random v4-style id. Hermes has no `crypto.randomUUID`; event ids need only be unique. */
export function randomId(rnd: () => number = Math.random): string {
  const hex = (n: number) =>
    Array.from({ length: n }, () => Math.floor(rnd() * 16).toString(16)).join('')
  const variant = (8 + Math.floor(rnd() * 4)).toString(16)
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${variant}${hex(3)}-${hex(12)}`
}

// ---- FSRS-lite: FSRS-4.5 default weights, 90% retention (interval = stability) -------

export type CardState = {
  due: number
  stability: number
  difficulty: number
  reps: number
  lapses: number
  last: number
}
export type Grade = 1 | 2 | 3 | 4

const W = [
  0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072,
  0.0793, 0.3246, 1.587, 0.2272, 2.8755,
] as const
const w = (i: number) => W[i] as number
const DAY = 86_400_000
const MINUTE = 60_000
const FACTOR = 19 / 81

const clampD = (d: number) => Math.min(10, Math.max(1, d))
const retrievability = (days: number, s: number) => (1 + (FACTOR * days) / s) ** -0.5
const days = (s: number) => Math.max(1, Math.round(s)) * DAY

export function schedule(state: CardState | undefined, grade: Grade, now: number): CardState {
  if (!state) {
    const stability = w(grade - 1)
    return {
      due: now + (grade === 1 ? MINUTE : days(stability)),
      stability,
      difficulty: clampD(w(4) - w(5) * (grade - 3)),
      reps: 1,
      lapses: 0,
      last: now,
    }
  }
  const { stability: s, difficulty: d } = state
  const t = Math.max(0, (now - state.last) / DAY)
  const r = retrievability(t, s)
  const nd = clampD(w(7) * w(4) + (1 - w(7)) * (d - w(6) * (grade - 3)))
  let ns: number
  if (grade === 1) {
    ns = Math.min(s, w(11) * d ** -w(12) * ((s + 1) ** w(13) - 1) * Math.exp(w(14) * (1 - r)))
  } else {
    const hard = grade === 2 ? w(15) : 1
    const easy = grade === 4 ? w(16) : 1
    ns =
      s *
      (1 + Math.exp(w(8)) * (11 - d) * s ** -w(9) * (Math.exp(w(10) * (1 - r)) - 1) * hard * easy)
  }
  ns = Math.max(0.01, ns)
  return {
    due: now + (grade === 1 ? MINUTE : days(ns)),
    stability: ns,
    difficulty: nd,
    reps: state.reps + 1,
    lapses: state.lapses + (grade === 1 ? 1 : 0),
    last: now,
  }
}

export const isDue = (state: CardState, now: number) => state.due <= now

/** Days until the next review if `grade` were given now, for the grade buttons ("3d"). */
export function intervalLabel(state: CardState | undefined, grade: Grade, now: number): string {
  const ms = schedule(state, grade, now).due - now
  if (ms < DAY) return `${Math.max(1, Math.round(ms / MINUTE))}m`
  const d = Math.round(ms / DAY)
  return d < 30 ? `${d}d` : d < 365 ? `${Math.round(d / 30)}mo` : `${Math.round(d / 365)}y`
}

// ---- pure reducers ----------------------------------------------------------

export type CardMap = Map<string, CardState>

export const cardKey = (course: string, item: string) => `${course}:${item}`

/**
 * Dedupes by event id, applies oldest first, and ignores events older than the card's last
 * review (they stay in the log but cannot regress the state). Does not mutate input.
 */
export function applyEvents(states: CardMap, events: ReviewEvent[]): CardMap {
  const out = new Map(states)
  const seen = new Set<string>()
  const sorted = [...events].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
  for (const e of sorted) {
    if (seen.has(e.id)) continue
    seen.add(e.id)
    const k = cardKey(e.course, e.item)
    const prev = out.get(k)
    if (prev && e.at < prev.last) continue
    out.set(k, schedule(prev, e.grade, e.at))
  }
  return out
}

/** Due cards first (oldest due first), then new cards in deck order; retired excluded. */
export function pickDue(
  states: ReadonlyMap<string, CardState>,
  items: Item[],
  now: number,
  cap = Number.POSITIVE_INFINITY,
): Item[] {
  const due: { item: Item; at: number }[] = []
  const fresh: Item[] = []
  for (const item of items) {
    if (item.retired) continue
    const s = states.get(item.id)
    if (!s) fresh.push(item)
    else if (isDue(s, now)) due.push({ item, at: s.due })
  }
  due.sort((a, b) => a.at - b.at)
  return [...due.map((d) => d.item), ...fresh].slice(0, cap)
}

/**
 * Every live card, for a self-paced pass through a set: what `pickDue` gives first, then the cards
 * not due yet, soonest due first.
 */
export function orderAll(
  states: ReadonlyMap<string, CardState>,
  items: Item[],
  now: number,
): Item[] {
  const first = pickDue(states, items, now)
  const seen = new Set(first.map((i) => i.id))
  const later = items
    .filter((i) => !i.retired && !seen.has(i.id))
    .map((item) => ({ item, at: states.get(item.id)?.due ?? 0 }))
    .sort((a, b) => a.at - b.at)
  return [...first, ...later.map((l) => l.item)]
}

export type PullResponse = { events: ReviewEvent[]; now: number }

export function parsePull(b: unknown): PullResponse | undefined {
  const r = b as Partial<PullResponse> | null
  return r && Array.isArray(r.events) && typeof r.now === 'number'
    ? { events: r.events, now: r.now }
    : undefined
}

/** Next cursor is the server's `now` (received-time based); never regress. */
export const nextCursor = (resp: PullResponse, prev: number) => Math.max(prev, resp.now)

// ---- the device store -------------------------------------------------------

type Doc = {
  v: 1
  device: string
  cursor: number
  /** Recorded here, not yet accepted by the server. */
  pending: ReviewEvent[]
  /** Ids already applied (newest last), so the server echoing our own events is a no-op. */
  seen: string[]
  cards: Record<string, CardState>
  /** Answers and time studied per course and day (lib/study-stats). */
  tallies: Tallies
  /** 1 once `tallies` has been rebuilt from the server's whole log. */
  tv?: 1
}

/** Ids kept for dedupe; the pull cursor means only recent ones can come back. */
const SEEN_CAP = 5000

const freshDoc = (): Doc => ({
  v: 1,
  device: randomId(),
  cursor: 0,
  pending: [],
  seen: [],
  cards: {},
  tallies: {},
  tv: 1,
})

function parseDoc(raw: string | null): Doc | undefined {
  if (!raw) return undefined
  try {
    const d = JSON.parse(raw) as Partial<Doc>
    if (d.v !== 1 || typeof d.device !== 'string') return undefined
    return {
      v: 1,
      device: d.device,
      cursor: typeof d.cursor === 'number' ? d.cursor : 0,
      pending: Array.isArray(d.pending) ? d.pending : [],
      seen: Array.isArray(d.seen) ? d.seen : [],
      cards: d.cards && typeof d.cards === 'object' ? d.cards : {},
      tallies: d.tallies && typeof d.tallies === 'object' ? d.tallies : {},
      tv: d.tv === 1 ? 1 : undefined,
    }
  } catch {
    return undefined
  }
}

export type ProgressApi = Pick<Client, 'pushProgress' | 'progress'>

export function createProgress(kv: KV, key = 'rev:progress') {
  let doc: Promise<Doc> | undefined
  /** Writes run one at a time so two quick answers cannot lose each other. */
  let chain: Promise<unknown> = Promise.resolve()
  const listeners = new Set<() => void>()

  const load = () => {
    doc ??= kv
      .getItem(key)
      .catch(() => null)
      .then((raw) => parseDoc(raw) ?? freshDoc())
    return doc
  }

  function mutate<T>(fn: (d: Doc) => T): Promise<T> {
    const run = chain.then(async () => {
      const d = await load()
      const out = fn(d)
      d.seen = d.seen.slice(-SEEN_CAP)
      await kv.setItem(key, JSON.stringify(d)).catch(() => undefined)
      for (const l of listeners) l()
      return out
    })
    chain = run.catch(() => undefined)
    return run
  }

  let syncing: Promise<boolean> | undefined

  async function doSync(api: ProgressApi): Promise<boolean> {
    const d = await load()
    const out = d.pending.slice()
    if (out.length) {
      await api.pushProgress(out)
      const sent = new Set(out.map((e) => e.id))
      await mutate((x) => {
        x.pending = x.pending.filter((e) => !sent.has(e.id))
      })
    }
    // Stores from before the tallies existed rebuild them once from the whole log.
    let counted: Set<string> | undefined
    if (!d.tv) {
      const all = parsePull(await api.progress(0))
      if (all) {
        counted = new Set(all.events.map((e) => e.id))
        await mutate((x) => {
          const extra = x.pending.filter((e) => !counted?.has(e.id))
          x.tallies = buildTallies([...all.events, ...extra])
          x.tv = 1
        })
      }
    }
    const body = parsePull(await api.progress(d.cursor))
    if (!body) return false
    await mutate((x) => {
      const known = new Set(x.seen)
      const fresh = body.events.filter((e) => !known.has(e.id))
      const tallied = new Set(counted)
      for (const e of fresh) {
        if (tallied.has(e.id)) continue
        tallied.add(e.id)
        addAnswer(x.tallies, e)
      }
      if (fresh.length) {
        const keys = [...new Set(fresh.map((e) => cardKey(e.course, e.item)))]
        const current: CardMap = new Map()
        for (const k of keys) {
          const s = x.cards[k]
          if (s) current.set(k, s)
        }
        const next = applyEvents(current, fresh)
        for (const k of keys) {
          const s = next.get(k)
          if (s) x.cards[k] = s
        }
        x.seen.push(...new Set(fresh.map((e) => e.id)))
      }
      x.cursor = nextCursor(body, x.cursor)
    })
    return true
  }

  return {
    /** Log a review and update the card. Never throws for storage errors. */
    record(course: string, item: string, grade: Grade, at = Date.now()): Promise<ReviewEvent> {
      return mutate((d) => {
        const event: ReviewEvent = { id: randomId(), course, item, grade, at, device: d.device }
        const k = cardKey(course, item)
        d.cards[k] = schedule(d.cards[k], grade, at)
        addAnswer(d.tallies, event)
        d.pending.push(event)
        d.seen.push(event.id)
        return event
      })
    },

    /** Card states of one course, keyed by item id. */
    async cardStates(course: string): Promise<CardMap> {
      await chain
      const d = await load()
      const prefix = `${course}:`
      const out: CardMap = new Map()
      for (const [k, s] of Object.entries(d.cards))
        if (k.startsWith(prefix)) out.set(k.slice(prefix.length), s)
      return out
    },

    /** Answers and time studied in one course, by local day. */
    async tallies(course: string): Promise<Record<string, DayTally>> {
      await chain
      return { ...(await load()).tallies[course] }
    },

    /** Events still waiting for the server. */
    async pendingCount(): Promise<number> {
      await chain
      return (await load()).pending.length
    },

    /** Push unsynced events, pull remote ones. Resolves false (never throws) on failure. */
    sync(api: ProgressApi): Promise<boolean> {
      syncing ??= doSync(api)
        .catch(() => false)
        .finally(() => {
          syncing = undefined
        })
      return syncing
    },

    /** Called after every change (for screens that show due counts). */
    subscribe(fn: () => void): () => void {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
}

export type Progress = ReturnType<typeof createProgress>

/** The app's progress store. */
export const progress = createProgress(asyncKV)
