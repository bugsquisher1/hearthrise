// box-check.mjs [--walk] <dir>... (0 gens): tools/world-art/anim-audit.mjs's [box] rule on clip folders: over all frames (every pixel with
// alpha >= 128), the range of box width, box height and box centre x must each stay within 4 px (an idle) or 12 px (--walk), and for idles the "alive" rule below. With --walk
// it also applies the importer's [frames] rule: a facing must have the same frame count as most of its sibling facings (same parent dir).
import { readFileSync, readdirSync } from 'node:fs'; import { decodePNG } from './plx.mjs';
const a = process.argv[1] && process.argv[1].endsWith('box-check.mjs') ? process.argv.slice(2) : [], walk = a[0] === '--walk', dirs = walk ? a.slice(1) : a, lim = walk ? 12 : 4;
const box = (im) => { let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
const rng = (v) => Math.max(...v) - Math.min(...v), frames = (d) => readdirSync(d).filter((f) => /^\d+\.png$/.test(f)), count = {};
for (const d of dirs) { const p = d.replace(/\/[^/]+$/, ''); (count[p] ||= []).push(frames(d).length); }
const mode = (v) => { const c = {}; for (const x of v) c[x] = (c[x] || 0) + 1; return +Object.entries(c).sort((x, y) => y[1] - x[1])[0][0]; };
const mask = (im) => { const m = new Uint8Array(im.width * im.height); for (let p = 0; p < m.length; p++) m[p] = im.data[p * 4 + 3] >= 128 ? 1 : 0; return m; }, xor = (a, b) => { let n = 0; for (let p = 0; p < a.length; p++) if (a[p] !== b[p]) n++; return n; };
export function alive(M) { const off = Math.max(...M.map((m) => xor(m, M[0]))); let pair = 0; for (let i = 1; i < M.length; i++) for (let j = i + 1; j < M.length; j++) pair = Math.max(pair, xor(M[i], M[j])); return { ok: off >= 12 && pair >= 6, off, pair }; }
if (dirs.length) for (const dir of dirs) { const F = frames(dir).sort((x, y) => parseInt(x) - parseInt(y)), IM = F.map((f) => decodePNG(readFileSync(`${dir}/${f}`))), B = IM.map(box), A = walk ? null : alive(IM.map(mask));
  const sw = rng(B.map((b) => b[2] - b[0])), sh = rng(B.map((b) => b[3] - b[1])), sm = rng(B.map((b) => (b[0] + b[2]) / 2)), m = mode(count[dir.replace(/\/[^/]+$/, '')]), fc = walk && F.length !== m;
  console.log(sw > lim || sh > lim || sm > lim || fc || (A && !A.ok) ? 'FAIL' : 'PASS', `${sw}x${sh} slide ${sm}`, walk ? `frames ${F.length}/${m}` : `${A.ok ? 'alive' : 'STILL'} off ${A.off} pair ${A.pair}`, dir); }
// Idle "alive" rule (the game's idle porter): an idle needs at least one frame whose opaque mask differs from the still (frame 0) by
// 12 px or more, and two frames whose masks differ from each other by 6 px or more. Printed for idles (not --walk) as "alive"/"STILL".
