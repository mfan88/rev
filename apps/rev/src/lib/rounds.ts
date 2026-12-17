/**
 * Mastery rounds: a correct answer clears the question; misses come back later in the round
 * and again in the next one. State is kept in AsyncStorage per course and deck and synced
 * last-write-wins through `client.round` / `client.putRound`, so the Mac and the phone share one
 * round.
 */
import type { Client } from '@review/api'
import { asyncKV, type KV } from './progress'

export const REQUEUE_GAP = 3

export type MasteryState = {
  v: 1
  /** 1-based */
  round: number
  /** This round's ids in the order the round started. */
  order: string[]
  /** Ids still to clear this round; head is the current question. */
  queue: string[]
  /** Wrong attempts this round. */
  misses: Record<string, number>
  /** ms of the last change */
  updated: number
}

const fresh = (round: number, ids: string[], now: number): MasteryState => ({
  v: 1,
  round,
  order: [...ids],
  queue: [...ids],
  misses: {},
  updated: now,
})

export function startMastery(ids: string[], now: number): MasteryState {
  return fresh(1, ids, now)
}

/** Correct drops the head; wrong counts a miss and re-inserts the head REQUEUE_GAP places later. */
export function answerMastery(s: MasteryState, correct: boolean, now: number): MasteryState {
  const [head, ...rest] = s.queue
  if (head === undefined) return s
  if (correct) return { ...s, queue: rest, updated: now }
  const at = Math.min(REQUEUE_GAP, rest.length)
  return {
    ...s,
    queue: [...rest.slice(0, at), head, ...rest.slice(at)],
    misses: { ...s.misses, [head]: (s.misses[head] ?? 0) + 1 },
    updated: now,
  }
}

/** "Review later": the head moves REQUEUE_GAP places back without counting a miss. */
export function deferMastery(s: MasteryState, now: number): MasteryState {
  const [head, ...rest] = s.queue
  if (head === undefined || rest.length === 0) return s
  const at = Math.min(REQUEUE_GAP, rest.length)
  return { ...s, queue: [...rest.slice(0, at), head, ...rest.slice(at)], updated: now }
}

/**
 * Identifies the question on screen, so the question view remounts (fresh answer, "Next" works)
 * whenever the round moves on. It includes the head's miss count because a miss on the last
 * question left puts that same question back at the head with the queue unchanged in length.
 */
export const turnKey = (s: MasteryState): string => {
  const head = s.queue[0] ?? ''
  return `${s.round}:${head}:${s.queue.length}:${s.misses[head] ?? 0}`
}

export const cleared = (s: MasteryState): number => s.order.length - s.queue.length

export const roundDone = (s: MasteryState): boolean => s.queue.length === 0

/** Ids missed at least once this round, most misses first, ties in round order. */
export function struggled(s: MasteryState): { id: string; misses: number }[] {
  return s.order
    .map((id, i) => ({ id, misses: s.misses[id] ?? 0, i }))
    .filter((x) => x.misses >= 1)
    .sort((a, b) => b.misses - a.misses || a.i - b.i)
    .map(({ id, misses }) => ({ id, misses }))
}

/** Next round with the struggled ids, hardest first; undefined when nothing was missed. */
export function nextRound(s: MasteryState, now: number): MasteryState | undefined {
  const ids = struggled(s).map((x) => x.id)
  return ids.length ? fresh(s.round + 1, ids, now) : undefined
}

/**
 * Align a stored state with the deck: drop ids no longer live; in round 1 append live ids
 * missing from the round (deck order). `updated` is bumped only when something changed.
 */
export function reconcile(s: MasteryState, liveIds: string[], now: number): MasteryState {
  const live = new Set(liveIds)
  const order = s.order.filter((id) => live.has(id))
  const queue = s.queue.filter((id) => live.has(id))
  const misses: Record<string, number> = {}
  for (const [id, n] of Object.entries(s.misses)) if (live.has(id)) misses[id] = n
  let changed =
    order.length !== s.order.length ||
    queue.length !== s.queue.length ||
    Object.keys(misses).length !== Object.keys(s.misses).length
  if (s.round === 1) {
    const known = new Set(order)
    for (const id of liveIds) {
      if (known.has(id)) continue
      known.add(id)
      order.push(id)
      queue.push(id)
      changed = true
    }
  }
  return changed ? { ...s, order, queue, misses, updated: now } : s
}

const isStrings = (x: unknown): x is string[] =>
  Array.isArray(x) && x.every((v) => typeof v === 'string')
const isCount = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0

/** Validate a stored/remote state; undefined on anything off. Returns a fresh copy. */
export function parseMastery(x: unknown): MasteryState | undefined {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return undefined
  const r = x as Record<string, unknown>
  const { v, round, order, queue, misses, updated } = r
  if (v !== 1) return undefined
  if (!Number.isInteger(round) || (round as number) < 1) return undefined
  if (!isStrings(order) || !isStrings(queue)) return undefined
  if (typeof updated !== 'number' || !Number.isFinite(updated)) return undefined
  if (typeof misses !== 'object' || misses === null || Array.isArray(misses)) return undefined
  const inOrder = new Set(order)
  if (inOrder.size !== order.length || !queue.every((id) => inOrder.has(id))) return undefined
  if (new Set(queue).size !== queue.length) return undefined
  const m: Record<string, number> = {}
  for (const [id, n] of Object.entries(misses)) {
    if (!isCount(n)) return undefined
    m[id] = n
  }
  return { v: 1, round: round as number, order: [...order], queue: [...queue], misses: m, updated }
}

