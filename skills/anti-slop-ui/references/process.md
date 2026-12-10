# Process, verification and lessons

## Working with the user

- **Interim commits are cheap insurance.** After a big pass, offer a commit
  (and push, if the user wants a baseline) so there's something to return
  to. Commit and push only when asked.
- **Deferred is not forgotten.** When the user sets a question aside, add it
  to the pass log's Open items at once, and list the open items again before
  the branch is wrapped up or its PR is opened.
- **Review lists are the best input.** When the user sends numbered notes,
  mirror them as checklist entries under a new pass heading and close each
  one with what changed, in one or two sentences.
- **Offer research, not opinions, on contested patterns.** For example,
  joined "segmented" button groups vs. radio buttons: summarize what design
  systems and usability research say, with links, and log the question as an
  open item rather than redesigning on taste.

## Verification

Run these on every page the pass touched, against a running dev server, at
375, 768 and 1440px. Both scripts use Playwright from the project's own
`node_modules`:

```bash
NODE_PATH=$PWD/node_modules node <skill>/scripts/audit-text.js http://localhost:3000 / /about /report/123
NODE_PATH=$PWD/node_modules node <skill>/scripts/axe.js http://localhost:3000 / /about /report/123
```

- `audit-text.js` reports horizontal overflow, text elements wider than the
  line-length cap (default 65ch, `--measure=70`), and text under the body
  size (default 20px, `--min=16`). SVG text is checked separately with
  `--svg`, since chart labels follow the same floor.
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
- **Page width is a three-way choice.** A 960px column under a full-width
  navbar reads as narrow; full-width fluid reads as sprawling and makes
  lists look stretched. A centered ~1150px column with left-aligned text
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
