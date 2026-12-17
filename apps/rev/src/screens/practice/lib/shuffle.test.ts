import type { McqItem } from '@review/schema'
import { describe, expect, it } from 'vitest'
import { checkMcq } from './check'
import { hashSeed, optionOrder, seededRandom } from './shuffle'

const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1)

describe('option shuffle', () => {
  it('B1.4-1: optionOrder returns a permutation of 0..n-1 for seeded runs', () => {
    const options = ['a', 'b', 'c', 'd', 'e']
    for (const seed of [1, 2, 3, 42, 1000]) {
      const order = optionOrder(options, seededRandom(seed))
      expect([...order].sort((x, y) => x - y)).toEqual([0, 1, 2, 3, 4])
    }
  })

  it('B1.4-2: same seed gives same order, and seeds 1..50 produce more than one order', () => {
    const options = ['a', 'b', 'c', 'd']
    for (const seed of SEEDS) {
      expect(optionOrder(options, seededRandom(seed))).toEqual(
        optionOrder(options, seededRandom(seed)),
      )
    }
    const distinct = new Set(
      SEEDS.map((seed) => JSON.stringify(optionOrder(options, seededRandom(seed)))),
    )
    expect(distinct.size).toBeGreaterThanOrEqual(2)
  })

  it('B1.4-3: "All of the above" last and HTML-wrapped "None of the above" in the middle keep their positions', () => {
    const last = ['A', 'B', 'C', 'All of the above']
    const middle = ['A', 'B', '<p>None of the above</p>', 'D']
    for (const seed of SEEDS) {
      expect(optionOrder(last, seededRandom(seed))[3]).toBe(3)
      expect(optionOrder(middle, seededRandom(seed))[2]).toBe(2)
    }
  })

  it('B1.4-4: over seeds 1..200 every original option appears first at least once', () => {
    const options = ['a', 'b', 'c', 'd']
    const firsts = new Set<number>()
    for (let seed = 1; seed <= 200; seed++) {
      firsts.add(optionOrder(options, seededRandom(seed))[0] as number)
    }
    expect([...firsts].sort((x, y) => x - y)).toEqual([0, 1, 2, 3])
  })

  it('B1.4-5: hashSeed is deterministic and yields an unsigned 32-bit integer', () => {
    for (const text of ['a', 'b', 'quiz-7']) {
      const h = hashSeed(text)
      expect(hashSeed(text)).toBe(h)
      expect(Number.isInteger(h)).toBe(true)
      expect(h).toBeGreaterThanOrEqual(0)
      expect(h).toBeLessThan(2 ** 32)
    }
    expect(hashSeed('a')).not.toBe(hashSeed('b'))
  })

  it('B1.4-6: picking the correct option at its shown position grades correct', () => {
    const item: McqItem = {
      id: 'shuffle-q',
      type: 'mcq',
      prompt: 'Pick the third option',
      options: ['zero', 'one', 'two', 'three'],
      answer: [2],
    }
    for (const seed of SEEDS) {
      const order = optionOrder(item.options, seededRandom(seed))
      const displayPos = order.indexOf(2)
      expect(order[displayPos]).toBe(2)
      expect(checkMcq(item, [order[displayPos] as number]).correct).toBe(true)
    }
  })
})
