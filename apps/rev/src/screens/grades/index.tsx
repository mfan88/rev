/**
 * 06 · Grades · At a glance (Figma 14:319): six stat cards, the per-semester chart, the estimate
 * footnote and the course list for the chosen semester page. Data comes from the offline grades
 * store (`./store`), which syncs with `/grades`.
 */
import { type Course, displayGrade, fmt, semesterPages, summarize } from '@review/grades'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { GradeCourseRow, NavHeader, Screen, SegmentedControl, StatCard, Text } from '@/components'
import { useLayout } from '@/hooks/use-layout'
import { useTheme } from '@/hooks/use-theme'
import { radius, space } from '@/theme/tokens'
import { BarChart } from './bar-chart'
import { GradesDesktop } from './desktop'
import { type ChartMode, chartBars, flagFor, glanceStats, trackStatus } from './model'
import { useGrades } from './store'

const ALL = '__all__'

const MODES = [
  { value: 'grade', label: 'Grade' },
  { value: 'diff', label: 'vs target' },
  { value: 'needed', label: 'Needed' },
] as const satisfies readonly { value: ChartMode; label: string }[]

/** Picks the page to open on: the latest semester with work still left, else the latest. */
function defaultPage(pages: { semester: string; courses: Course[] }[]): string {
  const open = pages.filter((p) => p.courses.some((c) => displayGrade(c).source !== 'override'))
  return (open[0] ?? pages[pages.length - 1])?.semester ?? ALL
}

/** The Grades route: the desktop page on a wide window, else the iPhone layout below. */
export function Grades() {
  return useLayout().wide ? <GradesDesktop /> : <GradesMobile />
}

function GradesMobile() {
  const { colors } = useTheme()
  const grades = useGrades()
  const { courses } = grades
  const pages = useMemo(() => semesterPages(courses), [courses])
  const [picked, setPicked] = useState<string | null>(null)
  const [mode, setMode] = useState<ChartMode>('grade')
  const page =
    picked && (picked === ALL || pages.some((p) => p.semester === picked))
      ? picked
      : defaultPage(pages)
  const shown = page === ALL ? courses : (pages.find((p) => p.semester === page)?.courses ?? [])
  const stats = glanceStats(courses)
  const bars = chartBars(shown, mode)
  const status = trackStatus(shown)
  const targets = [...new Set(shown.map((c) => c.target))]
  const targetLabel = targets.length === 1 ? `Target ${targets[0]}%` : 'Target'

  // Figma: "Fall 2026 | Full year | Winter". Full year sits second when there are two pages.
  // Season alone ("Winter") when that is enough to tell the pages apart, as in the Figma.
  const seasons = pages.map((p) => p.semester.split(' ')[0] ?? p.semester)
  const short = new Set(seasons).size === seasons.length
  const options = pages.map((p, i) => ({
    value: p.semester,
    label: short && i > 0 ? seasons[i]! : p.semester,
  }))
  if (pages.length > 1) options.splice(1, 0, { value: ALL, label: 'Full year' })

  const empty = grades.status !== 'loading' && courses.length === 0

  return (
    <Screen header={<NavHeader title="Grades" />}>
      <View style={styles.body}>
        <Text variant="h2">At a Glance</Text>
        <View style={styles.stats}>
          {stats.map((s) => (
            <View key={s.key} style={styles.stat}>
              <StatCard label={s.label} value={s.value} icon={s.icon} tone={s.tone} />
            </View>
          ))}
        </View>
        <Text variant="bodySm" color="textMuted">
          An estimate: uses your final grade where you have entered one, and the calculated grade on
          work so far for the rest.
        </Text>
        <SyncLine />

        {empty ? (
          <View style={[styles.card, { backgroundColor: colors.bgSubtle }]}>
            <Text variant="h3">No courses yet</Text>
            <Text variant="bodySm" color="textSecondary">
              {grades.status === 'offline'
                ? 'Your courses load from the server the first time you are online.'
                : 'Courses from your outlines appear here once the server answers.'}
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.spacer} />
            <Text variant="h2">Course grades</Text>
            <View style={[styles.card, styles.chart, { backgroundColor: colors.brandSubtle }]}>
              {options.length > 1 && (
                <View style={styles.stretch}>
                  <SegmentedControl options={options} value={page} onChange={setPicked} />
                </View>
              )}
              <Text variant="bodyLgStrong" color="brandOnSubtle">
                {`${page === ALL ? 'Full year' : page} · ${shown.length} ${shown.length === 1 ? 'course' : 'courses'}`}
              </Text>
              <Legend mode={mode} target={targetLabel} />
              <BarChart bars={bars} mode={mode} />
              <View style={styles.stretch}>
                <SegmentedControl options={MODES} value={mode} onChange={setMode} />
              </View>
            </View>
            <View style={styles.spacer} />
            {(page === ALL ? pages : pages.filter((p) => p.semester === page)).map((p) => {
              const st = trackStatus(p.courses)
              return (
                <View key={p.semester} style={styles.group}>
                  <View style={styles.listHead}>
                    <Text variant="h2">{p.semester}</Text>
                    <Text variant="labelMd" color={st.ok ? 'successDefault' : 'warningDefault'}>
                      {(page === ALL ? st : status).text}
                    </Text>
                  </View>
                  {p.courses.map((c) => (
                    <GradeCourseRow
                      key={c.id}
                      code={c.code}
                      name={c.name}
                      flag={flagFor(c)}
                      grade={fmt(displayGrade(c).value)}
                      graded={
                        displayGrade(c).source === 'override'
                          ? 'final'
                          : `${Math.round(summarize(c).gradedWeight)}% graded`
                      }
                      stripe={c.color}
                      onPress={() =>
                        router.push({ pathname: '/grades/[id]', params: { id: c.id } })
                      }
                    />
                  ))}
                </View>
              )
            })}
          </>
        )}
      </View>
    </Screen>
  )
}

function Legend({ mode, target }: { mode: ChartMode; target: string }) {
  const { colors } = useTheme()
  const items =
    mode === 'grade'
      ? [
          { color: colors.brandPrimary, label: 'Current grade' },
          { color: colors.borderStrong, label: target },
        ]
      : mode === 'diff'
        ? [
            { color: colors.successDefault, label: 'Above target' },
            { color: colors.dangerDefault, label: 'Below target' },
          ]
        : [{ color: colors.brandPrimary, label: 'Score needed on what’s left' }]
  return (
    <View style={styles.legend}>
      {items.map((i) => (
        <View key={i.label} style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: i.color }]} />
          <Text variant="bodySm" color="textSecondary">
            {i.label}
          </Text>
        </View>
      ))}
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
  body: { paddingHorizontal: space[20], paddingTop: space[12], gap: 14 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  stat: { flexBasis: '47%', flexGrow: 1 },
  spacer: { height: 10 },
  card: { borderRadius: radius.xl, padding: space[16], gap: 14 },
  chart: { alignItems: 'center' },
  stretch: { alignSelf: 'stretch' },
  legend: { flexDirection: 'row', gap: space[16] },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: radius.full },
  group: { gap: 14 },
  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
})
