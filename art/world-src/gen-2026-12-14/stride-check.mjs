// stride-check.mjs <ground-final>... (0 gens): the stride rule for walks (owner feedback 2026-12-15: legs splitting too wide).
// Feet = the box width of a frame's bottom 15% of its body height. Shoulder = the widest row of the still's upper body (rows 20-40% down).
// A walk frame splits when its feet exceed max(shoulder, the still's own feet) + an allowance by facing: front/back (south, north) 2 px,
// diagonals 10% of body height, profiles (west, east) 15% of body height (a side view shows the step's length, a front view only the split).
// Bodies in stride-exempt.json (four-legged, many-legged, rooted or legless) are skipped and named.
import { readFileSync, readdirSync, existsSync } from 'node:fs'; import { decodePNG } from './plx.mjs';
export const EXEMPT = JSON.parse(readFileSync(new URL('./stride-exempt.json', import.meta.url)));
const rows = (im) => { const R = []; for (let y = 0; y < im.height; y++) { let x0 = 1e9, x1 = -1; for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } R.push(x1 < 0 ? null : [x0, x1]); } return R; };
const span = (R) => { const Y = R.map((r, y) => (r ? y : -1)).filter((y) => y >= 0); return [Y[0], Y[Y.length - 1]]; };
export function shoulder(still) { const R = rows(still), [t, b] = span(R), h = b - t + 1; let w = 0; for (let y = t + Math.floor(h * 0.2); y <= t + Math.floor(h * 0.4); y++) if (R[y]) w = Math.max(w, R[y][1] - R[y][0] + 1); return w; }
export function feet(im) { const R = rows(im), [t, b] = span(R), h = b - t + 1; let x0 = 1e9, x1 = -1; for (let y = b - Math.max(1, Math.round(h * 0.15)) + 1; y <= b; y++) if (R[y]) { x0 = Math.min(x0, R[y][0]); x1 = Math.max(x1, R[y][1]); } return x1 - x0 + 1; }
export function limit(still, facing) { const R = rows(still), [t, b] = span(R), h = b - t + 1, k = /^(south|north)$/.test(facing) ? 0 : /-/.test(facing) ? 0.1 : 0.15; return Math.max(shoulder(still), feet(still)) + Math.max(2, Math.round(k * h)); }
export const splits = (still, facing, frames) => { const L = limit(still, facing); return frames.map((im, i) => (feet(im) > L ? i : -1)).filter((i) => i >= 0); };
export function stride(stillPath, walkDir, facing) { const s = decodePNG(readFileSync(stillPath)), F = readdirSync(walkDir).filter((f) => /^\d+\.png$/.test(f)).sort((x, y) => parseInt(x) - parseInt(y)), IM = F.map((f) => decodePNG(readFileSync(`${walkDir}/${f}`))); return { limit: limit(s, facing), feet: IM.map(feet), bad: splits(s, facing, IM) }; }
if (process.argv[1] && process.argv[1].endsWith('stride-check.mjs')) { let any = 0; for (const G of process.argv.slice(2)) { const g = G.replace(/\/$/, '').replace(/-final$/, '').replace(/^.*\//, ''); let n = 0, f = 0; const ex = [];
  for (const b of readdirSync(G)) { if (!existsSync(`${G}/${b}/walk`)) continue; if ((EXEMPT[g] || {})[b]) { ex.push(b); continue; }
    for (const d of readdirSync(`${G}/${b}/walk`)) { n++; const r = stride(`${G}/${b}/rot/${d}.png`, `${G}/${b}/walk/${d}`, d); if (r.bad.length) { f++; console.log('FAIL', `${b}/walk/${d}`, 'limit', r.limit, 'feet', r.feet.join(','), 'split', r.bad.join(',')); } } }
  any += f; console.log(`${g}: ${f}/${n} walk facings fail; exempt: ${ex.join(', ') || 'none'}`); } process.exitCode = any ? 1 : 0; }
