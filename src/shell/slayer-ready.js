// ════════════════════════════════════════════════════════════════════════
// src/shell/slayer-ready.js — THE SLAYER TITLES A HERO CAN CLAIM NOW: the Bestiary's page, its index, the Book's icon and the alert read this one
// answer (windows/book-iron/model.js, widgets/iron-slayer.js), so none offers a title another doesn't.
//
//   readyTitles(titles, kills)   creature ids, in the catalogue's order. `titles`: character-sections.js titlesOf; `kills`: this hero's own, by
//                                creature, as the server's log counts them (session/hunt-records.js logOf). PURE
// hr_title_buy counts the kills again before it gives one: this offers a press, and grants nothing.
// ════════════════════════════════════════════════════════════════════════
import { SLAYER_TITLES } from '../data/slayer-titles.js';

const ROWS = Object.freeze(Object.entries(SLAYER_TITLES).map(([id, r]) => Object.freeze({ id, creature: r.monsters[0], kills: r.kills })));

export function readyTitles(titles, kills) {
  if (!titles || !titles.slayer || !kills) return [];
  const held = new Set(titles.rows.filter((r) => r.held).map((r) => r.id));
  return ROWS.filter((r) => kills[r.creature] >= r.kills && !held.has(r.id)).map((r) => r.creature);
}
