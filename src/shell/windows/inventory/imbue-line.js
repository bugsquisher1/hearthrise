// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/imbue-line.js — THE IMBUE PRESS ON A WORN SLOT'S LINE (docs/design/redesign/21-flame-temper-imbue-loot.md
// sections 3.2, 3.6 and 7.3: "the imbue apply in the client"; hr_imbue_apply, 1078-imbue-fee-timer.sql).
//
// Under the open slot's line (doll.js), for the slot an imbuement's kind sits in (an Edge on the weapon, a Ward on the body, a Leech on the
// helmet: src/data/imbue-rules.js IMBUE_SLOTS), and only while the server sends the `imbues` section (the `imbuements` switch on):
//   Imbuement   what the slot wears now, what it does for this hero, its hunted time left (the server's ms_left) and whether Storage holds the
//               next one, or None
//   a row       each imbuement of this kind the account holds (the bag, then Storage, plain, Fine and Master, or hours saved from a replaced
//               one): what it does for this hero, the hours the press gives, how many are held, and Imbue
//   a line      whose pieces add hours to the worn one: the bosses near its own Level, by the piece's name
//   a row       each such piece held often enough: the hours it adds to the worn imbuement (IMBUE.extendPieces for extendHours)
// Nothing is lost by a press: a replaced imbuement's unused hours are saved by the server (`hours`) and the same one adds its hours, so
// neither asks first. Off, with why beside it, while a press is out, the hero's hunt is open (the server answers hunt_open), the slot is bare
// (no fee: no_piece) or the server says the band is past this hero's Level (`wearable`, band_locked). The slot shows the new imbuement and
// its hours only from the answer's envelope.
// ════════════════════════════════════════════════════════════════════════
import { IMBUE, IMBUE_RULES, imbueBandOf, imbueItemOf } from '../../../data/imbue-rules.js';
import { EXTEND_TIERS, extendTierOf } from '../../../data/imbue-extend.js';
import { REFUSAL_VERB_WORDS } from '../../../data/refusal-words.js';
import { lifeMs } from '../../../core/imbue.js';
import { imbueSectionOf, bagOf, bankOf } from '../../../session/item-sections.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { applyImbue, extendImbue } from '../../../session/imbue-intents.js';
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { hoursWords } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { itemIconHtml, itemNameFor } from '../../widgets/bits.js';
import { busyWords } from '../../training-words.js';
import { runIntent } from '../../intent-words.js';

import { imbueEffect, imbueSlotOf, imbueWornFrom } from '../../imbue-words.js';
import { t } from '../../../render/player-text.js';

/** The block's skeleton, inside the slot line (doll.js slotLineHtml). */
export function imbueLineHtml() {
  return '<div class="hw-imb"><p class="hw-imb-now"><small>' + esc(t('bag.imbue_head')) + '</small><span></span></p><p class="hw-imb-note hw-imb-next"></p><p class="hw-imb-note hw-imb-more"></p><ul class="hw-fits hw-imb-fits"></ul></div>';
}

const HOUR_MS = 3600000;
const inList = (list, id) => { const r = (list || []).find((x) => x.id === id); return r ? r.qty : 0; };
/* how many of item `id` the account holds where the verbs take from: this hero's bag, then the account's Storage (hr_materials_take) */
const heldCount = (cs, id) => inList(bagOf(cs), id) + inList(bankOf(cs), id);

/* THE HOURS ONE PRESS GIVES (2755-imbue-nine.sql hr_imbue_restock): the saved ones, and under aheadHours of those the best one held on top */
function givesMs(saved, held, [fine, master]) {
  if (saved >= IMBUE.aheadHours * HOUR_MS || !held) return saved;
  return saved + lifeMs(master ? 'master' : fine ? 'fine' : 'plain');
}

/**
 * What the open slot's block shows: null when it shows nothing (the switch off, a slot no imbuement sits on, nothing worn and nothing held).
 * { worn, next, list, more }: `next` whether Storage holds the worn one's next hours, `list` [{ id, name, band, held, saved, gives, fee,
 * effect, why }], `more` [{ piece, held, why }] the boss pieces; `why` the words that hold a row's press off ('' when it may go).
 */
export function imbueLineOf(st) {
  const sec = imbueSectionOf(st.cs);
  const slot = st.sc.slot;
  if (!sec || !slot) return null;
  const ids = Object.keys(IMBUE_RULES).filter((id) => imbueSlotOf(id) === slot);
  if (!ids.length) return null;
  const lv = levelOf(st.cs);
  const level = lv ? lv.level : null;
  const h = huntOf(st.cs);
  const hunting = !!h && !h.ended;
  const worn = sec.worn[slot] || null;
  const list = ids.map((id) => {
    const band = imbueBandOf(id), fee = Object.prototype.hasOwnProperty.call(sec.fees, id) ? sec.fees[id] : null;
    const why = hunting ? busyWords(st.cs, REFUSAL_VERB_WORDS.imbue_apply.hunt_open)
      : fee === null ? t('bag.imbue_needs_piece')
        : sec.wearable[id] !== true ? t('bag.imbue_needs_level', { level: imbueWornFrom(id, band) }) : '';
    const better = sec.made[id] || [0, 0], held = heldCount(st.cs, imbueItemOf(id)) + better[0] + better[1], saved = sec.hours[id] || 0;
    return { id, name: IMBUE_RULES[id].name, band, held, saved, gives: givesMs(saved, held, better), fee, effect: imbueEffect(id, band, level), why };
  }).filter((r) => r.held > 0 || r.saved > 0);
  if (!worn && !list.length) return null;
  const stored = worn ? inList(bankOf(st.cs), imbueItemOf(worn.id)) + (sec.made[worn.id] || [0, 0]).reduce((a, b) => a + b, 0) + (sec.hours[worn.id] || 0) : 0;
  const fits = worn ? EXTEND_TIERS[extendTierOf(worn.band)] : [];   // the pieces of the bosses near its own Level; the server refuses any other
  const more = fits.map((piece) => ({ piece, held: heldCount(st.cs, piece), why: hunting ? busyWords(st.cs, REFUSAL_VERB_WORDS.imbue_extend.hunt_open) : '' }))
    .filter((r) => r.held >= IMBUE.extendPieces);
  return { worn: worn ? { ...worn, effect: imbueEffect(worn.id, worn.band, level) } : null, next: stored > 0, list, more, fits };
}

