# Audit report template

Build the report from `report/summary.json`, `report/issue-log.csv` and the
expert review. Structure based on the `/design:accessibility-review` output,
extended for multiple perspectives. Keep it readable by non-specialists:
lead with what matters, put raw detail in the issue log.

---

## Accessibility Audit: [Site name]
**Standard:** WCAG 2.2 AA | **Dates:** [scan dates] | **Prepared by:** [name] | **Pages:** [N] ([M] signed-in)

### 1. Executive summary
- 3 to 5 sentences: overall state, the most serious barriers and who they
  affect, how many issues are site-wide (fixable once in shared components).
- **Issues:** [total] confirmed | **Critical:** [X] | **Major:** [X] | **Minor:** [X] | **Needs review:** [X]
- One line on what was *not* covered (from the coverage matrix and run errors).
- State plainly that automated and agent review does not establish WCAG
  conformance; the human sign-off checklist (section 9) must be completed.

### 2. Scope and method
- Pages table: name, URL, template, signed-in yes/no, viewports, states tested.
- Perspectives table: perspective, tool and version, pages covered, notes
  (e.g. "WAVE API: public pages only; WAVE extension used on signed-in pages").
- Coverage matrix copied from `summary.md` (page × perspective). Mark every "no"
  with a reason.
- Test account used (role only, no personal details); session handling summary.

### 3. Scorecard
| Perspective | Issues flagged | Found only by this perspective | Notes |
|---|---|---|---|
| pa11y-ci / HTML_CodeSniffer | | | |
| axe-core (pa11y + in-browser) | | | |
| WAVE | | | AIM score(s): |
| Expert review | | | |

### 4. Priority fixes
Numbered list, Critical first, then site-wide Majors. Format:
1. **[Fix]** ([issue IDs], WCAG [x.x.x]): affects [who], blocks [what], on [pages]. Suggested owner: [design/dev/content].

### 5. Site-wide issues
From `summary.sitewide_issues`: the issue, severity, pages, and the shared
component or design token to fix.

### 6. Findings by principle
One table per principle (Perceivable, Operable, Understandable, Robust, then
Best practice), confirmed issues only:

| ID | Issue | Page(s) | WCAG | Severity | Sources | Recommendation |
|---|---|---|---|---|---|---|
| A11Y-001 | [title] | [page] | 1.4.3 | 🔴 Critical | WAVE, axe, HTML_CodeSniffer | [fix] |

Severity markers: 🔴 Critical, 🟠 Major, 🟡 Minor, ⚪ Needs review.

### 7. Impact lens
Group confirmed issues by affected users (from `affected_users`):

| User group | Critical | Major | Minor | Biggest barrier |
|---|---|---|---|---|
| Blind and screen reader users | | | | |
| Low-vision users | | | | |
| Keyboard-only users | | | | |
| Users with motor impairments | | | | |
| Voice-control users | | | | |
| Users with cognitive disabilities | | | | |
| Deaf and hard-of-hearing users | | | | |

### 8. Expert review detail
#### Color contrast check
| Element | Foreground | Background | Ratio | Required | Pass? |
|---|---|---|---|---|---|

#### Keyboard navigation
| Element | Tab order | Enter/Space | Escape | Arrow keys |
|---|---|---|---|---|

#### Screen reader (accessibility tree approximation)
| Element | Announced as | Issue |
|---|---|---|

#### Zoom and reflow
| Page | 200% zoom | 320px reflow | Notes |
|---|---|---|---|

### 9. Human sign-off checklist
Copy the table from `manual-checklist.md`, with owners and target dates.

### 10. Where the tools disagreed
- Confirmed issues found by only one perspective (from the scorecard), with a
  sentence on why that's plausible (e.g. WCAG 2.2 rule only in axe; contrast on
  image backgrounds only visible to the expert).
- "Needs review" items still open, by page.

### 11. Run notes and limitations
- Run errors and gaps from `summary.md` (timeouts, CSP-blocked axe, expired
  sessions, WAVE API failures) and what was done about each.
- Anything that changed during the audit (deploys, content changes).

### Appendix
- Per-page issue counts (from `summary.md`).
- Link to the issue log spreadsheet and `issue-elements.csv`.
- Tool versions: pa11y-ci 5.0.0 / pa11y 10 (with its bundled axe-core; the
  version appears in the axe help URLs), in-browser axe-core 4.14.1, WAVE (API
  or extension version), browser version.
