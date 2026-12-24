// ════════════════════════════════════════════════════════════════════════
// src/data/monster-classes.js — THE MONSTER TAXONOMY, AS DATA
//
// Ships the 11-class Tibia-derived taxonomy approved by Tyler on 2026-08-16
// (`.claude/coordination/DECISIONS.md`; content authored in
// `docs/design/review-book-content.md` Library 1 §1A).
//
// WHY A CLASS TABLE RATHER THAN 112 ROWS OF WEAKNESS
//   The single most important line in the design: **the CLASS carries the
//   weakness profile, and an individual monster may override AT MOST ONE
//   AXIS.** That is OSRS's bane-weapon model — "demonbane hurts demons", not
//   "this specific hellhound is weak to this specific sword" — and it turns a
//   112-row memorisation problem into eleven learnable sentences.
//
//   Concretely: adding a monster is `cls:'undead'` and nothing else. A
//   class-wide balance change is one row here, not 112 edits. That is the
//   10x-content property this module exists to buy.
//
// TWO AXES, AND ONLY TWO
//   • weapon  — sword | hammer | ranged | magic   (weak / resist)
//   • element — ember | frost | poison            (`elements`: percent less taken)
//   `neutral` is RETIRED (DEC-NEUT-01). Every class has a real weapon
//   weakness, distributed 3/3/3/2 across sword/hammer/ranged/magic; the
//   distribution is asserted below so a future edit cannot quietly make one
//   weapon style the wrong build everywhere.
//
// THE OVERRIDE RULE IS ENFORCED, NOT DOCUMENTED
//   `overrideAxisOf()` reports which axes a monster diverges from its class
//   on. `auditRoster()` fails on two. "A monster with two overrides is
//   rejected in review" now means: the test run rejects it.
//
// PURE DATA + PURE FUNCTIONS. No DOM, no window, no timers, no Math.random.
// Imported by the browser AND vendored into the hr-accrue Edge Function, so
// it must stay side-effect free.
// ════════════════════════════════════════════════════════════════════════

/* The element vocabulary is src/data/elements.js's, the one copy (re-exported). */
import { ELEMENTS, elementProfileProblems } from './elements.js';
import { NECROTIC_STORM } from './necrotic-storm.js';
import { say } from './lang.js';
export { ELEMENTS };

/** The weapon triangle axis. NOTE: 'neutral' is deliberately absent. */
export const WEAPON_AXES = Object.freeze(['sword', 'hammer', 'axe', 'ranged', 'magic']);

/* ── The eleven classes ───────────────────────────────────────────────────
   `elementPerMonster: true` means the class does NOT print an element
   weakness — each member declares its own (a Dragon is opposed to its own
   breath; an Elemental is ruined by its opposite). Declaring one there is
   REQUIRED and is therefore NOT counted as an override.

   `hiddenElement: true` (Extra Dimensional only) means the element profile
   exists in data but must not be shown until the bestiary threshold is met —
   PROG-01's proof of value. The data carries `elements` so the combat
   engine can resolve it; the RENDERER is what hides it.

   `elements` is the WHOLE element profile: percent LESS damage taken per
   element, negative = takes more, unnamed = full (src/data/elements.js). A
   monster that states its own replaces its class's whole profile.
   NO IMMUNITIES (Tyler 2026-11-06 ~21:51 UTC, Discord: "i meant to remove all
   'immunity' and move it to %s"): converted that day at weak -15, resist 25
   and every former immunity 50. The numbers are the Game Designer's. */
