// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/carry.js — MOVE TRAIT ("Carry Over" until 2026-12-28; the server's verb still is), A PAGE OF THE INVENTORY (lane/carry-over, 2026-12-05; a page since lane/carry-rank,
//   2026-12-20, docs/design/redesign/carry-and-traits-ui.md; 1144-carry-over.sql, 1379-carry-ranks.sql).
//
// A free Trait piece's row in the open slot's line (doll.js patchPieceFits) carries Carry over; its press turns the whole window to this page,
// and the head's Back (index.js renderInventory.inner) turns it back. Top to bottom, one thing each:
//     Move <its Trait> onto another piece.                                         How it works (the Book)
//     the stage    old piece, Will Be Destroyed -> new piece; each Trait as it WILL be: its rank, what it does, what it was
//     Target Item  one row a plain piece of the old one's own kind from the bag or Storage, a radio group: the pick repaints the stage and the foot;
//                  with none, the next item of that kind and the Level it asks. Other weapon or armor types wait in a fold under them
//     the foot     the one sentence in the way · Parts · Work · [Carry over · 35,452 gp]
// Once carried the page stays: the new piece with its Traits, and Equip.
// A Signature has no Trait to carry: on one, this page is its upgrade (upgrade.js), with the same list, keys and Back.
// EVERY NUMBER IS THE SERVER'S (src/session/carry-over.js: hr_carry_quotes' answer for this hero and piece), the Traits' new ranks with it;
// nothing here prices, ranks or checks a rule. The press is OFF until that answer says it may go, and the line over it says why. The first
// press asks (the piece's base is destroyed: armed-ask.js), the second sends ONE hr_carry_over at the fee the button shows.
//   carryPageHtml()                         the page's skeleton
//   patchCarry(page, st, ctx, o)            draws it from the held answer (o: the slot line's lock and its words, the need of a base)
//   sameKind(p, base)                       does item `base` do the old item's job: the same weapon type or armor class · Pure
//   carryRows(st, c, p)                     the targets as { go: [{ base, quote, state }], cant: [...] }, in the order drawn · Pure
//   nextOf(p)                               the next item of the old one's kind to wait for: { id, level }, or null · Pure
//   carryOffWhy(st, c, q, o)                why the press is off for the picked target, or '' · Pure
//   actCarry(st, action, el, repaint, send) the page's presses; false for any other action
//   keyCarry(st, ev, el, repaint)           the page's keys: the arrows move the pick, Enter takes it, Escape goes back
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/carry.js';
import '../../../data/text/late/details.js';
import { text, cls, attr, prop, markup } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold, hoursWords, whole, listWords } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { traitName, traitRule, traitGain } from '../../../render/source-names.js';
import { glyphSvg, itemIconHtml, itemName } from '../../widgets/bits.js';
import { pipsHtml, rankWord, RANKS } from '../../widgets/rank-pips.js';
import { refusalWords, purseShort } from '../../intent-words.js';
import { armAsk, askStands, dropAsk } from '../../armed-ask.js';
import { jobBlock } from '../../job-words.js';
import { stopJobWords, stopHeroJob } from '../../stop-jobs.js';
import { CARRY_RANK_FROM } from '../../../data/carry-ranks.js';
import { ITEMS } from '../../../data/items.js';
import { huntName } from '../../../session/party-sections.js';
import { goldOf } from '../../../session/item-sections.js';
import { freePiecesOf } from '../../../session/piece-sections.js';
import { openJobOf } from '../../../session/trade-sections.js';
import { askCarry, carryOf, carryOver } from '../../../session/carry-over.js';
import { pieceName, pieceLevel, pieceTier } from '../../piece-words.js';
import { bestHero } from '../../item-verdicts.js';
import { rowNeed } from '../../gear-gate.js';
import { linkHtml, targetOf } from '../../goto.js';
import { upgrades } from '../../../core/signature-upgrade.js';
import { patchUpgrade, pressUpgrade } from './upgrade.js';
import { cardHtml, factHtml, handTo, levelWords } from './carry-bits.js';

