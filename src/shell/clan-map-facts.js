// ════════════════════════════════════════════════════════════════════════
// src/shell/clan-map-facts.js — WHAT CAN BE SAID OF A CREATURE ON A TORN MAP, as ids (src/data/clan-map.js CLAN_MAP_FACTS).
//
// The Bestiary's own facts (monster-facts.js), at a ground's opening Depth for a party of four as the Book states them. tools/gen-clan-map.mjs writes the
// server's catalogue from this, and the Torn Map's page reads a creature's facts from it, so a scrap and the page can never disagree. Pure.
// ════════════════════════════════════════════════════════════════════════
import { DANGER_GROUNDS, openStepOf } from '../data/danger.js';
import { MONSTERS } from '../data/monsters.js';
import { monsterFactsOf } from './monster-facts.js';

const opening = (hunt) => { const row = DANGER_GROUNDS[hunt]; return { size: 4, share: 1, ...(row ? { step: openStepOf(row) } : {}) }; };
const HAD = new Map();

/** { level, health, facts: [[fact, value]] } of a creature the Bestiary holds, or null. Its Level and Health are numbers here; a scrap says them against a mark. */
export function foeSays(id) {
  if (HAD.has(id)) return HAD.get(id);
  const c = monsterFactsOf(id, null, null, opening);
  if (!c) return null;
  const facts = [['family', MONSTERS[id].cls]];
  if (c.weak) facts.push(['weapon', c.weak.weapon]);
  for (const e of c.elements) if (e.pct < 0) facts.push(['element', e.element]);
  for (const r of c.resists) facts.push(['resists', r.weapon]);
  for (const e of c.elements) if (e.pct > 0) facts.push(['wards', e.element]);
  for (const d of c.deals) if (d !== 'physical') facts.push(['deals', d]);
  facts.push(['ability', c.casts.length ? 'yes' : 'no'], ['spawn', c.homes[0].how]);
  for (const d of c.drops) if (d.band === 'common' || d.band === 'uncommon') facts.push(['drop', d.id]);
  const out = Object.freeze({ level: c.level, health: c.hp, facts });
  HAD.set(id, out);
  return out;
}
