// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/store/scene.js — THE PACKS BY THE GREAT HEARTH: the town's own hearth at night, its fire as big as the pack, and the pack's looks
// standing round it, worn. The Ember Pack holds no look, so the hero on screen stands there in what they wear.
//
// All of it is art the game already has: the World's hearth and fire (../town-iron/firebox.js), the hero sheets (src/render/outfit-sprite.js). One art px is
// two screen px throughout. A figure breathes on the idle clip; under reduced motion everything stands still. Display only.
// ════════════════════════════════════════════════════════════════════════
import { drawOutfit } from '../../../render/outfit-sprite.js';
import { SHOP_TIERS } from '../../../data/paid-shop.js';
import { artNow } from '../wardrobe.js';
import { IMG, el, lit, rn } from '../town-iron/brush.js';
import { flames } from '../town-iron/firebox.js';
import { beat } from '../town-iron/strip.js';

/** The picture's size in art px. */
export const STAGE = Object.freeze([376, 146]);
const [W, H] = STAGE;
/* the hearth's sheet is 352 wide with its firebox round x 176: this much of it is over and left of the picture */
const OX = (W - 352) >> 1, OY = 268;
const FIRE = Object.freeze([OX + 146, 282 - OY]);
/** How full the fire burns for tier `n`. Pure. */
export const fireOf = (n) => 0.15 + 0.85 * (Math.max(1, Math.min(SHOP_TIERS.length, n)) - 1) / (SHOP_TIERS.length - 1);

/** Where `n` figures stand, back row first: [{ x, y, dir }] feet in art px, clear of the fire until they are too many. Pure. */
export function standsOf(n) {
  const rows = n > 13 ? [n - 11, 11] : n > 7 ? [n - Math.ceil(n / 2), Math.ceil(n / 2)] : [0, n], out = [];
  rows.forEach((count, r) => {
    const y = r ? H - 7 : H - 27, left = Math.ceil(count / 2), gap = Math.min(40, Math.floor((W / 2 - (n > 13 ? 18 : 44)) / Math.max(1, left)));
    for (let i = 0; i < count; i++) {
      const west = i < left, at = west ? left - i : i - left + 1;
      out.push({ x: Math.round(W / 2 + (west ? -1 : 1) * ((n > 13 ? 0 : 26) + at * gap)), y, dir: west ? 'se' : 'sw' });
    }
  });
  return out;
}

function night(doc) {
  const c = el('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  if (!x) return c;
  const n = rn(63), r = (X, Y, w, h, col) => { x.fillStyle = col; x.fillRect(X, Y, w, h); };
  r(0, 0, W, H, '#10141b');
  /* flagstones to the picture's foot, under the hearth's own steps */
  for (let y = 84; y < H; y += 9) for (let X = -((y / 9 | 0) % 2) * 11; X < W; X += 22) r(X, y, 21, 8, ['#2a2b2e', '#26272a', '#2e2f31'][(n() * 3) | 0]);
  if (IMG.greath) x.drawImage(IMG.greath, OX, -OY);
  const dusk = x.createLinearGradient(0, 0, W, 0);
  for (const [at, a] of [[0, 0.82], [0.3, 0.34], [0.5, 0.06], [0.7, 0.34], [1, 0.82]]) dusk.addColorStop(at, 'rgba(7,7,11,' + a + ')');
  x.fillStyle = dusk; x.fillRect(0, 0, W, H);
  return c;
}

/** Draw the scene into `canvas` and keep it moving. `now` is the window's scratch: { tier, sprites }, read at every beat, so another pack is the next frame. */
export function playScene(canvas, now) {
  const doc = canvas.ownerDocument, bg = night(doc), x = canvas.getContext('2d'), tmp = doc.createElement('canvas');
  if (!x) return;
  let i = 0, full = fireOf(now.tier);
  now.draw = () => {
    const to = fireOf(now.tier), { art } = artNow();
    full = Math.abs(to - full) < 0.01 ? to : full + (to - full) * 0.35;
    x.imageSmoothingEnabled = false;
    x.drawImage(bg, 0, 0);
    if (IMG.hf_base) flames(x, IMG.hf_base, full, i, FIRE[0], FIRE[1]);
    lit(x, W / 2, FIRE[1] + 40, 60 + 110 * full, 0.12 + 0.24 * full, '255,170,80');
    standsOf(now.sprites.length).forEach((s, k) => {
      const sprite = now.sprites[k];
      if (!art || !drawOutfit(tmp, art, sprite, { dir: s.dir, frame: (i >> 1) + k })) return;
      x.fillStyle = 'rgba(0,0,0,.38)'; x.fillRect(s.x - 8, s.y - 1, 16, 2);
      x.drawImage(tmp, s.x - 32, s.y - 58);
    });
  };
  now.draw();
  beat(canvas, 125, () => { i++; now.draw(); return true; });
}

/** A pack's own small fire on the list: a flame for tier `n`, taller with the pack. */
export function paintFlame(canvas, n) {
  const x = canvas.getContext('2d'), im = IMG.hf_base;
  if (!x || !im) return false;
  const k = fireOf(n), w = 2 * Math.round(6 + 11 * k), h = Math.round(12 + 18 * k);
  x.imageSmoothingEnabled = false;
  x.clearRect(0, 0, canvas.width, canvas.height);
  x.drawImage(im, 12, 0, 40, 62, (canvas.width - w) / 2, canvas.height - h, w, h);
  return true;
}
