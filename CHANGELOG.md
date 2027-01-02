# Hearthrise — Changelog

The welcome modal reads this file on first load after a new version. New entries
go at the top. Format: each version is a `## vMAJOR.MINOR.PATCH — YYYY-MM-DD (Title)`
heading, followed by short, player-friendly text (not commit-log style).
Versions are semver: a patch per release, a minor per milestone, 1.0.0 for full release.

## v0.3.65 — 2027-01-01 (New Phone Screens)

**Phones have new screens.** Hold the phone upright or sideways. The fight fills most of the screen, and every window opens as a full page. Tap a hero for abilities and supplies. Tap Menu for everything else.

**Tablets use them when held upright.** Held sideways, a tablet shows the same screens as a computer.

**The old screens are still there.** In Settings, under Display, set Interface Style to Classic.

**New on phones and tablets:** Work Queue, Use for All Heroes, and First Steps Complete. The first Rare a new account opens also has its own window.

## v0.3.64 — 2027-01-01 (One Tutorial)

**First Steps is now the only tutorial.** Replay Tutorial shows the same steps. Most old tips are gone. A few stay, such as Low Food.

**Smoother to play.** The sign-in screen downloads less, and the game pauses less when you switch heroes or a hero dies.

**Fixes**
- A Rare no hero wears is marked as an upgrade only when it clearly is one. Equip Upgrades leaves a Trade-off alone.
- A Trait your hero and party can't use no longer makes a Rare an upgrade.
- The warning for a hero out of ammunition stays until the hero can shoot.
- With Idle Animations off, the town's water, smoke, and fire stay still.
- The game uses less memory after you visit several hunting grounds.

## v0.3.63 — 2027-01-01 (Steadier Reloads)

**Lighter reloads.** A reload now asks for your heroes' data one request at a time instead of several at once. After a dropped connection, a party of four needs one request instead of three.

**Steadier reconnects.** After a dropped connection, the game reconnects within a few seconds, and players who dropped together come back spread out. A tab that wakes from sleep reconnects almost at once.

## v0.3.62 — 2027-01-01 (Clearer First Steps)

**First Steps explains more.** It now says what stamina and Work Time are for, where your loot goes, and how to interrupt a boss's heavy attack.

**Fixes**
- The game no longer freezes for a few seconds when your bags and Storage are full.
- Hunts keeps the hunting ground you picked in view when the World Boss appears.
- The Hunt Report no longer covers the Action Bar while it loads.
- Settings shows every word of the sample fight, with none cut off or on top of another.
- The game uses less memory the longer you play.

## v0.3.61 — 2026-12-31 (Lighter to Load)

**The game downloads less before the town appears.** Hunts and the live hunt now load after the town.

**Rares have their own tab in the Inventory.** All and Gear now show only what the hero carries. Any hero can equip the Rares in the new tab.

**Fixes**
- After the first hunt of a new account, Hunts opens on The Sewer again.
- The page no longer reloads by itself while you're signing in.
- Live updates come back by themselves after a lost connection.
- Town Projects says a donation is over the limit before it asks you to confirm.

## v0.3.60 — 2026-12-31 (Deeper Hunts)

**Hunting grounds no longer have a Risk. The Depth Limit takes its place.**
- Down to Depth 25, the party retreats before a hero dies. Past Depth 25, heroes can die, and the danger grows with every Depth.
- You can set the Depth Limit from 20 to 500. It starts at 25 on each hunting ground your party hasn't hunted yet. A party that hunted on Careful or Steady now goes down to 25. A party on Bold keeps its Depth Limit.
- Rares are 25% more likely past Depth 20 for everyone.
- Boss fights have no Risk either. The party retreats before a hero dies, and the fight is lost.

**Eight hunting grounds have a danger of their own past Depth 25.** It grows with every Depth.
- Focus Fire at Mosslight Glade, The Icehouse and The Tanyards: archers and casters all attack the same hero and hit harder. A red arrow marks the hero.
- Protector at Coppercap Warrens and Krell's Hold: all monsters hit harder, and one in each pack reduces the damage the others take. A blue shield marks it.
- Reinforcements at The Slake and Pyre Field: all monsters hit harder, and more from the next pack join a long fight.
- Stalkers at Muster Barrows: they hit much harder and attack the hero with the lowest maximum health.

**A slain hero comes back to the hunt.** The hero returns after 15 minutes. For the rest of the hunt, the Depth Limit is 5 below the Depth of the death, never below 25. Select Stay in Town to keep the hero home.

**Gold per kill grows more slowly past Depth 22.** XP grows more slowly past Depth 35. Drops are the same.

**Spare Rares can be salvaged instead of sold.** Sell gives gold. Salvage gives Weapon Parts or Armor Parts. A salvaged Rare can't be bought back.
- 10 parts and a gold fee add a second Trait to a Rare. Two Traits come up, and you choose one. The Rare becomes Very Rare, with 10 more Item Levels.
- Item Details shows, under the Trait, how many of the 10 parts you have.
- Rare weapons give and take Weapon Parts. All other Rares give and take Armor Parts. Signatures can only be sold.

**Work Queue.** Up to 3 jobs wait behind the one a hero is working on and start by themselves. Press Add to Queue in Work. It's on computers only for now.

**Use for All Heroes.** Set a food or drink from Storage for your whole party in one press. It's on computers only for now. Supplies now shows everything you can use, Storage included.

**Seeds are shared by all your heroes.** Seeds now go to Storage when bought or earned, so every hero can plant them. Seeds already in your heroes' bags move there too.

The House, Work benches and Tempering now show which hero holds a material you need, with Move to Storage beside it.

**New accounts have a better first day.** First Steps teaches the basics in one short sitting, and every step pays a reward. More quests follow in the Quests window, six of them about Work.
- First Steps now says why each choice matters: which abilities to use and when, which Talent Tree to follow, which food to bring and how deep to hunt.
- When you choose your first Talent Tree, the three stand side by side with what each one gives once complete, and what it takes away.
- The last step ends with First Steps Complete, which shows what the party has done, how long it can keep hunting and what comes next. It's on computers only for now.
- The first Rare a new account opens has its own window, with what its Trait does and which hero should wear it. It's on computers only for now.
- The first Rat King a new account defeats in The Sewer always drops a Rare.
- The first hero spends its Talent Points and fills its Action Bar by itself after its first trip to The Sewer, as recruits do from the start. Anything you set yourself stays.
- A new account's first long hunt refills Stamina once for each hero.
- Training weapons now glow green, so they are easy to spot in your bag.
- Already playing? The optional quests are open to you too. Anything you have already done can be claimed right away in Quests.

**Monsters hit harder in three early hunting grounds.** The extra damage grows from Depth 5 to Depth 15 in The Sewer, Meadowbrook Thicket and Wickstead. A party that can't hold a Depth retreats, as before.

**Level 10 weapons are much stronger early on.** In the same three grounds they add up to 16% damage and healing. The bonus fades out as heroes outgrow each ground. The Shop shows the change in damage.

**Daily Reward.** Open Daily Reward from the menu and choose one reward a day for the whole account. It needs Premium, and every hero has Premium during the beta. A missed day costs nothing. A wolf pup comes with the first reward and grows as you claim more.

**Five Ultimate Abilities are stronger.**
- Topple deals 43% more damage.
- Loose Binding's copies deal triple damage instead of double.
- Back From the Page fights beside you for 20 seconds instead of 12.
- All Together now takes the place of Raking Shot, so it can stand beside Flame Volley.
- Don't Let Go now takes the place of Finishing Throw, so it can stand beside Impale.

**More to look back on.**
- The Book has a Collection of every Trait, Signature and Rare Drop your account has found, with the chance of each.
- The Hunt Report compares XP/h and Profit/h with your last hunt on the same ground.
- Hunts shows the deepest Depth you've reached on each ground, and The Burning Tower with its number of floors.
- Defeating Lord Krell gives the title Krellsbane.

**Easier to use.**
- A hero with a new ability or Talent Points to spend shows a small icon by the portrait. Press it to go there.
- The Hunt Report can sell, salvage or deposit a Rare as you open its Seal.
- Seals of the same rarity share one card. It leaves after 45 seconds. A Signature stays until you close it.
- Equip All also uses gear from your other heroes' bags and Storage.
- A worn Signature that has no effect is marked in Character and Item Details.
- Computers always show the new interface.

**Fixes.**
- Heroes no longer jump when the game saves a hunt.
- The bag counts each rarity of Seal by itself.
- Gold Collected no longer drops during a hunt.
- Item Details shows its buttons again on a Rare that only helps a hero of another role.

## v0.3.59 — 2026-12-29 (Frozen Screen Fix)

- The screen no longer freezes in The Sewer for Level 5 to 7 heroes with a Chain Scythe or Spirit Blades.

## v0.3.58 — 2026-12-28 (Livelier Hunts)

**There are now 33 Ultimate Abilities.** Every talent tree has one. A hero gets it free with the eighth Talent Point in a tree, whichever Talent you pick there.
- A hero can have one Ultimate Ability on the Action Bar at a time. Add it from Talents.
- If you never changed a hero's Action Bar, the Ultimate Ability is already on it. If you did, Add Ultimate Ability in Tasks takes you to it.
- Heroes who had picked an Ultimate Ability keep it, and now also have the Talent recommended there.

**New Weapon: Spirit Blades.** Three glowing blades circle you while your hands stay empty. They cut enemies up close and use Magic Skill.
- Your blades are your armor. Each blade beside you reduces damage taken by 4%. Abilities send blades out, and you take more damage until they return.
- Nine abilities and three Ultimate Abilities, including Wide Orbit, Crossed Blades and Every Blade.
- Three Talent Trees: Pinwheel for area damage, True Flight for a single target and Near at Hand for party protection.
- Two new Action Bar conditions, Blades Home and Blades Away.
- Every tier has its own look. The Shop sells Iron and Banded Spirit Blades, and the higher tiers drop on hunts.
- Two new Signatures: The Fourth Blade drops at Hask's Ford, and Lantern Moths drops in Mosslight Glade.
- New heroes can start with Practice Spirit Blades.
- A sword without a shield now uses Sword and Shield's abilities and Talent Trees.

**The whole pack attacks your first hero in line.** That's your Tank if you have one. Without a Tank it's the hero the party follows, so put someone sturdy there. Marksmen, Casters and Stalkers pick their own targets once they're close, and Challenge pulls the whole pack to your Tank.

**Monsters no longer wait in a circle.** At every hunting ground they now rest, eat, talk, spar or walk around their area until your party arrives. In the Meadowbrook Thicket, Old Grayjaw's wolves lie around a dead deer.

**Monsters hit harder past Depth 25 at The Icehouse and every later hunting ground.** Each Depth past 25 adds more damage, up to 18% more at Depth 35. Monster Health, XP and gold per kill are the same. Depth 25 and shallower don't change.

**The Goblin Digger's Blasting Charge does 40% less damage at Coppercap Warrens.** It hits your whole party and caused most of the deaths there. It still hits all of your heroes.

**Send a hero to help the back row.** A hero with a melee weapon or javelin can now go to a back-row hero who is cut off from the party. Set one of that hero's attacks to Enemy Attacking: Any Ranged Hero on the Action Bar. The attack then pulls up to 3 of the enemies it hits. Set this way, the attack isn't used in other fights. To use it there too, put it in a second slot as well. If none of your heroes can do this yet, a tip shows the first time it happens. Back-row heroes being chased also fall back toward your tank on their own now.

**Rune attacks for the Chain Scythe and Javelin.** Full Circle, Harvest Ring, Impale and Barbed Spear now use a Rupture Rune each cast. Heroes use your own first, then buy Plain ones as they hunt. A Plain one costs 1 gp for every 2 casts.
- Full Circle and Harvest Ring now inflict Bleed. Their hit deals 40% less damage than before.
- Impale and Barbed Spear hit about twice as hard. Impale strikes up to 3 enemies instead of 2.

**Sell many Rares at once in the Shop.** Select Spare Rares picks the ones no hero needs. Signatures and Very Rares are left out.

**Equip Upgrades picks better Rares.** It now puts on a better Rare even if one stat goes down, and shows you what goes down.

**Nineteen new tasks from Tamsin.** Every open hunting ground now has at least one. The last ones are at Gallowgate.

**Rings and earrings for Level 30.** The Shop sells three new rings and two new pairs of earrings for 45,000 gp each.

**Upgrade Signature works on more gear.** It now takes armor, shields, belts and capes. The Signature gets the Level and stats of a better item and keeps its own effect. The better item is destroyed.

**Ember Glow is cheaper.** It costs about 300,000 gp, down from about 2 million. Steel Glow now costs about 6 million gp, up from about 4 million. Glows only change how a weapon looks.

**Continue Hunting is safer.** It now picks the ground where your party earned the most Level XP. It moves to a harder ground only after a hunt with no deaths there, or on one at least as hard, at the same Risk. Otherwise the party hunts on the same ground again.

**The hunting grounds move now.** Wheat sways at Wickstead, embers rise in the Ash Gardens and steam drifts over the Tanyards. Every other ground has something small of its own.

**Wickstead isn't always the same.** Some days it is burning, harvested, abandoned or in the rain.

**Bosses look the part.** An enraged boss burns with dark red flames. Captain Hask has his own death animation, and his loot rises from the ashes. Your first win over each boss shows a card with its drops and who dealt and took the most damage. You can turn the Hunt Report after a boss win on or off in Settings.

**Fights sound like all four of your heroes are in them.** Each part of Havora has its own background sound too, and the background is quieter.

**Smaller changes.**
- In the Inventory, Upgrade Bag is now called Expand Bag. All Heroes has a new Equip All button that gears up every hero in one press.
- Buy Work Time with the + beside it in town, or beside the time left in Work.
- In Work, Max stays on Max when you switch to another hero.
- Opening many caches is much faster. The next one opens as soon as you choose a reward, and Open All no longer stops partway.
- Closing a window no longer brings back the one you had open before it.
- Combat Rules buttons say what they set: Target, Fighting Style, Loadout and Movement.
- Supplies shows how much food and drink is in Storage. Heroes use them on their own in hunts.
- A boss that is too strong for your party shows Low Chance to Win before you start.
- A dog plays on the bridge in town. Watch your step.
- Hunts start faster and the town shows up sooner, most of all on slower computers.
- Patch Notes can be read in the game: open the Menu and pick Patch Notes.
- Lord Krell has been redrawn. In a hunt, a tall boss's head is no longer hidden by its Health bar.
- Dozens of smaller fixes, most of them for small laptops, full bags and words that were cut off.

## v0.3.57 — 2026-12-28 (Christmas Window and Market Fixes)

- The Christmas window no longer shakes on smaller screens.
- The Market's Browse list now updates by itself when an item is sold.

## v0.3.56 — 2026-12-27 (Better Crafted Items)

**Crafted food, drinks and ammo have their own effects.** Carrot Juice gives 11% Attack Speed for 20 seconds. Cooked Lobster cuts the damage you take by 10% for a minute. Monsters hit by Steel Arrows deal 7% less damage for 4 seconds. Crafted bolts and whetstones have effects too. The Shop's versions don't. Each item's card shows its effect and numbers.

**Tempering is twice as strong.** Each rank now adds 4 Item Levels instead of 2, including the ranks you already have. Ranks 2 to 5 open at Levels 50, 75, 100 and 125, down from 80, 120, 160 and 200. Prices are the same.

**Smaller fixes.**
- Cooked Shrimp and Grilled Pikeperch no longer list a Gathering Speed bonus. It never did anything.

## v0.3.55 — 2026-12-27 (Simpler Gear and a Faster Start)

**Gear is simpler.** Fine, Fitted, Reinforced, Heavy and True pieces no longer drop, so plain gear stacks in your bag. The ones you own still work and sell as before. Every Rare is now 3 Item Levels higher, including the ones you own.

**Choose your Armor Expertise.** It's a new free bonus in Talents. Pick 8% less damage taken, 8% Dodge Chance or 5% Critical Chance for each hero. You can change it in town. It starts on the one that fits your weapon.

**Monsters past Level 50 have more Health.** It starts small at The Icehouse and grows to 25% more at hunting grounds for Level 100 and up. XP and gold per kill stay the same, so leveling is slower: about 5% at Level 60 and 20% at Level 100. Hunting grounds before The Icehouse are unchanged.

**New players start with a party of four.** Name your heroes and start your first hunt from one screen. Tips about Talents, food and tasks come later, one each time you return to town.

**Heroes train in the Training Yard.** They no longer stand at the hunting gate. Heroes on Work jobs now face what they're working on, and nobody walks outside a bridge's railing.

**Nine new people live in Havora.** They include a lamplighter, a miner and a fisherman. The quarry has a new floor, and rock you can't cross now has a raised edge.

**Nine more hunting grounds redrawn.** The Muster Barrows, Hobb's Fell, The Pyre Field, Krell's Hold, Lime Kilns, Sallow Moss, Charwood, Cobalt Delvings and Gallowgate have new ground, walls and light. The Lime Kilns' five monsters are redrawn too. Paths, monster spots and loot are the same as before.

**Every early player owns all three Christmas skins.** If you made your account by December 26, Santa, Krampus and Snowman are yours for good.

**Signature Effects are easier to read.** Each one now names the abilities your hero uses.

**Sell Spare Gear when full bags stop a hunt.** The button is right there and shows every hero's spare gear.

**Smaller fixes.**
- Bring All and Enter now always takes your party to the hunting ground you picked.
- Buy and Equip All no longer stops for everyone when one hero's bag is full. The Shop names the hero with the full bag, and one press buys the whole set.
- Equip Upgrades works with a nearly full bag. Old pieces go to Storage.
- Rings, necklaces, earrings and capes from the Shop go to the hero on screen.
- In the Market, the Suggested price never pays you less than the Shop does.
- Welcome Back stays closed once you close it.
- In Hunts on a small laptop, the Depth numbers stay in view when you pick Bold.
- The world no longer goes black after your graphics card restarts, for example when your computer wakes up.
- Food and drinks you add during a hunt now show on the Action Bar with their count.
- The Hunt Report says at the top when heroes left early, and why.
- Work shows every material and amount on small laptops, and the Cache window keeps its buttons in view.
- Hunts tells you before you start when a hero's bag and Storage are both nearly full.
- Carry Over tells you when the hero is at a job, and you can stop the job right there.
- The Hunt Report no longer runs together when your screen or browser is scaled to 125%.
- Leave Hunt says "Press again to leave" after the first press.
- The three Talent Trees fit side by side in every language.
- A hero who leaves a party hunt now gets the Rejoin the Party tip.
- The Out of Stamina tip only shows when Stamina is low, and it points to Work before extra hunting time.
- Your browser asks before it closes the page while a Bold party hunt waits to start.
- Hunt Report buttons fit in Portuguese and Polish.
- Many windows now fit small laptops and half a screen.

## v0.3.54 — 2026-12-26 (Wider Windows and Bigger Fights)

**Your tank can be knocked down.** A Brute's heavy attack can knock your tank down for 1.5 seconds, at most once every 20 seconds. The nearest other Tank, Melee DPS or Off-Tank then gains Stepped Up for 20 seconds: basic attacks are 100% faster and it takes 7% less damage. Up to 2 enemies attacking the tank turn on that hero. Interrupting the attack or using Stand Fast prevents the knockdown. It doesn't happen in World Boss or Clan Boss fights.

**Off-Tanks group enemies up.** Pinning Throw now pulls enemies next to your tank, and an Off-Tank stands beside the tank when there is room. With two tanks in a party, the second one's Challenge and Shield Throw pull enemies to the first. Bosses, Brutes and Warders cannot be pulled.

**Three new Ultimate Abilities.** Give It Back is in the Gatehouse talent tree, Topple in Siege and All Together in Pathfinder. Each unlocks at the eighth point in its tree. Add it to your Action Bar from Talents.

**Find your weapon's Ultimate Ability.** In Talents, it now has a gold frame and its own name. Press it to see what it does and what it requires, then press Plan Build to try a build with it.

**Bigger Work and Shop windows.** On a wide screen, both windows now use the room at their sides. Work shows more without scrolling, and the Shop shows more than twice as many items during a hunt on a 1920-pixel-wide screen.

**Workers carry goods to the right place.** Heroes on Work jobs now carry their logs, ore, fish, crops and food to places around the Great Hearth.

**See what a Trait does while comparing gear.** Hover a Trait or Signature Effect in a comparison to see what it does.

**Harry and Ellie are at the Great Hearth.** Click them to talk.

**Kiara owns The Copper Tankard.** Click her by the tavern door to talk.

**Open a pile of caches at once.** Quick Open keeps the reward with the highest Shop Value from each cache. It stops at Rares and upgrades so you can choose. Click a cache in your bag to find it.

**Burn your spare Bones.** Auto-Burn can now use Bones too. When a hunt begins, Bones above the amount you keep burn on the Great Hearth and raise your Luck. At first, it keeps every Bone you have now. Change the amount or turn it off at the Great Hearth.

**Smaller fixes.**
- Your heroes no longer stand hidden behind the bars at the top of the screen during a hunt.
- Hunts opens on the ground recommended for your party, even when a tip talks about an easier one.
- Trait Effects no longer shows odd symbols in place of apostrophes.
- On a small laptop screen, Hunts now shows the ground you clicked while you hunt.
- Hit Chance and long ground names are no longer cut short.

## v0.3.53 — 2026-12-26 (More Redraws and Triple Training)

**Training Items triple XP.** They used to double it. The hours each one lasts and the prices stay the same, and hours your heroes already have left count too.

**The Ash Gardens and The Tanyards redrawn.** The Ash Gardens are a burned garden with charred statues and embers in the air. The Tanyards have vats, hanging hides and stained gutters. Their monsters are redrawn too. Wickstead, Meadowbrook Thicket and Mosslight Glade get a second, bigger redraw, with new ground, trees and moving grass and leaves.

**See what other players want to buy.** The Market has a new Wanted page under Browse. It lists everything other players want, with the items you own first. When you sell, items another player wants come first, with the price they pay. Item Details shows that price too.

**Right-click works in more places.** Right-click an item in All Heroes to equip it, give it to another hero, deposit it, sell it or lock it. In other windows, right-click an item, a monster or a hunting ground to open its page in the Book. During a hunt, right-click a monster to look at it or open its Bestiary page.

**Faster opening.** The town and your hunts appear sooner after you press Play.

**Smaller fixes.**
- The game looks right in browsers that hide what a page can read, like Tor and LibreWolf.
- Distance 1 now works for heroes with javelins, bows, crossbows, wands, staves and grimoires. They stand next to their target.
- Hunts on ultrawide screens are no longer zoomed in too close.
- Heroes carrying goods in town are no longer hidden under the load. Trees no longer hide your hero on hunts.

## v0.3.52 — 2026-12-26 (New Moves and Signatures)

**Nine new moves.** Every weapon now has a big one. Eight are new Talents, one for each weapon, and no hero loses points for them. The ninth is on Updraft, a new Signature wand from the Greenfire Smelter.
- **Hammerfall (Hammer):** you leap up to 6 tiles into the enemies and Stun them.
- **Let It Fly (Dual Axes):** both axes fly out at every enemy around you and hit again on the way back.
- **Through the Ranks (Sword):** you dash through up to 3 enemies and back.
- **Bowled Over (Crossbow):** a bolt bursts and launches the enemies around its target.
- **Short Fuse (Bow):** your arrows stay in their targets, then explode one after another.
- **Tear Loose (Javelin):** your javelins tear loose and fly back to you, hitting again.
- **Breaking Wave (Staff):** your healing sends out a wave that damages and Stuns enemies.
- **Loose Binding (Grimoire):** when an enemy you cursed dies, your curses move to the next one.
- **Updraft (Wand):** Fireball lifts the enemies around it and pulls them into the blast.

**Every weapon can interrupt.** One or more abilities of each weapon now stop an enemy's current attack or spell. A boss can't be interrupted more than 2 times in a row.

**Six new Signatures.** Two each for the Chain Scythe, the Javelin and the Grimoire: Hobb's Come-Along, Sower's Regret, The Gatekeeper's Answer, The Old Splinter, Next of Kin and The Hag's Long List.

**Shield Throw for tanks.** From Melee 30, a hero with a shield can hit an enemy up to 7 tiles away, interrupt it, Stun it and turn it away from an ally. A tank on the Basic Setup uses it at once, in a hunt already running too. Enemy Attacking, a new rule on the action bar, uses an ability when an enemy goes for your ranged heroes.

**Bonuses add up in full.** Some bonuses were held to a limit no screen showed. Traits worn together, food, marks on enemies and the World Boss bonus now count in full, and the Damage tab shows their total.

**Stronger Traits.** Most Traits that work only some of the time are twice as strong.

**Every weapon can drop for every hero.** Hunts now drop plain weapons, shields and spellbooks of every kind, not only the kind your heroes hold. The other kinds are rarer, about one in five of the usual chance. Meadowbrook Thicket and Wickstead drop all ten Iron weapons.

**Klappa's Klub is a Signature weapon.** Gray Wolf Pups in Meadowbrook Thicket carry it. When Sweeping Blow hits 3 or more, the next Sunder Armor or Anvil Drop deals double damage. A Klub you already own becomes the Signature.

