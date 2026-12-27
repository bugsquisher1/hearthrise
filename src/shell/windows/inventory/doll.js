// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/doll.js — THE PAPER DOLL: THE INVENTORY'S EQUIPMENT COLUMN.
//
// The left-hand half of the Inventory (index.js). The worn slots stand in the
// shape of a body, three across and five down, each a small 36 px pocket with
// the piece's 32 px icon at ×1 (a Rare or Signature in its standout frame; an empty slot shows its
// ghost glyph):
//     necklace helmet   cape
//     weapon   body     offhand
//     ring     legs     ring
//     gloves   boots    earrings
//     ammo     belt
// A slot press opens its line under the window: what is worn there (Unequip)
// and every bag stack that fits it with the change against the worn piece, best
// first (Equip). A bag stack dragged onto a slot wears it; a worn piece dragged
// onto the grid takes it off. Hovering shows the compare tooltip. Each is ONE
// `equip` intent; the doll changes only when the re-read envelope replaces
// `equipment`.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../../../data/items.js';
import { EQUIP_SLOT_META, expandItemSlot } from '../../../data/gathering.js';
import { bagOf, skillsOf, shopOf, equipmentOf, temperStepsOf, imbuesOf } from '../../../session/item-sections.js';
import { barAbilities } from '../../../session/hunt-sections.js';
import { wornWeights, weightSentence, WEIGHT_ORDER } from '../../../data/armour-weights.js';
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { glyphSvg } from '../../launcher.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { compare, sortFits } from '../../bag-model.js';
import { needOf, ruleWords } from '../../item-lore.js';
import { huntGear, huntWearWhy, wearBlock } from '../../gear-gate.js';
import { REFUSAL_WORDS } from '../../../data/refusal-words.js';
import { huntEquipOf } from '../../../session/hunt-equip-sections.js';
import { storeOffWhy } from '../../storage-model.js';
import { whyLine } from '../../widgets/why-line.js';
import { levelOf } from '../../../session/character-sections.js';
import { equipWord } from './state.js';
import { showHtml, showTip } from '../item-tip.js';
import { pieceDemandOf } from '../../market-demand.js';
import { t } from '../../../render/player-text.js';
import { ironOn, tw } from './iron-words.js';
import { heroGroundOf } from '../../widgets/first-target.js';
import { wornPieceOf, freePiecesOf, storedPiecesOf, piecesOf, pieceById } from '../../../session/piece-sections.js';
import { standingOf } from '../../item-standing.js';
import { pieceName, traitWords, traitRules, foundWords, standingWord, nameWithTraits } from '../../piece-words.js';
import { gold } from '../../../render/format.js';
import { pieceGoesOn } from '../../piece-suits.js';
import { bestHero } from '../../item-verdicts.js';
import { breakParts } from '../../../core/break-down.js';
import { tradingShut } from '../market-door.js';
/* the Imbue block, the Carry over page and a Rare's Give load when a line can show them (slot-doors.js) */
import { linkHtml, targetOf } from '../../goto.js';
import { SHELL_WINDOWS } from '../../../data/shell-windows.js';
import { upgrades } from '../../../core/signature-upgrade.js';
import { patchCarry, rerollLineHtml, patchReroll, imbueLineHtml, patchImbueLine, giveHtml, patchGive } from './slot-doors.js';

/* Body order, row by row: [slot, label, empty glyph]. */
export const DOLL = Object.freeze([
  ['necklace', t('satchel.necklace'), 'uiAmulet'], ['helmet', t('satchel.helmet'), 'uiHelm'], ['cape', t('satchel.cape'), 'uiCape'],
  ['weapon', t('satchel.weapon'), 'uiSword'], ['body', t('satchel.body'), 'uiBody'], ['shield', t('satchel.offhand'), 'uiShield'],
  ['ring1', t('satchel.ring'), 'uiRing'], ['pants', t('satchel.legs'), 'uiLegs'], ['ring2', t('satchel.ring'), 'uiRing'],
  ['gloves', t('satchel.gloves'), 'uiGloves'], ['boots', t('satchel.boots'), 'uiBoots'], ['earrings', t('satchel.earrings'), 'uiGem'],
  ['ammo', t('satchel.ammo'), 'uiArrow'], ['belt', t('satchel.belt'), 'uiBar'],
]);
const SLOT_LABEL = new Map(DOLL.map(([s, l]) => [s, l]));
export const DRAG_WORN = 'application/x-hearthrise-worn';

/** Does item `id` go in equip slot `slot`? */
export function fitsSlot(id, slot) {
  return !!(ITEMS[id] && ITEMS[id].slot && expandItemSlot(ITEMS[id].slot).includes(slot));
}

/** The doll column's skeleton. */
export function dollHtml(g) {
  const slot = ([id, label, glyph]) => '<button type="button" class="hw-slot is-empty" data-hs-act="slot" data-slot="' + id + '" draggable="false" aria-label="' + esc(label) + '" title="' + esc(label) + '">'
    + '<span class="hw-ico"></span><span class="hw-ghost">' + glyphSvg(g, glyph) + '</span></button>';
  return '<div class="hw-doll" role="group" aria-label="' + t('satchel.worn') + '">' + DOLL.map(slot).join('') + '</div>';
}

