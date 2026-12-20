// ════════════════════════════════════════════════════════════════════════
// src/data/text/bar.js — THE ACTION BAR'S WORDS: what a slot is, what it costs
// and why it waits (src/shell/action-facts.js, src/shell/cast-facts.js).
//
// One row per sentence, read by t('bar.<key>'). {weapons} is a weapon list
// ("Bow or Crossbow"), {waiting} the waiting_* sentence about a stock the
// backpack holds.
// ════════════════════════════════════════════════════════════════════════

export const BAR_TEXT = Object.freeze({
  /* The Configure action window's tabs (a rune spell is a spell: Tyler 2026-11-08), and the loaded-ammo slot's name. */
  tab_spells: 'Spells',
  tab_food: 'Food & drink',
  tab_ammo: 'Ammo',
  loaded_ammo: 'The loaded ammo',
  /* The fight settings' door to Settings > Effects (playtest v0.2.127: the effect sliders were found only in Settings). */
  effects_door: 'Effects',
  effects_door_label: 'Effect settings',
  /* WHAT EACH FIGHT CONTROL DOES, one line each in the bar's tooltip (src/shell/widgets/fight-tips.js; the owner's first hour, 2026-12-18). A
     fighting style's line is its numbers (prep.stance_more). Distance is in tiles; "melee" is a hero whose weapon reaches the next tile only. */
  tip_setup: 'Setup',
  tip_setup_line: 'This bar and these fight settings · Press to rename',
  tip_prep: 'Hunt prep',
  tip_prep_line: 'Build, save and switch setups',
  tip_more: 'More fight settings',
  tip_more_line: 'Gold reserve and effects',
  tip_target_line: 'Which monster to attack first',
  tip_chase_melee: 'On: walks up to its target',
  tip_chase_ranged: 'On: walks to its Distance from the target',
  tip_chase_away: 'Off: steps away when a monster gets close',
  tip_chase_hold: 'Off: holds its spot in a fight',
  tip_distance_ranged: 'Tiles to keep from its target',
  tip_distance_melee: 'For ranged heroes · Melee fights next to its target',
  tip_distance_away: 'Too far for melee · Set 1 or turn Chase on',
  /* The First target (src/shell/widgets/first-target.js; the Krell's Hold design's piece 4): the monster a hero goes for first on
     one ground, remembered per ground, so the line under it names the ground. Labels, not sentences (Tyler 2026-11-14). */
  first_target: 'First target',
  first_target_none: 'None',
  first_target_on: 'First target on {ground}',
  first_target_note_on: '{ground}: {monster} first',
  first_target_note_off: '{ground}: none set',
  /* the select is off until the server sends this hero's picks (say-why SW-2) */
  first_target_unknown: 'Waiting for server',

  /* What the worn weapon can shoot or cast. */
  shot_waits: '{need}, next ammo fires meanwhile',
  shot_whetstone: 'Whetstone, never fires',
  shot_rune: 'Rune, never fires',
  shot_nobody: 'No weapon shoots this, never fires',
  shot_wrong_weapon: 'Requires a {weapons}',
  shot_no_weapon: 'No weapon equipped',
  cast_wrong_weapon: 'Requires a {weapons}',

  /* What a spell does to whom (by the catalogue's target). */
  target_taunt: 'Taunts nearby monsters',
  target_mark: 'Marks the target',
  target_enemy: 'Hits the target',
  target_prefers: 'Hits the target · First target: {roles}',
  target_area: 'Hits monsters around the target',
  /* a line says how long it is, a ring how far it reaches and how many it can hit (the area abilities: Raking Shot, Turning Blow) */
  target_line: 'Hits every monster on a {len}-tile line',
  target_ring: 'Hits adjacent monsters',
  target_ring_max: 'Hits up to {max} adjacent monsters',
  target_ring_far: 'Hits monsters within {tiles} tiles',
  target_ring_far_max: 'Hits up to {max} monsters within {tiles} tiles',
  target_self: 'Self only',
  target_ally: 'Lowest-health ally',
  target_party: 'Hero and nearby allies',
  target_ward: 'Shields the lowest-health ally',
  /* a party shield (Shelter), and a ring that lands only its status (Frost Slam: the status's own words, one row a status) */
  target_party_shield: 'Shields every hero near you',
  target_status_ring_chill: 'Chills monsters next to you',
  /* one target that lands only its status (Parry: the status's own words, one row a status) */
  target_status_enemy_parried: 'Parries the target',

  /* A spell's effect lines. */
  effect_mark: 'Target takes {pct}% more damage for {secs} s',
  /* a spell hits for a share of your own blow (THE SPELL RULE, abilities.js hitPm, blowShare): half the share to the share, at its rune */
  effect_blow: 'Each monster hit: {lo}% to {hi}% of Max Hit',
  effect_blow_el: 'Each monster hit: {lo}% to {hi}% of Max Hit as {element}',
  effect_blow_line: 'On the line: {lo}% to {hi}% of Max Hit',
  effect_blow_line_el: 'On the line: {lo}% to {hi}% of Max Hit as {element}',
  effect_blow_ring: 'Each monster reached: {lo}% to {hi}% of Max Hit',
  effect_blow_ring_el: 'Each monster reached: {lo}% to {hi}% of Max Hit as {element}',
  effect_blow_enemy: 'Target: {lo}% to {hi}% of Max Hit',
  effect_blow_enemy_el: 'Target: {lo}% to {hi}% of Max Hit as {element}',
  effect_blow_enemy_hits: 'Target, {hits} times: {lo}% to {hi}% of Max Hit',
  effect_blow_enemy_hits_el: 'Target, {hits} times: {lo}% to {hi}% of Max Hit as {element}',
  /* a heal or a shell is a share of your own blow too; Mend heals a share of your max HP (abilities.js healPm, shieldPm, healHpPm) */
  effect_heal_blow: 'Heals {pct}% of Max Hit',
  effect_heal_hp: 'Heals {pct}% of your max HP',
  effect_shield_blow: 'Blocks damage up to {pct}% of Max Hit',
  /* the beginner's floor (abilities.js base): what a cast lands while that share of your blow is smaller */
  effect_floor_hit: 'Never less than {lo}–{hi} a hit',
  effect_floor: 'Never less than {points}',
  /* what a status does to the monster it lands on, from its row (statuses.js durationMs, slowPm, takenPm) */
  effect_status: 'Causes {status}',
  effect_status_for: 'Causes {status} for {secs} s',
  effect_status_for_slow: 'Causes {status} for {secs} s, {pct}% slower attacks and casts',
  effect_status_for_taken: 'Causes {status} for {secs} s, {pct}% more damage taken',
  effect_status_for_parry: 'Next attack within {secs} s: no damage',
  /* the answers to a wind-up (abilities.js interrupts, pushMs: Stagger) */
  effect_interrupt: 'Interrupts a wind-up',
  effect_push: 'Next attack {secs} s later',
  /* THE ALONE RULE (abilities.js aloneHitPm: Green Sickness): its hits land harder while no other hero shares the hunt */
  effect_alone: 'Hunting alone: +{pct}% damage',
  /* a spell that waits for a level in its own skill (abilities.js unlock), and its slot while the hero is under it */
  unlock: 'Unlocks at {skill} {level}',
  unlock_wait: 'Requires {skill} {level}, now {have}',
  /* The new spell prompt (src/shell/spell-news.js, Tyler 2026-11-16): a level-up unlocked these moves for the weapon {hero} wears. A label,
     never a sentence: the hero as its prefix (up to four play at once and the line's Add acts on that hero's bar), then the names. */
  new_spell: { one: '{hero}: New spell {names}', other: '{hero}: New spells {names}' },
  cost_mana: '{mana} mana',
  cost_no_mana: 'No mana',
  /* the rune's family alone: how many a cast takes is the cost line's (a store rune is 2 casts, your own is 1) */
  cost_rune: '{rune}',
  cost_ammo: '{ammo} ammo',
  cooldown: '{secs} s cooldown',
  requires_any: 'Weapon: any',
  requires: 'Weapon: {weapons}',
  /* {weapons} for a move every melee weapon holds (Power Strike), and one every melee weapon but the tank's holds (Turning Blow,
     Tyler 2026-11-16: "all melee that doesn't have a shield on") */
  weapons_melee: 'Melee weapon',
  weapons_melee_no_shield: 'Melee weapon (no shield)',

  /* Food, drink and ammo. */
  spread: 'Half at once, rest over {secs} s',
  type_drink: 'Drink: restores mana',
  type_food: 'Food: restores health',
  restores_mana: 'Restores {amount} mana',
  restores_health: 'Restores {amount} health',
  type_loaded: 'Ammo: uses the loaded ammo',
  type_ammo: 'Ammo: used as you shoot',

  /* WHAT ONE USE COSTS, its one line (Tyler 2026-11-08, "Yes, cost line only"; src/shell/cast-facts.js costLine): the mana, then
     the rune, food, drink or shot the next use spends, at the store's price, as many as you have, or none left. */
  cost_line: 'Cost: {parts}',
  cost_price: '1 {item} ({price} g)',
  /* A STORE CHARGE IS A SHEAF (src/data/supply-basics.js CHARGE_SHEAF; QA pass 11 A9: "1 Plain Fire Rune" a cast, where 24 casts took 12): one
     rune or arrow bought is {n} casts or shots, as the server takes it. Your own is one each (the _have lines). */
  cost_price_casts: '1 {item} per {n} casts ({price} g)',
  cost_price_shots: '{price} g per {n} shots of {item}',
  cost_have: '1 {item}, {n} left',
  cost_none: '1 {item}, none left',
  cost_shot_have: '1 shot of {item}, {n} left',
  cost_shot_none: '1 shot of {item}, none left',
  cost_shot_free: '1 shot of {item}, never runs out',
  /* a spell's rune when no tier of it can be had: the family's ("1 Earth Rune (none left)") */
  family_rune: '{family} Rune',
  /* A rune spell's supply in Configure action (src/shell/rune-supply.js; Tyler 2026-11-08, RUNE SUPPLY PER SLOT). */
  runes_use: 'Use carried runes',
  runes_none: 'No {family} runes',
  runes_needs: 'Needs {needs}',
  runes_when: 'When runes run out',
  runes_buy: 'Buy from the rune shop',
  runes_leave: 'Leave the hunt',
  runes_shop_only: 'Buys a shop rune every {n} casts',
  shop_rune: '{name}, {price} g per {n} casts, {out}',
  shop_rune_plain: '{name}, {price} g per {n} casts',
  shop_rune_short: '{name}, {price} g per {n} casts, needs {needs}',
  /* What one cast lands for this hero (cast-facts.js outputWords). */
  out_blow: '{lo}–{hi}% of Max Hit',
  out_heal_blow: 'heals {pct}% of Max Hit',
  out_heal_hp: 'heals {pct}% of max HP',
  out_shield_blow: 'shields {pct}% of Max Hit',
  out_floor_hit: 'at least {lo}–{hi}',
  out_floor: 'at least {points}',

  /* A slot's setup, and what another slot does to it. */
  setup_any: 'Any of: {conditions}',
  setup_when: 'When {conditions}',
  /* A monster's biggest hit is called Max Hit wherever the game shows it, as on its page (Tyler 2026-11-11). */
  heal_warning_hit: 'Max Hit {hit}',
  heal_warning_hp: 'HP {hp}',
  heal_warning_eat: 'Eat earlier',
  heal_warning_heal: 'Heal earlier',
  blocked_by: 'Never fires: slot {slot} ({action}) goes first',
  shared_cooldown: 'Shared cooldown: slot {slot} ({action})',
  holding: 'Holding the pack, nothing to Challenge',
  /* A spell that casts only in a party (abilities.js `party`, the tank's rune spells, Tyler 2026-11-19: "Tank spells should be party only"):
     the card, the tooltip, the greyed slot while the hero hunts alone, and Configure action's line for a hero with no party (Tyler
     2026-11-09: "Make that callout clear to the player"). */
  party_only: 'Party only',
  party_only_alone: 'Party only (no effect solo)',

  /* Why a slot cannot fire now. */
  waiting: { one: '{n} in backpack (press to carry in)', other: '{n} in backpack (press to carry in)' },
  waiting_item: { one: '{n} {item} in backpack (press to carry in)', other: '{n} {item} in backpack (press to carry in)' },
  unknown_ability: 'Unknown ability',
  inactive: '{ability}: not in the game yet (needs its rune)',
  no_weapon_any: 'No weapon equipped',
  no_weapon: 'No weapon equipped',
  weapon_cant_use: 'Requires {weapons}',
  rune_needs_a: 'No {rune}: pick the store rune',
  rune_needs_an: 'No {rune}: pick the store rune',
  rune_needs_a_packed: 'No {rune} in this hunt, {waiting}',
  rune_needs_an_packed: 'No {rune} in this hunt, {waiting}',
  rune_leaves: 'No runes selected: hero leaves the hunt on cast',
  rune_leaves_packed: 'No selected runes in this hunt, {waiting}',
  no_shot: 'No ammo: put arrows or bolts on the bar',
  rune_level: 'Can\'t cast {runes} yet: carry a lower tier',
  store_level: 'Store rune too high, pick a lower one',
  store_level_named: '{name} requires {needs}, pick a lower rune',
  server_refused: 'Can\'t use now',
  mana_short: 'Needs {mana} mana, have {have}',
  none_in_hunt: 'None in this hunt, {waiting}',
  none_left: 'Out of {item}: next food or drink slot takes over',
  /* in town with a later slot of its kind (action-facts.js none_town): no alarm, a new hero's own juice waits there */
  none_town: 'No {item} in bag: next {kind} slot is used',
  store_off: 'When out: leaves the hunt',
  /* A store food under the Level's (core/store-food.js), while the hero hunts: the slot still fires.
     The prep page's shape (prep.food_weak); {heal} what one {food} heals, {hp} the hero's full HP. */
  food_weak: '{food}: too weak here · Use {want}',
  food_weak_hp: '{food}: heals {heal} of {hp} HP · Use {want}',
  out_store_off: 'Out · Set to leave the hunt',
  out_no_store: 'Out, store doesn\'t sell it',

  /* Configure action's table (src/shell/action-table.js): its columns and runs, a row's cells, the slot's sentence, a
     row against the picked one, what a big heal wastes, where a row's uses come from. */
  col_heals: 'Heals',
  col_gold: 'Gold',
  /* (one line each, UI audit 2026-11-18: "g per HP, cheapest first" stood four lines tall over a phone's list; the column's
     bold numbers show the order) */
  col_per_hp: 'g per HP',
  col_carry: 'Carried',
  col_mana: 'Mana',
  col_per_mana: 'g per mana',
  col_damage: 'Damage',
  col_per_shot: 'g / {n} shots',
  col_cooldown: 'Cooldown',
  col_rune: 'Rune',
  /* the name column's head where its run has no name of its own (Spells; a run's name heads it: Food, Drink) */
  col_name: 'Name',
  /* a locked row's skill wait, after its lock (action-facts.js rowNeed): "Melee 10" */
  row_need_level: '{skill} {level}',
  /* the same wait on a bar slot too small for the skill's name (action-bar.js .hb-cap-short) */
  /* Configure action: the two presses that swap this slot with the one before or after it, and the press under a list that shows only
     what this hero can use now ({n}: every row of the list) */
  move_up: 'Move up',
  move_down: 'Move down',
  show_all: 'Show all {n}',
  slot_need_level: 'Lv {level}',
  /* the details pane of an empty slot, by tab, until a row is pointed at or picked (action-table.js pickHint) */
  pick_spells: 'Select a spell for details',
  pick_food: 'Select a food or drink for details',
  pick_ammo: 'Select ammo for details',
  run_food: 'Food',
  run_drink: 'Drink',
  run_ammo: 'Arrows and bolts',
  secs: '{secs} s',
  no_spells: 'No spells yet',
  no_food: 'No food or drink yet',
  cell_store: 'store',
  cell_none: 'none',
  verb_cast: 'Cast',
  verb_shoot: 'Shoot with',
  verb_drink: 'Drink',
  verb_eat: 'Eat',
  the_loaded_ammo: 'the loaded ammo',
  note_loaded: 'Worn ammo first, then the store',
  note_shot: 'After worn ammo, then the store',
  cmp_hp_use: '{diff} HP a use',
  cmp_mana_use: '{diff} mana a use',
  cmp_gold_use: '{diff} gp a use',
  cmp_gold_per_hp: '{ratio}× the gold per HP',
  cmp_gold_per_mana: '{ratio}× the gold per mana',
  waste_hp: 'At {pct}%: only {missing} HP missing, {lost} of {amount} wasted',
  waste_mana: 'At {pct}%: only {missing} mana missing, {lost} of {amount} wasted',
  effect_food: 'Half now, rest over {secs} s · Cooldown: {lane} s',
  effect_drink: 'Half now, rest over {secs} s · Cooldown: {lane} s',
  /* A CONDITION'S WORDS (src/shell/bar-draft.js conditionWords, conditionTip): whose effect, a yes/no denied, and the short label the
     slot's hover title reads ("Target health below 30%", "Target Bleed stacks 3+", "Last move: Rend"). {label} is the test's
     own label (src/data/condition-metrics.js tip), {unit} a percent's % or nothing. */
  cond_who_target: 'my target',
  cond_who_ally: 'the ally I would heal',
  cond_is_not: '{is} not',
  cond_tip_lt: '{label} below {value}{unit}',
  cond_tip_lte: '{label} at most {value}{unit}',
  cond_tip_gt: '{label} above {value}{unit}',
  cond_tip_gte: '{label} at least {value}{unit}',
  cond_tip_eq: '{label} exactly {value}{unit}',
  cond_tip_ne: '{label} not {value}{unit}',
  cond_tip_count_plus: '{label} {value}+',
  cond_tip_named: '{label}: {name}',
  cond_tip_named_not: '{label}: not {name}',
  cond_is: 'is',
  cond_who_self: 'I',
  cond_i_have: 'have',
  cond_i_lack: 'lack',
});
