/**
 * The desktop study assistant (Review Web "App / Assistant Panel", 7:289): activity rows, the
 * chat thread, "What would you like to do next?" and the composer with Tutor mode. It talks to
 * the course on screen (or the most recently updated one) through `panelConversation`, the same
 * streaming logic as the iPhone tutor sheet. Rendered by `components/desktop/assistant-panel`.
 */
import { type Href, useGlobalSearchParams, useRouter } from 'expo-router'
import {
  type ComponentRef,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Button, Html, Icon, Text } from '@/components'
import { useTheme } from '@/hooks/use-theme'
import { loadIndex, loadManifest } from '@/lib/packs'
import { useClient } from '@/lib/session-context'
import { readJson, writeJson } from '@/lib/storage'
import { useRequest } from '@/lib/use-request'
import { spacedCode } from '@/screens/home/courses'
import { radius, space } from '@/theme/tokens'
import { panelConversation as chat, type Msg, tutorPrompt } from './conversation'
import { contextFor, panelFocus } from './focus'
import { renderMarkdown } from './markdown'
import { PanelComposer } from './panel-composer'
import { type Activity, activity, ago, type NextStep, nextSteps, panelCourse } from './panel-model'
import { ensureTextDecoderStream } from './text-decoder-stream'

ensureTextDecoderStream()

const TUTOR_KEY = 'tutor.panelTutorMode'
const STEPS_KEY = 'tutor.panelNextSteps'

/** How the "What would you like to do next?" card shows: whole, folded to its title, or gone. */
type StepsView = 'open' | 'collapsed' | 'hidden'
const STEPS_VIEWS: readonly StepsView[] = ['open', 'collapsed', 'hidden']

/** Re-renders every 30 s so "4 minutes ago" stays true. */
function useNow(): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])
  return now
}

export function AssistantPanelBody() {
  const client = useClient()
  const router = useRouter()
  const { code } = useGlobalSearchParams<{ code?: string }>()
  const now = useNow()
  const index = useRequest((_s) => loadIndex(client), [client])
  const courses = index.data?.courses ?? []
  const course = panelCourse(courses, code)
  const manifest = useRequest(
    (_s) => (course ? loadManifest(client, course.code) : Promise.resolve(undefined)),
    [client, course?.code],
  )
  const state = useSyncExternalStore(
    chat.subscribe,
    () => chat.state,
    () => chat.state,
  )
  const [draft, setDraft] = useState('')
  const [tutorMode, setTutorMode] = useState(true)
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const focusRef = useRef<() => void>(undefined)

  const [stepsView, setStepsViewState] = useState<StepsView>('open')

  useEffect(() => {
    readJson<boolean>(TUTOR_KEY, true).then(setTutorMode)
    readJson<StepsView>(STEPS_KEY, 'open').then((v) =>
      setStepsViewState(STEPS_VIEWS.includes(v) ? v : 'open'),
    )
  }, [])
  const setStepsView = (v: StepsView) => {
    setStepsViewState(v)
    writeJson(STEPS_KEY, v)
  }
  const toggleTutor = () => {
    setTutorMode((on) => {
      writeJson(TUTOR_KEY, !on)
      return !on
    })
  }

  const focus = useSyncExternalStore(panelFocus.subscribe, panelFocus.get, panelFocus.get)
  const ctx = useMemo(
    () => (course ? contextFor(course.code, focus) : undefined),
    [course?.code, focus],
  )
  const focused = focus && course?.code === focus.course ? focus : undefined

  // A question another screen asked through `useOpenTutor`: ask it once.
  useEffect(() => {
    if (!focused?.q || !ctx) return
    const q = focused.q
    panelFocus.set({ ...focused, q: undefined })
    void chat.send(client.chat, ctx, q, tutorMode ? tutorPrompt : undefined)
  }, [focused, ctx, client, tutorMode])
  const send = (text: string) => {
    if (!ctx) return
    void chat.send(client.chat, ctx, text, tutorMode ? tutorPrompt : undefined)
    setDraft('')
  }
  const onStep = (s: NextStep) => {
    if (s.href) router.navigate(s.href as Href)
    else {
      setDraft('Explain ')
      focusRef.current?.()
    }
  }

  const rows = activity(courses, code, now)
  const steps = nextSteps(course, manifest.data ?? undefined)
  const last = state.messages[state.messages.length - 1]

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scroll}
        style={styles.flex}
        contentContainerStyle={styles.scroll}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      >
        {rows.length > 0 && (
          <View style={styles.activity} accessibilityLabel="Recent activity">
            {rows.map((r) => (
              <ActivityRow key={`${r.verb}-${r.target}`} row={r} />
            ))}
          </View>
        )}
        {state.messages.map((m) => (
          <Message
            key={m.id}
            msg={m}
            now={now}
            isLast={m === last}
            busy={state.busy}
            onRetry={() => ctx && void chat.retry(client.chat, ctx)}
            onRegenerate={() => ctx && void chat.regenerate(client.chat, ctx)}
            onClear={() => chat.clear()}
          />
        ))}
        <View style={styles.spacer} />
        {!state.busy && stepsView !== 'hidden' && (
          <NextSteps
            steps={steps}
            onPress={onStep}
            collapsed={stepsView === 'collapsed'}
            onToggle={() => setStepsView(stepsView === 'open' ? 'collapsed' : 'open')}
            onHide={() => setStepsView('hidden')}
          />
        )}
      </ScrollView>
      {focused?.about && (
        <FocusPill about={focused.about} onClear={() => panelFocus.set(undefined)} />
      )}
      <PanelComposer
        value={draft}
        onChange={setDraft}
        onSend={send}
        disabled={state.busy || !ctx}
        placeholder={
          course
            ? state.messages.length
              ? 'Ask a follow-up…'
              : `Ask about ${spacedCode(course.code)}…`
            : 'Ask about any chapter…'
        }
        tutorMode={tutorMode}
        onToggleTutor={toggleTutor}
        onAttach={() => router.navigate('/add-material' as Href)}
        onShowSuggestions={stepsView === 'hidden' ? () => setStepsView('open') : undefined}
        focusRef={focusRef}
      />
    </View>
  )
}

