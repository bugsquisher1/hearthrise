// skins5-bellhelm.mjs (0 gens): the Bellfounder's pointed helm cut down to a rounded bell-dome with a small knob, on every clean
// frame of all four versions (owner 12-14: "needs a less pointy hat"). Per frame: body column = median x of the chest rows; going down
// from the top of a 13 px band around it, the spike is every row whose run through the column is narrower than DOME px; those rows
// are erased (run pixels only, so a weapon beside the head survives), the first wide row is rounded (its ends go to outline, an
// outline row goes over it) and a 2 px bronze knob with outline sits on top. A frame where the cut would erase more than 40 px is a
// weapon crossing the head: left as it is and counted. Writes clean/<v>/<clip>-helm/<facing>/ and points fixes.json at it.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs';
const D = 'skins5/bellfounder', FX = JSON.parse(readFileSync(`${D}/fixes.json`, 'utf8')), DOME = 7, OUT = [11, 10, 12, 255], KN = [207, 162, 92, 255];
export function roundHelm(im) { const W = im.width, H = im.height, o = { width: W, height: H, data: new Uint8Array(im.data) }, A = (x, y) => x >= 0 && y >= 0 && x < W && y < H && o.data[(y * W + x) * 4 + 3] > 127;
  let y0 = H; for (let y = 0; y < H && y0 === H; y++) for (let x = 0; x < W; x++) if (A(x, y)) { y0 = y; break; }
  const xs = []; for (let y = y0 + 12; y < y0 + 24; y++) for (let x = 0; x < W; x++) if (A(x, y)) xs.push(x); xs.sort((a, b) => a - b); const cx = xs[xs.length >> 1];
  let top = -1; for (let y = 0; y < H && top < 0; y++) for (let x = cx - 6; x <= cx + 6; x++) if (A(x, y)) { top = y; break; } if (top < 0) return { o, n: 0 };
  const run = (y) => { let c = -1; for (let d = 0; d <= 6 && c < 0; d++) { if (A(cx + d, y)) c = cx + d; else if (A(cx - d, y)) c = cx - d; } if (c < 0) return null; let l = c, r = c; while (A(l - 1, y)) l--; while (A(r + 1, y)) r++; return [l, r]; };
  let y = top, n = 0; const cut = []; while (y < H) { const R = run(y); if (!R) { y++; if (y - top > 10) break; continue; } if (R[1] - R[0] + 1 >= DOME) break; cut.push([y, R]); n += R[1] - R[0] + 1; y++; }
  if (n > 40 || y - top > 12) return { o, n: -1 }; if (!cut.length) return { o, n: 0 };
  for (const [yy, [l, r]] of cut) for (let x = l; x <= r; x++) o.data[(yy * W + x) * 4 + 3] = 0;
  const R = run(y); if (!R) return { o, n }; const [l, r] = R, m = Math.round((l + r) / 2), put = (x, yy, c) => { if (yy >= 0) o.data.set(c, (yy * W + x) * 4); };
  put(l, y, OUT); put(r, y, OUT); for (let x = l + 1; x <= r - 1; x++) put(x, y - 1, OUT); for (const x of [m, m + 1]) { put(x, y - 2, KN); } put(m - 1, y - 2, OUT); put(m + 2, y - 2, OUT); put(m, y - 3, OUT); put(m + 1, y - 3, OUT);
  return { o, n }; }
if ((process.argv[1] || '').endsWith('skins5-bellhelm.mjs')) { let frames = 0, skipped = 0, changed = 0;
  for (const v of ['sword', 'twohand', 'bow', 'staff']) for (const c of ['idle', 'walk', 'attack', 'hit', 'death']) for (const d of readdirSync(`${D}/clean/${v}/${c}`)) {
    const key = `${v}/${c}/${d}`, src = `${D}/clean/${FX[key] && !FX[key].includes('-helm') ? FX[key] : key}`; if (!existsSync(`${src}/0.png`)) continue; const dst = `${D}/clean/${v}/${c}-helm/${d}`; mkdirSync(dst, { recursive: true });
    for (const f of readdirSync(src).filter((f) => f.endsWith('.png'))) { const { o, n } = roundHelm(decodePNG(readFileSync(`${src}/${f}`))); frames++; if (n < 0) skipped++; else if (n > 0) changed++; writeFileSync(`${dst}/${f}`, encodePNG(o)); }
    FX[key] = `${v}/${c}-helm/${d}`; }
  for (const v of ['sword', 'twohand', 'bow', 'staff']) { const src = `${D}/${v}/rot`; if (!existsSync(src)) continue; const dst = `${D}/clean/${v}/rot-helm`; mkdirSync(dst, { recursive: true }); for (const f of readdirSync(src).filter((f) => f.endsWith('.png'))) writeFileSync(`${dst}/${f}`, encodePNG(roundHelm(decodePNG(readFileSync(`${src}/${f}`))).o)); }
  writeFileSync(`${D}/fixes.json`, JSON.stringify(FX)); console.log('bellfounder helm: frames', frames, 'rounded', changed, 'left (weapon over head)', skipped); }
