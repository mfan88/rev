/**
 * The landing's visual on the Mac: flashcards turning on a leaning ring around the word "rev",
 * passing behind and in front of it. React renders the cards once; a single animation frame loop
 * then writes their transforms, so nothing re-renders while it moves.
 */
import { type CSSProperties, type PointerEvent, useEffect, useLayoutEffect, useRef } from 'react'
import { useWindowDimensions } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { type Colors, fonts } from '@/theme/tokens'
import type { CardRingProps } from './card-ring'
import { FACES } from './faces'
import {
  CARD_COUNT,
  cardPose,
  easeOut,
  FLIP_MS,
  flipTurn,
  frontCard,
  IDLE_SPEED,
  INTRO_MS,
  LAUNCH_MS,
  nextSpeed,
  REST_PITCH,
  REST_ROLL,
  type RingGeometry,
  ringGeometry,
  WORD_LAYER,
} from './ring'

type ColorName = keyof Colors
type Look = { front: ColorName; ink: ColorName; back: ColorName; mark: ColorName }

/** Card colors against each field: brand green in light mode, near-black in dark mode. */
const LOOKS: Record<'light' | 'dark', Look[]> = {
  light: [
    { front: 'bgCanvas', ink: 'brandPrimary', back: 'codeKeyword', mark: 'brandPrimaryHover' },
    { front: 'codeString', ink: 'textPrimary', back: 'bgInverse', mark: 'codeString' },
    { front: 'bgCanvas', ink: 'textPrimary', back: 'codeKeyword', mark: 'brandPrimaryHover' },
    { front: 'codeKeyword', ink: 'textPrimary', back: 'bgCanvas', mark: 'brandPrimary' },
  ],
  dark: [
    { front: 'bgInverse', ink: 'textOnBrand', back: 'accentDefault', mark: 'textOnBrand' },
    { front: 'accentDefault', ink: 'textOnBrand', back: 'brandSubtle', mark: 'accentDefault' },
    { front: 'brandPrimary', ink: 'textOnBrand', back: 'accentDefault', mark: 'textOnBrand' },
    { front: 'brandOnSubtle', ink: 'textOnBrand', back: 'brandPrimary', mark: 'textOnBrand' },
  ],
}

/** Time between flips of the front card. */
const FLIP_EVERY_MS = 2800
/**
 * Browsers draw a moving layer once at its own size and then stretch it, which blurs near cards.
 * Cards are laid out this much larger and scaled back down.
 */
const DETAIL = 1.6
/** How far the pointer leans the ring, in radians from the middle of the window to its edge. */
const LEAN = { pitch: 0.09, roll: 0.05 }

type Motion = {
  spin: number
  speed: number
  pitch: number
  roll: number
  intro: number
  launch: number
  flip: { card: number; ms: number }
}

const cards = Array.from({ length: CARD_COUNT }, (_, i) => i)

