import { useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { radius, shadow, space, type as typeRamp } from '@/theme/tokens'
import { Icon } from './icon'

type Props = {
  onSend: (text: string) => void
  placeholder?: string
  disabled?: boolean
}

/**
 * Chat/Composer: a pill text field and one round action. The action is the microphone while the
 * field is empty and Send once there is text. No attach or upload on mobile.
 */
export function ChatComposer({ onSend, placeholder = 'Ask the tutor…', disabled }: Props) {
  const { colors } = useTheme()
  const [text, setText] = useState('')
  const send = () => {
    const t = text.trim()
    if (!t || disabled) return
    onSend(t)
    setText('')
  }
  const surface = {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderDefault,
    ...shadow.card(colors),
  }
  return (
    <View style={styles.base}>
      <View style={[styles.field, surface]}>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={send}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          returnKeyType="send"
          editable={!disabled}
          style={[typeRamp.bodyLg, styles.input, { color: colors.textPrimary }]}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={text.trim() ? 'Send' : 'Voice input'}
        onPress={send}
        style={[styles.action, surface]}
      >
        <Icon name={text.trim() ? 'arrow-up' : 'microphone'} size={22} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  base: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[16],
    paddingVertical: space[8],
  },
  field: {
    flex: 1,
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: space[16],
    borderWidth: 1,
    borderRadius: radius.full,
  },
  input: { paddingVertical: 0 },
  action: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radius.full,
  },
})
