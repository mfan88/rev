/**
 * Line drawings for the landing's flashcards (web only). Each fills a 108 × 150 card and draws in
 * `currentColor`, so a card's colors stay with the card.
 */
import type { ReactNode } from 'react'

const Dot = ({ x, y, r = 3.5 }: { x: number; y: number; r?: number }) => (
  <circle cx={x} cy={y} r={r} fill="currentColor" stroke="none" />
)

const wave = (() => {
  let d = ''
  for (let x = 12; x <= 96; x += 1.5) {
    const u = (x - 54) / 17
    const y = 72 - 34 * Math.exp(-(u * u) / 1.6) * Math.cos((x - 54) * 0.52)
    d += `${d ? 'L' : 'M'}${x} ${y.toFixed(1)}`
  }
  return d
})()

const bell = (() => {
  let d = ''
  for (let x = 14; x <= 94; x += 2) {
    const u = (x - 54) / 15
    d += `${d ? 'L' : 'M'}${x} ${(104 - 62 * Math.exp(-(u * u) / 2)).toFixed(1)}`
  }
  return d
})()

export const FACES: { name: string; art: ReactNode }[] = [
  {
    name: 'wave packet',
    art: (
      <>
        <path d="M12 72H96" opacity={0.35} />
        <path d={wave} />
        <path d="M46 122h16M57 117l5 5-5 5" />
      </>
    ),
  },
  {
    name: 'state machine',
    art: (
      <>
        <circle cx={32} cy={50} r={14} />
        <circle cx={76} cy={50} r={14} />
        <circle cx={54} cy={104} r={14} />
        <circle cx={54} cy={104} r={9.5} />
        <path d="M46 50h15M57 46l4.5 4-4.5 4M37 63l10 25M42.5 84.5l4.7 4 1.3-6M71 63l-10 25M60 82.5l1 5.7 5-3.7" />
        <path d="M24 38c-6-20 22-20 16 0M43.5 33.5l-3.8 4.7-3.7-4.7" />
      </>
    ),
  },
  {
    name: 'Bloch sphere',
    art: (
      <>
        <circle cx={54} cy={75} r={38} />
        <ellipse cx={54} cy={75} rx={38} ry={11} opacity={0.45} />
        <path d="M54 113V30M50.5 34.5L54 29l3.5 5.5" opacity={0.45} />
        <path d="M54 75L77 51" strokeWidth={3} />
        <Dot x={78} y={50} r={4.5} />
        <Dot x={54} y={75} r={2.5} />
      </>
    ),
  },
  {
    name: 'bell curve',
    art: (
      <>
        <path d="M54 42V104M39 66.4V104M69 66.4V104" opacity={0.4} strokeDasharray="3 4" />
        <path d={bell} />
        <path d="M12 104H96" />
      </>
    ),
  },
  {
    name: 'tree',
    art: (
      <>
        <path d="M54 40L32 72M54 40l22 32M32 72l-12 34M32 72l12 34M76 72l-12 34M76 72l12 34" />
        <Dot x={54} y={38} r={7} />
        <Dot x={32} y={72} r={6} />
        <Dot x={76} y={72} r={6} />
        <Dot x={20} y={107} r={5} />
        <Dot x={44} y={107} r={5} />
        <Dot x={64} y={107} r={5} />
        <Dot x={88} y={107} r={5} />
      </>
    ),
  },
  {
    name: 'quantum circuit',
    art: (
      <>
        <path d="M10 46h13M43 46h55M10 76h88M10 106h54M84 106h14" />
        <rect x={23} y={36} width={20} height={20} rx={3} />
        <path d="M29 41v10M37 41v10M29 46h8" />
        <path d="M56 46v37" />
        <Dot x={56} y={46} r={4} />
        <circle cx={56} cy={76} r={7} />
        <rect x={64} y={96} width={20} height={20} rx={3} />
        <path d="M68 110a6 6 0 0 1 12 0M74 110l4-7" />
      </>
    ),
  },
  {
    name: 'integral',
    art: (
      <>
        <path d="M22 100V34M22 100H92" opacity={0.45} />
        <path d="M22 88C40 86 42 46 60 48S78 66 92 38" />
        <path d="M40 100V71M48 100V55M56 100V48M64 100V48.5M72 100V54" opacity={0.6} />
      </>
    ),
  },
  {
    name: 'network',
    art: (
      <>
        <path d="M54 75L26 48M54 75l30-22M54 75l-30 24M54 75l24 32M26 48l58 5M24 99l54 8M84 53l-6 54" />
        <Dot x={54} y={75} r={8} />
        <Dot x={26} y={48} r={5} />
        <Dot x={84} y={53} r={5} />
        <Dot x={24} y={99} r={5} />
        <Dot x={78} y={107} r={5} />
      </>
    ),
  },
]