export function CardRing({ launching, reducedMotion }: CardRingProps) {
  const { colors, dark } = useTheme()
  const { width, height } = useWindowDimensions()
  const cardEls = useRef<(HTMLDivElement | null)[]>([])
  const word = useRef<HTMLHeadingElement>(null)
  const veil = useRef<HTMLDivElement>(null)
  const motion = useRef<Motion>({
    spin: 0.12,
    speed: IDLE_SPEED,
    pitch: REST_PITCH,
    roll: REST_ROLL,
    intro: 0,
    launch: 0,
    flip: { card: 0, ms: FLIP_MS },
  })
  const pointer = useRef({ x: 0, y: 0 })
  const drag = useRef<{ id: number; x: number; at: number } | null>(null)
  const launched = useRef(launching)
  launched.current = launching

  const g = ringGeometry(width, height)
  const geometry = useRef(g)
  geometry.current = g

  // Before the first paint, and again for a new window size: place the cards without moving time.
  useLayoutEffect(() => {
    if (reducedMotion) {
      Object.assign(motion.current, {
        intro: INTRO_MS,
        pitch: REST_PITCH,
        roll: REST_ROLL,
        flip: { card: 0, ms: FLIP_MS },
      })
    }
    draw(motion.current, ringGeometry(width, height), cardEls.current, word.current, veil.current)
  }, [width, height, reducedMotion])

  useEffect(() => {
    if (reducedMotion) return
    let handle = 0
    let last: number | null = null
    const tick = (now: number) => {
      // A long gap (a busy or hidden window) continues where it stopped instead of jumping.
      const ms = last === null ? 0 : Math.min(50, now - last)
      last = now
      advance(motion.current, ms, launched.current, pointer.current, drag.current !== null)
      draw(motion.current, geometry.current, cardEls.current, word.current, veil.current)
      handle = requestAnimationFrame(tick)
    }
    const follow = () => {
      cancelAnimationFrame(handle)
      last = null
      if (!document.hidden) handle = requestAnimationFrame(tick)
    }
    const lean = (e: globalThis.PointerEvent) => {
      pointer.current = {
        x: (e.clientX / window.innerWidth) * 2 - 1,
        y: (e.clientY / window.innerHeight) * 2 - 1,
      }
    }
    follow()
    document.addEventListener('visibilitychange', follow)
    window.addEventListener('pointermove', lean)
    return () => {
      cancelAnimationFrame(handle)
      document.removeEventListener('visibilitychange', follow)
      window.removeEventListener('pointermove', lean)
    }
  }, [reducedMotion])

  const grab = (e: PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || launching || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, at: e.timeStamp }
    motion.current.speed = 0
  }
  const pull = (e: PointerEvent<HTMLDivElement>) => {
    const from = drag.current
    if (!from || from.id !== e.pointerId) return
    const turn = (e.clientX - from.x) / g.radius
    const seconds = Math.max(0.004, (e.timeStamp - from.at) / 1000)
    motion.current.spin += turn
    // Averaged over a few moves, so one jumpy event does not decide the flick.
    const speed = motion.current.speed * 0.6 + (turn / seconds) * 0.4
    motion.current.speed = Math.max(-9, Math.min(9, speed))
    drag.current = { id: e.pointerId, x: e.clientX, at: e.timeStamp }
  }
  const release = (e: PointerEvent<HTMLDivElement>) => {
    const from = drag.current
    if (!from || from.id !== e.pointerId) return
    // Held still before letting go: no flick.
    if (e.timeStamp - from.at > 80) motion.current.speed = 0
    drag.current = null
  }

  const field = dark ? colors.bgCanvas : colors.brandPrimary
  const looks = LOOKS[dark ? 'dark' : 'light']
  return (
    <div
      onPointerDown={grab}
      onPointerMove={pull}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      style={{
        ...styles.stage,
        cursor: reducedMotion ? 'default' : 'grab',
        perspective: g.perspective,
        WebkitPerspective: g.perspective,
      }}
    >
      <h1
        ref={word}
        style={{
          ...styles.word,
          color: dark ? colors.textPrimary : colors.textOnBrand,
          fontSize: g.word,
        }}
      >
        rev
      </h1>
      {cards.map((i) => {
        const look = looks[i % looks.length] as Look
        const w = g.cardWidth * DETAIL
        const h = g.cardHeight * DETAIL
        const box = { width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2 }
        const side = {
          ...styles.side,
          borderRadius: w * 0.1,
          boxShadow: `0 ${w * 0.08}px ${w * 0.3}px ${colors.shadow}59`,
        }
        return (
          <div
            key={i}
            aria-hidden
            ref={(el) => {
              cardEls.current[i] = el
            }}
            style={{ ...styles.card, ...box }}
          >
            <div style={{ ...side, backgroundColor: colors[look.front], color: colors[look.ink] }}>
              <svg viewBox="0 0 108 150" style={styles.art} aria-hidden="true">
                {FACES[i % FACES.length]?.art}
              </svg>
              <div style={{ ...styles.fog, backgroundColor: field }} />
            </div>
            <div
              style={{
                ...side,
                ...styles.back,
                backgroundColor: colors[look.back],
                color: colors[look.mark],
                fontSize: w * 0.24,
              }}
            >
              rev
              <div style={{ ...styles.fog, backgroundColor: field }} />
            </div>
          </div>
        )
      })}
      <div ref={veil} aria-hidden style={{ ...styles.veil, backgroundColor: colors.bgCanvas }} />
    </div>
  )
}

