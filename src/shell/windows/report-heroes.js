// src/shell/windows/report-heroes.js — THE HEROES DRAWN ON THE HUNT REPORT (./report-stage.js): the looks it asks for, and a hero or a role to come on its canvas.
import { attr } from '../../render/paint.js';
import { outfitArt, outfitMasks, drawOutfit, dyesOf, FIGURE } from '../../render/outfit-sprite.js';
import { lookColors } from '../../data/outfits.js';
import { heroSprite } from '../../session/hero-look.js';
import { outfitOf } from '../../session/character-sections.js';
import { spriteOf as roleSprite } from './recruit.js';

/* the hero art this page has asked for, one ask a set of sprites */
let ART = null, MASKS = null, artKey = '', gen = 0;
export function wantArt(doc, sprites) {
  const key = [...new Set(sprites)].sort().join('|');
  if (!doc.baseURI || artKey === key) return;
  artKey = key;
  const v = new URL(import.meta.url).searchParams.get('v') || '', list = key.split('|');
  outfitArt(doc, v, list).then((a) => { if (artKey === key) { ART = a; gen++; } }).catch(() => { if (artKey === key) artKey = ''; });
  outfitMasks(doc, v, list).then((m) => { if (artKey === key) { MASKS = m; gen++; } }).catch(() => {});
}
export function drawHero(canvas, cs, doc) {
  const sprite = heroSprite(cs), dyes = /** @type {string[]} */ (dyesOf(lookColors(sprite, (outfitOf(cs) || {}).base || null), doc)), sig = sprite + '|' + dyes.join(',') + '|' + gen;
  if (ART && canvas.getAttribute('data-sig') !== sig && drawOutfit(canvas, ART, sprite, { dir: 's', scale: 1, dyes, masks: MASKS, crop: FIGURE })) attr(canvas, 'data-sig', sig);
}

/* a role to come, drawn as its starting look (report.css shades it) */
export function drawRole(canvas, set) {
  const sprite = roleSprite(set), sig = sprite + '|' + gen;
  if (ART && canvas.getAttribute('data-sig') !== sig && drawOutfit(canvas, ART, sprite, { dir: 's', scale: 1, crop: FIGURE })) attr(canvas, 'data-sig', sig);
}
