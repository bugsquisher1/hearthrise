// ════════════════════════════════════════════════════════════════════════
// src/shell/bar-groups.js — HOW THE NEW ACTION BAR (?ui=iron) SHOWS THE SAME TWENTY SLOTS (owner 2026-12-22: version A, "Refined").
//
// The server keeps one list of twenty slots in priority order. The bar draws it in groups, so a player finds an action by what it does:
//   abilities   by the lane they fire in (src/data/abilities.js `lane`): Offense on the left, Support (heals too) on the right; a Healer reads
//               Healing first, Support & Offense second. Lanes never wait on each other, so a group changes no order the engine reads
//   supplies    food, drink and ammunition leave the action slots: one socket a kind, and every rule in the Supplies window
// Within a group the order is the server's. `rank` is an ability's place among the abilities, the priority a player reads.
//
// PURE: slot views in (hunt-sections.js settingsOf().slots), plain rows out. Nothing here gates, sends or keeps anything.
// ════════════════════════════════════════════════════════════════════════
import { ABILITIES, abilitySkill, pairedWith } from '../data/abilities.js';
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
 * The bar's groups for a hero of `role`: { groups: [{ id, lanes, at }] left then right, supplies: { food, drink, ammo }, rank, free }.
 * `at` and each supply list hold slot indices in the server's order; `rank` maps an ability's slot to its priority, from 1; `free` lists the
 * empty slots.
 */
export function barGroups(slots, role) {
  const healer = role === 'healer';
  const groups = healer ? [{ id: 'healing', lanes: ['heal'], at: [] }, { id: 'support_attack', lanes: ['support', 'offense'], at: [] }]
    : [{ id: 'attack', lanes: ['offense'], at: [] }, { id: 'support_healing', lanes: ['support', 'heal'], at: [] }];
  const supplies = { food: [], drink: [], ammo: [] }, rank = new Map(), free = [];
  slots.forEach((sl, i) => {
    const k = slotKind(sl);
    if (k === null) { free.push(i); return; }
    if (supplies[k]) { supplies[k].push(i); return; }
    rank.set(i, rank.size + 1);
    groups.find((g) => g.lanes.includes(k)).at.push(i);
  });
  return { groups, supplies, rank, free };
}

/**
 * The abilities each group could still hold with the worn weapon: [{ add, later }] in the groups' order. `add`: the ids this hero can use now and
 * has in no slot; `later`: { id, skill, level } for one whose skill stands under its Level, the nearest first. No slot is ever locked, an ability
 * is (owner 2026-12-22): these are what an empty cell says. The other of a pair on the bar is a trade, not an addition, so no cell offers it. Empty before the server's weapon and skills have come. Pure.
 */
export function groupOffers(groups, slots, discipline, skills) {
  const out = groups.map(() => ({ add: /** @type {string[]} */ ([]), later: /** @type {{ id: string, skill: string, level: number }[]} */ ([]) }));
  if (!discipline || !skills) return out;
  const held = new Set(slots.filter((s) => s && !s.empty && s.action.type === 'ability').map((s) => s.action.id));
  for (const r of Object.values(ABILITIES)) {
    if (!r.active || held.has(r.id) || !(r.universal || r.disciplines.includes(discipline))) continue;
    const o = out[groups.findIndex((g) => g.lanes.includes(r.lane))], skill = abilitySkill(r), has = (skills[skill] || { level: 1 }).level;
    if (r.unlock && has < r.unlock) o.later.push({ id: r.id, skill, level: r.unlock }); else if (!held.has(pairedWith(r.id))) o.add.push(r.id);
  }
  for (const o of out) o.later.sort((a, b) => a.level - b.level);
  return out;
}

/**
 * The cells group `at` draws with `open` rows showing (the second row and any under it): [{ slot, empty, plus, later }], first row first, a
 * whole number of rows. An empty cell stands for the free slot a new action takes: the first after the group's last, else the first anywhere,
 * null with all twenty in use. By `offer` (groupOffers) the first empty cells are available, one an ability the hero can add (`plus`), the
 * next show the abilities still locked (`later`), and the rest are spare.
 */
export function groupCells(at, free, open, offer = { add: [], later: [] }) {
  const rows = open ? Math.max(2, Math.ceil(at.length / PER_ROW)) : 1;
  const last = at.length ? at[at.length - 1] : -1;
  const next = free.find((i) => i > last) ?? free[0] ?? null;
  const cells = at.slice(0, rows * PER_ROW).map((slot) => ({ slot, empty: false, plus: false, later: null }));
  for (let k = 0; cells.length < rows * PER_ROW; k++) cells.push({ slot: next, empty: true, plus: next !== null && k < offer.add.length, later: next === null ? null : offer.later[k - offer.add.length] || null });
  return cells;
}

/** How many of the groups' abilities stand past the first row. */
export const hiddenCount = (groups) => groups.reduce((n, g) => n + Math.max(0, g.at.length - PER_ROW), 0);

/** May slot `from` be dropped on slot `to` drawn in group `k` (0 left, 1 right)? Only within its own group: lanes never wait on each other. */
export const mayMove = (plan, k, from, to) => { const g = plan.groups[k]; return !!g && g.at.includes(from) && (g.at.includes(to) || plan.free.includes(to)); };

/** The percent under which a food or drink slot is used, when its one rule is the hero's own Health or Mana being below it; else null. */
export function belowOf(sl) {
  if (!sl || sl.empty || !Array.isArray(sl.conditions) || sl.conditions.length !== 1) return null;
  const c = sl.conditions[0];
  return (c.metric === 'self_hp_pct' || c.metric === 'self_mana_pct') && c.op === 'lt' && Number.isFinite(c.value) ? c.value : null;
}
