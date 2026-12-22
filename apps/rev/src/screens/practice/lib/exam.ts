import type { Exam, GradeResult, Item, Scoring } from '@review/schema'
import {
  type GridAnswers,
  type ProblemAnswers,
  parseJson,
  scoreGrid,
  scoreProblem,
} from './problem'

export type ExamPhase = 'intro' | 'running' | 'submitted'

export type ExamState = {
  phase: ExamPhase
  /** Flat ids of the live items, in exam order. */
  ids: string[]
  durationMs: number
  startedAt: number
  submittedAt: number
  autoSubmitted: boolean
  current: number
  /** When the current question was opened (for time spent). */
  since: number
  /** Points earned per answered item, 0..1. Absent = unanswered / not graded. */
  points: Record<string, number>
  /** Last checked answer per item (mcq: indices as strings; short: text; order/cloze: texts). */
  answers: Record<string, string | string[]>
  flagged: string[]
  /** Milliseconds spent per item. */
  spent: Record<string, number>
  /** Grader feedback per diagram, kept for the review. Absent in older saved exams. */
  feedback?: Record<string, GradeResult>
  /** Claude's feedback (Markdown) per regraded short answer. Absent in older saved exams. */
  judged?: Record<string, string>
}

export type ExamAction =
  | { type: 'start'; now: number }
  | { type: 'goto'; index: number; now: number }
  | { type: 'answer'; id: string; points: number; value?: string | string[] }
  | { type: 'flag'; id: string }
  | { type: 'tick'; now: number }
  | { type: 'submit'; now: number }
  /** A diagram graded after submit. */
  | { type: 'grade'; id: string; points: number; result?: GradeResult }
  /** A short answer regraded by Claude after submit. Never lowers the points. */
  | { type: 'judge'; id: string; points: number; feedback: string }

const live = (items: Item[]) => items.filter((i) => !i.retired)

export const examItems = (exam: Exam): Item[] => exam.sections.flatMap((s) => live(s.items))

export function initExam(exam: Exam): ExamState {
  return {
    phase: 'intro',
    ids: examItems(exam).map((i) => i.id),
    durationMs: exam.durationMin * 60_000,
    startedAt: 0,
    submittedAt: 0,
    autoSubmitted: false,
    current: 0,
    since: 0,
    points: {},
    answers: {},
    flagged: [],
    spent: {},
  }
}

export const deadline = (s: ExamState) => s.startedAt + s.durationMs
export const remainingMs = (s: ExamState, now: number) => Math.max(0, deadline(s) - now)

function addSpent(s: ExamState, now: number): Record<string, number> {
  const id = s.ids[s.current]
  if (id === undefined) return s.spent
  const end = Math.min(now, deadline(s))
  const dt = Math.max(0, end - s.since)
  return { ...s.spent, [id]: (s.spent[id] ?? 0) + dt }
}

