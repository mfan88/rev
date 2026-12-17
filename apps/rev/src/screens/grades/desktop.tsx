/**
 * Desktop Grades page (Review Web 05 · Grades, 20:1879): the header with Add course, a semester
 * switch, the estimated-average card with a per-semester breakdown, and two columns of grade cards
 * for the chosen semester. Each card edits the registrar's final grade in place; its header opens
 * the course page for scores. Shown when `useLayout().wide`; the iPhone layout is in `./index`.
 */
import {
  type Course,
  displayGrade,
  fmt,
  overallEstimate,
  semesterPages,
  summarize,
} from '@review/grades'
import { type Href, router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Badge, Icon, type IconName, ProgressBar, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { radius, space, tones } from '@/theme/tokens'
import { setFinal } from '../course-grade/edit'
import { Field } from '../course-grade/field'
import {
  cardStatus,
  countedLine,
  defaultSemester,
  estimateNote,
  gradeLine,
  gradeText,
  semesterPills,
} from './desktop-model'
import { useGrades } from './store'

/** Below this content width the grade cards stack in one column. */
const TWO_COLUMNS = 640

export function GradesDesktop() {
  const { colors } = useTheme()
  const grades = useGrades()
  const { courses } = grades
  const pages = useMemo(() => semesterPages(courses), [courses])
  const [picked, setPicked] = useState<string | null>(null)
  const [width, setWidth] = useState(0)
  const semester =
    picked && pages.some((p) => p.semester === picked) ? picked : defaultSemester(pages)
  const shown = pages.find((p) => p.semester === semester)?.courses ?? []
  const columns = width >= TWO_COLUMNS ? 2 : 1
  const rows: Course[][] = []
  for (let i = 0; i < shown.length; i += columns) rows.push(shown.slice(i, i + columns))
  const empty = grades.status !== 'loading' && courses.length === 0

  return (
    <ScrollView
      style={{ backgroundColor: colors.bgSurface }}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.content} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={styles.header}>
          <View style={styles.title}>
            <Text variant="h1" style={styles.h1}>
              Grades
            </Text>
            <Text variant="bodyLg" color="textSecondary" style={styles.subtitle}>
              Weighted from each course outline, with pass rules applied
            </Text>
          </View>
          <SmallButton
            icon="plus"
            label="Add course"
            hint="Opens Add material to upload a course outline"
            onPress={() => router.navigate('/add-material?type=outline' as Href)}
          />
        </View>

        {pages.length > 1 && (
          <Segments
            options={pages.map((p) => p.semester)}
            value={semester ?? ''}
            onChange={setPicked}
          />
        )}

        {empty ? (
          <View style={[styles.card, styles.emptyCard, { borderColor: colors.borderDefault }]}>
            <Text variant="h3">No courses yet</Text>
            <Text variant="bodySm" color="textSecondary">
              {grades.status === 'offline'
                ? 'Your courses load from the server the first time you are online.'
                : 'Courses from your outlines appear here once the server answers.'}
            </Text>
          </View>
        ) : (
          <>
            <Estimate courses={courses} pages={pages} />
            <SyncLine />
            {rows.map((row) => (
              <View key={row.map((c) => c.id).join()} style={styles.row}>
                {row.map((c) => (
                  <GradeCard key={c.id} course={c} />
                ))}
                {row.length < columns && <View style={styles.cell} />}
              </View>
            ))}
          </>
        )}
      </View>
    </ScrollView>
  )
}

/** Small secondary button with a leading icon (Figma Button/Add course). */
function SmallButton({
  icon,
  label,
  hint,
  onPress,
}: {
  icon: IconName
  label: string
  hint?: string
  onPress: () => void
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.smallButton,
        {
          backgroundColor: pressed ? colors.bgSubtle : colors.bgSurface,
          borderColor: colors.borderStrong,
        },
      ]}
    >
      <Icon name={icon} size={16} color="textPrimary" />
      <Text variant="labelMd">{label}</Text>
    </Pressable>
  )
}

