// ════════════════════════════════════════════════════════════════════════
// tools/world-art/ground-kit.mjs — WHAT THE OPEN GROUNDS' PAINTERS SHARE (stead-ground.mjs, thicket-ground.mjs, glade-ground.mjs): the lanes, the quiet floors
// where a party fights, a brook that keeps off every open tile, a ford with a stone under every foot, and the writing of a sheet and its pieces.
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what its painters write
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { noise } from './ground-finish.mjs';
import { rgb } from './stonework.mjs';
import { drawing } from './woodwork.mjs';

export const T = 32;

/** How far a px is from the nearest lane: `ways` are lines of points, in tiles. */
export function lanesOf(ways) {
  const segs = ways.flatMap((w) => w.slice(1).map((b, i) => [w[i], b]));
  return (px, py) => {
    let d = 999;
    for (const [[ax, ay], [bx, by]] of segs) {
      const dx = (bx - ax) * T, dy = (by - ay) * T, t = Math.max(0, Math.min(1, ((px - ax * T) * dx + (py - ay * T) * dy) / (dx * dx + dy * dy)));
      d = Math.min(d, Math.hypot(px - ax * T - dx * t, py - ay * T - dy * t));
    }
    return d;
  };
}
/** Where a px lies along the nearest of those lanes: { off: px from its middle, at: px from its start, side: which side and how far }, or null past `reach`. */
export function alongOf(ways, reach) {
  const segs = ways.flatMap((w) => { let run = 0; return w.slice(1).map((b, i) => { const a = w[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]) * T, s = { ax: a[0] * T, ay: a[1] * T, ux: (b[0] - a[0]) * T / len, uy: (b[1] - a[1]) * T / len, len, run, last: i === w.length - 2 }; run += len; return s; }); });
  return (px, py) => {
    let best = null;
    for (const s of segs) { const x = px - s.ax, y = py - s.ay, far = x * s.ux + y * s.uy; if (far < (s.run ? -20 : 0) || far > s.len + (s.last ? 0 : 20)) continue; const t = Math.max(0, Math.min(s.len, far)), off = Math.hypot(x - t * s.ux, y - t * s.uy); if (off < reach && (!best || off < best.off)) best = { off, at: s.run + t, side: x * -s.uy + y * s.ux }; }
    return best;
  };
}
/** Where a party fights: `list` of [the middle x, y, half width, half height, its name] in tiles. (px, py) -> { k: 0-1, how far in; room }. */
export function calmOf(list) {
  return (px, py) => {
    const ragged = (noise(px, py, 104, 11) - 0.5) * 0.9 + (noise(px, py, 38, 12) - 0.5) * 0.36;
    let k = 0, room = null;
    for (const [x, y, a, b, of] of list) { const r = Math.hypot((px / T - x) / a, (py / T - y) / b), v = 1.36 - r + ragged * Math.min(1, r); if (v > k) { k = v; room = of; } }
    return { k: Math.max(0, Math.min(1, k * 1.6)), room };
  };
}
/** The map's letter under a px, held to the map. */
export const cellAt = (rows) => (px, py) => rows[Math.max(0, Math.min(rows.length - 1, Math.floor(py / T)))][Math.max(0, Math.min(rows[0].length - 1, Math.floor(px / T)))];

/* every px under the foot of each tile of letter `of`: half width `a`, half height `b` */
function underFoot(rows, of, a, b, each) {
  const W = rows[0].length * T, H = rows.length * T;
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[0].length; x++) if (rows[y][x] === of) for (let j = -11; j < 13; j++) for (let i = -16; i < 17; i++) {
    const px = x * T + 16 + i, py = y * T + 28 + j;
    if (px >= 0 && px < W && py < H && Math.hypot(i / a, j / b) + (noise(px, py, 9, 54) - 0.5) * 0.5 < 1) each(px, py, py * W + px);
  }
}
/** Nobody wades: the brook keeps off the foot of every open tile (tools/world-art/crossings.mjs). */
export const keepDry = (rows, brook) => underFoot(rows, '.', 13, 9, (px, py, i) => { brook[i] = 0; });
/** ...and where a thread of the ford runs under a foot, a stone stands up through it: `stoneAt(px, py)` its color. */
export const stoneFord = (rows, brook, data, stoneAt) => underFoot(rows, ':', 12, 7.5, (px, py, i) => { if (!brook[i]) data.set(rgb(stoneAt(px, py)), i * 4); });

