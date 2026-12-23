/**
 * What the landing says and offers, worked out from the device's own data: the headline, the quick
 * menu, the "Coming up" rundown and the values the boot log prints. Pure, tested in menu.test.ts.
 */
import type { Assignment } from '@review/api'
import type { Item } from '@review/schema'
import { type CardMap, isDue } from '@/lib/progress'
import {
  daysToFinal,
  type Final,
  type Finals,
  finalDay,
  finalEndsAt,
  finalLabel,
  finalStartsAt,
  finalWhere,
  groupCourses,
  type HomeCourse,
  lookOf,
  type Midterm,
  OWNER,
  spacedCode,
} from '../home/courses'

/** Most courses the quick menu lists; "All courses" has the rest. */
export const MENU_COURSES = 5
/** Most things "Coming up" lists; a line below counts the rest. */
export const MAX_UPCOMING = 5
/** From this many days before it, an exam or assignment is drawn in amber. */
const URGENT_DAYS = 3

export type LandingData = {
  now: Date
  finals: Finals
  midterms: Midterm[]
  pins: string[]
  /** Undefined until the course list has loaded. */
  courses: HomeCourse[] | undefined
  /** Due flashcards per course code; undefined until counted. */
  cardsDue: Record<string, number> | undefined
  /** From D2L; undefined when this device has never been told of any list. */
  assignments: Assignment[] | undefined
  /** Whether the server sent that list this launch, so an empty one can be believed. */
  assignmentsFresh: boolean
  /** Exam dates come from the grade courses: known once this device has synced them. */
  exams: 'loading' | 'known' | 'failed'
}

export type Action = {
  id: string
  /** The "Due soonest" action is drawn larger, above the rest. */
  kind: 'due' | 'course' | 'link'
  title: string
  detail?: string
  fact?: string
  urgent?: boolean
  /** Turned up after the menu was numbered: it has no number, so the others keep theirs. */
  late?: boolean
  /** Route to open. */
  to: string
  /** The line the console types when this action is selected. */
  call: string
}

