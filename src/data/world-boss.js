// ════════════════════════════════════════════════════════════════════════
// src/data/world-boss.js — THE WORLD BOSS: ONE POOL THE WHOLE SERVER EMPTIES, FROM EACH PARTY'S OWN ROOM.
//
// docs/design/overhaul/review/06-designer-rulings-w1.md section 2 (owner approved 2026-11-22). Each account sends its own four into its own copy of
// the Mill Pond. Mossback never dies there: when his health is empty he slips under the water, the fall counts as points, and he
// stands again DANGER.respawnMs later. Every account's points come off one health pool. The server alone writes a point, the pool and a reward
// (supabase/migrations/1562-world-boss.sql); the browser names no number.
//
// THE ROOM IS ON THE DANGER SCALE (src/data/danger.js EVENT_GROUNDS), so Risk, the climb, the fall back and a hunt with the browser closed are
// the open grounds' own. It is on no list: one verb opens it, hr_world_boss_enter, while the event's window and its switch are open.
//
// POINTS. A fall is worth WORLD_BOSS.fallPoints x (1 + PAY.payStepXp) ^ gap: the same depth rule a kill's Level XP reads, where the gap is the step he fell
// at less the step the party's highest Level calls for (EVENT_GROUNDS refStep, levelSteps a Level over refLevel). So an hour is worth the same points at
// Level 13 and at Level 100, a party that plays above its Level earns more, and a high-Level party gains nothing by standing at a low step.
// fallPoints is set so the reference four on Steady earns pointsPartyHour in an hour (MEASURED: tools/balance-program/world-boss.mjs).
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { CLAN_BOSS_GROUNDS, CLAN_BOSS_HUNTS, CLAN_BOSS_MONSTERS } from './clan-boss.js';

const freeze = Object.freeze;
const rows = (...list) => freeze(list.map(([monster, x, y]) => freeze({ monster, x, y })));

export const WORLD_BOSS = freeze({
  event: 'mossback', switch: 'event_world_boss', hunt: 'mill_pond', monster: 'mossback', mode: 'world_boss',
  minLevel: 13,
  /* one party hour on Steady at the step its Level calls for, in points, and one fall's worth there */
  pointsPartyHour: 1000,
  fallPoints: 27,
  /* the pool in party hours: never under poolFloorHours, else poolHoursEach for each account active in the week before the window, that
     second part moved each time by at most resizeMaxPm toward him falling at resizeAimHour, from how long he took last time */
  poolFloorHours: 12, poolHoursEach: 3, resizeAimHour: 48, resizeMaxPm: 250,
});

/* THE MARKS, in party hours of the account's own points: once each in a window, never by rank, and still paid after he falls. buffDays add up. */
export const WORLD_BOSS_MARKS = freeze([
  freeze({ mark: 1, hours: 2, buffDays: 7, trophy: 'mossbacks_claw' }),
  freeze({ mark: 2, hours: 6, cloak: true }),
  freeze({ mark: 3, hours: 12, buffDays: 7 }),
]);
/* Mark 1's buff: every hero of the account deals this much more damage, on every hunt. */
export const WORLD_BOSS_BUFF = freeze({ damagePm: 50 });

