// ════════════════════════════════════════════════════════════════════════
// src/data/text/ability.js — WHAT EACH ABILITY DOES, IN ONE OR TWO SENTENCES (Tyler 2026-12-24: "there's nothing explaining what spells do").
//
// One row per ability, its key does_ and the ability's id (src/data/abilities.js), read by t('ability.does_<id>') and carried by ./late/ability.js. The ONE set: Configure
// Action, the ability's tooltip on the Action Bar and in Loadouts, and hero creation all read it.
// The first sentence says what a cast does, as the engine lands it; the second, where one helps, what the effect means or when it is worth casting.
// Numbers stay out: they stand in the rows under the line, read off the ability's own row, so a retune never makes a line wrong. On the Danger scale a
// Chill takes damage off the enemy's attacks and slows nothing (src/core/hunt/damage.js slowed).
// tests/ability-says.mjs: every live ability has its line, and what the line claims is on its row.
// ════════════════════════════════════════════════════════════════════════

export const ABILITY_TEXT = Object.freeze({
  /* SWORD AND SHIELD */
  does_challenge: 'Forces nearby enemies to attack this hero instead of the rest of the party.',
  does_frost_slam: 'Deals frost damage to every adjacent enemy and Chills them. Chilled enemies deal less damage.',
  does_shelter: 'Gives every nearby hero a shield that absorbs damage. Best when several heroes are hurt.',
  does_flame_strike: 'Deals heavy fire damage to one enemy. Best against enemies weak to fire.',
  does_power_strike: 'Deals more damage than a basic attack to one enemy. Costs little mana and no rune.',
  does_stand_fast: 'Restores some of this hero\'s health and reduces the damage this hero takes for a few seconds. Best before a heavy attack.',
  /* SWORD */
  does_lunge: 'Hits enemies in a short line. The target then takes more damage from this hero until Lunge hits another target.',
  does_kindled_edge: 'Deals fire damage to one enemy and sets it on fire, which keeps dealing damage for a few seconds.',
  does_cross_cut: 'Hits a few adjacent enemies at once. Deals much more damage when there are only a few enemies in the fight.',
  does_reprisal: 'Hits one enemy and heals this hero for part of the damage dealt.',
  does_parry: 'Blocks all damage from the target\'s next attack if it lands soon after. Best against a heavy attack.',
  /* CLUB AND HAMMER */
  does_turning_cut: 'Hits every adjacent enemy. Best when surrounded.',
  does_crack_plate: 'Hits one enemy and lowers its armor for a few seconds, so the whole party deals more damage to it.',
  does_dig_in: 'Restores a large amount of this hero\'s health over several seconds. Best used early, since it does not heal at once.',
  does_stagger: 'Hits one enemy, interrupts the attack or spell it is preparing and delays its next attack.',
  /* TWO AXES */
  does_harrow: 'Hits every adjacent enemy. Deals more damage to bleeding enemies, so it works well after Rend or Gash.',
  does_red_harvest: 'Hits every adjacent enemy and heals this hero for part of the damage dealt. Best when surrounded.',
  does_rend: 'Hits one enemy twice and makes it bleed. Bleeding deals damage over time and builds up with each hit.',
  does_gash: 'Hits every adjacent enemy and makes them bleed, which deals damage over time. Best when surrounded.',
  /* BOW */
  does_hunters_mark: 'Marks one enemy. The whole party deals more damage to it until the mark ends.',
  does_flame_volley: 'Deals fire damage to the target and enemies around it. Best against groups.',
  does_precision_shot: 'Deals more damage than a basic attack to one enemy. Targets Shooters, Casters and Stalkers first.',
  does_raking_shot: 'Fires through a line of enemies and hits each one. Best when several stand in a row.',
  does_bind_wounds: 'Restores part of this hero\'s health at once. Best saved for low health.',
  /* CROSSBOW */
  does_siege_bolt: 'Deals very heavy damage to one enemy and interrupts the attack or spell it is preparing. Targets Brutes and Warders first.',
  does_skewer: 'Fires a bolt through a short line of enemies and hits each one. Best when several stand in a row.',
  does_firepot: 'Sets the ground on fire around the target. Enemies standing there take fire damage for several seconds.',
  does_take_cover: 'Gives this hero a shield that absorbs damage. Does not restore health.',
  /* WAND */
  does_fireball: 'Deals fire damage to the target and enemies around it. Best against groups.',
  does_frost_lance: 'Deals heavy frost damage to one enemy. Best against bosses and single enemies.',
  does_hoarfrost: 'Deals frost damage to the target and enemies around it and Chills them. Chilled enemies deal less damage.',
  does_arcane_barrier: 'Gives this hero a shield that absorbs damage. Casting it again returns mana for any unused shield.',
  /* STAFF */
  does_greater_mend: 'Restores a large amount of health to one injured hero.',
  does_circle_of_renewal: 'Heals every nearby hero, including the caster. Best when two or more are hurt.',
  does_clear_spring: 'Heals every nearby hero a little and removes harmful effects.',
  does_spring_tide: 'Restores a very large amount of health to every nearby hero. Best saved for emergencies.',
  does_green_sickness: 'Deals poison damage to the target and enemies around it and makes them Sick. Sick enemies take more damage.',
  does_protective_ward: 'Gives one injured hero a shield that absorbs damage. Skips heroes who already have a shield.',
});
