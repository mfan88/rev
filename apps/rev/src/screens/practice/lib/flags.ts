/**
 * Questions flagged from the desktop Practice header (Figma 9:924 "Flag"). Kept per course on
 * this device only, under `practice.flags.<CODE>`; the practice hub lists them so a flagged
 * question can be opened again with `?item=`.
 */

/** Flag `id` if it is not flagged, unflag it if it is. Newest flag first. */
export function toggleFlag(flags: readonly string[], id: string): string[] {
  return flags.includes(id) ? flags.filter((f) => f !== id) : [id, ...flags]
}

/** Drop flags for questions that are no longer in the course (retired or removed). */
export function liveFlags(flags: readonly string[], liveIds: Iterable<string>): string[] {
  const live = new Set(liveIds)
  return flags.filter((f) => live.has(f))
}

/** A stored value, or an empty list for anything that is not a list of strings. */
export function parseFlags(x: unknown): string[] {
  return Array.isArray(x) ? x.filter((f): f is string => typeof f === 'string') : []
}

export const flagsKey = (code: string) => `practice.flags.${code}`
