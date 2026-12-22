/**
 * One question of any pack item type, in the Figma 11:147 layout: tag badges, the prompt
 * (pack HTML), the answer widget, and after checking the explanation card.
 */
import type { Item } from '@review/schema'
import { StyleSheet, View } from 'react-native'
import { Html } from '@/components'
import { useLayout } from '@/hooks/use-layout'
import { renderMarkdown } from '@/screens/tutor/markdown'
import type { Answer, Marked } from '../lib/answers'
import { typeLabel } from '../lib/text'
import { Explanation, Tags, Verdict } from '../parts'
import {
  ClozeQuestion,
  McqQuestion,
  OrderQuestion,
  rightLetters,
  ShortQuestion,
  useOptionOrder,
} from './basic'
import { DiagramQuestion } from './diagram'
import { GridQuestion, ProblemQuestion } from './exam-style'

export type QuestionProps = {
  course: string
  item: Item
  answer: Answer
  onChange: (a: Answer) => void
  /** Set once checked: locks the widget and shows right and wrong. */
  result?: Marked
  /** Claude's feedback on a short answer (Markdown), shown under the verdict. */
  aiFeedback?: string
  locked?: boolean
  /** Seeds option and block shuffles, so a question keeps its order while it is open. */
  seed: number
  /** Single-choice mcq: picking an option checks it straight away. */
  onAutoCheck?: (a: Answer) => void
  /** Mcq: force multi-select. */
  multiple?: boolean
  /** Hide the explanation (exam mode before submit). */
  hideExplanation?: boolean
  /** Exams: diagrams are graded after submit. */
  gradeDiagramNow?: boolean
  onSubmit?: () => void
}

export function Question(p: QuestionProps) {
  const { item } = p
  // Review Web sets the prompt in semibold (9:924); the iPhone keeps the regular body text.
  const { wide } = useLayout()
  const tags = [
    { label: typeLabel(item), tone: 'neutral' as const },
    ...(item.tags ?? []).slice(0, 2).map((t) => ({ label: t, tone: 'accent' as const })),
  ]
  return (
    <View style={styles.stack}>
      <Tags tags={tags} />
      {item.type !== 'problem' || item.prompt ? (
        <Html html={item.prompt} weight={wide ? 'semibold' : 'regular'} />
      ) : null}
      <Widget {...p} />
      {p.result && !p.hideExplanation && <After {...p} result={p.result} />}
    </View>
  )
}

function Widget(p: QuestionProps) {
  const { item, answer: a, onChange, result, locked, seed } = p
  if (item.type === 'mcq' && a.type === 'mcq')
    return (
      <McqQuestion
        item={item}
        picked={a.picked}
        result={result}
        locked={locked}
        seed={seed}
        multiple={p.multiple}
        onPick={(picked, single) => {
          const next: Answer = { type: 'mcq', picked }
          onChange(next)
          if (single) p.onAutoCheck?.(next)
        }}
      />
    )
  if (item.type === 'short' && a.type === 'short')
    return (
      <ShortQuestion
        item={item}
        text={a.text}
        result={result}
        locked={locked}
        onChange={(text) => onChange({ type: 'short', text })}
        onSubmit={p.onSubmit}
      />
    )
  if (item.type === 'order' && a.type === 'order')
    return (
      <OrderQuestion
        item={item}
        slots={a.slots}
        result={result}
        locked={locked}
        seed={seed}
        onChange={(slots) => onChange({ type: 'order', slots })}
      />
    )
  if (item.type === 'cloze' && a.type === 'cloze')
    return (
      <ClozeQuestion
        item={item}
        fills={a.fills}
        result={result}
        locked={locked}
        seed={seed}
        onChange={(fills) => onChange({ type: 'cloze', fills })}
      />
    )
  if (item.type === 'grid' && a.type === 'grid')
    return (
      <GridQuestion
        item={item}
        ticks={a.ticks}
        result={result}
        locked={locked}
        onChange={(ticks) => onChange({ type: 'grid', ticks })}
      />
    )
  if (item.type === 'problem' && a.type === 'problem')
    return (
      <ProblemQuestion
        item={item}
        answers={a.answers}
        result={result}
        locked={locked}
        onChange={(answers) => onChange({ type: 'problem', answers })}
      />
    )
  if (item.type === 'diagram' && a.type === 'diagram')
    return (
      <DiagramQuestion
        course={p.course}
        item={item}
        uri={a.uri}
        result={a.result}
        locked={locked}
        gradeNow={p.gradeDiagramNow ?? true}
        onChange={(d) => onChange({ type: 'diagram', ...d })}
      />
    )
  return null
}

/** The verdict and the "Why B is right" card. */
function After(p: QuestionProps & { result: Marked }) {
  const { item, result } = p
  if (item.type === 'mcq') return <McqExplanation {...p} item={item} />
  if (item.type === 'diagram') return null
  const label =
    item.type === 'grid' || item.type === 'problem'
      ? result.correct
        ? 'Full marks'
        : `${Math.round(result.points * 100)}% of the marks`
      : result.correct
        ? 'Correct'
        : item.type === 'short' && result.points > 0
          ? `Partly right · ${Math.round(result.points * 100)}% of the marks`
          : 'Not quite'
  return (
    <View style={styles.stack}>
      <Verdict ok={result.correct} label={label} />
      {p.aiFeedback ? (
        <Explanation
          title={result.correct ? 'Claude accepted your answer' : "Claude's feedback"}
          tone="brand"
          html={renderMarkdown(p.aiFeedback)}
        />
      ) : null}
      {item.explanation ? <Explanation title="Why" html={item.explanation} /> : null}
    </View>
  )
}

function McqExplanation(
  p: QuestionProps & { result: Marked; item: Extract<Item, { type: 'mcq' }> },
) {
  const order = useOptionOrder(p.item, p.seed)
  const letters = rightLetters(p.item, order)
  const many = p.item.answer.length > 1
  const title = `Why ${letters} ${many ? 'are' : 'is'} right`
  if (!p.item.explanation)
    return (
      <Verdict
        ok={p.result.correct}
        label={p.result.correct ? 'Correct' : `The answer is ${letters}`}
      />
    )
  return <Explanation title={title} html={p.item.explanation} />
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
})
