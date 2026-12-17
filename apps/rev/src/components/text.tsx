import { Text as RNText, type TextProps } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { type Colors, type TypeVariant, type as typeRamp } from '@/theme/tokens'

type Props = TextProps & {
  /** A step of the type ramp; defaults to `bodyMd`. */
  variant?: TypeVariant
  /** A color token name; defaults to `textPrimary`. */
  color?: keyof Colors
}

/** Text in the Figma type ramp. Use this instead of React Native's `Text`. */
export function Text({ variant = 'bodyMd', color = 'textPrimary', style, ...rest }: Props) {
  const { colors } = useTheme()
  return <RNText style={[typeRamp[variant], { color: colors[color] }, style]} {...rest} />
}
