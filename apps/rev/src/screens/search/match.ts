import type { SearchEntry } from '@review/schema'

export type Hit = SearchEntry & { code: string; snippet: string; score: number }

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')

/**
 * Entries holding every word of the query, best first: heading matches outrank body matches.
 * The snippet is about `width` characters of text around the first match.
 */
export function search(
  packs: { code: string; entries: SearchEntry[] }[],
  query: string,
  limit = 60,
  width = 120,
): Hit[] {
  const words = norm(query).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const hits: Hit[] = []
  for (const { code, entries } of packs) {
    for (const e of entries) {
      const h = norm(e.heading)
      const t = norm(e.text)
      if (!words.every((w) => h.includes(w) || t.includes(w))) continue
      const score = words.reduce((n, w) => n + (h.includes(w) ? 3 : 0) + (t.includes(w) ? 1 : 0), 0)
      const at = Math.max(0, t.indexOf(words[0] ?? ''))
      const from = Math.max(0, at - width / 3)
      const cut = e.text.slice(from, from + width).trim()
      const snippet = `${from > 0 ? '…' : ''}${cut}${from + width < e.text.length ? '…' : ''}`
      hits.push({ ...e, code, snippet, score })
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit)
}
