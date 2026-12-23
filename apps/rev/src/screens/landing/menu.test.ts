import type { Assignment } from '@review/api'
import type { Item } from '@review/schema'
import { describe, expect, it } from 'vitest'
import type { CardState } from '@/lib/progress'
import { type HomeCourse, MIDTERMS } from '../home/courses'
import {
  type Action,
  bootFacts,
  comingUp,
  countDue,
  emptyLine,
  headline,
  type LandingData,
  MENU_COURSES,
  numberedActions,
  quickActions,
} from './menu'

const now = new Date('2026-12-23T10:00:00-05:00')
const course = (code: string, counts: Partial<HomeCourse['counts']> = {}): HomeCourse => ({
  code,
  title: code,
  updated: '2026-12-01T00:00:00.000Z',
  term: 'Fall 2026',
  counts: { sections: 4, cards: 10, practice: 10, diagrams: 0, exams: 0, ...counts },
})
const data = (over: Partial<LandingData> = {}): LandingData => ({
  now,
  finals: {},
  midterms: [],
  pins: [],
  courses: [course('PHYS2300')],
  cardsDue: { PHYS2300: 0 },
  assignments: undefined,
  assignmentsFresh: false,
  exams: 'known',
  ...over,
})
const exams = data({
  courses: [course('SE3316'), course('SE3310'), course('SE3352')],
  finals: {
    SE3316: { date: '2026-12-26', time: '14:00', room: 'IGAB ON010' },
    SE3310: { date: '2026-12-23', time: '15:00' },
    MATH1600: { date: '2026-12-24' },
  },
  cardsDue: { SE3316: 5, SE3310: 0, SE3352: 9 },
})

describe('quickActions', () => {
  it('offers the soonest exam first, ahead of a course with more cards due', () => {
    expect(quickActions(exams)[0]).toMatchObject({
      kind: 'due',
      to: '/course/SE3310/practice',
      fact: 'today',
      urgent: true,
    })
  })

  it('falls back to the course with the most cards due, and to no due action at all', () => {
    const two = [course('PHYS2300'), course('SE3352')]
    const due = quickActions(data({ courses: two, cardsDue: { PHYS2300: 1, SE3352: 9 } }))
    expect(due[0]).toMatchObject({ title: 'Review 9 cards', to: '/course/SE3352/cards' })
    expect(quickActions(data()).map((a) => a.kind)).toEqual(['course', 'link', 'link'])
  })

  it('lists pinned courses first and stops at the limit', () => {
    const many = ['AB1000', 'AB1001', 'AB1002', 'AB1003', 'AB1004', 'AB1005', 'AB1006']
    const actions = quickActions(data({ courses: many.map((c) => course(c)), pins: ['AB1006'] }))
    const listed = actions.filter((a) => a.kind === 'course')
    expect(listed).toHaveLength(MENU_COURSES)
    expect(listed[0]?.id).toBe('AB1006')
  })

  it('still offers Home and Grades before or without a course list', () => {
    const actions = quickActions(data({ courses: undefined, cardsDue: undefined }))
    expect(actions.map((a) => a.to)).toEqual(['/', '/grades'])
  })

  it('gives each course one true fact', () => {
    const empty = course('MATH1600', { sections: 0, cards: 0, practice: 0 })
    const facts = quickActions(
      data({ courses: [course('PHYS2300'), empty], cardsDue: { PHYS2300: 1 } }),
    ).filter((a) => a.kind === 'course')
    expect(facts.map((a) => a.fact)).toEqual(['1 card due', 'No material yet'])
  })
})

describe('a menu that is already numbered', () => {
  const before = data({ courses: ['AB1000', 'AB1001', 'AB1002'].map((c) => course(c)) })
  const rows = (actions: Action[]) => actions.filter((a) => a.kind === 'course').map((a) => a.id)
  const shown = rows(quickActions(before))

  it('keeps its course order when an exam date comes late, and adds the due row on top', () => {
    const after = { ...before, finals: { AB1002: { date: '2026-12-26' } } }
    expect(rows(quickActions(after))).toEqual(['AB1002', 'AB1000', 'AB1001'])
    const actions = quickActions(after, shown)
    expect(actions.map((a) => a.id)).toEqual(['due', ...shown, 'home', 'grades'])
    expect(actions[3]?.fact).toBe('Final in 3 days')
    const numbered = numberedActions(
      actions.map((a) => (a.kind === 'due' ? { ...a, late: true } : a)),
    )
    expect(numbered.map((a) => a.id)).toEqual(quickActions(before).map((a) => a.id))
  })

  it('drops a removed course and adds new ones last, up to the limit', () => {
    const codes = ['AB0001', 'AB0002', 'AB0003', 'AB0004', 'AB1000', 'AB1002']
    const after = { ...before, courses: codes.map((c) => course(c)), pins: ['AB0004'] }
    expect(rows(quickActions(after, shown))).toEqual([
      'AB1000',
      'AB1002',
      'AB0004',
      'AB0001',
      'AB0002',
    ])
  })
})

