// ════════════════════════════════════════════════════════════════════════
// src/social/friends.js — THE FRIENDS LIST AND ITS REQUESTS, AS THE SERVER SAYS.
//
// One FriendStore per AccountSession (owned by its SocialSession, which reads
// hr_social_state and hands the answer to apply()). Everything shown is the
// server's: names, online, and what a friend is doing (hunting where / in
// town) — the server tells only accepted friends, and hides a character whose
// presence is quiet.
//   friends()   [{ id, name, slot, online, doing: { kind: 'hunting'|'working'|'town', hunt, trade?, by? } | null }]
//               and what 1650-friend-marks.sql adds, each undefined while the server doesn't send it: seenMin (minutes since the player was
//               last online; null: not said), favorite, note (this account's own, null: none), clan ({ name, tag }, null: none, or hidden)
//   incoming()  [{ id, name, slot, level, role }]  asks made to this account
//   outgoing()  [{ id, name, slot }]  asks this account made
// A person is an ACCOUNT named by its current character (the hero on screen):
// `slot` is that hero, `doing` is what that hero does.
//   isFriend(id) / asked(id)
//   marked(id, b)  this account's star and note on a friend, as the server just answered them (./friend-more.js asks)
//   request(target) / answer(id, accept) / remove(id): ONE rpc each; the list
//               moves only when the next hr_social_state says so (the
//               SocialSession re-reads after every answer)
// A target is a user id or a claimed display name; the server resolves it.
// ════════════════════════════════════════════════════════════════════════

import { askVia } from '../session/intent-ledger.js';
import { t } from '../data/player-text.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HUNT = /^[a-z0-9_]{1,64}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const nameOf = (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 24) : t('social.adventurer'));

/** One person as the server answered it, or null. `slot` is the character the name is (hr_social_person, 2027-01-17):
    the menu targets THAT hero, so the gear an Inspect shows is the hero the row names. */
export function personOf(p) {
  if (!(isObj(p) && typeof p.id === 'string' && UUID.test(p.id))) return null;
  return { id: p.id, name: nameOf(p.name), slot: Number.isInteger(p.slot) && p.slot >= 0 && p.slot <= 32 ? p.slot : null };
}

/** What a row, a press and the server name a person by: the account's id, or the hero's name where the server answered none. Pure. */
export const atOf = (p) => p.id || p.name;

/** A person this account asked, blocked or invited, as the server answered it: one it names with no id (2124) is a row like any other, by its name. */
export function askedOf(p) {
  return personOf(p) || (isObj(p) && p.id == null && typeof p.name === 'string' && p.name.trim() ? { id: null, name: nameOf(p.name), slot: null } : null);
}

function doingOf(d) {
  if (!isObj(d)) return null;
  /* 1586-friend-main-hero.sql: `name` only where another of the account's heroes is the one at it (the row names the first) */
  const by = typeof d.name === 'string' && d.name.trim() ? { by: d.name.trim().slice(0, 24) } : {};
  if (d.kind === 'hunting' && typeof d.hunt === 'string' && HUNT.test(d.hunt)) return Object.assign({ kind: 'hunting', hunt: d.hunt }, by);
  /* WORKING-HEROES (1425-working-heroes.sql): a hero on a trade job, its trade's id ('mining') */
  if (d.kind === 'working' && typeof d.trade === 'string' && HUNT.test(d.trade)) return Object.assign({ kind: 'working', hunt: null, trade: d.trade }, by);
  if (d.kind === 'town') return { kind: 'town', hunt: null };
  return null;
}

const ID = /^[a-z0-9_]{1,40}$/;
const idOf = (v) => (typeof v === 'string' && ID.test(v) ? v : null);
/** The most a friend's note holds (hr_friend_mark's own limit). */
export const NOTE_MAX = 90;

const markOf = (f) => ({ favorite: typeof f.favorite === 'boolean' ? f.favorite : undefined, note: typeof f.note === 'string' ? f.note.slice(0, NOTE_MAX) || null : f.note === null ? null : undefined });
/** A clan's name and tag beside a player: null for none, undefined when the server doesn't say. */
export const clanOf = (c) => (c === null ? null : isObj(c) && typeof c.name === 'string' && c.name ? { name: c.name.slice(0, 24), tag: typeof c.tag === 'string' ? c.tag.slice(0, 8) : '' } : undefined);

function friendOf(f) {
  const p = personOf(f);
  return p && Object.assign(p, { online: f.online === true, doing: doingOf(f.doing), seenMin: Number.isInteger(f.seen_min) && f.seen_min >= 0 ? f.seen_min : null,
    clan: clanOf(f.clan) }, markOf(f));
}

export class FriendStore {
  /** @param {{ account: object, reread: () => Promise<any> }} o */
  constructor(o) {
    this._account = o.account;
    this._reread = o.reread;
    this._friends = [];
    this._in = [];
    this._out = [];
    this.read = false;
  }

  /** The server's answer (hr_social_state) replaces the lists whole. */
  apply(b) {
    const list = (v) => (Array.isArray(v) ? v.slice(0, 250).map(askedOf).filter(Boolean) : []);
    this._friends = Array.isArray(b.friends) ? b.friends.slice(0, 250).map(friendOf).filter(Boolean) : [];
    this._in = (Array.isArray(b.incoming) ? b.incoming.slice(0, 250) : []).map((f) => { const p = personOf(f); return p && Object.assign(p, { level: Number.isInteger(f.level) ? f.level : null, role: idOf(f.role) }); }).filter(Boolean);
    this._out = list(b.outgoing);
    this.read = true;
  }

  friends() { return this._friends.slice(); }
  incoming() { return this._in.slice(); }
  outgoing() { return this._out.slice(); }
  isFriend(id) { return this._friends.some((f) => f.id === id); }
  asked(at) { return this._out.some((f) => atOf(f) === at); }

  /* One ask (intent-ledger.js) from the send until the re-read: the pressed control waits on it. */
  _settled(verb, send) {
    return askVia(this._account, verb, async () => {
      const ans = await send();
      const b = ans.body;
      const ok = !!(ans.ok && b && b.ok === true);
      if (ok) await this._reread();
      return ok ? { ok: true, state: b.state || null } : { ok: false, error: (b && typeof b.error === 'string' && b.error) || ans.error || 'refused' };
    });
  }

  request(target) {
    const tt = String(target || '').trim().slice(0, 40);
    if (!tt) return Promise.resolve({ ok: false, error: 'no_player' });
    return this._settled('friend_request', () => this._account.server.rpc('hr_friend_request', { p_target: tt }));
  }
  answer(id, accept) { return this._settled('friend_answer', () => this._account.server.rpc('hr_friend_answer', { p_target: String(id), p_accept: accept === true })); }
  marked(id, b) { this._friends = this._friends.map((f) => (f.id === id ? Object.assign({}, f, markOf(b)) : f)); }
  remove(id) { return this._settled('friend_remove', () => this._account.server.rpc('hr_friend_remove', { p_target: String(id) })); }
}
