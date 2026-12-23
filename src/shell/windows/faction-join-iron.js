// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/faction-join-iron.js — CHOOSE A SIDE UNDER THE NEW INTERFACE (?ui=iron; the owner's leftover screens, 2026-12-22): the road to
// Morrow with a camp on each side of it (./town-iron/camp.js), under each camp what it says and gives, and between them what joining costs.
//
// DRAWING ONLY. Every time, need and gate is the server's `factions` section; the presses, the question before a join and "Not Now" are
// ./faction-join.js's own acts, and a side shows as joined only from the envelope. A reward whose worn art is not drawn yet is not offered
// (./character/faction.js pieceOffered), here as on the Faction page. Styles: src/styles/iron-town.css.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/annex.js';
import '../../data/text/late/character.js';
import '../../data/text/late/estate.js';
import { factionOf, standingOn } from '../../session/faction-sections.js';
import { IK } from '../../render/iron-kit.js';
import { markup } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { factionIconHtml } from '../widgets/bits.js';
import { faceOf, pieceName, said, serverNowOf, sideMotto, sideName } from '../faction-words.js';
import { pieceOffered } from './character/faction.js';
import { span } from './character/iron-parts.js';
import { showHtml, hideTip } from './item-tip.js';
import { keepingFocus, paintScene, saidHtml } from './town-iron/frame.js';
import { campParty, drawCamp, partyLook } from './town-iron/camp.js';

const DAY = 86400000;
const time = (ms) => (ms < 60000 ? '0h' : span(ms));
const days = (ms) => t('character.days', { count: Math.max(1, Math.round(ms / DAY)) });
const rewardsOf = (f, side) => f.pieces.filter((p) => p.side === side && pieceOffered(p));
const press = (html) => '<div class="ti-side-do">' + html + '</div>';

function sideHtml(ctx, f, sc, s) {
  const face = faceOf(s), mine = f.side === s;
  return '<section class="ti-side is-' + esc(s) + (f.side && !mine ? ' is-lost' : '') + '"><h3><b>' + esc(sideName(s)) + '</b><em>' + esc(sideMotto(s)) + '</em></h3>'
    + '<blockquote>\u201c' + esc(said(s, 'join')) + '\u201d<cite>' + esc(face ? face.name : '') + '</cite></blockquote>'
    + IK.sec(t('character.rewards')) + rewardsOf(f, s).map((p) => '<div class="ti-reward"><span class="ik-sock v0">' + factionIconHtml(ctx.glyphs, p.id) + '</span><b>' + esc(pieceName(p.id)) + '</b><span>'
      + esc(t('character.unlocks_at', { time: time(p.needMs) })) + '</span></div>').join('')
    + press(f.side ? '<span class="' + (mine ? 'is-gain' : '') + '">' + esc(t(mine ? 'character.joined' : 'annex.not_joined')) + '</span>'
      : f.canJoin ? IK.btn(t('factions.join_press', { side: sideName(s) }), { act: 'fx-join', off: !!sc.ask || sc.pending, attrs: { 'data-side': s } }) : '') + '</section>';
}

