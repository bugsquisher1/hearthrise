// ════════════════════════════════════════════════════════════════════════
// src/session/character-session.js — ONE PLAYING CHARACTER.
//
// A CharacterSession is everything the client holds for one character: its
// slot, its own server connection (the private push topic hr:<uid>:<slot>),
// its record (src/session/envelope.js) and its listeners. There is no global
// state and no "current player": every module that renders a character is
// handed the session it belongs to, so two characters played at once can never
// read or write each other.
//
//   load() / resync()  hr_load(p_slot) — the full read; REPLACES the record; single-flight, bounded (read-gate.js)
//   connect()          subscribe to the push topic; on every join one `hello` (hr-accrue {slot}) re-reads the whole state (hunting:
//                      the hunt re-read does), so a gap is closed; a frame is the whole character at a
//                      commit (envelope.js E2): it replaces the record like a load, never asks the engine
//   adopt(pre, first)  a topic the ACCOUNT joined before this hero's first read (a reload: account-session.js _prejoin), its frames
//                      held till now; joined before that read left, the join asks nothing (no hello, no rebase)
//   seed(env)          that read set the push's base to `env` (hr_boot `seeded`, 1181 hr_hero_seed): the next frame is a delta on it
//   holdFrames / releaseFrames   frames wait while the account reads this hero (back from a hidden page: ONE hr_boot for all)
//   take(env)          a write's own envelope for this hero (a party's Start: `envelopes`), applied like a load, never re-read
//   setResidue(f, v)   a display preference: the residue changes at once, one hr_put_client_state per burst
//   setHuntOptions(p, o) the hunt settings INTENT (hr_action_set_options); the new settings arrive only in the re-read
//   (a ground's Risk on the Danger scale is danger-intents.js setRisk, read from danger-sections.js)
//   enterHunt(h, b, p) the go-hunting INTENT (hr_hunt_enter), re-read the same way
//   leaveHunt()        the leave INTENT (hr_hunt_leave), re-read the same way
//   moveStorage(i,n,d) the ACCOUNT storage INTENT (hr_bank_move), re-read (every hero shows it: bankOf); refused: resync(); many whole stacks at once: storage-intents.js
//   edgeIntent(v, f)   an item intent through the engine (equip, sell, buy, eat; edge-intents.js): names and counts only
//   lockItem / setLootRule / savePreset / applyPreset   the bag rules and the hunt presets: one intent each, re-read (many locks at once: storage-intents.js)
//   leaveParty / kickSeat / inviteByName / answerInvite / restartHunt   the party and hunt-again intents, re-read the same way (party-intents.js startPartyHunt re-reads every own seat)
//   saveOutfit(o, c)   the outfit INTENT (hr_outfit_set), re-read the same way
//   hunt re-read       while a hunt is open, one hello per hunt-poll.js (the hunter's settle: state, track, events) until it ended, paced (ask-pacer.js); a frame defers it
//   setAway(on)        the page went away or came back (page-away.js): nothing asked or heard; back, ONE catch-up
//   timeline / now()   the settle responses' visual timeline (src/hunt-view/timeline.js), never the record; the display clock it plays on
//   intents            the account's asks in flight (intent-ledger.js), each tracked from its send to the re-read envelope
//   subscribe(fn)      fn(session, why) after every applied change
//   notePurse() / noteStorage()  another hero read a newer ACCOUNT purse / Storage (AccountSession): re-render
//   close()            leave the topic, cancel timers, forget the record
//
// It authors no number: the record changes only from a server answer, and it sends of its own only the allowlisted residue and intents.
// ════════════════════════════════════════════════════════════════════════

import { applyEnvelope, frameEnvelope, frameOfDelta, refusalEnvelope, withResidue } from './envelope.js';
import { createTimeline } from '../hunt-view/timeline.js';
import { LiveLink } from './live-link.js';
import { RESIDUE_FIELDS, sanitizeResidueField, unconfirmedResidue } from './residue.js';
import { SESSION_CONFIG } from './config.js';
import { edgeBody, edgeRead, withReceipt } from './edge-intents.js';
import { leaveAskOf, pendingLeaveAt, clockEndAt, leaveCountdown, heardOf, closeInMs } from './hunt-leave.js';
import { HuntPoll, pollDelayMs } from './hunt-poll.js';
import { AskPacer } from './ask-pacer.js';
import { createIntentLedger } from './intent-ledger.js';
import { ReadGate } from './read-gate.js';
import { frameTopic, reconnectDelay } from './frame-channel.js';
import { refusalOf } from './refusal.js';
import { afterRefusal } from './quoted-ask.js';
import { catchUpLink, newIdem } from './catch-up.js';
import { envelopeOf } from './time-intents.js';
import { pageAway, backHello } from './page-away.js';
import { askBody, slimFloor, confirmedAnswer, takeSlim } from './hunt-ask.js';
import { SERVER_ONLY_EVENTS } from '../core/hunt/events.js';
import { observeSessions, announceSession } from './session-observers.js';

export const FRAME_EVENT = 'frame';

/* Observers handed every CharacterSession as it is made, before its first envelope (the hunt summary's recorder); the
   registry is its own import-free module so a watcher can register before this graph loads (session-observers.js). */
export { observeSessions };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ITEM = /^[a-z0-9_]{1,64}$/;
const HUNT_ID = /^[a-z0-9_]{1,64}$/;
const LOOT_RULES = Object.freeze(['keep', 'deposit', 'sell', 'ignore']);
/* The most frames held for one read (holdFrames): a few a hero a tick; past it the oldest are dropped (a later one restates them). */
const HELD_MAX = 32;
export { frameTopic };   // the push channel's topic rule lives in frame-channel.js

