import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { type Colors, radius, space } from '@/theme/tokens'
import { MathText } from './html/math-text'
import { Icon } from './icon'
import { Text } from './text'

export type OptionState = 'default' | 'selected' | 'correct' | 'wrong'

type Props = {
  letter: string
  /** Plain text of the answer (also its accessibility label). */
  answer: string
  /** The answer's pack HTML; shown instead of `answer` when it holds math. */
  html?: string
  state?: OptionState
  onPress?: () => void
  disabled?: boolean
}

const look: Record<OptionState, { bg: keyof Colors; border: keyof Colors; tile: keyof Colors }> = {
  default: { bg: 'bgSurface', border: 'borderDefault', tile: 'bgSubtle' },
  selected: { bg: 'brandSubtle', border: 'brandPrimary', tile: 'brandPrimary' },
  correct: { bg: 'successSubtle', border: 'successDefault', tile: 'successDefault' },
  wrong: { bg: 'dangerSubtle', border: 'dangerDefault', tile: 'dangerDefault' },
}

/** Quiz/Option: one multiple-choice answer in Default, Selected, Correct or Wrong state. */
export function QuizOption({ letter, answer, html, state = 'default', onPress, disabled }: Props) {
  const { colors } = useTheme()
  const l = look[state]
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: state !== 'default', disabled }}
      accessibilityLabel={`${letter}. ${answer}`}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.base,
        {
          backgroundColor: colors[l.bg],
          borderColor: colors[l.border],
          borderWidth: state === 'default' ? 1 : 1.5,
        },
      ]}
    >
      <View style={[styles.tile, { backgroundColor: colors[l.tile] }]}>
        <Text variant="labelMd" color={state === 'default' ? 'textSecondary' : 'textOnBrand'}>
          {letter}
        </Text>
      </View>
      {html ? (
        <MathText html={html} style={styles.answer} />
      ) : (
        <Text style={styles.answer}>{answer}</Text>
      )}
      {state === 'correct' && <Icon name="check" size={20} color="successDefault" />}
      {state === 'wrong' && <Icon name="x" size={20} color="dangerDefault" />}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    padding: space[12],
    borderRadius: radius.lg,
  },
  tile: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  answer: { flex: 1 },
})
