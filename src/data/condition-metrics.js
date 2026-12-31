// ════════════════════════════════════════════════════════════════════════
// src/data/condition-metrics.js — WHAT A BAR SLOT OR A STOP RULE CAN TEST.
//
// THE REGISTRY of the conditional action engine (Tyler 2026-10-18; lane
// action-engine). The server validates every stored slot and stop rule against
// these rows (supabase/migrations/2026-10-25-action-conditions.sql
// hr_hunt_condition_metrics, pinned equal by tests/hunt-core/conditions.mjs);
// the engine evaluates them in src/core/hunt/conditions.js (one evaluator per
// row, pinned the same way); the bar editor renders its pickers from METRICS
// and OPERATORS only. A new test is a ROW here plus its evaluator, never a
// body edit on the server.
//
// A SLOT (hunt_settings.slots[i], player_action_sets.slots):
//   { action: { type: 'ability'|'consume'|'attack_with_item', id },
//     conditions: [ { metric, op, value, subject? } ]   (at most MAX_CONDITIONS)
//     join: 'and',   (all must match; only a stop rule may join 'or')
//     enabled?: false,   (switched Off: it never fires; absent = On)
//     ignore?: [monster ids] }   (at most MAX_IGNORED: it never fires at one of them)
// Slot order IS priority: the first slot whose conditions pass AND whose action
// can happen fires; the next one is the fallback. A slot with no conditions
// fires whenever it is ready: nothing hidden stands behind it (Tyler 2026-10-23;
// a NEW slot starts with its action's suggested conditions, written on it:
// src/core/hunt/conditions.js suggestedConditions).
//
// A STOP RULE (player_action_sets.options.stop_rules[i]):
//   { conditions: [ … ], join, forMs }
// The hunt ends `rule` (src/data/hunt-sessions.js END_ORDER) once the
// conditions have held for forMs without a break.
//
// A METRIC ROW:
//   id       the wire name
//   label    the test as a yes/no statement (a bool reads it: "Your target is a boss")
//   say      how the test's sentence starts, in the picker and in the slot's summary,
//            which repeat each other word for word ("when your HP is at most 45%",
//            "when it would hit at least 2 monsters": Configure action, Tyler 2026-11-08
//            "at or above 2 what?")
//   unit     a number test's unit, read after the number: '%' for a percent, a count's
//            noun as [one, other] ("monster", "monsters")
//   subjectAfter  true = the subject reads after the number, as part of its unit
//            ("the party has at least 2 heroes under half health")
//   value    'pct' | 'count' | 'bool' | 'effect' | 'move' — which value picker ('move': an ability id, MOVE_IDS)
//   tip      optional: the test's short label in tooltip form, read before the comparison ("Target health below 30%",
//            "Target is Marked", "Target Bleed stacks 3+", "Last move: Rend"); {who} is the subject's label. The
//            slot's title reads it (bar-draft.js conditionTip); a row without one reads its sentence
//   ops      the operators it takes (keys of OPERATORS)
//   range    [min, max] for a number value (inclusive, whole)
//   subject  optional: the subject choices and their labels; the first is the default
//   slotOnly true = reads the slot's own action (its footprint or its item), so a
//            stop rule may not use it
//
// Every number here is a bound, not a balance value.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { HUNT_ROLES } from './hunt-roles.js';
import { STATUSES } from './statuses.js';
import { ABILITIES } from './abilities.js';
import { SPIRIT_BLADES } from './spirit-blades.js';
import { loc } from './lang.js';
import { ATTACK_SWITCH, attacksOn } from './foe-attacks.js';

/* Three, all of which must match (Tyler's ruling, 2026-10-19 audit C2; a stop rule may still join
   "any"). The `pass` bitmask is one bit a condition. Server: 2026-10-26-bar-three-conditions.sql. */
export const MAX_CONDITIONS = 3;
export const MAX_STOP_RULES = 3;
/* A slot's IGNORED MONSTERS (Tyler 2026-10-19 Configure action: "Ignored monsters"; lane b-spell-core): the
   monster ids it never fires at, at most this many. A bound, not a balance value. Server: hr_hunt_condition_limits. */
export const MAX_IGNORED = 8;
/* A stop rule's hold, in ms: whole sub-steps, at most ten minutes. */
export const STOP_HOLD_MS = Object.freeze({ min: 0, max: 600000, step: 100 });

