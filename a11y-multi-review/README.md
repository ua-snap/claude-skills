# a11y-multi-review

A reusable Claude skill and toolkit for multi-perspective accessibility audits
of live websites, including pages behind a login. It gives you one
deduplicated issue log and a report, built from five perspectives:

1. **pa11y-ci**: HTML_CodeSniffer and axe runners in headless Chrome
2. **WAVE**: API, online report, or browser extension (for signed-in pages)
3. **axe-core in the live browser**: WCAG 2.2 rules and UI states such as open menus and dialogs
4. **Expert heuristic review**: keyboard, screen-reader naming, contrast, zoom/reflow, target size and forms
5. **Impact lens + human sign-off**: issues grouped by affected users, plus a checklist only people can complete

`SKILL.md` is the workflow Claude follows. This README is for the person running it.

## Requirements

- Node.js **22.13+** (needed for pa11y-ci 5) and Python **3.9+**
- A machine that can reach the target site. This is usually your laptop. A cloud
  sandbox normally can't reach outside websites.
- For signed-in pages: a **dedicated test account** and someone who can sign in with it
- Optional: a WAVE API key in the `WAVE_API_KEY` environment variable (public pages only)
- Optional: the WAVE browser extension, needed to cover signed-in pages with WAVE

## Using it as a Claude skill

Add the `a11y-multi-review` folder (or this zip) as a skill, if your
organization allows uploading skills. Then ask something like
"run an accessibility review of example.com" and Claude follows `SKILL.md`. It
will ask for the page list and set up `targets.json`. It pauses for a person
to sign in, and it never asks for or types passwords.

## Running the automated part by hand

```bash
# 1. Make a run folder and copy the toolkit into it
mkdir -p a11y-runs/example-2026-12-07 && cd a11y-runs/example-2026-12-07
cp -r /path/to/a11y-multi-review/{scripts,references} .
cp /path/to/a11y-multi-review/templates/targets.example.json targets.json
#    then edit targets.json: site, pages, which pages need auth, login URL

# 2. Install (downloads a matching Chrome for Puppeteer)
cd scripts && npm install

# 3. Check the config without scanning (also runs the production safety checks)
node run-pa11y.js --targets ../targets.json --out ../results --dry-run

# 4. Sign in, only if any page has "auth": true
npm run login -- --targets ../targets.json
#    A Chrome window opens on the login page: sign in yourself (MFA is fine),
#    then come back to the terminal and press Enter.

# 5. Scan
npm run scan -- --targets ../targets.json --out ../results

# 6. Optional: WAVE API for public pages
export WAVE_API_KEY=...            # never commit it
python3 wave_api.py --fetch-docs --out ../results
python3 wave_api.py --targets ../targets.json --out ../results

# 7. Merge everything you have so far
python3 merge_findings.py --in ../results --out ../report --targets ../targets.json

# 8. When you are done, delete the session profile
npm run login -- --targets ../targets.json --clear
```

Steps 3 and 4 of the skill (in-browser axe and the expert review) happen in a
browser with Claude, or by hand. To record results manually:

- WAVE online report or extension → `results/wave-manual.csv` (one row per WAVE item)
- Expert findings → `results/expert-findings.csv`
- In-browser axe → paste `scripts/browser/axe-run.js` into DevTools Console
  (edit `PAGE` and `STATE` first), and save the output as `results/axe-<page>-<state>.json`

Header-only CSV templates are in `templates/`. Filled-in examples are in `templates/examples/`.

## What you get

`report/`:
- `issue-log.csv`: one row per issue (concept × page) with severity, WCAG
  criteria, POUR principle, affected users, which tools found it, element
  count, example selectors and a recommendation. Opens directly in Sheets or Excel.
- `issue-elements.csv`: every element-level hit, with redacted snippets
- `summary.md` / `summary.json`: counts, a page × perspective coverage matrix,
  site-wide issues, issues confirmed by 2+ engines, and run errors

Claude turns these into the audit report (`references/report-template.md`)
and a shared issue-log spreadsheet.

## Safety on production

Full rules are in `references/production-safety.md`. The scripts enforce part of them:

- `run-pa11y.js` refuses URLs and clicks that look destructive (logout, delete,
  cancel, checkout, submit, payment and similar). State actions may only click to
  open UI, wait, or check/uncheck; typing into fields isn't allowed.
- Scans run one at a time (`concurrency: 1`).
- The login helper never sees the password. Session cookies live in
  `.a11y-profile/` next to `targets.json`. Keep that folder out of git and
  shared drives, and delete it after the audit (`--clear`).
- The merge redacts emails, long numbers, `value=` attributes and token-like
  URL parameters in snippets. Screenshots still need manual redaction.

Suggested `.gitignore` for a run folder:
```
.a11y-profile/
scripts/node_modules/
results/
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| Signed-in pages fail with `wait for path to not be /login` | The session expired or sign-in didn't stick. Run `npm run login` again, then re-scan. |
| `Refusing to run on production...` | A URL or action matched the deny pattern. Remove it, or add the exact string to `safety.allowList` if it's a harmless content page. |
| Timeouts on slow pages | Raise `timeoutMs` and `waitMs` in `targets.json`. |
| Site blocks headless Chrome (403, CAPTCHA) | Ask the site owner to allow-list your IP or user agent; set `userAgent` in `targets.json` if they give you one. Don't try to bypass bot protection. |
| `axe-run.js` returns `blocked: true` | The site's CSP blocks external scripts. Add the UI state as `actions` on that page in `targets.json` and scan it with pa11y. |
| Cookie banner covers content | Set `hideElements` to its CSS selector in `targets.json` (the banner itself should still get one expert pass). |
| Chrome not found / want to use installed Chrome | `export CHROME_PATH=/path/to/chrome` |

## Customizing

- **Severity policy:** `references/concept-map.json` (`severity` per concept),
  and keep `references/severity-mapping.md` in step with it.
- **New tool rules:** map them to a concept in `concept-map.json` (`axe`, `wave`, `htmlcs` sections).
- **axe version:** `references/axe-rule-map.json` was generated from axe-core
  4.14.1. If you change versions in `axe-run.js`, regenerate it (see the
  comment at the end of this README).

<!-- Regenerate axe-rule-map.json:
node -e 'const axe=require("axe-core");const o={};for(const r of axe.getRules()){const sc=r.tags.filter(t=>/^wcag\d{3,4}$/.test(t)).map(t=>{const d=t.slice(4);return d.length===3?`${d[0]}.${d[1]}.${d[2]}`:`${d[0]}.${d[1]}.${d.slice(2)}`});const lvl=r.tags.find(t=>/^wcag2(1|2)?a{1,3}$/.test(t))||(r.tags.includes("best-practice")?"best-practice":"");o[r.ruleId]={wcag:sc,level:lvl,help:r.help}}require("fs").writeFileSync("axe-rule-map.json",JSON.stringify({axeVersion:axe.version,rules:o},null,1))'
-->
