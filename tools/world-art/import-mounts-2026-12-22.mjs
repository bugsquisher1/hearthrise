#!/usr/bin/env node
// tools/world-art/import-mounts-2026-12-22.mjs — THE FOUR TOWN MOUNTS (owner, 2026-12-14: mounts are cheap, town only, only while moving).
// The bodies are lane/art-gen-2026-12-14's bare walks (mounts2/<animal>/clean/walk, saddled, no rider, 8 facings; its frame 0 is the still
// the walk was drawn from, so frames 1-8 are the cycle), kept as one sheet an animal in art/world-src/gen-2026-12-14/mounts/. No generation.
//
//   node tools/world-art/import-mounts-2026-12-22.mjs           write art/world/mounts/* and src/data/world/mount-seats.js
//   node tools/world-art/import-mounts-2026-12-22.mjs --check   exit 1 when one of them is not what a re-run writes
// Then build.mjs --set mounts.
//
// Per facing the eight frames move together: the lowest foot of the walk stands on the anchor row and the saddle is centred on the anchor
// column, so a turn never slides the rider. The SEAT is the top of the saddle cloth's colours over the walk (the median), plus the nudge
// below set by eye, and it bobs with the cloth, held to BOB px. The FRONT sprite is the neck and head redrawn over the rider in the three
// facings where they are nearer the camera than the rider is.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG, encodePNG, createImage, crop, pixelHash } from './png.mjs';
import { FACINGS, CLASSES } from '../../src/data/world/art-budget.js';
import { ALPHA_CUT } from '../../src/data/world/palette.js';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = 'art/world-src/gen-2026-12-14/mounts/', OUT = 'art/world/mounts/', SEATS = 'src/data/world/mount-seats.js';
const N = 8, BOB = 1, FRONT = ['s', 'se', 'sw'];
const { frame: [FW, FH], anchor: [AX, AY] } = CLASSES.mount;

/* object: its PixelLab object; size: the source frame; cloth: its saddle cloth's colours; nudge: the seat by eye, per facing; brow: head-on, how far above the
   anchor the head starts (what is higher is the saddle, behind the rider); ahead: at a slant, how far before the seat the neck starts. */
export const ANIMALS = Object.freeze({
  bellstone_ram: { object: '1dda5ae2-7068-43e0-ba67-faed0088c101', size: 72, cloth: ['8e1f1f'], nudge: { s: [0, -27], e: [-8, -6], n: [0, -9], w: [8, -8], se: [-8, -11], sw: [8, -11], ne: [-5, -14], nw: [5, -14] } },
  mosslight_elk: { object: '9a5bcc6e-655a-4b03-91cf-8d5ccb42eb07', size: 72, cloth: ['1f3322', '2c4a2c', '557a3e'], nudge: { e: [-3, -4], w: [2, -5], se: [-1, -4], sw: [1, -4] }, brow: 43, ahead: 7 },
  hold_charger: { object: 'b88bbba3-b346-40b0-b392-ecb61aaa821e', size: 64, cloth: ['8e1f1f', '5e1a1f'], nudge: { s: [0, -14], n: [0, -18], w: [0, -10], e: [0, -1], se: [-1, -4], sw: [1, -3], ne: [0, -1] } },
  war_bull: { object: 'ae0cce54-3fae-4abf-aa07-7be549535c13', size: 64, cloth: ['8e1f1f', '5e1a1f'], nudge: { e: [0, -5], w: [0, -6] } },
});

const opaque = (im, x, y) => im.data[(y * im.width + x) * 4 + 3] >= ALPHA_CUT;
const hexAt = (im, x, y) => { const i = (y * im.width + x) * 4; return [0, 1, 2].map((k) => im.data[i + k].toString(16).padStart(2, '0')).join(''); };
const median = (a) => [...a].sort((p, q) => p - q)[a.length >> 1];
const mean = (a) => a.reduce((p, q) => p + q, 0) / a.length;
const clamp = (v, n) => Math.max(-n, Math.min(n, v));

function pixels(im, keep) {
  const out = [];
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (opaque(im, x, y) && keep(im, x, y)) out.push([x, y]);
  return out;
}