export const MONSTER_CLASSES = Object.freeze({
  mammal: {
    id: 'mammal', name: 'Mammal', order: 1,
    line: 'Quick, no armor\nWeak: Bows, Fire\nResists: Magic',
    weaponWeak: 'ranged', weaponResist: ['magic'],
    elements: { ember: -15 },
  },
  vermin: {
    id: 'vermin', name: 'Vermin', order: 2,
    line: 'Come in big numbers\nWeak: Hammers, Ice\nResists: Bows, Poison',
    weaponWeak: 'hammer', weaponResist: ['ranged'],
    elements: { frost: -15, poison: 50 },
  },
  plant: {
    id: 'plant', name: 'Plant', order: 3,
    line: 'Slow\nWeak: Axes, Fire\nResists: Bows, Poison',
    weaponWeak: 'axe', weaponResist: ['ranged'],
    elements: { ember: -15, poison: 25 },
  },
  humanoid: {
    id: 'humanoid', name: 'Humanoid', order: 4,
    line: 'Armored, hit hard, drop gear\nWeak: Swords, Poison',
    weaponWeak: 'sword', weaponResist: [],
    elements: { poison: -15 },
  },
  human: {
    id: 'human', name: 'Human', order: 5,
    line: 'Low HP, hit hard\nWeak: Bows, Poison\nResists: Magic',
    weaponWeak: 'ranged', weaponResist: ['magic'],
    elements: { poison: -15 },
  },
  undead: {
    id: 'undead', name: 'Undead', order: 6,
    line: 'Weak: Hammers, Fire\nResists: Ice, Poison',
    weaponWeak: 'hammer', weaponResist: [],
    elements: { ember: -15, frost: 25, poison: 50 },
  },
  demon: {
    id: 'demon', name: 'Demon', order: 7,
    line: 'Weak: Magic, Ice\nResists: Fire',
    weaponWeak: 'magic', weaponResist: [],
    elements: { ember: 50, frost: -15 },
  },
  dragon: {
    id: 'dragon', name: 'Dragon', order: 8,
    line: 'Scaled\nWeak: Bows\nResists: Swords',
    weaponWeak: 'ranged', weaponResist: ['sword'],
    elementPerMonster: true,
    elements: {},
  },
  elemental: {
    id: 'elemental', name: 'Elemental', order: 9,
    line: 'Weak: Magic, its opposite element\nResists: Swords, its own element',
    weaponWeak: 'magic', weaponResist: ['sword'],
    elementPerMonster: true,
    elements: {},
  },
  construct: {
    id: 'construct', name: 'Construct', order: 10,
    line: 'Stone, clay or gears\nWeak: Hammers, Ice\nResists: Bows, Fire, Poison',
    weaponWeak: 'hammer', weaponResist: ['ranged'],
    elements: { ember: 25, frost: -15, poison: 50 },
  },
  extradimensional: {
    id: 'extradimensional', name: 'Extra Dimensional', order: 11,
    line: 'Endgame only\nWeak: Swords\nElement: shown after enough kills',
    weaponWeak: 'sword', weaponResist: [],
    elementPerMonster: true, hiddenElement: true,
    elements: {},
  },
});

/** Stable render order — never sort by object key order. */
export const MONSTER_CLASS_ORDER = Object.freeze(
  Object.values(MONSTER_CLASSES).sort((a, b) => a.order - b.order).map((c) => c.id),
);

/* ── The progression curve, as a TABLE ────────────────────────────────────
   MEASURED from the 31 monsters that shipped before the 2026-08-16 roster
   wave — the min and max of every stat, per tier. To reproduce: import the
   MONSTERS module in Node (src/data is DOM-free by design), bucket every row
   by `tier`, and print min/max of hp/atk/def/xp/gp[0]/gp[1] per bucket. The
   pre-wave rows are the ones marked with a `dropBonus` or listed in
   `LEGACY_ART_IDS` in ./monster-art.js.
   (Written as prose, not as a runnable one-liner: `bump-version.sh` scans
   this directory for relative import specifiers missing a `?v=` and a code
   sample in a comment reads as an unversioned import to it. The guard is
   right to be blunt — better to reword than to carve out an exception.)

   These are the bands every new monster must land inside. This is not
   decoration: `auditRoster()` is asserted by the smoke suite, so a future
   content drop cannot silently invent a tier-4 monster with tier-6 numbers
   and flatten the pacing curve. If a band genuinely needs to move, move it
   HERE, once, with the reason. */
export const TIER_BANDS = Object.freeze({
  1: { hp: [8, 16],    atk: [2, 5],    def: [0, 2],   xp: [5, 14],     gpLo: [1, 3],     gpHi: [3, 9] },
  2: { hp: [24, 35],   atk: [7, 12],   def: [1, 4],   xp: [24, 55],    gpLo: [4, 10],    gpHi: [12, 25] },
  3: { hp: [52, 78],   atk: [14, 24],  def: [5, 12],  xp: [82, 135],   gpLo: [14, 24],   gpHi: [34, 60] },
  4: { hp: [100, 165], atk: [26, 40],  def: [13, 22], xp: [210, 340],  gpLo: [38, 60],   gpHi: [82, 140] },
  5: { hp: [190, 260], atk: [48, 72],  def: [22, 40], xp: [475, 680],  gpLo: [90, 145],  gpHi: [190, 310] },
  6: { hp: [340, 520], atk: [55, 105], def: [30, 62], xp: [800, 1250], gpLo: [200, 320], gpHi: [420, 700] },
});

