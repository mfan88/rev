import { useEffect, useRef } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { radius, space } from '@/theme/tokens'
import { css, Ink, ink } from './ink'
import { type Action, numberedActions } from './menu'

type Props = {
  actions: Action[]
  /** Whether rows show the number key that runs them. */
  numbered: boolean
  selected: number
  onSelect: (index: number) => void
  onRun: (action: Action) => void
}

function Key({ n, on }: { n: number; on: 'textOnBrand' | 'textMuted' | 'brandOnSubtle' }) {
  return (
    <View style={[styles.key, { borderColor: `${ink[on]}66` }]}>
      <Ink variant="codeSm" color={on}>
        {n}
      </Ink>
    </View>
  )
}

function Row({ action, n, selected }: { action: Action; n?: number; selected: boolean }) {
  const { kind, title, detail, fact, urgent } = action
  if (kind === 'due') {
    const main = selected ? 'textOnBrand' : 'textPrimary'
    const sub = selected ? 'textOnBrand' : 'textMuted'
    return (
      <>
        {n && <Key n={n} on={sub} />}
        <View style={styles.names}>
          <Ink variant="h3" color={main} lines={1}>
            {title}
          </Ink>
          <Ink variant="bodySm" color={sub} lines={1}>
            {detail}
          </Ink>
        </View>
        {fact && (
          <Ink variant="codeMd" color={selected ? main : urgent ? 'accentDefault' : sub}>
            {fact}
          </Ink>
        )}
        <Ink variant="h3" color={main}>
          →
        </Ink>
      </>
    )
  }
  return (
    <>
      {n && <Key n={n} on={selected ? 'brandOnSubtle' : 'textMuted'} />}
      <Ink
        variant="bodyMdStrong"
        color={selected ? 'textPrimary' : 'textSecondary'}
        lines={1}
        style={detail ? styles.title : styles.grow}
      >
        {title}
      </Ink>
      {detail && (
        <Ink
          variant="codeSm"
          color={selected ? 'brandOnSubtle' : 'textMuted'}
          lines={1}
          style={styles.code}
        >
          {detail}
        </Ink>
      )}
      <Ink variant="codeSm" color={selected ? 'brandOnSubtle' : 'textMuted'} style={styles.fact}>
        {fact ?? ''}
      </Ink>
    </>
  )
}

/** The numbered actions. Focus follows the selection, so Return and screen readers agree on it. */
export function QuickMenu({ actions, numbered, selected, onSelect, onRun }: Props) {
  const rows = useRef<(HTMLElement | null)[]>([])
  const id = actions[selected]?.id
  // By id as well: once the courses load, the first action is a different button.
  useEffect(() => {
    // Leave focus alone when it is on something outside the menu.
    const at = document.activeElement
    if (at && at !== document.body && !rows.current.some((r) => r === at)) return
    // The page is already in place, so do not scroll to the button.
    rows.current[selected]?.focus({ preventScroll: true })
  }, [selected, id])
  const keyed = numberedActions(actions)
  const button = (action: Action, i: number) => {
    const on = i === selected
    const fill = action.urgent ? ink.accentDefault : ink.brandPrimary
    return (
      <Pressable
        key={action.id}
        ref={(el) => {
          // On the web the ref is the button element.
          rows.current[i] = el as unknown as HTMLElement | null
        }}
        accessibilityRole="button"
        accessibilityLabel={[action.title, action.detail, action.id !== 'home' && action.fact]
          .filter(Boolean)
          .join(', ')}
        onPress={() => onRun(action)}
        onFocus={() => onSelect(i)}
        // Only a moving pointer selects: one resting here when the menu appears does not.
        onPointerMove={() => onSelect(i)}
        style={({ pressed }) => [
          styles.row,
          css({ outlineStyle: 'none', cursor: 'pointer' }),
          action.kind === 'due' && styles.due,
          action.kind === 'link' && styles.link,
          on &&
            (action.kind === 'due'
              ? { backgroundColor: fill, borderColor: fill }
              : { backgroundColor: ink.brandSubtle, borderColor: ink.brandPrimary }),
          pressed && styles.pressed,
        ]}
      >
        <Row
          action={action}
          n={numbered && !action.late ? keyed.indexOf(action) + 1 : undefined}
          selected={on}
        />
      </Pressable>
    )
  }
  const at = actions.map(button)
  const links = actions.findIndex((a) => a.kind === 'link')
  const split = links < 0 ? actions.length : links
  return (
    <View style={styles.root}>
      {at.slice(0, split)}
      {split < actions.length && <View style={styles.links}>{at.slice(split)}</View>}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { gap: space[8] },
  row: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    paddingHorizontal: space[12],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: ink.borderDefault,
    backgroundColor: ink.bgSurface,
  },
  due: { height: 68, paddingHorizontal: space[16], gap: space[16] },
  links: { flexDirection: 'row', gap: space[8] },
  link: { flex: 1 },
  title: { flexShrink: 1 },
  grow: { flex: 1 },
  fact: { flexShrink: 0 },
  names: { flex: 1, minWidth: 0 },
  code: { flexGrow: 1, flexShrink: 0 },
  key: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  pressed: { opacity: 0.85 },
})
