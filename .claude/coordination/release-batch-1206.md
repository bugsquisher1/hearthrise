# Release batch 1206: apply order and edge point

Branch `lane/release-batch-1206` (from `origin/main` b0dfbb9c1e), assembled 2026-12-07 by the backend-architect lane.
Derived by `node tools/release-plan.mjs --strict` (exit 0) from the sidecars; proven by `node tests/schema-drift.mjs --full`
(exit 0: 1014 files replayed from zero, second apply byte-identical on the 6-file staged tail).

## Merged, in order

| # | Branch | Server | Engine / edge |
|---|---|---|---|
| 1 | origin/lane/sec-tally | 1177-tally-party.sql (S-82, GO-with-changes landed) | none |
| 2 | origin/lane/restock-ammo-fix (contains sec-restock) | 1176-hunt-restock-storage.sql (S-81, GO) | none |
| 3 | origin/lane/sec-hunt-equip | 1175-hunt-equip.sql (S-83, was S-81; GO) | none |
| 4 | origin/lane/house-names | 1178-house-names.generated.sql (gen-unlock-offers) | src/data names (bundle moves) |
| 5 | origin/lane/challenge-hold | none | src/data/hunt-roles.js, talents.js (bundle moves) |
| 6 | origin/lane/teach-first-hunt | 1180-starter-bar-usable.sql | none of its own |
| 7 | origin/lane/slot-edit-dup | 1179-saved-bar-untouched.sql | src/core/hunt/conditions.js placeBar (bundle moves) |
| 8 | origin/lane/movement-dials (7512f70f14 LANE DONE; contains lane/engine-movement) | none | src/core/hunt movement.js, roles.js, pull-cycle.js; src/data grounds, danger, monster-roles (bundle moves) |

Item 8 merged on the Coordinator's word once its LANE DONE was pushed. Its scene.js / canvas-backend.js comment compressions were
dropped (main's scene.js / scene-read.js split already meets the size cap). engine-parity re-pinned on the assembled tree: only
muster-steps-4 moved (185 kills with Challenge 10 s and the movement rules together), cause written in tests/hunt-core/engine-parity.mjs.

## Renumbering (all were 1175 except restock's 1176)

| Written as | Now | How |
|---|---|---|
| 1175-hunt-equip.sql | 1175-hunt-equip.sql | kept: 1176 restock was reviewed over it |
| 1176-hunt-restock-storage.sql | 1176-hunt-restock-storage.sql | kept |
| 1175-tally-party.sql | 1177-tally-party.sql | `new-migration --renumber`; its retry and §4 marker checks read `TALLY-PARTY (1177` |
| 1175-house-names.generated.sql | 1178-house-names.generated.sql | `--renumber`; the generator finds its newest file by apply order (`--check` exit 0) |
| 1175-saved-bar-untouched.sql | 1179-saved-bar-untouched.sql | `--renumber`; pins hr_hunt_settings_view on 1125's image, so it splices first |
| 1175-starter-bar-usable.sql | 1180-starter-bar-usable.sql | `--renumber --no-repin` (its NAME-4 sibling stops the replay as it stood); then RESTATED WHOLE (below) |

1180 now restates `hr_hunt_settings_view` whole instead of a third anchored splice (tests/patch-chain-guard.mjs PATCH-1: the view's
chain was already 2 deep). The body is the replayed chain end, so the function runs byte for byte what the splice produced: §0 pins
1179's image `d359af77df1b641b85bf6f5a07e4869c` (or its own `210fd297a556f6d03ee7ec70f7b1c59b` on a retry), §4a asserts it landed
on `210fd297...` and that PUBLIC, anon, authenticated, hr_engine and hr_tick cannot execute it.

## Server edits made while assembling (each from a red on GitHub run 47749968858)

- 1176 §7(d) (self-check only, no function body): `pg_sleep(0.25)` never returned under utc-midnight-replay's read-counted clock, so all
  five UTC jobs timed out at 35 min. It now measures the statement's own run and holds the landing past it; the control arm replays
  all 1014 files, `hunt-restock-storage --mutate` 23/23. Noted on S-81.
- 1179 §1b: the same saved-bar rule in `hr_hunt_preset_project` (the Hunt prep builder's mirror of the view, pinned on 1150's image),
  §4(d) holds the two equal. Without it hunt-preset-read HPR-2 was red: the builder filled a saved bar with the role's moves.
- Not changed, named: the mirror's starter-bar literal predates 1120/1125 (no `d_drink_own`, no Level store food), so an untouched
  bar already reads differently through the builder than the envelope. HPR-2 compares a saved bar only. Pre-existing on main.

## Production apply order (one file per `node tools/apply-migration.mjs` call)

1. `supabase/migrations/1175-hunt-equip.sql`
2. `supabase/migrations/1176-hunt-restock-storage.sql`
3. `supabase/migrations/1177-tally-party.sql`
4. `supabase/migrations/1178-house-names.generated.sql`
5. `supabase/migrations/1179-saved-bar-untouched.sql`
6. **EDGE DEPLOY** `node tools/deploy-edge.local.mjs --deploy` (hr-accrue; expected live `payload_sha256` = `pack-edge --hash` below)
7. `supabase/migrations/1180-starter-bar-usable.sql`

Edge point: right after 1179 (its note: the engine's placeBar rule deploys after the view's). Every other file is "either"
(EDGE: none). 1180 may also go before the deploy; the plan keeps replay order.

Edge pack on this branch (`node tools/pack-edge.mjs --hash`, exit 0):
- hr-accrue `d2ff721d132b8cd8bbb094abe5cc5006e120d082669d056f65237d7e4e3bff8e` (with movement-dials)
- bug-report-bridge `33ffcdc01151a90db9020abbb52fcf19e097fe365f4fcc286b7f3d273ca74b0d`

After the apply: `live-hash-drift --live --write` (Coordinator-only; this lane did not touch the baseline), each sidecar flipped with
`node tools/migration-note.mjs applied <file> "<evidence>"`, then the client push.
