/**
 * The Mac's first screen, once per launch: a console boots with the real course data, narrows to
 * a column on the right, and the page appears beside it with a headline, a quick menu and what is
 * coming up. Any key or a click skips the boot.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View, type ViewProps } from 'react-native'
import { breakpoints, space } from '@/theme/tokens'
import { BootMark } from './boot-mark'
import { ComingUp } from './coming-up'
import { Console } from './console'
import { Dissolve } from './dissolve'
import { Headline } from './headline'
import { css, Ink, ink } from './ink'
import {
  type Action,
  type BootFacts,
  bootFacts,
  comingUp,
  emptyLine,
  type Headline as HeadlineModel,
  headline,
  numberedActions,
  PAIR_ACTIONS,
  quickActions,
} from './menu'
import { QuickMenu } from './quick-menu'
import { BOOT_MS, bootLines, HANDOFF_MS, loaded } from './timeline'
import type { LandingProps } from './types'
import { useLandingData } from './use-landing-data'
import { useReducedMotion } from './use-reduced-motion'

const STRIP = 44
const CONSOLE_WIDTH = 352
/** Below this window height the page tightens so five courses still fit. */
const SHORT = 760
/** Calls kept in the console, so it never outgrows a short window. */
const MAX_CALLS = 6
/** Room for the macOS window buttons, as in the top bar. */
const WINDOW_BUTTONS = 96
const inTauri = '__TAURI_INTERNALS__' in globalThis
const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Fn'])

// react-native-web renders `dataSet` as data-* attributes; the RN types do not know it.
const dragRegion = { dataSet: { tauriDragRegion: '' } } as unknown as ViewProps

/**
 * boot: the console fills the window. handoff: it narrows while the page dissolves in. ready: done.
 * Timers move it on, not animation frames, so a stalled animation cannot keep anyone waiting.
 */
