/**
 * TeX → readable plain text, for places that take a string (chips, labels, snippets, accessibility):
 * `\delta : Q \times \Sigma \to Q` → `δ : Q × Σ → Q`, `x^{2}` → `x²`. Rich views render the KaTeX
 * HTML instead (`MathText`); this is the fallback, so it aims to be readable, not exact.
 */

const SYMBOLS: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ϵ',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'ϕ',
  varphi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Xi: 'Ξ',
  Pi: 'Π',
  Sigma: 'Σ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
  to: '→',
  rightarrow: '→',
  leftarrow: '←',
  Rightarrow: '⇒',
  Leftarrow: '⇐',
  leftrightarrow: '↔',
  Leftrightarrow: '⇔',
  iff: '⇔',
  implies: '⇒',
  mapsto: '↦',
  vdash: '⊢',
  models: '⊨',
  times: '×',
  cdot: '·',
  div: '÷',
  pm: '±',
  mp: '∓',
  ast: '∗',
  star: '⋆',
  circ: '∘',
  bullet: '•',
  le: '≤',
  leq: '≤',
  ge: '≥',
  geq: '≥',
  ne: '≠',
  neq: '≠',
  approx: '≈',
  equiv: '≡',
  sim: '∼',
  cong: '≅',
  propto: '∝',
  ll: '≪',
  gg: '≫',
  in: '∈',
  notin: '∉',
  ni: '∋',
  subset: '⊂',
  subseteq: '⊆',
  subsetneq: '⊊',
  supset: '⊃',
  supseteq: '⊇',
  cup: '∪',
  cap: '∩',
  bigcup: '⋃',
  bigcap: '⋂',
  sqcup: '⊔',
  setminus: '∖',
  emptyset: '∅',
  varnothing: '∅',
  forall: '∀',
  exists: '∃',
  nexists: '∄',
  neg: '¬',
  lnot: '¬',
  land: '∧',
  wedge: '∧',
  lor: '∨',
  vee: '∨',
  oplus: '⊕',
  otimes: '⊗',
  top: '⊤',
  bot: '⊥',
  infty: '∞',
  partial: '∂',
  nabla: '∇',
  sum: '∑',
  prod: '∏',
  int: '∫',
  sqrt: '√',
  langle: '⟨',
  rangle: '⟩',
  lceil: '⌈',
  rceil: '⌉',
  lfloor: '⌊',
  rfloor: '⌋',
  mid: '∣',
  dots: '…',
  ldots: '…',
  cdots: '⋯',
  vdots: '⋮',
  prime: '′',
  ell: 'ℓ',
  hbar: 'ℏ',
  log: 'log',
  ln: 'ln',
  lg: 'lg',
  exp: 'exp',
  min: 'min',
  max: 'max',
  sin: 'sin',
  cos: 'cos',
  tan: 'tan',
  lim: 'lim',
  deg: 'deg',
  gcd: 'gcd',
  mod: 'mod',
  bmod: 'mod',
  Pr: 'Pr',
  quad: ' ',
  qquad: '  ',
  ',': ' ',
  ';': ' ',
  ':': ' ',
  '!': '',
  ' ': ' ',
  '{': '{',
  '}': '}',
  '%': '%',
  $: '$',
  '&': '&',
  '#': '#',
  _: '_',
  '|': '‖',
}
const BLACKBOARD: Record<string, string> = { N: 'ℕ', Z: 'ℤ', Q: 'ℚ', R: 'ℝ', C: 'ℂ', P: 'ℙ' }
const SUP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
  i: 'ⁱ',
  k: 'ᵏ',
  '*': '*',
  R: 'ᴿ',
  T: 'ᵀ',
  '∗': '*',
  '′': '′',
}
const SUB: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
  a: 'ₐ',
  e: 'ₑ',
  o: 'ₒ',
  x: 'ₓ',
  h: 'ₕ',
  k: 'ₖ',
  l: 'ₗ',
  m: 'ₘ',
  n: 'ₙ',
  p: 'ₚ',
  s: 'ₛ',
  t: 'ₜ',
  i: 'ᵢ',
  j: 'ⱼ',
  r: 'ᵣ',
  u: 'ᵤ',
  v: 'ᵥ',
}

