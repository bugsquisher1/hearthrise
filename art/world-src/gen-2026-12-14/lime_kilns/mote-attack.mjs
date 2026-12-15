// mote-attack.mjs (0 gens): the kiln mote's attack laid by script on every facing. Two rolls per facing flashed white or yellow, lost
// their cracks or turned into rings, so the rock is moved instead: from its idle still it rocks back 2 px, rolls 5 px forward into the
// target with its orange cracks brightened a palette step (the flare), and rolls back. -> lime_kilns/kiln_mote/attack-lay/<facing>/<i>.png
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs'; import { hsv } from '../friend-valkyrie-wings.mjs'; import { snapWarm } from '../palette-snap-warm.mjs';
const V = { south: [0, 1], 'south-west': [-0.71, 0.71], west: [-1, 0], 'north-west': [-0.71, -0.71], north: [0, -1], 'north-east': [0.71, -0.71], east: [1, 0], 'south-east': [0.71, 0.71] };
const STEP = [[0, 0], [-1, 0], [-2, 0], [1, 0], [4, 1], [5, 2], [5, 1], [3, 0], [1, 0]];   // [offset px along the facing, flare 0-2]
for (const [d, [vx, vy]] of Object.entries(V)) { const st = decodePNG(readFileSync(`lime_kilns/kiln_mote/idle/${d}/0.png`)), W = st.width, H = st.height, o = `lime_kilns/kiln_mote/attack-lay/${d}`; mkdirSync(o, { recursive: true });
  STEP.forEach(([k, fl], i) => { const im = { width: W, height: H, data: new Uint8Array(W * H * 4) }, dx = Math.round(vx * k), dy = Math.round(vy * k * 0.75);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (y * W + x) * 4, X = x + dx, Y = y + dy; if (st.data[s + 3] < 128 || X < 0 || Y < 0 || X >= W || Y >= H) continue; const t = (Y * W + X) * 4; let [r, g, b] = st.data.subarray(s, s + 3); const [h, sa, v] = hsv(r, g, b);
      if (fl && h >= 5 && h <= 50 && sa > 0.45 && v > 0.45) { const a = fl === 2 ? 0.55 : 0.3; r = Math.round(r + (255 - r) * a); g = Math.round(g + (205 - g) * a); b = Math.round(b + (95 - b) * a * 0.6); } im.data.set([r, g, b, 255], t); }
    writeFileSync(`${o}/${i}.png`, encodePNG(snapWarm(im).im)); }); }
console.log('mote attack laid');
