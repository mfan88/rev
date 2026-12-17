/**
 * One answer shape per item type, how to mark it, and how it is stored in an exam attempt
 * (the web app's format: mcq as index strings, order/cloze as texts, grid/problem as JSON).
 */
import type { GradeResult, Item } from '@review/schema'
import { type CheckResult, checkCloze, checkMcq, checkOrder, checkShort } from './check'
import {
  type GridAnswers,
  type ProblemAnswers,
  parseJson,
  scoreGrid,
  scoreProblem,
} from './problem'

export type Answer =
  | { type: 'mcq'; picked: number[] }
  | { type: 'short'; text: string }
  /** Block texts in slot order; '' is an empty slot. */
  | { type: 'order'; slots: string[] }
  | { type: 'cloze'; fills: string[] }
  | { type: 'grid'; ticks: GridAnswers }
  | { type: 'problem'; answers: ProblemAnswers }
  | { type: 'diagram'; uri?: string; result?: GradeResult }

export function emptyAnswer(item: Item): Answer {
  switch (item.type) {
    case 'mcq':
      return { type: 'mcq', picked: [] }
    case 'short':
      return { type: 'short', text: '' }
    case 'order':
      return { type: 'order', slots: item.blocks.map(() => '') }
    case 'cloze':
      return { type: 'cloze', fills: item.blanks.map(() => '') }
    case 'grid':
      return { type: 'grid', ticks: {} }
    case 'problem':
      return { type: 'problem', answers: {} }
    case 'diagram':
      return { type: 'diagram' }
  }
}

/** True once there is something to check. */
export function isReady(a: Answer): boolean {
  switch (a.type) {
    case 'mcq':
      return a.picked.length > 0
    case 'short':
      return a.text.trim() !== ''
    case 'order':
      return a.slots.every((s) => s !== '')
    case 'cloze':
      return a.fills.some((f) => f.trim() !== '')
    case 'grid':
      return Object.values(a.ticks).some(Boolean)
    case 'problem':
      return Object.values(a.answers).some((v) => v.trim() !== '')
    case 'diagram':
      return a.uri !== undefined
  }
}

export type Marked = CheckResult<boolean[] | undefined> & {
  /** Share of the marks earned, 0..1 (partial for grids, problems and diagrams). */
  points: number
}

/** Marks an answer. Diagrams are marked by the grader, so they need `result`. */
export function mark(item: Item, a: Answer): Marked {
  const all = (r: CheckResult<boolean[] | undefined>): Marked => ({
    ...r,
    points: r.correct ? 1 : 0,
  })
  if (item.type === 'mcq' && a.type === 'mcq') return all(checkMcq(item, a.picked))
  if (item.type === 'short' && a.type === 'short') return all(checkShort(item, a.text))
  if (item.type === 'order' && a.type === 'order') return all(checkOrder(item, a.slots))
  if (item.type === 'cloze' && a.type === 'cloze') return all(checkCloze(item, a.fills))
  if (item.type === 'grid' && a.type === 'grid') {
    const r = scoreGrid(item, a.ticks)
    return { correct: r.got === r.of, points: r.share }
  }
  if (item.type === 'problem' && a.type === 'problem') {
    const r = scoreProblem(item, a.answers)
    return { correct: r.got === r.of, points: r.share }
  }
  if (item.type === 'diagram' && a.type === 'diagram' && a.result)
    return { correct: a.result.verdict === 'correct', points: a.result.score }
  return { correct: false, points: 0 }
}

/** The exam-attempt form of an answer (what `itemPoints` reads). */
export function toStored(a: Answer): string | string[] | undefined {
  switch (a.type) {
    case 'mcq':
      return a.picked.map(String)
    case 'short':
      return a.text
    case 'order':
      return a.slots
    case 'cloze':
      return a.fills
    case 'grid':
      return JSON.stringify(a.ticks)
    case 'problem':
      return JSON.stringify(a.answers)
    case 'diagram':
      return a.uri
  }
}

export function fromStored(item: Item, v: string | string[] | undefined): Answer {
  const base = emptyAnswer(item)
  if (v === undefined) return base
  switch (base.type) {
    case 'mcq':
      return Array.isArray(v) ? { type: 'mcq', picked: v.map(Number) } : base
    case 'short':
      return typeof v === 'string' ? { type: 'short', text: v } : base
    case 'order':
      return Array.isArray(v) && v.length === base.slots.length ? { type: 'order', slots: v } : base
    case 'cloze':
      return Array.isArray(v)
        ? { type: 'cloze', fills: base.fills.map((_, i) => v[i] ?? '') }
        : base
    case 'grid':
      return { type: 'grid', ticks: parseJson<GridAnswers>(v) ?? {} }
    case 'problem':
      return { type: 'problem', answers: parseJson<ProblemAnswers>(v) ?? {} }
    case 'diagram':
      return typeof v === 'string' ? { type: 'diagram', uri: v } : base
  }
}
