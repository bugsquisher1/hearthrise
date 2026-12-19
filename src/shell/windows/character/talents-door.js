// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/talents-door.js — THE TALENTS TAB'S DOOR (lane/boot-path-cut, the town's boot path, SITE-10).
//
// The tab's card (./talents.js and the talents' intents) loads the first time the tab is shown, as the Outfit and Faction tabs do
// (index.js, ../../window-door.js paneDoor), so a first town never carries it. Whether the tab is offered is read here: the server sends
// the `talents` section only while the Roads switch is on (1064-roads-sample.sql). Same names and arguments as talents.js's.
// ════════════════════════════════════════════════════════════════════════
import { talentsOf } from '../../../session/talent-sections.js';
import { paneDoor } from '../../window-door.js';
import { t } from '../../../render/player-text.js';

const CARD = paneDoor(new URL('./talents.js', import.meta.url).href + new URL(import.meta.url).search);

export const TALENTS_TAB = t('talents.tab');

/** Is the tab offered: the section is the server's (talentsOf is null only while the server sends none, whatever the worn road). */
export const talentsShown = (cs) => talentsOf(cs, null, 'party') !== null;
/** The points still to spend, said on the tab as on Character's icon (src/shell/launcher.js), or null for none. */
export const talentsLeft = (cs) => { const tl = talentsOf(cs, null, 'party'); return tl && tl.left > 0 ? String(tl.left) : null; };

/** The tab's place: the card is drawn into it the first time the tab is shown. */
export const talentsHtml = () => '<div class="hw-cs-tl-host">' + CARD.html() + '</div>';

const hostOf = (body) => body.querySelector('.hw-cs-tl-host');

/** Patch the tab (talents.js patchTalents), once the card has come. */
export function patchTalents(body, ctx, sc) {
  const card = CARD.show(hostOf(body), (m) => m.talentsHtml(), () => ctx.refresh('character'));
  if (card) card.patchTalents(body, ctx, sc);
}

/** One press on the tab (talents.js actTalents); its buttons are drawn only once the card has come. */
export function actTalents(ctx, sc, action, ev, el, repaint) {
  const pane = el && typeof el.closest === 'function' ? el.closest('.hw-cs-pane') : null;
  const card = CARD.shown(pane && hostOf(pane));
  return card ? card.actTalents(ctx, sc, action, ev, el, repaint) : false;
}
