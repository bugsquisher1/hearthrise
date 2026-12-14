// skins5-flashfix.mjs <skin>: attack clips (not staff, whose casts are the point) where a frame carries a big generated flash: a frame
// whose count of very bright pixels (value > .9, sat < .45) exceeds frame 0's by more than 18 is replaced by the previous kept frame; a clip with more than 2 such frames is left alone (the weapon itself is bright, not a flash).
// Writes clean/<v>/attack-ff/<facing> and records it in fixes.json (only when a frame changed). Prints what changed.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs'; import { hsv } from './friend-valkyrie-wings.mjs';
const skin = process.argv[2], D = process.env.SKDIR || `skins5/${skin}`, FX = existsSync(`${D}/fixes.json`) ? JSON.parse(readFileSync(`${D}/fixes.json`, 'utf8')) : {};
const bright = (im) => { let n = 0; for (let i = 0; i < im.data.length; i += 4) { if (!im.data[i + 3]) continue; const [, s, v] = hsv(im.data[i], im.data[i + 1], im.data[i + 2]); if (v > 0.9 && s < 0.45) n++; } return n; };
const out = [];
for (const v of (process.env.ONLYV ? process.env.ONLYV.split(',') : ['sword', 'twohand', 'bow', 'spear'])) for (const d of ['south', 'south-west', 'west', 'north-west', 'north', 'north-east', 'east', 'south-east']) {
  const key = `${v}/attack/${d}`, src = `${D}/clean/${FX[key] || key}`; if (!existsSync(src)) continue; const fs = readdirSync(src).filter((f) => f.endsWith('.png')).sort((a, b) => parseInt(a) - parseInt(b));
  const F = fs.map((f) => decodePNG(readFileSync(`${src}/${f}`))), b0 = bright(F[0]); let last = F[0], ch = 0; const R = F.map((im) => { if (bright(im) - b0 > 18) { ch++; return last; } last = im; return im; });
  if (!ch || ch > 2) continue; const dst = `${D}/clean/${v}/attack-ff/${d}`; mkdirSync(dst, { recursive: true }); R.forEach((im, i) => writeFileSync(`${dst}/${fs[i]}`, encodePNG(im))); FX[key] = `${v}/attack-ff/${d}`; out.push(`${v}/${d}:${ch}`); }
writeFileSync(`${D}/fixes.json`, JSON.stringify(FX, null, 1)); console.log(skin, 'flash frames replaced', out.join(' ') || 'none');
