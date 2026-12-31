// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/iron-item.js — THE ITEM DETAILS WINDOW (?ui=iron), owner-approved 2026-12-22 ("overall this looks great").
//
//   [ picture  name, what it is              lock, link ]   One press on an item says what it is, which hero it suits and why, and what
//   [          Item Level · Required Level · value      ]   can be done with it. It stands beside the Inventory (../../iron-place.js
//   [ Attributes, each against what the hero wears      ]   placePane), so picking never moves the bag.
//   [ its Trait or Signature                            ]
//   [ Equipment Comparison: one row a hero, one verdict ]   "Compare All Stats" turns the rows into the whole table in the same place.
//   [ Equip on … | Sell, List on Market, Deposit, …     ]   A question takes the presses' own place.
//   A Rare speaks for one hero (Tyler 2026-12-28, "Yes, all three screens"): the one it does most for, else the viewed one. Then what its Trait
//   does with the name beside it, the Other Heroes, and Equip over Sell, Rework and More. Rarity Bonus, Shop Value and every attribute stand under
//   "Compare All Stats".
//
//   itemHtml()                    the window's frame (hidden by its sheet until something is picked)
//   patchItem(root, st, ctx)      fills it from the server's sections: item-facts.js (what is open, its facts), item-verdicts.js (the heroes)
//   gemOf(id)                     the rarity class of a stack's socket (iron.js)
// Its presses are item-acts.js. Nothing here decides what may be done: a press that is off names the server's own rule beside it.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/details.js';
import { IK } from '../../../render/iron-kit.js';
import { ITEMS } from '../../../data/items.js';
import { AMOUNT } from '../../../data/amount.js';
import { HUNT_INDEX } from '../../../data/hunts.js';
import { dec } from '../../../data/lang.js';
import { pieceVital } from '../../../data/armour-weights.js';
import { JEWEL_PERKS } from '../../../data/jewelry.js';
import { perkRows } from '../../perk-rows.js';
import { attr, cls, markup, text } from '../../../render/paint.js';
import { whole, gold, shortTime, MINUS } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { temperStepsOf, imbuesOf, nameOf, equipmentOf } from '../../../session/item-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { barAbilities } from '../../../session/hunt-sections.js';
import { itemIconHtml, itemName, glyphSvg } from '../../widgets/bits.js';
import { pieceName, pieceLevel, rareTitle, titleOf, traitRules, standingWord } from '../../piece-words.js';
import { signatureRuleOf, signatureNeedOf, flavourOf, usePlaces, wherePlaces } from '../../item-lore.js';
import { placeLink, patchParts } from '../../goto.js';
import { pairAttrs, pairBtn } from '../../pair-view.js';
import { traitAttr, traitAttrs } from '../../trait-tip.js';
import { itemOf, ammoDamage } from '../../item-verdicts.js';
import { worksOn } from './works-on.js';
import { stackHit, hitWords as clashWords, stackBrief, stackNames } from '../../trait-stack.js';
import { hitsAfter, groundHit, changePct } from '../../hit-swap.js';
import { shownLevel, plusOf, levelStep } from '../../iron-stats.js';
import { standingOf } from '../../item-standing.js';
import { placeItem, seatItem, tellHud } from './item-place.js';
import { bothWays, statTip } from '../../stat-names.js';
import { fedFacts, perkFacts } from '../../supply-says.js';
import { subjectOf, settleNext, typeWords, skillWord, statsOf, statName, statText, effectsOf, isWorn, heroRows, roleWords, wornName } from './item-facts.js';
import { actsHtml, bestOf } from './item-presses.js';
import '../../../data/text/late/salvage.js';
import { raises, raiseWhy } from '../../salvage-words.js';
import { partKind, salvageOf } from '../../../session/salvage.js';
import { madeRows } from '../../made-better.js';
import { demandOf, pieceDemandOf, demandWords } from '../../market-demand.js';
import { partTypeOf } from './mold-door.js';
import { outHunting } from '../../training-words.js';
import { roleName } from '../../role-name.js';

/** The rarity gem's class for a socket of item `id`: its own Traits' (item-standing.js), '' for plain gear, so purple means two Traits and never a tier. */
export const gemOf = (id) => { const s = standingOf(id); return s ? ' ' + pieceGem({ rarity: s }) : ''; };
/** The kit's rarity class for a Rare, by its standing. */
export const pieceGem = (p) => (p.rarity === 'signature' ? 'r-unique' : p.rarity === 'hearthforged' ? 'r-legendary' : p.rarity === 'very_rare' ? 'r-epic' : 'r-rare');

