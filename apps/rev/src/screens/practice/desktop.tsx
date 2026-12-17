/**
 * Desktop Practice (Review Web Figma 03 · Practice question 9:924 and 03b · Practice answered
 * 9:1263). Rendered instead of the iPhone layout when `useLayout().wide`: the shell's top bar
 * already carries the course and the Study / Practice / Exam switch, so the page is only the
 * quiz header (eyebrow, title, timer, Flag), the progress row and the question card with its
 * actions row.
 */
import type { ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Icon, type IconName, ProgressBar, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { radius, shadow, space } from '@/theme/tokens'

/** The scrolling main column: 40 px gutters, capped so lines stay readable on big windows. */
export function DeskPage({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const { colors } = useTheme()
  return (
    <ScrollView
      style={[styles.fill, { backgroundColor: colors.bgSurface }]}
      contentContainerStyle={styles.scroll}
    >
      <View style={styles.column}>
        {children}
        {footer ? <View style={styles.pageFooter}>{footer}</View> : null}
      </View>
    </ScrollView>
  )
}

/** Eyebrow and title on the left; the timer pill and the Flag toggle on the right. */
export function DeskHeader({
  eyebrow,
  title,
  time,
  urgent,
  flagged,
  onFlag,
}: {
  eyebrow?: string
  title: string
  time?: string
  /** Exam countdown under five minutes: the timer turns red. */
  urgent?: boolean
  flagged?: boolean
  onFlag?: () => void
}) {
  const { colors } = useTheme()
  return (
    <View style={styles.header}>
      <View style={styles.headerText}>
        {eyebrow ? (
          <Text variant="labelXs" color="textSecondary" numberOfLines={1}>
            {eyebrow.toUpperCase()}
          </Text>
        ) : null}
        <Text variant="h2" accessibilityRole="header">
          {title}
        </Text>
      </View>
      <View style={styles.headerRight}>
        {time !== undefined && (
          <View
            accessibilityLabel={urgent ? `Time left ${time}` : `Timer ${time}`}
            style={[
              styles.timer,
              { backgroundColor: urgent ? colors.dangerSubtle : colors.bgSubtle },
            ]}
          >
            <Icon name="timer" size={16} color={urgent ? 'dangerDefault' : 'textPrimary'} />
            <Text variant="codeSm" color={urgent ? 'dangerDefault' : 'textPrimary'}>
              {time}
            </Text>
          </View>
        )}
        {onFlag && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: !!flagged }}
            accessibilityLabel={flagged ? 'Remove flag' : 'Flag this question'}
            onPress={onFlag}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.flag,
              {
                backgroundColor: pressed || hovered ? colors.warningSubtle : colors.accentSubtle,
                borderColor: flagged ? colors.accentDefault : 'transparent',
              },
            ]}
          >
            <Icon
              name="flag"
              size={16}
              weight={flagged ? 'fill' : 'regular'}
              color="accentOnSubtle"
            />
            <Text variant="labelMd" color="accentOnSubtle">
              {flagged ? 'Flagged' : 'Flag'}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  )
}

/** "Question 4 of 12 · 3 cleared" beside a full-width bar. */
export function DeskProgress({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.progress}>
      <Text variant="bodySm" color="textSecondary" numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.fill}>
        <ProgressBar value={value} />
      </View>
    </View>
  )
}

/** The bordered card that holds the question and, at its foot, the actions row. */
export function QuestionCard({ children, actions }: { children: ReactNode; actions: ReactNode }) {
  const { colors } = useTheme()
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
        shadow.card(colors),
      ]}
    >
      {children}
      <View style={styles.cardActions}>{actions}</View>
    </View>
  )
}

/** A plain bordered card in the question card's style, for exam sections and results. */
export function DeskCard({ children }: { children: ReactNode }) {
  const { colors } = useTheme()
  return (
    <View
      style={[
        styles.plainCard,
        { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
        shadow.card(colors),
      ]}
    >
      {children}
    </View>
  )
}

/** "Ask the tutor" on the left of the actions row, the buttons on the right. */
export function DeskActions({ onTutor, children }: { onTutor?: () => void; children: ReactNode }) {
  return (
    <>
      {onTutor ? (
        <Pressable
          accessibilityRole="button"
          onPress={onTutor}
          style={({ pressed }) => [styles.tutor, pressed && styles.pressed]}
        >
          <Icon name="sparkle" size={16} color="textSecondary" />
          <Text variant="labelMd" color="textSecondary">
            Ask the tutor
          </Text>
        </Pressable>
      ) : (
        <View />
      )}
      <View style={styles.buttons}>{children}</View>
    </>
  )
}

/** The compact desktop button (38 tall, leading icon) used in the actions row. */
export function DeskButton({
  label,
  icon,
  kind = 'primary',
  disabled,
  onPress,
}: {
  label: string
  icon?: IconName
  kind?: 'primary' | 'secondary'
  disabled?: boolean
  onPress?: () => void
}) {
  const { colors } = useTheme()
  const primary = kind === 'primary'
  const fg = primary ? 'textOnBrand' : 'textPrimary'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.button,
        primary
          ? {
              backgroundColor: pressed || hovered ? colors.brandPrimaryHover : colors.brandPrimary,
            }
          : {
              backgroundColor: pressed || hovered ? colors.bgSubtle : colors.bgSurface,
              borderColor: colors.borderStrong,
              borderWidth: 1,
            },
        disabled && styles.disabled,
      ]}
    >
      {icon ? <Icon name={icon} size={16} color={fg} /> : null}
      <Text variant="labelMd" color={fg}>
        {label}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { paddingHorizontal: 40, paddingTop: 32, paddingBottom: 48 },
  column: { width: '100%', maxWidth: 960, alignSelf: 'center', gap: space[24] },
  pageFooter: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space[16] },
  headerText: { flex: 1, gap: space[4] },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: space[12] },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: radius.md,
  },
  flag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    height: 36,
    paddingHorizontal: space[16],
    borderWidth: 1.5,
    borderRadius: radius.md,
  },
  progress: { flexDirection: 'row', alignItems: 'center', gap: space[12], marginTop: -6 },
  card: {
    gap: space[16],
    padding: space[24],
    borderWidth: 1,
    borderRadius: radius.xl,
  },
  plainCard: {
    gap: space[8],
    paddingVertical: space[16],
    paddingHorizontal: space[20],
    borderWidth: 1,
    borderRadius: radius.xl,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[12],
    paddingTop: space[4],
  },
  tutor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: space[8],
    paddingHorizontal: space[4],
  },
  pressed: { opacity: 0.6 },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: space[12] },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[8],
    height: 38,
    paddingHorizontal: space[16],
    borderRadius: radius.md,
  },
  disabled: { opacity: 0.5 },
})
