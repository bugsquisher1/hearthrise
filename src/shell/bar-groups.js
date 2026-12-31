// ════════════════════════════════════════════════════════════════════════
// src/shell/bar-groups.js — HOW THE NEW ACTION BAR (?ui=iron) SHOWS THE SAME TWENTY SLOTS (owner 2026-12-22: version A, "Refined").
//
// The server keeps one list of twenty slots in priority order. The bar draws it in groups, so a player finds an action by what it does:
//   abilities   by the lane they fire in (src/data/abilities.js `lane`): Offense on the left, Support (heals too) on the right; a Healer reads
//               Healing first, Support & Offense second. A group is only where an ability is drawn: one priority order runs through both, because a hero
//               casts one ability at a time from one pool of mana, the first ready slot of the whole bar (src/core/hunt/abilities.js firstUsable)
//   supplies    food, drink and ammunition leave the action slots: one socket a kind, and every rule in the Supplies window
// Within a group the order is the server's. `rank` is an ability's place among the abilities, the priority a player reads.
// THE ULTIMATE ABILITY STANDS FIRST (Tyler, 2026-12-28): the first cell of the first group, whatever its slot, as the hunt tries it first
// (src/core/hunt/conditions.js placeBar). It has no priority to change, so it takes no number and never moves.
//
// PURE: slot views in (hunt-sections.js settingsOf().slots), plain rows out. Nothing here gates, sends or keeps anything.
// ════════════════════════════════════════════════════════════════════════
import { ABILITIES, abilitySkill, isUltimate, rivalsOf } from '../data/abilities.js';
import { CONSUMABLES } from '../data/consumables.js';

/** The cells of one row of a group. */
export const PER_ROW = 5;
/** The supply kinds, in the order the bar and the Supplies window show them. */
export const BAR_SUPPLIES = Object.freeze(['food', 'drink', 'ammo']);

const laneOf = (id) => (ABILITIES[id] ? ABILITIES[id].lane : 'support');

/** What a filled slot is on this bar: 'offense' | 'support' | 'heal' | 'food' | 'drink' | 'ammo'; null for an empty one. */
export function slotKind(sl) {
  if (!sl || sl.empty) return null;
  if (sl.action.type === 'ability') return laneOf(sl.action.id);
  if (sl.action.type === 'attack_with_item') return 'ammo';
  return CONSUMABLES[sl.action.id] && CONSUMABLES[sl.action.id].kind === 'drink' ? 'drink' : 'food';
}

/**
 * The bar's groups for a hero of `role`: { groups: [{ id, lanes, at }] left then right, supplies: { food, drink, ammo }, rank, abilities, free }.
 * `at` and each supply list hold slot indices in the server's order; `rank` maps an ability's slot to its priority, from 1, an Ultimate's to none; `abilities` lists
 * every ability's slot; `free` lists the
 * empty slots; `next` is the one a new ability takes, under every ability already there (null with all twenty in use).
 */
export function barGroups(slots, role) {
  const healer = role === 'healer';
  const groups = healer ? [{ id: 'healing', lanes: ['heal'], at: [] }, { id: 'support_attack', lanes: ['support', 'offense'], at: [] }]
    : [{ id: 'attack', lanes: ['offense'], at: [] }, { id: 'support_healing', lanes: ['support', 'heal'], at: [] }];
  const supplies = { food: [], drink: [], ammo: [] }, rank = new Map(), abilities = [], free = [], first = [];
  slots.forEach((sl, i) => {
    const k = slotKind(sl);
    if (k === null) { free.push(i); return; }
    if (supplies[k]) { supplies[k].push(i); return; }
    abilities.push(i);
    if (isUltimate(sl.action.id)) { first.push(i); return; }
    rank.set(i, rank.size + 1);
    groups.find((g) => g.lanes.includes(k)).at.push(i);
  });
  groups[0].at.unshift(...first);
  return { groups, supplies, rank, abilities, free, next: freeAfter(free, abilities[abilities.length - 1] ?? -1) };
}

/** The first of the free slots after slot `last`, else the first anywhere, else null. */
export const freeAfter = (free, last) => free.find((i) => i > last) ?? free[0] ?? null;

/* ── ONE PRIORITY ORDER ── (a bar in the wire shape in, a new bar out; food, drink and ammunition never move) */

/** The slots that hold an ability, in priority order. */
export const abilitySlots = (bar) => bar.flatMap((w, i) => (w && !w.empty && w.action.type === 'ability' ? [i] : []));
/** The ones whose order the player sets: every ability but an Ultimate. */
const orderedSlots = (bar) => abilitySlots(bar).filter((i) => !isUltimate(bar[i].action.id));

