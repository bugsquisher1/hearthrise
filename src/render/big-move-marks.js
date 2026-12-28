// src/render/big-move-marks.js - THE LEAP'S LANDING AND THE GATHER'S FIRE AS HARD PIXELS (2026-12-25), as reap-marks.js draws the scythe's.
//
// PURE, a function of the effect's age alone. What no sprite can hold, since it runs from one tile to another or grows with its age:
//   shade   the shadow a leaping hero leaves on the ground under it
//   slam    where the hammer comes down: a ring of dust running out, cracks in the floor, chips of stone thrown up and falling
//   orb     the Fireball on its way, then hanging: its arms turn slowly inward while the monsters slide in
//   axe     a thrown axe, turning, with the streak it leaves
//   shield  a thrown round shield, spinning flat, with the streak behind it, and the sparks where it strikes (clang)
//   javelin a javelin on its way, standing in what it hit, or torn out and flying home, with the streak behind it
//   wave    water running out over the ground in one ring, its crest lit, and gone
//   page    a leaf of the Grimoire turning over in the air, or a fuse's spark
//   slash   the streak a running sword leaves
//   blast   the Fireball going off: puffs thrown out and thinning, one ring
// EASY ON THE EYES (Tyler, 2026-12-25: "would give me a headache"): nothing here fills the screen, blinks or shakes; each starts small and thins out.
// A pixel is { x, y, tone, n }: art px, a --world-chip-* tone (tokens.css), n of 16 of the 4 x 4 order set (the owner's Effects slider and the fade).

export const BIG_MOVE_LOOK = Object.freeze({
  slamMs: 700, blastMs: 620, waveOutMs: 220,
  flat: 0.62,        // how flat a circle lies on the ground
  orbUp: 16,         // art px the Fireball rises on its way
  gatherR: 62, blastR: 62,
  axeTurnMs: 42, axeTrailMs: 11,   // a thrown axe: ms for an eighth of a turn, ms between two spots of its streak
});
/* hottest first */
export const FIRE = Object.freeze(['flame-hot', 'ember', 'flame', 'flame-deep', 'flame-dark']);
export const HAIL = Object.freeze(['steel-lit', 'frost', 'frost', 'steel', 'steel-dark']);
/** the party's own light: All Together, Give It Back */
export const GOLD = Object.freeze(['steel-lit', 'spark', 'ember', 'flame', 'dust']);
export const GRIT = Object.freeze(['spark', 'dust', 'dust', 'dust-dark', 'steel-edge']);

const { flat } = BIG_MOVE_LOOK;
const TAU = Math.PI * 2;
/* the i-th of a fixed scatter, 0 to 1 */
export const spot = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
export const clamp = (v) => Math.max(0, Math.min(1, v));

/* `alpha`: the owner's opacity; put(x, y, tone, n) keeps the last pixel put on a spot */
export function sheet(alpha, draw) {
  const set = new Map(), a = clamp(alpha);
  draw((x, y, tone, n = 16) => { const k = Math.round(n * a); if (k > 0) { x = Math.round(x); y = Math.round(y); set.set(x + ',' + y, { x, y, tone, n: k }); } });
  return [...set.values()];
}
function disc(put, x, y, r, tone, n) { for (let u = -Math.floor(r); u <= r; u++) for (let v = -Math.floor(r); v <= r; v++) { const d = Math.hypot(u, v); if (d <= r) put(x + u, y + v, typeof tone === 'function' ? tone(d / r) : tone, n); } }
function ring(put, x, y, r, thick, tone, n) { for (let a = 0; a < TAU; a += 0.7 / Math.max(6, r)) for (let j = 0; j < thick; j++) put(x + Math.cos(a) * (r - j), y + Math.sin(a) * (r - j) * flat, tone, n); }

/** The shadow under a hero in the air, (x, y) its feet's spot on the ground; `up` 0 to 1 how high it is. */
export const shadePixels = (x, y, up, alpha) => sheet(alpha, (put) => {
  const w = 9 - 3 * clamp(up);
  for (let u = -9; u <= 9; u++) for (let v = -3; v <= 3; v++) if ((u / w) ** 2 + (v / (w / 3)) ** 2 <= 1) put(x + u, y + v, 'steel-edge', 9);
});

