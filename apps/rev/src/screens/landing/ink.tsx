import type { TextStyle, ViewStyle } from 'react-native'
import { Text } from '@/components/text'
import { type Colors, colors, type TypeVariant } from '@/theme/tokens'

/**
 * The landing is dark in light mode too. It is a console, and consoles and code blocks are dark
 * everywhere in the app, so it takes the dark token set instead of following the system.
 */
export const ink = colors.dark

/** CSS that react-native-web passes through but the RN style types do not know. */
export const css = (style: Record<string, string | number>) => style as ViewStyle & TextStyle

type Props = {
  children: React.ReactNode
  variant?: TypeVariant
  color?: keyof Colors
  style?: TextStyle
  lines?: number
}

/** `<Text>` in the landing's fixed dark colors. */
export function Ink({ color = 'textPrimary', style, lines, ...rest }: Props) {
  return <Text {...rest} numberOfLines={lines} style={[{ color: ink[color] }, style]} />
}