**Upgrade your Signature weapons.** Upgrade Signature in the Inventory uses up a plain weapon of the same kind with a higher Item Level. The Signature takes its Level and stats and keeps its own name, look and effect. It costs gold, from 362,700 gp at Item Level 20.

**More weapons in the Shop.** Banded Scythe, Banded Javelin and Banded Grimoire are at Level 20 for 22,000 gp. Iron Hatchets, Oak Wand, Ironbound Shield and Oakboard Spellbook are at Level 10.

**Your gear matters more.** Weapons and armor count about twice as much in hunting grounds. Strength moves your damage, and critical hits are real hits now: a bigger gold number and 50% more damage. Combat skills above your Level keep adding power with no cutoff.

**Depth Limit up to 35.** On Bold you can raise a party's Depth Limit from 25 to 35. Past Depth 25 is dangerous and heroes can die there, and going deeper doesn't always pay more. The limit stays at 25 until you raise it.

**A new tutorial.** The first day now teaches the game one step at a time. In the Mill Cellar a new hero spends a Talent Point, adds food and picks abilities, then the party fights the Gnawler and learns to interrupt his bite. In town come gear, cooking and tasks, then the first hunt in The Sewer. Select the Mill Cellar in Hunts and press Replay Tutorial to read it again.

**A better start.** In the Mill Cellar and The Sewer, your first helmet, legs and boots and your first three Talents each add damage. Their cards show how much.

**Roads are now Talent Trees.** Only the name changed. Road Points are now Tree Points.

**Past a ground's Levels.** The pay of a hunting ground drops more slowly once a hero is above its last Level.

**Dual axes use Gash.** Heroes with dual axes on the Basic Setup now use Gash, which spends Rupture Runes. They use their own runes first, then buy Plain Rupture Runes for about 440 gp an hour.

**Monsters stay on the tank.** Challenge now renews its hold on Shooters and Casters before it ends, so they no longer turn to the rest of the party every few seconds. Stalkers can still break away.

**No more walking past a full pack.** A group of monsters you have beaten stays gone until your party starts its next lap, so in Hask's Ford, The Icehouse and other grounds the party goes to the group that is there.

**Gear sorted by use.** The Gear tab in All Heroes has groups for Upgrades, For Other Heroes, Alternatives, Spare Gear and Supplies. View Upgrades in the Inventory opens it.

**Marks on every piece of gear.** Each square shows the Item Level, a green arrow for an upgrade and a hero's face when it is an upgrade for someone else. Spare gear is dimmed. The Gear tab explains every mark.

**Compare two items side by side.** Compare replaces Trade-off in Item Details, the Shop, All Heroes and the Hunt Report. It shows both items in full, with the change in hits.

**Open all your caches at once.** On a computer, the Cache window shows every hero's caches, and Open All opens them one after another. Click a reward to keep it and the next cache opens. Gear names the hero it is an upgrade for. Each cache is paid for as it opens, with no second question.

**Lock your Rares.** Lock Item works on Rares and better. A locked item can't be sold, given away, broken down or changed until you unlock it. You can still equip and store it.

**Targets in Range counts what is in range.** The old rule counted how many monsters one use would hit, so some abilities were never used. Area abilities have a separate Targets Hit rule.

**Recommended follows your own hunts.** Once your party has hunted more than one ground, the Hunts list recommends the one that paid it best. An icon in the corner of a ground shows if it is great for XP or for gold.

**Learn either Talent.** When you choose between two Talents, each one now has its own Learn Talent button.

**Item cards in Work.** Hover over any item in the Work window to see what it does.

**Public chat opens at Level 5.** Global, Trade and whispers to players outside your friends, clan and party need one hero at Level 5. Friends, clan and party chat are open from the start.

**Mute the Town Crier.** Press Crier in Chat, or turn it off in the Chat settings.

**A way out of Carry Over.** The back arrow and closing the window always lead back to your Inventory, and the button says when you don't have enough gold.

**Updates load on their own.** Leave the game open during an update and the new version loads when you come back. Your hunts keep running. If you left a window open, press Reload at the top of the screen.

**New monsters on sixteen hunting grounds.** Dozens of monsters have new art and animations, from the Rat in the Mill Cellar and the Rat King to Krell's Hold. A shield that is up shows as four small shields around the hero. Hits, heals and other effects are easier to see.

**Twelve hunting grounds redrawn.** The Mill Cellar, The Sewer, Coppercap Warrens and Greenfire Smelter have new floors, walls and rooms, and The Sewer and Coppercap Warrens are brighter. Wickstead, Meadowbrook Thicket, Mosslight Glade, Hask's Ford, The Icehouse, The Slake and Quickthorn Maze have new ground. Bellstone Cut is a stepped stone quarry around a flooded pit.

**Melee hits look stronger.** Each swing now has an arc or a ring, with sparks, and pushes the enemy back for a moment. The tank's hits are the biggest. Only the look changed, not the damage.

**Damage numbers no longer overlap.** In a crowded fight every number has its own spot and stays there until it fades.

**New item icons.** Hundreds of weapons, armor pieces, Rares and Signatures have new icons, so you can tell what each one is without hovering over it.

**Calmer combat effects.** Settings has new choices under Effects: Combat Effects (Full, Reduced or Minimal), Party Effects, Basic Attack Effects and Particles. No setting can hide a danger mark.

**Havora redrawn.** The town has new streets, houses, trees and a new river. Heroes at work now walk past the Great Hearth to put their goods in Storage, where everyone in town sees them.

**Heroes are easier to see.** Every hero has an outline and a clear shadow. For brighter outlines, turn on Stronger Hero Outlines in the Settings, under Effects.

**A new Great Hearth.** The Great Hearth in Havora is rebuilt: a new chimney, stone keepers, wide steps, a bigger fire and a new square around it.

**The town holds still.** Opening or closing a window in town no longer moves the camera. While a hero trains, the training bar and Tasks stay in place too.

**Smaller fixes.**
- In the Hunt Report, a Rare leaves the Seals row once you equip, sell, store or give it. Loot Kept says where each piece went.
- The Hunt Analyzer counts gold earned in the Burning Tower.
- Party XP/h is right for a hero who joins or rejoins a hunt already running.
- Clan chat names the Signature a hero won.
- Shield Throw also triggers Bannerman's Pavise.
- A party no longer stands still when a ranged hero falls behind.
- Equip Upgrades and Item Details go by the hero's role, so a tank is no longer told to wear a robe over platelegs.
- A Rare's card and every comparison count the extra Defense its rarity adds.
- Damage in Overview shows the same Basic Attack as the Damage tab.
- When a new ability takes another one's place on the action bar, Configure Action names the one it replaces before you save.
- Long windows no longer stop scrolling during a hunt.
- The Book explains which hero each creature attacks and when it switches targets, under Hunting Grounds.
- Status effects, Tasks and the Hunt Report have new signs. Sewer Fever, Venom, Dipped Arrows, Hask's Price and Choking now show with the negative effects.
- The Terms say more plainly that progress can be reset during development.

## v0.3.50 — 2026-12-26 (Christmas and Sound)

**Free Christmas skins.** Pick Santa, Krampus or Snowman in Character under Outfit. With a Level 10 hero, the game also asks in town. One skin per account, and the pick is permanent. Every hero on your account can wear it, with every weapon type. For accounts made by the end of January 6.

**New sound, off until you want it.** Hits, coins and menus use real recordings, every place has its own background sound, and a calm song plays now and then. Press the speaker button at the top of the screen to turn it on. If you had set a volume before, your sound stays on.

**A ! marks what is ready.** Ripe crops, Hearth Chest keys, boss rewards, outfit pieces, free titles, offers and friend requests show a ! until you take care of them. The Tasks list starts with Ready Now.

**See how hard a hero hits.** Character has a new Damage tab with the lowest and highest hit of every attack and heal. Item Details shows how a piece of gear changes them.

**Status Effects are on for everyone.** A hero's effects show beside the action bar. If you turned them off yourself, they stay off.

**Buy bag space anywhere.** Upgrade Bag is always on the Inventory window, during a hunt too.

**Crafted runes show their worth.** Configure Action says how much more damage a crafted rune does than the Shop's rune, and Party Supplies lists runes first.

**The Chain Scythe pulls smoothly.** Pulled monsters slide in without jumping.

**Smaller fixes.**
- Sell Spare Gear also sells extra copies of gear that is better than what is worn. It keeps one of each, or two of a ring.
- Hunt Preparation lists every upgrade the heroes will equip and whose bag it comes from.
- The Hunt Report leads to the next hunting ground when every hero is above this one's Levels.
- With one hero on a hunt, Hunt Again uses the action bar that fits the weapon the hero is wearing now.
- The Hunt Analyzer shows the party's XP per hour.
- Inventory fits the screen when the browser is zoomed out.
- Chat says when its connection is lost.
- Sliders and number boxes look right in Firefox and Safari.

## v0.3.49 — 2026-12-25 (Hobb's Fell)

**Hobb's Fell is open.** A new hunting ground for Levels 62 to 69, between the Muster Barrows and the Pyre Field, with its own monsters, goods and cache.

**Hunting pay follows one rule.** Every hunting ground's gold and XP is now worked out the same way, so some grounds pay more than before and some pay less. Where two open grounds share Levels, one can pay about 15% more gold and less XP, and the other the reverse. Hunts marks them More Gold and More XP, and lists every open ground in Level order.

**Nine new imbuements.** Slayers for Humans, Undead and Elementals, Might, Iron Ward, Fire Ward, Life Leech, Full Belly and Thrift, most of them in three strengths. They last 20 to 30 hours of hunting, and taking one off keeps its unused hours. The old imbuements still work, but can no longer be made.

**26 new Traits on Rares.** Eighteen are on the grounds from the Muster Barrows up. Eight more, at the Coppercap Warrens, Hask's Ford and the Icehouse, are strong with the right weapon or ability.

**Combat skills matter more.** Ten levels in your combat skills are worth about as much as a tier of better gear. Weapon skills raise damage and healing, and Defense lowers damage taken.

**The Tower, the Catacombs and Krell's Hall use the same combat rules as hunts.** Better gear counts for more in the Tower and the Catacombs.

**Hunts start with the gear you're wearing.** A ground no longer puts back the loadout you used there last time.

**Watch Replay.** After a hero dies on a hunt, the Hunt Report can play back up to the last 30 seconds before the death. A replay is kept for 7 days.

**See where a stat comes from.** Character shows the hero's own part of each stat and the part from worn items, and which ability, rune or ammo a skill unlocks next.

**New logo.** The shield is gone. Hearthrise now has a big stone H with a fire burning in it.

**Smaller fixes.**
- A hero in training can do what a hero in town can.
- The Great Hearth says which Remains Auto-Burn never burns.
- A hunt no longer ends early when the tank leaves and then comes back into it.

## v0.3.48 — 2026-12-25 (New Weapons)

**Three new weapons.** Each has its own abilities, Talents, look and starting gear, and a new hero can begin with any of them. Monsters drop them too.
- **Chain Scythe:** pulls monsters in and cuts them down up close. Far Hook pulls you to the enemy and stuns it for a second.
- **Javelin and Shield:** throws from medium range and is hard to kill.
- **Grimoire:** curses monsters from the back row with Poison runes.

**A new Hunt Preparation.** Each hero stands in a row with its weapon, food, drink, ammo and other choices under its name. Press a choice to change it, then start the hunt from the same window.

**Hunt loot goes to Storage when a bag is full.** A hunt ends for a full bag only when Storage is full too. After a party is wiped out on Bold, its heroes go back to Steady.

**Crossbows need both hands.** A shield worn with a crossbow goes back to the hero's bag. Two crossbow abilities hit for less: Skewer deals 135% of a basic attack, down from 165%, and Firepot's Burning Ground deals 15% a second at the first rune strength, down from 19%.

**Smoother fights.** 168 attacks, falls and walks are redrawn, and swings land when their damage does.

**Early goods stay useful.** Later drinks, Tempering Salts, Tool Hafts and the second tier of each workstation now use Turnips, Bronze Bars and Normal Planks for part of their materials.

**A full bag no longer stops a purchase.** Shop and Buy Back items go to Storage when the bag has no room.

**Smaller fixes.**
- Four capes, the Watchknight Belt and the Cauldron Lid have new pictures that show what they are.
- A long item card stays on the screen on short windows.

## v0.3.47 — 2026-12-24 (Workstations)

**Workstations are open.** Jobs no longer cost gold. Recipes from trade Level 21 need a better Kitchen, Forge, Workshop or Library, and if you're already Level 21 in that trade you get it free. Jobs already running aren't affected.

**Tools wear out.** From hero Level 15, each trade's tool wears out after 12 hours of work. The next job replaces it with one from Storage, or buys one for about 5,000 gold.

**Party Supplies.** Party Supplies in Work shows what your heroes use an hour, how long your stock lasts, and sets up the job that makes more.

**Rerolls cost the same every time.** The price of a reroll depends on the item's Level and its Trait's rank, and no longer rises with each reroll. A Very Rare can be rerolled too, one Trait at a time.

**A full bag sends more to Storage.** Harvests, Tower and Catacombs chests and Market purchases go to Storage when the bag has no room. They are refused only when Storage is full too.

**Training is no longer called hunting.** The Heroes window counts heroes in training apart from heroes on a hunt, and the other screens say Training too.

**Smoother hunts.** Hunts with four heroes draw faster, most of all on slower computers.

**A new logo.** Hearthrise has a new mark: an H with a lit hearth inside.

**Smaller fixes.**
- Welcome Back and other popups no longer jump up and down while they are open.
- The Warband Bulwark is now the Warband Cloak and the Sergeant's Sash is the Sergeant's Cape. Both have a new picture that shows a cape.
- In Hunts, pressing a hero's card, Food, Drink, Runes, Ammo or Blessing opens the place where you change it.
- Risk on the hunt bar opens Hunts, and Stop Job stands where a job keeps a hero from training or climbing.
- An empty equipment slot leads to gear that fits it.
- A hero with no Work Time left no longer reads Available.

## v0.3.46 — 2026-12-24 (All Heroes)

**All Heroes' Inventory on one screen.** All Heroes, in the Inventory, shows every hero's bag, worn gear and your Storage together. You can move items between them there.

**Buy back what you sold.** The All Heroes screen lists your last ten sales of the past hour. A hero in town can buy each one back at the price you sold it for.

**A full party starts deeper.** When the same heroes start a hunt together again, they start a few Depths before the one they last reached together there. A hero who died early no longer sends the whole party back to the first Depths.

**Why did we die?** After a death, the Hunt Report has a new button that says what went wrong and what to try next.

**Fewer repeats.** On each hunting ground, Rares and the gear in caches now bring you the finds you have not had there yet before one comes up again. The chance to find a Rare is the same.

**Better light.** Every hunting ground has its own light, fires light up the floor around them, and the town goes through day, evening and night every two hours.

**Better ammo in one press.** The Ammo window shows better ammo from Storage and the Shop, and one press puts it to use. It also leads you to the Market or to the job that makes it.

**Hunts.**
- The Hunts window also recommends grounds a hero has never tried, if they pay nearly as much as the usual recommendation.
- The party's rules for the end of a hunt, when supplies run out or after a death or a full bag, are now in Completion Settings too.
- Abilities under Offense and Support share one order. Drag any ability to change when it is used.
- In the food, drink and ammo windows, press a row to change it.
- Work Time counts down while a job runs.

**Talents.** Learn a rank right on the Road or attribute you picked. A choice between two Talents shows both side by side.

**Magic trains on a spell's normal mana cost.** Talents that lower the cost no longer slow Magic down. Fire Focus trains Magic more slowly than before, because its extra mana cost no longer counts.

**Tally rewards go to Storage when a bag is full.** If Storage is full too, the reward waits until there is room.

**Streamer Mode.** A new switch under Account & Privacy hides your email, whispers and friend notes while you stream.

**Smaller fixes.**
- Opening a menu or picking another hero no longer moves the camera in town.
- Every copy of the same Rare can be sold, broken down or deposited at once.
- A third ring asks which of the two worn rings it replaces.
- Jewelry bought in the Shop goes to the hero on screen.
- Many texts are shorter and clearer, in English, Portuguese and Polish.

## v0.3.45 — 2026-12-24 (Holiday Fixes)

**Loot is told when it falls.** The alert, the sound, the chat line and the Loot feed for a find now come at the moment the monster drops it on your screen.

**Havora runs more smoothly.** The snow and the town cost much less to draw, so walking around is smoother.

**Gold spent in town no longer ends another hero's hunt.** Your heroes share one purse. Before a purchase, the game now saves your other heroes' hunts first.

**Sell All Junk keeps Magic Essence and four boss pieces.** They count as Materials now, because imbuements use them.

**Hunts.**
- A hero at full Health starts a hunt at the full Health its Talents give.
- Light Harness now costs its 15% Health. It gave its bonus without the cost.
- An ability is cast as soon as the hero has the mana it really costs.
- Go Alone checks that the hunt can start before the hero leaves its party.
- The Hunt Report shows a hero's job and what a climb paid.
- Free Bronze Arrows and Bolts come with every new hero.

**Party and friends.**
- The Party window shows every invitation, not only the first two.
- Accepting a friend request with a full friends list keeps the request.

**Inventory, Market and Talents.**
- A chest key on the Key Ring can go to Storage, so another hero can use it.
- A deposit that stops halfway says what went in and why it stopped.
- The question before a sale names Signatures, Very Rares and Rares apart.
- Next Reset shows the price you will pay.
- A look bought on one hero shows as owned on all your heroes.

## v0.3.44 — 2026-12-24 (Christmas Update)

**Every weapon type has its own abilities.** Swords, shields with a one-handed weapon, hammers, axes, bows, crossbows, wands and staves now each have their own set, with a recovery ability for every type but wands. An action bar saved earlier keeps its slots. An ability your weapon no longer has is replaced by the one that took its place. Every ability now says in a sentence or two what it does.

Mend is gone. Its place goes to your weapon's own recovery: Stand Fast (Sword and Shield), Reprisal (Sword), Endure (Club or Hammer), Red Harvest (Axes), Bind Wounds (Bow), Take Cover (Crossbow) or Purifying Spring (Staff, from Level 8). A Mend slot on a wand's bar is crossed out and needs another ability. Turning Blow is now called Sweeping Blow, and Green Sickness is now Pestilence.

**New Talents.** Each weapon type has three Roads of twelve steps, and every hero has six attributes on top, called the Hearth. All Talent Points are returned for free. A hero with Auto-Allocate on gets its points placed on a Road at once. Every other hero picks its Talents again.

**Crossbows fire bolts.** Bows fire arrows only and crossbows fire bolts only. A hero with a crossbow gets a bolt for each of its arrows, also during a hunt. The arrows it wears always change. The other kinds in its bag stay arrows if the hero has a bow besides the Practice Bow, also one in Storage. Arrows in Storage stay arrows. If a bar names arrows for a crossbow, put bolts on it instead. A red ! on the ammo slot shows when a weapon has nothing it can fire.

**Heroes share food and drink.** Food and drink left after a hunt go to Storage, where every hero on the account can use them. A running hunt can take a food or drink from Storage if it is on the hero's action bar. The food and drink already in bags move to Storage once, which can use the last free spaces there. Locked items stay in the bag.

**Bold goes past Depth 20.** Set a Depth Limit from 20 to 25 before a hunt on Bold. Deeper kills pay more and the risk of death is higher.

**Rarer gear has better stats.** A Rare counts as 10 Item Levels higher, a Very Rare as 20 and a Signature as 30. Gear lists and tips show it.

**Imbuements are free to apply and twice as strong.**

**Heavy armor protects a tank more.** A tank in a full heavy set takes 10 to 12% less damage from physical hits. It was 5 to 7%.

**Traits.** Eight new Traits for Levels 32 to 50. Traits that wait for a party member or an ability are stronger at low Levels.

**The leader picks what a death does.** Under Party Settings, choose if the party keeps hunting or everyone returns when a hero dies or a bag is full.

**A warning before Bold.** When a leader starts a hunt on Bold, the other players in the party are told first and have ten seconds to change their mind.

**Rares can be selected.** Hold Ctrl or Shift to select Rares with other items, then deposit or sell them together.

**Sell Spare Gear.** Sell Spare Gear now sells the extra copies of gear you already hold, and keeps one of each piece a hero can use.

**Deposit Materials.** The button now stands on the Inventory, the Hunt Report and the Tasks list whenever a hero in town holds materials.

**Tamsin's Rat King task.** Beating the Rat King through Call Out now counts for Tamsin's Rat King task, one for each win.

**Stop Current Job.** The Work window can stop the job a hero is doing.

**Start Hunt says why it is off.** It names the hero who is training or working and has the button that stops it.

**Stronger Shop runes cost more.** A stack of two casts costs 1, 3, 5, 8 or 12 gold, from Chalked to Graven.

**Extra hunting hours cost 7.5% more gold.** Imbuements used to take that gold as a fee.

**Pay.** The Sewer pays more than before to a hero over Level 9. Coppercap Warrens pays more gold. Charwood, for Levels 136 to 150, paid well over other grounds of its Level and now pays about a quarter less gold.

**A calmer view.** The view no longer jerks when a hero moves back and forth in a fight.

**Faster Inventory.** Selecting items no longer lags.

**Open hunts start again.** A hunt that was running during the update starts once more at the Depth it began on. XP and loot from before the update are kept.

## v0.3.43 — 2026-12-24 (Christmas Event)

**The Christmas Event gives +25% Level XP on every hunt.** It starts December 25 at 06:00 UTC and ends January 2 at 06:00 UTC, which is midnight to midnight in US Central time.

**Snow lies on the ground in Havora.** It stays as long as the Christmas tree does, through January 1.

## v0.3.42 — 2026-12-24 (A Christmas Tree in Havora)

**A Christmas tree stands in Hearth Square.** It is on the left side of the Hearth, with presents under it, through January 1.

## v0.3.41 — 2026-12-23 (Two New Hunting Grounds)

**Quickthorn Maze, Levels 18 to 27.** A new hunting ground beside Mosslight Glade. Sister Marl fed this hedge maze the ashes of the dead. Now the hedges walk, and the visitors never left. Iron armor of all three weights drops here, with iron hatchets and oak wands. Two named finds drop only here: Sir Yew's Sword, which deals 40% more damage to Humans, and the Rose Wreath, a cloth helmet with a healing Trait. Rares from the maze can carry five new Traits: First Bloom, Evergreen, Deadheading, High Hedge and Hard Frost.

**Greenfire Smelter, Levels 36 to 46.** A new hunting ground beside Coppercap Warrens. The goblins melt their copper here, and some of the slag got up and walked. Steel armor of all three weights drops here, with willow wands, staves and longbows. Two named finds drop only here: the Greenfire Wand, which deals 40% more damage to Undead, and the Smelter's Ring, a ring that always carries a Trait. Rares from the smelter can carry five new Traits: Quench, Slag Skin, Strike Hot, Rising Heat and Long Burn.

**Pay.** Quickthorn Maze pays about the same as Mosslight Glade. Greenfire Smelter pays less than Coppercap Warrens at Level 36 and about the same from Level 42.

**Food in Storage can be put on the action bar.** With the new interface on a computer, choosing food for a slot now also lists food that is only in Storage, with how much is there.

**Selected items no longer cover the Inventory.** With the new interface on a computer, Sell Selected, Deposit, Lock and Clear now stand on the window's bottom line, so every row of items stays in view.

**Chat comes back by itself.** After the game had been in a background tab for a while, chat, whispers and live updates could stay silent until you reloaded the page. They now start again when you return to the tab.

## v0.3.40 — 2026-12-23 (Gold by Depth)

**Tamsin's daily tasks.** Tamsin has nine new tasks, for Wickstead, Mosslight Glade, Bellstone Cut and the Coppercap Warrens. Her board changes every day at 00:00 UTC. Some tasks also pay a cache from their hunting ground, up to one a day for each hero. Opening it costs gold, and you choose one of the three items inside. You can now take a task during a hunt. Kills made before you take it do not count.

**Mosslight Glade Weekend.** From Friday, January 8 to Monday, January 11, 12:00 UTC on both days, every roll for a Rare, a Very Rare or a Signature in Mosslight Glade is 25% more likely. Gold, XP and other loot stay the same.

**Very Rares on every hunting ground.** A Very Rare can now drop on every hunting ground, from Level 1. It has two Traits. Rares drop as often as before.

**Capes and jewelry drop as Rares.** Rings in Bellstone Cut and Hask's Ford, necklaces in The Slake, earrings in the Icehouse, capes in the Muster Barrows, and capes and rings in Krell's Hold can now drop as Rares.

**Gold rises with Depth.** Going one Depth deeper no longer lowers the gold a kill pays. At the Depth a party returns to, The Slake pays 30 to 40% more gold per hour, Mosslight Glade 11 to 31%, Charwood 17 to 19% and Wickstead 11 to 17%. Coppercap Warrens pays up to 15% more and Hask's Ford up to 12%. Meadowbrook Thicket pays 3% less from Level 10. Other grounds change by 6% or less. A party that stays at shallow Depths can earn up to about 20% less gold.

**Meadowbrook Thicket pays more at Levels 8 and 9.** A party earns about 20% more Level XP and gold there at Level 8, and 7 to 10% more at Level 9.