/** The landing at `age` ms, round (x, y) on the ground. */
export const slamPixels = (x, y, age, alpha, size = 1) => sheet(alpha, (put) => {
  const k = age / BIG_MOVE_LOOK.slamMs;
  if (k < 0 || k >= 1) return;
  const r = (12 + 44 * (1 - (1 - k) ** 3)) * size, thin = Math.round(16 * clamp((1 - k) * 1.6));
  for (let i = 0; i < 9; i++) {   // the cracks, each its own crooked line
    const a = i * 0.698 + 0.3, len = size * (24 + 14 * spot(i + 70)) * Math.min(1, age / 110);
    for (let s = 4; s < len; s++) { const cx = x + Math.cos(a) * s + Math.sin(s * 0.5 + i * 2) * 2, cy = y + Math.sin(a) * s * flat; put(cx, cy, 'steel-edge', thin); if (s < len * 0.6) put(cx + 1, cy, 'dust-dark', thin); }
  }
  if (k < 0.75) { const n = Math.round(14 * (1 - k / 0.75)); ring(put, x, y, r, 4 * (1 - k) + 1, 'spark', n); ring(put, x, y, r * 0.82, 2, 'dust', n); }
  for (let i = 0; i < 26; i++) {   // the chips
    const q = age / (420 + spot(i + 7) * 260), a = spot(i) * TAU, far = 18 + spot(i + 50) * 34, up = 14 + spot(i + 99) * 22, big = spot(i + 3) > 0.6 ? 3 : 2;
    if (q >= 1) continue;
    for (let u = 0; u < big; u++) for (let v = 0; v < big; v++) put(x + Math.cos(a) * far * q + u, y + Math.sin(a) * far * q * flat - up * 4 * q * (1 - q) + v, v ? 'dust-dark' : 'dust');
  }
});

/* A THROWN AXE: a bearded hatchet a little over half its hero's height, drawn by hand upright and an eighth of a turn on. Quarter turns of the two are the whole spin, so no frame is a
   smeared rotation. E the honed edge, S the head, B its band, W the haft, R the leather on the grip. The outline and the light (from the upper left, however it has turned) are laid
   as it is drawn. `at`: the spot it turns about, by the head, as a thrown axe does. */
const AXE = Object.freeze([
  { at: [7, 7], rows: ['.......WW..', '.EE...SWW..', 'ESSSSSSBBSS', 'ESSSSSSBBSS', 'ESSSSSSBBSS', 'ESSSS.SWWS.', 'ESSS...WW..', '.ESS...WW..', '..EE...WW..',
    '.......WW..', '.......WW..', '.......WW..', '.......WW..', '.......RR..', '.......RR..', '.......RR..', '.......WW..'] },
  { at: [8, 6], rows: ['....W.SS........', '...WWBSSS.......', '...SSBBSS.......', '...SSBBBS.......', '..SSSSSWW.......', 'ESSSSSSWWW......', 'ESSSSS..WWW.....', 'ESSSS....WWW....',
    '.ESSSS....WWW...', '..ESSSE....WWR..', '...EEE......RRR.', '.............RRW', '..............WW'] },
].map(({ at: [ax, ay], rows }) => rows.flatMap((row, y) => [...row].flatMap((m, x) => (m === '.' ? [] : [{ u: x + 0.5 - ax, v: y + 0.5 - ay, m }])))));
/* each stuff's tone in the light, plain and in the shade */
const AXE_TONES = Object.freeze({ E: ['steel-white', 'steel-white', 'steel-lit'], S: ['steel-lit', 'steel', 'steel-dark'], B: ['steel', 'steel-dark', 'steel-dark'], W: ['wood-lit', 'wood', 'wood-dark'], R: ['blood', 'blood', 'flame-dark'] });
const NEXT = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);

/** A thrown axe: `trail` its spots, the newest first, `axeTrailMs` apart, `age` ms in the air; the two spin opposite ways (`side`), each edge first. The streak is the
    path its edge cut through the air, so it curls round as the axe turns. */
