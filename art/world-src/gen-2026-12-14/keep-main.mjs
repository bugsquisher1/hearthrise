// keep-main.mjs <in dir> <out dir> (0 gens): keeps only the largest 8-connected opaque component of each frame, dropping the
// detached marks the still route adds over a body (streaks, puffs, a floating plume). A mark that touches the body stays: read after.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, join } from './plx.mjs';
const [src, out] = process.argv.slice(2); mkdirSync(out, { recursive: true }); let dropped = 0;
for (const f of readdirSync(src).filter((f) => f.endsWith('.png'))) {
  const im = decodePNG(readFileSync(join(src, f))), W = im.width, H = im.height, d = im.data, lab = new Int32Array(W * H).fill(-1); const sizes = [];
  for (let p = 0; p < W * H; p++) { if (d[p * 4 + 3] === 0 || lab[p] >= 0) continue; const id = sizes.length; let n = 0; const st = [p]; lab[p] = id;
    while (st.length) { const q = st.pop(); n++; const x = q % W, y = (q / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const r = Y * W + X; if (d[r * 4 + 3] && lab[r] < 0) { lab[r] = id; st.push(r); } } }
    sizes.push(n); }
  const keep = sizes.indexOf(Math.max(...sizes));
  for (let p = 0; p < W * H; p++) if (lab[p] >= 0 && lab[p] !== keep) { d[p * 4 + 3] = 0; dropped++; }
  writeFileSync(join(out, f), encodePNG(im));
}
console.log(out, 'dropped px', dropped);
