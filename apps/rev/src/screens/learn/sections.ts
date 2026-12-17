import type { DocSection, Exam, Item } from '@review/schema'

/** The readable pages: leaves of the tree, skipping retired ones (same rule as the web app). */
export function leaves(list: DocSection[]): DocSection[] {
  return list
    .filter((s) => !s.retired)
    .flatMap((s) => (s.children?.some((c) => !c.retired) ? leaves(s.children ?? []) : [s]))
}

/** The top-level section a page sits under, or the page itself at the top. */
export function parentOf(list: DocSection[], id: string): DocSection | undefined {
  for (const top of list) {
    if (top.id === id) return top
    const walk = (s: DocSection): boolean => s.id === id || (s.children?.some(walk) ?? false)
    if (top.children?.some(walk)) return top
  }
  return undefined
}

/** Section ids an item points at: `docRef` may carry `#anchor`. */
const refOf = (i: Item) => i.docRef?.split('#')[0]

/** Practice questions and long answers (diagram items with a model answer) tied to a section. */
export function countsFor(id: string, practice: Item[], exams: Exam[]) {
  const questions = practice.filter((i) => !i.retired && refOf(i) === id).length
  const longAnswers = exams
    .flatMap((e) => e.sections.flatMap((s) => s.items))
    .filter((i) => !i.retired && i.type === 'diagram' && i.solution && refOf(i) === id).length
  return { questions, longAnswers }
}

/** Any section in the tree by id, parents included. */
export function findSection(list: DocSection[], id: string): DocSection | undefined {
  for (const s of list) {
    if (s.id === id) return s
    const hit = s.children && findSection(s.children, id)
    if (hit) return hit
  }
  return undefined
}
