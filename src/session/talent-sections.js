// ════════════════════════════════════════════════════════════════════════
// src/session/talent-sections.js — THE ROADS: THE SERVER'S BUILD, READ SAFELY (lane/roads-sample, 2026-11-23).
//
// supabase/migrations/1064-roads-sample.sql hr_talents_view, the `talents` section, as 1069-talent-standing-rule.sql restates it. A
// reader, never an intent: the presses are src/session/talent-intents.js.
//   talentsSectionOf(sec)          the section normalized (the one reader of its shape), or null
//   talentsOf(cs, roleKey, plan)   the section through talentsSectionOf, plus the next fork on the suggested road (display only), or null
//                                  while the switch is off (the server projects null) or for no hero
//   spentByRoad(nodes)             what a build has spent, a row a road (its points and picks), for the Talents tab's Spent list
// The section's shape (hr_talents_view): { live, level, points, spent, nodes, auto, asks, plan_hunt, ground, borrowed: [{ move, opens_at, open }],
// vow_slots, builds: { hunt_id: nodes }, reset }. `ground` (1360) is read by company-sections.js planGroundOf,
// the one reading of the ground the hero's next Start goes to. A client-only reader: the engine reads only `nodes` (hunt-settle.js memberInput), so this lives
// here and not in src/core (lane/r-ui-roads-2: it left the edge payload).
// ════════════════════════════════════════════════════════════════════════
import { grantsOf, nextFork, normalize, optionOf, pointsAt, pointsSpent, vowSlotsAt } from '../core/talents.js';
import { ramp } from '../data/power-ledger.js';
import { DANGER } from '../data/danger.js';
import { NODE_INDEX, TALENT_NODES } from '../data/talents.js';
import { disciplineOf } from '../data/hunt-roles.js';

const PLANS = new Set(['party', 'solo']);
/* how a hero's points are spent: the recommended route (a plan word), its own ('route', 1360-talents-one-route.sql), or not chosen (null) */
const AUTOS = new Set(['party', 'solo', 'route']);
/** The key of the hero's one saved plan (1360 hr_talent_plan_ground). */
export const PLAN_KEY = 'hero';
const HUNT = /^[a-z0-9_]{1,64}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const read = (cs, key) => (cs && typeof cs.read === 'function' ? cs.read(key) : undefined);

/**
 * THE ENVELOPE SECTION `talents` as the client reads it, normalized; null for none. Display only: every spend is a server intent.
 *   borrowed  the moves the build lends, as the server says them: [{ move, opensAt (a Level, or null: not offered), open }]
 *   auto      how new points are spent: the recommended route ('party' | 'solo'), the hero's own plan ('route'), or null (not chosen)
 *   asks      the hero has never chosen: the client asks at its first point (src/shell/talent-ask.js)
 *   builds    the saved plan, { hero: nodes } (one a hero, PLAN_KEY; past the hero's Level allowed; `order` the node ids in pay order)
 *   reset     the next reset's server price, { price, free }, or null (none offered: resetOf below)
 * @returns {null | { live: true, level: number, nodes: object, points: number, spent: number, vowSlots: number, auto: null | string, asks: boolean,
 *   borrowed: { move: string, opensAt: number|null, open: boolean }[], builds: Record<string, object>,
 *   reset: null | { price: number, free: null | string } }}
 */
export function talentsSectionOf(sec) {
  if (!isObj(sec) || sec.live !== true) return null;
  const nodes = normalize(sec.nodes);
  const level = Number.isInteger(sec.level) ? sec.level : 1;
  /** @type {Record<string, object>} */
  const builds = {};
  if (isObj(sec.builds)) for (const [h, b] of Object.entries(sec.builds)) if (HUNT.test(h) && isObj(b)) builds[h] = { ...normalize(b), ...(Array.isArray(b.order) ? { order: b.order.filter((id) => typeof id === 'string') } : {}) };
  return {
    live: true, level, nodes,
    points: Number.isInteger(sec.points) ? sec.points : pointsAt(level),
    spent: Number.isInteger(sec.spent) ? sec.spent : pointsSpent(nodes),
    borrowed: Array.isArray(sec.borrowed)
      ? sec.borrowed.filter((b) => isObj(b) && typeof b.move === 'string')
        .map((b) => ({ move: b.move, opensAt: Number.isInteger(b.opens_at) ? b.opens_at : null, open: b.open === true }))
      : [],
    vowSlots: Number.isInteger(sec.vow_slots) ? sec.vow_slots : vowSlotsAt(level),
    auto: AUTOS.has(sec.auto) ? sec.auto : null,
    asks: sec.asks === true,
    builds,
    reset: resetOf(sec.reset),
  };
}

/* THE NEXT RESET'S QUOTE (1063-level-costs.sql hr_talent_reset_quote, the section's `reset`): { price, free ('level' | 'first' | 'premium' |
   null) }, or null when the server offers none (no quote, `available` false: the day's resets spent). 'level' is every reset under the free
   Level (1473-talent-reset-free.sql). The press sends this price back, only compared (hr_talent_reset answers quote_changed for another). */
const FREE_WHY = new Set(['level', 'first', 'premium']);
function resetOf(q) {
  if (!isObj(q) || q.available !== true || !Number.isSafeInteger(q.price) || q.price < 0) return null;
  return { price: q.price, free: FREE_WHY.has(q.free) ? q.free : null };
}

