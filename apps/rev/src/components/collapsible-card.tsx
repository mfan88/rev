import { type ReactNode, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { radius, shadow, space } from '@/theme/tokens'
import { Icon, type IconName } from './icon'
import { Text } from './text'

type Props = {
  title: string
  icon?: IconName
  /** Extra content in the header, before the caret. */
  right?: ReactNode
  defaultOpen?: boolean
  children: ReactNode
}

/** A surface card with a 60-tall header that folds its body away. */
export function CollapsibleCard({ title, icon, right, defaultOpen = true, children }: Props) {
  const { colors } = useTheme()
  const [open, setOpen] = useState(defaultOpen)
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.bgSurface,
          borderColor: colors.borderDefault,
          ...shadow.card(colors),
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={styles.header}
      >
        {icon && <Icon name={icon} size={20} />}
        <Text variant="h3" style={styles.title}>
          {title}
        </Text>
        {right}
        <Icon name={open ? 'caret-down' : 'caret-right'} size={18} color="textMuted" />
      </Pressable>
      {open && (
        <View style={[styles.body, { borderTopColor: colors.borderDefault }]}>{children}</View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    paddingHorizontal: space[20],
  },
  title: { flex: 1 },
  body: { borderTopWidth: 1, padding: space[20] },
})
