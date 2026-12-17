/**
 * The desktop course overview's numbers (Review Web 01 · Course overview): one row per unit
 * (top-level doc section) with its questions, long answers and mastery, plus course totals.
 * Pure, tested in overview.test.ts.
 */
import type { DocSection, Exam, Item } from '@review/schema'
import { leaves } from './sections'

/** The bits of a review card this needs (a `CardState` from lib/progress fits). */
export type CardLike = { due: number; reps: number }

export type UnitStatus = 'none' | 'new' | 'weak' | 'review' | 'mastered'

export type Unit = {
  id: string
  /** "06": the unit's position among live top-level sections. */
  no: string
  title: string
  /** The first readable page, where a click on the row goes. */
  first?: string
  questions: number
  longAnswers: number
  /** Questions answered at least once. */
  practiced: number
  /** Questions not due yet: answered and still remembered. */
  known: number
  /** known / questions, 0 when the unit has no questions. */
  mastery: number
  status: UnitStatus
}

const refOf = (i: Item) => i.docRef?.split('#')[0]

const ids = (s: DocSection): string[] => [
  s.id,
  ...(s.children ?? []).filter((c) => !c.retired).flatMap(ids),
]

/** Weak under half known, Review under 80%, else Mastered; New before any answer. */
export function statusOf(questions: number, practiced: number, mastery: number): UnitStatus {
  if (!questions) return 'none'
  if (!practiced) return 'new'
  if (mastery < 0.5) return 'weak'
  if (mastery < 0.8) return 'review'
  return 'mastered'
}

export function unitsOf(
  sections: DocSection[],
  practice: Item[],
  exams: Exam[],
  states: ReadonlyMap<string, CardLike>,
  now: number,
): Unit[] {
  const live = practice.filter((i) => !i.retired)
  const longs = exams
    .flatMap((e) => e.sections.flatMap((s) => s.items))
    .filter((i) => !i.retired && i.type === 'diagram' && i.solution)
  return sections
    .filter((s) => !s.retired)
    .map((s, n) => {
      const own = new Set(ids(s))
      const mine = live.filter((i) => own.has(refOf(i) ?? ''))
      let practiced = 0
      let known = 0
      for (const i of mine) {
        const st = states.get(i.id)
        if (!st) continue
        practiced++
        if (st.due > now) known++
      }
      const mastery = mine.length ? known / mine.length : 0
      return {
        id: s.id,
        no: String(n + 1).padStart(2, '0'),
        title: s.title,
        first: leaves([s])[0]?.id,
        questions: mine.length,
        longAnswers: longs.filter((i) => own.has(refOf(i) ?? '')).length,
        practiced,
        known,
        mastery,
        status: statusOf(mine.length, practiced, mastery),
      }
    })
}

const RANK: Record<UnitStatus, number> = { weak: 0, review: 1, new: 2, mastered: 3, none: 4 }

/** Weakest first: by status, then lowest mastery, then course order. */
export function byWeakness(units: Unit[]): Unit[] {
  return units
    .map((u, i) => ({ u, i }))
    .sort((a, b) => RANK[a.u.status] - RANK[b.u.status] || a.u.mastery - b.u.mastery || a.i - b.i)
    .map((x) => x.u)
}

export type Totals = {
  questions: number
  practiced: number
  known: number
  /** Answers given in all, across every question. */
  reviews: number
  due: number
  /** Whole percent of questions known. */
  mastery: number
}

export function totalsOf(
  practice: Item[],
  states: ReadonlyMap<string, CardLike>,
  now: number,
): Totals {
  const live = practice.filter((i) => !i.retired)
  let practiced = 0
  let known = 0
  let reviews = 0
  let due = 0
  for (const i of live) {
    const st = states.get(i.id)
    if (!st) continue
    practiced++
    reviews += st.reps
    if (st.due > now) known++
    else due++
  }
  const questions = live.length
  return {
    questions,
    practiced,
    known,
    reviews,
    due,
    mastery: questions ? Math.round((known / questions) * 100) : 0,
  }
}

/** "You have practised 9 of 13 units; Normalization and Relational algebra are the biggest gaps." */
export function summaryOf(units: Unit[]): string {
  const withQs = units.filter((u) => u.questions)
  if (!withQs.length) return `${units.length} unit${units.length === 1 ? '' : 's'} of notes.`
  const started = withQs.filter((u) => u.practiced).length
  if (!started) return 'Start a practice round to see which units need the most work.'
  const gaps = byWeakness(withQs)
    .filter((u) => u.status === 'weak')
    .slice(0, 2)
    .map((u) => u.title)
  const head = `You have practised ${started} of ${withQs.length} units`
  if (!gaps.length) return `${head}, with no weak units right now.`
  if (gaps.length === 1) return `${head}; ${gaps[0]} is the biggest gap.`
  return `${head}; ${gaps[0]} and ${gaps[1]} are the biggest gaps.`
}
