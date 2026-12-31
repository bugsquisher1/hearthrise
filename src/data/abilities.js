// ════════════════════════════════════════════════════════════════════════
// src/data/abilities.js — THE ACTION BAR'S ABILITIES (HUNT_SCREEN_SPEC §1.2;
// architecture contracts §1.1; parity AB-01..AB-17)
//
// A discipline is the WEAPON's, never a vocation (Tyler 2026-10-16): the worn set's ROLE KEY names it (src/data/hunt-roles.js ROLE_KEYS):
// sword and shield = the tank's Melee, a sword alone and the club each their own Melee damage, dual axes the bleed, bow/crossbow = Ranger,
// wand = Mage (destruction), staff = Healer (restoration). DISCIPLINES below is the one list. Hunts are idle: the bar is configuration, the
// first usable ability in bar order fires (AB-10, AB-17).
//
// THE ROW. { id, n, disciplines[], lane, cdMs, mana, magicXpMult (permille of
// the mana spent, x1000), rune | null, ammo (shots of the hero's loaded ammo),
// target, effect fields, active, versions? }.
//   rune: the Chalked rune of the spell's FAMILY (runes.js; version I, the item its
//     store row partners): a cast spends one carried rune of that family, the
//     highest tier the hero has unlocked (src/core/hunt/abilities.js runeFor), or the
//     store's when the slot names it. The rune is the family's, never one tier's.
//   THE SPELL RULE (Tyler 2026-11-21, calls 21-5, 21-6, 32-4, 32-8; balance program 21-combat.md B5, plan lane L17): EVERY CAST IS A
//     SHARE OF ITS CASTER'S OWN BLOW, the largest the weapon in hand lands (its unit's maxHit: the skill, the weapon, worn +skill), so
//     one thing grows a hero's output at every Level and nothing a cast does stops at skill 60. A number a cast lands is one of:
//       hitPm     a hit: permille of the blow, rolled from half that to that (blowShare, the rule a monster's spell hits by); the
//                 monster's defence comes off it once, as off a swing (src/core/hunt/damage.js hurt)
//       healPm    a heal: permille of the blow, whole (castAmount)
//       shieldPm  a shell: permille of the blow, whole
//       healHpPm  a heal as permille of the caster's OWN max HP (the self-heals, Tyler 32-4's exception for Mend, kept by the moves that
//                 took over from it: as a share of the blow the hardest hitter would be the best self-healer)
//     times the version's step (versions, runes.js RUNE_TIERS stepPm) and the store's share when a store rune pays.
//   base: THE FIRST HOURS, the beginner's floor (Tyler 2026-11-21, call 32-8: "heals and first strikes are not cut in half"): a hit's
//     [lo, hi] or a heal's or shell's whole number, under which its share never lands (a Level 1 hero's blow is 3 or 4). It never grows and the
//     version's step multiplies it as it does the share, so past about Level 15 every cast is its share alone (castAmount, hitRange).
//   target: taunt | mark | enemy | area | line | ring | self | ally | party
//     area   the 3x3 round its best aim (`side`: 2 makes it 5x5); line: `len` tiles from the hero through its best aim;
//     ring   every monster within `r` (default 1) of the hero, up to `maxHits` (AREA_TARGETS, areaSpec:
//            src/core/hunt/shapes.js is the one geometry, the monsters' spells' too)
//   hitPm (above); element (an elements.js id), hits, maxHits, status (a statuses.js id, H3), bonusPct +
//     durMs (mark), shieldPm, healPm or healHpPm (above), whenBelowPct, minHurt,
//   radius (party heal or party shield, tiles)
//     ONE TARGET (`enemy`) with a `status` and no hitPm lands only its status: no blow, no kill, no weapon XP (Parry).
//     A shape always strikes. Parry takes the hero's own target first, never a monster still holding that status (src/core/hunt/abilities.js
//     targetFor). A `party` row heals or shields every living hero in its
//     radius, never both; a party shield never lowers a bigger shell already standing.
//   aloneHitPm: THE ALONE RULE (23-spell-audit.md section 4): permille its hits land while no other living hero shares
//     the caster's world (src/core/hunt/abilities.js aloneIn, read each cast). It never gates the slot.
//   party: true = cast only while another living hero shares the caster's world (the tank's rune spells, Tyler 2026-11-19); the bar and
//     Configure action say "Party only". Or a LIST of hunt roles (hunt-roles.js HUNT_ROLES): party only for a caster playing one of them, any
//     other caster's at any time (Brand and Reave: ['tank'], so a sword alone casts them alone). partyOnly() below is the one reading, the
//     engine's and the bar's.
//   replaces: the rows a cast of it STANDS IN FOR (a new ability is a sidegrade to a slot, never an addition to the bar). It fires only while
//     one of their cooldowns is up, and its cast starts the first of them that is up, as that row's own cast would (its own cdMs too): a cast
//     REPLACES one. Each is a row of its own lane that every discipline it names holds, and replaces nothing itself (src/core/hunt/abilities.js
//     clockOf).
//   skill: THE ROW'S OWN SKILL, when it is not its discipline's (itemization plan §7: the fist line's strikes level on
//     Magic while its blows read Melee). Its unlock, rune versions and numbers read that skill (abilitySkill), and its
//     hits train it: a weapon skill by damage, Magic by none (Magic is paid per mana spent, magicXpMult; ownHitSkill,
//     src/core/hunt-rewards.js). A universal row (the self-heal) always names one. Absent: the discipline's.
//   weakPm: permille of a monster's WEAKNESS to the row's element its hits land (plan §7, the fist's element by choice:
//     half the weak-side bonus, so picking the weak element is worth half what a fixed one is); a resistance lands in
//     full. Absent: all of it (src/core/hunt/damage.js hurt).
//   leechPm: permille of the HP each of its hits took that comes back to the caster as a heal (the Necrotic spells' drain, plan
//     Appendix B3), cut like any heal on a Withered caster (src/core/hunt/heal-cut.js), never past max HP
//   manaPerHit, manaPerKill: mana back to the caster for each monster a hit of the cast landed on / each one it killed (the Storm
//     spells, B3), never more in all than the cast cost (a spell is never a mana engine) and never past max mana. Magic XP is paid
//     on the mana the cast kept (src/core/hunt/abilities.js fire: the cast event's `mana` is net of it, as a shell's refund is)
//   prefers: monster roles (monster-roles.js MONSTER_ROLES ids) a one-target strike takes first among the monsters in its reach,
//     before the hero's own target (src/core/hunt/abilities.js targetFor; the Danger scale only, where monsters play roles)
//   THE ANSWERS TO A WIND-UP (23-spell-audit.md section 4, wave 3; src/core/hunt/abilities.js answer), on a row that strikes monsters
//   (one target or a shape), applied to every monster it reaches that still stands, after its hit:
//     interrupts: true = ENDS its wind-up (a monster's spell, or the heavy blow a role winds up: one engine state, monster-spells.js
//       `cast`): it lands nothing, `spell_end` says why ('interrupted'), and its cooldown runs on as if it had landed (Stagger)
//       Every weapon type has one open from the start (owner 2026-12-25), on its own target alone. The Hammer's and the Crossbow's also push.
//     pushMs: its next swing waits this much longer (whole sub-steps, at most ABILITY_RULES.pushMaxMs): an interrupted monster does
//       not swing at once instead (Stagger: 1 s)
//   type: THE KIND OF WORK THE ROW DOES (ABILITY_TYPES), one a row. Talents and Signatures may name a type, so a swap inside it never wastes them
//   counter: true = its weapon type's COUNTER (owner 2026-12-23): the one move that stops the boss attack its weapon answers. Exactly one move
//     a weapon type (the Wand's is by element: Fireball and Frost Lance)
//   takes: THE MOVE THIS ROW TOOK OVER FROM (owner 2026-12-23: "no weapons share skills anymore"): every weapon type that shared a move has its
//     own now. Whatever names the old move (a talent, a Signature, a next cast raised, a saved bar) reads the weapon's own row instead: isMove
//     and movesNamed below, the one reading
//   THE SITUATIONS A HIT READS (src/core/hunt/abilities.js situationPm), each raising what the row's hits land, never its base:
//     low: { pct, pm } the hits land pm permille on a monster under pct% health (Finishing Throw)
//     spreads: tiles; the caster's own Afflictions on the target (statuses.js `affliction`) land on every engaged monster that near it too, at the
//             strength they have there, their time starting again (Turn the Page)
//     turnsMs a monster hit while it is on an ally that is no tank turns on the caster, held so long (Pinning Throw); `turns`: how many in all, the
//             nearest loose ones beside it with it (targeting.js turnFrom)
//     reach: tiles; the farthest this row of a melee weapon reaches, with a clear line, in place of the weapon's one
//     drags: how many monsters the cast hits and sets down beside the caster (src/core/hunt/drag.js: whom, and where); within `reach`. Nothing to
//             pull: it is not cast
//     hooks: true = the cast lands the caster beside its target, up to `reach` tiles off (Far Hook; drag.js hookTo, hookAim)
//     links: tiles; its status lands on the target and on the healthiest monster that near it (Shackle)
//     hastens: { move, ms } each monster the shape hits takes that much off that move's cooldown (Harvest Ring)
//     few: { n, pm } the hits land pm permille while at most n monsters are in the fight (Cross Cut)
//     vsStatus: { status, pm } on a monster holding that status (Harrow on a bleeding one)
//     opens: pm more of everything the hero lands on this row's target, until the row lands on another first (Lunge; damage.js openPmOn)
//   selfStatus: a status a `self` row lays on its caster (Stand Fast); patch: a ground status a shape leaves on its middle (Firepot)
//   pair: THE EARLY ROW THIS LATE ONE STANDS IN A PAIR WITH (owner 2026-12-23): both of its weapon type and its `type`. A bar plays ONE of a
//     pair, the first that stands on it (src/core/hunt/conditions.js placeBar, the server's rule), and picking one in Configure Action takes the
//     other's slot. pairOf below. (A later row needs no `base`: no hero that has it is in its first hours)
//   tree: THE TALENT TREE THAT TEACHES THE ROW (src/data/roads.js; Tyler, 2026-12-26: a Talent that adds a skill and "blocks the use of a different
//     skill"), from its step TREE_SKILL_STEP: a big move of its own beside its `pair`, whose two rows it blocks while it stands on the bar (rivalsOf). A hero
//     that has not learned it plays the early row in its slot (learnedMove). Whatever names the pair's moves does not name it (isMove)
//   calls: true = every other hero that reaches the target strikes it with a basic attack of its own (All Together)
//   rescues: true = the ally row takes the most hurt OTHER hero under its line, at any Health of the caster's, and turns what is on it to the caster (Get Behind Me)
//   savedLeast: how much of one it waits for
//   spendsSaved: permille more on the blow for each full Health bar of healing its caster had past full since the last cast (Nothing Wasted; ultimates.js)
//   drains: permille of what the caster's own Bleeds on each monster it strikes still had to give, landed at once (Bleed Them Dry)
//   topplesMs: how long the target is down, a Brute and a Warder too, never a boss (Topple)
//   shownMs: how long its swing is in the air on screen before the blow lands (src/hunt-view/big-moves.js); the fight itself never waits
//   again: true = once the monster it struck falls, by any hand, it is ready again (Press On). selfStacks: how many stacks its selfStatus lands with (Measured Guard).
//   costHpPm: permille of the caster's max Health a cast costs, taken as it fires and never while the caster holds under twice it (Red Wager)
//   sheds: true = the cast turns every monster on the caster that no Challenge holds onto the rest of the party (Slip Away; targeting.js shedFrom)
//   fx: the heal pieces a row is born with ({ hotAll, hotMs, cleanse }: heal-rules.js), under a talent's own (talent-rows.js moddedRow)
//   unlock: a level in the row's own skill (abilitySkill) the ability waits for: a slot set up
//     early is kept and waits (`level`, the wait a locked rune version gives), never refused
//   trigger: the conditions a NEW slot of the row starts with, when suggestedTrigger's generic one
//     is not right (a party heal kept for the fight: "the fight is on")
//   versions: a RUNE spell's versions I..V (Tyler 2026-10-23, src/data/runes.js): the MANA of each, up to five whole numbers.
//     Version N is cast by spending a tier-N rune at level versionLevel(N) in the row's skill (abilitySkill), costs its mana
//     and lands the tier's step (runes.js versionStep: +10% a tier) of the row's share (numbers only: never its area, targets,
//     duration or cooldown). Mana never grows with level; it may rise between versions (designer d3-manacost). A row with no
//     `versions` casts every version at its own mana and share. `whenBelowPct`, `minHurt` and ABILITY_RULES.areaMin are the
//     conditions a NEW slot of the ability starts with (conditions.js suggestedConditions):
//     shown on the slot, never applied behind it.
// `active: false` holds a row back (none today): no ability may name an item a hunt bag cannot hold (spec §1.2).
// Names and every number are the Game Designer's to retune here. Integer ms and permille only.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { versionStep } from './runes.js';
import { SHAPE_BOUNDS } from './shape-kinds.js';
import { FIST_LINE, FIST_ELEMENTS } from './fists.js';
import { SPIRIT_BLADES, SWORD_ALONE, BLADE_ABILITIES } from './spirit-blades.js';
import { NECROTIC_STORM } from './necrotic-storm.js';

/* THE ABILITY LANES and their lockouts (AB-02; Tyler 2026-10-19: attack, support and healing are separate
   groups; 2026-10-23 COMBAT AUDIT ANSWERS: offense 2 s, support 2 s, healing 1 s). A cast locks its row's lane;
   a lane locks only its own rows. SUPPORT holds what helps without striking or healing: the Challenge, the
   Hunter's Mark and the shields (roadmap p12). Food and drink keep their own 2 s lane (consumables.js). Every
   ability fires through the one path (src/core/hunt/abilities.js castAbilities), the Challenge included. */
export const ABILITY_LANES = Object.freeze({ offense: 2000, support: 2000, heal: 1000 });

/* THE DISCIPLINES: the ability lists a WEAPON KEY plays (src/data/hunt-roles.js ROLE_KEYS names each key's), and
   the skill each one's abilities level on (designer d3-weaponskill "own", Tyler 2026-10-23: a weapon ability on its
   weapon's own skill, a spell on Magic). The ONE list: hunt-roles.js validates against it, a universal row (the
   self-heal) is every discipline's by construction, and a discipline's abilities are the rows naming it
   (roadmap p15: the club is its own discipline; no "exactly three" count). */
