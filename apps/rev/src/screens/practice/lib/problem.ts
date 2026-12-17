import type { AnswerNorm, GridItem, ProblemItem, ProblemPart } from '@review/schema'

/** Answers to a problem, keyed `<part>` (text, num, choice index) or `<part>:<row>:<col>` (table cells). */
export type ProblemAnswers = Record<string, string>
/** Ticks of a grid, keyed `<row>:<col>`. */
export type GridAnswers = Record<string, boolean>

const NUM = /^[-+]?\d+(\.\d+)?$/
const tokens = (s: string) =>
  s
    .toLowerCase()
    .split(/[\s,;]+/)
    .filter(Boolean)

/** Normal form of a typed answer, so equivalent spellings compare equal. */
export function normalise(s: string, how?: AnswerNorm): string {
  if (how === 'bits') return s.replace(/\s+/g, '')
  if (how === 'list') return tokens(s).join(',')
  if (how === 'set') return tokens(s).sort().join(',')
  if (how === 'text') return s.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.]$/, '')
  return s.toLowerCase().replace(/\s+/g, '').replace(/[.]$/, '')
}

/** Does `input` match any accepted answer? Numeric keys compare as numbers within `tol`. */
export function matches(input: string, accept: string[], how?: AnswerNorm, tol?: number): boolean {
  const raw = input.trim()
  if (!raw) return false
  for (const want of accept) {
    if (NUM.test(want.trim()) && how !== 'bits' && how !== 'list' && how !== 'set') {
      const v = Number.parseFloat(raw.replace(/,/g, ''))
      if (Number.isFinite(v) && Math.abs(v - Number.parseFloat(want)) <= (tol || 1e-9)) return true
      continue
    }
    if (normalise(raw, how) === normalise(want, how)) return true
  }
  return false
}

export type CellResult = { key: string; ok: boolean; expected: string }
export type PartResult = { got: number; of: number; cells?: CellResult[] }

/** Marks for one part. A table earns its marks in proportion to the cells right, rounded down. */
export function scorePart(part: ProblemPart, answers: ProblemAnswers): PartResult {
  const val = (k: string) => answers[k] ?? ''
  if (part.kind === 'text') {
    const ok = matches(val(part.l), part.accept, part.norm)
    return { got: ok ? part.marks : 0, of: part.marks }
  }
  if (part.kind === 'num') {
    const ok = matches(val(part.l), [String(part.v)], undefined, part.tol)
    return { got: ok ? part.marks : 0, of: part.marks }
  }
  if (part.kind === 'choice') {
    const ok = val(part.l) !== '' && Number(val(part.l)) === part.a
    return { got: ok ? part.marks : 0, of: part.marks }
  }
  const cells: CellResult[] = []
  part.rows.forEach((row, ri) => {
    row.forEach((c, ci) => {
      if (c.g !== undefined || c.a === undefined) return
      const key = `${part.l}:${ri}:${ci}`
      cells.push({
        key,
        ok: matches(val(key), [c.a, ...(c.accept ?? [])], c.norm, c.tol),
        expected: c.a,
      })
    })
  })
  const right = cells.filter((c) => c.ok).length
  const got =
    cells.length === 0 || right === cells.length
      ? part.marks
      : Math.floor((part.marks * right) / cells.length)
  return { got, of: part.marks, cells }
}

/** Whole-problem marks and the share of them earned (0..1). */
export function scoreProblem(item: ProblemItem, answers: ProblemAnswers) {
  let got = 0
  let of = 0
  const parts = item.parts.map((p) => {
    const r = scorePart(p, answers)
    got += r.got
    of += r.of
    return r
  })
  return { got, of, share: of ? got / of : 0, parts }
}

/** Expected answer of a part as one line (tables give none). */
export function partAnswer(part: ProblemPart): string | undefined {
  if (part.kind === 'text') return part.accept[0]
  if (part.kind === 'num') return `${part.v}${part.u ? ` ${part.u}` : ''}`
  if (part.kind === 'choice') return part.o[part.a]
  return undefined
}

/** True when the answer map holds anything for this part. */
export function partFilled(part: ProblemPart, answers: ProblemAnswers): boolean {
  if (part.kind !== 'table') return (answers[part.l] ?? '').trim() !== ''
  return Object.entries(answers).some(([k, v]) => k.startsWith(`${part.l}:`) && v.trim() !== '')
}

/** Grid marks: per row, one per column matching the key; a row ticked all or nothing scores 0. */
export function scoreGrid(item: GridItem, ticks: GridAnswers) {
  const n = item.cols.length
  let got = 0
  const rows = item.rows.map((row, ri) => {
    let right = 0
    let count = 0
    const cells = item.cols.map((_, ci) => {
      const on = ticks[`${ri}:${ci}`] === true
      if (on) count += 1
      const ok = on === row.t.includes(ci)
      if (ok) right += 1
      return ok
    })
    const score = count === 0 || count === n ? 0 : right
    got += score
    return { score, cells }
  })
  const of = n * item.rows.length
  return { got, of, share: of ? got / of : 0, rows }
}

export function parseJson<T>(raw: string | string[] | undefined): T | undefined {
  if (typeof raw !== 'string') return undefined
  try {
    const v = JSON.parse(raw) as unknown
    return v && typeof v === 'object' ? (v as T) : undefined
  } catch {
    return undefined
  }
}
