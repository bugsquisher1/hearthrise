#!/usr/bin/env node
// ci-step: client-guards | Portrait frame - every creature portrait is its first idle frame facing front, standing, on its own sheet
// ci-run: node tests/portrait-frame.mjs
// ci-run: node tools/mutant-gate.mjs node tests/portrait-frame.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// tests/portrait-frame.mjs — EVERY CREATURE PORTRAIT STANDS AND FACES FRONT (lane/portrait-facing 2026-12-06).
//
// Tyler 12-06: Hunts enemy rows drew corpses (Muster Barrows), an empty shadow (Slake's Mudlark), backs
// (Pyre Field) and odd angles (Hask's Ford). Cause: an art import shipped a new manifest and a new sheet
// under one ?v=, the caches kept the old sheet, and new rects were read off it. Rules:
//   PF-1  portraitFrame(row) is idle facing PORTRAIT_DIR ('s'), frame 0, for every creature in MONSTERS
//         that a first-open set carries (aliases included); every such row HAS an idle south facing
//   PF-2  that frame is a standing body on the shipped sheet: opaque px at least 60 % of the same
//         creature's walk-south frame 0, height at least 75 % of it, and never pixel-equal to a fall's last or
//         corpse frame (no fall, no empty cell)
//   PF-3  a sheet's image URL carries its own pixel hash (art-budget.js sheetQuery / sheetPixels), so a
//         sheet can never be read with another build's rects; the manifest's hash is the sheet on disk
//   PF-4  what a page keeps of a creature (creature-sprite.js stillsOf: its idle clip, mid swing and corpse, cut from the sheet so the
//         sheet can go) draws, at every frame it names, the very frame of the sheet, each in a cell of its own
// Node only, no page.  --mutate proves each rule bites.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { openManifest } from '../src/data/world/art-budget.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const at = (p) => import(pathToFileURL(join(ROOT, p)).href);
const [{ FIRST_OPEN_SETS }, budget, { MONSTERS }, { HUNT_ART_ALIAS }, png, cs] = await Promise.all([
  at('src/data/world/atlas-sets.js'), at('src/data/world/art-budget.js'), at('src/data/monsters.js'), at('src/data/monster-art.js'),
  at('tools/world-art/png.mjs'), at('src/render/creature-sprite.js')]);

const sheets = new Map();
const sheet = (name) => {
  if (!sheets.has(name)) sheets.set(name, png.decodePNG(readFileSync(join(ROOT, budget.atlasPaths(name).image))));
  return sheets.get(name);
};
const frameOf = (img, [x, y], [w, h]) => {
  const c = png.crop(img, x, y, w, h);
  let n = 0, y0 = h, y1 = -1;
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (c.data[(yy * w + xx) * 4 + 3]) { n++; if (yy < y0) y0 = yy; y1 = yy; }
  return { n, h: y1 < 0 ? 0 : y1 - y0 + 1, key: createHash('sha1').update(c.data).digest('hex') };
};

