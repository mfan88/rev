/**
 * Display strings and figures for the Grades screens, derived only from @review/grades. Pure, so
 * the rules for flags, stats and chart bars are unit-tested.
 */
import {
  type Course,
  displayGrade,
  effectiveWeights,
  fmt,
  hasRemaining,
  neededFor,
  overallEstimate,
  summarize,
} from '@review/grades'

/** Rounds up: "need 80.2%" shows as 81 so the advice is never short. */
const ceil = (x: number) => Math.ceil(x - 1e-9)

/** Name of what is left: "the final" when one category remains (Figma), else "what’s left". */
export function remainingPhrase(course: Course): string {
  const w = effectiveWeights(course)
  const left = course.categories.filter((c) => hasRemaining(c) && (w[c.id] ?? 0) > 0)
  if (left.length !== 1) return 'on what’s left'
  return `on the ${left[0]!.name.toLowerCase().replace(/ (exam|test)$/, '')}`
}

/** One-line status for a course row, from `neededFor`. */
export function flagFor(course: Course): string {
  if (displayGrade(course).source === 'override') return 'Final grade entered'
  const t = course.target
  const n = neededFor(course, t)
  switch (n.kind) {
    case 'done':
      return `All graded · ${fmt(n.grade)}`
    case 'reached':
      return n.need > 0 ? `${t} is locked in if you pass` : `${t} is locked in`
    case 'need':
      return `Need ${ceil(n.need)}% ${remainingPhrase(course)} for ${t}`
    case 'unreachable':
      return `${t} is out of reach · best ${fmt(n.best)}`
  }
}

export type Need = {
  tone: 'brand' | 'success' | 'danger'
  title: string
  detail: string
}

/** The "what you need" card on the course page. */
export function needCard(course: Course): Need {
  const t = course.target
  const w = effectiveWeights(course)
  const left = course.categories.filter((c) => hasRemaining(c) && (w[c.id] ?? 0) > 0)
  const n = neededFor(course, t)
  const worth =
    left.length === 1
      ? `The ${left[0]!.name.toLowerCase()} is worth ${Math.round(w[left[0]!.id] ?? 0)}%.`
      : left.length > 1
        ? `${Math.round(left.reduce((s, c) => s + (w[c.id] ?? 0), 0))}% of the grade is left.`
        : ''
  const floor =
    n.kind === 'need' || n.kind === 'reached'
      ? n.ruleFloor !== null
        ? ` ${ceil(n.ruleFloor)}% or more is needed to pass.`
        : ''
      : ''
  if (displayGrade(course).source === 'override')
    return {
      tone: 'success',
      title: `Final grade: ${fmt(course.finalOverride)}`,
      detail: 'Entered from the registrar. It replaces the calculated grade.',
    }
  switch (n.kind) {
    case 'done':
      return {
        tone: 'success',
        title: `All graded: ${fmt(n.grade)}`,
        detail: 'Nothing left to write.',
      }
    case 'reached':
      return {
        tone: 'success',
        title: `${t} is locked in`,
        detail: (worth + floor).trim() || 'Even zeros on what’s left keep you there.',
      }
    case 'need':
      return {
        tone: 'brand',
        title: `${ceil(n.need)}% ${remainingPhrase(course)} gets you to ${t}`,
        detail: (worth + floor).trim(),
      }
    case 'unreachable':
      return {
        tone: 'danger',
        title: `${t} is out of reach`,
        detail: `Full marks on what’s left gives ${fmt(n.best)}.`,
      }
  }
}

export type Stat = {
  key: string
  label: string
  value: string
  icon: 'chart-line-up' | 'books' | 'list-checks' | 'trophy' | 'target' | 'check-circle'
  tone: 'brand' | 'neutral' | 'accent' | 'success'
}

