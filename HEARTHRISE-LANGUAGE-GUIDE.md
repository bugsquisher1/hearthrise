# Hearthrise Language Guide

The permanent reference for every word a player reads: windows, HUD, buttons, tooltips, notifications, item text and lore. Read it before you write or change a visible string.

- **Source:** the owner's language brief of 2026-12-22. Mechanics checked against `set/v0.3.37`.
- **Precedence:** where this guide and an older word list differ, this guide wins. That covers `docs/design/ui-overhaul/STYLE-GUIDE.md`, `docs/DESIGN_STANDARDS.md` §3 and the wording tables in the interface standards document. Newer words from the owner beat this guide.
- **Scope of approval:** wording only. A line never changes a mechanic, and a mechanic is never invented to make a line work. If the words and the game disagree, the words are wrong.
- Section 15 lists what the owner decided, and when.

## 1. Two writing styles

**Interface language** is precise, familiar, efficient and predictable. It covers windows, headings, labels, buttons, stats, requirements, confirmations, errors and notifications. A player of any MMORPG should know the word already.

**Worldbuilding language** is atmospheric, memorable, specific and sometimes funny. It covers proper names, creature entries, item descriptions, discoveries, achievements, factions and what named people say. The model is the Cistern Spider: "Everyone looks up."

Keep them apart. A button never tells a story. A creature entry never reads like a tooltip. When one screen holds both, the lore has its own place and the controls stay plain.

| Interface | Worldbuilding |
|---|---|
| View Talents | The Hearth |
| Buy, Sell, List on Market | The Weighhouse |
| Return to Town | Havora, Mosslight Glade |
| Level 20 · Rare | "Everyone looks up." |

## 2. Rules for interface language

1. Use the established MMORPG term. Don't invent a name for an ordinary function.
2. Prefer a label and a value to a sentence.
3. Buttons are verbs. Items, categories and attributes are nouns.
4. Say what an action costs and does before it is pressed.
5. Don't repeat what an icon, bar, color or position already says. A padlock doesn't need "Locked"; it needs "Unlocks at Level 24".
6. No standing instructions, reassurance, praise or jokes in controls.
7. No software or office words (section 13).
8. No question or story headings: "Who can die", "What next".
9. No he, she, his, her or their in a label. Use a hero's name only where it tells the player which hero.
10. The game never says "I" or "we". "Connection lost. Retrying…", not "I couldn't connect".
11. "You" and "your" are fine in a sentence or tooltip. Quest cards and the tutorial speak to the player directly: "your heroes", "your party" (Tyler, 2026-12-30). They say why before how, name buttons and windows exactly and in gold (`**Start Hunt**` in the text table), and mostly stay under 25 words. Not in talent guide cards (owner, 2026-12-21). Leave them out of labels, except to tell your things from someone else's: Your Heroes, Your Listings.
12. One thing has one name on every screen.
13. Never shorten an action, price or item name to fit. Change the layout or the wording.
14. American spelling. No semicolons in player text. No exclamation marks outside dialogue.

## 3. Capitals

