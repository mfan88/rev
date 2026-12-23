/**
 * The landing screen's ring of flashcards: where each card is, which way it faces and whether it
 * passes behind or in front of the word. Pure math in CSS conventions (x right, y down, z towards
 * the viewer, angles in radians), so it runs under Vitest.
 */

export type RingGeometry = {
  radius: number
  cardWidth: number
  cardHeight: number
  /** Font size of the word in the middle. */
  word: number
  /** CSS perspective distance. */
  perspective: number
}

export type RingFrame = {
  /** How far the ring has turned. */
  spin: number
  /** Lean towards the viewer (negative: seen from above) and to the side. */
  pitch: number
  roll: number
  /** Milliseconds since the cards started to leave the deck. */
  intro: number
  /** 0 at rest, 1 when every card has flown past the viewer. */
  launch: number
}

export type CardPose = {
  x: number
  y: number
  z: number
  /** Turn around the card's own upright axis, before the ring's lean. */
  turn: number
  opacity: number
  /** How much of the background color covers the card: 0 at the front, most at the back. */
  fog: number
  /** Stacking order; the word sits at `WORD_LAYER`. */
  layer: number
}

export const CARD_COUNT = 16
export const WORD_LAYER = 5000
export const REST_PITCH = -0.29
export const REST_ROLL = -0.15
/** Idle turning speed, radians per second. */
export const IDLE_SPEED = 0.17
export const LAUNCH_MS = 600

const TAU = Math.PI * 2
const DEAL_STAGGER_MS = 35
const DEAL_MS = 680
export const INTRO_MS = DEAL_STAGGER_MS * (CARD_COUNT - 1) + DEAL_MS

const FLIP_TURN_MS = 480
const FLIP_HOLD_MS = 900
export const FLIP_MS = FLIP_TURN_MS * 2 + FLIP_HOLD_MS

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))
const mix = (a: number, b: number, p: number) => a + (b - a) * p
export const easeInOut = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2)
export const easeOut = (p: number) => 1 - (1 - p) ** 3

/** Sizes that keep the ring and the word inside a window. */
export function ringGeometry(width: number, height: number): RingGeometry {
  const radius = Math.min(width * 0.41, height * 0.62)
  return {
    radius,
    cardWidth: radius * 0.27,
    cardHeight: radius * 0.375,
    word: radius * 0.84,
    perspective: radius * 3.1,
  }
}

/** An angle as its equivalent in (-π, π]; 0 faces the viewer. */
export function wrapAngle(a: number): number {
  const r = ((a % TAU) + TAU) % TAU
  return r > Math.PI ? r - TAU : r
}

const slotAngle = (index: number) => wrapAngle((index / CARD_COUNT) * TAU)

/** A card's own share of the deal, 0 in the deck to 1 in its slot. The farthest slots go first. */
export function dealt(index: number, intro: number): number {
  const order =
    CARD_COUNT - 1 - (index <= CARD_COUNT / 2 ? index * 2 : (CARD_COUNT - index) * 2 + 1)
  return easeInOut(clamp01((intro - Math.max(0, order) * DEAL_STAGGER_MS) / DEAL_MS))
}

export function cardPose(index: number, frame: RingFrame, g: RingGeometry): CardPose {
  const { spin, pitch, roll, intro, launch } = frame
  const p = dealt(index, intro)
  const angle = slotAngle(index) * p + spin
  // Dealt cards reach full radius halfway round, so they clear the word's sides.
  const radius = g.radius * mix(0.45, 1, clamp01(p * 2)) * (1 + 1.1 * launch ** 2)
  const flatX = radius * Math.sin(angle)
  const flatZ = radius * Math.cos(angle)
  // In the deck each card sits a little above the next, like a real stack.
  const flatY = (1 - p) * (index - CARD_COUNT / 2) * g.cardHeight * -0.012

  // rotateX(pitch), then rotateZ(roll): the same order as the CSS transform.
  const y1 = flatY * Math.cos(pitch) - flatZ * Math.sin(pitch)
  const z = flatY * Math.sin(pitch) + flatZ * Math.cos(pitch) + launch ** 3 * g.perspective * 1.25
  const x = flatX * Math.cos(roll) - y1 * Math.sin(roll)
  const y = flatX * Math.sin(roll) + y1 * Math.cos(roll)

  // A card at the viewer's eye would fill the window: fade it out just before.
  const near = clamp01((0.86 * g.perspective - z) / (0.22 * g.perspective))
  return {
    x,
    y,
    z,
    turn: angle,
    // The far cards never reach the viewer in time: they fade over the last fifth of the launch.
    opacity: near * clamp01((1 - launch) * 5),
    // The deck appears out of the background; fading its opacity would show the cards inside it.
    fog: Math.max(1 - clamp01(intro / 200), 0.4 * clamp01((1 - flatZ / radius) / 2) * (1 - launch)),
    layer: WORD_LAYER + (z >= 0 ? 1 + Math.round(z) : Math.round(z)),
  }
}

/** Extra turn of a card being flipped: over to its back, a pause, and back again. */
export function flipTurn(ms: number): number {
  if (ms <= 0 || ms >= FLIP_MS) return 0
  const back = ms - FLIP_TURN_MS - FLIP_HOLD_MS
  return (
    Math.PI *
    (back > 0 ? 1 - easeInOut(back / FLIP_TURN_MS) : easeInOut(clamp01(ms / FLIP_TURN_MS)))
  )
}

/** The card nearest the viewer at this spin. */
export const frontCard = (spin: number) =>
  ((Math.round((-spin / TAU) * CARD_COUNT) % CARD_COUNT) + CARD_COUNT) % CARD_COUNT

/** The next turning speed: a flick settles back to the idle speed; a launch revs it up. */
export function nextSpeed(speed: number, seconds: number, launch: number): number {
  if (launch > 0) return Math.max(speed, mix(IDLE_SPEED, 9, launch))
  return IDLE_SPEED + (speed - IDLE_SPEED) * Math.exp(-seconds / 0.9)
}
