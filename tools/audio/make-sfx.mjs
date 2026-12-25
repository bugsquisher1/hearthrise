#!/usr/bin/env node
// Hearthrise sound effects, synthesised from scratch (no samples, no third-party audio).
// Every sound is defined below as code, so the output is ours outright (released CC0, see
// assets/audio/CREDITS.md). Re-run to rebuild: node tools/audio/make-sfx.mjs [--out dir] [--wav | --wav-only] [name...]
// Needs ffmpeg on PATH for the .mp3 encode (--wav-only writes the .wav files and encodes nothing).
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { wav } from './wav.mjs';

const SR = 44100;
const args = process.argv.slice(2);
const OUT = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'assets/audio/sfx';
const WAV_ONLY = args.includes('--wav-only');
const KEEP_WAV = WAV_ONLY || args.includes('--wav');

// Deterministic noise so a rebuild is byte-stable.
let seed = 0x9e3779b9;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };

const note = (n) => 440 * 2 ** ((n - 69) / 12); // midi -> Hz

function buf(sec) { return new Float32Array(Math.ceil(sec * SR)); }

// One voice: wave, pitch from f0 to f1 (exp slide), envelope a/d/s/r, duty for square.
function voice(out, { at = 0, dur, f0, f1 = f0, wave = 'square', vol = 0.3, a = 0.002, d = 0.05, s = 0.6, r = 0.05, duty = 0.5, vib = 0, vibHz = 6, crush = 0 }) {
  const start = Math.floor(at * SR), len = Math.floor((dur + r) * SR);
  let ph = 0, nz = 0, nzPh = 0;
  for (let i = 0; i < len && start + i < out.length; i++) {
    const t = i / SR, k = Math.min(1, t / dur);
    let f = f0 * (f1 / f0) ** k;
    if (vib) f *= 1 + vib * Math.sin(2 * Math.PI * vibHz * t);
    ph = (ph + f / SR) % 1;
    let v;
    if (wave === 'square') v = ph < duty ? 1 : -1;
    else if (wave === 'tri') v = 4 * Math.abs(ph - 0.5) - 1;
    else if (wave === 'saw') v = 2 * ph - 1;
    else if (wave === 'sine') v = Math.sin(2 * Math.PI * ph);
    else { nzPh += f / SR; if (nzPh >= 1) { nzPh %= 1; nz = rnd(); } v = nz; } // noise, f = clock
    if (crush) v = Math.round(v * crush) / crush;
    let env;
    if (t < a) env = t / a;
    else if (t < a + d) env = 1 - (1 - s) * ((t - a) / d);
    else if (t < dur) env = s;
    else env = s * Math.max(0, 1 - (t - dur) / r);
    out[start + i] += v * env * vol;
  }
}

function lowpass(x, hz) { const c = 1 - Math.exp(-2 * Math.PI * hz / SR); let y = 0; for (let i = 0; i < x.length; i++) { y += c * (x[i] - y); x[i] = y; } return x; }
function echo(x, delay, fb, mix) { const d = Math.floor(delay * SR); const y = Float32Array.from(x); for (let i = d; i < y.length; i++) y[i] += y[i - d] * fb; for (let i = 0; i < x.length; i++) x[i] = x[i] * (1 - mix) + y[i] * mix; return x; }
// Level by loudness, not peak, so square-wave sounds don't jump out: RMS over the loud part
// meets a target (dB below full scale, per sound), never past a 0.89 peak.
function level(x, db) {
  let m = 0; for (const v of x) m = Math.max(m, Math.abs(v));
  let sum = 0, n = 0; for (const v of x) if (Math.abs(v) > m * 0.1) { sum += v * v; n++; }
  const rms = Math.sqrt(sum / Math.max(1, n)); if (!rms) return x;
  const g = Math.min(10 ** (db / 20) / rms, 0.89 / m);
  for (let i = 0; i < x.length; i++) x[i] *= g; return x;
}
// Per-sound loudness: frequent sounds sit low, rare big moments sit high.
const LEVEL = { click: -20, hit: -16, crit: -15, loot: -16, kill: -21, 'kill-2': -21, 'kill-3': -21, buy: -16, sell: -16, refuse: -18, work: -19, rare: -12, find: -12, levelup: -12, boss: -11, death: -12 };
const levelOf = (name) => LEVEL[name] ?? -20;
/* The weapons' blows are levelled TO THE EAR, which hears a hiss far louder than a thud: the energy left past a 500 Hz high-pass, one number for them all
   (a blow taken a step under), so a frost bolt is no louder than a club. */
