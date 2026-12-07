# Expert heuristic review protocol

The expert perspective is adapted from the `/design:accessibility-review`
framework (POUR structure, Critical/Major/Minor severity, contrast, keyboard and
screen reader tables) and extended to WCAG 2.2 AA for live pages. Do it in the
browser, page by page. Pages to cover at minimum: home, sign-in, the main
signed-in page, one form, and any page where automated tools disagreed.

Record every finding as a row in `results/expert-findings.csv`:
`page, url, state, criterion, concept, severity, description, element, recommendation, affected_users, evidence`
- `concept`: use a key from `concept-map.json` so it merges with automated hits
  (e.g. `keyboard-trap`, `focus-visible`, `contrast`). Leave blank for a new kind of issue.
- `severity`: Critical / Major / Minor / Needs review (see `severity-mapping.md`).
  Your severity overrides the automated default for that issue.
- Also use this file to **confirm or dismiss** automated "Needs review" items:
  add a row with the same page + concept and a real severity, or write
  `Dismissed` in the description with severity `Minor` and note why in recommendation.

Every step below is read-only (see `production-safety.md`).

## 1. Orientation (2 minutes per page)

- Screenshot the page at desktop width. Note templates and shared components
  (header, nav, footer, cookie banner) so you check them once, not per page.
- Run `scripts/browser/page-checks.js`. It returns leads for title, lang,
  landmarks, heading outline, unlabeled inputs, media, infinite animations,
  zoom blocking and targets under 24x24 px.

## 2. Keyboard walk (2.1.1, 2.1.2, 2.4.1, 2.4.3, 2.4.7, 2.4.11)

1. Run PART 1 of `scripts/browser/focus-logger.js`.
2. Click the page background (not a link) or reload so focus starts at the top.
3. Press **Tab** using the browser tool's real key action until focus has passed
   through the whole page (or 60 presses). Take a screenshot every ~5 stops and
   at anything that looks wrong.
4. Check: first stop is a skip link that works (press Enter, then Tab: focus
   should land in main content); every visible control is reached; order follows
   the visual layout; focus is always visible; focus never hides behind a sticky
   header, footer or cookie banner.
5. Open each menu, dialog, accordion and tab set with Enter/Space; check arrow
   keys where the pattern expects them; press **Escape** in dialogs and menus:
   it should close them and return focus to the control that opened them.
   In a modal dialog, Tab should stay inside the dialog until it closes (that is
   correct containment, not a trap). A trap is when you **cannot** leave a
   non-modal component or close the modal.
6. Run PART 2 to get the focus log; use it for the keyboard table in the report
   (element, tab order, Enter/Space, Escape, arrow keys).

## 3. Names, roles, values (1.1.1, 1.3.1, 2.4.4, 2.4.6, 2.5.3, 4.1.2)

- Read the page's accessibility tree with the browser's page-reading tool.
  This approximates what a screen reader announces; it does not replace NVDA or
  VoiceOver testing (that stays on the human sign-off list).
- For each control: does the announced name match the visible label (2.5.3,
  important for voice control)? Is the role right (a clickable div announced as
  generic is a 4.1.2 failure)? Do toggles expose state (expanded/selected/checked)?
- Images: meaningful images have alt that conveys purpose; decorative ones are
  hidden. Icon-only buttons and links have names.
- Fill in the screen reader table: element, announced as, issue.

## 4. Color and contrast (1.4.1, 1.4.3, 1.4.11)

- axe and WAVE cover plain text on solid backgrounds. Check by eye what they
  can't: text over images, gradients, video; placeholder text; disabled-looking
  but active controls; focus rings, input borders and icons (3:1).
- For each spot check, sample foreground and background colors (computed styles
  via JavaScript, or from the screenshot) and compute the ratio. Fill in the
  contrast table: element, foreground, background, ratio, required, pass.
- Information conveyed only by color (required fields in red, error states,
  chart series, links in body text without underline) → `use-of-color`.

## 5. Zoom, reflow, text spacing (1.4.4, 1.4.10, 1.4.12, 1.3.4)

- Resize the browser window to 320 CSS px wide (or zoom to 400% at 1280 wide).
  Re-run `page-checks.js`: `reflow.horizontalScroll` true means 1.4.10 fails,
  unless the content is a data table, map or similar two-dimensional content.
  Screenshot overlaps, cut-off text, and controls that disappear.
- At desktop width, zoom to 200%: nothing should be cut off or overlap.
- Optionally inject text spacing (line-height 1.5, letter-spacing 0.12em,
  word-spacing 0.16em, paragraph spacing 2em) and look for clipped text.

## 6. Pointer and target size (2.5.7, 2.5.8)

- Review `targetSizeUnder24` from `page-checks.js`. Exceptions: the target has
  24 px of spacing around it, it's inline in a sentence, an equivalent larger
  control exists, or the size is essential. Record real failures as `target-size`.
- Anything that needs dragging (sliders, reorder lists, maps) needs a
  single-pointer alternative (2.5.7).

## 7. Forms and errors (1.3.5, 3.3.1, 3.3.2, 3.3.3, 3.3.7, 3.3.8, 4.1.3)

- Labels visible and programmatically associated; required fields indicated in
  text, not only color or an asterisk without explanation.
- Trigger validation without submitting real data (see `production-safety.md`):
  type an invalid value, Tab away, observe. Errors must be in text, next to the
  field, linked to it, and announced (check for role=alert / aria-live).
- Sign-in (3.3.8): password managers and paste must work; no puzzle CAPTCHA
  without an alternative. Ask the person rather than testing a CAPTCHA on production.
- Personal-data fields carry correct `autocomplete` tokens (1.3.5).

## 8. Time, motion, media (1.2.x, 1.4.2, 2.2.1, 2.2.2, 2.3.1)

- Ask the person the session timeout. Is there a warning with a way to extend?
- Carousels and animations that last more than 5 seconds need pause/stop.
- Audio autoplaying for more than 3 seconds needs a stop control.
- Videos: captions present? Transcript? Note quality checks for the human sign-off list.
- Flashing content: note anything that flashes rapidly for human review.

## 9. Consistency (3.2.3, 3.2.4, 3.2.6)

- Across the pages reviewed: navigation in the same order, same components
  named the same way, help/contact link in the same place.

## 10. Wrap-up per page

- Confirm or dismiss every "Needs review" item for the page from the automated
  tools (check the latest `report/issue-log.csv` after a merge).
- Note anything only a human with assistive technology can settle in the
  report's sign-off checklist.
