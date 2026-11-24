# Review Shell: screen spec (from the approved Figma page)

Figma: file `wr3Offab7YgXbXHKhlA4sj`, page "Review Shell" (node 66-215). Colours, focus and contrast are in `tokens.md` and `a11y.md`, which take precedence. The app is **dark only**: use `app.css` tokens and never raw hex. Fonts are the system stack. Spacing is 4/8/12/16/24/32; radius is 4/8/12/full.

## Shell
- **Top bar** (all screens): brand "Review" on the left. On the right, the Agent status pill: a dot glyph plus the text "Agent online", "Agent offline" or "Checking agent…". It is a link to `api.zuxi.me` when offline, titled "Sign in to the agent". No theme toggle.
- **Course layout** (`/c/:course/*`): course code and title, then tabs **Learn · Cards · Practice · Diagrams · Exams**. A tab is a link with `aria-current="page"` and an underline in accent-text. Hide tabs whose deck is empty (`manifest.has`).
- **Max width** 1200px. **Breakpoints:** ≥ 1024 is desktop. iPad portrait (768–1023) uses a single column, the chat as an overlay sheet, and 72px option rows. Below 768, the same layout with a 16px gutter.

## A · Home `/`
A responsive grid of Course Cards (3 columns ≥ 1024, 2 on tablet, 1 on phone). Each card shows:
- the code (small, muted) and the title
- "N cards due" (accent-text when N > 0)
- a mastery bar (the share of items whose FSRS stability ≥ 21 days) with the percentage as text
- "Updated <relative date>"

The whole card is a link to `/c/:code`.

## B · Learn (docs) `/c/:course` and `/c/:course/docs/:section`
Three columns on desktop:
- **Left (240px): section tree.** Nested, current item highlighted (accent-subtle background with accent-text), retired sections hidden, and a search box on top (client-side over `search.json`, showing results as heading + snippet).
- **Center: article.** The prerendered HTML, with styles for h1–h3, p, lists, tables, code (`pre.shiki` with both themes; show the dark variables), KaTeX, and `.katex-display` with horizontal overflow scroll. Prev and next links at the bottom.
- **Right: chat rail.** Collapsed, it is a 48px rail with a chat icon button labelled "Ask about this section". Expanded, it is frame G.

`/c/:course` with no section opens the first leaf section.

## C · Card session `/c/:course/study`
- **Header:** "Cards", plus a segmented progress bar: done (success), remaining (border-strong), re-queued (warning). Under it, a text legend with "12 done · 30 left · 3 back in queue".
- **Question card:** the prompt HTML, then Option Rows (A–D key badges; keys 1–4 or A–D select; Enter checks). A multi-answer card says "Select all that apply".
- **After Check:**
  - The correct option shows a ✓ and the "Correct" label.
  - A picked wrong option shows a ✗ and the "Your answer" label.
  - The other options are muted (opacity 0.85).
  - The explanation box shows the HTML plus a "View in docs →" link.
  - If wrong, a notice reads: "Back in queue: you'll see this again in 3 cards."
  - The Continue button (primary) is focused.
- **Done screen:** first-try %, the cards re-queued, and the next due time.
- **Source:** due cards from `dueItems`, then new ones, capped at 50 per session.

## D · Practice `/c/:course/practice`
One item at a time, with the same Check, feedback and Continue flow as C.
- **mcq:** as in C.
- **short:** a text input, with a "Check" button and Enter to submit. If wrong, show the accepted answer. If `aiFallback`, also offer a secondary "Ask Claude to judge my answer" button that opens the chat with the item context.
- **order:**
  - Shuffled blocks in a bank, and a drop list of numbered slots.
  - Drag with the pointer, or use the keyboard: Space to grab or drop, arrow keys to move.
  - A grabbed block lifts (shadow, offset) and announces "Grabbed, position N of M" via an `aria-live` region.
  - Distractors may remain in the bank. Check marks each slot ✓/✗.
- **cloze:** the text with inline blanks. The word bank is chips: click a chip to fill the focused (or next empty) blank, and click a filled blank to clear it. Used chips stay visible with text-muted plus a strikethrough. The bank is keyboard operable.

## E · Diagram `/c/:course/diagram/:id` (Diagrams tab lists items, then links here)
- **Left:** the prompt and kind badge.
- **Right:** the drop zone. The label is "Drop your Goodnotes PDF or a photo". It has a "Choose file" button and a "Paste image" button (clipboard), and accepts PDF/PNG/JPEG up to 15 MB. Once a file is picked: its name, size, and a "Submit for grading" primary button.
- **Grading state:** a spinner and the text "Grading with Claude… usually 20–60 s", with a Cancel button.
- **Feedback panel:**
  - a verdict chip (Correct, Partly correct, Incorrect or Unreadable) with an icon
  - the score as "7 / 10" (score × 10, rounded)
  - a step checklist, each step with ✓/✗ and its note
  - "Mistakes" bullets
  - a "Hint" box
  - "Try again" and "View in docs" buttons

  The result is recorded as an FSRS grade: correct = 3, partial = 2, incorrect = 1.
- **When the agent is offline:** the drop zone is disabled, with the note "Diagram grading needs the agent. Sign in at api.zuxi.me".
- **iPad:** a single column; the buttons are full-width at 56px.

## F · Exam `/c/:course/exam/:id`
- **Start screen:** title, duration, item count, and a Start button.
- **Running:**
  - A sticky header with the title, a countdown timer (mm:ss; warning colour under 5 minutes), and a Submit button.
  - The left column has the question, using the components from C and D. For a diagram item, grading happens on submit, and the agent is optional: an ungraded item counts as pending.
  - The right column is the question grid: 48×48 cells grouped by section, each with its number. Answered cells have a ✓ glyph, flagged cells a ⚑ glyph, and the current cell a ring with `aria-current`. The legend shows the same glyphs.
  - A "Flag for review" toggle sits on each question.
- **The timer hits 0:** auto-submit.
- **State:** persists in sessionStorage, so a reload resumes.

## F2 · Results
- the overall score as % and "x / y"
- per section: a bar in the success colour with "7 / 8" text and the time spent
- "Missed questions" as a list, each with a "View in docs" link
- a "Retake" button

## G · Chat panel (right drawer, 380px; a full-height sheet on tablet and phone)
- **Header:** "Ask Claude", plus a Context Chip for the course and one for the current section or item (removable). A close button.
- **Message list:** user bubbles on the right (surface-2), assistant on the left. The assistant's Markdown is rendered with a tiny inline renderer: paragraphs, `code`, fenced code, lists, bold, and links only. No HTML passthrough, so escape everything first.
- **Streaming:** a blinking cursor, with a Stop button replacing Send.
- **Input:** a textarea that grows, with Enter to send and Shift+Enter for a newline.
- **Session:** kept per course (sessionStorage) and reset by a "New chat" action.
- **Agent offline:** the input is disabled, with the sign-in hint.

## Shared components (`apps/web/src/components/`)
Button (primary / secondary / ghost; md and touch sizes) · OptionRow · KeyBadge · ProgressSegments · CourseCard · Tabs · Chip · AgentStatus (exists) · Spinner · Icon (inline SVG set: check, x, flag, chat, upload, search, chevron, close).
