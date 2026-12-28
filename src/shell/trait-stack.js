// ════════════════════════════════════════════════════════════════════════
// src/shell/trait-stack.js — WHICH TRAITS DON'T ADD UP, said the same way everywhere a Trait is read or picked: Item Details, a Trait's own hover card,
// an item's, Reroll Trait, the Forge's two Traits and a cache's three finds. The rule is the server's (src/data/traits.js `key`): Traits of one kind count once
// on a hero, a party's once in the party, the higher rank.
//
//   stackNames(id)                    every Trait it doesn't stack with, and another copy in the party; '' for none
//   stackBrief(id)                    the first two of them and how many more, for a row that must stay on one line
//   stackHit(id, item, row, rows)     what already takes its place on that hero once the item is on (item-verdicts.js stackClash), or null
//   hitWords(hit)                     that Trait and what carries it: "Banded Oath (Copper Ring)"; an ally's copy names the ally
//   hitOnPiece(id, piece, heroes, cs) hitWords for a Rare carrying Trait `id` instead of its own, on the hero of `cs`; '' for none
// Display only. Nothing here decides what counts.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/ironhud.js';
import '../data/text/late/details.js';
import { t } from '../render/player-text.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { traitName, traitUse } from '../render/source-names.js';
import { itemName } from './widgets/bits.js';
import { rowsFor, itemOf, stackClash, stackMates } from './item-verdicts.js';
import { pieceName } from './piece-words.js';
import { tellStack } from './windows/item-tip.js';

const namesOf = (id) => { const u = traitUse(id); return u ? stackMates(id).map(traitName).concat(u.party ? [t('details.no_stack_party')] : []) : []; };
export const stackNames = (id) => namesOf(id).join(', ');
export function stackBrief(id) {
  const l = namesOf(id);
  return l.length > 3 ? l.slice(0, 2).join(', ') + ' · ' + t('ironhud.and_more', { n: l.length - 2 }) : l.join(', ');
}

/* one line of a hover card, '' for a Trait that stacks with every other */
export const stackLineHtml = (words) => (words ? '<p class="hw-tip-line"><small>' + esc(t('details.no_stack')) + '</small>' + esc(words) + '</p>' : '');
tellStack((id) => stackLineHtml(stackBrief(id)));

export const stackHit = stackClash;
export const hitWords = (hit) => (!hit ? '' : traitName(hit.id) + ' (' + (hit.hero ? hit.hero.name : hit.item.piece ? pieceName({ base: hit.item.id, signature: hit.item.signature }) : itemName(hit.item.id)) + ')');

export function hitOnPiece(id, piece, heroes, cs) {
  const rows = rowsFor(piece, heroes), row = rows.find((r) => r.hero.cs === cs);
  return row ? hitWords(stackClash(id, itemOf(piece), row, rows)) : '';
}
