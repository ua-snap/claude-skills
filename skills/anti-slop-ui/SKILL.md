---
name: anti-slop-ui
description: Review and fix a web front end so it stops reading as generic AI-generated design ("AI slop"), using a house checklist, a per-project context file, open items tracked across passes, an audit report in chat before any fix, and scripted audits (type sizes, hex colors and decoration such as borders, shadows and fills set by hand in the source; overflow, line length, text size and type scale on rendered pages; axe-core). Use when asked to audit or clean up a site's design, remove AI slop, apply the anti-slop checklist, run a design review pass, or work through a list of design review notes on an existing site.
license: MIT
---

# Anti-slop UI review

A working method for taking an existing site from "looks generated" to "not
as much". It is a checklist plus a way of working: decide the project's
values once, audit against the rules, fix, verify with scripts, and keep a
log of what was done and what is still open.

It draws on three outside sources: the "LLM UI Smells" gist by birep, the
`anti-slop-design` skill by Feranmi, and the `antislop-copywriting` skill by
Miqdad Badjuber. Each rule in [references/rules.md](references/rules.md)
carries a tag for its source; the legend is at the top of that file, and
the sources and their licenses are in [CREDITS.md](CREDITS.md). This skill
needs neither of the other two. If `anti-slop-design` is installed, load
its modules for more depth on design; if `antislop-copywriting` is
installed, use it for the copy pass.

The rules are written for the interface. For a repository's own docs, such
as its README, apply only the copy rules, or use `antislop-copywriting` if
it's installed.

## Three tests

For every visual element, ask: does it show state, hierarchy or a next step
for _this_ product's users? If not, remove it. [G core] For every page,
cover the logo: could the page be anyone's? [S Gate 2] For every CSS rule
the project writes, ask: what does it do that the framework doesn't, and
who asked for it? If there's no answer to both, delete it. [H]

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
   target instead of copying it. Ask the user for the visual direction;
   don't write one yourself. Later steps take their values from this file,
   so nothing is decided twice.
2. **Ask where the findings should live.** By default, keep two files in
   the project. `docs/anti-slop-checklist.md` is the project's copy of the
   rules (start from [references/rules.md](references/rules.md), keep the
   source tags, date each house decision). `docs/design-cleanup-checklist.md`
   is the pass log: one section per pass, each change as a checked box, and
   an Open items section for anything deferred. If the project doesn't want
   more docs files, skip both: use rules.md as it stands, and keep the
   findings and open items in the audit report and the pull request
   description.
3. **Audit before editing.** Run the scripts from "Verify each pass" first,
   as a baseline, then go page by page against the rules for what they
   can't measure. Record every finding as you go, in the pass log if the
   project has one.
4. **Report the audit in chat, then stop.** Before changing anything, give
   the user a short report of where the problems cluster: the hotspots
   ranked, measured findings kept apart from judgment calls, a proposed
   order of passes, and the decisions only they can make. The format is in
   [references/process.md](references/process.md#audit-report). Then ask
   which pass to start with, and wait. If the user said up front not to
   wait, still post the report, then begin with the first pass.
5. **Fix in passes**, one theme per pass (type, color, layout and custom
   CSS, copy, charts, accessibility). When the user hands over a review
   list, treat each item as a checklist entry. If an item conflicts with
   an earlier rule, change the rule so the two agree, in the project's
   checklist if it has one, and say so in the pass's closing note.
6. **Verify each pass, then close it.** Run
   [scripts/audit-css.js](scripts/audit-css.js) on the source, and
   [scripts/audit-text.js](scripts/audit-text.js) with `--sizes` and
   [scripts/axe.js](scripts/axe.js) on every page at the context file's
   widths. Do a keyboard pass and take screenshots of what changed. The
   commands and options are in
   [references/process.md](references/process.md#verification).

   The scripts measure sizes, colors, decoration and accessibility basics.
   Cards, badges, copy and direction still need your judgment.

   Close each pass in chat with the before-and-after counts from the
   scripts' summaries and the few choices you made on purpose, with
   reasons. If you can't give a reason for a choice, it was a default:
   revisit it.
7. **Run the project's own tests** before any pull request, even if the user
   said to skip them during the design passes. Layout changes can break
   tests that a visual check would miss: a narrower container changes what
   loads, and a renamed heading breaks a selector.
8. **Before wrapping up**, list the open items for the user, and any
   reminders they asked for at PR time.

## Rules in brief

A summary of the house rules. The full list, with sources, is in
[references/rules.md](references/rules.md).

- Take type sizes and weights from the framework's scale. Component CSS
  sets no font size, letter spacing or line height.
- Make the body size the smallest text anywhere, chart labels included. To
  emphasize text, go up a step; to make it recede, move or group it.
- Show what's secondary with order, spacing and headings, and keep that
  text in the text color. Every text and background pair needs a contrast
  of at least 4.5:1.
- Cap body copy at about 65ch, set once on text elements (`p`, `li`, `dt`,
  `dd`, `figcaption`, `blockquote`), so charts and tables keep their full
  width.
- Separate sections with spacing and headings. Avoid grids of identical
  bordered boxes, alternating background bands, and a centered hero of
  badge, headline and two buttons.
- Write as little CSS as you can, and none without a reason. Use the
  framework's components and its spacing and grid helpers first, and leave
  the framework itself alone unless the user asks: no edits to its
  components, variables or config to suit one element. Each custom rule
  says in a comment what the framework can't do.
- Add no decoration the user didn't ask for: borders, hairline rules,
  dividers, frames, shadows, rounded corners or background fills. Each one
  the user does ask for is listed in the context file and marked
  `anti-slop: allow` in the source, with the reason.
- Delete dead CSS: empty style blocks, unused variables, rules that never
  match and rules that repeat the framework's reset. Before merging
  repeated rules into one class, ask whether they should exist at all.
- Load only the font files the pages render: one family, wordmark
  included, in the weights in use, served from the site.
- Where the product shows data, use color for the data.
- Write copy that names things: no marketing verbs, no mention of the
  stack, and buttons that say what they do.
- Put each chart's numbers in text, in addition to any tooltip.
- Treat accessibility failures as defects and fix them in the same passes:
  focus rings, keyboard order, one h1, keyboard-reachable scroll regions,
  and no sideways scroll at 320px.

## Lessons from practice

Things that went wrong or took a second try on earlier cleanups are in
[references/process.md](references/process.md#lessons). Read them before a
first pass on a new project.
