# Economy audit, 2026-12-24

Tyler asked for audits; this one covers the whole economy as it will be with the big update (`claude/rares-multi-select` at `270f4dc11f`). Nothing in the game was changed.

**How to read it.** *Measured* is a read-only count from the live game, December 19 to 24: 11 accounts, 41 heroes, about 1,540 hunted hero-hours, highest hero Level 37. *Calculated* comes from the game's own code and balance tools. *Guessed* is a judgment. Eleven accounts are far too few to predict a crowd, and there is no live data at all from Level 40 up.

## 1. The five changes, most worthwhile first

| # | Change | What it does | Risk |
|---|---|---|---|
| 1 | **A "Make for this party" order in Work.** One press makes the meals, drinks, runes or ammo the party used last hunt, from what Storage holds, and can repeat | Players hold 127,000 raw Turnips and still bought 170,000 store drinks of the same kind (measured). Making them takes about 61 work-hours and replaces about 765,000 gold of store drinks, before about 100,000 in job fees (calculated) | Supplies are the second-largest way gold leaves the game. Ship it beside change 2 |
| 2 | **Turn on the Workstations.** Built, reviewed and drawn in the new Work window. Held off for a yes | Thirteen tiers from 150,000 to 3.7 million gold, 14.9 million in all. Job fees end. Wolf Pelts, Crow Quills, Snare Wire and other parts get a use | **It is also a gate.** Recipes from trade Level 21, 41, 61 and 81 lock until the tier is bought. A trade already at 21 when it opens gets that tier free. Tools wear out instead of the fee. Said badly, it feels like a paywall |
| 3 | **Stop Sell All Junk from taking Magic Essence** and the four boss pieces the imbuement plan needs (Knotted Tails, Grayjaw Whisker, Coppercap's Tallow, Rook's Moss Charm) | 2,903 of the 3,401 Essence ever found went in bulk sales, at 7 gold each (measured). The second imbuement set asks 20 for most recipes, and the Artisan Library asks 200 | Almost none. A few more stacks in Storage until those features ship |
| 4 | **Start on about ten more House works now.** The crafting plan already measured them | A company playing 6 hours a day runs out of things to buy after about day 180. With them it never holds more than 28 days of income; without, 249 by day 540 (calculated) | They need art and names, so they take the longest. Nobody needs them for months |
| 5 | **Plan molds on 30 to 70 parts an hour for a party, and don't count Wolf Pelts** | A 1,000-part mold is then about 20 to 60 party hours instead of the 5 to 10 the plan expected. Counting pelts would fill its biggest pile in about 5 hours at Bellstone Cut | Measured on low Levels only. Measure again before building |

**What the two challengers changed.** An economy designer and a skeptical player each read the first draft against the code. They put the supply order above Workstations, corrected the Workstation price (the draft said 11.4 million), and found that Hall Key opens Krell's Hall. "Stop dropping useless items" was dropped from the five: most of those items turned out to be keepsakes or already planned. "Show what gold can buy next" was dropped too, because the game already has it. It only needs Workstations added to it, which belongs in change 2.

## 2. Gold in and out

### Where it comes from and goes (measured)

| In | Gold | | Out | Gold |
|---|---|---|---|---|
| Coin from hunts | 21.35M | | Extra hunting time | 5.72M |
| Tasks | 0.94M | | Supplies in hunts | 3.88M |
| Loot sold to the shop | 0.39M | | House dummies | 2.55M |
| Tower first clears | 0.26M | | Shop gear | 2.27M |
| Rares sold to the shop | 0.23M | | Farmsteads | 0.81M |
| Start gold and caches | 0.06M | | Everything else together | about 1.5M |

In about 23.2M, out about 16.7M (72%), held about 6.4M. The largest purse is 1.84M. Coin is 92% of all income: loot is hardly sold, so the "loot is a quarter of income" in the balance tools is not what players do. About 1.0M of found loot sits at shop value; roughly 0.6M is still held.

Five accounts bought all the extra hunting time and spent 86 to 94% of their income. Of the six that didn't, five spent 11 to 55% and one has barely played.

### A hero's hour by Level

| Levels | Accounts, heroes | Coin an hour | Supplies | Left, slow to fast (middle) | Basis |
|---|---|---|---|---|---|
| 1-9 | 8, 29 | 8,600 | 1,200 | 3,600 to 10,400 (6,600) | measured |
| 10-19 | 10, 39 | 10,600 | 1,900 | 3,500 to 11,800 (8,600) | measured |
| 20-29 | 7, 28 | 13,400 | 2,400 | 4,100 to 16,800 (11,700) | measured |
| 30-39 | 5, 20 | 20,100 | 3,800 | 10,100 to 20,300 (17,100) | measured |
| 40-60 | none | 18,600 to 23,200 | 3,600 to 4,100 | 14,500 to 19,300 in a party of four | calculated |
| 60-80 | none | 23,200 to 24,600 | 3,900 to 5,000 | 18,900 to 19,700 in a party of four | calculated |
| 80-160 | none | 23,600 to 27,900 | 4,600 to 7,700 | 17,900 to 20,300 in a party of four | calculated |

