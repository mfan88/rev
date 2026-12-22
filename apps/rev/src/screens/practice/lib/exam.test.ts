import type { Exam, GradeResult, Item } from '@review/schema'
import { describe, expect, it } from 'vitest'
import {
  attemptStatus,
  createExam,
  initExam,
  itemPoints,
  itemScoring,
  reduce,
  remainingMs,
  scoreExam,
} from './exam'

const q = (id: string, retired = false) =>
  ({ id, prompt: id, type: 'diagram', kind: 'x', retired }) as const

const exam: Exam = {
  version: 1,
  id: 'mid',
  title: 'Midterm',
  durationMin: 10,
  sections: [
    { title: 'A', items: [q('a1'), q('a2'), q('gone', true)] },
    { title: 'B', items: [q('b1'), q('b2')] },
  ],
}

const T0 = 1_000_000
const store = () => {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  }
}

describe('exam reducer', () => {
  it('skips retired items and starts the clock', () => {
    const s = reduce(initExam(exam), { type: 'start', now: T0 })
    expect(s.ids).toEqual(['a1', 'a2', 'b1', 'b2'])
    expect(remainingMs(s, T0 + 60_000)).toBe(9 * 60_000)
  })

  it('accumulates time spent per question', () => {
    let s = reduce(initExam(exam), { type: 'start', now: T0 })
    s = reduce(s, { type: 'goto', index: 2, now: T0 + 5000 })
    s = reduce(s, { type: 'submit', now: T0 + 8000 })
    expect(s.spent).toEqual({ a1: 5000, b1: 3000 })
  })

  it('toggles flags and ignores answers before start', () => {
    let s = initExam(exam)
    expect(reduce(s, { type: 'answer', id: 'a1', points: 1 })).toBe(s)
    s = reduce(s, { type: 'start', now: T0 })
    s = reduce(s, { type: 'flag', id: 'a1' })
    expect(s.flagged).toEqual(['a1'])
    s = reduce(s, { type: 'flag', id: 'a1' })
    expect(s.flagged).toEqual([])
  })

  it('auto-submits when the timer hits 0', () => {
    let s = reduce(initExam(exam), { type: 'start', now: T0 })
    s = reduce(s, { type: 'tick', now: T0 + 599_999 })
    expect(s.phase).toBe('running')
    s = reduce(s, { type: 'tick', now: T0 + 700_000 })
    expect(s.phase).toBe('submitted')
    expect(s.autoSubmitted).toBe(true)
    expect(s.submittedAt).toBe(T0 + 600_000)
    expect(s.spent.a1).toBe(600_000)
  })

  it('accepts diagram grades after submit only', () => {
    let s = reduce(initExam(exam), { type: 'start', now: T0 })
    expect(reduce(s, { type: 'grade', id: 'a1', points: 1 })).toBe(s)
    s = reduce(s, { type: 'submit', now: T0 + 1000 })
    s = reduce(s, { type: 'grade', id: 'a1', points: 0.5 })
    expect(s.points.a1).toBe(0.5)
  })

  it('stores grader feedback only when a result is given', () => {
    let s = reduce(initExam(exam), { type: 'start', now: T0 })
    s = reduce(s, { type: 'submit', now: T0 + 1000 })
    const result = { score: 0.6 } as unknown as GradeResult
    s = reduce(s, { type: 'grade', id: 'a1', points: 0.6, result })
    expect(s.feedback?.a1).toBe(result)
    expect(s.points.a1).toBe(0.6)
    s = reduce(s, { type: 'grade', id: 'a2', points: 1 })
    expect(s.feedback).toEqual({ a1: result })
  })

  it('reduces a saved state that has no feedback', () => {
    const { feedback: _f, ...old } = initExam(exam)
    let s = reduce(old, { type: 'start', now: T0 })
    s = reduce(s, { type: 'submit', now: T0 + 1000 })
    s = reduce(s, { type: 'grade', id: 'a1', points: 0.5 })
    expect(s.points.a1).toBe(0.5)
    expect(s.feedback).toBeUndefined()
  })
})

