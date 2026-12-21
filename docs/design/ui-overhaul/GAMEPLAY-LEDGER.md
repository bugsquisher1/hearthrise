# Gameplay ledger: what the prototypes change besides the look

Tyler's point 7. Approving how a screen looks never approves a rule it implies. This file lists every place the Hearth Ironwork prototypes (H-*.html and DECISIONS.md) imply a change to how the game plays, every number or name that is not from src/data, every renamed term, and every quality-of-life idea. Written Dec 20 by the game UX designer. The real values come from src/data and are collected in content-pack.json. The parity table is PARITY.md.

Status words:
- **Needs Tyler's gameplay approval**: the drawing implies a rule, intent or server behavior the live game does not have. Rows that touch gold, Crowns, Premium or trade also go to the pre-EA Security review (CLAUDE.md section 2).
- **Presentation only**: the live rule is unchanged. Only layout, wording or routing moves. The designer can rule on these.
- **Placeholder to replace**: invented content. The real value is named where it exists.

## 1. Invented mechanics

| # | What | Where | Status | Real rule today, and the question |
|---|---|---|---|---|
| M1 | "Dispatch loot and hunt again" chains two intents in one press | H-return | Needs Tyler's gameplay approval | Live has ONE press, Carry on, which asks the server for a plan per hero (ground, tier, setup, party, Tamsin's Repeat, Blessings, loot plan, Storage before the store) and shows it before the press (src/shell/carry-on.js, Tyler RULED 27-1). Dispatch loot is a separate town intent. Chaining needs a rule for a partial dispatch (Storage full) and a refused restart. Recommendation: keep Carry on as the primary and show the loot plan's outcome as one line in its plan. |
| M2 | Food and Drink as fixed sockets outside the slot order, each with a "1" priority badge | H-hunt, H-hero | Needs Tyler's gameplay approval | Live: one 20-slot list, slot 1 first, spells, food, drink and ammo interleaved (src/shell/widgets/action-bar.js, conditions.js pickSlot). Fixed sockets would change which action fires first. |
| M3 | Action bar shrinks from 20 slots to 7 ability sockets | H-hunt | Needs Tyler's gameplay approval | 2 x 10 is the engine's and the server's shape (BAR_SLOTS, hr_hunt_condition_limits). Showing fewer is fine as a fold. Allowing fewer is a rule change. |
| M4 | Number keys and cooldown counters on sockets | H-hunt | Needs Tyler's gameplay approval | Hunts are idle: the bar is configuration, never a cast button (action-bar.js header, Tyler 10-16). A key label reads as "press to cast". A cooldown counter is display only but needs the server clock. |
| M5 | Charm socket holds an item (Alpha Fang) | H-hunt | Needs Tyler's gameplay approval | The live hub draws an empty Charm socket with no system behind it (vitals-hub.js). Alpha Fang is a material. Drawing it filled invents a charm mechanic. Either cut the socket or design charms. |
| M6 | One Risk switch on the HUD that changes the hunt now | H-hunt ("Stance: Careful Steady Bold") | Needs Tyler's gameplay approval | Risk belongs to the party leader's plan and applies from the next hunt or by "Restart on {stance}" (src/data/text/hunts.js stance_next, move_risk). A per-viewer mid-hunt switch changes when and who may set it. |
| M7 | Per-hero Fighting style dropped | all H | Needs Tyler's gameplay approval | Offensive / Balanced / Defensive (+10 % dealt and taken, 0, -10 % dealt and -15 % taken) per hero (src/data/rule-subjects.js HUNT_STANCES). Not drawn anywhere. If the redesign means to cut it, that is a scope cut. |
| M8 | Target list cut to Nearest / Weakest | H-hunt, H-party | Needs Tyler's gameplay approval | Five modes: Nearest, Lowest HP, Highest HP %, Strongest, Follow the leader (rule-subjects.js TARGET_MODES), plus a First target monster per ground (widgets/first-target.js). |
| M9 | Healer heal target "Lowest / Tank first" (and "Lowest / Tank / All" on H-hero) | H-party, H-hero | Needs Tyler's gameplay approval | No such setting. Heal targets are the ability's own rule (Greater Mend: lowest-health ally) and talent options (Tank Ward, Split Mending). |
| M10 | Depth picked by the player (1 to 4) and "Depth 4 opens at your next den kill" | H-party, H-map | Needs Tyler's gameplay approval | 20 Depths a ground. The party climbs and falls by itself under the Risk thresholds (src/data/danger.js DEPTHS, RISKS). There is no unlock by kill. |
| M11 | Party window becomes the hunt planner and absorbs Hunt prep | H-party | Presentation only, with one rule question | Live: the leader enters from the Hunts page, setups live in Hunt prep (P), the Party window holds the roster and invites. Moving Start hunting into Party is routing. The question: does Party also own setups (Go as) and the gold floor, which H-party does not draw. The P key moves from Hunt prep to Party (keys are data rows in shell-windows.js). |
| M12 | "Take 20 from Storage" with a recomputed "Then her drinks last 4 h 35 m" | H-party | Presentation only | Live offers "Withdraw N item" from Storage on Hunt prep and Before you go (src/data/text/prep.js withdraw_storage). The amount rule (why 20) and the "lasts" figure must come from the server. |
| M13 | Equip a rare from the HUD mid-hunt ("Put it on Tamsin") | H-hunt | Needs Tyler's gameplay approval | The engine refuses every equip while the hunt is open (src/shell/gear-gate.js, prep.js town_only). Either the button says "In town" or the rule changes. The return card's "Put them on Tamsin" is fine (in town). |
| M14 | Start jobs for several heroes in one press ("Start 4 batches") | H-work | Needs Tyler's gameplay approval | One hero, one job, one quote, one intent (work-jobs.js, "A hero does one job at a time"). A multi-hero start is a new intent that the server must quote per hero. |
| M15 | Trade Levels shown per hero | H-hero | Needs Tyler's gameplay approval | All heroes share trade Levels (src/data/text/work.js company_trades). Drawing them per hero teaches the wrong rule. If it is a proposal, it is a large economy change. |
| M16 | Next-level ETA and per-skill time to next shown on the free Hero window | H-hero | Needs Tyler's gameplay approval | Next level in, and training XP by skill, are Premium analyzer rows (analyzer.js, Tyler 2026-10-19 basic vs premium). Showing them free moves the Premium line, a business decision. |
| M17 | Hunt history per ground ("Your hunts here", four dated runs) | H-map | Needs Tyler's gameplay approval | The server keeps one best per ground (hunt_bests). The last hunts live in display-only residue on one browser. A dated history needs a new server table (a per-hero cost, CLAUDE.md section 6 rule 10). |
| M18 | Trade chat channel | H-* chat strip | Needs Tyler's gameplay approval | Channels are Global, Party, Clan, System, Combat and whispers (src/data/chat-channels.js). A Trade channel is a new social surface with moderation load. |
| M19 | Wanted (buy) orders on the Market | Refinement brief (not yet drawn) | Needs Tyler's gameplay approval | Buy offers were closed at the database: no server buy-offer model, no escrow (supabase/migrations/2026-08-17-market-buy-offers-lockdown.sql). Drawing a Wanted board proposes a new money surface for Security. |
| M20 | Traits tab on the Hero window | H-hero | Presentation only, if it lists worn Traits | Traits sit on gear pieces (src/data/traits.js). A hero-level Traits screen that only lists worn Traits is presentation. Anything that grants Traits to the hero is a new system. |
| M21 | Deposit materials as one press | H-inventory | Presentation only, if it is a loot-plan preset | Live deposits a selection or runs Dispatch loot by plan. A press that deposits "materials" needs a definition of a material (bag-model kinds) and is one hr_bank_move_many. |
| M22 | Select outgrown in the inventory | H-inventory-states | Presentation only | The outgrown test exists (summary.js spare_n, loot-for.js). |
| M23 | Return card shows loot by rarity and kills per hero, drops gold per hero | H-return | Presentation only, needs server fields | The away card reads the server's recap. Rarity counts and kills must be in that answer. Gold per hero is a live column that the drawing removes. |
| M24 | Return card order: best find first, then what happened, then the table | H-return | Presentation only | Live order: what ended and why, table, best find, can hunt now. |
| M25 | Supplies-last figures per hero and for the party | H-hunt, H-party, H-map | Presentation only, needs server fields | The analyzer has "lasts about" per supply. A party figure and per-row figures must be server numbers (CLAUDE.md section 6: no client prediction that a gate reads). |
| M26 | Hunt log written as sentences ("Aldric held five wolves at once") | H-hunt | Presentation only | Built from server events (combat-log.js, death-explain.js). |
| M27 | Map view of grounds with road labels | H-map | Presentation only | The ground set, bands and regions are real. |
| M28 | Gold shown in the top bar | all H | Presentation only | The account purse. |
| M-items-1 | "Give to <hero>" in the item menu moves a stack from one of your heroes' bags to another's in one press | R-inventory (menu) | Approved (Tyler OK'd the middle-game plan, Dec 21). Its thread builds the verb | No live verb. Live moves items between heroes only through Storage (deposit, then withdraw) or gives a Rare to a friend who was in the hunt (inventory/piece-give.js). The middle-game plan adds one server verb. Questions: town only, both heroes idle, whole stacks, locked stacks. A cross-hero item move is an inventory write, so it joins the pre-EA Security list. INFLIGHT-items.md |
| M-work-1 | "Train {skill} when the job completes": an Off/On switch and a skill in the Work recipe's who row; a station whose job hands over says "Then trains Defense." Training has no longest session (the yard runs until Stop or the gold runs out, the house dummy until Stop) | R-work (early, advanced) | Approved (Tyler, Dec 21: "a toggle in the work menu that says 'Train X skill when job completes'. And I don't want there to be a limit on how long a person can train"; "add it to the new UI") | Server built and STAGED on claude/project-thread-13w51h: 1470 (max_hours null), 1471-job-then-train.sql (player_state.job_then_train, hr_job_then_set, section job_then, the server opens the session when a job ends by itself, done or the day's work used; a Stop trains nothing). House dummy when owned and free, else the yard at its hourly price. Below Level 10 or in a party the hero waits, as training rules say. Not in today's Work window. |
| M-work-2 | The job's fee terms said under the quote: "The {fee} gp is taken when the job starts. Stop it early and you get back the part not worked." | R-work (all Jobs states) | Approved (Tyler, Dec 21: "make it clear that it will cost gold and they will be refunded if stopped early") | Presentation of the live rule (hr_trade_job_close refunds the fee of every set never attempted, trade_fee_refund). Jobs keep their length up front. |

## 2. Placeholder content and invented numbers

| # | What | Where | Status | Real value or name |
|---|---|---|---|---|
| P1 | Hero names Aldric, Brannoc, Maela, Tamsin | all H | Placeholder to replace | Player-chosen names. "Tamsin" collides with Tamsin Reeve, the tally NPC (tally-tasks.js, her window and crier). "Brannoc" sits close to Mother Brannock, the Tanyards boss. Suggest recruit names from src/data/recruits.js (Corra, Edda, Hale). |
| P2 | Aldric "Tank with two axes", "holding 5" | H-party, H-hunt | Placeholder to replace | Two axes fight as Melee (bleed). The tank needs a sword and a shield (hunt-roles.js, prep.fights_tank). Brannoc is the tank. |
| P3 | One bar with Power Strike, Challenge, Stagger, Parry, Turning Blow, Gash | H-hunt | Placeholder to replace | Each weapon's moves only. Axes: Mend, Rend, Turning Blow (Melee 5), Gash (Melee 12). Full lists in content-pack.json heroes[].abilities. |
| P4 | HP 500 / 470 / 314 / 288 at Level 6 | H-hunt, H-party, H-inventory | Placeholder to replace | Reference health is 200 at Level 6, 740 at Level 60 (core-model.js refHealthOf). Gear moves it. Read real values from the sheet. |
| P5 | Maela max mana 260 on H-hero and 180 on H-inventory | H-hero, H-inventory | Placeholder to replace | The two screens disagree. One server number. |
| P6 | "14,820 XP and 2,140 gp an hour" (party), "14,800 XP and 2,100 gp" | H-hunt, H-map | Placeholder to replace | ESTIMATE: about 98,000 to 130,000 Level XP and 9,300 to 12,000 gold an hour per hero for a Level 6 four at Meadowbrook Thicket on Steady (src/core/gold-estimate.js over ground-pay.js). |
| P7 | "3,120 of 7,400 XP, Level 7 in about 1 h 10 m" | H-hero | Placeholder to replace | Level 6 to 7 is 12,313 Level XP (src/core/xp.js charXpForLevel). At the Thicket rate that is minutes. |
| P8 | "+19,440 Level XP", Level 6 to 8 in 5 h | H-return | Placeholder to replace | Level 6 to 8 is 33,313 Level XP. Five hours at the estimate goes well past Level 8. |
| P9 | "11,130 gp looted, 2,410 supplies, 8,720 kept", purse 5,200 then 13,920 | H-return, all H | Placeholder to replace | Sums are internally right but far under the estimate (about 45,000 to 60,000 gold per hero over 5 h before supplies). |
| P10 | "Wolves slain 1,204", "388 wolves" | H-hero, H-return | Placeholder to replace | Bestiary ladders count by monster (bestiary.js trophy stages 2,500 / 5,000 / 10,000 / 20,000). |
| P11 | "Wolf Pup Level 5" | H-map, H-hunt | Placeholder to replace | Gray Wolf Pup, Level 5 (monsters.js gray_whelp). Other Thicket monsters are right: Gray Wolf 8, Briarcoat Wolf 10, Dire Gray 13, Old Grayjaw 15. |
| P12 | Depth "3", "1 to 4" | H-hunt, H-party, H-map | Placeholder to replace | 20 Depths. An arriving four holds about 4, the reference 9, a strong four 18 on Steady (danger.js). |
| P13 | "Grayjaw Whisker, Odo pays 40" | H-map | Placeholder to replace | No NPC buyer. Odo is a recruit given name. Grayjaw Whisker drops about every 3.4 h from Old Grayjaw. Show the shop bid or the market's last sale. |
| P14 | "Odo: buying Grayjaw whiskers 40 each", "Wren: anyone selling wolf pelts?" | chat strip | Placeholder to replace | Fine as sample chat, but on a Trade tab that does not exist (M18). |
| P15 | Graypelt Cloak "It beats Tamsin's cloak", put on at Level 6 | H-hunt | Placeholder to replace | Graypelt Cloak requires Level 8. It drops from Gray Wolves about every 32 h (monsters.js). |
| P16 | Oak Staff offered as Equip to a Level 6 Maela | H-inventory, -states | Placeholder to replace | Oak Staff requires Level 10. |
| P17 | Dawnlit Mantle "Rare cape, Item Level 9, Needs Level 9" | H-inventory | Placeholder to replace | Dawnlit Mantle is a tier 7 mythic cape (slot-ladders.js). |
| P18 | "Bierguard Sword of the Millrace Watch", "Rare sword, Item Level 20, Needs Melee 20" | H-inventory-full | Placeholder to replace | Bierguard is a Burning Tower weapon (tower-weapons.js). "of the Millrace Watch" is invented. Gear requires a character Level, never a skill Level (gear-tiers.js LEVEL_REQ). |
| P19 | Banded Staff "▲4 magic attack ▼2 magic power" | H-inventory-states | Placeholder to replace | Banded Staff is real (banded-weapons.js). The stat names are not the engine's. |
| P20 | Stats "Magic attack, Magic power, Heal power, Mana back a second, Move speed 100" | H-inventory | Placeholder to replace | Sheet stats: Max health, Max mana, Regeneration, Speed, Damage, Hit chance, Critical chance, Defense, Dodge, Absorb, Ward, Damage cut (src/data/text/sheet.js). |
| P21 | Ledge Footing "+4% damage while no one in the party is below 90% health" | H-return | Placeholder to replace | Ledge Footing is a real Thicket boots Trait (traits.js, key "unhurt"). Read its rank numbers from the trait row. |
| P22 | Trades listed as Cooking 7, Runes 5, Farming 4, Fishing 3, Woodcrafting 2, Mining 1, Smithing 1 | H-hero | Placeholder to replace | Ten trades: Mining, Woodcutting, Fishing, Farming, Cooking, Smithing, Woodcrafting, Runecutting, Artificing, Alchemy (trades.js). Shared by every hero. |
| P23 | Job times and yields ("Press Turnip Juice 48 m", "50 Turnips make 50 Turnip Juice", "You have 1,000") | H-work | Placeholder to replace | Job ids are real (drink_b0: turnip to turnip_juice, meal_b0, bar_b0, ore_b0 and so on, trades.js jobFaces). Hours, yields and fees are the server's whole-day quote. |
| P24 | "Press Carrot Juice needs Cooking 11", "Forge Iron Arrowheads needs Smithing 11", "25 more jobs to unlock" | H-work | Placeholder to replace | Band 1 jobs exist (drink_b1 carrot_juice, arrowhead_b1, arrow_b1). Their gates are the server's quote: a trade Level and a hunted depth ("Hunt {ground} first"). |
| P25 | "The same 200 at the shop 640 gp" | H-work | Placeholder to replace | The Shop sells no supplies. Thin Turnip Juice from the store is 6 gp a use at step 1 (supply-basics.js). |
| P26 | "Cooking XP 1,920", "Done at 18:24" | H-work | Placeholder to replace | Server quote. |
| P27 | "Work left today 7 h 40 m" | H-work | Placeholder to replace | Plausible. The job day is 8 h, 10 h with Premium (work-day.js). |
| P28 | "Hunting left today 6 h 40 m", "4 h 48 m" | all H | Placeholder to replace | Plausible. The hunting day is 10 h, 12 h with Premium. |
| P29 | "11 players hunt here now, Wren among them" | H-map | Placeholder to replace | The presence strip's server count (presence-strip.js). |
| P30 | Hunt history rows (16,200, 14,100, 12,900 XP an hour) | H-map | Placeholder to replace | See M17. Only one best exists on the server. |
| P31 | Ground map bands: Mill Cellar 1-8, The Sewer 5-19, Meadowbrook Thicket 5-15, Wickstead from 10, Mosslight Glade from 16, Bellstone Cut from 24 | H-map | Kept | Real (hunts.js). Coppercap Warrens (32-50) and the Barrow March grounds are missing from the drawing. |
| P32 | Talent facts: Greater Mend rank 2 to 4, Split Mending suggested, next point at Level 7, vows at 30 and 50, border town after a Crossroads I, 7 new points after the return | H-talents, H-return | Kept | Real (talents.js). The third vow at 200 is not shown. |
| P33 | "Alpha Fang from Old Grayjaw" | H-map | Kept | Real, about every 171 h (monsters.js grayjaw). |
| P34 | Supplies: Salted Trout, Thin Turnip Juice, Bronze Arrows | all H | Kept | Real store rows. Salted Trout heals 120 for 8 gp, Thin Turnip Juice restores 72 mana for 6 gp. |
| P35 | Rare pair of Leather Boots for Tamsin | H-return | Kept | Leather Boots are real (tier 1). A Rare version with a Trait is a real drop kind. |

## 3. Renamed systems and terms

| # | Live term | Prototype term | Where | Status | Note |
|---|---|---|---|---|---|
| R1 | Risk (Careful, Steady, Bold) | Stance, Party stance | H-hunt, H-party | Needs Tyler's gameplay approval | The live naming rule says never "stance" to a player, because Fighting style is the other choice (settings-intent.js, Steam EA fit bar B5). Keep "Risk". |
| R2 | Fighting style | (gone) | all H | Needs Tyler's gameplay approval | See M7. |
| R3 | Lowest HP | Weakest | H-hunt, H-party | Presentation only | "Weakest" can read as lowest Level. Keep "Lowest HP". |
| R4 | Inventory | Bag | top bar | Presentation only | The window title stays Inventory on H-inventory, so the two disagree. |
| R5 | Character | Hero | top bar, H-hero | Presentation only | |
| R6 | Talents (window), Talents tab | Roads tab | H-hero, H-talents | Presentation only | "The Roads" is the map's design name. Pick one word for players. |
| R7 | Hunt analyzer, Summary | This hunt, Full report | H-hunt | Presentation only | "This hunt" is already the name of the Inventory tab for hunt loot (inventory/grid.js). Collision. |
| R8 | Enter, Enter with party | Hunt here, Start hunting | H-map, H-party | Presentation only | Two words for one press. Pick one. |
| R9 | Auto-pick recommended route | Suggested road, Spend as suggested | H-talents, H-return | Presentation only | Live renamed it on 2026-12-19 (Tyler: simplify). Use the live words. |
| R10 | Plan route, Spend on plan, Clear plan | The marked road, Spend 3 points, Clear the road | H-talents | Presentation only | |
| R11 | Job time | Work left today | H-work | Presentation only | |
| R12 | Runecutting | Runes | H-hero | Presentation only | |
| R13 | Global | All | chat strip | Presentation only | "All" suggests a merged view of every tab. |
| R14 | Melee (shield), Melee, Ranger, Healer, Mage | Tank, Guard, Archer, Healer, "Druid healer" | H-party, H-inventory | Presentation only | Role labels come from hunt-roles.js. "Druid" is an outfit. |
| R15 | Party key Y, Hunt prep key P | Party key P | top bar | Presentation only | P loses Hunt prep. Keys are rows in shell-windows.js. |
| R16 | Hunts | Hunting grounds | H-map title | Presentation only | |
| R17 | Stamina | Hunting left today | banner | Presentation only | The live tooltip already says "Stamina: hunting time left". |
| R18 | Before you go | (headline sentence) "Your party is ready" | H-map, H-party | Presentation only | |
| R19 | Rank stone, Crossroads I/II, Border town | same | H-talents | Kept | |
| R20 | While you were away | same | H-return | Kept | |

## 4. Proposed quality-of-life features

| # | What | Where | Status | Note |
|---|---|---|---|---|
| Q1 | Place banner pinned top centre on every screen | all H | Presentation only | |
| Q2 | Per-hero food, drink and arrow counts on the party rows | H-hunt | Presentation only, needs server fields | From direction C. |
| Q3 | Party "Supplies last" on the banner | H-hunt | Presentation only, needs a server figure | |
| Q4 | Written hunt log with the rare-drop compare and one action | H-hunt | Presentation only | The action must respect M13. |
| Q5 | Fold away the This hunt slip | H-hunt | Presentation only | |
| Q6 | Headline sentence plus one gold primary per window | all H | Presentation only | Matches DESIGN_STANDARDS section 3. |
| Q7 | Fixed details panel with four states, hover card outside the window | H-inventory-states | Presentation only | |
| Q8 | Bag-full headline that sells outgrown pieces | H-inventory-full | Presentation only | |
| Q9 | Select outgrown | H-inventory-states | Presentation only | |
| Q10 | Deposit materials | H-inventory | Presentation only, needs a definition | See M21. |
| Q11 | Disabled Deposit and Dispatch in a hunt with the reason | H-inventory-states | Presentation only | Live already says why Dispatch is off. |
| Q12 | Take N from Storage on the party row | H-party | Presentation only | Exists on Hunt prep. |
| Q13 | Per-hero "lasts" for each supply | H-party | Presentation only, needs server fields | |
| Q14 | Ground filter "For this party / All grounds" | H-map | Presentation only | |
| Q15 | Your hunts here (history) | H-map | Needs Tyler's gameplay approval | Server data. See M17. |
| Q16 | Next-goal lines on the Hero window | H-hero | Presentation only | |
| Q17 | Skill rows with XP an hour and time to next at this hunt | H-hero | Needs Tyler's gameplay approval | Premium line. See M16. |
| Q18 | Favorites in Work | H-work | Presentation only | Needs residue or a server field per account. |
| Q19 | Start jobs for several heroes in one press | H-work | Needs Tyler's gameplay approval | See M14. |
| Q20 | "What 4 batches are worth" (hunting it covers, store value, trade XP) | H-work | Presentation only | Live has "({hunt} of hunting)". |
| Q21 | Gold in the top bar | all H | Presentation only | |
| Q22 | Return card best find with Trait card and Put them on | H-return | Presentation only | |

## Counts

- Invented mechanics: 28 rows. 17 need Tyler's gameplay approval (M1 to M10, M13 to M19), 11 are presentation. Approved since: M-items-1, M-work-1, M-work-2.
- Placeholder content: 35 rows. 30 to replace, 5 kept as real.
- Renamed terms: 20 rows. 2 need approval (R1, R2), 16 presentation, 2 kept.
- Quality of life: 22 rows. 3 need approval (Q15, Q17, Q19, all repeats of M rows), 19 presentation.
- Distinct changes needing Tyler's gameplay approval: 17 (M1 to M10, M13 to M19). R1 and R2 are the naming side of M6 and M7, so 19 rows in all. Of these, M16 (Premium line), M18 (new channel) and M19 (buy orders) also touch business or money and go to Security before Early Access.
