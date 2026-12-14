// skins5-bellhelm.mjs (0 gens) [v2 12-14: dome lowered 3 more rows unless that reaches the brim (widest row below minus 2), then a low 3-row dome drawn over it in its own bronze shades, outlined]: the Bellfounder's pointed helm cut down to a rounded bell-dome with a small knob, on every clean
// frame of all four versions (owner 12-14: "needs a less pointy hat"). Per frame: body column = median x of the chest rows; going down
// from the top of a 13 px band around it, the spike is every row whose run through the column is narrower than DOME px; those rows
// are erased (run pixels only, so a weapon beside the head survives), the first wide row is rounded (its ends go to outline, an
// outline row goes over it) and a 2 px bronze knob with outline sits on top. A frame where the cut would erase more than 40 px is a
// weapon crossing the head: left as it is and counted. Writes clean/<v>/<clip>-helm/<facing>/ and points fixes.json at it.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs';
const D = 'skins5/bellfounder', BASE = JSON.parse(readFileSync(`${D}/fixes-prehelm.json`, 'utf8')), FX = { ...BASE }, DOME = 7, LOWER = 3, OUT = [11, 10, 12, 255], KN = [207, 162, 92, 255];
export function roundHelm(im) { const W = im.width, H = im.height, o = { width: W, height: H, data: new Uint8Array(im.data) }, A = (x, y) => x >= 0 && y >= 0 && x < W && y < H && o.data[(y * W + x) * 4 + 3] > 127;
  let y0 = H; for (let y = 0; y < H && y0 === H; y++) for (let x = 0; x < W; x++) if (A(x, y)) { y0 = y; break; }
  const xs = []; for (let y = y0 + 12; y < y0 + 24; y++) for (let x = 0; x < W; x++) if (A(x, y)) xs.push(x); xs.sort((a, b) => a - b); const cx = xs[xs.length >> 1];
  let top = -1; for (let y = 0; y < H && top < 0; y++) for (let x = cx - 6; x <= cx + 6; x++) if (A(x, y)) { top = y; break; } if (top < 0) return { o, n: 0 };
  const run = (y) => { let c = -1; for (let d = 0; d <= 6 && c < 0; d++) { if (A(cx + d, y)) c = cx + d; else if (A(cx - d, y)) c = cx - d; } if (c < 0) return null; let l = c, r = c; while (A(l - 1, y)) l--; while (A(r + 1, y)) r++; return [l, r]; };
  let y = top, n = 0; const cut = []; while (y < H) { const R = run(y); if (!R) { y++; if (y - top > 10) break; continue; } if (R[1] - R[0] + 1 >= DOME) break; cut.push([y, R]); n += R[1] - R[0] + 1; y++; }
  if (n > 40 || y - top > 12) return { o, n: -1 }; let bw = 0; for (let k = 0; k < 10; k++) { const Q = run(y + k); if (Q) bw = Math.max(bw, Q[1] - Q[0] + 1); } for (let k = 0; k < LOWER; k++) { const Q = run(y); if (!Q || Q[1] - Q[0] + 1 >= bw - 2) break; cut.push([y, Q]); y++; } if (!cut.length) return { o, n: 0 };
  for (const [yy, [l, r]] of cut) for (let x = l; x <= r; x++) o.data[(yy * W + x) * 4 + 3] = 0;
  const R = run(y); if (!R) return { o, n }; const [l, r] = R, m = Math.round((l + r) / 2), put = (x, yy, c) => { if (yy >= 0) o.data.set(c, (yy * W + x) * 4); };
  put(l, y, OUT); put(r, y, OUT); for (let x = l + 1; x <= r - 1; x++) put(x, y - 1, OUT); const px = (x, yy) => Array.from(o.data.subarray((yy * W + x) * 4, (yy * W + x) * 4 + 4)), hw = Math.max(2, Math.floor((r - l) / 2) - 1), shape = [hw, hw, hw - 1];
  const lit = px(Math.min(r - 1, m + 1), y + 3), mid = px(m - 1, y + 3), dk = px(Math.max(l + 1, m - Math.floor(hw / 2)), y + 3);
  shape.forEach((h, k) => { const yy = y - 1 - k; if (yy < 0) return; for (let x = m - h; x <= m + h + 1; x++) put(x, yy, x === m - h || x === m + h + 1 ? OUT : x < m - h / 2 ? dk : x > m && x <= m + 2 ? lit : mid); });
  const tk = Math.max(1, hw - 2), ty = y - 4; if (ty >= 0) for (let x = m - tk; x <= m + tk + 1; x++) put(x, ty, OUT);
  return { o, n }; }
if ((process.argv[1] || '').endsWith('skins5-bellhelm.mjs')) { let frames = 0, skipped = 0, changed = 0;
  for (const v of ['sword', 'twohand', 'bow', 'staff'].filter((v) => !(process.env.NOHELM || '').split(',').includes(v))) for (const c of ['idle', 'walk', 'attack', 'hit', 'death']) for (const d of readdirSync(`${D}/clean/${v}/${c}`)) {
    const key = `${v}/${c}/${d}`, src = `${D}/clean/${BASE[key] || key}`; if (!existsSync(`${src}/0.png`)) continue; const dst = `${D}/clean/${v}/${c}-helm/${d}`; mkdirSync(dst, { recursive: true });
    for (const f of readdirSync(src).filter((f) => f.endsWith('.png'))) { const { o, n } = roundHelm(decodePNG(readFileSync(`${src}/${f}`))); frames++; if (n < 0) skipped++; else if (n > 0) changed++; writeFileSync(`${dst}/${f}`, encodePNG(o)); }
    FX[key] = `${v}/${c}-helm/${d}`; }
  for (const v of ['sword', 'twohand', 'bow', 'staff']) { const src = `${D}/${v}/rot`; if (!existsSync(src)) continue; const dst = `${D}/clean/${v}/rot-helm`; mkdirSync(dst, { recursive: true }); for (const f of readdirSync(src).filter((f) => f.endsWith('.png'))) writeFileSync(`${dst}/${f}`, encodePNG(roundHelm(decodePNG(readFileSync(`${src}/${f}`))).o)); }
  writeFileSync(`${D}/fixes.json`, JSON.stringify(FX)); console.log('bellfounder helm: frames', frames, 'rounded', changed, 'left (weapon over head)', skipped); }
