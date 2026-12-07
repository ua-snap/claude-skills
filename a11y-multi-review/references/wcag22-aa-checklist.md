# WCAG 2.2 Level A + AA checklist and coverage

Expanded from the `/design:accessibility-review` quick reference (which targets
WCAG 2.1) to all 55 WCAG 2.2 A/AA success criteria. 4.1.1 Parsing is obsolete in
2.2 and not tested. Note: 2.5.5 (44x44 targets) is **AAA**; the AA target-size
criterion is **2.5.8 (24x24)**.

Coverage key: **W** WAVE, **H** HTML_CodeSniffer via pa11y (WCAG 2.1 rules),
**A** axe-core (pa11y runner = 2.0/2.1 tags; in-browser script adds 2.2 tags),
**E** expert review in the browser, **M** human sign-off with assistive technology.
Uppercase = main source, lowercase = partial.

## Perceivable

| SC | Level | Name | What to check | Coverage |
|---|---|---|---|---|
| 1.1.1 | A | Non-text Content | Informative images, icons, image buttons have text alternatives; decorative hidden | W H A, e, m (quality) |
| 1.2.1 | A | Audio-only and Video-only (Prerecorded) | Transcript or alternative | E M |
| 1.2.2 | A | Captions (Prerecorded) | Synchronized captions | a, E M |
| 1.2.3 | A | Audio Description or Media Alternative | Description or full text alternative | M |
| 1.2.4 | AA | Captions (Live) | Live captions | M |
| 1.2.5 | AA | Audio Description (Prerecorded) | Audio description | M |
| 1.3.1 | A | Info and Relationships | Headings, lists, tables, labels, landmarks in markup | W H A E |
| 1.3.2 | A | Meaningful Sequence | Reading order matches meaning | E, m |
| 1.3.3 | A | Sensory Characteristics | Instructions don't rely only on shape/position/sound | E |
| 1.3.4 | AA | Orientation | Works in portrait and landscape | M |
| 1.3.5 | AA | Identify Input Purpose | Correct `autocomplete` on personal-data fields | A, E |
| 1.4.1 | A | Use of Color | Color not the only cue (links in text, errors, charts) | a, E |
| 1.4.2 | A | Audio Control | Autoplay audio > 3 s can be stopped | a, E |
| 1.4.3 | AA | Contrast (Minimum) | 4.5:1 text, 3:1 large text | W H A, E (images/gradients) |
| 1.4.4 | AA | Resize Text | 200% zoom without loss; zoom not blocked | a, E |
| 1.4.5 | AA | Images of Text | Real text instead of text in images | E |
| 1.4.10 | AA | Reflow | No horizontal scroll at 320 CSS px | E |
| 1.4.11 | AA | Non-text Contrast | 3:1 for UI components, focus, graphics | E |
| 1.4.12 | AA | Text Spacing | No loss with increased spacing | E |
| 1.4.13 | AA | Content on Hover or Focus | Tooltips dismissible, hoverable, persistent | E |

## Operable

| SC | Level | Name | What to check | Coverage |
|---|---|---|---|---|
| 2.1.1 | A | Keyboard | Everything works by keyboard | a, E |
| 2.1.2 | A | No Keyboard Trap | Focus can always leave | E |
| 2.1.4 | A | Character Key Shortcuts | Single-key shortcuts can be turned off/remapped | E |
| 2.2.1 | A | Timing Adjustable | Timeouts warned and extendable | a, E M |
| 2.2.2 | A | Pause, Stop, Hide | Moving/auto-updating content controllable | a, E |
| 2.3.1 | A | Three Flashes or Below Threshold | No rapid flashing | M |
| 2.4.1 | A | Bypass Blocks | Skip link or landmarks | W H A, E |
| 2.4.2 | A | Page Titled | Descriptive, unique titles | W H A |
| 2.4.3 | A | Focus Order | Logical focus order; dialogs manage focus | a, E |
| 2.4.4 | A | Link Purpose (In Context) | Links have meaningful names | W H A, E M |
| 2.4.5 | AA | Multiple Ways | Search, sitemap or nav to reach pages | E |
| 2.4.6 | AA | Headings and Labels | Descriptive headings/labels | w, E M |
| 2.4.7 | AA | Focus Visible | Visible focus indicator | E |
| 2.4.11 | AA | Focus Not Obscured (Minimum) | Focused item not hidden by sticky content | E |
| 2.5.1 | A | Pointer Gestures | Multipoint/path gestures have alternatives | E |
| 2.5.2 | A | Pointer Cancellation | Actions on up-event, can abort | E |
| 2.5.3 | A | Label in Name | Accessible name contains visible label | A, E M |
| 2.5.4 | A | Motion Actuation | Shake/tilt actions have alternatives | E |
| 2.5.7 | AA | Dragging Movements | Single-pointer alternative to drag | E |
| 2.5.8 | AA | Target Size (Minimum) | 24x24 CSS px or spacing exception | A (in-browser), E |

## Understandable

| SC | Level | Name | What to check | Coverage |
|---|---|---|---|---|
| 3.1.1 | A | Language of Page | `lang` on html | W H A |
| 3.1.2 | AA | Language of Parts | `lang` on passages in other languages | a, E |
| 3.2.1 | A | On Focus | No context change on focus | E |
| 3.2.2 | A | On Input | No unexpected context change on input | E |
| 3.2.3 | AA | Consistent Navigation | Same order across pages | E |
| 3.2.4 | AA | Consistent Identification | Same function, same name | E |
| 3.2.6 | A | Consistent Help | Help in the same relative place | E |
| 3.3.1 | A | Error Identification | Errors identified in text | E |
| 3.3.2 | A | Labels or Instructions | Labels/instructions for inputs | W H A E |
| 3.3.3 | AA | Error Suggestion | Suggest corrections | E M |
| 3.3.4 | AA | Error Prevention (Legal, Financial, Data) | Review/confirm/undo for important submissions | E (by inspection only; never submit) |
| 3.3.7 | A | Redundant Entry | Don't make users re-enter data | E M |
| 3.3.8 | AA | Accessible Authentication (Minimum) | No cognitive test at sign-in; paste/password managers work | E |

## Robust

| SC | Level | Name | What to check | Coverage |
|---|---|---|---|---|
| 4.1.2 | A | Name, Role, Value | Custom controls expose name, role, state | W H A E M |
| 4.1.3 | AA | Status Messages | Status announced without focus change | a, E M |
