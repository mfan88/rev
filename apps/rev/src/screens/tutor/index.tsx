/**
 * 04 · AI tutor sheet (Figma 12:212): header tile, a subtitle naming the question or section,
 * user bubbles, assistant Markdown with KaTeX (rendered to HTML, shown through `Html`),
 * suggestion chips, one conversation kept across opens, and error + retry.
 */
import { router } from 'expo-router'
import { type ComponentRef, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Button,
  ChatComposer,
  Html,
  Icon,
  IconButton,
  Screen,
  SuggestionChip,
  Text,
} from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { useClient } from '@/lib/session-context'
import { radius, space } from '@/theme/tokens'
import { type Context, conversation, type Msg, suggestions } from './conversation'
import { renderMarkdown } from './markdown'
import { ensureTextDecoderStream } from './text-decoder-stream'
import { useKeyboardInset } from './use-keyboard-inset'

ensureTextDecoderStream()

type Props = {
  course: string
  section?: string
  item?: string
  /** Subtitle, e.g. "Question 4 · BCNF decomposition". */
  about?: string
  /** A question to ask straight away. */
  q?: string
}

export function Tutor({ course, section, item, about, q }: Props) {
  const client = useClient()
  const { colors } = useTheme()
  const ctx = useMemo<Context>(() => ({ course, section, item }), [course, section, item])
  const state = useSyncExternalStore(
    conversation.subscribe,
    () => conversation.state,
    () => conversation.state,
  )
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const asked = useRef(false)
  // The composer rides on top of the iOS keyboard while it is open and drops back when it closes.
  const root = useRef<ComponentRef<typeof View>>(null)
  const keyboard = useKeyboardInset(root, useSafeAreaInsets().bottom)

  // The list gets shorter when the keyboard opens: keep the latest message in view.
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () =>
      scroll.current?.scrollToEnd({ animated: true }),
    )
    return () => sub.remove()
  }, [])

  useEffect(() => {
    conversation.open(ctx)
    if (q && !asked.current && conversation.state.messages.length === 0) {
      asked.current = true
      void conversation.send(client.chat, ctx, q)
    }
  }, [ctx, q, client])

  // Closing the sheet stops a reply in flight; what streamed so far stays.
  useEffect(() => () => conversation.stop(), [])

  const send = (text: string) => void conversation.send(client.chat, ctx, text)
  const last = state.messages[state.messages.length - 1]
  const hasReply = last?.role === 'assistant' && last.status === 'done'
  const chips = !state.busy && (state.messages.length === 0 || hasReply)
  const subtitle = about ? `About ${about.charAt(0).toLowerCase()}${about.slice(1)}` : course

  return (
    <View ref={root} style={[styles.flex, { paddingBottom: keyboard }]}>
      <Screen
        edges={['bottom']}
        scroll={false}
        header={
          <>
            <View style={styles.header}>
              <View style={[styles.tile, { backgroundColor: colors.brandPrimary }]}>
                <Icon name="sparkle" weight="fill" size={18} color="textOnBrand" />
              </View>
              <View style={styles.title}>
                <Text variant="bodyLgStrong" accessibilityRole="header">
                  Tutor
                </Text>
                <Text variant="bodySm" color="textMuted" numberOfLines={1}>
                  {subtitle}
                </Text>
              </View>
              <IconButton icon="x" label="Close" kind="ghost" onPress={() => router.back()} />
            </View>
            <View style={[styles.divider, { backgroundColor: colors.borderDefault }]} />
          </>
        }
        footer={
          <ChatComposer
            onSend={send}
            disabled={state.busy}
            placeholder={state.messages.length ? 'Ask a follow-up…' : 'Ask the tutor…'}
          />
        }
      >
        <ScrollView
          ref={scroll}
          style={styles.flex}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        >
          {state.messages.length === 0 && (
            <Text color="textSecondary">
              {item
                ? 'Ask about this question: why an answer is right, a hint, or a similar one to try.'
                : section
                  ? 'Ask about this section, or have it quiz you.'
                  : `Ask anything about ${course}.`}
            </Text>
          )}
          {state.messages.map((m) => (
            <Message key={m.id} msg={m} onRetry={() => void conversation.retry(client.chat, ctx)} />
          ))}
          {chips && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipRow}
              contentContainerStyle={styles.chips}
            >
              {suggestions(ctx, hasReply).map((s) => (
                <SuggestionChip key={s} label={s} onPress={() => send(s)} />
              ))}
            </ScrollView>
          )}
        </ScrollView>
      </Screen>
    </View>
  )
}

function Message({ msg, onRetry }: { msg: Msg; onRetry: () => void }) {
  const { colors } = useTheme()
  const html = useMemo(
    () => (msg.role === 'assistant' && msg.status !== 'error' ? renderMarkdown(msg.text) : ''),
    [msg.role, msg.status, msg.text],
  )
  if (msg.role === 'user')
    return (
      <View style={[styles.bubble, { backgroundColor: colors.bgSelected }]}>
        <Text selectable>{msg.text}</Text>
      </View>
    )
  if (msg.status === 'error')
    return (
      <View
        accessibilityRole="alert"
        style={[styles.error, { backgroundColor: colors.dangerSubtle }]}
      >
        <View style={styles.errorHead}>
          <Icon name="warning" size={18} color="dangerDefault" />
          <Text style={styles.flex}>{msg.text}</Text>
        </View>
        <Button label="Try again" kind="secondary" onPress={onRetry} />
      </View>
    )
  if (!msg.text)
    return (
      <Text color="textMuted" accessibilityLabel="The tutor is writing">
        Thinking…
      </Text>
    )
  return (
    <View style={styles.assistant}>
      <Html html={html} />
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    paddingLeft: space[20],
    paddingRight: space[12],
    paddingTop: space[20],
    paddingBottom: space[12],
  },
  tile: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1 },
  divider: { height: StyleSheet.hairlineWidth },
  body: { paddingHorizontal: space[20], paddingTop: space[16], paddingBottom: space[16], gap: 14 },
  bubble: {
    alignSelf: 'flex-end',
    maxWidth: '84%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.xl,
  },
  assistant: { alignSelf: 'stretch' },
  error: { gap: space[12], padding: space[12], borderRadius: radius.lg },
  errorHead: { flexDirection: 'row', gap: space[8], alignItems: 'flex-start' },
  chipRow: { marginHorizontal: -space[20], flexGrow: 0 },
  chips: { gap: space[8], paddingHorizontal: space[20] },
})
