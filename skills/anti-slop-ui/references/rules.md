# Anti-slop rules

Copy this file into a project as `docs/anti-slop-checklist.md` and adapt it.
When an item fails, change the work until it passes.

Each item ends with its sources:

- **[G §n]**: smell n in the "LLM UI Smells" gist. **[G core]**: its
  section 1, the motivated-move test.
- **[S nn]**: module nn of the `anti-slop-design` skill. **[S Gate n]**: its
  pre-emit gate n.
- **[C: name]**: the pattern with that name in the `antislop-copywriting`
  skill. Several names are separated by semicolons.
- **[H]**: a house rule. Date each one when a project adopts or changes it.

Authors, links and licenses are in [../CREDITS.md](../CREDITS.md). Values in
`{braces}` come from the project's `docs/anti-slop-context.md`.

## Direction

- [ ] The visual idea is one sentence about something you can see, such as
      "an engineering data sheet: one left edge, aligned digits, color only
      for data". A sentence about what the design avoids doesn't count. It
      comes from the user; an example here isn't a default to copy.
      [S Gate 6, S 15]

## Typography

- [ ] Sizes and weights come from the framework's type system, through its
      classes or tokens. Component CSS sets no `font-size`,
      `letter-spacing` or `line-height`. Checked by `audit-css.js` (source)
      and `audit-text.js --sizes` (rendered). [H]
- [ ] No size is set by hand, such as `0.85rem` for a label or `1.2rem` for
      a lede. To make text stand out, go up a step; to make it recede, move
      it or group it. [H]
- [ ] No text is smaller than {body size}. Set the body size once in the
      framework's config, including the sizes it uses for buttons, inputs,
      help text, tags and breadcrumbs. Text inside third-party widgets gets
      the body size too. The exceptions are superscripts, and a screenshot
      shown as a picture when its alt text carries the content. [H]
- [ ] Emphasis goes up the scale: ledes one step above body, small headings
      at body size and set apart by weight. [H]
- [ ] Body copy is capped at {line length cap, e.g. 65ch}, set once on text
      elements and measured in each element's own size. No other caps are
      added. [H, S 04]
- [ ] Citations are ordinary paragraphs, without a grey blockquote box. [H]
- [ ] Layouts are sized for the body size, with columns in `rem`. A side
      column that wraps one word per line is too narrow. [H]
- [ ] Notes, captions, table headings and metadata use the text color.
      Input placeholders are the one place grey is allowed, and they still
      meet contrast. [H]
- [ ] The interface uses one type family, the wordmark included, unless
      the user says the brand needs another face. Numbers that line up use
      `font-variant-numeric: tabular-nums` instead of a monospace face.
      [H, G §8, S 04]
- [ ] The site loads only the font files its pages render: the weights
      and styles in use, measured on the rendered pages, served from the
      site itself rather than a font service. A weight that only the
      framework asks for is left out, and the browser uses the nearest one
      loaded. [H]
- [ ] Headings have no uppercase, letter-spaced eyebrow label above them.
      [G §1, S 04]
- [ ] Wrapped headings use `text-wrap: balance` so one word isn't left
      alone on the last line. [H]

## Color

- [ ] The palette is small, named and kept in shared tokens. Components add
      no new hex values. Checked by `audit-css.js`. [H, S 03]
- [ ] Where the product shows data, color marks the data, and data colors
      aren't reused for interface elements. [H]
- [ ] There are no purple or indigo defaults, and no gradients, glow or blur
      used as decoration. [G §4, S Gate 1]
- [ ] The palette isn't the cream-and-serif look that models pick to seem
      less generic, which has become a default of its own. [G §8]
- [ ] Every text and background pair has a contrast ratio of at least
      4.5:1. [S Gate 4]

## Layout

- [ ] Spacing and headings separate sections. Content isn't boxed in
      cards. [G §5, S 02, S Gate 1]
- [ ] A set of similar items is laid out as a list. There are no grids of
      identical cards. [G §5, S Gate 1]
- [ ] The page doesn't open with a centered hero of badge, headline, grey
      subheading and two buttons. Text keeps one left edge. [S Gate 1]
- [ ] On wide screens the page column ({page column}) is centered and the
      text inside it is left-aligned. [H]
- [ ] Sections don't alternate background colors. [S 05]
- [ ] The product appears early, as a real example of what it produces,
      before any description of it. [S 05]

## Custom CSS

- [ ] The framework does the work first: its components, its spacing
      helpers and its grid helpers come before any custom rule. A rule
      that only sets a margin or padding becomes a spacing helper. [H]
- [ ] The framework itself is left alone: no edits to its components,
      variables or config to suit one element, and no overrides of a
      library's own styles (maps, widgets), unless the user asks. [H]
