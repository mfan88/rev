import type { CourseSummary } from '@review/schema'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Icon, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { lookOf, spacedCode } from '@/screens/home/courses'
import { radius, space, tones } from '@/theme/tokens'

function CourseLabel({ course }: { course: CourseSummary }) {
  const { colors } = useTheme()
  return (
    <>
      <View style={[styles.dot, { backgroundColor: colors[tones[lookOf(course).tone].solid] }]} />
      <Text variant="codeSm">{spacedCode(course.code)}</Text>
      <Text variant="bodyMd" color="textSecondary" numberOfLines={1} style={styles.grow}>
        {course.title}
      </Text>
    </>
  )
}

/** The Course field: a select that opens its list in place. */
export function CoursePicker({
  courses,
  value,
  onChange,
  disabled,
  loading,
}: {
  courses: CourseSummary[]
  value?: string
  onChange: (code: string) => void
  disabled?: boolean
  loading?: boolean
}) {
  const { colors } = useTheme()
  const [open, setOpen] = useState(false)
  const current = courses.find((c) => c.code === value)
  return (
    <View
      style={[styles.box, { borderColor: colors.borderStrong, backgroundColor: colors.bgSurface }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Course"
        accessibilityState={{ expanded: open, disabled }}
        disabled={disabled || courses.length === 0}
        onPress={() => setOpen((o) => !o)}
        style={styles.row}
      >
        {current ? (
          <CourseLabel course={current} />
        ) : (
          <Text variant="bodyMd" color="textMuted" style={styles.grow}>
            {loading ? 'Loading courses…' : 'No courses yet'}
          </Text>
        )}
        <Icon name="caret-down" size={16} color="textSecondary" />
      </Pressable>
      {open &&
        courses.map((c) => {
          const on = c.code === value
          return (
            <Pressable
              key={c.code}
              accessibilityRole="menuitem"
              accessibilityState={{ selected: on }}
              onPress={() => {
                onChange(c.code)
                setOpen(false)
              }}
              style={({ pressed }) => [
                styles.row,
                styles.option,
                { borderTopColor: colors.borderDefault },
                (on || pressed) && {
                  backgroundColor: on ? colors.bgSelected : colors.bgSubtle,
                },
              ]}
            >
              <CourseLabel course={c} />
              {on && <Icon name="check" size={16} color="brandPrimary" />}
            </Pressable>
          )
        })}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  row: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[12],
  },
  option: { borderTopWidth: 1 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  grow: { flex: 1 },
})
