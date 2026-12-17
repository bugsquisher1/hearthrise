// pick.mjs (0 gens): the 5 last-pool Signature icons from calls sig-last and sig-last-r2 (tally, idol, lantern re-rolled bigger) (slot i = ids[i % 5]), read at x3 on the slot colour; each pick
// keeps only its largest 8-connected part (the call's cells carry slivers of their neighbours), alpha made binary, trimmed and centred
// on 32x32 -> picks/<id>.png, import-list.json, ../../review/gen-2026-12-14/signatures-last-pool-x3.png (placeholder above, new below).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs'; import { execFileSync } from 'node:child_process';
const NC = JSON.parse(readFileSync('signatures-last-pool/note.json', 'utf8')).calls;
const P = { fleshers_strop: ['c10', 'pass', 'stained leather strop with a brass buckle and a hooked blade'], burnmasters_tally: ['r2/c00', 'pass', 'r2: charred tally board with rows of ember-glowing notches on a cord loop'],
  sallows_wreath: ['c02', 'pass', 'woven rush wreath with white bog-cotton tufts'], kobold_idol: ['r2/c10', 'pass', 'r2: carved cobalt kobold idol, big ears, pale gem eyes, cord loop'], grave_lantern: ['r2/c11', 'pass', 'r2: wide grey iron lantern with a cold pale light and a hooked handle'] };
mkdirSync('signatures-last-pool/picks', { recursive: true }); const rows = [], old = [], nw = [];
for (const [id, [c, verdict, read]] of Object.entries(P)) { const g = c.startsWith('r2/') ? 'sig-last-r2' : 'sig-last', cc = c.replace('r2/', ''), N = NC[g], im = decodePNG(readFileSync(`signatures-last-pool/${g}/${cc}.png`)), W = im.width, H = im.height, lab = new Int32Array(W * H).fill(-1), sz = [];
  for (let p = 0; p < W * H; p++) { if (im.data[p * 4 + 3] < 128 || lab[p] >= 0) continue; const id2 = sz.length, st = [p]; lab[p] = id2; let n = 0; while (st.length) { const q = st.pop(); n++; const x = q % W, y = (q / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const r = Y * W + X; if (im.data[r * 4 + 3] >= 128 && lab[r] < 0) { lab[r] = id2; st.push(r); } } } sz.push(n); }
  const k = sz.indexOf(Math.max(...sz)); let x0 = 99, x1 = -1, y0 = 99, y1 = -1; for (let p = 0; p < W * H; p++) if (lab[p] === k) { const x = p % W, y = (p / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const o = { width: 32, height: 32, data: new Uint8Array(32 * 32 * 4) }, ox = ((32 - (x1 - x0 + 1)) >> 1) - x0, oy = ((32 - (y1 - y0 + 1)) >> 1) - y0;
  for (let p = 0; p < W * H; p++) if (lab[p] === k) { const X = (p % W) + ox, Y = ((p / W) | 0) + oy; if (X < 0 || Y < 0 || X > 31 || Y > 31) continue; o.data.set(im.data.subarray(p * 4, p * 4 + 3), (Y * 32 + X) * 4); o.data[(Y * 32 + X) * 4 + 3] = 255; }
  const f = `signatures-last-pool/picks/${id}.png`; writeFileSync(f, encodePNG(o)); old.push(`../../../assets/icons-bundle/pixel/items/${id}.png`); nw.push(f);
  rows.push({ id, verdict, size: `${x1 - x0 + 1}x${y1 - y0 + 1}`, source: `art/world-src/gen-2026-12-14/${f}`, pixellab: { job: N.job, object: N.object, candidate: `${g}/${cc}` }, read }); }
writeFileSync('signatures-last-pool/import-list.json', JSON.stringify({ about: 'last-pool Signature icons, 12-15; palette hr-world-56-v2 forced; candidates, not wired', rows }, null, 1));
const ex = (f) => { try { readFileSync(f); return f; } catch { return '-'; } };
execFileSync('node', ['items-own/sheet.mjs', '../../review/gen-2026-12-14/signatures-last-pool-x3.png', '3', '5', ...old.map(ex), ...nw]);
console.log(rows.map((r) => r.id + ' ' + r.size).join('\n'));