/** The page's skeleton, built once into the Inventory's place for it. */
export function carryPageHtml() {
  return '<div class="hw-co-scroll"><p class="hw-co-lead"><span role="status"></span>' + linkHtml(t('carry.book'), targetOf({ kind: 'book', tab: 'traits', find: 'carry_over' })) + '</p>'
    + '<div class="hw-co-stage"></div>'
    + '<h3 class="hw-hd-h hw-co-h" id="hw-co-onto">' + esc(t('carry.onto')) + '</h3><ul class="hw-fits hw-co-list" role="radiogroup" aria-labelledby="hw-co-onto"></ul>'
    + '<p class="hw-co-next" hidden></p><details class="hw-co-cant hw-co-more"><summary></summary><ul class="hw-fits hw-co-list" role="radiogroup"></ul></details>'
    + '<details class="hw-co-cant is-never"><summary></summary><ul class="hw-fits"></ul></details></div>'
    + '<div class="hw-co-foot"><p class="hw-why" role="status" aria-live="polite"></p><dl class="mf-facts hw-co-costs"></dl>'
    + '<button type="button" class="hh-tool is-primary" data-hs-act="carry-to"></button><button type="button" class="hh-tool hw-co-stop" data-hs-act="carry-stop-job" hidden></button></div>';
}

const freePiece = (st, id) => freePiecesOf(st.cs).find((p) => p.id === id) || null;
const askKey = (piece, base) => 'carry:' + piece + ':' + base;
const and = (list) => listWords(list, Infinity);
const names = (traits) => and(traits.map((x) => traitName(x.id) || x.id));
const named = (traits) => and(traits.map((x) => ((traitName(x.id) || x.id) + ' ' + rankWord(x.rank)).trim()));
const topOf = (traits) => traits.reduce((m, x) => Math.max(m, x.rank), 0);

/* A target the player can do something about: it may go, or is short of parts. Anything else the server refused is a piece that can't take it. */
const canTake = (q) => q.ok || q.error === 'short_parts';

const kindOf = (it) => (it ? [it.type, it.weaponType, it.discipline, it.armourClass].join('|') : '');
/** Does item `base` do the job of piece `p`'s own: the same weapon type or armor class? A wand's Trait is little use on hatchets. Pure. */
export const sameKind = (p, base) => kindOf(ITEMS[p.base]) === kindOf(ITEMS[base]);
/** The item Level piece `p` will have on target `x`, what its rarity adds included: the number its own Item Details will show. Pure. */
export const levelOn = (p, x) => pieceLevel({ ...p, base: x.base, il: x.quote.il });
/** Of which its rarity adds. Pure. */
export const plusOn = (p, x) => levelOn(p, x) - x.quote.il;

/** THE ROWS, IN THE ORDER DRAWN: those that may go, then those short of parts or gold; in each, the items of piece `p`'s own kind first, then by
    the item Level (a higher one never holds a lower rank) and the lower fee; apart, the pieces that can never take it. `c` the held answer (carryOf). Pure. */
export function carryRows(st, c, p = null) {
  const go = c.targets.filter((x) => canTake(x.quote)).map((x) => ({ base: x.base, quote: x.quote, state: !x.quote.ok ? 'parts' : purseShort(st.cs, x.quote.fee) ? 'gold' : '' }));
  go.sort((a, b) => Number(!!a.state) - Number(!!b.state) || (p ? Number(sameKind(p, b.base)) - Number(sameKind(p, a.base)) : 0) || b.quote.il - a.quote.il || a.quote.fee - b.quote.fee);
  return { go, cant: c.targets.filter((x) => !canTake(x.quote)) };
}

/** The job that holds this hero's carry (1144: the hour of Work is the hero's own, so it goes between jobs), or ''. `named`: the page speaks for another hero. Pure. */
export function jobHold(cs, named) {
  const job = openJobOf(cs);
  return !job ? '' : job.due ? t('work.doing_due', { name: job.name }) : jobBlock(cs, named ? null : cs);
}

/** WHY THE PRESS IS OFF for the picked target, in one sentence, or '' when it may go (the server judges the press): `c` the held answer
    (carryOf), `q` the target's quote, `o` the slot line's lock (`named`: jobHold's). Every input is the server's: the answer, the purse it last stated. */
export function carryOffWhy(st, c, q, o) {
  if (o.locked) return o.lockWhy;
  if (c.loading) return t('carry.asking');
  if (c.off) return refusalWords(c.why);
  if (c.pieceWhy) return refusalWords(c.pieceWhy);
  if (!q.ok) return q.error === 'short_parts' && q.short ? t('carry.short_parts', { count: q.short.need - q.short.have }) : refusalWords(q.error);
  if (c.day.max !== null && c.day.done >= c.day.max) return refusalWords('carry_day_cap');
  const job = jobHold(st.cs, o.named);
  if (job) return job;
  if (c.work.needMs !== null && c.work.leftMs !== null && c.work.leftMs < c.work.needMs) return t('carry.no_work');
  if (purseShort(st.cs, q.fee)) return t('carry.short_gold', { gold: gold(q.fee - (goldOf(st.cs) || 0)) });
  return '';
}

