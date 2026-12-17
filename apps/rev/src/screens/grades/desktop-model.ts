/**
 * Display strings for the desktop Grades page (Review Web 05 · Grades, 20:1879), derived only from
 * @review/grades. Pure, so the card status rules are unit-tested.
 */
import {
  type Course,
  displayGrade,
  fmt,
  neededFor,
  overallEstimate,
  type SemesterPage,
  summarize,
} from '@review/grades'
import { remainingPhrase } from './model'

/** Rounds up: "need 80.2%" shows as 81 so the advice is never short. */
const ceil = (x: number) => Math.ceil(x - 1e-9)

/** A needed score at or above this is shown as a risk (red), not a nudge (amber). */
export const HARD_NEED = 90

export type CardStatus = {
  tone: 'success' | 'accent' | 'danger' | 'neutral'
  icon: 'check-circle' | 'target' | 'warning'
  text: string
}

/** The status strip at the bottom of a grade card. */
export function cardStatus(course: Course): CardStatus {
  const t = course.target
  if (displayGrade(course).source === 'override')
    return {
      tone: 'success',
      icon: 'check-circle',
      text: 'Course complete · counts toward your average',
    }
  const failed = summarize(course).rules.filter((r) => r.state === 'failed')
  if (failed.length > 0)
    return {
      tone: 'danger',
      icon: 'warning',
      text: `Pass rule failed: ${failed[0]!.label}`,
    }
  const n = neededFor(course, t)
  switch (n.kind) {
    case 'done': {
      const ok = n.grade >= t
      return {
        tone: ok ? 'success' : 'danger',
        icon: ok ? 'check-circle' : 'warning',
        text: `All graded · ${fmt(n.grade)}`,
      }
    }
    case 'reached':
      return {
        tone: 'success',
        icon: 'check-circle',
        text:
          n.ruleFloor !== null && n.need > 0
            ? `${t} is locked in · ${ceil(n.need)}%+ to pass`
            : `${t} is locked in`,
      }
    case 'need': {
      const pass =
        n.ruleFloor !== null && n.ruleFloor > 0 ? `, and ${ceil(n.ruleFloor)}%+ to pass` : ''
      return {
        tone: n.need >= HARD_NEED ? 'danger' : 'accent',
        icon: n.need >= HARD_NEED ? 'warning' : 'target',
        text: `Need ${ceil(n.need)}% ${remainingPhrase(course)} for ${t}${pass}`,
      }
    }
    case 'unreachable':
      return {
        tone: 'danger',
        icon: 'warning',
        text: `${t} is out of reach · best ${fmt(n.best)}`,
      }
  }
}

/** True when a course's card shows a red status: it counts as "needs attention". */
export const needsAttention = (course: Course) => cardStatus(course).tone === 'danger'

/** "91%" for a whole registrar grade, "84.7%" otherwise. */
export const gradeText = (x: number | null) =>
  x !== null && Number.isInteger(x) ? fmt(x, 0) : fmt(x)

/** The muted line beside the big grade on a card. */
export function gradeLine(course: Course): string {
  const s = summarize(course)
  if (displayGrade(course).source === 'override')
    return s.current === null
      ? 'Registrar grade'
      : `Registrar grade · was ${fmt(s.current)} calculated`
  if (s.current === null) return `Nothing graded yet · target ${course.target}`
  return `on ${Math.round(s.gradedWeight)}% graded · target ${course.target}`
}

/** "6 of 7 courses counted · 1 needs attention" under the big average. */
export function countedLine(courses: Course[]): string {
  const est = overallEstimate(courses)
  const attention = courses.filter(needsAttention).length
  const base = `${est.counted} of ${courses.length} ${courses.length === 1 ? 'course' : 'courses'} counted`
  return attention === 0
    ? base
    : `${base} · ${attention} ${attention === 1 ? 'needs' : 'need'} attention`
}

/** The explanation beside the big average. */
export function estimateNote(courses: Course[]): string {
  const { overrides } = overallEstimate(courses)
  if (overrides === 0)
    return 'An estimate: it uses the calculated grade on work so far for each course, and your actual final grade once you enter one.'
  return `An estimate: it uses your actual final grade where you’ve entered one (${overrides} ${overrides === 1 ? 'course' : 'courses'}) and the calculated grade on work so far for the rest.`
}

/** One pill per semester under the average: its own estimate, or "No grades yet". */
export function semesterPills(pages: SemesterPage[]): { semester: string; value: string }[] {
  return pages.map((p) => {
    const avg = overallEstimate(p.courses).average
    return { semester: p.semester, value: avg === null ? 'No grades yet' : fmt(avg) }
  })
}

/** The page to open on: the earliest semester with work still left, else the latest. */
export function defaultSemester(pages: SemesterPage[]): string | null {
  const open = pages.find((p) => p.courses.some((c) => displayGrade(c).source !== 'override'))
  return (open ?? pages[pages.length - 1])?.semester ?? null
}
