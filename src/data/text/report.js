// ════════════════════════════════════════════════════════════════════════
// src/data/text/report.js — THE HUNT REPORT'S WORDS (GR-66, free to every player; src/shell/hunt-report.js, the Needs you row
// src/shell/needs-you/near-death.js).
//
// One row per sentence or label, read by t('report.<key>'). The report prints what happened on this hunt, from the server's
// counters: how close it came to a death, then what each rule on the bar did. It never predicts a death rate from one hunt.
// {pct} is a whole percent, {monster} a monster's name, {blow} the spell that struck (a swing has its own line), {what} a bar slot's
// ability or item, {time} a span ("1 h 12 min"), {n} a bar slot's number counted from 1, or a count with its thousands commas.
// ════════════════════════════════════════════════════════════════════════

export const REPORT_TEXT = Object.freeze({
  /* THE RISK BLOCK: its head carries the one word */
  risk_head: 'Survival Analysis',
  word_safe: 'Safe',
  word_close: 'Close',
  word_near: 'Near Death',
  /* the house's own voice for a blow (src/hunt-view/death-explain.js: "came from a Rat", "from Barn Spider's Venom Spray") */
  low: 'Lowest Health: {pct}% ({monster})',
  low_spell: 'Lowest Health: {pct}% ({monster}, {blow})',
  low_none: 'No damage taken',
  /* ...on a party's card the lowest health is the viewed hero's own, named (qa-late-1211 d: "Lowest health 44%" stood beside the party's
     "Fell back 12+ times (last Wren at 28%)" with no scope word); {name} the hero */
  low_who: "{name}'s Lowest Health: {pct}% ({monster})",
  low_spell_who: "{name}'s Lowest Health: {pct}% ({monster}, {blow})",
  low_none_who: '{name} took no damage',
  close: { one: '{n} close call under 25% health', other: '{n} close calls under 25% health' },
  /* never "No close calls" under a "Close" word (audit 2026-11-29 R-18): the word reads the lowest health, this line the 25% mark */
  close_none: 'Never under 25% health',
  /* the party's deaths by name (QA pass 14: "Safe · Never under 25% health" on a hunt where Yeva died), {names} joined like "Yeva and Bran" */
  party_died: '{names} died',
  dry: 'Out of {item} at {time}',
  dry_some: 'Out of {item}',
  ran_gold_out: 'The hunt ended when gold reached the Gold Reserve',
  ran_gold_gone: 'The hunt ended when you ran out of gold',
  ran_heals_out: 'The hunt ended when you ran out of food',
  ran_ammo_out: 'The hunt ended when you ran out of ammo',
  ran_runes_out: 'The hunt ended when you ran out of runes',
  death: 'Death cost {xp}',
  death_hours: 'Death cost {xp} (about {time} of hunting)',
  death_saved: 'Saved by Blessings: {xp}',
  death_unblessed: 'No Blessing was active.',
  /* THE CAUSE LINE on the Danger scale (src/shell/hunt-report.js causeLine, lane R5): depth on the ground's band, never a step.
     {stance} Careful, Steady or Bold, {name} the hero, {pct} its health when the party fell back, {monster} what struck. */
  /* {stance} once a hero has died: the rest of that hunt plays one Risk safer */
  stance_after: '{stance} after a death',
  depth_held: 'Held Depth {depth} of {of} on {stance}',
  depth_held_top: 'Held Depth {depth} of {of} on {stance}, the deepest you reached',
  depth_deep: 'Deepest reached: Depth {deep} of {of}',
  fell_none: 'Never retreated',
  fell_one: 'Retreated once, when {monster} took {name} to {pct}% health',
  /* a fall at 0% is a death, never a fall back (QA pass 7: "Bold … Fell back once") */
  fell_one_died: '{name} was killed by {monster}',
  fell_many: 'Retreated {count} times, last when {monster} took {name} to {pct}% health',
  fell_many_died: 'Retreated {count} times, last when {monster} killed {name}',
  fell_many_more: 'Retreated {count}+ times, last when {monster} took {name} to {pct}% health',
  fell_many_more_died: 'Retreated {count}+ times, last when {monster} killed {name}',
  /* ...and on a party's card the falls are the party's, said so beside the hero's own lowest health (qa-late-1211 d) */
  fell_none_party: 'The party never retreated',
  fell_one_party: 'The party retreated once, when {monster} took {name} to {pct}% health',
  fell_many_party: 'The party retreated {count} times, last when {monster} took {name} to {pct}% health',
  fell_many_died_party: 'The party retreated {count} times, last when {monster} killed {name}',
  fell_many_more_party: 'The party retreated {count}+ times, last when {monster} took {name} to {pct}% health',
  fell_many_more_died_party: 'The party retreated {count}+ times, last when {monster} killed {name}',
  fell_hero: 'Hero',
  fell_monster: 'an unknown creature',
  /* THE EARNED LINE (src/shell/hunt-report.js earnedLine): the server's gold an hour and store supplies an hour, beside the Hunts window's estimate */
  /* coins and loot, so it never reads as a second Balance an hour beside the card's (audit 2026-11-29 R-18) */
  /* STORE supplies: the gold the hunt paid the store; carried food and drink cost none, so a hunt fed from the bag reads 0 here and its counts stand in
     Supplies used (QA pass 15: "Supplies/hr at Depth 1: 0" beside 3 Shrimp eaten). The analyzer's rows say it the same way (hud.js an_supplies_*). */
  earned: 'Supplies Purchased per Hour: {supplies}',
  earned_only: 'Gold and Loot per Hour: {gold}',
  /* THE LEDGER LINES (19-power-ledger L7; src/shell/hunt-report.js ledgerLines): the company's healing by source, damage taken by seat and
     the store's supplies an hour at each depth it held, from the server's report counters. {list} is parts joined by " · " */
  /* what a worn imbuement did over the hunt (src/shell/hunt-report.js imbueDid), by what it raises */
  imb_line: '{name}: {did}',
  imb_offense: '{n} extra damage',
  imb_defense: '{n} damage prevented',
  imb_heal: '{n} Health healed',
  imb_mana: '{n} Mana restored',
  imb_food: '{n} extra Health and Mana restored',
  imb_supply: '{n} shots and runes saved',
  move_head: 'Ability Results',
  move_give_it_back: '{n} damage reflected',
  move_all_together: '{n} damage by allies',
  move_topple: { one: '{n} enemy stunned', other: '{n} enemies stunned' },
  move_get_behind_me: '{n} damage taken for allies',
  move_bleed_them_dry: '{n} Bleeding damage dealt at once',
  move_white_out: { one: '{n} enemy caught', other: '{n} enemies caught' },
  move_nothing_wasted: '{n} damage dealt',
  move_turned_to_a_toad: { one: '{n} enemy transformed', other: '{n} enemies transformed' },
  move_twice_the_size: '{n} damage to additional enemies',
  move_reflection: '{n} damage dealt by the reflection',
  move_dead_weight: '{n} damage to surrounding enemies',
  move_battering_ram: { one: '{n} enemy stunned', other: '{n} enemies stunned' },
  move_straight_through: '{n} damage past the first enemy',
  move_sentry_turret: '{n} damage dealt by the turret',
  move_not_yet: '{n} health restored',
  move_dont_let_go: { one: '{n} enemy pulled off an ally', other: '{n} enemies pulled off allies' },
  move_scarecrow: '{n} damage dealt by the scarecrow',
  move_powder_keg: '{n} explosion damage dealt',
  move_crossed_out: { one: '{n} enemy crossed out', other: '{n} enemies crossed out' },
  move_back_from_the_page: '{n} damage dealt by the copy',
  move_thrown_back: '{n} damage thrown back',
  move_harvest_supper: '{n} health restored',
  move_living_flame: { one: 'Spread to {n} enemy', other: 'Spread to {n} enemies' },
  move_hammerfall: '{n} damage to enemies near the landing',
  move_let_fly: '{n} damage dealt by the hatchets',
  move_tear_loose: { one: '{n} enemy pinned', other: '{n} enemies pinned' },
  move_through_the_ranks: '{n} damage on the way back',
  move_breaking_wave: '{n} damage dealt by the wave',
  move_bowled_over: { one: '{n} enemy thrown into the air', other: '{n} enemies thrown into the air' },
  move_short_fuse: '{n} explosion damage dealt',
  move_loose_binding: { one: 'effects copied to {n} enemy', other: 'effects copied to {n} enemies' },
  move_every_blade: '{n} damage',
  move_dead_center: '{n} damage',
  move_one_for_each: '{n} damage dealt beside allies',
  ledger_heal: 'Healing Done: {list}',
  /* two or more seats: the ledger is the whole party's healing, the rules block one hero's own (QA pass 7: Heal 80% beside Cooked Shrimp 100%) */
  ledger_heal_party: 'Party Healing Done: {list}',
  ledger_took: 'Damage Taken: {list}',
  /* in a party: why two heroes of one hunt earn two amounts */
  ledger_xp: 'Each hero\'s Level XP for a kill depends on their own Level',
  ledger_part: '{what} {pct}%',
  ledger_seat: 'Hero {n}',
  ledger_sup: 'Supplies Purchased per Hour at Depth {depth}: {gold}',
  ledger_attack: '{attack}: Landed {landed}, Countered {countered}',

  /* THE RULES BLOCK */
  rules_head: 'Ability Usage',
  fired: { one: '{what} used once', other: '{what} used {n} times' },
  fired_dealt: { one: '{what} used once, for {pct}% of damage dealt', other: '{what} used {n} times, for {pct}% of damage dealt' },
  fired_healed: { one: '{what} used once, for {pct}% of healing done', other: '{what} used {n} times, for {pct}% of healing done' },
  never: '{what} never used ({why})',
  why_never_true: 'condition never met',
  why_mana: 'not enough mana',
  why_cooldown: 'on cooldown',
  why_no_stock: 'none left',
  why_no_target: 'no target',
  why_out_of_range: 'out of range',
  /* a store use waits while the purse and the loot it may sell sit under the gold to keep plus the price: the end card's own words for it
     (summary.end_gold_out), never "not enough gold" over a purse of thousands (QA pass 6) */
  why_gold_short: 'Gold Reserve reached',
  why_level: 'locked at this Level',
  /* the move's own row keeps it (src/hunt-view/hunt-report.js heldBack): its skill level, or the company it casts in */
  why_unlock: 'requires {skill} {level}',
  why_party_only: 'party only',
  changed: 'Slot {n} changed to {what}, now {pct}% of {kind}',
  changed_was: 'Slot {n} changed to {what}, now {pct}% of {kind} (was {was}%)',
  kind_d: 'damage dealt',
  kind_h: 'healing done',

  /* NEEDS YOU on the return card (designer D-2 section 2.3 rule 4: a new kind takes the band "costs progress", last in it) */
  needs_near: '{monster} took {name} down to {pct}% health.',
  needs_near_spell: '{monster} took {name} down to {pct}% health with {blow}.',
});
