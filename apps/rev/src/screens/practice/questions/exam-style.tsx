/** Exam-style grid ("tick every true statement") and hand-worked problems answered in boxes. */
import type { GridItem, ProblemItem, ProblemPart } from '@review/schema'
import { ScrollView, StyleSheet, View } from 'react-native'
import { Html, QuizOption, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { radius, space } from '@/theme/tokens'
import type { Marked } from '../lib/answers'
import {
  type GridAnswers,
  type ProblemAnswers,
  partAnswer,
  scoreGrid,
  scorePart,
} from '../lib/problem'
import { htmlToText } from '../lib/text'
import { Pill, resultLook } from '../parts'
import { Field, LETTERS } from './basic'

const plural = (n: number) => `${n} mark${n === 1 ? '' : 's'}`

/** One card per row; each column is a toggle. Marks follow the exam rule (all or none = 0). */
export function GridQuestion({
  item,
  ticks,
  onChange,
  result,
  locked,
}: {
  item: GridItem
  ticks: GridAnswers
  onChange: (t: GridAnswers) => void
  result?: Marked
  locked?: boolean
}) {
  const { colors } = useTheme()
  const scored = result ? scoreGrid(item, ticks) : undefined
  return (
    <View style={styles.stack}>
      <Text variant="bodySm" color="textSecondary">
        Tick every statement that is true for each row. A row with every box ticked, or none, scores
        zero.
      </Text>
      {item.rows.map((row, ri) => (
        <View
          key={`row-${ri}`}
          style={[
            styles.card,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
          ]}
        >
          <View style={styles.cardHead}>
            <Text variant="labelXs" color="textMuted">
              {htmlToText(item.rowHead).toUpperCase()}
            </Text>
            {scored && (
              <Text variant="labelSm" color="textSecondary">
                {`${scored.rows[ri]?.score ?? 0} / ${item.cols.length}`}
              </Text>
            )}
          </View>
          <Text variant="bodyMdStrong">{htmlToText(row.r)}</Text>
          <View style={styles.wrap}>
            {item.cols.map((c, ci) => {
              const on = ticks[`${ri}:${ci}`] === true
              const label = `${htmlToText(c.h)}${c.s ? ` · ${htmlToText(c.s)}` : ''}`
              return (
                <Pill
                  key={`c-${ci}`}
                  role="checkbox"
                  checked={on}
                  icon={on ? 'check' : undefined}
                  label={label}
                  look={resultLook(on, row.t.includes(ci), !!result)}
                  disabled={locked || !!result}
                  onPress={() => onChange({ ...ticks, [`${ri}:${ci}`]: !on })}
                />
              )
            })}
          </View>
        </View>
      ))}
      {scored && (
        <Text variant="bodyMdStrong" accessibilityRole="alert">
          {`${scored.got} of ${scored.of} marks`}
        </Text>
      )}
    </View>
  )
}

/** Each part in its own card: the question, an answer box (or choices, or a table), marks. */
export function ProblemQuestion({
  item,
  answers,
  onChange,
  result,
  locked,
}: {
  item: ProblemItem
  answers: ProblemAnswers
  onChange: (a: ProblemAnswers) => void
  result?: Marked
  locked?: boolean
}) {
  const { colors } = useTheme()
  const set = (k: string, v: string) => onChange({ ...answers, [k]: v })
  return (
    <View style={styles.stack}>
      <Text variant="bodyMdStrong">{`${item.title} · ${plural(item.marks)}`}</Text>
      {item.given?.length ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.bgSubtle, borderColor: colors.borderDefault },
          ]}
        >
          <Text variant="labelXs" color="textMuted">
            GIVEN
          </Text>
          <Html html={item.given.map((g) => `<p>${g}</p>`).join('')} size="md" />
        </View>
      ) : null}
      {item.figure ? (
        <View accessibilityRole="image" accessibilityLabel={item.figureAlt ?? 'Figure'}>
          <Html html={item.figure} size="md" />
        </View>
      ) : null}
      {item.parts.map((part) => (
        <Part
          key={part.l}
          item={item}
          part={part}
          answers={answers}
          set={set}
          checked={!!result}
          locked={locked}
        />
      ))}
    </View>
  )
}

