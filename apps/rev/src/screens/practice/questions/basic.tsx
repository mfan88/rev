/** Multiple choice, short answer, ordering and fill-in-the-blank questions. */
import type { ClozeItem, McqItem, OrderItem, ShortItem } from '@review/schema'
import { type ComponentRef, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Platform, StyleSheet, TextInput, View } from 'react-native'
import { type OptionState, QuizOption, Text } from '@/components'
import { MathText } from '@/components/html/math-text'
import { useTheme } from '@/hooks/use-theme'
import { shuffled } from '@/lib/rounds'
import { radius, space, type as typeRamp } from '@/theme/tokens'
import type { Marked } from '../lib/answers'
import { optionOrder, seededRandom } from '../lib/shuffle'
import { clozeParts, decodeEntities, htmlToText, mathToText } from '../lib/text'
import { Pill, resultLook } from '../parts'

export const LETTERS = 'ABCDEFGHIJ'

const MULTILINE_MIN_H = 96
const COMPACT_MIN_H = 40
const MULTILINE_MAX_H = 320
/** On web the content height includes padding but not the 1 px top and bottom borders. */
const BORDERS_H = 2

/** Display order of an mcq's options: authored order when `fixedOrder`, else seeded shuffle. */
export function useOptionOrder(item: McqItem, seed: number): number[] {
  return useMemo(
    () =>
      item.fixedOrder
        ? item.options.map((_, i) => i)
        : optionOrder(item.options, seededRandom(seed)),
    [item, seed],
  )
}

/** The letters (in display order) of the right options, e.g. "B" or "A and C". */
export function rightLetters(item: McqItem, order: number[]): string {
  const ls = order.flatMap((orig, pos) => (item.answer.includes(orig) ? [LETTERS[pos] ?? '?'] : []))
  return ls.length > 1 ? `${ls.slice(0, -1).join(', ')} and ${ls[ls.length - 1]}` : (ls[0] ?? '')
}

export function McqQuestion({
  item,
  picked,
  onPick,
  result,
  locked,
  seed,
  multiple,
}: {
  item: McqItem
  picked: number[]
  onPick: (picked: number[], single: boolean) => void
  result?: Marked
  locked?: boolean
  seed: number
  multiple?: boolean
}) {
  const order = useOptionOrder(item, seed)
  const multi = multiple ?? item.answer.length > 1
  const texts = useMemo(() => item.options.map(htmlToText), [item])
  const stateOf = (i: number): OptionState => {
    if (!result) return picked.includes(i) ? 'selected' : 'default'
    if (item.answer.includes(i)) return 'correct'
    return picked.includes(i) ? 'wrong' : 'default'
  }
  return (
    <View
      accessibilityRole={multi ? undefined : 'radiogroup'}
      accessibilityLabel={multi ? 'Select every right answer' : 'Answers'}
      style={styles.options}
    >
      {multi && !result && (
        <Text variant="bodySm" color="textSecondary">
          Select every right answer, then check.
        </Text>
      )}
      {order.map((orig, pos) => (
        <QuizOption
          key={orig}
          letter={LETTERS[pos] ?? '?'}
          answer={texts[orig] ?? ''}
          html={item.options[orig]}
          state={stateOf(orig)}
          disabled={locked || !!result}
          onPress={() => {
            if (!multi) return onPick([orig], true)
            onPick(
              picked.includes(orig)
                ? picked.filter((p) => p !== orig)
                : [...picked, orig].sort((a, b) => a - b),
              false,
            )
          }}
        />
      ))}
    </View>
  )
}

