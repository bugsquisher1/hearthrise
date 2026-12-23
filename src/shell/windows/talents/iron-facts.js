// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/iron-facts.js — WHAT THE NEW TALENTS WINDOW SAYS IS SO (?ui=iron): one reading of the server's build a repaint,
// which the map, the side panel and the foot all draw from, so no two of them can say different things.
//
//   viewOf(cs, sc)            the reading: the server's section, each talent's state, the recommended path, the build being planned
//   whenOf(v, id)             'Learned' | 'Available' | 'Unlocks at Level 24' | 'Requires 3 Points' | …
//   nameOf(n, pick)           a talent as the window names it; branchOf(id) what a choice of three changes
//   abilityRows(v, move, nodes)   the ability's numbers as this hero casts it, on build `nodes`
//   rankBonus(move, n)        what `n` ranks give the ability: only what the running rules give, null while they give nothing
//   idleOf(v)                 what unspent points and ranks without effect cost
// Every number is the server's section and sheet, or the catalogue's own rule at the server's Level. Nothing here is sent.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/roads.js';
import '../../../data/text/late/talents.js';
import { ABILITIES, castAmount } from '../../../data/abilities.js';
import { COUNTRY_ROADS, NODE_INDEX, PICK_KINDS, TALENT_NODES, TALENT_RULES } from '../../../data/talents.js';
import { DANGER } from '../../../data/danger.js';
import { ITEMS } from '../../../data/items.js';
import { wornRoleKey, disciplineOf } from '../../../data/hunt-roles.js';
import { ranksGive } from '../../../render/talent-lines.js';
import { grantsOf, optionOf, optionsOf, pointsAt, pointsSpent, suggestedOpen, suggestedOrder, suggestedPick, vowSlotsAt } from '../../../core/talents.js';
import { nodeStates, plannedOf, routeTo, vowsOf } from '../../../core/talent-route.js';
import { PLAN_KEY, talentsOf } from '../../../session/talent-sections.js';
import { characterSheetOf, heroVitalsOf } from '../../../session/character-sections.js';
import { equipmentOf } from '../../../session/item-sections.js';
import { settingsOf } from '../../../session/hunt-sections.js';
import { movesOnBar } from '../../spell-news.js';
import { firstLevel, moveNow } from '../../../render/talent-lines.js';
import { whole, MINUS, secondsWords } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { dec, joinWords } from '../../../data/lang.js';

/** The path the window recommends: every account hunts as a four (./index.js PLAN). */
export const PATH = 'party';
export const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const node = (id) => (own(NODE_INDEX, id) ? NODE_INDEX[id] : null);
export const isPick = (n) => PICK_KINDS.includes(n.kind);
/** The weapon a road belongs to. */
export const countryOf = (move) => NODE_INDEX[move + '.r1'].country;
export const countryName = (c) => t('talents.country_' + c);

/** The six stops up an ability's road, from its first rank. */
export const RANKS = Object.freeze(['r1', 'r2', 'r3', 'r4', 'r5']);
/** The ranks build `nodes` holds in `move`. */
export const rankOf = (nodes, move) => RANKS.filter((k) => own(nodes, move + '.' + k)).length + (nodes[move + '.open'] || 0);

const roleKeyOf = (cs) => { const eq = /** @type {{ weapon?: string }} */ (equipmentOf(cs) || {}); return eq.weapon && ITEMS[eq.weapon] ? wornRoleKey(eq, ITEMS) : null; };

/** The window's reading of hero `cs`, or null while the server sends no Talents. `sc.plan`: the build being planned, or null. */
export function viewOf(cs, sc) {
  const role = roleKeyOf(cs), tl = talentsOf(cs, role, PATH);
  if (!tl) return null;
  const disc = disciplineOf(role) || null, order = disc ? suggestedOrder(disc, PATH).filter(([id]) => id !== 'hearth') : [];
  const set = settingsOf(cs), sheet = characterSheetOf(cs), vitals = heroVitalsOf(cs);
  const vows = vowsOf(tl.nodes, tl.level);
  return { cs, tl, disc, order, level: tl.level, nodes: tl.nodes, left: tl.left, spent: tl.spent, states: nodeStates(tl.nodes, tl.level), vows,
    saved: own(tl.builds, PLAN_KEY) ? tl.builds[PLAN_KEY] : null, plan: sc.plan, planned: sc.plan ? plannedOf(tl.nodes, sc.plan) : new Set(),
    bar: set ? movesOnBar(set) : null, blow: sheet && sheet.combat && sheet.combat.damage ? sheet.combat.damage.max : null, hpMax: vitals.hpMax, routes: new Map() };
}

