import type { ClozeItem, McqItem, OrderItem, ShortItem } from '@review/schema'

export type CheckResult<D = undefined> = { correct: boolean; detail?: D }

const norm = (s: string) => s.trim().replace(/\s+/g, ' ')

export function checkMcq(item: McqItem, picked: number[]): CheckResult {
  const want = new Set(item.answer)
  const got = new Set(picked)
  return { correct: want.size === got.size && [...want].every((i) => got.has(i)) }
}

export function checkShort(item: ShortItem, text: string): CheckResult {
  const t = norm(text)
  if (!t) return { correct: false }
  if (item.match === 'exact') return { correct: item.accept.includes(text.trim()) }
  if (item.match === 'ci') {
    const l = t.toLowerCase()
    return { correct: item.accept.some((a) => norm(a).toLowerCase() === l) }
  }
  return {
    correct: item.accept.some((p) => {
      try {
        return new RegExp(p, 'i').test(text.trim())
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
