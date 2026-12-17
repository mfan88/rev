import { StyleSheet, View } from 'react-native'
import { Text } from '@/components/text'
import { htmlToText } from '@/screens/practice/lib/text'
import type { Colors, TypeVariant } from '@/theme/tokens'
import { Html } from './index'

/** True when pack HTML holds prerendered KaTeX, which plain text can't show. */
export const hasMath = (html: string) => html.includes('class="katex')

/**
 * Inline pack HTML (an option, an ordering step) inside a tappable control. Plain text when it
 * has no math; otherwise the KaTeX HTML in a webview that ignores touches, so the control still
 * gets the tap. Keep it to fields that need it: each math one is its own webview on iOS.
 */
export function MathText({
  html,
  variant = 'bodyMd',
  color = 'textPrimary',
  style,
}: {
  html: string
  variant?: TypeVariant
  color?: keyof Colors
  style?: object
}) {
  if (!hasMath(html))
    return (
      <Text variant={variant} color={color} style={style}>
        {htmlToText(html)}
      </Text>
    )
  return (
    <View pointerEvents="none" style={[styles.box, style]}>
      <Html html={html} size={variant.startsWith('bodyLg') ? 'lg' : 'md'} color={color} />
    </View>
  )
}

const styles = StyleSheet.create({ box: { minWidth: 0 } })
