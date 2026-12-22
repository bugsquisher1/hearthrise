# Functional parity audit: live game vs Hearth Ironwork prototypes

Tyler's point 5. Every player-facing feature, control, number and setting in the live client, read from the code, mapped to the prototypes. Written Dec 20 by the game UX designer for the refinement pass. Nothing in src/ changed.

How to read it. "Live" names the file the feature lives in today (paths under `src/`). "Prototype" names the H-file that draws it, or a dash. The prototypes are H-hunt, H-inventory (with -full and -states), H-party, H-hero, H-talents, H-return, H-work and H-map. Eight screens were drawn. The live game has about 60 windows and panes, so most of the game is NOT YET DRAWN. That is a statement about the prototype set, not a verdict that a feature was cut. Gameplay questions raised here are filed in GAMEPLAY-LEDGER.md.

Status words: Kept, Relocated (to where), Hidden (behind what), Simplified, Renamed, Combined, Removed (drawn screen with the feature gone), Introduced (new in the prototype), Mechanically altered (the drawing implies different rules), NOT YET DRAWN (no prototype covers it).

## In-flight lanes folded in (Dec 21)

Tyler asked that the overhaul take in every change other threads are building. Each lane's player-visible changes have a row, a screen and a status in three tables: INFLIGHT-hunt.md (ammo-clear, hunt-bar-redesign, rat-king-call-low, playtest-loop hunt text), INFLIGHT-items.md (inventory-redesign, item-tip-uses, upgrade-compare, ammo socket, caches and cache picks, Give to hero), INFLIGHT-town.md (one-window, chat-redesign, market-wanted, book-party-xp, playtest-loop Work and Return, caches on the Return card). Where a lane and a prototype proposal disagree, the drawing follows the lane and the table names the conflict.

## Ranked gaps that matter to advanced players

These are Removed, Hidden or NOT YET DRAWN rows, plus the Mechanically altered ones, ranked by how much optimization depth a veteran would lose if the next round shipped as drawn.