/* ── The stage ── */
/** One Trait as it will be: its pips and name, the rank it was and will be, what it does there, then what it was, or what the next rank asks. `plus`: the Levels
    the item's rarity adds, so that ask counts as the item Level beside it; null leaves the ask out (nothing is picked). Pure. */
export function traitHtml(now, was, plus = 0) {
  const up = now.rank > was, gain = up ? traitGain(now.id, was) : null, next = now.rank + 1;
  const under = up ? (gain ? '<p class="hw-co-up">' + esc(t('carry.up', { was: gain })) + '</p>' : '')
    : plus !== null && next <= RANKS ? '<p class="hw-co-up is-hint">' + esc(t('carry.next', { rank: rankWord(next), level: whole(CARRY_RANK_FROM[next - 1] + plus) })) + '</p>' : '';
  return '<div class="hw-co-trait"><p class="hw-co-trait-head">'
    + pipsHtml(now.rank, { from: was, label: up ? t('carry.rank_up_aria', { rank: whole(now.rank), from: whole(was) }) : t('carry.rank_aria', { rank: whole(now.rank) }) })
    + '<span>' + esc(traitName(now.id) || now.id) + '</span><span class="hw-co-ranks" aria-hidden="true">'
    + (up ? '<s>' + rankWord(was) + '</s><i>→</i><b>' + rankWord(now.rank) + '</b>' : '<b class="is-same">' + rankWord(now.rank) + '</b>') + '</span></p>'
    + '<p class="hw-co-rule">' + esc(traitRule(now.id, now.rank) || '') + '</p>' + under + '</div>';
}
const rankWas = (was, id) => { const x = was.find((y) => y.id === id); return x ? x.rank : 0; };
const traitsHtml = (now, was, plus) => now.map((x) => traitHtml(x, rankWas(was, x.id) || x.rank, plus)).join('');

function stageHtml(ctx, st, p, row, done, empty) {
  if (done) return cardHtml('is-new', itemIconHtml(ctx.glyphs, p), pieceName(p), levelWords(pieceLevel(p)), '') + traitsHtml(p.traits, done.was, pieceLevel(p) - pieceTier(p));
  const old = cardHtml('is-old', itemIconHtml(ctx.glyphs, p), pieceName(p), levelWords(pieceLevel(p)), empty ? '' : t('carry.old')) + '<span class="hw-co-arrow" aria-hidden="true"></span>';
  if (!row) return old + cardHtml('is-none', glyphSvg(ctx.glyphs, 'uiChest'), '', '', '') + (empty ? '<p class="hw-co-rule hw-co-help">' + esc(t('carry.none_help')) + '</p>' : traitsHtml(p.traits, p.traits, null));
  const q = row.quote, gain = levelOn(p, row) - pieceLevel(p), all = st.account && typeof st.account.characters === 'function' ? st.account.characters() : [st.cs];
  const best = bestHero({ ...p, base: row.base, il: q.il, traits: q.traits.length ? q.traits : p.traits }, all, st.cs);
  return old + cardHtml('is-new', itemIconHtml(ctx.glyphs, Object.assign({}, p, { base: row.base })), itemName(row.base), levelWords(levelOn(p, row)) + (gain > 0 ? ' (+' + whole(gain) + ')' : ''), best ? t('details.for_hero', { hero: best.name }) : t(q.bag > 0 ? 'carry.from_bag' : 'carry.from_storage'), rowNeed(st.cs, row.base))
    + traitsHtml(q.traits.length ? q.traits : p.traits, p.traits, plusOn(p, row));
}