/* THE ROOMS: the clan boss's (src/data/clan-boss.js) stands beside his, so every list of event rooms holds both. His: the Mosslight Springs, the clearing at the head of the brook where the bears drink (the Glade's own map until his art lands). */
export const WORLD_BOSS_GROUNDS = freeze({
  [WORLD_BOSS.hunt]: freeze({
    id: WORLD_BOSS.hunt, hunt: WORLD_BOSS.hunt, map: 'mosslight_glade', worldBoss: true, mode: WORLD_BOSS.mode,
    start: freeze([freeze([46, 11]), freeze([45, 11]), freeze([47, 11]), freeze([46, 12])]),
    pockets: freeze([freeze({ room: freeze([40, 1, 57, 8]), spawns: rows([WORLD_BOSS.monster, 50, 4]),
      adds: rows(['mossback_poacher', 44, 3], ['mossback_poacher', 56, 6]) })]),
    route: freeze([0]), respawnMs: 15000, pullDist: 1.5, groupFit: 'both',
    /* food, drink, ammunition and runes cost nothing in his room and none leaves the bag: he pays no gold, so a party on its own supplies lost about 4,500 gp
       an hour there (played 2026-12-23) while the Glade paid it 40,000 (src/core/action-rules.js FREE SUPPLIES) */
    freeSupplies: true,
  }),
  ...CLAN_BOSS_GROUNDS,
});
export const WORLD_BOSS_HUNTS = freeze([freeze({
  id: WORLD_BOSS.hunt, region: 'greenhaven', name: 'The Mill Pond', theme: 'World boss',
  worldBoss: true, band: freeze([WORLD_BOSS.minLevel, 200]), spawns: freeze([freeze({ monster: WORLD_BOSS.monster, w: 1 })]),
  family: 'Mammal', art: WORLD_BOSS.monster, travelS: 0, pull: 1, respawnMs: 15000 }), ...CLAN_BOSS_HUNTS]);
/** Is `hunt` an event's room: one door of its own, and a hunt the event can send home. */
export const isEventRoom = (hunt) => WORLD_BOSS_HUNTS.some((h) => h.id === hunt);

/* HIS ROWS (monsters.js folds them in). On the formula (monster-formula.js) his health, blows and aim are the boss role's at the room's refLevel; the
   typed ones are the same row off the scale. No coin and no drops: the marks are the reward. `worldBoss` keeps him out of the Bestiary. His
   poachers pay nothing (xp 0) and leave with him. */
const quiet = freeze({ formation: true, worldBoss: true, gp: freeze([0, 0]), drops: freeze([]) });
export const WORLD_BOSS_MONSTERS = freeze({
  mossback: freeze({ name: 'Mossback', icon: '🐻', tier: 3, level: 41, cls: 'mammal', family: 'Mammal', ...quiet, boss: true, role: 'brute',
    elements: freeze({ ember: -15, frost: 25 }), spells: freeze(['mossback_swipe', 'mossback_slam']),
    hp: 6000, atk: 60, aim: 60, evasion: 30, def: 10, xp: 1000, speed: 3000,
    phases: freeze({ addsPm: 500, enragePm: 250, enrageAtkPm: 1400, guardPm: 800, hasten: freeze({ spell: 'mossback_slam', cdPm: 500 }) }) }),
  mossback_poacher: freeze({ name: 'Glade Poacher', icon: '🏹', tier: 2, level: 41, cls: 'human', family: 'Human', ...quiet, add: true, role: 'shooter',
    hp: 260, atk: 24, aim: 60, evasion: 24, def: 5, xp: 0, speed: 3400 }),
  ...CLAN_BOSS_MONSTERS,
});
/* His two spells: the marked Swipe a tank takes and the party's slam, which comes twice as often once he is enraged. */
export const WORLD_BOSS_SPELLS = freeze({
  mossback_swipe: freeze({ n: 'Swipe', shape: 'cone', len: 2, range: 1, windupMs: 1600, cdMs: 12000, hitPm: 2000, element: null }),
  mossback_slam: freeze({ n: 'Slam', shape: 'group', range: 6, windupMs: 2000, cdMs: 20000, hitPm: 400, element: null }),
});

/* HIS CLAW: the account's trophy, once, the first time Mark 1 is claimed. Kept like the Rat King's Crown, and the shop bids nothing for it. */
export const WORLD_BOSS_TROPHY = freeze({ id: 'mossbacks_claw', row: freeze({ n: "Mossback's Claw", icon: '🐾', v: 0, type: 'trophy', tag: 'trophy', rarity: 'legendary' }),
  line: "A claw Mossback broke off in the mill wall. It's as long as your hand, with moss grown into the root" });

