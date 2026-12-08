#!/usr/bin/env node
// tools/world-art/import-hit-fx-2026-12-07.mjs — COMBAT IMPACT EFFECTS (Tyler's visual program #3, lane/art-gen-2026-12-05).
//
// Day-3 hit sparks (PixelLab subscription generations, 3 frames each, picks in art/world-src/gen-2026-12-05/d3/picks)
// and two day-4 vfx_workbench effects (free: art/world-src/gen-2026-12-05/d4/vfx) as art/world/vfx sources:
//   fx_hit_<type>     a struck body's spark by damage type: physical, fire, frost, poison, holy, arcane, water, crit
//   fx_boss_impact    a boss's blow landing: a ring and rays, 4 frames (the 5th rendered empty and is dropped)
//   fx_weapon_trail   a melee swing's crescent, 4 frames
// Pixels are never scaled: each frame is laid side by side at its own size. Drawn `over`, so the outline stays dark on
// any floor. build.mjs locks every source to the palette.
//
//   node tools/world-art/import-hit-fx-2026-12-07.mjs           write the sources
//   node tools/world-art/import-hit-fx-2026-12-07.mjs --check   exit 1 when a written source differs
// Then: node tools/world-art/build.mjs --set vfx
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, decodePNG, encodePNG, blit, crop, pixelHash } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'art', 'world-src', 'gen-2026-12-05');
const OUT = join(ROOT, 'art', 'world', 'vfx');
const FPS = 20;

export const HIT_TYPES = Object.freeze(['physical', 'fire', 'frost', 'poison', 'holy', 'arcane', 'water', 'crit']);

const strip = (frames) => {
  const w = frames[0].width, h = frames[0].height, img = createImage(w * frames.length, h);
  frames.forEach((f, i) => blit(img, f, 0, 0, w, h, i * w, 0));
  return img;
};
/* a workbench sheet: `cols` x `rows` cells of w x h, the first n kept */
const cells = (img, w, h, cols, n) => Array.from({ length: n }, (_, i) => crop(img, (i % cols) * w, Math.floor(i / cols) * h, w, h));

function build() {
  const out = [];
  for (const t of HIT_TYPES) {
    const frames = [1, 2, 3].map((k) => decodePNG(readFileSync(join(SRC, 'd3', 'picks', `hit_${t}_f${k}.png`))));
    out.push({ id: `fx_hit_${t}`, img: strip(frames), w: frames[0].width, h: frames[0].height, n: 3,
      note: `Day-3 PixelLab hit spark (${t}), three frames as generated (art/world-src/gen-2026-12-05/d3/picks).` });
  }
  const boss = decodePNG(readFileSync(join(SRC, 'd4', 'vfx', 'hr-boss-impact.png')));
  out.push({ id: 'fx_boss_impact', img: strip(cells(boss, 48, 48, 3, 4)), w: 48, h: 48, n: 4, note: 'PixelLab vfx_workbench impact_burst, 48 px, torch ramp (effect 7ab93015).' });
  const trail = decodePNG(readFileSync(join(SRC, 'd4', 'vfx', 'hr-weapon-trail.png')));
  out.push({ id: 'fx_weapon_trail', img: strip(cells(trail, 40, 36, 3, 4)), w: 40, h: 36, n: 4, note: 'PixelLab vfx_workbench slash_arc, steel and bone ramp (effect e39cc82d).' });
  return out.map((s) => ({ ...s, sidecar: {
    id: s.id, class: 'vfx', style: 's1', drawn: 'tools/world-art/import-hit-fx-2026-12-07.mjs', material: 'light', source: `${s.id}.png`, frame: [s.w, s.h],
    anchor_px: [Math.floor(s.w / 2), Math.floor(s.h / 2)], footprint: [1, 1], blend: 'over',
    anims: [{ name: 'play', fps: FPS, loop: false, dirs: { s: s.n } }],
    notes: s.note + ' Imported by tools/world-art/import-hit-fx-2026-12-07.mjs: pixels unscaled.',
  } }));
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check');
  let bad = 0;
  for (const s of build()) {
    const png = join(OUT, `${s.id}.png`), js = join(OUT, `${s.id}.json`), text = JSON.stringify(s.sidecar, null, 2) + '\n';
    if (check) {
      const same = existsSync(png) && pixelHash(decodePNG(readFileSync(png))) === pixelHash(s.img) && existsSync(js) && readFileSync(js, 'utf8') === text;
      if (!same) { bad++; console.log('  ✗ drift', s.id); }
      continue;
    }
    writeFileSync(png, encodePNG(s.img)); writeFileSync(js, text);
    console.log('  ✓ vfx/' + s.id, s.w + 'x' + s.h, 'x' + s.n);
  }
  process.exit(bad ? 1 : 0);
}
