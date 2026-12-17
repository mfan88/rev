/**
 * Search across every course's `search.json`, opened from Home's search button. A result opens
 * that course's Learn tab at the section.
 */
import type { SearchEntry } from '@review/schema'
import { router } from 'expo-router'
import { useDeferredValue, useMemo, useState } from 'react'
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native'
import { Icon, NavHeader, Screen, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { loadIndex, loadSearch } from '@/lib/packs'
import { useClient } from '@/lib/session-context'
import { useRequest } from '@/lib/use-request'
import { lookOf, spacedCode } from '@/screens/home/courses'
import { fonts, radius, space } from '@/theme/tokens'
import { search } from './match'

export function Search() {
  const client = useClient()
  const { colors } = useTheme()
  const [query, setQuery] = useState('')
  const q = useDeferredValue(query)
  const packs = useRequest(async () => {
    const index = await loadIndex(client)
    const all = await Promise.all(
      index.courses.map(async (c) => ({
        code: c.code,
        entries: await loadSearch(client, c.code).catch((): SearchEntry[] => []),
      })),
    )
    return all
  }, [client])
  const hits = useMemo(() => search(packs.data ?? [], q), [packs.data, q])

  return (
    <Screen header={<NavHeader title="Search" />} scroll={false}>
      <View
        style={[
          styles.field,
          { backgroundColor: colors.bgSubtle, borderColor: colors.borderDefault },
        ]}
      >
        <Icon name="magnifying-glass" size={20} color="textMuted" />
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="Search all courses"
          placeholderTextColor={colors.textMuted}
          returnKeyType="search"
          autoCorrect={false}
          style={[styles.input, { color: colors.textPrimary }]}
        />
      </View>
      {packs.error && (
        <Text color="dangerDefault" style={styles.note}>
          {packs.error.message}
        </Text>
      )}
      {!!q.trim() && !hits.length && !packs.loading && (
        <Text color="textMuted" style={styles.note}>
          No matches for “{q.trim()}”.
        </Text>
      )}
      <FlatList
        data={hits}
        keyExtractor={(h, i) => `${h.code}/${h.section}/${i}`}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        renderItem={({ item: h }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/course/[code]',
                params: { code: h.code, section: h.section },
              })
            }
            style={({ pressed }) => [styles.hit, pressed && { backgroundColor: colors.bgSubtle }]}
          >
            <Text variant="labelSm" color="textMuted">
              {spacedCode(h.code)} · {lookOf({ code: h.code, title: h.code }).short}
            </Text>
            <Text variant="bodyMdStrong" numberOfLines={1}>
              {h.heading}
            </Text>
            <Text variant="bodySm" color="textSecondary" numberOfLines={2}>
              {h.snippet}
            </Text>
          </Pressable>
        )}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  field: {
    marginHorizontal: space[20],
    marginVertical: space[8],
    height: 48,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[12],
  },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 17, height: '100%', outlineWidth: 0 },
  note: { paddingHorizontal: space[20], paddingVertical: space[12] },
  list: { paddingBottom: space[24] },
  hit: { paddingHorizontal: space[20], paddingVertical: space[12], gap: 2 },
})
