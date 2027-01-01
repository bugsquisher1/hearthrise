// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/item-presses.js — THE ITEM DETAILS WINDOW'S PRESSES, AS MARKUP (iron-item.js draws them; item-acts.js answers them).
//
//   actsHtml(st, ctx, sub, o)   the presses, or the question that stands in their place (sc.ask)
//     st   the bag's state with `level` and `away` (the hero is out hunting)      sub   item-facts.js subjectOf
//     o    { rows, mine: the viewed hero's row, price: one's shop price or null, slim: two columns, brief: only Equip (the whole table is open),
//          menu: the presses as a right-click menu's entries (thing-menu.js), each with why it is off under it,
//          a Rare in the bag: Equip, then Sell, Improve (improve.js) and More (where it can go), each opening its own presses under the row;
//          tiny: a screen under TINY_VIEW: Equip and Sell stand on one line with More, which holds the rest }
// One press is lit: Equip on the hero it does most for, else what the stack is for, else Sell. The rest stand in columns under it. A press that is off
// keeps its words, and why it is off is a label and value row under them all: the server's own rule, never a guess.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/salvage.js';
import '../../../data/text/late/details.js';
import { IK } from '../../../render/iron-kit.js';
import { ITEMS } from '../../../data/items.js';
import { OUTFIT_ROWS } from '../../../data/outfits.js';
import { EQUIP_SLOT_META } from '../../../data/gathering.js';
import { gold, whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { piecesOf } from '../../../session/piece-sections.js';
import { imbueSectionOf, bagOf, bankOf } from '../../../session/item-sections.js';
import { forWords, isSalvage, raiseRows, raiseWhy, raises, salvageRows } from '../../salvage-words.js';
import { MOST, salvageOf } from '../../../session/salvage.js';
import { outHunting } from '../../training-words.js';
import { itemName } from '../../widgets/bits.js';
import { storeSpent } from '../../bag-model.js';
import { imbueOfItem, imbueSlotOf } from '../../imbue-words.js';
import { IMBUE } from '../../../data/imbue-rules.js';
import { EXTEND_TIERS, extendTierOf } from '../../../data/imbue-extend.js';
import { barKind, barIndexOf } from '../../bar-assign.js';
import { choicesFor, planBlock, planWords } from '../../loot-dispatch.js';
import { gotoKey } from '../../goto.js';
import { pieceName, traitRules } from '../../piece-words.js';
import { tradingShut } from '../market-door.js';
import { primaryOf, eatBlock } from './state.js';
import { giveTargets } from './menu.js';
import { cookTarget } from './bury.js';
import { bundleOutfitOf, bundleUseBlock } from './outfit-bundle.js';
import { carriesOver, rerolls } from './doll.js';
import { upgrades } from '../../../core/signature-upgrade.js';
import { friendsOf } from './piece-give.js';
import { huntHold, skillWord, wornName } from './item-facts.js';
import { improveHtml, improveRows, temperOf, temperRows } from './improve.js';
import { roleName } from '../../role-name.js';
import { itemOf, ledTo, ringsOf } from '../../item-verdicts.js';

/** The heroes of friends the server says a Rare may be given to. */
export const friendSeats = (st, p) => { const is = friendsOf(st.account); return p && p.give ? p.give.to.filter((x) => is(x.user)) : []; };
const nameIn = (sub) => (sub.piece ? pieceName(sub.piece) : itemName(sub.id));
/** The hero of several this item does most for: the Recommended one, or for ammunition the first whose weapon uses it. */
export const bestOf = (rows) => rows.find((r) => r.verdict === 'best') || (rows[0] && rows[0].slot === 'ammo' && rows.find((r) => r.verdict === 'upgrade')) || null;

/** Why the presses are off, [labels, reason]: a reason stands once with every press it holds, each named once ("Give to a Hero" over "Deposit, Give to
    a Hero", both Available in Town: review 2026-12-23 H174). Pure. */
export function whyRows(rows) {
  const by = new Map();
  for (const [label, reason] of rows) by.set(reason, new Set([...(by.get(reason) || []), ...label.split(', ')]));
  return [...by].map(([reason, labels]) => [[...labels].join(', '), reason]);
}

/** One entry of a right-click menu, why it is off on its own line under it. */
export const entryHtml = (label, act, busy = false, no = '', attrs = {}) => '<button type="button" role="menuitem" class="hw-mi" data-hs-act="' + act + '"'
  + Object.entries(attrs).map(([k, v]) => (v === null || v === undefined ? '' : ' ' + k + '="' + esc(String(v)) + '"')).join('') + (busy || no ? ' disabled' : '') + '>' + esc(label) + '</button>'
  + (no && no !== label ? '<small class="hw-mi-why" data-why="' + act + '">' + esc(no) + '</small>' : '');

export function actsHtml(st, ctx, sub, o) {
  if (sub.piece && sub.piece.forge) return chooseHtml(st, sub);
  if (st.sc.ask && !o.menu) return askHtml(st, sub, o);
  const { sc } = st, busy = sc.pending, why = new Map(), first = [], rest = [], under = [], folds = !o.menu && !!sub.piece && !sub.slot, open = folds ? foldOf(sc, sub) : 'all';
  let list = '';   // the Improve list (improve.js), under the presses
  const off = (label, reason) => { why.set(label + reason, [label, reason]); return reason; };
  /* `no`: why it is off, or '' */
  const btn = (list, label, act, no, attrs = {}, lit = false) => list.push(o.menu ? entryHtml(label, act, busy, no, attrs) : IK.btn(label, { act, primary: lit && !no, off: busy || !!no, attrs: Object.assign({ 'data-off-why': no || null }, attrs) }));
  const town = t('details.why_town');
  /* on a very short screen the hero's own row says the Level it asks, so no second line does */
  const needOff = o.tiny ? (label, reason) => reason : off;

  /* ── what the item is for ── */
  const equipPress = (r, act, lit, over = null) => {
    const h = huntHold(r, sub.id, sub.piece), label = h ? t('details.why_equip', { why: h.why }) : '';
    btn(first, over ? t('details.replace', { item: wornName(over) }) : o.menu && r.hero.slot === st.cs.slot ? t('controls.equip') : t('details.equip_on', { hero: r.hero.name }), act, h ? (h.town ? off(label, town) : off(t('controls.equip'), h.why)) : '', { 'data-hero': r.hero.slot, 'data-slot': over ? r.slot : null }, lit);
  };
  const { mine, rows } = o, best = bestOf(rows), other = best && best !== mine ? best : null;
  if (sub.slot) {
    const h = huntHold({ hero: { cs: st.cs }, slot: sub.slot }, null, null);
    btn(first, t('controls.unequip'), 'it-unequip', h ? off(t('controls.unequip'), h.why || town) : '');
    btn(first, t('details.change'), 'it-slot', '', { 'data-slot': sub.slot });
    if (o.menu && imbuesFor(st.cs, sub.slot)) btn(first, t('bag.imbue_plain'), 'it-slot', st.away ? off(t('bag.imbue_plain'), town) : '', { 'data-slot': sub.slot });
  } else if (rows.length) {
    /* any hero's Rare or piece goes on any hero in one press (4030-item-wear.sql); a piece in a bag needs both heroes in town. Ammunition is a stack: it is given */
    const hold = other && !sub.piece ? (st.away ? town : outHunting(other.hero.cs) ? t('details.why_hunting', { hero: other.hero.name }) : '') : '';
    if (other && !sub.piece && other.slot !== 'ammo' && hold) btn(first, t('details.equip_on', { hero: other.hero.name }), 'it-equip', off(t('controls.equip'), hold), { 'data-hero': other.hero.slot }, true);
    else if (other && (sub.piece || other.slot !== 'ammo')) equipPress(other, 'it-equip', true);
    else if (other) btn(first, t('details.give_to', { hero: other.hero.name }), 'm-give', hold ? off(t('details.give'), hold) : '', { 'data-to': other.hero.slot }, true);
    /* no finger free: a press for each ring worn, named, so a third never takes off the one just put on */
    const rings = mine && !mine.need ? ringsOf(itemOf(sub.piece || sub.id), mine.hero) : [], lead = mine === best || (!best && mine && mine.verdict !== 'downgrade' && mine.verdict !== 'same' && ledTo(mine));
    if (rings.length) rings.forEach((x, i) => equipPress(Object.assign({}, mine, { slot: x.slot }), 'it-equip', lead && !i, x.worn));
    /* a Rare for another hero: this one's change of build waits under More, so the window has one press to equip */
    else if (folds && other && mine && mine.verdict === 'build') { if (open === 'more') { equipPress(mine, 'primary', false); under.push(first.pop()); } }
    else if (mine && mine.verdict !== 'cannot' && mine.verdict !== 'worn' && !mine.copy) equipPress(mine, 'primary', lead);
    else if (mine && mine.need && o.menu) btn(first, t('controls.equip'), 'primary', mine.need.req === 'level' ? t('item.need_level', { level: mine.need.level }) : t('item.need_skill', { skill: skillWord(mine.need.req), level: mine.need.level }));
    else if (mine && mine.need && !best) btn(first, t('details.equip_on', { hero: mine.hero.name }), 'primary', needOff(mine.need.req === 'level' ? t('details.need_level') + ' ' + whole(mine.need.level) : t('details.need_skill', { skill: skillWord(mine.need.req) }) + ' ' + whole(mine.need.level),
      mine.need.req === 'level' ? t('details.why_level', { have: whole(mine.need.have) }) : t('details.why_skill', { skill: skillWord(mine.need.req), have: whole(mine.need.have) })));
  } else useOf(st, sub, (label, no, attrs, act = 'primary') => btn(first, label, act, no ? off(label, no) : '', attrs, true), town);

  const held = new Set(why.keys());
  if (!o.brief) {
    if (!sub.slot && !sub.piece) stackPresses(st, sub, o, { btn, rest, off, town, lead: !first.length, gave: !!other });
    else if (!sub.slot) list = rarePresses(st, sub, o, { btn, rest, off, town, lead: !first.length, open, under: folds ? under : rest, folds });
    else {
      if (!o.menu) list = improveOf(st, sub, { btn, rest, off, town }, wornOpen(sc, sub));
      if (o.menu && rerolls(sub.piece)) btn(rest, t('bag.reroll'), 'it-reroll', st.away ? off(t('bag.reroll'), town) : sub.piece.locked ? off(t('bag.reroll'), t('details.why_locked')) : '');
      if (o.menu && raises(st.cs, sub.piece)) btn(rest, t('salvage.add'), 'it-ask', off(t('salvage.add'), raiseWhy(st.cs, sub.piece)), { 'data-ask': 'raise' });
      if (sub.piece && sub.piece.locked) btn(rest, t('details.unlock'), 'm-lock', '');
    }
  }
  if (o.menu) return first.concat(rest).join('');
  /* a very short screen: Equip and Sell stay out, the rest waits behind More, so the heroes' comparison has the room (2026-12-23). A reason goes with its press */
  const fold = o.tiny && !folds && rest.length > 2, all = sc.itMore === sub.key;
  if (fold) {
    first.push('<div class="it-fold">' + rest.shift() + IK.btn(t('bag.iv_more'), { act: 'it-rest', attrs: { 'aria-expanded': String(all) } }) + '</div>');
    if (!all) { rest.length = 0; for (const [k, [label]] of why) if (!held.has(k) && !label.startsWith(t('controls.sell'))) why.delete(k); }
  }
  /* the last press takes the row's free cells; a long sale takes them instead, or, with none free, the rows go two wide: no label is cut */
  /* a hunt on a short screen: what waits for town is named in its reason, not drawn */
  if (o.short && st.away) for (let i = rest.length; i--;) if (rest[i].includes('data-off-why="' + town + '"')) rest.splice(i, 1);
  if (folds && under.length % 2) under.push(under.pop().replace('class="', 'style="grid-column:span 2" class="'));
  if (folds) return (first.length ? '<div class="it-first">' + first.join('') + '</div>' : '') + (rest.length ? '<div class="it-rest is-' + (rest.length === 3 ? 3 : 2) + '">' + rest.join('') + '</div>' : '')
    + (under.length ? '<div class="it-rest is-2 is-under' + (under.some((x) => x.includes('data-ask="friend"')) ? ' is-flow' : '') + '">' + under.join('') + '</div>' : '') + list + whysHtml(why);
  const n = rest.length, long = o.price !== null && t('details.sell_for', { gold: gold(o.price * sub.qty) }).length > 18, three = !o.slim && rows.length && n !== 4 && n !== 2;
  const cols = three && !(long && n % 3 === 0) ? 3 : 2, span = n % cols ? 1 + cols - (n % cols) : 0, wide = long && cols === 3 ? 0 : n - 1;
  /* a friend's name in a press can be longer than a third of the row: each is then as wide as its words (audit 89) */
  const named = rest.some((x) => x.includes('data-ask="friend"'));
  if (span) rest[wide] = rest[wide].replace('class="', 'style="grid-column:span ' + span + '" class="');
  return (first.length ? '<div class="it-first">' + first.join('') + '</div>' : '') + (n ? '<div class="it-rest is-' + cols + (named ? ' is-flow' : '') + '">' + rest.join('') + '</div>' : '')
    + list + whysHtml(why);
}

/* does the account hold an imbuement for equip slot `slot` (bag or Storage, where hr_imbue_apply takes it from), its saved hours, or boss pieces that add hours to the worn one? Its list is the slot's own, as Change Equipment's is */
function imbuesFor(cs, slot) {
  const sec = imbueSectionOf(cs), held = (bagOf(cs) || []).concat(bankOf(cs) || []);
  return !!sec && (held.some((x) => imbueSlotOf(imbueOfItem(x.id)) === slot || (!!sec.worn[slot] && x.qty >= IMBUE.extendPieces && EXTEND_TIERS[extendTierOf(sec.worn[slot].band)].includes(x.id)))
    || Object.keys(sec.hours).concat(Object.keys(sec.made)).some((id) => imbueSlotOf(id) === slot));
}

/* a stack that is no gear: its one use (state.js primaryOf), an imbuement's slot */
function useOf(st, sub, lit, town) {
  const { id } = sub, p = primaryOf(st, id), verb = p ? p[0] : null, imb = imbueOfItem(id);
  if (imb && imbueSectionOf(st.cs)) { const slot = imbueSlotOf(imb); lit(t('details.imbue_on', { slot: EQUIP_SLOT_META[slot].label }), st.away ? town : '', { 'data-slot': slot }, 'it-slot'); return; }
  if (verb === 'eat') lit(p[1], eatBlock(st.cs, id) ? t('details.why_full') : '');
  else if (verb === 'bar') lit(t('details.to_bar'), '');
  else if (verb === 'hearth') lit(t('details.burn'), st.away ? town : '');
  else if (verb === 'cache') lit(t('details.open_cache'), st.away ? town : '');
  else if (verb === 'use' || bundleOutfitOf(id)) lit(t('details.unlock_outfit'), bundleUseBlock(st.cs, id) ? t('details.why_owned') : '');
  else if (verb === 'cook') lit(p[1], '', { 'data-hs-goto': gotoKey(cookTarget(id)) });
}

function sellPress(st, sub, o, k, locked) {
  const label = o.price === null ? t('controls.sell') : t('details.sell_for', { gold: gold(o.price * sub.qty) });
  const no = locked ? t('details.why_locked') : o.price === null ? (sub.piece || st.shop ? k.off(t('controls.sell'), t('details.why_no_sale')) : t('bag.shop_loading'))
    : !sub.piece && storeSpent(st.shop, sub.id) ? k.off(t('controls.sell'), t('details.why_day')) : '';
  k.btn(k.rest, label, 'it-sell', no, {}, k.lead);
}
/* the Market: shut by the server's last answer (the press itself says so, no second row repeats it), or the item locked */
const market = (st, k, attrs, locked) => { const shut = tradingShut(st.cs); k.btn(k.rest, t(shut ? 'details.why_market' : 'bag.iv_market'), 'it-market', shut ? t('details.why_market') : locked ? t('details.why_locked') : '', attrs); };

function stackPresses(st, sub, o, k) {
  const { id } = sub, locked = !!(st.rules && st.rules.locked.has(id)), to = giveTargets(st), verb = (primaryOf(st, id) || [])[0];
  if (locked) k.off(t('controls.sell') + (tradingShut(st.cs) ? '' : ', ' + t('bag.iv_market')), t('details.why_locked'));
  if (st.away) k.off(t('controls.deposit') + (to.length ? ', ' + t('details.give') : ''), k.town);
  sellPress(st, sub, o, k, locked);
  market(st, k, {}, locked);
  k.btn(k.rest, t('controls.deposit'), 'deposit-one', st.away ? k.town : '');
  if (to.length) k.btn(k.rest, t('details.give'), 'it-ask', st.away ? k.town : '', { 'data-ask': 'give' });
  if (barKind(id) && verb !== 'bar' && !(ITEMS[id] || {}).slot && st.bar && barIndexOf(st.cs, id) < 0) k.btn(k.rest, t('details.to_bar'), 'm-bar', '');
  if (st.rules) k.btn(k.rest, t('details.rule', { rule: planWords(st.rules.loot[id]) }), 'it-ask', '', { 'data-ask': 'rule' });   // in a hunt too: the line after the press says when it counts (rule-words.js)
}

/** The group of a Rare's presses that stands open ('rework', 'more' or null). */
export const foldOf = (sc, sub) => ['rework', 'more'].find((g) => sc.itMore === sub.key + ':' + g) || null;
const whysHtml = (why) => (why.size ? '<div class="it-why">' + whyRows([...why.values()]).map(([a, b]) => IK.row(a, b, { sub: true })).join('') + '</div>' : '');

/** A worn item's list stands open until it is shut. */
const wornOpen = (sc, sub) => sc.itMore !== sub.key + ':shut';
/* The Improve press among the rest, and its list when it stands open. What holds every press off (locked, or the hunt) is one reason under them. */
function improveOf(st, sub, k, on) {
  const held = sub.piece && sub.piece.locked ? t('details.why_locked') : st.away ? k.town : '', rows = improveRows(st, sub, held, sub.slot && imbuesFor(st.cs, sub.slot));
  if (!rows.length) return '';
  k.rest.push(IK.btn(t('details.improve'), { act: 'it-rework', attrs: { 'aria-expanded': String(on) } }));
  if (on && held && rows.some((r) => r.act)) k.off(t('details.improve'), held);
  return on ? improveHtml(rows, st.sc.pending, held) : '';
}

/* `k.open`: 'all' in a right-click menu, else the group that stands open. A press not drawn is never named in a reason */
function rarePresses(st, sub, o, k) {
  const p = sub.piece, sec = piecesOf(st.cs), left = sec ? sec.giveLeft : 0, held = p.locked ? t('details.why_locked') : '', shut = tradingShut(st.cs);
  const works = k.open !== 'more' && !!k.open, goes = k.open !== 'rework' && !!k.open;
  const adds = !k.folds && raises(st.cs, p);   // the window's own stands beside its Traits (iron-item.js)
  const makes = [rerolls(p) && t('bag.reroll'), adds && t('salvage.add'), carriesOver(p) && t('details.carry'), upgrades(p) && t('bag.sig_upgrade')];
  /* locked (2950-rare-lock.sql): what would take or change it is off, one row says why, and Unlock Item stands with them */
  const named = works && !k.folds ? makes : [];
  if (held) k.off([t('controls.sell'), isSalvage(st.cs, [p]) && t('salvage.salvage'), goes && !shut && t('bag.iv_market'), ...named].filter(Boolean).join(', '), held);
  const waits = [goes && t('controls.deposit'), ...(held ? [] : named)].filter(Boolean).join(', ');
  if (st.away && waits) k.off(waits, k.town);
  const away = st.away ? k.town : '';
  sellPress(st, sub, o, k, p.locked);
  if (isSalvage(st.cs, [p])) k.btn(k.rest, forWords(st.cs, [p]), 'it-ask', held, { 'data-ask': 'salvage' });   // gold or parts, one or the other (Tyler 2026-12-30)
  const under = { ...k, rest: k.under }, group = (label, act, on) => k.rest.push(IK.btn(label, { act, attrs: { 'aria-expanded': String(on) } }));
  const list = k.folds ? improveOf(st, sub, k, works) : '';
  if (k.folds) group(t('bag.iv_more'), 'it-rest', goes);
  if (goes) market(st, under, { 'data-piece': p.id }, p.locked);
  if (held) k.btn(k.rest, t('details.unlock'), 'm-lock', '');
  if (!k.folds && works && (carriesOver(p) || upgrades(p))) k.btn(k.under, t(upgrades(p) ? 'bag.sig_upgrade' : 'details.carry'), 'it-carry', held || away);
  if (!k.folds && works && rerolls(p)) k.btn(k.under, t('bag.reroll'), 'it-reroll', held || away);
  if (works && adds) { const no = held || away || raiseWhy(st.cs, p); k.btn(k.under, t('salvage.add'), 'it-ask', no && !(held || away) ? k.off(t('salvage.add'), no) : no, { 'data-ask': 'raise' }); }
  if (goes) k.btn(k.under, sub.same.length > 1 ? t('details.deposit_all', { n: sub.same.length }) : t('controls.deposit'), 'it-store', away);
  if (goes) for (const x of friendSeats(st, p)) k.btn(k.under, t('details.give_to', { hero: x.name }), 'it-ask', held || (left > 0 ? '' : k.off(t('details.give_to', { hero: x.name }), t('details.why_gives'))), { 'data-ask': 'friend', 'data-to': x.user + ':' + x.slot });
  return list;
}

/* ── A RARE THAT HOLDS TWO TRAITS TO CHOOSE FROM: the choice is all it can do, and it waits through any reload ── */
function chooseHtml(st, sub) {
  const { offer, rank } = sub.piece.forge, no = st.away ? t('details.why_town') : '';
  return '<div class="it-ask is-choose" role="group" aria-label="' + esc(t('salvage.choose')) + '"><b class="it-q">' + esc(t('salvage.choose')) + '</b><div class="it-choices r-epic">'
    + traitRules({ traits: offer.map((id) => ({ id, rank })) }).map((r, i) => '<div class="it-choice"><p class="it-trait"><b>' + esc(r.head) + '</b> ' + esc(r.text) + '</p>'
      + IK.btn(t('salvage.take'), { act: 'it-take', off: st.sc.pending || !!no, attrs: { 'data-trait': offer[i], 'data-off-why': no || null, 'aria-label': t('salvage.take') + ': ' + r.head } }) + '</div>').join('') + '</div>'
    + (no ? IK.row(t('salvage.take'), no, { sub: true }) : '') + '</div>';
}

/* ── the question, where the presses were: what will happen as label and value, then Cancel and the act ── */
function askHtml(st, sub, o) {
  const { ask, pending } = st.sc, item = nameIn(sub), rows = [], best = bestOf(o.rows), prize = { tone: 'gold' };
  const row = (k, v, more) => rows.push(IK.row(k, v, more)), suits = () => { if (best) warn = '<p class="it-warn">' + esc(t('details.suits', { hero: best.hero.name })) + '</p>'; };   // the hero it is the best pick for, over the rows
  const no = IK.btn(t('controls.cancel'), { act: 'it-no', off: pending }), yes = (label, all = '') => no + IK.btn(label, { act: 'it-yes', primary: true, off: pending }) + (all ? IK.btn(all, { act: 'it-yes', off: pending, attrs: { 'data-all': n } }) : '');
  /* a cell of identical Rares: one of them, or all (a player's report, 2026-12-24: four of one Rare were four questions) */
  const n = ask.kind === 'sell' && sub.same ? Math.min(sub.same.length, piecesOf(st.cs).sellLeft) : ask.kind === 'salvage' ? Math.min(sub.same.length, MOST) : 1;
  let q = '', foot = '', warn = '';
  if (ask.kind === 'sell') {
    q = t('details.ask_sell', { item }); foot = yes(t(n > 1 ? 'details.sell_one' : 'controls.sell'), n > 1 ? t('details.sell_all', { n }) : '');
    if (sub.qty > 1 || n > 1) row(t('details.quantity'), whole(n > 1 ? n : ask.qty));
    row(t(sub.qty > 1 ? 'details.stack_value' : 'details.shop_value'), gold(ask.total), prize);
    if (n > 1) row(t('details.stack_value'), gold(ask.total * n), prize);
    suits();
  } else if (ask.kind === 'salvage') {
    q = t('salvage.ask', { item }); foot = yes(t(n > 1 ? 'salvage.salvage_one' : 'salvage.salvage'), n > 1 ? t('salvage.salvage_all', { n }) : '');
    if (n > 1) row(t('details.quantity'), whole(n));
    suits();
    for (const r of salvageRows(st.cs, sub.same.slice(-n))) row(...r);   // what all of them give
  } else if (ask.kind === 'raise') {
    q = t('salvage.add_ask', { item }); foot = yes(t('salvage.add_for', { gold: gold(sub.piece.forgeFee) }));
    for (const r of raiseRows(st.cs, sub.piece)) row(...r);
  } else if (ask.kind === 'temper') {
    const r = temperOf(st, sub); q = t(r && r.kind === 'seat' ? 'details.restore_q' : 'details.temper_q', { item }); foot = yes(t(r && r.kind === 'seat' ? 'details.restore' : 'item.temper'));
    if (r && r.fee !== null) for (const x of temperRows(st.cs, r)) row(...x);
  } else if (ask.kind === 'hands') {
    q = t('details.ask_hands', { item }); foot = yes(t('controls.equip'));
    row(t('details.hero'), ask.hero); if (ask.move) row(t('details.why_role'), roleName(ask.move.from) + ' → ' + roleName(ask.move.to)); if (ask.off) row(t('details.removes_k'), ask.off);
  } else if (ask.kind === 'friend') { q = t('details.ask_give', { item, hero: ask.name }); foot = yes(t('details.give_yes')); suits(); }
  else if (ask.kind === 'burn') { q = t('details.ask_burn', { item }); foot = yes(t('hearth.burn')); }
  else if (ask.kind === 'outfit') {
    q = t('details.ask_outfit', { item: OUTFIT_ROWS[bundleOutfitOf(sub.id)].label }); foot = yes(t('details.unlock_outfit'));
    row(t('details.hero'), ask.hero); row(t('details.used_one'), '1');
  } else if (ask.kind === 'give') {
    q = t('details.give');
    foot = giveTargets(st).map((g) => IK.btn(g.name, { act: 'm-give', off: pending || outHunting(g.cs), attrs: { 'data-to': g.cs.slot, 'data-off-why': outHunting(g.cs) ? t('details.why_hunting', { hero: g.name }) : null } })).join('') + no;
    for (const g of giveTargets(st)) if (outHunting(g.cs)) row(g.name, t('details.why_hunting', { hero: g.name }));
  } else if (ask.kind === 'rule') {
    const now = (st.rules && st.rules.loot[sub.id]) || 'keep', bids = st.shop ? st.shop.bids : null;
    q = t('bag.iv_rule');
    foot = choicesFor(sub.id).map(([v, w]) => { const no2 = planBlock(sub.id, v, bids); return IK.btn(w, { act: 'it-rule', sel: v === now, off: pending || !!no2, attrs: { 'data-rule': v, 'data-off-why': no2 || null, title: no2 || null } }); }).join('') + no;
  }
  const many = ask.kind === 'give' || ask.kind === 'rule';
  return '<div class="it-ask" role="alertdialog" aria-label="' + esc(q) + '"><b class="it-q">' + esc(q) + '</b>' + warn + rows.join('') + '<div class="' + (many ? 'it-rest is-2' : 'it-first') + '">' + foot + '</div></div>';
}
