import { seedCourses } from '@review/grades'
import { describe, expect, it } from 'vitest'
import {
  ackOp,
  courseList,
  deleteCourse,
  emptyGrades,
  mergeServer,
  parseGradesState,
  putCourse,
  seedIfEmpty,
} from './grades-store'

const [a, b] = seedCourses as [(typeof seedCourses)[0], (typeof seedCourses)[0]]

describe('local edits', () => {
  it('queues one op per course, newest wins', () => {
    let s = putCourse(emptyGrades(), a, 100)
    s = putCourse(s, { ...a, target: 85 }, 100)
    expect(s.queue).toHaveLength(1)
    expect(s.queue[0]).toMatchObject({ kind: 'put', id: a.id, updated: 101 })
    expect(s.courses[a.id]?.course.target).toBe(85)
  })

  it('delete removes the course, leaves a tombstone and replaces a queued put', () => {
    let s = putCourse(emptyGrades(), a, 100)
    s = deleteCourse(s, a.id, 200)
    expect(courseList(s)).toEqual([])
    expect(s.deleted[a.id]).toBe(200)
    expect(s.queue).toEqual([{ kind: 'delete', id: a.id, updated: 200 }])
  })

  it('ack keeps an op that a newer edit replaced while in flight', () => {
    let s = putCourse(emptyGrades(), a, 100)
    const sent = s.queue[0]!
    s = putCourse(s, { ...a, target: 90 }, 150)
    s = ackOp(s, sent, { stored: true, updated: 100 })
    expect(s.queue).toHaveLength(1)
    expect(s.queue[0]!.updated).toBe(150)
    s = ackOp(s, s.queue[0]!, { stored: true, updated: 150 })
    expect(s.queue).toEqual([])
  })
})

describe('mergeServer', () => {
  it('takes newer server copies and tombstones', () => {
    let s = putCourse(emptyGrades(), a, 100)
    s = ackOp(s, s.queue[0]!, { stored: true, updated: 100 })
    s = mergeServer(
      s,
      {
        courses: [{ id: b.id, course: b, updated: 50 }],
        deleted: [{ id: a.id, updated: 300 }],
      },
      999,
    )
    expect(courseList(s).map((c) => c.id)).toEqual([b.id])
    expect(s.deleted[a.id]).toBe(300)
    expect(s.synced).toBe(999)
  })

  it('keeps a pending local edit over an older server copy', () => {
    const s = mergeServer(putCourse(emptyGrades(), { ...a, target: 70 }, 500), {
      courses: [{ id: a.id, course: a, updated: 400 }],
      deleted: [],
    })
    expect(s.courses[a.id]?.course.target).toBe(70)
    expect(s.queue).toHaveLength(1)
  })

  it('lets a newer server copy win and clears the stale op', () => {
    const s = mergeServer(putCourse(emptyGrades(), { ...a, target: 70 }, 500), {
      courses: [{ id: a.id, course: a, updated: 600 }],
      deleted: [],
    })
    expect(s.courses[a.id]?.course.target).toBe(a.target)
    expect(s.queue).toEqual([])
  })

  it('does not resurrect a course deleted locally', () => {
    const s = mergeServer(deleteCourse(putCourse(emptyGrades(), a, 100), a.id, 200), {
      courses: [{ id: a.id, course: a, updated: 150 }],
      deleted: [],
    })
    expect(courseList(s)).toEqual([])
    expect(s.queue).toHaveLength(1)
  })
})

describe('persistence', () => {
  it('round-trips and rejects junk', () => {
    const s = putCourse(emptyGrades(), a, 100)
    expect(parseGradesState(JSON.parse(JSON.stringify(s)))).toEqual(s)
    expect(parseGradesState('nope')).toEqual(emptyGrades())
    expect(parseGradesState(null)).toEqual(emptyGrades())
  })
})

describe('seedIfEmpty', () => {
  it('seeds a blank store from the outlines only', () => {
    expect(seedIfEmpty(emptyGrades(), [a, b], 1).queue).toHaveLength(2)
    const gone = deleteCourse(emptyGrades(), a.id, 5)
    expect(seedIfEmpty(gone, [a, b], 9)).toBe(gone)
  })
})
