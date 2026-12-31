// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/carry.js — CARRY OVER ON THE ALL HEROES SCREEN: a Rare's Traits onto a plain item of ANY hero, or of Storage.
//
// The rules and every number are the server's quote for the hero that presses (session/carry-over.js): it takes the item and the parts from that
// hero's own bag, then from Storage. So each hero in town is asked, and an item stands once, under the hero whose bag holds it (Storage's under
// the hero whose quote is the best). One in another hero's bag needs nothing moved: that hero is the one who presses.
// The first press asks (the old item is destroyed), the second sends the one hr_carry_over.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/carry.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold, hoursWords, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { askCarry, carryOf, carryOver } from '../../../session/carry-over.js';
import { huntName } from '../../../session/party-sections.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { pieceName } from '../../piece-words.js';
import { refusalWords, runIntent } from '../../intent-words.js';
import { pieceGem } from '../inventory/iron-item.js';
import { carryOffWhy, carryRows, firstPick, jobHold, plusOn, sameKind, traitHtml } from '../inventory/carry.js';
import { heroesOf, heroName } from './state.js';
import { outHunting } from '../../training-words.js';
import { stopJobWords, stopHeroJob } from '../../stop-jobs.js';
import '../../../data/text/late/allheroes.js';

const STATE = Object.freeze({ '': 0, gold: 1, parts: 2 });
/** Every item Rare `p` may be carried onto: [{ cs, base, quote, state, key }], the ready ones first; `waits`: an answer is still owed. */
export function targetsOf(ctx, p) {
  const best = new Map();
  let waits = false, why = null;
  for (const cs of heroesOf(ctx).filter((c) => !outHunting(c))) {
    const c = carryOf(cs, p.id);
    if (c.loading) { waits = true; continue; }
    if (c.off || c.pieceWhy) { why = c.pieceWhy || c.why; continue; }
    for (const r of carryRows({ cs }, c, p).go) {
      /* one in a bag is that hero's; Storage's stands once */
      const key = (r.quote.bag > 0 ? cs.slot : 's') + ':' + r.base, had = best.get(key), x = { cs, c, base: r.base, quote: r.quote, state: r.state, key };
      if (!had || STATE[r.state] < STATE[had.state] || (STATE[r.state] === STATE[had.state] && !carryOffWhy({ cs }, c, r.quote, {}) && carryOffWhy({ cs: had.cs }, had.c, had.quote, {}))) best.set(key, x);
    }
  }
  return { waits, why, list: [...best.values()].sort((a, b) => STATE[a.state] - STATE[b.state] || Number(sameKind(p, b.base)) - Number(sameKind(p, a.base)) || b.quote.il - a.quote.il || a.quote.fee - b.quote.fee) };
}
/** Ask each hero's quote when one is owed. */
export function askAll(ctx, p, opened, repaint) {
  for (const cs of heroesOf(ctx).filter((c) => !outHunting(c))) askCarry(ctx.account, cs, p.id, opened, repaint);
}
const place = (x) => (x.quote.bag > 0 ? t('allheroes.carry_bag', { hero: heroName(x.cs) }) : t('allheroes.carry_storage'));
const askKey = (p, x) => 'carry:' + p.id + ':' + x.key;