/* EVERY WORN SLOT IN VIEW (Tyler 2026-11-17: "the Inventory screen is still clunky, why am i scrolling to see my belt/ammo
   slots?"). The doll never scrolls: its column runs from the toolbar to the window's foot beside the bag (index.js), and where
   the window cannot grow tall enough for its own wells (windows.css: 52 px from 1280 wide) they step down, 2 px at a time, to
   what that column holds, never under DOLL_WELL_MIN (the 32 px icon at x1 and its rim). A phone's sheet keeps its 36 px wells;
   its doll stands beside the toolbar instead (windows.css). */
const DOLL_WELL_MIN = 36;
const DOLL_ROWS = Math.ceil(DOLL.length / 3);

/** The largest even well, in px, whose doll stands `room` px tall with `gap` between its rows and `pad` round them; never under
    DOLL_WELL_MIN. Pure. */
function dollWell(room, gap, pad) {
  const w = Math.floor((room - 2 * pad - (DOLL_ROWS - 1) * gap) / DOLL_ROWS);
  return Math.max(DOLL_WELL_MIN, w - (w % 2));
}

/** The least height the doll stands at: its wells at DOLL_WELL_MIN with its own gaps and rim (index.js placeFoot reads it). */
export function dollLeast(doll, view) {
  const cs = view.getComputedStyle(doll);
  return 2 * (parseFloat(cs.paddingTop) || 0) + DOLL_ROWS * DOLL_WELL_MIN + (DOLL_ROWS - 1) * (parseFloat(cs.rowGap) || 0);
}

const FIT = '--hw-doll-fit';
const FIT_SIG = new WeakMap();
/** Fit the doll's wells to its column (above): measured at its own wells, capped only when they would not show whole. Runs when
    the window's box or the screen changes, so a still window writes nothing. Display only. */
export function fitDoll(root, phone) {
  const doll = root.querySelector('.hw-doll'), cols = root.querySelector('.hw-inv-cols'), frame = root.closest('.hs-win');
  const view = root.ownerDocument.defaultView;
  if (!doll || !cols || !frame || !view) return;
  const sig = () => [phone, view.innerWidth, view.innerHeight, frame.style.maxHeight, frame.offsetHeight, cols.clientHeight, doll.offsetHeight].join('|');
  if (FIT_SIG.get(root) === sig()) return;
  if (doll.style.getPropertyValue(FIT)) doll.style.removeProperty(FIT);
  const room = cols.clientHeight;
  if (!phone && doll.offsetHeight > room + 0.5) {
    const cs = view.getComputedStyle(doll);
    doll.style.setProperty(FIT, dollWell(room, parseFloat(cs.rowGap) || 0, parseFloat(cs.paddingTop) || 0) + 'px');
  }
  FIT_SIG.set(root, sig());
}

/** The worn-weight line's skeleton (beside the doll, under the bag); its hover says what each weight does. */
export function weightsHtml() {
  return '<p class="hw-weights" title="' + esc(WEIGHT_ORDER.map(weightSentence).join(' ')) + '"><small>' + t('satchel.armor_worn') + '</small>'
    + WEIGHT_ORDER.map((w) => '<span data-weight="' + w + '"></span>').join('') + '</p>';
}

/** Patch the worn-weight line from the server's `equipment` (hidden until the server has sent it). */
export function patchWeights(root, st) {
  const p = root.querySelector('.hw-weights');
  const eq = equipmentOf(st.cs);
  cls(p, 'is-on', !!eq);
  if (eq) for (const x of wornWeights(eq)) text(p.querySelector('[data-weight="' + x.w + '"]'), x.text);
}

/** The open slot's line's skeleton (under both columns). */
export function slotLineHtml() {
  return '<div class="hw-slotline"><h3 class="hw-slothead"></h3>'
    + '<div class="hw-worn"><span class="hw-ico"></span><span class="hw-worn-name"></span><button type="button" class="hh-tool" data-hs-act="unequip">' + t('controls.unequip') + '</button><button type="button" class="hh-tool hw-worn-reroll" data-hs-act="reroll-piece" hidden>' + t('bag.reroll') + '</button></div>'
    + '<p class="hw-why hw-slot-why" role="status" aria-live="polite"></p>'
    /* the imbuement the slot wears and the ones the account holds for it, each with Imbue (imbue-line.js; dark until the server sends
       `imbues`), under the line its answers and its replace question are said on, so the question stands right over the press */
    + imbueLineHtml()
    /* the account's free Trait pieces that fit this slot (the server's `pieces` section): Wear, or Sell at the store's price. FIRST, over the
       bag's stacks (blind playthrough 2026-12-13, C2-F7: a Rare staff sat under seven Practice weapons) */
    + '<ul class="hw-fits hw-piece-fits"></ul>' + rerollLineHtml()
    + '<ul class="hw-fits hw-bag-fits"></ul><p class="hh-empty hw-nofit">' + t('satchel.nothing_in_bag_fits_here') + '</p>'
    /* ...and where to get one (2026-12-24: the line was a dead end) */
    + '<p class="hh-empty hw-nofit-go">' + ['shop', 'storage', 'market'].map((kind) => linkHtml(SHELL_WINDOWS.find((w) => w.id === kind).label, targetOf({ kind }))).join(' · ') + '</p></div>';
}

