# Anti-slop project context

Copy to `docs/anti-slop-context.md` in the project and fill in. Every rule in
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

- **CSS framework / type system:** <e.g. Bulma 1, Tailwind, design tokens>
- **Allowed size steps:** <e.g. `is-1` … `is-5`, `is-size-1` … `is-size-5`>
- **Body size (the floor):** <e.g. 1.25rem / 20px>, set in <file and
  variable names>
- **Lede size:** <one step above body>
- **Family:** <one family; wordmark face if any>
- **Line length cap:** <e.g. 65ch>

## Color

- **Text:** <hex> **Rules:** <hex> **Shade:** <hex>
- **Actions / links:** <hex(es)>
- **Data colors and their meaning:** <e.g. warm = warmer, cool = cooler>
- **Where tokens live:** <files>

## Layout

- **Page column:** <e.g. centered 1152px on the home page, 960px on text
  pages>
- **Widths to check:** 375, 768, 1024, 1440

## Verification

- **Dev server command and URL:** <e.g. `npm run dev`, http://localhost:3000>
- **Pages to audit:** <list of paths, including one data-heavy page>
- **Test command:** <e.g. `npm test`>; known pre-existing failures: <list>