export function itemHtml() {
  return IK.win('<div class="it-body"><div class="it-head"></div><div class="it-facts"></div><div class="it-heroes"></div><div class="it-below"></div><div class="it-acts"></div>'
    + '<p class="hw-why hw-pick-why" role="status" aria-live="polite"></p><p class="hw-pick-ways"></p></div>'
    + '<button type="button" class="hh-tool it-chat" data-hs-act="it-close">' + esc(t('windows.chat_peek_open')) + '</button>',
  { title: t('details.title'), cls: 'hw-pick iv-item', cells: [{ kind: 'close', act: 'it-close', label: t('controls.close') }], attrs: { role: 'group', 'aria-label': t('details.title') } });
}

const sec = (title, side = '') => '<div class="it-sec">' + IK.sec(title) + (side ? '<span class="it-side">' + side + '</span>' : '') + '</div>';

/* ── the head: the picture, the name, what it is, and the numbers asked for first ── */
/* `lean`: a Rare's own window, which keeps its Rarity Bonus and Shop Value for Compare All Stats (the Sell press says the sum) */
export function headHtml(st, ctx, sub, price, sold, lean = false) {
  const { id, piece } = sub, it = ITEMS[id] || {}, locked = piece ? piece.locked : !!(st.rules && st.rules.locked.has(id)), out = [];
  const small = (act, glyph, label, on, off) => '<button type="button" class="hh-tool is-link it-small' + (on ? ' is-lit' : '') + '" data-hs-act="' + act + '" aria-label="' + esc(label) + '" title="' + esc(label) + '"' + (off ? ' disabled' : '') + '>'
    + glyphSvg(ctx.glyphs, glyph) + '</button>';
  const il = piece ? pieceLevel(piece) : sub.itemLevel;
  if (il) out.push(IK.row(t('item.item_level'), esc(whole(il)) + (sub.levels ? '<i class="it-dx ' + tone(sub.levels) + '">(' + levelStep(sub.levels) + ')</i>' : ''), { html: true }));
  if (it.slot && it.reqLv > 0) {
    const short = sub.unmet;
    out.push(IK.row(!it.reqSkill || it.reqSkill === 'level' ? t('details.need_level') : t('details.need_skill', { skill: skillWord(it.reqSkill) }), whole(it.reqLv), { tone: short ? 'loss' : 'gain' }));
  }
  /* a line of its own: in half a narrow window its two words stood on two (audit 89) */
  if (!lean && piece && plusOf(id, piece)) out.push(IK.row(t('item.rarity_bonus'), t('item.rarity_bonus_of', { n: plusOf(id, piece) }), { sub: true, cls: 'is-wide' }));
  if (sub.qty > 1) out.push(IK.row(t('details.quantity'), whole(sub.qty)));
  /* `sold`: the Sell press under it says this sum, so a very short screen keeps the row for the heroes */
  if (lean) { /* the Sell press says it */ }
  else if (price !== null && !(sold && sub.qty === 1)) out.push(IK.row(t('details.shop_value'), gold(price), { tone: 'gold' }));
  else if (price === null && !sub.slot && st.shop) out.push(IK.row(t('details.shop_value'), t('details.no_value')));
  if (price !== null && sub.qty > 1 && !sold) out.push(IK.row(t('details.stack_value'), gold(price * sub.qty), { tone: 'gold' }));
  /* another player's Wanted beside what the Shop pays, so the Sell press is never the only price here (Tyler 2026-12-26) */
  const want = sub.slot ? null : piece ? pieceDemandOf(st.cs, piece.id) : demandOf(st.cs, id);
  if (want && (price === null || want.each > price)) out.push(IK.row(t('market.want_tip_k'), piece ? gold(want.each) : demandWords(want.each), { tone: 'gold' }));
  const link = ctx.account && ctx.account.social && !piece ? small('m-link', 'uiChat', t('details.link'), false) : '';
  const lock = sub.slot && !piece ? '' : small('m-lock', 'uiLock', t(locked ? 'details.unlock' : 'details.lock'), locked, (!piece && !st.rules) || st.sc.pending);   // a Rare's is its own row's, worn or not (2950)
  return '<span class="hw-pick-ico it-pic' + (piece ? ' ' + pieceGem(piece) : '') + '">' + itemIconHtml(ctx.glyphs, piece || id) + '</span>'
    + '<div class="it-name"><b class="it-title ' + (piece ? pieceGem(piece) : '') + '">' + esc(piece ? rareTitle(piece) || pieceName(piece) : itemName(id)) + '</b>'
    + '<small>' + (piece ? '<i class="' + pieceGem(piece) + '">' + esc(rareTitle(piece) ? titleOf(piece) : standingWord(piece)) + '</i> ' + (rareTitle(piece) ? '· ' : '') : '') + esc(typeWords(id, piece)) + '</small>'
    + '<div class="it-two">' + out.join('') + '</div></div><div class="it-tools">' + lock + link + '</div>';
}

