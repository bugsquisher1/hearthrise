// node mapview.mjs <root> <mapId> out.png [--bare] [--folk]  : whole map as the game lays it: sheet, painter, objects by foot
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [root, id, out, ...fl] = process.argv.slice(2), R = root + '/', imp = (p) => import(pathToFileURL(R + p).href);
const { decodePNG, encodePNG } = await imp('tools/world-art/png.mjs');
const { WORLD_MAPS } = await imp('src/data/world/maps/index.js');
const { openManifest } = await imp('src/data/world/art-budget.js');
const MC = await imp('src/world/core/map-compile.js'), TR = await imp('src/data/world/drawn.js');
const { createGroundPainter, surface } = await imp('src/world/core/ground-paint.js');
const { PALETTE_ALL } = await imp('src/data/world/palette.js');
const T = 32, row = WORLD_MAPS.find((m) => m.id === id);
const side = {};
for (const set of readdirSync(R + 'art/world')) { let fs; try { fs = readdirSync(R + 'art/world/' + set); } catch { continue; } for (const f of fs) if (f.endsWith('.json')) side[f.slice(0, -5)] = side[f.slice(0, -5)] || set; }
const sc = (k) => JSON.parse(readFileSync(R + `art/world/${side[k]}/${k}.json`, 'utf8')), pic = (k) => decodePNG(readFileSync(R + `art/world/${side[k]}/${k}.png`));
const W = row.rows[0].length, H = row.rows.length, pw = W * T, ph = H * T;
const sheet = pic(row.ground), px = new Uint32Array(Uint8Array.from(sheet.data).buffer);
console.log('sheet', sheet.width, sheet.height, 'sets', side[row.ground]);
const own = (x, y) => row.legend[(row.rows[y] || '')[x]];
if (row.streets) {
  const at = JSON.parse(readFileSync(R + 'assets/world/atlas-townside.json', 'utf8')), man = openManifest(at), sh = decodePNG(readFileSync(R + 'assets/world/atlas-townside.png'));
  const pg = [sh]; for (const n of ['.2', '.3']) try { pg.push(decodePNG(readFileSync(R + 'assets/world/atlas-townside' + n + '.png'))); } catch {}
  const pal = Uint32Array.from(PALETTE_ALL), idx = new Map(PALETTE_ALL.map((v, i) => [v, i])), HOW = { cobble: { stones: true, joint: 48 }, gravel: { stones: true, joint: 52 } }, S = {};
  const terr = man.terrains || man.terrain;
  for (const tid of row.streets.textures) {
    const t = terr[tid], name = tid.split('_')[1], cols = t.cycle[0], n = cols * T, P = pg[t.page || 0], b = new Uint32Array(Uint8Array.from(P.data).buffer), o = new Uint8Array(n * n);
    t.tiles['1111'].forEach(([sx, sy], i) => { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) o[(Math.floor(i / cols) * T + y) * n + (i % cols) * T + x] = idx.get(b[(sy + y) * P.width + sx + x]) ?? 0; });
    S[name] = surface(o, n, n, pal, HOW[name]);
  }
  const wet = row.streets.water || [], lots = row.streets.lots || {}, st = row.streets;
  const walls = (row.objects || []).flatMap((ob) => { if (!side[ob.id]) return []; const s = sc(ob.id); if (!['hall', 'building', 'landmark', 'lot'].includes(s.class)) return []; const wide = Math.min(s.footprint[0], (s.frame[0] - 20) / T), deep = Math.min(s.footprint[1], 4); return [{ rect: [ob.x + (s.footprint[0] - wide) / 2, ob.y + s.footprint[1] - deep, wide, deep], cast: Math.min(72, s.frame[1] * 0.24) }]; });
  const by = (x, y) => lots[own(x, y)] || (st.hand ? null : (st.tiles || {})[own(x, y)] || null);
  const P = createGroundPainter({ plan: { ...st, walls, by, plots: st.plots || [], wood: st.wood ? (x, y) => st.wood.includes(own(x, y)) : null }, surfaces: S, pal, w: W, h: H, T, water: (x, y) => wet.includes(own(x, y)), keep: () => false });
  const t0 = Date.now();
  for (let cy = 0; cy < ph; cy += 512) for (let cx = 0; cx < pw; cx += 512) { const o = P.paint(cx, cy, 512, new Uint32Array(512 * 512)); for (let y = 0; y < 512 && cy + y < ph; y++) for (let x = 0; x < 512 && cx + x < pw; x++) { const i = (cy + y) * pw + cx + x; if (px[i] === st.open >>> 0) px[i] = o[y * 512 + x]; } }
  console.log('paint ms', Date.now() - t0);
}
const L = (v) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(v & 255) + 0.7152 * f((v >> 8) & 255) + 0.0722 * f((v >> 16) & 255); };
{ const ls = []; for (const [x, y] of row.spawns) for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) ls.push(L(px[(y * T + j) * pw + x * T + i])); ls.sort((a, b) => a - b); console.log('floor lum under spawns: median', ls[ls.length >> 1].toFixed(3), 'p10', ls[ls.length / 10 | 0].toFixed(3), 'p90', ls[ls.length * 9 / 10 | 0].toFixed(3)); }
if (!fl.includes('--bare')) {
  const cache = {}, put = [];
  const miss = new Set();
  for (const o of row.objects) { if (!side[o.id]) { miss.add(o.id); continue; } const s = cache[o.id] ||= { s: sc(o.id), p: pic(o.id) }; put.push({ ...s, x: o.x * T + s.s.footprint[0] * T / 2, y: (o.y + s.s.footprint[1]) * T - 1, flat: s.s.class === 'decal' }); }
  if (fl.includes('--folk')) { const ms = fl.filter((f) => f.startsWith('+')).map((f) => f.slice(1)); row.spawns.forEach(([x, y], i) => { if (i % 2) return; const k = ms[(i >> 1) % ms.length], s = cache[k] ||= { s: sc(k), p: pic(k) }; put.push({ ...s, x: x * T + 16, y: y * T + 28, unit: true }); }); }
  put.sort((a, b) => (b.flat ? 1 : 0) - (a.flat ? 1 : 0) || a.y - b.y);
  for (const { s, p, x, y } of put) {
    const [fw, fh] = s.frame, [ax, ay] = s.anchor_px || s.anchor || [fw / 2, fh - 1];
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) { const q = (j * p.width + i) * 4; if (p.data[q + 3] < 128) continue; const X = Math.round(x - ax + i), Y = Math.round(y - ay + j); if (X < 0 || Y < 0 || X >= pw || Y >= ph) continue; px[Y * pw + X] = (0xff000000 | (p.data[q + 2] << 16) | (p.data[q + 1] << 8) | p.data[q]) >>> 0; }
  }
  if (miss.size) console.log('no art:', [...miss].join(' '));
}
const { writeFileSync } = await import('node:fs');
writeFileSync(out, encodePNG({ width: pw, height: ph, data: Buffer.from(px.buffer) }));
