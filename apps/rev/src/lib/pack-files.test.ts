import type { Manifest } from '@review/schema'
import { expect, it } from 'vitest'
import { courseFiles } from './pack-files'

it('lists every file a course reads, skipping retired sections and missing decks', () => {
  const m = {
    code: 'SE3309',
    sections: [
      { id: 'a', title: 'A', children: [{ id: 'a1', title: 'A1' }] },
      { id: 'old', title: 'Old', retired: true },
    ],
    has: { cards: false, practice: true, diagrams: false },
    exams: [{ id: 'final', title: 'Final', durationMin: 120 }],
  } as unknown as Manifest
  expect(courseFiles(m)).toEqual([
    'SE3309/search.json',
    'SE3309/practice.json',
    'SE3309/exams/final.json',
    'SE3309/docs/a.html',
    'SE3309/docs/a1.html',
  ])
})
