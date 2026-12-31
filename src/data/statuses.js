// ════════════════════════════════════════════════════════════════════════
// src/data/statuses.js — STATUS ROWS (HUNT_SCREEN_SPEC §3.3, parity ST-01..06; the general status system, lane/e2-e3-statuses, E2)
//
// One row per status. The pure engine (src/core/hunt/status.js, its readers src/core/hunt/status-effects.js) is generic: it knows
// stacks, ticks, keys, refresh and expiry, never a status by name. A NEW STATUS IS A ROW HERE, NOT CODE.
//
// ROW SHAPE. Every row: { id, name, key, durationMs, maxStacks, refresh?, hidden? } and ONE OR MORE EFFECTS:
//   key           its STACKING KEY (STATUS_KEYS below, docs/design/redesign/15-signature-candidates.md "Stacking keys"): rows of one key
//                 are one effect. maxStacks and the refresh count every stack of the key on a unit (a `strongest` key) or of the row
//                 (an `add` key, whose different rows add); the readers count one value a key (STATUS_KEYS combine)
//   durationMs    a stack lasts this long (a whole number of sub-steps)
//   maxStacks     stacks one unit may carry at once, any sources
//   refresh       what a new landing does to the stacks already there (default 'restart'):
//                   restart  every stack of the key (an `add` key: of the row) restarts its time; a stack that does not tick is lifted
//                            to a stronger landing's scale (never lowered); one more stack is added under maxStacks; at maxStacks a
//                            weaker stack of ANOTHER row of the key is replaced by the landing (15: "the stronger one replaces")
//                   keep     the stacks there keep their own clocks; at maxStacks the oldest goes; the landing is added (a ground patch)
//   hidden        true: no player meets it yet (no move, Roads option, Trait or Signature lands it). Not offered to the bar's effect picker
//                 (condition-metrics.js EFFECT_IDS, the server's catalogue), not a stacks subject; the engine and its tests read it
// EFFECTS (any combination, except that one stack has ONE scale, so a tick, a tiered slow and a guarded heal cut never share a row):
//   tick          a TICKING status (damage over time, or heal over time with `heals`):
//                   tick [min, max]  the base roll of one tick, inclusive ([1, 1]: a fixed tick, no draw)
//                   everyMs          one tick every this long (a whole number of sub-steps)
//                   blowPm           permille of the SOURCE's own largest blow (its unit's maxHit, the caller passes it: source.maxHit)
//                                    one tick of the base roll lands (THE SPELL RULE, lane/c-spell-rule: a tick grows with the weapon
//                                    and the skill as the cast that landed it does)
//                   tierPermille     multiplier by rune tier, permille, index 0 = tier 1; a source with no rune is tier 1
//                   damageType       the element each tick is dealt as ('physical' or an elements.js id), or
//                   heals            true: each tick HEALS its unit (heal-cut.js healTaken, never past its max HP) instead
//                 A stack's scale is FIXED when it lands (spec §3.3 #6):
//                   scale = max(tierPermille[tier-1], floor(maxHit x blowPm x tierPermille[tier-1] / 1000))
//                   tick  = round(roll(tick) x scale / 1000)
//   ground        { r }: a GROUND status (burning ground). Its stack is held by the unit that placed it, at a tile (`at`), and each
//                 tick lands on every enemy of its holder within r tiles (Chebyshev) of that tile, in id order, one roll for all.
//                 A ticking, damaging row; nothing else; refresh 'keep' (each patch its own place and clock)
//   takenPm       permille MORE (or, negative, LESS) damage its unit takes from every blow while it lasts (damage.js landHit, beside
//                 Hunter's Mark): Sickness +100, a hero's guard -100. Fixed: never scaled by skill or rune tier (Bible §17)
//   dealtPm       permille MORE (or LESS) damage every blow its unit lands deals (damage.js landHit): Weakened -80. Fixed
//   armorPm       permille MORE (or LESS) defence a MONSTER keeps against a blow (damage.js hurt, where defenceReduction comes off):
//                 Armor Break -250. A hero's armour is its gear's (mitigation.js), so on a hero it reads nothing. Fixed
//   slowPm        permille LONGER its unit's next swing interval and its next spell windup run, fixed as each one starts (damage.js
//                 slowed: the swing clock; monster-spells.js: the windup). A slowing row may carry tierPermille (its slow by the rune
//                 tier of the cast that landed it, the tank rune spells 2026-11-19): slow = round(slowPm x tierPermille[tier-1] / 1000)
//   stuns         true: a monster neither moves, swings nor starts a spell while it lasts, and its wind-up ends as it lands (Far Hook). A boss is never stunned
//   silence       true: its unit starts no spell while it lasts (monster-spells.js: its cooldowns still run; a windup already started
//                 still lands, ending one is Stagger's, 23 section 4)
//   parry         true: its unit's NEXT BLOW lands nothing, and the stack is spent on it (damage.js resolveAttacks: a swing and its
//                 splash; monster-spells.js land: a wind-up's landing, which is its caster's blow; a mend strikes no hero and spends
//                 none). A tick is no blow. Fixed: never scaled by skill or rune tier
//   healCutPm    { hero, monster } permille LESS of every heal its unit takes while it lasts, by the unit's side (heal-cut.js healTaken,
//                 the one reader). guard (optional): an element; a HERO's resistance to it lowers the hero's cut by the same percent,
//                 fixed as the stack lands: cut = floor(healCutPm.hero x taken / 1000). A monster's cut is never guarded
//   castPm       permille MORE of what its unit's next cast of a move in `castOf` (a list of move ids) lands, and the stack is spent on
//                 that cast (abilities.js fire: the cast's output, as a version's step, so a hit and a heal both read it; 15 #16). Fixed.
//                 `castElement` in castOf's place: a rune spell of that element; `castBig` beside either: an Ultimate that blocks the only such move
//   quickPm      permille MORE basic attacks in the same time while it lasts: the wait of a swing that starts under it is ms x 1000 / (1000 + quickPm),
//                 up to a whole sub-step (damage.js restart). Fixed
//   bares         true: a monster resists nothing while it lasts, no element and no weapon type; a weakness stays (targeting.js elementOn)
//   burstPm       a monster that dies under it: this share of its max Health lands on every monster in the fight within BURST_TILES of it, an exact
//                 amount from the hero who laid it, which sets off nothing (damage.js burstOf). Fixed
//   drinksPm      a hero under it heals this share of what its own Afflictions tick for (damage.js drinkBack), through healTaken. Fixed
//   linkPm        two monsters chained by one hero: this share of what one loses lands on the other, an exact amount from that hero that never crosses
//                 back and sets off nothing (damage.js crossLink; drag.js linkOf). Fixed
//   feedsPm       on a hero: its next ring swing heals every living hero of its party this share of their own max Health for each monster it hits, at most
//                 SWING_MAX of them, and spends the stack (drag.js bringIn). Fixed
//   shellsPm      the same swing lays a shield of that share instead
//   stallsMs      on a hero: its next Counter pull makes each monster it pulls wait this much longer for its next swing, and spends the stack
//   keepPm       the permille of every hero blow and tick a monster still takes while it lasts (damage.js: a plain share of the amount, on the
//                 scale too, never one of its capped steps): a hard shell
//   mark         true: it does nothing of its own; a Trait's rule asks whether its unit carries it, and from whom (trait-rules.js `hauled`)
// A MODIFIER (no effect of its own):
//   pulled        true on the mark a pull leaves (drag.js dragTo): it does nothing itself; status-effects.js wasPulled reads it, and a row's `vsStatus`
//   affliction    true on a status that ticks its holder: Turn the Page copies it and Blood Ledger drinks from it
// THE CRAFTED SUPPLIES' (src/data/supply-perks.js; each fixed, on the hero):
//   speedPm      permille FASTER its unit walks (supply-perks.js paceOf)         coolPm    permille SHORTER a cooldown that starts under it (coolOf)
//   healPm       permille MORE its hero's heals land (heal-rules.js landHeal)    gainPm    permille MORE every heal it takes lands (heal-cut.js healIn)
//   costPm       permille LESS its abilities and mana attacks cost, under 0      wardPm    permille LESS a blow with an element does to it, under 0
//   leechPm      its own hits give it back this share of the HP they took        mendsPm   the hit gives the most hurt hero this share of its max Health back
//   onHit        a status id: each of its own hits leaves it on the monster (supply-perks.js strikes)
// A MODIFIER (no effect of its own):
//   supply        'meal' or 'drink': the one of its kind its hero carries at a time (supply-perks.js grantMeal)
//   counter       the one ability id whose cast takes it off (src/data/foe-attacks.js, src/core/hunt/foe-attacks.js counterLands)
//   once          true: what the row does holds for its unit's NEXT BLOW only, and the stack is spent once that blow has landed (status.js
//                 spendOnce: damage.js resolveAttacks after a swing and its splash, monster-spells.js after a wind-up's landing). A tick
//                 is no blow (15 #1: "the first blow from each monster you taunt lands at half")
//   releases      tiles: as it wears off, blowPm of its unit's blow for each stack lands on every monster that near it (Give It Back; status.js release)
//   coversPm      permille of each blow at its unit that lands on the hero who laid it in its place (Get Behind Me; damage.js landOn)
//   blinds        true: its monster can't shoot or cast from afar: it walks up to the holding tank (White Out; shooters.js, targeting.js, monster-spells.js). Never a boss
//   thorns        true: each blow its unit takes lands blowPm of the caster's own blow, at the rune's tier, as damageType on what dealt it (damage.js landHit); it
//                 has no tick of its own. A tick answers nothing
//   gathers       true, on a castPm row in stacks: each blow its unit takes lays one more, ending with the first, and the cast spends them all (status.js)
// THE KEYS' COUNT (status-effects.js effectPm): a unit's value of one effect is, over its keys, the key's value summed:
//   strongest  the largest (by size) live stack of the key counts, alone (15: "doesn't stack, the largest counts")
//   add        the strongest stack of each ROW of the key counts, the rows added, held to the key's capPm (15: "different sources add")
//
// Numbers: Bleed's stacks 5 and 6 s are DECIDED (week plan item 6); the tick's share and the +10% tiers are the spell rule's.
// Bleed is generic (Tyler 10-16): heroes and monsters both carry it, and it is physical damage (Tyler 10-16).
// Every HIDDEN row's number is PROVISIONAL (docs/design/redesign 15, 22, 23): the designer's to set when its move ships.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { HUNT_TUNING } from './hunt-tuning.js';
import { PHYSICAL, isElement } from './elements.js';
import { NECROTIC_STORM } from './necrotic-storm.js';
import { SPIRIT_BLADES, BLADE_STATUSES, BLADE_STATUS_KEYS } from './spirit-blades.js';

/* THE STACKING KEYS a status row may name (15 "Stacking keys", 22 section 4.2): how a key's stacks count. capPm: an `add` key's total
   held to this size, permille (absent: no cap). */