/* ── what it gives: attributes against what is worn there, its Traits; a stack that is no gear, its effect ── */
/* Traits of one kind count once on a hero, a party's once in the party (../../trait-stack.js): red with what takes its place on this hero, else the first
   names, every one of them under the pointer */
function stackHtml(tr, item, mine, rows, lean) {
  const hit = stackHit(tr.id, item, mine, rows), brief = hit || lean ? '' : stackBrief(tr.id);
  return hit ? IK.row(t('details.no_stack'), clashWords(hit), { tone: 'loss', cls: 'it-needs', attrs: traitAttrs([hit]) })
    : brief ? IK.row(t('details.no_stack'), brief, { sub: true, cls: 'it-needs it-mates', attrs: { title: stackNames(tr.id) } }) : '';
}
const worksHtml = (cs, id) => { const w = worksOn(cs, id); return w ? IK.row(t('details.works_on'), w, { cls: 'it-needs' }) : ''; };
/* A Rare's empty second Trait: how many parts there are for it, or the press that adds it at its price (3690-salvage.sql) */
function secondHtml(st, p) {
  if (!raises(st.cs, p)) return '';
  const rule = salvageOf(st.cs), short = raiseWhy(st.cs, p), no = rule[partKind(p)].have < rule.need ? short : p.locked ? t('details.why_locked') : st.away ? t('details.why_town') : short;
  const words = no || t('salvage.add_for', { gold: gold(p.forgeFee) });
  return '<div title="' + esc(t('salvage.count_tip', { need: rule.need })) + '">' + sec(t('salvage.trait'), no ? esc(words) : '<button type="button" class="hh-tool is-link it-more it-second" data-hs-act="it-ask" data-ask="raise" aria-label="' + esc(t('salvage.add')) + '"' + (st.sc.pending ? ' disabled' : '') + '>' + esc(words) + '</button>') + '</div>';
}
/* a weapon that feeds on meals (data/tuning-spork.js): what it becomes after one, the viewed hero's own hits with it first */
function fedHtml(id, mine, item) {
  const rows = fedFacts(id), hits = rows.length && mine ? hitsAfter(mine, item, true) : null;
  return rows.length ? sec(t('perk.fed')) + (hits ? IK.row(t('details.hits_basic'), hitWords(hits), { html: true }) : '') + rows.map(([k, v]) => IK.row(k, v)).join('') : '';
}
export function traitsHtml(st, id, piece, mine, rows, lean = false) {
  const cs = lean && mine ? mine.hero.cs : st.cs, hero = { equipment: cs === st.cs ? st.eq : equipmentOf(cs) || {}, bar: barAbilities(cs) }, sig = signatureRuleOf(id, piece, hero), item = itemOf(piece || id), list = traitRules(piece || id), perks = Object.entries((ITEMS[id] || {}).jewelPerks || {}).filter(([p]) => JEWEL_PERKS[p]);
  /* a Trait's name on its own line in the piece's rarity, its effect under it (the owner's Rare rule); a perk's name, then a row a fact */
  const line = (head, words, c = 'is-named' + (piece ? ' ' + pieceGem(piece) : '')) => '<p class="it-trait ' + c + '">' + (head ? '<b>' + esc(head) + '</b> ' : '') + esc(words) + '</p>';
  /* the ability a Signature's rule starts from, red when the viewed hero can't play it: the hover card's own reading, so the two never differ */
  const need = sig ? signatureNeedOf(id, piece, hero) : null;
  /* a worn one says whether it works: one a hero, the first put on (3632-signature-active.sql) */
  const html = (sig ? sec(t('details.signature'), esc(t(!piece || !piece.worn || typeof piece.worn.active !== 'boolean' ? 'details.signature_one' : piece.worn.active ? 'details.signature_on' : 'details.signature_off'))) + line('', sig) : '')
    + (need ? IK.row(t('item.sig_needs'), need.text, { tone: need.short ? 'loss' : '', cls: 'it-needs' }) : '')
    + (lean ? list.map((x, i) => sec(t('details.trait'), '<b class="it-by ' + pieceGem(piece) + '"' + (stackNames(item.traits[i].id) ? ' title="' + esc(t('details.no_stack') + ': ' + stackNames(item.traits[i].id)) + '"' : '') + '>' + esc(x.head) + '</b>') + line('', x.text, 'is-effect') + worksHtml(cs, item.traits[i].id) + stackHtml(item.traits[i], item, mine, rows, true)).join('')
      : list.length ? sec(t(list.length > 1 ? 'details.traits' : 'details.trait')) + list.map((x, i) => line(x.head, x.text) + worksHtml(cs, item.traits[i].id) + stackHtml(item.traits[i], item, mine, rows)).join('') : '')
    + (perks.length ? sec(t('panes.perks')) + perks.map(([p, pm]) => line(JEWEL_PERKS[p].name, '', 'is-named is-perk') + perkRows(p, pm).map(([k, v]) => IK.row(k, v)).join('')).join('') : '');
  const all = html + fedHtml(id, mine, item) + (piece ? secondHtml(st, piece) : '');
  return all && '<div class="it-traits">' + all + '</div>';   // before Attributes on a very short screen (iron-inventory.css; audit 89: the effect lay under the presses)
}
const tone = (v) => (v > 0 ? 'is-gain' : v < 0 ? 'is-loss' : 'is-even');
const hitWords = (h, gap = ' ') => esc(whole(h.basic[0]) + '–' + whole(h.basic[1])) + gap + '<i class="it-dx ' + tone(h.basicPm) + '">(' + changePct(h.basicPm) + ')</i>';
const HALF_ROW = 24, HOLE = '\u0001';
/* a row that names something: on a line of its own where half of one would print the name over its label (played 2026-12-30: "Replaces Fine Apprentice Robe Top", an Imbuement and its hours) */
const named = (k, v, o) => IK.row(k, v, { ...o, cls: k.length + v.length > HALF_ROW - 2 ? 'is-wide' : '' });
function factsHtml(st, sub, mine, rowsOf = [], lean = false) {
  const { id, piece, slot } = sub, it = ITEMS[id] || {};
  if (!isWorn(id)) {
    const type = partTypeOf(id), rows = effectsOf(id, true).concat(type ? [[t('item.part_type'), type]] : []), words = flavourOf(id), [head, ...does] = perkFacts(id);
    return (rows.length ? sec(t('details.effect')) + '<div class="it-two">' + rows.map((r) => IK.row(r[0], r[1], { cls: r[1].length > HALF_ROW ? 'is-wide' : '' })).join('') + '</div>' : '')
      + (head ? sec(head[0], esc(head[1])) + does.map((r) => IK.row(r[0], r[1])).join('') : '') + (words ? '<p class="it-lore">' + esc(/[.!?]$/.test(words) ? words : words + '.') + '</p>' : '');
  }
  const own = statsOf(id, piece), worn = !slot && mine ? mine.worn : null, was = worn ? statsOf(worn.id, worn.rare) : new Map(), ammo = it.slot === 'ammo';
  const keys = [...new Set([...own.keys(), ...(ammo ? [] : was.keys())])];
  /* a name too long for half the window has a line of its own, after the rest ("Dano contra monstros do tipo Extradimensional" stood on three) */
  const long = (k) => statName(k).length > HALF_ROW;
  const rows = keys.sort((a, b) => Number(long(a)) - Number(long(b))).map((k) => {
    const v = own.get(k) || 0, d = Math.round((v - (was.get(k) || 0)) * 1e4) / 1e4;
    return IK.row(statName(k), esc(v ? statText(k, v) : '0') + (slot || ammo ? '' : '<i class="it-dx ' + tone(d) + '">(' + (d ? statText(k, d) : '0') + ')</i>'), { html: true, cls: long(k) ? 'is-wide' : '', attrs: statTip(k) ? { title: statTip(k) } : undefined });
  });
  if (ammo) rows.push(IK.row(statName('damage'), ammoDamage(id) ? statText('damage', ammoDamage(id)) : '0%'), ...perkFacts(id).map(([k, v]) => IK.row(k, v)));
  /* what the viewed hero's hits become with it on: the least and most of a basic attack, or what a Healer's heals gain */
  const hits = slot || !mine ? null : hitsAfter(mine, itemOf(piece || id));
  const attrs = rows.length;   // the rows from here on are what the item does to the hits
  if (hits && mine.role === 'healer' && hits.healsPm) rows.push(IK.row(t('details.hits_heals'), changePct(hits.healsPm), { tone: hits.healsPm > 0 ? 'gain' : 'loss' }));
  else if (hits && (hits.basicPm || hits.hitPm)) rows.push(IK.row(t('details.hits_basic'), hitWords(hits), { html: true }));
  const there = slot || !mine ? null : groundHit(mine, itemOf(piece || id));
  if (there) rows.push(IK.row(t('details.ground_damage', { ground: HUNT_INDEX[there.ground].name }), changePct(there.pm), { tone: there.pm > 0 ? 'gain' : 'loss', cls: 'is-wide' }));
  /* a first helmet, legs or boots: what filling the slot adds on the two starting grounds (src/data/amount.js firstBonus), said at their Levels while it is empty */
  const first = !slot && mine && mine.slot && !worn && st.level <= HUNT_INDEX.millrace_sewer.band[1] ? AMOUNT.firstBonus.slots[it.slot] || 0 : 0;
  if (first) rows.push(IK.row(t('details.first_damage'), statText('damage', first / 1e4), { tone: 'gain', cls: 'is-wide' }));
  /* what an armor's weight gives its hero, as the hover card says it: a share of the hero's own Health or Mana */
  const gives = pieceVital(id), had = worn ? pieceVital(worn.id) : null;
  for (const pool of ['hp', 'mana']) {
    const v = gives && gives.pool === pool ? gives.pm : 0, w = had && had.pool === pool ? had.pm : 0, d = v - w, pct = (n) => (n > 0 ? '+' : MINUS) + dec(Math.abs(n) / 10) + '%';
    if (v || w) rows.push(IK.row(statName(pool), esc(v ? pct(v) : '0') + (slot ? '' : '<i class="it-dx ' + tone(d) + '">(' + (d ? pct(d) : '0') + ')</i>'), { html: true }));
  }
  if (slot) {
    const tp = (temperStepsOf(st.cs) || {})[slot], im = (imbuesOf(st.cs) || {})[slot];
    if (tp && tp.rank) rows.push(named(t('item.temper'), t(tp.seated ? 'item.temper_of' : 'item.temper_unseated', { rank: tp.rank, cap: tp.cap })));
    if (im) rows.push(named(t('item.imbued'), t('item.imbue_left', { name: im.name, left: shortTime(im.msLeft) })));
  }
  /* the worn piece's name in the colour its slot is ringed in */
  const side = ammo ? '' : slot ? esc(t('details.worn_by', { hero: nameOf(st.cs) || '' }))
    : worn ? esc(t('details.versus', { item: HOLE })).replace(HOLE, () => '<b>' + esc(worn.piece ? pieceName({ base: worn.id, signature: worn.signature }) : itemName(worn.id)) + '</b>')
      : mine && mine.slot ? esc(t('details.versus_empty')) : '';
  if (lean) return forHtml(mine, rows, attrs, it.slot === 'weapon', piece.id) + traitsHtml(st, id, piece, mine, rowsOf, true) + (piece.forgedBy ? IK.row(t('item.forged_by'), piece.forgedBy) : '');
  return (rows.length ? sec(t('details.attributes'), side) + '<div class="it-two">' + rows.join('') + '</div>' : '') + traitsHtml(st, id, piece, mine, rowsOf) + (piece && piece.forgedBy ? IK.row(t('item.forged_by'), piece.forgedBy) : '');
}

