// ════════════════════════════════════════════════════════════════════════
// src/session/envelope.js — ONE CHARACTER'S STATE IS THE SERVER'S LAST WORD.
//
// PURE. A character's record is { version, data, residue }:
//   data     every key of the last envelope the server sent (hr_load, an
//            hr-accrue answer), deep-copied and frozen — the client never
//            writes into it;
//   residue  the allowlisted client-only display state (src/session/residue.js),
//            read from the envelope's `client_state`.
//
// THE RULES (CLAUDE.md §6):
//   E1 a FULL envelope REPLACES the record. Nothing of the previous record
//      survives it: a key the new envelope does not carry is gone, so a
//      number can never be merged upward or outlive the server's answer.
//   E2 a FRAME (the push channel, {t:'state', frame, env}; 2026-12-25-frame-
//      push-revive.sql hr_frame_payload) carries the WHOLE character the server
//      committed: its `env` is the same envelope a load answers, and it
//      replaces the record exactly as E1. Never a subset, never a merge, so a
//      missed frame needs no gap fill: the next one restates everything.
//   E3 versions are raise-only: an envelope older than the record is refused
//      ('stale'); a frame must be strictly newer ('duplicate' / 'reorder').
//      A full envelope at the SAME version restates the record and is applied.
//   E4 a frame before the first full envelope is refused ('not_loaded'): the
//      character's first read is a load (hr_load's name and access answers).
//   E6 anything malformed is refused, and a refusal changes nothing; a "full"
//      answer with no `state` object is not a restatement and is refused
//      ('incomplete') rather than allowed to replace the record with less; a
//      frame whose `frame` is not its envelope's own version is malformed.
//   E7 a REFUSAL that carries the whole character restates the record as E1
//      (refusalEnvelope): the engine's refusals that reached the database carry
//      the fresh hr_state_of envelope (supabase/functions/hr-accrue/envelope.js
//      refusalBody, security review C2), so a tab that was behind shows the
//      server's stacks and gold, never the ones it sent the refused press on.
//      One that carries none (a shape, a rate limit, no character) is no news.
//   E8 a DELTA frame is made whole on the last frame's own copy, or not at all (frameOfDelta).
//   E9 a GLANCE (a hero no screen shows, at a settle: 1184-frame-slim.sql) is a few sections at a newer version, judged apart
//      (glanceOf) and kept BESIDE the record by the session (glance.js), never in it: the record is a whole envelope or nothing.
//   The residue is the client's own: a frame that names no `client_state` keeps the record's (so the server may stop echoing it:
//      1184-frame-slim.sql's note; an old page would lose its residue, the recording opt-out with it, so that strip waits).
// ════════════════════════════════════════════════════════════════════════

import { residueOf } from './residue.js';

/** Envelope keys that describe the answer, not the character. */
const META = Object.freeze(['ok', 'error', 'accrued']);
/* The settle response's visual timeline (HUNT_SCREEN_SPEC §1.5): transient,
   played back by src/hunt-view/timeline.js, never part of the record. */
export const TIMELINE_KEYS = Object.freeze(['hunt_track', 'hunt_events', 'hunt_server_now_ms']);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isVersion = (v) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