**Borrowed abilities are gone from Talents.** No Talent gives a hero an ability from another weapon type anymore. Points spent on those Talents are returned for free, and those Talents are taken out of saved Talent plans. A borrowed ability left on an action bar is locked and shows the weapon it requires.

**Closer starting Distance.** A healer now starts at Distance 3 (it was 5) and a Mage at Distance 4 (it was 6). This also applies to existing heroes whose Distance was never changed in Combat Rules. A Distance that was set there stays as it is.

**Culvert Bats keep their target.** In the Sewer, a Culvert Bat now stays on the hero it is attacking, and Challenge holds it. Culvert Bats used to change targets about every 5 seconds. A party of four at Levels 5 to 9 earns about as much Level XP in the Sewer as before.

**Private messages are kept for 30 days.** A private message that has not been answered now waits at sign-in for up to 30 days, not 24 hours. Opening a conversation shows its latest messages, and scrolling up shows the earlier ones from the last 30 days.

**Next Steps tips stay away after Got It.** A goal closed with Got It is not suggested again, on any hero of the account. It used to come back after every hunt. House decorations are now the last suggestion on the list, not one of the first.

**Bag space on the Hunt Summary.** When a hero's bag is nearly full (80 kinds of items or more), the Hunt Summary now offers Deposit Materials and Expand Bag. Deposit Materials moves Work materials to Storage. Expand Bag shows its price and asks before it spends gold.

**Jewelry perks show their numbers.** A perk on jewelry is now shown as a name and a value. A ring with Surge, for example, can show Chance per Ability 6.7% and Damage, Healing and Shields +50%. No perk has changed.

**Eleven Traits work more often.** Their health limits are higher, so they are active for more of a fight. This includes pieces already owned.

**Tower swords.** Swords from the Burning Tower now carry Pruning Cut instead of Worrier, also the ones already owned.

**Silver and Platinum Keys start lower in the Burning Tower.** A Silver Key can drop from Floor 70 (it was 80) and a Platinum Key from Floor 130 (it was 140).

**Sell Spare Gear goes by item Level.** One True cut piece no longer makes Sell Spare Gear sell every plain piece of its Level.

**Saved setups keep their gear.** Putting on another weapon type in town no longer overwrites the saved setup in use.

**Offline Progress.** The While You Were Away card is now called Offline Progress. A hero sent back to its job after a hunt shows the job and its time left, not "In town." The card also names gear waiting for a hero and a Burning Tower climb.

**Clearer wording on every screen.** About 1,200 labels, buttons, tips and messages were rewritten in English, Portuguese and Polish. They are shorter, and the same thing has the same name on every screen.

**Fixes.** The Bold warning says that a death can drop a hero below a hunting ground's lowest Level. A named find such as a Wasp Sting always shows on the Hunt Summary. A hunting ground's page lists the creatures Depth 1 brings and names common and uncommon creatures by how often they are met. Equip Upgrades offers better Rare weapons. A hero who outgrows the Mill Cellar in a party ends the hunt the same way whether the page is open or closed. The Great Hearth's flames end in a point. Chat opens on Global for a party of your own heroes. A phone page uses its whole height once scrolled.

## v0.3.39 — 2026-12-23 (Training Without Limits)

**New Levels for the first grounds.** The Sewer is now for Levels 5 to 9 (it was 5 to 19), Meadowbrook Thicket for 8 to 14 (it was 5 to 15) and Wickstead for 12 to 18 (it was 10 to 18). A hero above a ground's Levels earns less Level XP and gold there.

**Long hunts on the first grounds.** A 12-hour hunt that starts in the Sewer at Level 7 earns about 10 to 15% less Level XP and gold than before. In Meadowbrook Thicket, a long hunt earns about 10% less Level XP and up to 20% less gold, and less again for a party above Level 14. Wickstead pays up to 10% more gold.

**Training has no time limit.** A hero trains until you stop it or its gold is spent. A session used to end after 12 hours. A session spends at most half of the account's gold, or 12 hours of fees if that is more, and then stops. The Training Yard charges every hour, also while you are away: 2,300 gp at skill Level 20, and more at higher Levels. The home dummy has no fee.

**Party order no longer costs a party.** A healer, Mage or bow hero now keeps the tank in sight and stays out of the crowd around it, whatever order the party was formed in. In tests on three grounds, the gap between the best and worst order of the same four fell from as much as 40% to between 2% and 13%.

**Charwood.** Each kill pays 9% less Level XP. Parties now hold deeper steps there.

**The whole party goes back to work.** When a party comes home because one hero ran out of stamina or hunting hours, every hero now goes back to its own town job. Before, only that hero did.

**The first rename is free.** Each hero can be renamed once for free. A hero renamed before this update has already used it.

**The Rat King.** He is shown as Level 10, and Call out the Rat King unlocks after 5 wins against him instead of 10.

**Drowned Oath.** This Trait now works while any party member is below 65% Health. The limit was 60%.

**Gray Wolves.** Tamsin's task asks for 18 Gray Wolves instead of 20 and pays the same gold. A task you already took still asks for 20.

**Your own food and drink first.** Crafted food and drink in Storage is used before the Shop's. This starts with the next hunt a hero begins.

**Sell Spare Gear keeps Tower and Catacombs gear.** Sell Spare Gear, Select Outgrown and Sell All no longer sell Burning Tower or Catacombs gear. It can still be sold one piece at a time.

**Fixes.** Chat no longer goes silent until the page is reloaded: it reconnects by itself and shows the messages it missed. A boss's loot shows within a few seconds of his death. Live news resumes at once after a long drop. When the login server is down, the page says so instead of "You were signed out". A whisper you send also shows on your other tabs and devices. A device whose clock is wrong can now sign in and stay signed in.

## v0.3.38 — 2026-12-23 (Steady and Bold)

**Stronger default fight settings.** Heroes start with better action bars and fighting styles. On them, a party with a Mage levels about 23% faster and a party without one about 13% faster. To use them on a hero you set up yourself, open Hunt prep (P), pick the setup, press Basic setup, then press Save. This replaces the whole action bar and the fighting style. A hero on its own settings plays as before.

**Careful and Steady never die.** On Careful or Steady, a party falls back and recovers before a hero dies. Only Bold can die.

**Bold finds more.** On Bold, every roll for a Rare, a Very Rare or a Signature is 25% more likely, and monsters hit 15% harder.

**Lower Levels are judged by gear and skills.** A hero below a ground's entry Level is weakened only when its gear and skill Levels fall short, not for its Level alone.

**Talent ranks strengthen their ability.** Each of an ability's first five ranks adds 1% to the damage, healing or shield it lands, and every rank after that adds a little more.

**Co-op Bonus.** When heroes of two or more accounts hunt together, the party XP bonus rises from 15% to 20%. It does not apply in the Burning Tower or the Catacombs.

**Three new finds before Level 35.** Wasp Sting, Farmhouse Crook and Quarry Chain. Wasp Sting drops from Wickstead's Barn Wasps.

**Rings and earrings with perks at Level 15.** The Shop sells three rings and two pairs of earrings for 14,000 gp each. Each has one perk: Keen, Follow-through, Surge, Steady or Focus.

**Larger houses make hunting blocks cheaper.** The Farmstead takes 10% off every hunting block for the whole account, the Manor 15%, the Keep 20% and the Castle 25%.

**Tower first-clear gold pays once per account.** Each landing pays the first hero on the account who clears it. Floors 10 to 40 pay 36,400 gp in all, down from 145,600 gp for a party of four. Gold already paid is kept.

**Bosses give XP by their Health.** A boss that walks a hunting ground now pays about 7 to 8 times a normal kill. Other kills there pay a little less, so an hour pays about the same.

**Your own best XP per hour.** Hunting grounds no longer show an estimated XP/h or Profit/h. After a hunt of 10 minutes or more, a ground shows your best recorded XP per hour.

**Playing with friends.** A friend's party spot is held for 48 hours. Carry on takes friends who are online and ready. A shared Mill Cellar hunt runs until the last hero reaches Level 5. Hide my heroes is now Appear Offline.

**Rares in Storage, in town.** Deposit a Rare from your Inventory while in town. Rares can't be stored or taken out during a hunt.

**Gear works on every hunting ground.** Ammo, banes, Traits, Temper and imbuements now count in every hunt. Monster, ground and item pages show what a hunt does.

**The Great Hearth burns Remains.** Remains burned by hand or in a hunt feed the fire.

**Out of stamina, back to work.** A hero whose hunt ends out of stamina goes back to its last town job.

**Detailed history is kept for 30 days.** Detailed gold, item and hunt records are kept for 30 days instead of 90.

**Smaller fixes.** Big fights no longer stall a hunt while it saves. Monsters in the Mill Cellar have 5% less Health. The Slake pays less past Level 65. A tank already on Defensive is no longer told to set Defensive. The training card keeps what the last training gained. /w takes two-word names. A Wanted can't ask for a Very Rare. The House Cellar is off sale until it has an effect. First-fight pop-ups wait for the fight to end, and the crop notice leaves after 30 seconds. On Android, the turn-your-phone card has a Play in Landscape button.

## v0.3.37 — 2026-12-22 (Rares Mid-Hunt)

**Equip Rares during a hunt.** Rares, Very Rares and Signatures go on mid-hunt by the same rules as other gear.

**Reset Talents during a hunt.** Talent Reset works anywhere and is still free until Level 40.

**Armor and capes give what they list.** Reinforced, Fitted, Heavy and True pieces and capes now apply their full numbers. The Character sheet shows Physical Protection and Elemental Protection.

**Mana-saving talents always save mana.** Each one now takes at least 1 mana off a cast.

**Talent fixes.** Bleed talents raise Bleed damage, Open Wounds and Butcher now trigger, and Pinning Frost, Single Dose and Hard Freeze gain a real benefit.

**Recommended routes start with your weapon.** Sword and Dual Axe routes take their own moves before Turning Blow.

**New heroes start at the Great Hearth.** A new hero arrives in town with Tamsin's first task already taken. A hero who dies comes back at the Hearth.

**Clans hold 30 members.** Invite-only clans take Join Requests. If a leader stays away, an officer can claim leadership after 14 days and any member after 28.

**Hearth powders renamed.** Cinnabar, Quicklime and Borax are now Emberdust, Frostsalt and Verdant Ash.

**Personal bests update as the hunt ends.**

**Smaller fixes.** A Wanted that fills at once says what it bought. Reloading keeps a paid cache pick. Caches can't be opened during a hunt. Bulk sells keep upgrades meant for party members.

## v0.3.36 — 2026-12-22 (Caches and Wanted)

**Hunting grounds drop caches.** A sealed cache comes home with your hunt. Open it in your Inventory and take one of the finds inside. A plan can open them for you.

**Less junk in your bag.** Junk drops are gone from the drop tables. Their worth is now part of the coin each kill pays. Meats can be cooked, and five imbuements arrive earlier.

**Wanted orders at the Weighhouse.** Post a Wanted for an item and it fills the moment someone lists one, even while you're away. The Weighhouse now opens at Level 5.

**Give items to your other heroes.** Move a piece straight to another hero on your account.

**Talent resets are free until Level 40.** Reset as often as you like before Level 40. From Level 40 the old price applies.

**Stamina to keep is gone.** A hunt runs until your stamina runs out. The Hunt summary then points you to Work, which costs no stamina. Any Stamina to keep setting is cleared.

**The ammo you pick is the ammo you shoot.** A new Ammo socket holds it, and cheaper arrows sell in bigger bundles.

**Temper starts at Level 15.** Rank 1 now opens at Level 15 instead of 40.

**Every Tower landing pays on its first clear.**

**Practice items sell for 1 gp.**

**Windows.** Esc and Close bring back the window that was open before. Keep several windows open is a setting on desktop.

**Smaller fixes.** The level-up chime is quieter and plays when a Level rises. The knight swings the sword in every direction. The Book has a page on Level XP in a party. Download my data works for heroes in town again. The Talents tour is rewritten.

## v0.3.35 — 2026-12-20 (Better Finds)

**Rares drop more often.** Expect about one every 8 hours you hunt, at any Depth.

**Early hunting grounds have Traits of their own.** Eighteen new Traits drop on the six grounds under Level 40.

**Fine gear.** Some pieces now drop as Fine. They are a little stronger and the Shop pays half again as much for them.

**Break down a Rare you don't want.** You get parts from the hunting ground its Trait comes from. Press Break down in your Inventory to see what you would get first.

**Carry over can raise a Trait's rank.** A Trait moved onto better gear grows to the highest rank that gear can hold. It costs more, and you see the price before you pay.

**The Book lists every Trait.** It shows where each one drops and how Carry over and Reroll work.

**Armor of every weight drops.** Your hunts now also find armor for the other kinds of hero in your party. Older armor of another weight goes when you sell spare gear.

**Bigger differences between cuts.** A cut piece gains and gives up twice as much as before, never more than half of one stat.

**New armor at Level 20.** The Shop sells Banded armor for plate, leather and cloth, a step between Iron and Steel.

**Hunts leave you some stamina.** A hunt now ends with 2 hours of stamina left, so you can still play when you come back. You can change it under More settings, in Stamina to keep.

**Tamsin's first task is free.** Her rat task no longer uses one of the day's three paid tasks.

**Heroes at work show as working.** Friends, your clan and the online count see a hero on a job as working, not offline.

**Heroes walk to their job.** A hero at work goes back to its station by itself.

**The Burning Tower is clearer.** It says what stopped your party, and when a hero falls you watch another hero who is still climbing.

**A beaten boss says what he dropped.** His bar names his own drops, or tells you nothing rare dropped.

**You can farm the Rat King early.** When you call him, he's now Level 16 instead of 25, and his Drain Rats are Level 14. His drops are the same.

**A new hunting ground says Depth 1 pays less.** You learn this before your first hunt there.

## v0.3.34 — 2026-12-20 (Stick Together)

**Put all your heroes in one party with one press.** Invite all does it from the hero bar, a hunt's page or an alert. A party of your own heroes now stays together while you're away.

**Your first trade Levels come much faster.** The climb slows down again as you go up. You keep every Level you have, and some heroes will find they have gained a few.

**Work says how far the next job is.** You see the Level it opens at and about how long you have to work to get there.

**A hero's alert number now explains itself.** Point at it to see what is waiting, and click it to go there.

**The key hints on window titles look like keys.** They looked like buttons, but nothing happened when you pressed them.

## v0.3.33 — 2026-12-20 (Say It Plainly)

**The whole game reads more clearly.** Nearly every line was read again by someone who had never seen it, in English, Portuguese and Polish. Hints now tell you where to go in full sentences.

**New weapons at Level 20.** The Shop sells a Banded weapon for every weapon type, a step between Iron and Steel. No monster drops them.

**Gear up your whole party at once.** The Shop shows what each hero can upgrade to, and one press buys it and puts it on.

**You can see how a boss is doing.** Ground bosses now show their health, and the game tells you when one falls.

**Your first Rare comes sooner.** This counts for new heroes. A hero you already have keeps the start it had.

**The Burning Tower pays gold the first time you climb a floor.** Floors you have already cleared don't pay again.

**Tending your fields plants new plots too.** A new plot gets the crop the rest of the field grows.

## v0.3.32 — 2026-12-20 (Change of Plan)

**Change your talents during a hunt.** A change counts after about half a minute. Starting over is still done in town.

**Reroll a Trait for gold.** Press Reroll on a Rare to see two other Traits for it. Take one, or keep the one you have. Each reroll of the same piece costs more.

**Hire a guide with your party.** A Tracker finds more Rares and a Drillmaster gives more Level XP on your party's next hunt that drops Rares. Anyone in the party can add a share to make the guide stronger.

**Rejoin party tells you the risk first.** If the party's hunt is dangerous for that hero, the warning now sits right under the button.

**Numbers and dates in Portuguese and Polish.** They now follow each language's own style, so a thousand no longer looks like a one.

## v0.3.31 — 2026-12-20 (Back on Your Feet)

**Finished goods land in Storage while you play.** A working hero now puts each finished batch in Storage as it goes, and the job keeps running. You no longer have to stop a job to use what it made.

**Deaths say what happened.** When a hero dies, you see what killed it, where, and what the hero is doing now.

**One button to rejoin the party.** If a death took your hero out of its party, press Rejoin party on the death window or the party panel.

**Less to read in every window.** Each window now leads with what matters and your next step. The rest is one press away under Details.

**How Depth works, explained.** The Hunts window now has a short explanation where you pick a ground.

## v0.3.30 — 2026-12-19 (Pick Your Path)

**Talents are much simpler.** At your first Talent point you choose: Plan a route, or Auto-pick recommended route. A short walkthrough shows you around.

**Plan a route.** It lists your weapon's skills with their choices in plain words. Your points go to your picks in order, even while you're away.

**One plan for every hunt.** Each hero now has a single plan. It starts as the one you had saved for the place you hunt now. The full map is still there under Advanced.

**Training on the dummy is faster.** It gives 36,000 XP an hour instead of 30,000, and Defense gives 5,400 instead of 4,500. The price per hour is the same.

**The Training window says how long your gold lasts.** When training stops because the gold ran out, it now says so.

**While you were away is easier to read.** Each hero gets one row in plain sentences, and the window gives you one next step. The numbers wait under Details.

## v0.3.29 — 2026-12-19 (Off to Work)

**Heroes walk to work again.** Start a job and your hero walks to the forge, the kitchen, the mine or wherever that work is done, and stays there until it ends. Everyone in town can see them. Jobs pay the same and take as long as before.

**Leaderboards for gathering and crafting.** There's one for each of the nine trades, and one for your total trade level. Trades belong to your whole account, so each account is shown by its highest hero.

**Names that fit every weapon.** Turning Cut is now Turning Blow, because hammers and clubs use it too. Three talents with blade names were renamed for the same reason. Turning Blow and Power Strike have new icons that fit every weapon.

**Every chime says what it was.** When you hear one, the System chat tells you what happened. Heavy hits and town jobs no longer ring like a bell.

**Hunt details is now Hunt analyzer.** It's the same window with a clearer name.

**Enter opens Chat again.** It could stop working right after you clicked a hero's tab or a menu.

## v0.3.28 — 2026-12-19 (Who's Ahead)

The first piece of open beta feedback was that the talent map is too hard to follow. This is the first step toward fixing it.

**The map opens on your skills.** Only the skills for the weapon you hold are lit. Everything else is dim, and All weapons shows the whole map when you want it.

**Every choice says what it does.** A diamond is a choice of 1 of 3 ways to change a skill, and each way now has a plain sentence above its numbers.

**Plain words.** Small squares are steps, diamonds are choices, and a key beside the map says what each shape means. The map also says when your next point comes.

**Vows look locked until you can take one.** They used to look ready long before Level 30. Your talents and points are the same as before, and no numbers changed.

**A quicker first hunt.** The Mill Cellar now takes 3 to 5 minutes instead of 6 to 11, and Tamsin asks for 9 Giant Rats instead of 18.

**Leaderboards from Level 1.** They used to stay hidden until Level 16. They're in the Social menu now, or press Z.

**The party window holds still.** It keeps one size while you fight, and Chat opens where you last put it.

**Quieter deaths.** Creatures fall with a soft thud now. The old sound was loud and the same every time. Your own hero's fall is shorter and quieter too.

**Your market history stays fast.** My listings no longer slows down as your account's history grows.

## v0.3.27 — 2026-12-19 (Dressed for the Hunt)

Three fixes for what you see while you hunt.

**A new outfit no longer freezes your hero.** Putting on a shop or faction look during a hunt left your hero standing at the entrance on screen, and nobody else in the party could see them. The hero was still fighting the whole time. Now everyone stays in view and changes as soon as the new look loads.

**Gear you put on mid-hunt shows right away.** It still goes on within a minute, so no one can dodge a death they saw coming. The piece now waits in its slot, faded, instead of looking lost.

**Old monsters leave the screen.** When the danger changed and a pack came back bigger or smaller, the old pack stayed standing next to the new one. Those were never in the fight. They go now.

## v0.3.26 — 2026-12-19 (Learn While You Fight)

The first hunt teaches you the game now, while your hero fights.

**Seven short lessons in the Mill Cellar.** Food heals you. Drinks raise your mana. How the action bar picks a skill, how to change a slot's rule, why a slot waits, where loot goes, and when the hunt ends. Each one points at the real thing and moves on by itself. Next and Back are there if you want them.

**One clear path after it.** Stay until the Cellar ends at Level 5 and Tamsin pays you in town. Then wear your new gear, add Mend to your bar, recruit your party and take all four into the Sewer, where it gets harder.

**Menus open the moment you press.** The icons at the top are wider and answer on the press. An item's details no longer cover your bag.

**Talents read plainly.** A talent that grows with your Level now just says so.

## v0.3.25 — 2026-12-19 (Open Beta)

The open beta starts today at noon Central.

**A welcome that tells the truth.** The card on the hero list still said your heroes came with you. They did not, I wiped them. It now says so, and lists what's here for the open beta.

**The Discord link works again.** The old invite had run out. The new one does not.

## v0.3.24 — 2026-12-19 (Small Things Made Plain)

A few small things from the last check before the doors open.

**Settings explain themselves.** Every switch for a panel or a window says what it does, in plain sight.

**Better gear in your bag is counted.** In town, the Inventory icon shows how many pieces are better than what you wear.

**Offers wait for town.** The cards for extra hunting time and hall works no longer show over a fight.

## v0.3.23 — 2026-12-19 (Portuguese and Polish)

You can now play Hearthrise in Brazilian Portuguese and in Polish.

**Three languages.** English, Português and Polski. Pick yours on the front page, on the sign-in screen or in Settings, and the whole game follows: windows, items, monsters, tips, and the terms and privacy pages.

**Your pick stays with your account.** Sign in on another device and the game opens in the same language.

**Polish reads like Polish.** Word endings and plurals follow the number and the sentence.

**Names stay as you wrote them.** Hero names, clan names and chat are never translated.

**Menus open on one press.** Switching between the Work, Town and Social menus takes one click, and changing heroes keeps your windows open.

**Clearer fights.** Fallen monsters fade in 3 seconds, the target ring marks only your target, and your hero stays in view on a phone.

**Leave takes everyone home.** One press in the hunt bar ends the hunt for your whole party, and stopping a party's jobs takes one press too.

**Safer selling.** Sell all gear skips upgrades, and Sell spare keeps what any of your heroes would wear.

**Talents say what they do now.** Tips show the numbers at your hero's Level, and suggested points go to a move your hero can already use.

**Friends and clans.** A new clan member can open the Clan window from Level 1, and a full party says what happens before you invite.

## v0.3.22 — 2026-12-18 (Clearer From the Start)

I played the first hours again as a new player and fixed what got in the way.

**The first hour explains itself.** Tips stay open while you read them, the Mill Cellar tells you when to move on, and Blessings say what they do before you buy one.

**Windows say what things are.** Risk, Traits, fight settings, locked slots and the top menu now have plain words beside them.

**Fewer wrong turns.** Leave hunt asks twice, Work remembers your last job, and the card after a death takes you back to your party.

**Recruits wear what they find.** Empty armor slots fill when Wear upgrades is on.

**Chat is back while hunting on smaller screens.**

**Fallen monsters fall.** Monsters you already killed no longer stay standing after a connection hiccup.

**The top menu works in one press.** Open any window from any other, and every icon has its name.

**A warning when a ground is above your Level.** The notice says who, and points to a better ground.

## v0.3.21 — 2026-12-18 (Bellstone Cut)

Bellstone Cut (Levels 24 to 35) is open, and Hall Works now stand in your yard whichever home you live in.

**Bellstone Cut, Levels 24 to 35.** An old quarry between the Mosslight Glade and the Coppercap Warrens. A party of four levels a little faster here than in the Glade, and earns more gold. A hero on their own can hunt it too, but cannot farm it for far more than a party earns.

**The Glade pays more gold.** Moving up from Wickstead no longer cuts what a party earns.

**Hall Works.** The Hall sells the ten works you can see in your yard, and they stand in every home, from the cottage to the keep.

**Fair pay for small parties.** I fixed pay for groups of one to three heroes. Near the top of some grounds, such as the Icehouse, they earned more per hero than a full group for the same fight. Each kill now pays its fair share.

**The Coppercap Warrens pay more at their first Levels,** so moving up from Bellstone Cut at Level 36 no longer cuts your Level XP.

**Bones burn sooner.** Bones, bone chips, big bones and grave dust can be burned from Level 24.

## v0.3.20 — 2026-12-18 (Six New Hunting Grounds)

There is now somewhere new to hunt all the way to Level 168.

**The Tanyards, Levels 95 to 104.** Leather tanners hold the river crossing under Krell's Hold, and they skin whatever comes through. Mother Brannock carries a hornbow worth taking.

**The Lime Kilns, Levels 104 to 112.** The old kilns are lit again, and the dead burners walled up inside them walk out. The Burnmaster drops his maul.

**Sallow Moss, Levels 118 to 127.** Krell's soldiers dumped their dead in this swamp, and Old Sallow grew out of them. His lantern is a healer's weapon.

**Cobalt Delvings, Levels 136 to 150.** Kobolds took the cobalt mines back, and blue fungus grows on the old timbers. Gaffer Nibb drops a sword made from his pick.

