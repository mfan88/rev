/** Immutable edits to one course, for the course page. Pure, so they are unit-tested. */
import type { Category, Course, Item, Score } from '@review/grades'

const mapCat = (c: Course, catId: string, fn: (cat: Category) => Category): Course => ({
  ...c,
  categories: c.categories.map((cat) => (cat.id === catId ? fn(cat) : cat)),
})

const mapItem = (c: Course, catId: string, itemId: string, fn: (i: Item) => Item): Course =>
  mapCat(c, catId, (cat) => ({
    ...cat,
    items: cat.items.map((i) => (i.id === itemId ? fn(i) : i)),
  }))

/** Reads a number typed by a person: "18", "18.5", "18,5". Empty or junk is null. */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/** A score from "earned" and "out of" fields; null when either is empty or the total is 0. */
export function scoreFrom(earned: string, total: string): Score | null {
  const e = parseNumber(earned)
  const t = parseNumber(total)
  if (e === null || t === null || t <= 0) return null
  return { earned: e, total: t }
}

export const setScore = (c: Course, catId: string, itemId: string, score: Score | null) =>
  mapItem(c, catId, itemId, (i) => ({ ...i, score, ...(score ? { missed: undefined } : {}) }))

export const renameItem = (c: Course, catId: string, itemId: string, name: string) =>
  mapItem(c, catId, itemId, (i) => ({ ...i, name: name.trim() || i.name }))

export const setMissed = (c: Course, catId: string, itemId: string, missed: boolean) =>
  mapItem(c, catId, itemId, (i) => ({
    ...i,
    missed: missed || undefined,
    ...(missed ? { score: null } : {}),
  }))

/** Item ids the server accepts are free-form, but keep them in the calculator's style. */
const newItemId = (catId: string, now: number) =>
  `${catId}-${now.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`

export function addItem(
  c: Course,
  catId: string,
  now = Date.now(),
): { course: Course; id: string } {
  const id = newItemId(catId, now)
  const cat = c.categories.find((k) => k.id === catId)
  const n = (cat?.items.length ?? 0) + 1
  const base = cat?.name.replace(/s$/, '') ?? 'Item'
  return {
    id,
    course: mapCat(c, catId, (k) => ({
      ...k,
      items: [...k.items, { id, name: `${base} ${n}`, score: null }],
    })),
  }
}

export const removeItem = (c: Course, catId: string, itemId: string) =>
  mapCat(c, catId, (k) => ({ ...k, items: k.items.filter((i) => i.id !== itemId) }))

/** Sets or clears the registrar's final grade. Accepts 0–100. */
export function setFinal(c: Course, text: string): Course | 'invalid' {
  if (text.trim() === '') return { ...c, finalOverride: null }
  const n = parseNumber(text.replace('%', ''))
  if (n === null || n > 100) return 'invalid'
  return { ...c, finalOverride: n }
}

/** Sets the course's target grade. Accepts 0–100. */
export function setTarget(c: Course, text: string): Course | 'invalid' {
  const n = parseNumber(text.replace('%', ''))
  if (n === null || n > 100) return 'invalid'
  return { ...c, target: n }
}

export type ExamInput = { date: string; time: string; room: string; done?: boolean }

/** "9:00" → "09:00", "14:5" is refused; null when the text is not a 24-hour time. */
function normTime(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return `${String(h).padStart(2, '0')}:${m[2]}`
}

/** True for a real calendar date written YYYY-MM-DD. */
function isDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const [y, m, d] = text.split('-').map(Number) as [number, number, number]
  const t = new Date(y, m - 1, d)
  return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d
}

/**
 * Sets the final exam from the form. An empty date clears it (`exam: null`, which also hides any
 * built-in date for the course). Time and room are optional.
 */
export function setExam(c: Course, input: ExamInput): Course | 'invalid-date' | 'invalid-time' {
  const date = input.date.trim()
  if (date === '') return { ...c, exam: null }
  if (!isDate(date)) return 'invalid-date'
  const exam: NonNullable<Course['exam']> = { date }
  if (input.time.trim() !== '') {
    const time = normTime(input.time)
    if (!time) return 'invalid-time'
    exam.time = time
  }
  const room = input.room.trim()
  if (room) exam.room = room.slice(0, 120)
  if (input.done) exam.done = true
  return { ...c, exam }
}
