// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-summary-lines.js — THE HUNT SUMMARY'S ITEM ROWS: Top loot, Supplies and the Rares the hunt found.
//
// Split from windows/hunt-summary.js (client-module-size MS-1) when Top loot learned to say who a find is for (../loot-for.js, thread
// "Add real sell-or-use loot choices", 2026-12-13). Paint only: every row is the card's, from the server's sections.
// ════════════════════════════════════════════════════════════════════════
import { rows, text, element } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { itemName, itemIconHtml } from '../widgets/bits.js';
import { withNeed } from '../gear-gate.js';
import { ruleWords } from '../item-lore.js';
import { pieceName, traitWords, standingWord, levelWords, standingClass } from '../piece-words.js';
import { t } from '../../render/player-text.js';
import { MONSTERS } from '../../data/monsters.js';

const li = (doc, markup) => element(doc, markup);

/* A loot or supply line, as the Bag and the analyzer show an item: its pixel icon, its name (where a supply came
   from under it, or who a find is for: `use`), the count at the right. `items`: [{ it, n, from, use, by }] (`by` a party's finder, so two
   heroes' finds of one item are two rows); the icon is written once per row. */
export function itemLines(host, ctx, items) {
  rows(host, items, {
    key: (x) => x.it + '|' + (x.from || '') + '|' + (x.by || ''),
    build: (x) => li(ctx.doc, '<li class="hsum-item"><span class="hsum-ico">' + itemIconHtml(ctx.glyphs, x.it) + '</span>'
      + '<span class="hsum-name"><b></b><small></small></span><span class="hsum-n"></span></li>'),
    patch: (el, x) => {
      text(el.querySelector('b'), itemName(x.it));
      text(el.querySelector('small'), x.use || withNeed(ctx.character, x.it, x.from === 'store' ? t('summary.from_store') : x.from ? t('summary.from_bag') : ''));
      text(el.querySelector('.hsum-n'), '×' + whole(x.n));
    },
  });
}

/* A RARE'S ROW: its icon, its standing (and who found it, a mate's) and its item Level (piece-words.js levelWords: never 0), its name and
   Traits, and what each Trait does under them. */
export function rareLines(host, ctx, list) {
  rows(host, list, {
    key: (x) => x.p.id,
    build: (x) => li(ctx.doc, '<li class="hsum-item hsum-rare ' + standingClass(x.p) + '"><span class="hsum-ico">' + itemIconHtml(ctx.glyphs, x.p) + '</span>'
      + '<span class="hsum-name"><small></small><b></b><span class="hsum-traits"></span><span class="hsum-rule"></span></span></li>'),
    patch: (el, x) => {
      text(el.querySelector('small'), [x.by ? t('summary.rare_by', { standing: standingWord(x.p), name: x.by }) : standingWord(x.p), levelWords(x.p)].filter(Boolean).join(' · '));
      text(el.querySelector('b'), pieceName(x.p));
      text(el.querySelector('.hsum-traits'), traitWords(x.p));
      text(el.querySelector('.hsum-rule'), ruleWords(x.p, ctx.character));
    },
  });
}

/** A boss beaten for the first time on this card's hunt: its monster id, or null. The boss before one it calls to its side (Krell before Captain Hask). */
export const bossWon = (card) => {
  const won = card && !card.live ? (card.first || []).filter((m) => MONSTERS[m] && MONSTERS[m].boss === true) : [];
  return won.find((m) => !MONSTERS[m].add) || won[0] || null;
};
/** The boss whose fall ended the hunt (the Gnawler's ends the Mill Cellar's): its name, for the report's head, or ''. */
export const wonOver = (card) => (bossWon(card) && card.reason === 'outgrown' ? MONSTERS[bossWon(card)].name : '');