describe('exams ahead', () => {
  it('lists only visible courses, soonest first', () => {
    expect(comingUp(exams)?.items.map((e) => [e.title, e.countdown])).toEqual([
      ['SE 3310 final', 'today'],
      ['SE 3316 final', 'in 3 days'],
    ])
  })

  it('does not claim there are no exams before the courses are known', () => {
    expect(comingUp({ ...exams, courses: undefined })).toBeNull()
  })

  it('puts the next exam in the headline, or asks what is next', () => {
    expect(headline(exams).text).toBe('FINAL TODAY')
    expect(headline(data())).toEqual({ text: "WHAT'S NEXT, MARCUS?", urgent: false })
  })
})

describe('midterms', () => {
  const at = (when: string, over: Partial<LandingData> = {}) =>
    data({ now: new Date(when), midterms: MIDTERMS, ...over })
  const jan = (over: Partial<LandingData> = {}) => at('2027-01-30T10:00:00-05:00', over)
  const titles = (d: LandingData) => comingUp(d)?.items.map((i) => i.title)

  it('lists them as dated exams between assignments, with their own wording', () => {
    const d = jan({
      assignments: [
        assignment('2', '2027-02-05T12:00:00-05:00', { course: 'PHYS2300' }),
        assignment('1', '2027-01-31T12:00:00-05:00', { course: 'PHYS2300' }),
      ],
    })
    expect(titles(d)).toEqual([
      'Assignment 1',
      'PHYS 2300 Midterm I',
      'Assignment 2',
      'PHYS 2300 Midterm II',
    ])
    const only = jan()
    expect(comingUp(only)?.items[0]).toMatchObject({
      when: 'Mon, Feb 1 · 4:30 PM · AHB-1R40',
      countdown: 'in 2 days',
    })
    expect(comingUp(only)?.items.map((i) => i.when)).toEqual([
      'Mon, Feb 1 · 4:30 PM · AHB-1R40',
      'Wed, Mar 10 · 4:30 PM · AHB-1R40',
    ])
    expect(headline(only)).toMatchObject({
      text: 'MIDTERM IN 2 DAYS',
      caption: 'PHYS 2300 · Quantum Computation · 4:30 PM · AHB-1R40',
    })
    expect(quickActions(only)[0]).toMatchObject({
      title: 'Practice for the PHYS 2300 Midterm I',
      to: '/course/PHYS2300/practice',
    })
    expect(quickActions(only)[1]?.fact).toBe('Midterm in 2 days')
    expect(bootFacts(only).exams).toBe('next in 2 days')
  })

  it('drops one when its lecture ends, even if it was also typed in as the final', () => {
    const finals = { PHYS2300: { date: '2027-02-01' } }
    expect(titles(at('2027-02-01T17:29:00-05:00', { finals }))).toEqual([
      'PHYS 2300 Midterm I',
      'PHYS 2300 Midterm II',
    ])
    expect(titles(at('2027-02-01T17:30:00-05:00', { finals }))).toEqual(['PHYS 2300 Midterm II'])
    expect(titles(at('2027-03-10T17:29:00-05:00'))).toEqual(['PHYS 2300 Midterm II'])
    expect(titles(at('2027-03-10T17:30:00-05:00'))).toEqual([])
  })

  it('lists a real final beside them under its own id', () => {
    const items = comingUp(jan({ finals: { PHYS2300: { date: '2027-04-20' } } }))?.items ?? []
    expect(items.map((i) => i.title)).toEqual([
      'PHYS 2300 Midterm I',
      'PHYS 2300 Midterm II',
      'PHYS 2300 final',
    ])
    expect(new Set(items.map((i) => i.id)).size).toBe(3)
  })

  it('orders a course by its midterm, and lists none for a hidden course', () => {
    const two = [course('SE3352'), course('PHYS2300')]
    const rows = quickActions(jan({ courses: two })).filter((a) => a.kind === 'course')
    expect(rows.map((a) => a.id)).toEqual(['PHYS2300', 'SE3352'])
    expect(titles(jan({ courses: [course('SE3352')] }))).toEqual([])
  })
})

