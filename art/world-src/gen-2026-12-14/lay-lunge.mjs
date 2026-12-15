// lay-lunge.mjs <gid> <body> <flare: crack|glow> [death] (0 gens): a small body's attack laid by script on every facing, for bodies whose
// rolled attacks flash, lose their colour or change shape (the Kilns' mote, the Moss's marsh light). From the idle still it backs off 2 px,
// lunges 5 px along the facing with a flare (crack: orange cracks a palette step brighter; glow: light pixels toward white), and
// returns. -> <gid>/<body>/attack-lay/<facing>/<i>.png. With `death`, also <gid>/<body>/death-lay/<facing>: the still shrinks and dims
// toward the fallen still (dead/0.png). Every frame is snapped to the palette (cyanToGreen: ice-cyan to cold green-white, then snapWarm).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { decodePNG, encodePNG } from './plx.mjs'; import { hsv } from './friend-valkyrie-wings.mjs'; import { cyanToGreen } from './palette-snap-warm.mjs'; import { nearest } from '../../../tools/world-art/lock.mjs'; import { PALETTE } from '../../../tools/world-art/palette.mjs';
// LUNGE_SNAP=plain: a body whose blue is its own (the Cobalt Delvings) is snapped to the nearest palette colour instead of cyanToGreen.
const plainSnap = (im) => { for (let i = 0; i < im.data.length; i += 4) { if (im.data[i + 3] < 128) continue; const h = PALETTE[nearest(im.data[i], im.data[i + 1], im.data[i + 2])]; im.data.set([1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)), i); } return { im }; }, SNAP = process.env.LUNGE_SNAP === 'plain' ? plainSnap : cyanToGreen;
const [G, B, mode, death] = process.argv.slice(2);
const V = { south: [0, 1], 'south-west': [-0.71, 0.71], west: [-1, 0], 'north-west': [-0.71, -0.71], north: [0, -1], 'north-east': [0.71, -0.71], east: [1, 0], 'south-east': [0.71, 0.71] };
const STEP = [[0, 0], [-1, 0], [-2, 0], [1, 0], [4, 1], [5, 2], [5, 1], [3, 0], [1, 0]];
const flare = (r, g, b, fl) => { const [h, sa, v] = hsv(r, g, b); if (mode === 'crack') { if (h >= 5 && h <= 50 && sa > 0.45 && v > 0.45) { const a = fl === 2 ? 0.55 : 0.3; return [r + (255 - r) * a, g + (205 - g) * a, b + (95 - b) * a * 0.6].map(Math.round); } return [r, g, b]; }
  if (v > 0.5) { const a = fl === 2 ? 0.5 : 0.25; return [r + (250 - r) * a, g + (252 - g) * a, b + (235 - b) * a].map(Math.round); } return [r, g, b]; };
const put = (st, dx, dy, fn, scale = 1) => { const W = st.width, H = st.height, im = { width: W, height: H, data: new Uint8Array(W * H * 4) }; let cx = 0, cy = 0, n = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (st.data[(y * W + x) * 4 + 3] >= 128) { cx += x; cy += y; n++; } cx /= n; cy /= n;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const sx = Math.round(cx + (x - dx - cx) / scale), sy = Math.round(cy + (y - dy - cy) / scale); if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue; const s = (sy * W + sx) * 4; if (st.data[s + 3] < 128) continue; im.data.set([...fn(st.data[s], st.data[s + 1], st.data[s + 2]), 255], (y * W + x) * 4); } return SNAP(im).im; };
for (const [d, [vx, vy]] of Object.entries(V)) { const st = decodePNG(readFileSync(`${G}/${B}/idle/${d}/0.png`)), o = `${G}/${B}/attack-lay/${d}`; mkdirSync(o, { recursive: true });
  STEP.forEach(([k, fl], i) => writeFileSync(`${o}/${i}.png`, encodePNG(put(st, Math.round(vx * k), Math.round(vy * k * 0.75), (r, g, b) => (fl ? flare(r, g, b, fl) : [r, g, b])))));
  if (death) { const od = `${G}/${B}/death-lay/${d}`; mkdirSync(od, { recursive: true }); const S = [1, 0.95, 0.85, 0.72, 0.6, 0.48, 0.38, 0.3];
    S.forEach((s, i) => writeFileSync(`${od}/${i}.png`, encodePNG(put(st, 0, Math.round(i * 0.8), (r, g, b) => [r, g, b].map((c) => Math.round(c * (1 - i * 0.06))), s)))); writeFileSync(`${od}/8.png`, readFileSync(`${G}/${B}/dead/0.png`)); } }
console.log(B, 'laid');