/* A Rare for the one hero it speaks for: `rows` from factsHtml, its hits from `hit` on. A weapon that is plainly better says the hits alone; anything else
   says every attribute, so nothing given up is hidden. Then what it takes off that hero, and the Traits and offhand lost with it */
function forHtml(r, rows, hit, weapon, x) {
  const better = r.verdict === 'best' || r.verdict === 'upgrade', out = weapon && better && rows.length > hit ? rows.slice(hit) : rows.slice(), lost = r.lost.filter((y) => y.used);
  if (r.slot && r.verdict !== 'worn') out.push(named(t('details.replaces'), r.worn ? wornName(r.worn) : t('details.empty_slot')));
  if (lost.length) out.push(IK.row(t('details.lost'), lost.map((y) => (y.signature ? t('details.signature') : traitRules({ base: '', traits: [y] })[0].head)).join(', '), { tone: 'loss', cls: 'is-wide', attrs: traitAttrs(lost) }));
  if (r.freed || r.off) out.push(named(t('details.removes_k'), r.off ? itemName(r.off.id) : t('satchel.offhand'), { tone: 'loss' }));
  if (r.role && r.verdict === 'build') out.push(named(t('details.why_role'), roleName(r.role)));
  return sec(t('details.for_hero', { hero: r.hero.name }), chip(r, x)) + '<div class="it-two">' + out.join('') + '</div>';
}

