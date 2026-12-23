// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/iron-faction.js — THE NEW CHARACTER SCREEN'S FACTION TAB (?ui=iron): both sides at once, each with its standing,
// what that standing gives and what joining or changing to it asks. Every time, need and gate is the server's `faction` section; the presses
// are faction.js actFaction's (Join opens the join window, a change and its cancel ask here first). Over them the road to Morrow
// (../town-iron/camp.js): the heroes stand with their side, and a change walks them across as far as its hunting time has come.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../../render/iron-kit.js';
import { claimable, factionOf, standingOn } from '../../../session/faction-sections.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import '../../../data/text/late/character.js';
import '../../../data/text/late/annex.js';
import { t } from '../../../render/player-text.js';
import { factionIconHtml } from '../../widgets/bits.js';
import { pieceName, serverNowOf, sideMotto, sideName, swapReady } from '../../faction-words.js';
import { pieceOffered } from './faction.js';
import { draw, span } from './iron-parts.js';
import { paintScene } from '../town-iron/frame.js';
import { campParty, drawCamp, partyLook } from '../town-iron/camp.js';

const DAY = 86400000;
const time = (ms) => (ms < 60000 ? '0h' : span(ms));
const days = (ms) => t('character.days', { count: Math.max(1, Math.round(ms / DAY)) });

export const factionTabHtml = () => '<div class="ic-road" aria-hidden="true"></div><div class="ic-faction"></div>';

/* the road: at its side's camp, or on the way to the other's by the share of the change's hunting time the server has counted */
function roadOf(ctx, box, f) {
  const w = box.clientWidth >> 1, h = box.clientHeight >> 1, party = campParty(ctx), at = f.side ? (f.side === f.sides[0] ? -1 : 1) : 0;
  const done = f.swap ? (f.swap.needMs > 0 ? Math.min(1, f.swap.ms / f.swap.needMs) : 1) : 0, stand = at * (1 - 2 * done);
  if (w && h) paintScene(ctx.doc, box, 'camp', JSON.stringify([w, h, Math.round(stand * 62), !!f.swap, partyLook(party)]), (host) => drawCamp(host, w, h, { party, row: 678 - h, line: h - 72, low: true, stand, start: at, face: f.swap ? (at < 0 ? 'e' : 'w') : null }));
}

function rewardHtml(ctx, f, p, sc) {
  const can = claimable(f, p), press = () => IK.btn(t('factions.press_claim'), { act: 'fx-claim', off: sc.pending, attrs: { 'data-piece': p.id, 'aria-label': t('factions.press_claim') + ': ' + pieceName(p.id) } });
  return '<div class="ik-row ic-reward' + (p.held || can ? '' : ' is-sub') + '"><i class="hw-ico">' + factionIconHtml(ctx.glyphs, p.id) + '</i><span>' + esc(pieceName(p.id)) + '</span>'
    + (p.held ? '<b class="is-gain">' + esc(t('character.unlocked')) + '</b>' : '<b>' + (can ? press() : esc(t('character.unlocks_at', { time: time(p.needMs) }))) + '</b>') + '</div>';
}

