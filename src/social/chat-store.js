// ════════════════════════════════════════════════════════════════════════
// src/social/chat-store.js — THE ACCOUNT'S CHAT: THE LINES OF EACH TAB, THEIR
// UNREAD COUNTS, AND THE ONE WAY TO SEND.
//
// One ChatStore per AccountSession (owned by its SocialSession). It speaks for
// the VIEWED character: that character's party decides which Party lines it
// hears and the account's clan which Clan lines, and a line it sends is that
// character's. Both channels are the SERVER's (hr_chat_recent answers them); the
// client only notices that the character's party changed and asks again (a
// clan joined or left asks again through refresh(), clan-intents.js).
//   lines(tab)    the tab's lines, oldest first (CHAT_LIMITS.linesPerTab kept)
//   unread(tab)   lines that arrived while the tab was not on screen
//   view(tab, on) the window reports what is on screen (on = window open)
//   send(tab, text, links)  ONE hr_chat_send(p_slot, p_kind, p_body, p_idem); the line
//                 shows when the server answers it, never before
//   draft         what the input holds (display state, survives a tab switch)
//   addLink(id)   put a catalogue item's link into the draft
//   tell(tab, l)  a townsperson's line (a town crier): display-only, kept
//                 through re-reads, never sent; untell(tab, id) takes it back
//   note(text, news)  a System line of this page's own (a chime's, src/shell/sound-lines.js): display-only, kept through re-reads
//   hideFrom(id)  drop a blocked player's lines now (the history reads and the
//                 party / whisper pushes stop at the server; a PUBLIC channel's
//                 pushed line from a blocked player is dropped here, `blocked`)
// Live lines arrive by private broadcast (src/social/realtime.js); every (re)join
// of a topic re-reads the history and ADDS what the socket missed (catch-up), so
// a blip loses nothing and nothing already shown is taken away by it.
// System lines are the server's notices (channel 'system') and the account's
// alerts (src/shell/alerts.js: rare drops, knock-outs, low supplies, ended hunts).
// ════════════════════════════════════════════════════════════════════════
import { CHAT_TABS, CHAT_LIMITS } from '../data/chat-channels.js';
import { lineOf, systemLine, findParts, tabOfChannel, bodyOf, linkLabel, clockOf, levelsOf } from './chat-lines.js';
import { partyMembershipOf, partyPeopleOf } from '../session/party-sections.js';
import { FIND_HOLD, createFindQueue, findKeyOf } from '../session/find-hold.js';
import { switchOn } from '../session/player-switch.js';
import { CRIER_SHOWN } from '../data/play-switches.js';
import { askVia } from '../session/intent-ledger.js';
import { reconnectDelay } from '../session/frame-channel.js';
import { uiIron } from '../render/ui-skin.js';

/* the new interface tells a find one way, whoever says it: the server or the hero's own notice */
const ironPage = () => typeof document !== 'undefined' && uiIron(document);

const SERVER_TABS = Object.freeze(['global', 'trade', 'party', 'clan', 'system']);
/** The new interface's first tab (?ui=iron, src/shell/windows/chat-iron.js): every room at once, so what is on it is read in all of them. */
export const ALL_TAB = 'all';
const SEND_KIND = Object.freeze(Object.fromEntries(CHAT_TABS.filter((t) => t.send).map((t) => [t.id, t.send])));

const LOST_MS = 4000;

