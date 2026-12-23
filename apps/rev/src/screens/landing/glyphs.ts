/**
 * The landing's own pixel lettering: a 5 by 7 bitmap per character, plus the layout and the
 * scramble that decodes into the headline. Pure; `headline.tsx` draws the result.
 */
const ROWS = 7
const COLS = 5

/** Seven rows of five bits, top to bottom. */
const TABLE: Record<string, string> = {
  A: '01110 10001 10001 11111 10001 10001 10001',
  B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110',
  D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111',
  F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01110',
  H: '10001 10001 10001 11111 10001 10001 10001',
  I: '11111 00100 00100 00100 00100 00100 11111',
  J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001',
  L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001',
  N: '10001 11001 11001 10101 10011 10011 10001',
  O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101',
  R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 11011 10001',
  X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100',
  Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110',
  1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00110 01000 10000 11111',
  3: '11110 00001 00001 01110 00001 00001 11110',
  4: '00010 00110 01010 10010 11111 00010 00010',
  5: '11111 10000 11110 00001 00001 10001 01110',
  6: '01110 10000 10000 11110 10001 10001 01110',
  7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00001 01110',
  "'": '00100 00100 01000 00000 00000 00000 00000',
  ',': '00000 00000 00000 00000 00100 00100 01000',
  '?': '01110 10001 00001 00110 00100 00000 00100',
  r: '00000 00000 10110 11001 10000 10000 10000',
  e: '00000 00000 01110 10001 11111 10000 01110',
  v: '00000 00000 10001 10001 10001 01010 00100',
}
const SCRAMBLE = 'ABCDEFGHJKLMNPQRSTUVXYZ023456789'

const rowsOf = (ch: string) => TABLE[ch]?.split(' ').map((r) => [...r].map((b) => b === '1'))

/** The text as rows of on/off pixels, one blank column between characters. */
export function bitmap(text: string): boolean[][] {
  const glyphs = [...text].map(rowsOf)
  return Array.from({ length: ROWS }, (_, y) =>
    glyphs.flatMap((g, i) => [
      ...(i ? [false] : []),
      ...(g?.[y] ?? Array.from({ length: COLS }, () => false)),
    ]),
  )
}

const widthOf = (chars: number) => chars * (COLS + 1) - 1
/** Blank pixel rows between lines of text. */
export const LINE_GAP = 3
const heightOf = (lines: number) => lines * (ROWS + LINE_GAP) - LINE_GAP

/** Every way to break words into at most `max` lines. */
function breaks(words: string[], max: number): string[][] {
  if (!words.length) return [[]]
  if (max === 1) return [[words.join(' ')]]
  return words.flatMap((_, i) =>
    breaks(words.slice(i + 1), max - 1).map((rest) => [words.slice(0, i + 1).join(' '), ...rest]),
  )
}

/** The line breaks (up to two lines) that give the largest whole-pixel cell in a box. */
export function fit(text: string, width: number, height: number, maxCell: number) {
  let best = { lines: [text], cell: 1 }
  for (const lines of breaks(text.split(' '), 2)) {
    const w = widthOf(Math.max(...lines.map((l) => l.length)))
    const cell = Math.floor(Math.min(width / w, height / heightOf(lines.length), maxCell))
    if (cell > best.cell || (cell === best.cell && lines.length < best.lines.length))
      best = { lines, cell }
  }
  return { ...best, width: (l: string) => widthOf(l.length), height: heightOf(best.lines.length) }
}

const SETTLE_START = 160
const SETTLE_STEP = 42
const FLICKER = 55
/** When the last character of a text has settled. */
export const decodeMs = (text: string) => SETTLE_START + text.length * SETTLE_STEP

/** The text `t` ms into decoding: characters settle left to right, the rest are random glyphs. */
export function decode(text: string, t: number): string {
  const tick = Math.floor(t / FLICKER)
  return [...text]
    .map((ch, i) => {
      if (ch === ' ' || t >= SETTLE_START + i * SETTLE_STEP) return ch
      return SCRAMBLE[(i * 31 + tick * 17 + ((i * tick) % 7) * 5) % SCRAMBLE.length]
    })
    .join('')
}
