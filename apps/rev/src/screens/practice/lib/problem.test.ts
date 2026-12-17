import type { GridItem, ProblemItem } from '@review/schema'
import { describe, expect, it } from 'vitest'
import { matches, normalise, scoreGrid, scoreProblem } from './problem'

describe('normalise / matches', () => {
  it('ignores spaces in bit strings and orders sets', () => {
    expect(normalise('0101 1100', 'bits')).toBe('01011100')
    expect(normalise('Q, p', 'set')).toBe('p,q')
    expect(matches('p,Q', ['P, Q'], 'set')).toBe(true)
    expect(matches('2 , P', ['2, P'], 'list')).toBe(true)
  })
  it('compares numbers numerically', () => {
    expect(matches('6,800', ['6800'])).toBe(true)
    expect(matches('6801', ['6800'])).toBe(false)
    expect(matches('', ['0'])).toBe(false)
  })
})

const problem: ProblemItem = {
  id: 'p',
  type: 'problem',
  title: 'T',
  marks: 5,
  prompt: '',
  parts: [
    { l: 'a', marks: 1, ask: '', kind: 'num', v: 3 },
    { l: 'b', marks: 1, ask: '', kind: 'choice', o: ['x', 'y'], a: 1 },
    {
      l: 'c',
      marks: 3,
      ask: '',
      kind: 'table',
      head: ['n', 'v'],
      rows: [
        [{ g: '1' }, { a: '10' }],
        [{ g: '2' }, { a: '20' }],
      ],
    },
  ],
}

describe('scoreProblem', () => {
  it('gives full marks for the key and table marks pro rata, rounded down', () => {
    expect(scoreProblem(problem, { a: '3', b: '1', 'c:0:1': '10', 'c:1:1': '20' }).got).toBe(5)
    const half = scoreProblem(problem, { a: '3', 'c:0:1': '10' })
    expect(half.got).toBe(2) // 1 + floor(3 * 1/2)
  })
})

describe('scoreGrid', () => {
  const grid: GridItem = {
    id: 'g',
    type: 'grid',
    prompt: '',
    rowHead: 'r',
    cols: [{ h: 'a' }, { h: 'b' }, { h: 'c' }, { h: 'd' }],
    rows: [{ r: 'x', t: [0, 2] }],
  }
  it('scores one per matching column and zero for all or none ticked', () => {
    expect(scoreGrid(grid, { '0:0': true, '0:2': true }).got).toBe(4)
    expect(scoreGrid(grid, { '0:0': true }).got).toBe(3)
    expect(scoreGrid(grid, {}).got).toBe(0)
    expect(scoreGrid(grid, { '0:0': true, '0:1': true, '0:2': true, '0:3': true }).got).toBe(0)
  })
})
