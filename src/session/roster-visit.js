// ════════════════════════════════════════════════════════════════════════
// src/session/roster-visit.js — WHAT A HERO ON THE LIST HAS BEEN DOING, from the one hr_load answer the roster read for it (roster-read.js `said`):
// its stamina, what it is at now, the hunt it came home from, and what it gained since the player last looked. Every number is the server's.
//
//   visitOf(body)   { stamina, doing: { kind, where, job }, ended, away } or null
//     stamina  { ms, capMs, rests }     away  { ms, level: [from, to], xp, kills, gold }: against the server's own mark of the last look
//              (hunt-sections.js watchedOf), the baseline the return card reads; kills and gold only while that same hunt is the one it holds
// Display only: nothing gates or spends on it. PURE.
// ════════════════════════════════════════════════════════════════════════
import { levelOf } from './character-sections.js';
import { huntOf, analyzerOf, staminaOf, watchedOf } from './hunt-sections.js';
import { assignmentOf } from './party-sections.js';
import { openJobOf } from './trade-sections.js';

/** Less time than this since the last look is a reload, not an absence (src/shell/away-recap.js AWAY_MIN_MS). */
export const AWAY_FROM_MS = 10 * 60 * 1000;

const gained = (now, was) => (Number.isSafeInteger(now) && Number.isSafeInteger(was) ? now - was : null);

function awayOf(cs, nowMs) {
  const was = watchedOf(cs), lv = levelOf(cs);
  if (!was || !lv || !Number.isFinite(nowMs) || nowMs - was.at < AWAY_FROM_MS || lv.xp <= was.xp) return null;
  const h = huntOf(cs), a = h && h.sessionId === was.s ? analyzerOf(cs) : null, own = a && a.hero;
  const coins = own ? gained(own.gold, was.gold) : null, spent = own ? gained(own.waste, was.sp) : null;
  return { ms: nowMs - was.at, level: Number.isInteger(was.lv) && was.lv < lv.level ? [was.lv, lv.level] : null, xp: lv.xp - was.xp,
    kills: own ? gained(Math.floor(own.kills), was.kills) : null, gold: coins !== null && spent !== null ? coins - spent : null };
}

/** @param {Record<string, any> | null | undefined} body  one hr_load answer */
export function visitOf(body) {
  if (!body || body.ok !== true) return null;
  const nowMs = Date.parse(String(body.now)), cs = { read: (k) => body[k], serverNow: () => nowMs };
  const s = staminaOf(cs), a = assignmentOf(cs), job = a.kind === 'busy' ? openJobOf(cs) : null, h = huntOf(cs);
  return {
    stamina: s && s.capMs ? { ms: s.shownMs, capMs: s.capMs, rests: a.kind !== 'hunting' } : null,
    doing: { kind: a.kind, where: a.where, text: a.text, job: job ? { name: job.name, leftMs: Number.isFinite(nowMs) ? Math.max(0, job.endsAt - nowMs) : null } : null },
    ended: h && h.ended && a.kind !== 'hunting' && Number.isFinite(h.endedAtMs) && Number.isFinite(nowMs) && nowMs > h.endedAtMs ? { reason: h.endReason, agoMs: nowMs - h.endedAtMs } : null,
    away: awayOf(cs, nowMs),
  };
}
