#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/supply-icons-whole.mjs — THE FOOD AND DRINK OF THE ACTION BAR ARE DRAWN WHOLE (?ui=iron: src/styles/iron-hud.css .hi-sup-ico)
// (Tyler 2026-12-30, a new player's bar with a cup cut by its own square: "this icon seems to be cut off").
//
//   node tests/supply-icons-whole.mjs [--mutate] [--shots DIR]
//
//   SI-1  every drawn pixel of a supply lies inside its square, for each food and drink of the game: carried, bought in the Shop with its tag over it, and
//         bought by a player whose screen has not reached that tag yet (First Steps' `tools`)
// Exit: 0 green · 1 a rule failed · 2 harness error.
// Both at Windows' 100 % and 150 %.
// ci-step: in-page-45 | A supply's icon is whole in its square on the Action Bar
// ci-run: node tests/supply-icons-whole.mjs
// ci-run: node tools/mutant-gate.mjs node tests/supply-icons-whole.mjs --mutate
// mutant-anchors: src/styles/iron-hud.css
// ════════════════════════════════════════════════════════════════════════
import { wait, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { ITEMS } from '../src/data/items.js';
import { PIXEL_DIR, fileFor } from '../src/data/item-art.js';

const CSS = 'src/styles/iron-hud.css';
const IRON = (p) => p.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
/* the drawings, one of each: what a hero can eat or drink */
const ART = [...new Set(Object.keys(ITEMS).filter((id) => ITEMS[id].heals || ITEMS[id].mana || /_juice$/.test(id)).map((id) => PIXEL_DIR + fileFor(id)))];

/* the drawn part of `src`, in screen px, against the square's room, in the state the classes give it */
const LOST = async (list) => {
  const box = /** @type {HTMLElement} */ (document.querySelector('.hi-sup:not(.is-empty)')), ico = box.querySelector('.hi-sup-ico'), root = document.documentElement, out = [];
  for (const src of list) {
    const img = new Image(); img.src = src; await img.decode();
    const w = img.naturalWidth, h = img.naturalHeight, c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, w, h).data; let l = w, r = -1, t = h, b = -1;
    for (let i = 3; i < px.length; i += 4) if (px[i] > 40) { const x = ((i - 3) / 4) % w, y = Math.floor((i - 3) / 4 / w); l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    ico.replaceChildren(img); img.style.setProperty('--hi-ax', String(w - 1 - l - r)); img.style.setProperty('--hi-ay', String(h - 1 - t - b));
    for (const [name, shop, later] of [['carried', false, ''], ['in the Shop', true, ''], ['in the Shop, no tag yet', true, 'tools']]) {
      box.classList.toggle('is-shop', /** @type {boolean} */ (shop)); root.setAttribute('data-later', /** @type {string} */ (later));
      const at = img.getBoundingClientRect(), room = ico.getBoundingClientRect(), k = at.width / w;
      const past = Math.max(room.left - (at.left + l * k), at.left + (r + 1) * k - room.right, room.top - (at.top + t * k), at.top + (b + 1) * k - room.bottom);
      if (past > 0.6) out.push(src.split('/').pop() + ' ' + name + ' ' + past.toFixed(1) + ' px');
    }
  }
  return out;
};

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, async () => (ART.length < 8 ? ['SI-1 CONTROL: only ' + ART.length + ' drawings'] : []), async ({ fails, open, shot }) => {
    for (const scale of [1, 1.5]) {   // Windows' 100 and 150 %: the square and the drawing are other sizes there
      const at = await open({ viewport: { width: Math.round(1911 / scale), height: Math.round(936 / scale) }, scale, before: IRON });
      if (!(await wait(at.page, () => !!document.querySelector('.hi-sup:not(.is-empty) .hi-sup-ico > img')))) { fails.push('SI-1 no supply on the Action Bar'); await at.ctx.close(); continue; }
      await shot(at.page, 'supplies-' + scale);
      const lost = await at.page.evaluate(LOST, ART);
      if (lost.length) fails.push('SI-1 ' + lost.length + ' cut by their square at ' + scale * 100 + '%: ' + lost.slice(0, 6).join(' | '));
      await at.ctx.close();
    }
  });
}

const MUTANTS = [
  ['SI-1 the drawing at two to one', CSS, '--hi-ico: round(down, calc(var(--hi-sup) - 3.5px), var(--icon-step));', '--hi-ico: 64px;'],
  ['SI-1 pushed down for a tag that is not there', CSS, ':root[data-ui="iron"]:not([data-later~="tools"]) .hi-sup.is-shop > .hi-sup-ico { top: 14px; }', ':root[data-ui="iron"] .hi-sup.is-shop > .hi-sup-ico { top: 14px; }'],
];

const g = { guard: 'tests/supply-icons-whole.mjs', green: ART.length + ' food and drink drawings, each whole in its square', pure: async () => [], checks, mutants: MUTANTS, companion: {}, judges: {} };
(process.argv.includes('--mutate') ? mutate(g) : plain(g)).then((code) => process.exit(code));
