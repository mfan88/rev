/**
 * 07 · Grades · Course detail (Figma 15:409): the grade summary, what you need (`neededFor`),
 * categories with their items and scores (tap a category to edit), pass rules, and the
 * registrar's final grade. Every edit is saved to the offline grades store, which PUTs it.
 */
import {
  type Category,
  type CategoryStatus,
  type Course,
  displayGrade,
  fmt,
  itemsOf,
  pct,
  type RuleStatus,
  summarize,
} from '@review/grades'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import {
  Badge,
  Button,
  GradeCategoryRow,
  Icon,
  IconButton,
  NavHeader,
  Screen,
  Text,
} from '@/components'
import { useLayout } from '@/hooks/use-layout'
import { useTheme } from '@/hooks/use-theme'
import { radius, space, tones } from '@/theme/tokens'
import { needCard } from '../grades/model'
import { useGrades } from '../grades/store'
import { addItem, removeItem, renameItem, scoreFrom, setFinal, setScore } from './edit'
import { ExamAndTarget } from './exam-target'
import { Field } from './field'

export function CourseGrade({ id }: { id: string }) {
  const grades = useGrades()
  const course = grades.getCourse(id)
  const [menu, setMenu] = useState(false)
  // Desktop: a readable column in the middle of the main area instead of a full-width stretch.
  const column = useLayout().wide ? styles.column : undefined
  if (!course)
    return (
      <Screen header={<NavHeader title="Course" />}>
        <View style={styles.body}>
          <Text color="textSecondary">
            {grades.status === 'loading' || grades.status === 'syncing'
              ? 'Loading…'
              : 'This course is not here any more.'}
          </Text>
        </View>
      </Screen>
    )
  return (
    <Screen
      contentStyle={column}
      header={
        <NavHeader
          title={course.code}
          right={<IconButton icon="dots-three" label="More" onPress={() => setMenu((m) => !m)} />}
        />
      }
    >
      <View style={styles.body}>
        {menu && <CourseMenu course={course} onClose={() => setMenu(false)} />}
        <Summary course={course} />
        <NeedCard course={course} />
        <ExamAndTarget course={course} />
        <Text variant="h2">Categories</Text>
        <Categories course={course} />
        {summarize(course).rules.map((r) => (
          <PassRuleRow key={r.id} rule={r} />
        ))}
        <View style={styles.spacerSm} />
        <FinalGrade course={course} />
      </View>
    </Screen>
  )
}

function Summary({ course }: { course: Course }) {
  const { colors } = useTheme()
  const s = summarize(course)
  const g = displayGrade(course)
  return (
    <View style={[styles.summary, { backgroundColor: colors.bgInverse }]}>
      <Text variant="bodySm" color="textMuted" numberOfLines={1}>
        {`${course.name} · ${course.term}`}
      </Text>
      <View style={styles.valueRow}>
        <Text variant="displayLg" color="textInverse">
          {fmt(g.value)}
        </Text>
        <View style={styles.valueSide}>
          <Text variant="bodySm" color="textMuted" style={styles.right}>
            {`${Math.round(s.gradedWeight)}% graded`}
          </Text>
          <Text variant="bodySm" color="textMuted" style={styles.right}>
            {`Target ${course.target}%`}
          </Text>
        </View>
      </View>
      <Text variant="bodySm" color="textMuted">
        {g.source === 'override' ? 'Final grade from the registrar' : 'Calculated on work so far'}
      </Text>
    </View>
  )
}

function NeedCard({ course }: { course: Course }) {
  const { colors } = useTheme()
  const n = needCard(course)
  const t = tones[n.tone]
  return (
    <View style={[styles.need, { backgroundColor: colors[t.bg] }]}>
      <View style={[styles.tile, { backgroundColor: colors.bgSurface }]}>
        <Icon name="target" size={22} color={t.solid} />
      </View>
      <View style={styles.needText}>
        <Text variant="bodyMdStrong" color={t.fg}>
          {n.title}
        </Text>
        {n.detail !== '' && (
          <Text variant="bodySm" color="textSecondary">
            {n.detail}
          </Text>
        )}
      </View>
    </View>
  )
}

