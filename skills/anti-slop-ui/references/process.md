# Process, verification and lessons

## Working with the user

- After a big pass, offer a commit, and a push if the user wants a
  baseline, so there's something to return to. Commit and push only when
  asked.
- When the user sets a question aside, add it to the open items (in the
  pass log, if the project has one) right away. List the open items again
  before the branch is wrapped up or its pull request is opened.
- When the user sends numbered review notes, copy them as checklist entries
  under a new pass heading, in the pass log or the pass's report. Close
  each one with a sentence or two on what changed.
- On a contested pattern, such as joined segmented button groups versus
  radio buttons, summarize what design systems and usability research say,
  with links. Log the question as an open item, and don't redesign on
  taste.

## Audit report

Post this in chat after the audit (the protocol's "Report the audit"
step), before any edit. It is for deciding what to fix first, so keep it
to about one screen. The full list goes in the pass log, or in the pull
request description if the project has no pass log. Build it from the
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
  plus hex colors outside the token files, plus decoration in CSS:
  borders, outlines, shadows, rounded corners and backgrounds. Pass the token files from the
  context file as `--tokens`, including chart and map palettes. With
  `--allow-vars`, a value that only names a token (`$size-5`,
  `var(--size-5)`, `TEXT_SIZE`) passes; without it, any size in a component
  is reported, which is the rule as written. Comment lines are skipped.
  Mark a deliberate exception with an `anti-slop: allow` comment that says
  why, on the line itself or the line above. The scan can't see sizes in
  nested chart options (Plotly's `font: { size: 12 }`), so check chart
  code by hand too.

  The decoration check reports every border, outline, shadow, rounded
  corner and background, whether its value is a token or not: the
  question is whether it should be there at all. Values that remove one
  (`0`, `none`, `transparent`) pass, and so do outlines and shadows under
  a `:focus` selector. It reads CSS only, not script files or `<script>`
  blocks. Each decoration the user asked for gets an `anti-slop: allow`
  comment and a line in the context file; the rest go. `--no-decor` skips
  the check.

  White and black count as hand-set colors too. Use the framework's named
  token where it has one (`$white`, `var(--white)`). If the project decides
  plain white is fine in components, record that in the context file and
  pass it with `--allow-hex=#fff,#ffffff`.
- `audit-text.js` reports horizontal overflow, text elements wider than the
  line-length cap (default 65ch; set with `--measure`), and text under the
  body size (default 20px; set with `--min`). With `--sizes`, the type
  scale's steps as rendered in px, it also reports any text at a size the
  scale doesn't have, which catches sizes from inline styles and
  third-party widgets that a source scan misses. `--ignore=.wordmark` skips
  elements exempt from the scale. SVG text is checked separately with
  `--svg`, since chart labels follow the same floor and scale.
- `axe.js` needs `axe-core` installed (`npm i -D axe-core`, or point
  `AXE_PATH` at a copy). It prints violations by impact, then lists the
  items axe couldn't decide under "check by hand", by rule and element.
  Look at those during the keyboard pass; contrast over an image or a
  gradient is the usual one.
- Both page audits fail a page that doesn't load with a 2xx status, and
  reject a path that contains a space. Pass each path as its own argument.
  A dev server that answers every path with its app shell can still return
  200 for a mistyped path, so check that the pages audited are the ones
  you meant.
- **Keyboard pass:** tab through each page. Every stop needs a visible focus
  ring, nothing focused off screen, no traps, and order that follows the
  layout. Then try the interactions: skip link, search and its list, menus,
  disclosure widgets, wide tables.
- **Screenshots** of what changed, at the widths that matter, for the user.
- **The project's test suite**, before any PR. If a test can't run against
  the user's own dev server (busy port, headed browser), run it headless
  against your own server with a scratch config rather than skipping it.

## Lessons

Things that went wrong or took a second try on earlier cleanups.

- Put line-length caps on text elements. A cap on `.content` or a page
  wrapper also squeezes the tables and charts inside it. Cap `p`, `li`,
  `dt`, `dd`, `figcaption` and `blockquote` once, globally, and remove the
  per-component caps.
- If the user asks for a rule across a capped paragraph, draw it on a
  wrapping `<div>`: a border on the paragraph shrinks with the cap.
- Page width took three tries. A narrow column under a full-width navbar
  looked cramped, and full-width fluid looked sprawling and stretched lists
  out. A wider centered column with left-aligned text worked. Ask before
  centering the text itself.
- Before narrowing a search box, fetch the real list and measure its
  longest label in the actual font. Let the suggestion list grow wider than
  the input (`width: max-content`, `min-width` set to the input's width,
  `max-width` to the viewport minus a margin), align it to the input's
  start edge, and let long names wrap on phones.
- For screenshots used as previews, take them at a width where the content
  doesn't wrap, at 2x, and show them smaller in a fixed-ratio frame that
  fades out. Write full alt text that includes the numbers. Retake them
  after any change to what they show, borders and fills included, and
  crop out stray edges.
- A grid of six items reads better as 3 × 2 than as an auto-fill grid,
  which becomes one long row on wide screens.
- For definition lists, a two-column grid (term on the left, answer on the
  right) with one row of column labels reads more cleanly than a
  quote-style bar or rules between items. Keep a repeated prefix such as
  "Answered by:" for screen readers and phones, and hide it visually where
  the column label shows.
- Charts set at body size need more room. Size the margins from measured
  label widths. On phones, move line-end labels into a key above the plot,
  and move a label that won't fit inside its shape into the legend.
- Wide tables need a way in by keyboard. A directive or hook that adds
  `tabindex="0"`, `role="region"` and an `aria-label` only while the
  content overflows fixes axe's `scrollable-region-focusable`.
- Layout changes can break tests indirectly. Wrapping a map page in a
  narrower container loaded fewer tiles, and a tile-count test failed.
- In Vue with Vite, removing a component's `<style>` block can leave the
  dev server requesting the old style module, and Sass reports
  "expected '{'". Restart the dev server.
- Decoration nobody asked for is the CSS most likely to come back out.
  One cleanup merged ten copies of a hairline rule into one shared class,
  then removed them all, along with the rules between report sections and
  a border and grey fill around the maps. They had come from
  an example visual direction ("hairline rules where other sites use
  boxes") that ended up in the project's context file, and when the user
  asked why the maps were framed, no one had a reason. Ask whether a
  pattern should exist before merging it, and keep the spacing that came
  with it when it goes.
- Leave the framework and its libraries alone. The site's own CSS is what
  a cleanup changes; the framework's variables, components and helpers,
  and a library's styles (Leaflet's map background), stay as they are
  unless the user asks. Out-specifying a library's stylesheet to restyle
  it is a sign the rule isn't wanted.
- A helper that doesn't exist fails silently. Bulma's gap helpers take an
  `is-` prefix (`is-column-gap-6`) and its spacing helpers don't (`mt-4`).
  Check each helper's name in the framework's source, and the computed
  style on the page.
- Count the fonts the pages actually render before trimming the font
  request: the computed family, weight and style of every text node, on
  every page. One site loaded six files from two families, and three
  weights of one family covered everything. A weight only the framework
  asks for (Bulma's buttons ask for 500) can go, since the browser uses the
  nearest weight loaded, and the framework stays untouched. A display face
  for one wordmark is a whole family to load. Serve the files from the
  site with a package such as Fontsource rather than a font service, and
  check that chart image exports still embed them.
- Before a CSS pass, take full-page screenshots of every audited page at
  every width, and compare after. Merging rules into helpers should change
  nothing; a comparison shows the few pixels that did move, so each can
  be explained or reverted.
- Automated keyboard tests can mislead. Playwright releases keys instantly,
  which can defeat widgets that act in a `setTimeout(0)` after keydown.
  Confirm by hand before changing a control that works.
