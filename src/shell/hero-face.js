// ════════════════════════════════════════════════════════════════════════
// src/shell/hero-face.js — A HERO'S OWN COLORS ON A SMALL PORTRAIT.
//
// QA pass 10 F9: the Burning Tower's markers and its end card drew every Melee hero in the knight's own colors, so a party's two fighters were one
// face and neither was the hero in town. A portrait that has the outfit's plain art already under it (tower-stage.js heads.png) lays this canvas
// over it: the same crop of the same idle frame, in the hero's four colors (the server's, as the look's key: hero-look.js heroDye, party-sections.js
// partyPeopleOf), recolored as the World does it. With no colors, or until the art has come, the canvas is clear and the plain head shows.
// Display only.
// ════════════════════════════════════════════════════════════════════════
import { outfitArt, outfitMasks, drawOutfit } from '../render/outfit-sprite.js';
import { dyesOf } from './windows/character/outfit.js';
import { lookColors } from '../data/outfits.js';
import { attr } from '../render/paint.js';

/* "head.body.legs.feet" -> { head, body, legs, feet } */
const colorsOf = (key) => { const [head, body, legs, feet] = String(key).split('.').map(Number); return { head, body, legs, feet }; };

/** Draw `sprite`'s head (`crop` [x, y, w, h] of its idle frame, facing the viewer) in the colors `dye` ("head.body.legs.feet", or null) into `canvas`, once a look. */
export function paintFace(doc, canvas, sprite, dye, crop) {
  const colors = dye ? lookColors(sprite, colorsOf(dye)) : null, sig = colors ? sprite + '|' + dye : '';
  if ((canvas.getAttribute('data-face-of') || '') === sig) return;
  attr(canvas, 'data-face-of', sig || null);
  const g = canvas.getContext('2d');
  if (g) g.clearRect(0, 0, canvas.width, canvas.height);
  if (!sig || !doc || !doc.baseURI) return;
  /* the release's stamp is this module's own ?v= (one stamp on every module: tools/lib/version-stamp.mjs) */
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  Promise.all([outfitArt(doc, v, [sprite]), outfitMasks(doc, v, [sprite])]).then(([art, masks]) => {
    if (canvas.getAttribute('data-face-of') === sig) drawOutfit(canvas, art, sprite, { dir: 's', scale: 1, dyes: dyesOf(colors, doc), masks, crop });
  }).catch(() => {});   // the plain head stays; the next opening's canvas asks again
}
