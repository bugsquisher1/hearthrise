// looks16-masks.mjs (0 gens): pickable colour areas for the 16 earlier shop looks, by colour rules read off each look's palette.
// body key = ARMOR (plate, mail, leather), legs key = CLOTH (cloak, coat, tunic, robe), head key = a third area where the look has
// one (crest, plume, trim, wings, hat); GLOW is the scripted effect's own tint and is not masked. Skin is kept out by a skin guard.
// Masks: looks16-masks/<look>/<clip>/<facing>/<i>.png. Stability check per clip facing: a frame is UNSTABLE when an area's pixel
// count is off that clip's median by more than half (median >= 8 px), i.e. the area grew onto the weapon or an effect, or lost part.
// Writes ../../review/gen-2026-12-14/looks16-masks-x3.png: per look the south still, its areas in key colours, and one sample dye.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs';
import { blit, ground } from './ward3-fx-lib.mjs'; import { hsv, rgb } from './friend-valkyrie-wings.mjs'; import { LOOKS } from './_t/looks16.mjs';
import { MASK_COLOURS } from '../../../src/data/outfits.js';
const N = (vmin, vmax) => [0, 360, 0, 0.18, vmin, vmax], H = (a, b, smin = 0.3, vmin = 0.2) => [a, b, smin, 1, vmin, 1];
// [area, [hmin,hmax,smin,smax,vmin,vmax]] first match wins; skin: true = guard skin tones out first
export const R = {
  barrow_graveknight: { skin: false, r: [['body', N(0.3, 1)], ['head', H(30, 55)]] },
  bellstone_champion: { skin: true, r: [['legs', [345, 15, 0.45, 1, 0.3, 1]], ['head', H(33, 55)], ['body', N(0.3, 1)]] },
  glade_staghunter: { skin: true, r: [['legs', H(65, 160, 0.25)], ['head', N(0.6, 1)], ['body', H(10, 45, 0.3, 0.2)]] },
  hearth_flamewarden: { skin: true, r: [['legs', [345, 12, 0.5, 1, 0.3, 1]], ['body', H(32, 55, 0.4, 0.4)]] },
  hold_captain: { skin: true, r: [['head', H(30, 55)], ['body', N(0.42, 1)], ['legs', N(0.13, 0.42)]] },
  muster_warlord: { skin: true, r: [['body', N(0.3, 1)], ['legs', H(10, 40, 0.3)]] },
  roost_drakehide: { skin: false, r: [['body', H(70, 170, 0.3)], ['head', H(10, 35, 0.2, 0.45)], ['legs', H(35, 60, 0.3)]] },
  slake_corsair: { skin: true, r: [['legs', H(195, 250, 0.25)], ['head', [345, 12, 0.5, 1, 0.3, 1]], ['body', H(33, 55, 0.4, 0.4)]] },
  bellstone_quarryman: { skin: true, r: [['legs', [345, 12, 0.45, 1, 0.2, 1]], ['body', H(12, 40, 0.35, 0.2)]] },
  pine_feller: { skin: true, r: [['legs', N(0.45, 1)], ['body', H(12, 45, 0.35, 0.2)]] },
  pyre_stoker: { skin: true, r: [['legs', N(0.13, 0.45)], ['body', H(12, 32, 0.35, 0.2)]] },
  salt_boiler_garb: { skin: true, r: [['legs', N(0.4, 1)], ['body', H(12, 40, 0.35, 0.2)]] },
  bargeman_oilskins: { skin: true, r: [['legs', H(24, 60, 0.35, 0.22)], ['body', H(8, 24, 0.35, 0.15)]] },
  copper_delver: { skin: true, r: [['legs', H(33, 60, 0.3, 0.3)], ['body', H(12, 33, 0.35, 0.2)], ['head', H(190, 220, 0.2)]] },
  grave_warden: { skin: true, r: [['legs', N(0.13, 0.5)], ['body', H(12, 40, 0.35, 0.2)]] },
  harvest_reeve: { skin: true, r: [['legs', H(70, 140, 0.25)], ['head', H(33, 60, 0.3, 0.45)], ['body', H(12, 33, 0.35, 0.2)]] },
};
const isSkin = (h, s, v) => h >= 8 && h <= 32 && s >= 0.2 && s <= 0.55 && v >= 0.62;
const inH = (h, a, b) => (a <= b ? h >= a && h <= b : h >= a || h <= b);
export function areaOf(look, p) { if (!p[3]) return null; const [h, s, v] = hsv(p[0], p[1], p[2]); if (v < 0.12) return null; if (R[look].skin && isSkin(h, s, v)) return null;
  for (const [a, [h0, h1, s0, s1, v0, v1]] of R[look].r) if (inH(h, h0, h1) && s >= s0 && s <= s1 && v >= v0 && v <= v1) return a; return null; }
