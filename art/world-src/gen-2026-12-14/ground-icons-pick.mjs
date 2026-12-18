// ground-icons-pick.mjs <gid> <picks.json> (0 gens): heads and part icons for a ground. picks.json: { id: [group, cand, verdict, read, kind] }
// (kind head|part|item). Each pick keeps its largest 8-connected part (a call's cells carry slivers of their neighbours), binary alpha,
// trimmed and centred on 32x32 -> <gid>/picks/icons/<id>.png; rows merged into <gid>/import-list.json (kind 'icon'); sheet
// ../../review/gen-2026-12-14/<gid>-icons-x3.png.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs'; import { execFileSync } from 'node:child_process';
const [G, pf] = process.argv.slice(2), P = JSON.parse(readFileSync(pf, 'utf8')), N = JSON.parse(readFileSync(`${G}/icons/note.json`, 'utf8')).calls;
mkdirSync(`${G}/picks/icons`, { recursive: true }); const IL = `${G}/import-list.json`, L = existsSync(IL) ? JSON.parse(readFileSync(IL, 'utf8')) : { rows: [] }; const files = [];
for (const [id, [g, c, verdict, read, kind]] of Object.entries(P)) { const im = decodePNG(readFileSync(`${G}/icons/${g}/${c}.png`)), W = im.width, H = im.height, lab = new Int32Array(W * H).fill(-1), sz = [];
  for (let p = 0; p < W * H; p++) { if (im.data[p * 4 + 3] < 128 || lab[p] >= 0) continue; const k2 = sz.length, st = [p]; lab[p] = k2; let n = 0; while (st.length) { const q = st.pop(); n++; const x = q % W, y = (q / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const r = Y * W + X; if (im.data[r * 4 + 3] >= 128 && lab[r] < 0) { lab[r] = k2; st.push(r); } } } sz.push(n); }
  const k = sz.indexOf(Math.max(...sz)); let x0 = 99, x1 = -1, y0 = 99, y1 = -1; for (let p = 0; p < W * H; p++) if (lab[p] === k) { const x = p % W, y = (p / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const o = { width: 32, height: 32, data: new Uint8Array(32 * 32 * 4) }, ox = ((32 - (x1 - x0 + 1)) >> 1) - x0, oy = ((32 - (y1 - y0 + 1)) >> 1) - y0;
  for (let p = 0; p < W * H; p++) if (lab[p] === k) { const X = (p % W) + ox, Y = ((p / W) | 0) + oy; if (X < 0 || Y < 0 || X > 31 || Y > 31) continue; o.data.set(im.data.subarray(p * 4, p * 4 + 3), (Y * 32 + X) * 4); o.data[(Y * 32 + X) * 4 + 3] = 255; }
  const f = `${G}/picks/icons/${id}.png`; writeFileSync(f, encodePNG(o)); files.push(f);
  L.rows = L.rows.filter((r) => !(r.id === id && r.clip === 'icon')); L.rows.push({ set: G, id, clip: 'icon', kind, source: `art/world-src/gen-2026-12-14/${f}`, verdict, size: `${x1 - x0 + 1}x${y1 - y0 + 1}`, pixellab: { job: N[g].job, object: N[g].object, candidate: `${g}/${c}` }, reason: read }); }
writeFileSync(IL, JSON.stringify(L, null, 1)); execFileSync('node', ['items-own/sheet.mjs', `../../review/gen-2026-12-14/${G}-icons-x3.png`, '3', '12', ...files]); console.log(files.length, 'icons');
