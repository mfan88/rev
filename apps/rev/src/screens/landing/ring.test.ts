import { describe, expect, it } from 'vitest'
import {
  CARD_COUNT,
  cardPose,
  FLIP_MS,
  flipTurn,
  frontCard,
  IDLE_SPEED,
  INTRO_MS,
  nextSpeed,
  REST_PITCH,
  REST_ROLL,
  type RingFrame,
  ringGeometry,
  WORD_LAYER,
} from './ring'

const cards = Array.from({ length: CARD_COUNT }, (_, i) => i)
const rest: RingFrame = {
  spin: 0,
  pitch: REST_PITCH,
  roll: REST_ROLL,
  intro: INTRO_MS,
  launch: 0,
}

describe('landing ring', () => {
  it('keeps every resting card inside the window at each supported size', () => {
    for (const [w, h] of [
      [1024, 680],
      [1440, 960],
      [1920, 1080],
      [2560, 1080],
    ] as const) {
      const g = ringGeometry(w, h)
      for (let spin = 0; spin < 0.4; spin += 0.05) {
        for (const i of cards) {
          const { x, y, z } = cardPose(i, { ...rest, spin }, g)
          const scale = g.perspective / (g.perspective - z)
          expect(Math.abs(x * scale)).toBeLessThan(w / 2)
          expect(Math.abs(y * scale) + (g.cardHeight / 2) * scale).toBeLessThan(h * 0.5)
        }
      }
    }
  })

  it('stacks near cards over the word and far cards under it, in depth order', () => {
    const g = ringGeometry(1440, 960)
    const poses = cards.map((i) => cardPose(i, rest, g)).sort((a, b) => a.z - b.z)
    for (const p of poses) expect(p.layer > WORD_LAYER).toBe(p.z >= 0)
    expect(poses.map((p) => p.layer)).toEqual(poses.map((p) => p.layer).sort((a, b) => a - b))
    expect(poses[0]?.layer).toBeGreaterThan(0)
  })

  it('starts as one deck and ends with every card past the viewer', () => {
    const g = ringGeometry(1440, 960)
    for (const i of cards) {
      expect(Math.abs(cardPose(i, { ...rest, roll: 0, intro: 0 }, g).x)).toBeLessThan(1)
      expect(cardPose(i, { ...rest, launch: 1 }, g).opacity).toBe(0)
    }
  })

  it('flips the front card over and back to where it began', () => {
    expect(frontCard(0)).toBe(0)
    expect(frontCard(-(Math.PI * 2) / CARD_COUNT)).toBe(1)
    expect(frontCard(Math.PI * 20 + (Math.PI * 2) / CARD_COUNT)).toBe(CARD_COUNT - 1)
    expect(flipTurn(FLIP_MS / 2)).toBeCloseTo(Math.PI)
    expect(flipTurn(FLIP_MS)).toBe(0)
  })

  it('settles a flick in either direction and never slows down during a launch', () => {
    expect(nextSpeed(-6, 10, 0)).toBeCloseTo(IDLE_SPEED, 3)
    expect(Math.abs(nextSpeed(6, 0.1, 0))).toBeLessThan(6)
    expect(nextSpeed(12, 0.016, 0.1)).toBe(12)
  })
})
