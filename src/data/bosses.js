// ════════════════════════════════════════════════════════════════════════
// src/data/bosses.js — A BOSS IS A ROLE ROW TIMES ITS ENCOUNTER'S MULTIPLIER, AND ITS PRESSURE RAMPS (lane/tower-boss-formula, 2026-11-22).
//
// docs/design/redesign/02-architecture.md package 3 ("A boss is a bar check ... never a health bar against a clock") and
// 04-math-strategy.md section 6: "a role is a row of times and shares, the step supplies the scale", and one lever on a role,
// `rampPerMinute`: "its pressure grows through a long fight. A boss with a ramp tests damage and sustain together. Four damage dealers
// lose to the pressure, and a tank with two healers loses to the ramp." Levers: `rampPerMinute` BY ENCOUNTER TYPE.
//
// NO BOSS HAS HAND-TYPED STATS. A boss row names its ENCOUNTER (`bossKind`) and nothing else that sizes it: its numbers are its base stat
// role's (src/data/balance-sheet.js MONSTER_ROLES, the formula at its Level) times this file's row for its kind, and its blow grows
// by the kind's ramp for every minute it has been fighting (src/core/hunt/boss-phases.js swingRow reads it, the fight clock is the
// unit's own `fightMs`). A new boss is a monster row with a `bossKind`; a new kind of encounter is one row here.
//
//   role        the stat role the boss stands on (balance-sheet.js MONSTER_ROLES): its to-hit, defense and evasion shape
//   hpPpm       its HP, parts per million of that role's at its Level (ppm, so today's boss row is exactly an elite times a row)
//   blowPpm     its blow, ppm of that role's
//   xpPpm       its kill's XP, ppm of that role's
//   hitPm       its to-hit, permille ADDED to its role's (the share of its swings that land on the reference hero of its Level); 0 keeps it
//   defensePm   its defense and evasion, permille OF its role's: how hard it is to hit and to hurt, so a hero's gear tier is felt
//   armorPm     its armor: the share (permille) of a hero's blow it takes off, as a role's on a hunting ground. A hall writes its boss's
//               health net of it (src/core/hunt/hall-formula.js), so only what strips armor moves with it
//   floorCapPm  its largest blow, held to this share (permille) of the base HP of a hero at its ground's FLOOR Level, however deep it
//               lives (designer 2026-10-21: a boss may take at most about a third of the floor hero in one blow; null: no cap)
//   rampPm      THE RAMP: its blow x(1 + rampPm/1000) for every minute of fight, from its first swing at a hero
//   rampCapPm   the ramp tops out at this multiplier, permille (a ten-minute hall cannot become a one-shot)
//
// THE KINDS (STARTING VALUES, NOT RULINGS: "a number inside its band is enough", Tyler 2026-11-21):
//   ground  a hunting ground's boss (Captain Hask): today's `boss` stat role, read as the elite x this row (5 / 1.6 HP, 1.1 blow, 1.2 /
//           1.15 XP: the same numbers, now one row). A slow ramp: a ground boss is met inside a hunt, beaten in about a minute
//   hall    a keyed hall's boss (Lord Krell, the hall's party fit): the bar check. The ramp is the hall's clock: a party that cannot keep
//           up its damage meets a boss that hits harder every minute, and one that only stacks damage meets his pressure.
//           FITTED (lane/hall-formula, 2026-11-23) as the bar check behind a hall's switch (src/core/hunt/hall-formula.js), at the band's
//           FLOOR, the Level a key holder first walks in and the Level the hall card speaks for: x28.5 HP, x3.3 blow, to-hit +0.45, defense
//           and evasion x2.3, a blow held to 65% of the floor hero (tools/balance-program/redesign/halls/hall-bench.mjs, krell-after.txt).
//           RE-FITTED on the hunting grounds' damage and the skills change (Tyler 2026-12-24), to today's win rates: 60 a minute to x1.6.
//           At the floor his card's four wins about 78%, a gear tier under 8%, three heroes at 98 90%. A steeper ramp (200) lost the three
//   keeper  a run ground's door warden (the Burning Tower's landing Keeper, a Catacomb vault door): a short fight inside a climb
//   trial   a boss trial's (src/data/trials.js): the hall boss's row with no ramp of his own, the trial's rise in its place, and no health to bring down
//   add     a named add (Captain Hask standing up for Lord Krell): a boss with his own kit inside another boss's fight, no ramp of his own.
//           Fitted with the hall: half an elite's HP (he is a question inside the fight, not a second wall), x2 blow, to-hit +0.45, x2 defense
// tests/boss-formula.mjs holds every row to these rules and every boss row of the catalogue to a kind.
//
// PURE ESM DATA. Imports nothing. Node, Deno and the browser.
// ════════════════════════════════════════════════════════════════════════

