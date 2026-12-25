// ════════════════════════════════════════════════════════════════════════
// src/render/music.js — A CALM TUNE NOW AND THEN (src/data/music.js holds the tracks, the places and the rests).
//
//   musicGain(level)     PURE: how loud, 0 where it is off: Sound Volume times Music Volume, squared as every sound's is
//   createMusic(o)       { tick(), stop(), track } `tick` is called once a second by the sound watch: it starts the next track when its rest is over,
//                        and fades the one playing when the hero moves between town, home and a hunt, or the sound is turned off
//
// A track is STREAMED by an <audio> element, never decoded whole (four minutes decoded is 80 MB), and asked for only as it is about to play: a
// muted page, or Music Volume at 0, fetches nothing. A hidden page holds the track where it is and goes on from there, unless the player picked
// sound in the background. The rest between two tracks counts only while the page is heard. Display only (CLAUDE.md §6). It never throws: a lost
// file or a browser that will not start it is a longer rest.
// ════════════════════════════════════════════════════════════════════════
import { FIRST_S, MUSIC_DIR, MUSIC_GAIN, PLAYLISTS, REST_S, TRACKS } from '../data/music.js';
import { BUILD } from '../build-info.js';
import { pageHeard } from './sound.js';

const FADE_S = 3;

export function musicGain(level) {
  const lv = level || {};
  if (lv.on !== true || !(lv.volume > 0) || !(lv.music > 0)) return 0;
  return MUSIC_GAIN * (lv.volume / 100 * lv.music / 100) ** 2;
}

/**
 * @param {{ win: any, sound: () => any, level: () => any, place: () => {scene?: string|null}, random?: () => number }} o
 *   sound: the page's player (render/sound.js soundPage), whose AudioContext a press made
 */
export function createMusic({ win, sound, level, place, random = Math.random }) {
  let now = null;      // { id, el, gain, scene } the track playing or held
  let scene = null, rest = FIRST_S, turn = {};

  const restOf = (s) => { const [a, b] = REST_S[s]; return a + (b - a) * random(); };

  function leave(ctx) {
    const was = now;
    now = null;
    if (!was) return;
    was.gain.gain.setTargetAtTime(0, ctx.currentTime, FADE_S / 4);
    win.setTimeout(() => { was.el.pause(); was.el.removeAttribute('src'); was.el.load(); was.gain.disconnect(); }, FADE_S * 1000);
  }

  function enter(ctx, p, s, loud) {
    const list = PLAYLISTS[s], k = turn[s] || 0, id = list[k % list.length], el = new win.Audio(MUSIC_DIR + TRACKS[id].file + '?v=' + BUILD.cache), gain = ctx.createGain();
    turn[s] = k + 1;
    gain.gain.value = loud * TRACKS[id].gain;
    ctx.createMediaElementSource(el).connect(gain);
    gain.connect(p.out);
    const mine = now = { id, el, gain, scene: s, loud };
    const over = () => { if (now === mine) { now = null; rest = restOf(s); mine.gain.disconnect(); } };
    el.addEventListener('ended', over);
    el.addEventListener('error', over);
    play(mine, over);
  }
  const play = (m, refused) => { const q = m.el.play(); if (q && q.catch) q.catch(() => { if (refused) refused(); }); };

  function tick() {
    try {
      const p = sound(), ctx = p && p.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const lv = level() || {}, loud = musicGain(lv), s = (place() || {}).scene, at = PLAYLISTS[s] ? s : null;
      if (at !== scene) { if (now && at) leave(ctx); if (at) { scene = at; rest = Math.max(FIRST_S, now ? 0 : Math.min(rest, restOf(at))); } }
      if (!(loud > 0)) { leave(ctx); return; }
      const heard = pageHeard(win.document, lv);
      if (now) {
        if (!heard) { if (!now.el.paused) now.el.pause(); return; }
        if (now.el.paused && !now.el.ended) play(now);
        if (now.loud !== loud) { now.loud = loud; now.gain.gain.setTargetAtTime(loud * TRACKS[now.id].gain, ctx.currentTime, 0.1); }
        return;
      }
      if (!heard || !scene) return;
      rest -= 1;
      if (rest <= 0) enter(ctx, p, scene, loud);
    } catch (e) { /* no audio on this device: silence */ }
  }

  return {
    tick,
    stop() { const p = sound(); if (p && p.ctx) leave(p.ctx); scene = null; rest = FIRST_S; },
    get track() { return now ? now.id : null; },
  };
}
