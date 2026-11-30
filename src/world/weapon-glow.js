// ════════════════════════════════════════════════════════════════════════
// src/world/weapon-glow.js — A HERO'S WEAPON GLOW, DRAWN OVER ITS FRAME (GL-1; the rule and the rings: src/data/world/weapon-glow-art.js).
//
// ring(id, image, sx, sy, w, h, glow) → a canvas the frame's size holding only the glow's pixels (the ring, and on the pulse's
// second phase the dimmer outer ring), or null when the outfit has no weapon row. Each frame's weapon is found once from the
// atlas's own pixels and kept (a hero's clips are ~60 frames: two tiers by two phases stay a few hundred KB). The colours are
// palette entries; the canvas is drawn at the frame's own art px, so the stage's integer scale is its only scaling.
// ════════════════════════════════════════════════════════════════════════
import { PALETTE_RGB } from '../data/world/palette.js';
import { WEAPON_SILHOUETTE, weaponPixels, glowRings } from '../data/world/weapon-glow-art.js';

/** @param {{doc: Document}} o */
export function createWeaponGlow(o) {
  const { doc } = o;
  const rings = new Map();   // id|sx|sy -> Uint8Array rings, or null
  const art = new Map();     // id|sx|sy|tier|phase -> canvas
  function ringsOf(id, image, sx, sy, w, h) {
    const k = id + '|' + sx + '|' + sy;
    if (rings.has(k)) return rings.get(k);
    const row = WEAPON_SILHOUETTE[id];
    let r = null;
    if (row && image) {
      const c = doc.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingEnabled = false;
      g.drawImage(image, sx, sy, w, h, 0, 0, w, h);
      const px = g.getImageData(0, 0, w, h).data;
      r = glowRings(px, w, h, weaponPixels(px, w, h, row));
    }
    rings.set(k, r);
    return r;
  }
  return {
    /** The glow's pixels over one frame, or null. glow: { tier: 'ember'|'steel', phase: 0|1 }. */
    ring(id, image, sx, sy, w, h, glow) {
      const ramp = glow && PALETTE_RGB.weaponGlow[glow.tier];
      if (!ramp) return null;
      const k = id + '|' + sx + '|' + sy + '|' + glow.tier + '|' + glow.phase;
      if (art.has(k)) return art.get(k);
      const r = ringsOf(id, image, sx, sy, w, h);
      let c = null;
      if (r) {
        c = doc.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d');
        const img = g.createImageData(w, h);
        for (let p = 0; p < r.length; p++) {
          if (!r[p] || (r[p] === 2 && glow.phase !== 1)) continue;
          const v = ramp[r[p] - 1];
          img.data[4 * p] = v >> 16; img.data[4 * p + 1] = (v >> 8) & 255; img.data[4 * p + 2] = v & 255; img.data[4 * p + 3] = 255;
        }
        g.putImageData(img, 0, 0);
      }
      art.set(k, c);
      return c;
    },
  };
}