/** A text field in the kit's look (the kit has the chat composer only). */
export function Field({
  value,
  onChange,
  placeholder,
  disabled,
  label,
  look = 'default',
  numeric,
  onSubmit,
  compact,
  multiline,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  disabled?: boolean
  label: string
  look?: 'default' | 'correct' | 'wrong'
  numeric?: boolean
  onSubmit?: () => void
  compact?: boolean
  /** Enter adds a line, Cmd/Ctrl+Enter submits; the field grows with its content. */
  multiline?: boolean
}) {
  const { colors } = useTheme()
  const minHeight = compact ? COMPACT_MIN_H : MULTILINE_MIN_H
  const input = useRef<ComponentRef<typeof TextInput>>(null)
  const size = { minHeight, maxHeight: MULTILINE_MAX_H }
  // iOS grows a multiline field by itself; web needs the height set from the content.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || !multiline) return
    const node = input.current as unknown as {
      style: { height: string }
      scrollHeight: number
    } | null
    if (!node) return
    // Collapse first: scrollHeight is never less than the current height.
    node.style.height = 'auto'
    const h = Math.min(MULTILINE_MAX_H, Math.max(minHeight, node.scrollHeight + BORDERS_H))
    node.style.height = `${h}px`
  }, [multiline, value, minHeight])
  const border =
    look === 'correct'
      ? colors.successDefault
      : look === 'wrong'
        ? colors.dangerDefault
        : colors.borderStrong
  const bg =
    look === 'correct'
      ? colors.successSubtle
      : look === 'wrong'
        ? colors.dangerSubtle
        : colors.bgSurface
  return (
    <TextInput
      ref={input}
      accessibilityLabel={label}
      value={value}
      onChangeText={onChange}
      multiline={multiline}
      // One row on web, so the collapsed textarea measures its content, not the default two rows.
      numberOfLines={Platform.OS === 'web' && multiline ? 1 : undefined}
      onSubmitEditing={multiline ? undefined : onSubmit}
      onKeyPress={
        multiline
          ? (e) => {
              const key = e.nativeEvent as {
                key: string
                metaKey?: boolean
                ctrlKey?: boolean
                isComposing?: boolean
              }
              if (key.key !== 'Enter' || !(key.metaKey || key.ctrlKey) || key.isComposing) return
              if (!onSubmit || disabled) return
              ;(e as unknown as { preventDefault?: () => void }).preventDefault?.()
              onSubmit()
            }
          : undefined
      }
      editable={!disabled}
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      autoCapitalize="none"
      autoCorrect={false}
      spellCheck={false}
      keyboardType={numeric ? 'decimal-pad' : 'default'}
      returnKeyType={multiline ? 'default' : 'done'}
      textAlignVertical={multiline ? 'top' : undefined}
      style={[
        compact ? typeRamp.bodyMd : typeRamp.bodyLg,
        compact ? styles.fieldCompact : styles.field,
        { color: colors.textPrimary, borderColor: border, backgroundColor: bg },
        multiline && size,
      ]}
    />
  )
}

export function ShortQuestion({
  item,
  text,
  onChange,
  result,
  locked,
  onSubmit,
}: {
  item: ShortItem
  text: string
  onChange: (t: string) => void
  result?: Marked
  locked?: boolean
  onSubmit?: () => void
}) {
  // Partial marks (a regraded exam answer) are neither right nor wrong.
  const partial = !!result && !result.correct && result.points > 0
  return (
    <View style={styles.options}>
      <Field
        label="Your answer"
        value={text}
        onChange={onChange}
        placeholder="Type your answer"
        disabled={locked || !!result}
        look={!result || partial ? 'default' : result.correct ? 'correct' : 'wrong'}
        onSubmit={onSubmit}
        multiline
      />
      {result && !result.correct && item.match !== 'regex' && (
        <Text variant="bodySm" color="textSecondary">
          {`Accepted: ${item.accept.join(' · ')}`}
        </Text>
      )}
    </View>
  )
}

/** Tap a block to put it in the next empty slot; tap a placed block to send it back. */
export function OrderQuestion({
  item,
  slots,
  onChange,
  result,
  locked,
  seed,
}: {
  item: OrderItem
  slots: string[]
  onChange: (slots: string[]) => void
  result?: Marked
  locked?: boolean
  seed: number
}) {
  const { colors } = useTheme()
  const bank = useMemo(
    () => shuffled([...item.blocks, ...(item.distractors ?? [])], seededRandom(seed)),
    [item, seed],
  )
  const done = !!result
  const free = useMemo(() => {
    const used = [...slots]
    return bank.filter((b) => {
      const at = used.indexOf(b)
      if (at < 0) return true
      used[at] = ''
      return false
    })
  }, [bank, slots])
  const place = (text: string) => {
    const at = slots.indexOf('')
    if (at < 0) return
    onChange(slots.map((s, i) => (i === at ? text : s)))
  }
  const remove = (i: number) => onChange(slots.map((s, k) => (k === i ? '' : s)))
  return (
    <View style={styles.options}>
      <Text variant="bodySm" color="textSecondary">
        {done ? 'Your order:' : 'Tap the steps in order. Tap a placed step to take it back.'}
      </Text>
      {slots.map((s, i) => {
        const ok = s === item.blocks[i]
        return (
          <View key={`slot-${i}`} style={styles.slotRow}>
            <View style={[styles.slotNum, { backgroundColor: colors.bgSubtle }]}>
              <Text variant="labelMd" color="textSecondary">
                {i + 1}
              </Text>
            </View>
            <Pill
              label={s ? htmlToText(s) : 'Empty'}
              html={s || undefined}
              dashed={!s}
              look={done ? (ok ? 'correct' : 'wrong') : s ? 'on' : 'default'}
              disabled={locked || done || !s}
              onPress={() => remove(i)}
              style={styles.flex}
            />
          </View>
        )
      })}
      {!done && free.length > 0 && (
        <View style={styles.bank} accessibilityLabel="Steps to place">
          {free.map((b, i) => (
            <Pill
              key={`${b}-${i}`}
              label={htmlToText(b)}
              html={b}
              disabled={locked}
              onPress={() => place(b)}
            />
          ))}
        </View>
      )}
      {done && !result.correct && (
        <View style={styles.options}>
          <Text variant="bodySm" color="textSecondary">
            Right order:
          </Text>
          {item.blocks.map((b, i) => (
            <MathText key={`ans-${i}`} html={`${i + 1}. ${b}`} />
          ))}
        </View>
      )}
    </View>
  )
}

