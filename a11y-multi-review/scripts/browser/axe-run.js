// Run axe-core 4.14.1 (WCAG 2.0/2.1/2.2 A+AA + best practices) in the live tab.
// Paste into the browser's JavaScript tool. Edit PAGE and STATE first.
// Returns a compact JSON string; save it as results/axe-<page>-<state>.json.
// Read-only: it only reads the DOM. If the site's CSP blocks the script,
// it returns {"blocked": true, ...}; then use pa11y actions for this state.
(async () => {
  const PAGE = 'Home';          // must match the page "name" in targets.json
  const STATE = 'page load';    // e.g. 'user menu open', 'login errors shown'
  const AXE_URLS = [
    'https://cdn.jsdelivr.net/npm/axe-core@4.14.1/axe.min.js',
    'https://unpkg.com/axe-core@4.14.1/axe.min.js'
  ];
  const MAX_NODES = 8, MAX_HTML = 160;

  const load = src => new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.async = true; s.crossOrigin = 'anonymous';
    s.onload = resolve; s.onerror = () => reject(new Error('load failed: ' + src));
    document.head.appendChild(s);
  });

  if (!window.axe) {
    for (const u of AXE_URLS) {
      try { await load(u); if (window.axe) break; } catch (e) { /* try next */ }
    }
  }
  if (!window.axe) {
    return JSON.stringify({ blocked: true, page: PAGE, state: STATE, url: location.href,
      reason: 'axe-core could not be loaded (likely Content-Security-Policy). Use pa11y actions for this state.' });
  }

  const res = await window.axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
    resultTypes: ['violations', 'incomplete']
  });

  // Redact typed values and emails before anything leaves the page.
  const trim = s => (s || '').replace(/\s+/g, ' ')
    .replace(/(\svalue=)("[^"]*"|'[^']*')/gi, '$1"[redacted]"')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
    .slice(0, MAX_HTML);
  const compact = (list, maxNodes) => list.map(r => ({
    id: r.id, impact: r.impact, tags: r.tags.filter(t => /^wcag|best-practice/.test(t)),
    help: r.help, helpUrl: r.helpUrl, nodeCount: r.nodes.length,
    nodes: r.nodes.slice(0, maxNodes).map(n => ({
      target: n.target.map(String).join(' '), html: trim(n.html), summary: trim(n.failureSummary)
    }))
  }));

  return JSON.stringify({
    tool: 'axe-core', version: window.axe.version, page: PAGE, state: STATE,
    url: location.href, viewport: { width: innerWidth, height: innerHeight },
    timestamp: new Date().toISOString(),
    violations: compact(res.violations, MAX_NODES),
    incomplete: compact(res.incomplete, 3)
  });
})();
