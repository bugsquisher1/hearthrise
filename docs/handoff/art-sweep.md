# Handoff: the art sweep (Dec 31, about 1 AM Central)

Branch `claude/project-thread-cbqaz2`, joined with `claude/v0360-finish` b584de4305. Major features are paused for the code cleanup (Tyler, Dec 31), so this stops here.

## What Tyler said
- Dec 25: "All of it is amazing protect this art style direction!" Names and fights stay. No tails on the Rat King.
- Dec 25: "i wish you'd stop using teh old UI". Every picture or clip for Tyler shows the new UI, and video of a real hunt beats stills.
- Dec 30, starting heroes: "if we add that don't remove the original just add the fatter one"; "legacy stuff like that is good to keep too"; "If we have a lot of generations we need female versions".
- Dec 30, 11:01 PM: "Yes, draw all four" (the other four women in the female knight's style).

## Finished, waiting for one answer from Tyler
**Do the six looks and the man or woman pick join the next release?** Both were shown with pictures. Nothing goes in before a yes.
- **Six free Outfits any hero can wear:** Veteran's Plate, Shieldmaiden's Plate, Wolfmane Furs, Wayfarer's Leathers, Stargazer's Robe, Wildwood Robe (hero sets `wardrobe19` to `wardrobe24`). Every original stays and stays the default. Dyes, weapon glow, town work and Portuguese and Polish names are in.
- **The pick** at Create Hero and Recruit Heroes: `STARTER_LOOKS` in `src/data/hunt-outfits.js`, sent once by `src/session/start-look.js` as the free `hr_outfit_set`. No new server code.
- **Server file `3960-knight-looks-outfits-catalogue.generated.sql`**, STAGED: six rows in `hr_outfits`. It can go before or after the engine.
- To leave the pick out and keep the looks: empty `STARTER_LOOKS`. H-C12 in `tests/hero-creation.mjs` holds the list and says what changed.

## Tests on this work (Dec 31)
- 134 tests and checks near the changes: all pass. `phone-touch`, `early-iron` and `hunts-iron` ran out of time on a busy machine and passed on a second run on 012bdbb61c, as did `tower-window` and `world-assets`.
- GitHub run 52915847857 on a3c16364e8: 20 of 21 pass. The red, `world-assets`, was the six looks' records without a drawing id, fixed in 012bdbb61c.
- Every `--check` line of `smoke.yml` passes. NOT run: the full GitHub release run, and most mutation proofs.

## Stopped halfway: the woman with javelins
Not in the game. Her standing picture and eight sides are drawn and cleaned (`art/world-src/gen-2026-12-31-women`: `still_javelin.py`, `sides_javelin.py`, `moves/javelin/rot`), and her movements are written in `moves.json`. To finish: `node moves.mjs javelin clips` on the PC (about 48 drawings), then a row in `import-heroes-2026-12-31.mjs`. Her name, dyes and picker place are kept as a patch in the project files (`art-sweep/dec31/javelin-woman`). `tests/hero-creation.mjs` H-C12 must then allow the Wolf Pelt, a weapon's own look that no other weapon wears.

## Drawings
Second account's monthly plan only, never bought credits: 238 of 10,000 left, 100 kept back. A refill is guessed for January 25. No key is in the repo, and none is ever printed or saved. Prices: small still 5, eight sides 1, one movement on one side 2, a hero about 65.

## Next, when art resumes
- Monsters at Level 118 to 168: Sallow Moss, Charwood, Cobalt Delvings, Gallowgate. Six finished stills are on `claude/project-thread-i4ll77` fb91980883.
- The closed grounds: Saltings, Carter's Rest, Ox Road, Wyvern Roost, Catacombs.
- The four men redrawn beside their originals, after the refill.

## Which draft art is still needed (for the archive)
Measured on Dec 31 by logging every file the tools and tests open. `art/world-src` holds 157,357 files, 282 MB.
- **The game and its picture sheets need none of it.** `build.mjs` makes every sheet in `assets/world` from `art/world`, and the site is built from `assets`. **`art/world` must stay.**
- **The release tests open 19,486 files (27 MB).** Nearly all are for one check, `import-clips.mjs --check`; the rest are for `pixel-icons`, `home-tiers`, `world-assets`, `farm-house-art`, `tower-chest-icons`, `tower-window-art` and `import-mounts`. Take these out and those checks go red.
- **The art tools open 43,542 more (86 MB)**, only when somebody draws an existing picture again. Keep them wherever the archive goes. Among them: the town's own drawing scripts (`gen-2026-12-25-town`), every drawing script, and the woman with javelins.
- **94,329 files (169 MB) are opened by nothing.** Safe to archive.
- The three lists are in the project files, `art-sweep/dec31/art-source-needed`.
- **Don't rebuild `art/world` from the drafts.** Running the old import tools again changed at least 342 finished pictures, because later hand fixes were made on `art/world` itself.

## How a hero look is made
`tools/world-art/import-heroes-2026-12-31.mjs <id>` (which frames, what was put right by hand), then `outfit-masks.mjs` and `women-weapons.mjs`, `build.mjs --set` for the set, its `-masks` and its `-weapons`, then `hunt-outfits.js`, `outfits.js`, `atlas-sets.js`, `hunt-motion.js` STANCE, `town/work-bodies.js`, both translations, `tools/gen-outfits.mjs` and `tests/restore-census.mjs`. A body is 44 px tall at most. Look at every frame, then at real size on Create Hero. Never run `outfit-masks.mjs` with no name.

## How a monster is drawn
1. Drawings come from the second drawing account's monthly plan only, never bought credits. No key is in the repo, and none is ever printed or saved. The first account is for the Christmas skins. Read the count before each batch: 238 left on Dec 31; stop at 100.
2. In `art/world-src/gen-2026-12-25-icons`: `bosses.mjs` or `icons-batch.mjs` for stills, `moves.json`, then `moves.mjs <who> rot` and `clips`. Walk, strike and fall on five sides, the west mirrored. About 13 to 20 drawings a monster, 32 to 36 a leader. A canvas over 88 px costs double. "Lime" is drawn as the color: say "white chalk".
3. A row in `tools/world-art/first-grounds-picks-2026-12-25.mjs`, then `import-first-grounds-2026-12-25.mjs --id <id>`, `build.mjs --set <set>`, `anim-audit.mjs --check`. `newest: true` lays the highest take. It prints CUT AT THE FRAME when a clip is cut: pick other frames.
4. Look at EVERY frame. Fix with `turn`, `swap`, `mirror`, `takes`, not redraws.
5. Drop the monster's old rows from `strike-lays.mjs` and `clip-picks-2026-12-24.mjs`, and add it to the GONE list in `hunt-clips.mjs`. `tests/strike-lays.mjs --selftest` now plants on `body_taker` and names `dead_collier` (Charwood): move it again when Charwood is redrawn.
6. Faces: `heads/picks/<creature id>.png`, then `import-heads-2026-12-25.mjs`. Never recompress those files.
7. Outlines: dark floor `rim: [2 or 3, 4 to 7]`; light floor no rim, or `[-1]`, `[-2]`. `tests/world-assets.mjs` takes 6 minutes; touch no picture while it runs.
8. Sizes: regular monsters keep today's scale, leaders 60 to 84 px tall, bosses 80 to 96.

## Filming on the new UI
`?ui=iron` breaks the test sign-in. Sign in on the old UI, set localStorage `hr-ui-skin` to `iron`, reload, press "Play <hero>". Give heroes gear of the ground's Level. A leader stands in the last room, 4 to 5 minutes in.

Helper scripts are in `art/world-src/handoff-tools`: `mapview.mjs` (a whole map as the game lays it, with the floor's brightness), `film-lead.mjs`, `stress-iron.mjs`, `allclips.py`, `raw.py`, `rimfind.mjs`, `ring.mjs`, `used.mjs`, `stale.py`, `ox2.py`. They are scratch tools with paths of the old machine in them: change the paths first.
