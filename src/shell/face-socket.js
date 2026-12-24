// ════════════════════════════════════════════════════════════════════════
// src/shell/face-socket.js — A HERO'S FACE IN A SOCKET (?ui=iron: the Heroes screen's rows, the Character screen's party).
// The hero's own outfit sprite in its own colors, cropped to the head, drawn once a look when the art lands (outfit-sprite.js keeps each set
// once a page). `px` is the crop's side in art px; the canvas is that size x2. Display only.
// ════════════════════════════════════════════════════════════════════════
import { attr } from '../render/paint.js';
import { outfitArt, outfitMasks, outfitHead, drawOutfit, dyesOf } from '../render/outfit-sprite.js';
import { lookColors } from '../data/outfits.js';
import { outfitOf } from '../session/character-sections.js';
import { heroSprite } from '../session/hero-look.js';

/** Paint `cs`'s face into `canvas`; the next call asks again after a set that failed to load. */
export function paintFace(doc, canvas, cs, px) {
  const sprite = heroSprite(cs), dyes = dyesOf(lookColors(sprite, (outfitOf(cs) || {}).base || null), doc), sig = sprite + '|' + dyes.join(',');
  if (!doc.baseURI || canvas.getAttribute('data-look') === sig) return;
  attr(canvas, 'data-look', sig);
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  const draw = (art, masks) => {
    const at = canvas.getAttribute('data-look') === sig ? outfitHead(art, sprite, doc) : null;
    if (at) drawOutfit(canvas, art, sprite, { dir: 's', scale: 2, dyes, masks, crop: [Math.round(at.cx - px / 2), at.top - 2, px, px] });
  };
  outfitArt(doc, v, [sprite]).then((art) => {
    draw(art, null);
    if (dyes.some(Boolean)) outfitMasks(doc, v, [sprite]).then((masks) => draw(art, masks)).catch(() => {});   // no masks: the outfit as it is drawn
  }).catch(() => { if (canvas.getAttribute('data-look') === sig) attr(canvas, 'data-look', null); });   // the next paint asks again
}
