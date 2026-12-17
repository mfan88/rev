/**
 * Runtime check of a grade course document, for the server and for imports from the phone.
 * It mirrors `types.ts`; unknown keys are stripped.
 */
import * as v from 'valibot'
import type { Course } from './types.ts'

const Id = v.pipe(v.string(), v.minLength(1), v.maxLength(120))
const Text = v.pipe(v.string(), v.maxLength(500))
const Num = v.pipe(v.number(), v.finite())
const Count = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(1000))

const Exam = v.object({
  date: v.pipe(v.string(), v.regex(/^\d{4}-\d{2}-\d{2}$/)),
  time: v.optional(v.pipe(v.string(), v.regex(/^([01]\d|2[0-3]):[0-5]\d$/))),
  room: v.optional(v.pipe(v.string(), v.maxLength(120))),
  done: v.optional(v.boolean()),
})

const Score = v.object({ earned: Num, total: Num })

const Item = v.object({
  id: Id,
  name: Text,
  weight: v.optional(Num),
  score: v.nullish(Score),
  missed: v.optional(v.boolean()),
})

const Category = v.object({
  id: Id,
  name: Text,
  weight: Num,
  items: v.pipe(v.array(Item), v.maxLength(500)),
  dropLowest: v.optional(Count),
  expectedCount: v.optional(Count),
  reweightTo: v.optional(Id),
  reweighted: v.optional(v.boolean()),
  shiftIfHigher: v.optional(v.object({ to: Id, share: Num })),
  missedTo: v.optional(Id),
  note: v.optional(v.pipe(v.string(), v.maxLength(4000))),
})

const PassRule = v.object({ id: Id, categoryId: Id, min: Num, capAt: Num, label: Text })

export const CourseSchema = v.object({
  id: Id,
  code: Text,
  name: Text,
  term: Text,
  semester: v.optional(Text),
  color: Text,
  categories: v.pipe(v.array(Category), v.maxLength(100)),
  rules: v.pipe(v.array(PassRule), v.maxLength(100)),
  bonus: v.optional(
    v.object({
      label: Text,
      max: Num,
      value: Num,
      note: v.optional(v.pipe(v.string(), v.maxLength(4000))),
    }),
  ),
  target: Num,
  finalOverride: v.nullish(Num),
  outlineNotes: v.optional(
    v.pipe(v.array(v.pipe(v.string(), v.maxLength(4000))), v.maxLength(100)),
  ),
  exam: v.nullish(Exam),
})

/** The parsed course, or undefined when `doc` is not one. */
export function parseCourse(doc: unknown): Course | undefined {
  const r = v.safeParse(CourseSchema, doc)
  return r.success ? (r.output as Course) : undefined
}
