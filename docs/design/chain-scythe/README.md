# Chain Scythe: concept drawings (2026-12-24)

Concept only: no game code reads this folder. The Chain Scythe is a melee support weapon that pulls enemies to the hero. It follows the Grimoire.

- `looks.mjs` draws the hero poses, the thrown blade and the 32 px icons (Iron, Steel, Mithril, Rune) on the world palette; `kit2.mjs`, `lib.mjs` and `pal.mjs` are its helpers, and the other scripts make the sheets and the fight picture. The scripts were written for a scratch folder: paths are relative and may need a look before a run.
- `concept/` holds the pictures. The Hooded Reaper (`gleaner`) is the recommended look.
- In a hunt, the blade leaves the pole on its chain and hooks the target from behind.

## Abilities (design; numbers come from test hunts)

| Slot | First | Late half of the pair |
|---|---|---|
| Counter | Reap: drags up to 3 enemies to the hero, archers and casters first, then the farthest. Stops a boss that calls in help | none |
| Primary | Long Cut: a heavy hit on one enemy up to 3 tiles away | Level 25, Far Hook: hits softer from up to 5 tiles, hooks the hero to that enemy and stuns it for 1 second (never a boss) |
| Area | Full Circle: hits everything close, harder on enemies just pulled | Level 35, Harvest Ring: a weaker sweep; each enemy hit takes 1s off Reap |
| Control | Shackle: chains two enemies, and part of the damage to one also hits the other | Level 50, Tangle: enemies caught by the next Reap lose their next attack |
| Recovery | Gather In: heals the party for each enemy caught in the next swing | Level 60, Last Sheaf: gives the party a small shield instead |

Bosses and Brutes are never moved. A pull needs a clear line, takes only monsters already in the fight, and never leaves their area.
