# Systems Map — where content lives and how to add it

**Read this before building an item / recipe / drop / node / progression change.**
The golden rule (from `CLAUDE.md`): **grow by adding *data*, not code.** Items,
recipes, gear, drops, nodes, mobs and skills are all declarative data that
existing engines consume. Most "new content" is a new row in `src/data/*.js` —
no new system required. Write new code only for a genuinely new *mechanic*.
Whether a system or content row *should* exist is `docs/DESIGN_STANDARDS.md` (the purpose test, and sample before expanding).

---

## Data is authored ONCE, in `src/data/*.js`

`src/data/*.js` is pure ESM, imported by the client, by `src/core/*` and by the
`hr-accrue` Edge Function. The server's SQL catalogues are GENERATED from it
(`node tools/gen-catalogues.mjs`, `tools/gen-hunts.mjs`, `tools/gen-hunt-sessions.mjs`)
and drift guards bind the copies. Never keep a second hand-written copy of game data.

- A change to an ESM module needs a `?v=` bump to load (module cache) — run
  `./bump-version.sh X.Y.Z` (see `CLAUDE.md` §5).
- A row the server pays or checks (drops, prices, items, hunts) is a lane C
  change: regenerate the catalogue, apply it, redeploy `hr-accrue` if the engine
  reads it (CLAUDE.md §3.3).
- Game rules (what a system does) are Tyler's rulings
  (`~/.claude/projects/R--the-game-the-game/memory/rulings-of-record.md`); this
  map says only where the rows live. Some tables below still carry pre-rebuild
  rows; the catalogue-coherence guard decides what is reachable.

### 0. Hunts — data
`src/data/hunts.js` (grounds: level floor, monster family and spawn weights),
`src/data/hunt-grounds.js` (pockets, route), `src/data/hunt-tiers.js` (Normal, Dangerous, Deadly: pull, damage, HP and XP, never coin, resolved from `src/data/balance-sheet.js` TIER_DIALS and tierRowFor;
its rows and `hr_ground_tiers` are held equal by `tests/hunt-core/hunt-tiers.mjs`), `src/data/hunt-sessions.js`
and `hunt-tuning.js` (engine values), `src/data/monsters.js` (stats and drops).
Regenerate with `node tools/gen-hunts.mjs` and `node tools/gen-hunt-sessions.mjs`.

---

## The systems (reuse these — don't rebuild)

### 1. Gear — GENERATED from curves; it DROPS, a bench makes none
`src/data/gear-tiers.js` → `GEAR_ITEMS`.
- `MATERIAL_TIERS` (7: bronze→dawn, each with `tier/smith/craft/value/bar/plank/wood/rarity`)
  × `ARMOUR_SLOTS` × `WEAPON_FAMILIES` (sword/warhammer/bow/staff) → ~70 items.