export const DISCIPLINES = Object.freeze({
  shield: Object.freeze({ skill: 'melee' }), // a one-hand blade and a shield: the tank (Challenge)
  ...(SWORD_ALONE.archived ? {} : { sword: Object.freeze({ skill: 'melee' }) }), // a sword alone: Melee damage, the blade's own strikes
  dual_axe: Object.freeze({ skill: 'melee' }), // two axes: bleed
  club: Object.freeze({ skill: 'melee' }), // a two-handed club: crush (no stagger, Tyler 2026-10-23)
  ranged: Object.freeze({ skill: 'ranged' }), // a bow
  crossbow: Object.freeze({ skill: 'ranged' }), // a crossbow, its own list since 2026-12-23
  javelin: Object.freeze({ skill: 'ranged' }), // a javelin and a shield: thrown, never used up
  scythe: Object.freeze({ skill: 'melee' }), // a scythe on a chain, in both hands: pulls monsters to the hero
  grimoire: Object.freeze({ skill: 'magic' }), // a book in both hands: curses and Afflictions, a Mage
  destruction: Object.freeze({ skill: 'magic' }), // a wand (and its spellbook): the Mage
  restoration: Object.freeze({ skill: 'magic' }), // a staff: the Healer
  /* blades of light round a hero with nothing in its hands: Magic from the front row (src/data/spirit-blades.js), only while they are live */
  ...(SPIRIT_BLADES.live ? { [SPIRIT_BLADES.key]: Object.freeze({ skill: 'magic' }) } : {}),
  /* wraps: the fist line (src/data/fists.js), its blows on Melee, its strikes naming Magic; only while the sample is live */
  ...(FIST_LINE.live ? { [FIST_LINE.family]: Object.freeze({ skill: 'melee' }) } : {}),
});
export const DISCIPLINE_IDS = Object.freeze(Object.keys(DISCIPLINES));

/* THE TYPES (the header's `type`). */
export const ABILITY_TYPES = Object.freeze(['primary', 'area', 'rune', 'control', 'recovery', 'protection', 'mark', 'heal', 'group_heal', 'emergency']);

export const ABILITY_RULES = Object.freeze({
  /* Mana regenerates 25% of max a minute (designer ruling 2026-10-15, AB-13). */
  manaRegenPctPerMin: 25,
  /* An area ability's suggested trigger: at least this many monsters in its footprint (AB-03; a NEW slot's
     starting condition, suggestedTrigger, never a hidden one). */
  areaMin: 2,
  /* THE AREA'S SIZE: an 'area' row strikes the areaSide x areaSide square round its best aim (Fireball's 3x3; areaSpec). */
  areaSide: 3,
  /* A hitPm row's roll (blowShare): from hitLowPm permille of its top to the top, the rule a monster's spell hits by. */
  hitLowPm: 500,
  /* The longest a row's `pushMs` may hold back a monster's next swing (a bound, not a balance value: two swings' worth). */
  pushMaxMs: 4000,
  /* how near a monster must be before an ability readies the blows to come (statuses.js `edges`), tiles */
  edgeReach: 5,
  bossInterrupts: 2,   // a boss's wind-ups end at most this many times in a row (monster-spells.js interrupt); measured on real parties 2026-12-25
});

/* Which abilities an action set skips (AB-11; presets ASSUMED, spec §3.7). */
export const ACTION_SET_SKIPS = Object.freeze({
  hunt: Object.freeze({ rune: false, area: false }),
  mana_train: Object.freeze({ rune: true, area: false }),
  boss: Object.freeze({ rune: false, area: true }),
});

/* EVERY ULTIMATE ABILITY IS READY AGAIN AFTER THIS LONG (Tyler, 2026-12-28, the plan for all 31): rarer than any other ability, and it lands harder for it */
export const ULTIMATE_MS = 40000;
/* THE MOMENT each waits for, shared by several (`trigger`): it would hit three or more; three or more stand in reach; a Brute, a Warder or a boss does; an enemy is
   after a hero that fights from range */
const HITS = Object.freeze([{ metric: 'enemies_in_aoe', op: 'gte', value: 3 }]);
const PACK = Object.freeze([{ metric: 'enemies_in_range', op: 'gte', value: 3 }]),
  STRONG = Object.freeze([{ metric: 'enemy_strong', op: 'eq', value: true }]), PEELS = Object.freeze([{ metric: 'enemy_attacking', op: 'eq', value: true, subject: 'ranged' }]);

const ab = (o) => Object.freeze({ rune: null, ammo: 0, magicXpMult: 0, active: true, ...o,
  disciplines: Object.freeze(o.disciplines), ...(o.versions ? { versions: Object.freeze([...o.versions]) } : {}) });

/* ── THE VERSION LADDER (Tyler 2026-10-23: versions I-V at level 1/15/30/45/60, each on its tier's rune; mana never grows with level
   but may rise from one version to the next, d3-manacost "perversion"). Each spell's `versions` are the mana of I..V (x1.2 a version,
   rounded; the designer's Greater Mend example 25/30/36/43/52); what each lands is the rune tier's step (runes.js RUNE_TIERS stepPm,
   one ladder for every spell). Output no longer grows with the row's own skill level (the `lvPm` of 2026-10-23 is retired with the
   spell rule): the caster's blow carries the skill and the weapon, the step carries the rune. */

