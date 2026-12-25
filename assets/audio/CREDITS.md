# Hearthrise audio: sources and licence

Every sound in `assets/audio/` was made for Hearthrise from code, with no recorded samples and no third-party audio.

| Files | Source | Licence |
|---|---|---|
| `sfx/*.mp3` (the effects: click, buy, sell, loot, rare, find, levelup, hit, crit, kill with its versions kill-2 and kill-3, death, boss, work, refuse; and three versions each of a blow taken and the weapons' blows: hurt, hurt-2, hurt-3, hit-blade, hit-blade-2, hit-blade-3, hit-axe, hit-axe-2, hit-axe-3, hit-blunt, hit-blunt-2, hit-blunt-3, hit-fist, hit-fist-2, hit-fist-3, hit-arrow, hit-arrow-2, hit-arrow-3, hit-magic, hit-magic-2, hit-magic-3, hit-fire, hit-fire-2, hit-fire-3, hit-frost, hit-frost-2, hit-frost-3, hit-poison, hit-poison-2, hit-poison-3) | Synthesised by `tools/audio/make-sfx.mjs` (square, triangle, sine and noise voices, envelopes, a low-pass and an echo), encoded by ffmpeg (LAME); crit, kill and work by Windows' own mp3 encoder from the same recipe's `--wav-only` | CC0 1.0, public domain dedication. Free for any use, commercial included, no credit needed |
| `ambience/*.mp3` (15 loops: wind, wind-low, hollow, leaves, brook, drips, fire, furnace, birds, crickets, marsh, bubbles, picks, timber, ice) | Synthesised by `tools/audio/make-ambience.mjs` (filtered noise, short tones and echoes, laid on a circle so the loop has no seam), encoded by ffmpeg (LAME) | CC0 1.0, as above |

To change a sound, edit its recipe in `tools/audio/make-sfx.mjs` and run `node tools/audio/make-sfx.mjs` (needs ffmpeg); a place's background sound is `tools/audio/make-ambience.mjs`, and which loops a place mixes is `src/data/ambience.js`. The build is byte-stable with one encoder: the same recipe makes the same file.

A sound added later from another source gets its own row here: the file, the author, the source URL, the licence and the credit line it asks for. Only CC0 or CC-BY (credit added to the game's credits) is allowed, and nothing bought without the owner's approval.
