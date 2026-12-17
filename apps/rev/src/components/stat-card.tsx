import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/hooks/use-theme'
import { radius, shadow, space, type Tone, tones } from '@/theme/tokens'
import { Icon, type IconName } from './icon'
import { Text } from './text'

type Props = { label: string; value: string; icon: IconName; tone?: Tone }

/** Stat/Card: an At a Glance figure with a toned icon tile. */
export function StatCard({ label, value, icon, tone = 'brand' }: Props) {
  const { colors } = useTheme()
  const t = tones[tone]
  return (
    <View
      style={[
        styles.base,
        {
          backgroundColor: colors.bgSurface,
          borderColor: colors.borderDefault,
          ...shadow.card(colors),
        },
      ]}
    >
      <Text variant="bodySm" color="textSecondary">
        {label}
      </Text>
      <View style={styles.row}>
        <Text variant="statLg">{value}</Text>
        <View style={[styles.tile, { backgroundColor: colors[t.bg] }]}>
          <Icon name={icon} size={20} color={t.fg} />
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  base: {
    flex: 1,
    minHeight: 108,
    justifyContent: 'space-between',
    padding: space[16],
    borderWidth: 1,
    borderRadius: radius.xl,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tile: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
