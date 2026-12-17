import katex from 'katex'

/** Tiny safe Markdown renderer for chat: everything is HTML-escaped first, then a small subset is added back. */

const ESC: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ESC[c] ?? c)
}

const LINK = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g
const CODE = /`([^`\n]+)`/g

/** Inline rules on already-escaped text. Code and links are stashed so later rules cannot touch them. */
function inline(escaped: string): string {
  const stash: string[] = []
  const keep = (html: string) => `\u0000${stash.push(html) - 1}\u0000`
  let s = escaped.replace(CODE, (_m, c: string) => keep(`<code>${c}</code>`))
  s = s.replace(LINK, (_m, text: string, url: string) =>
    keep(`<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`),
  )
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
  // Restore (links may hold stashed code placeholders in their text, so loop).
  for (let i = 0; i < 3 && s.includes('\u0000'); i++) {
    s = s.replace(/\u0000(\d+)\u0000/g, (_m, n: string) => stash[Number(n)] ?? '')
  }
  return s.replace(/\u0000/g, '')
}

/** Inline code (left alone) or math: $$…$$, \[…\], \(…\), $…$. A `$` next to a space is money. */
const MATH =
  /(`[^`\n]+`)|\\\$|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$(?![\s$])((?:\\.|[^$`\\\n])+?)(?<!\s)\$(?!\d)/g

const mathCache = new Map<string, string>()

/** KaTeX output is safe to inject: `trust` is off, so TeX cannot emit links or raw HTML. */
function math(tex: string, display: boolean): string {
  const key = `${display ? 'd' : 'i'}${tex}`
  let html = mathCache.get(key)
  if (html === undefined) {
    html = katex.renderToString(tex, { displayMode: display, throwOnError: false })
    mathCache.set(key, html)
  }
  return html
}

type Kind = 'ul' | 'ol' | 'table' | 'p'
const BULLET = /^\s*[-*]\s+/
const NUMBER = /^\s*\d+[.)]\s+/
const ROW = /^\s*\|.*\|\s*$/
const HEADING = /^\s*(#{1,6})\s+(.*)$/

const kindOf = (l: string): Kind =>
  BULLET.test(l) ? 'ul' : NUMBER.test(l) ? 'ol' : ROW.test(l) ? 'table' : 'p'

const cells = (row: string) =>
  row
    .trim()
    .slice(1, -1)
    .split('|')
    .map((c) => c.trim())

function table(rows: string[]): string {
  const ruled = rows.length > 1 && cells(rows[1] ?? '').every((c) => /^:?-+:?$/.test(c))
  const tr = (row: string, tag: 'td' | 'th') =>
    `<tr>${cells(row)
      .map((c) => `<${tag}>${inline(c)}</${tag}>`)
      .join('')}</tr>`
  const head = ruled ? `<thead>${tr(rows[0] ?? '', 'th')}</thead>` : ''
  const body = rows.slice(ruled ? 2 : 0).map((r) => tr(r, 'td'))
  return `<table>${head}<tbody>${body.join('')}</tbody></table>`
}

function group(kind: Kind, lines: string[]): string {
  if (kind === 'table') return table(lines)
  if (kind === 'p') return `<p>${lines.map((l) => inline(l)).join('<br>')}</p>`
  const marker = kind === 'ul' ? BULLET : NUMBER
  const start = kind === 'ol' ? Number.parseInt(lines[0] ?? '1', 10) : 1
  const attr = start > 1 ? ` start="${start}"` : ''
  return `<${kind}${attr}>${lines.map((l) => `<li>${inline(l.replace(marker, ''))}</li>`).join('')}</${kind}>`
}

function blocks(escaped: string): string {
  const out: string[] = []
  let kind: Kind = 'p'
  let lines: string[] = []
  const flush = () => {
    if (lines.length) out.push(group(kind, lines))
    lines = []
  }
  for (const line of escaped.split('\n')) {
    const heading = line.match(HEADING)
    if (line.trim() === '') flush()
    else if (heading) {
      flush()
      // The sheet title is the heading above, so reply headings start at h3.
      const level = Math.min((heading[1]?.length ?? 1) + 1, 6)
      out.push(`<h${level}>${inline(heading[2] ?? '')}</h${level}>`)
    } else {
      const next = kindOf(line)
      if (next !== kind) flush()
      kind = next
      lines.push(line)
    }
  }
  flush()
  return out.join('')
}

/** Markdown outside code fences: math is rendered from the raw text and slotted back in. */
function prose(raw: string): string {
  const stash: string[] = []
  const held = raw.replace(MATH, (m, code, d1, d2, i1, i2) => {
    if (code) return m
    if (m === '\\$') return '$'
    const display = d1 ?? d2
    return `\u0001${stash.push(math(display ?? i1 ?? i2, display !== undefined)) - 1}\u0001`
  })
  return blocks(escapeHtml(held)).replace(/\u0001(\d+)\u0001/g, (_m, n) => stash[Number(n)] ?? '')
}

export function renderMarkdown(src: string): string {
  // The two control characters mark placeholders, so they cannot come from the input.
  const text = src.replace(/\r\n?/g, '\n').replace(/[\u0000\u0001]/g, '')
  const out: string[] = []
  // Closed fences, plus an unclosed trailing fence (common while streaming).
  const fence = /```[^\n`]*\n?([\s\S]*?)(?:```|$)/g
  let last = 0
  for (const m of text.matchAll(fence)) {
    const at = m.index ?? 0
    out.push(prose(text.slice(last, at)))
    out.push(`<pre><code>${escapeHtml((m[1] ?? '').replace(/\n$/, ''))}</code></pre>`)
    last = at + m[0].length
  }
  out.push(prose(text.slice(last)))
  return out.join('')
}
