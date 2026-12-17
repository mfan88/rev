import type { DocSection } from '@review/schema'
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { IconButton, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { radius, space } from '@/theme/tokens'

type Props = {
  open: boolean
  sections: DocSection[]
  current?: string
  onPick: (id: string) => void
  onClose: () => void
}

/** The course's section tree in a sheet. Parents with live children are headings, leaves open. */
export function SectionPicker({ open, sections, current, onPick, onClose }: Props) {
  const { colors } = useTheme()
  const rows = (list: DocSection[], depth: number): React.ReactNode[] =>
    list
      .filter((s) => !s.retired)
      .flatMap((s) => {
        const kids = s.children?.filter((c) => !c.retired) ?? []
        if (kids.length)
          return [
            <Text
              key={s.id}
              variant={depth ? 'labelMd' : 'labelXs'}
              color="textMuted"
              style={[styles.head, { paddingLeft: space[20] + depth * space[16] }]}
            >
              {depth ? s.title : s.title.toUpperCase()}
            </Text>,
            ...rows(kids, depth + 1),
          ]
        const on = s.id === current
        return [
          <Pressable
            key={s.id}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onPick(s.id)}
            style={({ pressed }) => [
              styles.row,
              { paddingLeft: space[20] + depth * space[16] },
              (on || pressed) && { backgroundColor: colors.bgSelected },
            ]}
          >
            <Text
              variant={on ? 'bodyMdStrong' : 'bodyMd'}
              color={on ? 'brandPrimary' : 'textPrimary'}
            >
              {s.title}
            </Text>
          </Pressable>,
        ]
      })
  return (
    <Modal
      visible={open}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.root, { backgroundColor: colors.bgSurface }]}>
        <View style={styles.top}>
          <Text variant="h3">Sections</Text>
          <IconButton icon="x" label="Close" onPress={onClose} />
        </View>
        <ScrollView contentContainerStyle={styles.list}>{rows(sections, 0)}</ScrollView>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space[20],
  },
  list: { paddingBottom: space[24] },
  head: { paddingTop: space[16], paddingBottom: space[4], paddingRight: space[20] },
  row: {
    paddingVertical: space[12],
    paddingRight: space[20],
    marginHorizontal: space[8],
    borderRadius: radius.md,
  },
})