- **Armor, weapons and shields come from drops** (Tyler 2026-11-18): each piece gets a drop home
  on a ground (`src/data/monsters.js`, a pack's `monsters`) under the loot-band rules
  (`src/data/loot-bands.js`: one Scarce weapon a monster, the 5% row ceiling, one home a player
  can learn). A bench only REFORGES a named piece (Klappa's Club, `style-gear.js`; the Steelgrate,
  `shields.js`). Crafting makes the rest of the kit: capes, jewelry, ammunition, runes, food, Tempering.
- **To add a whole new tier or weapon family:** add one row to `MATERIAL_TIERS`
  or `WEAPON_FAMILIES`. Items, stats, values and wield-levels generate; give each piece its drop row.
- **To hand-tune one generated piece:** author an entry with the same id in
  `items.js` — it overrides the generated stats/value.

### 2. Items — hand-authored data
`src/data/items.js` (`ITEMS`). One entry per item id: `{ n, icon, v, ... }`.
- Equippable: `type:'weapon'|'armor'|'jewelry'|'companion'|'ammo'`, `slot`,
  `weaponType`, stat bonuses (`atkB/strB/defB/critB/spdB/magicAtkB/…`),
  `reqSkill`+`reqLv` — the wield gate, enforced client-side by
  `gearWieldReq`/`canWield` and server-side by `hr_apply` against
  `hr_items.req_skill`/`req_lv`. **Every equippable carries the pair**; `reqLv 1`
  restricts nobody and is the data form of "belongs to this skill", which is what
  keeps the server column non-NULL so there is one shape to read. A NULL pair is
  a gate that exists only in the browser — see `EQUIP-REQLV-1`.
- `bop:true` = bind-on-pickup (untradeable — trade and sell both block it).
- Consumable/material: `heals`, `buff*`, `tag`, `tier`, `rarity`.
- **Icons:** emoji `icon` is the last-resort fallback; real art is mapped by
  `src/data/item-art.js`. New items are art-backlog targets.

### 3a. The trades on one curve (the redesign, `09-crafting.md` §4.8) — data
`src/data/trades.js` → `KINDS` (one row a good: trade, stage, line and split, opening rung, materials and parts by SHARE, hunted
inputs by the cover rule; never a count, time, XP or price) and `TRADE_LEVERS`. `src/core/trades.js` computes every number (work,
inputs, V, fee, store ask and bid, yield / quality / speed / XP, tool life, the job's bound and its seeded settle).
- **To add a good:** add a `KINDS` row; `validate()` refuses a broken one. Then `node tools/gen-trades.mjs` (the server's
  `hr_trade_*` catalogue and twins) and `node tests/trade-formulas.mjs`. A recipe is (kind, rung) and its band is the job's, so a
  new band needs no row. No verb reads it yet: the job slice (09 §6) does; the live town work is §3 below until then.

### 3. Recipes (cooking / smithing / crafting / runecrafting / Inner Flame fuels) — data
`src/data/recipes.js` → `ARTISAN_RECIPES[skill]` (array of `{id, name, input,
secondary?, output, xp, req, ms, gated?}`). One engine runs them all
(`src/core/artisan.js`). Category lanes derive automatically via
`recipeCategory()` — you don't hand-tag lanes.
- **To add a recipe:** add a row; ensure its `input`/`secondary` are obtainable
  (the reachability guard, below, enforces this). Then run
  `node tools/gen-catalogues.mjs` — every recipe emits an `hr_activities` row,
  and until that row is APPLIED the server answers `unknown_activity`. `xp`/`ms`
  are not in that table; they reach the server through the edge payload, so
  `hr-accrue` is redeployed at the same cut.
- **`output: null` = a pure XP sink.** No engine code is needed for one:
  `recipeInputs` (src/core/artisan.js) reads the singular `input` and `produced`
  is null when `output` is falsy.

⚠ **THE SELF-SUPPLY RULE (game-designer ruling, 2026-09-13; `DEEPSEAM-5` asserts
it at ZERO, and it is a red build).** *A material is made where its tier opens,
and no rung may ask for a tier the player cannot yet open* — for every recipe and
every input, `req(recipe) ≥ the cheapest req at which that input is MADE`. A new
rung that breaks it is fixed in this precedence, so the fix never takes content
away: (1) move the SUPPLY rung down to its tier's gate (`MATERIAL_TIERS.smith` /
`.craft`) — bars and planks sit exactly there; (2) if the rung names a material
from a tier above its own band, change the MATERIAL, not the level; (3) only when
the item's identity IS the higher tier does the level rise to that tier's gate.
Never raise a level if doing so opens a hole in `b343` availability (max of wield
and craft gate, 20 levels) or reverses a `b348` gear lane — **the player's ladder
outranks the material's flavour.** Two neighbouring rules bind at the same time:
a rung reachable before coal is minable may never demand coal (`b525`), and the
gathering ladders' paced xp/s (`b226`/`b390`) are not a lever for fixing a recipe.

#### The Great Hearth (`ARTISAN_RECIPES.inner_flame`, Inner Flame) — built from `src/data/hearth.js`
Inner Flame replaced Prayer (Tyler 2026-10-25): the same job (the HP and mana regeneration RATE,
`FLAME_REGEN`; a combat skill a death prices), trained by fuelling the Great Hearth in Havora's square.
- **Everyday fuels** are `HEARTH_FUELS` rows (`{item, xp, req, ms, chunk}`); the bench row of each is
  derived (`fuel_<item>`, `output: null`). Creatures with skeletons drop bones; a boneless creature drops
  its family's fuel, which pays what a bone pays (Lamp Jelly: slimes; Dry Husk: insects and spiders;
  Pithwood: walking plants). Clinker (golems, elementals) and Wisp Wax (spirits) are designed and ship
  with their first reachable ground. **To add a fuel:** a row in `HEARTH_FUELS` + the item + its drop row;
  regenerate (`gen-catalogues`) and redeploy the edge.
