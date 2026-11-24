import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CourseIndex, Deck, DiagramRubric, Exam, Manifest, SearchEntry, v } from './index.ts'

const root = join(import.meta.dirname, '../fixtures/packs')
const read = (p: string) => JSON.parse(readFileSync(join(root, p), 'utf8'))

describe('sample pack fixture', () => {
  it('index, manifest and decks parse', () => {
    v.parse(CourseIndex, read('index.json'))
    const m = v.parse(Manifest, read('DEMO101/manifest.json'))
    for (const f of ['cards', 'practice', 'diagrams']) v.parse(Deck, read(`DEMO101/${f}.json`))
    for (const e of m.exams) v.parse(Exam, read(`DEMO101/exams/${e.id}.json`))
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
