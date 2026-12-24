// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/imbue-line.js — THE IMBUE PRESS ON A WORN SLOT'S LINE (docs/design/redesign/21-flame-temper-imbue-loot.md
// sections 3.2, 3.6 and 7.3: "the imbue apply in the client"; hr_imbue_apply, 1078-imbue-fee-timer.sql).
//
// Under the open slot's line (doll.js), for the slot an imbuement's kind sits in (an Edge on the weapon, a Ward on the body, a Leech on the
// helmet: src/data/imbue-rules.js IMBUE_SLOTS), and only while the server sends the `imbues` section (the `imbuements` switch on):
//   Imbuement   what the slot wears now, what it does for this hero and its hunted time left (the server's ms_left), or None
//   a row       each imbuement of this kind the account holds (the bag, then the account's Storage: the verb takes from both), what it
//               does for this hero, its hours and how many are held or what it replaces, and Imbue at the fee the server quoted (`fees`)
// The card's numbers are the hero's own at the imbuement's band (shell/imbue-words.js). The press is ONE hr_imbue_apply at the shown fee
// (src/session/imbue-intents.js); one that replaces a worn imbuement asks first and names the hours lost (21 3.2). Off, with why beside it,
// while a press is out, the hero's hunt is open (the server answers hunt_open), the slot is bare (no fee: no_piece), the server says the
// band is past this hero's Level (`wearable`, band_locked) or the purse is short of the fee. The slot shows the new imbuement only from the
// answer's envelope.
// ════════════════════════════════════════════════════════════════════════
import { IMBUE_RULES, imbueBandOf, imbueItemOf } from '../../../data/imbue-rules.js';
import { REFUSAL_VERB_WORDS } from '../../../data/refusal-words.js';
import { imbueSectionOf, bagOf, bankOf } from '../../../session/item-sections.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { applyImbue } from '../../../session/imbue-intents.js';
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { hoursWords } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { itemIconHtml } from '../../widgets/bits.js';
import { busyWords } from '../../training-words.js';
import { runIntent } from '../../intent-words.js';
import { armAsk, askStands, dropAsk } from '../../armed-ask.js';
import { imbueEffect, imbueHours, imbueSlotOf, imbueWornFrom } from '../../imbue-words.js';
import { t } from '../../../render/player-text.js';

/** The block's skeleton, inside the slot line (doll.js slotLineHtml). */
export function imbueLineHtml() {
  return '<div class="hw-imb"><p class="hw-imb-now"><small>' + esc(t('bag.imbue_head')) + '</small><span></span></p><ul class="hw-fits hw-imb-fits"></ul></div>';
}

/* how many of item `id` the account holds where the verb takes from: this hero's bag, then the account's Storage (hr_materials_take) */
function heldCount(cs, id) {
  const n = (list) => { const r = (list || []).find((x) => x.id === id); return r ? r.qty : 0; };
  return n(bagOf(cs)) + n(bankOf(cs));
}

/**
 * What the open slot's block shows: null when it shows nothing (the switch off, a slot no imbuement sits on, nothing worn and nothing held).
 * { worn, list: [{ id, name, band, held, fee, effect, why }] }: `why` the words that hold this row's Imbue off ('' when it may go).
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
    return { id, name: IMBUE_RULES[id].name, band, held: heldCount(st.cs, imbueItemOf(id)), fee, effect: imbueEffect(id, band, level), why };
  }).filter((r) => r.held > 0);
  if (!worn && !list.length) return null;
  return { worn: worn ? { ...worn, effect: imbueEffect(worn.id, worn.band, level) } : null, list };
}

/* the question a press that replaces asks first: its key holds the slot and the imbuement */
const askKey = (slot, r) => 'imbue:' + slot + ':' + r.id;
const askWords = (worn) => t('bag.imbue_ask', { name: worn.name });

/** Patch the block from the server's sections; it hides itself when imbueLineOf says nothing. */
export function patchImbueLine(line, st, ctx) {
  const box = line.querySelector('.hw-imb');
  const v = imbueLineOf(st);
  cls(box, 'is-on', !!v);
  if (!v) return;
  const sc = st.sc;
  text(box.querySelector('.hw-imb-now span'), v.worn ? t('bag.imbue_worn', { name: v.worn.name, effect: v.worn.effect, left: hoursWords(v.worn.msLeft) }) : t('bag.imbue_none'));
  rows(box.querySelector('.hw-imb-fits'), v.list, {
    key: (r) => r.id,
    build: (r) => element(ctx.doc, '<li class="hw-fit" data-imbue="' + esc(r.id) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, imbueItemOf(r.id)) + '</span>'
      + '<span class="hw-fit-name"><b>' + esc(r.name) + '</b><small class="hw-fit-delta"></small><small class="hw-imb-note"></small><small class="hw-fit-need"></small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="imbue" data-imbue="' + esc(r.id) + '"></button></li>'),
    patch: (li, r) => {
      text(li.querySelector('.hw-fit-delta'), r.effect);
      text(li.querySelector('.hw-imb-note'), v.worn ? t('bag.imbue_replaces', { hours: imbueHours(), name: v.worn.name, left: hoursWords(v.worn.msLeft) })
        : t('bag.imbue_have', { hours: imbueHours(), count: r.held }));
      text(li.querySelector('.hw-fit-need'), r.why);
      const b = li.querySelector('button');
      const asking = !!v.worn && askStands(sc, askKey(sc.slot, r));
      /* the question itself is the slot line's (armAsk): the button answers it in one word */
      text(b, asking ? t('controls.sure') : t('bag.imbue_plain'));
      cls(b, 'is-primary', asking && !r.why);
      prop(b, 'disabled', sc.pending || !!r.why);
      attr(b, 'data-off-why', r.why || null);
    },
  });
}

/** The block's press; true when it was the block's. One that replaces a worn imbuement asks first; the answer
    is ONE hr_imbue_apply at the server's quote (no fee since 2026-12-23), its words on the slot's line. */
export function actImbue(ctx, st, action, el, repaint) {
  if (action !== 'imbue') return false;
  const sc = st.sc, slot = sc.slot;
  const v = imbueLineOf(st);
  const r = v ? v.list.find((x) => x.id === el.getAttribute('data-imbue')) : null;
  if (!r || sc.pending || r.why || r.fee === null) return true;
  sc.menu = null;
  if (v.worn && !askStands(sc, askKey(slot, r))) { armAsk(sc, askKey(slot, r), askWords(v.worn), 'slot'); repaint(); return true; }
  dropAsk(sc);
  sc.msgAt = 'slot';
  runIntent(sc, repaint, () => applyImbue(st.account, st.cs, r.id, slot, r.fee), t('bag.imbue_busy'), () => t('bag.imbue_done', { name: r.name, hours: imbueHours() }), st.cs);
  return true;
}
