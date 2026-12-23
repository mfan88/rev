/** The boot log as data: what each console line says and when it types. Pure. */
import { OWNER } from '../home/courses'
import { bitmap } from './glyphs'
import type { BootFacts } from './menu'

/** From launch until the console gives way to the menu. */
export const BOOT_MS = 2300
/** The console narrowing to its column while the page appears. */
export const HANDOFF_MS = 520

type LineKind = 'command' | 'prompt' | 'bar' | 'text' | 'banner' | 'art'
export type BootLine = {
  kind: LineKind
  text: string
  /** Typed after the text, as a code comment. */
  comment?: string
}
type Step = { kind: LineKind; text: string; at: number; ms: number; fact?: keyof BootFacts }

/** When the progress bar fills. */
const LOADING = { at: 850, ms: 560 }
/** How full the progress bar is at `t`, from 0 to 1. */
export const loaded = (t: number) => Math.min(1, Math.max(0, (t - LOADING.at) / LOADING.ms))

const CELLS = 18
const LOAD_PAD = 17

/** The pixels of "rev": lowercase, so the two rows above it are empty. */
export const MARK = bitmap('rev').slice(2)

/** "rev" as rows of dots and blocks, printed last. A character is half as wide as a line is tall. */
const ART = MARK.map((row) => row.map((on) => (on ? '##' : '..')).join(''))

const script = (paired: boolean): Step[] => [
  ...(paired
    ? [
        { kind: 'command', text: 'LOAD courses', at: 110, ms: 100, fact: 'courses' } as const,
        { kind: 'command', text: 'LOAD progress', at: 230, ms: 100, fact: 'progress' } as const,
        {
          kind: 'command',
          text: 'LOAD assignments',
          at: 350,
          ms: 100,
          fact: 'assignments',
        } as const,
        { kind: 'command', text: 'LOAD exams', at: 470, ms: 100, fact: 'exams' } as const,
      ]
    : [{ kind: 'command', text: 'LOAD pairing', at: 100, ms: 400 } as const]),
  { kind: 'text', text: '', at: 620, ms: 0 },
  { kind: 'prompt', text: '>>>', at: 640, ms: 0 },
  { kind: 'command', text: 'MOUNT quick_menu', at: 660, ms: 170 },
  { kind: 'bar', text: '', ...LOADING },
  { kind: 'text', text: '', at: 1430, ms: 0 },
  { kind: 'prompt', text: '>>>', at: 1440, ms: 0 },
  { kind: 'text', text: 'Boot complete', at: 1460, ms: 110 },
  { kind: 'text', text: 'Exit code 0', at: 1580, ms: 90 },
  { kind: 'text', text: '', at: 1680, ms: 0 },
  {
    kind: 'banner',
    text: paired ? `WELCOME BACK, ${OWNER.toUpperCase()}` : 'WELCOME TO REV',
    at: 1700,
    ms: 180,
  },
  { kind: 'text', text: '', at: 1890, ms: 0 },
  ...ART.map((text, i) => ({ kind: 'art', text, at: 1900 + i * 30, ms: 30 }) as const),
]

/** `[########----------]  44%` for a share from 0 to 1. */
export function progressBar(share: number): string {
  const p = Math.min(1, Math.max(0, share))
  const full = Math.round(p * CELLS)
  return `[${'#'.repeat(full)}${'-'.repeat(CELLS - full)}] ${String(Math.round(p * 100)).padStart(3)}%`
}

/**
 * The console `t` ms after launch. A comment appears once its line is typed and its value is known,
 * so a late value fills in later and a missing one shows nothing.
 */
export function bootLines(t: number, facts: BootFacts, paired: boolean): BootLine[] {
  return script(paired)
    .filter((s) => t >= s.at)
    .map((s) => {
      const share = s.ms ? Math.min(1, (t - s.at) / s.ms) : 1
      if (s.kind === 'bar') return { kind: s.kind, text: progressBar(share) }
      const text = s.text.slice(0, Math.ceil(s.text.length * share))
      const fact = !paired && s.at === 100 ? 'not paired' : s.fact && facts[s.fact]
      return share === 1 && fact
        ? { kind: s.kind, text: text.padEnd(LOAD_PAD), comment: `// ${fact}` }
        : { kind: s.kind, text }
    })
}
