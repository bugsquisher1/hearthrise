# Handoff: the monster art sweep, and the Icehouse and Slake grounds (Dec 26, about 12:20 AM Central)

Branch `claude/project-thread-cbqaz2`. Client only: pictures and small drawing files, no engine, no server file.

## What Tyler said
- Dec 25: "All of it is amazing protect this art style direction!" Tyler wants more variety in bodies: spectral, swarms as one, mounted, wide and low, mutated animals, possessed objects, serpents, small and deadly, many heads, parasites, living structures. Names and fights stay; an idea that needs a new name or fight goes to Tyler first. No tails on the Rat King.
- Dec 25: "i wish you'd stop using teh old UI". Every clip or picture for Tyler shows the new UI, and video of a real hunt beats stills.
- Dec 26: every hunting ground up to and including the Slake redrawn at or before noon Dec 26. The Thicket is the standard: known at once with the interface hidden, dark edges, a calm readable floor where the party fights.
- On the Tanyards and Ash Gardens monsters: "The monster designs are interesting"; "The dark creatures against the pale ground provide excellent contrast". Nothing there asks for a monster to change. It is not a yes to a release.

## Done
- Sixteen grounds' monsters are in the Dec 26 noon release (Lord Krell keeps the old drawing).
- Ash Gardens `7495a0631c` and Tanyards `8a2cf29508`: finished, tests as on their base, videos shown to Tyler. They wait for their redrawn grounds. Outlines fit today's floors (brightness 0.239 and 0.043); if a floor changes much, set the outlines again.

## Unfinished
1. **Lime Kilns monsters (WIP commit `6dcaf43195`, merged here).** All five are drawn, laid and looked at frame by frame, faces included. `tests/world-assets.mjs` is RED with 19 findings, all one cause: the outlines need 3 to 1 against the floor (0.077) and read 1.0 to 2.3. Add or raise `rim` on the five rows of `tools/world-art/first-grounds-picks-2026-12-25.mjs`, or settle the new floor first. No new drawings needed. Then a hunt video, then show Tyler. Not in any release.
2. **The Icehouse ground: planned, nothing painted.** Drawing jobs are written and NOT run: `art/world-src/gen-2026-12-26-ice` (`round.json`, `sheet.json`).
3. **The Slake ground: planned, nothing painted.** Jobs written and NOT run: `art/world-src/gen-2026-12-26-slake`.

## Plan for the two grounds
Build on `732d771f86` (branch `claude/project-thread-py05ie`: the noon set plus the ground painter's newest parts). Settings go in `src/data/world/open-grounds.js`, the border sheet through `tools/world-art/wood-ground.mjs`. Walk grid and `blocks` untouched, solid props only on cells already blocked, nothing inside the calm boxes, every spawn inside one. Add each ground to `tests/town-ground.mjs`. Room: 0.4 MB a ground, monsters included, about 850 bytes left in the first download. One commit a ground.
- **Icehouse:** a frozen river at dusk. Border: dark firs under snow. Floor: the painter's `sand` texture in dusk snow colors (`#3a4652` in the middle, lighter drifts at the edges). River: the `rock` texture in ice colors reads as cracked ice. The yard: sawdust. Landmarks: soldiers frozen in blocks of ice, the ice house, a lifting crane over a sawn hole, a boat locked in the ice.
- **Slake:** a copper-green mudflat among dead straw-gold reeds. Floor: the `sand` texture in gray-brown silt. Most of today's scattered stains and shields should go. Landmarks: the broken barge (keep it), green pikes in a row, a toppled bronze king, a mud digger's hut on stilts.
- Today both floors read 0.022, so brighter floors need stronger outlines on their nine monsters (most rings are 0.166 to 0.24). `floorsOf` in `tests/world-assets.mjs` reads the sheet's one flat color on a painted ground (0.089), not the painted floor: it has to read the painter's own ground, or both grounds fail it. Hask's Ford will meet the same thing.

## How a monster is drawn
1. Drawings come from the second drawing account's monthly plan only, never bought credits. No key is in the repo, and none is ever printed or saved. The first account is for the Christmas skins. Read the count before each batch: 1,051 left at the last read; stop at 300.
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

## Not started
- Monsters: Sallow Moss, Charwood, Cobalt Delvings, Gallowgate; the closed grounds (Saltings, Carter's Rest, Ox Road, Wyvern Roost, Catacombs); Lord Krell.
- Light from the wrong side on seven monsters; 41 abilities that share eight pictures; the Tail Lash name (needs an engine deploy, because the Rat King has no tail now).
- Heroes and outfits, windows, the map.