/** "35% · 4 of 4 graded · group project", or where a moved weight went. */
function weightLine(course: Course, cat: Category, st: CategoryStatus): string {
  const all = itemsOf(cat).filter((i) => !i.missed)
  const graded = all.filter((i) => pct(i) !== null).length
  const parts = [`${fmt(st.weight, 0)}`]
  if (st.weight === 0 && cat.reweighted && cat.reweightTo) {
    const to = course.categories.find((c) => c.id === cat.reweightTo)
    parts.push(`moved to ${to?.name.toLowerCase() ?? 'another category'}`)
  } else if (all.length > 1) parts.push(`${graded} of ${all.length} graded`)
  if (cat.dropLowest) parts.push(`lowest ${cat.dropLowest} dropped`)
  if (cat.note && cat.note.length <= 32) parts.push(cat.note)
  return parts.join(' · ')
}

function Categories({ course }: { course: Course }) {
  const { colors } = useTheme()
  const [open, setOpen] = useState<string | null>(null)
  const s = summarize(course)
  const failed = new Set(s.rules.filter((r) => r.state === 'failed').map((r) => r.categoryId))
  return (
    <View
      style={[
        styles.list,
        { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
      ]}
    >
      {course.categories.map((cat, i) => {
        const st = s.categories[cat.id]!
        return (
          <View key={cat.id}>
            {i > 0 && <View style={[styles.divider, { backgroundColor: colors.borderDefault }]} />}
            <GradeCategoryRow
              name={cat.name}
              weight={weightLine(course, cat, st)}
              score={fmt(st.average)}
              progress={(st.average ?? 0) / 100}
              color={failed.has(cat.id) ? 'dangerDefault' : 'brandPrimary'}
              onPress={() => setOpen((o) => (o === cat.id ? null : cat.id))}
            />
            {open === cat.id && <ItemsEditor course={course} cat={cat} dropped={st.dropped} />}
          </View>
        )
      })}
    </View>
  )
}

function ItemsEditor({
  course,
  cat,
  dropped,
}: {
  course: Course
  cat: Category
  dropped: string[]
}) {
  const { colors } = useTheme()
  const { save } = useGrades()
  return (
    <View style={[styles.items, { backgroundColor: colors.bgSubtle }]}>
      {cat.items.length === 0 && (
        <Text variant="bodySm" color="textMuted">
          No items yet.
        </Text>
      )}
      {cat.items.map((item) => (
        <ItemRow
          key={item.id}
          name={item.name}
          earned={item.score ? String(item.score.earned) : ''}
          total={item.score ? String(item.score.total) : ''}
          dropped={dropped.includes(item.id)}
          missed={!!item.missed}
          onName={(name) => name !== item.name && save(renameItem(course, cat.id, item.id, name))}
          onScore={(earned, total) => {
            const score = scoreFrom(earned, total)
            const same =
              (score === null && !item.score) ||
              (score &&
                item.score &&
                score.earned === item.score.earned &&
                score.total === item.score.total)
            if (!same) save(setScore(course, cat.id, item.id, score))
          }}
          onRemove={() => save(removeItem(course, cat.id, item.id))}
        />
      ))}
      <Button
        label="Add item"
        kind="secondary"
        icon="plus"
        onPress={() => save(addItem(course, cat.id).course)}
      />
    </View>
  )
}

type ItemRowProps = {
  name: string
  earned: string
  total: string
  dropped: boolean
  missed: boolean
  onName: (name: string) => void
  onScore: (earned: string, total: string) => void
  onRemove: () => void
}

/** One item: name, "earned / out of", remove. Fields save on blur or return. */
function ItemRow(p: ItemRowProps) {
  const [name, setName] = useState(p.name)
  const [earned, setEarned] = useState(p.earned)
  const [total, setTotal] = useState(p.total || '100')
  useEffect(() => setName(p.name), [p.name])
  useEffect(() => setEarned(p.earned), [p.earned])
  useEffect(() => setTotal(p.total || '100'), [p.total])
  const commitScore = () => p.onScore(earned, total)
  return (
    <View style={styles.itemRow}>
      <View style={styles.itemName}>
        <Field
          size="sm"
          value={name}
          onChangeText={setName}
          onBlur={() => p.onName(name)}
          onSubmitEditing={() => p.onName(name)}
          accessibilityLabel="Item name"
        />
        {(p.dropped || p.missed) && (
          <Text variant="labelSm" color="textMuted">
            {p.missed ? 'Missed' : 'Dropped (lowest)'}
          </Text>
        )}
      </View>
      <Field
        size="sm"
        containerStyle={styles.num}
        value={earned}
        placeholder="—"
        onChangeText={setEarned}
        onBlur={commitScore}
        onSubmitEditing={commitScore}
        keyboardType="decimal-pad"
        accessibilityLabel={`${p.name} score`}
      />
      <Text variant="bodyMd" color="textMuted">
        /
      </Text>
      <Field
        size="sm"
        containerStyle={styles.num}
        value={total}
        onChangeText={setTotal}
        onBlur={commitScore}
        onSubmitEditing={commitScore}
        keyboardType="decimal-pad"
        accessibilityLabel={`${p.name} out of`}
      />
      <IconButton icon="x" label={`Remove ${p.name}`} kind="ghost" onPress={p.onRemove} />
    </View>
  )
}

function PassRuleRow({ rule }: { rule: RuleStatus }) {
  const { colors } = useTheme()
  const tone = rule.state === 'met' ? 'success' : rule.state === 'failed' ? 'danger' : 'warning'
  return (
    <View style={[styles.rule, { backgroundColor: colors[tones[tone].bg] }]}>
      <Icon
        name={rule.state === 'met' ? 'check-circle' : 'warning'}
        size={20}
        color={tones[tone].solid}
      />
      <Text variant="bodyMd" style={styles.ruleText}>
        {`Pass rule: ${rule.label}`}
      </Text>
      <Badge
        label={rule.state === 'met' ? 'Met' : rule.state === 'failed' ? 'Failed' : 'Pending'}
        tone={rule.state === 'met' ? 'success' : rule.state === 'failed' ? 'danger' : 'neutral'}
      />
    </View>
  )
}

function FinalGrade({ course }: { course: Course }) {
  const { save } = useGrades()
  const saved = course.finalOverride == null ? '' : String(course.finalOverride)
  const [text, setText] = useState(saved)
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => setText(saved), [saved])
  const submit = () => {
    const next = setFinal(course, text)
    if (next === 'invalid') return setMsg('Enter a grade from 0 to 100, or leave it empty.')
    save(next)
    setMsg(next.finalOverride == null ? 'Cleared. The calculated grade is back.' : 'Saved.')
  }
  return (
    <>
      <Text variant="h2">Final course grade</Text>
      <Text variant="bodySm" color="textSecondary">
        When the registrar posts it, enter it here. It replaces the calculated grade, including in
        your average across semesters.
      </Text>
      <Field
        value={text}
        onChangeText={(t) => {
          setText(t)
          setMsg(null)
        }}
        onSubmitEditing={submit}
        placeholder="Not posted yet"
        suffix="%"
        keyboardType="decimal-pad"
        accessibilityLabel="Final course grade"
      />
      <Button
        label="Save final grade"
        kind="secondary"
        onPress={submit}
        disabled={text === saved}
      />
      {msg && (
        <Text variant="bodySm" color={msg.startsWith('Enter') ? 'dangerDefault' : 'textMuted'}>
          {msg}
        </Text>
      )}
    </>
  )
}

