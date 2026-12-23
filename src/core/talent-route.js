// ============================================================
// src/core/talent-route.js — THE ROADS' GRAPH FOR THE MAP: every node's state on a build, and the ROUTE to any node with its cost
// (systems, lane/r-ui-roads, 2026-11-26; docs/design/redesign/18-roads-review-ux.md sections 4 and 5, 17-talent-tree.md v3 section 2).
//
// DISPLAY ONLY. The map previews where a point can go and what a far node costs, from catalogue data, with no server call (18 section 9:
// "the node graph with edges, shortest path and gates as data"). Nothing here spends: every spend is one server intent
// (src/session/talent-intents.js), checked by hr_talent_spend against the same catalogue. The build read here is always the server's
// (the `talents` section), so a state shown is the server's state.
//
//   nodeStates(nodes, level)       { id: 'owned' | 'open' | 'locked' } for every node (18 section 4's states; 'route' is the view's)
//   routeTo(nodes, level, id, left) the cheapest set of unowned nodes that makes `id` buyable and buys it, in buying order, with its cost,
//                                   the Level it is reached at and what lies on the way
//   nextSuggested(nodes, disc, plan) the first node of the suggested road the build does not own (where the map opens)
//   stonesFor(disc, plan)          the stones of one weapon's own skills: what the map lights before a player asks for every weapon
//   planRoute / planLeft / plannedOf / nextPlanStep   THE PLAN: a saved build (hr_talent_build_save, the server's) over the
//                                   hero's build; a Plan route adds the path to a far node; its next step is one ordinary spend
//
// THE GRAPH IS A TREE GROWN OUT OF THE START (src/data/talents.js validate: every `after` names an earlier row), so one forward pass over
// TALENT_NODES finds every node's cheapest way in.
//
// PURE ESM. No DOM, no clock.
// ============================================================

import { TALENT_NODES, NODE_INDEX, PICK_KINDS, TALENT_RULES, countryOf } from '../data/talents.js';
import { planOrder, spendProblem, optionsOf, suggestedOrder, suggestedPick, roadsFor, normalize, vowSlotsAt, pointsSpent } from './talents.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const owns = (nodes, id) => id === 'hearth' || own(nodes, id);

/* the problems that do not stop a node being the frontier: it is where the next point can go once there is one */
const FRONTIER_OK = new Set([null, 'no_points']);

/**
 * WHY a node cannot be bought now, the points aside: the first option's problem that is not `no_points`, or null when some option
 * (a plain node: the node) passes. `owned` for an owned node (an open road is never `owned`: it takes more).
 */
function frontierProblem(nodes, id, level) {
  const n = own(NODE_INDEX, id) ? NODE_INDEX[id] : null;
  if (!n) return 'unknown_node';
  if (n.kind === 'start') return 'owned';
  /* spendProblem asks for the point first: a vow with no slot is shut whether or not there is one */
  if (n.kind === 'vow' && !own(nodes, id) && Object.keys(nodes).filter((k) => own(NODE_INDEX, k) && NODE_INDEX[k].kind === 'vow').length >= vowSlotsAt(level)) return vowSlotsAt(level) ? 'vow_slots' : 'vow_level';
  const picks = PICK_KINDS.includes(n.kind) ? optionsOf(n).map((o) => o.id) : [null];
  let first = null;
  for (const p of picks) {
    const why = spendProblem(nodes, id, p, level);
    if (FRONTIER_OK.has(why)) return null;
    if (first === null) first = why;
  }
  return first || 'bad_pick';
}

/**
 * EVERY NODE'S STATE on build `nodes` (the server's) at Level `level` (18 section 4): 'owned' (held; the start always, an open road
 * with a point), 'open' (touches an owned node and no rule but the points refuses it: the frontier), 'locked' (everything else).
 * @returns {Record<string, 'owned'|'open'|'locked'>}
 */
export function nodeStates(nodesIn, level) {
  const nodes = normalize(nodesIn);
  /** @type {Record<string, 'owned'|'open'|'locked'>} */
  const out = {};
  for (const n of TALENT_NODES) {
    if (owns(nodes, n.id)) { out[n.id] = 'owned'; continue; }
    out[n.id] = frontierProblem(nodes, n.id, level) === null ? 'open' : 'locked';
  }
  return out;
}

