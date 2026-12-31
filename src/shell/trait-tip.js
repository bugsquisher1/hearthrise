// ════════════════════════════════════════════════════════════════════════
// src/shell/trait-tip.js — A TRAIT'S NAME SAYS WHAT IT DOES UNDER THE POINTER (Tyler 2026-12-26, on a Trait's name beside "Lost" in the
// Hunt Report: "hovering over the talent should tell me what the talent is"). Every screen that shows a Trait or a Signature Effect by name
// alone, or only counts them ("+1 Trait"), marks the words with data-traits, and the game's own hover card says each one's rule at its rank, and the Traits it doesn't stack with.
//
//   traitMark(list)         the attribute's value for [{ id, rank }] or [{ signature }], '' for none
//   traitAttr(list)         the same as markup, ' data-traits="…"', '' for none
//   traitAttrs(list)        the same as an IK.row's attrs, {} for none
//   marksOf(p)              a found piece's own list: its Signature, else its Traits
//   traitCard(mark, lines)  the card. `lines`: other facts to say over the rules, "label\tvalue" a line (data-lines: the Hunt Report's "+2 more")
// One listener a page, on the capture side, so a window whose rows answer the pointer themselves still lets a name in them speak. On touch
// the card opens on a press, as every other card does (windows/item-tip.js). Display only.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/details.js';
import { SIGNATURES } from '../data/signatures.js';
import { t } from '../render/player-text.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { signatureRuleOf } from './item-lore.js';
import { traitRules } from './piece-words.js';
import { stackLineHtml, stackNames } from './trait-stack.js';
import { showHtml } from './windows/item-tip.js';

export const traitMark = (list) => (list || []).filter((x) => x && (x.signature || x.id)).map((x) => (x.signature ? 'sig:' + x.signature : x.id + ':' + (x.rank || 1))).join(' ');
export const traitAttr = (list) => { const m = traitMark(list); return m ? ' data-traits="' + esc(m) + '"' : ''; };
export const traitAttrs = (list) => { const m = traitMark(list); return m ? { 'data-traits': m } : {}; };
export const marksOf = (p) => (p && p.signature ? [{ signature: p.signature }] : (p && p.traits) || []);

/* each mark as { head, kind, text }, one no Trait or Signature answers to left out */
const readMark = (mark) => String(mark || '').split(' ').filter(Boolean).map((m) => {
  const [id, rank] = m.split(':');
  if (id === 'sig') return Object.hasOwn(SIGNATURES, rank) ? { head: SIGNATURES[rank].name, kind: t('details.signature'), text: signatureRuleOf('', { signature: rank }), sig: true } : null;
  const r = traitRules({ traits: [{ id, rank: Number(rank) }] })[0];
  return r.text ? { head: r.head, kind: t('details.trait'), text: r.text, sig: false, not: stackNames(id) } : null;
}).filter(Boolean);

export function traitCard(mark, lines = '') {
  const list = readMark(mark);
  return lines.split('\n').filter(Boolean).map((l) => { const [k, v] = l.split('\t'); return '<p class="hw-tip-line is-row"><small>' + esc(k) + '</small>' + esc(v || '') + '</p>'; }).join('')
    + list.map((x) => '<b class="hw-tip-name is-' + (x.sig ? 'signature' : 'rare') + '">' + esc(x.head) + '</b><span class="hw-tip-kind">' + esc(x.kind) + '</span><p class="hw-tip-line">' + esc(x.text) + '</p>'
      + stackLineHtml(x.not)).join('');
}

function onPoint(ev) {
  const el = ev.target && ev.target.closest ? ev.target.closest('[data-traits], [data-lines]') : null;
  if (!el) return;
  const mark = el.getAttribute('data-traits') || '', lines = el.getAttribute('data-lines') || '', html = traitCard(mark, lines);
  if (html) showHtml(el.ownerDocument, el, 'traits|' + mark + '|' + lines, () => html, false, true);   // right beside the words: a window's edge can be half a screen away
}
/* both: a disabled press sends no mouseover, and a touch is known only by the mouseover after it */
if (typeof document !== 'undefined' && document.addEventListener) for (const type of ['pointerover', 'mouseover']) document.addEventListener(type, onPoint, true);
