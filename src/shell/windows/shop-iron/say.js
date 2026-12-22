// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/shop-iron/say.js — WHAT BESS SAYS (?ui=iron): the shopkeeper's one line over the counter.
//
// She speaks only after a purchase or a sale that matters: the whole party outfitted in one press, a price of 5,000 gp or a quarter of the
// purse, a Rare sold. Each set is dealt like a deck, so a line comes back only after the others, and it leaves by itself. Display only.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/stall.js';
import { ITEMS } from '../../../data/items.js';
import { t } from '../../../render/player-text.js';

const SETS = Object.freeze({ party: 4, weapon: 4, gear: 4, seed: 3, rare: 3 });
const BIG_GP = 5000, SHARE = 4, STANDS_MS = 7000;
const LEFT = new Map();   // set -> the line numbers not dealt yet

/* one line of `set`; the party's first line counts four heroes, so it is dealt only to four */
function deal(set, heroes) {
  let left = LEFT.get(set);
  if (!left || !left.length) left = Array.from({ length: SETS[set] }, (_, i) => i + 1);
  const may = left.filter((n) => !(set === 'party' && n === 1 && heroes !== 4)), pool = may.length ? may : [2];
  const n = pool[Math.floor(Math.random() * pool.length)];
  LEFT.set(set, left.filter((x) => x !== n));
  return t('stall.say_' + set + '_' + n);
}

/** Bess says one line of `set`; `view.say` holds it until it leaves and the Shop is drawn again. */
export function speak(view, set, repaint, heroes = 0) {
  const line = deal(set, heroes);
  view.say = line;
  repaint();
  setTimeout(() => { if (view.say === line) { view.say = ''; repaint(); } }, STANDS_MS);
}

/** The set a purchase of `item` for `paid` of `purse` gold is worth, or null for small change. Pure. */
export function worthOf(item, paid, purse) {
  if (paid < BIG_GP && paid * SHARE < purse) return null;
  const it = ITEMS[item] || {};
  return it.seed ? 'seed' : it.type === 'weapon' ? 'weapon' : it.slot ? 'gear' : null;
}
