// ════════════════════════════════════════════════════════════════════════
// src/render/ambience.js — THE PLACE'S OWN SOUND, UNDER EVERYTHING ELSE (src/data/ambience.js holds the layers and the places).
//
//   mixOf({ scene, huntId, night, district })   PURE: the layers of the place on screen ({ layer id: loudness }), or null (nowhere yet: silence)
//   ambientGain(level)               PURE: how loud the bed plays, 0 where it is off: the player's volume times Background Sound Volume, squared as
//                                    every sound's is; 0 with Sound or Background Sound off
//   createAmbience(o)                { tick(), stop(), playing } the bed itself. `tick` reads the place and the level again (the watch calls it once a
//                                    second and as the page is shown or hidden): a new place's layers fade in over FADE_S as the last one's fade out, and one both have plays on
//
// IT NEVER HURRIES THE GAME: nothing is fetched before the player's first press, the sound effects' own files, and a place that has a mix; then only
// that place's two or three loops, one after another. The last place's decoded loops go with it. A hidden page is silent unless the
// player picked sound in the background, and a silent bed runs no source at all.
//
// A LOOP HAS NO SEAM: each file is a circle of `sec` seconds and a little more (tools/audio/make-ambience.mjs), so the stretch from LOOP_LEAD_S / 2 on,
// `sec` long, joins itself wherever a browser's decoder put the first sample. Two copies half a loop apart, left and right, make a wide place out
// of one small file. A file of single sounds (`cuts`: drips, picks, creaks) is not looped: one is heard at a time, after a rest of its
// own length. Display only (CLAUDE.md §6). It never throws: a lost file is a quieter place.
// ════════════════════════════════════════════════════════════════════════
import { AMBIENCE_DIR, AMBIENT_GAIN, DISTRICTS, FADE_S, HALL, HOME, LAYERS, LOOP_LEAD_S, PLACES, TOWER, TOWN, TOWN_NIGHT } from '../data/ambience.js';
import { pageHeard } from './sound.js';
import { BUILD } from '../build-info.js';
import { siteBytes } from '../utils/site-file.js';

/* the town's air with a district's own on top, the louder of the two where both have it: made once, for a place is known by its mix */
const near = (air) => Object.freeze(Object.fromEntries(Object.entries(DISTRICTS).map(([id, own]) => { const m = { ...air }; for (const k of Object.keys(own)) m[k] = Math.max(m[k] || 0, own[k]); return [id, Object.freeze(m)]; })));
const BY_DAY = near(TOWN), BY_NIGHT = near(TOWN_NIGHT);

/** @param {{scene?: string|null, huntId?: string|null, night?: boolean, district?: string|null}} at */
export function mixOf(at) {
  const { scene, huntId, night, district } = at || {};
  if (scene === 'home') return HOME;
  if (scene === 'town') return (night ? BY_NIGHT : BY_DAY)[district || ''] || (night ? TOWN_NIGHT : TOWN);
  if (scene !== 'hunt' || typeof huntId !== 'string') return null;
  const id = huntId.replace(/_called$/, '');
  if (PLACES[id]) return PLACES[id];
  if (id.startsWith('training_house')) return HOME;
  if (id.startsWith('training_')) return TOWN;
  if (id.startsWith('unmarked_')) return PLACES['catacomb_' + id.slice('unmarked_'.length)] || PLACES.unmarked_catacombs;
  return id.endsWith('_hall') ? HALL : id.includes('tower') ? TOWER : null;
}

export function ambientGain(level) {
  const lv = level || {};
  if (lv.on === false || lv.ambientOn !== true || !(lv.volume > 0) || !(lv.ambient > 0)) return 0;
  return AMBIENT_GAIN * (lv.volume / 100 * lv.ambient / 100) ** 2;
}

/* a single sound's edges, so a cut never clicks: in, and out over its own last echoes */
const CUT_IN_S = 0.02, CUT_OUT_S = 0.35;
/* singles are set out this far ahead: longer than the watch's second between two ticks */
const AHEAD_S = 2.5;

/**
 * @param {{ win: any, sound: () => any, level: () => any, place: () => {scene?: string|null, huntId?: string|null, night?: boolean, district?: string|null} }} o
 *   sound: the page's player (render/sound.js soundPage), whose AudioContext the first press made
 */