/** Tap a blank to choose it (the first empty one is chosen by default), then tap a word. */
export function ClozeQuestion({
  item,
  fills,
  onChange,
  result,
  locked,
  seed,
}: {
  item: ClozeItem
  fills: string[]
  onChange: (fills: string[]) => void
  result?: Marked
  locked?: boolean
  seed: number
}) {
  const { colors } = useTheme()
  const parts = useMemo(() => clozeParts(item.text), [item])
  const bank = useMemo(() => shuffled(item.bank, seededRandom(seed)), [item, seed])
  const [active, setActive] = useState<number | undefined>(undefined)
  const done = !!result
  const target = active ?? fills.findIndex((f) => f === '')
  const detail = result?.detail
  const put = (word: string) => {
    if (target < 0) return
    const next = fills.map((f, i) => (i === target ? word : f))
    onChange(next)
    setActive(undefined)
  }
  return (
    <View style={styles.options}>
      <Text variant="bodyLg">
        {parts.map((p, k) => {
          if (typeof p === 'string') return decodeEntities(mathToText(p).replace(/<[^>]*>/g, ''))
          const fill = fills[p] ?? ''
          const ok = detail?.[p]
          const chosen = !done && target === p
          return (
            <Text
              key={`b-${k}`}
              accessibilityRole="button"
              accessibilityLabel={`Blank ${p + 1}${fill ? `: ${fill}` : ''}`}
              onPress={
                locked || done
                  ? undefined
                  : () => {
                      // Tapping a filled blank empties it so another word can go in.
                      if (fill) onChange(fills.map((f, i) => (i === p ? '' : f)))
                      setActive(p)
                    }
              }
              variant="bodyLgStrong"
              color={
                done
                  ? ok
                    ? 'successDefault'
                    : 'dangerDefault'
                  : fill
                    ? 'brandOnSubtle'
                    : 'textMuted'
              }
              style={{
                backgroundColor: done
                  ? ok
                    ? colors.successSubtle
                    : colors.dangerSubtle
                  : chosen
                    ? colors.brandSubtle
                    : colors.bgSubtle,
                borderRadius: radius.sm,
              }}
            >
              {` ${fill || '______'} `}
            </Text>
          )
        })}
      </Text>
      {!done && (
        <View style={styles.bank} accessibilityLabel="Word bank">
          {bank.map((w, i) => (
            <Pill
              key={`${w}-${i}`}
              label={w}
              look={resultLook(fills.includes(w), false, false)}
              disabled={locked || target < 0}
              onPress={() => put(w)}
            />
          ))}
        </View>
      )}
      {done && !result.correct && (
        <Text variant="bodySm" color="textSecondary">
          {`Answers: ${item.blanks.map((b, i) => `${i + 1}. ${b}`).join(' · ')}`}
        </Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  options: { gap: 10 },
  field: {
    minHeight: 48,
    paddingHorizontal: space[16],
    paddingVertical: space[12],
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  fieldCompact: {
    minHeight: COMPACT_MIN_H,
    paddingHorizontal: space[12],
    paddingVertical: space[8],
    borderWidth: 1,
    borderRadius: radius.md,
  },
  slotRow: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  slotNum: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bank: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
})
