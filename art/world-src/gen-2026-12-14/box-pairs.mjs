// box-pairs.mjs <dir>... (0 gens): the importer builds an idle from a pair of raw frames that passes anim-audit [box] (width, height and
// centre x each within 4 px). Prints how many pairs pass and the calmest pair for each folder.
import { readFileSync, readdirSync } from 'node:fs'; import { decodePNG } from './plx.mjs';
const box = (im) => { let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
for (const dir of process.argv.slice(2)) { const F = readdirSync(dir).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)), B = F.map((f) => box(decodePNG(readFileSync(`${dir}/${f}`))));
  let ok = 0, best = null; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j], w = Math.abs((a[2] - a[0]) - (b[2] - b[0])), h = Math.abs((a[3] - a[1]) - (b[3] - b[1])), m = Math.abs((a[0] + a[2]) / 2 - (b[0] + b[2]) / 2), s = Math.max(w, h, m); if (s <= 4) ok++; if (s > 0 && (!best || s < best[0])) best = [s, i, j]; }
  console.log(ok ? 'PASS' : 'FAIL', ok, 'pairs; calmest', best && `${best[1]}-${best[2]} (${best[0]} px)`, dir); }
