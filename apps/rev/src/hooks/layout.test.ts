import { describe, expect, it } from 'vitest'
import { assistantWidth, clampAssistantWidth, layoutFor } from './layout'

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

describe('clampAssistantWidth', () => {
  it('keeps a drag between the min and max', () => {
    expect(clampAssistantWidth(100, 1920, 256)).toBe(assistantWidth.min)
    expect(clampAssistantWidth(900, 1920, 256)).toBe(assistantWidth.max)
    expect(clampAssistantWidth(420.4, 1920, 256)).toBe(420)
  })
  it('leaves the main column room, more with the sidebar collapsed', () => {
    expect(clampAssistantWidth(640, 1280, 256)).toBe(544)
    expect(clampAssistantWidth(640, 1280, 0)).toBe(640)
  })
  it('never goes under the min, even in a small window', () => {
    expect(clampAssistantWidth(500, 1000, 256)).toBe(assistantWidth.min)
  })
})
