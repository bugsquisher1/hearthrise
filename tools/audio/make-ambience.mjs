#!/usr/bin/env node
// Hearthrise's background sound, synthesised from scratch (no samples, no third-party audio; CC0, see assets/audio/CREDITS.md).
// One loop per LAYERS row of src/data/ambience.js; a place is a mix of them. Re-run to rebuild:
//   node tools/audio/make-ambience.mjs [--out dir] [--wav] [layer...]      (needs ffmpeg; --wav keeps the .wav beside the .mp3)
//
// Every loop is made ON A CIRCLE of `sec` seconds: a filter runs round twice and the second lap is kept, a slow swell turns a whole number of
// times, and a sound that starts near the end carries on at the start. So the loop has no seam, and the file is the circle walked LOOP_LEAD_S x 2
// past its end.
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { LAYERS, LOOP_LEAD_S, AMBIENCE_DIR } from '../../src/data/ambience.js';
import { wav, noiseOf } from './wav.mjs';

const SR = 24000, TAU = 2 * Math.PI;
const args = process.argv.slice(2);
const OUT = args.includes('--out') ? args[args.indexOf('--out') + 1] : AMBIENCE_DIR;
const KEEP_WAV = args.includes('--wav');

/* A circle of `sec` seconds and what can be laid on it. */
function circle(sec, seed) {
  const n = Math.round(sec * SR), out = new Float32Array(n), rnd = noiseOf(seed);
  const between = (a, b) => a + (b - a) * (rnd() + 1) / 2;
  /* a two-pole filter run round twice (kind: lp, hp, bp), the second lap kept */
  const filter = (x, kind, hz, q = 0.7) => {
    const w = TAU * hz / SR, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al;
    const b = kind === 'lp' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : kind === 'hp' ? [(1 + c) / 2, -1 - c, (1 + c) / 2] : [al, 0, -al];
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const y = new Float32Array(x.length);
    for (let i = 0; i < 2 * x.length; i++) {
      const k = i % x.length, v = (b[0] * x[k] + b[1] * x1 + b[2] * x2 + 2 * c * y1 - (1 - al) * y2) / a0;
      x2 = x1; x1 = x[k]; y2 = y1; y1 = v; y[k] = v;
    }
    return y;
  };
  const unit = (x) => { let s = 0; for (const v of x) s += v * v; const g = 1 / (Math.sqrt(s / x.length) || 1); return x.map((v) => v * g); };
  /* noise through a filter, loudness 1 */
  const hiss = (...stages) => { let x = Float32Array.from({ length: n }, () => rnd()); for (const [k, hz, q] of stages) x = filter(x, k, hz, q); return unit(x); };
  /* a slow swell 0..1 out of whole turns round the circle: never the same shape twice in a lap */
  const swell = (turns, floor = 0.25) => {
    const ps = turns.map(() => between(0, TAU));
    return (i) => { let v = 0; turns.forEach((k, j) => { v += Math.sin(TAU * k * i / n + ps[j]); }); v = (v / turns.length + 1) / 2; return floor + (1 - floor) * v * v * (3 - 2 * v); };
  };
  const bed = (x, vol, sw = () => 1) => { for (let i = 0; i < n; i++) out[i] += x[i] * vol * sw(i); };
  /* a short sound of `len` seconds at `at`, fn(t) its value, carried round the end */
  const dab = (at, len, fn, into = out) => { const s = Math.floor(at * SR), m = Math.floor(len * SR); for (let i = 0; i < m; i++) into[(((s + i) % n) + n) % n] += fn(i / SR); };
  /* a room's answer: quieter, duller copies of `x`, round the circle */
  const room = (x, taps, dull) => { const wet = new Float32Array(n); for (const [sec2, g] of taps) { const d = Math.round(sec2 * SR); for (let i = 0; i < n; i++) wet[(i + d) % n] += x[i] * g; } return filter(wet, 'lp', dull); };
  return { n, sec, out, rnd, between, filter, hiss, swell, bed, dab, room, layer: () => new Float32Array(n), add: (x, g = 1) => { for (let i = 0; i < n; i++) out[i] += x[i] * g; } };
}