export const axePixels = (trail, age, side, alpha) => sheet(alpha, (put) => {
  const { axeTurnMs, axeTrailMs } = BIG_MOVE_LOOK, flip = side ? -1 : 1, step = Math.floor(age / axeTurnMs), body = new Map(), [px, py] = trail[0].map(Math.round);
  for (let i = (trail.length - 1) * 8; i > 0; i--) {   // the streak, an eighth of a spot at a time, thin and faint at its tail
    const j = Math.floor(i / 8), q = i / 8 - j, a = trail[j], b = trail[Math.min(j + 1, trail.length - 1)], k = 1 - i / (trail.length * 8), turn = -0.2 + ((step - (i * axeTrailMs) / 8 / axeTurnMs) * Math.PI) / 4;
    for (let r = 9; r > 7.6 - 5.6 * k; r -= 0.6) put(a[0] + (b[0] - a[0]) * q - Math.cos(turn) * r * flip, a[1] + (b[1] - a[1]) * q + Math.sin(turn) * r, r > 7.6 ? 'steel-white' : r > 5.4 ? 'steel-lit' : 'steel', Math.min(16, Math.round((r > 7.6 ? 34 : r > 5.4 ? 22 : 12) * k)));
  }
  for (const { u, v, m } of AXE[step & 1]) {
    let x = u, y = v;
    for (let n = (step >> 1) & 3; n > 0; n--) [x, y] = [y, -x];
    body.set(Math.floor(x * flip) + ',' + Math.floor(y), { x: Math.floor(x * flip), y: Math.floor(y), m });
  }
  const is = (x, y, m) => { const o = body.get(x + ',' + y); return !!o && (o.m === m || (m === 'S' && o.m === 'E')); };
  for (const { x, y } of body.values()) for (const [u, v] of NEXT) if (!body.has((x + u) + ',' + (y + v))) put(px + x + u, py + y + v, 'steel-edge');
  for (const { x, y, m } of body.values()) put(px + x, py + y, AXE_TONES[m][!is(x, y - 1, m) || !is(x - 1, y, m) ? 0 : !is(x, y + 1, m) || !is(x + 1, y, m) ? 2 : 1]);
});

/** A thrown shield: `trail` its spots, the newest first, `age` ms in the air. It lies tilted and spins, so its rivets run round its rim. */
export const shieldPixels = (trail, age, alpha) => sheet(alpha, (put) => {
  for (let i = trail.length - 1; i > 0; i--) { const k = 1 - i / trail.length; disc(put, trail[i][0], trail[i][1], 2 + 5 * k, (d) => (d > 0.6 ? 'steel' : 'steel-lit'), Math.round(8 * k)); }
  const [x, y] = trail[0], R = 11, H = 8, spin = age / 70;
  for (let v = -H; v <= H; v++) for (let u = -R; u <= R; u++) {
    const d = Math.hypot(u / R, v / H);
    if (d <= 1.02) put(x + u, y + v, d > 0.9 ? 'steel-edge' : d > 0.66 ? (u + v * 1.4 < 0 ? 'steel-lit' : 'steel') : d < 0.26 ? (v < 0 ? 'spark' : 'dust') : u + v < 0 ? 'flame-deep' : 'flame-dark');
  }
  for (let i = 0; i < 4; i++) { const a = spin + (i * TAU) / 4; for (let q = 0; q < 2; q++) for (let w = 0; w < 2; w++) put(x + Math.cos(a) * R * 0.77 + q, y + Math.sin(a) * H * 0.77 + w, 'spark'); }
});
/** The sparks a shield strikes, `k` 0 to 1 through them. */
export const clangPixels = (x, y, k, alpha) => sheet(alpha, (put) => {
  if (k < 0 || k >= 1) return;
  for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.2, r0 = 6 + 14 * k, r1 = r0 + 9 * (1 - k); for (let r = r0; r < r1; r++) put(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, r > r1 - 3 ? 'spark' : 'steel-lit', Math.round(16 * (1 - k))); }
});

