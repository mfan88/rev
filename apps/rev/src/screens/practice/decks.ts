/**
 * What a practice `deck` param names, and loading its items:
 * - `practice` (default): the course's practice deck
 * - `diagrams`: the diagram deck (photo grading)
 * - `section:<bank>:<section>`: one section of a final-exam bank, drilled in its own format
 * - `unit:<section>`: the practice deck's questions under one unit (a top-level course section)
 * The round key matches the web app's (`practice`, `practice-<section>` for the final bank),
 * so a round started on one continues on the other.
 */
import type { Client } from '@review/api'
import type { Item, Manifest } from '@review/schema'
import { liveItems, loadBank, loadDeck, loadManifest } from '@/lib/packs'
import { unitName, unitOf } from './lib/text'

export type DeckInfo = {
  /** Round state key on this device and the server. */
  key: string
  title: string
  items: Item[]
  manifest: Manifest
  /** Bank sections scored as "every true statement" force multi-select. */
  multiple?: boolean
  /** Section description (HTML) for the hub card. */
  description?: string
}

export function parseDeck(deck: string | undefined) {
  if (!deck || deck === 'practice') return { kind: 'practice' as const }
  if (deck === 'diagrams') return { kind: 'diagrams' as const }
  const m = /^section:([a-z0-9-]+):([a-z0-9-]+)$/.exec(deck)
  if (m) return { kind: 'section' as const, bank: m[1] as string, section: m[2] as string }
  const u = /^unit:([A-Za-z0-9_-]+)$/.exec(deck)
  if (u) return { kind: 'unit' as const, unit: u[1] as string }
  return { kind: 'practice' as const }
}

export const sectionDeck = (bank: string, section: string) => `section:${bank}:${section}`
export const unitDeck = (unit: string) => `unit:${unit}`

export async function loadDeckInfo(client: Client, code: string, deck?: string): Promise<DeckInfo> {
  const d = parseDeck(deck)
  const manifest = await loadManifest(client, code)
  if (d.kind === 'diagrams') {
    const items = liveItems(await loadDeck(client, code, 'diagrams'))
    return { key: 'diagrams', title: 'Diagrams', items, manifest }
  }
  if (d.kind === 'section') {
    const bank = await loadBank(client, code, d.bank)
    const sec = bank.sections.find((s) => s.id === d.section)
    if (!sec) throw new Error(`No section ${d.section} in ${bank.title}`)
    return {
      key: d.bank === 'final' ? `practice-${sec.id}` : `practice-${d.bank}-${sec.id}`,
      title: sec.title.replace(/^Section [A-Z] · /, ''),
      items: sec.items.filter((i) => !i.retired),
      manifest,
      multiple: sec.scoring === 'grid' ? true : undefined,
      description: sec.description,
    }
  }
  const items = liveItems(await loadDeck(client, code, 'practice'))
  if (d.kind === 'unit') {
    const u = unitOf(manifest, d.unit)
    if (!u) throw new Error(`No unit ${d.unit} in this course`)
    return {
      key: `practice-unit-${u.id}`,
      title: unitName(u),
      items: items.filter((i) => unitOf(manifest, i.docRef)?.id === u.id),
      manifest,
    }
  }
  return { key: 'practice', title: 'Practice', items, manifest }
}

/** "SE3309" → "SE 3309". */
export const formatCode = (code: string) => code.replace(/^([A-Z]+)(\d+)$/, '$1 $2')

/** The nav title: "SE 3309 · Databases". */
export const courseTitle = (code: string, manifest?: Manifest) =>
  manifest ? `${formatCode(code)} · ${manifest.title}` : formatCode(code)
