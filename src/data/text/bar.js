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
  tab_spells: 'Abilities',
  tab_food: 'Food & Drink',
  tab_ammo: 'Ammo',
  loaded_ammo: 'Gear ammo',
  loaded_ammo_named: 'Gear ammo: {item}',
  /* The fight settings' door to Settings > Effects (playtest v0.2.127: the effect sliders were found only in Settings). */
  effects_door: 'Effects',
  effects_door_label: 'Effect settings',
  /* WHAT EACH FIGHT CONTROL DOES, one line each in the bar's tooltip (src/shell/widgets/fight-tips.js; the owner's first hour, 2026-12-18). A
     fighting style's line is its numbers (prep.stance_more). Distance is in tiles; "melee" is a hero whose weapon reaches the next tile only. */
  tip_setup: 'Setup',
  tip_setup_line: 'Saved bar and fight settings. Press to rename.',
  tip_prep: 'Hunt prep',
  tip_prep_line: 'Build, save and switch setups',
  tip_more: 'More Fight Settings',
  tip_more_line: 'Gold Reserve and effects',
  tip_target_line: 'Which monster to attack first',
  tip_target_rule: 'Which monster to attack first. Follow hits whatever the tank is fighting.',
  tip_chase_melee: 'Chase on: the hero walks up to its target.',
  tip_chase_ranged: 'Chase on: the hero moves within the set Distance of the target.',
  tip_chase_away: 'Chase off: the hero steps back when a monster gets close.',
  tip_chase_hold: 'Chase off: the hero holds position in a fight.',
  tip_distance_ranged: 'Tiles the hero keeps from its target.',
  tip_distance_off_tank: 'Tiles the hero keeps from its target. At Distance {near} or {own}, an Off-Tank stands next to the tank when there is room.',
  tip_distance_melee: 'Distance is for ranged heroes. A melee hero fights next to its target.',
  /* The First target (src/shell/widgets/first-target.js; the Krell's Hold design's piece 4): the monster a hero goes for first on
     one ground, remembered per ground, so the line under it names the ground. Labels, not sentences (Tyler 2026-11-14). */
  first_target: 'First target',
  first_target_none: 'None',
  first_target_on: 'First target on {ground}',
  /* the row under it: the ground the pick is kept for */
  first_target_ground: 'Ground',
  /* THE FOLD-OUT'S TOOLTIPS (fight-tips.js): what each setting does, said on a hover, never a standing paragraph (iron play-test P1-4) */
  tip_first_line: 'This creature is attacked first, ahead of the Target order. Saved for each hunting ground.',
  tip_gold_line: 'Applies to all heroes. Supply purchases stop when gold falls to this amount, and the hunt ends when supplies run out. Maximum {gold} gp.',
  /* the select is off until the server sends this hero's picks (say-why SW-2) */
  first_target_unknown: 'Connecting…',

  /* What the worn weapon can shoot or cast. */
  shot_waits: '{need}. Your next ammo fires until then.',
  shot_whetstone: 'This is a whetstone, so it never fires.',
  shot_rune: 'This is a rune, so it never fires.',
  shot_nobody: 'No weapon shoots this, so it never fires.',
  shot_wrong_weapon: 'Requires a {weapons}',
  shot_no_weapon: 'No weapon equipped',
  cast_wrong_weapon: 'Requires a {weapons}',

  /* What a spell does to whom (by the catalogue's target). */
  target_taunt: 'Taunts nearby monsters',
  target_mark: 'Marks the target',
  target_enemy: 'Hits the target',
  target_prefers: 'Hits the target. Goes for {roles} first.',
  target_drags: 'Pulls archers and casters first. Bosses, Brutes and Warders can\'t be pulled',
  target_hooks: 'Archers and casters out of reach first. Bosses can\'t be stunned',
  target_status_enemy_shackled: 'Two enemies close together',
  target_area: 'Hits monsters around the target',
  /* a line says how long it is, a ring how far it reaches and how many it can hit (the area abilities: Raking Shot, Sweeping Blow) */
  target_line: 'Hits every monster on a {len}-tile line',
  target_ring: 'Hits adjacent monsters',
  target_ring_max: 'Hits up to {max} adjacent monsters',
  target_ring_far: 'Hits monsters within {tiles} tiles',
  target_ring_far_max: 'Hits up to {max} monsters within {tiles} tiles',
  target_self: 'Self only',
  target_ally: 'Lowest-health ally',
  target_party: 'Hero and nearby allies',
  target_ward: 'Shields the lowest-health ally',
  /* a party shield (Shelter) */
  target_party_shield: 'Shields every hero near you',
  /* one target that lands only its status (Parry: the status's own words, one row a status) */
  target_status_enemy_parried: 'Parries the target',
  target_status_enemy_toad: 'Turns the target into a toad',

  /* A spell's effect lines. */
  effect_mark: 'Target takes {pct}% more damage for {secs}s',
  /* what a cast lands against a basic attack of the same hero, on average, at its rune (cast-facts.js basicPct). Never a least or a most: Level, gear,
     resistances and supplies move a hit past any number written here, and a basic attack with it. {element} is the monster page's word. */
  effect_blow: 'Each monster hit: {pct}% of basic attack damage',
  effect_blow_el: 'Each monster hit: {pct}% of basic attack damage as {element}',
  effect_blow_line: 'Each monster in the line: {pct}% of basic attack damage',
  effect_blow_line_el: 'Each monster in the line: {pct}% of basic attack damage as {element}',
  effect_blow_ring: 'Each monster in range: {pct}% of basic attack damage',
  effect_blow_ring_el: 'Each monster in range: {pct}% of basic attack damage as {element}',
  effect_blow_enemy: 'Target: {pct}% of basic attack damage',
  effect_blow_enemy_el: 'Target: {pct}% of basic attack damage as {element}',
  effect_blow_enemy_hits: 'Target: {hits} × {pct}% of basic attack damage',
  effect_blow_enemy_hits_el: 'Target: {hits} × {pct}% of basic attack damage as {element}',
  /* a heal or a shell reads the same; a weapon's own recovery heals a share of your max HP (abilities.js healPm, shieldPm, healHpPm) */
  effect_heal_blow: 'Heals for {pct}% of basic attack damage',
  effect_heal_blow_over: 'Heals for {pct}% of basic attack damage over {secs}s',
  effect_heal_hp: 'Heals {pct}% of your max HP',
  effect_shield_blow: 'Shield: {pct}% of basic attack damage',
  /* what a status does to the monster it lands on, from its row (statuses.js durationMs, slowPm, takenPm) */
  effect_status: 'Causes {status}',
  effect_status_for: 'Causes {status} for {secs}s',
  effect_status_for_slow: 'Causes {status} for {secs}s: enemy deals {pct}% less damage',
  effect_status_for_taken: 'Causes {status} for {secs}s: enemy takes {pct}% more damage',
  effect_status_for_parry: 'You take no damage from the target\'s next attack within {secs}s',
  /* the answers to a wind-up (abilities.js interrupts, pushMs: Stagger) */
  effect_interrupt: 'Interrupts a wind-up',
  effect_push: 'Delays the target\'s next attack by {secs}s',
  /* each weapon's own abilities (2026-12-23): the situations a hit reads, a monster opened up, Health back, a stance, burning ground */
  effect_few: '+{pct}% damage with {n} or fewer enemies in combat',
  effect_vs_status: '+{pct}% damage to enemies with {status}',
  effect_opens: '+{pct}% damage to this target until Lunge hits another',
  effect_again: 'Cooldown resets when the target dies',
  effect_leech: 'Heals for {pct}% of damage dealt',
  effect_heal_hp_over: 'Heals {pct}% of your max HP over {secs}s',
  effect_guard: 'Damage taken reduced by {pct}% for {secs}s',
  effect_guard_hits: 'Next {n} hits taken deal {pct}% less damage, for up to {secs}s',
  effect_next: 'Next {action} within {secs}s: +{pct}% damage',
  effect_cost_health: 'Costs {pct}% of max health',
  effect_gathers: 'Each hit taken increases its damage by {pct}%, up to {max}%',
  effect_thorns: 'Attackers take {pct}% of basic attack damage per hit for {secs}s',
  effect_quick: 'Basic attacks {pct}% faster for {secs}s',
  effect_exposed: 'Hero takes {pct}% more damage for {secs}s',
  effect_patch_slows: 'Enemies on it deal {pct}% less damage',
  effect_deepens: 'Each hit by this hero adds a stack of {status}, up to {n}',
  effect_spreads: 'Copies this hero\'s curses on the target to enemies within {n} tiles',
  effect_drinks: 'For {secs}s, this hero heals for {pct}% of the damage its curses deal',
  effect_drags: 'Pulls up to {n} enemies to this hero from up to {tiles} tiles away',
  effect_hooks: 'Pulls this hero to a target up to {tiles} tiles away',
  effect_links: 'Chains the target to another enemy within {n} tiles for {secs}s. When one takes damage, the other takes {pct}% of it',
  effect_hastens: 'Each enemy hit takes {secs}s off the cooldown of {action}',
  effect_feeds: 'Next {action} within {secs}s: heals each party member for {pct}% of max HP per enemy hit, up to {n} enemies',
  effect_shells: 'Next {action} within {secs}s: shields each party member for {pct}% of max HP per enemy hit, up to {n} enemies',
  effect_stalls: 'Next {action} within {secs}s: delays the next attack of each pulled enemy by {delay}s',
  effect_status_for_bares: 'Causes {status} for {secs}s: enemy resistances have no effect',
  effect_status_for_burst: 'If the target dies within {secs}s, enemies within {n} tiles take {pct}% of its max HP',
  effect_cleanse: 'Removes harmful effects',
  effect_status_for_armor: 'Causes {status} for {secs}s: enemy armor −{pct}%',
  effect_status_for_ticks: 'Causes {status} for {secs}s: {pct}% of basic attack damage per second',
  effect_patch: '{status} for {secs}s: {pct}% of basic attack damage per second',
  effect_status_for_pierces: 'Causes {status} for {secs}s: {pct}% of basic attack damage per second, ignores armor',
  effect_status_for_silence: 'Causes {status} for {secs}s: enemy can\'t use abilities',
  effect_status_for_stuns: 'Enemy is {status} for {secs}s: it can\'t move, attack or use abilities',
  effect_shed: 'Enemies attack other heroes for {secs}s',
  /* THE ALONE RULE (abilities.js aloneHitPm: Pestilence): its hits land harder while no other hero shares the hunt */
  effect_alone: '+{pct}% damage when you hunt alone',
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
  cooldown: '{secs}s cooldown',
  requires_any: 'Weapon: any',
  requires: 'Weapon: {weapons}',

  /* Food, drink and ammo. */
  spread: 'Half now, the rest over {secs}s',
  type_drink: 'A drink that restores mana',
  type_food: 'Food that restores health',
  restores_mana: 'Restores {amount} mana',
  restores_health: 'Restores {amount} health',
  type_loaded: 'Shoots the loaded ammo',
  type_ammo: 'Ammo, consumed per shot',

  /* WHAT ONE USE COSTS, its one line (Tyler 2026-11-08, "Yes, cost line only"; src/shell/cast-facts.js costLine): the mana, then
     the rune, food, drink or shot the next use spends, at the store's price, as many as you have, or none left. */
  cost_line: 'Cost: {parts}',
  cost_price: '1 {item} ({price} g)',
  /* A STORE CHARGE IS A SHEAF (src/data/supply-basics.js CHARGE_SHEAF; QA pass 11 A9: "1 Plain Fire Rune" a cast, where 24 casts took 12): one
     rune or arrow bought is {n} casts or shots, as the server takes it. Your own is one each (the _have lines). */
  cost_price_casts: '1 {item} per {n} casts ({price} gp)',
  cost_price_shots: '{price} gp per {n} shots of {item}',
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
  shop_rune: '{name}, {price} gp per {n} casts, {out}',
  shop_rune_plain: '{name}, {price} gp per {n} casts',
  shop_rune_short: '{name}, {price} gp per {n} casts, requires {needs}',
  /* What one cast lands for this hero (cast-facts.js outputWords). */
  out_blow: '{pct}% of basic attack damage',
  out_heal_blow: 'heals for {pct}% of basic attack damage',
  out_heal_hp: 'heals {pct}% of max HP',
  out_shield_blow: 'shields for {pct}% of basic attack damage',

  /* A slot's setup, and what another slot does to it. */
  setup_any: 'Any of: {conditions}',
  setup_when: 'When {conditions}',
  /* A monster's biggest hit is called Max Hit wherever the game shows it, as on its page (Tyler 2026-11-11). */
  heal_warning_hit: 'Max Hit {hit}',
  heal_warning_hp: 'HP {hp}',
  heal_warning_eat: 'Eat earlier',
  heal_warning_heal: 'Heal earlier',
  blocked_by: 'Never fires. {action} in slot {slot} always goes first.',
  /* two abilities of one pair (abilities.js `pair`): a bar plays the first */
  pair_blocked: 'Never fires. Exclusive with {action} in slot {slot}.',
  shared_cooldown: 'Shares a cooldown with {action} in slot {slot}.',
  holding: 'All monsters are already attacking this hero. Challenge has no effect.',
  /* A spell that casts only in a party (abilities.js `party`, the tank's rune spells, Tyler 2026-11-19: "Tank spells should be party only"):
     the card, the tooltip, the greyed slot while the hero hunts alone, and Configure action's line for a hero with no party (Tyler
     2026-11-09: "Make that callout clear to the player"). */
  party_only: 'Party only',
  party_only_alone: 'Works only in a party.',

  /* Why a slot cannot fire now. */
  waiting: { one: '{n} in your Inventory. Press to bring it on the hunt.', other: '{n} in your Inventory. Press to bring them on the hunt.' },
  waiting_item: { one: '{item} ×{n} in your Inventory. Press to bring it on the hunt.', other: '{item} ×{n} in your Inventory. Press to bring them on the hunt.' },
  unknown_ability: 'Unknown Ability',
  gone_ability: '{ability} is no longer in the game. Pick another ability for this slot.',
  inactive: '{ability} is not available yet.',
  no_weapon_any: 'No weapon equipped',
  no_weapon: 'No weapon equipped',
  weapon_cant_use: 'Requires {weapons}',
  rune_needs_a: 'You have no {rune}. Pick the store rune for this slot.',
  rune_needs_an: 'You have no {rune}. Pick the store rune for this slot.',
  rune_needs_a_packed: 'No {rune} in this hunt. {waiting}',
  rune_needs_an_packed: 'No {rune} in this hunt. {waiting}',
  rune_leaves: 'You are out of runes for this spell. Your hero leaves the hunt when it is next cast.',
  rune_leaves_packed: 'None of the runes you picked are in this hunt. {waiting}',
  no_shot: 'You have no ammo. Put arrows or bolts on the bar.',
  rune_level: 'You can\'t cast {runes} yet. Carry a lower tier.',
  store_level: 'Your skill level is too low for this store rune. Choose a rune with a lower requirement.',
  store_level_named: '{name} requires {needs}. Pick a lower rune.',
  server_refused: 'Can\'t use now',
  mana_short: 'Requires {mana} mana ({have} available)',
  none_in_hunt: 'None in this hunt. {waiting}',
  none_left: 'You\'re out of {item}. Your next food or drink slot takes over.',
  /* in town with a later slot of its kind (action-facts.js none_town): no alarm, a new hero's own juice waits there */
  none_town: 'You have no {item} in your bag, so your next {kind} slot is used.',
  store_off: 'When this runs out, you leave the hunt.',
  /* A store food under the Level's (core/store-food.js), while the hero hunts: the slot still fires.
     The prep page's shape (prep.food_weak); {heal} what one {food} heals, {hp} the hero's full HP. */
  food_weak: '{food} is too weak here. Use {want}.',
  food_weak_hp: '{food} heals only {heal} of your {hp} HP. Use {want}.',
  out_store_off: 'Out of stock. Leave Hunt is on for this slot.',
  out_no_store: 'You have none left, and the store does not sell it.',

  /* Configure action's table (src/shell/action-table.js): its columns and runs, a row's cells, the slot's sentence, a
     row against the picked one, what a big heal wastes, where a row's uses come from. */
  col_heals: 'Heals',
  col_gold: 'Gold',
  /* (one line each, UI audit 2026-11-18: "g per HP, cheapest first" stood four lines tall over a phone's list; the column's
     bold numbers show the order) */
  col_per_hp: 'gp per HP',
  col_carry: 'Carried',
  col_mana: 'Mana',
  col_per_mana: 'gp per Mana',
  col_damage: 'Damage',
  col_per_shot: 'gp / {n} Shots',
  col_cooldown: 'Cooldown',
  col_rune: 'Rune',
  /* the name column's head where its run has no name of its own (Spells; a run's name heads it: Food, Drink) */
  col_name: 'Name',
  /* a locked row's skill wait, after its lock (action-facts.js rowNeed): "Melee 10" */
  row_need_level: '{skill} {level}',
  row_need_tree: '{n} points in {tree}',
  /* the same wait on a bar slot too small for the skill's name (action-bar.js .hb-cap-short) */
  /* Configure action: the two presses that swap this slot with the one before or after it, and the press under a list that shows only
     what this hero can use now ({n}: every row of the list) */
  move_up: 'Move up',
  move_down: 'Move down',
  show_all: 'Show All ({n})',
  slot_need_level: 'Lv {level}',
  /* the details pane of an empty slot, by tab, until a row is pointed at or picked (action-table.js pickHint) */
  pick_spells: 'Select a spell for details',
  pick_food: 'Select a food or drink for details',
  pick_ammo: 'Select ammo for details',
  run_food: 'Food',
  run_drink: 'Drink',
  run_ammo: 'Arrows and Bolts',
  secs: '{secs}s',
  no_spells: 'No spells yet',
  no_food: 'No food or drink yet',
  cell_store: 'store',
  cell_free: 'Free',
  cell_none: 'None',
  verb_cast: 'Cast',
  verb_shoot: 'Shoot with',
  verb_drink: 'Drink',
  verb_eat: 'Eat',
  the_loaded_ammo: 'the equipped ammo',
  note_loaded: 'when no other ammo on your bar can fire.',
  note_shot: 'Uses your own ammo first, then ammo from the store.',
  cmp_hp_use: '{diff} HP per use',
  cmp_mana_use: '{diff} mana per use',
  cmp_gold_use: '{diff} gp per use',
  cmp_gold_per_hp: '{ratio}× the gold per HP',
  cmp_gold_per_mana: '{ratio}× the gold per mana',
  waste_hp: 'At {pct}% health you\'re missing only {missing} HP, so {lost} of the {amount} it heals is wasted.',
  waste_mana: 'At {pct}% mana you\'re missing only {missing}, so {lost} of the {amount} it restores is wasted.',
  effect_food: 'Half now, the rest over {secs}s. {lane}s cooldown.',
  effect_drink: 'Half now, the rest over {secs}s. {lane}s cooldown.',
  /* A CONDITION'S WORDS (src/shell/bar-draft.js conditionWords, conditionTip): whose effect, a yes/no denied, and the short label the
     slot's hover title reads ("Target health below 30%", "Target Bleed stacks 3+", "Last move: Rend"). {label} is the test's
     own label (src/data/condition-metrics.js tip), {unit} a percent's % or nothing. */
  cond_who_target: 'your target',
  cond_who_ally: 'the ally you would heal',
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
  cond_who_self: 'you',
  cond_i_have: 'have',
  cond_i_lack: 'lack',
  /* a count with its noun, by metric (bar-draft.js countTail): {who} is the subject read after it, {name} the stacking status */
  cond_n_enemies_in_range: { one: '{count} monster in range', other: '{count} monsters in range' },
  cond_n_enemies_shooting: { one: '{count} monster attacking from range', other: '{count} monsters attacking from range' },
  cond_n_enemies_in_aoe: { one: '{count} monster', other: '{count} monsters' },
  cond_n_allies_below: { one: '{count} hero under {who}', other: '{count} heroes under {who}' },
  cond_n_enemy_casting: { one: '{count} monster casting at {who}', other: '{count} monsters casting at {who}' },
  cond_n_target_stacks: { one: '{count} {name} stack', other: '{count} {name} stacks' },
  cond_n_blades_home: { one: '{count} blade home', other: '{count} blades home' },
  cond_n_blades_away: { one: '{count} blade away', other: '{count} blades away' },
});
