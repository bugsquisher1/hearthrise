#!/usr/bin/env node
// tools/world-art/import-weapon-fx-2026-12-24.mjs - THE NEW WEAPONS' SPELL EFFECTS: Grimoire, Javelin and Shield, Chain Scythe.
//
// Sources in art/world-src/gen-2026-12-24-fx/raw: PixelLab clips, a sheet and its frame list each (prompts beside them, spend in ledger.json).
// A row picks a clip's frames in order. `out` more frames thin its last one out by an ordered 4 x 4 set, so a clip that ends on a whole
// picture never blinks off. Every frame shares the union box of its opaque pixels; pixels are never scaled. build.mjs locks them to the palette.
// The clips drew the Grimoire's ink edged in violet, which the palette does not hold (the snap made it frost blue): BLOOD puts it on the cloth and
// blood ramps by its lightness, the red of the Grimoire hero's robe.
//   sits   the anchor: 'mid' the middle (a blow on the chest), 'foot' the bottom edge (over a head, or on the ground at the feet)
//
//   node tools/world-art/import-weapon-fx-2026-12-24.mjs           write art/world/vfx/<id>.{png,json}
//   node tools/world-art/import-weapon-fx-2026-12-24.mjs --check   exit 1 when a written source differs; write nothing
// Then: node tools/world-art/build.mjs --set vfx
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, decodePNG, encodePNG, blit, crop } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'art', 'world-src', 'gen-2026-12-24-fx', 'raw'), DIR = join(ROOT, 'art', 'world', 'vfx');
const row = (file, frames, out, sits, note) => ({ file, frames, out, sits, note });

export const WEAPON_FX = Object.freeze({
  fx_ink_lash: row('ink_lash-p', [0, 1, 2, 3, 4, 5, 6], 0, 'mid', 'Ink Lash: a whip of ink cracks and splashes.'),
  fx_unwrite: row('unwrite-t2', [0, 1, 2, 3, 4], 2, 'mid', 'Unwrite: a ring of runes goes black and breaks.'),
  fx_slow_rot: row('slow_rot-t1', [0, 1, 3, 4, 5, 6, 7, 8], 0, 'mid', 'Slow Rot: green wisps out of black ink.'),
  fx_turn_the_page: row('turn_the_page-t2', [0, 1, 2, 3, 4, 5], 1, 'mid', 'Turn the Page: torn pages whirl outward.'),
  fx_kindling_page: row('kindling_page-t3', [0, 1, 2, 3, 4, 5, 6, 7], 0, 'mid', 'Kindling Page: a page burns away.'),
  fx_blood_ledger: row('blood_ledger-t1', [0, 1, 2, 4, 5, 6], 2, 'foot', 'Blood Ledger: blood runs into an open book.'),
  fx_last_page: row('last_page-t1', [0, 1, 2, 3, 4, 5, 6, 7], 0, 'mid', 'Last Page: a skull page bursts in ink.'),
  fx_pinning_throw: row('pinning_throw-t2', [0, 1, 2, 3], 3, 'mid', 'Pinning Throw: a javelin in a burst of ice.'),
  fx_impale: row('impale-t2', [0, 1, 2, 3], 2, 'mid', 'Impale: a level thrust and its streak.'),
  fx_spear_volley: row('spear_volley-t1', [0, 1, 2, 3, 4], 2, 'mid', 'Volley of Spears: three javelins strike the ground.'),
  fx_hunters_resolve: row('hunters_resolve-t2', [0, 1, 2, 3, 4], 2, 'mid', "Hunter's Resolve: a strike that gives leaves of healing."),
  fx_finishing_throw: row('finishing_throw-t2', [0, 1, 2, 3, 4, 5, 6], 0, 'mid', 'Finishing Throw: a gold star of an impact.'),
  fx_barbed_spear: row('barbed_spear-t2', [0, 1, 2, 3, 4], 2, 'mid', 'Barbed Spear: hooks and blood.'),
  fx_shield_brace: row('shield_brace-t2', [0, 1, 2, 3, 4, 5, 6, 7], 0, 'mid', 'Shield Brace: a shield, then its gold ring.'),
  fx_hold_ground: row('hold_ground-t2', [0, 1, 2, 3, 4, 5, 6], 1, 'foot', 'Hold Ground: stone slabs rise round the feet.'),
  fx_scythe_cut: row('scythe_cut-t2', [0, 1, 2, 3, 4], 0, 'mid', "The Chain Scythe's cut: a steel crescent."),
  fx_long_cut: row('long_cut-t1', [0, 1, 2, 3, 4, 5, 6], 0, 'mid', 'Long Cut: a wide pale slash trailing shadow.'),
  fx_shackle: row('shackle-t2', [0, 1, 2, 3, 4, 5], 2, 'mid', 'Shackle: chains pull tight and lock.'),
  fx_gather_in: row('gather_in-t2', [0, 1, 2, 3, 4, 6], 2, 'foot', 'Gather In: a sheaf of wheat shines.'),
  fx_tangle: row('tangle-t2', [0, 1, 2, 3, 6, 7], 2, 'foot', 'Tangle: a chain coils round its hook.'),
  fx_last_sheaf: row('last_sheaf-t2', [0, 1, 2, 3, 4, 5], 2, 'foot', 'Last Sheaf: a shield woven of wheat.'),
});
const FPS = 12, ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const BLOOD = [[70, [0x3e, 0x12, 0x16]], [110, [0x5e, 0x1a, 0x1f]], [150, [0x8e, 0x1f, 0x1f]], [215, [0xc2, 0x3a, 0x2a]], [256, [0xe6, 0xdc, 0xbc]]];
const INK = new Set(['ink_lash-p', 'unwrite-t2', 'turn_the_page-t2', 'last_page-t1']);
/* a violet or blue pixel (its blue clearly over its green), by its brightest channel */
function bloodied(im) {
  const d = im.data;
  for (let i = 0; i < d.length; i += 4) { const top = Math.max(d[i], d[i + 1], d[i + 2]); if (d[i + 3] && d[i + 2] - d[i + 1] > 24 && top > 45) d.set(BLOOD.find(([to]) => (d[i + 1] > 170 ? 255 : Math.min(214, top)) < to)[1], i); }
  return im;
}
const solid = (im, i) => im.data[i * 4 + 3] >= 128;

