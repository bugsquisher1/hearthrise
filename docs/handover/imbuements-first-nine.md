# The first nine imbuements: hand-off

Built on `feat/imbuements-first-nine`; joined with the eight Traits and the new weapons on `claude/imbuements-traits-joined` for v0.3.49. Server files renumbered from 2040-2045 to 2750-2755. A release of its own, after the new weapons (owner, 2026-12-24).
Rules and numbers: `src/data/imbue-rules.js`. Server: migrations 2750 to 2755. Off switch: the flag `imbuements`.

## What players get
- Nine imbuements in 25 sizes: Human, Undead and Elemental Slayer, Might, Iron Ward, Fire Ward, Life Leech, Full Belly, Thrift.
- Plain lasts 20 hunted hours, Fine 25, Master 30. Two pieces from one boss add 10 hours, when that boss is near the imbuement's own Level (coordinator's call, 2026-12-24): bosses under Level 40 for tier I, 40 to 89 for II, 90 and over for III (`EXTEND_TIERS` in src/data/imbue-extend.js; the server refuses the rest with `piece_far`). The slot's line names the pieces that work.
- Taking one off, or putting another over it, keeps its unused hours for the account.
- With under 6 hours left, the next one comes from Storage by itself. With none left the hunt goes on and the Hunt Report says when it ran out.

## The ten old ones: nobody loses anything
- They keep their hours and their items, and are still put on. They can no longer be made or bought.
- Eight now fight as their nearest new one: Fire Edge and Brute Edge as Might II, Swarm Edge and Lesser Brute Edge as Might I, Fire Ward as Fire Ward I,
  Brute Ward as Iron Ward I, Life Leech and Lesser Life Leech as Life Leech II and I. The two Mana Leeches stay as they are; new ones come with a later batch.
- A job for an old one that is still running pays its goods as it began (its own row holds them) and keeps its name on screen.
- Live on 2026-12-24: none worn, about 34 made ones in three stacks.

## Order
0. FIRST 2670, 2672 and 2730 (training in town). 2755 restates `hr_imbue_apply` and `hr_flame_temper_settle` over 2730's bodies and pins them, so it refuses without 2730.
   2755 keeps 2730's rule in all four of its functions: a hero in training imbues and adds hours, its training uses up none and its start takes none out of Storage; a hero out hunting is refused.
   Proof: `node tests/training-in-town-db.mjs --mutate` and 2755's own check (h).
1. 2750, 2751, 2753, 2754, 2755, then the hr-accrue deploy, then the live baseline (`node tests/live-hash-drift.mjs --live --write`, Coordinator only), then the site. 2755 must be in before the engine: an older report check refuses the key `imb`.
   `edge-payload` and `live-hash-drift` are red on this branch until those steps are done, and must be green before the push.
   Shipped together with the eight Traits: 2750 to 2755, the deploy, 2756 to 2759, the baseline, the site.
   **ONCE EACH, IN THIS ORDER.** 2750, 2751, 2753, 2754, 2756, 2757, 2758 and 2759 each hold a whole list and remove the rows they do not name (2750 also takes a removed item out of bags and Storage).
   So 2750 to 2759 must NEVER be applied again once 2800 to 2812 (the Level 40 to 60 stretch) are live, and 2550, 2621, 2622, 2625, 2626, 2030 and 2390 never again once these are.
   The boss fights (`claude/project-thread-p1evku`, 2450 to 2456) hold the items and hunt session lists too, WITHOUT the new weapons' last files, these imbuements or these Traits. Whichever goes second
   must first be merged onto the other, regenerated, and numbered above it: as they stand, 2450 and 2451 must not be applied after 2621.
2. The report's `imb` counts are thousandths; the client rounds once. (Rounded a window at a time, a watched and a closed hunt told two totals.)
3. The four catalogue files (2750 to 2754) are generated: run their generators again after the last merge.

## Must be settled before it ships
- **The way back.** `tools/lib/step-back.mjs` refuses a release that adds items with no old twin. This one adds 25, so it needs a twin rule there first.
- **Thrift** reports the shots and runes it saved, not gold.
- `slot-doors-world` SD-3 (Carry over on a phone) and `ledger-rollup` (`hr_market_sale_tell`) are red on `claude/rares-multi-select` too, without this branch.

## All Heroes

Done on the join: an old imbuement stands in its tab only while the account has some of it, Fine, Master and unused hours count, and one press replaces with no question (nothing is lost now). `tests/all-heroes-world.mjs --only imbue` plays it.

## Tests

The whole suite ran on GitHub at 5d9b643d67 (run 51591216842): 68 parts green, 8 red. Fixed since, each checked on the PC: item lines that read the same (`item-flavour-coverage`),
a dead export, the edge's size (raised by 4,712 bytes with its reason), `graph.json`, `cut-places` for `company_imbue_hours`, the room in `work-benches`, and four mutants
(`tp-im-server`, `imbue-apply`, two in `worn-imbues-db`: a hunt's begin is now checked before the first window; the Hunt Report's `dry` came from the timeline's rows already, so 2755 no longer writes it twice).
RED UNTIL THE RELEASE, by design: `live-hash-drift` (the baseline is the Coordinator's, after 2750-2755 are applied) and `edge-payload` (green once hr-accrue is deployed).
Owed: a second whole run on the tree that holds the new weapons, the test hunts with the new weapons, the phone, Portuguese and Polish in the browser.

## Test hunts, 2026-12-24
Five grounds from Level 97 to 200, two parties each, 8 hunts of an hour a cell, tier III on all four heroes (`tools/balance-program/trait-hunts.mjs --imbues 1`). Nobody died, with or without.
- Might, Iron Ward and Life Leech together: XP +2 to +7%, damage taken per XP -3 to -12%, food and supplies -16% on average.
- Alone: Might +2% kills. Iron Ward -10% food. Thrift -5% supplies. Human Slayer +2 to +3.5% XP on human grounds. Life Leech and Full Belly about -3 to -4% food, near the noise.
- Not measured: Elemental Slayer (no elementals on these grounds) and Fire Ward (almost no fire there).

A boss's piece drops about once every 3 hours a hero, so four heroes on that boss's own ground find enough for about 7 hours of imbuement an hour. With all three slots full on four heroes they use 12, so pieces cover a little over half and parts are still needed; with one slot each they cover it. No cap on stored hours.

## Undoing the release
`tools/lib/step-back.mjs` sets aside worn new imbuements (`hero_worn_imbue`) and all saved hours (`company_imbue_hours`) by name; give-back returns them as saved hours. An imbuement still being made when the release is undone lands in Storage as an item the old game does not know, and is right again once the release is back.
