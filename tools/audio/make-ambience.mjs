#!/usr/bin/env node
// Hearthrise's background sound: real recordings, cut and joined here (art/audio-src/*.flac, every one public domain; assets/audio/CREDITS.md
// says where each came from). Only the air of a stone room, a bellows and the rush
// of water in a channel are made in code, out of filtered noise. No tone is ever synthesised.
// One loop per LAYERS row of src/data/ambience.js; a place is a mix of them. Re-run to rebuild:
//   node tools/audio/make-ambience.mjs [--out dir] [--src dir] [--wav] [layer...]      (needs ffmpeg; --wav keeps the .wav beside the .mp3)
//
// Every loop is made ON A CIRCLE of `sec` seconds: a recording's last two seconds are faded into the stretch before its start, a filter runs round
// twice and the second lap is kept, a slow swell turns a whole number of times, and a sound that starts near the end carries on at the start. So
// the loop has no seam, and the file is the circle walked LOOP_LEAD_S x 2 past its end.
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { LAYERS, LOOP_LEAD_S, AMBIENCE_DIR } from '../../src/data/ambience.js';
import { wav, noiseOf } from './wav.mjs';
import { withoutBirds } from './birdless.mjs';

const SR = 24000, TAU = 2 * Math.PI;
const args = process.argv.slice(2);
const OUT = args.includes('--out') ? args[args.indexOf('--out') + 1] : AMBIENCE_DIR;
const SRC = args.includes('--src') ? args[args.indexOf('--src') + 1] : 'art/audio-src';
const KEEP_WAV = args.includes('--wav');

const reads = new Map();
const recording = (name) => {
  if (!reads.has(name)) { const b = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', join(SRC, `${name}.flac`), '-f', 'f32le', '-ac', '1', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 }); reads.set(name, new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))); }
  return reads.get(name);
};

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
  /* a recording closed into the circle, loudness 1: lap 2 of it fades in over the end of lap 1. A short one goes round as often as it fits */
  const real = (name, ...stages) => {
    const src = recording(name), join2 = Math.min(2 * SR, src.length >> 2), y = new Float32Array(n), span = src.length - join2, laps = Math.max(1, Math.round(n / span)), lap = Math.floor(n / laps);
    if (lap + join2 > src.length && laps === 1) throw new Error(`${name}: ${(src.length / SR).toFixed(1)} s is too short for a ${sec} s loop`);
    const keep = Math.min(lap + join2, src.length), over = keep - lap;
    for (let l = 0; l < laps; l++) for (let i = 0; i < keep; i++) { const up = i < over ? Math.sin(Math.PI / 2 * i / over) : 1, down = i >= lap ? Math.cos(Math.PI / 2 * (i - lap) / over) : 1; y[(l * lap + i) % n] += src[i] * up * down; }
    let x = y; for (const [k, hz, q] of stages) x = filter(x, k, hz, q);
    x = unit(x); return unit(x.map((v) => 5 * Math.tanh(v / 5)));   // a loud snap held back, or it would keep the whole loop quiet
  };
  /* one short recording at `at`, its peak at `v`, played at `p` times its speed (slow is big and far down), into `into` */
  const put = (name, at, v, p = 1, into = out) => {
    const src = recording(name); let m = 1e-9; for (const w of src) m = Math.max(m, Math.abs(w));
    const len = (src.length - 2) / SR / p; dab(at, len, (t) => { const f = t * p * SR, k = Math.floor(f); return (src[k] + (src[k + 1] - src[k]) * (f - k)) * v / m * Math.min(1, t / 0.003, (len - t) / 0.05); }, into);
  };
  const birdless = (x) => unit(withoutBirds(x, SR));
  return { real, birdless, put, n, sec, out, rnd, between, filter, hiss, swell, bed, dab, room, layer: () => new Float32Array(n), add: (x, g = 1) => { for (let i = 0; i < n; i++) out[i] += x[i] * g; } };
}

