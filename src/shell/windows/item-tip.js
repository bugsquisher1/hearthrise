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
import { itemLevelOf } from '../../core/hunt/danger.js';
import { TEMPER_STEPS } from '../../data/temper.js';
import { itemName, itemIconHtml, glyphSvg } from '../widgets/bits.js';
import { kindWords, sourcesOf, useLinesOf, flavourOf, needOf, saleWords, groundEdgeWords, possiblePerksOf, signatureRuleOf, signatureSourceOf } from '../item-lore.js';
import { t } from '../../render/player-text.js';
import { statLines, compare } from '../bag-model.js';
import { standingOf } from '../item-standing.js';
import { traitRules, pieceName, nameWithTraits } from '../piece-words.js';
import { planWords } from '../loot-dispatch.js';
import { pieceWords } from '../../data/armour-weights.js';
import { ITEMS } from '../../data/items.js';
import { JEWEL_PERKS, perkWords } from '../../data/jewelry.js';
import { imbueOfItem, imbueEffect } from '../imbue-words.js';
import { imbueBandOf } from '../../data/imbue-rules.js';
import { useMarkOf } from '../item-use.js';

const GAP = 10;

/**
 * The tooltip's HTML for one item.
 * @param {string} id
 * @param {{qty?:number, bid?:number|null, worn?:string|null, free?:boolean, locked?:boolean, rule?:string|null, offers?:object[], skills?:object, level?:number|null, ground?:string|null, piece?:object|null, equipment?:object|null,
 *   temper?:{itemLevel?:number, rank:number, seated?:boolean}|null, imbue?:{name:string, msLeft:number}|null, glyphs?:object|null}} o
 *   glyphs: window.HR_GLYPHS (showTip passes the page's), for the use banner's, the coin's and the lock's glyphs
 *   ground: the hunt id of the hero's ground (widgets/first-target.js heroGroundOf), for the line on what the piece does there
 *   piece: the bag's piece row when it holds one (src/shell/item-standing.js), for its step: a Rare or Signature names it. Its value
 *     line is the piece's own `sell` (src/session/piece-sections.js), never `bid`, which prices a plain stack of its base
 */
