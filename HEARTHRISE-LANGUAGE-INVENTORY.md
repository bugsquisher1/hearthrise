# Editorial change inventory

Companion to `HEARTHRISE-LANGUAGE-GUIDE.md`. "Already corrected" means in the prototype, not in the live game.

## Requires my decision (0)

| Where | Screen | Existing wording | Proposed wording | Reason |
|---|---|---|---|---|

## Requires mechanical verification (12)

| Where | Screen | Existing wording | Proposed wording | Reason |
|---|---|---|---|---|
| Prototype | Character and Traits | Absorb, Dodge and Ward descriptions | Hold until the rule is fixed | Measured: no effect on any open hunting ground. They work only in the boss halls and the Burning Tower (talents/armor-check.md). |
| Prototype | Character and Traits | Less damage taken on capes, boots and food | Hold until the rule is fixed | Measured: 1.7% for every one of them on hunting grounds, whatever number is shown. |
| Prototype | Character and Traits | Elemental and physical resistance above 6.7% | Hold until the rule is fixed | Measured: it stops at 6.7% on hunting grounds. |
| Prototype | Character and Traits | Reinforced, Fitted, Heavy and True descriptions | Hold until the rule is fixed | Measured: Reinforced and Heavy only lose accuracy. Fitted and True only gain it. The promised trade does not happen. |
| Prototype | Shop, Storage and Services | (none) | Deposit Matching Items | New button the owner asked for. The game has no such action yet |
| Prototype | Sign-in and Heroes | Letters, numbers, spaces, hyphens and apostrophes only. | Only letters, numbers, spaces, hyphens and apostrophes are allowed. | Full rule. The live game words this rule two ways, see Doubts |
| Live game | Hero Creation | Letters, digits and spaces only | Only letters, numbers, spaces, hyphens and apostrophes are allowed. | The game states this rule two different ways. Check which one the server accepts, then use one line. (refusal-words.js, heroes.js) |
| Live game | Hunt Report | Blessings saved {xp} | XP Protected by Blessings {xp} | Check that the figure is XP only, since a Blessing also halves skill loss. (report.js:40) |
| Live game | Inventory and Storage | Rares: {count} | Rare Seals: {count} | Check the rule for this case in the game before changing the line. (bag.js:65) |
| Live game | Inventory and Storage | Take up a weapon after the hunt | Weapons can be changed in town. | Check the rule for this case in the game before changing the line. (bag.js:163) |
| Live game | Shop, Services and Market | Each rank adds 1 item Level to a gear slot for good, even when you swap what is in it. | +1 Item Level per Rank. Ranks belong to the slot and stay when equipment changes. | Says that ranks stay with the slot. Check the wording against inactive ranks on a higher tier. (shop.js:166) |
| Live game | Work | End the job early | Ends the job. Finished items are kept. | Check what a stopped job keeps. (work.js:73) |

## Requires correction (372)

