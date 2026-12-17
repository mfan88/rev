import type { Exam } from '@review/schema'
import { describe, expect, it } from 'vitest'
import { collectLongAnswers } from './collect'

const d = (id: string, solution?: string, retired?: boolean) => ({
  id,
  type: 'diagram',
  kind: 'ER diagram',
  prompt: '<p>Draw</p>',
  solution,
  retired,
})
const exam = (id: string, title: string, items: unknown[]) =>
  ({
    id,
    title,
    durationMin: 60,
    intro: '',
    sections: [{ title: 'Part B', items }],
  }) as unknown as Exam

describe('collectLongAnswers', () => {
  it('keeps live diagram items with a solution, predicted exams first', () => {
    const out = collectLongAnswers([
      exam('review', 'Final review', [d('a', '<p>A</p>'), { id: 'm', type: 'mcq' }]),
      exam('proj', 'Final: Project Long Answers (predicted)', [
        d('b', '<p>B</p>'),
        d('c'),
        d('e', '<p>E</p>', true),
      ]),
    ])
    expect(out.map((a) => a.item.id)).toEqual(['b', 'a'])
    expect(out[0]?.predicted).toBe(true)
    expect(out[1]?.section).toBe('Part B')
  })
})
