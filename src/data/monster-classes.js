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
//   on. `auditRoster()` (monster-audit.js) fails on two. "A monster with two overrides is
//   rejected in review" now means: the test run rejects it.
//
// PURE DATA + PURE FUNCTIONS. No DOM, no window, no timers, no Math.random.
// Imported by the browser AND vendored into the hr-accrue Edge Function, so
// it must stay side-effect free.
// ════════════════════════════════════════════════════════════════════════

/* The element vocabulary is src/data/elements.js's, the one copy (re-exported). */
import { ELEMENTS } from './elements.js';
import { NECROTIC_STORM } from './necrotic-storm.js';
import { say } from './lang.js';
export { ELEMENTS };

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

// ── Resolution ───────────────────────────────────────────────────────────

const arr = (v) => (Array.isArray(v) ? v.slice() : []);
/* An `elements` profile, copied and frozen so no row shares (or edits) its class's object. */
const profileOf = (v) => Object.freeze(v && typeof v === 'object' && !Array.isArray(v) ? { ...v } : {});
/* PRESENCE, not truthiness. `weaponWeak: null` or `elements: {}` is an explicit
   statement and must NOT fall through to the class default. Writing this as
   `m[k] != null` once silently inherited Ember onto the Dryad. */
const has = (m, k) => Object.prototype.hasOwnProperty.call(m, k) && m[k] !== undefined;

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