/** One dated thing in the rundown. */
export type Upcoming = {
  id: string
  title: string
  /** Course (for an assignment), day, time and place, as far as they are known. */
  when: string
  countdown: string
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

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
/** Calendar days from `now` to `at` on the device's clock; rounding absorbs clock changes. */
const daysUntil = (at: Date, now: Date) =>
  Math.round((startOfDay(at).getTime() - startOfDay(now).getTime()) / 86_400_000)

/** Time left until something is due: in hours, then minutes, once it is less than a day away. */
function timeLeft(at: Date, now: Date): string {
  const minutes = Math.max(1, Math.floor((at.getTime() - now.getTime()) / 60_000))
  if (minutes < 60) return `in ${minutes} min`
  if (minutes < 24 * 60) return `in ${plural(Math.floor(minutes / 60), 'hour')}`
  return countdown(daysUntil(at, now))
}

const clock = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

/** An exam or an assignment still ahead. */
type Dated = {
  course: HomeCourse
  /** When it happens, in ms, for sorting; an exam without a time counts as the end of its day. */
  at: number
  days: number
  /** The assignment, or undefined for an exam. */
  assignment?: Assignment
  /** The exam's date, time and room, or undefined for an assignment. */
  exam?: Final
  /** The midterm's name; undefined for a final. */
  midterm?: string
}

const soonestFirst = (a: Dated, b: Dated) => a.at - b.at

/** An exam's start, or the end of its day when it has no time. */
const examAt = (e: Final) => (e.time ? finalStartsAt : finalEndsAt)(e).getTime()

/**
 * Finals and midterms of visible courses that are not over. A final saved on a midterm's date is
 * that midterm typed in as the course's exam, so only the midterm counts, even once it is over.
 */
function examsAhead({ courses = [], finals, midterms, now }: LandingData): Dated[] {
  return courses
    .flatMap((course) => {
      const own = midterms.filter((m) => m.course === course.code)
      const out: Dated[] = own
        .filter((m) => now.getTime() < finalEndsAt(m, m.hours).getTime())
        .map((m) => ({
          course,
          exam: m,
          midterm: m.name,
          at: examAt(m),
          days: daysUntil(finalDay(m), now),
        }))
      const final = finals[course.code]
      const days = daysToFinal(course.code, now, finals)
      if (final && days !== null && days >= 0 && !own.some((m) => m.date === final.date))
        out.push({ course, exam: final, days, at: examAt(final) })
      return out
    })
    .sort(soonestFirst)
}

/** Assignments of visible courses that are not handed in and not past due. */
function assignmentsAhead({ courses = [], assignments = [], now }: LandingData): Dated[] {
  return assignments
    .flatMap((assignment) => {
      const course = courses.find((c) => c.code === assignment.course)
      const due = new Date(assignment.due)
      if (!course || assignment.submitted || !(due.getTime() > now.getTime())) return []
      return [{ course, assignment, at: due.getTime(), days: daysUntil(due, now) }]
    })
    .sort(soonestFirst)
}

const ahead = (data: LandingData) =>
  [...examsAhead(data), ...assignmentsAhead(data)].sort(soonestFirst)

const countdownOf = (d: Dated, now: Date) =>
  d.assignment ? timeLeft(new Date(d.at), now) : countdown(d.days)

/** The exam as the finals helpers take it, for their labels. */
const asFinals = (d: Dated): Finals => (d.exam ? { [d.course.code]: d.exam } : {})

/** The rundown and how many more there are; null until the courses are known. */
export function comingUp(data: LandingData): { items: Upcoming[]; more: number } | null {
  // "Nothing scheduled" would be a guess.
  if (!data.courses) return null
  const all = ahead(data)
  const items = all.slice(0, MAX_UPCOMING).map((d): Upcoming => {
    const code = spacedCode(d.course.code)
    const due = new Date(d.at)
    const day = due.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
    return {
      id: d.assignment?.id ?? (d.midterm ? `${d.course.code} ${d.midterm}` : d.course.code),
      title: d.assignment?.title ?? `${code} ${d.midterm ?? 'final'}`,
      when: d.assignment
        ? `${code} · ${day} · ${clock(due)}`
        : (finalLabel(d.course.code, asFinals(d)) ?? '').replace(/^Final · /, ''),
      countdown: countdownOf(d, data.now),
      urgent: d.days <= URGENT_DAYS,
    }
  })
  return { items, more: all.length - items.length }
}

/** What to say when nothing is ahead: only as much as this device really knows. */
export function emptyLine({ exams, assignmentsFresh }: LandingData): string {
  if (exams === 'loading') return "Checking what's coming up"
  if (exams === 'failed') return "Couldn't check what's coming up."
  return assignmentsFresh ? 'Nothing scheduled.' : 'No exams scheduled.'
}

export function headline(data: LandingData): Headline {
  const next = ahead(data)[0]
  if (!next) return { text: `WHAT'S NEXT, ${OWNER.toUpperCase()}?`, urgent: false }
  const { course, days, assignment } = next
  const code = spacedCode(course.code)
  return {
    text: `${assignment ? 'DUE' : next.midterm ? 'MIDTERM' : 'FINAL'} ${countdown(days).toUpperCase()}`,
    // The title comes last: the headline cuts a caption that does not fit.
    caption: (assignment
      ? [code, clock(new Date(next.at)), assignment.title]
      : [code, lookOf(course).short, finalWhere(course.code, asFinals(next))]
    )
      .filter(Boolean)
      .join(' · '),
    urgent: days <= URGENT_DAYS,
  }
}

/** The exam or assignment closest ahead, else the course with the most cards due, else nothing. */
function dueSoonest(data: LandingData): Action | undefined {
  const next = ahead(data)[0]
  if (next) {
    const { code } = next.course
    const fact = countdownOf(next, data.now)
    const urgent = next.days <= URGENT_DAYS
    if (next.assignment)
      return {
        id: 'due',
        kind: 'due',
        title: `Work on ${next.assignment.title}`,
        detail: `${lookOf(next.course).short} · ${spacedCode(code)}`,
        fact,
        urgent,
        to: `/course/${code}`,
        call: `open("${code}")`,
      }
    return {
      id: 'due',
      kind: 'due',
      title: `Practice for the ${spacedCode(code)} ${next.midterm ?? 'final'}`,
      detail: lookOf(next.course).short,
      fact,
      urgent,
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
  const next = ahead({ ...data, courses: [c] })[0]
  if (next) {
    const what = next.assignment ? 'Due' : next.midterm ? 'Midterm' : 'Final'
    return `${what} ${countdownOf(next, data.now)}`
  }
  const due = data.cardsDue?.[c.code]
  if (due) return `${plural(due, 'card')} due`
  const { sections, practice, cards } = c.counts
  if (sections) return plural(sections, 'section')
  return practice || cards ? plural(practice + cards, 'question') : 'No material yet'
}

/** Courses already listed (`shown`, by code) stay in that order; the others follow in their own. */
export function keepOrder(courses: HomeCourse[], shown: string[]): HomeCourse[] {
  const kept = shown.flatMap((code) => courses.find((c) => c.code === code) ?? [])
  return [...kept, ...courses.filter((c) => !shown.includes(c.code))]
}

/** The quick menu. `shown` is the course rows it already lists, whose order must not change. */
export function quickActions(data: LandingData, shown: string[] = []): Action[] {
  // Each course's soonest exam, midterm or final: reversed, so the soonest is the entry that stays.
  const soonest: Finals = Object.assign({}, ...examsAhead(data).reverse().map(asFinals))
  const grouped = groupCourses(data.courses ?? [], data.pins, data.now, soonest)
  const ordered = keepOrder(
    grouped.flatMap((s) => s.courses),
    shown,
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

/** The actions the number keys run, in order. */
export const numberedActions = (actions: Action[]) => actions.filter((a) => !a.late)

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
export type BootFacts = Partial<Record<'courses' | 'progress' | 'assignments' | 'exams', string>>

export function bootFacts(data: LandingData): BootFacts {
  if (!data.courses) return {}
  const out: BootFacts = { courses: `${data.courses.length} found` }
  if (data.cardsDue) {
    const total = data.courses.reduce((n, c) => n + (data.cardsDue?.[c.code] ?? 0), 0)
    out.progress = `${plural(total, 'card')} due`
  }
  const due = assignmentsAhead(data).length
  if (due || data.assignmentsFresh) out.assignments = `${due || 'none'} due`
  const next = examsAhead(data)[0]
  if (next) out.exams = `next ${countdown(next.days)}`
  else if (data.exams === 'known') out.exams = 'none scheduled'
  return out
}
