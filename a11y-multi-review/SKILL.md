---
name: a11y-multi-review
description: Multi-perspective WCAG 2.2 AA accessibility audit of live or production websites, including pages behind a login. Combines pa11y-ci (HTML_CodeSniffer + axe), WAVE, in-browser axe-core, an expert heuristic review and an impact lens into one deduplicated issue log and audit report. Use for "accessibility audit", "a11y review of our site", "run WAVE/pa11y/axe", or "is our site WCAG compliant".
---

# Multi-perspective accessibility review

Audit a website from five perspectives, merge the results into one deduplicated
issue log, and write an audit report that a team can act on. Built for live
production sites, including authenticated areas.

| # | Perspective | Engine / method | Runs where | Public pages | Logged-in pages |
|---|-------------|-----------------|------------|--------------|-----------------|
| 1 | pa11y-ci | HTML_CodeSniffer + axe runners, headless Chrome | Person's machine (Node) | yes | yes, via a saved browser profile |
| 2 | WAVE | WAVE API (if key) or WAVE online report; WAVE extension for logged-in | API / browser | yes | extension only |
| 3 | axe-core in browser | `scripts/browser/axe-run.js` injected into the live tab | Browser tool | yes | yes |
| 4 | Expert heuristic review | `references/expert-review-protocol.md` | Browser tool | yes | yes |
| 5 | Impact lens + human sign-off | Re-sort by affected users; manual checklist | Report | — | — |

Automated engines catch only part of what fails real users. Perspectives 4 and 5
exist because of that, so never skip them or present an automated pass as "compliant".

## Ground rules (read first)

Read `references/production-safety.md` before touching a production site. In short:

- **Never type, store or ask for a password.** A person signs in themselves, in a
  browser window, and the session lives only in a local profile folder that is
  deleted after the audit.
- **Read-only.** No final form submits, purchases, deletes, sign-outs, settings
  changes or messages sent. Validation checks stop before the final submit.
- **Polite.** One page at a time, no crawling beyond the agreed page list.
- **No personal data in deliverables.** Redact account details in screenshots
  and snippets (the merge script redacts snippets automatically; screenshots are on you).

If the person asks to break one of these rules, stop and confirm explicitly first.

## Phase 0 — Intake

1. Collect, asking only for what's missing:
   - Site name, base URL, and the page list. Default page set: one page per
     template plus key flows (home, a listing, a detail page, search results,
     a form, sign-in, the main signed-in dashboard).
   - Which pages need sign-in, the login URL, and who will sign in
     (a dedicated test account is strongly preferred over a real customer account).
   - Standard: WCAG 2.2 AA unless told otherwise.
   - Viewports: desktop 1280 wide and mobile 375 wide by default.
   - UI states to test beyond page load (open menus, dialogs, tabs, form errors).
2. Write `targets.json` from `templates/targets.example.json`. Every page needs
   `name`, `url` and `auth`. States are `actions` that only open UI (see the template).
3. Create a run folder, e.g. `a11y-runs/<site>-<YYYY-MM-DD>/`, with `results/`
   and `report/` subfolders. Copy `scripts/` and `references/` into it, and copy
   the header-only CSVs from `templates/` into `results/` when you need them
   (filled-in examples are in `templates/examples/`). Everything below happens there.
   - pa11y-ci must run on a machine that can reach the site (usually the person's
     computer, via a local shell or a shell on their linked computer). A cloud
     sandbox normally cannot reach outside websites. If no such shell is
     available, hand the person the exact commands from `README.md` and ask
     them to attach `results/pa11y-results.json` when it finishes.
4. Create a task list with one item per phase so the person can follow along.

## Phase 1 — pa11y-ci

From the run folder's `scripts/` (Node 22.13+ required):

```bash
npm install                                    # once; downloads a matching Chrome
npm run login -- --targets ../targets.json     # only if any page has "auth": true
npm run scan  -- --targets ../targets.json --out ../results
```

- `login` opens a visible Chrome on the login URL. **The person signs in**
  (MFA included), returns to the terminal and presses Enter. The script keeps
  the session in `.a11y-profile/` (session cookies extended to 8 hours by
  default) and never sees the password.
- `scan` refuses any URL or action that looks destructive (logout, delete,
  checkout, and similar; see `run-pa11y.js`), runs sequentially, and writes
  `results/pa11y-results.json`.
- If logged-in pages come back as errors such as "wait for path to not be /login",
  the session expired: run `login` again, then `scan`.
- pa11y's HTML_CodeSniffer runner covers WCAG 2.1 and its axe runner uses
  2.0/2.1 tags. WCAG 2.2-only criteria (for example 2.5.8 target size and
  2.4.11 focus not obscured) come from perspectives 3 and 4.

## Phase 2 — WAVE

- **Public pages, API key available** (`WAVE_API_KEY` set; reporttype 4 costs
  3 credits per page): `python3 wave_api.py --targets ../targets.json --out ../results`.
  Add `--fetch-docs` once to cache WAVE's own item-to-WCAG mapping.
