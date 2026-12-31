// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/item-tip.js — THE ITEM TOOLTIP (bag, gear, shop, prep).
//
// One floating tooltip per page, shown on hover or keyboard focus of an item:
//   the name in its rarity, what kind of thing it is, its line of flavour,
//   its stats (its own attribute among them: a resistance, a bane) and — for gear — what changes against the piece worn in that
//   slot, what it does on the hero's ground, what its armor weight gives, where it comes from, what it is for, what the shop pays for it
//   (the server's bid, never a client price), its lock and loot rule.
// Display only: it reads the catalogue (src/shell/item-lore.js) and the
// numbers the window hands it from the envelope, and sends nothing.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../../utils/dom.js';
import { whole, gold, hoursWords } from '../../render/format.js';
import { dec } from '../../data/lang.js';
import { itemLevelOf } from '../../core/hunt/danger.js';
import { TEMPER_STEPS } from '../../data/temper.js';
import { itemName } from '../widgets/bits.js';
import { kindWords, sourcesOf, usesOf, usePlaces, flavourOf, needOf, imbueNeed, saleWords, groundEdgeWords, possiblePerksOf, signatureRuleOf, signatureNeedOf, signatureSourceOf } from '../item-lore.js';
import { t } from '../../render/player-text.js';
import { statLines, compare } from '../bag-model.js';
import { shownLevel, plusOf } from '../iron-stats.js';
import { standingOf } from '../item-standing.js';
import { traitRules, pieceName, nameWithTraits, rareTitle, titleOf } from '../piece-words.js';
import { planWords } from '../loot-dispatch.js';
import { pieceWords, pieceVital } from '../../data/armour-weights.js';
import { ironOn, tw } from './inventory/iron-words.js';
import { ITEMS } from '../../data/items.js';
import { JEWEL_PERKS } from '../../data/jewelry.js';
import { perkRows } from '../perk-rows.js';
import { fedFacts, perkFacts } from '../supply-says.js';
import { imbueOfItem, imbueEffect } from '../imbue-words.js';
import { demandWords } from '../market-demand.js';
import { phoneLook } from '../../render/phone-look.js';

const GAP = 10;
const toneOf = (x) => (x.delta > 0 ? 'is-gain' : 'is-loss');
/* what the swap does to the shares of Health and Mana armor gives, as Item Details counts them (inventory/iron-item.js) */
const vitalSwap = (id, worn) => ['hp', 'mana'].map((pool) => {
  const of = (x) => { const v = x ? pieceVital(x) : null; return v && v.pool === pool ? v.pm : 0; }, d = of(id) - of(worn);
  return { label: t(pool === 'hp' ? 'sheet.max_health' : 'sheet.max_mana'), delta: d, text: (d > 0 ? '+' : '−') + dec(Math.abs(d) / 10) + '%' };
}).filter((x) => x.delta);
/* the Traits a Trait doesn't stack with, as a line of the card: ../trait-stack.js hands it over once a window that shows gear has loaded, so the town's load never carries it */
let stackLine = (id) => '';   // eslint-disable-line no-unused-vars
export const tellStack = (fn) => { stackLine = fn; };
const pairs = (list) => list.map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join('');

/**
 * The tooltip's HTML for one item.
 * @param {string} id
 * @param {{qty?:number, bid?:number|null, worn?:string|null, free?:boolean, locked?:boolean, partType?:any, rule?:string|null, offers?:object[], skills?:object, level?:number|null, ground?:string|null, piece?:any, wornPiece?:any, equipment?:object|null, bar?:string[]|null,
 *   temper?:{itemLevel?:number, rank:number, seated?:boolean}|null, imbue?:{name:string, msLeft:number}|null, want?:{each:number}|null, rows?:[string, string][]}} o
 *   rows: the window's own facts, label and value (the Storage chest it is in)
 *   want: another player's best Wanted for it ({ each }: src/shell/market-demand.js), said with the shop's price in the value line
 *   ground: the hunt id of the hero's ground (widgets/first-target.js heroGroundOf), for the line on what the piece does there
 *   bar: the ability ids on the hero's action bar, null before the server has said (what a Signature's Requires row reads)
 *   piece: the bag's piece row when it holds one (src/shell/item-standing.js), for its step: a Rare or Signature names it. Its value
 *     line is the piece's own `sell` (src/session/piece-sections.js), never `bid`, which prices a plain stack of its base
 */
