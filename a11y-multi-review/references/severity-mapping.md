# Severity mapping

Four levels, defined by user impact:

| Severity | Meaning | Examples |
|---|---|---|
| **Critical** | Blocks some users from completing a task, or from using a core feature at all | Form fields with no label, buttons/links with no name, keyboard traps, functionality only usable with a mouse, video without captions, session timeouts without warning, CAPTCHA with no alternative at sign-in |
| **Major** | Causes significant difficulty or a WCAG AA failure that degrades a task, with a workaround | Low text contrast, missing alt text on informative images, focus not visible, pinch-zoom disabled, reflow failures at 320px, errors not described |
| **Minor** | WCAG failure or best-practice gap with limited impact | Heading levels skipped, missing landmarks, small targets with nearby alternatives, duplicate ids, non-descriptive page titles |
| **Needs review** | Flagged by a tool as possible; not yet confirmed by a person | WAVE alerts, axe "incomplete", HTML_CodeSniffer warnings, suspicious alt text, redundant links |

## How the merge assigns severity

Each finding is mapped to a **concept** (`concept-map.json`). An issue is one
concept on one page. Its severity is decided in this order:

1. **Expert severity wins.** If `expert-findings.csv` has a row for the same
   page and concept, the most severe expert value is used. This is how an
   expert escalates (e.g. a contrast failure on the only "Pay" button becomes
   Critical) or downgrades.
2. **Concept default.** If at least one tool confirmed the issue (not a
   review-only item) and the concept is known, the concept's default severity
   from `concept-map.json` is used. This keeps severity consistent across tools
   instead of inheriting each tool's own scale.
3. **Native severity.** For concepts not in the map, the tool's own severity is
   translated:

| Source | Native value | Becomes |
|---|---|---|
| axe (pa11y runner or in-browser) | critical | Critical |
| | serious | Major |
| | moderate, minor | Minor |
| | incomplete / needs further review | Needs review |
| HTML_CodeSniffer (pa11y) | error | Major |
| | warning, notice | Needs review |
| WAVE | Error, Contrast Error | Major |
| | Alert | Needs review |
| | Feature, Structure, ARIA | ignored (informational, not issues) |

4. **Review-only.** If every hit behind an issue is review-only, the issue is
   **Needs review** until an expert row confirms or dismisses it.

## Escalation guidance for the expert

Escalate one level when the issue sits on a **key flow** (sign-in, checkout,
account management, the main task of the page) or affects the **only way** to
do something. Downgrade one level when an equivalent accessible path exists on
the same page. Record the reason in `recommendation` or `description`.

## Confidence

`engines_agreeing` in the issue log counts how many independent automated
engines (WAVE, HTML_CodeSniffer, axe) confirmed the issue. Two or more is high
confidence. An issue found by one engine only isn't wrong, but is worth a quick
look before it goes into a ticket. The report should list these
"single-perspective" issues so readers see where the tools disagree.

Changing the policy: edit `severity` values in `concept-map.json` and update
this file in the same change, so the report and the code stay consistent.