- **Public pages, no key:** open `https://wave.webaim.org/report#/<url>` in the
  browser, read the Summary counts and the Details panel, and record one row per
  WAVE item in `results/wave-manual.csv` (header in `templates/wave-manual.csv`).
- **Logged-in pages:** the WAVE API and online report cannot see them. Use the
  WAVE extension in the person's own signed-in browser: ask the person to
  activate it on each page (toolbar icon), then read the sidebar from a
  screenshot or the page text and record rows in `wave-manual.csv`. If the
  extension isn't available, note "WAVE not run on authenticated pages" in the
  report; do not invent counts.
- Record the WAVE AIM score when shown.

## Phase 3 — axe-core in the live browser

Purpose: catch WCAG 2.2 rules and issues that only exist in a specific UI state
(open menu, dialog, error messages), on the page the person actually sees.

1. Open the page in the browser (for logged-in pages, the person's signed-in browser).
2. Put the page into the state to test (open the menu, etc.) without submitting anything.
3. Run `scripts/browser/axe-run.js` with the browser's JavaScript tool. Edit the
   `PAGE` and `STATE` constants at the top first.
4. Save the returned JSON to `results/axe-<page-slug>-<state-slug>.json`.
5. If the page's Content Security Policy blocks loading axe (the script returns
   `{"blocked": true}`), add the state as `actions` on that page in
   `targets.json` and re-run Phase 1 for that page instead.

## Phase 4 — Expert heuristic review

Follow `references/expert-review-protocol.md` for each page (at minimum: sign-in,
the main signed-in page, one form and the home page). It covers keyboard walk
with `scripts/browser/focus-logger.js`, accessibility tree and naming, contrast
spot checks on text over images or gradients, 200% zoom and 320px reflow, target
size with `scripts/browser/page-checks.js`, form error handling up to (never
past) the final submit, motion and timeouts.

Record each finding as a row in `results/expert-findings.csv` (header in
`templates/expert-findings.csv`). Use a `concept` from
`references/concept-map.json` when one fits, so it merges with matching
automated findings. Capture screenshot evidence where helpful, redacted.

## Phase 5 — Merge

```bash
python3 merge_findings.py --in ../results --out ../report --targets ../targets.json
```

Outputs in `report/`:
- `issue-log.csv` / `.json`: one row per issue (page × concept) with WCAG
  criteria, POUR principle, severity, affected users, sources that flagged it,
  element count, example selectors, recommendation and status.
- `issue-elements.csv`: every element-level hit behind each issue (redacted snippets).
- `summary.json` / `summary.md`: counts by severity, perspective and page,
  issues found by 2+ engines, site-wide (template-level) issues, run errors.

Severity rules live in `references/severity-mapping.md`. Expert severity
overrides automated severity. Items that only appear as WAVE alerts, axe
"incomplete" or HTML_CodeSniffer warnings are "Needs review" until the expert
confirms or dismisses them; update `expert-findings.csv` and re-run the merge.

## Phase 6 — Deliverables

1. **Audit report**: follow `references/report-template.md`. Make it as a
   shareable document (a Docs artifact where available; otherwise .docx or Markdown).
2. **Issue log**: load `report/issue-log.csv` into a spreadsheet (a Sheets
   artifact where available; otherwise .xlsx or the CSV), with the status column
   left for the team to fill in.
3. Include the **impact lens** and the **human sign-off checklist**
   (`references/manual-checklist.md`) in the report; these are items no tool or
   agent can sign off.
4. If a project tracker is connected and the person asks, create one ticket per
   Critical/Major issue with the WCAG criterion, pages and example selectors.

## Phase 7 — Verify before handing over

- Counts in the report match `summary.json`.
- Re-open three findings in the browser (one per severity) and confirm they reproduce.
- Search the report and issue log for emails, names, account numbers and
  addresses from the test account; redact any that slipped through.
- Remind the person to delete the session profile:
  `npm run login -- --targets ../targets.json --clear`.

## Files

- `README.md`: setup and quick start for a human operator.
- `references/production-safety.md`: rules for live sites and logins.
- `references/expert-review-protocol.md`: step-by-step expert review in the browser.
- `references/wcag22-aa-checklist.md`: WCAG 2.2 AA criteria with how each is tested here.
- `references/severity-mapping.md`: how severity is assigned and merged.
- `references/concept-map.json`: canonical issue concepts and tool rule mappings (used by the merge).
- `references/axe-rule-map.json`: axe-core 4.14 rule-to-WCAG mapping (generated from axe-core).
- `references/manual-checklist.md`: human-only sign-off items.
- `references/report-template.md`: the audit report structure.
- `scripts/`: `run-pa11y.js`, `login-profile.js`, `pa11y-reporter-raw.js`,
  `wave_api.py`, `merge_findings.py`, `package.json`, and `browser/` snippets.
- `templates/`: `targets.example.json`, `expert-findings.csv`, `wave-manual.csv`.
