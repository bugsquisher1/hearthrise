// ════════════════════════════════════════════════════════════════════════
// src/session/gm-intents.js — THE GAME MASTER'S ASKS, SESSION SIDE (no UI).
//
// The Game Master window calls these. Every one is refused by the server unless this account holds the row only a migration
// writes (2027-03-13-gm-tools.sql); nothing here decides anything, and this file is loaded only after the server said `gm`.
//   gmOnline(account)                         who is online or playing
//   gmHero(account, target, slot)             one hero: a name, or an account id with a slot
//   gmStop(account, cs, target, slot, reason) the engine's verb: a job by the player's own stop, a hunt by its own leave
//   gmMute / gmUnmute / gmBan / gmUnban       one account
//   gmSay(account, body)                      one line to everyone
//   gmGrantGold / gmGrantItem / gmGrantLevel  the hero this session views: the server takes no account from the client
//   gmReports(account, open)                  the reports players filed, open ones or all (1326-player-reports.sql)
//   gmReportClose(account, id, note)          Close a report with a note
//   gmRename(account, target, slot, reason)   take a hero's name back (1275 hr_mod_force_rename, through the GM's door)
//   gmEvents(account)                         the live events: scheduled, past and built in (2060-gm-events.sql)
//   gmEventCheck / gmEventMake(account, e)    judge an event and write nothing, or schedule it
//   gmEventEnd(account, id, ends)             end one early or cancel it (ends null), or move its end
//   gmNotices(account)                        what was announced, and whether Discord is set up (2071-gm-notices.sql)
//   gmNoticeCheck / gmNoticeSend(account, n)  judge an announcement and write nothing, or tell the game and Discord
//   gmNoticeMove(account, id, starts, min)    another time for a planned shutdown
//   gmNoticeEnd(account, id)                  cancel it, say the server is back, or take an announcement down
//   gmBugDigest(account)                      the summaries of bug reports, and what they cost (2181-bug-digest.sql)
//   gmBugDigestRun / gmBugDigestSet(.., on)   ask for one now, or turn the daily one on or off
// A new key per press: a lost answer leaves nothing in flight the server would double, and a repeat of a stop or a mute is harmless.
// A grant re-reads the account's open heroes: the purse is theirs too.
// ════════════════════════════════════════════════════════════════════════
import { askGm, throughLock } from './gm-lock.js';

const key = () => globalThis.crypto.randomUUID();

/* Every ask goes through the lock (./gm-lock.js): a tool that wants a new code asks for one and is sent again, with a key of its own. */
const ask = askGm;

export const gmOnline = (account) => ask(account, 'gm_online', () => account.server.rpc('hr_gm_online', {}));
export const gmHero = (account, target, slot) => ask(account, 'gm_hero', () => account.server.rpc('hr_gm_hero', { p_target: target, p_slot: Number.isInteger(slot) ? slot : null }));
export const gmMute = (account, target, minutes, reason) => ask(account, 'gm_mute', () => account.server.rpc('hr_gm_mute', { p_target: target, p_minutes: minutes, p_reason: reason, p_idem: key() }));
export const gmUnmute = (account, target, reason) => ask(account, 'gm_unmute', () => account.server.rpc('hr_gm_unmute', { p_target: target, p_reason: reason, p_idem: key() }));
export const gmBan = (account, target, reason) => ask(account, 'gm_ban', () => account.server.rpc('hr_gm_ban', { p_target: target, p_reason: reason, p_idem: key() }));
export const gmUnban = (account, target, reason) => ask(account, 'gm_unban', () => account.server.rpc('hr_gm_unban', { p_target: target, p_reason: reason, p_idem: key() }));
export const gmSay = (account, body) => ask(account, 'gm_say', () => account.server.rpc('hr_gm_say', { p_body: body, p_idem: key() }));
export const gmReports = (account, open) => ask(account, 'gm_reports', () => account.server.rpc('hr_gm_reports', { p_open: open !== false }));
export const gmReportClose = (account, id, note) => ask(account, 'gm_report_close', () => account.server.rpc('hr_gm_report_close', { p_report: id, p_note: note, p_idem: key() }));
export const gmRename = (account, target, slot, reason) => ask(account, 'gm_rename', () => account.server.rpc('hr_gm_rename', { p_target: target, p_slot: Number.isInteger(slot) ? slot : null, p_reason: reason, p_idem: key() }));

