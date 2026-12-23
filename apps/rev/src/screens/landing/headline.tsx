import { useEffect, useRef } from 'react'
import { StyleSheet, View } from 'react-native'
import { fonts } from '@/theme/tokens'
import { bitmap, decode, decodeMs, fit, LINE_GAP } from './glyphs'
import { ink } from './ink'
import type { Headline as Model } from './menu'

const MAX_CELL = 18
const GRID = 18
const SWEEP_MS = 7000
/** Two sweeps, ending with the bar across the middle of the text; then the stage stays still. */
const SETTLE_MS = SWEEP_MS * (2 + (Math.PI / 2 - 0.6) / (Math.PI * 2))
/** Set so that every fragment is typed out and in view when the stage settles. */
const FRAGMENT_MS = SETTLE_MS / 2.2
const FRAGMENT_STEP = 0.11
/** About 30 frames a second is enough for the slow idle motion. */
const FRAME_MS = 32
/** Milliseconds per caption character. */
const CAPTION_STEP = 14
const PAD_X = 60
const CAPTION = 40
/** Room above and below the text inside the frame, and around the frame; less on a short stage. */
const spacing = (h: number) => (h < 260 ? { pad: 24, margin: 8 } : { pad: 40, margin: 20 })

/** Faint code around the frame: text, then its place as shares of the stage. */
const FRAGMENTS: [string, number, number][] = [
  ['due = cards.filter(isDue)', 0.03, 0.14],
  ['H(q0); CNOT(q0, q1)', 0.8, 0.1],
  ['schedule(card, 3)', 0.84, 0.86],
  ['while (left) review()', 0.02, 0.88],
  ['SELECT * FROM notes', 0.4, 0.04],
  ['delta(q0, 1) == q1', 0.62, 0.95],
]

type Box = { x: number; y: number; w: number; h: number }
type Layout = { frame: Box; text: Box; lines: string[]; cell: number }

function layoutOf(text: string, caption: boolean, w: number, h: number): Layout {
  const foot = caption ? CAPTION : 0
  const { pad, margin } = spacing(h)
  const f = fit(text, w - PAD_X * 2 - 8, h - pad * 2 - foot - margin * 2, MAX_CELL)
  const tw = Math.max(...f.lines.map(f.width)) * f.cell
  const th = f.height * f.cell
  const frame = { w: tw + PAD_X * 2, h: th + pad * 2 + foot, x: 0, y: 0 }
  frame.x = Math.round((w - frame.w) / 2)
  frame.y = Math.round((h - frame.h) / 2)
  return {
    frame,
    text: { x: frame.x + PAD_X, y: frame.y + pad, w: tw, h: th },
    lines: f.lines,
    cell: f.cell,
  }
}

const newLayer = (w: number, h: number, dpr: number) => {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * dpr))
  canvas.height = Math.max(1, Math.round(h * dpr))
  const ctx = canvas.getContext('2d')
  ctx?.scale(dpr, dpr)
  return { canvas, ctx }
}

/** Fills the text's pixels, centered line by line. */
function drawText(ctx: CanvasRenderingContext2D, l: Layout, shown: string, color: string) {
  const gap = l.cell >= 7 ? 1 : 0
  ctx.fillStyle = color
  let from = 0
  l.lines.forEach((line, n) => {
    const rows = bitmap(shown.slice(from, from + line.length))
    from += line.length + 1
    const left = l.text.x + Math.round((l.text.w - (rows[0]?.length ?? 0) * l.cell) / 2)
    const top = l.text.y + n * (rows.length + LINE_GAP) * l.cell
    rows.forEach((row, y) => {
      row.forEach((on, x) => {
        if (on) ctx.fillRect(left + x * l.cell, top + y * l.cell, l.cell - gap, l.cell - gap)
      })
    })
  })
}

/** The text, cut with an ellipsis where it would be wider than `max`. */
function clip(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text
  let n = text.length - 1
  while (n > 0 && ctx.measureText(`${text.slice(0, n)}…`).width > max) n--
  return `${text.slice(0, n).trimEnd()}…`
}

