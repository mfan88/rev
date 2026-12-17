import { type Course, seedCourses } from '@review/grades'
import { describe, expect, it } from 'vitest'
import { axisFor, chartBars, flagFor, glanceStats, needCard, shortCode, trackStatus } from './model'

const se3309 = seedCourses.find((c) => c.id === 'se3309')!
const graded = (c: Course, pctScore: number, skip: string): Course => ({
  ...c,
  categories: c.categories.map((k) =>
    k.id === skip
      ? k
      : { ...k, items: k.items.map((i) => ({ ...i, score: { earned: pctScore, total: 100 } })) },
  ),
})

describe('grades model', () => {
  it('names the one category left in the flag and the need card', () => {
    const c = graded(se3309, 80, 'se3309-final')
    expect(flagFor(c)).toMatch(/^Need \d+% on the final for 80$/)
    expect(needCard(c)).toMatchObject({ tone: 'brand' })
    expect(needCard(c).detail).toContain('worth 45%')
  })

  it('reports a posted final grade', () => {
    const c = { ...se3309, finalOverride: 84 }
    expect(flagFor(c)).toBe('Final grade entered')
    expect(chartBars([c], 'grade')[0]).toMatchObject({ value: 84, text: '84.0' })
    expect(chartBars([c], 'needed')[0]).toMatchObject({ value: null, text: 'Final' })
  })

  it('builds six stats and a gap chart around zero', () => {
    const c = graded(se3309, 70, 'se3309-final')
    expect(glanceStats([c, se3309]).map((s) => s.key)).toHaveLength(6)
    const [bar] = chartBars([c], 'diff')
    expect(bar).toMatchObject({ tone: 'danger', text: '−10.0' })
    expect(axisFor([bar!], 'diff')).toMatchObject({ min: -10, max: 10 })
  })

  it('flags courses that can no longer reach their target', () => {
    const c = graded(se3309, 10, 'se3309-final')
    expect(trackStatus([c]).ok).toBe(false)
    expect(shortCode('SE 3309A')).toBe('SE 3309')
  })
})
