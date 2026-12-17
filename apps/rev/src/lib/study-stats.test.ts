import { describe, expect, it } from 'vitest'
import {
  addAnswer,
  buildTallies,
  dayKey,
  duration,
  FIRST_MS,
  summarize,
  type Tallies,
} from './study-stats'

const MIN = 60_000
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime()
const ev = (t: number, grade = 3) => ({ course: 'SE3309', grade, at: t })

describe('addAnswer', () => {
  it('counts gaps inside a sitting and a flat FIRST_MS to start one', () => {
    const t: Tallies = {}
    addAnswer(t, ev(at(10, 9)))
    addAnswer(t, ev(at(10, 9, 2), 1))
    addAnswer(t, ev(at(10, 9, 4)))
    addAnswer(t, ev(at(10, 11))) // new sitting
    const day = t.SE3309?.[dayKey(at(10, 9))]
    expect(day).toMatchObject({ n: 4, ok: 3, ms: FIRST_MS * 2 + 4 * MIN })
  })
  it('gives an out-of-order answer FIRST_MS and keeps the latest time', () => {
    const t: Tallies = {}
    addAnswer(t, ev(at(10, 9, 5)))
    addAnswer(t, ev(at(10, 9, 1)))
    expect(t.SE3309?.[dayKey(at(10, 9))]).toMatchObject({ ms: FIRST_MS * 2, last: at(10, 9, 5) })
  })
  it('buildTallies sorts first, so order does not matter', () => {
    const e = [ev(at(10, 9, 3)), ev(at(10, 9)), ev(at(11, 8))]
    expect(buildTallies(e)).toEqual(buildTallies([...e].reverse()))
  })
})

describe('summarize', () => {
  it('splits all time, the last 7 days and today', () => {
    const t = buildTallies([
      ev(at(1, 9)),
      ev(at(1, 9, 1), 1),
      ev(at(14, 9)),
      ev(at(17, 9)),
      ev(at(17, 9, 3), 1),
    ])
    const s = summarize(t.SE3309, at(17, 20))
    expect(s).toMatchObject({ answers: 5, correct: 3, accuracy: 60, today: 2 })
    expect(s.week).toMatchObject({ answers: 3, correct: 2, accuracy: 67 })
    expect(s.week.ms).toBe(FIRST_MS * 2 + 3 * MIN)
  })
  it('has no accuracy before any answer', () => {
    expect(summarize(undefined, 0)).toMatchObject({ answers: 0, accuracy: undefined, ms: 0 })
  })
})

describe('duration', () => {
  it('formats minutes and hours', () => {
    expect(duration(0)).toBe('0m')
    expect(duration(35 * MIN)).toBe('35m')
    expect(duration(14 * 60 * MIN + 20 * MIN)).toBe('14h 20m')
    expect(duration(2 * 60 * MIN + 5 * MIN)).toBe('2h 5m')
  })
})