export const STATUS_KEYS = Object.freeze({
  bleed: Object.freeze({ combine: 'strongest' }),               // one count of stacks per monster, from every source
  monster_takes_more: Object.freeze({ combine: 'strongest' }),  // Sickness: one a monster, the stronger replaces
  chill: Object.freeze({ combine: 'strongest' }),               // one Chill a monster, a new one restarts the time and keeps the stronger
  withered: Object.freeze({ combine: 'strongest' }),
  poison: Object.freeze({ combine: 'strongest' }),
  armor_break: Object.freeze({ combine: 'strongest' }),         // one a monster, the largest counts
  monster_deals_less: Object.freeze({ combine: 'strongest' }),  // Weakened, Shaken, Hard Challenge: the largest counts
  silenced: Object.freeze({ combine: 'strongest' }),            // one at a time, restarts the time
  parried: Object.freeze({ combine: 'strongest' }),             // one at a time: a second Parry restarts the window, never a second blow
  burning_ground: Object.freeze({ combine: 'strongest' }),
  /* the weapon types' own moves (2026-12-23): a sword's burn, a crossbow's Firepot, the shield's stance */
  burning: Object.freeze({ combine: 'strongest' }),
  pot_fire: Object.freeze({ combine: 'strongest' }),
  standing_fast: Object.freeze({ combine: 'strongest' }),
  /* the late abilities' (the same day): the bow's barbs and its slip, the wand's bed of embers */
  barbed: Object.freeze({ combine: 'strongest' }),
  slipped: Object.freeze({ combine: 'strongest' }),
  ember_bed: Object.freeze({ combine: 'strongest' }),
  /* the Sword's and the Axes': a guard held for three blows, a wound that deepens, an area hit raised */
  measured: Object.freeze({ combine: 'strongest' }),
  deep_wound: Object.freeze({ combine: 'strongest' }),
  wagered: Object.freeze({ combine: 'strongest' }),
  /* the Hammer's and the Crossbow's: blows kept for the next Sunder Armor, a patch of caltrops, a crossbow loaded from cover */
  grudge: Object.freeze({ combine: 'strongest' }),
  caltrops: Object.freeze({ combine: 'strongest' }),
  dug_in: Object.freeze({ combine: 'strongest' }),
  /* the Javelin and Shield's: two guards, a spear that stays in */
  shield_braced: Object.freeze({ combine: 'strongest' }),
  ground_held: Object.freeze({ combine: 'strongest' }),
  spear_barb: Object.freeze({ combine: 'strongest' }),
  /* the Grimoire's: the resistances gone, its two Afflictions, the page that waits for a death, the ledger on the writer */
  unwritten: Object.freeze({ combine: 'strongest' }),
  slow_rot: Object.freeze({ combine: 'strongest' }),
  kindling_page: Object.freeze({ combine: 'strongest' }),
  last_page: Object.freeze({ combine: 'strongest' }),
  blood_ledger: Object.freeze({ combine: 'strongest' }),
  /* the Chain Scythe's: the mark of a pull, two monsters on one chain, and what the next swing or pull brings */
  pulled: Object.freeze({ combine: 'strongest' }),
  stunned: Object.freeze({ combine: 'strongest' }),
  steady: Object.freeze({ combine: 'strongest' }),
  kept: Object.freeze({ combine: 'strongest' }),
  knocked_down: Object.freeze({ combine: 'strongest' }),
  stepped_up: Object.freeze({ combine: 'strongest' }),
  shackled: Object.freeze({ combine: 'strongest' }),
  gather_in: Object.freeze({ combine: 'strongest' }),
  last_sheaf: Object.freeze({ combine: 'strongest' }),
  tangle: Object.freeze({ combine: 'strongest' }),
  /* the shield's and the staff's: a hero that hurts what hits it, a patch of nettles, a party that takes less */
  bristling: Object.freeze({ combine: 'strongest' }),
  holding_back: Object.freeze({ combine: 'strongest' }),
  behind_me: Object.freeze({ combine: 'strongest' }),
  white_out: Object.freeze({ combine: 'strongest' }),
  ablaze: Object.freeze({ combine: 'strongest' }),
  broken_ground: Object.freeze({ combine: 'strongest' }),
  unsteady: Object.freeze({ combine: 'strongest' }),
  axes_aloft: Object.freeze({ combine: 'strongest' }),
  fused: Object.freeze({ combine: 'strongest' }),
  panicked: Object.freeze({ combine: 'strongest' }),
  snow_blind: Object.freeze({ combine: 'strongest' }),
  thorned: Object.freeze({ combine: 'strongest' }),
  toad: Object.freeze({ combine: 'strongest' }),
  not_yet: Object.freeze({ combine: 'strongest' }),
  lured: Object.freeze({ combine: 'strongest' }),
  scarecrow: Object.freeze({ combine: 'strongest' }),
  aloft: Object.freeze({ combine: 'strongest' }),
  pinned: Object.freeze({ combine: 'strongest' }),
  keg: Object.freeze({ combine: 'strongest' }),
  crossed: Object.freeze({ combine: 'strongest' }),
  thrown_back: Object.freeze({ combine: 'strongest' }),
  paged: Object.freeze({ combine: 'strongest' }),
  supper: Object.freeze({ combine: 'strongest' }),
  giant: Object.freeze({ combine: 'strongest' }),
  reflected: Object.freeze({ combine: 'strongest' }),
  sentry_turret: Object.freeze({ combine: 'strongest' }),
  nettles: Object.freeze({ combine: 'strongest' }),
  held_breath: Object.freeze({ combine: 'strongest' }),
  /* (lane/signatures-batch-2) a monster's next blow, cut (15 #1 Bannerman's Pavise): its own key, so it adds to Weakened and never
     replaces it; and a hero's next cast of a named move, raised (15 #16 Lamplighter's Robe) */
  blunted: Object.freeze({ combine: 'strongest' }),
  kindled: Object.freeze({ combine: 'strongest' }),
  /* the same for the next several (`maxStacks` over 1), a key of their own: rows of one key stack to one count */
  blunted_run: Object.freeze({ combine: 'strongest' }),
  kindled_run: Object.freeze({ combine: 'strongest' }),
  /* (lane/signatures-batch-5) a hero's next blow taken, cut (15 #33 Teamster's Mitts): Blunted's mirror, its own key */
  braced: Object.freeze({ combine: 'strongest' }),
  /* "different sources add, the Lab sets one cap for the total" (15): PROVISIONAL caps, the Lab's to set */
  hero_takes_less: Object.freeze({ combine: 'add', capPm: 300 }),
  hero_deals_more: Object.freeze({ combine: 'add', capPm: 300 }),
  heal_over_time: Object.freeze({ combine: 'add' }),
  /* THE ENGINE PIECES' STACKS (lane/talent-effects: src/core/hunt/heal-rules.js, reactions.js). Each stack of a ticking row here carries
     its own fixed tick (`amt`, whole HP, fixed as it lands: a share of the heal or blow that laid it), so it reads no blow and no roll */
  mending: Object.freeze({ combine: 'add' }),          // a heal laid over time: each caster's its own stack
  echo: Object.freeze({ combine: 'add' }),             // a second hit a few seconds later
  frozen_ground: Object.freeze({ combine: 'strongest' }),
  /* THE CRAFTED SUPPLIES' (src/data/supply-perks.js): one meal's and one drink's effect a hero (supply-perks.js grantMeal), so each kind is a
     key of its own and the two add; what a crafted arrow, bolt or whetstone leaves; what a meal's or drink's own hits leave */
  supply_speed: Object.freeze({ combine: 'strongest' }),
  supply_quick: Object.freeze({ combine: 'strongest' }),
  supply_deals: Object.freeze({ combine: 'strongest' }),
  supply_takes: Object.freeze({ combine: 'strongest' }),
  supply_heals: Object.freeze({ combine: 'strongest' }),
  supply_gains: Object.freeze({ combine: 'strongest' }),
  supply_cools: Object.freeze({ combine: 'strongest' }),
  supply_costs: Object.freeze({ combine: 'strongest' }),
  supply_wards: Object.freeze({ combine: 'strongest' }),
  supply_thorns: Object.freeze({ combine: 'strongest' }),
  supply_hits: Object.freeze({ combine: 'strongest' }),
  supply_leech: Object.freeze({ combine: 'strongest' }),
  charge_wound: Object.freeze({ combine: 'strongest' }),
  charge_dull: Object.freeze({ combine: 'strongest' }),
  charge_quick: Object.freeze({ combine: 'strongest' }),
  charge_mark: Object.freeze({ combine: 'strongest' }),
  charge_mend: Object.freeze({ combine: 'strongest' }),
  /* THE ATTACKS WITH A COUNTER (src/data/foe-attacks.js): what a monster lays on the party, and on itself */
  foe_poison: Object.freeze({ combine: 'strongest' }),
  hard_shell: Object.freeze({ combine: 'strongest' }),
  feed: Object.freeze({ combine: 'strongest' }),
  mirror: Object.freeze({ combine: 'strongest' }),
  foe_curse: Object.freeze({ combine: 'strongest' }),
  foe_choke: Object.freeze({ combine: 'strongest' }),
  foe_colors: Object.freeze({ combine: 'strongest' }),
  hauled: Object.freeze({ combine: 'strongest' }),     // the last hero to haul a monster holds it
  /* Spirit Blades' own, only while they are live (src/data/spirit-blades.js) */
  ...(SPIRIT_BLADES.live ? BLADE_STATUS_KEYS : {}),
});

/* The most every short effect together takes off a blow at a hero, permille (Stand Fast 15%, Guarded's key 30%, Braced half): PROVISIONAL */
export const HERO_CUT_CAP_PM = 500;

const TIERS = Object.freeze([1000, 1100, 1200, 1300, 1400]);
/* a monster casts no rune: its status has one tier */
const ONE_TIER = Object.freeze([1000]);
/* a crafted meal's or drink's effect on the hero (src/data/supply-perks.js): a drink's 20 s, a meal's a minute */
const supply = (id, name, key, kind, fx) => Object.freeze({ id, name, key, hidden: true, supply: kind, durationMs: kind === 'drink' ? 20000 : 60000, maxStacks: 1, ...fx });

/* The five rune tiers (src/data/runes.js): Rend's bleed lands +10% a tier above Chalked, the step every rune spell takes
   (runes.js RUNE_TIERS stepPm), so a Graven Rupture Rune's bleed ticks 1.4x a Chalked one's.
   UNDER THE SPELL RULE (Tyler 2026-11-21, call 21-5; plan lane L17: "Rend ... with its bleed converted") a tick rolls its 1-3 times
   the larger of its rune tier's share and 3.3% of the axes' own largest blow (blowPm), fixed as the stack lands: its Level 60 worth
   before the rule (5 stacks held, 15% of a same-Level monster a second), where the old +0.4% a Melee level fell to 10% at Level 110
   (tools/balance-sim/staged/spell-audit.mjs section 4); under about a blow of 30 the tier alone holds it, the first hours' bleed
   (abilities.js `base`, the beginner's floor, Tyler 32-8). */
