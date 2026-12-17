/**
 * Course pack contract shared by the pack build and server (rev-backend) and apps/rev (reader).
 *
 * Pack store layout (the server's `data/packs`, served at `/packs/<key>`):
 *   index.json                       CourseIndex
 *   <CODE>/manifest.json             Manifest
 *   <CODE>/docs/<section>.html       prerendered doc sections
 *   <CODE>/cards.json                Deck (memorization, Anki-style)
 *   <CODE>/practice.json             Deck (application)
 *   <CODE>/diagrams.json             Deck of `diagram` items (prompt only; public)
 *   <CODE>/exams/<id>.json           Exam
 *   <CODE>/banks/<id>.json           Bank (question bank; the shell draws seeded mock exams from it)
 *   <CODE>/search.json               SearchEntry[]
 *   <CODE>/agent/rubrics.json        DiagramRubric[] (never served to the apps; the server grades with it)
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
   * IDs are permanent: never delete, rename or reuse one (the pack build's ledger enforces it).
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
  /** Show options in authored order (A, B, C, D), e.g. when the explanation names options by letter. */
  fixedOrder: v.optional(v.boolean()),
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
  /** Prerendered HTML worked solution, shown after an attempt (hand-worked problems). */
  solution: v.optional(v.string()),
})

/**
 * Exam-style grid (Section B): rows of things, columns of statements; mark every statement true of each row.
 * Each row scores one point per column whose mark matches the key, and zero if every box or no box is ticked.
 */
export const GridItem = v.object({
  ...Base,
  type: v.literal('grid'),
  /** Heading over the row labels. */
  rowHead: v.string(),
  cols: v.pipe(v.array(v.object({ h: v.string(), s: v.optional(v.string()) })), v.minLength(2)),
  /** `t`: indices of the columns that are true for the row. */
  rows: v.pipe(
    v.array(
      v.object({ r: v.string(), t: v.array(v.pipe(v.number(), v.integer(), v.minValue(0))) }),
    ),
    v.minLength(1),
  ),
})

/** How a typed answer is compared: bits (spaces ignored), list (ordered tokens), set (unordered), text, ip (spaces and case ignored). */
export const AnswerNorm = v.picklist(['bits', 'list', 'set', 'text', 'ip'])

/** A table cell: `g` is given (printed), otherwise `a` is the expected entry. */
export const ProblemCell = v.object({
  g: v.optional(v.string()),
  a: v.optional(v.string()),
  accept: v.optional(v.array(v.string())),
  norm: v.optional(AnswerNorm),
  tol: v.optional(v.number()),
})

const PartBase = {
  /** Part letter (a, b, …). */
  l: v.string(),
  marks: v.pipe(v.number(), v.minValue(0)),
  /** Prerendered HTML question. */
  ask: v.string(),
}

export const ProblemPart = v.variant('kind', [
  v.object({
    ...PartBase,
    kind: v.literal('text'),
    accept: v.pipe(v.array(v.string()), v.minLength(1)),
    norm: v.optional(AnswerNorm),
    /** Placeholder. */
    ph: v.optional(v.string()),
  }),
  v.object({
    ...PartBase,
    kind: v.literal('num'),
    v: v.number(),
    /** Unit shown after the box. */
    u: v.optional(v.string()),
    tol: v.optional(v.number()),
  }),
  v.object({
    ...PartBase,
    kind: v.literal('choice'),
    o: v.pipe(v.array(v.string()), v.minLength(2)),
    a: v.pipe(v.number(), v.integer(), v.minValue(0)),
  }),
  v.object({
    ...PartBase,
    kind: v.literal('table'),
    head: v.array(v.string()),
    rows: v.array(v.array(ProblemCell)),
  }),
])

/**
 * Hand-worked problem (Section D) answered part by part in boxes and tables, checked automatically.
 * `prompt` is the problem's introduction.
 */
export const ProblemItem = v.object({
  ...Base,
  type: v.literal('problem'),
  title: v.string(),
  /** Marks for the whole problem (sum of the parts). */
  marks: v.pipe(v.number(), v.minValue(0)),
  /** Given data, one HTML line each. */
  given: v.optional(v.array(v.string())),
  /** Prerendered SVG figure and its text alternative. */
  figure: v.optional(v.string()),
  figureAlt: v.optional(v.string()),
  parts: v.pipe(v.array(ProblemPart), v.minLength(1)),
  /** Worked solution steps per part letter (HTML). */
  work: v.optional(v.record(v.string(), v.array(v.string()))),
})

export const Item = v.variant('type', [
  McqItem,
  ShortItem,
  OrderItem,
  ClozeItem,
  DiagramItem,
  GridItem,
  ProblemItem,
])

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
  /** Prerendered HTML shown on the intro screen (exam rules). */
  intro: v.optional(v.string()),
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
export type GridItem = v.InferOutput<typeof GridItem>
export type ProblemItem = v.InferOutput<typeof ProblemItem>
export type ProblemPart = v.InferOutput<typeof ProblemPart>
export type ProblemCell = v.InferOutput<typeof ProblemCell>
export type AnswerNorm = v.InferOutput<typeof AnswerNorm>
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