export function tipHtml(id, o) {
  const opt = o || {}, iron = ironOn();
  /* a Rare or Signature piece's name in its frame's colour, its step named after the kind (src/shell/item-standing.js) */
  const std = standingOf(opt.piece || id);
  /* (lane/cloud-signatures-drop) a Signature piece is named for its Signature, never its base (the found line names it so) */
  let h = '<b class="hw-tip-name' + (std ? ' is-' + std : '') + '">' + esc(std === 'signature' && opt.piece ? pieceName(opt.piece) : rareTitle(opt.piece) || itemName(id)) + '</b>'
    + '<span class="hw-tip-kind">' + esc(rareTitle(opt.piece) ? titleOf(opt.piece) + ', ' + kindWords(id) : kindWords(id, opt.piece)) + '</span>';
  /* THE NEW INTERFACE (?ui=iron) says what Item Details says (inventory/iron-item.js): a piece's numbers and no story or slot line under them,
     a stack's one line as a sentence, and Loot Rule for the loot plan (hunting review 2026-12-22, H08) */
  const worn = iron && !!ITEMS[id] && !!ITEMS[id].slot && ITEMS[id].slot !== 'ammo';
  const fl = worn ? '' : flavourOf(id);
  if (fl) h += '<i class="hw-tip-flavour">' + esc(iron && !/[.!?]$/.test(fl) ? fl + '.' : fl) + '</i>';
  /* a Signature is its one fixed rule: the tooltip names it under the kind line (visual read 2026-11-26: it named none) */
  const hero = { equipment: opt.equipment, bar: opt.bar }, rule = signatureRuleOf(id, opt.piece, hero);
  if (rule) h += '<p class="hw-tip-line hw-tip-rule"><small>' + esc(t('item.sig_rule')) + '</small>' + esc(rule) + '</p>';
  /* the ability its rule starts from, red when this hero can't play it (`equipment`, `bar`: the hero's, both the server's) */
  const starts = rule ? signatureNeedOf(id, opt.piece, hero) : null;
  if (starts) h += '<p class="hw-tip-line hw-tip-needs' + (starts.short ? ' is-short' : '') + '"><small>' + esc(t('item.sig_needs')) + '</small>' + esc(starts.text) + '</p>';
  /* (lane/cloud-signatures-drop) one Signature plays a hero, the first put on (SIGNATURE_RULES.perHero, hr_worn_signature_of) */
  if (rule) h += '<p class="hw-tip-line"><small>' + esc(t('item.sig_limit')) + '</small>' + esc(t('item.sig_one')) + '</p>'
    + (opt.piece && opt.piece.worn && opt.piece.worn.active === false ? '<p class="hw-tip-line hw-tip-needs is-short"><small>' + esc(t('details.signature')) + '</small>' + esc(t('details.signature_off')) + '</p>' : '');
  /* a Rare's Traits, each at its rank with what it does there (visual read 2026-12-05, lane/traits-live: the card said "Rare" and never
     which Trait, so a player could not tell what the piece was for); a plain item that always carries one (a Tower weapon) the same */
  const traits = traitRules(opt.piece || id), said = traits.length === 1 && !!rareTitle(opt.piece);   // the one Trait is the card's title: its rule stands with no second heading of it
  for (const tr of traits) h += '<p class="hw-tip-line hw-tip-trait">' + (said ? '' : '<small>' + esc(tr.head) + '</small>') + esc(tr.text) + '</p>' + stackLine(tr.id);
  /* a made imbuement: what it does (shell/imbue-words.js, 21 11.6.3); its Level is a line of its own below, as a piece's is */
  const imb = imbueOfItem(id);
  const eff = imbueEffect(imb);
  if (eff) h += '<p class="hw-tip-line hw-tip-rule"><small>' + esc(t('item.imbue_effect')) + '</small>' + esc(eff) + '</p>';
  /* WHAT THE SMITH AND THE IMBUE GAVE (fast-forward playtest 2026-12-06 B: paid, then shown nowhere): a piece's item Level, a worn slot's
     with its seated Temper ranks (src/data/temper.js: +ilPerRank a rank on what the slot wears), the slot's Temper and its imbuement's hunted
     time left, every number the server's (`temper`, `imbue`: item-sections.js temperStepsOf, imbuesOf for that slot; the doll hands them).
     Gear only: ammo is a supply, its row's Level no item Level. A rank reads against the five a slot can hold. */
  const tp = opt.temper, it = ITEMS[id], gear = !!it && !!it.slot && it.slot !== 'ammo';
  const own = tp && Number.isInteger(tp.itemLevel) ? tp.itemLevel : gear ? itemLevelOf(it) : 0, plus = gear ? plusOf(id, opt.piece) : 0, il = (gear && iron ? shownLevel(own) : own) + plus + (tp && tp.seated ? tp.rank * TEMPER_STEPS.ilPerRank : 0);
  /* a short fact is a label and value row (`is-row`: the new interface, ?ui=iron, lays it label left, value right; CLAUDE.md §11) */
  const tl = (k, v) => '<p class="hw-tip-line is-row"><small>' + esc(t(k)) + '</small>' + esc(v) + '</p>';
  if (gear && il && (tp || !opt.piece)) h += tl('item.item_level', whole(il));
  if (plus && opt.piece) h += tl('item.rarity_bonus', t('item.rarity_bonus_of', { n: plus }));
  if (tp && tp.rank) h += tl('item.temper', t(tp.seated ? 'item.temper_of' : 'item.temper_unseated', { rank: tp.rank, cap: TEMPER_STEPS.ranks }));
  if (opt.imbue) h += tl('item.imbued', t('item.imbue_left', { name: opt.imbue.name, left: hoursWords(opt.imbue.msLeft) }));
  /* The ladder's numbers and the piece's own attribute (a resistance, a bane) in the engine's numbers, one list (designer re-read 2026-11-11:
     the Bramble Blade's tip said only +2/+2; its bane was a line of its own until lane/a-compare-lines put it with the stats and the compare). */
  const stats = statLines(id, opt.piece), adds = iron ? pieceVital(id) : null;   // the new interface: what its weight gives is one more number
  const given = stats.map((s) => ({ label: s.label, text: s.text })).concat(adds ? [{ label: t(adds.pool === 'hp' ? 'sheet.max_health' : 'sheet.max_mana'), text: adds.pct }] : []).concat(perkFacts(id).map(([label, text]) => ({ label, text })));
  /* the worn one itself: today's screen heads it "Equipped", the new interface nothing. `free`: a Rare in the bag on the worn piece's base;
     `wornPiece`: the Rare worn there, whose plain twin is another piece, its rarity's item Levels lower */
  const against = stats.length > 0 && opt.worn !== undefined, itself = opt.worn === id && !opt.free && (!opt.wornPiece || (!!opt.piece && opt.piece.id === opt.wornPiece.id));
  const swap = !against || itself ? [] : compare(id, opt.worn, !iron && Number.isInteger(opt.level) && opt.equipment ? { level: opt.level, equipment: opt.equipment } : null, { piece: opt.piece, worn: opt.wornPiece }).concat(iron ? vitalSwap(id, opt.worn) : []);
  /* THE NEW INTERFACE SAYS EACH STAT ONCE, its change beside it, as Item Details does (UI audit 2026-12-27: Attack stood twice, and Health read -22 here and -4.6% there) */
  const beside = new Set(), change = (label) => { const x = iron ? swap.find((y) => y.label === label && !beside.has(y)) : null; if (x) beside.add(x); return x ? ' <i class="' + toneOf(x) + '">(' + esc(x.text) + ')</i>' : ''; };
  if (given.length) h += '<dl class="hw-tip-stats">' + given.map((s) => '<dt>' + esc(s.label) + '</dt><dd>' + esc(s.text) + change(s.label) + '</dd>').join('') + '</dl>';
  /* A piece's perks (src/data/jewelry.js): the name, then a label and value row a fact (../perk-rows.js); each counts once on a hero, however many pieces carry it. */
  const perks = ITEMS[id] && ITEMS[id].jewelPerks ? Object.entries(ITEMS[id].jewelPerks) : [];
  if (perks.length) h += '<dl class="hw-tip-stats hw-tip-perks">' + perks.map(([p, pm]) => '<dt class="is-name">' + esc(JEWEL_PERKS[p] ? JEWEL_PERKS[p].name : p) + '</dt>' + pairs(perkRows(p, pm))).join('') + '</dl>'
    + '<p class="hw-tip-line"><small>' + t('panes.perks') + '</small>' + t('panes.no_stacking_across_pieces') + '</p>';
  const fed = fedFacts(id);   // a weapon that feeds on meals
  if (fed.length) h += '<dl class="hw-tip-stats hw-tip-perks"><dt class="is-name">' + esc(t('perk.fed')) + '</dt>' + pairs(fed) + '</dl>';
  /* a plain crafted piece: the perks a gem set in it at its bench can add (item-lore.js possiblePerksOf) */
  const may = possiblePerksOf(id);
  if (may.length) h += '<p class="hw-tip-line"><small>' + esc(t('item.perks_possible')) + '</small>' + esc(may.join(', ')) + '</p>';
  /* ON THIS GROUND (lane/a-honest-lines): a unique that reads worse than the ladder's piece can still win where the hero hunts, by its
     bane or its resistance against the monsters there. Nothing when it does nothing special there, or no ground is known. */
  const edge = groundEdgeWords(id, opt.ground);
  if (edge) h += '<p class="hw-tip-line hw-tip-ground"><small>' + esc(edge.ground) + '</small>' + esc(edge.lines.join('. ')) + '</p>';
  if (against) {
    if (itself) h += iron ? '' : '<p class="hw-tip-cmp">' + t('panes.equipped') + '</p>';
    else {
      /* ONE BLOCK, so the short screen's two columns (windows.css .hw-tip > *: break-inside avoid) never leave "vs Iron Sword:" at the foot
         of one column and its lines at the head of the next (a Bramble Blade's tip at 922x423 did, once its bane joined the list). */
      const d = swap.filter((x) => !beside.has(x));
      /* the worn side named with a named piece's Trait and rank (a Tower weapon), the Trait a swap gives up; a worn Rare by its own name (`wornPiece`) */
      h += '<div class="hw-tip-vs"><p class="hw-tip-cmp">' + (opt.worn ? t('panes.vs', { worn: esc(opt.wornPiece ? titleOf(opt.wornPiece) : nameWithTraits(opt.worn)) }) : t('panes.vs_empty_slot')) + '</p>';
      h += (d.length ? '<ul class="hw-tip-delta">' + d.map((x) => '<li class="' + toneOf(x) + '">' + esc(x.text + ' ' + x.label) + '</li>').join('') + '</ul>'
        : swap.length ? '' : '<p class="hw-tip-cmp">' + t('panes.no_change') + '</p>') + '</div>';
    }
  }
  /* what its weight gives (Tyler 2026-10-25: players did not know heavy, medium and light differ) */
  const wt = iron ? null : pieceWords(id);
  if (wt) h += '<p class="hw-tip-line hw-tip-weight"><small>' + esc(wt.head) + '</small></p><dl class="hw-tip-stats is-under">' + pairs(wt.rows) + '</dl>';
  const need = imb ? imbueNeed(imb, opt.level) : needOf(id, opt.skills, opt.level);
  if (need) h += '<p class="hw-tip-need' + (need.short ? ' is-short' : '') + '">' + esc(need.text) + '</p>';
  /* a Signature piece comes from its own home, not its base's drops (item-lore.js signatureSourceOf) */
  const sigFrom = std === 'signature' ? signatureSourceOf(opt.piece) : '';
  const src = sigFrom ? [sigFrom] : sourcesOf(id, opt.offers);
  if (src.length) h += '<p class="hw-tip-line"><small>' + t('panes.comes_from') + '</small>' + esc(src.join('. ')) + '</p>';
  if (opt.partType) h += '<p class="hw-tip-line"><small>' + t('item.part_type') + '</small>' + esc(opt.partType) + '</p>';
  /* a plain piece says the job that takes it (a Masterwork's: src/data/gear-cuts.js), the jobs leading usesOf; a piece with a Trait is never taken */
  const jobs = worn && !opt.piece ? usePlaces(id).filter((p) => p.place && p.place.kind === 'job' && p.place.trade).length : 0;
  const uses = worn ? usesOf(id).slice(0, jobs) : usesOf(id);
  if (!worn || uses.length) h += '<p class="hw-tip-line"><small>' + t('panes.used_for') + '</small>' + esc(uses.join('. ')) + '</p>';
  /* The server's bid, for what the bag holds. No bid: the row says who won't buy it; the shop bids only on bag stacks, so an
     item the bag doesn't hold (a Buy row) just has no value line. A Trait piece is priced as ITSELF: the server's `sell`, what
     hr_piece_sell pays and the doll's Sell press sends, never the bid on a plain stack of its base (QA pass 18 P2-6: a Rare's card
     said the shop pays 27 gp while its Sell said 15,109). A piece the store buys none of has no value line. */
  const piece = opt.piece && typeof opt.piece === 'object' ? opt.piece : null;
  const bid = piece ? piece.sell : opt.bid;
  const sale = saleWords(id);
  /* A PLAYER WANTS IT (market release 1): another player's Wanted is its own row above the shop's Sell Price (label and value, CLAUDE.md §11) */
  const want = opt.want && Number.isSafeInteger(opt.want.each) ? opt.want : null;
  if (want) h += '<p class="hw-tip-line hw-tip-want is-row"><small>' + t('market.want_tip_k') + '</small>' + esc(opt.piece ? gold(want.each) : demandWords(want.each)) + '</p>';
  if (bid !== undefined && bid !== null) {
    h += '<p class="hw-tip-line is-row"><small>' + t('panes.value') + '</small>' + esc(t('panes.the_shop_pays', { bid: gold(bid), gold: piece ? '' : ' ' + t('panes.each', { gold: opt.qty > 1 ? t('panes.for', { bid: gold(bid * opt.qty), qty: whole(opt.qty) }) : '' }) })) + '</p>';
  }
  /* where it can be sold, under the Market's name (with no bid, "Shop Price" over "Shop Only" named the wrong fact) */
  if (sale) h += '<p class="hw-tip-line is-row"><small>' + t('panes.market') + '</small>' + esc(sale) + '</p>';
  for (const [k, v] of opt.rows || []) h += '<p class="hw-tip-line is-row"><small>' + esc(k) + '</small>' + esc(v) + '</p>';
  if (opt.locked) h += '<p class="hw-tip-line is-row"><small>' + t('panes.locked') + '</small>' + t('panes.bulk_sales_never_take_it') + '</p>';
  if (opt.rule) h += '<p class="hw-tip-line is-row"><small>' + (opt.rule === 'ignore' && !iron ? t('panes.on_pickup') : tw('panes.loot_plan')) + '</small>' + esc(planWords(opt.rule)) + '</p>';
  return h;
}

