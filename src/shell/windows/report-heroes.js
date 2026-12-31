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

export const LINES = Object.freeze([4, 8]), TALL_PX = 900;
export const SHORT_PX = 700;
const OPEN_SHORT_PX = { hunt: 930, town: 930, back: 800 };   // a small laptop with its browser's bars on (1366x641): the heroes stand as one short row, so what each wears and the verdict show without a scroll
/** Do the heroes stand small? `under`: an open Rare's comparison stands under them, in a 'hunt', whose bars take the room of its last Trait (played 2026-12-29:
    cut off at 1440x900), or in 'town', where 1366x768 cut the comparison off at the pieces' names (played 2026-12-30). 'back': a return's own lines, a Seal, the next ground or a climb's floor stand over them, and at 1366x768 they
    pushed each hero's damage and healing under the buttons (played in Portuguese and Polish 2026-12-30). */
export const heroesSmall = (high, under) => high < (OPEN_SHORT_PX[under] || SHORT_PX);
/** How many lines of changes a hero has under the open Rare, the last of them "N more". A tall window has eight; between 900 and 981 px the report has a line for each 19 px
    it gained, for a note over the title takes 26 (played 2026-12-30: the fifth line was cut in half at 1440x900 in town), and small heroes leave six there. */
export const linesAt = (high, small, live) => high < TALL_PX ? LINES[0] : small ? (live ? LINES[1] : 6) : Math.min(LINES[1], LINES[0] + Math.max(0, Math.floor((high - 905) / 19)));
