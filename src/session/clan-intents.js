// ════════════════════════════════════════════════════════════════════════
// src/session/clan-intents.js — THE CLAN'S VERBS AND READS (lane/c-social, FB-12; supabase/migrations/1041-social-clans.sql).
//
// A clan is the ACCOUNT's (25-7): every call here names the account through its session and nothing about it or the clan beyond an id or
// a typed name. The server decides who may do what, the price and every count. Reads are asked when the Clan window opens or after a
// change, never on a timer (the roster is a panel-open read, 30 a minute).
//   readRoster(account)                 hr_clan_roster: the account's clan and members, or the invites waiting for it, and the price
//   browse(account, query)              hr_clan_browser: clans by name or tag, members first
//   found(account, cs, name, tag, policy, price)   hr_clan_found: MONEY, at the price the server last quoted (a forged price is refused
//                                       quote_changed); the founding hero's slot and a fresh key; the character is re-read after
//   foundCheck(account, name, tag)      hr_clan_name_check: the founding's own refusal for a name and tag, asked before the price
//   join / decline / leave / invite / kick / rank / setPolicy   the server's verbs, one ask each
//   askJoin / withdrawAsk / answerAsk / claim   a request to an invite-only clan, its answer, and an absent leader's place (1572-clan-basics.sql)
// After a membership change the chat re-reads its channels (the Clan tab follows the server's answer, never this file).
// Every answer is checked for shape: a malformed one is a refusal, never a guess.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { CLAN_RANKS, CLAN_POLICIES, CLAN_RULES } from '../data/clans.js';
import { t } from '../data/player-text.js';
import { mapOf } from './clan-map.js';
import { supplyOf } from './clan-supply.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const int = (v) => (Number.isSafeInteger(v) ? v : null);
const str = (v, max) => (typeof v === 'string' && v.length <= (max || 64) ? v : null);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
const usable = (account) => !!account && !!account.server && typeof account.server.rpc === 'function';

/** A clan's card as the server sent it, or null: { id, name, tag, policy, members, active, online, cap, leader, mine, invited, invitedBy, expiresMs }. */
export function cardOf(c) {
  const o = obj(c);
  if (!o || typeof o.id !== 'string' || !UUID.test(o.id) || !str(o.name, 24)) return null;
  return {
    id: o.id, name: o.name, tag: str(o.tag, 8), policy: CLAN_POLICIES.includes(o.join_policy) ? o.join_policy : 'open',
    members: int(o.members) ?? 0, active: int(o.active), online: int(o.online), cap: int(o.member_cap), leader: str(o.leader, 24),
    mine: o.mine === true, invited: o.invited === true, invitedBy: str(o.invited_by, 24), expiresMs: int(o.expires_ms),
    request: o.request === 'pending' || o.request === 'declined' ? o.request : null,
  };
}

/** A roster row: { id, name, slot, role, level, online, doing, joinedMs }, or null. */
export function memberOf(m) {
  const o = obj(m);
  if (!o || typeof o.id !== 'string' || !UUID.test(o.id) || !str(o.name, 24) || !CLAN_RANKS.includes(o.role)) return null;
  const doing = obj(o.doing);
  return { id: o.id, name: o.name, slot: int(o.slot), role: o.role, level: int(o.level), online: o.online === true,
    doing: doing && typeof doing.kind === 'string' ? { kind: doing.kind, hunt: str(doing.hunt), trade: str(doing.trade), by: str(doing.name) } : null, joinedMs: int(o.joined_ms) };
}

/* One ask: `call(server)` names the RPC (so tests/client-intent-surface.mjs reads every name this file sends). */
async function ask(account, verb, call) {
  if (!usable(account)) return { ok: false, error: 'bad_intent' };
  return askVia(account, verb, async () => {
    const ans = await call(account.server);
    const b = ans && obj(ans.body);
    if (!(ans && ans.ok && b && b.ok === true)) {
      return { ok: false, error: (b && typeof b.error === 'string' && b.error) || (ans && ans.error) || 'refused', verb: 'clan',
        price: int(b && b.price) };
    }
    return { ok: true, body: b };
  });
}

/** The chat follows the server's channels again (the Clan tab appears or goes with the server's next answer). */
function chatAgain(account) {
  const chat = account && account.social && account.social.chat;
  if (chat && typeof chat.refresh === 'function') chat.refresh();
}

/* Who is invited: by the account's id, or by the invitation's own where the server names nobody's (2124). `at` is what takes it back. */
function invitedOf(p) {
  if (!obj(p) || !str(p.name, 24)) return null;
  const id = UUID.test(String(p.id)) ? p.id : null, at = id || (UUID.test(String(p.invite)) ? p.invite : null);
  return at ? { id, at, name: p.name, expiresMs: int(p.expires_ms) } : null;
}

/* The Clan window's door follows the invites the server holds (social-session.js clanDoor). */
function invitesAre(account, ids) {
  const s = account && account.social;
  if (s && typeof s.setClanInvites === 'function') s.setClanInvites(ids);
}