| Where | Screen | Existing wording | Proposed wording | Reason |
|---|---|---|---|---|
| Prototype | Blessing tooltip | XP Lost at Death 50% Less | XP Loss on Death −50%, Skill Progress Loss −50% | It halves both. 2026-12-22. |
| Prototype | Cache counts | Strongboxes Left, Next Strongbox, 1 in 15 Strongboxes | Caches Left, Next Cache, 1 in 15 Caches | Same. 2026-12-22. |
| Prototype | Cache window title | Strongbox | Cache, with the item's own name below | Only the Sewer drops a Strongbox. The other grounds drop a jar, a trunk, a crate and so on. 2026-12-22. |
| Prototype | Cache, choosing | All 3 are kept until one is chosen. | Choose 1 of 3 rewards. The other 2 are lost. | The old line hides the cost of the choice. 2026-12-22. |
| Prototype | Cache, gold chosen | Reward added to the Inventory. | 1,971 gp received. | Gold does not go to the Inventory. 2026-12-22. |
| Prototype | Cache, possible rewards | Imbuements or Bone Chips everywhere | the ground's own rows | Remains differ by ground, and grounds from Level 40 also give Temper Kits. 2026-12-22. |
| Prototype | Death card button | Receive a Blessing | Bless Brannoc — Free, or the price from Level 30 | Receive a Blessing is the Task only. 2026-12-22. |
| Prototype | Death card, after | Blessing Received | Blessed | The status word. 2026-12-22. |
| Prototype | HUD loot feed heading | Ground Loot | Loot | “Show Loot” is a button’s word. This is the heading of a list, so it takes the noun. |
| Prototype | Recruit, count | always 3 | Recruit 1 Hero, Recruit 2 Heroes, Recruit 3 Heroes | A party of two or three recruits fewer. 2026-12-22. |
| Prototype | Recruit, name error | Letters and Numbers Only | Use A–Z, 0–9, spaces and - ' . _ | The rule allows spaces and four marks. 2026-12-22. |
| Prototype | Recruit, name error | (the same error) | Start and end with a letter or number | A separate rule needs its own words. 2026-12-22. |
| Prototype | Recruit, role lines | Health, Mana | health, mana | Lowercase inside a sentence (section 3). 2026-12-22. |
| Prototype | Report, weapon that changes the role | Berserker becomes Ranger | Role Changes to Ranger | There are no classes. The weapon sets the role. 2026-12-22. |
| Prototype | Training | Session (No Time Limit) | Training Session (No Time Limit) | Session is never alone. 2026-12-22. |
| Prototype | Training | Gold Lasts | Gold Runs Out In | One label before and during training. 2026-12-22. |
| Prototype | Work footer | Work Hours Today 7h 40m left · New day at 6:00 PM | Work Time Remaining 7h 40m · Resets in 4h 12m | Lengths, never clock times. Owner, 2026-12-22 19:36 UTC. |
| Prototype | Work order | Takes 2 h 10 m · done 4:15 PM | Duration 2h 10m, then Time Remaining 2h 10m once started | Lengths, never clock times. Owner, 2026-12-22 19:36 UTC. |
| Live game | Account | I couldn't connect. Try again. | Connection lost. Try again. | The interface speaks as “I”. Interface language has no narrator. (account.js:21) |
| Live game | Account | I couldn't connect. Pressing it again is safe. | Connection lost. It is safe to try again. | The interface speaks as “I”. Interface language has no narrator. (account.js:48) |
| Live game | Account | I couldn't connect, so your account is still set to be deleted. Try again. | Connection lost. The account is still scheduled for deletion. Try again. | The interface speaks as “I”. Interface language has no narrator. (account.js:68) |
| Live game | Account and Market | Download my data · Delete my account · Keep my account · My listings · Hide my heroes | Download Account Data · Delete Account · Keep Account · My Listings · Hide Heroes | “My” is only useful where it separates your things from other players’ things. (account.js:16, 38, 63, market.js:8, clan.js:80) |
| Live game | Action Bar | You have no ammo. Put arrows or bolts on the bar. | No ammo. Add arrows or bolts to the Action Bar. | Conversational. A standard label or state says it faster. (bar.js:201) |
| Live game | Action Bar | Target takes {pct}% more damage for {secs} s | Increases damage taken by the target by {pct}% for {secs}s. | Standard number and time format. (bar.js:78) |
| Live game | Action Bar | Causes {status} for {secs} s | Applies {status} for {secs}s. | Standard number and time format. (bar.js:99) |
| Live game | Action Bar | You take no damage from its next attack within {secs} s | Blocks all damage from the target's next attack within {secs}s. | Standard number and time format. (bar.js:102) |
| Live game | Action Bar | Delays its next attack by {secs} s | Delays the target's next attack by {secs}s. | Standard number and time format. (bar.js:105) |
| Live game | Action Bar | {secs} s cooldown | {secs}s cooldown | Standard number and time format. (bar.js:119) |
| Live game | Action Bar | Half now, the rest over {secs} s | Restores half instantly and the rest over {secs}s. | Standard number and time format. (bar.js:128) |
| Live game | Action Bar | 1 {item} ({price} g) | Consumes 1 {item} ({price} gp) | Standard number and time format. (bar.js:139) |
| Live game | Action Bar | {price} g per {n} shots of {item} | {price} gp per {n} shots of {item} | Standard number and time format. (bar.js:143) |
| Live game | Action Bar | the ally I would heal | the ally to be healed | The interface speaks as “I”. Interface language has no narrator. (bar.js:277) |
| Live game | Action Bar | Your own first, then the store. | Uses carried supplies before buying from the Shop. | Names the action, so the player can predict what the press does. (bar.js:263) |
| Live game | Action Bar | Causes {status} for {secs} s: enemy deals {pct}% less damage | Causes {status} for {secs}s: enemy deals {pct}% less damage | Standard number and time format. (bar.js:100) |
| Live game | Action Bar | Causes {status} for {secs} s, {pct}% more damage taken | Causes {status} for {secs}s, {pct}% more damage taken | Standard number and time format. (bar.js:101) |
| Live game | Action Bar | 1 {item} per {n} casts ({price} g) | 1 {item} per {n} casts ({price} gp) | Standard number and time format. (bar.js:142) |
| Live game | Action Bar | {name}, {price} g per {n} casts, {out} | {name}, {price} gp per {n} casts, {out} | Standard number and time format. (bar.js:159) |
| Live game | Action Bar | {name}, {price} g per {n} casts | {name}, {price} gp per {n} casts | Standard number and time format. (bar.js:160) |
| Live game | Action Bar | {name}, {price} g per {n} casts, needs {needs} | {name}, {price} gp per {n} casts, needs {needs} | Standard number and time format. (bar.js:161) |
| Live game | Action Bar | {secs} s | {secs}s | Standard number and time format. (bar.js:251) |
| Live game | Action Bar | Half now, the rest over {secs} s. {lane} s cooldown. | Half now, the rest over {secs}s. {lane}s cooldown. | Standard number and time format. (bar.js:271) |
| Live game | Action Bar conditions | my HP, my mana, my target | HP, Mana, Current Target | The interface speaks as “I”: “Waiting until my HP is below 60%.” becomes “Waiting until HP is below 60%.” The words are joined into sentences, so test every combination. (condition-metrics.js:102, bar.js:276) |
| Live game | Bug report | I couldn't read that report. Add a line and send it again. | The report could not be sent. Add more detail and try again. | The interface speaks as “I”. Interface language has no narrator. (panes.js:92) |
| Live game | Bug report | On this hunt, running {lags} s behind, seat {seat} | On this hunt, running {lags}s behind, seat {seat} | Standard number and time format. (panes.js:49) |
| Live game | Burning Tower | Kill XP: 50% of hunting | XP/h: About 50% of Hunting | False as written: a kill gives 37.5%. The hour is about half. (tower.js, session-modes.js) |
| Live game | Catacomb | {room} min per room | {room}m per room | Standard number and time format. (catacomb.js:29) |
| Live game | Catacomb | {room} min | {room}m | Standard number and time format. (catacomb.js:31) |
| Live game | Chat | Message everyone… | Send a message to Global... | Names the channel Owner, 2026-12-22. |
| Live game | Chat, Friends and Party | Whose lines | Show Messages From | Conversational. A standard label or state says it faster. (social.js:8) |
| Live game | Chat, Friends and Party | Asking the Crier… | Announcing… | Conversational. A standard label or state says it faster. (social.js:12) |
| Live game | Chat, Friends and Party | You're a party of one. Invite a player or pick a hunt. | No party members. Invite a player or choose a hunting ground. | Conversational. A standard label or state says it faster. (social.js:53) |
| Live game | Chat, Friends and Party | Invites | Invitations | The approved term, the same on every screen. (social.js:56) |
| Live game | Chat, Friends and Party | No invites | No Invitations | The approved term, the same on every screen. (social.js:61) |
| Live game | Chat, Friends and Party | Waiting for an answer | Awaiting Reply | The approved term, the same on every screen. (social.js:39) |
| Live game | Chat, Friends and Party | {from}: party invite | Party invitation from {from} | Names the action, so the player can predict what the press does. (social.js:58) |
| Live game | Chat, party tab | No messages yet | No party messages yet. | The party tab. Other tabs name their own channel. Owner, 2026-12-22 13:46 UTC. |
| Live game | Clan | Invites for you | Clan Invitations | The approved term, the same on every screen. (clan.js:13) |
| Live game | Clan | Invite only | Invitation Only | The approved term, the same on every screen. (clan.js:23) |
| Live game | Clan | You founded {name}, and you lead it. | {name} was founded. | Conversational. A standard label or state says it faster. (clan.js:38) |
| Live game | Clan | It's just you so far. Invite someone by name below. | No other members. Invite players by name. | Conversational. A standard label or state says it faster. (clan.js:49) |
| Live game | Clan | Make officer | Promote to Officer | The approved term, the same on every screen. (clan.js:50) |
| Live game | Clan | Make member | Demote to Member | The approved term, the same on every screen. (clan.js:51) |
| Live game | Clan | Make leader | Transfer Leadership | The approved term, the same on every screen. (clan.js:52) |
| Live game | Clan | Make {name} the clan leader? You become an officer. | Transfer leadership to {name}? Your rank becomes Officer. | The approved term, the same on every screen. (clan.js:53) |
| Live game | Clan | Remove | Remove from Clan | The approved term, the same on every screen. (clan.js:55) |
| Live game | Clan | Withdraw | Cancel Invitation | Names what is canceled. (clan.js:65) |
| Live game | Clan | Let anyone join | Open to Everyone | Names the action, so the player can predict what the press does. (clan.js:66) |
| Live game | Clan | Leave for good | Leave Clan | Conversational. A standard label or state says it faster. (clan.js:69) |
| Live game | Clan | Your friend link | Friend Invite Link | The approved term, the same on every screen. (clan.js:73) |
| Live game | Clan | They won't show up on the lists other players see. | Hides your heroes from public lists. | Uses a pronoun for a hero or a character. (clan.js:81) |
| Live game | Combat log | Walking to {name} ({left} s) | Moving to {name} ({left}s) | Standard number and time format. (battle.js:53) |
| Live game | Combat log | {math} min | {math}m | Standard number and time format. (battle.js:55) |
| Live game | Connection | I couldn't connect. I'm trying again… | Connection lost. Reconnecting… | The interface speaks as “I”. Interface language has no narrator. (slots.js:19) |
| Live game | Connection | I couldn't connect. Press Play again. | Connection lost. Select Play to try again. | The interface speaks as “I”. Interface language has no narrator. (slots.js:21) |
| Live game | Death notice | {name} died | {name} Was Slain | The approved term, the same on every screen. (death.js:12) |
| Live game | Death notice | {name} was killed by {monster} in {ground} | {name} was slain by {monster} in {ground}. | The approved term, the same on every screen. (death.js:14) |
| Live game | Death notice | You lost {xp}. | XP Lost: {xp} | Unclear who or what is affected. (death.js:16) |
| Live game | Death notice | You dropped from Level {from} to Level {to}. | Level reduced from {from} to {to}. | Unclear who or what is affected. (death.js:26) |
| Live game | Death notice | You had no Blessing to cut the loss.{free} | No Blessing was active.{free} | Conversational. A standard label or state says it faster. (death.js:28) |
| Live game | Death notice | A Blessing was used up. | Blessing Consumed | The approved term, the same on every screen. (death.js:32) |
| Live game | Death notice | Bless again | Renew Blessing | Names the action, so the player can predict what the press does. (death.js:36) |
| Live game | Death notice | {name} is on the way back to the party | {name} is rejoining the party. | Conversational. A standard label or state says it faster. (death.js:50) |
| Live game | Death notice | You were {count} Level too low for this ground. | {count} Level below the recommended range. | “Outgrew” hides the rule. The ground has a Level limit. (death.js:59) |
| Live game | Events | ends in {mins} min | ends in {mins}m | Standard number and time format. (events.js:14) |
| Live game | Events | Ends in {mins} min | Ends in {mins}m | Standard number and time format. (events.js:17) |
| Live game | Every Trait tooltip (74) | +{pct}% damage vs targets above {hp}% health | Deals {x}% more damage to enemies above {hp}% health. | Each Trait’s sentence is in section 10 of the guide, checked against the rule in the code. |
| Live game | Every button and tab | Sentence case: Leave hunt, Take off, Sell junk | Title case: Leave Hunt, Unequip, Sell Junk | The prototypes use title case. About all live controls follow the older sentence-case rule, so this changes with each rebuilt screen. |
| Live game | Every screen | gp an hour | gp/h | Owner, 2026-12-22. |
| Live game | Factions | Swap to the {side}? | Change faction to the {side}? | Names the action, so the player can predict what the press does. (factions.js:63) |
| Live game | Farm | Grows in {hours} h. {status} | Growth Time {hours}h | Standard number and time format. (farm.js:79) |
| Live game | HUD | 214 online | 214 Players Online | In the game only. Sign-in shows no count. Owner, 2026-12-22. |
| Live game | Heroes | What the icons open | Icon Guide | Conversational. A standard label or state says it faster. (heroes.js:32) |
| Live game | Heroes | Nothing worn | No Equipment | Conversational. A standard label or state says it faster. (heroes.js:24) |
| Live game | Heroes | Worn | Equipped | The approved term, the same on every screen. (heroes.js:27) |
| Live game | Heroes | Bag worth {gold} | Bag Value {gold} | The approved term, the same on every screen. (heroes.js:42) |
| Live game | Heroes | A rename costs {price} at Level {level}. | Rename Cost {price} | The approved term, the same on every screen. (heroes.js:57) |
| Live game | Heroes | Change {name} to {typed} for {price}? | Rename {name} to {typed} for {price}? | Names the action, so the player can predict what the press does. (heroes.js:63) |
| Live game | Heroes | No refunds. Other players can take the name {name} after this. | The name {name} becomes available to other players. No refund. | Conversational. A standard label or state says it faster. (heroes.js:64) |
| Live game | Heroes | Play {name} too | Play {name} | Names the action, so the player can predict what the press does. (heroes.js:93) |
| Live game | Heroes | How this hero fights | Combat Role | The approved term, the same on every screen. (heroes.js:143) |
| Live game | Heroes | {names} joined you. They're waiting in town. | {names} joined. Waiting in town. | Uses a pronoun for a hero or a character. (heroes.js:165) |
| Live game | Heroes | Short: {what} | Missing: {what} | The approved term, the same on every screen. (heroes.js:173) |
| Live game | Heroes | Recruits Available | Heroes Available; button Recruit Heroes | Owner, 2026-12-22. |
| Live game | Heroes and HUD | In town, idle | Idle in Havora | The hero's real location fills the name. Owner, 2026-12-22 13:46 UTC. |
| Live game | Heroes and HUD | Level, Melee beside each other | Hero Level, Melee Skill | Where both stand together and could be confused Owner, 2026-12-22. |
| Live game | Hunt Loot | This Hunt | Hunt Loot | Heading of the loot list Owner, 2026-12-22 13:46 UTC. |
| Live game | Hunt Preparation | Fights as | Combat Role | The approved term, the same on every screen. (prep.js:50) |
| Live game | Hunt Preparation | Fighting style | Combat Stance | Names the action, so the player can predict what the press does. (prep.js:62) |
| Live game | Hunt Preparation | You run up to your target. | Moves into melee range of the target. | Unclear who or what is affected. (prep.js:72) |
| Live game | Hunt Preparation | Gold to keep | Gold Reserve | “Gold you wanted to keep” is a description. Gold Reserve is the term. (prep.js:76) |
| Live game | Hunt Preparation | When you're down to this much gold, you stop buying supplies. The hunt ends when they run out. You can keep up to {gold}. | Stops buying supplies when your gold falls to this amount. The hunt ends once carried supplies run out. Maximum {gold}. | “Gold you wanted to keep” is a description. Gold Reserve is the term. (prep.js:81) |
| Live game | Hunt Preparation | Fires when ready | Uses when ready | Names the action, so the player can predict what the press does. (prep.js:89) |
| Live game | Hunt Preparation | I swapped your action bar. Your gear stays the same. | Action Bar updated. Equipment unchanged. | The interface speaks as “I”. Interface language has no narrator. (prep.js:124) |
| Live game | Hunt Preparation | Ready to hunt? | Readiness | Conversational. A standard label or state says it faster. (prep.js:113) |
| Live game | Hunt Preparation | {food} in {where} is too weak here. Use {want}. | {food} ({where}) heals too little for this ground. Recommended: {want}. | Conversational. A standard label or state says it faster. (prep.js:134) |
| Live game | Hunt Preparation | Gold: {gold} gp. That lasts about {hours} h of this hunt, at {spend} gp an hour. | Gold: {gold} gp. That lasts about {hours}h of this hunt, at {spend} gp an hour. | Standard number and time format. (prep.js:210) |
| Live game | Hunt Preparation | Gold: {gold} gp. That lasts about {hours} h, at the {spend} gp an hour your last hunt cost. | Gold: {gold} gp. That lasts about {hours}h, at the {spend} gp an hour your last hunt cost. | Standard number and time format. (prep.js:211) |
| Live game | Hunt Report | How close it came | Survival | Conversational. A standard label or state says it faster. (report.js:13) |
| Live game | Hunt Report | Near death | Critical | Conversational. A standard label or state says it faster. (report.js:16) |
| Live game | Hunt Report | Lowest health {pct}% ({monster}) | Lowest HP {pct}% ({monster}) | Standard number and time format. (report.js:18) |
| Live game | Hunt Report | {names} died | Slain: {names} | The approved term, the same on every screen. (report.js:30) |
| Live game | Hunt Report | The hunt ended when you were down to the gold you wanted to keep | Gold Reserve Reached | “Gold you wanted to keep” is a description. Gold Reserve is the term. (report.js:33) |
| Live game | Hunt Report | The hunt ended when you ran out of food | Out of Food | States the condition and what resolves it. (report.js:35) |
| Live game | Hunt Report | Death cost {xp} | XP Lost {xp} | The approved term, the same on every screen. (report.js:38) |
| Live game | Hunt Report | Never fell back | No Retreats | The approved term, the same on every screen. (report.js:49) |
| Live game | Hunt Report | Fell back {count} times, last when {monster} took {name} to {pct}% health | Retreats {count} · Last Retreat: {name} at {pct}% HP ({monster}), as two rows | The approved term, the same on every screen. (report.js:53) |
| Live game | Hunt Report | The party never fell back | No Retreats | The approved term, the same on every screen. (report.js:58) |
| Live game | Hunt Report | What the bar did | Action Bar Usage | Conversational. A standard label or state says it faster. (report.js:85) |
| Live game | Hunt Report | {what} never used ({why}) | {what}: not used ({why}) | Conversational. A standard label or state says it faster. (report.js:89) |
| Live game | Hunt Report | down to the gold you wanted to keep | Gold Reserve reached | “Gold you wanted to keep” is a description. Gold Reserve is the term. (report.js:98) |
| Live game | Hunt Report | {monster} took {name} down to {pct}% health. | {monster} reduced {name} to {pct}% HP. | Conversational. A standard label or state says it faster. (report.js:109) |
| Live game | Hunt Report | Ground outgrown at Level 5 | You've outgrown this hunting ground. | A sentence: the hunt ended at the ground's maximum Level. The number stays in Maximum Level. Owner, 2026-12-22 13:46 UTC. |
| Live game | Hunt Report | (first hunt only) | You're ready for a greater challenge. | The first hunt only. Later hunts keep "You've outgrown this hunting ground." Owner, 2026-12-22. |
| Live game | Hunt Report | Levels gained as a sentence | 4 Levels Gained | 1 Level Gained for one Owner, 2026-12-22. |
| Live game | Hunt Report | (none) | View Statistics | Button Owner, 2026-12-22. |
| Live game | Hunt Report | (none) | Rewards Claimed Today | The Tasks list says Rewards Claimed. Hunting tasks pay automatically, so never write Ready to Claim or a Claim button for them. Owner, 2026-12-22. |
| Live game | Hunt summary | Coins | Gold Collected | The approved term, the same on every screen. (summary.js:22) |
| Live game | Hunt summary | {amount} per hour | {amount}/h | Standard number and time format. (summary.js:25) |
| Live game | Hunt summary | Equip {count} better pieces | Equip Upgrades ({count}) | The approved term, the same on every screen. (summary.js:35) |
| Live game | Hunt summary | Sell {count} spare pieces for {total} | Sell Outgrown Gear ({count}) for {total} | The approved term, the same on every screen. (summary.js:43) |
| Live game | Hunt summary | Sidegrade for {name} | Trade-off for {name} | The approved term, the same on every screen. (summary.js:50) |
| Live game | Hunt summary | {name} grows into it | Requires a higher Level ({name}) | Names the action, so the player can predict what the press does. (summary.js:52) |
| Live game | Hunt summary | Not your armor type | Different Build | Any hero may wear any armor, so “not your type” reads as a restriction the game does not have. (summary.js:53) |
| Live game | Hunt summary | Spare | No Upgrade | Names the action, so the player can predict what the press does. (summary.js:54) |
| Live game | Hunt summary | Next buy: {what} | Next Purchase: {what} | Names the action, so the player can predict what the press does. (summary.js:81) |
| Live game | Hunt summary | Need {short} more | Missing {short} | The approved term, the same on every screen. (summary.js:120) |
| Live game | Hunt summary | Putting it on… | Equipping… | Conversational. A standard label or state says it faster. (summary.js:158) |
| Live game | Hunt summary | Hunt on at {ground} | Continue at {ground} | Conversational. A standard label or state says it faster. (summary.js:134) |
| Live game | Hunt summary | Fell back | Retreated | The approved term, the same on every screen. (summary.js:186) |
| Live game | Hunt summary | No kills in {min} min, so try an easier ground | No kills in {min}m, so try an easier ground | Standard number and time format. (summary.js:200) |
| Live game | Hunting HUD and Hunt Analyzer | Put the {name} back | Restore {name} | Names the action, so the player can predict what the press does. (hud.js:15) |
| Live game | Hunting HUD and Hunt Analyzer | Lv | Level (or drop the word where only the number fits) | Standard count or progress format. (hud.js:30) |
| Live game | Hunting HUD and Hunt Analyzer | Your hero has no ammo, so they can't attack. | No ammo. This hero cannot attack. | Uses a pronoun for a hero or a character. (hud.js:45) |
| Live game | Hunting HUD and Hunt Analyzer | Your bar buys {item} for {price} each. | Buys {item} automatically for {price} each. | Names the action, so the player can predict what the press does. (hud.js:63) |
| Live game | Hunting HUD and Hunt Analyzer | Premium: {day} h hunting day | Premium: {day}h Stamina per day | Standard number and time format. (hud.js:76) |
| Live game | Hunting HUD and Hunt Analyzer | — online | — Players Online | Capitalization: headings, labels and buttons use title case. (hud.js:107) |
| Live game | Hunting HUD and Hunt Analyzer | Leaving in {s} s | Leaving in {s}s | Standard number and time format. (hud.js:143) |
| Live game | Hunting HUD and Hunt Analyzer | Leaves after the current fight | Leaving after the current fight. | States the condition and what resolves it. (hud.js:145) |
| Live game | Hunting HUD and Hunt Analyzer | Leave the hunt? Press Backspace again to leave, or Esc to stay. | Leave this hunt? | Names the action, so the player can predict what the press does. (hud.js:160) |
| Live game | Hunting HUD and Hunt Analyzer | Risk {stance} · Depth {depth} of {of} | Risk {stance} · Depth {depth}/{of} | Standard count or progress format. (hud.js:149) |
| Live game | Hunting HUD and Hunt Analyzer | Coins + loot/h | Loot Value/h | The approved term, the same on every screen. (hud.js:168) |
| Live game | Hunting HUD and Hunt Analyzer | Taken | Damage Taken | The approved term, the same on every screen. (hud.js:175) |
| Live game | Hunting HUD and Hunt Analyzer | Dealt | Damage Dealt | The approved term, the same on every screen. (hud.js:176) |
| Live game | Hunting HUD and Hunt Analyzer | Monsters killed | Kills | The approved term, the same on every screen. (hud.js:178) |
| Live game | Hunting HUD and Hunt Analyzer | Coins | Gold Collected | The approved term, the same on every screen. (hud.js:182) |
| Live game | Hunting HUD and Hunt Analyzer | Profit | Net Profit | The approved term, the same on every screen. (hud.js:186) |
| Live game | Hunting HUD and Hunt Analyzer | Supplies bought | Supplies Cost | The approved term, the same on every screen. (hud.js:185) |
| Live game | Hunting HUD and Hunt Analyzer | Whose numbers | Show Statistics For | Conversational. A standard label or state says it faster. (hud.js:208) |
| Live game | Hunting HUD and Hunt Analyzer | Rates in a moment | Calculating… | Conversational. A standard label or state says it faster. (hud.js:170) |
| Live game | Hunting HUD and Hunt Analyzer | {n} an hour | {n}/h | Standard number and time format. (hud.js:218) |
| Live game | Hunting HUD and Hunt Analyzer | lasts about {time} | Enough for {time} | The approved term, the same on every screen. (hud.js:222) |
| Live game | Hunting HUD and Hunt Analyzer | Premium: +{hours} h stamina cap | Premium: +{hours}h stamina cap | Standard number and time format. (hud.js:75) |
| Live game | Hunting HUD and Hunt Analyzer | Premium: {day} h hunting day ({left}) | Premium: {day}h hunting day ({left}) | Standard number and time format. (hud.js:77) |
| Live game | Hunting HUD and Hunt Analyzer | Rates after {min} min | Rates after {min}m | Standard number and time format. (hud.js:169) |
| Live game | Hunting HUD and Hunt Analyzer | Per hour: after {min} min | Per hour: after {min}m | Standard number and time format. (hud.js:171) |
| Live game | Hunting history | Whose | Hero | Conversational. A standard label or state says it faster. (hunting.js:33) |
| Live game | Hunting history | {math} min | {math}m | Standard number and time format. (hunting.js:26) |
| Live game | Hunts | Pick a hunt, then press Enter with party. | Choose a hunting ground. | The approved term, the same on every screen. (hunts.js:155) |
| Live game | Hunts | Your party leader picks the hunt. | The party leader chooses the hunting ground. | Unclear who or what is affected. (hunts.js:154) |
| Live game | Hunts | Bring party home | Return Party to Town | The approved term, the same on every screen. (hunts.js:166) |
| Live game | Hunts | Party coming home… | Party returning to town… | Conversational. A standard label or state says it faster. (hunts.js:165) |
| Live game | Hunts | You outgrew this ground at Level {level}. Pick a harder one. | Level limit reached ({level}). Choose a higher-level ground. | “Outgrew” hides the rule. The ground has a Level limit. (hunts.js:170) |
| Live game | Hunts | Can't die · Shallow | Heroes cannot die. Hunts at a shallow Depth. | Shorthand on dots. A hover line can say the rule in full. (hunts.js:197) |
| Live game | Hunts | Can't die · Backs off | Heroes cannot die. Retreats early. | Shorthand on dots. A hover line can say the rule in full. (hunts.js:201) |
| Live game | Hunts | Can die · Deepest | Heroes can die. Hunts at the greatest Depth. | Shorthand on dots. A hover line can say the rule in full. (hunts.js:199) |
| Live game | Hunts | A death made this hunt safer. | Risk lowered after a death. | Conversational. A standard label or state says it faster. (hunts.js:211) |
| Live game | Hunts | Starts at Depth 1, so it pays less at first | Starting Depth 1 | The approved term, the same on every screen. (hunts.js:219) |
| Live game | Hunts | {ground} suits you best now: about {xp} Level XP and {gold} gp an hour{each}. | Recommended: {ground} · {xp} XP/h · {gold} gp/h | Standard number and time format. (hunts.js:230) |
| Live game | Hunts | Next hunt: {ground}. It starts when you press Carry on. | Next Hunt: {ground} | The approved term, the same on every screen. (hunts.js:127) |
| Live game | Hunts | Go without {names} | Continue Without {names} | Names the action, so the player can predict what the press does. (hunts.js:251) |
| Live game | Hunts | {count} pack of {size}, respawn {secs} s | {count} pack of {size}, respawn {secs}s | Standard number and time format. (hunts.js:39) |
| Live game | Hunts | {count} packs of {size}, respawn {secs} s | {count} packs of {size}, respawn {secs}s | Standard number and time format. (hunts.js:39) |
| Live game | Hunts | {count} pack of {size} + boss, respawn {secs} s | {count} pack of {size} + boss, respawn {secs}s | Standard number and time format. (hunts.js:40) |
| Live game | Hunts | {count} packs of {size} + boss, respawn {secs} s | {count} packs of {size} + boss, respawn {secs}s | Standard number and time format. (hunts.js:40) |
| Live game | Hunts | Next ground | Recommended Hunt | Owner, 2026-12-22 15:47 UTC. Replaces Next Hunting Ground. |
| Live game | Inventory | More | Item Details | Only where that is what it opens. Owner, 2026-12-22 13:46 UTC. |
| Live game | Inventory | Slots 14 / 100 | 14 / 100 Slots | Count first Owner, 2026-12-22 13:46 UTC. |
| Live game | Inventory and Storage | Put on the bar | Add to Action Bar | Names the action, so the player can predict what the press does. (bag.js:23) |
| Live game | Inventory and Storage | Your plan opened 1 cache. | 1 cache was opened by your Loot Rules. | The approved term, the same on every screen. (bag.js:20) |
| Live game | Inventory and Storage | Loot plan | Loot Rules | The approved term, the same on every screen. (bag.js:30) |
| Live game | Inventory and Storage | Burned in the Great Hearth. Your luck rises. | Burned in the Great Hearth. Increases Luck. | The approved term, the same on every screen. (bag.js:34) |
| Live game | Inventory and Storage | Select outgrown ({count}) | Select Outgrown ({count}) | Capitalization: headings, labels and buttons use title case. (bag.js:62) |
| Live game | Inventory and Storage | Putting them away… | Depositing… | The approved term, the same on every screen. (bag.js:69) |
| Live game | Inventory and Storage | Put away {count} stack | Deposited 1 stack. | The approved term, the same on every screen. (bag.js:70) |
| Live game | Inventory and Storage | Press again to unlock for good | Unlock this outfit permanently? | Names the action, so the player can predict what the press does. (bag.js:81) |
| Live game | Inventory and Storage | This unequips {item}, because a two-handed weapon needs both hands. Press Sure? to equip. | Equipping this two-handed weapon unequips {item}. Equip it? | Names the action, so the player can predict what the press does. (bag.js:83) |
| Live game | Inventory and Storage | Give an item a loot plan in your Inventory, and Dispatch loot will sell it or store it for you. | Loot Rules sell or deposit items automatically. Set them on an item in the Inventory. | The approved term, the same on every screen. (bag.js:117) |
| Live game | Inventory and Storage | Need {gold} more to expand | Missing Gold: {gold} | The approved term, the same on every screen. (bag.js:132) |
| Live game | Inventory and Storage | Expand (+{n}) for {gold} | Upgrade Bag (+{n} Slots) — {gold} | The approved term, the same on every screen. (bag.js:133) |
| Live game | Inventory and Storage | Your hero puts it on within a minute. | Equips within one minute. | Conversational. A standard label or state says it faster. (bag.js:160) |
| Live game | Inventory and Storage | Going on: {item} | Equipping: {item} | Conversational. A standard label or state says it faster. (bag.js:161) |
| Live game | Inventory and Storage | {name} wears it now | Equipped on {name}. | Conversational. A standard label or state says it faster. (bag.js:192) |
| Live game | Inventory and Storage | {name} has it now | Given to {name}. | Unclear who or what is affected. (bag.js:208) |
| Live game | Inventory and Storage | No gifts left today | Daily gift limit reached. | States the condition and what resolves it. (bag.js:209) |
| Live game | Inventory and Storage | The shop won't buy more today | Daily Shop limit reached. | States the condition and what resolves it. (bag.js:196) |
| Live game | Inventory and Storage | Lasts {hours} h. You have {count}. | Duration {hours}h · Owned {count}, as two rows | Standard number and time format. (bag.js:216) |
| Live game | Inventory and Storage | {name} on, {hours} h | {name} applied for {hours}h. | Standard number and time format. (bag.js:222) |
| Live game | Inventory and Storage | Wear a piece here first | Equip an item in this slot first. | Conversational. A standard label or state says it faster. (bag.js:224) |
| Live game | Inventory and Storage | Suits {name} | Recommended for {name} | The approved term, the same on every screen. (bag.js:188) |
| Live game | Inventory and Storage | Lasts {hours} h. Replaces {name} ({left} left). | Lasts {hours}h. Replaces {name} ({left} left). | Standard number and time format. (bag.js:217) |
| Live game | Item | Open in Training: {hours} h of 200% {skill} XP | Open in Training: {hours}h of 200% {skill} XP | Standard number and time format. (item.js:96) |
| Live game | Market | I couldn't connect. Pressing Cancel again is safe. | Connection lost. It is safe to cancel again. | The interface speaks as “I”. (market.js:77) |
| Live game | Market | I couldn't connect. Pressing it again is safe. | Connection lost. It is safe to try again. | The interface speaks as “I”. Interface language has no narrator. (market.js:42) |
| Live game | Market | {d} min ago | {d}m ago | Standard number and time format. (market.js:18) |
| Live game | Market | {d} h ago | {d}h ago | Standard number and time format. (market.js:19) |
| Live game | Market | {d} h left | {d}h left | Standard number and time format. (market.js:23) |
| Live game | Monster | {secs} s | {secs}s | Standard number and time format. (monster.js:35) |
| Live game | Objectives | Equip 1 better piece | Equip an Upgrade | For one upgrade. With a count, Equip Upgrades (3). Owner, 2026-12-22 13:46 UTC. |
| Live game | Objectives | Blessed | Receive a Blessing | The objective only. The status on a hero stays Blessed. Owner, 2026-12-22 13:46 UTC. |
| Live game | Objectives | Kill count with no name | Giant Rats Defeated | The creature, plural, then Defeated Owner, 2026-12-22. |
| Live game | Party | Lead | Promote to Leader | The approved term, the same on every screen. (party.js:25) |
| Live game | Party | Let the front lead | Reset Party Leader | Names the action, so the player can predict what the press does. (party.js:26) |
| Live game | Party | The hero in front leads again | Reset Party Leader | Names the action, so the player can predict what the press does. (party.js:30) |
| Live game | Party | Out of stamina or supplies ({name} picks) | When Stamina or Supplies Run Out (set by {name}) | The approved term, the same on every screen. (party.js:52) |
| Live game | Party | Leave, all four | Leave Hunt (4 Heroes) | Standard count or progress format. (party.js:60) |
| Live game | Party | Press again to confirm | Confirm | Names the action, so the player can predict what the press does. (party.js:61) |
| Live game | Party | {member}: {why}. The rest hunt on. | {member} returned to town: {why}. The party is still hunting. | Conversational. A standard label or state says it faster. (party.js:93) |
| Live game | Party | {name} keeps the monsters busy so they leave the others alone. | Holds enemy attention. | Conversational. A standard label or state says it faster. (party.js:74) |
| Live game | Party | Put all your heroes in one party | Combine Heroes into One Party | Names the action, so the player can predict what the press does. (party.js:80) |
| Live game | Party | Pick a hunt | Choose Hunting Ground | The approved term, the same on every screen. (party.js:44) |
| Live game | Party | They are walking home to meet up. Then they go back out together. | Heroes return to town, form one party, then resume the hunt. | Uses a pronoun for a hero or a character. (party.js:83) |
| Live game | Return summary and alerts | Away {time} · {who} | Away for {time} | Conversational. A standard label or state says it faster. (away.js:34) |
| Live game | Return summary and alerts | {name} hunted the full time. | {name} finished the hunt. | Conversational. A standard label or state says it faster. (away.js:55) |
| Live game | Return summary and alerts | {name} died. The rest hunt on. | {name} was slain. The rest of the party is still hunting. | Conversational. A standard label or state says it faster. (away.js:59) |
| Live game | Return summary and alerts | {name} ran out of food and came home. | {name} ran out of food and returned to town. | Conversational. A standard label or state says it faster. (away.js:60) |
| Live game | Return summary and alerts | {name} came home with a full bag. | {name} returned to town. Bag is full. | Conversational. A standard label or state says it faster. (away.js:68) |
| Live game | Return summary and alerts | {name} outgrew the ground. | {name} reached the ground's Level limit. | “Outgrew” hides the rule. The ground has a Level limit. (away.js:70) |
| Live game | Return summary and alerts | {name} stopped hunting. You're down to the {gold} you wanted to keep. | {name} stopped hunting. Gold Reserve reached ({gold}). | “Gold you wanted to keep” is a description. Gold Reserve is the term. (away.js:76) |
| Live game | Return summary and alerts | {name} stopped hunting. There wasn't enough gold for more supplies. | {name} stopped hunting. Not enough gold for supplies. | States the condition and what resolves it. (away.js:66) |
| Live game | Return summary and alerts | {job}. Finished with {made} {item} and {xp} {trade} XP. | {job} finished. Received {made} {item} and {xp} {trade} XP. | States the condition and what resolves it. (away.js:87) |
| Live game | Return summary and alerts | What to do next | Suggestions | Conversational. A standard label or state says it faster. (away.js:101) |
| Live game | Return summary and alerts | Everyone is busy. Nothing needs you right now. | All heroes are active. | Conversational. A standard label or state says it faster. (away.js:103) |
| Live game | Return summary and alerts | Nothing needs you yet. There's stamina for another {time} of hunting. | Stamina remaining: {time} | Conversational. A standard label or state says it faster. (away.js:116) |
| Live game | Return summary and alerts | A task for Tamsin is done. Leave the hunt when you like, and she pays you in town. | Task complete. Collect the reward from Tamsin in town. | Conversational. A standard label or state says it faster. (away.js:104) |
| Live game | Return summary and alerts | The next hour of training costs {fee} and you have {gold}. A hunt earns the rest. | Training costs {fee} per hour. You have {gold}. | Conversational. A standard label or state says it faster. (away.js:106) |
| Live game | Return summary and alerts | Sell some loot first, so there's gold to spend. | Not enough gold. Sell loot to continue. | Conversational. A standard label or state says it faster. (away.js:107) |
| Live game | Return summary and alerts | Change Gold to keep | Change Gold Reserve | “Gold you wanted to keep” is a description. Gold Reserve is the term. (away.js:114) |
| Live game | Return summary and alerts | Best find | Best Drop | The approved term, the same on every screen. (away.js:140) |
| Live game | Return summary and alerts | {looted} in coins, {paid} on supplies | Gold Collected {looted} · Supplies Cost {paid}, as two rows | The approved term, the same on every screen. (away.js:156) |
| Live game | Return summary and alerts | Open Party and find the setting called "Out of stamina or supplies". Set it to "The rest hunt on". | Set When Stamina or Supplies Run Out to Continue Hunting in the Party window. | The approved term, the same on every screen. (away.js:171) |
| Live game | Return summary and alerts | Carry on | Continue Hunting | The approved term, the same on every screen. (away.js:223) |
| Live game | Return summary and alerts | Carry on ({n} of {free}) | Continue Hunting ({n}/{free}) | The approved term, the same on every screen. (away.js:225) |
| Live game | Return summary and alerts | Hunt again, both | Hunt Again (2 Heroes) | Standard count or progress format. (away.js:256) |
| Live game | Return summary and alerts | Hunt again, all four | Hunt Again (4 Heroes) | Standard count or progress format. (away.js:258) |
| Live game | Return summary and alerts | You're {items} short of what the last hunt used. | Missing supplies: {items} | Conversational. A standard label or state says it faster. (away.js:234) |
| Live game | Return summary and alerts | You're {items} short of what the last hunt used. Your hero won't buy more, because you asked to keep {gold}. | Missing supplies: {items}. The Gold Reserve of {gold} prevents buying more. | “Gold you wanted to keep” is a description. Gold Reserve is the term. (away.js:240) |
| Live game | Return summary and alerts | Runs the loot plan first. | Applies Loot Rules first. | The approved term, the same on every screen. (away.js:243) |
| Live game | Return summary and alerts | Wear upgrades | Equip Upgrades | The approved term, the same on every screen. (away.js:263) |
| Live game | Return summary and alerts | Keep going | Auto-continue | Names the action, so the player can predict what the press does. (away.js:266) |
| Live game | Return summary and alerts | Out of stamina or supplies | When Stamina or Supplies Run Out | The approved term, the same on every screen. (away.js:273) |
| Live game | Return summary and alerts | The rest hunt on | Continue Hunting | The approved term, the same on every screen. (away.js:274) |
| Live game | Return summary and alerts | All come home | Return Together | The approved term, the same on every screen. (away.js:275) |
| Live game | Return summary and alerts | Needs you | Needs Attention | Conversational. A standard label or state says it faster. (away.js:284) |
| Live game | Return summary and alerts | {name} won't spend the {gold} you wanted to keep. | {name} reached the Gold Reserve ({gold}). | “Gold you wanted to keep” is a description. Gold Reserve is the term. (away.js:301) |
| Live game | Return summary and alerts | {name} died and lost {xp}. | {name} was slain and lost {xp}. | The approved term, the same on every screen. (away.js:309) |
| Live game | Return summary and alerts | Home in {s} s. Keep this page open. | Returning to town in {s}s. Keep the game open. | Standard number and time format. (away.js:321) |
| Live game | Return summary and alerts | Going back in… | Returning to the hunt… | Conversational. A standard label or state says it faster. (away.js:323) |
| Live game | Return summary and alerts | Equip upgrades and go back in | Equip Upgrades and Resume Hunt | Names the action, so the player can predict what the press does. (away.js:318) |
| Live game | Return summary and alerts | {count} s | {count}s | Standard number and time format. (away.js:31) |
| Live game | Satchel | {m} min | {m}m | Standard number and time format. (satchel.js:20) |
| Live game | Services | Free below Level 30 | Free Until Level 30 | Blessings Owner, 2026-12-22. |
| Live game | Shared controls | I couldn't load this. I'm trying again… | Loading failed. Retrying… | The interface speaks as “I”. Interface language has no narrator. (controls.js:64) |
| Live game | Shared controls | Sure? | Confirm | Names the action, so the player can predict what the press does. (controls.js:73) |
| Live game | Shared controls | Delete it? | Delete this item? | Names the action, so the player can predict what the press does. (controls.js:58) |
| Live game | Shell | {m} h {m2} min | {m}h {m2}m | Standard number and time format. (shell.js:4) |
| Live game | Shell | {m} min | {m}m | Standard number and time format. (shell.js:5) |
| Live game | Shell | The Great Hearth is busy. Try again in {x} min. | The Great Hearth is busy. Try again in {x}m. | Standard number and time format. (shell.js:82) |
| Live game | Shell | Hearth powders are booked for {n} min. You weren't charged. | Hearth powders are booked for {n}m. You weren't charged. | Standard number and time format. (shell.js:124) |
| Live game | Shell | A round is already going, and you weren't charged. Try again in {x} s. | A round is already going, and you weren't charged. Try again in {x}s. | Standard number and time format. (shell.js:125) |
| Live game | Shell | The Crier is busy, and you weren't charged. Try again in {x} s. | The Crier is busy, and you weren't charged. Try again in {x}s. | Standard number and time format. (shell.js:130) |
| Live game | Shop and Services | Need 140 more | Need 140 More gp | The reason beside a button. As a label and value it stays Gold Needed. Owner, 2026-12-22. |
| Live game | Shop, Services and Market | Take off | Unequip | Names the action, so the player can predict what the press does. (shop.js:38) |
| Live game | Shop, Services and Market | Yours while Premium runs | Available with Premium | Conversational. A standard label or state says it faster. (shop.js:26) |
| Live game | Shop, Services and Market | Reading Premium… | Loading Premium… | Conversational. A standard label or state says it faster. (shop.js:54) |
| Live game | Shop, Services and Market | {hours} h left | {hours}h left | Standard number and time format. (shop.js:58) |
| Live game | Shop, Services and Market | Off. Your hunting day is {free} h. | Premium Inactive. Stamina per day {free}h. | Standard number and time format. (shop.js:60) |
| Live game | Shop, Services and Market | Bless all? {cost} One death uses them up. | Bless all heroes? {cost} A Blessing is consumed upon death. | The approved term, the same on every screen. (shop.js:76) |
| Live game | Shop, Services and Market | Dying on a Bold hunt costs you XP. A Blessing cuts that loss, and one death uses it up. | Reduces XP and skill loss on death by 50%. Consumed upon death. | The live line leaves out the skill loss, which the Blessing also halves. (shop.js:80) |
| Live game | Shop, Services and Market | The scales are empty | No Listings | The approved term, the same on every screen. (shop.js:87) |
| Live game | Shop, Services and Market | For your gold | Savings Goals | Conversational. A standard label or state says it faster. (shop.js:142) |
| Live game | Shop, Services and Market | Saving for: {what} | Savings Goal: {what} | Conversational. A standard label or state says it faster. (shop.js:150) |
| Live game | Shop, Services and Market | {who}. You'll have {left} left | Remaining Gold {left} | The approved term, the same on every screen. (shop.js:160) |
| Live game | Shop, Services and Market | Buy {count} {name} for {price}? Left after: {left} | Buy {count} {name} for {price}? Remaining Gold {left} | The approved term, the same on every screen. (shop.js:73) |
| Live game | Shop, Services and Market | Temper | Tempering | The approved term, the same on every screen. (shop.js:165) |
| Live game | Shop, Services and Market | Wear gear to temper it | Equip an item to temper this slot. | Conversational. A standard label or state says it faster. (shop.js:167) |
| Live game | Shop, Services and Market | Re-seat for {gold} | Restore Ranks — {gold} | Names the action, so the player can predict what the press does. (shop.js:178) |
| Live game | Shop, Services and Market | You need {more} more {kit} | Missing {more} {kit} | The approved term, the same on every screen. (shop.js:176) |
| Live game | Shop, Services and Market | It never sells what you wear, an upgrade or a Rare. | Equipped items, upgrades and Rares are never sold. | Unclear who or what is affected. (shop.js:199) |
| Live game | Shop, Services and Market | Offers for you | Offers Received | The approved term, the same on every screen. (shop.js:206) |
| Live game | Shop, Services and Market | Your offers | Offers Sent | The approved term, the same on every screen. (shop.js:207) |
| Live game | Shop, Services and Market | Nobody has made you an offer yet. | No offers received. | Conversational. A standard label or state says it faster. (shop.js:209) |
| Live game | Shop, Services and Market | Need {gold} more | Missing Gold: {gold} | The approved term, the same on every screen. (shop.js:285) |
| Live game | Shop, Services and Market | The shop pays | Shop Price | The approved term, the same on every screen. (shop.js:269) |
| Live game | Shop, Services and Market | Lowest now | Lowest Price | The approved term, the same on every screen. (shop.js:270) |
| Live game | Shop, Services and Market | Taking it to the scales… | Listing item… | Conversational. A standard label or state says it faster. (shop.js:274) |
| Live game | Shop, Services and Market | Took {qty} {item} from {name} | Bought {qty} {item} from {name}. | Names the action, so the player can predict what the press does. (shop.js:231) |
| Live game | Shop, Services and Market | Offer gone | This offer is no longer available. | States the condition and what resolves it. (shop.js:234) |
| Live game | Shop, Services and Market | Cancel it | Cancel Listing | Names the action, so the player can predict what the press does. (shop.js:291) |
| Live game | Shop, Services and Market | Net: {net} | Net Proceeds {net} | The approved term, the same on every screen. (shop.js:258) |
| Live game | Shop, Services and Market | Cut: {cut}% per sale | Sales Fee {cut}% | Names the action, so the player can predict what the press does. (shop.js:257) |
| Live game | Shop, Services and Market | I couldn't connect. Pressing it again is safe. | Connection lost. It is safe to try again. | The interface speaks as “I”. Interface language has no narrator. (shop.js:237) |
| Live game | Shop, Services and Market | Ended {when}. Your hunting day is {free} h. | Ended {when}. Your hunting day is {free}h. | Standard number and time format. (shop.js:59) |
| Live game | Shop, Services and Market | Hunting day: {on} h (free: {off} h) | Hunting day: {on}h (free: {off}h) | Standard number and time format. (shop.js:61) |
| Live game | Shop, Services and Market | Job time: {on} h a day (free: {off} h) | Job time: {on}h a day (free: {off}h) | Standard number and time format. (shop.js:62) |
| Live game | Talents | Got it | Continue | Conversational. A standard label or state says it faster. (talents.js:48) |
| Live game | Talents | What the shapes mean | Talent Types | Conversational. A standard label or state says it faster. (talents.js:100) |
| Live game | Talents | Start over · {price} | Reset Talents — {price} | Names the action, so the player can predict what the press does. (talents.js:37) |
| Live game | Talents | After {move} ({sec} s) | After {move} ({sec}s) | Standard number and time format. (talents.js:160) |
| Live game | Talents | Cooldown {value} s | Cooldown {value}s | Standard number and time format. (talents.js:163) |
| Live game | Talents | Effect {value} s | Effect {value}s | Standard number and time format. (talents.js:169) |
| Live game | Talents | Hold {value} s | Hold {value}s | Standard number and time format. (talents.js:170) |
| Live game | Tamsin’s tasks | Her board | Tamsin's Tasks | Uses a pronoun for a hero or a character. (tally.js:36) |
| Live game | Tower | {floor} min per floor | {floor}m per floor | Standard number and time format. (tower.js:32) |
| Live game | Training | Max session: {hours} h | Max session: {hours}h | Standard number and time format. (training.js:37) |
| Live game | Training | Gold covers {hours} of {max} h, paid hourly in advance | Gold covers {hours} of {max}h, paid hourly in advance | Standard number and time format. (training.js:38) |
| Live game | Training | Gold covers the full {max} h, paid hourly in advance | Gold covers the full {max}h, paid hourly in advance | Standard number and time format. (training.js:39) |
| Live game | Training | Training ended ({hours} h reached) | Training ended ({hours}h reached) | Standard number and time format. (training.js:55) |
| Live game | Trait transfer | Carry onto | Transfer To | Names the action, so the player can predict what the press does. (carry.js:24) |
| Live game | Trait transfer | Carry over · {gold} | Transfer Traits — {gold} | Names the action, so the player can predict what the press does. (carry.js:35) |
| Live game | Tutorial | Got it | Continue | Conversational. A standard label or state says it faster. (coach.js:17) |
| Live game | Tutorial | Fell back | Party Retreated | The approved term, the same on every screen. (coach.js:124) |
| Live game | Tutorial | Who gets hit | Threat | Conversational. A standard label or state says it faster. (coach.js:264) |
| Live game | Tutorial | Open Tamsin's tally (Q) and press Take on {label}. She pays you for the kills. | Open Tasks (Q) and select {label}. Tamsin pays for each task. | Uses a pronoun for a hero or a character. (coach.js:30) |
| Live game | Tutorial | Press Talents, then choose how your points are spent. | Open Talents and spend your points. | Conversational. A standard label or state says it faster. (coach.js:119) |
| Live game | Tutorial | Press + beside stamina to buy {hours} h for {gold} | Press + beside stamina to buy {hours}h for {gold} | Standard number and time format. (coach.js:177) |
| Live game | Welcome message | I wiped every hero for the open beta. Your account made it. Your loot did not. | All heroes were reset for the open beta. Accounts were kept. | The interface speaks as “I”. Interface language has no narrator. (share.js:68) |
| Live game | Widgets | Away, spot held {x} min | Away, spot held {x}m | Standard number and time format. (widgets.js:78) |
| Live game | Widgets | Stamina {x} min | Stamina {x}m | Standard number and time format. (widgets.js:79) |
| Live game | Work | Give all {gold} | Contribute All ({gold}) | Names the action, so the player can predict what the press does. (work.js:16) |
| Live game | Work | Blocks to buy daily | Automatic Daily Purchases | Names the action, so the player can predict what the press does. (work.js:41) |
| Live game | Work | {name} is done in {left}. The goods go to Storage. | {name} · Time Remaining {left} | The approved term, the same on every screen. (work.js:61) |
| Live game | Work | It's not done yet. {left} left. | Time Remaining {left} | Conversational. A standard label or state says it faster. (work.js:66) |
| Live game | Work | {name} can't hunt while this job runs. | {name} cannot hunt during this job. | Conversational. A standard label or state says it faster. (work.js:75) |
| Live game | Work | How long | Duration | Conversational. A standard label or state says it faster. (work.js:78) |
| Live game | Work | Makes {count} {item}. Takes {hours} and costs {fee}. | Produces {count} {item} · Duration {hours} · Cost {fee}, as rows | The approved term, the same on every screen. (work.js:90) |
| Live game | Work | {n} more jobs to unlock | {n} Locked Recipes | The approved term, the same on every screen. (work.js:101) |
| Live game | Work | Not enough materials | Missing Materials | The approved term, the same on every screen. (work.js:116) |
| Live game | Work | Needs {need} {item}, have {have} | {item} {have}/{need} | Names the action, so the player can predict what the press does. (work.js:117) |
| Live game | Work | Hunt {ground} first | Requires a hunt in {ground} | Names the action, so the player can predict what the press does. (work.js:114) |
| Live game | Work | Costs {fee} (you need {short} more) | Cost {fee} · Missing Gold {short} | The approved term, the same on every screen. (work.js:124) |
| Live game | Work | No job time left today | No Work Time Remaining Today | The approved term, the same on every screen. (work.js:24) |
| Live game | Work | You have {left} of job time left today. | Work Time Remaining Today {left} | The approved term, the same on every screen. (work.js:23) |
| Live game | Work | You bought all {max} for today. More at midnight UTC. | Daily limit reached. Resets at {local time}. | Midnight UTC means nothing to most players. Show the player’s own clock. (work.js:30) |
| Live game | Work | Last job: {name} stopped | Last Job: {name} (stopped) | Conversational. A standard label or state says it faster. (work.js:138) |
| Live game | Work | I couldn't load job prices. I'm trying again… | Prices could not be loaded. Retrying… | The interface speaks as “I”. Interface language has no narrator. (work.js:161) |
| Live game | Work | Leave the hunt first | Unavailable while hunting. | States the condition and what resolves it. (work.js:176) |
| Live game | Work | Job done | Job Finished | The approved term, the same on every screen. (work.js:184) |
| Live game | Work | Why do this? | Production Value | Conversational. A standard label or state says it faster. (work.js:187) |
| Live game | Work | Your cost: no gold, just job time | Production Cost: none | Conversational. A standard label or state says it faster. (work.js:189) |
| Live game | Work | Your cost: {cost} per 100 | Production Cost {cost} per 100 | The approved term, the same on every screen. (work.js:188) |
| Live game | Work | The shop pays {price} per 100 | Shop Value {price} per 100 | The approved term, the same on every screen. (work.js:191) |
| Live game | Work | 100 covers about {hunt} of hunting | 100 is enough for {hunt} of hunting. | The approved term, the same on every screen. (work.js:193) |

