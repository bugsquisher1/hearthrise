// friend-valkyrie-weapons-sheet.mjs (0 gens): jamal-valkyrie-weapons-x4.png, the 3 weapons before (left) and after (right) the spruce-up,
// south and east idle, on grass, x4.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs'; import { blit, ground } from './ward3-fx-lib.mjs';
import { slimTabard } from './friend-valkyrie-tabard.mjs'; import { redWings } from './friend-valkyrie-wings.mjs'; import { weaponUp } from './friend-valkyrie-weapons.mjs';
const D = 'friend-valkyrie/final', FX = JSON.parse(readFileSync(`${D}/fixes.json`, 'utf8')), cv = ground(48 * 4 + 16, 48 * 3, 'grass');
for (let y = 0; y < cv.height; y++) for (let x = 96; x < 112; x++) cv.data.set([24, 22, 26, 255], (y * cv.width + x) * 4);
['sword', 'spear', 'twohand'].forEach((v, r) => ['south', 'east'].forEach((d, i) => { const k = `${v}/idle/${d}`, im = redWings(slimTabard(decodePNG(readFileSync(`${D}/clean/${FX[k] || k}/0.png`)))); blit(cv, im, i * 48, r * 48); blit(cv, weaponUp(im, v).im, 112 + i * 48, r * 48); }));
const s = 4, o = { width: cv.width * s, height: cv.height * s, data: new Uint8Array(cv.width * s * cv.height * s * 4) }; for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) { const i = (((y / s) | 0) * cv.width + ((x / s) | 0)) * 4; o.data.set(cv.data.subarray(i, i + 4), (y * o.width + x) * 4); }
writeFileSync('../../review/gen-2026-12-14/jamal-valkyrie-weapons-x4.png', encodePNG(o));