/** A FIT ROW'S CHANGE AGAINST THE WORN PIECE, as markup: each stat it moves (bag-model.js compare), a gain or a loss; with none, "Same as worn"
    for the very piece worn there (blind playthrough 2026-12-13, C1-F18: a copy of the worn piece read only Equip), else "No change". A Rare's
    row (`traits`: its Traits' words) says the same change and then its Traits (C1-F19: a Rare row named its Trait and no stat). Pure. */
export function fitDeltaHtml(delta, same, traits) {
  const moves = delta.map((d) => '<span class="' + (d.delta > 0 ? 'is-gain' : 'is-loss') + '">' + esc(d.text + ' ' + d.label) + '</span>').join(', ');
  if (traits) return (moves || esc(t(same ? 'bag.same_stats' : 'bag.no_change'))) + ' · ' + esc(traits);
  return moves || esc(t(same ? 'bag.same_as_worn' : 'bag.no_change'));
}

/** WHY A BAG FIT ROW'S EQUIP IS OFF, or '' (it may go): a copy of the very piece worn there changes nothing (C1-F18: its Equip read live),
    then an unmet need, the line's lock and the hunt's rule, each already in words. Pure. */
export function fitOffWhy(o) {
  return o.copy ? t('bag.same_as_worn') : o.need || o.lockWhy || o.rule || '';
}

/* Bag stacks that fit an equip slot, best first by the change against what is worn (bag-model.js sortFits: a weapon by its gain in the
   style it fights in, the hero's own style first). `on`: the Rare worn in the slot, or null. */
export function fitsFor(slot, bag, eq, level, on = null) {
  const hero = Number.isInteger(level) ? { level, equipment: eq } : null;
  const fits = sortFits(slot, bag.filter((r) => fitsSlot(r.id, slot)).map((r) => ({ id: r.id, qty: r.qty, delta: compare(r.id, eq[slot] || null, null, { worn: on }) })), eq[slot] || null);
  /* each row says the Max health and Max mana the swap moves too (QA pass 9 F2: the tooltip said it, the doll's list did not); the order stays the
     gear's own stats, as a hundred health is not a hundred armor */
  return fits.map((f) => ({ ...f, delta: compare(f.id, eq[slot] || null, hero, { worn: on }) }));
}

/* "Going on: Rare Iron Helm": a piece on its way in a hunt (hunt-equip-sections.js), a Trait piece by its own name */
function goingWords(cs, way) {
  const p = pieceById(cs, way.piece);
  return t('bag.hunt_going_on', { item: p ? standingWord(p) + ' ' + pieceName(p) : itemName(way.item) });
}

/* a standing and the kit's gem for it (iron-item.js pieceGem) */
const GEMS = Object.freeze([['rare', 'r-rare'], ['very_rare', 'r-epic'], ['hearthforged', 'r-legendary'], ['signature', 'r-unique']]);

/** Patch the worn slots from the server's `equipment`. A slot with a choice Equip upgrades leaves to the player (upgrade-plan.js `choices`) carries a
    small mark and says so: the line under the bag names the pieces, the mark says where they go. */
export function patchDoll(root, st, ctx) {
  const { eq, sc } = st;
  const choose = new Set(((st.upgrade && st.upgrade.choices) || []).map((c) => c.slot));
  const going = new Map(huntEquipOf(st.cs).map((p) => [p.slot, p]));
  for (const b of root.querySelectorAll('.hw-doll .hw-slot')) {
    const s = b.getAttribute('data-slot');
    const id = eq[s] || '';
    /* a Trait piece worn here draws in its standout frame (the server's `pieces` row; item-standing.js) */
    const piece = id ? wornPieceOf(st.cs, s) : null;
    /* in a hunt, the piece on its way stands in its slot, faded, until it goes on: it has left the bag, and an empty slot read as lost (Tyler 2026-12-19) */
    const way = going.get(s), coming = way && way.item, comes = (way && pieceById(st.cs, way.piece)) || coming;
    if (b.getAttribute('data-item') !== id || b.getAttribute('data-piece') !== (piece ? piece.id : null) || b.getAttribute('data-coming') !== (coming || null)) {
      attr(b, 'data-coming', coming || null);
      attr(b, 'data-item', id);
      attr(b, 'data-piece', piece ? piece.id : null);
      b.querySelector('.hw-ico').innerHTML = coming || id ? itemIconHtml(ctx.glyphs, comes || piece || id) : '';
      attr(b, 'draggable', id ? 'true' : 'false');
    }
    cls(b, 'is-empty', !id && !coming);
    /* what is drawn here carries its gem, as its square in the bag does (?ui=iron: the kit's .ik-sock.r-*; its rim never says it) */
    const drawn = comes || piece || id, std = drawn ? standingOf(drawn) : null;
    for (const [is, gem] of GEMS) cls(b, gem, std === is);
    cls(b, 'is-open', sc.slot === s);
    cls(b, 'is-choice', choose.has(s));
    const waits = choose.has(s) ? t('bag.slot_choice') : '';
    /* The slot an equip is changing, from the press to the server's envelope (actions.js wear), or, in a hunt, until the piece the
       server holds on its way goes on (the `hunt_equip` section: it left the bag at the press and goes on at the seed horizon). */
    const busy = (!!sc.wearing && sc.wearing.slots.includes(s)) || way !== undefined;
    cls(b, 'is-wearing', busy);
    attr(b, 'aria-busy', busy ? 'true' : null);
    /* a piece or a named piece (a Tower weapon: item-standing.js) says its step after its name */
    const step = piece ? standingWord(piece) : id ? standingWord(id) : '';
    attr(b, 'aria-label', SLOT_LABEL.get(s) + ': ' + (piece ? pieceName(piece) : id ? itemName(id) : t('satchel.slot_empty')) + (step ? ', ' + step : '')
      + (waits && '. ' + waits) + (coming ? '. ' + goingWords(st.cs, way) : ''));
    attr(b, 'title', coming ? goingWords(st.cs, way) : ironOn() ? waits || null : SLOT_LABEL.get(s) + (waits && ' · ' + waits));   // the new screen's card names the slot (dollTip)
  }
}

