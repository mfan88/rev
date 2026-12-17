import type { GridItem, Item, ProblemItem } from '@review/schema'
import { describe, expect, it } from 'vitest'
import { type Answer, emptyAnswer, fromStored, isReady, mark, toStored } from './answers'
import { itemPoints } from './exam'

const mcq: Item = { id: 'm', type: 'mcq', prompt: '', options: ['a', 'b', 'c', 'd'], answer: [1] }
const order: Item = { id: 'o', type: 'order', prompt: '', blocks: ['x', 'y', 'z'] }
const cloze: Item = {
  id: 'c',
  type: 'cloze',
  prompt: '',
  text: '{{0}} {{1}}',
  blanks: ['a', 'b'],
  bank: ['a', 'b', 'q'],
}
const grid: GridItem = {
  id: 'g',
  type: 'grid',
  prompt: '',
  rowHead: 'Thing',
  cols: [{ h: 'A' }, { h: 'B' }, { h: 'C' }],
  rows: [{ r: 'one', t: [0] }],
}
const problem: ProblemItem = {
  id: 'p',
  type: 'problem',
  prompt: '',
  title: 'P',
  marks: 2,
  parts: [
    { l: 'a', marks: 1, ask: '', kind: 'num', v: 4 },
    { l: 'b', marks: 1, ask: '', kind: 'choice', o: ['no', 'yes'], a: 1 },
  ],
}

describe('answers', () => {
  it('starts empty and not ready', () => {
    for (const it of [mcq, order, cloze, grid, problem])
      expect(isReady(emptyAnswer(it))).toBe(false)
    expect(emptyAnswer(order)).toEqual({ type: 'order', slots: ['', '', ''] })
  })

  it('marks each type, with partial points for grids and problems', () => {
    expect(mark(mcq, { type: 'mcq', picked: [1] })).toMatchObject({ correct: true, points: 1 })
    expect(mark(order, { type: 'order', slots: ['x', 'z', 'y'] }).correct).toBe(false)
    expect(mark(cloze, { type: 'cloze', fills: ['a', 'q'] })).toMatchObject({
      correct: false,
      detail: [true, false],
    })
    expect(mark(grid, { type: 'grid', ticks: { '0:0': true } })).toMatchObject({
      correct: true,
      points: 1,
    })
    expect(mark(problem, { type: 'problem', answers: { a: '4', b: '0' } })).toMatchObject({
      correct: false,
      points: 0.5,
    })
    expect(
      mark({ id: 'd', type: 'diagram', prompt: '', kind: 'DFA' }, { type: 'diagram' }).points,
    ).toBe(0)
  })

  it('round-trips through the exam format and agrees with itemPoints', () => {
    const answers: Answer[] = [
      { type: 'mcq', picked: [0, 2] },
      { type: 'order', slots: ['x', 'y', 'z'] },
      { type: 'cloze', fills: ['a', 'b'] },
      { type: 'grid', ticks: { '0:0': true } },
      { type: 'problem', answers: { a: '4', b: '1' } },
    ]
    const items = [mcq, order, cloze, grid, problem]
    answers.forEach((a, i) => {
      const item = items[i] as Item
      const stored = toStored(a)
      expect(fromStored(item, stored)).toEqual(a)
      const m = mark(item, a)
      expect(itemPoints(item, 'all', stored, m.correct)).toBe(m.points)
    })
    expect(fromStored(order, ['x'])).toEqual(emptyAnswer(order))
  })
})
