// ════════════════════════════════════════════════════════════════════════
// src/session/account-session.js — ONE LOGIN, AND THE CHARACTERS IT PLAYS.
//
// An AccountSession is created once per page for the account signed in on it.
// It holds the auth (src/net/auth.js), the tab's own session id, one server
// link (src/session/server.js) carrying the account's token, and the
// CharacterSessions it has open — up to the SERVER's concurrent limit at once
// (`account.max_concurrent` in any envelope it has read; until the server has
// stated it, one), never above SESSION_CONFIG.maxConcurrentCharacters (the
// tab's own ceiling on connections), each with its own connection, record and
// listeners. `viewed` is the slot the screen shows: a VIEW pointer, never a
// "current player" — switching it touches no CharacterSession, so the others
// keep their records, topics and timers and keep playing on the server.
//
//   roster()      which slots this account owns and which hold a character
//                 (its name and combat level), read from the server (hr_load
//                 per owned slot; `hero_slots`: all four, every account's from its first second, 1036). A slot the server
//                 did not answer for is `unknown`: never empty, what it last said of it stands, and it is asked again by itself
//   notOpen()     the roster's heroes this tab has not open (the character strip
//                 lists them as one-press opens, so no hero seems missing after a
//                 reload that reopened only the tab's own: Andy 2026-11-09)
//   purse()       the account's gold as the newest answer any open hero read says it
//                 ({ gold, v }: state.gold at wallet version state.gold_v), or null; a newer
//                 one re-renders every other open hero (CharacterSession.notePurse)
//   create(slot, name, colors, key, set)  ask the server to make the hero in an owned slot:
//                 ONE intent (hr_create_hero) with its name, four dye indices and the starter set
//                 picked (start-kit.js STARTER_SETS: the server checks it and pays the kit once);
//                 a slot holding an unnamed character (roster `unnamed`) is named by it
//   open(slot)    a CharacterSession for the slot: loaded (a first read the server did not answer is asked again), then connected
//   backOnline()  the server can be reached again (boot.js): every open hero re-reads, and an unknown roster is asked again
//   close(slot)   leave and forget one character
//   view(slot)    show another open character (viewed): only it streams live; it asks one settle, the one left goes quiet
//   limit()       how many may play at once, as the server says
//   lastOpen()    what this tab had open when it last stood ({ slots, viewed }, the tab store: SESSION_CONFIG.openKey,
//                 written on every open, close and view), for this login only, or null: a reload reopens those
//                 (src/app/boot.js); display state, never authority (the roster says what still exists)
//   forgetOpen()  drop that record (a new sign-in starts at the characters screen)
//   findItems(q)  where an item is across this account's characters
//                 (hr_account_items: bags and worn sets by character, and the
//                 account's one storage, slot null; read by the server)
//   signOut()     close every character, tell the server this client is gone
//                 (hr_presence_leave: the players-online count and the friends'
//                 dot drop the account at once), then auth.signOut() (every copy)
//   social        the account's chat, whispers, friends and blocks: what the
//                 `social` factory made for it (src/social/social-session.js,
//                 handed in by src/app/boot.js), started once a character is
//                 open, ended on sign-out
//   coach         what the coach has taught this ACCOUNT (src/session/account-coach.js), handed to
//                 each CharacterSession it opens (cs.accountCoach); a change repaints every open hero
//   townOf(slot)  that character's TownPresence (src/session/town-presence.js):
//                 who else stands in its town and where, made when it opens,
//                 left and destroyed when it closes
// ════════════════════════════════════════════════════════════════════════

import { SESSION_CONFIG } from './config.js';
import { CharacterSession } from './character-session.js';
import { TownPresence } from './town-presence.js';
import { SCENE_MAPS } from '../data/world/maps/index.js';
import { levelOf, outfitOf } from './character-sections.js';
import { heroSprite } from './hero-look.js';
import { assignmentOf } from './party-sections.js';
import { PartyPeers } from './party-peers.js';
import { fuelRunOver } from './hearth-sections.js';
import { createIntentLedger } from './intent-ledger.js';
import { purseOf, newerPurse, storageOf } from './item-sections.js';
import { backOnline } from './page-away.js';
import { lastClimbOf } from './tower-sections.js';
import { AccountCoach } from './account-coach.js';
import { heardNews } from './tab-bus.js';

/* What the account's characters share: the depot (2026-11-27-account-depot.sql) and the
   farm land (2026-12-14-shared-farm.sql). A change to one re-reads the others. */
const SHARED_KINDS = new Set(['farm']);   // 'bank' (the depot) is read through _noteStorage, not re-read

/* How long a sign-out waits for the server to hear that this client is gone (_leavePresence): a healthy answer takes a
   few hundred ms; past this the login is forgotten anyway and the server's own 75 s window ends the presence. A wait on
   this page only, no rule of the game, so it is not a SESSION_CONFIG knob (the hunt catalogue is generated from those). */
const SIGN_OUT_LEAVE_MS = 2500;