- **Named fuels** are `NAMED_FUELS` rows (`{xp, req, flame, secs, chunk}`), one per ground or boss, a
  Rare drop each: burnt alone by `hr_hearth_burn` (2027-01-31-inner-flame.sql), a burst of XP, and the
  square's fire takes the row's `FLAMES` colour for everyone in Havora. The server catalogue is
  `tools/gen-hearth-catalogue.mjs` (`--check`); a colour's art is `tools/world-art/hearth-flames.mjs`.
  **To add one:** the item, its Rare drop row, a `NAMED_FUELS` row (and a `FLAMES` colour + its ramp in
  `hearth-flames.mjs` if new), regenerate both.

**Runecrafting supplies itself (W0).** `mine_rune_essence` (input-free,
`xpSkill: 'mining'`, the quarry pattern) → `cut_rune_blanks` / `split_rune_blanks`
(essence → blanks) → `bind_earth_runes` at level 1. Air runes (the free tier-1
rung) are starter kit + shop only.

### 4. Gathering nodes — data
`src/data/gathering.js` → `TREES` / `ROCKS` / `FISH_SPOTS` (arrays of
`{id,name,icon,req,xp,ms,prod,qty}`) and `CROPS`. Add a row = a new
node. Mining and Woodcutting are gathered passively during hunts (first tiers at
the town edge); the gathering engine is not shipped yet. `prod` must be a real item id.

A new node's `xp`/`ms` are not free: two standing in-page guards measure the
whole table. `b226: every gathering rung is strictly faster XP/sec` forbids a
rung that is slower than the one below it, and `b390: a full-tier gathering
unlock is a CLEAR upgrade` requires ≥ +6% xp/sec whenever the `req` gap to the
previous rung is ≥ 10. Measure before you author.

**Fishing (b544 "Reed & Tide", 2026-09-13)** — the Trout(20) → Lobster(40) band:

| req | node id | name | prod | xp | ms |
|---|---|---|---|---|---|
| 24 | `pikeperch_s` | Reed Pike Pool | `pikeperch` | 38 | 5400 |
| 28 | `copper_crab_s` | Tidepool Crabs | `copper_crab` | 46 | 5900 |
| 32 | `silverfin_s` | Silverfin Shoal | `silverfin` | 56 | 6500 |
| 36 | `goldgill_s` | Goldgill Eddy | `goldgill` | 68 | 7200 |

and their cooking half (`ARTISAN_RECIPES.cooking`), where the last two are the
multi-input shape:

| req | recipe id | inputs | output | heals | xp |
|---|---|---|---|---|---|
| 18 | `cook_pikeperch` | `pikeperch` | `cooked_pikeperch` | 16 | 57 |
| 21 | `cook_copper_crab` | `copper_crab` | `cooked_copper_crab` | 18 | 66 |
| 24 | `cook_silverfin` | `silverfin` | `cooked_silverfin` | 21 | 76 |
| 27 | `cook_goldgill` | `goldgill` | `cooked_goldgill` | 23 | 88 |
| 52 | `cook_river_chowder` | silverfin 2 + potato 2 + carrot 1 | `river_chowder` | 30 | 198 |
| 56 | `cook_fishers_pie` | goldgill 2 + wheat 3 + potato 1 | `fishers_pie` | 34 (Feast) | 218 |

