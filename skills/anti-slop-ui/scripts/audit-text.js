#!/usr/bin/env node
// Audit pages for horizontal overflow, copy wider than the line-length cap,
// text smaller than the body size, and text at a size the type scale doesn't
// have, at several viewport widths.
//
// Usage (from the project, so Playwright resolves from its node_modules):
//   NODE_PATH=$PWD/node_modules node audit-text.js <base-url> <path> [path...]
//     [--widths=375,768,1024,1440] [--measure=65] [--min=20] [--svg]
//     [--sizes=20,24,32,40,48] [--ignore=.wordmark]
//
// --measure  line-length cap in ch of each element's own font (default 65)
// --min      smallest allowed text size in px (default 20); <sup> is exempt
// --sizes    the type scale's sizes in px, as rendered; any other size is
//            reported as off the scale (default: not checked)
// --ignore   CSS selector for elements to skip, such as a wordmark set in
//            its own face (default: none)
// --svg      also check SVG <text> against --min and --sizes (chart labels)
//
// Prints each page at each width with its counts and up to five examples
// per kind, then a summary ranking pages by findings (each element counted
// once across widths), for the audit report.
//
// A page that doesn't load with a 2xx status is reported as a failure, so a
// mistyped path can't pass as a clean page.
//
// Exits 1 if anything is found, so it can gate a script or CI step.

const { chromium } = require('playwright')

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const hit = args.find(a => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}
const positional = args.filter(a => !a.startsWith('--'))
const [base, ...paths] = positional
if (!base || paths.length === 0) {
  console.error('Usage: audit-text.js <base-url> <path> [path...] [--widths=375,768,1024,1440] [--measure=65] [--min=20] [--sizes=20,24,32] [--ignore=.wordmark] [--svg]')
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

const widths = flag('widths', '375,768,1024,1440').split(',').map(Number)
const measure = Number(flag('measure', 65))
const minSize = Number(flag('min', 20))
const sizes = flag('sizes', '').split(',').filter(Boolean).map(Number)
const ignore = flag('ignore', '')
const checkSvg = args.includes('--svg')

;(async () => {
  const browser = await chromium.launch()
  let problems = 0
  const tally = new Map()
  const entry = p => tally.get(p) || tally.set(p, { failed: [], overflow: [], wide: new Set(), small: new Set(), offScale: new Set() }).get(p)
  const show = (items, text) => {
    for (const x of items.slice(0, 5)) console.log(`     ${text}: ${x}`)
    if (items.length > 5) console.log(`     ... ${items.length - 5} more ${text}`)
  }
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    for (const path of paths) {
      const failed = await load(page, new URL(path, base).href)
      if (failed) {
        problems += 1
        entry(path).failed.push(width)
        console.log(`FAIL ${width}px ${path}: page didn't load (${failed})`)
        continue
      }
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(500)
      const r = await page.evaluate(
        ({ measure, minSize, sizes, ignore, checkSvg }) => {
          const out = { overflow: document.documentElement.scrollWidth - innerWidth, wide: [], small: [], offScale: [] }
          const ctx = document.createElement('canvas').getContext('2d')
          const label = el => `${el.tagName.toLowerCase()} "${el.textContent.trim().replace(/\s+/g, ' ').slice(0, 50)}"`
          const visible = el => el.getClientRects().length > 0 && !(ignore && el.closest(ignore))

          for (const el of document.querySelectorAll('p, li, dd, dt, figcaption, blockquote')) {
            if (!visible(el) || !el.textContent.trim()) continue
            const cs = getComputedStyle(el)
            ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
            const ch = ctx.measureText('0').width
            const room = measure * ch + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 2
            if (el.getBoundingClientRect().width > room) out.wide.push(label(el))
          }

          for (const el of document.querySelectorAll('body *')) {
            if (!visible(el) || el.tagName === 'SUP') continue
            const inSvg = el.closest('svg')
            if (inSvg && (!checkSvg || el.tagName.toLowerCase() !== 'text')) continue
            const ownText = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
            if (!ownText) continue
            const size = parseFloat(getComputedStyle(el).fontSize)
            if (size < minSize - 0.01) out.small.push(`${label(el)} ${size}px`)
            else if (sizes.length && !sizes.some(s => Math.abs(s - size) < 0.5)) out.offScale.push(`${label(el)} ${size}px`)
          }
          return out
        },
        { measure, minSize, sizes, ignore, checkSvg }
      )
      const bad = r.overflow > 0 || r.wide.length || r.small.length || r.offScale.length
      problems += bad ? 1 : 0
      const t = entry(path)
      if (r.overflow > 0) t.overflow.push(width)
      r.wide.forEach(x => t.wide.add(x))
      r.small.forEach(x => t.small.add(x))
      r.offScale.forEach(x => t.offScale.add(x))
      const counts = [
        r.overflow > 0 && `overflows by ${r.overflow}px`,
        r.wide.length && `${r.wide.length} too wide`,
        r.small.length && `${r.small.length} too small`,
        r.offScale.length && `${r.offScale.length} off the scale`,
      ].filter(Boolean).join(', ')
      console.log(`${bad ? 'FAIL' : 'ok  '} ${width}px ${path}${bad ? `: ${counts}` : ''}`)
      show(r.wide, `wider than ${measure}ch`)
      show(r.small, `under ${minSize}px`)
      show(r.offScale, 'off the scale')
    }
    await page.close()
  }
  await browser.close()

  const rows = [...tally].map(([p, t]) => ({ p, t, n: t.wide.size + t.small.size + t.offScale.size + (t.overflow.length ? 1 : 0) + (t.failed.length ? 1 : 0) }))
    .filter(r => r.n).sort((a, b) => b.n - a.n)
  if (rows.length) {
    console.log('\nSummary by page, most findings first (elements counted once across widths):')
    const w = Math.max(...rows.map(r => r.p.length))
    for (const { p, t, n } of rows) {
      const parts = [
        t.failed.length && `didn't load at ${t.failed.join(', ')}px`,
        t.overflow.length && `overflow at ${t.overflow.join(', ')}px`,
        t.small.size && `${t.small.size} too small`,
        t.wide.size && `${t.wide.size} too wide`,
        t.offScale.size && `${t.offScale.size} off the scale`,
      ].filter(Boolean).join(', ')
      console.log(`  ${p.padEnd(w)}  ${String(n).padStart(4)}  ${parts}`)
    }
  }
  process.exit(problems ? 1 : 0)
})()
