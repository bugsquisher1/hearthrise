// ════════════════════════════════════════════════════════════════════════
// src/shell/weak-food.js — THE ONE WEAK-FOOD RULE: A BAR'S STORE FOOD UNDER THE FLOOR.
//
// PURE. Every place that warns about store food reads this one rule (audit 2026-11-18 A25: a Level 85 hero died at Krell's Hold
// on the bar the game built; the Barrows' page warned, the Hold's page did not, and the hall below it said "Bar food: Salted Shrimp.
// Change that slot" without saying which slot):
//   a ground's page     Before you go (hunt-go.js beforeLines), the store food of the hero's Level (core/store-food.js: a quarter of its health a bite)
//   a keyed hall        its door (windows/boss-hall-pane.js), the stronger of its measured floor (boss-halls.js `storeFloor`) and the Level's (hallFood), each own hero
//   a bar slot          its hover while the hero hunts there (slot-waits.js), the slot's own food
// THE RULE: the strongest store food the bar buys (a slot that is on and not set to leave instead of buying) heals less than the floor's
// store food. A bar with no store food is never told (it eats its own stock, then nothing: food is optional, Tyler 2026-10-29).
// Every number is the SERVER's: what a store food heals is its store row as the server prices it (hunt_settings.store, `amount`), and
// the HP the sentence names is the server's. With no row for either food the rule says nothing (no client copy, CLAUDE.md §1).
// The answer names the bar's SLOTS that hold that food (1 = the bar's first), the slot a player changes. A floor speaks in the Level band
// it was measured for (groundFloor, hallFloor), and a page names each slot once (notSaid). Display only: nothing here gates a press; the
// hunt always runs.
// ════════════════════════════════════════════════════════════════════════
import { CONSUMABLES } from '../data/consumables.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { storeFoodAt } from '../core/store-food.js';
import { storeName } from './bar-draft.js';
import { whole, listWords } from '../render/format.js';
import { t } from '../render/player-text.js';

/* WHERE A FLOOR SPEAKS (the 139 audit's B2): from its place's first Level up, on every ground and hall alike. Under the band no store food is the
   fix, and the page's own range line says what is. A hall with no Level sent reads as in the band; a ground says nothing without one. */
const inBand = (hunt, level) => {
  const band = HUNT_INDEX[hunt] && HUNT_INDEX[hunt].band;
  return !Number.isInteger(level) || !Array.isArray(band) || level >= band[0];
};
/** The store food of `level` on ground `hunt`, or null (no Level sent, or under the band). EVERY GROUND, A PARTY TOO (12-targets 22.8: on the food a
    hero started with a four earned 0.60 to 0.73 of a reference hour past Level 20, on its Level's 0.71 to 1.07; the old floors were where one died). */
export function groundFloor(hunt, level) {
  return hunt && Number.isInteger(level) && inBand(hunt, level) ? storeFoodAt(level) : null;
}
/* ONE FOOD A HERO (the designer, lane/first-hour-rulings 2026-12-03): a hall asks for the stronger of its measured floor (boss-halls.js
   `storeFloor`, the cheapest food every named party won on) and the Level's store food, which every ground page, the bar's hover and an
   untouched bar already ask for. Krell's Lobster sat under every key holder's Level food, so the door said "Lobster or better" while the
   ground's line, on the same page, said "Use Salted Swordfish". */
const healsOf = (id) => (CONSUMABLES[id] && CONSUMABLES[id].amount) || 0;
/** The food a keyed hall asks of a hero at `level` (the card's line): the stronger of its own floor and the Level's; its own with no Level sent. */
export function hallFood(hall, level) {
  if (!hall || !hall.storeFloor) return null;
  const own = hall.storeFloor, theirs = Number.isInteger(level) && storeFoodAt(level);
  return theirs && healsOf(theirs) > healsOf(own) ? theirs : own;
}
/** A keyed hall's floor at `level` (hallFood), or null (none, or under the hall's band). */
export function hallFloor(hall, level) {
  return hall && hall.storeFloor && inBand(hall.hunt, level) ? hallFood(hall, level) : null;
}
/** ONCE PER SLOT (B2: the Hold's page said "Pick Salted Trout" and "Pick Salted Swordfish" for slot 4): `weak` less the slots `said` already
    names, or null when none are left. The ground's line speaks first; a hall below it names only what that line did not. */
export function notSaid(weak, said) {
  if (!weak) return null;
  const slots = said ? weak.slots.filter((n) => !said.slots.includes(n)) : weak.slots;
  return slots.length ? Object.assign({}, weak, { slots }) : null;
}

/* What one store food heals, from the server's own store rows: null when the server sent no heal row for it. */
function healOf(set, id) {
  const r = set && Array.isArray(set.store) ? set.store.find((x) => x && x.id === id && x.kind === 'heal') : null;
  return r && Number.isInteger(r.amount) ? r.amount : null;
}

/* A slot that buys a store food when it fires: on, not set to leave instead of buying, a store food row. */
function storeFoodSlot(sl) {
  if (!sl || sl.empty || sl.enabled === false || sl.why === 'store_off' || !sl.action || sl.action.type !== 'consume') return null;
  const c = CONSUMABLES[sl.action.id];
  return c && c.kind === 'food' && c.source === 'store' ? sl.action.id : null;
}

/**
 * THE RULE. `set` a settings view (hunt-sections.js settingsOf: the server's bar and store rows), `floor` the store food id measured safe
 * (a ground's storeFloorFor, a hall's storeFloor). `only` (a store food id) asks about that one food, a slot's own, instead of the bar's best.
 * @returns {{ food: string, heal: number, want: string, slots: number[] } | null}  `slots` 1-based, the bar's slots holding `food`
 */
export function weakFoodOf(set, floor, only) {
  const want = floor ? healOf(set, floor) : null;
  if (want === null || !set || !Array.isArray(set.slots)) return null;
  let food = null, heal = null;
  if (only) { food = only; heal = healOf(set, only); }
  else {
    for (const sl of set.slots) {
      const id = storeFoodSlot(sl), h = id ? healOf(set, id) : null;
      if (h !== null && (heal === null || h > heal)) { food = id; heal = h; }
    }
  }
  if (food === null || heal === null || heal >= want) return null;
  const slots = [];
  set.slots.forEach((sl, i) => { if (storeFoodSlot(sl) === food) slots.push(i + 1); });
  return { food, heal, want: floor, slots };
}

/**
 * THE SENTENCE, in its table's words: 'prep' a page (names the slot, "Slot 4: Salted Shrimp heals 72 of 1,208 HP. Pick Salted Trout"),
 * 'bar' the slot's own hover (it IS the slot). `hpMax` the server's full HP (0 or null: the sentence without it); `who` another own hero's
 * name, said before the slot ("Bryony's slot 4: ..."). '' for no answer.
 */
export function weakFoodWords(home, weak, hpMax, who) {
  if (!weak) return '';
  const vars = { food: storeName(weak.food), want: storeName(weak.want), heal: whole(weak.heal), hp: hpMax > 0 ? whole(hpMax) : '' };
  const hp = hpMax > 0 ? '_hp' : '';
  if (home === 'bar') return t('bar.food_weak' + hp, vars);
  const n = listWords(weak.slots.map(String), 4);
  const where = who ? t(weak.slots.length > 1 ? 'prep.food_where_peer_many' : 'prep.food_where_peer', { name: who, n })
    : t(weak.slots.length > 1 ? 'prep.food_where_many' : 'prep.food_where', { n });
  return t('prep.food_weak' + hp, Object.assign(vars, { where }));
}
