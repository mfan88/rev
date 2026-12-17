import { describe, expect, it } from 'vitest'
import { search } from './match'

const packs = [
  {
    code: 'SE3309',
    entries: [
      {
        section: 'normal-forms',
        heading: 'Third normal form',
        text: 'No transitive dependencies.',
      },
      {
        section: 'sql',
        heading: 'Joins',
        text: 'A join may be used to reach normal form queries.',
      },
    ],
  },
  { code: 'SE3310', entries: [{ section: 'dfa', heading: 'DFA', text: 'Finite automata.' }] },
]

describe('search', () => {
  it('needs every word and ranks heading matches first', () => {
    const hits = search(packs, 'normal FORM')
    expect(hits.map((h) => h.section)).toEqual(['normal-forms', 'sql'])
    expect(hits[0]?.code).toBe('SE3309')
  })
  it('returns nothing for a blank query or no match', () => {
    expect(search(packs, '  ')).toEqual([])
    expect(search(packs, 'automata normal')).toEqual([])
  })
  it('cuts a snippet around the match', () => {
    const long = {
      section: 's',
      heading: 'h',
      text: `${'x'.repeat(200)} needle ${'y'.repeat(200)}`,
    }
    const [hit] = search([{ code: 'A', entries: [long] }], 'needle', 10, 60)
    expect(hit?.snippet.startsWith('…')).toBe(true)
    expect(hit?.snippet).toContain('needle')
    expect(hit?.snippet.endsWith('…')).toBe(true)
  })
})