function freeze(v) {
  if (v && typeof v === 'object') { Object.freeze(v); for (const k of Object.keys(v)) freeze(v[k]); }
  return v;
}
/** A frozen deep copy of JSON data: the record never aliases a caller's object. */
const copy = (v) => freeze(v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

function record(version, data, residue) {
  return Object.freeze({ version, data: Object.freeze(data), residue: freeze(residue) });
}

/**
 * Apply a full envelope. Returns { applied, verdict, record } where `record`
 * is the new record when applied and the old one (possibly null) when not.
 * @param {object|null} current
 * @param {object} env
 */
export function applyEnvelope(current, env) {
  const keep = (verdict) => ({ applied: false, verdict, record: current || null });
  if (!isObj(env)) return keep('malformed');
  if (env.ok !== true) return keep(typeof env.error === 'string' ? env.error : 'not_ok');
  if (!isVersion(env.version)) return keep('unversioned');
  if (!isObj(env.state)) return keep('incomplete');
  if (current && env.version < current.version) return keep('stale');
  const data = {};
  for (const k of Object.keys(env)) if (!META.includes(k) && !TIMELINE_KEYS.includes(k) && k !== 'client_state') data[k] = copy(env[k]);
  const residue = 'client_state' in env || !current ? residueOf(env.client_state) : current.residue;
  return { applied: true, verdict: 'replaced', record: record(env.version, data, residue) };
}

/**
 * The whole character a REFUSED answer carries, as an envelope to apply like a load (E7), or null when it carries none. Pure.
 * @param {object} body  the refused answer's body
 */
export function refusalEnvelope(body) {
  if (!isObj(body) || body.ok !== false || !isVersion(body.version) || !isObj(body.state)) return null;
  return Object.assign({}, body, { ok: true });
}

/**
 * One pushed frame, judged (E2-E4, E6): { verdict, env } where `env` is the whole envelope to apply as a load
 * answer (E1) when the frame is well formed, the record is loaded and the frame is strictly newer, else null.
 * @param {object|null} current
 * @param {object} msg  the broadcast payload
 */
export function frameEnvelope(current, msg) {
  if (!isObj(msg) || msg.t !== 'state' || !isVersion(msg.frame) || !isObj(msg.env)
    || msg.env.version !== msg.frame || msg.env.ok !== true || !isObj(msg.env.state)) return { verdict: 'malformed', env: null };
  if (!current) return { verdict: 'not_loaded', env: null };
  if (msg.frame === current.version) return { verdict: 'duplicate', env: null };
  if (msg.frame < current.version) return { verdict: 'reorder', env: null };
  return { verdict: 'fresh', env: msg.env };
}

/**
 * E8 A DELTA frame ({t:'delta', frame, base, env}; supabase/migrations/1076-frame-delta.sql hr_frame_delta) carries only
 * the sections that moved since the server's last frame on this topic, at version `base`. It is whole again ONLY on that
 * frame's own copy: `held` is the last whole envelope the push itself gave (a frame, or a delta made whole), never a load
 * or an answer (those are projections of their own moment). Returns the whole frame {t:'state', frame, env} to judge as E2,
 * or null when `held` is not the copy it was cut from (the caller asks for a whole frame: hr_frame_rebase). Pure.
 * @param {object|null} held  the last frame's whole envelope
 * @param {object} msg        the broadcast payload
 */
export function frameOfDelta(held, msg) {
  if (!isObj(msg) || msg.t !== 'delta' || !isVersion(msg.frame) || !isVersion(msg.base) || msg.base >= msg.frame || !isObj(msg.env)) return null;
  if (!isObj(held) || held.version !== msg.base) return null;
  return { t: 'state', frame: msg.frame, env: Object.assign({}, held, msg.env) };
}

/** The sections a glance restates (1184-frame-slim.sql hr_frame_glance_of): what the strip's bars and its doing line read. */
export const GLANCE_KEYS = Object.freeze(['state', 'level', 'stamina', 'hunt']);

/**
 * E9 A GLANCE ({t:'glance', frame, env}; 1184-frame-slim.sql hr_frame_glance) is a few sections of the hero at `frame`, pushed at a
 * settle to a hero no screen shows instead of its whole character. It never touches the record. Fresh only when well formed (its env
 * stamped with its own version, ok, a `state` object), after the first load, and strictly newer than the record and than `held`, the
 * glance the session already keeps. Returns { verdict, glance: { frame, env } | null }, the env a frozen copy. Pure.
 * @param {object|null} current  the record
 * @param {object|null} held     the glance kept, or null
 * @param {object} msg           the broadcast payload
 */
export function glanceOf(current, held, msg) {
  if (!isObj(msg) || msg.t !== 'glance' || !isVersion(msg.frame) || !isObj(msg.env) || msg.env.version !== msg.frame
    || msg.env.ok !== true || !isObj(msg.env.state)) return { verdict: 'malformed', glance: null };
  if (!current) return { verdict: 'not_loaded', glance: null };
  if (msg.frame <= current.version) return { verdict: 'stale', glance: null };
  if (held && msg.frame <= held.frame) return { verdict: 'duplicate', glance: null };
  return { verdict: 'fresh', glance: Object.freeze({ frame: msg.frame, env: copy(msg.env) }) };
}

/** The record with one residue field replaced (display state only; the version does not move). */
export function withResidue(current, field, value) {
  const residue = Object.assign({}, current ? current.residue : {}, residueOf({ [field]: value }));
  return record(current ? current.version : -1, current ? Object.assign({}, current.data) : {}, residue);
}
