/**
 * Home's course list: how each course looks, when its final is, and how the list is grouped.
 * Pure functions, tested in courses.test.ts.
 */
import type { CourseSummary } from '@review/schema'
import type { IconName } from '@/components'
import type { Tone } from '@/theme/tokens'

/** The person the app greets. rev has one user. */
export const OWNER = 'Marcus'

type Look = { short: string; icon: IconName; tone: Tone }

/** Short name, tile icon and tone per course (Figma 01 · Home). */
export const COURSE_LOOK: Record<string, Look> = {
  SE3309: { short: 'Databases', icon: 'database', tone: 'brand' },
  SE3316: { short: 'Web Technology', icon: 'globe', tone: 'accent' },
  SE3310: { short: 'Theory of Computing', icon: 'function', tone: 'warning' },
  ECE4436: { short: 'Networking', icon: 'share-network', tone: 'success' },
  SE3352: { short: 'Software Design', icon: 'compass', tone: 'brand' },
  SE3351: { short: 'Software Project Mgmt', icon: 'kanban', tone: 'neutral' },
  PHYS2300: { short: 'Quantum Computation', icon: 'atom', tone: 'accent' },
}

const FALLBACK: Omit<Look, 'short'> = { icon: 'book-open-text', tone: 'neutral' }

/**
 * Final exam dates that are known, as local dates (YYYY-MM-DD) with an optional time (HH:MM).
 * Add a course here when its final is scheduled; courses without one are grouped by term. Set
 * `done` once it is written, so it leaves the countdown even on the day.
 */
export type Final = { date: string; time?: string; room?: string; done?: boolean }
export type Finals = Record<string, Final>

/**
 * Built-in defaults. The exam saved on a grade course (Grades → course → Exam and target) wins,
 * and syncs across devices; see `finalsFrom`.
 */
export const FINALS: Finals = {
  SE3309: { date: '2026-12-17', done: true },
  // Accommodated start times and rooms from Examination Services.
  SE3352: { date: '2026-12-17', time: '09:00', room: 'AHB-3B15' },
  SE3310: { date: '2026-12-19', time: '09:00', room: 'UCC 61' },
  SE3316: { date: '2026-12-20', time: '14:00', room: 'IGAB ON010' },
  SE3351: { date: '2026-12-22', time: '18:15', room: 'AHB-3B15' },
}

/** A grade course's code ("SE 3309A") as a pack code ("SE3309"), or null when it is not one. */
export function packCode(gradeCode: string): string | null {
  const m = gradeCode
    .toUpperCase()
    .replace(/\s+/g, '')
    .match(/^([A-Z]{2,4}\d{3,4})[A-Z]?$/)
  return m?.[1] ?? null
}

/**
 * The finals to show: the defaults above, overridden by each grade course's `exam`. A course
 * whose exam was cleared (`exam: null`) drops its default.
 */
export function finalsFrom(
  courses: { code: string; exam?: Final | null }[],
  defaults: Finals = FINALS,
): Finals {
  const out: Finals = { ...defaults }
  for (const c of courses) {
    const code = packCode(c.code)
    if (!code || c.exam === undefined) continue
    if (c.exam === null) delete out[code]
    else out[code] = c.exam
  }
  return out
}

/** "SE3309" → "SE 3309". */
export const spacedCode = (code: string) => code.replace(/^([A-Z]+)(\d)/, '$1 $2')

export function lookOf(c: Pick<CourseSummary, 'code' | 'title'>): Look {
  return COURSE_LOOK[c.code] ?? { short: c.title, ...FALLBACK }
}

/** Midnight local time of a YYYY-MM-DD date. */
const dayOf = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y ?? 0, (m ?? 1) - 1, d ?? 1)
}
const startOfDay = (t: Date) => new Date(t.getFullYear(), t.getMonth(), t.getDate())

/** How long a final with a known start time runs before it counts as over. */
export const FINAL_HOURS = 3

/**
 * When a final is over, in local time: its start time plus `FINAL_HOURS`, or the end of its day
 * (next midnight) when only the date is known.
 */
export function finalEndsAt(f: Final): Date {
  const day = dayOf(f.date)
  if (f.time) {
    const [h, m] = f.time.split(':').map(Number)
    return new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate(),
      (h ?? 0) + FINAL_HOURS,
      m ?? 0,
    )
  }
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)
}

/** True once the final is written or its end time has passed on this device's clock. */
export const isFinalPast = (f: Final, now: Date) =>
  !!f.done || now.getTime() >= finalEndsAt(f).getTime()

/**
 * The finals still to come. Past ones are only left out of what is shown: the saved exam on the
 * grade course (and its grades) stays as it is.
 */
export function upcomingFinals(finals: Finals, now: Date): Finals {
  return Object.fromEntries(Object.entries(finals).filter(([, f]) => !isFinalPast(f, now)))
}

