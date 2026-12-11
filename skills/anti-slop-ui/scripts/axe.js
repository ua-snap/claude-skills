#!/usr/bin/env node
// Run axe-core (WCAG 2.x A and AA rules) on pages at several widths and
// print violations by impact, with the items axe can't decide listed for a
// check by hand, then a summary ranking rules by impact and number of
// elements, for the audit report. Pages that don't load with a 2xx status
// count as failures.
//
// Usage (from the project, so Playwright and axe-core resolve):
//   NODE_PATH=$PWD/node_modules node axe.js <base-url> <path> [path...]
//     [--widths=375,768,1024,1440]
//
// Needs axe-core: `npm i -D axe-core` in the project, or set AXE_PATH to
// axe.min.js. Exits 1 on any critical or serious violation or failed load.

const { chromium } = require('playwright')

const args = process.argv.slice(2)
const widthsArg = args.find(a => a.startsWith('--widths='))
const widths = (widthsArg ? widthsArg.split('=')[1] : '375,768,1024,1440').split(',').map(Number)
const [base, ...paths] = args.filter(a => !a.startsWith('--'))
if (!base || paths.length === 0) {
  console.error('Usage: axe.js <base-url> <path> [path...] [--widths=375,768,1024,1440]')
  process.exit(2)
}
const spaced = paths.find(p => /\s/.test(p))
if (spaced) {
  console.error(`Path "${spaced}" contains a space. Pass each path as its own argument.`)
  process.exit(2)
}
// Load a page. Returns null on a 2xx response, otherwise why it failed.
// Waiting for the network to go quiet is best effort, so pages that poll
// still get audited.
const load = async (page, url) => {
  try {
    const res = await page.goto(url, { waitUntil: 'load', timeout: 30000 })
    if (!res) return 'no response'
    if (!res.ok()) return `HTTP ${res.status()}`
  } catch (e) {
    return e.message.split('\n')[0]
  }
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {})
  return null
}

const axePath = process.env.AXE_PATH || require.resolve('axe-core/axe.min.js')

;(async () => {
  const browser = await chromium.launch()
  let serious = 0
  let failedLoads = 0
  const rules = new Map()
  const manual = new Map()
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    for (const path of paths) {
      const failed = await load(page, new URL(path, base).href)
      if (failed) {
        failedLoads += 1
        console.log(`FAIL ${width}px ${path}: page didn't load (${failed})`)
        continue
      }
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
      const record = (into, x) => {
        const r = into.get(x.id) || into.set(x.id, { impact: x.impact, help: x.help, pages: new Set(), nodes: new Set() }).get(x.id)
        r.pages.add(path)
        for (const n of x.nodes) r.nodes.add(`${path} ${n.target.join(' ')}`)
      }
      const show = (x, prefix) => {
        console.log(`     ${prefix}[${x.impact || 'unknown'}] ${x.id}: ${x.help} (${x.nodes.length})`)
        for (const n of x.nodes.slice(0, 3)) console.log(`       ${n.target.join(' ')}`)
        if (x.nodes.length > 3) console.log(`       ... ${x.nodes.length - 3} more`)
      }
      for (const x of v) { record(rules, x); show(x, '') }
      for (const x of result.incomplete) { record(manual, x); show(x, 'check by hand: ') }
    }
    await page.close()
  }
  await browser.close()

  const rank = { critical: 0, serious: 1, moderate: 2, minor: 3 }
  const byRank = m => [...m].sort((a, b) => (rank[a[1].impact] ?? 4) - (rank[b[1].impact] ?? 4) || b[1].nodes.size - a[1].nodes.size)
  const line = (id, r) => `  [${r.impact || 'unknown'}] ${id}: ${r.nodes.size} element${r.nodes.size === 1 ? '' : 's'} on ${[...r.pages].join(', ')} (${r.help})`
  console.log('\nSummary by rule, most serious first (elements counted once across widths):')
  if (failedLoads) console.log(`  ${failedLoads} page load${failedLoads === 1 ? '' : 's'} failed; those pages weren't checked`)
  if (rules.size) for (const [id, r] of byRank(rules)) console.log(line(id, r))
  else console.log('  no violations')
  if (manual.size) {
    console.log('To check by hand (axe could not decide):')
    for (const [id, r] of byRank(manual)) console.log(line(id, r))
  }
  process.exit(serious || failedLoads ? 1 : 0)
})()
