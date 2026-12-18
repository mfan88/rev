import type { CourseSummary } from '@review/schema'
import { describe, expect, it } from 'vitest'
import { countChanges, diffCourses, MAX_ENTRIES, mergeLog, snapshotOf } from './pack-log'

const counts = (o: Partial<CourseSummary['counts']> = {}): CourseSummary['counts'] => ({
  sections: 5,
  cards: 10,
  practice: 20,
  diagrams: 0,
  exams: 1,
  ...o,
})
const course = (code: string, updated: string, c = counts()): CourseSummary => ({
  code,
  title: `${code} title`,
  updated,
  counts: c,
})

describe('countChanges', () => {
  it('names each count that moved, with sign and plural', () => {
    expect(countChanges(counts(), counts({ practice: 32, cards: 9, banks: 1 }))).toEqual([
      '+12 practice questions',
      '−1 flashcard',
      '+1 question bank',
    ])
    expect(countChanges(counts(), counts())).toEqual([])
  })
})

describe('diffCourses', () => {
  const a = course('SE3352', '2026-12-17T10:00:00Z')
  it('logs every course the first time, as first', () => {
    expect(diffCourses({}, [a])).toEqual([
      {
        id: 'SE3352@2026-12-17T10:00:00Z',
        code: 'SE3352',
        title: 'SE3352 title',
        at: '2026-12-17T10:00:00Z',
        kind: 'first',
        changes: [],
      },
    ])
  })
  it('logs a republished pack with what changed, and skips unchanged ones', () => {
    const prev = snapshotOf([a, course('SE3309', '2026-12-16T10:00:00Z')])
    const next = [
      course('SE3352', '2026-12-18T02:00:00Z', counts({ sections: 6 })),
      course('SE3309', '2026-12-16T10:00:00Z'),
    ]
    const out = diffCourses(prev, next)
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ kind: 'updated', code: 'SE3352', changes: ['+1 chapter'] })
  })
  it('puts the newest first', () => {
    const out = diffCourses({}, [a, course('CS2210', '2026-12-18T00:00:00Z')])
    expect(out.map((e) => e.code)).toEqual(['CS2210', 'SE3352'])
  })
})

describe('mergeLog', () => {
  it('drops duplicates and caps the length', () => {
    const one = diffCourses({}, [course('A100', '2026-12-01T00:00:00Z')])
    expect(mergeLog(one, one)).toHaveLength(1)
    const at = (i: number) => new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString()
    const many = diffCourses(
      {},
      Array.from({ length: MAX_ENTRIES + 5 }, (_, i) => course(`C${i}`, at(i))),
    )
    const out = mergeLog([], many)
    expect(out).toHaveLength(MAX_ENTRIES)
    expect(out[0]?.code).toBe(`C${MAX_ENTRIES + 4}`)
  })
})
