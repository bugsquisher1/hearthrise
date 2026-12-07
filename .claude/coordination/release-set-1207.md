# Release set 1207: apply order and edge point

Branch `lane/release-set-1207` (from `origin/main` d105811dfb: production v0.3.3, 1175-1180 applied, hr-accrue `d2ff721d` live),
assembled 2026-12-07 by the backend-architect lane. Order derived by `node tools/release-plan.mjs --strict` (exit 0) from the sidecars.

## Merged, in order

| # | Branch (tip) | Server | Engine / edge |
|---|---|---|---|
| 1 | origin/lane/visual-set-1207 (fdce0cdc69: ground-variety, hud-hierarchy, hunt-atmosphere, ux-glossary) | none | none (client data and renderer only) |
| 2 | origin/lane/camera-light (3e45e3a37c; its hunt-atmosphere commits are item 1's) | none | none |
| 3 | origin/lane/art-gen-2026-12-05 (c154340e49) | none | none: map props are in `map.js`, the edge ships only `*.grid.js`, and no grid moved |
| 4 | origin/lane/ux-reveal (a9a3513de1) | none | none |
| 5 | origin/lane/prep-bar-tally (8f5153ee6e) | 1181-prep-bar-one-rule.sql, 1182-tally-decline-remembered.sql (S-84) | none |
| 6 | origin/lane/ux-next-step (561b726f21) | none | none |
| 7 | origin/lane/ux-first-screen-2 (c71937f85f, on ux-reveal) | none | none |
| 8 | origin/lane/first-minute (d4414862a7) | none | none |
| 9 | origin/lane/house-clarity (abee48822b) | none | none |
| 10 | origin/lane/party-next-choice (e8e78e3762) | none | none |
| 11 | origin/lane/combat-anim-art (e57b237492, contains lane/combat-actions) | none | none (hunt-view and data the edge does not ship) |

Items 6-11 added on the Coordinator's word (a new player starts tomorrow). The art-gen lane is pinned at c154340e49: its later
Manor/Keep home-map commits (dde95f96b4..a9b4c5ed10) are held and in none of the merged branches (`git branch -r --contains dde95f96b4`).
No renumbering: 1181 and 1182 are one and two past main's 1180; items 6-11 add no migration.

## Conflicts and how each was resolved

| File | Resolution |
|---|---|
| `tests/world-core.mjs` G3 mutant | camera-light's anchor (sprites moved past the raised layer, the air layer left in place); both sides re-anchored the same mutant after the hunt-atmosphere merge |
| `src/data/hunt-vfx.js` | union: art-gen's per-damage-type sparks, weapon trail (tank, melee), `crit` and `boss` (scene.js reads both) plus hunt-atmosphere's monster shots and death bursts; `effectIds()` lists all of them |
| `src/data/world/region-kits.js` tower props | union: art-gen's 13 new flue props plus visual-set's `kh_banner_hung` |
| `art/world/vfx/fx_hit_{physical,fire,frost,poison}.*` (add/add) | art-gen's (`import-hit-fx-2026-12-07.mjs`, all eight damage types, drawn `over`); `import-vfx-2026-12-06.mjs` drops its four duplicate rows so one script owns each id (`--check`: 17 sprites match) |
| `assets/world/atlas-{ford,muster,sewer,vfx}.*` | rebuilt by `node tools/world-art/build.mjs --set <s>`; `build.mjs --check` exit 0, 47 sets |
| `src/app/game-modules.js` | `node tests/module-preload.mjs --write` |
| `tests/boot-path.baseline.json` (every merge) | the set's rows kept, then `node tools/build-site.mjs --boot-path-raise "<lane>"`: one row per merged lane |
| `.github/workflows/smoke.yml`, `tests/ci-shape.baseline.json` | first-minute and ux-first-screen-2 each added a step in one place: both kept, then `node tests/ci-shape.mjs --write` (exit 0) |
| `src/data/hunt-vfx.js` (combat-anim-art) | union again: art-gen's sparks, crit and boss plus combat-anim's `skill` trails and `HEAL_FX`/`healFxOf`; `effectIds()` lists every table |
| `src/hunt-view/scene.js` (combat-anim-art) | imports union; one hit-effect rule: ability row, a boss's blow, element, a skill's trail, then crit or role |

## Reds the merges caused, fixed here

| Red | Cause | Fix |
|---|---|---|
| `tests/honor-window.mjs` HP-1 (exit 1) | ux-reveal's Path hides Leaderboards until Mosslight; the fixture hero is under it | the stub serves `showEveryWindow`, as the other window suites do; `--mutate` 11/11 |
| `tests/client-module-size.mjs` MS-1 scene.js 629, launcher-coach.js 607 | combat-anim-art (+30) on the atmosphere/art-gen lines; ux-next-step (+7) | split by job: `scene-pose.js` aimSide/guardPose (S13), `live-scene.js` liveScenes (S5, scene.js still exports liveSceneOf so world-boot's import and its layering entry stand), `coach-rest.js` restsNow/readMs (re-exported by launcher-coach.js); five mutants retargeted to the new files |
| `tests/mutant-anchors.mjs` tally-window "keeps its box" | first-minute added `inBar` to tally-hud.js's quiet rule | anchor follows the line |
| `tests/hunt-carry-race.mjs` R11 (pg17, flaky) | the test's expectation (below) | test-only fix |
| `tests/hunt-screen.mjs` HS-28 [1024x768] (GitHub 47924363660) | first-minute: one held task on this ground is the hunt bar's line and the Tally stands quiet | the fixture holds two tasks, so the folded Tally still reads 4/120 |
| `tests/phone-touch.mjs` PH-37 [844x390] (same run) | first-minute's step strip (76 px) cut the ground's name and its Risk and depth on the phone bar | the strip is a wide bar's (hunt.css phone block); a design point for the first-minute lane |
| `tests/say-why.mjs` SW-1 (same run) | first-hunt.js's take and Enter for a new hero drop their refusals | QUIET rows with why (a refusal lands the hero in town on the coach's card, whose Enter speaks); `--mutate` 10/10. A design point: the first hunt's refusal shows no words of its own |
| `levers.mjs --check` (same run) | glossary.js and hunt-motion.js numbers unclaimed | NOT_LEVERS (display), `levers.json` by `--write`, `--selftest` 24/24 |
| `tests/comment-ratio-ratchet.mjs` CR-1 canvas-backend, world-boot | atmosphere/camera-light and party-next-choice comments | three comments folded onto their code lines |

## S-84 check (13-security-list.md row S-84 against the landed 1182)

1. The card upsert in `hr_tally_ask_party` updates only `where a.declined_at is null` (a No in flight is never written over). Present.
2. `hr_tally_take` restated: a take for another hero (`not p_wait`) re-reads the No under that hero's lock and answers `declined`;
   `hr_tally_ask_party` continues past `declined` without asking. Present.
3. The party hop: the sweep deletes a tombstone only at 24 hours, the skip and the take's re-read are not party-scoped, and the upsert
   never re-points a tombstone. Present.
Grants: the three restated helpers (`hr_tally_take`, `hr_tally_ask_party`, `hr_tally_party_view`) are revoked from every client and
engine role; `hr_tally_ask_answer` is `authenticated` only (as 1177).

## Production apply order (one file per `node tools/apply-migration.mjs` call)

1. `supabase/migrations/1181-prep-bar-one-rule.sql` (pins 1180's `hr_hunt_settings_view` image 210fd297 and 1179's projector c8ab2748, both live)
2. `supabase/migrations/1182-tally-decline-remembered.sql` (restates 1177's four images, live)

## Edge point

None. `node tools/pack-edge.mjs --hash` on this branch, re-measured after items 6-11 (exit 0):
- hr-accrue `d2ff721d132b8cd8bbb094abe5cc5006e120d082669d056f65237d7e4e3bff8e` (equal to the live payload: no deploy is needed;
  a deploy would be a no-op)
- bug-report-bridge `33ffcdc01151a90db9020abbb52fcf19e097fe365f4fcc286b7f3d273ca74b0d`

Both files are "either" (EDGE: none), so the release-plan's "edge first" line places nothing. engine-parity was not re-pinned (no
engine or edge-shipped data moved).

## Test fix carried here

`tests/hunt-carry-race.mjs` R11: `hr_hunt_restock` stores only a landed answer under its key (a refusal stores none, the house rule in
1129-terms-at-start.sql), so the replay of a key refused the round before may land. R11 called that a defect and left it out of the
book; it now books it as the key's one move (its qty checked). At-most-once is still proven by the book (packed equals the landed keys)
and R3's ONE KEY MOVED TWICE mutant. No server body changed.

After the apply: `live-hash-drift --live --write` (Coordinator only), each sidecar flipped with `node tools/migration-note.mjs applied`,
then the client push.
