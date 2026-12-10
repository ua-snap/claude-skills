#!/usr/bin/env node
// Run axe-core (WCAG 2.x A and AA rules) on pages at several widths and
// print violations by impact.
//
// Usage (from the project, so Playwright and axe-core resolve):
//   NODE_PATH=$PWD/node_modules node axe.js <base-url> <path> [path...]
//     [--widths=1440,375]
//
// Needs axe-core: `npm i -D axe-core` in the project, or set AXE_PATH to
// axe.min.js. Exits 1 on any critical or serious violation.

const { chromium } = require('playwright')

const args = process.argv.slice(2)
const widthsArg = args.find(a => a.startsWith('--widths='))
const widths = (widthsArg ? widthsArg.split('=')[1] : '1440,375').split(',').map(Number)
const [base, ...paths] = args.filter(a => !a.startsWith('--'))
if (!base || paths.length === 0) {
  console.error('Usage: axe.js <base-url> <path> [path...] [--widths=1440,375]')
  process.exit(2)
}
const axePath = process.env.AXE_PATH || require.resolve('axe-core/axe.min.js')

;(async () => {
  const browser = await chromium.launch()
  let serious = 0
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    for (const path of paths) {
      await page.goto(new URL(path, base).href, { waitUntil: 'networkidle' }).catch(() => {})
      await page.waitForTimeout(500)
      await page.addScriptTag({ path: axePath })
      const result = await page.evaluate(() =>
        window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
        })
      )
      const v = result.violations
      serious += v.filter(x => x.impact === 'critical' || x.impact === 'serious').length
      console.log(`${v.length ? 'FAIL' : 'ok  '} ${width}px ${path}: ${v.length} violations, ${result.incomplete.length} to check by hand`)
      for (const x of v) {
        console.log(`     [${x.impact}] ${x.id}: ${x.help} (${x.nodes.length})`)
        for (const n of x.nodes.slice(0, 3)) console.log(`       ${n.target.join(' ')}`)
      }
    }
    await page.close()
  }
  await browser.close()
  process.exit(serious ? 1 : 0)
})()
