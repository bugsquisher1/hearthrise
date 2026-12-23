// ════════════════════════════════════════════════════════════════════════
// src/render/gloss.js — ONE GAME WORD, DRAWN THE SAME WAY EVERYWHERE, AND ITS ONE TIP (02-architecture.md 8b.2 part 3).
//
// A row of src/data/glossary.js becomes:
//   glossHtml(id)       the word as a label: a quiet dotted underline, and its tip under it on a hover (mouse), a focus (keys) or a tap
//                       (touch: pressGloss flips aria-expanded, the CSS shows the tip while it is true). One tip, one look, every screen
//   glossListHtml(ids)  the list a window's ? shows (src/shell/window-head.js): each word and its tip, read like a glossary
//   tipOf(id)           the tip's words with its numbers filled from their own system (the row's `vars`)
// The words are the text table's (src/data/text/glossary.js); the styles are shell.css's GLOSSARY block, tokens only.
// Pure strings, no DOM, except pressGloss which flips one attribute on the pressed word.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';
import { t } from './player-text.js';
import { glossRow } from '../data/glossary.js';
import { uiIron } from './ui-skin.js';

/** The word of row `id` as the screen shows it. */
export const wordOf = (id) => t('glossary.word_' + id);

/** The tip of row `id`, its numbers filled in. */
export function tipOf(id) {
  const row = glossRow(id);
  /* the new interface has no "Hunt prep" to send anyone to: the order is set in the window that shows this tip (Loadouts) */
  if (id === 'target' && uiIron(globalThis.document)) return t('glossary.tip_target_iron');
  return row ? t('glossary.tip_' + id, row.vars ? row.vars() : undefined) : '';
}

/** Row `id` as a label with its tip (`label` overrides the shown word, e.g. "Depth 3 of 20"). Unknown id: the label, plain. */
export function glossHtml(id, label) {
  const shown = esc(label === undefined ? wordOf(id) : label);
  if (!glossRow(id)) return shown;
  return '<button type="button" class="gl-word" data-gloss="' + esc(id) + '" aria-expanded="false">' + shown
    + '<span class="gl-tip" role="tooltip">' + esc(tipOf(id)) + '</span></button>';
}

/** The rows `ids` as a glossary list: the word, then its tip. Empty when there are none. */
export function glossListHtml(ids) {
  const rows = (ids || []).filter((id) => glossRow(id));
  if (!rows.length) return '';
  return '<dl class="gl-list">' + rows.map((id) => '<div class="gl-entry" data-gloss-row="' + esc(id) + '"><dt>' + esc(wordOf(id))
    + '</dt><dd>' + esc(tipOf(id)) + '</dd></div>').join('') + '</dl>';
}

/** A press on a word: its tip opens (and any other open one shuts); a second press shuts it. False when `el` is not a word. */
export function pressGloss(el) {
  const word = el && el.closest ? el.closest('[data-gloss]') : null;
  if (!word) return false;
  const open = word.getAttribute('aria-expanded') !== 'true';
  for (const other of word.ownerDocument.querySelectorAll('[data-gloss][aria-expanded="true"]')) other.setAttribute('aria-expanded', 'false');
  word.setAttribute('aria-expanded', String(open));
  return true;
}
