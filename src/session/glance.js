// ════════════════════════════════════════════════════════════════════════
// src/session/glance.js — WHAT THE STRIP SHOWS OF A HERO NO SCREEN SHOWS, AND THE WAIT BEFORE ONE DOES (1184-frame-slim.sql).
//
// At a settle the server sends an open hero that no screen shows a GLANCE ({t:'glance', frame, env}; envelope.js glanceOf, E9): the
// sections the strip's bars and its "doing" line read (envelope.js GLANCE_KEYS) at the hero's newest version, instead of its whole
// character. The session keeps it BESIDE its record, never in it: a subset at a newer version is a record that claims a version it does
// not hold (2026-12-25-frame-push-revive.sql). So every window, gate and intent still reads the record, a whole envelope of its own
// moment, and only these read the glance:
//   stripView(cs)      the strip's and the command centre's numbers (src/shell/command-model.js), the account's purse
//   glanceStorage(cs)  the account Storage a glance carried (only when it moved: hr_frame_glance's acct_sum), for AccountSession
//   whenCurrent(cs)    before a screen shows the hero (src/app/boot.js showPane): the whole state is read when a glance is newer
//   takeGlance(cs, m)  a pushed glance (CharacterSession.onFrame); a hero ON a screen that got one reads itself whole at once (the
//                      server learns which hero is shown from the social poll, so a switch can beat it by up to a poll)
// Display only: a glance authors nothing, gates nothing and is never sent back.
// ════════════════════════════════════════════════════════════════════════
import { GLANCE_KEYS, glanceOf } from './envelope.js';

/** The newest glance held that is newer than the record, or null. */
export function heldGlance(cs) {
  const g = cs && cs._glance;
  return g && cs._record && g.frame > cs._record.version ? g : null;
}

/** A pushed glance, judged and kept (or not); true when it was taken. */
export function takeGlance(cs, msg) {
  const g = glanceOf(cs._record, heldGlance(cs), msg);
  cs.lastVerdict = g.verdict;
  if (!g.glance) return false;
  cs._glance = g.glance;
  cs._emit('glance');
  if (cs._viewed && !cs._away) cs.load();   // single-flight (read-gate.js): the shown hero's windows read the whole state
  return true;
}

/**
 * The reader the strip reads a hero through: the hero itself when no glance is newer than its record; else the glance's sections
 * (GLANCE_KEYS) over the record's. No live timeline: a hero off screen plays no prediction, and its bars are its last commit's.
 * @param {any} cs  a CharacterSession (or its reader shape: slot, record, glance, read, serverNow)
 */
export function stripView(cs) {
  const g = cs && cs.glance;
  if (!g) return cs;
  const env = g.env;
  return {
    slot: cs.slot, uid: cs.uid, record: cs.record, glance: g,
    read: (k) => (GLANCE_KEYS.includes(k) && Object.prototype.hasOwnProperty.call(env, k) ? env[k] : cs.read(k)),
    serverNow: () => (typeof cs.serverNow === 'function' ? cs.serverNow() : NaN),
  };
}

/** The account Storage a glance carried, as item-sections.js storageOf reads it (its `now` and `bank`), or a reader of nothing. */
export function glanceStorage(cs) {
  const g = cs && cs.glance;
  const env = g && g.env && Object.prototype.hasOwnProperty.call(g.env, 'bank') ? g.env : null;
  return { slot: cs.slot, read: (k) => (env && (k === 'now' || k === 'bank') ? env[k] : undefined) };
}

/** Resolves when the record is at least the newest glance: at once if it is, else after the settle a view asked (backHello) or ONE
    read. True when the record is current. Never rejects: offline or refused, the screen shows what it holds and the server judges. */
export async function whenCurrent(cs) {
  if (cs._closed || !heldGlance(cs)) return !cs._closed;
  if (cs._asking) { try { await cs._asking; } catch (e) { /* the read below */ } }
  if (cs._closed || !heldGlance(cs)) return !cs._closed;
  try { await cs.load(); } catch (e) { /* the server answers the next press */ }
  return !cs._closed && !heldGlance(cs);
}