/* the cheapest way into every node from what the build owns: cost[id] (0 owned) and the parent it came through */
function ways(nodes) {
  const cost = {}, via = {};
  for (const n of TALENT_NODES) {
    if (owns(nodes, n.id)) { cost[n.id] = 0; via[n.id] = null; continue; }
    let best = Infinity, from = null;
    for (const a of n.after) if (own(cost, a) && cost[a] < best) { best = cost[a]; from = a; }
    cost[n.id] = best + 1;
    via[n.id] = from;
  }
  return { cost, via };
}
/* the unowned nodes from the build out to `id`, in buying order */
function pathTo(w, nodes, id) {
  const out = [];
  for (let k = id; k && !owns(nodes, k); k = w.via[k]) out.unshift(k);
  return out;
}
/**
 * THE ROUTE to node `id` on build `nodes` (the server's) at Level `level` with `left` points unspent (18 section 5): the cheapest set
 * of unowned nodes that ends with `id` bought, null for an unknown node or the start.
 *   path      node ids in buying order (`id` last)
 *   cost      points (an open road the build holds already: 1, its next point)
 *   reachAt   the Level it is all bought at: the points the route needs past `left` are one a Level, and a vow waits for its slot
 *   ranks / picks / ways   the rank stones, the choices (crossroads) and the waystones on the way, `id` not counted
 *   gate      why `id` stays shut past the points and the path: 'vow_slots' (every vow slot is held), or null
 */
export function routeTo(nodesIn, level, id, left) {
  const n = own(NODE_INDEX, id) ? NODE_INDEX[id] : null;
  if (!n || n.kind === 'start') return null;
  const nodes = normalize(nodesIn);
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  const pts = Math.max(0, Math.floor(Number(left) || 0));
  if (n.kind === 'open' && own(nodes, id)) return { id, path: [id], cost: 1, reachAt: lv + Math.max(0, 1 - pts), ranks: 0, picks: 0, ways: 0, gate: null };
  if (owns(nodes, id)) return { id, path: [], cost: 0, reachAt: lv, ranks: 0, picks: 0, ways: 0, gate: null };
  const w = ways(nodes);
  const path = pathTo(w, nodes, id);
  const on = path.slice(0, -1).map((k) => NODE_INDEX[k].kind);
  const vows = Object.keys(nodes).filter((k) => own(NODE_INDEX, k) && NODE_INDEX[k].kind === 'vow').length + path.filter((k) => NODE_INDEX[k].kind === 'vow').length;
  let reachAt = lv + Math.max(0, path.length - pts);
  let gate = null;
  if (vows) {
    const slotAt = TALENT_RULES.vowSlots[vows - 1];
    if (slotAt === undefined) gate = 'vow_slots';
    else reachAt = Math.max(reachAt, slotAt);
  }
  return { id, path, cost: path.length, reachAt, ranks: on.filter((k) => k === 'rank').length,
    picks: on.filter((k) => PICK_KINDS.includes(k)).length, ways: on.filter((k) => k === 'waystone').length, gate };
}

/** THE FIRST NODE OF THE SUGGESTED ROAD the build does not own (the map opens on it, 18 section 5: "open on where you are"), or null. */
const STONES = new Map();
/**
 * THE STONES OF ONE WEAPON'S OWN SKILLS (the open beta's first feedback, 2026-12-19: 299 stones of every weapon at once): the start, every skill
 * `discipline` casts with all its stones, the way to each, and its weapon's vows. No weapon in hand: null (the map lights everything).
 * @returns {Set<string>|null}
 */
export function stonesFor(discipline, plan) {
  if (!discipline) return null;
  const key = discipline + '|' + plan;
  let out = STONES.get(key);
  if (out) return out;
  const moves = new Set(roadsFor(discipline));
  out = new Set(['hearth', ...suggestedOrder(discipline, plan).map(([id]) => id)]);
  for (const n of TALENT_NODES) if ((n.move && moves.has(n.move)) || (n.kind === 'vow' && n.country === countryOf(discipline))) out.add(n.id);
  STONES.set(key, out);
  return out;
}

export function nextSuggested(nodesIn, discipline, plan) {
  if (typeof discipline !== 'string') return null;
  const nodes = normalize(nodesIn);
  for (const [id] of suggestedOrder(discipline, plan)) if (!own(nodes, id)) return id;
  return null;
}

