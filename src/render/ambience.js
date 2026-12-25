// ════════════════════════════════════════════════════════════════════════
// src/render/ambience.js — THE PLACE'S OWN SOUND, UNDER EVERYTHING ELSE (src/data/ambience.js holds the layers and the places).
//
//   mixOf({ scene, huntId, night })   PURE: the layers of the place on screen ({ layer id: loudness }), or null (nowhere yet: silence)
//   ambientGain(level)               PURE: how loud the bed plays, 0 where it is off: the player's volume times Background Sound Volume, squared as
//                                    every sound's is; 0 with Sound or Background Sound off
//   createAmbience(o)                { tick(), stop(), playing } the bed itself. `tick` reads the place and the level again (the watch calls it once a
//                                    second and as the page is shown or hidden): a new place's layers fade in over FADE_S as the last one's fade out
//
// IT NEVER HURRIES THE GAME: nothing is fetched before the player's first press, the sound effects' own files, and a place that has a mix; then only
// that place's two or three loops, one after another. The last place's decoded loops go with it. A hidden page is silent whatever the player's
// picks are (a hunt left in a tab plays its big moments there, never an hour of wind), and a silent bed runs no source at all.
//
// A LOOP HAS NO SEAM: each file is a circle of `sec` seconds and a little more (tools/audio/make-ambience.mjs), so the stretch from LOOP_LEAD_S / 2 on,
// `sec` long, joins itself wherever a browser's decoder put the first sample. Two copies half a loop apart, left and right, make a wide place out
// of one small file. Display only (CLAUDE.md §6). It never throws: a lost file is a quieter place.
// ════════════════════════════════════════════════════════════════════════
import { AMBIENCE_DIR, AMBIENT_GAIN, FADE_S, HALL, HOME, LAYERS, LOOP_LEAD_S, PLACES, TOWER, TOWN, TOWN_NIGHT } from '../data/ambience.js';
import { BUILD } from '../build-info.js';
import { siteBytes } from '../utils/site-file.js';

/** @param {{scene?: string|null, huntId?: string|null, night?: boolean}} at */
export function mixOf(at) {
  const { scene, huntId, night } = at || {};
  if (scene === 'home') return HOME;
  if (scene === 'town') return night ? TOWN_NIGHT : TOWN;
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

/**
 * @param {{ win: any, sound: () => any, level: () => any, place: () => {scene?: string|null, huntId?: string|null, night?: boolean} }} o
 *   sound: the page's player (render/sound.js soundPage), whose AudioContext the first press made
 */
export function createAmbience({ win, sound, level, place }) {
  const loops = new Map();   // layer id -> its decoded loop (a promise), this place's only
  let bed = null, mix = null;   // bed: { gain, sources } of the place now playing

  const loopOf = (ctx, id) => {
    if (!loops.has(id)) {
      loops.set(id, siteBytes(win, AMBIENCE_DIR + LAYERS[id].file + '?v=' + BUILD.cache)
        .then((data) => (data ? new Promise((ok, no) => { const q = ctx.decodeAudioData(data, ok, no); if (q && q.then) q.then(ok, no); }) : null)).catch(() => null));
    }
    return loops.get(id);
  };

  function lay(ctx, b, id, loud, buffer) {
    const { sec, wide } = LAYERS[id], from = LOOP_LEAD_S / 2, spread = wide && ctx.createStereoPanner ? [-wide, wide] : [0];
    spread.forEach((side, k) => {
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buffer; src.loop = true; src.loopStart = from; src.loopEnd = from + sec;
      g.gain.setValueAtTime(0, ctx.currentTime);
      g.gain.linearRampToValueAtTime(loud * Math.SQRT1_2, ctx.currentTime + FADE_S);
      src.connect(g);
      if (side) { const p = ctx.createStereoPanner(); p.pan.value = side; g.connect(p); p.connect(b.gain); } else g.connect(b.gain);
      src.start(0, from + ((Math.random() + k / 2) % 1) * sec);
      b.sources.push(src);
    });
  }

  /* the place now playing gives way, and its sources end with it */
  function leave(ctx) {
    const b = bed;
    bed = null;
    if (!b) return;
    b.gain.gain.setTargetAtTime(0, ctx.currentTime, FADE_S / 4);
    for (const s of b.sources) s.stop(ctx.currentTime + FADE_S);
  }

  async function enter(ctx, p, m, loud) {
    const b = bed = { gain: ctx.createGain(), sources: [], loud };
    b.gain.gain.value = loud;
    b.gain.connect(p.out);
    for (const id of loops.keys()) if (!(id in m)) loops.delete(id);
    if (p.loading) await p.loading;
    for (const [id, v] of Object.entries(m)) {
      if (bed !== b) return;
      const buffer = await loopOf(ctx, id);
      if (bed === b && buffer) lay(ctx, b, id, v, buffer);
    }
  }

  function tick() {
    try {
      const p = sound(), ctx = p && p.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const lv = level() || {}, doc = win.document;
      const heard = !doc.hidden && !(lv.back === false && doc.hasFocus && !doc.hasFocus());
      const loud = heard ? ambientGain(lv) : 0, now = loud > 0 ? mixOf(place()) : null;
      if (now !== mix) { leave(ctx); mix = now; if (now) enter(ctx, p, now, loud); return; }
      if (bed && bed.loud !== loud) { bed.loud = loud; bed.gain.gain.setTargetAtTime(loud, ctx.currentTime, 0.1); }
    } catch (e) { /* no audio on this device: silence */ }
  }

  return {
    tick,
    stop() { const p = sound(); if (p && p.ctx) leave(p.ctx); mix = null; loops.clear(); },
    get playing() { return bed ? bed.sources.length : 0; },
  };
}