/* ── THE FORMATION BANDS (2026-10-18, sewer content lane) ──────────────────
   A `formation: true` row is tuned for a party of up to four in the hunt engine
   (src/core/hunt/*), where the party deals about 18 damage a second, not for
   the single-hero idle tick the TIER_BANDS above measure. Its band is the
   envelope of the hunt-sim's MEASURED tier-1 rows (prototypes/hunt-sim/
   BALANCE_RULINGS.md, rounds 1-2 and the 2026-10-16 party test: normal pockets
   clear in 6-29 s, the Rat King in about 55 s, no full-party wipe), widened by
   about 10% each way. `boss` is the band a formation boss is held to instead.
   Tier 1 is the Sewer; tier 3 the Coppercap Warrens (2026-10-18).
   COIN (Tyler 2026-10-20, the profit floor): the gp envelopes were re-measured when the Sewer's coin
   rose x1.8 and the Warrens' x1.25 so each earns at least +25% over its store bill at its band floor
   (tests/hunt-core/drop-tables.mjs); still the new rows' envelope widened about 10%, never open.
   BOSS ATK (designer ruling 2026-10-21, Andy's Sewer death): a boss's blow is at most 35% of the floor
   hero's HP (tests/hunt-core/hunt-data.mjs blow-share), so the boss atk bands top out at the ruled rows
   (Rat King 14 = 75 of 220; Chief Coppercap 29 = 156 of 460) and reach about 10% under them. */
export const FORMATION_BANDS = Object.freeze({
  1: Object.freeze({
    hp: [40, 100], atk: [4, 15], def: [0, 7], xp: [20, 120], gpLo: [1, 38], gpHi: [3, 94],
    boss: Object.freeze({ hp: [400, 1200], atk: [12, 14], def: [0, 8], xp: [400, 900], gpLo: [20, 124], gpHi: [40, 247] }),
  }),
  /* TIER 3 (2026-10-18, the Coppercap Warrens, the second party ground): the envelope of its five goblin
     rows, widened about 10% each way, after one real-engine play by a four-hero party at combat 40
     (tests/hunt-core/forest-cave.mjs --play). A tier-3 formation row is a party's fight at combat 32-50. */
  3: Object.freeze({
    hp: [135, 330], atk: [20, 44], def: [9, 24], xp: [125, 350], gpLo: [9, 31], gpHi: [21, 72],
    boss: Object.freeze({ hp: [1000, 1210], atk: [26, 29], def: [25, 31], xp: [1080, 1320], gpLo: [68, 100], gpHi: [155, 227] }),
  }),
});

/** The band a formation row of `tier` is held to for `stat` (`boss` picks the boss band), or null. */
export function formationBand(tier, stat, boss) {
  const t = FORMATION_BANDS[tier];
  const b = t && (boss ? t.boss : t);
  return (b && b[stat]) || null;
}

/** True when `n` is inside the formation band for `stat`. */
export function inFormationBand(tier, stat, n, boss) {
  const b = formationBand(tier, stat, boss);
  return !!b && Number(n) >= b[0] && Number(n) <= b[1];
}

export const TIERS = Object.freeze([1, 2, 3, 4, 5, 6]);

/** Design floor: every tier must offer targets from at least this many classes. */
export const MIN_CLASSES_PER_TIER = 8;

// ── Resolution ───────────────────────────────────────────────────────────

const arr = (v) => (Array.isArray(v) ? v.slice() : []);
/* An `elements` profile, copied and frozen so no row shares (or edits) its class's object. */
const profileOf = (v) => Object.freeze(v && typeof v === 'object' && !Array.isArray(v) ? { ...v } : {});
/* PRESENCE, not truthiness. `weaponWeak: null` or `elements: {}` is an explicit
   statement and must NOT fall through to the class default. Writing this as
   `m[k] != null` once silently inherited Ember onto the Dryad. */