/* ── the heroes: one row each, or the whole table ── */
const VERDICT = Object.freeze({ best: 'up', upgrade: 'up', tradeoff: 'side', build: 'side', downgrade: 'down', cannot: 'no', worn: 'no', same: 'no' });
/* a row's verdict, and the press that opens both items side by side (../../pair-view.js): a Trade-off says Compare in its place (owner 2026-12-25), and any
   other verdict opens the same. Two presses don't fit a row: the changes took a second line, and the window grew under Chat at 1366 */
const chip = (r, x) => { const v = r.verdict, side = v === 'tradeoff', worn = v === 'worn', words = t(side ? 'details.pair_open' : 'details.verdict_' + v), tag = worn ? 'span' : 'button';
  return '<' + tag + (worn ? '' : ' type="button" data-hs-act="pair" title="' + esc(t('details.compare')) + '" ' + Object.entries(pairAttrs({ slot: r.hero.slot, eq: r.slot, x })).map(([k, w]) => k + '="' + esc(w) + '"').join(' '))
    + ' class="it-v is-' + VERDICT[v] + (v === 'best' ? ' is-best' : '') + '">' + (side ? '' : '<i aria-hidden="true"></i>') + esc(words) + '</' + tag + '>'; };
const reqWords = (n) => (n.req === 'level' ? t('item.need_level', { level: n.level }) : t('item.need_skill', { skill: skillWord(n.req), level: n.level }));

