// ════════════════════════════════════════════════════════════════════════
// src/data/text/summary.js — THE HUNT SUMMARY'S "BACK IN TOWN" WORDS (src/shell/back-in-town.js,
// src/shell/windows/hunt-summary.js).
//
// One row per sentence or label, read by t('summary.<key>'). The trip home is a list of
// presses on the summary (UX flow audit 2026-11-11, flow C): each row names its count and
// its value as the server holds them, and the control words are the glossary's (Equip, Sell,
// Deposit, Bless, Hunt again).
// ════════════════════════════════════════════════════════════════════════

export const SUMMARY_TEXT = Object.freeze({
  /* THE RESULT, FIRST (UI audit 2026-11-18 #1 and #2; src/shell/result-block.js): the Level line, then three figures, each a genre label
     over the server's number and one small line under it. {name} is "Level" or a skill's name. */
  lv_name: 'Level',
  lv_at: '{name} {level}',
  lv_arrow: '→',
  skill_up: '{skill} {from} → {to}',
  fig_xp: 'Level XP',
  /* Gold is what the purse kept, the coins less the store's supplies (src/shell/result-block.js goldFig); a record that sent no spend says
     its coins under Coins, never as Gold (post-patch audit 2026-11-18). */
  fig_gold: 'Gold',
  fig_coins: 'Coins',
  fig_kills: 'Kills',
  fig_time: 'Time',
  fig_per_hour: '{amount} per hour',
  fig_in: 'in {time}',
  /* The hunt on now (src/hunt-view/summary-recorder.js liveSummaryOf): its card's time line, and its row under Earlier hunts. */
  live_when: 'Hunting since {time}',
  live_row: 'Hunting Now',
  town_head: 'Town Tasks',
  done: 'Done',
  /* The one press of each row: the glossary's words (src/data/text/controls.js: Equip, Sell, Deposit); Bless is the Services tab's own word. */
  bless: 'Bless',
  /* Equip: what Equip upgrades would put on (src/shell/upgrade-plan.js), its words under the count. */
  equip_n: { one: 'Equip an Upgrade', other: 'Equip Upgrades ({count})' },
  /* THE SLOTS LEFT TO THE PLAYER (back-in-town.js `choose`): pieces that trade off, never picked for them; the press opens the bag */
  choose_n: { one: 'Choose 1 Piece', other: 'Choose {count} Pieces' },
  choose: 'Choose',
  /* Sell: every stack the loot plan marks Sell, and the junk no plan holds (balance program L03), at the shop's bids. All junk, it says so. */
  sell_n: { one: 'Sell 1 Stack for {total}', other: 'Sell {count} Stacks for {total}' },
  sell_junk: 'Sell Junk for {total}',
  /* SELL SPARE GEAR (src/shell/loot-for.js spareOf): outgrown pieces no hero takes, never a sidegrade, a piece a hero grows into or a Rare */
  spare_n: { one: 'Sell 1 Spare Piece for {total}', other: 'Sell {count} Spare Pieces for {total}' },
  spare_words: 'Outgrown: {names}',
  /* where a supply the hunt used came from, under its name (windows/hunt-summary-lines.js) */
  from_store: 'from the store',
  from_bag: 'from the bag',
  /* WHO A FIND IS FOR, under its name in Top loot (loot-for.js lootForWords) */
  for_upgrade: 'Upgrade for {name}',
  /* the press names its hero, and the line under the find says why it is that one's (Tyler 2026-12-26) */
  don_on: 'Equip on {name}',
  don_full: 'Inventory Full: {names}',
  don_why: '{weight} suits {name}\'s role',
  for_side: 'Trade-off for {name}',
  for_side_trade: 'Trade-off for {name}: {trade}',
  for_later: 'Future upgrade for {name}',
  for_weight: 'Wrong Armor Weight',
  for_weapon: 'Wrong Weapon Type',
  for_spare: 'Spare',
  /* ...a use another hero has for a find the viewed hero holds: Equip upgrades puts on only a hero's own bag (loot-for.js topLoot) */
  for_held: '{use}, held by {holder}',
  /* a party's Top loot says whose each find is (loot-for.js topLoot), before its use */
  found_by: 'Found by {name}',
  cache_found: 'Open in Town: Choose 1 of 3',
  sell_words: 'Marked Sell: {names}',
  /* Always sell these (L03): after that sale, the junk it sold with no plan, its plan set to Sell in one press. {names} the items */
  always: 'Always Sell These',
  always_words: 'Set Sell on {names}',
  always_verb: 'Always Sell',
  always_busy: 'Saving Loot Rules…',
  always_done: { one: '1 item marked Sell', other: '{count} items marked Sell' },
  /* Deposit: every stack the loot plan marks Deposit, with its worth when the shop bids on any of it. */
  deposit_n: { one: 'Deposit 1 Stack', other: 'Deposit {count} Stacks' },
  deposit_worth: { one: 'Deposit 1 Stack Worth {worth}', other: 'Deposit {count} Stacks Worth {worth}' },
  deposit_words: { one: 'Marked Deposit: {names}, frees 1 bag space', other: 'Marked Deposit: {names}, frees {count} bag spaces' },
  /* A NEARLY FULL BAG (src/shell/bag-relief.js, from 80 of 100 spaces): every material to Storage, and the bag's next spaces at their price.
     {n} the spaces each bag gains, {price} what all of them cost, {used} of {cap} the spaces taken */
  mats_n: { one: 'Deposit 1 material', other: 'Deposit {count} materials' },
  mats_words: { one: 'Frees 1 bag space: {names}', other: 'Frees {count} bag spaces: {names}' },
  room_one: 'Expand bag: +{n} spaces for {price}',
  room_all: 'Expand {count} bags for {price} total: +{n} spaces each',
  room_used: 'Bag space: {used} of {cap}',
  room_crew: '{name} {used} of {cap}',
  room_ask: 'Spend {price} on bag space?',
  room_done: { one: '+1 bag space', other: '+{count} bag spaces' },
  /* Bless: the Blessings not on, each at the price the server quotes now. */
  bless_n: 'Bless {names}',
  /* ...one Blessing (lane/level-costs, 2026-11-22): the row's title is its state, its press is Bless */
  bless_none: 'Receive a Blessing',
  /* what a Blessing does (L03, retention R6): {pct} the cut with every tier on, the server's top tier */
  bless_does: 'A Blessing reduces the XP and skill progress you lose on death by {pct}. It is consumed on death.',
  bless_free: 'Free Until Level {level}',
  bless_cost: 'Cost {total}',
  /* THE NEXT BUY (src/shell/next-buy.js; audit 2026-11-15 F12/F20: a million gold by Level 50 and the card said nothing): the one most
     useful thing the purse covers, its press opening where it is bought. {gains}: what the piece adds ("+1 Defense"); {pct}: the next rung's total. */
  /* every buy is {what}, a name and its price, so the Shop's Saving for row (shop.goal_save) names the same thing (designer 2026-12-11, lane/gold-economy) */
  buy_next: 'Next Purchase: {what}',
  what_price: '{name} ({price})',
  /* the Shop's armory weapon the hero grows into within a few Levels (next-buy.js weaponRows, designer 2026-12-11): {level} the Level it is worn at */
  what_price_at: '{name} ({price}, Level {level})',
  buy_gear_better: '{gains} vs {worn}',
  buy_gear_empty: '{gains}, empty {slot} slot',
  /* WHERE THE HERO'S WEIGHT COMES FROM (src/shell/next-buy.js findPiece): no Shop piece of the hero's armor weight fills a bare or off-weight
     slot, so the line names the piece and the words say where it comes from. {what} its weight and slot (find_kind), {level} the Level it needs */
  find_gear: 'Next upgrade: {item} ({what})',
  find_gear_at: 'Next upgrade: {item} ({what}, Level {level})',
  find_kind: '{weight} {slot}',
  find_shield: 'shield',
  find_spellbook: 'spellbook',
  weight_heavy: 'heavy',
  weight_medium: 'medium',
  weight_light: 'light',
  /* the Shop's rings and earrings with a perk (next-buy.js perkRows); the words list each with its perk */
  name_perk_ring: 'Ring with a perk',
  name_perk_earrings: 'Earrings with a perk',
  name_dummy: 'House Dummy Skill',
  buy_dummy_words: 'Train at home, no hourly fee',
  name_room: '{room} Upgrade',
  buy_room_words: 'Next: {rung}',
  /* the coach card's step as a press (src/data/hunt-tutorial.js nextActionOf): its action, never what happened (QA pass 9: "Next: Better gear found") */
  coach_next: 'Next: {action}',
  /* THE WHOLE SHELF (balance program L03): every other gold buy, each a label. {name} the server's name for the deed or the chest */
  buy_deed_words: 'Unlocks {rooms}',
  /* the deed the purse covers, its materials not in hand: {items} "Copper Ore 20 and Normal Log 30" */
  buy_deed_needs: 'Requires {items}',
  buy_chest_words: { one: '+1 Storage Slot', other: '+{count} Storage Slots' },
  name_bag: 'Bag Slots',
  buy_bag_words: { one: '+1 Bag Slot', other: '+{count} Bag Slots' },
  name_refill: 'Hunting block',
  /* THE LATE SHELF (designer 2026-12-11, lane/gold-economy): the hero's next weapon glow, the hall's next work, the Key Ring (a key in the bag) */
  name_glow: 'Weapon Glow',
  glow_words: 'Cosmetic. It shows on any weapon.',
  name_work: 'Hall work',
  work_words: 'Changes the hall\'s look in town',
  name_ring: 'Key Ring',
  ring_words: 'Keys take no bag slots',
  buy_refill_words: '+{time} of stamina',
  /* ...and a buy the purse does not cover yet: the nearest, with what it still needs ({short}: the server's price less the server's purse) */
  buy_need: 'Need {short} more',
  /* THE NEXT GROUND (src/shell/hunt-list.js nextGroundFrom; audit 2026-11-18 A12: Hunt again kept a hero in the Mill Cellar all night after Level 5):
     the Hunts list's Recommended ground when it is a step up from the one just hunted. {band} its Levels, {levels} the hero's (or the party's) */
  ground_up: 'Next Hunting Ground',
  ground_up_words: '{ground} · {band}',
  /* ...and after a ground outgrown, the card's gold press (audit 2026-11-19 L2), on the summary's foot and the away card: it opens that ground in Hunts */
  go_ground: 'Go to {ground}',
  /* A GROUND OUTGROWN WITH THE RECRUITS READY (designer D-1, the Path's first_level_5; Tyler RD-Q6 a): the line, its press, and the next ground as
     the second press. {level} the Level the recruits arrive at (the row's title has their count) */
  party_line: 'Recruit Starting Level: {level}',
  party_title: { one: '{count} Hero Available', other: '{count} Heroes Available' },
  party_go: 'Recruit Party',
  /* ...never "Go on alone" (blind newcomer audit v0.3.10): every account hunts as a four, so the row is the hero hunting on before its recruits */
  /* ...its press: the card closes and the hero stands in town, where the coach walks the town steps to that ground (back-in-town.js `town`) */
  alone_go: 'Go',
  /* the Burning Tower's first climb */
  quests_n: 'Quest Rewards ({count})',
  tower_title: 'Climb the Burning Tower',
  tower_words: 'Each floor is harder than the last. If you lose a fight, you keep all your XP.',
  tower_go: 'Climb',
  /* out of stamina and idle in town (back-in-town.js `work`): the row's heading, its one fact, and its press, which opens Work on its Jobs (CLAUDE.md §11) */
  job_title: 'Jobs',
  job_words: 'No stamina cost',
  job_go: 'Work',
  /* The answers. */
  selling: 'Selling…',
  depositing: 'Depositing…',
  sold: 'Sold for {gold}',
  sold_plain: 'Sold',
  deposited: { one: 'Deposited 1 stack', other: 'Deposited {count} stacks' },
  /* THE COMPANY'S ROWS (src/shell/company-chores.js companyTown, lane/bag-full-party): one row for every hero home from the party. Its
     words name each hero with its count in the row's own unit ("Wren 31 stacks · Hollis 22 stacks"; qa-late-1211 c: a bare "Hollis 18"
     beside the party's Level column read as a Level), or the one hero with something to do and that hero's own words. {n} the count. */
  crew_pieces: { one: '{name} 1 piece', other: '{name} {n} pieces' },
  crew_stacks: { one: '{name} 1 stack', other: '{name} {n} stacks' },
  crew_items: { one: '{name} 1 item', other: '{name} {n} items' },
  crew_one: '{name}: {words}',
  crew_row: '{name} · {words}',
  equipping: 'Equipping…',
  equipped: { one: 'Equipped 1 piece', other: 'Equipped {count} pieces' },
  equipped_named: 'Equipped {items}',
  /* A RARE FOUND (QA pass 18 P2-5: a Trait piece sat as one icon in the bag and nothing told it): its row under Top loot, the standing
     ("Rare") over its name and Traits, what each Trait does under it; a mate's find in the same party hunt names who found it. */
  rare_by: '{standing}, found by {name}',

  /* WHY THE HUNT ENDED (src/hunt-view/summary-model.js END_WORDS, one per END_ORDER name): labels on the end card. */
  end_died: 'Died',
  /* a death in a mode that takes nothing for one (the Burning Tower spits you out: session-modes.js deathLossPm 0) */
  end_spat: 'Knocked out, no XP lost',
  /* a boss down, under Top loot: this hero's bag took nothing, and what another hero of the party took ("Ida: 1 Rat Tail") */
  no_find: 'No find for {name}',
  mate_loot: '{name}: {items}',
  ended_in: '{name}’s hunt in {ground} ended. {why}',
  /* ONE PARTY, ONE END LINE (src/shell/party-end-lines.js partyEndFold): every own hero of the party, one line */
  party_ended: 'Party ended: {why}',
  /* A PARTY HUNT'S CARD NAMES THE WHOLE PARTY (src/shell/party-result.js): its head and columns */
  party_head: 'Party',
  party_col_hero: 'Hero',
  party_col_level: 'Level',
  party_col_xp: 'Level XP',
  party_col_gold: 'Gold',
  party_gold_loss: 'Gold: coins found minus the cost of supplies.',
  party_gold_loss_tower: 'Gold: coins found minus the cost of supplies. Floor gold is paid once per account.',
  /* a run ground's column (qa-mid-1211 e): where each hero's own run ended, or that it still runs */
  party_col_floor: 'Floor',
  party_col_room: 'Room',
  party_climbing: 'Climbing',
  party_descending: 'Descending',
  /* a boss room on Careful or Steady turned the party back (BR-1), with the server's report: {name} the hero, {pct} its health, {monster} what struck */
  end_fell_back: 'Party Retreated',
  end_fell_at: 'Retreated when {monster} took {name} to {pct}% health',
  end_boss_felled: 'Boss defeated, new title earned',
  end_party_member_died: 'A party member died',
  end_party_member_left: 'A party member left',
  /* THE PARTY'S TIME IN THE HUNT (src/shell/hunt-times.js): a row a hero, how long it hunted and what ended it */
  times_head: 'Time in Hunt',
  times_with: 'Returned with party',
  times_on: 'Hunting',
  times_row: '{time} · {why}',
  left_early: { one: '{count} hero left early: {why}', other: '{count} heroes left early: {why}' },
  /* the ground's hunt ends at a Level (src/data/hunt-grounds.js endsAtLevel: the Mill Cellar's 5); {level} that Level, the _plain form when the
     card cannot name the ground's row. The card's Next ground row names where to go. */
  end_outgrown: 'Cleared',
  end_boss_down: '{boss} was defeated.',
  end_outgrown_plain: 'Ground outgrown',
  end_heals_out: 'Ran out of food',
  end_ammo_out: 'Ran out of ammo',
  end_runes_out: 'Ran out of runes',
  end_no_fight: 'No hits landed',
  /* the game designer's words (B-08, 2026-11-29): {min} the no-kill span, src/data/hunt-sessions.js NO_KILL_END_MIN */
  end_no_kills: 'No kills in {min}m, so try an easier ground',
  end_gold_out: 'Gold Reserve Reached',
  /* ...said with the numbers that ended it (post-patch audit 2026-11-18 B3: "Gold reserve reached" beside Gold +2,679 gp, nothing said why).
     {spent} the store's supplies, {coins} the coins, both the hunt's own tally; {floor} the Gold reserve, the server's setting. Loot is not
     gold until it is sold, so it is not in the sum. The _floor form is for a card that has no tally to say it with.
     NO CAUSE IS CLAIMED (post-140 audit C9: "the coins brought in 14,325 gp, so your gold fell to your 20,000 gp reserve" while the coins beat
     the supplies and the purse sat under a reserve raised mid-hunt). What the server did is the rule: it sells no store supply that would
     leave the purse under the reserve. It keeps no purse at the stop, so none is said. */
  end_gold_out_why: 'Gold Reserve of {floor} reached. Supplies cost {spent} and monsters dropped {coins}.',
  end_gold_out_floor: 'Gold Reserve of {floor} reached. Supply purchases stopped.',
  /* A RESERVE OF 0 IS NO RESERVE (QA pass 11 F6: "Gold reserve reached (0 gp) · Tip: lower the gold reserve"): the purse ran out */
  /* the end card's Bless, asked once when it costs gold (the Shop's Services asks the same) */
  bless_ask: 'Bless {name} for {price}? The Blessing is consumed on death.',
  end_gold_gone_why: 'You ran out of gold. Supplies cost {spent} and monsters dropped {coins}.',
  end_gold_gone_floor: 'You ran out of gold, so you stopped buying supplies.',
  /* the bag's last space taken with Storage full too (2580-hunt-loot-to-storage.sql; the hunt ends bag_full): the card's Expand link sits beside it */
  end_bag_full: 'Bag and Storage full',
  end_rule: 'Stop rule met',
  end_stamina: 'Ran out of stamina',
  end_hours: 'Hunt Duration reached',
  /* a training session's own limits (src/data/hunt-sessions.js END_ORDER gold_reserve, target_level) */
  end_gold_reserve: 'Gold Reserve reached',
  end_target_level: 'Target Level reached',
  end_boss_time: 'Time ran out',
  end_floor_time: 'Floor time ran out',
  end_left: 'Left the hunt',
  /* the world boss's event sent the hunt home (src/session/world-boss-sections.js) */
  end_event: 'Event ended',
  /* a leave its party's leader made (1124-removed-by.sql: the server names that hero) */
  end_removed: 'Removed by {name}',
  end_changed: 'Moved to another hunt',
  end_server: 'The game had to stop this hunt. You keep everything you earned.',
  end_plain: 'Hunt ended',
  /* the server forfeited the hunt's last window (six refused in a row) */
  forfeit_server: 'The game had to stop this hunt. The last few minutes didn\'t count.',
  forfeit_left: 'You left the hunt. The last few minutes didn\'t count.',
  forfeit_removed: '{name} removed you from the hunt. The last few minutes didn\'t count.',
  stamina_now: '{why}. Stamina now: {left}. It recovers 1h every hour.',
  /* Hunt again, off for a party member */
  again_elsewhere: 'Your party is hunting somewhere else.',
  again_leader: 'Your party leader picks the hunt.',
  again_alone: 'Go alone',
  /* ...and off on a ground this hero has outgrown (the server refuses it: 2027-05-28-cellar-outgrown.sql) */
  /* Hunt again off, beside it: why (a hero at a job, src/shell/job-words.js) */
  again_off: '{why}',
  again_outgrown: 'You outgrew this ground.',
  /* a called boss room's, whole: its one door is the ground's page */
  again_unsaved: 'This hunt\'s settings weren\'t saved.',
  again_call: 'To fight again, open {ground} in Hunts and press Call out.',
  /* THE NEW INTERFACE (?ui=iron, UI overhaul lane 3: src/shell/windows/hunt-summary-iron.js, away-iron.js) */
  ir_title: 'Hunt Report',
  ir_result: 'Hunt Result',
  ir_fig_xp: 'XP Gained',
  ir_fig_gold: 'Net Profit',
  ir_xp: '{amount} XP',
  ir_xp_h: '{amount} XP/h',
  rp_party_xp_h: '{amount} Party XP/h',
  ir_coins: 'Gold Collected +{gold}',
  ir_supplies: 'Supply Cost {gold}',
  ir_level_up: 'Level Up',
  ir_level: 'Level {from} → {to}',
  /* the report's stage (src/shell/windows/report-stage.js, src/shell/rare-square.js): unopened Rares, the opened one, the heroes under it */
  rr_break: 'Break Seal',
  rr_rule: 'Cannot be equipped, sold or listed until opened. Takes no inventory space.',
  rp_seals_none: 'Seals hold Rare or better equipment.',
  rp_seals_what: 'Seals hold Rare or better equipment. Open one, then equip it.',
  rr_auto: 'Auto-Open Seals',
  rr_auto_tip: 'Opens each Rare Seal as it drops, and any still sealed.',
  rr_opening: 'Opening',
  rr_worn: 'Equipped',
  rr_empty: 'Empty',
  /* the approved report's own groups, presses and rows (src/shell/windows/report-side.js) */
  rp_done: 'Hunt Complete',
  rp_depth: 'Depth {depth}',
  rp_levels: { one: '1 Level Gained', other: '{count} Levels Gained' },
  rp_party_levels: { one: '1 Party Level Gained', other: '{count} Party Levels Gained' },
  rp_gold_h: '{gold}/h',
  rp_kills_h: '{amount} kills/h',
  rp_seals: 'Seals',
  /* {rarity} is item.rarity_* */
  rp_seal: { one: '{rarity} Seal', other: '{rarity} Seal ×{n}' },
  rp_drops: { one: '{rarity} Drop', other: '{rarity} Drops ×{n}' },
  rp_found_now: 'Found This Hunt',
  rp_found_before: 'From Earlier Hunts',
  rp_slain: '{name} was slain by {monster}.',
  rp_died: '{name} was slain.',
  rp_xp_lost: 'XP Lost',
  rp_returned: 'Returned to Hunt',
  rp_returned_after: 'After {time}',
  rp_blessing_used: 'Used, {xp} XP Saved',
  rp_loot: 'Loot Kept',
  rp_gone: 'No longer in the inventory',
  rp_listed: 'Listed on the Market',
  rp_held: 'Held by {name}',
  rp_highlights: 'Hunt Highlights',
  /* Hunt Highlights: a creature this hero had never killed before, and the hunt that beat the hero's best (the hero named where the party has several) */
  rp_vs_xp: 'XP/h vs. Last Hunt',
  rp_vs_net: 'Profit/h vs. Last Hunt',
  rp_last_hunt: 'Last Hunt Here',
  rp_first: 'First Kill',
  rp_best_by: 'Personal Best ({name})',
  /* one hero's part of the party's damage, healing or damage taken */
  rp_share: '{pct}% of Party',
  rp_standing: '{side} Standing',
  rp_spare_for: 'Sell Spare Gear for {total}',
  rp_next: 'Next Seal',
  /* the foot under the new UI: Hunt Again's one name, and why it waits; a Rare put on in a hunt goes on at the next save */
  rp_again: 'Hunt Again',
  rp_start_next: 'Start Next Hunt',
  rp_coming: 'Party Returning to Town',
  rp_tired: 'No Stamina Remaining',
  rr_coming: 'Equipping',
  rr_coming_in: 'Equips in {time}',
  rp_all_kind: 'Open All {rarity} ({count})',
  rp_all: 'Open All ({count})',
  rp_tab_res: 'Hunt Results',
  rp_in_town: 'Deposit in Town',
  rp_cache: 'Choose 1 of {count} Rewards',
  rp_effect: 'Signature Effect',
  rp_more: '{count} More',
  rp_to_next: '{pct}% to Level {level}',
  rr_all_accuracy: 'All Accuracy',
  rr_all_damage: 'All Damage',
  rr_gained: 'New',
  rr_lost: 'Lost',
  rr_item_level: 'Item Level',
  rr_req: 'Required Level',
  rr_ground: 'Found In',
  rr_from: 'Dropped By',
  rr_odds: 'Drop Chance',
  rr_new_trait: 'New Trait',
  rr_new_signature: 'New Signature Item',
  rr_level: 'Level',
  rr_from_to: '{from} → {to}',
  rr_xp: 'XP Gained',
  rr_gold: 'Net Profit',
  /* the hero whose roll found the moment's Rare (trait_pieces.found_slot), a label beside the name */
  ir_found_by: 'Found By',
});
