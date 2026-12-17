import { describe, expect, it } from 'vitest'
import { parseDocLink } from './links'

describe('parseDocLink', () => {
  it('opens sections in this course', () => {
    expect(parseDocLink('#/learn/normal-forms', 'SE3309')).toEqual({
      kind: 'section',
      code: 'SE3309',
      section: 'normal-forms',
    })
  })
  it('opens sections in another course', () => {
    expect(parseDocLink('#/c/SE3310/docs/dfa', 'SE3309')).toEqual({
      kind: 'section',
      code: 'SE3310',
      section: 'dfa',
    })
  })
  it('opens mocks', () => {
    expect(parseDocLink('#/mocks/final-review', 'SE3309')).toEqual({
      kind: 'mock',
      code: 'SE3309',
      exam: 'final-review',
    })
  })
  it('sends web links out and ignores anchors', () => {
    expect(parseDocLink('https://example.com/a', 'X')).toEqual({
      kind: 'external',
      url: 'https://example.com/a',
    })
    expect(parseDocLink('#fig-2', 'X')).toEqual({ kind: 'none' })
    expect(parseDocLink('javascript:alert(1)', 'X')).toEqual({ kind: 'none' })
  })
})
