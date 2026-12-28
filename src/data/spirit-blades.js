// ════════════════════════════════════════════════════════════════════════
// src/data/spirit-blades.js — SPIRIT BLADES: MAGIC FOUGHT FROM THE FRONT ROW (Tyler 2026-12-27, in place of the sword used alone)
//
// Nothing in the hands. Three glowing blades circle the hero and cut what stands close; abilities send them out and call them back.
// A BLADE HOME takes `guardPm` off the damage its hero takes; one sent out takes nothing off until it returns
// (src/core/hunt/spirit-blades.js). A basic attack is ONE attack, one roll, shown as three strikes: a critical hit, a leech, a
// weakness and Magic experience are read once.
//
// With them in the game THE SWORD ALONE IS ARCHIVED, never deleted (Tyler, the same day): its nine abilities and three Talent Trees leave the
// tables (`SWORD_ALONE.archived`), their rows stay in the code, and a sword held without a shield plays Sword and Shield's. `archived` false
// puts them all back beside Spirit Blades (tests/hunt-core/fixtures/h4.js swordAlone plays the kept cases that way).
//
// The numbers were set by hunts of real players' parties on Bold at Depth 25 (tools/real-parties/changes/spirit-blades.mjs).
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

export const SPIRIT_BLADES = Object.freeze({
  /* false = in no table */
  live: true,
  /* the discipline, the role key and the gear profile, one id */
  key: 'spirit_blades',
  /* how many circle the hero, and what each one home takes off the damage it takes, permille */
  count: 3,
  guardPm: 40,
});

/** The sword used alone, kept in the code while its abilities and trees are out of the tables. */
export const SWORD_ALONE = Object.freeze({ key: 'sword', archived: true });

const FIGHT = Object.freeze([Object.freeze({ metric: 'in_fight', op: 'eq', value: true })]);
const when = (metric, op, value) => Object.freeze([Object.freeze({ metric, op, value })]);
const row = (o) => ({ disciplines: [SPIRIT_BLADES.key], ...o });

/* THE ABILITIES. `blades`: how many leave the hero, for `awayMs`; the cast waits until that many are home. `recalls`: every blade away comes
   home. */
export const BLADE_ABILITIES = Object.freeze([
  row({ id: 'there_and_back', n: 'There and Back', type: 'primary', takes: 'power_strike', lane: 'offense', cdMs: 6000, mana: 6, target: 'line', len: 3,
    hitPm: 480, base: [4, 7], returns: true, interrupts: true, blades: 1, awayMs: 2000, trigger: FIGHT }),
  row({ id: 'burning_blades', n: 'Burning Blades', type: 'rune', takes: 'flame_strike', lane: 'support', cdMs: 10000, mana: 10, rune: 'chalked_fire_rune',
    target: 'self', selfStatus: 'burning_blades', selfStacks: 3, element: 'ember', magicXpMult: 250, versions: [10, 12, 14, 17, 21], trigger: FIGHT }),
  row({ id: 'called_home', n: 'Called Home', type: 'recovery', takes: 'mend', lane: 'offense', cdMs: 10000, mana: 10, target: 'ring', r: 2, maxHits: 8,
    hitPm: 300, base: [3, 6], leechPm: 400, recalls: true, perBlade: true, trigger: when('blades_away', 'gte', 2) }),
  row({ id: 'wide_orbit', n: 'Wide Orbit', type: 'area', takes: 'turning_cut', lane: 'offense', cdMs: 8000, mana: 8, unlock: 5, target: 'ring', r: 2, maxHits: 8,
    hitPm: 560, base: [4, 7], blades: 3, awayMs: 3000 }),
  row({ id: 'crossed_blades', n: 'Crossed Blades', type: 'protection', counter: true, takes: 'parry', lane: 'support', cdMs: 10000, mana: 10, unlock: 10, target: 'enemy',
    status: 'parried', blades: 3, awayMs: 2000, trigger: when('target_winding_up', 'eq', true) }),
  row({ id: 'stuck_fast', n: 'Stuck Fast', type: 'primary', pair: 'there_and_back', lane: 'offense', cdMs: 8000, mana: 6, unlock: 25, target: 'enemy', reach: 3,
    hitPm: 400, interrupts: true, status: 'stuck_fast', blades: 1, awayMs: 6000, trigger: FIGHT }),
  row({ id: 'frozen_blades', n: 'Frozen Blades', type: 'rune', pair: 'burning_blades', lane: 'support', cdMs: 10000, mana: 10, unlock: 35, rune: 'chalked_ice_rune',
    target: 'self', selfStatus: 'frozen_blades', selfStacks: 3, element: 'frost', magicXpMult: 250, versions: [10, 12, 14, 17, 21], trigger: FIGHT }),
  row({ id: 'three_ways', n: 'Three Ways', type: 'area', pair: 'wide_orbit', lane: 'offense', cdMs: 8000, mana: 8, unlock: 50, target: 'enemy', reach: 5, darts: 3,
    hitPm: 850, blades: 3, awayMs: 4000, trigger: when('enemies_in_range', 'gte', 2) }),
  row({ id: 'closed_circle', n: 'Closed Circle', type: 'recovery', pair: 'called_home', lane: 'support', cdMs: 14000, mana: 10, unlock: 60, target: 'self',
    selfStatus: 'closed_circle', selfStacks: 3, recalls: true, whenBelowPct: 80 }),
  /* THE THREE ULTIMATE ABILITIES, on the rules every one keeps (Tyler, 2026-12-28): free with the tree's eighth point, ready again after ULTIMATE_MS
     (abilities.js; checks/abilities.js holds the 40000 here to it), each waiting for its own moment. EVERY BLADE: three become nine, cut all round for eight seconds, then fall. DEAD CENTER: all three in one
     spot, and the whole party hits it harder. ONE FOR EACH: a blade circles each of three allies, guards it and cuts beside it. (`holds`: the blades at work are not called home early.) */
  row({ id: 'every_blade', n: 'Every Blade', type: 'area', pair: 'wide_orbit', tree: 'pinwheel', lane: 'offense', cdMs: 40000, mana: 16, target: 'self',
    selfStatus: 'every_blade', blades: 3, awayMs: 8000, holds: true, trigger: when('enemies_in_range', 'gte', 3) }),
  row({ id: 'dead_center', n: 'Dead Center', type: 'primary', pair: 'there_and_back', tree: 'true_flight', lane: 'offense', cdMs: 40000, mana: 16, target: 'enemy', reach: 3,
    prefers: ['brute'], hitPm: 8500, interrupts: true, status: 'dead_center', blades: 3, awayMs: 4000, trigger: when('enemy_strong', 'eq', true) }),
  row({ id: 'one_for_each', n: 'One for Each', type: 'rune', pair: 'burning_blades', tree: 'near_at_hand', party: true, lane: 'support', cdMs: 40000, mana: 14, target: 'party',
    radius: 6, allyStatus: 'one_for_each', lends: true, blades: 3, awayMs: 12000, holds: true, trigger: when('enemies_in_range', 'gte', 3) }),
]);