/* A read the server did not answer is asked again after these (the last one over and over, for a roster), and at once when the
   server can be reached again. Waits on this page, no rule of the game. */
const ASK_AGAIN_MS = Object.freeze([1000, 2000, 4000, 8000]);

/** This tab's session id: made once per tab, kept across a reload, new for a new tab. */
export function tabSessionId(tab, cfg = SESSION_CONFIG, make) {
  const have = tab && tab.get(cfg.tabKey);
  if (have) return have;
  const c = globalThis.crypto;
  const id = make ? make() : (c && typeof c.randomUUID === 'function' ? c.randomUUID() : 't' + Date.now().toString(36) + Math.random().toString(36).slice(2));
  if (tab) tab.set(cfg.tabKey, id, { durable: true });
  return id;
}

/** What a tab store says this tab had open for login `uid`: { slots, viewed }, at most the tab's ceiling of slots
    in the server's range with the shown one among them, or null (a fresh tab, another login, a malformed copy). Pure. */
function openOf(tab, uid, cfg = SESSION_CONFIG) {
  let v = null;
  try { v = tab && uid ? JSON.parse(tab.get(cfg.openKey) || 'null') : null; } catch (e) { return null; }
  if (!v || typeof v !== 'object' || v.uid !== uid || !Array.isArray(v.slots)) return null;
  const slots = Array.from(new Set(v.slots.filter((s) => Number.isInteger(s) && s >= 0 && s <= cfg.maxSlot))).slice(0, cfg.maxConcurrentCharacters);
  return slots.includes(v.viewed) ? { slots, viewed: v.viewed } : null;
}

/** `account.max_concurrent`, the server's concurrent-play limit, from one read key, or null when unstated. Pure. */
export function accountLimitOf(read) {
  const a = read('account');
  return a && typeof a === 'object' && Number.isInteger(a.max_concurrent) && a.max_concurrent >= 1 && a.max_concurrent <= 8 ? a.max_concurrent : null;
}

/* An answer taken `ms` after it came: the session measures the server's clock off `now` as it takes it, and that first measure
   stands (timeline.js T3), so `now` moves on by what has passed here. */
const agedBy = (body, ms) => (body && typeof body.now === 'string' ? Object.assign({}, body, { now: new Date(Date.parse(body.now) + ms).toISOString() }) : body);

/** A roster row's hero, from one hr_load answer: its name, Level (the server's own, the answer's `level`
    block: character-sections.js levelOf, never this build's curve), the ACCOUNT purse it read (state.gold at version state.gold_v:
    the same gold on every hero) and what it is doing when that is more than standing idle in town
    ("Hunting in Mill Cellar", "In town, fishing at the Shrimp Spot": party-sections.js assignmentOf, the
    words the character strip uses), or nulls. Pure. */
export function heroOf(body) {
  if (!body || body.ok !== true) return { name: null, level: null, gold: null, goldV: null, doing: null, look: null };
  const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 40) : null;
  const st = body.state && typeof body.state === 'object' ? body.state : {};
  const read = { read: (k) => body[k] };
  const lv = levelOf(read);
  return { name, level: lv ? lv.level : null,
    gold: Number.isSafeInteger(st.gold) && st.gold >= 0 ? st.gold : null,
    goldV: Number.isSafeInteger(st.gold_v) && st.gold_v >= 0 ? st.gold_v : null,
    /* The picker said only "Level 2 · Play" for a hero mid-hunt (core-loop play 2026-10-30; board 10-28 P3). */
    doing: doingOf(body),
    /* What the hero wears, the World's own sprite and colors (hero-look.js), for its portrait on the list (UI audit 2026-11-18). */
    look: { sprite: heroSprite(read), base: (outfitOf(read) || {}).base || null } };
}

/* What an hr_load answer says its hero is doing, in the strip's words; null when idle in town or unread. */
function doingOf(body) {
  const read = { read: (k) => body[k] };
  const a = assignmentOf(read);
  if (a.kind === 'hunting') return a.text;
  return a.kind === 'busy' && !fuelRunOver(read, Date.parse(body.now)) ? a.text : null;
}

function newIdem() {
  const c = globalThis.crypto;
  return c && typeof c.randomUUID === 'function' ? c.randomUUID() : Date.now() + '-' + Math.floor(Math.random() * 1e9);
}

/** Does a `hunt` section say the server holds a hunt OPEN? The section names the newest session
    even after it ended (hr_hunt_section_view: `ended: true`), so its presence alone is not hunting:
    a hero back from a hunt stands in town again. Pure. */
function huntOpenIn(h) {
  return !!h && typeof h === 'object' && typeof h.session_id === 'string' && h.ended !== true;
}

/* The server's word on a slot: a hero, a hero to be named, none. Anything else (the network, a server error, a rate limit) is no word. */
const saidOf = (ans) => !!(ans && ans.ok && ans.body && (ans.body.ok === true || ans.body.error === 'no_character' || ans.body.error === 'needs_name'));