/* a big stone room's answer: three plain echoes, then a wash of small ones that thins out */
const CAVE = (() => { const r = noiseOf(4242), out = [[0.11, 0.42], [0.19, 0.3], [0.31, 0.2]]; for (let k = 0; k < 90; k++) { const t = 0.06 + 1.7 * (k / 90) ** 1.2 + 0.012 * r(); out.push([t, 0.2 * Math.exp(-t / 0.5) * (r() < 0 ? -1 : 1)]); } return out; })();
const fade = (t, a, d) => Math.min(1, t / a) * Math.exp(-t / d);

const LOOPS = {
  /* open country: gusts that rise and fall, with a thin whistle in the strong ones */
  wind: (c) => {
    const s = c.swell([1, 3, 4, 7]), hi = c.swell([2, 5, 7], 0);
    c.bed(c.hiss(['lp', 420, 0.6], ['hp', 90]), 0.75, s);
    c.bed(c.hiss(['bp', 780, 1.1]), 0.28, (i) => s(i) * s(i));
    c.bed(c.hiss(['bp', 1250, 7]), 0.05, (i) => hi(i) * hi(i));
  },
  /* the march: a lower, slower wind that never quite stops */
  wind_low: (c) => {
    const s = c.swell([1, 2, 3], 0.4), m = c.swell([1, 3], 0);
    c.bed(c.hiss(['lp', 240, 0.7], ['hp', 60]), 0.85, s);
    c.bed(c.hiss(['bp', 330, 6]), 0.24, (i) => m(i) * s(i));
    c.bed(c.hiss(['bp', 495, 9]), 0.1, (i) => m(i) * m(i));
  },
  /* underground: the air of a big stone room */
  hollow: (c) => {
    const s = c.swell([1, 2], 0.55), m = c.swell([2, 3], 0.1);
    c.bed(c.hiss(['lp', 190, 0.8], ['hp', 50]), 0.85, s);
    c.bed(c.hiss(['bp', 146, 14]), 0.35, m);
    c.bed(c.hiss(['bp', 293, 12]), 0.14, c.swell([1, 4], 0));
    c.bed(c.hiss(['bp', 700, 0.6]), 0.05);
  },
  leaves: (c) => {
    const s = c.swell([1, 3, 5, 6], 0.12);
    c.bed(c.hiss(['bp', 3600, 0.5], ['hp', 1500]), 0.32, (i) => s(i) * (0.7 + 0.3 * c.rnd()));
    c.bed(c.hiss(['bp', 1300, 0.7]), 0.2, s);
    for (let k = 0; k < 260; k++) { const v = c.between(0.05, 0.3); let y = 0; const at = c.between(0, c.sec), g = s(at * SR); c.dab(at, 0.03, (t) => { y += 0.6 * (c.rnd() - y); return y * v * g * fade(t, 0.002, 0.007); }); }
  },
  /* running water: a soft rush and hundreds of small round bubbles, each a rising note too short to be one */
  brook: (c) => {
    c.bed(c.hiss(['bp', 900, 0.4], ['lp', 2600]), 0.2, c.swell([2, 3, 5], 0.6));
    c.bed(c.hiss(['lp', 260]), 0.12);
    for (let k = 0; k < 85 * c.sec; k++) {
      const f = 320 * 2 ** (c.between(0, 1) ** 1.3 * 2.6), d = 9 / f + c.between(0.002, 0.012), v = 0.5 * c.between(0.15, 1) ** 2 * (320 / f) ** 0.3, up = c.between(0.4, 2.2); let ph = 0;
      c.dab(c.between(0, c.sec), d * 6, (t) => { ph += f * (1 + up * t / (d * 6) * 0.35) / SR; return Math.sin(TAU * ph) * v * fade(t, 0.0015, d); });
    }
  },
  drips: (c) => {
    const x = c.layer();
    for (const [at, f, v] of [[0.8, 1050, 0.8], [2.9, 1420, 0.5], [3.12, 1690, 0.25], [6.1, 880, 0.9], [8.7, 1250, 0.45], [11.4, 1050, 0.7], [13.2, 1560, 0.35], [15.9, 760, 0.95], [16.14, 1180, 0.3], [18.8, 1330, 0.55]]) {
      let ph = 0; c.dab(at, 0.2, (t) => { ph += f * (1 + 2.2 * t) / SR; return Math.sin(TAU * ph) * v * fade(t, 0.002, 0.028); }, x);
      c.dab(at - 0.004, 0.012, (t) => c.rnd() * v * 0.16 * fade(t, 0.001, 0.003), x);
    }
    c.add(x); c.add(c.room(x, CAVE, 2200), 0.9);
  },
  fire: (c) => {
    c.bed(c.hiss(['lp', 210, 0.7], ['hp', 55]), 0.2, c.swell([5, 8, 11], 0.5));
    c.bed(c.hiss(['bp', 620, 0.6]), 0.09, c.swell([7, 9, 13], 0.3));
    const snap = (at, v) => { const f = c.between(900, 4200), d = c.between(0.002, 0.009); let lp = 0, ph = 0; c.dab(at, d * 7, (t) => { lp += 0.55 * (c.rnd() - lp); ph += f / SR; return (lp * 0.8 + 0.4 * Math.sin(TAU * ph)) * v * fade(t, 0.0004, d); }); };
    for (let k = 0; k < 9 * c.sec; k++) snap(c.between(0, c.sec), 0.12 + 1.1 * c.between(0, 1) ** 3);
    for (let k = 0; k < 6; k++) { const at = c.between(0, c.sec); for (let j = 0; j < 7; j++) snap(at + c.between(0, 0.22), c.between(0.4, 1.2)); }
  },
  /* a big closed fire on a bellows */
  furnace: (c) => {
    const pump = (i) => { const t = (i / c.n * 5) % 1; return 0.5 + 0.5 * (t < 0.45 ? Math.sin(Math.PI * t / 0.9) : Math.cos(Math.PI * (t - 0.45) / 1.1) ** 2); };
    c.bed(c.hiss(['lp', 170, 0.8], ['hp', 45]), 0.7, pump);
    c.bed(c.hiss(['bp', 480, 0.7]), 0.22, (i) => pump(i) ** 2);
    c.bed(c.hiss(['bp', 1500, 0.8]), 0.05, (i) => pump(i) ** 3);
    for (let k = 0; k < 40; k++) { const v = c.between(0.05, 0.4), d = c.between(0.003, 0.012); let y = 0; c.dab(c.between(0, c.sec), d * 6, (t) => { y += 0.35 * (c.rnd() - y); return y * v * fade(t, 0.0005, d); }); }
  },
  /* a few small birds a long way off, each with its own call */
  birds: (c) => {
    const x = c.layer();
    const pip = (at, f0, f1, d, v) => { let ph = 0; c.dab(at, d, (t) => { const k = t / d; ph += (f0 + (f1 - f0) * k) / SR; return Math.sin(TAU * ph) * v * Math.sin(Math.PI * k) ** 1.5; }, x); };
    const twoNote = (at, v) => { pip(at, 3250, 3200, 0.17, v); pip(at + 0.24, 2620, 2560, 0.26, v); };
    const trill = (at, v) => { for (let k = 0; k < 9; k++) pip(at + k * 0.075, 4300 - k * 60, 3500 - k * 40, 0.052, v * (0.5 + k / 18)); };
    const warble = (at, v) => { [[2300, 2900], [3100, 2500], [2700, 3400], [3300, 2800], [2500, 2450]].forEach(([a, b], k) => pip(at + k * 0.15, a, b, 0.11 + 0.02 * (k % 2), v)); };
    twoNote(1.2, 0.5); twoNote(2.3, 0.45); warble(5.4, 0.4); trill(9.1, 0.24); twoNote(12.6, 0.28); warble(15.2, 0.24); warble(16.4, 0.2); trill(19.7, 0.3); twoNote(23, 0.5); twoNote(24.1, 0.42);
    const far = c.filter(x, 'lp', 4200);
    c.add(far, 0.7); c.add(c.room(far, [[0.09, 0.3], [0.17, 0.24], [0.29, 0.18], [0.44, 0.1]], 2600), 0.8);
  },
  crickets: (c) => {
    const x = c.layer();
    for (const [f, every, v, off] of [[4050, 14 / 17, 0.5, 0], [4380, 14 / 13, 0.32, 0.31], [3760, 14 / 11, 0.24, 0.7]]) {
      for (let at = off; at < c.sec + off - 1e-6; at += every) for (let k = 0; k < 3; k++) c.dab(at + k * 0.055, 0.04, (t) => Math.sin(TAU * f * t) * v * Math.sin(Math.PI * t / 0.04) ** 2, x);
    }
    c.add(c.filter(x, 'lp', 4500), 0.6); c.bed(c.hiss(['bp', 420, 0.5]), 0.05, c.swell([1, 2], 0.4));
  },
  /* still water at dusk: frogs answering one another over a haze of insects */
  marsh: (c) => {
    const x = c.layer();
    const croak = (at, f, rate, d, v) => { let ph = 0; c.dab(at, d, (t) => { ph += rate * (1 - 0.15 * t / d) / SR; const p = ph % 1; return (Math.sin(TAU * f * p / rate) + 0.5 * Math.sin(TAU * f * 2.1 * p / rate)) * Math.exp(-p * 5) * v * Math.sin(Math.PI * Math.min(1, t / d)) ** 0.6; }, x); };
    for (const [at, f, v] of [[1.1, 620, 0.5], [1.75, 620, 0.42], [4.6, 430, 0.6], [7.3, 700, 0.3], [7.8, 700, 0.3], [8.3, 700, 0.24], [11.9, 430, 0.55], [12.8, 620, 0.36], [16.2, 700, 0.3], [16.7, 700, 0.26], [19.3, 430, 0.5]]) croak(at, f, f < 500 ? 27 : 44, f < 500 ? 0.55 : 0.34, v);
    c.add(c.filter(x, 'lp', 2400), 0.8); c.add(c.room(x, [[0.13, 0.25], [0.27, 0.14]], 1200), 0.6);
    c.bed(c.hiss(['bp', 4300, 6]), 0.035, (i) => 0.6 + 0.4 * Math.sin(TAU * 22 * c.sec * i / c.n)); c.bed(c.hiss(['lp', 300]), 0.12, c.swell([1, 2], 0.5));
  },
  /* slow thick bubbles, in a pan or a pit */
  bubbles: (c) => {
    const blub = (at, f, v) => { let ph = 0; const d = 14 / f; c.dab(at, d * 5, (t) => { ph += f * (1 + 1.6 * (t / (d * 5)) ** 1.5) / SR; return Math.sin(TAU * ph) * v * fade(t, 0.006, d); }); };
    for (let k = 0; k < 8 * c.sec; k++) blub(c.between(0, c.sec), c.between(190, 520), 0.1 + 0.5 * c.between(0, 1) ** 2);
    for (let k = 0; k < 5; k++) { const at = c.between(0, c.sec); for (let j = 0; j < 4; j++) blub(at + j * 0.09, 150 + 45 * j, 0.55); }
    c.bed(c.hiss(['bp', 2200, 0.6]), 0.035, c.swell([2, 3], 0.4)); c.bed(c.hiss(['lp', 200]), 0.14);
  },
  /* somebody working stone, two tunnels away */
  picks: (c) => {
    const x = c.layer();
    const tap = (at, v, p) => { for (const [f, g, d] of [[1720, 0.5, 0.03], [2590, 0.3, 0.02], [3870, 0.18, 0.012], [640, 0.5, 0.018]]) c.dab(at, d * 6, (t) => Math.sin(TAU * f * p * t) * g * v * fade(t, 0.0008, d), x); c.dab(at, 0.03, (t) => c.rnd() * 0.3 * v * fade(t, 0.0005, 0.006), x); };
    for (const [at, n, p] of [[1.4, 4, 1], [8.2, 3, 0.93], [13.1, 5, 1.04], [19.6, 3, 0.97]]) for (let k = 0; k < n; k++) tap(at + k * (0.82 + 0.05 * c.rnd()), 0.8 + 0.2 * c.rnd(), p * (1 + 0.012 * c.rnd()));
    for (let k = 0; k < 14; k++) { const v = c.between(0.05, 0.2); c.dab(17.6 + c.between(0, 0.9), 0.03, (t) => c.rnd() * v * fade(t, 0.001, 0.007), x); }
    const far = c.filter(c.filter(x, 'lp', 2600), 'hp', 250);
    c.add(far, 0.5); c.add(c.room(far, CAVE, 1500), 1);
  },
  /* old wood taking a load: a beam, a gate, a gallows arm */
  timber: (c) => {
    const x = c.layer();
    const creak = (at, d, r0, r1, v) => { let ph = 0, was = 0; const src = c.layer(); c.dab(at, d, (t) => { const k = t / d; ph += (r0 + (r1 - r0) * Math.sin(Math.PI * k * 0.8)) * (1 + 0.12 * c.rnd()) / SR; const hit = Math.floor(ph) !== was; was = Math.floor(ph); return (hit ? 6 : 0) * v * Math.sin(Math.PI * k) ** 0.7 * (0.6 + 0.4 * c.rnd()); }, src);
      for (const [f, q, g] of [[310, 9, 1], [540, 12, 0.9], [905, 14, 0.6], [1480, 10, 0.3]]) { const y = c.filter(src, 'bp', f * (0.94 + 0.05 * (at % 2)), q); for (let i = 0; i < c.n; i++) x[i] += y[i] * g; } };
    creak(1.5, 1.3, 26, 58, 1); creak(3.4, 0.8, 40, 24, 0.6); creak(9.8, 1.7, 20, 46, 0.9); creak(15.2, 0.9, 34, 70, 0.7); creak(16.6, 1.2, 52, 24, 0.8); creak(21.9, 1.4, 22, 40, 0.7);
    c.add(x, 1); c.add(c.room(x, [[0.07, 0.3], [0.16, 0.2], [0.28, 0.12]], 1100), 0.8);
  },
  /* a block of ice settling: long groans, a crack, and frost ticking */
  ice: (c) => {
    const x = c.layer();
    const groan = (at, d, f, v) => { let ph = 0; c.dab(at, d, (t) => { const k = t / d; ph += f * (1 - 0.35 * k + 0.02 * Math.sin(TAU * 5 * t)) / SR; const s = Math.sin(TAU * ph); return (s + 0.5 * Math.sin(TAU * ph * 2.02) + 0.3 * Math.sin(TAU * ph * 3.05)) * v * Math.sin(Math.PI * k) ** 1.4; }, x); };
    const crack = (at, v) => { for (const [f, d] of [[1150, 0.02], [2310, 0.03], [3420, 0.02]]) c.dab(at, d * 7, (t) => Math.sin(TAU * f * (1 - 0.5 * t) * t) * v * 0.5 * fade(t, 0.0005, d), x); c.dab(at, 0.05, (t) => c.rnd() * v * fade(t, 0.0004, 0.008), x); };
    groan(2, 2.6, 210, 0.22); crack(4.7, 0.6); crack(4.82, 0.3); groan(9.4, 3.2, 165, 0.24); crack(14.1, 0.45); groan(16.8, 2.1, 255, 0.16); crack(18.5, 0.7); crack(18.58, 0.4); crack(18.71, 0.25);
    for (let k = 0; k < 40; k++) { const f = c.between(3200, 5200), v = c.between(0.02, 0.1); c.dab(c.between(0, c.sec), 0.09, (t) => Math.sin(TAU * f * t) * v * fade(t, 0.001, 0.016), x); }
    c.add(x, 0.7); c.add(c.room(x, CAVE, 2600), 0.9);
  },
};