**Charwood, Levels 136 to 150.** The colliers burn the wood to charcoal, and the soot and smoke get up and kill. Smolder's Poker and the Collier's Hood drop here.

**Gallowgate, Levels 157 to 168.** Body-takers dig up the hanged outside Havora's north gate. Hangman Crale drops a crossbow.

**Bring a party to the deepest three.** A lone hero can spend more on supplies than they earn in Cobalt Delvings, Charwood and Gallowgate.

**The way up is smoother.** The Ash Gardens are a little easier to start in, and Krell's Hold pays a little less XP and loot for each kill than before.

## v0.3.19 — 2026-12-18 (Inspect)

**Inspect other players.** Press another hero in town, or a name on the Leaderboards, to see their outfit, Levels, stats, worn gear and Traits. Nobody can see your bag, your bank or your gold.

**Bigger homes.** The House, Farmstead, Manor and Keep each have their own larger home to walk around. Before, they all looked like the cottage.

**A daily limit on selling town goods to the store.** Goods your town jobs make, such as bars, planks and drinks, now sell to the store up to about one hour of pay a day, shared by all your heroes. The Shop shows how much is left. Loot you sell with Dispatch doesn't count, and the Market is not limited.

**Windows open faster.** Seven windows that were slow to open the first time now open quickly.

**Market fixes.** An item can no longer be listed at a price nobody is able to pay. On phones, the price warning is no longer covered up.

**A new front page.** It shows the game, says what it is, and has one Play button.

## v0.3.18 — 2026-12-17 (Your Account)

**Download or delete your account.** Settings, then Account, now has both. Bring every hero home from hunting before you ask to delete. Deleting waits 7 days, and signing in again during that time lets you keep everything.

**Report a player.** Pick Report from a player's name or from a chat line, choose a reason, and block them in the same step if you like. The player you report is never told.

**Names the team takes back.** If a name breaks the rules, the new one now shows everywhere, and the player is asked to pick another for free.

**Reconnecting.** When the server can't be reached at sign-in, the game says so and keeps trying. Before, it signed you out.

**Missing pictures.** If part of the World fails to load, it now loads by itself once you're back online.

**A Credits page.** Settings, Help lists the artists, fonts and tools the game uses. The front page also says plainly that the game is open to everyone.

**A clearer privacy policy.** It now says what we keep, for how long, and what is removed when you delete your account.

## v0.3.17 — 2026-12-17 (Ice and Ash)

**The Icehouse, Levels 45 to 54.** Krell's men cut ice from the river where Hask's soldiers died, and now the ice gets up and walks. Fire works well on the ice monsters and frost barely marks them, so bring a mage. The steel set drops here, along with Coldwell's Daybook, a spellbook that hits the Undead harder, and Cutter's Mitts for rangers.

**The Ash Gardens, Levels 90 to 99.** Krell's priests plant the Pyre Field's ashes in the walled gardens under his Hold, and whatever grows there grabs anyone who walks through. This one favors the sword. The rune set drops here, along with Marl's Billhooks, hatchets that hit Vermin harder, and Sower's Apron for healers.

**Four new Traits.** Packed Ice and Clear Head roll at the Icehouse. Pruning Cut and Deep Roots roll at the Ash Gardens.

## v0.3.16 — 2026-12-17 (First Steps)

**Tamsin's first task can be finished.** She asked for 30 Giant Rats, but the Mill Cellar ends at Level 5 after about 28, so most new heroes lost the gold and the helmet. She now asks for 18, for the same reward. If you already hold the task, it keeps its old count.

**Task count on the hunt bar.** It now rises with your kills. It used to stand still for up to two minutes.

**Your bag shows on the doll again.** Pick a slot and the plain gear in your bag that fits it is listed with Equip. That list had gone missing for everyone.

**Fewer false starts.** After you recruit a party, the first tip points you to the Sewer. Heroes with no loot plan no longer show a Copy loot plan button.

**Grounds open at the right zoom.** Entering a hunting ground or the Tower no longer starts far out and then jumps closer.

**Stuck hunts.** If a hunt ever fails on our side, the server now restarts it. If it still can't go on, it ends from its last save so your heroes are free again.

## v0.3.15 — 2026-12-16 (True Depths)

**Depth means something again.** A party of tank, bow, mage and healer could reach Depth 20 in its first sitting on a new ground. Depths are now measured against that party, so a fresh one starts around the middle and Depth 20 takes your best gear at the ground's top Level.

**What changes for you.** Your hero hunts as deep as before and the pay at a given step stays the same, but the Depth number you see will be lower on most party grounds. Monsters past the old limits now pay for how deep you are, so a strong party earns more than it could before.

**Rares by depth.** Rare odds and Trait ranks follow the new Depths. A party that was reading Depth 14 to 20 found Rares faster than intended. It now finds them at the normal pace, and rank III Traits need your best gear.

**Outgrown grounds.** Pay on the Thicket, Wickstead and a few others drops off a little differently once you're past their Levels, so the next ground is still the better choice.

## v0.3.14 — 2026-12-16 (Rares for Sale)

**Rares on the Market.** You can now sell a single Rare, Very Rare or Signature at the Weighhouse. Press List on market on the piece in your bag, or open Sell and pick Rares, then set your price. It can't be less than the shop pays or more than 2,000,000 gold.

**Buying one.** Browse has a Rares tab with filters for slot and rarity, cheapest first. Each row shows the Traits and ranks, the item Level, where it was found and which of your heroes it suits. Buy asks once before it spends your gold.

**Fees.** A listing costs 1% of your price, kept if it doesn't sell, and the Market takes 4% of a sale. It stays up for 7 days. A piece you cancel or don't sell goes back to your Rares. Worn pieces have to come off before you can list them.

## v0.3.13 — 2026-12-16 (Any Weapon)

**Five new looks for every weapon.** The Wardrobe adds Barrow King, Bellfounder, Pyre-Sworn, Mosslight Stalker and Frost Reaver. Each one is drawn for every weapon, so any Premium hero can wear it, and each takes your hero's dyes.

**A clearer Wardrobe.** Looks your hero's weapon can't wear now sit on their own shelf, Other weapons. The look you have on says Wearing, with a Take off button beside it.

**Upgrades that tie.** When two or more weapons are equally good upgrades, the game now says there is an upgrade and lets you pick one. It used to say there was no clear upgrade.

**Clearer returns.** The return card has a Compare row for pieces that are as good as what you wear. The away card now counts the hero you were watching when you left.

## v0.3.12 — 2026-12-15 (Hand Over)

**Give a Rare to a friend.** A Rare or Very Rare can go to a friend's hero who was in the hunt when it dropped. Each piece can be given once, within 48 hours, and only if it hasn't been carried over onto another piece since. You can receive three a day.

**Join or Invite from a hunt.** Pressing Join or Invite while out hunting is now one press. Your heroes head home and the server finishes the join or invite for you, even with the page closed.

**Sell the rest.** When your Hearth's stoke rule says Sell the rest, the Remains the fire can't take are sold at the store's price instead of piling up in your bag. The return card shows what was sold.

**Hask's Ford opens sooner.** It now runs from Level 40 to Level 52, so the Barrow March starts five Levels sooner. Its monsters pay a little more XP and gold a kill, its body armor drops a little less often, and the Fordsunk task pays 5,400 gold. Rank II Traits now start at Level 40.

**Bronze Key weapons.** Weapons from the Hearth Chest's Bronze Key carry their Trait at rank II. Copies you already own become rank II too.

**Ash Wolves.** The Pyre Field's Lurchers are now Ash Wolves. The Kennel Tag is now a Brass Tag, and the Lurcher's Collar Signature is now Ash Wolf's Fang. Nothing else about them changed.

**The Wardrobe.** The Shop has a Wardrobe tab with 16 new looks. Premium heroes can wear them, and nine of them take your hero's dyes. Keeping a look for good with Crowns comes later.

**Clearer returns.** The return card has a "Choose pieces" row, Suits now checks armor weight, and identical Rares show as one row with a count. 43 items have their own icons, and new players get a batch of fixes to parties, loot and gold screens.

## v0.3.11 — 2026-12-14 (Choices)

**Gear with choices.** Armor and weapons from hunts now drop in three shapes. Armor comes as standard, Reinforced (more armor) or Fitted (more aim). Weapons come as standard, True (more accuracy) or Heavy (more damage). Each shape is worth the same, so pick the one that suits the hero wearing it. Wear upgrades never swaps a shape on its own.

**Your first Rare comes sooner.** A new hero now finds its first Rare after about 8 hours of hunting instead of about 17. After that, Rares still come about once every 15 hours.

**Old grounds keep paying.** A ground you have outgrown now pays more as you level past it, so you can stay with friends on an easier ground. Hunting advice never sends you to a lower ground than the one you picked.

**Friends and parties.** Joining a friend's party seats your whole company in one press. Invite takes one press too. Leave now asks once and takes all four heroes home together.

**Clearer screens.** The town shows how close you are to your next gold goal. A Rare tells you which hero it suits. When you return mid-hunt, the game asks whether to carry on.

**The ranger.** The ranger now lowers the bow when resting or walking and raises it to shoot.

## v0.3.10 — 2026-12-13 (One Road)

**One kind of hunt.** Every hunting ground is open to any party size, and the game no longer labels grounds "solo" or "party". Hunting advice now picks whichever ground pays your company best. When two grounds pay about the same, it sends you to the one that pays a little more.

**Rares from Level 1.** Rare pieces now drop on every hunting ground from Level 1, about one every 15 hours a hero. Twelve Traits moved to earlier grounds, so you can start collecting them sooner. A Rare's base item now fits the hero in your party who wants that Trait.

**Carry from early grounds.** The parts you need to carry a piece forward now drop on early grounds, and the carry fee is a little higher.

**Wickstead.** Wickstead now opens at Level 10, and its pay is tuned for that Level. Some Levels after 16 now take less XP. No hero loses a Level.

**Something to spend on.** The Hall's works open as soon as you own the House deed, so you don't have to wait for the whole Hall to be built.

## v0.3.9 — 2026-12-12 (Good Company)

**A faster start.** New parties reach Level 10 much sooner. Friends is open from the start, and a waiting party invite shows you the Party window.

**Parties pay.** Each hero in a party earns more for hunting together. Bold pulls back when someone's health gets too low, so fewer heroes die. Coins on several hunting grounds went up a little.

**Loot for your hero.** Personal loot only drops gear your hero's way of fighting can use, and the drop chances you see match. A dropped Trait or Signature piece is now called out in chat.

**Your party, your way.** A recruit can be any of the six ways, Mage included. The party leader can hand the lead to a friend. The Hunts list names the Traits each ground can drop.

**Shop and Market.** The Shop sells a plain weapon for every way of fighting and shows what you're saving for. Services tells you what Premium gives and when it ends. The Market opens at Level 10, or once a making trade reaches level 30.

**Sound.** Hits, kills, loot, Level ups and other big moments have sound. Set the volume in Settings.

**Smaller fixes.** A town job starts at your whole work day. When the food on your bar can be cooked, the game tells you how much. The away card names every death and comes back after a reload. Several Talent points can be spent at once. The fight setting is now called Fighting style. Phones got more room for Details, the bag and the party tabs.

## v0.3.8 — 2026-12-12 (Fair Shares)

**Fair shares in a party.** Each hero in a party takes their own share of a kill task, so nobody's progress gets eaten by a partner. A hero's first win in a Hall now drops a piece for their own way of fighting.

**A full bag stays home.** A hero whose bag has no free space won't head out to hunt. Clear some space first, so your loot has somewhere to go.

**Defense training.** The Defense yard now trains Defense at its own pace, and the Great Hearth stays as it was.

**Tower weapons.** A Tower weapon shows as the Rare it is, names the Trait it carries, and keeps its Trait in the upgrade tips and the Market. Tower bows carry File Breaker.

**Phones.** On a phone, a party of four keeps every tab in reach. The Work sheet reaches every category and lists jobs while you're out hunting. The hunt keeps its monsters in view, and a climb's floor and time read in full.

**Smaller fixes.** A pending friend request or party invite comes back after a reload. Monsters no longer get stuck trading one tile with a hero. A strike plays the swing it wound up for. Block counts and the away card read more clearly.

## v0.3.7 — 2026-12-11 (Solid Ground)

**Solid ground.** Sheds, crates and barrels are solid now, so heroes and monsters walk around them. Many hunting grounds have new details to spot, and some tell a story. The camera stays on the map, so the Mill Cellar's edge no longer shows half a black screen.

**Better moves.** Heroes swing and flinch in every direction, and monsters got their missing moves. A heavy blow shakes the screen, unless your device is set to reduce motion.

**Storage counts.** Food and drink in Storage now count on your bar, in town and when you start a hunt. Your heroes who use the same food or drink share it evenly.

**Town work and leaving.** A town job tells you what it took and where it came from. Leave now takes just one hero out of a party's hunt, and they're back in town in about five seconds.

**Clearer tips.** The recruit tip comes first. Go on alone now walks you through town to your next ground. Got it hides a tip until your next Level. The kobold tip only shows in the Sewer.

**Kill tasks.** The Thicket's tasks come in order, Pups first, then Gray Wolves, then Briarcoat Wolves. When one of your heroes takes a task, your other heroes in the party take it too. Take now picks a recruit's armor weight for them instead of getting stuck.

**Wear upgrades everywhere.** With Wear upgrades on, your heroes put on their best gear before every hunt, from Hunts, the Tower or the Catacombs.

**Smoother screens.** Town loads a little faster. The character sheet shows up at once, and switching heroes is smoother. When you set up a bar slot, the drink you picked now shows under Mana, not Heals. The Talent card goes away once you spend your point. Hero creation shows a plain figure until you pick a weapon.

## v0.3.6 — 2026-12-08 (A Clearer Start)

**A quicker first hunt.** Your first kills in the Mill Cellar come a lot faster, and new heroes reach Level 5 at a steady pace.

**Town work you can find.** The Town menu has a Work line, and your coach points you to cooking your catch and back to your party. A job starts at one hour, and Collect waits until the work is really done.

**Keep going.** You can set a hunt to carry on by itself when it would stop. It is off until you turn it on.

**Smoother screens.** Going Home closes the town windows. A reload at Home keeps you Home. Docked windows fit beside the world, and the phone bar folds out of the way after a hunt. Training's Buy button tells you why it is off, and Recruit shows up when it is ready. Gifts ask before they go.

**Better moves.** Nothing runs on the spot anymore, townsfolk included. The berserker's north swing is cleaner, druid and ranger idles are fixed, and ground effects are crisp pixels.

**Smaller fixes.** Pressing Start on a job while its price loads no longer gets stuck on Starting. Several party catches now show as one line.

## v0.3.5 — 2026-12-08 (One Party, Faster)

**Faster loads.** Opening the game, reloading mid-hunt and coming back to a hidden tab ask the server far less. Town feels ready sooner, especially on a phone.

**Your party reads as one.** Heroes in a party share one frame in the top bar, walk together in town, and end a hunt with one notice. The summary shows the whole party.

**Play from anywhere.** You can have four heroes playing per account. Sharing an internet connection with other players no longer blocks your first hunt.

**The Great Hearth, explained.** The window now says what it does in one line. Burn monster Remains to raise your luck, and more luck means more rare drops. Your luck shows as a plain number.

**Better moves.** Archers raise the bow and shoot from it in every direction. Dual axes cross cleanly when facing away. Idle heroes breathe instead of bouncing their knees. Melee heroes walk around monsters to reach their target instead of zigzagging, and Sewer Kobolds throw their spears.

**Smaller fixes.** Fighting far above your Level pays a little less, as it should. The hunt screen no longer jitters when a window docks beside an open analyzer.

## v0.3.4 — 2026-12-07 (Into the Fight)

**New heroes start fighting.** Press Play and your hero is already in the Mill Cellar with Tamsin's rat task. The hunt bar shows your task and how far you are from the end. Your three recruits wait in the party panel until Level 5.

**Welcome back, in one card.** Coming back shows one card: what ended, each hero's Level and gold, your best find and one button. The rest is under Details. Tally rewards earned while you were away show up there too.

**A clearer next step.** The game points you at one thing to do next. Windows and icons appear once they're useful. Turn on Show every window in Settings if you want them all now.

**Parties.** Every hero in your party can pick the next hunt for the whole party. Town and Home take your own heroes along.

**The look.** The Sewer is darker and moodier, grounds have new props and scenes, and map edges fade out softly. Knights raise their shields, archers aim, hatchet skills cross-slash, and small heals stay small.

**Smaller fixes.** The House window shows Upgrade House for your next size, with rooms below. Hunt prep shows the same bar as the hunt. Saying No thanks to a party tally sticks for a day. Chat starts small, and Character list and Sign out moved into the Menu.

## v0.3.3 — 2026-12-07 (A Friendlier First Hunt)

**Your first party hunt teaches as you go.** The Sewer explains your party, your action bar and the hunt analyzer the first time you need them.

**Editing a bar slot edits it.** Changing a spell in a slot no longer adds a second copy.

**Tamsin's tally works for parties.** When one hero takes a task, the rest of the party is asked too. You can choose to auto-accept your leader's picks.

**Swap gear mid-hunt.** Armor and jewelry upgrades can go on during a hunt. Weapons swap only for the same weapon type.

**Supplies.** Crafted ammo and food in Storage get used before the store buys more.

**Smaller fixes.** Challenge holds longer. Turnip Juice stays off the starting bar until you can use it. Houses have plain names. Heroes move and pull more sensibly in fights.

## v0.3.2 — 2026-12-06 (Signatures and the Flame)

**Signatures.** 23 named pieces now drop: from their home monsters on the Roads' grounds, from Lord Krell's daily prize, and from the Hearth Chest. Each card says where it drops.

**The company flame.** Your Hearth's flame now raises your Trait luck. Open the Hearth to stoke it. It burns Remains your trades don't need, and never Bones or Grave Dust.

**Inner Flame retired.** The old skill is gone. Every hero now recovers health at its old Level 1 rate.

**Full bags.** A full bag or a death on Bold sends only that hero home. The rest keep hunting, one Risk safer after a death. Each hero's bag space shows before you enter.

**Talents.** One "Spend as suggested" switch, and a list of what it spent. The suggested road now follows the moves on your bar.

**Healers.** Green Sickness now casts when your mana is at 40% or more, so the alone bonus really fires.

**Easier start.** Risk sits next to Enter. Recruits point you to forming a party. A hero minutes from its next Level is sent to the next ground.

**Traits.** Five weak Traits now trigger much more often, and every tooltip states its number.

## v0.3.1 — 2026-12-06 (The Roads Open)

**Talents.** Every weapon has its own country of talents. Your hero earns 1 point every Level from Level 2, and a suggested road spends them for you until you pick your own.

**Traits.** Rare gear now drops with a Trait on the grounds from Level 45 up. Hover a Rare in your bag to see what its Trait does.

**Carry over.** Move a Rare's Trait onto a better base from the gear slot in your bag.

**Temper.** From Level 40, temper your worn gear under Services at the Shop, with salts your company smiths.

**Imbue.** Put a made imbuement on your worn weapon, body or helmet for twenty hours of hunting.

**Your own loot.** In a party, each hero rolls its own drops.

**Recruits.** Any company with fewer than four heroes can now recruit up to four.

**Healers.** Undertow is gone. Green Sickness hits twice as hard while your healer hunts alone.

**The farm.** Raw crops no longer sell for more than their seed.

## v0.3.0 — 2026-12-05 (Risk, Recruits and Your Company)

**A big update.** Your heroes came with you, but hunts, gear and prices work differently now, so look over each hero before you hunt.

**Risk.** Pick Careful, Steady or Bold for each hunt. Careful and Steady fall back before a death. Only Bold can die.

**Recruits.** Three more heroes join you at Level 5, so you can hunt as a party of four from your first hour.

**The hunting day.** Every hero gets a 12 hour hunting day during the beta. You can buy extra blocks from the Shop.

**Your company.** Your heroes gather, cook, smith and cut runes between hunts, and make the food, ammo and kits they burn on the hunt.

**Fairer and safer.** The Shop and unlocks always charge the price you were shown. Pressing a button twice never buys or sends twice. Jobs and harvests stop and tell you when Storage or the bag is full, and take nothing. Clan names can't pretend to be staff.

**Coming next.** Talents, Traits, Signature items, Temper and Imbuements are built and switched off while we finish testing them.

## v0.2.143 — 2026-11-20 (Faster Loading and First-Hour Fixes)

**Faster loading.** The game now loads as a few bundled files instead of hundreds, so your first visit is much quicker. Fonts come from our own site.

**First hours.** The "Try a rune spell" tip offers a spell your hero can cast alone right now. The Book, Hunts and the Chronicle all agree the Mill Cellar is Levels 1 to 4, and its Chronicle page opens once you outgrow it. The character sheet shows the Bonus XP weekend. "Got it" on a tip card hides it until your next hunt instead of for good, and it works on cards that wait for you to read them. The away card says how a gathering job ends, with a button to stop or change it. Locked titles show the kills they need and what they cost.

**Smoother.** No more hitch when a hero dies and goes back to town. Buttons look and behave the same in every window. The hunt camera keeps the map's art in view.

**Hunts.** Buying a Blessing or changing your stance or setup during a hunt now takes effect a few seconds later, after the fighting the game has already worked out.

**The House.** The Trophy Room is off sale until it can hang your trophies. Rungs you already bought stay yours.

**The Shop.** Sell all junk no longer sells keys, so the Hall Key to Krell's Hold stays in your bag.

**Behind the scenes.** The server does much less work for each hunt, so the world stays fast as more players join.

## v0.2.142 — 2026-11-20 (Tank Spells and Tougher Monsters)

**Tank spells.** Sword and shield heroes get two rune spells of their own. Frost Slam chills every monster next to the tank. Shelter gives everyone close by a shield, and goes off when a monster starts a big spell. Both work in a party only, from Melee 12 and 20.

**Tougher monsters.** Every monster has 10% more health and hits 10% harder. Kills give less Level XP, so Levels take a little longer. Monsters at the back now cast spells at Pyre's Reach, Krell's Hold and the Cold Bilge.

**The Tower.** Floors past 100 get hotter and harder. If your best floor is past about 140, start lower. Floor 100 is the quick Platinum run. When a Tower run ends, your crafting starts again. Party members see the same floor as the hero you're watching. A kill and a fall on the same step no longer stalls the run. The end card says Keys earned.

**First hours.** The Mill Cellar ends your hunt at Level 5 and tells you where to go next. If you come back low on stamina, the card shows what you can do that costs none. The Hunts window says why a party can't enter a ground someone has outgrown.

**Bows.** New bow heroes start with Flame Volley on their bar.

**Parties.** A hero who runs out of food now says so, instead of "party member left".

**Look.** The sign-in screen opens on Hearth Square. Windows open faster. The practice yard sign is gone until the yard is ready.

## v0.2.141 — 2026-11-19 (Scaled Hunts and Bonus Weekends)

**Scaled hunts.** Pay gold to raise an early ground to your Level. XP, gold and drops all go up, and the card shows by how much.

**Live events.** Bonus XP weekends are here: +25% Level XP from Friday to Monday (12:00 UTC), every other week, starting this Friday. Open Halls runs Wednesday 17:00 to Thursday 05:00 UTC, and calling out a boss costs no gold while it's on.

**Training Yard.** Training now ends the moment you stop it, and you won't be charged for another hour after that. Gear, Storage and the Hunts window tell you to stop training first instead of saying you're hunting.

**Parties.** When everyone else leaves a party, the last hero is no longer stuck in it alone. Mosslight Glade is now Recommended for a party of four from Level 16, since that's where it earns the most.

**Gear.** The Equip upgrades button now fills an empty armor slot with anything better than nothing, and switches you to your chosen armor weight when it can. Wands, staves and bows no longer show melee numbers they don't use. Plain earrings and the Shop's rings and necklace now help every fighting style. Steady is stronger.

**Coming back.** Hunts that ended while you were away show in Earlier hunts. The gold on the away card now takes out the yard fee, so it matches the gold you have. On a phone, the Hunt again button shows without scrolling.

**Town.** Storage shows your bag and your storage side by side. Town, Home and Havora sit in the top bar, so the world has more room. The Farm and the House have their own pictures. The Tower door shows what happens when your run ends, and what it costs.

**Fixes.** The crafting banner counts down what's left to make. If an action fails, your bag and gold no longer show old numbers. Hunt prep warns you when your food is too weak. Three cookbook recipes nobody could get are gone.

## v0.2.140 — 2026-11-18 (Jewelry and First Hours)

**Jewelry.** Two new pieces. Fang Studs help your swings land, or give you some mana back each time you finish a monster. The Seam Jasper Band takes a stone: amber for more crits, pale blue for harder spells, red for swings that carry into the monster next to your target. Goblin Diggers in the Warrens can drop a Seam Jasper. You can now reforge a Hallmarked piece into the next tier and keep both of its perks.

**First hours.** The farm coach tells you where your land is. A coach card you close with Got it moves on to the next one. Buying a hero slot asks first. Item tips say what Level a piece requires. Sell all junk keeps your Best find. Double-clicking a window button no longer selects its text.

**Storage.** Deposit all materials in one click. Clicking fast queues your moves instead of saying "Too many changes".

**The Tower.** Its labels say what they mean: Kill XP is a share of normal hunting, Stoke costs Cinders, and being spat out costs no XP.

