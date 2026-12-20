// ============================================================
// src/core/talent-picks.js — A HERO'S ROUTE AS THE PLAYER READS IT: ITS OWN SKILLS, EACH WITH ITS CHOICES, 1 OF 3
// (lane/talents-simple, 2026-12-19; Tyler the same day: "Simplify talents. Like way easier").
//
// The map has 299 stones; a player decides at the choices alone. This module turns "Heavy Strike, then Wide Turn" into the saved build the
// server pays (hr_talent_build_save, 1360-talents-one-route.sql): every stone on the way, in the order picked (`order`, an array of node
// ids, src/core/talents.js planOrder). DISPLAY AND DRAFT ONLY: the server checks the whole build and every point it spends.
//
//   skillsOf(disc)                    [{ move, choices: [nodeId, nodeId] }], the weapon's own skills in the recommended order
//   picksOf(nodes, draft)             the choices a draft still plans, in the order it pays them: [{ id, pick }]
//   choose(nodes, draft, id, pick, disc)   the draft with that choice added at the end, moved to another option, or (the same option) taken off
//   fillRoute(nodes, draft, disc)     the draft with every choice it leaves open at its recommended option
//   levelsOf(nodes, draft, spent)     { nodeId: the Level its point arrives at }
//   recommendedDraft(nodes, disc, plan)    the recommended route as a draft, so both ways read the same
//
// PURE ESM. No DOM, no clock.
// ============================================================
import { NODE_INDEX, TALENT_RULES } from '../data/talents.js';
import { normalize, planOrder, planSteps, suggestedOrder, suggestedOpen, suggestedPick } from './talents.js';
import { planRoute } from './talent-route.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const isChoice = (id) => own(NODE_INDEX, id) && NODE_INDEX[id].kind === 'crossroads';
/* a Level past every point a plan can hold: the walk is asked for its order alone */
const FAR = 100000;
/* the points a finished route keeps putting in its first skill (hr_talent_build_problem takes 1 to 4000) */
const SPARE = 400;

/** The weapon's own skills in the recommended order, each with its choices. */
export function skillsOf(disc) {
  const out = [], at = new Map();
  for (const [id] of suggestedOrder(disc, 'party')) {
    const n = NODE_INDEX[id];
    if (!at.has(n.move)) { const s = { move: n.move, choices: [] }; at.set(n.move, s); out.push(s); }
    if (n.kind === 'crossroads') at.get(n.move).choices.push(id);
  }
  return out;
}

/** The choices `draft` plans that the hero does not hold, in pay order. */
export function picksOf(nodesIn, draft) {
  const nodes = normalize(nodesIn), d = normalize(draft);
  return planOrder({ ...d, order: draft && draft.order }).filter((n) => n.kind === 'crossroads' && !own(nodes, n.id)).map((n) => ({ id: n.id, pick: d[n.id] }));
}

/* does the only way to `id` pass `gate` */
function through(id, gate) {
  for (let n = NODE_INDEX[id]; n && n.kind !== 'start'; n = NODE_INDEX[n.after[0]]) { if (n.after.includes(gate)) return true; if (n.after.length > 1) return false; }
  return false;
}

/* the draft that plans `picks` in that order, each with the bonus after it, over the build held; then whatever else the old draft planned
   past the weapon's own skills (a Vow or a borrowed skill from the map) */
function build(nodes, picks, old, disc) {
  let b = normalize(nodes);
  const order = [];
  const take = (id, pick) => {
    const next = planRoute(nodes, b, id, pick, 'party');
    if (!next) return;
    for (const n of planOrder(next)) if (!own(b, n.id) && !order.includes(n.id)) order.push(n.id);
    b = normalize(next);
  };
  for (const p of picks) { take(p.id, p.pick); take(p.id.replace(/\.x(\d)$/, '.w$1'), null); }
  const mine = new Set(skillsOf(disc).map((s) => s.move));
  for (const n of planOrder({ ...normalize(old), order: old && old.order })) if (!mine.has(n.move) && n.kind !== 'open' && !own(b, n.id)) take(n.id, typeof old[n.id] === 'string' ? old[n.id] : null);
  /* every choice made: the points after them go to the first skill, as the recommended route's do */
  const open = suggestedOpen(disc);
  if (skillsOf(disc).every((s) => s.choices.every((id) => own(b, id)))) { b = { ...b, [open]: SPARE }; if (!order.includes(open)) order.push(open); }
  return order.length ? { ...b, order } : null;
}

/** The draft after one press on option `pick` of choice `id`; null when nothing is planned any more. */
export function choose(nodesIn, draft, id, pick, disc) {
  const nodes = normalize(nodesIn), picks = picksOf(nodes, draft);
  if (!isChoice(id) || own(nodes, id)) return draft || null;
  const i = picks.findIndex((p) => p.id === id);
  if (i < 0) picks.push({ id, pick });
  else if (picks[i].pick !== pick) picks[i] = { id, pick };
  else return build(nodes, picks.filter((p) => p.id !== id && !through(p.id, id)), draft, disc);
  return build(nodes, picks, draft, disc);
}

/** The draft with every open choice of the weapon's own skills at its recommended option. */
export function fillRoute(nodesIn, draft, disc) {
  const nodes = normalize(nodesIn), picks = picksOf(nodes, draft);
  const has = (id) => own(nodes, id) || picks.some((p) => p.id === id);
  for (const [id] of suggestedOrder(disc, 'party')) if (isChoice(id) && !has(id)) picks.push({ id, pick: suggestedPick(NODE_INDEX[id], 'party') });
  return build(nodes, picks, draft, disc);
}

/** The recommended route as a draft. */
export function recommendedDraft(nodesIn, disc, plan) {
  const nodes = normalize(nodesIn), out = { ...nodes }, order = [];
  for (const [id, v] of suggestedOrder(disc, plan)) if (!own(nodes, id)) { out[id] = v; order.push(id); }
  return { ...out, order };
}

/** The Level each point of `draft` arrives at, from a hero that has spent `spent`. */
export function levelsOf(nodesIn, draft, spent) {
  const out = {};
  if (!draft) return out;
  const d = { order: draft.order };
  for (const [k, v] of Object.entries(normalize(draft))) if (NODE_INDEX[k].kind !== 'open') d[k] = v;
  planSteps(nodesIn, d, FAR, true).steps.forEach(([id], i) => { out[id] = spent + i + TALENT_RULES.pointFrom; });
  return out;
}
