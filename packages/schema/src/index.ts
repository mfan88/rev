/**
 * Course pack contract shared by content/ (builder), apps/web (reader) and apps/agent.
 *
 * Bucket layout (R2 `review-packs`):
 *   index.json                       CourseIndex
 *   <CODE>/manifest.json             Manifest
 *   <CODE>/docs/<section>.html       prerendered doc sections
 *   <CODE>/cards.json                Deck (memorization, Anki-style)
 *   <CODE>/practice.json             Deck (application)
 *   <CODE>/diagrams.json             Deck of `diagram` items (prompt only; public)
 *   <CODE>/exams/<id>.json           Exam
 *   <CODE>/banks/<id>.json           Bank (question bank; the shell draws seeded mock exams from it)
 *   <CODE>/search.json               SearchEntry[]
 *   <CODE>/agent/rubrics.json        DiagramRubric[] (blocked from public access, agent reads via S3)
 */
import * as v from 'valibot'

export const SCHEMA_VERSION = 1

const Id = v.pipe(v.string(), v.regex(/^[a-z0-9][a-z0-9-]*$/))
const Code = v.pipe(v.string(), v.regex(/^[A-Z]{2,4}[0-9]{3,4}$/))

export const Difficulty = v.picklist(['easy', 'medium', 'hard'])
const Num0 = v.pipe(v.number(), v.minValue(0))

const Base = {
  id: Id,
  /** Prerendered HTML (may contain KaTeX/Shiki markup). */
  prompt: v.string(),
  explanation: v.optional(v.string()),
  /** Doc section id this item is about, for "View in docs". */
  docRef: v.optional(v.string()),
  tags: v.optional(v.array(v.string())),
  /**
   * Retired items stay in the pack so progress keyed by `id` is never orphaned; the shell hides them.
   * IDs are permanent: never delete, rename or reuse one (see content/ ledger).
   */
  retired: v.optional(v.boolean()),
  /** Used by bank mixes to weight mock draws. */
  difficulty: v.optional(Difficulty),
}

export const McqItem = v.object({
  ...Base,
  type: v.literal('mcq'),
  options: v.pipe(v.array(v.string()), v.minLength(2)),
  /** Indices into options; more than one = multi-select. */
  answer: v.pipe(v.array(v.number()), v.minLength(1)),
})

export const ShortItem = v.object({
  ...Base,
  type: v.literal('short'),
  accept: v.pipe(v.array(v.string()), v.minLength(1)),
  match: v.picklist(['exact', 'ci', 'regex']),
  /** Allow "Ask Claude to grade" when no accepted answer matches. */
  aiFallback: v.optional(v.boolean()),
})

export const OrderItem = v.object({
  ...Base,
  type: v.literal('order'),
  /** Blocks in the correct order; the UI shuffles. */
  blocks: v.pipe(v.array(v.string()), v.minLength(2)),
  distractors: v.optional(v.array(v.string())),
})

export const ClozeItem = v.object({
  ...Base,
  type: v.literal('cloze'),
  /** Text with blanks written as {{0}}, {{1}}, ... */
  text: v.string(),
  blanks: v.pipe(v.array(v.string()), v.minLength(1)),
  /** Word bank (answers + distractors). */
  bank: v.array(v.string()),
})

export const DiagramItem = v.object({
  ...Base,
  type: v.literal('diagram'),
  /** What kind of drawing, for the grader prompt (e.g. "DFA", "ER diagram", "UML sequence"). */
  kind: v.string(),
})

export const Item = v.variant('type', [McqItem, ShortItem, OrderItem, ClozeItem, DiagramItem])

export const Deck = v.object({
  version: v.literal(SCHEMA_VERSION),
  items: v.array(Item),
})

export type DocSection = {
  id: string
  title: string
  children?: DocSection[]
  /** Hidden from navigation; kept so old docRefs and links still resolve. */
  retired?: boolean
}
export const DocSection: v.GenericSchema<DocSection> = v.object({
  id: Id,
  title: v.string(),
  children: v.optional(v.array(v.lazy(() => DocSection))),
  retired: v.optional(v.boolean()),
})

export const ExamRef = v.object({ id: Id, title: v.string(), durationMin: v.number() })

/** A published question bank for a final exam (`<CODE>/banks/<id>.json`). */
export const BankRef = v.object({ id: Id, title: v.string(), durationMin: v.number() })

/**
 * How a section's items earn points (0..1 per item, then × marks):
 * - `all`: all-or-nothing (default).
 * - `grid`: multi-select mcq; share of options whose selected state matches the key, 0 if all or none picked.
 * - `cells`: order items; share of positions holding the right block.
 */
export const Scoring = v.picklist(['all', 'grid', 'cells'])

export const Manifest = v.object({
  version: v.literal(SCHEMA_VERSION),
  code: Code,
  title: v.string(),
  term: v.string(),
  updated: v.pipe(v.string(), v.isoTimestamp()),
  sections: v.array(DocSection),
  has: v.object({
    cards: v.boolean(),
    practice: v.boolean(),
    diagrams: v.boolean(),
  }),
  exams: v.array(ExamRef),
  banks: v.optional(v.array(BankRef)),
})

