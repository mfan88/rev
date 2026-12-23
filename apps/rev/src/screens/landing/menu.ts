/**
 * What the landing says and offers, worked out from the device's own data: the headline, the quick
 * menu, the "Coming up" rundown and the values the boot log prints. Pure, tested in menu.test.ts.
 */
import type { Item } from '@review/schema'
import { type CardMap, isDue } from '@/lib/progress'
import {
  daysToFinal,
  type Finals,
  finalLabel,
  finalWhere,
  groupCourses,
  type HomeCourse,
  lookOf,
  OWNER,
  spacedCode,
} from '../home/courses'

/** Most courses the quick menu lists; "All courses" has the rest. */
export const MENU_COURSES = 5
/** From this many days before an exam, it is drawn in amber. */
const URGENT_DAYS = 3

export type LandingData = {
  now: Date
  finals: Finals
  pins: string[]
  /** Undefined until the course list has loaded. */
  courses: HomeCourse[] | undefined
  /** Due flashcards per course code; undefined until counted. */
  cardsDue: Record<string, number> | undefined
}

export type Action = {
  id: string
  /** The "Due soonest" action is drawn larger, above the rest. */
  kind: 'due' | 'course' | 'link'
  title: string
  detail?: string
  fact?: string
  urgent?: boolean
  /** Route to open. */
  to: string
  /** The line the console types when this action is selected. */
  call: string
}

/** One dated thing in the rundown. */
export type Upcoming = {
  id: string
  title: string
  /** Day, time and place, as far as they are known. */
  when: string
  countdown: string
  days: number
  urgent: boolean
}

export type Headline = { text: string; caption?: string; urgent: boolean }

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

/** "today", "tomorrow", "in 3 days". */
export const countdown = (days: number) =>
  days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`

/** How many of a deck's cards have been studied and are due again. */
export const countDue = (items: Item[], states: CardMap, now: number) =>
  items.filter((i) => {
    const s = states.get(i.id)
    return !!s && isDue(s, now)
  }).length

type Dated = { course: HomeCourse; days: number }

/** The visible courses with a final still ahead, soonest first. */
function dated({ courses = [], finals, now }: LandingData): Dated[] {
  const at = (c: HomeCourse) => `${finals[c.code]?.date ?? ''} ${finals[c.code]?.time ?? '24:00'}`
  return courses
    .flatMap((course) => {
      const days = daysToFinal(course.code, now, finals)
      return days !== null && days >= 0 ? [{ course, days }] : []
    })
    .sort((a, b) => at(a.course).localeCompare(at(b.course)))
}

/** Null until the courses are known: "nothing scheduled" would be a guess. */
export function comingUp(data: LandingData): Upcoming[] | null {
  if (!data.courses) return null
  return dated(data).map(({ course, days }) => ({
    id: course.code,
    title: `${spacedCode(course.code)} final`,
    when: (finalLabel(course.code, data.finals) ?? '').replace(/^Final · /, ''),
    countdown: countdown(days),
    days,
    urgent: days <= URGENT_DAYS,
  }))
}

export function headline(data: LandingData): Headline {
  const next = dated(data)[0]
  if (!next) return { text: `WHAT'S NEXT, ${OWNER.toUpperCase()}?`, urgent: false }
  const { course, days } = next
  return {
    text: `FINAL ${countdown(days).toUpperCase()}`,
    caption: [spacedCode(course.code), lookOf(course).short, finalWhere(course.code, data.finals)]
      .filter(Boolean)
      .join(' · '),
    urgent: days <= URGENT_DAYS,
  }
}

/** The exam closest ahead, else the course with the most cards due, else nothing. */
function dueSoonest(data: LandingData): Action | undefined {
  const next = dated(data)[0]
  if (next) {
    const { code } = next.course
    return {
      id: 'due',
      kind: 'due',
      title: `Practice for the ${spacedCode(code)} final`,
      detail: lookOf(next.course).short,
      fact: countdown(next.days),
      urgent: next.days <= URGENT_DAYS,
      to: `/course/${code}/practice`,
      call: `open("${code}").practice()`,
    }
  }
  const due = data.cardsDue ?? {}
  const most = [...(data.courses ?? [])].sort((a, b) => (due[b.code] ?? 0) - (due[a.code] ?? 0))[0]
  const count = most ? (due[most.code] ?? 0) : 0
  if (!most || !count) return undefined
  return {
    id: 'due',
    kind: 'due',
    title: `Review ${plural(count, 'card')}`,
    detail: `${lookOf(most).short} · ${spacedCode(most.code)}`,
    to: `/course/${most.code}/cards`,
    call: `open("${most.code}").cards()`,
  }
}

function factOf(c: HomeCourse, data: LandingData): string {
  const days = daysToFinal(c.code, data.now, data.finals)
  if (days !== null && days >= 0) return `Final ${countdown(days)}`
  const due = data.cardsDue?.[c.code]
  if (due) return `${plural(due, 'card')} due`
  const { sections, practice, cards } = c.counts
  if (sections) return plural(sections, 'section')
  return practice || cards ? plural(practice + cards, 'question') : 'No material yet'
}

export function quickActions(data: LandingData): Action[] {
  const ordered = groupCourses(data.courses ?? [], data.pins, data.now, data.finals).flatMap(
    (s) => s.courses,
  )
  const due = dueSoonest(data)
  return [
    ...(due ? [due] : []),
    ...ordered.slice(0, MENU_COURSES).map(
      (c): Action => ({
        id: c.code,
        kind: 'course',
        title: lookOf(c).short,
        detail: spacedCode(c.code),
        fact: factOf(c, data),
        to: `/course/${c.code}`,
        call: `open("${c.code}")`,
      }),
    ),
    { id: 'home', kind: 'link', title: 'All courses', fact: 'esc', to: '/', call: 'home()' },
    { id: 'grades', kind: 'link', title: 'Grades', to: '/grades', call: 'grades()' },
  ]
}

/** The only thing to do before this device is paired. */
export const PAIR_ACTIONS: Action[] = [
  {
    id: 'pair',
    kind: 'due',
    title: 'Pair this Mac',
    detail: 'Connect to your rev server with a pairing code',
    to: '/pair',
    call: 'pair(this.mac)',
  },
]

/** The `//` comment after each LOAD line of the boot log; a value not loaded yet has none. */
export type BootFacts = Partial<Record<'courses' | 'progress' | 'exams', string>>

export function bootFacts(data: LandingData): BootFacts {
  if (!data.courses) return {}
  const out: BootFacts = { courses: `${data.courses.length} found` }
  if (data.cardsDue) {
    const total = data.courses.reduce((n, c) => n + (data.cardsDue?.[c.code] ?? 0), 0)
    out.progress = `${plural(total, 'card')} due`
  }
  const next = dated(data)[0]
  out.exams = next ? `${spacedCode(next.course.code)} ${countdown(next.days)}` : 'none scheduled'
  return out
}