The calculated rows include sold loot; the measured ones are coin. The model runs above live at Levels 1 to 29 (it says 15,000 to 17,500 left, live's middle is 6,600 to 11,700), so expect the 40+ rows to be high too.

### Where it piles up

- **Now:** in accounts that don't buy hunting time. Three of them hold 0.8M to 1.8M.
- **Later (calculated, day 180):** a full-day company buying two extra blocks a day spends 88% of what it makes, and 69 points of that is the blocks. One block a day: 49%, and 67 days of income in the purse. No blocks: 14%, 116 days. Gear, Temper, Carry Over, imbuements and resets together take under 10%.
- With Workstations on, at day 180, the 6-hours-a-day company holds about 9 to 11 days of income instead of 23. The no-block company still holds about 110. Part of the gain is moved from House works, not new. So they help the ordinary player and hardly touch the hoarder.
- **Runs out of things to buy:** the 6-hour company, after about day 180, with or without Workstations. About ten more House works are the answer (change 4).

### Where it runs dry

- **No party of four on average**, at any Level checked. Level 40 and up is calculated and probably high.
- **Solo Tanks from 35 to 80** (calculated): about 4,000 to 8,500 left an hour, about half a solo Warrior or Mage. A solo Ranger is close to that at 35 to 40 and recovers to 12,000 to 13,000 by 50.
- **Solo on the grounds from Level 118 up** (calculated): a lone Warrior, Ranger or Tank loses 600 to 19,000 gold an hour. A Mage roughly breaks even at Sallow Moss and loses above it. A Healer still earns. Muster Barrows also loses gold for a lone Tank. They are party grounds, and the Hunts window already estimates what a hunt earns. Whether it shows a loss clearly was not checked.
- **The slowest tenth at Levels 10 to 29** (measured): 3,500 to 4,100 an hour, so a 21,000 gold weapon is five or six hours away. The middle hero needs under three.

## 3. Trades

What a work-hour is worth in store supplies it replaces, gathering included (calculated, job fee off):

| Goods | Low tier | Middle | Top |
|---|---|---|---|
| Runes, at the new prices | 1,900 | 7,200 to 12,400 | 20,400 to 31,000 |
| Drinks | 7,500 | 11,000 to 14,000 | 19,000 to 29,000 |
| Arrows and bolts | 500 to 900 | 1,700 to 6,900 | 12,000 to 14,800 |
| Meals | 3,400 | 4,000 to 6,000 | about 10,000 |

- **Worth doing whenever a hero is resting:** drinks. They are 42% of what players spend on supplies (measured), and the raw goods already sit in Storage.
- **Worth it later:** Runecutting, once a Mage party reaches Etched. The new rune prices make it the best trade in the game per hour, up to about twice a hunted hour. It is capped by what the party casts, so it saves gold and never prints it. Leave it, and don't raise rune prices again.
- **Barely worth it:** arrows below Steel. It is cheaper to buy them.
- **Never worth it for gold:** making anything to sell to the shop. Nearly every finished supply sells for less than it cost, by design.
- **What players do** (measured): about 1,065 work-hours, two in three of them gathering. Only a fifth is making something. 885,000 supply uses came from the store and 52,000 from players' own goods, about 6%. One account holds 99,600 Scored Fire Runes.
- Shared supplies, in the big update, lets every hero use what Storage holds. It doesn't cook anything. The big piles are raw.

## 4. Items

1,367 items can be found or made. 142 of them are hunted things that aren't gear.

| What the 142 do in the big update | Count |
|---|---|
| Go into a recipe or pay for something you can buy now | about 35 |
| Only feed Carry Over (3 to 5 a move) | about 84 |
| Only pay for Workstations, which are off | about 8 |
| Only burn at the Great Hearth, as a named fuel | 5 |
| **Nothing but the shop** | **10** |

The ten:

- **Five keepsakes, kept for their story on purpose:** Crown Shard, Rat King's Crown, Alpha Fang, Rook's Whistle, Coppercap's Cauldron.
- **Four the imbuement plan will use** to make an imbuement last longer: Knotted Tails, Grayjaw Whisker, Coppercap's Tallow, Rook's Moss Charm.
- **War Crown**, which pays only for the Trophy Room, and that isn't for sale.

So there is no list of dead items left to delete. Tyler's feeling of too many junk items is right about the 84: they exist only to feed Carry Over, a few at a time. Hask's Coin, Warrant Seal, Priest's Cord, Shroud Pin and Barrow Nail also name closed rooms.

- **The imbuement plan fixes most of the rest.** Its full list uses 72 parts. The first nine approved use fewer. About 24 ordinary parts and 11 boss pieces stay outside the full list, and most of those feed Carry Over.
- **Always sold:** Magic Essence, 3,128 of 3,401 found, for about 7 gold each. The game files it as Junk while Workstations are off, so the bulk sale takes it (change 3).
- **Piles nobody can use up:** Bones (45,500 of 56,300 still held), Wolf Pelts (14,600 of 16,300), Copper Ore (7,700 of 8,200). One Forge tier takes 150 pelts and a Farmstead some more, so most stay. A "sell above this amount" setting would clear them, but Tyler ruled on November 8 that the bulk sale never takes a Material, so that is his call and not one of the five.
- **Rares:** 95 sit unworn, average Item Level 14, against 45 worn. 30 were sold (about 7,700 gold each), 5 listed, 2 rerolled. A player would call this "my loot is trash" sooner than complain about parts. The flat reroll price and the All Heroes window are both aimed at it, so look again after they ship.

## 5. The Market

One sale in five days, for 369 gold. Nine listings, no Wanted orders. With 11 accounts there is nobody to trade with, so this says nothing about the design. Not a change to make now. Look again at 50 active accounts.

## 6. What the coming features take

| Feature | Gold | Parts |
|---|---|---|
| Rerolls | 20,000 to 125,000 each (Tyler's table). One a hero a week at the 80,000 step takes about 7% of a full-day company's income (guessed rate) | None |
| Imbuements | 431 to 546 a piece | 15 to 20% of all parts found if everyone uses them |
| Hearthforged | Four rerolls, so 80,000 to 500,000. One a hero every 90 days is about 3% of income (guessed rate) | About 13% more |
| Carry Over | About 6% of income | 3 to 5 a move |
| Workstations | 14.9M once an account, then tools | 40 to 200 of one part a tier |

They do share parts, but the total is far under what is found. The tight ones are Pit Rat Tail, Pike Band, Ice Shard and Barrow Nail (87 to 93% used by imbuements at full use). The Masterwork Kitchen also asks 200 Ice Shards, so Ice Shards are the one real clash.

### Parts an hour: why the two counts disagree

The mold plan's table says 99 to 231 parts an hour for a party; the imbuement audit says about 55. The table divided each hunt's parts by that hunt's longest session, but one live hunt record holds 14.5 sessions on average, and up to 67. It counted many hunts' parts against one hunt's hours. It also counted Magic Essence and Grave Dust.

Measured again per hero-hour, monster parts only, slow tenth, middle, fast tenth:

| Ground | Slow | Middle | Fast |
|---|---|---|---|
| Bellstone Cut | 11 | 18 | 23 |
| Coppercap Warrens | 5 | 12 | 17 |
| Wickstead | 6 | 10 to 11 | 14 to 16 |
| Millrace Sewer | 5 to 6 | 8 to 9 | 10 |
| Mosslight Glade | 5 | 8 | 17 |
| Meadowbrook Thicket | 3 to 5 | 7 | 8 to 11 |

Times four heroes: **plan with 30 to 70 parts an hour for a party, middle about 40.** The imbuement audit's 55 is right for a strong party at Depth 20.

- A mold's 1,000 parts take 14 to 33 party hours if every part counts. They don't: the two piles are different monster types and the 100 named parts come from one monster, at roughly 4 to 20 an hour. **About 20 to 60 party hours** is a guess built on the measured rate and an assumed mix of types.
- Wolf Pelts as Beast parts would break it. Bellstone gives a party 110 to 130 pelts an hour, which fills the 550 pile in about five hours.

## 7. Left alone

Settled already and nothing here argues against it: the wage curve, the price of extra hunting time, the new rune prices, the reroll table, the December 20 drop changes, supplies being bought when the bag runs out.

## 8. How to repeat it

`tools/balance-program/redesign/sinks/{ledger,stages,town-benches}.mjs`, `src/data/ground-pay.js`, `src/data/catalogue-coherence.js` (`itemUses`), and read-only counts of `player_ledger`, `account_bank` and `player_inventory`. Work benches switch: `hr_flags.work_benches`, off.

## Hunt pay measured again with the new Talents and abilities (2026-12-24)

A proposal only. Nothing in the game was changed. Measured on deb164034f, against live (2ead1fb0e6, v0.3.43).

**How.** `v1-climb.mjs` with two additions (`tools/balance-program/redesign/pay-2026-12-24/v1-climb-talents.patch`: `--learn` gives each seat its Talents, auto-spent along its first Road; `--personal` plays the loot rule players get). Muster Barrows, Level 60, middle gear, 8 seeds x 10 h, `--settle 4 --personal --hold-level`. Runs with Talents also put Stagger and Bind Wounds on the bars. The tool alone plays the new abilities but gives nobody Talents, so the pay check judges a party without any.

| Muster Barrows, hammer, bow, mage, healer | Steady gold / wage | Careful gold / wage | Careful XP / Steady XP | Steady XP / hours table |
|---|---|---|---|---|
| Band | 0.95 to 1.05 | 0.75 to 1.33 | 0.55 to 0.70 | |
| Dec 23 reading (4 seeds x 7 h, one roll for the party) | 1.075 | 0.87 | 0.73 | 1.10 |
| Big update, no Talents | 1.23 | 0.85 | 0.706 | 1.20 |
| Big update, Talents | 2.60 | 1.75 | 0.685 | 2.29 |

Seeds spread about 2% on gold and 1.5% on XP, so Steady's miss is real and Careful's 0.706 is not one. With one roll for the party, the kept reading's rule, the big update without Talents reads 1.28 and 0.72.

**Live against the big update, both with auto-spent Talents.** Steady, 4 seeds x 5 h, gold a hero an hour before supplies:

| Ground, Level | Hammer party: gold | XP | Tank party: gold | XP |
|---|---|---|---|---|
| Mosslight Glade, 23 | 20,300 to 22,200 (+9%) | -1% | 22,100 to 22,800 (+3%) | -5% |
| Coppercap Warrens, 41 | 20,000 to 20,800 (+4%) | +16% | 21,000 to 17,900 (-15%) | -3% |
| Muster Barrows, 60 | 22,600 to 37,900 (+68%) | +64% | 27,800 to 32,500 (+17%) | +19% |
| Pyre Field, 80 | 25,000 to 34,600 (+39%) | +30% | 28,000 to 29,300 (+5%) | 0% |
| Cobalt Delvings, 142 | 29,600 to 38,200 (+29%) | +17% | 29,900 to 37,100 (+24%) | +15% |

Why: at Muster, Pyre and Cobalt both parties now stop at Depth 20 on Steady, inside two hours (live: Depth 8 for the hammer party at Muster). Gold rises 1.2% a step up to the reference hold, so a party that used to sit under it gains twice. On its own the hammer's Talents add 48% gold at Muster, the healer's 34%, the mage's 14%, the bow's 5% (within noise). Three sets of Roads tried for the whole party landed within 6% of each other.

**Proposed.**
1. Muster Barrows `coinPm` 9900 to 8300. COMPUTED (gold a kill is proportional): Steady without Talents 1.23 to 1.04, the tank party about as live pays now, the hammer party still about 40% over live. 7900 was played and read 0.999, but it cuts further than the band asks. Careful without Talents falls to 0.73, under its 0.75; with Talents it stays far over. No coin number puts both in band.
2. Careful: no change.
3. No coin change on the other grounds: at Pyre and Coppercap the tank party would drop under what it earns today.
4. The Depth 20 stop is the larger question, and it is Depth range, not pay: C-10 asks 1 to 3 days to reach a ground's top. A higher top would pay more still, so the two are set together, with coin and `refKillsHead` read again after.
5. Keep two readings for the pay check from here on, one without Talents and one with.

**Gold at Levels 111 to 120** (party-sweep tool, seed 1, 3 h). Confirmed: Levels 113 to 117 net 11,800 an hour against 19,700 to 22,100 at 98 to 107. The Lime Kilns fade from Level 113 and the next open ground starts at 118; 128 to 135 has the same gap after Sallow Moss. Played on a scratch copy, same parties and dice: Lime Kilns `topLevel` 112 to 117 gives 11,800 to 16,300 net and XP 0.90 to 1.16; Sallow Moss `topLevel` 127 to 135 gives 14,800 to 21,300 and 0.96 to 1.33. Proposed for the Kilns; at the Moss 131 is a guess at the middle, not played. Opening Carter's Rest and the Ox Road would fill the first gap instead.

**The Charwood against Cobalt Delvings.** Confirmed after the late Charwood change: 45 parties played on both, Steady, Charwood 5,400 less net gold an hour a hero (standard error 600), lower in 43 of 45. Against the wage: 0.91 and 1.15. The Charwood's coin cannot rise (its mixed four's first two hours pay 1.04, NG-12 allows 1.05), and cutting Cobalt would take its own under. It needs a change to the Charwood's monsters, not to pay.

**Not measured:** Traits, bought gear beyond the middle kit, Vows, hand-picked Talents, parties under four at Muster.