/* how many lines the chips `words` take in a row's middle column (about ROW_CHARS letters at 1366), each chip whole on its line where it fits */
const ROW_CHARS = 26;
const linesOf = (words) => words.reduce(([n, used], w) => (used && used + 2 + w.length <= ROW_CHARS ? [n, used + 2 + w.length] : [n + Math.max(1, Math.ceil(w.length / ROW_CHARS)), w.length]), [0, 0])[0];

/** What one hero's row says beside the name, as chips: the numbers of the role that move most, then the Traits gained and lost. */
export function rowHtml(r, most, lines = 2) {
  const plain = r.need ? reqWords(r.need) : r.ammo ? t('details.no_weapon') : r.verdict === 'worn' ? t('details.worn_now') : r.verdict === 'build' ? roleWords(r) : r.verdict === 'same' ? t('details.no_change') : '';
  if (plain) return '<span>' + esc(plain) + '</span>';
  const g = r.gain.filter((x) => x.used), l = r.lost.filter((x) => x.used), bits = [], words = [];
  const bit = (c, w, of) => { bits.push('<b class="' + c + '"' + traitAttr(of) + '>' + esc(w) + '</b>'); words.push(w); };
  if (r.levels) bit(tone(r.levels), t('item.item_level') + ' ' + levelStep(r.levels));
  const sig = g.some((x) => x.signature), n = g.filter((x) => !x.signature).length;
  if (sig) bit('is-gain', t('details.gain_signature'), g.filter((x) => x.signature));
  if (n) bit('is-gain', t('details.gain_trait', { count: n }), g.filter((x) => !x.signature));
  if (l.length) bit('is-loss', t('details.lose_trait', { count: l.length }), l);
  if (r.freed) bit('is-loss', t('details.offhand_empty'));
  if (r.otherArm && r.verdict === 'tradeoff') bit('is-loss', t('details.why_weapon'));
  const main = r.changes.filter((c) => c.main), up = (c) => c.delta > 0, said = (c) => statName(c.key) + ' ' + statText(c.key, c.delta);
  /* a row is two lines at most, one on a short screen, or the third and fourth hero leave the window at 1366 (item sweep 2026-12-23); the rest is in Compare All Stats */
  const least = r.verdict === 'tradeoff' && !bits.length ? 2 : 1;   // a Trade-off names a gain and a loss
  let room = Math.max(1, most - bits.length), shown = bothWays(main, room, up);
  while (room > least && linesOf(shown.map(said).concat(words)) > lines) shown = bothWays(main, --room, up);
  /* one number beside a Trait or an empty hand says the way they do not, or a Trade-off reads as two losses */
  const rises = r.levels > 0 || g.length > 0, falls = r.levels < 0 || l.length > 0 || r.freed || r.otherArm;
  if (r.verdict === 'tradeoff' && shown.length === 1 && bits.length && !(rises && falls) && up(shown[0]) === rises) {
    const other = main.find((c) => up(c) !== rises);   // none on armor of another role's weight that only gains
    if (other) shown = [other];
  }
  const nums = shown.map((c) => '<b class="' + tone(c.delta) + '">' + esc(said(c)) + '</b>');
  return nums.concat(bits).join('') || '<span>' + esc(t('details.no_change')) + '</span>';
}

