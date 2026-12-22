// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/wiki-traits.js — THE BOOK'S TRAITS (lane/carry-rank; Tyler 2026-12-20: "add the traits and where they're found in the book
// and explain carry over"; docs/design/redesign/carry-and-traits-ui.md section 2). ./wiki-body.js draws it as one of its sections.
//
// Top to bottom: what a Trait is; Carry over and Reroll, each folded under its short answer; the gear slots and the rank shown; every Trait by
// slot, its sentence at that rank, the ground that drops it (a link to its page in Hunts) and the top rank it drops at; and one closed fold
// with the Traits nothing drops yet, NAMED WITHOUT A GROUND, so the Book never sends a player hunting for one (wiki-model.js traitPages, the
// cells the server rolls). Every row is a .wk-page, so the Book's one search finds it by name, sentence, ground or slot.
//   traitsHtml()                          the section's markup, built with the Book
//   patchTraits(sec, sc, q, find)         the slot and the rank shown (sc.slot, sc.rank), after the search `q` hid what it hides; a link's `find`
//                                         opens the fold it names
//   actTraits(sc, action, ev, el)         a slot's or a rank's press; false for any other
// DISPLAY ONLY (CLAUDE.md §6): catalogue facts.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/wiki.js';
import { prop, attr, text } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { huntName } from '../../session/party-sections.js';
import { traitRule } from '../../render/source-names.js';
import { itemName } from '../widgets/bits.js';
import { pipsHtml, rankWord, RANKS } from '../widgets/rank-pips.js';
import { linkHtml, targetOf } from '../goto.js';
import { traitPages, TRAIT_SLOTS, rankSources } from '../wiki-model.js';

/* the paper doll's own words for a slot (inventory/doll.js DOLL) */
const SLOT_WORD = Object.freeze({ weapon: 'satchel.weapon', shield: 'satchel.offhand', helmet: 'satchel.helmet', body: 'satchel.body', pants: 'satchel.legs', boots: 'satchel.boots',
  gloves: 'satchel.gloves', belt: 'satchel.belt', cape: 'satchel.cape', necklace: 'satchel.necklace', ring: 'satchel.ring', earrings: 'satchel.earrings' });
const slotWord = (s) => t(SLOT_WORD[s]);
const line = (words) => '<p class="wk-text">' + esc(words) + '</p>';
const foldHtml = (id, words) => '<details class="wk-page wk-fold" data-wk-sec="traits" data-wk-id="' + id + '" data-hs-find="' + id + '"><summary>' + esc(words) + '</summary>';
const groundLink = (hunt) => linkHtml(huntName(hunt), targetOf({ kind: 'hunt', hunt }));

/** One Trait's row. `x` a traitPages row; the sentence is drawn by the patch, at the rank shown. */
function rowHtml(x) {
  const only = !x.home && x.fixed.length ? x.fixed[0] : null;
  const home = x.home ? groundLink(x.home.hunt) + (x.home.band ? '<small>' + esc(t('wiki.band', { lo: x.home.band[0], hi: x.home.band[1] })) + '</small>' : '')
    : only ? groundLink(only.hunt) + '<small>' + esc(t('wiki.trait_only', { item: itemName(only.item) })) + '</small>' : '<span>' + esc(t('wiki.trait_no_drop')) + '</span>';
  return '<article class="wk-page wk-trait' + (x.rank ? '' : ' is-later') + '" data-wk-sec="traits" data-wk-id="' + esc(x.id) + '" data-hs-find="' + esc(x.id) + '" data-slot="' + esc(x.slot) + '">'
    + '<h4 class="wk-trait-name">' + esc(x.name) + '</h4><p class="wk-trait-rule"></p><p class="wk-trait-home">' + home + '</p>'
    + (x.rank ? pipsHtml(x.rank, { label: t('wiki.trait_pips', { rank: rankWord(x.rank) }) }) : '')
    + (x.home ? x.fixed : []).map((f) => '<p class="wk-trait-fixed">' + esc(t('wiki.trait_fixed', { item: itemName(f.item), rank: rankWord(f.rank) })) + '</p>').join('') + '</article>';
}

