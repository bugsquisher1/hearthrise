// ════════════════════════════════════════════════════════════════════════
// src/session/account-session.js — ONE LOGIN, AND THE CHARACTERS IT PLAYS.
//
// An AccountSession is created once per page for the account signed in on it. It holds the auth (src/net/auth.js), the
// tab's own session id, one server link (src/session/server.js) carrying the account's token, and the
// CharacterSessions it has open — up to the SERVER's concurrent limit at once
// (`account.max_concurrent` in any envelope it has read; until the server has
// stated it, one), never above SESSION_CONFIG.maxConcurrentCharacters (the
// tab's own ceiling on connections), each with its own connection, record and
// listeners. `viewed` is the slot the screen shows: a VIEW pointer, never a
// "current player" — switching it touches no CharacterSession, so the others
// keep their records, topics and timers and keep playing on the server.
//
//   roster(open)  which slots this account owns and which hold a character (name, combat level), in ONE read (hr_boot, every owned
//                 slot whole, 1183-boot-one-read.sql; `hero_slots`: all four, every account's from its first second, 1036). A slot the server
//                 did not answer for is `unknown`: never empty, what it last said of it stands, and it is asked again by itself.
//                 `open`: a reload's heroes join their topics first, then the read (join-read.js); a page shown again likewise (page-away.js back)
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
//   ONE A BURST, NOT ONE A HERO (1183-presence-batch.sql): every open hero's residue in one put (residue-put.js), every hero's
//                 town keepalive in one call (town-here.js), slower behind a page hidden past awayAfterMs
// ════════════════════════════════════════════════════════════════════════

import { SESSION_CONFIG } from './config.js';
import { CharacterSession } from './character-session.js';
import { TownPresence } from './town-presence.js';
import { ResiduePut } from './residue-put.js';
import { saveBeforeSpend } from './spend-save.js';
import { TownHere } from './town-here.js';
import { SCENE_MAPS } from '../data/world/maps/town.js';
import { trainingOf } from '../data/training.js';
import { PartyPeers } from './party-peers.js';
import { createIntentLedger } from './intent-ledger.js';
import { purseOf, newerPurse, storageOf } from './item-sections.js';
import { stripView, glanceStorage } from './glance.js';
import { back } from './page-away.js';
import { AskAgain, FIRST_READ_TRIES, ownedSlots, rowOf, saidOf, accountLimitOf, huntOpenIn } from './roster-read.js';
import { newIdem } from './catch-up.js';
import { oneLoadLink } from './one-load.js';
import { createTogether } from './together.js';
export { accountLimitOf };   // the server's play-at-once limit from a read (roster-read.js), on this module's surface as before
import { bootOf } from './boot-read.js';
import { itemRowsOf } from './account-items.js';
import { startRead, dropPre, adopt, seed } from './join-read.js';
import { lastClimbOf } from './tower-sections.js';
import { AccountCoach } from './account-coach.js';
import { behindWall } from './gm-wall.js';
import { heardNews } from './tab-bus.js';

/* What the account's characters share: the depot (2026-11-27-account-depot.sql) and the
   farm land (2026-12-14-shared-farm.sql). A change to one re-reads the others. */
const SHARED_KINDS = new Set(['farm']);   // 'bank' (the depot) is read through _noteStorage, not re-read

/* How long a sign-out waits for the server to hear that this client is gone (_leavePresence): a healthy answer takes a
   few hundred ms; past this the login is forgotten anyway and the server's own 75 s window ends the presence. A wait on
   this page only, no rule of the game, so it is not a SESSION_CONFIG knob (the hunt catalogue is generated from those). */
const SIGN_OUT_LEAVE_MS = 2500;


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

/* An answer taken `ms` after it came: the session measures the server's clock off `now` as it takes it, and that first measure
   stands (timeline.js T3), so `now` moves on by what has passed here. */
const agedBy = (body, ms) => (body && typeof body.now === 'string' ? Object.assign({}, body, { now: new Date(Date.parse(body.now) + ms).toISOString() }) : body);