/** One facing: where its frames are laid, its seats and its front pixels, all in frame coordinates. */
function facing(animal, frames, f) {
  const cloth = new Set(animal.cloth), isCloth = (im, x, y) => cloth.has(hexAt(im, x, y));
  const body = frames.map((im) => pixels(im, () => true));
  const foot = Math.max(...body.flat().map((p) => p[1]));
  const x0 = Math.min(...body.flat().map((p) => p[0])), x1 = Math.max(...body.flat().map((p) => p[0]));
  const cloths = frames.map((im) => pixels(im, isCloth));
  /* head-on and from behind the cloth is a sliver at one side: the body's own middle is the seat's column */
  const head = median(body.map((b) => { const top = Math.min(...b.map((p) => p[1])); return Math.round(mean(b.filter((p) => p[1] < top + 12).map((p) => p[0]))); }));
  const seen = cloths.filter((c) => c.length >= 4);
  const cx = f === 's' || f === 'n' ? head : Math.round(median(seen.map((c) => mean(c.map((p) => p[0])))));
  const top = seen.length ? median(seen.map((c) => { const near = c.filter((p) => Math.abs(p[0] - cx) <= 2); return Math.min(...(near.length ? near : c).map((p) => p[1])); })) : null;
  const [nx, ny] = animal.nudge[f] || [0, 0];
  const seatX = cx + nx, seatY = top + ny;
  /* the saddle over the anchor column, unless that would push the body out of its frame */
  const dx = Math.min(FW - 1 - x1, Math.max(-x0, AX - seatX)), dy = AY - foot;
  const midY = median(cloths.map((c) => (c.length >= 4 ? mean(c.map((p) => p[1])) : NaN)).filter(Number.isFinite));
  const seats = cloths.map((c) => [seatX + dx - AX, seatY + dy - AY + (c.length >= 4 ? clamp(Math.round(mean(c.map((p) => p[1])) - midY), BOB) : 0)]);
  const floor = seatY + (f === 's' ? 12 : 8), brow = AY - dy - (animal.brow || FH), ahead = animal.ahead || 1;
  const inFront = (im, x, y) => FRONT.includes(f) && y < floor && !isCloth(im, x, y) && (f === 's' ? Math.abs(x - head) <= 7 && y >= brow : f === 'se' ? x > seatX + ahead : x < seatX - ahead);
  return { dx, dy, seats, inFront };
}

function lay(sheet, row, im, i, dx, dy, keep) {
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
    if (!opaque(im, x, y) || !keep(im, x, y)) continue;
    const X = x + dx, Y = y + dy;
    if (X < 0 || Y < 0 || X >= FW || Y >= FH) throw new Error(`a pixel leaves the ${FW}x${FH} frame at ${X},${Y}`);
    const a = (y * im.width + x) * 4, b = ((row * FH + Y) * sheet.width + i * FW + X) * 4;
    sheet.data.set(im.data.subarray(a, a + 3), b);
    sheet.data[b + 3] = 255;
  }
}

const sidecar = (id, cls, dirs) => ({
  id, class: cls, style: 's1', material: 'native', source: id + '.png', anchor_px: [AX, AY], footprint: [1, 1],
  anims: [{ name: 'walk', fps: 10, loop: true, dirs: Object.fromEntries(dirs.map((d) => [d, N])) }],
  pixellab: { tool: 'create_object_pro_flash', object: ANIMALS[id.slice(6).replace(/_front$/, '')].object, n_directions: 8,
    note: 'lane/art-gen-2026-12-14 mounts2; laid by tools/world-art/import-mounts-2026-12-22.mjs' },
});

/** Every file this tool writes: { path: image | text }. */
export function outputs(root = ROOT) {
  const out = {}, seats = {};
  for (const [id, animal] of Object.entries(ANIMALS)) {
    const src = decodePNG(readFileSync(join(root, SRC + id + '.png')));
    const S = animal.size, body = createImage(FW * N, FH * FACINGS.length), front = createImage(FW * N, FH * FRONT.length);
    seats[id] = {};
    FACINGS.forEach((f, r) => {
      const frames = Array.from({ length: N }, (_, i) => crop(src, i * S, r * S, S, S));
      const F = facing(animal, frames, f);
      seats[id][f] = F.seats;
      frames.forEach((im, i) => {
        lay(body, r, im, i, F.dx, F.dy, () => true);
        if (FRONT.includes(f)) lay(front, FACINGS.filter((d) => FRONT.includes(d)).indexOf(f), im, i, F.dx, F.dy, F.inFront);
      });
    });
    out[`${OUT}mount_${id}.png`] = body;
    out[`${OUT}mount_${id}.json`] = JSON.stringify(sidecar('mount_' + id, 'mount', FACINGS), null, 2) + '\n';
    out[`${OUT}mount_${id}_front.png`] = front;
    out[`${OUT}mount_${id}_front.json`] = JSON.stringify(sidecar(`mount_${id}_front`, 'mount_front', FACINGS.filter((d) => FRONT.includes(d))), null, 2) + '\n';
  }
  const rows = Object.entries(seats).map(([id, by]) => `  ${id}: Object.freeze({\n` + Object.entries(by).map(([f, s]) => `    ${f}: ${JSON.stringify(s)},`).join('\n') + '\n  }),');
  out[SEATS] = '// src/data/world/mount-seats.js — GENERATED by tools/world-art/import-mounts-2026-12-22.mjs; never edit by hand.\n'
    + '// Where a rider sits on each town mount, per facing and walk frame: [x, y] art px from the mount\'s anchor (y up is negative).\n'
    + 'export const MOUNT_SEATS = Object.freeze({\n' + rows.join('\n') + '\n});\n';
  return out;
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check'), stale = [];
  for (const [path, want] of Object.entries(outputs())) {
    const abs = join(ROOT, path), text = typeof want === 'string';
    const same = existsSync(abs) && (text ? readFileSync(abs, 'utf8').replace(/\r\n/g, '\n') === want : pixelHash(decodePNG(readFileSync(abs))) === pixelHash(want));
    if (same) continue;
    stale.push(path);
    if (!check) { mkdirSync(dirname(abs), { recursive: true }); writeFileSync(abs, text ? want : encodePNG(want)); }
  }
  console.log(stale.length ? `${check ? 'stale' : 'wrote'}: ${stale.join(', ')}` : 'the mounts match their sources');
  process.exit(check && stale.length ? 1 : 0);
}
