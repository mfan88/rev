import type { Category, Course, Item, PassRule } from './types.ts'

export const pct = (item: Item): number | null =>
  item.score && item.score.total > 0 ? (item.score.earned / item.score.total) * 100 : null

const isGraded = (item: Item) => pct(item) !== null

/** Listed items plus empty placeholders up to the category's expected count. */
export function itemsOf(c: Category): Item[] {
  const missing = Math.max((c.expectedCount ?? 0) - c.items.length, 0)
  const extra: Item[] = Array.from({ length: missing }, (_, k) => ({
    id: `${c.id}-pending-${k}`,
    name: 'Pending',
    score: null,
  }))
  return [...c.items, ...extra]
}

/** Items that can still count: everything not marked missed. */
export function activeItems(c: Category): Item[] {
  return itemsOf(c).filter((i) => !i.missed)
}

/** How many items count toward the category (e.g. 4 for "best 4 of 5"). */
export function countingSlots(c: Category): number {
  return Math.max(itemsOf(c).length - (c.dropLowest ?? 0), 1)
}

/** True when the category still has ungraded work, or no items yet. */
export function hasRemaining(c: Category): boolean {
  const all = itemsOf(c)
  const items = activeItems(c)
  if (all.length === 0) return true
  return items.some((i) => !isGraded(i))
}

/**
 * Effective course weight of every category after any reweighting.
 * `scores` (category averages) decides "shift if higher" rules; without it they stay off.
 */
export function effectiveWeights(
  course: Course,
  scores?: Record<string, number | null>,
): Record<string, number> {
  const w: Record<string, number> = {}
  for (const c of course.categories)
    w[c.id] = (w[c.id] ?? 0) + (c.reweighted && c.reweightTo ? 0 : c.weight)
  for (const c of course.categories) {
    if (c.reweighted && c.reweightTo && w[c.reweightTo] !== undefined) w[c.reweightTo]! += c.weight
  }
  for (const c of course.categories) {
    if (!c.missedTo || w[c.missedTo] === undefined || w[c.id] === 0) continue
    const slots = countingSlots(c)
    const short = Math.max(slots - activeItems(c).length, 0)
    if (short === 0) continue
    const moved = (w[c.id]! * Math.min(short, slots)) / slots
    w[c.id]! -= moved
    w[c.missedTo]! += moved
  }
  if (scores) {
    for (const c of course.categories) {
      const sh = c.shiftIfHigher
      if (!sh || w[sh.to] === undefined || w[c.id] === 0) continue
      const mine = scores[c.id]
      const theirs = scores[sh.to]
      if (
        mine === null ||
        mine === undefined ||
        theirs === null ||
        theirs === undefined ||
        theirs <= mine
      )
        continue
      const moved = w[c.id]! * Math.max(0, Math.min(sh.share, 1))
      w[c.id]! -= moved
      w[sh.to]! += moved
    }
  }
  return w
}

/** Category scores with every ungraded item at `fill`. */
export function scoresWithFill(course: Course, fill: number): Record<string, number | null> {
  const out: Record<string, number | null> = {}
  for (const c of course.categories) out[c.id] = categoryScoreWithFill(c, fill)
  return out
}

/** True when a "shift if higher" rule is in effect for these category scores. */
export function shiftedCategories(course: Course, scores: Record<string, number | null>): string[] {
  const base = effectiveWeights(course)
  const w = effectiveWeights(course, scores)
  return course.categories.filter((c) => c.shiftIfHigher && w[c.id]! < base[c.id]!).map((c) => c.id)
}

const usesCustomWeights = (c: Category) => c.items.some((i) => i.weight !== undefined)
const itemWeight = (i: Item) => i.weight ?? 1

/**
 * Category score in percent when every ungraded item gets `fill` percent.
 * Returns null when the category has no items at all.
 */
export function categoryScoreWithFill(c: Category, fill: number): number | null {
  const items = activeItems(c)
  if (items.length === 0) return null
  const entries = items.map((i) => ({ p: pct(i) ?? fill, w: itemWeight(i) }))
  const keep = Math.min(countingSlots(c), entries.length)
  const kept = [...entries].sort((a, b) => a.p - b.p).slice(entries.length - keep)
  const tw = kept.reduce((s, e) => s + e.w, 0)
  return tw === 0 ? null : kept.reduce((s, e) => s + e.p * e.w, 0) / tw
}

export type CategoryStatus = {
  id: string
  /** Average of graded work after drops, or null if nothing is graded. */
  average: number | null
  /** Share of the category that is graded, 0 to 1. */
  done: number
  /** IDs of graded items not counting because of drop-lowest. */
  dropped: string[]
  weight: number
}

