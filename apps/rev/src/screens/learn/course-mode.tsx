/**
 * The Learn / Practice switch under the course header (Figma "Mode"). Shared by streams A and B:
 * change it only with both in mind.
 */
import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { SegmentedControl } from '@/components'
import { space } from '@/theme/tokens'

const modes = [
  { value: 'learn', label: 'Learn' },
  { value: 'practice', label: 'Practice' },
] as const

export function CourseMode({ code, mode }: { code: string; mode: 'learn' | 'practice' }) {
  return (
    <View style={styles.base}>
      <SegmentedControl
        options={modes}
        value={mode}
        onChange={(m) =>
          m !== mode &&
          router.replace(
            m === 'learn'
              ? { pathname: '/course/[code]', params: { code } }
              : { pathname: '/course/[code]/practice', params: { code } },
          )
        }
      />
    </View>
  )
}

const styles = StyleSheet.create({
  base: { paddingHorizontal: space[20], paddingTop: space[4], paddingBottom: space[8] },
})
