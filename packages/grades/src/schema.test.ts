import { expect, it } from 'vitest'
import { parseCourse } from './schema.ts'
import { seedCourses } from './seed.ts'

it('accepts every seeded course unchanged', () => {
  for (const c of seedCourses) expect(parseCourse(structuredClone(c)), c.code).toEqual(c)
})

it('keeps a final override and drops unknown keys', () => {
  const c = { ...structuredClone(seedCourses[0]), finalOverride: 87, extra: 'x' }
  const parsed = parseCourse(c)
  expect(parsed?.finalOverride).toBe(87)
  expect(parsed).not.toHaveProperty('extra')
})

it('refuses a document that is not a course', () => {
  expect(parseCourse({ id: 'x' })).toBeUndefined()
  expect(parseCourse({ ...seedCourses[0], target: Number.NaN })).toBeUndefined()
})

it('keeps an exam date, time and room, and a cleared exam', () => {
  const exam = { date: '2026-12-19', time: '09:00', room: 'UCC 61' }
  expect(parseCourse({ ...structuredClone(seedCourses[0]), exam })?.exam).toEqual(exam)
  expect(parseCourse({ ...structuredClone(seedCourses[0]), exam: null })?.exam).toBeNull()
})

it('refuses a malformed exam date or time', () => {
  const c = structuredClone(seedCourses[0])
  expect(parseCourse({ ...c, exam: { date: 'Dec 19' } })).toBeUndefined()
  expect(parseCourse({ ...c, exam: { date: '2026-12-19', time: '9am' } })).toBeUndefined()
})
