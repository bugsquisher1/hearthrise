// mounts2-base.mjs <animal.png> <knight.png> <out.png> <dx> <dy> (0 gens): a 96x96 frame with the animal's bottom-centre at (48,90) and the
// standing knight laid over it, his feet bottom-centre at the animal's saddle top (the topmost opaque pixel in the saddle column) + dy,
// the saddle column being the animal's bbox centre + dx. The edit tool then seats him (the method that made the pony rider).
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs';
const [an, kn, out, dx, dy, from] = process.argv.slice(2); const A = decodePNG(readFileSync(an)), K = decodePNG(readFileSync(kn)); const W = 96, H = 96, c = new Uint8Array(W * H * 4);
const box = (im) => { let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 127) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x0, x1, y0, y1 }; };
const lay = (im, ox, oy) => { for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4; if (im.data[s + 3] < 128) continue; const X = x + ox, Y = y + oy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; c.set(im.data.subarray(s, s + 4), (Y * W + X) * 4); } };
const a = box(A), aox = 48 - Math.round((a.x0 + a.x1) / 2), aoy = 90 - a.y1; lay(A, aox, aoy);
const sx = 48 + +dx; let sy = 0; for (let y = +(from || 0); y < H; y++) if (c[(y * W + sx) * 4 + 3] > 127) { sy = y; break; }
const k = box(K), kh = k.y1 - k.y0; // feet at saddle top + dy + 60 % of his height: his hips sit on the saddle
lay(K, sx - Math.round((k.x0 + k.x1) / 2), sy + +dy + Math.round(kh * 0.45) - k.y1);
writeFileSync(out, encodePNG({ width: W, height: H, data: c })); console.log(out, 'saddle', sx, sy);