/** A lone tree or bush for the map's own rows: a drawing of ours (the note.json beside it names its order) in other colors, drawn once for each of `stems`: [right, down, turned]. */
function pieceOf({ of, hues, stems = [[0, 0, false]] }) {
  const p = drawing(of + '.png', hues), width = p.w + Math.max(...stems.map((q) => q[0])), height = p.h + Math.max(...stems.map((q) => q[1])), data = Buffer.alloc(width * height * 4);
  for (const [right, down, turned] of stems) for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const c = p.at(turned ? p.w - 1 - x : x, y); if (c) data.set([...rgb(c).slice(0, 3), 255], ((y + down) * width + x + right) * 4); }
  return { width, height, data };
}
/** A piece the game has, given to a ground under a name of its own: `of` 'set/id', its colors moved by `hues` (a map, or a function of the color), its class by `kind`, stood on `anchor` over `footprint`; `turned` the other way round, half its loop on. The rest of it, its source too, is the first one's. */
export function twin({ tool, place, set, id, of, hues = {}, kind, material, anchor, footprint, turned, what }) {
  const at = (q) => join(ROOT, ART_DIR, q), from = JSON.parse(readFileSync(at(of + '.json'), 'utf8')), img = decodePNG(readFileSync(at(join(dirname(of), from.source))));
  for (let i = 0; i < img.data.length; i += 4) { const was = '#' + Buffer.from(img.data.subarray(i, i + 3)).toString('hex'), to = img.data[i + 3] && (typeof hues === 'function' ? hues(was) : hues[was]); if (to) img.data.set(rgb(to), i); }
  if (turned) {
    const was = Buffer.from(img.data), fw = from.frame[0], many = img.width / fw;
    for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) { const f = (Math.floor(x / fw) + (many >> 1)) % many, o = (y * img.width + f * fw + fw - 1 - x % fw) * 4; was.copy(img.data, (y * img.width + x) * 4, o, o + 4); }
  }
  writeFileSync(at(join(set, id + '.png')), encodePNG(img));
  writeFileSync(at(join(set, id + '.json')), JSON.stringify({ ...from, id, class: kind || from.class, material: material || from.material, anchor_px: anchor || from.anchor_px, footprint: footprint || from.footprint, source: id + '.png', drawn: 'tools/world-art/' + tool + '.mjs', of, notes: place + ': ' + what + ' (' + of + ', every line of it its own).' }, null, 2) + '\n');
}
/** A painter's run: writes its sheet and its pieces, or with --check says whether the committed sheet is this one's. `pieces`: { id, set, of, hues, stems, kind, what }. */
export function runPainter({ tool, place, set, sheet, paint, also = {}, pieces = [] }) {
  const file = join(ROOT, ART_DIR, set, sheet + '.png'), img = paint();
  if (process.argv.includes('--check')) {
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    console.log(same ? '✓ ' + tool + ': the committed paint is this file\'s' : '✗ ' + tool + ': ' + sheet + '.png is not what this file paints: run it, then build.mjs --set ' + set);
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, encodePNG(img));
  /* a ground's other looks (src/data/world/ground-looks.js): each the part of the sheet that differs, a fill of its own */
  for (const [id, { of, paint: own, what }] of Object.entries(also)) {
    const from = JSON.parse(readFileSync(join(ROOT, 'art', dirname(of), 'note.json'), 'utf8'))[basename(of)], q = own(), cols = q.width / T, rows = q.height / T, at = join(ROOT, ART_DIR, set, id);
    writeFileSync(at + '.png', encodePNG(q));
    writeFileSync(at + '.json', JSON.stringify({ id, class: 'terrain', kind: 'fill', painted: true, style: 's1', material: 'native', source: id + '.png', lower: 'painted', upper: 'painted', cycle: [cols, rows],
      pixellab: { tool: from.endpoint, image: from.job }, notes: place + ': ' + what + ' (its pieces art/' + dirname(of) + ') by tools/world-art/' + tool + '.mjs.',
      tiles: { 1111: Array.from({ length: cols * rows }, (_, k) => [k % cols, Math.floor(k / cols)]) } }, null, 2) + '\n');
  }
  for (const q of pieces) {
    const p = pieceOf(q), by = 'tools/world-art/' + tool + '.mjs', at = join(ROOT, ART_DIR, q.set, q.id), from = JSON.parse(readFileSync(join(ROOT, 'art', dirname(q.of), 'note.json'), 'utf8'))[basename(q.of)];
    writeFileSync(at + '.png', encodePNG(p));
    writeFileSync(at + '.json', JSON.stringify({ id: q.id, class: q.kind, style: 's1', material: 'native', source: q.id + '.png', frame: [p.width, p.height], anchor_px: [p.width >> 1, p.height - 1], footprint: [1, 1],
      anims: [{ name: 'idle', fps: 0, loop: false, dirs: { s: 1 } }], pixellab: { tool: from.endpoint, image: from.job }, notes: place + ': ' + q.what + ' (art/' + q.of + '.png), its colors by ' + by + '.' }, null, 2) + '\n');
  }
  console.log(tool + ': ' + img.width + 'x' + img.height + ' painted');
}
