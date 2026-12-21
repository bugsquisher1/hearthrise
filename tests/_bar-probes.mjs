#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/_bar-probes.mjs — WHAT THE ACTION BAR'S PAGE RULES MEASURE, SHARED.
//
// Not a guard: tests/hunt-screen.mjs (HS-27, the desktop) and tests/phone-touch.mjs (PH-7, the phone) import it.
// mutant-anchors: none — a helper, not a guard
// ════════════════════════════════════════════════════════════════════════

/* THE VITALS' WORDS INSIDE THEIR BARS (Tyler 12-20: "i can see so much so easily"; the ring's small words round an arc read slowest
   of anything on the bar, vitals-hub.js): the hub holds four bars, HP, mana, Level and stamina, each with a fill under its words, and
   every shown word's INK box (its line box's baseline from the font's ascent, then the glyphs' own ascent and descent, measured on a
   canvas in the word's computed font) ends inside its own bar, 1 px in. `bitmap` / `ring`: no pixel medallion and no ring are left.
   Page source, evaluated with (0, eval). */
export const RING_WORDS = `(() => { const hub = document.querySelector('.hb-hub'); if (!hub || !hub.getClientRects().length) return { err: 'no hub' };
  const bars = Array.from(hub.querySelectorAll('.hb-vit')).filter((x) => x.getClientRects().length);
  if (bars.length !== 4 || bars.some((x) => !x.querySelector('.hb-vit-fill'))) return { err: 'not four bars with fills: ' + bars.length };
  const g = document.createElement('canvas').getContext('2d'), out = []; let n = 0;
  for (const bar of bars) {
    const b = bar.getBoundingClientRect();
    for (const el of bar.querySelectorAll('*')) {
      if (!el.getClientRects().length || el.closest('svg, .hb-stam-buy')) continue;
      const cs = getComputedStyle(el); g.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      for (const node of el.childNodes) {
        if (node.nodeType !== 3 || !node.textContent.trim()) continue;
        const t = g.measureText(node.textContent), rg = document.createRange(); rg.selectNodeContents(node);
        for (const q of rg.getClientRects()) {
          n++;
          const base = q.top + t.fontBoundingBoxAscent, top = base - t.actualBoundingBoxAscent, bottom = base + t.actualBoundingBoxDescent;
          if (q.left < b.left + 1 - 0.01 || q.right > b.right - 1 + 0.01 || top < b.top - 0.5 || bottom > b.bottom + 0.5)
            out.push(node.textContent.trim() + ' runs out of its bar (' + [q.left, top, q.right, bottom].map((v) => Math.round(v)).join(',') + ' in ' + [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v)).join(',') + ')');
        }
      }
    }
  }
  return { n, out, bitmap: getComputedStyle(hub).backgroundImage !== 'none', crisp: !!document.querySelector('.hb-medal, .hb-arc') };
})()`;

/* THE SAME CHECK AT THE WIDEST WORDS THE BARS SHOW: a two-digit XP percent beside a three-digit Level (Level 999 is about 22,700
   hunting hours on the 10-25 curve), on the same faces. The fixture's own value is luck (v0.2.57 went red when the curve moved it from
   "XP 0%" to "XP 11%"). The words are put back as they were. Page source, (0, eval). */
export const RING_WORDS_WIDEST = `(() => { const v = document.querySelector('.hb-hub .hb-xp-v'), l = document.querySelector('.hb-hub .hb-lv');
  if (!v || !l) return { err: 'no Level words' };
  const was = [v.textContent, l.textContent]; v.textContent = '99%'; l.textContent = '999';
  try { return (0, eval)(${JSON.stringify(RING_WORDS)}); } finally { v.textContent = was[0]; l.textContent = was[1]; }
})()`;
