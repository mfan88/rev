# Review Shell color questions

## PRODUCT DECISION

**Q1. Accent base: `#36724e` or the brief's `#1F5C3A`?**
`#1F5C3A` measures 2.40:1 against the dark background (`#0c110e`). It is used for filled primary buttons and selected keys, so it fails the 3:1 boundary target. The labels still pass 7.31:1. I used `#36724e` (3.33:1 on bg, 5.27:1 label). If you prefer the darker base, the filled button edge falls below 3:1; it is still identified by its text label. Decide which trade-off you accept.

**Q2. Decorative borders at 1.56:1.**
`color/border` (`#2c3831`) is used on cards, top bar, course header, and dividers (about 54 strokes). It measures 1.56:1 on bg and 1.45:1 on surface, so it fails 3:1 if these count as UI boundaries. Controls already use `border-strong` (`#6e7d75`, 4.40:1 on bg). Confirm that card outlines and dividers are decorative. If they are not, they move to `border-strong`, which makes the dark UI noticeably busier.

**Q3. Success hue.**
Success moved from green to teal (`#58d4d0`, hue 192 against the accent hue of 155). This keeps it distinct from the accent. Confirm that teal reads as success for your users; the ✓ and ✗ icons carry the meaning as well.

## CONFLICT

**C1. `app.css` link color.** `a { color: var(--accent) }` should use `--accent-text` in the dark theme. Figma binds accent text to `accent-text`. Code change needed. Not edited here.

**C2. `app.css` still has a light theme and a `prefers-color-scheme` block.** The app is dark only. The light values and media query should be removed. Not edited here.

## Open items for the Figma owner

- Canvas labels (10 text nodes) remain raw `#1a1a1f` on the Figma canvas. They sit outside frames and have no dark role. Confirm this is acceptable, or add a canvas role.
- The `/previous` frames at y=2400 are snapshots of the pre-change state. Delete them when no longer needed.
- Hover, pressed, disabled and focus-ring variables are not defined in Figma because no frame draws them. Add them when a frame needs them.

## Accessibility (a11y-designer)

**Q-A1. RESOLVED (PM decision): theme label removed.** The app is dark only; the "Dark" label (`68:326`) is gone from the Top Bar.

**Q-A2. RESOLVED: focus ring is neutral `#e9efea`.** `--focus-ring` / `color/focus-ring` is in tokens.md and app.css. It is not `accent-text`, because accent-text is the selected stroke colour. Ratios: 16.33 bg, 15.16 surface, 4.90 accent fill, 3.71 border-strong.

**Q-A3. RESOLVED: success vs accent-text.** Success is now `#4db4cc` (luminance ratio 1.36, dE 8.9 to 13.4 across protan, deutan and tritan). Every success use still has text or a glyph. Tritan is the weakest case, so do not use the two colours side by side as the only signal.