/** The ⋯ menu: delete the course (asks twice). */
function CourseMenu({ course, onClose }: { course: Course; onClose: () => void }) {
  const { colors } = useTheme()
  const { remove } = useGrades()
  const [armed, setArmed] = useState(false)
  return (
    <View
      style={[
        styles.menu,
        { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          if (!armed) return setArmed(true)
          remove(course.id)
          onClose()
          router.back()
        }}
        style={styles.menuItem}
      >
        <Icon name="x" size={20} color="dangerDefault" />
        <Text variant="bodyMdStrong" color="dangerDefault">
          {armed ? `Tap again to delete ${course.code}` : 'Delete course'}
        </Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space[20], paddingTop: space[8], gap: 14 },
  summary: {
    borderRadius: radius.xl,
    paddingHorizontal: space[20],
    paddingVertical: 18,
    gap: space[4],
  },
  valueRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  valueSide: { alignItems: 'flex-end' },
  right: { textAlign: 'right' },
  need: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    paddingHorizontal: space[16],
    paddingVertical: 14,
    borderRadius: radius.xl,
  },
  tile: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  needText: { flex: 1, gap: 2 },
  list: { borderWidth: 1, borderRadius: radius.xl, overflow: 'hidden' },
  divider: { height: 1 },
  items: { paddingHorizontal: space[16], paddingVertical: space[12], gap: space[8] },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  itemName: { flex: 1, gap: 2 },
  num: { width: 56 },
  rule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: space[16],
    paddingVertical: space[12],
    borderRadius: radius.lg,
  },
  ruleText: { flex: 1 },
  spacerSm: { height: 6 },
  menu: { borderWidth: 1, borderRadius: radius.lg },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: space[16] },
  column: { width: '100%', maxWidth: 760, alignSelf: 'center' },
})
