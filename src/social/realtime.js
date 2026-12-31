// ════════════════════════════════════════════════════════════════════════
// src/social/realtime.js — THE SOCIAL REALTIME CONTRACT: WHICH LINES ARRIVE PUSHED.
//
// Private BROADCAST topics over the one supabase-js client (src/net/supabase-
// bootstrap.js). The server sends every stored line itself, once, to exactly
// the topics allowed to hear it (supabase/migrations/2026-12-26-chat-broadcast.sql
// hr_chat_broadcast / hr_whisper_broadcast), and realtime.messages RLS lets a
// player join only the public chat topics and its own inbox:
//   chat:global · chat:system                       one join per public channel shown
//   chat:inbox:<uid>                                ONE join per account: the whispers
//                                                   TO it (event 'whisper'), the lines of
//                                                   its party and of its clan (event 'line'),
//                                                   a friend's ask, answer or removal (event
//                                                   'social': no state, 1091-social-nudge.sql), a clan's
//                                                   invite or removal of it (event 'clan': the server's
//                                                   words, 1127-clan-nudge.sql, clanWordOf), a Market
//                                                   sale of its goods with the gold it brought (event
//                                                   'market', 1803-market-sale-push.sql, saleOf)
// A message is { t, line } with `line` the server's row (hr_chat_row /
// hr_whisper_row), handed on as the server wrote it. GLOBAL COMES IN SMALL
// BATCHES (31-1, supabase/migrations/1041-social-clans.sql hr_chat_global_flush):
// event 'lines', { t, lines: [row, ...] }, each row handed on in order. Nothing is a postgres_changes
// subscription any more: the WAL poller those cost (38.6 % of database time,
// 2026-10-23) has nothing to decode (tests/realtime-cost.mjs).
// createSocialRealtime(client, token, rejoin) answers { chat(uid, channels, onRow, onJoin),
// whispers(uid, onRow, onJoin), social(uid, onNudge, onJoin), clan(uid, onWord), sales(uid, onSale, onJoin), bindings() }, each subscription
// returning leave().
// onJoin() runs after EVERY (re)join of a topic the subscription listens on, so
// its store re-reads the history it may have missed while the socket was down:
// a blip loses nothing. A TOPIC THE SERVER CLOSES IS JOINED AGAIN: supabase-js
// rejoins one that errored or lost its socket, but forgets one the server closed
// (its token ran out behind a hidden tab), and chat stood still until a reload while
// the hunt went on (2026-12-23). ONE CLIENT HOLDS AT MOST THREE CHAT JOINS, under
// CHAT_LIMITS.realtimeBindingsMax: Global and System (a channel named twice joins
// once), and the inbox, shared by the party, the clan and the whispers, which counts
// once and is refused past the ceiling. There is no Local channel (GR-69).
// ════════════════════════════════════════════════════════════════════════

import { CHAT_LIMITS } from '../data/chat-channels.js';
import { pushRefused } from '../net/push-line.js';

const PUBLIC = /^(global|system)$/;
/* a party's or a clan's lines: each member's copy arrives in its own inbox */
const INBOX = /^(party|clan):[0-9a-f-]{36}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const lineOf = (m) => (m && m.payload && m.payload.line) || null;
/** A clan's word as the server wrote it (1127-clan-nudge.sql): { kind, clan, tag, clanId, by }, or null: an invite, a removal, a
    request to join this account's clan, or its own request accepted (1572-clan-basics.sql). Words only: an Accept
    is the ordinary join verb, which the server decides afresh. Pure. */
const CLAN_WORDS = Object.freeze(['invite', 'removed', 'request', 'accepted']);
export function clanWordOf(m) {
  const p = m && m.payload;
  const s = (v, n) => (typeof v === 'string' && v && v.length <= n ? v : null);
  if (!p || p.t !== 'clan' || !CLAN_WORDS.includes(p.kind) || !s(p.clan, 24)) return null;
  return { kind: p.kind, clan: p.clan, tag: s(p.tag, 8), clanId: typeof p.clan_id === 'string' && UUID.test(p.clan_id) ? p.clan_id : null, by: s(p.by, 24) };
}
/** A Market sale of this account's goods, or its Wanted met, or goods or gold back from an expiry, as the server wrote it
    (1803-market-sale-push.sql, 1804-market-word-push.sql): { row: as History says it
    (market-news.js historyRowOf), purse: the account's gold after it and its version, { gold, v }, or null when unsaid }, or null. Pure. */
