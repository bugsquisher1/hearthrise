// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-iron-acts.js — A HERO'S OWN PRESSES IN THE NEW HUNTS WINDOW (?ui=iron; the clicking pass, 2026-12-24): the party's cards
// under the map and Preparation.
//
//   seat        a card: the own hero's windows, and Remove from Party before a hunt; another player's hero and an open spot open the Party window
//   prep-cell   a supply opens where it is changed (./hunt-iron-prep.js pressCell)
//   prep-all    Needs Attention's one press for everybody: every "Add to Action Bar" standing there, a bar intent a line
// What a press sends is the Party window's and the bar's own.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/crew.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { SHELL_WINDOWS } from '../../data/shell-windows.js';
import { nameOf } from '../../session/item-sections.js';
import { huntOf } from '../../session/hunt-sections.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { afterLeave } from '../../session/party-intents.js';
import { assignToBar } from '../bar-assign.js';
import { runIntent } from '../intent-words.js';
import { openFloatMenu, closeFloatMenu } from './float-menu.js';
import { heroOf } from './hunt-detail.js';
import { pressCell } from './hunt-iron-prep.js';

/* the windows a card leads to, in the order a hunt asks for them */
const DOORS = Object.freeze(['inventory', 'hunt-prep', 'character', 'talents', 'skills-trade']);
const wordOf = (id) => (id === 'hunt-prep' ? t('windows.loadouts') : SHELL_WINDOWS.find((w) => w.id === id).label);

/** The seat Remove from Party empties for own hero `to`, or null: only the leader `lead` removes, never itself, and never out of a hunt (the Party window asks first there). Pure over the sections. */
export function seatToEmpty(lead, to) {
  const p = partyMembershipOf(lead), at = partyMembershipOf(to), h = huntOf(to);
  return p && at && p.isLeader && p.id === at.id && at.me !== p.me && (!h || h.ended) ? at.me : null;
}

function seatMenu(ctx, viewed, el, sc, repaint) {
  const slot = el.getAttribute('data-slot');
  if (slot === null) { ctx.show('hunt-party'); return; }
  const to = heroOf(ctx, ctx.character, el), name = nameOf(to) || t('away.your_hero'), seat = seatToEmpty(ctx.character, to), box = el.getBoundingClientRect();
  const row = (id, word) => '<button type="button" role="menuitem" class="hw-mi" data-hs-act="' + id + '"' + (id === 'remove' && sc.pending ? ' disabled' : '') + '>' + esc(word) + '</button>';
  openFloatMenu(ctx.doc, '<b class="hw-menu-title">' + esc(name) + '</b>' + DOORS.map((id) => row(id, wordOf(id))).join('') + (seat === null ? '' : row('remove', t('crew.remove'))), { x: box.left, y: box.bottom + 4 }, {
    label: name, onClose: () => {}, alive: () => ctx.wm.isOpen('hunts'),
    onAct: (id, ev) => {
      ev.stopPropagation();
      closeFloatMenu(ctx.doc);
      if (id === 'remove') { runIntent(sc, repaint, () => afterLeave(ctx.account, ctx.character, () => ctx.character.kickSeat(seat)), t('widgets.removing'), () => t('crew.removed', { name }), ctx.character); return; }
      if (to === viewed || !ctx.goTo) { ctx.wm.open(id); ctx.refresh(id); } else ctx.goTo(to.slot, id);
    },
  });
}

/* one bar intent a line, one after another; the first refusal is the answer */
async function barAll(jobs) {
  for (const { to, item } of jobs) {
    const r = await assignToBar(to, item);
    if (!r || !r.ok) return r || { ok: false, error: 'network' };
  }
  return { ok: true };
}

/** A press of `action` on `el`. `ctx` is the page's, the leader's (hunt-scratch.js leadCtx); `viewed` the hero on screen. */
export function pressHero(ctx, viewed, action, el, sc, repaint) {
  if (action === 'seat') seatMenu(ctx, viewed, el, sc, repaint);
  else if (action === 'prep-cell') pressCell(ctx, viewed, el);
  else {
    const jobs = [...el.closest('.hp-needs').querySelectorAll('[data-hs-act="before-bar"]')].map((b) => ({ to: heroOf(ctx, ctx.character, b), item: b.getAttribute('data-item') })).filter((x) => x.item);
    runIntent(sc, repaint, () => barAll(jobs), t('prep.putting_on_bar'), () => '', ctx.character);
  }
}