function framesOf(r) {
  const sheet = decodePNG(readFileSync(join(SRC, r.file + '.png')));
  if (INK.has(r.file)) bloodied(sheet);
  const all = JSON.parse(readFileSync(join(SRC, r.file + '.json'), 'utf8')).frames.map((f) => f.frame);
  return thinned(r.frames.map((k) => crop(sheet, all[k].x, all[k].y, all[k].w, all[k].h)), r.out);
}

/** `ims` and `out` more frames that thin the last one away. */
export function thinned(ims, out) {
  const last = ims[ims.length - 1], all = ims.slice();
  for (let k = 1; k <= out; k++) {
    const im = crop(last, 0, 0, last.width, last.height), left = 16 * (1 - k / (out + 1));
    for (let i = 0; i < im.width * im.height; i++) if (ORDER[((i / im.width | 0) % 4) * 4 + (i % im.width) % 4] >= left) im.data.fill(0, i * 4, i * 4 + 4);
    all.push(im);
  }
  return all;
}

/** One sprite's sheet and sidecar, from its frames in order (`ims`), cut to the box they share. `o`: { sits, drawn, notes, fps, loop,
    gap: empty rows under a 'foot' one, so it stands clear of what it is over, middle: the point of the frames the body's chest is at }. */
export function packed(id, ims, o) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (const im of ims) for (let i = 0; i < im.width * im.height; i++) if (solid(im, i)) { const x = i % im.width, y = (i / im.width) | 0; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  if (x1 < 0) throw new Error(id + ': every frame is empty');
  const w = x1 - x0 + 1, tall = y1 - y0 + 1, h = tall + (o.gap || 0), sheet = createImage(w * ims.length, h);
  ims.forEach((im, i) => blit(sheet, im, x0, y0, w, tall, i * w, 0));
  const side = {
    id, class: 'vfx', style: 's1', drawn: o.drawn, material: 'light', source: id + '.png',
    frame: [w, h], anchor_px: o.middle ? [o.middle[0] - x0, o.middle[1] - y0] : [Math.floor(w / 2), o.sits === 'foot' ? h - 1 : Math.floor(h / 2)], footprint: [1, 1], blend: 'over',
    anims: [{ name: 'play', fps: o.fps, loop: o.loop, dirs: { s: ims.length } }],
    notes: o.notes,
  };
  return { png: encodePNG(sheet), json: JSON.stringify(side, null, 2) + '\n' };
}

export const made = (id, r) => packed(id, framesOf(r), { sits: r.sits, fps: FPS, loop: false, drawn: 'tools/world-art/import-weapon-fx-2026-12-24.mjs',
  notes: r.note + ' PixelLab, art/world-src/gen-2026-12-24-fx/raw/' + r.file + ', imported by tools/world-art/import-weapon-fx-2026-12-24.mjs: pixels unscaled.' });

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check'), drift = [];
  for (const [id, r] of Object.entries(WEAPON_FX)) {
    const m = made(id, r), png = join(DIR, id + '.png'), json = join(DIR, id + '.json');
    if (!check) { writeFileSync(png, m.png); writeFileSync(json, m.json); continue; }
    let same = false;
    try { same = readFileSync(json, 'utf8').replace(/\r\n/g, '\n') === m.json && Buffer.compare(readFileSync(png), m.png) === 0; } catch { same = false; }
    if (!same) drift.push(id);
  }
  if (drift.length) { console.error('import-weapon-fx: differs from a fresh import: ' + drift.join(', ')); process.exit(1); }
  console.log('import-weapon-fx: ' + Object.keys(WEAPON_FX).length + ' sprites ' + (check ? 'match' : 'written'));
}
