import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { radius, shadow, space } from '@/theme/tokens'
import { Text } from './text'

type Props<T extends string> = {
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

/** Segmented/Control: equal-width segments on a subtle track; the active one is a raised surface. */
export function SegmentedControl<T extends string>({ options, value, onChange }: Props<T>) {
  const { colors } = useTheme()
  return (
    <View accessibilityRole="tablist" style={[styles.track, { backgroundColor: colors.bgSubtle }]}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[
              styles.segment,
              on && { backgroundColor: colors.bgSurface, ...shadow.card(colors) },
            ]}
          >
            <Text variant="labelMd" color={on ? 'textPrimary' : 'textSecondary'} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  track: {
    height: 42,
    flexDirection: 'row',
    gap: space[4],
    padding: space[4],
    borderRadius: radius.lg,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space[12],
    borderRadius: radius.md,
  },
})