export function saleOf(m) {
  const p = m && m.payload, whole = (v) => Number.isSafeInteger(v) && v >= 0;
  if (!p || p.t !== 'market' || !p.row || typeof p.row !== 'object') return null;
  return { row: p.row, purse: whole(p.gold) && whole(p.gold_v) ? { gold: p.gold, v: p.gold_v } : null };
}
const linesOf = (m) => (m && m.payload && Array.isArray(m.payload.lines) ? m.payload.lines : []);
/* A join that stood this long before the server closed it starts the wait over; one closed sooner waits longer each time. */
const STEADY_MS = 60000;

/**
 * @param {object} client          the supabase-js client
 * @param {() => string|null} token the access token in hand, or null once it ran out: nothing joins without one
 * @param {object} rejoin           how a topic the server closed is joined again
 * @param {(attempt: number) => number} rejoin.delay  the wait before the nth try in a row (src/session/frame-channel.js reconnectDelay)
 * @param {() => Promise<string|null>} rejoin.fresh   a token that still lasts, renewed first when it does not; null: none now, tried again later
 * @param {(fn: () => void, ms: number) => any} [rejoin.setTimer]
 * @param {(t: any) => void} [rejoin.clearTimer]
 * @param {() => number} [rejoin.now]
 */
export function createSocialRealtime(client, token, { delay, fresh, setTimer = setTimeout, clearTimer = clearTimeout, now = Date.now }) {
  const live = new Set();   // the leave() of every topic this client holds, joined or waiting to be again
  const down = new Set(), watchers = new Set();   // the topics that dropped and are not back yet; who hears the first go and the last return
  function mark(topic, off) {
    const was = down.size > 0;
    if (off) down.add(topic); else down.delete(topic);
    if (was !== down.size > 0) for (const fn of Array.from(watchers)) fn(!was);
  }
  let inbox = null;         // { uid, leave, line: Set, whisper: Set, social: Set, clan: Set, sale: Set, join: Set }
  /* Hold one topic: joined now, and again after the server closes it. Answers its leave(). */
  function join(topic, events, onJoin) {
    let ch = null, timer = null, tries = 0, upAt = Infinity;
    function open(t) {
      client.realtime.setAuth(t);
      const mine = ch = client.channel(topic, { config: { private: true } });
      for (const [event, fn] of Object.entries(events)) mine.on('broadcast', { event }, fn);
      mine.subscribe((status, why) => {
        if (ch !== mine) return;   // our own leave reports CLOSED too
        mark(leave, status !== 'SUBSCRIBED');
        if (status === 'SUBSCRIBED') { upAt = now(); onJoin(); } else if (status === 'CLOSED') again();
        else if (status === 'CHANNEL_ERROR' && client.realtime.isConnected()) {   // refused, not cut off: the library's next try carries a token that lasts
          pushRefused(topic, why);
          fresh().then((x) => { if (x && ch === mine) client.realtime.setAuth(x); }, () => {});
        }
      });
    }
    /* CLOSED only: after CHANNEL_ERROR and TIMED_OUT the library rejoins by itself, and a second join would be one too many. */
    function again() {
      if (now() - upAt >= STEADY_MS) tries = 0;
      ch = null; upAt = Infinity;
      timer = setTimer(async () => {
        const t = await fresh().catch(() => null);
        if (!live.has(leave)) return;
        if (t) open(t); else again();
      }, delay(++tries));
    }
    function leave() {
      live.delete(leave); mark(leave, false);
      clearTimer(timer);
      const was = ch;
      ch = null;
      if (was) { try { client.removeChannel(was); } catch (e) { /* already gone */ } }
    }
    live.add(leave);
    const held = token();
    if (held) open(held); else { mark(leave, true); again(); }
    return leave;
  }
  function inboxFor(uid) {
    if (inbox && inbox.uid === uid) return inbox;
    if (inbox) { inbox.leave(); inbox = null; }
    if (live.size >= CHAT_LIMITS.realtimeBindingsMax) return null;
    const box = { uid, leave: null, line: new Set(), whisper: new Set(), social: new Set(), clan: new Set(), sale: new Set(), join: new Set() };
    const fan = (set) => (m) => { const row = lineOf(m); for (const fn of Array.from(set)) fn(row); };
    box.leave = join('chat:inbox:' + uid.toLowerCase(), { line: fan(box.line), whisper: fan(box.whisper),
      clan: (m) => { const w = clanWordOf(m); if (w) for (const fn of Array.from(box.clan)) fn(w); },
      market: (m) => { const s = saleOf(m); if (s) for (const fn of Array.from(box.sale)) fn(s); }, social: () => { for (const fn of Array.from(box.social)) fn(); } },
      () => { for (const fn of Array.from(box.join)) fn(); });
    inbox = box;
    return box;
  }
  /* One listener on the account's inbox; the inbox is left when its last listener goes. */
  function onInbox(uid, kind, onRow, onJoin) {
    const box = inboxFor(uid);
    if (!box) return () => {};
    box[kind].add(onRow);
    if (onJoin) box.join.add(onJoin);
    return () => {
      box[kind].delete(onRow);
      if (onJoin) box.join.delete(onJoin);
      if (inbox === box && [box.line, box.whisper, box.social, box.clan, box.sale].every((s) => !s.size)) { box.leave(); inbox = null; }
    };
  }
  return {
    /** Lines on these channels (each a server channel string), as they are written: a public channel on its own
        topic (Global as the server's batches), the party and clan channels through the account's inbox (the server
        sends each member its copy). */
    chat(uid, channels, onRow, onJoin) {
      const joined = () => { if (onJoin) onJoin(); };
      const leaves = [];
      let viaInbox = false;
      const named = new Set();
      for (const c of (channels || []).filter((x) => typeof x === 'string' && (PUBLIC.test(x) || INBOX.test(x)))) {
        if (named.has(c)) continue;   // a channel named twice joins once: Global and System are the only public joins
        named.add(c);
        if (INBOX.test(c)) {
          if (viaInbox) continue;   // one inbox listener carries the party's and the clan's lines
          viaInbox = true;
          if (typeof uid === 'string' && UUID.test(uid)) leaves.push(onInbox(uid, 'line', onRow, joined));
          continue;
        }
        leaves.push(join('chat:' + c, { line: (m) => onRow(lineOf(m)), lines: (m) => { for (const row of linesOf(m)) onRow(row); } }, joined));
      }
      return () => { for (const off of leaves.splice(0)) off(); };
    },
    /** Whispers TO this account, as they are written (the sender's own come back from hr_whisper_send). */
    whispers(uid, onRow, onJoin) {
      if (typeof uid !== 'string' || !UUID.test(uid)) return () => {};
      return onInbox(uid, 'whisper', onRow, onJoin);
    },
    /** A friend's ask, answer or removal touched this account: onNudge() carries nothing (the account re-reads hr_social_state);
        onJoin() after every (re)join, for a nudge the socket missed. Rides the inbox: no join of its own. */
    social(uid, onNudge, onJoin) {
      if (typeof uid !== 'string' || !UUID.test(uid)) return () => {};
      return onInbox(uid, 'social', onNudge, onJoin);
    },
    /** A clan's invite of this account or removal of it (1127-clan-nudge.sql): onWord(clanWordOf). Rides the inbox: no join of its own. */
    clan(uid, onWord) {
      if (typeof uid !== 'string' || !UUID.test(uid)) return () => {};
      return onInbox(uid, 'clan', onWord, null);
    },
    /** fn(true) as a topic drops, fn(false) once every one is back. Answers its stop(). */
    watch(fn) { watchers.add(fn); return () => watchers.delete(fn); },
    /** The line's round trip now: onMs(ms) once the socket answers one empty message of its own; false when the line is down. No join, no topic. */
    ping(onMs) {
      const socket = client.realtime && client.realtime.socketAdapter && client.realtime.socketAdapter.socket;
      try { return !!socket && typeof socket.ping === 'function' && socket.ping(onMs) !== false; } catch (e) { return false; }
    },
    /** A Market sale of this account's goods, as it happens: onSale(saleOf); onJoin() after every (re)join, for one the socket missed.
        Rides the inbox: no join of its own. */
    sales(uid, onSale, onJoin) {
      if (typeof uid !== 'string' || !UUID.test(uid)) return () => {};
      return onInbox(uid, 'sale', onSale, onJoin);
    },
    /** How many topic joins this client holds now (a test probe and a cost readout). */
    bindings: () => live.size,
  };
}
