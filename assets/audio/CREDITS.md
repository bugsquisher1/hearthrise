# Hearthrise audio: sources and licence

Every sound in `assets/audio/` was made for Hearthrise from code, with no recorded samples and no third-party audio.

| Files | Source | Licence |
|---|---|---|
| `sfx/*.mp3` (14 effects: click, buy, sell, loot, rare, find, levelup, hit, crit, kill with its versions kill-2 and kill-3, death, boss, work, refuse) | Synthesised by `tools/audio/make-sfx.mjs` (square, triangle, sine and noise voices, envelopes, a low-pass and an echo), encoded by ffmpeg (LAME); crit, kill, death and work by Windows' own mp3 encoder from the same recipe's `--wav-only` | CC0 1.0, public domain dedication. Free for any use, commercial included, no credit needed |

To change a sound, edit its recipe in `tools/audio/make-sfx.mjs` and run `node tools/audio/make-sfx.mjs` (needs ffmpeg). The build is byte-stable with one encoder: the same recipe makes the same file.

A sound added later from another source gets its own row here: the file, the author, the source URL, the licence and the credit line it asks for. Only CC0 or CC-BY (credit added to the game's credits) is allowed, and nothing bought without the owner's approval.