**Coming back.** Gold on the end-of-hunt card now matches the away card and your purse. When a hunt stops to keep your gold reserve, the card says why with the numbers. A hunt the yard took over keeps its Gold, Kills and Best find. The away card has Bless again. The analyzer calls coins Coins.

**Hunt prep.** A pick you make survives Back. Each slot shows one food line for your band. Empty armor slots only offer your weight.

**Parties.** When one hero's hunt ends, the others keep their settings.

**Town and phone.** The Hearth Chest is in the Town menu. On a phone, the hunt summary names your next ground, and the Hunts sheet shows whole lines.

## v0.2.139 — 2026-11-18 (Drops, Returns and the Sewer)

**Every weapon drops.** Every weapon type and shields now drop at every tier, so your next weapon comes from hunting. Armor, weapon and shield recipes that duplicated drops are gone. A few starter gloves and belts are now Thicket Rares. Klappa's Club is now Klappa's Klub.

**Coming back.** The away card no longer disappears when a hunt rolls into yard training. It tells you how the hunt went, any death and what your Blessings saved, then that the yard took over. Gold on the card matches your purse after supplies. The yard card shows the skill levels you gained. Old cards stop coming back. A death card offers Bless again. Fueling the Hearth and earning a title now show a notice.

**The Sewer from Level 5.** A party of four now does best in the Sewer from Level 5. The party window's estimate reads your leader's tier, and the Hunts window only recommends a ground for a party where a party gains. Sewer coin per kill is a little lower.

**Hunt prep.** Every ground card warns when your bar food is too weak and names the slot. Saving in Hunt prep keeps the bar you set. The Next upgrade line never offers armor of the wrong weight and says where your next piece comes from.

**Dawnsteel Tempering.** A Tempering ladder for Dawnsteel gear, Levels 88 to 110.

**Players online.** The online count includes everyone still hunting on the server. Hover it to see what people are doing.

**Windows.** Bench recipes compare with what you wear and show the fee for the whole batch. The bag has one footer line and shows empty spaces. The Book's ground pages show their monsters and drops, and the Chronicle has a page list. The hunt summary during a hunt shows the current hunt.

**Havora.** The Great Hearth's wings end in clean stone. The Hearth Chest glows green only at its locks, and a lock flashes gold when a key turns.

## v0.2.138 — 2026-11-18 (The Great Hearth)

**The Great Hearth.** Havora's Hearth is rebuilt. A red banner with the H hangs from the chimney, the town crest is carved into the stone, and the fire is bigger.

**The Hearth Chest.** The chest now sits on the Hearth's dais. It glows green, dark smoke leaks out of it, and every so often the lid jumps.

**Green fire.** When someone opens the Hearth Chest, the fire turns green for a few seconds with dark smoke. Fuel and powders color the smoke too. When people use the Hearth at the same time, an opened chest shows first, then fuel, then powder, and nobody loses what they paid for.

**The Tower.** Requires Level 10. The window shows which party members are under it.

**Boss call-outs.** Calling out a boss requires 10 wins against it on its normal hunt. The window shows your count, like "Rat King wins: 2/10".

**Hunt results.** The end-of-hunt card shows your results first: Level, Level XP, gold and kills, then the loot. Coming back after time away, one card shows each hero's results, best find and a Hunt again button.

**Character windows.** Bigger hero on the Character sheet with a bar for each skill. Outfits show twice as big. Character select shows your hero in its colors.

**Configure.** The action list has more room, nothing wraps, and a locked action says what it needs.

**Bag.** Hearth fuel buttons say Burn and Burn all.

**Wording.** Weapon lists say "Dual axes". A hunting ground's monster list is headed "Enemies".

**Fixes.** Every drop shows on the end card. Confirm boxes stay on screen. Name tags no longer cover the guide. The away card counts long absences in days. Entering a hunt from a window's link closes that window. Big counts on phones read like "1.4k".

## v0.2.137 — 2026-11-17 (Setups on the Go)

**Switch setups mid-hunt.** Press Use on another setup during a hunt to swap to its bar. Your gear stays on. Works for setups that use the weapon you wear.

**Hunt prep.** The button on the action bar now says Hunt prep (P). Basic setup is a big button that loads your weapon's starter bar. Both rows of the bar fit in the window.

**Bag.** All your gear slots show without scrolling.

**Wiki.** Level XP and skill XP are now plain tables with XP to the next Level and total XP.

**Havora.** The Hearth Chest sits by the fire with metal locks that catch the light. The props and seats around the Hearth are no longer copies of each other.

**Krell's Hall.** The card now asks for four heroes: a tank, a healer and two more.

**Fixes.** "1 Bone" instead of "1 Bones" everywhere. A single Hearth feed no longer counts down your whole stack.

## v0.2.136 — 2026-11-17 (Ground and Stone)

**Havora's mountain.** The mountain above Havora is real rock now, with cliff faces, terraces and loose scree. The quarry floor is worn granite and the mine yard has rough dirt edges.

**Hunting grounds.** Softer ground edges and paths across the hunting grounds. The Slake's pools have real shores. The Pyre Field's coal beds are broken up. The Warrens' walls follow the tunnels. Wickstead, the Thicket and the Glade have stepping-stone fords.

## v0.2.135 — 2026-11-17 (The Burning Tower)

**The Burning Tower.** Climb the Tower floor by floor, alone or with your party. Every 10th floor drops a key. Take your keys to the Hearth Chest in town to open it for Tower weapons, supplies and a rare chance at the Key Warden outfit. Each kind of key opens the chest 6 times a week. Unlock the Key Ring tab in your bag and it holds every key you carry.

**Training gear.** The Arms Master now sells training gear. Each item says how long it lasts, like Training Sword (12 h), and Buy asks before it spends your gold. Open one in Training for 200% skill XP while you train.

**Call out a series.** When you call out the Rat King or Chief Coppercap you now pick how many fights in a row. Each fight costs stamina and a small fee. A win can drop his loot and a piece only a called fight drops. The page shows what a win can drop and warns you before a fight you are likely to lose. Open Halls now waives the gold only. Stamina is still spent.

**Krell's Hall.** Any hero in the party can bring the Hall Key. Lord Krell's loot is once a day per hero, and your first win always drops a piece. The hall page shows his whole loot table and your odds.

**Income and runes.** From the Mosslight Glade on, monsters drop less gold and their loot sells for less. Carved runes now cost 28 gp and Graven runes 44 gp.

**Setups and spells.** Every weapon has a basic setup ready to load. When a new Level unlocks a spell, a prompt lets you add it to your bar in one press.

**Top bar and Chronicle.** The top bar groups the windows into short menus. The Wiki has a new Chronicle with your hero's story so far.

**Havora.** A new Hearth plaza, cleaner ground edges, bridges that fit their rivers, chimney smoke and flowing water. Six townsfolk now go about their work in town, each with a look of their own. Every hunting ground got softer, more natural edges, and floors no longer show a repeating tile.

**Next buy.** Back in town, the hunt summary names one next buy your gold covers and opens the window where you buy it.

**Party XP.** One party XP table now counts on every hunting ground. Mixed parties earn the most on Dangerous and Deadly.

**Barrow March gear.** Three new shields drop in the Barrow March, and Tempering now goes up to tier 6 with new Tempering Salts. The Castle and the top room upgrades are now for sale in the House.

**Loot plans.** The bag can copy another hero's loot plan in one press.

**Sharper art.** Pixel art stays crisp at 125% and 150% Windows scaling.

**Fixes.** Training no longer stops after 10 minutes. Feeding the Hearth now sends your hero back to its job. Turning Cut now works with any melee weapon and no shield, like two axes, a club or hammer, or bare hands. If you set up your own bar, add it from Spells. Inviting a hero who is already in a party now names them. More game text is now short labels.

## v0.2.134 — 2026-11-16 (When the Hunt Ends)

**When the hunt ends.** On a hunt's page you can now pick what your hero does after the hunt. It can go back to its job, wait in town or train a skill at the yard. Yard time is charged when the training starts. Crafting jobs now pick up again after a hunt too, for what they still had left to make when you set off. If you leave a hunt yourself, your hero waits in town.

**Training.** A training session now shows what is going on in the hunt bar, the hunt analyzer and the World line. Its end card and coach card talk about the training, not a hunt. On a phone the analyzer fits over the town.

**Shorter game text.** Menus, buttons and settings now use short labels instead of full sentences. For example Gold to keep is now Gold reserve. Story text is unchanged.

**Selling old gear.** The bag has a new Select outgrown button. It picks every piece of gear below the tier you wear, Rares included, so you can sell it all at once. A very big sale no longer fails. It sells 64 stacks a press and tells you how many are left.

**Fixes.** The Party window shows each member's real stamina. The world no longer goes black after a resize or when a piece of town art loads slowly.

## v0.2.133 — 2026-11-16 (Party XP fix)

**Party XP on Dangerous and Deadly is fixed.** Parties of 3 or 4 on Dangerous and Deadly at the Mosslight Glade, Hask's Ford, the Slake, the Pyre Field and Krell's Hold were earning far more XP than intended. Their party bonus is now in line with the other grounds. Parties still earn more than hunting alone. Normal, pairs and solo hunting are unchanged.

**Party window.** It no longer tells a party to add a class when no class can be added.

## v0.2.132 — 2026-11-15 (The Barrow March)

**The Barrow March is open.** Five new hunting grounds from Level 45 to 110 up the old road north: Hask's Ford, the Slake, Muster Barrows, the Pyre Field and Krell's Hold. New monsters shoot from range and mend each other, so use First target to drop the menders first.

**Krell's Hall.** Get a Hall Key in Krell's Hold and take your party in to face Lord Krell. Recommended: 4+ players. Bring Salted Lobster or better.

**Chief Coppercap.** His called fight is retuned so it plays fair with Challenge on or off.

**Fixes.** The rare drop alert always names the hero who got it. The Market's Refresh button no longer covers the Browse tab on a phone. The Last hunt box no longer shows up empty while a window is open. Tag lines on the Hunts page never start with a dot.

## v0.2.131 — 2026-11-14 (First Target)

**First target.** You can now pick which monster your hero goes after first. Open More fight settings on the hunt bar and choose one from First target. Each hero keeps its own pick, even in a party.

**Monster names.** Turn on Monster names in Settings, under Interface, and every living monster in a hunt shows its name.

**Fixes.** Your hero now faces the monster it's about to fight, not the one it just killed. Heroes cross every bridge and ford on the bridge or the stones instead of walking through the water. The doubled mine tracks in Mosslight Glade are now one track to the cart, and a few props that made no sense are gone. The stamina refill always shows the price the server will really charge, and when your stamina is already full it says so. The same goes for blessings, training and the other things you pay for. The bag's key hints no longer get cut off and now show when you press ? on the window. A lot of game text is easier to read now.

## v0.2.130 — 2026-11-14 (Clear Views)

**Fixes.** An open window no longer covers Leave hunt, Setup, stance or Target when a hunt starts. On a phone, the tip card under the hunt bar keeps its buttons below the words, so the title fits on one line. Tamsin’s board shows the reward she will really pay before your first task, and says the armor weight once. The hero screen and the bag both call the starter weapons Hatchets or a club. The Tally no longer gets squeezed when the hunt analyzer is docked. Closing a window and pressing Enter right away opens Chat again like it should.

**Faster start.** The sign-in screen now shows up right away. On a phone it used to take about 17 seconds and now takes about 3. The rest of the game loads in while you type.

## v0.2.129 — 2026-11-13 (Small Fixes)

**Fixes.** Gathering now stops when your bag is full, and the Work panel tells you why. Pressing Enter on a button presses that button instead of opening Chat. A hero who falls before a monster dies no longer gets a share of its gold or loot. Hunting grounds now say which Level they are suited to. They were never locked, and now the text says so. The last hunt's summary closes when you start a new hunt. Hunt settings has an Effects button.

**Area moves on your bar.** Turning Cut, Raking Shot, Hoarfrost and Spring Tide join your action bar when you reach their skill Level.

## v0.2.128 — 2026-11-13 (The Training Yard)

**Train a combat skill in town.** Open the Training Yard from the yard in town and pick Melee, Ranged, Magic or Defense. Your hero works that skill on a dummy that never falls. You pay a little gold for each hour, a bit more as the skill gets higher. Your hero keeps training after you close the game, for up to 12 hours or until your gold runs out. Only that skill goes up. There is no Level XP, no loot and no stamina used, and it is slower than hunting, so hunting is still the fast way up. Training is solo, so leave your party first.

**A dummy for your house.** Once you own the Hearthside Homestead, you can put a training dummy in your house and unlock it one skill at a time. The first unlock costs 150,000 gold and the next ones cost 250,000, 400,000 and 600,000. Training on it costs nothing. One of your heroes can use it at a time.

**Fixes.** The heal warning when you set up an action now counts monster spells, so it warns you about the biggest hit a hunt can really throw at you. Monster spells on a scaled hunt now hit as hard as the rest of that hunt. Steel, Mithril and Ember pickaxes look like pickaxes now, not axes.

## v0.2.127 — 2026-11-13 (The Wiki)

**There is a wiki in the game now.** Press / or open it from Settings, then Help. It has every skill, every hunting ground with its Levels and monsters, and the formulas the game really uses, like your chance to hit, your max hit and how XP adds up to Levels. Each formula works an example with the same numbers the game uses, so the wiki is never out of date. Search finds anything in it.

**Some monsters cast spells now.** The ground lights up where a spell will land, so you can see it coming and step out of it. Some spells hit the whole party at once. More monsters means more spells, so the harder difficulties hit harder.

**Four new area moves for heroes.** Turning Cut hits every monster standing next to you. Raking Shot hits every monster in a line through your target. Hoarfrost chills a group and slows it down. Spring Tide is the Healer's party heal, with a long cooldown and a high mana cost. Your bar has new conditions to go with them, like when the party is low or when a monster starts casting at you.

**Effect sliders.** Settings has sliders for how strong the effects look, for your hero, the rest of the party, the monsters and the danger marks.

## v0.2.126 — 2026-11-13 (Room to Grow)

**A bigger bag.** Storage shows how full your bag is, with an Expand button that adds 20 stacks. The price grows with each step.

**Havora has a key.** Press X to open Havora, where you buy powders, stand a round at the tavern and give to the Works. On a phone, Havora is on the icon row and House sits under All characters.

**Your first hunt reads better.** The hunt summary shows your loot first, so your first drop is the first thing you see. Shop rows only say how many you carry when you carry some. Hunt prep names the setup on your bar. Free Blessings stop asking three times, and the weapon tip waits until you are home from your first hunt.

## v0.2.125 — 2026-11-12 (Make as Many as You Like)

**Pick your own count at a bench.** Next to 1, 5 and All there is now an X. Press it, type how many you want, and the next Start makes that many. It works for runes, bars, food and everything else you make at a bench.

**Tidier headers and tip cards.** Got it and Don't show tips stay on one line each, and a long window name like Gathering and crafting takes two lines, not three.

## v0.2.124 — 2026-11-12 (Faces and Frames)

**Every window has the same header now.** The icon, Back, the title, Help, the hotkey and Close all sit in one row. Back takes you to the window that opened this one, so a Monster page goes back to Hunts. The old Back buttons inside the windows are gone.

**Windows open where you'd expect.** On a wide screen the bag opens next to Storage, the Shop and your Character, so you can move things across. Hunts and Hunt prep open over the dock and leave everything else alone.

**Creatures have faces now.** Forty-three creature heads and twenty-two item icons are drawn in the game's pixel style. A creature's head sits beside its name on its Monster page and on Tamsin's tally. A creature without a head yet shows no empty box.

**Phone tip cards are easier to read.** On a phone, a tip card keeps its title on one line, and Don't show tips and Got it sit on their own row below the text. The party invite's Join button now sits under the town card, and the Shop's tip card no longer crowds the buttons.

## v0.2.123 — 2026-11-12 (Your Town, Your Way)

**Tips are yours to turn off.** Every coach card has Got it and Don't show tips. Got it closes that card. Don't show tips hides them all, and Settings, Interface, Show tips brings them back.

**Town criers call out tips in Local chat.** The Town Crier, Garrick the Smith and Tamsin Reeve speak up now and then about something you haven't done yet, with a link that takes you there. They go quiet during a hunt and when Show tips is off. Only you see their lines.

**Coming home from a hunt has a guided path.** The hunt summary lists what to do in town, each one press with its real count and value. Wear the better gear you found, sell what your loot plan marks for the shop, put away what it marks for Storage, bless, then hunt again. One gold button at a time, and done steps stay ticked.

**Tamsin's tally board got a new look.** Tamsin talks to you at the top and tells you where you stand. Your own tasks come first, with her tally marks and the exact count, the piece she'll give you, and what you'll get. Her board shows only the tasks you don't hold, with the ground as a link and a proper Take button. The armor weight and slot order are behind Change.

**Bag selection works like a file list.** Ctrl+A selects everything shown and again clears it, Esc clears, Shift picks a range, Ctrl+click adds one, a plain click picks just that one. The selection line shows what the shop would pay, with Sell, Deposit and Lock right there, and Deposit and Lock move every stack in one go.

**One word per button.** Every window uses the same word for the same action: Equip and Unequip on the doll and for outfits and titles, Deposit and Withdraw in Storage and the loot plan, Back instead of "Back to the list", Enter with party instead of "Start with party", New setup and Use equipped in Hunt prep, Cancel, Decline and Abandon where it used to say "Forget it", "No thanks" and "Give up".

**Hunt prep is a setup builder now.** Pick a setup on the left, change its stance, target, chase, distance and gold to keep, drag slots to move them or drop one on another to swap, press a slot to set what it does and when, press Sort to lay the bar out the way your hero reads it, then press Save or Save and use. Use puts any saved setup on with one press, Use equipped copies what you have on into the picked setup, and New setup saves a fresh one.

**Windows no longer open with their bottom cut off on smaller screens.** Hunts, the bag, the Market and the rest fit what they show, and a list never stops halfway through a row. The Hunts advice names the ground that's right for your Level.

**On smaller screens (under 1280 px wide) the hunt analyzer, the Tally and your Party panel start minimized,** so you can see the fight. The Tally still shows your count, and Hunt details opens the analyzer.

## v0.2.122 — 2026-11-11 (Hunting Alone Pays)

**Hunting alone earns 15% more Level XP.** A hero on its own gets the bonus on every ground and tier. A mixed party of four still earns about 15 to 25% more per head than a hero alone, now from a bigger share of each kill. On Normal every group fights the same packs, and bigger pulls come only from Dangerous and Deadly.

**The level curve was refitted** to go with it. Hours to Level 10, 25 and 50 are about the same as before. Your Level can drop by one when this lands, because the XP you have is measured against the new curve. Nothing you earned is gone.

**Coppercap Warrens gives less Level XP per kill** than it did, about a quarter less, so the ladder from the Glade up reads right. Bought scaled hunts also pay a little less for a party, so a bought hour is never the best party grind.

**The Brook Bear lives in Vine Hollow.** A harder hunt in Mosslight Glade brings it, and its page says so.

**You can call out the Rat King and Chief Coppercap on your own now.** Same price, still three calls a day, and the warning tells you what you are walking into.

**Wolf Meat cooks at Cooking 1.** Jarl's Rime Necklace is Jarl's Collar.

**Equip upgrades tells you when a stronger plain weapon would lose your bane.** If you wear a Bramble Blade and an Iron Sword sits in your bag, the line says the Iron Sword hits harder and the Bramble Blade does +40% to Plant monsters, and leaves the pick to you on the doll.

## v0.2.121 — 2026-11-11 (Plainer Names)

**Some gear and monsters have plainer names.** Coifs are Hoods, Vambraces are Bracers, Torcs are Necklaces and Greaves are Leg Plates. The Kobold Tosher is the Sewer Kobold, the Gray Whelp is the Gray Wolf Pup, and the Dire Gray Hackle is the Dire Gray Neck Fur. Your gear stays the same.

## v0.2.120 — 2026-11-11 (Tamsin's First Task)

**Your first task from Tamsin comes early.** Bring her 25 rats from the Mill Cellar in your first minutes and she pays 25 gold and a Bronze Helm. A card tells you when it's safe to close the game, because your hero keeps hunting.

**Tamsin no longer pays you armor you're already wearing.** She skips that slot and gives you the next piece, or crafting materials if you're wearing them all.

**If you start a hunt on your phone, the tab on your PC sees it right away,** and it sees the hunt end too.

**Tier 4 gear sells for about half its price, tier 5 about a quarter, tier 6 and up about a tenth.** Mithril Hatchets (Smithing 45) and the Maple Crossbow (Crafting 45) can be made now.

**Hundreds of item, hunt and monster lines are rewritten plain,** so they say what a thing is for in words a person would use.

**The server settles fights faster.** Nothing about the fights changes. A watched hunt's confirmed loot, gold and XP now refresh a little less often, while the fight on screen keeps moving.

## v0.2.119 — 2026-11-11 (Better Finds)

**Equip upgrades picks a better weapon even when it has a monster bonus.** A Bramble Blade now goes on over a Practice Sword, and the tooltip says what the bonus does.

**Monsters fight with their own moves.** They strike with their own attack animations, flinch when hit and fall the way they face. Heroes flinch when hit too.

**Your heroes are all in the top bar now,** even ones you haven't opened in this window, and one click on Play brings them in.

**Skill bars and XP to next level always match your real skill level.**

**Top loot shows your gear and rare finds first,** and the welcome-back note names your best find.

**Bless all gets you every blessing in one press,** and the hunt warning shows what a death really costs with your blessings on.

**Coming back after a hunt ended tells you what your hero did next.** It went back to its gathering job, or it waited in town, and you see for how long and the one thing that would have filled that time.

**Monster pages use the game's own labels now.** Attack Speed, Damage Type, Elements and Tier, and the page says in real numbers how much harder a monster hits on Dangerous and Deadly. Packs say when they respawn.

**Crafting stations have a Sort menu,** so you can list recipes by what you can make, by level or by name, and each station remembers your pick.

**Smaller fixes.** Item tooltips close when you close their window. The rune tip names the right tab. Dispatch loot says what it did after a sale.

## v0.2.118 — 2026-11-11 (Max Hit)

**Monster pages show Max Hit now.** That's the hardest a monster can hit you. The heal warning in Configure action uses it too.

## v0.2.117 — 2026-11-11 (Lighter Reload)

**Reloading is a little lighter.** When you reload, each hero who is waiting in town loads once instead of twice.

## v0.2.116 — 2026-11-11 (Your Level, Everywhere)

**Your Level shows the same number everywhere.** The Level bar, the character list and the away recap all read the Level the game keeps for your hero. When an update changes Levels, you see the new one right away.

## v0.2.115 — 2026-11-10 (Honest Health)

**Your Health reads right after a reload.** If you reloaded in the middle of a hunt, your Health could show 1 for up to a minute. It was never really 1. The bar shows your real Health right away now. Party members, monsters and the boss bar had the same problem and are fixed too.

## v0.2.114 — 2026-11-10 (One Fight for Everyone)

**Every hunt is the same fight, alone or in a party.** Monsters don't change with your group size anymore. You get 5% more Level XP when you hunt alone. A mixed party still earns more than a party of one class.

**Levels take a bit more XP now, so your hero may show one Level lower.** You didn't lose any XP. The Level bar moved because hunts changed. Your max Health and mana follow your Level.

**Healers get Undertow.** It's a damage spell that only works when you hunt alone, so a lone Healer can keep up.

**Look up any monster.** Click a creature on a hunt's page to see its Health, how hard it hits, what it's weak to, and the XP and gold you get for a kill. Every drop shows its chance per kill and what the item is for.

**Drop chances on the Hunts page were a little low for some monsters.** They now match what really drops.

**Havora has a Training Yard.** You'll find dummies, targets and an arms master there. The fires in the forge, oven and cauldron flicker now. A sergeant stands at the gate. Crops on your farm now grow through four stages you can see.

**Signing out takes you off the online count right away.** Before, it took about a minute. Heroes that are hunting or working keep going.

## v0.2.113 — 2026-11-10 (A Death That Counts)

**Dying costs more.** A death now takes 6% of your Level XP, up from 2%, and you can lose a Level. You never drop below Level 1.

**Blessings matter more.** They cut the loss by 25%, 50% or 75%. Before, they cut 32%, 63% and 95% of a much smaller loss.

**Extra hero slots cost gold.** New accounts start with one hero slot. More slots cost 300,000, then 750,000, then 1,500,000 gold. If your second slot was empty, it’s gone. Heroes you made and slots you bought stay.

**Equip upgrades names ring perks.** The preview now says what a ring does, like "Wear Banded Signet (Follow-through, +1 Melee accuracy)." Thanks for the report.

**Plainer words.** About 40 lines across Configure action, food and Hunts were rewritten to read the way a person talks.

## v0.2.112 — 2026-11-10 (Runes on Hand)

**Spells keep casting when your runes run out.** A spell slot now uses the runes you carry first. When those are gone, it buys runes from the shop for each cast and keeps going. Before, a slot that named no shop rune just stopped casting. In Configure action you can turn off using your carried runes, or have the hunt end when your runes run out.

**Runes live in the Spells tab.** Configure action has one Spells tab now. Pick a spell, then pick which rune it uses right below it.

