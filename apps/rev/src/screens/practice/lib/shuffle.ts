/** mulberry32 PRNG: deterministic numbers in [0, 1) for a 32-bit seed. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** FNV-1a 32-bit hash of a string, as an unsigned int (for seeding). */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

const PINNED = /\b(all|none|both|neither|any)\s+of\s+the\s+(above|these|preceding)\b/i

/**
 * Display order for options: a permutation of 0..options.length-1 where out[displayPos] = original index.
 * Options whose text (HTML tags stripped) matches an "of the above" phrase keep their original index position.
 * All other indices are Fisher-Yates shuffled among the remaining positions.
 */
export function optionOrder(options: readonly string[], rnd: () => number = Math.random): number[] {
  const out: number[] = new Array<number>(options.length)
  const free: number[] = []
  options.forEach((text, i) => {
    if (PINNED.test(text.replace(/<[^>]*>/g, ''))) out[i] = i
    else free.push(i)
  })
  const ids = free.slice()
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    const tmp = ids[i] as number
    ids[i] = ids[j] as number
    ids[j] = tmp
  }
  let k = 0
  for (const pos of free) out[pos] = ids[k++] as number
  return out
}
