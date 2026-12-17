import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { radius, space } from '@/theme/tokens'
import { Icon } from './icon'
import { Text } from './text'

type Props = {
  code: string
  language?: string
  /** Shows the Copy action. Wire it to a clipboard when one is added. */
  onCopy?: (code: string) => void
}

/** Doc/Code block: dark panel with a language label, Copy, and monospaced code that scrolls sideways. */
export function CodeBlock({ code, language, onCopy }: Props) {
  const { colors } = useTheme()
  return (
    <View style={[styles.base, { backgroundColor: colors.codeBg }]}>
      {(language || onCopy) && (
        <View style={styles.header}>
          <Text variant="codeSm" color="codeComment">
            {language ?? ''}
          </Text>
          {onCopy && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copy code"
              onPress={() => onCopy(code)}
              style={styles.copy}
            >
              <Icon name="copy" size={14} color="codeComment" />
              <Text variant="labelSm" color="codeComment">
                Copy
              </Text>
            </Pressable>
          )}
        </View>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Text variant="codeMd" color="codeText" selectable>
          {code}
        </Text>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  base: {
    gap: space[8],
    paddingHorizontal: space[16],
    paddingVertical: space[12],
    borderRadius: radius.lg,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  copy: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
})