- [ ] Every custom rule carries its reason: a comment saying what it does
      that the framework can't. A rule whose reason can't be written is
      deleted. [H, G core]
- [ ] There's no decoration the user didn't ask for: borders, hairline
      rules, dividers, frames, outlines, shadows, rounded corners or
      background fills. Each one the user asked for is listed in the
      context file and marked in the source with `anti-slop: allow` and
      the reason. Focus rings are required, so they pass. Checked by
      `audit-css.js`. [H, G core]
- [ ] Repeated rules are questioned before they're merged into one class:
      deleting a pattern no one asked for beats tidying it. [H]
- [ ] There's no dead CSS: empty `<style>` blocks, unused variables, rules
      that never match and rules that repeat the framework's reset. [H]

## Labels, badges and state

- [ ] Badges mark exceptional states only: an error, missing data, work in
      progress. Nothing that is always true gets a badge. [G §3]
- [ ] Metadata that plain text can carry is written as text, without pill
      tags. [G §3]
- [ ] The interface uses no emoji. [G §6, S Gate 1]
- [ ] Animation shows a change of state. Nothing fades in on scroll, and no
      dots pulse. [G §3, S 07]

## Copy

- [ ] Headings name what the section contains. There are no headings built
      from a metaphor, a colon and then the topic, and no essay-template
      sections such as "Overview" or "Final thoughts". [G §7]
      [C: Colon-Reveal Headings; Template Section Names]
- [ ] Copy has no marketing verbs (elevate, unlock, seamless, empower) and
      no "not just X, it's Y" sentences. A word used in its technical sense
      stays: "seamless" gridded data has no gaps. [G §7, S 08]
      [C: Empty AI Vocabulary; Negative Parallelism and Tailing Negations]
- [ ] User-facing copy doesn't mention the stack, the build pipeline or the
      brief. [G §2]
- [ ] Each button names its action. [S Gate 3]
- [ ] Every claim can be checked. Numbers, customer names and quotes come
      from the user or a source; when one is missing, use a labeled
      placeholder. [S Gate 3] [C: Fabricated Specifics]
- [ ] Sentences name who acts. A product or a dataset isn't given a verb
      that needs a mind (understands, knows, decides), and the passive is
      used only when the actor is unknown or unimportant.
      [C: Actorless Passive; Inanimate Subject, Human Verb]
- [ ] Points are stated directly, without a one-word question or a colon to
      build suspense before an ordinary fact, and without a question that
      the next sentence answers.
      [C: Teaser Reveals; Deferred Subject; Self-Answered Questions]
- [ ] A list has as many items as the content has; three isn't a default.
      [C: Rule of Three Overuse]
- [ ] List items use sentence case, and bold marks labels only.
      [C: Title Case in List Elements; Boldface Overuse]
- [ ] Sentence length varies, and contractions are used where they're
      natural. [S Gate 3]
- [ ] Headlines, taglines and buttons have no em dashes. [S Gate 1]
- [ ] In sentences, units that read as words are spelled out ("6.1
      inches"). Charts and tables keep the symbols. [H]

## Charts and data

- [ ] Each chart's numbers also appear as text, in a table beside or under
      it. A tooltip is never the only place to find them. [S 19, S Gate 1]
- [ ] Every chart and summary row states its units and time window. [S 19]
- [ ] There are no rainbow or red-green palettes and no dual y-axes. [S 19]
- [ ] Numbers that line up use tabular figures. [S Gate 5]
- [ ] Chart text follows the type rules (body size, text color) on the page
      and in downloads. [H]
- [ ] Margins are sized from measured label widths. [H]
- [ ] When labels don't fit, drop or move them; never shrink them. Thin out
      colliding ticks, move end labels into a key, and move a label that
      won't fit inside its shape into the legend. Check at 375px.
      [H, S 19]

## Accessibility

- [ ] A visible `:focus-visible` ring, a skip link, landmarks, one h1 per
      page, and no gaps in heading levels. [S Gate 4]
- [ ] The keyboard alone works, in visual order, with no traps. [S Gate 4]
- [ ] No sideways scroll at 320px or at 200% zoom. [S Gate 4]
- [ ] axe-core reports no critical or serious violations. [S Gate 4]
- [ ] Anything that scrolls sideways can be reached by keyboard: while it
      overflows, it has `tabindex="0"`, `role="region"` and a label. [H]
- [ ] Toggles expose their state, with `aria-pressed` or real radio buttons.
      [H]

## Before merging

- [ ] Checked at 375, 768, 1024 and 1440px. [S Gate 5]
- [ ] Every decorative element passes the motivated-move test. [G core]
- [ ] Every border, shadow and fill in the diff is one the user asked for.
      [H]
- [ ] Every page passes the logo test. [S Gate 2]
- [ ] The project's test suite passes, or its failures are known and were
      there before. [H]