/* a row's second line: the hours the press gives, and what becomes of the one it replaces */
const noteOf = (worn, r) => (worn && worn.id !== r.id ? t('bag.imbue_replaces', { left: hoursWords(r.gives), name: worn.name, kept: hoursWords(worn.msLeft) })
  : r.held ? t(worn ? 'bag.imbue_adds' : 'bag.imbue_have', { left: hoursWords(r.gives), count: r.held }) : t('bag.imbue_saved', { left: hoursWords(r.saved) }));

/** Patch the block from the server's sections; it hides itself when imbueLineOf says nothing. */
export function patchImbueLine(line, st, ctx) {
  const box = line.querySelector('.hw-imb');
  const v = imbueLineOf(st);
  cls(box, 'is-on', !!v);
  if (!v) return;
  const sc = st.sc, w = v.worn;
  text(box.querySelector('.hw-imb-now span'), w ? t('bag.imbue_worn', { name: w.name, effect: w.effect, left: hoursWords(w.msLeft) }) : t('bag.imbue_none'));
  text(box.querySelector('.hw-imb-next'), w ? t(v.next ? 'bag.imbue_next' : 'bag.imbue_last') : '');
  text(box.querySelector('.hw-imb-more'), w ? t('bag.imbue_more', { n: IMBUE.extendPieces, hours: IMBUE.extendHours, items: v.fits.map((id) => itemNameFor(id, 1)).join(', ') }) : '');
  const all = v.list.map((r) => ({ key: r.id, act: 'imbue', at: 'data-imbue', id: r.id, icon: imbueItemOf(r.id), name: r.name, effect: r.effect, note: noteOf(w, r), why: r.why, press: t('bag.imbue_plain') }))
    .concat(v.more.map((r) => ({ key: 'more:' + r.piece, act: 'imbue-more', at: 'data-piece', id: r.piece, icon: r.piece, effect: '', why: r.why, press: t('bag.imbue_add', { hours: IMBUE.extendHours }),
      name: t('bag.imbue_piece', { n: IMBUE.extendPieces, item: itemNameFor(r.piece, IMBUE.extendPieces) }), note: t('bag.imbue_piece_note', { hours: IMBUE.extendHours, name: w ? w.name : '', count: r.held }) })));
  rows(box.querySelector('.hw-imb-fits'), all, {
    key: (r) => r.key,
    build: (r) => element(ctx.doc, '<li class="hw-fit" ' + r.at + '="' + esc(r.id) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, r.icon) + '</span>'
      + '<span class="hw-fit-name"><b></b><small class="hw-fit-delta"></small><small class="hw-imb-note"></small><small class="hw-fit-need"></small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="' + r.act + '" ' + r.at + '="' + esc(r.id) + '"></button></li>'),
    patch: (li, r) => {
      text(li.querySelector('b'), r.name);
      text(li.querySelector('.hw-fit-delta'), r.effect);
      text(li.querySelector('.hw-imb-note'), r.note);
      text(li.querySelector('.hw-fit-need'), r.why);
      const b = li.querySelector('button');
      text(b, r.press);
      prop(b, 'disabled', sc.pending || !!r.why);
      attr(b, 'data-off-why', r.why || null);
    },
  });
}

/** The block's presses; true when one was the block's: ONE hr_imbue_apply at the server's quote (no fee since 2026-12-23), or ONE
    hr_imbue_extend, its words on the slot's line with the hours the server says are left. */
export function actImbue(ctx, st, action, el, repaint) {
  if (action !== 'imbue' && action !== 'imbue-more') return false;
  const sc = st.sc, slot = sc.slot, v = imbueLineOf(st);
  const more = action === 'imbue-more', id = el.getAttribute(more ? 'data-piece' : 'data-imbue');
  const piece = v && more ? v.more.find((x) => x.piece === id) : null, r = v && !more ? v.list.find((x) => x.id === id) : null, row = piece || r;
  if (!row || sc.pending || row.why || (r && r.fee === null)) return true;
  sc.menu = null;
  sc.msgAt = 'slot';
  const done = () => { const now = (imbueSectionOf(st.cs) || { worn: {} }).worn[slot]; return now ? t('bag.imbue_done', { name: now.name, left: hoursWords(now.msLeft) }) : ''; };
  runIntent(sc, repaint, () => (piece ? extendImbue(st.account, st.cs, slot, piece.piece) : applyImbue(st.account, st.cs, r.id, slot, r.fee)), t('bag.imbue_busy'), done, st.cs);
  return true;
}
