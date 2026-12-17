import type { DocSection, Exam, Item } from '@review/schema'
import { describe, expect, it } from 'vitest'
import { countsFor, leaves, parentOf } from './sections'

const tree: DocSection[] = [
  { id: 'intro', title: 'Intro' },
  {
    id: 'sql',
    title: 'SQL',
    children: [
      { id: 'joins', title: 'Joins' },
      { id: 'old', title: 'Old', retired: true },
      { id: 'agg', title: 'Aggregates', children: [{ id: 'group-by', title: 'GROUP BY' }] },
    ],
  },
  { id: 'gone', title: 'Gone', retired: true, children: [{ id: 'x', title: 'X' }] },
]

describe('leaves', () => {
  it('flattens live leaves in order', () => {
    expect(leaves(tree).map((s) => s.id)).toEqual(['intro', 'joins', 'group-by'])
  })
})

describe('parentOf', () => {
  it('finds the top-level section', () => {
    expect(parentOf(tree, 'group-by')?.id).toBe('sql')
    expect(parentOf(tree, 'intro')?.id).toBe('intro')
    expect(parentOf(tree, 'nope')).toBeUndefined()
  })
})

describe('countsFor', () => {
  const q = (id: string, docRef?: string, extra: Partial<Item> = {}) =>
    ({ id, type: 'short', prompt: '', answers: [], docRef, ...extra }) as unknown as Item
  const diagram = (id: string, docRef: string, solution?: string) =>
    ({ id, type: 'diagram', kind: 'ER', prompt: '', docRef, solution }) as unknown as Item
  const exam = {
    id: 'm',
    title: 'Mock',
    durationMin: 60,
    sections: [
      { title: 'A', items: [diagram('d1', 'joins', '<p>ok</p>'), diagram('d2', 'joins')] },
    ],
  } as unknown as Exam
  it('counts practice and long answers for a section', () => {
    const practice = [q('a', 'joins'), q('b', 'joins', { retired: true }), q('c', 'intro')]
    expect(countsFor('joins', practice, [exam])).toEqual({ questions: 1, longAnswers: 1 })
  })
})
