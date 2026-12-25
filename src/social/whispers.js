// ════════════════════════════════════════════════════════════════════════
// src/social/whispers.js — PRIVATE CONVERSATIONS: ONE PER OTHER PLAYER.
//
// One WhisperStore per AccountSession (owned by its SocialSession). A
// conversation is keyed by the other player's user id and becomes a chat tab
// ('w:<id>', src/data/chat-channels.js WHISPER) while it is open.
//   conversations()       the open ones, oldest first: [{ tab, id, name, unread, waited }] (`waited`: unread since before this page signed in)
//   open(id, name)        start or show one (the right-click menu's "Message")
//   close(tab)            put one away (its lines stay until the page reloads)
//   lines(tab)            its lines, oldest first
//   send(tab, text, links) ONE hr_whisper_send(p_slot, p_target, p_body, p_idem); the
//                         server refuses across a block, either way, as
//                         `unavailable` (it never says who blocked whom)
//   load()                hr_whispers_recent once, on sign-in: a conversation left unanswered opens with what was not READ yet
//   older(tab)            the lines before the oldest page read (the log scrolled to its top); a conversation's first page comes as it is opened
//   openNamed(name)       the same as open for a player the server names with no id (2124): kept by name until a line says whose it is (tabOf)
//   recheck()             a hero opened: the read marks it holds may be newer than any held before
//   heard({ id, at })     another tab of this login read one (the tab bus)
// A CONVERSATION IS WITH THE PLAYER, whichever hero each has on screen, and its tab keeps ONE name: the hero it was opened on, or whoever
// wrote while it was shut (QA pass 11: a line sent renamed it to the hero the other player had on screen, the server's to_name). A renamed hero's follows.
// HOW FAR EACH CONVERSATION WAS READ is the player's, kept in the residue field `whisperRead` ({ other id: ms }) of every open hero, the
// newest any open hero holds counting (player-switch.js's rule). Read is: drawn on screen, or its tab closed. Display state only.
// Incoming whispers arrive pushed to this account's private inbox topic
// (src/social/realtime.js); every (re)join of it re-reads hr_whispers_recent and
// ADDS what the socket missed, so a blip loses nothing.
// THIRTY DAYS, A PAGE AT A TIME (1797-private-messages-kept.sql): the sign-in read holds the last day and, further back, only the last lines of the players
// still waiting for an answer. The rest of a conversation is hr_whispers_with, 50 lines a page, asked for by the conversation on screen alone.
// A LINE THIS PLAYER SENT is pushed to the other player only, so their own other screens learn it by a read: another
// tab of this login is told one went out, and a conversation brought on screen re-reads after REREAD_MS without one.
// ════════════════════════════════════════════════════════════════════════
import { WHISPER, CHAT_LIMITS } from '../data/chat-channels.js';
import { lineOf, bodyOf, levelsOf } from './chat-lines.js';
import { askVia } from '../session/intent-ledger.js';
import { t } from '../data/player-text.js';

const REREAD_MS = 60000;
/* a page that did not come is asked for again no sooner than this (the window asks on every paint) */
const PAGE_RETRY_MS = 10000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/* A conversation with a hero the server names with no id (2124) is kept by that name until a line says whose it is. */
const nameKey = (name) => 'n:' + String(name || '').trim().toLowerCase();
export const whisperTab = (id) => WHISPER.prefix + id;
export const isWhisperTab = (tab) => typeof tab === 'string' && tab.startsWith(WHISPER.prefix);

export class WhisperStore {
  /**
   * @param {object} o
   * @param {object} o.account    the AccountSession
   * @param {object} [o.realtime] createSocialRealtime(...)
   * @param {() => number} [o.now]
   */
  constructor(o) {
    this._account = o.account;
    this._rt = o.realtime || null;
    this._now = o.now || (() => Date.now());
    this._convs = new Map();      // key (the other id, or nameKey) -> { key, id, name, lines, unread, open, last }
    this._was = new Map();        // a name's key -> the id its conversation is kept by since
    this._ids = new Set();
    this._listeners = new Set();
    this._screen = { tab: null, open: false, at: 0 };
    this._leave = null;
    this._me = null; this._loaded = null;   // the login whose inbox this hears (listen); the login whose history was read (load)
    this._busy = false; this._again = false; this._dead = false;
    this._readFrom = 0;   // when the recent whispers were last asked for
  }

