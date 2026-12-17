import assert from 'node:assert/strict'
import { test } from 'vitest'
import {
  displayGrade,
  effectiveWeights,
  gradeIfRemaining,
  neededFor,
  overallAverage,
  overallEstimate,
  semesterOf,
  semesterPages,
  summarize,
} from './grades.ts'
import { addNewSeeds, seedCourses } from './seed.ts'
import type { Course } from './types.ts'

const clone = (id: string): Course => structuredClone(seedCourses.find((c) => c.id === id)!)
const set = (c: Course, itemId: string, earned: number, total = 100) => {
  for (const cat of c.categories)
    for (const i of cat.items) if (i.id === itemId) i.score = { earned, total }
}
const near = (a: number | null | undefined, b: number, eps = 0.05) =>
  assert.ok(a != null && Math.abs(a - b) < eps, `${a} != ${b}`)

test('every seeded course adds to 100%', () => {
  for (const c of seedCourses) assert.equal(summarize(c).weightTotal, 100, c.code)
})

function sample3316() {
  const c = clone('se3316')
  ;[90, 80, 100, 60, 85, 0, 75, 90, 80, 90].forEach((s, k) => set(c, `se3316-quiz-${k + 1}`, s))
  ;[92, 88, 80, 78].forEach((s, k) => set(c, `se3316-lab-${k + 1}`, s))
  set(c, 'se3316-mid-1', 74)
  return c
}

test('SE 3316 sample matches the design numbers', () => {
  const c = sample3316()
  const s = summarize(c)
  near(s.categories['se3316-quiz']!.average, 86.25)
  assert.deepEqual(s.categories['se3316-quiz']!.dropped.sort(), ['se3316-quiz-4', 'se3316-quiz-6'])
  near(s.categories['se3316-lab']!.average, 81.58)
  near(s.gradedWeight, 60)
  near(s.current, 81.1)
  near(s.lockedIn, 48.63)
  near(s.maxPossible, 91.26) // a 100 final beats the midterm, so the final counts 50%
  const n = neededFor(c, 80)
  assert.equal(n.kind, 'need')
  near((n as any).need, 77.49) // with the midterm shift (78.4 without it)
})

test('final below the minimum caps the grade at 48', () => {
  const c = sample3316()
  near(gradeIfRemaining(c, 40), 48)
  near(gradeIfRemaining(c, 50), 68.63)
  const n = neededFor(c, 50)
  near((n as any).need, 50) // math says 3.4%, rule says 50%
})

test('unreachable target', () => {
  const c = sample3316()
  const n = neededFor(c, 95)
  assert.equal(n.kind, 'unreachable')
  near((n as any).best, 91.26)
})

test('lab minimum fails when labs are weak', () => {
  const c = sample3316()
  ;[50, 50, 50, 50].forEach((s, k) => set(c, `se3316-lab-${k + 1}`, s))
  set(c, 'se3316-final-1', 95)
  const s = summarize(c)
  assert.equal(s.rules.find((r) => r.categoryId === 'se3316-lab')!.state, 'failed')
  assert.ok(s.projected! <= 48)
})

test('quiz drop only kicks in once more than 8 are graded', () => {
  const c = clone('se3316')
  ;[50, 100, 100].forEach((s, k) => set(c, `se3316-quiz-${k + 1}`, s))
  const s = summarize(c)
  assert.equal(s.categories['se3316-quiz']!.dropped.length, 0)
  near(s.categories['se3316-quiz']!.average, 83.33)
})

test('ECE 4436 attendance bonus and 60% final rule', () => {
  const c = clone('ece4436')
  set(c, 'ece4436-a12-1', 18, 20)
  set(c, 'ece4436-a12-2', 16, 20)
  set(c, 'ece4436-a3-1', 80)
  set(c, 'ece4436-mid-1', 70)
  c.bonus!.value = 2
  const s = summarize(c)
  near(s.current, (90 * 10 + 80 * 10 + 80 * 10 + 70 * 30) / 60)
  near(gradeIfRemaining(c, 59), 48) // the bonus can't lift a capped grade
  near(gradeIfRemaining(c, 60), 17 + 8 + 21 + 24 + 2)
})

