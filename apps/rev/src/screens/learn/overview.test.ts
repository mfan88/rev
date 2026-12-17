import type { DocSection, Exam, Item } from '@review/schema'
import { describe, expect, it } from 'vitest'
import { byWeakness, type CardLike, statusOf, summaryOf, totalsOf, unitsOf } from './overview'

const NOW = 1_000_000

const tree: DocSection[] = [
  { id: 'er', title: 'ER model', children: [{ id: 'er-basics', title: 'Basics' }] },
  {
    id: 'sql',
    title: 'SQL',
    children: [
      { id: 'joins', title: 'Joins' },
      { id: 'old', title: 'Old', retired: true },
    ],
  },
  { id: 'gone', title: 'Gone', retired: true },
  { id: 'norm', title: 'Normalization' },
  { id: 'notes', title: 'Notes only' },
]

const q = (id: string, docRef?: string, retired?: boolean) =>
  ({ id, type: 'mcq', prompt: '', options: ['a', 'b'], answer: [0], docRef, retired }) as Item

const practice = [
  q('e1', 'er-basics'),
  q('e2', 'er'),
  q('s1', 'joins#inner'),
  q('s2', 'joins'),
  q('s3', 'old'),
  q('n1', 'norm'),
  q('n2', 'norm'),
  q('x', 'joins', true),
]

const exams = [
  {
    id: 'final',
    title: 'Final (predicted)',
    durationMin: 60,
    sections: [
      {
        title: 'B',
        items: [
          {
            id: 'l1',
            type: 'diagram',
            kind: 'BCNF',
            prompt: '',
            solution: '<p>s</p>',
            docRef: 'norm',
          },
          { id: 'l2', type: 'diagram', kind: 'ER', prompt: '', docRef: 'er' },
        ],
      },
    ],
  },
] as unknown as Exam[]

const known: CardLike = { due: NOW + 1, reps: 2 }
const due: CardLike = { due: NOW, reps: 3 }

const states = new Map<string, CardLike>([
  ['e1', known],
  ['e2', known],
  ['s1', known],
  ['s2', due],
  ['n1', due],
])

describe('statusOf', () => {
  it('grades by mastery once practised', () => {
    expect(statusOf(0, 0, 0)).toBe('none')
    expect(statusOf(3, 0, 0)).toBe('new')
    expect(statusOf(4, 4, 0.25)).toBe('weak')
    expect(statusOf(4, 4, 0.5)).toBe('review')
    expect(statusOf(4, 4, 0.8)).toBe('mastered')
  })
})

describe('unitsOf', () => {
  const units = unitsOf(tree, practice, exams, states, NOW)

  it('has one row per live top-level section, numbered in order', () => {
    expect(units.map((u) => [u.no, u.id, u.first])).toEqual([
      ['01', 'er', 'er-basics'],
      ['02', 'sql', 'joins'],
      ['03', 'norm', 'norm'],
      ['04', 'notes', 'notes'],
    ])
  })

  it('counts questions under the unit, skipping retired items and sections', () => {
    expect(units.map((u) => u.questions)).toEqual([2, 2, 2, 0])
    expect(units.map((u) => u.longAnswers)).toEqual([0, 0, 1, 0])
  })

  it('works out mastery and status', () => {
    const [er, sql, norm, notes] = units
    expect(er).toMatchObject({ practiced: 2, known: 2, mastery: 1, status: 'mastered' })
    expect(sql).toMatchObject({ practiced: 2, known: 1, mastery: 0.5, status: 'review' })
    expect(norm).toMatchObject({ practiced: 1, known: 0, mastery: 0, status: 'weak' })
    expect(notes?.status).toBe('none')
  })
})

describe('byWeakness', () => {
  it('puts weak units first and units without questions last', () => {
    const units = unitsOf(tree, practice, exams, states, NOW)
    expect(byWeakness(units).map((u) => u.id)).toEqual(['norm', 'sql', 'er', 'notes'])
  })
})

describe('totalsOf', () => {
  it('sums live questions only', () => {
    expect(totalsOf(practice, states, NOW)).toEqual({
      questions: 7,
      practiced: 5,
      known: 3,
      reviews: 12,
      due: 2,
      mastery: 43,
    })
  })
})

describe('summaryOf', () => {
  it('names the weakest units', () => {
    expect(summaryOf(unitsOf(tree, practice, exams, states, NOW))).toBe(
      'You have practised 3 of 3 units; Normalization is the biggest gap.',
    )
  })

  it('asks for a first round before any answer', () => {
    expect(summaryOf(unitsOf(tree, practice, exams, new Map(), NOW))).toBe(
      'Start a practice round to see which units need the most work.',
    )
  })

  it('handles notes-only courses', () => {
    expect(summaryOf(unitsOf(tree, [], [], new Map(), NOW))).toBe('4 units of notes.')
  })
})
