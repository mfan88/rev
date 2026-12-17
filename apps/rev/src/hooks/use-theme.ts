import { useColorScheme } from 'react-native'
import { type Colors, colors } from '@/theme/tokens'

/** The current color mode's tokens. Follows the system light/dark setting. */
export function useTheme(): { colors: Colors; dark: boolean } {
  const dark = useColorScheme() === 'dark'
  return { colors: dark ? colors.dark : colors.light, dark }
}
