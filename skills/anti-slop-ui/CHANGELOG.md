# Changelog

The version lives in `SKILL.md` (`metadata.version`) and follows semantic
versioning: a major version changes the protocol or removes a rule, a minor
version adds rules, scripts or references, a patch fixes wording or bugs.
Tag releases as `anti-slop-ui/vX.Y.Z`.

## 1.0.0 (2026-12-09)

- First version, drawn from the Arctic-EDS design cleanup.
- Protocol: project context file, house checklist, pass log with open
  items, scripted verification, tests before PR.
- References: rules with source tags, process and lessons, project context
  template, Arctic-EDS worked example.
- Scripts: `audit-text.js` (overflow, line length, minimum text size) and
  `axe.js` (axe-core, WCAG A/AA).
