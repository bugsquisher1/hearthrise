#!/usr/bin/env node
// Hearthrise sound effects: real recordings, cut and layered here, with a little noise made in code under them where no recording fits.
// The recordings are art/audio-src/*.flac, every one public domain (CC0); assets/audio/CREDITS.md says where each came from.
// Re-run to rebuild: node tools/audio/make-sfx.mjs [--out dir] [--src dir] [--wav] [name...]   (needs ffmpeg; --wav keeps the .wav beside the .mp3)
//
// NO BEEPS (Tyler 2026-12-25: "too beepy", "TOO retro"). There is no oscillator in this file: no square, triangle or sine voice.
//   take     a recording laid so its loudest moment lands at `at`
//   grit     a burst of noise in a band: air, a rasp, the breath of a flame
//   weight   noise knocked into low, very short resonances: a body, a hammer head, the ground
//   space    the small stone room it happens in
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { noiseOf, wav } from './wav.mjs';

const SR = 44100;
const args = process.argv.slice(2);
const OUT = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'assets/audio/sfx';
const SRC = args.includes('--src') ? args[args.indexOf('--src') + 1] : 'art/audio-src';
const KEEP_WAV = args.includes('--wav');

let rnd = noiseOf(1);   // seeded again for each sound (below), so one sound's change never moves another
const from = (a, b) => a + (b - a) * (rnd() + 1) / 2;
const buf = (sec) => new Float32Array(Math.ceil(sec * SR));

/* a two-pole filter over `x` in place: lp, hp or bp at `hz` */
function filter(x, kind, hz, q = 0.7) {
  const w = 2 * Math.PI * Math.min(hz, SR * 0.45) / SR, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al;
  const b = kind === 'lp' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : kind === 'hp' ? [(1 + c) / 2, -1 - c, (1 + c) / 2] : [al, 0, -al];
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = (b[0] * x[i] + b[1] * x1 + b[2] * x2 + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; x[i] = v; }
  return x;
}
const peak = (x) => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); return m; };
const lay = (o, at, x, v) => { const s = Math.floor(at * SR), g = v / peak(x); for (let i = 0; i < x.length && s + i < o.length; i++) o[s + i] += x[i] * g; };

/* noise between lo and hi Hz: up in `a` seconds, dying by a third every `d`; `rough` breaks it into grains, as cloth and flesh do */
function grit(o, at, { lo, hi, v, a = 0.001, d = 0.02, rough = 0 }) {
  const x = buf(a + d * 7); let g = 1, left = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR; if (rough && left-- <= 0) { g = 1 - rough * (rnd() + 1) / 2; left = from(0.0008, 0.005) * SR; }
    x[i] = rnd() * g * (t < a ? (t / a) ** 2 : Math.exp(-(t - a) / d));
  }
  lay(o, at, filter(filter(x, 'hp', lo), 'lp', hi), v);
}
/* resonances [Hz, loudness, seconds to die by a third] knocked by `hit` seconds of noise; `p` scales the thing's size */
function ring(o, at, modes, { v = 1, hit = 0.003, p = 1 } = {}) {
  const longest = Math.max(...modes.map((m) => m[2])), out = buf(hit + longest * 7), knock = buf(hit);
  for (let i = 0; i < knock.length; i++) knock[i] = rnd() * (1 - i / knock.length);
  for (const [f, loud, d] of modes) {
    const r = Math.exp(-1 / (d * SR)), c = 2 * r * Math.cos(2 * Math.PI * f * p * (1 + 0.012 * rnd()) / SR), y = new Float32Array(out.length); let y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; i++) { const z = (i < knock.length ? knock[i] : 0) + c * y1 - r * r * y2; y2 = y1; y1 = z; y[i] = z; }
    const g = loud / peak(y); for (let i = 0; i < y.length; i++) out[i] += y[i] * g;
  }
  lay(o, at, out, v);
}
const weight = (o, at, v, p = 1, d = 0.024) => { ring(o, at, [[62, 0.8, d * 1.3], [94, 1, d], [141, 0.75, d * 0.7], [212, 0.5, d * 0.5], [330, 0.25, d * 0.35]], { v, hit: 0.008, p }); grit(o, at, { lo: 40, hi: 420, v: v * 0.55, a: 0.002, d: d * 0.9 }); };
/* the room: a wash of small echoes, `sec` long, `mix` loud */
function space(o, sec, mix, dull = 3200) {
  const wet = buf(o.length / SR), n = 220;
  for (let k = 0; k < n; k++) { const t = 0.004 + sec * (k / n) ** 1.3, d = Math.floor((t + 0.002 * rnd()) * SR), g = (rnd() < 0 ? -1 : 1) * Math.exp(-3 * t / sec) / Math.sqrt(n / 8); if (d > 0) for (let i = d; i < o.length; i++) wet[i] += o[i - d] * g; }
  filter(wet, 'lp', dull); for (let i = 0; i < o.length; i++) o[i] += wet[i] * mix;
  return o;
}
/* pressed a little against its own loudness, the way a heavy thing sounds close by */
const press = (o, k = 1.6) => { const g = k / peak(o); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * g); return o; };

/* a recording: read once, kept from `pre` seconds before its loudest moment to `len` after, played at `p` times its speed, its loudest hundredth of a
   second brought to `v`, and laid so that moment is at `at` */