export class ChatStore {
  /**
   * @param {object} o
   * @param {object} o.account   the AccountSession (its server link, the viewed character)
   * @param {object} [o.realtime] createSocialRealtime(...)
   * @param {() => number} [o.now]
   * @param {(id: string) => boolean} [o.blocked]  has this account blocked that player (the BlockStore)?
   * @param {(fn: Function, ms: number) => any} [o.later]  the catch-up's coalescing timer
   * @param {{ now?: () => number, later?: (fn: () => void, ms: number) => any }} [o.finds]  the clock its held finds wait on (find-hold.js)
   * @param {{ wrap: (fn: Function) => Function }} [o.gate]  whether a join needs its catch-up (social-session.js JoinGate)
   */
  constructor(o) {
    this._account = o.account;
    this._rt = o.realtime || null;
    this._now = o.now || (() => Date.now());
    this._blocked = o.blocked || (() => false);
    this._later = o.later || ((fn, ms) => setTimeout(fn, ms));
    this._catch = { soon: false, busy: false, again: false };
    this._owed = false; this._misses = 0; this._oweDue = false;   // a refresh whose read failed, how many reads in a row did, and its next try armed (_oweSoon)
    this._dead = false;
    this._lines = new Map(CHAT_TABS.map((t) => [t.id, []]));
    this._ids = new Set();
    this._finds = createFindQueue(o.finds);   // the server's lines of finds still to fall in the World (find-hold.js)
    this._unread = new Map();
    this._listeners = new Set();
    this.lost = false; this._offLine = null; this._lostDue = null;   // the live lines have been away for LOST_MS (the Chat says Reconnecting)
    this._leavePublic = null; this._leaveInbox = null; this._inbox = false;   // Global and System, joined once; the inbox's line listener
    this._gate = o.gate || null;   // social-session.js JoinGate: a join before the page's start read left needs no catch-up
    this._caught = () => this._catchUpSoon();
    this._snap = null;   // the page's start read's chat for one hero (start), spent by the first refresh of that hero
    this._key = null;
    this._offChar = null;
    this._offAlerts = null;
    this._alertSeen = new Set();
    this._screen = { tab: 'global', open: false, at: 0 };
    this.party = null;
    this.clan = null;
    this.trade = false;   // the server holds a Trade room (hr_chat_recent `trade`); its live lines ride Global's batch
    this.draft = { text: '', links: [], rev: 0 };
    this.loading = false;
    this._offAccount = null;
  }

  /** Join the public topics now, before the page's start read leaves (SocialSession.prejoin): that read is their history. */
  prejoin() { this._listen(); }

  /** Start following the viewed character (its history, then its channels). Idempotent. `snap` ({ slot, chat }): the page's start read
      carried that hero's history (hr_boot `social.chat`, 1183-boot-one-read.sql), taken as its first refresh. */
  start(snap) {
    if (this._offAccount) return Promise.resolve(false);
    this._snap = snap && Number.isInteger(snap.slot) && snap.chat && snap.chat.ok === true ? snap : null;
    this._offAccount = this._account.subscribe((why) => { if (why === 'viewed' || why === 'opened' || why === 'closed') this._follow(); });
    return this._follow();
  }