const KEY = { head: MASK_COLOURS[0], body: MASK_COLOURS[1], legs: MASK_COLOURS[2] };
const rep = {};
for (const [look, base] of Object.entries(LOOKS)) { const root = `${base}/${look}`; let frames = 0, bad = 0;
  for (const c of readdirSync(root)) { if (!/^(idle|walk|attack|hit|death)$/.test(c)) continue; for (const d of readdirSync(`${root}/${c}`)) { if (!existsSync(`${root}/${c}/${d}/0.png`)) continue;
    const fs = readdirSync(`${root}/${c}/${d}`).filter((f) => f.endsWith('.png')), out = `looks16-masks/${look}/${c}/${d}`, cnt = []; mkdirSync(out, { recursive: true });
    for (const f of fs) { const im = decodePNG(readFileSync(`${root}/${c}/${d}/${f}`)), o = { width: im.width, height: im.height, data: new Uint8Array(im.data.length) }, n = { head: 0, body: 0, legs: 0 };
      for (let i = 0; i < im.data.length; i += 4) { const a = areaOf(look, im.data.subarray(i, i + 4)); if (a) { o.data.set(KEY[a], i); o.data[i + 3] = 255; n[a]++; } } writeFileSync(`${out}/${f}`, encodePNG(o)); cnt.push(n); }
    for (let i = 0; i < cnt.length; i++) { let u = false; for (const a of ['head', 'body', 'legs']) { const m = cnt.map((x) => x[a]).sort((x, y) => x - y)[cnt.length >> 1]; if (m >= 8 && Math.abs(cnt[i][a] - m) > m * 0.5) u = true; } frames++; if (u) bad++; } } }
  rep[look] = { frames, unstable: bad }; }
console.log(JSON.stringify(rep));
// preview: still | areas | sample dye (cloth to crimson, armour to deep blue-steel, third area to gold)
const ks = Object.keys(LOOKS), cv = ground(4 * 150, 4 * 66, 'grass');
ks.forEach((k, j) => { const b = LOOKS[k], p = [`${b}/${k}/idle/south/0.png`, `${b}/${k}/attack/south/0.png`].find(existsSync), im = decodePNG(readFileSync(p));
  const m = { width: im.width, height: im.height, data: new Uint8Array(im.data) }, d = { width: im.width, height: im.height, data: new Uint8Array(im.data) };
  for (let i = 0; i < im.data.length; i += 4) { const a = areaOf(k, im.data.subarray(i, i + 4)); if (!a) continue; m.data.set(KEY[a], i); const [h, s, v] = hsv(im.data[i], im.data[i + 1], im.data[i + 2]);
    d.data.set(a === 'legs' ? rgb(354, 0.7, v * 0.85) : a === 'body' ? rgb(215, Math.max(0.35, s), v) : rgb(42, 0.7, Math.max(v, 0.6)), i); }
  const x0 = (j % 4) * 150, y0 = ((j / 4) | 0) * 66 + (66 - im.height); [im, m, d].forEach((q, t) => blit(cv, q, x0 + t * 48 + ((48 - im.width) >> 1), y0)); });
const s = 3, o = { width: cv.width * s, height: cv.height * s, data: new Uint8Array(cv.width * s * cv.height * s * 4) }; for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) { const i = (((y / s) | 0) * cv.width + ((x / s) | 0)) * 4; o.data.set(cv.data.subarray(i, i + 4), (y * o.width + x) * 4); }
writeFileSync('../../review/gen-2026-12-14/looks16-masks-x3.png', encodePNG(o));