/* THE STATUSES, each named as the ability that lays it, so a Talent for that type of ability raises it. `edges`: the hero's next basic
   attacks each land once more, in the row's damage, and lay that status. `circles`: it cuts every enemy within `r` tiles of whoever holds
   it, wherever they walk; `fallsPm`, its last cut's share of a plain one. */
const TIERS = Object.freeze([1000, 1100, 1200, 1300, 1400]);
const ONE_TIER = Object.freeze([1000]);
export const BLADE_STATUSES = Object.freeze(Object.fromEntries([
  { id: 'burning_blades', name: 'Burning Blades', key: 'blade_edge', durationMs: 10000, maxStacks: 3, edges: 'burning', blowPm: 420, tierPermille: TIERS, damageType: 'ember' },
  { id: 'frozen_blades', name: 'Frozen Blades', key: 'blade_edge', durationMs: 10000, maxStacks: 3, edges: 'chill', blowPm: 620, tierPermille: TIERS, damageType: 'frost' },
  { id: 'stuck_fast', name: 'Stuck Fast', key: 'stuck_fast', tick: Object.freeze([1, 3]), everyMs: 1000, durationMs: 6000, maxStacks: 1, blowPm: 110, tierPermille: ONE_TIER, damageType: 'physical' },
  { id: 'closed_circle', name: 'Closed Circle', key: 'closed_circle', durationMs: 10000, maxStacks: 3, takenPm: -500, once: true, each: true },
  { id: 'every_blade', name: 'Every Blade', key: 'every_blade', circles: Object.freeze({ r: 2 }), tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 8000, maxStacks: 1,
    blowPm: 290, fallsPm: 3000, tierPermille: ONE_TIER, damageType: 'physical' },
  { id: 'dead_center', name: 'Dead Center', key: 'dead_center', durationMs: 10000, maxStacks: 1, takenPm: 120 },
  { id: 'one_for_each', name: 'One for Each', key: 'lent_blade', circles: Object.freeze({ r: 1 }), tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 12000, maxStacks: 1,
    takenPm: -80, blowPm: 400, tierPermille: ONE_TIER, damageType: 'physical' },
].map((s) => [s.id, Object.freeze({ ...s, hidden: true })])));
export const BLADE_STATUS_KEYS = Object.freeze(Object.fromEntries(['blade_edge', 'stuck_fast', 'closed_circle', 'every_blade', 'dead_center', 'lent_blade']
  .map((k) => [k, Object.freeze({ combine: 'strongest' })])));
