import { Pressable, StyleSheet } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { radius, shadow } from '@/theme/tokens'
import { Icon, type IconName } from './icon'

type Props = {
  label: string
  onPress?: () => void
  /** Brand fill (AI chat) or surface fill (search). */
  kind?: 'brand' | 'surface'
  icon?: IconName
}

/** Button/AI chat (floating): the 56 round button that opens the AI tutor sheet; also Home's search. */
export function FloatingButton({ label, onPress, kind = 'brand', icon = 'sparkle' }: Props) {
  const { colors } = useTheme()
  const brand = kind === 'brand'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: brand ? colors.brandPrimary : colors.bgSurface,
          borderColor: colors.borderDefault,
          borderWidth: brand ? 0 : 1,
          ...shadow.floating(colors),
        },
        pressed && { transform: [{ scale: 0.96 }] },
      ]}
    >
      <Icon
        name={icon}
        size={26}
        weight={brand && icon === 'sparkle' ? 'fill' : 'regular'}
        color={brand ? 'textOnBrand' : 'textPrimary'}
      />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