export const STATUSES = Object.freeze({
  ...(SPIRIT_BLADES.live ? BLADE_STATUSES : {}),
  bleed: Object.freeze({
    id: 'bleed', name: 'Bleed', key: 'bleed',
    tick: Object.freeze([1, 3]), everyMs: 1000, durationMs: 6000, maxStacks: 5,
    blowPm: 33,
    tierPermille: TIERS,
    damageType: 'physical',
  }),
  /* GREEN SICKNESS's mark (Bible §17 Restoration: "lower-power AoE plus a fixed, non-stacking ~10% damage-taken
     vulnerability for a short duration"; lane b-spell-content, PROVISIONAL): one stack, 6 s, +10% from every blow. */
  sickness: Object.freeze({ id: 'sickness', name: 'Sickness', key: 'monster_takes_more', durationMs: 6000, maxStacks: 1, takenPm: 100 }),
  /* PARRIED (the sword's Parry, docs/design/redesign/23-spell-audit.md section 4: "your target's next blow within 2 s lands 0"): the
     monster's next blow, a swing or a wind-up's landing, lands nothing, and the stack is spent on it. Its window is 3 s: a status ticks
     in the sub-step it lands, and a slowed caster's 1.6 s wind-up took 2.1 s, so the 2.1 s it had ran out as the Rat King's Tail Lash landed (2026-12-28) */
  parried: Object.freeze({ id: 'parried', name: 'Parried', key: 'parried', durationMs: 3000, maxStacks: 1, parry: true }),
  /* CHILL (Tyler 2026-11-08, the area-spells design: Hoarfrost's frost; PROVISIONAL, the designer's numbers): its unit's
     swings and spell windups run 30% longer for 4 s, one stack. BY RUNE TIER (the tank rune spells, board 2026-11-19 piece 3):
     30 / 35 / 40 / 45 / 50% on a Chalked .. Graven Ice Rune's cast, for every Ice spell (Hoarfrost, Frost Slam). */
  chill: Object.freeze({ id: 'chill', name: 'Chill', key: 'chill', durationMs: 4000, maxStacks: 1, slowPm: 300,
    tierPermille: Object.freeze([1000, 1167, 1333, 1500, 1667]) }),
  /* WITHERED (itemization plan Appendix B1 and B3; only while the Necrotic switch is on, src/data/necrotic-storm.js): every heal its
     unit takes lands cut for 6 s, one stack, a new landing restarting the 6 s ("It does not stack. A new hit restarts the 6
     seconds"). A HERO loses 30% (a necrotic hit, elements.js ELEMENT_ON_HERO), its necrotic guard lowering that by the same percent
     (at the 40% cap a hero still loses 18%); a MONSTER loses half ("it heals half as much", the hero's Blight). Fixed: never scaled
     by skill or rune tier. PROPOSED, the designer's numbers. */
  ...(NECROTIC_STORM.live ? { withered: Object.freeze({ id: 'withered', name: 'Withered', key: 'withered', durationMs: 6000, maxStacks: 1,
    healCutPm: Object.freeze({ hero: 300, monster: 500 }), guard: 'necrotic' }) } : {}),

  /* ── HIDDEN: the engine's vocabulary for the Roads, the Wraps, Signatures and Traits (E2), while nothing a player meets lands it. Armor
     Break, Weakened, Silenced and Sapped are shown: Roads options lay them, so a bar may test them (lane/roads-wave3; tests/hunt-core/
     talents.mjs bar-can-test) ── */
  /* POISON (15 #7 Floodwater Hatchets: "Rend also applies Poison, 20% of Rend's damage over 6 s"): a poison tick beside Bleed, a share of
     the source's blow as Bleed's is. One stack; a new one restarts it. A Trait that reads a "poisoned" monster (Pestilence's mark) reads
     this one too (`countsAs`, src/core/hunt/trait-rules.js). */
  poison: Object.freeze({ id: 'poison', name: 'Poison', key: 'poison', hidden: true, countsAs: 'sickness',
    tick: Object.freeze([1, 3]), everyMs: 1000, durationMs: 6000, maxStacks: 1, blowPm: 20, tierPermille: TIERS, damageType: 'poison' }),
  /* ARMOR BREAK (22 Coal Hands, Coal Palm: "-25% armor for 6 s"): the monster keeps a quarter less of its defence. One a monster. */
  armor_break: Object.freeze({ id: 'armor_break', name: 'Armor Break', key: 'armor_break', durationMs: 6000, maxStacks: 1, armorPm: -250 }),
  /* WEAKENED (22 Lye: "-8% damage dealt for 8 s"): on the "monster deals less" key with Shaken and Hard Challenge. */
  weakened: Object.freeze({ id: 'weakened', name: 'Weakened', key: 'monster_deals_less', durationMs: 8000, maxStacks: 1, dealtPm: -80 }),
  /* SILENCED (22 Cold Palm: "can't start a spell for 3 s"; 15 #15): one at a time, a new one restarts the time. */
  silenced: Object.freeze({ id: 'silenced', name: 'Silenced', key: 'silenced', durationMs: 3000, maxStacks: 1, silence: true }),
  /* BURNING (the sword's Kindled Edge): a Fire tick beside Bleed, a share of the source's own blow as Bleed's is. One a monster; a new one
     restarts it. */
  burning: Object.freeze({ id: 'burning', name: 'Burning', key: 'burning', hidden: true,
    tick: Object.freeze([1, 3]), everyMs: 1000, durationMs: 6000, maxStacks: 1, blowPm: 55, tierPermille: TIERS, damageType: 'ember' }),
  /* POT FIRE (the crossbow's Firepot): the ground it breaks on burns for 6 s; it is most of what the pot does */
  pot_fire: Object.freeze({ id: 'pot_fire', name: 'Burning Ground', key: 'pot_fire', hidden: true, refresh: 'keep',
    ground: Object.freeze({ r: 1 }), tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 6000, maxStacks: 3, blowPm: 85,
    tierPermille: TIERS, damageType: 'ember' }),
  /* THE LATE ABILITIES' FIVE (owner's yes 2026-12-23). BARBED (Barbed Arrow): a bleed of its own for 8 s that reads
     no armor (`pierces`), where every other tick is cut by it.
     SMOLDER (Ember Dart): Burning, lighter than a sword's. EMBER BED: the ground burns for 6 s. HUSHED (Hush): Silenced for 6 s. SLIPPED (Slip
     Away): 40% less damage taken for 6 s, and `unseen`: no monster turns on it while another hero stands (monster-roles.js reachPick). */
  barbed: Object.freeze({ id: 'barbed', name: 'Barbed', key: 'barbed', hidden: true,
    tick: Object.freeze([1, 3]), everyMs: 1000, durationMs: 8000, maxStacks: 1, blowPm: 26, tierPermille: TIERS, damageType: 'physical', pierces: true }),
  smolder: Object.freeze({ id: 'smolder', name: 'Burning', key: 'burning', hidden: true,
    tick: Object.freeze([1, 3]), everyMs: 1000, durationMs: 6000, maxStacks: 1, blowPm: 42, tierPermille: TIERS, damageType: 'ember' }),
  ember_bed: Object.freeze({ id: 'ember_bed', name: 'Ember Bed', key: 'ember_bed', hidden: true, refresh: 'keep',
    ground: Object.freeze({ r: 1 }), tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 6000, maxStacks: 3, blowPm: 50,
    tierPermille: TIERS, damageType: 'ember' }),
  hushed: Object.freeze({ id: 'hushed', name: 'Silenced', key: 'silenced', hidden: true, durationMs: 6000, maxStacks: 1, silence: true }),
  slipped: Object.freeze({ id: 'slipped', name: 'Slip Away', key: 'slipped', hidden: true, durationMs: 6000, maxStacks: 1, takenPm: -400, unseen: true }),
  /* THE SWORD'S AND THE AXES' (the same yes). MEASURED (Measured Guard): the next three blows land at half, one stack a blow (`each`). DEEP WOUND
     (Butcher's Cut): each of the hero's own blows on it lays one more stack (`deepens`), six at most. WAGERED (Red Wager): the next area move
     lands harder, spent on it. */
  measured: Object.freeze({ id: 'measured', name: 'Measured Guard', key: 'measured', hidden: true, durationMs: 10000, maxStacks: 3, takenPm: -500, once: true, each: true }),
  deep_wound: Object.freeze({ id: 'deep_wound', name: 'Deep Wound', key: 'deep_wound', hidden: true,
    tick: Object.freeze([1, 3]), everyMs: 1000, durationMs: 10000, maxStacks: 6, blowPm: 30, tierPermille: TIERS, damageType: 'physical', deepens: true }),
  wagered: Object.freeze({ id: 'wagered', name: 'Red Wager', key: 'wagered', hidden: true, durationMs: 15000, maxStacks: 1, castPm: 500,
    castOf: Object.freeze(['harrow']) }),
  /* THE HAMMER'S AND THE CROSSBOW'S (the same yes). GRUDGE: each blow the hero takes lays one more stack (`gathers`), and the next Sunder Armor spends
     them all. CALTROPS: a patch that cuts and slows what stands in it. HOBBLED: that slow, on Chill's key, so the two never add. LIMED (Limepot): Poison,
     on each monster struck. DUG IN: the crossbow loads twice as fast (`quickPm`) and the hero takes more. */
  grudge: Object.freeze({ id: 'grudge', name: 'Grudge', key: 'grudge', hidden: true, durationMs: 10000, maxStacks: 5, castPm: 300,
    castOf: Object.freeze(['crack_plate']), gathers: true }),
  /* GIVE IT BACK (the Gatehouse's big move): each blow taken lays one more stack (`gathers`), and as it wears off every stack's share of the tank's blow lands
     on every monster within `releases` tiles (status.js release) */
  holding_back: Object.freeze({ id: 'holding_back', name: 'Give It Back', key: 'holding_back', hidden: true, durationMs: 8000, maxStacks: 20, gathers: true,
    releases: 2, blowPm: 80, tierPermille: ONE_TIER, damageType: 'physical' }),
  /* THE NEXT FIVE (Tyler, 2026-12-27): GET BEHIND ME covers its hero; WHITE OUT's snow blinds
     what stands in it, a second at a time; LIVING FLAME is the Wildfire's own burn, which moves on when its monster falls (ultimates.js) */
  behind_me: Object.freeze({ id: 'behind_me', name: 'Get Behind Me', key: 'behind_me', hidden: true, durationMs: 10000, maxStacks: 1, coversPm: 500 }),
  white_out: Object.freeze({ id: 'white_out', name: 'White Out', key: 'white_out', hidden: true, refresh: 'keep',
    ground: Object.freeze({ r: 3 }), tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 10000, maxStacks: 1, blowPm: 40, tierPermille: TIERS, damageType: 'frost', lays: 'snow_blind' }),
  snow_blind: Object.freeze({ id: 'snow_blind', name: 'Blinded', key: 'snow_blind', hidden: true, durationMs: 1500, maxStacks: 1, blinds: true }),
  living_flame: Object.freeze({ id: 'living_flame', name: 'Living Flame', key: 'burning', hidden: true,
    tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 4000, maxStacks: 1, blowPm: 50, tierPermille: ONE_TIER, damageType: 'ember' }),
  ablaze: Object.freeze({ id: 'ablaze', name: 'Living Flame', key: 'ablaze', hidden: true, durationMs: 12000, maxStacks: 1, kindles: true }),
  /* THE FOUR THAT GO ON AFTER THE CAST (src/core/hunt/lasting-ultimates.js, 2026-12-28): HAMMERFALL's ground and what it does to who stands on it, LET IT FLY's
     axes round their hero, SHORT FUSE's lit arrow and the fear of it */
  broken_ground: Object.freeze({ id: 'broken_ground', name: 'Hammerfall', key: 'broken_ground', hidden: true, refresh: 'keep',
    ground: Object.freeze({ r: 2 }), tick: Object.freeze([1, 1]), everyMs: 500, durationMs: 8000, maxStacks: 1, blowPm: 1, tierPermille: ONE_TIER, lays: 'unsteady' }),
  unsteady: Object.freeze({ id: 'unsteady', name: 'Off Balance', key: 'unsteady', hidden: true, durationMs: 1000, maxStacks: 1, slowPm: 1000, speedPm: -500 }),
  axes_aloft: Object.freeze({ id: 'axes_aloft', name: 'Let It Fly', key: 'axes_aloft', hidden: true, durationMs: 8100, maxStacks: 1, whirlsMs: 1000, whirlsPm: 300, sweepsWide: 2, barePm: 400 }),
  fused: Object.freeze({ id: 'fused', name: 'Short Fuse', key: 'fused', hidden: true, durationMs: 3200, maxStacks: 1, burstsMs: 3000 }),
  panicked: Object.freeze({ id: 'panicked', name: 'Panicked', key: 'panicked', hidden: true, durationMs: 1600, maxStacks: 1, flees: true }),
  /* THE LAST TREES' ULTIMATE ABILITIES (src/core/hunt/last-ultimates.js): an enemy that is a toad, a hero twice its size, a mage whose spells come twice, a crossbow
     that shoots by itself, a hero that will not fall */
  toad: Object.freeze({ id: 'toad', name: 'Toad', key: 'toad', hidden: true, durationMs: 14000, maxStacks: 1, stuns: true, takenPm: 250 }),
  giant: Object.freeze({ id: 'giant', name: 'Twice the Size', key: 'giant', hidden: true, durationMs: 10000, maxStacks: 1, takenPm: -200, sweeps: 2 }),
  reflected: Object.freeze({ id: 'reflected', name: 'Reflection', key: 'reflected', hidden: true, durationMs: 16000, maxStacks: 1, echoes: 1000 }),
  sentry_turret: Object.freeze({ id: 'sentry_turret', name: 'Sentry Turret', key: 'sentry_turret', hidden: true, durationMs: 16000, maxStacks: 1, shotMs: 1200, shotPm: 1300, shoves: 2 }),
  not_yet: Object.freeze({ id: 'not_yet', name: 'Not Yet', key: 'not_yet', hidden: true, durationMs: 8000, maxStacks: 1, quickPm: 1000, undying: true, bitesPm: 80 }),
  /* (late-ultimates.js: SCARECROW on what it draws and on its hero, POWDER KEG, CROSSED OUT) */
  lured: Object.freeze({ id: 'lured', name: 'Lured', key: 'lured', hidden: true, durationMs: 4000, maxStacks: 1, stuns: true }),
  scarecrow: Object.freeze({ id: 'scarecrow', name: 'Scarecrow', key: 'scarecrow', hidden: true, durationMs: 4100, maxStacks: 1, burstsMs: 4000 }),
  aloft: Object.freeze({ id: 'aloft', name: 'In the Air', key: 'aloft', hidden: true, durationMs: 3000, maxStacks: 1, stuns: true, sureFor: Object.freeze(['ranged', 'crossbow', 'javelin']) }),
  pinned: Object.freeze({ id: 'pinned', name: 'Pinned', key: 'pinned', hidden: true, durationMs: 4100, maxStacks: 1, stuns: true, tornMs: 4000 }),
  keg: Object.freeze({ id: 'keg', name: 'Powder Keg', key: 'keg', hidden: true, durationMs: 5300, maxStacks: 1, burstsMs: 5000, storesPm: 500 }),
  crossed: Object.freeze({ id: 'crossed', name: 'Crossed Out', key: 'crossed', hidden: true, durationMs: 10000, maxStacks: 1, endsPm: 350 }),
  /* (THROWN BACK, BACK FROM THE PAGE and HARVEST SUPPER, on heroes) */
  thrown_back: Object.freeze({ id: 'thrown_back', name: 'Thrown Back', key: 'thrown_back', hidden: true, durationMs: 7000, maxStacks: 1, throwsPm: 1000 }),
  paged: Object.freeze({ id: 'paged', name: 'Back From the Page', key: 'paged', hidden: true, durationMs: 20000, maxStacks: 1, inks: true }),
  supper: Object.freeze({ id: 'supper', name: 'Harvest Supper', key: 'supper', hidden: true, durationMs: 12000, maxStacks: 1, quickPm: 600 }),
  caltrops: Object.freeze({ id: 'caltrops', name: 'Caltrops', key: 'caltrops', hidden: true, refresh: 'keep',
    ground: Object.freeze({ r: 1 }), tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 8000, maxStacks: 3, blowPm: 36,
    tierPermille: TIERS, damageType: 'physical', lays: 'hobbled' }),
  hobbled: Object.freeze({ id: 'hobbled', name: 'Slowed', key: 'chill', hidden: true, durationMs: 2000, maxStacks: 1, slowPm: 200 }),
  limed: Object.freeze({ id: 'limed', name: 'Poison', key: 'poison', hidden: true, countsAs: 'sickness',
    tick: Object.freeze([1, 3]), everyMs: 1000, durationMs: 8000, maxStacks: 1, blowPm: 40, tierPermille: TIERS, damageType: 'poison' }),
  dug_in: Object.freeze({ id: 'dug_in', name: 'Dug In', key: 'dug_in', hidden: true, durationMs: 6000, maxStacks: 1, quickPm: 1000, takenPm: 250 }),
  /* THE JAVELIN AND SHIELD'S (the same yes): SHIELD BRACE short and strong, HOLD GROUND longer and lighter, BARBED SPEAR's wound. */
  shield_braced: Object.freeze({ id: 'shield_braced', name: 'Shield Brace', key: 'shield_braced', hidden: true, durationMs: 7000, maxStacks: 1, takenPm: -500 }),
  ground_held: Object.freeze({ id: 'ground_held', name: 'Hold Ground', key: 'ground_held', hidden: true, durationMs: 10000, maxStacks: 1, takenPm: -300 }),
  spear_barb: Object.freeze({ id: 'spear_barb', name: 'Barbed', key: 'spear_barb', hidden: true,
    tick: Object.freeze([1, 3]), everyMs: 1000, durationMs: 6000, maxStacks: 1, blowPm: 90, tierPermille: TIERS, damageType: 'physical' }),
  /* THE GRIMOIRE'S (the same yes; the numbers test-hunted 2026-12-23: +4% over a Bow, +8% over a Hammer). */
  unwritten: Object.freeze({ id: 'unwritten', name: 'Unwritten', key: 'unwritten', hidden: true, durationMs: 8000, maxStacks: 1, bares: true }),
  slow_rot: Object.freeze({ id: 'slow_rot', name: 'Slow Rot', key: 'slow_rot', hidden: true, affliction: true,
    tick: Object.freeze([1, 3]), everyMs: 1000, durationMs: 10000, maxStacks: 1, blowPm: 58, tierPermille: TIERS, damageType: 'poison' }),
  kindling_page: Object.freeze({ id: 'kindling_page', name: 'Kindling Page', key: 'kindling_page', hidden: true, affliction: true,
    tick: Object.freeze([1, 3]), everyMs: 1000, durationMs: 10000, maxStacks: 1, blowPm: 58, tierPermille: TIERS, damageType: 'ember' }),
  last_page: Object.freeze({ id: 'last_page', name: 'Last Page', key: 'last_page', hidden: true, durationMs: 16000, maxStacks: 1, burstPm: 50 }),
  blood_ledger: Object.freeze({ id: 'blood_ledger', name: 'Blood Ledger', key: 'blood_ledger', hidden: true, durationMs: 8000, maxStacks: 1, drinksPm: 250 }),
  /* THE CHAIN SCYTHE'S (owner's yes 2026-12-24; the numbers test-hunted the same day). SHACKLED's share was 350: the party with no tank earned 22% more. */
  pulled: Object.freeze({ id: 'pulled', name: 'Pulled', key: 'pulled', hidden: true, durationMs: 6000, maxStacks: 1, pulled: true }),
  stunned: Object.freeze({ id: 'stunned', name: 'Stunned', key: 'stunned', hidden: true, durationMs: 1000, maxStacks: 1, stuns: true }),
  /* after a leap's or a lift's Stun: no other of theirs lands for four seconds past it (big-moves.js stunFrom) */
  steady: Object.freeze({ id: 'steady', name: 'Steady', key: 'steady', hidden: true, durationMs: 5000, maxStacks: 1, mark: true }),
  /* turned by a throw or a leap: a Stalker, which breaks off a Challenge halfway, stays for all of that hold (monster-roles.js reaimOf) */
  kept: Object.freeze({ id: 'kept', name: 'Kept', key: 'kept', hidden: true, durationMs: 1000, maxStacks: 1, mark: true }),
  /* a tank on the ground after a Brute's heavy hit (src/core/hunt/knockdown.js): the one Stun a hero can take */
  knocked_down: Object.freeze({ id: 'knocked_down', name: 'Knocked Down', key: 'knocked_down', hidden: true, durationMs: 1500, maxStacks: 1, stuns: true }),
  /* the front fighter who takes over while the tank is down (knockdown.js KD-4): basic attacks twice as fast, and it takes a little less */
  stepped_up: Object.freeze({ id: 'stepped_up', name: 'Stepped Up', key: 'stepped_up', hidden: true, durationMs: 20000, maxStacks: 1, quickPm: 1000, takenPm: -70 }),
  shackled: Object.freeze({ id: 'shackled', name: 'Shackled', key: 'shackled', hidden: true, durationMs: 8000, maxStacks: 1, linkPm: 200 }),
  gather_in: Object.freeze({ id: 'gather_in', name: 'Gather In', key: 'gather_in', hidden: true, durationMs: 12000, maxStacks: 1, feedsPm: 25 }),
  last_sheaf: Object.freeze({ id: 'last_sheaf', name: 'Last Sheaf', key: 'last_sheaf', hidden: true, durationMs: 12000, maxStacks: 1, shellsPm: 30 }),
  tangle: Object.freeze({ id: 'tangle', name: 'Tangle', key: 'tangle', hidden: true, durationMs: 14000, maxStacks: 1, stallsMs: 2000 }),
  /* THE SHIELD'S AND THE STAFF'S (the same yes). BASHED (Shield Bash): Weakened's key, so the two never add. BRISTLING and THORNED (Bristle, Thorn Ward):
     each blow the hero takes lands one tick's worth on what dealt it (`thorns`), a share of the blow of the hero who cast it. NETTLES: a patch that
     poisons. HELD BREATH: less taken by every hero it lands on. */
  bashed: Object.freeze({ id: 'bashed', name: 'Weakened', key: 'monster_deals_less', hidden: true, durationMs: 6000, maxStacks: 1, dealtPm: -100 }),
  bristling: Object.freeze({ id: 'bristling', name: 'Bristle', key: 'bristling', hidden: true, durationMs: 8000, maxStacks: 1, thorns: true, blowPm: 250,
    tierPermille: TIERS, damageType: 'physical' }),
  thorned: Object.freeze({ id: 'thorned', name: 'Thorn Ward', key: 'thorned', hidden: true, durationMs: 8000, maxStacks: 1, thorns: true, blowPm: 60,
    tierPermille: TIERS, damageType: 'physical' }),
  nettles: Object.freeze({ id: 'nettles', name: 'Nettles', key: 'nettles', hidden: true, refresh: 'keep',
    ground: Object.freeze({ r: 1 }), tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 8000, maxStacks: 3, blowPm: 30, tierPermille: TIERS, damageType: 'poison' }),
  held_breath: Object.freeze({ id: 'held_breath', name: 'Held Breath', key: 'held_breath', hidden: true, durationMs: 5000, maxStacks: 1, takenPm: -350 }),
  /* STANDING FAST (the shield's Counter, Stand Fast): 15% less damage taken for 6 s, on its own key, so it adds to Guarded's. MEASURED at 25%
     (2026-12-23, fours with Talents, four grounds, 2 seeds of 2 h on Steady): a second Wand in the Staff's place earned 12% more XP than the Staff,
     at 15% it is 7%, and a four with a Staff earns the same at both */
  standing_fast: Object.freeze({ id: 'standing_fast', name: 'Stand Fast', key: 'standing_fast', hidden: true, durationMs: 6000, maxStacks: 1, takenPm: -150 }),
  /* BURNING GROUND (15 #10 Coal Runner's Bow: "Flame Volley leaves the ground burning for 4 s, 10% of its damage a second"): a patch
     round the tile it lands on, each its own; three at most from one hero. */
  burning_ground: Object.freeze({ id: 'burning_ground', name: 'Burning Ground', key: 'burning_ground', hidden: true, refresh: 'keep',
    ground: Object.freeze({ r: 1 }), tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 4000, maxStacks: 3, blowPm: 100,
    tierPermille: TIERS, damageType: 'ember' }),
  /* E2's three hero statuses (20 band 1): a hero takes less (Guard Strike, #17), deals more (#16, #18, #38), heals over time
     (Lasting Circle, Steady Mend). Each on an `add` key: different sources add, under the key's cap. */
  guarded: Object.freeze({ id: 'guarded', name: 'Guarded', key: 'hero_takes_less', hidden: true, durationMs: 4000, maxStacks: 1, takenPm: -100 }),
  emboldened: Object.freeze({ id: 'emboldened', name: 'Emboldened', key: 'hero_deals_more', hidden: true, durationMs: 6000, maxStacks: 1, dealtPm: 100 }),
  renewing: Object.freeze({ id: 'renewing', name: 'Renewing', key: 'heal_over_time', hidden: true,
    tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 6000, maxStacks: 1, blowPm: 150, tierPermille: TIERS, heals: true }),

  /* ── THE ENGINE PIECES (lane/talent-effects; the Roads, Signatures and Traits share them). Hidden: no live move lands one. ── */
  /* MENDING (Steady Mend, Lingering Mending, Lasting Circle: "heals over N s"): a heal laid over time. Its stack's tick is the heal's
     share, fixed as it lands (`amt`), and its time the move's (`hotMs`, a whole number of ticks); up to 4 casters' at once, each its own. */
  mending: Object.freeze({ id: 'mending', name: 'Mending', key: 'mending', hidden: true, refresh: 'keep',
    tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 6000, maxStacks: 4, blowPm: 1, tierPermille: TIERS, heals: true }),
  /* ECHO (15 "a second hit a few seconds later", Slow Burn): one tick of a fixed share of the blow that laid it, at the end of its time */
  echo: Object.freeze({ id: 'echo', name: 'Echo', key: 'echo', hidden: true, refresh: 'keep',
    tick: Object.freeze([1, 1]), everyMs: 2000, durationMs: 2000, maxStacks: 5, blowPm: 1, tierPermille: TIERS, damageType: 'physical' }),
  /* SAPPED (Weakening Sickness: "Sick enemies: -6% damage dealt"): beside Sickness, on the "monster deals less" key */
  sapped: Object.freeze({ id: 'sapped', name: 'Sapped', key: 'monster_deals_less', durationMs: 6000, maxStacks: 1, dealtPm: -60 }),
  /* FROZEN GROUND (Cold Ground: "Frozen ground 4 s, chills enemies on it"): a patch round the tank that lays Chill on every enemy in it
     each second (`lays`), one a hero */
  frozen_ground: Object.freeze({ id: 'frozen_ground', name: 'Frozen Ground', key: 'frozen_ground', hidden: true, refresh: 'keep',
    ground: Object.freeze({ r: 1 }), tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 4000, maxStacks: 1, blowPm: 1,
    tierPermille: TIERS, lays: 'chill' }),
  /* BLUNTED (15 #1 Bannerman's Pavise: "the first blow from each monster you taunt lands at half damage"): the monster's next blow, a
     swing and its splash or a wind-up's landing, deals half, and the stack is spent on it; 10 s if it never swings */
  blunted: Object.freeze({ id: 'blunted', name: 'Blunted', key: 'blunted', hidden: true, durationMs: 10000, maxStacks: 1, dealtPm: -500, once: true }),
  /* BLUNTED, STEEPED AND GRAND SLAM FROM AN ULTIMATE (2026-12-30, signatures.js `ultimates`): the same, for the next several (`times`), a blow or a cast each */
  blunted_three: Object.freeze({ id: 'blunted_three', name: 'Blunted', key: 'blunted_run', hidden: true, durationMs: 15000, maxStacks: 3, dealtPm: -500, once: true, each: true }),
  steeped_four: Object.freeze({ id: 'steeped_four', name: 'Steeped', key: 'kindled_run', hidden: true, durationMs: 30000, maxStacks: 4, castPm: 300,
    castOf: Object.freeze(['greater_mend']) }),
  grand_slam_four: Object.freeze({ id: 'grand_slam_four', name: 'Grand Slam', key: 'kindled_run', hidden: true, durationMs: 30000, maxStacks: 4, castPm: 1000,
    castOf: Object.freeze(['crack_plate', 'anvil_drop']) }),
  /* KINDLED (15 #16 Lamplighter's Robe: "your next Fireball or Frost Lance deals 30% more damage"): spent on that cast; 30 s to use it */
  kindled: Object.freeze({ id: 'kindled', name: 'Kindled', key: 'kindled', hidden: true, durationMs: 30000, maxStacks: 1, castPm: 300,
    castOf: Object.freeze(['fireball', 'frost_lance']) }),
  /* STEEPED (15 #20 Greened Bracers, lane/signatures-batch-3: "Pestilence: your next Greater Mend heals 30% more"): Kindled's key, a
     healer's next cast raised, spent on it; 30 s to use it */
  steeped: Object.freeze({ id: 'steeped', name: 'Steeped', key: 'kindled', hidden: true, durationMs: 30000, maxStacks: 1, castPm: 300,
    castOf: Object.freeze(['greater_mend']) }),
  /* STOKED (15 #24 Stoker's Ring, lane/designer-sig-batch4: "Ice rune spells: your next Fire rune spell deals 45% more damage"): Kindled's
     key, a hero's next cast raised, on a Fire rune spell, spent on it; 30 s to use it. By its element and not its name: Hailfall, an Ice spell,
     answers to Fireball's (abilities.js `pair`) and spent on itself what it had just laid */
  stoked: Object.freeze({ id: 'stoked', name: 'Stoked', key: 'kindled', hidden: true, durationMs: 30000, maxStacks: 1, castPm: 450,
    castElement: 'ember', castBig: Object.freeze(['give_it_back']) }),
  /* WHETTED (15 Troll Picker's Hooks, lane/signatures-batch-5: "Gash hits 3 or more: your next Rend deals 40% more damage"): Kindled's key,
     the axes' next Rend raised, spent on it; 30 s to use it */
  whetted: Object.freeze({ id: 'whetted', name: 'Whetted', key: 'kindled', hidden: true, durationMs: 30000, maxStacks: 1, castPm: 400,
    castOf: Object.freeze(['rend']) }),
  /* DRILLED (Pikeman's Gauntlets, 2026-12-30: "Flame Strike hits: Power Strike resets and its next use deals double damage"): Whetted's shape on
     Power Strike and whatever stands in its place; 30 s to use it */
  drilled: Object.freeze({ id: 'drilled', name: 'Drilled', key: 'kindled', hidden: true, durationMs: 30000, maxStacks: 1, castPm: 1000,
    castOf: Object.freeze(['power_strike']) }),
  /* GRAND SLAM (Klappa's Klub, 2026-12-24: "Sweeping Blow hits 3 or more: your next Sunder Armor or Anvil Drop deals double damage"): Whetted's
     shape on the hammer's two heavy blows, spent on the one it raises; 30 s to use it */
  grand_slam: Object.freeze({ id: 'grand_slam', name: 'Grand Slam', key: 'kindled', hidden: true, durationMs: 30000, maxStacks: 1, castPm: 1000,
    castOf: Object.freeze(['crack_plate', 'anvil_drop']) }),
  /* HAULED (a Trait's, src/data/traits.js `hauled`): the monsters its wearer Challenges or pulls, for 4 s. It does nothing of its own: the Trait's rule reads whose
     it is (`src`, src/core/hunt/trait-rules.js) and pays the party. Laid only by a hero that wears the Trait */
  hauled: Object.freeze({ id: 'hauled', name: 'Hauled', key: 'hauled', hidden: true, durationMs: 4000, maxStacks: 1, mark: true }),
  /* BRACED (15 #33 Teamster's Mitts, lane/signatures-batch-5: "Power Strike: the next blow you take lands at half"): Blunted's mirror on a
     hero, the next blow AT it at half, spent once that blow has landed (status.js spendOnce on the taken side, damage.js landHit); its
     own key, so it adds to Guarded's and never replaces it; 10 s if no blow comes */
  braced: Object.freeze({ id: 'braced', name: 'Braced', key: 'braced', hidden: true, durationMs: 10000, maxStacks: 1, takenPm: -500, once: true }),
  /* THE ATTACKS WITH A COUNTER (src/data/foe-attacks.js, owner 2026-12-23), each taken off by its one ability. Hidden: the bar has a
     condition for each (condition-metrics.js party_poisoned, enemy_in_shell, enemy_healing), never the effect picker. The poisons tick
     for `blowPm` permille of the blow the attack hands them (its tickPm); a feeding monster's tick is a share of its own health (layStack) */
  sewer_fever: Object.freeze({ id: 'sewer_fever', name: 'Sewer Fever', key: 'foe_poison', hidden: true, counter: 'clear_spring',
    tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 12000, maxStacks: 1, blowPm: 1000, tierPermille: ONE_TIER, damageType: 'poison' }),
  venom: Object.freeze({ id: 'venom', name: 'Venom', key: 'foe_poison', hidden: true, counter: 'clear_spring',
    tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 8000, maxStacks: 1, blowPm: 1000, tierPermille: ONE_TIER, damageType: 'poison' }),
  thick_skin: Object.freeze({ id: 'thick_skin', name: 'Thick Skin', key: 'hard_shell', hidden: true, counter: 'crack_plate', durationMs: 6000, maxStacks: 1, keepPm: 600 }),
  feed: Object.freeze({ id: 'feed', name: 'Feed', key: 'feed', hidden: true, counter: 'rend',
    tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 6000, maxStacks: 1, blowPm: 1000, tierPermille: ONE_TIER, heals: true }),
  moss_dressing: Object.freeze({ id: 'moss_dressing', name: 'Moss Dressing', key: 'feed', hidden: true, counter: 'rend',
    tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 8000, maxStacks: 1, blowPm: 1000, tierPermille: ONE_TIER, heals: true }),
  dipped_arrows: Object.freeze({ id: 'dipped_arrows', name: 'Dipped Arrows', key: 'foe_poison', hidden: true, counter: 'clear_spring',
    tick: Object.freeze([1, 1]), everyMs: 1000, durationMs: 10000, maxStacks: 1, blowPm: 1000, tierPermille: ONE_TIER, damageType: 'poison' }),
  slag_crust: Object.freeze({ id: 'slag_crust', name: 'Slag Crust', key: 'hard_shell', hidden: true, counter: 'crack_plate', durationMs: 8000, maxStacks: 1, keepPm: 550 }),
  /* `mirrors`: an ability of that element does its holder nothing and comes back at its caster (src/core/hunt/foe-attacks.js thrownBack) */
  polished_cauldron: Object.freeze({ id: 'polished_cauldron', name: 'Polished Cauldron', key: 'mirror', hidden: true, counter: 'fireball', durationMs: 8000, maxStacks: 1, mirrors: 'frost' }),
  white_heat: Object.freeze({ id: 'white_heat', name: 'White Heat', key: 'mirror', hidden: true, counter: 'frost_lance', durationMs: 8000, maxStacks: 1, mirrors: 'ember' }),
  hasks_price: Object.freeze({ id: 'hasks_price', name: "Hask's Price", key: 'foe_curse', hidden: true, counter: 'clear_spring', durationMs: 12000, maxStacks: 1,
    takenPm: 100, healCutPm: Object.freeze({ hero: 250, monster: 250 }) }),
  choking: Object.freeze({ id: 'choking', name: 'Choking', key: 'foe_choke', hidden: true, counter: 'siege_bolt', durationMs: 8000, maxStacks: 1, dealtPm: -350 }),
  /* THE CRAFTED SUPPLIES (Tyler 2026-12-25; which item leaves which: src/data/supply-perks.js). Hidden: no bar condition reads one. PROVISIONAL
     until Tyler picks the numbers. DRINKS, 20 s: */
  quick_step: supply('quick_step', 'Quick Step', 'supply_speed', 'drink', { speedPm: 300 }),
  limber: supply('limber', 'Limber', 'supply_quick', 'drink', { quickPm: 112 }),
  high_color: supply('high_color', 'High Color', 'supply_deals', 'drink', { dealtPm: 80 }),
  good_cheer: supply('good_cheer', 'Good Cheer', 'supply_heals', 'drink', { healPm: 150 }),
  quick_wits: supply('quick_wits', 'Quick Wits', 'supply_cools', 'drink', { coolPm: 150 }),
  fire_in_hand: supply('fire_in_hand', 'Fire in Hand', 'supply_hits', 'drink', { onHit: 'cordial_burn' }),
  /* MEALS, a minute: */
  well_fed: supply('well_fed', 'Well Fed', 'supply_gains', 'meal', { gainPm: 150 }),
  scurry: supply('scurry', 'Scurry', 'supply_speed', 'meal', { speedPm: 150 }),
  wolfish: supply('wolfish', 'Wolfish', 'supply_hits', 'meal', { onHit: 'wolf_bite' }),
  light_supper: supply('light_supper', 'Light Supper', 'supply_quick', 'meal', { quickPm: 112 }),
  thick_set: supply('thick_set', 'Thickset', 'supply_takes', 'meal', { takenPm: -60 }),
  bristle_bones: supply('bristle_bones', 'Fish Bones', 'supply_thorns', 'meal', { thorns: true, blowPm: 200, tierPermille: ONE_TIER, damageType: 'physical' }),
  clear_broth: supply('clear_broth', 'Clear Broth', 'supply_costs', 'meal', { costPm: -200 }),
  hard_shelled: supply('hard_shelled', 'Hard-Shelled', 'supply_takes', 'meal', { takenPm: -100 }),
  sword_arm: supply('sword_arm', 'Sword Arm', 'supply_deals', 'meal', { dealtPm: 80 }),
  cold_hands: supply('cold_hands', 'Cold Hands', 'supply_hits', 'meal', { onHit: 'frostfin_chill' }),
  blood_up: supply('blood_up', 'Blood Up', 'supply_leech', 'meal', { leechPm: 50, dealtPm: 50 }),
  moonlit: supply('moonlit', 'Moonlit', 'supply_wards', 'meal', { wardPm: -200 }),
  /* what they leave on a monster */
  cordial_burn: Object.freeze({ id: 'cordial_burn', name: 'Burning', key: 'burning', hidden: true,
    tick: Object.freeze([1, 1]), everyMs: 2000, durationMs: 4000, maxStacks: 1, blowPm: 40, tierPermille: ONE_TIER, damageType: 'ember' }),
  wolf_bite: Object.freeze({ id: 'wolf_bite', name: 'Bitten', key: 'charge_wound', hidden: true,
    tick: Object.freeze([1, 1]), everyMs: 2000, durationMs: 4000, maxStacks: 1, blowPm: 30, tierPermille: ONE_TIER, damageType: 'physical' }),
  frostfin_chill: Object.freeze({ id: 'frostfin_chill', name: 'Slowed', key: 'chill', hidden: true, durationMs: 3000, maxStacks: 1, slowPm: 100 }),
  /* CHARGES, by metal: each basic attack that lands leaves its own */
  iron_barbs: Object.freeze({ id: 'iron_barbs', name: 'Iron Barbs', key: 'charge_wound', hidden: true,
    tick: Object.freeze([1, 1]), everyMs: 2000, durationMs: 4000, maxStacks: 1, blowPm: 40, tierPermille: ONE_TIER, damageType: 'physical' }),
  steel_edge: Object.freeze({ id: 'steel_edge', name: 'Winded', key: 'charge_dull', hidden: true, durationMs: 4000, maxStacks: 1, dealtPm: -70 }),
  mithril_light: Object.freeze({ id: 'mithril_light', name: 'Light Hand', key: 'charge_quick', hidden: true, durationMs: 4000, maxStacks: 1, quickPm: 112 }),
  rune_mark: Object.freeze({ id: 'rune_mark', name: 'Rune-Marked', key: 'charge_mark', hidden: true, durationMs: 4000, maxStacks: 1, takenPm: 70 }),
  ember_heads: Object.freeze({ id: 'ember_heads', name: 'Ember Splinters', key: 'charge_wound', hidden: true,
    tick: Object.freeze([1, 1]), everyMs: 2000, durationMs: 4000, maxStacks: 1, blowPm: 80, tierPermille: ONE_TIER, damageType: 'ember' }),
  first_light: Object.freeze({ id: 'first_light', name: 'First Light', key: 'charge_mend', hidden: true, durationMs: 1000, maxStacks: 1, mendsPm: 10 }),
  colors_raised: Object.freeze({ id: 'colors_raised', name: 'Raise the Colors', key: 'foe_colors', hidden: true, counter: 'unwrite', durationMs: 12000, maxStacks: 1, dealtPm: 300 }),
});

