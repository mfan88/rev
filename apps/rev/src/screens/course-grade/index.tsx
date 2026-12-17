/**
 * 07 · Grades · Course detail. Stream C owns this folder. Stub: the grade and its categories.
 * To do (Figma 15:409): "what you need" card, pass rule, the final-grade override field and
 * save (PUT /grades/courses/:id with last-write-wins `updated`), item editing.
 */
import { categoryStatus, displayGrade, fmt, summarize } from '@review/grades'
import { StyleSheet, View } from 'react-native'
import { GradeCategoryRow, NavHeader, Screen, Text } from '@/components'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { space } from '@/theme/tokens'

export function CourseGrade({ id }: { id: string }) {
  const client = useClient()
  const grades = useRequest(() => client.grades(), [client])
  const course = grades.data?.courses.find((g) => g.id === id)?.course
  return (
    <Screen header={<NavHeader title={course?.code ?? 'Course'} />}>
      {course && (
        <View style={styles.body}>
          <Text variant="bodySm" color="textSecondary">
            {`${course.name} · ${course.term}`}
          </Text>
          <Text variant="statLg">{`${fmt(displayGrade(course).value)}%`}</Text>
          <Text variant="bodySm" color="textMuted">
            {`${Math.round(summarize(course).gradedWeight)}% graded · target ${course.target}%`}
          </Text>
          <Text variant="h2">Categories</Text>
          {course.categories.map((c) => {
            const st = categoryStatus(c, c.weight)
            return (
              <GradeCategoryRow
                key={c.id}
                name={c.name}
                weight={`${c.weight}% of grade · ${Math.round(st.done * 100)}% graded`}
                score={st.average === null ? '–' : `${fmt(st.average)}%`}
                progress={(st.average ?? 0) / 100}
              />
            )
          })}
        </View>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space[20], paddingTop: space[8], gap: space[8] },
})