function Part({
  item,
  part,
  answers,
  set,
  checked,
  locked,
}: {
  item: ProblemItem
  part: ProblemPart
  answers: ProblemAnswers
  set: (k: string, v: string) => void
  checked: boolean
  locked?: boolean
}) {
  const { colors } = useTheme()
  const r = checked ? scorePart(part, answers) : undefined
  const ok = r ? r.got === r.of : undefined
  const off = locked || checked
  const expected = partAnswer(part)
  const work = item.work?.[part.l]
  return (
    <View
      accessibilityLabel={`Part ${part.l}`}
      style={[
        styles.card,
        {
          backgroundColor: colors.bgSurface,
          borderColor:
            ok === undefined
              ? colors.borderDefault
              : ok
                ? colors.successDefault
                : colors.dangerDefault,
        },
      ]}
    >
      <View style={styles.cardHead}>
        <View style={[styles.letter, { backgroundColor: colors.bgSubtle }]}>
          <Text variant="labelMd" color="textSecondary">
            {part.l}
          </Text>
        </View>
        <Text variant="labelSm" color="textSecondary">
          {r ? `${r.got} / ${plural(r.of)}` : plural(part.marks)}
        </Text>
      </View>
      <Html html={part.ask} size="md" />
      {(part.kind === 'text' || part.kind === 'num') && (
        <View style={styles.answerRow}>
          <View style={styles.flex}>
            <Field
              compact
              label={`Answer to part ${part.l}`}
              value={answers[part.l] ?? ''}
              onChange={(v) => set(part.l, v)}
              numeric={part.kind === 'num'}
              multiline={part.kind === 'text'}
              placeholder={part.kind === 'text' ? (part.ph ?? '') : ''}
              disabled={off}
              look={ok === undefined ? 'default' : ok ? 'correct' : 'wrong'}
            />
          </View>
          {part.kind === 'num' && part.u ? <Text color="textSecondary">{part.u}</Text> : null}
        </View>
      )}
      {part.kind === 'choice' &&
        part.o.map((o, oi) => {
          const picked = answers[part.l] === String(oi)
          return (
            <QuizOption
              key={`o-${oi}`}
              letter={LETTERS[oi] ?? '?'}
              answer={htmlToText(o)}
              html={o}
              disabled={off}
              state={
                checked
                  ? oi === part.a
                    ? 'correct'
                    : picked
                      ? 'wrong'
                      : 'default'
                  : picked
                    ? 'selected'
                    : 'default'
              }
              onPress={() => set(part.l, String(oi))}
            />
          )
        })}
      {part.kind === 'table' && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View>
            <View style={styles.tr}>
              {part.head.map((h, hi) => (
                <View key={`h-${hi}`} style={styles.td}>
                  <Text variant="labelSm" color="textSecondary">
                    {htmlToText(h)}
                  </Text>
                </View>
              ))}
            </View>
            {part.rows.map((row, ri) => (
              <View key={`r-${ri}`} style={styles.tr}>
                {row.map((c, ci) => {
                  const key = `${part.l}:${ri}:${ci}`
                  if (c.g !== undefined)
                    return (
                      <View key={key} style={styles.td}>
                        <Text>{htmlToText(c.g)}</Text>
                      </View>
                    )
                  const cell = r?.cells?.find((x) => x.key === key)
                  return (
                    <View key={key} style={styles.td}>
                      <Field
                        compact
                        label={`${htmlToText(part.head[ci] ?? 'Cell')}, row ${ri + 1}`}
                        value={answers[key] ?? ''}
                        onChange={(v) => set(key, v)}
                        disabled={off}
                        look={cell ? (cell.ok ? 'correct' : 'wrong') : 'default'}
                      />
                      {cell && !cell.ok ? (
                        <Text variant="labelSm" color="successDefault">
                          {c.a ?? ''}
                        </Text>
                      ) : null}
                    </View>
                  )
                })}
              </View>
            ))}
          </View>
        </ScrollView>
      )}
      {checked && !ok && expected !== undefined && part.kind !== 'choice' && (
        <Text variant="bodySm" color="successDefault">{`Answer: ${htmlToText(expected)}`}</Text>
      )}
      {checked && work?.length ? (
        <View style={[styles.work, { backgroundColor: colors.bgSubtle }]}>
          <Text variant="labelXs" color="textMuted">
            WORKING
          </Text>
          <Html html={work.map((w) => `<p>${w}</p>`).join('')} size="md" />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stack: { gap: space[12] },
  card: { gap: space[8], padding: space[12], borderWidth: 1, borderRadius: radius.lg },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  letter: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  answerRow: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  tr: { flexDirection: 'row' },
  td: { width: 112, padding: space[4], gap: 2, justifyContent: 'center' },
  work: { gap: space[4], padding: space[12], borderRadius: radius.md },
})
