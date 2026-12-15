// box-check.mjs [--walk] <dir>... (0 gens): tools/world-art/anim-audit.mjs's [box] rule on clip folders: over all frames (every pixel with
// alpha >= 128), the range of box width, box height and box centre x must each stay within 4 px (an idle) or 12 px (--walk).
import { readFileSync, readdirSync } from 'node:fs'; import { decodePNG } from './plx.mjs';
const a = process.argv.slice(2), walk = a[0] === '--walk', dirs = walk ? a.slice(1) : a, lim = walk ? 12 : 4;
const box = (im) => { let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
const rng = (v) => Math.max(...v) - Math.min(...v);
for (const dir of dirs) { const B = readdirSync(dir).filter((f) => /^\d+\.png$/.test(f)).map((f) => box(decodePNG(readFileSync(`${dir}/${f}`))));
  const sw = rng(B.map((b) => b[2] - b[0])), sh = rng(B.map((b) => b[3] - b[1])), sm = rng(B.map((b) => (b[0] + b[2]) / 2));
  console.log(sw > lim || sh > lim || sm > lim ? 'FAIL' : 'PASS', `${sw}x${sh} slide ${sm}`, dir); }