const isBlow = (name) => /^(hit-|hurt)/.test(name);
function earLevel(x, db) {
  const low = lowpass(Float32Array.from(x), 500); let sum = 0, m = 0;
  for (let i = 0; i < x.length; i++) { sum += (x[i] - low[i]) ** 2; m = Math.max(m, Math.abs(x[i])); }
  const g = Math.min(10 ** (db / 20) / Math.sqrt(sum / (0.1 * SR)), 0.8 / m);
  return x.map((v) => v * g);
}
function trim(x) { let e = x.length; while (e > 1 && Math.abs(x[e - 1]) < 1e-4) e--; const y = x.slice(0, e); const f = Math.min(y.length, Math.floor(0.004 * SR)); for (let i = 0; i < f; i++) y[y.length - 1 - i] *= i / f; return y; }

// A body dropping: a low knock, a short scuff, a smaller second knock. `p` scales its pitch.
function thud(p) {
  const o = buf(0.34);
  voice(o, { dur: 0.11, f0: 230 * p, f1: 88 * p, wave: 'tri', vol: 0.5, a: 0.004, d: 0.11, s: 0, r: 0.05 });
  voice(o, { at: 0.002, dur: 0.06, f0: 4200, f1: 1200, wave: 'noise', vol: 0.5, a: 0.003, d: 0.06, s: 0, r: 0.02 });
  voice(o, { at: 0.09, dur: 0.06, f0: 165 * p, f1: 85 * p, wave: 'tri', vol: 0.2, a: 0.004, d: 0.06, s: 0, r: 0.05 });
  return lowpass(lowpass(o, 1100), 1800);
}

