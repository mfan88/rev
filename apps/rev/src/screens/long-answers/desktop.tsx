/**
 * Review Web 02 · Long answers (Figma 8:594), the main column: page header, a toolbar (Copy for
 * notes, Ask the tutor), one collapsible card per long answer with Copy all, and the course's
 * reference schema as a table with an entity picker. Model answers stay hidden until asked for.
 */
import { router } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import { Badge, CollapsibleCard, Html, Icon, type IconName, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { radius, space } from '@/theme/tokens'
import { DesktopPage } from '../learn/desktop-page'
import type { LongAnswer } from './collect'
import { answerText, copyText, notesText } from './copy'
import { entityLine, SCHEMAS, type Schema, schemaText } from './schemas'

type Props = {
  code: string
  title: string
  answers: LongAnswer[]
  loading: boolean
  error?: Error
  ready: boolean
}

/** Shows "Copied" for a moment after a successful copy. */
function useCopy() {
  const [done, setDone] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = useCallback(async (id: string, text: string) => {
    if (!(await copyText(text))) return
    setDone(id)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setDone(null), 1600)
  }, [])
  return { done, copy }
}

const iconFor = (kind: string): IconName =>
  /sql|query/i.test(kind)
    ? 'database'
    : /algebra|\bra\b/i.test(kind)
      ? 'function'
      : /er\b|diagram|uml/i.test(kind)
        ? 'share-network'
        : 'pencil-simple'

export function DesktopLongAnswers({ code, title, answers, loading, error, ready }: Props) {
  const predicted = answers.some((a) => a.predicted)
  const schema = SCHEMAS[code]
  const { done, copy } = useCopy()
  const heading = predicted ? 'Predicted long answers' : 'Long answers'
  const subtitle = !ready
    ? null
    : answers.length
      ? `${title}: ${answers.length} written question${answers.length === 1 ? '' : 's'} with model answers${predicted ? ', most likely first' : ''}. Try each one before you open the answer.`
      : 'This course has no long-answer questions with model answers yet.'

  return (
    <DesktopPage title={heading} subtitle={subtitle}>
      {!!answers.length && (
        <View style={styles.toolbar}>
          <ToolButton
            icon={done === 'all' ? 'check' : 'copy'}
            label={done === 'all' ? 'Copied' : 'Copy for notes'}
            onPress={() => void copy('all', notesText(heading, answers))}
          />
          <ToolButton
            icon="sparkle"
            label="Ask the tutor"
            onPress={() => router.push({ pathname: '/tutor', params: { course: code } })}
          />
        </View>
      )}
      {loading && <ActivityIndicator />}
      {error && <Text color="dangerDefault">{error.message}</Text>}
      {answers.map((a, i) => {
        const id = `${a.exam.id}/${a.item.id}`
        return (
          <AnswerCard
            key={id}
            n={i + 1}
            a={a}
            code={code}
            first={i === 0}
            copied={done === id}
            onCopy={() => void copy(id, answerText(i + 1, a))}
          />
        )
      })}
      {schema && <SchemaCard schema={schema} done={done} copy={copy} />}
    </DesktopPage>
  )
}

function ToolButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName
  label: string
  onPress: () => void
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.tool,
        {
          borderColor: colors.borderStrong,
          backgroundColor: pressed ? colors.bgSubtle : colors.bgSurface,
        },
      ]}
    >
      <Icon name={icon} size={16} />
      <Text variant="labelMd">{label}</Text>
    </Pressable>
  )
}

/** The small borderless "Copy all" action in card headers. */
function GhostButton({
  icon,
  label,
  onPress,
  a11y,
}: {
  icon: IconName
  label: string
  onPress: () => void
  a11y?: string
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      onPress={onPress}
      style={({ pressed }) => [styles.ghost, pressed && { backgroundColor: colors.bgSubtle }]}
    >
      <Icon name={icon} size={14} color="textSecondary" />
      <Text variant="labelSm" color="textSecondary">
        {label}
      </Text>
    </Pressable>
  )
}

function AnswerCard({
  n,
  a,
  code,
  first,
  copied,
  onCopy,
}: {
  n: number
  a: LongAnswer
  code: string
  first: boolean
  copied: boolean
  onCopy: () => void
}) {
  const { colors } = useTheme()
  const [open, setOpen] = useState(false)
  return (
    <CollapsibleCard
      title={`Q${n} · ${a.item.kind}`}
      icon={iconFor(a.item.kind)}
      defaultOpen={first}
      right={
        <>
          <View style={styles.center}>
            {a.predicted ? (
              <Badge label={n === 1 ? 'Most likely' : 'Predicted'} tone="accent" />
            ) : (
              <Badge label={a.exam.title} tone="neutral" />
            )}
          </View>
          <GhostButton
            icon={copied ? 'check' : 'copy'}
            label={copied ? 'Copied' : 'Copy all'}
            a11y={`Copy question ${n} and its model answer`}
            onPress={onCopy}
          />
        </>
      }
    >
      <View style={styles.body}>
        <Html html={a.item.prompt} size="md" />
        {open && (
          <View style={[styles.answer, { borderTopColor: colors.borderDefault }]}>
            <Text variant="labelXs" color="textMuted">
              MODEL ANSWER
            </Text>
            <Html html={a.item.solution} size="md" />
          </View>
        )}
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen((o) => !o)}
            style={({ pressed }) => [
              styles.tool,
              open
                ? {
                    borderColor: colors.borderStrong,
                    backgroundColor: pressed ? colors.bgSubtle : colors.bgSurface,
                  }
                : {
                    borderColor: colors.brandPrimary,
                    backgroundColor: pressed ? colors.brandPrimaryHover : colors.brandPrimary,
                  },
            ]}
          >
            <Text variant="labelMd" color={open ? 'textPrimary' : 'textOnBrand'}>
              {open ? 'Hide model answer' : 'Show model answer'}
            </Text>
          </Pressable>
          <GhostButton
            icon="sparkle"
            label="Ask about this"
            onPress={() =>
              router.push({ pathname: '/tutor', params: { course: code, item: a.item.id } })
            }
          />
        </View>
      </View>
    </CollapsibleCard>
  )
}

