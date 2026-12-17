/**
 * Pieces of the practice screens (Figma 11:147) that the kit does not have: the title row
 * with its timer, the progress block, tag badges, the explanation card, the action bar, list
 * rows for the practice hub and the small toggles used by grids and the order/cloze banks.
 */
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native'
import { Badge, Html, Icon, type IconName, ProgressBar, Text } from '@/components'
import { MathText } from '@/components/html/math-text'
import { useTheme } from '@/hooks/use-theme'
import { type Colors, radius, shadow, space, type Tone, tones } from '@/theme/tokens'

/** Unit eyebrow + section title on the left, the timer on the right. */
export function TitleRow({
  eyebrow,
  title,
  time,
  urgent,
}: {
  eyebrow?: string
  title: string
  time?: string
  /** Exam countdown under five minutes. */
  urgent?: boolean
}) {
  const { colors } = useTheme()
  return (
    <View style={styles.titleRow}>
      <View style={styles.titleText}>
        {eyebrow ? (
          <Text variant="labelXs" color="textMuted" numberOfLines={1}>
            {eyebrow}
          </Text>
        ) : null}
        <Text variant="h2" accessibilityRole="header">
          {title}
        </Text>
      </View>
      {time !== undefined && (
        <View
          accessibilityLabel={`Timer ${time}`}
          style={[
            styles.timer,
            {
              backgroundColor: urgent ? colors.dangerSubtle : colors.bgSurface,
              borderColor: urgent ? colors.dangerDefault : colors.borderDefault,
            },
          ]}
        >
          <Icon name="timer" size={16} color={urgent ? 'dangerDefault' : 'textPrimary'} />
          <Text variant="codeSm" color={urgent ? 'dangerDefault' : 'textPrimary'}>
            {time}
          </Text>
        </View>
      )}
    </View>
  )
}

export function Progress({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.progress}>
      <Text variant="bodySm" color="textSecondary">
        {label}
      </Text>
      <ProgressBar value={value} />
    </View>
  )
}

export function Tags({ tags }: { tags: { label: string; tone: Tone }[] }) {
  if (!tags.length) return null
  return (
    <View style={styles.tags}>
      {tags.map((t) => (
        <Badge key={`${t.tone}:${t.label}`} label={t.label} tone={t.tone} />
      ))}
    </View>
  )
}

/** The "Why B is right" card: a lightbulb heading over the pack's explanation HTML. */
export function Explanation({
  title,
  html,
  tone = 'success',
  children,
}: {
  title: string
  html?: string
  tone?: Tone
  children?: ReactNode
}) {
  const { colors } = useTheme()
  return (
    <View
      accessibilityRole="summary"
      style={[styles.explanation, { backgroundColor: colors[tones[tone].bg] }]}
    >
      <View style={styles.explanationHead}>
        <Icon name="lightbulb" size={18} />
        <Text variant="bodyMdStrong" style={styles.flex}>
          {title}
        </Text>
      </View>
      {children}
      {html ? <Html html={html} size="md" /> : null}
    </View>
  )
}

/** A one-line result under a question that has no explanation card of its own. */
export function Verdict({ ok, label }: { ok: boolean; label: string }) {
  return (
    <View accessibilityRole="alert" style={styles.verdict}>
      <Icon
        name={ok ? 'check-circle' : 'warning'}
        size={20}
        color={ok ? 'successDefault' : 'dangerDefault'}
      />
      <Text
        variant="bodyMdStrong"
        color={ok ? 'successDefault' : 'dangerDefault'}
        style={styles.flex}
      >
        {label}
      </Text>
    </View>
  )
}

/**
 * "Ask the tutor" for the phone practice screens: a 44 brand-filled sparkle in the header's
 * right slot. It used to float over the content, where it covered the action bar's buttons.
 */
