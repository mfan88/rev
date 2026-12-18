import { describe, expect, it } from 'vitest'
import {
  daysToFinal,
  FINAL_HOURS,
  finalEndsAt,
  finalLabel,
  finalsFrom,
  finalWhere,
  greetingLine,
  groupCourses,
  type HomeCourse,
  isFinalPast,
  masteryLabel,
  masteryOf,
  msToNextFinalsChange,
  packCode,
  spacedCode,
  upcomingFinals,
  zonedTime,
} from './courses'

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
    expect(daysToFinal('SE3310', dec16)).toBe(3)
    expect(daysToFinal('SE3310', new Date(2026, 11, 19, 11, 59))).toBe(0)
    expect(daysToFinal('SE3310', new Date(2026, 11, 20))).toBe(-1)
    expect(daysToFinal('NOPE', dec16)).toBeNull()
  })
  it('treats a written final as past', () => {
    expect(daysToFinal('SE3309', dec16)).toBe(-1)
  })
  it('treats a final as past once it has ended that day', () => {
    // SE3310 starts at 9:00, so it is over at 12:00.
    expect(daysToFinal('SE3310', new Date(2026, 11, 19, 12, 0))).toBe(-1)
  })
})

describe('finalEndsAt and isFinalPast', () => {
  it('ends FINAL_HOURS after a known start time', () => {
    expect(finalEndsAt({ date: '2026-12-22', time: '18:15' })).toEqual(
      new Date(2026, 11, 22, 18 + FINAL_HOURS, 15),
    )
  })
  it('ends at the next midnight when only the date is known', () => {
    expect(finalEndsAt({ date: '2026-12-31' })).toEqual(new Date(2027, 0, 1))
  })
  it('is past after the end, or when written', () => {
    const f = { date: '2026-12-19', time: '09:00' }
    expect(isFinalPast(f, new Date(2026, 11, 19, 11, 59))).toBe(false)
    expect(isFinalPast(f, new Date(2026, 11, 19, 12, 0))).toBe(true)
    expect(isFinalPast({ ...f, done: true }, dec16)).toBe(true)
  })
})

describe('Toronto exam times on another clock', () => {
  const finals = { X: { date: '2026-12-20', time: '21:00', room: 'R1' } }
  const inZone = (zone: string, fn: () => void) => {
    const was = process.env.TZ
    process.env.TZ = zone
    try {
      fn()
    } finally {
      process.env.TZ = was
    }
  }
  it('reads dates and times as Toronto wall time, across daylight saving', () => {
    expect(zonedTime('2026-12-19', '09:00').toISOString()).toBe('2026-12-19T14:00:00.000Z')
    expect(zonedTime('2026-07-01', '09:00').toISOString()).toBe('2026-07-01T13:00:00.000Z')
    expect(finalEndsAt({ date: '2026-12-19' }).toISOString()).toBe('2026-12-20T05:00:00.000Z')
  })
  it("shows the start on the device's clock, moving the day when it crosses midnight", () => {
    inZone('UTC', () => {
      expect(finalLabel('X', finals)).toBe('Final · Mon, Dec 21 · 2:00 AM · R1')
      expect(daysToFinal('X', new Date('2026-12-20T12:00:00Z'), finals)).toBe(1)
    })
  })
  it('ends at the same moment wherever the device is', () => {
    inZone('Asia/Tokyo', () => {
      const f = { date: '2026-12-19', time: '09:00' }
      expect(isFinalPast(f, new Date('2026-12-19T16:59:00Z'))).toBe(false)
      expect(isFinalPast(f, new Date('2026-12-19T17:00:00Z'))).toBe(true)
    })
  })
})

describe('upcomingFinals', () => {
  it('drops finals that are over and keeps the rest unchanged', () => {
    const finals = {
      A: { date: '2026-12-17', time: '09:00', room: 'R1' },
      B: { date: '2026-12-18' },
      C: { date: '2026-12-19', time: '09:00', room: 'R2' },
      D: { date: '2026-12-20', done: true },
    }
    const up = upcomingFinals(finals, new Date(2026, 11, 18, 23, 0))
    expect(up).toEqual({ B: finals.B, C: finals.C })
    expect(Object.keys(finals)).toEqual(['A', 'B', 'C', 'D'])
  })
})

describe('msToNextFinalsChange', () => {
  it('waits for the soonest final to end', () => {
    const now = new Date(2026, 11, 19, 10, 0)
    expect(msToNextFinalsChange({ C: { date: '2026-12-19', time: '09:00' } }, now)).toBe(
      2 * 3_600_000,
    )
  })
  it('waits for midnight when no final ends sooner', () => {
    const now = new Date(2026, 11, 18, 22, 0)
    expect(msToNextFinalsChange({ C: { date: '2026-12-19', time: '09:00' } }, now)).toBe(
      2 * 3_600_000,
    )
    expect(msToNextFinalsChange({}, now)).toBe(2 * 3_600_000)
  })
})

describe('greetingLine', () => {
  it('counts finals still ahead', () => {
    expect(greetingLine(dec16, ['SE3309', 'SE3310', 'ECE4436'])).toMatch(/· 1 final left$/)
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
    const g = groupCourses([...all, course('XX1000', 'Full year')], ['SE3352'], dec16)
    expect(g.map((s) => s.title)).toEqual([
      'Pinned',
      'Exams this week',
      'Fall 2026',
      'Winter 2027',
      'Full year',
    ])
    expect(g[1]?.courses.map((c) => c.code)).toEqual(['SE3310'])
    expect(g[2]?.courses.map((c) => c.code)).toEqual(['ECE4436', 'SE3309'])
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

describe('masteryOf', () => {
  const now = 1_000
  it('is null before any review', () => {
    expect(masteryOf(new Map(), 10, now)).toBeNull()
  })
  it('counts practiced share and due cards', () => {
    const states = new Map([
      ['a', { due: 500 }],
      ['b', { due: 5_000 }],
    ])
    const m = masteryOf(states, 8, now)
    expect(m).toEqual({ practiced: 25, due: 1 })
    expect(m && masteryLabel(m)).toBe('25% practiced · 1 due')
  })
})

describe('finalLabel', () => {
  it('shows the day, start time and room', () => {
    expect(finalLabel('SE3310')).toBe('Final · Sat, Dec 19 · 9:00 AM · UCC 61')
    expect(finalWhere('SE3351')).toBe('6:15 PM · AHB-3B15')
    expect(finalLabel('NOPE')).toBeNull()
  })
})

describe('packCode and finalsFrom', () => {
  it('maps grade course codes to pack codes', () => {
    expect(packCode('SE 3309A')).toBe('SE3309')
    expect(packCode('ECE 4436A')).toBe('ECE4436')
    expect(packCode('se3310')).toBe('SE3310')
    expect(packCode('Elective')).toBeNull()
  })
  it('lets a saved exam override or clear the default', () => {
    const f = finalsFrom(
      [
        { code: 'ECE 4436A', exam: { date: '2026-12-21', time: '09:00', room: 'SEB 2200' } },
        { code: 'SE 3310A', exam: null },
        { code: 'SE 3316A' },
      ],
      { SE3310: { date: '2026-12-19' }, SE3316: { date: '2026-12-20' } },
    )
    expect(f).toEqual({
      ECE4436: { date: '2026-12-21', time: '09:00', room: 'SEB 2200' },
      SE3316: { date: '2026-12-20' },
    })
    expect(finalLabel('ECE4436', f)).toBe('Final · Mon, Dec 21 · 9:00 AM · SEB 2200')
  })
})