export const CourseSummary = v.object({
  code: Code,
  title: v.string(),
  updated: v.pipe(v.string(), v.isoTimestamp()),
  counts: v.object({
    sections: v.number(),
    cards: v.number(),
    practice: v.number(),
    diagrams: v.number(),
    exams: v.number(),
    banks: v.optional(v.number()),
  }),
})

export const CourseIndex = v.object({
  version: v.literal(SCHEMA_VERSION),
  courses: v.array(CourseSummary),
})

const SectionExtras = {
  /** Prerendered HTML shown on the intro screen. */
  description: v.optional(v.string()),
  /** Marks per item (default 1). */
  marks: v.optional(v.pipe(v.number(), v.minValue(0))),
  /** Suggested minutes for the section. */
  minutes: v.optional(v.pipe(v.number(), v.minValue(0))),
  scoring: v.optional(Scoring),
}

export const ExamSection = v.object({ title: v.string(), ...SectionExtras, items: v.array(Item) })

export const Exam = v.object({
  version: v.literal(SCHEMA_VERSION),
  id: Id,
  title: v.string(),
  durationMin: v.number(),
  sections: v.array(ExamSection),
})

export const BankSection = v.object({
  id: Id,
  title: v.string(),
  description: v.optional(v.string()),
  /** Items drawn per mock. */
  draw: v.pipe(v.number(), v.integer(), v.minValue(0)),
  /** Marks per item. */
  marks: v.pipe(v.number(), v.minValue(0)),
  minutes: v.optional(v.pipe(v.number(), v.minValue(0))),
  scoring: v.optional(Scoring),
  items: v.array(Item),
})

/** A named difficulty blend a mock can be drawn with. */
export const Mix = v.object({
  id: Id,
  label: v.string(),
  description: v.optional(v.string()),
  /** Relative weights; missing = 0; at least one > 0. */
  weights: v.object({ easy: v.optional(Num0), medium: v.optional(Num0), hard: v.optional(Num0) }),
})

export const Bank = v.object({
  version: v.literal(SCHEMA_VERSION),
  id: Id,
  title: v.string(),
  durationMin: v.number(),
  /** Prerendered HTML (exam rules). */
  intro: v.optional(v.string()),
  mixes: v.optional(v.array(Mix)),
  sections: v.array(BankSection),
})

export const SearchEntry = v.object({ section: v.string(), heading: v.string(), text: v.string() })

/** Agent-only: hidden marking guide for a diagram item. */
export const DiagramRubric = v.object({
  id: Id,
  /** Steps the method must show, checked one by one. */
  steps: v.array(v.string()),
  /** Text description of a correct reference solution. */
  reference: v.string(),
  commonMistakes: v.optional(v.array(v.string())),
})

/** Result returned by the agent's POST /grade. */
export const GradeResult = v.object({
  verdict: v.picklist(['correct', 'partial', 'incorrect', 'unreadable']),
  score: v.pipe(v.number(), v.minValue(0), v.maxValue(1)),
  steps: v.array(v.object({ step: v.string(), ok: v.boolean(), note: v.string() })),
  mistakes: v.array(v.string()),
  hint: v.string(),
})

/** One answer event; the progress log is an append-only list of these. */
export const ReviewEvent = v.object({
  id: v.string(),
  course: Code,
  item: Id,
  /** 1 = again, 2 = hard, 3 = good, 4 = easy (FSRS grades). */
  grade: v.picklist([1, 2, 3, 4]),
  at: v.number(),
  device: v.string(),
})

export type Difficulty = v.InferOutput<typeof Difficulty>
export type Mix = v.InferOutput<typeof Mix>
export type McqItem = v.InferOutput<typeof McqItem>
export type ShortItem = v.InferOutput<typeof ShortItem>
export type OrderItem = v.InferOutput<typeof OrderItem>
export type ClozeItem = v.InferOutput<typeof ClozeItem>
export type DiagramItem = v.InferOutput<typeof DiagramItem>
export type Item = v.InferOutput<typeof Item>
export type Deck = v.InferOutput<typeof Deck>
export type ExamRef = v.InferOutput<typeof ExamRef>
export type Manifest = v.InferOutput<typeof Manifest>
export type CourseSummary = v.InferOutput<typeof CourseSummary>
export type CourseIndex = v.InferOutput<typeof CourseIndex>
export type Exam = v.InferOutput<typeof Exam>
export type ExamSection = v.InferOutput<typeof ExamSection>
export type Scoring = v.InferOutput<typeof Scoring>
export type BankRef = v.InferOutput<typeof BankRef>
export type BankSection = v.InferOutput<typeof BankSection>
export type Bank = v.InferOutput<typeof Bank>
export type SearchEntry = v.InferOutput<typeof SearchEntry>
export type DiagramRubric = v.InferOutput<typeof DiagramRubric>
export type GradeResult = v.InferOutput<typeof GradeResult>
export type ReviewEvent = v.InferOutput<typeof ReviewEvent>

export { v }
