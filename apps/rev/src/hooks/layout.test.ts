import { describe, expect, it } from 'vitest'
import { layoutFor } from './layout'

describe('layoutFor', () => {
  it('is never wide on native', () => {
    expect(layoutFor('ios', 1400)).toEqual({ width: 1400, wide: false, full: false })
  })
  it('is wide but not full on web at 1100', () => {
    expect(layoutFor('web', 1100)).toEqual({ width: 1100, wide: true, full: false })
  })
  it('is wide and full on web at 1300', () => {
    expect(layoutFor('web', 1300)).toEqual({ width: 1300, wide: true, full: true })
  })
})
