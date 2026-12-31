// ════════════════════════════════════════════════════════════════════════
// src/shell/status-words.js — A STATUS EFFECT NAMED IN A SENTENCE IS A WORD THE PLAYER CAN POINT AT (Tyler 2026-12-24: "make every status effect a highlighted,
// hoverable keyword"). Every line that names one lights it, and where the pointer can reach the line (Configure Action, Talents, Character) its hover says what the effect does.
//
//   lightWords(html, on)   the first use of each status in an escaped sentence, lit. `on(id)`: the attributes that open its hover, or left out inside a tooltip
//   litNumbers(line)       a plain sentence, escaped, its numbers lit
//   statusCard(id)         that hover: { name, sub, lines }
// The word's forms, each language's own, are the text table's (src/data/text/ability.js kw_); its numbers are its row's (src/data/statuses.js). Pure strings.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/ability.js';
import { ABILITIES } from '../data/abilities.js';
import { dec } from '../data/lang.js';
import { STATUSES } from '../data/statuses.js';
import { heldMorePct } from '../core/hunt/amount.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { t } from '../render/player-text.js';

export const STATUS_WORDS = Object.freeze(['burning', 'bleed', 'chill', 'sickness', 'armor_break', 'marked', 'shield']);
const MARK = ABILITIES.hunters_mark, secs = (ms) => dec(ms / 1000);

/* what each hover's sentence is filled with */
function factsOf(id) {
  if (id === 'shield') return {};
  if (id === 'marked') return { n: heldMorePct(MARK.bonusPct * 10), secs: secs(MARK.durMs) };
  const s = STATUSES[id];
  return { secs: secs(s.durationMs), n: s.takenPm ? heldMorePct(s.takenPm) : s.armorPm ? -s.armorPm / 10 : s.maxStacks };
}
/** The hover card of status `id`. */
export const statusCard = (id) => ({ name: STATUSES[id] ? STATUSES[id].name : t('ability.name_' + id), sub: t('ability.status_effect'), lines: [t('ability.def_' + id, factsOf(id))] });

/** `line`, plain: escaped a part at a time, so an apostrophe's own code (&#39;) is never a number (Trait Effects, 2026-12-26). */
export const litNumbers = (line) => line.split(/(\d+(?:[.,]\d+)*%?)/).map((part, i) => (i % 2 ? '<b>' + part + '</b>' : esc(part))).join('');

/** `html`: one escaped sentence, or markup whose tags hold none of the words. */
export function lightWords(html, on) {
  let out = html;
  for (const id of STATUS_WORDS) {
    out = out.replace(new RegExp('(?<![\\p{L}\\p{N}_-])(?:' + t('ability.kw_' + id).split(', ').join('|') + ')(?![\\p{L}\\p{N}_-])(?![^<]*>)', 'u'), (word) => '<b class="ik-kw"' + (on ? on(id) : '') + '>' + word + '</b>');
  }
  return out;
}