/** The state with the larger `updated`; `a` on ties. */
export function newest(a?: MasteryState, b?: MasteryState): MasteryState | undefined {
  if (!a) return b
  if (!b) return a
  return b.updated > a.updated ? b : a
}

/** Fisher–Yates shuffle into a new array. */
export function shuffled<T>(xs: readonly T[], rand: () => number = Math.random): T[] {
  const out = [...xs]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j] as T, out[i] as T]
  }
  return out
}

/**
 * For mixed decks: a stored round still running in deck order (started before mixing was on) gets its
 * remaining queue shuffled once. A queue that is already mixed is left alone, so progress and order survive reloads.
 */
export function mixQueue(
  s: MasteryState,
  deckIds: string[],
  now: number,
  rand: () => number = Math.random,
): MasteryState {
  if (s.queue.length < 3) return s
  const pos = new Map(deckIds.map((id, i) => [id, i]))
  const idx = s.queue.map((id) => pos.get(id) ?? -1)
  const inDeckOrder = idx.every((p, i) => i === 0 || p > (idx[i - 1] as number))
  if (!inDeckOrder) return s
  return { ...s, queue: shuffled(s.queue, rand), updated: now }
}

// ---- sync -------------------------------------------------------------------

export type RoundsApi = Pick<Client, 'round' | 'putRound'>

const TIMEOUT_MS = 5000
const RETRY_MS = 2000

const storageKey = (course: string, deck: string) => `mastery:${course}:${deck}`

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Rejects after `ms`, so an unreachable server falls back to the local copy quickly. */
function timed<T>(p: Promise<T>, ms = TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms)
    p.then(
      (v) => {
        clearTimeout(t)
        resolve(v)
      },
      (e: unknown) => {
        clearTimeout(t)
        reject(e)
      },
    )
  })
}

export type Loaded = {
  state: MasteryState | undefined
  /** True only when the server copy was actually read. */
  remote: boolean
}

export function createRounds(kv: KV, opts: { retryMs?: number; timeoutMs?: number } = {}) {
  const retryMs = opts.retryMs ?? RETRY_MS

  async function readLocal(course: string, deck: string): Promise<MasteryState | undefined> {
    try {
      const raw = await kv.getItem(storageKey(course, deck))
      return raw ? parseMastery(JSON.parse(raw)) : undefined
    } catch {
      return undefined
    }
  }

  async function writeLocal(course: string, deck: string, s: MasteryState) {
    await kv.setItem(storageKey(course, deck), JSON.stringify(s)).catch(() => undefined)
  }

  async function fetchRemote(api: RoundsApi, course: string, deck: string) {
    try {
      const { state, updated } = await timed(api.round(course, deck), opts.timeoutMs)
      if (typeof updated !== 'number') return undefined
      if (state == null) return { state: undefined, updated }
      const parsed = parseMastery(state)
      return parsed ? { state: parsed, updated } : undefined
    } catch {
      return undefined
    }
  }

  /** PUT once. True when the server answered (stored or not; not stored = it holds a newer copy). */
  async function put(api: RoundsApi, course: string, deck: string, s: MasteryState) {
    try {
      await timed(api.putRound(course, deck, s, s.updated), opts.timeoutMs)
      return true
    } catch {
      return false
    }
  }

  type Slot = { busy: Promise<void> | undefined; next: MasteryState | undefined }
  const slots = new Map<string, Slot>()

  async function drain(api: RoundsApi, course: string, deck: string, slot: Slot) {
    while (slot.next) {
      const s = slot.next
      slot.next = undefined
      if (await put(api, course, deck, s)) continue
      await wait(retryMs)
      // Retry once, with the latest state if another save came in meanwhile.
      const latest = slot.next ?? s
      slot.next = undefined
      await put(api, course, deck, latest)
    }
  }

  /** At most one PUT in flight per course+deck; saves made meanwhile collapse to the latest. */
  function push(api: RoundsApi, course: string, deck: string, s: MasteryState) {
    const key = storageKey(course, deck)
    let slot = slots.get(key)
    if (!slot) {
      slot = { busy: undefined, next: undefined }
      slots.set(key, slot)
    }
    slot.next = s
    if (!slot.busy) {
      const sl = slot
      sl.busy = drain(api, course, deck, sl).finally(() => {
        sl.busy = undefined
      })
    }
  }

  return {
    /** Newest of local and server. If local is newer than the server copy, push it. */
    async load(api: RoundsApi, course: string, deck: string): Promise<Loaded> {
      const [local, remote] = await Promise.all([
        readLocal(course, deck),
        fetchRemote(api, course, deck),
      ])
      if (!remote) return { state: local, remote: false }
      const best = newest(local, remote.state)
      if (best && best === local && local.updated > remote.updated) push(api, course, deck, local)
      else if (best && best !== local) await writeLocal(course, deck, best)
      return { state: best, remote: true }
    },

    /** Save locally now; unless `push: false`, queue a PUT (never throws). */
    async save(
      api: RoundsApi,
      course: string,
      deck: string,
      s: MasteryState,
      o: { push?: boolean } = {},
    ): Promise<void> {
      await writeLocal(course, deck, s)
      if (o.push !== false) push(api, course, deck, s)
    },

    /** Resolves when queued PUTs for this deck have finished (tests). */
    async flushed(course: string, deck: string): Promise<void> {
      await slots.get(storageKey(course, deck))?.busy
    },
  }
}

/** The app's round store. */
export const rounds = createRounds(asyncKV)
