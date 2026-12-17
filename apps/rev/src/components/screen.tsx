import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native'
import { type Edge, SafeAreaView } from 'react-native-safe-area-context'
import { useTheme } from '@/hooks/use-theme'

type Props = {
  children: ReactNode
  /** Pinned above the scroll area, e.g. a `NavHeader`. */
  header?: ReactNode
  /** Pinned under the scroll area, e.g. an action bar or a `ChatComposer`. */
  footer?: ReactNode
  /** Floating buttons laid over the content, bottom corners. */
  overlay?: ReactNode
  /** Set false for screens that manage their own list (FlatList). */
  scroll?: boolean
  contentStyle?: ViewStyle
  edges?: Edge[]
}

/** The page frame every route uses: canvas background, safe areas, optional header and footer. */
export function Screen({
  children,
  header,
  footer,
  overlay,
  scroll = true,
  contentStyle,
  edges = ['top', 'bottom'],
}: Props) {
  const { colors } = useTheme()
  return (
    <SafeAreaView edges={edges} style={[styles.root, { backgroundColor: colors.bgCanvas }]}>
      {header}
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.content, contentStyle]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.root, contentStyle]}>{children}</View>
      )}
      {footer}
      {overlay && (
        <View pointerEvents="box-none" style={styles.overlay}>
          {overlay}
        </View>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingBottom: 96 },
  overlay: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: 46,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
})
