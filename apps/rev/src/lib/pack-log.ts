/**
 * The pack update log (Mac Settings → Logs). Each device remembers the last course index it saw;
 * when a course's pack is published again, the change is logged with what its counts did.
 * `diffCourses` is pure so it runs under Vitest; the rest reads and writes local storage.
 */
import type { CourseSummary } from '@review/schema'
import { readJson, writeJson } from './storage'

export type PackLogEntry = {
  /** `<code>@<updated>`: one entry per published pack. */
  id: string
  code: string
  title: string
  /** When the pack was published (the index's `updated`), ISO. */
  at: string
  /** `first` when this device had not seen the course before. */
  kind: 'first' | 'updated'
  /** "+12 practice questions", "−2 flashcards"; empty when only the content changed. */
  changes: string[]
}

type Snapshot = Record<string, { updated: string; counts: CourseSummary['counts'] }>

const SNAPSHOT_KEY = 'logs.packSnapshot'
const LOG_KEY = 'logs.packUpdates'
/** The log keeps the newest entries only. */
export const MAX_ENTRIES = 200

const LABELS: [keyof CourseSummary['counts'], string, string][] = [
  ['sections', 'chapter', 'chapters'],
  ['practice', 'practice question', 'practice questions'],
  ['cards', 'flashcard', 'flashcards'],
  ['exams', 'mock exam', 'mock exams'],
  ['banks', 'question bank', 'question banks'],
  ['diagrams', 'diagram', 'diagrams'],
]

/** "+3 flashcards", "−1 chapter" for every count that moved. */
export function countChanges(
  before: CourseSummary['counts'],
  after: CourseSummary['counts'],
): string[] {
  const out: string[] = []
  for (const [k, one, many] of LABELS) {
    const d = (after[k] ?? 0) - (before[k] ?? 0)
    if (d) out.push(`${d > 0 ? '+' : '−'}${Math.abs(d)} ${Math.abs(d) === 1 ? one : many}`)
  }
  return out
}

/** New log entries, newest first, for courses whose pack differs from the snapshot. */
export function diffCourses(prev: Snapshot, courses: CourseSummary[]): PackLogEntry[] {
  const entries: PackLogEntry[] = []
  for (const c of courses) {
    const old = prev[c.code]
    if (old && old.updated === c.updated) continue
    entries.push({
      id: `${c.code}@${c.updated}`,
      code: c.code,
      title: c.title,
      at: c.updated,
      kind: old ? 'updated' : 'first',
      changes: old ? countChanges(old.counts, c.counts) : [],
    })
  }
  return entries.sort((a, b) => b.at.localeCompare(a.at))
}

export function snapshotOf(courses: CourseSummary[]): Snapshot {
  return Object.fromEntries(courses.map((c) => [c.code, { updated: c.updated, counts: c.counts }]))
}

/** Adds new entries to a log, dropping duplicates and keeping the newest `MAX_ENTRIES`. */
export function mergeLog(log: PackLogEntry[], added: PackLogEntry[]): PackLogEntry[] {
  const ids = new Set(log.map((e) => e.id))
  return [...added.filter((e) => !ids.has(e.id)), ...log]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, MAX_ENTRIES)
}

let queue: Promise<unknown> = Promise.resolve()

/** Logs whatever changed since the last index this device saw. Calls run one at a time. */
export function recordPackUpdates(courses: CourseSummary[]): Promise<void> {
  const run = queue.then(async () => {
    const prev = await readJson<Snapshot>(SNAPSHOT_KEY, {})
    const added = diffCourses(prev, courses)
    if (added.length) {
      const log = await readJson<PackLogEntry[]>(LOG_KEY, [])
      await writeJson(LOG_KEY, mergeLog(log, added))
    }
    await writeJson(SNAPSHOT_KEY, { ...prev, ...snapshotOf(courses) })
  })
  queue = run.catch(() => undefined)
  return run
}

export const readPackLog = () => readJson<PackLogEntry[]>(LOG_KEY, [])
export const clearPackLog = () => writeJson(LOG_KEY, [])
