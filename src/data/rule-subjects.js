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
import { BASIC_SUPPLIES } from './supply-basics.js';

/* WHICH FOE A HERO TAKES FIRST (spec §3.2 #11; src/core/hunt/targeting.js
   ORDER implements each). `follow` takes the leader's target; in a party of
   one there is no leader to follow and it reads as the hero's own nearest. */
export const TARGET_MODES = Object.freeze({
  nearest: Object.freeze({ label: 'Nearest' }),
  weakest: Object.freeze({ label: 'Lowest HP' }),
  highest_pct: Object.freeze({ label: 'Highest HP %' }),
  strongest: Object.freeze({ label: 'Strongest' }),
  follow: Object.freeze({ label: 'Follow the leader' }),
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
   chase off (RO-14, src/core/hunt/roles.js defaultSettings). */
export const ROLE_DEFAULTS = Object.freeze({
  tank: Object.freeze({ dist: 1, tmode: 'nearest', stance: 'balanced', chase: true }),
  melee_dps: Object.freeze({ dist: 1, tmode: 'follow', stance: 'offensive', chase: true }),
  ranger: Object.freeze({ dist: 3, tmode: 'follow', stance: 'balanced', chase: true }),
  healer: Object.freeze({ dist: 5, tmode: 'follow', stance: 'balanced', chase: true }),
  mage: Object.freeze({ dist: 6, tmode: 'follow', stance: 'balanced', chase: true }),
});

/* THE ROLE DEFAULT RULE SETS (the action engine, Tyler 2026-10-18): the ability
   slots a hero fights with while its bar holds none of its own, in priority
   order, in the slot wire shape (src/data/condition-metrics.js). Each slot's
   trigger is WRITTEN ON IT as real conditions (Tyler 2026-10-23, c21: the screen
   shows what the engine does): its ability's suggested trigger (abilities.js
   suggestedTrigger: a self-shield under its whenBelowPct, an ally heal under it for
   the lowest ally, an area at areaMin monsters, a party heal at minHurt allies),
   unless the row names its own. The HEALER attacks only when nobody needs healing
   (Tyler P1, the solo healer): Green Sickness waits while any ally in reach is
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
   Frost Lance 70: at 50% it took Fireball's mana (Cellar net -24%, Fireball casts 163 -> 103 an hour); at 70% net -7%.
   Green Sickness 40 (THE ALONE RULE FIRES, lane/talents-ux 2026-12-05, QA pass 18 P2-8): it carries the lone Healer's damage (abilities.js
   aloneHitPm, Undertow cut), and at the old 78 a hero who heals itself never got there: Greater Mend keeps its mana between the drink's 30% and
   about 60%, so a lone Healer cast it 0.5 to 6 times an hour (Wickstead L15 1.5) and a four's Healer 0.5 to 2.3. A 40% reserve still keeps
   four Greater Mends in the pool before the drink. Measured on the real settle, default bar, Steady from the floor step, 6 paired seeds x 2 h
   (gate 78 -> 40): ALONE Cellar L3 +15.4% Level XP (casts 6 -> 317 an hour), Sewer L10 +12.7%, Wickstead L15 +17.4% (24,670 -> 28,955),
   Glade L24 +23.3%, Warrens L40 +23.6%, Ford L50 +9.3%, net gold -31 to +885 a head an hour, no death, Greater Mend's casts held; a FOUR
   (tank, bow, mage, healer) +3.7 to +6.0% Level XP, net +146 to +353. 50 was too high (Warrens and Ford +2%, under 53 casts an hour).
   (Was 78: the 2026-11-05 Sewer economy window, CONFLICTS.md, measured before the redesign's grounds.) */
const SPARE_MANA = Object.freeze([{ metric: 'self_mana_pct', op: 'gte', value: 70 }]);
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
/* THE AREA MOVES (playtest v0.2.127, P1: a Level 14 sword, a Level 24 mage and a Level 36 party never saw one): each style's
   area move stands LAST on its default set, so a bar the player never edited holds it. Each waits for its skill level
   (abilities.js `unlock`: the engine skips it and the bar strikes it until then) and fires on its own trigger; the server keeps
   only the slots of the hero's discipline (Turning Cut is every melee weapon's but the tank's). Hoarfrost waits on Fireball's mana like Frost Lance. */
/* Raking Shot spends two shots, so a default bar looses it only at 3+ in its line (designer 2026-11-13, measured: at 2+ the
   crossbow + shield Ranger at the Sewer floor read +18.2% over its bill, under drop-tables' +25%, and a Thicket full mix
   32% over alone against the Party window's 45%; at 3+ +27.5% and both green). */
const RAKING_WHEN =Object.freeze([{ metric: 'enemies_in_aoe', op: 'gte', value: 3 }]);
const HOARFROST_WHEN = Object.freeze([{ metric: 'enemies_in_aoe', op: 'gte', value: 2 }, { metric: 'self_mana_pct', op: 'gte', value: 70 }]);
export const ROLE_RULES = Object.freeze({
  tank: Object.freeze([slot('challenge'), slot('power_strike')]),
  /* One Melee damage set for every key that plays it (hunt-spawn heroSetup keeps the slots its discipline holds): a sword alone
     and a club or hammer cast Power Strike and Turning Cut (roadmap p15; Turning Cut on every melee weapon without a shield, Tyler
     2026-11-16), two axes Turning Cut and REND (THE SPELL RULE, lane/c-spell-rule: Tyler 2026-11-21, call 32-3, the axes lose Power
     Strike and Cleave merges into Turning Cut, call 32-2, so Rend is the axes' one strike at one target and an unedited axes bar holds
     it, on its Plain Rupture Rune, own runes first; the hammer's Quarry Blow stays the player's pick, as the sword's Flame Strike).
     WAVE 3'S ANSWERS (23-spell-audit.md section 4: Stagger, Quarry Blow reworked; the sword's Parry; the axes' Gash) are the player's picks
     too, each starting on its own condition (abilities.js `trigger`, or the area rule): no default bar moves, so no bar a player never
     edited changes under them. */
  melee_dps: Object.freeze([slot('power_strike'), slot('turning_cut'), slot('rend')]),
  ranger: Object.freeze([slot('hunters_mark'), slot('precision_shot'), slot('raking_shot', RAKING_WHEN), slot('flame_volley')]),
  mage: Object.freeze([slot('fireball'), slot('frost_lance', SPARE_MANA), slot('arcane_barrier'), slot('hoarfrost', HOARFROST_WHEN)]),
  /* (Undertow, the strike it cast only alone, is CUT: Green Sickness carries the alone rule, abilities.js aloneHitPm, 23-spell-audit.md section 4) */
  healer: Object.freeze([slot('greater_mend'), slot('circle_of_renewal'), slot('green_sickness', SICKNESS_WHEN), slot('spring_tide')]),
});

/* An action set: up to `presets` per character, each a bar of up to `slots`
   ability ids (Huntera's two rows of ten) plus its options. */
export const ACTION_SET_LIMITS = Object.freeze({ presets: 5, slots: 20 });
