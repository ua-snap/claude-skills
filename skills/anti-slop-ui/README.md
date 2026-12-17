# anti-slop-ui

A Claude Code skill for reviewing and fixing a web front end so it stops
looking like generic AI-generated design. Its rules are for the interface;
for a repository's own docs, only the copy rules apply. MIT-licensed, like
the rest of this repository.

This page is for people. Claude reads [SKILL.md](SKILL.md), which is the
skill itself; nothing links here, so Claude doesn't load this file.

## How to use it

1. **Install it once** by linking it into your personal skills folder
   (other options are in the [repository README](../../README.md)):

   ```bash
   ln -s ~/repos/claude-skills/skills/anti-slop-ui ~/.claude/skills/anti-slop-ui
   ```

2. **Get the site running.** Start its dev server. The page audits need
   Node 20 or later and, in the project, Playwright and axe-core:

   ```bash
   npm i -D playwright axe-core && npx playwright install chromium
   ```

3. **Have Claude draft the project context from the current design.** In
   Claude Code, in the project, ask something like:

   > Use the anti-slop-ui skill to draft docs/anti-slop-context.md from
   > this site's current design. Read the CSS framework config, token files
   > and a few rendered pages, and mark every value you inferred.

   Claude copies the [template](references/project-context.template.md)
   and fills in the framework and type scale, body size, palette, token
   files, page widths, dev server command and pages to audit.

4. **Review the draft before anything else.** It starts from how the site
   looks now, and that may be the problem: grey text or a small body size
   in the draft describes the site as it is. Change any value you want to
   be different, and write the visual direction yourself, in one sentence
   about something you can see. Claude takes every later value from this
   file.

5. **Ask for the audit**, for example "Run the anti-slop audit." Claude
   runs the scripts, reviews each page, and reports the hotspots in chat.
   It changes nothing yet.

6. **Pick a pass.** Claude fixes one theme at a time and closes each pass
   with before-and-after counts and the choices it made. Send corrections
   or your own numbered review notes; they become checklist entries.

7. **Wrap up.** Before a pull request, Claude runs the project's tests and
   lists the open items. It commits and pushes only when you ask.

## Files it keeps in your project

- `docs/anti-slop-context.md`: the project's values, decided once.
- `docs/anti-slop-checklist.md`: the rules, adapted to the project.
- `docs/design-cleanup-checklist.md`: a log of each pass, with an Open
  items list for anything deferred.

Claude asks before adding the last two. Without them, the findings and
open items go in the audit report and the pull request description, and
the rules are used as they stand in the skill.

The audit report ranks hotspots by severity and count, and keeps measured
findings apart from judgment calls.

## What's in the folder

| File | Purpose |
|---|---|
| [SKILL.md](SKILL.md) | When the skill applies, the method, the key rules |
| [references/rules.md](references/rules.md) | The full checklist, every item tagged with its source |
| [references/project-context.template.md](references/project-context.template.md) | Template for the project's `docs/anti-slop-context.md` |
| [references/process.md](references/process.md) | Working with the user, verification, lessons learned |
| [scripts/audit-css.js](scripts/audit-css.js) | Scans the source for type sizes and hex colors set by hand outside the token files, and for borders, shadows, rounded corners and fills nobody marked as asked for |
| [scripts/audit-text.js](scripts/audit-text.js) | Checks rendered pages for sideways scroll, overlong lines, text under the body size or off the type scale |
| [scripts/axe.js](scripts/axe.js) | Runs axe-core (WCAG A and AA) and reports violations by impact |
| [CREDITS.md](CREDITS.md) | Outside sources, their licenses, and how they're used |

## Where the rules come from

Each rule in [references/rules.md](references/rules.md) carries a tag
naming its source: "LLM UI Smells & How to Avoid Them", a gist by birep;
the `anti-slop-design` Claude Code skill by Feranmi; the
`antislop-copywriting` skill by Miqdad Badjuber; or a house rule of our
own. The legend is at the top of rules.md.

Most rules cite at least one outside source, and none of their text is
copied. The gist has no license, so only its ideas are restated, in new
words. The two skills are MIT-licensed and are cited by name. Projects that
adopt the checklist keep the tags, so each rule keeps its credit. Authors,
links, licenses and pinned versions are in [CREDITS.md](CREDITS.md).

If either skill is installed alongside this one, Claude uses
`anti-slop-design` for more depth on design and `antislop-copywriting` for
the copy pass.

## What the scripts check, and what they don't

The rules are instructions to Claude. The scripts back up the ones that can
be measured:

| Rule | Checked by |
|---|---|
| Type sizes, letter spacing, line height only from the framework | `audit-css.js` in the source, `audit-text.js --sizes` on the page |
| No hex colors outside the palette's token files | `audit-css.js` |
| No borders, shadows, rounded corners or fills the user didn't ask for | `audit-css.js` |
| Nothing under the body size, line length cap, no sideways scroll | `audit-text.js` |
| Contrast, focus, landmarks and other WCAG A and AA basics | `axe.js` |

Everything else (cards, badges, copy, visual direction, whether a custom
rule has a reason) is a judgment call that Claude, or you, makes against
the checklist.

## Running the scripts yourself

The commands, what each script needs, and its options are in
[references/process.md](references/process.md#verification). The source
scan needs nothing installed; the page audits need the project's dev
server, Playwright and Node 20 or later. The values for `--tokens`,
`--sizes` and `--ignore` come from the project's
`docs/anti-slop-context.md`.

All three end with a summary ranking what they found (files, pages, axe
rules), which the audit report is built from, and exit 1 when they find a
problem, so they can gate a script or CI step.

## Installing

See the [repository README](../../README.md).
