// ════════════════════════════════════════════════════════════════════════
// src/render/sound.js — THE ONE SOUND PLAYER FOR THE PAGE (src/data/sounds.js holds the rows).
//
//   mountSoundPlayer(win, level)   makes the page's player once (src/app/boot.js); `level()` answers
//                                  { on, volume } (volume 0..100) from the player's switches, read at every play
//   playSound(id, delayMs?)        plays one row, now or `delayMs` later (a hunt blow lands on its own instant)
//   soundState()                   { mounted, unlocked, loaded, played } for a live check and the tests
//
// THE BROWSER'S RULES: no AudioContext exists until the player touches, clicks or presses a key (autoplay policy;
// iOS Safari needs it made and resumed inside that gesture), so nothing sounds on a page nobody has used. The
// files are fetched and decoded then, once per page. A hidden page plays nothing (a hunt left running in a
// background tab is silent), and a row plays at most once per its gapMs, so a pack of eight hitting at once is
// one sound. At most MAX_VOICES play at once.
//
// Display only: a sound is never a gate, an intent or a number (CLAUDE.md §6). It never throws: no Web Audio,
// a failed fetch or a refused decode is silence.
// ════════════════════════════════════════════════════════════════════════
import { SOUNDS, SOUND_DIR } from '../data/sounds.js';

export const MAX_VOICES = 8;
const MAX_DELAY_MS = 3000;
const GESTURES = ['pointerdown', 'keydown', 'touchend'];

let P = null;   // the page's player

/** The page's player, made once. `level()` -> { on: boolean, volume: 0..100 }. Returns the player (tests drive its parts). */
export function mountSoundPlayer(win, level) {
  if (P) { P.level = level; return P; }
  P = { win, level, ctx: null, out: null, buffers: new Map(), last: new Map(), voices: 0, played: 0, loading: null };
  const Ctx = win && (win.AudioContext || win.webkitAudioContext);
  if (!Ctx) return P;
  const unlock = () => {
    try {
      if (!P.ctx) { P.ctx = new Ctx(); P.out = P.ctx.createGain(); P.out.connect(P.ctx.destination); }
      if (P.ctx.state === 'suspended') P.ctx.resume().catch(() => {});
      if (!P.loading) P.loading = loadAll(P);
    } catch (e) { /* no audio on this device: silence */ }
    if (P.ctx && P.ctx.state === 'running') for (const g of GESTURES) win.removeEventListener(g, unlock, true);
  };
  for (const g of GESTURES) win.addEventListener(g, unlock, true);
  return P;
}

/* Every row's file fetched and decoded once; a failure leaves that row silent. */
function loadAll(p) {
  const base = new URL(SOUND_DIR, p.win.location && p.win.location.href ? p.win.location.href : 'http://localhost/');
  return Promise.all(Object.entries(SOUNDS).map(async ([id, r]) => {
    try {
      const res = await p.win.fetch(new URL(r.file, base).href);
      if (!res.ok) return;
      const data = await res.arrayBuffer();
      const buf = await new Promise((ok, no) => { const q = p.ctx.decodeAudioData(data, ok, no); if (q && q.then) q.then(ok, no); });
      p.buffers.set(id, buf);
    } catch (e) { /* this row stays silent */ }
  }));
}

/** Whether `id` may sound at `at` (ms): switched on, audible, the page shown, its gap since the last play passed, a voice free. Pure over `p`. */
export function mayPlay(p, id, at) {
  if (!p || !SOUNDS[id]) return false;
  const lv = typeof p.level === 'function' ? p.level() || {} : {};
  if (lv.on === false || !(lv.volume > 0)) return false;
  const doc = p.win && p.win.document;
  if (doc && doc.hidden) return false;
  const was = p.last.get(id);
  if (was !== undefined && at - was < SOUNDS[id].gapMs) return false;
  return p.voices < MAX_VOICES;
}

/** Play row `id` now, or `delayMs` later (capped at MAX_DELAY_MS). Silent until the page has been used. */
export function playSound(id, delayMs) {
  const p = P;
  if (!p || !p.ctx || p.ctx.state !== 'running') return false;
  const wait = Math.max(0, Math.min(MAX_DELAY_MS, Number.isFinite(delayMs) ? delayMs : 0));
  const at = Date.now() + wait;
  if (!mayPlay(p, id, at)) return false;
  const buf = p.buffers.get(id);
  if (!buf) return false;
  try {
    const src = p.ctx.createBufferSource();
    const g = p.ctx.createGain();
    g.gain.value = SOUNDS[id].gain * (p.level().volume / 100) ** 2;   // a slider reads even to the ear: loudness ~ the square
    src.buffer = buf;
    src.connect(g); g.connect(p.out);
    p.voices++; p.last.set(id, at); p.played++;
    src.onended = () => { p.voices = Math.max(0, p.voices - 1); };
    src.start(p.ctx.currentTime + wait / 1000);
    return true;
  } catch (e) { return false; }
}

/** What the player has done, for a live check (?debug) and the tests. */
export function soundState() {
  return { mounted: !!P, unlocked: !!(P && P.ctx && P.ctx.state === 'running'), loaded: P ? P.buffers.size : 0, played: P ? P.played : 0 };
}

/** Tests only: forget the page's player. */
export function resetSoundPlayer() { P = null; }
