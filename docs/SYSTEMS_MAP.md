# Systems Map — where content lives and how to add it

**Read this before building an item, recipe, drop, monster, ground or progression change.** Checked against the code 2026-12-24.
The golden rule (from `CLAUDE.md`): **grow by adding *data*, not code.** Most new content is a new row in `src/data/*.js` that an
existing engine reads. Write code only for a genuinely new *mechanic*. Whether a row *should* exist is `docs/DESIGN_STANDARDS.md`
(the purpose test, and a sample before a batch). This map says where rows live and which command follows. Numbers, prices and odds are
not repeated here: read them in the file named.

---

## Data is authored ONCE, in `src/data/*.js`

It is pure ESM, imported by the client, by `src/core/*` and by the `hr-accrue` Edge Function. The server's SQL catalogues are
GENERATED from it by `tools/gen-*.mjs`, and drift guards bind the copies. Never keep a second hand-written copy of game data.

- A row the server pays or checks (drops, prices, items, hunts, recipes) is a lane C change: `node tools/new-migration.mjs <slug>`
  makes the file (a generator writes its own with `--new <slug>`), it is staged with its note, and `hr-accrue` is redeployed if the engine reads the row
  (CLAUDE.md §3.3, §4). Every `gen-*` tool has a `--check` that says whether the server's copy is current.
- A changed module reaches players through the release's version bump (`./bump-version.sh X.Y.Z`, CLAUDE.md §5).

---

## The systems (reuse these, don't rebuild)

### 1. Hunting grounds
- **A ground is a pack:** `src/data/grounds/<id>/` holds its hunt row, pockets and route, map, monsters, drops, items and words
  (`src/data/grounds/shape.js` names the fields; `src/data/grounds/index.js` is written by `node tools/pack.mjs index`). The first
  grounds (Mill Cellar to Wickstead) are older and still sit in `src/data/hunts.js`, `src/data/hunt-grounds.js` and
  `src/data/monsters.js`; both kinds are folded into the same tables. `staged: true` keeps a ground closed.
- **Its Depths and pay** are its row in `src/data/danger.js` `DANGER_GROUNDS`: band, Levels, gear base, coin, Trait pool. The band is
  measured, never typed: `tests/danger-band-pins.json` holds what was measured, and changing the ground's monsters turns
  `tests/content-coherence.mjs` CC-2 red until it is measured again.
- **To add one:** `node tools/pack.mjs new <id> --like <ground> --band lo,hi`, `propose <id> --write` (monster numbers by formula),
  `check <id>`, `art <id>`. Then `node tools/new-ground.mjs <id> --entry L --top L` (`--write` pins the band), `node tools/gen-danger.mjs`,
  `node tools/gen-hunts.mjs`, `node tools/gen-hunt-sessions.mjs`. Every step and guard: `docs/design/redesign/24-content-pipeline.md` section 2.

### 2. Monsters and drops
- A monster is a row in its ground's pack: `role` (`src/data/monster-roles.js`), `cls`, numbers from `pack.mjs propose`, art in
  `src/data/monster-art.js`. `range: N` makes it shoot (`src/core/hunt/shooters.js`); `spells: [id]` names rows of
  `src/data/monster-spells.js`. Tests: `tests/hunt-core/monster-kinds.mjs`, `tests/hunt-core/monster-spells.mjs`.
- **A drop row** is `{ id, everyHours, band }`: about one in N hunted hours. `ch` is derived beside it by
  `node tools/gen-drop-hours.mjs --write`; never type a `ch` on a ground (`tests/drop-formula.mjs`). `band` is one of
  `src/data/loot-bands.js` `LOOT_BANDS`, in that order on the list; `rare` and `trophy` are revealed and rolled for. Pace and value are
  measured by `tests/hunt-core/drop-tables.mjs`.
- `lucky` and `salvage` rows sit only on monsters no open ground holds. Don't add new ones.
- ⚠ **A drop row is a server faucet:** lane C, and the client must never show a drop the deployed engine can't roll. The server refuses a
  settle that names an item no monster of the hunt can drop, so the hunt-sessions catalogue is applied right before the edge deploy.

### 3. Gear: generated, and it DROPS
- `src/data/gear-tiers.js` generates `GEAR_ITEMS` from `MATERIAL_TIERS` × `ARMOUR_SLOTS` × `WEAPON_FAMILIES`. Stats come from slot,
  item Level and family (`src/data/gear-profiles.js`, `src/core/gear-stats.js`, written by `tools/gen-gear.mjs`): no row types a stat.
- **No bench makes or reforges armor, weapons or shields.** They drop. Work makes ammunition, runes, food, drink, tools, Tempering kits
  and imbuements (§5).
- **Gear is worn by hero Level** (`reqSkill: 'level'` with `reqLv`), never by a skill. Ammunition and runes ask for a skill.
- **To add a tier:** a tier past the last is one row in `STEP_TIERS` in that file, with its words and its home grounds. **A family** is one `WEAPON_FAMILIES`
  row and its profile; the full list is `node tools/content-checklist.mjs weapon <discipline>`.
- Named pieces have their own files: `src/data/style-gear.js`, `src/data/shields.js`, `src/data/jewelry.js`, `src/data/catacomb-armor.js`,
  `src/data/champions.js`. Rares roll Traits (`src/data/traits.js`); Signatures are `src/data/signatures.js`.