/** Patch the open slot's line: what is worn there, and what in the bag fits. */
export function patchSlotLine(root, st, ctx) {
  const { eq, sc } = st;
  const line = root.querySelector('.hw-slotline');
  cls(line, 'is-on', !!sc.slot);
  if (!sc.slot) { patchCarry(root, st, ctx, { pieces: [] }); return; }
  const worn = eq[sc.slot] || null;
  const wornPiece = worn ? wornPieceOf(st.cs, sc.slot) : null;
  text(line.querySelector('.hw-slothead'), SLOT_LABEL.get(sc.slot) || (EQUIP_SLOT_META[sc.slot] && EQUIP_SLOT_META[sc.slot].label) || sc.slot);
  const wr = line.querySelector('.hw-worn');
  cls(wr, 'is-on', !!worn);
  if (wr.getAttribute('data-item') !== (worn || '') || wr.getAttribute('data-piece') !== (wornPiece ? wornPiece.id : null)) {
    attr(wr, 'data-item', worn || ''); attr(wr, 'data-piece', wornPiece ? wornPiece.id : null);
    wr.querySelector('.hw-ico').innerHTML = worn ? itemIconHtml(ctx.glyphs, wornPiece || worn) : '';
  }
  /* a worn piece reads as itself: its name and its Traits (Unequip frees it to the account's pieces, never a plain copy: 1072); a worn
     plain item that always carries a Trait (a Tower weapon) names it the same way */
  const wornIs = wornPiece || worn;
  text(wr.querySelector('.hw-worn-name'), wornIs ? nameWithTraits(wornIs) : '');
  /* IN A HUNT (Tyler 2026-12-06) each press stands by the hunt's rules (gear-gate.js huntWearWhy: armor
     freely, the weapon only for one of its type, nothing off alone): an off one says its rule, a Rare's too (Tyler 2026-12-21). Else the line
     holds its last press's answer. */
  const hunt = huntGear(st.cs);
  const lockWhy = hunt ? REFUSAL_WORDS.hunt_open : '';
  const offWhy = hunt && worn ? huntWearWhy(st.cs, sc.slot, null) : '';
  prop(wr.querySelector('button'), 'disabled', sc.pending || !worn || !!offWhy);
  attr(wr.querySelector('button'), 'data-off-why', offWhy || null);
  /* the Rare worn here: its Reroll, the panel under the line (reroll.js); in a hunt the panel says why it waits */
  const wornReroll = wr.querySelector('.hw-worn-reroll');
  prop(wornReroll, 'hidden', !rerolls(wornPiece));
  patchRerollPress(wornReroll, sc, wornPiece ? wornPiece.id : null);
  const said = sc.msgAt === 'slot' && !!sc.msg;
  const way = huntEquipOf(st.cs).find((p) => p.slot === sc.slot && p.item);
  whyLine(line.querySelector('.hw-slot-why'), said ? sc.msg : offWhy || (way ? goingWords(st.cs, way) : ''), said);
  const skills = skillsOf(st.cs);
  const lv = levelOf(st.cs);
  const fits = fitsFor(sc.slot, bagOf(st.cs) || [], eq, lv ? lv.level : null, wornPieceOf(st.cs, sc.slot));
  /* its own name: the Imbue block's and the Rares' lists stand over it and are .hw-fits too (first session 2026-12-17: no slot listed the bag's pieces) */
  rows(line.querySelector('.hw-bag-fits'), fits, {
    key: (f) => f.id,
    build: (f) => element(ctx.doc, '<li class="hw-fit" data-hs-act="fit-row" data-item="' + esc(f.id) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, f.id) + '</span>'
      + '<span class="hw-fit-name"><b>' + esc(nameWithTraits(f.id)) + '</b><small class="hw-fit-delta"></small><small class="hw-fit-need"></small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="wear" data-item="' + esc(f.id) + '">' + t('controls.equip') + '</button></li>'),
    patch: (li, f) => {
      const dl = li.querySelector('.hw-fit-delta');
      const html = fitDeltaHtml(f.delta, f.id === worn, '');
      if (dl.getAttribute('data-sig') !== html) { attr(dl, 'data-sig', html); dl.innerHTML = html; }
      /* a requirement the server's numbers say is unmet: the row says it, and its Equip is off */
      const need = needOf(f.id, skills, lv ? lv.level : null);
      const short = !!need && need.short;
      /* in a hunt, the hunt's rule for this piece in this slot (another weapon type, a role change, less max health or mana) */
      const rule = hunt ? huntWearWhy(st.cs, sc.slot, f.id) : '';
      text(li.querySelector('.hw-fit-need'), short ? need.text : rule);
      text(li.querySelector('button'), equipWord(sc, sc.slot, f.id));
      const off = fitOffWhy({ copy: f.id === worn, need: short ? need.text : '', rule });
      prop(li.querySelector('button'), 'disabled', sc.pending || !!off);
      attr(li.querySelector('button'), 'data-off-why', off || null);
    },
  });
  /* a Trait piece goes on in a hunt by the hunt's rules, as the bag's do; Break down, Carry over and Reroll wait for town (`away`) */
  const pieces = patchPieceFits(line, st, ctx, { hunt, away: hunt ? lockWhy : null, skills, level: lv ? lv.level : null, eq });
  patchCarry(root, st, ctx, { locked: hunt, lockWhy, pieces, needOf: (id) => needOf(id, skills, lv ? lv.level : null) });
  patchReroll(line, st, ctx, { locked: hunt, lockWhy });
  for (const p of line.querySelectorAll('.hw-nofit, .hw-nofit-go')) cls(p, 'is-on', !fits.length && !pieces.length);
  patchImbueLine(line, st, ctx);
}

