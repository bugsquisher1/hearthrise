#!/usr/bin/env node
// tools/world-art/import-spell-fx-2026-12-25.mjs - HITS, BOLTS AND MARKS DRAWN AGAIN (art cleanup, Tyler 2026-12-25).
//
// They were flat shapes beside the newer spells: a boss's blow was a plain yellow disc over the hero it struck, a wand's bolt a six-pixel dot.
// Same ids, so src/data/hunt-vfx.js picks them as before, and one new: fx_shield_blow, on what a Shield Bash strikes. Sources in art/world-src/gen-2026-12-25-icons/fx/<take>: a still and nine frames each
// (fx.json holds the words). A row picks frames in order; `out` more thin the last one away (import-weapon-fx-2026-12-24.mjs, which packs them).
// A clip that lit up whole for a frame, or drew a ring, leaves that frame out. Bolts point east: PROJECTILE turns them along their flight.
//
//   node tools/world-art/import-spell-fx-2026-12-25.mjs           write art/world/vfx/<id>.{png,json}
//   node tools/world-art/import-spell-fx-2026-12-25.mjs --check   exit 1 when a written source differs; write nothing
// Then: node tools/world-art/build.mjs --set vfx
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG } from './png.mjs';
import { packed, thinned } from './import-weapon-fx-2026-12-24.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'art', 'world-src', 'gen-2026-12-25-icons', 'fx'), DIR = join(ROOT, 'art', 'world', 'vfx');
const row = (take, frames, out, fps, note, o = {}) => ({ take, frames, out, fps, note, loop: false, sits: 'mid', ...o });

export const SPELL_FX = Object.freeze({
  fx_boss_impact: row('boss_blow-2', [0, 2, 3, 4, 5, 6, 7], 0, 14, "A boss's blow: three claw rips in a burst of splinters and stone."),
  fx_power_strike: row('power_strike-2', [0, 1, 2, 3, 4, 5, 6, 7], 0, 16, 'A heavy chop landing in sparks.'),
  fx_shield_blow: row('shield_blow-1', [0, 1, 2, 3, 4, 5], 0, 14, "A shield's slam: a cracked shock of pale steel."),
  fx_fire_rune_burst: row('fire_burst-3', [0, 1, 2, 3, 4, 5, 6, 7], 1, 12, 'A fireball bursts and leaves smoke.'),
  fx_frost_lance_shatter: row('frost_burst-3', [0, 1, 2, 3, 4, 5], 3, 12, 'A lance of ice breaks into shards.'),
  fx_wand_bolt_impact: row('wand_hit-1', [0, 1, 2, 3, 4, 5], 0, 16, "A wand's bolt breaks into blue lightning."),
  fx_staff_bolt_impact: row('staff_hit-3', [0, 1, 3, 4, 5, 6], 0, 16, "A staff's bolt breaks into thorns and leaves."),
  fx_hit_physical: row('claw_rake-3', [0, 1, 2, 3, 4], 2, 16, "A monster's blow: three claw marks."),
  fx_wand_bolt: row('wand_bolt-3', [0, 1, 8], 0, 12, 'A bolt of blue lightning, in flight.', { loop: true }),
  /* over the health bar and the target's caret, its tip pointing down at the head: the old one was a flat ring drawn across the bar */
  fx_hunters_mark: row('hunters_mark-3', [0, 1, 4, 5, 6, 7], 0, 6, "Hunter's Mark: a red arrowhead over the marked one.", { loop: true, sits: 'foot', gap: 9 }),
  fx_arcane_barrier: row('arcane_barrier-1', [0, 1, 2, 3, 4, 5, 6, 7, 8], 0, 8, 'A shield up: shards of blue glass round the hero.', { loop: true }),
  fx_hit_arcane: row('arcane_hit-1', [0, 1, 2, 3, 4, 5, 6], 0, 16, 'An arcane blow: a rune crack splits open.'),
  fx_cast_druid_motes: row('healer_cast-2', [0, 1, 2, 3, 4, 5, 6], 0, 10, "A healer's cast: leaves and blossoms rise.", { sits: 'foot' }),
  fx_loot_sparkle: row('loot_glint-1', [0, 1, 2, 3, 4, 5, 6], 0, 12, 'A find: a gold star and two glints.'),
  fx_staff_bolt: row('staff_bolt-3', [0, 1, 2], 0, 12, 'A thorn with its leaves, in flight.', { loop: true }),
});

const made = (id, r) => packed(id, thinned(r.frames.map((k) => decodePNG(readFileSync(join(SRC, r.take, k + '.png')))), r.out), {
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