const has = (m, k) => Object.prototype.hasOwnProperty.call(m, k) && m[k] !== undefined;
/* The element fields the percentages replaced (Tyler 2026-11-06). A row or class that still
   carries one is refused by auditRoster, so a stale lane cannot bring an immunity back unread. */
const RETIRED_ELEMENT_FIELDS = Object.freeze(['elementWeak', 'elementResist', 'elementImmune']);

/**
 * The effective combat profile of a monster: its class default, with the
 * monster's own single override folded in.
 *
 * This is THE reader. Nothing outside this module should reach for
 * `MONSTER_CLASSES[m.cls].weaponWeak` by hand — that is exactly how a class
 * table and the live behaviour drift apart.
 *
 * @param {object} mon a MONSTERS row
 */
export function resolveMonsterProfile(mon) {
  const m = mon || {};
  const c = MONSTER_CLASSES[m.cls] || null;
  if (!c) {
    // Fails OPEN rather than throwing: an unknown class must never break a
    // fight. It resolves to the monster's own literal fields, which is what
    // the pre-taxonomy engine did.
    return {
      cls: m.cls || null, className: m.family || say('Monster'),
      weaponWeak: m.weaponWeak || null, weaponResist: arr(m.weaponResist),
      elements: profileOf(m.elements), hiddenElement: false,
    };
  }
  return {
    cls: c.id,
    className: c.name,
    weaponWeak: has(m, 'weaponWeak') ? m.weaponWeak : c.weaponWeak,
    weaponResist: has(m, 'weaponResist') ? arr(m.weaponResist) : arr(c.weaponResist),
    elements: newElementLayer(c.id, profileOf(has(m, 'elements') ? m.elements : c.elements)),
    hiddenElement: !!c.hiddenElement,
  };
}

/* ── NECROTIC AND STORM ON THE CLASSES (itemization plan Appendix B1; only while their switch is on, src/data/necrotic-storm.js) ──
   Starting values on the standard steps (weak -15, resist 25): undead take 25% less necrotic, living beasts and people (mammal,
   vermin, humanoid, human) 15% more; constructs take 15% more storm, elementals 25% less. Every other class takes both in full until
   the designer says otherwise (plants, demons; dragons and the extra-dimensional state their elements monster by monster).
   A LAYER, NOT AN OVERRIDE: it is laid on the resolved profile for each new element the profile does not already name, so a monster that
   states its own fire, ice and poison still takes its class's necrotic and storm, and the one-override rule (overrideAxisOf, which reads
   the authored rows) never counts it. A monster that takes half of EVERY first element (fire, ice and poison at 50: the slimes, "a slime
   shrugs off half of every element") takes half of the new two as well (B1: "Takes 50% less, as with every element today"). Empty while
   the switch is off, so every sealed profile is what it was. Idempotent: a sealed row already names what the layer would add. */
const NEW_ELEMENT_CLASSES = Object.freeze(NECROTIC_STORM.live ? {
  undead: Object.freeze({ necrotic: 25 }),
  mammal: Object.freeze({ necrotic: -15 }), vermin: Object.freeze({ necrotic: -15 }),
  humanoid: Object.freeze({ necrotic: -15 }), human: Object.freeze({ necrotic: -15 }),
  construct: Object.freeze({ storm: -15 }),
  elemental: Object.freeze({ storm: 25 }),
} : {});
/* the elements before Necrotic and Storm, and the share a monster that halves all of them takes off the new two */
const FIRST_ELEMENTS = Object.freeze(['ember', 'frost', 'poison']);
const HALF_OF_EVERY = 50;
function newElementLayer(cls, profile) {
  if (!NECROTIC_STORM.live) return profile;
  const halves = FIRST_ELEMENTS.every((e) => profile[e] === HALF_OF_EVERY);
  const add = halves ? { necrotic: HALF_OF_EVERY, storm: HALF_OF_EVERY } : (NEW_ELEMENT_CLASSES[cls] || {});
  const out = { ...profile };
  for (const [e, pct] of Object.entries(add)) if (!has(out, e)) out[e] = pct;
  return Object.freeze(out);
}

const sameSet = (a, b) => {
  const A = arr(a).sort(); const B = arr(b).sort();
  return A.length === B.length && A.every((v, i) => v === B[i]);
};
const sameProfile = (a, b) => {
  const A = profileOf(a), B = profileOf(b);
  return sameSet(Object.keys(A), Object.keys(B)) && Object.keys(A).every((k) => A[k] === B[k]);
};