/* THE MOSSBACK CLOAK (Mark 2): four cuts, one a way to fight, on the rungs of the cloak ladder a player can reach. Each is the plain cloak of its rung
   (every number copied: `twin`) plus ONE attribute the engine reads. A higher rung joins once its plain cloak has a source, never before: his
   cloak is a sidegrade, not the only way to a tier (tests/world-boss-db.mjs WB-DATA). Mark 2 pays one: the highest rung at or under the hero's Level, in the hero's own cut.
     `at`  the attribute's size by the rung's place in WORLD_BOSS_CLOAK_TWINS (special-attributes.js: 2 levels, Defense 1; Focus 2%, permille) */
export const WORLD_BOSS_CLOAK_TWINS = freeze(['woolen_cloak', 'houndskin_cloak', 'warband_bulwark']);
export const WORLD_BOSS_CLOAK_CUTS = freeze({
  defense: freeze({ word: 'Defense', field: 'defensePlus', at: freeze([1, 1, 1]), roles: freeze(['tank']) }),
  melee: freeze({ word: 'Melee', field: 'meleePlus', at: freeze([2, 2, 2]), roles: freeze(['melee_dps']) }),
  ranged: freeze({ word: 'Ranged', field: 'rangedPlus', at: freeze([2, 2, 2]), roles: freeze(['ranger', 'skirmisher']) }),
  focus: freeze({ word: 'Focus', perk: 'focus', at: freeze([20, 20, 20]), roles: freeze(['mage', 'healer']) }),
});
export const cloakId = (cut, rung) => 'mossback_cloak_' + cut + '_' + (rung + 1);
/** Every cloak as { id, cut, rung, twin }, rung by rung. */
export const WORLD_BOSS_CLOAKS = freeze(WORLD_BOSS_CLOAK_TWINS.flatMap((twin, rung) => Object.keys(WORLD_BOSS_CLOAK_CUTS).map((cut) =>
  freeze({ id: cloakId(cut, rung), cut, rung, twin }))));
/* A cloak's line: what its rung is made of, then how its cut is made. */
const CLOAK_CLOTH = freeze(['Rough wool', 'Houndskin', 'An old war banner']);
const CLOAK_CUT = freeze({ defense: 'cut wide to cover a shield arm', melee: 'cut short to free the sword arm', ranged: 'slit at the side to clear a quiver', focus: 'hemmed with moss that smells of rain' });
export const worldBossCloakLine = (c) => CLOAK_CLOTH[c.rung] + ' lined with Mossback\'s fur, ' + CLOAK_CUT[c.cut];

/** The item rows, { id: row }, from the catalogue `items` they join: his claw, and each cloak its twin's row with every field copied, its own name,
    its one attribute and `statsAs` (worn, sized and priced as its twin). `event`: no list of what comes next or what trades names it while he is off
    (skill-unlocks.js, market-model.js searchIds). Throws when a twin is missing. Pure. */
export function worldBossItems(items) {
  /** @type {Record<string, any>} */
  const out = { [WORLD_BOSS_TROPHY.id]: { ...WORLD_BOSS_TROPHY.row } };
  for (const c of WORLD_BOSS_CLOAKS) {
    const base = items && Object.hasOwn(items, c.twin) ? items[c.twin] : null, cut = WORLD_BOSS_CLOAK_CUTS[c.cut];
    if (!base) throw new Error('src/data/world-boss.js: ' + c.id + ' has no twin ' + c.twin);
    out[c.id] = { ...base, n: 'Mossback ' + cut.word + ' Cloak', rarity: 'unique', event: true, statsAs: c.twin,
      ...(cut.perk ? { jewelPerks: { [cut.perk]: cut.at[c.rung] } } : { [cut.field]: cut.at[c.rung] }) };
  }
  return out;
}
