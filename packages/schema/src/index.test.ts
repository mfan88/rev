import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  Bank,
  CourseIndex,
  CourseSummary,
  Deck,
  DiagramRubric,
  Exam,
  Manifest,
  SearchEntry,
  v,
} from './index.ts'

const root = join(import.meta.dirname, '../fixtures/packs')
const read = (p: string) => JSON.parse(readFileSync(join(root, p), 'utf8'))

describe('sample pack fixture', () => {
  it('index, manifest and decks parse', () => {
    v.parse(CourseIndex, read('index.json'))
    const m = v.parse(Manifest, read('DEMO101/manifest.json'))
    for (const f of ['cards', 'practice', 'diagrams']) v.parse(Deck, read(`DEMO101/${f}.json`))
    for (const e of m.exams) v.parse(Exam, read(`DEMO101/exams/${e.id}.json`))
    for (const b of m.banks ?? []) v.parse(Bank, read(`DEMO101/banks/${b.id}.json`))
    v.parse(v.array(SearchEntry), read('DEMO101/search.json'))
    v.parse(v.array(DiagramRubric), read('DEMO101/agent/rubrics.json'))
  })

  it('every leaf doc section has an html file', () => {
    const m = v.parse(Manifest, read('DEMO101/manifest.json'))
    const files = new Set(readdirSync(join(root, 'DEMO101/docs')))
    const leaves = (s: typeof m.sections): string[] =>
      s.flatMap((x) => (x.children?.length ? leaves(x.children) : [x.id]))
    for (const id of leaves(m.sections)) expect(files.has(`${id}.html`)).toBe(true)
  })

  it('rejects an mcq with no answer', () => {
    const bad = {
      version: 1,
      items: [{ id: 'x', type: 'mcq', prompt: '', options: ['a', 'b'], answer: [] }],
    }
    expect(v.safeParse(Deck, bad).success).toBe(false)
  })
})

describe('question banks', () => {
  const mcq = (id: string) => ({ id, type: 'mcq', prompt: id, options: ['a', 'b'], answer: [0] })
  const bank = {
    version: 1,
    id: 'final',
    title: 'Final Exam',
    durationMin: 180,
    intro: '<p>Rules</p>',
    sections: [
      {
        id: 'a',
        title: 'Section A',
        description: '<p>Grid</p>',
        draw: 2,
        marks: 4,
        minutes: 30,
        scoring: 'grid',
        items: [mcq('a1'), mcq('a2'), mcq('a3')],
      },
      { id: 'd', title: 'Section D', draw: 1, marks: 10, items: [] },
    ],
  }

  it('parses a bank and a manifest that lists it', () => {
    expect(v.parse(Bank, bank).sections[0]?.scoring).toBe('grid')
    const m = v.parse(Manifest, read('DEMO101/manifest.json'))
    const withBank = v.parse(Manifest, {
      ...m,
      banks: [{ id: 'final', title: 'Final Exam', durationMin: 180 }],
    })
    expect(withBank.banks?.[0]?.id).toBe('final')
    const summary = v.parse(CourseIndex, read('index.json')).courses[0]
    expect(
      v.parse(CourseSummary, { ...summary, counts: { ...summary?.counts, banks: 1 } }).counts.banks,
    ).toBe(1)
  })

  it('rejects an unknown scoring mode and a bank section without draw', () => {
    const badScoring = { ...bank, sections: [{ ...bank.sections[0], scoring: 'half' }] }
    expect(v.safeParse(Bank, badScoring).success).toBe(false)
    const { draw: _, ...noDraw } = bank.sections[0] as Record<string, unknown>
    expect(v.safeParse(Bank, { ...bank, sections: [noDraw] }).success).toBe(false)
  })

  it('accepts exams with and without section marks', () => {
    const base = { version: 1, id: 'm', title: 'M', durationMin: 10 }
    expect(v.safeParse(Exam, { ...base, sections: [{ title: 'A', items: [] }] }).success).toBe(true)
    const marked = {
      ...base,
      sections: [
        { title: 'B', marks: 2, scoring: 'cells', minutes: 5, description: 'x', items: [] },
      ],
    }
    expect(v.parse(Exam, marked).sections[0]?.marks).toBe(2)
  })

  it('T12: Bank accepts item difficulty and valid mixes, rejects bad ones, and parses without mixes', () => {
    const withItems = (items: unknown[]) => ({
      ...bank,
      sections: [{ ...bank.sections[0], items }, bank.sections[1]],
    })
    for (const difficulty of ['easy', 'medium', 'hard']) {
      expect(v.safeParse(Bank, withItems([{ ...mcq('a1'), difficulty }])).success).toBe(true)
    }
    const mix = { id: 'hard-heavy', label: 'Hard', weights: { hard: 3, medium: 1 } }
    expect(v.safeParse(Bank, { ...bank, mixes: [mix] }).success).toBe(true)
    expect(v.safeParse(Bank, bank).success).toBe(true)
    expect(v.safeParse(Bank, withItems([{ ...mcq('a1'), difficulty: 'extreme' }])).success).toBe(
      false,
    )
    expect(v.safeParse(Bank, { ...bank, mixes: [{ ...mix, id: 'Bad Id' }] }).success).toBe(false)
    expect(v.safeParse(Bank, { ...bank, mixes: [{ ...mix, weights: { hard: -1 } }] }).success).toBe(
      false,
    )
  })
})
