// ════════════════════════════════════════════════════════════════════════
// src/data/rule-subjects.js — THE PER-HERO HUNT SETTINGS' VOCABULARY
// (HUNT_SCREEN_SPEC §3.2, §3.7; Game Designer)
//
// Hunts are idle (Tyler 2026-10-16): the bar is CONFIGURATION, never a list of
// conditional supply slots or manual presses. What a hero may be told lives
// here; the abilities its bar orders are src/data/abilities.js, food and drink
// are src/data/consumables.js, the option keys the server stores are
// src/data/hunt-sessions.js ACTION_SET_OPTIONS. The C2 supply-slot language
// (subjects, operators, slot kinds and targets, the default slot preset, the
// pull count and its cap, the cooldown-lane table) was retired with the C2
// action bar (lane S1, 2026-10-17): the lanes are consumables.js laneMs and
// abilities.js ABILITY_LANES, one source each.
//
// Read by src/core/hunt/{targeting,roles,damage}.js and the server catalogue
// (tools/gen-hunt-sessions.mjs). Every number is ASSUMED (spec §5 #13).
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { ABILITIES, suggestedTrigger } from './abilities.js';
import { SPIRIT_BLADES, SWORD_ALONE } from './spirit-blades.js';
import { BASIC_SUPPLIES } from './supply-basics.js';

/* WHICH FOE A HERO TAKES FIRST (spec §3.2 #11; src/core/hunt/targeting.js
   ORDER implements each). `follow` takes the leader's target; in a party of
   one there is no leader to follow and it reads as the hero's own nearest. */
export const TARGET_MODES = Object.freeze({
  nearest: Object.freeze({ label: 'Nearest' }),
  weakest: Object.freeze({ label: 'Lowest HP' }),
  highest_pct: Object.freeze({ label: 'Highest HP %' }),
  strongest: Object.freeze({ label: 'Strongest' }),
  follow: Object.freeze({ label: 'Follow the Leader' }),
});
export const DEFAULT_TARGET_MODE = 'nearest';

/* FIGHT STANCES, in permille of damage dealt and taken (Offensive +10% / +10%,
   Defensive -10% / -15%). One table; src/core/hunt/damage.js hurt() is its only reader. */
export const HUNT_STANCES = Object.freeze({
  offensive: Object.freeze({ dealt: 1100, taken: 1100, label: 'Offensive' }),
  balanced: Object.freeze({ dealt: 1000, taken: 1000, label: 'Balanced' }),
  defensive: Object.freeze({ dealt: 900, taken: 850, label: 'Defensive' }),
});
export const DEFAULT_STANCE = 'balanced';

/* DISTANCE: the tiles a hero keeps from its own target (ranged) or kites at (chase off). */
export const HERO_DISTANCE = Object.freeze({ min: 1, max: 8 });

/* PER-ROLE DEFAULTS (RO-15; the sim's HERO_SETTINGS rows). `chase: false` with
   `dist > 1` is KITING (RO-09). A party with no Melee hero sets every ranged hero's
   chase off (RO-14, src/core/hunt/roles.js defaultSettings).
   THE STYLES (the decision audit, 2026-12-22): the tank Defensive, everyone else Offensive. It paid +14% to +20% Level XP over all
   Balanced on every ground tried, so it was a setting to find, not a choice. A style a player set is theirs and stays.
   THE DISTANCES (Tyler 2026-12-23: "stop defaulting them to 5/6 distance and do 3/4 instead"): healer 3, Mage 4. */
export const ROLE_DEFAULTS = Object.freeze({
  tank: Object.freeze({ dist: 1, tmode: 'nearest', stance: 'defensive', chase: true }),
  melee_dps: Object.freeze({ dist: 1, tmode: 'follow', stance: 'offensive', chase: true }),
  skirmisher: Object.freeze({ dist: 3, tmode: 'follow', stance: 'offensive', chase: true }),
  ranger: Object.freeze({ dist: 3, tmode: 'follow', stance: 'offensive', chase: true }),
  healer: Object.freeze({ dist: 3, tmode: 'follow', stance: 'offensive', chase: true }),
  mage: Object.freeze({ dist: 4, tmode: 'follow', stance: 'offensive', chase: true }),
});

