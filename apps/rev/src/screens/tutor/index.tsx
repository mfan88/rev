/**
 * 04 · AI tutor sheet. Stream B owns this folder. Stub: sends one message and streams the reply.
 * To do (Figma 12:212): header tile and subtitle ("About question 4 · …"), message bubbles with
 * markdown + KaTeX, suggestion chips, session continuity (sessionId), errors and retry.
 */
import { router, useLocalSearchParams } from 'expo-router'
import { useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { ChatComposer, Icon, IconButton, Screen, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { useClient } from '@/lib/session-context'
import { radius, space } from '@/theme/tokens'

type Msg = { role: 'user' | 'assistant'; text: string }

export function Tutor({
  course,
  section,
  item,
}: {
  course: string
  section?: string
  item?: string
}) {
  const client = useClient()
  const { colors } = useTheme()
  const { q } = useLocalSearchParams<{ q?: string }>()
  const [messages, setMessages] = useState<Msg[]>([])
  const [busy, setBusy] = useState(false)
  const sessionId = useRef<string | undefined>(undefined)

  const send = async (text: string) => {
    setMessages((m) => [...m, { role: 'user', text }, { role: 'assistant', text: '' }])
    setBusy(true)
    try {
      const res = await client.chat(
        { course, message: text, sessionId: sessionId.current, context: { section, itemId: item } },
        (delta) =>
          setMessages((m) => {
            const last = m[m.length - 1]
            return last ? [...m.slice(0, -1), { ...last, text: last.text + delta }] : m
          }),
      )
      sessionId.current = res.sessionId
    } catch (e) {
      setMessages((m) => [
        ...m.slice(0, -1),
        { role: 'assistant', text: `Couldn't reach the tutor: ${(e as Error).message}` },
      ])
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen
      edges={['bottom']}
      header={
        <View style={styles.header}>
          <View style={[styles.tile, { backgroundColor: colors.brandSubtle }]}>
            <Icon name="sparkle" weight="fill" size={18} color="brandOnSubtle" />
          </View>
          <View style={styles.title}>
            <Text variant="h3">Tutor</Text>
            <Text variant="bodySm" color="textMuted" numberOfLines={1}>
              {item ? `About ${item}` : course}
            </Text>
          </View>
          <IconButton icon="x" label="Close" kind="ghost" onPress={() => router.back()} />
        </View>
      }
      footer={<ChatComposer onSend={send} disabled={busy} />}
    >
      <View style={styles.body}>
        {q && messages.length === 0 && <Text color="textMuted">{q}</Text>}
        {messages.map((m, i) => (
          <View
            key={i}
            style={
              m.role === 'user'
                ? [styles.bubble, { backgroundColor: colors.bgSubtle }]
                : styles.assistant
            }
          >
            <Text variant={m.role === 'user' ? 'bodyMd' : 'bodyLg'}>{m.text || '…'}</Text>
          </View>
        ))}
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    paddingHorizontal: space[20],
    paddingTop: space[20],
    paddingBottom: space[12],
  },
  tile: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1 },
  body: { paddingHorizontal: space[20], paddingTop: space[16], gap: space[16] },
  bubble: {
    alignSelf: 'flex-end',
    maxWidth: '84%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.xl,
  },
  assistant: { alignSelf: 'stretch' },
})