/** The six At a Glance cards (Figma 14:340). */
export function glanceStats(courses: Course[]): Stat[] {
  const est = overallEstimate(courses)
  const shown = courses
    .map((c) => ({ c, g: displayGrade(c) }))
    .filter(
      (x): x is { c: Course; g: { value: number; source: 'override' | 'calculated' } } =>
        x.g.value !== null,
    )
  const graded = courses.length
    ? courses.reduce(
        (s, c) => s + (displayGrade(c).source === 'override' ? 100 : summarize(c).gradedWeight),
        0,
      ) / courses.length
    : null
  const best = shown.reduce<(typeof shown)[number] | null>(
    (b, x) => (b === null || x.g.value > b.g.value ? x : b),
    null,
  )
  const targets = [...new Set(courses.map((c) => c.target))]
  const atTarget = shown.filter((x) => x.g.value >= x.c.target).length
  return [
    {
      key: 'average',
      label: 'Estimated average',
      value: fmt(est.average),
      icon: 'chart-line-up',
      tone: 'brand',
    },
    {
      key: 'counted',
      label: 'Courses counted',
      value: `${est.counted} of ${courses.length}`,
      icon: 'books',
      tone: 'neutral',
    },
    {
      key: 'graded',
      label: 'Graded so far',
      value: graded === null ? '—' : `${Math.round(graded)}%`,
      icon: 'list-checks',
      tone: 'accent',
    },
    {
      key: 'best',
      label: best ? `Best · ${shortCode(best.c.code)}` : 'Best',
      value: best ? fmt(best.g.value) : '—',
      icon: 'trophy',
      tone: 'accent',
    },
    {
      key: 'target',
      label: targets.length === 1 ? `At or above ${targets[0]}%` : 'At or above target',
      value: `${atTarget} of ${shown.length}`,
      icon: 'target',
      tone: 'success',
    },
    {
      key: 'final',
      label: 'Final grades in',
      value: `${est.overrides} of ${courses.length}`,
      icon: 'check-circle',
      tone: 'neutral',
    },
  ]
}

/** "SE 3309A" → "SE 3309": drops the section letter for tight labels. */
export const shortCode = (code: string) => code.replace(/(\d)[A-Z]$/, '$1')

export type ChartMode = 'grade' | 'diff' | 'needed'

export type Bar = {
  id: string
  label: string
  /** Bar value on the chart's axis; null draws no bar. */
  value: number | null
  /** The course's target, for the ghost bar in Grade mode. */
  target: number
  /** Text above the bar. */
  text: string
  tone: 'brand' | 'success' | 'danger' | 'neutral'
}

/** One bar per course for the chart, in the given mode. */
export function chartBars(courses: Course[], mode: ChartMode): Bar[] {
  return courses.map((c) => {
    const g = displayGrade(c).value
    const base = { id: c.id, label: shortCode(c.code), target: c.target }
    if (mode === 'grade')
      return { ...base, value: g, text: g === null ? '—' : g.toFixed(1), tone: 'brand' }
    if (mode === 'diff') {
      if (g === null) return { ...base, value: null, text: '—', tone: 'neutral' }
      const d = g - c.target
      return {
        ...base,
        value: d,
        text: `${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}`,
        tone: d >= 0 ? 'success' : 'danger',
      }
    }
    if (displayGrade(c).source === 'override')
      return { ...base, value: null, text: 'Final', tone: 'neutral' }
    const n = neededFor(c, c.target)
    switch (n.kind) {
      case 'done':
        return { ...base, value: null, text: 'Done', tone: 'neutral' }
      case 'reached':
        return { ...base, value: n.need, text: `${ceil(n.need)}`, tone: 'success' }
      case 'need':
        return { ...base, value: n.need, text: `${ceil(n.need)}`, tone: 'brand' }
      case 'unreachable':
        return { ...base, value: 100, text: 'Out', tone: 'danger' }
    }
  })
}

/** Axis range for the bars: 50 to 100 when everything fits, else down to the next 10 (Figma: 50–100). */
export function axisFor(
  bars: Bar[],
  mode: ChartMode,
): { min: number; max: number; ticks: number[] } {
  if (mode === 'diff') {
    const m = Math.max(10, ...bars.map((b) => Math.ceil(Math.abs(b.value ?? 0) / 5) * 5))
    const step = m <= 10 ? 5 : m <= 20 ? 10 : 20
    const top = Math.ceil(m / step) * step
    const ticks: number[] = []
    for (let v = top; v >= -top; v -= step) ticks.push(v)
    return { min: -top, max: top, ticks }
  }
  const lows = bars.flatMap((b) => [b.value ?? 100, mode === 'grade' ? b.target : 100])
  const low = Math.min(...lows, 100)
  const min = low >= 55 ? 50 : Math.max(0, Math.floor((low - 5) / 10) * 10)
  const ticks: number[] = []
  const step = 100 - min > 50 ? 20 : 10
  for (let v = 100; v > min; v -= step) ticks.push(v)
  return { min, max: 100, ticks }
}

/** Heading status for a list of courses: "All on track" or how many are behind. */
export function trackStatus(courses: Course[]): { text: string; ok: boolean } {
  const behind = courses.filter((c) => {
    if (displayGrade(c).source === 'override') return (c.finalOverride ?? 0) < c.target
    const n = neededFor(c, c.target)
    return n.kind === 'unreachable' || (n.kind === 'done' && n.grade < c.target)
  }).length
  if (courses.length === 0) return { text: '', ok: true }
  return behind === 0
    ? { text: 'All on track', ok: true }
    : { text: `${behind} below target`, ok: false }
}