/* TOUCH (panel 2026-11-01: a tapped Bones' tooltip lay over Burn all; a card showed in the Shop with no tap at all): the
   browser's emulated hover shows a tip only for the item just pressed, beside the sheet and never on it (the anchor
   below is the sheet), it takes no press (windows.css), and the next press anywhere puts it away. */
let pressed = null, tipFor = null;
const touching = (doc) => !!doc.documentElement && doc.documentElement.classList.contains('is-touch');
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('pointerdown', (e) => { pressed = e.target; if (touching(document) && !(tipFor && tipFor.contains(pressed))) hideTip(document, true); }, true);
  document.addEventListener('pointerover', (e) => tipLeft(document, e.target), true);
}

/** A MOUSE THAT LEFT WHAT THE CARD POINTS AT PUTS IT AWAY, whatever the window's own mouseout said (final walkthrough 2026-12-22 #11: a Shop row
    redrawn under the pointer fired no mouseout and its card stood on): the pointer now over `target`, outside the card's anchor. Never on touch. */
export function tipLeft(doc, target) {
  if (!tipFor || touching(doc) || (tipFor.isConnected && target && tipFor.contains(target))) return;
  tipFor = null;
  const el = doc.querySelector('.hw-tip');
  if (el) el.classList.remove('is-on');
}