/** Can the hero's next point be spent on `id` now, by the server's own rule? */
export const canLearn = (v, id) => v.left > 0 && (v.states[id] === 'open' || (NODE_INDEX[id].kind === 'open' && v.states[id] === 'owned'));
/** Does a talent it leads from stand learned: it is next in line, whatever else it waits on. */
export const inReach = (v, id) => NODE_INDEX[id].after.some((a) => a === 'hearth' || own(v.nodes, a));
const routeOf = (v, id) => { if (!v.routes.has(id)) v.routes.set(id, routeTo(v.nodes, v.level, id, v.left)); return v.routes.get(id); };

/** When a talent is the hero's. */
export function whenOf(v, id) {
  if (v.planned.has(id)) return t('roads.planned');
  const n = NODE_INDEX[id];
  if (own(v.nodes, id)) return t(n.kind === 'vow' ? 'roads.active' : 'roads.learned');
  if (canLearn(v, id)) return t('roads.available');
  const r = routeOf(v, id);
  if (!r || r.gate) return t('roads.locked');
  return r.reachAt > v.level ? t('roads.unlocks_at', { level: r.reachAt }) : t('roads.requires_points', { count: r.cost });
}
/** The class its state word wears. */
export const toneOf = (v, id) => (v.planned.has(id) ? 'planned' : own(v.nodes, id) ? 'learned' : canLearn(v, id) ? 'available' : 'locked');

/** The Level the build being planned needs: a point a Level, and a Vow Slot for each Vow. */
export function levelNeeded(nodes) {
  const n = pointsSpent(nodes), vows = Object.keys(nodes).filter((k) => own(NODE_INDEX, k) && NODE_INDEX[k].kind === 'vow').length;
  let L = 1;
  while (pointsAt(L) < n) L++;
  return Math.max(L, vows ? TALENT_RULES.vowSlots[Math.min(vows, TALENT_RULES.vowSlots.length) - 1] : 1);
}
/** The Level the next Vow Slot opens at, or null. */
export const nextSlotAt = (v) => TALENT_RULES.vowSlots.find((l) => l > v.level) || null;
/** The first Level a Vow can be taken at. */
export const VOW_LEVEL = TALENT_RULES.vowSlots[0];
export { optionOf, optionsOf, vowSlotsAt };

