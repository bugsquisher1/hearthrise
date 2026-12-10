// clean.mjs <batchdir...> (0 gens): lane/art-gen-1209-morrow. Each roll copied to clean/<same path> with the rolls' added effects cut:
// per frame, a pixel whose colour is far from every colour of frame 0 (the shipped still) is dropped, then every opaque island not
// touching the frame's largest one is dropped (sparks, flecks, a detached swoosh). Nothing is moved or drawn. The read judges the result.
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG } from '../../../../tools/world-art/png.mjs';
const FAR = 48 * 48;
function cleanRoll(dir, out) {
  const files = readdirSync(dir).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b));
  const fr = files.map((f) => decodePNG(readFileSync(join(dir, f)))), a = fr[0], cols = new Set();
  for (let i = 0; i < a.width * a.height; i++) if (a.data[i * 4 + 3] >= 128) cols.add(a.data[i * 4] << 16 | a.data[i * 4 + 1] << 8 | a.data[i * 4 + 2]);
  const pal = [...cols].map((c) => [c >> 16, (c >> 8) & 255, c & 255]);
  mkdirSync(out, { recursive: true });
  fr.forEach((im, k) => {
    const W = im.width, H = im.height, on = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (im.data[i * 4 + 3] < 128) { im.data[i * 4 + 3] = 0; continue; }
      const r = im.data[i * 4], g = im.data[i * 4 + 1], b = im.data[i * 4 + 2];
      let best = 1e9; for (const c of pal) { const d = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2; if (d < best) best = d; }
      if (k > 0 && best > FAR) { im.data[i * 4 + 3] = 0; continue; }
      im.data[i * 4 + 3] = 255; on[i] = 1;
    }
    const lab = new Int32Array(W * H).fill(-1), size = [];
    for (let s = 0; s < W * H; s++) {
      if (!on[s] || lab[s] >= 0) continue;
      const id = size.length; let n = 0; const q = [s]; lab[s] = id;
      while (q.length) { const p = q.pop(); n++; const x = p % W, y = (p / W) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const t = Y * W + X; if (on[t] && lab[t] < 0) { lab[t] = id; q.push(t); } } }
      size.push(n);
    }
    const keep = size.indexOf(Math.max(...size));
    for (let i = 0; i < W * H; i++) if (on[i] && lab[i] !== keep) im.data[i * 4 + 3] = 0;
    writeFileSync(join(out, files[k]), encodePNG(im));
  });
}
for (const b of process.argv.slice(2)) (function walk(d) {
  const fs = readdirSync(d);
  if (fs.some((f) => /^\d+\.png$/.test(f))) cleanRoll(d, join('clean', d));
  for (const f of fs) if (statSync(join(d, f)).isDirectory()) walk(join(d, f));
})(b);
console.log('cleaned');
