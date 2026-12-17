import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { space } from '@/theme/tokens'
import { IconButton } from './icon-button'
import { Text } from './text'

type Props = {
  title: string
  /** Defaults to `router.back()`. */
  onBack?: () => void
  /** Optional right action, usually an `IconButton`; a same-size spacer keeps the title centred. */
  right?: ReactNode
}

/** Nav/Header: back button, centred title, optional right action. 56 tall. */
export function NavHeader({ title, onBack, right }: Props) {
  return (
    <View style={styles.base}>
      <IconButton icon="caret-left" label="Back" onPress={onBack ?? (() => router.back())} />
      <Text
        variant="bodyLgStrong"
        numberOfLines={1}
        style={styles.title}
        accessibilityRole="header"
      >
        {title}
      </Text>
      {right ?? <View style={styles.spacer} />}
    </View>
  )
}

const styles = StyleSheet.create({
  base: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[16],
  },
  title: { flex: 1, textAlign: 'center', lineHeight: 24 },
  spacer: { width: 44 },
})