/**
 * Which axes this monster diverges from its class on: [] | ['weapon'] |
 * ['element'] | ['weapon','element'] (the last is a design error).
 *
 * For a class with `elementPerMonster`, declaring an element is REQUIRED and
 * is never counted as an override — the class has no default to override.
 */
export function overrideAxisOf(mon) {
  const m = mon || {};
  /* A SEALED row (see applyClassProfiles) has already had its class defaults
     written onto it, so the authored/inherited distinction is no longer
     visible in the fields — it is recorded here instead. */
  if (Array.isArray(m.overrideAxes)) return m.overrideAxes.slice();
  const c = MONSTER_CLASSES[m.cls];
  if (!c) return [];
  const out = [];
  if ((has(m, 'weaponWeak') && m.weaponWeak !== c.weaponWeak)
    || (has(m, 'weaponResist') && !sameSet(m.weaponResist, c.weaponResist))) out.push('weapon');
  if (!c.elementPerMonster && has(m, 'elements') && !sameProfile(m.elements, c.elements)) out.push('element');
  return out;
}

/**
 * SEAL a roster: write each row's resolved profile onto the row itself, and
 * record which axes it overrode.
 *
 * WHY MATERIALISE RATHER THAN RESOLVE AT READ TIME
 *   Twelve live consumers read `monster.weaponWeak` as a plain field —
 *   `core/combat.js weaknessInfo`, `core/bounty.js`, `combat-render.js`,
 *   `boss-of-the-day.js`, the legacy monster panels — and two of them are
 *   shared with the hr-accrue Edge Function. Making inheritance visible only
 *   through a resolver would mean touching every one of them and would leave
 *   a permanent trap: any NEW reader that forgets the resolver silently sees
 *   `undefined` and quietly disables the weakness. Sealing means the class
 *   table stays the single authoring point while the row stays a plain,
 *   fully-specified object. Adding a monster is still `cls:'undead'` and
 *   nothing else.
 *
 * IDEMPOTENT and PURE (no clock, no rng, no DOM), so the client and the
 * vendored server copy seal to byte-identical rows.
 */
export function applyClassProfiles(MONSTERS) {
  Object.keys(MONSTERS || {}).forEach((id) => {
    const m = MONSTERS[id];
    if (!m || typeof m !== 'object' || !MONSTER_CLASSES[m.cls]) return;
    const axes = Array.isArray(m.overrideAxes) ? m.overrideAxes : overrideAxisOf(m);
    const p = resolveMonsterProfile(m);
    m.overrideAxes = axes;
    m.className = p.className;
    m.weaponWeak = p.weaponWeak;
    m.weaponResist = p.weaponResist;
    m.elements = p.elements;
    m.hiddenElement = p.hiddenElement;
  });
  return MONSTERS;
}

/** True when `n` is inside the tier band for `stat`. */
export function inBand(tier, stat, n) {
  const b = TIER_BANDS[tier];
  if (!b || !b[stat]) return false;
  return Number(n) >= b[stat][0] && Number(n) <= b[stat][1];
}

/* THE CHAMPION BAND (W0, 2026-10-10; src/data/champions.js). A field champion
   is a step into the NEXT tier's danger at its own tier's gate, so its band is
   [its own tier's floor, the next tier's ceiling] — never above what the next
   tier's ordinary monsters already ask of a player. Tier 6 has no next tier:
   its ceiling is its own (a tier-6 champion would be a boss, which has its own
   flag). Returns [lo, hi] or null when the tier or stat has no band. */
export function championBand(tier, stat) {
  const own = TIER_BANDS[tier];
  if (!own || !own[stat]) return null;
  const next = TIER_BANDS[tier + 1] || own;
  return [own[stat][0], next[stat][1]];
}

/** True when `n` is inside the champion band for `stat`. */
export function inChampionBand(tier, stat, n) {
  const b = championBand(tier, stat);
  return !!b && Number(n) >= b[0] && Number(n) <= b[1];
}

/**
 * Validate a whole roster against the taxonomy. Returns human-readable
 * problems; empty means healthy. Asserted by the smoke suite in the browser
 * AND by `tests/run-smoke.mjs` in Node, so a bad data drop cannot reach a
 * browser at all.
 */
