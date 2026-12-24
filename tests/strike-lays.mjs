#!/usr/bin/env node
// tests/strike-lays.mjs — A SWING LANDS WHEN ITS DAMAGE SHOWS, IN EVERY FACING (tools/world-art/strike-lays.mjs).
//
//   node tests/strike-lays.mjs             the table against the shipped atlases
//   node tests/strike-lays.mjs --selftest  each check turned red by a planted fault
//
//   SL-1  every row names a drawn sprite, clip and facing, and only frames its source row has
//   SL-2  the shipped atlas plays that order: place i is the source's frame, for the hero and for its dye and weapon sheets
//   SL-3  a swing's order has a place 3 (the blow's), and what stands there is not the raised frame it was moved off:
//         the row either differs from the drawn order there or drops a broken frame
//   SL-4  a fall in FALLS ends lying: its corpse is as low as its neighbour's, never the standing body
//   SL-5  a flinch in FLINCHES shows no frame the row leaves out
// Exit 0 green · 1 red.
// ci-step: client-guards | Strike lays - every swing lands on its blow, no flinch draws a burst, every beast falls
// ci-run: node tests/strike-lays.mjs
// ci-run: node tools/mutant-gate.mjs node tests/strike-lays.mjs --selftest
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAYS, FLINCHES, FALLS, TIDY, dropSpecks } from '../tools/world-art/strike-lays.mjs';
import { decodePNG, crop } from '../tools/world-art/png.mjs';
import { openManifest, FACINGS } from '../src/data/world/art-budget.js';
import { CLIP_RULES } from '../src/hunt-view/clip-hook.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ART = join(ROOT, 'art/world'), OUT = join(ROOT, 'assets/world');
const eachRow = function* (table) { for (const [id, rows] of Object.entries(table)) for (const [d, v] of Object.entries(rows)) yield [id, d, v]; };

/* every drawn sheet a table row reaches: the sprite's own and the mask and weapon sheets that follow it */
function sheets() {
  const named = new Set([LAYS, FLINCHES, FALLS, TIDY].flatMap((t) => Object.keys(t))), out = [];
  for (const set of readdirSync(ART)) {
    if (!statSync(join(ART, set)).isDirectory() || !existsSync(join(OUT, `atlas-${set}.json`))) continue;
    for (const f of readdirSync(join(ART, set))) {
      if (!f.endsWith('.json') || f.startsWith('_')) continue;
      const sc = JSON.parse(readFileSync(join(ART, set, f), 'utf8')), of = sc.mask_of || sc.id;
      if (named.has(of) && sc.anims) out.push({ set, sc, of });
    }
  }
  return out;
}

export function check(T, book = sheets()) {
  const red = [];
  const own = new Map(book.filter((b) => !b.sc.mask_of).map((b) => [b.of, b.sc]));
  const count = (id, anim, d) => ((own.get(id) || { anims: [] }).anims.find((a) => a.name === anim) || { dirs: {} }).dirs[d] || 0;
  /* SL-1, SL-3 */
  for (const [table, anim] of [[T.LAYS, 'attack'], [T.FLINCHES, 'hit']]) for (const [id, d, row] of eachRow(table)) {
    const n = count(id, anim, d);
    if (!n) { red.push(`SL-1 ${id} ${anim}/${d}: no such drawn row`); continue; }
    if (!/^\d+$/.test(row) || [...row].some((k) => Number(k) >= n)) red.push(`SL-1 ${id} ${anim}/${d}: ${row} names a frame past its ${n}`);
    if (row === Array.from({ length: n }, (_, i) => i).join('')) red.push(`SL-3 ${id} ${anim}/${d}: ${row} is the drawn order, so the row does nothing`);
    if (anim === 'attack' && row.length <= CLIP_RULES.hitFrame) red.push(`SL-3 ${id} ${d}: ${row} has no blow place ${CLIP_RULES.hitFrame}`);
  }
  for (const [id, d, to] of eachRow(T.FALLS)) if (!count(id, 'death', d) || !count(id, 'death', to) || (T.FALLS[id][to] || to) !== to) red.push(`SL-1 ${id} death/${d}: falls as ${to}, which is not a drawn fall of its own`);
  /* SL-2, SL-4, SL-5: opaque pixels of the shipped frame against the source's (the lock moves colours, never the outline) */
  const pages = new Map(), man = new Map();
  for (const { set, sc, of } of book) {
    if (!man.has(set)) man.set(set, openManifest(JSON.parse(readFileSync(join(OUT, `atlas-${set}.json`), 'utf8'))));
    const m = man.get(set), s = m.sprites[sc.id], file = s.page > 1 ? m.pages[s.page - 2].image : m.image;
    if (!pages.has(file)) pages.set(file, decodePNG(readFileSync(join(OUT, file))));
    const atlas = pages.get(file), src = decodePNG(readFileSync(join(ART, set, sc.source))), [fw, fh] = s.frame;
    const at = new Map();
    let r = 0;
    for (const a of sc.anims) for (const d of FACINGS) if (a.dirs[d]) at.set(a.name + '/' + d, r++);
    const same = (rect, anim, d, k, tidy) => {
      let x = crop(src, k * fw, at.get(anim + '/' + d) * fh, fw, fh);
      const y = crop(atlas, rect[0], rect[1], fw, fh);
      if (tidy) x = dropSpecks({ ...x, data: x.data.map((v, i) => (i % 4 === 3 ? (v >= 128 ? 255 : 0) : v)) }, tidy);
      for (let i = 3; i < y.data.length; i += 4) if ((x.data[i] >= 128) !== (y.data[i] > 0)) return false;
      return true;
    };
    for (const [table, anim, code] of [[T.LAYS, 'attack', 'SL-2'], [T.FLINCHES, 'hit', 'SL-5']]) for (const [d, row] of Object.entries(table[of] || {})) {
      const rects = s.anims[anim] && s.anims[anim].dirs[d];
      if (!rects) continue;
      const tidy = anim === 'attack' && T.TIDY[of] && T.TIDY[of][d];
      if (rects.length !== row.length || rects.some((q, i) => !same(q, anim, d, Number(row[i]), tidy))) red.push(`${code} ${set}/${sc.id} ${anim}/${d}: the atlas does not play ${row} (node tools/world-art/build.mjs --set ${set})`);
    }
    for (const [d, to] of Object.entries(T.FALLS[of] || {})) {
      const lies = s.anims.corpse && s.anims.corpse.dirs[d];
      if (lies && !same(lies[0], 'corpse', to, 0)) red.push(`SL-4 ${set}/${sc.id} corpse/${d}: it does not lie as ${to}`);
    }
  }
  return red;
}