/** True when a row ticks (damage or heal over time; a ground patch ticks too). */
export const ticks = (row) => Array.isArray(row.tick);

/** Does row `row` do its bearer harm: a damage tick, a heal cut, a slow, a silence, more taken, less dealt, less armor? A ground patch is its
    holder's, never on it. */
export const hurts = (row) => !!row && !row.ground && ((ticks(row) && !row.heals && !row.circles) || !!row.healCutPm || row.slowPm > 0 || row.silence === true || row.stuns === true
  || row.parry === true || row.takenPm > 0 || row.dealtPm < 0 || row.armorPm < 0);

/** A HARMFUL row on a hero (a cleanse takes it off, src/core/hunt/heal-rules.js). A row with a `counter` goes for that ability alone. */
export const harmful = (row) => hurts(row) && !row.counter;

/** A SLOWING STACK'S SLOW, permille, at its fixed `scale` (status.js stackScale: the landing's tier share, 1000 with none):
    round(slowPm x scale / 1000). One formula for the engine (damage.js slowed) and the bar's words. 0 for a row that slows nothing. */
export function slowAt(row, scale) {
  if (!row || !Number.isInteger(row.slowPm)) return 0;
  const s = Number.isInteger(scale) ? scale : 1000;
  return Math.floor((row.slowPm * s + 500) / 1000);
}

