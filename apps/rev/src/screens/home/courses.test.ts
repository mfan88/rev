import { describe, expect, it } from 'vitest'
import { daysToFinal, greetingLine, groupCourses, type HomeCourse, spacedCode } from './courses'

const course = (code: string, term?: string): HomeCourse => ({
  code,
  title: code,
  updated: '2026-12-01T00:00:00.000Z',
  counts: { sections: 1, cards: 0, practice: 0, diagrams: 0, exams: 0 },
  term,
})

const dec16 = new Date(2026, 11, 16, 22, 0)

describe('spacedCode', () => {
  it('puts a space between letters and number', () => {
    expect(spacedCode('SE3309')).toBe('SE 3309')
    expect(spacedCode('ECE4436')).toBe('ECE 4436')
  })
})

describe('daysToFinal', () => {
  it('counts whole days in local time', () => {
    expect(daysToFinal('SE3309', dec16)).toBe(1)
    expect(daysToFinal('SE3309', new Date(2026, 11, 17, 23, 59))).toBe(0)
    expect(daysToFinal('SE3309', new Date(2026, 11, 18))).toBe(-1)
    expect(daysToFinal('NOPE', dec16)).toBeNull()
  })
})

describe('greetingLine', () => {
  it('counts finals still ahead', () => {
    expect(greetingLine(dec16, ['SE3309', 'SE3310', 'ECE4436'])).toMatch(/· 2 finals left$/)
    expect(greetingLine(new Date(2026, 11, 20), ['SE3309', 'SE3310'])).not.toMatch(/left/)
  })
})

describe('groupCourses', () => {
  const all = [
    course('SE3352', 'Full year'),
    course('SE3310', 'Fall 2026'),
    course('ECE4436', 'Fall 2026'),
    course('SE3309', 'Fall 2026'),
    course('PHYS2300', 'Winter 2027'),
  ]
  it('orders pinned, this week, then terms', () => {
    const g = groupCourses([...all, course('SE3351', 'Full year')], ['SE3352'], dec16)
    expect(g.map((s) => s.title)).toEqual([
      'Pinned',
      'Exams this week',
      'Fall 2026',
      'Winter 2027',
      'Full year',
    ])
    expect(g[1]?.courses.map((c) => c.code)).toEqual(['SE3309', 'SE3310'])
    expect(g[2]?.courses.map((c) => c.code)).toEqual(['ECE4436'])
  })
  it('lists each course once and skips past finals', () => {
    const g = groupCourses(all, ['SE3309'], new Date(2026, 11, 18))
    const codes = g.flatMap((s) => s.courses.map((c) => c.code))
    expect(new Set(codes).size).toBe(codes.length)
    expect(g.find((s) => s.title === 'Exams this week')?.courses.map((c) => c.code)).toEqual([
      'SE3310',
    ])
  })
})
