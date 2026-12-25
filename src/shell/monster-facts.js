// ════════════════════════════════════════════════════════════════════════
// src/shell/monster-facts.js — ONE MONSTER'S FACTS, FROM THE ROWS THE ENGINE FIGHTS WITH.
//
// Tyler 2026-11-09: every monster's stats are visible in the game, so players choose their own hunts; and
// (2026-11-08) the formulas are public. PURE, no DOM: the page (src/shell/windows/monster.js) only writes
// what this answers, and this types no number of its own. Each fact is read from the row the server's
// catalogue is generated from (src/data/monsters.js), through the function the engine itself calls:
//   Health, Max Hit, a kill's Level XP and gold   ground-fight.js fightOf: the engine's own functions on the ground the page was opened from,
//                 at the depth this hero hunts it and for the heroes in its party (`at`, the systems audit 2026-12-22 item 2: the catalogue's
//                 612 Health stood on the page of a Rat King fought at over 1,600)
//   Depth         that depth, "5 of 20" (drop-rate.js depthOf), on a ground of the Danger scale
//   Abilities     the area spells the row the fight plays casts (monster-spells.js)
//   Attack Speed  combat.js COMBAT_BALANCE.tickMs, the one basic-attack interval
//   Damage Type   physical, the plain blow's (hunt-spawn.js gives it no element), then each element its spells hit with (ground-fight.js damageTypesOn)
//   Weak to       the row's weaponWeak, paid by combat.js WEAKNESS_BONUS, on every hit (src/core/hunt/damage.js typePm); a type it resists the same way
//   Elements      core/elements.js elementPermille, for each element of data/elements.js
//   drops         every row of its table, its chance on one kill by the roller's own sum (drops.js
//                 effectiveDropChance) with the monster's own drop bonus (combat.js weaknessInfo),
//                 before any hero's bonus; and what the item is for (item-lore.js: the windows that spend
//                 it, each a place a link opens, then its other uses in the item tip's words); only the rows the hero's
//                 own way can land (prize-fit.js lootShareOf over its worn set, the server's personal-loot filter), at the share it lands
//   where         the open grounds it stands on, or that a bigger pull brings it to (hunt-ground-facts.js)
// A server-revealed surprise row (`lucky`, `salvage`) stays unlisted,
// as on the ground's page.
// ════════════════════════════════════════════════════════════════════════
import { MONSTERS, shownLevelOf } from '../data/monsters.js';
import { ITEMS } from '../data/items.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { huntName } from '../session/party-sections.js';
import { OPEN_GROUNDS } from '../data/hunt-grounds.js';
import { fightOf, fightersOn, rowsOn, damageTypesOn, dropMods, signaturesOn } from './ground-fight.js';
import { DEPTHS } from '../data/danger.js';
import { depthOf } from '../core/drop-rate.js';
import { castsOf } from '../data/monster-spells.js';
import { isAttack } from '../data/foe-attacks.js';
import { onScale } from '../session/danger-sections.js';
import { shownBand } from './hunt-list.js';
import { ELEMENTS } from '../data/elements.js';
import { elementPermille } from '../core/elements.js';
import { COMBAT_BALANCE, WEAKNESS_BONUS, weaknessInfo } from '../core/combat.js';
import { bandOf, effectiveDropChance } from '../core/drops.js';
import { lootShareOf } from '../core/prize-fit.js';
import { residentsOf, bigPullOf } from './hunt-ground-facts.js';
import { nameOf } from '../render/source-names.js';
import { worksOn } from './imbue-hints.js';
import { usePlaces, usesOf } from './item-lore.js';
import { skillName } from './widgets/bits.js';
import { t } from '../render/player-text.js';

const pctOf = (mult) => Math.round((mult - 1) * 100);

/**
 * The open grounds monster `id` lives on, lowest floor first: [{ hunt, name, band: [lo, hi], how, ground }].
 * `how` is its share of the spawn points in words ('common' | 'uncommon' | 'rare'), 'boss', or 'pull' for a creature
 * only a harder hunt summons (Normal is the room as built for every group, Tyler 2026-11-11).
 */
