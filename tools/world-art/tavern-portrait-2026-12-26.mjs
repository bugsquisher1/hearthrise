#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/tavern-portrait-2026-12-26.mjs — THE COPPER TANKARD'S OWNER BEHIND THE BAR → assets/ui/iron/town/tavern-keeper.png.
//
//   node tools/world-art/tavern-portrait-2026-12-26.mjs [--to FILE]      then oxipng on what it wrote
//
// The picture over the Tavern's counter (?ui=iron, src/shell/windows/havora-iron.js), 186 x 84 art px shown at 2, as the Shop's stall shows Bess: the glasses the
// World's figure is too small to draw well are drawn here. No generation: she is drawn by this script, shape by shape, in the same dress as
// art/world/townsfolk/folk_tavern_keeper (tavern-keeper-2026-12-26.mjs). The left half is kept quiet: her words stand there.
// Repeatable: no clock, no random number.
// ════════════════════════════════════════════════════════════════════════
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './build.mjs';
import { encodePNG, createImage } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

/* ── HER ── the shapes, back to front; W x H is her own box */
const W = 76, H = 86, INK = '#120c0a';
const SKIN = ['#8a4f3a', '#b87755', '#d9a27a', '#efc09a', '#f8d6b4'], HAIR = ['#24140e', '#3a2116', '#54301c', '#744525', '#9a6034', '#bd8048'];
const CREAM = ['#7d6a4e', '#ab9870', '#d3c096', '#ebdcb4', '#f6ecd0'], WINE = ['#2c0c10', '#4a1418', '#6b1d20', '#8a2c2a'];
/* a closed curve through its points */
function curve(pts, closed = true) {
  const out = [], n = pts.length, P = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < 12; k++) {
    const t = k / 12, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)));
  }
  return out;
}
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [d, e] = poly[j]; if ((b > y) !== (e > y) && x < ((d - a) * (y - b)) / (e - b) + a) c = !c; } return c; };
const px = Array.from({ length: H }, () => Array(W).fill(null)), who = Array.from({ length: H }, () => Array(W).fill(null));
const set = (x, y, c) => { if (px[y] && x >= 0 && x < W) px[y][x] = c; };
const pick = (ramp, v) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v)))];
/* fill a shape: tone(x, y) answers its colour; rim: the ink line where it meets what is not it */
function fill(name, pts, tone, rim) {
  const poly = Array.isArray(pts[0]) ? curve(pts) : pts, hit = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inside(poly, x + 0.5, y + 0.5)) hit.push([x, y]);
  const key = new Set(hit.map(([x, y]) => x + ',' + y));
  for (const [x, y] of hit) { const e = rim && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => !key.has((x + i) + ',' + (y + j)) && y + j < H && y + j >= 0); set(x, y, e ? (typeof rim === 'function' ? rim(x, y) : rim) : tone(x, y)); if (e && typeof rim === 'function' && !rim(x, y)) set(x, y, tone(x, y)); who[y][x] = name; }
}
const line = (pts, c) => { const q = curve(pts, false); q.push(pts[pts.length - 1]); for (const [x, y] of q) set(Math.floor(x), Math.floor(y), c); };

