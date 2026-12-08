// Quick structural and WCAG 2.2 checks that automated engines miss or only
// partly cover. Paste into the browser's JavaScript tool; returns JSON.
// Read-only. Results are leads for the expert review, not final findings.
(() => {
  const vis = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const desc = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
    ([...el.classList].slice(0, 2).map(c => '.' + c).join(''));
  // Never read typed values (privacy); only button-type inputs expose value as their name.
  const text = el => (el.getAttribute('aria-label') ||
    (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) ? '' : el.innerText) ||
    (el.tagName === 'INPUT' && /^(button|submit|reset)$/i.test(el.type) ? el.value : '') || '')
    .replace(/\s+/g, ' ').trim().slice(0, 60);

  // 2.5.8 Target size (minimum): 24x24 CSS px unless spacing/inline/equivalent exceptions apply.
  const interactive = [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=link], [role=checkbox], [role=radio], [role=tab], [role=menuitem], [tabindex]:not([tabindex="-1"])')].filter(vis);
  const small = interactive.map(el => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ el, r }) => (r.width < 24 || r.height < 24) && getComputedStyle(el).display !== 'inline')
    .slice(0, 40)
    .map(({ el, r }) => ({ el: desc(el), name: text(el), w: Math.round(r.width), h: Math.round(r.height) }));

  // 1.4.10 Reflow: horizontal scrolling at the current width (run again after resizing to 320px wide).
  const reflow = { viewportWidth: innerWidth, scrollWidth: document.documentElement.scrollWidth,
    horizontalScroll: document.documentElement.scrollWidth > innerWidth + 1 };

  // 1.4.4 Zoom blocked by meta viewport.
  const mv = document.querySelector('meta[name=viewport]');
  const mvc = mv ? mv.content : '';
  const zoomBlocked = /user-scalable\s*=\s*(no|0)/i.test(mvc) || /maximum-scale\s*=\s*(1(\.0)?|0?\.\d+)\b/i.test(mvc);

  // Structure: title, lang, landmarks, headings outline, skip link.
  const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading]')].filter(vis)
    .map(h => ({ level: h.getAttribute('aria-level') || h.tagName.slice(1), text: text(h) })).slice(0, 60);
  const landmarks = {
    main: document.querySelectorAll('main,[role=main]').length,
    nav: document.querySelectorAll('nav,[role=navigation]').length,
    header: document.querySelectorAll('header,[role=banner]').length,
    footer: document.querySelectorAll('footer,[role=contentinfo]').length
  };
  const firstLinks = [...document.querySelectorAll('a[href^="#"]')].slice(0, 3).map(a => ({ text: text(a), href: a.getAttribute('href') }));

  // 1.4.2 / 2.2.2 Media and motion.
  const media = [...document.querySelectorAll('video, audio')].map(m => ({
    el: desc(m), autoplay: m.autoplay, muted: m.muted, controls: m.controls, loop: m.loop,
    captionsTrack: !!m.querySelector('track[kind=captions], track[kind=subtitles]')
  }));
  const animated = [...document.querySelectorAll('*')].filter(el => {
    const cs = getComputedStyle(el); return cs.animationName !== 'none' && cs.animationIterationCount === 'infinite';
  }).slice(0, 10).map(desc);

  // 3.3.2 Inputs without a programmatic label.
  const unlabeled = [...document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]), select, textarea')]
    .filter(vis).filter(el => !(el.labels && el.labels.length) && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby'))
    .slice(0, 20).map(el => ({ el: desc(el), type: el.type, placeholder: el.placeholder || '' }));

  return JSON.stringify({
    url: location.href, title: document.title, lang: document.documentElement.lang || null,
    targetSizeUnder24: small, reflow, metaViewport: mvc, zoomBlocked,
    landmarks, headings, inPageLinks: firstLinks, media, infiniteAnimations: animated,
    inputsWithoutLabel: unlabeled
  });
})();