const assignment = (id: string, due: string, over: Partial<Assignment> = {}): Assignment => ({
  id,
  course: 'SE3352',
  title: `Assignment ${id}`,
  due,
  submitted: false,
  ...over,
})

describe('assignments ahead', () => {
  // Now is 10:00 on Dec 23 in Toronto. 04:59 UTC is 23:59 there the evening before.
  const soon = data({
    ...exams,
    finals: { SE3316: { date: '2026-12-26', time: '14:00' } },
    assignments: [assignment('3', '2027-01-09T04:59:00Z'), assignment('1', '2026-12-25T04:59:00Z')],
  })

  it('merges them with exams, soonest first, on local days', () => {
    expect(comingUp(soon)?.items.map((i) => [i.title, i.when, i.countdown])).toEqual([
      ['Assignment 1', 'SE 3352 · Thu, Dec 24 · 11:59 PM', 'tomorrow'],
      ['SE 3316 final', 'Sat, Dec 26 · 2:00 PM', 'in 3 days'],
      ['Assignment 3', 'SE 3352 · Fri, Jan 8 · 11:59 PM', 'in 16 days'],
    ])
    expect(headline(soon)).toMatchObject({
      text: 'DUE TOMORROW',
      caption: 'SE 3352 · 11:59 PM · Assignment 1',
    })
    expect(quickActions(soon)[0]).toMatchObject({ title: 'Work on Assignment 1' })
  })

  it('leaves out what is handed in, past due, undated or from a hidden course', () => {
    const none = data({
      ...exams,
      finals: {},
      assignmentsFresh: true,
      assignments: [
        assignment('1', '2026-12-25T04:59:00Z', { submitted: true }),
        assignment('2', '2026-12-23T14:59:00Z'),
        assignment('3', 'soon'),
        assignment('4', '2026-12-25T04:59:00Z', { course: 'MATH1600' }),
      ],
    })
    expect(comingUp(none)).toEqual({ items: [], more: 0 })
    expect(bootFacts(none).assignments).toBe('none due')
  })

  it('counts hours under a day, across midnight', () => {
    const at = (due: string) =>
      comingUp(data({ ...exams, finals: {}, assignments: [assignment('1', due)] }))?.items[0]
        ?.countdown
    expect(at('2026-12-24T06:30:00Z')).toBe('in 15 hours')
    expect(at('2026-12-23T15:20:00Z')).toBe('in 20 min')
  })

  it('counts what does not fit the list', () => {
    const many = Array.from({ length: 7 }, (_, i) => assignment(`${i}`, '2027-01-09T04:59:00Z'))
    const up = comingUp(data({ ...exams, finals: {}, assignments: many }))
    expect([up?.items.length, up?.more]).toEqual([5, 2])
  })
})

it('counts studied cards that are due, not new ones', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }] as Item[]
  const states = new Map([
    ['a', { due: 5 } as CardState],
    ['b', { due: 50 } as CardState],
  ])
  expect(countDue(items, states, 10)).toBe(1)
})

it('leaves values that have not loaded out of the boot log', () => {
  expect(bootFacts(data({ courses: undefined }))).toEqual({})
  expect(bootFacts(data({ cardsDue: undefined }))).toEqual({
    courses: '1 found',
    exams: 'none scheduled',
  })
})

describe('with nothing ahead', () => {
  it('does not call an empty saved list "nothing scheduled" until the server confirms it', () => {
    const saved = data({ assignments: [] })
    expect(emptyLine(saved)).toBe('No exams scheduled.')
    expect(bootFacts(saved).assignments).toBeUndefined()
    const fresh = { ...saved, assignmentsFresh: true }
    expect(emptyLine(fresh)).toBe('Nothing scheduled.')
    expect(bootFacts(fresh).assignments).toBe('none due')
  })

  it('does not claim there are no exams before the grade courses are known', () => {
    const failed = data({ exams: 'failed', assignments: [], assignmentsFresh: true })
    expect(emptyLine(failed)).toBe("Couldn't check what's coming up.")
    expect(emptyLine({ ...failed, exams: 'loading' })).toBe("Checking what's coming up")
    expect(bootFacts(failed).exams).toBeUndefined()
  })
})