/** The argument at `s[i]`: a `{…}` group (returned without braces) or one character or command. */
function arg(s: string, i: number): [string, number] {
  while (s[i] === ' ') i++
  if (s[i] === '{') {
    let depth = 0
    for (let j = i; j < s.length; j++) {
      if (s[j] === '{') depth++
      else if (s[j] === '}' && --depth === 0) return [s.slice(i + 1, j), j + 1]
    }
    return [s.slice(i + 1), s.length]
  }
  if (s[i] === '\\') {
    const m = /^\\([A-Za-z]+|.)/.exec(s.slice(i))
    if (m) return [m[0], i + m[0].length]
  }
  return [s[i] ?? '', i + 1]
}

function script(body: string, map: Record<string, string>, mark: string): string {
  const chars = [...body]
  if (chars.every((c) => map[c])) return chars.map((c) => map[c]).join('')
  return /^[\w′*]+$/.test(body) ? `${mark}${body}` : `${mark}(${body})`
}

export function texToText(tex: string): string {
  let out = ''
  let i = 0
  const s = tex
  while (i < s.length) {
    const c = s[i] as string
    if (c === '\\') {
      const m = /^\\([A-Za-z]+|.)/.exec(s.slice(i))
      if (!m) {
        i++
        continue
      }
      const name = m[1] as string
      i += m[0].length
      if (
        [
          'text',
          'mathrm',
          'textrm',
          'mathit',
          'textit',
          'mathbf',
          'textbf',
          'mathsf',
          'texttt',
          'mathtt',
          'operatorname',
          'boldsymbol',
          'mathcal',
          'mathscr',
          'mbox',
          'hbox',
        ].includes(name)
      ) {
        const [a, j] = arg(s, i)
        out += name.startsWith('text') || name === 'mbox' || name === 'hbox' ? a : texToText(a)
        i = j
      } else if (name === 'mathbb') {
        const [a, j] = arg(s, i)
        out += [...a].map((ch) => BLACKBOARD[ch] ?? ch).join('')
        i = j
      } else if (
        name === 'overline' ||
        name === 'bar' ||
        name === 'widetilde' ||
        name === 'hat' ||
        name === 'vec'
      ) {
        const [a, j] = arg(s, i)
        const mark = { overline: '̅', bar: '̅', widetilde: '̃', hat: '̂', vec: '⃗' }[name]
        out += [...texToText(a)].map((ch) => `${ch}${mark}`).join('')
        i = j
      } else if (name === 'frac' || name === 'dfrac' || name === 'tfrac' || name === 'binom') {
        const [a, j] = arg(s, i)
        const [b, k] = arg(s, j)
        const wrap = (x: string) => (/^[\w.]+$/.test(x) ? x : `(${x})`)
        out +=
          name === 'binom'
            ? `C(${texToText(a)}, ${texToText(b)})`
            : `${wrap(texToText(a))}/${wrap(texToText(b))}`
        i = k
      } else if (name === 'sqrt') {
        const [a, j] = arg(s, i)
        const t = texToText(a)
        out += t.length > 1 ? `√(${t})` : `√${t}`
        i = j
      } else if (
        [
          'left',
          'right',
          'big',
          'Big',
          'bigg',
          'Bigg',
          'bigl',
          'bigr',
          'Bigl',
          'Bigr',
          'displaystyle',
          'textstyle',
          'limits',
          'nolimits',
        ].includes(name)
      ) {
        // Sizing only.
      } else if (name === 'not') {
        const [a, j] = arg(s, i)
        out += `${texToText(a)}̸`
        i = j
      } else out += SYMBOLS[name] ?? name
    } else if (c === '^' || c === '_') {
      const [a, j] = arg(s, i + 1)
      const body = texToText(a)
      out += script(body, c === '^' ? SUP : SUB, c)
      i = j
    } else if (c === '{' || c === '}') i++
    else if (c === '~') {
      out += ' '
      i++
    } else {
      out += c
      i++
    }
  }
  return out.replace(/ {2,}/g, ' ')
}