// ── NAMES ───────────────────────────────────────────────────────────────
const moveName = (m) => ABILITIES[m].n;
export const isBranch = (n) => n.kind === 'crossroads';
/** What the talents of a choice change, by name: the map writes it over the choice until one is picked. */
export function branchOf(id) {
  switch (id) {
    case 'mend.x1': return t('roads.branch_mend_x1');
    case 'mend.x2': return t('roads.branch_mend_x2');
    case 'challenge.x1': return t('roads.branch_challenge_x1');
    case 'challenge.x2': return t('roads.branch_challenge_x2');
    case 'frost_slam.x1': return t('roads.branch_frost_slam_x1');
    case 'frost_slam.x2': return t('roads.branch_frost_slam_x2');
    case 'shelter.x1': return t('roads.branch_shelter_x1');
    case 'shelter.x2': return t('roads.branch_shelter_x2');
    case 'greater_mend.x1': return t('roads.branch_greater_mend_x1');
    case 'greater_mend.x2': return t('roads.branch_greater_mend_x2');
    case 'circle_of_renewal.x1': return t('roads.branch_circle_of_renewal_x1');
    case 'circle_of_renewal.x2': return t('roads.branch_circle_of_renewal_x2');
    case 'spring_tide.x1': return t('roads.branch_spring_tide_x1');
    case 'spring_tide.x2': return t('roads.branch_spring_tide_x2');
    case 'green_sickness.x1': return t('roads.branch_green_sickness_x1');
    case 'green_sickness.x2': return t('roads.branch_green_sickness_x2');
    case 'protective_ward.x1': return t('roads.branch_protective_ward_x1');
    case 'protective_ward.x2': return t('roads.branch_protective_ward_x2');
    case 'power_strike.x1': return t('roads.branch_power_strike_x1');
    case 'power_strike.x2': return t('roads.branch_power_strike_x2');
    case 'flame_strike.x1': return t('roads.branch_flame_strike_x1');
    case 'flame_strike.x2': return t('roads.branch_flame_strike_x2');
    case 'parry.x1': return t('roads.branch_parry_x1');
    case 'parry.x2': return t('roads.branch_parry_x2');
    case 'turning_cut.x1': return t('roads.branch_turning_cut_x1');
    case 'turning_cut.x2': return t('roads.branch_turning_cut_x2');
    case 'stagger.x1': return t('roads.branch_stagger_x1');
    case 'stagger.x2': return t('roads.branch_stagger_x2');
    case 'rend.x1': return t('roads.branch_rend_x1');
    case 'rend.x2': return t('roads.branch_rend_x2');
    case 'gash.x1': return t('roads.branch_gash_x1');
    case 'gash.x2': return t('roads.branch_gash_x2');
    case 'precision_shot.x1': return t('roads.branch_precision_shot_x1');
    case 'precision_shot.x2': return t('roads.branch_precision_shot_x2');
    case 'hunters_mark.x1': return t('roads.branch_hunters_mark_x1');
    case 'hunters_mark.x2': return t('roads.branch_hunters_mark_x2');
    case 'raking_shot.x1': return t('roads.branch_raking_shot_x1');
    case 'raking_shot.x2': return t('roads.branch_raking_shot_x2');
    case 'flame_volley.x1': return t('roads.branch_flame_volley_x1');
    case 'flame_volley.x2': return t('roads.branch_flame_volley_x2');
    case 'frost_lance.x1': return t('roads.branch_frost_lance_x1');
    case 'frost_lance.x2': return t('roads.branch_frost_lance_x2');
    case 'fireball.x1': return t('roads.branch_fireball_x1');
    case 'fireball.x2': return t('roads.branch_fireball_x2');
    case 'hoarfrost.x1': return t('roads.branch_hoarfrost_x1');
    case 'hoarfrost.x2': return t('roads.branch_hoarfrost_x2');
    case 'arcane_barrier.x1': return t('roads.branch_arcane_barrier_x1');
    case 'arcane_barrier.x2': return t('roads.branch_arcane_barrier_x2');
    default: return null;
  }
}
const lentBy = (n, o) => { const e = o && o.effects.find((x) => x.kind === 'borrow'); return e ? moveName(e.move) : o ? o.n : ''; };
/** A talent as the window names it; a choice by the talent picked in it. */
export function nameOf(n, pick = null) {
  const o = pick ? optionOf(n, pick) : null;
  if (o) return n.kind === 'border' || n.kind === 'crossing' ? lentBy(n, o) : o.n;
  if (n.kind === 'rank') return t('roads.move_rank', { move: moveName(n.move), n: Number(n.id.slice(-1)) });
  if (n.kind === 'open') return t('roads.move_bonus_rank', { move: moveName(n.move) });
  if (n.kind === 'crossroads') return branchOf(n.id) || t('roads.move_talent', { move: moveName(n.move) });
  if (n.kind === 'crossing') return t('roads.any_ability');
  if (n.kind === 'border') return t('roads.border_ability');
  if (n.kind === 'hybrid') return t('roads.border_choice');
  return n.n;
}
/** What must be learned before `id`. */
export function needName(id) {
  const n = NODE_INDEX[id];
  if (n.countries) return t(n.kind === 'hybrid' ? 'roads.one_in_both' : 'roads.one_in', { a: countryName(n.countries[0]), b: countryName(n.countries[1]) });
  const a = node(n.after[0]);
  if (!a) return '';
  return isBranch(a) ? (/x1$/.test(a.id) ? t('roads.move_talent', { move: moveName(a.move) }) : t('roads.both_talents', { move: moveName(a.move) })) : nameOf(a);
}
/** What a rank leads to. */
export function leadsTo(v, move, stop) {
  if (stop === 'open' || (own(v.nodes, move + '.x2'))) return t('roads.no_further');
  const id = move + (/^r[123]$/.test(stop) ? '.x1' : '.x2');
  return branchOf(id) || t('roads.move_talent', { move: moveName(move) });
}

// ── THE RECOMMENDED PATH ────────────────────────────────────────────────
/** The next `n` steps the hero does not hold, each with the Level its point comes at: [{ id, pick, level }]. */
export function upcoming(v, n) {
  const out = [];
  let L = v.level - Math.max(0, v.left);
  for (const [id, p] of v.order) {
    if (own(v.nodes, id)) continue;
    out.push({ id, pick: typeof p === 'string' ? p : null, level: ++L });
    if (out.length >= n) return out;
  }
  if (v.disc) out.push({ id: suggestedOpen(v.disc), pick: null, level: ++L });
  return out;
}
/** The option the path takes at a choice, or null. */
export const pathPick = (n) => suggestedPick(n, PATH);
/** Does `pick` do something for a hero of this Level yet? A talent is never recommended before it does. */
export const pays = (v, n, o) => firstLevel(n, o) <= v.level;

// ── AN ABILITY'S NUMBERS ────────────────────────────────────────────────
/* what a cast lands is within a fifth of its average (src/core/hunt/amount.js) */
const spread = (n) => whole(Math.round(n * 0.8)) + '–' + whole(Math.round(n * 1.2));
const secondsShort = (ms) => secondsWords(Math.round(ms / 100) / 10);