/** A javelin, its point at (x, y), aimed along `a` radians; `way`: -1 flying out, 0 standing in its mark, 1 flying home point last (a streak behind it either way). `far`: art px from
    the hand to its mark; one thrown at a neighbour is drawn shorter, so its butt never lies over the thrower. */
export const javelinPixels = (x, y, a, way, far, alpha) => sheet(alpha, (put) => {
  const c = Math.cos(a), s = Math.sin(a), LONG = Math.max(18, Math.min(38, far - 8));
  if (way) for (let i = 0; i < 30; i++) { const d = way > 0 ? i : -LONG - i, w = 2 * (1 - i / 30); for (let j = -w; j <= w; j++) put(x + c * d - s * j, y + s * d + c * j, 'spark', Math.round(10 * (1 - i / 30))); }
  for (const [thick, edge] of /** @type {[number, boolean][]} */ ([[3, true], [1.5, false]])) for (let d = 0; d <= LONG; d += 0.5) for (let j = -thick; j <= thick; j += 0.5) {
    const head = d < 10, wide = head ? (thick * Math.min(1, d / 4 + 0.2) * (d > 6 ? 1.4 : 1)) : thick * 0.8;
    const lit = j * (s - c);   // above 0 on the side toward the light, the upper left
    if (Math.abs(j) <= wide) put(x - c * d - s * j, y - s * d + c * j, edge ? 'steel-edge' : head ? (lit > 0 ? 'steel-lit' : 'steel') : d < 12 ? 'steel-dark' : d > LONG * 0.55 && d < LONG * 0.72 ? (lit < -0.6 ? 'flame-dark' : 'blood') : lit > 0.6 ? 'wood-lit' : lit < -0.6 ? 'wood-dark' : 'wood');
  }
});

/** A leaf turning at (x, y), `a` radians into its turn; `spark`: a fuse's spark there instead. */
export const pagePixels = (x, y, a, alpha, spark) => sheet(alpha, (put) => {
  if (spark) { disc(put, x, y, 2.5, (d) => (d < 0.5 ? 'flame-hot' : 'ember')); return; }
  const w = Math.max(1, Math.abs(Math.cos(a)) * 5), lean = 0.3 * Math.sin(a);
  for (let u = -w - 1; u <= w + 1; u++) for (let v = -6; v <= 6; v++) { const edge = Math.abs(u) > w || Math.abs(v) > 5; put(x + u, y + v + u * lean, edge ? 'steel-edge' : v % 3 === 0 && Math.abs(u) < w - 1 ? 'venom' : 'spark'); }
});

/** What a shield holds back at `age` of `ms`: sparks drawn in round (x, y), more of them and closer the longer it holds, on a slow turn. */
export const gatherPixels = (x, y, age, ms, alpha) => sheet(alpha, (put) => {
  const k = clamp(age / ms), n = 4 + Math.floor(12 * k), r = 17 - 5 * k;
  if (age < 0 || age >= ms) return;
  for (let i = 0; i < n; i++) {
    const q = ((age / 900 + spot(i)) % 1), a = i * 2.4 + age / 700, far = r * (1.9 - 0.9 * q), big = k > 0.6 && i % 3 === 0 ? 2 : 1;
    for (let u = 0; u <= big; u++) for (let v = 0; v <= big; v++) put(x + Math.cos(a) * far + u, y + Math.sin(a) * far * 0.8 + v, u + v ? 'ember' : 'spark', Math.round(5 + 11 * q));
  }
  ring(put, x, y + 10, r + 3, 1 + 2 * k, 'ember', Math.round(4 + 8 * k));
});

/** The streak behind a runner: `trail` its spots, the newest first. */
export const slashPixels = (trail, alpha) => sheet(alpha, (put) => {
  for (let i = trail.length - 1; i > 0; i--) {
    const [x0, y0] = trail[i], [x1, y1] = trail[i - 1], k = 1 - i / trail.length, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2);
    for (let j = 0; j < n; j++) disc(put, x0 + ((x1 - x0) * j) / n, y0 + ((y1 - y0) * j) / n, 1 + 4 * k, (d) => (d < 0.45 ? 'steel-lit' : 'frost'), Math.round(11 * k));
  }
});

