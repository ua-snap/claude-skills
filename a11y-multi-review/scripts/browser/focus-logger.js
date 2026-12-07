// Keyboard walk helper. Two parts, both pasted into the browser's JavaScript tool.
//
// PART 1 (run once per page): installs a listener that records every focus stop.
// Then press Tab with the browser tool's KEY action (real key presses; a
// synthetic Tab from JavaScript does not move focus) as many times as needed
// to go through the page, plus Shift+Tab, Enter/Space/Escape inside widgets.
//
// PART 2: returns the log as JSON. Look for:
//  - order that jumps around visually (compare rect.y/x sequence) -> 2.4.3
//  - stops with focusIndicator "none?" -> 2.4.7 (confirm with a screenshot)
//  - stops with obscured true (sticky header/footer covering focus) -> 2.4.11
//  - interactive elements you saw on screen that never received focus -> 2.1.1
//  - the same element repeating forever with no way out -> 2.1.2 keyboard trap
//  - stops with empty name -> 4.1.2

// ---------- PART 1 ----------
(() => {
  window.__a11yFocusLog = [];
  const describe = el => {
    if (!el || el === document.body) return 'body';
    let s = el.tagName.toLowerCase();
    if (el.id) return s + '#' + CSS.escape(el.id);
    const cls = [...el.classList].slice(0, 2).map(c => '.' + CSS.escape(c)).join('');
    return s + cls;
  };
  // Never read typed values (privacy); only button-type inputs expose value as their name.
  const isButtonInput = el => el.tagName === 'INPUT' && /^(button|submit|reset)$/i.test(el.type);
  const nameOf = el => (el.getAttribute('aria-label') || el.getAttribute('title') ||
    (el.labels && el.labels[0] && el.labels[0].innerText) ||
    (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' ? '' : el.innerText) ||
    (isButtonInput(el) ? el.value : '') || el.alt || '')
    .replace(/\s+/g, ' ').trim().slice(0, 80);
  const obscured = el => {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight) return 'offscreen';
    const top = document.elementFromPoint(cx, cy);
    return !!top && top !== el && !el.contains(top) && !top.contains(el);
  };
  document.addEventListener('focusin', e => {
    const el = e.target;
    const cs = getComputedStyle(el);
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
    const shadow = cs.boxShadow && cs.boxShadow !== 'none';
    const r = el.getBoundingClientRect();
    window.__a11yFocusLog.push({
      n: window.__a11yFocusLog.length + 1,
      el: describe(el),
      role: el.getAttribute('role') || el.tagName.toLowerCase(),
      name: nameOf(el),
      rect: { x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) },
      focusIndicator: outline ? 'outline' : shadow ? 'box-shadow' : 'none?',
      obscured: obscured(el)
    });
  }, true);
  return 'focus logger installed';
})();

// ---------- PART 2 ----------
// JSON.stringify(window.__a11yFocusLog)
