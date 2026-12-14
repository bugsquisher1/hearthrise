// mounts2-ride.mjs (0 gens): the layered knight seated on the four shop mounts' bare idle and walk clips (mounts2/<k>/clean), by the
// layer-test method (mounts2-layer.mjs). Saddle point per mount = centre of its saddle-cloth colours, at the cloth's top edge, plus a
// per-mount, per-facing nudge set by eye. Writes mounts2/<k>/ridden/<clip>/<facing>/<i>.png (96 px) and a review sheet.
import { writeFileSync, mkdirSync } from 'node:fs'; import { compose, knightFor } from './mounts2-layer.mjs'; import { frames, px, op, blit, ground } from './ward3-fx-lib.mjs'; import { encodePNG } from './plx.mjs';
const hex = (p) => '#' + [p[0], p[1], p[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
const FN = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
export const MOUNTS = {
  hold_charger: { cloth: ['#8e1f1f', '#5e1a1f'], up: 0, tune: { s: [0, 10], n: [0, 8] }, headDrop: 2 },
  glade_elk: { cloth: ['#1f3322', '#2c4a2c', '#557a3e'], up: 0, tune: { n: [0, 6] } },
  bellstone_ram72: { cloth: ['#8e1f1f'], up: 0, tune: { s: [0, 24], n: [0, 18], ne: [0, 12], nw: [0, 10], se: [-4, 0] }, headDrop: -10 }, // the 72 px redraw; the 56 px ram was too small under the knight
  war_bull: { cloth: ['#8e1f1f', '#5e1a1f'], up: 0, tune: {} },
};
export function saddleBy(m) { const set = new Set(m.cloth); return (im) => { const P = []; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const p = px(im, x, y); if (op(p) && set.has(hex(p))) P.push([x, y]); } if (P.length < 4) return null;
  const cx = Math.round(P.reduce((s, p) => s + p[0], 0) / P.length); const col = P.filter((p) => Math.abs(p[0] - cx) <= 2); const top = Math.min(...(col.length ? col : P).map((p) => p[1])); return [cx, top - m.up]; }; }
export const ride = (k, c, f) => { const m = MOUNTS[k], K = knightFor(f); return frames(`mounts2/${k}/clean/${c}/${FN[f]}`).map((p) => compose(p, K, f, { saddle: saddleBy(m), tune: m.tune, headDrop: m.headDrop, isCloth: (p) => new Set(m.cloth).has(hex(p)) })); };
if ((process.argv[1] || '').endsWith('mounts2-ride.mjs')) { const F = ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw'], ks = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(MOUNTS); const sh = ground(96 * 8, 192 * ks.length, 'grass');
  ks.forEach((k, r) => F.forEach((f, i) => { for (const [j, c] of [[0, 'idle'], [1, 'walk']]) { const R = ride(k, c, f); R.forEach((im, n) => { const d = `mounts2/${k}/ridden/${c}/${FN[f]}`; mkdirSync(d, { recursive: true }); writeFileSync(`${d}/${n}.png`, encodePNG(im)); }); blit(sh, R[j ? 3 : 0], i * 96, r * 192 + j * 96); } }));
  const s = 2, o = { width: sh.width * s, height: sh.height * s, data: new Uint8Array(sh.width * s * sh.height * s * 4) }; for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) o.data.set(sh.data.subarray((((y / s) | 0) * sh.width + ((x / s) | 0)) * 4, (((y / s) | 0) * sh.width + ((x / s) | 0)) * 4 + 4), (y * o.width + x) * 4); writeFileSync('_t/ride.png', encodePNG(o)); }