/** The equip slot a piece's base goes in first (a ring's: the first ring), or null. */
export function pieceSlotOf(p) {
  const it = p ? ITEMS[p.base] : null;
  return it && it.slot ? expandItemSlot(it.slot)[0] || null : null;
}

/** The strip of the account's free Trait pieces under the bag (hidden while the server sends none): a press opens the piece's slot line. */
export function pieceStripHtml() {
  return '<div class="hw-piece-strip" hidden><small>' + t('bag.piece_strip') + '</small><span class="hw-piece-icons"></span></div>';
}

/** Patch the strip from the server's `pieces` section. */
export function patchPieceStrip(root, st, ctx) {
  const strip = root.querySelector('.hw-piece-strip');
  const { list, n } = stackPieces(piecesOf(st.cs) ? freePiecesOf(st.cs) : []);
  prop(strip, 'hidden', !list.length);
  rows(strip.querySelector('.hw-piece-icons'), list, {
    key: (p) => p.id,
    build: (p) => element(ctx.doc, '<button type="button" class="hw-slot" data-hs-act="piece-open" data-piece="' + esc(p.id) + '"><span class="hw-ico">'
      + itemIconHtml(ctx.glyphs, p) + '</span><b class="hw-count"></b></button>'),
    patch: (el, p) => {
      /* the name, then each Trait with what it does (traitRules): the strip is icons only, so its words carry the rule */
      const words = [standingWord(p) + ' ' + pieceName(p) + timesOf(n, p), ...traitRules(p).map((r) => r.head + ': ' + r.text)].join(' · ');
      text(el.querySelector('.hw-count'), n.get(p.id) > 1 ? String(n.get(p.id)) : '');
      attr(el, 'title', words);
      attr(el, 'aria-label', words);
      cls(el, 'is-open', !!st.sc.slot && st.sc.slot === pieceSlotOf(p));
    },
  });
}

/** IDENTICAL RARES STAND AS ONE ROW: free pieces alike in base, step, Traits, item Level, price and lock, counted; a press acts on the newest.
    { list: the first of each kind, n: Map(id -> count), of: Map(id -> its pieces) }. Pure. */
export function stackPieces(pieces) {
  const first = new Map(), n = new Map(), of = new Map(), list = [];
  for (const p of pieces || []) {
    const k = [p.base, p.rarity, p.signature || '', p.il, p.sell, !!p.locked, (p.traits || []).map((x) => x.id + ':' + x.rank).join()].join('|');
    if (!first.has(k)) { first.set(k, p.id); n.set(p.id, 0); of.set(p.id, []); list.push(p); }
    n.set(first.get(k), n.get(first.get(k)) + 1);
    of.get(first.get(k)).push(p);
  }
  return { list, n, of };
}
/* " ×3" after a stacked piece's name, '' for one */
const timesOf = (n, p) => (n.get(p.id) > 1 ? ' ×' + n.get(p.id) : '');

/* THE PIECES THAT FIT THE OPEN SLOT (1072-piece-verbs.sql): every free Trait piece of the account whose base goes here, each with Equip (ONE
   hr_piece_wear, in a hunt hr_hunt_equip) and Sell at the price the server sent (`sell`; ONE hr_piece_sell after a second press says the price: a Rare is never sold
   unasked). Off while a press is out, a hunt's rule refuses it, the hero's Level is short, the store buys none or the day's sales are spent. And Carry
   over (carry.js): its panel under the line, for the piece. The rows shown. */
/** Does piece `p` offer Carry over? A Signature never does: it is one named piece with its own rule and no Trait to move, and the
    server refuses it (1144-carry-over.sql hr_carry_piece_refusal 'signature'), so the row offers no press it would refuse. Pure. */