/* ── The list and the foot ── */
function rowHtml(ctx, p, x, on, first) {
  const now = x.quote.traits, short = x.state === 'parts' ? t('carry.row_parts') : x.state === 'gold' ? t('carry.row_gold') : '';
  const level = levelWords(levelOn(p, x)), up = now.some((y) => y.rank > rankWas(p.traits, y.id)), from = Math.max(0, ...p.traits.map((y) => y.rank));
  return '<li class="hw-fit" role="radio" aria-checked="' + on + '" tabindex="' + (on || first ? 0 : -1) + '" data-hs-act="carry-pick" data-base="' + esc(x.base) + '" aria-label="'
    + esc([itemName(x.base), level, named(now), short].filter(Boolean).join(', ')) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, x.base) + '</span>'
    + '<span class="hw-fit-name"><b>' + esc(itemName(x.base)) + '</b><small class="hw-fit-delta">' + esc(level) + '</small><small class="hw-fit-need">' + esc(short) + '</small></span>'
    + (now.length ? '<span class="hw-co-rank' + (up ? ' is-up' : '') + '">' + pipsHtml(topOf(now), { from }) + '<b>' + now.map((y) => rankWord(y.rank)).join(', ') + '</b></span>' : '') + '</li>';
}
const cantHtml = (ctx, p, x) => '<li class="hw-fit"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, x.base) + '</span><span class="hw-fit-name"><b>' + esc(itemName(x.base)) + '</b><small class="hw-fit-delta">'
  + esc(x.quote.error === 'lower_tier' ? t('carry.cant_lower', { name: pieceName(p) }) : refusalWords(x.quote.error)) + '</small></span></li>';
export const costsHtml = (c, q, poor) => (poor ? factHtml(t('carry.price'), gold(q.fee), '', true) : '') + q.parts.map((x) => factHtml(t('carry.parts'), t('carry.parts_of', { need: whole(x.need), ground: huntName(x.ground) }), t('carry.parts_have', { have: whole(x.have) }), x.have < x.need)).join('')
  + (c.work.needMs !== null && c.work.leftMs !== null ? factHtml(t('carry.work'), hoursWords(c.work.needMs), t('carry.work_left', { left: hoursWords(c.work.leftMs) }), c.work.leftMs < c.work.needMs) : '');

/** The item to wait for when none of its kind is held: the main line's next one up, by the Level it asks, or null at the top. Pure. */
export function nextOf(p) {
  const was = ITEMS[p.base], tier = pieceTier(p) || 0;
  if (!was) return null;
  const up = Object.entries(ITEMS).filter(([id, it]) => Number.isInteger(it.step) && it.slot === was.slot && it.iL > tier && it.reqLv > (was.reqLv || 0) && !it.cutOf && !it.statsAs && !it.bane && sameKind(p, id));
  const [id, it] = up.reduce((a, b) => (!a || b[1].reqLv < a[1].reqLv ? b : a), null) || [];
  return it ? { id, level: it.reqLv } : null;
}

/** The target picked before the player picks: the first of the piece's own kind, or none, so another weapon type is always the player's own pick. Pure. */
export const firstPick = (p, go) => go.find((x) => sameKind(p, x.base)) || null;

/** What the press says: the gold is short, or its price; the question, then Equip once carried. Pure. */
export const pressWords = ({ done, asking, row }) => (done ? t('controls.equip') : asking ? t('controls.sure') : row && row.state === 'gold' ? t('carry.row_gold')
  : row && row.quote.fee !== null ? t('carry.pay', { gold: gold(row.quote.fee) }) : t('bag.carry'));

