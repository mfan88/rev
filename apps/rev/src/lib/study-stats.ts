/**
 * Per-course study tallies kept next to the review log in `progress.ts`: answers, right answers
 * and an estimate of time studied, bucketed by local day so "this week" needs no event history.
 * Feeds the desktop course overview's Accuracy and Time studied cards. Pure; tested in
 * study-stats.test.ts.
 *
 * Time studied is estimated from answer times: inside a sitting each answer counts the gap
 * since the previous answer in the same course; the first answer of a sitting (a gap over
 * IDLE_MS) counts FIRST_MS. Nothing records when a screen is open, so this is the honest bound.
 */

export type DayTally = {
  /** Answers given. */
  n: number
  /** Answers graded 2 or more: right in practice, recalled on a flashcard. */
  ok: number
  /** Estimated time studied, ms. */
  ms: number
  /** Time of the latest answer counted. */
  last: number
}

/** course → local day (YYYY-MM-DD) → tally. */
export type Tallies = Record<string, Record<string, DayTally>>

export type TallyEvent = { course: string; grade: number; at: number }

const MINUTE = 60_000
const DAY = 86_400_000
/** A longer gap between answers starts a new sitting. */
export const IDLE_MS = 5 * MINUTE
/** What the first answer of a sitting counts for. */
export const FIRST_MS = 30_000

const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar day of a time. */
export function dayKey(at: number): string {
  const d = new Date(at)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Counts one answer into `t` (mutates). Answers arriving out of order count FIRST_MS. */
export function addAnswer(t: Tallies, e: TallyEvent): void {
  const course = (t[e.course] ??= {})
  const key = dayKey(e.at)
  const day = (course[key] ??= { n: 0, ok: 0, ms: 0, last: 0 })
  const gap = e.at - day.last
  day.n++
  if (e.grade >= 2) day.ok++
  day.ms += day.last && gap >= 0 && gap <= IDLE_MS ? gap : FIRST_MS
  day.last = Math.max(day.last, e.at)
}

/** Tallies of a whole event log, oldest first. */
export function buildTallies(events: TallyEvent[]): Tallies {
  const t: Tallies = {}
  for (const e of [...events].sort((a, b) => a.at - b.at)) addAnswer(t, e)
  return t
}

export type StudySummary = {
  answers: number
  correct: number
  /** Whole percent right, undefined before any answer. */
  accuracy?: number
  ms: number
  /** The last 7 days, today included. */
  week: { answers: number; correct: number; accuracy?: number; ms: number }
  today: number
}

const pct = (ok: number, n: number) => (n ? Math.round((ok / n) * 100) : undefined)

export function summarize(days: Record<string, DayTally> | undefined, now: number): StudySummary {
  const recent = new Set(Array.from({ length: 7 }, (_, i) => dayKey(now - i * DAY)))
  const today = dayKey(now)
  let answers = 0
  let correct = 0
  let ms = 0
  const week = { answers: 0, correct: 0, ms: 0 }
  let todayN = 0
  for (const [k, d] of Object.entries(days ?? {})) {
    answers += d.n
    correct += d.ok
    ms += d.ms
    if (recent.has(k)) {
      week.answers += d.n
      week.correct += d.ok
      week.ms += d.ms
    }
    if (k === today) todayN += d.n
  }
  return {
    answers,
    correct,
    accuracy: pct(correct, answers),
    ms,
    week: { ...week, accuracy: pct(week.correct, week.answers) },
    today: todayN,
  }
}

/** "14h 20m", "35m", "0m". */
export function duration(ms: number): string {
  const m = Math.round(ms / MINUTE)
  const h = Math.floor(m / 60)
  return h ? `${h}h ${m % 60}m` : `${m}m`
}
