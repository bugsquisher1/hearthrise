/* LOW SUPPLY: which bar supplies a hunting hero has run out of, as the alert centre (src/shell/alerts.js) says them. Pure: reads only the
   character's sections, writes nothing. Split from alerts.js (client-module-size). */
import { CONSUMABLES, ownVersionOf } from '../data/consumables.js';
import { settingsInHunt } from './bar-draft.js';
import { usableOf } from '../session/item-sections.js';

/* Which kind a consume slot's ONE item is ('food' | 'drink'; null = neither). */
const kindOf = (id) => (CONSUMABLES[id] ? CONSUMABLES[id].kind : null);

/* The low-supply items of a hunting character: bar supplies at zero (no shop sells supplies; Tyler 2026-10-20). */
export function lowItems(cs, hero) {
  /* What the hero can spend: its hunt bag, and Storage behind each supply it set out with (the hunt ends only when both are out: 1176). */
  const bag = usableOf(cs);
  if (!bag) return [];
  const s = settingsInHunt(cs);
  /* The store pays per use unless the hero opted into "own stock, end the hunt": running out is no event. */
  const storePays = !s || s.supplySource === 'store' || s.onEmpty !== 'end';
  /* A drink restores mana: a hero the server gives no mana pool never needs one. */
  const uses = (id) => kindOf(id) !== 'drink' || hero.manaMax > 0;
  const have = new Map(bag.map((r) => [r.id, r.qty]));
  const stock = (id) => have.get(ownVersionOf(id, s.slots)) || 0;
  const out = new Map();
  if (s && !storePays) for (const sl of s.slots) {
    if (!sl.empty && sl.action.type === 'consume' && uses(sl.item) && !(stock(sl.item) > 0) && !out.has(sl.item)) out.set(sl.item, { item: sl.item });
  }
  return Array.from(out.values());
}