## Already corrected (595)

| Where | Screen | Existing wording | Proposed wording | Reason |
|---|---|---|---|---|
| Prototype | Book | Book | Book | You chose to keep the name on 2026-12-22. The menu, the shortcut and the tutorial already say Book. |
| Prototype | Book · Chronicle | To Unlock | Unlock Requirement | A heading, not a fragment. |
| Prototype | Book · Creature and ground pages | Hero Level 5–15 | Recommended Level 5–15 | It is advice, not a requirement. Same words as Hunts. |
| Prototype | Book · Creature page | Combat Statistics | Combat | Shorter heading. |
| Prototype | Book · Creature page | 2 s | 2s | Standard duration format. |
| Prototype | Book · Creature page, Formulas | Max Hit | Maximum Hit | Written out where there is room. |
| Prototype | Book · Formulas | Level Experience · Combat Skill Experience | Level XP · Combat Skill XP | XP everywhere. |
| Prototype | Book · Formulas | 7.5 h of hunting | 7.5h of Hunting | Standard duration format. |
| Prototype | Book · Glossary | How far the party pushes before falling back. Careful and Steady cannot end in a death. Bold can. | When the party retreats. Careful retreats below 45% health and Steady below 25%. Bold retreats only below 7% health, so heroes can die. | The real rule with its numbers. |
| Prototype | Book · Glossary | Daily hunting time: 10 hours, or 12 with Premium. A hero without stamina returns to town work. | Daily hunting time: 10h, or 12h with Premium. A hero without stamina returns to town. | A hero only returns to work if a job was running. |
| Prototype | Book · Glossary | Temper: Smithing work that makes a piece of equipment stronger… | Tempering: Strengthens one equipment slot. Each rank adds 1 Item Level and stays with the slot when the item changes. | The old text called it an upgrade to the item. It belongs to the slot. |
| Prototype | Book · Glossary | Cuts the experience lost to a death by 50%. Free below Level 30. | Halves the XP and skill progress lost on death. One is consumed per death. Free below Level 30. | Skill progress was missing, and that it is used up. |
| Prototype | Book · Glossary | Jobs: Work in town, such as smithing. A job makes goods and trains its skill. | Work: Crafting and gathering in town. Produces items and trains the skill used. | The window is called Work. |
| Prototype | Book · Glossary | such as eating below half Health. | such as eating below 50% health. | Capitals and number format. |
| Prototype | Book · Glossary | Used up by some spells. The rune shop sells more when a hero runs out. | Consumed by some spells. Sold in the shop. | Buying mid-hunt depends on the action slot’s setting. |
| Prototype | Book · Ground page | Creatures Discovered 3 / 5 | Creatures Discovered 3 of 5 | Natural count. |
| Prototype | Book · Item text | …raises your Inner Flame / a burst of Inner Flame | …raises your Luck / a burst of Luck | The game renamed this stat to Luck. The item text did not follow. |
| Prototype | Book · Item tooltip | Drop Chance 1 in 1,416 · Average 1 in 1,416 kills | Drop Chance 1 in 1,416 | Would have repeated the same number. |
| Prototype | Book · Item tooltip | Used to build the House | Used for House construction | Approved term. |
| Prototype | Book · Item tooltip | Used to move Traits to another piece of gear | Used to transfer a Trait to another item | Approved term, and one Trait at a time. |
| Prototype | Book · Loot | 0.07% · 6.0% | 1 in 1,416 · 6% | Rare drops as odds, common drops as a percentage. |
| Prototype | Book · Loot | Trait Material | Trait Transfer Material | “Trait Material” did not say what it is for. |
| Prototype | Book · Mastery | Anatomy Study | Anatomical Studies | Matches Field Studies. |
| Prototype | Book · Mastery | 641 Kills · 1,859 to Quarry | 641 / 2,500 Kills · 1,859 kills until Quarry | Progress and goal in one line. |
| Prototype | Book · Mastery tooltip | Locked | Not Yet Earned | The kill count under it says how to earn it. |
| Prototype | Book · Page foot | Discovered 9 / 99 | 9 of 99 Creatures Discovered | Says what is counted. |
| Prototype | Book · Page foot | 5 / 99 | Page 5 of 99 | Cannot be mistaken for progress. |
| Prototype | Book · Rare Drops | Not Found | Not Yet Found | “Not Found” reads as an error. |
| Prototype | Book · Skills | Maximum Level: None | Maximum Level: No Limit | “None” could mean there is no Level. |
| Prototype | Book · Skills | Health and access to harder hunting grounds | Health, equipment and talent points | No hunting ground is locked by Level. Equipment and talent points are. |
| Prototype | Character | Next Level 3 h 12 m | Next Level in 3h 12m | Owner's words |
| Prototype | Character | Best XP/h, Best Profit/h | Highest XP/h, Highest Profit/h | Owner's words, and the same for profit |
| Prototype | Character | Time Hunted | Total Hunting Time. "Hunting Time" where the column is narrow | Owner's words |
| Prototype | Character | Experience Lost | XP Lost | Guide |
| Prototype | Character | 40 h, 2.0 s, 3.2 Tiles / s | 40h, 2s, 3.2 tiles/s | Guide |
| Prototype | Character | No Traits | No Active Traits | Guide |
| Prototype | Character | Home and Renown | House and Renown | The House is the game's name for it |
| Prototype | Character | Critical hits deal double damage. | The chance for a basic attack to deal 50% more damage. Abilities do not critically hit. | combat.js critMult 1.5. The old line was wrong |
| Prototype | Character | (none) | Next Milestone, Upcoming Milestones, Permanent, 42m Left, Ends in 1d 14h | New labels for the owner's review points |
| Prototype | Character and Traits | to enemies above 70% health | while your target is above 70% health | The game reads the hero’s own target, even for an area attack (conditions.js target_hp_pct). |
| Prototype | Character and Traits | Increases healing (Traits) | Increases healing and shields | Healing Traits also raise shields (amount.js healAmount). Healing talents do not. |
| Prototype | Character and Traits | poisoned enemies | Sick enemies | Sickness is the status the Trait checks (traits.js, statuses.js). Poison is a different one. |
| Prototype | Chat | Cry It for 1,000 gp | Announce — 2,000 gp | Plain verb; the example is the day's second. Checked in the game code. |
| Prototype | Chat | Today 1 / 3 | Announcements 1/5 | The limit is 5 a day an account. Checked in the game code: src/data/gold-sinks.js. |
| Prototype | Chat | (missing) | The price doubles with each announcement and returns to 1,000 gp daily. | 1,000 / 2,000 / 4,000 / 8,000 / 16,000 gp. Checked in the game code. |
| Prototype | Chat | Confirm 1,000 gp | Announce this message for 2,000 gp? [Cancel] [Announce] | Question names the action |
| Prototype | Chat | Write the message first. | Enter a message to announce. | Tone |
| Prototype | Chat | Global is busy. Next message in 8 s. | Slow mode. Next message in 8s. | Standard term |
| Prototype | Chat | Filters, 2 Off | Filters (2 Hidden) | Clear state |
| Prototype | Chat | Dealt / Taken / Heals / Experience | Damage Dealt / Damage Taken / Healing / XP | Full terms |
| Prototype | Chat | Global (live game) and World (Hunting HUD) | Global | You chose Global on 2026-12-22. The Hunting HUD says it too now. |
| Prototype | Clan | Joining | Membership | Names the setting |
| Prototype | Clan | Make Officer / Make Member | Promote / Demote | Standard terms |
| Prototype | Clan | Make Leader | Transfer Leadership; Transfer leadership to Orla? Your rank becomes Officer. | States the consequence |
| Prototype | Clan | Remove | Remove from Clan | Names the place |
| Prototype | Clan | Withdraw | Cancel Invitation | Names the thing |
| Prototype | Clan | Found Clan for 100,000 gp | Found Clan — 100,000 gp | Price format. Checked in the game code: price. |
| Prototype | Clan | Name or tag already taken. | That name or tag is already in use. | Sentence |
| Prototype | Clan | Nothing Found | No Matching Clans | Says what |
| Prototype | Farm and House | Work to Do / Whole Field | Tend the Field — 600 gp | One action with its price on the button |
| Prototype | Farm and House | Plant With: Same crop | Replant With: Same Crop | Title case; it replants after the harvest |
| Prototype | Farm and House | Seeds Held, Seeds Used, Seeds Bought | Seeds Owned; Plant Turnip ×1: Seeds owned, or the price | Owned is the guide's word; the price stands beside the crop it buys |
| Prototype | Farm and House | None right now | None ready | Short state |
| Prototype | Farm and House | Stays Empty | Left Empty | Plain label for plots without a seed |
| Prototype | Farm and House | Each plot gets back what grew there | Replants each plot with its last crop | Clear effect |
| Prototype | Farm and House | Grows twice as fast for 2 h | Doubles growth for 2h | Watering rule, guide time format |
| Prototype | Farm and House | Harvests a Seed | Harvests per Seed, Harvests Remaining | Familiar form, and what is left on a vine |
| Prototype | Farm and House | Grade, Next Grade Grows | Soil Grade, Next Grade Unlocks | Names the thing; Unlocks is the guide's word |
| Prototype | Farm and House | Every hero (Shared By) | Collected By | States who may harvest |
| Prototype | Farm and House | Improve Soil · price | Improve Soil — 510 gp | Price format |
| Prototype | Farm and House | (none) | House Deed, Farmstead Deed, Manor Deed, Keep Deed, Castle Deed | Names what unlocks a plot or a room |
| Prototype | Farm and House | Gold After | Remaining Gold, or Missing Gold when short | Owner's words |
| Prototype | Farm and House | Held | Owned | Guide wording |
| Prototype | Farm and House | Buy Chest | Expand Storage (+100) — 350,000 gp | Same words as the Storage window |
| Prototype | Farm and House | Save for This Work | Set as Savings Goal | Same words as the Shop |
| Prototype | Farm and House | Follows the highest hero Level | Price Based On: Highest Hero Level | Label and value |
| Prototype | Farm and House | Looks only, no stats | Cosmetic only | Familiar term |
| Prototype | Farm and House | Food and drink effects last longer, Usual length | Extends food and drink effects; Food and Drink Duration +40% | States the effect and the number |
| Prototype | Farm and House | Training with no hourly fee, In Use, Heroes at Once | Trains without an hourly fee, Training Now, Capacity | Familiar terms |
| Prototype | Farm and House | Next Unlock, Opens | Unlocks | One word for one thing |
| Prototype | Farm and House | Fully built, Complete home | Fully Upgraded | Guide wording |
| Prototype | Farm and House | Not built, All built | Not Built, All Built | Title case labels |
| Prototype | Friends | In Party | In Your Party | Owner |
| Prototype | Friends | In Town | In Havora | Owner. One town exists today |
| Prototype | Friends | Offline | Last online 2h ago | Owner. in the prototype. The server stores the time but does not send it |
| Prototype | Friends | More | Actions | Owner |
| Prototype | Friends | Inspect | View Profile; window title Character Profile | Owner's "public profile". Live calls it Inspect |
| Prototype | Friends | Friend Link | Friend Invite Link | Owner |
| Prototype | Friends | Withdraw | Cancel Request | Names the thing |
| Prototype | Friends | Report | Report Player | "Hunt Report" is another thing |
| Prototype | Friends | While Blocked | Blocking a Player | Heading as a noun |
| Prototype | Friends | Yes. Bring Hale and Osric. (Wren in chat) | Yes. Bring Osric. | Wren and Hale are heroes of one player |
| Prototype | HUD | Continue Hunting · Return Together · Hunt Report · Hunt Prep · Leave Hunt | (unchanged) | Already the brief's words |
| Prototype | HUD, every clock | 2 h 35 m, 7 m | 2h 35m, 7m | Section 1 number format |
| Prototype | Havora | (new) | Throw Cinnabar — 2,000 gp · Buy a Round — 5,000 gp · Donated · Next Stage · Remaining Today · Minimum donation: 100 gp · Fuel to Next Bonus | New screen, written to the guide. |
| Prototype | Heroes | 9 h 40 m · 12 m ago | 9h 40m · 12m ago | Standard duration format. |
| Prototype | Heroes · Alerts tab | No alerts from Brannoc. | No alerts. | The panel already shows the hero. |
| Prototype | Heroes · Alerts tab | Alerts from the hero on screen also show over the hunt. The rest wait here. | (removed) | Standing instruction. |
| Prototype | Heroes · Alerts tab | Drink is low. 12 Thin Carrot Juice left. The next hunt buys from the shop. | Low on Drinks. 12 Thin Carrot Juice left. | The purchase depends on each action slot’s setting, so it is not promised here. |
| Prototype | Heroes · Alerts tab | Bear Claw, from a Brook Bear. Equip it from the Hunt Report. | Bear Claw dropped by a Brook Bear. | Outcome only. |
| Prototype | Heroes · Alerts tab | Title earned · Brookwarden. Claim it for 400 gp. | Title Earned · Brookwarden. Claim for 400 gp. | Title Case heading. |
| Prototype | Heroes · Alerts tab | Rename needed | Rename Required | Standard term. |
| Prototype | Heroes · Alerts tab | A Game Master reset this name. The new one is free. | A Game Master reset this hero’s name. The new name is free. | Clear subject. |
| Prototype | Heroes · Footer | 4 of 4 heroes | Heroes 4/4 | Label and value. |
| Prototype | Heroes · Footer | Parties 4 of 4 in a party | In a Party 4/4 | Said “party” twice. |
| Prototype | Heroes · Footer | Playing now 2 hunting, 1 working | Hunting 2 · Working 1 | “Playing now” is player-count language. |
| Prototype | Heroes · Footer | 5,200 gp shared | Account Gold 5,200 gp | Says whose gold it is. |
| Prototype | Heroes · Hero tab | Now · Doing · Hunted · Time Left | Status · Activity · Session Duration · Time Remaining | Standard terms. |
| Prototype | Heroes · Hero tab | Ready to Hunt: ✓ Yes | Readiness: ✓ Ready to Hunt | Works for the unready case too: Readiness: ! Low on Drinks. |
| Prototype | Heroes · Hero tab | Health / Mana | HP / MP | Stat rows use the abbreviations. |
| Prototype | Heroes · Hero tab | Bag Worth: Counted after the hunt | Bag Value: Available After the Hunt | Natural wording. |
| Prototype | Heroes · Hero tab | Gold: Shared by the account | Gold: Account-wide | The genre’s term. |
| Prototype | Heroes · Hero tab | Open Character | View Character | Same verb as View Talents. |
| Prototype | Heroes · Hero tab | Show switches the screen to this hero. The others keep playing on the server. | (moved to the View Hero tooltip) | Standing instruction with server talk. |
| Prototype | Heroes · Recruits | 3 recruits join in one press at Level 5. Shown only while the account has fewer than four heroes. | Unlocks at Level 5. Adds 3 heroes to the account. | Design notes shown to the player. |
| Prototype | Heroes · Rename tab | Available: After the hunt · Aldric is hunting. Rename after the hunt. | Available: After the Hunt | Said the same thing twice. |
| Prototype | Heroes · Rename tab | 880 gp at Level 7 | 880 gp | The Level is on the same panel. |
| Prototype | Heroes · Rename tab | Renames Today: 0 of 1 | Renames Today: 0/1 | Small counts use a slash. |
| Prototype | Heroes · Rename tab | A name is 3 to 20 letters, numbers and spaces. No refunds. Other players can take the old name after this. | 3–20 letters, numbers or spaces. No refund. The old name becomes available to other players. | Shorter, and states the consequence precisely. |
| Prototype | Heroes · Rename tab | Type a name | Enter Name | Standard control. |
| Prototype | Heroes · Rename tab | Pay 880 gp / Save Name | Rename for 880 gp / Rename | The confirming button repeats the action. |
| Prototype | Heroes · Rename tab | Confirm · Change: Aldric to Aldwin · Pay: Nothing | Rename Aldric to Aldwin? · Cost: Free | An explicit question instead of a generic heading. |
| Prototype | Heroes · Rename tab | Back | Cancel | Standard pair for a confirmation. |
| Prototype | Heroes · Roster | Working: Press Turnip Juice | Making Turnip Juice | A product name, not an instruction. |
| Prototype | Heroes · Roster | Leads a party of 4 | Party Leader | The standard term. Party size is in the footer. |
| Prototype | Heroes · Roster | In Aldric’s party | Aldric’s Party | A label. |
| Prototype | Heroes · Roster | No party | No Party | Title Case for statuses. |
| Prototype | Heroes · Roster | Not ready: Drink | Low on Drinks | Gives the reason in natural words. |
| Prototype | Heroes · Roster | 2 h 40 m hunted | Session 2h 40m | Matches Session Duration. |
| Prototype | Heroes · Roster | 40 m left | 40m Remaining | One word for time left. |
| Prototype | Heroes · Roster | Bag worth 1,240 gp | Bag 1,240 gp | Short enough that the price is never cut off at 1366 × 768. |
| Prototype | Heroes · Roster | Show | View Hero | Names what the click does. Its tooltip adds “Other heroes keep hunting and working.” |
| Prototype | Heroes · Tabs | Alerts · 1 | Alerts (1) | Standard counter. |
| Prototype | Hunt Analyzer | When a Hero Runs Out of Stamina | When Stamina Runs Out | Section 2 |
| Prototype | Hunt Analyzer tabs | Taken · Dealt | Taken · Dealt on the tab, Damage Taken · Damage Dealt in the tooltip and heading | Owner, 2026-12-22. Short tabs, full words in the tooltip and heading. |
| Prototype | Hunt Report | 7 h 40 m | 7h 40m | The guide’s term. |
| Prototype | Hunt Report | Profit | Net Profit | The guide’s term. |
| Prototype | Hunt Report | Gold Looted | Gold Collected | The guide’s term. |
| Prototype | Hunt Report | XP Gained (after a death) | Net XP Gained; the hover shows XP Earned, XP Lost, Net XP Gained | The guide’s term. |
| Prototype | Hunt Report | 7 Levels Gained | 7 Party Levels Gained (one hero: 4 Levels Gained) | The guide’s term. |
| Prototype | Hunt Report | Returned Together / Party Fell Back | Party Returned / Party Retreated | The guide’s term. |
| Prototype | Hunt Report | Stamina Spent / Stamina Left | Out of Stamina / Stamina Remaining | The guide’s term. |
| Prototype | Hunt Report | Ground Outgrown at Level 5 | You've outgrown this hunting ground. | Owner, 2026-12-22 13:46 UTC. Replaces Level Limit Reached. |
| Prototype | Hunt Report | Break All Rare / Break All Seals | Open All Rare (9) / Open All (14) | The guide’s term. |
| Prototype | Hunt Report | Auto Open | Auto-open Seals | The guide’s term. |
| Prototype | Hunt Report | Continue | Continue Hunting | The guide’s term. |
| Prototype | Hunt Report | Aldric, Hobb, Depth 17 + Death Penalty | Aldric was slain by Hobb. + XP Lost | Brief says "Foreman Hobb", the game's name is "Hobb" (monsters.js) |
| Prototype | Hunt Report | Used, Penalty Halved | Consumed · 50% Less XP Lost | Checked in the game code: blessings.js cutPm 500. It also halves skill progress lost. |
| Prototype | Hunt Report | Sidegrade, Situational | Trade-off (with the Trait's condition under it) | The guide’s term. |
| Prototype | Hunt Report | Best Upgrade | Recommended | The guide’s term. |
| Prototype | Hunt Report | Not a Fit | Cannot Equip + Requires Level 50, or Different Build + Healer becomes Ranger | Checked in the game code: gear needs Level only; a weapon sets the role. |
| Prototype | Hunt Report | Shield beside a two-handed weapon | Downgrade + Unequips Maple Bow | Checked in the game code: gear-gate.js. |
| Prototype | Hunt Report | Rare Body | Rare Body Armor | The guide’s term. |
| Prototype | Hunt Report | +2.5% damage vs targets above 70% health | Deals 2.5% more damage to enemies above 70% HP. | Checked in the game code: traits.js early_start. |
| Prototype | Hunt Report | -2.5% damage taken vs bosses | Reduces damage taken from bosses by 2.5%. | Checked in the game code: bailey_stand. |
| Prototype | Hunt Report | +2.5% healing while an enemy is casting | Increases healing by 2.5% while an enemy is casting. | Checked in the game code: dunns_warning. |
| Prototype | Hunt Report | +1.5% damage while no party member is below 90% health | Deals 1.5% more damage while no party member is below 90% HP. | Checked in the game code: ledge_footing. |
| Prototype | Hunt Report | -1.5% damage taken while the target is winding up | Reduces damage taken by 1.5% while the target winds up an attack. | Checked in the game code: ash_walker. |
| Prototype | Hunt Report | Below 30% health: gain a shield for 25% of max health (60 s cooldown) | Grants a shield worth 25% of maximum HP when a hit leaves the hero below 30% HP. 60s cooldown. | Checked in the game code: signatures.js cairn_belt. |
| Prototype | Hunts | 9 h 40 m | 9h 40m | Standard duration format. |
| Prototype | Hunts | Level Requirements, Eligible Heroes (from the brief) | Recommended Level, Heroes in Range | The game warns a low-Level hero but still lets the hero in, so “requirement” would be false. |
| Prototype | Hunts · Actions | Enter button disabled when every hero is under the ground’s Level | Always available | The disabled button claimed a rule the game does not have. |
| Prototype | Hunts · Actions | Enter with party | Enter with Party | Title Case on buttons. |
| Prototype | Hunts · All tabs | Above Level | Underleveled | The tag sits beside a hero’s Level, where “Above” read as the opposite. |
| Prototype | Hunts · Creatures tab | Everywhere here / Roams the middle depths / Seen deeper in / Boss of the ground | Common / Uncommon / Rare / Boss | The lines repeated the rarity and claimed depths the game does not set. |
| Prototype | Hunts · Creatures tab | Rare · 13 above | 13 Levels Higher | “Above” had no subject. |
| Prototype | Hunts · Creatures tab | Hover a creature in the Book for its full page. Levels are the creature's, not a requirement. | (removed) | Standing instruction. The row already shows whose Level it is. |
| Prototype | Hunts · Death Penalty | Death: Possible · Experience Loss: 6% of Level XP* · Skill Loss: 6% toward next level | Death Risk: Yes · XP Loss on Death: up to 6% of total XP* · Skill Loss on Death: 6% of level progress | Approved terms. With all four Blessed the rows show the real halved figures, 3% and 3%. |
| Prototype | Hunts · Death Penalty | *At most 7.5 h of hunting. Blessings cut both. A death can take a Level, never below Level 1. | *Never more than 7.5h of hunting. A Blessing halves both losses and is consumed. A hero can lose a Level. | Says how much a Blessing saves and that it is used up. |
| Prototype | Hunts · Death Penalty | Death: Not Possible · Experience Loss: None | Death Risk: None | Two rows said the same thing. |
| Prototype | Hunts · Empty state | Pick a ground on the chart. | Choose a hunting ground. | Approved verb and term. |
| Prototype | Hunts · Hunting Grounds list | No ground in range for this party here. | No recommended ground in this region. | “Here” was unclear. |
| Prototype | Hunts · Hunting Grounds list | 5 outgrown grounds / Hide outgrown grounds | Show Outgrown (5) / Hide Outgrown | A control starts with a verb. |
| Prototype | Hunts · Hunting Grounds list | Mill Cellar: Level 1–8 | Mill Cellar: Level 1–4 | The game’s own range. The hunt ends at Level 5. |
| Prototype | Hunts · Loot tab | Rare Drop / Equipment / Material under every item | (removed) | The section heading already says it. |
| Prototype | Hunts · Loot tab | Chances are per kill of the creature that carries it. Rares drop from Level 1. | Drop chances are per kill. | Shorter. The second sentence answered a question nobody on this screen has. |
| Prototype | Hunts · Notification | Sending the party to The Sewer at Steady Risk. The server answers with the hunt, and the Hunting HUD opens. | The party is entering The Sewer. Risk: Steady. | No server talk. |
| Prototype | Hunts · Overview tab | Entry Requirements: Level Range 5–15 | Recommended Level 5–15 | The game warns a low-Level hero and lets the hero in. Nothing is required. |
| Prototype | Hunts · Overview tab | Party Eligibility ✓ 4 / 4 | Heroes in Range ✓ 4/4 | “Eligible” describes a gate the game does not have. Now counts heroes inside the range, not only above its lower end. |
| Prototype | Hunts · Overview tab | Party: 4 Heroes | Party Size: 4 Heroes | The section is already called Party. |
| Prototype | Hunts · Overview tab | Starts at Depth 1 | Starting Depth 1 | A noun label like the other rows. |
| Prototype | Hunts · Overview tab | Hunting Est. per Hero | Estimates per Hero | No shortened words in a heading. |
| Prototype | Hunts · Overview tab | From the party's recent hunts at this Risk. / Beyond this party's reach for now. | Based on recent hunts at this Risk. / No estimate available. | Plain. The second line guessed at the party’s strength. |
| Prototype | Hunts · Place descriptions | Rats and slime, nothing that bites back hard. Where a party learns to hunt. | The miller wants his grain back, and the rats have other plans. | “Where a party learns to hunt” is tutorial talk. Uses the Chronicle’s miller. |
| Prototype | Hunts · Place descriptions | Kobolds work the grates; something larger spins in the cistern. | Kobolds work the grates, and something larger spins in the cistern. | No semicolons. |
| Prototype | Hunts · Place descriptions | Packs hit together and run when one falls. Open ground, so the healer stays busy. | If you can hear one of them, the others have already heard you. | Removes tactics advice the game does not back up, keeps the menace. |
| Prototype | Hunts · Place descriptions | Poachers run the sluices; the bears do not care who holds them. | Poachers moved in for the bears. The bears have not moved out. | No semicolons. In the game goblins work the stream, poachers came for the bears. |
| Prototype | Hunts · Place descriptions | The gallows field outside the west gate. Nothing here belongs to a young party. | The gallows field outside the west gate. Graves here do not stay full for long. | A warning about Level inside the lore. Now points at the body takers who hunt here. |
| Prototype | Hunts · Preparation tab | Before Entering | Party Supplies | Names the contents. |
| Prototype | Hunts · Preparation tab | Blessing: ✓ Blessed | Blessing: ✓ Active | The label already says Blessing. |
| Prototype | Hunts · Preparation tab | When Carried Supplies Run Out · Food: Salted Shrimp from the shop | When Supplies Run Out · Buying Food: Salted Shrimp | Approved terms. |
| Prototype | Hunts · Preparation tab | 3 to 5 gp each | 3–5 gp each | Range format. |
| Prototype | Hunts · Preparation tab | The hunt keeps going on shop supplies and ends when the Gold Reserve is reached. | Buying stops at the Gold Reserve. The hunt ends when supplies run out. | Matches the real order: buying stops first, then the hunt ends when the last supplies are gone. |
| Prototype | Hunts · Preparation tab | Loadout | Combat Settings | The rows are fighting style, target and chase, not equipment. |
| Prototype | Hunts · Preparation tab | Set in the Hunting HUD. Rares can be equipped in a hunt. | Change these during a hunt from the action bar. | The second sentence had nothing to do with these rows. |
| Prototype | Hunts · Risk | Careful: No Death · Shallow | Careful: Retreats at 45% HP | Says how the choices differ, with the game’s own numbers (danger.js). |
| Prototype | Hunts · Risk | Steady: No Death · Deeper | Steady: Retreats at 25% HP | Same. |
| Prototype | Hunts · Risk | Bold: Death Risk · Deepest | Bold: Heroes Can Die | States the consequence. The tooltip gives the full rule. |
| Prototype | Hunts · Risk | Highest difficulty and rewards. The party does not retreat to prevent a death. Heroes can die. | Hunts at the greatest Depth. The party retreats only when a hero drops below 7% health. Heroes can die. | Bold does retreat, below 7% health, and Steady usually earns more over a full day. (danger.js, 12-targets.md C-4) |
| Prototype | Item Details | Item | Item Details | Section 6 |
| Prototype | Item Details | Fits Your Heroes | Equipment Comparison | Section 6 |
| Prototype | Item Details | Wears Steel Sword | Steel Sword | Section 6 |
| Prototype | Item Details | Leather is not for a Healer | Requires Level 30 · Current Level 28 | Any hero can wear any armor. Only the Level is a requirement. |
| Prototype | Item Details | Requires Attack 20 / Requires a bow (brief examples) | Requires Level 30 | The brief’s examples describe requirements the game does not have. Gear needs a hero Level only. Skill requirements exist on ammo, runes, food, drinks and whetstones. |
| Prototype | Item Details | Rare Body | Rare Body Armor | Section 6 |
| Prototype | Item Details | -4 (hyphen) | −4 (minus sign) | Section 1 |
| Prototype | Item Details Traits | +6% healing on targets below 50% health | Heals targets below 50% health for 6% more. | Section 8, sentence with the condition's subject. (stand-in Trait set; take the guide's 51 sentences at build) |
| Prototype | Item Details Traits | +6% damage taken is shared with the party (Pauper's Share) | Takes 6% less damage while your healer is below 30% mana. | The stand-in text was wrong; src/data/traits.js tip |
| Prototype | Item Details actions | Equip on Aldric · Downgrade | Equip on Aldric | Section 6; the verdict sits on the row |
| Prototype | Item Details actions | Sell to the Shop · 200 gp / Sell · 200 gp | Sell for 200 gp | Section 6 |
| Prototype | Item Details actions | List on the Market | List on Market | Section 6 |
| Prototype | Item Details actions | Put in Storage / Store | Deposit | Section 7 and the guide: Deposit and Withdraw everywhere |
| Prototype | Item Details actions | Give to a Hero | Give | Shorter, same meaning; hover says "Give to a hero" |
| Prototype | Item Details actions | Loot Plan Keep / Sell / Ignore | Loot Rule Keep (one button, cycles) | Section 6 "Loot Rules"; singular on one item |
| Prototype | Item Details verdicts | Best Fit / Best Upgrade · Sidegrade · Not Equippable · New Role | Recommended · Trade-off · Cannot Equip · Different Build | Sections 5 and 6 |
| Prototype | Leaderboards | Next Rank | To Reach 147th Place | Says what the number buys |
| Prototype | Leaderboards | Not Ranked | Unranked | Standard term |
| Prototype | Leaderboards | Hero Standing / Account Standing | Your Best Hero / Your Account | Plain |
| Prototype | Leaderboards | Melee Damage, Mining Jobs (Ranked By) | Melee XP, Mining XP | What the board ranks |
| Prototype | Leaderboards | New Month in 9 d | Resets in 9d | Format |
| Prototype | Market | 3 m ago / 5 d | 3m ago / 5d | Standard duration format. |
| Prototype | Market · Below Level state | Level 10 or a crafting skill at 30 | Level 10 or Crafting Skill 30 | Label form. |
| Prototype | Market · Browse | Latest Prices | Refresh | It refreshes the list. |
| Prototype | Market · Browse | Nothing Found / Nothing For Sale | No Items Found / Nothing for Sale | Capitals rule, plain result. |
| Prototype | Market · Buy | Max Affordable | Max | Genre standard. |
| Prototype | Market · Buy | Average Price | Average Price Each | This one is a true average of the units selected. |
| Prototype | Market · Buy | Buy 100 | Buy 100 for 18,640 gp | The exact total, also across several sellers’ prices. |
| Prototype | Market · Buy | Confirm Purchase | Buy 100 Steel Bars for 18,640 gp? [Buy] [Cancel] | An explicit question and a specific button. |
| Prototype | Market · Buy | Inventory: Aldric | Aldric’s Inventory | Natural. |
| Prototype | Market · Buy | Price Each 174 gp · Average Price 174 gp | Price Each 174 gp | The average appears only when the prices differ. |
| Prototype | Market · Buy, Offers | Gold Left | Remaining Gold | One term everywhere. |
| Prototype | Market · Item sheet | Usual Price | Typical Price | “Average Price” was the suggestion, but the game uses the middle price of the last 7 days (a median), so one silly listing cannot move it. |
| Prototype | Market · Item sheet | Sales This Week | 7-Day Sales | It counts the last 7 days, not the calendar week. |
| Prototype | Market · Item sheet | Buying | Selected | Nothing is being bought yet. |
| Prototype | Market · My Listings | Total Value | Listed Value | Says what is valued. |
| Prototype | Market · My Listings | Earned So Far | Gold Earned | Label form. |
| Prototype | Market · My Listings | listing fee will not be refunded. | listing fee is not refunded. | Shorter. |
| Prototype | Market · Price History tooltip | Prices 15–18 gp | Price Range 15–18 gp | A complete label. |
| Prototype | Market · Rares | Buy | Buy for 7,800 gp | Price on the button. |
| Prototype | Market · Rares | No Usual Price | (removed) | Every Rare is different, so there is no typical price to miss. |
| Prototype | Market · Recent Sales | Now | Just Now | “Sold: Now” read as an action. |
| Prototype | Market · Scales | 28% Below Usual Price | 28% Below Typical Price | “Average Price” was the suggestion, but the game uses the middle price of the last 7 days (a median), so one silly listing cannot move it. |
| Prototype | Market · Scales | No Usual Price | No Recent Sales | The real reason. |
| Prototype | Market · Sell | Lowest Price Allowed / Highest Price Allowed | Minimum Price / Maximum Price | Standard terms, and no clash with Lowest Price. |
| Prototype | Market · Sell | Listed For: 7 Days | Listing Duration: 7 Days | “Listed for” reads as a price beside prices. |
| Prototype | Market · Sell | List 38 | List 38 for 1,330 gp | The button states the whole act. |
| Prototype | Market · Sell, New Offer | Total Price | Sale Price | Total Cost is what a buyer pays. This is the seller’s side. |
| Prototype | Market · Sell, Offers | Payout | Net Proceeds | Approved term. The figure now also takes off the listing fee, so it is truly net. |
| Prototype | Market · Trait text | −2% damage taken while your healer is below 30% mana | Reduces damage taken by 2% while your healer is below 30% mana. | Trait sentence pattern. Condition checked in traits.js. |
| Prototype | Market · Trait text | +1.5% damage vs targets above 70% health | Deals 1.5% more damage to enemies above 70% health. | Trait sentence pattern. Condition checked in traits.js. |
| Prototype | Market · Trait text | +1.5% damage while no party member is below 90% health | Deals 1.5% more damage while no party member is below 90% health. | Trait sentence pattern. Condition checked in traits.js. |
| Prototype | Market · Trait text | +2.5% damage vs targets weak to your attack | Deals 2.5% more damage to enemies weak to the attack. | Trait sentence pattern. Condition checked in traits.js. |
| Prototype | Market · Trait text | +2.5% healing while 2+ enemies are casting | Increases healing by 2.5% while 2 or more enemies are casting spells. | Trait sentence pattern. Condition checked in traits.js. |
| Prototype | Market · Trait text | Party: +1% damage vs chilled targets | The party deals 1% more damage to chilled enemies. | Trait sentence pattern. Condition checked in traits.js. |
| Prototype | Market · Trait text | −2.5% damage taken while your target is above 70% health | Reduces damage taken by 2.5% while your target is above 70% health. | Trait sentence pattern. Condition checked in traits.js. |
| Prototype | Market · Trait text | +3.5% healing while an enemy is casting | Increases healing by 3.5% while an enemy is casting a spell. | Trait sentence pattern. Condition checked in traits.js. |
| Prototype | Market · Trait text | Turning Blow hits: gain a shield for 6% of max health | Turning Blow grants a shield worth 6% of maximum health when it hits. | Trait sentence pattern. Condition checked in traits.js. |
| Prototype | Market · Trait text | −2% damage taken while an enemy is casting on you | Reduces damage taken by 2% while an enemy is casting a spell against you. | Trait sentence pattern. Condition checked in traits.js. |
| Prototype | Market · Trait text | +1.5% healing above 80% mana | Increases healing by 1.5% while above 80% mana. | Trait sentence pattern. Condition checked in traits.js. |
| Prototype | Market · Window | Close returns to town. | Returning to town. | Described the button instead of the result. |
| Prototype | Party | Your Heroes (banner) | You | Owner |
| Prototype | Party | Invites / Party Invite / Invites Sent | Invitations / Party Invitation / Sent Invitations | Owner |
| Prototype | Party | Make Leader | Promote to Leader | Owner |
| Prototype | Party | The hero in front leads again | Reset Party Leader | Sentence as a control |
| Prototype | Party | Remove | Remove from Party | Owner |
| Prototype | Party | Pick a Hunt | Choose Hunting Ground | Owner |
| Prototype | Party | Disband | Disband Party | Owner |
| Prototype | Party | Party Guide | Party Guides | Owner |
| Prototype | Party | Hire for 6,480 gp | Hire Tracker — 6,480 gp | Names the service. 6,480 is a stand-in price |
| Prototype | Party | +6% Rare Chance for each share | +6% Rare Drop Chance per Share; +18% Rare Drop Chance once bought | Owner; shows the total. Checked in the game code: src/data/group-sinks.js, 1369-party-guide.sql. |
| Prototype | Party | +4% XP for each share | +4% Level XP per Share | It raises Level XP only, not skill XP. "Combat XP" would be false. Checked in the game code: differs from the brief's wording. |
| Prototype | Party | Up to 4 | Maximum: 4 Shares, +24% (Drillmaster +16%) | Real total. Checked in the game code. |
| Prototype | Party | Paid by Each Player | Paid By: The player who buys the share; Shares Bought By: Aldric ×2, Wren ×1 | Who pays. Checked in the game code: any member buys with their own gold. |
| Prototype | Party | One guide for the next hunt that drops Rares | Duration: Next Hunt with Rare Drops | Label and value. Checked in the game code. |
| Prototype | Party | (missing) | Each share costs 50% more than the last. | Hidden cost. Checked in the game code. |
| Prototype | Party | Party Bonus: Higher XP and Gold | Party Bonus: +15% Level XP | Real value. Checked in the game code: see Corrections. |
| Prototype | Party | When a Hero Runs Out of Stamina | When Stamina Runs Out | Shorter |
| Prototype | Party | Joins at Level 5 | Unlocks at Level 5 | Standard term |
| Prototype | Party | Open Seat | Open Slot | Standard term |
| Prototype | Party | Rejoin Party | Rejoin Hunt | The hero is still in the party |
| Prototype | Party | Killed by a Brook Bear | Slain by a Brook Bear | Matches Hunt Report |
| Prototype | Party | Waiting | Awaiting Reply | Says what is awaited |
| Prototype | Party | Joining / Ends on Join | Heroes Joining / Leaves Current Party, Leaves Current Hunt | States the consequence |
| Prototype | Party | Confirm Disband | Disband the party? The Tracker is not refunded. [Cancel] [Disband] | Names the loss. Checked in the game code: no refund. |
| Prototype | Party | Confirm Leave Hunt | Return Aldric and Maela to Havora? [Cancel] [Return to Town] | Names who and where |
| Prototype | Party | Tracker hired for the next hunt. | Tracker hired for 6,480 gp. | Outcome and cost |
| Prototype | Party | Party disbanded. | The party was disbanded. | Sentence |
| Prototype | Party Guides | +4% combat XP per share (from the brief) | +4% Level XP per share | The Drillmaster raises Level XP only. |
| Prototype | Seals | Unopened Rare Drops · 2 sealed · Opens by hand · Click: Open | Rare Seal ×2 · Contains a rare item. · Left-click Open · Auto-open Off | Section 6 |
| Prototype | Seals | Break All · 2 / Auto Open | Open All Rare (2) · Open All (3) · Auto-open | Section 5; two stacks need two words. (agreed with the Hunt Report thread) |
| Prototype | Settings | Every word in the game changes at once. | Reloads the game in the selected language. | Says what the setting does |
| Prototype | Settings | Guide cards under the icons, and the criers’ calls in Local chat. | Shows guide cards under the menu icons and town crier calls in Local chat. | Direct, standard wording |
| Prototype | Settings | How solid every window and panel looks. | Adjusts the opacity of windows and panels. | Plain description |
| Prototype | Settings | Heroes, townsfolk and monsters breathe while they stand still. | Animates heroes, townsfolk and monsters while they stand still. | Direct, standard wording |
| Prototype | Settings | Names over monsters in hunts. Boss names always show. | Shows monster names during hunts. Boss names are always shown. | Direct, standard wording |
| Prototype | Settings | Show Every Window | Show All Windows | Familiar label |
| Prototype | Settings | Lists every window in the menu, even ones not opened up yet. | Lists every window in the menu, including those not yet unlocked. | Direct, standard wording |
| Prototype | Settings | Own Spell Effects | Your Spell Effects | Familiar label |
| Prototype | Settings | Strength of the hero’s attack, spell and heal effects. | Opacity of the hero’s attack, spell and healing effects. | Direct, standard wording |
| Prototype | Settings | The same for everyone else in the hunt. | Opacity of attack, spell and healing effects from other heroes. | Direct, standard wording |
| Prototype | Settings | How strong a monster’s hits and spells look when they land. | Opacity of monster hits and spells. | Direct, standard wording |
| Prototype | Settings | Marks on the ground where a monster spell is about to land. Never below half. | Opacity of ground markers for incoming monster spells. Minimum 50%. | Direct, standard wording |
| Prototype | Settings | Hits, loot, Level ups, buying and selling. | Plays sounds for hits, loot, level-ups and trading. | Direct, standard wording |
| Prototype | Settings | How loud the sound effects play. | Volume of sound effects. | Direct, standard wording |
| Prototype | Settings | Their chat stays hidden, and they can’t message, add or inspect this account. | Blocked players cannot message you, add you or view your profile. Their chat is hidden. | Direct, standard wording |
| Prototype | Settings | Open Friends | View Blocked Players | Familiar label |
| Prototype | Settings | Everything Hearthrise keeps about the account, as one file. | Downloads a file of all data stored for this account. | Direct, standard wording |
| Prototype | Settings | Deletes the account and every hero. It can be stopped within 7 days. | Permanently deletes the account and all heroes after 7 days. Can be canceled before then. | Consequence and the 7 days stated first |
| Prototype | Settings | Records the game screen to help fix bugs. Typed text and chat are hidden. | Records gameplay to help fix bugs. Typed text and chat are hidden. | Direct, standard wording |
| Prototype | Settings | What just happened to each hero, with a button to act on it. | Shows recent events for each hero, with available actions. | Direct, standard wording |
| Prototype | Settings | How many players are in Hearthrise. | Shows the number of players online. | Direct, standard wording |
| Prototype | Settings | Small Chat | Chat Preview | Familiar label |
| Prototype | Settings | The last two chat lines while Chat is closed. | Shows the last two messages while Chat is closed. | Direct, standard wording |
| Prototype | Settings | Events on now or starting soon. | Shows current and upcoming events. | Direct, standard wording |
| Prototype | Settings | The hunting ground, the Depth, and Leave Hunt. | Shows the hunting ground, current Depth and Leave Hunt. | Direct, standard wording |
| Prototype | Settings | Health and mana of each party member. | Shows the health and mana of each party member. | Direct, standard wording |
| Prototype | Settings | XP, gold and loot of the hunt. | Shows XP, gold and loot for the current hunt. | Direct, standard wording |
| Prototype | Settings | Kills counted for Tamsin’s tasks. | Shows kill progress for Tamsin’s tasks. | Direct, standard wording |
| Prototype | Settings | A boss’s health during the fight. | Shows the health of the current boss. | Direct, standard wording |
| Prototype | Settings | What the hero uses in a hunt, and when. | Shows the abilities and supplies used during hunts. | Direct, standard wording |
| Prototype | Settings | Level XP Gained | XP Gained | Familiar label |
| Prototype | Settings | Level Ups | Level-Ups | Familiar label |
| Prototype | Settings | Missed Blows | Misses | Familiar label |
| Prototype | Settings | Food, Drink and Mana | Food, Drinks and Mana | Familiar label |
| Prototype | Settings | Bleed Stack Count | Bleed Stacks | Familiar label |
| Prototype | Settings | +30 Mana | +30 MP | Familiar label |
| Prototype | Settings | Hunt Prep | Hunt Preparation | Familiar label |
| Prototype | Settings | Hunt Summary | Hunt Report | Familiar label |
| Prototype | Settings | Close Window, or Settings | Close Window / Settings | Familiar label |
| Prototype | Settings | Leave Hunt, pressed twice | Leave Hunt (Press Twice) | Familiar label |
| Prototype | Settings | Shown Over | Show Over | Familiar label |
| Prototype | Settings | Fades a panel, puts back one that was moved, or puts all of them back. Key U. | Adjusts panel opacity and resets panel positions. Shortcut: U. | Direct, standard wording |
| Prototype | Settings | The hero’s story so far, then every skill, hunting ground and formula. | Hero history, skills, hunting grounds and formulas. | Direct, standard wording |
| Prototype | Settings | Sends word of what went wrong. Key F. | Sends a bug report. Shortcut: F. | Direct, standard wording |
| Prototype | Settings | Who made the icons, fonts and libraries. | Icon, font and software credits. | Direct, standard wording |
| Prototype | Settings | Show | View | Familiar label |
| Prototype | Settings | Nothing Found | No Results | Familiar label |
| Prototype | Settings | Inspect (key I) | View Profile | Language review |
| Prototype | Settings | Delete in 7 Days (one button) | Delete this account? Type DELETE and the password, then Delete Account | The live steps and the full consequence were missing |
| Prototype | Settings · Help, Action Bar | Each slot holds one spell, food or drink, with up to 3 conditions. The first slot that can be used is used, so the most important one goes first. | Each slot holds one ability, food or drink, with up to 3 conditions. The first available slot is used, so place the highest priority first. | Rewritten in standard terms. |
| Prototype | Settings · Help, Armor and Defense | Defense rises only while armor is worn, from the blows taken. Weights can be mixed freely. Monsters drop helmets, bodies, legs and boots. The Shop sells gloves and belts. Heavy: Max HP up to +28%, absorbs part of each blow. Medium: More blows miss. Light: Max mana up to +35%, takes a set amount off each blow. | Defense increases when a hero takes hits while wearing armor. Armor types can be mixed. Monsters drop helmets, body armor, legs and boots. The Shop sells gloves and belts. Heavy: Up to +28% max HP. Medium: No max HP or MP bonus. Light: Up to +35% max MP. | Rewritten in standard terms. The absorb, dodge and ward effects are on hold (section 14 of the guide) |
| Prototype | Settings · Help, Auto-Fight | Heroes walk, fight and loot on their own once a hunt starts. The action bar decides what each hero uses, and when. | Heroes move, fight and loot automatically during a hunt. The Action Bar sets which abilities and supplies each hero uses, and when. | Rewritten in standard terms. |
| Prototype | Settings · Help, Death | Only Bold can kill. On Careful and Steady the party falls back first. A death ends the hunt and brings the hero back to town. It can cost a Level. Level XP Lost: 6%, at most 7.5 h of progress. Blessing: Cuts the loss. Below Level 30: Blessings are free. | Heroes can only die on Bold. On Careful and Steady, the party retreats before a death. Death ends the hunt and returns the hero to town. A hero can lose a Level. XP Loss on Death: 6%, up to 7.5h of progress. Blessing: Reduces XP and skill loss by 50%. Below Level 30: Blessings are free. | Rewritten in standard terms. |
| Prototype | Settings · Help, Depth and Risk | Every hunting ground has 20 Depths. The party goes deeper by itself while fights go well, and backs off when one gets too close. Deeper monsters are tougher and give more XP, gold and loot. Careful: Stays shallow, nobody dies. Steady: The usual Risk, nobody dies. Bold: Deepest and richest, heroes can die. | Each hunting ground has 20 Depths. The party advances while fights go well and retreats when they become too dangerous. Deeper monsters are stronger and give more XP, gold and loot. Careful: Lowest risk. Heroes cannot die.. Steady: Default risk. Heroes cannot die.. Bold: Hunts at the greatest Depth. Heroes can die.. | Rewritten in standard terms. |
| Prototype | Settings · Help, Farm | Crops grow during hunts and offline. Every new account starts with turnip seeds. Watering doubles growth for 2 hours. Some crops grow back after a harvest. Farm: J. Harvest and Replant: Plants the same crop again. Harvest Only: Leaves the plot empty. | Crops grow during hunts and while offline. New accounts start with Turnip Seeds. Watering doubles growth speed for 2 hours. Some crops regrow after a harvest. Open Farm: J. Harvest and Replant: Plants the same crop again. Harvest Only: Leaves the plot empty. | Rewritten in standard terms. |
| Prototype | Settings · Help, Food and Drinks | Food heals and drink restores mana. Carried supplies are used first and cost nothing. Supplies bought during a hunt cost gold each time one is used. The hunt ends when the gold runs out. Raw fish and meat are cooked at Work. Cook in the bag opens the job. | Food restores health. Drinks restore mana. Carried supplies are used first. When they run out, more can be bought automatically with gold. The hunt ends when gold runs out. Raw fish and meat must be cooked at Work before use. | Rewritten in standard terms. |
| Prototype | Settings · Help, Gold | Supplies bought during a hunt cost gold as they are used. Shop: Starter weapons, gloves, belts, capes, jewelry, seeds. Services: Stamina, Blessings. | Supplies bought during a hunt cost gold as they are used. Shop: Starter weapons, gloves, belts, capes, jewelry and seeds. Services: Stamina and Blessings. | Rewritten in standard terms. |
| Prototype | Settings · Help, Levels and Skills | Every kill earns Level XP. Each Level gives more health and mana, and there is no highest Level. Gear has a Level to reach before it can be worn. Arrows, whetstones and runes need their own skill. Combat skills rise with use. | Kills grant XP. Each Level increases maximum health and mana. There is no Level cap. Equipment requires a hero Level. Arrows, whetstones and runes require a skill level. Combat skills increase with use. | Rewritten in standard terms. |
| Prototype | Settings · Help, Loot | Loot goes into the bag as it drops. Materials are used by recipes, the House and Tempering. An item set once to Sell or Deposit keeps that plan. Dispatch Loot carries out every plan at once, in town. Sell All Junk: In the Shop. Sell Spare Gear: Never worn or Rare gear. | Loot goes to the Inventory. Materials are used in recipes, House upgrades and Tempering. Set an item to Sell or Deposit once. Apply Loot Rules then sells and deposits every such item in town. Sell All Junk: Sells all junk items. Sell Outgrown Gear: Sells outgrown gear, never equipped or Rare items. | Rewritten in standard terms. |
| Prototype | Settings · Help, Offline Hunting | Hunts keep running with the game closed. A hunt ends when stamina runs out, a hero dies, the gold for supplies runs out, or on Leave Hunt. | Hunts continue while the game is closed. A hunt ends when stamina runs out, a hero dies, gold for supplies runs out, or the party leaves. | Rewritten in standard terms. |
| Prototype | Settings · Help, Recruits | Every account starts with one hero. At Level 5, three recruits join together. All four play at once, and join the party right away. | Each account starts with one hero. Three recruits join at Level 5. All four heroes play at once and join the party automatically. | Rewritten in standard terms. |
| Prototype | Settings · Help, Stamina | Hunting spends one minute of stamina a minute. Outside a hunt it fills just as fast, even offline. Maximum: 10 h, 12 h with Premium. Hunting Block: +2 h, 2 a day. | Hunting uses 1 minute of stamina per minute. Stamina recovers at the same rate outside hunts, including offline. Maximum: 10h (12h with Premium). Hunting Block: +2h, up to 2 per day. | Rewritten in standard terms. |
| Prototype | Settings · Help, Talents | Every Level from Level 2 gives a Talent point. The recommended route spends each point on its own. A planned route spends them in the order picked. Both keep going offline, and can be changed in Character, under Talents. | Each Level from Level 2 grants 1 Talent Point. Points can be spent automatically on the recommended build or on a planned route, including offline. Change this in Character, under Talents. | Rewritten in standard terms. |
| Prototype | Settings · Help, Weapons and Roles | There are no classes. The weapon sets how a hero fights, and any hero can switch by equipping another one. Sword and Shield: Holds monsters. Hatchets or Club: Hits hard up close. Bow or Crossbow: Shoots from range. Wand and Spellbook: Casts spells. Staff: Heals. | There are no classes. A hero’s role comes from the equipped weapon. Equip a different weapon to change roles. Sword and Shield: Tank. Hatchets or Club: Melee Damage. Bow or Crossbow: Ranged Damage. Wand and Spellbook: Magic Damage. Staff: Healer. | Rewritten in standard terms. |
| Prototype | Settings · Help, Work | Between hunts, heroes gather, farm and craft in town, even offline. A job has to stop before a hunt starts. Crafting takes from the bag first, then Storage. Finished goods go to Storage. After a hunt a hero can return to the job, wait, or train. Work: G. | Heroes gather, farm and craft in town, including offline. Stop a job before starting a hunt. Crafting uses materials from the Inventory first, then Storage. Finished items go to Storage. After a hunt, a hero can return to work, wait or train. Open Work: G. | Rewritten in standard terms. |
| Prototype | Shop | (new) | Fills an empty {slot} slot. · Largest {stat} gain in the party. · {stat} is a Ranger’s main stat. | New lines, written to the guide. |
| Prototype | Shop | (new) Bess Tolliver, shopkeeper | Bess Tolliver | You approved the name on 2026-12-22. |
| Prototype | Shop, Storage and Services | Click Moves: One, All | Transfer Quantity: Single, Stack | Owner's words |
| Prototype | Shop, Storage and Services | Run Loot Plan | Apply Loot Rules | Owner's words |
| Prototype | Shop, Storage and Services | Store Materials | Deposit Materials | One pair, Deposit and Withdraw |
| Prototype | Shop, Storage and Services | +20 Slots (Inventory) | Upgrade Bag (+20 Slots) — 9,100 gp | Gold buys slots for the hero's bag, not Storage |
| Prototype | Shop, Storage and Services | +100 (Storage) | Expand Storage (+100) — 350,000 gp | A House chest adds these slots; price, materials and House tier are shown first |
| Prototype | Shop, Storage and Services | Gold After | Remaining Gold, or Missing Gold when short | Owner's words |
| Prototype | Shop, Storage and Services | Saving For | Savings Goals | Nothing is held for a goal, so the bar shows Available gold against the price |
| Prototype | Shop, Storage and Services | (none) | Upgrades / Reserved / Available | 500 gp is what Buy and Equip All leaves in the purse. Not named Reserve, to keep it apart from the hunt's Gold Reserve |
| Prototype | Shop, Storage and Services | Buy Gear | Buy and Equip All — 3,900 gp | States the action and its price |
| Prototype | Shop, Storage and Services | Needs 10 | Level 10, Farming 11 (plates); Required Level 10; Requires Level 30 | Gear needs Level only, seeds need Farming |
| Prototype | Shop, Storage and Services | Experience Lost / Skill Lost on Death | Reduces XP and skill loss on death by 50%. Consumed upon death. | blessings.js cutPm 500; one is used by the death it cuts |
| Prototype | Shop, Storage and Services | Deaths Happen On | Heroes can only die during Bold hunts. | Matches the rule |
| Prototype | Shop, Storage and Services | Lasts | Duration: Until next death | Owner's words |
| Prototype | Shop, Storage and Services | Bless All | Bless Remaining Heroes — 33,258 gp | Prices only the heroes without one |
| Prototype | Shop, Storage and Services | Temper, +1 Item Level a rank | Tempering, +1 Item Level per Rank | Ranks sit on the slot |
| Prototype | Shop, Storage and Services | (none) | Higher-tier gear needs its ranks restored for a fee. | Ranks go inactive on a higher-tier piece until paid for |
| Prototype | Shop, Storage and Services | On during the beta | Active During Beta | Owner's words |
| Prototype | Shop, Storage and Services | Resets At 00:00 UTC | Resets At, in the player's own clock | Guide section 14.12 |
| Prototype | Shop, Storage and Services | Keep · 400 Crowns | Keep — 400 Crowns | Price format |
| Prototype | Shop, Storage and Services | Body | Body Armor | Full slot name |
| Prototype | Shop, Storage and Services | Sidegrade, Best | Trade-off, Recommended | Guide verdicts |
| Prototype | Shop, Storage and Services | Keeper's Carry on Boarhide Body | Tarred Through: Reduces damage taken by 2.5% while an enemy is casting a spell. | Keeper's Carry only appears on helmets |
| Prototype | Shop, Storage and Services | Pauper's Share: Shares 6% of damage taken with the party. | Lookout's Promise: Deals 2.5% more damage while your tank is below 50% health. | The old line described an effect the game doesn't have, on the wrong slot |
| Prototype | Sign-in and Heroes | An idle MMORPG for a party of four. | Gather your party. Forge your legacy. | Your tagline, from 2026-12-22. |
| Prototype | Sign-in and Heroes | (missing) | Idle MMORPG / Play Solo or with Friends | Keeps the genre clear beside a tagline that does not name it |
| Prototype | Sign-in and Heroes | Sign In (window title) | Welcome Back | Your suggestion. |
| Prototype | Sign-in and Heroes | (missing) | New to Hearthrise? / Create Account | Create Account is easier to find |
| Prototype | Sign-in and Heroes | (missing) | Left out | Owner, 2026-12-22. Players always stay signed in. |
| Prototype | Sign-in and Heroes | (missing) | Forgot Password? | Owner's wording |
| Prototype | Sign-in and Heroes | (missing) | Servers Online / Maintenance in 2h 15m | Lengths, never clock times. Owner, 2026-12-22 19:36 UTC. |
| Prototype | Sign-in and Heroes | (missing) | Left out | Owner, 2026-12-22. Until the server can give a real number before sign-in. |
| Prototype | Sign-in and Heroes | Email or password incorrect. | Incorrect email or password. | Direct, standard wording |
| Prototype | Sign-in and Heroes | This email is not confirmed yet. | Email not confirmed. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Hearthrise can’t be reached. Check the internet connection. | Unable to connect. Check your internet connection. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Enter an email address, such as name@example.com. | Enter a valid email address. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Passwords need at least 10 characters. | Password must be at least 10 characters. | Direct, standard wording |
| Prototype | Sign-in and Heroes | (missing) | This password is too easy to guess. Choose another. | Missing error |
| Prototype | Sign-in and Heroes | The two passwords are different. | Passwords do not match. | Direct, standard wording |
| Prototype | Sign-in and Heroes | That is the current password. Choose a new one. | The new password must be different from the current one. | Direct, standard wording |
| Prototype | Sign-in and Heroes | New accounts are closed for now. | New accounts are currently closed. | Direct, standard wording |
| Prototype | Sign-in and Heroes | (missing) | This email address cannot be used. | Missing error |
| Prototype | Sign-in and Heroes | (missing) | The confirmation email could not be sent. Try again in an hour. | Missing error |
| Prototype | Sign-in and Heroes | (missing) | The account could not be created. Try again. | Missing error |
| Prototype | Sign-in and Heroes | Send a new link | Resend Email | Familiar label |
| Prototype | Sign-in and Heroes | 10 or more characters | At least 10 characters | Familiar label |
| Prototype | Sign-in and Heroes | Email links work once, and only for a short time. | This link has expired or was already used. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Hearthrise can’t be reached. Hunts and Work carry on while the connection is down. | Unable to connect to Hearthrise. Hunts and jobs continue while disconnected. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Next Try / 8 s | Reconnecting In | Direct, standard wording |
| Prototype | Sign-in and Heroes | Try Now | Reconnect | Familiar label |
| Prototype | Sign-in and Heroes | This account is ready, but not on the invite list yet. Whoever sent the invite needs the account ID. | Hearthrise is invite only, and this account is not on the invite list. Send the account ID to the person who invited you. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Copied. | Account ID copied. | Familiar label |
| Prototype | Sign-in and Heroes | Not on the invite list yet. | This account is not on the invite list yet. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Hearthrise Opens | Servers Open | Familiar label |
| Prototype | Sign-in and Heroes | Saturday 12:00 PM | Servers Open In: 1d 14h | Lengths, never clock times. Owner, 2026-12-22 19:36 UTC. |
| Prototype | Sign-in and Heroes | Not open yet. | Servers are not open yet. | Familiar label |
| Prototype | Sign-in and Heroes | This account was banned by the Game Master. Appeals are heard on Discord. | This account was banned by a Game Master. Appeals are handled on Discord. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Hearthrise Discord | Join Discord | Familiar label |
| Prototype | Sign-in and Heroes | No Email | Email Not Received | Familiar label |
| Prototype | Sign-in and Heroes | Check the spam folder | Check the Spam Folder | Capital letters |
| Prototype | Sign-in and Heroes | Send Again | Resend Email | Familiar label |
| Prototype | Sign-in and Heroes | Send Again in … s | Resend Email (…s) | Direct, standard wording |
| Prototype | Sign-in and Heroes | Names need at least 3 characters. | Name must be at least 3 characters. | Direct, standard wording |
| Prototype | Sign-in and Heroes | That name is reserved. | This name is reserved. | Familiar label |
| Prototype | Sign-in and Heroes | That name is taken. | This name is taken. | Familiar label |
| Prototype | Sign-in and Heroes | Pick a weapon | Choose a Weapon | Familiar label |
| Prototype | Sign-in and Heroes | Every hero carries all of these, and can switch in town. | All starting weapons are included and can be changed in town. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Good First Hero | Recommended | Familiar label |
| Prototype | Sign-in and Heroes | … comes in one color. | … cannot be dyed. | Direct, standard wording |
| Prototype | Sign-in and Heroes | 1 / 4, three recruits join at Level 5 | Recruits / 3 at Level 5 | Direct, standard wording |
| Prototype | Sign-in and Heroes | Entering | Entering… | Familiar label |
| Prototype | Sign-in and Heroes | Holds creatures away from the rest of the party. | Protects the party by drawing enemy attacks. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Crushing blows at close range. | Deals heavy crushing damage at close range. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Fast cuts at close range that leave a bleed. | Deals damage at close range and makes enemies bleed. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Shoots from the back of the party. Bronze Arrows are free. | Deals damage from range. Bronze Arrows are free and unlimited. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Fire and frost over whole groups. Attacks use mana, so drinks matter. | Deals fire and frost damage from range. Spells use mana and runes. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Keeps the party standing. Heals use mana, so drinks matter. | Heals the party. Spells use mana and runes. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Nearby creatures turn on this hero | Forces nearby enemies to attack this hero. | Direct, standard wording |
| Prototype | Sign-in and Heroes | A burning blow | Deals fire damage to one enemy. | Familiar label |
| Prototype | Sign-in and Heroes | A heavy blow | Deals heavy damage to one enemy. | Familiar label |
| Prototype | Sign-in and Heroes | Two cuts that leave a bleed | Hits twice and makes the enemy bleed. | Direct, standard wording |
| Prototype | Sign-in and Heroes | A blow that breaks a creature’s wind-up | Hits an enemy and interrupts its attack. | Direct, standard wording |
| Prototype | Sign-in and Heroes | A hard shot, at archers and casters first | Deals heavy damage. Targets archers and casters first. | Direct, standard wording |
| Prototype | Sign-in and Heroes | The marked creature takes 20% more damage for 8 s | The target takes 20% more damage for 8s. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Burning arrows over an area | Deals fire damage in an area. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Fire damage over an area | Deals fire damage in an area. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Heavy frost damage to one creature | Deals heavy frost damage to one enemy. | Direct, standard wording |
| Prototype | Sign-in and Heroes | A shield on the caster | Shields the caster from damage. | Direct, standard wording |
| Prototype | Sign-in and Heroes | A strong heal on one hero | Greatly heals one hero. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Poison over an area | Deals poison damage in an area. | Familiar label |
| Prototype | Sign-in and Heroes | A shield on one hero | Shields one hero from damage. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Heals the caster for 11% of maximum health | Heals the caster for 11% of maximum health. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Never run out | Unlimited | Familiar label |
| Prototype | Sign-in and Heroes | Cooking ingredient | Cooking Ingredient | Capital letters |
| Prototype | Sign-in and Heroes | Blade ammo | Blade Whetstone | Familiar label |
| Prototype | Sign-in and Heroes | Hunting in the Mill Cellar | Hunting: Mill Cellar | Direct, standard wording |
| Prototype | Sign-in and Heroes | Hunting in Mosslight Glade | Hunting: Mosslight Glade | Familiar label |
| Prototype | Sign-in and Heroes | In town | In Town | Capital letters |
| Prototype | Sign-in and Heroes | Calling the Party | Entering Hearthrise | Familiar label |
| Prototype | Sign-in and Heroes | Hearthrise Can’t Be Reached | Unable to Connect | Familiar label |
| Prototype | Sign-in and Heroes | Needs a name | Name Required | Familiar label |
| Prototype | Sign-in and Heroes | 4 heroes are already in play. Close one to play another. | Play limit reached (4 / 4). Close another hero to play this one. | Direct, standard wording |
| Prototype | Sign-in and Heroes | Hide | Hide News | Familiar label |
| Prototype | Sign-in and Heroes | 3 more heroes at Level 5 (What's New) | (removed) | Shown to players who already have all four heroes; the Party rows cover it for new accounts |
| Prototype | Sign-in and Heroes | Settings, under Help | In Settings, under Help | Familiar label |
| Prototype | Sign-in and Heroes | Hunts carry on afterward. | Hunts continue afterward. | Familiar label |
| Prototype | Sign-in and Heroes | (missing) | Weak Password / Email Refused / Email Delayed / Failed | Missing before |
| Prototype | Storage | (new) | Rename Chest · Restore Name · Only you see this name. · Use at least 3 characters. | New lines, written to the guide. |
| Prototype | Storage | (new) named chests as tabs | Each chest holds its own items and can be renamed | You approved the prototype on 2026-12-22. The live game still has one shared Storage, so this needs a server change before players see it. |
| Prototype | Storage | Expand Storage (+20) for gold (from the brief) | Upgrade Bag (+20 Slots) | Gold buys bag slots. Storage grows by building House chests. |
| Prototype | Talents | Recommended Path / Auto-Apply Recommended Build | Auto-Allocate Points, with On or Off | Owner's words |
| Prototype | Talents | (tooltip) Spends new Talent Points on the recommended build | Automatically spends available and future Talent Points along the recommended path, even while offline. Vows must be chosen manually. | Owner's words |
| Prototype | Talents | Level 22 / Level 200 | Current · Level 22 / Preview · Level 200 | Owner's words |
| Prototype | Talents | Learn | Learn Talent | Owner's words |
| Prototype | Talents | 1 Talent Point | Cost 1 Talent Point | Owner's words |
| Prototype | Talents | Free below Level 40 | Free Until Level 40 | Owner's words |
| Prototype | Talents | Free First Reset | First Reset Free | Owner's words |
| Prototype | Talents | Total Bonuses | Active Bonuses | Owner's words |
| Prototype | Talents | Power or Guard | Offense & Defense | Owner's words |
| Prototype | Talents | Damage or Mana | Damage & Efficiency | Owner's words |
| Prototype | Talents | Lasting Effect | Lingering Effects | Owner's words |
| Prototype | Talents | Reset Aldric's talents? | Reset Talents / 63 Talent Points will be refunded. / Reset Cost / Gold Remaining / Cancel, Confirm Reset | Owner's layout. The real cost at Level 64 is 8,315 gp, not 8,314 |
| Prototype | Talents | Level 24 | Unlocks at Level 24 | The number needs its meaning. The low channel shows only "Level 24" because the full label overlaps there |
| Prototype | Talents | Reduces Power Strike's mana cost, starting at Level 42. | No benefit until Level 42, then reduces Power Strike's mana cost. | The delay has to be the first thing read |
| Prototype | Talents | Recommended (on a talent that does nothing yet) | Recommended from Level 17 | It was not true yet |
| Prototype | Talents | (none) | After Learning, Vow Slots, Maximum Rank None, Applies to All Damage, Planned, Learned, Add to Plan | New labels for the owner's review points |
| Prototype | Talents | near fall-back / Low Health | at low health, with a Low Health tooltip | Guide |
| Prototype | Talents, Character | Health, Mana inside a sentence | health, mana | Guide |
| Prototype | The Burning Tower | Hunting. The Tower opens to this hero when the hunt ends. | Aldric is hunting. Entry is available from town. | Direct, standard wording |
| Prototype | The Burning Tower | Tamsin is at Work. Stop the job to climb. | Tamsin is working. Stop the job to enter. | Direct, standard wording |
| Prototype | The Burning Tower | Only the party leader starts a climb. | Only the party leader can start a climb. | Direct, standard wording |
| Prototype | The Burning Tower | Every hero needs Level 10. Tamsin is Level 9. | All heroes must be Level 10. Tamsin is Level 9. | Direct, standard wording |
| Prototype | The Burning Tower | starts a climb / starts a descent / to climb / to go down / The Tower opens / The Catacombs open | a climb / a descent | Direct, standard wording |
| Prototype | The Burning Tower | Starts at … … | Start: … … | Familiar label |
| Prototype | The Burning Tower | When the Climb Ends | After the Climb | Familiar label |
| Prototype | The Burning Tower | When the Descent Ends | After the Descent | Familiar label |
| Prototype | The Burning Tower | 14 Wheat Bread, 5 carried | Wheat Bread ×14 | Number format |
| Prototype | The Burning Tower | Shop, 6 gp each | Buying for 6 gp Each | Says what is happening |
| Prototype | The Burning Tower | 320 carried | ×320 | Number format |
| Prototype | The Burning Tower | First Climb Rewards | First-Clear Rewards / Paid once per account. | Familiar label |
| Prototype | The Burning Tower | The Hearth throws a falling hero back onto the ledge. No Level XP is lost. | A defeated hero returns to the ledge. No XP is lost and Blessings are not consumed. | States the full rule |
| Prototype | The Burning Tower | Kill XP: 50% of hunting. Half of what the same kill pays on a hunting ground. | XP/h: About 50% of Hunting | The live label is wrong. A kill in the Tower gives 37.5% of the XP, which was set so an hour pays about half of a hunting hour. |
| Prototype | The Burning Tower | (missing) | Monsters drop no gold or loot and do not count toward the Bestiary. | Missing rule, read in the code |
| Prototype | The Burning Tower | Spends | Uses | Familiar label |
| Prototype | The Burning Tower | Each Floor: 3 min | Time per Floor: 3m. The climb ends if a floor is not cleared in time. | States what the limit does |
| Prototype | The Burning Tower | Each Landing: 10 min | Time per Landing: 10m | Familiar label |
| Prototype | The Burning Tower | A Keeper holds every tenth floor. | A Keeper guards every tenth floor. | Direct, standard wording |
| Prototype | The Burning Tower | Party Start. A party starts no higher than its lowest hero has reached. | Highest Start. A party can start no higher than the last landing every hero has reached. | States the exact rule |
| Prototype | The Burning Tower | Enter the Tower | Enter Tower | Familiar label |
| Prototype | The Burning Tower | On Floor … | Current Floor: … | Familiar label |
| Prototype | The Burning Tower | Its keys find boots most often. | Armor from these keys is boots 70% of the time and a helmet 30%. | Mechanic made exact: 70 / 30 split read from the chest data |
| Prototype | The Burning Tower | Its keys find helmets most often. | Armor from these keys is a helmet 70% of the time and boots 30%. | Mechanic made exact: 70 / 30 split read from the chest data |
| Prototype | The Burning Tower | Death Penalty: None (no explanation) | A defeated hero returns to the entrance. No XP is lost and Blessings are not consumed. | States the full rule |
| Prototype | The Burning Tower | Each Room: 3 min | Time per Room: 3m. The descent ends if a room is not cleared in time. | States what the limit does |
| Prototype | The Burning Tower | Each Vault Door: 10 min | Time per Vault Door: 10m | Familiar label |
| Prototype | The Burning Tower | Keeper Dunn holds every tenth room. | Keeper Dunn guards every tenth room. | Direct, standard wording |
| Prototype | The Burning Tower | Every hero's bag and Storage together. | Includes every hero and Storage. The limit is 30 per hero. | States the limit |
| Prototype | The Burning Tower | Rooms 21 to 26 | Rooms 21–26 | Familiar label |
| Prototype | The Burning Tower | Open the Hearth Chest | View Hearth Chest | Familiar label |
| Prototype | The Burning Tower | Enter the Catacombs | Enter Catacombs | Familiar label |
| Prototype | The Burning Tower | In the …, Room … | Current Room: … | Direct, standard wording |
| Prototype | The Burning Tower | Armor Type Worn | Matches Equipped Armor Type | Familiar label |
| Prototype | The Burning Tower | Weapon Type in Hand | Matches Equipped Weapon Type | Familiar label |
| Prototype | The Burning Tower | combat skill | Combat Skill | Capital letters |
| Prototype | The Burning Tower | Always Inside | Guaranteed Contents | Familiar label |
| Prototype | The Burning Tower | Armor | Possible Armor | Familiar label |
| Prototype | The Burning Tower | Weapons | Possible Weapons | Familiar label |
| Prototype | The Burning Tower | Opens Left This Week | Weekly Opens Left | Familiar label |
| Prototype | The Burning Tower | (missing) | Owned: | Missing before |
| Prototype | The Burning Tower | Raises the chance to … times. Spent on every key opened. | Multiplies … chance by …. Costs … Hearth Cinders per key. | States the multiplier and the cost |
| Prototype | The Burning Tower | Every key that finds no weapon or armor warms the Hearth, and the next one has a better chance. A find cools it again. | Increases with each key that contains no weapon or armor, up to ×3. Resets when one is found. | States the rule and its ×3 limit |
| Prototype | The Burning Tower | Every hero and Storage together. 30 for each hero on the account. | Includes every hero and Storage. The limit is 30 per hero. | States the limit |
| Prototype | The Burning Tower | Hunting. The chest opens in town. | Aldric is hunting. The Hearth Chest is available in town. | Direct, standard wording |
| Prototype | The Burning Tower | No keys held. | No keys owned. | Familiar label |
| Prototype | The Burning Tower | All 6 opened this week. | Weekly limit reached. Resets in 3d 6h. | Direct, standard wording |
| Prototype | The Burning Tower | New week in 3 d 6 h | Resets in 3d 6h | Direct, standard wording |
| Prototype | The Burning Tower | Climb Over | Climb Ended | Familiar label |
| Prototype | The Burning Tower | Old Best | Previous Best | Familiar label |
| Prototype | The Burning Tower | Time / 41 min | Duration | Familiar label |
| Prototype | The Burning Tower | Hunt Summary | Climb Summary | Familiar label |
| Prototype | The Burning Tower | Loot / 3,140 gp / Bought from the Shop during the climb. | Party XP/h / Gold spent on supplies during the climb. | Mechanic corrected: the Tower drops no gold or loot |
| Prototype | The Burning Tower | (missing) | Party XP | Missing before |
| Prototype | The Burning Tower | Knocked out on Floor 44 | Defeated on Floor 44 | Direct, standard wording |
| Prototype | The Burning Tower | Open Chest | View Hearth Chest | Familiar label |
| Prototype | The Burning Tower | Hero Level | Required Level | Familiar label |
| Prototype | Training | Hunting. Training opens when the hunt ends. | Aldric is hunting. Training is available in town. | Direct, standard wording |
| Prototype | Training | At Work. Stop the job to train. | Aldric is working. Stop the job to train. | Direct, standard wording |
| Prototype | Training | In a party. Training is done alone. | Training is not available in a party. | Direct, standard wording |
| Prototype | Training | The Training Yard opens at Level 10. | Requires Level 10. | Direct, standard wording |
| Prototype | Training | Home Dummy in use by Brannoc. | Brannoc is using the Home Dummy. | Direct, standard wording |
| Prototype | Training | Melee, 7 h, stopped for want of gold | Melee 7h, Out of Gold | Direct, standard wording |
| Prototype | Training | Melee, all 12 h | Melee 12h, Completed | Familiar label |
| Prototype | Training | Swords, clubs and hatchets. | Used with swords, clubs and hatchets. | Familiar label |
| Prototype | Training | Bows and crossbows. | Used with bows and crossbows. | Familiar label |
| Prototype | Training | Wands, spellbooks and staves. | Used with wands, spellbooks and staves. | Familiar label |
| Prototype | Training | Armor and shields. Rises at 15% of the pace of the other skills. | Monsters miss more often. Trains at 15% of the rate of other skills. | Says what the skill does |
| Prototype | Training | In use by Brannoc | In Use: Brannoc | Familiar label |
| Prototype | Training | No Fee | Free | Familiar label |
| Prototype | Training | Not built for … | … Not Unlocked | Familiar label |
| Prototype | Training | Open to every hero from Level 10. The fee rises with the skill and is paid at the start of each hour. | Available from Level 10. The fee increases with skill level and is charged at the start of each hour. | Direct, standard wording |
| Prototype | Training | One hero at a time. | No hourly fee. Trains one hero at a time. | Direct, standard wording |
| Prototype | Training | Built in the House, one skill at a time, once the House is a Homestead. | Unlocked in the House, one skill at a time. Requires the Homestead. | Direct, standard wording |
| Prototype | Training | Place | Location | Familiar label |
| Prototype | Training | Session | Current Session | Familiar label |
| Prototype | Training | Session, Up to 12 Hours | Session (Max 12h) | Direct, standard wording |
| Prototype | Training | Trained For | Time Trained | Familiar label |
| Prototype | Training | Gold Paid | Gold Spent | Familiar label |
| Prototype | Training | None | Free | Familiar label |
| Prototype | Training | None / All 12 h / of 12 h | Free / Session Length / h of 12h | Direct, standard wording |
| Prototype | Training | Gold Lasts | Gold Runs Out In | Familiar label |
| Prototype | Training | Training Item, … of 10 Bought Today | Training Items (Bought Today: … / 10) | Shows the daily limit as a count |
| Prototype | Training | Doubles … XP for … h of training. Time only runs while the hero trains. | +100% … XP for … hours of training. Counts down only while training …. | States the bonus; the timer counts down only while training that skill |
| Prototype | Training | … in Use 200% … XP, lasts another 8 h 36 min | … Active +100% … XP, 8h 36m left | States the bonus as +100% |
| Prototype | Training | … 200% … XP for … h / , 1 in the bag / , none in the bag or Storage | … (…h) Buy for … gp? / … +100% … XP for …h Owned: … | States the bonus as +100% |
| Prototype | Training | Item length | Duration | Familiar label |
| Prototype | Training | Open | Use | Familiar label |
| Prototype | Training | Pay … gp | Buy | The button repeats the action |
| Prototype | Training | Buy | Buy for … gp | Familiar label |
| Prototype | Training | 10 bought today. New day at 12:00 AM. | Daily limit reached. Resets in 4h 12m. | Lengths, never clock times. Owner, 2026-12-22 19:36 UTC. |
| Prototype | Training | … gp short. | Missing Gold: … gp | Familiar label |
| Prototype | Training | Training goes on with the game closed. | Training continues offline. | Direct, standard wording |
| Prototype | Training | Purse | Gold | Familiar label |
| Prototype | Training | (missing) | The hour already paid for is not refunded. / Start Training (… gp/h) | Missing before |
| Prototype | Training | Turnip Juice, 14 left | Turnip Juice ×14 | Familiar label |
| Prototype | Work | Pick a job (empty work order) | Choose a Job (gathering), Choose a Recipe (the rest) | Matches “Locked Recipes” on the same screen. |
| Prototype | Work | Stop keeps what is made. | Ends the job. Finished items are kept. Unused ingredients are returned. | Checked in the server. Adds unused fees where a job has a fee. |
| Prototype | Work order | Earns 5,400 Cooking XP | XP Earned 5,400 Cooking | Section 10 |
| Prototype | Work order | Worth 1,512 gp at the Shop | Shop Value 1,512 gp | Section 10 |
| Prototype | Work order | Held 2,190 · Short 40 | Owned 2,190 · Missing 40 | Section 10 (colon dropped: label-value row) |
| Prototype | Work order | Up to 2,190 (Turnips held) | 2,190 available (Turnips held) | Section 10 |
| Prototype | Work order | Covers 10 h of party hunting · kept in Storage | Enough for 10 hours of party hunting. (storage line in the hover) | Section 10 |
| Prototype | Work order | 10 h Supply | 10h Supply | Section 10 |
| Prototype | Work order | Start Pressing | Press Juice | Section 10 |
| Prototype | Work · Workstation tiers | Handmade · Fitted · Guild · Master · Hearth-marked | Rustic · Sturdy · Artisan · Masterwork · Hearthforged | You chose these on 2026-12-22. “Reinforced” and “Fitted” are gear cuts, so neither names a tier. The Work prototype shows them. |
| Prototype | Work, finished job | Experience 5,400 Cooking | XP Earned 5,400 Cooking | Section 10 |
| Prototype | Workbenches | Brick oven, iron door, short chimney (picture captions); "255 generations" | Level 21–40 · 5% faster; count removed | Players never see art notes |
| Live game | Havora | Cinnabar | Emberdust | Hearth powder, burns red. Owner, 2026-12-22. Built for v0.3.37, not live yet. The item id does not change. |
| Live game | Havora | Quicklime | Frostsalt | Hearth powder, burns white. Owner, 2026-12-22. Built for v0.3.37, not live yet. The item id does not change. |
| Live game | Havora | Borax | Verdant Ash | Hearth powder, burns green. Owner, 2026-12-22. Built for v0.3.37, not live yet. The item id does not change. |