/** The owned slots an envelope's `hero_slots` names, bounded to the server's range. Pure. */
function ownedSlots(heroSlots, cfg = SESSION_CONFIG) {
  const out = new Set([0]);
  if (Array.isArray(heroSlots)) for (const s of heroSlots) if (Number.isInteger(s) && s >= 0 && s <= cfg.maxSlot) out.add(s);
  return Array.from(out).sort((a, b) => a - b);
}

export class AccountSession {
  /**
   * @param {object} o
   * @param {object} o.auth        createAuth(...) — signed in
   * @param {object} o.server      createServerLink(...) using auth.freshToken / auth.renewToken
   * @param {object} [o.tab]       the tab store (HearthriseStorage.session)
   * @param {Function} [o.channel] (topic, onMessage, onStatus) => leave
   * @param {object} [o.config]
   * @param {object} [o.timers]    { setTimer, clearTimer, setInterval, clearInterval } for tests
   * @param {(account: AccountSession) => object} [o.social]  makes this account's social side
   * @param {{ listen: (fn: (m: any) => void) => void, post: (m: object) => void, close: () => void } | null} [o.tabBus]  this login's other tabs (tab-bus.js), or null
   */
  constructor(o) {
    this.auth = o.auth;
    /* THE LOGIN THIS SESSION PLAYS, fixed for its life. The auth's session can move to another account under it (another
       tab's sign-in: src/net/auth.js 'switched'); this account's purse, Storage, roster and heroes stay its own, and its
       server link sends nothing as that one (auth.tokensFor). */
    this.uid = o.auth.userId();
    this.server = o.server;
    /** The asks in flight (intent-ledger.js): the server link's, shared with every CharacterSession. */
    this.intents = (o.server && o.server.intents) || createIntentLedger();
    this.config = o.config || SESSION_CONFIG;
    this.tabId = tabSessionId(o.tab, this.config);
    this._tab = o.tab || null;
    this._ending = false;
    this._channel = o.channel || null;
    this._timers = o.timers || {};
    this._nudges = new Map();
    this._chars = new Map();
    this._towns = new Map();
    this._listeners = new Set();
    this.closedGame = false;
    this._limit = null;
    this._roster = null;
    this._rosterReads = new Map();   // slot -> the roster's own hr_load answer, until that hero opens (_open)
    /* WHAT THE COACH HAS TAUGHT is the account's (1039-account-coach.sql): one store, every open hero reads it and repaints on it. */
    this.coach = new AccountCoach(o.server || null);
    this.coach.subscribe(() => { for (const cs of this._chars.values()) cs._emit('coach'); });
    /* THIS LOGIN'S OTHER TABS (tab-bus.js, audit 2026-11-29 R-22): versions told and heard, a newer one re-read from the server, never applied */
    this._bus = o.tabBus || null;
    this._told = new Map();   // slot -> the envelope version last told the other tabs
    /* a party change one own hero was told reaches every other own hero of that party (party-peers.js) */
    this._partyPeers = new PartyPeers({ heroes: () => this._chars.values(),
      later: (fn) => (this._timers.setTimer || setTimeout)(() => { if (!this._ending) fn(); }, SESSION_CONFIG.nudgeMs),
      tell: (party) => this.tellTabs({ party }) });
    if (this._bus) this._bus.listen((m) => this._heardTab(m));
    this.viewed = null;
    this._purse = null;
    this._storage = null;   // { at, bank, depot }: the newest account Storage any open hero read (item-sections.js storageOf)
    this._seenBanks = new WeakSet();   // the envelopes' `bank` objects already noted (a re-render brings no new one)
    this.social = o.social ? o.social(this) : null;
    this._backs = new Set();   // what a server reached again runs at once
    this._opening = new Map(); // slot -> the open under way
    this._askAgain = 0; this._rosterWaits = false;   // the roster reads in a row that left a slot unknown; one more is waiting
    this._away = false;        // the page has been hidden longer than awayAfterMs
    this._awayTimer = null;
  }

  /**
   * THE PAGE WAS HIDDEN, OR SHOWN (boot.js, visibilitychange). Hidden past config.awayAfterMs, every session stops asking;
   * shown again each asks ONE catch-up (CharacterSession.setAway, SocialSession.setAway). Nothing the server runs waits on this:
   * hunts settle on its own tick, and a town body keeps its keepalive (playing = standing in town for everyone, Tyler 10-19).
   */
  setPageHidden(hidden) {
    const clear = this._timers.clearTimer || ((t) => clearTimeout(t));
    if (this._awayTimer !== null) { clear(this._awayTimer); this._awayTimer = null; }
    if (hidden === true) {
      if (this._away || this._ending) return;
      const set = this._timers.setTimer || ((fn, ms) => setTimeout(fn, ms));
      this._awayTimer = set(() => { this._awayTimer = null; this._setAway(true); }, this.config.awayAfterMs);
    } else if (this._away) this._setAway(false);
  }
  _setAway(on) {
    this._away = on;
    for (const cs of this._chars.values()) cs.setAway(on);
    if (this.social) this.social.setAway(on);
  }