function tableHtml(rows, me, item, x) {
  const hits = new Map(rows.map((r) => [r, hitsAfter(r, item)])), moved = (k) => rows.some((r) => hits.get(r) && hits.get(r)[k]);
  const keys = [], traits = [];
  for (const r of rows) {
    for (const c of r.changes) if (!keys.includes(c.key)) keys.push(c.key);
    for (const x of r.gain.concat(r.lost)) if (!traits.some((y) => same(x, y))) traits.push(x);
  }
  const none = (r) => r.verdict === 'cannot' || r.verdict === 'worn', td = (words, c = '') => '<td' + (c ? ' class="' + c + '"' : '') + '>' + esc(words) + '</td>';
  const over = (r) => (r.verdict === 'cannot' ? '–' : r.verdict === 'worn' ? t('details.verdict_worn') : [r.worn, r.off].filter(Boolean).map((x) => itemName(x.id)).join(', ') || t('details.empty_slot'));
  const line = (label, cell, c = '', of = null) => '<tr' + (c ? ' class="' + c + '"' : '') + '><th scope="row"' + traitAttr(of) + '>' + esc(label) + '</th>' + rows.map(cell).join('') + '</tr>';
  return '<table class="it-table"><tr><td></td>' + rows.map((r) => '<th scope="col"' + (r.hero.slot === me ? ' class="is-me"' : '') + '>' + esc(r.hero.name) + '</th>').join('') + '</tr>'
    + line(t('details.replaces'), (r) => td(over(r), r.verdict === 'worn' ? 'is-whole' : ''), 'it-over')
    + (rows.some((r) => r.levels) ? line(t('item.item_level'), (r) => (none(r) ? td('–', 'is-dim') : r.levels ? td(levelStep(r.levels), tone(r.levels)) : td('0', 'is-dim'))) : '')
    + keys.map((k) => line(statName(k), (r) => { const c = r.changes.find((x) => x.key === k); return none(r) ? td('–', 'is-dim') : c ? td(statText(k, c.delta), tone(c.delta) + (c.main ? '' : ' is-dim')) : td('0', 'is-dim'); })).join('')
    + (moved('basicPm') ? line(t('details.hits_basic'), (r) => (hits.get(r) ? '<td>' + hitWords(hits.get(r), '<br>') + '</td>' : td('–', 'is-dim'))) : '')
    + [['hitPm', 'sheet.hit_chance'], ['abilitiesPm', 'details.hits_abilities'], ['healsPm', 'details.hits_heals']].filter(([k]) => moved(k)).map(([k, label]) => line(t(label), (r) => { const v = hits.get(r) && hits.get(r)[k]; return Number.isInteger(v) ? td(changePct(v), v ? tone(v) : 'is-dim') : td('–', 'is-dim'); })).join('')
    + (rows.some((r) => r.freed) ? line(t('satchel.offhand'), (r) => (r.freed ? td(t('details.empty_slot'), 'is-loss') : td('–', 'is-dim'))) : '')
    + traits.map((x) => line(x.signature ? t('item.rarity_signature') : traitRules({ base: '', traits: [x] })[0].head, (r) => (r.gain.some((y) => same(x, y)) ? td(t('details.new'), 'is-gain') : r.lost.some((y) => same(x, y)) ? td(t('details.lost'), 'is-loss') : td('–', 'is-dim')), '', [x])).join('')
    + line(t('details.result'), (r) => '<td class="is-' + VERDICT[r.verdict] + '">' + (r.verdict === 'tradeoff' ? pairBtn({ slot: r.hero.slot, eq: r.slot, x }, 'is-link') : esc(t('details.verdict_' + r.verdict))) + '</td>', 'it-end') + '</table>';
}
const same = (a, b) => (a.signature || null) === (b.signature || null) && a.id === b.id && a.rank === b.rank;

/* a Rare's Other Heroes: a row each, and one row for all it would make another build of */
function othersHtml(st, rows, lead, row, more) {
  const rest = rows.filter((r) => r !== lead), build = rest.filter((r) => r.verdict === 'build'), weapon = build.length && build[0].slot === 'weapon';
  if (!rest.length) return more && '<p class="it-solo">' + more + '</p>';
  return sec(t('details.others'), more) + '<ul class="it-rows">' + rest.filter((r) => r.verdict !== 'build').map(row).join('')
    + (build.length ? '<li class="is-many"><b class="it-hero">' + esc(build.map((r) => r.hero.name).join(', ')) + '</b><span>' + esc(t(weapon ? 'details.other_weapon' : 'details.verdict_build')) + '</span></li>' : '') + '</ul>';
}
function heroesHtml(st, rows, wide, slim, short, item, x, lead) {
  const can = rows.some((r) => r.verdict !== 'cannot') && rows[0].slot !== 'ammo';
  const more = can ? '<button type="button" class="hh-tool is-link it-more" data-hs-act="it-wide" aria-pressed="' + wide + '">' + esc(t(wide ? 'details.compare_less' : 'details.compare_all')) + '</button>' : '';
  const row = (r) => '<li' + (r.hero.slot === st.cs.slot ? ' class="is-me"' : '') + '><b class="it-hero">' + esc(r.hero.name) + '</b><span class="it-chg">' + rowHtml(r, slim ? 2 : 3, short ? 1 : 2) + '</span>' + chip(r, x) + '</li>';
  if (lead && !(wide && can)) return othersHtml(st, rows, lead, row, more);
  return sec(t('details.compare'), more) + (wide && can ? tableHtml(rows, st.cs.slot, item, x)
    : '<ul class="it-rows">' + rows.map(row).join('') + '</ul>');
}

