// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/stand.js — THE NEW INTERFACE'S STAND: THE HERO BETWEEN THE WORN SOCKETS (?ui=iron only).
//
// Under the switch (src/render/ui-skin.js) the doll's sockets stand in two columns either side of the hero, drawn from the
// same outfit sprite the World and the Character window draw (src/render/outfit-sprite.js, FIGURE crop, whole device px an
// art px), on the kit's hearthstone, the name over the head saying whose gear this is (four heroes can be open at once). Display only: the canvas
// stays blank until the art lands, never a stand-in; nothing here reads or writes a server number.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../../render/iron-kit.js';
import { outfitArt, outfitMasks, drawOutfit, dyesOf, FIGURE } from '../../../render/outfit-sprite.js';
import { heroSprite } from '../../../session/hero-look.js';
import { lookColors } from '../../../data/outfits.js';
import { outfitOf } from '../../../session/character-sections.js';
import { nameOf } from '../../../session/item-sections.js';
import { attr } from '../../../render/paint.js';
import { paintName } from '../../../render/name-fit.js';

/* the art and masks this page has asked for (one ask per set of sprites; a failure is asked again on the next opening) */
let ART = null, MASKS = null, gen = 0, artKey = null;

function wantArt(doc, sprite) {
  if (!doc || !doc.baseURI || artKey === sprite) return;
  artKey = sprite;
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  outfitArt(doc, v, [sprite]).then((a) => { if (artKey === sprite) { ART = a; gen++; } }).catch(() => { if (artKey === sprite) artKey = null; });
  outfitMasks(doc, v, [sprite]).then((m) => { if (artKey === sprite) { MASKS = m; gen++; } }).catch(() => {});
}

/** The stand's markup, laid under the doll's sockets (styles/iron-inventory.css): the hero's name over the hero, the hero on the kit's hearthstone. */
export function standHtml() {
  return '<div class="hw-stand" aria-hidden="true"><b class="hw-stand-name"></b><canvas class="hw-stand-fig" width="' + FIGURE[2] + '" height="' + FIGURE[3] + '"></canvas>' + IK.pedestal() + '</div>';
}

/** Patch the name and draw the hero (once per sprite, dyes and art landed: the canvas keeps its signature). */
export function patchStand(root, cs, doc) {
  const stand = root.querySelector('.hw-stand');
  if (!stand || !cs) return;
  paintName(stand.querySelector('.hw-stand-name'), nameOf(cs) || '', 10);
  const sprite = heroSprite(cs);
  wantArt(doc, sprite);
  const canvas = stand.querySelector('.hw-stand-fig');
  if (!ART || !canvas) return;
  const dyes = dyesOf(lookColors(sprite, (outfitOf(cs) || {}).base || null), doc);
  const sig = sprite + '|' + dyes.join(',') + '|' + gen;
  if (canvas.getAttribute('data-sig') === sig) return;
  if (drawOutfit(canvas, ART, sprite, { dir: 's', scale: 1, dyes, masks: MASKS, crop: FIGURE })) attr(canvas, 'data-sig', sig);
}
