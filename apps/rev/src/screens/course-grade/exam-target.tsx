/**
 * The course's target grade and final exam (date, start time, room). Saved on the grade course,
 * so they sync through /grades to every device; Home's countdown and the course overview read the
 * exam from there (`screens/home/use-finals.ts`).
 */
import type { Course } from '@review/grades'
import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button, Icon, Text } from '@/components'
import { useLayout } from '@/hooks/use-layout'
import { useTheme } from '@/hooks/use-theme'
import { FINALS, packCode } from '@/screens/home/courses'
import { DeskButton } from '@/screens/practice/desktop'
import { radius, shadow, space } from '@/theme/tokens'
import { useGrades } from '../grades/store'
import { setExam, setTarget } from './edit'
import { Field } from './field'

type Form = { target: string; date: string; time: string; room: string }

function formOf(course: Course): Form {
  // A course with no saved exam shows the built-in date, so saving keeps it.
  const code = packCode(course.code)
  const exam = course.exam === undefined ? (code ? FINALS[code] : undefined) : course.exam
  return {
    target: String(course.target),
    date: exam?.date ?? '',
    time: exam?.time ?? '',
    room: exam?.room ?? '',
  }
}

const ERRORS = {
  target: 'Enter a target from 0 to 100.',
  'invalid-date': 'Enter the date as YYYY-MM-DD, for example 2026-12-19.',
  'invalid-time': 'Enter the time as HH:MM in 24-hour time, for example 14:00.',
} as const

export function ExamAndTarget({ course }: { course: Course }) {
  const { save } = useGrades()
  const { colors } = useTheme()
  const wide = useLayout().wide
  const saved = useMemo(() => formOf(course), [course])
  const [form, setForm] = useState(saved)
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => setForm(saved), [saved])
  const dirty = (Object.keys(form) as (keyof Form)[]).some((k) => form[k] !== saved[k])
  const set = (k: keyof Form) => (t: string) => {
    setForm((f) => ({ ...f, [k]: t }))
    setMsg(null)
  }
  const done = course.exam?.done ?? false

  const submit = (markDone = done) => {
    const withTarget = setTarget(course, form.target)
    if (withTarget === 'invalid') return setMsg(ERRORS.target)
    const next = setExam(withTarget, { ...form, done: markDone })
    if (typeof next === 'string') return setMsg(ERRORS[next])
    save(next)
    setMsg(
      next.exam === null
        ? 'Saved. No exam date for this course.'
        : markDone
          ? 'Saved. The exam is marked as written.'
          : 'Saved.',
    )
  }

  const note = msg && (
    <Text
      variant="bodySm"
      color={msg.startsWith('Enter') ? 'dangerDefault' : 'textMuted'}
      style={wide ? styles.flex : undefined}
      accessibilityLiveRegion="polite"
    >
      {msg}
    </Text>
  )
  const about =
    "Enter the date and time in Toronto time; each device shows it on its own clock. The exam shows in Home's countdown on every device. Leave the date empty if there is no final."

  return (
    <View
      style={
        wide
          ? [
              styles.card,
              { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
              shadow.card(colors),
            ]
          : styles.root
      }
    >
      {wide ? (
        <View style={styles.head}>
          <Icon name="clock-countdown" size={20} color="brandPrimary" />
          <View style={styles.flex}>
            <Text variant="bodyLgStrong" accessibilityRole="header">
              Exam and target
            </Text>
            <Text variant="bodySm" color="textSecondary">
              {about}
            </Text>
          </View>
        </View>
      ) : (
        <>
          <Text variant="h2">Exam and target</Text>
          <Text variant="bodySm" color="textSecondary">
            {about}
          </Text>
        </>
      )}
      <View style={[styles.fields, wide && styles.row]}>
        <Labeled label="Target" wide={wide} narrow>
          <Field
            size={wide ? 'sm' : 'lg'}
            value={form.target}
            onChangeText={set('target')}
            suffix="%"
            keyboardType="decimal-pad"
            accessibilityLabel="Target grade"
          />
        </Labeled>
        <Labeled label="Exam date" wide={wide}>
          <Field
            size={wide ? 'sm' : 'lg'}
            value={form.date}
            onChangeText={set('date')}
            placeholder="YYYY-MM-DD"
            autoCorrect={false}
            keyboardType="numbers-and-punctuation"
            accessibilityLabel="Exam date, YYYY-MM-DD"
          />
        </Labeled>
        <Labeled label="Start time" wide={wide} narrow>
          <Field
            size={wide ? 'sm' : 'lg'}
            value={form.time}
            onChangeText={set('time')}
            placeholder="HH:MM"
            autoCorrect={false}
            keyboardType="numbers-and-punctuation"
            accessibilityLabel="Exam start time, 24-hour, Toronto time"
          />
        </Labeled>
        <Labeled label="Room" wide={wide}>
          <Field
            size={wide ? 'sm' : 'lg'}
            value={form.room}
            onChangeText={set('room')}
            placeholder="Building and room"
            accessibilityLabel="Exam room"
          />
        </Labeled>
      </View>
      {wide ? (
        <View style={styles.deskActions}>
          {note || <View style={styles.flex} />}
          {!!form.date && (
            <DeskButton
              kind="secondary"
              label={done ? 'Mark as not written' : 'Mark exam as written'}
              onPress={() => submit(!done)}
            />
          )}
          <DeskButton label="Save" icon="check" onPress={() => submit()} disabled={!dirty} />
        </View>
      ) : (
        <View style={styles.actions}>
          <Button label="Save" onPress={() => submit()} disabled={!dirty} style={styles.full} />
          {!!form.date && (
            <Button
              kind="secondary"
              label={done ? 'Mark as not written' : 'Mark exam as written'}
              onPress={() => submit(!done)}
              style={styles.full}
            />
          )}
        </View>
      )}
      {!wide && note}
    </View>
  )
}

function Labeled({
  label,
  wide,
  narrow,
  children,
}: {
  label: string
  wide: boolean
  narrow?: boolean
  children: React.ReactNode
}) {
  return (
    <View style={wide ? (narrow ? styles.cellNarrow : styles.cell) : undefined}>
      <Text variant="labelSm" color="textSecondary" style={styles.label}>
        {label}
      </Text>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { gap: space[8] },
  flex: { flex: 1 },
  card: {
    gap: space[16],
    padding: space[20],
    borderWidth: 1,
    borderRadius: radius.xl,
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space[12] },
  deskActions: { flexDirection: 'row', alignItems: 'center', gap: space[12] },
  fields: { gap: space[12] },
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  cell: { flex: 2 },
  cellNarrow: { flex: 1 },
  label: { marginBottom: space[4] },
  actions: { gap: space[8] },
  full: { alignSelf: 'stretch' },
})
