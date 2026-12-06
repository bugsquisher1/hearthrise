# Combat movement QA, 2026-12-06 (origin/main 8affe6ff2b, read-only)

Method. (1) The one engine, headless: `tests/hunt-core/fixtures/play-ground.mjs` run() (the settle's accrueHunt, 100 s windows, 10 min each), every track step and blow collected and scanned by `combat-movement-2026-12-06/mv-trace.mjs.txt` (`node mv-trace.mjs <root> [scenario] [fromMs:toMs dump]`). Scenarios: Millrace Sewer L8 solo tank / ranger / mage / healer; Meadowbrook Thicket L12 solo ranger and party (tank, healer, ranger, mage); Mosslight Glade L24 party (tank, melee_dps, ranger, mage) and L26 solo mage. (2) The real client: `tools/qa/local-world.mjs` openWorld driver, fresh hero (club, ranger, healer) in Mill Cellar, 48 frames ~250-330 ms apart, contact sheets in `combat-movement-2026-12-06/`. A fresh hero cannot enter Sewer or the open grounds, so the browser frames are Cellar only; the engine trace covers the rest (the live view runs the same engine).

## Counts per 10 min of hunting (engine)

| scenario | steps | blows | ping-pong A-B-A <1.5 s | out-2-and-back <3 s | ranged blow from adjacent tile | ranged steps INTO melee | blows landed mid-step walking away | heroes sharing a tile (s) | teleports |
|---|---|---|---|---|---|---|---|---|---|
| sewer tank | 282 | 1036 | 0 | 0 | - | - | 4 | 0 | 0 |
| sewer ranger | 3828 | 721 | 106 | 49 | 247 | 9 | 349 | 0 | 0 |
| sewer mage | 3796 | 669 | 49 | 17 | 190 | 6 | 281 | 0 | 0 |
| sewer healer | 4345 | 822 | 49 | 21 | 261 | 5 | 287 | 0 | 0 |
| thicket ranger | 3119 | 412 | 52 | 20 | 103 | 11 | 231 | 0 | 0 |
| thicket party | 5477 | 606 | 87 | 29 | 0 | 0 | 87 | 0 | 0 |
| glade party | 4705 | 808 | 32 | 15 | 0 | 0 | 37 | 24.5 | 0 |
| glade mage | 3657 | 457 | 60 | 32 | 113 | 1 | 233 | 0 | 0 |

(blows include monsters' blows; "walking away" = the dealer's current step points away from its target.)

## Ranked list

1. **P2, engine: a solo shooter shuttles back and forth past the monster.** Sewer healer L8, offset from 1792324866000: hero runs (10,2)->(4,2) along row 2, the monster chasing on row 3 one tile behind, then turns at the wall and runs (4,2)->(10,2) straight back past it, every ~3 s, for minutes. Ranger, mage and the Thicket/Glade solos do the same in shorter runs (out-and-back 17-49 per 10 min, A-B-A 49-106). Cause: `src/core/hunt/roles.js` keepDistance, retreat branch: no aiMs gate (re-aims every 100 ms sub-step), "away from the pack mean" with KITE.awayMin, so a dead end flips the best tile to the far side, through the chaser. Route: Systems Engineer (roles.js) after the scene.js lane.
2. **P2, engine + view: shots fired while walking away, drawn with the hero's back to the target and no attack clip.** 35-55% of a solo ranged hero's blows land mid-step on a step pointing away from the target (sewer ranger 349 of its blows; thicket ranger 231). Engine attacks while stepping; `src/hunt-view/scene.js` (~L360) faces a MOVING unit along its walk heading and asks swingAt only when `!p.moving`, so the projectile leaves from the hero's back with no draw. Frames: ranger-cellar-0/1. Route: view half to the scene.js owner (face the target and play the swing clip when a blow lands mid-step), engine half (stop-to-shoot or not) to Game Designer.
3. **P2, engine: a ranged hero steps INTO melee with its own target.** 1-11 per 10 min solo, e.g. sewer ranger `8,11->8,10` toward u5 at (8,9) (d 2->1) at offset 2600 of 1792324803000 right after its pull: it walked forward-back-forward (8,10)(8,11)(8,10) into the charging pack. 26-34% of all solo shooter blows come from an adjacent tile; part is the 12-targets 8.9.1 "held by a pinning role" rule, the step-in is not. Frames: healer-cellar-1 and ranger-cellar-1 show the hero inside the rats the whole time. Cause: roles.js rangedPos/keepDistance flip (same oscillation as #1). Route: Systems Engineer; the "how much melee is right for a solo caster" half to Game Designer.
4. **P2, engine: the melee DPS stands on the tank's tile.** Glade party: u15 melee_dps and u1 tank both on (11,7) for seconds (24.5 s per 10 min), drawn as one stacked sprite. Repro: glade-party dump 1792324855000:1792324861000, single-file corridor, dps walks to the only tile beside the mark, which the tank holds. Cause: roles.js closeIn `beside()` -> movement.js `standable` refuses only CLAIMED spots, not a tile another hero stands on, and tankPos clears the tank's spot when he walks out. Route: Systems Engineer.
5. **P3, engine: party followers back up 1-2 tiles at the pull and walk back.** Thicket party, offset from 1792324822000: healer 48,5 -> 47,5 -> 46,5 -> 47,5 -> 48,5 -> 49,5 around the pull at 3700; out-and-back 15-29 per 10 min in both parties. Cause: hand-off from followTrail (trail slot) to rangedPos (spot) re-aims both ways. Route: Systems Engineer.
6. **P3, view: a restart slides units in a straight line, ~16 tiles/s, through walls.** `src/hunt-view/timeline.js` rebase: dur = max(250, dist * EASE_MS_PER_TILE 60), one step straight to the true tile, walk-animated. Ranger frames 2750 -> 3000 ms show the whole scene jumping several tiles in one frame; I could not tell a rebase from a camera snap without a page-side position hook (none is exposed). Route: scene/timeline owner; needs a debug read of live-link `stats.reseeds` to confirm.
7. **P3, view: S12 stand-aside moves monsters with no engine step.** scene.js (~L494): a monster within half a tile of straight above/below a hero is drawn 0.4 tile sideways, weighted by distance, so a monster walking vertically past a hero swerves out and back; facing is computed before the shift, so a monster swinging from straight above faces down at empty floor beside the hero. Visible in healer-cellar-1 (lower rat offset right). Route: the lane that owns scene.js now.
8. **P4, view: server-track fallback rolls every step in a fixed 312 ms.** timeline.js `cur.dur || cfg.tileMs`: steps from `body.hunt_track` (character-session.js L231) carry no `dur`, so a 2400-speed monster (417 ms a tile) or any diagonal (442 ms) rushes then stops each tile. Only when the live engine is not drawing. Route: scene/timeline owner.
9. **P4, engine: tank zigzag on a straight approach.** Thicket party 49,5 -> 50,4 -> 51,5 (one sample). A* tie-break. Route: Systems Engineer, low.
10. **P4, engine: melee monsters stand 2-3 s off their target** (2-4 per 10 min, solo shooters only) while the shooter is held by another monster; queue ring by design, looks idle. No action unless Designer wants it.

Not found (looked for, zero in every scenario): track teleports (a step over one tile), a melee hero stepping away from a live target it just hit, a monster stepping away from its target.

Could not rule out: client-only effects on live (rebase frequency, camera snaps) without a page-side unit-position hook; Sewer and open grounds were not played in the browser (fresh hero locked out); no party in the browser.
