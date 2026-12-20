// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/rank-pips.js — A TRAIT'S RANK AS THREE PIPS (Carry over's page, the Book's Traits; carry-and-traits-ui.md).
//
//   pipsHtml(rank, { from, label })  three diamonds, `rank` of them held; those past `from` (the rank it was) are just gained. `label` names
//                                    them to a screen reader; with none they are decoration beside a numeral that says it
//   rankWord(rank)                   the rank as the game writes it: I, II, III
// PURE. Styles: windows.css .hw-pips.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../../utils/dom.js';

export const RANKS = 3;
const ROMAN = Object.freeze(['', 'I', 'II', 'III']);
export const rankWord = (rank) => ROMAN[rank] || '';

/** @param {number} rank @param {{ from?: number, label?: string }} o */
export function pipsHtml(rank, o = {}) {
  const from = Number.isInteger(o.from) ? o.from : rank;
  let pips = '';
  for (let i = 1; i <= RANKS; i++) pips += i > rank ? '<i></i>' : i > from ? '<i class="is-on is-new"></i>' : '<i class="is-on"></i>';
  return '<span class="hw-pips"' + (o.label ? ' role="img" aria-label="' + esc(o.label) + '"' : ' aria-hidden="true"') + '>' + pips + '</span>';
}