/** Draw the page for the piece it is open on (st.sc.carry), asking the server when an answer is owed. */
export function patchCarry(page, st, ctx, o) {
  const stop = page.querySelector('.hw-co-stop');
  prop(stop, 'hidden', true);
  if (upgrades(freePiece(st, st.sc.carry))) { patchUpgrade(page, st, ctx, o, freePiece(st, st.sc.carry)); return; }
  const sc = st.sc, p = freePiece(st, sc.carry), done = sc.carryDone && sc.carryDone.id === sc.carry ? sc.carryDone : null;
  if (!done) askCarry(st.account, st.cs, p.id, false, () => { if (typeof ctx.refresh === 'function') ctx.refresh('inventory'); });
  const c = carryOf(st.cs, p.id), { go, cant } = done ? { go: [], cant: [] } : carryRows(st, c, p);
  const row = go.find((x) => x.base === sc.carryTo) || firstPick(p, go);
  sc.carryTo = row ? row.base : null;
  const waits = !done && (c.loading || !!c.off), empty = !done && !waits && !go.length;
  text(page.querySelector('.hw-co-lead > span'), done ? t('carry.lead_done', { base: pieceName(p), traits: named(p.traits) }) : empty ? t('carry.lead_none', { traits: names(p.traits) }) : t('carry.lead', { count: p.traits.length }));
  prop(page.querySelector('.hw-co-lead > .hs-goto'), 'hidden', !!done);
  const stage = page.querySelector('.hw-co-stage');
  if (!!done !== stage.classList.contains('is-done')) page.querySelector('.hw-co-scroll').scrollTop = 0;   // what was made is told at the top
  cls(stage, 'is-done', !!done);
  markup(stage, stageHtml(ctx, st, p, row, done, empty));
  /* one piece to carry onto: the stage alone shows it */
  const list = page.querySelector('.hw-co-list'), own = go.filter((x) => sameKind(p, x.base)), others = go.filter((x) => !own.includes(x));
  const alone = !own.length || (own.length < 2 && row === own[0]), next = !own.length && !done && !waits ? nextOf(p) : null, more = page.querySelector('.hw-co-more');
  prop(list, 'hidden', alone);
  prop(page.querySelector('.hw-co-h'), 'hidden', alone);
  const held = !!page.ownerDocument.activeElement && !!page.ownerDocument.activeElement.closest('.hw-co-list');
  markup(list, alone ? '' : own.map((x, i) => rowHtml(ctx, p, x, x === row, !own.includes(row) && i === 0)).join(''));
  prop(page.querySelector('.hw-co-next'), 'hidden', !next);
  markup(page.querySelector('.hw-co-next'), next ? '<span>' + esc(t('carry.next_item')) + '</span><b>' + esc(t('carry.next_item_v', { item: itemName(next.id), level: next.level })) + '</b>' : '');
  /* another type is always the player's own choice, so it waits in a fold: open only once something in it is picked */
  const type = t((ITEMS[p.base] || {}).slot === 'weapon' ? 'carry.other_weapons' : 'carry.other_types', { n: others.length });
  prop(more, 'hidden', !others.length);
  if (sc.carryHand === 'top') prop(more, 'open', false);
  else if (others.includes(row)) prop(more, 'open', true);
  text(more.querySelector('summary'), type);
  attr(more.querySelector('ul'), 'aria-label', type);
  markup(more.querySelector('ul'), others.map((x, i) => rowHtml(ctx, p, x, x === row, !others.includes(row) && i === 0)).join(''));
  if (held && !sc.carryHand) sc.carryHand = 'back';
  const no = page.querySelector('.hw-co-cant.is-never');
  prop(no, 'hidden', !cant.length);
  text(no.querySelector('summary'), cant.length ? t('carry.cant', { count: cant.length }) : '');
  markup(no.querySelector('ul'), cant.map((x) => cantHtml(ctx, p, x)).join(''));
  /* the foot: the one sentence in the way (or the ask, or the server's answer), the price, the press */
  const need = done && o.needOf ? o.needOf(p.base) : null;
  const off = done ? (o.locked ? o.lockWhy : need && need.short ? need.text : '') : row ? carryOffWhy(st, c, row.quote, o) : waits ? (c.off ? refusalWords(c.why) : t('carry.asking')) : go.length ? t('carry.pick') : '';
  const asking = !done && !!row && !off && askStands(sc, askKey(p.id, row.base));
  const said = (sc.msgAt === 'carry' || (done && sc.msgAt === 'slot' && sc.msg !== done.said)) && sc.msg ? sc.msg : '';
  const why = page.querySelector('.hw-co-foot > .hw-why'), short = !said && !!row && row.state === 'parts' && off === t('carry.short_parts', { count: row.quote.short ? row.quote.short.need - row.quote.short.have : 0 });
  cls(why, 'is-ask', asking);
  markup(why, esc(said || off) + (short ? ' ' + linkHtml(t('carry.short_go', { ground: huntName(row.quote.short.ground) }), targetOf({ kind: 'hunt', hunt: row.quote.short.ground })) : ''));
  const poor = !!row && row.state === 'gold';   // the press says the gold is short, so the price stands with the other costs
  prop(page.querySelector('.hw-co-foot'), 'hidden', empty);
  markup(page.querySelector('.hw-co-costs'), row ? costsHtml(c, row.quote, poor) : '');
  /* held by the hero's job alone: the press that ends it stands beside Carry Over, as beside Start (../../stop-jobs.js) */
  const byJob = !!off && !!row && !o.locked && off === jobHold(st.cs, false);
  prop(stop, 'hidden', !byJob);
  text(stop, byJob ? stopJobWords(st.cs, [], false) : '');
  prop(stop, 'disabled', !!sc.pending);
  cls(page.querySelector('.hw-co-foot'), 'is-held', byJob);
  const b = page.querySelector('.hw-co-foot > button');
  attr(b, 'data-hs-act', done ? 'wear-piece' : 'carry-to');
  attr(b, 'data-piece', done ? p.id : null);
  text(b, pressWords({ done: !!done, asking, row }));
  prop(b, 'hidden', !!(need && need.short));   // a Level away: the line says it, and there is nothing to press
  prop(b, 'disabled', sc.pending || !!off || (!done && !row));
  attr(b, 'data-off-why', off || null);
  handTo(page, sc, { waits: c.loading || sc.pending });
}