### 4. Items
- `src/data/items.js` `ITEMS` folds every source above into one catalogue; an item with no better home is a row there.
- ⚠ **An equippable is two server facts:** its requirement (`hr_items.req_skill`, `req_lv`; never null, `reqLv: 1` restricts nobody) and
  its slot (`hr_item_slots`). Both come from `node tools/gen-catalogues.mjs`.
- `bop: true` binds it. Its icon goes in `assets/icons-bundle/` and is mapped in `src/data/item-art.js`; the emoji `icon` is a last resort.
- Food restores HP and drink restores mana; there are no potions (`src/data/consumables.js`, `src/data/drinks.js`,
  `src/data/supply-basics.js` for the store's plain ones). Runes are `src/data/runes.js`, imbuements `src/data/imbue-rules.js`.

### 5. Work: gathering and crafting are jobs
- One file, `src/data/trades.js`: `TRADES` (ten trades; Alchemy is not open), `KINDS` (one row a good: trade, stage, inputs by SHARE)
  and `KIT_BATCHES` (one row a recipe: a kind at a band, with its name). **No row holds a time, count, XP or price:**
  `src/core/trades.js` computes them all. Trade Levels belong to the company, not a hero.
- **There are no trees, rocks or fishing spots to stand at.** Mining, chopping and fishing are recipes like the rest.
- **To add a recipe:** a row in a batch of 20 or fewer, then `node tools/gen-trades.mjs`, `node tests/kit-recipes.mjs`,
  `node tests/trade-formulas.mjs`. A recipe may only ask for what a job at its band or below makes, or a monster drops there.
- Workstations and tools are `WORK_BENCHES`, `WORK_TOOL` and `WORK_FITS` in the same file (`node tools/gen-work-benches.mjs`).
- **The Farm** runs on its own clock beside the Farming job: `CROPS` in `src/data/gathering.js` (which also holds the worn slots),
  rules in `src/core/farm.js`, server copy `node tools/gen-farm-catalogues.mjs`.

### 6. Skills, abilities, Talents
- **Four combat skills:** Melee, Ranged, Magic, Defense (`src/data/skills.js`).
- **Abilities** are rows in `src/data/abilities.js`; `node tools/content-checklist.mjs move <id>` prints every step. A new effect is engine code.
- **Talents** are rows in `src/data/roads.js` (`ROADS`, `HEARTH`, `FAVORED`), rules in `src/core/roads.js`, words in
  `src/data/text/late/roads.js` and its two languages, a picture row in `src/shell/windows/talents/iron-art.js` `LOOK`; then
  `node tools/gen-roads.mjs`. Tests: `tests/hunt-core/roads.mjs`, `tests/talent-roads.mjs`, `tests/talents-iron.mjs`.

### 7. The Hearth's flame
- One flame a company, not a skill: Remains burn into height, and height is luck on Rares. Levers and `REMAINS` are
  `src/data/inner-flame.js` (`node tools/gen-flame-temper.mjs`).
- **A named fuel** (`src/data/hearth.js` `NAMED_FUELS`) burns alone and colors the fire for everyone. To add one: the item, its Rare drop
  row, the fuel row, and a `FLAMES` color with its ramp in `tools/world-art/hearth-flames.mjs`; then `node tools/gen-hearth-catalogue.mjs`.

### 8. A called boss (Call Out)
A fight in one room. **A win rolls his own drops and one piece only the Call Out has; no XP, no coin, and a loss pays nothing.** His rows:
`src/data/boss-calls.js`, `monsters.js` (`called: true`, `xp: 0`, `gp: [0, 0]`), `CALLED_HUNTS`, `CALLED_GROUNDS`, the art alias and a
title in `src/data/titles.js`. Phases are data read by `src/core/hunt/boss-phases.js`. Tune with
`tools/balance-sim/boss-call-table.mjs`. Tests: `tests/boss-call.mjs`, `tests/boss-call-db.mjs`.

### 9. The Shop and other faucets
`src/data/shops.js` is what the Shop sells, `src/data/store-kit.js` what a day of supplies costs, `src/data/homestead-tiers.js` the House.
A hunt spends the player's own stock first, then buys from the store.

### 10. Tamsin's Tally
`src/data/tally-tasks.js`: a row per ground and monster (`count`, `label`; the gold is computed) and `TALLY_RULES`. The armor pieces are
the ground's own Scarce armor. Then `node tools/gen-tally-tasks.mjs`. Test: `tests/tally-tasks.mjs`.

---

## The guards that check your content

- `tests/catalogue-coherence.mjs`: every item has a source AND a use, every effect is live, every skill has a consumer
  (`src/data/catalogue-coherence.js` answers "where does this come from, and who uses it?").
- `tests/content-coherence.mjs`: grounds, bands, Traits, Signatures, abilities, and that every file named on this page exists.
- `tests/ground-pack.mjs`: the packs. `tests/balance-readings.mjs`: which balance measurements are older than the game (a warning).
- `node tools/guards-for.local.mjs --run` runs what your diff touches.

A genuinely new mechanic gets its own home after an architecture check: data in `src/data`, logic in `src/core`, server in an RPC or edge
verb, client in `src/session` and `src/shell`, shipped with its test.

*If a system moved, fix its paragraph here in the same change. A stale map is worse than none.*
