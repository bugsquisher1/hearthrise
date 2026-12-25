// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/game-master-body.js — THE GAME MASTER WINDOW: its lock, its tabs, and which page takes a press (2027-03-13-gm-tools.sql).
//
// THE LOCK stands before all of it (game-master-lock.js, 2070-gm-lock.sql): no page is built until this session is unlocked, and what a page drew is
// taken away when it locks.
// THE PAGES are the rows of PAGES, one tab and one module each: { id, label, acts (the prefixes of its presses, no other page's), patch(root, ctx),
// act(ctx, root, action, ev, btn, go), opened(ctx) when its tab is pressed }. A page holds no rule: each of its calls opens with the server's own door
// (hr_gm_open), which refuses every account but a Game Master's and journals what it lets in. Every number and name is the server's answer.
// One component, shown as a window on a desktop and a sheet on a phone (CLAUDE.md §1).
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gmbugs.js';
import '../../data/text/late/gmevents.js';
import '../../data/text/late/gmtools.js';
import { attr, cls } from '../../render/paint.js';
import { IK } from '../../render/iron-kit.js';
import { t } from '../../render/player-text.js';
import { actBugs, patchBugs } from './game-master-bugs.js';
import { actEvents, patchEvents } from './game-master-events.js';
import { SCROLLS } from './game-master-scrolls.js';
import { ANNOUNCE } from './game-master-announce.js';
import { FIND } from './game-master-find.js';
import { PLAYERS } from './game-master-players.js';
import { RECORD } from './game-master-record.js';
import { REPORTS } from './game-master-reports.js';
import { SWITCHES } from './game-master-switches.js';
import { actLock, patchLock, quiet, unlocked } from './game-master-lock.js';

/** @type {readonly {id: string, label: string, acts: readonly string[], patch: Function, act: Function, opened?: Function}[]} */
const PAGES = Object.freeze([
  PLAYERS,
  REPORTS,
  { id: 'bugs', label: 'gmbugs.tab', acts: ['gb-'], patch: patchBugs, act: actBugs },
  SCROLLS,
  ANNOUNCE,
  { id: 'events', label: 'gmevents.tab_events', acts: ['ge-'], patch: patchEvents, act: actEvents },
  FIND,
  SWITCHES,
  RECORD,
]);
const OPEN = new WeakMap();   // an account -> the page its window shows
const pageOf = (ctx) => OPEN.get(ctx.account) || PAGES[0].id;

export function patchBody(el, ctx) {
  const host = el.querySelector('[data-gm-root]');
  if (!host) return;
  const top = patchLock(host, ctx, () => { if (el.isConnected) patchBody(el, ctx); });
  if (!top) return;
  if (!top.firstChild) {
    top.innerHTML = IK.tabs(PAGES.map((p) => IK.tab(t(p.label), { act: 'tab', cls: 'gm-tab', attrs: { 'data-tab': p.id } })).join(''), { cls: 'gm-tabs' }) + PAGES.map((p) => '<div class="gm-page gm-' + p.id + '" hidden></div>').join('');
  }
  const open = pageOf(ctx);
  for (const b of top.querySelectorAll('.gm-tab')) { const on = b.getAttribute('data-tab') === open; attr(b, 'aria-selected', String(on)); cls(b, 'is-on', on); }
  for (const p of PAGES) attr(top.querySelector('.gm-' + p.id), 'hidden', p.id === open ? null : '');
  PAGES.find((p) => p.id === open).patch(top.querySelector('.gm-' + open), ctx);
}

/** One press. `btn` is the pressed control. */
export function actBody(ctx, el, action, ev, btn) {
  if (action.startsWith('gl-')) return actLock(ctx, el.querySelector('[data-gm-root]'), action, ev, btn, () => { if (el.isConnected) patchBody(el, ctx); });
  if (!unlocked(ctx.account)) return false;
  const go = (id) => { const p = PAGES.find((x) => x.id === id); if (p) { OPEN.set(ctx.account, id); quiet(ctx.account); if (p.opened) p.opened(ctx); patchBody(el, ctx); } return el.querySelector('.gm-' + id); };
  if (action === 'tab') { if (ev.type === 'click') go(btn.getAttribute('data-tab')); return false; }
  const page = PAGES.find((p) => p.acts.some((a) => action.startsWith(a)));
  return page ? page.act(ctx, el.querySelector('.gm-' + page.id), action, ev, btn, go) : false;
}
