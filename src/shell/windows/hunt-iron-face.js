// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-iron-face.js — A HERO'S FACE IN A RECESSED SOCKET, for the new Hunts window (?ui=iron): the party strip and Preparation.
//
// The head of the hero's own look as the World draws it (its idle frame, in its four colors), 20 art px square at two screen px each. An own
// hero is read from its session; another player's from the party the server sent (its outfit, its role and its colors). Display only.
// ════════════════════════════════════════════════════════════════════════
import { outfitArt, outfitMasks, outfitHead, drawOutfit, dyesOf } from '../../render/outfit-sprite.js';
import { heroSprite, heroDye } from '../../session/hero-look.js';
import { outfitSprite } from '../../data/hunt-outfits.js';
import { lookColors } from '../../data/outfits.js';
import { t } from '../../render/player-text.js';

/** The fit in this window's word: a hero below the ground's Levels is Underleveled, near or far (the tone tells them apart). `fit`: fitWords' answer. */
export const fitSay = (fit) => !fit ? '' : fit.tone === 'above' || fit.tone === 'far' ? t('hunts.fit_under') : fit.words;

const SIDE = 20;
export const faceHtml = () => '<span class="hi-face" aria-hidden="true"><canvas width="' + SIDE + '" height="' + SIDE + '"></canvas></span>';

/** Draw the hero `cs` (an own session), or the party member `m` ({ outfit, role, weapon, dye }), into the socket `box`, once a look. */
export function patchFace(box, ctx, cs, m) {
  const canvas = box.querySelector('canvas'), sprite = cs ? heroSprite(cs) : m ? outfitSprite(m.outfit, m.role, m.weapon) : null, dye = cs ? heroDye(cs) : m ? m.dye : null;
  const sig = sprite ? sprite + '|' + (dye || '') : '';
  if ((canvas.getAttribute('data-face-of') || '') === sig) return;
  canvas.setAttribute('data-face-of', sig);
  const g = canvas.getContext('2d');
  if (g) g.clearRect(0, 0, canvas.width, canvas.height);
  if (!sprite) return;
  const [head, body, legs, feet] = String(dye || '').split('.').map(Number);
  const colors = dye ? lookColors(sprite, { head, body, legs, feet }) : null, v = new URL(import.meta.url).searchParams.get('v') || '';
  Promise.all([outfitArt(ctx.doc, v, [sprite]), colors ? outfitMasks(ctx.doc, v, [sprite]).catch(() => null) : null]).then(([art, masks]) => {
    const at = outfitHead(art, sprite, ctx.doc);
    if (!at || canvas.getAttribute('data-face-of') !== sig) return;
    drawOutfit(canvas, art, sprite, { dir: 's', scale: 1, dyes: dyesOf(colors, ctx.doc), masks, crop: [Math.max(0, at.cx - SIDE / 2), Math.max(0, at.top - 1), SIDE, SIDE] });
  }).catch(() => { canvas.removeAttribute('data-face-of'); });   // asked again on the next paint
}
