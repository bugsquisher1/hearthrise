#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/tavern-keeper-2026-12-26.mjs — THE COPPER TANKARD'S OWNER → art/world/townsfolk/folk_tavern_keeper.
//
//   node tools/world-art/tavern-keeper-2026-12-26.mjs      then calm-breath.mjs, build.mjs --set townsfolk, tests/world-assets.mjs, tests/town-life.mjs
//
// No generation: a slim long-haired body already drawn (art/world/wardrobe10/outfit_grimoire), its idle and walk repainted on the world
// palette into a tavern keeper's clothes: brown hair, dark-rimmed glasses, a cream blouse, a wine skirt and a charcoal apron. The book is taken
// out of her hands and a serving tray with full copper tankards put there, so nothing of the hero's outfit is left but the pose.
// The id spells no name: names live in src/data/text/people.js only.
// Repeatable: every pixel is a function of the source sheet.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './build.mjs';
import { decodePNG, encodePNG, createImage } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const F = 64, FROM = 'outfit_grimoire', ID = 'folk_tavern_keeper', FACES = ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'];
const INK = '#0b0a0c', PAGE = '#e6dcbc', SILVER = '#c4ccd2';
const HAIR = { lit: '#8a6440', mid: '#6e4c30', low: '#553a26', dark: '#3d2a1d', rim: '#231d1f' };
const GREYS = new Set(['#aaa49a', '#6a6865', '#4a4d54', '#3a3a3e', '#2c2e33', '#c9bfa0']);
const BOOK = new Set([PAGE, '#c9bfa0', '#6a6865', '#aaa49a', '#7a4f26', '#4a2e18', '#a8743a', '#cfa25c']);
const BLOUSE = { '#5e1a1f': '#e6dcbc', '#3e1216': '#c9bfa0', '#8e1f1f': '#e6dcbc', '#6a6865': '#e6dcbc', '#aaa49a': '#e6dcbc', '#4a4d54': '#c9bfa0', '#3a3a3e': '#c9bfa0', '#2c2e33': '#aaa49a', '#a8743a': '#e6dcbc', '#cfa25c': '#e6dcbc', '#7a4f26': '#c9bfa0', '#4a2e18': '#aaa49a', '#e6dcbc': '#e6dcbc' };
const SKIRT = { '#aaa49a': '#3e1216', '#c9bfa0': '#3e1216', '#e6dcbc': '#5e1a1f', '#6a6865': '#3e1216', '#cfa25c': '#5e1a1f', '#a8743a': '#5e1a1f', '#7a4f26': '#3e1216', '#4a2e18': '#3e1216', '#3a3a3e': '#3e1216', '#2c2e33': '#3e1216', '#4a4d54': '#5e1a1f' };
const RIM = '#2f2723', GLASS = '#c8e6e0';
/* her from the neck to the waist seen from the front, where the book hid it: k ink, S skin, B b g blouse, m n hair, A a apron */
const FRONT = [
  '....kbmmSSSSmmbk....', '...kBBmmBSSBmmBBk...', '..kBBBmnBBBBnmBBBk..', '..kBBgmnBBBBnmgBBk..', '..kBBkmBBBBBBmkBBk..', '..kBbkBBBBBBBBkbBk..',
  '..kBbkbBBBBBBbkbBk..', '..kSSkgBBBBBBgkSSk..', '......kbBBBBbk......', '......kbBBBBbk......', '......kaAAAAak......', '.....kraAAAAark.....', '.....kraAAAAark.....'];
const FRONT_INKS = { k: INK, S: '#dcae86', B: '#e6dcbc', b: '#c9bfa0', g: '#8a867d', m: HAIR.mid, n: HAIR.low, A: '#4f4e52', a: '#3a3a3e', r: '#5e1a1f' };
/* a full tankard: k ink, f foam, l lit copper, c copper, d copper in shade */
const TANKARD = ['.fff..', 'kfffk.', 'klcckk', 'klcdkk', 'klcdk.', 'kkkkk.'];
const INKS = { k: INK, f: '#e6dcbc', l: '#cfa25c', c: '#a8743a', d: '#7a4f26' };