export function traitsHtml() {
  const all = traitPages(), from = rankSources(), press = (act, data, words, seg) => (seg ? '<button type="button" class="hh-seg"' : '<button type="button" class="hw-cat"')
    + ' data-hs-act="' + act + '" ' + data + ' aria-pressed="false">' + esc(words) + '</button>';
  return '<p class="wk-text wk-trait-lead">' + esc(t('wiki.trait_lead')) + '</p>'
    + foldHtml('carry_over', t('wiki.carry_sum')) + line(t('wiki.carry_p1')) + line(t('wiki.carry_p2')) + line(t('wiki.carry_p3', { il2: whole(from[1].il), il3: whole(from[2].il) })) + line(t('wiki.carry_p4')) + '</details>'
    + foldHtml('reroll', t('wiki.reroll_sum')) + line(t('wiki.reroll_p1')) + line(t('wiki.reroll_p2')) + '</details>'
    + '<div class="wk-trait-tools"><div class="hw-cats wk-trait-slots" role="group" aria-label="' + esc(t('wiki.trait_slots')) + '">'
    + ['all', ...TRAIT_SLOTS].map((s) => press('wk-slot', 'data-slot="' + s + '"', s === 'all' ? t('wiki.trait_all') : slotWord(s), false)).join('') + '</div>'
    + '<div class="wk-trait-rank"><span class="hh-segs" role="group" aria-label="' + esc(t('wiki.trait_rank_show')) + '">'
    + Array.from({ length: RANKS }, (_, i) => press('wk-rank', 'data-rank="' + (i + 1) + '"', t('wiki.trait_rank', { rank: rankWord(i + 1) }), true)).join('') + '</span>'
    + '<p class="wk-trait-say" role="status" aria-live="polite"></p></div>'
    + '<p class="wk-trait-cols" aria-hidden="true"><span>' + esc(t('wiki.trait_col_name')) + '</span><span>' + esc(t('wiki.trait_col_home')) + '</span><span>' + esc(t('wiki.trait_col_rank')) + '</span></p></div>'
    + TRAIT_SLOTS.map((s) => '<section class="wk-trait-group" data-slot="' + s + '"><h4 class="hw-hd-h wk-trait-h">' + esc(slotWord(s)) + '</h4>'
      + all.filter((x) => x.slot === s && x.rank).map(rowHtml).join('') + '<p class="wk-text wk-trait-none" hidden>' + esc(t('wiki.trait_none_slot')) + '</p></section>').join('')
    + '<details class="wk-fold wk-trait-later"><summary></summary>' + line(t('wiki.trait_later_note')) + all.filter((x) => !x.rank).map(rowHtml).join('') + '</details>';
}

/* Every row's sentence at the rank shown, written when it changes; the search reads the row's words again. */
function showRank(sec, rank) {
  if (sec.getAttribute('data-rank') === String(rank)) return;
  attr(sec, 'data-rank', String(rank));
  const src = rankSources()[rank - 1];
  text(sec.querySelector('.wk-trait-say'), rank === 1 ? t('wiki.trait_rank_1') : t('wiki.trait_rank_n', { rank: rankWord(rank), level: whole(src.level), il: whole(src.il) }));
  for (const row of sec.querySelectorAll('.wk-trait')) {
    text(row.querySelector('.wk-trait-rule'), traitRule(row.getAttribute('data-wk-id'), rank) || '');
    row.removeAttribute('data-wk-find');
  }
}

export function patchTraits(sec, sc, q, find) {
  showRank(sec, sc.rank);
  for (const b of sec.querySelectorAll('.wk-trait-slots .hw-cat')) attr(b, 'aria-pressed', String(b.getAttribute('data-slot') === sc.slot));
  for (const b of sec.querySelectorAll('.wk-trait-rank .hh-seg')) attr(b, 'aria-pressed', String(b.getAttribute('data-rank') === String(sc.rank)));
  for (const el of sec.querySelectorAll('.wk-trait-lead, .wk-trait-tools')) prop(el, 'hidden', !!q);
  /* the slot picked, never over a search's matches */
  const one = !q && sc.slot !== 'all';
  if (one) for (const row of sec.querySelectorAll('.wk-trait')) if (row.getAttribute('data-slot') !== sc.slot) prop(row, 'hidden', true);
  const shown = (box) => box.querySelectorAll('.wk-trait:not([hidden])').length;
  for (const g of sec.querySelectorAll('.wk-trait-group')) {
    const n = shown(g), mine = one && g.getAttribute('data-slot') === sc.slot;
    prop(g, 'hidden', !n && !mine);
    prop(g.querySelector('.wk-trait-none'), 'hidden', n > 0);
  }
  const later = sec.querySelector('.wk-trait-later'), n = shown(later);
  prop(later, 'hidden', !n);
  text(later.querySelector('summary'), n ? t('wiki.trait_later', { count: n }) : '');
  /* a fold a search has a match in stands open while the search does; one a link names opens and stays the player's */
  for (const d of sec.querySelectorAll('details')) {
    const hit = !!q && !d.hidden;
    if (hit && !d.open) { d.open = true; attr(d, 'data-q', ''); } else if (!q && d.hasAttribute('data-q')) { d.open = false; attr(d, 'data-q', null); }
    if (find && (d.getAttribute('data-hs-find') === find || Array.from(d.querySelectorAll('[data-hs-find]')).some((x) => x.getAttribute('data-hs-find') === find))) d.open = true;
  }
}

export function actTraits(sc, action, ev, el) {
  if (ev.type !== 'click') return false;
  if (action === 'wk-slot') { const s = el.getAttribute('data-slot'); sc.slot = sc.slot === s ? 'all' : s; return true; }
  if (action === 'wk-rank') { sc.rank = Math.max(1, Math.min(RANKS, Number(el.getAttribute('data-rank')) || 1)); return true; }
  return false;
}
