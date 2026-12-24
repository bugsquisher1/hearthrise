// ════════════════════════════════════════════════════════════════════════
// src/session/world-boss-sections.js — ONE HUNT IN THE WORLD BOSS'S ROOM, AS THE SERVER SAYS IT (supabase/migrations/1796-world-boss-hunt-points.sql).
//
//   bossHuntOf(cs, session)        what that hunt earned: { points, sentHome }, with the account's { total, due } in his window, or null for any hunt but this hero's latest, in his room
//   endReasonOf(cs, session, why)  why hunt `session` ended: the server's own reason, or EVENT_OVER where the event sent it home
//
// THE EVENT'S END IS NOBODY'S LEAVE (played 2026-12-23: every hunt he left behind read "Left the hunt"). The server ends such a hunt the way a
// pressed Leave ends one (hr_hunt_leave_pending), so its reason is `left`; the section's `last.home` is written only by the event's own tick, never over a
// Leave already pressed. A companion's end in the same seconds (`party_member_left`) brings home a hero the event was sending there. Read here once, for every surface that names an end; the reason is no END_ORDER name, so no plan, resume or settle ever sees it. Pure: no figure is made up here.
// ════════════════════════════════════════════════════════════════════════

/* The end the client reads where the event sent the hunt home (never sent to the server). */
export const EVENT_OVER = 'event_over';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** @returns {{ points: number, sentHome: boolean, total: number, due: number }|null} */
export function bossHuntOf(cs, session) {
  const s = cs && typeof cs.read === 'function' ? cs.read('world_boss') : null, l = isObj(s) ? s.last : null;
  if (!isObj(l) || typeof l.session !== 'string' || l.session !== session || !Number.isSafeInteger(l.points) || l.points < 0) return null;
  return { points: l.points, sentHome: typeof l.home === 'string', total: Number(s.points) || 0, due: Number(s.due) || 0 };
}

/* the Clan Boss's room (2455-clan-boss.sql) sends a hunt home by the same path, and its section says so the same way */
function clanHuntOf(cs, session) {
  const s = cs && typeof cs.read === 'function' ? cs.read('clan_boss') : null, l = isObj(s) ? s.last : null;
  return isObj(l) && typeof l.session === 'string' && l.session === session ? { sentHome: typeof l.home === 'string' } : null;
}

/** Pure. @param {any} cs @param {string|null} session @param {string|null} why */
export function endReasonOf(cs, session, why) {
  const b = why === 'left' || why === 'party_member_left' ? bossHuntOf(cs, session) || clanHuntOf(cs, session) : null;
  return b && b.sentHome ? EVENT_OVER : why;
}