const reads = new Map();
const recording = (name) => {
  if (!reads.has(name)) { const b = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', join(SRC, `${name}.flac`), '-f', 'f32le', '-ac', '1', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 }); reads.set(name, new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))); }
  return reads.get(name);
};
function take(o, at, name, { v = 1, p = 1, pre = 0.04, len = 0.5, hp = 0, lp = 0 } = {}) {
  const src = recording(name), y = new Float32Array(Math.floor((src.length - 1) / p));
  for (let i = 0; i < y.length; i++) { const f = i * p, k = Math.floor(f); y[i] = src[k] + (src[Math.min(k + 1, src.length - 1)] - src[k]) * (f - k); }
  if (hp) filter(y, 'hp', hp); if (lp) filter(y, 'lp', lp);
  const w = Math.floor(0.01 * SR); let top = 0, where = 0;
  for (let s = 0; s + w <= y.length; s += w >> 1) { let e = 0; for (let i = s; i < s + w; i++) e += y[i] ** 2; if (e > top) { top = e; where = s; } }
  const a = Math.max(0, where - Math.floor(Math.min(pre, at) * SR)), b = Math.min(y.length, where + Math.floor(len * SR)), g = 0.4 * v / Math.sqrt(top / w), up = Math.min(where - a, Math.floor(0.006 * SR)), down = Math.floor(Math.min(0.12, len * 0.5) * SR), s0 = Math.floor(at * SR) - (where - a);
  for (let i = a; i < b && s0 + i - a < o.length; i++) if (s0 + i - a >= 0) o[s0 + i - a] += y[i] * g * (up ? Math.min(1, (i - a) / up) : 1) * Math.min(1, (b - i) / down);
}

/* THE WEAPONS' BLOWS. The blow is a twenty-fifth of a second in (LAND), behind the air the weapon moves; each comes in three turns, and each turn (k) is
   another recording, never one played faster. */
const LAND = 0.04, PITCH = [1, 0.96, 1.05];
const BLOWS = {
  /* a sword: the swing, the edge through hide, the body behind it */
  blade: (k, p) => { const o = buf(0.42); take(o, 0.012, `sword-swing-${k}`, { v: 0.4, hp: 300 }); take(o, LAND, `slap-${k}`, { v: 0.75, len: 0.2, p }); take(o, LAND, k === 2 ? 'slice-1' : k === 3 ? 'slice-2' : 'sword-cut', { v: 0.55, hp: 700, pre: 0.03, len: 0.2 }); take(o, LAND + 0.004, `body-hit-${k}`, { v: 0.6, len: 0.22, lp: 1800 }); take(o, LAND, `blade-${k}`, { v: 0.2, len: 0.12 }); return space(o, 0.12, 0.2); },
  /* an axe: a heavier swing and a chop that splits */
  axe: (k, p) => { const o = buf(0.46); take(o, 0.012, `axe-swing-${k}`, { v: 0.45, hp: 200 }); take(o, LAND, 'chop', { v: 0.6, p: p * 0.85 }); take(o, LAND, `body-hit-${k + 3}`, { v: 0.9, len: 0.28 }); take(o, LAND + 0.006, `wood-${k}`, { v: 0.35, p: p * 0.9, len: 0.2 }); return space(o, 0.12, 0.2, 2800); },
  /* a hammer: all weight, with the plate it lands on */
  blunt: (k, p) => { const o = buf(0.5); take(o, 0.012, `heavy-swing-${k}`, { v: 0.35, hp: 200 }); take(o, LAND, `body-hit-${k + 3}`, { v: 1, p: 0.86, len: 0.34 }); take(o, LAND, `shield-${k}`, { v: 0.5, p: p * 0.8, len: 0.24, lp: 3200 }); weight(o, LAND, 0.4, p * 0.85, 0.034); return space(press(o, 1.3), 0.16, 0.22, 2000); },
  fist: (k, p) => { const o = buf(0.36); take(o, LAND, `punch-${k}`, { v: 0.9, p, len: 0.24 }); take(o, LAND, `slap-${k + 3}`, { v: 0.35, len: 0.12, lp: 3000 }); return space(o, 0.09, 0.18, 2200); },
  /* an arrow, a bolt, a javelin: the string, then the shaft going in */
  arrow: (k, p) => { const o = buf(0.42); take(o, 0.01, `bow-shoot-${k}`, { v: 0.45, len: 0.06 }); take(o, 0.055, `arrow-target-${k}`, { v: 1, p, len: 0.3 }); take(o, 0.055, 'meat', { v: 0.35, p, len: 0.12 }); return space(o, 0.1, 0.18, 3200); },
  /* magic with no element has no recording: the air itself struck, over a real thump */
  magic: (k, p) => { const o = buf(0.55); grit(o, 0.012, { lo: 150 * p, hi: 1900 * p, v: 0.5, a: 0.02, d: 0.055, rough: 0.25 }); grit(o, 0.03, { lo: 1800, hi: 6000, v: 0.12, a: 0.03, d: 0.05, rough: 0.5 }); take(o, LAND, `body-hit-${k + 6}`, { v: 0.9, p: p * 0.8, len: 0.34, lp: 1500 }); return space(o, 0.26, 0.5, 2600); },
  fire: (k, p) => { const o = buf(0.75); take(o, 0.05, `fire-${k + 1}`, { v: 0.8, len: 0.6, pre: 0.05 }); take(o, 0.06, 'fire-1', { v: 0.35, p, len: 0.5 }); grit(o, 0.01, { lo: 90, hi: 900 * p, v: 0.4, a: 0.03, d: 0.07, rough: 0.5 }); take(o, LAND, `body-hit-${k + 6}`, { v: 0.6, len: 0.26, lp: 1500 }); return space(o, 0.16, 0.2, 2600); },
  frost: (k, p) => { const o = buf(0.6); take(o, LAND, `ice-${k}`, { v: 0.75, p, len: 0.5, lp: 9000 }); take(o, LAND, `body-hit-${k}`, { v: 0.6, len: 0.22, lp: 1800 }); return space(o, 0.16, 0.25, 5000); },
  poison: (k, p) => { const o = buf(0.5); take(o, LAND, `slime-${k}`, { v: 0.8, p, len: 0.4, lp: 6000 }); take(o, LAND, `slap-${k + 3}`, { v: 0.5, len: 0.2, lp: 2500 }); take(o, LAND, `body-hit-${k + 6}`, { v: 0.5, len: 0.22, lp: 1500 }); return space(o, 0.1, 0.18, 2400); },
  /* a blow taken: dull and close, a chest under leather and mail */
  hurt: (k, p) => { const o = buf(0.44); take(o, 0.02, `body-hit-${k + 9}`, { v: 1, p: p * 0.95, len: 0.3, lp: 1600 }); take(o, 0.03, k === 1 ? 'armor-light' : `mail-${k - 1}`, { v: 0.2, len: 0.24, lp: 5000 }); return space(o, 0.1, 0.16, 1600); },
};
const blows = Object.fromEntries(Object.entries(BLOWS).flatMap(([id, make]) => PITCH.map((p, k) => [(id === 'hurt' ? id : 'hit-' + id) + (k ? '-' + (k + 1) : ''), () => make(k + 1, p)])));

/* a creature falls: the body on the floor, and what it wore or was covered in */
const fall = (k, p) => { const o = buf(0.8); take(o, 0.02, k === 2 ? 'fall-2' : 'fall-1', { v: 1, p, len: 0.6 }); take(o, 0.05, k === 3 ? 'cloth-1' : 'leather', { v: 0.35, p, len: 0.3 }); return space(o, 0.12, 0.2, 2000); };

/* `n` turns of a sound, each a little bigger or smaller than the last and cut from its own recording where there is one */
const turns = (id, n, make) => Object.fromEntries(PITCH.slice(0, n).map((p, k) => [id + (k ? '-' + (k + 1) : ''), () => make(k + 1, p)]));

const SOUNDS = {
  /* a fingertip on a wooden box */
  click: () => { const o = buf(0.12); take(o, 0.008, 'wood-2', { v: 0.8, p: 1.25, len: 0.07 }); return o; },
  /* coins put down on a counter */
  buy: () => { const o = buf(0.55); take(o, 0.02, 'coins-3', { v: 0.8 }); take(o, 0.03, 'wood-2', { v: 0.3 }); return space(o, 0.12, 0.15, 5000); },
  /* a handful of coins into a purse */
  sell: () => { const o = buf(0.9); take(o, 0.1, 'coins-1', { v: 0.8, len: 0.6, pre: 0.1 }); take(o, 0.34, 'coins-2', { v: 0.6 }); take(o, 0.42, 'leather', { v: 0.4, len: 0.3 }); return space(o, 0.12, 0.15, 4500); },
  /* something lifted off the floor: cloth, and a buckle */
  loot: () => { const o = buf(0.55); take(o, 0.13, 'cloth-2', { v: 0.8, pre: 0.13, len: 0.3 }); take(o, 0.2, 'buckle', { v: 0.4, len: 0.12 }); return space(o, 0.1, 0.15, 4000); },
  /* a Rare on the ground: metal set down among coins, and a small bell far off */
  rare: () => { const o = buf(2.2); take(o, 0.02, 'metal-hit', { v: 0.45, len: 0.4 }); take(o, 0.06, 'coins-4', { v: 0.4, len: 0.7 }); take(o, 0.1, 'church-bell', { v: 0.5, p: 1.5, pre: 0.02, len: 2, lp: 3500 }); return space(o, 0.6, 0.35, 4200); },
  /* a Very Rare or a Signature: the great bell, low, twice */
  find: () => { const o = buf(3.4); take(o, 0.03, 'church-bell', { v: 0.8, p: 0.75, pre: 0.03, len: 3.2, lp: 4000 }); take(o, 0.62, 'church-bell', { v: 0.6, p: 1, pre: 0.02, len: 2.6, lp: 4000 }); weight(o, 0.03, 0.3, 0.9, 0.05); return space(o, 0.9, 0.35, 3200); },
  /* a Level: the bell once, and the hearth catching */
  levelup: () => { const o = buf(2.8); take(o, 0.03, 'church-bell', { v: 0.8, p: 1, pre: 0.03, len: 2.6, lp: 3000 }); take(o, 0.25, 'fire-4', { v: 0.35, pre: 0.25, len: 1.2 }); return space(o, 0.6, 0.35, 3000); },
  hit: () => BLOWS.blunt(1, 1.1),
  /* a heavy blow: it goes through, and the ground feels it */
  crit: () => { const o = buf(0.65); take(o, 0.012, 'heavy-swing-1', { v: 0.4, hp: 200 }); take(o, LAND, 'body-hit-10', { v: 1, p: 0.85, len: 0.4 }); take(o, LAND, 'body-hit-4', { v: 0.7, len: 0.3 }); take(o, LAND, 'shield-2', { v: 0.45, p: 0.75, len: 0.25 }); take(o, LAND + 0.004, 'slap-6', { v: 0.45, len: 0.2 }); weight(o, LAND, 0.5, 0.8, 0.05); return space(press(o, 1.6), 0.2, 0.28, 2400); },
  kill: () => fall(1, 1), 'kill-2': () => fall(2, 1.1), 'kill-3': () => fall(3, 0.88),
  /* a hero dies: the blow, the knees, then the whole armored weight, the shield settling, and the room after it (owner 2026-12-25: stronger; 2026-12-19: no tune) */
  death: () => {
    const o = buf(2.8);
    take(o, 0.03, 'body-hit-10', { v: 0.6, p: 0.9 }); take(o, 0.06, 'mail-1', { v: 0.3 });
    take(o, 0.4, 'fall-2', { v: 1, p: 0.82, pre: 0.2, len: 1 }); take(o, 0.4, 'body-hit-12', { v: 0.7, p: 0.75, len: 0.5 }); weight(o, 0.4, 0.6, 0.75, 0.085);
    take(o, 0.43, 'mail-2', { v: 0.5, p: 0.85, len: 0.6 }); take(o, 0.5, 'metal-fall', { v: 0.5, p: 0.85, pre: 0.1, len: 1 }); take(o, 0.52, 'cloth-1', { v: 0.3, len: 0.5 });
    return space(press(o, 1.5), 0.9, 0.5, 1800);
  },
  /* a boss falls: the biggest body in the game, stones after it, and the bell of the town */
  boss: () => { const o = buf(3.6); take(o, 0.04, 'fall-1', { v: 1, p: 0.6, len: 1 }); take(o, 0.05, 'body-hit-10', { v: 0.8, p: 0.6, len: 0.8 }); weight(o, 0.04, 0.7, 0.65, 0.12); take(o, 0.3, 'rubble', { v: 0.5, p: 0.7, pre: 0.25, len: 1 }); take(o, 0.5, 'stones', { v: 0.4, p: 0.75, pre: 0.2, len: 1.2 }); take(o, 0.8, 'church-bell', { v: 0.4, p: 0.6, pre: 0.03, len: 2.7, lp: 3000 }); return space(press(o, 1.5), 0.9, 0.4, 2600); },
  /* THE TALENT TREES' BIG MOVES. Give It Back: a shield struck like a gong, and the ground under it */
  'give-back': () => { const o = buf(1.4); take(o, 0.03, 'shield-3', { v: 1, p: 0.62, len: 0.9 }); take(o, 0.035, 'metal-hit', { v: 0.5, p: 0.7, len: 0.8, lp: 4200 }); take(o, 0.04, 'body-hit-10', { v: 0.7, p: 0.75, len: 0.5 }); weight(o, 0.04, 0.6, 0.8, 0.08); return space(press(o, 1.4), 0.5, 0.4, 2600); },
  /* Topple: the long swing (its blow is big-moves.js shownMs in, 380 ms), the maul, the brute's whole weight on the floor */
  topple: () => { const o = buf(1.7); take(o, 0.22, 'heavy-swing-2', { v: 0.55, p: 0.8, hp: 150 }); take(o, 0.38, 'body-hit-12', { v: 1, p: 0.75, len: 0.5 }); take(o, 0.38, 'shield-2', { v: 0.45, p: 0.7, lp: 3000 }); weight(o, 0.38, 0.6, 0.75, 0.07); take(o, 0.62, 'fall-1', { v: 0.8, p: 0.75, len: 0.8 }); return space(press(o, 1.4), 0.4, 0.35, 2200); },
  /* All Together: the string, then every weapon at once (460 ms in) */
  together: () => { const o = buf(1.5); take(o, 0.03, 'bow-shoot-2', { v: 0.6, p: 0.8, len: 0.2 }); take(o, 0.4, 'sword-swing-1', { v: 0.35, hp: 300 }); for (const [n, v, p] of [['arrow-target-1', 0.9, 0.85], ['sword-cut', 0.5, 0.95], ['body-hit-5', 1, 0.85], ['shield-1', 0.4, 0.9]]) take(o, 0.46, n, { v, p, len: 0.45 }); weight(o, 0.46, 0.5, 0.85, 0.06); return space(press(o, 1.4), 0.45, 0.4, 3000); },
  /* THE SECOND SIX. Living Flame: fire catching something dry, near and quick */
  'flame-jump': () => { const o = buf(0.9); take(o, 0.16, 'fire-3', { v: 0.8, p: 1.15, len: 0.6, pre: 0.14 }); grit(o, 0.01, { lo: 200, hi: 1400, v: 0.35, a: 0.12, d: 0.05, rough: 0.5 }); take(o, 0.24, 'branch', { v: 0.35, p: 1.2, len: 0.2 }); return space(o, 0.2, 0.25, 3000); },
  /* Get Behind Me: a run in mail (210 ms), then the shield driven into the ground */
  'behind-me': () => { const o = buf(1.3); take(o, 0.04, 'mail-1', { v: 0.4, len: 0.16 }); take(o, 0.13, 'mail-2', { v: 0.45, len: 0.16 }); take(o, 0.21, 'shield-1', { v: 1, p: 0.78, len: 0.6 }); take(o, 0.21, 'rock-hit', { v: 0.55, p: 0.8, len: 0.4 }); weight(o, 0.21, 0.6, 0.8, 0.07); return space(press(o, 1.4), 0.35, 0.35, 2600); },
  /* Bleed Them Dry: a wet pull, then every cut at once (420 ms) */
  'bleed-dry': () => { const o = buf(1.3); take(o, 0.2, 'slime-2', { v: 0.6, p: 0.8, pre: 0.16, len: 0.3, lp: 3500 }); take(o, 0.42, 'slice-1', { v: 0.8, p: 0.85 }); take(o, 0.43, 'meat', { v: 0.9, p: 0.8, len: 0.5 }); take(o, 0.42, 'body-hit-10', { v: 0.8, p: 0.8, len: 0.4 }); weight(o, 0.42, 0.45, 0.8, 0.06); return space(press(o, 1.4), 0.3, 0.3, 2400); },
  /* White Out: the wind comes down, and ice under it */
  'white-out': () => { const o = buf(2.6); take(o, 0.7, 'loop-wind', { v: 1, p: 1.1, pre: 0.68, len: 1.8 }); grit(o, 0.02, { lo: 900, hi: 5200, v: 0.3, a: 0.5, d: 0.22, rough: 0.3 }); take(o, 0.12, 'ice-crack-1', { v: 0.6, len: 0.5 }); take(o, 0.4, 'ice-crack-3', { v: 0.4, p: 0.85, len: 0.5 }); return space(o, 0.5, 0.35, 5000); },
  /* Nothing Wasted: water drawn up (460 ms), then all of it let go */
  'let-go': () => { const o = buf(1.6); take(o, 0.24, 'drop-2', { v: 0.4, p: 1.1 }); take(o, 0.34, 'drop-3', { v: 0.5, p: 1.3 }); grit(o, 0.02, { lo: 500, hi: 3200, v: 0.35, a: 0.42, d: 0.03, rough: 0.2 }); take(o, 0.46, 'fire-2', { v: 0.7, p: 0.8, len: 0.7 }); take(o, 0.46, 'body-hit-12', { v: 0.8, p: 0.7, len: 0.5 }); take(o, 0.47, 'church-bell', { v: 0.3, p: 1.9, pre: 0.01, len: 0.9, lp: 4000 }); weight(o, 0.46, 0.55, 0.7, 0.09); return space(press(o, 1.4), 0.5, 0.4, 3200); },
  /* THE LAST TREES'. Turned to a Toad: a wet pop, then a frog says so */
  toad: () => { const o = buf(1.7); take(o, 0.05, 'slime-1', { v: 0.8, p: 1.2, len: 0.4 }); grit(o, 0.01, { lo: 300, hi: 2600, v: 0.35, a: 0.03, d: 0.05, rough: 0.4 }); take(o, 0.5, 'loop-frogs', { v: 1, p: 0.9, pre: 0.12, len: 0.9, lp: 5000 }); return space(o, 0.25, 0.25, 3600); },
  /* Twice the Size: leather and mail stretched, then a foot that heavy comes down */
  giant: () => { const o = buf(1.5); take(o, 0.12, 'creak-2', { v: 0.5, p: 0.6, len: 0.4 }); take(o, 0.2, 'mail-1', { v: 0.3, p: 0.7, len: 0.3 }); take(o, 0.4, 'rock-hit', { v: 0.8, p: 0.55, len: 0.6 }); take(o, 0.41, 'body-hit-12', { v: 0.7, p: 0.55, len: 0.6 }); weight(o, 0.4, 1, 0.6, 0.11); return space(press(o, 1.5), 0.45, 0.35, 2000); },
  /* Reflection: water drawn upright, and still */
  mirror: () => { const o = buf(1.5); take(o, 0.1, 'drop-1', { v: 0.6, p: 0.8 }); take(o, 0.2, 'drop-4', { v: 0.5, p: 1.2 }); take(o, 0.16, 'ice-crack-2', { v: 0.35, p: 1.4, len: 0.4 }); grit(o, 0.02, { lo: 700, hi: 4200, v: 0.25, a: 0.25, d: 0.09, rough: 0.2 }); return space(o, 0.6, 0.5, 5200); },
  /* Dead Weight: the chain runs out, sings round (220 to 920 ms), and what is on it lands at 1,100 ms */
  'dead-weight': () => { const o = buf(2.2); take(o, 0.12, 'mail-2', { v: 0.6, p: 1.1, len: 0.3 }); take(o, 0.34, 'heavy-swing-1', { v: 0.5, p: 0.7, len: 0.4 }); take(o, 0.6, 'mail-1', { v: 0.35, p: 1.2, len: 0.25 }); take(o, 0.74, 'heavy-swing-3', { v: 0.6, p: 0.65, len: 0.45 }); take(o, 1.1, 'body-hit-10', { v: 1, p: 0.7, len: 0.5 }); take(o, 1.1, 'rock-hit', { v: 0.8, p: 0.7, len: 0.5 }); take(o, 1.14, 'rubble', { v: 0.3, len: 0.6 }); weight(o, 1.1, 0.9, 0.7, 0.09); return space(press(o, 1.4), 0.4, 0.35, 2400); },
  /* Battering Ram: a run in mail, and shield on bodies, one after another */
  ram: () => { const o = buf(1.6); for (const [t, n] of [[0.03, 1], [0.15, 2], [0.42, 1]]) take(o, t, 'mail-' + n, { v: 0.35, len: 0.16 }); take(o, 0.24, 'shield-2', { v: 0.9, p: 0.75, len: 0.5 }); take(o, 0.36, 'body-hit-7', { v: 0.7, p: 0.8, len: 0.3 }); take(o, 0.5, 'shield-3', { v: 1, p: 0.7, len: 0.6 }); weight(o, 0.24, 0.5, 0.9, 0.05); weight(o, 0.5, 0.7, 0.8, 0.07); return space(press(o, 1.4), 0.35, 0.3, 2600); },
  /* Straight Through: a bow bent as far as it goes, and an arrow that does not stop */
  'straight-through': () => { const o = buf(1.2); take(o, 0.02, 'bow-shoot-2', { v: 1, p: 0.75, len: 0.4 }); grit(o, 0.03, { lo: 900, hi: 6000, v: 0.3, a: 0.02, d: 0.09 }); take(o, 0.2, 'arrow-target-1', { v: 0.7, p: 0.8, len: 0.25 }); take(o, 0.22, 'meat', { v: 0.5, p: 0.9, len: 0.3 }); take(o, 0.48, 'arrow-target-3', { v: 0.8, p: 0.75, len: 0.4 }); weight(o, 0.48, 0.4, 0.9, 0.05); return space(press(o, 1.3), 0.35, 0.3, 3400); },
  /* Sentry Turret: wood set down, and its string drawn back until it catches */
  'crossbow-set': () => { const o = buf(1.1); take(o, 0.08, 'wood-2', { v: 0.8, p: 0.8, len: 0.3 }); weight(o, 0.08, 0.4, 0.9, 0.04); take(o, 0.36, 'creak-1', { v: 0.4, p: 1.1, len: 0.3 }); take(o, 0.6, 'latch', { v: 0.7, len: 0.2 }); return space(o, 0.25, 0.25, 3000); },
  /* Not Yet: one heavy heartbeat, and everything catches fire again */
  'not-yet': () => { const o = buf(1.8); weight(o, 0.06, 0.9, 0.55, 0.06); weight(o, 0.3, 1, 0.6, 0.08); take(o, 0.52, 'metal-hit', { v: 0.45, p: 0.6, len: 0.7, lp: 3000 }); take(o, 0.54, 'fire-2', { v: 0.8, p: 0.75, len: 0.9 }); grit(o, 0.4, { lo: 200, hi: 1800, v: 0.35, a: 0.14, d: 0.12, rough: 0.5 }); return space(press(o, 1.4), 0.45, 0.35, 2600); },
  /* Don't Let Go: a javelin thrown hard, wind past the ears, both feet into a body */
  ride: () => { const o = buf(1.7); take(o, 0.03, 'heavy-swing-2', { v: 0.8, p: 0.9, len: 0.35 }); grit(o, 0.05, { lo: 300, hi: 3600, v: 0.45, a: 0.3, d: 0.05, rough: 0.2 }); take(o, 0.4, 'body-hit-4', { v: 1, p: 0.7, len: 0.4 }); take(o, 0.41, 'leather', { v: 0.6, p: 0.8, len: 0.2 }); take(o, 0.55, 'fall-1', { v: 0.6, p: 0.8, len: 0.5 }); weight(o, 0.4, 0.9, 0.8, 0.07); take(o, 1.05, 'leather', { v: 0.4, len: 0.2 }); return space(press(o, 1.4), 0.35, 0.3, 2800); },
  /* Scarecrow: a pole driven in, cloth and straw */
  scarecrow: () => { const o = buf(1.2); take(o, 0.18, 'wood-1', { v: 1, p: 0.7, len: 0.35 }); weight(o, 0.18, 0.7, 0.8, 0.05); take(o, 0.2, 'stones', { v: 0.35, len: 0.4 }); take(o, 0.3, 'cloth-1', { v: 0.7, p: 0.8, len: 0.4 }); take(o, 0.5, 'branch', { v: 0.4, p: 1.2, len: 0.4 }); return space(o, 0.25, 0.25, 3000); },
  /* Powder Keg: a barrel buckled on, and a fuse that takes */
  'keg-set': () => { const o = buf(1.6); take(o, 0.06, 'wood-2', { v: 0.9, p: 0.65, len: 0.35 }); take(o, 0.22, 'buckle', { v: 0.6, len: 0.2 }); grit(o, 0.42, { lo: 2600, hi: 9000, v: 0.5, a: 0.05, d: 0.16, rough: 0.7 }); take(o, 0.5, 'fire-3', { v: 0.35, p: 1.5, len: 0.8 }); return space(o, 0.25, 0.2, 4200); },
  /* ...and all of it at once */
  'keg-blow': () => { const o = buf(2.4); weight(o, 0.04, 1, 0.45, 0.16); take(o, 0.04, 'rock-hit', { v: 1, p: 0.45, len: 0.8 }); take(o, 0.05, 'fire-2', { v: 0.9, p: 0.6, len: 1.1 }); grit(o, 0.03, { lo: 80, hi: 2600, v: 0.8, a: 0.004, d: 0.13, rough: 0.4 }); take(o, 0.3, 'rubble', { v: 0.6, p: 0.8, len: 0.9 }); take(o, 0.4, 'wood-1', { v: 0.35, p: 1.2, len: 0.3 }); return space(press(o, 1.7), 0.6, 0.4, 2200); },
  /* Crossed Out: two strokes of a hard pen */
  crossed: () => { const o = buf(1.1); for (const [t, p] of [[0.04, 1], [0.22, 0.85]]) { grit(o, t, { lo: 1200, hi: 7000, v: 0.7, a: 0.07, d: 0.025, rough: 0.6 }); take(o, t + 0.07, 'slice-1', { v: 0.6, p, len: 0.25 }); } take(o, 0.4, 'slime-1', { v: 0.35, p: 1.3, len: 0.3 }); weight(o, 0.3, 0.5, 0.9, 0.04); return space(o, 0.3, 0.3, 4000); },
  /* Back From the Page: leaves torn and blown about, and something wet that gets up */
  page: () => { const o = buf(1.8); for (const [t, p] of [[0.05, 1.5], [0.2, 1.3], [0.33, 1.6]]) take(o, t, 'cloth-2', { v: 0.6, p, len: 0.25 }); grit(o, 0.1, { lo: 900, hi: 5200, v: 0.35, a: 0.2, d: 0.08, rough: 0.6 }); take(o, 0.62, 'slime-2', { v: 0.8, p: 0.7, len: 0.6 }); weight(o, 0.7, 0.7, 0.6, 0.07); return space(press(o, 1.2), 0.5, 0.4, 3000); },
  /* Thrown Back: a shaft that meets a shaft, and it whistles home */
  'turned-back': () => { const o = buf(0.9); take(o, 0.03, 'wood-2', { v: 0.8, p: 1.3, len: 0.15 }); take(o, 0.04, 'metal-hit', { v: 0.4, p: 1.3, len: 0.3 }); take(o, 0.12, 'sword-swing-1', { v: 0.6, p: 1.3, len: 0.25 }); take(o, 0.3, 'arrow-target-1', { v: 0.6, len: 0.2 }); return space(o, 0.2, 0.25, 4200); },
  /* Harvest Supper: mugs knocked together, a table struck once */
  supper: () => { const o = buf(1.3); take(o, 0.06, 'wood-1', { v: 0.9, p: 0.9, len: 0.25 }); take(o, 0.08, 'wood-2', { v: 0.7, p: 1.15, len: 0.25 }); take(o, 0.3, 'wood-2', { v: 0.8, p: 0.9, len: 0.25 }); take(o, 0.34, 'drop-2', { v: 0.4, p: 0.9 }); take(o, 0.56, 'wood-1', { v: 1, p: 0.6, len: 0.4 }); weight(o, 0.56, 0.5, 0.9, 0.05); return space(o, 0.3, 0.3, 3000); },
  /* Bowled Over: one heavy string, a blow to the ground, and air that takes everything up with it */
  'bowled-over': () => { const o = buf(1.9); take(o, 0.04, 'wood-2', { v: 0.7, p: 0.8, len: 0.2 }); weight(o, 0.2, 1, 0.5, 0.1); take(o, 0.2, 'rock-hit', { v: 0.7, p: 0.6, len: 0.4 }); grit(o, 0.24, { lo: 240, hi: 2600, v: 0.8, a: 0.35, d: 0.16, rough: 0.2 }); take(o, 0.4, 'cloth-1', { v: 0.6, p: 0.7, len: 0.5 }); take(o, 0.75, 'cloth-2', { v: 0.5, p: 0.8, len: 0.4 }); return space(o, 0.4, 0.35, 3400); },
  /* Tear Loose: six javelins into the ground, one after another... */
  'pin-down': () => { const o = buf(1.2); for (let i = 0; i < 6; i++) { const t = 0.12 + i * 0.07; take(o, t, 'arrow-target-1', { v: 0.8 - i * 0.06, p: 0.75 + (i % 3) * 0.12, len: 0.18 }); weight(o, t, 0.6, 0.9, 0.03); } return space(o, 0.25, 0.3, 3600); },
  /* Loose Binding: a spine that gives, and leaves on the wind */
  unbound: () => { const o = buf(1.7); take(o, 0.05, 'cloth-1', { v: 0.9, p: 1.2, len: 0.25 }); take(o, 0.09, 'wood-1', { v: 0.5, p: 1.4, len: 0.12 }); for (let i = 0; i < 7; i++) take(o, 0.25 + i * 0.1, 'cloth-2', { v: 0.6 - i * 0.05, p: 1.4 + (i % 3) * 0.2, len: 0.16 }); grit(o, 0.2, { lo: 1100, hi: 6000, v: 0.35, a: 0.3, d: 0.12, rough: 0.5 }); return space(o, 0.4, 0.4, 3400); },
  /* town work starts: a hammer on a nail, twice */
  work: () => { const o = buf(0.7); take(o, 0.02, 'hammer-1', { v: 1, len: 0.25 }); take(o, 0.3, 'hammer-2', { v: 0.8, len: 0.3 }); return space(o, 0.14, 0.2, 3000); },
  /* the server said no: a latch that will not lift */
  refuse: () => { const o = buf(0.45); take(o, 0.03, 'lock', { v: 0.8, len: 0.12 }); take(o, 0.13, 'latch', { v: 0.6, p: 0.8, len: 0.15 }); take(o, 0.03, 'wood-1', { v: 0.4, p: 0.8, len: 0.15 }); return space(o, 0.07, 0.15, 2600); },
  ...blows,
  /* From here on a sound is only ever added at the end: each is made on a seed of its own place in this list. */
  ...turns('mend', 3, (k, p) => { const o = buf(0.8); grit(o, 0.01, { lo: 260 * p, hi: 1500 * p, v: 0.3, a: 0.13, d: 0.09, rough: 0.2 }); take(o, 0.12, `drop-${k}`, { v: 0.45, p: 0.8 * p, len: 0.3 }); take(o, 0.27, `drop-${k + 1}`, { v: 0.3, p: 0.95 * p, len: 0.3 }); take(o, 0.16, 'cloth-2', { v: 0.16, p: 0.9, pre: 0.1, len: 0.3 }); return space(o, 0.34, 0.45, 2600); }),
  /* a shield brought up: the boards, the strap */
  ...turns('guard', 3, (k, p) => { const o = buf(0.55); take(o, 0.03, 'leather', { v: 0.4, p, len: 0.25 }); take(o, 0.09, `shield-${k}`, { v: 0.8, p: 0.82 * p, len: 0.26, lp: 2600 }); take(o, 0.1, 'armor-light', { v: 0.22, len: 0.2 }); return space(o, 0.16, 0.22, 2400); }),
  /* a blow caught on the shield */
  ...turns('block', 3, (k, p) => { const o = buf(0.3); take(o, 0.02, `shield-${k}`, { v: 0.8, p: 1.12 * p, len: 0.14, lp: 3400 }); take(o, 0.02, `wood-${k}`, { v: 0.35, p: 0.8, len: 0.1, lp: 2600 }); return space(o, 0.09, 0.16, 2600); }),
  /* the Challenge: the shield beaten twice */
  challenge: () => { const o = buf(0.8); take(o, 0.03, 'shield-2', { v: 0.8, p: 0.8, len: 0.2 }); take(o, 0.03, 'metal-hit', { v: 0.22, p: 0.8, len: 0.2, lp: 4000 }); take(o, 0.25, 'shield-3', { v: 1, p: 0.74, len: 0.3 }); take(o, 0.25, 'metal-hit', { v: 0.3, p: 0.72, len: 0.3, lp: 4000 }); return space(o, 0.25, 0.3, 2800); },
  /* a heavy attack drawn back: stone shifting under a weight, and the air going in */
  ...turns('warn', 3, (k, p) => { const o = buf(1.3); grit(o, 0.02, { lo: 70, hi: 620 * p, v: 0.55, a: 0.55, d: 0.07, rough: 0.35 }); take(o, 0.5, k === 2 ? 'stones' : 'rubble', { v: 0.4, p: 0.55 * p, pre: 0.45, len: 0.4, lp: 1800 }); take(o, 0.62, `heavy-swing-${k}`, { v: 0.5, p: 0.45 * p, pre: 0.3, len: 0.3 }); return space(press(o, 1.3), 0.4, 0.35, 1800); }),
  /* ...and broken off: the wrong sound for it, short and hard */
  broken: () => { const o = buf(0.7); take(o, 0.02, 'chop', { v: 0.7, p: 0.8 }); take(o, 0.025, 'metal-hit', { v: 0.5, p: 1.1, len: 0.35 }); take(o, 0.05, 'stones', { v: 0.35, p: 1.1, len: 0.4 }); return space(o, 0.2, 0.25, 3600); },
  /* THE TALENTS' BIG MOVES, by what they do. A leap comes down: the ground */
  slam: () => { const o = buf(1.6); take(o, 0.04, 'fall-1', { v: 0.9, p: 0.65, len: 0.8 }); take(o, 0.04, 'body-hit-12', { v: 1, p: 0.6, len: 0.6 }); weight(o, 0.04, 0.7, 0.7, 0.09); take(o, 0.12, 'rubble', { v: 0.5, p: 0.8, pre: 0.1, len: 0.8 }); return space(press(o, 1.5), 0.5, 0.35, 2400); },
  /* weapons thrown, a run through the ranks: the air they cut */
  whirl: () => { const o = buf(0.9); take(o, 0.12, 'axe-swing-1', { v: 0.8, p: 0.75, pre: 0.12, hp: 240 }); take(o, 0.3, 'heavy-swing-3', { v: 0.7, p: 0.7, pre: 0.14, hp: 200 }); take(o, 0.5, 'axe-swing-3', { v: 0.45, p: 0.7, pre: 0.14, hp: 200, lp: 3000 }); return space(o, 0.25, 0.25, 2600); },
  /* a wave over the ground: water made of noise, as the Sewer's is (a stream's recording has birds in it), and what it drops */
  wave: () => { const o = buf(1.7); grit(o, 0.01, { lo: 160, hi: 1500, v: 0.7, a: 0.34, d: 0.16, rough: 0.3 }); grit(o, 0.14, { lo: 900, hi: 5200, v: 0.3, a: 0.34, d: 0.17, rough: 0.6 }); [[0.62, 1, 0.7], [0.78, 3, 0.9], [0.95, 4, 0.8], [1.16, 2, 1]].forEach(([at, k, p]) => take(o, at, `drop-${k}`, { v: 0.35, p, len: 0.25 })); return space(o, 0.4, 0.35, 3200); },
  /* fire going off */
  blast: () => { const o = buf(1.5); take(o, 0.05, 'fire-3', { v: 0.8, p: 0.8, len: 0.9 }); take(o, 0.05, 'body-hit-12', { v: 0.9, p: 0.6, len: 0.5 }); weight(o, 0.05, 0.6, 0.75, 0.08); grit(o, 0.03, { lo: 80, hi: 1400, v: 0.5, a: 0.015, d: 0.11, rough: 0.5 }); take(o, 0.3, 'stones', { v: 0.25, p: 0.9, len: 0.7 }); return space(press(o, 1.4), 0.5, 0.35, 2600); },

  /* THE WINDOWS. Gear put on: a strap, a buckle, mail settling */
  wear: () => { const o = buf(0.6); take(o, 0.1, 'leather', { v: 0.7, pre: 0.1, len: 0.25, hp: 180 }); take(o, 0.22, 'buckle', { v: 0.3, len: 0.1, lp: 7000 }); take(o, 0.27, 'mail-1', { v: 0.35, len: 0.25, lp: 5000 }); return space(o, 0.1, 0.15, 3600); },
  /* a Talent learned: a page turned, and the book shut on it. No bell: a chime says what happened in Chat (Tyler 2026-12-19) */
  learn: () => { const o = buf(0.9); take(o, 0.14, 'cloth-1', { v: 0.5, p: 1.4, pre: 0.14, len: 0.25, hp: 700 }); take(o, 0.42, 'leather', { v: 0.35, p: 0.9, len: 0.2 }); take(o, 0.45, 'wood-2', { v: 0.55, p: 0.62, len: 0.2, lp: 2400 }); return space(o, 0.2, 0.25, 2600); },
  /* a cache opened: the latch, the lid */
  open: () => { const o = buf(0.95); take(o, 0.04, 'latch', { v: 0.45, len: 0.1, lp: 6000 }); take(o, 0.32, 'creak-4', { v: 0.4, p: 1.1, pre: 0.2, len: 0.2, lp: 4000 }); take(o, 0.52, 'wood-1', { v: 0.7, p: 0.8, len: 0.2 }); return space(o, 0.14, 0.2, 3000); },

  /* THE TOWN'S WORK, one stroke of each tool as it lands (src/world/job-cues.js), three turns of every one */
  ...turns('job-pick', 3, (k, p) => { const o = buf(0.4); take(o, 0.02, 'pick-hit', { v: 0.55, p: 0.86 * p, len: 0.16 }); take(o, 0.02, 'rock-hit', { v: 0.8, p: 0.8 * p }); take(o, 0.08, 'stones', { v: 0.16, p: 1.1 * p, len: 0.25 }); return space(o, 0.22, 0.3, 3200); }),
  ...turns('job-axe', 3, (k, p) => { const o = buf(0.4); take(o, 0.02, 'chop', { v: 0.9, p: 0.8 * p }); take(o, 0.022, `wood-${k}`, { v: 0.45, p: 0.72, len: 0.2, lp: 3000 }); return space(o, 0.26, 0.28, 2400); }),
  ...turns('job-hoe', 3, (k, p) => { const o = buf(0.45); take(o, 0.02, 'fall-2', { v: 0.45, p: 1.6 * p, len: 0.12, lp: 1400 }); grit(o, 0.02, { lo: 250, hi: 2400 * p, v: 0.35, a: 0.01, d: 0.05, rough: 0.8 }); take(o, 0.06, 'stones', { v: 0.2, p: 1.25 * p, len: 0.2, lp: 3500 }); return space(o, 0.08, 0.12, 2200); }),
  ...turns('job-anvil', 3, (k, p) => { const o = buf(0.6); take(o, 0.02, 'metal-hit', { v: 0.75, p: 1.05 * p, len: 0.4, lp: 6500 }); take(o, 0.02, k === 2 ? 'hammer-2' : 'hammer-1', { v: 0.45, p: 0.8 * p, len: 0.12 }); return space(o, 0.24, 0.25, 3400); }),
  ...turns('job-bench', 3, (k, p) => { const o = buf(0.35); take(o, 0.02, k === 2 ? 'hammer-2' : 'hammer-1', { v: 0.8, p: 0.92 * p, len: 0.14 }); take(o, 0.022, 'wood-2', { v: 0.4, p: 0.85 * p, len: 0.12 }); return space(o, 0.14, 0.2, 2800); }),
  ...turns('job-knife', 3, (k, p) => { const o = buf(0.2); take(o, 0.02, 'wood-2', { v: 0.7, p: 1.35 * p, len: 0.07 }); take(o, 0.016, 'slice-2', { v: 0.16, p: 1.2 * p, len: 0.06, hp: 900 }); return space(o, 0.08, 0.14, 3000); }),
  ...turns('job-rune', 3, (k, p) => { const o = buf(0.45); take(o, 0.02, 'rock-hit', { v: 0.8, p: 0.62 * p, lp: 3200 }); take(o, 0.02, 'wood-2', { v: 0.4, p: 0.7 * p, len: 0.12 }); take(o, 0.07, 'stones', { v: 0.12, p: 1.5 * p, len: 0.2 }); return space(o, 0.26, 0.3, 2600); }),
  ...turns('job-oven', 3, (k, p) => { const o = buf(0.5); grit(o, 0.01, { lo: 300, hi: 2200 * p, v: 0.25, a: 0.12, d: 0.05, rough: 0.7 }); take(o, 0.2, `wood-${k}`, { v: 0.4, p: 0.75, len: 0.14, lp: 2600 }); return space(o, 0.14, 0.2, 2000); }),
  ...turns('job-stir', 3, (k, p) => { const o = buf(0.7); take(o, 0.1, `slime-${k}`, { v: 0.35, p: 0.62 * p, pre: 0.06, len: 0.4, lp: 1800 }); take(o, 0.3, 'wood-2', { v: 0.18, p: 1.05 * p, len: 0.08, lp: 3000 }); return space(o, 0.1, 0.16, 1800); }),
  /* a knife on the wheel: grains of steel, up and off again */
  ...turns('job-grind', 3, (k, p) => { const o = buf(1.4); grit(o, 0.02, { lo: 1900 * p, hi: 5200, v: 0.35, a: 0.5, d: 0.12, rough: 0.85 }); grit(o, 0.02, { lo: 220, hi: 900, v: 0.25, a: 0.45, d: 0.14, rough: 0.5 }); take(o, 0.12, `blade-${k}`, { v: 0.12, p: 0.9, len: 0.14 }); return space(o, 0.14, 0.18, 4000); }),
  ...turns('job-cast', 3, (k, p) => { const o = buf(0.35); take(o, 0.1, `sword-swing-${k}`, { v: 0.6, p: 1.15 * p, hp: 700, pre: 0.1 }); return space(o, 0.06, 0.1, 3000); }),
  ...turns('job-splash', 3, (k, p) => { const o = buf(0.7); take(o, 0.03, `drop-${k}`, { v: 0.8, p: 0.55 * p, len: 0.35 }); grit(o, 0.03, { lo: 500, hi: 3800 * p, v: 0.28, a: 0.012, d: 0.06, rough: 0.6 }); take(o, 0.2, `drop-${k + 1}`, { v: 0.35, p: 0.9 * p, len: 0.3 }); return space(o, 0.1, 0.14, 3000); }),
  /* the Training Yard: straw, a target, the rune circle's air */
  ...turns('job-dummy', 3, (k, p) => { const o = buf(0.35); take(o, 0.02, `body-hit-${k + 5}`, { v: 0.7, p: 0.95 * p, len: 0.18, hp: 140, lp: 1500 }); take(o, 0.03, k === 2 ? 'cloth-2' : 'cloth-1', { v: 0.28, p: 1.2 * p, len: 0.14 }); return space(o, 0.08, 0.12, 1800); }),
  ...turns('job-butt', 3, (k, p) => { const o = buf(0.35); take(o, 0.02, `arrow-target-${k}`, { v: 0.9, p, len: 0.25 }); return space(o, 0.12, 0.18, 3000); }),
  ...turns('job-spell', 3, (k, p) => { const o = buf(0.6); grit(o, 0.01, { lo: 180 * p, hi: 1700 * p, v: 0.5, a: 0.03, d: 0.07, rough: 0.3 }); take(o, 0.05, `body-hit-${k + 6}`, { v: 0.4, p: 0.8 * p, len: 0.2, lp: 1200 }); return space(o, 0.26, 0.45, 2200); }),

  /* A BOSS'S MOMENTS. It turns: a low rush coming up under a grinding of stone, cut off at its top */
  enrage: () => { const o = buf(1.2); grit(o, 0.01, { lo: 60, hi: 520, v: 0.8, a: 0.6, d: 0.06, rough: 0.3 }); grit(o, 0.2, { lo: 300, hi: 1700, v: 0.4, a: 0.42, d: 0.05, rough: 0.7 }); take(o, 0.6, 'rubble', { v: 0.45, p: 0.5, pre: 0.4, len: 0.3, lp: 1600 }); take(o, 0.63, 'fire-3', { v: 0.45, p: 0.7, pre: 0.3, len: 0.35, lp: 2600 }); weight(o, 0.63, 0.7, 0.6, 0.07); return space(press(o, 1.5), 0.35, 0.3, 2000); },
  /* an armored knight goes to its knees: plate, then the floor */
  'boss-kneel': () => { const o = buf(0.75); take(o, 0.02, 'fall-1', { v: 0.8, p: 0.7, len: 0.4 }); weight(o, 0.03, 0.8, 0.65, 0.07); take(o, 0.03, 'mail-1', { v: 0.5, p: 0.8, len: 0.35, lp: 5000 }); take(o, 0.05, 'armor-light', { v: 0.4, p: 0.75, len: 0.3 }); take(o, 0.13, 'stones', { v: 0.25, p: 0.8, len: 0.25 }); return space(press(o, 1.4), 0.3, 0.3, 2600); },
  /* its sword let go: it strikes the floor, turns once and lies still */
  'boss-blade': () => { const o = buf(0.95); take(o, 0.02, 'metal-fall', { v: 0.8, p: 0.8, len: 0.5, lp: 6500 }); take(o, 0.02, 'rock-hit', { v: 0.45, p: 0.8, len: 0.15 }); take(o, 0.27, 'blade-2', { v: 0.35, p: 0.7, len: 0.2, lp: 5000 }); take(o, 0.42, 'metal-hit', { v: 0.18, p: 0.7, len: 0.2, lp: 3500 }); return space(o, 0.35, 0.32, 3200); },
  /* what is left of it goes up in specks: air alone, thinning */
  'boss-ashes': () => { const o = buf(2.1); grit(o, 0.02, { lo: 500, hi: 2600, v: 0.5, a: 0.2, d: 0.3, rough: 0.75 }); grit(o, 0.15, { lo: 2200, hi: 6500, v: 0.22, a: 0.3, d: 0.27, rough: 0.9 }); take(o, 0.3, 'cloth-2', { v: 0.2, p: 0.55, pre: 0.25, len: 0.5, lp: 2600 }); return space(o, 0.9, 0.6, 3600); },
  /* a light stands up out of a rare find: breath only, for the rare chime rings over it */
  pillar: () => { const o = buf(1.6); grit(o, 0.01, { lo: 220, hi: 1300, v: 0.5, a: 0.4, d: 0.17, rough: 0.12 }); grit(o, 0.1, { lo: 1500, hi: 4200, v: 0.14, a: 0.35, d: 0.16, rough: 0.6 }); return space(o, 0.6, 0.6, 2600); },
  /* a ward closes round somebody: air drawn in, and still */
  ...turns('ward', 3, (k, p) => { const o = buf(0.8); grit(o, 0.01, { lo: 380 * p, hi: 2300 * p, v: 0.45, a: 0.22, d: 0.05, rough: 0.25 }); take(o, 0.24, `body-hit-${k + 6}`, { v: 0.35, p: 0.7 * p, len: 0.2, lp: 900 }); take(o, 0.24, 'ice-' + k, { v: 0.1, p: 0.7, len: 0.15, lp: 4200 }); return space(o, 0.35, 0.5, 2600); }),
  /* a Signature, the rarest find: the great bell three times, rising, and the hearth taking hold under the last */
  signature: () => {
    const o = buf(4.6);
    take(o, 0.03, 'church-bell', { v: 0.8, p: 0.6, pre: 0.03, len: 4, lp: 3600 }); take(o, 0.55, 'church-bell', { v: 0.65, p: 0.75, pre: 0.02, len: 3.4, lp: 4000 }); take(o, 1.1, 'church-bell', { v: 0.7, p: 1, pre: 0.02, len: 3, lp: 4400 });
    take(o, 1.1, 'fire-4', { v: 0.4, pre: 0.25, len: 1.6 }); weight(o, 0.03, 0.35, 1, 0.06);
    return space(o, 1, 0.38, 3400);
  },
  /* a boss's first fall: shields beaten three times, the town bells climbing, then all of them over the great drum and the fire catching */
  victory: () => {
    const o = buf(4.2), bell = (at, p, v, len = 3) => take(o, at, 'church-bell', { v, p, pre: 0.02, len, lp: 5000 });
    [0.03, 0.27, 0.51].forEach((at, i) => { take(o, at, 'shield-' + (i + 1), { v: 0.45 + i * 0.12, p: 0.8, len: 0.3 }); weight(o, at, 0.35, 0.6 + i * 0.1, 0.07); });
    bell(0.03, 1, 0.4, 1.4); bell(0.27, 1.26, 0.45, 1.4); bell(0.51, 1.5, 0.5, 1.4);
    take(o, 0.8, 'body-hit-10', { v: 0.8, p: 0.6, len: 0.8 }); weight(o, 0.8, 0.8, 0.7, 0.14); take(o, 0.8, 'metal-hit', { v: 0.35, p: 0.8, len: 0.6 });
    bell(0.8, 0.75, 0.5); bell(0.8, 1, 0.55); bell(0.82, 1.26, 0.4); bell(0.84, 1.5, 0.4); bell(0.88, 2, 0.35);
    take(o, 0.85, 'fire-4', { v: 0.3, pre: 0.2, len: 1.4 });
    return space(o, 0.9, 0.35, 3500);
  },
  /* ...and the town's bell for him, once */
  'boss-end': () => { const o = buf(3.6); take(o, 0.03, 'church-bell', { v: 0.8, p: 0.75, pre: 0.02, len: 3.4, lp: 3600 }); weight(o, 0.03, 0.5, 0.7, 0.12); return space(o, 1, 0.4, 3000); },
  /* THE ONES THAT GO ON (last, so that no older sound's noise moves). Hammerfall: the swing up, then the head comes down (520 ms in) and the floor breaks and slides */
  hammerfall: () => { const o = buf(2.6); take(o, 0.2, 'heavy-swing-1', { v: 0.55, p: 0.7, hp: 120 }); take(o, 0.52, 'rock-hit', { v: 1, p: 0.5, len: 0.8 }); take(o, 0.52, 'body-hit-12', { v: 0.7, p: 0.55, len: 0.6 }); weight(o, 0.52, 1, 0.5, 0.13); take(o, 0.66, 'rubble', { v: 0.7, p: 0.7, len: 1.2 }); take(o, 1.02, 'stones', { v: 0.4, p: 0.8, len: 0.8 }); return space(press(o, 1.6), 0.55, 0.4, 2200); },
  /* Let It Fly: both axes leave the hands, and come past the ear again and again, each time the other one */
  'let-it-fly': () => { const o = buf(2.6); take(o, 0.03, 'heavy-swing-2', { v: 0.6, p: 0.9, len: 0.3 }); for (let i = 0; i < 6; i++) take(o, 0.2 + i * 0.38, 'axe-swing-' + (1 + (i % 3)), { v: 0.85 - i * 0.11, p: i % 2 ? 0.95 : 0.8, len: 0.34 }); return space(o, 0.3, 0.3, 4200); },
  /* Short Fuse: the arrows land together, and every one of them hisses */
  'fuses-lit': () => { const o = buf(2.2); take(o, 0.03, 'bow-shoot-1', { v: 0.6, len: 0.2 }); for (const [t, n] of [[0.19, 1], [0.22, 2], [0.26, 3]]) take(o, t, 'arrow-target-' + n, { v: 0.8, p: 0.95, len: 0.25 }); grit(o, 0.24, { lo: 2600, hi: 9500, v: 0.5, a: 0.06, d: 0.32, rough: 0.75 }); take(o, 0.5, 'fire-3', { v: 0.3, p: 1.6, len: 1.1 }); return space(o, 0.25, 0.2, 4600); },
  /* ...and one of them goes off */
  'fuse-blow': () => { const o = buf(1.3); weight(o, 0.02, 0.9, 0.65, 0.09); take(o, 0.02, 'rock-hit', { v: 0.7, p: 0.7, len: 0.5 }); take(o, 0.03, 'fire-2', { v: 0.8, p: 0.85, len: 0.7 }); grit(o, 0.01, { lo: 120, hi: 3400, v: 0.6, a: 0.003, d: 0.07, rough: 0.4 }); return space(press(o, 1.5), 0.4, 0.35, 2600); },
  /* Breaking Wave: water draws back, then all of it goes over the floor and takes the feet from under them */
  'breaking-wave': () => { const o = buf(2.4); grit(o, 0.01, { lo: 160, hi: 1500, v: 0.4, a: 0.16, d: 0.08, rough: 0.2 }); grit(o, 0.12, { lo: 300, hi: 5200, v: 1, a: 0.24, d: 0.24, rough: 0.35 }); take(o, 0.3, 'loop-brook', { v: 0.8, p: 0.7, pre: 0.2, len: 1.5 }); take(o, 0.34, 'body-hit-10', { v: 0.5, p: 0.6, len: 0.5 }); weight(o, 0.32, 0.8, 0.55, 0.12); take(o, 0.8, 'drop-3', { v: 0.3, p: 0.9 }); return space(press(o, 1.3), 0.6, 0.4, 3400); },
  /* Living Flame: the staff goes up like a dry tree, and keeps burning */
  'flame-up': () => { const o = buf(2.2); grit(o, 0.01, { lo: 120, hi: 1800, v: 0.5, a: 0.2, d: 0.12, rough: 0.5 }); take(o, 0.26, 'fire-1', { v: 1, p: 0.7, pre: 0.14, len: 1.2 }); take(o, 0.4, 'loop-blaze', { v: 0.6, pre: 0.2, len: 1.5 }); take(o, 0.3, 'branch', { v: 0.35, p: 0.9, len: 0.3 }); weight(o, 0.26, 0.7, 0.6, 0.09); return space(press(o, 1.3), 0.45, 0.35, 3000); },
};

/* Levelled TO THE EAR, which hears a hiss far louder than a thud: the loudest tenth of a second past a 400 Hz high-pass meets a number for each sound, never
   past a 0.84 peak. What is heard all hunt sits low, a rare big moment high. */
const LEVEL = { click: -33, hit: -27, crit: -21, loot: -27, kill: -32, 'kill-2': -32, 'kill-3': -32, buy: -26, sell: -26, refuse: -27, work: -26, rare: -21, find: -20, signature: -19, levelup: -20, victory: -19, boss: -19, death: -20, 'give-back': -22, topple: -22, together: -22, 'flame-jump': -29, 'behind-me': -22, 'bleed-dry': -23, 'white-out': -24, 'let-go': -22, toad: -23, giant: -21, mirror: -26, 'dead-weight': -21, ram: -22, 'straight-through': -23, 'crossbow-set': -25, 'not-yet': -21, ride: -22, scarecrow: -24, 'keg-set': -25, 'keg-blow': -20, crossed: -23, page: -24, 'turned-back': -27, supper: -24, hammerfall: -20, 'let-it-fly': -24, 'fuses-lit': -24, 'fuse-blow': -23, 'breaking-wave': -21, 'flame-up': -22, 'bowled-over': -21, 'pin-down': -22, unbound: -24,
  challenge: -26, broken: -25, slam: -22, whirl: -26, wave: -24, blast: -22, enrage: -22, 'boss-kneel': -21, 'boss-blade': -22, 'boss-ashes': -27, 'boss-end': -20, pillar: -32, wear: -28, learn: -26, open: -27 };
/* a sound with turns, by its name before the number */
const FAMILY = { hurt: -31, mend: -30, ward: -30, guard: -29, block: -31, warn: -25, 'job-cast': -34, 'job-stir': -34, 'job-grind': -33, 'job-oven': -32, 'job-knife': -32 };
const levelOf = (name) => LEVEL[name] ?? FAMILY[name.replace(/-\d$/, '')] ?? (name.startsWith('job-') ? -30 : -26);
function level(x, db) {
  const high = filter(Float32Array.from(x), 'hp', 400), w = Math.floor(0.05 * SR); let top = 0;
  for (let s = 0; s < x.length; s += w) { let sum = 0; for (let i = s; i < s + 2 * w && i < x.length; i++) sum += high[i] ** 2; top = Math.max(top, sum / (2 * w)); }
  const g = Math.min(10 ** (db / 20) / Math.sqrt(top), 0.84 / peak(x));
  return x.map((v) => v * g);
}
function trim(x) { const m = peak(x) * 0.002; let e = x.length; while (e > 1 && Math.abs(x[e - 1]) < m) e--; const y = x.slice(0, e), f = Math.min(y.length, Math.floor(0.01 * SR)); for (let i = 0; i < f; i++) y[y.length - 1 - i] *= i / f; return y; }

mkdirSync(OUT, { recursive: true });
const only = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--out' && args[i - 1] !== '--src');
let seed = 77, kbps = '96k';
for (const [name, make] of Object.entries(SOUNDS)) {
  seed += 7919;
  if (name === 'mend') kbps = '64k';   // the ones added from here on: a third smaller, and as good to the ear for a knock
  if (only.length && !only.includes(name)) continue;
  rnd = noiseOf(seed);
  const wp = join(OUT, `${name}.wav`);
  writeFileSync(wp, wav(trim(level(make(), levelOf(name))), SR));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wp, '-ac', '1', '-ar', String(SR), '-b:a', kbps, '-map_metadata', '-1', '-fflags', '+bitexact', join(OUT, `${name}.mp3`)]);
  if (!KEEP_WAV) rmSync(wp);
  console.log(`${name}.mp3`);
}