export function createAmbience({ win, sound, level, place }) {
  const loops = new Map();   // layer id -> its decoded loop (a promise), this place's only
  let bed = null, mix = null;   // bed: { gain, loud, layers } of what is now playing; layers: id -> { gain, sources, buffer, next, last }

  const loopOf = (ctx, id) => {
    if (!loops.has(id)) {
      loops.set(id, siteBytes(win, AMBIENCE_DIR + LAYERS[id].file + '?v=' + BUILD.cache)
        .then((data) => (data ? new Promise((ok, no) => { const q = ctx.decodeAudioData(data, ok, no); if (q && q.then) q.then(ok, no); }) : null)).catch(() => null));
    }
    return loops.get(id);
  };

  /* a loudness on its way to `v` from wherever it now is */
  const glide = (ctx, param, v) => { const now = param.value; param.cancelScheduledValues(ctx.currentTime); param.setValueAtTime(now, ctx.currentTime); param.setTargetAtTime(v, ctx.currentTime, FADE_S / 4); };

  /* a sound's way to its layer, from one side */
  const from = (ctx, node, side, to) => { if (side && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = side; node.connect(p); p.connect(to); } else node.connect(to); };

  function lay(ctx, b, id, loud, buffer) {
    const { sec, wide, cuts, rest, gain } = LAYERS[id], start = LOOP_LEAD_S / 2, g = ctx.createGain(), l = { gain: g, sources: new Set(), buffer, loud, next: 0, last: -1 };
    b.layers.set(id, l);
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(loud * gain, ctx.currentTime + FADE_S);
    g.connect(b.gain);
    if (cuts) { l.next = ctx.currentTime + Math.random() * rest[1]; return; }
    const sides = wide && ctx.createStereoPanner ? [-wide, wide] : [0];
    sides.forEach((side, k) => {
      const src = ctx.createBufferSource(), half = ctx.createGain();
      src.buffer = buffer; src.loop = true; src.loopStart = start; src.loopEnd = start + sec;
      half.gain.value = Math.SQRT1_2;
      src.connect(half);
      from(ctx, half, side, g);
      src.start(0, start + ((Math.random() + k / 2) % 1) * sec);
      l.sources.add(src);
    });
  }

  /* the single sounds due soon, each from its own side and at its own pitch */
  function scatter(ctx, b) {
    for (const [id, l] of b.layers) {
      const { cuts, rest } = LAYERS[id];
      if (!cuts) continue;
      if (l.next < ctx.currentTime) l.next = ctx.currentTime;   // a page that slept owes nothing
      while (l.next < ctx.currentTime + AHEAD_S) {
        const pick = l.last < 0 ? Math.floor(Math.random() * cuts.length) : (l.last + 1 + Math.floor(Math.random() * (cuts.length - 1))) % cuts.length, [at, len] = cuts[pick], t = l.next;
        const src = ctx.createBufferSource(), g = ctx.createGain(), rate = 0.94 + Math.random() * 0.12, rings = len / rate;
        src.buffer = l.buffer; if (src.playbackRate) src.playbackRate.value = rate;
        const v = 0.6 + Math.random() * 0.4;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + CUT_IN_S);
        g.gain.setValueAtTime(v, t + rings - CUT_OUT_S); g.gain.linearRampToValueAtTime(0, t + rings);
        src.connect(g); from(ctx, g, Math.random() * 1.6 - 0.8, l.gain);
        l.sources.add(src); src.onended = () => l.sources.delete(src);
        src.start(t, at, len);
        l.last = pick; l.next = t + rings + rest[0] + Math.random() * (rest[1] - rest[0]);
      }
    }
  }

  /* a layer gives way, and its sources end with it */
  function drop(ctx, b, id) {
    const l = b.layers.get(id);
    b.layers.delete(id);
    glide(ctx, l.gain.gain, 0);
    for (const s of l.sources) s.stop(ctx.currentTime + FADE_S);
  }
  function leave(ctx) {
    const b = bed;
    bed = null;
    if (b) for (const id of [...b.layers.keys()]) drop(ctx, b, id);
  }

  /* to the place `m`: what both places have plays on, so a walk across town never starts its air again */
  async function enter(ctx, p, m, loud) {
    if (!bed) { bed = { gain: ctx.createGain(), layers: new Map(), loud }; bed.gain.gain.value = loud; bed.gain.connect(p.out); }
    const b = bed;
    for (const [id, l] of [...b.layers]) {
      if (!(id in m)) drop(ctx, b, id);
      else if (l.loud !== m[id]) { l.loud = m[id]; glide(ctx, l.gain.gain, m[id] * LAYERS[id].gain); }
    }
    for (const id of loops.keys()) if (!(id in m)) loops.delete(id);
    if (p.loading) await p.loading;
    for (const [id, v] of Object.entries(m)) {
      if (bed !== b || mix !== m) return;
      if (b.layers.has(id)) continue;
      const buffer = await loopOf(ctx, id);
      if (bed === b && mix === m && buffer && !b.layers.has(id)) lay(ctx, b, id, v, buffer);
    }
    if (bed === b) scatter(ctx, b);
  }

  function tick() {
    try {
      const p = sound(), ctx = p && p.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const lv = level() || {}, doc = win.document;
      const heard = pageHeard(doc, lv);
      const loud = heard ? ambientGain(lv) : 0, now = loud > 0 ? mixOf(place()) : null;
      if (now !== mix) { mix = now; if (now) enter(ctx, p, now, loud); else leave(ctx); }
      if (bed && bed.loud !== loud) { bed.loud = loud; bed.gain.gain.setTargetAtTime(loud, ctx.currentTime, 0.1); }
      if (bed) scatter(ctx, bed);
    } catch (e) { /* no audio on this device: silence */ }
  }

  return {
    tick,
    stop() { const p = sound(); if (p && p.ctx) leave(p.ctx); mix = null; loops.clear(); },
    get playing() { let n = 0; if (bed) for (const l of bed.layers.values()) n += l.sources.size; return n; },
  };
}
