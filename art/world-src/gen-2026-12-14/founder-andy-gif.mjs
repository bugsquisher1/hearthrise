// founder-andy-gif.mjs: founder-andy-x3.gif (hammer+shield and great hammer side by side; idle 16, walk 16, attack 8; rows S and E)
// and founder-andy-parade-x3.gif (both versions walking in all 8 facings). Effect: skins5-fx andy_paladin. Fix dirs from fixes.json.
import { writeFileSync, readFileSync, existsSync } from 'node:fs'; import { frames, blit, ground } from './ward3-fx-lib.mjs'; import { withSkinFx } from './skins5-fx.mjs'; import { encodeGIF } from './gif.mjs';
const B = 'founder-club/andy/full', FX = existsSync(`${B}/fixes.json`) ? JSON.parse(readFileSync(`${B}/fixes.json`, 'utf8')) : {}, V = ['sword', 'twohand'];
const src = (v, c, d) => `${B}/clean/${FX[`${v}/${c}/${d}`] || `${v}/${c}/${d}`}`;
const seq = []; for (let t = 0; t < 16; t++) seq.push(['idle', t]); for (let t = 0; t < 16; t++) seq.push(['walk', t]); for (let t = 0; t < 8; t++) seq.push(['attack', t]);
const a = seq.map(([c, t], g) => { const cv = ground(96, 96, 'grass'); ['south', 'east'].forEach((d, r) => V.forEach((v, i) => { const F = frames(src(v, c, d)), k = c === 'attack' ? Math.min(t, F.length - 1) : t % F.length; blit(cv, withSkinFx('andy_paladin', F[k], g, d, { c, i: k, n: F.length }), i * 48, r * 48); })); return cv; });
writeFileSync('../../review/gen-2026-12-14/founder-andy-x3.gif', encodeGIF(a, 10, 3));
const D8 = ['south', 'south-west', 'west', 'north-west', 'north', 'north-east', 'east', 'south-east'], p = [];
for (let t = 0; t < 16; t++) { const cv = ground(44 * 8, 44 * 2, 'grass'); V.forEach((v, r) => D8.forEach((d, i) => { const F = frames(src(v, 'walk', d)); blit(cv, withSkinFx('andy_paladin', F[t % F.length], t, d, { c: 'walk', i: t % F.length, n: F.length }), i * 44 - 2, r * 44 - 4); })); p.push(cv); }
writeFileSync('../../review/gen-2026-12-14/founder-andy-parade-x3.gif', encodeGIF(p, 10, 3)); console.log('gifs', a.length, p.length);
