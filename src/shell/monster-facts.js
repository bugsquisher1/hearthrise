// ════════════════════════════════════════════════════════════════════════
// src/shell/monster-facts.js — ONE MONSTER'S FACTS, FROM THE ROWS THE ENGINE FIGHTS WITH.
//
// Tyler 2026-11-09: every monster's stats are visible in the game, so players choose their own hunts; and
// (2026-11-08) the formulas are public. PURE, no DOM: the page (src/shell/windows/monster.js) only writes
// what this answers, and this types no number of its own. Each fact is read from the row the server's
// catalogue is generated from (src/data/monsters.js), through the function the engine itself calls:
//   Health        the row's HP as the ground builds it (src/core/hunt/dial.js atTier, no dial), the same for every group size (Tyler 2026-11-08)
//   Max Hit       combat.js monsterMaxHit, the ceiling the engine rolls a landed blow under (the game's label, Tyler 2026-11-11)
//   Attack Speed  combat.js COMBAT_BALANCE.tickMs, the one basic-attack interval
//   Damage Type   physical: the engine gives a monster's blow no element (hunt-spawn.js)
//   Weak to       the row's weaponWeak, paid by combat.js WEAKNESS_BONUS
//   Elements      core/elements.js elementPermille, for each element of data/elements.js
//   a kill pays   the row's xp and gp, whole, shared by who was there (hunt-rewards.js payKill)
//   drops         every row of its table, its chance on one kill by the roller's own sum (drops.js
//                 effectiveDropChance) with the monster's own drop bonus (combat.js weaknessInfo),
//                 before any hero's bonus; and what the item is for (item-lore.js: the windows that spend
//                 it, each a place a link opens, then its other uses in the item tip's words); only the rows the hero's
//                 own way can land (prize-fit.js lootFitOf over its worn set, the server's personal-loot filter)
//   where         the open grounds it stands on, or that a bigger pull brings it to (hunt-ground-facts.js)
// ONE DIFFICULTY FOR EVERY GROUP SIZE (Tyler 2026-11-08): the numbers are Normal's, the same alone or in a party.
// A boss whose hall is built for a group says so in the Hunts list's own words (hunt-list.js partyNote). How deep a ground is hunted moves
// these numbers (the Danger scale's step: the Hunts page says the depth). A server-revealed surprise row (`lucky`, `salvage`) stays unlisted,
// as on the ground's page.
// ════════════════════════════════════════════════════════════════════════
import { MONSTERS, monsterLevelOf } from '../data/monsters.js';
import { ITEMS } from '../data/items.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { huntName } from '../session/party-sections.js';
import { OPEN_GROUNDS } from '../data/hunt-grounds.js';
import { atTier } from '../core/hunt/dial.js';
import { partyNote, shownBand } from './hunt-list.js';
import { ELEMENTS, PHYSICAL } from '../data/elements.js';
import { elementPermille } from '../core/elements.js';
import { COMBAT_BALANCE, WEAKNESS_BONUS, monsterMaxHit, weaknessInfo } from '../core/combat.js';
import { bandOf, effectiveDropChance } from '../core/drops.js';
import { lootFitOf } from '../core/prize-fit.js';
import { residentsOf, bigPullOf } from './hunt-ground-facts.js';
import { usePlaces, usesOf } from './item-lore.js';
import { skillName } from './widgets/bits.js';
import { t } from '../render/player-text.js';

const pctOf = (mult) => Math.round((mult - 1) * 100);

/**
 * The open grounds monster `id` lives on, lowest floor first: [{ hunt, name, band: [lo, hi], how, warn, ground }].
 * `how` is its share of the spawn points in words ('common' | 'uncommon' | 'rare'), 'boss', or 'pull' for a creature
 * only a harder hunt summons (Normal is the room as built for every group, Tyler 2026-11-11). `warn`: for a boss whose hall is built for a group, the Hunts list's warning; else ''.
 */
