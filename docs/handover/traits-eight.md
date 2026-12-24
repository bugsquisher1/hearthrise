# The eight Traits (feat/traits-eight)

Approved by the owner on 2026-12-24, from the audit of 17. Built on claude/rares-multi-select at c1711cd7b8, apart from the nine imbuements, for a later release.

## What players get

| Trait | Slot | Home | Ranks I / II / III | Helps |
|---|---|---|---|---|
| Wide Embers | Gloves | Pyre Field | Area abilities also deal 10 / 15 / 20% of their damage 1 tile farther out | any area ability |
| Lingering Wounds | Legs | The Tanyards | Bleeds, burns and poisons last 15 / 20 / 25% longer | Melee damage, Ranger |
| Haul In | Gloves | The Slake | Party: +2.5 / 3.5 / 4.5% damage vs enemies you Challenged or pulled in the last 4s | Tank, Melee damage |
| Shoulder to Shoulder | Body | Krell's Hold | 4 / 5.5 / 7% less damage while another hero stands in the front row with you | Tank, Melee damage |
| Reciprocity | Necklace | Lime Kilns | Healing or shielding another hero heals you for 4 / 5 / 6% of it | Healer |
| Brimful | Body | The Slake | Healing past full health becomes a shield of up to 2 / 3 / 4% max health | everyone |
| Crust of Ice | Boots | The Icehouse | 1 / 1.5 / 2% of damage dealt becomes a shield of up to 5% max health | everyone |
| Spare Bolt | Weapon | Krell's Hold | After every 12 / 9 / 7 basic shots that hit, an extra shot that also uses ammo | bow, crossbow |

Crust of Ice moved from gloves to boots: the Icehouse drops no gloves, so nobody could have found it.

## How it works

- `src/data/traits.js`: a row with `does` raises no blow; `amounts` are its ranks. `src/core/hunt/trait-acts.js` says what each does and holds the trigger rules.
- What a Trait does sets off nothing: its blow carries `act`; reactions, leech, Crust and shot counts skip it. A status tick never builds a Crust.
- A Trait's shield has `shieldBy: null`. It never stands in for a cast shield, and a healer's shield is still cast over it (`castShield`).
- Of a Hunter's Mark and a haul only the larger counts, so Haul In waits while a mark runs.

## Release

1. Edge first: an engine without these rules plays a found piece as if it had no Trait.
2. Then 2046, 2047, 2048, 2049 in that order. All four are whole catalogues; undo is the file each replaces, applied again (named in its note).
3. Merging with feat/imbuements-first-nine: 2042 and 2048 both write the ground caches. Run `node tools/gen-ground-caches.mjs` after the merge so 2048 holds both. Same for 2049 after claude/flat-rerolls (2030).

4. Then the live baseline (`node tests/live-hash-drift.mjs --live --write`), Coordinator only. Two checks are red on this branch until these steps are done, and must be green before the push:
   `edge-payload` after step 1, `live-hash-drift` after this one.

## Merging with the new weapons

- The Chain Scythe's pull must lay Hauled, or Haul In never counts a pull. In `src/core/hunt/abilities.js`, where the scythe's `drags` sets its monsters down, add for each one:
  `if (hauls(u)) applyStatus(inst, m, statusRow('hauled'), { u: u.id, maxHit: 1, runeTier: 1 }, sc);`
  and add that case to tests/hunt-core/trait-acts.mjs `pair-haul`.
- Spare Bolt's reroll rule names `crossbow` and `ranged`; a new shooting weapon type needs its name there too (src/data/group-sinks.js).

- The join is done on the local branch `test/traits-with-weapons` (hunts only: its generated catalogues are not rebuilt). Take from it: the pull's `hauled` line, the case `pull-hauls` and its mutant in
  `tests/hunt-core/trait-acts.mjs`, `skirmisher` (the Javelin's seat) in the `users` of Shoulder to Shoulder and Lingering Wounds, and `tools/balance-program/trait-hunts.mjs`.

## What the first runs say (15 minutes, a Level 60 to 70 four, not a balance test)

- Haul In is nearly silent without the scythe: a tank cast Challenge twice in 15 minutes on Muster Barrows and never on the Slake, because the pack already follows it.
- Brimful never acted on Muster Barrows and rarely on the Slake: a healer waits until a hero is hurt, so few heals go past full.
- Wide Embers and Spare Bolt act all the time.

Owed: test hunts at Levels 97 to 200 with the new weapons (Brimful on a tank, Crust on Axes and Sword, Wide Embers with the scythe), and the full suite on GitHub. A Trait's shield also counts as "shielded" for Pit Prop and the shield Talents (From Cover, Glass Calm, Barrier Mage), so those builds need a hunt too.

## Tests

Green on the PC, one at a time, exit 0, 2026-12-24: trait-acts, trait-rules, abilities, amount, conditions, status, status-effects, tower-weapons-play (all with their mutants), hunt-sessions-settle --mutate (431),
mutant-anchors, cut-sweep, work-benches, schema-drift through 2049 with a byte-identical second apply, gear-steps, drop-formula, content-coherence, catalogue-coherence, hunt-list-traits, migration-names,
typecheck-ratchet, plain-words, read-receipts, lang-pack, text-home, say-why, character-iron, item-details, shop-window-pure, rare-open-client, client-module-size, ci-shape, levers, edge-bundle, dead-exports.
Looked at: the Book's Traits tab at 1366 wide. Not looked at: the phone, Portuguese and Polish in the browser.
Owed: the whole suite on GitHub (never run on this branch; again on the tree that holds the new weapons). Above all `engine-parity`, `trait-pieces-db`, `ground-caches-db`, `carry-over-db`, `trait-reroll-db`.
