/**
 * What the desktop assistant panel is focused on: a question or section another screen asked
 * about. A tiny external store so `useOpenTutor` (any screen) and the panel share it.
 */
import type { Context } from './conversation'

export type Focus = Context & {
  /** Shown above the composer, e.g. "Question 4 · BCNF decomposition". */
  about?: string
  /** A question the panel asks once, then drops. */
  q?: string
}

let focus: Focus | undefined
const listeners = new Set<() => void>()

export const panelFocus = {
  get: (): Focus | undefined => focus,
  set(next: Focus | undefined) {
    focus = next
    for (const l of listeners) l()
  },
  subscribe(fn: () => void): () => void {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
}

/** The chat context: the focus when it is on this course, else the course alone. */
export function contextFor(course: string, f: Focus | undefined): Context {
  if (f && f.course === course)
    return {
      course,
      ...(f.section ? { section: f.section } : {}),
      ...(f.item ? { item: f.item } : {}),
    }
  return { course }
}
