// ════════════════════════════════════════════════════════════════════════
// src/shell/sides.js — THE HEROES WINDOW'S THREE SIDES (?ui=iron, on a computer; owner 2027-01-01: "anything we can do to simplify").
//
// The same four heroes stood in three windows, each with its own name and way in. They are one window now: Overview (./windows/characters.js, a
// row a hero), Party (./windows/party.js) and Equipment (./windows/all-heroes/index.js). One strip of tabs under the title goes between them;
// every key, icon and link still opens the side it always did. A phone keeps its own sheets.
//   sideOf(doc, id)          is this window one of the sides here?
//   patchSides(frame, ctx)   the strip as it stands, built once a frame; none while only one side is open to the player
//   pressSide(ctx, el)       a press on it: that side takes the place of this one, so the X closes the window whole
// ════════════════════════════════════════════════════════════════════════
import { attr, prop, cls } from '../render/paint.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { t } from '../render/player-text.js';
import { IK } from '../render/iron-kit.js';
import { pathShows } from '../session/path-sections.js';
import { deskIron } from './inside.js';
import { asks as fits, COMPUTER_QUERY } from '../render/ui-skin.js';

/** All Heroes is a mouse's screen: is there the room for its columns (all-heroes.css)? */
export const heroesFit = (view) => !!view && view.innerWidth >= 1240 && fits(view, COMPUTER_QUERY);

const SIDES = Object.freeze({ characters: 'heroes.side_overview', 'hunt-party': 'heroes.side_party', 'all-heroes': 'heroes.side_gear' });

export const sideOf = (doc, id) => Object.hasOwn(SIDES, id) && deskIron(doc);

/** The sides open to this player: Party once the path shows it, Equipment with the Inventory, for two heroes or more on a screen it fits. */
function openSides(ctx) {
  const shown = pathShows(ctx.peers(), ctx.account);
  return { characters: true, 'hunt-party': shown('hunt-party'), 'all-heroes': shown('inventory') && ctx.peers().length > 1 && heroesFit(ctx.doc.defaultView) };
}

export function patchSides(frame, ctx) {
  const id = frame.getAttribute('data-hs-win');
  let strip = frame.querySelector(':scope > .hs-sides');
  if (!sideOf(ctx.doc, id)) { if (strip) strip.remove(); return; }
  if (!strip) {
    frame.querySelector(':scope > .hs-win-head').insertAdjacentHTML('afterend', '<div class="hs-sides ik-tabs" role="tablist" aria-label="' + esc(t('heroes.sides')) + '">'
      + Object.keys(SIDES).map((k) => IK.tab(t(SIDES[k]), { attrs: { 'data-hs-side': k } })).join('') + '</div>');
    strip = frame.querySelector(':scope > .hs-sides');
  }
  const open = openSides(ctx), n = Object.keys(SIDES).filter((k) => k === id || open[k]).length;
  prop(strip, 'hidden', n < 2);
  for (const b of strip.children) {
    const k = b.getAttribute('data-hs-side');
    prop(b, 'hidden', k !== id && !open[k]);
    cls(b, 'is-on', k === id);
    attr(b, 'aria-selected', String(k === id));
  }
}

export function pressSide(ctx, el) {
  const to = el.getAttribute('data-hs-side'), from = el.closest('.hs-win').getAttribute('data-hs-win');
  if (to !== from) { ctx.wm.close(from); ctx.wm.toggle(to); }
  return true;
}
