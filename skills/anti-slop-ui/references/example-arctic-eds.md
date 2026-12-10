# Worked example: Arctic-EDS

Arctic-EDS (<https://github.com/ua-snap/arctic-eds>) gives engineers and
planners projected climate data for a site in Alaska. Its cleanup, in
December 2026, is where this skill came from. The project keeps its rules in
`docs/anti-slop-checklist.md` and its pass log in
`docs/design-cleanup-checklist.md` (pull request ua-snap/arctic-eds#519).

## Context values chosen

- **Direction:** an engineering data sheet: one left edge, hairline rules
  where other sites use boxes, numbers in aligned digits beside their
  units, color only for data.
- **Type:** Bulma 1 only. Body size raised to `is-size-5` (1.25rem, 20px)
  and set as the floor, including Bulma's small and normal control sizes.
  Ledes `subtitle is-4`. IBM Plex Sans throughout, Barlow 900 for the
  wordmark only.
- **Color:** ink `#1d2329`, rules `#dfe3e7`, shade `#f3f5f7`, slate
  `#3d5d7c` buttons, `#275d9b` links. Red-orange and blue reserved for
  warmer and cooler in charts.
- **Measure:** 65ch on text elements, globally.
- **Layout:** home page in a centered 1152px column (Bulma
  `container is-max-widescreen`); text pages 960px.

## Passes, in order

1. Home, topic pages and report: cards to rules, badges and pills removed,
   copy rewritten to name things.
2. Run against the `anti-slop-design` skill's protocol; house checklist
   started, crediting the gist and the skill.
3. Bulma type only; no grey or small text.
4. Nothing under `is-size-5`, charts included; layouts re-sized for 20px.
5. The remaining pages (About, Guidance, Glossary, Data sources, Maps).
6. The skill's remaining gates: axe-core (2 violations found and fixed),
   keyboard pass, 768px check, ledes that state checkable findings.
7. A user review list: 65ch everywhere, home width, zoomed-out sample
   report, place search sized to the longest of 565 place names, questions
   as a definition list. Then a second round on width and list styling.

## Open items at the end

Segmented controls still felt generic (research gathered, mock-ups
deferred); a dataset-specs table for the home page awaited a decision; dense
mid-dot detail lines could become small tables.