/* The comparison in plain words, by what it compares (Tyler 2026-11-08): a percent after "is" ("your HP is at most 45%"), a
   count before its noun ("it would hit at least 2 monsters"), a yes/no or an effect by `say`. */
/** @type {Readonly<Record<string, Readonly<{ say?: string, pct?: string, count?: string }>>>} */
export const OPERATORS = loc(Object.freeze({
  eq: Object.freeze({ say: 'is', pct: 'is exactly', count: 'exactly' }),
  ne: Object.freeze({ say: 'is not', pct: 'is not', count: 'any number but' }),
  gt: Object.freeze({ pct: 'is above', count: 'more than' }),
  gte: Object.freeze({ pct: 'is at least', count: 'at least' }),
  lt: Object.freeze({ pct: 'is below', count: 'fewer than' }),
  lte: Object.freeze({ pct: 'is at most', count: 'at most' }),
  has_effect: Object.freeze({ say: 'has' }),
  lacks_effect: Object.freeze({ say: 'lacks' }),
}));

const NUM = Object.freeze(['lt', 'lte', 'gt', 'gte', 'eq', 'ne']);
/* "Whose": the lowest ally, YOURSELF (roadmap p23: a heal aimed at its own caster, ruling 10-18), or the first hero
   of a role (by unit id). */
const ALLY = loc(Object.freeze(Object.assign({ lowest: 'the lowest ally', self: 'this hero' },
  Object.fromEntries(Object.entries(HUNT_ROLES).map(([id, r]) => [id, 'the ' + r.label])))));

/* Whom an enemy may be after: anyone who fights from range, the hero of the bar, or a role that is there to be kept safe. */
const ATTACKED = loc(Object.freeze(Object.assign({ ranged: 'any ranged hero', self: 'this hero' },
  Object.fromEntries(Object.entries(HUNT_ROLES).filter(([, r]) => !('leads' in r) && !r.tank).map(([id, r]) => [id, 'the ' + r.label])))));

export const PCT = '%';
const noun = (one, other) => loc(Object.freeze([one, other]));
/* THE STATUSES THAT STACK (statuses.js maxStacks over 1: Bleed today): the subjects of "your target has at least 3 Bleed stacks", and the
   most any of them carries, its range's top. A new stacking status is a row there and is a subject here by itself. */
const STACKING = Object.freeze(Object.values(/** @type {Record<string, any>} */ (STATUSES)).filter((s) => s.maxStacks > 1 && !s.hidden && !s.ground));
const STACKS = Object.freeze(Object.fromEntries(STACKING.map((s) => [s.id, s.name + ' stacks'])));
const STACK_MAX = STACKING.reduce((n, s) => Math.max(n, s.maxStacks), 1);
/** @typedef {{ id: string, say: string, tip?: string, unit?: string | readonly string[], subjectAfter?: boolean, value: string, ops: readonly string[],
    range?: readonly number[], subject?: Readonly<Record<string, string>>, slotOnly?: boolean, aims?: boolean, attack?: boolean | readonly string[] }} Metric */
