// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-cats-cue.js — THE WORK WINDOW'S CATEGORY STRIP: when its more and back presses show.
// ════════════════════════════════════════════════════════════════════════
import { prop } from '../../render/paint.js';

/* The strip's more press stands while the strip runs past its edge, its end out of view, and its back press while its start is (read each
   paint and each scroll of the strip). */
export function catsCue(pane) {
  const strip = pane.querySelector('.hw-jobs-cats'), more = pane.querySelector('.hw-jobs-cats-more:not(.is-back)'), back = pane.querySelector('.hw-jobs-cats-more.is-back');
  if (!strip || !more || !back) return;
  const read = () => { prop(more, 'hidden', !(strip.scrollWidth - strip.clientWidth - strip.scrollLeft > 1)); prop(back, 'hidden', !(strip.scrollLeft > 1)); };
  if (!strip.hasAttribute('data-cue')) { strip.setAttribute('data-cue', ''); strip.addEventListener('scroll', read, { passive: true }); }
  read();
}
