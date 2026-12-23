import { useEffect, useRef } from 'react'
import { ink } from './ink'
import { HANDOFF_MS } from './timeline'

const BLOCK = 44
/** How long a block shows fern before it goes, as a share of the whole. */
const FLASH = 0.16

/** Covers its parent and clears away in pixel blocks. */
export function Dissolve() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    canvas.width = w
    canvas.height = h
    const blocks: { x: number; y: number; at: number }[] = []
    for (let y = 0; y < h; y += BLOCK)
      for (let x = 0; x < w; x += BLOCK)
        // Left to right, broken up at random.
        blocks.push({ x, y, at: 0.12 + (0.45 * x) / w + 0.43 * Math.random() })
    const started = performance.now()
    let raf = 0
    const paint = (now: number) => {
      const p = (now - started) / HANDOFF_MS
      ctx.clearRect(0, 0, w, h)
      for (const b of blocks) {
        if (p >= b.at) continue
        ctx.fillStyle = p >= b.at - FLASH ? ink.brandSubtle : ink.bgCanvas
        ctx.fillRect(b.x, b.y, BLOCK, BLOCK)
      }
      if (p < 1) raf = requestAnimationFrame(paint)
    }
    paint(started)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <canvas
      ref={ref}
      aria-hidden
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
    />
  )
}