⚠ **Food and drink are supplies used by action-bar slots** (food restores HP,
drink restores mana, 50% at once and 50% over 6 s; no potions). A new one is an
item row plus its consumable row (`src/data/consumables.js`, `drinks.js`) and the
regenerated catalogues; store-sold basics live in `src/data/shops.js`.

**Mining (b545 "Deep Seam", 2026-09-13)** — the Mining 15 → 60 ore silence (coal
is a reagent, Rich Coal is more coal and Gold makes jewellery only, so nothing
mined between Iron and Mithril became ARMOUR):

| req | node id | name | prod | qty | xp | ms |
|---|---|---|---|---|---|---|
| 36 | `verdite_seam` | Verdite Seam | `verdite_ore` | 1 | 65 | 6200 |
| 40 | `fluxsalt_pocket` | Fluxsalt Pocket | `flux_salt` | 1–2 | 72 | 6800 |
| 48 | `deep_verdite_seam` | Deep Verdite Seam | `verdite_ore` | 2–3 | 85 | 7600 |
| 56 | `heartgarnet_geode` | Heartgarnet Geode | `heartgarnet` | 1 | 103 | 8700 |

and their smithing half (`ARTISAN_RECIPES.smithing`) — the Steel(35) → Mithril(55)
bar silence and the Defence 30 → 45 WIELD hole:

| req | recipe id | inputs | output | wield | xp |
|---|---|---|---|---|---|
| 42 | `smelt_verdite` | verdite_ore 2 + flux_salt 1 | `verdite_bar` | — | 95 |
| 45 | `forge_verdite_helm` | verdite_bar 2 | `verdite_helm` (13 def) | Def 38 | 160 |
| 46 | `forge_verdite_blade` | verdite_bar 3 + willow_plank 1 | `verdite_blade` (15/12) | Atk 38 | 210 |
| 47 | `forge_verdite_platelegs` | verdite_bar 4 | `verdite_platelegs` (19 def) | Def 38 | 320 |
| 50 | `forge_verdite_platebody` | verdite_bar 5 + flux_salt 2 | `verdite_platebody` (28 def) | Def 38 | 400 |
| 52 | `forge_heartgarnet_maul` | verdite_bar 3 + heartgarnet 1 + willow_plank 2 | `heartgarnet_maul` (11/23) | Atk 42 | 480 |

⚠ **A NEW EQUIPPABLE IS THREE SERVER FACTS, NOT ONE.** `hr_activities` (the tile
can be started), `hr_items.req_skill` + `req_lv` (the EQUIP gate hr_apply
re-checks — a tradeable piece with a NULL gate is trade selling power to a
level-1 account) and `hr_item_slots` (a piece with no pair cannot be worn at
all). All three come from `tools/gen-catalogues.mjs`, plus the patch migration
`2026-09-13-deep-seam.sql`. Played end to end by `DEEPSEAM-1..6`.

