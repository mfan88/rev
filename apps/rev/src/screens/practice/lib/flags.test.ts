import { describe, expect, it } from 'vitest'
import { flagsKey, liveFlags, parseFlags, toggleFlag } from './flags'

describe('toggleFlag', () => {
  it('adds a new flag at the front', () => {
    expect(toggleFlag(['a'], 'b')).toEqual(['b', 'a'])
  })
  it('removes an existing flag', () => {
    expect(toggleFlag(['b', 'a'], 'b')).toEqual(['a'])
  })
  it('does not change the list it was given', () => {
    const flags = ['a']
    toggleFlag(flags, 'b')
    expect(flags).toEqual(['a'])
  })
})

describe('liveFlags', () => {
  it('keeps only questions still in the course, in order', () => {
    expect(liveFlags(['c', 'x', 'a'], ['a', 'b', 'c'])).toEqual(['c', 'a'])
  })
})

describe('parseFlags', () => {
  it('reads a stored list and rejects anything else', () => {
    expect(parseFlags(['a', 3, 'b'])).toEqual(['a', 'b'])
    expect(parseFlags(null)).toEqual([])
    expect(parseFlags({ a: 1 })).toEqual([])
  })
})

describe('flagsKey', () => {
  it('is prefixed by the feature and keyed by course', () => {
    expect(flagsKey('SE3309')).toBe('practice.flags.SE3309')
  })
})
