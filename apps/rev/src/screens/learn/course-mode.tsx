/**
 * The Learn / Practice / Exam switch under the course header (Figma "Mode"). Shared by streams A and B:
 * change it only with both in mind.
 */
import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { SegmentedControl } from '@/components'
import { space } from '@/theme/tokens'

const modes = [
  { value: 'learn', label: 'Learn' },
  { value: 'practice', label: 'Practice' },
  { value: 'exam', label: 'Exam' },
] as const

export type Mode = (typeof modes)[number]['value']

export function CourseMode({ code, mode }: { code: string; mode: Mode }) {
  return (
    <View style={styles.base}>
      <SegmentedControl
        options={modes}
        value={mode}
        onChange={(m) =>
          m !== mode &&
          router.replace({
            pathname:
              m === 'learn'
                ? '/course/[code]'
                : m === 'practice'
                  ? '/course/[code]/practice'
                  : '/course/[code]/exam',
            params: { code },
          })
        }
      />
    </View>
  )
}

const styles = StyleSheet.create({
  base: { paddingHorizontal: space[20], paddingTop: space[4], paddingBottom: space[8] },
})