export const carriesOver = (p) => !!p && p.rarity !== 'signature' && !(typeof p.signature === 'string' && p.signature);

/** Does piece `p` offer Reroll? A Rare, a Very Rare or a Hearthforged with a Trait (2031-flat-rerolls.sql: the server judges the press). Pure. */
export const rerolls = (p) => !!p && (p.rarity === 'rare' || p.rarity === 'very_rare' || p.rarity === 'hearthforged') && p.traits.length > 0;

/** Break down's press on piece `p` (1408-break-down.sql): what it says, the parts named once asked with whom the piece suits (`name`) or what the
    store pays, and why it is off (`away`: this hero is hunting, whose bag the hunt holds). null for a piece that never breaks (a Signature, a Trait with no home parts). Pure. */
export function breakWords(p, asking, away, name) {
  const parts = carriesOver(p) ? breakParts(p) : null;
  if (!parts) return null;
  if (away) return { text: tw('bag.break_down'), off: away };
  if (!asking) return { text: tw('bag.break_down'), off: null };
  const names = parts.map((x) => t('bag.break_part', { count: x.qty, name: itemName(x.id) })).join(', ');
  return { text: name ? t('bag.break_ask_suit', { name, parts: names }) : t('bag.break_ask', { gold: gold(p.sell || 0), parts: names }), off: null };
}
function patchRerollPress(b, sc, id) {
  attr(b, 'data-piece', id);
  attr(b, 'aria-pressed', !!id && !!sc.reroll && sc.reroll.id === id ? 'true' : 'false');
  prop(b, 'disabled', sc.pending);
}

/* STORAGE FOR A RARE (1512-rare-storage.sql; in town only, 1627-rare-storage-town.sql): Deposit on a free piece's row, Withdraw on a stored one's. Never part of a bulk press. */
const storeHtml = (p) => '<button type="button" class="hh-tool" data-hs-act="store-piece" data-piece="' + esc(p.id) + '">' + t(p.stored ? 'controls.withdraw' : 'controls.deposit') + '</button>';

/* LOCK FOR A RARE (2950-rare-lock.sql): what would take or change it is off while it is locked, and this press unlocks it */
const lockPressHtml = (p) => '<button type="button" class="hh-tool" data-hs-act="lock-piece" data-piece="' + esc(p.id) + '"></button>';

/** A free piece's fit row: its icon in its frame, the name and lines the patch fills, Equip, Deposit, Sell and (not on a Signature) Carry over. Pure. */
export function pieceFitHtml(glyphs, p) {
  /* fit-row: a hover shows the piece's card, its Traits' rules with it (dollTip); a press on the row itself does nothing */
  return '<li class="hw-fit" data-hs-act="fit-row" data-item="' + esc(p.base) + '" data-piece="' + esc(p.id) + '"><span class="hw-ico">' + itemIconHtml(glyphs, p) + '</span>'
    + '<span class="hw-fit-name"><b></b><small class="hw-fit-delta"></small><small class="hw-fit-need"></small><small class="hw-fit-from"></small></span>'
    + '<span class="hw-fit-acts"><button type="button" class="hh-tool" data-hs-act="wear-piece" data-piece="' + esc(p.id) + '">' + t('controls.equip') + '</button>'
    + (p.stored ? '' : '<button type="button" class="hh-tool" data-hs-act="sell-piece" data-piece="' + esc(p.id) + '"></button>')
    + '<button type="button" class="hh-tool" data-hs-act="wear-piece-on" data-piece="' + esc(p.id) + '" hidden></button>'
    + storeHtml(p) + lockPressHtml(p)
    + (p.stored ? '</span></li>' : freeActsHtml(p));
}
/* the presses only a piece out of Storage has */
function freeActsHtml(p) {
  return (carriesOver(p) ? '<button type="button" class="hh-tool" data-hs-act="carry-piece" data-piece="' + esc(p.id) + '">' + t('bag.carry') + '</button>'
    : upgrades(p) ? '<button type="button" class="hh-tool" data-hs-act="carry-piece" data-piece="' + esc(p.id) + '">' + t('bag.sig_upgrade') + '</button>' : '')
    + (rerolls(p) ? '<button type="button" class="hh-tool" data-hs-act="reroll-piece">' + t('bag.reroll') + '</button>' : '')
    + (carriesOver(p) ? '<button type="button" class="hh-tool" data-hs-act="break-piece" data-piece="' + esc(p.id) + '" hidden></button>' : '')
    /* the Weighhouse's Sell on this piece (market-door.js offerForSale, 1271-market-pieces.sql): another player may pay more than the store */
    + '<button type="button" class="hh-tool" data-hs-act="market-piece" data-piece="' + esc(p.id) + '">' + tw('controls.list_on_market') + '</button>'
    + giveHtml() + '</span></li>';
}

/** A piece fit row's two lines: `need`, an unmet need (the Level it asks, the hunt's rule), the red why-line; `from`, where it was
    found, plain, only while nothing stops it (blind newcomer audit v0.3.10: "Item Level 20" read red as a requirement). Pure. */
export function pieceFitLines(p, need, o) {
  const short = !!need && need.short;
  const why = short ? need.text : o && o.locked ? o.lockWhy || '' : '';
  return { need: why, from: why ? '' : foundWords(p) };
}

