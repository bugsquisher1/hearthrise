#!/usr/bin/env node
// tools/world-art/import-spell-fx-2026-12-25.mjs - HITS, BOLTS AND MARKS DRAWN AGAIN (art cleanup, Tyler 2026-12-25).
//
// They were flat shapes beside the newer spells: a boss's blow was a plain yellow disc over the hero it struck, a wand's bolt a six-pixel dot.
// Same ids, so src/data/hunt-vfx.js picks them as before. Shield Bash, the shield that is up and Hunter's Mark are house-fx.mjs's. Sources in art/world-src/gen-2026-12-25-icons/fx/<take>: a still and nine frames each
// (fx.json holds the words). A row picks frames in order; `out` more thin the last one away (import-weapon-fx-2026-12-24.mjs, which packs them).
// A clip that lit up whole for a frame, or drew a ring, leaves that frame out. `open`: a blow that lands on the whole party at once never hides them (opened()). Bolts point east: PROJECTILE turns them along their flight.
//
//   node tools/world-art/import-spell-fx-2026-12-25.mjs           write art/world/vfx/<id>.{png,json}
//   node tools/world-art/import-spell-fx-2026-12-25.mjs --check   exit 1 when a written source differs; write nothing
// Then: node tools/world-art/build.mjs --set vfx
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cloneImage, decodePNG } from './png.mjs';
import { packed, thinned } from './import-weapon-fx-2026-12-24.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'art', 'world-src', 'gen-2026-12-25-icons', 'fx'), DIR = join(ROOT, 'art', 'world', 'vfx');
const row = (take, frames, out, fps, note, o = {}) => ({ take, frames, out, fps, note, loop: false, sits: 'mid', ...o });

export const SPELL_FX = Object.freeze({
  fx_boss_impact: row('boss_blow-2', [0, 2, 3, 4, 5, 6, 7], 0, 14, "A boss's blow: three claw rips, splinters and stone flying out round the one it struck.", { open: [17, 21] }),
  fx_power_strike: row('power_strike-2', [0, 1, 2, 3, 4, 5, 6, 7], 0, 16, 'A heavy chop landing in sparks.'),
  fx_fire_rune_burst: row('fire_burst-3', [0, 1, 2, 3, 4, 5, 6, 7], 1, 12, 'A fireball bursts and leaves smoke.'),
  fx_frost_lance_shatter: row('frost_burst-3', [5, 6, 7, 8], 2, 12, 'A lance of ice breaks into shards; its first five frames were half as strong again as Fireball and are left out.'),
  fx_wand_bolt_impact: row('wand_hit-1', [0, 1, 2, 3, 4, 5], 0, 16, "A wand's bolt breaks into blue lightning."),
  fx_staff_bolt_impact: row('staff_hit-3', [0, 1, 3, 4, 5, 6], 0, 16, "A staff's bolt breaks into thorns and leaves."),
  fx_hit_physical: row('claw_rake-3', [0, 1, 2, 3, 4], 2, 16, "A monster's blow: three claw marks."),
  fx_wand_bolt: row('wand_bolt-3', [0, 1, 8], 0, 12, 'A bolt of blue lightning, in flight.', { loop: true }),
  fx_hit_arcane: row('arcane_hit-1', [0, 1, 2, 3, 4, 5, 6], 0, 16, 'An arcane blow: a rune crack splits open.'),
  fx_cast_druid_motes: row('healer_cast-2', [0, 1, 2, 3, 4, 5, 6], 0, 10, "A healer's cast: leaves and blossoms rise.", { sits: 'foot' }),
  fx_loot_sparkle: row('loot_glint-1', [0, 1, 2, 3, 4, 5, 6], 0, 12, 'A find: a gold star and two glints.'),
  fx_staff_bolt: row('staff_bolt-3', [0, 1, 2], 0, 12, 'A thorn with its leaves, in flight.', { loop: true }),
});

/* The blood red of a claw's rip, and what edges one: bone on the side the light comes from (up and left), near black on the other. */
const isRip = (d, i) => d[i + 3] > 0 && d[i] > 50 && d[i] > 1.7 * d[i + 1] && d[i] > 1.7 * d[i + 2];
const LIT = [230, 220, 188, 255], SHADE = [35, 12, 16, 255];

/** A frame with the burst's bright middle cut away: inside an ellipse of `half` ([across, down] px from the middle, a hero's own size) only the rips stay,
 *  edged, so the hero shows between them; outside it everything stays. */
function opened(im, [rx, ry]) {
  const { width: w, height: h } = im, o = cloneImage(im), at = (x, y) => (y * w + x) * 4;
  const rip = (x, y) => x >= 0 && y >= 0 && x < w && y < h && isRip(im.data, at(x, y));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (Math.hypot((x - (w - 1) / 2) / rx, (y - (h - 1) / 2) / ry) >= 1 || rip(x, y)) continue;
    o.data.set(rip(x, y + 1) || rip(x + 1, y) ? LIT : rip(x, y - 1) || rip(x - 1, y) ? SHADE : [0, 0, 0, 0], at(x, y));
  }
  return o;
}

const frame = (r, k) => { const im = decodePNG(readFileSync(join(SRC, r.take, k + '.png'))); return r.open ? opened(im, r.open) : im; };
const made = (id, r) => packed(id, thinned(r.frames.map((k) => frame(r, k)), r.out), {
  sits: r.sits, gap: r.gap, fps: r.fps, loop: r.loop, drawn: 'tools/world-art/import-spell-fx-2026-12-25.mjs',
  notes: r.note + ' PixelLab, art/world-src/gen-2026-12-25-icons/fx/' + r.take + ', imported by tools/world-art/import-spell-fx-2026-12-25.mjs: pixels unscaled.',
});

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check'), drift = [];
  for (const [id, r] of Object.entries(SPELL_FX)) {
    const m = made(id, r), png = join(DIR, id + '.png'), json = join(DIR, id + '.json');
    if (!check) { writeFileSync(png, m.png); writeFileSync(json, m.json); continue; }
    let same = false;
    try { same = readFileSync(json, 'utf8').replace(/\r\n/g, '\n') === m.json && Buffer.compare(readFileSync(png), m.png) === 0; } catch { same = false; }
    if (!same) drift.push(id);
  }
  if (drift.length) { console.error('import-spell-fx: differs from a fresh import: ' + drift.join(', ')); process.exit(1); }
  console.log('import-spell-fx: ' + Object.keys(SPELL_FX).length + ' sprites ' + (check ? 'match' : 'written'));
}
