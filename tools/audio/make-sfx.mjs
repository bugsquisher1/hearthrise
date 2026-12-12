#!/usr/bin/env node
// Hearthrise sound effects, synthesised from scratch (no samples, no third-party audio).
// Every sound is defined below as code, so the output is ours outright (released CC0, see
// assets/audio/CREDITS.md). Re-run to rebuild: node tools/audio/make-sfx.mjs [--out dir] [--wav]
// Needs ffmpeg on PATH for the .mp3 encode.
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const SR = 44100;
const args = process.argv.slice(2);
const OUT = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'assets/audio/sfx';
const KEEP_WAV = args.includes('--wav');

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
const LEVEL = { click: -20, hit: -16, crit: -14, loot: -16, kill: -16, buy: -16, sell: -16, refuse: -18, work: -14, rare: -12, levelup: -12, boss: -11, death: -12 };
function trim(x) { let e = x.length; while (e > 1 && Math.abs(x[e - 1]) < 1e-4) e--; const y = x.slice(0, e); const f = Math.min(y.length, Math.floor(0.004 * SR)); for (let i = 0; i < f; i++) y[y.length - 1 - i] *= i / f; return y; }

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
  // Level up: short fanfare, square lead over triangle bass.
  levelup: () => { const o = buf(1.4); const lead = [[72, 0, 0.1], [76, 0.1, 0.1], [79, 0.2, 0.1], [84, 0.3, 0.45]]; lead.forEach(([n, at, dur]) => voice(o, { at, dur, f0: note(n), duty: 0.5, vol: 0.18, d: 0.1, s: 0.6, r: 0.2, vib: at > 0.25 ? 0.008 : 0 })); lead.forEach(([n, at, dur]) => voice(o, { at, dur, f0: note(n - 5), duty: 0.25, vol: 0.08, d: 0.1, s: 0.5, r: 0.2 })); voice(o, { dur: 0.3, f0: note(48), wave: 'tri', vol: 0.3, s: 0.8, r: 0.1 }); voice(o, { at: 0.3, dur: 0.45, f0: note(48), wave: 'tri', vol: 0.3, s: 0.8, r: 0.25 }); return echo(lowpass(o, 6000), 0.14, 0.25, 0.25); },
  // A hit landing: low thump plus noise crack.
  hit: () => { const o = buf(0.18); voice(o, { dur: 0.06, f0: 180, f1: 60, wave: 'sine', vol: 0.6, d: 0.06, s: 0, r: 0.04 }); voice(o, { dur: 0.03, f0: 9000, f1: 2000, wave: 'noise', vol: 0.35, d: 0.03, s: 0, r: 0.03 }); return lowpass(o, 3500); },
  // A critical: harder hit with a metallic zing.
  crit: () => { const o = buf(0.35); voice(o, { dur: 0.08, f0: 220, f1: 55, wave: 'sine', vol: 0.6, d: 0.08, s: 0, r: 0.05 }); voice(o, { dur: 0.05, f0: 12000, f1: 3000, wave: 'noise', vol: 0.4, d: 0.05, s: 0, r: 0.03 }); voice(o, { at: 0.02, dur: 0.12, f0: note(91), f1: note(86), duty: 0.125, vol: 0.12, d: 0.12, s: 0, r: 0.12 }); return lowpass(o, 6000); },
  // A creature falls: falling squelch.
  kill: () => { const o = buf(0.45); voice(o, { dur: 0.28, f0: 400, f1: 70, wave: 'square', duty: 0.25, vol: 0.18, d: 0.28, s: 0.1, r: 0.08, crush: 4 }); voice(o, { dur: 0.2, f0: 3000, f1: 600, wave: 'noise', vol: 0.15, d: 0.2, s: 0, r: 0.05 }); return lowpass(o, 3000); },
  // A hero dies: slow falling minor line.
  death: () => { const o = buf(2.0); [[67, 0, 0.3], [63, 0.3, 0.3], [60, 0.6, 0.3], [55, 0.9, 0.7]].forEach(([n, at, dur]) => { voice(o, { at, dur, f0: note(n), f1: at > 0.8 ? note(n - 1) : note(n), wave: 'tri', vol: 0.35, a: 0.02, d: 0.2, s: 0.6, r: 0.3, vib: 0.01, vibHz: 4 }); voice(o, { at, dur, f0: note(n - 12), wave: 'square', duty: 0.5, vol: 0.06, a: 0.02, d: 0.2, s: 0.6, r: 0.3 }); }); return echo(lowpass(o, 2500), 0.2, 0.3, 0.3); },
  // A boss falls: drum roll into a big chord.
  boss: () => { const o = buf(2.2); for (let i = 0; i < 6; i++) voice(o, { at: i * 0.06, dur: 0.04, f0: 4000, wave: 'noise', vol: 0.12 + i * 0.03, d: 0.04, s: 0, r: 0.03 }); voice(o, { at: 0.36, dur: 0.15, f0: 120, f1: 45, wave: 'sine', vol: 0.7, d: 0.15, s: 0, r: 0.1 }); [[67, 0.36], [72, 0.48], [76, 0.6], [79, 0.72]].forEach(([n, at]) => voice(o, { at, dur: 0.9 - (at - 0.36), f0: note(n), duty: 0.5, vol: 0.14, d: 0.3, s: 0.5, r: 0.5, vib: 0.008 })); voice(o, { at: 0.72, dur: 0.6, f0: note(84), duty: 0.25, vol: 0.1, d: 0.3, s: 0.5, r: 0.5, vib: 0.01 }); voice(o, { at: 0.36, dur: 0.9, f0: note(43), wave: 'tri', vol: 0.35, s: 0.8, r: 0.4 }); return echo(lowpass(o, 6000), 0.16, 0.3, 0.3); },
  // Town work finished: an anvil ting (inharmonic partials).
  work: () => { const o = buf(1.0); [[1, 0.3], [2.76, 0.15], [5.4, 0.08], [8.93, 0.04]].forEach(([m, v]) => voice(o, { dur: 0.01, f0: 880 * m, wave: 'sine', vol: v, a: 0.001, d: 0.01, s: 0.8, r: 0.8 })); voice(o, { dur: 0.01, f0: 10000, wave: 'noise', vol: 0.2, d: 0.01, s: 0, r: 0.01 }); return o; },
  // Server said no: low double buzz.
  refuse: () => { const o = buf(0.3); voice(o, { dur: 0.07, f0: 160, duty: 0.5, vol: 0.18, s: 0.8, r: 0.02 }); voice(o, { at: 0.1, dur: 0.1, f0: 120, duty: 0.5, vol: 0.18, s: 0.8, r: 0.04 }); return lowpass(o, 1800); },
};

function wav(x) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2);
  return b;
}

mkdirSync(OUT, { recursive: true });
const tmp = join(tmpdir(), 'hr-sfx'); mkdirSync(tmp, { recursive: true });
const only = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--out');
for (const [name, make] of Object.entries(SOUNDS)) {
  if (only.length && !only.includes(name)) continue;
  const w = wav(trim(level(make(), LEVEL[name] ?? -20)));
  const wp = join(KEEP_WAV ? OUT : tmp, `${name}.wav`);
  writeFileSync(wp, w);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wp, '-ac', '1', '-ar', '44100', '-b:a', '96k', '-map_metadata', '-1', '-fflags', '+bitexact', join(OUT, `${name}.mp3`)]);
  console.log(`${name}.mp3`);
}
if (!KEEP_WAV) rmSync(tmp, { recursive: true, force: true });
