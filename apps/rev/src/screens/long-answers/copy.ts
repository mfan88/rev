/**
 * Plain-text copies of long answers for notes, and the clipboard. Long answers are desktop-only
 * here, where the app is a web page, so the browser clipboard is enough.
 */
import { mathToText } from '../practice/lib/text'
import type { LongAnswer } from './collect'

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#39': "'",
  apos: "'",
  nbsp: ' ',
}

/** Pack HTML to readable text: block ends become line breaks, tags go, entities decode. */
export function htmlToText(html: string): string {
  return mathToText(html)
    .replace(/<(script|style|annotation)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|pre|tr|table|ul|ol|blockquote)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
      if (ENTITIES[e]) return ENTITIES[e]
      if (e[0] === '#') {
        const n =
          e[1] === 'x' || e[1] === 'X' ? Number.parseInt(e.slice(2), 16) : Number(e.slice(1))
        return Number.isFinite(n) ? String.fromCodePoint(n) : m
      }
      return m
    })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** One answer: "Q1 · kind", the question, then the model answer. */
export function answerText(n: number, a: LongAnswer): string {
  return [
    `Q${n} · ${a.item.kind}`,
    htmlToText(a.item.prompt),
    'Model answer:',
    htmlToText(a.item.solution),
  ].join('\n\n')
}

/** Every answer, separated by rules, under a heading. */
export function notesText(title: string, answers: LongAnswer[]): string {
  return [`# ${title}`, ...answers.map((a, i) => answerText(i + 1, a))].join('\n\n---\n\n')
}

/** Resolves false when there is no clipboard or the browser refuses. */
export async function copyText(text: string): Promise<boolean> {
  const clip = (globalThis as { navigator?: { clipboard?: Clipboard } }).navigator?.clipboard
  if (!clip) return false
  try {
    await clip.writeText(text)
    return true
  } catch {
    return false
  }
}