  subscribe(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn); }
  _changed() { for (const fn of Array.from(this._listeners)) { try { fn(); } catch (e) { console.error('[chat] a listener failed', e); } } }

  /** The character this store speaks for: the viewed one. */
  character() { const a = this._account; return a.viewed === null ? null : a.character(a.viewed); }

  /* every line a tab holds; lines() is those the player lets show */
  _held(tab) { return this._lines.get(tab) || []; }
  /* THE TOWN CRIER MUTED (src/data/play-switches.js CRIER_SHOWN): the paid lines and the townsfolk's tips are held, not shown, so on again they are
     there. A line this account paid for stays: its own player must see it went out. */
  _muted(l) { return (l.npc === true || (l.crier === true && l.fromId !== this._account.userId)) && !this._crierOn(); }
  _crierOn() { return !this._account.characters || switchOn(this._account.characters(), CRIER_SHOWN); }
  lines(tab) { const all = this._held(tab); return all.some((l) => l.npc || l.crier) && !this._crierOn() ? all.filter((l) => !this._muted(l)) : all; }
  unread(tab) { return this._unread.get(tab) || 0; }
  /** The viewed hero's party seats this account's heroes alone, so nobody else reads its lines (the server's `party_people`; false when it sends none). */
  get alone() {
    const cs = this.character(), seats = cs ? Array.from(partyPeopleOf(cs).values()) : [];
    return seats.length > 0 && seats.every((p) => p.id === this._account.userId);
  }
  /** Is a tab shown right now (the Party tab only while in a party, the Clan tab only while the account is in a clan)? */
  shows(tab) {
    const row = CHAT_TABS.find((t) => t.id === tab);
    if (!row) return false;
    return row.needs === 'party' ? !!this.party : row.needs === 'clan' ? !!this.clan : row.needs === 'trade' ? this.trade : true;
  }

  /* The window says what it shows on every paint (4 Hz); a report older than a second means it closed. */
  view(tab, open) {
    this._screen = { tab, open: !!open, at: this._now() };
    if (open && tab === ALL_TAB && this._unread.size) { this._unread.clear(); this._changed(); }
    if (open && this._unread.get(tab)) { this._unread.delete(tab); this._changed(); }
  }
  _onScreen(tab) { const s = this._screen; return s.open && (s.tab === tab || s.tab === ALL_TAB) && this._now() - s.at < 1000; }

  /* The key that says the server's channels may have moved: the viewed character and its party. */
  _keyOf(cs) {
    if (!cs) return null;
    const p = partyMembershipOf(cs);
    return cs.slot + '|' + (p ? p.id : '');
  }

  _follow() {
    const cs = this.character();
    if (this._offChar) { this._offChar(); this._offChar = null; }
    if (cs) this._offChar = cs.subscribe(() => { if (this._keyOf(cs) !== this._key) this.refresh(); });
    return this._keyOf(cs) !== this._key ? this.refresh() : Promise.resolve(false);
  }

  /** Read the history and the channels from the server, then listen to exactly those channels. */
  async refresh() {
    const cs = this.character();
    this._key = this._keyOf(cs);
    if (!cs) return false;
    const key = this._key;
    const snap = this._snap && this._snap.slot === cs.slot ? this._snap.chat : null;
    this._snap = null;
    this.loading = true;
    this._changed();
    const ans = snap ? { ok: true, body: snap } : await this._account.server.rpc('hr_chat_recent', { p_slot: cs.slot });
    if (key !== this._key) return false;
    this.loading = false;
    const b = ans.body;
    if (!ans.ok || !b || b.ok !== true || !Array.isArray(b.lines)) { this._owed = ans.closed !== true; this._oweSoon(); this._changed(); return false; }
    this._owed = false; this._misses = 0;
    this._channels(b);
    for (const tab of SERVER_TABS) {
      /* the server's window replaces the server's lines; the client's own stay: the System tab's alerts, a townsperson's line (tell) */
      const keep = this._held(tab).filter((l) => (tab === 'system' && l.system) || l.npc === true);
      for (const l of this._held(tab)) if (!keep.includes(l)) this._ids.delete(l.id);
      this._lines.set(tab, keep);
    }
    for (const row of b.lines) this._take(row, false);
    for (const tab of SERVER_TABS) this._held(tab).sort((x, y) => x.at - y.at);
    this._listen();
    this._changed();
    return true;
  }

  /* The channels the server names for this hero, from either read of them. A tab whose channel is another one now drops the old one's
     lines. True when one moved. */
  _channels(b) {
    const was = { party: this.party, clan: this.clan }, traded = this.trade;
    this.party = typeof b.party === 'string' ? b.party : null;
    this.clan = typeof b.clan === 'string' ? b.clan : null;
    this.trade = b.trade === 'trade';
    const moved = ['party', 'clan'].filter((tab) => this[tab] !== was[tab]);
    for (const tab of moved) {
      const keep = this._held(tab).filter((l) => l.npc === true);
      for (const l of this._held(tab)) if (!keep.includes(l)) this._ids.delete(l.id);
      this._lines.set(tab, keep); this._unread.delete(tab);
    }
    return moved.length > 0 || traded !== this.trade;
  }

  /* A REFRESH WHOSE READ FAILED IS OWED: the hero's key is already held, so nothing else would ask again, and its Party and Clan tabs would
     be missing (or the last hero's) until a reload. The catch-up asks, on a wait that grows with each miss; a join's own may come first. */
  _oweSoon() {
    if (!this._owed || this._oweDue || this._dead) return;
    this._oweDue = true;
    this._later(() => { this._oweDue = false; if (this._owed) this._catchUp(); }, reconnectDelay(++this._misses));
  }

  /* THE TOPICS: Global and System joined ONCE (a re-read on a switch or a party change is the history, so they are never left and joined
     again, each join a catch-up read), and the inbox's line listener (a party's and a clan's lines arrive in the account's inbox) while the
     hero has either. A join the gate says the start read covers asks nothing. */
  _listen() {
    if (!this._rt) return;
    if (!this._offLine && this._rt.watch) this._offLine = this._rt.watch((off) => this._line(off));
    const channels = ['global', 'system', this.party, this.clan].filter(Boolean);
    const onRow = (row) => { if (this._take(row, true)) this._changed(); };
    const caught = this._gate ? this._gate.wrap(this._caught) : this._caught;
    if (!this._leavePublic) this._leavePublic = this._rt.chat(this._account.userId, channels.slice(0, 2), onRow, caught);
    const inbox = channels.slice(2);
    if (inbox.length > 0 === this._inbox) return;
    this._inbox = inbox.length > 0;
    if (this._leaveInbox) { this._leaveInbox(); this._leaveInbox = null; }
    if (this._inbox) this._leaveInbox = this._rt.chat(this._account.userId, inbox, onRow, caught);
  }

  /* The live lines dropped or are back. A blip is not said; past LOST_MS it is, so a quiet room is never mistaken for an empty one. */
  _line(off) {
    clearTimeout(this._lostDue);
    if (off) this._lostDue = setTimeout(() => { this.lost = true; this._changed(); }, LOST_MS);
    else if (this.lost) { this.lost = false; this._changed(); }
  }

  /* A topic (re)joined: re-read the history once the joins of a burst have landed (CHAT_LIMITS.catchUpMs) and ADD
     the lines the socket missed, as the news they are (unread off screen), with the channels it names. One read at a time; a join while one is
     out asks for one more. Never re-joins. */
  _catchUpSoon() {
    if (this._catch.soon) return;
    this._catch.soon = true;
    this._later(() => { this._catch.soon = false; this._catchUp(); }, CHAT_LIMITS.catchUpMs);
  }

  async _catchUp() {
    const c = this._catch;
    if (this._dead) return;
    if (c.busy) { c.again = true; return; }
    const cs = this.character();
    if (!cs) return;
    const key = this._key;
    c.busy = true;
    try {
      const ans = await this._account.server.rpc('hr_chat_recent', { p_slot: cs.slot });
      const b = ans && ans.body;
      if (key === this._key && ans.ok && b && b.ok === true && Array.isArray(b.lines)) {
        const first = this._owed;   // the refresh this hero never got: its lines are history, not news
        this._owed = false; this._misses = 0;
        let any = this._channels(b);
        this._listen();
        for (const row of b.lines) if (this._take(row, !first)) any = true;
        if (any) { for (const tab of SERVER_TABS) this._held(tab).sort((x, y) => x.at - y.at); this._changed(); }
      }
    } catch (e) { /* the next join asks again */ } finally {
      c.busy = false;
      if (c.again) { c.again = false; this._catchUp(); } else this._oweSoon();
    }
  }

  /* One server row into its tab. Returns true when a line was added (or a held one renamed). A pushed line from a
     player this account blocked is dropped (a public topic reaches every socket; the server filters the reads and the
     private pushes). A row already held only takes its speaker's name: hr_chat_row renders the hero's CURRENT name,
     so a rename reaches the lines on screen at the next read. */
  _take(row, live) {
    const l = lineOf(row);
    if (!l) return false;
    if (this._ids.has(l.id)) return this._rename(l);
    if (live && l.fromId && this._blocked(l.fromId)) return false;
    const tab = tabOfChannel(l.channel, this.party, this.clan);
    if (!tab) return false;
    if ('find' in l && l.find && this._unfallen(tab, l, live)) return false;
    this._push(tab, l, live);
    return true;
  }

  /* The server's line of this account's own find waits for it to fall where the player is watching that hunt, then stands at that moment. */
  _unfallen(tab, l, live) {
    const cs = l.fromId === this._account.userId ? this._account.character(l.slot) : null;
    if (!cs || this._serverNow() - l.at > FIND_HOLD.MAX_MS) return false;
    return this._finds.hold(l.id, cs, () => findKeyOf(cs, l.find, l.at), () => {
      if (this._dead || this._ids.has(l.id)) return;
      const at = this._serverNow();
      this._push(tab, Object.assign(l, { at, time: clockOf(at) }), live);
      this._changed();
    });
  }

  _rename(l) {
    const tab = l.system ? null : tabOfChannel(l.channel, this.party, this.clan);
    const held = tab ? this._held(tab).find((x) => x.id === l.id) : null;
    if (!held || held.name === l.name) return false;
    held.name = l.name;
    return true;
  }

  /* Every line stands at its own time (QA pass 12: a find pushed late stood at 01:01 under the 01:07 lines). */
  _push(tab, l, live) {
    const list = this._lines.get(tab);
    this._ids.add(l.id);
    let at = list.length;
    while (at && list[at - 1].at > l.at) at--;
    list.splice(at, 0, l);
    while (list.length > CHAT_LIMITS.linesPerTab) this._ids.delete(list.shift().id);
    if (live && !this._onScreen(tab) && !this._muted(l)) this._unread.set(tab, this.unread(tab) + 1);
  }

  /* The server's clock, as its lines are stamped; this browser's before it has answered. */
  _serverNow() { const cs = this.character(), at = cs && cs.serverNow ? cs.serverNow() : null; return Number.isFinite(at) ? at : this._now(); }

  /** The alerts become System lines as they fire (each alert id once). */
  followAlerts(alerts) {
    if (this._offAlerts) this._offAlerts();
    const take = () => {
      let any = false;
      /* a line said first and taken back for another hero's (alerts.js takenBack): one end, one line */
      const gone = alerts.takenBack ? alerts.takenBack() : new Set(), sys = this._lines.get('system');
      for (let i = sys.length - 1; i >= 0 && gone.size; i--) if (gone.has(sys[i].id.slice(6))) { this._ids.delete(sys[i].id); sys.splice(i, 1); any = true; }
      for (const a of alerts.list().slice().reverse()) {
        if (this._alertSeen.has(a.id)) continue;
        this._alertSeen.add(a.id);
        this._push('system', Object.assign(systemLine('alert:' + a.id, a.text, this._serverNow()), a.brief ? { brief: a.brief } : null,
          String(a.id).startsWith('piece:') && a.hero ? { foundBy: a.hero, ...(a.piece && ironPage() ? { parts: findParts(a.hero, a.piece) } : null) } : null), true);   // brief: the new interface's shorter line; foundBy: whose find it tells (chat-iron.js)
        any = true;
      }
      if (any) this._changed();
    };
    this._offAlerts = alerts.subscribe(take);
    take();
  }

  /**
   * A townsperson's line into a tab (a town crier, src/shell/town-criers.js: chat-lines.js npcLine). Local and display-only:
   * it is never sent, no other player sees it, and it stays through the server's re-reads. News like a pushed line
   * (unread off screen). True when added.
   */
  tell(tab, l) {
    if (!l || l.npc !== true || !this._lines.has(tab) || this._ids.has(l.id)) return false;
    this._push(tab, l, true);
    this._changed();
    return true;
  }

  /** Take a townsperson's line back (the thing it spoke of has passed): only a line `tell` put there. @returns whether one went */
  untell(tab, id) {
    const at = this._held(tab).findIndex((l) => l.id === id && l.npc === true);
    if (at < 0) return false;
    this._held(tab).splice(at, 1);
    this._ids.delete(id);
    this._changed();
    return true;
  }

  /** A System line of this page's own, at the server's clock; `news`: it counts as unread off screen. */
  note(text, news) {
    this._push('system', systemLine('note:' + (this._notes = (this._notes || 0) + 1), text, this._serverNow()), news === true);
    this._changed();
  }

  /** Put a catalogue item's link into the draft (from the bag's "Link in chat"). */
  addLink(id) {
    if (this.draft.links.length >= CHAT_LIMITS.linksMax) return false;
    const label = linkLabel(id);
    const sep = this.draft.text && !/\s$/.test(this.draft.text) ? ' ' : '';
    this.draft = { text: (this.draft.text + sep + label + ' ').slice(0, CHAT_LIMITS.bodyMax), links: this.draft.links.concat(id), rev: this.draft.rev + 1 };
    this._changed();
    return true;
  }

  setDraft(text) { this.draft = { text: String(text || '').slice(0, CHAT_LIMITS.bodyMax), links: this.draft.links, rev: this.draft.rev }; }

  /** The line `sent` went. What the player wrote while the server answered stays: the letters after it, or a line that is no longer it. */
  spent(sent, links) {
    const { text, links: held, rev } = this.draft, line = String(sent || ''), after = text.startsWith(line);
    const rest = after ? text.slice(line.length).trimStart() : line.startsWith(text) ? '' : text;
    this.draft = { text: rest, links: !rest ? [] : after ? held.slice((links || []).length) : held, rev: rev + 1 };
  }

  /**
   * Send the draft to a tab's channel. Resolves { ok } or { ok:false, error }.
   * The line is shown from the server's answer (its name, level and role are the server's).
   */
  async send(tab, text, links) {
    const kind = SEND_KIND[tab];
    const cs = this.character();
    if (!kind) return { ok: false, error: 'read_only' };
    if (!cs) return { ok: false, error: 'no_character' };
    const body = bodyOf(text, links);
    if (!body) return { ok: false, error: 'empty' };
    if (body.length > CHAT_LIMITS.bodyMax) return { ok: false, error: 'too_long' };
    const ans = await askVia(this._account, 'chat_send', () => this._account.server.rpc('hr_chat_send', { p_slot: cs.slot, p_kind: kind, p_body: body, p_idem: globalThis.crypto.randomUUID() }));
    const b = ans.body;
    if (!ans.ok || !b || b.ok !== true) {
      const error = (b && typeof b.error === 'string' && b.error) || ans.error || 'refused';
      /* THE SERVER SAYS THIS ACCOUNT HAS NO SUCH CHANNEL (QA pass 15 B: a removed member's Clan tab stood and answered "Not in a clan" until a
         reload): the tabs follow the server's channels again, so the tab goes with its answer */
      if (error === 'not_in_clan' || error === 'not_in_party') this.refresh();
      /* Global's slow mode (31-1) says how long this account waits, in the server's whole seconds */
      return { ok: false, error, waitS: b && Number.isSafeInteger(b.wait_s) ? b.wait_s : null, ...levelsOf(b) };
    }
    this.spent(text, links);
    if (this._take(b.line, false)) this._changed();
    return { ok: true };
  }

  /**
   * Pay the Town Crier for this line, at the price the player saw. Resolves { ok, price, n, perDay } or { ok:false, error, verb: 'crier', ... } (the server's numbers).
   * The line is shown from the server's answer, and the character is re-read so the purse changes only from the envelope.
   */
  async cry(text, links, price) {
    const cs = this.character();
    if (!cs) return { ok: false, error: 'no_character' };
    const body = bodyOf(text, links);
    if (!body) return { ok: false, error: 'empty' };
    if (!Number.isSafeInteger(price)) return { ok: false, error: 'bad_quote' };
    const ans = await askVia(this._account, 'crier_send', () => this._account.server.rpc('hr_crier_send', { p_slot: cs.slot, p_body: body, p_price: price, p_idem: globalThis.crypto.randomUUID() }));
    const b = ans.body;
    const int = (v) => (Number.isSafeInteger(v) ? v : null);
    if (!ans.ok || !b || b.ok !== true) {
      return { ok: false, error: (b && typeof b.error === 'string' && b.error) || ans.error || 'refused', verb: 'crier',
        n: int(b && b.n), max: int(b && b.max), need: int(b && b.need), level: int(b && b.level), perDay: int(b && b.per_day), waitS: int(b && b.wait_s), price: int(b && b.price) };
    }
    this.spent(text, links);
    if (b.line && this._take(b.line, false)) this._changed();
    if (typeof cs.load === 'function') await cs.load();
    return { ok: true, price: int(b.price) ?? price, n: int(b.n), perDay: int(b.per_day) };
  }

  /** A player was blocked: their lines leave every tab now. */
  hideFrom(userId) {
    let any = false;
    for (const [tab, list] of this._lines) {
      const kept = list.filter((l) => l.fromId !== userId);
      if (kept.length !== list.length) { any = true; this._lines.set(tab, kept); }
    }
    if (any) this._changed();
  }

  destroy() {
    this._dead = true;
    this._finds.clear();
    if (this._offLine) this._offLine();
    clearTimeout(this._lostDue);
    if (this._leavePublic) this._leavePublic();
    if (this._leaveInbox) this._leaveInbox();
    if (this._offChar) this._offChar();
    if (this._offAlerts) this._offAlerts();
    if (this._offAccount) this._offAccount();
    this._listeners.clear();
  }
}
