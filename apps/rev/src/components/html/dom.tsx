'use dom'

/**
 * Renders pack HTML (prerendered KaTeX and Shiki) in a webview on iOS and as-is on web.
 * It runs in its own JS context, so colors come in as props.
 */
import 'katex/dist/katex.min.css'
import type { DOMProps } from 'expo/dom'
import { useEffect, useRef } from 'react'
import type { Colors } from '@/theme/tokens'
import { KATEX_FONT_CSS } from './katex-fonts.generated'

type Props = {
  html: string
  colors: Colors
  /** `bodyLg` for prompts and docs, `bodyMd` for options and explanations. */
  size: 'lg' | 'md'
  /** `semibold` for practice question prompts on desktop (Review Web 9:924). */
  weight?: 'regular' | 'semibold'
  /** Called with the href of a tapped link. */
  onLink?: (href: string) => Promise<void>
  dom?: DOMProps
}

export default function HtmlDom({ html, colors: c, size, weight = 'regular', onLink }: Props) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // KaTeX's fonts, once per document (each webview on iOS, the whole page on web), when math shows up.
    if (!html.includes('katex') || document.getElementById('katex-fonts')) return
    const style = document.createElement('style')
    style.id = 'katex-fonts'
    style.textContent = KATEX_FONT_CSS
    document.head.appendChild(style)
  }, [html])
  useEffect(() => {
    const el = root.current
    if (!el) return
    let width = -1
    const fit = () => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      el.querySelectorAll('pre').forEach(fitPre)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [html])
  const css = `
    :root { color-scheme: light dark; }
    html, body { margin: 0; padding: 0; background: transparent; }
    /* Expo's DOM page makes #root a flex row, and a flex item will not shrink below its widest
       line. A long code line then widens the page, iOS grows the viewport to fit it, and the
       webview reports that width back, so the whole reader ran off the right edge. */
    .rev-html {
      width: 100%; min-width: 0; box-sizing: border-box;
      color: ${c.textPrimary};
      font: 17px/26px Geist_400Regular, Geist, -apple-system, system-ui, sans-serif;
      overflow-wrap: anywhere;
    }
    .rev-html > :first-child { margin-top: 0; }
    .rev-html > :last-child { margin-bottom: 0; }
    .rev-html p, .rev-html ul, .rev-html ol { margin: 0 0 12px; }
    .rev-html h1, .rev-html h2, .rev-html h3 { color: ${c.textPrimary}; margin: 20px 0 8px; }
    .rev-html h1 { font-size: 28px; line-height: 34px; letter-spacing: -0.5px; font-weight: 600; }
    .rev-html h2 { font-size: 22px; line-height: 28px; letter-spacing: -0.25px; font-weight: 600; }
    .rev-html h3 { font-size: 17px; line-height: 24px; font-weight: 600; }
    .rev-html a { color: ${c.textLink}; }
    .rev-html code {
      font: 13px/20px GeistMono_400Regular, "Geist Mono", ui-monospace, Menlo, monospace;
      background: ${c.bgSubtle}; border-radius: 4px; padding: 0 4px;
    }
    .rev-html pre {
      background: ${c.codeBg}; color: ${c.codeText}; border-radius: 12px;
      padding: 12px 16px; overflow-x: auto; margin: 0 0 12px; max-width: 100%; box-sizing: border-box;
    }
    .rev-html pre code { background: transparent; padding: 0; color: inherit; }
    .rev-html pre .shiki, .rev-html pre span { background: transparent !important; }
    .rev-html table { border-collapse: collapse; margin: 0 0 12px; display: block; max-width: 100%; overflow-x: auto; }
    .rev-html th, .rev-html td { border: 1px solid ${c.borderDefault}; padding: 6px 8px; min-width: 5em; overflow-wrap: normal; word-break: normal; }
    .rev-html img, .rev-html svg { max-width: 100%; height: auto; }
    /* KaTeX draws stretchy arrows, roots and accents as SVGs sized by their parent span; the rule above
       would collapse them (height: auto), so \\xrightarrow showed only its label. */
    .rev-html .katex svg { max-width: none; height: inherit; }
    .rev-html .katex-display { overflow-x: auto; overflow-y: hidden; }
    /* On web every Html's <style> is global, so size and weight are classes, not per-instance
       rules. Each Geist weight is its own family (expo-font); table cells stay regular. */
    .rev-html.md { font-size: 15px; line-height: 22px; }
    .rev-html.semibold { font-family: Geist_600SemiBold, Geist, -apple-system, system-ui, sans-serif; }
    .rev-html.semibold td { font-family: Geist_400Regular, Geist, -apple-system, system-ui, sans-serif; }
  `
  return (
    <>
      <style>{css}</style>
      <div
        ref={root}
        className={['rev-html', size, weight].join(' ')}
        onClick={(e) => {
          const a = (e.target as HTMLElement).closest('a')
          if (a && onLink) {
            e.preventDefault()
            void onLink(a.getAttribute('href') ?? '')
          }
        }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </>
  )
}

/** Smallest font a code or ASCII diagram block shrinks to; past it, the block scrolls sideways. */
const MIN_PRE_PX = 7

/** Shrinks a code block's font until its longest line fits the width, so diagrams stay whole. */
function fitPre(pre: HTMLPreElement) {
  const code = pre.querySelector('code')
  const els = code ? [pre, code] : [pre]
  for (const e of els)
    for (const k of ['font-size', 'line-height', 'padding']) e.style.removeProperty(k)
  if (pre.scrollWidth <= pre.clientWidth + 1) return
  pre.style.padding = '12px 10px'
  for (let i = 0; i < 4 && pre.scrollWidth > pre.clientWidth + 1; i++) {
    const px = Number.parseFloat(getComputedStyle(code ?? pre).fontSize)
    const ratio = (pre.clientWidth - 20) / (pre.scrollWidth - 20)
    const next = Math.max(MIN_PRE_PX, Math.floor(px * ratio * 10) / 10)
    if (next >= px) break
    for (const e of els) {
      e.style.fontSize = `${next}px`
      e.style.lineHeight = `${Math.round(next * 1.5)}px`
    }
  }
}