  /* A hero's record moved to a new server version: tell this login's other tabs the version (and the wallet's), once a version. */
  _tellTabs(cs) {
    const v = cs.record ? cs.record.version : null;
    if (!this._bus || v === null || this._told.get(cs.slot) === v) return;
    this._told.set(cs.slot, v);
    this._bus.post({ slot: cs.slot, v, p: this._purse ? this._purse.v : null });
  }

  /** Tell this login's other tabs (tab-bus.js). */
  tellTabs(m) { if (this._bus) this._bus.post(m); }

  /* Another tab was told a newer version: the hero it names (or, for a newer wallet, the shown one) asks the server once. */
  _heardTab(msg) {
    if (msg && msg.party) { if (!this._ending) this._partyPeers.heard(msg.party); return; }
    if (msg && msg.read && this.social) { this.social.whispers.heard(msg.read); return; }
    const behind = () => {
      if (this._ending) return null;
      const shown = this._chars.has(this.viewed) ? this.viewed : (this._chars.keys().next().value ?? null);
      return heardNews(msg, { held: (slot) => { const cs = this._chars.get(slot); return cs && cs.record ? cs.record.version : null; },
        purseV: this._purse ? this._purse.v : null, anySlot: shown });
    };
    if (!behind()) return;
    /* still behind once this tab's own push has had its time: one read (a frame both tabs hear never reads twice) */
    const set = this._timers.setTimer || ((fn, ms) => setTimeout(fn, ms));
    set(() => { const news = behind(); if (news) this._nudged(news.slot); }, this.config.tabNewsMs ?? SESSION_CONFIG.tabNewsMs);
  }

  /** THE SERVER CAN BE REACHED AGAIN (boot.js: connection.js lost or held, then ok): what is on screen may be from before it was
      gone (QA pass 13: "In town, idle" 72 s after a reconnect, while hunting), so every open hero re-reads once. */
  backOnline() {
    for (const go of Array.from(this._backs)) go();
    for (const cs of this._chars.values()) backOnline(cs);
  }

  /* `ms`, or until the server is reached again. */
  _waitBack(ms) {
    const set = this._timers.setTimer || ((fn, t) => setTimeout(fn, t)), clear = this._timers.clearTimer || ((x) => clearTimeout(x));
    return new Promise((done) => {
      const end = () => { clear(timer); this._backs.delete(end); done(); };
      const timer = set(end, ms);
      this._backs.add(end);
    });
  }

  /** The account's gold, { gold, v }: the newest purse any open hero has read, or null. */
  purse() { return this._purse; }

  /* A hero's answer stated the purse: keep it if it is newer (raise-only), and let every OTHER open hero
     re-render with it (their own envelopes still hold the older copy until their next answer). Every answer is this
     account's own (its link carries only this login's token), so a version is only ever compared with its own wallet's. */
  _notePurse(cs) {
    const next = newerPurse(this._purse, purseOf(cs));
    /* Raise-only by VERSION, never by identity: two heroes re-rendering each other stop at once. */
    if (!next || (this._purse && next.v <= this._purse.v)) return;
    this._purse = next;
    for (const other of this._chars.values()) if (other !== cs && typeof other.notePurse === 'function') other.notePurse();
  }

  /* A hero's NEW answer (a `bank` this account has not seen: each envelope brings its own copy) stated the Storage at
     the server instant of the last one or later: keep it, and let every OTHER open hero re-render with it (a skill on
     one hero spends what another's window shows). Never rolled back to an earlier instant; a re-render is no answer. */
  _noteStorage(cs) {
    const next = storageOf(cs);
    if (!next || this._seenBanks.has(next.bank)) return;
    this._seenBanks.add(next.bank);
    if (this._storage && next.at < this._storage.at) return;
    this._storage = next;
    for (const other of this._chars.values()) if (other !== cs && typeof other.noteStorage === 'function') other.noteStorage();
  }

  get userId() { return this.uid; }
  /** The open characters, in slot order. */
  characters() { return Array.from(this._chars.values()).sort((a, b) => a.slot - b.slot); }
  character(slot) { return this._chars.get(slot) || null; }
  /** The open character's TownPresence, or null. */
  townOf(slot) { return this._towns.get(slot) || null; }

  /**
   * How many characters may play at once: the server's `account.max_concurrent`
   * (the last one read, from the roster or any open character), capped by the
   * tab's own ceiling. Until the server has said, ONE: a client number never
   * unlocks a second connection (CLAUDE.md §6, residue-ahead).
   */
  limit() {
    for (const cs of this._chars.values()) { const n = accountLimitOf((k) => cs.read(k)); if (n !== null) this._limit = n; }
    return Math.min(this.config.maxConcurrentCharacters, this._limit === null ? 1 : this._limit);
  }