describe('judge', () => {
  const submitted = () => {
    let s = reduce(initExam(exam), { type: 'start', now: T0 })
    s = reduce(s, { type: 'answer', id: 'a1', points: 0.5, value: 'x' })
    return reduce(s, { type: 'submit', now: T0 + 1000 })
  }

  it('is ignored while running and for unknown ids', () => {
    const running = reduce(initExam(exam), { type: 'start', now: T0 })
    expect(reduce(running, { type: 'judge', id: 'a1', points: 1, feedback: '' })).toBe(running)
    const s = submitted()
    expect(reduce(s, { type: 'judge', id: 'nope', points: 1, feedback: '' })).toBe(s)
  })

  it('never lowers points, clamps them and keeps the feedback', () => {
    let s = reduce(submitted(), { type: 'judge', id: 'a1', points: 0.2, feedback: 'close' })
    expect(s.points.a1).toBe(0.5)
    s = reduce(s, { type: 'judge', id: 'a2', points: 3, feedback: 'yes' })
    expect(s.points.a2).toBe(1)
    expect(s.judged).toEqual({ a1: 'close', a2: 'yes' })
  })

  it('shows the new marks in the score and after a reload', () => {
    const st = store()
    // Saved by an older version: no `judged`.
    st.setItem('k', JSON.stringify(submitted()))
    const a = createExam(exam, st, 'k', () => T0 + 2000)
    expect(a.state.judged).toBeUndefined()
    expect(scoreExam(exam, a.state).earned).toBe(0.5)
    a.dispatch({ type: 'judge', id: 'a1', points: 0.75, feedback: 'ok' })
    const b = createExam(exam, st, 'k', () => T0 + 3000)
    expect(b.state.judged).toEqual({ a1: 'ok' })
    expect(scoreExam(exam, b.state).earned).toBe(0.75)
  })
})

describe('judge with two stores on one storage', () => {
  /** Two open results screens for the same submitted attempt. */
  const pair = () => {
    const st = store()
    const a = createExam(exam, st, 'k', () => T0)
    a.dispatch({ type: 'start', now: T0 })
    a.dispatch({ type: 'submit', now: T0 + 1000 })
    return { st, a, b: createExam(exam, st, 'k', () => T0 + 2000) }
  }
  const judged = { type: 'judge', id: 'a1', points: 0.6, feedback: 'ok' } as const

  it('drops the grade after the other store reset', () => {
    const { st, a, b } = pair()
    const before = a.state
    b.reset()
    a.dispatch(judged)
    expect(a.state).toBe(before)
    expect(st.getItem('k')).toBeNull()
  })

  it('drops the grade once the other store started a retake, even a submitted one', () => {
    const { st, a, b } = pair()
    const before = a.state
    b.reset()
    b.dispatch({ type: 'start', now: T0 + 5000 })
    const running = st.getItem('k')
    a.dispatch(judged)
    expect(st.getItem('k')).toBe(running)
    b.dispatch({ type: 'submit', now: T0 + 6000 })
    const submitted = st.getItem('k')
    a.dispatch(judged)
    expect(st.getItem('k')).toBe(submitted)
    expect(a.state).toBe(before)
  })

  it('keeps the grades of both stores', () => {
    const { st, a, b } = pair()
    a.dispatch(judged)
    b.dispatch({ type: 'judge', id: 'b1', points: 1, feedback: 'yes' })
    expect(b.state.judged).toEqual({ a1: 'ok', b1: 'yes' })
    expect(b.state.points).toEqual({ a1: 0.6, b1: 1 })
    expect(JSON.parse(st.getItem('k') ?? '')).toEqual(b.state)
  })

  it('judges in memory without storage', () => {
    const a = createExam(exam, undefined, 'k', () => T0)
    a.dispatch({ type: 'start', now: T0 })
    a.dispatch({ type: 'submit', now: T0 + 1000 })
    a.dispatch(judged)
    expect(a.state.judged).toEqual({ a1: 'ok' })
  })
})

describe('scoreExam', () => {
  it('scores per section and lists missed items', () => {
    let s = reduce(initExam(exam), { type: 'start', now: T0 })
    s = reduce(s, { type: 'answer', id: 'a1', points: 1 })
    s = reduce(s, { type: 'answer', id: 'b1', points: 0.5 })
    s = reduce(s, { type: 'submit', now: T0 + 1000 })
    const r = scoreExam(exam, s)
    expect(r.total).toBe(4)
    expect(r.earned).toBe(1.5)
    expect(r.pct).toBe(38)
    expect(r.sections.map((x) => [x.title, x.earned, x.total])).toEqual([
      ['A', 1, 2],
      ['B', 0.5, 2],
    ])
    expect(r.missed.map((m) => m.item.id)).toEqual(['a2', 'b1', 'b2'])
    expect(r.missed[0]?.index).toBe(1)
  })
})