**Each rune shows what it does for your hero.** Rune choices show the damage your hero does with them, like "13–23 damage", instead of a percent.

## v0.2.111 — 2026-11-09 (Take Me There)

**Links take you where they say.** When a line names a place, like "The Shop sells them," it is now a link. It opens that window on the right tab with the row in view and ringed.

**Your bag splits Junk from Materials.** The Loot tab is now Junk. Anything a recipe, a craft or the House can use is a Material, and "Sell all junk" never sells one.

**Spell numbers match what your slot casts.** A spell's tooltip shows the rune your slot will really use. The cost line reads like "Cost: 30 mana · 1 Scored Fire Rune (8 g)". Deeper shop runes no longer say "Plain", and conditions that count things say what they count.

**Five titles have new names.** Wolfer is now Wolfslayer, Gamekeeper is Warden, Knotcutter is Crownbreaker, Grate Thief is Sewerlord and Cauldron Thief is Slagbreaker. A title you own keeps working under its new name. Titles now sit on their own line under your hero's name.

**Changing weapons keeps your spells.** Swapping to another weapon used to remove the spells it can't use from your action bar, and they did not come back when you swapped back. Now they stay on the bar, behind the moves your new weapon can use, and return to the front when you change back. If you lost spells this way, put them back once and they will stay.

**The Hearth waits for the walk.** A hero sent to the Hearth finishes the walk before anything else happens. A hero who was working goes back to that job afterward.

## v0.2.110 — 2026-11-08 (Heroes at Rest)

**Your heroes move when they stand still.** While they wait in town or between fights on a hunt, heroes now breathe and shift their weight. Every outfit has its own idle, and so do the people of Havora.

**You can turn idle animations off.** Open Settings, then Interface, and switch off "Idle animations". Heroes, townsfolk and monsters then stand still between actions. Walking, attacks, hits and falls still play. The switch applies to every hero you have open.

**Inventory search shows only what the server found.** While it looks, the list says "Searching…". If a search fails, it says so instead of showing a guess. A few lines that said a section would "switch on later" now say they are reading your hero.

## v0.2.109 — 2026-11-08 (Four Heroes)

**An account now holds up to four heroes.** The fifth hero slot is gone from the character screen. If you already have five heroes, all five stay and keep playing.

**Old shop rows are gone.** A few upgrades that did nothing (farm buildings, worker hires and extra farm land rows) were removed. None of them ever showed in a window.

## v0.2.108 — 2026-11-08 (Honest Labels)

**Monster descriptions only say what is true.** When you look at a monster, it no longer says it "shrugs off" a weapon. That never changed the damage you deal, so the line is gone. "Weak to" still works the way it says.

**Tempering tells you where to get the salts.** The Tempering screen now names where each ingredient drops. Big Bones for Fine Tempering Salts drop from the Hobgoblin Foreman and Chief Coppercap at the Coppercap Warrens. Bone Chips for plain Tempering Salts drop at the Sewer and the Mosslight Glade.

## v0.2.107 — 2026-11-07 (Clear Shop Labels, Faster Reload)

**The Shop and the Farm say what you need before you pay.**

- A seed in the Shop now says when your farm plots need an upgrade before you can plant it, for example "Needs plot tier 2 to plant". Carrot and wheat seeds need tier 2.
- The Farm no longer lists a Farmer's Deed as another way to pay for a land upgrade. That item left the game in October.

**Reloading during a hunt is quicker.** After you reload the page mid-hunt, your hunt shows again in a few seconds. Before, it could sit on "Still loading the world" for over a minute.

## v0.2.106 — 2026-11-07 (One Rule for Every Hunt)

**Every hunting ground now follows the same rules.** A ground's Level now decides how hard its monsters hit, how much health they have and how much gold they drop. Before, each ground was set by hand, so some were much easier or richer than others. If you're partway through the game, some hunts will feel different. Your hero keeps all their progress.

- The Mosslight Glade's monsters hit 20% harder on Normal.
- At the Meadowbrook Thicket and Wickstead, no single hit takes more than a tenth of a new hero's health.
- Millrace Sewer monsters hit less often, but harder. You take about the same damage, and better armor now blocks more of it.
- The Coppercap Warrens drop more gold. A party of four earns about 45% more an hour.
- Levels 5 to 8 need a little less XP.

**Dangerous and Deadly now work the same way on every ground.** A harder tier sends more monsters at you at once. They hit harder, have up to 10% more health and give more XP per kill. Dangerous gives up to 20% more XP and Deadly up to 25% more. Gold per kill is the same on every tier. The hunt screen shows how much harder each tier is.

- At Wickstead and the Sewer, a hero hunting alone fights the same number of monsters on every tier.
- A party with two different classes earns more XP at the Mill Cellar and the Sewer. Three different classes at Wickstead earn a little more too.
- The Party window now shows the real XP bonus your party gets.

## v0.2.105 — 2026-11-07 (No Immunities)

**No monster is immune anymore.** Every element now hurts every monster. A monster can still resist an element and take less from it, but never nothing. Sewer slimes take half damage from fire, frost and poison, and the Fire Elemental takes half from fire. Your fire spells work in the Sewer again.

**Dangerous and Deadly are riskier when you're under-leveled.** At Wickstead and the Glade, monsters on Dangerous and Deadly now hit harder. If your Level is below the ground's, you still get extra XP there, but you'll use more supplies and die more often. A full party of four at the right Level isn't affected, and Normal doesn't change.

- At Wickstead, a hero hunting alone on Dangerous or Deadly now fights the same number of monsters as on Normal. The monsters just hit harder.
- A monster that was already bleeding when it came into view shows the right health.
- The "Missed blows and immune hits" setting is now just "Missed blows".

## v0.2.104 — 2026-11-06 (Sign Out Means Sign Out)

**Sign out stays where you click.** On a computer, the Characters and Sign out buttons used to slide along the top strip while your other heroes loaded. A click meant for Sign out could land on Characters, which left you signed in. Both buttons now stay put, and signing out no longer opens your next hero on the way out.

**A living hero never shows 0 HP.** While you watch a hunt, health bars now match the server after every swing. Before, a tank's bar could slide down to 0 while the hero was still alive and fighting. When you level up during a hunt, your new max HP now shows right away.

**Plainer words, round two.** Boss call results, tutorial notes, item text, Tamsin's greeting and the older What's new entries now read as plain sentences.

## v0.2.103 — 2026-11-06 (Even Steps)

**Smoother first Levels.** Levels 1 to 9 now climb in even steps, so Level 6 no longer takes twice as long as Level 5. Level 10 and up cost the same XP as before.

- **Your hunt summary shows the tier you picked.** An ended hunt keeps its Normal, Dangerous or Deadly label.
- **The Town Crier tells you first.** If you are muted in chat, the Crier says so and shows when the mute ends. You no longer press and get an error.
- **Plainer hunt messages.** The messages your hunt sends back now read in plain English too.

## v0.2.102 — 2026-11-06 (Clear Invites)

**A clearer invite message.** If an invite code doesn't work at sign-up, the message now says so in plain words and tells you that you can leave the code blank.

## v0.2.101 — 2026-11-06 (Plainer Lists)

**More plain words.** Lists in the game now read like sentences. A hunt's drops say "bodies, legs and Bramble Blade", death notes and your action bar explain things in short sentences, and item requirements read "Needs Ranged 45 (you have 42)".

## v0.2.100 — 2026-11-06 (Plain Words)

**Plainer words.** A lot of the game's text is rewritten in plain English. Kills earn Level XP, the Thicket is a tougher challenge, and the tutorial, hunt cards and Hunts list say things more simply.

- **Your gold shows the right number.** If you signed into another account in a second tab, the first tab could keep showing the old account's gold while it played the new one. Now that tab reloads as the account you just signed into. No gold was created or lost. Only the number on screen was wrong.

## v0.2.99 — 2026-11-06 (Rings and a King)

**Call out a boss.** A party can pay to fight a far stronger Rat King (10,000 gp) or Chief Coppercap (30,000 gp), up to 3 calls a day. At half his health his adds go after whoever isn't your tank, and at a quarter he rages, so your action bar decides the fight. There's no XP, coin or loot in it. Bring him down for a title and your name in System chat. Lose, and the game tells you where it went wrong and what to change.
- **Crafted rings.** Make a Banded Signet at Crafting from Bronze Bars. Before you press, the bench shows your odds of a Fine ring with one perk (Keen, Surge or Follow-through). At Crafting 30, the Hallmark adds a second perk of your choice for 25,000 gp and a Road Carnelian, a gem the Turncoats carry. Graded rings trade on the Weighhouse like any other piece. The plain Signet is still in the Shop.

## v0.2.98 — 2026-11-06 (Every Creature Breathes)

**Monsters no longer stand frozen waiting for your blow.** Every creature on every hunting ground now breathes, shifts and flicks its tail while it stands, and anything with wings keeps beating them while it hovers.
- A Cleave set to fire at 2 or more monsters now fires. It counted its own swing as one monster, so it waited forever. Now it counts the monsters it can really hit, up to three.
- Etched runes cost 12 gold a cast, up from 10, so the stronger spell is worth its price without making Scored runes pointless.
- A crafter now gets the "Weighhouse is open" card when a bench skill reaches 30, not only at Level 10.
- In the Havora window and the Outfit tab, a button your purse can't pay for stays off and says how much more you need, and the last gift button offers what you have.
- After you temper a piece, the answer appears in the page instead of covering its note.

## v0.2.97 — 2026-11-05 (A Town That Grows)

**Your hero's colors.** Pick four colors when you make a hero and everyone sees them, in town and in hunts, on every outfit. Trying on new colors in the Character window's Outfit tab is free. Saving them costs gold, more at higher Levels.
- **The Weighhouse goes up.** All of Havora can now give gold to raise the Weighhouse on the east bank, 100 gp to 25,000 gp a day from one account. Tap its plaque on the high street, watch it climb through five stages, and the biggest givers go on the plaque.
- Planting is quicker on the Farm. Pressing an empty plot brings the seed list into view with the seeds you can plant at the top, and after you plant, the list stays open on your next empty plot, so there's no more scrolling up and down. "Plant N empty plots" fills every empty plot with that seed in one press and tells you if it runs out of seeds partway.

## v0.2.96 — 2026-11-05 (Three Ways to Hunt)

**Three ways to hunt.** Every hunting ground past the Mill Cellar can be hunted Normal, Dangerous or Deadly. Harder hunts hit harder and often bring more monsters at once, for more XP on every kill and the same gold and drops. It replaces the + and - on a hunt's page. Your pick is kept for each ground, and a party leader's pick holds for everyone.

## v0.2.95 — 2026-11-05 (First Spells)

- A bow, crossbow or wand that keeps its distance now fights the pack it pulled. Run back to the edge of the pack's ground, your hero used to step out and the whole pack healed to full. Now it stays in, so its hits count and the XP comes in, and a cornered hero can really get caught.
- A new Mage or Healer now casts from the very first fight. Every starting spell buys its rune from the store for 1 gp a cast, and Frost Lance or Green Sickness fires even on a lone monster. A new card, "Why it waits", explains the slots that hold back. A new Ranger or axe hero no longer starts with a crossed-out spell. Flame Volley and Rend are offered with their price instead.
- The store now sells deeper runes for your spells, from 8 gp a cast for Scored up to 24 gp for Graven. Pick one on a spell's slot in Configure action to cast that stronger version at Plain's three-quarter strength. Plain stays 1 gp, and your bar never changes unless you change it. Bound runes now make fewer to a job and sell for more, so a runecrafter can sell below the store.
## v0.2.94 — 2026-11-05 (A Smith Needs Salts)

- Crafters can use the Weighhouse now. A bench skill at 30 (Smithing, Crafting, Cooking or Runecrafting) opens it for your whole account, just as a hero at Level 10 does.
**Tempering takes crafted salts.** Each rung now takes Tempering Salts as well as gold, or Fine Tempering Salts for gear worn from Level 30. Mix them at Smithing from Iron Bars and the Bone Chips or Big Bones your hunts bring home, or buy them at the Weighhouse. Any of your heroes can use them from Storage.

**The Coal Seam.** A richer coal rock at Mining 30, and a rock's row now says about how much an hour brings, so you can see what a higher rock is worth.
- Your action bar now says when a slot is waiting. Fireball is set to fire at 2 or more monsters, so on a lone monster its slot dims and shows "2+", and hovering it or pressing it tells you why. Circle of Renewal does the same when you're not in a party. What a slot does hasn't changed. To fire on one monster, remove its condition in Configure action.
- Every hero now gets three setups free. The fourth costs 15,000 gp and the fifth 40,000 gp. Heroes keep every setup they have saved.

## v0.2.93 — 2026-11-05 (Gold With Somewhere to Go)

- A round's fireworks now climb and burst high over Hearth Square for the whole 45 seconds, and a Town Crier's line stands out in Global on its own gold band.

**Throw a pinch on the fire.** Hearth powders turn Havora's flame a new color for everyone in town, for 30 seconds, from 2,000 gp and up to five a day.

**Stand a round.** Buy the town a round and everyone in Havora sees the fireworks, from 5,000 gp and up to three a day.

**The Town Crier.** From Level 10 you can pay to have one line called out to the whole server, from 1,000 gp and up to five a day.

**Gold Given.** A new monthly board ranks the accounts that have given the most to the town. It has no prize, and it resets every month.

**More setups, and titles.** Every hero gets two action bar setups free and can buy three more. Titles are earned by kills and then claimed with gold, so a name beside your hero says what it has actually hunted.
## v0.2.92 — 2026-11-05 (Standing Your Ground)

- A bow, crossbow or wand that keeps its distance now fights the pack it pulled. Run back to the edge of the pack's ground, your hero used to step out and the whole pack healed to full. Now it stays in, so its hits count and the XP comes in, and a cornered hero can really get caught.
- A hit no longer turns your hero or a monster into a pale blur for a moment. Whoever takes the blow now jolts back a little, so you can always see their armor and face, and the spark of a blow that missed.

- Carrion Crows carry a little more coin.
- Capes no longer make monsters miss. A cape now takes a share off every blow that reaches you: 3% for a Graypelt Cloak, 7% for a Houndskin Cloak. Earrings, necklaces and rings no longer add Defense. Only a shield does that outside armor. Frostfin Supper and River Chowder now take 5% and 3% off every blow for a few minutes.
## v0.2.91 — 2026-11-04 (The Smith Tempers)

- A blow that misses your hero now strikes a small spark off it, on the side the blow came from, instead of floating "miss" over its head. Your own missed swings leave a small scuff on the monster. The combat log says who missed whom in words, and "Missed blows and immune hits" in Settings turns the sparks off.
- The chat's Combat tab now shows its lines at the window's normal size, follows the newest one and names everyone in them. Its filters fold away under "Filter lines".
**The smith tempers your gear.** On the Shop's Services tab (R), a hero wearing gear from Level 15 up can pay gold for a little more from it. Each rung of Blows makes your blows and heals land 1% harder, and each rung of Armor lets 1% less damage reach you. There are five rungs of each. Every tier of gear has its own rungs. It can't fail, nothing wears out, and your hero keeps it through a death.
- On a slow connection the town opens sooner. The game now waits only for the art around your hero, and the rest of the town loads behind it.
- Carrion Crows carry a little more coin.
- The Drain Rat, Sump Slime, Granary Rat, Barn Wasp, Barn Spider and Turncoat each have a look of their own now, and 19 items that borrowed another item's picture have their own icons.

## v0.2.90 — 2026-11-04 (Armor That Answers)

- Leather Boots give a little less armor, so Studded Boots are a real upgrade.
- Drain Rats, Briarcoat Wolves and Glade Poachers carry a little more coin.

**Your own party.** A third hero costs 25,000 gp, a fourth 75,000 and a fifth 250,000.


- After you buy a hero slot, your characters stay on the screen and the game says the slot is yours at once, instead of a bare "Reading your characters…".
- Changing weapon on a bar you've edited no longer leaves the last weapon's moves crossed out. They come off and the new weapon's moves take their places. A setup still keeps its own bar.
- Before you go no longer warns a club hero about the runes for a spell that weapon can't cast.
- Before you go now says which Blessings you have on, what they save you on a death, and the price of the next.
- Making juice now says "Making Turnip Juice", not "Cooking Turnip".
- The answer to your last press leaves a window after half a minute, so an old "Put on 3 pieces." isn't still there when you come back.
- Got it can no longer finish a card you haven't seen yet, so the coach doesn't skip a step.
- On a phone: the Heroes button names the hero on screen when there's no room for a tab, What next has its More, the away card no longer sits on a sliver of the coach card, and Configure action says your hero uses a slot by itself. Its icons are sharp now.
- In Configure action, picking a spell keeps Details on the spell you picked, instead of the row that slid under your pointer.
- The Hunts window is wider, so the first row of who lives on a ground isn't cut off above Enter. A long line in the list no longer starts with a stray dot.
- The bag shows a row more on a laptop screen, because its tabs and search now share a line.
- Reloading just as the game opens no longer loses your hunt summary or your "While you were away" card.
**Friends with the same weapon.** Four friends with the same weapon in Meadowbrook Thicket now earn more Level XP.
**A cloak for the Glade.** You can wear the Houndskin Cloak at Level 22 now, and stitch it in Crafting from 12 Wolf Pelts and a Bear Pelt. Brook Bears only come to a pull of 3 or more at Mosslight Glade.

**Equip upgrades gets you dressed.** An empty slot no longer waits for you to choose. It takes the armor weight you picked at Tamsin's, or the one you already wear, or the one that suits your weapon. You can still change any piece on the doll.

**No old news on your way back.** Coming back to a long hunt no longer opens on "Your hero just ate".
**Armor works against the monster in front of you.** How much armor takes off a blow now depends on how strong the monster is, not on your Level. Weak monsters barely get through, and strong ones get through low armor more. The character sheet shows what your armor does against a monster of your Level.
- A tab showing a hero the server no longer holds now goes to your characters screen instead of standing still.
**A sharper world.** The picture now fits its frame exactly at every screen size and display scale, so the art no longer loses a row or column of pixels.

## v0.2.89 — 2026-11-04 (Still Here)

**Friends see you while your tab is in the background.** A hidden tab stopped telling your friends you were online, so you dropped off their list after about a minute. It now keeps saying so.


- The sign-in screens now link the Privacy Policy and the Terms of Service, and Create account says what pressing it means. Both pages were rewritten to say what Hearthrise really does today, including that your characters will be wiped before Steam Early Access.
- New in Settings, under Help: "Share session recordings to help fix bugs". It is on by default. Turn it off and the game stops recording your screen at once.
**What next is one goal.** The card now names the one thing worth doing next, with the press that does it, and More shows the rest. It tells you when your next hero is free or paid for, when more stamina is yours to buy, and which harder ground is your next step up. The Hunts list marks that ground too and opens on the harder ground you last hunted.

## v0.2.88 — 2026-11-04 (Simply Harder)

**No hidden penalty for rushing.** A monster now hits every hero the same way, whatever your Level. A hunting ground above your Level is simply full of monsters stronger than you. Expect to spend more on supplies, or to die, for more XP and better loot. The game still warns you and asks you to press once more.
- Mend, Rend and Protective Ward now have their own icons on your bar and in Configure action.
- The Bronze-Rimmed Shield, the Kingsgrate, the Iron Hatchets, the Oak Crossbow and the Crown Shard each have their own picture, so you can tell a new find from your starting gear at a glance.

## v0.2.87 — 2026-11-04 (Upgrades You Can Feel)

**Upgrades you can feel.** Iron and Steel Warhammers and Hatchets hit harder, so moving up to one now speeds up your hunts, and Klappa's Club still hits as hard as an Iron Warhammer. Four friends with the same weapon in Meadowbrook Thicket earn a little more Level XP.

- An email link that has expired or was already used now tells you so on the sign-in screen, and what to do next. The sign-up and reset messages mention spam.
- The email you typed stays typed when you move between Sign in, Create an account and Forgot your password.
- If your confirmation link has expired, signing in now offers "Send me a new link" instead of sending you back to the dead one.
- Pressing Fuel all no longer answers with "Already fueling, stop it first" on the stack you just lit.
- The Hunt summary always shows Next, Hunt again and Open bag when it opens, even after a long reason like running out of stamina.
- Tutorial cards keep their numbers current: "You have 19 left" no longer sits over a bar that says 6.
- "Turnips are ready" now points at Cooking once you have harvested, instead of back at the Farm.
- The "You died" tutorial card writes big numbers with commas, like the popup above it.
- "Costs are personal" is gone when you hunt alone, and a party reads "You each pay your own supplies."
- On a phone, the next Bless is no longer hidden behind "Blessing I is yours", and nothing reads on above the Shop's tabs. Each Shop tab opens at its top.
- On a phone, a tutorial card's close button shows its cross, which used to sit over the card's words.

## v0.2.86 — 2026-11-04 (Rush If You Dare)

**Gold means more.** A third hero now costs 50,000 gp, a fourth 200,000 and a fifth 800,000, so what to save for is a real choice. Harder grounds pay more: Coppercap's coin is up and the Rat King carries a little more, Wickstead and the Glade's poachers pay a little less, and Iron, Studded and Adept armor (helmets, bodies, legs, boots) sells for less at the shop. A stamina top-up costs more too, so an extra four hours is worth thinking about.

**Rush if you dare.** Any hero can walk into any hunting ground now. Harder grounds give more XP and better loot, and the further under a ground's Level you are, the harder its monsters hit, including heroes already hunting a little under it. The game tells you the risk, asks you to press once more, and a death names what killed you and why. Heroes far under both the ground and their party's top Level earn a much smaller share of XP.

## v0.2.85 — 2026-11-03 (Klappa's Club)

**New weapon: Klappa's Club.** Reforge your Practice Club with 6 Bronze Bars and 3 Small Fangs and swing it from Level 5. It hits as hard as an Iron Warhammer. Sell spare gear keeps it. Selling it by hand warns you that nothing sells the Practice Club that makes another.

**A clearer start.** Your first view of Havora shows the Great Hearth and Tamsin's board. Creating a hero says there's nothing to choose, because your hero owns every weapon. Your first Take at Tamsin's asks for the armor weight that suits you, and you can change it under her board. Equip upgrades now puts on a better weapon of the kind you hold and never changes how you fight.

**Gold and gear.** Sell spare gear in the Shop with one press and one confirm. It keeps what you wear, higher tiers, Rare pieces and anything locked or set to Keep or Deposit. A card says what your gold buys once you can afford another hero.

**Parties.** "Hunt together" can be dismissed. The Party window shows how to invite on every tab. "Cash in" warns that leaving can bring your party home.

**Fixes.** All characters says "Bag worth", so it no longer reads as a second purse. Friend requests and messages leave your alerts once answered or read, and "came home too" leaves with that hunt's summary. The Hunt summary no longer keeps "Setting out." or covers its buttons. In the Inventory, Fuel all and Stop stay in reach above the status line. The Shop's tabs stay whole when you scroll. Putting on armor in town keeps your hero at full HP.

**Phones.** A hunting ground's page has more than twice the room to read, and windows use the full height in town. Tutorial cards stand beside windows and show their whole text, and the longest ones show a gold arrow when there is more. Hunt Details shows all four tabs and more numbers, and the Party panel starts folded when you hunt alone. More slots and the setup name have easier buttons, and Create hero shows all five ways to fight. After Create account, only the answer and the way back remain on the card.

## v0.2.84 — 2026-11-03 (Try Again)

**The game starts more reliably.** If a file fails to load while the game starts, the page now tries again by itself, and only asks you to reload if that doesn't help.

## v0.2.83 — 2026-11-03 (Carry It In)

**Carry supplies into a running hunt.** Press to carry food, drinks, ammo and runes from your backpack into a hunt that's already going, from Hunt prep or the action slot. What you don't use comes home when the hunt ends.

**Ammo you can't use yet waits.** It stays on your bar and says why. It isn't shot or bought, your next ammo fires, and it wakes at the level. Spell slots now show as struck only when the spell really can't cast.

**The Mosslight Glade bites harder.** Its monsters land their blows more often. Good armor still pays well, and a thin kit pays in food. Below a hunt's floor, monsters hit harder for every Level you're short. The XP is big, and you may lose gold.

**Parties.** The Thicket now takes parties from Level 5, with bigger pulls, so same-weapon friends lose less. The Party window tells you how a party compares with hunting alone, and hunt pages say each drop goes to one of you. A new card at Level 10 asks how big a pull you can hold, and what it costs.

**New goals from Level 15 to 30.** Wickstead's three rare pieces wear at 15, Glade Poachers can drop the Houndskin Cloak, and Tamsin's Glade task pays Steel pieces, once each. Brook Bears drop Bear Claws about twice as often, and a few more pelts.

**Getting in.** If your account isn't on the invite list yet, you now see your account id with a Copy button. Send it to whoever invited you, press Check again, and you're in once they've added you, without signing in again. hearthrise.net now has a "Have an invite? Sign in" link.

**Fixes.** Town zoom is now the same on all your heroes, and one hero can't get stuck zoomed out. The "Last hunt" bar no longer comes back when you switch heroes. Storage always shows the answer to a press, even with your bag scrolled down, and tells you why if your hero is out hunting. "Level XP before bonuses" in the analyzer now shows the real figure.