/** The permille a slowing row's stack lands at from a cast of rune tier `tier` (its `tierPermille`, 1000 with none or no tier). */
export function slowScaleAt(row, tier) {
  const list = row && Array.isArray(row.tierPermille) ? row.tierPermille : null;
  return list && Number.isInteger(tier) && tier >= 1 && tier <= list.length ? list[tier - 1] : 1000;
}

const ID = /^[a-z0-9_]{1,32}$/;
/** How far a `burstPm` reaches from the monster that fell, tiles. */
export const BURST_TILES = 2;
/** The most monsters a readied swing counts (`feedsPm`, `shellsPm`). */
export const SWING_MAX = 5;

/* the effect fields, and the fields a ticking effect owns */
const SIGNED = Object.freeze(['takenPm', 'dealtPm', 'armorPm']);
/* the Chain Scythe's (the header) */
const SCYTHE = Object.freeze(['linkPm', 'feedsPm', 'shellsPm', 'stallsMs']);
/* the crafted supplies' (the header) */
/* the last trees' (src/core/hunt/ultimates.js): `sweeps` tiles round a hero its basic attack also lands on; `echoes` permille of each attack spell cast again; `shotMs` how
   often a sentry turret shoots, `shotPm` of the hero's blow a shot; `undying` no blow takes its hero under 1 HP; `bitesPm` of its Health back a basic attack that lands;
   `burstsMs` when what stands or burns goes off; `storesPm` of what its holder loses is kept for that; `endsPm` of its Health and under, a hit finishes it;
   `throwsPm` of its hero's blow is what an arrow or spell turned round lands for; `inks` that an ink copy fights beside its hero (src/core/hunt/pack-state.js INK);
   `kindles` its hero's fire abilities set what they hit alight; `whirlsMs` how often its hero's axes pass everyone within `sweepsWide` tiles, `whirlsPm` of its blow,
   and `barePm` of a basic attack is what its fists land meanwhile; `flees` its holder runs from the party and does nothing else */