test('missed midterm moves weight onto the final', () => {
  const c = clone('ece4436')
  c.categories.find((x) => x.id === 'ece4436-mid')!.reweighted = true
  set(c, 'ece4436-a12-1', 100)
  set(c, 'ece4436-a12-2', 100)
  set(c, 'ece4436-a3-1', 100)
  near(gradeIfRemaining(c, 70), 30 + 49)
})

test('SE 3309 custom assignment weights', () => {
  const c = clone('se3309')
  set(c, 'se3309-asg-1', 100)
  set(c, 'se3309-asg-2', 50)
  const s = summarize(c)
  near(s.categories['se3309-asg']!.average, (100 * 5 + 50 * 10) / 15)
  near(s.gradedWeight, (35 * 15) / 35)
})

test('SE 3351 categories with expected counts', () => {
  const c = clone('se3351')
  const tut = c.categories.find((x) => x.id === 'se3351-tut')!
  tut.expectedCount = 10
  tut.items.push({ id: 't1', name: 'Tutorial 1', score: { earned: 8, total: 10 } })
  const s = summarize(c)
  near(s.gradedWeight, 2)
  near(s.current, 80)
  assert.equal(s.rules.length, 4)
})

test('overall average skips courses with nothing graded', () => {
  near(overallAverage([sample3316(), clone('se3310')]), 81.1)
})

test('SE 3316: midterm weight moves to the final when the final is higher', () => {
  const c = sample3316() // midterm 74, final pending, 48.6 locked in
  // Final 90 beats the 74 midterm: final counts 50%, midterm 0%.
  // quizzes 8.625 + labs 32.63 + final 45 = 86.26
  near(gradeIfRemaining(c, 90), 8.625 + 32.632 + 45)
  // Final 60 is below the midterm: normal weights.
  near(gradeIfRemaining(c, 60), 8.625 + 32.632 + 7.4 + 24)
  // Target 80: normal math needs 78.4 (beats 74), shifted needs (80-41.26)/0.5 = 77.5
  const n = neededFor(c, 80)
  assert.equal(n.kind, 'need')
  near((n as any).need, (80 - 8.625 - 32.632) / 0.5, 0.1)
  // Max possible now uses the shift too: 8.625 + 32.632 + 50
  near(summarize(c).maxPossible, 91.26, 0.05)
})

test('SE 3316: shift never lowers a target when the needed final is below the midterm', () => {
  const c = sample3316()
  // Target 70: normal math needs (70-48.657)/0.4 = 53.4, below the 74 midterm, so no shift.
  const n = neededFor(c, 70)
  near((n as any).need, (70 - 48.657) / 0.4, 0.1)
})

test('SE 3316: graded final above the midterm shows the shifted weights', () => {
  const c = sample3316()
  set(c, 'se3316-final-1', 85)
  const s = summarize(c)
  assert.deepEqual(s.shifted, ['se3316-mid'])
  assert.equal(s.weights['se3316-final'], 50)
  near(s.current, 8.625 + 32.632 + 42.5)
})

test('partial shift moves only part of the weight', () => {
  const c = sample3316()
  c.categories.find((x) => x.id === 'se3316-mid')!.shiftIfHigher!.share = 0.5
  near(gradeIfRemaining(c, 90), 8.625 + 32.632 + 74 * 0.05 + 90 * 0.45)
})

test('final grade override replaces the calculated grade', () => {
  const c = sample3316()
  assert.equal(displayGrade(c).source, 'calculated')
  near(displayGrade(c).value, 81.1)
  c.finalOverride = 84
  assert.deepEqual(displayGrade(c), { value: 84, source: 'override' })
  c.finalOverride = null
  assert.equal(displayGrade(c).source, 'calculated')
})

test('estimated average mixes overrides and calculated grades', () => {
  const a = sample3316() // calculated 81.1
  const b = clone('se3310') // nothing graded, no override: left out
  const d = clone('se3309')
  d.finalOverride = 90 // no grades entered, but an actual final grade
  const e = overallEstimate([a, b, d])
  assert.equal(e.counted, 2)
  assert.equal(e.overrides, 1)
  near(e.average, (81.1 + 90) / 2)
})

