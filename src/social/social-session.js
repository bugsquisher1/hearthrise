// ════════════════════════════════════════════════════════════════════════
// src/social/social-session.js — ONE ACCOUNT'S SOCIAL SIDE: CHAT, WHISPERS,
// FRIENDS, BLOCKS AND INSPECT, OWNED BY ITS AccountSession.
//
// The AccountSession makes one (src/session/account-session.js, `social`) when
// it is given the realtime seam, and destroys it on sign-out. Nothing here is a
// global: every window reads it through ctx.account.social.
//   chat        ChatStore (src/social/chat-store.js)
//   whispers    WhisperStore (src/social/whispers.js)
//   friends     FriendStore (src/social/friends.js)
//   blocks      BlockStore (src/social/blocks.js)
//   start()     the first reads, then hr_social_poll every CHAT_LIMITS.friendsPollMs
//               (the friends' online state, this account's presence stamp and the
//               players-online count, one request: 2027-02-17-social-poll.sql)
//   reread()    hr_social_state alone, after a friend or block change, and on the
//               inbox's pushed nudge: another account's friend ask, answer or
//               removal named this one (1091-social-nudge.sql), coalesced to one
//               read per CHAT_LIMITS.friendsNudgeGapMs. An answer to an older read
//               than one already shown is not shown.
//   onNudge(fn) the same coalesced burst, handed on with nothing in it: a trade offer
//               made to or by this account rides the one nudge (1095-offer-nudge.sql),
//               so the Trade watch (src/shell/offer-watch.js) reads its own view then
//   online      PlayersOnline (src/social/players-online.js): the server's count
//               of characters playing (the poll stamps this account's open ones)
//   inspect(t)  hr_inspect for a target; the answer is `inspected` until the next
//   menuProviders()  this system's right-click entries (src/data/social-menu.js
//               rows), for the shell's one context menu
//   want(tab)   ask the chat window to show a tab (a new whisper)
// ════════════════════════════════════════════════════════════════════════
import { CHAT_LIMITS } from '../data/chat-channels.js';
import { ChatStore } from './chat-store.js';
import { WhisperStore } from './whispers.js';
import { FriendStore } from './friends.js';
import { BlockStore } from './blocks.js';
import { inspectOf } from './inspect.js';
import { PlayersOnline } from './players-online.js';

/* How long heroes opening together wait for each other before the one poll that stamps them. */
const OPEN_STAMP_MS = 400;

export class SocialSession {
  /**
   * @param {object} o
   * @param {object} o.account    the AccountSession
   * @param {object} [o.realtime] createSocialRealtime(...) (src/social/realtime.js)
   * @param {{setTimer?: Function, clearTimer?: Function, later?: any, now?: () => number}} [o.timers]  `later`: the chat's catch-up timer
   */
  constructor(o) {
    this._account = o.account;
    this._timers = o.timers || {};
    this._listeners = new Set();
    this._poll = null;
    this._away = false; this._askedAt = -Infinity;   // setAway; the last social poll
    this._nowMs = this._timers.now || (() => Date.now());
    this._later = this._timers.later || ((fn, ms) => setTimeout(fn, ms));
    this._rt = o.realtime || null;
    this._offNudge = null; this._nudgeDue = false; this._nudgeAt = -Infinity; this._dead = false;
    this._nudgeFns = new Set();   // onNudge: who else answers the burst
    this._clanFns = new Set(); this._offClan = null;   // onClan: a clan's invite or removal of this account (1127-clan-nudge.sql)
    this.clanWords = 0;   // how many clan words arrived: an open Clan window reads its roster again when this moves (windows/clan.js)
    this._readSent = 0; this._readShown = 0;   // the reads' send order: an older answer never replaces a newer one
    this.inspected = null;
    this.wanted = null;
    const reread = () => this.reread();
    /* A public topic's pushed line from a player this account blocked is dropped by the chat (realtime.js). */
    this.chat = new ChatStore({ account: o.account, realtime: o.realtime, later: this._timers.later,
      blocked: (id) => !!this.blocks && this.blocks.has(id) });
    this.whispers = new WhisperStore({ account: o.account, realtime: o.realtime });
    this.friends = new FriendStore({ account: o.account, reread });
    this.blocks = new BlockStore({ account: o.account, reread,
      onBlocked: (id) => { this.chat.hideFrom(id); this.whispers.hideFrom(id); } });
    this._offs = [this.chat.subscribe(() => this._changed()), this.whispers.subscribe(() => this._changed())];
    /* The server's count of characters playing, answered by each social poll for the account's open slots (players-online.js). */
    this.online = new PlayersOnline({ changed: () => this._changed(),
      slots: () => (typeof o.account.characters === 'function' ? o.account.characters().map((cs) => cs.slot) : []) });
  }