export const ABILITIES = Object.freeze([
  /* shield — the tank's Melee. The Challenge is a SUPPORT cast (it strikes nothing): the bar fires it like every
     other ability, and its target rule finds a monster only while one is off the tank (targeting.js challengeable).
     A NEW SLOT STARTS ON "my HP is at least 60%" (`trigger`; docs/design/redesign/23-spell-audit.md section 3): taunt while you can take
     it. MEASURED there (Muster Barrows, Level 60, Steady, 6 paired seeds): fired every time it could, the Challenge held the tank's four
     63 steps shallower than none at all; on this condition it kept 62% of that depth for a sixth of the supply bill, still 322 casts an
     hour. Alone it never fires (no monster is ever off the tank), so it is PARTY ONLY (`party`) and the bar says so. */
  ab({ id: 'challenge', n: 'Challenge', type: 'control', disciplines: ['shield'], party: true, lane: 'support', cdMs: 8000, mana: 0, target: 'taunt',
    trigger: [{ metric: 'self_hp_pct', op: 'gte', value: 60 }] }),
  /* THE TANK'S RUNE SPELLS (Tyler 2026-11-19: "tanks should have rune spells that are tank spells", "Tank spells should be party only
     I think"; the designer's board section "2026-11-19 Tank rune spells"). A tank alone levels slowly on
     purpose (Tyler 2026-11-19), so both are PARTY ONLY (`party`) and neither is on a default bar (the new-spell prompt
     offers each at its `unlock`). Their versions read Melee, the shield's skill (I-V at the Melee rune gates).
     FROST SLAM: an ICE rune spell, every monster beside the tank (up to 8) hit for 30% of its own largest blow and Chilled for 4 s. It landed
     no blow until 2026-12-23: a four without a Wand did better with a second Bow in the Sword and Shield's place (6 to 20% more XP on four
     grounds), and hitting the pack it holds is the shape that helps, where a flat raise helps the best four most. MEASURED on the same bar,
     4 grounds x 2 seeds: +5 to 8% XP with a Wand and without. Its version is the rune tier, so its chill is 30 / 35 / 40 / 45 / 50% (statuses.js chill tierPermille) at the
     version's full strength (a status is never cut by the store's share). Every 6 s: chilled two thirds of the time. */
  ab({ id: 'frost_slam', n: 'Frost Slam', type: 'control', disciplines: ['shield'], party: true, lane: 'support', cdMs: 6000, mana: 6, rune: 'chalked_ice_rune', unlock: 8,
    target: 'ring', maxHits: 8, hitPm: 300, base: [2, 4], element: 'frost', status: 'chill', magicXpMult: 250, versions: [6, 7, 8, 10, 12] }),
  /* SHELTER: an EARTH rune spell, the stone shields' family. Every living hero within 8 tiles, the tank too, gets a shell of 289% of
     the tank's own largest blow (version I; the step a deeper rune buys on top, runes.js; the store's rune lands 75%), never lowering a
     bigger shell already standing: 0.85 of a same-Level monster's largest blow at Level 60 on a Graven rune, as before the spell rule.
     A new slot starts when the party has at least 2 heroes under 80% (`trigger`; 23-spell-audit.md section 4): it shells a party that is
     being worn down. It started on a monster's cast warning, which never fired on the scale grounds (MEASURED there: no Muster Barrows
     or Hask's Ford monster casts, 0 casts in 6 x 8 h); that comes back once a Caster body walks a scale ground. Every 30 s. */
  ab({ id: 'shelter', n: 'Shelter', type: 'protection', disciplines: ['shield'], party: true, lane: 'support', cdMs: 30000, mana: 25, rune: 'chalked_earth_rune', unlock: 20,
    target: 'party', shieldPm: 2890, base: 30, radius: 8, magicXpMult: 250,
    trigger: [{ metric: 'allies_below', op: 'gte', value: 2, subject: 'under_80' }], versions: [25, 30, 36, 43, 52] }),
  /* THE SHIELD'S OWN STRIKES (owner 2026-12-23: no two weapon types share a move; the sword alone, the hammer and the axes each have their own
     in their place, `takes`). */
  ab({ id: 'flame_strike', n: 'Flame Strike', type: 'rune', disciplines: ['shield'], lane: 'offense', cdMs: 8000, mana: 10, rune: 'chalked_fire_rune',
    target: 'enemy', hitPm: 1400, base: [8, 14], element: 'ember', magicXpMult: 250, versions: [10, 12, 14, 17, 21] }),
  /* POWER STRIKE, the shield's free strike, a tank's from Level 1 (the fist line plays it too while its sample is live: src/data/fists.js),
     1.2 of the hero's own average landed swings at every Level (21-combat B5's opening: it was half a swing by Level 60). NOT the two
     axes' (Tyler 2026-11-21, call 32-3: Rend stays at 6 s and the axes lose Power Strike, so their offense fits the bar budget).
     hitPm 700 -> 720 (the designer's ruling 29 section 7 item 10, lane/skills-time-parity): on the Level clock a Level 10 sword's Melee is
     about 12, its max hit 7, and 700 floored the strike's top 4.9 to 4 (3.0 landed against a swing's 3.2); 720 is the smallest share that
     beats a swing at Levels 10, 60 and 110 (tests/hunt-core/spell-rule.mjs power-strike-beats-a-swing), +2.9%. */
  ab({ id: 'power_strike', n: 'Power Strike', type: 'primary', disciplines: ['shield', ...(FIST_LINE.live ? [FIST_LINE.family] : [])], lane: 'offense', cdMs: 6000, mana: 6,
    target: 'enemy', hitPm: 720, base: [7, 13], interrupts: true }),
  /* STAND FAST, THE SHIELD'S COUNTER (owner 2026-12-23, took over from Mend): Health back and 15% less damage taken for 6 s, so the one heavy
     blow it is braced for lands lighter, or at a quarter when it is a boss's crushing blow. 12 s, so up half the time.
     8 mana, under the others' 1 a second (12 until the same day): it stays on every tank's bar, and at 12 a lone Level 10 hero bought a mana
     drink in 8 of every 12 saves, a ledger row each (tests/per-player-cost.mjs: 96 rows a hero-hour against 75; 90 at 8). */
  ab({ id: 'stand_fast', n: 'Stand Fast', type: 'recovery', counter: true, takes: 'mend', disciplines: ['shield'], lane: 'heal', cdMs: 12000, mana: 8,
    target: 'self', healHpPm: 80, selfStatus: 'standing_fast', whenBelowPct: 60 }),
  /* THE SWORD AND SHIELD'S LATE FOUR (owner's yes 2026-12-23), each the later half of a pair. SHIELD BASH: less damage, and the monster hits softer.
     IRON WALL: one shell on the tank, more than twice a hero's share of Shelter. BRISTLE: what hits the tank is hurt by it, and nothing slows. RIME
     STRIKE: ice, and harder on what Frost Slam chilled. */
  ab({ id: 'shield_bash', n: 'Shield Bash', type: 'primary', pair: 'power_strike', disciplines: ['shield'], lane: 'offense', cdMs: 6000, mana: 6, unlock: 25,
    target: 'enemy', hitPm: 450, interrupts: true, status: 'bashed' }),
  ab({ id: 'iron_wall', n: 'Iron Wall', type: 'protection', pair: 'shelter', disciplines: ['shield'], party: true, lane: 'support', cdMs: 20000, mana: 25, unlock: 35,
    rune: 'chalked_earth_rune', target: 'self', shieldPm: 7000, base: 60, magicXpMult: 250, whenBelowPct: 80, versions: [25, 30, 36, 43, 52] }),
  ab({ id: 'bristle', n: 'Bristle', type: 'control', pair: 'frost_slam', disciplines: ['shield'], party: true, lane: 'support', cdMs: 12000, mana: 8, unlock: 50,
    target: 'self', selfStatus: 'bristling', trigger: [{ metric: 'in_fight', op: 'eq', value: true }] }),
  ab({ id: 'rime_strike', n: 'Rime Strike', type: 'rune', pair: 'flame_strike', disciplines: ['shield'], lane: 'offense', cdMs: 8000, mana: 10, unlock: 60,
    rune: 'chalked_ice_rune', target: 'enemy', hitPm: 1200, base: [8, 14], element: 'frost', vsStatus: Object.freeze({ status: 'chill', pm: 1250 }), magicXpMult: 250,
    versions: [10, 12, 14, 17, 21] }),
  /* SHIELD THROW (Tyler, 2026-12-25: "the tank ... gets a shield throw where it knocks a monster down that's chasing a shooter and it taunts it"): seven tiles, at an enemy that
     is after a hero who fights from range, and the Challenge's own hold. The later half of no pair: it reaches what the Challenge can't. */
  ab({ id: 'shield_throw', n: 'Shield Throw', type: 'control', disciplines: ['shield'], party: true, lane: 'support', cdMs: 15000, mana: 10, unlock: 30,
    target: 'enemy', reach: 7, hitPm: 700, base: [7, 13], interrupts: true, stunMs: 2000, turnsMs: 10000, keeps: true, tossMs: 640,
    trigger: [{ metric: 'enemy_attacking', op: 'eq', value: true, subject: 'ranged' }] }),
  /* BATTERING RAM, the Vanguard's (`tree`, last-ultimates.js): through all of them, and what it ran into is on the ground. */
  ab({ id: 'battering_ram', n: 'Battering Ram', type: 'primary', pair: 'power_strike', tree: 'vanguard', disciplines: ['shield'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 14,
    target: 'line', len: 4, wide: 1, maxHits: 8, hitPm: 2600, rams: true, topplesMs: 3000, shownMs: 700, trigger: HITS }),
  /* GIVE IT BACK, the Gatehouse's (`tree`): the shield takes hits for five seconds, then everything round the tank takes them back (statuses.js
     `releases`: each blow taken is one more share, up to its limit). */
  ab({ id: 'give_it_back', n: 'Give It Back', type: 'rune', pair: 'flame_strike', tree: 'gatehouse', disciplines: ['shield'], party: true, lane: 'support', cdMs: ULTIMATE_MS, mana: 14,
    target: 'self', selfStatus: 'holding_back', trigger: [{ metric: 'enemies_in_range', op: 'gte', value: 3 }] }),
  /* GET BEHIND ME, the Shieldwall's (`tree`): the tank runs to the hero in trouble, and half of what lands on that hero lands on the tank. */
  ab({ id: 'get_behind_me', n: 'Get Behind Me', type: 'protection', pair: 'shelter', tree: 'shieldwall', disciplines: ['shield'], party: true, lane: 'support', cdMs: ULTIMATE_MS, mana: 12,
    target: 'ally', reach: 7, allyStatus: 'behind_me', rescues: true, whenBelowPct: 70, shownMs: 420, trigger: [{ metric: 'ally_hp_pct', op: 'lt', value: 70, subject: 'lowest' }] }),
  /* ── the sword alone: one monster and small groups (owner 2026-12-23: "smaller encounters and sustained single-target combat"). ──
     LUNGE opens a monster up: the hero lands 40% more on it until Lunge strikes another first, so the longer the duel the more it gives.
     CROSS CUT reaches three and lands 60% harder with three or fewer monsters in the fight. Neither raises a base number. MEASURED (two
     swords, 1.5 h, Warrens 41, Muster 60, Krell's 87, Roost 76, against the mean of six weapon pairs): +10% XP on one monster a pull, +9%
     on two, 0% on eight (the axes +3, +2, +7). KINDLED EDGE burns; REPRISAL gives half its hit back as Health. */
  ab({ id: 'lunge', n: 'Lunge', type: 'primary', takes: 'power_strike', disciplines: ['sword'], lane: 'offense', cdMs: 6000, mana: 6, target: 'line', len: 2,
    hitPm: 640, base: [7, 13], opens: 400, trigger: [{ metric: 'in_fight', op: 'eq', value: true }] }),
  ab({ id: 'kindled_edge', n: 'Kindled Edge', type: 'rune', takes: 'flame_strike', disciplines: ['sword'], lane: 'offense', cdMs: 8000, mana: 10,
    rune: 'chalked_fire_rune', target: 'enemy', hitPm: 1000, base: [8, 14], element: 'ember', status: 'burning', magicXpMult: 250, versions: [10, 12, 14, 17, 21] }),
  ab({ id: 'cross_cut', n: 'Cross Cut', type: 'area', takes: 'turning_cut', disciplines: ['sword'], lane: 'offense', cdMs: 8000, mana: 8, unlock: 5,
    target: 'ring', maxHits: 3, hitPm: 900, few: { n: 3, pm: 1600 } }),
  ab({ id: 'reprisal', n: 'Reprisal', type: 'recovery', takes: 'mend', disciplines: ['sword'], lane: 'offense', cdMs: 10000, mana: 10, target: 'enemy',
    hitPm: 720, base: [7, 13], interrupts: true, leechPm: 500, trigger: [{ metric: 'self_hp_pct', op: 'lt', value: 70 }] }),
  /* PARRY, THE SWORD'S COUNTER (docs/design/redesign/23-spell-audit.md sections 4 and 7, wave 3: the sword shared every move it had; 02's
     "guard against one heavy blow"). A support cast on the sword's target that lands only its status, Parried (statuses.js): that
     monster's next blow within 2 s, a swing or a wind-up's landing, lands nothing. Every 10 s, 10 mana, no rune. A new slot starts on "my
     target is winding up" (`trigger`): the parry kept for the heavy blow. The sword alone: with a shield the tank holds with the Challenge. */
  /* UNLOCKS (the designer, lane/roads-wave3): Parry at Melee 10, Gash at 12, so the new-spell prompt says each once (a move with no
     unlock is never announced, and its road would be nine points on a move the player never heard of). Before the Sewer (band 5-25, the
     first ground whose monsters wind up) Parry has no wind-up to answer, so the wait costs nothing. Stagger keeps none: it is the
     hammer's rune choice from Level 1 (call 32-5), which the first-hour card already offers (tests/hunt-core/sewer.mjs starter-bars) */
  ab({ id: 'parry', n: 'Parry', type: 'protection', counter: true, disciplines: ['sword'], lane: 'support', cdMs: 10000, mana: 10, unlock: 10, target: 'enemy', status: 'parried',
    trigger: [{ metric: 'target_winding_up', op: 'eq', value: true }] }),
  /* THE SWORD'S LATE FOUR (owner's yes 2026-12-23), each the later half of a pair. PRESS ON: one hit, ready again once the monster it struck falls, by any hand. RIMED EDGE: the
     cold answer to Kindled Edge. HALF MOON: everything beside the hero, softer. MEASURED GUARD: the next three blows land at half. */
  ab({ id: 'press_on', n: 'Press On', type: 'primary', pair: 'lunge', disciplines: ['sword'], lane: 'offense', cdMs: 6000, mana: 6, unlock: 25, target: 'enemy',
    hitPm: 1600, again: true, trigger: [{ metric: 'in_fight', op: 'eq', value: true }] }),
  ab({ id: 'rimed_edge', n: 'Rimed Edge', type: 'rune', pair: 'kindled_edge', disciplines: ['sword'], lane: 'offense', cdMs: 8000, mana: 10, unlock: 35,
    rune: 'chalked_ice_rune', target: 'enemy', hitPm: 1950, element: 'frost', status: 'chill', magicXpMult: 250, versions: [10, 12, 14, 17, 21] }),
  ab({ id: 'half_moon', n: 'Half Moon', type: 'area', pair: 'cross_cut', disciplines: ['sword'], lane: 'offense', cdMs: 8000, mana: 8, unlock: 50,
    target: 'ring', r: 2, maxHits: 8, hitPm: 560 }),
  ab({ id: 'measured_guard', n: 'Measured Guard', type: 'recovery', pair: 'reprisal', disciplines: ['sword'], lane: 'support', cdMs: 12000, mana: 10, unlock: 60,
    target: 'self', selfStatus: 'measured', selfStacks: 3, whenBelowPct: 80 }),
  /* TURNING BLOW, the hammer's own (owner 2026-12-23; every melee weapon without a shield before): every monster beside the hero, each for 60% of the hero's own largest blow (hitPm), so it
     grows with the weapon. CLEAVE MERGED INTO IT (Tyler 2026-11-21, call 32-2: "the hit-several button" twice, and the row that put the
     axes and the hammer over the bar budget), so a new slot starts at the generic area trigger, "when it would hit at least 2"
     (ABILITY_RULES.areaMin). The tank gets nothing new (its job is holding). MEASURED before the merge (lane/d-turning-cut-melee, 2
     seeds): Normal moved at most +1.4% Level XP an hour; ALONE on Dangerous the sword gained +31% to +62%, a hammer +18% to +33%. */
  ab({ id: 'turning_cut', n: 'Sweeping Blow', type: 'area', disciplines: ['club'], lane: 'offense', cdMs: 8000, mana: 8, target: 'ring', maxHits: 8, hitPm: 600 }),
  /* CRACK PLATE, THE HAMMER'S COUNTER (took over from Power Strike): one hit that breaks its target's armor, so the whole party hits an
     armored monster harder. DIG IN (from Mend): 24% of max Health over 8 s. */
  ab({ id: 'crack_plate', n: 'Sunder Armor', type: 'primary', counter: true, takes: 'power_strike', disciplines: ['club'], lane: 'offense', cdMs: 6000, mana: 6,
    target: 'enemy', hitPm: 660, base: [7, 13], status: 'armor_break' }),
  ab({ id: 'dig_in', n: 'Endure', type: 'recovery', takes: 'mend', disciplines: ['club'], lane: 'heal', cdMs: 15000, mana: 15, target: 'self', healHpPm: 240,
    fx: Object.freeze({ hotAll: true, hotMs: 8000 }), whenBelowPct: 60 }),
  /* THE HAMMER'S LATE THREE (owner's yes 2026-12-23), each the later half of a pair. ANVIL DROP: the biggest single hit there is, on the longest wait,
     and not on a monster near its end. QUAKE LINE: four in a line, harder than the ring beside the hero. GRUDGE: every blow taken comes back in the next
     Sunder Armor; no healing. */
  ab({ id: 'anvil_drop', n: 'Anvil Drop', type: 'rune', pair: 'stagger', disciplines: ['club'], lane: 'offense', cdMs: 25000, mana: 20, unlock: 25, rune: 'chalked_earth_rune',
    target: 'enemy', prefers: ['brute', 'warder'], hitPm: 2400, magicXpMult: 250, versions: [20, 24, 29, 35, 42],
    trigger: [{ metric: 'in_fight', op: 'eq', value: true }, { metric: 'target_hp_pct', op: 'gte', value: 40 }] }),
  ab({ id: 'quake_line', n: 'Quake Line', type: 'area', pair: 'turning_cut', disciplines: ['club'], lane: 'offense', cdMs: 8000, mana: 8, unlock: 35,
    target: 'line', len: 4, maxHits: 4, hitPm: 1000 }),
  ab({ id: 'grudge', n: 'Grudge', type: 'recovery', pair: 'dig_in', disciplines: ['club'], lane: 'support', cdMs: 12000, mana: 10, unlock: 50,
    target: 'self', selfStatus: 'grudge', trigger: [{ metric: 'in_fight', op: 'eq', value: true }] }),
  /* TWICE THE SIZE, the Anvil's (`tree`, last-ultimates.js): the Hammer reaches everyone while it lasts. */
  ab({ id: 'twice_the_size', n: 'Twice the Size', type: 'area', pair: 'turning_cut', tree: 'anvil', disciplines: ['club'], lane: 'support', cdMs: ULTIMATE_MS, mana: 16,
    target: 'self', selfStatus: 'giant', trigger: [{ metric: 'enemies_in_range', op: 'gte', value: 3 }] }),
  /* TOPPLE, the Siege's (`tree`): one swing, and a Brute is on the ground, on top of whoever stood behind it (`fells`). */
  ab({ id: 'topple', n: 'Topple', type: 'area', pair: 'turning_cut', tree: 'siege', disciplines: ['club'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 16,
    target: 'enemy', prefers: ['brute'], hitPm: 6000, topplesMs: 4000, fells: Object.freeze({ r: 1, restPm: 500 }), shownMs: 380, trigger: STRONG }),
  /* HAMMERFALL, the Landslide's (`tree`, lasting-ultimates.js): the hero leaps into the middle of a pack, and the ground stays broken where it lands. */
  ab({ id: 'hammerfall', n: 'Hammerfall', type: 'area', pair: 'turning_cut', tree: 'landslide', disciplines: ['club'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 18,
    target: 'enemy', reach: 6, hitPm: 3000, patch: 'broken_ground', leap: Object.freeze({ reach: 6, r: 2, landMs: 520, turnsMs: 4000, sharePm: 500 }), trigger: PACK }),
  /* ── the two axes: big groups, living off what they cut (owner 2026-12-23: "dense groups through bleeding and self-sustain"). ──
     HARROW (from Sweeping Blow) hits everything beside the hero, 40% harder on what bleeds. RED HARVEST (from Mend) hits the same ring and
     gives 40% of what it took back as Health. */
  ab({ id: 'harrow', n: 'Harrow', type: 'area', takes: 'turning_cut', disciplines: ['dual_axe'], lane: 'offense', cdMs: 8000, mana: 8, target: 'ring',
    maxHits: 8, hitPm: 500, vsStatus: { status: 'bleed', pm: 1400 } }),
  ab({ id: 'red_harvest', n: 'Red Harvest', type: 'recovery', takes: 'mend', disciplines: ['dual_axe'], lane: 'offense', cdMs: 12000, mana: 10, target: 'ring',
    maxHits: 8, hitPm: 300, interrupts: true, leechPm: 400, trigger: [{ metric: 'self_hp_pct', op: 'lt', value: 70 }, { metric: 'enemies_in_aoe', op: 'gte', value: 1 }] }),
  /* REND, THE AXES' COUNTER, the two axes' strike (Tyler 2026-11-21, call 32-3: it stays at 6 s): two hits and a bleed a hit, on the RUPTURE family
     (Tyler 2026-10-23); its bleed ticks a share of the axes' own blow at the rune's tier (statuses.js bleed blowPm, tierPermille). */
  ab({ id: 'rend', n: 'Rend', type: 'primary', counter: true, disciplines: ['dual_axe'], lane: 'offense', cdMs: 6000, mana: 8, rune: 'chalked_rupture_rune', target: 'enemy',
    hitPm: 390, base: [2, 4], hits: 2, status: 'bleed', versions: [8, 10, 12, 14, 17] }),
  /* GASH, THE TWO AXES' CROWD MOVE (23-spell-audit.md sections 4 and 7, wave 3: 02 gives the axe "cut a crowd", which it did only through
     the Sweeping Blow two other weapons share). Every monster beside the hero takes a light hit, 40% of the axes' own blow, and one Bleed
     stack (statuses.js bleed, the RUPTURE family's, at the rune's tier). 8 s, 10 mana, its versions on the strikes' x1.2 ladder; its
     beginner's floor is the family's first-hour hit, Rend's [2, 4] (at 390 to Gash's 400). Rend 6 s, Sweeping Blow 8 s and this 8 s fill 0.83
     of the axes' offense lane (0.58 before, the emptiest bar). A new slot starts on the area rule, "when it would hit at least 2". */
  ab({ id: 'gash', n: 'Gash', type: 'rune', disciplines: ['dual_axe'], lane: 'offense', cdMs: 8000, mana: 10, unlock: 12, rune: 'chalked_rupture_rune',
    target: 'ring', maxHits: 8, hitPm: 400, base: [2, 4], status: 'bleed', magicXpMult: 250, versions: [10, 12, 14, 17, 21] }),
  /* THE AXES' LATE THREE (owner's yes 2026-12-23). BUTCHER'S CUT: one deep wound, deeper with every blow after it. WINDROW: a long line, each one
     bleeding. RED WAGER: Health spent for a harder next area hit. */
  ab({ id: 'butchers_cut', n: 'Butcher’s Cut', type: 'rune', pair: 'gash', disciplines: ['dual_axe'], lane: 'offense', cdMs: 8000, mana: 10, unlock: 25, rune: 'chalked_rupture_rune',
    target: 'enemy', hitPm: 600, status: 'deep_wound', magicXpMult: 250, versions: [10, 12, 14, 17, 21] }),
  ab({ id: 'windrow', n: 'Windrow', type: 'area', pair: 'harrow', disciplines: ['dual_axe'], lane: 'offense', cdMs: 8000, mana: 8, unlock: 35,
    target: 'line', len: 4, maxHits: 5, hitPm: 700, status: 'bleed' }),
  /* BLEED THEM DRY, the Bloodletting's (`tree`): every wound the hero has open gives what it had left, now, and the hero drinks from each (`drinksPm`). */
  ab({ id: 'bleed_them_dry', n: 'Bleed Them Dry', type: 'area', pair: 'harrow', tree: 'bloodletting', disciplines: ['dual_axe'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 14,
    target: 'ring', r: 2, maxHits: 8, hitPm: 1000, drains: 3000, drinksPm: 40, shownMs: 420, trigger: [{ metric: 'enemies_in_aoe', op: 'gte', value: 3 }, { metric: 'target_stacks', op: 'gte', value: 2, subject: 'bleed' }] }),
  /* LET IT FLY, the Thresher's (`tree`, lasting-ultimates.js): both axes leave the hand and circle the hero. */
  ab({ id: 'let_fly', n: 'Let It Fly', type: 'area', pair: 'harrow', tree: 'thresher', disciplines: ['dual_axe'], lane: 'support', cdMs: ULTIMATE_MS, mana: 14,
    target: 'self', selfStatus: 'axes_aloft', trigger: PACK }),
  /* NOT YET, the Old Scars' (`tree`, last-ultimates.js): eight seconds in which the hero will not fall, and one that would fall while it is ready starts it itself. */
  ab({ id: 'not_yet', n: 'Not Yet', type: 'recovery', pair: 'red_harvest', tree: 'old_scars', disciplines: ['dual_axe'], lane: 'support', cdMs: ULTIMATE_MS, mana: 14,
    target: 'self', selfStatus: 'not_yet', trigger: [{ metric: 'self_hp_pct', op: 'lt', value: 25 }] }),
  ab({ id: 'red_wager', n: 'Red Wager', type: 'recovery', pair: 'red_harvest', disciplines: ['dual_axe'], lane: 'support', cdMs: 12000, mana: 10, unlock: 50,
    target: 'self', selfStatus: 'wagered', costHpPm: 100, trigger: [{ metric: 'self_hp_pct', op: 'gt', value: 60 }, { metric: 'in_fight', op: 'eq', value: true }] }),
  /* STAGGER, THE HAMMER'S ANSWER TO A WIND-UP (23-spell-audit.md sections 4 and 7, wave 3: Quarry Blow, a copy of Flame Strike with its
     element taken off, reworked; 02 gives the hammer "break a wind-up"). One target, still the hammer's Earth rune strike (Tyler 2026-11-21,
     call 32-5: a rune choice from Level 1; Earth is the stone the hammer drives, never an element a monster resists), at 60% of the rune
     strike's share (840 of 1400, its beginner's floor 60% of [8, 14]), that ENDS its target's wind-up, a spell or a heavy blow
     (`interrupts`), and holds its next swing back 1 s (`pushMs`). Every 10 s. A new slot starts on "my target is winding up" (`trigger`).
     Power Strike 6 s, Sweeping Blow 8 s and this 10 s fill 0.78 of the hammer's offense lane. Off the default bar, as every weapon's rune
     strike is: the player's pick. */
  ab({ id: 'stagger', n: 'Stagger', type: 'rune', disciplines: ['club'], lane: 'offense', cdMs: 10000, mana: 10, rune: 'chalked_earth_rune',
    target: 'enemy', hitPm: 840, base: [5, 8], interrupts: true, pushMs: 1000, magicXpMult: 250, versions: [10, 12, 14, 17, 21],
    trigger: [{ metric: 'target_winding_up', op: 'eq', value: true }] }),
  /* the bow: marks, groups, reach. HUNTER'S MARK, ITS COUNTER, lands on the bow's own target while it is unmarked, so the party's blows land on it (23-spell-
     audit.md section 4: on the healthiest in reach it often marked a monster nobody was hitting yet), else the healthiest in reach. */
  ab({ id: 'hunters_mark', n: "Hunter's Mark", type: 'mark', counter: true, disciplines: ['ranged'], lane: 'support', cdMs: 12000, mana: 8, target: 'mark',
    bonusPct: 20, durMs: 8000 }),
  ab({ id: 'flame_volley', n: 'Flame Volley', type: 'rune', disciplines: ['ranged'], lane: 'offense', cdMs: 10000, mana: 15, rune: 'chalked_fire_rune', ammo: 3,
    target: 'area', hitPm: 860, base: [5, 9], element: 'ember', magicXpMult: 250, versions: [15, 18, 22, 26, 31] }),
  /* the Ranger's free shot, 1.2 of the bow's own average landed shots (21-combat B5's opening, as Power Strike). It PICKS ITS MARK
     (`prefers`, 23-spell-audit.md section 4: the bow's job is the back row): a Shooter, Caster or Stalker in reach first, else the
     bow's own target. */
  ab({ id: 'precision_shot', n: 'Precision Shot', type: 'primary', disciplines: ['ranged'], lane: 'offense', cdMs: 6000, mana: 6, ammo: 1,
    target: 'enemy', prefers: ['shooter', 'caster', 'stalker'], hitPm: 750, base: [7, 12], interrupts: true }),
  /* RAKING SHOT (the area-spells design): an arrow line with no element, 4 tiles from the hero through its aim, each monster on
     it hit for 80% of the hero's own largest blow (hitPm). Two shots of the bar's ammo a cast. The Ranger's area that a slime's
     element resistance never touches (Andy 11-06: every Ranger area was fire). PROVISIONAL, unmeasured. */
  ab({ id: 'raking_shot', n: 'Raking Shot', type: 'area', disciplines: ['ranged'], lane: 'offense', cdMs: 8000, mana: 10, ammo: 2, unlock: 5, target: 'line', len: 4, hitPm: 800 }),
  ab({ id: 'bind_wounds', n: 'Bind Wounds', type: 'recovery', takes: 'mend', disciplines: ['ranged'], lane: 'heal', cdMs: 15000, mana: 15, target: 'self',
    healHpPm: 220, whenBelowPct: 50 }),
  /* THE BOW'S LATE FOUR (owner's yes 2026-12-23), each in a pair with an early one. BARBED ARROW: the bleed goes through armor, so it is the pick
     against Brutes and Warders, which it takes first, and on a boss. ARROWFALL: a wider patch, softer. RIME VOLLEY: ice, and it Chills. SLIP AWAY:
     the monsters on the bow turn to the rest of the party, and for 6 s it takes less. */
  ab({ id: 'barbed_arrow', n: 'Barbed Arrow', type: 'primary', pair: 'precision_shot', disciplines: ['ranged'], lane: 'offense', cdMs: 6000, mana: 6, ammo: 1, unlock: 25,
    target: 'enemy', prefers: ['brute', 'warder'], hitPm: 240, interrupts: true, status: 'barbed' }),
  ab({ id: 'arrowfall', n: 'Arrowfall', type: 'area', pair: 'raking_shot', disciplines: ['ranged'], lane: 'offense', cdMs: 10000, mana: 12, ammo: 3, unlock: 35,
    target: 'area', side: 2, hitPm: 230 }),
  ab({ id: 'rime_volley', n: 'Rime Volley', type: 'rune', pair: 'flame_volley', disciplines: ['ranged'], lane: 'offense', cdMs: 10000, mana: 15, rune: 'chalked_ice_rune', ammo: 3,
    unlock: 50, target: 'area', hitPm: 800, element: 'frost', status: 'chill', magicXpMult: 250, versions: [15, 18, 22, 26, 31] }),
  ab({ id: 'slip_away', n: 'Slip Away', type: 'recovery', pair: 'bind_wounds', disciplines: ['ranged'], lane: 'support', cdMs: 15000, mana: 15, unlock: 60, target: 'self',
    sheds: true, selfStatus: 'slipped', whenBelowPct: 60 }),
  /* ── the crossbow: one armored target, few shots (owner 2026-12-23: bow and crossbow were the same list). ── SIEGE BOLT, ITS COUNTER: one
     heavy shot every 10 s at a Brute or a Warder first, that ends a wind-up. SKEWER goes through three in a line. FIREPOT breaks on the
     ground and burns it for 6 s. TAKE COVER lays a shell on the hero. One shot a cast each. It fills both hands (owner
     2026-12-23), so its bolt is the heavier one. MEASURED against the bow (seven grounds, 1.5 h): party XP +1.1% beside a Mage, -0.5% beside a Hammer,
     best where monsters wear armor (Coppercap Warrens +6.3%). */
  ab({ id: 'siege_bolt', n: 'Siege Bolt', type: 'primary', counter: true, takes: 'precision_shot', disciplines: ['crossbow'], lane: 'offense', cdMs: 10000, mana: 10,
    ammo: 1, target: 'enemy', prefers: ['brute', 'warder'], hitPm: 2100, base: [7, 12], interrupts: true, pushMs: 1000 }),
  ab({ id: 'skewer', n: 'Skewer', type: 'area', takes: 'raking_shot', disciplines: ['crossbow'], lane: 'offense', cdMs: 8000, mana: 10, ammo: 1, unlock: 5,
    target: 'line', len: 3, hitPm: 1000 }),
  ab({ id: 'firepot', n: 'Firepot', type: 'rune', takes: 'flame_volley', disciplines: ['crossbow'], lane: 'offense', cdMs: 12000, mana: 15,
    rune: 'chalked_fire_rune', ammo: 1, target: 'area', hitPm: 300, base: [3, 5], element: 'ember', patch: 'pot_fire', magicXpMult: 250, versions: [15, 18, 22, 26, 31] }),
  ab({ id: 'take_cover', n: 'Take Cover', type: 'recovery', takes: 'mend', disciplines: ['crossbow'], lane: 'support', cdMs: 20000, mana: 15, target: 'self',
    shieldPm: 2200, base: 30, whenBelowPct: 60 }),
  /* STRAIGHT THROUGH, the Long Shot's (`tree`, last-ultimates.js): one arrow, and what a kill left of it flies on. */
  ab({ id: 'straight_through', n: 'Straight Through', type: 'area', pair: 'raking_shot', tree: 'long_shot', disciplines: ['ranged'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 18, ammo: 1,
    target: 'enemy', hitPm: 8000, carries: 5, shownMs: 500, trigger: [{ metric: 'in_fight', op: 'eq', value: true }] }),
  /* SHORT FUSE, the Arrow Storm's (`tree`, lasting-ultimates.js): what a lit arrow stands in runs from the party, and goes off among its own. */
  ab({ id: 'short_fuse', n: 'Short Fuse', type: 'area', pair: 'raking_shot', tree: 'arrow_storm', disciplines: ['ranged'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 18, ammo: 2,
    target: 'area', side: 2, maxHits: 6, hitPm: 700, status: 'fused', fuses: Object.freeze({ r: 1, hitPm: 900, steps: 6 }), trigger: HITS }),
  /* SENTRY TURRET, the Long Watch's (`tree`, last-ultimates.js): it needs no bolts and nobody to hold it. */
  ab({ id: 'sentry_turret', n: 'Sentry Turret', type: 'area', pair: 'skewer', tree: 'long_watch', disciplines: ['crossbow'], lane: 'support', cdMs: ULTIMATE_MS, mana: 12,
    target: 'self', selfStatus: 'sentry_turret', trigger: [{ metric: 'enemies_in_range', op: 'gte', value: 3 }] }),
  /* POWDER KEG, the Breach's (`tree`, late-ultimates.js): what the party does to it goes in, and all of it comes out at once. */
  ab({ id: 'powder_keg', n: 'Powder Keg', type: 'area', pair: 'skewer', tree: 'breach', disciplines: ['crossbow'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 16, ammo: 1,
    target: 'enemy', hitPm: 600, status: 'keg', kegs: Object.freeze({ r: 2, hitPm: 1600 }), shownMs: 420, trigger: [{ metric: 'target_hp_pct', op: 'gte', value: 60 }, { metric: 'enemies_in_range', op: 'gte', value: 3 }] }),
  /* BOWLED OVER, the Firing Line's (`tree`): the pack goes up in the air (statuses.js aloft), where every shot is a Critical Hit. */
  ab({ id: 'bowled_over', n: 'Bowled Over', type: 'area', pair: 'skewer', tree: 'firing_line', disciplines: ['crossbow'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 16, ammo: 1,
    target: 'area', side: 2, maxHits: 8, hitPm: 900, status: 'aloft', shownMs: 420, trigger: [{ metric: 'enemies_in_aoe', op: 'gte', value: 3 }] }),
  /* ALL TOGETHER, the Pathfinder's (`tree`): one arrow, and every hero that reaches its target strikes it `calls` times at the same moment. */
  ab({ id: 'all_together', n: 'All Together', type: 'area', pair: 'raking_shot', tree: 'pathfinder', disciplines: ['ranged'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 20, ammo: 1,
    target: 'enemy', hitPm: 4000, calls: 2, shownMs: 460, trigger: STRONG }),
  /* THE CROSSBOW'S LATE THREE (owner's yes 2026-12-23), each the later half of a pair. CALTROPS: a patch of ground that cuts and slows. LIMEPOT: poison on
     each monster it breaks over, wherever that monster goes, where Firepot burns the ground. DUG IN: six seconds of double speed, taking more. */
  ab({ id: 'caltrops', n: 'Caltrops', type: 'area', pair: 'skewer', disciplines: ['crossbow'], lane: 'offense', cdMs: 10000, mana: 10, ammo: 1, unlock: 25,
    target: 'area', hitPm: 250, patch: 'caltrops' }),
  ab({ id: 'limepot', n: 'Limepot', type: 'rune', pair: 'firepot', disciplines: ['crossbow'], lane: 'offense', cdMs: 12000, mana: 15, unlock: 35,
    rune: 'chalked_poison_rune', ammo: 1, target: 'area', hitPm: 350, element: 'poison', status: 'limed', magicXpMult: 250, versions: [15, 18, 22, 26, 31] }),
  ab({ id: 'dug_in', n: 'Dug In', type: 'recovery', pair: 'take_cover', disciplines: ['crossbow'], lane: 'support', cdMs: 20000, mana: 15, unlock: 60,
    target: 'self', selfStatus: 'dug_in', trigger: [{ metric: 'in_fight', op: 'eq', value: true }] }),
  /* ── the javelin and shield: the off-tank (owner 2026-12-23: "medium range and damage, high survival, off-tank"). ── PINNING THROW, ITS COUNTER,
     slows a monster and turns two that are on an ally, not on a tank, onto the thrower. IMPALE goes through two in a line; VOLLEY OF SPEARS falls on a
     small group; HUNTER'S RESOLVE heals the thrower for half of what it takes; SHIELD BRACE is a short strong guard; FINISHING THROW lands hard on
     what is nearly down. No throw spends ammo: the javelin comes back. IMPALE (three in a line) AND BARBED SPEAR
     SPEND A RUPTURE RUNE (Tyler 2026-12-27): 1300, so the Shop's cheapest rune is worth its gold. Two real parties, Bold at Depth 25, one hero swapped to
     the Javelin: +1 to +2% kills on the Plain rune, +3 to +3.5% on the Etched one. */
  ab({ id: 'pinning_throw', n: 'Pinning Throw', type: 'control', counter: true, disciplines: ['javelin'], lane: 'offense', cdMs: 10000, mana: 8,
    target: 'enemy', hitPm: 480, base: [5, 9], interrupts: true, status: 'chill', turnsMs: 4000, turns: 2 }),
  ab({ id: 'impale', n: 'Impale', type: 'primary', takes: 'precision_shot', disciplines: ['javelin'], lane: 'offense', cdMs: 8000, mana: 6, target: 'line', len: 3,
    rune: 'chalked_rupture_rune', maxHits: 3, hitPm: 1300, base: [7, 13], status: 'bleed', magicXpMult: 250, versions: [6, 7, 9, 10, 12], trigger: [{ metric: 'in_fight', op: 'eq', value: true }] }),
  ab({ id: 'spear_volley', n: 'Volley of Spears', type: 'area', takes: 'raking_shot', disciplines: ['javelin'], lane: 'offense', cdMs: 11000, mana: 10,
    target: 'area', hitPm: 360, base: [3, 6] }),
  ab({ id: 'hunters_resolve', n: 'Hunter’s Resolve', type: 'recovery', takes: 'mend', disciplines: ['javelin'], lane: 'offense', cdMs: 14000, mana: 10, target: 'enemy',
    hitPm: 500, base: [5, 9], leechPm: 800, trigger: [{ metric: 'self_hp_pct', op: 'lt', value: 70 }] }),
  ab({ id: 'shield_brace', n: 'Shield Brace', type: 'protection', disciplines: ['javelin'], lane: 'support', cdMs: 14000, mana: 10, unlock: 12, target: 'self',
    selfStatus: 'shield_braced', whenBelowPct: 75 }),
  ab({ id: 'finishing_throw', n: 'Finishing Throw', type: 'primary', disciplines: ['javelin'], lane: 'offense', cdMs: 10000, mana: 10, unlock: 18, target: 'enemy',
    hitPm: 700, base: [7, 13], low: { pct: 35, pm: 1600 }, trigger: [{ metric: 'target_hp_pct', op: 'lt', value: 35 }] }),
  /* THE JAVELIN'S LATE TWO, each the later half of a pair */
  ab({ id: 'barbed_spear', n: 'Barbed Spear', type: 'primary', pair: 'impale', disciplines: ['javelin'], lane: 'offense', cdMs: 8000, mana: 6, unlock: 25,
    rune: 'chalked_rupture_rune', target: 'enemy', hitPm: 1300, status: 'spear_barb', magicXpMult: 250, versions: [6, 7, 9, 10, 12] }),
  ab({ id: 'hold_ground', n: 'Hold Ground', type: 'protection', pair: 'shield_brace', disciplines: ['javelin'], lane: 'support', cdMs: 14000, mana: 10, unlock: 40,
    target: 'self', selfStatus: 'ground_held', whenBelowPct: 80 }),
  /* DON'T LET GO, the Long Throw's (`tree`, late-ultimates.js; Tyler, 2026-12-27: "a good peel ability to stop mobs from chasing backline"). */
  ab({ id: 'dont_let_go', n: 'Don\u2019t Let Go', type: 'primary', pair: 'finishing_throw', tree: 'long_throw', disciplines: ['javelin'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 14,
    target: 'enemy', reach: 7, hitPm: 4500, rides: 4000, topplesMs: 2500, shownMs: 1100, trigger: [{ metric: 'enemy_attacking', op: 'eq', value: true, subject: 'ranged' }] }),
  /* TEAR LOOSE, the Pinned Down's (`tree`): the javelins pin the pack down, then fly home (`pins`, late-ultimates.js). */
  ab({ id: 'tear_loose', n: 'Tear Loose', type: 'area', pair: 'spear_volley', tree: 'pinned_down', disciplines: ['javelin'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 14,
    target: 'area', side: 2, maxHits: 6, hitPm: 700, status: 'pinned', pins: Object.freeze({ hitPm: 900, soonerMs: 1000 }), shownMs: 420, trigger: [{ metric: 'enemies_in_aoe', op: 'gte', value: 3 }] }),
  /* THROWN BACK, the Rear Guard's (`tree`, late-ultimates.js): they shoot at the party and hit themselves. */
  ab({ id: 'thrown_back', n: 'Thrown Back', type: 'protection', pair: 'shield_brace', tree: 'rear_guard', disciplines: ['javelin'], lane: 'support', cdMs: ULTIMATE_MS, mana: 14,
    target: 'self', selfStatus: 'thrown_back', trigger: [{ metric: 'enemies_shooting', op: 'gte', value: 2 }] }),
  /* ── the chain scythe: a melee weapon that brings the fight to it (owner 2026-12-24: "a melee weapon that has a skill that pulls in archers/ranged
     enemies"). ── REAP, ITS COUNTER, drags up to three monsters to the hero, those that shoot and cast first; LONG CUT reaches three tiles; FULL
     CIRCLE hits all that stand close, harder what was just pulled, and each one Bleeds, on a Rupture Rune (Tyler 2026-12-27; the pull
     stays free); SHACKLE chains two, and what one takes the other shares; GATHER IN makes the next swing heal the party. */
  ab({ id: 'reap', n: 'Reap', type: 'control', counter: true, disciplines: ['scythe'], lane: 'offense', cdMs: 12000, mana: 10, target: 'enemy', reach: 6, drags: 3,
    hitPm: 350, base: [3, 5], trigger: [{ metric: 'in_fight', op: 'eq', value: true }] }),
  ab({ id: 'long_cut', n: 'Long Cut', type: 'primary', takes: 'power_strike', disciplines: ['scythe'], lane: 'offense', cdMs: 7000, mana: 6, target: 'enemy', reach: 3,
    hitPm: 800, base: [7, 13], interrupts: true }),
  ab({ id: 'full_circle', n: 'Full Circle', type: 'area', takes: 'turning_cut', disciplines: ['scythe'], lane: 'offense', cdMs: 8000, mana: 8,
    rune: 'chalked_rupture_rune', target: 'ring', maxHits: 8, hitPm: 300, base: [2, 4], vsStatus: { status: 'pulled', pm: 1600 }, status: 'bleed', magicXpMult: 250,
    versions: [8, 10, 12, 14, 17] }),
  ab({ id: 'shackle', n: 'Shackle', type: 'control', disciplines: ['scythe'], lane: 'support', cdMs: 14000, mana: 10, unlock: 12, target: 'enemy', reach: 3, links: 4,
    status: 'shackled', trigger: [{ metric: 'in_fight', op: 'eq', value: true }] }),
  ab({ id: 'gather_in', n: 'Gather In', type: 'recovery', takes: 'mend', disciplines: ['scythe'], lane: 'support', cdMs: 14000, mana: 10, target: 'self',
    selfStatus: 'gather_in', trigger: [{ metric: 'in_fight', op: 'eq', value: true }] }),
  /* THE CHAIN SCYTHE'S LATE FOUR, each the later half of a pair */
  ab({ id: 'far_hook', n: 'Far Hook', type: 'primary', pair: 'long_cut', disciplines: ['scythe'], lane: 'offense', cdMs: 7000, mana: 6, unlock: 25, target: 'enemy', reach: 5,
    hooks: true, hitPm: 600, interrupts: true, status: 'stunned' }),
  ab({ id: 'harvest_ring', n: 'Harvest Ring', type: 'area', pair: 'full_circle', disciplines: ['scythe'], lane: 'offense', cdMs: 8000, mana: 8, unlock: 35,
    rune: 'chalked_rupture_rune', target: 'ring', maxHits: 8, hitPm: 270, hastens: { move: 'reap', ms: 1000 }, status: 'bleed', magicXpMult: 250, versions: [8, 10, 12, 14, 17] }),
  ab({ id: 'tangle', n: 'Tangle', type: 'control', pair: 'shackle', disciplines: ['scythe'], lane: 'support', cdMs: 14000, mana: 10, unlock: 50, target: 'self',
    selfStatus: 'tangle', trigger: [{ metric: 'in_fight', op: 'eq', value: true }] }),
  ab({ id: 'last_sheaf', n: 'Last Sheaf', type: 'recovery', pair: 'gather_in', disciplines: ['scythe'], lane: 'support', cdMs: 14000, mana: 10, unlock: 60, target: 'self',
    selfStatus: 'last_sheaf', trigger: [{ metric: 'in_fight', op: 'eq', value: true }] }),
  /* DEAD WEIGHT, the Short Chain's (`tree`, last-ultimates.js): whoever is on the back line, or a big one, on the end of the chain, and everyone else in the way. */
  ab({ id: 'dead_weight', n: 'Dead Weight', type: 'primary', pair: 'long_cut', tree: 'short_chain', disciplines: ['scythe'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 14,
    target: 'enemy', reach: 6, hitPm: 2600, slams: Object.freeze({ r: 2, restPm: 900, turnsMs: 4000, knocksMs: 1500, shoves: 1 }), topplesMs: 2500, shownMs: 1100, trigger: [{ metric: 'enemies_in_range', op: 'gte', value: 3 }] }),
  /* SCARECROW, the Harvest's (`tree`, late-ultimates.js): they hack at the straw instead of the party, and then it goes up. */
  ab({ id: 'scarecrow', n: 'Scarecrow', type: 'area', pair: 'full_circle', tree: 'harvest', disciplines: ['scythe'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 16,
    target: 'area', side: 2, maxHits: 8, hitPm: 300, status: 'lured', lures: Object.freeze({ r: 2, hitPm: 1400 }), shownMs: 420, trigger: [{ metric: 'enemies_in_aoe', op: 'gte', value: 3 }] }),
  /* HARVEST SUPPER, the Full Barn's (`tree`): five kills fill it (`fills`), then the party eats (`feeds`). */
  ab({ id: 'harvest_supper', n: 'Harvest Supper', type: 'recovery', pair: 'gather_in', tree: 'full_barn', disciplines: ['scythe'], lane: 'support', cdMs: ULTIMATE_MS, mana: 10,
    target: 'self', fills: 5, feeds: 250, trigger: [{ metric: 'enemies_in_range', op: 'gte', value: 3 }] }),
  /* ── the grimoire: a Mage of curses (owner 2026-12-23: "back row, Magic, curses enemies"). ── UNWRITE, ITS COUNTER, takes a monster's resistances
     away; SLOW ROT is its Affliction (KINDLING PAGE in its place later), TURN THE PAGE copies it to what stands near, LAST PAGE makes a monster's
     death hurt its neighbors, and BLOOD LEDGER heals the writer for a share of what its Afflictions do. */
  ab({ id: 'ink_lash', n: 'Ink Lash', type: 'primary', disciplines: ['grimoire'], lane: 'offense', cdMs: 9000, mana: 20, target: 'enemy', hitPm: 1000, base: [12, 18],
    magicXpMult: 1600 }),
  /* CROSSED OUT, the Broken Seals' (`tree`, late-ultimates.js): a name with a line through it, and the one it belonged to. */
  ab({ id: 'crossed_out', n: 'Crossed Out', type: 'primary', pair: 'ink_lash', tree: 'broken_seals', disciplines: ['grimoire'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 22,
    target: 'enemy', hitPm: 2000, base: [12, 18], status: 'crossed', magicXpMult: 1600, shownMs: 420, trigger: [{ metric: 'target_hp_pct', op: 'lt', value: 50 }] }),
  /* BACK FROM THE PAGE, the Red Ledger's (`tree`, late-ultimates.js): the last enemy that fell gets up again, in ink, on the other side. */
  ab({ id: 'back_from_the_page', n: 'Back From the Page', type: 'area', pair: 'turn_the_page', tree: 'red_ledger', disciplines: ['grimoire'], lane: 'support', cdMs: ULTIMATE_MS, mana: 18,
    target: 'self', selfStatus: 'paged', trigger: [{ metric: 'strong_fallen', op: 'eq', value: true }] }),
  /* LOOSE BINDING, the Spreading Ink's (`tree`): every curse on one enemy is copied onto those near it (`copies`, pack-ultimates.js). */
  ab({ id: 'loose_binding', n: 'Loose Binding', type: 'area', pair: 'turn_the_page', tree: 'spreading_ink', disciplines: ['grimoire'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 22,
    target: 'enemy', hitPm: 1200, spreads: 5, copies: 3000, magicXpMult: 1600, shownMs: 420, trigger: [{ metric: 'target_cursed', op: 'eq', value: true }, { metric: 'enemies_in_aoe', op: 'gte', value: 3 }] }),
  ab({ id: 'unwrite', n: 'Unwrite', type: 'control', counter: true, disciplines: ['grimoire'], lane: 'offense', cdMs: 11000, mana: 20, target: 'enemy',
    hitPm: 500, base: [5, 9], interrupts: true, status: 'unwritten', magicXpMult: 1600 }),
  ab({ id: 'slow_rot', n: 'Slow Rot', type: 'rune', disciplines: ['grimoire'], lane: 'offense', cdMs: 10000, mana: 15, rune: 'chalked_poison_rune', target: 'enemy',
    hitPm: 150, base: [2, 3], element: 'poison', status: 'slow_rot', magicXpMult: 1600, versions: [15, 18, 22, 26, 31] }),
  ab({ id: 'turn_the_page', n: 'Turn the Page', type: 'area', disciplines: ['grimoire'], lane: 'offense', cdMs: 15000, mana: 22, target: 'enemy',
    hitPm: 150, base: [2, 3], spreads: 2, magicXpMult: 1600, trigger: [{ metric: 'enemies_in_aoe', op: 'gte', value: 2 }] }),
  ab({ id: 'blood_ledger', n: 'Blood Ledger', type: 'recovery', takes: 'mend', disciplines: ['grimoire'], lane: 'support', cdMs: 16000, mana: 15, target: 'self',
    selfStatus: 'blood_ledger', whenBelowPct: 75 }),
  ab({ id: 'last_page', n: 'Last Page', type: 'primary', disciplines: ['grimoire'], lane: 'offense', cdMs: 18000, mana: 22, unlock: 18, target: 'enemy',
    hitPm: 200, base: [2, 3], status: 'last_page', magicXpMult: 1600 }),
  /* THE GRIMOIRE'S LATE ONE, Slow Rot's pair */
  ab({ id: 'kindling_page', n: 'Kindling Page', type: 'rune', pair: 'slow_rot', disciplines: ['grimoire'], lane: 'offense', cdMs: 10000, mana: 15, unlock: 25,
    rune: 'chalked_fire_rune', target: 'enemy', hitPm: 150, element: 'ember', status: 'kindling_page', magicXpMult: 1600, versions: [15, 18, 22, 26, 31] }),
  /* staff — Mage (destruction) */
  /* Fireball is a FIRE rune spell (Tyler 2026-10-23, the approved spell map: "gold per cast covers heroes without
     runes"): a hero with no Fire Rune casts it on the store's, which the Mage's default slot names (rule-subjects.js). */
  ab({ id: 'fireball', n: 'Fireball', type: 'area', counter: true, disciplines: ['destruction'], lane: 'offense', cdMs: 8000, mana: 25, rune: 'chalked_fire_rune',
    target: 'area', hitPm: 730, base: [7, 12], element: 'ember', magicXpMult: 1600, versions: [25, 30, 36, 43, 52] }),
  /* (it no longer kills a Level 10 monster in one cast: 126% of one before the spell rule, about two thirds now) */
  ab({ id: 'frost_lance', n: 'Frost Lance', type: 'primary', counter: true, disciplines: ['destruction'], lane: 'offense', cdMs: 6000, mana: 20, rune: 'chalked_ice_rune',
    target: 'enemy', hitPm: 1140, base: [12, 18], interrupts: true, element: 'frost', magicXpMult: 1600, versions: [20, 24, 29, 35, 41] }),
  /* HOARFROST (the area-spells design): an ICE rune spell on Fireball's 3x3, and every monster it hits is Chilled (statuses.js:
     its swings and spell windups run 30% slower for 4 s), so frost slows a pack and its casts where fire burns hardest.
     PROVISIONAL, unmeasured. */
  ab({ id: 'hoarfrost', n: 'Hoarfrost', type: 'control', disciplines: ['destruction'], lane: 'offense', cdMs: 10000, mana: 22, rune: 'chalked_ice_rune', unlock: 8,
    target: 'area', hitPm: 530, base: [5, 9], element: 'frost', status: 'chill', magicXpMult: 1600, versions: [22, 26, 32, 38, 46] }),
  /* An EARTH rune spell (a shell of stone, the approved spell map). Self-only (Tyler 2026-10-23, Andy's report);
     recast while its shell still stands, the unused part comes back as mana (abilities.js barrierRefund). */
  ab({ id: 'arcane_barrier', n: 'Arcane Barrier', type: 'protection', disciplines: ['destruction'], lane: 'support', cdMs: 20000, mana: 30, rune: 'chalked_earth_rune', target: 'self',
    shieldPm: 2290, base: 40, whenBelowPct: 85, magicXpMult: 1600, versions: [30, 36, 43, 52, 62] }),
  /* THE WAND'S LATE FOUR (owner's yes 2026-12-23), each in a pair with an early one, the other element where the early one has one. EMBER DART: a
     lighter fire hit that burns. HAILFALL: ice on a 5x5, half as often. EMBER BED: the ground burns for 6 s where the pack stands. HUSH: no
     monster near the Mage starts an ability for 6 s. */
  ab({ id: 'ember_dart', n: 'Ember Dart', type: 'primary', counter: true, pair: 'frost_lance', disciplines: ['destruction'], lane: 'offense', cdMs: 6000, mana: 20,
    rune: 'chalked_fire_rune', unlock: 25, target: 'enemy', hitPm: 500, interrupts: true, element: 'ember', status: 'smolder', magicXpMult: 1600, versions: [20, 24, 29, 35, 41] }),
  ab({ id: 'hailfall', n: 'Hailfall', type: 'area', counter: true, pair: 'fireball', disciplines: ['destruction'], lane: 'offense', cdMs: 16000, mana: 45, rune: 'chalked_ice_rune',
    unlock: 35, target: 'area', side: 2, hitPm: 660, element: 'frost', magicXpMult: 1600, versions: [45, 54, 65, 78, 94] }),
  ab({ id: 'ember_bed', n: 'Ember Bed', type: 'control', pair: 'hoarfrost', disciplines: ['destruction'], lane: 'offense', cdMs: 10000, mana: 22, rune: 'chalked_fire_rune',
    unlock: 50, target: 'area', hitPm: 150, element: 'ember', patch: 'ember_bed', magicXpMult: 1600, versions: [22, 26, 32, 38, 46] }),
  /* WHITE OUT, the Deep Frost's (`tree`): five seconds of snow, and nobody in it can see to shoot (statuses.js `blinds`). */
  ab({ id: 'white_out', n: 'White Out', type: 'control', pair: 'hoarfrost', tree: 'deep_frost', disciplines: ['destruction'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 26, target: 'area', side: 2,
    hitPm: 500, element: 'frost', status: 'chill', patch: 'white_out', magicXpMult: 1600 }),
  ab({ id: 'hush', n: 'Hush', type: 'protection', pair: 'arcane_barrier', disciplines: ['destruction'], lane: 'support', cdMs: 18000, mana: 30, unlock: 60, target: 'area',
    side: 2, status: 'hushed', trigger: [{ metric: 'in_fight', op: 'eq', value: true }], magicXpMult: 1600 }),
  /* REFLECTION, the Still Water's (`tree`, last-ultimates.js): every attack spell comes twice while it stands there. */
  ab({ id: 'reflection', n: 'Reflection', type: 'control', pair: 'hoarfrost', tree: 'still_water', disciplines: ['destruction'], lane: 'support', cdMs: ULTIMATE_MS, mana: 30,
    target: 'self', selfStatus: 'reflected', magicXpMult: 1600, trigger: [{ metric: 'enemies_in_range', op: 'gte', value: 3 }] }),
  /* LIVING FLAME, the Wildfire's (`tree`, ultimates.js): what it lights burns, and the fire moves on. */
  ab({ id: 'living_flame', n: 'Living Flame', type: 'control', pair: 'hoarfrost', tree: 'wildfire', disciplines: ['destruction'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 26,
    target: 'area', hitPm: 900, element: 'ember', blazes: 'ablaze', shownMs: 460, magicXpMult: 1600, trigger: HITS }),
  /* staff — Healer (restoration). Its heals are WATER rune spells (spring water closes wounds, the approved map);
     Greater Mend's mana ladder is the designer's own example (25/30/36/43/52, d3-manacost). A heal is a share of the staff's own blow
     (the spell rule), sized to today's Level 60: Greater Mend 1.42 of a same-Level monster's largest blow on a Graven rune.
     NOT ADOPTED (23-spell-audit.md section 6's Lab variant, lane/moves-pass-1): Greater Mend -20% (2540) with Circle of Renewal +30% (2080)
     cut the healing, not split it (Circle's own rule, two heroes hurt, held its casts at 172 -> 179 an hour): every four held 12 to 22 steps
     shallower and earned 5 to 9% less Level XP (spell-run.mjs plan P, Muster L60 Steady, 6 paired seeds x 8 h). */
  ab({ id: 'greater_mend', n: 'Greater Mend', type: 'heal', disciplines: ['restoration'], lane: 'heal', cdMs: 2000, mana: 25, rune: 'chalked_water_rune', target: 'ally',
    healPm: 3170, base: 50, whenBelowPct: 70, magicXpMult: 1600, versions: [25, 30, 36, 43, 52] }),
  ab({ id: 'circle_of_renewal', n: 'Circle of Renewal', type: 'group_heal', disciplines: ['restoration'], lane: 'heal', cdMs: 12000, mana: 50, rune: 'chalked_water_rune', target: 'party',
    healPm: 1600, base: 25, whenBelowPct: 80, minHurt: 2, radius: 8, magicXpMult: 1600, versions: [50, 60, 72, 86, 104] }),
  /* CLEAR SPRING, THE STAFF'S COUNTER (owner 2026-12-23): a small heal on the whole party that takes every harmful effect off it (a poison, a
     curse, a slow). MEASURED (four grounds, 1.5 h): no XP and 1.7% more supplies while nothing poisons the party; it is worth its slot where
     something does. */
  ab({ id: 'clear_spring', n: 'Purifying Spring', type: 'group_heal', counter: true, takes: 'mend', disciplines: ['restoration'], lane: 'heal', cdMs: 15000, mana: 35,
    rune: 'chalked_water_rune', unlock: 8, target: 'party', healPm: 900, base: 15, whenBelowPct: 80, minHurt: 2, radius: 8, fx: Object.freeze({ cleanse: 9 }),
    magicXpMult: 1600, versions: [35, 42, 50, 60, 72] }),
  /* SPRING TIDE (Tyler 2026-11-08: "instead of a healer area spell lets just do a party heal with a long cooldown", "and
     expensive, and make sure the conditions are available that make sense"): the once-a-minute save beside Circle of
     Renewal's steady top-up, a WATER rune spell on every hero within 8 tiles.
     ITS RULE AND ITS COST (lane/d-spell-tuning, Tyler 2026-11-08: its first rule never fired, and it starved the healer at the
     Chief). A group spell hurts every hero a little, so "two allies under 60%" almost never came true. The rule now reads the
     whole party: the party's HP under 85%, the fight on, and the healer's own mana at 50% or more, so it is never the cast that
     leaves Greater Mend dry. Measured in Deadly fours buying every rune and drink (Warrens 32, Glade 24, 2 seeds x 1 h): the old rule 0 casts
     an hour, and under 75% 0 too; "the fight is on" alone 59 an hour for 37 to 75% more drinks; this rule 6.5 and 13.5 an hour, the drinks
     within 15% of none, and the Warrens four 578 g an hour a head better off. 120 mana (was 160): 44% of a fresh healer's pool at Magic 20, still 2.4 times Circle of Renewal's
     cost on five times its cooldown. Each number is measured in the lane's board section. */
  ab({ id: 'spring_tide', n: 'Spring Tide', type: 'emergency', disciplines: ['restoration'], lane: 'heal', cdMs: 60000, mana: 120, rune: 'chalked_water_rune', unlock: 20,
    target: 'party', healPm: 9510, base: 150, radius: 8, magicXpMult: 1600,
    trigger: [{ metric: 'party_hp_pct', op: 'lt', value: 85 }, { metric: 'in_fight', op: 'eq', value: true }, { metric: 'self_mana_pct', op: 'gte', value: 50 }],
    versions: [120, 144, 173, 207, 249] }),
  /* GREEN SICKNESS (was Nature's Wrath; Tyler 2026-10-23: a POISON rune spell, its element poison): Restoration's
     lower-power area spell, and every monster it hits takes more from every blow for a while (statuses.js sickness,
     Bible §17: a fixed, non-stacking vulnerability that no rune tier raises). Its hits land double alone (aloneHitPm), in place of
     Undertow, cut (23 section 4). */
  ab({ id: 'green_sickness', n: 'Pestilence', type: 'area', disciplines: ['restoration'], lane: 'offense', cdMs: 10000, mana: 20, rune: 'chalked_poison_rune',
    target: 'area', hitPm: 400, base: [3, 6], interrupts: true, element: 'poison', status: 'sickness', aloneHitPm: 2000, magicXpMult: 1600, versions: [20, 24, 29, 35, 41] }),
  /* PROTECTIVE WARD (Bible §17: Restoration's friend shield; roadmap p22; the name is the Bible's, the designer's to
     keep): an EARTH rune spell that shields the ally its conditions name (else the lowest wounded one in reach)
     while that ally holds no shield. Its shell is a share of the staff's blow sized to today's Level 60 (0.85 of a monster's
     largest blow on a Graven rune), on the support lane with every shield (roadmap p12). */
  ab({ id: 'protective_ward', n: 'Protective Ward', type: 'protection', disciplines: ['restoration'], lane: 'support', cdMs: 12000, mana: 25, rune: 'chalked_earth_rune',
    target: 'ally', shieldPm: 1910, base: 30, whenBelowPct: 80, magicXpMult: 1600, versions: [25, 30, 36, 43, 52] }),
  /* THE STAFF'S LATE FOUR (owner's yes 2026-12-23), each the later half of a pair. SLOW WATER: more healing for its mana, over 8 seconds. THORN WARD: a
     smaller shell on a hero that hurts what hits it. NETTLE FIELD: the healer's own patch, and no monster takes more. HELD BREATH: the party takes less for
     a few seconds, and nothing is healed. */
  ab({ id: 'slow_water', n: 'Slow Water', type: 'heal', pair: 'greater_mend', disciplines: ['restoration'], lane: 'heal', cdMs: 3000, mana: 25, unlock: 25,
    rune: 'chalked_water_rune', target: 'ally', healPm: 4400, base: 70, fx: Object.freeze({ hotAll: true, hotMs: 8000 }), magicXpMult: 1600, whenBelowPct: 85,
    versions: [25, 30, 36, 43, 52] }),
  ab({ id: 'thorn_ward', n: 'Thorn Ward', type: 'protection', pair: 'protective_ward', disciplines: ['restoration'], lane: 'support', cdMs: 12000, mana: 25, unlock: 35,
    rune: 'chalked_earth_rune', target: 'ally', shieldPm: 1150, base: 18, allyStatus: 'thorned', magicXpMult: 1600, whenBelowPct: 90, versions: [25, 30, 36, 43, 52] }),
  /* NOTHING WASTED, the Reckoning's (`tree`): what the Staff healed past full comes back out as one bolt. */
  ab({ id: 'nothing_wasted', n: 'Nothing Wasted', type: 'area', pair: 'green_sickness', tree: 'reckoning', disciplines: ['restoration'], lane: 'offense', cdMs: ULTIMATE_MS, mana: 20,
    target: 'area', hitPm: 1800, spendsSaved: 2700, savedLeast: 400, shownMs: 460, magicXpMult: 1600, trigger: [{ metric: 'in_fight', op: 'eq', value: true }] }),
  /* TURNED TO A TOAD, the Withering's (`tree`, last-ultimates.js): one of them stops being a problem. */
  ab({ id: 'turned_to_a_toad', n: 'Turned to a Toad', type: 'protection', pair: 'protective_ward', tree: 'withering', disciplines: ['restoration'], lane: 'support', cdMs: ULTIMATE_MS, mana: 30,
    target: 'enemy', hexes: true, status: 'toad', magicXpMult: 1600, trigger: [{ metric: 'enemy_casting', op: 'gte', value: 1, subject: 'any' }] }),
  /* BREAKING WAVE, the Hearthkeeper's (`tree`, lasting-ultimates.js): it rolls out from the healer over the party, and carries off what stands against it. */
  ab({ id: 'breaking_wave', n: 'Breaking Wave', type: 'protection', pair: 'protective_ward', tree: 'hearthkeeper', disciplines: ['restoration'], lane: 'heal', cdMs: ULTIMATE_MS, mana: 50,
    target: 'party', healPm: 2400, whenBelowPct: 80, minHurt: 2, radius: 8, fx: Object.freeze({ cleanse: 12 }), wave: Object.freeze({ r: 8, far: 3, sharePm: 1000, ms: 700 }), magicXpMult: 1600,
    trigger: [{ metric: 'allies_below', op: 'gte', value: 2, subject: 'under_80' }, { metric: 'enemies_in_range', op: 'gte', value: 2 }] }),
  ab({ id: 'nettle_field', n: 'Nettle Field', type: 'area', pair: 'green_sickness', disciplines: ['restoration'], lane: 'offense', cdMs: 10000, mana: 20, unlock: 50,
    rune: 'chalked_poison_rune', target: 'area', hitPm: 150, element: 'poison', patch: 'nettles', magicXpMult: 1600, versions: [20, 24, 29, 35, 41] }),
  ab({ id: 'held_breath', n: 'Held Breath', type: 'emergency', pair: 'spring_tide', disciplines: ['restoration'], lane: 'support', cdMs: 60000, mana: 120, unlock: 60,
    rune: 'chalked_water_rune', target: 'party', radius: 8, allyStatus: 'held_breath', magicXpMult: 1600, versions: [120, 144, 173, 207, 249],
    trigger: [{ metric: 'party_hp_pct', op: 'lt', value: 85 }, { metric: 'in_fight', op: 'eq', value: true }, { metric: 'self_mana_pct', op: 'gte', value: 50 }] }),
  ...(SPIRIT_BLADES.live ? BLADE_ABILITIES.map(ab) : []),
  /* THE FIST LINE'S TWO STRIKES (itemization plan §7, phase 1; src/data/fists.js: HIDDEN, in this table only while the sample is
     live). One target each, no area. Each comes in fire, ice and poison (FIST_ELEMENTS): the element is the player's choice, the
     row its bar slots, and it lands half a weakness's bonus (weakPm 500). Both name MAGIC as their own skill (`skill`): their
     numbers grow with Magic and they train Magic per mana at the spell rate, while the wraps' blows train Melee.
       CHARGED HANDS (`<element>_hands`): the strike on mana alone, no rune.
       THE PALM (`<element>_palm`): the optional stronger cast, a rune of its element's family, its version by the rune's tier.
     PROVISIONAL numbers beside the built strikes (Flame Strike 10 mana, Power Strike 6). MEASURED (tools/balance-sim/fist-table.mjs,
     lane/d-fists-phase1, alone on Normal at Levels 10 to 57): the mana is not what limits them. Hands at 8, 6 or 4 mana cast within 1%
     as often and moved Level XP under 1% (they wait on their cooldown and the fight), and only the drink bill fell (30 to 8 an hour at
     the Thicket); so the mana stays 8 and 12, which keeps Magic training beside Melee (Magic 19 and Melee 18 at Level 10). */
  /* UNDER THE SPELL RULE (lane/c-spell-rule, 2026-11-21) both strikes are a share of the wraps' own blow, converted at their Level 60
     worth on the hammer's kit (the stand-in the fist tables read): Hands 51%, Palm 136%. Their clocks (one for the Hands whatever the
     element, the Palm standing in for them) and their sizes are lane L43's (32-spell-audit.md C1, C5 row 1). */
  ...(FIST_LINE.live ? FIST_ELEMENTS.flatMap(([family, element, word]) => [
    ab({ id: family + '_hands', n: word + ' Hands', type: 'primary', disciplines: [FIST_LINE.family], skill: 'magic', lane: 'offense', cdMs: 6000, mana: 8,
      target: 'enemy', hitPm: 510, base: [8, 14], element, weakPm: 500, magicXpMult: 1600 }),
    ab({ id: family + '_palm', n: word + ' Palm', type: 'rune', disciplines: [FIST_LINE.family], skill: 'magic', lane: 'offense', cdMs: 8000, mana: 12,
      rune: 'chalked_' + family + '_rune', target: 'enemy', hitPm: 1360, base: [10, 18], element, weakPm: 500, magicXpMult: 1600, versions: [12, 14, 17, 21, 25] }),
  ]) : []),
  /* NECROTIC AND STORM, THE SAMPLE (itemization plan Appendix B3 and §11 phase 6b; Tyler 2026-11-18: "i want each weapon type to have a
     spell for both"): the sword's pair and the wand's pair, in this table only while their switch is on (src/data/necrotic-storm.js).
     A Storm spell is fast and pays back in mana, on the Storm family (the old Air); a Necrotic one drains or Withers, on the Bone family.
     Storm unlocks at 25 and Necrotic at 40 in the weapon's own skill (a sword's Melee, a wand's Magic), so at its unlock a hero already
     casts the Scored (Storm) or Etched (Necrotic) version. Versions on the built ladder (mana x1.2 a version). Magic XP: the sword's at a
     quarter (Flame Strike's 250), the wand's in full. Neither is on any default bar: the new-spell prompt offers each at its unlock.
     THE SWORD'S PAIR (the designer's rulings, whole-game audit 2026-11-20 §6). On the sword's list and the tank's, as Flame Strike is,
     but PARTY ONLY for the tank (`party: ['tank']`, the rule Frost Slam and Shelter keep: Tyler 2026-11-19, tank spells never make a lone
     tank kill faster); a sword alone casts both alone. Each STANDS IN FOR a strike (`replaces`, the audit's change 3): it shares Flame
     Strike's and Power Strike's cooldowns, so a cast replaces one of theirs and the bar never casts more strikes for holding it.
       BRAND    Storm, one target, a kill gives 4 mana back. 10 mana, 8 s.
       REAVE    Necrotic, one target, 30% of the HP it took comes back as HP. 12 mana, 10 s.
     THE WAND'S PAIR, on Fireball's 3x3 (Fireball [7, 12], 25 mana, 8 s; Hoarfrost [5, 9], 22 mana, 10 s).
       THUNDERHEAD  Storm, an area under Fireball's damage, 3 mana back for each monster it hits. 22 mana, 10 s.
       BLIGHT   Necrotic, an area, everything it hits Withered (statuses.js: a monster heals half as much for 6 s). 25 mana, 10 s. Its
                damage is under Thunderhead's (the designer: its worth is Withered, and the Mage is already ahead).
     Mana, cooldowns and returns PROPOSED by the designer (B3); the damages are the designer's §6 rulings (Thunderhead [5, 9] stands, Blight
     about [4, 7]) and, for the sword's pair, MEASURED to its band (Brand about +5% Level XP an hour for a lone sword on a neutral monster,
     the pair at most +10%) in tools/balance-sim/elements-6b-table.mjs (lane/d-elements-6b-rulings, 6 seeds x 2 h, paired, --neutral).
     At the ruled [5, 9] Brand lost 6-8% in place of Flame Strike, so it is [7, 13]: -1.3% / -1.5% in place of Flame Strike (Melee 25 /
     40), +4.2% / +8.8% after it, on Power Strike's turns (the better bar); with Reave [5, 9] the pair lands +1.0%, +6.1% or +8.8% by
     bar order, never more. [8, 14] crossed +10% at 40. Power Strike never scales and a rune strike does, so the gain on its turn grows
     with Melee: re-read at a higher band before going live.
     UNDER THE SPELL RULE (lane/c-spell-rule, 2026-11-21) each damage is a share of the caster's own blow, converted at its Level 60 worth
     (Brand and Reave on the sword's, in Flame Strike's proportion: [7, 13] and [5, 9] of its [8, 14]; Thunderhead and Blight on the wand's,
     in Hoarfrost's: [5, 9] and [4, 7] of its [5, 9]). Their sizes inside the bar budget, and Thunderhead's and Blight's stand-ins, are lane
     L44's (32-spell-audit.md C1, E). */
  ...(NECROTIC_STORM.live ? [
    ab({ id: 'brand', n: 'Brand', type: 'rune', disciplines: ['shield'], party: ['tank'], replaces: ['flame_strike', 'power_strike'], lane: 'offense', cdMs: 8000, mana: 10,
      rune: 'chalked_storm_rune', unlock: 25, target: 'enemy', hitPm: 1270, base: [7, 13], element: 'storm', manaPerKill: 4, magicXpMult: 250, versions: [10, 12, 14, 17, 21] }),
    ab({ id: 'reave', n: 'Reave', type: 'rune', disciplines: ['shield'], party: ['tank'], replaces: ['flame_strike', 'power_strike'], lane: 'offense', cdMs: 10000, mana: 12,
      rune: 'chalked_bone_rune', unlock: 40, target: 'enemy', hitPm: 890, base: [5, 9], element: 'necrotic', leechPm: 300, magicXpMult: 250, versions: [12, 14, 17, 21, 25] }),
    ab({ id: 'updraft', n: 'Thunderhead', type: 'area', disciplines: ['destruction'], lane: 'offense', cdMs: 10000, mana: 22, rune: 'chalked_storm_rune', unlock: 25,
      target: 'area', hitPm: 530, base: [5, 9], element: 'storm', manaPerHit: 3, magicXpMult: 1600, versions: [22, 26, 32, 38, 46] }),
    ab({ id: 'blight', n: 'Blight', type: 'area', disciplines: ['destruction'], lane: 'offense', cdMs: 10000, mana: 25, rune: 'chalked_bone_rune', unlock: 40,
      target: 'area', hitPm: 420, base: [4, 7], element: 'necrotic', status: 'withered', magicXpMult: 1600, versions: [25, 30, 36, 43, 52] }),
  ] : []),
].filter((r) => !(SWORD_ALONE.archived && r.disciplines.join() === SWORD_ALONE.key)).reduce((acc, r) => { acc[r.id] = r; return acc; }, Object.create(null)));
/* The targets that strike a SHAPE (src/core/hunt/shapes.js): an action set that skips area abilities skips them all,
   and a new slot of one starts "when it would hit at least ABILITY_RULES.areaMin". */
export const AREA_TARGETS = Object.freeze(['area', 'line', 'ring']);

/** Does `row` land a BLOW (a share of the hero's own blow, hitPm)? A shape row with only a `status` lands none (Frost Slam). */
export const landsBlow = (row) => !!row && Number.isInteger(row.hitPm);
/** Does `row` HEAL (a share of the caster's blow, or Mend's share of its max HP)? */
export const heals = (row) => !!row && (Number.isInteger(row.healPm) || Number.isInteger(row.healHpPm));
/** Does `row` lay a SHELL (a share of the caster's blow)? */
export const shells = (row) => !!row && Number.isInteger(row.shieldPm);

/** WHAT ONE HIT OF `row` ROLLS FROM A CASTER whose largest blow is `maxHit` (a wiki formula): its share of the blow (blowShare), each
    end raised to the row's beginner's floor (`base` [lo, hi], THE FIRST HOURS, the header): [max(low, base lo), max(top, base hi)]. */
export function hitRange(maxHit, row) {
  const [lo, top] = blowShare(maxHit, row);
  return Array.isArray(row.base) ? [Math.max(lo, row.base[0]), Math.max(top, row.base[1])] : [lo, top];
}

/** WHAT ONE CAST OF `row` LANDS FOR A CASTER whose largest blow is `maxHit` and whose max HP is `maxHp`, at `pm` permille (the
    version's step, the store's share, a Surge: the cast's power), as the engine lands it (a wiki formula, the spell rule):
      a hit     [low, top] of hitRange(maxHit, row), then the monster's defence, then x pm / 1000 (src/core/hunt/damage.js hurt)
      a heal    floor(max(floor(maxHit x healPm / 1000), base) x pm / 1000), Mend's floor(floor(maxHp x healHpPm / 1000) x pm / 1000)
      a shell   floor(max(floor(maxHit x shieldPm / 1000), base) x pm / 1000)
    each at least 1. Answers { hit: [low, top] } | { heal: n } | { shield: n } | null for a row that lands no number. */
export function castAmount(row, maxHit, maxHp, pm) {
  if (!row) return null;
  const at = (n) => Math.max(1, pm === 1000 || !Number.isInteger(pm) ? n : Math.floor((n * pm) / 1000));
  const of = (base, share) => Math.max(1, Math.floor((Math.max(1, Math.floor(Number(base) || 1)) * share) / 1000));
  const floored = (n) => (Number.isInteger(row.base) ? Math.max(n, row.base) : n);
  if (landsBlow(row)) return { hit: hitRange(maxHit, row) };
  if (Number.isInteger(row.healPm)) return { heal: at(floored(of(maxHit, row.healPm))) };
  if (Number.isInteger(row.healHpPm)) return { heal: at(of(maxHp, row.healHpPm)) };
  if (shells(row)) return { shield: at(floored(of(maxHit, row.shieldPm))) };
  return null;
}

/** The shape spec an area row strikes (src/core/hunt/shapes.js): the 3x3 on its aim, a line of `len` from the hero
    through its aim, a ring of `r` round the hero; null for a row that strikes no shape.
    @returns {{shape: string, n?: number, len?: number, wide?: number, r?: number}|null} */
export function areaSpec(row) {
  if (!row) return null;
  /* (a wider square: the row's own `side`, Hailfall's 5x5, or a modded row's fx.side, src/core/hunt/talent-rows.js, Wide Sickness) */
  if (row.target === 'area') return { shape: 'square', n: Math.min(SHAPE_BOUNDS.n[1], ABILITY_RULES.areaSide + (row.side || 0) + (row.fx && Number.isInteger(row.fx.side) ? row.fx.side : 0)) };
  if (row.target === 'line') return { shape: 'line', len: row.len, ...(row.wide ? { wide: row.wide } : {}) };
  if (row.target === 'ring') return { shape: 'ring', r: Number.isInteger(row.r) ? row.r : 1 };
  return null;
}

/** IS ability `id` THE MOVE `name`: itself, the row that took over from it (`takes`), or the later half of the pair it stands in (`pair`). Whatever
    names a move by id (a talent, a Signature, a next cast raised, a condition, a saved bar) asks here, so a name written for a shared move works on
    the weapon's own, and one written for Fireball works on the Hailfall in its place: picking the other of a pair turns nothing off. */
export const isMove = (id, name) => id === name || (typeof name === 'string' && !!ABILITIES[id] && (ABILITIES[id].takes === name || (!!ABILITIES[id].pair && !ABILITIES[id].tree && isMove(ABILITIES[id].pair, name))));
/** The ids that answer to the move `name`: itself first, then each other row that is it (isMove). */
export const movesNamed = (name) => NAMED[name] || (NAMED[name] = Object.freeze([name, ...Object.keys(ABILITIES).filter((id) => id !== name && isMove(id, name))]));
const NAMED = Object.create(null);
/** THE MOVE A HERO OF DISCIPLINE `d` CASTS FOR THE NAME `id` (a saved bar's, a rule's): `id` itself when its weapon holds it, else the
    weapon's own row out of the same old move (Power Strike and all that took over from it), else null. Both ways round, so a bar put
    down with a hammer in hand (Sunder Armor) reads right again with the sword and shield back on (Power Strike). The later half of a pair is read
    as its early one (a bow's Barbed Arrow on a crossbow's bar: Siege Bolt, as its Precision Shot would be). */
export function moveOf(d, id) {
  const own = (x) => !!ABILITIES[x] && ABILITIES[x].disciplines.includes(d), base = (ABILITIES[id] && ABILITIES[id].pair) || id;
  return own(id) ? id : movesNamed((ABILITIES[base] && ABILITIES[base].takes) || base).find(own) || null;
}
/** THE PAIR ability `id` stands in: the early row's id for both of the two (abilities.js `pair`), or null for a move that competes with none. */
export const pairOf = (id) => (ABILITIES[id] ? ABILITIES[id].pair || (HEADS.has(id) ? id : null) : null);
/** The other of `id`'s pair, or null. */
export const pairedWith = (id) => (ABILITIES[id] && ABILITIES[id].pair) || PAIRED[id] || null;
const PAIRED = Object.freeze(Object.fromEntries(Object.values(ABILITIES).filter((r) => r.pair && !r.tree).map((r) => [r.pair, r.id])));
/* the early rows that stand in a pair or have a big move beside them */
const HEADS = new Set(Object.values(ABILITIES).map((r) => r.pair).filter(Boolean));
/** EVERY MOVE ability `id` can't stand on a bar with: the other of its pair and the Ultimate Abilities a Talent Tree teaches beside the two (`tree`); for one of
    those, the two it blocks and every other Ultimate of its weapon. ONE ULTIMATE A HERO (Tyler, 2026-12-28), and they wait out each other's clock (abilities.js gateOf). */
export const rivalsOf = (id) => RIVALS[id] || NO_RIVALS;
const NO_RIVALS = Object.freeze([]);
const vies = (r, o) => (r.tree && o.tree ? r.disciplines.some((d) => o.disciplines.includes(d)) : pairOf(o.id) === pairOf(r.id));
const RIVALS = Object.freeze(Object.fromEntries(Object.values(ABILITIES).filter((r) => pairOf(r.id)).map((r) => [r.id,
  Object.freeze(Object.values(ABILITIES).filter((o) => o !== r && vies(r, o)).map((o) => o.id))])));
/** Is ability `id` an Ultimate Ability: the gold button, first on the bar. */
export const isUltimate = (id) => !!ABILITIES[id] && !!ABILITIES[id].tree;
/** DOES ability `id` START WHAT A WORN SIGNATURE WAITS ON `name` FOR: the move itself (isMove), or the Ultimate that blocks it, so learning one never turns a
    Signature off (Tyler, 2026-12-30). `itself`: `name`'s own row alone, and the Ultimates that block that row. Signatures only: a Talent or a rule on the bar asks isMove. */
export const standsFor = (id, name, itself = false) => {
  const over = isUltimate(id) ? ABILITIES[id].pair : id;
  return itself ? over === name : isMove(id, name) || isMove(over, name);
};
/** The step of its tree a `tree` row is learned at. */
export const TREE_SKILL_STEP = 8;
/** MOVE `id` AS A HERO WITH `steps` ({ tree: steps learned } of the weapon in its hands) PLAYS IT: a tree's big move it has not learned (or has reset) is the
    early row of its pair. */
export const learnedMove = (id, steps) => (ABILITIES[id] && ABILITIES[id].tree && !(steps && steps[ABILITIES[id].tree] >= TREE_SKILL_STEP) ? ABILITIES[id].pair : id);
const TREE_ROWS = Object.freeze(Object.values(ABILITIES).filter((r) => r.tree));
/** THE ULTIMATE ABILITY ON A BAR THE GAME WRITES: the moves `ids` of discipline `d` with the one of the tree walked furthest (`steps`, learned) in the place of the
    first of the abilities it blocks, or behind them all with none there. One already there stays. The bar nobody touched (conditions.js placeBar), Basic Setup, and
    the server's hr_talent_ultimate_on. */
export function withUltimates(ids, d, steps) {
  const at = (r) => (steps && steps[r.tree]) || 0;
  const r = ids.some(isUltimate) ? null : TREE_ROWS.filter((x) => x.disciplines.includes(d) && at(x) >= TREE_SKILL_STEP).sort((x, y) => at(y) - at(x))[0];
  if (!r) return ids.slice();
  const mine = rivalsOf(r.id), i = ids.findIndex((id) => mine.includes(id));
  return i < 0 ? ids.concat(r.id) : ids.map((id, k) => (k === i ? r.id : id)).filter((id) => !mine.includes(id));
}
/** A saved slot's `action` as the move `to` plays it: its id, and no rune's words (`own`, `onEmpty`, `store`) on a move that spends none, which
    the slot check refuses (a Staff's Purifying Spring read as a shield's Stand Fast; the server's hr_hunt_place_bar does the same). */
export function actionAs(action, to) {
  const out = Object.assign({}, action, { id: to });
  if (ABILITIES[to] && !ABILITIES[to].rune) { delete out.own; delete out.onEmpty; delete out.store; }
  return out;
}
/** MOVES THAT ARE GONE, id -> the row a player knew one by. An old hunt's report and a saved slot this weapon has nothing for still name it,
    and its Talents still word themselves from it (every weapon's own recovery `takes` them). Nothing casts one: it is no row of ABILITIES. */
export const RETIRED_MOVES = Object.freeze({ mend: Object.freeze({ id: 'mend', n: 'Mend', disciplines: DISCIPLINE_IDS, skill: 'magic', lane: 'heal', cdMs: 6000, mana: 15,
  target: 'self', healHpPm: 110, whenBelowPct: 50 }) });
/** The row a Talent names its move by, gone or not; null for an id that never was one. */
export const moveRow = (id) => ABILITIES[id] || RETIRED_MOVES[id] || null;
/** What a move's id is called, gone or not; null for an id that never was one. */
export const moveName = (id) => (moveRow(id) || { n: null }).n;
/** The Counters of discipline `d`: every row marked `counter` (the Wand's two, one by element). */
export const countersOf = (d) => Object.values(ABILITIES).filter((a) => a.counter === true && a.disciplines.includes(d)).map((a) => a.id);

/* THE SKILL A DISCIPLINE'S VERSIONS LEVEL ON (DISCIPLINES above). A universal row names its own `skill`. */
export const DISCIPLINE_SKILL = Object.freeze(Object.fromEntries(DISCIPLINE_IDS.map((d) => [d, DISCIPLINES[d].skill])));
/** IS `row` PARTY ONLY for a caster playing hunt role `role` (hunt-roles.js HUNT_ROLES)? `party: true` for every caster, a list of
    roles for a caster playing one of them (Brand and Reave: the tank). The engine's gate (src/core/hunt/abilities.js firstUsable, the
    unit's role) and the bar's words (src/shell/action-facts.js, the server's hunt_settings role) read this one rule. */
export const partyOnly = (row, role) => !!row && (row.party === true || (Array.isArray(row.party) && row.party.includes(role)));
/** May a caster of role `role` cast `row` now, alone in the world (`solo`) or not: a party-only row never alone
    (a reaction's out-of-turn cast, src/core/hunt/abilities.js castNow; the bar's own test is firstUsable's filter). */
export const castsNow = (row, role, solo) => !!row && !(solo && partyOnly(row, role));
/** The alone rule's permille for a cast of `row` (aloneHitPm) while its caster hunts alone (`solo`), else 1000. */
export const alonePmOf = (row, solo) => (solo === true && row && Number.isInteger(row.aloneHitPm) ? row.aloneHitPm : 1000);
/** The ability ids discipline `d` may hold, in data order (its own rows and every universal row). */
export const disciplineAbilities = (d) => Object.values(ABILITIES).filter((a) => a.disciplines.includes(d)).map((a) => a.id);
/** The skill `row`'s unlock, versions and output level on: its own `skill` when it names one (a universal row always does), else
    its discipline's. */
export const abilitySkill = (row) => (row && typeof row.skill === 'string' && row.skill) || DISCIPLINE_SKILL[row && row.disciplines && row.disciplines[0]] || 'magic';
/** THE SKILL A ROW'S HITS TRAIN, when it names its own (`skill` on a discipline's row, the header's field): a weapon skill by the
    damage it lands, null for Magic (Magic is paid per mana spent, never by damage: skills.js DAMAGE_XP_FAMILIES). Undefined for every
    other row, a basic blow and an unknown id: those hits train the weapon family's skill (src/core/hunt-rewards.js). */
export const ownHitSkill = (row) => (row && !row.universal && typeof row.skill === 'string' ? (row.skill === 'magic' ? null : row.skill) : undefined);

/** THE TRIGGER A NEW SLOT OF `row` STARTS WITH, as conditions written ON the slot (the role rule sets,
    rule-subjects.js ROLE_RULES, and a slot the player adds: conditions.js suggestedConditions). Never
    applied behind a slot: one with no conditions fires whenever it is ready (Tyler 2026-10-23, c21). */
export function suggestedTrigger(row) {
  if (!row) return [];
  /* A row's own starting rule (`trigger`), when the generic one below is not right. */
  if (Array.isArray(row.trigger)) return row.trigger.map((c) => Object.assign({}, c));
  if (row.target === 'self') return [{ metric: 'self_hp_pct', op: 'lt', value: row.whenBelowPct }];
  if (row.target === 'ally') return [{ metric: 'ally_hp_pct', op: 'lt', value: row.whenBelowPct, subject: 'lowest' }];
  if (AREA_TARGETS.includes(row.target)) return [{ metric: 'enemies_in_aoe', op: 'gte', value: ABILITY_RULES.areaMin }];
  if (row.target === 'party') return [{ metric: 'allies_below', op: 'gte', value: row.minHurt, subject: 'under_' + row.whenBelowPct }];
  return [];
}

/** WHAT A hitPm ROW HITS FOR (a wiki formula): with M the hero's own largest blow (its unit's maxHit),
      top = max(1, floor(M x hitPm / 1000)),  low = max(1, ceil(top x hitLowPm / 1000)),
    and each hit rolls a whole number from low to top. Answers [low, top]. */
export function blowShare(maxHit, row) {
  const top = Math.max(1, Math.floor((Math.max(1, Math.floor(Number(maxHit) || 1)) * row.hitPm) / 1000));
  return [Math.max(1, Math.ceil((top * ABILITY_RULES.hitLowPm) / 1000)), top];
}

/** Version `n` (1..5) of `row`: { mana, outPm }: the version's mana, and what it lands, permille of the row's share (its rune tier's
    step, runes.js versionStep). A row with no `versions` casts every version at its own mana and share (outPm 1000). */
export function versionOf(row, n) {
  const mana = row && Array.isArray(row.versions) ? row.versions[n - 1] : undefined;
  /* (`full`: the cost before a talent's saving, src/core/hunt/talent-rows.js moddedRow; absent on a row that saves nothing) */
  if (Number.isInteger(mana)) return { mana, outPm: versionStep(n), ...(row.versionsFull ? { full: row.versionsFull[n - 1] } : {}) };
  return { mana: row ? row.mana : 0, outPm: 1000, ...(row && row.manaFull ? { full: row.manaFull } : {}) };
}