export function categoryStatus(c: Category, weight: number): CategoryStatus {
  const items = activeItems(c)
  const graded = items.filter(isGraded)
  if (graded.length === 0) return { id: c.id, average: null, done: 0, dropped: [], weight }
  const keepTotal = Math.max(Math.min(countingSlots(c), items.length), 1)
  const dropNow = Math.max(graded.length - keepTotal, 0)
  const sorted = [...graded].sort((a, b) => (pct(a) as number) - (pct(b) as number))
  const dropped = sorted.slice(0, dropNow).map((i) => i.id)
  const kept = sorted.slice(dropNow)
  const custom = usesCustomWeights(c)
  const tw = kept.reduce((s, i) => s + itemWeight(i), 0)
  const average = kept.reduce((s, i) => s + (pct(i) as number) * itemWeight(i), 0) / tw
  let done: number
  if (custom) {
    const all = items.reduce((s, i) => s + itemWeight(i), 0)
    done = all === 0 ? 0 : graded.reduce((s, i) => s + itemWeight(i), 0) / all
  } else {
    done = Math.min(kept.length / keepTotal, 1)
  }
  return { id: c.id, average, done, dropped, weight }
}

export type RuleStatus = PassRule & { state: 'met' | 'failed' | 'pending'; value: number | null }

export type CourseSummary = {
  /** Weighted average of graded work only. */
  current: number | null
  /** Share of the course weight that is graded, 0 to 100. */
  gradedWeight: number
  /** Grade if every remaining item scores 0. */
  lockedIn: number
  /** Grade if every remaining item scores 100. */
  maxPossible: number
  /** Grade with remaining items at your current pace. */
  projected: number | null
  categories: Record<string, CategoryStatus>
  rules: RuleStatus[]
  bonus: number
  weightTotal: number
  /** Effective weights for the grades entered so far. */
  weights: Record<string, number>
  /** Categories whose weight has shifted away under a "shift if higher" rule. */
  shifted: string[]
}

const clamp100 = (x: number) => Math.min(x, 100)

/** Raw course grade (before caps and bonus) with every ungraded item at `fill`. */
function rawWithFill(course: Course, fill: number): number {
  const w = effectiveWeights(course, scoresWithFill(course, fill))
  let total = 0
  for (const c of course.categories) {
    const cw = w[c.id] ?? 0
    if (cw === 0) continue
    const s = categoryScoreWithFill(c, fill)
    total += (cw * (s ?? fill)) / 100
  }
  return total
}

/** Applies pass-rule caps and the bonus to a raw grade, given category scores. */
function finalize(
  course: Course,
  raw: number,
  catScores: Record<string, number | null>,
  assumeRulesMet: boolean,
) {
  // The bonus is added first; a failed pass rule still caps the result (outline: "cannot exceed 48%").
  let g = clamp100(raw + (course.bonus?.value ?? 0))
  for (const r of course.rules) {
    const v = catScores[r.categoryId]
    if (v !== null && v !== undefined && v < r.min && !assumeRulesMet) g = Math.min(g, r.capAt)
  }
  return g
}

export function summarize(course: Course): CourseSummary {
  const base = effectiveWeights(course)
  const averages: Record<string, number | null> = {}
  for (const c of course.categories) averages[c.id] = categoryStatus(c, 0).average
  const w = effectiveWeights(course, averages)
  const categories: Record<string, CategoryStatus> = {}
  let gradedWeight = 0
  let gradedPoints = 0
  for (const c of course.categories) {
    const st = categoryStatus(c, w[c.id] ?? base[c.id] ?? 0)
    categories[c.id] = st
    if (st.average !== null && st.weight > 0) {
      gradedWeight += st.weight * st.done
      gradedPoints += st.weight * st.done * st.average
    }
  }
  const current = gradedWeight > 0 ? gradedPoints / gradedWeight : null

  const rules: RuleStatus[] = course.rules.map((r) => {
    const st = categories[r.categoryId]
    if (!st || st.average === null) return { ...r, state: 'pending', value: null }
    if (st.done >= 0.999)
      return { ...r, state: st.average >= r.min ? 'met' : 'failed', value: st.average }
    // Partly graded: can it still be met?
    const cat = course.categories.find((c) => c.id === r.categoryId)!
    const best = categoryScoreWithFill(cat, 100) ?? 100
    return { ...r, state: best < r.min ? 'failed' : 'pending', value: st.average }
  })
  const anyFailed = rules.some((r) => r.state === 'failed')
  const bonus = course.bonus?.value ?? 0

  const lockedRaw = rawWithFill(course, 0)
  const maxRaw = rawWithFill(course, 100)
  const cap = (g: number) =>
    anyFailed
      ? Math.min(g, Math.min(...rules.filter((r) => r.state === 'failed').map((r) => r.capAt)))
      : g
  // Locked in: a zero on pending rule categories would fail them, but "locked in" is about points banked.
  const lockedIn = cap(clamp100(lockedRaw + bonus))
  const maxPossible = cap(clamp100(maxRaw + bonus))
  const projected = current === null ? null : gradeIfRemaining(course, current)
  const weightTotal = course.categories.reduce((s, c) => s + c.weight, 0)
  return {
    current,
    gradedWeight,
    lockedIn,
    maxPossible,
    projected,
    categories,
    rules,
    bonus,
    weightTotal,
    weights: w,
    shifted: shiftedCategories(course, averages),
  }
}

