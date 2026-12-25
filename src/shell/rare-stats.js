// src/shell/rare-stats.js — A RARE'S OWN NUMBERS (prototype, not for release: Tyler's proposal of 2026-12-25). A Rare's rarity adds item Levels the fight
// counts (core/gear-level.js), but the card printed the plain piece's attributes beside them, so a Rare read as worse than a Fine plain piece.
//   rowAt(id, plus)   the catalogue row of `id` as it stands `plus` item Levels up, by the one stat formula; penalties stay the plain piece's
import { ITEMS } from '../data/items.js';
import { statsOfRow } from '../core/gear-stats.js';
import { GEAR_STAT_FIELDS } from '../data/gear-profiles.js';

const MADE = new Map();
export function rowAt(id, plus = 0) {
  const it = ITEMS[id];
  if (!it || !(plus > 0)) return it;
  const key = id + '|' + plus;
  if (!MADE.has(key)) {
    const s = statsOfRow({ ...it, statsAs: id, levelsUp: plus }, undefined, ITEMS), bare = Object.fromEntries(Object.entries(it).filter(([k]) => !GEAR_STAT_FIELDS.includes(k)));
    MADE.set(key, s ? { ...bare, ...s } : it);
  }
  return MADE.get(key);
}
