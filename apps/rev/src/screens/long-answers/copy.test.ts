import { describe, expect, it } from 'vitest'
import type { LongAnswer } from './collect'
import { answerText, htmlToText, notesText } from './copy'
import { entityLine, SCHEMAS, schemaText } from './schemas'

const a = (kind: string, prompt: string, solution: string) =>
  ({
    item: { id: kind, type: 'diagram', kind, prompt, solution },
    exam: { id: 'f', title: 'Final (predicted)' },
    section: 'B',
    predicted: true,
  }) as LongAnswer

describe('htmlToText', () => {
  it('keeps line structure and decodes entities', () => {
    expect(
      htmlToText('<p>A &amp; B</p><ul><li>x &lt; 1</li><li>y&#39;s</li></ul><pre>π&#x2192;</pre>'),
    ).toBe("A & B\n- x < 1\n- y's\n\nπ→")
  })

  it('drops KaTeX annotations and styles', () => {
    expect(htmlToText('<style>.a{}</style><span>x<annotation>\\x</annotation></span>')).toBe('x')
  })
})

describe('notesText', () => {
  it('numbers answers under a heading', () => {
    const out = notesText('Long answers', [a('BCNF', '<p>Q?</p>', '<p>S</p>'), a('SQL', 'P', 'T')])
    expect(out).toBe(
      '# Long answers\n\n---\n\nQ1 · BCNF\n\nQ?\n\nModel answer:\n\nS\n\n---\n\nQ2 · SQL\n\nP\n\nModel answer:\n\nT',
    )
    expect(answerText(3, a('RA', 'p', 's')).startsWith('Q3 · RA')).toBe(true)
  })
})

describe('schemas', () => {
  it('writes the Hotel schema as relation lines', () => {
    const hotel = SCHEMAS.SE3309
    expect(hotel && entityLine(hotel.entities[1] ?? { name: '', fields: [] })).toBe(
      'Room(roomNo, hotelNo, type, price)',
    )
    expect(hotel && schemaText(hotel).split('\n')).toHaveLength(4)
  })
})