/* what this side asks now, and its presses */
function termsHtml(f, s, sc, now) {
  const name = sideName(s), mine = f.side === s, to = !!f.swap && f.swap.to === s;
  let h = '', press = '';
  if (!f.side) {
    if (!f.canJoin) return IK.row(t('character.requires'), t('character.krell'));
    h = IK.row(t('character.cost'), t('character.free')) + (f.cooldownMs !== null ? IK.row(t('character.commitment'), days(f.cooldownMs)) : '');
    press = IK.btn(t('character.join'), { act: 'fx-choose', primary: true, off: sc.pending, attrs: { 'aria-label': t('character.join') + ' ' + name } });
  } else if (mine) {
    h = IK.row(t('character.earned_on'), t('character.grounds', { side: name }));
    if (f.swapReadyAt !== null && f.cooldownMs !== null) {
      const ago = now - (f.swapReadyAt - f.cooldownMs);
      if (ago >= 0) h += IK.row(t('character.last_change'), ago < DAY ? t('character.today') : t('character.days_ago', { count: Math.floor(ago / DAY) }));
    }
  } else if (to) {
    const done = f.swap.ms >= f.swap.needMs;
    if (sc.fxAsk === 'cancel') {
      h = '<p class="ic-mut">' + esc(t('character.ask_cancel')) + '</p>' + IK.row(t('character.lost_progress'), time(f.swap.ms), { tone: 'loss' });
      press = IK.btn(t('character.keep'), { act: 'fx-back', off: sc.pending }) + IK.btn(t('character.do_cancel'), { act: 'fx-confirm', primary: true, off: sc.pending });
    } else {
      h = IK.row(t('character.change'), t('character.change_done', { have: time(f.swap.ms), need: time(f.swap.needMs) })) + IK.bar('xp', f.swap.needMs > 0 ? f.swap.ms / f.swap.needMs : 1, '')
        + IK.row(t('annex.hours_on'), t('character.grounds', { side: name }));
      press = IK.btn(t('character.do_cancel'), { act: 'fx-cancel', off: sc.pending }) + (done ? IK.btn(t('character.do_finish'), { act: 'fx-finish', primary: true, off: sc.pending }) : '');
    }
  } else if (!f.swap) {
    const left = f.swapReadyAt === null ? null : f.swapReadyAt - now, ready = swapReady(f, now);
    h = (f.swapNeedMs !== null ? IK.row(t('character.change'), t('character.change_needs', { time: time(f.swapNeedMs), side: name })) : '')
      + (left === null ? '' : IK.row(t('character.available'), ready ? t('character.avail_now') : left >= DAY ? t('character.in_days', { count: Math.ceil(left / DAY) }) : t('character.in_time', { time: span(Math.max(60000, left)) })));
    if (sc.fxAsk === 'swap' && ready) {
      if (f.cooldownMs !== null) h += IK.row(t('character.commitment'), days(f.cooldownMs));
      press = '<span class="ic-mut">' + esc(t('character.ask_change', { side: name })) + '</span>' + IK.btn(t('controls.cancel'), { act: 'fx-back', off: sc.pending }) + IK.btn(t('character.do_change'), { act: 'fx-confirm', primary: true, off: sc.pending });
    } else press = IK.btn(t('character.do_change'), { act: 'fx-swap', off: sc.pending || !ready });
  }
  return h + (press ? '<div class="ic-press">' + press + '</div>' : '');
}

export function patchFactionTab(root, ctx, sc) {
  const f = factionOf(ctx.character), now = serverNowOf(ctx.character);
  if (!f) return;
  /* a question goes by itself once the server's state no longer allows its press (faction.js) */
  if ((sc.fxAsk === 'swap' && !swapReady(f, now)) || (sc.fxAsk === 'cancel' && !f.swap)) sc.fxAsk = null;
  roadOf(ctx, root.querySelector('.ic-road'), f);
  draw(root.querySelector('.ic-faction'), f.sides.map((s) => '<section>' + IK.panel('<span class="hw-ico" aria-hidden="true">' + factionIconHtml(ctx.glyphs, s) + '</span><span class="ic-two"><b>' + esc(sideName(s)) + '</b><small>' + esc(sideMotto(s)) + '</small></span><b>'
    + (f.side === s ? esc(t('character.joined')) : f.swap && f.swap.to === s ? esc(t('annex.changing')) : '') + '</b>', { sel: f.side === s, cls: 'ic-side' }) + IK.row(t('character.standing'), time(standingOn(f, s))) + '<div class="ic-gap"></div>'
    + IK.sec(t('character.rewards')) + f.pieces.filter((p) => p.side === s && pieceOffered(p)).map((p) => rewardHtml(ctx, f, p, sc)).join('') + '<div class="ic-gap"></div>' + termsHtml(f, s, sc, now) + '</section>').join(''));
}