export function carryAside(ctx, sc, x) {
  const p = x.piece, { list, waits, why } = targetsOf(ctx, p), on = list.find((r) => r.key === sc.carryTo) || firstPick(p, list);
  const head = '<header class="ah-co"><div><span class="ik-sock ' + pieceGem(p) + '">' + itemIconHtml(ctx.glyphs, p) + '</span><b>' + esc(pieceName(p)) + '</b><u class="is-loss">' + esc(t('carry.old')) + '</u></div><i aria-hidden="true">→</i><div>'
    + (on ? '<span class="ik-sock ' + pieceGem(p) + '">' + itemIconHtml(ctx.glyphs, Object.assign({}, p, { base: on.base })) + '</span><b>' + esc(itemName(on.base)) + '</b><u>' + esc(place(on)) + '</u>' : '<span class="ik-sock is-empty"></span>') + '</div></header>';
  const rows = IK.sec(t('carry.onto'))
    + '<ul class="ah-crs">' + list.map((r) => '<li class="ah-cr is-pick' + (r === on ? ' is-on' : '') + (r.state ? ' is-off' : '') + '" data-hs-act="ah-carry-pick" data-key="' + esc(r.key) + '" role="button" tabindex="0" aria-pressed="' + (r === on) + '"><span class="ik-sock">'
      + itemIconHtml(ctx.glyphs, r.base) + '</span><div class="ah-crw"><p class="ah-w">' + esc(itemName(r.base)) + '</p><p class="ah-d"><u>' + esc(place(r) + (r.state ? ', ' + t('carry.row_' + r.state) : '')) + '</u></p></div></li>').join('') + '</ul>';
  if (!on && list.length) return head + '<p class="ah-hint">' + esc(t('carry.pick')) + '</p>' + rows;
  if (!on) return head + '<p class="ah-hint">' + esc(waits ? t('carry.asking') : why ? refusalWords(why) : t('allheroes.carry_none')) + '</p>';
  const q = on.quote, was = (id) => (p.traits.find((y) => y.id === id) || { rank: 0 }).rank, off = carryOffWhy({ cs: on.cs }, on.c, q, { named: true }), stop = off && off === jobHold(on.cs, true) ? stopJobWords(on.cs, [], false) : '', ask = sc.ask === askKey(p, on);
  const poor = on.state === 'gold';
  const cost = (poor ? IK.row(t('carry.price'), gold(q.fee), { tone: 'loss' }) : '') + (q.parts || []).map((r) => IK.row(t('carry.parts'), t('carry.parts_of', { need: whole(r.need), ground: huntName(r.ground) }), { tone: r.have < r.need ? 'loss' : undefined })).join('')
    + (on.c.work.needMs !== null ? IK.row(t('carry.work'), hoursWords(on.c.work.needMs) + ' (' + heroName(on.cs) + ')', { sub: true }) : '');
  return head + (q.traits.length ? q.traits : p.traits).map((y) => traitHtml(y, was(y.id) || y.rank, plusOn(p, on))).join('') + rows
    + cost + '<p class="ah-hint">' + esc(ask ? t('carry.ask', { name: pieceName(p) }) : off) + '</p>'
    + '<div class="ah-col">' + (stop ? IK.btn(stop, { act: 'ah-carry-stop', off: sc.pending, attrs: { 'data-key': on.key } }) : '') + IK.btn(ask ? t('controls.sure') : poor ? t('carry.row_gold') : q.fee !== null ? t('carry.pay', { gold: gold(q.fee) }) : t('bag.carry'), { act: 'ah-carry-go', primary: true, off: sc.pending || !!off, attrs: { 'data-key': on.key, 'data-off-why': off || null } }) + '</div>';
}
/** End the job of the hero whose carry it holds. */
export function carryStop(ctx, sc, x, key, repaint) {
  const to = targetsOf(ctx, x.piece).list.find((r) => r.key === key);
  if (to && !sc.pending) stopHeroJob(ctx.account, to.cs, (send, busy, done) => runIntent(sc, repaint, send, busy, done, to.cs));
}
export function carryNow(ctx, sc, x, key, repaint) {
  const p = x.piece, to = targetsOf(ctx, p).list.find((r) => r.key === key);
  if (!to || sc.pending || !to.quote.ok) return;
  if (sc.ask !== askKey(p, to)) { sc.ask = askKey(p, to); sc.msg = ''; repaint(); return; }
  sc.ask = null; sc.undo = null;
  runIntent(sc, repaint, async () => { const r = await carryOver(ctx.account, to.cs, p.id, to); if (r.ok) sc.view = null; return r; }, t('bag.carrying'), () => t('bag.carried', { name: itemName(to.base) }), to.cs);
}