## v0.2.82 — 2026-11-01 (Your Own Stock)

**Your own food and drink.** Putting your own food or drink on the bar now puts it ahead of the store's, so a hunt spends yours first.

**Heroes keep working.** A hero gathering or crafting while you're away now keeps earning without waiting for you to come back. A bug could leave a hero stuck until you returned, and that's fixed.

**You'll see messages.** Private messages and friend requests now pop up when they arrive.

**The leader picks the hunt.** A party member's Hunt again no longer starts a new hunt for the party. A member can still go back into a hunt the party is on.

**Easier on a laptop.** Coach tips inside a window shrink to one line, and the Inventory keeps your gold and bag space in view. "Enter town" fits on the screen when you make a hero.

**Tamsin's board comes first.** Her tasks are at the top of her window, a Take button that's off says why, and your Tally count shows while you hunt.

**Party fixes.** The Party window's buttons fit, Disband asks first, and if a party's leader falls, your other hero's Hunts window says why Enter is off and offers Leave party.

**Hunt prep tells the truth.** Hunt prep and Before you go now count the food, drink and ammo your hero actually carried into the hunt, so they stop saying you're buying from the store when you aren't.

**Small fixes.**
- Town and Home stay at the top right whenever you're not in a hunt, including after a hunt ends or a hero dies.
- Stance buttons and your hero's job line read in full on wider fonts.
- Sell all loot's confirm names any rare finds it's about to sell.
- The top-bar stamina button asks before it spends.
- The away card says when a friend ran out of stamina, rather than saying they left.
- The hero list no longer says a hero is working on a job that has already finished.
- The bench fee line shows the real amount for small fees.
- Long window titles fit, and Shop names fit on a phone.

## v0.2.81 — 2026-11-01 (Fair Pay)

**Crafting pays.** Gathered and refined goods have new shop prices, and forged gear now sells above the metal in it. Hunting still pays more at the shop.

**The bench tax.** A town bench now takes 15% of what a job's goods would sell for at the shop. Own the matching room in your house (Forge, Workshop, Kitchen or Library) and every hero on your account works free. If a hero can't pay, the bench stops and says so.

**House rooms cost more.** Forge, Workshop, Kitchen and Library upgrades are now real gold goals.

**Panels stay on screen.** Windows and panels stay in reach at every desktop size.

**Coming back.** The away card keeps up with what's happening now and leaves when the hunt ends. A hero working in town gets one too, saying what the job did.

**Parties tell the truth.** A hero's role now comes from what they're wearing right now. You're told when someone declines, leaves, closes the party or removes you, and why a friend's exit sent you home. The leader is warned before starting a ground that's too high for someone.

**Where items come from.** Item tips now say where to get an item, what it does and who buys it.

**The four-hero limit.** Trying to play a fifth hero opens a clear popup in the middle of the screen.

**Leaderboards.** The Roll of Honor is now called Leaderboards.

## v0.2.80 — 2026-11-01 (Better Together)

**Mixed parties earn more.** A party with different classes now earns more Level XP each than hunting alone: Melee, Ranger, Mage and Healer each count. A party of one class doesn't get the bonus, and on some grounds earns a little less. The party window tells you what yours gets before you go. Coin and loot are unchanged.

**Parties pull more on their own.** On the Mill Cellar, Thicket, Wickstead and Glade, a party starts with a bigger pull than a lone hero, so grouping doesn't slow you down. A lone hero's pull hasn't changed.

**Bear Pelts.** Brook Bears now drop them, so you can finish the Ironvale Keep and the Trophy Room. Bigger pulls at Mosslight Glade bring the bears: 3 or more. Bear Claws are now a rare find.

**House costs you can actually pay.** Some Shrine and Trophy Room upgrades now ask for materials that are in the game. Hearthrise Castle and the top-level room upgrades are hidden until their materials are in too.

## v0.2.79 — 2026-11-01 (Straight Answers)

**Tamsin pays what her board says.** A piece your hero already found or wears no longer changes her reward. A held task shows what it pays, and the prep screen says where it counts, so a hunt on the wrong ground won't surprise you.

**Coming back.** The away line tells you how much stamina is left or how long ago the hunt ended, and the end card shows your stamina now. Before you go, you always see how long your hero will last.

**Level warnings tell the truth.** A hunt above your level now says what it really costs. It gives more XP and hits harder, and in weak armor you can spend more on food than you earn, or die. The Hunts window also says bigger pulls pay more once your heroes can hold them.

**Benches stop when a hunt ends.** A hunt ending on its own no longer restarts a bench job, so your loot won't get burned or crafted without you asking. Gathering still carries on.

**The Weighhouse adds up.** The sell sheet shows what you get for the whole stack, listings read a full 7 days, and notices say what you received.

**Less to read.** Fewer coach cards before your second hunt, and the next one to buy is named at its real price. Warnings for no arrows and no weapon are clearer, and a run of small wording slips are fixed.

**On a phone.** Coach cards are smaller, Leave and Disband stay on the sheet, Disband asks first, a tapped item no longer covers its buttons, sign-up and the sell sheet fit the screen, and you can invite to a party by name.

**Lighter on your machine.** The game downloads about half as much art after sign-in, with the same pixels. A still town stops redrawing the screen, each open game asks the server less often, and a reload makes fewer calls.

**Fixed:** reloading no longer brings back the hunt bar after a hunt has ended.

## v0.2.78 — 2026-10-31 (The Weighhouse)

**The Weighhouse.** A market for every player, kept by Aldous Pell (M). List from your bag or storage, browse by category or search, and buy from other players, all anonymously. A hero needs Level 10 to trade. Below that you can still look around.

**How it works.** There's a small listing fee, and the Weighhouse keeps 4% of each sale. You see both before you press. Your gold arrives the moment something sells, and whatever doesn't sell in 7 days comes back to your storage.

**On phones.** Roll of Honor and Report a problem moved off the icon row to make room, and both are listed in All characters. Report a problem is also in Settings, under Help.

## v0.2.77 — 2026-10-31 (The Roll of Honor)

**The Roll of Honor.** A new window (Z) ranks Havora's heroes by level, total level and each skill, by hero name.

**Full bags.** A hero carrying every kind of item the bag can hold no longer loses the hunt when a new kind drops.

**Parties.** Coin from a party hunt now splits evenly between the members. Before, the first seat took most of it. A hero idle in town now hears about party invites and changes right away.

**A hero who can't fight.** A hero with nothing to attack with goes home after 10 minutes instead of standing in the hunt until stamina runs out. Bronze Arrows stay free.

**Slow reloads.** Reloading no longer waits on your other game tabs, which should cut the long waits some of you saw. We now measure how long loading takes, so we can see if it's still slow for anyone.

## v0.2.76 — 2026-10-31 (A better first hour)

**The bow shoots from its first press.** Equipping a bow now loads a shot, and Enter warns you if your bar has nothing to attack with. No more archers standing in a cellar buying food.

**Tips stay out of your way.** Cards come in a better order, the ones that ask something have a Got it button, and in a hunt they fold after 20 seconds. The Help page has its own card now, and it has the stamina numbers right.

**Phones.** Hero tabs are big enough to press, a Heroes button brings them back on small screens, the rest of the hotbar is one press away, and chat sits on screen. A held icon shows its name, a gray button says why, and the game tells you when your connection is the reason you're waiting.

**Easier on your computer.** A still town no longer repaints sixty times a second, so older laptops should run quieter. Switching heroes no longer slowly fills up memory, and a hidden tab does far less. Slow first visits now show a loading screen instead of black.

**Numbers that add up.** The character screen says how to get more slots. The pack count goes up when you press +. The shop says what Sell all skips and when a sale is capped, and tells you exactly what it paid. The hunt bar says when food comes from the store, and party kill counts are no longer doubled.

**Past the first day.** Tamsin has a new task at Wickstead. Equip upgrades now puts on a higher armor tier even if it ends a set bonus. The next-step card says what level a bench item needs.

**A correction.** Last release we said slow reloads would now take about a second. Some still take longer. We're still working on it.

## v0.2.75 — 2026-10-31 (Back where you left off)

**Reloading keeps your place.** A reload reopens the heroes you were playing instead of the character list. Reloads are faster too. The slow ones that took 5 to 12 seconds should now take about a second.

**Hunts look right.** A dead monster no longer stands back up when you reload or switch heroes, and big pulls no longer lose monsters off the screen. Coming back to a hidden tab catches up smoothly instead of freezing for a moment.

**A full bag no longer locks you out.** If a hunt brought your bag home over its limit, your hero couldn't equip, sell or finish town work. Now you can, though you can't add new stacks until you make room.

**Tanks find open ground.** In a big pull a tank walled in against the edge of a pocket now walks to roomier ground, so the whole pack can reach it.

**Small fixes.** Food isn't used up when you're already at full HP, and the bag says why. A shot spell with no ammo now says "Needs ammo" instead of looking ready. A Hearth run ends right when the last fuel burns. A forfeited hunt brings your hero home at full HP. A tomato's last harvest says "Harvest and clear plot". Tutorial tips stop sending you back to the Thicket after you've moved on.

## v0.2.74 — 2026-10-30 (Lighter saves)

**Lighter hunt saves.** The server now does about half the work each time it saves a hunt, so more parties can hunt at once without slowing down. Nothing changes in how hunts play.

## v0.2.73 — 2026-10-30 (Faster and smoother)

**Faster start after an update.** After each update, getting from Play to town took about 1.5 s. It now takes about 0.3 s.

**Smoother town.** The town draws only what is on screen, so it no longer stutters on slower computers.

**Smoother hunts.** The hunt screen updates its numbers with less work, so a four-hero party stutters less.

## v0.2.72 — 2026-10-30 (Home and healed)

**Back to full health.** However a hunt ends (you leave, stamina or supplies run out), your hero now comes home at full HP. Before, only a death refilled it, so a hero who left hurt started the next hunt hurt.

**Behind the scenes.** The server now cleans up a table that was quietly filling its disk, and database updates can no longer stall your hunts while they wait their turn.

## v0.2.71 — 2026-10-30 (Clearer between hunts)

**After a hunt.** The summary always shows what the hunt earned, even a short one. In town the hunt sign reads “Last hunt: Wickstead” instead of looking like you are still there.

**Picking a hero.** The character list says when a hero is out hunting, and where.

**Getting ready.** Hunt Prep shows how much stamina is left, and the Hunts list says “No best yet” instead of “New” on a ground you have already hunted.

**Wording.** Action bar tips read “When my HP is below 50%”, and the bag no longer tells you to open the bag.

## v0.2.70 — 2026-10-30 (Parties and leaving)

**Party pulls follow your pick.** A party kept the number of monsters per pull from its first hunt on every hunt after it, so a party that once picked 3 stayed at 3. Each new hunt now uses the number you pick.

**A party ends together.** If the server cannot accept a party’s hunt, everyone goes home at the same moment, not one hero at a time over a few minutes.

**Leaving a hunt.** “Still processing your leave…” no longer shows after the hunt has already ended.

## v0.2.69 — 2026-10-30 (Mosslight Glade fixed)

**Hunts in Mosslight Glade no longer end on their own.** When a Brook Bear dropped its meat, claw or tooth, the server refused the hunt’s progress and sent your hero home after a few minutes. Every Glade hunt since v0.2.64 hit this. The bear’s drops now count, and a new check covers every drop on every hunting ground. Hunts that already ended are not restored.

## v0.2.67 — 2026-10-29 (Ready without a snack)

**Hunt Prep.** A hero whose food or drink slot is empty no longer reads "0 food" and not ready. Food is optional, so it is now a heads-up, and if your bag holds other food it says which and how to put it on the bar. A ranged hero with no arrows and no store behind them now shows "0 ammo", since they cannot attack.

## v0.2.66 — 2026-10-29 (No more standing around)

**Hunts keep moving.** When every pack is down, your party now walks to the next spot and waits for the respawn there, instead of standing on the pocket it just cleared. The long pauses after a big pull are gone. Levels from 6 up now take a little more XP, so the time to each Level stays where it was.

**A cleaner first bar.** A new sword hero no longer starts with a crossed-out Flame Strike. A tip in the Mill Cellar offers it when you have a slot free, and explains the rune it costs. Styles that start with a rune spell are told which rune to buy before the hunt.

**Small fixes.** Equip upgrades says why when it can't choose between two pieces. Each Farm crop shows its own Farming level. "Plant your land" waits until every open plot is planted. New cooks stand at the fire, not in the road. On phones the tutorial card no longer covers your hero, and an ended hunt's empty bar no longer sits over the town.

## v0.2.65 — 2026-10-29 (A smoother first hour)

**Wear what you find.** Armor you bring home is now put on for you when it beats what you wear, using the armor weight you chose with Tamsin.

**Clearer first steps.** The loot plan no longer says the shop won't buy things you just sold. Tips read more naturally, and "Level 2" is now "Your first Level", so it no longer shows before the bar has moved.

**Better on phones.** Hero creation shows all five ways to fight, bag rows no longer break one word per line, and Tamsin's card leads with what to do.

**The Hearth keeps up.** A hero whose Hearth fuel runs out now stops for everyone, even after its player has logged off.

## v0.2.64 — 2026-10-29 (Boars and bears)

**Two new creatures.** The Orchard Boar now roots through Wickstead's burned orchard, low, heavy and hard to put down. Up in Mosslight Glade, the Brook Bear fishes the springs and Vine Hollow, and it hits harder than anything else there.

**Bear on the menu.** Brook Bears drop Raw Bear Meat and Bear Claws, so the two bear dishes in Cooking can finally be made.

**More gear to make and find.** Bronze Gauntlets are now forged at Smithing, on a new Armor tab. Apprentice Gloves, the Apprentice Sash and the Leather Belt are made with Crafting. Deep in the Warrens, Goblin Skulkers and Diggers rarely drop finer gloves and belts.

**Early levels smoothed.** Levels 4 to 7 take a little less time, so no level suddenly takes twice as long as the one before.

**Fixes.** A Hearth run that has used up its fuel now stops showing as fueling, and the hero stops throwing at the fire. A minimized tutorial tip such as "Your hero just drank" no longer sits on screen forever. It finishes on its own, and tips you only need to read now have a close button.

## v0.2.63 — 2026-10-28 (Wickstead)

**A new hunting ground: Wickstead.** A burned farmstead on the Thicket road, for heroes from Level 8. Rats overrun the granary, wasps nest in the barn and spiders web the lofts. Watch for Turncoats, deserters robbing the road.

**Gloves, belts and jewelry to find.** Barn Spiders drop iron, studded and adept gloves. Barn Wasps drop the matching belts. Turncoats carry the Banded Signet, the Wolfbone Torc and Fang Studs. Bows hit the wasps hard, and fire burns the spiders.

**Consistent spelling.** Item names, tooltips and messages now use one spelling throughout (armor, color, gray).

## v0.2.62 — 2026-10-28 (Smoother Havora)

**Less stutter in town.** Havora now loads and draws its streets in small steps instead of all at once, so walking around town and arriving back from a hunt stay smooth, even on slower computers. The town looks exactly the same.

## v0.2.61 — 2026-10-28 (First things first)

**Tips in the right order.** A new hero now learns the Mill Cellar first. The "Hunt together" tip waits until that hero reaches Level 5, even when another of your heroes is already standing in town.

## v0.2.59 — 2026-10-28 (A smoother first hour)

**A gentler start.** The first ten Levels now climb evenly instead of hitting a wall at Level 6, and the starting tips finish by Level 7.

**New gear at Level 8.** Stitch a Graypelt Cloak from six Wolf Pelts in Crafting. Wolf Pelts now stay in your bag when you sell loot.

**Learn your Inner Flame.** After the Cellar, a tip shows you how to burn fuel, and the skill now shows how much faster you recover.

**Clearer hints.** Heroes without armor are pointed to the Shop’s gloves, the Hunts window follows its recommendation until you pick a hunt yourself, and a finished task tells you when Tamsin pays.

**Loads faster.** The game downloads about a quarter less before the sign-in screen, and town scenes stutter less on phones.

**Back on track after an outage.** If the server falls behind, your next action catches your hunt up and goes through instead of failing.

## v0.2.58 — 2026-10-28 (Faster hunts behind the scenes)

**Snappier while you hunt.** The server does about a fifth of the work it used to each time it settles a hunt, so your buttons answer sooner and hunts left running with the browser closed keep up, even with many players online at once.

## v0.2.57 — 2026-10-27 (A longer climb)

**Levels take longer, and mean more.** The level curve is retuned so a level is a real milestone: about 6 hours of hunting to reach Level 10, a day and a half to Level 25 and about a week to Level 50, with the climb past that built to last. Your XP is untouched, so your hero may now show a lower level than before.

## v0.2.56 — 2026-10-27 (Your party, in town)

**See your party in town.** When you're in a party, the Party window opens on a new Your party tab: everyone in it, who leads, where each of them is, and what happens next. The leader can pick a hunt for the party from there, and anyone can leave with one button.

**Clearer party search.** The weapon filter in Find a party now reads "Needs a shield", "Needs a sword" and so on.

**Move the action setup.** You can drag the Configure action panel by its header to see what's behind it.

## v0.2.55 — 2026-10-27 (Inner Flame)

**Inner Flame replaces Prayer.** Your Prayer level carries over as Inner Flame, and it still softens the XP you lose when you die. You train it at the Hearth in Havora's square.

**Fuel the hearth.** Right-click bones in your bag and choose Fuel the hearth (or Fuel all). Your hero walks to the Hearth, throws them in, and the fire flares. Creatures with no bones now drop hearth fuel of their own.

**Rare fuels light the square.** A few rare named fuels burn the Hearth in their own color (amber, honey, marsh-blue, mosslight and verdigris) for everyone in town for a while, and the square's chat says who lit it.

## v0.2.54 — 2026-10-27 (Havora's harbour)

**A working harbour.** Havora's east waterfront is now a stone quay with timber piers, mooring posts, nets and rope. A paved harbour square has market stalls, cargo and lamps. The east dock now leads up to the road, and every waterside path in town connects.

**Whole buildings.** The guild hall by the docks no longer looks cut off at the sides.

**Smoother return to town.** Coming back from a hunt no longer stutters while the town loads.

## v0.2.53 — 2026-10-27 (Storage that keeps up)

**Storage shows what is really there.** When one hero uses materials from Storage (crafting, cooking, farming), every other hero with Storage open now sees the new counts straight away, so you no longer try to take out items that are already gone.

**Clear answers in Storage.** If a move can't happen, the reason now shows above the grids where you can see it, not hidden under a full bag. Pressing again no longer piles up requests and slows the game down.

## v0.2.52 — 2026-10-26 (Havora, tidied up)

**Walls and roads fixed.** The town wall now joins up properly at every corner and gate, with no gaps or cut ends. Two new bridges and a boardwalk to the docks mean the roads go where you'd expect, with no long way round.

**Working yards that look like work.** The smithy is laid out as forges with their anvils, troughs and bellows. The tavern kitchen has bread ovens, cauldrons, roasting spits and prep tables at the back door. The quarry has a gravel floor with rock shelves and ore along its faces. Trees, farm plots and training dummies sit more naturally too.

## v0.2.51 — 2026-10-26 (See more of Havora)

**Zoom in town.** Havora now opens at a comfortable 2× on every desktop screen (wide screens were drawing even closer). Use the mouse wheel or the + and − buttons on the right to step out to 1× and see a whole district at once; the game remembers your choice.

**Smoother return to town.** Coming back to Havora after a hunt no longer stutters for a moment while the town loads.

## v0.2.50 — 2026-10-26 (Welcome to Havora)

**The town is now Havora.** A whole city to walk: arrive through the gatehouse, follow the main road over the bridge, and you reach Hearth Square, where the Great Hearth burns at the center of town. The Shop and Storage face the fire, Tamsin's board stands beside it, and the kill-task hunter waits at the barracks.

**Every skill has its place.** Mine in the mountain to the east, chop in the Westwood beyond the western wall, fish from the shore and the riverbank, farm the plots by the sea, and work at the smithy and the tavern kitchen. Your heroes stand at the work they are doing, each on their own spot.

**Room for everyone.** Havora holds up to 60 players at once, with parties and friends kept together.

## v0.2.49 — 2026-10-26 (A place for everyone)

**Heroes stop piling up in town.** Every hero now gets its own spot to stand, chosen by the server: near the work it is doing, never on top of another hero. Heroes you aren't watching stand at their own work too.

**Tomatoes and Emberfruit explained.** These crops grow back after a harvest. The Farm now says how many more times ("Harvest (grows back 3 more times)"), and "Harvest and clear plot" takes the crop and empties the plot. They wither after their fifth harvest, as they always should have.

**Armor weights explained.** An armor piece's tooltip now says what its weight gives: heavy adds max HP and absorbs part of each blow, medium makes more blows miss you, light adds max mana and takes a little off each blow. Your Inventory shows what your worn armor adds up to.

## v0.2.48 — 2026-10-26 (Plan your loot)

**Plan where your loot goes.** In your bag, pick what happens to each kind of item: Keep in bag, Deposit in storage, Sell, or Don't pick up. Back in town, press "Dispatch loot" and it all goes where you planned, in one go. Your starting kit can be deposited but never sold.

**Skills use your Storage.** Cooking, crafting, smithing, farming and the rest now take what they need from your bag first, then from your Storage, and "Makes up to" counts both. If your bag is full, the game tells you what to make room for.

**The game says why.** When something can't be done, a line tells you why, right there, not just on hover.

**Easier to read windows.** Bag, Storage and Shop icons are sharper and set in roomier slots, and the windows are a little wider on big screens.

**Gold to keep, explained.** The "Keep at least ___ gold" fight setting now says what it does: the hunt sells loot, then heads home rather than spend below it.

## v0.2.47 — 2026-10-25 (Set up in town)

**Set up your bar in town.** Target, stance, Chase, Distance and gold to keep now work while you're in town, so you can get ready before you set out.

**Ammo has its own tab.** Configure action's tabs are now Spells, Runes, Food & drink and Ammo.

**Clearer farm buttons.** A ready plot offers "Harvest and replant" or "Harvest only".

**Party hunts are safer.** If one hero's turn keeps failing, only that hero leaves the hunt; the rest of the party keeps going.

**Small fixes.** No more "hunt has ended" note about the hero you're looking at after a reload, and your mana shows from the first second of a hunt.

## v0.2.46 — 2026-10-25 (A better bar and a fuller tutorial)

**A new action bar.** Spell and item icons are twice as big on wide screens, and your stance, setup, target, Chase and Distance sit on the right where you can see them without opening anything. Phones get their own bar that fits the screen. Tap the "+" by your stamina to see the refill price and buy one.

**The tutorial goes further.** Twelve more guide cards cover your first meal and drink, fight settings, selling loot, Storage, blessings, more heroes and running your own party. A gold ring now points at the exact button each card talks about, and "Got it" puts a card away for good. Coming back to town after a hunt is tidier: the hunt panels close and the summary points you to what's next.

**Services moved into the Shop.** The Shop now has three tabs: Buy, Sell and Services. R opens it on Services.

**Move and fold the Hunt analyzer and Tally.** Drag them by their title bar and fold them with "−". They stay where you put them after a reload. Settings › Interface › HUD layout puts them back. Scrollbars now match the rest of the game.

**Tanks find open ground.** A tank pulled against a wall or into a corner now steps to open ground, so all eight places around him can fill.

**Switching heroes is smooth again.** Switching to a hero in a party no longer freezes, races ahead or jumps, and party fights on screen now match what the server records.

## v0.2.45 — 2026-10-24 (Clearer sign-up)

**Sign-up says what went wrong.** If an account can't be made, the form now tells you why: the password needs at least 10 characters, it's shown up in a data leak, the email can't be used, or there have been too many tries. The 10-character rule is shown under the password box before you start.

**Four heroes play at once.** Up to four heroes can be hunting or working in town at the same time, on one account or across accounts on the same connection. Starting a fifth now tells you to stop one first.

**What next fits on phones.** On a phone the What next card stops above your action bar, so your health and mana stay visible. Scroll the card to read the rest.

## v0.2.44 — 2026-10-24 (Friends and phones)

**Add friends by their hero's name.** Typing a hero's name in Friends finds them now, in any mix of capitals and spaces. It used to say "No player by that name." even when the hero existed.

**Every name is the hero you're talking to.** Your friends list, whispers and inspect show the hero your friend is playing right now, and typing a hero's name opens that hero's gear. Chat, whispers, friends and your block list all update when a hero is renamed. Asking someone who already asked you now says "You are friends now."

**Better on phones.** The action setup list scrolls and its Save button stays on screen. Hunt details has its own close button and no longer covers Leave hunt. Buttons, settings rows and checkboxes are bigger to tap, tooltips fit on the screen, and holding your phone upright asks you to turn it sideways.

**A clearer first hour.** Each tutorial step puts a gold ring on the real button to press. Heroes hunting alone skip the party step, the town steps teach planting, cooking and Tamsin's tasks, and Enter closes the Hunts page so you can see the next step.

**Smaller fixes.** A refused unblock now says why.

## v0.2.43 — 2026-10-24 (Gear by Level)

