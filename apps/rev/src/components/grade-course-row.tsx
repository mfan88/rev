import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { radius, space } from '@/theme/tokens'
import { Text } from './text'

type Props = {
  code: string
  name: string
  /** One-line status, e.g. "Need 74% on what's left for 80". */
  flag: string
  grade: string
  /** e.g. "55% graded". */
  graded: string
  /** The course's own color from the grade calculator (`Course.color`). */
  stripe: string
  onPress?: () => void
}

/** Grades/Course row: stripe, code, name, flag and the grade. */
export function GradeCourseRow({ code, name, flag, grade, graded, stripe, onPress }: Props) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: pressed ? colors.bgSubtle : colors.bgSurface,
          borderColor: colors.borderDefault,
        },
      ]}
    >
      <View style={[styles.stripe, { backgroundColor: stripe }]} />
      <View style={styles.text}>
        <Text variant="bodyLgStrong" numberOfLines={1}>
          {code}
        </Text>
        <Text variant="bodySm" color="textMuted" numberOfLines={1}>
          {name}
        </Text>
        <Text variant="labelSm" color="textSecondary" numberOfLines={1}>
          {flag}
        </Text>
      </View>
      <View style={styles.grade}>
        <Text variant="h2">{grade}</Text>
        <Text variant="labelSm" color="textMuted">
          {graded}
        </Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: space[12],
    paddingHorizontal: space[16],
    paddingVertical: space[12],
    borderWidth: 1,
    borderRadius: radius.xl,
  },
  stripe: { width: 5, borderRadius: 3 },
  text: { flex: 1, gap: 2, justifyContent: 'center' },
  grade: { alignItems: 'flex-end', justifyContent: 'center', gap: 2 },
})
