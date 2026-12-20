# Playtest loop

A fresh player who has never seen the game plays a fast-forwarded local copy and says when it would quit. The top fixes are built, and a new player plays the next copy. Tyler asked for it on 2026-12-19.

- The seat: `tools/qa/fastforward/seat.mjs`. The player's brief: `player-brief.md`. Branch: `lane/playtest-loop`.
- It stops when a player gets through the first 2 hours without quitting, after 8 loops, or when the quit minute has not improved for 3 loops.
- One player is one opinion. A quit minute moves by several minutes from player to player with no change in the game, so read the reasons before the numbers.

| Loop | Copy | Quit at | Why | Fixed after it |
|---|---|---|---|---|
| 0 | Live v0.3.26, real time | minute 18 | The first Rat King: no name, no health bar, 90 seconds, less XP than a rat pack, no drop. Next unlock an hour away and nothing to decide | Before this loop: faster first hunt and Leaderboards from Level 1 (v0.3.28) |