/* ── the window ── */
export function patchItem(root, st, ctx) {
  settleNext(st);
  const { sc } = st, pane = root.querySelector('.iv-item'), found = subjectOf(st), sub = found && Object.assign({ itemLevel: null, unmet: null, levels: 0 }, found);
  cls(pane, 'is-on', !!sub);
  attr(pane, 'data-item', sub ? sub.id : '');
  for (const s of root.querySelectorAll('.hw-doll > .hw-slot')) cls(s, 'is-picked', !!sub && sub.slot === s.getAttribute('data-slot'));
  if (!sub || (sc.ask && sc.ask.key !== sub.key)) sc.ask = null;
  if (!sub) { placeItem(root, pane, ctx, false); versus(root, st, null); tellHud(pane, ctx); return; }
  const gear = isWorn(sub.id), rows = gear ? heroRows(st, sub) : [], mine = rows.find((r) => r.hero.slot === st.cs.slot) || null;
  const lv = levelOf(st.cs), at = placeItem(root, pane, ctx, true);
  const s = Object.assign({}, st, { level: lv ? lv.level : null, away: outHunting(st.cs) });
  sub.itemLevel = gear && ITEMS[sub.id].slot !== 'ammo' ? itemLevel(sub, s) : null;
  const lead = sub.piece && !sub.slot && gear ? bestOf(rows) || mine : null, who = lead || mine;   // the hero a Rare speaks for
  sub.unmet = who && who.need;
  sub.levels = who ? who.levels : 0;
  const price = sub.piece ? sub.piece.sell : st.shop && st.shop.bids.has(sub.id) ? st.shop.bids.get(sub.id) : null;
  const wide = !!sc.wide && gear && rows.some((r) => r.verdict !== 'cannot') && rows[0].slot !== 'ammo';
  markup(pane.querySelector('.it-head'), headHtml(s, ctx, sub, price, at.tiny && !wide && !sub.slot, !!lead && !wide));
  /* the whole table takes the place of the attributes and Traits it repeats */
  markup(pane.querySelector('.it-facts'), wide && !sc.ask ? '' : factsHtml(s, sub, who, rows, !!lead));
  /* a question takes the comparison's place, so the window neither grows nor scrolls for it */
  markup(pane.querySelector('.it-heroes'), rows.length && !sc.ask ? heroesHtml(st, rows, wide, at.slim, at.short, itemOf(sub.piece || sub.id), sub.piece ? sub.piece.id : sub.id, lead) + (sub.piece ? '' : madeRows(rows.map((r) => r.hero.cs), sub.id).map(([k, v]) => IK.row(k, v, { tone: 'gain', cls: 'is-wide it-made' })).join('')) : '');
  markup(pane.querySelector('.it-acts'), actsHtml(s, ctx, sub, { rows, mine, price, slim: at.slim, brief: wide && at.short, short: at.short, tiny: at.tiny }));
  const said = sc.msg && (sc.msgAt === 'item' || sc.msgAt === 'pick:' + sub.id);
  text(pane.querySelector('.hw-pick-why'), said ? sc.msg : '');
  patchParts(pane.querySelector('.hw-pick-ways'), gear ? [] : usePlaces(sub.id).concat(wherePlaces(sub.id)).flatMap((p, i) => (i ? [', ', placeLink(p)] : [placeLink(p)])));
  versus(root, st, !sub.slot && mine && mine.worn ? { slot: mine.hero.slot, eq: mine.slot, x: sub.piece ? sub.piece.id : sub.id } : null);
  seatItem(root, pane, sub.key);
  tellHud(pane, ctx);
}

const itemLevel = (sub, st) => { const tp = sub.slot ? (temperStepsOf(st.cs) || {})[sub.slot] : null; return tp && Number.isInteger(tp.itemLevel) ? shownLevel(tp.itemLevel) + plusOf(sub.id, sub.piece) : shownLevel(itemOf(sub.piece || sub.id).il); };
/* the worn piece it is read against, marked on the doll: the pointer over it shows the two side by side (../../pair-view.js) */
function versus(root, st, pair) {
  for (const s of root.querySelectorAll('.hw-doll > .hw-slot')) { const on = !!pair && s.getAttribute('data-slot') === pair.eq; cls(s, 'is-versus', on); for (const [k, v] of Object.entries(pairAttrs(pair || { slot: st.cs.slot, x: '' }))) attr(s, k, on ? v : null); }
}