/** WHO A FREE RARE SUITS, ON ITS ROW (../../piece-suits.js; blind playthrough 2026-12-13: a healer's Rare was sold off the archer's screen): `line`
    "Suits Wenna" before where it was found; `press` "Equip on Wenna", only when that is another hero, off while her hunt's rules refuse it;
    `ask` the Sell press's second words, her name first. `suit`: pieceGoesOn's answer or null; `away`: that hero's hunt refuses it. Pure. */
export function pieceSuitWords(suit, sellGold, away) {
  if (!suit || !suit.name) return { line: '', press: '', off: null, ask: t('bag.piece_sell_ask', { gold: sellGold }) };
  return { line: t('bag.piece_suits', { name: suit.name }), press: suit.mine ? '' : t('bag.piece_wear_on', { name: suit.name }),
    off: !suit.mine && away ? t('bag.piece_suit_hunting', { name: suit.name }) : null, ask: t('bag.piece_sell_ask_suit', { name: suit.name, gold: sellGold }) };
}

/** The hero a free Rare's row names and its "Equip on" press dresses, or null: under the new screens the one Item Details calls Recommended, so the two never
    disagree (review 2026-12-23 H76); on today's, the one piece-suits.js picks. `slot`: the equip slot it goes to, where it is told.
    @returns {{cs: any, name: string, mine: boolean, slot?: string}|null} */
export function suitOf(st, p) {
  const heroes = st.account && typeof st.account.characters === 'function' ? st.account.characters() : [st.cs];
  return ironOn() ? bestHero(p, heroes, st.cs) : pieceGoesOn(heroes, p, st.cs);
}

function patchPieceFits(line, st, ctx, o) {
  const { sc } = st;
  const sec = piecesOf(st.cs);
  const { list, n } = stackPieces(sec ? freePiecesOf(st.cs).concat(ironOn() ? storedPiecesOf(st.cs) : []).filter((p) => fitsSlot(p.base, sc.slot)) : []);
  rows(line.querySelector('.hw-piece-fits'), list, {
    key: (p) => (p.stored ? 'stored:' : '') + p.id,
    build: (p) => element(ctx.doc, pieceFitHtml(ctx.glyphs, p)),
    patch: (li, p) => {
      text(li.querySelector('b'), standingWord(p) + ' ' + pieceName(p) + timesOf(n, p));
      /* its base's change against the worn piece, as a plain row says it, then its Traits, or what its Signature does (fitDeltaHtml) */
      const worn = o.eq[sc.slot] || null;
      const dl = li.querySelector('.hw-fit-delta'), html = fitDeltaHtml(compare(p.base, worn, Number.isInteger(o.level) ? { level: o.level, equipment: o.eq } : null, { piece: p, worn: wornPieceOf(st.cs, sc.slot) }), p.base === worn, traitWords(p) || ruleWords(p, st.cs));
      if (dl.getAttribute('data-sig') !== html) { attr(dl, 'data-sig', html); dl.innerHTML = html; }
      const need = needOf(p.base, o.skills, o.level);
      const short = !!need && need.short;
      /* the Level it asks, or the hunt's rule for it, in the need's red; else where it was found, plain (pieceFitLines) */
      const rule = o.hunt ? huntWearWhy(st.cs, sc.slot, p.base, p.id) : '', off = !!rule;
      const fit = pieceFitLines(p, need, { locked: off, lockWhy: rule });
      text(li.querySelector('.hw-fit-need'), fit.need);
      /* who of the account it suits: said first on the found line, with the press that puts it on them (pieceSuitWords) */
      const suit = suitOf(st, p);
      /* in a hunt it goes on her by the hunt's rules: off only when they refuse it, the hover saying which */
      const onWhy = suit && !suit.mine && huntGear(suit.cs) ? wearBlock(suit.cs, p.base, suit.slot || pieceSlotOf(p), p.id) : '';
      const sw = pieceSuitWords(suit, p.sell === null ? '' : gold(p.sell), !!onWhy);
      text(li.querySelector('.hw-fit-from'), [p.stored ? t('bag.store_in_storage') : '', sw.line, fit.from].filter(Boolean).join(' · '));
      const onB = li.querySelector('[data-hs-act="wear-piece-on"]');
      prop(onB, 'hidden', !sw.press);
      text(onB, sw.off || sw.press);   // off, the press itself reads why ("Wenna is hunting")
      cls(onB, 'is-primary', !!sw.press && !sw.off);
      prop(onB, 'disabled', sc.pending || !!sw.off);
      attr(onB, 'data-off-why', sw.off && onWhy);
      const wearB = li.querySelector('[data-hs-act="wear-piece"]');
      prop(wearB, 'disabled', sc.pending || off || short);
      attr(wearB, 'data-off-why', short ? need.text : rule || null);
      /* Deposit is in town, as a stack's is (1627-rare-storage-town.sql) */
      const storeB = li.querySelector('[data-hs-act="store-piece"]'), storeWhy = storeOffWhy(st.cs);
      text(storeB, t(p.stored ? 'controls.withdraw' : 'controls.deposit') + (storeWhy ? ' · ' + storeWhy : ''));   // in a hunt the button says why, as Break down does
      prop(storeB, 'disabled', sc.pending || !!storeWhy);
      attr(storeB, 'data-off-why', storeWhy || null);
      const lockB = li.querySelector('[data-hs-act="lock-piece"]'), held = p.locked ? REFUSAL_WORDS.item_locked : null;
      text(lockB, held ? held + ' · ' + t('controls.unlock') : t('controls.lock'));   // the row's one line on why the others are off, on the press that ends it
      prop(lockB, 'disabled', sc.pending);
      if (p.stored) return;
      const sellB = li.querySelector('[data-hs-act="sell-piece"]');
      const asking = sc.sellPiece === p.id;
      /* off for a rule, the button says which (say-why SW-2): the store buys none, or the day's sales are spent */
      const why = p.sell === null ? t('bag.piece_store_none') : sec.sellLeft <= 0 ? t('bag.piece_sales_spent') : null;
      text(sellB, why ? why : asking ? sw.ask : ironOn() ? t('satchel.sell_for', { total: gold(p.sell) }) : t('controls.sell') + ' · ' + gold(p.sell));
      cls(sellB, 'is-primary', asking && !why);
      prop(sellB, 'disabled', sc.pending || !!held || !!why);
      attr(sellB, 'data-off-why', held || why);
      const carryB = li.querySelector('[data-hs-act="carry-piece"]');
      /* Carry over opens its page in a hunt too: it reads the server's prices and its press stays off, saying the hunt (carry.js) */
      prop(carryB, 'disabled', sc.pending || !!held);
      attr(carryB, 'data-off-why', held);
      const rerollB = li.querySelector('[data-hs-act="reroll-piece"]');
      if (rerollB) { patchRerollPress(rerollB, sc, p.id); prop(rerollB, 'disabled', sc.pending || !!held); attr(rerollB, 'data-off-why', held); }
      const breakB = li.querySelector('[data-hs-act="break-piece"]');
      if (breakB) {
        const bw = breakWords(p, sc.breakPiece === p.id, o.away, suit && suit.name);
        prop(breakB, 'hidden', !bw);
        text(breakB, bw ? bw.text + (bw.off ? ' · ' + bw.off : '') : '');   // in a hunt the button says why
        cls(breakB, 'is-primary', !!bw && !bw.off && sc.breakPiece === p.id);
        prop(breakB, 'disabled', sc.pending || !!held || !bw || !!bw.off);
        attr(breakB, 'data-off-why', held || (bw ? bw.off : null));
      }
      /* List on market: off, saying so, while the server's last market answer says trading is off (market-door.js tradingShut) */
      const mkB = li.querySelector('[data-hs-act="market-piece"]');
      const shut = tradingShut(st.cs) ? t('bag.trading_later') : null;
      text(mkB, shut || tw('controls.list_on_market'));
      prop(mkB, 'disabled', sc.pending || !!shut || !!held);
      attr(mkB, 'data-off-why', shut || held);
      /* Give to a friend who sat in the hunt it dropped in, one press a hero the server names (piece-give.js, through slot-doors.js) */
      patchGive(li, held ? Object.assign({}, p, { give: null }) : p, st, ctx, sec.giveLeft);
    },
  });
  return list;
}