export class CharacterSession {
  /**
   * @param {object} o
   * @param {number} o.slot
   * @param {string} o.uid                 the signed-in user's id (the topic's owner)
   * @param {object} o.server              src/session/server.js link
   * @param {(topic: string, onMessage: Function, onStatus: Function) => Function} [o.channel]
   *        joins a private broadcast topic; returns the leave function
   * @param {(fn: Function, ms: number) => any} [o.setTimer]
   * @param {(t: any) => void} [o.clearTimer]
   * @param {() => number} [o.now]   the display clock (ms) the timeline plays on ([o.clock]: the one a live catch-up slice is timed on)
   * @param {object} [o.intents]  the account's intent ledger (default: the server link's)
   */
  constructor(o) {
    if (!Number.isInteger(o.slot) || o.slot < 0 || o.slot > SESSION_CONFIG.maxSlot) throw new RangeError('bad slot ' + o.slot);
    this.slot = o.slot;
    this.uid = o.uid;
    this._server = catchUpLink(o.server, { hunting: () => this._huntOpen(), catchUp: () => this.hello() });   // catch-up.js
    /** The account's asks in flight (intent-ledger.js): the server link's, shared by every character. */
    this.intents = o.intents || (o.server && o.server.intents) || createIntentLedger();
    this._channel = o.channel || null;
    this._setTimer = o.setTimer || ((fn, ms) => setTimeout(fn, ms));
    this._clearTimer = o.clearTimer || ((t) => clearTimeout(t));
    this._record = null;
    this._status = 'idle';
    this._listeners = new Set();
    this._leave = null; this._attempt = 0; this._retry = null;
    this._residueTimer = null;
    this._leaveAsk = null; this._asking = null; this._confirming = false; this._wholeAt = -1; this._wholeMs = -Infinity; this._fed = false;   // the hello in flight (a confirm?); the version known whole and when the server gave it (display clock); re-read last armed by a frame
    this._pending = {}; this._sent = {}; this._putAt = -Infinity;   // residue to put; put and not yet seen back (residue.js unconfirmedResidue); the last put
    this._closed = false; this._viewed = o.viewed !== false; this._away = false;   // shown (AccountSession.view): only it streams live (setViewed); away: setAway
    this.lastVerdict = null; this._chain = null; this._rebasedAt = -Infinity;   // the push's last whole envelope (a delta's base), the last whole-frame ask
    this._seededV = null; this._held = null; this._joining = null; this._joinLanded = false;   // the last seeded read's version (seed); frames held for the account's read; a join the account waits on, and whether it landed (page-away.js)
    this._now =o.now || (() => (globalThis.performance ? globalThis.performance.now() : Date.now()));
    this._poll = new HuntPoll({ setTimer: this._setTimer, clearTimer: this._clearTimer, now: () => this._now(), fire: () => this._huntPoll() });
    this._pace = new AskPacer({ setTimer: this._setTimer, clearTimer: this._clearTimer, now: () => this._now(), second: () => this.liveLink.afterCommit() });
    this._reads = new ReadGate({ read: () => this._loadOnce(), setTimer: this._setTimer, clearTimer: this._clearTimer, now: () => this._now() });
    /* Played a poll behind, the buffer holds two windows of steps and a unit gone from the pose must
       outlive the delay before it is forgotten (timeline.js T5). */
    this.timeline = createTimeline({ delayMs: SESSION_CONFIG.huntPlaybackDelayMs, maxSteps: 256,
      forgetMs: SESSION_CONFIG.huntPlaybackDelayMs + 15000 });
    /* THE LIVE VIEW (option B): the instance engine run in the browser from the server's start
       point, prediction only; `live` is its engine (the scene reads its heroes). */
    this.liveLink = new LiveLink({ timeline: this.timeline, now: () => this._now(), emit: (why) => this._emit(why), clock: o.clock, stale: () => this._server && this._server.stale && this._server.stale(), asked: () => this._armHuntPoll() });
    this.live = this.liveLink.engine;
    this.receivedAt = null;
    this._askedAt = null; this._answeredAt = null;   // the last settle's send and answer (client ms): a leave's 'late'
    /** The hunt session the timeline holds (a new one clears it: _play). */
    this._huntSid = null;
    announceSession(this);   // e.g. the hunt summary's recorder: it must hear the timeline from the first event
  }

