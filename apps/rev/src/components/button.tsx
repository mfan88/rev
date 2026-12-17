import { Pressable, StyleSheet, type ViewStyle } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { radius, space } from '@/theme/tokens'
import { Icon, type IconName } from './icon'
import { Text } from './text'

type Props = {
  label: string
  onPress?: () => void
  kind?: 'primary' | 'secondary'
  /** Trailing icon; `arrow-right` in the Figma, `null` for none. */
  icon?: IconName | null
  disabled?: boolean
  style?: ViewStyle
}

/** Button: 48 tall, Primary (brand fill) or Secondary (surface with a strong border). */
export function Button({ label, onPress, kind = 'primary', icon = null, disabled, style }: Props) {
  const { colors } = useTheme()
  const primary = kind === 'primary'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        primary
          ? { backgroundColor: pressed ? colors.brandPrimaryHover : colors.brandPrimary }
          : {
              backgroundColor: pressed ? colors.bgSubtle : colors.bgSurface,
              borderColor: colors.borderStrong,
              borderWidth: 1,
            },
        disabled && styles.disabled,
        style,
      ]}
    >
      <Text variant="bodyMdStrong" color={primary ? 'textOnBrand' : 'textPrimary'}>
        {label}
      </Text>
      {icon && <Icon name={icon} size={18} color={primary ? 'textOnBrand' : 'textPrimary'} />}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[8],
    paddingHorizontal: space[20],
    borderRadius: radius.lg,
  },
  disabled: { opacity: 0.5 },
})
