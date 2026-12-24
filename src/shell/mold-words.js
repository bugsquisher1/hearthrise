// ════════════════════════════════════════════════════════════════════════
// src/shell/mold-words.js — A HEARTH MOLD IN WORDS (docs/design/hearthforged.md): the Inventory's panel, the Great Hearth and the Market say it one way.
//   pileName(p)      "Raider Parts", or the named part's own name
//   pileWords(p)     "Raider Parts 412 / 1,150"
//   recipeRows(m)    [[name, "412 / 1,150"]] for its three piles
//   ownWords(sc, repaint, r)   a refused press's answer on its line in the forge's own words (an err_ row), where it has them
//   fitsWords(m)     "Item Level 79 or lower"
// Every count is the server's (src/session/piece-sections.js moldFactsOf).
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/forge.js';
import { FORGE_TEXT } from '../data/text/forge.js';
import { t } from '../render/player-text.js';
import { whole } from '../render/format.js';
import { itemName } from './widgets/bits.js';
import { answerAges } from './intent-words.js';

export const pileName = (p) => (p.kind === 'named' ? itemName(p.what) : t('forge.type_' + p.what));
const countWords = (p) => t('forge.count', { have: whole(p.have), need: whole(p.need) });
export const pileWords = (p) => pileName(p) + ' ' + countWords(p);
export const recipeRows = (m) => m.piles.map((p) => [pileName(p), countWords(p)]);
export function ownWords(sc, repaint, r) {
  const key = r && !r.ok && r.error ? 'err_' + r.error : '';
  if (key && Object.hasOwn(FORGE_TEXT, key)) { sc.msg = t('forge.err_' + r.error); repaint(); answerAges(sc, repaint); }
  return r;
}
export const fitsWords = (m) => (m.top === null ? t('forge.fits_any') : t('forge.fits_to', { n: whole(m.top) }));
