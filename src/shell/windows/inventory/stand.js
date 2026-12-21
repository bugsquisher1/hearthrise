// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/stand.js — THE NEW INTERFACE'S STAND: THE HERO BETWEEN THE WORN SOCKETS (?ui=iron only).
//
// Under the switch (src/render/ui-skin.js) the doll's sockets stand in two columns either side of the hero, drawn from the
// same outfit sprite the World and the Character window draw (src/render/outfit-sprite.js, FIGURE crop, whole device px an
// art px), on a dais, under a plate naming which hero's gear this is (four heroes can be open at once). The prototype's
// "stand" (docs/design/ui-overhaul/P/screens/p-inventory.js on claude/project-thread-f5rq57). Display only: the canvas
// stays blank until the art lands, never a stand-in; nothing here reads or writes a server number.
// ════════════════════════════════════════════════════════════════════════
import { outfitArt, outfitMasks, drawOutfit, dyesOf, FIGURE } from '../../../render/outfit-sprite.js';
import { heroSprite } from '../../../session/hero-look.js';
import { lookColors } from '../../../data/outfits.js';
import { outfitOf, levelOf } from '../../../session/character-sections.js';
import { nameOf } from '../../../session/item-sections.js';
import { roleIdOf } from '../../../session/party-sections.js';
import { HUNT_ROLES } from '../../../data/hunt-roles.js';
import { text, attr } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';

/* the art and masks this page has asked for (one ask per set of sprites; a failure is asked again on the next opening) */
let ART = null, MASKS = null, gen = 0, artKey = null;

function wantArt(doc, sprite) {
  if (!doc || !doc.baseURI || artKey === sprite) return;
  artKey = sprite;
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  outfitArt(doc, v, [sprite]).then((a) => { if (artKey === sprite) { ART = a; gen++; } }).catch(() => { if (artKey === sprite) artKey = null; });
  outfitMasks(doc, v, [sprite]).then((m) => { if (artKey === sprite) { MASKS = m; gen++; } }).catch(() => {});
}

/** The stand's markup, laid inside the doll's grid (windows.css "IRON · inventory" places it between the socket columns). */
export function standHtml() {
  return '<div class="hw-stand" aria-hidden="true"><p class="hw-stand-plate"><b class="hw-stand-name"></b><small class="hw-stand-role"></small></p>'
    + '<canvas class="hw-stand-fig" width="' + FIGURE[2] + '" height="' + FIGURE[3] + '"></canvas><i class="hw-stand-dais"></i></div>';
}

/** Patch the plate and draw the hero (once per sprite, dyes and art landed: the canvas keeps its signature). */
export function patchStand(root, cs, doc) {
  const stand = root.querySelector('.hw-stand');
  if (!stand || !cs) return;
  const lv = levelOf(cs), role = roleIdOf(cs);
  text(stand.querySelector('.hw-stand-name'), nameOf(cs) || '');
  text(stand.querySelector('.hw-stand-role'), [lv ? t('heroes.strip_level', { level: lv.level }) : '', role && HUNT_ROLES[role] ? HUNT_ROLES[role].label : ''].filter(Boolean).join(' '));
  const sprite = heroSprite(cs);
  wantArt(doc, sprite);
  const canvas = stand.querySelector('.hw-stand-fig');
  if (!ART || !canvas) return;
  const dyes = dyesOf(lookColors(sprite, (outfitOf(cs) || {}).base || null), doc);
  const sig = sprite + '|' + dyes.join(',') + '|' + gen;
  if (canvas.getAttribute('data-sig') === sig) return;
  if (drawOutfit(canvas, ART, sprite, { dir: 's', scale: 1, dyes, masks: MASKS, crop: FIGURE })) attr(canvas, 'data-sig', sig);
}