function FocusPill({ about, onClear }: { about: string; onClear: () => void }) {
  const { colors } = useTheme()
  return (
    <View
      style={[styles.focus, { backgroundColor: colors.brandSubtle }]}
      accessibilityLabel={`Asking about ${about}`}
    >
      <Icon name="target" size={14} color="brandOnSubtle" />
      <Text variant="labelSm" color="brandOnSubtle" numberOfLines={1} style={styles.flex}>
        {about}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Stop asking about this"
        onPress={onClear}
        hitSlop={8}
      >
        <Icon name="x" size={14} color="brandOnSubtle" />
      </Pressable>
    </View>
  )
}

function ActivityRow({ row }: { row: Activity }) {
  const { colors } = useTheme()
  return (
    <View style={styles.activityRow}>
      <Icon name={row.icon} size={16} color="textSecondary" />
      <Text variant="bodyMd">{row.verb}</Text>
      <View
        style={[
          styles.chip,
          { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
        ]}
      >
        <Text variant="labelSm" color="textSecondary" numberOfLines={1}>
          {row.target}
        </Text>
      </View>
    </View>
  )
}

type MessageProps = {
  msg: Msg
  now: number
  isLast: boolean
  busy: boolean
  onRetry: () => void
  onRegenerate: () => void
  onClear: () => void
}

function Message({ msg, now, isLast, busy, onRetry, onRegenerate, onClear }: MessageProps) {
  const { colors } = useTheme()
  const html = useMemo(
    () => (msg.role === 'assistant' && msg.status !== 'error' ? renderMarkdown(msg.text) : ''),
    [msg.role, msg.status, msg.text],
  )
  if (msg.role === 'user')
    return (
      <View style={[styles.bubble, { backgroundColor: colors.bgSelected }]}>
        <Text variant="bodyMd" selectable>
          {msg.text}
        </Text>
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
          <Text variant="bodyMd" style={styles.flex}>
            {msg.text}
          </Text>
        </View>
        {isLast && <Button label="Try again" kind="secondary" onPress={onRetry} />}
      </View>
    )
  if (!msg.text)
    return (
      <Text variant="bodyMd" color="textMuted" accessibilityLabel="The tutor is writing">
        Thinking…
      </Text>
    )
  return (
    <View style={styles.assistant}>
      <Html html={html} size="md" />
      {msg.status === 'done' && (
        <MessageMeta
          text={msg.text}
          when={ago(msg.at, now)}
          canRegenerate={isLast && !busy}
          onRegenerate={onRegenerate}
          onClear={onClear}
        />
      )}
    </View>
  )
}

function copyText(text: string): boolean {
  const clip = (globalThis as { navigator?: { clipboard?: Clipboard } }).navigator?.clipboard
  if (!clip) return false
  void clip.writeText(text).catch(() => {})
  return true
}

function MessageMeta(props: {
  text: string
  when: string
  canRegenerate: boolean
  onRegenerate: () => void
  onClear: () => void
}) {
  const { colors } = useTheme()
  const [copied, setCopied] = useState(false)
  const [menu, setMenu] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(t)
  }, [copied])
  const press = ({ pressed }: { pressed: boolean }) => [
    styles.metaButton,
    pressed && { backgroundColor: colors.bgSubtle },
  ]
  return (
    <View>
      <View style={styles.meta}>
        <Text variant="bodySm" color="textMuted">
          {copied ? 'Copied' : props.when}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Copy reply"
          onPress={() => setCopied(copyText(props.text))}
          style={press}
        >
          <Icon name={copied ? 'check' : 'copy'} size={14} color="textMuted" />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="More actions"
          accessibilityState={{ expanded: menu }}
          onPress={() => setMenu((m) => !m)}
          style={press}
        >
          <Icon name="dots-three" size={14} color="textMuted" />
        </Pressable>
      </View>
      {menu && (
        <View
          accessibilityRole="menu"
          style={[
            styles.menu,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
          ]}
        >
          {props.canRegenerate && (
            <MenuItem
              label="Ask again"
              onPress={() => {
                setMenu(false)
                props.onRegenerate()
              }}
            />
          )}
          <MenuItem
            label="Start a new chat"
            onPress={() => {
              setMenu(false)
              props.onClear()
            }}
          />
        </View>
      )}
    </View>
  )
}