**Gear needs only your Level.** Every piece of armor, every shield, weapon and piece of jewelry now asks for your hero's Level, never a skill. A mage or ranger can wear their upgrades without tanking for Defense first. Runes, ammo, food and drinks still ask for their skill.

**"What next" points at gear you can get.** It now names the next gear at your next Level, and only pieces you can actually find.

## v0.2.42 — 2026-10-24 (Runes and roles)

**Spells run on runes.** Every spell names the rune it uses, and there are six rune families, each in five versions that hit harder as they go up. When your runes run out, you choose: stop casting, or let the store sell a cast for a gold or so.

**Every role has its tools.** A shield makes a real tank, healers top the party up between pulls, and support spells like Arcane Barrier and Protective Ward guard the group.

**Rangers shoot what they carry.** A bow uses an ammo slot you gave conditions first, then the arrows you're wearing, then the other arrows on your bar in bar order. The store sells a shot only when you've run out of all of them. Whetstones can't go in an attack slot anymore.

## v0.2.41 — 2026-10-24 (Forged Steel)

**A new look.** Every window, the HUD, and the sign-in, characters and hero creation screens are now made of forged steel: steel frames, gold headings, clearer selected rows, and a solid gold button for the main thing each window does.

**Pick how see-through windows are.** Settings > Interface has a new Window opacity slider, from 60% to 100%. It stays where you left it after a reload.

**The Hunts page scrolls in its own box**, so the Enter button never covers anything.

**Smaller fixes.** Hero creation fits on a landscape phone, chat opens on the newest line instead of the oldest, and the death popup is clearer about what you lost.

## v0.2.40 — 2026-10-24 (No more frozen tabs)

**Fixed a freeze.** With a tally task showing under the hunt analyzer, the game could lock up for good when a party hunt started, when you switched heroes, or while loading a hero (a blank page). It no longer does. Your heroes kept hunting on the server the whole time, so nothing was lost.

## v0.2.39 — 2026-10-24 (Clearer screens)

**Fold away "What next".** A small button on the "What next" card folds it down to its title. It stays folded after a reload, and a gold mark shows when there's a new goal.

**Drops show their odds.** The Hunts page lists what each ground drops with its chance per kill, instead of "about every hour", and the creatures now face you.

**Gear tells you why.** Equip and Equip upgrades now say why they can't be used, like "Leave the hunt to put these on" or a requirement you haven't met, instead of doing nothing.

**House builds use your Storage.** Rooms, properties and storage chests take materials from your bag first, then from Storage. The House window shows both counts.

**Faster to load.** The characters screen and your heroes open about twice as fast, and the world downloads far less art before you can play.

**Tamsin speaks plainly**, and the longbow icon finally looks like a longbow.

## v0.2.38 — 2026-10-23 (Straight shooting)

**Rangers fire their abilities.** Precision Shot and Flame Volley now fire when you pick your arrows on the bar, not only when arrows are worn in the ammo slot. A bow no longer shoots whetstones (the slot says why), and the Configure window only offers ammo your weapon can shoot.

**The game updates as it happens.** Changes from the server now arrive the moment they're saved instead of on the next check, so party hunts, other heroes and the world feel live. The heroes you aren't watching ask the server far less often, which makes the game lighter to run, and leaving a hunt as a party no longer floods the server.

**Chat is lighter.** Messages, whispers and party lines arrive the same way they always have (a little faster), and a dropped connection catches up on what you missed.

**The Sandbox.** A "To the sandbox" sign in the Common leads to a new walking area drawn at a sharper scale. Look around; there's nothing to do there yet.

## v0.2.37 — 2026-10-23 (Worth the hunt)

**New loot on every ground.** Each monster now drops a full spread: creature parts, a crafting material, and gear for every armor weight (heavy, medium and light), so every build finds its next upgrade about once an hour as it moves up the grounds. Rare pieces turn up every few hours with a louder moment when they drop, and the Rat King and Chief Coppercap each guard a Trophy worth chasing. No gear is bound any more: everything you find can be stored or sold. The Hunts page shows the gear each ground drops for your armor.

**Meet Tamsin Reeve, the Common's tally-keeper.** Take up to three kill tasks at her board (Q), hunt, and she pays you when you're back in town: gold, plus the next piece of gear you're missing for your armor. Your progress shows on the hunt cards.

**Fixed:** the farm hint no longer says nothing grows while your shared land is full of crops.

## v0.2.36 — 2026-10-23 (Home together)

**Leave together.** Your row on the party panel now has a box: "Leave if anyone leaves the hunt or dies". It starts ticked and is remembered for each hero. When a partner leaves, falls or runs out, every hero with the box ticked is paid for its time, then comes home with them, and the summary says why ("Mira fell, so Tyler came home too."). Untick it to keep hunting. Removing someone from the party never sends anyone else home.

## v0.2.35 — 2026-10-23 (One purse)

**Your heroes share one purse.** Gold now belongs to your account: whatever any of your heroes earns or spends comes in and goes out of the same purse, shown as "Your gold". Every hero's gold was added together, nothing lost. Items still move between your heroes through Storage.

**Runes stop costing you behind your back.** A basic attack no longer buys store runes on its own, running out of runes no longer ends your hunt, and a hit is now as strong as the rune it actually used. One spell you can't afford no longer ends the hunt either.

**Follow means follow.** A hero set to Follow now attacks the monster its leader is fighting, and Strongest and Follow both switch to a better target when one turns up.

**Fixed:** dead monsters no longer pop back when you switch heroes, corpses stay where they fell instead of sliding, and changing weapons mid-hunt now says "Not while a hunt is running." instead of half-working (setups change in town).

## v0.2.34 — 2026-10-23 (Shared land)

**Your heroes share one farm.** Farm land now belongs to your account, like the house and the depot: any of your heroes can plant, water and harvest any plot, and the Farm window shows who planted what. Crops already in the ground moved over with their timers.

**Town work counts up as it happens.** Items and skill XP from town work tick up one at a time between payouts, and the server's count replaces them at each payout.

**A clearer Hunts window.** Pick a ground to see its details beside the list, check what you need before you go, and choose which hero to send.

**Everyone is premium during the beta,** with the longer stamina pool, the full analyzer, the daily reward and premium outfits.

**Fixed:** drinks you made yourself are no longer refused mid-hunt, so they can't end your hunt any more.

## v0.2.33 — 2026-10-23 (Eyes on your hero)

**The hunt camera stays on your hero.** It keeps the hero you are watching in the middle of the open screen, clear of the party panel, the analyzer and the bar, and it moves to the new hero when you switch.

**Tanks pull what they hold.** The tank holding the pack this lap now makes the pull, so another tank no longer takes the pack away right after it. A tank that already has every monster shows its Challenge slot as Holding.

**Other heroes look like themselves in town,** in their own outfit, instead of all wearing the same knight armor.

**Updates no longer end your hunt.** A hunt keeps running through an update and is paid for the time it was waiting.

**Chat no longer covers the party panel.** It gets shorter or moves aside to make room.

## v0.2.32 — 2026-10-22 (Who holds the pack)

**Your tanks, your call.** With two or more tanks in a party, the party panel now says who is holding the pack this lap and who holds next. The party leader chooses: tanks take turns, one lap each, or one tank holds every lap while the others guard the healer. A change starts on the next lap.

**A new look for the action bar,** with fight settings that fold out of it. Chat sits bottom-left, see-through, and you can resize it. Right-click menus stay open, and opening Settings no longer moves the bar.

**Rename your hero.** Your first name is free. After that a new name costs 20,000 gold plus 500 per Level.

**Setups keep their gear.** The setup you are using now remembers what you wear, and switching setups puts that gear back on.

**Fixed:** the tutorial pointer no longer jumps back and forth as hunts end, and creatures that sometimes drew without a picture now always have one.

**Cleared out:** raid strikes, world events and clan board tasks from an earlier version of the game. Live world events will come back, built new.

## v0.2.31 — 2026-10-22 (A home, a farm, and armor that matters)

**Armor you choose.** Heavy armor absorbs blows, medium armor dodges them, light armor wards them. Each suits a different way to fight, and your Character sheet shows your Dodge, Absorb and Ward.

**Your farm and your house.** The Farm window (J) lets you plant, water and harvest; harvesting plants the same crop again. The House window (E) shows your home, its rooms and what each does, and storage chests that give your account's shared storage more room. Storage is now shared by all your heroes and can be sorted and searched.

**Gear and seeds in the Shop,** starter gear for the slots monsters never drop, and a crafted upgrade for every fighting style at skill 15. Equip upgrades wears every better piece in one press.

**Mosslight Glade is open** for heroes from Level 16 to 31, upstream of the Thicket.

**Town work updates as it goes:** your bag and skill XP move while you cook, smelt or chop, and you can choose how many to make. Rare drops are announced to everyone, with a card you can share.

**Cleared out:** old rewards and quests from an earlier version of the game, and the fox companion.

## v0.2.30 — 2026-10-22 (Told when to reload)

**The game tells you when a new version is out.** If you keep Hearthrise open while we update it, a bar at the top says a new version is out, with a Reload button. No more playing an old version against a new server.

## v0.2.29 — 2026-10-22 (Pick your supplies, loot worth fighting for)

**Every bar slot names one supply.** There is no more "Any food": you pick which food, drink or rune goes in each slot, and the order of your slots is your fallback. Your own stock is used first; store items are bought as used. **If your bar had "Any food" or "Any drink", open it and pick a food and a drink again.**

**Saved setups.** Each setup keeps its own bar and gear. Name it, rename it, switch to it in town, or delete it.

**Loot worth the fight.** Every monster in the Thicket and the Sewer now drops coin, a junk item, bones where it has them, its own monster part, and a piece of gear. Only Old Grayjaw and the Rat King carry the rares, and in a party the rare goes to the highest roll, one winner at a time. A rare drop now gets its moment on screen.

**Monsters per pull is yours to set on each hunting ground,** and a hero hunting alone is no longer sent to a party ground.

## v0.2.28 — 2026-10-22 (Easier to learn, honest numbers)

**New heroes learn how to fight.** Creating a hero now explains that there is no class to pick: the weapon you hold is how you fight, and all six starter weapons are in your bag. Each style says what it does and what it uses. Outfits now have names that describe the clothes, not a class.

**Help that helps.** Settings has a Help page with short notes on hunting, playing with the game closed, stamina, food and drink, the action bar, Level and skills, several heroes and death. The first hunt tells you your hero keeps hunting after you close the game.

**What next.** When the guide ends, it points to your next hunting ground and your weapon skill's next unlock. Reaching a new Level now shows over your hero. Coming back after a while shows what your hero did while you were away.

**Work in town.** The Gathering and crafting window (G) now lets you start any gathering or crafting skill you have the level for: chop trees, mine ore, smelt bars, forge tools, cook food. Your hero keeps working while you are away, and a hunt stops it. Raw food in your bag has a Cook all button.

**Numbers you can trust.** The food on the hunt bar counts what is really in your hunt bag. Max health updates as soon as you level up. Gold now means coins only; unsold loot has its own line. Bones are kept for Prayer when you sell all loot, and the hunt summary's Open bag button works.

## v0.2.27 — 2026-10-22 (Level XP and training, clearer deaths)

**Level XP and training XP are shown apart.** The hunt analyzer, the hunt summary and the hunt list now count Level XP on its own, so two heroes in one party show the same Level XP for the same kills. Premium heroes get a new Training tab with the XP each skill earned and its pace per hour. Personal bests on the hunt list are now Level XP per hour.

**A death tells you what happened.** When a hero dies you see where, what killed them, the XP each skill lost and what a Blessing kept. You see it on return too, even if you were away.

**Equipping answers at once.** Wearing or removing an item shows straight away, with a small ring until the server confirms it.

**See who else is playing.** A small counter shows how many heroes are playing right now (desktop).

**Smoother hunts.** The hunt screen repaints once per server answer instead of several times, and the analyzer clock no longer lags or jumps back. When a hero dies, the rest of that combat round stops at once, so a party member no longer runs off after a death.

## v0.2.26 — 2026-10-21 (Personal bests, sturdier iron)

**Your best on every hunting ground.** Each card in the hunt list now shows your hero's best XP per hour and best balance per hour there, Solo and Party apart, from any finished hunt of 10 minutes or more. The hunt summary shows balance per hour for everyone.

**Iron and steel armor now beat bronze.** Some iron and steel pieces were missing their armor type, so iron plate gave less health than bronze. Every armor piece now gets stronger as its tier goes up. Iron and steel plate also carry the same small ranged and magic accuracy cost as bronze plate.

**A much weaker tank no longer holds the pack.** When two tanks share a party and one is far weaker, the stronger tank holds every lap instead of taking turns, so the weaker one stops dying at the back of the Sewer.

**Steadier party hunts.** The server now spreads hunt updates by load, and the character sheet shows the same health and mana as the hunt bar. A window docked at the side no longer covers the hunt analyzer or the fight.

**Six drinks you can tell apart**, with new supply icons in the bag and on the action bar.

## v0.2.25 — 2026-10-21 (One tank holds)

**Two tanks no longer swap the pack.** In a party with two tanks, one tank holds the monsters for a whole lap of the route; the other only pulls off monsters that go for a healer or damage dealer. The holder changes at the start of each lap, so both tanks still train Defense, and nothing swaps in the middle of a fight.

## v0.2.24 — 2026-10-21 (More heroes, working casters, steadier hunts)

**Buy more hero slots.** "Your characters" now sells a third, fourth and fifth hero slot for 15,000, 40,000 and 120,000 gold, paid by the hero you pick. Play up to four heroes at once.

**Mages and Healers pay their way.** Mana drinks restore twelve times as much, Fireball no longer needs runes, and Nature's Wrath costs less mana and hits every monster. A Sewer party now hunts a full hour and every role comes out ahead.

**Fights that make sense.** Challenge pulls monsters onto the tank who cast it, so two tanks share the pack and both earn Defense. Targeting "Strongest" and "Follow player" pick the right monster, a second hero always walks to its target, Hunter's Mark adds its damage, and resistances now count. No boss or monster hits for more than about a third of your health at its ground's level, so the Rat King and Chief Coppercap hit much softer.

**No more freezes when a hero dies.** A party hunt no longer locks up the browser when the tank dies, and a refresh always recovers.

**A new action bar.** Health, mana, food and charm sit in one hub. Drag one slot onto another to swap or insert it; a crossed-out slot says why it can't fire. Hunt settings live on the bar, take effect mid-hunt, and warn you when a heal is set below the biggest hit the hunt can land.

**Every click answers at once,** and a refused action says why in plain words.

**Your heroes together.** Switching between your heroes keeps both in town, dead monsters stay dead, every hero shows their own name, and party members wear their own outfits.

**A new start.** New heroes go from the Mill Cellar to Meadowbrook Thicket, then to the Sewer with a party at Level 8, and the tutorial walks you through it.

**Report a problem** from the icon row (or press F): it sends your note with everything we need to find the bug.

**Also:** the hunt analyzer's "Next level in" shows your Level, per-hour numbers wait for 10 minutes of hunting, burying is faster, and new icons for store food, drinks, arrows and the practice weapons.

## v0.2.22 — 2026-10-21 (Smooth hunts, better loot)

**Hunts no longer freeze.** The picture used to stop for a moment every few seconds and then rush to catch up; it now keeps moving. A monster you kill stays down, health bars never go black, and monsters no longer pop back up after dying.

**Much better loot.** Low-level gear drops far more often, including bodies and legs, which had no source before; a new hero should fill every gear slot within a few hours of hunting. The Sewer now pays well over its supply cost instead of losing gold.

**Make your hero.** Creating a hero opens a short step: pick a name and the colors of their head, body, legs and feet, then enter town. Every new hero starts with all six practice weapon sets, so you can try every role.

**The Shop sells gear and tools.** Food, drink, ammo and runes are no longer sold in the Shop: pick them on your action bar and they are paid for as you use them.

**Also:** a "Leaving in Ns" countdown when you leave a hunt, every hero you play stands in town, item pictures stop flickering, and an expired login no longer breaks the game.

## v0.2.21 — 2026-10-20 (Party pulls)

**The party leader sets the pull.** In a party, the leader picks how many monsters come at once, and every respawn follows that pick. A boss never shows up twice in the same pull, and a full pull no longer blocks the leader from reaching it.

**Smoother hunts.** Heroes and monsters keep their stride between server updates instead of snapping, a hero no longer spins around between swings, and a monster killed mid-step falls where it stands.

**Faster replies.** The hunt engine now runs next to the game's database, so each hunt update comes back much sooner.

## v0.2.20 — 2026-10-20 (Live hunts)

**Hunts play out live.** Your browser runs the same fight as the server for the hero you're watching, so hunts move smoothly in real time. HP bars for monsters and heroes move with every hit, your whole party is drawn, melee heroes hold their spot, caster bolts fly, and monsters fall and leave a corpse. The server still decides every hit, kill and drop.

**Fair play.** Leaving a hunt takes effect at the next server update, and your browser only learns what it needs to draw your party.

## v0.2.19 — 2026-10-20 (A readable Character window)

**Character window fits any size.** Your hero's name, level and XP bar never sit on top of the stats; in a smaller window the stats move underneath. The XP line reads "15,729 XP to Level 20", and regeneration reads "+1.9% (Prayer)".

## v0.2.18 — 2026-10-20 (Windows over the world)

**Windows float over the world.** Opening, closing, moving or clicking a window never shifts the world. Your hero stays in the middle of the screen.

## v0.2.17 — 2026-10-20 (Your heroes' own names)

**Real names everywhere.** Chat, nameplates, the party and your friends list show each hero's own name.

**Your hero stays put.** After a hunt your hero waits at the town arrival point until you move it or click a station.

**Fixed:** when someone left a party mid-hunt, the rest of the party's hunt could stop moving.

## v0.2.16 — 2026-10-20 (Parties that work)

**Invite to party.** Right-click a player (or their nameplate, or a friend) and choose Invite to party. It shows "Party full" when there's no room.

**Town activities never block a hunt.** Starting a hunt or a party hunt stops whatever your hero was doing in town. After a hunt, your hero only goes back to an activity you chose, and any running activity shows with a Stop button.

**Your other heroes stay in town.** Switching to another character no longer makes the one you left vanish.

**Fixed:** a party that started a second hunt in the same place could freeze. Hunts also keep moving smoothly on the server even when one falls far behind.

## v0.2.15 — 2026-10-20 (Wands and spellbooks)

**Icons for every wand and spellbook.** Mage weapons now show their own icons in the bag, the shop and the character window.

## v0.2.14 — 2026-10-20 (Eat, drink, fight)

**One cooldown for food and drink.** Food and drink share a 2-second cooldown. When it's ready, whichever slot's condition matches goes first, and new heroes eat before they drink.

**Straight into the fight.** Pressing Enter starts the hunt at once, with no walk countdown.

**The Sewer.** The second hunting ground is now simply called The Sewer.

**Fixed:** leaving a hunt and entering again right away no longer leaves the new hunt frozen.

## v0.2.13 — 2026-10-20 (Your heroes, together)

**See your other heroes.** Your other characters now walk around town like any other player.

**Party panel in town.** The Party panel lists your party while you're in town, not only during a hunt.

## v0.2.12 — 2026-10-20 (Spells and corpses)

**Mages and healers show their attacks.** Wand and staff attacks now fire visible bolts.

**Monster art filled in.** Missing monster frames on the live hunting grounds were added.

**Sturdier bug reports.** The bug-report form handles long reports safely.

## v0.2.11 — 2026-10-20 (Parties, simply)

**Inviting is one click.** Right-click a player and choose Invite: the first invite makes the party. Your own characters join from the character strip straight away.

**One place for your party.** The Party window has two tabs: Invites, and Find a party (filter by weapon). The leader picks the hunting ground and presses Start with party; it shows who isn't ready yet.

**Safer parties.** You can only join by invite or from the finder, blocked players can't join or invite you, and a kicked member stops sharing loot right away. A member who logs out keeps their seat for 10 minutes.

## v0.2.10 — 2026-10-19 (Analyzer for everyone)

**Hunt analyzer for every hero.** Free heroes see session time, kills, XP and XP per hour, loot value and gold per hour, supplies and balance. Premium adds the detailed breakdowns.

**Tidier screen.** Hunt panels no longer overlap the top bar, and the Configure action window no longer moves the view.

**Max mana** now shows in the Character window, and wands and spellbooks are labelled correctly.

**Steadier connection.** Fixed a loop that could freeze the page when a connection dropped.

## v0.2.9 — 2026-10-19 (Eat when you need to)

**Food fires when you need it.** If your food slot's condition matches, your hero eats right away, even while the last food is still healing. The new food's slow half replaces what was left of the old one.

**Healing shows up.** The hunt analyzer now counts the health your food restores.

## v0.2.8 — 2026-10-19 (See the fight)

**Hunts play smoothly.** Your hero and the monsters show as soon as you enter a hunt, and the fight plays without freezing.

**Real regeneration numbers.** Health and mana regen now show per second.

## v0.2.7 — 2026-10-19 (Level and skills)

**One Level.** Your hero earns Level from kills, and each Level raises your max health and mana. Every hero has mana.

**Five combat skills.** Melee, Ranged, Magic, Defense and Prayer train as you fight. Attack, Strength and Hitpoints are gone.

**Dying sends you home.** If your hero dies, the hunt ends and you return to town with full health and mana, losing a little Level progress. In a party, one death sends the whole party home.

**Prayer speeds your regeneration.** Bury bones to train it.

**Wands, spellbooks and staffs.** Mages carry a wand with a spellbook; Healers carry a two-handed staff. The first of each are in the Local Shop.

**A fresh start.** Every character was cleared for the new rules. Every account starts with two hero slots.

## v0.2.6 — 2026-10-19 (The action bar)

**Set up your bar.** Twenty numbered slots, in town and on the hunt. Press + on an empty slot to open Configure action, pick a spell, rune or item, add up to three conditions, and save it into the slot.

**Slot 1 goes first.** Each moment, the first slot whose conditions match is the one that fires. Drag slots to change the order. A ! marks a slot that never gets a turn because an earlier one always wins, and hovering explains why.

**No need to stock up.** Pick Any food or Any drink and your hero uses its own stock first, then buys from the store at the shop price as it goes.

**Density on the hunt.** Choose how busy a hunting ground is from the Hunts window before you go.

## v0.2.5 — 2026-10-19 (Bones, bank and a second hero)

**Bury bones.** Bones in your bag now have Bury all. Your hero buries them and earns Prayer; press Stop to finish early.

**Store exactly what you want.** In Storage, a press moves one, Shift moves the whole stack, and right-click asks how many.

**A second hero.** Every account now starts with two character slots. The character screen shows each hero's name and level, and Create character on the empty slot.

## v0.2.4 — 2026-10-19 (Steady windows)

**Windows behave.** The X closes a window without shuffling the others, and windows reopen where you left them.

**The camera holds still.** Opening, closing or clicking inside a window no longer jumps the view; it eases over smoothly.

**Right-click works,** on players and on their names.

**No false supply warnings.** When the store pays per use, you won't be told you're out of food or drink, and heroes without mana never hear about drinks.

**Clearer hunt status.** The Hunts window says when you've arrived, and the party window's notes follow the hunting ground you pick.

## v0.2.3 — 2026-10-19 (Stay where I put you)

**Your hero stays put.** After you walk somewhere and stop, your hero no longer wanders off on its own. Starting a new activity still walks it to the right spot.

## v0.2.2 — 2026-10-19 (Hunts that run)

**Hunts play out while you watch.** Your hunting ground now shows the fight as it happens: packs, pulls, kills and loot keep updating instead of sitting still.

**Leave hunt works.** Pressing Leave hunt now brings your hero straight back to town.

## v0.2.1 — 2026-10-19 (Town and friends)

**See each other in town.** Other players now walk through The Common in their own outfits. Right-click anyone to inspect their gear, send a message, add a friend, invite them to your party or block them.

**Real chat.** Channels for everyone nearby, your party and the system, private whispers, a friends list and item links.

**Smarter hunting.** Tell each action bar slot when to fire (heal below a set health, switch arrows when enough monsters bunch up), pick how many monsters to pull, and choose where to hunt from the new Hunts list. Two new hunting grounds: Meadowbrook Thicket and Coppercap Warrens.

**Your character.** A Character window with your skills, stats, outfit and deaths; one Inventory for your bag and gear; storage anywhere in town; and Services for stamina, blessings and your name.

## v0.2.0 — 2026-10-18 (The hunt)

**Hunting is here.** Take your character into the Mill Cellar, then down into the Millrace Sewer and its Rat King. Watch the fight play out: your party moves, pulls and kites on its own while you set the strategy (target, stance, distance, what to eat and drink) from the action bar. The hunt analyzer tracks kills, XP, gold and supplies.

**Everything you carry, in one place.** A bag with search, filters, tooltips, item locks and a loot filter; gear, skills, a shop with one-tap restocking, and hunt prep that checks you're ready before you go. Party up, switch between up to four of your characters, and get an alert when something important happens.

## v0.1.0 — 2026-10-18 (First steps)

**Hearthrise takes its first steps.** Sign in and step into your character's world: your home, the town and the paths beyond. Windows for your pack, gear and hunts sit around the world, ready to open. Hunting now runs on a brand-new engine on the server, so heroes hold their ground, pull and fight together while you watch.
