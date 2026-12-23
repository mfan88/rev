import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { type Colors, space } from '@/theme/tokens'
import { css, Ink, ink } from './ink'
import type { BootLine } from './timeline'

const LINE = 21
const TYPE_MS = 16

/** The last line typed out a character at a time, or whole with Reduce Motion. */
function useTyped(text: string | undefined, instant: boolean): string {
  const [state, setState] = useState({ text, chars: 0 })
  if (state.text !== text) setState({ text, chars: 0 })
  const chars = state.text === text ? state.chars : 0
  const done = instant || !text || chars >= text.length
  useEffect(() => {
    if (done) return
    const timer = setInterval(() => setState((s) => ({ ...s, chars: s.chars + 1 })), TYPE_MS)
    return () => clearInterval(timer)
  }, [done])
  return done ? (text ?? '') : text.slice(0, chars)
}

/** A one-line call colored like the app's code blocks. */
function Code({ text }: { text: string }) {
  const parts = text.split(/("[^"]*"?|\w+(?=\())/)
  const colorOf = (p: string): keyof Colors =>
    p.startsWith('"') ? 'codeString' : /^\w+$/.test(p) ? 'codeKeyword' : 'codeText'
  return parts.map((p, i) =>
    p ? (
      // The parts of one line never move, so the index is a stable key.
      <Ink key={i} variant="codeMd" color={colorOf(p)}>
        {p}
      </Ink>
    ) : null,
  )
}

function Line({ line, cursor }: { line: BootLine; cursor: boolean }) {
  const { kind, text, comment } = line
  const drawn =
    kind === 'art' || kind === 'bar' ? text.replace(/#/g, '█').replace(/\./g, '·') : text
  return (
    <View style={styles.line}>
      {kind === 'banner' ? (
        <View style={styles.banner}>
          <Ink variant="codeMd" color="textOnBrand" style={styles.pre}>
            {drawn}
          </Ink>
        </View>
      ) : (
        <Ink
          variant="codeMd"
          color={
            kind === 'prompt' ? 'codeComment' : kind === 'text' ? 'codeText' : 'brandPrimaryHover'
          }
          style={kind === 'art' ? styles.art : styles.pre}
        >
          {drawn}
        </Ink>
      )}
      {comment && (
        <Ink variant="codeMd" color="codeComment" style={styles.pre}>
          {comment}
        </Ink>
      )}
      {cursor && <View style={styles.cursor} />}
    </View>
  )
}

type Props = {
  boot: BootLine[]
  /** Calls for the actions selected so far, oldest first. */
  calls: string[]
  instant: boolean
  /** Left padding of the tab, clear of the Mac's window buttons while the console fills the window. */
  inset: number
  height: number
}

/** The console: the boot log, then a line of code for each selected action. Decoration only. */
export function Console({ boot, calls, instant, inset, height }: Props) {
  const typed = useTyped(calls.at(-1), instant)
  const rows = Math.max(0, Math.ceil((height - 64) / LINE))
  return (
    <View aria-hidden style={styles.root}>
      <View style={[styles.tabs, { paddingLeft: inset }]}>
        <View style={styles.tab}>
          <Ink variant="codeSm" color="brandPrimaryHover">
            console.log
          </Ink>
        </View>
      </View>
      <View style={styles.body}>
        <View style={styles.gutter}>
          {Array.from({ length: rows }, (_, i) => i + 1).map((n) => (
            <Ink key={n} variant="codeSm" color="borderStrong" style={styles.number}>
              {n}
            </Ink>
          ))}
        </View>
        <View style={styles.log}>
          {boot.map((line, i) => (
            // The log only grows at the end, so the row number is a stable key.
            <Line key={i} line={line} cursor={!calls.length && i === boot.length - 1} />
          ))}
          {!!calls.length && <View style={styles.line} />}
          {calls.map((call, i) => {
            const last = i === calls.length - 1
            return (
              <View key={i} style={styles.line}>
                <Code text={last ? typed : call} />
                {last && <View style={styles.cursor} />}
              </View>
            )
          })}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  tabs: {
    height: 44,
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: ink.borderDefault,
  },
  tab: {
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: space[4],
    borderBottomWidth: 2,
    borderBottomColor: ink.brandPrimary,
  },
  body: { flex: 1, flexDirection: 'row', overflow: 'hidden' },
  gutter: {
    width: 44,
    paddingTop: space[20],
    paddingRight: space[12],
    borderRightWidth: 1,
    borderRightColor: ink.borderDefault,
  },
  number: { lineHeight: LINE, textAlign: 'right' },
  log: { flex: 1, paddingTop: space[20], paddingLeft: space[16], overflow: 'hidden' },
  line: { height: LINE, flexDirection: 'row', alignItems: 'center' },
  pre: css({ whiteSpace: 'pre', flexShrink: 0 }),
  // Rows touch, so the letters read as solid pixels.
  art: css({ whiteSpace: 'pre', flexShrink: 0, lineHeight: `${LINE}px` }),
  banner: { backgroundColor: ink.brandPrimary, paddingHorizontal: space[8] },
  cursor: { width: 8, height: 15, marginLeft: 2, backgroundColor: ink.brandPrimaryHover },
})
