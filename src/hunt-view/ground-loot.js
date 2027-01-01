// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/ground-loot.js — WHICH DROPS A FALLEN CREATURE SHOWS (owner 2026-12-21: "a toggle on what people want to fall out of the
// bodies"). A display preference of the character (residue `groundLoot`), picked on the HUD's loot feed (src/shell/widgets/iron-feed.js):
// everything, valuables, Rares only, or nothing. The drops themselves are the server's and every list still records all of them.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { LOOT_FALL } from '../data/hunt-vfx.js';
import { isRareItem } from '../core/rare-items.js';
import { GROUND_LOOT } from '../session/residue.js';
import { sealOf } from './loot-fall.js';
import { lootLook, worthOf } from '../session/find-worth.js';

/** The character's pick; everything when nothing is kept. */
export const groundLootOf = (cs) => (cs && cs.record && cs.record.residue && cs.record.residue.groundLoot) || GROUND_LOOT[0];

/** The pick after `mode`, round to the first. Pure. */
export const nextGroundLoot = (mode) => GROUND_LOOT[(GROUND_LOOT.indexOf(mode) + 1) % GROUND_LOOT.length];

/** Does this drop show under `mode`? A valuable is gold, a Rare, or worth at least the hero's Level in gold (at Level 5 Valuables looked like
 *  Hidden without the gold; hunting review 2026-12-23 H61). Pure. */
export function showsOnGround(mode, id, level) {
  const look = lootLook();
  if (look === 'finds') return id === LOOT_FALL.coins || !!sealOf(id) || !!worthOf(id);   // these two ways ask nothing: no Show Loot
  if (look === 'chest') return !!sealOf(id);
  if (mode === 'none') return false;
  if (sealOf(id)) return true;   // a seal is never less than a Rare
  if (mode === 'rare') return isRareItem(id);
  if (mode === 'value') return id === LOOT_FALL.coins || isRareItem(id) || ((ITEMS[id] && ITEMS[id].v) || 0) >= (level || 1);
  return true;
}