/** The compare tooltip for a worn slot or a fitting stack. */
export function dollTip(ctx, st, el, action) {
  const id = el.getAttribute('data-item');
  /* an empty slot's card is its name, at once, as the Character screen's doll shows it; today's screen keeps the browser's own title */
  if (!id) { const s = el.getAttribute('data-slot'); if (action === 'slot' && ironOn() && !el.getAttribute('data-coming')) showHtml(ctx.doc, el, 'slot|' + s, () => '<b class="hw-tip-name">' + esc(SLOT_LABEL.get(s) || '') + '</b>', true); return; }
  const slot = action === 'slot' ? el.getAttribute('data-slot') : action === 'piece-open' ? pieceSlotOf({ base: id }) : st.sc.slot;
  const shop = shopOf(st.cs);
  const lv = levelOf(st.cs);
  /* a worn Trait piece's tip names its step (item-tip.js `piece`): the server's row, read while its base is the slot's */
  const pid = el.getAttribute('data-piece');
  const piece = !pid ? null : action === 'slot' ? wornPieceOf(st.cs, slot) : (freePiecesOf(st.cs).find((p) => p.id === pid) || null);
  showTip(ctx.doc, el, id, { worn: action === 'slot' ? id : (st.eq[slot] || null), skills: skillsOf(st.cs), level: lv ? lv.level : null, equipment: st.eq, bar: barAbilities(st.cs),
    bid: shop ? (shop.bids.has(id) ? shop.bids.get(id) : null) : undefined, ground: heroGroundOf(st.cs), piece, free: action !== 'slot' && !!piece, wornPiece: action === 'slot' ? null : wornPieceOf(st.cs, slot),
    /* another player's Wanted this free piece would fill (market-demand.js), never a worn one's */
    want: piece && action !== 'slot' ? pieceDemandOf(st.cs, piece.id) : null,
    /* a worn slot's Temper and imbuement, the server's (item-tip.js) */
    ...(action === 'slot' ? { temper: (temperStepsOf(st.cs) || {})[slot] || null, imbue: (imbuesOf(st.cs) || {})[slot] || null } : {}) });
}