  subscribe(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn); }
  _changed() { for (const fn of Array.from(this._listeners)) { try { fn(); } catch (e) { console.error('[social] a listener failed', e); } } }

  /** The account's open characters' slot this account speaks for (the viewed one). */
  _slot() { const v = this._account.viewed; return Number.isInteger(v) ? v : null; }

  /** The first reads once a character is open, then the friends poll. */
  start() {
    if (this._poll !== null) return;
    const set = this._timers.setTimer || ((fn, ms) => setInterval(fn, ms));
    this._poll = set(() => { if (!this._away || this._nowMs() - this._askedAt >= CHAT_LIMITS.friendsPollAwayMs) this._presence(); }, CHAT_LIMITS.friendsPollMs);
    this.chat.start();
    this.whispers.load();
    const uid = this._account.userId;
    if (this._rt && typeof this._rt.social === 'function' && typeof uid === 'string') this._offNudge = this._rt.social(uid, () => this._nudged(), () => this._nudged());
    if (this._rt && typeof this._rt.clan === 'function' && typeof uid === 'string') this._offClan = this._rt.clan(uid, (w) => this._clanWord(w));
    this._presence();
    /* A HERO THAT OPENS IS STAMPED OPEN NOW, not at the next poll (QA pass 9 shot 42). The server pushes a hero's frames and nudges only while its
       character_presence stamp is fresh (hr_frame_wanted), and the poll above names only who is open already: after a reload, a recruit or a Play
       the others had no stamp for up to friendsPollMs, so a hunt that ended in that gap told them nothing and, home and idle, nothing ever would
       (their tabs read 'Hunting' until a switch). One poll for however many open together. */
    if (typeof this._account.subscribe === 'function') this._offs.push(this._account.subscribe((why) => { if (why === 'opened') this._stampOpened(); }));
  }

  _stampOpened() {
    this.whispers.recheck();   // ...and its saved read marks may be newer than any hero's open before it
    if (this._stampDue) return;
    this._stampDue = true;
    this._later(() => { this._stampDue = false; if (!this._dead && !this._away) this._presence(); }, OPEN_STAMP_MS);
  }

  /* THE NUDGE: one reread now, or at the end of the gap since the last; a nudge while one waits is covered by it. */
  _nudged() {
    if (this._nudgeDue || this._dead) return;
    this._nudgeDue = true;
    this._later(() => {
      this._nudgeDue = false;
      if (this._dead) return;
      this._nudgeAt = this._nowMs();
      this.reread().catch(() => {});
      for (const fn of Array.from(this._nudgeFns)) { try { fn(); } catch (e) { console.error('[social] a nudge listener failed', e); } }
    }, Math.max(0, this._nudgeAt + CHAT_LIMITS.friendsNudgeGapMs - this._nowMs()));
  }

  /* A CLAN'S WORD (1127-clan-nudge.sql; QA pass 15 B): removed, the chat follows the server's channels again at once, so the Clan tab goes;
     every word is handed to who listens (src/shell/social-watch.js says it). */
  _clanWord(w) {
    if (this._dead || !w) return;
    this.clanWords += 1;
    if (w.kind === 'removed') this.chat.refresh();
    for (const fn of Array.from(this._clanFns)) { try { fn(w); } catch (e) { console.error('[social] a clan listener failed', e); } }
  }

  /** A clan's invite of this account or removal of it: fn({ kind, clan, tag, clanId, by }). @returns {() => void} */
  onClan(fn) { this._clanFns.add(fn); return () => this._clanFns.delete(fn); }

  /** The inbox's nudge, once per coalesced burst (and after every (re)join), with nothing in it. @returns {() => void} */
  onNudge(fn) { this._nudgeFns.add(fn); return () => this._nudgeFns.delete(fn); }

  /** The page has been hidden a while (AccountSession.setPageHidden): the poll slows to the presence stamp that keeps this
      account online for its friends; shown again it reads at once. Chat and whispers are pushed, not polled: they stay. */
  setAway(on) {
    const was = this._away === true;
    this._away = on === true;
    if (was && !this._away && this._poll !== null) this._presence();
  }

  /* One social poll, ONE request (beta cost 2026-11-01: it was two, 2 of a hunt's 8.3 requests a minute): the friends read (the
     account's presence for its friends) and the online count (which stamps the open characters present). A session the
     server refused (signed out, offline) shows no count. */
  async _presence() {
    this._askedAt = this._nowMs();
    const slot = this._slot();
    let ans = null;
    /* Hidden, it names no character: the account stays online for its friends, but a hero nobody is watching is not stamped
       watched, so the world tick folds its settles and pushes it no frames (character_presence, hr_frame_wanted). */
    const slots = this._away ? [] : this.online.slots();
    const seq = ++this._readSent;
    try { if (slot !== null) ans = await this._account.server.rpc('hr_social_poll', { p_slot: slot, p_slots: slots }); } catch (e) { ans = null; }
    const read = !!ans && this._applyRead(ans, seq);
    return this.online.take(read ? ans.body : null);
  }

  /** hr_social_state: friends, requests and blocks, replaced whole. */
  async reread() {
    const slot = this._slot();
    if (slot === null) return false;
    const seq = ++this._readSent;
    return this._applyRead(await this._account.server.rpc('hr_social_state', { p_slot: slot }), seq);
  }

  /* True when the server answered. The lists move only for a read sent after the one they show: a poll sent before a nudge's
     reread and answered after it would put the ask back out, and its alert (social-watch.js) would go, never to return. */
  _applyRead(ans, seq) {
    const b = ans.body;
    if (!ans.ok || !b || b.ok !== true) return false;
    if (seq < this._readShown) return true;
    this._readShown = seq;
    this.friends.apply(b);
    this.blocks.apply(b.blocks);
    this._changed();
    return true;
  }

  async inspect(target) {
    this.inspected = { pending: true, name: target.name || null };
    this._changed();
    const r = await inspectOf(this._account.server, target.id || target.name, target.slot);
    this.inspected = r.ok ? r.view : { error: r.error, name: target.name || null };
    this._changed();
    return r;
  }

  want(tab) { this.wanted = tab; this._changed(); }

  /** Is a target this account? */
  isSelf(t) { return !!t && !!t.id && t.id === this._account.userId; }

  /**
   * This system's right-click entries, by MENU_ENTRIES id. `ui` is the menu's
   * { open(windowId) } so an entry can show a window; nothing here draws.
   */
  menuProviders() {
    const other = (t) => t.kind === 'player' && !!t.id && !this.isSelf(t);
    return {
      inspect: { inspect: { when: (t) => t.kind === 'player' && !!(t.id || t.name), run: (t, ui) => { ui.open('inspect'); return this.inspect(t); } } },
      whispers: { message: { when: (t) => other(t) && !this.blocks.has(t.id), run: (t, ui) => {
        const tab = this.whispers.open(t.id, t.name);
        if (tab) { this.want(tab); ui.open('chat'); }
      } } },
      friends: {
        'friend-add': { when: (t) => other(t) && this.friends.read && !this.friends.isFriend(t.id) && !this.friends.asked(t.id) && !this.blocks.has(t.id),
          run: (t) => this.friends.request(t.id) },
        'friend-remove': { when: (t) => other(t) && (this.friends.isFriend(t.id) || this.friends.asked(t.id)), run: (t) => this.friends.remove(t.id) },
      },
      blocks: {
        block: { when: (t) => other(t) && !this.blocks.has(t.id), run: (t) => this.blocks.set(t.id, true) },
        unblock: { when: (t) => other(t) && this.blocks.has(t.id), run: (t) => this.blocks.set(t.id, false) },
      },
    };
  }

  destroy() {
    const clear = this._timers.clearTimer || ((h) => clearInterval(h));
    if (this._poll !== null) clear(this._poll);
    this._poll = null;
    this._dead = true;
    if (this._offNudge) this._offNudge();
    if (this._offClan) this._offClan();
    this._clanFns.clear();
    this._nudgeFns.clear();
    for (const off of this._offs) off();
    this.online.destroy();
    this.chat.destroy();
    this.whispers.destroy();
    this._listeners.clear();
  }
}
