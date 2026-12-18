/**
 * The assistant panel's composer (Review Web "Chat Composer", 7:103): a multi-line field, then
 * Add material, the Tutor mode switch and Send. Enter sends; Shift+Enter adds a line; the field grows to 160 px. Desktop
 * only, so no voice input (the iPhone sheet keeps the shared `ChatComposer`).
 */
import { type ComponentRef, type RefObject, useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import { Icon, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { radius, space, type as typeRamp } from '@/theme/tokens'

const MIN_H = 42
const MAX_H = 160

type Props = {
  value: string
  onChange: (text: string) => void
  onSend: (text: string) => void
  disabled?: boolean
  placeholder: string
  tutorMode: boolean
  onToggleTutor: () => void
  onAttach: () => void
  /** When set, a lightbulb button brings back the hidden suggestions card. */
  onShowSuggestions?: () => void
  /** Set to a function that focuses the field and puts the cursor at the end. */
  focusRef: RefObject<(() => void) | undefined>
}

export function PanelComposer(p: Props) {
  const { colors } = useTheme()
  const input = useRef<ComponentRef<typeof TextInput>>(null)
  const ready = p.value.trim().length > 0 && !p.disabled
  const [height, setHeight] = useState(MIN_H)

  useEffect(() => {
    p.focusRef.current = () => {
      input.current?.focus()
      // Put the cursor after the prefilled text on the next frame, once the value has landed.
      setTimeout(() => {
        const el = input.current as unknown as {
          value?: string
          setSelectionRange?: (a: number, b: number) => void
        }
        const n = el?.value?.length ?? 0
        el?.setSelectionRange?.(n, n)
      }, 0)
    }
  }, [p.focusRef])

  const send = () => {
    if (ready) p.onSend(p.value.trim())
  }

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.bgSurface,
          borderColor: colors.borderDefault,
          boxShadow: `0px 8px 24px -6px ${colors.shadow}0A, 0px 1px 3px ${colors.shadow}0F`,
        },
      ]}
    >
      <TextInput
        ref={input}
        value={p.value}
        onChangeText={p.onChange}
        placeholder={p.placeholder}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Message the assistant"
        multiline
        onContentSizeChange={(e) => setHeight(e.nativeEvent.contentSize.height)}
        onKeyPress={(e) => {
          const key = e.nativeEvent as { key: string; shiftKey?: boolean; isComposing?: boolean }
          if (key.key !== 'Enter' || key.shiftKey || key.isComposing)
            return // Web: stop the newline; react-native-web then skips its own submit handling.
          ;(e as unknown as { preventDefault?: () => void }).preventDefault?.()
          send()
        }}
        style={[
          typeRamp.bodyMd,
          styles.input,
          { color: colors.textPrimary, height: Math.min(MAX_H, Math.max(MIN_H, height)) },
        ]}
      />
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add material"
          onPress={p.onAttach}
          style={({ pressed }) => [styles.icon, pressed && { backgroundColor: colors.bgSubtle }]}
        >
          <Icon name="plus" size={18} color="textSecondary" />
        </Pressable>
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel="Tutor mode"
          accessibilityHint="Guides you with hints and questions instead of giving the answer"
          accessibilityState={{ checked: p.tutorMode }}
          onPress={p.onToggleTutor}
          style={({ pressed }) => [
            styles.mode,
            p.tutorMode && { backgroundColor: colors.brandSubtle },
            pressed && { backgroundColor: colors.bgSelected },
          ]}
        >
          <Icon name="target" size={16} color={p.tutorMode ? 'brandOnSubtle' : 'textSecondary'} />
          <Text variant="bodyMd" color={p.tutorMode ? 'brandOnSubtle' : 'textSecondary'}>
            Tutor
          </Text>
        </Pressable>
        <View style={styles.spacer} />
        {p.onShowSuggestions && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Show suggestions"
            onPress={p.onShowSuggestions}
            style={({ pressed }) => [styles.icon, pressed && { backgroundColor: colors.bgSubtle }]}
          >
            <Icon name="lightbulb" size={18} color="textSecondary" />
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: !ready }}
          disabled={!ready}
          onPress={send}
          style={[styles.send, { backgroundColor: colors.brandPrimary, opacity: ready ? 1 : 0.5 }]}
        >
          <Icon name="paper-plane-right" size={16} color="textOnBrand" />
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    gap: space[12],
    paddingLeft: space[16],
    paddingRight: space[12],
    paddingVertical: space[12],
    borderWidth: 1,
    borderRadius: radius.xl,
  },
  input: { paddingVertical: 0, outlineStyle: 'none' } as object,
  actions: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  icon: {
    width: 28,
    height: 28,
    marginLeft: -5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  mode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space[8],
    paddingVertical: space[4],
    borderRadius: radius.md,
  },
  spacer: { flex: 1 },
  send: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
})