/** One frame, `px[y][x]` its source colours or null, in facing `face`: the frame repainted. */
function keeper(px, face) {
  const at = (x, y) => (px[y] && px[y][x]) || null, out = px.map((r) => r.slice());
  const top = px.findIndex((r) => r.some(Boolean)), near = (x, y, c) => { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (at(x + i, y + j) === c) return true; return false; };
  const side = { e: 1, se: 1, ne: 1, w: -1, sw: -1, nw: -1 }[face] || 0, back = face[0] === 'n', waist = top + 23, chin = top + 10;
  /* the book: its pages under the chin; and the row and columns the waist has under it */
  let bx0 = 99, bx1 = -1, by0 = 99, by1 = -1;
  if (face !== 'n') for (let y = chin + 1; y < waist; y++) for (let x = 0; x < F; x++) if (at(x, y) === PAGE) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); }
  const row = px[waist + 2].map((c, x) => (c && c !== SILVER && !near(x, waist + 2, SILVER) ? x : -1)).filter((x) => x >= 0), w0 = Math.min(...row), w1 = Math.max(...row);
  const strip = (y) => { const xs = []; for (let x = 0; x < F; x++) if (['#cfa25c', '#a8743a', '#7a4f26'].includes(at(x, y))) xs.push(x); return xs.length ? xs.reduce((a, b) => a + b) / xs.length : null; };
  const edge = (x, y) => !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1), DARKS = new Set([INK, '#17141a', '#231d1f']);
  /* her hair in strands, not one flat sheet */
  const strand = (x, y) => ((x * 5 + (y >> 3) * 2) % 7 === 0 ? HAIR.low : HAIR.mid);
  let mid = null;
  for (let y = top; y < F; y++) for (let x = 0; x < F; x++) {
    const c = at(x, y);
    if (!c) continue;
    const hairy = c === SILVER || (GREYS.has(c) && near(x, y, SILVER));
    if (y <= chin) {
      if (!back && (c === PAGE || (c === '#c9bfa0' && !near(x, y, SILVER)) || ['#cfa25c', '#a8743a', '#7a4f26'].includes(c))) out[y][x] = c === PAGE ? '#dcae86' : '#b5835f';
      else if (c === SILVER) out[y][x] = y - top >= 2 && y - top <= 3 ? HAIR.lit : strand(x, y);
      else if (GREYS.has(c)) out[y][x] = !near(x, y, SILVER) || c === '#3a3a3e' ? HAIR.rim : HAIR.low;
      continue;
    }
    if (hairy) { out[y][x] = c === SILVER ? strand(x, y) : c === '#3a3a3e' || c === '#4a4d54' ? HAIR.dark : HAIR.low; continue; }
    if (y < waist) { out[y][x] = BLOUSE[c] || (DARKS.has(c) && !edge(x, y) ? '#8a867d' : c); continue; }
    const m = strip(y); if (m !== null && !back) mid = mid === null ? m : (mid + m) / 2;
    const front = back ? false : side && face.length === 1 ? (side > 0 ? x > w1 - 5 : x < w0 + 5) : Math.abs(x - (mid === null ? (w0 + w1) / 2 : mid)) <= (side ? 3.6 : 4.6);
    out[y][x] = (front && y < 54 && !(c === INK && edge(x, y)) && (Math.abs(x - (mid || x)) < 2.6 ? '#4f4e52' : '#3a3a3e')) || SKIRT[c] || c;
  }
  if (bx1 < 0) return out;
  if (face === 's') {
    const x0 = Math.round((bx0 + bx1) / 2) - 9;
    for (let y = top + 13; y < top + 31; y++) for (let x = 0; x < F; x++) {
      const line = FRONT[y - top - 13], c = line && line[x - x0];
      if (line) out[y][x] = FRONT_INKS[c] || null;
      else if (at(x, y) === SILVER || (near(x, y, SILVER) && GREYS.has(at(x, y)))) out[y][x] = null;
    }
    for (let y = top + 11; y < top + 13; y++) for (let x = 0; x < F; x++) if (Math.abs(x - x0 - 9.5) > 5) out[y][x] = null;
    return Object.assign(out, { tray: { bx0: x0 + 1, bx1: x0 + 18, foot: top + 21, side, face } });
  }
  /* the book goes: over her body it is blouse, past it nothing */
  const b0 = side < 0 ? w0 : w0 + (side ? 0 : 1), b1 = side > 0 ? w1 : w1 - (side ? 0 : 1), foot = by1 + 1;
  for (let y = by0 - 2; y <= foot; y++) for (let x = bx0 - 2; x <= bx1 + 2; x++) {
    const c = at(x, y);
    if (!c || c === SILVER || near(x, y, SILVER) || !(BOOK.has(c) || y < foot)) continue;
    if (side && (side > 0 ? x < bx0 : x > bx1)) continue;
    out[y][x] = x >= b0 && x <= b1 ? (y === by0 - 2 ? out[y][x] : (x * 3 + y) % 7 ? '#e6dcbc' : '#c9bfa0') : null;
  }
  return Object.assign(out, { tray: { bx0, bx1, foot, side, face } });
}