/** The bar with the ability of slot `from` at priority `n` (from 1) and the ones between moved along by one; null when that changes nothing. */
export function withPriority(bar, from, n) {
  const at = bar ? orderedSlots(bar) : [], was = at.indexOf(from), to = Math.max(1, Math.min(at.length, n)) - 1;
  if (was < 0 || was === to) return null;
  const order = at.slice(), out = bar.slice();
  order.splice(to, 0, order.splice(was, 1)[0]);
  at.forEach((slot, k) => { out[slot] = bar[order[k]]; });
  return out;
}

/** Room for a new ability under every other: { bar, slot }. With no free slot left after the last one, the abilities after the nearest gap close
    it, in their order. Null with all twenty in use. */
export function roomAtEnd(bar) {
  const at = abilitySlots(bar), last = at.length ? at[at.length - 1] : -1, free = bar.flatMap((w, i) => (w ? [] : [i])), slot = freeAfter(free, last);
  if (slot === null || slot > last) return slot === null ? null : { bar, slot };
  const gap = free[free.length - 1], out = bar.slice(), run = [gap, ...at.filter((i) => i > gap)];
  run.forEach((i, k) => { out[i] = k + 1 < run.length ? bar[run[k + 1]] : null; });
  return { bar: out, slot: last };
}

/**
 * The abilities each group could still hold with the worn weapon: [{ add, later }] in the groups' order. `add`: the ids this hero can use now and
 * has in no slot; `later`: { id, skill, level } for one whose skill stands under its Level, the nearest first. No slot is ever locked, an ability
 * is (owner 2026-12-22): these are what an empty cell says. The other of a pair on the bar is a trade, not an addition, so no cell offers it, nor a Talent Tree's big move, which always takes a pair's place (`tree`). Empty before the server's weapon and skills have come. Pure.
 */
export function groupOffers(groups, slots, discipline, skills) {
  const out = groups.map(() => ({ add: /** @type {string[]} */ ([]), later: /** @type {{ id: string, skill: string, level: number }[]} */ ([]) }));
  if (!discipline || !skills) return out;
  const held = new Set(slots.filter((s) => s && !s.empty && s.action.type === 'ability').map((s) => s.action.id));
  for (const r of Object.values(ABILITIES)) {
    if (!r.active || r.tree || held.has(r.id) || !(r.universal || r.disciplines.includes(discipline))) continue;
    const o = out[groups.findIndex((g) => g.lanes.includes(r.lane))], skill = abilitySkill(r), has = (skills[skill] || { level: 1 }).level;
    if (r.unlock && has < r.unlock) o.later.push({ id: r.id, skill, level: r.unlock }); else if (!rivalsOf(r.id).some((o) => held.has(o))) o.add.push(r.id);
  }
  for (const o of out) o.later.sort((a, b) => a.level - b.level);
  return out;
}

/**
 * The cells group `at` draws with `open` rows showing (the second row and any under it): [{ slot, empty, plus, later }], first row first, a
 * whole number of rows. An empty cell stands for `next`, the free slot a new ability takes (barGroups), null with all twenty in use. By `offer` (groupOffers) the first empty cells are available, one an ability the hero can add (`plus`), the
 * next show the abilities still locked (`later`), and the rest are spare.
 */
export function groupCells(at, next, open, offer = { add: [], later: [] }) {
  const rows = open ? Math.max(2, Math.ceil(at.length / PER_ROW)) : 1;
  const cells = at.slice(0, rows * PER_ROW).map((slot) => ({ slot, empty: false, plus: false, later: null }));
  for (let k = 0; cells.length < rows * PER_ROW; k++) cells.push({ slot: next, empty: true, plus: next !== null && k < offer.add.length, later: next === null ? null : offer.later[k - offer.add.length] || null });
  return cells;
}

/** How many of the groups' abilities stand past the first row. */
export const hiddenCount = (groups) => groups.reduce((n, g) => n + Math.max(0, g.at.length - PER_ROW), 0);

/** May what slot `from` holds be dropped on an ability's cell? `to` its slot, null for an empty one. Any ability but an Ultimate, in either group: they share one order. */
export const mayMove = (plan, from, to) => plan.rank.has(from) && (to === null || plan.rank.has(to));

/** The percent under which a food or drink slot is used, when its one rule is the hero's own Health or Mana being below it; else null. */
export function belowOf(sl) {
  if (!sl || sl.empty || !Array.isArray(sl.conditions) || sl.conditions.length !== 1) return null;
  const c = sl.conditions[0];
  return (c.metric === 'self_hp_pct' || c.metric === 'self_mana_pct') && c.op === 'lt' && Number.isFinite(c.value) ? c.value : null;
}
