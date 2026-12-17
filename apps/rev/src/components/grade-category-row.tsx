import { Pressable, StyleSheet, View } from 'react-native'
import type { Colors } from '@/theme/tokens'
import { space } from '@/theme/tokens'
import { ProgressBar } from './progress-bar'
import { Text } from './text'

type Props = {
  name: string
  /** e.g. "35% of grade · 3 of 4 graded". */
  weight: string
  score: string
  /** 0 to 1. */
  progress: number
  color?: keyof Colors
  onPress?: () => void
}

/** Grades/Category row: name, weight line, score and a progress bar. */
export function GradeCategoryRow({ name, weight, score, progress, color, onPress }: Props) {
  return (
    <Pressable accessibilityRole="button" disabled={!onPress} onPress={onPress} style={styles.base}>
      <View style={styles.top}>
        <View style={styles.name}>
          <Text variant="bodyMdStrong">{name}</Text>
          <Text variant="bodySm" color="textMuted">
            {weight}
          </Text>
        </View>
        <Text variant="bodyLgStrong">{score}</Text>
      </View>
      <ProgressBar value={progress} color={color} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: { gap: space[8], paddingHorizontal: space[16], paddingVertical: space[12] },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { gap: 2, flexShrink: 1 },
})
