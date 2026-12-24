// ════════════════════════════════════════════════════════════════════════
// src/session/roster-visit.js — WHAT A HERO ON THE LIST HAS BEEN DOING, from the one hr_load answer the roster read for it (roster-read.js `said`):
// its stamina, what it is at now, the hunt it came home from, and what it gained since the player last looked. Every number is the server's.
//
//   visitOf(body)   { stamina, doing: { kind, where, job }, ended, away } or null
//     stamina  { ms, capMs, rests }     away  { ms, level: [from, to], xp, kills, gold }: against the last look (lastLookOf), the baseline the
//              return card reads; kills and gold only while that same hunt is the one it holds
// Display only: nothing gates or spends on it. PURE.
// ════════════════════════════════════════════════════════════════════════
import { levelOf } from './character-sections.js';
import { huntOf, analyzerOf, staminaOf, watchedOf } from './hunt-sections.js';
import { assignmentOf } from './party-sections.js';
import { openJobOf } from './trade-sections.js';
import { sanitizeResidueField } from './residue.js';

/** Less time than this since the last look is a reload, not an absence (src/shell/away-recap.js AWAY_MIN_MS). */
export const AWAY_FROM_MS = 10 * 60 * 1000;

const gained = (now, was) => (Number.isSafeInteger(now) && Number.isSafeInteger(was) ? now - was : null);

/* THE LAST LOOK, as the return card judges it (src/shell/away-recap.js judgedStampOf): the later of the page's own stamp and the server's mark. The mark alone
   still names the hunt before when the player starts one and leaves inside a minute, so the list said 54m where the card said 46m (played 2026-12-23). A stamp
   with no numbers (an idle one) moves the time only. */
function lastLookOf(cs, page) {
  const seen = watchedOf(cs);
  if (!page || !Number.isSafeInteger(page.at) || (seen && seen.at >= page.at && page.o !== 1)) return seen;
  return Number.isSafeInteger(page.xp) ? page : seen && Object.assign({}, seen, { at: page.at });
}

function awayOf(cs, nowMs, page) {
  const was = lastLookOf(cs, page), lv = levelOf(cs);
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
  const s = staminaOf(cs), a = assignmentOf(cs), out = a.kind === 'hunting' || a.kind === 'training', job = a.kind === 'busy' ? openJobOf(cs) : null, h = huntOf(cs);
  return {
    stamina: s && s.capMs ? { ms: s.shownMs, capMs: s.capMs, rests: !out } : null,
    doing: { kind: a.kind, where: a.where, text: a.text, job: job ? { name: job.name, leftMs: Number.isFinite(nowMs) ? Math.max(0, job.endsAt - nowMs) : null } : null },
    ended: h && h.ended && !out && Number.isFinite(h.endedAtMs) && Number.isFinite(nowMs) && nowMs > h.endedAtMs ? { reason: h.endReason, agoMs: nowMs - h.endedAtMs } : null,
    away: awayOf(cs, nowMs, sanitizeResidueField('awaySeen', (body.client_state || {}).awaySeen)),
  };
}