/** Course grade, caps and bonus included, if every ungraded item scores `fill`. */
export function gradeIfRemaining(course: Course, fill: number): number {
  const w = effectiveWeights(course)
  const raw = rawWithFill(course, fill)
  const scores: Record<string, number | null> = {}
  for (const c of course.categories)
    scores[c.id] = (w[c.id] ?? 0) > 0 ? (categoryScoreWithFill(c, fill) ?? fill) : null
  return finalize(course, raw, scores, false)
}

export type Needed =
  | { kind: 'done'; grade: number }
  | { kind: 'reached'; need: number; ruleFloor: number | null }
  | { kind: 'need'; need: number; ruleFloor: number | null }
  | { kind: 'unreachable'; best: number }

/** Score needed on every remaining item to finish at `target`. */
export function neededFor(course: Course, target: number): Needed {
  const w = effectiveWeights(course)
  const remaining = course.categories.some((c) => hasRemaining(c) && (w[c.id] ?? 0) > 0)
  if (!remaining) return { kind: 'done', grade: gradeIfRemaining(course, 0) }
  // Rule minimums on categories that still have work left.
  let ruleFloor: number | null = null
  for (const r of course.rules) {
    const cat = course.categories.find((c) => c.id === r.categoryId)
    if (!cat || !hasRemaining(cat) || (w[cat.id] ?? 0) === 0) continue
    let lo = 0,
      hi = 100
    if ((categoryScoreWithFill(cat, 100) ?? 100) < r.min) continue // already failed
    for (let k = 0; k < 40; k++) {
      const mid = (lo + hi) / 2
      if ((categoryScoreWithFill(cat, mid) ?? mid) >= r.min) hi = mid
      else lo = mid
    }
    ruleFloor = Math.max(ruleFloor ?? 0, hi)
  }
  const at = (f: number) => gradeIfRemaining(course, f)
  if (at(100) < target - 1e-9) return { kind: 'unreachable', best: at(100) }
  if (at(0) >= target) return { kind: 'reached', need: Math.max(0, ruleFloor ?? 0), ruleFloor }
  let lo = 0,
    hi = 100
  for (let k = 0; k < 50; k++) {
    const mid = (lo + hi) / 2
    if (at(mid) >= target) hi = mid
    else lo = mid
  }
  return { kind: 'need', need: Math.max(hi, ruleFloor ?? 0), ruleFloor }
}

export type DisplayGrade = { value: number | null; source: 'override' | 'calculated' }

/** The grade a course shows: the actual final grade if entered, else the calculated current grade. */
export function displayGrade(course: Course): DisplayGrade {
  const o = course.finalOverride
  if (typeof o === 'number' && Number.isFinite(o)) return { value: o, source: 'override' }
  return { value: summarize(course).current, source: 'calculated' }
}

export type OverallEstimate = { average: number | null; counted: number; overrides: number }

/**
 * Estimated average across courses: each course's actual final grade when entered,
 * otherwise its calculated grade. Courses with neither are left out.
 */
export function overallEstimate(courses: Course[]): OverallEstimate {
  const grades = courses.map(displayGrade).filter((g) => g.value !== null)
  const sum = grades.reduce((a, g) => a + (g.value as number), 0)
  return {
    average: grades.length ? sum / grades.length : null,
    counted: grades.length,
    overrides: grades.filter((g) => g.source === 'override').length,
  }
}

/** Plain average across courses, using actual final grades where entered. */
export function overallAverage(courses: Course[]): number | null {
  return overallEstimate(courses).average
}

export const fmt = (x: number | null | undefined, digits = 1) =>
  x === null || x === undefined || Number.isNaN(x) ? '—' : `${x.toFixed(digits)}%`

/** The semester page a course belongs to: its `semester`, else the first part of its term. */
export function semesterOf(course: Course): string {
  if (course.semester?.trim()) return course.semester.trim()
  const first = (course.term || '').split('/')[0]!.trim()
  const year = (course.term || '').match(/\d{4}/)?.[0]
  if (!first) return 'Other'
  return /\d{4}/.test(first) ? first : year ? `${first} ${year}` : first
}

const SEASON: Record<string, number> = { winter: 0, spring: 1, summer: 1, fall: 2, autumn: 2 }

/** Sort key for a semester name like "Fall 2026"; unknown names go last. */
function semesterKey(name: string): number {
  const m = name.toLowerCase().match(/(winter|spring|summer|fall|autumn)\s*(\d{4})/)
  return m ? Number(m[2]) * 3 + SEASON[m[1]!]! : Number.MAX_SAFE_INTEGER
}

export type SemesterPage = { semester: string; courses: Course[] }

/** Courses grouped into one page per semester, oldest first. */
export function semesterPages(courses: Course[]): SemesterPage[] {
  const map = new Map<string, Course[]>()
  for (const c of courses) {
    const s = semesterOf(c)
    if (!map.has(s)) map.set(s, [])
    map.get(s)!.push(c)
  }
  return [...map.entries()]
    .sort((a, b) => semesterKey(a[0]) - semesterKey(b[0]) || a[0].localeCompare(b[0]))
    .map(([semester, cs]) => ({ semester, courses: cs }))
}