  /** The server's own play-at-once limit as last read (roster or any open character), or null until it has said:
      words that state it (the coach's "up to N at once") never fall back to a client number. */
  statedLimit() { this.limit(); return this._limit; }

  /** The roster rows as the server last read them (roster(): every owned slot, with or without a hero), or null
      before the first read. A copy: the coach's facts (src/shell/launcher-coach.js coachFactsOf) read it. */
  lastRoster() { return this._roster ? this._roster.map((r) => Object.assign({}, r)) : null; }

  /** The account's heroes this tab does NOT have open, as the roster last read them: [{ slot, name, level, doing }] in
      slot order, the server's rows (a hero still to be named is no hero yet), [] before the first read. A reload reopens only
      what this tab had open (lastOpen), so the strip lists these as one-press opens (src/app/character-strip.js): "only
      showed 3 chars" (Andy 2026-11-09, a work PC whose tab had never opened the fourth). */
  notOpen() {
    return (this._roster || []).filter((r) => r.exists && !this._chars.has(r.slot))
      .map((r) => ({ slot: r.slot, name: r.name, level: r.level, doing: r.doing }));
  }

  /** What this tab had open when it last stood, for this login ({ slots, viewed }), or null. */
  lastOpen() { return openOf(this._tab, this.userId, this.config); }
  forgetOpen() { if (this._tab) this._tab.remove(this.config.openKey); }

  /* This tab's open heroes and the shown one, kept in the tab store for its next load (lastOpen); not while signing out. */
  _keepOpen() {
    if (!this._tab || this._ending) return;
    this._tab.set(this.config.openKey, JSON.stringify({ uid: this.userId, slots: this.characters().map((c) => c.slot), viewed: this.viewed }));
  }

  /** Show another open character. Only the pointer moves; every CharacterSession is left exactly as it was. */
  view(slot) {
    if (!this._chars.has(slot) || this.viewed === slot) return this.viewed === slot;
    const was = this._chars.get(this.viewed);
    this.viewed = slot;
    this._keepOpen();
    /* the one left goes quiet (no live view, a plain read a minute); the one shown asks ONE settle at once */
    if (was) was.setViewed(false);
    this._chars.get(slot).setViewed(true);
    this._emit('viewed', slot);
    return true;
  }