/**
 * The account's clan: { ok, clan: card|null, role, me, members: [member], invited: [person], invites: [card], price } or a refusal.
 * `price` is the server's founding price (shown only while the account is in no clan). `asked`: the clans this account asked to join; `requests`: who asks
 * to join this clan (a leader's or an officer's); `leadership`: { awayDays, canClaim, wait, officerDays, memberDays } once the leader has been away long
 * enough for an officer to claim, else null. `openClans`: how many open clans with room are playing, for an account in none; `map`: the Torn Map (./clan-map.js mapOf), `supply`: Supply Requests (./clan-supply.js supplyOf), each or null.
 */
export async function readRoster(account) {
  const r = await ask(account, 'clan_read', (server) => server.rpc('hr_clan_roster', {}));
  if (!r.ok) return r;
  const b = r.body;
  const list = (v) => (Array.isArray(v) ? v : []);
  const invites = list(b.invites).map(cardOf).filter(Boolean);
  invitesAre(account, invites.map((c) => c.id));
  if (account.social) account.social.clanRole = b.clan && CLAN_RANKS.includes(b.role) ? b.role : null;   // the player menu's Invite to Clan
  return { ok: true, clan: cardOf(b.clan), role: CLAN_RANKS.includes(b.role) ? b.role : null, me: str(b.me),
    members: list(b.members).map(memberOf).filter(Boolean),
    invited: list(b.invited).map((p) => invitedOf(p)).filter(Boolean),
    invites, price: int(b.price),
    asked: b.clan ? [] : list(b.requests).map(cardOf).filter(Boolean),
    requests: b.clan ? list(b.requests).map((p) => (obj(p) && str(p.name, 24) && UUID.test(String(p.id)) ? { id: p.id, name: p.name, slot: int(p.slot), level: int(p.level), askedMs: int(p.asked_ms) } : null)).filter(Boolean) : [],
    leadership: leadershipOf(b.leadership), openClans: b.clan ? null : int(b.open_clans), map: mapOf(b.map), supply: supplyOf(b.supply) };
}

/* The absent leader's facts as the server sent them; its own rule decides who may claim (hr_clan_claim_state). */
function leadershipOf(v) {
  const o = obj(v);
  return o ? { awayDays: int(o.away_days), canClaim: o.can_claim === true, wait: str(o.wait), officerDays: int(o.officer_days), memberDays: int(o.member_days) } : null;
}

/** What waits in a clan for this account, as alerts said once a page (src/shell/social-watch.js): [{ id, text }]. An id holds until something newer
    waits, so a line closed stays closed. Pure. */
export function clanWaits(r) {
  const out = [];
  if (!r || !r.ok) return out;
  if (r.map && r.map.owed) out.push({ id: 'clanchest:' + Math.floor(Date.now() / 86400000), text: t('clan.chest_alert') });
  if (!r.clan) { if (r.openClans > 0 && !r.invites.length) out.push({ id: 'clanopen', text: t('clan.open_alert', { count: r.openClans }) }); return out; }
  const name = (r.clan.tag ? '[' + r.clan.tag + '] ' : '') + r.clan.name, n = r.requests.length, l = r.leadership;
  if (n) out.push({ id: 'clanasks:' + r.clan.id + ':' + Math.max(...r.requests.map((q) => q.askedMs || 0)),
    text: n === 1 ? t('clan.request_alert', { by: r.requests[0].name, name }) : t('clan.requests_alert', { count: n, name }) });
  if (l && l.canClaim) out.push({ id: 'clanlead:' + r.clan.id + ':' + Math.floor(Date.now() / 86400000 - (l.awayDays || 0)), text: t('clan.claim_alert', { name }) });
  return out;
}

/** Clans by name or tag (empty query: every clan, members first): { ok, clans: [card], mine } or a refusal. */
export async function browse(account, query) {
  const q = typeof query === 'string' ? query.trim().slice(0, 24) : '';
  const r = await ask(account, 'clan_browse', (server) => server.rpc('hr_clan_browser', { p_query: q || null, p_limit: 50 }));
  if (!r.ok) return r;
  return { ok: true, clans: (Array.isArray(r.body.clans) ? r.body.clans : []).map(cardOf).filter(Boolean), mine: str(r.body.mine) };
}

/**
 * THE NAME AND TAG ARE CHECKED BEFORE THE PRICE IS ASKED (QA pass 15 B: "Name must be 3 to 24..." came only after the 100,000 gp "Confirm"). The
 * server's own shape rules (hr_clan_name_fault, in its order: bad_name, name_charset, bad_tag), mirrored so a typo is said at once with no read;
 * foundCheck then asks the server for the rest (its blocked and staff words, a taken name or tag), and the founding checks all of it again before
 * any charge. The refusal code, or null when the shape is the server's. Pure.
 */
