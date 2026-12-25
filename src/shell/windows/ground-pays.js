// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/ground-pays.js — THE ICON IN A GROUND'S CORNER: XP, OR A COIN (Tyler 2026-12-25: "an icon in the corner that shows Gold or XP").
//
//   withPays(li, hunt)   the ground's line with its icon, where the ground leans (hunt-list.js leanOf); an even ground has none
//   paysTip(hunt)        what the icon means and by how much, for a tooltip; '' on an even ground
//
// Both interfaces' lists draw it. A screen reader gets the sentence as the icon's name, a pointer or a tap on it the tooltip. A tap there reads and never picks.
// ════════════════════════════════════════════════════════════════════════
import { element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { leanOf } from '../hunt-list.js';
import { showHtml, hideTip } from './item-tip.js';

export function paysTip(hunt) {
  const lean = leanOf(hunt);
  return lean ? '<p class="hw-tip-line">' + esc(lean.words) + '<br>' + esc(lean.share) + '</p>' : '';
}

/** `own`: the icon says its own tooltip. Off where the whole line's tooltip carries paysTip. */
export function withPays(li, hunt, own = true) {
  const lean = leanOf(hunt);
  if (!lean) return li;
  const icon = element(li.ownerDocument, '<i class="hw-hunt-pays" role="img" data-pays="' + lean.pays + '" aria-label="' + esc(lean.words) + '"></i>');
  li.append(icon);
  if (!own) return li;
  const say = () => { const html = paysTip(hunt); showHtml(li.ownerDocument, icon, html, () => html); };
  icon.addEventListener('mousemove', say);
  icon.addEventListener('mouseleave', () => hideTip(li.ownerDocument));
  icon.addEventListener('click', (e) => { if (li.ownerDocument.documentElement.classList.contains('is-touch')) { e.stopPropagation(); say(); } });
  return li;
}
