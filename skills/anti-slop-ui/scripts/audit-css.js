#!/usr/bin/env node
// Find type and color set by hand in a project's source: font-size,
// letter-spacing, line-height and the font shorthand in stylesheets,
// component styles, inline styles and chart code, plus hex colors outside
// the files where the palette is defined.
//
// Usage (no dependencies):
//   node audit-css.js <dir-or-file> [more...] [--tokens=path,path]
//     [--allow-vars] [--no-hex] [--allow-hex=#fff,...] [--ext=.vue,.scss,...] [--summary]
//
// --tokens      files or folders where the type scale and palette are
//               defined (framework config, token or variables files);
//               skipped entirely
// --allow-vars  accept a value that only names a token ($size-5, @size,
//               var(--size-5), theme(...), or a JS identifier such as
//               tokens.size5), so components may use the scale's own names
// --no-hex      skip the hex color check
// --allow-hex   hex values the project has decided to allow in components,
//               such as --allow-hex=#fff,#ffffff,#000 for plain white and
//               black. Prefer the framework's named token where it has one.
// --ext         file types to scan (default: the common style, markup and
//               script types)
// --summary     print only the summary: files ranked by findings, split
//               into type and color, for the audit report
//
// Skipped: node_modules, build output, tests, *.min.* files, reset values
// (inherit, initial, unset, revert, 100%, 1em), comment lines (so
// commented-out CSS doesn't count), issue references ("issue #452"), and
// any line that contains "anti-slop: allow" (say why in that comment).
//
// Not caught: sizes inside nested chart options (Plotly's font: { size: 12 })
// and canvas font strings. Review chart code by hand.
//
// Exits 1 if anything is found, so it can gate a script or CI step.

const fs = require('fs')
const path = require('path')

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const hit = args.find(a => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}
const list = s => s.split(',').map(x => x.trim()).filter(Boolean)
const roots = args.filter(a => !a.startsWith('--'))
if (roots.length === 0) {
  console.error('Usage: audit-css.js <dir-or-file> [more...] [--tokens=path,path] [--allow-vars] [--no-hex] [--allow-hex=#fff,...] [--ext=.vue,.scss,...] [--summary]')
  process.exit(2)
}
const tokens = list(flag('tokens', '')).map(p => path.resolve(p))
const allowVars = args.includes('--allow-vars')
const checkHex = !args.includes('--no-hex')
const summaryOnly = args.includes('--summary')
const allowHex = new Set(list(flag('allow-hex', '')).map(h => h.toLowerCase()))
const exts = new Set(list(flag('ext', '.css,.scss,.sass,.less,.styl,.vue,.svelte,.astro,.html,.jsx,.tsx,.js,.ts,.mjs')))
const skipDirs = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.nuxt', '.next', '.output',
  '.svelte-kit', 'vendor', 'test', 'tests', '__tests__', 'e2e', 'playwright-report', 'test-results'])

// Collect files.
const files = []
const isToken = p => tokens.some(t => p === t || p.startsWith(t + path.sep))
const walk = (p, isRoot) => {
  if (isToken(p)) return
  let st
  try { st = fs.statSync(p) } catch { console.error(`not found: ${p}`); process.exit(2) }
  if (st.isDirectory()) {
    if (!isRoot && skipDirs.has(path.basename(p))) return
    for (const e of fs.readdirSync(p).sort()) walk(path.join(p, e), false)
  } else if (isRoot || (exts.has(path.extname(p)) && !/\.(min|test|spec)\./.test(path.basename(p)))) {
    files.push(p)
  }
}
for (const r of roots) walk(path.resolve(r), true)

