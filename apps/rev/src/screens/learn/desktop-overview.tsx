/**
 * Review Web 01 · Course overview (Figma 8:2), the main column only (the shell draws the rest):
 * page header with the final and the biggest gaps, four stat cards, and the Units card with one
 * row per top-level section and Sort by weakness. A row opens the unit's first page.
 */
import type { Exam, Item } from '@review/schema'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import { Badge, Button, Icon, type IconName, ProgressBar, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { liveItems, loadDeck, loadExam, loadManifest } from '@/lib/packs'
import { type CardMap, progress } from '@/lib/progress'
import { useClient } from '@/lib/session-context'
import { type DayTally, duration, summarize } from '@/lib/study-stats'
import { useRequest } from '@/lib/use-request'
import { finalLabel, lookOf, spacedCode } from '@/screens/home/courses'
import { useFinals, useGradeCourseFor } from '@/screens/home/use-finals'
import { type Colors, radius, shadow, space, type Tone } from '@/theme/tokens'
import { DesktopPage } from './desktop-page'
import { byWeakness, summaryOf, totalsOf, type Unit, type UnitStatus, unitsOf } from './overview'

const BADGE: Record<UnitStatus, { label: string; tone: Tone; bar: keyof Colors } | null> = {
  none: null,
  new: { label: 'Not started', tone: 'neutral', bar: 'textMuted' },
  weak: { label: 'Weak', tone: 'danger', bar: 'dangerDefault' },
  review: { label: 'Review', tone: 'accent', bar: 'accentDefault' },
  mastered: { label: 'Mastered', tone: 'success', bar: 'brandPrimary' },
}

/**
 * Card states and study tallies of one course with the time they were read, re-read after
 * every review.
 */
function useCardStates(code: string) {
  const client = useClient()
  const [read, setRead] = useState<{
    states: CardMap
    days: Record<string, DayTally>
    now: number
  }>(() => ({ states: new Map(), days: {}, now: Date.now() }))
  useEffect(() => {
    let live = true
    const load = () =>
      void Promise.all([progress.cardStates(code), progress.tallies(code)]).then(([s, days]) => {
        if (live) setRead({ states: s, days, now: Date.now() })
      })
    load()
    void progress.sync(client)
    const off = progress.subscribe(load)
    return () => {
      live = false
      off()
    }
  }, [code, client])
  return read
}

export function DesktopOverview({ code }: { code: string }) {
  const client = useClient()
  const [sorted, setSorted] = useState(false)
  const { states, days, now } = useCardStates(code)
  const study = useMemo(() => summarize(days, now), [days, now])
  const data = useRequest(async () => {
    const m = await loadManifest(client, code)
    const [practice, exams] = await Promise.all([
      m.has.practice
        ? loadDeck(client, code, 'practice')
            .then(liveItems)
            .catch(() => [] as Item[])
        : ([] as Item[]),
      Promise.all(m.exams.map((e) => loadExam(client, code, e.id).catch(() => undefined))),
    ])
    return { m, practice, exams: exams.filter((e): e is Exam => !!e) }
  }, [client, code])

  const d = data.data
  const units = useMemo(
    () => (d ? unitsOf(d.m.sections, d.practice, d.exams, states, now) : []),
    [d, states, now],
  )
  const totals = useMemo(
    () => (d ? totalsOf(d.practice, states, now) : undefined),
    [d, states, now],
  )
  const rows = sorted ? byWeakness(units) : units

  const { finals } = useFinals()
  const gradeCourse = useGradeCourseFor(code)
  const look = lookOf({ code, title: d?.m.title ?? code })
  const final = finalLabel(code, finals)
  const subtitle = d && [final ? `${final}.` : d.m.term, summaryOf(units)].join(' ')

  return (
    <DesktopPage
      title={`${spacedCode(code)} · ${look.short}`}
      subtitle={subtitle}
      actions={
        gradeCourse && (
          <Button
            kind="secondary"
            icon={null}
            label="Exam and target"
            onPress={() =>
              router.push({ pathname: '/grades/[id]', params: { id: gradeCourse.id } })
            }
          />
        )
      }
    >
      {data.loading && !d && <ActivityIndicator />}
      {data.error && <Text color="dangerDefault">{data.error.message}</Text>}
      {totals && (
        <View style={styles.stats}>
          <Stat
            icon="target"
            label="Mastery"
            value={`${totals.mastery}%`}
            note={`${totals.known} of ${totals.questions} known`}
          />
          <Stat
            icon="list-checks"
            label="Answered"
            value={String(totals.practiced)}
            note={
              study.today
                ? `${study.today} answer${study.today === 1 ? '' : 's'} today`
                : `${totals.reviews} answer${totals.reviews === 1 ? '' : 's'} in all`
            }
            good={study.today > 0}
          />
          <Stat
            icon="check"
            label="Accuracy"
            value={study.accuracy === undefined ? '–' : `${study.accuracy}%`}
            note={
              study.week.accuracy !== undefined
                ? `${study.week.accuracy}% in the last 7 days`
                : study.answers
                  ? 'Nothing in the last 7 days'
                  : 'Answer a question to start'
            }
            good={study.week.accuracy !== undefined && study.week.accuracy >= (study.accuracy ?? 0)}
          />
          <Stat
            icon="clock"
            label="Time studied"
            value={duration(study.week.ms)}
            note="This week"
            good={study.week.ms > 0}
            hint={`${duration(study.ms)} in all. Estimated from the gaps between your answers in a sitting.`}
          />
        </View>
      )}
      {d && (
        <UnitsCard
          units={rows}
          sorted={sorted}
          onSort={() => setSorted((s) => !s)}
          onOpen={(u) => u.first && router.setParams({ section: u.first })}
        />
      )}
    </DesktopPage>
  )
}

function Stat({
  icon,
  label,
  value,
  note,
  good,
  hint,
  onPress,
}: {
  icon: IconName
  label: string
  value: string
  note: string
  good?: boolean
  /** Extra screen-reader text, e.g. how a number is worked out. */
  hint?: string
  onPress?: () => void
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'link' : undefined}
      accessibilityLabel={`${label}: ${value}. ${note}`}
      accessibilityHint={hint}
      style={({ pressed }) => [
        styles.stat,
        {
          backgroundColor: pressed ? colors.bgSubtle : colors.bgSurface,
          borderColor: colors.borderDefault,
        },
      ]}
    >
      <View style={styles.statTop}>
        <Icon name={icon} size={16} color="textMuted" />
        <Text variant="labelSm" color="textMuted">
          {label}
        </Text>
      </View>
      <Text variant="h2">{value}</Text>
      <Text variant="bodySm" color={good ? 'successDefault' : 'textMuted'} numberOfLines={1}>
        {note}
      </Text>
    </Pressable>
  )
}