/** The semester switch: content-width segments on a bordered surface (Figma "Semesters"). */
function Segments({
  options,
  value,
  onChange,
}: {
  options: string[]
  value: string
  onChange: (v: string) => void
}) {
  const { colors } = useTheme()
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.segments,
        { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
      ]}
    >
      {options.map((o) => {
        const on = o === value
        return (
          <Pressable
            key={o}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o)}
            style={[styles.segment, on && { backgroundColor: colors.bgSelected }]}
          >
            <Text variant="labelMd" color={on ? 'textPrimary' : 'textSecondary'}>
              {o}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Estimated average across all semesters, with one pill per semester. */
function Estimate({
  courses,
  pages,
}: {
  courses: Course[]
  pages: ReturnType<typeof semesterPages>
}) {
  const { colors } = useTheme()
  const avg = overallEstimate(courses).average
  return (
    <View style={[styles.estimate, { backgroundColor: colors.brandSubtle }]}>
      <View style={styles.estimateValue}>
        <Text variant="labelXs" color="brandOnSubtle">
          {pages.length > 1 ? 'ESTIMATED AVERAGE · ALL SEMESTERS' : 'ESTIMATED AVERAGE'}
        </Text>
        <Text variant="displayLg" color="brandOnSubtle" style={styles.bigValue}>
          {fmt(avg)}
        </Text>
        <Text variant="bodySm" color="brandOnSubtle">
          {countedLine(courses)}
        </Text>
      </View>
      <View style={styles.breakdown}>
        <Text variant="bodySm" color="brandOnSubtle">
          {estimateNote(courses)}
        </Text>
        <View style={styles.pills}>
          {semesterPills(pages).map((p) => (
            <View key={p.semester} style={[styles.pill, { backgroundColor: colors.bgSurface }]}>
              <Text variant="labelSm" color="textSecondary">
                {p.semester}
              </Text>
              <Text variant="codeSm">{p.value}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  )
}

function GradeCard({ course }: { course: Course }) {
  const { colors } = useTheme()
  const s = summarize(course)
  const g = displayGrade(course)
  const final = g.source === 'override'
  const status = cardStatus(course)
  const tone = tones[status.tone]
  const failed = new Set(s.rules.filter((r) => r.state === 'failed').map((r) => r.categoryId))
  const open = () => router.push({ pathname: '/grades/[id]', params: { id: course.id } })
  return (
    <View
      style={[
        styles.card,
        styles.cell,
        { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
      ]}
    >
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${course.code} ${course.name}`}
        accessibilityHint="Opens the course to edit scores"
        onPress={open}
        style={styles.cardTop}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.chip, { backgroundColor: colors.bgSubtle }]}>
            <Text variant="codeSm">{course.code}</Text>
          </View>
          <Text variant="bodyMdStrong" style={[styles.flex, styles.body14]} numberOfLines={2}>
            {course.name}
          </Text>
          <Badge
            label={final ? 'Final grade' : 'Calculated'}
            tone={final ? 'success' : 'neutral'}
          />
        </View>
        <View style={styles.gradeRow}>
          <Text
            variant="displayLg"
            color={final ? 'successDefault' : 'textPrimary'}
            style={styles.grade}
          >
            {gradeText(g.value)}
          </Text>
          <Text variant="bodySm" color="textMuted" style={styles.flex}>
            {gradeLine(course)}
          </Text>
        </View>
      </Pressable>

      <View style={styles.categories}>
        {course.categories.map((cat) => {
          const st = s.categories[cat.id]!
          return (
            <View key={cat.id} style={styles.catRow}>
              <Text variant="bodyMd" style={[styles.flex, styles.body14]} numberOfLines={1}>
                {cat.name}
              </Text>
              <View style={[styles.weight, { backgroundColor: colors.bgSubtle }]}>
                <Text variant="codeSm" color="textSecondary">
                  {fmt(st.weight, 0)}
                </Text>
              </View>
              <View style={styles.bar}>
                <ProgressBar
                  value={(st.average ?? 0) / 100}
                  color={failed.has(cat.id) ? 'dangerDefault' : 'brandPrimary'}
                />
              </View>
              <Text variant="codeSm" style={styles.score}>
                {st.average === null ? '—' : fmt(st.average)}
              </Text>
            </View>
          )
        })}
      </View>

      <View style={[styles.status, { backgroundColor: colors[tone.bg] }]}>
        <Icon name={status.icon} size={16} color={tone.fg} />
        <Text variant="bodySm" color={tone.fg} style={styles.flex}>
          {status.text}
        </Text>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.borderDefault }]} />
      <FinalGradeField course={course} />
    </View>
  )
}

/** The registrar's final grade, edited in place: saves on blur or return; empty clears it. */
function FinalGradeField({ course }: { course: Course }) {
  const { colors } = useTheme()
  const { save } = useGrades()
  const saved = course.finalOverride == null ? '' : String(course.finalOverride)
  const [text, setText] = useState(saved)
  const [focused, setFocused] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => setText(saved), [saved])
  const commit = () => {
    if (text.trim() === saved) return setError(false)
    const next = setFinal(course, text)
    if (next === 'invalid') return setError(true)
    setError(false)
    save(next)
  }
  return (
    <View style={styles.final}>
      <Text variant="labelSm" color="textSecondary">
        Final grade
      </Text>
      <Field
        size="sm"
        value={text}
        suffix="%"
        placeholder="Add your registrar grade"
        keyboardType="decimal-pad"
        accessibilityLabel={`${course.code} final grade`}
        onChangeText={(t) => {
          setText(t)
          setError(false)
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false)
          commit()
        }}
        onSubmitEditing={commit}
        containerStyle={
          error
            ? { borderColor: colors.dangerDefault, borderWidth: 1.5 }
            : focused
              ? { borderColor: colors.brandPrimary, borderWidth: 1.5 }
              : undefined
        }
      />
      <Text variant="bodySm" color={error ? 'dangerDefault' : 'textMuted'}>
        {error
          ? 'Enter a grade from 0 to 100, or leave it empty.'
          : saved === ''
            ? 'Replaces the calculated grade once entered'
            : 'Clear it to go back to the calculated grade'}
      </Text>
    </View>
  )
}

/** Offline and pending-edit status, shown only when there is something to say. */
function SyncLine() {
  const { status, pending, error, sync } = useGrades()
  if (pending === 0 && status !== 'offline' && !error) return null
  const text =
    status === 'offline'
      ? `Offline. ${pending ? `${pending} ${pending === 1 ? 'change' : 'changes'} will sync later.` : 'Showing your saved copy.'}`
      : status === 'syncing'
        ? 'Syncing…'
        : pending
          ? `${pending} ${pending === 1 ? 'change' : 'changes'} waiting to sync.`
          : (error ?? '')
  return (
    <Text
      variant="labelSm"
      color={status === 'offline' || error ? 'warningDefault' : 'textMuted'}
      onPress={sync}
      accessibilityRole="button"
      accessibilityHint="Tries to sync now"
    >
      {text}
    </Text>
  )
}

const styles = StyleSheet.create({
  scroll: { alignItems: 'center' },
  content: {
    width: '100%',
    maxWidth: 1120,
    paddingHorizontal: 40,
    paddingTop: 32,
    paddingBottom: 40,
    gap: space[24],
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: space[12] },
  title: { flex: 1, gap: 6 },
  h1: { fontSize: 24, lineHeight: 32 },
  subtitle: { fontSize: 16, lineHeight: 24 },
  smallButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[16],
    paddingVertical: space[8],
    borderWidth: 1,
    borderRadius: radius.md,
  },
  segments: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: 2,
    padding: 2,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  segment: { paddingHorizontal: space[12], paddingVertical: 6, borderRadius: radius.sm },
  estimate: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 32,
    padding: space[24],
    borderRadius: radius.xl,
  },
  estimateValue: { gap: space[4] },
  bigValue: { fontSize: 48, lineHeight: 56 },
  breakdown: { flex: 1, minWidth: 260, gap: 10 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: space[4],
    borderRadius: radius.full,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space[16] },
  cell: { flex: 1, minWidth: 0 },
  card: { borderWidth: 1, borderRadius: radius.xl, padding: space[20], gap: space[16] },
  emptyCard: { gap: space[8] },
  cardTop: { gap: space[16] },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chip: { paddingHorizontal: space[8], paddingVertical: 2, borderRadius: radius.sm },
  flex: { flex: 1, minWidth: 0 },
  body14: { fontSize: 14, lineHeight: 21 },
  gradeRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space[12] },
  grade: { fontSize: 32, lineHeight: 40 },
  categories: { gap: 2 },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: space[12], paddingVertical: 6 },
  weight: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.sm },
  bar: { width: 80 },
  score: { width: 52, textAlign: 'right' },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[12],
    paddingVertical: 10,
    borderRadius: radius.md,
  },
  divider: { height: 1 },
  final: { gap: 6 },
})
