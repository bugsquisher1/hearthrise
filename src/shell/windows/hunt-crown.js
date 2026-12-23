// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-crown.js — THE DEPTH 20 SEAL BESIDE WORDS (?ui=iron): on a ground's line in the Hunts list and over its page.
//
// A permanent mark of a ground whose last Depth was reached (hunt-chart.js lastDepthReached, the server's record). It pays nothing.
// ════════════════════════════════════════════════════════════════════════
import { text, prop, element } from '../../render/paint.js';
import { sealArt } from './hunt-map-art.js';

/** Write `words` in `el`, with the seal after them while `on`. */
export function patchCrown(el, doc, words, on) {
  if (!el.firstElementChild) el.append(element(doc, '<span></span>'), sealArt(doc, 'hi-crown'));
  text(el.firstElementChild, words);
  prop(el.lastElementChild, 'hidden', !on);
}