/* The page shut: the slot line it was opened from takes over, its Carry over press with the hand; opened from Item Details, the bag and that window do. */
function shut(sc) {
  dropAsk(sc);
  if (sc.carryItem) sc.slot = null;
  Object.assign(sc, { carry: null, carryTo: null, carryDone: null, carryHand: null, carryItem: false });
}

/* the page opens or shuts: the shell's refresh paints the body AND the head (its Back and name follow at once, not on the next tick) */
const repage = (st, repaint) => (st.refresh ? st.refresh('inventory') : repaint());

/** The page's presses. `send` is the Inventory's one door for an intent (actions.js send). */
export function actCarry(st, action, el, repaint, send) {
  const sc = st.sc;
  if (action === 'carry-piece') {
    const id = el.getAttribute('data-piece');
    if (sc.pending || !freePiece(st, id)) return true;
    dropAsk(sc);
    Object.assign(sc, { carry: id, carryTo: null, carryDone: null, carryHand: 'top', msg: '', msgAt: null });
    if (!upgrades(freePiece(st, id))) askCarry(st.account, st.cs, id, true, repaint);
    repage(st, repaint);
    return true;
  }
  if (action === 'carry-back') { shut(sc); repage(st, repaint); return true; }
  const p = sc.carry ? freePiece(st, sc.carry) : null;
  if (action === 'carry-pick') {
    if (!p || sc.pending) return true;
    dropAsk(sc);
    sc.carryTo = el.getAttribute('data-base');
    if (sc.msgAt === 'carry') sc.msg = '';
    repaint();
    return true;
  }
  if (action === 'carry-stop-job') {
    if (p && !sc.pending) stopHeroJob(st.account, st.cs, (fn, busy, done) => send(fn, busy, done, 'carry'));
    return true;
  }
  if (action !== 'carry-to') return false;
  if (upgrades(p)) return pressUpgrade(st, p, el, repaint);
  const target = p ? carryOf(st.cs, p.id).targets.find((x) => x.base === sc.carryTo) : null;
  if (sc.pending || !p || !target || !target.quote.ok || el.disabled) return true;
  /* the old base is destroyed: the first press says so and asks, the second carries */
  if (!askStands(sc, askKey(p.id, target.base))) {
    armAsk(sc, askKey(p.id, target.base), t('carry.ask', { name: pieceName(p) }), 'carry');
    repaint();
    return true;
  }
  dropAsk(sc);
  const was = p.traits, said = t('bag.carried', { name: itemName(target.base) });
  /* carried: the page shows the new piece from the answer's envelope, its gained pips, and Equip; the slot line says so too, for Back */
  send(() => carryOver(st.account, st.cs, p.id, target), t('bag.carrying'), () => { Object.assign(sc, { carryDone: { id: p.id, was, said }, carryHand: 'press', msgAt: 'slot' }); return said; }, 'carry');
  return true;
}

/* what a key does to the pick: an arrow moves it, Home and End go to its ends, Enter and Space take it and go to the press */
const STEP = Object.freeze({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, Home: -Infinity, End: Infinity, Enter: 0, ' ': 0 });
/** The page's keys (the list is one Tab stop: a radio group). True when the key was the page's. */
export function keyCarry(st, ev, el, repaint) {
  const sc = st.sc;
  if (ev.key === 'Escape') { shut(sc); ev.preventDefault(); repage(st, repaint); return true; }
  const li = el.closest('.hw-co-list [data-base]');
  if (!li || !Object.hasOwn(STEP, ev.key)) return false;
  const all = Array.from(li.parentElement.children), step = STEP[ev.key];
  ev.preventDefault();
  if (sc.pending) return true;
  const next = all[Math.max(0, Math.min(all.length - 1, all.indexOf(li) + step))];
  if (next.getAttribute('data-base') !== sc.carryTo) dropAsk(sc);
  sc.carryTo = next.getAttribute('data-base');
  sc.carryHand = step ? 'row' : 'press';
  repaint();
  return true;
}