/** Moves time on by `ms`. */
function advance(
  m: Motion,
  ms: number,
  launching: boolean,
  pointer: { x: number; y: number },
  dragging: boolean,
) {
  const seconds = ms / 1000
  m.intro = Math.min(INTRO_MS, m.intro + ms)
  if (launching) m.launch = Math.min(1, m.launch + ms / LAUNCH_MS)
  if (!dragging || launching) {
    m.speed = nextSpeed(m.speed, seconds, m.launch)
    m.spin += m.speed * seconds
  }
  const ease = 1 - Math.exp(-seconds / 0.25)
  m.pitch += (REST_PITCH - pointer.y * LEAN.pitch - m.pitch) * ease
  m.roll += (REST_ROLL + pointer.x * LEAN.roll - m.roll) * ease
  if (m.intro < INTRO_MS) return
  m.flip.ms += ms
  if (m.flip.ms >= FLIP_EVERY_MS && !launching && !dragging) {
    m.flip = { card: frontCard(m.spin), ms: 0 }
  }
}

function draw(
  m: Motion,
  g: RingGeometry,
  els: (HTMLDivElement | null)[],
  word: HTMLHeadingElement | null,
  veil: HTMLDivElement | null,
) {
  els.forEach((el, i) => {
    if (!el) return
    const pose = cardPose(i, m, g)
    const flip = m.flip.card === i ? flipTurn(m.flip.ms) : 0
    // Lift the card out of the ring while it turns, so it clears its neighbors.
    const lift = Math.sin(flip) * g.cardHeight * 0.16
    el.style.transform =
      `translate3d(${pose.x.toFixed(2)}px,${(pose.y - lift).toFixed(2)}px,${pose.z.toFixed(2)}px) ` +
      `rotateZ(${m.roll.toFixed(4)}rad) rotateX(${m.pitch.toFixed(4)}rad) ` +
      `rotateY(${(pose.turn + flip).toFixed(4)}rad) scale(${1 / DETAIL})`
    el.style.visibility = pose.opacity > 0 ? 'visible' : 'hidden'
    el.style.opacity = pose.opacity.toFixed(3)
    el.style.zIndex = String(pose.layer)
    el.style.setProperty('--fog', pose.fog.toFixed(3))
  })
  if (word) {
    const p = easeOut(Math.min(1, m.intro / 700))
    const rise = (1 - p) * g.word * 0.12
    word.style.opacity = (p * (1 - m.launch ** 2)).toFixed(3)
    word.style.transform = `translate(-50%,-50%) translateY(${rise.toFixed(2)}px) scale(${(1 + 0.35 * m.launch ** 2).toFixed(4)})`
  }
  if (veil) veil.style.opacity = Math.max(0, m.launch * 2.5 - 1.5).toFixed(3)
}

/** Near cards hang below the word, so the whole ring sits a little above the window's middle. */
const MIDDLE = '45%'

const hiddenBack: CSSProperties = {
  backfaceVisibility: 'hidden',
  WebkitBackfaceVisibility: 'hidden',
}

const styles = {
  stage: {
    position: 'absolute',
    inset: 0,
    overflow: 'hidden',
    perspectiveOrigin: `50% ${MIDDLE}`,
    WebkitPerspectiveOrigin: `50% ${MIDDLE}`,
    touchAction: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
  },
  word: {
    position: 'absolute',
    left: '50%',
    top: MIDDLE,
    margin: 0,
    zIndex: WORD_LAYER,
    fontFamily: fonts.brand,
    fontWeight: 'normal',
    lineHeight: 1,
    // Sora's lowercase sits low in its line box: lift it so the letters are centered.
    paddingBottom: '0.14em',
    letterSpacing: '-0.045em',
    whiteSpace: 'nowrap',
  },
  card: {
    position: 'absolute',
    left: '50%',
    top: MIDDLE,
    transformStyle: 'preserve-3d',
    WebkitTransformStyle: 'preserve-3d',
    willChange: 'transform',
  },
  side: { ...hiddenBack, position: 'absolute', inset: 0, overflow: 'hidden' },
  back: {
    transform: 'rotateY(180deg)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: fonts.brand,
    letterSpacing: '-0.03em',
  },
  art: {
    width: '100%',
    height: '100%',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
  // Fades into the next screen's background as the cards leave.
  veil: { position: 'absolute', inset: 0, zIndex: WORD_LAYER * 2, pointerEvents: 'none' },
  fog: { position: 'absolute', inset: 0, opacity: 'var(--fog)' },
} satisfies Record<string, CSSProperties>
