import { useMemo } from 'react'
import { useTheme } from '@/hooks/use-theme'
import type { Colors } from '@/theme/tokens'
import HtmlDom from './dom'

type Props = {
  /** Pack HTML: a prompt, option, explanation or Learn section. */
  html: string
  size?: 'lg' | 'md'
  /** Text weight; `semibold` only where the design sets the prompt in semibold. */
  weight?: 'regular' | 'semibold'
  onLink?: (href: string) => void
  /** Text color, for HTML inside a tinted control (an option or chip); default text/primary. */
  color?: keyof Colors
}

/**
 * Pack HTML in the app's colors. Sizes itself to its content and does not scroll, so put it
 * inside a `Screen`. Each one is a webview on iOS: render a whole doc section or prompt with
 * one `Html`, not one per paragraph.
 */
export function Html({ html, size = 'lg', weight = 'regular', onLink, color }: Props) {
  const { colors: theme } = useTheme()
  const colors = useMemo(
    () => (color ? { ...theme, textPrimary: theme[color] } : theme),
    [theme, color],
  )
  return (
    <HtmlDom
      html={html}
      colors={colors}
      size={size}
      weight={weight}
      onLink={onLink ? async (href) => onLink(href) : undefined}
      // matchContents sizes the webview to its page in both directions; the width must come from
      // the layout instead, or a page that once measured wide stays wide and is clipped.
      dom={{ matchContents: true, scrollEnabled: false, containerStyle: { width: '100%' } }}
    />
  )
}
