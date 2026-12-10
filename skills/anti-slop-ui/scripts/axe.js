#!/usr/bin/env node
// Run axe-core (WCAG 2.x A and AA rules) on pages at several widths and
// print violations by impact, then a summary ranking rules by impact and
// number of elements, for the audit report.
//
// Usage (from the project, so Playwright and axe-core resolve):
//   NODE_PATH=$PWD/node_modules node axe.js <base-url> <path> [path...]
//     [--widths=375,768,1024,1440]
//
// Needs axe-core: `npm i -D axe-core` in the project, or set AXE_PATH to
// axe.min.js. Exits 1 on any critical or serious violation.

const { chromium } = require('playwright')

const args = process.argv.slice(2)
const widthsArg = args.find(a => a.startsWith('--widths='))
const widths = (widthsArg ? widthsArg.split('=')[1] : '375,768,1024,1440').split(',').map(Number)
const [base, ...paths] = args.filter(a => !a.startsWith('--'))
if (!base || paths.length === 0) {
  console.error('Usage: axe.js <base-url> <path> [path...] [--widths=375,768,1024,1440]')
  process.exit(2)
}
const axePath = process.env.AXE_PATH || require.resolve('axe-core/axe.min.js')

;(async () => {
  const browser = await chromium.launch()
  let serious = 0
  const rules = new Map()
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
        const r = rules.get(x.id) || rules.set(x.id, { impact: x.impact, help: x.help, pages: new Set(), nodes: new Set() }).get(x.id)
        r.pages.add(path)
        for (const n of x.nodes) r.nodes.add(`${path} ${n.target.join(' ')}`)
        console.log(`     [${x.impact}] ${x.id}: ${x.help} (${x.nodes.length})`)
        for (const n of x.nodes.slice(0, 3)) console.log(`       ${n.target.join(' ')}`)
      }
    }
    await page.close()
  }
  await browser.close()

  if (rules.size) {
    const rank = { critical: 0, serious: 1, moderate: 2, minor: 3 }
    console.log('\nSummary by rule, most serious first (elements counted once across widths):')
    for (const [id, r] of [...rules].sort((a, b) => rank[a[1].impact] - rank[b[1].impact] || b[1].nodes.size - a[1].nodes.size)) {
      console.log(`  [${r.impact}] ${id}: ${r.nodes.size} element${r.nodes.size === 1 ? '' : 's'} on ${[...r.pages].join(', ')} (${r.help})`)
    }
  }
  process.exit(serious ? 1 : 0)
})()
