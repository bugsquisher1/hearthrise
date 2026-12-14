// collar-carry.mjs <sidecar.json> <collar dir> <out.png> (0 gens): carries an edited collar through every frame of a unit sheet.
// Per facing, the collar is the set of pixels where the edited still (<collar dir>/<facing>.png) differs from the sheet's idle
// frame 0. Each frame of that facing is matched to the still around the collar (shift -8..8 px, the share of silhouette pixels that disagree over the
// neck window, the coat's brindle being laid per cell and so not comparable); where the match is close, the collar pixels are laid at that shift; a frame that does not match (a body lying
// down) is left as it is and listed.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG, join } from './plx.mjs';
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const [sc, cdir, out] = process.argv.slice(2); const j = JSON.parse(readFileSync(sc, 'utf8')); const im = decodePNG(readFileSync(join(sc, '..', j.source)));
const C = 64, W = im.width, px = (x, y) => (y * W + x) * 4; const rows = []; for (const a of j.anims) for (const [d, n] of Object.entries(a.dirs)) rows.push([a.name, d, n]);
const idleRow = Object.fromEntries(rows.map((r, i) => [r, i]).filter(([r]) => r[0] === 'idle').map(([r, i]) => [r[1], i]));
const skipped = [];
const masks = {}; for (const d of Object.keys(idleRow)) { const e = decodePNG(readFileSync(join(cdir, NAME[d] + '.png'))); const m = []; const r0 = idleRow[d] * C;
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const a = px(x, r0 + y), b = (y * C + x) * 4; const ea = e.data[b + 3] > 127, oa = im.data[a + 3] > 127;
    if (ea && (!oa || Math.abs(e.data[b] - im.data[a]) + Math.abs(e.data[b + 1] - im.data[a + 1]) + Math.abs(e.data[b + 2] - im.data[a + 2]) > 30)) m.push([x, y, e.data[b], e.data[b + 1], e.data[b + 2]]); }
  const xs = m.map((p) => p[0]), ys = m.map((p) => p[1]); masks[d] = { m, box: [Math.min(...xs) - 5, Math.min(...ys) - 5, Math.max(...xs) + 5, Math.max(...ys) + 5], r0 }; }
const ref = decodePNG(readFileSync(join(sc, '..', j.source)));
rows.forEach(([anim, d, n], ri) => { const M = masks[d]; if (!M) return; for (let f = 0; f < n; f++) { const fx = f * C, fy = ri * C; let best = [1e18, 0, 0];
  for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) { let s = 0, cnt = 0;
    for (let y = M.box[1]; y <= M.box[3]; y++) for (let x = M.box[0]; x <= M.box[2]; x++) { const X = x + dx, Y = y + dy; if (x < 0 || y < 0 || x >= C || y >= C || X < 0 || Y < 0 || X >= C || Y >= C) continue;
      const a = px(x, M.r0 + y), b = px(fx + X, fy + Y); const aa = ref.data[a + 3] > 127, ba = ref.data[b + 3] > 127; if (!aa && !ba) continue; cnt++;
      s += aa !== ba ? 1 : 0; }
    s = cnt ? s / cnt : 1e18; if (s < best[0]) best = [s, dx, dy]; }
  if (best[0] > 0.5) { skipped.push(`${anim}/${d}/${f}`); continue; }
  for (const [x, y, r, g, b] of M.m) { const X = x + best[1], Y = y + best[2]; if (X < 0 || Y < 0 || X >= C || Y >= C) continue; const i = px(fx + X, fy + Y); im.data[i] = r; im.data[i + 1] = g; im.data[i + 2] = b; im.data[i + 3] = 255; } } });
writeFileSync(out, encodePNG(im)); console.log(out, 'collar laid; not matched (left bare):', skipped.length, skipped.join(' '));
