/**
 * Offline-first grades: the local copy of `/grades`, a queue of edits not yet on the server, and
 * the last-write-wins merge between them. Pure functions only; the React side is in
 * `screens/grades/store.tsx`. Grade math stays in @review/grades.
 *
 * Every write carries an `updated` stamp (ms). The server keeps a write only when its stamp is
 * newer than what it has, a DELETE leaves a tombstone, and GET returns both. The client does the
 * same: a server copy replaces the local one only when it is newer, and an edit still in the
 * queue always wins over an older server copy.
 */
import { type Course, parseCourse } from '@review/grades'

export type GradeEntry = { course: Course; updated: number }

export type GradeOp =
  | { kind: 'put'; id: string; course: Course; updated: number }
  | { kind: 'delete'; id: string; updated: number }

export type GradesState = {
  v: 1
  courses: Record<string, GradeEntry>
  /** Tombstones: id → stamp of the delete. */
  deleted: Record<string, number>
  /** At most one pending op per course id, oldest first. */
  queue: GradeOp[]
  /** When the last full GET merged, or null if never. */
  synced: number | null
}

/** What the server sends back for GET /grades (same shape as `Grades` in @review/api). */
export type ServerGrades = {
  courses: { id: string; course: Course; updated: number }[]
  deleted: { id: string; updated: number }[]
}

export type WriteResult = { stored: boolean; updated: number }

export const STORAGE_KEY = 'grades.store/v1'

/** Course ids the server accepts (its GRADE_ID). */
export const GRADE_ID = /^[a-z0-9][a-z0-9-]{0,63}$/

export const emptyGrades = (): GradesState => ({
  v: 1,
  courses: {},
  deleted: {},
  queue: [],
  synced: null,
})

const lastStamp = (s: GradesState, id: string) =>
  Math.max(s.courses[id]?.updated ?? 0, s.deleted[id] ?? 0)

/** A stamp newer than anything known for `id`, normally just `now`. */
export const nextStamp = (s: GradesState, id: string, now = Date.now()) =>
  Math.max(now, lastStamp(s, id) + 1)

const enqueue = (queue: GradeOp[], op: GradeOp) => [...queue.filter((q) => q.id !== op.id), op]

/** Saves a course locally and queues the PUT. */
export function putCourse(s: GradesState, course: Course, now = Date.now()): GradesState {
  const updated = nextStamp(s, course.id, now)
  const { [course.id]: _gone, ...deleted } = s.deleted
  return {
    ...s,
    courses: { ...s.courses, [course.id]: { course, updated } },
    deleted,
    queue: enqueue(s.queue, { kind: 'put', id: course.id, course, updated }),
  }
}

/** Deletes a course locally, leaving a tombstone, and queues the DELETE. */
export function deleteCourse(s: GradesState, id: string, now = Date.now()): GradesState {
  const updated = nextStamp(s, id, now)
  const { [id]: _gone, ...courses } = s.courses
  return {
    ...s,
    courses,
    deleted: { ...s.deleted, [id]: updated },
    queue: enqueue(s.queue, { kind: 'delete', id, updated }),
  }
}

/** Folds a GET /grades into the local state: the newer stamp wins per course. */
export function mergeServer(s: GradesState, server: ServerGrades, now = Date.now()): GradesState {
  const courses = { ...s.courses }
  const deleted = { ...s.deleted }
  const pending = new Map(s.queue.map((op) => [op.id, op.updated]))
  const newer = (id: string, updated: number) =>
    updated > lastStampOf(courses, deleted, id) && updated >= (pending.get(id) ?? 0)
  for (const g of server.courses) {
    if (!newer(g.id, g.updated)) continue
    courses[g.id] = { course: g.course, updated: g.updated }
    delete deleted[g.id]
  }
  for (const t of server.deleted) {
    if (!newer(t.id, t.updated)) continue
    delete courses[t.id]
    deleted[t.id] = t.updated
  }
  // A queued op the server already has (or has something newer than) is done.
  const known = new Map<string, number>()
  for (const g of server.courses) known.set(g.id, g.updated)
  for (const t of server.deleted) known.set(t.id, t.updated)
  const queue = s.queue.filter((op) => (known.get(op.id) ?? -1) < op.updated)
  return { ...s, courses, deleted, queue, synced: now }
}

function lastStampOf(
  courses: Record<string, GradeEntry>,
  deleted: Record<string, number>,
  id: string,
) {
  return Math.max(courses[id]?.updated ?? 0, deleted[id] ?? 0)
}

/**
 * Records the server's answer to one queued op. The op leaves the queue unless a newer edit of
 * the same course replaced it while the request was in flight. When the server kept something
 * newer (`stored: false`), the next GET brings that copy in.
 */
export function ackOp(s: GradesState, op: GradeOp, _result: WriteResult): GradesState {
  return {
    ...s,
    queue: s.queue.filter((q) => !(q.id === op.id && q.updated === op.updated)),
  }
}

/** Drops an op the server refused outright (a 4xx), so it does not retry forever. */
export const dropOp = (s: GradesState, op: GradeOp): GradesState =>
  ackOp(s, op, {
    stored: false,
    updated: op.updated,
  })

export const courseList = (s: GradesState): Course[] =>
  Object.values(s.courses).map((e) => e.course)

/** Reads persisted state (already JSON-parsed); anything unreadable starts empty. */
export function parseGradesState(raw: unknown): GradesState {
  if (!raw || typeof raw !== 'object') return emptyGrades()
  try {
    const doc = raw as Partial<GradesState>
    if (doc?.v !== 1 || typeof doc.courses !== 'object' || !Array.isArray(doc.queue))
      return emptyGrades()
    const courses: Record<string, GradeEntry> = {}
    for (const [id, e] of Object.entries(doc.courses ?? {})) {
      const course = parseCourse(e?.course)
      if (course && typeof e.updated === 'number') courses[id] = { course, updated: e.updated }
    }
    const queue = doc.queue.filter(
      (op): op is GradeOp =>
        !!op &&
        typeof op.id === 'string' &&
        typeof op.updated === 'number' &&
        (op.kind === 'delete' || (op.kind === 'put' && parseCourse(op.course) !== undefined)),
    )
    return {
      v: 1,
      courses,
      deleted: typeof doc.deleted === 'object' && doc.deleted ? doc.deleted : {},
      queue,
      synced: typeof doc.synced === 'number' ? doc.synced : null,
    }
  } catch {
    return emptyGrades()
  }
}

/**
 * Starts a brand-new store from the outline courses (`seedCourses` in @review/grades): only when
 * nothing exists here or on the server, not even a tombstone, so a deleted course stays deleted.
 */
export function seedIfEmpty(s: GradesState, seed: Course[], now = Date.now()): GradesState {
  const blank =
    Object.keys(s.courses).length === 0 &&
    Object.keys(s.deleted).length === 0 &&
    s.queue.length === 0
  return blank ? putAll(s, seed, now) : s
}

/** Queues every course as a local edit; existing courses with the same id are replaced. */
export function putAll(s: GradesState, courses: Course[], now = Date.now()): GradesState {
  return courses.reduce((acc, c) => putCourse(acc, c, now), s)
}
