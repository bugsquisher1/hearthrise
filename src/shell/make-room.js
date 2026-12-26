// ════════════════════════════════════════════════════════════════════════
// src/shell/make-room.js — A START REFUSED FOR A FULL BAG SHOWS THE WAY OUT.
//
// The 50-party audit (2026-12-26): "Hunt not started. Osric has no space left in the bag or Storage" stood alone, and the Shop's Sell Spare Gear is one
// hero's, so five parties in fifty stopped hunting. The line carries Sell Spare Gear: All Heroes on its Gear tab, where every hero's spare pieces stand with
// a Sell All each, or on a page too narrow for it the full hero's own Inventory.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/stall.js';
import { attr, text } from '../render/paint.js';
import { t } from '../render/player-text.js';
import { nameOf } from '../session/item-sections.js';
import { askUpgrades } from './gear-use.js';
import { heroesFit } from './widgets/gear-marks.js';

/** The first of the player's own heroes the last answer named for a full bag, or null: a friend's bag is not the player's to empty. `sc.refused` is
 *  intent-words.js runIntent's, and stands only with its own words. Pure. */
export function fullHero(sc, viewed, peers) {
  const last = sc.refused;
  if (!last || !sc.msg || last.said !== sc.msg) return null;
  const seats = last.r.error === 'bag_full' ? [null] : last.r.error === 'not_ready' && Array.isArray(last.r.seats) ? last.r.seats.filter((x) => x && x.error === 'bag_full') : [];
  for (const x of seats) { const cs = x ? peers.find((p) => nameOf(p) === x.name) : viewed; if (cs) return cs; }
  return null;
}

/** A window's answer line, with the press after its words when a full bag was the answer. (The Hunt Report has a Sell Spare Gear of its own, for every hero.) */
export function sayWithRoom(line, sc, ctx) {
  const words = sc.msg, cs = fullHero(sc, ctx.character, ctx.peers());
  if (!cs) { if (line.hasAttribute('data-room')) { line.replaceChildren(); attr(line, 'data-room', null); } text(line, words); return; }
  if (line.getAttribute('data-room') === words) return;
  const go = ctx.doc.createElement('button');
  go.type = 'button';
  go.className = 'hh-tool is-link hw-make-room';
  go.textContent = t('stall.sell_spare_none');
  go.addEventListener('click', () => {
    if (heroesFit(ctx.doc.defaultView)) { askUpgrades(); ctx.show('all-heroes'); }
    else if (cs !== ctx.character && ctx.goTo) ctx.goTo(cs.slot, 'inventory');
    else ctx.show('inventory');
  });
  line.replaceChildren(words, ' ', go);
  attr(line, 'data-room', words);
}
