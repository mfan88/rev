import type { ClozeItem, McqItem, OrderItem, ShortItem } from '@review/schema'

export type CheckResult<D = undefined> = { correct: boolean; detail?: D }

const norm = (s: string) => s.trim().replace(/\s+/g, ' ')

/** The answer as typed (trimmed) and with its line breaks read as spaces. */
const spellings = (s: string) => [s.trim(), s.trim().replace(/\s*\n\s*/g, ' ')]

export function checkMcq(item: McqItem, picked: number[]): CheckResult {
  const want = new Set(item.answer)
  const got = new Set(picked)
  return { correct: want.size === got.size && [...want].every((i) => got.has(i)) }
}

export function checkShort(item: ShortItem, text: string): CheckResult {
  const t = norm(text)
  if (!t) return { correct: false }
  if (item.match === 'exact')
    return { correct: spellings(text).some((s) => item.accept.includes(s)) }
  if (item.match === 'ci') {
    const l = t.toLowerCase()
    return { correct: item.accept.some((a) => norm(a).toLowerCase() === l) }
  }
  return {
    correct: item.accept.some((p) => {
      try {
        const re = new RegExp(p, 'i')
        return spellings(text).some((s) => re.test(s))
      } catch {
        return false
      }
    }),
  }
}

export function checkOrder(item: OrderItem, order: string[]): CheckResult {
  return {
    correct: order.length === item.blocks.length && item.blocks.every((b, i) => order[i] === b),
  }
}

/** `detail` holds one boolean per blank. */
export function checkCloze(item: ClozeItem, fills: string[]): CheckResult<boolean[]> {
  const detail = item.blanks.map(
    (b, i) => norm(fills[i] ?? '').toLowerCase() === norm(b).toLowerCase(),
  )
  return { correct: detail.every(Boolean), detail }
}
