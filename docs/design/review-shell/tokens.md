# Review Shell color tokens (dark only)

Figma: file `wr3Offab7YgXbXHKhlA4sj`, page "Review Shell" (66:215), collection `RS · Color` (single mode: Dark).
Contrast measured with `/private/tmp/claude-501/color-review-shell/contrast.py` (WCAG 2.x relative luminance, two decimals).
Thresholds: text 4.5:1, graphics/boundaries/focus 3:1.

## 1. Roles used

| Figma variable | Semantic role | Code custom property | Status |
| --- | --- | --- | --- |
| `color/bg` | page background | `--bg` | changed |
| `color/surface` | card / panel surface | `--surface` | changed |
| `color/surface-2` | raised surface, chips, progress track, code and math blocks | `--surface-2` | changed |
| `color/border` | decorative divider, card outline (PM Q2 accepted) | `--border` | changed |
| `color/border-strong` | control boundary (option row, button outline, input, chip, drag block, question cell) | `--border-strong` | NEW |
| `color/text` | primary text | `--text` | changed |
| `color/text-muted` | secondary and muted text | `--muted` | changed |
| `color/accent` | filled accent fill (primary button, selected key, grid cell) (PM Q1 accepted) | `--accent` | changed |
| `color/accent-text` | accent as text, link, stroke, progress fill, caret | `--accent-text` | NEW |
| `color/accent-subtle` | accent tint background (selected chip, tags) | `--accent-subtle` | changed |
| `color/on-accent` | text and glyph on `accent` fill | `--on-accent` | changed |
| `color/on-status` | text and glyph on success, error or warning fill | `--on-status` | NEW |
| `color/success` | success text, icon, stroke, dot, progress | `--ok` | changed (hue moved to blue-cyan, lightness lowered) |
| `color/success-subtle` | success background | `--ok-subtle` | changed |
| `color/error` | error text, icon, stroke | `--err` | changed |
| `color/error-subtle` | error background | `--err-subtle` | changed |
| `color/warning` | warning text, icon, stroke | `--warn` | changed |
| `color/warning-subtle` | warning background | `--warn-subtle` | changed |
| `color/focus-ring` | focus ring stroke (2px, 2px outside; geometry owned by a11y-designer) | `--focus-ring` | existing (a11y-designer, VariableID:79:1785) |

Removed: the Light mode of `RS · Color`. The `A · Home (Dark)` frame and its label were deleted.

Not defined: hover and pressed states (no frame draws them, see section 5).

## 2. Values (dark only)

Measured OKLCH: `L` 0 to 1, `C` chroma, `H` hue in degrees.

