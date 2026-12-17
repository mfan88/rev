import { describe, expect, it } from 'vitest'
import { escapeHtml, renderMarkdown } from './markdown'

describe('renderMarkdown', () => {
  it('escapes script tags', () => {
    const html = renderMarkdown('<script>alert(1)</script>')
    expect(html).not.toContain('<script')
    expect(html).toContain('&lt;script&gt;')
  })

  it('does not turn javascript: links into anchors', () => {
    const html = renderMarkdown('[x](javascript:alert(1)) and [y](JAVASCRIPT:alert(1))')
    expect(html).not.toContain('<a')
    expect(html).not.toContain('href')
  })

  it('only links http(s) and adds rel', () => {
    const html = renderMarkdown('[docs](https://example.com/a?b=1&c=2)')
    expect(html).toContain(
      '<a href="https://example.com/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">docs</a>',
    )
  })

  it('cannot break out of an href attribute', () => {
    const html = renderMarkdown('[x](https://a.com/" onmouseover="alert(1))')
    expect(html).not.toMatch(/<a[^>]*\sonmouseover=/)
  })

  it('neutralises onerror attributes in raw HTML', () => {
    const html = renderMarkdown('<img src=x onerror=alert(1)>')
    expect(html).not.toContain('<img')
    expect(html).toContain('&lt;img')
  })

  it('escapes inside code fences and inline code', () => {
    const html = renderMarkdown('`<b>`\n\n```html\n<img onerror=x>\n```')
    expect(html).toContain('<code>&lt;b&gt;</code>')
    expect(html).toContain('<pre><code>&lt;img onerror=x&gt;</code></pre>')
  })

  it('renders paragraphs, bold, and lists', () => {
    expect(renderMarkdown('a **b**\n\n- one\n- two\n\n1. x\n2. y')).toBe(
      '<p>a <strong>b</strong></p><ul><li>one</li><li>two</li></ul><ol><li>x</li><li>y</li></ol>',
    )
  })

  it('closes an unfinished fence while streaming', () => {
    expect(renderMarkdown('hi\n\n```js\nlet a')).toBe('<p>hi</p><pre><code>let a</code></pre>')
  })

  it('renders inline and display math', () => {
    const html = renderMarkdown('Time $T=F/R$.\n\n$$\\min\\{R_1,R_2\\}$$ and \\(x\\)')
    expect(html).toContain('katex-display')
    expect(html.match(/class="katex"/g)).toHaveLength(3)
    expect(html).not.toContain('$')
  })

  it('leaves money and code alone', () => {
    const html = renderMarkdown('costs $5 and $10, `$x$`\n\n```\n$$y$$\n```')
    expect(html).not.toContain('katex')
    expect(html).toContain('costs $5 and $10')
    expect(html).toContain('<code>$x$</code>')
  })

  it('does not let TeX inject links or markup', () => {
    const html = renderMarkdown('$\\href{javascript:alert(1)}{x}$ $\\text{<img src=x>}$')
    expect(html).not.toContain('href="javascript')
    expect(html).not.toContain('<img')
  })

  it('renders headings directly followed by lists, and tables', () => {
    expect(renderMarkdown('## A\n- b\n3. c')).toBe(
      '<h3>A</h3><ul><li>b</li></ul><ol start="3"><li>c</li></ol>',
    )
    expect(renderMarkdown('| a |\n|---|\n| 1 |')).toBe(
      '<table><thead><tr><th>a</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>',
    )
  })

  it('escapeHtml covers quotes', () => {
    expect(escapeHtml(`"'&<>`)).toBe('&quot;&#39;&amp;&lt;&gt;')
  })
})
