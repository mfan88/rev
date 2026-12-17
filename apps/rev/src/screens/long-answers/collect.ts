import type { DiagramItem, Exam } from '@review/schema'

export type LongAnswer = {
  item: DiagramItem & { solution: string }
  exam: { id: string; title: string }
  section: string
  /** True when the exam is a prediction of the real final ("(predicted)" in its title). */
  predicted: boolean
}

/**
 * Long answers are the written/drawn questions (diagram items) that carry a model answer, from
 * every exam in the pack. Predicted exams come first, then the rest in manifest order.
 */
export function collectLongAnswers(exams: Exam[]): LongAnswer[] {
  const all = exams.flatMap((e) =>
    e.sections.flatMap((s) =>
      s.items.flatMap((i) =>
        i.type === 'diagram' && i.solution && !i.retired
          ? [
              {
                item: i as DiagramItem & { solution: string },
                exam: { id: e.id, title: e.title },
                section: s.title,
                predicted: /predicted/i.test(e.title),
              },
            ]
          : [],
      ),
    ),
  )
  return [...all.filter((a) => a.predicted), ...all.filter((a) => !a.predicted)]
}