export function tipHtml(id, o) {
  const opt = o || {};
  /* a Rare or Signature piece's name in its frame's colour, its step named after the kind (src/shell/item-standing.js) */
  const std = standingOf(opt.piece || id);
  /* (lane/cloud-signatures-drop) a Signature piece is named for its Signature, never its base (the found line names it so) */
  /* THE CARD'S HEAD (Tyler 2026-12-20: "all of the item hovers are superrrrr plain"): the item's own icon in a sunk well beside its name and kind,
     then what it is mainly for as a banner in its use's colour (src/shell/item-use.js), then its flavour */
  const g = opt.glyphs || null;
  const tp = opt.temper, it = ITEMS[id], gear = !!it && !!it.slot && it.slot !== 'ammo';
  const il = (tp && Number.isInteger(tp.itemLevel) ? tp.itemLevel : gear ? itemLevelOf(it) : 0) + (tp && tp.seated ? tp.rank * TEMPER_STEPS.ilPerRank : 0);
  /* gear's item Level stands in the head's corner, the one number a player compares pieces by */
  const ilHead = gear && il && (tp || !opt.piece) ? '<span class="hw-tip-il"><small>' + esc(t('item.item_level')) + '</small><b>' + esc(whole(il)) + '</b></span>' : '';
  let h = '<div class="hw-tip-head"><span class="hw-tip-ico">' + itemIconHtml(g, opt.piece || id) + '</span><span class="hw-tip-title">'
    + '<b class="hw-tip-name' + (std ? ' is-' + std : '') + '">' + esc(std === 'signature' && opt.piece ? pieceName(opt.piece) : itemName(id)) + '</b>'
    + '<span class="hw-tip-kind">' + esc(kindWords(id, opt.piece)) + '</span></span>' + ilHead + '</div>';
  const mark = useMarkOf(id);
  if (mark) h += '<div class="hw-tip-use" data-use="' + mark.key + '">' + glyphSvg(g, mark.glyph, 'hs-glyph hw-tip-use-glyph')
    + '<b class="hw-tip-use-name">' + esc(mark.label) + '</b><span class="hw-tip-use-words">' + esc(mark.words) + '</span></div>';
  const fl = flavourOf(id);
  if (fl) h += '<i class="hw-tip-flavour">' + esc(fl) + '</i>';
  /* a Signature is its one fixed rule: the tooltip names it under the kind line (visual read 2026-11-26: it named none) */
  const rule = signatureRuleOf(id, opt.piece);
  if (rule) h += '<p class="hw-tip-line hw-tip-rule"><small>' + esc(t('item.sig_rule')) + '</small>' + esc(rule) + '</p>';
  /* (lane/cloud-signatures-drop) one Signature plays a hero, the first put on (SIGNATURE_RULES.perHero, hr_worn_signature_of) */
  if (rule) h += '<p class="hw-tip-line"><small>' + esc(t('item.sig_limit')) + '</small>' + esc(t('item.sig_one')) + '</p>';
  /* a Rare's Traits, each at its rank with what it does there (visual read 2026-12-05, lane/traits-live: the card said "Rare" and never
     which Trait, so a player could not tell what the piece was for); a plain item that always carries one (a Tower weapon) the same */
  for (const tr of traitRules(opt.piece || id)) h += '<p class="hw-tip-line hw-tip-trait"><small>' + esc(tr.head) + '</small>' + esc(tr.text) + '</p>';
  /* a made imbuement: what it does for THIS hero, its card's {pct} at its band (shell/imbue-words.js, 21 11.6.3) */
  const imb = imbueOfItem(id);
  const eff = imb ? imbueEffect(imb, imbueBandOf(imb), opt.level) : '';
  if (eff) h += '<p class="hw-tip-line hw-tip-rule"><small>' + esc(t('item.imbue_effect')) + '</small>' + esc(eff) + '</p>';
  /* WHAT THE SMITH AND THE IMBUE GAVE (fast-forward playtest 2026-12-06 B: paid, then shown nowhere): a piece's item Level, a worn slot's
     with its seated Temper ranks (src/data/temper.js: +ilPerRank a rank on what the slot wears), the slot's Temper and its imbuement's hunted
     time left, every number the server's (`temper`, `imbue`: item-sections.js temperStepsOf, imbuesOf for that slot; the doll hands them).
     Gear only: ammo is a supply, its row's Level no item Level. A rank reads against the five a slot can hold. */
  const tl = (k, v) => '<p class="hw-tip-line"><small>' + esc(t(k)) + '</small>' + esc(v) + '</p>';
  if (tp && tp.rank) h += tl('item.temper', t(tp.seated ? 'item.temper_of' : 'item.temper_unseated', { rank: tp.rank, cap: TEMPER_STEPS.ranks }));
  if (opt.imbue) h += tl('item.imbued', t('item.imbue_left', { name: opt.imbue.name, left: hoursWords(opt.imbue.msLeft) }));
  /* The ladder's numbers and the piece's own attribute (a resistance, a bane) in the engine's numbers, one list (designer re-read 2026-11-11:
     the Bramble Blade's tip said only +2/+2; its bane was a line of its own until lane/a-compare-lines put it with the stats and the compare). */
  const stats = statLines(id);
  if (stats.length) h += '<dl class="hw-tip-stats">' + stats.map((s) => '<dt>' + esc(s.label) + '</dt><dd>' + esc(s.text) + '</dd>').join('') + '</dl>';
  /* A crafted piece's perks (src/data/jewelry.js), each in what a player sees; each counts once on a hero, however many pieces carry it. */
  const perks = ITEMS[id] && ITEMS[id].jewelPerks ? Object.entries(ITEMS[id].jewelPerks) : [];
  if (perks.length) h += '<dl class="hw-tip-stats hw-tip-perks">' + perks.map(([p, pm]) => '<dt>' + esc(JEWEL_PERKS[p] ? JEWEL_PERKS[p].name : p) + '</dt><dd>' + esc(perkWords(p, pm)) + '</dd>').join('') + '</dl>'
    + '<p class="hw-tip-line"><small>' + t('panes.perks') + '</small>' + t('panes.no_stacking_across_pieces') + '</p>';
  /* a plain crafted piece: the perks a gem set in it at its bench can add (item-lore.js possiblePerksOf) */
  const may = possiblePerksOf(id);
  if (may.length) h += '<p class="hw-tip-line"><small>' + esc(t('item.perks_possible')) + '</small>' + esc(may.join(', ')) + '</p>';
  /* ON THIS GROUND (lane/a-honest-lines): a unique that reads worse than the ladder's piece can still win where the hero hunts, by its
     bane or its resistance against the monsters there. Nothing when it does nothing special there, or no ground is known. */
  const edge = groundEdgeWords(id, opt.ground);
  if (edge) h += '<p class="hw-tip-line hw-tip-ground"><small>' + esc(edge.ground) + '</small>' + esc(edge.lines.join('. ')) + '</p>';
  if (stats.length && opt.worn !== undefined) {
    if (opt.worn === id) h += '<p class="hw-tip-cmp">' + t(opt.free ? 'bag.same_stats' : 'panes.equipped') + '</p>';   // `free`: a Rare in the bag on the worn piece's base
    else {
      /* ONE BLOCK, so the short screen's two columns (windows.css .hw-tip > *: break-inside avoid) never leave "vs Iron Sword:" at the foot
         of one column and its lines at the head of the next (a Bramble Blade's tip at 922x423 did, once its bane joined the list). */
      const d = compare(id, opt.worn, Number.isInteger(opt.level) && opt.equipment ? { level: opt.level, equipment: opt.equipment } : null);
      /* the worn side named with a named piece's Trait and rank (a Tower weapon), the Trait a swap gives up */
      h += '<div class="hw-tip-vs"><p class="hw-tip-cmp">' + (opt.worn ? t('panes.vs', { worn: esc(nameWithTraits(opt.worn)) }) : t('panes.vs_empty_slot')) + ':</p>';
      h += (d.length ? '<ul class="hw-tip-delta">' + d.map((x) => '<li class="' + (x.delta > 0 ? 'is-gain' : 'is-loss') + '">' + esc(x.text + ' ' + x.label) + '</li>').join('') + '</ul>'
        : '<p class="hw-tip-cmp">' + t('panes.no_change') + '</p>') + '</div>';
    }
  }
  /* what its weight gives (Tyler 2026-10-25: players did not know heavy, medium and light differ) */
  const wt = pieceWords(id);
  if (wt) h += '<p class="hw-tip-line hw-tip-weight"><small>' + esc(wt.head) + '</small>' + esc(wt.text) + '</p>';
  const need = needOf(id, opt.skills, opt.level);
  if (need) h += '<p class="hw-tip-need' + (need.short ? ' is-short' : '') + '">' + esc(need.text) + '</p>';
  /* a Signature piece comes from its own home, not its base's drops (item-lore.js signatureSourceOf) */
  const sigFrom = std === 'signature' ? signatureSourceOf(opt.piece) : '';
  const src = sigFrom ? [sigFrom] : sourcesOf(id, opt.offers);
  if (src.length) h += '<p class="hw-tip-line"><small>' + t('panes.comes_from') + '</small>' + esc(src.join('. ')) + '</p>';
  /* what else spends it: the banner's own use is left out, so the card never says it twice */
  const said = (l) => !!mark && (l.use === mark.key || (mark.key === 'craft' && l.use === 'craft:' + mark.trade));
  const uses = useLinesOf(id).filter((l) => !said(l)).map((l) => l.text);
  if (uses.length) h += '<p class="hw-tip-line"><small>' + (mark ? t('item.also_used_for') : t('panes.used_for')) + '</small>' + esc(uses.join('. ')) + '</p>';
  /* The server's bid, for what the bag holds. No bid: the row says who won't buy it; the shop bids only on bag stacks, so an
     item the bag doesn't hold (a Buy row) just has no value line. A Trait piece is priced as ITSELF: the server's `sell`, what
     hr_piece_sell pays and the doll's Sell press sends, never the bid on a plain stack of its base (QA pass 18 P2-6: a Rare's card
     said the shop pays 27 gp while its Sell said 15,109). A piece the store buys none of has no value line. */
  const piece = opt.piece && typeof opt.piece === 'object' ? opt.piece : null;
  const bid = piece ? piece.sell : opt.bid;
  const sale = saleWords(id);
  /* THE FOOT: what it is worth and what happens to it, in a sunk strip under the card (the coin and the lock as glyphs, the plan as its word) */
  let foot = '';
  if (bid !== undefined && bid !== null) {
    foot += '<p class="hw-tip-worth">' + glyphSvg(g, 'uiCoinStack', 'hs-glyph hw-tip-coin') + '<span>' + esc(t('panes.the_shop_pays', { bid: gold(bid), gold: piece ? '' : ' ' + t('panes.each', { gold: opt.qty > 1 ? t('panes.for', { bid: gold(bid * opt.qty), qty: whole(opt.qty) }) : '' }) })) + '</span></p>';
  }
  if (sale) foot += '<p class="hw-tip-line"><small>' + (bid === undefined || bid === null ? t('panes.value') : t('panes.market')) + '</small>' + esc(sale) + '</p>';
  if (opt.locked) foot += '<p class="hw-tip-lock">' + glyphSvg(g, 'uiLock', 'hs-glyph hw-tip-coin') + '<span>' + t('panes.bulk_sales_never_take_it') + '</span></p>';
  if (opt.rule) foot += '<p class="hw-tip-plan"><small>' + (opt.rule === 'ignore' ? t('panes.on_pickup') : t('panes.loot_plan')) + '</small><b>' + esc(planWords(opt.rule)) + '</b></p>';
  if (foot) h += '<div class="hw-tip-foot">' + foot + '</div>';
  return h;
}

