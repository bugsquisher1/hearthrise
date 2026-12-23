// tests/_narrow.mjs — WHAT A WINDOW'S WORDS DO WHERE IT HAS LITTLE WIDTH (town review T134: a browser on half the screen, 955x936, and a small one,
// 1024x768). A helper of tests/iron-top.mjs IT-23 and tests/iron-market.mjs IM-12; it has no rules of its own.
export const NARROW = [{ width: 955, height: 936 }, { width: 1024, height: 768 }];

/** In the page: every word under `sel` that is cut in its own box, runs past the window, or lies on another word. Each as one line; [] when all stand whole. */
export const WORDS_AT = (sel) => {
  const win = document.querySelector(sel);
  if (!win) return ['no ' + sel];
  const frame = win.getBoundingClientRect(), out = [], seen = [];
  const say = (e) => '"' + e.textContent.trim().slice(0, 28) + '"';
  for (const e of win.querySelectorAll('*')) {
    const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own.length || e.closest('svg, select, [aria-hidden="true"], .hs-win-coach, .is-icons .world-chrome') || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const r = document.createRange();
    r.setStartBefore(own[0]); r.setEndAfter(own[own.length - 1]);
    const b = r.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) continue;
    if (getComputedStyle(e).overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1) out.push('cut: ' + say(e));
    const press = e.closest('button, [role="tab"]'), p = press && press.getBoundingClientRect();
    if (p && (b.left < p.left - 1 || b.right > p.right + 1)) out.push('wider than its press: ' + say(e));
    /* what its scrolling and clipping boxes leave of it */
    const at = { l: b.left, t: b.top, r: b.right, b: b.bottom };
    let rolls = false;   // inside a list that scrolls, what lies under its edge is a turn of the wheel away
    for (let a = e.parentElement; a && a !== win.parentElement; a = a.parentElement) {
      const o = getComputedStyle(a);
      if (o.overflowX === 'visible') continue;
      const c = a.getBoundingClientRect();
      if (b.right > c.right + 2 && b.left < c.right && !/auto|scroll/.test(o.overflowX)) out.push('cut by its box: ' + say(e));
      rolls = rolls || /auto|scroll/.test(o.overflowY);
      if (!rolls && b.bottom > c.bottom + 4 && b.top < c.bottom - 1) out.push('cut under its box: ' + say(e));
      at.l = Math.max(at.l, c.left); at.t = Math.max(at.t, c.top); at.r = Math.min(at.r, c.right); at.b = Math.min(at.b, c.bottom);
    }
    if (at.r - at.l < 2 || at.b - at.t < 2) continue;
    if (at.l < frame.left || at.r > frame.right || at.b > frame.bottom) out.push('past the window: ' + say(e));
    for (const o of seen) if (!o.e.contains(e) && !e.contains(o.e) && Math.min(at.r, o.r) - Math.max(at.l, o.l) > 3 && Math.min(at.b, o.b) - Math.max(at.t, o.t) > 5) out.push(say(o.e) + ' under ' + say(e));
    seen.push({ e, ...at });
  }
  return [...new Set(out)];
};
