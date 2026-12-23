// ════════════════════════════════════════════════════════════════════════
// tools/world-art/repour.mjs — WHAT EVERY RE-POUR SHARES: shipped art given new colours, its pixels never moved, scaled or redrawn.
//
// A re-pour tool (quickthorn-maze, greenfire-smelter) names its bodies and icons and a colour function each; this reads the source, pours it and
// writes the sheet, its sidecar, its head and its icon. `--check` exits 1 when a written file differs from what the tool would write.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { decodePNG, encodePNG, createImage } from './png.mjs';
import { ROOT } from './build.mjs';
import { RAMPS } from './palette.mjs';
import { ALPHA_CUT } from '../../src/data/world/palette.js';

export const abs = (p) => join(ROOT, p);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** The palette's ramps as [r, g, b] rows. */
export const R = Object.fromEntries(Object.entries(RAMPS).map(([k, v]) => [k, v.map(rgb)]));
export const INK = R.shadow[0];
export const lum = ([r, g, b]) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
/** hue 0..1 (red at 0 and 1) and saturation 0..1 */
export function hueSat([r, g, b]) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return [0, 0];
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, d / mx];
}
/** The ramp's colour at t, 0 its darkest and 1 its lightest. */
export const at = (ramp, t) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(t * ramp.length)))];
export const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
export const readArt = (p) => decodePNG(readFileSync(abs(p)));

/** Every solid pixel of `img` through `f(colour, x in its frame, y in its frame)`. */
export function pour(img, f, cell) {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < ALPHA_CUT) continue;
    const p = i / 4;
    [d[i], d[i + 1], d[i + 2]] = f([d[i], d[i + 1], d[i + 2]], (p % img.width) % cell, Math.floor(p / img.width) % cell);
  }
  return img;
}
export function crop(img, x0, y0, n) {
  const out = createImage(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = 0; k < 4; k++) out.data[(y * n + x) * 4 + k] = img.data[((y0 + y) * img.width + x0 + x) * 4 + k];
  return out;
}

/** One facing of one clip on a body's sheet: { rgba(i, x, y) reads, put(i, x, y, rgba) writes, n frames }, x and y inside frame i's own box. */
export function facingOf(img, cell, side, anim, dir) {
  let row = 0;
  for (const a of side.anims) for (const d of ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw']) {
    if (!a.dirs[d]) continue;
    if (a.name === anim && d === dir) {
      const o = (i, x, y) => ((row * cell + y) * img.width + i * cell + x) * 4, in_ = (x, y) => x >= 0 && y >= 0 && x < cell && y < cell;
      return { n: a.dirs[d], cell, rgba: (i, x, y) => (in_(x, y) ? [...img.data.subarray(o(i, x, y), o(i, x, y) + 4)] : [0, 0, 0, 0]), put: (i, x, y, c) => { if (in_(x, y)) img.data.set(c, o(i, x, y)); } };
    }
    row++;
  }
  throw new Error('no ' + anim + ' ' + dir + ' on this sheet');
}
/** The frame's first row with a solid pixel. */
export const topOf = (f, i) => { for (let y = 0; y < f.cell; y++) for (let x = 0; x < f.cell; x++) if (f.rgba(i, x, y)[3] >= ALPHA_CUT) return y; return f.cell; };

/** Every file a re-pour writes: path -> bytes. `bodies` { id: { from: 'set/id', pour, after?(img, cell), steady?(img, cell, side): a clip the source draws
    unsteadily, put right (its words go in `steadied`, for the sidecar), headAt?: [x, y], rim?: its own rim light in place of
    the source's (build.mjs), plain?: the pour leaves none of
    the colours the source's restyle moves, so the body carries none } }, `icons` { id: [from, pour] },
    `props` { id: ['set/id', pour] }, written to `propSet`. */
export function repours({ set, ground, tool, bodies, icons, props = {}, propSet = '' }) {
  const out = new Map();
  for (const [id, [from, f]] of Object.entries(props)) {
    const side = JSON.parse(readFileSync(abs(`art/world/${from}.json`), 'utf8')), img = readArt(`art/world/${from}.png`);
    const note = `${ground}'s ${id} (staged): ${from} re-poured by ${tool}, colours only; never moved, scaled or redrawn.`;
    out.set(`art/world/${propSet}/${id}.png`, encodePNG(pour(img, f, img.height)));
    out.set(`art/world/${propSet}/${id}.json`, Buffer.from(JSON.stringify({ ...side, id, source: id + '.png', material: 'native', notes: note + ' Source sidecar: ' + side.notes }, null, 2) + '\n'));
  }
  for (const [id, b] of Object.entries(bodies)) {
    const side = JSON.parse(readFileSync(abs(`art/world/${b.from}.json`), 'utf8')), img = readArt(`art/world/${b.from}.png`);
    const cell = img.height / side.anims.reduce((n, a) => n + Object.keys(a.dirs).length, 0), after = b.after || ((x) => x);
    const p = after(pour(img, b.pour, cell), cell);
    if (b.steady) b.steady(p, cell, side);
    const note = `${ground}'s ${id} (staged): ${b.from} re-poured by ${tool}, colours only; never moved, scaled or redrawn` + (b.steadied ? `, but for ${b.steadied}.` : '.');
    out.set(`art/world/${set}/${id}.png`, encodePNG(p));
    const own = { ...side, id, source: id + '.png', material: 'native', notes: note + ' Source sidecar: ' + side.notes };
    if (b.plain) delete own.restyle;
    if (b.rim) own.rim = b.rim;
    if (b.lift != null) own.lift = b.lift;   // the source's own lift is for its dark steel: four steps up a leaf ramp is one flat green
    out.set(`art/world/${set}/${id}.json`, Buffer.from(JSON.stringify(own, null, 2) + '\n'));
    let head;
    if (b.headAt) head = crop(p, ...b.headAt, 32);
    else { const h = readArt(`assets/icons-bundle/pixel/heads/${b.from.split('/')[1]}.png`); head = after(pour(h, b.pour, h.height), h.height); }
    out.set(`assets/icons-bundle/pixel/heads/${id}.png`, encodePNG(head));
  }
  for (const [id, [from, f]] of Object.entries(icons)) {
    const icon = readArt(`assets/icons-bundle/pixel/items/${from}.png`);
    out.set(`assets/icons-bundle/pixel/items/${id}.png`, encodePNG(pour(icon, f, icon.height)));
  }
  return out;
}

/** The tool's own run: writes the files, or with --check names each that differs. Returns the exit code. */
export function runRepour(name, files, check = process.argv.includes('--check')) {
  let bad = 0;
  for (const [p, bytes] of files) {
    if (check) {
      let have = null; try { have = readFileSync(abs(p)); } catch { /* missing */ }
      if (!have || !have.equals(bytes)) { console.log('  ✗ ' + p + ' is not what ' + name + ' writes'); bad++; }
    } else { mkdirSync(dirname(abs(p)), { recursive: true }); writeFileSync(abs(p), bytes); console.log('  ✓ ' + p); }
  }
  if (check) console.log(bad ? name + ': ' + bad + ' file(s) differ' : name + ': current');
  return bad ? 1 : 0;
}