/* A struck thing rings at tones that share no scale: [Hz, loudness, seconds to fade], never long enough to be a note. */
function struck(o, at, tones, p = 1) {
  const s = Math.floor(at * SR);
  for (const [f, v, d] of tones) for (let i = 0, n = Math.floor(d * 7 * SR); i < n && s + i < o.length; i++) { const t = i / SR; o[s + i] += Math.sin(2 * Math.PI * f * p * t) * v * Math.min(1, t / 0.0008) * Math.exp(-t / d); }
}
/* A breath of noise between two pitches (a two-pole band sliding from f0 to f1), swelling to `peak` of its length and away. */
function rush(o, at, len, f0, f1, v, peak = 0.3, q = 1.6) {
  const s = Math.floor(at * SR), n = Math.floor(len * SR); let lo = 0, bp = 0;
  for (let i = 0; i < n && s + i < o.length; i++) {
    const k = i / n, f = 2 * Math.sin(Math.PI * Math.min(f0 * (f1 / f0) ** k, SR / 7) / SR);
    lo += f * bp; bp += f * (rnd() - lo - bp / q);
    o[s + i] += 2.6 * bp * v * (k < peak ? (k / peak) ** 2 : ((1 - k) / (1 - peak)) ** 2);
  }
}
const thump = (o, at, f0, f1, v, d) => voice(o, { at, dur: d, f0, f1, wave: 'tri', vol: v, a: 0.002, d, s: 0, r: 0.03 });
/* THE WEAPONS' BLOWS. Each lands within a hundredth of a second (the number shows on that frame), is over in a third, and comes in three turns of `p`. */
const BLOWS = {
  /* a sword: the edge's hiss, a bite, a short thin ring of steel */
  blade: (p) => { const o = buf(0.3); rush(o, 0, 0.09, 5200 * p, 1700 * p, 0.42, 0.1); thump(o, 0.004, 230 * p, 100, 0.42, 0.05); struck(o, 0.003, [[2870, 0.16, 0.034], [4130, 0.12, 0.026], [6310, 0.07, 0.016]], p); return lowpass(o, 7000); },
  /* an axe: a chop, wood-dull and wide, with a wet split after it */
  axe: (p) => { const o = buf(0.3); thump(o, 0, 260 * p, 80, 0.6, 0.06); rush(o, 0, 0.05, 2600 * p, 900, 1, 0.05, 1); rush(o, 0.03, 0.08, 1500 * p, 600, 0.6, 0.2, 1.2); struck(o, 0, [[930, 0.14, 0.014], [1710, 0.08, 0.012]], p); return lowpass(o, 4200); },
  /* a hammer: weight first, then the knock */
  blunt: (p) => { const o = buf(0.32); thump(o, 0, 170 * p, 48, 0.9, 0.11); rush(o, 0, 0.03, 1600, 500, 0.9, 0.05, 0.8); struck(o, 0, [[330, 0.25, 0.025], [570, 0.14, 0.016]], p); return lowpass(o, 1900); },
  /* bare hands: a short slap of a knock */
  fist: (p) => { const o = buf(0.2); thump(o, 0, 240 * p, 110, 0.55, 0.04); rush(o, 0, 0.035, 2100 * p, 800, 0.8, 0.05, 0.9); return lowpass(o, 2600); },
  /* an arrow, a bolt, a javelin: a quick whip of air into a tight knock, and the shaft's shiver */
  arrow: (p) => { const o = buf(0.3); rush(o, 0, 0.03, 4600 * p, 2800, 0.3, 0.5, 2.5); struck(o, 0.012, [[760, 0.4, 0.013], [1390, 0.22, 0.01], [2450, 0.1, 0.007]], p); thump(o, 0.012, 190 * p, 100, 0.35, 0.035); for (let k = 0; k < 6; k++) struck(o, 0.03 + k * 0.021, [[520 + 20 * k, 0.07 * 0.72 ** k, 0.007]], p); return lowpass(o, 5200); },
  /* magic with no element: a soft burst of air that closes on itself */
  magic: (p) => { const o = buf(0.36); rush(o, 0, 0.2, 900 * p, 2700 * p, 0.8, 0.08, 2.6); thump(o, 0, 300 * p, 130, 0.35, 0.07); rush(o, 0.02, 0.24, 3400 * p, 1500 * p, 0.35, 0.2, 4); return lowpass(o, 4200); },
  fire: (p) => { const o = buf(0.45); rush(o, 0, 0.3, 1700 * p, 320, 1.1, 0.08, 0.8); thump(o, 0, 150 * p, 60, 0.45, 0.1); for (let k = 0; k < 9; k++) { const at = 0.05 + 0.27 * Math.abs(rnd()); struck(o, at, [[1500 + 1200 * Math.abs(rnd()), 0.4 * (1 - at * 2), 0.003]]); } return lowpass(o, 3600); },
  frost: (p) => { const o = buf(0.4); rush(o, 0, 0.05, 6000, 3000, 0.28, 0.05, 1.2); for (let k = 0; k < 8; k++) struck(o, 0.004 + 0.018 * k + 0.008 * Math.abs(rnd()), [[2300 + 2700 * Math.abs(rnd()), 0.34 * 0.82 ** k, 0.013]], p); thump(o, 0, 260 * p, 140, 0.35, 0.04); return lowpass(o, 7500); },
  /* poison: a wet slap and two small bubbles */
  poison: (p) => { const o = buf(0.36); rush(o, 0, 0.07, 1500 * p, 500, 1, 0.08, 1); thump(o, 0, 220 * p, 90, 0.4, 0.06); voice(o, { at: 0.07, dur: 0.05, f0: 260 * p, f1: 620 * p, wave: 'sine', vol: 0.3, a: 0.008, d: 0.05, s: 0, r: 0.01 }); voice(o, { at: 0.15, dur: 0.045, f0: 340 * p, f1: 800 * p, wave: 'sine', vol: 0.2, a: 0.008, d: 0.045, s: 0, r: 0.01 }); return lowpass(o, 3000); },
  /* a blow taken: dull, close, leather over a chest */
  hurt: (p) => { const o = buf(0.26); thump(o, 0, 145 * p, 62, 0.8, 0.08); rush(o, 0, 0.05, 900 * p, 350, 0.9, 0.08, 0.8); return lowpass(lowpass(o, 1300), 2200); },
};
const PITCH = [1, 0.92, 1.08];
const blows = Object.fromEntries(Object.entries(BLOWS).flatMap(([id, make]) => PITCH.map((p, k) => [(id === 'hurt' ? id : 'hit-' + id) + (k ? '-' + (k + 1) : ''), () => make(p)])));