- **Title Case:** window titles, headings, tabs, labels, buttons, statuses, and the names of items, creatures, places, Traits and talents.
- **Sentence case with a period:** descriptions, tooltips' sentences, notifications, errors, dialogue.
- **Confirmation titles** are questions in sentence case, with proper names capitalized: "Sell Iron Sword for 200 gp?"
- In Title Case, keep a, an, the, and, or, for, of, on, in, to, at, by and vs. lower case unless first or last: "List on Market", "XP Loss on Death", "Auto-Open Rares".
- **Always capitalized, even in a sentence:** Level (the hero's Level), Trait, Blessing, Rare / Very Rare / Signature, Risk, Careful / Steady / Bold, Depth, Storage, Market, Premium, Crowns, and skill names (Melee, Cooking).
- **Lower case in a sentence:** hero, party, hunt, gold, stamina, supplies, kill, health, mana.

## 4. Numbers, units and abbreviations

| Kind | Write | Not |
|---|---|---|
| Gold | 1,250 gp | 2500gp, 1250 gold |
| Experience | 12,500 XP | 12500xp |
| Rate | 4,200 XP/h, 310 gp/h | Experience / Hour |
| Gain, loss | +15% Damage, −8 Armor (true minus sign) | -8, minus 8 |
| Duration | 2h 35m, 45m, 10s, 3d 4h | 2 h 35 m, 02:35 |
| Age | 12m ago, 3h ago | 12 mins ago |
| Level | Level 25; Lv. 25 only where Level 25 can't fit | Level:25, L25 |
| Range | 5–15 (en dash, no spaces) | 5 - 15 |
| Estimate with near-equal ends | 1.6% | 1.5–1.6% |
| Progress | 250 / 500 (amounts), 4/4 (small counts of heroes or slots) | 250/500 |
| Item count | Turnip Juice ×730 | 730x |
| Rare chance | 1 in 1,400 | 0.0714% |
| Common chance | 38% | 1 in 2.6 |
| Estimate | about 5h | ~5.13 h |

- **Drop rates:** a percentage at 1% or more, "1 in N" below that. Don't mix the two forms for one item across screens.
- **One number, not a hair-wide range** (owner, 2026-12-23): when an estimate's two ends are 0.1% apart or less, show one number rounded to one decimal. Keep a range where the gap is real (Damage 12–18, 0.8–1.6%).
- No needless decimals. Trait effects keep their half steps (2.5%) because that is the value.
- Large numbers may shorten to 18.4k or 1.2M only where the exact number is in the tooltip. Prices are never shortened.
- **Allowed abbreviations:** XP, XP/h, HP, MP, DPS, HPS, gp, Lv., Max. No others in labels.
- HP and MP on bars and stat rows; "health" and "mana" in sentences.
- **Per hero or per party:** a bare XP/h or Profit/h is one hero's. The party total is always "Party XP/h", "Party Profit/h".

## 5. Item names and plurals

- An item's name never changes: Steel Sword, not "Wears Steel Sword".
- With a number in front, use the real plural: 10 Steel Bars, 3 Loaves of Bread. With ×, keep the singular: Steel Bar ×10. Prefer × in lists and tight places.
- Some names don't take an s: Cooked Shrimp, Iron Ore, Wheat, Leather, gloves and boots that are already plural. Take plurals from `src/data/plurals.js`. Never add an s in code.
- "1 Trait", "2 Traits". Never "Trait(s)".
- Name the gear slot in full: Body Armor, Rare Body Armor, Necklace. Not "Rare Body".
- Rarity comes before the slot: Very Rare Helmet.
- A product is named for what it is, not the work: Turnip Juice, Cooked Shrimp, Bronze Bars. Not "Press Turnip Juice".

## 6. Approved terms

### HUD and Hunt Analyzer
| Use | Not | Note |
|---|---|---|
| Hunt Analyzer | Hunt Statistics | |
| XP/h, Base XP/h | Experience / Hour, XP/h Before Bonuses | |
| Profit/h | Net Profit / Hour | after supplies |
| Party XP/h, Party Profit/h | Total XP | the party's sum |
| Loot Value, Supply Cost | Loot, Supplies | |
| Session Duration | Time, Length | |
| Kills | Slain, Monsters Killed | |
| Damage Dealt, Damage Taken, Healing Done | Dealt, Taken, Healed | |
| Stamina, Stamina Remaining | Hunting Time, Hunting Time Remaining | |
| Stamina & Supplies | Reserves | |
| Runs Out First | Depletes First, First Out | |
| Buying Food, Buying Drinks, Buying Ammo | Store Supply | state while it happens |
| Supplies Purchased | Store Buys | |
| Gold Reserve | Gold Floor, Gold to Keep | gold a hunt never spends |
| When Stamina Runs Out | If One Runs Out | see 15.7 |
| When Supplies Run Out | On Depletion | |
| When a Hero Dies or a Bag Fills | | the party's second choice, beside When Stamina or Supplies Run Out |
| Keep Hunting, Everyone Returns | The Rest Hunt On, All Come Home, Return Together | the party's two answers; the Hunt Report's button stays Continue Hunting |
| Rare Drop, Unopened Rare | Loot Acquired, Rare Seal | |
| Loot | Loot Kept, Ground Loot, Loot Retained | one list, one heading: in the hunt and in the Hunt Report |
| Other Loot, Other Gear, Materials | Junk, Common Loot | the line a hunt's ordinary loot folds into |
| Next Level | To Level 26 | time or XP to it |
| Estimated Return | Ends In | only when the party really comes home then |

### Hunting grounds and preparation
| Use | Not | Note |
|---|---|---|
| Choose Hunting Ground | Pick a Hunt | |
| Choose Next Hunt, Hunt Settings | What Next | |
| Recommended Level 5–15 | Level Requirements | nothing stops a low-Level hero, see 14.1 |
| Heroes in Range 4/4 | Party Eligibility, Eligible Heroes | same reason |
| In Range, Underleveled, Outgrown | Above Level | a hero compared with a ground |
| Maximum Level | Outgrown At | only grounds that end a hunt at a Level |
| Death Penalty | Who Can Die | |
| XP Loss on Death, Skill Loss on Death | Experience Loss | |
| Blessings 4/4 | All Four Are Blessed | |
| Risk: Bold | Risk Bold | |
| Leave Hunt | Leave, All Four | leaves with your own heroes |
| Return to Town | Come Home | |
| Retreat, Party Retreated | Fall Back, Fell Back | |

### Party and social
| Use | Not |
|---|---|
| Invitations | Invites |
| Invite (button), Accept, Decline | Ask, Take |
| Promote to Leader | Make Leader |
| Remove from Party | Remove, Kick |
| Leave Party, Disband Party | Leave, Disband |
| Transfer Leadership | Hand Over (a clan) |
| Party Bonus +15% Level XP | a gold bonus, which does not exist |
| Rare Drop Chance +6%, Level XP +4% per Share | Combat XP +4% |
| View Profile | Inspect |
| Announce (Town Crier) | Cry It |
| Party Guides | Party Guide, Sinks |
| Last Hunt | Previous Session |
| Clan | Guild |

"Your Heroes" means the account's heroes. "Party" means whoever hunts together, whoever owns them. "Leader", "Tank" and "Healer" are roles, not owners. Show a friend's hero with the player's name beside it.

### Hunt Report and Rares
| Use | Not | Note |
|---|---|---|
| Party Returned, Party Retreated | Returned Together, Party Fell Back | |
| Gold Collected | Gold Looted, Coins | coins from kills |
| XP Gained, XP Lost, Net XP Gained | XP Earned | Net only after a death; the Analyzer and every report say the same |
| Loot Value, Supply Cost, Net Profit | Profit | |
| 6 Party Levels Gained | 6 Levels Gained | summed over heroes |
| Levels Gained, Skills Advanced, Best XP/h, Personal Best | | |
| Blessing Consumed | Blessing Used | |
| Consumed · 50% Less XP Lost | Used, Loss Halved | |
| Open | Break Seal, Open It | opens one |
| Open All (5) | Break All 5 | |
| Auto-Open Rares | Auto Open, Auto-Open Seals | |
| Unopened Rare ×2 | Rare Seal ×2, 2 Sealed | |
| Left-click to open. | Click: Open | |

"Seal" is not a word for loot (Tyler, 2027-01-01: "seals/loot kept etc is just kind of confusing"). A Rare still closed is named for its rarity: Unopened Rare, Unopened Very Rare, Unopened Signature. The group is "Unopened Rares". Items whose own name holds the word keep it: Warden's Seal.

### Inventory, gear and Storage
| Use | Not | Note |
|---|---|---|
| Item Details | Item | |
| Equipment Comparison | Fits Your Heroes | |
| Equip on Aldric | Equip on Aldric · Downgrade | the verdict sits beside the button |
| Required Level 30 | Needs 30 | |
| Deposit, Withdraw | Store, Put in Storage, Put Away, Take | **one pair on every screen**, Inventory included |
| Deposit All, Withdraw All, Deposit Materials, Deposit Matching Items | Store Materials | |
| Transfer Quantity: Single, Stack | Click Moves: One, All | |
| Loot Rules, Apply Loot Rules | Loot Plan, Run Loot Plan, Dispatch Loot | |
| Select Outgrown Gear | Select Outgrown | |
| Sell for 200 gp | Sell to the Shop · 200 gp | |
| List on Market | List on the Market, Post | |
| Expand Bag (+20 Slots) | Expand Storage, Upgrade Bag | gold buys bag slots, see 14.8; Upgrade is for gear |
| Gold After Purchase, Gold After Donation | Remaining Gold, Gold After, Gold Left, Left After | Available Gold is what the player has now |

**Verdicts,** the same words in every comparison:

| Verdict | Meaning |
|---|---|
| Recommended | the best choice for this hero, by the game's own scoring |
| Upgrade | better, nothing that matters is lost |
| Trade-off | gains something and loses something; also any exchange of conditional Traits |
| Downgrade | worse, nothing gained |
| Different Build | can be worn, but changes the hero's role or weapon style |
| Cannot Equip | a real rule stops it; give the rule: "Requires Level 30." |

Comparison headings: New, Lost, and the changed stats ("−8 Attack · −7 Strength").

### Character and talents
| Use | Not | Note |
|---|---|---|
| Trait Effects, No Active Traits | No Traits Equipped | only when no Trait is worn |
| Total Hunting Time, Highest XP/h, Highest Profit/h, Next Level in 3h 12m | Time Hunted, Best XP/h | owner, 2026-12-22 review. "Hunting Time" in a narrow column |
| View Talents, View Talent Tree | Open Her Road, Open the Full Map | |
| Talent Tree, Follow Talent Tree, Points | Road, Path, Tree Points, Hearth Points | Tyler, 2026-12-25; both kinds of point are "Points" since 2026-12-28. "Tree" alone once Talent Tree has been said in the same line. Each Tree keeps its own name (Gatehouse) |
| Points Invested | Spent | |
| Available | Open Road | |
| Unlocks at Level 24 | Locked | |
| Next Unlocks | Upcoming | |
| No Rank Limit | Maximum Points: Unlimited | |
| +1 per Level | Every Level | |
| Learn Talent, Cost 1 Talent Point | Learn, Cost 1 Point | owner, 2026-12-22 review |
| Current · Level 22, Preview · Level 200 | Level 22, Level 200 | owner, 2026-12-22 review |
| All Bonuses (Talents), Lingering Effects, Offense & Defense, Damage & Efficiency | Total Bonuses, Lasting Effect, Power or Guard, Damage or Mana | owner, 2026-12-22 review |
| 0/2 Borrowed Talents | 0/2 Borrowed | |
| Show Recommended Path | Recommended Path | shows only |
| Auto-Allocate Points | Auto-pick Recommended Route, Apply Recommended Build | owner, 2026-12-22 review. On or Off; spends present and future points |
| Reset Talents, Free Until Level 40, First Reset Free, Confirm Reset | Start Over in Town | owner, 2026-12-22 review |
| Talent Guide | How This Works | |

Name a branch for what its choices share instead of repeating "Choose 1 of 3". Keep "Choose 1 of 3" only where they share nothing.

### Work
| Use | Not | Note |
|---|---|---|
| Owned: 2,190 | Held 2,190 | |
| 2,190 Available | Up to 2,190 · Turnips held | |
| Duration | Takes, Trains For | |
| XP Gained | Earnings | |
| Crafting Cost, Shop Value, Gold Saved | Worth, Saves, Profit | avoided cost is never "profit" |
| Duration before a job starts, Time Remaining once it runs | Completion Time 4:15 PM, Ready At | a length, never a clock time (owner, 2026-12-22 19:36 UTC) |
| Work Time Remaining | Work Day | |
| Resets in 4h 12m | Resets at 6:00 PM, New Day at 6:00 PM | a length, never a clock time |
| 10h Supply, 12h Supply | Hunting Day | |
| Start Cooking, Start Smithing, Start Fishing, Press Juice | Start Job | the trade's own verb |
| Available in Town | Leave the Hunt First | |
| Missing Materials | Not Enough Materials | |
| Requires Cooking 11 | Needs Cooking 11 | |
| 12 Locked Recipes | 12 More Jobs to Unlock | |

A production quote is an amount and what it covers: "Turnip Juice ×730" and "Enough for about 5h of hunting." Say "party hunting" when the figure is for the whole party.

### Market and shop
| Use | Not | Note |
|---|---|---|
| Lowest Price | Lowest Now | cheapest open listing |
| Last Sale | Last Price | one real sale |
| Typical Price | Usual Price, Average Price | live shows a median, see 14.6 |
| Above Typical, Below Typical | Above Usual Price | |
| Price Each, Quantity, Total Cost | Each, Amount, Sum | |
| Max | Max Affordable | |
| Selected | Buying | |
| Shop Pays | Shop Price | what the shop gives you |
| Sale Price, Listing Fee, Market Cut, Net Proceeds | You Receive | fee 1%, cut 4% |
| Refresh | Latest Prices | |
| Buy 100 for 18,640 gp | Buy 100 | the exact total, also across several prices |
| Bless Aldric — 16,629 gp | Buy Blessing | |
| Bless Remaining Heroes — 33,258 gp | Bless All | |
| Buy and Equip All — 3,900 gp | Buy Gear | |
| Tempering, +4 Item Levels per Rank | Temper, +1 Item Level a rank | |
| Bold Hunts Only, Death Risk | Deaths Happen On | |
| Active During Beta | On During the Beta | |
| Extra Hunting Time | Hunting Block | the service heading. Its text says "Restores 2h of Stamina." |
| Reserved | | gold a purchase leaves untouched. Not the hunt's Gold Reserve |
| Savings Goals | Saving For | only where a goal is really tracked |
| Hire Tracker — 6,480 gp | Hire | |

Never swap average, median, estimated value and last sale. Name the number for how it is calculated. Say Available, Reserved or Allocated when gold is held for something.

### Bestiary and journal
| Use | Not | Note |
|---|---|---|
| Book | Adventurer's Journal | owner, 2026-12-22: keep Book |
| 9 of 99 Creatures Discovered | Discovered 9/99 | |
| Page 5 of 99 | 5/99 | |
| Mastery | Kills | for rank progress; "641 / 2,500 Kills" |
| 1,859 kills until Quarry | 1,859 to go | |
| Rank Rewards | Proposed Rewards | |
| Quarry, Stalker, Slayer, Nemesis | | keep |
| Combat, Maximum Hit | Combat Statistics, Max Hit | |
| Rewards per Kill | | |
| Sells for 14 gp | Shop Sale | |
| House Construction, Move Trait | House Works, Moves a Trait, Trait Transfer, Carry Over | Move Trait: Tyler, 2026-12-28 |
| Anatomical Studies | Anatomy Study | |
| Undiscovered, Not Yet Found | Not Found | |

## 7. Buttons

- A verb, then what it acts on: Sell, Equip on Aldric, Deposit Materials, Reset Talents.
- A short window title such as "Upgrade Kitchen" may sit above the question when the full question does not fit the title plate.
- The button on a confirmation repeats the verb in the question. Never OK, Yes, Confirm or Proceed. The other button is Cancel.
- **Prices:** buying and selling use "for" ("Sell for 200 gp"). A service uses a dash between the action and its price ("Bless Aldric — 16,629 gp"). That dash is the only em dash in the interface.
- If the action can't be undone or ends a hunt, the confirmation says so in one sentence.
- A disabled button keeps its label. The reason is a real rule beside it or in its tooltip: "Requires Level 30.", "Available in Town".
- While the server answers: "Selling…". Never "Processing" or "Loading".

## 8. Tooltips

Order: name, what it does, current value, requirement or cost, control.

> **Unopened Rare ×2**
> Left-click to open.
> Auto-Open: Off

- Add something the screen doesn't show. If there is nothing to add, there is no tooltip.
- Two sentences at most, then label and value rows.
- "Left-click", "Right-click", "Hold" for controls. One line each.
- Explain a rule once, where the player meets it (what a guide share is, how XP loss is capped).

## 9. Notifications, confirmations, errors, empty states

- **Notification:** what happened, in one sentence, with the number. "Iron Sword sold for 200 gp." "Aldric reached Level 65." "Unopened Rare for Maela." "Maela has run out of drinks." No congratulations.
- **Supply notice:** who, what, and what happens next, from the settings actually in force. "Maela has 12 minutes of Goldenroot Tea left." "Maela is buying Goldenroot Tea for 3 gp each." "The party will return to town when Maela runs out of drinks." only when Return Together is set.
- **Death:** "Aldric was slain by Hobb." Then rows: XP Lost, Skill Progress Lost, Blessing Consumed.
- **Confirmation:** the whole act as a question. "Spend 150,000 gp to upgrade the Kitchen?" [Upgrade] [Cancel]. "Return all four heroes to Havora?" [Return to Town] [Cancel].
- **Error:** the real reason, then what to do. "Connection lost. Retrying…" "Not enough gold. 1,200 gp short." Never "Error", "Invalid", "Something went wrong".
- **Empty state:** the plain fact, and an action if there is one. "No listings." "No friends online." No jokes, no apology.

## 10. Combat, talents and Traits

A sentence, present tense, starting with what it does. State whose health, whose mana, whose attack.

1. **Damage:** "Deals 2.5% more damage while you are below 70% health." The unnamed subject is always the hero wearing it. Its own state is said to "you": "while you are above 90% health", "while 6 or more enemies attack you".
2. **Damage taken:** "Reduces damage taken by 1.5% while you are above 90% health."
3. **Healing:** "Increases healing and shields by 2.5% while …" for a Trait. A healing talent raises healing only.
4. **Whole party:** "The party deals 2.5% more damage to bosses."
5. Conditions on an enemy's health read the hero's own target: "while your target is above 70% health". Status conditions name the enemy: "to Bleeding enemies". Status names keep their capital: Burning, Bleeding, Chilled, Sick, Marked, Armor Break, Shielded.
6. A drawback is in the same sentence or the next one, never hidden.
7. Exact thresholds stay wherever the rule has one number. Where the game says "low health", the threshold moves with Risk (below 60% on Careful, 40% on Steady, 23% on Bold, lower for the tank), so write "at low health" and explain it once in a hover: "Low health means within 15% of the point where the party retreats." `talent-rows.js` NEAR_FALL_PM

**A talent** shows, in this order: what it does, current values, cost and cooldown, trade-off, requirement, next rank. Ranks don't make an ability stronger. A rank gives about 0.12% damage or damage reduction to the hero, so the next-rank line says that and nothing more.

### An ability (the owner's wording review, 2026-12-24)
The description says what happens. The rows say how strong it is. One optional line in italics says when to use it. Never mix the three.

Order: name, "Kind · Weapon", description, Damage or Healing or Shield, what else it does, Damage Type, the status it applies, Cooldown, Mana Cost, Rune, tip.

> **Kindled Edge**
> Rune Attack · Sword
> Deals fire damage to a single enemy and inflicts Burning for 6 seconds.
> Damage 150% of Basic Attack · Damage Type Fire · Applies Burning, 6s · Cooldown 8s · Mana Cost 10
> *Effective against enemies weak to fire.*

1. Open on the verb: Strikes, Deals, Restores, Grants you, Fires. Speak to "you", "your target", "your party". Never "this hero" or "the caster".
2. "A single enemy", "all adjacent enemies", "up to 3 adjacent enemies", "enemies in a short line", "your target and surrounding enemies", "you and nearby party members", "a single injured party member". No "a few", "several" or "nearby heroes".
3. A number that is known is said, and it is a token filled from the ability's own row: `{secs}`, `{hp}`. Never type it. Never "for a few seconds", "a large amount", "soon after".
4. Name the status and stop: "inflicts Bleed", "applies Chill, reducing their damage". Its hover says what it does. Every status has one name and a capital, and it lights up in the sentence by itself (`src/shell/status-words.js`).
5. "Increased damage" is enough where a row gives the share.
6. The tip is one short sentence: "Use it before a heavy attack.", "Save it for low health.", "Strongest against groups of enemies.", "Effective against enemies weak to fire." Leave it out when the rows already say it. No "Best when surrounded" on every area ability.
7. The line must be true to the code. When the code and a better sentence disagree, the code wins: Protective Ward "can only target heroes without an active shield". `tests/iron-entry.mjs` IE-SAYS holds each line to its row.
8. A damage type has one name: Fire, Ice, Poison. "Frost" is flavor, as in "a powerful lance of frost".
9. A new name is checked against every ability, status, Trait and Talent first. "Take Cover" is not "Brace", because a status and a Talent are both Braced.

### The Traits, rewritten
`{x}` is the rank's shown value. Conditions checked in `src/data/traits.js`. Three things the game does that the words must keep: a health condition on an enemy reads the hero's own target, even for an area attack; healing Traits also raise shields; the status is named Sick, not poisoned.

| Trait | Text |
|---|---|
| File Breaker | Area attacks deal {x}% more damage when they hit 3 or more enemies. |
| Soft Scale | Deals {x}% more damage to enemies weak to the attack. |
| Ram's Head | Deals {x}% more damage to enemies that resist the attack. |
| Worrier | Deals {x}% more damage to Bleeding enemies. |
| Snuffed | The party deals {x}% more damage to Chilled enemies. |
| Last File | Reduces damage taken by {x}% while you are below 70% health. |
| Bailey Stand | Reduces damage taken from bosses by {x}%. |
| Barred Door | Reduces damage taken by {x}% while 2 or more party members are below 70% health. |
| Tarred Through | Reduces damage taken by {x}% while an enemy is casting a spell. |
| First Rank | Reduces damage taken by {x}% while your target is above 70% health. |
| Pyre Tender | Increases healing and shields by {x}% while 2 or more party members are below 50% health. |
| Empty Wagon | Increases healing and shields by {x}% while you are below 15% mana. |
| Slack Water | Deals {x}% more damage while the party's health is above 95%. |
| Goaded | Deals {x}% more damage while 2 or more party members are below 70% health. |
| Keeper's Carry | Increases healing and shields on allies below 50% health by {x}%. |
| Full Wick | Spells deal {x}% more damage while you are above 80% mana. |
| Pauper's Share | Reduces damage taken by {x}% while your healer is below 30% mana. |
| Floodmark | Reduces damage taken by {x}% while an enemy is casting a spell against you. |
| Ledge Footing | Deals {x}% more damage while no party member is below 90% health. |
| Carter's Flight | Reduces damage taken by {x}% while the party's health is below 75%. |
| Scorched Grip | Deals {x}% more damage while you are below 70% health. |
| Slate Hand | Deals {x}% more damage while an enemy is casting a spell. |
| Behind the Bar | Increases healing and shields by {x}% while you are below 50% health. |
| Banked Coals | Spells deal {x}% more damage while you are below 30% mana. |
| Numbed | Reduces damage taken from Chilled enemies by {x}%. |
| Long Rite | Increases healing and shields by {x}% while the party's health is below 80%. |
| Captain's Due | Deals {x}% more damage to bosses. |
| Raised Colors | The party deals {x}% more damage to bosses. |
| Crag Shelter | Reduces damage taken by {x}% while you are below 30% mana. |
| Lime Pit | Deals {x}% more damage to Sick enemies. |
| Dunn's Warning | Increases healing and shields by {x}% while an enemy is casting a spell. |
| Early Start | Deals {x}% more damage while your target is above 70% health. |
| Banded Oath | Reduces damage the party takes by {x}% while 2 or more party members are below 50% health. |
| Lookout's Promise | Deals {x}% more damage while your tank is below 50% health. |
| Full Cellar | Increases healing and shields by {x}% while you are above 80% mana. |
| Bottom of the Quiver | Ranged attacks deal {x}% more damage with 50 or fewer arrows left. Requires starting the hunt with 100 or more. |
| Hask's Bargain | Deals {gain}% more damage while you are below 90% health, but you take {x}% more damage. |
| Stair Bearer | Increases healing and shields on your tank by {x}% while your tank is below 50% health. |
| Bolting Team | Deals {x}% more damage while the party's health is below 50%. |
| Sour Vault | Reduces damage taken from Sick enemies by {x}%. |
| Packed Ice | Reduces damage taken by {x}% while you are above 90% health. |
| Clear Head | Deals {x}% more damage while no enemy is casting a spell against you. |
| Pruning Cut | Deals {x}% more damage while your target is below 50% health. |
| Deep Roots | Reduces damage taken by {x}% while any party member is below 70% health. |
| Long Draw | Ranged attacks deal {x}% more damage while your target is above 70% health. |
| Liquor Soak | Reduces damage taken by {x}% while 2 or more enemies are casting spells. |
| Slaked Lime | Spells deal {x}% more damage to enemies weak to them. |
| Kiln Watch | Increases healing and shields by {x}% while the party's health is below 50%. |
| Bog Footing | Reduces damage taken by {x}% while you are below 50% health. |
| Drowned Oath | Deals {x}% more damage while any party member is below 50% health. |
| Candle Stub | Increases healing and shields on allies below 30% health by {x}%. |
| Seam Sense | Deals {x}% more damage while your target is below 30% health. |
| Hangman's Knot | Reduces damage taken by {x}% while 2 or more party members are below 50% health. |
| Short Drop | Deals {x}% more damage while you are below 50% health. |
| Damped Down | Increases healing and shields by {x}% while 2 or more enemies are casting spells. |
| Ash Walker | Reduces damage taken by {x}% while your target winds up an attack. |
| Low Beam | Reduces damage taken by {x}% while your target is below 50% health. |
| Rat Catcher | Deals {x}% more damage while your target is below 40% health. |
| Held Stair | Deals {x}% more damage while your tank is below 70% health. |
| Den Watch | Reduces damage taken by {x}% while your healer is below 70% health. |
| Scatter the Pack | Spells deal {x}% more damage while your target is above 60% health. |
| Briar Salve | Increases healing and shields on your tank by {x}% while your tank is below 60% health. |
| Sluice Rush | Deals {x}% more damage while the party's health is below 80%. |
| Down the Drain | Spells deal {x}% more damage while your target is below 50% health. |
| High and Dry | Increases healing and shields by {x}% while you are below 40% mana. |
| Hue and Cry | Deals {x}% more damage while any party member is below 70% health. |
| Hayloft | Deals {x}% more damage while your target is Marked. |
| Low Lamp | Spells deal {x}% more damage while you are below 50% mana. |
| Stand Between | Reduces damage taken by {x}% while any party member is below 50% health. |
| Last Light | Deals {x}% more damage while your healer is below 50% mana. |
| Spore Dust | Deals {x}% more damage to Sick enemies. |
| Covering Shot | Deals {x}% more damage while your healer is below 70% health. |
| First Blast | Spells deal {x}% more damage while your target is above 70% health. |
| Field Dressing | Increases healing and shields by {x}% while 2 or more party members are below 70% health. |

## 11. Worldbuilding

- Write like someone who has been there. One exact detail beats three adjectives.
- **Creature entries** are field-journal notes: two or three short sentences about how it lives, hunts or sounds, or what it did to someone. Leave the numbers to the stat block.
- Vary the shape. If the last entry ended on a dry last line, this one doesn't. A joke works because most entries have none.
- **Places:** what it was, who holds it now, what that means for a visitor.
- **Items:** who made it, wore it or lost it. One or two sentences, in quotation marks or italics on the card.
- Humor is dry and comes from the world. Nobody in the world knows about games, Levels or players.
- No filler names or words: Shadow, Void, Ancient, Eternal, Dark, Forgotten, mysterious, legendary, "untold", "beware".
- Named people may have a voice of their own (Tamsin at her tally). Their lines are dialogue, shown as speech. The interface around them stays plain.
- Every fact agrees with the game: where it lives, what it drops, what it is weak to.

**Good:** "Everyone looks up." It is specific, true to an ambush from the ceiling, and trusts the reader.
**Bad:** "A terrifying ancient predator that lurks in the dark depths, waiting for unwary adventurers."

## 12. Before and after

| Before | After |
|---|---|
| Who Can Die: only on Bold | Death Risk: Bold Hunts Only |
| Open Her Road | View Talents |
| All four are Blessed. A death costs 3% of a Level. | Blessings 4/4 · XP Loss on Death: up to 3% of total XP |
| I couldn't connect. Pressing it again is safe. | Connection lost. Try again. |
| Drink is low. The next hunt buys from the shop. | Low on Drinks. 12 Thin Carrot Juice left. |
| Takes 5 h and gives 730 | Turnip Juice ×730 · Duration 5h |
| Are you sure? [OK] | Disband the party? [Disband] [Cancel] |
| +2.5% damage below 70% health | Deals 2.5% more damage while you are below 70% health. |

## 13. Words to avoid

| Avoid | Use |
|---|---|
| In Progress, Processing, Running | what is happening: Hunting, Cooking, Selling… |
| Complete, Success | Finished, or the outcome |
| Configure, Enable, Disable | Set, On, Off. The window's name, Configure Action, stays |
| Valid, Invalid, Error, Failed | the real reason |
| Default, Preset, Mode, Destination, Batch, Instance, Session (alone), Server | the thing itself |
| Sync, Load, Fetch | the outcome |
| Eligible, Applicable, Retained, Acquired, Depletion | In Range, Kept, Found, Runs Out |
| Utilize, Obtain, Commence, Prior to | use, get, start, before |
| Embark, Behold, Tidings, Venture Forth | nothing; not in controls |

"Refresh" is allowed on the Market, where it does exactly that. "Session Duration" is the approved stat name.

## 14. What the game really does

Check here before writing about these. Sources are files in `set/v0.3.37`.

1. **Ground Levels are advice.** A hero under a ground's Level is warned, not refused. A few grounds end the hunt at a Level (Mill Cellar at 5). `src/data/hunts.js`, `hunt-grounds.js`
2. **Death.** Only on Bold. It costs 6% of total XP, never more than 7.5 hours of hunting at that Level, and 6% of the progress to each combat skill's next level. A hero can lose a Level, never below Level 1. `hunt-sessions.js`
3. **Blessing.** Halves both losses, so XP loss is at most 3% of total XP. One is consumed per death. Free below Level 30. "3% of a Level" is false. `blessings.js`
4. **Risk.** Careful retreats when a hero drops under 45% health, Steady under 25%. The tank's line is lower: 70% of those values. Bold retreats only when a hero drops under 7%, which is often too late to prevent a death. Bold hunts deepest, but don't write "highest rewards": it pays best in a short session, and Steady is usually ahead over a full day. `danger.js`, `docs/design/redesign/12-targets.md` C-4
5. **No classes.** The weapon sets the role. Gear needs a hero Level only, and any hero may wear any armor. Ammo, runes, food, drinks and whetstones need a skill. `gear-tiers.js`
6. **Market price.** The live figure is the median of the last 7 days' daily prices. It resists manipulation. It is not an average. `1092-market-reserved.sql`
7. **When something runs out.** One party setting covers stamina, supplies, the Gold Reserve, stop rules and a ground's maximum Level. A death or a full bag sends only that hero home. `hunt-sessions.js`
8. **Slots.** Gold expands the hero's bag. Storage grows by building chests in the House. `text/bag.js`, `house.js`
9. **Party guides.** Tracker: +6% Rare drop chance per share. Drillmaster: +4% **Level XP** per share, not skill XP. Up to 4 shares, added together. Each further share costs 1.5 times the last. Any party member can pay, every hero in the party benefits, and it lasts for the party's next hunt. No refund if the party breaks up. `group-sinks.js`
10. **Party bonus.** +15% Level XP while two or more heroes are alive at a kill. It does not apply in the Burning Tower or the Catacombs, does not raise skill XP, and there is no gold bonus. `danger.js` PAY.partyPay
11. **Talent resets** are free below Level 40. `TALENT_RESET`
12. **The day** resets at midnight UTC. Show the time left: Resets in 4h 12m. Anything still to come is a length: a job, a reset, maintenance, an opening. A time in the past, such as a chat line's, stays a clock time in the player's own zone.
13. **Mastery ranks** at 2,500, 5,000, 10,000 and 20,000 kills. `bestiary.js`

14. **Names.** A hero (3 to 20 characters) and a clan (3 to 24) may use A to Z without accents, numbers, spaces and `- ' . _`, and must start and end with a letter or number. The server refuses anything else, so an error says all of it.
15. **Stopping a job.** Finished items and their XP stay. Ingredients of sets not started come back, and so does the unused share of the fee.
16. **Blessing figures** in a hunt report are Level XP, with "+ skill XP" when skill progress was protected too.
17. **An unarmed hero in a hunt** can't equip a weapon until town. An armed hero can swap to another weapon of the same type during a hunt, so "Weapons can be changed only in town" is false.
18. **"Rare Drops" and "Unopened Rares" are different counts.** The first is plain items that only drop as Rares, in the sell confirmation. The second is unopened Rares.
19. **A yes/no test on the Action Bar** needs its own "is" (Polish "jest", Portuguese "é" or "está"), in the sentence and in the tooltip. The game turns "is" into "is not"; without it, the test and its opposite read the same. `tests/lang-pack.mjs` LP-14 checks it.

### Armor numbers before v0.3.37 (history)
Fixed: v0.3.37 went live 2026-12-22, so the words under "Since v0.3.37" below are the ones to use.

Reproduced twice on v0.3.36, the second time independently (`/mnt/project-files/language/combat-reproduction.md`). These are faults in the game or its displayed numbers, not in the words. The owner approved the fix. **Never reword a line to match a fault.** What was wrong:
- **Absorb, Dodge, Ward:** no effect on open hunting grounds. They work in the boss halls, the Burning Tower and the Unmarked Catacombs.
- **Damage reduction on capes, boots and food:** stops at about 1.7% on hunting grounds. Capes shown at 2.4% or more overstate it.
- **Elemental and physical resistance:** true up to 6.7%, then stops there on hunting grounds.
- **Gear cuts:** on hunting grounds Reinforced and Heavy lose accuracy and gain nothing. Fitted and True gain accuracy and lose nothing.

**Since v0.3.37 (live 2026-12-22).** These are the words and the facts:
- **Physical Protection** and **Elemental Protection** replace Absorb, Dodge, Ward and Damage Reduction on the hero sheet. Each is how much less damage a hit does on hunting grounds than with no gear. Boss halls, the Burning Tower and the Unmarked Catacombs use the same rules since 2026-12-24, read at the hero's own Level. Only called bosses and training dummies keep the older rules (Max Hit).
- Heavy armor protects most from physical hits, Light from elemental hits, Medium evenly. A piece's line reads "+9 Heavy armor".
- Reinforced: more protection, less accuracy. Fitted: the reverse. Heavy (weapon): more damage, less accuracy. True: the reverse.
- Capes give the full number shown, 1% to 5%, and boots add to it. A meal adds up to 1.7%, and its card shows the real number.
- Elemental resistance pieces read 6.5%.
- A talent that lowers a mana cost saves at least 1 mana. No ability costs less than 1.

Trait, Signature and talent lines are not affected.

## 15. The owner's answers, 2026-12-22

- **Book** keeps its name. Not Adventurer's Journal.
- **Workstation tiers:** Rustic, Sturdy, Artisan, Masterwork, Hearthforged, the same for every profession. "Reinforced" and "Fitted" are gear cuts (`gear-cuts.js`), so neither names a tier.
- **Global** is the chat channel for everyone. Not World.
- **Bess Tolliver** is the shopkeeper.
- **Chests:** each Storage chest holds its own items and the player can rename it. Prototype only so far; the live game has one shared Storage.
- The older writing rules and word tests follow this guide (section 17).
- **Hunt Analyzer tabs** stay Taken and Dealt, with Damage Taken and Damage Dealt in the tooltip and heading.
- **Sign-in** has no Remember Me and no player count for now.

### Farm, House and Havora (owner's reviews, 04:55 and 13:21 UTC)

These win over any older word in this guide.

| Use | Instead of |
|---|---|
| Gold Needed (every screen) | Missing Gold |
| Tavern; button Buy a Round | Round, Tavern Round |
| Town Projects | Works |
| Contributors, Other Contributors, Total Raised | Plaque, All Other Contributors, Donated |
| Remaining Daily Limit | Daily Donation Remaining, Remaining Today |
| 60,000 gp to Completion | Next Milestone: Complete, 60,000 gp |
| Next Milestone (before the last one) | Next Stage |
| Available Gold | Gold, as a label in a window that spends it |
| Gold After Purchase, Gold After Donation | Remaining Gold |
| Expected Harvest, Seeds & Water, Plots to Water | Harvest, Seeds and Water, Plots Watered |
| From Storage; No Seed Needed for a vine with harvests left | Owned |
| Next Available Flame before buying, Your Flame Begins after | Your Flame Starts |
| Fuel Required for +22% XP | Fuel to +22% |
| Recent Rounds | Last Round |
| Complete, Walls Raised | Finished, Walled |
| Next Property, Upgrade to [Property Name], View House | Next Home, Upgrade House, Open House |
| Replant, Previous Crop, Plots Left Empty, Crops Unlocked | Replant With, Same Crop, Left Empty, Unlocked |
| Requires House Deed, Requires Farmstead Deed, Requires Keep Deed | House Deed, Farmstead Deed, Keep Deed |
| Crimson Flame, Ivory Flame, Emerald Flame | Red Fire, White Fire, Green Fire |

- Great Hearth: "Change the color of the Great Hearth for 30 seconds. Everyone in Havora will see who kindled the flame."
- Tavern: "Buy a round for everyone in Havora and light up Hearth Square with 45 seconds of fireworks." With the bonus (prototype): "Buy a round for everyone in Havora. Your party deals more damage, and fireworks light up Hearth Square for 45 seconds."
- Town project: "Help the people of Havora build a new stone hall on the east bank."
- Hearthrise rows: Current XP Bonus, Next XP Bonus, Fuel Required, Next Hearthrise. **Current XP Bonus is what the next Hearthrise will give. It is not active yet**, so a line beside it says so. Below: "Flame powders change the fire's appearance only."
- The tavern's name is **The Copper Tankard** in the prototype; its tab stays Tavern.
- **Tavern bonus: prototype only.** The owner asked (14:13 UTC) for a round to give the party 5% more damage. The prototype shows Party Bonus, Damage Dealt +5% and Time Remaining. The live game gives no bonus, so its lines promise none until the bonus ships.
- Finished town project: "Once completed, the Weighhouse Hall will stand on Havora's east bank as a gathering place for merchants and travelers." Below: "This project changes the town's appearance and grants no gameplay bonuses."
- Announcement: "Drinks are on [Hero]! A round for everyone in Havora!" An announcement in the town's own voice may use exclamation marks.
- Powders: **Emberdust** (red), **Frostsalt** (white) and **Verdant Ash** (green), not Cinnabar, Quicklime and Borax (owner, 05:54 UTC). Built for v0.3.37. Portuguese: Pó de Brasa, Sal Gélido, Cinza Verdejante. Polish: Pył Żaru, Mroźna Sól, Zielony Popiół. The ids in code stay `cinnabar`, `quicklime` and `borax`. The Quicklime Wight and the Lime Kilns keep their names: there, quicklime is the real thing.

### Early game (owner's reviews, 13:46, 15:47 and 15:49 UTC; approved for building 16:21 UTC)

These win over any older word in this guide.

| Use | Instead of | Note |
|---|---|---|
| You've outgrown this hunting ground. | Ground outgrown at Level 5 | A sentence: the hunt ended at the ground's maximum Level. The number stays in Maximum Level. |
| Equip an Upgrade | Equip 1 better piece | For one upgrade. With a count, Equip Upgrades (3). |
| Receive a Blessing | Blessed | The objective only. The status on a hero stays Blessed. |
| Recommended Hunt | Next ground, Next Hunting Ground | |
| Idle in Havora | In town, idle | The hero's real location fills the name. |
| Item Details | More | Only where that is what it opens. |
| Hunt Loot | This Hunt | Heading of the loot list |
| 14 / 100 Slots | Slots 14 / 100 | Count first |
| No party messages yet. | No messages yet | The party tab. Other tabs name their own channel. |
| You're ready for a greater challenge. | (first hunt only) | The first hunt only. Later hunts keep "You've outgrown this hunting ground." |
| 4 Levels Gained | Levels gained as a sentence | 1 Level Gained for one |
| View Statistics | (none) | Button |
| Rewards Claimed Today | (none) | The Tasks list says Rewards Claimed. Hunting tasks pay automatically, so never write Ready to Claim or a Claim button for them. |
| gp/h | gp an hour |  |
| Hero Level, Melee Skill | Level, Melee beside each other | Where both stand together and could be confused |
| Heroes Available; button Recruit Heroes | Recruits Available |  |
| Giant Rats Defeated | Kill count with no name | The creature, plural, then Defeated |
| Need 140 More gp | Need 140 more | The reason beside a button. As a label and value it stays Gold Needed. |
| Send a message to Global... | Message everyone… | Names the channel |
| 214 Players Online | 214 online | In the game only. Sign-in shows no count. |
| Free Until Level 30 | Free below Level 30 | Blessings |

Not the owner's own words, but in the design they approved: the task groups are Suggested Actions, Hunting Tasks and Completed. A paid task and an opened Daily Cache read Claimed, an unopened cache Not Claimed.

Settled by the game's own rules, where the brief's example would have been false: Recommended Level and Heroes in Range (not Level Requirements and Eligible Heroes), Typical Price (not Average Price), Level XP for the Drillmaster (not combat XP), Expand Bag for bought slots (not Expand Storage), Requires Level 30 for gear (never a skill or a weapon), When Stamina or Supplies Run Out (one setting covers both).

### Recruit Heroes, ground caches, Welcome Back and the death card (approved for building, 17:38 UTC)

The owner approved the screens. The corrections below come from checking their lines against the game.

| Where | Write | Instead of | Why |
|---|---|---|---|
| Recruit, name error | Use A–Z, 0–9, spaces and - ' . _ | Letters and Numbers Only | The rule allows spaces and four marks |
| Recruit, name error | Start and end with a letter or number | (the same error) | A separate rule needs its own words |
| Recruit, count | Recruit 1 Hero, Recruit 2 Heroes, Recruit 3 Heroes | always 3 | A party of two or three recruits fewer |
| Recruit, role lines | health, mana | Health, Mana | Lowercase inside a sentence (section 3) |
| Cache window title | Cache, with the item's own name below | Strongbox | Only the Sewer drops a Strongbox. The other grounds drop a jar, a trunk, a crate and so on |
| Cache counts | Caches Left, Next Cache, 1 in 15 Caches | Strongboxes Left, Next Strongbox, 1 in 15 Strongboxes | Same |
| Cache, choosing | Choose 1 of 3 rewards. The other 2 are lost. | All 3 are kept until one is chosen. | The old line hides the cost of the choice |
| Cache, gold chosen | 1,971 gp received. | Reward added to the Inventory. | Gold does not go to the Inventory |
| Cache, possible rewards | the ground's own rows | Imbuements or Bone Chips everywhere | Remains differ by ground, and grounds from Level 40 also give Temper Kits |
| Death card button | Bless Brannoc — Free, or the price from Level 30 | Receive a Blessing | Receive a Blessing is the Task only |
| Death card, after | Blessed | Blessing Received | The status word |
| Blessing tooltip | XP Loss on Death −50%, Skill Progress Loss −50% | XP Lost at Death 50% Less | It halves both |
| Report, weapon that changes the role | Role Changes to Ranger | Berserker becomes Ranger | There are no classes. The weapon sets the role |

- A cache opens only in town, and an opened one keeps its three rewards until one is chosen, even if the window is closed.
- The death card shows the Risk and Depth the server returns. "On Steady, the party retreats before a hero dies." is true only once the Steady guarantee ships. Until then: "A death lowers Risk for the rest of the hunt."

### Training (prototype, 19:48 UTC)

| Write | Instead of | Note |
|---|---|---|
| Training Session (No Time Limit) | Session (Max 12h), Session (No Time Limit) | Session is never alone. Until the no-limit change ships, the live game stops at 12 hours |
| Gold Runs Out In 6d 11h | Gold Lasts, Gold Covers 5h of 12h | The same label before and during training |
| Ends: When Stopped | Session Length: 12h | The House Dummy, which has no fee |

## 16. Check before you hand over a screen

1. Would an experienced MMORPG player know every term? Would a first-timer follow it?
2. Does it use this guide's word, the same as every other screen?
3. Is every number and claim true in the game today?
4. Does the design already say it? Then cut it.
5. Can it be shorter without losing meaning?
6. Is it clear who acts and who is affected?
7. Can the player predict what the click does and costs?
8. Is anything cut off at 1366 × 768?
9. Would it look right in a finished commercial game?
10. Does it sound natural read aloud?

Check hover text, disabled buttons, empty lists and errors as well as the first view.

## 17. How the project's rules and tests follow this guide

The owner approved this on 2026-12-22 ("Yes, update them").

| Where | What it does now |
|---|---|
| `CLAUDE.md` §11 | points here for every word, names the two writing styles, and its sample rows use the game's real rules |
| `docs/DESIGN_STANDARDS.md` §3 | a control names its action in up to four words, title case; "Consumed upon death" is allowed; the one em dash sits between a service and its price |
| `docs/design/ui-overhaul/STYLE-GUIDE.md` | one line that points here |
| `tests/plain-words.mjs` | `CLAUSE` names the pieces of the Action Bar's sentence ("your target is Marked"), which are never drawn alone. `APPROVED` lists the terms here that a rule would refuse, each with its rule: Gold Reserve, When Supplies Run Out, Consumed upon death, Servers Online, Your Heroes and the like. New rules: `i-voice` (no "I" outside a character's line) and `spaced-unit` (2h, not 2 h) |
| `tests/plain-words.owed.json` | the older English lines those two rules found. It only shrinks: reword a line, then run `node tests/plain-words.mjs --shrink` |
| `tests/read-receipts.mjs` | the fresh reader judges interface lines and worldbuilding lines by this guide, each in its own style |
| `tests/window-rules.mjs` | runs the same rules on lines as drawn, except `spaced-unit` until its owed lines are gone |

Not automatic:
- **Tests that quote a line word for word** (`qa11-words`, `qa12`, `qa13`, `qa15`, `premium-words`, `refusal-words`, `play-gate-words`) change in the same commit as the line. What the test protects stays.
- **Portuguese and Polish** change with every changed English line, with their own reader.
- **A term a rule refuses** goes into `APPROVED` with its rule. The rule is never loosened, and the term is never turned into a sentence.
- Lines with two or more " · " are still refused. Put the facts in rows.