/**
 * WHAT A BUILD HAS SPENT, road by road (lane/talents-ux, QA pass 18 P2-1: "Points: 0" and a fork already picked, with nothing saying where
 * the points went). `nodes` is the server's build; one row a move's road in map order, { move, points, picks: [option names] }, and one
 * row each for a node of no road (a vow, a town, a hybrid, the crossing: { node, name, points: 1, picks }). Display only.
 * @returns {{ move: string|null, node: string|null, name: string|null, points: number, picks: string[] }[]}
 */
export function spentByRoad(nodes) {
  const b = normalize(nodes);
  const rows = [], byMove = new Map();
  for (const n of TALENT_NODES) {
    if (!Object.prototype.hasOwnProperty.call(b, n.id)) continue;
    const v = b[n.id];
    const pts = n.kind === 'open' ? v : 1;
    const pick = typeof v === 'string' ? optionOf(NODE_INDEX[n.id], v) : null;
    if (typeof n.move === 'string' && n.move) {
      let r = byMove.get(n.move);
      if (!r) { r = { move: n.move, node: null, name: null, points: 0, picks: [] }; byMove.set(n.move, r); rows.push(r); }
      r.points += pts;
      if (pick) r.picks.push(pick.n);
    } else rows.push({ move: null, node: n.id, name: n.n || null, points: pts, picks: pick ? [pick.n] : [] });
  }
  return rows;
}

/* THE TOTAL GAINED (Tyler 2026-12-06, played: the Roads were confusing; he wants one running sum of what the build gives). What the server's
   build grants a hero of `discipline` at `level`, read by the same function the engine fights with (core/talents.js grantsOf), so every number
   is the one the hunt uses at this Level (every talent number grows with Level to full size at Level 200). Display only. Percent values are
   tenths rounded: { level, offense, defense, when: [{ when, offense, defense }], moves: [{ move, ...numbers }], extras: [{ n, node, pick }] (shell/talent-tips.js says each), idle }. */
const STEP_PCT = DANGER.powerStep * 100;
export const tenth = (v) => Math.round(v * 10) / 10;
const EXTRA_KINDS = new Set(['react', 'heal_in', 'unit', 'borrow']);
/* the mod numbers the sum states in words (the rest of a pick reads by its own tip, `extras`) */
const MOVE_FIELDS = Object.freeze(['outPm', 'cdMs', 'cdPm', 'mana', 'manaPm', 'r', 'radius', 'maxHits', 'statusMs', 'holdMs']);
export function totalsOf(nodesIn, discipline, level) {
  const nodes = normalize(nodesIn);
  const L = Math.max(1, Math.floor(Number(level) || 1));
  const g = grantsOf(nodes, discipline, L);
  const k = ramp(L);
  const sumOf = (rows, raises) => tenth(rows.filter((r) => r.raises === raises).reduce((n, r) => n + r.steps * (r.slice === 'ranks' ? 1 : k), 0) * STEP_PCT);
  const build = g.ledger.filter((r) => r.slice === 'build');
  const whens = [...new Set(g.when.map((r) => r.when))].map((w) => {
    const rows = g.when.filter((r) => r.when === w);
    return { when: w, offense: sumOf(rows, 'offense'), defense: sumOf(rows, 'defense') };
  }).filter((r) => r.offense || r.defense);
  const moves = Object.entries(g.mods).map(([move, m]) => {
    /** @type {{ move: string, [field: string]: string | number }} the move and each number its picks change */
    const o = { move };
    for (const f of MOVE_FIELDS) if (Number.isInteger(m[f]) && m[f] !== 0) o[f] = m[f];
    if (m.penaltyPm) o.penaltyPm = m.penaltyPm;
    return o;
  }).filter((o) => Object.keys(o).length > 1);
  /* the picks whose effect is a rule of its own (a reaction, healing received, a unit rule, a borrowed move): named by their own tip */
  const extras = [];
  for (const n of TALENT_NODES) {
    if (!Object.prototype.hasOwnProperty.call(nodes, n.id)) continue;
    const v = nodes[n.id];
    const pick = typeof v === 'string' ? optionOf(n, v) : null;
    const at = pick || n;
    if ((at.effects || []).some((e) => EXTRA_KINDS.has(e.kind))) extras.push({ node: n, n: at.n, pick });
  }
  return { level: L, offense: sumOf(build, 'offense'), defense: sumOf(build, 'defense'), when: whens, moves, extras, idle: g.idle };
}

/* One parse per envelope: the section object is replaced whole by each envelope. */
const PARSED = new WeakMap();

/**
 * The hero's Roads as the server holds them, or null (switch off, no hero). `roleKey` is the worn set's role key (hunt-roles.js
 * ROLE_KEYS) the next fork is read for; `plan` 'party' (the default: the company joins at Level 5) or 'solo'.
 * @returns {null | ReturnType<typeof talentsSectionOf> & { left: number,
 *   fork: null | { id: string, n: string, move: string|null, cost: number, options: object[] } }}
 */
export function talentsOf(cs, roleKey, plan) {
  const sec = read(cs, 'talents');
  if (!isObj(sec)) return null;
  const p = PLANS.has(plan) ? plan : 'party';
  let byKey = PARSED.get(sec);
  if (!byKey) PARSED.set(sec, (byKey = new Map()));
  const k = String(roleKey) + '|' + p;
  if (byKey.has(k)) return byKey.get(k);
  const t = talentsSectionOf(sec);
  const disc = disciplineOf(roleKey);
  const out = t ? { ...t, left: Math.max(0, t.points - t.spent), fork: disc ? nextFork(t.nodes, disc, p) : null } : null;
  byKey.set(k, out);
  return out;
}
