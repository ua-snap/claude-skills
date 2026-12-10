# anti-slop-ui

A Claude Code skill for reviewing and fixing a web front end so it stops
looking like generic AI-generated design. Version and license are in the
[SKILL.md](SKILL.md) frontmatter.

This page is for people. Claude reads [SKILL.md](SKILL.md), which is the
skill itself; nothing links here, so Claude doesn't load this file.

## What it does

When you ask Claude to audit a site's design, clean up AI slop, or work
through a list of design notes, it:

1. **Settles the project's values once** in `docs/anti-slop-context.md`
   (type scale, body size, palette, line length, page widths, one sentence
   of visual direction), so they stop being re-decided.
2. **Keeps two files in your project:** `docs/anti-slop-checklist.md`, the
   rules adapted to the project, and `docs/design-cleanup-checklist.md`, a
   log of each pass with an Open items list.
3. **Audits every page**, starting with the scripts as a baseline.
4. **Reports the audit in chat and waits for you**: the hotspots ranked by
   severity and count, measured findings apart from judgment calls, a
   proposed order of passes, and the decisions only you can make.
5. **Fixes in passes**, one theme at a time (type, color, layout, copy,
   charts, accessibility), closing each with before-and-after counts.
6. **Checks the work with scripts**, a keyboard pass, screenshots, and the
   project's own tests before any pull request.
7. **Ends by listing open items** and the choices it made, with reasons.

## What's in the folder

| File | Purpose |
|---|---|
| [SKILL.md](SKILL.md) | When the skill applies, the method, the key rules |
| [references/rules.md](references/rules.md) | The full checklist, every item tagged with its source |
| [references/project-context.template.md](references/project-context.template.md) | Template for the project's `docs/anti-slop-context.md` |
| [references/process.md](references/process.md) | Working with the user, verification, lessons learned |
| [references/example-arctic-eds.md](references/example-arctic-eds.md) | The real cleanup this skill came from |
| [scripts/audit-css.js](scripts/audit-css.js) | Scans the source for type sizes and hex colors set by hand outside the token files |
| [scripts/audit-text.js](scripts/audit-text.js) | Checks rendered pages for sideways scroll, overlong lines, text under the body size or off the type scale |
| [scripts/axe.js](scripts/axe.js) | Runs axe-core (WCAG A and AA) and reports violations by impact |
| [CREDITS.md](CREDITS.md) | Outside sources, their licenses, and how they're used |

## Where the rules come from

Each rule in [references/rules.md](references/rules.md) carries a tag:

- **[G §n]** and **[G core]**: smell n, or the motivated-move test, in
  "LLM UI Smells & How to Avoid Them", a gist by birep.
- **[S nn]** and **[S Gate n]**: a reference module or pre-emit gate of the
  `anti-slop-design` Claude Code skill by Feranmi.
- **[H]**: a house rule, learned in the Arctic-EDS cleanup.

Most rules cite at least one outside source. No text is copied from either:
the gist has no license, so only its ideas are restated in new words; the
skill is MIT-licensed, but is cited rather than copied. Projects that adopt
the checklist keep the tags, so the credit travels with it. Authors, links,
licenses and pinned versions are in [CREDITS.md](CREDITS.md).

If Feranmi's skill is installed too, Claude can load its modules for more
depth. This skill doesn't need it.

## What the scripts check, and what they don't

The rules are instructions to Claude. The scripts back up the ones that can
be measured:

| Rule | Checked by |
|---|---|
| Type sizes, letter spacing, line height only from the framework | `audit-css.js` in the source, `audit-text.js --sizes` on the page |
| No hex colors outside the palette's token files | `audit-css.js` |
| Nothing under the body size, line length cap, no sideways scroll | `audit-text.js` |
| Contrast, focus, landmarks and other WCAG A and AA basics | `axe.js` |

Everything else (cards, badges, copy, visual direction) is a judgment call
that Claude, or you, makes against the checklist.

## Running the scripts yourself

From the project being audited. The source scan needs nothing installed:

```bash
node <skill>/scripts/audit-css.js src --tokens=src/styles/tokens.scss --allow-vars
```

The page audits need the dev server running, Playwright in the project's
`node_modules` and Node 20 or later (`axe.js` also needs
`npm i -D axe-core`):

```bash
NODE_PATH=$PWD/node_modules node <skill>/scripts/audit-text.js http://localhost:3000 / /about --sizes=20,24,32,40,48
NODE_PATH=$PWD/node_modules node <skill>/scripts/axe.js http://localhost:3000 / /about
```

All three end with a summary ranking what they found (files, pages, axe
rules), which is what the audit report is built from, and exit 1 when they
find a problem, so they can gate a script or CI step. Their options are listed at the top of each script; the values for
`--tokens`, `--sizes` and `--ignore` come from the project's
`docs/anti-slop-context.md`.

## Versions

Versions follow semantic versioning. Releases are tagged
`anti-slop-ui/vX.Y.Z`; see the [repository README](../../README.md) for
installing or pinning one.
