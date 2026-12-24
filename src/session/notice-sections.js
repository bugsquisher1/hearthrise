// ════════════════════════════════════════════════════════════════════════
// src/session/notice-sections.js — WHAT THE GAME MASTER ANNOUNCED, AS THE SERVER STATES IT (the envelope's `notices`, 2071-gm-notices.sql §2).
//
// null is nothing announced. Every envelope replaces the section; its times are instants, so a countdown is the reader's own arithmetic on the server's
// clock. A row that is not well formed is left out, never guessed at. The words come in the languages they were written in: the page's own, else English.
// ════════════════════════════════════════════════════════════════════════
import { ownWords } from './live-event-sections.js';
import { scrollsOf } from './scroll-sections.js';

const STATES = Object.freeze(['on', 'over', 'canceled']);
const at = (v) => { const ms = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(ms) ? ms : null; };

/* What the Game Master gave back to this account, until its owner closes it (2073-gm-return.sql): `state` canceled once it was taken out again. */
function returnedOf(n) {
  const changedMs = at(n.changed);
  if (typeof n.item !== 'string' || !/^[a-z0-9_]{1,64}$/.test(n.item) || !Number.isSafeInteger(n.qty) || n.qty < 1 || !['on', 'canceled'].includes(n.state) || changedMs === null) return null;
  return { id: n.id, kind: n.kind, state: n.state, item: n.item, qty: n.qty, gold: Number.isSafeInteger(n.gold) && n.gold > 0 ? n.gold : 0, startsMs: changedMs, untilMs: Infinity, changedMs };
}

/** One row as the bar and the Announce page draw it, or null. Pure. */
export function noticeOf(n) {
  if (!n || typeof n !== 'object' || !Number.isSafeInteger(n.id)) return null;
  if (n.kind === 'returned') return returnedOf(n);
  if (!['notice', 'shutdown'].includes(n.kind) || !STATES.includes(n.state)) return null;
  const startsMs = at(n.starts), untilMs = at(n.until), text = ownWords(n.words, 200);
  if (startsMs === null || untilMs === null || untilMs <= startsMs || (n.kind === 'notice' && !text)) return null;
  return { id: n.id, kind: n.kind, state: n.state, text, startsMs, untilMs, changedMs: at(n.changed) || 0 };
}
/** the scrolls its owner has not been told of yet, as one line: whose they are and how many (2380-death-scrolls.sql). @returns {any[]} */
function scrollsNotice(cs) {
  const fresh = scrollsOf(cs).filter((s) => !s.seen);
  return fresh.length ? [{ id: Math.max(...fresh.map((s) => s.id)), kind: 'scroll', state: 'on', count: fresh.length, names: [...new Set(fresh.map((s) => s.name).filter(Boolean))], startsMs: 0, untilMs: Infinity, changedMs: 0 }] : [];
}
/** What is up for this hero's account, a shutdown first: [] when nothing is. */
export function noticesOf(cs) {
  const s = cs && typeof cs.read === 'function' ? cs.read('notices') : null;
  const up = Array.isArray(s) ? s.slice(0, 7).map(noticeOf).filter(Boolean) : [], last = Math.max(0, ...up.filter((n) => n.kind === 'shutdown').map((n) => n.id));
  return up.filter((n) => n.kind !== 'shutdown' || n.id === last).concat(scrollsNotice(cs));   // one that was called off says nothing beside the next one planned
}