/* between the camps: what joining costs, the question before it, then what was joined */
function middleHtml(f, sc, now) {
  const head = (words) => '<h3>' + esc(words) + '</h3>', known = f.swapNeedMs !== null && f.cooldownMs !== null;
  if (f.side) {
    const next = rewardsOf(f, f.side).find((p) => !p.held), left = f.swapReadyAt === null ? null : f.swapReadyAt - now;
    return head(t('factions.joined', { side: sideName(f.side) })) + IK.row(t('character.standing'), time(standingOn(f, f.side)))
      + (next ? IK.row(t('annex.next_reward'), pieceName(next.id)) + IK.row(t('annex.unlocks'), time(next.needMs)) : '')
      + (left === null ? '' : IK.row(t('character.change'), left > 0 ? t('character.in_days', { count: Math.ceil(left / DAY) }) : t('character.avail_now')))
      + press(IK.btn(t('controls.close'), { act: 'fx-not-now', primary: true }));
  }
  const asks = sc.ask ? '' : '<p class="ti-lead">' + esc(t('factions.join_lead')) + '</p>';
  const rows = IK.row(t('character.cost'), t('character.free')) + IK.row(t('annex.joins'), t('estate.every_hero'))
    + (known ? IK.row(t('character.commitment'), days(f.cooldownMs))
      + IK.row(t('character.change'), t('annex.of_hunting', { time: time(f.swapNeedMs) }), { cls: 'is-hint', attrs: { 'data-hs-act': 'fx-tip', 'data-tip': 'change' } }) : '')
    + (sc.ask ? '' : IK.row(t('annex.combat_bonus'), t('character.blessing_none')));
  return (sc.ask ? head(t('factions.confirm_join', { side: sideName(sc.ask) })) : asks) + rows + saidHtml(sc.msg)
    + press(sc.ask ? IK.btn(t('controls.cancel'), { act: 'fx-join-back', off: sc.pending }) + IK.btn(t('character.join'), { act: 'fx-join-confirm', primary: true, off: sc.pending })
      : IK.btn(t('coach.offer_not_now'), { act: 'fx-not-now', off: sc.pending, attrs: { 'data-tip': 'later' } }));
}

export function patchIron(root, ctx, sc, repaint) {
  if (!root.querySelector('.ti-scene')) {
    root.innerHTML = '<div class="ti-scene"><div class="ti-canvas"></div></div><div class="ti-sides"></div>';
    const win = root.ownerDocument.defaultView;
    if (win && win.ResizeObserver) new win.ResizeObserver(() => { if (root.isConnected) repaint(); }).observe(root.querySelector('.ti-scene'));
  }
  const f = factionOf(ctx.character), scene = root.querySelector('.ti-scene'), w = scene.clientWidth >> 1, h = scene.clientHeight >> 1, party = campParty(ctx);
  if (!f) return;
  /* a question goes by itself once the server no longer offers the choice */
  if (sc.ask && !(f.canJoin && f.sides.includes(sc.ask))) sc.ask = null;
  if (w && h) paintScene(ctx.doc, scene.querySelector('.ti-canvas'), 'camp', JSON.stringify([w, h, f.side, partyLook(party)]), (host) => drawCamp(host, w, h, { party, row: 716 - h, line: h - 82,
    stand: f.side ? (f.side === f.sides[0] ? -1 : 1) : 0, lost: f.side ? f.sides.find((s) => s !== f.side) : null, banners: h > 150 ? 96 : 62 }));
  const [a, b] = f.sides;
  keepingFocus(root, () => markup(root.querySelector('.ti-sides'), f.sides.length < 2 ? '' : sideHtml(ctx, f, sc, a) + '<section class="ti-between">' + middleHtml(f, sc, serverNowOf(ctx.character)) + '</section>' + sideHtml(ctx, f, sc, b)));
}

/* ── WHAT A CHANGE TAKES, AND WHERE THE CHOICE STAYS OPEN ── */
const tip = (name, sub, rows, foot) => IK.tip({ name, sub }, rows.map(([k, v]) => IK.row(k, v)).join(''), foot.map(([k, v]) => IK.row(k, v)).join(''));
function tipOf(f, what) {
  if (what === 'later') return tip(t('coach.offer_not_now'), t('annex.no_side'), [[t('annex.join_later'), t('annex.join_later_v')]], [[t('annex.hunting_grounds'), t('annex.all_open')]]);
  return tip(t('character.change'), t('annex.after_days', { days: days(f.cooldownMs) }), [[t('character.requires'), t('annex.together', { time: time(f.swapNeedMs) })], [t('annex.hunted_on'), t('annex.other_side')]],
    [[t('annex.standing_lost'), t('character.blessing_none')]]);
}
/** The pointer over this drawing: true when it answered. */
export function actIron(ctx, ev, el) {
  if (ev.type === 'mouseover') {
    const what = el.getAttribute('data-tip'), f = what ? factionOf(ctx.character) : null;
    if (f && !(what === 'later' && f.side)) showHtml(ctx.doc, el, 'side|' + what, () => tipOf(f, what));
    return true;
  }
  if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return true; }
  return false;
}
