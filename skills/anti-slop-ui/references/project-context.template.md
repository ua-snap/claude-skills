# Anti-slop project context

Copy to `docs/anti-slop-context.md` in the project and fill in. Claude can
draft it from the site's current design; check every value marked
inferred, since the current design may be what needs fixing. Every rule in
the checklist that has a `{value}` reads it from here. Date changes.

## Product

- **What it is, for whom:** <one line>
- **What users are deciding when they use it:** <one line>
- **One adjective for how it should feel:** <e.g. precise>
- **One site it should not look like:** <name>
- **Visual direction, one sentence about something you can see:** <e.g.
  "an engineering data sheet: one left edge, hairline rules, aligned
  digits, color only for data">

## Type

- **CSS framework / type system:** <the framework or token set that owns
  type, e.g. Tailwind, Bootstrap, design tokens>
- **Allowed size steps:** <the class or token names, e.g. `text-base` …
  `text-4xl`, `fs-1` … `fs-6`, `--size-1` … `--size-6`>
- **The same steps as rendered, in px:** <e.g. 20, 24, 32, 40, 48>; passed
  to `audit-text.js --sizes`
- **Body size (the floor):** <e.g. 1.25rem / 20px>, set in <file and
  variable names>
- **Lede size:** <one step above body>
- **Family:** <one family; wordmark face if any>
- **Elements exempt from the scale:** <e.g. `.wordmark`>; passed to
  `audit-text.js --ignore`
- **Line length cap:** <e.g. 65ch>

## Color

- **Text:** <hex> **Rules:** <hex> **Shade:** <hex>
- **Actions / links:** <hex(es)>
- **Data colors and their meaning:** <e.g. warm = warmer, cool = cooler>
- **Where tokens live:** <files where the type scale and palette are
  defined, including chart and map palettes>; passed to
  `audit-css.js --tokens`

## Layout

- **Page column:** <width, centered or not, and whether it differs by page
  type>
- **Widths to check:** 375, 768, 1024, 1440 (the scripts' default; change
  with `--widths`), plus 320 for the no-sideways-scroll rule

## Verification

- **Dev server command and URL:** <e.g. `npm run dev`, http://localhost:3000>
- **Pages to audit:** <list of paths, including one data-heavy page>
- **Test command:** <e.g. `npm test`>; known pre-existing failures: <list>
