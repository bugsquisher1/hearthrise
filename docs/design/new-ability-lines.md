# What each new ability does

`new-ability-lines.mjs` holds the 53 new abilities' lines in the owner's voice (language guide, section 10, "An ability"): what it does and a tip, in English, Portuguese and Polish, plus the numbers they name (`moreNumbers`). `node docs/design/check-ability-lines.mjs [en|pt|pl]` checks them, and prints them as the player reads them. A reader other than the writer read all of them on 2026-12-24 and their corrections are in.

At the merge that brings `src/data/text/ability.js` (branch `claude/project-thread-m51mlm`, 387502f4c5 or later):

1. `node docs/design/lay-ability-lines.mjs` writes the lines into the three `ability.js` files. They need `arm_javelin`, `arm_grimoire` and `arm_scythe` too.
2. Fold `moreNumbers` into `abilityNumbers` (`src/shell/ability-says.js`), passing `dec`.
3. In IE-SAYS (`tests/iron-entry.mjs`), take the facts of `HOLDS` in `check-ability-lines.mjs`: Chill also for `vsStatus`, Burning by the status's key, a shield for `shellsPm`, healing for `drinksPm` and `feedsPm`.
4. Remove the matching `ability_*` rows from the three `entry.js` files.
5. Sign the lines with `tests/read-receipts.mjs`, then delete these four files.