// ---- PHYS 2300 (Winter 2027) and semester pages ----

const phys = () => clone('phys2300')
const asg = (c: Course, scores: (number | 'missed' | null)[]) =>
  scores.forEach((v, k) => {
    const it = c.categories[0]!.items[k]!
    if (v === 'missed') it.missed = true
    else if (v !== null) it.score = { earned: v, total: 100 }
  })

test('PHYS 2300 weights add to 100 and follow the outline', () => {
  const c = phys()
  assert.equal(summarize(c).weightTotal, 100)
  assert.deepEqual(effectiveWeights(c), {
    'phys2300-asg': 30,
    'phys2300-mid1': 15,
    'phys2300-mid2': 15,
    'phys2300-final': 40,
  })
})

test('PHYS 2300: best 4 of 5 assignments count', () => {
  const c = phys()
  asg(c, [80, 90, 40, 100, 70])
  near(summarize(c).categories['phys2300-asg']!.average, (80 + 90 + 100 + 70) / 4)
})

test('PHYS 2300: one missed assignment is just the drop, no transfer', () => {
  const c = phys()
  asg(c, [80, 90, 'missed', 100, 70])
  assert.equal(effectiveWeights(c)['phys2300-asg'], 30)
  near(summarize(c).categories['phys2300-asg']!.average, 85)
})

test('PHYS 2300: each assignment short of four moves 7.5% to the final', () => {
  const c = phys()
  asg(c, [80, 'missed', 'missed', 100, 'missed']) // 2 submitted
  const w = effectiveWeights(c)
  near(w['phys2300-asg'], 15)
  near(w['phys2300-final'], 55)
  asg(c, ['missed', 'missed', 'missed', 'missed', 'missed'])
  near(effectiveWeights(c)['phys2300-final'], 70)
})

test('PHYS 2300: each midterm moves to the final separately when the final is higher', () => {
  const c = phys()
  asg(c, [100, 100, 100, 100, null])
  set(c, 'phys2300-mid1-1', 60)
  set(c, 'phys2300-mid2-1', 85)
  // Final 75 beats Midterm I (60) only: final = 55%, Midterm II stays 15%.
  near(gradeIfRemaining(c, 75), 30 + 0.15 * 85 + 0.55 * 75, 0.01)
  // Final 90 beats both: final = 70%.
  near(gradeIfRemaining(c, 90), 30 + 0.7 * 90, 0.01)
})

test('PHYS 2300: three assignments plus a missed midterm makes the final 62.5% (outline example)', () => {
  const c = phys()
  asg(c, [80, 80, 80, 'missed', 'missed'])
  c.categories.find((x) => x.id === 'phys2300-mid1')!.reweighted = true
  near(effectiveWeights(c)['phys2300-final'], 62.5)
})

test('semester pages: Fall first, Winter second, full-year courses on the Fall page', () => {
  const pages = semesterPages(seedCourses)
  assert.deepEqual(
    pages.map((p) => p.semester),
    ['Fall 2026', 'Winter 2027'],
  )
  assert.deepEqual(
    pages[1]!.courses.map((c) => c.id),
    ['phys2300'],
  )
  assert.equal(semesterOf(clone('se3351')), 'Fall 2026')
  assert.equal(pages[0]!.courses.length, 6)
})

test('estimated average covers every semester, not one page', () => {
  const a = sample3316() // 81.1
  const p = phys()
  p.finalOverride = 70
  const e = overallEstimate([a, clone('se3310'), p])
  assert.equal(e.counted, 2)
  near(e.average, (81.1 + 70) / 2)
})

test('new seed courses are added to old saves once, and stay deleted', () => {
  const old = seedCourses.filter((c) => c.id !== 'phys2300')
  const added = addNewSeeds(old, undefined)
  assert.ok(added.some((c) => c.id === 'phys2300'))
  const ids = seedCourses.map((c) => c.id)
  assert.equal(addNewSeeds(old, ids).length, old.length) // deleted after being offered: not re-added
  assert.equal(addNewSeeds(added, ids).length, added.length)
})
