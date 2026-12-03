#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/shelf-icons.mjs — TWO WEARABLES ON ONE SHELF NEVER WEAR ONE PICTURE (QA pass 13, lane/qa13-orphans)
//
//   node tests/shelf-icons.mjs             every shelf's wearables read apart at 1x
//   node tests/shelf-icons.mjs --report    the closest pairs on each shelf, for the Art Director
//   node tests/shelf-icons.mjs --selftest  planted twins (the old jasper re-cut, a byte copy) are caught; the shipped shelf is silent
//
// ci-step: client-guards-2 | Shelf icons - two wearables the Shop or one ground's loot shows side by side never read as one picture
// ci-run: node tests/shelf-icons.mjs
// ci-run: node tools/mutant-gate.mjs node tests/shelf-icons.mjs --selftest
//
// QA pass 13 met two rings in the Shop that looked like one: the Seam Jasper Band was the Banded Signet with only its darkest inner
// band re-cut (tools/world-art/jewelry-icons.mjs PLAINS), 88 pixels apart and all of them shadow tones. tests/pixel-icons.mjs only
// refuses byte-identical files, so a scripted re-dye that moved a few dark pixels passed it. This guard measures what a player sees:
// for two 32x32 icons, the sum over pixels of the RGB distance (a pixel one icon draws and the other leaves clear counts 255). Two
// wearables (an ITEMS row with an equip slot, ammo aside) on ONE SHELF must sit at least MIN_APART apart. A shelf is where a player
// sees items side by side and picks one:
//   the Shop        every gear row its tabs list (src/data/supply-basics.js SUPPLY_SHOP_OFFERS, kind gear)
//   a ground's loot every wearable an open ground's monsters and base rows drop (src/data/hunt-grounds.js OPEN_GROUNDS, monstersOn)
// A tier ladder's rungs (Yew, Runewood and Duskwood crossbows) are re-dyes too and some sit closer than MIN_APART, but no shelf shows
// two of them; when one does, this guard names it.
//
// MIN_APART: the Banded Signet and the old Seam Jasper Band measured 4,291 (one picture to a player); the closest pair on any shelf
// once the jasper band was re-cut is that same pair at 13,734 (the next, Copper and Fang Studs, 32,518). 8,000 sits between.
//
// mutant-anchors: tools/world-art/jewelry-icons.mjs assets/icons-bundle/pixel/items/ src/data/supply-basics.js src/data/hunt-grounds.js
// Exit: 0 green · 1 a finding · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG } from '../tools/world-art/png.mjs';
import { ITEMS } from '../src/data/items.js';
import { MONSTERS } from '../src/data/monsters.js';
import { SUPPLY_SHOP_OFFERS } from '../src/data/supply-basics.js';
import { OPEN_GROUNDS, monstersOn } from '../src/data/hunt-grounds.js';
import { isMain } from './_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'items');
export const MIN_APART = 8000;

const wearable = (id) => Boolean(ITEMS[id] && ITEMS[id].slot && ITEMS[id].slot !== 'ammo');

/** Every shelf: { name, ids } with its wearables only, each id once. */
export function shelves() {
  const out = [{ name: 'the Shop', ids: [...new Set(SUPPLY_SHOP_OFFERS.filter((s) => s.kind === 'gear').map((s) => s.item))].filter(wearable) }];
  for (const [gid, g] of Object.entries(OPEN_GROUNDS)) {
    const ids = new Set();
    for (const m of monstersOn(g)) for (const d of (MONSTERS[m] && MONSTERS[m].drops) || []) ids.add(d.id);
    for (const d of g.drops || []) ids.add(d.id || d.item);
    out.push({ name: gid + "'s loot", ids: [...ids].filter(wearable) });
  }
  return out;
}

/** How far apart two decoded icons read: summed RGB distance, a pixel only one draws counting 255. */
export function apart(a, b) {
  let s = 0;
  for (let p = 0; p < a.length; p += 4) {
    if (!a[p + 3] && !b[p + 3]) continue;
    if (!a[p + 3] || !b[p + 3]) { s += 255; continue; }
    s += Math.hypot(a[p] - b[p], a[p + 1] - b[p + 1], a[p + 2] - b[p + 2]);
  }
  return Math.round(s);
}