export function auditRoster(MONSTERS) {
  const problems = [];
  const ids = Object.keys(MONSTERS || {});
  ids.forEach((id) => {
    const m = MONSTERS[id];
    if (!m || typeof m !== 'object') { problems.push(id + ': not an object'); return; }
    /* A TRAINING DUMMY (src/data/training.js) is no creature: no class, no weak spot, no tier curve, and it pays nothing (tests/combat-training.mjs holds its row). */
    if (m.dummy === true) return;
    if (!m.cls) { problems.push(id + ': no `cls`'); return; }
    if (!MONSTER_CLASSES[m.cls]) { problems.push(id + ': unknown class "' + m.cls + '"'); return; }

    const p = resolveMonsterProfile(m);
    if (WEAPON_AXES.indexOf(p.weaponWeak) < 0) {
      problems.push(id + ': weaponWeak "' + p.weaponWeak + '" is not a weapon axis (neutral is retired)');
    }
    /* NO IMMUNITIES (Tyler 2026-11-06): one percentage per element, inside ELEMENT_PCT (src/data/elements.js). */
    for (const k of RETIRED_ELEMENT_FIELDS) if (has(m, k)) problems.push(id + ': ' + k + ' is retired, state the element as a percentage in `elements`');
    for (const why of elementProfileProblems(p.elements)) problems.push(id + ': ' + why);
    if (MONSTER_CLASSES[m.cls].elementPerMonster && !Object.keys(p.elements).length) {
      problems.push(id + ': class ' + m.cls + ' requires a per-monster element profile');
    }
    if (p.weaponResist.indexOf(p.weaponWeak) >= 0) {
      problems.push(id + ': weaponWeak "' + p.weaponWeak + '" is also resisted');
    }
    const ov = overrideAxisOf(m);
    if (ov.length > 1) problems.push(id + ': TWO overrides (' + ov.join(' + ') + ') — the rule is at most one');

    // Tier band — the pacing curve.
    /* A PLACED monster (it carries a `level`: CORE_MODEL.md §4) has its kill XP set by
       the Level curve's per-ground guard (tests/level-curve.mjs: in-range XP/h within
       ±20% of the line), not by the tier's old XP band; every other stat stays banded. */
    const banded = (k) => (Number.isInteger(m.level) ? ['hp', 'atk', 'def'] : ['hp', 'atk', 'def', 'xp']).includes(k);
    if (!TIER_BANDS[m.tier]) { problems.push(id + ': tier ' + m.tier + ' has no band'); return; }
    /* A called boss (boss-calls.js) stands outside the tier's curve on purpose, and pays nothing: tests/boss-call.mjs holds his row. */
    if (m.called === true) return;
    /* The world boss and his poachers (src/data/world-boss.js) too: his room's row is their fence (danger.js EVENT_GROUNDS), and a kill pays no coin. */
    if (m.worldBoss === true) return;
    /* A FORMULA ROW (`formula: true`, written by tools/gen-ground-stats.mjs from src/data/balance-sheet.js, lane/b-ground-formula
       2026-11-07): its numbers are the formula's, so the formula is its fence (tests/balance-sheet.mjs holds every such row equal to
       it), not these hand bands, which measured the August roster. Its gp still has to be a [lo, hi] pair. */
    if (m.formula === true) {
      if (!Array.isArray(m.gp) || m.gp.length !== 2 || m.gp[0] > m.gp[1]) problems.push(id + ': gp must be [lo,hi] with lo<=hi');
      return;
    }
    /* A BOSS ROOM'S PAYING ROWS (a keyed hall's, src/data/boss-halls.js: its boss, a row with lines, and his adds, rows marked `add`)
       stand outside these hand bands as a called boss does: the fight is fitted to its ship bar (Tyler 2026-11-05), not to the August
       roster's tier curve. tools/gen-hunt-sessions.mjs hallRows holds their shape; their gp still has to be a [lo, hi] pair. A ground's
       boss with lines (Captain Hask) is a formula row, above. */
    if (m.formation !== true && (m.add === true || (m.boss === true && !!m.phases))) {
      if (!Array.isArray(m.gp) || m.gp.length !== 2 || m.gp[0] > m.gp[1]) problems.push(id + ': gp must be [lo,hi] with lo<=hi');
      return;
    }
    /* A champion is checked against championBand instead, and must not also
       claim to be a boss (two flags, two sets of rules — pick one). */
    const champ = m.champion === true;
    const form = m.formation === true;
    if (champ && m.boss) problems.push(id + ': a champion cannot also be a boss');
    if (champ && form) problems.push(id + ': a champion cannot also be a formation row');
    if (form) {
      if (!FORMATION_BANDS[m.tier]) { problems.push(id + ': formation tier ' + m.tier + ' has no band'); return; }
      ['hp', 'atk', 'def', 'xp'].filter(banded).forEach((k) => {
        if (!inFormationBand(m.tier, k, m[k], m.boss)) {
          problems.push(id + ': T' + m.tier + ' formation' + (m.boss ? ' boss ' : ' ') + k + '=' + m[k] + ' outside band ['
            + formationBand(m.tier, k, m.boss).join(',') + ']');
        }
      });
      if (!Array.isArray(m.gp) || m.gp.length !== 2 || m.gp[0] > m.gp[1]) problems.push(id + ': gp must be [lo,hi] with lo<=hi');
      else {
        if (!inFormationBand(m.tier, 'gpLo', m.gp[0], m.boss)) problems.push(id + ': T' + m.tier + ' formation gp lo=' + m.gp[0] + ' outside band');
        if (!inFormationBand(m.tier, 'gpHi', m.gp[1], m.boss)) problems.push(id + ': T' + m.tier + ' formation gp hi=' + m.gp[1] + ' outside band');
      }
      return;
    }
    // …and it must actually be a step up: tougher than any ordinary row of its tier.
    if (champ && TIER_BANDS[m.tier] && !(Number(m.hp) > TIER_BANDS[m.tier].hp[1])) {
      problems.push(id + ': champion hp ' + m.hp + ' is not above its tier ceiling ' + TIER_BANDS[m.tier].hp[1]);
    }
    const fits = champ ? inChampionBand : inBand;
    const bandOf = (k) => (champ ? championBand(m.tier, k) : TIER_BANDS[m.tier][k]) || [];
    ['hp', 'atk', 'def', 'xp'].filter(banded).forEach((k) => {
      if (!fits(m.tier, k, m[k])) {
        problems.push(id + ': T' + m.tier + (champ ? ' champion ' : ' ') + k + '=' + m[k] + ' outside band ['
          + bandOf(k).join(',') + ']');
      }
    });
    if (!Array.isArray(m.gp) || m.gp.length !== 2 || m.gp[0] > m.gp[1]) {
      problems.push(id + ': gp must be [lo,hi] with lo<=hi');
    } else {
      if (!fits(m.tier, 'gpLo', m.gp[0])) problems.push(id + ': T' + m.tier + ' gp lo=' + m.gp[0] + ' outside band');
      if (!fits(m.tier, 'gpHi', m.gp[1])) problems.push(id + ': T' + m.tier + ' gp hi=' + m.gp[1] + ' outside band');
    }
  });

  MONSTER_CLASS_ORDER.forEach((cid) => {
    if (!ids.some((id) => MONSTERS[id].cls === cid)) problems.push('class ' + cid + ' has no monsters');
    const c = MONSTER_CLASSES[cid];
    for (const k of RETIRED_ELEMENT_FIELDS) if (has(c, k)) problems.push('class ' + cid + ': ' + k + ' is retired, state the element as a percentage in `elements`');
    for (const why of elementProfileProblems(c.elements)) problems.push('class ' + cid + ': ' + why);
  });
  TIERS.forEach((t) => {
    const classes = new Set(ids.filter((id) => MONSTERS[id].tier === t).map((id) => MONSTERS[id].cls));
    if (classes.size < MIN_CLASSES_PER_TIER) {
      problems.push('tier ' + t + ' draws from only ' + classes.size + ' classes (floor is ' + MIN_CLASSES_PER_TIER + ')');
    }
  });

  // No style is ever "the wrong build": every weapon axis is some class's answer.
  const dist = {};
  MONSTER_CLASS_ORDER.forEach((cid) => {
    const w = MONSTER_CLASSES[cid].weaponWeak; dist[w] = (dist[w] || 0) + 1;
  });
  WEAPON_AXES.forEach((w) => { if (!dist[w]) problems.push('no class is weak to ' + w); });

  return problems;
}