export function run(o = {}) {
  const pick = o.portraitFrame || cs.portraitFrame;
  const query = o.sheetQuery || budget.sheetQuery;
  const fails = [], needs = [];
  const manifests = {};
  for (const set of FIRST_OPEN_SETS) manifests[set] = openManifest(JSON.parse(readFileSync(join(ROOT, budget.atlasPaths(set).manifest), 'utf8')));
  const by = new Map();
  for (const [set, m] of Object.entries(manifests)) for (const [id, row] of Object.entries(m.sprites || {})) {
    if (!by.has(id) && row.layer === 'unit' && row.anims && row.anims.idle) by.set(id, { set, row });
  }
  cs.withWorn(by, HUNT_ART_ALIAS);
  for (const [id, { row }] of by) {
    const drawn = new Map(), [w, h] = row.frame;
    const { image, row: kept } = (o.stillsOf || cs.stillsOf)({ createElement: () => ({ getContext: () => ({ drawImage: (_i, sx, sy, sw, sh, dx, dy) => drawn.set(dx + ',' + dy, [sx, sy].join()) }) }) }, 'sheet', row);
    let n = 0, wrong = 0;
    const same = (clip, pick) => { for (const [d, frames] of Object.entries((row.anims[clip] || { dirs: {} }).dirs)) pick(frames).forEach((f, i) => { n++; const at = kept.anims[clip].dirs[d][i]; if (!at || drawn.get(at.join()) !== f.join() || at[0] + w > image.width || at[1] + h > image.height) wrong++; }); };
    same('idle', (fs) => fs); same('attack', (fs) => fs.length ? [fs[Math.floor(fs.length / 2)]] : []); same('corpse', (fs) => fs.slice(0, 1));
    if (wrong || drawn.size !== n) fails.push(`PF-4 ${id}: ${wrong} of ${n} kept frames are not the sheet's own (${drawn.size} cells)`);
  }
  let checked = 0;
  for (const id of Object.keys(MONSTERS)) {
    const hit = by.get(id);
    if (!hit) continue;
    const { row, set } = hit;
    const want = row.anims.idle.dirs.s;
    if (!want || !want.length) { needs.push(id); fails.push(`PF-1 ${id}: no idle south facing (art need)`); continue; }
    const got = pick(row, cs.PORTRAIT_DIR);
    if (!got || got[0] !== want[0][0] || got[1] !== want[0][1]) { fails.push(`PF-1 ${id}: portrait frame ${JSON.stringify(got)} is not idle s[0] ${JSON.stringify(want[0])}`); continue; }
    const img = sheet(budget.sheetOf(set, row.page || 1));
    const f = frameOf(img, got, row.frame);
    const walk = row.anims.walk && (row.anims.walk.dirs.s || [])[0];
    if (walk) {
      const w = frameOf(img, walk, row.frame);
      if (f.n < 0.6 * w.n) fails.push(`PF-2 ${id}: portrait has ${f.n} opaque px, its walk south ${w.n} (empty or partial cell)`);
      if (f.h < 0.75 * w.h) fails.push(`PF-2 ${id}: portrait body ${f.h} px tall, its walk south ${w.h} (lying down)`);
    } else if (f.n < 150) fails.push(`PF-2 ${id}: portrait has ${f.n} opaque px`);
    for (const a of ['death', 'corpse']) for (const fr of Object.values((row.anims[a] || {}).dirs || {}).map((d) => d[d.length - 1])) {
      if (frameOf(img, fr, row.frame).key === f.key) { fails.push(`PF-2 ${id}: portrait is a ${a} frame`); break; }
    }
    checked++;
  }
  /* PF-3: the image key follows the sheet's pixels, and the manifest's hash is the sheet on disk */
  for (const [set, m] of Object.entries(manifests)) {
    for (const name of [m.set].concat((m.pages || []).map((_, i) => budget.sheetOf(m.set, i + 2)))) {
      const px = budget.sheetPixels(m, name);
      const img = sheet(name);
      const real = png.pixelHash(img);
      if (px !== real) fails.push(`PF-3 ${name}: manifest pixels ${px.slice(0, 12)} is not the sheet's ${real.slice(0, 12)} (rebuild the set)`);
      if (!query('X', px).includes(px.slice(0, 16))) fails.push(`PF-3 ${name}: image URL ${query('X', px)} does not carry its pixel hash`);
    }
    sheets.clear();
  }
  if (query('X', 'a'.repeat(64)) === query('X', 'b'.repeat(64))) fails.push('PF-3: two sheets of different pixels share one image URL');
  return { fails, needs, checked };
}

const MUTANTS = [
  ['the portrait picks the last idle frame', { portraitFrame: (row) => { const d = row.anims.idle.dirs.s; return d[d.length - 1]; } }],
  ['the portrait faces north', { portraitFrame: (row) => (row.anims.idle.dirs.n || row.anims.idle.dirs.s)[0] }],
  ['the portrait is the fall\'s last frame', { portraitFrame: (row) => { const d = row.anims.death ? Object.values(row.anims.death.dirs)[0] : row.anims.idle.dirs.s; return d[d.length - 1]; } }],
  ['a creature kept off its sheet names the sheet\'s own rects', { stillsOf: (doc, image, row) => ({ ...cs.stillsOf(doc, image, row), row }) }],
  ['the image URL drops the pixel hash', { sheetQuery: (v) => '?v=' + v }],
];

if (isMain(import.meta.url)) {
  if (process.argv.includes('--mutate')) {
    let missed = 0;
    for (const [name, o] of MUTANTS) {
      const r = run(o);
      console.log(`${r.fails.length ? 'caught' : 'MISSED'}  ${name} (${r.fails.length})`);
      if (!r.fails.length) missed++;
    }
    console.log(`portrait-frame --mutate: ${MUTANTS.length - missed}/${MUTANTS.length} caught`);
    process.exit(missed ? 1 : 0);
  }
  const r = run();
  for (const f of r.fails) console.log('✗ ' + f);
  console.log(`portrait-frame: ${r.checked} creature portraits checked, ${r.fails.length} red${r.needs.length ? ', art needs: ' + r.needs.join(', ') : ''}`);
  process.exit(r.fails.length ? 1 : 0);
}