/**
 * Milliseconds until what `upcomingFinals` and `daysToFinal` show next changes: the soonest end
 * of an upcoming final, or the next local midnight ("Final tomorrow" becomes "Final today").
 */
export function msToNextFinalsChange(finals: Finals, now: Date): number {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime()
  let next = midnight
  for (const f of Object.values(finals)) {
    if (f.done) continue
    const end = finalEndsAt(f).getTime()
    if (end > now.getTime() && end < next) next = end
  }
  return Math.max(0, next - now.getTime())
}

/** Days from today to the final: 0 = today, -1 = over (written or past its end), null = unknown. */
export function daysToFinal(code: string, now: Date, finals: Finals = FINALS): number | null {
  const f = finals[code]
  if (!f) return null
  if (isFinalPast(f, now)) return -1
  return Math.round((dayOf(f.date).getTime() - startOfDay(now).getTime()) / 86_400_000)
}

/** "9:00 AM · UCC 61", or null when neither is known. */
export function finalWhere(code: string, finals: Finals = FINALS): string | null {
  const f = finals[code]
  if (!f) return null
  const parts: string[] = []
  if (f.time) {
    const [h, m] = f.time.split(':').map(Number)
    parts.push(
      new Date(2000, 0, 1, h, m).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      }),
    )
  }
  if (f.room) parts.push(f.room)
  return parts.length ? parts.join(' · ') : null
}

/** "Final · Sat, Dec 19 · 9:00 AM · UCC 61", or null when no date is known. */
export function finalLabel(code: string, finals: Finals = FINALS): string | null {
  const f = finals[code]
  if (!f) return null
  const day = dayOf(f.date).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
  const where = finalWhere(code, finals)
  return where ? `Final · ${day} · ${where}` : `Final · ${day}`
}

/** "Thursday, Dec 17 · 2 finals left" (the count only when some finals are still ahead). */
export function greetingLine(now: Date, codes: string[], finals: Finals = FINALS): string {
  const day = now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
  const left = codes.filter((c) => (daysToFinal(c, now, finals) ?? -1) >= 0).length
  return left ? `${day} · ${left} final${left === 1 ? '' : 's'} left` : day
}

const SEASONS = ['winter', 'spring', 'summer', 'fall']

/** Sort key for a term like "Fall 2026": year, then season. Undated terms ("Full year") sort last. */
function termKey(term: string): number {
  const y = Number(term.match(/\d{4}/)?.[0])
  if (!y) return Number.MAX_SAFE_INTEGER
  const s = SEASONS.findIndex((n) => term.toLowerCase().includes(n))
  return y * 10 + (s < 0 ? 5 : s)
}

export type HomeCourse = CourseSummary & { term?: string }
export type HomeSection = { title: string; courses: HomeCourse[] }

/**
 * Pinned courses first, then finals in the next 7 days (soonest first), then every other course
 * by term. A course appears once, in the first group that takes it.
 */
export function groupCourses(
  courses: HomeCourse[],
  pins: string[],
  now: Date,
  finals: Finals = FINALS,
): HomeSection[] {
  const left = new Map(courses.map((c) => [c.code, c]))
  const take = (codes: string[]) =>
    codes.flatMap((code) => {
      const c = left.get(code)
      if (!c) return []
      left.delete(code)
      return [c]
    })
  const out: HomeSection[] = []
  const pinned = take(pins)
  if (pinned.length) out.push({ title: 'Pinned', courses: pinned })
  const soon = [...left.values()]
    .map((c) => ({ code: c.code, d: daysToFinal(c.code, now, finals) }))
    .filter((x): x is { code: string; d: number } => x.d !== null && x.d >= 0 && x.d <= 7)
    .sort((a, b) => a.d - b.d)
    .map((x) => x.code)
  const week = take(soon)
  if (week.length) out.push({ title: 'Exams this week', courses: week })
  const byTerm = new Map<string, HomeCourse[]>()
  for (const c of left.values()) {
    const t = c.term ?? 'Other'
    byTerm.set(t, [...(byTerm.get(t) ?? []), c])
  }
  for (const t of [...byTerm.keys()].sort((a, b) => termKey(a) - termKey(b))) {
    out.push({ title: t, courses: byTerm.get(t) ?? [] })
  }
  return out
}

/** What Home shows of a course's review progress: share of practice items seen, and how many are due. */
export type Mastery = { practiced: number; due: number }

export function masteryOf(
  states: ReadonlyMap<string, { due: number }>,
  practiceCount: number,
  now: number,
): Mastery | null {
  if (!states.size || !practiceCount) return null
  let due = 0
  for (const s of states.values()) if (s.due <= now) due++
  return { practiced: Math.min(100, Math.round((states.size / practiceCount) * 100)), due }
}

/** "62% practiced · 5 due". */
export const masteryLabel = (m: Mastery) =>
  `${m.practiced}% practiced${m.due ? ` · ${m.due} due` : ''}`
