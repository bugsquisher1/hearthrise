// ════════════════════════════════════════════════════════════════════════
// src/world/weapon-glow.js — A HERO'S WEAPON GLOW, DRAWN OVER ITS FRAME (GL-1; the rule and the rings: src/data/world/weapon-glow-art.js).
//
// ring(id, row, image, sx, sy, w, h, glow) → a canvas the frame's size holding only the glow's pixels (the ring, and on the pulse's second
// phase the dimmer outer ring), or null when the outfit has no weapon key, the key has not landed, or no weapon shows in this frame. The weapon
// is read from the outfit's key sheet (`<sprite>_weapon`, set `hunt-weapons`: src/data/world/atlas-sets.js WEAPON_SETS), loaded once on first
// need like the dye masks, never at first open. Each frame's rings are made once and kept (a hero's clips are ~60 frames: two tiers by two
// phases stay a few hundred KB). The colours are palette entries; the canvas is drawn at the frame's own art px, so the stage's integer scale
// is its only scaling.
// ════════════════════════════════════════════════════════════════════════
import { PALETTE_RGB } from '../data/world/palette.js';
import { weaponSetOf } from '../data/world/atlas-sets.js';
import { weaponPixels, glowRings, GLOW_PULSE_MS } from '../data/world/weapon-glow-art.js';

/** One pulse phase, ms (the door reads it once the glow has loaded: ./weapon-glow-door.js). */
export { GLOW_PULSE_MS };
import { loadAtlasSet } from './atlas.js';

/** @param {{doc: Document, version?: string, load?: (o: object, set: string) => Promise<{manifest: object, image: CanvasImageSource}>}} o */
export function createWeaponGlow(o) {
  const { doc } = o;
  const load = o.load || loadAtlasSet;
  const sets = new Map();    // weapon set -> { state: 'loading'|'ready'|'failed', atlas }
  const cells = new Map();   // id -> Map(sx*65536+sy -> [kx, ky]) onto the key sheet, or null
  const rings = new Map();   // id|sx|sy -> Uint8Array rings, or null
  const art = new Map();     // id|sx|sy|tier|phase -> canvas
  function setOf(id) {
    const set = weaponSetOf(id);
    if (!set) return null;
    if (!sets.has(set)) {
      const s = { state: 'loading', atlas: null };
      sets.set(set, s);
      load({ doc, version: o.version }, set).then((a) => { s.atlas = a; s.state = 'ready'; }, () => { s.state = 'failed'; });
    }
    return sets.get(set);
  }
  /* the key sheet's cell of each frame of sprite `id`, walked beside the sprite's own clips (a key sheet is laid out like its sprite) */
  function cellsOf(id, row, atlas) {
    if (cells.has(id)) return cells.get(id);
    const key = atlas.manifest.sprites[id + '_weapon'];
    let m = null;
    if (key && row && row.anims) {
      m = new Map();
      for (const [anim, clip] of Object.entries(row.anims)) for (const [dir, list] of Object.entries(clip.dirs)) {
        const kl = key.anims[anim] && key.anims[anim].dirs[dir];
        list.forEach(([sx, sy], i) => { if (kl && kl[i]) m.set(sx * 65536 + sy, kl[i]); });
      }
    }
    cells.set(id, m);
    return m;
  }
  const read = (img, sx, sy, w, h) => {
    const c = doc.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    g.drawImage(img, sx, sy, w, h, 0, 0, w, h);
    return g.getImageData(0, 0, w, h).data;
  };
  function ringsOf(id, row, image, sx, sy, w, h) {
    const k = id + '|' + sx + '|' + sy;
    if (rings.has(k)) return rings.get(k);
    const s = setOf(id);
    if (!s || s.state === 'loading') return null;          // not cached: asked again once the key has landed or failed
    let r = null;
    const at = s.state === 'ready' && image ? cellsOf(id, row, s.atlas) : null;
    const kc = at && at.get(sx * 65536 + sy);
    if (kc) {
      const weapon = weaponPixels(read(s.atlas.image, kc[0], kc[1], w, h), w, h);
      if (weapon.includes(1)) r = glowRings(read(image, sx, sy, w, h), w, h, weapon);
    }
    rings.set(k, r);
    return r;
  }
  return {
    /** Has this sprite's weapon key settled (landed or failed, or the outfit has none)? A paint's signature reads it: the key landing changes the picture. */
    ready(id) { const s = setOf(id); return !s || s.state !== 'loading'; },
    forget: () => art.clear(),
    /** The glow's pixels over one frame, or null. glow: { tier: 'ember'|'steel', phase: 0|1 }. */
    ring(id, row, image, sx, sy, w, h, glow) {
      const ramp = glow && PALETTE_RGB.weaponGlow[glow.tier];
      if (!ramp) return null;
      const k = id + '|' + sx + '|' + sy + '|' + glow.tier + '|' + glow.phase;
      if (art.has(k)) return art.get(k);
      const r = ringsOf(id, row, image, sx, sy, w, h);
      if (!r) return null;
      const c = doc.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      const img = g.createImageData(w, h);
      for (let p = 0; p < r.length; p++) {
        if (!r[p] || (r[p] === 2 && glow.phase !== 1)) continue;
        const v = ramp[r[p] - 1];
        img.data[4 * p] = v >> 16; img.data[4 * p + 1] = (v >> 8) & 255; img.data[4 * p + 2] = v & 255; img.data[4 * p + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      art.set(k, c);
      return c;
    },
  };
}
