#!/usr/bin/env node
// Audit pages for horizontal overflow, copy wider than the line-length cap,
// and text smaller than the body size, at several viewport widths.
//
// Usage (from the project, so Playwright resolves from its node_modules):
//   NODE_PATH=$PWD/node_modules node audit-text.js <base-url> <path> [path...]
//     [--widths=375,768,1440] [--measure=65] [--min=20] [--svg]
//
// --measure  line-length cap in ch of each element's own font (default 65)
// --min      smallest allowed text size in px (default 20); <sup> is exempt
// --svg      also check SVG <text> against --min (chart labels)
//
// Exits 1 if anything is found, so it can gate a script or CI step.

const { chromium } = require('playwright')

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const hit = args.find(a => a.startsWith(`--${name}=`))
  return hit ? hit.split('=')[1] : fallback
}
const positional = args.filter(a => !a.startsWith('--'))
const [base, ...paths] = positional
if (!base || paths.length === 0) {
  console.error('Usage: audit-text.js <base-url> <path> [path...] [--widths=375,768,1440] [--measure=65] [--min=20] [--svg]')
  process.exit(2)
}
const widths = flag('widths', '375,768,1440').split(',').map(Number)
const measure = Number(flag('measure', 65))
const minSize = Number(flag('min', 20))
const checkSvg = args.includes('--svg')

;(async () => {
  const browser = await chromium.launch()
  let problems = 0
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    for (const path of paths) {
      await page.goto(new URL(path, base).href, { waitUntil: 'networkidle' }).catch(() => {})
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(500)
      const r = await page.evaluate(
        ({ measure, minSize, checkSvg }) => {
          const out = { overflow: document.documentElement.scrollWidth - innerWidth, wide: [], small: [] }
          const ctx = document.createElement('canvas').getContext('2d')
          const label = el => `${el.tagName.toLowerCase()} "${el.textContent.trim().replace(/\s+/g, ' ').slice(0, 50)}"`
          const visible = el => el.getClientRects().length > 0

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
          }
          return out
        },
        { measure, minSize, checkSvg }
      )
      const bad = r.overflow > 0 || r.wide.length || r.small.length
      problems += bad ? 1 : 0
      console.log(`${bad ? 'FAIL' : 'ok  '} ${width}px ${path}`)
      if (r.overflow > 0) console.log(`     overflows by ${r.overflow}px`)
      for (const w of r.wide.slice(0, 5)) console.log(`     wider than ${measure}ch: ${w}`)
      for (const s of r.small.slice(0, 5)) console.log(`     under ${minSize}px: ${s}`)
    }
    await page.close()
  }
  await browser.close()
  process.exit(problems ? 1 : 0)
})()
