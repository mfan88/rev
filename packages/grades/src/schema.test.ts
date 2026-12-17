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
