# What each new ability does, in one or two sentences

`new-ability-lines.json` holds [English, Portuguese, Polish] for 44 abilities (the late abilities, Javelin and Shield, Grimoire). A reader other than the writer read all of them on 2026-12-24 and their corrections are in.

At the merge with `claude/rares-multi-select`, which brings `src/data/text/ability.js`:

1. `node docs/design/lay-ability-lines.mjs .` writes the rows into the three `ability.js` files.
2. Remove the matching `ability_*` rows from the three `entry.js` files, as the ability-lines commit did.
3. In IE-SAYS (`tests/iron-entry.mjs`), the fact behind "Chill" must also accept `vsStatus.status === 'chill'`: Rime Strike hits Chilled enemies harder.
4. Sign the lines with `tests/read-receipts.mjs`, then delete these three files.

Also at that merge: `tests/pixel-icons.mjs` is red for every new weapon icon until someone opens the picture and runs `node tests/pixel-icons.mjs --looked <id>=<kind>` (a javelin or grimoire: the kind is its discipline).
