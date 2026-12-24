// ════════════════════════════════════════════════════════════════════════
// src/shell/notice-watch.js — WHAT THE GAME MASTER ANNOUNCED, ON EVERY PLAYER'S SCREEN (2071-gm-notices.sql).
//
// The envelope's `notices` is the authority; this shows it and counts down by the server's clock. A hero hunting hears of a new one with its next answer.
// One in town asks nothing for a long while, so System's line, which the server pushes to everyone, is the word to read again, a few seconds
// apart from everyone else's. The bar (notice-bar.js), its words and its sheet load the first time there is something to show.
// A closed one stays closed until it changes, or a shutdown comes to its next mark (an hour, a quarter, five minutes, one): then it is said again.
// An item the Game Master gave back is said until its owner closes it, on any device: the server keeps that (hr_return_seen); so are
// new Scrolls of Wrongful Death (hr_scroll_seen), which stay in the Inventory after.
// Nothing here gates or stops anything: a shutdown is the server's.
// ════════════════════════════════════════════════════════════════════════
import { noticesOf } from '../session/notice-sections.js';
import { lateImport } from '../utils/late-import.js';
import { lazySheet } from './lazy-sheet.js';

const at = new URL(import.meta.url).search;
const BAR_URL = new URL('./notice-bar.js', import.meta.url).href + at;
const sheet = lazySheet(new URL('../styles/notice-bar.css', import.meta.url).href + at, 'notice-bar');
const MARKS = Object.freeze([60, 15, 5, 1]);
/* everyone reads the line at once: their reads are spread over this long */
const SPREAD_MS = 8000;

/** What a closed notice is remembered by: the same until it changes, or its shutdown comes to a nearer mark. Pure. */
export const closedKey = (n, nowMs) => {
  const left = (n.startsMs - nowMs) / 60000;
  return [n.kind + n.id, n.state, n.changedMs, n.kind === 'shutdown' && n.state === 'on' ? (left <= 0 ? 'now' : MARKS.filter((m) => left <= m).pop() || 'far') : ''].join(':');
};
/** Is this one still to be shown at `nowMs`? The server's view leaves them out too; between two answers the page does. Pure. */
export const stillUp = (n, nowMs) => (n.kind === 'returned' || n.kind === 'scroll' ? true : n.state === 'on' ? n.kind === 'shutdown' || nowMs < n.untilMs : nowMs < n.changedMs + 600000);

/** @returns {{ destroy(): void }} */
export function mountNoticeWatch(win, account) {
  const closed = new Set(), heard = new Set(), chat = account.social && account.social.chat, born = Date.now();
  let bar = null, asking = false, gone = false, offHero = () => {}, reread = null;
  const viewed = () => (account.viewed !== null && account.viewed !== undefined ? account.character(account.viewed) : null);

  function paint() {
    const cs = viewed(), now = cs ? cs.serverNow() : null;
    const up = now === null ? [] : noticesOf(cs).filter((n) => stillUp(n, now) && !closed.has(closedKey(n, now)));
    if (bar) { bar.draw(up, now); return; }
    if (!up.length || asking) return;
    asking = true;
    Promise.all([lateImport(BAR_URL), sheet()]).then(([m]) => {
      if (gone) return;
      bar = m.createNoticeBar(win.document, (n) => { const c = viewed(); closed.add(closedKey(n, c ? c.serverNow() : Date.now())); if (c && n.kind === 'returned') Promise.resolve(c.returnSeen(n.id)).catch(() => {}); if (c && n.kind === 'scroll') Promise.resolve(c.scrollsSeen()).catch(() => {}); paint(); });
      paint();
    }, () => { asking = false; });
  }
  function follow() { offHero(); const cs = viewed(); offHero = cs ? cs.subscribe(paint) : () => {}; paint(); }

  /* a line of what was announced, new since this page began: the hero's state is read again, unless it already says it */
  function hear() {
    const cs = viewed();
    if (!cs || !chat) return;
    for (const l of chat.lines('system')) {
      if (!l.announced || heard.has(l.id)) continue;
      heard.add(l.id);
      const known = l.announced === 'shutdown' && noticesOf(cs).some((n) => n.kind === 'shutdown' && n.state === 'on');
      if (known || l.at < born - 60000 || reread) continue;
      reread = win.setTimeout(() => { reread = null; const c = viewed(); if (c && !gone) Promise.resolve(c.load()).catch(() => {}); }, Math.random() * SPREAD_MS);
    }
  }
  const offAccount = account.subscribe((why) => { if (why === 'viewed') follow(); });
  const offChat = chat ? chat.subscribe(hear) : () => {};
  const tick = win.setInterval(() => { if (bar || noticesOf(viewed()).length) paint(); }, 1000);
  follow(); hear();
  return { destroy() { gone = true; offAccount(); offChat(); offHero(); win.clearInterval(tick); if (reread) win.clearTimeout(reread); if (bar) bar.destroy(); } };
}