/* hair behind */
const back = [[38, 5], [28, 7], [21, 14], [18.5, 26], [19, 38], [17, 50], [18, 62], [30, 64], [46, 64], [58, 62], [59, 50], [57, 38], [57, 26], [54, 14], [47, 7]];
fill('back', back, (x, y) => pick(HAIR, 0.6 + 0.8 * Math.abs(Math.sin(x * 0.9 + y * 0.05))), INK);
/* neck and chest */
fill('neck', [[33, 38], [43, 38], [43, 48], [46, 52], [55, 55], [52, 68], [24, 68], [21, 55], [30, 52], [33, 48]], (x, y) => pick(SKIN, y < 47 + (x - 38) * 0.25 ? 1.2 : x > 45 ? 2.2 : y < 50 && x > 40 ? 2 : 3.1));
line([[31, 54], [35, 55.4]], SKIN[2]); line([[41, 55.4], [45, 54]], SKIN[2]); line([[33, 50], [35, 55], [38, 58.5], [41, 55], [43, 50]], '#a8743a'); set(37, 58, '#e6b070'); set(38, 58, '#c98a48'); set(37, 59, '#c98a48'); set(38, 59, '#8a5a2c');
/* the blouse: sleeves and yoke, its neck open */
const blouse = [[27, 53], [20, 55.5], [15.5, 60], [13.4, 69], [13, 78], [13, 90], [13, 100], [63, 100], [63, 90], [63, 78], [62.6, 69], [60.5, 60], [56, 55.5], [49, 53], [46.5, 59], [42, 63], [38, 64], [34, 63], [29.5, 59]];
fill('blouse', blouse, (x, y) => { const f = Math.sin(x * 0.75 + (y - 60) * 0.16) * 0.7, side = x < 38 ? 3.5 : 2.7; return pick(CREAM, side + f - (y > 80 ? 0.5 : 0) - (Math.abs(x - 38) > 22 ? 0.9 : 0)); }, (x, y) => (y < 64.5 && Math.abs(x - 38) < 11 ? CREAM[1] : INK));
/* the bodice, laced */
const bodice = [[25, 66], [30, 64.5], [34, 67], [38, 69], [42, 67], [46, 64.5], [51, 66], [50, 74], [48.5, 88], [48.5, 100], [27.5, 100], [27.5, 88], [26, 74]];
fill('bodice', bodice, (x, y) => pick(WINE, 2.3 - Math.abs(x - 34) * 0.11 + (y < 76 && x > 29 && x < 36 && (x + y) % 9 ? 0.75 : 0) - (y > 80 ? 0.4 : 0)), INK);
for (let y = 70; y < 86; y++) { set(37, y, WINE[0]); set(38, y, WINE[0]); }
for (let y = 71; y < 86; y += 4) { for (const [i, c] of [[-3, CREAM[2]], [-2, CREAM[1]], [1, CREAM[1]], [2, CREAM[2]]]) set(38 + i, y, c); set(37, y + 1, CREAM[2]); set(38, y + 1, CREAM[1]); }
/* the arms' inner lines */
line([[22.5, 67], [22.5, 74], [24.5, 86]], CREAM[0]); line([[53.5, 67], [53.5, 74], [51.5, 86]], CREAM[0]);

/* the face */
const face = [[38, 11], [30, 13], [26.8, 20], [26.8, 28], [28.2, 34], [31.6, 38.8], [35.6, 42.2], [38, 42.9], [40.4, 42.2], [44.4, 38.8], [47.8, 34], [49.2, 28], [49.2, 20], [46, 13]];
fill('face', face, (x, y) => { let v = 3.4; if (x > 46 - (y > 33 ? (y - 33) * 0.8 : 0)) v = 2.4; if (x < 28) v = 2.5; if (y < 17 + Math.abs(x - 42) * 0.35) v = 2.4; if (y > 41) v = 2.3; return pick(SKIN, v); }, (x, y) => (y > 33 ? SKIN[y > 37 ? 0 : 1] : null));
const row = (x, y, cs) => cs.forEach((c, i) => c && set(x + i, y, c));
const _ = null, S1 = SKIN[1], S2 = SKIN[2], S4 = SKIN[4], K = '#1a100c', B1 = '#e6a88a';
row(28, 33, [B1, B1, B1]); row(29, 34, [B1, B1]); row(45, 33, [B1, B1, B1]); row(45, 34, [B1, B1]);
/* nose */
row(37, 29, [S4]); row(37, 30, [S4, _, S2]); row(37, 31, [S4, _, S2]); row(37, 32, [S4, S4, S2]); row(36, 33, [S1, S2, S2, S1]);
/* mouth: a dry half smile, up on one side */
row(34, 36, [_, _, '#cf8070', '#c0685a', '#cf8070', _, _, _, '#8a4f3a']);
row(33, 37, ['#a85f4c', '#8a3a34', '#8a3a34', '#7a2c2a', '#7a2c2a', '#7a2c2a', '#8a3a34', '#8a3a34', '#8a4f3a']);
row(35, 38, ['#d98d79', '#e09884', '#e8a692', '#dc8e7c']);
row(36, 39, [S2, S2]);
set(43, 35, S1);
/* eyes, brown, with their lashes */
const W1 = '#f8f0e2', W2 = '#dccbb4', I1 = '#4a2a14', I2 = '#7d4c22', I3 = '#b07a3c';
row(29, 25, [_, K, K, K, K, K, _]); row(28, 26, [K, K, W2, I1, K, I1, W1, S1]); row(29, 27, [_, W1, '#ffffff', K, I2, W1, _]); row(29, 28, [_, W2, I2, I3, I2, W2, _]); row(30, 29, [_, S1, S1, S1]);
row(40, 25, [_, K, K, K, K, K, _]); row(40, 26, [S1, W1, I1, K, I1, W2, K, K]); row(40, 27, [_, W1, '#ffffff', K, I2, W2, _]); row(40, 28, [_, W2, I2, I3, I2, W2, _]); row(41, 29, [_, S1, S1, S1]);
/* brows */
row(29, 21, [HAIR[3], HAIR[2], _, _, _, _, _]); row(30, 20, [_, HAIR[2], HAIR[2], HAIR[2], HAIR[3], _]);
row(41, 20, [HAIR[3], HAIR[2], HAIR[2], HAIR[2], _]); row(45, 21, [HAIR[2], HAIR[3]]);
/* glasses: round, dark brown, a glint on each */
const RIM = '#2b1710', LOW = '#6d4228';
for (const cx of [32, 43]) {
  row(cx - 2, 22, [RIM, RIM, RIM, RIM, RIM]); row(cx - 2, 31, [LOW, LOW, LOW, LOW, LOW]);
  for (const x of [cx - 3, cx + 3]) { set(x, 23, RIM); set(x, 30, LOW); }
  for (let y = 24; y < 30; y++) { set(cx - 4, y, y < 28 ? RIM : LOW); set(cx + 4, y, y < 28 ? RIM : LOW); }
  set(cx + 1, 23, S4); set(cx + 2, 24, '#fffaf0'); set(cx - 2, 30, S4);
}
row(37, 25, [RIM, RIM]);
row(27, 25, [RIM]); row(48, 25, [RIM]);

