export type Score = { earned: number; total: number }

export type Item = {
  id: string
  name: string
  /** Relative weight inside its category. Leave undefined for equal weighting. */
  weight?: number
  score?: Score | null
  /** Not submitted / missed. It doesn't count, and its weight may move under the category's `missedTo`. */
  missed?: boolean
}

export type Category = {
  id: string
  name: string
  /** Percent of the course grade, e.g. 40 for 40%. */
  weight: number
  items: Item[]
  /** Number of lowest items that do not count, e.g. 2 for "best 8 of 10". */
  dropLowest?: number
  /** Total number of items expected, when more are coming than are listed. */
  expectedCount?: number
  /** Lets this category's weight be moved onto another category, e.g. a missed midterm. */
  reweightTo?: string
  /** True when the weight has been moved to `reweightTo`. */
  reweighted?: boolean
  /**
   * Moves part of this category's weight onto another category when that one scores higher,
   * e.g. SE 3316: if the final beats the midterm, the midterm's weight goes to the final.
   * `share` is the fraction of this category's weight that moves (1 = all of it).
   */
  shiftIfHigher?: { to: string; share: number }
  /**
   * Where the weight of missed items goes when fewer items are left than count, e.g. PHYS 2300:
   * best 4 of 5 assignments, and each one short of 4 moves 7.5% to the final.
   */
  missedTo?: string
  note?: string
}

export type PassRule = {
  id: string
  categoryId: string
  /** Minimum category average in percent. */
  min: number
  /** Course grade cap applied when the rule fails. */
  capAt: number
  label: string
}

export type Course = {
  id: string
  code: string
  name: string
  term: string
  /** Which semester page the course appears on, e.g. "Fall 2026". Derived from `term` when missing. */
  semester?: string
  color: string
  categories: Category[]
  rules: PassRule[]
  /** Points added to the final grade after everything else, capped at 100. */
  bonus?: { label: string; max: number; value: number; note?: string }
  target: number
  /** Actual final course grade from the registrar, which replaces the calculated grade when set. */
  finalOverride?: number | null
  outlineNotes?: string[]
  /** The final exam, when scheduled; `null` once cleared, so a built-in default is not shown. */
  exam?: Exam | null
}

export type Exam = {
  /** Local date, YYYY-MM-DD. */
  date: string
  /** Local start time, HH:MM (24 h). */
  time?: string
  /** Building and room. */
  room?: string
  /** Written already (hides it from countdowns even on the day). */
  done?: boolean
}
