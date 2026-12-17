import { seedCourses } from '@review/grades'
import { describe, expect, it } from 'vitest'
import { addItem, parseNumber, removeItem, scoreFrom, setFinal, setMissed, setScore } from './edit'

const course = seedCourses[0]!
const cat = course.categories[0]!
const item = cat.items[0]!

describe('course edits', () => {
  it('parses typed numbers', () => {
    expect(parseNumber(' 18,5 ')).toBe(18.5)
    expect(parseNumber('')).toBeNull()
    expect(parseNumber('abc')).toBeNull()
    expect(scoreFrom('18', '20')).toEqual({ earned: 18, total: 20 })
    expect(scoreFrom('18', '0')).toBeNull()
  })

  it('sets a score and clears missed', () => {
    const missed = setMissed(course, cat.id, item.id, true)
    const next = setScore(missed, cat.id, item.id, { earned: 9, total: 10 })
    const it2 = next.categories[0]!.items[0]!
    expect(it2.score).toEqual({ earned: 9, total: 10 })
    expect(it2.missed).toBeUndefined()
    expect(course.categories[0]!.items[0]!.score).toBe(item.score)
  })

  it('adds and removes items', () => {
    const { course: added, id } = addItem(course, cat.id, 1000)
    expect(added.categories[0]!.items.at(-1)).toMatchObject({ id, score: null })
    expect(removeItem(added, cat.id, id).categories[0]!.items).toHaveLength(cat.items.length)
  })

  it('sets and clears the final grade', () => {
    expect(setFinal(course, '87.5%')).toMatchObject({ finalOverride: 87.5 })
    expect(setFinal(course, '')).toMatchObject({ finalOverride: null })
    expect(setFinal(course, '120')).toBe('invalid')
  })
})