  _nowMs() { return this._timers.now ? this._timers.now() : Date.now(); }
  subscribe(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn); }
  _emit(why, detail) { for (const fn of Array.from(this._listeners)) { try { fn(why, detail); } catch (e) { console.error('[account] a listener failed', e); } } }

  _noteClosed(ans) {
    if (ans && ans.closed && !this.closedGame) { this.closedGame = true; this._emit('closed-game'); }
  }

  /** One more look at the door (the closed notice's Check again: admission takes effect at once on the server). Moves nothing.
      'in' | 'closed' | 'unanswered': the server's word, and a failed read is not a no. */
  async admission() {
    const ans = await this.server.rpc('hr_load', { p_slot: 0 });
    return ans.closed ? 'closed' : ans.ok ? 'in' : 'unanswered';
  }

  /** [{ slot, exists, unnamed, unknown?, name, level }] for every slot this account owns. `unnamed`: the server
      holds a character there that may not enter the world until it is named (hr_load needs_name). `unknown`: the server did not
      answer for it, so the row is what it last said (QA pass 13 P1: a failed read drew a Level 12 hero as "Empty slot").
      Slot 0's read names the owned slots; the others are then read AT ONCE, so the screen waits two
      round trips whatever the hero count (one after another, four heroes cost four: 1.19 s on 10-23). */
  async roster() {
    const first = await this.server.rpc('hr_load', { p_slot: 0 });
    this._noteClosed(first);
    if (first.closed) return [];
    if (!saidOf(first)) {
      this._rosterAgain();
      return (this._roster || [Object.assign({ slot: 0, exists: false, unnamed: false }, heroOf(null))]).map((r) => Object.assign({}, r, { unknown: true }));
    }
    const stated = accountLimitOf((k) => (first.ok && first.body ? first.body[k] : undefined));
    if (stated !== null) this._limit = stated;
    const owned = ownedSlots(first.ok && first.body ? first.body.hero_slots : null, this.config);
    const answers = await Promise.all(owned.map((slot) => (slot === 0 ? first : this.server.rpc('hr_load', { p_slot: slot }))));
    this._rosterReads = new Map(owned.map((slot, i) => [slot, { ans: answers[i], at: this._nowMs() }]));
    const rows = owned.map((slot, i) => {
      const ans = answers[i];
      this._noteClosed(ans);
      if (!saidOf(ans)) return Object.assign({ slot, exists: false, unnamed: false }, heroOf(null), (this._roster || []).find((r) => r.slot === slot), { unknown: true });
      return Object.assign({ slot, exists: ans.body.ok === true, unnamed: ans.body.error === 'needs_name' }, heroOf(ans.body));
    });
    this._roster = rows;
    if (rows.some((r) => r.unknown)) this._rosterAgain(); else this._askAgain = 0;
    this.coach.load();   // what the coach has taught this account, read once a login (account-coach.js)
    this._emit('roster');   // the strip's not-open heroes are read from it (notOpen)
    return rows;
  }

  /* One more roster read, backed off, or at once when the server is reached again; its 'roster' redraws whoever waits on it. */
  async _rosterAgain() {
    if (this._rosterWaits || this._ending) return;
    this._rosterWaits = true;
    await this._waitBack(ASK_AGAIN_MS[Math.min(this._askAgain++, ASK_AGAIN_MS.length - 1)]);
    this._rosterWaits = false;
    if (!this._ending && !this.closedGame) await this.roster();
  }

  /** A player's problem report, through the bug-report bridge (it names the reporter from the token,
      stores and rate-limits). { ok, status, retryAfterS }: the bridge's word ('accepted', 'stored',
      'duplicate', 'rate_limited', 'unauthenticated', ...) or the link's ('network', 'no_token'). Moves nothing. */
  async reportProblem(body) {
    const ans = await this.server.report(body);
    const b = ans.body && typeof ans.body === 'object' ? ans.body : {};
    return { ok: !!(ans.ok && b.ok === true), status: typeof b.status === 'string' ? b.status : ans.error || 'network',
      retryAfterS: Number.isFinite(b.retry_after_s) ? b.retry_after_s : null };
  }

  /** Ask the server to make the hero in an owned slot with its name, colours ({ head, body, legs, feet } dye indices) and the
      starter set picked (a STARTER_SETS id). { ok } or { ok:false, reason, nameReason }: the server's verdict, never the client's. */
  create(slot, name, colors, key, set) {
    return this.intents.track('create_hero', async () => {
      const ans = await this.server.rpc('hr_create_hero', { p_slot: slot, p_name: String(name || '').slice(0, 40), p_colors: colors,
        p_set: typeof set === 'string' ? set.slice(0, 32) : null, p_idem: key || newIdem() });
      this._noteClosed(ans);
      const b = ans.body;
      const ok = !!(ans.ok && b && b.ok === true);
      return { ok, answered: !!b, error: ok ? null : (b && b.error) || ans.error || 'refused', reason: (b && b.error) || ans.error || null, nameReason: (b && b.reason) || null };
    });
  }

  /** Open (load + connect) one character. { ok, session } or { ok:false, reason }. The press that asked
      for it waits on the whole open (an ask in the intent ledger). */
  open(slot) { return this.intents.track('open_character', () => this._openOnce(slot)); }

  /* One open a slot at a time: a second press (or the rest of the company's) rides on the one under way. */
  _openOnce(slot) {
    if (!this._opening.has(slot)) this._opening.set(slot, this._open(slot).finally(() => this._opening.delete(slot)));
    return this._opening.get(slot);
  }

  async _open(slot) {
    if (this._chars.has(slot)) return { ok: true, session: this._chars.get(slot) };
    if (this._chars.size >= this.limit()) return { ok: false, reason: 'limit', limit: this.limit() };
    const uid = this.userId;
    if (!uid || this._ending) return { ok: false, reason: 'signed_out' };
    /* A PARTY NUDGE (2027-02-11-party-nudge.sql) on the hero's topic is no frame: it carries no state, only "read yourself". */
    const channel = this._channel ? (topic, onMsg, onStatus) => this._channel(topic, (m) => (m && m.t === 'nudge' ? this._nudged(slot) : onMsg(m)), onStatus) : null;
    const cs = new CharacterSession({ slot, uid, server: this.server, intents: this.intents, channel,
      setTimer: this._timers.setTimer, clearTimer: this._timers.clearTimer, now: this._timers.now, viewed: this.viewed === null || this.viewed === slot });
    /* The storage is the ACCOUNT's (2026-11-27-account-depot.sql): a move on one character re-reads the others. */
    cs.onShared = (kind, from) => this._sharedChanged(kind, from);
    /* The gold is the ACCOUNT's (2026-12-15-account-gold.sql): every hero reads the newest purse any of them has seen. */
    cs.accountPurse = () => this._purse;
    cs.subscribe((s) => this._notePurse(s));
    /* ...and so is the Storage: every hero reads the newest copy any of them was told (item-sections.js bankOf). */
    cs.accountStorage = () => this._storage;
    cs.subscribe((s) => this._noteStorage(s));
    cs.subscribe((s) => this._tellTabs(s));
    cs.subscribe((s) => this._partyPeers.note(s));
    /* ...and so is what the coach has taught (account-coach.js): read once a login, shared by every hero. (The heroes still to come are the
       server's `recruits` section now, read by back-in-town.js partyToMake, Tyler RD-Q6 a.) */
    Object.assign(cs, { accountCoach: this.coach });
    this._chars.set(slot, cs);
    cs.subscribe((s, why) => { if (why === 'closed-game') this._noteClosed({ closed: true }); });
    /* A PARTY'S HUNTING BLOCK (1090-party-hunting-blocks.sql) bought from one hero answers every other hero it bought for, as the press
       left them (`envelopes` by slot, rule 11): each open one takes its own like a load, never re-read. */
    cs.subscribe((s, why) => {
      const envs = why === 'siblings' ? s.siblingEnvelopes : null;
      if (!envs) return;
      s.siblingEnvelopes = null;
      for (const [k, env] of Object.entries(envs)) { const o = this._chars.get(Number(k)); if (o && o !== s && env && typeof env === 'object') o.load(env); }
    });
    /* THE BURNING TOWER'S BOARD (2027-04-30-tower-board.sql) is every hero's: a climb that ends moves the others' rank and rivals, which
       each hero's own envelope states. A NEW last climb (never the first read's) re-reads every OTHER hero once, coalesced as a nudge. */
    let climb;
    cs.subscribe((s) => {
      if (!s.record) return;
      const c = lastClimbOf(s);
      if (climb !== undefined && c !== null && c !== climb) for (const o of this._chars.keys()) if (o !== slot) this._nudged(o);
      climb = c;
    });
    /* THE SERVER NO LONGER HOLDS A HERO THIS TAB WAS PLAYING: it closes here, and nothing it had pending reaches whatever hero stands in that slot
       next (CharacterSession.close drops it). A first read's empty answer has no record yet, and _open itself answers that one. */
    cs.subscribe((s, why) => { if (why === 'empty' && s.record && this._chars.get(slot) === s) { this.close(slot); this._emit('hero-gone', slot); } });
    this._emit('opening', slot);   // watchers (the alerts) hear the first load's events too
    /* THE ROSTER JUST READ THIS HERO (hr_load, whole): its answer is the first read, spent once, while it is seconds old (a list
       left standing reads again). The join's hello below still settles; it reads the hero a second time only when the server
       holds a newer version or the answer was already wholeFreshMs old (its age goes with it: character-session.js _helloOnce). */
    const read = this._rosterReads.get(slot);
    this._rosterReads.delete(slot);
    const age = read ? this._nowMs() - read.at : Infinity;
    await cs.load(read && read.ans.ok && age <= this.config.rosterReadFreshMs ? agedBy(read.ans.body, age) : null, age);
    for (let n = 0; n < ASK_AGAIN_MS.length && cs.status === 'error' && !this._ending; n++) { await this._waitBack(ASK_AGAIN_MS[n]); await cs.load(); }
    if (cs.status !== 'ready') {
      const reason = cs.status;
      this.close(slot);
      return { ok: false, reason };
    }
    cs.setAway(this._away);   // opened in a page that is away (a reload behind another tab): it joins when the page is shown
    cs.connect();
    /* Playing = standing in town for everyone (Tyler 2026-10-19), viewed or not: a body from the
       moment it opens (a reload or login too), on the stand the SERVER gives it (its activity's
       station, else the town's idle place; 2027-01-28-town-stands.sql), while it is not hunting. */
    this._towns.set(slot, new TownPresence({ server: this.server, slot, self: () => this.userId,
      hidden: (id) => !!(this.social && this.social.blocks && this.social.blocks.has(id)),
      busy: () => huntOpenIn(cs.read('hunt')), town: SCENE_MAPS.town,
      timers: this._timers.setInterval ? { setTimer: this._timers.setInterval, clearTimer: this._timers.clearInterval } : null }));
    this._towns.get(slot).stand();
    if (this.viewed === null) this.viewed = slot;
    cs.setViewed(this.viewed === slot);   // only the viewed character streams live (CLAUDE.md §6)
    this._keepOpen();
    this._emit('opened', slot);
    if (this.social) this.social.start();
    return { ok: true, session: cs };
  }

  /**
   * Open the account's other characters (`slots`, the roster's existing ones) up to the server's
   * limit, never changing the viewed one: everyone the account plays stands in town after a
   * reload or login, not only the one on screen. They open AT ONCE (each its own load), so the
   * last one stands in town one round trip after the first, not one per hero. Returns the slots now open.
   */
  async openOthers(slots) {
    const want = Array.from(new Set((Array.isArray(slots) ? slots : []).filter((s) => Number.isInteger(s) && !this._chars.has(s))));
    /* each _open takes its seat (or answers 'limit', sending nothing) before its first await, in slot-list
       order, so the limit holds however many start together */
    await Promise.all(want.map((slot) => this._openOnce(slot)));
    return this.characters().map((c) => c.slot);
  }

  /**
   * Where items matching `query` are, across every character of this account,
   * as the server reads them: [{ slot, name, item, qty, where }]. A read, never
   * a write; an unknown answer is an empty list with `error` set.
   */
  async findItems(query) {
    const q = String(query || '').trim().toLowerCase().slice(0, 40);
    if (q.length < 2) return { ok: true, rows: [] };
    const ans = await this.server.rpc('hr_account_items', { p_query: q });
    this._noteClosed(ans);
    const b = ans.body;
    if (!ans.ok || !b || b.ok !== true || !Array.isArray(b.rows)) return { ok: false, rows: [], error: (b && b.error) || ans.error || 'refused' };
    const rows = [];
    for (const r of b.rows.slice(0, 200)) {
      if (!r || typeof r.item !== 'string' || !/^[a-z0-9_]{1,64}$/.test(r.item)) continue;
      if (!Number.isSafeInteger(r.qty) || r.qty < 1 || !['bag', 'bank', 'worn'].includes(r.where)) continue;
      /* The storage is the ACCOUNT's: its rows carry no slot (and no name); a bag or worn row names its character. */
      if (r.where === 'bank' ? r.slot !== null : !Number.isInteger(r.slot)) continue;
      rows.push({ slot: r.slot, name: r.where !== 'bank' && typeof r.name === 'string' ? r.name.slice(0, 40) : null, item: r.item, qty: r.qty, where: r.where });
    }
    return { ok: true, rows };
  }

  /* ACCOUNT state one character changed: no screen keeps a storage or a field the server no longer holds (CLAUDE.md §6).
     The depot ('bank') needs no read: the mover's own re-read is the newest Storage, which every hero shows
     (_noteStorage); a re-read per hero per move went over hr_load's budget (Andy, 2026-10-26). The farm land ('farm')
     is in each hero's envelope only: every OTHER open character re-reads (single-flight, read-gate.js). */
  /* THE SERVER SAYS THIS HERO'S PARTY CHANGED (an invite, a member, the leader's Start, a kick): a hero idle in town asks
     nothing on its own, so another player's move reaches its screen only this way. One re-read, however many came. */
  _nudged(slot) {
    if (this._nudges.has(slot)) return;
    const set = this._timers.setTimer || ((fn, ms) => setTimeout(fn, ms));
    this._nudges.set(slot, set(() => {
      this._nudges.delete(slot);
      const cs = this._chars.get(slot);
      if (cs && cs.status !== 'closed') cs.load();
    }, SESSION_CONFIG.nudgeMs));
  }

  _sharedChanged(kind, from) {
    if (!SHARED_KINDS.has(kind)) return;
    for (const [slot, cs] of this._chars) if (slot !== from) cs.load();
  }

  close(slot) {
    const cs = this._chars.get(slot);
    if (!cs) return false;
    this._chars.delete(slot);
    this._partyPeers.forget(slot);
    const town = this._towns.get(slot);
    if (town) { this._towns.delete(slot); town.destroy(); }
    cs.close();
    /* signing out, the next hero is not shown: being shown asks a settle, which is a hero played after Sign out */
    if (this.viewed === slot) { this.viewed = this._chars.size && !this._ending ? this.characters()[0].slot : null; if (this.viewed !== null) this._chars.get(this.viewed).setViewed(true); }
    this._keepOpen();
    this._emit('closed', slot);
    return true;
  }

  /** Close every character, tell the server this client is gone, then forget the login everywhere on this device. */
  async signOut() {
    this._ending = true;   // the closes below are not what this tab had open; auth.signOut removes the record
    for (const go of Array.from(this._backs)) go();   // nothing waits on a server this login asks no more
    if (this._bus) { this._bus.close(); this._bus = null; }
    if (this._awayTimer !== null) { (this._timers.clearTimer || ((t) => clearTimeout(t)))(this._awayTimer); this._awayTimer = null; }
    /* the social side first: its chat re-reads for whichever hero is shown, and nothing is shown while every hero closes */
    if (this.social) { this.social.destroy(); this.social = null; }
    for (const slot of Array.from(this._chars.keys())) this.close(slot);
    await this._leavePresence();
    await this.auth.signOut();
    this._emit('signed-out');
    this._listeners.clear();
  }

  /* SIGNED OUT IS NOT ONLINE (report #78; 2027-03-26-signout-presence.sql). The server holds this account's heroes "open in a
     client" and the account "online" for 75 s after its last social poll, so the players-online count and a friend's dot outlived
     a sign-out by a minute. ONE ask with no argument (the server reads who asks from the token), after the poll has stopped (a
     later one would stamp the heroes again) and before the login is forgotten. A hero that hunts or works keeps playing: the
     server reads that from the hero's own state, never from this stamp.
     IT NEVER HOLDS THE SIGN-OUT: a refusal, a network failure or a throw is what happened before this existed (the stamps age
     out), and an answer that has not come in SIGN_OUT_LEAVE_MS is not waited for. */
  _leavePresence() {
    const set = this._timers.setTimer || ((fn, ms) => setTimeout(fn, ms));
    const clear = this._timers.clearTimer || ((t) => clearTimeout(t));
    return new Promise((done) => {
      const bound = set(() => done(false), SIGN_OUT_LEAVE_MS);
      const end = (ok) => { clear(bound); done(ok); };
      let ask;
      try { ask = this.server.rpc('hr_presence_leave', {}); } catch (e) { end(false); return; }
      Promise.resolve(ask).then((ans) => end(!!(ans && ans.ok)), () => end(false));
    });
  }
}