/* ── THE PLAN (18 section 5 "Plan route", 17 section 11 "Build planner"): a saved build the server holds for the hero's ground ── */

/**
 * THE DRAFT: saved build `draft` (the server's, for the hero's ground) laid over the build `nodes` the hero holds (the server's): every
 * owned node as owned (an open road the larger count), then every planned node the hero does not hold. What a Plan route extends.
 */
export function draftOf(nodesIn, draftIn) {
  const nodes = normalize(nodesIn), out = normalize(draftIn);
  for (const [k, v] of Object.entries(nodes)) out[k] = NODE_INDEX[k].kind === 'open' && Number.isInteger(out[k]) ? Math.max(v, out[k]) : v;
  return out;
}

/**
 * PLAN THE ROUTE to `id`: the draft with the cheapest path to `id` from the DRAFT (so a second Plan route goes on from the first) added,
 * each choice on the way at the draft's pick, else the suggested one for `plan`; `id` itself at `pick` when it is a choice (else the
 * suggested). A choice the draft already plans moves to `pick`. Null when there is nothing to add. The SERVER checks the whole build
 * (hr_talent_build_save); buildProblems is its twin, so the press is off when it would refuse.
 */
export function planRoute(nodesIn, draftIn, id, pick, plan) {
  const n = own(NODE_INDEX, id) ? NODE_INDEX[id] : null;
  if (!n || n.kind === 'start') return null;
  const base = draftOf(nodesIn, draftIn);
  const isPick = PICK_KINDS.includes(n.kind);
  const at = isPick && pick && optionsOf(n).some((o) => o.id === pick) ? pick : suggestedPick(n, plan);
  if (own(base, id) && n.kind !== 'open') {
    if (!isPick || own(normalize(nodesIn), id) || base[id] === at) return null;
    return { ...base, [id]: at };
  }
  const r = routeTo(base, 1, id, 0);
  if (!r || !r.path.length) return null;
  const b = { ...base };
  for (const k of r.path) {
    const m = NODE_INDEX[k];
    if (m.kind === 'open') b[k] = (Number.isInteger(b[k]) ? b[k] : 0) + 1;
    else if (PICK_KINDS.includes(m.kind)) b[k] = k === id ? at : suggestedPick(m, plan);
    else b[k] = true;
  }
  return b;
}

/** The points the draft still needs past the build the hero holds. */
export const planLeft = (nodesIn, draftIn) => Math.max(0, pointsSpent(draftOf(nodesIn, draftIn)) - pointsSpent(normalize(nodesIn)));

/** The draft's nodes the hero does not hold yet (an open road still short of its planned count), for the map's planned marks. */
export function plannedOf(nodesIn, draftIn) {
  const nodes = normalize(nodesIn), out = new Set();
  for (const [k, v] of Object.entries(draftOf(nodes, draftIn))) if (!own(nodes, k) || (NODE_INDEX[k].kind === 'open' && v > nodes[k])) out.add(k);
  return out;
}

/**
 * THE PLAN'S NEXT STEP on the hero's build (the server's) at Level `level`: the first planned node, in the plan's own order (talents.js planOrder), whose one point the server's spend would take but for the points: { id, pick } (pick null for a plain
 * node), or null when the plan holds nothing buyable now (paid, or waiting on a Level: a vow slot).
 */
export function nextPlanStep(nodesIn, draftIn, level) {
  const nodes = normalize(nodesIn), want = plannedOf(nodes, draftIn), draft = draftOf(nodes, draftIn);
  for (const n of planOrder({ ...draft, order: draftIn && draftIn.order })) {
    if (!want.has(n.id)) continue;
    const pick = PICK_KINDS.includes(n.kind) ? draft[n.id] : null;
    if (FRONTIER_OK.has(spendProblem(nodes, n.id, pick, level))) return { id: n.id, pick };
  }
  return null;
}

/** The vow slots open at `level` and the vows build `nodes` holds: { held, open }. */
export function vowsOf(nodesIn, level) {
  const nodes = normalize(nodesIn);
  return { held: Object.keys(nodes).filter((k) => own(NODE_INDEX, k) && NODE_INDEX[k].kind === 'vow').length, open: vowSlotsAt(level) };
}
