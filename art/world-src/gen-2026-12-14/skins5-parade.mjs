// skins5-parade.mjs: skins5-parade-x3.gif = all 20 (5 skins x 4 weapon versions) walking, effects on. Rows = skins, columns = sword,
// two-hander, bow, staff; 24 frames, walking south-east.
import { writeFileSync } from 'node:fs'; import { frames, blit, ground } from './ward3-fx-lib.mjs'; import { src, VERS } from './skins5-pick.mjs'; import { withSkinFx } from './skins5-fx.mjs'; import { encodeGIF } from './gif.mjs';
const SK = ['barrow_king', 'bellfounder', 'frost_reaver', 'pyre_sworn', 'mosslight_stalker'], out = [];
for (let t = 0; t < 24; t++) { const cv = ground(44 * 4, 44 * 5, 'grass'); SK.forEach((k, r) => VERS.forEach((v, i) => { const F = frames(src(k, v, 'walk', 'south-east')); const im = F[t % F.length]; blit(cv, withSkinFx(k, im, t, 'se', { c: 'walk', i: t % F.length, n: F.length }), i * 44 - 2, r * 44 - 4); })); out.push(cv); }
writeFileSync('../../review/gen-2026-12-14/skins5-parade-x3.gif', encodeGIF(out, 10, 3)); console.log('parade', out.length);
