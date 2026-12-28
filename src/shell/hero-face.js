// ════════════════════════════════════════════════════════════════════════
// src/shell/hero-face.js — A HERO'S OWN COLORS ON A SMALL PORTRAIT.
//
// QA pass 10 F9: the Burning Tower's markers and its end card drew every Melee hero in the knight's own colors, so a party's two fighters were one
// face and neither was the hero in town. A portrait that has the outfit's plain art already under it (tower-stage.js heads.png) lays this canvas
// over it: the same crop of the same idle frame, in the hero's four colors (the server's, as the look's key: hero-look.js heroDye, party-sections.js
// partyPeopleOf), recolored as the World does it. Until the art has come the canvas is clear and the plain head shows.
// The crop starts over the look's own hat, horns or hood (Tyler, 2026-12-27: heads were cut), and a look with no plain head of its own is drawn too.
// Display only.
// ════════════════════════════════════════════════════════════════════════
import { outfitArt, outfitMasks, outfitHead, drawOutfit, dyesOf } from '../render/outfit-sprite.js';
import { lookColors } from '../data/outfits.js';
import { heroSprite } from '../session/hero-look.js';
import { outfitOf } from '../session/character-sections.js';
import { attr } from '../render/paint.js';
import { urlOf } from '../render/true-pixels.js';

/* "head.body.legs.feet" -> { head, body, legs, feet } */
const colorsOf = (key) => { const [head, body, legs, feet] = String(key).split('.').map(Number); return { head, body, legs, feet }; };

/** Draw `sprite`'s head (`crop` [x, y, w, h] of its idle frame, facing the viewer, `y` the lowest it starts) in the colors `dye` ("head.body.legs.feet", or null) into `canvas`, once a look. */
export function paintFace(doc, canvas, sprite, dye, crop) {
  const colors = dye ? lookColors(sprite, colorsOf(dye)) : null, sig = sprite ? sprite + '|' + (dye || '') : '';
  if ((canvas.getAttribute('data-face-of') || '') === sig) return;
  attr(canvas, 'data-face-of', sig || null);
  const g = canvas.getContext('2d');
  if (g) g.clearRect(0, 0, canvas.width, canvas.height);
  attr(canvas, 'data-drawn', null);
  if (!sig || !doc || !doc.baseURI) return;
  /* the release's stamp is this module's own ?v= (one stamp on every module: tools/lib/version-stamp.mjs) */
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  Promise.all([outfitArt(doc, v, [sprite]), outfitMasks(doc, v, [sprite])]).then(([art, masks]) => {
    if (canvas.getAttribute('data-face-of') !== sig) return;
    const at = outfitHead(art, sprite, doc);
    if (drawOutfit(canvas, art, sprite, { dir: 's', scale: 1, dyes: dyesOf(colors, doc), masks, crop: [crop[0], Math.min(crop[1], at ? at.top - 2 : crop[1]), crop[2], crop[3]] })) attr(canvas, 'data-drawn', '');
  }).catch(() => {});   // the plain head stays; the next opening's canvas asks again
}

/** AN OPEN HERO'S HEAD, `px` art px a side at two screen px each (the new interface's Heroes and Shop): its own outfit in its own colors, drawn once a
    look when the art lands (outfit-sprite.js keeps each set once a page). `to` is a canvas, or an <img> where anything stands over the head: a browser
    draws every canvas on the page as a graphics layer of its own and cuts what stands over it into more, and on Tyler's computer the count over a top
    bar portrait came out as tall as such a layer (2026-12-24). A picture is drawn with the page. */
export function paintHead(doc, to, cs, px) {
  const sprite = heroSprite(cs), dyes = dyesOf(lookColors(sprite, (outfitOf(cs) || {}).base || null), doc), sig = sprite + '|' + dyes.join(',');
  if (!doc.baseURI || to.getAttribute('data-look') === sig) return;
  attr(to, 'data-look', sig);
  const picture = to.localName === 'img', canvas = picture ? doc.createElement('canvas') : to;
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  const draw = (art, masks) => {
    const at = to.getAttribute('data-look') === sig ? outfitHead(art, sprite, doc) : null;
    if (at) drawOutfit(canvas, art, sprite, { dir: 's', scale: 2, dyes, masks, crop: [Math.round(at.cx - px / 2), at.top - 2, px, px] });
    if (at && picture) attr(to, 'src', urlOf(canvas) || null);
  };
  outfitArt(doc, v, [sprite]).then((art) => {
    draw(art, null);
    if (dyes.some(Boolean)) outfitMasks(doc, v, [sprite]).then((masks) => draw(art, masks)).catch(() => {});   // no masks: the outfit as it is drawn
  }).catch(() => { if (to.getAttribute('data-look') === sig) attr(to, 'data-look', null); });   // the next paint asks again
}
