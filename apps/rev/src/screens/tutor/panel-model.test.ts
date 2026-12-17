import type { CourseSummary, Manifest } from '@review/schema'
import { describe, expect, it } from 'vitest'
import { activity, ago, nextSteps, panelCourse } from './panel-model'

const NOW = Date.parse('2026-12-17T12:00:00Z')
const course = (code: string, updated: string, counts: Partial<CourseSummary['counts']> = {}) =>
  ({
    code,
    title: code,
    updated,
    counts: { sections: 5, cards: 0, practice: 0, diagrams: 0, exams: 0, ...counts },
  }) satisfies CourseSummary

const courses = [
  course('SE3309', '2026-12-17T11:56:00Z', { practice: 40, cards: 12, exams: 1, banks: 1 }),
  course('SE3352', '2026-12-15T12:00:00Z'),
  course('ES1050', '2026-12-10T12:00:00Z'),
  course('CS2210', '2026-12-16T12:00:00Z'),
]

const manifest = {
  version: 1,
  code: 'SE3309',
  title: 'Databases',
  term: 'Fall 2026',
  updated: '2026-12-17T11:56:00Z',
  sections: [
    { id: 'a', title: 'Chapter 1: BCNF' },
    { id: 'x', title: 'Old', retired: true },
    { id: 'b', title: 'Joins' },
    { id: 'c', title: 'Relational algebra' },
    { id: 'd', title: 'Transactions' },
  ],
  has: { cards: true, practice: true, diagrams: false },
  exams: [{ id: 'mid', title: 'Midterm 2025', durationMin: 90 }],
  banks: [{ id: 'final', title: 'Final-style mock', durationMin: 45 }],
} as unknown as Manifest

describe('ago', () => {
  it('reads like the design', () => {
    expect(ago(NOW - 10_000, NOW)).toBe('just now')
    expect(ago(NOW - 60_000, NOW)).toBe('1 minute ago')
    expect(ago(NOW - 4 * 60_000, NOW)).toBe('4 minutes ago')
    expect(ago(NOW - 3 * 3_600_000, NOW)).toBe('3 hours ago')
    expect(ago(NOW - 26 * 3_600_000, NOW)).toBe('yesterday')
    expect(ago(NOW - 5 * 86_400_000, NOW)).toBe('5 days ago')
    expect(ago(NOW + 5_000, NOW)).toBe('just now')
  })
})

describe('panelCourse', () => {
  it('uses the course on screen, else the most recently updated', () => {
    expect(panelCourse(courses, 'SE3352')?.code).toBe('SE3352')
    expect(panelCourse(courses)?.code).toBe('SE3309')
    expect(panelCourse([], undefined)).toBeUndefined()
  })
  it('still names a course on screen that the index does not list yet', () => {
    expect(panelCourse([], 'NEW100')?.code).toBe('NEW100')
  })
})

describe('activity', () => {
  it('lists what is ready in the open course', () => {
    expect(activity(courses, 'SE3309', NOW)).toEqual([
      { icon: 'pencil-simple', verb: 'Updated', target: '4 minutes ago' },
      { icon: 'list-checks', verb: 'Ready', target: '40 questions' },
      { icon: 'cards', verb: 'Ready', target: '12 flashcards' },
    ])
  })
  it('lists the three most recently updated courses elsewhere', () => {
    expect(activity(courses, undefined, NOW).map((a) => a.target)).toEqual([
      'SE 3309 · 4 minutes ago',
      'CS 2210 · yesterday',
      'SE 3352 · 2 days ago',
    ])
  })
  it('shows mock exams when there is room, and nothing for an unknown course', () => {
    expect(activity(courses, 'SE3352', NOW)).toHaveLength(1)
    const c = [course('X100', '2026-12-17T11:00:00Z', { exams: 1 })]
    expect(activity(c, 'X100', NOW)[1]).toEqual({
      icon: 'timer',
      verb: 'Ready',
      target: '1 mock exam',
    })
    expect(activity(courses, 'NOPE', NOW)).toEqual([])
  })
})

describe('nextSteps', () => {
  it('offers drill, mock and explain when the course has them', () => {
    const s = nextSteps(courses[0], manifest)
    expect(s.map((x) => [x.id, x.subtitle, x.href])).toEqual([
      ['drill', '40 practice questions', '/course/SE3309/practice'],
      ['mock', 'Final-style mock, 45 minutes', '/course/SE3309/exam'],
      ['explain', 'Ask about BCNF, Joins or Relational algebra', undefined],
    ])
  })
  it('falls back to explain only', () => {
    const s = nextSteps(courses[1], undefined)
    expect(s.map((x) => x.id)).toEqual(['explain'])
    expect(s[0]?.subtitle).toBe('Ask about any chapter')
    expect(nextSteps(undefined, undefined).map((x) => x.id)).toEqual(['explain'])
  })
})

describe('contextFor', () => {
  it('uses the focus only on its own course', async () => {
    const { contextFor } = await import('./focus')
    const f = { course: 'SE3309', item: 'bcnf-1', about: 'Question 4' }
    expect(contextFor('SE3309', f)).toEqual({ course: 'SE3309', item: 'bcnf-1' })
    expect(contextFor('SE3352', f)).toEqual({ course: 'SE3352' })
    expect(contextFor('SE3309', undefined)).toEqual({ course: 'SE3309' })
  })
})
