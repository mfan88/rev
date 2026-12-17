import type { DocSection, Manifest } from '@review/schema'

/** Every file a course's screens read, from its manifest. */
export function courseFiles(m: Manifest): string[] {
  const docs: string[] = []
  const walk = (list: DocSection[]) => {
    for (const s of list) {
      docs.push(`${m.code}/docs/${s.id}.html`)
      if (s.children) walk(s.children)
    }
  }
  walk(m.sections.filter((s) => !s.retired))
  const decks = (['cards', 'practice', 'diagrams'] as const)
    .filter((k) => m.has[k])
    .map((k) => `${m.code}/${k}.json`)
  return [
    `${m.code}/search.json`,
    ...decks,
    ...m.exams.map((e) => `${m.code}/exams/${e.id}.json`),
    ...(m.banks ?? []).map((b) => `${m.code}/banks/${b.id}.json`),
    ...docs,
  ]
}