const real = { LAYS, FLINCHES, FALLS, TIDY };
if (process.argv.includes('--selftest')) {
  const book = sheets().filter((b) => ['the_burnmaster', 'dire_gray', 'camp_boar'].includes(b.of));
  const only = (t) => Object.fromEntries(Object.entries(t).filter(([id]) => book.some((b) => b.of === id)));
  const base = Object.fromEntries(Object.entries(real).map(([k, t]) => [k, only(t)]));
  const plant = (over) => ({ ...base, ...over });
  const cases = [
    ['nothing planted', base, null],
    ['a row for a sprite no one drew', plant({ LAYS: { ...base.LAYS, no_such: { s: '012345' } } }), 'SL-1'],
    ['a frame past the row', plant({ LAYS: { the_burnmaster: { ...base.LAYS.the_burnmaster, s: '123490' } } }), 'SL-1'],
    ['a row that is the drawn order', plant({ LAYS: { the_burnmaster: { ...base.LAYS.the_burnmaster, s: '012345' } } }), 'SL-3'],
    ['a swing with no blow place', plant({ LAYS: { the_burnmaster: { ...base.LAYS.the_burnmaster, s: '124' } } }), 'SL-3'],
    ['an order the atlas was not built to', plant({ LAYS: { the_burnmaster: { ...base.LAYS.the_burnmaster, s: '023140' } } }), 'SL-2'],
    ['a flinch showing the burst again', plant({ FLINCHES: { the_burnmaster: { ...base.FLINCHES.the_burnmaster, s: '01231' } } }), 'SL-5'],
    ['a fall as a facing that falls as another', plant({ FALLS: { dire_gray: { s: 'n', n: 'e' } } }), 'SL-1'],
    ['a wolf that lies as another facing than its table', plant({ FALLS: { dire_gray: { s: 'sw' } } }), 'SL-4'],
  ];
  let bad = 0;
  for (const [what, T, code] of cases) {
    const red = check(T, book), ok = code ? red.some((r) => r.startsWith(code)) : !red.length;
    if (!ok) bad++;
    console.log(`${ok ? '✓' : '✗'} ${what}${code ? ': ' + code : ''}${ok ? '' : ', got ' + (red[0] || 'green')}`);
  }
  process.exit(bad ? 1 : 0);
}
const red = check(real);
for (const r of red) console.log('✗ ' + r);
const n = (t) => [...eachRow(t)].length;
console.log(red.length ? `strike-lays: RED (${red.length})` : `strike-lays: green, ${n(LAYS)} swings, ${n(FLINCHES)} flinches and ${n(FALLS)} falls play as the table says`);
process.exit(red.length ? 1 : 0);
