// skins5-gif.mjs <skin> [letter]: skins5-<letter>-x3.gif = the four weapon versions side by side (sword, two-hander, bow, staff),
// row 1 facing south, row 2 facing east; idle 16 frames, walk 16, attack 8 then back to idle. Effect on. Grass ground.
import { writeFileSync } from 'node:fs'; import { frames, blit, ground } from './ward3-fx-lib.mjs'; import { src, VERS } from './skins5-pick.mjs'; import { withSkinFx } from './skins5-fx.mjs'; import { encodeGIF } from './gif.mjs';
const [skin, letter] = process.argv.slice(2); const seq = []; for (let t = 0; t < 16; t++) seq.push(['idle', t]); for (let t = 0; t < 16; t++) seq.push(['walk', t]); for (let t = 0; t < 8; t++) seq.push(['attack', t]);
const out = []; seq.forEach(([c, t], g) => { const cv = ground(48 * 4, 96, 'grass'); ['south', 'east'].forEach((d, r) => VERS.forEach((v, i) => { const F = frames(src(skin, v, c, d)); const k = c === 'attack' ? Math.min(t, F.length - 1) : t % F.length; blit(cv, withSkinFx(skin, F[k], g, d, { c, i: k, n: F.length }), i * 48, r * 48); })); out.push(cv); });
writeFileSync(`../../review/gen-2026-12-14/skins5-${letter || skin}-x3.gif`, encodeGIF(out, 10, 3)); console.log('gif', out.length);