/* An event refusal names the box, the language or the event in the way: kept beside the code (game-master-events.js eventRefusal says it). */
const event = async (account, verb, send) => {
  const said = /** @type {any} */ ({});
  const r = await ask(account, verb, async () => { const a = await send(); said.body = a && a.body; return a; }), body = said.body;
  return r.ok || !body || typeof body !== 'object' ? r : { ...r, lang: body.lang, part: body.part, min: body.min, max: body.max, with: body.with };
};
const eventArgs = (e, check) => ({ p_type: e.type, p_pm: e.pm, p_ground: e.ground, p_starts: e.starts, p_ends: e.ends, p_name: e.name, p_said: e.said, p_decor: e.decor, p_check: check, p_idem: check ? null : key() });
export const gmEvents = (account) => event(account, 'gm_event_list', () => account.server.rpc('hr_gm_event_list', {}));
export const gmEventCheck = (account, e) => event(account, 'gm_event_check', () => account.server.rpc('hr_gm_event_make', eventArgs(e, true)));
export const gmEventMake = (account, e) => event(account, 'gm_event_make', () => account.server.rpc('hr_gm_event_make', eventArgs(e, false)));
export const gmEventEnd = (account, id, ends) => event(account, 'gm_event_end', () => account.server.rpc('hr_gm_event_end', { p_event: id, p_ends: ends, p_idem: key() }));

/* What the game and Discord are told (2071-gm-notices.sql), by the Announce page (game-master-announce.js). */
const noticeArgs = (n, check) => ({ p_kind: n.kind, p_words: n.words, p_starts: n.starts, p_minutes: n.minutes, p_game: n.game, p_discord: n.discord, p_check: check, p_idem: check ? null : key() });
export const gmNotices = (account) => event(account, 'gm_notice_list', () => account.server.rpc('hr_gm_notice_list', {}));
export const gmNoticeCheck = (account, n) => event(account, 'gm_notice_check', () => account.server.rpc('hr_gm_notice_send', noticeArgs(n, true)));
export const gmNoticeSend = (account, n) => event(account, 'gm_notice_send', () => account.server.rpc('hr_gm_notice_send', noticeArgs(n, false)));
export const gmNoticeMove = (account, id, starts, minutes) => event(account, 'gm_notice_move', () => account.server.rpc('hr_gm_notice_move', { p_id: id, p_starts: starts, p_minutes: minutes, p_idem: key() }));
export const gmNoticeEnd = (account, id) => event(account, 'gm_notice_end', () => account.server.rpc('hr_gm_notice_end', { p_id: id, p_idem: key() }));
export const gmBugDigest = (account) => ask(account, 'gm_bug_digest', () => account.server.rpc('hr_gm_bug_digest', {}));
export const gmBugDigestRun = (account) => ask(account, 'gm_bug_digest_run', () => account.server.rpc('hr_gm_bug_digest_run', { p_idem: key() }));
export const gmBugDigestSet = (account, on) => ask(account, 'gm_bug_digest_set', () => account.server.rpc('hr_gm_bug_digest_set', { p_on: on === true, p_idem: key() }));

/** The stop: a read through the engine, so no envelope lands on the hero this session views. */
export async function gmStop(account, cs, target, slot, reason) {
  return throughLock(account, async () => { const r = await cs.edgeIntent('gm_stop', { gm: { target, slot, reason } }, true); return r && r.ok && r.body ? r.body : r; });
}

async function granted(account, r) {
  if (r.ok && account && typeof account.characters === 'function') {
    await Promise.all(account.characters().filter((o) => o && o.status !== 'closed' && typeof o.load === 'function').map((o) => o.load()));
  }
  return r;
}
export const gmGrantGold = async (account, cs, amount, reason) => granted(account, await ask(account, 'gm_grant_gold', () => account.server.rpc('hr_gm_grant_gold', { p_slot: cs.slot, p_amount: amount, p_reason: reason, p_idem: key() })));
export const gmGrantItem = async (account, cs, item, qty, reason) => granted(account, await ask(account, 'gm_grant_item', () => account.server.rpc('hr_gm_grant_item', { p_slot: cs.slot, p_item: item, p_qty: qty, p_reason: reason, p_idem: key() })));
export const gmGrantLevel = async (account, cs, level, reason) => granted(account, await ask(account, 'gm_grant_level', () => account.server.rpc('hr_gm_grant_level', { p_slot: cs.slot, p_level: level, p_reason: reason, p_idem: key() })));