/* THE ROLE DEFAULT RULE SETS (the action engine, Tyler 2026-10-18): the ability
   slots a hero fights with while its bar holds none of its own, in priority
   order, in the slot wire shape (src/data/condition-metrics.js). Each slot's
   trigger is WRITTEN ON IT as real conditions (Tyler 2026-10-23, c21: the screen
   shows what the engine does): its ability's suggested trigger (abilities.js
   suggestedTrigger: a self-shield under its whenBelowPct, an ally heal under it for
   the lowest ally, an area at areaMin monsters, a party heal at minHurt allies),
   unless the row names its own. The HEALER attacks only when nobody needs healing
   (Tyler P1, the solo healer): Pestilence waits while any ally in reach is
   under 70%, so its mana goes to Greater Mend first; its basic attack never waits.
   NO DEFAULT BAR HOLDS A SPELL IT CAN'T CAST (designer 2026-11-05, lane/d-caster-first-fights; Tyler: a preconfigured
   bar is fine for the tutorial and early game only). The kit carries no rune (Tyler 2026-10-23), so every default rune
   slot names its family's PLAIN store rune, never a deeper one (`action.store`, written on the slot like its trigger; with the spell unlocked
   and no rune in the bag, the game charges gold per cast), its own runes first. A caster's spells are its style, so
   they stand on its bar; a weapon hero's rune spell (sword Flame Strike, axes Rend, bow Flame Volley) is the player's
   choice, offered with its price by the tutorial's "A spell costs runes". A saved bar is never touched.
   The server projects these as the default bar (hr_hunt_role_rules, restated by
   2027-03-09-caster-starter-bars.sql, pinned equal by tests/hunt-core/conditions.mjs sql-rows and starter-bar-fires). */
const storeOf = (id) => { const r = ABILITIES[id]; const b = r && r.rune ? BASIC_SUPPLIES.find((x) => x.partner === r.rune) : null; return b ? b.id : null; };
const slot = (id, conditions, join) => Object.freeze({ id: 'd_' + id,
  action: Object.freeze(Object.assign({ type: 'ability', id }, storeOf(id) ? { store: storeOf(id) } : {})),
  conditions: Object.freeze((conditions || suggestedTrigger(ABILITIES[id])).map((c) => Object.freeze(c))), join: join || 'and' });
/* THE MANA GATES: a default store-fed spell behind a core one fires only at the top of a fight, so the core spell always
   has its mana. Measured on the real settle, 6-seed medians, against first-grounds-net-chain and drop-tables (raise a gate before
   touching a ground's coin if another row turns the chain red):
   Pestilence 40 (the alone rule fires: lane/talents-ux, QA pass 18 P2-8): at 78 a Healer healing itself never got there (0.5 to 6
   casts an hour alone). 78 -> 40, default bar, Steady, 6 paired seeds x 2 h: alone +9.3% (Ford L50) to +23.6% Level XP, Wickstead L15
   24,670 -> 28,955; a four +3.7 to +6.0%. The rest: 1153-sickness-alone-gate.sql. */
const SICKNESS_WHEN = Object.freeze([{ metric: 'ally_hp_pct', op: 'gte', value: 70, subject: 'lowest' }, { metric: 'self_mana_pct', op: 'gte', value: 40 }]);
/* OFF THE DEFAULT BARS, measured with their store runes on: Sword Flame Strike (playtest 2026-10-29 #9, CONFLICTS.md: net -20%, XP
   +15%) and the hammer's Quarry Blow (its twin, lane/c-spell-rule), and no tank or sword-alone way gets a rune spell to speed it up
   (Tyler 2026-11-19: the sword and shield levels slow alone on purpose). REND WAS OFF (weapon-rungs: about +1% XP at the Thicket for
   23 casts an hour, behind Power Strike and Cleave) until the axes lost both (the spell rule, below): it is now their only strike.
   FLAME VOLLEY IS ON THE BOW'S (the balance audit's fix 7, lane/d-audit-fixes-sim 2026-11-19; every recorded Ranger casts it): it was
   off for a fifth of net gold (ranger-floor 10-29: a crossbow buying every shot +3.3% over its bill at the Sewer floor against +30.1%
   without it). Re-measured on set v0.2.141 with a plain bow and crossbow buying every rune, arrow, meal and drink at the store (2 seeds
   x 1 h, every open ground's floor and middle, last on the set): alone at Level 1-31 Level XP +11.6% (median of 20 cells, 4.4 to 15.9%)
   for 148 Volleys and 366 g an hour, the runes 3.9% of income, and net gold UP 5.3% (the kills pay the runes back); alone from 32 XP
   +6.9%, net +15.7%; in a four the bow's own net falls 10.2% (the runes are its own, the coin is shared) for +2.6% XP. Last on the set
   (the area moves' place, below), its rune the family's Plain one at 1 g. */
/* THE MAGE'S TWO GATES ARE OUT (the decision audit, 2026-12-22): Frost Lance and Hoarfrost waited for 70% mana, which a four's Mage rarely had,
   so it stood on basics. A four, Steady, 4 paired seeds x 2 h: Level XP +12.9% (Thicket L12), +17.0% (Glade L22), +15.2% (Warrens L41), +13.9%
   (Muster L60), net gold up as much, no death. With the styles in ROLE_DEFAULTS +30% to +34% on all four. */
/* THE AREA MOVES (playtest v0.2.127, P1: a Level 14 sword, a Level 24 mage and a Level 36 party never saw one): each style's
   area move stands LAST on its default set, so a bar the player never edited holds it. Each waits for its skill level
   (abilities.js `unlock`: the engine skips it and the bar strikes it until then) and fires on its own trigger; the server keeps
   only the slots of the hero's discipline. */
