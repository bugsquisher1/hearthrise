// friend-valkyrie-final.mjs (0 gens): Jamal's valkyrie finished frames and previews.
// bake: every clip frame (fixes.json picks re-rolls and flash fixes) gets the slim tabard (friend-valkyrie-tabard) and the red-shadow
//   wings (friend-valkyrie-wings, shadow tone = the hair colour) -> clean/<v>/<clip>-fin/<facing>, mapped in fixes-fin.json.
// jamal-valkyrie-x3.gif: 3 versions side by side (sword+shield, spear, great axe), row 1 south, row 2 east; idle 16, walk 16, attack 8; fx on.
// jamal-valkyrie-parade-x3.gif: walk in 8 facings, one row per version. jamal-valkyrie-dye2-x3.png: five colourways on the south idle
//   (armor, tabard, wings, hair; the wing shadow takes the hair pick).
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs'; import { frames, blit, ground } from './ward3-fx-lib.mjs';
import { encodeGIF } from './gif.mjs'; import { withSkinFx } from './skins5-fx.mjs'; import { slimTabard } from './friend-valkyrie-tabard.mjs'; import { redWings, hsv, rgb, isWing, isHair } from './friend-valkyrie-wings.mjs';
const D = 'friend-valkyrie/final', VS = ['sword', 'spear', 'twohand'], F8 = ['south', 'south-west', 'west', 'north-west', 'north', 'north-east', 'east', 'south-east'], SH = { south: 's', 'south-west': 'sw', west: 'w', 'north-west': 'nw', north: 'n', 'north-east': 'ne', east: 'e', 'south-east': 'se' };
const FX = JSON.parse(readFileSync(`${D}/fixes.json`, 'utf8')), FIN = {};
for (const v of VS) for (const c of ['idle', 'walk', 'attack', 'hit', 'death']) for (const d of F8) { const k = `${v}/${c}/${d}`, s = `${D}/clean/${FX[k] || k}`; if (!existsSync(`${s}/0.png`)) continue; const o = `${D}/clean/${v}/${c}-fin/${d}`; mkdirSync(o, { recursive: true });
  for (const f of readdirSync(s).filter((f) => f.endsWith('.png'))) writeFileSync(`${o}/${f}`, encodePNG(redWings(slimTabard(decodePNG(readFileSync(`${s}/${f}`)))))); FIN[k] = `${v}/${c}-fin/${d}`; }
writeFileSync(`${D}/fixes-fin.json`, JSON.stringify(FIN)); export const fin = (v, c, d) => `${D}/clean/${FIN[`${v}/${c}/${d}`]}`;
const R = '../../review/gen-2026-12-14', seq = []; for (let t = 0; t < 16; t++) seq.push(['idle', t]); for (let t = 0; t < 16; t++) seq.push(['walk', t]); for (let t = 0; t < 8; t++) seq.push(['attack', t]);
const g1 = seq.map(([c, t], g) => { const cv = ground(56 * 3, 100, 'grass'); ['south', 'east'].forEach((d, r) => VS.forEach((v, i) => { const F = frames(fin(v, c, d)), k = c === 'attack' ? Math.min(t, F.length - 1) : t % F.length; blit(cv, withSkinFx('jamal_valkyrie', F[k], g, SH[d], { c, i: k, n: F.length }), i * 56 + 4, r * 50 - 2); })); return cv; });
writeFileSync(`${R}/jamal-valkyrie-x3.gif`, encodeGIF(g1, 10, 3));
const g2 = []; for (let t = 0; t < 16; t++) { const cv = ground(52 * 8, 50 * 3, 'grass'); VS.forEach((v, r) => F8.forEach((d, i) => { const F = frames(fin(v, 'walk', d)), k = t % F.length; blit(cv, withSkinFx('jamal_valkyrie', F[k], t, SH[d], { c: 'walk', i: k, n: F.length }), i * 52 + 2, r * 50 - 2); })); g2.push(cv); }
writeFileSync(`${R}/jamal-valkyrie-parade-x3.gif`, encodeGIF(g2, 10, 3));
// dye2: [name, armor fn, tabard hue/sat, wing light fn, hair hue/sat/v]
const WAYS = [['as made', null, null, null, null], ['gold and crimson', [42, 0.65, 1], [354, 0.6], null, [20, 0.15, 0.25]], ['black iron and violet', [220, 0.12, 0.5], [275, 0.5], [0, 0, 0.82], [0, 0, 0.85]],
  ['bronze and forest', [26, 0.6, 0.85], [130, 0.5], null, [40, 0.55, 0.95]], ['white enamel and teal', [0, 0.03, 1.15], [180, 0.55], [200, 0.12, 1], [25, 0.6, 0.45]]];
const isArmor = (p) => { const [h, s, v] = hsv(p[0], p[1], p[2]); return h >= 25 && h <= 60 && s > 0.12 && v > 0.45 && !isWing(p); }, isTab = (p) => { const [h, s, v] = hsv(p[0], p[1], p[2]); return h >= 200 && h <= 240 && s > 0.2 && v > 0.2; };
const cv = ground(5 * 150, 54, 'grass'); WAYS.forEach(([, A, T, Wl, Hc], j) => VS.forEach((v, i) => { const k0 = `${v}/idle/south`, src = frames(`${D}/clean/${FX[k0] || k0}`)[0], im = redWings(slimTabard(src), Hc ? Hc[0] : 355, Hc ? Math.min(1, Hc[1] / 0.62) : 1), o = { width: im.width, height: im.height, data: new Uint8Array(im.data) };
  for (let q = 0; q < im.data.length; q += 4) { const p = im.data.subarray(q, q + 4); if (!p[3]) continue; const [h, s, vv] = hsv(p[0], p[1], p[2]);
    if (Hc && isHair(src.data.subarray(q, q + 4))) o.data.set(rgb(Hc[0], Hc[1], Math.min(1, vv * Hc[2] * 1.3)), q); else if (A && isArmor(src.data.subarray(q, q + 4))) o.data.set(rgb(A[0], A[1], Math.min(1, vv * A[2])), q); else if (T && isTab(p) && !isWing(src.data.subarray(q, q + 4))) o.data.set(rgb(T[0], T[1], vv), q); else if (Wl && isWing(src.data.subarray(q, q + 4))) o.data.set(rgb(Wl[0], Wl[1], Math.min(1, vv * Wl[2])), q); }
  blit(cv, o, j * 150 + i * 48 + 2, 2); }));
const s = 3, O = { width: cv.width * s, height: cv.height * s, data: new Uint8Array(cv.width * s * cv.height * s * 4) }; for (let y = 0; y < O.height; y++) for (let x = 0; x < O.width; x++) { const q = (((y / s) | 0) * cv.width + ((x / s) | 0)) * 4; O.data.set(cv.data.subarray(q, q + 4), (y * O.width + x) * 4); }
writeFileSync(`${R}/jamal-valkyrie-dye2-x3.png`, encodePNG(O)); console.log('valkyrie: baked', Object.keys(FIN).length, 'facings; gif', g1.length, 'parade', g2.length);