export function homesOf(id) {
  const out = [];
  for (const g of Object.values(OPEN_GROUNDS)) {
    const here = residentsOf(g.hunt).find((r) => r.id === id);
    if (!here && !bigPullOf(g.hunt).some((r) => r.id === id)) continue;
    const row = HUNT_INDEX[g.hunt] || {};
    out.push({ hunt: g.hunt, name: huntName(g.hunt), band: shownBand(g.hunt), ground: g,
      how: !here ? 'pull' : here.boss ? 'boss' : here.band });
  }
  return out.sort((a, b) => ((a.band || [0])[0] - (b.band || [0])[0]) || (a.name < b.name ? -1 : 1));
}

/* every creature with a home (homesOf), listed once: the Wiki and the Character window ask it of each monster there is */
let MET = null;
const met = () => (MET = MET || new Set(Object.values(OPEN_GROUNDS).flatMap((g) => [...residentsOf(g.hunt), ...bigPullOf(g.hunt)].map((r) => r.id))));

/** Is `id` a monster a player can meet (it lives on an open ground)? The page shows no other. */
export function isMet(id) {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(MONSTERS, id) && met().has(id);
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
 * Monster `id`'s facts, or null for a monster no open ground holds:
 * { id, name, family, level, boss, depth: { at, of } | null, hp, maxHit, swingMs, casts: [names], deals: [element ids], imbues: [names of the imbuements that work on it],
 *   weak: { weapon, damagePct, accuracyPct } | null, resists: [{ weapon, damagePct }] (LESS taken), elements: [{ element, pct }] (pct LESS taken, negative = more), xp (each hero's), gold: [lo, hi] (the
 *   party's), drops: [{ id, name, band, chance (this hero's), uses: [{ words, place }] }], homes (homesOf) },
 * on the ground hunt `from` names, else its first. `equipment` (the server's worn set): a gear row this hero never
 * lands is left out, and another weight's armor or another kind of weapon reads at the share the server pays it. `atOf(hunt)`: where this hero hunts that ground, { step, level, size } (ground-fight.js).
 */
export function monsterFactsOf(id, from = null, equipment = null, atOf = null) {
  if (!isMet(id)) return null;
  const row = MONSTERS[id];
  const homes = homesOf(id);
  const g = (homes.find((h) => h.hunt === from) || homes[0]).ground;
  const scale = onScale(g.hunt), at = Object.assign({ equipment }, atOf ? atOf(g.hunt) : null);
  const fight = fightOf(g, id, at);
  const weak = weaknessInfo(row, { weaponType: row.weaponWeak });
  const share = lootShareOf(equipment) || (() => 1);
  const mods = dropMods(g, id, at);
  const depth = scale && Number.isInteger(at.step) ? depthOf(g.id, at.step) : null;
  return {
    id, name: row.name || id, family: row.className || row.family || '', level: shownLevelOf(row), boss: row.boss === true,
    depth: depth ? { at: depth, of: DEPTHS } : null,
    hp: fight.hp,
    maxHit: fight.maxHit,
    swingMs: COMBAT_BALANCE.tickMs,
    imbues: worksOn(id, damageTypesOn(g, [id])),
    casts: castsOf(fightersOn(g)[id] || row).filter((s) => !isAttack(s)).map((s) => nameOf(s) || s),
    deals: damageTypesOn(g, [id]),
    weak: weak.matched ? { weapon: row.weaponWeak, damagePct: pctOf(WEAKNESS_BONUS.damage), accuracyPct: pctOf(weak.accuracyMult) } : null,
    resists: (row.weaponResist || []).map((weapon) => ({ weapon, damagePct: -pctOf(WEAKNESS_BONUS.resist) })),
    elements: ELEMENTS.map((element) => ({ element, pct: (1000 - elementPermille(row, element)) / 10 })).filter((e) => e.pct !== 0),
    xp: fight.xp,
    gold: fight.gold,
    drops: ((rowsOn(g)[id] || row).drops || []).filter((d) => d && d.id && d.lucky !== true && d.salvage !== true && share(d) > 0).map((d) => ({
      id: d.id, name: (ITEMS[d.id] && ITEMS[d.id].n) || d.id, band: bandOf(d),
      chance: effectiveDropChance(d, mods) * share(d),
      uses: usesFor(d.id),
    })).concat(signaturesOn(g, id, at).filter((s) => share({ id: s.base }) === 1).map((s) => ({ id: s.id, name: s.name, band: 'signature', chance: s.chance, uses: usesFor(s.id) }))),
    homes,
  };
}
