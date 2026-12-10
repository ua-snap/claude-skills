---
name: anti-slop-ui
description: Review and fix a web front end so it stops reading as generic AI-generated design ("AI slop"), using a house checklist, a per-project context file, a running pass log with open items, an audit report in chat before any fix, and scripted audits (type sizes and hex colors set by hand in the source; overflow, line length, text size and type scale on rendered pages; axe-core). Use when asked to audit or clean up a site's design, remove AI slop, apply the anti-slop checklist, run a design review pass, or work through a list of design review notes on an existing site.
license: MIT
---

# Anti-slop UI review

A working method for taking an existing site from "looks generated" to "not
as much". It is a checklist plus a way of working: decide the project's
values once, audit against the rules, fix, verify with scripts, and keep a
log of what was done and what is still open.

It draws on two outside sources, the "LLM UI Smells" gist by birep and the
`anti-slop-design` skill by Feranmi. Each rule in
[references/rules.md](references/rules.md) carries a tag for its source;
the legend is at the top of that file, and the sources and their licenses
are in [CREDITS.md](CREDITS.md). If the `anti-slop-design` skill is
installed, load its modules for depth; this skill doesn't need it.

## Two tests

For every visual element, ask: does it show state, hierarchy or a next step
for _this_ product's users? If not, remove it. [G core] For every page,
cover the logo: could the page be anyone's? [S Gate 2]

## Protocol

1. **Find or write the project context.** Look for
   `docs/anti-slop-context.md` in the project. If it's missing, copy
   [references/project-context.template.md](references/project-context.template.md)
   there and fill it in with the user: framework type scale, body size
   (the floor), text color, palette, line length, container widths, and a
   one-sentence visual direction. Draft the values from the site itself
   (framework config, token files, rendered pages) and mark each one as
   inferred. The file records what the site should be, so where a current
   value breaks a rule (grey text, sizes set by hand), say so and propose a
   target instead of copying it. Ask the user for the visual direction
   rather than writing one. Every later decision reads from this file, so
   values stop being re-decided.
2. **Keep two files in the project.** `docs/anti-slop-checklist.md` holds
   the project's rules (start from [references/rules.md](references/rules.md),
   keep the source tags, date each house decision).
   `docs/design-cleanup-checklist.md` is the pass log: one section per pass,
   each change as a checked box, and an **Open items** section of unchecked
   boxes for anything deferred.
3. **Audit before editing.** Run the scripts from "Verify each pass" first,
   as a baseline, then go page by page against the rules for what they
   can't measure. Write every finding into the pass log as you go.
4. **Report the audit in chat, then stop.** Before changing anything, give
   the user a short report of where the problems cluster: the hotspots
   ranked, measured findings kept apart from judgment calls, a proposed
   order of passes, and the decisions only they can make. The format is in
   [references/process.md](references/process.md#audit-report). Then ask
   which pass to start with, and wait. If the user said up front not to
   wait, still post the report, then begin with the first pass.
5. **Fix in passes**, one theme per pass (type, color, layout, copy, charts,
   accessibility). When the user hands over a review list, treat each item
   as a checklist entry; if an item conflicts with an earlier rule, change
   the rule in the checklist rather than leaving the two in conflict.
6. **Verify each pass with scripts, not eyes alone, then close it.** Run
   [scripts/audit-css.js](scripts/audit-css.js) on the source, and
   [scripts/audit-text.js](scripts/audit-text.js) with `--sizes` and
   [scripts/axe.js](scripts/axe.js) on every page at the context file's
   widths. Do a keyboard pass and take screenshots of what changed. The
   commands and options are in
   [references/process.md](references/process.md#verification).

   The scripts measure sizes, colors and accessibility basics. Cards,
   badges, copy and direction still need your judgment.

   Close each pass in chat with the before-and-after counts from the
   scripts' summaries and the few choices you made on purpose, with
   reasons. A choice you can't justify was a default; go back.
7. **Run the project's own tests** before any pull request, even if the user
   said to skip them during the design passes. Layout changes break tests
   in ways a visual check misses (a narrower container changes what loads,
   a renamed heading breaks a selector).
8. **Before wrapping up**, list the open items from the pass log for the
   user, and any reminders they asked for at PR time.

## Rules in brief

A summary of the house rules. The full list, with sources, is in
[references/rules.md](references/rules.md).

- **Use the framework's type scale only.** No hand-set font sizes, letter
  spacing or line heights in component CSS.
- **Body size is the floor.** Nothing smaller, anywhere, chart labels
  included. Emphasis goes up a step; to make something recede, move or group
  it, don't shrink it.
- **No grey text** for "secondary" content. Order, spacing and headings do
  that job. Every pair meets 4.5:1.
- **Cap body copy at about 65ch**, set once on text elements (`p`, `li`,
  `dt`, `dd`, `figcaption`, `blockquote`), so charts and tables keep their
  width.
- **Rules and spacing, not cards.** No grids of identical bordered boxes, no
  alternating background bands, no centered badge-headline-two-buttons hero.
- **Color belongs to the data** where the product has data.
- **Copy names things.** No marketing verbs, no leaked internals. Buttons
  name the action.
- **Charts have their numbers in text**, never only in a tooltip.
- **Accessibility failures are defects**, fixed in the same passes as the
  rest: focus rings, keyboard order, one h1, keyboard-reachable scroll
  regions, no sideways scroll at 320px.

## Lessons from practice

Things that went wrong or took a second try on earlier cleanups are in
[references/process.md](references/process.md#lessons). Read them before a
first pass on a new project.
