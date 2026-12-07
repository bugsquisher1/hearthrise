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

No renumbering: 1181 and 1182 are one and two past main's 1180.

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
| `.github/workflows/smoke.yml`, `tests/ci-shape.baseline.json` (auto-merged) | `node tests/ci-shape.mjs` exit 0 on the merged tree |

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

None. `node tools/pack-edge.mjs --hash` on this branch (exit 0):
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
