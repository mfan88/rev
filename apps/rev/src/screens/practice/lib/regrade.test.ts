import type { Judgement } from '@review/api'
import type { Exam, Item } from '@review/schema'
import { describe, expect, it, vi } from 'vitest'
import { type ExamState, initExam } from './exam'
import { regradable, regradeAll } from './regrade'

const short = (id: string, aiFallback?: boolean): Item => ({
  id,
  prompt: id,
  type: 'short',
  accept: ['x'],
  match: 'ci',
  aiFallback,
})
const items: Item[] = [
  short('wrong', false),
  short('blank'),
  short('unanswered'),
  short('full'),
  short('judged'),
  { id: 'diagram', prompt: '', type: 'diagram', kind: 'x' },
  short('partial', true),
]
const exam: Exam = {
  version: 1,
  id: 'mid',
  title: 'Midterm',
  durationMin: 10,
  sections: [{ title: 'A', items }],
}
const state: ExamState = {
  ...initExam(exam),
  phase: 'submitted',
  answers: { wrong: 'a', blank: ' ', full: 'x', judged: 'b', diagram: 'uri', partial: 'c' },
  points: { wrong: 0, blank: 0, full: 1, judged: 0, partial: 0.5 },
  judged: { judged: '' },
}

const todo = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `q${i}`, text: `t${i}` }))
const tick = () => new Promise((r) => setTimeout(r, 0))

describe('regradable', () => {
  it('picks answered short items below full marks, whatever their aiFallback', () => {
    expect(regradable(items, state)).toEqual([
      { id: 'wrong', text: 'a' },
      { id: 'partial', text: 'c' },
    ])
  })

  it('picks nothing before submit', () => {
    expect(regradable(items, { ...state, phase: 'running' })).toEqual([])
  })
})

describe('regradeAll', () => {
  it('maps correct and score to points, and counts a wrong answer without a score as failed', async () => {
    const replies: Record<string, Judgement> = {
      q0: { correct: true, score: 0.9, feedback: 'a' },
      q1: { correct: false, score: 0.6, feedback: 'b' },
      q2: { correct: false, feedback: 'c' },
    }
    const graded = vi.fn()
    const judge = async (id: string) => replies[id] as Judgement
    const r = await regradeAll(todo(3), judge, { graded }, new AbortController().signal)
    expect(r).toEqual({ failed: 1 })
    expect(graded.mock.calls).toEqual([
      ['q0', 1, 'a'],
      ['q1', 0.6, 'b'],
    ])
  })

  it('counts a failed call and grades the rest', async () => {
    const graded = vi.fn()
    const judge = async (id: string): Promise<Judgement> => {
      if (id === 'q1') throw new Error('offline')
      return { correct: true, feedback: '' }
    }
    const r = await regradeAll(todo(5), judge, { graded }, new AbortController().signal)
    expect(r).toEqual({ failed: 1 })
    expect(graded.mock.calls.map((c) => c[0]).sort()).toEqual(['q0', 'q2', 'q3', 'q4'])
  })

  it('counts a stalled call as failed after the timeout', async () => {
    const graded = vi.fn()
    // q0 never answers and rejects on abort, as fetch does.
    const judge = (id: string, _text: string, signal: AbortSignal) =>
      new Promise<Judgement>((resolve, reject) => {
        if (id !== 'q0') resolve({ correct: true, feedback: '' })
        signal.addEventListener('abort', () => reject(new Error('aborted')))
      })
    const r = await regradeAll(todo(2), judge, { graded }, new AbortController().signal, 10)
    expect(r).toEqual({ failed: 1 })
    expect(graded.mock.calls).toEqual([['q1', 1, '']])
  })

  it('keeps at most 3 calls in flight', async () => {
    let now = 0
    let max = 0
    const judge = async (): Promise<Judgement> => {
      now += 1
      max = Math.max(max, now)
      await tick()
      now -= 1
      return { correct: true, feedback: '' }
    }
    const graded = vi.fn()
    await regradeAll(todo(8), judge, { graded }, new AbortController().signal)
    expect(max).toBe(3)
    expect(graded).toHaveBeenCalledTimes(8)
  })

  it('stops and reports nothing after an abort', async () => {
    const ctrl = new AbortController()
    const graded = vi.fn()
    // q0 rejects on abort, as fetch does; the others still answer.
    const judge = vi.fn(async (id: string, _text: string, signal: AbortSignal) => {
      await tick()
      if (id === 'q0') signal.throwIfAborted()
      return { correct: true, feedback: '' }
    })
    const run = regradeAll(todo(6), judge, { graded }, ctrl.signal)
    ctrl.abort()
    expect(await run).toEqual({ failed: 0 })
    expect(judge).toHaveBeenCalledTimes(3)
    expect(graded).not.toHaveBeenCalled()
  })
})