// Patterns. Each gives a property name and the start of its value.
const RESET = /^(inherit|initial|unset|revert|revert-layer|100%|1em)$/i
const CSS_TOKEN = /^(\$[\w-]+|@[\w-]+|var\(--[\w-]+(,[^)]*)?\)|theme\([^)]*\)|#\{\$[\w-]+\})$/
const JS_TOKEN = /^[A-Za-z_$][\w$.]*$/
const rules = [
  // CSS, SCSS, <style> blocks, style="" attributes: font-size: 0.85rem
  { re: /(?<![\w-])(font-size|letter-spacing|line-height|font)\s*:\s*([^;{}"'\n]+)/gi, kind: 'css' },
  // d3 and similar: .attr('font-size', 12), .style("line-height", "1.2"); quoted keys
  { re: /['"](font-size|letter-spacing|line-height)['"]\s*[,:]\s*([^,;)}\n]+)/gi, kind: 'js' },
  // JS objects, inline style props: fontSize: 12, lineHeight = 1.4
  { re: /(?<![\w$])(fontSize|letterSpacing|lineHeight)\s*[:=]\s*([^,;)}\n]+)/g, kind: 'js' },
]
const HEX = /(?<![\w&#])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g
const NOT_A_COLOR = /((href|to|id|for|xlink:href|url\()\s*=?\s*["']?|(issue|pr|pull request|ticket|bug|see)\s*)$/i
// A line that starts a comment, or continues a block comment (" * text"),
// but not CSS's * selector ("* {", "*, *::before").
const COMMENT = /^\s*(\/\/|\/\*|<!--|\*(?!\s*[{,:])(\s|\/|$))/

const clean = v => v.trim().replace(/\s*!important$/i, '').replace(/^['"`]|['"`]$/g, '').trim()
const allowed = (value, kind) => {
  const v = clean(value)
  if (v === '' || RESET.test(v)) return true
  if (!allowVars) return false
  return CSS_TOKEN.test(v) || (kind === 'js' && JS_TOKEN.test(v))
}

let found = 0
const perFile = []
for (const file of files) {
  const lines = fs.readFileSync(file, 'utf8').split('\n')
  const hits = []
  lines.forEach((line, i) => {
    if (line.includes('anti-slop: allow') || COMMENT.test(line)) return
    const seen = new Set()
    for (const { re, kind } of rules) {
      for (const m of line.matchAll(re)) {
        const prop = m[1]
        const value = clean(m[2])
        if (prop.toLowerCase() === 'font' && !/\d/.test(value)) continue // font: inherit and other keyword-only values
        if (allowed(m[2], kind) || seen.has(m.index)) continue
        seen.add(m.index)
        hits.push({ kind: 'type', text: `${i + 1}: ${prop}: ${value.slice(0, 40)}` })
      }
    }
    if (checkHex) {
      for (const m of line.matchAll(HEX)) {
        if (NOT_A_COLOR.test(line.slice(0, m.index)) || allowHex.has(m[0].toLowerCase())) continue
        hits.push({ kind: 'color', text: `${i + 1}: color ${m[0]}` })
      }
    }
  })
  if (hits.length) {
    found += hits.length
    const name = path.relative(process.cwd(), file) || file
    perFile.push({ name, type: hits.filter(h => h.kind === 'type').length, color: hits.filter(h => h.kind === 'color').length })
    if (!summaryOnly) {
      console.log(name)
      for (const h of hits) console.log(`     ${h.text}`)
    }
  }
}
if (perFile.length) {
  perFile.sort((a, b) => b.type + b.color - (a.type + a.color))
  const w = Math.max(...perFile.map(f => f.name.length))
  const sum = k => perFile.reduce((n, f) => n + f[k], 0)
  console.log(`${summaryOnly ? '' : '\n'}Summary by file, most findings first:`)
  console.log(`  ${'file'.padEnd(w)}  type  color`)
  for (const f of perFile) console.log(`  ${f.name.padEnd(w)}  ${String(f.type).padStart(4)}  ${String(f.color).padStart(5)}`)
  console.log(`  ${'total'.padEnd(w)}  ${String(sum('type')).padStart(4)}  ${String(sum('color')).padStart(5)}`)
}
console.log(found ? `\n${found} hand-set value${found === 1 ? '' : 's'} in ${perFile.length} of ${files.length} files scanned` : `ok   ${files.length} files scanned`)
process.exit(found ? 1 : 0)