export function homesOf(id) {
  const out = [];
  for (const g of Object.values(OPEN_GROUNDS)) {
    const here = residentsOf(g.hunt).find((r) => r.id === id);
    if (!here && !bigPullOf(g.hunt).some((r) => r.id === id)) continue;
    const row = HUNT_INDEX[g.hunt] || {};
    const grouped = !!here && here.boss && g.pockets.some((p) => p.forParty && p.spawns.some((s) => s.monster === id));
    out.push({ hunt: g.hunt, name: huntName(g.hunt), band: shownBand(g.hunt), ground: g,
      how: !here ? 'pull' : here.boss ? 'boss' : here.band, warn: grouped ? partyNote(g.hunt) : '' });
  }
  return out.sort((a, b) => ((a.band || [0])[0] - (b.band || [0])[0]) || (a.name < b.name ? -1 : 1));
}

/** Is `id` a monster a player can meet (it lives on an open ground)? The page shows no other. */
export function isMet(id) {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(MONSTERS, id) && homesOf(id).length > 0;
}

/* What a dropped item is for: the windows that spend it (each a place a link opens), then the uses no window stands for
   (burn it, eat it, wear it, sell it), in the item tip's own words. A line the tip writes for a place already linked is left out:
   it is found by the same text rows the tip reads, never by its wording. */
function usesFor(item) {
  const places = usePlaces(item);
  const said = new Set([t('item.plant_it'), t('item.house_asks'), t('item.temper_asks')]);
  const heads = places.filter((p) => p.place && p.place.kind === 'job' && p.place.trade).map((p) => t('item.used_in', { skill: skillName(p.place.trade), items: '' }));
  const rest = usesOf(item).filter((words) => !places.length || (!said.has(words) && !heads.some((h) => words.startsWith(h))));
  return places.concat(rest.map((words) => ({ words, place: null })));
}

/**
 * Monster `id`'s facts on Normal, the same for every group size, or null for a monster no open ground holds:
 * { id, name, family, level, boss, hp, maxHit, swingMs, deals, weak: { weapon, damagePct, accuracyPct } | null,
 *   elements: [{ element, pct }] (pct LESS taken, negative = more), xp, gold: [lo, hi],
 *   drops: [{ id, name, band, chance, uses: [{ words, place }] }], homes (homesOf),
 *   tiers: [{ tier, hpPm, dmgPm }] (each harder tier's dials, permille of Normal, on the ground hunt `from` names, else its first) }.
 * `equipment` (the server's worn set): a gear row its way does not wear is left out, as the server never pays it to this hero.
 */
export function monsterFactsOf(id, from = null, equipment = null) {
  if (!isMet(id)) return null;
  const row = MONSTERS[id];
  const homes = homesOf(id);
  const home = homes.find((h) => h.hunt === from) || homes[0];
  /* the row as the ground builds it: the engine's own read with no dial (pull-cycle.js spawns it so) */
  const fights = atTier(row, null);
  const top = monsterMaxHit(fights);
  const weak = weaknessInfo(row, { weaponType: row.weaponWeak });
  const lone = weaknessInfo(row, null);
  const fit = lootFitOf(equipment);
  return {
    id, name: row.name || id, family: row.className || row.family || '', level: monsterLevelOf(row), boss: row.boss === true,
    hp: Math.max(1, fights.hp || 1),
    maxHit: top,
    swingMs: COMBAT_BALANCE.tickMs,
    deals: PHYSICAL,
    weak: weak.matched ? { weapon: row.weaponWeak, damagePct: pctOf(WEAKNESS_BONUS.damage), accuracyPct: pctOf(weak.accuracyMult) } : null,
    elements: ELEMENTS.map((element) => ({ element, pct: (1000 - elementPermille(row, element)) / 10 })).filter((e) => e.pct !== 0),
    xp: Math.round(fights.xp || 0),
    gold: Array.isArray(row.gp) ? [row.gp[0], row.gp[1]] : [0, 0],
    drops: (row.drops || []).filter((d) => d && d.id && d.lucky !== true && d.salvage !== true && (!fit || fit(d) === true)).map((d) => ({
      id: d.id, name: (ITEMS[d.id] && ITEMS[d.id].n) || d.id, band: bandOf(d),
      chance: effectiveDropChance(d, { dropMult: lone.dropMult }),
      uses: usesFor(d.id),
    })),
    homes,
  };
}