function tipEl(doc) {
  let el = doc.querySelector('.hw-tip');
  if (!el) {
    el = doc.createElement('div');
    el.className = 'hw-tip';
    el.setAttribute('role', 'tooltip');
    doc.body.appendChild(el);
  }
  return el;
}

/** Show the tooltip for `id` beside `anchor` (kept on screen). */
export function showTip(doc, anchor, id, o) {
  showHtml(doc, anchor, id + '|' + JSON.stringify(Object.assign({}, o, { skills: undefined, offers: undefined })), () => tipHtml(id, o));
}

/** The same card for what is no item (the Character screen's facts): `html()` is built only when `key` is not the card shown.
    `label`: a name alone (an empty slot's), small and right over what it names, not beside the window. `right`: right of it where it fits (a mark in
    the World: the fight stands left of it). */
export function showHtml(doc, anchor, key, html, label = false, right = false) {
  const touch = touching(doc);
  if (touch && !(pressed && anchor.contains(pressed))) return;
  const phone = touch && phoneLook(doc);
  if (phone && anchor.closest('[aria-selected], [aria-pressed], .hi-sup')) return;   // a pick writes its facts on the page, and a supply's tap opens Supplies: a card would lie over them
  tipFor = anchor;
  const el = tipEl(doc);
  if (el.getAttribute('data-for') !== key) { el.innerHTML = html(); el.setAttribute('data-for', key); }
  el.classList.toggle('is-label', label);
  el.classList.remove('is-tall');
  el.classList.add('is-on');
  const view = doc.defaultView;
  const r = ((touch && anchor.closest('.hs-win')) || anchor).getBoundingClientRect();
  /* a card taller than the page is drawn wider, so its last rows stay on it (a Rare in Portuguese at 1366x641: the Shop's price was off the foot) */
  if (el.offsetHeight > view.innerHeight - 8) el.classList.add('is-tall');
  const w = el.offsetWidth, h = el.offsetHeight;
  /* BESIDE ITS WINDOW, NEVER OVER IT (Tyler 2026-12-19: "I still can't click into my inventory"): the card of a hovered item lay over the
     worn gear and half the bag. Left of the window where it fits, else right of it, else beside the item as before. */
  const win = anchor.closest('.hs-win'), b = win && !touch ? win.getBoundingClientRect() : null;
  const fitsLeft = b && b.left - w - GAP >= 4, fitsRight = b && b.right + GAP + w <= view.innerWidth - 4;
  /* ?ui=iron: on the side the pointer is nearer (Fable review 2026-12-23 B2: a row at the right of Talents had its card at the far left of the screen) */
  const nearRight = fitsRight && ironOn() && b.right - r.right < r.left - b.left;
  let x = fitsLeft && !nearRight ? b.left - w - GAP : fitsRight ? b.right + GAP : r.left - w - GAP;
  if (x < 4 || (right && r.right + GAP + w <= view.innerWidth - 4)) x = touch ? 4 : r.right + GAP;
  if (x + w > view.innerWidth - 4) x = Math.max(4, view.innerWidth - w - 4);
  let y = Math.max(4, Math.min(view.innerHeight - h - 4, r.top));
  /* a picture in a row of them, its window too wide for a card beside it (the House's rooms): over it, never on the next ones (week audit) */
  const inRow = !fitsLeft && !fitsRight && anchor.classList?.contains('ti-door');
  if ((label || inRow) && !touch) { x = Math.max(4, Math.min(view.innerWidth - w - 4, (r.left + r.right - w) / 2)); y = r.top - h - 4 >= 4 ? r.top - h - 4 : r.bottom + 4; }
  el.style.left = Math.round(x) + 'px';
  el.style.top = Math.round(y) + 'px';
  if (phone) view.setTimeout(() => { if (tipFor === anchor && covered(doc, anchor)) hideTip(doc, true); }, 160);
}
/* on a phone what a tap opens takes the page: the card of the thing tapped would lie over it */
function covered(doc, el) {
  const r = el.getBoundingClientRect(), top = r.width ? doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
  return !top || !(el.contains(top) || top.contains(el) || top.closest('.hw-tip'));
}
/** Hide the tooltip. On touch only a press does (`byPress`): the emulated hover's mouseout fires when the row it points at moves. */
export function hideTip(doc, byPress) {
  if (touching(doc) && !byPress) return;
  const el = doc.querySelector('.hw-tip');
  if (el) el.classList.remove('is-on');
}

/** Put the tooltip away when what it points at has gone: its window closing (the hotkey fires no mouseout: a Raw Shrimp tip stood over the World
    through mouse moves and a hunt start, designer re-read 2026-11-11) or its row no longer drawn. The shell calls it after every window change. */
export function hideTipIfGone(doc) {
  if (!tipFor) return;
  if (tipFor.isConnected && !(tipFor.closest && tipFor.closest('.is-leaving'))) return;
  tipFor = null;
  const el = doc.querySelector('.hw-tip');
  if (el) el.classList.remove('is-on');
}
