import { Pressable, type PressableStateCallbackType, StyleSheet, View } from 'react-native'
import { radius, space } from '@/theme/tokens'
import { css, Ink, ink } from './ink'
import type { Upcoming } from './menu'

type Props = {
  items: Upcoming[]
  /** How many are left out. */
  more: number
  /** Said when there is nothing ahead. */
  empty: string
  /** Adds an exam date; left out while it is not known whether there is one. */
  onAdd?: () => void
}

/** Dated things ahead, soonest first, or a way to add the first one. */
export function ComingUp({ items, more, empty, onAdd }: Props) {
  if (!items.length)
    return (
      <View style={styles.empty}>
        <Ink color="textSecondary">{empty}</Ink>
        {onAdd && (
          <Pressable
            accessibilityRole="button"
            onPress={onAdd}
            // react-native-web also reports `focused`; the RN types do not know it.
            style={({ pressed, focused }: PressableStateCallbackType & { focused?: boolean }) => [
              styles.add,
              css({ outlineStyle: 'none', cursor: 'pointer' }),
              focused && { borderColor: ink.brandPrimary },
              pressed && { opacity: 0.8 },
            ]}
          >
            <Ink variant="labelMd" color="textLink">
              Add an exam date in Grades
            </Ink>
          </Pressable>
        )}
      </View>
    )
  return (
    <View>
      {items.map((item, i) => (
        <View key={item.id} style={[styles.item, i > 0 && styles.divided]}>
          <View
            style={[
              styles.mark,
              { backgroundColor: item.urgent ? ink.accentDefault : ink.brandPrimary },
            ]}
          />
          <View style={styles.names}>
            <Ink variant="bodyMdStrong" lines={1}>
              {item.title}
            </Ink>
            <Ink variant="bodySm" color="textMuted" lines={1}>
              {item.when}
            </Ink>
          </View>
          <Ink variant="codeMd" color={item.urgent ? 'accentDefault' : 'brandPrimaryHover'}>
            {item.countdown}
          </Ink>
        </View>
      ))}
      {more > 0 && (
        <Ink variant="bodySm" color="textMuted" style={styles.more}>
          {`+${more} more`}
        </Ink>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  empty: { gap: space[12], alignItems: 'flex-start' },
  add: {
    paddingHorizontal: space[12],
    paddingVertical: space[8],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: ink.borderStrong,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    paddingVertical: space[8],
  },
  divided: { borderTopWidth: 1, borderTopColor: ink.borderDefault },
  mark: { width: 3, alignSelf: 'stretch', borderRadius: radius.full },
  more: { paddingTop: space[8], paddingLeft: 15 },
  names: { flex: 1, minWidth: 0 },
})