  subscribe(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn); }
  _changed() { for (const fn of Array.from(this._listeners)) { try { fn(); } catch (e) { console.error('[whispers] a listener failed', e); } } }

  /** Start hearing new whispers (the inbox topic), once per sign-in; `gate` (social-session.js JoinGate) says whether a join needs its
      catch-up read (a join before the page's start read left does not: that read is the history). */
  listen(gate) {
    const me = this._account.userId;
    if (!me || this._me === me) return;
    this._me = me;
    const caught = () => this._catchUp();
    if (this._rt) this._leave = this._rt.whispers(me, (row) => { if (this._take(row, true)) this._changed(); }, gate ? gate.wrap(caught) : caught);
  }

  /** Read the recent whispers and start hearing new ones (once per sign-in). `snap`: the page's start read carried the read (hr_boot
      `social.whispers`, 1183-boot-one-read.sql), taken as this one. */
  async load(snap, gate) {
    const me = this._account.userId;
    if (!me || this._loaded === me) return false;
    this._loaded = me;
    this.listen(gate);
    return this._read(true, false, snap);
  }

  /* The recent whispers, ADDED to what is held (a line already held is skipped by id). `told`: tell the
     listeners even when nothing was added (the sign-in read). `live`: the lines are news the socket missed
     (a catch-up after a join), so one to this account opens its conversation as a pushed one does. `snap`: that read's answer, already
     here (the start read's); one that is not the server's word is read again. */
  async _read(told, live, snap) {
    this._readFrom = this._now();
    const ans = snap && snap.ok === true ? { ok: true, body: snap } : await this._account.server.rpc('hr_whispers_recent', {});
    const b = ans.body;
    if (!ans.ok || !b || b.ok !== true || !Array.isArray(b.lines)) return false;
    let any = false;
    for (const row of b.lines) if (this._take(row, live === true)) any = true;
    if (told && this._owed()) any = true;
    if (any || told) this._changed();
    return true;
  }

  /* The lines at a conversation's end that are TO this account (not yet answered) and newer than its read mark. */
  _waiting(c) {
    const at = this._readAt(c.id);
    let n = 0;
    for (let i = c.lines.length - 1; i >= 0 && c.lines[i].fromId !== this._me && c.lines[i].at > at; i--) n++;
    return n;
  }

  /* The sign-in read (QA8): whispers that came while this page was closed. A conversation with waiting lines opens with those
     unread, so the tab, its mark and the alert show at once, as a pushed one does. */
  _owed() {
    let any = false;
    for (const c of this._convs.values()) {
      const n = this._waiting(c);
      if (!n || (c.open && c.unread >= n)) continue;
      c.owed = !c.open;
      c.open = true;
      c.unread = Math.max(c.unread, n);
      c.waited = true;
      any = true;
    }
    if (any) this._trim();
    return any;
  }

  recheck() {
    let any = false;
    for (const c of this._convs.values()) {
      const n = c.unread ? this._waiting(c) : 0;
      if (n >= c.unread) continue;
      c.unread = n;
      c.waited = c.waited && n > 0;
      if (!n && c.owed) c.open = false;
      any = true;
    }
    if (any) this._changed();
  }

  /* THE READ MARK (QA10: a read or closed whisper came back on every reload until it was answered, and then on the other side). */
  _heroes() { const a = this._account; return typeof a.characters === 'function' ? a.characters().filter((cs) => cs.record) : []; }
  _marks(cs) { return (cs.record.residue && cs.record.residue.whisperRead) || {}; }
  _readAt(id) { return this._heroes().reduce((at, cs) => Math.max(at, this._marks(cs)[id] || 0), 0); }
  _markRead(c) {
    const last = c.lines[c.lines.length - 1];
    if (!last || last.fromId === this._me || last.at <= this._readAt(c.id)) return;
    this._keepMark(c.id, last.at);
    if (this._account.tellTabs) this._account.tellTabs({ read: { id: c.id, at: last.at } });
  }
  _keepMark(id, at) { for (const cs of this._heroes()) cs.setResidue('whisperRead', Object.assign({}, this._marks(cs), { [id]: at })); }

  /** Another tab of this login read a conversation up to `at` (QA pass 11: its dot and its alert stayed here until a reload), or sent the line `said`. */
  heard(m) {
    if (UUID.test(m.said)) { if (!this._ids.has(m.said)) this._catchUp(); return; }
    if (!(m.at > this._readAt(m.id))) return;   // raise-only; the residue's own rule drops a forged shape
    this._keepMark(m.id, m.at);
    this.recheck();
  }

  /* The inbox (re)joined: one re-read at a time; a join while one is out asks for one more. */
  async _catchUp() {
    if (this._dead) return;
    if (this._busy) { this._again = true; return; }
    this._busy = true;
    try { await this._read(false, true); } catch (e) { /* the next join asks again */ } finally {
      this._busy = false;
      if (this._again) { this._again = false; this._catchUp(); }
    }
  }

  _get(key) { return this._convs.get(this._was.get(key) || key); }
  _of(tab) { return this._get(String(tab).slice(WHISPER.prefix.length)); }

  /** The tab a conversation stands under now: one begun by name moves to its player's id once a line says it. */
  tabOf(tab) { const c = isWhisperTab(tab) ? this._of(tab) : null; return c ? whisperTab(c.key) : tab; }

  _named(name) { const n = String(name || '').trim().toLowerCase(); return Array.from(this._convs.values()).find((c) => c.name.toLowerCase() === n) || null; }

  _conv(id, name, key = id) {
    let c = this._convs.get(key);
    if (!c) { c = { key, id, name: name || t('social.adventurer'), lines: [], unread: 0, waited: false, open: false, last: 0, from: null, more: true, asking: false, askedAt: 0 }; this._convs.set(key, c); }
    return c;
  }

  /* A conversation begun by name is this player's: it goes on under the id, its lines into any already held there. */
  _join(c, id) {
    const held = this._convs.get(id);
    this._convs.delete(c.key);
    this._was.set(c.key, id);
    if (!held) { c.id = id; c.key = id; this._convs.set(id, c); return; }
    held.lines = held.lines.concat(c.lines).sort((x, y) => x.at - y.at);
    held.open = held.open || c.open;
    held.last = Math.max(held.last, c.last);
  }

  /* The line `l` names the other player's id: a conversation begun by name that holds it, or bears the name, is theirs. */
  _known(l, id, name) {
    const c = Array.from(this._convs.values()).find((x) => !x.id && (x.key === nameKey(name) || x.lines.some((y) => y.id === l.id)));
    if (c) this._join(c, id);
    return !!c;
  }

  /* A whisper row into its conversation (the other player is whoever is not me). A row already held only refreshes
     its names (the server renders each hero's CURRENT name, 2027-01-17), so a rename reaches it at the next read. */
  _take(row, live) {
    const l = lineOf(row);
    if (!l || !l.toName) return false;
    const mine = l.fromId === this._me;
    const other = mine ? l.toId : l.fromId;
    const joined = !!other && this._known(l, other, mine ? l.toName : l.name);
    if (this._ids.has(l.id)) return this._rename(l) || joined;
    if (!other && !mine) return false;
    /* another hero of theirs may have answered: the sent lines, read again, say whose a conversation begun by name is */
    if (live && !mine && !this._convs.has(other) && Array.from(this._convs.values()).some((x) => !x.id)) this._catchUp();
    const c = other ? this._conv(other, mine ? l.toName : l.name) : this._named(l.toName) || this._conv(null, l.toName, nameKey(l.toName));
    if (!mine && !c.open) c.name = l.name;
    this._ids.add(l.id);
    c.lines.push(l);
    c.lines.sort((x, y) => x.at - y.at);
    while (c.lines.length > CHAT_LIMITS.linesPerTab) this._ids.delete(c.lines.shift().id);
    c.last = Math.max(c.last, l.at);
    if (live && !mine && l.at > this._readAt(other)) {
      c.open = true;
      const s = this._screen;
      if (!(s.open && this.tabOf(s.tab) === whisperTab(other) && this._now() - s.at < 1000)) c.unread++;
    }
    this._trim();
    return true;
  }

  _rename(l) {
    const mine = l.fromId === this._me;
    const c = l.toId ? this._convs.get(mine ? l.toId : l.fromId) : this._named(l.toName);
    const held = c && c.lines.find((x) => x.id === l.id);
    if (!held || (held.name === l.name && held.toName === l.toName)) return false;
    if (!mine && c.name === held.name) c.name = l.name;
    held.name = l.name;
    held.toName = l.toName;
    return true;
  }

  /* One page of a conversation: the newest (`from` null), then the lines before the oldest one a page brought. */
  async _page(c) {
    if (!c.id || c.asking || !c.more || this._now() - c.askedAt < PAGE_RETRY_MS) return false;
    c.asking = true;
    c.askedAt = this._now();
    const ans = await this._account.server.rpc('hr_whispers_with', { p_other: c.id, p_before: c.from }).catch(() => null);
    c.asking = false;
    const b = ans && ans.ok ? ans.body : null;
    if (this._dead || this._convs.get(c.key) !== c || !b || b.ok !== true || !Array.isArray(b.lines)) return false;
    c.askedAt = 0;
    if (b.lines.length) c.from = b.lines[0].id;
    for (const row of b.lines) this._take(row, false);
    c.more = b.more === true && c.lines.length < CHAT_LIMITS.linesPerTab;
    this._changed();
    return true;
  }

  /** The conversation on screen stands at its oldest line: the page before it. One ask at a time; nothing once the server has no more, or the tab is full. */
  older(tab) {
    const c = this._of(tab);
    return c && c.from ? this._page(c) : Promise.resolve(false);
  }

  /* At most CHAT_LIMITS.whisperTabsMax open: the quietest read one closes first. One with an unread line never does: its tab is where the player
     learns who wrote (more friends than tabs can write in 30 days). */
  _trim(keep) {
    const shown = this._screen.open ? this.tabOf(this._screen.tab) : null;
    const open = Array.from(this._convs.values()).filter((c) => c.open);
    open.sort((a, b) => a.last - b.last);
    while (open.length > CHAT_LIMITS.whisperTabsMax) {
      const i = open.findIndex((c) => !c.unread && c !== keep && whisperTab(c.key) !== shown);
      if (i < 0) return;
      open.splice(i, 1)[0].open = false;
    }
  }

  conversations() {
    return Array.from(this._convs.values()).filter((c) => c.open).sort((a, b) => a.last - b.last)
      .map((c) => ({ tab: whisperTab(c.key), id: c.id, name: c.name, unread: c.unread, waited: c.waited }));
  }

  /** Every player a conversation was ever held with this page, open or not: [{ id, name }] (a '/w Name' resolves among these). */
  known() { return Array.from(this._convs.values()).map((c) => ({ id: c.id, name: c.name })); }

  lines(tab) { const c = this._of(tab); return c ? c.lines : []; }
  nameOf(tab) { const c = this._of(tab); return c ? c.name : null; }

  /** Start (or show) a conversation with a player. Returns its tab, or null for a bad id. */
  open(id, name) {
    if (typeof id !== 'string' || !UUID.test(id) || id === this._me) return null;
    const c = this._conv(id, name);
    if (name) c.name = name;
    return this._show(c);
  }

  /** The same for a player the server names with no id. */
  openNamed(name) {
    if (!String(name || '').trim()) return null;
    return this._show(this._get(nameKey(name)) || this._named(name) || this._conv(null, name, nameKey(name)));
  }

  _show(c) {
    c.open = true;
    c.last = c.last || Date.now();
    this._trim(c);
    this._changed();
    return whisperTab(c.key);
  }

  close(tab) {
    const c = this._of(tab);
    if (!c || !c.open) return false;
    c.open = false;
    c.unread = 0;
    c.waited = false;
    this._markRead(c);
    this._changed();
    return true;
  }

  /* The window reports what it shows on every paint; a report older than a second means it closed. */
  view(tab, open) {
    const was = this._screen;
    this._screen = { tab, open: !!open, at: this._now() };
    const c = open && isWhisperTab(tab) ? this._of(tab) : null;
    if (c && !(was.open && was.tab === tab) && this._now() - this._readFrom > REREAD_MS) this._catchUp();
    if (c && !c.from) this._page(c);
    if (c) this.read(tab);
  }

  /** This conversation's lines were on screen (its own tab, or a line of it on the new Chat's All). */
  read(tab) {
    const c = this._of(tab);
    if (!c) return;
    this._markRead(c);
    if (c.unread) { c.unread = 0; c.waited = false; this._changed(); }
  }

  async send(tab, text, links) {
    const c = this._of(tab), id = c ? c.id : String(tab).slice(WHISPER.prefix.length);
    if (c && !id) return this._send(c.name, bodyOf(text, links));
    if (!UUID.test(id)) return { ok: false, error: 'no_player' };
    return this._send(id, bodyOf(text, links));
  }

  /** "/w Name message" for a name no conversation or friend holds (chat-commands.js): the SERVER finds the hero (hr_whisper_send takes a
      name, hr_social_target), and its line opens the conversation with the player it found. { ok, tab } or the server's refusal
      (`no_player`: nobody by that name). */
  async sendName(name, text) {
    const n = String(name || '').trim();
    if (!n || n.length > 40) return { ok: false, error: 'no_player' };
    const r = await this._send(n, bodyOf(text, []));
    const l = r.ok ? r.line : null;
    /* sent, whoever is there: a line with no id opens the conversation by its name (2124) */
    return l && l.toId ? { ok: true, tab: this.open(l.toId, l.toName) } : r.ok ? { ok: true, tab: this.openNamed(l && l.toName ? l.toName : n) } : r;
  }

  /* ONE hr_whisper_send to `target` (an id, or a name the server finds). */
  async _send(target, body) {
    const a = this._account;
    const cs = a.viewed === null ? null : a.character(a.viewed);
    if (!cs) return { ok: false, error: 'no_character' };
    if (!body) return { ok: false, error: 'empty' };
    if (body.length > CHAT_LIMITS.bodyMax) return { ok: false, error: 'too_long' };
    const ans = await askVia(a, 'whisper_send', () => a.server.rpc('hr_whisper_send', { p_slot: cs.slot, p_target: target, p_body: body, p_idem: globalThis.crypto.randomUUID() }));
    const b = ans.body;
    if (!ans.ok || !b || b.ok !== true) return { ok: false, error: (b && typeof b.error === 'string' && b.error) || ans.error || 'refused', ...levelsOf(b) };
    const line = lineOf(b.line);
    if (this._take(b.line, false)) this._changed();
    if (line && a.tellTabs) a.tellTabs({ read: { said: line.id } });
    return { ok: true, line };
  }

  /** A player was blocked: their conversation closes and its lines go. */
  hideFrom(at) {
    const c = this._get(at) || this._get(nameKey(at));
    if (!c) return;
    for (const l of c.lines) this._ids.delete(l.id);
    this._convs.delete(c.key);
    for (const [k, id] of this._was) if (id === c.key) this._was.delete(k);
    this._changed();
  }

  destroy() { this._dead = true; if (this._leave) this._leave(); this._listeners.clear(); }
}
