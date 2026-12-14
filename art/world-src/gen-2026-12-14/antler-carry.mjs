// antler-carry.mjs <src clip dir> <out dir> (0 gens): the stag-hunter's antler shows in frame 0 of a profile clip and is lost once he
// crouches to shoot. Takes the antler (pale cream pixels above the hood top in frame 0) and lays it on every frame relative to that
// frame's hood top (topmost green pixel), only where the frame has no pale pixels above its hood already.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs';
const [src, out] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const files = readdirSync(src).filter((n) => /^\d+\.png$/.test(n)).sort((a, b) => parseInt(a) - parseInt(b)); const ims = files.map((f) => decodePNG(readFileSync(src + '/' + f)));
const px = (im, x, y) => im.data.subarray((y * im.width + x) * 4, (y * im.width + x) * 4 + 4);
const green = (p) => p[3] > 127 && p[1] > p[0] + 15 && p[1] > p[2] + 15; const pale = (p) => p[3] > 127 && p[0] > 170 && p[1] > 160 && p[2] > 120 && Math.abs(p[0] - p[1]) < 40;
const top = (im) => { for (let y = 0; y < im.height; y++) { const xs = []; for (let x = 0; x < im.width; x++) if (green(px(im, x, y))) xs.push(x); if (xs.length) return [Math.round((xs[0] + xs.at(-1)) / 2), y]; } };
const [hx, hy] = top(ims[0]); const ant = [];
for (let y = 0; y < hy + 2; y++) for (let x = 0; x < ims[0].width; x++) { const p = px(ims[0], x, y); if (pale(p) || (p[3] > 127 && y < hy)) ant.push([x - hx, y - hy, [...p]]); }
ims.forEach((im, i) => { const [tx, ty] = top(im); let has = 0; for (let y = 0; y < ty; y++) for (let x = 0; x < im.width; x++) if (pale(px(im, x, y))) has++;
  if (has < 3) for (const [dx, dy, c] of ant) { const X = tx + dx, Y = ty + dy; if (X >= 0 && Y >= 0 && X < im.width && Y < im.height && px(im, X, Y)[3] < 128) im.data.set(c, (Y * im.width + X) * 4); }
  writeFileSync(out + '/' + files[i], encodePNG(im)); console.log(files[i], has < 3 ? 'antler laid' : 'kept'); });