/* hair in front, parted over one eye, in loose waves over both shoulders */
const strands = (x, y, side) => {
  const u = side < 0 ? 42 - x : x - 41, down = Math.max(0, y - 18), wave = Math.sin(y * 0.17 + side) * 1.7;
  const a = y < 20 ? Math.atan2(24 - y, u + 2) * 9 + u * 0.12 : u + wave;
  const s = Math.sin(a * 0.95) * 0.75 + Math.sin(a * 2.3 + 1) * 0.45;
  const r = Math.hypot(u, y - 24), gl = y < 24 && r > 11 && r < 16 ? 1.2 : 0.75 * Math.max(0, Math.sin(down * 0.17 + 0.4 + u * 0.05) - 0.25);
  return pick(HAIR, 2.35 + s + gl - (side > 0 ? 0.45 : 0));
};
const left = [[42, 5.5], [34, 4.5], [26, 7.5], [20, 15], [17.6, 26], [18.6, 37], [15, 47], [14.6, 57], [18, 65], [18.5, 72], [22, 78], [26, 74], [27.5, 67], [25.8, 59], [28.4, 51], [26.6, 43], [27, 35], [26.6, 27], [29.4, 20], [35, 15], [42.5, 9.5]];
const right = [[41, 5.5], [48.5, 7], [55, 13.5], [58, 25], [57, 36], [60.4, 46], [61.2, 57], [57.6, 65], [57, 71], [53, 75.5], [50.6, 70], [49, 62], [50.8, 54], [48.2, 46], [49.4, 38], [49, 30], [49.4, 23], [47.5, 16.5], [44, 12], [41, 9.5]];
fill('hr', right, (x, y) => strands(x, y, 1), HAIR[0]);
fill('hl', left, (x, y) => strands(x, y, -1), HAIR[0]);
/* the outline */
const base = px.map((r) => r.slice());
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (base[y][x] && [[1, 0], [-1, 0], [0, -1]].some(([i, j]) => { const a = x + i, b = y + j; return a < 0 || b < 0 || a >= W || !base[b][a]; })) px[y][x] = INK;