  /** The display clock (ms) this character's timeline plays on: every view of it reads this one. */
  now() { return this._now(); }
  /** The frozen record { version, data, residue }, or null before the first answer. */
  get record() { return this._record; }
  /** 'idle' | 'loading' | 'ready' | 'empty' (no character in this slot) | 'closed-game' | 'error' | 'closed' */
  get status() { return this._status; }
  /** A top-level key of the server's last word (frozen), or undefined. */
  read(key) { return this._record ? this._record.data[key] : undefined; }
  subscribe(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn); }
  notePurse() { if (!this._closed) this._emit('purse'); }   // a newer ACCOUNT purse, read by another hero (goldOf)
  noteStorage() { if (!this._closed) this._emit('storage'); }   // a newer ACCOUNT Storage, read by another hero (bankOf)
  _emit(why) { for (const fn of Array.from(this._listeners)) { try { fn(this, why); } catch (e) { console.error('[character] a listener failed', e); } } }
  /** Apply a full envelope from the server; false when it was refused. */
  _take(body, why) {
    if (this._closed) return false;
    const r = applyEnvelope(this._record, body);
    this.lastVerdict = r.verdict;
    if (!r.applied) return false;
    this._record = r.record; this._wholeAt = r.record.version; this._wholeMs = this._now();   // a full envelope: every key known at its version, as of now
    /* A residue field set here and not yet put, or put and not yet seen back, is newer than the copy this envelope
       carried (it may predate the put): it stays until the server echoes it (the summary card never blinks out). */
    this._sent = unconfirmedResidue(this._sent, this._record.residue);
    for (const [f, v] of Object.entries({ ...this._sent, ...this._pending })) this._record = withResidue(this._record, f, v);
    this._status = 'ready';
    this.receivedAt = this._now();
    this._play(body, why === 'hello');
    this._emit(why);
    this._armHuntPoll(why === FRAME_EVENT);
    return true;
  }

  /* Does the server hold a hunt open for this character (its last word, never a guess)? */
  _huntOpen() {
    const h = this.read('hunt');
    return !!h && typeof h === 'object' && typeof h.session_id === 'string' && h.ended !== true;
  }

  /** The SERVER's clock now (ms), measured from its answers (timeline.js T3), or null before one came. */
  serverNow() { return this.timeline.serverNowAt(this._now()); }

  /** The SERVER's clock by its latest answer, unsmoothed (timeline.js T3b): what a stamp pairs with that answer's numbers. */
  serverClock() { return typeof this.timeline.serverClockAt === 'function' ? this.timeline.serverClockAt(this._now()) : this.serverNow(); }

  /* THE HUNT RE-READ (hunt-poll.js), armed by every applied answer while a hunt is open. UNVIEWED (CLAUDE.md §6) it has NO clock (11-19
     server audit row 5: ~30% of DB load): its pushed whole frames are its feed, a lost channel reads it once (FED), viewing it asks at once
     (setViewed); only its clock's end is asked (hunt-leave.js clockEndAt). A frame DEFERS the re-read a delay (FED: lost channel, at once: _onChannel). */
  _armHuntPoll(deferred) {
    if (this._closed || !this._huntOpen()) return;
    this._fed = deferred === true;
    const close = closeInMs(this._clockEnd(), this.serverNow());
    if (this._away) { if (close !== null) this._poll.arm(close); return; }   // only a pending leave's close (setAway)
    if (!this._viewed) { if (close !== null) this._poll.arm(Math.max(this._pace.waitMs(), close)); return; }   // only its clock's end
    const ms = Math.max(this._pace.waitMs(), pollDelayMs(this.read('hunt'), this.liveLink, close));
    if (deferred && !this.liveLink.want) this._poll.defer(ms); else this._poll.arm(ms);   // a frame brings no start point: an ask for one waits for none
  }

  /** Shown or not (AccountSession.view). Viewed again it asks ONE settle at once (the server's state, a start point). */
  setViewed(on) {
    if (this._closed || this._viewed === (on !== false)) return;
    this._viewed = on !== false;
    this._poll.stop();
    if (!this._viewed) this.liveLink.off();
    else if (this._huntOpen()) this.liveLink.join(this.read('hunt').pose);   // the server's snapshot at once, eased forward (live-link.js)
    this._armHuntPoll();
    if (this._viewed) backHello(this);
  }

  /** The page went away, or came back (AccountSession.setPageHidden; page-away.js). `batched`: back, and the account reads this hero in
      its one read after every join (a Promise of whether the join landed, or null: caught up at once). */
  setAway(on, batched) { return pageAway(this, on === true, batched === true); }

  /** A PENDING LEAVE's server instant (ms): leave_at, else the leave's own answer (hunt-leave.js), or null. */
  leaveAt() { return this._huntOpen() ? pendingLeaveAt(this.read('hunt'), this._leaveAsk) : null; }

  _clockEnd() { return this._viewed || this._away ? this.leaveAt() : clockEndAt(this.leaveAt(), this.read('stamina')); }

  /** The pending leave as the hunt bar shows it (hunt-leave.js leaveCountdown), or null when none pends; `at` a client instant (one paint's). */
  leaveCountdown(at0) { const at = this.leaveAt(); return at === null ? null : leaveCountdown(at, Number.isFinite(at0) ? this.timeline.serverNowAt(at0) : this.serverNow(),
    heardOf(this.timeline, [this.receivedAt, this._answeredAt], this._asking ? this._askedAt : null)); }

  async _huntPoll() {
    if (this._closed || !this._huntOpen()) return;
    const at = this._clockEnd(), engine = this._viewed || this.leaveAt() !== null || (at !== null && at <= this.serverNow());   // unviewed: a plain read (hr_load's budget, not the engine's)
    if (engine && this._pace.waitMs() > 0) { this._poll.arm(this._pace.waitMs()); return; }   // over budget: asked when it fits, not a miss
    let took = false;
    try { took = await (engine ? this.hello(this._viewed ? this.liveLink.confirming() : 'end') : this.load()); } catch (e) { /* the next ask retries */ }   // a running prediction confirms (hunt-ask.js)
    /* no answer (blocked, refused, offline) backs the live ask off too, never every liveAskMs */
    if (!took && engine) this.liveLink.missed();
    this._armHuntPoll();
  }

  /* The answer's timeline goes to the playback buffer; the snapshot's pose reconciles it gently.
     While the live engine runs, the server's windows only JUDGE the prediction (hunt_check) and
     restart it (hunt_live); its steps and events are already on screen from the engine. */
  _play(body, asked) {
    /* ONE HUNT AT A TIME (timeline.js T10): a new session is a new instance whose unit ids start again
       at 1, so the last hunt's steps go (drawn on, they put a unit in the new ground's wall and slid it
       across the map) and a prediction of the old instance stops. */
    const h0 = this.read('hunt');
    const sid = h0 && typeof h0.session_id === 'string' && h0.ended !== true ? h0.session_id : null;
    if (sid !== null && sid !== this._huntSid) { this.liveLink.off(); this.timeline.clear(); }
    if (sid !== null) this._huntSid = sid;
    this._liveFrom(body, asked);
    /* ONE POSITION SOURCE: while a prediction exists (even one out of seeds) or a view JOINS (a hero switch, live-link.js
       join), the server's window never writes the same units (its steps are the past, played over the prediction's:
       two sources bouncing one hero). Only its SERVER-ONLY events (a party's rare roll) come from it. */
    if (this.live.running() || this.live.stalled() || this.liveLink.joining()) {
      const ms = Number.isSafeInteger(body.hunt_server_now_ms) ? body.hunt_server_now_ms : typeof body.now === 'string' ? Math.floor(Date.parse(body.now)) : NaN;
      const own = Array.isArray(body.hunt_events) ? body.hunt_events.filter((e) => e && SERVER_ONLY_EVENTS.includes(e.type)) : [];
      if (Number.isSafeInteger(ms) || own.length) this.timeline.ingest({ serverNowMs: ms, events: own }, this._now());
      return;
    }
    if (Array.isArray(body.hunt_track) || Array.isArray(body.hunt_events)) {
      this.timeline.ingest({ track: body.hunt_track, events: body.hunt_events, serverNowMs: body.hunt_server_now_ms,
        units: body.hunt_units, fromMs: body.hunt_from_ms }, this._now());
    } else {
      /* A plain read (hr_load, or an accrue the settle floor answered without a window) still
         carries the server's clock (`now`): measure it, or a hunt seen only through reads has no
         clock and the scene draws nobody even though the pose below is the server's (P0 v0.2.7). */
      const ms = typeof body.now === 'string' ? Math.floor(Date.parse(body.now)) : NaN;
      if (Number.isSafeInteger(ms)) this.timeline.ingest({ serverNowMs: ms }, this._now());
    }
    const h = this.read('hunt');
    if (h && h.pose) this.timeline.reconcile(h.pose);
  }

  /* THE LIVE VIEW (src/session/live-link.js): reads every answer while a hunt is open. */
  _liveFrom(body, asked) { if (this._huntOpen() && this._viewed) this.liveLink.from(body, asked); else this.liveLink.off(); }

  /** The frame loop's step: run the live engine to the server's clock now (the viewed character). */
  liveAdvance(clientNow) { return this.liveLink.advance(clientNow); }

  /** What the live view did: verdicts of the server's commits and every restart (live-link.js stats). */
  liveStats() { return Object.assign({}, this.liveLink.stats); }

  /** Units the last reseed found alive (the scene revives a corpse the prediction made), once. */
  takeReseeded() { return this.liveLink.takeReseeded(); }

  /** The hunt settings intent for one preset. Nothing changes on screen from the answer itself: on ok the
      character is re-read and hunt_settings replaces. @returns {Promise<{ok: boolean, error?: string}>} */
  async setHuntOptions(preset, opts) {
    if (this._closed) return { ok: false, error: 'closed' };
    return this.intents.track('action_set_options', async () => {
      const ans = await this._server.rpc('hr_action_set_options', { p_slot: this.slot, p_preset: preset, p_opts: opts, p_idem: newIdem() });
      /* Mid-hunt the next settle runs the new setup: the live view asks for a start point carrying it at once (r10). */
      if (ans.ok && ans.body && ans.body.ok === true && this._huntOpen()) this.liveLink.ask();
      return this._settled(ans);
    });
  }

  /** Go hunting (hr_hunt_enter): this character alone (a party of one), or its party's ground when it is in one.
      `bag` is what to carry, [{ item, qty }] of its own supplies (src/shell/hunt-list.js packFor); `preset` the action
      set it fights with. The server checks the level band, the stamina, the stock and the activity; shown from the re-read. */
  async enterHunt(hunt, bag, preset) {
    const lines = Array.isArray(bag) ? bag : [];
    if (this._closed || !HUNT_ID.test(String(hunt)) || !Number.isInteger(preset) || preset < 0 || preset > 7 || lines.length > 10
      || !lines.every((l) => l && ITEM.test(String(l.item)) && Number.isInteger(l.qty) && l.qty >= 1 && l.qty <= 100000)) return { ok: false, error: 'bad_intent' };
    return this._ask('hunt_enter', () => this._server.rpc('hr_hunt_enter', { p_slot: this.slot, p_hunt: hunt,
      p_bag: lines.map((l) => ({ item: l.item, qty: l.qty })), p_preset: preset, p_hours: null, p_idem: newIdem() }));
  }

  /** Bag to or from the ACCOUNT's storage (hr_bank_move; deposit | withdraw), re-read; refused: ONE bounded resync first. */
  async moveStorage(item, qty, dir) {
    if (this._closed || !ITEM.test(String(item)) || !Number.isSafeInteger(qty) || qty < 1 || qty > 1000000 || (dir !== 'deposit' && dir !== 'withdraw')) return { ok: false, error: 'bad_intent' };
    return this.intents.track('bank_move', async () => {
      return this._settled(await this._server.rpc('hr_bank_move', { p_slot: this.slot, p_item: item, p_qty: qty, p_dir: dir, p_idem: newIdem() }));
    });
  }

  /** Copy THIS character's hunt settings (every action set: bar, stop rules, options) onto another of the account's
      characters (hr_action_set_copy); that character's own session re-reads them. @returns {Promise<{ok, error?}>} */
  async copyHuntSettingsTo(toSlot) {
    if (this._closed) return { ok: false, error: 'closed' };
    return this._ask('action_set_copy', () => this._server.rpc('hr_action_set_copy', { p_from: this.slot, p_to: toSlot, p_idem: newIdem() }));
  }

  /**
   * Leave the hunt (hr_hunt_leave): always PENDING, closed by the server at leave_at (hunt-leave.js).
   * Its answer carries leave_at, so the countdown starts at once; the hunter's own settle follows (a
   * stalled hunt's leave_at is now, and it ends it), else the plain read brings leave_at, never a guess.
   */
  leaveHunt() {
    if (this._closed) return Promise.resolve({ ok: false, error: 'closed' });
    return this.intents.track('hunt_leave', async () => {
      const ans = await this._server.rpc('hr_hunt_leave', { p_slot: this.slot, p_idem: newIdem() });
      if (this._closed) return { ok: false, error: 'closed' };
      if (ans.ok && ans.body && ans.body.ok === true && ans.body.pending === true) {
        this._leaveAsk = leaveAskOf(ans.body.session);
        this._armHuntPoll();
        if (!(await this.hello()) && !this._closed) await this.load();
        return { ok: true };
      }
      return this._settled(ans);
    });
  }

  /** Set out on a hunt (hr_hunt_enter): ONE intent. `a` is exactly what the server takes (ground, action set, limits,
      bag lines of names and counts); the "Hunt again" card sends the ended hunt's own. The party is the server's. */
  async huntAgain(a) {
    if (this._closed) return { ok: false, error: 'closed' };
    if (!a || !ITEM.test(String(a.hunt)) || !Number.isInteger(a.preset) || !Array.isArray(a.bag)) return { ok: false, error: 'bad_intent' };
    return this._ask('hunt_enter', () => this._server.rpc('hr_hunt_enter', { p_slot: this.slot, p_hunt: a.hunt, p_bag: a.bag, p_preset: a.preset,
      p_hours: Number.isInteger(a.hours) ? a.hours : null, p_idem: newIdem() }));
  }

  /** An item intent through the engine (EDGE_INTENTS fields only); the screen changes only from the server's envelope, the
      engine's answer applied as it stands, ONE round trip (r16). `read`: a market read (no envelope, nothing applied:
      edgeRead hands back the server's answer). The server prices it. `intentId`: a gesture's own key, resent after a lost answer (market-intents.js). */
  async edgeIntent(verb, fields, read, intentId) {
    if (this._closed) return { ok: false, error: 'closed' };
    const body = edgeBody(this.slot, verb, fields, intentId || newIdem());
    if (!body) return { ok: false, error: 'bad_intent' };
    return read === true ? edgeRead(await this._server.accrue(body)) : withReceipt((send) => this._ask(verb, send, true), () => this._server.accrue(body));
  }

  /** Lock (or unlock) an item so no bulk sale can take it; the server keeps the lock. */
  async lockItem(item, locked) {
    if (this._closed || !ITEM.test(String(item))) return { ok: false, error: 'bad_intent' };
    return this._ask('item_lock', () => this._server.rpc('hr_item_lock', { p_slot: this.slot, p_item: item, p_locked: locked === true, p_idem: newIdem() }));
  }

  /** The item's loot plan (keep in bag, deposit in storage, sell: run by loot-intents.js) or its pickup filter (ignore). */
  async setLootRule(item, rule) {
    if (this._closed || !ITEM.test(String(item)) || !LOOT_RULES.includes(rule)) return { ok: false, error: 'bad_intent' };
    return this._ask('loot_rule_set', () => this._server.rpc('hr_loot_rule_set', { p_slot: this.slot, p_item: item, p_rule: rule, p_idem: newIdem() }));
  }

  /** Save the current action set and gear as a hunt preset (the server snapshots its own state). */
  async savePreset(preset, name) {
    const n = String(name || '').trim().slice(0, 24);
    if (this._closed || !Number.isInteger(preset) || preset < 0 || preset > 7 || !n) return { ok: false, error: 'bad_intent' };
    return this._ask('hunt_preset_save', () => this._server.rpc('hr_hunt_preset_save', { p_slot: this.slot, p_preset: preset, p_name: n, p_idem: newIdem() }));
  }

  /** Put a saved preset back on: its gear from the bag and its action set. */
  async applyPreset(preset) {
    if (this._closed || !Number.isInteger(preset) || preset < 0 || preset > 7) return { ok: false, error: 'bad_intent' };
    return this._ask('hunt_preset_apply', () => this._server.rpc('hr_hunt_preset_apply', { p_slot: this.slot, p_preset: preset, p_idem: newIdem() }));
  }

  /* ── The party (S1 hr_hunt_party_*; the invite, start and restart verbs are this lane's asks, CONFLICTS.md
     2026-10-18 party UI). Each is one intent naming THIS character's slot and ids or a seat; no user id, no
     number of the server's crosses. The party changes on screen only from the re-read envelope. ── */

  /** Leave this character's party (the server hands the lead on, or closes the last seat). */
  async leaveParty() {
    if (this._closed) return { ok: false, error: 'closed' };
    return this._ask('hunt_party_leave', () => this._server.rpc('hr_hunt_party_leave', { p_slot: this.slot, p_idem: newIdem() }));
  }

  /** The leader removes the member in a SEAT. */
  async kickSeat(seat) {
    if (this._closed || !Number.isInteger(seat) || seat < 0 || seat > 7) return { ok: false, error: 'bad_intent' };
    return this._ask('hunt_party_kick', () => this._server.rpc('hr_hunt_party_kick', { p_slot: this.slot, p_seat: seat, p_idem: newIdem() }));
  }

  /** Invite a character by the name players see; the server finds it, or refuses `no_such_name`. */
  async inviteByName(name) {
    const n = String(name || '').trim().slice(0, 40);
    if (this._closed || n.length < 2) return { ok: false, error: 'bad_intent' };
    /* the server's answer names the hero as it is spelled (`invited`, hr_character_name): the line says that, never the name as typed (QA pass 15 B) */
    let invited = null;
    const r = await this._ask('hunt_party_invite', async () => {
      const ans = await this._server.rpc('hr_hunt_party_invite', { p_slot: this.slot, p_name: n, p_idem: newIdem() });
      invited = ans && ans.ok && ans.body && typeof ans.body.invited === 'string' && ans.body.invited.trim() ? ans.body.invited.trim().slice(0, 40) : null;
      return ans;
    });
    return r.ok && invited ? Object.assign({}, r, { invited }) : r;
  }

  /** Answer an invite to this character: accept takes the seat, decline forgets it. */
  async answerInvite(invite, accept) {
    if (this._closed || !UUID.test(String(invite))) return { ok: false, error: 'bad_intent' };
    const args = { p_slot: this.slot, p_invite: invite, p_idem: newIdem() };
    return this._ask(accept === true ? 'hunt_party_accept' : 'hunt_party_decline',
      () => (accept === true ? this._server.rpc('hr_hunt_party_accept', args) : this._server.rpc('hr_hunt_party_decline', args)));
  }

  /** Go back to the hunt that just ended, with the same setup it ran on (the server reads that session's own). */
  async restartHunt(session) {
    if (this._closed || !UUID.test(String(session))) return { ok: false, error: 'bad_intent' };
    return this._ask('hunt_restart', () => this._server.rpc('hr_hunt_restart', { p_slot: this.slot, p_session: session, p_idem: newIdem() }));
  }

  /* ── Services (lane S2): each sends the QUOTE the player was shown (the server's section price, never one of the client's own); the server
     refuses `quote_changed` rather than charge another sum, and any refusal re-reads the hero first (_settled): the next press is at its price. ── */

  /** Buy the next block of bought time (`hunt`: 2 h of stamina; `work`: 2 h more town work today) at the server's quoted price
      (hr_time_buy, 1058 / 1071-work-blocks.sql). Its answer carries the hero as the purchase left it (`envelope`, rule 11), and a
      party's hunting block (1090) each other hero it bought for (`envelopes` by slot): the account hands those on ('siblings'). */
  async buyTime(kind, quotedPrice) {
    if (this._closed || (kind !== 'hunt' && kind !== 'work') || !Number.isSafeInteger(quotedPrice) || quotedPrice < 1) return { ok: false, error: 'bad_intent' };
    return this._ask('time_buy', async () => envelopeOf(this._siblings(await this._server.rpc('hr_time_buy', { p_kind: kind, p_slot: this.slot, p_price: quotedPrice, p_idem: newIdem() }))), true);
  }
  _siblings(ans) {
    const b = ans && ans.ok && ans.body && ans.body.ok === true ? ans.body : null;
    if (b && b.envelopes && typeof b.envelopes === 'object' && !Array.isArray(b.envelopes)) { this.siblingEnvelopes = b.envelopes; this._emit('siblings'); }
    return ans;
  }

  /** Buy one blessing tier at the server's quoted price (0 under the free level). */
  async buyBlessing(tier, quotedPrice) {
    if (this._closed || !Number.isInteger(tier) || tier < 1 || tier > 9 || !Number.isSafeInteger(quotedPrice) || quotedPrice < 0) return { ok: false, error: 'bad_intent' };
    return this._ask('blessing_buy', () => this._server.rpc('hr_blessing_buy', { p_slot: this.slot, p_tier: tier, p_price: quotedPrice, p_idem: newIdem() }));
  }

  /** Change this hero's name at the price the `rename` section quoted (Tyler 10-22: the first name is free,
      a new one costs a lot of gold). The server checks the name rules, that nobody has it, the hunt and the
      price, and refuses `quote_changed` rather than charge another sum. */
  async renameHero(name, quotedPrice) {
    const n = String(name || '').trim().replace(/\s+/g, ' ');
    if (this._closed || n.length < 3 || n.length > 20) return { ok: false, error: 'bad_name' };
    if (!Number.isSafeInteger(quotedPrice) || quotedPrice < 1) return { ok: false, error: 'bad_intent' };
    return this._ask('hero_rename', () => this._server.rpc('hr_hero_rename', { p_slot: this.slot, p_name: n, p_price: quotedPrice, p_idem: newIdem() }));
  }

  /** Wear an outfit (or null: the role's own look). ONE intent (hr_outfit_set): the server checks ownership; the window shows the
      new look only from the re-read. Free, and it carries no color: a hero's colors are one set (hero-color-intents.js). */
  async saveOutfit(outfit) {
    if (this._closed) return { ok: false, error: 'closed' };
    if (outfit !== null && !HUNT_ID.test(String(outfit))) return { ok: false, error: 'bad_intent' };
    return this._ask('outfit_set', () => this._server.rpc('hr_outfit_set', { p_slot: this.slot, p_outfit: outfit, p_colors: {}, p_idem: newIdem() }));
  }

  /* ONE ASK, tracked (intent-ledger.js) from the send to the re-read envelope: the press shows it in flight (press-ack.js). */
  _ask(verb, send, carries) { return this.intents.track(verb, async () => this._settled(await send(), carries === true)); }

  /* An intent's answer: on ok the server's result (`carries`: the engine's body IS the whole envelope; else re-read, resync'd if that did not
     land). REFUSED (A20): a refusal carrying the whole character is the record (envelope.js E7), else the one rule (quoted-ask.js afterRefusal). */
  async _settled(ans, carries) {
    if (this._closed) return { ok: false, error: 'closed' };
    /* below_range: the server admitted a hunt under its level floor (the floor is a warning, Tyler 10-18). */
    if (ans.ok && ans.body && ans.body.ok === true && ans.body.below_range === true) { await this.load(); return { ok: true, belowRange: true }; }
    if (ans.ok && ans.body && ans.body.ok === true) { if (!(carries && this._take(ans.body, 'load')) && !(await this.load())) await this.resync(); return { ok: true }; }
    const restated = carries ? refusalEnvelope(ans.body) : null;
    if (!(restated && this._take(restated, 'load'))) await afterRefusal(this, ans);
    return refusalOf(ans);   // the server's detail (slot, condition, field, item) back to the editor as sent
  }

  _answerFailed(ans) {
    if (ans.closed) { this._status = 'closed-game'; this._emit('closed-game'); return; }
    if (ans.body && ans.body.ok === false && ans.body.error === 'no_character') { this._status = 'empty'; this._emit('empty'); return; }
    if (!this._record) { this._status = 'error'; this._emit('error'); }
  }

  /** The full read, single-flight (`held`: a whole hr_load answer the account just got, `heldMs` old: read only if it does not land); resync: ONE bounded re-read after a refusal (read-gate.js). True when the record was replaced. */
  load(held, heldMs) { return this._closed ? Promise.resolve(false) : held && this._take(held, 'load') ? this._heldFor(heldMs) : this._reads.load(); }
  _heldFor(ms) { this._wholeMs -= ms > 0 ? ms : 0; return Promise.resolve(true); }   // the account's answer was already `ms` old when it was taken
  resync() { return this._closed ? Promise.resolve(false) : this._reads.resync(); }
  async _loadOnce() {
    if (this._closed) return false;
    if (!this._record) this._status = 'loading';   // the first read
    const ans = await this._server.rpc('hr_load', { p_slot: this.slot });
    if (this._closed) return false;
    if (ans.ok && this._take(ans.body, 'load')) return true;
    this._answerFailed(ans);
    return false;
  }

  /** One hr-accrue round trip: the server settles and restates the whole character. ONE in flight (every caller
      rides on it); over the character's budget (ask-pacer.js) none is sent: the hunt re-read asks when it fits,
      else ONE catch-up then. */
  hello(confirm) {
    if (this._closed) return Promise.resolve(false);
    if (this._asking) { if (confirm !== true && this._confirming) return this._asking.then(() => this.hello(confirm)); this._again = true; return this._asking; }   // one out: ONE more after it; a save behind a confirm asks its own
    if (this._pace.waitMs() > 0) { if (!this._huntOpen()) this._pace.owe(() => this.hello()); return Promise.resolve(false); }
    this._pace.sent();
    this._askedAt = this._now(); this._confirming = !!confirm;
    return (this._asking = this._helloOnce(confirm).finally(() => { this._asking = null; if (this._again) { this._again = false; this.hello(); } }));
  }

  async _helloOnce(confirm) {
    const ans = await this._server.accrue(askBody(this.slot, this._huntOpen(), this._wholeAt, confirm));
    if (this._closed) return false;
    if (ans.status > 0 && ans.status !== 429) this._answeredAt = this._now();   // the server's word (a 429 or a lost network is not)
    /* the account's budget is spent: hold a look-ahead margin, then ONE catch-up (a hunt's own re-read retries it) */
    if (ans.status === 429) { this._pace.hold(SESSION_CONFIG.liveRefillMs); if (!this._huntOpen()) this._pace.owe(() => this.hello()); }
    /* An idle settle's {accrued:false} is not the character (read it in full: hr_load); the floor's answer to a hunter
       is, with the live start point (take it). */
    if (ans.ok && ans.body && ans.body.accrued !== true && ans.body.hunt_live && ans.body.state && this._take(ans.body, 'hello')) return true;
    if (ans.ok && this._record && this._huntOpen() && (slimFloor(ans.body, this._wholeAt) || confirmedAnswer(ans.body, this._wholeAt))) return takeSlim(this, ans.body);   // the floor or a confirm without a new character (hunt-ask.js)
    /* An idle answer at a version held WHOLE is not re-read: a hunter's (its next ask restates it), and a copy the server gave under
       wholeFreshMs before this ask left (the join right after the roster's read). Older in town it is always read: a party invite moves no version. */
    const v = ans.ok && ans.body ? ans.body.version : null, held = this._huntOpen() || this._askedAt - this._wholeMs <= SESSION_CONFIG.wholeFreshMs;
    if (Number.isSafeInteger(v) && ans.body.accrued !== true && held && v <= this._wholeAt) return false;
    if (ans.ok && ans.body && ans.body.accrued !== true && this.liveLink.want) this.liveLink.missed();   // the read that follows is no ask (live-link.js from)
    if (ans.ok && ans.body && ans.body.accrued !== true) return this.load();
    if (ans.ok && this._take(ans.body, 'hello')) return true;
    this._answerFailed(ans);
    return false;
  }

  /** A pushed frame: the whole character the server committed (envelope.js E2), applied like a load. It never asks
      the engine (the account's accrue budget is shared): a version gap is closed by the frame itself. */
  onFrame(msg) {
    if (this._closed) return false;
    /* the account's read for this hero is in flight (holdFrames): its frames wait for that answer, then go in order */
    if (this._held) { if (this._held.length < HELD_MAX) this._held.push(msg); return false; }
    /* FRAMED BEFORE THE SEEDED READ (1181-boot-one-read.sql hr_hero_seed: a frame at or under the seed's version was framed before it):
       not news, and never the push's base again (the server's memo is the seed's copy) */
    if (this._seededV !== null && msg && Number.isSafeInteger(msg.frame) && msg.frame <= this._seededV) { this.lastVerdict = 'before_seed'; return false; }
    /* A DELTA is whole only on the push's own last copy (envelope.js E8); on no copy it changes nothing and asks for a whole frame. */
    const whole = msg && msg.t === 'delta' ? frameOfDelta(this._chain, msg) : msg;
    if (whole === null) { this.lastVerdict = 'no_base'; this._rebase(); return false; }
    const f = frameEnvelope(this._record, whole);
    if (f.verdict !== 'malformed') this._chain = whole.env;   // the next delta's base, whether or not the record took it
    this.lastVerdict = f.verdict;
    return f.env !== null && this._take(f.env, FRAME_EVENT);
  }

  /** THE PUSH'S BASE IS THIS ANSWER (1181-boot-one-read.sql hr_hero_seed): the server set this hero's push memo to exactly `env`, the
      whole envelope a boot read handed (hr_boot `seeded`), so the next frame is a delta against it (envelope.js E8) and a frame at or
      under its version is no news (onFrame). `env` is the server's own object, never an aged copy. */
  seed(env) {
    if (this._closed || !env || typeof env !== 'object' || !Number.isSafeInteger(env.version)) return false;
    this._chain = env; this._seededV = env.version;
    return true;
  }

  /** The account reads this hero now (AccountSession: a return from a hidden page): its frames wait for that answer (releaseFrames),
      so a frame framed on the read's copy is never judged against the copy this tab held before it. */
  holdFrames() { if (!this._closed && !this._held) this._held = []; }
  releaseFrames() { const held = this._held || []; this._held = null; for (const m of held) this.onFrame(m); }

  /** A whole envelope a write answered with for THIS hero (rule 11: a party's Start, `envelopes` by slot): applied like a load. True when
      it is the record now or the record already holds a newer version; false when it is no envelope (the caller reads). */
  take(env) {
    if (this._closed || !this._take(env, 'load')) return !this._closed && this.lastVerdict === 'stale';
    return true;
  }

  /** A push topic the ACCOUNT joined for this hero before its first read (AccountSession boot: account-session.js _prejoin). The frames
      that came meanwhile go in now, in order, on the record that read gave. `first`: the join landed before that read left, so no frame
      was missed and the join asks nothing; else it is a join like any other (_onChannel: a rebase, and in town one hello). */
  adopt(pre, first) {
    if (this._closed || this._leave || !pre || typeof pre.leave !== 'function') return false;
    if (pre.failed) { try { pre.leave(); } catch (e) { /* already gone */ } return this.connect(); }
    this._leave = pre.leave;
    pre.target = this;
    for (const m of pre.frames.splice(0)) this.onFrame(m);
    if (pre.joined && first !== true) this._onChannel('SUBSCRIBED');
    return true;
  }

  /** Ask the server to push this hero's next frame whole (hr_frame_rebase), at most once a frameRebaseMs. Nothing waits on it. */
  _rebase() {
    if (this._closed || !this._server.rpc || this._now() - this._rebasedAt < SESSION_CONFIG.frameRebaseMs) return;
    this._rebasedAt = this._now();
    Promise.resolve().then(() => this._server.rpc('hr_frame_rebase', { p_slot: this.slot })).catch(() => { /* the next delta asks again */ });
  }

  /** Join the character's push topic (and re-join after a drop, with backoff). */
  connect() {
    if (this._closed || this._away || this._leave || !this._channel) return false;
    const topic = frameTopic(this.uid, this.slot);
    if (!topic) return false;
    this._leave = this._channel(topic, (msg) => this.onFrame(msg), (st) => this._onChannel(st));
    return true;
  }

  /* Leave the topic ONCE. The leave is forgotten before it runs: supabase's removeChannel reports
     CLOSED to this channel's own status callback synchronously, and that must find nothing to leave
     (live v0.2.6: _onChannel -> leave -> CLOSED -> _onChannel ... until the stack ran out). */
  _dropChannel() {
    const leave = this._leave;
    this._leave = null;
    if (leave) { try { leave(); } catch (e) { /* already gone */ } }
  }

  _onChannel(st) {
    if (this._closed) return;
    /* A JOIN THE ACCOUNT WAITS ON (page-away.js: back from a hidden page): the account's one read after every join is this hero's
       catch-up and its push's base (1181 hr_hero_seed), so the join itself asks nothing */
    const joining = this._joining;
    if (joining) { this._joining = null; joining(st === 'SUBSCRIBED'); if (st === 'SUBSCRIBED') { this._attempt = 0; this._joinLanded = true; return; } }
    if (st === 'SUBSCRIBED') this._rebase();   // a join: the server's last frame on the topic may be one this tab never saw
    if (st === 'SUBSCRIBED') { this._attempt = 0; if (!this._huntOpen()) this.hello(); return; }   // hunting: the armed re-read restates
    if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') {
      this._dropChannel();
      /* THE PUSH IS GONE: a re-read the frames deferred goes out at once (a frame may be lost); a flapping channel asks once */
      if (this._fed && this._huntOpen()) { this._fed = false; this._poll.arm(this._pace.waitMs()); }
      if (this._retry) return;
      this._retry = this._setTimer(() => { this._retry = null; this.connect(); }, reconnectDelay(++this._attempt));
    }
  }

  /** A display preference for this character only (an allowlisted residue field). */
  setResidue(field, value) {
    if (this._closed || !RESIDUE_FIELDS.includes(field)) return false;
    this._record = withResidue(this._record, field, value);
    this._pending[field] = sanitizeResidueField(field, value);
    this._emit('residue');
    if (this._residueTimer) this._clearTimer(this._residueTimer);
    this._residueTimer = this._setTimer(() => this.flushResidue(), SESSION_CONFIG.residueDebounceMs);
    return true;
  }

  /** Send the pending residue now (one put). `keepalive`: the put outlives the page (it is being left). `hidden`: the page is
      only hidden, and one flickering in and out of view writes no oftener than the debounce: inside it, the armed timer sends. EXCEPT a
      last-seen stamp (`awaySeen`): a phone's hidden tab may never run that timer, and the stamp keeps its own pace (away-recap.js LEAVE_EVERY_MS). */
  async flushResidue({ keepalive = false, hidden = false } = {}) {
    if (hidden && !('awaySeen' in this._pending) && this._now() - this._putAt < SESSION_CONFIG.residueDebounceMs) return false;
    if (this._residueTimer) { this._clearTimer(this._residueTimer); this._residueTimer = null; }
    const patch = this._pending;
    if (this._closed || !Object.keys(patch).length) return false;
    this._pending = {}; this._sent = Object.assign({}, this._sent, patch); this._putAt = this._now();
    const ans = await this._server.rpc('hr_put_client_state', { p_slot: this.slot, p_patch: patch, p_idem: newIdem() }, { keepalive });
    if (!ans.ok && !this._closed) this._pending = Object.assign(patch, this._pending);   // kept for the next put
    return ans.ok;
  }

  /** Leave the topic, cancel every timer, forget the record and the listeners. */
  close() {
    if (this._closed) return;
    this._closed = true;
    this._held = null;
    if (this._joining) { const joining = this._joining; this._joining = null; joining(false); }
    this._dropChannel();
    if (this._retry) { this._clearTimer(this._retry); this._retry = null; }
    if (this._residueTimer) { this._clearTimer(this._residueTimer); this._residueTimer = null; }
    this._poll.stop(); this._pace.stop(); this._reads.stop();
    this._record = null;
    this._pending = {}; this._sent = {};
    this._status = 'closed';
    this._emit('closed');
    this._listeners.clear();
  }
}
