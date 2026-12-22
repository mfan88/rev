/**
 * Regrading an exam's short answers with Claude after submit: which answers qualify, and running
 * the calls a few at a time. Pure; `use-regrade.ts` is the React side.
 */
import type { Judgement } from '@review/api'
import type { Item } from '@review/schema'
import type { ExamState } from './exam'

export type Regradable = { id: string; text: string }

const MAX_IN_FLIGHT = 3

/** Answered short items below full marks that Claude hasn't looked at yet, in exam order. */
export function regradable(items: Item[], s: ExamState): Regradable[] {
  if (s.phase !== 'submitted') return []
  return items.flatMap((item) => {
    const text = s.answers[item.id]
    if (item.type !== 'short' || typeof text !== 'string' || text.trim() === '') return []
    if ((s.points[item.id] ?? 0) >= 1 || s.judged?.[item.id] !== undefined) return []
    return [{ id: item.id, text }]
  })
}

/** Judges every answer; a failed call is counted and the rest go on. Silent once aborted. */
export async function regradeAll(
  todo: Regradable[],
  judge: (id: string, text: string, signal: AbortSignal) => Promise<Judgement>,
  on: { graded(id: string, points: number, feedback: string): void },
  signal: AbortSignal,
): Promise<{ failed: number }> {
  const queue = [...todo]
  let failed = 0
  const worker = async () => {
    while (!signal.aborted) {
      const next = queue.shift()
      if (!next) return
      let j: Judgement
      try {
        j = await judge(next.id, next.text, signal)
      } catch {
        if (!signal.aborted) failed += 1
        continue
      }
      if (signal.aborted) return
      on.graded(next.id, j.correct ? 1 : (j.score ?? 0), j.feedback)
    }
  }
  await Promise.all(Array.from({ length: MAX_IN_FLIGHT }, worker))
  return { failed }
}