export const BOSS_KINDS = Object.freeze({
  ground: Object.freeze({ role: 'elite', hpPpm: 3125000, blowPpm: 1100000, xpPpm: 1043478, hitPm: 0, defensePm: 1000, armorPm: 500, floorCapPm: 330, rampPm: 40, rampCapPm: 1400 }),
  hall: Object.freeze({ role: 'elite', hpPpm: 28500000, blowPpm: 3300000, xpPpm: 1043478, hitPm: 450, defensePm: 2300, armorPm: 500, floorCapPm: 650, rampPm: 60, rampCapPm: 1600 }),
  keeper: Object.freeze({ role: 'elite', hpPpm: 3125000, blowPpm: 1100000, xpPpm: 1043478, hitPm: 0, defensePm: 1000, armorPm: 500, floorCapPm: 330, rampPm: 100, rampCapPm: 1800 }),
  trial: Object.freeze({ role: 'elite', hpPpm: 28500000, blowPpm: 3300000, xpPpm: 1043478, hitPm: 450, defensePm: 1000, armorPm: 300, floorCapPm: null, rampPm: 0, rampCapPm: 1000 }),
  add: Object.freeze({ role: 'elite', hpPpm: 500000, blowPpm: 2000000, xpPpm: 1043478, hitPm: 450, defensePm: 2000, armorPm: 500, floorCapPm: 400, rampPm: 0, rampCapPm: 1000 }),
});

/** The boss stat role of kind `kind` laid over the base role row `base` (balance-sheet.js MONSTER_ROLES shape: hp, hit, blow, def,
    evasion, xp, gp, and gentleHp when the base has one): the multipliers applied, the floor cap carried. Pure. */
export function bossRole(base, kind) {
  const k = BOSS_KINDS[kind];
  if (!k || !base) throw new Error('bosses: no boss kind ' + kind);
  const out = { ...base, hp: (base.hp * k.hpPpm) / 1e6, blow: (base.blow * k.blowPpm) / 1e6, xp: (base.xp * k.xpPpm) / 1e6, hit: (base.hit || 0) + k.hitPm / 1000,
    def: (base.def * k.defensePm) / 1000, evasion: ((base.evasion === undefined ? 1 : base.evasion) * k.defensePm) / 1000 };
  delete out.gentleHp;
  if (k.floorCapPm !== null) out.floorCap = k.floorCapPm / 1000;
  return Object.freeze(out);
}

/** The boss kind of monster row `row`: its own `bossKind`, else a named add's (a row `boss` and `add`), else a ground's for any other boss
    row, else null (not a boss). Pure. */
export function bossKindOf(row) {
  if (!row) return null;
  if (typeof row.bossKind === 'string') return Object.hasOwn(BOSS_KINDS, row.bossKind) ? row.bossKind : null;
  if (row.boss !== true) return null;
  return row.add === true ? 'add' : 'ground';
}

/** Is monster row `row` a boss, of any kind? What an item means by "boss": a door warden of a run (the Tower's landings, the Catacombs' vault doors)
    is one, though its row is an ordinary monster's with a `bossKind` laid over it and no `boss` flag. Hand it the instance's row, which carries it. Pure. */
export const isBossRow = (row) => bossKindOf(row) !== null;

/** The ramp a boss row fights with: { pm, capPm } from its kind, or null (no kind, or a kind with no ramp). Pure. */
export function rampOf(row) {
  const kind = bossKindOf(row);
  const k = kind ? BOSS_KINDS[kind] : null;
  return k && k.rampPm > 0 ? { pm: k.rampPm, capPm: k.rampCapPm } : null;
}

/** The ramp's multiplier, permille, after `fightMs` of fight: 1000 + pm a minute, whole permille, at most capPm. Pure. */
export function rampPmAt(ramp, fightMs) {
  if (!ramp || !(fightMs > 0)) return 1000;
  return Math.min(ramp.capPm, 1000 + Math.floor((ramp.pm * fightMs) / 60000));
}

/** Every problem with the boss table, as strings (empty: valid). `roles`: the stat roles a kind may stand on. Pure. */
export function validateBosses(kinds = BOSS_KINDS, roles = []) {
  const out = [];
  for (const [id, k] of Object.entries(kinds || {})) {
    if (!k || typeof k !== 'object') { out.push(id + ': no row'); continue; }
    if (roles.length && !roles.includes(k.role)) out.push(id + ': its role ' + k.role + ' is no stat role');
    /* up to 50x its role (a hall's boss is a long party fight against the role's one-monster row: lane/hall-formula) */
    for (const f of ['hpPpm', 'blowPpm', 'xpPpm']) if (!Number.isInteger(k[f]) || k[f] < 100000 || k[f] > 50000000) out.push(id + ': ' + f + ' is not a whole ppm 100000..50000000');
    if (!Number.isInteger(k.hitPm) || k.hitPm < -500 || k.hitPm > 600) out.push(id + ': hitPm is not a whole permille -500..600');
    if (!Number.isInteger(k.defensePm) || k.defensePm < 250 || k.defensePm > 5000) out.push(id + ': defensePm is not a whole permille 250..5000');
    if (!Number.isInteger(k.armorPm) || k.armorPm < 0 || k.armorPm > 800) out.push(id + ': armorPm is not a whole permille 0..800');
    if (k.floorCapPm !== null && (!Number.isInteger(k.floorCapPm) || k.floorCapPm < 100 || k.floorCapPm > 1000)) out.push(id + ': floorCapPm is not null or 100..1000');
    if (!Number.isInteger(k.rampPm) || k.rampPm < 0 || k.rampPm > 500) out.push(id + ': rampPm is not a whole permille a minute 0..500');
    if (!Number.isInteger(k.rampCapPm) || k.rampCapPm < 1000 || k.rampCapPm > 3000) out.push(id + ': rampCapPm is not 1000..3000');
    if (k.rampPm === 0 && k.rampCapPm !== 1000) out.push(id + ': no ramp, but a ramp cap over 1000');
  }
  return out;
}

const PROBLEMS = validateBosses();
if (PROBLEMS.length) throw new Error('src/data/bosses.js does not load: ' + PROBLEMS.join('; '));