const ULTIMATE = Object.freeze(['sureFor', 'tornMs', 'shoves', 'sweeps', 'echoes', 'shotMs', 'undying', 'bitesPm', 'burstsMs', 'storesPm', 'endsPm', 'throwsPm', 'inks', 'kindles', 'whirlsMs', 'whirlsPm', 'sweepsWide', 'barePm', 'flees']);
const SUPPLIED = Object.freeze(['speedPm', 'healPm', 'gainPm', 'coolPm', 'costPm', 'wardPm', 'leechPm', 'mendsPm']);
const TICK_FIELDS = Object.freeze(['tick', 'everyMs', 'blowPm', 'damageType', 'heals', 'lays']);
const KNOWN = new Set(['id', 'name', 'key', 'durationMs', 'maxStacks', 'refresh', 'hidden', ...TICK_FIELDS, 'tierPermille', 'ground',
  ...SIGNED, 'slowPm', 'silence', 'stuns', 'parry', 'healCutPm', 'guard', 'castPm', 'castOf', 'castElement', 'castBig', 'once', 'countsAs', 'unseen', 'pierces', 'each', 'deepens', 'gathers', 'quickPm', 'thorns', 'releases', 'coversPm', 'blinds', 'bares', 'burstPm', 'drinksPm', 'affliction', ...SCYTHE, ...ULTIMATE, 'shotPm', ...SUPPLIED, 'onHit', 'supply', 'pulled', 'mark', 'keepPm', 'mirrors', 'counter', 'edges', 'circles', 'fallsPm']);