/** Rows [key, label, value] of `move` on build `nodes`: what it lands (while the server's sheet is fresh), its times and its costs. */
export function abilityRows(v, move, nodes = v.nodes) {
  const a = ABILITIES[move], disc = a.disciplines.includes(v.disc) ? v.disc : a.disciplines[0], r = moveNow(nodes, disc, v.level, move).row, out = [];
  const lands = v.blow !== null && v.hpMax ? castAmount(r, v.blow, v.hpMax, 1000) : null;
  if (lands && lands.hit) out.push(['damage', t('roads.damage'), spread(((lands.hit[0] + lands.hit[1]) / 2) * (r.hits || 1))]);
  if (lands && lands.heal) out.push(['healing', t('roads.healing'), r.fx && r.fx.hotAll ? t('roads.over', { range: spread(lands.heal), s: secondsShort(r.fx.hotMs) }) : spread(lands.heal)]);
  if (lands && lands.shield) out.push(['shield', t('roads.shield'), spread(lands.shield)]);
  out.push(['cooldown', t('roads.cooldown'), secondsShort(r.cdMs)], ['mana', t('roads.mana_cost'), whole(r.mana)]);
  if (r.rune && ITEMS[r.rune]) out.push(['rune', t('roads.rune_cost'), '1 ' + ITEMS[r.rune].n]);
  if (r.ammo) out.push(['ammo', t('roads.ammo_cost'), whole(r.ammo)]);
  return out;
}
/** Can the weapon in hand cast it? */
export const canUse = (v, move) => ABILITIES[move].disciplines.includes(v.disc) || v.tl.borrowed.some((b) => b.move === move && b.open);
/** The weapons that can. */
export const weaponsOf = (move) => joinWords(ABILITIES[move].disciplines.map(countryName), 'or');

/** What `n` ranks add to `move`, as { label, value }, or null while the running rules add nothing (render/talent-lines.js ranksGive). */
export function rankBonus(move, n) {
  const one = ranksGive(move, 1), g = ranksGive(move, n);
  if (!Object.keys(one).length) return null;
  const signed = (x, s) => (x ? (x < 0 ? MINUS : '+') : '') + s;
  if (own(one, 'cdMs')) return { label: t('roads.cooldown'), value: signed(g.cdMs || 0, secondsWords(Math.round(Math.abs(g.cdMs || 0) / 10) / 100)) };
  if (own(one, 'statusMs')) return { label: t('roads.chill_time'), value: signed(g.statusMs || 0, secondsWords(Math.round((g.statusMs || 0) / 10) / 100)) };
  if (own(one, 'steps')) { const p = Math.round((g.steps || 0) * DANGER.powerStep * 10000) / 100; return { label: t('roads.taunt_guard'), value: (p ? MINUS : '') + dec(p) + '%' }; }
  const a = ABILITIES[move], p = Math.round((g.outPm || 0) * 10) / 100;
  return { label: t(Number.isInteger(a.shieldPm) ? 'roads.shield' : Number.isInteger(a.hitPm) ? 'roads.damage' : 'roads.healing'), value: signed(p, dec(p) + '%') };
}
/** The next rank after `n` that adds anything: the engine rounds a small gain away, so past the first ranks one alone may add nothing. */
export function nextGain(move, n) {
  const now = JSON.stringify(ranksGive(move, n));
  for (let k = n + 1; k <= n + 60; k++) if (JSON.stringify(ranksGive(move, k)) !== now) return k;
  return n + 1;
}

/** What idle points cost, as the engine counts them (core/talents.js grantsOf `idle`: every unspent point, and every rank of an ability the weapon
    in hand cannot use): { left, wasted, any, damage, taken }, the last two in percent. */
export function idleOf(v) {
  const left = Math.max(0, v.left), idle = v.disc ? grantsOf(v.nodes, v.disc, v.level).idle : left;
  const q = Math.pow(1 + DANGER.powerStep, (idle * TALENT_RULES.pointSharePm) / 1000);
  return { left, wasted: Math.max(0, idle - left), any: idle > 0, damage: (1 - 1 / q) * 100, taken: (q - 1) * 100 };
}
/** What one idle point costs, in percent. */
export const idleEach = () => (Math.pow(1 + DANGER.powerStep, TALENT_RULES.pointSharePm / 1000) - 1) * 100;

// ── ABILITIES FROM OTHER WEAPONS ────────────────────────────────────────
/** Every talent that lends or joins two weapons' abilities, for this weapon: the crossing, then each shared border's three. */
export const crossingNodes = (disc) => TALENT_NODES.filter((n) => n.kind === 'crossing' || (n.countries && n.countries.includes(disc)));
/** How many abilities the build borrows. */
export const borrowedCount = (nodes) => Object.keys(nodes).filter((id) => node(id) && ['border', 'crossing'].includes(NODE_INDEX[id].kind)).length;