const SOUNDS = {
  // Soft wooden tick for buttons and tabs.
  click: () => { const o = buf(0.06); voice(o, { dur: 0.012, f0: 1400, f1: 900, wave: 'tri', vol: 0.5, d: 0.01, s: 0.2, r: 0.02 }); voice(o, { dur: 0.008, f0: 6000, wave: 'noise', vol: 0.12, d: 0.006, s: 0, r: 0.004 }); return lowpass(o, 5000); },
  // Two bright coin notes.
  buy: () => { const o = buf(0.35); voice(o, { dur: 0.06, f0: note(83), duty: 0.25, vol: 0.25, s: 0.5, r: 0.02 }); voice(o, { at: 0.06, dur: 0.12, f0: note(88), duty: 0.25, vol: 0.25, d: 0.12, s: 0.0, r: 0.12 }); return lowpass(o, 7000); },
  // Coins dropping into a purse.
  sell: () => { const o = buf(0.45); [88, 84, 91, 86].forEach((n, i) => voice(o, { at: i * 0.055, dur: 0.05, f0: note(n), duty: 0.125, vol: 0.18, d: 0.05, s: 0, r: 0.05 })); return echo(lowpass(o, 6500), 0.07, 0.3, 0.3); },
  // Picking an item up: a quick soft pluck up.
  loot: () => { const o = buf(0.25); voice(o, { dur: 0.05, f0: note(72), f1: note(79), wave: 'tri', vol: 0.4, d: 0.05, s: 0.3, r: 0.08 }); voice(o, { at: 0.04, dur: 0.05, f0: note(84), wave: 'square', duty: 0.25, vol: 0.1, d: 0.05, s: 0, r: 0.06 }); return lowpass(o, 5000); },
  // Rare drop: sparkling major-7 run with a shimmer tail.
  rare: () => { const o = buf(1.3); [76, 80, 83, 87, 88, 92, 95].forEach((n, i) => voice(o, { at: i * 0.05, dur: 0.08, f0: note(n), duty: 0.25, vol: 0.16, d: 0.08, s: 0.2, r: 0.25, vib: 0.006, vibHz: 9 })); voice(o, { at: 0.35, dur: 0.5, f0: note(100), wave: 'tri', vol: 0.08, a: 0.05, d: 0.4, s: 0.2, r: 0.3, vib: 0.01, vibHz: 7 }); return echo(lowpass(o, 7000), 0.11, 0.35, 0.4); },
  // A Very Rare or Signature found: a low bell, a slow rise in fifths over it, and the chord held at the top.
  find: () => { const o = buf(2); for (const [n, vol] of [[52, 0.3], [59, 0.16], [64, 0.1]]) voice(o, { dur: 0.9, f0: note(n), wave: 'tri', vol, d: 0.7, s: 0.25, r: 0.5 }); [64, 71, 76, 83].forEach((n, i) => voice(o, { at: 0.12 + i * 0.13, dur: 0.12, f0: note(n), duty: 0.25, vol: 0.12, d: 0.1, s: 0.35, r: 0.2 })); [83, 88, 92].forEach((n) => voice(o, { at: 0.66, dur: 0.6, f0: note(n), wave: 'tri', vol: 0.12, a: 0.02, d: 0.5, s: 0.3, r: 0.5, vib: 0.005, vibHz: 5 })); return echo(lowpass(o, 6000), 0.15, 0.3, 0.35); },
  // Level up: short fanfare, square lead over triangle bass.
  levelup: () => { const o = buf(1.4); const lead = [[72, 0, 0.1], [76, 0.1, 0.1], [79, 0.2, 0.1], [84, 0.3, 0.45]]; lead.forEach(([n, at, dur]) => voice(o, { at, dur, f0: note(n), duty: 0.5, vol: 0.18, d: 0.1, s: 0.6, r: 0.2, vib: at > 0.25 ? 0.008 : 0 })); lead.forEach(([n, at, dur]) => voice(o, { at, dur, f0: note(n - 5), duty: 0.25, vol: 0.08, d: 0.1, s: 0.5, r: 0.2 })); voice(o, { dur: 0.3, f0: note(48), wave: 'tri', vol: 0.3, s: 0.8, r: 0.1 }); voice(o, { at: 0.3, dur: 0.45, f0: note(48), wave: 'tri', vol: 0.3, s: 0.8, r: 0.25 }); return echo(lowpass(o, 6000), 0.14, 0.25, 0.25); },
  // A hit landing: low thump plus noise crack.
  hit: () => { const o = buf(0.18); voice(o, { dur: 0.06, f0: 180, f1: 60, wave: 'sine', vol: 0.6, d: 0.06, s: 0, r: 0.04 }); voice(o, { dur: 0.03, f0: 9000, f1: 2000, wave: 'noise', vol: 0.35, d: 0.03, s: 0, r: 0.03 }); return lowpass(o, 3500); },
  // A heavy blow: a deeper, harder hit. No ring: a chime is for a moment the chat names (owner 2026-12-19).
  crit: () => { const o = buf(0.3); voice(o, { dur: 0.12, f0: 240, f1: 60, wave: 'tri', vol: 0.6, d: 0.12, s: 0, r: 0.06 }); voice(o, { dur: 0.05, f0: 9000, f1: 2000, wave: 'noise', vol: 0.4, d: 0.05, s: 0, r: 0.03 }); return lowpass(o, 2800); },
  // A creature falls: a soft body drop, low and short, under the fight's blows. Three versions, so a pack never repeats itself.
  kill: () => thud(1), 'kill-2': () => thud(0.9), 'kill-3': () => thud(1.1),
  // A hero dies: the knees, the body and the armor come down, over a low drum and a dark tone that sinks (owner 2026-12-25: stronger; 2026-12-19: no tune).
  death: () => {
    const o = buf(2.3), dark = buf(2.3);
    thump(o, 0, 170, 52, 0.55, 0.1); rush(o, 0, 0.06, 1500, 400, 0.6, 0.08, 0.8);
    thump(o, 0.24, 150, 40, 1, 0.2); rush(o, 0.24, 0.12, 1300, 260, 1, 0.05, 0.8);
    for (const [at, v, p] of [[0.25, 1, 1], [0.31, 0.6, 1.13], [0.4, 0.45, 0.9], [0.53, 0.25, 1.07]]) struck(o, at, [[812, 0.2 * v, 0.055], [1377, 0.17 * v, 0.045], [2214, 0.12 * v, 0.03], [3390, 0.06 * v, 0.02]], p);
    for (const [f, v] of [[98, 0.26], [147, 0.24], [196, 0.17], [233, 0.12]]) voice(dark, { at: 0.26, dur: 1, f0: f, f1: f * 0.89, wave: 'tri', vol: v, a: 0.05, d: 0.9, s: 0.4, r: 0.9 });
    lowpass(dark, 1100); lowpass(o, 3800);
    for (let i = 0; i < o.length; i++) o[i] += dark[i];
    return echo(o, 0.13, 0.3, 0.3);
  },
  // A boss falls: drum roll into a big chord.
  boss: () => { const o = buf(2.2); for (let i = 0; i < 6; i++) voice(o, { at: i * 0.06, dur: 0.04, f0: 4000, wave: 'noise', vol: 0.12 + i * 0.03, d: 0.04, s: 0, r: 0.03 }); voice(o, { at: 0.36, dur: 0.15, f0: 120, f1: 45, wave: 'sine', vol: 0.7, d: 0.15, s: 0, r: 0.1 }); [[67, 0.36], [72, 0.48], [76, 0.6], [79, 0.72]].forEach(([n, at]) => voice(o, { at, dur: 0.9 - (at - 0.36), f0: note(n), duty: 0.5, vol: 0.14, d: 0.3, s: 0.5, r: 0.5, vib: 0.008 })); voice(o, { at: 0.72, dur: 0.6, f0: note(84), duty: 0.25, vol: 0.1, d: 0.3, s: 0.5, r: 0.5, vib: 0.01 }); voice(o, { at: 0.36, dur: 0.9, f0: note(43), wave: 'tri', vol: 0.35, s: 0.8, r: 0.4 }); return echo(lowpass(o, 6000), 0.16, 0.3, 0.3); },
  // Town work starts: two dull hammer knocks on wood.
  work: () => { const o = buf(0.5); [[0, 1], [0.17, 0.85]].forEach(([at, v]) => { voice(o, { at, dur: 0.05, f0: 330, f1: 210, wave: 'tri', vol: 0.5 * v, a: 0.002, d: 0.05, s: 0, r: 0.04 }); voice(o, { at, dur: 0.02, f0: 5000, f1: 2000, wave: 'noise', vol: 0.25 * v, d: 0.02, s: 0, r: 0.01 }); }); return lowpass(o, 1800); },
  // Server said no: low double buzz.
  refuse: () => { const o = buf(0.3); voice(o, { dur: 0.07, f0: 160, duty: 0.5, vol: 0.18, s: 0.8, r: 0.02 }); voice(o, { at: 0.1, dur: 0.1, f0: 120, duty: 0.5, vol: 0.18, s: 0.8, r: 0.04 }); return lowpass(o, 1800); },
  ...blows,
};

mkdirSync(OUT, { recursive: true });
const tmp = join(tmpdir(), 'hr-sfx'); mkdirSync(tmp, { recursive: true });
const only = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--out');
for (const [name, make] of Object.entries(SOUNDS)) {
  if (only.length && !only.includes(name)) continue;
  const x = trim(isBlow(name) ? earLevel(make(), name.startsWith('hurt') ? -27 : -23) : level(make(), levelOf(name)));
  const w = wav(WAV_ONLY ? Float32Array.from([...x, ...buf(0.1)]) : x, SR);   // a quiet tail: Windows' encoder drops the last frames
  const wp = join(KEEP_WAV ? OUT : tmp, `${name}.wav`);
  writeFileSync(wp, w);
  if (WAV_ONLY) { console.log(`${name}.wav`); continue; }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wp, '-ac', '1', '-ar', '44100', '-b:a', '96k', '-map_metadata', '-1', '-fflags', '+bitexact', join(OUT, `${name}.mp3`)]);
  console.log(`${name}.mp3`);
}
if (!KEEP_WAV) rmSync(tmp, { recursive: true, force: true });