/** The effects a row carries, by name: tick, ground, takenPm, dealtPm, armorPm, slowPm, quickPm, silence, stuns, parry, healCutPm, castPm, thorns, mark, keepPm. */
export function effectsOf(row) {
  const out = [];
  if (row.tick !== undefined) out.push('tick');
  if (row.ground !== undefined) out.push('ground');
  for (const k of [...SIGNED, 'slowPm', 'quickPm', 'silence', 'stuns', 'parry', 'healCutPm', 'castPm', 'thorns', 'releases', 'coversPm', 'blinds', 'bares', 'burstPm', 'drinksPm', 'keepPm', 'mirrors', ...SCYTHE, ...ULTIMATE, ...SUPPLIED, 'onHit', 'mark', 'edges']) if (row[k] !== undefined) out.push(k);
  return out;
}

const tierListProblem = (tp) => (!Array.isArray(tp) || !tp.length || !tp.every((n) => Number.isInteger(n) && n >= 1000) ? 'tierPermille must be a non-empty list of integers >= 1000'
  : tp.some((n, i) => i && n < tp[i - 1]) ? 'tierPermille must not fall with tier' : null);

/** Every problem with one status row, as strings. Empty = valid. */
export function validateStatus(row) {
  if (!row || typeof row !== 'object') return ['status row is not an object'];
  const out = [];
  const at = 'status ' + row.id + ': ';
  const posInt = (k) => { if (!Number.isInteger(row[k]) || row[k] <= 0) out.push(at + k + ' must be a positive integer, got ' + row[k]); };
  const onGrid = (k) => { if (Number.isInteger(row[k]) && row[k] % HUNT_TUNING.stepMs !== 0) out.push(at + k + ' ' + row[k] + ' is not a whole number of ' + HUNT_TUNING.stepMs + ' ms sub-steps'); };
  if (typeof row.id !== 'string' || !ID.test(row.id)) out.push('status id ' + row.id + ' is not [a-z0-9_]');
  if (typeof row.name !== 'string' || !row.name) out.push(at + 'needs a name');
  for (const k of Object.keys(row)) if (!KNOWN.has(k)) out.push(at + k + ' is no status field' + (['scalesWith', 'skillPermillePerLevel'].includes(k) ? ' (retired by the spell rule: a tick is a share of its source\'s blow, blowPm)' : ''));
  if (!Object.prototype.hasOwnProperty.call(STATUS_KEYS, row.key)) out.push(at + 'key ' + row.key + ' is no stacking key (STATUS_KEYS)');
  if (row.refresh !== undefined && row.refresh !== 'restart' && row.refresh !== 'keep') out.push(at + 'refresh is restart or keep');
  if (row.hidden !== undefined && row.hidden !== true) out.push(at + 'hidden is true or absent');
  for (const k of ['durationMs', 'maxStacks']) posInt(k);
  onGrid('durationMs');
  const fx = effectsOf(row);
  if (!fx.length && row.pulled !== true) out.push(at + 'does nothing: it needs an effect (tick, ground, takenPm, dealtPm, armorPm, slowPm, quickPm, silence, parry, healCutPm, castPm, thorns, bares, burstPm, drinksPm, linkPm, feedsPm, shellsPm, stallsMs, mark, keepPm or mirrors)');
  /* ONE SCALE A STACK: a tick's (its source's blow), a tiered slow's (its rune tier) or a guarded heal cut's (the hero's guard) */
  const scaled = [row.tick !== undefined, row.slowPm !== undefined && row.tierPermille !== undefined, row.healCutPm !== undefined].filter(Boolean).length;
  if (scaled > 1) out.push(at + 'a tick, a tiered slow and a heal cut each fix a stack\'s scale: one a row');
  if (row.tick !== undefined && row.slowPm !== undefined) out.push(at + 'a ticking status never slows (its scale is its tick\'s)');
  for (const k of SIGNED) {
    if (row[k] !== undefined && (!Number.isInteger(row[k]) || row[k] === 0 || row[k] < -999 || row[k] > 1000)) out.push(at + k + ' must be a non-zero integer -999..1000');
  }
  if (row.slowPm !== undefined && (!Number.isInteger(row.slowPm) || row.slowPm <= 0 || row.slowPm > 1000)) out.push(at + 'slowPm must be an integer 1..1000');
  if (row.quickPm !== undefined && !(Number.isInteger(row.quickPm) && row.quickPm > 0 && row.quickPm <= 1000 && row.slowPm === undefined)) out.push(at + 'quickPm must be an integer 1..1000, never beside a slow');
  for (const k of SUPPLIED) if (row[k] !== undefined && !(Number.isInteger(row[k]) && row[k] !== 0 && Math.abs(row[k]) <= 500 && (k === 'speedPm' || (row[k] < 0) === (k === 'costPm' || k === 'wardPm')))) out.push(at + k + ' is a whole permille up to 500, a cost or a ward under 0 and the rest over it');
  if (row.onHit !== undefined && !(typeof row.onHit === 'string' && ID.test(row.onHit) && row.onHit !== row.id)) out.push(at + 'onHit names the status its hero\'s hits leave');
  if (row.supply !== undefined && row.supply !== 'meal' && row.supply !== 'drink') out.push(at + 'supply is meal or drink');
  if (row.silence !== undefined && row.silence !== true) out.push(at + 'silence is true or absent');
  if (row.stuns !== undefined && row.stuns !== true) out.push(at + 'stuns is true or absent');
  if (row.parry !== undefined && row.parry !== true) out.push(at + 'parry is true or absent');
  if (row.blinds !== undefined && row.blinds !== true) out.push(at + 'blinds is true or absent');
  if (row.bares !== undefined && row.bares !== true) out.push(at + 'bares is true or absent');
  if (row.pulled !== undefined && row.pulled !== true) out.push(at + 'pulled is true or absent');
  if (row.stallsMs !== undefined && !(Number.isInteger(row.stallsMs) && row.stallsMs > 0 && row.stallsMs % HUNT_TUNING.stepMs === 0)) out.push(at + 'stallsMs is whole sub-steps');
  for (const k of ['coversPm', 'burstPm', 'drinksPm', 'linkPm', 'feedsPm', 'shellsPm']) if (row[k] !== undefined && !(Number.isInteger(row[k]) && row[k] >= 1 && row[k] <= 1000)) out.push(at + k + ' is a whole permille 1..1000');
  if (row.affliction !== undefined && !(row.affliction === true && row.tick && !row.heals && !row.ground)) out.push(at + 'affliction is true on a status that ticks its holder, or absent');
  if (row.sweeps !== undefined && !(Number.isInteger(row.sweeps) && row.sweeps >= 1 && row.sweeps <= 3)) out.push(at + 'sweeps is 1..3 tiles');
  if (row.echoes !== undefined && !(Number.isInteger(row.echoes) && row.echoes >= 1 && row.echoes <= 1000)) out.push(at + 'echoes is a whole permille 1..1000');
  if (row.shotMs !== undefined && !(Number.isInteger(row.shotMs) && row.shotMs > 0 && row.shotMs % HUNT_TUNING.stepMs === 0 && Number.isInteger(row.shotPm) && row.shotPm > 0)) out.push(at + 'shotMs is whole sub-steps, beside a shotPm');
  if (row.burstsMs !== undefined && !(Number.isInteger(row.burstsMs) && row.burstsMs > 0 && row.burstsMs % HUNT_TUNING.stepMs === 0 && row.burstsMs < row.durationMs)) out.push(at + 'burstsMs is whole sub-steps, before the status ends');
  for (const k of ['storesPm', 'endsPm', 'throwsPm']) if (row[k] !== undefined && !(Number.isInteger(row[k]) && row[k] >= 1 && row[k] <= 1000)) out.push(at + k + ' is a whole permille 1..1000');
  if (row.inks !== undefined && row.inks !== true) out.push(at + 'inks is true or absent');
  if (row.shoves !== undefined && !(Number.isInteger(row.shoves) && row.shoves >= 1 && row.shoves <= 3)) out.push(at + 'shoves is 1..3 tiles');
  if (row.sureFor !== undefined && !(Array.isArray(row.sureFor) && row.sureFor.length > 0)) out.push(at + 'sureFor names the weapon types');
  if (row.tornMs !== undefined && !(Number.isInteger(row.tornMs) && row.tornMs > 0 && row.tornMs % HUNT_TUNING.stepMs === 0 && row.tornMs < row.durationMs)) out.push(at + 'tornMs is whole sub-steps, before the status ends');
  if (row.kindles !== undefined && row.kindles !== true) out.push(at + 'kindles is true or absent');
  if (row.flees !== undefined && row.flees !== true) out.push(at + 'flees is true or absent');
  if (row.whirlsMs !== undefined && !(Number.isInteger(row.whirlsMs) && row.whirlsMs > 0 && row.whirlsMs % HUNT_TUNING.stepMs === 0 && row.whirlsPm > 0 && Number.isInteger(row.sweepsWide) && row.sweepsWide >= 1 && row.sweepsWide <= 3)) out.push(at + 'whirlsMs is whole sub-steps, beside a whirlsPm and a sweepsWide of 1..3 tiles');
  for (const k of ['whirlsPm', 'barePm']) if (row[k] !== undefined && !(Number.isInteger(row[k]) && row[k] >= 1 && row[k] <= 1000)) out.push(at + k + ' is a whole permille 1..1000');
  if (row.unseen !== undefined && row.unseen !== true) out.push(at + 'unseen is true or absent');
  if (row.pierces !== undefined && !(row.pierces === true && row.tick && !row.heals && !row.ground)) out.push(at + 'pierces is true on a status that ticks its holder, or absent');
  if (row.each !== undefined && !(row.each === true && row.once === true)) out.push(at + 'each is true on a once status, or absent');
  if (row.deepens !== undefined && !(row.deepens === true && row.tick && !row.heals && !row.ground && row.maxStacks > 1)) out.push(at + 'deepens is true on a status that ticks its holder in stacks, or absent');
  if (row.gathers !== undefined && !row.releases && !(row.gathers === true && row.castPm && row.maxStacks > 1)) out.push(at + 'gathers is true on a raised next cast in stacks, or absent');
  if (row.keepPm !== undefined && (!Number.isInteger(row.keepPm) || row.keepPm < 1 || row.keepPm > 999)) out.push(at + 'keepPm must be an integer 1..999 (a shell never takes a whole blow)');
  /* (Spirit Blades', src/data/spirit-blades.js) */
  if (row.edges !== undefined && !(typeof row.edges === 'string' && ID.test(row.edges) && row.edges !== row.id && row.tick === undefined && Number.isInteger(row.blowPm) && row.blowPm >= 1 && row.blowPm <= 1000 && isElement(row.damageType))) out.push(at + 'edges names the status a raised basic attack lays, beside a blowPm 1..1000 and an element');
  if (row.circles !== undefined && !(row.circles && Number.isInteger(row.circles.r) && row.circles.r >= 1 && row.circles.r <= 3 && row.tick && !row.heals && !row.ground)) out.push(at + 'circles is { r: 1..3 } on a status that ticks what stands round its holder');
  if (row.fallsPm !== undefined && !(row.circles && Number.isInteger(row.fallsPm) && row.fallsPm >= 1000 && row.fallsPm <= 5000)) out.push(at + 'fallsPm is a whole permille 1000..5000 on a status that circles');
  if (row.mirrors !== undefined && !(isElement(row.mirrors) && row.counter !== undefined)) out.push(at + 'mirrors is an element, on a status with a counter');
  if (row.counter !== undefined && !(typeof row.counter === 'string' && ID.test(row.counter))) out.push(at + 'counter is an ability id');
  if (row.mark !== undefined && row.mark !== true) out.push(at + 'mark is true or absent');
  /* COUNTS AS ANOTHER STATUS where a Trait asks for that one (trait-rules.js statusOn): one step, never itself */
  if (row.countsAs !== undefined && (typeof row.countsAs !== 'string' || !ID.test(row.countsAs) || row.countsAs === row.id)) out.push(at + 'countsAs names another status id');
  /* A NEXT CAST RAISED (castPm, kindled): a whole permille and the moves whose cast spends it */
  if (row.castPm !== undefined && (!Number.isInteger(row.castPm) || row.castPm <= 0 || row.castPm > 1000)) out.push(at + 'castPm must be an integer 1..1000');
  if ((row.castPm === undefined ? 0 : 1) !== (row.castOf === undefined ? 0 : 1) + (row.castElement === undefined ? 0 : 1)) out.push(at + 'castPm and castOf (or castElement) come together (the share and the moves that spend it)');
  if (row.castElement !== undefined && !isElement(row.castElement)) out.push(at + 'castElement is an element');
  if (row.castOf !== undefined && !(Array.isArray(row.castOf) && row.castOf.length && row.castOf.every((m) => typeof m === 'string' && ID.test(m)))) out.push(at + 'castOf is a list of move ids');
  /* ONCE: a blow's effect (more or less dealt, or, on a hero, taken: Braced), spent on the next blow; one side a row, nothing that ticks,
     slows or lies on the ground */
  if (row.once !== undefined && (row.once !== true || (row.dealtPm === undefined) === (row.takenPm === undefined) || row.tick !== undefined || row.ground !== undefined || row.slowPm !== undefined)) out.push(at + 'once is true on a status that moves what its unit deals (dealtPm) or takes (takenPm), one of them, nothing that ticks, slows or lies on the ground');
  if (row.healCutPm !== undefined) {
    const c = row.healCutPm;
    if (!c || typeof c !== 'object' || Object.keys(c).sort().join() !== 'hero,monster' || !['hero', 'monster'].every((k) => Number.isInteger(c[k]) && c[k] > 0 && c[k] < 1000)) {
      out.push(at + 'healCutPm must be { hero, monster }, each an integer 1..999 (a cut never stops a heal whole)');
    }
  }
  if (row.guard !== undefined && (row.healCutPm === undefined || !isElement(row.guard))) out.push(at + 'guard is an element id on a heal-cutting status');
  /* tierPermille: a ticking row's (required) or a slowing row's (optional), never a fixed one's (Bible §17) */
  if (row.tierPermille !== undefined && row.tick === undefined && row.slowPm === undefined && !row.thorns && !row.releases && !row.edges) out.push(at + 'only a ticking, a slowing or a thorned status has a tierPermille');
  /* THORNS: a tick's own numbers (blowPm, tierPermille, damageType), landed for each blow taken in place of each second */
  if (row.thorns !== undefined && !(row.thorns === true && row.tick === undefined && row.ground === undefined && row.slowPm === undefined && Number.isInteger(row.blowPm) && row.blowPm >= 1 && row.blowPm <= 1000
    && row.tierPermille !== undefined && (row.damageType === PHYSICAL || isElement(row.damageType)))) out.push(at + 'thorns is true beside a blowPm 1..1000, a tierPermille and a damageType, on a status that neither ticks nor slows');
  if (row.releases !== undefined && !(Number.isInteger(row.releases) && row.releases >= 1 && row.releases <= 3 && row.gathers === true && row.tick === undefined && row.thorns === undefined
    && Number.isInteger(row.blowPm) && row.blowPm >= 1 && row.blowPm <= 1000 && row.tierPermille !== undefined && row.damageType === PHYSICAL)) out.push(at + 'releases is 1..3 tiles on a status that gathers, beside a blowPm 1..1000, a tierPermille and physical damage');
  if (row.tierPermille !== undefined) {
    const p = tierListProblem(row.tierPermille);
    if (p) out.push(at + p);
    else if (row.slowPm !== undefined && slowAt(row, row.tierPermille[row.tierPermille.length - 1]) > 1000) out.push(at + 'its deepest tier slows more than 1000 permille');
  }
  if (row.tick !== undefined) {
    if (!Array.isArray(row.tick) || row.tick.length !== 2 || !row.tick.every((n) => Number.isInteger(n) && n >= 1) || row.tick[0] > row.tick[1]) {
      out.push(at + 'tick must be [min, max], integers >= 1, min <= max');
    }
    posInt('everyMs');
    onGrid('everyMs');
    /* THE SPELL RULE (lane/c-spell-rule): a tick is a share of its source's own blow, never a number that grows with a skill level. */
    if (!Number.isInteger(row.blowPm) || row.blowPm < 1 || row.blowPm > 1000) out.push(at + 'blowPm must be an integer 1..1000 (permille of the source\'s largest blow a tick)');
    if (row.tierPermille === undefined) out.push(at + 'tierPermille must be a non-empty list of integers >= 1000');
    /* a tick hurts as 'physical' or an element (src/data/elements.js, contract §1.5), or heals: one or the other */
    if (row.heals !== undefined && (row.heals !== true || row.damageType !== undefined)) out.push(at + 'a tick heals (heals: true) or deals a damageType, never both');
    /* LAYS (frozen ground): a ground patch whose tick lays a status on every enemy in it, instead of dealing damage or, with a damageType, before
       it does (caltrops) */
    if (row.lays !== undefined) {
      if (row.ground === undefined || row.heals !== undefined) out.push(at + 'a patch that lays a status is a ground status that heals nothing');
      if (typeof row.lays !== 'string' || !ID.test(row.lays) || row.lays === row.id) out.push(at + 'lays names another status id');
    }
    if (row.heals === undefined && !(row.lays !== undefined && row.damageType === undefined) && row.damageType !== PHYSICAL && !isElement(row.damageType)) out.push(at + 'damageType must be physical or an element id, got ' + row.damageType);
  } else {
    for (const k of TICK_FIELDS) if (row[k] !== undefined && !((row.thorns || row.releases || row.edges) && (k === 'blowPm' || k === 'damageType'))) out.push(at + 'a status that does not tick has no ' + k);
  }
  if (row.ground !== undefined) {
    const g = row.ground;
    if (!g || typeof g !== 'object' || Object.keys(g).join() !== 'r' || !Number.isInteger(g.r) || g.r < 0 || g.r > 3) out.push(at + 'ground is { r }, a whole radius 0..3 tiles');
    if (row.tick === undefined || row.heals !== undefined) out.push(at + 'a ground status ticks damage (or lays a status)');
    if (fx.some((k) => k !== 'tick' && k !== 'ground')) out.push(at + 'a ground status only ticks (its holder carries nothing else)');
    if (row.refresh !== 'keep') out.push(at + 'a ground status keeps each patch (refresh keep)');
  }
  return out;
}