function useStages(still: boolean) {
  const [stage, setStage] = useState<'boot' | 'handoff' | 'ready'>('boot')
  const [t, setT] = useState(0)
  useEffect(() => {
    if (still) {
      setStage('ready')
      return
    }
    if (stage === 'ready') return
    const next = stage === 'boot' ? 'handoff' : 'ready'
    const timer = setTimeout(() => setStage(next), stage === 'boot' ? BOOT_MS : HANDOFF_MS)
    return () => clearTimeout(timer)
  }, [stage, still])
  useEffect(() => {
    if (still || stage !== 'boot') return
    const started = performance.now()
    let raf = requestAnimationFrame(function tick(now) {
      setT(now - started)
      raf = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
  }, [stage, still])
  const skip = useCallback(() => setStage((s) => (s === 'boot' ? 'handoff' : s)), [])
  // Reduced motion never shows a frame of the boot.
  return { stage: still ? 'ready' : stage, t: still || stage !== 'boot' ? BOOT_MS : t, skip }
}

/** The strip's label, typed in as the page appears. */
function useTypedIn(text: string, from: boolean, still: boolean) {
  const [chars, setChars] = useState(0)
  useEffect(() => {
    if (!from || still || chars >= text.length) return
    const timer = setTimeout(() => setChars((c) => c + 1), 28)
    return () => clearTimeout(timer)
  }, [from, still, chars, text])
  return still ? text : text.slice(0, chars)
}

type PageProps = {
  paired: boolean
  now: Date
  headline: HeadlineModel
  actions: Action[]
  /** False while the list may still change, so a number never means two things. */
  numbered: boolean
  /** Null when there is no rundown to show (not paired, or the courses are not known). */
  upcoming: ReturnType<typeof comingUp>
  /** Said when nothing is coming up. */
  empty?: string
  /** Whether to offer adding an exam date then. */
  addExam?: boolean
  facts: BootFacts
  note?: { text: string; error?: boolean }
  onOpen: (to: string) => void
}

function Page(props: PageProps) {
  const {
    paired,
    now,
    headline,
    actions,
    numbered,
    upcoming,
    empty = '',
    addExam = false,
    facts,
    note,
    onOpen,
  } = props
  const still = useReducedMotion()
  const { stage, t, skip } = useStages(still)
  const { width, height } = useWindowDimensions()
  const booting = stage === 'boot'
  const ready = stage === 'ready'
  const column = width >= breakpoints.full ? CONSOLE_WIDTH : 0

  // Kept by id: the list can grow while it is open, once the courses load.
  const [picked, setPicked] = useState<string>()
  // A late row comes first but does not take over as the default from under a finger on Return.
  const known = actions.findIndex((a) => a.id === picked)
  const selected =
    known >= 0
      ? known
      : Math.max(
          0,
          actions.findIndex((a) => !a.late),
        )
  const call = actions[selected]?.call
  const [calls, setCalls] = useState<string[]>([])
  useEffect(() => {
    if (!booting && call) setCalls((c) => [...c, call].slice(-MAX_CALLS))
  }, [booting, call])

  // Focusing the default action does not pick it, so a list that grows keeps its first one selected.
  const select = useCallback(
    (i: number) => i !== selected && setPicked(actions[i]?.id),
    [actions, selected],
  )
  const run = useCallback((a: Action) => onOpen(a.to), [onOpen])

  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined)
  keys.current = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || MODIFIERS.has(e.key)) return
    const take = () => {
      e.preventDefault()
      e.stopPropagation()
    }
    // Until the menu is in place every key only skips, so a double tap cannot open something unseen.
    if (!ready) {
      take()
      if (!e.repeat) skip()
      return
    }
    // A key still held from skipping must not press the button that now has focus.
    if (e.repeat && !e.key.startsWith('Arrow')) {
      if (e.key !== 'Tab') take()
      return
    }
    const n = /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : -1
    const target =
      e.key === 'Escape'
        ? actions.find((a) => a.id === 'home')
        : e.key === 'Enter' && document.activeElement === document.body
          ? actions[selected]
          : numbered
            ? numberedActions(actions)[n]
            : undefined
    if (target) {
      take()
      run(target)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      take()
      const step = e.key === 'ArrowDown' ? 1 : -1
      select((selected + step + actions.length) % actions.length)
    }
  }
  useEffect(() => {
    // Capture phase: the focused button would otherwise act on the key first.
    const onKey = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  const tab = useTypedIn('quick.menu', !booting, still)
  const day = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

  return (
    <View style={styles.root}>
      {!booting && (
        <View style={[styles.main, { right: column }, !ready && styles.inert]}>
          <View style={[styles.strip, inTauri && { paddingLeft: WINDOW_BUTTONS }]}>
            <View aria-hidden style={styles.tab}>
              <Ink variant="codeSm" color="brandPrimaryHover">
                {tab}
              </Ink>
            </View>
            <Ink variant="codeSm" color="textMuted">
              {day}
            </Ink>
          </View>
          <ScrollView contentContainerStyle={[styles.page, height < SHORT && styles.short]}>
            <Headline model={headline} still={still} />
            <View style={styles.columns}>
              <View style={styles.menu}>
                <Ink variant="codeSm" color="textMuted">
                  {'// quick menu'}
                </Ink>
                <QuickMenu
                  actions={actions}
                  numbered={numbered}
                  selected={selected}
                  onSelect={select}
                  onRun={run}
                />
                <View
                  accessibilityRole={note?.error ? 'alert' : undefined}
                  accessibilityLiveRegion="polite"
                >
                  {note && (
                    <Ink variant="bodySm" color={note.error ? 'dangerDefault' : 'textMuted'}>
                      {note.text}
                    </Ink>
                  )}
                </View>
              </View>
              {upcoming && (
                <View style={styles.upcoming}>
                  <Ink variant="codeSm" color="textMuted">
                    {'// coming up'}
                  </Ink>
                  <ComingUp
                    {...upcoming}
                    empty={empty}
                    onAdd={addExam ? () => onOpen('/grades') : undefined}
                  />
                </View>
              )}
            </View>
          </ScrollView>
          {stage === 'handoff' && <Dissolve />}
        </View>
      )}
      {(booting || stage === 'handoff' || column > 0) && (
        <View
          style={[
            styles.console,
            { width: booting ? width : column },
            !booting && column > 0 && styles.beside,
            stage === 'handoff' &&
              css({ transition: `width ${HANDOFF_MS - 40}ms cubic-bezier(0.7, 0, 0.15, 1)` }),
          ]}
        >
          <Console
            boot={bootLines(t, facts, paired)}
            calls={calls}
            instant={still}
            inset={booting && inTauri ? WINDOW_BUTTONS : 20}
            height={height}
          />
        </View>
      )}
      {booting && <BootMark share={loaded(t)} width={width} />}
      <View {...dragRegion} style={styles.drag} />
      {/* Above the drag strip: a click anywhere skips. */}
      {booting && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Skip the intro"
          onClick={skip}
          style={{ position: 'absolute', inset: 0, border: 0, background: 'none', padding: 0 }}
        />
      )}
    </View>
  )
}

