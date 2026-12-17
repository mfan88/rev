import { seedCourses } from '@review/grades'
import { describe, expect, it } from 'vitest'
import {
  addItem,
  parseNumber,
  removeItem,
  scoreFrom,
  setExam,
  setFinal,
  setMissed,
  setScore,
  setTarget,
} from './edit'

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

describe('setTarget', () => {
  it('accepts 0 to 100', () => {
    expect(setTarget(course, '85')).toMatchObject({ target: 85 })
    expect(setTarget(course, '72.5%')).toMatchObject({ target: 72.5 })
    expect(setTarget(course, '120')).toBe('invalid')
    expect(setTarget(course, 'abc')).toBe('invalid')
  })
})

describe('setExam', () => {
  it('saves a date with optional time and room', () => {
    expect(setExam(course, { date: '2026-12-21', time: '9:00', room: ' SEB 2200 ' })).toMatchObject(
      {
        exam: { date: '2026-12-21', time: '09:00', room: 'SEB 2200' },
      },
    )
    const bare = setExam(course, { date: '2026-12-21', time: '', room: '' })
    expect(bare !== 'invalid-date' && bare !== 'invalid-time' && bare.exam).toEqual({
      date: '2026-12-21',
    })
  })
  it('clears with an empty date and refuses bad input', () => {
    expect(setExam(course, { date: '', time: '9:00', room: 'x' })).toMatchObject({ exam: null })
    expect(setExam(course, { date: '2026-02-30', time: '', room: '' })).toBe('invalid-date')
    expect(setExam(course, { date: 'Dec 21', time: '', room: '' })).toBe('invalid-date')
    expect(setExam(course, { date: '2026-12-21', time: '25:00', room: '' })).toBe('invalid-time')
  })
  it('keeps the written flag', () => {
    expect(setExam(course, { date: '2026-12-17', time: '', room: '', done: true })).toMatchObject({
      exam: { date: '2026-12-17', done: true },
    })
  })
})