export class AccountSession {
  /**
   * @param {object} o
   * @param {object} o.auth        createAuth(...) — signed in
   * @param {object} o.server      createServerLink(...) using auth.freshToken / auth.renewToken
   * @param {object} [o.tab]       the tab store (HearthriseStorage.session) @param {object} [o.device] the device store (lastOpen)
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
    /* its full reads leave one at a time (one-load.js), and a Game Master's page asks nothing the server refuses it (gm-wall.js). The line stands
       outside the wall: an answer held a moment longer than its turn in the line had a hero read twice (OL-7) */
    this.server = oneLoadLink(behindWall(o.server));
    /** The asks in flight (intent-ledger.js): the server link's, shared with every CharacterSession. */
    this.intents = (o.server && o.server.intents) || createIntentLedger();
    this.config = o.config || SESSION_CONFIG;
    this.tabId = tabSessionId(o.tab, this.config);
    this._tab = o.tab || null; this._device = o.device || null; this._coming = [];   // the heroes this load still opens (comes)
    this._ending = false;
    this._channel = o.channel || null;
    this._timers = o.timers || {};
    this._nudges = new Set();   // the slots told to read, until this burst's one read
    this._together = createTogether(this, { setTimer: (fn, ms) => (this._timers.setTimer || setTimeout)(fn, ms), clearTimer: (t) => (this._timers.clearTimer || clearTimeout)(t), now: () => this._nowMs() });
    this._chars = new Map();
    this._towns = new Map();
    this._listeners = new Set();
    this.closedGame = false;
    this._limit = null;
    this._roster = null;
    this._rosterReads = new Map();   // slot -> the roster's own answer for it (hr_boot), until that hero opens (_open)
    this._pre = new Map();           // slot -> its push topic joined before the start read, until that hero opens on it (join-read.js)
    this._bootSocial = null;         // the start read's social snapshot, until the social side starts on it (takeBootSocial)
    /* WHAT THE COACH HAS TAUGHT is the account's (1039-account-coach.sql): one store, every open hero reads it and repaints on it. */
    this.coach = new AccountCoach(this.server || null);
    this.coach.subscribe(() => this.redraw('coach'));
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
    this._again = new AskAgain(this._timers);   // the waits before a read the server did not answer is asked again
    this._opening = new Map(); // slot -> the open under way
    this._askAgain = 0; this._rosterWaits = false;   // the roster reads in a row that left a slot unknown; one more is waiting
    this._away = false;        // the page has been hidden longer than awayAfterMs
    this._awayTimer = null;
    /* ONE A BURST, NOT ONE A HERO: the account's residue writer and its town keepalive (1183-presence-batch.sql) */
    this._residue = new ResiduePut({ server: this.server, setTimer: this._timers.setTimer, clearTimer: this._timers.clearTimer, now: this._timers.now });
    this._here = new TownHere({ server: this.server });   // on the TownPresences' own clock (Date.now)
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
    if (!on) { back(this, (cs) => cs === this._chars.get(this.viewed) && huntOpenIn(cs.read('hunt'))); if (this.social) this.social.setAway(false); this._here.setAway(false); return; }
    for (const cs of this._chars.values()) cs.setAway(on);
    if (this.social) this.social.setAway(on);
    /* the town bodies stay (playing is standing in town, Tyler 10-19), held by the server between slower keepalives */
    this._here.setAway(on);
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
    this._again.wake();
    this._together.online(Array.from(this._chars.values()));
  }

  /** The account's gold, { gold, v }: the newest purse any open hero has read, or null. */
  purse() { return this._purse; }

  /* A hero's answer stated the purse: keep it if newer (raise-only), and every OTHER open hero re-renders with it (their envelopes
     hold the older copy until their next answer). Every answer is this account's own, so a version is compared only with its wallet's. */
  _notePurse(cs) { this.tellPurse(newerPurse(purseOf(cs), purseOf(stripView(cs))), cs); }   // a glance states the purse too (glance.js)

  /** The server's purse, { gold, v }: a hero's answer (`from`), or a Market sale it pushed (1803-market-sale-push.sql; social-session.js). */
  tellPurse(next, from = null) {
    /* Raise-only by VERSION, never by identity: two heroes re-rendering each other stop at once. */
    if (!next || (this._purse && next.v <= this._purse.v)) return;
    this._purse = next;
    for (const other of this._chars.values()) if (other !== from && typeof other.notePurse === 'function') other.notePurse();
  }

  /* A hero's NEW answer (a `bank` this account has not seen: each envelope brings its own copy) stated the Storage at
     the server instant of the last one or later: keep it, and let every OTHER open hero re-render with it (a skill on
     one hero spends what another's window shows). Never rolled back to an earlier instant; a re-render is no answer. */
  _noteStorage(cs, glance) {
    const next = storageOf(cs);
    if (!next || this._seenBanks.has(next.bank)) return;
    this._seenBanks.add(next.bank);
    if (this._storage && next.at < this._storage.at) return;
    /* a GLANCE carries the Storage alone (1184-frame-slim.sql, when it moved): the depot, the pieces and the store's day stay the newest a whole answer gave */
    if (glance && this._storage) Object.assign(next, { depot: this._storage.depot, pieces: this._storage.pieces, store: this._storage.store });
    this._storage = next;
    for (const other of this._chars.values()) if (other !== cs && typeof other.noteStorage === 'function') other.noteStorage();
  }

  get userId() { return this.uid; }
  /** The open characters, in slot order. */
  characters() { return Array.from(this._chars.values()).sort((a, b) => a.slot - b.slot); }
  character(slot) { return this._chars.get(slot) || null; }
  /** The open character's TownPresence, or null. */
  /** What the roster's read said of each hero not opened since (hr_boot): the World's art is fetched ahead by it (src/world/prewarm.js). */
  rosterAnswers() { return Array.from(this._rosterReads.values(), (r) => r.ans && r.ans.body).filter(Boolean); }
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

  /** What this tab had open when it last stood, for this login ({ slots, viewed }); a new tab, what this device played last ({ ..., device: true }, critic 2026-12-21 P2-11); or null. */
  lastOpen() { const d = openOf(this._device, this.userId, this.config); return openOf(this._tab, this.userId, this.config) || (d && { ...d, device: true }); }
  forgetOpen() { for (const st of [this._tab, this._device]) if (st) st.remove(this.config.openKey); }

  /** The heroes about to be opened beside the first: kept with the open ones until openOthers has answered, or a reload in between brought back one hero of four. */
  comes(slots) { this._coming = slots; }

  /* This tab's open heroes and the shown one, kept in the tab store and the device's for the next load (lastOpen); not while signing out. */
  _keepOpen() {
    if (this._ending) return;
    for (const st of [this._tab, this._device]) if (st) st.set(this.config.openKey, JSON.stringify({ uid: this.userId, slots: [...new Set(this.characters().map((c) => c.slot).concat(this._coming))], viewed: this.viewed }));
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
  /** Every open hero is drawn again for news its own envelope doesn't carry: `why` is 'coach', or 'titles' (shell/widgets/iron-slayer.js). */
  redraw(why) { for (const cs of this._chars.values()) cs._emit(why); }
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
      ONE READ (hr_boot, 1183-boot-one-read.sql): every owned slot at once, whatever the hero count. `open` ({ slots, view }: a reload's
      heroes) makes it the page's start read: their topics join first, and it is their push base and the social snapshot (join-read.js). */
  async roster(open) {
    const { ans, joined, view } = await startRead(this, open);
    this._noteClosed(ans);
    if (ans.closed) return [];
    const boot = bootOf(ans, this.config);
    if (!boot) {
      this._rosterAgain();
      return (this._roster || [{ slot: 0 }]).map((r) => rowOf(r.slot, ans, r));
    }
    const stated = accountLimitOf((k) => (k === 'account' ? boot.account : undefined));
    if (stated !== null) this._limit = stated;
    const owned = ownedSlots(boot.heroSlots, this.config);
    const at = this._nowMs();
    this._rosterReads = new Map(owned.map((slot) => [slot, { ans: boot.answerOf(slot), at, seeded: boot.seeded.has(slot), first: joined.includes(slot) }]));
    const rows = owned.map((slot) => rowOf(slot, boot.answerOf(slot), (this._roster || []).find((r) => r.slot === slot)));
    this._roster = rows;
    if (rows.some((r) => r.unknown)) this._rosterAgain(); else this._askAgain = 0;
    if (boot.social && view !== null) this._bootSocial = { slot: view, at, parts: boot.social, slots: joined };   // takeBootSocial, once
    if (!(boot.social && this.coach.take(boot.social.coach))) this.coach.load();   // the coach, read once a login (account-coach.js)
    this._emit('roster');   // the strip's not-open heroes are read from it (notOpen)
    return rows;
  }

  /** The start read's social snapshot for `slot` (SocialSession.start), once, while fresh: { parts, slots: the heroes it stamped }, or null. */
  takeBootSocial(slot) {
    const s = this._bootSocial;
    this._bootSocial = null;
    return s && s.slot === slot && this._nowMs() - s.at <= this.config.rosterReadFreshMs ? { parts: s.parts, slots: s.slots } : null;
  }

  /* One more roster read, backed off, or at once when the server is reached again; its 'roster' redraws whoever waits on it. */
  async _rosterAgain() {
    if (this._rosterWaits || this._ending) return;
    this._rosterWaits = true;
    await this._again.wait(this._askAgain++);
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
    const cs = new CharacterSession({ slot, uid, server: this.server, intents: this.intents, channel, residue: this._residue,
      setTimer: this._timers.setTimer, clearTimer: this._timers.clearTimer, now: this._timers.now, viewed: this.viewed === null || this.viewed === slot });
    /* The storage is the ACCOUNT's (2026-11-27-account-depot.sql): a move on one character re-reads the others. */
    cs.onShared = (kind, from) => this._sharedChanged(kind, from);
    /* A setup changed mid-hunt reaches the hero ON SCREEN at once when that is a party-mate (character-session.js askLive). */
    cs.onSetup = (from) => { for (const [s, o] of this._chars) if (s !== from) o.askLive(); };
    /* The gold is the ACCOUNT's (2026-12-15-account-gold.sql): every hero reads the newest purse any of them has seen. */
    cs.accountPurse = () => this._purse;
    /* ...so a press that spends it first saves the hunts that buy from the store (spend-save.js). */
    cs.onRejoin = (c) => this._together.rejoined(c); cs.readAll = (list) => this._together.ask(list);   // together.js
    cs.onSpend = (verb) => saveBeforeSpend(this._chars.values(), verb, this._timers);
    cs.subscribe((s) => this._notePurse(s));
    /* ...and so is the Storage: every hero reads the newest copy any of them was told (item-sections.js bankOf). */
    cs.accountStorage = () => this._storage;
    cs.subscribe((s, why) => (why === 'glance' ? this._noteStorage(glanceStorage(s), true) : this._noteStorage(s)));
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
    const pre = this._pre.get(slot) || null; this._pre.delete(slot);   // ...and its topic, joined before that read (join-read.js)
    const age = read ? this._nowMs() - read.at : Infinity;
    await cs.load(read && read.ans.ok && age <= this.config.rosterReadFreshMs ? agedBy(read.ans.body, age) : null, age);
    for (let n = 0; n < FIRST_READ_TRIES && cs.status === 'error' && !this._ending; n++) { await this._again.wait(n); await cs.load(); }
    if (cs.status !== 'ready') {
      const reason = cs.status;
      if (pre) { try { pre.leave(); } catch (e) { /* already gone */ } }
      this.close(slot);
      return { ok: false, reason };
    }
    if (read && read.seeded) seed(cs, read.ans.body);   // that read is its push base: the server's own object, never the aged copy
    cs.setAway(this._away);   // opened in a page that is away (a reload behind another tab): it joins when the page is shown
    if (pre && !this._away) adopt(cs, pre, !!(read && read.first)); /* joined before that read left: it asks nothing */ else { if (pre) { try { pre.leave(); } catch (e) { /* gone */ } } cs.connect(); }
    /* Playing = standing in town for everyone (Tyler 2026-10-19), viewed or not: a body from the
       moment it opens (a reload or login too), on the stand the SERVER gives it (its activity's
       station, else the town's idle place; 2027-01-28-town-stands.sql), while it is not hunting. */
    this._towns.set(slot, new TownPresence({ server: this.server, slot, self: () => this.userId,
      hidden: (id) => !!(this.social && this.social.blocks && this.social.blocks.has(id)),
      busy: () => { const h = cs.read('hunt'); return huntOpenIn(h) && !trainingOf(h.hunt_id); }, town: SCENE_MAPS.town, here: this._here,   // training is in town (3226-training-in-its-yard.sql)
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
    this.comes([]); this._keepOpen(); return this.characters().map((c) => c.slot);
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
    return itemRowsOf(ans);
  }

  /* ACCOUNT state one character changed: no screen keeps a storage or a field the server no longer holds (CLAUDE.md §6).
     The depot ('bank') needs no read: the mover's own re-read is the newest Storage, which every hero shows
     (_noteStorage); a re-read per hero per move went over hr_load's budget (Andy, 2026-10-26). The farm land ('farm')
     is in each hero's envelope only: every OTHER open character re-reads (single-flight, read-gate.js). */
  /* THE SERVER SAYS THIS HERO'S PARTY CHANGED (an invite, a member, the leader's Start, a kick): a hero idle in town asks
     nothing on its own, so another player's move reaches its screen only this way. One re-read, however many came and
     for however many heroes (together.js). */
  _nudged(slot) {
    if (this._nudges.size) { this._nudges.add(slot); return; }
    this._nudges.add(slot);
    (this._timers.setTimer || setTimeout)(() => {
      const told = this.characters().filter((cs) => this._nudges.has(cs.slot));
      this._nudges.clear(); this._together.ask(told);
    }, SESSION_CONFIG.nudgeMs);
  }

  _sharedChanged(kind, from) {
    if (!SHARED_KINDS.has(kind)) return;
    this._together.soon(this.characters().filter((cs) => cs.slot !== from));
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
    this._again.wake();   // nothing waits on a server this login asks no more
    for (const [slot, pre] of Array.from(this._pre)) dropPre(this, slot, pre);   // topics joined for heroes that never opened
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
      this.server.rpc('hr_presence_leave', {}).then((ans) => end(!!(ans && ans.ok)), () => end(false));   // a throw is a rejection here: the link is async (gm-wall.js)
    });
  }
}