function PairedLanding({ onOpen }: Pick<LandingProps, 'onOpen'>) {
  const { data, error, settled } = useLandingData()
  // Whether the numbers were given out with a due row: one that turns up later goes without.
  const [dueRow, setDueRow] = useState<boolean>()
  // The course rows as numbered: data that comes later, such as an exam date, does not reorder them.
  const [shown, setShown] = useState<string[]>([])
  const model = useMemo(
    () => ({
      headline: headline(data),
      actions: quickActions(settled ? data : { ...data, courses: undefined }, shown).map((a) =>
        a.kind === 'due' && dueRow === false ? { ...a, late: true } : a,
      ),
      upcoming: comingUp(data),
      empty: emptyLine(data),
      addExam: data.exams === 'known',
      facts: bootFacts(data),
    }),
    [data, settled, dueRow, shown],
  )
  if (settled && data.courses?.length) {
    if (dueRow === undefined) setDueRow(model.actions[0]?.kind === 'due')
    const rows = model.actions.filter((a) => a.kind === 'course').map((a) => a.id)
    if (rows.join() !== shown.join()) setShown(rows)
  }
  const note = error
    ? { text: `Couldn't load your courses: ${error.message}`, error: true }
    : data.courses?.length === 0
      ? { text: 'No courses yet. They appear here once they are on D2L.' }
      : !settled
        ? { text: 'Loading your courses' }
        : undefined
  return (
    <Page
      paired
      now={data.now}
      {...model}
      numbered={settled || !!error}
      note={note}
      onOpen={onOpen}
    />
  )
}

const PAIR_HEADLINE: HeadlineModel = { text: 'PAIR THIS MAC', urgent: false }

function UnpairedLanding({ onOpen }: Pick<LandingProps, 'onOpen'>) {
  const [now] = useState(() => new Date())
  return (
    <Page
      paired={false}
      now={now}
      headline={PAIR_HEADLINE}
      actions={PAIR_ACTIONS}
      numbered
      upcoming={null}
      facts={{}}
      onOpen={onOpen}
    />
  )
}

export function Landing({ paired, onOpen }: LandingProps) {
  return paired ? <PairedLanding onOpen={onOpen} /> : <UnpairedLanding onOpen={onOpen} />
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: ink.bgCanvas },
  main: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    ...css({
      backgroundImage: `radial-gradient(ellipse 75% 60% at 50% 28%, ${ink.brandSubtle}B3, transparent)`,
    }),
  },
  inert: { pointerEvents: 'none' },
  strip: {
    height: STRIP,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space[20],
    borderBottomWidth: 1,
    borderBottomColor: ink.borderDefault,
  },
  tab: {
    height: STRIP,
    justifyContent: 'center',
    paddingHorizontal: space[4],
    borderBottomWidth: 2,
    borderBottomColor: ink.brandPrimary,
  },
  page: {
    flexGrow: 1,
    paddingTop: space[4],
    paddingHorizontal: 40,
    paddingBottom: 36,
    gap: space[20],
  },
  short: { gap: space[12], paddingBottom: space[20] },
  columns: { flexDirection: 'row', gap: 48, width: '100%', maxWidth: 1240, alignSelf: 'center' },
  menu: { flex: 3, minWidth: 0, gap: space[12] },
  upcoming: { flex: 2, minWidth: 0, gap: space[12] },
  console: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    backgroundColor: ink.bgCanvas,
  },
  beside: { borderLeftWidth: 1, borderLeftColor: ink.borderDefault },
  drag: { position: 'absolute', top: 0, left: 0, right: 0, height: STRIP },
})