/**
 * Runs the whole stage on one canvas: dot grid, crosshair frame, code fragments, the pixel text
 * and the light bar that sweeps over them. Returns a cleanup.
 */
function runStage(canvas: HTMLCanvasElement, box: HTMLElement, model: Model, still: boolean) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const lit = model.urgent ? ink.accentOnSubtle : ink.brandOnSubtle
  const glow = model.urgent ? ink.accentDefault : ink.brandPrimary
  const settled = decodeMs(model.text)
  let w = 0
  let h = 0
  let dpr = 1
  let layout: Layout | undefined
  let base: HTMLCanvasElement | undefined
  let baseText = ''
  let bright: ReturnType<typeof newLayer> | undefined
  let raf = 0
  /** Time of the last painted frame, 0 when the clock is stopped. */
  let last = 0
  /** How long the stage has been playing. */
  let elapsed = 0
  let away = !document.hasFocus()

  const paint = (t: number) => {
    if (!layout || w < 2 || h < 2) return
    const { frame, text } = layout
    const shown = still ? model.text : decode(model.text, t)
    if (shown !== baseText || !base) {
      const layer = newLayer(w, h, dpr)
      if (layer.ctx) {
        layer.ctx.shadowColor = `${glow}B0`
        layer.ctx.shadowBlur = layout.cell * 2 * dpr
        drawText(layer.ctx, layout, shown, lit)
      }
      base = layer.canvas
      baseText = shown
    }
    // Still: the bar rests across the middle of the text.
    const phase = still ? 0.5 : 0.5 - 0.5 * Math.cos((t / SWEEP_MS) * Math.PI * 2 + 0.6)
    const beam = frame.y + 12 + (frame.h - 24) * phase

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)

    // Dots brighten as the bar passes them.
    ctx.fillStyle = glow
    const cx = w / 2
    for (let y = (h % GRID) / 2; y < h; y += GRID) {
      const near = Math.max(0, 1 - Math.abs(y - beam) / 90)
      for (let x = (w % GRID) / 2; x < w; x += GRID) {
        const side = Math.max(0, 1 - Math.abs(x - cx) / (w * 0.52))
        ctx.globalAlpha = 0.09 + 0.5 * near * near * side
        ctx.fillRect(x, y, 1.5, 1.5)
      }
    }
    ctx.globalAlpha = 1

    // The bar: a wide, flat pool of light.
    const reach = Math.min(frame.w * 0.62, w / 2)
    ctx.save()
    ctx.translate(cx, beam)
    ctx.scale(1, 0.055)
    const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, reach)
    pool.addColorStop(0, `${glow}8C`)
    pool.addColorStop(0.45, `${glow}38`)
    pool.addColorStop(1, `${glow}00`)
    ctx.fillStyle = pool
    ctx.fillRect(-reach, -reach, reach * 2, reach * 2)
    ctx.restore()

    // Frame and crosshairs, drawn out from the middle as the text decodes.
    const open = still ? 1 : 1 - (1 - Math.min(1, t / 600)) ** 3
    const fw = frame.w * (0.86 + 0.14 * open)
    const x0 = Math.round(cx - fw / 2) + 0.5
    const x1 = Math.round(cx + fw / 2) + 0.5
    const y0 = frame.y + 0.5
    const y1 = frame.y + frame.h + 0.5
    ctx.lineWidth = 1
    ctx.globalAlpha = open
    ctx.strokeStyle = `${glow}2E`
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0)
    ctx.strokeStyle = glow
    ctx.beginPath()
    for (const x of [x0, x1])
      for (const y of [y0, y1]) {
        ctx.moveTo(x - 7, y)
        ctx.lineTo(x + 7, y)
        ctx.moveTo(x, y - 7)
        ctx.lineTo(x, y + 7)
      }
    ctx.stroke()
    ctx.globalAlpha = 1

    // Code fragments type in, hold and clear, each on its own beat; none cross the frame.
    ctx.font = `11px ${fonts.mono}`
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    FRAGMENTS.forEach(([code, fx, fy], i) => {
      const wide = ctx.measureText(code).width
      const x = Math.min(fx * w, w - wide - 8)
      const y = Math.max(8, Math.min(h - 8, fy * h))
      const clear =
        y < frame.y - 12 || y > frame.y + frame.h + 12 || x + wide < x0 - 12 || x > x1 + 12
      if (!clear) return
      const beat = still ? 0.5 : (t / FRAGMENT_MS + i * FRAGMENT_STEP) % 1
      const chars = Math.ceil(code.length * Math.min(1, beat / 0.12))
      const fade = beat > 0.8 ? 1 - (beat - 0.8) / 0.2 : 1
      ctx.fillStyle = ink.codeComment
      ctx.globalAlpha = 0.62 * fade
      ctx.fillText(code.slice(0, chars), x + (still ? 0 : (beat - 0.5) * 10), y)
    })
    ctx.globalAlpha = 0.86
    ctx.drawImage(base, 0, 0, w, h)
    ctx.globalAlpha = 1

    // Pixels under the bar light up.
    if (bright?.ctx) {
      const b = bright.ctx
      b.globalCompositeOperation = 'source-over'
      b.clearRect(0, 0, w, h)
      drawText(b, layout, shown, ink.textPrimary)
      const band = b.createLinearGradient(0, beam - 60, 0, beam + 60)
      band.addColorStop(0, `${lit}00`)
      band.addColorStop(0.5, lit)
      band.addColorStop(1, `${lit}00`)
      b.globalCompositeOperation = 'destination-in'
      b.fillStyle = band
      b.fillRect(0, 0, w, h)
      ctx.drawImage(bright.canvas, 0, 0, w, h)
    }

    if (model.caption) {
      const chars = still
        ? model.caption.length
        : Math.floor(Math.max(0, t - settled * 0.6) / CAPTION_STEP)
      ctx.font = `13px ${fonts.mono}`
      ctx.textAlign = 'center'
      ctx.fillStyle = lit
      ctx.fillText(
        clip(ctx, model.caption, frame.w - 48).slice(0, chars),
        cx,
        text.y + text.h + CAPTION - 2,
      )
    }
  }

  /** When the text and its caption are readable; the stage never stops before that. */
  const readable = settled + (model.caption?.length ?? 0) * CAPTION_STEP
  const tick = (now: number) => {
    raf = 0
    if (!last || now - last >= FRAME_MS) {
      // A long gap (a hidden window) does not skip ahead.
      elapsed = Math.min(SETTLE_MS, elapsed + (last ? Math.min(now - last, 100) : 0))
      last = now
      paint(elapsed)
    }
    if (elapsed >= SETTLE_MS || (away && elapsed > readable)) last = 0
    else raf = requestAnimationFrame(tick)
  }
  const play = () => {
    if (!still && !raf && elapsed < SETTLE_MS) raf = requestAnimationFrame(tick)
  }
  const onBlur = () => {
    away = true
  }
  const onFocus = () => {
    away = false
    play()
  }

  const measure = () => {
    w = box.clientWidth
    h = box.clientHeight
    dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    layout = layoutOf(model.text, !!model.caption, w, h)
    base = undefined
    bright = newLayer(w, h, dpr)
    paint(elapsed)
  }
  const resize = new ResizeObserver(measure)
  resize.observe(box)
  window.addEventListener('blur', onBlur)
  window.addEventListener('focus', onFocus)
  // Browsers already pause animation frames while the window is hidden.
  play()
  return () => {
    cancelAnimationFrame(raf)
    resize.disconnect()
    window.removeEventListener('blur', onBlur)
    window.removeEventListener('focus', onFocus)
  }
}

/** The pixel headline in its frame. */
export function Headline({ model, still }: { model: Model; still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { text, caption, urgent } = model
  useEffect(() => {
    const el = canvas.current
    if (el?.parentElement) return runStage(el, el.parentElement, { text, caption, urgent }, still)
  }, [text, caption, urgent, still])
  return (
    <View
      accessibilityRole="header"
      accessibilityLabel={caption ? `${text}. ${caption}` : text}
      style={styles.root}
    >
      <canvas
        ref={canvas}
        aria-hidden
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 176 },
})
