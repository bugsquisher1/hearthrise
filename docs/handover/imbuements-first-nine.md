# The first nine imbuements: hand-off

Branch `feat/imbuements-first-nine`, cut from `claude/rares-multi-select`. A release of its own, after the new weapons (owner, 2026-12-24).
Rules and numbers: `src/data/imbue-rules.js`. Server: migrations 2040 to 2045. Off switch: the flag `imbuements`.

## What players get
- Nine imbuements in 25 sizes: Human, Undead and Elemental Slayer, Might, Iron Ward, Fire Ward, Life Leech, Full Belly, Thrift.
- Plain lasts 20 hunted hours, Fine 25, Master 30. Two pieces from one boss add 10 hours.
- Taking one off, or putting another over it, keeps its unused hours for the account.
- With under 6 hours left, the next one comes from Storage by itself. With none left the hunt goes on and the Hunt Report says when it ran out.

## The ten old ones: nobody loses anything
- They keep their hours and their items, and are still put on. They can no longer be made or bought.
- Eight now fight as their nearest new one: Fire Edge and Brute Edge as Might II, Swarm Edge and Lesser Brute Edge as Might I, Fire Ward as Fire Ward I,
  Brute Ward as Iron Ward I, Life Leech and Lesser Life Leech as Life Leech II and I. The two Mana Leeches stay as they are; new ones come with a later batch.
- A job for an old one that is still running pays its goods as it began (its own row holds them) and keeps its name on screen.
- Live on 2026-12-24: none worn, about 34 made ones in three stacks.

## Order
1. 2040, 2041, 2042, 2043, 2044, 2045, then the hr-accrue deploy, then the live baseline (`node tests/live-hash-drift.mjs --live --write`, Coordinator only), then the site. 2045 must be in before the engine: an older report check refuses the key `imb`.
   `edge-payload` and `live-hash-drift` are red on this branch until those steps are done, and must be green before the push.
   Shipped together with the eight Traits: 2040 to 2045, the deploy, 2046 to 2049, the baseline, the site.
2. The report's `imb` counts are thousandths; the client rounds once. (Rounded a window at a time, a watched and a closed hunt told two totals.)
3. The four catalogue files (2040 to 2044) are generated: run their generators again after the last merge.

## Must be settled before it ships
- **The way back.** `tools/lib/step-back.mjs` refuses a release that adds items with no old twin. This one adds 25, so it needs a twin rule there first.
- **Thrift** reports the shots and runes it saved, not gold.
- `slot-doors-world` SD-3 (Carry over on a phone) and `ledger-rollup` (`hr_market_sale_tell`) are red on `claude/rares-multi-select` too, without this branch.

## When `claude/full-inventory` joins
Its Imbuements tab reads `imbueSectionOf`, `imbueEffect`, `imbueBandOf` and `applyImbue`, all unchanged. Four edits in `all-heroes/imbue.js`:
1. Leave out an old imbuement nobody owns: `imbueMade(id) || own`.
2. `ownedOf` also counts Fine and Master ones (`made`) and shows the unused hours (`hours`).
3. The question before a replacement no longer warns of lost hours; the fee is 0, so no "for 0 gp" on the button.
4. An effect name for `food` and `supply`; hours by quality, `imbueHours(quality)`.

## Tests

The whole suite ran on GitHub at 5d9b643d67 (run 51591216842): 68 parts green, 8 red. Fixed since, each checked on the PC: item lines that read the same (`item-flavour-coverage`),
a dead export, the edge's size (raised by 4,712 bytes with its reason), `graph.json`, `cut-places` for `company_imbue_hours`, the room in `work-benches`, and four mutants
(`tp-im-server`, `imbue-apply`, two in `worn-imbues-db`: a hunt's begin is now checked before the first window; the Hunt Report's `dry` came from the timeline's rows already, so 2045 no longer writes it twice).
RED UNTIL THE RELEASE, by design: `live-hash-drift` (the baseline is the Coordinator's, after 2040-2045 are applied) and `edge-payload` (green once hr-accrue is deployed).
Owed: a second whole run on the tree that holds the new weapons, the test hunts with the new weapons, the phone, Portuguese and Polish in the browser.