/* Raking Shot spends two shots, so a default bar looses it only at 3+ in its line (designer 2026-11-13, measured: at 2+ the
   crossbow + shield Ranger at the Sewer floor read +18.2% over its bill, under drop-tables' +25%, and a Thicket full mix
   32% over alone against the Party window's 45%; at 3+ +27.5% and both green). */
/* SPIRIT BLADES' OWN (Tyler, 2026-12-27: "make blade management a combat rule"): the Counter first, so blades are kept for it; every blade home once two are out or
   Health is under 45%; the wide sweep at four enemies; and one blade is sent out only while another stays home to guard. */
const BLADE_BAR = Object.freeze(SPIRIT_BLADES.live ? [slot('crossed_blades'),
  slot('called_home', [{ metric: 'blades_away', op: 'gte', value: 2 }, { metric: 'self_hp_pct', op: 'lt', value: 45 }], 'or'),
  slot('wide_orbit', [{ metric: 'enemies_in_aoe', op: 'gte', value: 4 }]), slot('burning_blades'), slot('there_and_back', [{ metric: 'blades_home', op: 'gte', value: 2 }])] : []);
/* A SWORD WITH NO SHIELD: its own three, or while they are archived Sword and Shield's, less the Challenge that makes a tank */
const ALONE = Object.freeze(SWORD_ALONE.archived ? [slot('power_strike'), slot('shield_throw'), slot('stand_fast')] : [slot('lunge'), slot('cross_cut'), slot('parry')]);
const RAKING_WHEN = Object.freeze([{ metric: 'enemies_in_aoe', op: 'gte', value: 3 }]);
export const ROLE_RULES = Object.freeze({
  /* EVERY DEFAULT BAR HOLDS ITS WEAPON'S COUNTER (abilities.js `counter`, owner 2026-12-23), last, so a boss's one answer is on a bar nobody edited:
     Stand Fast, Parry and Purifying Spring joined the five that stood here. A four on default bars, Steady, 5 grounds from Level 12 to 80, with a
     Mage and with a Bow, 2 seeds x 2 h: the three together +2.8% XP and more gold on 9 of 10, no one of them a cost. */
  /* (SHIELD THROW right under Challenge, 2026-12-25: above it, it delays the Challenge that holds the pack. From Level 30, its unlock.) */
  tank: Object.freeze([slot('challenge'), slot('shield_throw'), slot('power_strike'), slot('stand_fast')]),
  /* One Melee damage set for every key that plays it (hunt-spawn heroSetup keeps the slots its discipline holds). Each weapon type casts
     its own moves (owner 2026-12-23, "No weapons should share skills"): a strike at one target and one at the whole fight, so a sword alone
     holds Lunge and Cross Cut, a club or hammer Sunder Armor and Sweeping Blow, two axes Harrow and Rend (its one strike at one target, on its
     Plain Rupture Rune, own runes first). The rest are the player's picks (Kindled Edge, Reprisal, Endure, Red Harvest, Stagger), each
     starting on its own condition (abilities.js `trigger`, or the area rule).
     Gash is on the axes' since 2026-12-25 (weapon-seats.mjs). */
  melee_dps: Object.freeze([...ALONE.slice(0, 1), slot('crack_plate'), ...ALONE.slice(1, 2), slot('turning_cut'), slot('harrow'), slot('rend'), slot('gash'), ...ALONE.slice(2),
    slot('long_cut'), slot('full_circle'), slot('shackle'), slot('gather_in'), slot('reap'),   // the chain scythe's own five
    ...(SPIRIT_BLADES.live ? BLADE_BAR : [])]),
  /* (the bow's four, then the crossbow's three: its own list since 2026-12-23) */
  ranger: Object.freeze([slot('hunters_mark'), slot('precision_shot'), slot('raking_shot', RAKING_WHEN), slot('flame_volley'),
    slot('siege_bolt'), slot('skewer'), slot('firepot')]),
  skirmisher: Object.freeze([slot('pinning_throw'), slot('impale'), slot('spear_volley'), slot('hunters_resolve'), slot('shield_brace'), slot('finishing_throw')]),
  mage: Object.freeze([slot('fireball'), slot('frost_lance'), slot('arcane_barrier'), slot('hoarfrost'),
    slot('ink_lash'), slot('slow_rot'), slot('turn_the_page'), slot('last_page'), slot('blood_ledger'), slot('unwrite')]),   // the grimoire's own six
  /* (Undertow, the strike it cast only alone, is CUT: Pestilence carries the alone rule, abilities.js aloneHitPm, 23-spell-audit.md section 4) */
  healer: Object.freeze([slot('greater_mend'), slot('circle_of_renewal'), slot('green_sickness', SICKNESS_WHEN), slot('spring_tide'), slot('clear_spring')]),
});

/* An action set: up to `presets` per character, each a bar of up to `slots`
   ability ids (Huntera's two rows of ten) plus its options. */
export const ACTION_SET_LIMITS = Object.freeze({ presets: 5, slots: 20 });
