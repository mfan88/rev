import { type Course, seedCourses, semesterPages } from '@review/grades'
import { describe, expect, it } from 'vitest'
import {
  cardStatus,
  countedLine,
  defaultSemester,
  estimateNote,
  gradeLine,
  gradeText,
  semesterPills,
} from './desktop-model'

const se3309 = seedCourses.find((c) => c.id === 'se3309')!

/** Every category but `skip` scored at `pctScore`. */
const graded = (c: Course, pctScore: number, skip: string): Course => ({
  ...c,
  categories: c.categories.map((k) =>
    k.id === skip
      ? k
      : { ...k, items: k.items.map((i) => ({ ...i, score: { earned: pctScore, total: 100 } })) },
  ),
})

describe('desktop grades model', () => {
  it('shows an amber nudge when the final needs a reachable score', () => {
    const s = cardStatus(graded(se3309, 85, 'se3309-final'))
    expect(s.tone).toBe('accent')
    expect(s.text).toMatch(/^Need \d+% on the final for 80/)
  })

  it('turns red when the needed score is very high', () => {
    const s = cardStatus(graded(se3309, 60, 'se3309-final'))
    expect(s.tone).toBe('danger')
  })

  it('marks a course with a registrar grade as complete', () => {
    const c = { ...graded(se3309, 85, 'se3309-final'), finalOverride: 91 }
    expect(cardStatus(c)).toMatchObject({ tone: 'success', icon: 'check-circle' })
    expect(gradeLine(c)).toMatch(/^Registrar grade · was \d+\.\d% calculated$/)
    expect(gradeText(91)).toBe('91%')
    expect(gradeText(84.66)).toBe('84.7%')
  })

  it('describes graded weight and target beside a calculated grade', () => {
    expect(gradeLine(se3309)).toBe('Nothing graded yet · target 80')
    expect(gradeLine(graded(se3309, 85, 'se3309-final'))).toMatch(/^on \d+% graded · target 80$/)
  })

  it('counts courses and those needing attention', () => {
    const ok = graded(se3309, 85, 'se3309-final')
    const bad = { ...graded(se3309, 60, 'se3309-final'), id: 'x' }
    expect(countedLine([ok])).toBe('1 of 1 course counted')
    expect(countedLine([ok, bad, seedCourses[1]!])).toBe(
      '2 of 3 courses counted · 1 needs attention',
    )
  })

  it('explains the estimate with the number of final grades entered', () => {
    expect(estimateNote([se3309])).toMatch(/once you enter one/)
    expect(estimateNote([{ ...se3309, finalOverride: 90 }])).toContain('(1 course)')
  })

  it('gives each semester a pill and opens on one with work left', () => {
    const fall = { ...graded(se3309, 85, 'se3309-final'), semester: 'Fall 2026' }
    const winter = { ...se3309, id: 'w', semester: 'Winter 2027' }
    const pages = semesterPages([winter, fall])
    expect(semesterPills(pages)).toEqual([
      { semester: 'Fall 2026', value: expect.stringMatching(/%$/) },
      { semester: 'Winter 2027', value: 'No grades yet' },
    ])
    expect(defaultSemester(pages)).toBe('Fall 2026')
    expect(defaultSemester([])).toBeNull()
  })
})
