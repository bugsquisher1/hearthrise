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
//   recheck()             a hero opened: the read marks it holds may be newer than any held before
//   heard({ id, at })     another tab of this login read one (the tab bus)
// A CONVERSATION IS WITH THE PLAYER, whichever hero each has on screen, and its tab keeps ONE name: the hero it was opened on, or whoever
// wrote while it was shut (QA pass 11: a line sent renamed it to the hero the other player had on screen, the server's to_name). A renamed hero's follows.
// A HERO THAT HIDES IS KNOWN BY ITS NAME ALONE until it answers (2124-who-is-shown.sql: to_id null), so a conversation opened by that name is keyed
// by it (NAMED + name, `who` null: no page to ask for, and a line goes to the name) and keeps its tab when the answer says whose it is.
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
import { lineOf, bodyOf } from './chat-lines.js';
import { askVia } from '../session/intent-ledger.js';
import { t } from '../data/player-text.js';

const REREAD_MS = 60000;
/* a page that did not come is asked for again no sooner than this (the window asks on every paint) */
const PAGE_RETRY_MS = 10000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAMED = '~';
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
    this._convs = new Map();      // other id, or NAMED + name -> { id (that key), who (the account's id, or null), name, lines, unread, open, last }
    this._named = new Map();      // an account that answered -> the key its conversation was opened by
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
    const at = this._readAt(c.who);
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
    if (!last || last.fromId === this._me || last.at <= this._readAt(c.who)) return;
    this._keepMark(c.who, last.at);
    if (this._account.tellTabs) this._account.tellTabs({ read: { id: c.who, at: last.at } });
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

  /* A conversation by its key, or by the account it turned out to be; `_of`: by its tab. */
  _find(id) { return this._convs.get(id) || this._convs.get(this._named.get(id)); }
  _of(tab) { return this._find(String(tab).slice(WHISPER.prefix.length)); }
  _conv(id, name) {
    let c = this._find(id);
    const by = c ? null : this._convs.get(NAMED + name);
    if (by && !by.who) { by.who = id; this._named.set(id, by.id); return by; }
    if (!c) { c = { id, who: UUID.test(id) ? id : null, name: name || t('social.adventurer'), lines: [], unread: 0, waited: false, open: false, last: 0, from: null, more: true, asking: false, askedAt: 0 }; this._convs.set(id, c); }
    return c;
  }

  /* A whisper row into its conversation (the other player is whoever is not me). A row already held only refreshes
     its names (the server renders each hero's CURRENT name, 2027-01-17), so a rename reaches it at the next read. */
  _take(row, live) {
    const l = lineOf(row);
    if (!l || !l.toName) return false;
    if (this._ids.has(l.id)) return this._rename(l);
    const mine = l.fromId === this._me;
    const other = mine ? l.toId || NAMED + l.toName : l.fromId;
    if (!other) return false;
    const c = this._conv(other, mine ? l.toName : l.name);
    if (!mine && !c.open) c.name = l.name;
    this._ids.add(l.id);
    c.lines.push(l);
    c.lines.sort((x, y) => x.at - y.at);
    while (c.lines.length > CHAT_LIMITS.linesPerTab) this._ids.delete(c.lines.shift().id);
    c.last = Math.max(c.last, l.at);
    if (live && !mine && l.at > this._readAt(other)) {
      c.open = true;
      const s = this._screen;
      if (!(s.open && s.tab === whisperTab(c.id) && this._now() - s.at < 1000)) c.unread++;
    }
    this._trim();
    return true;
  }

  _rename(l) {
    const mine = l.fromId === this._me;
    const c = this._find(mine ? l.toId || NAMED + l.toName : l.fromId);
    const held = c && c.lines.find((x) => x.id === l.id);
    if (!held || (held.name === l.name && held.toName === l.toName)) return false;
    if (!mine && c.name === held.name) c.name = l.name;
    held.name = l.name;
    held.toName = l.toName;
    return true;
  }

  /* One page of a conversation: the newest (`from` null), then the lines before the oldest one a page brought. */
  async _page(c) {
    if (!c.who || c.asking || !c.more || this._now() - c.askedAt < PAGE_RETRY_MS) return false;
    c.asking = true;
    c.askedAt = this._now();
    const ans = await this._account.server.rpc('hr_whispers_with', { p_other: c.who, p_before: c.from }).catch(() => null);
    c.asking = false;
    const b = ans && ans.ok ? ans.body : null;
    if (this._dead || this._convs.get(c.id) !== c || !b || b.ok !== true || !Array.isArray(b.lines)) return false;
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
    const shown = this._screen.open ? this._screen.tab : null;
    const open = Array.from(this._convs.values()).filter((c) => c.open);
    open.sort((a, b) => a.last - b.last);
    while (open.length > CHAT_LIMITS.whisperTabsMax) {
      const i = open.findIndex((c) => !c.unread && c !== keep && whisperTab(c.id) !== shown);
      if (i < 0) return;
      open.splice(i, 1)[0].open = false;
    }
  }

  conversations() {
    return Array.from(this._convs.values()).filter((c) => c.open).sort((a, b) => a.last - b.last)
      .map((c) => ({ tab: whisperTab(c.id), id: c.id, name: c.name, unread: c.unread, waited: c.waited }));
  }

  /** Every player a conversation was ever held with this page, open or not: [{ id, name }] (a '/w Name' resolves among these). */
  known() { return Array.from(this._convs.values()).map((c) => ({ id: c.id, name: c.name })); }

  lines(tab) { const c = this._of(tab); return c ? c.lines : []; }
  nameOf(tab) { const c = this._of(tab); return c ? c.name : null; }

  /** Start (or show) a conversation with a player. Returns its tab, or null for a bad id. */
  open(id, name) {
    if (typeof id !== 'string' || !(UUID.test(id) || this._convs.has(id)) || id === this._me) return null;
    const c = this._conv(id, name);
    if (name) c.name = name;
    c.open = true;
    c.last = c.last || Date.now();
    this._trim(c);
    this._changed();
    return whisperTab(c.id);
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
    const c = this._of(tab), to = c ? c.who || c.name : String(tab).slice(WHISPER.prefix.length);
    if (!c && !UUID.test(to)) return { ok: false, error: 'no_player' };
    return this._send(to, bodyOf(text, links));
  }

  /** "/w Name message" for a name no conversation or friend holds (chat-commands.js): the SERVER finds the hero (hr_whisper_send takes a
      name, hr_social_target), and its line opens the conversation with the player it found. { ok, tab } or the server's refusal
      (`no_player`: nobody by that name). */
  async sendName(name, text) {
    const n = String(name || '').trim();
    if (!n || n.length > 40) return { ok: false, error: 'no_player' };
    const r = await this._send(n, bodyOf(text, []));
    const l = r.ok ? r.line : null;
    return l && l.toName ? { ok: true, tab: this.open(l.toId || NAMED + l.toName, l.toName) } : r.ok ? { ok: false, error: 'no_player' } : r;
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
    if (!ans.ok || !b || b.ok !== true) return { ok: false, error: (b && typeof b.error === 'string' && b.error) || ans.error || 'refused' };
    const line = lineOf(b.line);
    if (this._take(b.line, false)) this._changed();
    if (line && a.tellTabs) a.tellTabs({ read: { said: line.id } });
    return { ok: true, line };
  }

  /** A player was blocked: their conversation closes and its lines go. */
  hideFrom(id) {
    const c = this._find(id);
    if (!c) return;
    for (const l of c.lines) this._ids.delete(l.id);
    this._convs.delete(c.id);
    this._named.delete(id);
    this._changed();
  }

  destroy() { this._dead = true; if (this._leave) this._leave(); this._listeners.clear(); }
}