/** The tray under the tankards, over whatever is there. */
function serve(out, { bx0, bx1, foot, side, face }) {
  const set = (x, y, c) => { if (out[y]) out[y][x] = c; };
  const l = side > 0 && face === 'se' ? bx0 + 2 : bx0 - 1, r = side < 0 && face === 'sw' ? bx1 - 2 : bx1 + 1, y = foot - 1;
  for (let x = l; x <= r; x++) { set(x, y, x === l || x === r ? INK : '#8a6440'); set(x, y + 1, x === l || x === r ? null : INK); }
  for (let x = l + 1; x < r; x++) if ((x - l) % 5 === 3) set(x, y, '#6e4c30');
  const n = r - l > 12 ? 2 : 1, cups = n === 2 ? [l + 1, r - 6] : [side > 0 ? r - 6 : l + 1];
  for (const X of cups) TANKARD.forEach((line, j) => [...line].forEach((k, i) => { if (k !== '.' && !(j === 5)) set(X + i, y - 5 + j, INKS[k]); }));
  /* her hands under its ends */
  for (const x of side ? [side > 0 ? l + 2 : r - 2] : [l + 2, r - 2]) { set(x, y + 1, '#dcae86'); set(x + (side < 0 ? -1 : 1), y + 1, '#dcae86'); }
}

/** Dark round glasses: a rim about each eye, a touch wider than the face so they show at the World's size. */
function glasses(px, out, face) {
  if (face[0] === 'n') return;
  const top = px.findIndex((r) => r.some(Boolean)), eyes = [];
  for (let y = top + 4; y < top + 9; y++) for (let x = 1; x < F - 1; x++) if (px[y][x] === INK && px[y + 1][x] === INK && (px[y][x - 1] === PAGE || px[y][x + 1] === PAGE)) eyes.push([x, y]);
  if (!eyes.length) return;
  const put = (x, y, c) => { if (px[y][x]) out[y][x] = c; }, y = eyes[0][1], l = eyes[0][0], r = eyes[eyes.length - 1][0];
  for (const x of [l, r]) out[y + 1][x] = '#dcae86';
  const lens = (x) => { for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) put(x + i, y + j, RIM); put(x, y, GLASS); };
  if (face === 's') { lens(l - 1); lens(r + 1); for (let x = l; x <= r; x++) put(x, y, RIM); return; }
  /* turned: the near lens whole, the far one half behind the nose, the near arm running back into her hair */
  const d = face[1] === 'e' || face === 'e' ? 1 : -1, near = d > 0 ? l : r, far = d > 0 ? r : l;
  lens(near); put(near - 2 * d, y, RIM);
  if (far !== near) { put(far, y - 1, RIM); put(far, y, GLASS); put(far, y + 1, RIM); }
}

export function pour() {
  const im = decodePNG(readFileSync(join(ROOT, 'art/world/wardrobe10', FROM + '.png'))), W = im.width, to = createImage(W, 16 * F);
  for (let r = 0; r < 16; r++) for (let c = 0; c < (r < 8 ? 4 : 6); c++) {
    const px = Array.from({ length: F }, (_, y) => Array.from({ length: F }, (_, x) => { const i = ((r * F + y) * W + c * F + x) * 4; return im.data[i + 3] ? '#' + [0, 1, 2].map((k) => im.data[i + k].toString(16).padStart(2, '0')).join('') : null; }));
    const face = FACES[r % 8], out = keeper(px, face);
    glasses(px, out, face);
    if (out.tray) serve(out, out.tray);
    for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) {
      const h = out[y][x], i = ((r * F + y) * W + c * F + x) * 4;
      if (h) { for (let k = 0; k < 3; k++) to.data[i + k] = parseInt(h.slice(1 + k * 2, 3 + k * 2), 16); to.data[i + 3] = 255; }
    }
  }
  return to;
}

if (isMain(import.meta.url)) {
  const DIR = join(ROOT, 'art/world/townsfolk'), sc = JSON.parse(readFileSync(join(ROOT, 'art/world/wardrobe10', FROM + '.json'), 'utf8'));
  writeFileSync(join(DIR, ID + '.png'), encodePNG(pour()));
  writeFileSync(join(DIR, ID + '.json'), JSON.stringify({ id: ID, class: sc.class, style: sc.style, material: sc.material, source: ID + '.png', anchor_px: sc.anchor_px, footprint: sc.footprint,
    anims: sc.anims.filter((a) => a.name === 'idle' || a.name === 'walk'), pixellab: { tool: sc.pixellab.tool, object: sc.pixellab.object, n_directions: 8, repoured_from: FROM },
    notes: 'The Copper Tankard\'s owner (tavern-keeper-2026-12-26.mjs): brown hair, glasses, a cream blouse, a wine skirt, a charcoal apron, a tray of tankards. No generation.' }, null, 2) + '\n');
  console.log('poured ' + ID + ' from ' + FROM);
}
