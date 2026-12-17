/**
 * Course packs from the server (`/packs/...`), the same files the web app reads. Kept in memory
 * per session; the offline disk cache (POO-113) replaces `cache` without changing these calls.
 */
import type { Client } from '@review/api'
import type { Bank, CourseIndex, Deck, Exam, Item, Manifest, SearchEntry } from '@review/schema'

const cache = new Map<string, Promise<unknown>>()

function get<T>(client: Client, key: string, as: 'json' | 'text' = 'json'): Promise<T> {
  const hit = cache.get(key)
  if (hit) return hit as Promise<T>
  const p = client.pack(key).then((f) => {
    if (f.notModified) throw new Error(`unexpected 304 for ${key}`)
    return as === 'json' ? f.body.json() : f.body.text()
  })
  p.catch(() => cache.delete(key))
  cache.set(key, p)
  return p as Promise<T>
}

export const clearPackCache = () => cache.clear()

export const loadIndex = (c: Client) => get<CourseIndex>(c, 'index.json')
export const loadManifest = (c: Client, code: string) => get<Manifest>(c, `${code}/manifest.json`)
/** A Learn section's HTML. */
export const loadDoc = (c: Client, code: string, section: string) =>
  get<string>(c, `${code}/docs/${section}.html`, 'text')
export const loadDeck = (c: Client, code: string, kind: 'cards' | 'practice' | 'diagrams') =>
  get<Deck>(c, `${code}/${kind}.json`)
export const loadExam = (c: Client, code: string, id: string) =>
  get<Exam>(c, `${code}/exams/${id}.json`)
export const loadBank = (c: Client, code: string, id: string) =>
  get<Bank>(c, `${code}/banks/${id}.json`)
export const loadSearch = (c: Client, code: string) => get<SearchEntry[]>(c, `${code}/search.json`)
export const liveItems = (deck: Deck): Item[] => deck.items.filter((i) => !i.retired)
