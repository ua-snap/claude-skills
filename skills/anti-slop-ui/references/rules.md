# Anti-slop rules

Copy this into a project as `docs/anti-slop-checklist.md` and adapt it. A
"no" on any item is a reason to change the work, not to explain it away.

Tags: **[G §n]** = smell n in the "LLM UI Smells" gist, **[G core]** = its
section 1, the motivated-move test; **[S nn]** = module
nn of the `anti-slop-design` skill, **[S Gate n]** = its pre-emit gate n;
**[H]** = a house rule (date each one when a project adopts or changes it).
See [../CREDITS.md](../CREDITS.md). Values in `{braces}` come from the
project's `docs/anti-slop-context.md`.

## Direction

- [ ] **Name the visual idea in one sentence** about something you can see
      ("reads like an engineering data sheet: one left edge, hairline rules,
      aligned digits, color only for data"), not something you avoided.
      [S Gate 6, S 15]

## Typography

- [ ] **The framework's type system only.** Sizes and weights come from its
      classes or tokens. No `font-size`, `letter-spacing` or `line-height`
      in component CSS. Checked by `audit-css.js` (source) and
      `audit-text.js --sizes` (rendered). [H]
- [ ] **Never set a size by hand** (`0.85rem` for a label, `1.2rem` for a
      lede). To stand out, go up a step. To recede, move it or group it. [H]
- [ ] **Nothing smaller than {body size}.** Set the body size once in the
      framework's config, including the sizes it uses for buttons, inputs,
      help text, tags and breadcrumbs. Text inside third-party widgets gets
      the body size too. Exceptions: superscripts; a screenshot shown as a
      picture, if alt text carries its content. [H]
- [ ] **Emphasis goes up.** Ledes one step above body; small headings at body
      size, set apart by weight. [H]
- [ ] **Body copy capped at {measure, e.g. 65ch}**, set once on text
      elements, measured in each one's own size. Don't add other caps. A block
      that needs a full-width rule wraps its `<p>` in a `<div>` that carries
      the rule. [H, S 04]
- [ ] **Citations are paragraphs**, not blockquotes in grey boxes. [H]
- [ ] **Layouts are sized for the body size.** Columns in `rem`; a side
      column that wraps a word per line is too narrow. [H]
- [ ] **No grey text** for notes, captions, table headings or metadata.
      Input placeholders are the one exception and still meet contrast. [H]
- [ ] **One family** (plus a wordmark face if the brand has one). Aligned
      numbers via `font-variant-numeric: tabular-nums`, not a monospace face.
      [H, G §8, S 04]
- [ ] **No uppercase letter-spaced "eyebrow" labels** above headings. [G §1,
      S 04]
- [ ] **Balance wrapped headings** (`text-wrap: balance`) so one word isn't
      left alone on a line. [H]

## Color

- [ ] **A small named palette** in shared tokens; no new hex values in
      components. Checked by `audit-css.js`. [H, S 03]
- [ ] **Color belongs to the data** where there is data; keep data colors out
      of the interface. [H]
- [ ] **No purple/indigo defaults, gradients, glow or blur** as decoration.
      [G §4, S Gate 1]
- [ ] **No "tasteful" cream-and-serif palette** chosen to look un-generic.
      [G §8]
- [ ] **Every text and background pair meets 4.5:1.** [S Gate 4]

## Layout

- [ ] **Rules and spacing, not cards.** [G §5, S 02, S Gate 1]
- [ ] **No grids of identical cards**; a list is a list. [G §5, S Gate 1]
- [ ] **No centered hero** of badge, headline, grey subheading and two
      buttons. Text keeps one left edge. [S Gate 1]
- [ ] **Center the column, not the text.** A page column of {container
      width} centered on wide screens; text left-aligned inside it. [H]
- [ ] **No alternating background bands.** [S 05]
- [ ] **Show the product early**, with a real example rather than a
      description of one. [S 05]

## Labels, badges and state

- [ ] **A badge marks an exceptional state** (error, missing, in flight),
      never something always true. [G §3]
- [ ] **No pill tags** for metadata plain text can carry. [G §3]
- [ ] **No emoji in the interface.** [G §6, S Gate 1]
- [ ] **Animate only for state.** No fade-in on scroll, no pulsing dots.
      [G §3, S 07]

## Copy

- [ ] **Headings name the thing**, not a feeling. [G §7]
- [ ] **No marketing verbs** (elevate, unlock, seamless, empower) and no "not
      just X, it's Y". [G §7, S 08]
- [ ] **No leakage** of the stack, pipeline or brief into user-facing copy.
      [G §2]
- [ ] **Buttons name the action.** [S Gate 3]
- [ ] **Claims are checkable.** [S Gate 3]
- [ ] **Vary sentence length**; contractions where natural. [S Gate 3]
- [ ] **No em dashes** in headlines, taglines or buttons. [S Gate 1]
- [ ] **Spell out units that read as words** in sentences ("6.1 inches");
      charts and tables keep symbols. [H]

## Charts and data

- [ ] **Numbers in text**, in a table beside or under each chart, never only
      in a tooltip. [S 19, S Gate 1]
- [ ] **Units and time windows** on every chart and summary row. [S 19]
- [ ] **No rainbow or red-green palettes, no dual y-axes.** [S 19]
- [ ] **Tabular figures** where numbers line up. [S Gate 5]
- [ ] **Chart text follows the type rules**: body size, text color, in the
      page and in downloads. [H]
- [ ] **Measure labels, don't guess**: size margins from measured text
      width. [H]
- [ ] **When space runs out, drop or move labels; never shrink them.** Thin
      colliding ticks, move end labels into a key, move a label that won't fit
      into the legend. Check at 375px. [H, S 19]

## Accessibility

- [ ] Visible `:focus-visible` ring, skip link, landmarks, one h1 per page,
      no gaps in heading levels. [S Gate 4]
- [ ] Keyboard alone works, in visual order, with no traps. [S Gate 4]
- [ ] No sideways scroll at 320px or at 200% zoom. [S Gate 4]
- [ ] axe-core: no critical or serious violations. [S Gate 4]
- [ ] **Anything that scrolls sideways is keyboard-reachable**: while it
      overflows, give it `tabindex="0"`, `role="region"` and a label. [H]
- [ ] **Toggles expose state** (`aria-pressed`, or real radios). [H]

## Before merging

- [ ] Checked at 375, 768, 1024 and 1440px. [S Gate 5]
- [ ] Motivated-move test on every decorative element. [G core]
- [ ] Logo test. [S Gate 2]
- [ ] The project's test suite passes, or its failures are known and
      pre-existing. [H]
