/**
 * 06 · Grades · At a glance. Stream C owns this folder. Stub: the estimated average and one row
 * per course from `/grades`, computed with @review/grades.
 * To do (Figma 14:319): six stat cards, the semester bar chart with the Grade / vs target / Needed
 * switch, semester pages, the one-time ihatemygrades import, and offline edits.
 */
import { displayGrade, fmt, overallEstimate, summarize } from '@review/grades'
import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { GradeCourseRow, NavHeader, Screen, StatCard, Text } from '@/components'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { space } from '@/theme/tokens'

export function Grades() {
  const client = useClient()
  const grades = useRequest(() => client.grades(), [client])
  const courses = grades.data?.courses.map((g) => g.course) ?? []
  const overall = overallEstimate(courses)
  return (
    <Screen header={<NavHeader title="Grades" />}>
      <View style={styles.body}>
        <Text variant="h2">At a Glance</Text>
        <View style={styles.stats}>
          <StatCard
            label="Estimated average"
            value={overall.average === null ? '–' : `${fmt(overall.average)}%`}
            icon="chart-line-up"
          />
          <StatCard label="Courses" value={String(courses.length)} icon="books" tone="accent" />
        </View>
        {grades.error && <Text color="dangerDefault">{grades.error.message}</Text>}
        {courses.map((c) => {
          const s = summarize(c)
          return (
            <GradeCourseRow
              key={c.id}
              code={c.code}
              name={c.name}
              flag={c.term}
              grade={`${fmt(displayGrade(c).value)}%`}
              graded={`${Math.round(s.gradedWeight)}% graded`}
              stripe={c.color}
              onPress={() => router.push({ pathname: '/grades/[id]', params: { id: c.id } })}
            />
          )
        })}
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space[20], paddingTop: space[12], gap: space[12] },
  stats: { flexDirection: 'row', gap: 9 },
})