/** Every pair on a shelf closer than `min`, with `read(id)` the icon's RGBA. */
export function findings(list, read, min = MIN_APART) {
  const out = [];
  for (const { name, ids } of list) {
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const d = apart(read(ids[i]), read(ids[j]));
      if (d < min) out.push({ shelf: name, a: ids[i], b: ids[j], d });
    }
  }
  return out;
}

const cache = new Map();
const readIcon = (id) => {
  if (!cache.has(id)) cache.set(id, decodePNG(readFileSync(join(DIR, id + '.png'))).data);
  return cache.get(id);
};

/** --selftest: each planted twin on the real Shop shelf must be caught naming its pair; the shipped shelf stays silent. */
function selftest() {
  const shop = shelves().slice(0, 1);
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  /* the Seam Jasper Band as QA pass 13 met it: the signet with only its inner band re-cut */
  const oldCut = { '#1a2c44': '#553a26', '#17141a': '#2a1c14' };
  const recut = (data, cut) => {
    const d = Uint8Array.from(data);
    for (let p = 0; p < d.length; p += 4) {
      if (!d[p + 3]) continue;
      const h = '#' + [0, 1, 2].map((j) => d[p + j].toString(16).padStart(2, '0')).join('');
      if (cut[h]) [d[p], d[p + 1], d[p + 2]] = hex(cut[h]);
    }
    return d;
  };
  const planted = {
    'old jasper re-cut': (id) => (id === 'seam_jasper_band' ? recut(readIcon('banded_signet'), oldCut) : readIcon(id)),
    'byte twin': (id) => (id === 'copper_studs' ? readIcon('fang_studs') : readIcon(id)),
  };
  const want = { 'old jasper re-cut': ['banded_signet', 'seam_jasper_band'], 'byte twin': ['copper_studs', 'fang_studs'] };
  let escaped = 0;
  for (const [name, read] of Object.entries(planted)) {
    const hit = findings(shop, read).some((f) => [f.a, f.b].sort().join() === want[name].slice().sort().join());
    console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + name);
    if (!hit) escaped++;
  }
  const clean = findings(shop, readIcon).length === 0;
  console.log('  ' + (clean ? 'silent ' : 'NOISY  ') + ' the shipped Shop shelf');
  return escaped === 0 && clean;
}

if (isMain(import.meta.url) && process.argv.includes('--selftest')) {
  let ok = false;
  try { ok = selftest(); } catch (e) { console.error('shelf-icons --selftest: harness: ' + (e && e.stack || e)); process.exit(2); }
  console.log('shelf-icons --selftest: ' + (ok ? 'every planted twin caught' : 'a twin escaped or the shelf is noisy'));
  process.exit(ok ? 0 : 1);
}

if (isMain(import.meta.url)) {
  let list, bad;
  try {
    list = shelves();
    if (!list[0].ids.includes('banded_signet') || !list[0].ids.includes('seam_jasper_band')) throw new Error('the Shop no longer lists both rings this guard was cut for: re-read its subject');
    bad = findings(list, readIcon);
  } catch (e) { console.error('shelf-icons: harness: ' + (e && e.stack || e)); process.exit(2); }
  if (process.argv.includes('--report')) {
    for (const s of list) {
      const near = findings([s], readIcon, Infinity).sort((x, y) => x.d - y.d).slice(0, 3);
      if (near.length) console.log(s.name.padEnd(28), near.map((f) => f.a + '/' + f.b + ' ' + f.d).join('  '));
    }
  }
  if (bad.length) {
    for (const f of bad) console.error('  ✗ ' + f.shelf + ': ' + f.a + ' and ' + f.b + ' read as one icon (' + f.d + ' apart, need ' + MIN_APART + ')');
    process.exit(1);
  }
  console.log('shelf-icons: ' + list.length + ' shelves, every two wearables on one read apart (>= ' + MIN_APART + ')');
}
