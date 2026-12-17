/**
 * Plain-text helpers for pack HTML in places that take a string (Quiz/Option, chips, cloze
 * text), plus labels for the practice title row.
 */
import type { DocSection, Item, Manifest } from '@review/schema'
import { texToText } from './tex'

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rarr: '→',
  larr: '←',
  harr: '↔',
  le: '≤',
  ge: '≥',
  ne: '≠',
  times: '×',
  minus: '−',
  hellip: '…',
  mdash: '—',
  ndash: '–',
}

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? Number.parseInt(e.slice(2), 16) : Number(e.slice(1))
      return Number.isFinite(n) ? String.fromCodePoint(n) : m
    }
    return ENTITIES[e.toLowerCase()] ?? m
  })
}

/**
 * Prerendered KaTeX in an HTML fragment as plain text from its TeX source, with `pad` on each side;
 * the rest is left as is. Without this, stripping tags prints the formula three times (MathML, TeX, HTML).
 */
export function mathToText(html: string, pad = ''): string {
  const write = (_m: string, tex: string) => `${pad}${texToText(decodeEntities(tex.trim()))}${pad}`
  return (
    html
      // Fill-in-the-blank text: HTML-only KaTeX with its source in data-tex, ended by <!--/katex-->.
      .replace(/<span class="katex(?:-display)?" data-tex="([^"]*)">[\s\S]*?<!--\/katex-->/g, write)
      .replace(
        /<span class="katex(?:-display)?">[\s\S]*?<annotation encoding="application\/x-tex">([\s\S]*?)<\/annotation>[\s\S]*?<\/span><\/span><\/span>(?:<\/span>)?/g,
        write,
      )
  )
}

/**
 * Text of an HTML fragment. Prerendered KaTeX becomes readable text from its TeX source (the MathML
 * and HTML copies would otherwise print the formula twice); `<br>` and block ends become spaces.
 * Diagrams (`<img>`/`<picture>`) leave nothing but their alt text.
 */
export function htmlToText(html: string): string {
  const text = mathToText(html, ' ')
    .replace(/<img\b[^>]*\balt="([^"]*)"[^>]*>/gi, ' [$1] ')
    .replace(/<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h\d|tr)>/gi, ' ')
    .replace(/<[^>]*>/g, '')
  return decodeEntities(text).replace(/\s+/g, ' ').trim()
}

/** First `n` characters of an item prompt, for lists. */
export function snippet(html: string, n = 90): string {
  const t = htmlToText(html)
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t
}

export const TYPE_LABEL: Record<Item['type'], string> = {
  mcq: 'Multiple choice',
  short: 'Short answer',
  order: 'Ordering',
  cloze: 'Fill in the blanks',
  grid: 'True statements',
  problem: 'Problem',
  diagram: 'Diagram',
}

export function typeLabel(item: Item): string {
  if (item.type === 'mcq' && item.answer.length > 1) return 'Select all that apply'
  return TYPE_LABEL[item.type]
}

/** Where an item sits in the course: its top-level unit and its own section title. */
export function placeOf(
  manifest: Pick<Manifest, 'sections'> | undefined,
  docRef: string | undefined,
): { unit?: string; title?: string } {
  if (!manifest || !docRef) return {}
  type Top = { n: number; s: DocSection }
  const walk = (list: DocSection[], top?: Top): { top: Top; s: DocSection } | undefined => {
    for (const [i, s] of list.entries()) {
      const t = top ?? { n: i + 1, s }
      if (s.id === docRef) return { top: t, s }
      const hit = walk(s.children ?? [], t)
      if (hit) return hit
    }
    return undefined
  }
  const hit = walk(manifest.sections.filter((s) => !s.retired))
  if (!hit) return {}
  const unit = `UNIT ${String(hit.top.n).padStart(2, '0')} · ${hit.top.s.title.toUpperCase()}`
  return { unit, title: hit.s.title }
}

/** A top-level section of the course and its number, as `placeOf` counts them. */
export type Unit = { id: string; n: number; title: string }

/** The live top-level sections, numbered from 1 in course order (retired ones are skipped). */
export function unitsOf(manifest: Pick<Manifest, 'sections'>): Unit[] {
  return manifest.sections
    .filter((s) => !s.retired)
    .map((s, i) => ({ id: s.id, n: i + 1, title: s.title }))
}

/** "Unit 02 · Normalization": a unit's name in a list row or a page eyebrow. */
export const unitName = (u: Unit) => `Unit ${String(u.n).padStart(2, '0')} · ${u.title}`

/** The unit an item's `docRef` sits under, at any depth; undefined if it has none or it is gone. */
export function unitOf(
  manifest: Pick<Manifest, 'sections'>,
  docRef: string | undefined,
): Unit | undefined {
  if (!docRef) return undefined
  const has = (s: DocSection): boolean => s.id === docRef || (s.children ?? []).some((c) => has(c))
  const live = manifest.sections.filter((s) => !s.retired)
  const i = live.findIndex(has)
  const s = live[i]
  return s ? { id: s.id, n: i + 1, title: s.title } : undefined
}

/** The items under each unit that has any, in course order. Items with no unit are left out. */
export function itemsByUnit(
  manifest: Pick<Manifest, 'sections'>,
  items: Item[],
): (Unit & { items: Item[] })[] {
  const by = new Map<string, Item[]>()
  for (const item of items) {
    const u = unitOf(manifest, item.docRef)
    if (u) by.set(u.id, [...(by.get(u.id) ?? []), item])
  }
  return unitsOf(manifest).flatMap((u) => {
    const its = by.get(u.id)
    return its ? [{ ...u, items: its }] : []
  })
}

/** mm:ss, or h:mm:ss past an hour. */
export function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

/** Cloze text split into literal runs and blank indices: "a {{0}} b" → ['a ', 0, ' b']. */
export function clozeParts(text: string): (string | number)[] {
  const out: (string | number)[] = []
  let last = 0
  for (const m of text.matchAll(/\{\{(\d+)\}\}/g)) {
    const at = m.index ?? 0
    if (at > last) out.push(text.slice(last, at))
    out.push(Number(m[1]))
    last = at + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}