⚠ **A BRIDGE TIER IS HAND-AUTHORED, NEVER AN EIGHTH `MATERIAL_TIERS` ROW.** A new
tier there generates 18 armour pieces × 3 archetype lines + 4 weapon families and
re-indexes every per-tier stat array in `src/data/gear-tiers.js`. Verdite (and
the Watchknight's deathsteel before it) is five pieces in `src/data/items.js`
with explicit `reqSkill`/`reqLv`, each stat, wield level and price strictly
between its steel and mithril twin — asserted by `DEEPSEAM-3`.

**Woodcutting (Timberline)** — a new stand every 7-8 levels (the tree ladder was
1/15/30/45/60/75/90). Each stand yields an EXISTING log: no item, recipe or art.

| req | node id | name | prod | qty | xp | ms |
|---|---|---|---|---|---|---|
| 22 | `hollow_oak_tree` | Hollow Oak | `oak_log` | 1 | 26 | 4200 |
| 38 | `weeping_willow_tree` | Weeping Willow | `willow_log` | 1–2 | 52 | 6800 |
| 52 | `maple_grove` | Maple Grove | `maple_log` | 2 | 78 | 8200 |
| 68 | `elder_yew_tree` | Elder Yew | `yew_log` | 1–2 | 124 | 10800 |
| 82 | `ancient_runewood_tree` | Ancient Runewood | `runewood_log` | 1–2 | 168 | 12200 |

Server half = the `hr_activities` rows (`2026-09-26-timberline.sql`; the level
gate for `hr_apply`); xp/ms/yield ride the edge payload.
Played by `TIMBERLINE-1..4` in-page and `TIMBERLINE-S1` in `tests/accrual-engine.mjs`.

**Fishing and Mining (Deep Waters)** — a new stand every 5-8 levels from 40 to
90. Each yields an EXISTING raw: no item, recipe or art. Fish stands stay 1 a
catch (cooked fish vend at full value); the veins pay 1–2.

| req | node id | name | prod | qty | xp | ms |
|---|---|---|---|---|---|---|
| 47 | `lobster_reef_s` | Lobster Reef | `lobster` | 1 | 98 | 9000 |
| 61 | `swordfish_deeps_s` | Swordfish Deeps | `swordfish` | 1 | 133 | 10600 |
| 71 | `frostfin_reach_s` | Frostfin Reach | `frostfin` | 1 | 166 | 12200 |
| 83 | `shark_shelf_s` | Shark Shelf | `shark` | 1 | 195 | 13600 |
| 67 | `deep_mithril_vein` | Deep Mithril Vein | `mithril_ore` | 1–2 | 118 | 9300 |
| 82 | `deep_ember_vein` | Deep Ember Vein | `emberstone_ore` | 1–2 | 157 | 11200 |

Heal climb (same number in `items.js` and `hr_items.heals`):
Cooked Lobster 25 < Swordfish 32 < Frostfin 38 < Shark 44 < Moonfish 50 (was
22/28/42/38).
Server half = `2026-09-26-deep-waters.sql` (6 activity rows + 4 heals in both
tables); xp/ms/yield ride the edge payload. Played by `DEEPWATERS-1..5` in-page
and `DEEPWATERS-S1`/`-S2` in `tests/accrual-engine.mjs`.

### 5. Monsters + drops — data
`src/data/monsters.js` → `MONSTERS`. Drops live inline:
`drops:[{id, ch}]` (ch = 0..1 chance). Add a drop = add to the array; the id must
exist in `ITEMS`.
**The loot bands** (Tyler 2026-10-23): on a converted ground every row is
`{id, ch, band}`, band common | uncommon | scarce | rare | trophy
(`src/data/loot-bands.js`, in that order on the row list). The roller reads the
band (`src/core/drops.js` bandOf); only Rare and Trophy reveal and go to the
party's rare roll. Each band is a promise in hours at the floor (Scarce about one
piece an hour, Rare 10-20 h per item, Trophy 100-150 h, bosses only), worn gear
sells at its tier's share of book (`VENDOR_GEAR_RATES`), and
`tests/hunt-core/drop-tables.mjs` measures pace, the gear faucet and total value on
the real settle, for a party ground's party and lone hero alike. Every walked
ground is banded; only the tutorial's seeded Giant Rat and Slime keep odds rows.
The server refuses a settle naming an item no spawn's kill bound lists, so a new
drop item ships with the regenerated hunt-sessions catalogue, applied right
before the edge deploy.
⚠ **A drop row is a SERVER FAUCET** (hr-accrue mints it into a tradeable
inventory), so it ships in lane C order: **Security GO → hr-accrue edge deploy →
then the client**. The client must never show a drop the deployed engine cannot
roll. **Lucky finds** (`{id, ch, lucky:true}`, always the LAST row) are announced
by the SERVER only — the hunt settle's `rare_drop` event — never by the
client's own dice; their rules (item, faucet cap,
4-30 measured hours, tier) are `tests/lucky-finds.mjs`.
**Field salvage** (`{id, ch, salvage:true}`, LAST row, at most one per monster,
never beside a lucky row) is the same server-revealed contract one band commoner:
an own-tier helm/boots/gloves/belt from `GEAR_ITEMS`, revealed as RARE (never
VERY RARE) by the same file. 46 rows T1-T6; their rules (item, tier rate, 4% per
row / 5% all-gear faucet caps, 0.5-10 measured hours, both paths) are
`tests/field-salvage.mjs`. A salvage-shaped row without the flag is a guard red,
because the flag is what silences the client's dice.
**How a monster fights** is data on its row too. `range: N` (whole tiles, 2 to 6,
`MONSTER_RANGE`) makes it shoot from range: it aims at the hero farthest from it
in its pack's area, stands where it can shoot and takes no slot
(`src/core/hunt/shooters.js`). `spells: [id]` names rows of
`src/data/monster-spells.js`: a strike (`group`, `ring`, `blast`, `cone`, `line`)
or a `mend`, which puts the spell's number back on the most hurt monster of its
own pack in range. The rules and their mutants are
`tests/hunt-core/monster-kinds.mjs` and `monster-spells.mjs`. A hero's
`target_kind` (an option the server overlays, one monster id) takes that kind
first under any Target mode. The player picks it as the bar's **First target**,
per hero and ground (`hunt_density.target_kind`, `hr_hunt_target_kind_set`,
2027-04-22-target-kind.sql); the server takes only a monster its catalogue of
that ground holds (`hr_hunt_ground_spawns`), so a new monster on a ground is
offered there with no code.

