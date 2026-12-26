// ════════════════════════════════════════════════════════════════════════
// src/render/sound.js — THE ONE SOUND PLAYER FOR THE PAGE (src/data/sounds.js holds the rows).
//
//   mountSoundPlayer(win, level)   makes the page's player once (src/app/boot.js); `level()` answers
//                                  { on, volume } (volume 0..100) from the player's switches, read at every play
//   playSound(id, delayMs?)        plays one row, now or `delayMs` later (a hunt blow lands on its own instant)
//   soundPage()                    the page's player, or null: the background sound (./ambience.js) plays through its AudioContext
//
// THE BROWSER'S RULES: no AudioContext exists until the player touches, clicks or presses a key (autoplay policy;
// iOS Safari needs it made and resumed inside that gesture), so nothing sounds on a page nobody has used. MUTED COSTS
// NOTHING: while the switch is off (as it starts) no AudioContext is made and no file is fetched; the first press after it is
// on, the switch's own click included, does both. The files are decoded once per page. A hidden page plays nothing (a hunt left running in a
// background tab is silent), and a row plays at most once per its gapMs, so a pack of eight hitting at once is
// one sound. At most MAX_VOICES play at once.
//
// Display only: a sound is never a gate, an intent or a number (CLAUDE.md §6). It never throws: no Web Audio,
// a failed fetch or a refused decode is silence.
// ════════════════════════════════════════════════════════════════════════
import { SOUNDS, SOUND_DIR, SOUND_KIND } from '../data/sounds.js';
import { BUILD } from '../build-info.js';
import { siteBytes } from '../utils/site-file.js';

export const MAX_VOICES = 8;
const MAX_DELAY_MS = 3000;
const GESTURES = ['pointerdown', 'keydown', 'touchend', 'click'];

let P = null;   // the page's player
export const soundPage = () => P;

/** The page's player, made once. `level()` -> { on: boolean, volume: 0..100, shares?: { fight, loot, ui: 0..100 }, back?: boolean }. Returns the player (tests drive its parts). */
export function mountSoundPlayer(win, level) {
  if (P && P.win === win) { P.level = level; return P; }   // a sign-in again keeps the page's player; another page (a test) gets its own
  P = { win, level, ctx: null, out: null, buffers: new Map(), turn: new Map(), last: new Map(), voices: 0, played: 0, loading: null, wake: () => {} };
  const Ctx = win && (win.AudioContext || win.webkitAudioContext);
  if (!Ctx) return P;
  const unlock = () => {
    const lv = P.level && P.level();
    if (!lv || lv.on === false || !(lv.volume > 0)) return;
    try {
      if (!P.ctx) { P.ctx = new Ctx(); P.out = P.ctx.createGain(); P.out.connect(P.ctx.destination); }
      if (P.ctx.state === 'suspended') P.ctx.resume().catch(() => {});
      if (!P.loading) P.loading = loadAll(P);
    } catch (e) { /* no audio on this device: silence */ }
    if (P.ctx && P.ctx.state === 'running') for (const g of GESTURES) win.removeEventListener(g, unlock, true);
  };
  P.wake = unlock;   // the speaker's own press (src/shell/sound-watch.js), after it has turned the sound on
  for (const g of GESTURES) win.addEventListener(g, unlock, true);
  return P;
}

/* Every row's files (`file`, then `more`) fetched (the site's own file, at the release's ?v= like every asset URL built at run time) and decoded once;
   a file that fails is left out, and a row with none is silent. buffers: id -> its decoded versions. */
function loadAll(p) {
  const load = async (file) => {
    try {
      const data = await siteBytes(p.win, SOUND_DIR + file + '?v=' + BUILD.cache);
      if (!data) return null;
      return await new Promise((ok, no) => { const q = p.ctx.decodeAudioData(data, ok, no); if (q && q.then) q.then(ok, no); });
    } catch (e) { return null; }   // this version stays silent
  };
  return Promise.all(Object.entries(SOUNDS).map(async ([id, r]) => {
    const bufs = (await Promise.all([r.file, ...r.more].map(load))).filter(Boolean);
    if (bufs.length) p.buffers.set(id, bufs);
  }));
}

/* The sound's own kind's share of the volume, a percent (all of it where the player's level names none). */
const shareOf = (lv, id) => { const v = lv.shares ? lv.shares[SOUND_KIND[id] || 'ui'] : 100; return Number.isFinite(v) ? v : 100; };

/** May this page be heard: it is the window in use, or the player picked sound in the background (`back`, SOUND_BACK). Pure. */
export const pageHeard = (doc, lv) => lv.back === true || (!doc.hidden && (!doc.hasFocus || doc.hasFocus()));

/** Whether `id` may sound at `at` (ms): switched on, audible, the page shown, its gap since the last play passed, a voice free. Pure over `p`. */
export function mayPlay(p, id, at) {
  if (!p || !SOUNDS[id]) return false;
  const lv = typeof p.level === 'function' ? p.level() || {} : {};
  if (lv.on === false || !(lv.volume > 0)) return false;
  if (lv.shares && !(shareOf(lv, id) > 0)) return false;
  const doc = p.win && p.win.document;
  if (doc && !pageHeard(doc, lv)) return false;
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
  const bufs = p.buffers.get(id);
  if (!bufs) return false;
  const turn = p.turn.get(id) || 0;
  try {
    const src = p.ctx.createBufferSource();
    const g = p.ctx.createGain();
    const lv = p.level();
    g.gain.value = SOUNDS[id].gain * (lv.volume / 100 * shareOf(lv, id) / 100) ** 2;   // a slider reads even to the ear: loudness ~ the square
    src.buffer = bufs[turn % bufs.length];
    p.turn.set(id, turn + 1);
    src.connect(g); g.connect(p.out);
    p.voices++; p.last.set(id, at); p.played++;
    src.onended = () => { p.voices = Math.max(0, p.voices - 1); };
    src.start(p.ctx.currentTime + wait / 1000);
    return true;
  } catch (e) { return false; }
}