/** @type {readonly Metric[]} */
export const METRICS = Object.freeze([
  Object.freeze({ id: 'self_hp_pct', say: 'your HP', unit: PCT, value: 'pct', ops: NUM, range: Object.freeze([0, 100]) }),
  Object.freeze({ id: 'self_mana_pct', say: 'your mana', unit: PCT, value: 'pct', ops: NUM, range: Object.freeze([0, 100]) }),
  Object.freeze({ id: 'ally_hp_pct', say: 'the HP of', unit: PCT, value: 'pct', ops: NUM, range: Object.freeze([0, 100]), subject: ALLY }),
  Object.freeze({ id: 'ally_mana_pct', say: 'the mana of', unit: PCT, value: 'pct', ops: NUM, range: Object.freeze([0, 100]), subject: ALLY }),
  Object.freeze({ id: 'allies_below', say: 'the party has', unit: noun('hero under', 'heroes under'), subjectAfter: true, value: 'count', ops: NUM, range: Object.freeze([0, 5]),
    subject: Object.freeze({ under_50: 'half health', under_60: '60% health', under_70: '70% health', under_80: '80% health', under_90: '90% health' }) }),
  /* HOW MANY: `enemies_in_aoe` ("Targets Hit") is what one cast would hit, offered only where that can be more than one; `enemies_in_range`
     ("Targets in Range") the enemies the hero could aim this slot at, whatever it hits (owner 2026-12-25: "it's just saying in range") */
  Object.freeze({ id: 'enemies_in_range', say: 'the pack has', unit: noun('monster in range', 'monsters in range'), value: 'count', ops: NUM, range: Object.freeze([0, 25]), slotOnly: true }),
  Object.freeze({ id: 'enemies_in_aoe', say: 'it would hit', unit: noun('monster', 'monsters'), value: 'count', ops: NUM, range: Object.freeze([0, 25]), slotOnly: true }),
  /* THE AREA SPELLS' CONDITIONS (Tyler 2026-11-08: "make sure the conditions are available that make sense"; the board's
     "2026-11-08 Area spells" §2b). Every true/false `say` holds " is ": the slot's words deny it by " is not " (bar-draft.js conditionWords). */
  Object.freeze({ id: 'party_hp_pct', say: 'the party’s HP', unit: PCT, value: 'pct', ops: NUM, range: Object.freeze([0, 100]) }),
  /* the monsters winding up a spell whose mark covers the hero, or anyone in the party (a group strike covers everyone):
     "the pack has at least 1 monster casting at you" */
  Object.freeze({ id: 'enemy_casting', say: 'the pack has', unit: noun('monster casting at', 'monsters casting at'), subjectAfter: true, value: 'count', ops: NUM, range: Object.freeze([0, 8]),
    subject: loc(Object.freeze({ self: 'you', any: 'anyone' })) }),
  /* WHOM AN ENEMY IS AFTER (Tyler, 2026-12-25: "if enemy is attacking x character, use hammer leap"): one that a tank or an off-tank holds is not after them. Whoever
     the rule names, an attack goes to that enemy (conditions.js foeWhere). A role, never a name: a hero who leaves or dies takes no rule along. No tank and no
     off-tank among them, since theirs is held. */
  Object.freeze({ id: 'enemy_attacking', say: 'an enemy is attacking', tip: 'An enemy is attacking', value: 'bool', ops: Object.freeze(['eq']), slotOnly: true, subject: ATTACKED }),
  /* THE MOMENTS THE ULTIMATE ABILITIES WAIT FOR (Tyler, 2026-12-28): a Brute, a Warder or a boss in reach, which an attack goes to (conditions.js foeWhere); a curse
     or an Affliction of the party's on the target; one of the stronger roles has fallen in this fight; how many are attacking from more than a tile away */
  Object.freeze({ id: 'enemy_strong', say: 'a Brute, a Warder or a boss is in range', tip: 'A Brute, a Warder or a boss is in range', value: 'bool', ops: Object.freeze(['eq']), slotOnly: true }),
  Object.freeze({ id: 'target_cursed', say: 'your target is cursed by the party', tip: 'Target is cursed by the party', value: 'bool', ops: Object.freeze(['eq']) }),
  Object.freeze({ id: 'strong_fallen', say: 'a strong enemy is dead', tip: 'A strong enemy is dead', value: 'bool', ops: Object.freeze(['eq']) }),
  Object.freeze({ id: 'enemies_shooting', say: 'the pack has', unit: noun('monster attacking from range', 'monsters attacking from range'), value: 'count', ops: NUM, range: Object.freeze([0, 25]) }),
  Object.freeze({ id: 'in_fight', say: 'the fight is on', value: 'bool', ops: Object.freeze(['eq']) }),
  /* the slot's own attack, its element and its weapon type, against its aim (else my target): it takes more from it, or less */
  Object.freeze({ id: 'target_weak', say: 'your target is weak to it', value: 'bool', ops: Object.freeze(['eq']), slotOnly: true }),
  Object.freeze({ id: 'target_resists', say: 'your target is resistant to it', value: 'bool', ops: Object.freeze(['eq']), slotOnly: true }),
  /* the same of any living hero's attacks, for what takes a target's resistances away (Unwrite) */
  Object.freeze({ id: 'target_resists_party', say: 'your target is resistant to your party’s attacks', value: 'bool', ops: Object.freeze(['eq']), slotOnly: true }),
  Object.freeze({ id: 'target_is_boss', say: 'your target is a boss', value: 'bool', ops: Object.freeze(['eq']) }),
  /* (its subject is its unit: "you have at most 5 of your food left") */
  Object.freeze({ id: 'item_qty', say: 'you have', subjectAfter: true, value: 'count', ops: NUM, range: Object.freeze([0, 100000]),
    subject: Object.freeze({ item: 'of this item left', food: 'of your food left', drink: 'of your drinks left', ammo: 'of the loaded ammo left' }) }),
  Object.freeze({ id: 'effect_missing', say: 'an effect', value: 'effect', ops: Object.freeze(['has_effect', 'lacks_effect']),
    /* Whose effect: my target, me, or the ally this slot's conditions picked (its heal target; else the lowest ally).
       The effect ids are the status registry's (statuses.js), never invented here. */
    subject: Object.freeze({ target: 'on your target', self: 'on you', ally: 'on the ally you would heal' }) }),
  /* THE ROADS' FOUR (18-roads-review §3 item 4, §9 step 1; lane/bar-metrics, Systems 2026-11-22): the tests a finishing strike, a strike
     on a Marked target, a Bleed builder and a rotation need. Each reads the world the one engine settles, viewed or closed alike. */
  /* the hero's own target's HP, a share of its max (no target: nobody, the test fails) */
  Object.freeze({ id: 'target_hp_pct', say: 'your target’s HP', tip: 'Target health', unit: PCT, value: 'pct', ops: NUM, range: Object.freeze([0, 100]) }),
  /* the hero's own target carries a Hunter's Mark still running (abilities.js `mark`: markUntil, read at the sub-step's instant) */
  Object.freeze({ id: 'target_marked', say: 'your target is Marked', tip: 'Target is Marked', value: 'bool', ops: Object.freeze(['eq']) }),
  /* THE WIND-UP ANSWERS' TEST (docs/design/redesign/23-spell-audit.md section 7, wave 3: Stagger and Parry start on it): the hero's own
     target is winding up a spell or a heavy blow now (monster-spells.js `cast`, persisted with the world), the moment either answers */
  Object.freeze({ id: 'target_winding_up', say: 'your target is winding up', tip: 'Target is winding up', value: 'bool', ops: Object.freeze(['eq']) }),
  /* THE ATTACKS WITH A COUNTER (src/data/foe-attacks.js, owner 2026-12-23): what an attack looks like while its Counter still works. The
     three about an enemy AIM (`aims`): the slot goes to that enemy first, whoever the hero is fighting (conditions.js foeWhere), and is
     never held back while there is none. MEASURED (Sewer, Level 8): held back, a saved Rend or Crack Plate cost its own damage, 8 to 13%
     less XP than never answering, so working the attack out was punished; aimed, 5% more. A stop rule has nothing to aim */
  Object.freeze({ id: 'enemy_hiding', say: 'it is ready, first on a hiding enemy', tip: 'Ready, first on an enemy that is hiding', value: 'bool', ops: Object.freeze(['eq']), slotOnly: true, aims: true, attack: true }),
  Object.freeze({ id: 'enemy_in_shell', say: 'it is ready, first on an enemy with a hardened shell', tip: 'Ready, first on an enemy whose shell is hardened', value: 'bool', ops: Object.freeze(['eq']), slotOnly: true, aims: true, attack: true }),
  Object.freeze({ id: 'enemy_healing', say: 'it is ready, first on an enemy healing itself', tip: 'Ready, first on an enemy that is healing itself', value: 'bool', ops: Object.freeze(['eq']), slotOnly: true, aims: true, attack: true }),
  /* (the later bosses': `attack` names whose, so each is offered once one of them uses its attacks) */
  Object.freeze({ id: 'enemy_charging', say: 'it is ready, first on an enemy winding up a long attack', tip: 'Ready, first on an enemy that is winding up a long attack', value: 'bool', ops: Object.freeze(['eq']), slotOnly: true, aims: true, attack: ['chief_coppercap', 'smolder', 'lord_krell'] }),
  Object.freeze({ id: 'enemy_aiming', say: 'it is ready, first on an enemy aiming at the most wounded hero', tip: 'Ready, first on an enemy that is aiming at the most wounded hero', value: 'bool', ops: Object.freeze(['eq']), slotOnly: true, aims: true, attack: ['captain_hask'] }),
  Object.freeze({ id: 'enemy_calling', say: 'it is ready, first on an enemy calling for help', tip: 'Ready, first on an enemy that is calling for help', value: 'bool', ops: Object.freeze(['eq']), slotOnly: true, aims: true, attack: ['rook_poacher', 'lord_krell'] }),
  Object.freeze({ id: 'enemy_mirror', say: 'it is ready, first on an enemy reflecting spells', tip: 'Ready, first on an enemy that is reflecting spells', value: 'bool', ops: Object.freeze(['eq']), slotOnly: true, aims: true, attack: ['chief_coppercap', 'smolder'] }),
  Object.freeze({ id: 'enemy_raised', say: 'it is ready, first on an enemy with increased damage', tip: 'Ready, first on an enemy whose damage is increased', value: 'bool', ops: Object.freeze(['eq']), slotOnly: true, aims: true, attack: ['lord_krell'] }),
  Object.freeze({ id: 'party_cursed', say: 'the party is cursed', tip: 'Party is cursed', value: 'bool', ops: Object.freeze(['eq']), attack: ['captain_hask'] }),
  Object.freeze({ id: 'party_poisoned', say: 'the party is poisoned', tip: 'Party is poisoned', value: 'bool', ops: Object.freeze(['eq']), attack: true }),
  /* the stacks of one stacking status on the hero's own target: "your target has at least 3 Bleed stacks" */
  Object.freeze({ id: 'target_stacks', say: 'your target has', tip: 'Target {who}', subjectAfter: true, value: 'count', ops: NUM,
    range: Object.freeze([0, STACK_MAX]), subject: STACKS }),
  /* SPIRIT BLADES (Tyler 2026-12-27: "make blade management a combat rule"): how many circle the hero now, and how many are out. A hero that holds
     none fails both. Only while the weapon is live */
  ...(SPIRIT_BLADES.live ? [
    Object.freeze({ id: 'blades_home', say: 'you have', tip: 'Blades home', unit: noun('blade home', 'blades home'), value: 'count', ops: NUM, range: Object.freeze([0, SPIRIT_BLADES.count]) }),
    Object.freeze({ id: 'blades_away', say: 'you have', tip: 'Blades away', unit: noun('blade away', 'blades away'), value: 'count', ops: NUM, range: Object.freeze([0, SPIRIT_BLADES.count]) }),
  ] : []),
  /* the last ability this hero cast in this hunt ON THE SLOT'S OWN LANE (a supply slot or a stop rule: on any lane), so a Mark between two
     strikes never breaks a rotation (abilities.js fire writes it; persisted with the world): "your last move is Rend" */
  Object.freeze({ id: 'last_move', say: 'your last move', tip: 'Last move', value: 'move', ops: Object.freeze(['eq', 'ne']) }),
]);