/** The wave at `age` ms round (x, y), its crest `r` art px out; it thins once `ms` have run. */
export const wavePixels = (x, y, r, age, ms, alpha) => sheet(alpha, (put) => {
  if (age < 0) return;
  const n = clamp(1 - (age - ms * 0.7) / (ms * 0.3 + BIG_MOVE_LOOK.waveOutMs)), N = Math.round(r * 5) + 20;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, lap = Math.sin(a * 9 + age / 130) * 2.5, high = 7 + 3 * Math.sin(a * 5 - age / 90);
    for (let j = 0; j < 20; j += 1.2) { const R = r - j * 1.5 + lap; if (R > 6) put(x + Math.cos(a) * R, y + Math.sin(a) * R * flat - high * Math.max(0, 1 - j / 7), j < 2.4 ? 'steel-lit' : j < 6 ? 'frost' : 'steel', Math.round((j < 6 ? 15 : 10 * (1 - j / 20)) * n)); }
  }
});

/** The Fireball at `age` ms: `flyMs` from the caster (hx, hy) to its middle (x, y), then `hangMs` over it while it draws the monsters in. */
export const orbPixels = (hx, hy, x, y, age, flyMs, hangMs, tones, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= flyMs + hangMs) return;
  const hot = (d) => tones[d < 0.45 ? 0 : d < 0.72 ? 1 : 2];
  if (age < flyMs) {
    const at = (k) => [hx + (x - hx) * k, hy + (y - hy) * k - Math.sin(k * Math.PI) * BIG_MOVE_LOOK.orbUp], k = age / flyMs;
    for (let i = 9; i >= 0; i--) { const [px, py] = at(Math.max(0, k - i * 0.022)); disc(put, px, py, 5 - i * 0.42, i ? tones[i < 4 ? 2 : i < 7 ? 3 : 4] : hot, i < 6 ? 16 : 9); }
    return;
  }
  const b = age - flyMs, k = b / hangMs, r0 = BIG_MOVE_LOOK.gatherR * Math.min(1, b / 200) * (1 - 0.3 * k);
  for (let arm = 0; arm < 5; arm++) for (let s = 0; s < 1; s += 0.008) {   // five arms, one third of a turn in the whole hang
    if ((s * 40 + b * 0.02 + arm) % 7 < 1.4 && s < 0.55) continue;
    const r = r0 * (1 - s * 0.92), a = arm * (TAU / 5) + s * 3.6 + k * (TAU / 3), w = 1 + 5 * s * (1 - s);
    for (let j = 0; j < w; j++) put(x + Math.cos(a) * (r - j), y + Math.sin(a) * (r - j) * flat, tones[s < 0.25 ? 4 : s < 0.5 ? 3 : s < 0.78 ? 2 : 1], s < 0.3 ? 7 : 13);
  }
  disc(put, x, y, 5 + 5 * k, hot, 16);
});

/** The Fireball going off at `age` ms, round (x, y). */
export const blastPixels = (x, y, age, tones, alpha, size = 1) => sheet(alpha, (put) => {
  const k = age / BIG_MOVE_LOOK.blastMs;
  if (k < 0 || k >= 1) return;
  const r = size * (10 + (BIG_MOVE_LOOK.blastR - 10) * (1 - (1 - k) ** 3)), n = k > 0.75 ? 6 : k > 0.5 ? 10 : 15;
  if (k < 0.7) ring(put, x, y, r, 3 * (1 - k) + 1, tones[2], Math.round(12 * (1 - k)));
  for (let i = 0; i < 26; i++) {
    const a = spot(i) * TAU, far = r * (0.3 + 0.6 * spot(i + 40)), puff = Math.sqrt(size) * (10 - 8 * k) * (0.6 + 0.6 * spot(i + 11));
    disc(put, x + Math.cos(a) * far, y + Math.sin(a) * far * flat - 18 * k * spot(i + 21), puff, (d) => tones[k > 0.6 ? 4 : d < 0.4 - k * 0.5 ? 1 : d < 0.7 ? 2 : 3], n);
  }
});