function MenuItem({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="menuitem"
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.menuItem,
        (pressed || hovered) && { backgroundColor: colors.bgSubtle },
      ]}
    >
      <Text variant="bodySm">{label}</Text>
    </Pressable>
  )
}

type NextStepsProps = {
  steps: NextStep[]
  onPress: (s: NextStep) => void
  collapsed: boolean
  onToggle: () => void
  onHide: () => void
}

function NextSteps({ steps, onPress, collapsed, onToggle, onHide }: NextStepsProps) {
  const { colors } = useTheme()
  const headerButton = ({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
    styles.cardIcon,
    (pressed || hovered) && { backgroundColor: colors.bgSubtle },
  ]
  return (
    <View
      style={[
        styles.card,
        collapsed && styles.cardCollapsed,
        { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
      ]}
    >
      <View style={styles.cardHead}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={collapsed ? 'Show suggestions' : 'Collapse suggestions'}
          accessibilityState={{ expanded: !collapsed }}
          onPress={onToggle}
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
            styles.cardTitle,
            (pressed || hovered) && { backgroundColor: colors.bgSubtle },
          ]}
        >
          <Text variant="bodyMdStrong" accessibilityRole="header" style={styles.flex}>
            What would you like to do next?
          </Text>
          <Icon name={collapsed ? 'caret-right' : 'caret-down'} size={14} color="textMuted" />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hide suggestions"
          accessibilityHint="Bring them back with the lightbulb in the message box"
          onPress={onHide}
          hitSlop={4}
          style={headerButton}
        >
          <Icon name="x" size={14} color="textMuted" />
        </Pressable>
      </View>
      {!collapsed && <StepList steps={steps} onPress={onPress} />}
    </View>
  )
}

function StepList({ steps, onPress }: { steps: NextStep[]; onPress: (s: NextStep) => void }) {
  const { colors } = useTheme()
  return (
    <>
      {steps.map((s) => (
        <Pressable
          key={s.id}
          accessibilityRole="button"
          accessibilityLabel={`${s.title}. ${s.subtitle}`}
          onPress={() => onPress(s)}
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
            styles.step,
            (pressed || hovered) && { backgroundColor: colors.bgSubtle },
          ]}
        >
          <View
            style={[
              styles.tile,
              { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
            ]}
          >
            <Icon name={s.icon} size={18} />
          </View>
          <View style={styles.flex}>
            <Text variant="bodyMdStrong" numberOfLines={1}>
              {s.title}
            </Text>
            <Text variant="bodySm" color="textMuted" numberOfLines={1}>
              {s.subtitle}
            </Text>
          </View>
        </Pressable>
      ))}
      <View style={[styles.divider, { backgroundColor: colors.borderDefault }]} />
      <Text variant="bodySm" color="textMuted" style={styles.hint}>
        Or just type below
      </Text>
    </>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: space[16], paddingBottom: space[16], gap: space[16] },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, gap: space[16], paddingTop: space[16] },
  spacer: { flexGrow: 1 },
  activity: { gap: space[4] },
  focus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    marginBottom: -space[8],
    paddingHorizontal: space[12],
    paddingVertical: 6,
    borderRadius: radius.md,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    paddingVertical: space[4],
  },
  chip: {
    flexShrink: 1,
    paddingHorizontal: space[8],
    paddingVertical: 2,
    borderWidth: 1,
    borderRadius: radius.sm,
  },
  bubble: {
    alignSelf: 'flex-end',
    maxWidth: '86%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.lg,
  },
  assistant: { alignSelf: 'stretch', gap: space[8] },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  metaButton: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  menu: {
    alignSelf: 'flex-start',
    marginTop: space[4],
    paddingVertical: space[4],
    borderWidth: 1,
    borderRadius: radius.md,
  },
  menuItem: { paddingHorizontal: space[12], paddingVertical: 6 },
  error: { gap: space[12], padding: space[12], borderRadius: radius.lg },
  errorHead: { flexDirection: 'row', gap: space[8], alignItems: 'flex-start' },
  card: {
    gap: space[4],
    paddingTop: space[8],
    paddingBottom: space[12],
    paddingHorizontal: space[12],
    borderWidth: 1,
    borderRadius: radius.xl,
  },
  cardCollapsed: { paddingTop: space[8], paddingBottom: space[8] },
  // The title must fit one line in the 340-px panel, so the buttons hug the card's corner.
  cardHead: { flexDirection: 'row', alignItems: 'center', marginRight: -space[4] },
  cardTitle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: space[8],
    paddingRight: space[4],
    paddingVertical: space[8],
    borderRadius: radius.md,
  },
  cardIcon: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    padding: space[8],
    borderRadius: radius.md,
  },
  tile: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
  },
  divider: { height: 1 },
  hint: { textAlign: 'center', paddingTop: space[8] },
})