describe('createExam persistence', () => {
  it('resumes a running exam after a reload', () => {
    const st = store()
    const a = createExam(exam, st, 'k', () => T0)
    a.dispatch({ type: 'start', now: T0 })
    a.dispatch({ type: 'answer', id: 'a1', points: 1 })
    a.dispatch({ type: 'goto', index: 3, now: T0 + 1000 })
    const b = createExam(exam, st, 'k', () => T0 + 2000)
    expect(b.state.phase).toBe('running')
    expect(b.state.current).toBe(3)
    expect(b.state.points).toEqual({ a1: 1 })
  })

  it('does not save when an action changes nothing', () => {
    const st = store()
    const a = createExam(exam, st, 'k', () => T0)
    st.removeItem('k')
    a.dispatch({ type: 'submit', now: T0 })
    expect(st.getItem('k')).toBeNull()
  })

  it('keeps the stored answer after a reload', () => {
    const st = store()
    const a = createExam(exam, st, 'k', () => T0)
    a.dispatch({ type: 'start', now: T0 })
    a.dispatch({ type: 'answer', id: 'a1', points: 1, value: ['0', '2'] })
    const b = createExam(exam, st, 'k', () => T0 + 1000)
    expect(b.state.answers).toEqual({ a1: ['0', '2'] })
  })

  it('submits on load when the deadline passed', () => {
    const st = store()
    createExam(exam, st, 'k', () => T0).dispatch({ type: 'start', now: T0 })
    const b = createExam(exam, st, 'k', () => T0 + 11 * 60_000)
    expect(b.state.phase).toBe('submitted')
    expect(b.state.autoSubmitted).toBe(true)
  })

  it('ignores stored state for a different exam and resets', () => {
    const st = store()
    createExam(exam, st, 'k', () => T0).dispatch({ type: 'start', now: T0 })
    const other: Exam = { ...exam, sections: [{ title: 'Z', items: [q('z1')] }] }
    expect(createExam(other, st, 'k', () => T0).state.phase).toBe('intro')
    const c = createExam(exam, st, 'k', () => T0)
    c.reset()
    expect(c.state.phase).toBe('intro')
    expect(st.getItem('k')).toBeNull()
  })
})

describe('marks and partial scoring', () => {
  const grid: Item = {
    id: 'g',
    type: 'mcq',
    prompt: '',
    options: ['a', 'b', 'c', 'd'],
    answer: [0, 2],
  }
  const ord: Item = { id: 'o', type: 'order', prompt: '', blocks: ['1', '2', '3', '4'] }

  it('grid: share of matching options, zero for all or none', () => {
    expect(itemPoints(grid, 'grid', ['0', '2'], true)).toBe(1)
    expect(itemPoints(grid, 'grid', ['0'], false)).toBe(0.75)
    expect(itemPoints(grid, 'grid', ['1', '3'], false)).toBe(0)
    expect(itemPoints(grid, 'grid', ['0', '1', '2', '3'], false)).toBe(0)
    expect(itemPoints(grid, 'grid', [], false)).toBe(0)
  })

  it('cells: share of correct positions; all: right or wrong', () => {
    expect(itemPoints(ord, 'cells', ['1', '2', '4', '3'], false)).toBe(0.5)
    expect(itemPoints(ord, 'all', ['1', '2', '4', '3'], false)).toBe(0)
    expect(itemPoints(grid, 'all', ['0'], false)).toBe(0)
  })

  it('weights section totals by marks and keeps partial points', () => {
    const marked: Exam = {
      ...exam,
      sections: [
        { title: 'A', marks: 4, scoring: 'grid', items: [q('a1'), q('a2')] },
        { title: 'B', items: [q('b1')] },
      ],
    }
    let s = reduce(initExam(marked), { type: 'start', now: T0 })
    s = reduce(s, { type: 'answer', id: 'a1', points: 0.75 })
    s = reduce(s, { type: 'answer', id: 'b1', points: 1 })
    s = reduce(s, { type: 'submit', now: T0 + 1000 })
    const r = scoreExam(marked, s)
    expect(r.sections.map((x) => [x.earned, x.total])).toEqual([
      [3, 8],
      [1, 1],
    ])
    expect([r.earned, r.total, r.pct]).toEqual([4, 9, 44])
    expect(itemScoring(marked)).toEqual({ a1: 'grid', a2: 'grid', b1: 'all' })
  })

  it('reports attempt status from storage', () => {
    const st = store()
    const key = 'exam:X:mid'
    expect(attemptStatus(exam, st, key, T0)).toEqual({ kind: 'new' })
    const e = createExam(exam, st, key, () => T0)
    e.dispatch({ type: 'start', now: T0 })
    expect(attemptStatus(exam, st, key, T0 + 1000)).toEqual({ kind: 'running' })
    e.dispatch({ type: 'answer', id: 'a1', points: 1 })
    expect(attemptStatus(exam, st, key, T0 + 11 * 60_000)).toEqual({
      kind: 'done',
      earned: 1,
      total: 4,
      pct: 25,
    })
  })
})