function submit(s: ExamState, now: number, auto: boolean): ExamState {
  const at = Math.min(now, deadline(s))
  return { ...s, spent: addSpent(s, now), phase: 'submitted', submittedAt: at, autoSubmitted: auto }
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

export function reduce(s: ExamState, a: ExamAction): ExamState {
  switch (a.type) {
    case 'start':
      if (s.phase !== 'intro') return s
      return { ...s, phase: 'running', startedAt: a.now, since: a.now, current: 0 }
    case 'goto': {
      if (s.phase !== 'running') return s
      const index = Math.min(Math.max(0, a.index), s.ids.length - 1)
      return {
        ...s,
        spent: addSpent(s, a.now),
        current: index,
        since: Math.min(a.now, deadline(s)),
      }
    }
    case 'answer':
      if (s.phase !== 'running' || !s.ids.includes(a.id)) return s
      return {
        ...s,
        points: { ...s.points, [a.id]: clamp01(a.points) },
        answers: a.value === undefined ? s.answers : { ...s.answers, [a.id]: a.value },
      }
    case 'flag':
      if (s.phase !== 'running' || !s.ids.includes(a.id)) return s
      return {
        ...s,
        flagged: s.flagged.includes(a.id)
          ? s.flagged.filter((f) => f !== a.id)
          : [...s.flagged, a.id],
      }
    case 'tick':
      if (s.phase !== 'running' || a.now < deadline(s)) return s
      return submit(s, a.now, true)
    case 'submit':
      return s.phase === 'running' ? submit(s, a.now, a.now >= deadline(s)) : s
    case 'grade':
      if (s.phase !== 'submitted' || !s.ids.includes(a.id)) return s
      return {
        ...s,
        points: { ...s.points, [a.id]: clamp01(a.points) },
        feedback: a.result ? { ...s.feedback, [a.id]: a.result } : s.feedback,
      }
    case 'judge':
      if (s.phase !== 'submitted' || !s.ids.includes(a.id)) return s
      return {
        ...s,
        points: { ...s.points, [a.id]: Math.max(s.points[a.id] ?? 0, clamp01(a.points)) },
        judged: { ...s.judged, [a.id]: a.feedback },
      }
  }
}

/** Scoring mode of the section that holds each live item. */
export function itemScoring(exam: Exam): Record<string, Scoring> {
  const out: Record<string, Scoring> = {}
  for (const sec of exam.sections)
    for (const item of live(sec.items)) out[item.id] = sec.scoring ?? 'all'
  return out
}

/** True when any section sets marks, minutes or a description (show the section table). */
export const hasSectionInfo = (exam: Exam) =>
  exam.sections.some(
    (s) => s.marks !== undefined || s.minutes !== undefined || s.description !== undefined,
  )

/**
 * Points (0..1) for a checked answer. `value` is what the widget reported
 * (mcq: picked indices as strings; order: block texts in slot order).
 */
export function itemPoints(
  item: Item,
  scoring: Scoring,
  value: string | string[] | undefined,
  correct: boolean,
): number {
  if (scoring === 'grid' && item.type === 'mcq' && Array.isArray(value)) {
    const n = item.options.length
    const picked = new Set(value.map(Number))
    if (picked.size === 0 || picked.size >= n) return 0
    const key = new Set(item.answer)
    let same = 0
    for (let i = 0; i < n; i++) if (picked.has(i) === key.has(i)) same += 1
    return same / n
  }
  if (scoring === 'cells' && item.type === 'order' && Array.isArray(value)) {
    const n = item.blocks.length
    let same = 0
    for (let i = 0; i < n; i++) if (value[i] === item.blocks[i]) same += 1
    return n ? same / n : 0
  }
  if (item.type === 'grid') {
    const t = parseJson<GridAnswers>(value)
    return t ? scoreGrid(item, t).share : 0
  }
  if (item.type === 'problem') {
    const a = parseJson<ProblemAnswers>(value)
    return a ? scoreProblem(item, a).share : 0
  }
  return correct ? 1 : 0
}

/** Marks an item is worth in its section: a problem carries its own marks. */
export const itemMarks = (sec: { marks?: number }, item: Item): number =>
  item.type === 'problem' ? item.marks : (sec.marks ?? 1)

export type SectionScore = {
  title: string
  /** Marks earned (points × marks per item). */
  earned: number
  /** Marks available (items × marks per item). */
  total: number
  spentMs: number
}
export type ExamScore = {
  /** Marks earned and available; equal to item counts when no section sets marks. */
  earned: number
  total: number
  /** 0..100, rounded. */
  pct: number
  sections: SectionScore[]
  /** Items not fully correct (unanswered included), in exam order. */
  missed: { index: number; item: Item }[]
}

export function scoreExam(exam: Exam, s: ExamState): ExamScore {
  let index = 0
  let earned = 0
  let total = 0
  const missed: ExamScore['missed'] = []
  const sections = exam.sections.map((sec) => {
    let e = 0
    let t = 0
    let ms = 0
    for (const item of live(sec.items)) {
      const marks = itemMarks(sec, item)
      const p = s.points[item.id] ?? 0
      e += p * marks
      t += marks
      ms += s.spent[item.id] ?? 0
      if (p < 1) missed.push({ index, item })
      index += 1
    }
    earned += e
    total += t
    return { title: sec.title, earned: e, total: t, spentMs: ms }
  })
  return { earned, total, pct: total ? Math.round((earned / total) * 100) : 0, sections, missed }
}

export type ExamStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Parse a stored state; rejects anything that doesn't match the current exam's items. */
export function parseState(raw: string | null, base: ExamState): ExamState | undefined {
  if (!raw) return undefined
  try {
    const s = JSON.parse(raw) as ExamState
    if (
      !['intro', 'running', 'submitted'].includes(s.phase) ||
      s.ids.length !== base.ids.length ||
      s.ids.some((id, i) => id !== base.ids[i]) ||
      s.durationMs !== base.durationMs
    )
      return undefined
    return { ...s, answers: s.answers ?? {} }
  } catch {
    return undefined
  }
}

export type AttemptStatus =
  | { kind: 'new' }
  | { kind: 'running' }
  | { kind: 'done'; earned: number; total: number; pct: number }

/** Status of a saved attempt (read-only; a run past its deadline counts as submitted). */
export function attemptStatus(
  exam: Exam,
  storage: Pick<Storage, 'getItem'> | undefined,
  key: string,
  now: number = Date.now(),
): AttemptStatus {
  const base = initExam(exam)
  const saved = parseState(storage?.getItem(key) ?? null, base)
  if (!saved || saved.phase === 'intro') return { kind: 'new' }
  const s = reduce(saved, { type: 'tick', now })
  if (s.phase === 'running') return { kind: 'running' }
  const { earned, total, pct } = scoreExam(exam, s)
  return { kind: 'done', earned, total, pct }
}

/** Exam store (not reactive: callers mirror `state` into React), persisted to `storage` under `key` so a reload resumes. */
export function createExam(
  exam: Exam,
  storage: ExamStorage | undefined,
  key: string,
  now: () => number = Date.now,
) {
  const base = initExam(exam)
  // A reload after the deadline submits straight away.
  const resumed = reduce(parseState(storage?.getItem(key) ?? null, base) ?? base, {
    type: 'tick',
    now: now(),
  })
  let state: ExamState = resumed

  const save = () => {
    try {
      storage?.setItem(key, JSON.stringify(state))
    } catch {
      // storage full or unavailable: the exam still runs, it just won't resume
    }
  }
  save()

  return {
    get state(): ExamState {
      return state
    },
    dispatch(action: ExamAction) {
      let from = state
      if (action.type === 'judge' && storage) {
        // A regrade can outlive its attempt: a results screen covered by another one stays mounted
        // on the Mac. Build on the stored attempt, and drop the grade if it is another attempt.
        const stored = parseState(storage.getItem(key), base)
        if (stored?.phase !== 'submitted' || stored.startedAt !== state.startedAt) return
        from = stored
      }
      const next = reduce(from, action)
      if (next === from) return
      state = next
      save()
    },
    reset() {
      storage?.removeItem(key)
      state = base
    },
  }
}