/* What a slot can do: the action types and where each type's ids come from. */
export const ACTION_TYPES = Object.freeze({
  ability: Object.freeze({ label: 'Use an ability', from: 'abilities' }),
  consume: Object.freeze({ label: 'Eat or drink', from: 'supplies' }),
  attack_with_item: Object.freeze({ label: 'Attack with an item', from: 'ammo' }),
});

/* An attack slot may name the hero's LOADED ammo (its equipped ammo slot) instead of
   one item: the attack lane's default (the plain basic attack). */
export const ATTACK_KINDS = Object.freeze({ loaded: 'the loaded ammo' });

/* The effect ids an `effect` value may name: every status a player meets (a HIDDEN row, statuses.js, waits for its move: the engine reads it
   already, conditions.js effect_missing, and it joins this list, and the server's catalogue with it, when its move ships). A ground patch is
   on no unit's list. */
export const EFFECT_IDS = Object.freeze(Object.values(/** @type {Record<string, any>} */ (STATUSES)).filter((s) => !s.hidden && !s.ground).map((s) => s.id));
/* The ability ids a `move` value may name (last_move): every ability row, whoever's it is (a move a hero cannot cast is a test that
   never holds, never a refusal), and every move a weapon's own row took over from (abilities.js `takes`: a condition saved on it reads the
   row that did, conditions.js holdsNamed). */
export const MOVE_IDS = Object.freeze([...new Set(Object.values(ABILITIES).flatMap((a) => (a.takes ? [a.id, a.takes] : [a.id])))]);
/* The named values a value kind takes, by kind: what the server's `vals` column holds for a row of that kind (hr_hunt_cond_check). */
/** The tests whose value names a move (the last ability cast, today). */
export const NAMES_MOVE = new Set(METRICS.filter((m) => m.value === 'move').map((m) => m.id));
export const VALUE_IDS = Object.freeze({ effect: EFFECT_IDS, move: MOVE_IDS });

/** The tests a player may pick: `attack` rows wait for the attacks they read (foe-attacks.js ATTACK_SWITCH), and for the bosses they name. */
export const offeredMetrics = () => METRICS.filter((m) => !m.attack || (ATTACK_SWITCH.live === true && (m.attack === true || m.attack.some(attacksOn))));