### 6. A called boss (Call out) — data
A paid fight in one room that pays nothing. One row in each of `src/data/boss-calls.js` (the fee, the press's ground), `monsters.js` (`called: true`, id ending `_called`, `xp: 0, gp: [0, 0], drops: []`), `hunts.js` `CALLED_HUNTS`, `hunt-grounds.js` `CALLED_GROUNDS`, `monster-art.js` `HUNT_ART_ALIAS`, its map's `hunts`, and a title in `titles.js`. Then `gen-hunts`, `gen-hunt-sessions`, `gen-title-catalogue`. The generator refuses a row that pays; `tests/boss-call.mjs` and `tests/boss-call-db.mjs` hold it. A boss row also carries `phases` (`addsPm`, `enragePm`, `enrageAtkPm`), and his room's pocket an `adds` list of called rows with `add: true`: both lines read in `src/core/hunt/boss-phases.js`, no stored field. Tune with `tools/balance-sim/boss-call-table.mjs` (`--ship`, the bad and good bars and each answer taken away): the rows' `hp`, `atk`, `baseAcc`, `level` and `phases` are the only dials.

### 7. Shops / other faucets — data
The store (food, drink, runes, ammo, starter tools) is `src/data/shops.js`;
own stock is spent first, then the store at store price. A drop that has **no** faucet will fail the
reachability guard — wire it into a drop table, recipe, or shop.

### 8. Tamsin's tally (kill tasks) — data
`src/data/tally-tasks.js` → `TALLY_TASKS` (one row per ground + monster: `count`,
`gold`, `label`, `party`, `materials`) and `TALLY_RULES` (3 held, 3 paid a UTC day,
the armour weights, her slot order). **To add a task:** add a row, then
`node tools/gen-tally-tasks.mjs` (`--check` in CI). Her PICK is not authored: it is
every Scarce ARMOUR row (`band: 'scarce'`) of the ground's monsters, by weight and
slot, so a ground's loot bands are its tally rewards; a ground with none refuses
the generator. The server counts kills inside the hunt settle and pays in the
settle that brings the hero home (`supabase/migrations/2026-12-23-tally-tasks.sql`;
contract: `docs/design/ARCHITECTURE_CONTRACTS.md` §21; proof `tests/tally-tasks.mjs`).
⚠ A task is a **server faucet** (gold into the account purse, a piece or materials
into the bag): lane C order, like a drop row.

---

## Free infrastructure you get automatically

| You get… | From | So you don't have to… |
|---|---|---|
| Where every item comes from / who uses it | `src/data/catalogue-coherence.js` (`itemSources`, `itemUses`, `obtainableItemIds`, `skillConsumers`) | hand-audit the catalogue |

---

## The guards that verify your content

- **Catalogue coherence** (`tests/catalogue-coherence.mjs`, W0.4) — every item has a
  source AND a use, every declared effect is live, and every skill has a consumer. Author an item with no faucet, or one nothing spends, and CI goes red.
- **Content coherence** (`tests/content-coherence.mjs`, lane/content-pipeline): every Danger-scale ground has its band, gear base, one drop home and a Trait pool. Its band is the one `tools/new-ground.mjs` measured on its current rows (`tests/danger-band-pins.json`). Every Trait and Signature has a home that exists. Every live move has its icon, and its road and Signature once the Roads are live.
- **Every fix/feature ships with its own test** (`CLAUDE.md` → Testing discipline).

---

## The redesign's content: one more of everything

`docs/design/redesign/24-content-pipeline.md` has a table per content type: a ground on the Danger scale, monster and role, drop row, gear tier, Trait, Signature, move, weapon and its Roads country, Roads node, rune family, consumable or imbuement, recipe, market value. Each table gives the steps, tools, guards, Lab check and what could force a rebalance. Section 5 lists where content still costs code. The fast paths:

- **A ground on the Danger scale** → author the pack (`tools/pack.mjs new` / `propose` / `check`), then `node tools/new-ground.mjs <id> --entry L --top L`. That runs the three Lab cells, cuts the band and prints the verdict. Paste the printed row (gear base, drop home and Trait pool are design calls), then run with `--write` to pin it. Then `node tools/gen-danger.mjs` for the server catalogue (lane C). Changing that ground's monsters later turns CC-2 red until it's measured again.
- **A move or a weapon** → `node tools/content-checklist.mjs move <id>` or `weapon <discipline>` prints every step, ticked from the data.
- **Talents** → rows in `src/data/roads.js` (`ROADS`: three Roads a weapon type, two choices of two Talents and a Vow each; `HEARTH`: six attributes; `FAVORED`), words in `src/data/text/late/roads.js` and its two languages, a picture row in `src/shell/windows/talents/iron-art.js` `LOOK`; then `node tools/gen-roads.mjs` for the server's catalogue. Rules: `src/core/roads.js`; server verbs: `1946-talent-roads.sql`. Tests: `tests/hunt-core/roads.mjs`, `tests/talent-roads.mjs`, `tests/talents-iron.mjs`.
- **Signatures** → `src/data/signatures.js`, to the contract in 24 section 4.

---

## Cookbook — the fast path for common asks

- **New craftable gear set** → add a `MATERIAL_TIERS` row (gear-tiers.js). Done.
- **One special weapon/armour** → an `items.js` entry (+ a recipe row or a drop row).
- **New recipe** → an `ARTISAN_RECIPES[skill]` row; make sure inputs are obtainable.
- **New gathering resource** → a `TREES/ROCKS/FISH_SPOTS` row + its product item.
- **New monster drop** → a `drops` row referencing an existing item id (lane C: a server faucet).
- **New hunt** → a `hunts.js` row (+ `hunt-grounds.js` pockets/route, monsters), then regenerate.
- **Route an orphan drop into gear** → give it a recipe or a use; the reachability
  coherence guard confirms it's no longer a dead end.
- **Genuinely new mechanic** (not rows) → only for new state + rules + lifecycle: its
  own home after an architecture check (data in `src/data`, logic in `src/core`,
  server in an RPC/edge verb, client in `src/session` + `src/shell`), shipped with its test.

---

*If a system moved, fix the anchor here in the same change — a stale map is worse
than none.*