/* Levelled so a steady bed and a row of single sounds sit at the same loudness to the ear: the mean over the busiest quarter of its tenths of a
   second, never past a 0.8 peak. */
const LEVEL_DB = -20;
function level(x) {
  const w = SR / 10, rows = [];
  for (let i = 0; i + w <= x.length; i += w) { let s = 0; for (let k = 0; k < w; k++) s += x[i + k] ** 2; rows.push(s / w); }
  rows.sort((a, b) => b - a);
  const top = rows.slice(0, Math.max(1, rows.length >> 2)), rms = Math.sqrt(top.reduce((a, b) => a + b, 0) / top.length);
  let m = 0; for (const v of x) m = Math.max(m, Math.abs(v));
  const g = Math.min(10 ** (LEVEL_DB / 20) / rms, 0.8 / m);
  return x.map((v) => v * g);
}

mkdirSync(OUT, { recursive: true });
const only = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--out');
let seed = 101;
for (const [id, row] of Object.entries(LAYERS)) {
  seed += 7919;
  if (only.length && !only.includes(id)) continue;
  const c = circle(row.sec, seed);
  LOOPS[id](c);
  const lap = level(c.out), long = Float32Array.from({ length: lap.length + Math.round(2 * LOOP_LEAD_S * SR) }, (_, i) => lap[i % lap.length]);
  const mp3 = join(OUT, row.file), wp = mp3.replace(/\.mp3$/, '.wav');
  writeFileSync(wp, wav(long, SR));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wp, '-ac', '1', '-ar', String(SR), '-b:a', '32k', '-map_metadata', '-1', '-fflags', '+bitexact', mp3]);
  if (!KEEP_WAV) rmSync(wp);
  console.log(row.file);
}
