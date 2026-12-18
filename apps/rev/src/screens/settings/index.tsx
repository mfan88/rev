/**
 * Settings (Mac sidebar → Settings). For now one section, Logs: every study pack the server
 * published again, as this device saw it, with what changed. Recorded by `lib/pack-log.ts` on
 * each background sync; this screen also checks the index when it opens.
 */
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import { NavHeader, Screen, SectionHeader, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { clearPackLog, type PackLogEntry, readPackLog, recordPackUpdates } from '@/lib/pack-log'
import { loadIndex } from '@/lib/packs'
import { useClient } from '@/lib/session-context'
import { spacedCode } from '@/screens/home/courses'
import { ago } from '@/screens/tutor/panel-model'
import { radius, space } from '@/theme/tokens'

function usePackLog() {
  const client = useClient()
  const [log, setLog] = useState<PackLogEntry[]>()
  useEffect(() => {
    let live = true
    loadIndex(client)
      .then((i) => recordPackUpdates(i.courses))
      .catch(() => undefined)
      .then(readPackLog)
      .then((l) => live && setLog(l))
    return () => {
      live = false
    }
  }, [client])
  const clear = async () => {
    await clearPackLog()
    setLog([])
  }
  return { log, clear }
}

const when = (iso: string, now: number) => {
  const at = Date.parse(iso)
  const date = new Date(at).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
  return `${date} · ${ago(at, now)}`
}

function LogRow({ entry, now }: { entry: PackLogEntry; now: number }) {
  const { colors } = useTheme()
  const changes =
    entry.kind === 'first'
      ? ['First synced on this device']
      : entry.changes.length
        ? entry.changes
        : ['Content revised, same number of items']
  return (
    <View style={[styles.row, { borderBottomColor: colors.borderDefault }]}>
      <View style={styles.head}>
        <Text variant="codeSm" color="textSecondary">
          {spacedCode(entry.code)}
        </Text>
        <Text variant="bodyMdStrong" numberOfLines={1} style={styles.flex}>
          {entry.kind === 'first' ? 'Pack synced' : 'Pack updated'}
        </Text>
        <Text variant="bodySm" color="textMuted">
          {when(entry.at, now)}
        </Text>
      </View>
      {changes.map((c) => (
        <Text key={c} variant="bodySm" color="textSecondary">
          {c}
        </Text>
      ))}
    </View>
  )
}

export function Settings() {
  const { colors } = useTheme()
  const { log, clear } = usePackLog()
  const now = Date.now()
  return (
    <Screen header={<NavHeader title="Settings" />} contentStyle={styles.content}>
      <SectionHeader title="Logs" />
      <View
        style={[
          styles.card,
          { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
        ]}
      >
        <View style={styles.cardHead}>
          <View style={styles.flex}>
            <Text variant="bodyMdStrong" accessibilityRole="header">
              Study pack updates
            </Text>
            <Text variant="bodySm" color="textSecondary">
              Each time the server publishes a course's pack again, and what changed.
            </Text>
          </View>
          {!!log?.length && (
            <Pressable
              accessibilityRole="button"
              onPress={clear}
              style={({ pressed }) => [
                styles.clear,
                { borderColor: colors.borderStrong },
                pressed && { backgroundColor: colors.bgSubtle },
              ]}
            >
              <Text variant="labelMd">Clear</Text>
            </Pressable>
          )}
        </View>
        {!log && <ActivityIndicator />}
        {log?.length === 0 && (
          <Text variant="bodySm" color="textMuted">
            No pack updates yet.
          </Text>
        )}
        {log?.map((e) => (
          <LogRow key={e.id} entry={e} now={now} />
        ))}
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { padding: space[16], gap: space[12] },
  flex: { flex: 1 },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space[16], gap: space[4] },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[12],
    paddingBottom: space[8],
  },
  clear: {
    height: 30,
    justifyContent: 'center',
    paddingHorizontal: space[12],
    borderWidth: 1,
    borderRadius: radius.md,
  },
  row: { gap: 2, paddingVertical: space[12], borderBottomWidth: StyleSheet.hairlineWidth },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
})