| Token | Hex | OKLCH (L C H) | Reason |
| --- | --- | --- | --- |
| `--bg` | `#0c110e` | 0.171 0.010 158.8 | Green-tinted near-black, not pure black. |
| `--surface` | `#131a16` | 0.209 0.013 160.0 | One step above bg. |
| `--surface-2` | `#1a221e` | 0.243 0.014 163.6 | Chips, progress track, code and math blocks. |
| `--border` | `#2c3831` | 0.327 0.020 159.5 | Decorative dividers and card outlines only; not a control boundary (PM Q2). |
| `--border-strong` | `#6e7d75` | 0.575 0.021 162.5 | Control outlines; 3:1 on every surface it sits on. |
| `--text` | `#e9efea` | 0.946 0.009 150.7 | Near-white, tinted to match the green surfaces. |
| `--muted` | `#a4b0a8` | 0.745 0.018 156.8 | Secondary text. Dimmed rows use it at 0.85 opacity (section 5). |
| `--accent` | `#36724e` | 0.501 0.086 155.3 | Forest green fill base (PM Q1 accepted). |
| `--accent-text` | `#86d3a6` | 0.804 0.100 157.6 | Light forest tint for accent text, links, strokes. |
| `--accent-subtle` | `#17301f` | 0.283 0.044 153.0 | Selected and tag background. |
| `--on-accent` | `#f2f7f3` | 0.971 0.007 151.9 | Label on accent fill. |
| `--on-status` | `#0c110e` | 0.171 0.010 158.8 | Dark label on bright success, error and warning fills. |
| `--ok` | `#4db4cc` | 0.719 0.100 215.7 | Changed from `#58d4d0` (a11y-designer item 2). Blue-cyan, 58.1 degrees from `--accent-text` hue (157.6) and 0.085 L darker, so it no longer collides with the accent-text tint under color-vision deficiency. Icons ✓ and ✗ still carry meaning. |
| `--ok-subtle` | `#12282e` | 0.262 0.030 217.5 | Success background, matched to the new `--ok` hue. |
| `--err` | `#f07a72` | 0.713 0.147 25.4 | Error red, lifted for dark surfaces. |
| `--err-subtle` | `#2e1816` | 0.239 0.036 25.7 | Error background. |
| `--warn` | `#e8b84a` | 0.806 0.136 84.9 | Amber, separate from green, blue-cyan and red. |
| `--warn-subtle` | `#2c2412` | 0.264 0.032 86.3 | Warning background. |
| `--focus-ring` | `#e9efea` | 0.946 0.009 150.7 | Focus ring stroke, same value as `--text`. 2px wide, 2px outside (geometry in a11y-designer's notes). |

Previous values for the record: `--ok` `#58d4d0` (L 0.800, H 192.2), which measured only 1.01:1 luminance apart from `--accent-text`. Blue-era dark values: `#7c93f2` accent, `#4cc47e` success.

## 3. Contrast (measured)

### Text, 4.5:1 required

| Foreground | Background | Ratio | Result |
| --- | --- | --- | --- |
| `--text` `#e9efea` | `--bg` `#0c110e` | 16.33 | PASS |
| `--text` | `--surface` `#131a16` | 15.16 | PASS |
| `--text` | `--surface-2` `#1a221e` | 13.94 | PASS |
| `--text` | `--accent-subtle` `#17301f` | 12.17 | PASS |
| `--text` | `--ok-subtle` `#12282e` | 13.15 | PASS |
| `--text` | `--err-subtle` `#2e1816` | 14.30 | PASS |
| `--text` | `--warn-subtle` `#2c2412` | 13.16 | PASS |
| `--muted` `#a4b0a8` | `--bg` | 8.49 | PASS |
| `--muted` | `--surface` | 7.88 | PASS |
| `--muted` | `--surface-2` | 7.24 | PASS |
| `--muted` | `--accent-subtle` | 6.32 | PASS |
| `--accent-text` `#86d3a6` | `--bg` | 10.78 | PASS |
| `--accent-text` | `--surface` | 10.01 | PASS |
| `--accent-text` | `--surface-2` | 9.20 | PASS |
| `--accent-text` | `--accent-subtle` | 8.03 | PASS |
| `--ok` `#4db4cc` | `--bg` | 7.91 | PASS |
| `--ok` | `--surface` | 7.34 | PASS |
| `--ok` | `--surface-2` | 6.75 | PASS |
| `--ok` | `--ok-subtle` `#12282e` | 6.37 | PASS |
| `--err` `#f07a72` | `--bg` | 7.02 | PASS |
| `--err` | `--surface` | 6.51 | PASS |
| `--err` | `--surface-2` | 5.99 | PASS |
| `--err` | `--err-subtle` | 6.14 | PASS |
| `--warn` `#e8b84a` | `--bg` | 10.33 | PASS |
| `--warn` | `--surface` | 9.59 | PASS |
| `--warn` | `--surface-2` | 8.82 | PASS |
| `--warn` | `--warn-subtle` | 8.32 | PASS |
| `--on-accent` `#f2f7f3` | `--accent` `#36724e` | 5.27 | PASS |
| `--on-status` `#0c110e` | `--ok` `#4db4cc` | 7.91 | PASS |
| `--on-status` | `--err` `#f07a72` | 7.02 | PASS |
| `--on-status` | `--warn` `#e8b84a` | 10.33 | PASS |
| `--muted` at 0.85 opacity (dimmed row label) | `--bg` | 6.38 | PASS (target 5.2) |
| `--muted` at 0.85 opacity | `--surface` | 6.05 | PASS |
| `--muted` at 0.85 opacity (key label) | `--surface-2` | 5.64 | PASS |

Note: `--ok-subtle` was changed from `#10292b` to `#12282e` to follow the new success hue; all text pairs on it were re-measured above.

Retired pair: the blue-era fill `#1F5C3A` used as text on `accent-subtle` measured 1.79 (old accent). No text uses the accent base any more.

### Non-text, 3:1 required

| Foreground | Background | Ratio | Result |
| --- | --- | --- | --- |
| `--accent-text` | `--bg` | 10.78 | PASS |
| `--accent-text` | `--surface` | 10.01 | PASS |
| `--ok` `#4db4cc` | `--bg` | 7.91 | PASS |
| `--ok` | `--surface-2` (progress track) | 6.75 | PASS |
| `--err` | `--bg` | 7.02 | PASS |
| `--warn` | `--bg` | 10.33 | PASS |
| `--border-strong` `#6e7d75` | `--bg` | 4.40 | PASS |
| `--border-strong` | `--surface` | 4.09 | PASS |
| `--border-strong` | `--surface-2` | 3.76 | PASS |
| `--border-strong` | `--accent-subtle` (question cells) | 3.28 | PASS |
| `--accent` `#36724e` (filled button) | `--bg` | 3.33 | PASS, labelled button |
| `--accent` | `--surface` | 3.09 | PASS, labelled button |
| `--focus-ring` `#e9efea` | `--bg` | 16.33 | PASS |
| `--focus-ring` | `--surface` | 15.16 | PASS |
| `--focus-ring` | `--surface-2` | 13.94 | PASS |
| `--focus-ring` | `--accent-subtle` | 12.17 | PASS |
| `--border` `#2c3831` (decorative, PM Q2) | `--bg` | 1.56 | Not a control boundary; accepted |
| `--border` | `--surface` | 1.45 | Not a control boundary; accepted |

No text pair fails 4.5:1. No control boundary or focus ring fails 3:1.

Separation check (color-vision deficiency, a11y item 2): `--ok` vs `--accent-text`: dL 0.085 (threshold 0.08), dH 58.1 degrees.

Known exceptions:
- Canvas labels (`Label · …`, 10 text nodes) are raw `#1a1a1f` on the Figma canvas, outside any frame. Not themed; left as is.

## 4. Figma to code mapping

| Figma variable | CSS custom property | Match |
| --- | --- | --- |
| `color/bg` | `--bg` | OK |
| `color/surface` | `--surface` | OK |
| `color/surface-2` | `--surface-2` | NEW in code |
| `color/border` | `--border` | OK |
| `color/border-strong` | `--border-strong` | NEW in code |
| `color/text` | `--text` | OK |
| `color/text-muted` | `--muted` | OK (name differs, same role) |
| `color/accent` | `--accent` | OK, fill only |
| `color/accent-text` | `--accent-text` | NEW in code |
| `color/accent-subtle` | `--accent-subtle` | NEW in code |
| `color/on-accent` | `--on-accent` | NEW in code |
| `color/on-status` | `--on-status` | NEW in code |
| `color/success` | `--ok` | OK (name differs, same role); value changed to `#4db4cc` |
| `color/success-subtle` | `--ok-subtle` | NEW in code; value `#12282e` |
| `color/error` | `--err` | OK (name differs, same role) |
| `color/error-subtle` | `--err-subtle` | NEW in code |
| `color/warning` | `--warn` | NEW in code |
| `color/warning-subtle` | `--warn-subtle` | NEW in code |
| `color/focus-ring` | `--focus-ring` | NEW in code; value `#e9efea` |

`CONFLICT` (for the PM): `apps/web/src/app.css` sets `a { color: var(--accent) }`. Figma uses `color/accent` only for fills. Links and accent text must use `--accent-text`. Code change needed; not made here.

`CONFLICT` (for the PM): `app.css` is still two-mode (`:root` light plus a `prefers-color-scheme: dark` block). The app is dark only, so the light values and media query should be removed. Not edited here.

Suggested `app.css` values (dark only, matching Figma):

```css
:root {
  --bg: #0c110e;
  --surface: #131a16;
  --surface-2: #1a221e;
  --border: #2c3831;
  --border-strong: #6e7d75;
  --text: #e9efea;
  --muted: #a4b0a8;
  --accent: #36724e;
  --accent-text: #86d3a6;
  --accent-subtle: #17301f;
  --on-accent: #f2f7f3;
  --on-status: #0c110e;
  --ok: #4db4cc;
  --ok-subtle: #12282e;
  --err: #f07a72;
  --err-subtle: #2e1816;
  --warn: #e8b84a;
  --warn-subtle: #2c2412;
  --focus-ring: #e9efea;
}
```

## 5. States

| State | Where used | Token | Status |
| --- | --- | --- | --- |
| Selected option | Option Row selected | `--accent-text` stroke, `--accent-subtle` fill | in Figma |
| Correct option | Option Row correct | `--ok` stroke and key, `--on-status` key label | in Figma |
| Wrong option | Option Row wrong | `--err` stroke and key, `--on-status` key label | in Figma |
| Muted or dimmed option | Option Row `State=Muted` (68:270, 68:295) and the Option Rows in frame C (71:389, 71:398) | `--muted` text, row at opacity 0.85 (was 0.6, failed) | in Figma, measured |
| Dimmed word chips | frame D word bank (71:564 to 71:570), opacity 0.45 | not changed; belongs to the D grabbed block, handed to canvas-designer | open |
| Focus ring | not drawn in these frames | `--focus-ring` `#e9efea` (16.33 on bg) | variable exists in Figma (79:1785) |
| Hover, pressed | not drawn in these frames | none | not defined |
| Disabled | not drawn in these frames | none | not defined |

## 6. Figma changes made

Initial pass:
- `RS · Color`: Light mode removed; Dark values set for all 14 existing variables; `color/accent-text`, `color/on-status`, `color/border-strong` created; WEB code syntax added; `color/accent` scope narrowed to `FRAME_FILL, SHAPE_FILL`. `border-strong` later set to `#6e7d75`.
- Frames switched from Light to Dark: `Components` (68:217), `A · Home` (70:217), `B · Course docs` (70:316), `C · Card session` (71:311), `D · Application practice` (71:423), `E · Diagram question` (72:366), `F · Practice exam` (72:484), `F2 · Exam results` (72:632), `G · Docs + chat` (73:437), `iPad · Diagram upload` (73:563), `iPad · Card session` (73:634).
- Deleted: `A · Home (Dark)` (73:728) and its label (73:747).
- Rebinding: text on `accent` moved to `accent-text` (46 nodes); strokes on `accent` moved to `accent-text` (11); shape fills on `accent` without on-accent label moved to `accent-text` (3); on-accent labels on status fills moved to `on-status` (11); accent-subtle strokes moved to `border-strong` (11); control strokes moved from `border` to `border-strong` (45).
- Snapshots: 10 frames duplicated as `<name>/previous` at y=2400 before the change (IDs 76:590 to 76:1273). Not deleted (per instruction). `Components` was not duplicated.

A11y pass (this change):
- `color/success` (66:226) Dark value `#58d4d0` to `#4db4cc`; `color/success-subtle` (66:227) `#10292b` to `#12282e`.
- Option Row opacity 0.6 to 0.85 on 68:270, 68:295, 71:389, 71:398 (frame C rows are the same muted state; included for consistency).
- `color/focus-ring` (79:1785): WEB code syntax `var(--focus-ring)` added. Value unchanged `#e9efea`.
- Not touched: frames F (72:484), F2 (72:632), and the D grabbed block (word bank 71:564 to 71:570). Frames F and F2 change color only through variable values, as expected.

Layout, spacing, type and structure were not changed.

## 7. Verification

- Post-change audit (live frames, excluding `/previous`): no text bound to `accent` on `accent-subtle`, no on-accent text on status fills, no raw colors in frames, except the 10 canvas labels.
- Ratios above are measured with the script on the exact hex values written to Figma.
- Screenshots of `Components` and the rest of the frames were taken before this pass; re-run `get_screenshot` on frames after canvas-designer's fixes.