| Rank | Gap | Status | Why it matters |
|---|---|---|---|
| 1 | The 20-slot priority bar with up to 3 conditions per slot, ignored monsters, rune supply rules and Configure action | Mechanically altered / NOT YET DRAWN | The core optimization tool. H-hunt shows 7 ability sockets plus separate Food and Drink sockets, so food and spells no longer share one priority order. Configure action, the condition builder, Earlier/Later, Carry in and the cost tables are not drawn anywhere. |
| 2 | Fighting style (Offensive, Balanced, Defensive) per hero | Removed | H-hunt's "Stance" switch shows Careful/Steady/Bold, which is Risk. The real per-hero damage stance is gone from every drawn screen. |
| 3 | Target modes (5) and First target per ground | Simplified / Removed | Live has Nearest, Lowest HP, Highest HP %, Strongest, Follow the leader, plus a First target monster per ground. Prototypes show two (Nearest, Weakest) and no First target. |
| 4 | Hunt analyzer tabs (Training, Taken, Dealt), the party view and the premium rows | Hidden behind "Full report", not drawn | The "This hunt" slip shows party XP/h and gp/h only. Damage taken by monster and type, damage dealt by attack, training XP by skill, supplies own vs store and profit per hour have no drawn home. |
| 5 | Hunt prep (setups: save, use, rename, delete, Use equipped, Basic setup, Sort, Clear) and Go as | NOT YET DRAWN | Setups are how a veteran swaps a whole loadout in one press. H-party absorbs the ground and stance but has no setup picker, and the P key now opens Party. |
| 6 | Hunt summary end card and the Hunt report (risk block, rules block, cause line, death explanation, Back in town steps) | Hidden behind "Full report" / "Hunt summary", not drawn | The rules block (which slot fired, how often, its share, which never fired and why) is the feedback loop for tuning the bar. |
| 7 | Party rules: "If one runs out" (rest hunt on / all come home), Who holds the pack (Take turns / One tank holds), Lead pin, Kick, Disband, Invites | NOT YET DRAWN (H-party draws only Invite and Leave party) | Multi-hero and mixed parties depend on these. |
| 8 | Heroes window (command centre: every open hero, readiness, bag worth, alerts, Show, Rename) and the character strip with Play for unopened heroes | NOT YET DRAWN / Relocated in part to the party plate | The only screen that shows all four heroes' state at once outside a party. |
| 9 | Loot plan per item (Keep, Deposit, Sell, Don't pick up), This hunt tab, Copy loot plan from another hero | NOT YET DRAWN | Dispatch loot is drawn, but the plan it runs is not, so "Dispatch loot and hunt again" has nothing visible to obey. |
| 10 | When the hunt ends (itinerary), Keep going, Wear upgrades, Hunt here next, Carry on plan per hero | Mechanically altered (Return card) / NOT YET DRAWN | H-return replaces Carry on (server plan per hero, from Storage before the store) with "Dispatch loot and hunt again". |
| 11 | Gold to keep (gold floor) | NOT YET DRAWN | Decides when supplies stop being bought and the hunt ends. No drawn control. |
| 12 | Depth is automatic, Risk drives it | Mechanically altered | H-party and H-map draw Depth 1 to 4 as a pick and invent "Depth 4 opens at your next den kill". |
| 13 | Stamina "+" (buy a hunting block) and the "Blocks to buy daily" rule | Removed from the HUD, NOT YET DRAWN elsewhere | A money surface the HUD exposes today. |
| 14 | Inventory Advanced view (active effects, worn set, imbuements), Imbue, Reroll Trait, Carry over, Give to friend, Key Ring | NOT YET DRAWN | The endgame gear loop lives here. |
| 15 | Combat log tab with filters | Removed from the drawn chat | The chat strip shows All/Party/Trade/Clan. Combat, System and whispers are gone. |
| 16 | Monster facts page (the in-game bestiary entry) and the Character sheet's bestiary and XP-bonus blocks | NOT YET DRAWN | Tyler ruled every monster stat visible (2026-11-09). |
| 17 | Market (all five tabs), Shop (Buy, Sell, Services incl. Blessings, Temper, Wardrobe), Storage window | NOT YET DRAWN | Supplies, Blessings and selling all route through these. |
| 18 | Boss Call out, keyed halls, Burning Tower, Catacombs, Training yard, Tally | NOT YET DRAWN | Every non-ground hunt mode. |

## A. Hunting HUD and combat configuration

| # | Live feature | Live | Prototype | Status | Note |
|---|---|---|---|---|---|
| A1 | Action bar, 2 rows x 10 slots, slot order is priority | shell/widgets/action-bar.js, data/hunt-hud.js | H-hunt | Mechanically altered | 7 numbered ability sockets plus Food, Drink and Charm sockets. Count drops from 20 to 9 and food/drink leave the shared order. |
| A2 | Slots 1-5 and 11-15 left of the hub, 6-10 and 16-20 right | widgets/action-bar.js | H-hunt | Removed | One row only. |
| A3 | Spells, food, drink and ammo in any slot | action-bar.js, configure-action.js | H-hunt | Mechanically altered | Food and Drink become fixed sockets with a "1" priority badge. |
| A4 | Slot count badge (what the bag holds, server number) | action-bar.js | H-hunt | Kept | On Food and Drink sockets. |
| A5 | Strike-through when unusable or out with no store | action-bar.js | H-hunt | Simplified | One socket drawn locked (Gash). No reason shown. |
| A6 | "2+" glyph when a condition wants more monsters or heroes | slot-waits.js | - | NOT YET DRAWN | |
| A7 | "!" when an earlier slot always wins | action-facts.js conflictsOf | - | NOT YET DRAWN | |
| A8 | Empty slot "+" opens Configure action | action-bar.js | H-hunt | Simplified | An empty socket 7 is drawn dim, no "+". |
| A9 | Drag a slot onto another to move it, drop a bag stack on a slot | action-bar.js, bar-assign.js | - | NOT YET DRAWN | |
| A10 | Slot tooltip: why it waits, cost line, numbers, cooldown, When line, conflict | action-facts.js hoverLines | - | NOT YET DRAWN | |
| A11 | Cooldown number on a socket | - | H-hunt | Introduced | Live bar shows no countdown. Display-only, needs the server clock. |
| A12 | Keyboard number on a socket (1-7) | - | H-hunt | Introduced | Slots are configuration in an idle game, never cast buttons. A key label implies a press. |
| A13 | Configure action window: tabs Spells, Food & drink, Ammo | windows/configure-action.js | - | NOT YET DRAWN | |
| A14 | Slot sentence: "Eat [item] when [metric] [op] [value]" | configure-action.js | - | NOT YET DRAWN | |
| A15 | Up to 3 conditions per slot, all must match | data/condition-metrics.js MAX_CONDITIONS | - | NOT YET DRAWN | |
| A16 | 19 condition metrics (my HP, my mana, ally HP/mana, allies below, enemies in area, party HP, enemy casting, in fight, target weak, target resists, target is boss, item quantity, effect missing, target HP, target Marked, target winding up, target stacks, last move) | condition-metrics.js | - | NOT YET DRAWN | |
| A17 | Ignored monsters per slot, up to 8 | condition-metrics.js MAX_IGNORED | - | NOT YET DRAWN | |
| A18 | Earlier / Later (move a slot) | configure-action.js | - | NOT YET DRAWN | |
| A19 | Cost table per tab, sorted cheapest per point, with compare and waste lines | action-table.js | - | NOT YET DRAWN | |
| A20 | Heal warning against the hunt's hardest blow | action-facts.js healWarning | - | NOT YET DRAWN | |
| A21 | Rune supply: carried runes, then buy from rune shop or leave the hunt | configure-runes.js, rune-supply.js | - | NOT YET DRAWN | |
| A22 | Carry N into this hunt from the bag (mid-hunt) | carry-in.js | - | NOT YET DRAWN | |
| A23 | Empty slot, Cancel, Save (one intent) | configure-action.js | - | NOT YET DRAWN | |
| A24 | Shared cooldown and "blocked by slot N" warnings | data/text/bar.js | - | NOT YET DRAWN | |
| A25 | Vitals hub: Level medallion with XP ring and "XP n%" | widgets/vitals-hub.js | H-hunt | Kept | "6, 64% to Level 7" on the bar. |
| A26 | HP and mana arcs with readouts and regen per second | vitals-hub.js | H-hunt | Relocated | HP to the party rows. Mana and regen readouts are not drawn. |
| A27 | Stamina left under the ring | vitals-hub.js | H-hunt | Relocated | To the place banner as "Hunting left today". |
| A28 | Stamina "+" buys a hunting block (quote, ask, buy, party block) | widgets/stamina-buy.js | - | Removed | Not on any drawn HUD. |
| A29 | Food socket in the hub (count, store price, cook link) | vitals-hub.js | H-hunt | Combined | Merged into the bar's Food socket. |
| A30 | Charm socket (always empty, no charm system yet) | vitals-hub.js | H-hunt | Mechanically altered | Drawn holding Alpha Fang, a material. Implies a charm item mechanic that does not exist. |
| A31 | Setup name on the bar, press to rename inline | action-bar.js, inline-name.js | - | Removed | |
| A32 | Hunt prep door beside the setup name | action-bar.js | - | Removed | |
| A33 | Target select (Nearest, Lowest HP, Highest HP %, Strongest, Follow the leader) | settings-intent.js, data/rule-subjects.js | H-hunt | Simplified | Two choices, Nearest and Weakest. "Weakest" renames "Lowest HP". |
| A34 | First target per ground (None or a monster kind) | widgets/first-target.js | - | Removed | |
| A35 | Fighting style: Offensive, Balanced, Defensive (+10/+10, 0, -10/-15 %) | settings-intent.js stanceButtonsHtml | H-hunt | Removed | The "Stance" switch drawn is Risk. |
| A36 | Chase On/Off | settings-intent.js | H-hunt | Kept | |
| A37 | Distance stepper 1 to 8 tiles | settings-intent.js | H-hunt | Kept | |
| A38 | Fight tips per control (chase melee/ranged/away/hold, distance warnings) | widgets/fight-tips.js | - | NOT YET DRAWN | |
| A39 | More fight settings: gold to keep, effects door | action-bar.js | - | Removed | |
| A40 | Controls show only server-confirmed values and go off while pending | settings-intent.js | - | NOT YET DRAWN | Behavior rule, must survive. |
| A41 | Hunt top bar: session clock | widgets/hunt-topbar.js | H-hunt | Relocated | "42 minutes in" on the This hunt slip. |
| A42 | Hunt top bar: Hunt analyzer toggle | hunt-topbar.js | H-hunt | Renamed | "Full report", key A. |
| A43 | Hunt top bar: Summary | hunt-topbar.js | H-hunt | Combined | Folded into Full report. |
| A44 | Leave hunt with countdown ("Leaving in N s") and Backspace twice | hunt-topbar.js, data/hunt-hud.js | H-hunt | Kept | End of the tactics row, confirms. Countdown states not drawn. |
| A45 | Depth progress and Risk line ("Risk Steady · Depth 3 of 20") | hunt-topbar.js | H-hunt | Simplified | Place banner shows "Depth 3" without the total or Risk. |
| A46 | "Ends at Level N" steps on the top bar | data/text/hud.js steps_level | - | NOT YET DRAWN | |
| A47 | Tamsin task line on the top bar | hud.js task_line | - | NOT YET DRAWN | |
| A48 | Party panel: HP and mana per seat | widgets/party-panel.js | H-hunt | Kept | Mana bar not drawn on rows. |
| A49 | Party panel: DPS / total and HPS / total | party-panel.js | H-hunt | Simplified | "38 a second" or "heals 29" per row, no totals. |
| A50 | Party panel: Eating, Drinking, Targeted, Away (seat kept N min), In town | party-panel.js | H-hunt | Simplified | "holding 5" and "2 juice left, then no mana" stand in. |
| A51 | Per-hero supply counts on party rows (food, drink, arrows) | - | H-hunt | Introduced | From direction C. Must read the server's carried counts. |
| A52 | "Supplies last 2 h 10 m" on the place banner | analyzer an_lasts (per item) | H-hunt | Relocated | From the analyzer's supplies list to the banner, as a party figure. Server must send it. |
| A53 | Party panel: Leave, Kick, Disband | party-panel.js | - | NOT YET DRAWN | |
| A54 | Who holds the pack (Take turns / One tank holds, tank pick, lap lines) | widgets/party-hold.js | - | NOT YET DRAWN | |
| A55 | If one runs out (The rest hunt on / All come home) | widgets/party-leave.js | - | NOT YET DRAWN | |
| A56 | Follow {name} (distance follow of the leader) | data/text/widgets.js follow | - | NOT YET DRAWN | |
| A57 | Boss bar | widgets/boss-bar.js | - | NOT YET DRAWN | |
| A58 | Live events widget | widgets/event-plate.js | - | NOT YET DRAWN | |
| A59 | Tally HUD (kills counted for Tamsin's tasks) | widgets/tally-hud.js | - | NOT YET DRAWN | |
| A60 | Players online line with breakdown (hunting, tower, gathering, crafting, training, Hearth, town) | widgets/online.js | - | Removed | Not on drawn HUDs. |
| A61 | Small chat (last two lines) | widgets/chat-peek.js | H-hunt | Kept | Bottom-left chat strip. |
| A62 | Alert lines widget (one line, one button, close) | widgets/alerts.js | - | NOT YET DRAWN | |
| A63 | Place banner pinned top centre | - | all H | Introduced | Presentation. |
| A64 | Written hunt log slip ("This hunt"), with rare-drop compare and one action | - | H-hunt | Introduced | From direction B. Lines must come from server events. |
| A65 | Rare-drop compare and "Put it on Tamsin" from the HUD | - | H-hunt | Introduced | Equip is refused mid-hunt by the engine (gear-gate.js). See ledger. |
| A66 | Hero names, combat text floats, spell marks over the world | hunt-view/* | H-hunt | Kept | World renderer, not redrawn. |
| A67 | Death explanation in plain words | hunt-view/death-explain.js | - | NOT YET DRAWN | |
| A68 | Upgrade line "Equip upgrades" | widgets/upgrade-line.js | H-inventory | Kept | |
| A69 | HUD widgets draggable and foldable, per character | widget-move.js, hud-folds.js | - | NOT YET DRAWN | |

## B. Hunt analytics

| # | Live feature | Live | Prototype | Status | Note |
|---|---|---|---|---|---|
| B1 | Analyzer panel (basic for every hero) | widgets/analyzer.js | H-hunt | Simplified | Replaced by the This hunt slip: party XP an hour and gp an hour, plus the log. |
| B2 | This hero / Party view | analyzer.js | H-hunt | Simplified | Party only. |
| B3 | Tabs Session / Training / Taken / Dealt | analyzer.js | - | Hidden | Behind Full report, which is not drawn. |
| B4 | Totals: monsters killed, Level XP, coins, unsold loot value, supplies bought, profit | data/text/hud.js an_* | - | Hidden | Behind Full report. |
| B5 | Per hour: Level XP, coins and loot, supplies, profit | hud.js | H-hunt | Simplified | XP/h and gp/h only. "gp" is ambiguous between coins, loot value and profit. |
| B6 | Base Level XP per hour, no bonuses (premium) | hud.js an_raw_xp_h | - | Hidden | |
| B7 | Next level in (premium) | hud.js an_next | - | Hidden | H-hero shows "Level 7 in about 1 h 10 m at this hunt" on the Hero window. |
| B8 | Supplies used list (from bag, store total, own vs store, lasts about) | analyzer.js | H-hunt | Combined | Into the banner's one "Supplies last" figure. |
| B9 | Loot collected list | analyzer.js | H-hunt | Simplified | Log lines name some drops. |
| B10 | Training XP and per hour, by skill with next level (premium) | analyzer.js | - | Hidden | |
| B11 | Taken from each monster, by damage type (premium) | analyzer.js | - | Hidden | |
| B12 | Dealt by each attack, by damage type (premium) | analyzer.js | - | Hidden | |
| B13 | Per-hero rows in party view (XP/h, Profit/h, Coins+loot/h) | analyzer.js an_hero_* | - | Hidden | |
| B14 | "Rates after N min" wait line | analyzer.js | - | NOT YET DRAWN | |
| B15 | "More detail: premium" line | analyzer.js | - | NOT YET DRAWN | Premium split must stay. |
| B16 | Panel drag and fold | analyzer.js | H-hunt | Renamed | "Fold away". |
| B17 | Hunt summary card: duration, kills, XP, gold, loot value, balance per hour, top loot, supplies used, end reason | windows/hunt-summary.js | H-return | Hidden | Behind "Hunt summary" press. Not drawn. |
| B18 | Hunt again (same ground, set, limits, bag) | hunt-summary.js | H-return | Mechanically altered | "Dispatch loot and hunt again" chains two intents. |
| B19 | Hunt again, all four (own party) | carry-on.js | - | NOT YET DRAWN | |
| B20 | Summary history list (last N hunts per hero) | hunt-summary.js | H-map | Relocated | As "Your hunts here" per ground. The live list is display residue, not server history. See ledger. |
| B21 | Risk block: Safe / Close / Near death, lowest health with monster and blow, close calls, what ran out | shell/hunt-report.js | H-return | Simplified | "What happened" lines tell one fall back and the food running out. |
| B22 | Rules block: each slot fired, how often, share of damage or healing, never-fired and why, bar change line | hunt-report.js | - | NOT YET DRAWN | |
| B23 | Cause line ("Held Depth 12 of 20 on Steady. Fell back once...") | hunt-report.js causeLine | H-return | Kept | Close to the "at 2 h 41 m" line. |
| B24 | Back in town steps: Equip, Sidegrades, Sell (plan + junk), Spare pieces, Deposit, Always sell, Bless, Next buy, Next ground, Recruit | back-in-town.js, data/text/summary.js | - | NOT YET DRAWN | |
| B25 | Party table on the end card (hero, Level, Level XP, gold, floor/room) | summary.js party_* | H-return | Kept | Columns change. See ledger. |
| B26 | End reasons (24 kinds: died, knocked out, fell back, outgrown, food, ammo, runes, gold floor, bag full, stop rule, stamina, full time...) | summary.js end_* | H-return | Simplified | One reason drawn ("The food ran out"). |
| B27 | Forfeit lines (last minutes didn't count) | summary.js forfeit_* | - | NOT YET DRAWN | |
| B28 | Share card PNG for a rare find | share-card.js | - | NOT YET DRAWN | |
| B29 | Hunt bests per ground ("Best 16,200 Level XP/h") | hunt-detail.js | H-map | Kept | "XP an hour, your best". |
| B30 | Estimated XP and gold an hour for this company | hunt-detail.js, gold_estimate | H-map | Kept | Numbers are placeholders. |
| B31 | Death log with cost by Level and skill | character/deaths.js | H-hero | NOT YET DRAWN | Deaths tab exists in the tab row only. |

## C. Party and multi-character management

| # | Live feature | Live | Prototype | Status | Note |
|---|---|---|---|---|---|
| C1 | Character strip: one tab per open hero, HP/mana/stamina bars, doing, alert badge, press to view | app/character-strip.js | H-hunt | Relocated | To the party plate rows (left). Switching by row press is implied, not shown. |
| C2 | Strip shows unopened heroes with Play | character-strip.js | - | Removed | |
| C3 | Play-at-once limit line and Play cap popup | character-strip.js, windows/play-cap.js | - | NOT YET DRAWN | |
| C4 | Right-click a hero tab: player menu (Invite to party, etc.) | character-strip.js, context-menu.js | - | NOT YET DRAWN | |
| C5 | Heroes window (O): every open hero, readiness, bag worth, party, alerts, Show | windows/characters.js | - | NOT YET DRAWN | |
| C6 | Rename a hero (quote, confirm, moderated free rename) | characters.js | - | NOT YET DRAWN | |
| C7 | Recruits press (three heroes at Level 5, way pick, names) | windows/recruits-pane.js | - | NOT YET DRAWN | |
| C8 | Which alerts the hero on screen raises (prefs) | characters.js, alert-prefs.js | - | NOT YET DRAWN | |
| C9 | Party window (Y): Your party tab, every seat | windows/party-roster.js | H-party | Mechanically altered | H-party is a hunt planner (ground, depth, stance, per-hero target, supplies, Start hunting). Key moves from Y to P. |
| C10 | Party window: Invites tab (Join / Decline) | windows/party.js | - | Removed | |
| C11 | Invite (right-click a player or own hero) | party.js, menu-providers.js | H-party | Kept | "Invite" button. Who to invite is not shown. |
| C12 | Leave party / Disband (ask) | party-roster.js | H-party | Simplified | Leave party only. |
| C13 | Kick a seat (leader) | party-panel.js | - | Removed | |
| C14 | Lead pin / Let the front lead / hand lead to a friend | party-roster.js | - | Removed | |
| C15 | Bring {name} / Bring all (own heroes join at once) | hunt-go.js, hunt-detail.js | - | NOT YET DRAWN | |
| C16 | Invite all (split heroes into one party) | data/text/party.js split_* | - | NOT YET DRAWN | |
| C17 | Enter with party (leader) | hunts.js | H-party, H-map | Renamed | "Start hunting" / "Hunt here". |
| C18 | Join / Rejoin a party's hunt | hunts.js | - | NOT YET DRAWN | |
| C19 | Move party here / Bring party home / Restart on {stance} | data/text/hunts.js | - | NOT YET DRAWN | |
| C20 | Go without {names} / Wait (away seats) | hunts.js | - | NOT YET DRAWN | |
| C21 | Party warned / press again | hunts.js | - | NOT YET DRAWN | |
| C22 | Risk set by the leader for the party | hunt-list.js | H-party | Renamed | "Party stance". Live rule says never "stance" to a player. |
| C23 | Per-hero target in a party | settings-intent.js | H-party | Simplified | Nearest / Weakest per row. |
| C24 | Healer heal target choice ("Lowest / Tank first") | - | H-party, H-hero | Introduced | No such setting. Heal target is the ability's own rule (lowest-health ally, ward talent options). |
| C25 | Each hero pays for its own supplies | text/widgets.js | - | NOT YET DRAWN | |
| C26 | Per-hero "lasts" estimate for each supply | - | H-party | Introduced | "31 Salted Trout, lasts 2 h 10 m". Server must compute it. |
| C27 | Take 20 from Storage (one press restock) | prep.js withdraw_storage, hunt-go.js | H-party | Kept | Live offers "Withdraw N item" on Hunt prep and Before you go. Drawn as a one-press button on the party row. Check the amount rule in the ledger. |
| C28 | Hunt prep window (P): setups column, builder, 2x10 grid | windows/hunt-prep.js | - | NOT YET DRAWN | P key reassigned to Party. |
| C29 | Setups: New, Use, Use equipped, rename, Delete, count line, mid-hunt bar-only Use | hunt-prep/setups.js | - | NOT YET DRAWN | |
| C30 | Builder: Fights as, Basic setup, Sort, Clear, Save, Save and use, Load again | hunt-prep/builder.js | - | NOT YET DRAWN | |
| C31 | Ready to hunt? checklist per hero (weapon, ammo, bag, stamina, weak food) | text/prep.js ready_* | H-party | Combined | Into the headline "ready, but Maela has only 2 drinks". |
| C32 | Blessings line (on, of, cut %, next price) | prep.js blessings_* | - | NOT YET DRAWN | |
| C33 | Inspect another player's hero | windows/inspect.js | - | NOT YET DRAWN | |
| C34 | Party ended / seat ended lines ("The rest hunt on") | text/party.js | - | NOT YET DRAWN | |
| C35 | Bold pick warning ("can die here, no Blessing") | text/party.js bold_pick | - | NOT YET DRAWN | |

## D. Supplies

| # | Live feature | Live | Prototype | Status | Note |
|---|---|---|---|---|---|
| D1 | Food and drink from bag first, then the store at a per-use price | bar-draft.js storeOf, data/supply-basics.js | H-party | Simplified | Store use is never shown. Counts only. |
| D2 | Store rows: Salted Shrimp to Shark, Thin Turnip Juice to Emberfruit Cordial, plain arrows, plain runes | supply-basics.js | H-hunt, H-party | Kept | Real names used (Salted Trout, Thin Turnip Juice, Bronze Arrows). |
| D3 | Shop sells no supplies (Tyler 2026-10-20) | windows/shop.js | H-work | Mechanically altered | "The same 200 at the shop 640 gp" implies a shop price for juice. Use the store's per-use price. |
| D4 | Supply words: "Food: 20 Cooked Shrimp of yours, then Salted Shrimp from the store, 14 gp each" | hunt-go.js supplyWords | - | NOT YET DRAWN | |
| D5 | Weak food warning ("heals only N of your HP") | prep.js food_weak | - | NOT YET DRAWN | |
| D6 | Gold to keep, gold lasts about N h at the last hunt's spend | prep.js gold_* | - | NOT YET DRAWN | |
| D7 | Runes: carried runes, store rune per N casts, leave when out | configure-runes.js | - | NOT YET DRAWN | |
| D8 | Ammo: worn ammo first, then the store | text/bar.js note_loaded | H-party | Simplified | "140 Bronze Arrows, lasts 2 h". |
| D9 | Whetstones as an ammo-slot supply | supply-basics.js | - | NOT YET DRAWN | |
| D10 | Carry into this hunt (bag to hunt bag) | carry-in.js | - | NOT YET DRAWN | |
| D11 | Withdraw from Storage on the hunt page | hunt-go.js, prep.js | H-party | Kept | "Take 20 from Storage". |
| D12 | Cook N {item} in Work (link) | prep.js go_cook, vitals-hub.js | H-work | Relocated | Work window job, "Juice brings back mana on a hunt". |
| D13 | Low supply alert | shell/low-supply.js | H-party | Kept | Headline "Maela has only 2 drinks". |
| D14 | Supplies cost on the return card | away.js Details | H-return | Kept | "Supplies cost 2,410 gp". |
| D15 | Blessings bought in Shop Services | windows/services.js | - | NOT YET DRAWN | |

## E. Inventory, equipment, storage and loot

| # | Live feature | Live | Prototype | Status | Note |
|---|---|---|---|---|---|
| E1 | One window: paper doll beside the bag grid | inventory/index.js | H-inventory | Kept | |
| E2 | Doll never scrolls, every equip slot shown | inventory/doll.js | H-inventory | Kept | |
| E3 | Bag tab and This hunt tab | inventory/grid.js | - | Removed | No This hunt tab. In a hunt the headline says where loot goes. |
| E4 | Item search, the only search, with "where else" (Storage and other heroes) | grid.js, elsewhere.js | H-inventory | Simplified | Search drawn. Where-else list not drawn. |
| E5 | Sort and kind chips (remembered) | grid.js | H-inventory | Kept | "All kinds", "Sort by kind". |
| E6 | Pocket marks: count, rarity, new, lock, bar key | inventory/pockets.js | H-inventory | Simplified | Count and rarity drawn. New, lock and bar-key marks not visible. |
| E7 | Free spaces drawn, "N of M spaces" | grid.js | H-inventory | Kept | |
| E8 | Picked line with one primary action | grid.js | H-inventory-states | Kept | Fixed details panel. |
| E9 | Hover card with requirement first | item-tip.js | H-inventory | Kept | Opens outside the window. |
| E10 | Equip / Take off, drag to doll, drag off doll | inventory/actions.js | H-inventory-states | Simplified | Equip, Unequip, Swap for. Drag not drawn. |
| E11 | Equip upgrades (every better piece in one intent) | upgrade-line.js | H-inventory | Kept | Headline primary. |
| E12 | Eat from the bag | actions.js | - | NOT YET DRAWN | |
| E13 | Put on the bar (drag a stack to a slot) | bar-assign.js | - | NOT YET DRAWN | |
| E14 | Selection: Ctrl, Shift ranges, Ctrl+A toggle, Space, Escape | inventory/selection.js | H-inventory-states | Kept | "Select mode, Ctrl or Shift". |
| E15 | Select outgrown | - | H-inventory-states | Introduced | Live sells outgrown spares from the end card (summary.js spare_n). |
| E16 | Sell one, the selection, a whole category, with total confirm | actions.js | H-inventory | Simplified | Selection sale drawn. Category sale not drawn. |
| E17 | Locked stacks never sold, Lock / Unlock selection | actions.js | H-inventory | Kept | |
| E18 | Deposit selection to Storage | actions.js | H-inventory | Kept | |
| E19 | Deposit materials (one press) | - | H-inventory | Introduced | No live verb. Close to the loot plan's Deposit. |
| E20 | Dispatch loot (runs every plan in town), why it is off | loot-dispatch.js | H-inventory | Kept | Off with a reason in a hunt. |
| E21 | Loot plan per item: Keep in bag, Deposit, Sell, Don't pick up | loot-dispatch.js, inventory/menu.js | - | NOT YET DRAWN | |
| E22 | Copy loot plan from another hero | inventory/plan-copy.js | - | NOT YET DRAWN | |
| E23 | Advanced view: active effects, worn set, imbuements | inventory/advanced.js | - | NOT YET DRAWN | |
| E24 | Armor worn and bag worth line | grid.js | H-inventory | Mechanically altered | Replaced by a stat block "What Maela wears gives" with stats the engine does not name (Magic attack, Magic power, Heal power, Mana back a second, Move speed). |
| E25 | Imbue a worn slot (fee, hours, replace ask) | inventory/imbue-line.js | - | NOT YET DRAWN | |
| E26 | Reroll a Rare's Trait (quote, Take, Keep) | inventory/reroll.js | - | NOT YET DRAWN | |
| E27 | Carry over Traits to a plain piece | inventory/carry.js | - | NOT YET DRAWN | |
| E28 | Give a Rare to a friend who was in the hunt | inventory/piece-give.js | - | NOT YET DRAWN | |
| E29 | Key Ring tab (buy once, keys off the bag) | inventory/key-ring.js | - | NOT YET DRAWN | |
| E30 | Burn a named fuel at the Hearth, Cook link for raw food | inventory/bury.js | - | NOT YET DRAWN | |
| E31 | Use an outfit bundle | inventory/outfit-bundle.js | - | NOT YET DRAWN | |
| E32 | Sidegrade compare ("Sidegrade for X: trade") | loot-for.js | H-return | Kept | "Against hers: the same 1 armor and 1 ranged". |
| E33 | "From Meadowbrook Thicket", worth N gp | item-lore.js | H-inventory-states | Kept | |
| E34 | Storage window (T): two grids side by side, move one, Move all switch, Shift, amount ask, Expand, bulk moves, shared search and sort | windows/storage.js | - | NOT YET DRAWN | |
| E35 | Account-wide Storage (one for every hero) | storage.js | H-party | Kept | Implied by Take from Storage. |
| E36 | Bag full warning and sale as headline | grid.js | H-inventory-full | Kept | |
| E37 | Gold on the inventory foot | grid.js | all H | Relocated | To the top bar "5,200". |
| E38 | Wear upgrades company line (FB-6) | hunt-after-pane.js | - | NOT YET DRAWN | |

## F. Character

| # | Live feature | Live | Prototype | Status | Note |
|---|---|---|---|---|---|
| F1 | Character window (C) with tabs Character, Outfit, Titles, Deaths, Faction, Talents | character/index.js | H-hero | Renamed | "Hero" window, tabs Progress, Roads, Traits, Outfit, Titles, Deaths. |
| F2 | Portrait, name, role from weapon, Level and progress | character/sheet.js | H-hero | Kept | |
| F3 | Vitals: max health, max mana, regeneration, speed, bag space, stamina | sheet.js | H-hero | Simplified | Max health and max mana only. |
| F4 | Combat skills ledger (Melee, Ranged, Magic, Defense) with progress | windows/skills.js | H-hero | Kept | With "XP an hour at this hunt" and time to next. |
| F5 | Engine combat numbers: damage, hit chance, critical, defense, dodge, absorb, ward, damage cut | sheet.js | H-hero | Removed | "Greater Mend heals 29" and "Armor 18" stand in. |
| F6 | Bestiary block on the sheet (kill ladders, charms) | sheet.js, data/bestiary.js | H-hero | Simplified | "Wolves slain 1,204" only. |
| F7 | XP bonuses by source | sheet.js | - | Removed | |
| F8 | Skill unlock hints ("At Level 8 she can carve Scored Water Runes") | skill-guide.js | H-hero | Kept | |
| F9 | Trade Levels (company-wide) | windows/skills.js tradeLedger | H-hero | Mechanically altered | Drawn as Maela's own town work Levels. All heroes share trade Levels. |
| F10 | Trade list (10 trades incl. Woodcutting, Runecutting, Artificing, Alchemy) | data/trades.js | H-hero | Simplified | 7 shown. "Runes" renames Runecutting. Woodcutting, Artificing and Alchemy missing. |
| F11 | Outfit tab: preview turn, grid, search, owned only, dyes, Save colors (paid), add-ons, faction looks | character/outfit.js | H-hero | NOT YET DRAWN | Tab label only. |
| F12 | Weapon Glow row | character/glow.js | - | NOT YET DRAWN | |
| F13 | Titles tab: claim for gold, equip, unequip, progress | character/titles.js | H-hero | NOT YET DRAWN | Tab label only. |
| F14 | Deaths tab with event explain | character/deaths.js | H-hero | NOT YET DRAWN | Tab label only. |
| F15 | Faction tab: side, standing, swap, claim pieces | character/faction.js | - | Removed | Not in the tab row. |
| F16 | Talents tab (simple: Auto-pick / Plan a route, skills with 2 choices) | character/talents.js | H-hero | Renamed | "Roads" tab with a points badge. |
| F17 | Traits tab | - | H-hero | Introduced | No live Traits screen. Traits live on gear. |
| F18 | "Hunting left today" on the Hero window | - | H-hero | Introduced | Duplicates the banner. |
| F19 | Next-goal lines ("Wickstead opens to the party at Level 10", "Level 7 brings one more talent point") | coach, the-path | H-hero | Introduced | Presentation. |
| F20 | Sheet refresh ask (numbers are the deployed engine's) | character/index.js | - | NOT YET DRAWN | Behavior rule. |
| F21 | Choose a side popup after the first Krell kill | windows/faction-join.js | - | NOT YET DRAWN | |

## G. Talents (Roads)

| # | Live feature | Live | Prototype | Status | Note |
|---|---|---|---|---|---|
| G1 | Roads map window over the World | windows/talents/index.js | H-talents | Kept | Opened as a Hero tab rather than a separate window. |
| G2 | Band: Points, Vows, Auto-pick toggle, zoom tier (Country, Road, Node), Recenter | talents/index.js | H-talents | Simplified | Points and "Whole map" drawn. Zoom tiers, Vows count and Recenter not drawn. |
| G3 | Four stone states, route to hovered stone, cost badge | talents/map.js, marks.js | H-talents | Kept | |
| G4 | Node card: what it is, route, cost, Take, Plan route | talents/card.js | H-talents | Simplified | Marked road list with rank stones and a crossroads pick. |
| G5 | Plan route / Spend on plan / Clear plan (server-held) | talents/road-plan.js | H-talents | Renamed | "Spend 3 points", "Clear the road". |
| G6 | Auto-pick recommended route (standing rule, pays while offline) | character/talents.js | H-talents | Renamed | "Suggested road On/Off". H-return says "Spend as suggested". |
| G7 | Find talent search and arrow-key stone picking | talents/find.js | H-talents | Kept | "Find a talent or a move". Keys not shown. |
| G8 | Country list with owned counts | talents/index.js | H-talents | Simplified | "Maela's roads / Whole map". |
| G9 | Vows at Level 30, 50 and 200 | data/talents.js vowSlots | H-talents | Kept | "First vow Level 30, Second vow Level 50". 200 not shown. |
| G10 | Borders, border towns (borrow a move), hybrid crossroads, Havora crossing | data/talents.js | H-talents | Simplified | "Border town after a Crossroads I". Hybrid and crossing not drawn. |
| G11 | Borrowed moves (max 2) | talents.js maxBorrowed | - | NOT YET DRAWN | |
| G12 | First talent point ask (how points are spent) | windows/talent-ask.js | - | NOT YET DRAWN | |
| G13 | In a hunt, later changes wait for the hunt's end | character/talents.js | - | NOT YET DRAWN | |
| G14 | Talent reset | data/talent-reset.js | H-talents | Hidden | Behind "Details and reset". |
| G15 | Share plan (code copy and paste) | windows/plan-share.js | - | NOT YET DRAWN | |
| G16 | Moves on the Roads with rank (Greater Mend rank 2 to 4) | talents.js | H-talents | Kept | |
| G17 | Talent news and tips | talent-news.js, talent-tips.js | - | NOT YET DRAWN | |

## H. Work, trades and jobs

| # | Live feature | Live | Prototype | Status | Note |
|---|---|---|---|---|---|
| H1 | Work window (G), two tabs: Jobs and trade Skills | windows/work.js | H-work | Simplified | One page. Skills tab gone. Trades shown on the Hero window instead. |
| H2 | Job time left today, next reset | work.js | H-work | Renamed | "Work left today". |
| H3 | Buy job time (2 h blocks, each dearer, cap) | time-rule-pane.js | - | Removed | |
| H4 | Blocks to buy daily rule | time-rule-pane.js | - | Removed | |
| H5 | Jobs list with the server's whole-day quote (makes N, hours, fee) | work-jobs.js | H-work | Kept | |
| H6 | Batches stepper and "All N" | work-jobs.js | H-work | Kept | |
| H7 | Why every Start is off (hunting, training, Hearth, refused read) | work-jobs.js | H-work | Simplified | "Short 2 Bronze Bars" style reasons only. |
| H8 | One job a hero at a time, Stop, Collect | work-jobs.js | H-work | Simplified | Per-hero running jobs listed. Stop and Collect not drawn. |
| H9 | Start for several heroes in one press ("Start 4 batches") | - | H-work | Introduced | Live Start is one hero, one job. |
| H10 | Job needs trade Level, hunt depth ("Hunt {ground} first"), materials, fee | work-jobs.js | H-work | Simplified | Trade Level and materials shown. Depth gate and fee not drawn. |
| H11 | Goods go to Storage, last job line | work.js | H-work | Simplified | "Done at 18:24". |
| H12 | "Makes about N (X of hunting)" value line | text/work.js job_quote_kit | H-work | Kept | "Hunting it covers for Maela about 9 h". |
| H13 | Category chips | work.js | H-work | Kept | "All / Ready now / Favorites". |
| H14 | Favorites | - | H-work | Introduced | No live favorites. |
| H15 | Next to unlock with work time away | text/work.js skill_next_work | H-work | Kept | |
| H16 | Hallmark step and jewel reforge | hallmark-pane.js | - | NOT YET DRAWN | |
| H17 | Away work lines on the return card | away-work.js | H-return | Removed | The drawn return card shows no job rows. |
| H18 | Cooking XP from a job | text/work.js | H-work | Kept | |

## I. Hunts list, map, depth, risk and other hunt modes

| # | Live feature | Live | Prototype | Status | Note |
|---|---|---|---|---|---|
| I1 | Hunts window (H): master-detail list of grounds | windows/hunts.js, hunt-list.js | H-map | Mechanically altered | Illustrated map with the detail page beside it. Map is presentation. Ground set is real. |
| I2 | List line: band vs Level in words and tone, solo/party glyph, best, Recommended | hunt-list.js | H-map | Simplified | Band and name on map pins. |
| I3 | Hide far grounds ("Hide N grounds from Level X") | hunts.js far_hide | - | NOT YET DRAWN | |
| I4 | For this party / All grounds | - | H-map | Introduced | Filter. Presentation. |
| I5 | Ground page: theme, band, who may come, live event, other parties here | hunt-detail.js | H-map | Kept | "11 players hunt here now, Wren among them". |
| I6 | Who lives here with how common, creature sprites | hunt-detail.js | H-map | Kept | Monster list with Levels. |
| I7 | Packs, pack size, respawn seconds | hunts.js packs | - | NOT YET DRAWN | |
| I8 | Drops by armor weight, materials, Rares and Trophies with chance per kill | hunt-detail.js | H-map | Simplified | "Worth finding" 4 rows, no chances. |
| I9 | Traits line (Rare gear bonuses found here) | hunts.js traits_line | - | NOT YET DRAWN | |
| I10 | Level warnings, death cost ranges ("Death: about -N Level XP") | hunt-list.js rangeWords | - | NOT YET DRAWN | |
| I11 | Level XP share far under the top Level | hunts.js share_* | - | NOT YET DRAWN | |
| I12 | Risk pick (Careful, Steady, Bold) with lines ("Can't die, Deeper") | hunt-list.js | H-party | Relocated | To the Party window as "Party stance". |
| I13 | How Depth works (explainer) | hunts.js depth_how | - | NOT YET DRAWN | |
| I14 | Depth climbs by itself, "Now at Depth N of M" | hunts.js, data/danger.js | H-map, H-party | Mechanically altered | Drawn as a pickable 1 to 4 with a den-kill unlock. |
| I15 | Go as (setup per ground) | company-pane.js | - | NOT YET DRAWN | |
| I16 | Hunt here next (plan ground for Carry on) | company-pane.js | - | NOT YET DRAWN | |
| I17 | Before you go lines | hunt-go.js beforeLines | H-map | Combined | "Your party is ready. Supplies last about 6 h". |
| I18 | When the hunt ends (itinerary select) | hunt-after-pane.js | - | NOT YET DRAWN | |
| I19 | Keep going switch | hunt-after-pane.js | - | NOT YET DRAWN | |
| I20 | Call out a boss (fights in a row slider, quote, confirm, room risk) | boss-call-pane.js, room-risk.js | - | NOT YET DRAWN | |
| I21 | Keyed boss hall (keys held, daily prize, confirm) | boss-hall-pane.js | - | NOT YET DRAWN | |
| I22 | Monster facts page (encyclopedia: stats, where, how it fights, drops) | windows/monster.js | - | NOT YET DRAWN | Bestiary personality from Tyler's point 4. |
| I23 | Burning Tower (climb, keys, Hearth Chest) | windows/tower.js | - | NOT YET DRAWN | |
| I24 | Unmarked Catacombs tab | tower-catacombs.js | - | NOT YET DRAWN | |
| I25 | Training yard and house dummy | windows/training.js | - | NOT YET DRAWN | |
| I26 | Enter (solo) | hunts.js | H-map | Renamed | "Hunt here". |
| I27 | Recommended ground headline | hunts.js advice | H-map | Kept | "Meadowbrook Thicket suits your party best". |
| I28 | Your hunts here (history list per ground) | - | H-map | Introduced | Live keeps one best per ground on the server. |

## J. Market and Shop

| # | Live feature | Live | Prototype | Status | Note |
|---|---|---|---|---|---|
| J1 | The Weighhouse (M): Browse, Sell, Trade, My listings, History | windows/market/*.js | - | NOT YET DRAWN | |
| J2 | Browse: item pages, asks by price, 30-day line, last ten sales, Buy plan cheapest first | market/browse.js | - | NOT YET DRAWN | |
| J3 | Browse Rares: single pieces, slot and rarity filters, suits which hero | market/rares.js | - | NOT YET DRAWN | |
| J4 | Sell: bag or Storage, fee and cut before press, Suggested and Your last price chips | market/sell.js | - | NOT YET DRAWN | |
| J5 | Trade offers reserved for one named player | market/offers.js | - | NOT YET DRAWN | |
| J6 | My listings Cancel, History List again / Buy again | market/ledger.js | - | NOT YET DRAWN | |
| J7 | Wanted (buy) orders | - | - | Introduced if drawn | Do not exist. The database door was closed. Brief named them. See ledger. |
| J8 | Shop (V): Buy gear, tools, seeds with count and total | windows/shop.js | - | NOT YET DRAWN | |
| J9 | Shop: For your gold (next buy, next hunting block, Show) | next-buy.js | - | NOT YET DRAWN | |
| J10 | Shop Sell: free Rares first, stacks, Sell all junk, day cap | shop.js | - | NOT YET DRAWN | |
| J11 | Shop Services: Premium, stamina blocks, Blessings, Temper | services.js, temper-pane.js | - | NOT YET DRAWN | |
| J12 | Shop Wardrobe: look shelves, Equip, Keep for Crowns | windows/wardrobe.js | - | NOT YET DRAWN | |
| J13 | Trade chat channel | - | H-hunt chat | Introduced | "Trade" tab. No live channel. |

## K. Town systems

| # | Live feature | Live | Prototype | Status | Note |
|---|---|---|---|---|---|
| K1 | House: deed, rooms, chests, dummy, from any hero | windows/house.js | - | NOT YET DRAWN | |
| K2 | House works (hall looks) | house-works.js | - | NOT YET DRAWN | |
| K3 | Farm plots per hero, tend | windows/farm*.js | - | NOT YET DRAWN | |
| K4 | Havora window: Hearth powders, Round at the Tavern, Works | windows/havora/*.js | - | NOT YET DRAWN | |
| K5 | Hearth panel: Inner Flame Level, Rare chance, Burn, stoke rule | windows/hearth.js | - | NOT YET DRAWN | |
| K6 | Tamsin's tally (her ledger) | windows/tally.js | - | NOT YET DRAWN | |
| K7 | Town criers | town-criers.js | - | NOT YET DRAWN | |
| K8 | Town news and market news toasts | town-news.js, market-news.js | - | NOT YET DRAWN | |
| K9 | Town group menu (Shop, Market, Storage, Tally, Havora, Hearth, Farm, House, Training, Tower, Work) | launcher.js, data/shell-windows.js | all H | Kept | "Town" label in the top bar. Contents not drawn. |

## L. Chat, social, friends, clans, leaderboards

| # | Live feature | Live | Prototype | Status | Note |
|---|---|---|---|---|---|
| L1 | Chat window: tabs Global, Party, Clan, System, Combat, whispers | windows/chat.js, data/chat-channels.js | H-hunt | Renamed | All, Party, Trade, Clan. Global renamed All. System, Combat, whispers gone. |
| L2 | Chat resize, opens bottom-left, starts small | chat.js | H-hunt | Kept | |
| L3 | Line format: time, name, level and role, colored by role, item links | chat.js | H-hunt | Simplified | Name and text only. |
| L4 | Unread dots, New messages pill | chat.js | - | NOT YET DRAWN | |
| L5 | Combat log tab with type filters and hero/party filter | chat-combat.js | - | Removed | |
| L6 | Town Crier: cry a line in gold (paid, per day) | chat-crier.js | - | NOT YET DRAWN | |
| L7 | Slash commands | social/chat-commands.js | - | NOT YET DRAWN | |
| L8 | Player menu (Message, Add friend, Invite, Inspect, Block, Report) | context-menu.js | - | NOT YET DRAWN | |
| L9 | Friends: add, requests, sent, blocked, friend link, quiet presence | windows/friends.js | - | NOT YET DRAWN | |
| L10 | Clan: find, found (price), roster, ranks, invite, leave | windows/clan.js | - | NOT YET DRAWN | |
| L11 | Leaderboards (Z) | windows/honor.js | - | NOT YET DRAWN | |
| L12 | Report a player | windows/report-player.js | - | NOT YET DRAWN | |
| L13 | Social group menu (Party, Chat, Friends, Clan, Leaderboards) | launcher.js | all H | Kept | Label only. |

## M. Settings, menu, keys, HUD layout

| # | Live feature | Live | Prototype | Status | Note |
|---|---|---|---|---|---|
| M1 | Top bar named icons: Hunts H, Inventory B, Character C, Work G, Book / | data/shell-windows.js | all H | Renamed | Hunts H, Party P, Bag B, Hero C, Work G. Book missing, Party added. |
| M2 | Group menus Town, Social, Menu | launcher.js | all H | Kept | |
| M3 | Book: Chronicle and wiki (skills, grounds, formulas) | windows/wiki.js | - | Removed | Not on the drawn top bar. |
| M4 | Settings (Esc): 9 categories | data/settings.js | - | NOT YET DRAWN | |
| M5 | Interface: language, tips, window opacity, idle motion, monster names, show every window | settings.js | - | NOT YET DRAWN | |
| M6 | Panel toggles for every removable HUD widget | settings.js PANEL_ROWS | - | NOT YET DRAWN | |
| M7 | HUD layout window (U): fade, put back, reset | windows/hud | - | NOT YET DRAWN | |
| M8 | Combat text: 10 float types over monsters and bosses (20 toggles) | data/combat-text.js | - | NOT YET DRAWN | |
| M9 | Effects sliders: own, other heroes', monster spells, danger marks | data/fx-alpha.js | - | NOT YET DRAWN | |
| M10 | Sound on, volume | settings.js | - | NOT YET DRAWN | |
| M11 | Hotkey list for every window, Esc, Backspace twice | settings.js HOTKEY_ROWS | H-hunt | Simplified | Key chips on top-bar items. P changes meaning. |
| M12 | Blocked players | social-settings.js | - | NOT YET DRAWN | |
| M13 | Account: Download my data, Delete account | windows/account.js | - | NOT YET DRAWN | |
| M14 | Help notes, Book, Report a problem, Credits, session replay switch | settings.js HELP_ROWS | - | NOT YET DRAWN | |
| M15 | Menu account lines: Hero list, Sign out | data/shell-windows.js MENU_ACCOUNT | all H | Kept | Menu label only. |
| M16 | Share plan in Menu | data/shell-windows.js | - | NOT YET DRAWN | |
| M17 | Game Master window (GM only) | windows/game-master.js | - | NOT YET DRAWN | |
| M18 | Window help line behind "?" with key hints | window-head.js | all H | Removed | Title band carries the Esc chip only (v2.css rule). |
| M19 | Language packs pt-BR, pl-PL | data/text/pt-BR, pl-PL | - | NOT YET DRAWN | Longer strings will stress the tighter layouts. |
| M20 | Phone: slide-out sheets, 922x423 | styles, window-manager.js | - | NOT YET DRAWN | |

## N. Return card, alerts, coach, notices and modals

| # | Live feature | Live | Prototype | Status | Note |
|---|---|---|---|---|---|
| N1 | While you were away: one centred card | windows/away.js | H-return | Kept | |
| N2 | Away time and party headline | away.js | H-return | Kept | "7 h 0 m", one sentence headline. |
| N3 | What ended and why, said once | away.js | H-return | Kept | "What happened" timeline. |
| N4 | Hero table: name, Level before and after, gold | away-party.js | H-return | Mechanically altered | Columns become Level, Level XP, Loot by rarity, Wolves. Gold per hero dropped. Totals moved to a sentence. |
| N5 | Job rows table for heroes at work | away-party.js, away-work.js | - | Removed | |
| N6 | Best find | away.js | H-return | Kept | Rare with Trait card and "Put them on Tamsin". |
| N7 | Can hunt now and for how long | away.js | H-return | Kept | "stamina to hunt for another 4 h 48 m". |
| N8 | One press: Carry on (server plan per hero), Rest, or first hero's own move | away.js, carry-on.js | H-return | Mechanically altered | "Dispatch loot and hunt again". |
| N9 | Details: store bill, Talent line, needs-you list, Carry on plan, each hero's presses | away.js | H-return | Simplified | Store bill and Talent line drawn as sentences. Carry on plan and per-hero presses not drawn. |
| N10 | Closing the card reads every away line | away.js | - | NOT YET DRAWN | Behavior rule. |
| N11 | Alert centre (per hero, badge counts, one action each: Open bag, Buy supplies, See the hunt, Rejoin party, Start again) | shell/alerts.js, widgets/alerts.js | - | NOT YET DRAWN | |
| N12 | Needs-you providers (cannot start, death, gear choice, near death, outgrown, recruits, under level) | shell/needs-you/*.js | - | NOT YET DRAWN | |
| N13 | Coach card under icons with ring on the named control, lessons "2 of 7", Back/Next | launcher-coach.js, coach-lessons.js | - | NOT YET DRAWN | DECISIONS rules permanent instruction text off the HUD. |
| N14 | Death popup (what killed, where, cost, Blessing kept, Rejoin party, Change ground) | windows/death.js | - | NOT YET DRAWN | |
| N15 | Toasts: party invite (Join/Decline), press acknowledgements | press-ack.js, social-watch.js | - | NOT YET DRAWN | |
| N16 | New version notice, site notice, closed notice | app/new-version.js etc. | - | NOT YET DRAWN | |
| N17 | Hero create (weapon pick, outfit, dyes, name) | app/hero-create.js | - | NOT YET DRAWN | |
| N18 | Sign in, character list | app/sign-in.js, character-list.js | - | NOT YET DRAWN | |
| N19 | What's new | app/whats-new.js | - | NOT YET DRAWN | |
| N20 | "Spend as suggested placed the 7 new talent points" | away.js Talent line | H-return | Renamed | Live calls it Auto-pick. |

## Counts

Counted from the tables above, one status per row, 347 rows. The ranked list at the top repeats rows and is not counted.

| Status | Rows |
|---|---|
| Kept | 61 |
| Relocated | 9 |
| Hidden | 10 |
| Simplified | 37 |
| Renamed | 13 |
| Combined | 5 |
| Removed | 23 |
| Introduced | 19 |
| Mechanically altered | 12 |
| NOT YET DRAWN | 158 |
