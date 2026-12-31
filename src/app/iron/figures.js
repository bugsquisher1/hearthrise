// ════════════════════════════════════════════════════════════════════════
// src/app/iron/figures.js — THE HEROES OF THE FIRST SCREENS (?ui=iron): the World's own sprites and its own recolour, every clip and facing,
// each frame lit as it stands and kept once drawn.
//
//   loadFigures(doc, version, sprites)   the hero sets those looks take, then their color masks: { frame, clip, top, onMasks }. A figure shows
//                                        as its art is until its mask has landed
//   edged(doc, frame, ink)               a frame as one flat color, for the edge round a picked hero
// Display only: nothing here says what a hero owns.
// ════════════════════════════════════════════════════════════════════════
import { outfitArt, outfitMasks } from '../../render/outfit-sprite.js';
import { recolourPixels } from '../../world/hero-dye.js';
import { readsTrue } from '../../render/true-pixels.js';

const KEPT = 700;   // frames in memory, 16 KB each
/** The frame a hero sprite is drawn in, and the art px of it that stands on the ground. */
export const FRAME = Object.freeze({ size: 64, x: 32, y: 58 });

const find = (atlas, id) => (atlas ? atlas.sets.find((a) => a.manifest.sprites[id]) || null : null);

export async function loadFigures(doc, version, sprites) {
  const art = await outfitArt(doc, version, sprites);
  let masks = null, heard = null;
  const kept = new Map(), tops = new Map();
  const work = doc.createElement('canvas');
  work.width = work.height = FRAME.size;
  const g = work.getContext('2d', { willReadFrequently: true });

  /* frame n of a clip: where it lies on its sheet. A facing the clip was not drawn in reads its south. */
  const cellOf = (set, id, anim, dir, n) => {
    const row = set && set.manifest.sprites[id], a = row && (row.anims[anim] || row.anims.idle), cells = a && (a.dirs[dir] || a.dirs.s);
    return cells ? cells[n % cells.length] : null;
  };
  /** A clip's frames and pace: { n, fps }. */
  function clip(id, anim) {
    const set = find(art, id), a = set && set.manifest.sprites[id].anims[anim];
    return a ? { n: Object.values(a.dirs)[0].length, fps: a.fps || 5 } : { n: 1, fps: 5 };
  }
  /**
   * One frame, recolored and lit: a 64 px canvas, or null while its art is missing.
   * @param {string} id  a sprite @param {string} anim @param {string} dir @param {number} n
   * @param {(string|null)[]|null} dyes  per color region, '#rrggbb' or null @param {number[]} light  a factor a channel
   */
  function frame(id, anim, dir, n, dyes, light) {
    const key = [id, anim, dir, n, dyes ? dyes.join() : '', light.join()].join('|');
    let c = kept.get(key);
    if (c) return c;
    const set = find(art, id), at = cellOf(set, id, anim, dir, n);
    if (!at) return null;
    const S = FRAME.size;
    g.clearRect(0, 0, S, S);
    g.drawImage(set.image, at[0], at[1], S, S, 0, 0, S, S);
    const px = g.getImageData(0, 0, S, S), p = px.data, reads = readsTrue(doc);
    if (!reads) p.fill(255);   // the light alone; the hero is laid over it below
    const m = dyes && dyes.some(Boolean) ? find(masks, id + '_mask') : null, mAt = m && cellOf(m, id + '_mask', anim, dir, n);
    if (mAt) {
      g.clearRect(0, 0, S, S);
      g.drawImage(m.image, mAt[0], mAt[1], S, S, 0, 0, S, S);
      recolourPixels(p, g.getImageData(0, 0, S, S).data, dyes);
    }
    for (let i = 0; i < p.length; i += 4) { p[i] *= light[0]; p[i + 1] *= light[1]; p[i + 2] *= light[2]; }
    c = doc.createElement('canvas');
    c.width = c.height = S;
    const to = c.getContext('2d');
    to.putImageData(px, 0, 0);
    if (!reads) for (const how of ['multiply', 'destination-in']) { to.globalCompositeOperation = how; to.drawImage(work, 0, 0); }
    if (kept.size > KEPT) kept.clear();
    kept.set(key, c);
    return c;
  }
  /** How many art px over its feet a sprite's head tops out, so a name sits just over it. */
  function top(id) {
    if (!tops.has(id)) {
      const c = frame(id, 'idle', 's', 0, null, [1, 1, 1]);
      if (!c) return 44;
      if (!readsTrue(doc)) { const set = find(art, id); return (set && set.manifest.sprites[id].height) || 44; }
      const p = c.getContext('2d').getImageData(0, 0, FRAME.size, FRAME.size).data;
      let i = 3;
      while (i < p.length && p[i] <= 90) i += 4;
      tops.set(id, FRAME.y - ((i >> 2) >> 6));
    }
    return tops.get(id);
  }
  /* the art draws first; the colors land behind it */
  outfitMasks(doc, version, sprites).then((m) => { masks = m; kept.clear(); if (heard) heard(); }, () => { /* the heroes stay as drawn */ });
  return { frame, clip, top, has: (id) => !!find(art, id), onMasks(fn) { heard = fn; if (masks) fn(); } };
}

const EDGES = new WeakMap();
/** `frame`'s own shape in one ink. */
export function edged(doc, frame, ink) {
  const had = EDGES.get(frame);
  if (had && had.ink === ink) return had.c;
  const c = doc.createElement('canvas');
  c.width = c.height = FRAME.size;
  const g = c.getContext('2d');
  g.drawImage(frame, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = ink;
  g.fillRect(0, 0, FRAME.size, FRAME.size);
  EDGES.set(frame, { ink, c });
  return c;
}