export function foundFault(name, tag) {
  const n = String(name || '').replace(/\s+/g, ' ').trim();
  const g = String(tag || '').trim().toUpperCase();
  if (n.length < CLAN_RULES.nameMin || n.length > CLAN_RULES.nameMax) return 'bad_name';
  if (!/^[A-Za-z0-9][A-Za-z0-9 _'’.-]*[A-Za-z0-9]$/.test(n)) return 'name_charset';
  if (g.length < CLAN_RULES.tagMin || g.length > CLAN_RULES.tagMax || !/^[A-Z0-9]+$/.test(g)) return 'bad_tag';
  return null;
}

/* What the server's name check may answer before the price: the founding's own codes for a name and a tag (1129-clan-review-d.sql). */
const NAME_FAULTS = new Set(['bad_name', 'name_charset', 'name_blocked', 'name_reserved', 'bad_tag', 'tag_blocked', 'tag_reserved', 'name_taken', 'tag_taken']);

/** Would the server found a clan by that name and tag? ONE read, hr_clan_name_check (1129-clan-review-d.sql; Security part D, D-2: a staff word
    like "Game Master" [GM] is refused, and said before the 100,000 gp ask): the founding's own refusal code, or null (free, or the read failed
    or was refused for another reason: the server answers the press then, before any charge). */
export async function foundCheck(account, name, tag) {
  const r = await ask(account, 'clan_name_check', (server) => server.rpc('hr_clan_name_check', {
    p_name: String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40), p_tag: String(tag || '').trim().toUpperCase().slice(0, 8) }));
  return !r.ok && NAME_FAULTS.has(r.error) ? r.error : null;
}

/** Found a clan at the price the server quoted. The character is re-read so the purse changes only from the envelope. */
export async function found(account, cs, name, tag, policy, price) {
  if (!cs || !Number.isInteger(cs.slot) || !Number.isSafeInteger(price)) return { ok: false, error: 'bad_intent' };
  const r = await ask(account, 'clan_found', (server) => server.rpc('hr_clan_found', { p_slot: cs.slot, p_name: String(name || ''), p_tag: String(tag || ''),
    p_policy: CLAN_POLICIES.includes(policy) ? policy : 'open', p_price: price, p_idem: globalThis.crypto.randomUUID() }));
  if (typeof cs.load === 'function') await cs.load();
  if (r.ok) chatAgain(account);
  return r.ok ? { ok: true, clan: cardOf(r.body.clan) } : r;
}

const change = (verb, callOf) => async (account, ...a) => {
  const r = await ask(account, verb, (server) => callOf(server, ...a));
  if (r.ok) chatAgain(account);
  return r.ok ? { ok: true } : r;
};
/** Join a clan (open, or one that invited this account). */
export const join = change('clan_join', (server, id) => server.rpc('clan_join', { p_clan_id: id }));
/** Say no to a clan's invite (1129-clan-review-d.sql): the invite goes, and that clan can't ask again for CLAN_RULES.invite days. No membership
    moves, so the chat's channels are not read again. */
export async function decline(account, id) {
  const r = await ask(account, 'clan_invite_decline', (server) => server.rpc('hr_clan_invite_decline', { p_clan: id }));
  const held = r.ok && account.social && account.social.clanInvites;
  if (held) invitesAre(account, Array.from(held).filter((c) => c !== id));
  return r.ok ? { ok: true } : r;
}
/** Leave the clan (a leader passes it on; the last one out disbands it). */
export const leave = change('clan_leave', (server) => server.rpc('clan_leave', {}));
/** Invite a character by name (a leader or an officer). */
export const invite = change('clan_invite_by_name', (server, target) => server.rpc('hr_clan_invite', { p_target: String(target || '').trim().slice(0, 40) }));
/** Remove a member (a leader, or an officer for a member); no ban. */
export const kick = change('clan_kick', (server, id) => server.rpc('clan_kick', { p_user_id: id, p_ban_hours: 0 }));
/** Withdraw an invite. */
export const revoke = change('clan_invite_revoke', (server, id) => server.rpc('clan_invite_revoke', { p_user_id: id }));
/** Set a member's rank, or hand the clan on (the leader). */
export const rank = change('clan_rank', (server, id, r) => server.rpc('hr_clan_rank', { p_target: id, p_rank: r }));
/** Ask an invite-only clan to let this account in, or take the request back. No membership moves. */
export const askJoin = change('clan_request', (server, id) => server.rpc('hr_clan_request', { p_clan: id }));
export const withdrawAsk = change('clan_request_withdraw', (server, id) => server.rpc('hr_clan_request_withdraw', { p_clan: id }));
/** Let the account that asked in, or decline it (a leader or an officer). */
export const answerAsk = change('clan_request_answer', (server, id, yes) => server.rpc('hr_clan_request_answer', { p_user: id, p_accept: yes === true }));
/** Take the leadership from a leader who stopped playing (the server's stamps decide). */
export const claim = change('clan_claim', (server) => server.rpc('hr_clan_claim', {}));
/** Open or invite only. */
export const setPolicy = change('clan_policy', (server, p) => server.rpc('clan_join_policy_set', { p_policy: p }));
