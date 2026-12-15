// ════════════════════════════════════════════════════════════════════════
// src/session/leave-then-sections.js — WHAT FOLLOWS A LEAVE, AS THE SERVER HOLDS IT.
//
// The one reader of the envelope's `leave_then` section (hr_leave_then_view, supabase/migrations/1250-leave-then.sql). A Join or an Invite
// pressed on a hero out hunting is ONE intent (party-intents.js leaveThenJoin / leaveThenInvite): the server sends the heroes home and
// finishes the follow-up once they are, with the page open or closed. This is the plan naming this hero (the asker, or a hero it brought
// home) while it waits, else the one finished last in the last ten minutes, with what came of it. Checked field by field and frozen; every
// envelope replaces it (CLAUDE.md §6). Nothing here is spendable: the server alone runs the follow-up.
//
//   leaveThenOf(cs) -> { plan: { id, kind: 'join'|'invite', state: 'waiting'|'done'|'dropped', actor, heroes, name, why,
//                                result: { joined, steppedOut, passed, invited } | null } | null } | null (no section)
// PURE.
// ════════════════════════════════════════════════════════════════════════

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const KINDS = Object.freeze(['join', 'invite']);
const STATES = Object.freeze(['waiting', 'done', 'dropped']);
const CODE = /^[a-z_]{1,48}$/;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const slotOf = (v) => (Number.isInteger(v) && v >= 0 && v <= 5 ? v : null);
const nameOf = (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : null);
const names = (v) => (Array.isArray(v) ? v.slice(0, 4).map(nameOf).filter(Boolean) : []);

function resultOf(r) {
  if (!isObj(r)) return null;
  const passed = Array.isArray(r.passed) ? r.passed.slice(0, 3).filter((x) => isObj(x) && nameOf(x.name))
    .map((x) => Object.freeze({ name: nameOf(x.name), error: typeof x.error === 'string' && CODE.test(x.error) ? x.error : 'refused' })) : [];
  return Object.freeze({ joined: names(r.joined), steppedOut: names(r.stepped_out), passed, invited: nameOf(r.invited) });
}

function planOf(p) {
  if (!isObj(p) || typeof p.id !== 'string' || !ID.test(p.id) || !KINDS.includes(p.kind) || !STATES.includes(p.state)) return null;
  const actor = slotOf(p.actor);
  if (actor === null) return null;
  return Object.freeze({
    id: p.id, kind: p.kind, state: p.state, actor,
    heroes: Object.freeze((Array.isArray(p.heroes) ? p.heroes.slice(0, 4) : []).map(slotOf).filter((s) => s !== null)),
    name: nameOf(p.name),
    why: typeof p.why === 'string' && CODE.test(p.why) ? p.why : null,
    result: p.state === 'done' ? resultOf(p.result) : null,
  });
}

/** The section, or null when the server has not sent it (a server older than 1250: a press reads only its own answer). */
export function leaveThenOf(cs) {
  const s = cs && typeof cs.read === 'function' ? cs.read('leave_then') : undefined;
  if (!isObj(s) || !Object.prototype.hasOwnProperty.call(s, 'plan')) return null;
  return Object.freeze({ plan: planOf(s.plan) });
}

/** The plan this hero ASKED for (its own press), or null: a plan it only came home for is its asker's. */
export function ownPlanOf(cs) {
  const s = leaveThenOf(cs);
  return s && s.plan && cs && s.plan.actor === cs.slot ? s.plan : null;
}