/* ── THE ROOM BEHIND HER AND THE BAR IN FRONT ── */
const RW = 186, RH = 84, AT = [101, 0], BAR = 74;
/** The whole picture. */
export function pour() {
  const im = createImage(RW, RH);
  const put = (x, y, c) => { if (x < 0 || y < 0 || x >= RW || y >= RH) return; const i = (y * RW + x) * 4; for (let k = 0; k < 3; k++) im.data[i + k] = parseInt(c.slice(1 + k * 2, 3 + k * 2), 16); im.data[i + 3] = 255; };
  const box = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c); };
  const WALL = ['#1d130d', '#271a11', '#322115', '#3f2a1a', '#4d3420'], hash = (x, y) => ((x * 7349 + y * 9151) ^ (x * 31 + y)) % 97;
  /* a plank wall, lit in steps by the lamp beside her */
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const d = Math.hypot((x - 110) * 0.8, y - 20), lit = d < 13 ? 4 : d < 26 ? 3 : d < 46 ? 2 : 1, seam = y % 12 === 11, joint = (x + (Math.floor(y / 12) % 2) * 31) % 62 === 0;
    const grain = hash(x >> 3, y) % 9 === 0 ? 1 : 0;
    put(x, y, WALL[seam || joint ? 0 : Math.max(0, lit - grain)]);
  }
  /* the lamp */
  box(110, 0, 1, 9, '#5a616b'); box(107, 9, 7, 11, INK); box(108, 10, 5, 9, '#e09a3e'); box(109, 12, 3, 5, '#ffe6a6'); box(108, 14, 5, 1, '#8a5a2c');
  /* the shelf: bottles and copper tankards */
  const shelf = (x, y, w, kinds) => {
    box(x, y, w, 4, INK); box(x, y, w, 3, '#5a3f26'); box(x, y, w, 1, '#8a6039');
    kinds.forEach((k, i) => {
      const X = x + 4 + i * 9;
      if (k === 't') { box(X, y - 7, 7, 7, INK); box(X + 1, y - 6, 4, 5, '#a45f2e'); box(X + 1, y - 6, 1, 5, '#efb27a'); box(X + 1, y - 6, 4, 1, '#d8945a'); return; }
      const c = { g: ['#4d6b45', '#7fa06c'], r: ['#7f3a26', '#b8603c'], b: ['#4d6a78', '#7c9aa8'], y: ['#b08b3e', '#dcb865'] }[k];
      box(X, y - 9, 5, 9, INK); box(X + 1, y - 11, 3, 3, INK); box(X + 2, y - 11, 1, 3, '#8a6a3a'); box(X + 1, y - 7, 3, 6, c[0]); box(X + 1, y - 7, 1, 6, c[1]);
    });
  };
  shelf(3, 67, 93, ['g', 't', 'r', 'y', 't', 'b', 'g', 't', 'r', 'y']);
  shelf(164, 24, 22, ['r', 'g']); shelf(167, 46, 19, ['t', 'y']);
  /* her, down to the bar */
  for (let y = 0; y < BAR; y++) for (let x = 0; x < W; x++) if (px[y + 3] && px[y + 3][x]) put(AT[0] + x, AT[1] + y, px[y + 3][x]);
  /* the bar */
  box(0, BAR, RW, RH - BAR, INK); box(0, BAR + 1, RW, 3, '#8a5c36'); box(0, BAR + 1, RW, 1, '#c08a55');
  for (let x = 3; x < RW; x += 17) box(x + (hash(x, 3) % 5), BAR + 2 + (hash(x, 5) % 2), 8, 1, '#6f4728');
  for (let x = 0; x < RW; x++) for (let y = BAR + 5; y < RH; y++) put(x, y, x % 24 === 0 ? '#24170e' : y === BAR + 5 ? '#6d4629' : '#4a2f1b');
  /* a full tankard and a folded cloth on it */
  box(168, BAR - 12, 11, 14, INK); box(169, BAR - 10, 8, 11, '#a45f2e'); box(169, BAR - 10, 2, 11, '#efb27a'); box(171, BAR - 10, 3, 11, '#c87f48'); box(169, BAR - 4, 8, 1, '#7d4520');
  box(168, BAR - 13, 10, 3, '#f2ead2'); box(170, BAR - 14, 5, 1, '#fffbe8'); box(178, BAR - 8, 4, 7, INK); box(178, BAR - 6, 2, 3, '#4d3420'); box(180, BAR - 7, 1, 5, '#c87f48');
  box(90, BAR - 3, 16, 5, INK); box(91, BAR - 2, 14, 3, '#d3c096'); box(91, BAR - 2, 14, 1, '#f6ecd0'); box(97, BAR - 2, 1, 3, '#8a2c2a'); box(99, BAR - 2, 1, 3, '#8a2c2a');
  return im;
}

if (isMain(import.meta.url)) {
  const at = process.argv.indexOf('--to'), to = at > 0 ? process.argv[at + 1] : join(ROOT, 'assets/ui/iron/town/tavern-keeper.png');
  writeFileSync(to, encodePNG(pour()));
  console.log('drew ' + to);
}