export function TutorButton({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Ask the tutor"
      onPress={onPress}
      style={({ pressed }) => [
        styles.tutor,
        { backgroundColor: colors.brandPrimary },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Icon name="sparkle" weight="fill" size={22} color="textOnBrand" />
    </Pressable>
  )
}

/** The bar pinned under the question: surface fill, top border, buttons side by side. */
export function ActionBar({ children }: { children: ReactNode }) {
  const { colors } = useTheme()
  return (
    <View
      style={[
        styles.actions,
        { backgroundColor: colors.bgSurface, borderTopColor: colors.borderDefault },
      ]}
    >
      {children}
    </View>
  )
}

/** A practice-hub row: toned icon tile, title, detail and a caret. */
export function HubRow({
  icon,
  tone = 'brand',
  title,
  detail,
  badge,
  onPress,
}: {
  icon: IconName
  tone?: Tone
  title: string
  detail: string
  badge?: string
  onPress: () => void
}) {
  const { colors } = useTheme()
  const t = tones[tone]
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}${badge ? `. ${badge}` : ''}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.hubRow,
        {
          backgroundColor: pressed ? colors.bgSubtle : colors.bgSurface,
          borderColor: colors.borderDefault,
          ...shadow.card(colors),
        },
      ]}
    >
      <View style={[styles.hubTile, { backgroundColor: colors[t.bg] }]}>
        <Icon name={icon} size={22} color={t.fg} />
      </View>
      <View style={styles.flex}>
        <Text variant="bodyMdStrong" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="bodySm" color="textSecondary" numberOfLines={2}>
          {detail}
        </Text>
      </View>
      {badge ? <Badge label={badge} tone="accent" /> : null}
      <Icon name="caret-right" size={18} color="textMuted" />
    </Pressable>
  )
}

export type ToggleLook = 'default' | 'on' | 'correct' | 'wrong' | 'missed'

const looks: Record<ToggleLook, { bg: keyof Colors; border: keyof Colors; fg: keyof Colors }> = {
  default: { bg: 'bgSurface', border: 'borderStrong', fg: 'textPrimary' },
  on: { bg: 'brandSubtle', border: 'brandPrimary', fg: 'brandOnSubtle' },
  correct: { bg: 'successSubtle', border: 'successDefault', fg: 'textPrimary' },
  wrong: { bg: 'dangerSubtle', border: 'dangerDefault', fg: 'textPrimary' },
  missed: { bg: 'bgSurface', border: 'successDefault', fg: 'textSecondary' },
}

/** A pill that toggles or places something: grid columns, order blocks, cloze words. */
export function Pill({
  label,
  look = 'default',
  onPress,
  disabled,
  role = 'button',
  checked,
  icon,
  style,
  dashed,
  html,
}: {
  label: string
  /** The label's pack HTML; shown instead of `label` when it holds math. */
  html?: string
  look?: ToggleLook
  onPress?: () => void
  disabled?: boolean
  role?: 'button' | 'checkbox'
  checked?: boolean
  icon?: IconName
  style?: ViewStyle
  dashed?: boolean
}) {
  const { colors } = useTheme()
  const l = looks[look]
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ disabled, ...(role === 'checkbox' ? { checked: !!checked } : {}) }}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        {
          backgroundColor: pressed ? colors.bgSelected : colors[l.bg],
          borderColor: colors[l.border],
          borderStyle: dashed ? 'dashed' : 'solid',
          borderWidth: look === 'default' ? 1 : 1.5,
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={16} color={l.fg} /> : null}
      {html ? (
        <MathText html={html} variant="labelMd" color={l.fg} style={styles.pillText} />
      ) : (
        <Text variant="labelMd" color={l.fg} style={styles.pillText}>
          {label}
        </Text>
      )}
    </Pressable>
  )
}

/** The state for a placed or ticked thing once the answer is checked. */
export function resultLook(on: boolean, shouldBe: boolean, checked: boolean): ToggleLook {
  if (!checked) return on ? 'on' : 'default'
  if (on) return shouldBe ? 'correct' : 'wrong'
  return shouldBe ? 'missed' : 'default'
}

export const styles = StyleSheet.create({
  tutor: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
  },
  flex: { flex: 1 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space[12],
  },
  titleText: { flex: 1, gap: 2 },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: space[8],
    borderWidth: 1,
    borderRadius: radius.md,
  },
  progress: { gap: space[8] },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  explanation: {
    gap: 6,
    paddingHorizontal: space[16],
    paddingVertical: space[12],
    borderRadius: radius.lg,
  },
  explanationHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  actions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: space[20],
    paddingTop: space[12],
    paddingBottom: space[8],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  hubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    padding: space[12],
    borderWidth: 1,
    borderRadius: radius.xl,
  },
  hubTile: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: space[12],
    paddingVertical: space[8],
    borderRadius: radius.md,
  },
  pillText: { flexShrink: 1 },
})
