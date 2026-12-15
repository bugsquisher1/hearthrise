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
  live_when: 'In progress, started {time}',
  live_row: 'In progress',
  town_head: 'Back in town',
  done: 'Done',
  /* The one press of each row: the glossary's words (src/data/text/controls.js: Equip, Sell, Deposit); Bless is the Services tab's own word. */
  bless: 'Bless',
  /* Equip: what Equip upgrades would put on (src/shell/upgrade-plan.js), its words under the count. */
  equip_n: { one: 'Equip 1 better piece', other: 'Equip {count} better pieces' },
  /* THE SLOTS LEFT TO THE PLAYER (back-in-town.js `choose`): pieces that trade off, never picked for them; the press opens the bag */
  choose_n: { one: 'Choose 1 piece', other: 'Choose {count} pieces' },
  choose: 'Choose',
  /* THE SIDEGRADES IN THE BAG (back-in-town.js `side`, loot-for.js sidegradesOf): a cut that trades with the worn piece, the player's call; the
     press opens the bag, as Choose's does. {names} each piece with its trade */
  side_n: { one: 'Compare 1 sidegrade', other: 'Compare {count} sidegrades' },
  side_piece: '{name}: {trade}',
  /* Sell: every stack the loot plan marks Sell, and the junk no plan holds (balance program L03), at the shop's bids. All junk, it says so. */
  sell_n: { one: 'Sell 1 stack for {total}', other: 'Sell {count} stacks for {total}' },
  sell_junk: 'Sell junk for {total}',
  /* SELL SPARE GEAR (src/shell/loot-for.js spareOf): outgrown pieces no hero takes, never a sidegrade, a piece a hero grows into or a Rare */
  spare_n: { one: 'Sell 1 spare piece for {total}', other: 'Sell {count} spare pieces for {total}' },
  spare_words: 'Outgrown: {names}',
  /* where a supply the hunt used came from, under its name (windows/hunt-summary-lines.js) */
  from_store: 'from the store',
  from_bag: 'from the bag',
  /* WHO A FIND IS FOR, under its name in Top loot (loot-for.js lootForWords) */
  for_upgrade: 'Upgrade for {name}',
  for_side: 'Sidegrade for {name}',
  for_side_trade: 'Sidegrade for {name} · {trade}',
  for_later: '{name} grows into it',
  sell_words: 'Marked Sell: {names}',
  /* Always sell these (L03): after that sale, the junk it sold with no plan, its plan set to Sell in one press. {names} the items */
  always: 'Always sell these',
  always_words: 'Set Sell on {names}',
  always_verb: 'Always sell',
  always_busy: 'Saving the plan…',
  always_done: { one: '1 item marked Sell', other: '{count} items marked Sell' },
  /* Deposit: every stack the loot plan marks Deposit, with its worth when the shop bids on any of it. */
  deposit_n: { one: 'Deposit 1 stack', other: 'Deposit {count} stacks' },
  deposit_worth: { one: 'Deposit 1 stack worth {worth}', other: 'Deposit {count} stacks worth {worth}' },
  deposit_words: { one: 'Marked Deposit: {names}, frees 1 bag space', other: 'Marked Deposit: {names}, frees {count} bag spaces' },
  /* Bless: the Blessings not on, each at the price the server quotes now. */
  bless_n: 'Bless {names}',
  /* ...one Blessing (lane/level-costs, 2026-11-22): the row's title is its state, its press is Bless */
  bless_none: 'Not blessed',
  bless_on: 'Blessed',
  /* what a Blessing does (L03, retention R6): {pct} the cut with every tier on, the server's top tier */
  bless_does: 'Death XP loss −{pct} · Used up on death',
  bless_free: 'Free until Level {level}',
  bless_cost: 'Cost: {total}',
  /* THE NEXT BUY (src/shell/next-buy.js; audit 2026-11-15 F12/F20: a million gold by Level 50 and the card said nothing): the one most
     useful thing the purse covers, its press opening where it is bought. {gains}: what the piece adds ("+1 Defense"); {pct}: the next rung's total. */
  /* every buy is {what}, a name and its price, so the Shop's Saving for row (shop.goal_save) names the same thing (designer 2026-12-11, lane/gold-economy) */
  buy_next: 'Next buy: {what}',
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
  name_dummy: 'House dummy skill',
  buy_dummy_words: 'Train at home, no hourly fee',
  name_room: '{room} upgrade',
  buy_room_words: 'Next: {rung}',
  /* the coach card's step as a press (src/data/hunt-tutorial.js nextActionOf): its action, never what happened (QA pass 9: "Next: Better gear found") */
  coach_next: 'Next: {action}',
  /* THE WHOLE SHELF (balance program L03): every other gold buy, each a label. {name} the server's name for the deed or the chest */
  buy_deed_words: 'Opens {rooms}',
  /* the deed the purse covers, its materials not in hand: {items} "Copper Ore 20 and Normal Log 30" */
  buy_deed_needs: 'Needs {items}',
  buy_chest_words: { one: '+1 Storage space', other: '+{count} Storage spaces' },
  name_bag: 'Bag space',
  buy_bag_words: { one: '+1 bag space', other: '+{count} bag spaces' },
  name_refill: 'Hunting block',
  /* THE LATE SHELF (designer 2026-12-11, lane/gold-economy): the hero's next weapon glow, the hall's next work, the Key Ring (a key in the bag) */
  name_glow: 'Weapon glow',
  glow_words: 'Cosmetic · Shows on any weapon',
  name_work: 'Hall work',
  work_words: 'Changes how your hall looks in town',
  name_ring: 'Key Ring',
  ring_words: 'Keys off the bag',
  buy_refill_words: '+{time} of stamina',
  /* ...and a buy the purse does not cover yet: the nearest, with what it still needs ({short}: the server's price less the server's purse) */
  buy_need: 'Need {short} more',
  /* THE NEXT GROUND (src/shell/hunt-list.js nextGroundFrom; audit 2026-11-18 A12: Hunt again kept a hero in the Mill Cellar all night after Level 5):
     the Hunts list's Recommended ground when it is a step up from the one just hunted. {band} its Levels, {levels} the hero's (or the party's) */
  ground_up: 'Next ground: {ground}',
  ground_up_words: '{band}, recommended for {levels}',
  /* ...and after a ground outgrown, the card's gold press (audit 2026-11-19 L2), on the summary's foot and the away card: it opens that ground in Hunts */
  go_ground: 'Go to {ground}',
  /* A GROUND OUTGROWN WITH THE RECRUITS READY (designer D-1, the Path's first_level_5; Tyler RD-Q6 a): the line, its press, and the next ground as
     the second press. {name} the hero, {ground} the ground outgrown, {count} the recruits, {level} the Level they arrive at */
  party_line: { one: '{name}: {ground} outgrown · {count} recruit ready (Level {level}) · Sewer: party recommended',
    other: '{name}: {ground} outgrown · {count} recruits ready (Level {level}) · Sewer: party recommended' },
  party_title: { one: '{count} recruit ready', other: '{count} recruits ready' },
  party_go: 'Recruit your party',
  /* ...never "Go on alone" (blind newcomer audit v0.3.10): every account hunts as a four, so the row is the hero hunting on before its recruits */
  alone_to: 'Hunt on at {ground}',
  /* ...its press: the card closes and the hero stands in town, where the coach walks the town steps to that ground (back-in-town.js `town`) */
  alone_go: 'Go',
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
  equipping: 'Putting it on…',
  equipped: { one: 'Equipped 1 piece', other: 'Equipped {count} pieces' },
  /* A RARE FOUND (QA pass 18 P2-5: a Trait piece sat as one icon in the bag and nothing told it): its row under Top loot, the standing
     ("Rare") over its name and Traits, what each Trait does under it; a mate's find in the same party hunt names who found it. */
  rare_by: '{standing} · {name}',

  /* WHY THE HUNT ENDED (src/hunt-view/summary-model.js END_WORDS, one per END_ORDER name): labels on the end card. */
  end_died: 'Died',
  /* a death in a mode that takes nothing for one (the Burning Tower spits you out: session-modes.js deathLossPm 0) */
  end_spat: 'Knocked out, no XP lost',
  died_in: '{name} died in {ground}',
  /* a boss down, under Top loot: this hero's bag took nothing, and what another hero of the party took ("Ida: 1 Rat Tail") */
  no_find: 'No find for {name}',
  mate_loot: '{name}: {items}',
  ended_in: '{name}’s hunt in {ground} has ended · {why}',
  /* ONE PARTY, ONE END LINE (src/shell/party-end-lines.js partyEndFold): every own hero of the party, one line */
  party_ended: 'Party ended: {why}',
  /* A PARTY HUNT'S CARD NAMES THE WHOLE PARTY (src/shell/party-result.js): its head and columns */
  party_head: 'Party',
  party_col_hero: 'Hero',
  party_col_level: 'Level',
  party_col_xp: 'Level XP',
  party_col_gold: 'Gold',
  /* a run ground's column (qa-mid-1211 e): where each hero's own run ended, or that it still runs */
  party_col_floor: 'Floor',
  party_col_room: 'Room',
  party_climbing: 'Climbing',
  party_descending: 'Descending',
  /* a boss room on Careful or Steady turned the party back (BR-1), with the server's report: {name} the hero, {pct} its health, {monster} what struck */
  end_fell_back: 'Fell back',
  end_fell_at: 'Fell back, {name} at {pct}% ({monster})',
  end_boss_felled: 'Boss defeated, new title earned',
  end_party_member_died: 'Party member died',
  end_party_member_left: 'Party member left',
  /* the ground's hunt ends at a Level (src/data/hunt-grounds.js endsAtLevel: the Mill Cellar's 5); {level} that Level, the _plain form when the
     card cannot name the ground's row. The card's Next ground row names where to go. */
  end_outgrown: 'Ground outgrown at Level {level}',
  end_outgrown_plain: 'Ground outgrown',
  end_heals_out: 'Out of healing supplies',
  end_ammo_out: 'Out of ammunition',
  end_runes_out: 'Out of runes',
  end_no_fight: 'No hits landed',
  /* the game designer's words (B-08, 2026-11-29): {min} the no-kill span, src/data/hunt-sessions.js NO_KILL_END_MIN */
  end_no_kills: 'No kills: {min} min · Try an easier ground',
  end_gold_out: 'Gold reserve reached',
  /* ...said with the numbers that ended it (post-patch audit 2026-11-18 B3: "Gold reserve reached" beside Gold +2,679 gp, nothing said why).
     {spent} the store's supplies, {coins} the coins, both the hunt's own tally; {floor} the Gold reserve, the server's setting. Loot is not
     gold until it is sold, so it is not in the sum. The _floor form is for a card that has no tally to say it with.
     NO CAUSE IS CLAIMED (post-140 audit C9: "the coins brought in 14,325 gp, so your gold fell to your 20,000 gp reserve" while the coins beat
     the supplies and the purse sat under a reserve raised mid-hunt). What the server did is the rule: it sells no store supply that would
     leave the purse under the reserve. It keeps no purse at the stop, so none is said. */
  end_gold_out_why: 'Gold reserve reached ({floor}) · Supplies {spent} · Coins {coins}',
  end_gold_out_floor: 'Gold reserve reached ({floor}) · No more store supplies',
  /* A RESERVE OF 0 IS NO RESERVE (QA pass 11 F6: "Gold reserve reached (0 gp) · Tip: lower the gold reserve"): the purse ran out */
  /* the end card's Bless, asked once when it costs gold (the Shop's Services asks the same) */
  bless_ask: 'Bless for {price}? · Used up on death',
  end_gold_gone_why: 'Out of gold · Coins {coins} · Supplies {spent}',
  end_gold_gone_floor: 'Out of gold · No more store supplies',
  /* the bag's last space taken (src/core/member.js addItem; the hunt ends bag_full): the card's Expand link sits beside it */
  end_bag_full: 'Bag full',
  end_rule: 'Stop rule met',
  end_stamina: 'Out of stamina · Stamina refills 1 h per hour',
  end_hours: 'Time limit reached',
  end_boss_time: 'Time ran out',
  end_floor_time: 'Floor time ran out',
  end_left: 'Left the hunt',
  /* a leave its party's leader made (1124-removed-by.sql: the server names that hero) */
  end_removed: 'Removed by {name}',
  end_changed: 'Moved to another hunt',
  end_server: 'Ended by the server',
  end_plain: 'Hunt ended',
  /* the server forfeited the hunt's last window (six refused in a row) */
  forfeit_server: 'Stopped by the server · Last minutes not counted',
  forfeit_left: 'Left the hunt · Last minutes not counted',
  forfeit_removed: 'Removed by {name} · Last minutes not counted',
  stamina_now: '{why} · Stamina: {left}',
  /* Hunt again, off for a party member */
  again_elsewhere: 'Party hunting elsewhere',
  again_leader: 'Party leader picks the hunt',
  again_alone: 'Go alone',
  /* ...and off on a ground this hero has outgrown (the server refuses it: 2027-05-28-cellar-outgrown.sql) */
  /* Hunt again off, beside it: why (a hero at a job, src/shell/job-words.js) */
  again_off: 'Hunt again off: {why}',
  again_outgrown: 'Ground outgrown',
  /* a called boss room's, whole: its one door is the ground's page */
  again_unsaved: 'Hunt settings not saved',
  again_call: 'Fight again: {ground} → Call out',
});