/* a big stone room's answer: three plain echoes, then a wash of small ones that thins out */
const CAVE = (() => { const r = noiseOf(4242), out = [[0.11, 0.42], [0.19, 0.3], [0.31, 0.2]]; for (let k = 0; k < 90; k++) { const t = 0.06 + 1.7 * (k / 90) ** 1.2 + 0.012 * r(); out.push([t, 0.2 * Math.exp(-t / 0.5) * (r() < 0 ? -1 : 1)]); } return out; })();
const LOOPS = {
  /* open country: a strong wind in a tree */
  wind: (c) => c.add(c.real('loop-wind', ['hp', 90])),
  /* the march: the wind through a gap, low and slow */
  wind_low: (c) => c.add(c.real('loop-wind-low', ['hp', 60], ['lp', 900])),
  /* underground: the air of a big stone room */
  hollow: (c) => {
    c.bed(c.hiss(['lp', 190, 0.8], ['hp', 50]), 0.85, c.swell([1, 2], 0.55));
    c.bed(c.hiss(['bp', 146, 4]), 0.3, c.swell([2, 3], 0.1));
    c.bed(c.hiss(['bp', 700, 0.6]), 0.06);
  },
  /* leaves and water alone: what sings over them is the `birds` loop, on the places that have it */
  leaves: (c) => c.add(c.birdless(c.real('loop-leaves', ['hp', 200]))),
  brook: (c) => c.add(c.birdless(c.real('loop-brook', ['hp', 120]))),
  /* water down a stone channel under a roof (owner 2026-12-26: no birds in it at all, so no outdoor recording): the rush is noise in half-octave bands,
     each rising and falling by itself as water does, and the gurgle in it is a real pot of water */
  channel: (c) => {
    const x = c.layer();
    for (let hz = 170, k = 0; hz < 4200; hz *= Math.SQRT2, k++) {
      const band = c.hiss(['bp', hz, 1.6], ['bp', hz, 1.6]), stir = c.hiss(['lp', 5 + 2 * k]), slow = c.hiss(['lp', 0.7]), loud = (hz / 170) ** -0.45;
      for (let i = 0; i < c.n; i++) x[i] += band[i] * loud * Math.exp(0.42 * stir[i] + 0.2 * slow[i]);
    }
    c.add(x, 0.5); c.bed(c.real('loop-bubbles', ['lp', 1500]), 0.45); c.add(c.room(c.out.slice(), CAVE, 1800), 0.5);
  },
  /* drops off a ceiling, and the cave's answer */
  drips: (c) => {
    const x = c.layer();
    [[0.8, 1, 0.8, 1], [2.9, 3, 0.5, 1.12], [6.1, 2, 0.9, 0.86], [8.7, 4, 0.45, 1.05], [11.4, 1, 0.7, 0.92], [13.2, 3, 0.35, 1.2], [15.9, 4, 0.95, 0.8], [18.8, 2, 0.55, 1.1]].forEach(([at, k, v, p]) => c.put('drop-' + k, at, v, p, x));
    c.add(x); c.add(c.room(x, CAVE, 2200), 0.9);
  },
  fire: (c) => c.add(c.real('loop-fire', ['hp', 60])),
  /* a big closed fire on a bellows: the draught is made, the fire in it is real */
  furnace: (c) => {
    const pump = (i) => { const t = (i / c.n * 5) % 1; return 0.5 + 0.5 * (t < 0.45 ? Math.sin(Math.PI * t / 0.9) : Math.cos(Math.PI * (t - 0.45) / 1.1) ** 2); };
    c.bed(c.hiss(['lp', 170, 0.8], ['hp', 45]), 0.6, pump);
    c.bed(c.hiss(['bp', 480, 0.7]), 0.18, (i) => pump(i) ** 2);
    c.bed(c.real('loop-blaze', ['lp', 3500]), 0.4, (i) => 0.6 + 0.4 * pump(i));
  },
  /* the birds of a village at dawn, with the traffic of the air under them taken out */
  birds: (c) => c.add(c.real('loop-birds', ['hp', 1100], ['lp', 7000])),
  crickets: (c) => c.add(c.real('loop-crickets', ['hp', 1000], ['lp', 7000])),
  marsh: (c) => c.add(c.real('loop-frogs', ['hp', 150], ['lp', 4500])),
  /* a pan or a pit on the boil */
  bubbles: (c) => { c.bed(c.real('loop-bubbles', ['lp', 2600]), 0.6); c.bed(c.real('loop-boil', ['lp', 1800]), 0.5); },
  /* somebody working stone, two tunnels away */
  picks: (c) => {
    const x = c.layer();
    for (const [at, n, p] of [[1.4, 4, 1], [8.2, 3, 0.93], [13.1, 5, 1.04], [19.6, 3, 0.97]]) for (let k = 0; k < n; k++) { const t = at + k * (0.82 + 0.05 * c.rnd()), v = 0.8 + 0.2 * c.rnd(); c.put('rock-hit', t, v, p * 0.8, x); c.put('pick-hit', t, 0.45 * v, p * 0.8 * (1 + 0.03 * c.rnd()), x); }
    const far = c.filter(c.filter(x, 'lp', 2600), 'hp', 250);
    c.add(far, 0.5); c.add(c.room(far, CAVE, 1500), 1);
  },
  /* old wood taking a load: a beam, a gate, a gallows arm */
  timber: (c) => {
    const x = c.layer();
    c.put('creak-1', 1.5, 0.8, 0.62, x); c.put('creak-2', 3.9, 0.5, 0.7, x); c.put('branch', 6.5, 0.6, 0.9, x); c.put('creak-3', 15.6, 0.7, 0.55, x); c.put('creak-4', 17.4, 0.6, 0.66, x); c.put('creak-2', 22, 0.6, 0.55, x);
    const old = c.filter(x, 'lp', 2400);
    c.add(old); c.add(c.room(old, [[0.07, 0.3], [0.16, 0.2], [0.28, 0.12]], 1100), 0.8);
  },
  /* a block of ice settling: it cracks close by, and the same cracks far down and very slow are its groan */
  ice: (c) => {
    const x = c.layer();
    c.put('ice-crack-3', 1.6, 0.5, 0.14, x); c.put('ice-crack-1', 4.7, 0.7, 0.8, x); c.put('ice-crack-2', 8.8, 0.45, 0.17, x); c.put('ice-crack-3', 14.1, 0.6, 0.75, x); c.put('ice-crack-1', 15.6, 0.45, 0.25, x); c.put('ice-crack-2', 18.5, 0.75, 0.9, x);
    c.add(x, 0.7); c.add(c.room(x, CAVE, 2600), 0.9);
  },
};

/* A file of single sounds is heard quietly and one at a time: 24 kbps is enough for it. */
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
const only = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--out' && args[i - 1] !== '--src');
let seed = 101;
for (const [id, row] of Object.entries(LAYERS)) {
  seed += 7919;
  if (only.length && !only.includes(id)) continue;
  const c = circle(row.sec, seed);
  LOOPS[id](c);
  const lap = level(c.out), long = Float32Array.from({ length: lap.length + Math.round(2 * LOOP_LEAD_S * SR) }, (_, i) => lap[i % lap.length]);
  const mp3 = join(OUT, row.file), wp = mp3.replace(/\.mp3$/, '.wav');
  writeFileSync(wp, wav(long, SR));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wp, '-ac', '1', '-ar', String(SR), '-b:a', `${row.cuts ? 24 : 32}k`, '-map_metadata', '-1', '-fflags', '+bitexact', mp3]);
  if (!KEEP_WAV) rmSync(wp);
  console.log(row.file);
}
