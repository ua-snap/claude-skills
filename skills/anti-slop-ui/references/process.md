# Process, verification and lessons

## Working with the user

- **Offer a commit after each big pass** (and a push, if the user wants a
  baseline) so there's something to return to. Commit and push only when
  asked.
- **Deferred is not forgotten.** When the user sets a question aside, add it
  to the pass log's Open items at once, and list the open items again before
  the branch is wrapped up or its PR is opened.
- **Turn review lists into checklist entries.** When the user sends
  numbered notes, mirror them under a new pass heading and close each one
  with what changed, in one or two sentences.
- **Offer research, not opinions, on contested patterns.** For example,
  joined "segmented" button groups vs. radio buttons: summarize what design
  systems and usability research say, with links, and log the question as an
  open item rather than redesigning on taste.

## Audit report

Post this in chat after the audit (the protocol's "Report the audit"
step), before any edit. It is for deciding what to fix first, so keep it
to about one screen; the pass log holds the full list. Build it from the
scripts' summaries, not from memory.

1. **Headline.** One or two sentences: how far the site is from its context
   file, and the single biggest problem.
2. **Hotspots**, worst first: a table with where (page, component or file),
   what's wrong there, how many findings, and the worst severity. A hotspot
   is a place where findings cluster; five to eight rows, with the rest
   grouped as "everything else". Rank by severity, then by count.
3. **By theme.** One line each for type, color, layout, copy, charts and
   accessibility: the measured count and the number of judgment findings.
4. **Measured or judged.** Measured findings name the script and the file
   and line, or the page and width. Judgment findings name the rule, with
   its source tag, and the element. Never present a judgment call as a
   measurement.
5. **Proposed passes**, in order, each with what it fixes and roughly how
   big it is. Then the questions only the user can settle: context values
   that are missing or inferred, contested patterns, findings that would
   change a rule.

Severity, highest first:

- **Blocker:** axe critical or serious, sideways scroll, a keyboard trap,
  contrast under 4.5:1.
- **High:** text under the body size, data only in a tooltip, missing focus
  rings, body copy past the line-length cap.
- **Medium:** type or color off the scale or set by hand, generic patterns
  (card grids, badges, eyebrow labels, centered hero, marketing copy).
- **Low:** polish: balance, alignment, spacing.

End by asking which pass to start with.

## Verification

First scan the source for type and color set by hand. This needs no
server and no dependencies:

```bash
node <skill>/scripts/audit-css.js src --tokens=src/styles/tokens.scss --allow-vars
```

Then run the page audits on every page the pass touched (every page, for
the audit's baseline), against a running dev server, at the widths in the
context file (375, 768, 1024 and 1440px unless the project says otherwise;
both scripts default to these). Add one run at `--widths=320` for the
no-sideways-scroll rule. Both use Playwright from the project's own
`node_modules` (current Playwright needs Node 20 or later):

```bash
NODE_PATH=$PWD/node_modules node <skill>/scripts/audit-text.js http://localhost:3000 / /about /report/123 --sizes=20,24,32,40,48
NODE_PATH=$PWD/node_modules node <skill>/scripts/axe.js http://localhost:3000 / /about /report/123
```

Each script ends with a summary that ranks what it found: files by type
and color findings, pages by findings, axe rules by impact and number of
elements. The audit report and the before-and-after counts come from
these; `audit-css.js --summary` prints only its summary.

- `audit-css.js` reports `font-size`, `letter-spacing`, `line-height` and
  `font` shorthand with a size, in stylesheets, `<style>` blocks, `style`
  attributes and chart code (`.attr('font-size', 12)`, `fontSize: 12`),
  plus hex colors outside the token files. Pass the token files from the
  context file as `--tokens`, including chart and map palettes. With
  `--allow-vars`, a value that only names a token (`$size-5`,
  `var(--size-5)`, `TEXT_SIZE`) passes; without it, any size in a component
  is reported, which is the rule as written. Comment lines are skipped.
  Mark a deliberate exception with an `anti-slop: allow` comment that says
  why. It can't see sizes in
  nested chart options (Plotly's `font: { size: 12 }`), so check chart code
  by hand too.
- `audit-text.js` reports horizontal overflow, text elements wider than the
  line-length cap (default 65ch; set with `--measure`), and text under the
  body size (default 20px; set with `--min`). With `--sizes`, the type
  scale's steps as rendered in px, it also reports any text at a size the
  scale doesn't have, which catches sizes from inline styles and
  third-party widgets that a source scan misses. `--ignore=.wordmark` skips
  elements exempt from the scale. SVG text is checked separately with
  `--svg`, since chart labels follow the same floor and scale.
- `axe.js` needs `axe-core` installed (`npm i -D axe-core`, or point
  `AXE_PATH` at a copy). It prints violations by impact.
- **Keyboard pass:** tab through each page. Every stop needs a visible focus
  ring, nothing focused off screen, no traps, and order that follows the
  layout. Then try the interactions: skip link, search and its list, menus,
  disclosure widgets, wide tables.
- **Screenshots** of what changed, at the widths that matter, for the user.
- **The project's test suite**, before any PR. If a test can't run against
  the user's own dev server (busy port, headed browser), run it headless
  against your own server with a scratch config rather than skipping it.

## Lessons

Specific things that went wrong or took a second try, so they don't again.

- **Line-length caps belong on text elements, not wrappers.** A cap on
  `.content` or a page wrapper also squeezes the tables and charts inside.
  Cap `p`, `li`, `dt`, `dd`, `figcaption`, `blockquote` once, globally, and
  remove the scattered per-component caps.
- **A rule drawn on a capped paragraph shrinks with it.** Put the border on
  a wrapping `<div>`.
- **Page width is a three-way choice.** A narrow column under a full-width
  navbar reads as cramped; full-width fluid reads as sprawling and makes
  lists look stretched. A wider centered column with left-aligned text
  worked. Ask before centering text itself.
- **Size inputs from the data.** Before narrowing a search box, fetch the
  real list and measure its longest label in the actual font. Let the
  suggestion list grow wider than the input (`width: max-content`,
  `min-width` = input, `max-width` = viewport minus margin), align it to
  the input's start edge, and let long names wrap on phones.
- **Screenshots used as previews**: take them at the width where content
  doesn't wrap, at 2x, then show them smaller in a fixed-ratio frame that
  fades out. Write full alt text with the numbers. Retake after any change
  to the thing pictured, and trim stray edges (section rules) from the crop.
- **Grids of six read better as 3 × 2** than as an auto-fill grid that turns
  into one long row on wide screens.
- **Definition lists**: a two-column grid (term left, answer right) with one
  row of column labels reads cleaner than a quote-style bar or rules between
  items. Keep a repeated prefix ("Answered by:") for screen readers and
  phones; hide it visually where the column label shows.
- **Charts at body size need room.** Measure label widths for margins; on
  phones, move line-end labels into a key above the plot; put a label that
  won't fit inside its shape into the legend instead.
- **Wide tables need a keyboard way in.** A directive or hook that adds
  `tabindex="0"`, `role="region"` and an `aria-label` only while the content
  overflows fixes axe's `scrollable-region-focusable`.
- **Layout changes can break tests indirectly.** Wrapping a map page in a
  narrower container meant fewer tiles loaded and a tile-count test failed.
- **Vue/Vite: removing a component's `<style>` block** can leave the dev
  server requesting the old style module ("expected '{'" Sass errors).
  Restart the dev server.
- **Automated keyboard tests can mislead.** Playwright's instant key-up can
  defeat widgets that act on a `setTimeout(0)` after keydown; confirm by
  hand before "fixing" a working control.