function SchemaCard({
  schema,
  done,
  copy,
}: {
  schema: Schema
  done: string | null
  copy: (id: string, text: string) => Promise<void>
}) {
  const { colors } = useTheme()
  const [pick, setPick] = useState(0)
  const entity = schema.entities[pick] ?? schema.entities[0]
  if (!entity) return null
  return (
    <CollapsibleCard
      title={schema.title}
      icon="database"
      right={
        <GhostButton
          icon={done === 'schema' ? 'check' : 'copy'}
          label={done === 'schema' ? 'Copied' : 'Copy all'}
          a11y={`Copy the ${schema.title}`}
          onPress={() => void copy('schema', schemaText(schema))}
        />
      }
    >
      <View style={styles.body}>
        <View style={styles.picker}>
          {schema.entities.map((e, i) => {
            const on = i === pick
            return (
              <Pressable
                key={e.name}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => setPick(i)}
                style={({ pressed }) => [
                  styles.tool,
                  {
                    borderColor: on ? colors.textPrimary : colors.borderStrong,
                    backgroundColor: on || pressed ? colors.bgSubtle : colors.bgSurface,
                  },
                ]}
              >
                <Text variant="labelMd" color={on ? 'textPrimary' : 'textSecondary'}>
                  {e.name}
                </Text>
              </Pressable>
            )
          })}
          <GhostButton
            icon={done === `entity:${entity.name}` ? 'check' : 'copy'}
            label={done === `entity:${entity.name}` ? 'Copied' : 'Copy entity'}
            a11y={`Copy ${entity.name}`}
            onPress={() => void copy(`entity:${entity.name}`, entityLine(entity))}
          />
        </View>
        <Text variant="labelMd" color="textSecondary">
          Attributes
        </Text>
        <View style={[styles.table, { borderColor: colors.borderDefault }]}>
          <Row head cells={['Field', 'Type', 'Description']} />
          {entity.fields.map((f, i) => (
            <Row
              key={f.name}
              last={i === entity.fields.length - 1}
              cells={[f.name, f.type, f.note]}
            />
          ))}
        </View>
      </View>
    </CollapsibleCard>
  )
}

function Row({ cells, head, last }: { cells: string[]; head?: boolean; last?: boolean }) {
  const { colors } = useTheme()
  const [field, type, note] = cells
  return (
    <View
      accessibilityRole={head ? 'header' : undefined}
      style={[
        styles.tr,
        { backgroundColor: head ? colors.bgSubtle : colors.bgSurface },
        !last && { borderBottomWidth: 1, borderBottomColor: colors.borderDefault },
      ]}
    >
      <View style={[styles.td, styles.colField]}>
        {head ? (
          <Text variant="labelMd" color="textSecondary">
            {field}
          </Text>
        ) : (
          <View style={[styles.chip, { backgroundColor: colors.bgSubtle }]}>
            <Text variant="codeSm" selectable>
              {field}
            </Text>
          </View>
        )}
      </View>
      <View style={[styles.td, styles.colType]}>
        <Text
          variant={head ? 'labelMd' : 'codeMd'}
          color={head ? 'textSecondary' : 'textMuted'}
          selectable
        >
          {type}
        </Text>
      </View>
      <View style={[styles.td, styles.flex]}>
        <Text variant={head ? 'labelMd' : 'bodySm'} color={head ? 'textSecondary' : 'textPrimary'}>
          {note}
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { justifyContent: 'center' },
  toolbar: { flexDirection: 'row', justifyContent: 'flex-end', gap: space[8] },
  tool: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[8],
    paddingHorizontal: space[16],
    paddingVertical: space[8],
    borderWidth: 1,
    borderRadius: radius.md,
  },
  ghost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space[12],
    paddingVertical: 6,
    borderRadius: radius.md,
  },
  body: { gap: space[16] },
  answer: { borderTopWidth: 1, paddingTop: space[12], gap: space[8] },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  picker: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[12] },
  table: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  tr: { flexDirection: 'row', alignItems: 'center' },
  td: { paddingHorizontal: space[16], paddingVertical: 10 },
  colField: { width: 200 },
  colType: { width: 180 },
  chip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
})