function UnitsCard({
  units,
  sorted,
  onSort,
  onOpen,
}: {
  units: Unit[]
  sorted: boolean
  onSort: () => void
  onOpen: (u: Unit) => void
}) {
  const { colors } = useTheme()
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.bgSurface,
          borderColor: colors.borderDefault,
          ...shadow.card(colors),
        },
      ]}
    >
      <View style={[styles.cardHead, { borderBottomColor: colors.borderDefault }]}>
        <Icon name="book-open-text" size={20} color="brandPrimary" />
        <Text variant="h3" style={styles.flex}>
          Units
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: sorted }}
          onPress={onSort}
          style={({ pressed }) => [
            styles.ghost,
            (pressed || sorted) && { backgroundColor: colors.bgSubtle },
          ]}
        >
          <Icon name="chart-bar" size={14} color="textSecondary" />
          <Text variant="labelSm" color="textSecondary">
            {sorted ? 'Course order' : 'Sort by weakness'}
          </Text>
        </Pressable>
      </View>
      {units.map((u, i) => (
        <UnitRow key={u.id} u={u} last={i === units.length - 1} onPress={() => onOpen(u)} />
      ))}
      {!units.length && (
        <Text color="textMuted" style={styles.empty}>
          This course has no units yet.
        </Text>
      )}
    </View>
  )
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

function UnitRow({ u, last, onPress }: { u: Unit; last: boolean; onPress: () => void }) {
  const { colors } = useTheme()
  const badge = BADGE[u.status]
  const meta = [
    u.questions ? plural(u.questions, 'question') : 'Notes only',
    u.longAnswers ? plural(u.longAnswers, 'long answer') : null,
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Unit ${u.no}, ${u.title}. ${meta}${badge ? `. ${badge.label}` : ''}`}
      disabled={!u.first}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.row,
        !last && { borderBottomColor: colors.borderDefault, borderBottomWidth: 1 },
        (pressed || hovered) && { backgroundColor: colors.bgSubtle },
      ]}
    >
      <View style={[styles.no, { backgroundColor: colors.bgSubtle }]}>
        <Text variant="codeSm" color="textSecondary">
          {u.no}
        </Text>
      </View>
      <View style={styles.flex}>
        <Text variant="labelMd" numberOfLines={1}>
          {u.title}
        </Text>
        <Text variant="bodySm" color="textMuted" numberOfLines={1}>
          {meta}
        </Text>
      </View>
      {badge && (
        <>
          <View style={styles.bar}>
            <ProgressBar value={u.status === 'new' ? 0 : u.mastery} color={badge.bar} />
          </View>
          <View style={styles.badge}>
            <Badge label={badge.label} tone={badge.tone} />
          </View>
        </>
      )}
      <Icon name="caret-right" size={18} color="textMuted" />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  stats: { flexDirection: 'row', gap: space[16] },
  stat: {
    flex: 1,
    minWidth: 0,
    gap: 6,
    padding: space[16],
    borderWidth: 1,
    borderRadius: radius.xl,
  },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  card: { borderWidth: 1, borderRadius: radius.xl, overflow: 'hidden' },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    paddingLeft: space[20],
    paddingRight: space[16],
    paddingVertical: space[16],
    borderBottomWidth: 1,
  },
  ghost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space[12],
    paddingVertical: 6,
    borderRadius: radius.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[16],
    paddingHorizontal: space[16],
    paddingVertical: space[12],
  },
  no: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: { width: 120 },
  badge: { width: 84, alignItems: 'flex-end' },
  empty: { padding: space[20] },
})
