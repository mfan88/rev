import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { type Colors, radius } from '@/theme/tokens'

type Props = {
  /** 0 to 1; clamped. */
  value: number
  /** Fill color token; brand by default, a status color for grades. */
  color?: keyof Colors
}

/** Progress/Bar: a 6-tall rounded track. */
export function ProgressBar({ value, color = 'brandPrimary' }: Props) {
  const { colors } = useTheme()
  const v = Math.max(0, Math.min(1, value))
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }}
      style={[styles.track, { backgroundColor: colors.bgSelected }]}
    >
      <View style={[styles.fill, { width: `${v * 100}%`, backgroundColor: colors[color] }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  track: { height: 6, width: '100%', borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
})