/* TOUCH (panel 2026-11-01: a tapped Bones' tooltip lay over Burn all; a card showed in the Shop with no tap at all): the
   browser's emulated hover shows a tip only for the item just pressed, beside the sheet and never on it (the anchor
   below is the sheet), it takes no press (windows.css), and the next press anywhere puts it away. */
let pressed = null, tipFor = null;
const touching = (doc) => !!doc.documentElement && doc.documentElement.classList.contains('is-touch');
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('pointerdown', (e) => { pressed = e.target; if (touching(document) && !(tipFor && tipFor.contains(pressed))) hideTip(document, true); }, true);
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
  const touch = touching(doc);
  if (touch && !(pressed && anchor.contains(pressed))) return;
  tipFor = anchor;
  const el = tipEl(doc);
  const key = id + '|' + JSON.stringify(Object.assign({}, o, { skills: undefined, offers: undefined, glyphs: undefined }));
  if (el.getAttribute('data-for') !== key) { el.innerHTML = tipHtml(id, Object.assign({ glyphs: (doc.defaultView && doc.defaultView.HR_GLYPHS) || null }, o)); el.setAttribute('data-for', key); }
  el.classList.add('is-on');
  const view = doc.defaultView;
  const r = ((touch && anchor.closest('.hs-win')) || anchor).getBoundingClientRect();
  const w = el.offsetWidth, h = el.offsetHeight;
  /* BESIDE ITS WINDOW, NEVER OVER IT (Tyler 2026-12-19: "I still can't click into my inventory"): the card of a hovered item lay over the
     worn gear and half the bag. Left of the window where it fits, else right of it, else beside the item as before. */
  const win = anchor.closest('.hs-win'), b = win && !touch ? win.getBoundingClientRect() : null;
  let x = b && b.left - w - GAP >= 4 ? b.left - w - GAP : b && b.right + GAP + w <= view.innerWidth - 4 ? b.right + GAP : r.left - w - GAP;
  if (x < 4) x = touch ? 4 : r.right + GAP;
  if (x + w > view.innerWidth - 4) x = Math.max(4, view.innerWidth - w - 4);
  const y = Math.max(4, Math.min(view.innerHeight - h - 4, r.top));
  el.style.left = Math.round(x) + 'px';
  el.style.top = Math.round(y) + 'px';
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
