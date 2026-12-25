# Restore runbook — production is gone at 3am

**Owner:** Reliability Engineer.

> **Status, 2026-12-24.** Start at section A. Backups: 7 daily, all complete, newest 20 h old, so a restore loses up to a
> day of play (point-in-time restore is off). **Proven:** production's rows can be read out, loaded into a database built
> from this repository and served to a player (`tools/restore-drill.local.mjs`, on production's rows 2026-11-14; its
> `--selftest` on a stand-in 2026-12-24, 17.6 s, every proof green). The site's rollback has a dry run that names the right
> target. **Not proven:** opening a Supabase backup (one dashboard click and about $0.06, section 9), and a rollback with
> `--go`. Numbered sections below keep the date they were measured on; where one disagrees with this box or section A, this wins.

**Why this exists.** Today the database losing everything is survivable: every player's
browser holds a copy of their save and `game_saves` is a cache of it. **After cutover that
stops being true.** `player_state` / `player_skills` / `player_inventory` /
`player_ledger` become the sole record of every player's progression, there is no client
copy by design (CLAUDE.md, "Server authority"), and a repo rebuild returns all of them
**empty**. From that moment the only thing standing between a bad day and every player
losing everything is a backup that nobody has ever restored.

---

## A. A bad day, in order

Work from the newest checkout of `main` on the Coordinator's PC. Take one step at a time and check it before the next.

### A1. What is broken?

| Look at | It means |
|---|---|
| `https://hearthrise.net/play.html` does not open | The site. Check [GitHub's status](https://www.githubstatus.com), then the last run of the `pages` workflow |
| The site opens and nobody can sign in, or every hero says "Reconnecting" | The server. Check [Supabase's status](https://status.supabase.com), then the project's page in its dashboard |
| Everything opens, and one thing is wrong since the last release | The release. Go to A3 |
| Hunts freeze or lag for everyone | The hunt engine is full. `node tools/hunt-health.local.mjs`, then A5 |
| Items, gold or heroes are gone or wrong for many players | Data. Go to A4 before anything else changes |

### A2. Tell the players

```bash
node tools/site-status.mjs set outage --for 60        # or: set deploy --in 0 --for 30
git add status.json && git commit -m "notice: outage" && git push origin main
gh workflow run pages.yml --ref main -f emergency_reason="outage notice for players"
```

Open pages read it within 3 minutes of the site serving it. It ends by itself (6 h at most). `node tools/site-status.mjs clear`,
committed and deployed the same way, ends it early. If the site itself is down, post in Discord.

### A3. Undo a release

1. `node tools/rollback.local.mjs` is a dry run. It names the newest release and what each part goes back to.
2. Run only the part that broke, in this order: `client --go`, then `edge --go`, then `functions --go`. Section R says what each does.
3. If the save rounds are on (A5), run `select public.hr_tick_rounds(0, 0);` before `edge --go`.
4. Reload the game, start a hunt, reload again. Then fix forward: the next push to `main` serves the bad release again.

**A release that dropped or reshaped tables** cannot be undone with step 2: the old functions would read tables that are gone. It needs a copy
taken before it, and then it is one command. `tools/step-back.local.mjs` does both; without `--go` each command only says what it would do.

*Before the release's first server file:*

```bash
node tools/deploy-edge.local.mjs --pack <the live engine's hash>        # dry run: the old engine is kept on this PC and can go back
node tools/step-back.local.mjs keep --release vX.Y.Z --from <live main> --to <release sha> --go
```

`--release` is the version as `vX.Y.Z`: `ship-release --try-back` reads the copy before the first server file and refuses without one of that name.

Then the server files, the engine and the site, as always. `back --try` afterwards runs the way back, checks it and rolls it back: about a second in
which saves wait, and nothing changes. It is the proof that the way back fits the live game.

*To undo it:*

1. Tell the players (A2, `deploy`).
2. If the save rounds are on (A5), turn them off: `select public.hr_tick_rounds(0, 0);`
3. `node tools/step-back.local.mjs back --go`. One transaction. It refuses whole, and changes nothing, if anything would not read back as kept. A refusal
   for a lock wait, or for passing its limit of 30 seconds, is safe to run again a minute later. **After a network error, run `status` first**: it may
   have finished. A `back_at` that is not null means it did, so go to step 4.
4. At once: `node tools/rollback.local.mjs edge --go`. Until the old engine is up, hunts wait and lose nothing.
5. `node tools/rollback.local.mjs client --go`. **Never** `functions --go` here: the step back has put every function back.
6. Reload, open a hero, look at its Talents, start a hunt, reload again.

*What players keep:* all play since the release: Levels, gold, items, trades, heroes. *What does not come back:* choices only the new game has (its Talents,
saved builds and settings), which are set aside in `hr_stepback."lost:<table>"`, not deleted; an item only the new game has becomes its old twin, one for
one, one listed on the Market goes to Storage, and a job still making one makes the twin; an ability saved on the action bar that the old game lacks
leaves its slot empty; a Rare keeps a new Trait that does nothing in the old game; each open hunt starts its current fight again.

*A new item with no old twin* (v0.3.48's Javelins, Chain Scythes and Grimoires, and Rares on them) leaves the old game whole and waits under its owner's
name in `hr_aside.rows`; a hero left with no weapon holds a practice one. `status` lists what waits. Once the release is on again,
`node tools/step-back.local.mjs give-back --go` puts each into its owner's Storage, one time: a second run gives nothing. It refuses while the live game has
no row for an item. An opened cache that offers a new item goes back to Storage unopened, with its opening fee, so its hero can open the next one. **Never drop `hr_aside` before that**, and apply the release's own files first. Rehearsed on v0.3.48's 27 real files, 2026-12-24.

*Undoing v0.3.49 (its 25 imbuements):* before step 3, list the imbuements still being made:
`select user_id, slot, recipe, ends_at from public.trade_jobs where settled_at is null and kind = 'imbuement';`. One that finishes after the undo lands in
Storage as an item the old game does not know; it is right again once the release is back, so nothing is deleted. Run `give-back --go` only then, never
while the old game is live.

*Rehearsed on v0.3.49's 39 real files* (2026-12-25, a local copy of the replayed chain, the database half only): Hobb's Fell's goods, cache and a hunt there,
a worn and a saved new imbuement, then the step back, the 39 files again and `give-back`. Every definition and list came back as kept, and every item came
back. A hero hunting on Hobb's Fell at that moment is on a ground the old game does not have: its settles are refused, and the server ends the hunt by its
own refusal rule, so it loses its last few minutes there. That last part is read from the code, not played.

*Rehearsed on the real files* (2026-12-24, local copies only: PostgreSQL 17, the replayed chain of `2ead1fb0e6`, 40 heroes in the database, 24 of them
hunting on the old engine, then every server file of the big update but the character wipe, then play on the new engine and planted new-game rows: Talents,
saved builds, bolts in every place a hero holds them, then the step back and the old engine again):

| Tip of `claude/rares-multi-select` | Definitions and game data | Heroes | Play after it, on the old engine |
|---|---|---|---|
| `a53fedb79a` | as kept, on a database with no heroes | none | not played |
| `4b42c6f0ab` | as kept | 24/24 old Talents, 12/12 builds, gold, XP and item totals equal, 40/40 load | hunts settle, 0 refusals |
| `eac8922b20` | as kept | the same, 40/40 load, and an open Steel Bolts job settles into Steel Arrows | 50 of 50 hunts settle, 0 refusals |
| `56a41a0adb` | as kept | the same | 50 of 50 hunts settle, 0 refusals |
| `deb164034f`, the final one | as kept | the same | 50 of 50 hunts settle, 0 refusals, none over 99 s behind |

Timed at live's row counts (2,182 rows of bags, 1,074 of Talent log, 289 jobs, 48,000 of ledger): `keep` 0.3 s, `back` 1.1 s; 1.3 s at most in any run. One difference stays: `hero_talent_log_verb_check` comes back `NOT VALID`, because the log keeps rows with the new game's verbs.
Never run on the live game, and `--try` there is still the proof that it fits.

The release can go out again later: `drop --go`, `keep` again, then its files. Once a release has stood for a few days, `drop --go` deletes the copy.

A release that lost rows and has no copy is A4.

### A4. Bring data back

1. **Stop and classify** (section 4a). An outage is not a data loss, and a bad function is A3.
2. **Keep a copy of what is there now**, while the database still answers: `node tools/restore-drill.local.mjs --keep <dir>`.
3. **Restore to a NEW project**, never over the live one: Supabase, Database, Backups, the newest complete backup from before the
   damage, "Restore to a New Project". The live game keeps running and the clone can be deleted, so this step can be undone.
   The plain "Restore" button writes over the live game and cannot be undone.
4. **Disarm the clone before anything else**: `select cron.unschedule(jobname) from cron.job;` on the clone. Its jobs point at the live game.
5. **Prove it**: `node tools/restore-drill.local.mjs --ref <clone>`. Every line must read green.
6. **Decide with the owner:** copy the lost rows back into the live game, or move the game to the clone (sections 5 to 6a). Moving
   loses everything played since the backup.

### A5. Too many players at once

The first thing to fill is the hunt engine, not the database. Its measured sizes are in `supabase/migrations/1700-tick-rounds.sql`; past them hunts lag for
everyone. The switch is built and off:

```bash
node tools/deploy-edge.local.mjs --copies 3 --deploy  # the copies must be live and read VERIFIED first
select public.hr_tick_rounds(3, 2);                   # on:  3 copies, a round every 2 s
select public.hr_tick_rounds(0, 0);                   # off: today's settings
```

Never name more copies than are live.
Then the database's compute size, if its own alarm says so ("Capacity: ..." in the alert channel): under 2 minutes of downtime.

### A6. Who notices

| What fails | Who says so | How soon |
|---|---|---|
| Hunts stall, a job of every 5 minutes or less keeps failing, a limit fills | The database's own watch, to Discord | 3 to 35 minutes, by kind |
| An hourly or daily job fails or stops (`2841-slow-job-alarm.sql`) | The same watch, at minute 52 of each hour | an hour after a daily job's failure or an hourly job's third; 4 to 5 hours after an hourly job stops, about 50 after a daily one |
| The whole server or the site is down | An outside uptime monitor, once one is set up | 5 to 15 minutes |
| The same, as a backstop | `keep-supabase-warm`, hourly, to Discord | an hour, and GitHub can start it hours late |
| A player's page crashes | Sentry | at once, by email if its alert is on |

The monitor's address, a plain GET that answers 200 only when the database answered a read (both values are the public ones the
site ships, `src/net/supabase-bootstrap.js`): `<project URL>/rest/v1/rpc/hr_chat_history_floor?apikey=<publishable key>`.

---

## 0. The one-paragraph version

Backups exist and are healthy: **8 daily physical (WAL-G) backups, all `COMPLETED`, newest
2026-08-15 10:26:47 UTC** ✅ — **re-verified 2026-08-15 20:55 UTC, unchanged, newest 10h29m
old, zero `FAILED`, eight consecutive days with no gap** ✅. PITR is **off**, so the accepted
data-loss window is **up to 23h59m**. The repo rebuilds the schema and every catalogue
exactly — **22 seeded tables** (`hr_unlocks` shipped 2026-08-15) **plus 8 of production's 9
cron jobs** ✅ — so a restore only ever has to carry *rows*, never structure. **36 tables come
back empty from a repo rebuild and only a backup has them**, and four of those matter in a
way nothing else does: `auth.users` (outside `public`, created by no file, the root of 17
foreign keys), the `player_*` progression tables, `display_names`, and `hr_server_secrets` —
which rebuilds to the right *count* and the wrong *value*. The restore mechanism on Pro with
physical backups is **in-place restore (API-callable)** or **Restore to a New Project
(dashboard-only)**; the second changes the project ref and therefore the client URL, the Edge
Function secrets and the engine role's password. Recommendation: **turn PITR on at cutover,
not before** (§8).

> ⚠ **CHANGED 2026-08-15 — the `player_*` tables are no longer empty.** Every prior revision
> of this document recorded `player_state = 0`. Production now holds **state 2 · skills 30 ·
> inventory 11 · equipment 2 · farm 8 · progress 3 · ledger 29** ✅. That is test-generated,
> not player-generated, and it is still disposable — but it means the sole-record property
> has started arriving in fact rather than in plan, and the §8 PITR trigger ("before the
> first real player progression is written") is now the nearest gate in this document.

---

## R. Roll back a bad release (not a lost database)

**When.** A release is live and broke play, and a fix forward will take longer than players should wait. This is not a
restore: no row comes back. For lost or damaged rows, §4 is the drill. (lane/release-safety, 2026-12-17.)

**What is kept, by whom.** `tools/ship-release.local.mjs X.Y.Z --go` ships a green release in one order (applies, engine,
main, site) and records it in `~/.hearthrise/rollback/ships/vX.Y.Z.json`. Underneath it, and also when run by hand:
`tools/apply-migration.mjs` saves every function a file creates, replaces, alters or drops (definition, grants, owner,
comment, every overload) to `~/.hearthrise/rollback/functions/` before it applies, and refuses to apply if it cannot;
`tools/deploy-edge.local.mjs --deploy` keeps the live engine's pack in `~/.hearthrise/rollback/edge/<hash>/` before it
deploys (rebuilt from `origin/main` and refused unless it hashes to what is live). These live on the Coordinator's PC only.

**The commands.** From the Coordinator's main checkout (a lane worktree is refused, by the tool and by bash-guard). Each is
a dry run until `--go`. Without `--ship` they read the newest ship record; without a record, name the target with `--to`.

| Part | Dry run, then the same with `--go` | What it does |
|---|---|---|
| Client | `node tools/rollback.local.mjs client` | dispatches `pages.yml` with `deploy_sha` = main before the release; its proof job judges that commit, then waits for the site |
| Engine | `node tools/rollback.local.mjs edge` | redeploys the kept pack of the engine live before (`deploy-edge --pack <hash> --deploy`), then checks the live hash |
| Bodies | `node tools/rollback.local.mjs functions` | `apply-migration --restore <snapshot>` for each apply, newest first: one transaction each, refused whole unless every saved md5 reads back |

Roll back only the part that broke, in the reverse of the ship: client, then engine, then bodies. There is no
back-compat (CLAUDE.md §1), so an old client on a new server, or the reverse, may break too: play the pair before calling it done.

**What none of this puts back.** Tables, columns, indexes, constraints, triggers, policies, types, views, table grants,
sequences and cron jobs the release made or changed; every row it wrote, changed or deleted (a dropped column's data is
gone, only §4's backup has it); a function the release created new (left in place and named, since a trigger or policy
may use it). A new overload of a restored name stays beside it, and a call that fits both then fails as "not unique": the
dry run names it NEW OVERLOAD, drop it by hand. The dry run of `functions` lists all of these per file. A restore that cannot
re-create a body (a policy or trigger depends on a signature the release changed) refuses whole and restores nothing.

**After a rollback.** main's tip is still the bad release, so the next push to main deploys it again: fix forward on
`release/vX.Y.Z+1` (a revert is a fix). Flip nothing in the migration notes: the files stay applied, their bodies replaced.

**Rehearsed, not executed.** `node tests/release-rollback.mjs` runs the same snapshot and restore on the replayed chain
(CI, db-replay-9). 2026-12-17: the chain to 1268, then 1269-1274 applied and rolled back: 15 saved bodies back as they
stood (body, grants, owner, comment), 6 new functions left in place, 40 s; and a planted file that changes a return type,
drops a function and moves grants, owner and comment rolls back exactly. **No rollback has run against production.** The
client part needs the `pages.yml` that carries `deploy_sha` on main, and a snapshot exists only for applies made after
that `apply-migration.mjs` reached the Coordinator's checkout.

---

## 1. What backups actually exist — MEASURED, not assumed ✅

Measured 2026-08-15 via `GET /v1/projects/nezapsylztqbbwuwembx/database/backups`
(read-only, Management API, executed). **Re-executed 2026-08-15 20:55 UTC — byte-identical
response, same 8 ids, same timestamps** ✅.

```
region        us-west-2
pitr_enabled  false          ← the loss window is a whole day, not minutes
walg_enabled  true           ← backups are PHYSICAL (WAL-G), not pg_dump
physical_backup_data  {}     ← empty because there is no PITR window to describe
```

| # | Backup id | Taken (UTC) | Status | Type |
|---|---|---|---|---|
| 1 | `1381873494` | 2026-08-15 10:26:47 | COMPLETED | physical |
| 2 | `1372530398` | 2026-08-14 10:25:54 | COMPLETED | physical |
| 3 | `1363165391` | 2026-08-13 10:29:05 | COMPLETED | physical |
| 4 | `1353911455` | 2026-08-12 10:30:21 | COMPLETED | physical |
| 5 | `1344708798` | 2026-08-11 10:30:55 | COMPLETED | physical |
| 6 | `1336153078` | 2026-08-10 10:29:13 | COMPLETED | physical |
| 7 | `1328561497` | 2026-08-09 10:28:05 | COMPLETED | physical |
| 8 | `1320163716` | 2026-08-08 10:25:55 | COMPLETED | physical |

**What that means, precisely.**

* **The cadence is fixed and cannot be moved.** `GET /database/backups/schedule` returns
  **HTTP 402 `entitlement_required: backup.schedule` — Enterprise only** ✅. Backups land
  in a ~5-minute band around **10:27 UTC**. So the loss window is not "24 hours" in the
  abstract: it is *time since the last 10:27 UTC*. A failure at 10:26 UTC loses **23h59m**;
  a failure at 10:28 UTC loses about a minute. You do not get to choose which.
* **They contain the whole database, including `auth.users`.** Physical backups are a copy
  of the data directory, and Supabase's own clone documentation lists "Auth user data (user
  accounts, hashed passwords, and authentication records from the auth schema)" as carried.
  This is the single most important property of the backup and the one a repo rebuild can
  never have.
* **They do NOT contain Storage objects.** Supabase documents this explicitly: the database
  holds only metadata. Production has **1 bucket / 1 object** ✅ and nothing player-facing
  depends on it. *If that ever changes, Storage needs its own backup and this bullet must
  stop being true.*
* **They do NOT contain custom role passwords.** Supabase documents: *"daily backups do not
  store passwords for custom roles… you will need to reset their passwords after the
  restoration completes."* **This project has exactly TWO custom roles and exactly ONE of
  them has a password to lose** ✅ — the full enumeration and the copy-paste recovery are
  now §6a, which is the section to read before any restore. Short version:
  `hr_engine_login` (LOGIN, SCRAM-SHA-256, connlimit 20) is the identity the accrual Edge
  Function connects as; `hr_engine` is NOLOGIN and has **no password at all**, so it needs
  nothing reset. Miss the one that matters and every accrual fails after an otherwise
  perfect restore. See §6 gate 7 and §6a.

  > **Method note, because the obvious query gives the wrong answer.** `pg_roles.rolpassword`
  > returns the literal string `'********'` for *every* role including ones with no password,
  > so `rolpassword is not null` reports "password set" for `anon`, `authenticated` and
  > `hr_engine` alike — all false positives. The only honest source is **`pg_authid`**, which
  > returns `NULL` for `hr_engine` and `SCRAM-SHA-256$…` for `hr_engine_login` ✅. An earlier
  > revision of this document asserted "password set" from `pg_roles`; the conclusion happened
  > to be right for `hr_engine_login` and wrong for `hr_engine`. Use `pg_authid`.
* **Restore points / undo are NOT available on this project today.**
  `GET /database/backups/restore-point` returns **HTTP 400 "This endpoint is unavailable at
  the moment"** ✅. The API *has* `POST …/restore-point` and `POST …/undo`, which would make
  an in-place restore reversible — but they do not answer here. *Inference, not fact:* they
  are almost certainly gated behind PITR, since a restore point is a WAL construct. **Plan
  as if undo does not exist.** (This is a second, independent argument for §8.)

**Health assertion, numerically:** healthy = 7 or 8 `COMPLETED` backups present, newest
less than 26 hours old, zero `FAILED`, **and no gap larger than 26h between consecutive
`inserted_at` values** (the last clause is what actually proves the cadence — a count alone
cannot distinguish "one per day" from "eight taken in one week"). Measured 2026-08-15
10:30 UTC: **8 / 0 / newest 3h51m — healthy.** Re-measured 2026-08-15 20:55 UTC:
**8 / 0 / newest 10h29m, largest inter-backup gap 24h03m — healthy, cadence confirmed
daily across all 8** ✅.

---

## 2. A restore is schema + rows. The repo owns the schema; only a backup owns the rows.

### 2a. The schema half is proven, and it is proven by execution ✅

`tests/schema-drift.mjs` replays `supabase/schema.sql` + every migration in the apply order
(since 2026-11-19 each migration's sidecar in `supabase/migration-notes/`, derived by
`tools/lib/apply-order.mjs`; `supabase/migrations-retired/` holds superseded catalogues a
rebuild skips, each with its end-state proof) into a real PostgreSQL and fingerprints the
result. **Re-run 2026-08-15 20:5x UTC: green** ✅, at digest
**`f166dc74f8e0…`** — *not* the `df0fbe3178…` earlier revisions of this file pinned; twelve
migrations landed on 2026-08-15/16 and moved it. Current shape: **76 relations, 175
functions, 75 policies, 103 indexes, 15 triggers, 187 constraints, 447 columns, 67 RLS
states, 1 event trigger.**

**The live delta was re-measured for this revision, category by category, read-only** ✅ —
production returns **76 relations / 175 functions / 103 indexes / 75 public policies / 67
base tables**, matching the replay exactly in every category. `production_only` remains
**NONE**. (The baseline's own `known_production_delta.measured` still says 2026-08-14 and
its stated method is a fuller object-level set-difference than the count comparison done
here; counts agreeing is necessary, not sufficient. Treat the object-level delta as
**last proven 2026-08-14**.)

That guard's own header states what it does not cover, in point B:

> *"DATA. This proves the SCHEMA rebuilds. It says nothing about whether any row survives a
> restore."*

### 2b. The data half — `tests/restore-census.mjs`, new, executed ✅

Same replay engine, different question: **for every table, does a rebuild from this
repository reproduce production's rows, or does only a backup?**

```
$ node tests/restore-census.mjs
restore-census: OK — 66 tables classified, 8 scheduled job(s) reproduced by the chain
  seeded        21
  restore_only  36
  operational    8
  regenerated    1
```

> ⚠ **THE CENSUS IS RED AS OF 2026-08-15 20:5x UTC, and it is right to be** ✅:
>
> ```
> RESTORE CENSUS FAILED — what a rebuild gives back has changed.
>   · UNCLASSIFIED TABLE: public.hr_unlocks (61 row(s) after a rebuild).
> ```
>
> `hr_unlocks` arrived with `2026-08-16-unlocks.generated.sql` and holds **61 rows in
> production, 61 after a rebuild** ✅ — a **seeded** catalogue, no restore dependency. The
> guard fired exactly as designed: a new table shipped and nobody stated its DR class.
> **This is the single best evidence in the document that the guard works**, and it is also
> why the seeded count is now 22 and the table count 67. *Fixing the classification is a
> one-line edit to `tests/restore-census.baseline.json` and belongs to whoever ships the
> next migration — it is deliberately left RED here rather than silently green, because the
> census going red is the notification.*

**The good news is better than expected. All `seeded` tables rebuild to *exactly*
production's row count** — 21 at the time of the run below, **22 including `hr_unlocks`
(61 = 61 ✅, re-measured 2026-08-15 20:5x UTC)** — measured against live counts the same day:

> ⚠ **ADDENDUM 2026-08-30 — `hr_unlocks` DID NOT STAY 61 = 61, and a restore planned off
> the paragraph above would have been planned against the wrong catalogue.** Production
> now holds **65** rows and a rebuild produces **82**; the whole delta is the 17 non-shop
> `companion:<id>` rows. Root cause: `2026-08-16-unlocks.generated.sql` refills the table
> with an unscoped `delete from public.hr_unlocks;`, and its 2026-08-23 regen destroyed
> every row three later migrations had added. Two of the three were repaired by re-applying
> their files; `2026-08-22-companion-grant.sql` was not.
>
> **The two rules a restorer needs:**
> 1. **Never re-apply `2026-08-16-unlocks.generated.sql` alone.** It deletes 20 rows it
>    does not own and silently flag-shapes the four shop companions — which
>    `hr_unlock_buy` sells by rung. The repair list, and the proof that it restores the
>    catalogue byte-identically, is `tests/unlock-catalogue-ownership.mjs`.
> 2. The forward fix is `supabase/migrations/2026-09-05-companion-unlock-catalogue-reseed.sql`
>    (**STAGED, REVIEW-ONLY**). Until it is applied, the open finding lives in
>    `tests/restore-census.baseline.json` → `production.divergence_vs_repo.hr_unlocks`,
>    which carries the full diagnosis and the condition for closing it.
>
> The lesson for this runbook: a `seeded` classification means "rebuilt from the repo, no
> restore dependency" — it does **not** mean "production and the repo agree". Only
> `--live-compare` says that, and it has to be re-run, never remembered.

| | rebuild | production | | | rebuild | production |
|---|---|---|---|---|---|---|
| `hr_items` | 426 | 426 ✓ | | `hr_activities` | 344 | 344 ✓ |
| `hr_item_slots` | 222 | 222 ✓ | | `hr_xp_table` | 99 | 99 ✓ |
| `hr_client_rpc_baseline` | 51 | 51 ✓ | | `hr_castle_items` | 34 | 34 ✓ |
| `hr_skills` | 15 | 15 ✓ | | `hr_equip_slots` | 15 | 15 ✓ |
| `hr_crops` | 9 | 9 ✓ | | `hr_castle_board_tasks` | 9 | 9 ✓ |
| `hr_hunt_bosses` | 6 | 6 ✓ | | `hr_castle_buildings` / `_tiers` / `hr_hunt_tiers` | 5 | 5 ✓ |
| `hr_start_inventory` | 3 | 3 ✓ | | `hr_start_kit` / `_equipment` / `_skill_xp` | 1 | 1 ✓ |
| `hr_catalogue_meta` | 1 | 1 ✓ | | `hr_ledger_config` | 1 | 1 ✓ |
| `leaderboard_meta` | 1 | 1 ✓ | | | | |

**Consequence for the drill: a restore never has to carry catalogues, functions, policies,
indexes or grants. It only has to carry rows.** That is what makes the whole operation
small.

**Retention survives a rebuild too** — the chain reschedules 8 of production's 9 pg_cron
jobs, pinned by name, schedule *and* command. The 9th, `hearthrise-leaderboards`, is
present in production and *is* scheduled by the chain on a real Postgres; the PGlite replay
cannot observe it because `2026-08-08-leaderboards.sql` is the only file that opens its cron
block with `create extension if not exists pg_cron`, whose failure handler `return`s out of
the whole block. **Proven by execution, not by reading:** replaying with that one line
elided produces the job; replaying unchanged does not. It is therefore a stand-in artefact,
not a hole — and it is deliberately excluded from the guard's `expected` list, because a
guard must not assert what it cannot observe. **Verify the ninth by hand after any rebuild
(§6 gate 5).**

### 2c. What a repo rebuild does NOT give back

**36 tables come back empty.** Re-derived from live counts on 2026-08-15, not taken from
any prior document — and the brief's "known set" was close but not exact
(`bug_reports` is **27**, not 21; `reltuples` said 21).

**Group A — matters post-cutover. These are the reason this runbook exists.**

Counts below **re-measured 2026-08-15 20:5x UTC** ✅. The `prev` column is the figure the
previous revision recorded the same morning — every progression table moved, which is the
point.

| Table | prev | prod rows now | Why a backup is the only copy |
|---|---|---|---|
| `player_state` | 0 | **2** | Gold, gems, hearth tokens, hp, the activity pointer, `version`. After cutover there is no second copy anywhere in the world. |
| `player_skills` | 0 | **30** | XP per skill — the value every level and every leaderboard score is derived from. |
| `player_inventory` | 0 | **11** | One row per item; the bank cap is `count(*)` over it. |
| `player_equipment` | 0 | **2** | |
| `player_farm` | 0 | **8** | |
| `player_progress` | 0 | **3** | Quests, dailies, bounties, stats, collections, flags. Pruned at 31 days, but only rows with a non-empty `period_key` — permanent progress is never pruned. |
| `player_ledger` | 3 | **29** | Progression **and** the audit trail. See the trap below. |
| `profiles` | 8 | 8 | Identity, not progression. Losing it makes every player `Adventurer`. |
| `display_names` | 6 | **7** | The uniqueness ledger. Losing it frees every claimed name for a stranger to take — **unrecoverable once taken**. |

> **The `player_ledger` trap, and it is not obvious.** Every daily cap is read by *summing
> this table* — `hr_day_budget_used` sums `gold_in`/`xp_in`/`qty_in` over the day's rows
> rather than reading a counter (by design; a counter is a value something can move).
> **Restoring `player_state` without `player_ledger` therefore silently resets every
> player's daily gold/XP/item ceiling to zero-used**, handing out a second full day of
> budget on top of whatever was already minted. Restore the two together or not at all.

**Group B — wiped at cutover, so pre-cutover loss costs a beta and post-cutover it costs
nothing.**

`game_saves` (6) · `market_listings` (1) · `market_sales` (6) · `market_buy_offers` (0) ·
`chat_messages` (8) · `clans` (2) · `clan_members` (5) · `clan_ledger` (8) ·
`clan_board` (21) · `clan_stores` (2) · `clan_raids` (3) · `clan_order_ballots` (5) ·
`clan_order_votes` (2) · `clan_work_orders` (1) · `clan_bans`/`clan_invites`/
`clan_tavern`/`clan_withdrawals`/`clan_work_labour` (0) · `raid_contributions` (6) ·
`raid_claims` (0) · `world_event_joins` (14) · `world_event_pledges` (14) ·
`world_event_totals` (7)

`game_saves` is the interesting one: **6 rows / 464 kB that are every player's entire save
today and are worth exactly nothing the moment the cutover completes** — server-authority
§2a-iv is explicit that `game_saves.snapshot` is never read, because seeding from it would
launder the forged values the audit found. It is the only table in the system whose value
flips from critical to worthless at a known instant.

> ✅ **DECIDED — TYLER, 2026-08-15: "the cutover will wipe clans."** The wipe is TOTAL:
> players, clans, raids, world-event state, no carve-outs. This document's assumption is
> now a ruling. The argument for sparing the clan surface (it was server-authoritative from
> the start and never exploitable) was considered and declined — clan standing derives from
> contributions earned in the wiped client-authored economy, so a surviving clan ledger
> would rank round-2 clans by round-1 exploit-era wealth. Every table in Group B is
> disposable at cutover; nothing in this runbook needs a carve-out path.

**Group C — `operational`, 8 tables. Losing them costs observability history, never player
value.** Re-measured 2026-08-15 20:5x UTC ✅: `game_events` (**5,174**) · `maintenance_log`
(**112**) · `hr_rate_counters` (**145**) · `maintenance_alerts` (13) · `hr_rejections`
(**2**) · `player_intents` (**22**) · `player_ledger_rollup` (0) · `session_claims` (**6**).

> **`hr_rate_counters` is `UNLOGGED`, and that has a restore consequence worth one line.**
> An unlogged table's contents are not WAL-logged, so a **physical restore or PITR brings it
> back EMPTY regardless of what it held** — this is not a bug and needs no remediation. The
> effect is that every player starts the restored database with a fresh rate-limit window.
> For a spam brake that is the correct failure direction, and it is *why* the table was made
> unlogged. Do not "fix" it by making it logged: it is a hot upsert on a per-user row and
> logging it would put the rate limiter in the WAL path of every RPC.
>
> Its growth is also **bounded, not append-only** — `primary key (user_id, bucket)` with an
> `on conflict … do update` that reuses the row and slides `window_start`, so the ceiling is
> *users × distinct buckets*, roughly **18 rows per user** at today's bucket list (145 rows /
> 8 users ✅). At 600 players that is ~11k rows / ~2 MB. **No prune is needed and none should
> be added.** The only unbounded edge is rows belonging to deleted users, which the
> `auth.users` cascade does not cover — negligible, noted for completeness.

**Group D — `regenerated`, exactly one table, and it is the one a count would lie about.**

`hr_server_secrets` rebuilds to **1 row with a different value**:
`2026-08-11-player-state.sql` seeds it with
`sha256(gen_random_uuid() || gen_random_uuid() || clock_timestamp())`, so the 256-bit PRNG
secret is *fresh on every apply*. A census that only counted rows would report this table as
reconstructed. What actually changes if the value moves:

1. `hr_seed`'s accrual PRNG re-rolls, so **a disputed drop can no longer be replayed
   deterministically from `player_ledger`** — which is the stated reason the seed is
   deterministic at all.
2. The accrual idempotency key `hr_seed(user, slot, 'intent:accrue:<watermark>')` moves, so
   an accrual retried across the boundary is no longer deduplicated and can pay twice.
   Bounded — `accrued_to` is restored with it and `hr_apply` re-validates against the
   restored watermark — but real.

Neither is fatal; both are silent. **A restore from a backup keeps the real value. Only a
repo rebuild re-rolls it.** Which is precisely why "we can rebuild from the repo" is not a
disaster recovery plan.

### 2d. And the one that is not in `public` at all

**`auth.users` — 8 rows, created by NO file in this repository.** ✅

17 foreign keys in `public` reference it, 12 of them `ON DELETE CASCADE`:
`beta_invites.used_by`, `bug_reports.user_id`, `chat_blocks.blocker_id`,
`chat_blocks.blocked_id`, `clan_bans.user_id`, `clan_invites.user_id`,
`clan_invites.invited_by`, `clan_members.user_id`, `clans.created_by`,
`display_names.user_id`, `game_events.user_id`, `game_saves.user_id`,
`market_buy_offers.buyer_user_id`, `market_listings.seller_user_id`,
`player_state.user_id`, `profiles.id`, `session_claims.user_id`.

If `auth.users` is empty, the player rows **cannot even be INSERTed back**, and every player
has lost their account and their login. The replay's `auth.users` comes from
`tests/sql/pglite-fixture.sql` — a test fixture — which is why the census deliberately does
not assert against it: asserting against a fixture proves nothing.

**`auth.users` is carried by a Supabase backup restore and by nothing else we own.** It is
the single strongest argument in this document for the backup being real.

---

## 3. The four things a restore must carry that nothing else can

Everything above collapses to this list. If a recovery gets these four back, the rest is
`git` and a redeploy.

1. **`auth.users` + `auth.identities`** — every player's account. No repo, no export.
2. **The `player_*` progression tables, restored as a set** — `state`, `skills`,
   `inventory`, `equipment`, `farm`, `progress`, **and `ledger` together** (§2c trap).
3. **`profiles` + `display_names`** — identity and the name-uniqueness ledger.
4. **`hr_server_secrets`** — the PRNG/idempotency secret whose value a rebuild silently
   re-rolls.

---

## 4. THE DRILL — production is gone at 3am

### 4a. Stop. Classify the failure first.

The most expensive mistake available is restoring when you did not need to. A restore is
**destructive** and, on this project today, **not undoable** (§1). Three failure shapes,
three different answers:

| What you are looking at | Do NOT restore | Do this |
|---|---|---|
| Project unreachable, dashboard down, `ACTIVE_HEALTHY` false | ✔ | Supabase-side outage. Check status. Restoring makes it worse and loses data the outage did not. |
| Schema is wrong / a migration went bad / an object is missing | ✔ | Roll the migration forward. Every migration in this repo states its rollback. The schema is reproducible from git (§2a); the rows are not. **Never restore to fix a schema problem.** |
| Rows are gone, corrupted, or a destructive statement ran | | Restore. Continue to 4b. |

**Before touching anything, capture the evidence** — read-only, 30 seconds, and it is the
only chance to know what you lost:

```bash
export SUPABASE_ACCESS_TOKEN="$(cat ~/.supabase-token)"
export PROJECT_REF=nezapsylztqbbwuwembx

curl -s -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  "https://api.supabase.com/v1/projects/$PROJECT_REF/database/backups" | tee /tmp/backups-at-incident.json
curl -s -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  "https://api.supabase.com/v1/projects/$PROJECT_REF" | tee /tmp/project-at-incident.json

# Per-service health — this is what tells you it is an outage and not a data loss.
curl -s -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  "https://api.supabase.com/v1/projects/$PROJECT_REF/health?services=db&services=auth&services=rest&services=storage"
# healthy baseline, measured 2026-08-15: db / auth (GoTrue v2.195.0) / rest / storage
#   all {"healthy":true,"status":"ACTIVE_HEALTHY"}

# Disk, because "the database is broken" is sometimes "the disk is full".
curl -s -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  "https://api.supabase.com/v1/projects/$PROJECT_REF/config/disk/util"
# healthy baseline, measured 2026-08-15: 445,685,760 used of 2,077,073,408 (21.5%)
```

…then the row census, so "what did we lose" is a diff and not a memory. The exact statement
is in `tests/restore-census.baseline.json` → `production.how_to_remeasure`.

### 4b. Choose the mechanism

Two exist on Pro with physical backups. They are **not** equivalent and the choice is the
whole risk decision.

| | **A — In-place restore** | **B — Restore to a New Project** |
|---|---|---|
| What it does | Rewinds *this* project to a chosen backup | Creates a *new* project from the backup; source untouched |
| Interface | **Management API** — `POST /v1/projects/{ref}/database/backups/restore` with `{"id": <backup id>}` ✅ *(endpoint verified present in the API spec; never invoked)* | **Dashboard only.** No clone/restore-to-new-project endpoint exists in the Management API spec ✅ — this is a verified absence, not an assumption |
| Source project | **Destroyed and replaced.** Anything written since the backup is gone | **Untouched.** This is the property that matters |
| Undo | **Not available today** (§1) | N/A — the original still exists |
| Project ref | unchanged | **CHANGES** → §5 |
| Carries `auth.users` | yes | yes (documented explicitly) |
| Carries Storage objects | no | **no** — and the docs call this out separately |
| Carries Edge Functions | yes (they are not in the DB; they stay deployed) | **no — must be redeployed** |
| Downtime | project inaccessible during the restore | source stays up the whole time |
| Status | Beta feature (Supabase's own label) | Beta feature |

> **DEFAULT TO B.** Mechanism A is the only one that can make a bad situation worse: it
> overwrites the evidence, it is not undoable here, and if the backup turns out to be
> unusable you have destroyed the only other copy. B costs a second project's monthly bill
> and an hour of reconfiguration, and it keeps the original for as long as you want it.
> Use A only when the source project is *already* known-worthless and downtime is the
> dominant cost.
>
> **One-way restriction on B, worth knowing before you need it:** Supabase documents that a
> project created by restore **cannot itself be used as a clone source**. If you cut over to
> the restored project, you lose the restore-to-new-project capability on it (daily backups
> keep running; only cloning is unavailable). Plan the second restore before you need it.

### 4c. Mechanism A — in-place restore  **NOT EXECUTED**

```bash
# 1. Pick the backup. Newest COMPLETED one BEFORE the damage.
curl -s -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  "https://api.supabase.com/v1/projects/$PROJECT_REF/database/backups"

# 2. ⚠ DESTRUCTIVE — REQUIRES EXPLICIT HUMAN AUTHORISATION EVERY TIME.
#    This DELETES every row written since that backup was taken. State the
#    window out loud, get a yes, then run it.
curl -X POST "https://api.supabase.com/v1/projects/$PROJECT_REF/database/backups/restore" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id": <BACKUP_ID>}'

# 3. Poll until healthy.
curl -s -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  "https://api.supabase.com/v1/projects/$PROJECT_REF" | grep -o '"status":"[^"]*"'

# 4. Reset the custom role password — MANDATORY, see §6 gate 7.
# 5. Run every gate in §6.
```

Rollback at each stage: **step 2 has none.** That is the whole reason B is the default.

### 4d. Mechanism B — restore to a new project  **NOT EXECUTED**

Dashboard-only. Tyler's hands (§7).

1. Dashboard → source project → **Database → Backups → Restore to a New Project**.
2. Select a backup. Confirm the cost estimate (the new project mirrors compute, disk and
   network settings; on Micro that is roughly the source's own bill again).
3. Wait. Supabase creates the project and restores into it. **RTO estimate at 20 MB: 15–30
   minutes, dominated by project provisioning, not by data volume — UNMEASURED.**
4. **Immediately disable outbound-acting extensions on the clone.** Supabase documents this
   and for us it is not optional: the clone comes up with all **9 pg_cron jobs armed** and
   will start pruning ledgers, trimming events and running the grant-hygiene detector
   against a database nobody has verified yet. Do this *first*, before any verification:

   ```sql
   -- On the CLONE only. Reversible: cron.schedule re-arms by name.
   select cron.unschedule(jobname) from cron.job;
   select count(*) as should_be_zero from cron.job;
   ```
   Re-arm them (§6 gate 5) only once the clone is verified and you have decided it is the
   new production.
5. Run every gate in §6 **against the clone**, while the original is still up. This is the
   moment B pays for itself: you get to find out whether the backup was any good *before*
   committing to it.
6. Only then cut traffic over (§5).

Rollback: **at every step up to 6, do nothing — the original project is still live.** After
6, rollback is pointing the client back at the original ref.

---

## 5. What changes when the project ref changes (mechanism B only)

The new project has a new ref, a new URL, and **new API keys**. Everything below is a repo
change plus a redeploy; nothing here is lost, only re-pointed.

| # | What | Where | Note |
|---|---|---|---|
| 1 | Project URL | `src/net/supabase-bootstrap.js:52` `url: 'https://<ref>.supabase.co'` | Ships to browsers — needs a cache-buster bump (`./bump-version.sh <NNN>`) or players run the old ref for ~10 min |
| 2 | publishable key | `src/net/supabase-bootstrap.js` | New project ⇒ new key, and the Vault row `hr_tick_gateway_apikey` holds the same value. Never paste a secret key here |
| 3 | CLI project id | `supabase/config.toml:30` `project_id` | Needed before `supabase functions deploy` |
| 4 | Edge Functions | redeploy **both**: `hr-accrue` (**v22**, was v12 this morning — it ships several times a day) and `bug-report-bridge` (v4) ✅ re-verified 2026-08-15 20:5x UTC | Code is in the repo. Pack with `tools/pack-edge.mjs` — do **not** hand-edit the `?v=` rule |
| 5 | `HR_ENGINE_DB_URL` | Edge Function secret | Embeds host **and** the `hr_engine_login` password. Both change. Pooler port **6543**, never 5432 (design §2a-ii — `max_connections` is 60 and an unpooled driver exhausts it). **Full procedure: §6a-iii step 2** |
| 6 | `DISCORD_WEBHOOK_URL` | Edge Function secret (`bug-report-bridge`) | Re-set; value lives at `~/.hearthrise/`, never in the repo |
| 7 | `hr_engine_login` password | `alter role hr_engine_login password '<new>'` | Must match #5 exactly. **§6a.** `hr_engine` needs nothing — it has no password ✅ |
| 8 | MCP / local tooling | `.mcp.json` | Developer convenience only |
| 9 | Documentation refs | `tests/schema-drift.baseline.json` → `known_production_delta.project`; comment at `supabase/functions/hr-accrue/jwt.js:53` | Cosmetic — but a stale ref in a DR doc is how the *next* incident goes wrong |

**Does NOT need changing** ✅: the JWT verifier. `SUPABASE_URL` is platform-injected and
`index.ts:127-131` derives `JWKS_URL` and `ISSUER` from it, so identity verification
self-heals on the new project. That is a real property of the §2a-i design paying off, and
it is worth knowing at 3am so nobody goes looking for a hardcoded issuer that is not there.

**Auth settings are NOT carried** (documented): providers, redirect URLs, email templates,
rate limits. Re-check them before letting players in.

---

## 6. Verification gates — a restore is not done until all eight pass

Run against whichever database you intend to make production. **Fail any gate ⇒ do not cut
over.** All read-only except gate 7.

**Gate 1 — the schema is the schema.** `node tests/schema-drift.mjs` → must print the
digest **currently committed in `tests/schema-drift.baseline.json`**. As of 2026-08-15 that
is **`f166dc74f8e0…`** ✅ — but *read it from the baseline, do not trust this line*: the
digest moved twice today and a runbook that hardcodes it will be wrong again by the next
migration. Then re-measure the live delta with the queries in
`tests/schema-drift.baseline.json` → `how_to_remeasure`; expect `production_only: NONE`.

**Gate 2 — the catalogues are the catalogues.** Compare against
`tests/restore-census.baseline.json` → `tables[*].replay`:
```sql
select 'hr_items' t, count(*) n from hr_items union all
select 'hr_activities', count(*) from hr_activities union all
select 'hr_item_slots', count(*) from hr_item_slots union all
select 'hr_xp_table', count(*) from hr_xp_table union all
select 'hr_castle_items', count(*) from hr_castle_items union all
select 'hr_client_rpc_baseline', count(*) from hr_client_rpc_baseline union all
select 'hr_unlocks', count(*) from hr_unlocks order by 1;
-- expect 426 / 344 / 222 / 99 / 34 / 51 / 61   (re-verified 2026-08-15 20:5x UTC ✅)
```
> `hr_client_rpc_baseline` is a trap for anyone spot-checking with `reltuples`: the planner
> estimate reads **66** while `count(*)` is **51** ✅, because rows were deleted and `analyze`
> has not run. **Every count in this document is `count(*)`.** Never verify a restore with
> `reltuples`.

**Gate 3 — the players exist.** `select count(*) from auth.users;` → **8** ✅ (re-verified
2026-08-15 20:5x UTC), or whatever the last census recorded. **Zero here means the restore
did not carry auth and everything else is moot.**

**Gate 4 — progression came back as a set.** Every `player_*` count matches the census, and
`player_ledger` is non-empty whenever `player_state` is (§2c trap):
```sql
select 'state' t, count(*) n from player_state union all
select 'skills', count(*) from player_skills union all
select 'inventory', count(*) from player_inventory union all
select 'equipment', count(*) from player_equipment union all
select 'farm', count(*) from player_farm union all
select 'progress', count(*) from player_progress union all
select 'ledger', count(*) from player_ledger order by 1;
```

**Gate 5 — retention is armed.** `select jobname, schedule from cron.job order by 1;` →
**exactly 9**, matching `tests/restore-census.baseline.json` → `cron.expected` **plus
`hearthrise-leaderboards`** (the one the replay structurally cannot see — §2b). A database
that comes back without `trim-game-events` regrows `game_events` without bound; that table
reached **1,598,269 rows / 229 MB — 94% of a 244 MB database — in four days** the last time
nothing was watching.

**Gate 5 note — verified running, not merely present.** All **9** jobs are scheduled,
`active = true`, and **every one succeeded within the last 48h with zero failures** ✅
(`cron.job_run_details`, measured 2026-08-15 20:5x UTC: leaderboards 576 runs, cron-health
48, ledger-prune 48, intents-prune 48, grant-hygiene/progress-prune/rejections-prune/
trim-chat/trim-game-events 2 each). `hr-cron-health` has raised **0 alerts** on each of its
last 12 hourly runs ✅. Presence is the gate; this is the evidence the machinery actually
fires. Re-run the same query after a restore — a job can be present and disarmed.

**Gate 6 — grants and RLS survived.** `select public.hr_assert_grant_hygiene(true);` — the
project's own nightly detector, and a stronger check than any fingerprint. Then confirm
`hr_engine` still holds zero table privileges:
```sql
select count(*) as must_be_zero from information_schema.role_table_grants where grantee='hr_engine';
```
✅ **Verified 0 on 2026-08-15 20:5x UTC**, after b353 revoked the two grants the nightly
detector raised on. The engine's entire authority is `usage` on `public` plus `execute` on
**10 allowlisted functions** — enumerated in §6a.

**Gate 7 — the engine can actually connect. ⚠ THE ONE EVERYONE WILL FORGET.** *(the only
gate that writes)*

Supabase does not restore custom role passwords. `hr_engine_login` is a custom role. **The
complete, copy-paste-runnable recovery — including the `HR_ENGINE_DB_URL` re-set — is §6a.**
Do not improvise it from this gate; the port is the part people get wrong.

**A restore that passes gates 1–6 and fails this one looks completely healthy and pays
nobody.**

**Gate 8 — a real player round-trip.** Sign in as a test account, load a character, run one
accrual, confirm the ledger row lands and `version` bumps. Nothing above proves the game
works; only this does.

---

## 6a. The custom-role gap — the complete recovery ⚠

**This is the known hole in every restore path and the most likely cause of a restore that
looks perfect and pays nobody.** Enumerated live 2026-08-15 20:5x UTC ✅.

### 6a-i. What exists, exactly

Two custom roles. Nothing else in this cluster is ours — every other role is a Supabase
platform role and the platform restores its own.

| | `hr_engine` | `hr_engine_login` |
|---|---|---|
| Purpose | The **capability**. Holds the grants. | The **identity**. The thing that connects. |
| `rolcanlogin` | **false** | **true** |
| `rolinherit` | **false** (NOINHERIT) | **false** (NOINHERIT) |
| `rolconnlimit` | `-1` | **20** |
| `rolbypassrls` / `rolsuper` / `rolcreaterole` / `rolcreatedb` / `rolreplication` | all false | all false |
| `rolvaliduntil` | null | null |
| `rolconfig` | null | `statement_timeout=15s`, `lock_timeout=5s`, `idle_in_transaction_session_timeout=15s` (1320-engine-login-timeouts.sql) |
| Member of | — | **`hr_engine`** |
| Members | `hr_engine_login`, `postgres` | `postgres` |
| **Password (`pg_authid`)** | **NONE — `rolpassword is null`** ✅ | **SCRAM-SHA-256** ✅ |
| **Lost by a restore?** | **No.** Nothing to lose. | **YES — the password, and only the password.** |

**`rolinherit = false` on both is load-bearing, not incidental.** `hr_engine_login` is a
member of `hr_engine` but does **not** automatically hold its privileges — the engine's
session must `set role` explicitly. Recreate either role with the default `INHERIT` and the
privilege model silently changes shape. Every `create role` below therefore says `NOINHERIT`.

### 6a-ii. What the roles hold — the complete grant surface

`hr_engine` holds **zero table privileges** ✅ (gate 6). Its entire authority is:

* `grant usage on schema public to hr_engine;`
* `execute` on exactly **10** functions ✅ — `hr_apply(uuid,int,bigint,uuid,jsonb)`,
  `hr_claim_lookup(uuid,int,text,text)`, `hr_level_from_xp(bigint)`,
  `hr_offline_cap_ms(uuid,int)`, `hr_perks_of(uuid,int)`, `hr_rate_gate(uuid,int,text)`,
  `hr_seed(uuid,int,text)`, `hr_state_of(uuid,int)`, `hr_total_level(uuid,int)`,
  `hr_xp_for_level(int)`.

`hr_engine_login` holds **no grants of its own at all** — everything it can do, it does by
`set role hr_engine`.

> **A physical restore CARRIES the roles, the memberships and the grants.** They are cluster
> catalog data. **Only the password is dropped.** So in the overwhelmingly likely case,
> §6a-iii step 1 is the *only* step you need and steps 2–3 are a no-op that costs nothing to
> run. §6a-iv exists for the other case — a repo rebuild, where the roles come back from the
> migration chain but you should verify rather than assume.

### 6a-iii. The recovery — run in this order

**Step 1 — reset the password.** Generate it first; never type one you invent.

```bash
# Generate a strong password with no shell-hostile or URL-hostile characters.
# (Percent-encoding a password inside a connection URL is the second-most-common way
#  this step goes wrong. Avoiding the characters entirely is cheaper than escaping them.)
NEW_PW="$(LC_ALL=C tr -dc 'A-Za-z0-9' < /dev/urandom | head -c 40)"
echo "$NEW_PW"    # copy it — you need it twice and it is not readable back afterwards
```

```sql
-- On the restored database, as postgres.
alter role hr_engine_login with login noinherit connection limit 20 password '<NEW_PW>';

-- Verify the SHAPE survived the restore, from pg_authid (NOT pg_roles — see §1).
select rolname, rolcanlogin, rolinherit, rolconnlimit,
       (rolpassword is not null) as has_password,
       left(rolpassword, 14) as method
  from pg_authid where rolname = 'hr_engine_login';
--   expect  hr_engine_login | t | f | 20 | t | SCRAM-SHA-256$

-- Verify the TIMEOUTS survived (1320-engine-login-timeouts.sql; they are the LOGIN role's: SET ROLE applies no setting).
select x from pg_db_role_setting s join pg_roles r on r.oid = s.setrole, unnest(s.setconfig) x
 where r.rolname = 'hr_engine_login' and s.setdatabase = 0 order by x;
--   expect  idle_in_transaction_session_timeout=15s · lock_timeout=5s · statement_timeout=15s

-- Verify the MEMBERSHIP survived (the grants are useless without it).
select r.rolname as member, b.rolname as member_of
  from pg_auth_members m
  join pg_roles r on r.oid = m.member
  join pg_roles b on b.oid = m.roleid
 where r.rolname = 'hr_engine_login';
--   expect  hr_engine_login | hr_engine
```

**Step 2 — rebuild `HR_ENGINE_DB_URL` and re-set the secret. ⚠ PORT 6543, NEVER 5432.**

The value embeds the host **and** the password, so it changes whenever either does. Get the
host from the API rather than typing it — a restored-to-new project gets a **new pooler
host**, and this is precisely where the port rule gets broken by copy-paste.

```bash
export SUPABASE_ACCESS_TOKEN="$(cat ~/.supabase-token)"
export PROJECT_REF=<ref>          # unchanged for mechanism A; the NEW ref for mechanism B

# Read the pooler host/port from the platform. Confirm db_port is 6543 before continuing.
curl -s -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  "https://api.supabase.com/v1/projects/$PROJECT_REF/config/database/pooler"
# verified 2026-08-15 ✅:
#   db_host "aws-1-us-west-2.pooler.supabase.com" · db_port 6543 · pool_mode "transaction"
#   db_user "postgres.<ref>" · is_using_scram_auth true

# The username is the CUSTOM role qualified by the project ref — NOT "postgres.<ref>".
# Supavisor routes on the tenant AFTER the dot and authenticates the role BEFORE it.
#
# ✅ VERIFIED BY EXECUTION 2026-08-15 21:2x UTC — this was the last ⚠ INFERRED line in the
#    document and it is now closed. See §6b for the method, the four controls that make it a
#    verdict rather than a guess, and the error-signature table. The inferred shape was RIGHT.
HR_ENGINE_DB_URL="postgresql://hr_engine_login.${PROJECT_REF}:${NEW_PW}@aws-1-us-west-2.pooler.supabase.com:6543/postgres"

# FAIL-CLOSED CHECK — the same regex the Edge Function applies at module load.
echo "$HR_ENGINE_DB_URL" | grep -qE ':6543(/|\?|$)' \
  && echo "port OK" || { echo "REFUSING: not the transaction pooler"; false; }

# CONNECT TEST — prove the string before you commit it to a secret. Costs one connection.
# ⚠ psql IS NOT INSTALLED on this project's dev machine (verified 2026-08-15). Use the
#   node probe instead — it uses the `postgres` dep the repo already has, and unlike psql
#   it needs NO password, so it can be run against production at any time:
node tools/pooler-probe.mjs "$PROJECT_REF"
#   expect: ROUTED+RESOLVED for hr_engine_login.<ref>, exit 0
# Then, once you DO have the password, the full round trip (psql if you have it, else any
# client): select current_user, inet_server_port();  → expect  hr_engine_login | 6543
#   'user not found in the database' → wrong role before the dot (see §6b — a NOLOGIN role
#                                      looks IDENTICAL to a nonexistent one here)
#   'no tenant identifier'           → the .<ref> suffix is missing
#   'password authentication failed' → shape is RIGHT; step 1's password and this disagree

supabase secrets set --project-ref "$PROJECT_REF" HR_ENGINE_DB_URL="$HR_ENGINE_DB_URL"

# Confirm the name is present (values are never readable back — by design).
curl -s -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  "https://api.supabase.com/v1/projects/$PROJECT_REF/secrets"
# expect HR_ENGINE_DB_URL and DISCORD_WEBHOOK_URL among the names ✅ (both present 2026-08-15)
```

> **Why the port rule is enforced in three places and should stay that way.**
> `hr-accrue/index.ts:104` computes `POOLER_OK = /:6543(\/|\?|$)/.test(DB_URL)` at **module
> load**, and when it fails the pool is never constructed and every request answers
> `engine_unconfigured` ✅. That is deliberate: a session-mode (5432) connection string works
> fine in testing and only fails when the project is busy — at which point it exhausts
> `max_connections = 60` and takes the **dashboard** down with it, i.e. it breaks the tool
> you would use to fix it. **A restore is the single most likely moment for this string to
> be rebuilt by hand.** Fail-closed is the correct behaviour; do not "temporarily" relax it.

**Step 3 — redeploy the functions (mechanism B only) and prove the round trip.**

```bash
# Mechanism B only: a new project has no functions. Code is in the repo.
# Pack first — do NOT hand-edit the ?v= rule (CLAUDE.md, b332).
node tools/pack-edge.mjs
supabase functions deploy hr-accrue        --project-ref "$PROJECT_REF"
supabase functions deploy bug-report-bridge --project-ref "$PROJECT_REF"
```

Then **gate 8**: call `hr-accrue` once with a real player token and confirm a `player_ledger`
row lands and `player_state.version` bumps. An `engine_unconfigured` response means step 2
is wrong — almost always the port or the username shape.

### 6a-iv. If the roles are missing entirely (repo-rebuild path only)

Idempotent, additive, safe to run when they already exist. **Rollback:** `drop role` — but
note that dropping `hr_engine` requires its grants be revoked first, and dropping either role
while the Edge Function is live takes accrual down; do it only on a database not serving
traffic.

```sql
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'hr_engine') then
    create role hr_engine nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'hr_engine_login') then
    create role hr_engine_login login noinherit connection limit 20;
  end if;
end $$;

grant hr_engine to hr_engine_login;
grant usage on schema public to hr_engine;

-- The login role's bounds (1320-engine-login-timeouts.sql): above the worst settle, below the 30 s settle lease.
alter role hr_engine_login set statement_timeout = '15s';
alter role hr_engine_login set lock_timeout = '5s';
alter role hr_engine_login set idle_in_transaction_session_timeout = '15s';

grant execute on function public.hr_apply(uuid,int,bigint,uuid,jsonb)  to hr_engine;
grant execute on function public.hr_claim_lookup(uuid,int,text,text)   to hr_engine;
grant execute on function public.hr_level_from_xp(bigint)              to hr_engine;
grant execute on function public.hr_offline_cap_ms(uuid,int)           to hr_engine;
grant execute on function public.hr_perks_of(uuid,int)                 to hr_engine;
grant execute on function public.hr_rate_gate(uuid,int,text)           to hr_engine;
grant execute on function public.hr_seed(uuid,int,text)                to hr_engine;
grant execute on function public.hr_state_of(uuid,int)                 to hr_engine;
grant execute on function public.hr_total_level(uuid,int)              to hr_engine;
grant execute on function public.hr_xp_for_level(int)                  to hr_engine;

-- Then §6a-iii step 1 to set the password, and gate 6 to confirm zero table privileges.
```

**Then re-run gate 6** (`hr_assert_grant_hygiene`) — it is the authority on this surface and
will catch anything the block above got wrong or left over.

---

## 6b. The pooler username shape — VERIFIED, and how ✅

**Executed 2026-08-15 21:2x UTC against production, read-only.** This closes the last
`⚠ INFERRED` item in the document. `tools/pooler-probe.mjs` is the reusable form.

**The answer: `hr_engine_login.<ref>` is correct.** The inferred shape was right —
Supavisor routes on the tenant *after* the dot and resolves the role *before* it.

**The method, because it is the interesting part.** The live secret's value is deliberately
unreadable, so the shape could not be confirmed by reading the working string. But it does
not need a password: connect with a **deliberately wrong** one and read *which* error comes
back. Nothing authenticates, so nothing runs SQL, reads a row, or occupies one of
`hr_engine_login`'s 20 connection slots, and Postgres has no login lockout.

**One sample would not have been a verdict, so it was run with four controls:**

| # | Username tried | Result | What it proves |
|---|---|---|---|
| A | `hr_engine_login.<ref>` | **`28P01` password authentication failed for user "hr_engine_login"** | **THE ANSWER.** Routed, role resolved, only the password rejected |
| B | `postgres.<ref>` | `28P01`, same shape | The probe **discriminates** — a known-good username gives the same signature A did |
| C | `hr_engine_login` (bare) | `XX000 (ENOIDENTIFIER) no tenant identifier provided` | The `.<ref>` suffix is load-bearing |
| D | `nosuchrole_zzz.<ref>` | `XX000 (EAUTHQUERY) user not found in the database` | **THE CONTROL THAT MATTERS.** A nonexistent role gives a *different* error from A — so Supavisor really does resolve the role at connect time, and A's `28P01` is positive evidence rather than a generic fallback. Without this control, A proves nothing |
| E | `hr_engine.<ref>` | `XX000 (EAUTHQUERY) user not found in the database` | **A finding — see below** |

> **Control E is the one to remember at 3am.** `hr_engine` exists, but it is `NOLOGIN`, and
> the pooler reports it **identically to a role that does not exist** — *"user not found in
> the database"*. So if the URL is rebuilt with the **capability** role instead of the
> **login** role (an easy slip: they differ by one suffix and §6a-ii talks about `hr_engine`
> far more than `hr_engine_login`), the error actively points away from the real cause. You
> will go looking for a missing role that is sitting right there. **The error text does not
> distinguish "wrong role" from "no such role" — the probe's control set does.**

---

## 7. What Tyler personally must click — and nothing more

I have been strict here. Everything the Management API can do is listed as a command, not
as a click.

| # | Action | Why it cannot be automated |
|---|---|---|
| 1 | **Restore to a New Project** (dashboard → Database → Backups → Restore to a New Project) | **Verified absence, and audited rather than assumed:** the Management API spec was fetched (`https://api.supabase.com/api/v1-json`, **115 paths**) and searched for `clone` / `duplicate` / `restore-to-new` / `new_project` across every path *and* every operation body — **zero hits** ✅. The 94 `/v1/projects/{ref}/…` sub-paths were then listed and read by eye. The backup endpoints that exist are `GET backups`, `POST backups/restore`, `POST backups/restore-pitr`, `GET,POST backups/restore-point`, `GET,PATCH backups/schedule`, `POST backups/undo` — and none of them creates a project. Dashboard-only, full stop. |
| 2 | **Approve the cost estimate** on that screen | It creates a billable project. Financial consent is his, never inferred. |
| 3 | **Enable PITR** — *if he decides yes* (§8) | Technically `PATCH /v1/projects/{ref}/billing/addons` with `{"addon_type":"pitr","addon_variant":"pitr_7"}` ✅ would do it, and the Small compute upgrade the same way. **I am listing it as his action anyway because it is a recurring charge, not because the API cannot.** Say the word and it is one command. |
| 4 | **Authorise any destructive step, out loud, every time** | Mechanism A's restore, any truncate, any wipe. Stated loss → explicit yes → act. Never inferred from context or from a previous approval. |
| 5 | **Set the Edge Function secrets** on a new project (`HR_ENGINE_DB_URL`, `DISCORD_WEBHOOK_URL`) | Their values are deliberately not readable by tooling and are not in the repo. |

**Not on this list, because the API does them:** listing backups, checking project health,
in-place restore, PITR restore, measuring anything, redeploying Edge Functions, running
every gate in §6.

---

## 8. The PITR decision, priced

**Verified from this organisation's own billing API on 2026-08-15, and re-verified 20:5x UTC
the same day** ✅ — not from a docs page: PITR is offered at **7 days = $100/month**, 14 days
= $200/month, 28 days = $400/month, and `selected_addons` is still **empty** ✅ (no PITR, no
compute add-on). The same response prices compute: **Micro $0.01344/h (~$10/mo)** — what the
project runs on today, matching the `max_connections = 60` measured on the database ✅ — and
**Small $0.0206/h (~$15/mo)**. Supabase documents that PITR requires **at least Small**, so
the true incremental cost is **$100 + the $5/month Micro→Small step = ~$105/month** (Pro's
$10 monthly compute credit already offsets Micro; *the credit is documented behaviour, not
something I verified on this account*). Enabling PITR **replaces daily backups rather than
adding to them**, so there is no double charge and the 7-day window is the same span you
have now.

**The recommendation, in one paragraph.** Today PITR is **not worth $100/month and I am not
going to upsell it**: the database is a *cache* of client-authored saves — every player's
browser holds their own copy, `game_saves` is 6 rows / 464 kB, and losing a day of it costs
a beta that is scheduled to be deleted anyway. The moment the cutover completes that
argument inverts completely and there is no gradual middle: the server becomes the sole
record of every player's progression, `game_saves` becomes worthless, and the accepted loss
window goes from "a day of a disposable beta" to **"up to 23 hours 59 minutes of every
living player's real progress, with no client copy to reconcile from"** — and because the
backup window is fixed at ~10:27 UTC and cannot be moved on Pro (HTTP 402, Enterprise-only
✅), you do not even get to choose how bad that is. PITR takes that from ~24 hours to a
**worst-case RPO of about 2 minutes** (Supabase archives WAL on a 2-minute interval, sooner
under load), and it is the only thing that does. It also buys a second, less obvious thing
this project currently lacks: **restore points and undo** — the endpoints exist in the API
but answer HTTP 400 here (§1), which almost certainly means they arrive with PITR, and they
are what makes an in-place restore reversible instead of a one-way door. **So: switch PITR-7
on as part of the cutover checklist — after the restore drill in §9 has been rehearsed and
before the first real player progression is written to `player_state` — and not a day
earlier.** ~$105/month against "every player loses everything and we have no recovery path"
is not a close call once the sole-record property is live; against a beta with a client-side
copy, it is ~$105/month for nothing. One number to hold onto: **~$105/month is roughly
$3.45/day, and the thing it prevents is losing a day.**

> **The trigger is closer than it was this morning.** `player_state` is no longer empty — 2
> rows, 29 ledger rows, 30 skill rows ✅. Those are test-generated and still disposable, so
> the recommendation does **not** change today. But the condition this paragraph defers to
> ("before the first real player progression") is no longer months away; it is the cutover
> itself, and the cutover is the nearest gate in this document. **Decide PITR before the
> wipe-and-launch, not after** — after is when it is already too late to have protected the
> first day.

---

## 9. The rehearsal — how to prove any of this, safely  **ATTEMPTED 2026-08-15 — BLOCKED AT STEP 2**

> ## ⛔ THE DRILL DID NOT RUN. THE BACKUP IS STILL UNTESTED.
>
> **Attempted 2026-08-15 ~21:15–21:40 UTC with Tyler's explicit authorisation** ("Let's do
> option 1 until we launch"), covering both billable steps on the clone. **It stopped at
> step 2, which is the one step no amount of engineering removes: creating the clone is a
> dashboard action and there is no API for it.** Everything that did not require the clone
> was executed and is recorded in §9a. **RTO remains UNMEASURED and the restore mechanism
> remains 0% proven** — see §12, which is unchanged on the line that matters.
>
> **What Tyler must click, precisely** (this is the whole blocker, and it is ~90 seconds):
>
> 1. https://supabase.com/dashboard/project/nezapsylztqbbwuwembx/database/backups/scheduled
> 2. Find the row **`1381873494` — 2026-08-15 10:26:47 UTC** (the newest `COMPLETED`).
> 3. Click **Restore to a New Project** on that row *(NOT the plain "Restore" button —
>    that one is the in-place mechanism A and it OVERWRITES production).*
> 4. Approve the cost estimate. Expect **~$0.014/hour** (Micro, mirrored from the source) —
>    **about $0.04 for a three-hour drill.** If the screen shows a number materially larger
>    than that, stop and say so; the estimate screen is authoritative and the API is not.
> 5. Paste the new project ref back. Everything after that point is automatable and §9a's
>    remaining gates run against it unattended.
>
> **Re-audited today rather than inherited** ✅: the Management API spec was re-fetched
> (`https://api.supabase.com/api/v1-json`, **115 paths**, 334 kB) and re-searched for
> `clone` / `duplicate` / `restore-to-new` / `new_project` / `copy` across every path and
> every operation body — **zero hits**, unchanged from the 2026-08-15 audit. `POST
> /v1/projects` was read field-by-field: its body is
> `db_pass, name, organization_id, organization_slug, plan, region, region_selection,
> kps_enabled, desired_instance_size, template_url, release_channel, postgres_engine,
> high_availability` — **no backup or source-project parameter exists**, so a clone cannot be
> expressed as a project creation either. The three `restore` endpoints that do exist
> (`/database/backups/restore`, `/restore-pitr`, `/v1/projects/{ref}/restore`) all target an
> **existing** ref and would therefore have to be pointed at production. **They were not
> called and must not be.**
>
> **Explicitly rejected rather than overlooked: `create_branch`.** A Supabase branch replays
> *migrations* into a fresh database and carries **no production data** — it would have
> proven the schema half, which §2a already proves by execution, while proving **nothing**
> about whether a backup hands the rows back. Substituting it would have produced a green
> drill report for an untested backup, which is worse than no drill.

**This is the item that closes the durability blocker. Everything above is a plan until it
runs once.** It is deliberately designed to touch production zero times.

**Cost — priced from the billing API, and it is the most surprising number in this
document.** Mechanism B mirrors the source's compute, and the source is **Micro at
$0.01344/hour** ✅. A clone alive for **three hours costs about four cents** ($0.040), plus a
prorated slice of 2 GB of gp3 disk — call the whole drill **well under $1**. The organisation
is already on Pro, so there is no second subscription fee; the marginal cost is compute-hours
and disk only.

> **This reframes the entire durability blocker.** The reason no restore has ever been tested
> was implicitly assumed to be cost. It is not — it is **~$0.04 and one dashboard click**.
> The only real inputs are Tyler's approval and 60–90 minutes of mostly-waiting. *Confirm the
> figure on the cost-estimate screen before approving (§7 item 2) — the API prices compute,
> not the clone flow's own estimate, and the screen is authoritative.*

**Estimated wall-clock:** 60–90 minutes, most of it waiting. **UNMEASURED — the first run
is what produces the real RTO, and recording it is the point.**

1. **Pre-flight (no cost).** `node tests/schema-drift.mjs` and `node tests/restore-census.mjs`
   both green. Re-measure production counts (`how_to_remeasure`) so the drill has a target
   to diff against. ✅ *schema-drift green 2026-08-15 20:5x.* ⚠ *restore-census is **RED** —
   `hr_unlocks` is unclassified (§2b). **Classify it before the drill**, or the census cannot
   serve as the diff target the drill needs.*
2. **Tyler clicks Restore to a New Project** on the newest backup (§7 item 1). Nothing about
   production changes; the source project stays live and serving players throughout.
3. **Disarm cron on the clone immediately** (§4d step 4).
4. **Run gates 1–8 against the clone.** Record every number. Gate 7 is the one most likely
   to fail and the one worth the whole exercise.
5. **Diff the clone against the production census.** Any table where the clone is short is a
   finding; write it into `tests/restore-census.baseline.json`.
6. **Record the measured RTO** — backup age at restore, wall-clock to `ACTIVE_HEALTHY`,
   wall-clock to all gates green — in this document and in `restore_drill` in the census
   baseline.
7. **Delete the clone.** ⚠ Deleting a project permanently destroys its backups too
   (documented). Explicit authorisation, as with any destructive step.
8. **Set `restore_drill.last_executed`** in `tests/restore-census.baseline.json`. The census
   prints `NEVER EXECUTED` on every run until it is set — deliberately, so that the gap
   cannot go quiet.

**Repeat cadence once it works:** before the cutover, and after any change to the auth
schema, the role setup, or the Edge Function's connection path.

### 9a. Results — 2026-08-15 attempt

**Reading rule for this table: a gate marked ✅ was run against PRODUCTION, not against a
restored clone.** That proves the *gate* works and gives the drill its diff target. It does
**not** prove the restore, because there was no restore. Only the "clone" column can do that,
and every row in it is blank.

| Step | Phase | Wall clock | Verdict |
|---|---|---|---|
| 1 | Pre-flight: `schema-drift`, `restore-census`, live census | ~6 min | ✅ **PASS** |
| 2 | **Create clone from backup `1381873494`** | — | ⛔ **BLOCKED — dashboard-only, no API. Drill ends here.** |
| 3 | Disarm cron on clone | — | not reached |
| 4 | Gates 1–8 against the clone | — | not reached |
| 5 | Diff clone vs production census | — | not reached |
| 6 | **Measured RTO** | — | ⛔ **STILL UNMEASURED** |
| 7 | Delete clone | — | not reached — **no clone was ever created, so nothing was deleted and nothing was billed** |
| 8 | Set `restore_drill.last_executed` | — | **deliberately NOT set** — the census must keep printing `NEVER EXECUTED`, because it has never been executed |

**Gates, as run against production 2026-08-15 21:1x–21:3x UTC (read-only):**

| Gate | What | Production | Clone |
|---|---|---|---|
| 1 | Schema digest | ✅ `f166dc74f8e0…`, matches baseline | — |
| 2 | Catalogues | ✅ 426 / 344 / 222 / 99 / 34 / 51 / 61 — all seven exact | — |
| 3 | `auth.users` | ✅ **8** | — |
| 4 | Progression as a set | ✅ state 2 · skills 30 · inventory 11 · equipment 2 · farm 8 · progress 3 · **ledger 29** (non-empty alongside a non-empty `player_state` — the §2c trap is satisfied) | — |
| 5 | Retention armed | ✅ **9/9** cron jobs present and `active = true`, including `hearthrise-leaderboards` | — |
| 6 | Grants + RLS | ✅ `hr_assert_grant_hygiene(true)` returns **every finding array empty** except the known un-editable `supabase_admin:public` residual; `hr_engine` table privileges = **0**; execute surface = **exactly the 10 allowlisted functions**, verified by signature | — |
| 7 | Engine can connect | **PARTIAL.** The password reset itself needs a restored database and was **not** run — nothing was written to production. But every *checkable* half passed: `pg_authid` shape ✅ (`hr_engine_login` LOGIN / NOINHERIT / connlimit 20 / SCRAM-SHA-256; `hr_engine` NOLOGIN, `rolpassword` **null**), membership ✅, the 10-function surface ✅, and **the pooler username shape is now VERIFIED rather than inferred (§6b)** | — |
| 8 | Player round-trip | ⛔ untestable without a restore target — unchanged | — |

**Cost actually incurred: $0.00.** No project was created, so nothing was billed. The ~$0.04
estimate is untested and remains an estimate.

**What was fixed along the way:**

* **The last inferred line in the document is now measured** — §6b. This was worth the
  evening on its own: it is the line most likely to be wrong at 3am and the one hardest to
  check *during* an incident.
* **`tools/pooler-probe.mjs`** — the check is now automated, not just answered. It needs no
  password and no clone, so it can be re-run against any project at any time, and it is the
  post-restore verification for §6a-iii step 2.
* **§6a-iii step 2 was unrunnable as written** — it specified `psql`, which is **not
  installed** on this project's dev machine. A DR step that cannot execute on the machine
  the responder is sitting at is not a DR step. Replaced with the node probe.
* **The §9 pre-flight blocker cleared itself** — `restore-census` was RED on `hr_unlocks`
  when this section was written; it is now **green** (exit 0, 67 tables, 22 seeded,
  `hr_unlocks` classified `seeded`, 61 = 61). The census can now serve as the drill's diff
  target, which was step 1's stated prerequisite.

**Stale figures corrected in `tests/restore-census.baseline.json`'s production block:** it
still records `player_ledger = 3` and `display_names = 6`; production measured **29** and
**7** tonight. Not a fault — the baseline records when it was last measured — but the drill's
diff target must be the live numbers above, not the baseline's.

### 9b. The PITR drill, scripted — READY, NOT RUN (it needs PITR on, Tyler's spend)

*Added 2026-11-19 (lane/c-ops-gates). Costs nothing today: every step that spends is Tyler's
click, and the script refuses to start while PITR is off.* The daily-backup drill (§9) proves
a restore carries rows; this one proves the thing PITR is bought for: **the database comes
back as it was at a chosen second, and nothing after it.** It needs a clock in the data, and
the data has two: `hr_tick_cron_log` (a row every tick fire, 10 s, indexed on `at`) and
`hr_ops.capacity_samples` (a row a minute, `1002-ops-capacity-sample.sql`). The script is
`tools/pitr-drill.local.mjs`; its `--selftest` (the verdicts on planted rows, the read-only
filter, both refusals) is green and runs with no token.

| Step | Who | What | Touches |
|---|---|---|---|
| 0 | Tyler | Add-ons → Point in Time Recovery, 7 days (§8: ~$100/month + Small). Wait 15 min for the first WAL archive. | billing (his yes) |
| 1 | agent | `node tools/pitr-drill.local.mjs --preflight` — refuses with exit 3 while PITR is off. Picks **T = now − 10 min** (whole second), records production's last marker row at or before T and the first after it (both series), and the census, to `~/.hearthrise/pitr-drill-<T>.json`. | production, **read-only** (SELECT filter) |
| 2 | Tyler | Dashboard → Database → Backups → Point in time → **Restore to a NEW project** at T (UTC). **Never the in-place restore**: it overwrites production. Confirm the cost screen (a Small clone for 3 h is cents). | a new project (his yes) |
| 3 | agent | The moment it is `ACTIVE_HEALTHY`: `--disarm <clone-ref>` — unschedules every cron job and turns the tick off **on the clone**, so it never posts to production's edge. Refuses production's ref and any project created before the plan. | the clone only |
| 4 | agent | `--verify <clone-ref>` — read-only. PASS when the clone holds the last row before T and not the first after it, in both series: the recovery point is inside one tick fire of T. Prints the measured **RPO** (T minus the clone's newest marker), the **RTO** upper bound (clone created → verify), and the census beside production's. A clone made from a daily backup fails here, on purpose. | the clone, read-only |
| 5 | agent | Run gates 1–8 (§6) against the clone; gate 7 (the engine role's password) as in §6a. | the clone |
| 6 | agent | Record in `tests/restore-census.baseline.json` `restore_drill`: `last_executed`, mechanism "PITR restore to a new project", RPO, RTO. The census stops printing NEVER EXECUTED. | repo |
| 7 | Tyler | Delete the clone. ⚠ Destructive (it deletes the clone's backups); his explicit yes, every time. | the clone |

**What PASS means and does not.** It proves the WAL replay stops where it was asked to, on
this project, end to end, and measures the RPO and an RTO bound for real. It does not prove an
in-place restore (never drilled: it would have to target production) or the restore of
`auth.users`' secrets (gate 7 covers the role password; the JWT keys are platform-held).

**Repeat:** after PITR is turned on, before the Steam EA wipe-and-launch, and after any change
to the auth schema, the roles or the edge's connection path.

---

## 10. RTO / RPO — stated honestly

| Scenario | RPO (data lost) | RTO (time to serving) | Verified? |
|---|---|---|---|
| Today, daily backup, mechanism A | 0 → 23h59m depending on the hour | unknown | **NOT MEASURED** |
| Today, daily backup, mechanism B | same | ~15–30 min provisioning + reconfiguration | **ESTIMATED, NOT MEASURED** |
| With PITR-7 | **~2 minutes worst case** | as above | not applicable — PITR is off |
| Repo rebuild, no backup | **everything in the 36 restore-only tables, and every player account** | ~10 min to apply the chain | schema half ✅ verified; the rest is total loss |

**Every "unknown" in that table is closed by running §9 once.** A number you have not
measured is a hope.

---

## 11. Capacity — because a restore you cannot afford to take is not a plan

Measured 2026-08-15, **all figures below re-measured 20:55 UTC** ✅.

* **The disk is 2 GB, not 8 — and this is the number that binds.** `GET
  /v1/projects/{ref}/config/disk` → `{"size_gb": 2, "iops": 3000, "type": "gp3",
  "throughput_mibps": 125}` ✅, and `/config/disk/util` → **425.7 MiB used of 1.93 GiB
  (21.5%), 1.52 GiB free** ✅ — up **704 kB in ~10 hours**, i.e. flat. Note the gap:
  `pg_database_size` says **21 MB** but the filesystem holds **425.7 MiB** — WAL, catalog and
  logs are the rest, and *the disk fills on the filesystem number, not the database one*.
  `/config/disk/autoscale` returns all nulls ✅ — **no custom autoscale policy is
  configured**, so the platform default applies and the ceiling is whatever Supabase grows it
  to, billed per GB. Do not plan against 8 GB.
* **Database: 21 MB** (`pg_database_size`, was 20 MB this morning). The 244 MB /
  94%-`game_events` incident is fully resolved: `game_events` is **5,174 rows / 1,136 kB**,
  down from 1,598,269 rows / 229 MB. It remains the largest table in the database and is
  **5.4% of it**, versus 94% at the incident.
* **The retention fix is working, and by a factor nobody should have to guess at.** Rows per
  day, by day: **2026-08-11: 5,089** (the day the cap landed) → **08-12: 14** → **08-13: 6**
  → **08-14: 11** → **08-15: 54**. The 08-15 figure is **~5× the settled rate and it is
  explained, not mysterious** — the race test and the new activity/gold/claim verbs shipped
  today and each writes events. Taking the honest worst case of **54 rows/day across 8 users
  ≈ 6.8 rows per player per day** (rather than the settled 1.4), 100× players is
  600 × 6.8 × 7-day retention ≈ **28,600 rows ≈ 3.7 MB steady state**. Still nothing. Against
  a prior rate near 400,000 rows/day this remains a **~7,400× reduction**. No action —
  **but 08-15 is the first day since the cap that the rate rose, so the next reading is worth
  taking rather than assuming.**
* **`player_ledger` is the table that will actually grow, and its policy already exists** —
  `hr_ledger_config.retain_days = 90`, with `hr_ledger_prune` rolling aged rows up into
  `player_ledger_rollup` (per user/slot/month/kind, gold in and out) before deleting them.
  That is the right shape: aggregates and value transfers, never per-tick.
  At **215 bytes/row** measured, and ~300 ledger rows per active character per day:

  | players | `player_ledger` at 90 days | against a 2 GB disk holding 425 MiB already |
  |---|---|---|
  | 6 (today) | ~35 MB | fine |
  | 60 (10×) | ~350 MB | ~775 MiB total — **~40% of the disk**, comfortable but no longer trivial |
  | 600 (100×) | **~3.5 GB** | **exceeds the whole 2 GB disk on its own.** Autoscale would grow it and bill for it; this is a cost event, not an outage, but it is a cost event nobody has budgeted |

  **That is the capacity headline: the first thing to outgrow this project is
  `player_ledger` against a 2 GB disk, and it happens somewhere between 10× and 100×
  players.** The lever is `hr_ledger_config.retain_days` (30 from 1611; 90 before) — halving it halves the
  table, and the rollup already preserves the aggregate history that matters. Revisit that
  number before 100×, not during it.

  **A second finding worth acting on before 100×, not after:** `hr_ledger_prune(20000)` runs
  hourly, and its `limit` is per invocation ✅ — a hard ceiling of **480,000 rows/day**. At
  600 players that is a budget of **800 ledger rows per character per day**. Realistic load
  (~300) fits with room; the worst case the design permits (`ACCRUE_MIN_MS` = 60,000 ⇒ one
  accrual per minute ⇒ 1,440/day) **does not** — past day 90 the arrival rate would exceed
  the prune rate and the table would grow without bound. The fix when it is needed is one
  number (`p_limit`, or the cron frequency), which is why this is a note and not a blocker.
  **Add it to the observability list: alert when `player_ledger` row count rises for 7
  consecutive days.**

* **Retention coverage — every growing table, audited 2026-08-15 20:5x UTC** ✅. The rule is
  that an append-only table ships its retention policy in the migration that creates it. Here
  is where that actually stands, measured rather than assumed:

  | Table | rows | Policy | Enforced by | Verdict |
  |---|---|---|---|---|
  | `game_events` | 5,174 | 7 days | `trim-game-events` cron → `hr_trim_game_events(7)` | ✅ covered, ran 03:00 today |
  | `player_ledger` | 29 | 30 days + rollup (1611) | `hr-ledger-prune` hourly, `hr_ledger_prune(20000)` | ✅ covered |
  | `player_intents` | 22 | 24 h (floor 1 h) | `hr-intents-prune` hourly | ✅ covered |
  | `player_progress` | 3 | 31 d, **periodic rows only** (`period_key <> ''`) | `hr-progress-prune` daily | ✅ correct — permanent progress is deliberately never pruned |
  | `hr_rejections` | 2 | 180 d (floor 30 d) | `hr-rejections-prune` daily | ✅ covered |
  | `chat_messages` | 8 | 60 d | `trim-chat-messages` cron | ✅ covered |
  | `hr_rate_counters` | 145 | none needed — bounded by PK | upsert on `(user_id, bucket)` | ✅ bounded by design, not append-only |
  | `session_claims` | 6 | none needed — `primary key (user_id)` | one row per user | ✅ bounded |
  | `player_ledger_rollup` | 0 | **none — and this is the deliberate one** | — | ⚠ see below |
  | `maintenance_log` | 112 | 180 d | inside `hr_cron_health`, hourly | ✅ **staged**, see below |
  | `maintenance_alerts` | 13 | 180 d, **acked only** | inside `hr_cron_health`, hourly | ✅ **staged**, see below |
  | `hr_db_samples` | — | 30 d | inside `hr_db_sample`, hourly | ✅ **staged** — new table, born with its policy |
  | `bug_reports` | 27 | **NONE** | — | ⚠ gap, low severity — deliberately, see below |

  **`player_ledger_rollup` having no prune is correct** — it is the *destination* of the
  ledger prune and exists to outlive the rows it summarises. But it is not free:
  `primary key (user_id, slot, month, kind)` means it grows by *players × slots × kinds* rows
  **every month, forever**. At 600 players × 3 slots × ~6 kinds that is **~11k rows/month,
  ~130k rows/year (~28 MB/year)** — slow, bounded per month, and it should be a conscious
  decision rather than a discovery in year two. **Recommendation: none today; revisit when
  `player_ledger_rollup` passes 100k rows.**

  **The three `NONE` rows are a real gap and a small one.** `maintenance_log` grows at
  **~25 rows/day** ✅ (hourly cron-health plus the daily jobs) — about **9k rows/year**,
  under 2 MB, and it does not scale with players. `maintenance_alerts` and `bug_reports` grow
  slower still. **None of these blocks cutover.** But all three are observability tables that
  will be read during an incident, and an unbounded table with no stated policy is exactly
  the shape that produced the `game_events` incident — the difference is three orders of
  magnitude in rate, not in kind. **Recommended (P3, Backend Architect's call since it is a
  migration): one `hr_maintenance_prune()` retaining 180 days of `maintenance_log` and acked
  `maintenance_alerts`, on the existing 04:xx cron slot.** Explicitly NOT recommended for
  `bug_reports` — those are player-reported evidence and should be curated, not aged out.

  > **RULED AND BUILT — `supabase/migrations/2026-09-03-cron-health-generalized.sql` (staged,
  > REVIEW-ONLY, not yet applied).** The retention is exactly as recommended: **180 days** of
  > `maintenance_log`, 180 days of **acked-only** `maintenance_alerts` (an open alarm is never
  > aged out — that would be deleting the evidence of the thing being watched for), and
  > `bug_reports` untouched. **One deviation, and it is location, not policy:** it runs inside the
  > hourly `hr_cron_health` rather than as a new `hr_maintenance_prune()` on a new cron slot. Two
  > DELETEs against tables holding hundreds of rows do not need their own schedule, and a scheduled
  > job is a thing that can silently stop — which is check (b) of the very function it would sit
  > beside. Same policy, one fewer moving part, one fewer name in `cron.job`.
  > That migration also generalises the detector itself (it alarmed on the size of ONE hardcoded
  > table) to database size + growth rate, per-table size + growth + row delta, connection headroom
  > against `max_connections`, and an escalation for a job that has **never** run — the four signals
  > this audit and the b319 post-mortem both name. Guarded by `tests/cron-health.mjs`.
* **Connections: 60 max, 24 in use** ✅ — `ci_micro.connections_direct = 60` from the billing
  API matches the database exactly. Pooler allows 200. The hard rule in design §2a-ii
  (port 6543, never 5432) is what keeps this from being the first thing to break, and §5
  item 5 is where a restore could quietly violate it. **The pooler is correctly configured
  today** ✅ — `GET /config/database/pooler` returns `pool_mode: "transaction"`, port
  **6543**, host `aws-1-us-west-2.pooler.supabase.com`, SCRAM auth. Re-verify that after
  any restore: a new project gets a new pooler host, and rebuilding `HR_ENGINE_DB_URL`
  against port 5432 would work in testing and exhaust the pool in production.

* **Connection headroom against the 80-calls/min/user ceiling — the number that was missing,
  and it bites before the disk does.** The binding limit is **not** `max_connections = 60`;
  it is **`hr_engine_login`'s `connection limit 20`** ✅, which is the whole point of that
  setting — the engine cannot starve PostgREST, `pg_cron` or the dashboard no matter how
  badly it behaves. Grounding the model in a measured figure rather than a guess:
  **`hr_apply` mean execution 28.7 ms over 29 real calls, max 142.7 ms** ✅
  (`pg_stat_statements`; the multi-second entries in that view are the deliberate
  lock-contention race test, not representative). At 20 backend connections and 28.7 ms per
  transaction, the engine's theoretical ceiling is **~700 accruals/second** with perfect
  packing — call it **~500/s** with realistic scheduling slack.

  | players | at the permitted 80 calls/min/user | connections needed at 28.7 ms | vs `connlimit 20` |
  |---|---|---|---|
  | 6 (today) | 8/min = 0.13/s | ~0.004 | 0.02% — irrelevant |
  | 60 (10×) | 4,800/min = 80/s | **~2.3** | 11% — comfortable |
  | 600 (100×) | 48,000/min = 800/s | **~23** | **EXCEEDS 20 — saturated** |

  **So the engine's connection budget is exhausted somewhere around 520 concurrent players
  sustaining the maximum rate the rate-limiter permits.** Two honest caveats, both of which
  make this less alarming than the table looks: 80 calls/min/user is the *rate-limit ceiling*,
  not expected play — a real idle-game client sends far fewer — and saturation here degrades
  as queueing at the pooler (slower accruals), **not** as an outage, because Supavisor holds
  the clients rather than erroring. **This is a P2 to revisit before 100×, not a blocker for
  cutover at 6–60 players.** The lever is one number (`connection limit` on
  `hr_engine_login`, with `max_connections` 60 as the true wall and 24 already in use, so
  there is room to raise it to ~30 without touching compute). **Add to the observability
  list: alert when `hr_engine_login`'s concurrent connection count exceeds 15** — that is the
  early warning, and it is currently unmonitored.

  > **Do not "fix" this by raising `max: 2` in `hr-accrue/index.ts`.** That constant is per
  > warm isolate and is correct at 2 (an invocation runs at most two transactions, never
  > concurrently). Raising it multiplies isolates × connections and would exhaust
  > `connlimit 20` at *fewer* players, not more.
* **Query cost, stated honestly.** The daily-budget sum
  (`hr_day_budget_used`: `user_id = ? and slot = ? and at >= ? and at < ?`) is matched
  exactly by `player_ledger_user_idx (user_id, slot, at DESC)` — leading equality columns
  then a range, which is the right index for that predicate. **But `EXPLAIN` on production
  today returns a Seq Scan (cost 1.10) because the table holds 3 rows** ✅, which is correct
  planner behaviour and proves nothing either way. **The access path must be re-measured at
  real volume; it is not verified today and I will not claim it is.**
* **Advisors, run 2026-08-15** ✅: security **0 ERROR** (79 WARN, 12 INFO — dominated by
  `authenticated_security_definer_function_executable`, which is this architecture working
  as designed); performance **0 ERROR** (42 `multiple_permissive_policies`, 30
  `auth_rls_initplan`, 9 unused indexes, 7 unindexed FKs). **Every one of the 30
  `auth_rls_initplan` warnings is on a legacy table the cutover wipes** — `game_saves`,
  `game_events`, `chat_messages`, `clan_*`, `market_*`, `session_claims` — and none is on a
  `player_*` table, because `player_tables_rls_initplan` already fixed those. **Do not spend
  effort there.**

---

## 12. NOT EXECUTED — the honest register

Kept so that nobody reads this document as a completed capability.

**Restore-readiness re-scored 2026-08-15 21:4x UTC, after the blocked drill.** Of the eight
verification gates in §6, **six are proven against production** (1–6, all re-measured ✅
tonight), **one is now proven in every half that does not require a restored database**
(7 — the role shape, the membership, the 10-function surface and, new tonight, **the pooler
username shape, which is no longer inferred**: §6b), and **one remains untestable without a
restore target** (8). The gates are ~90% proven *as checks*, up from ~75%.

**But the number that matters has not moved at all: the thing they check — that Supabase
hands the rows back — is still 0% proven.** Tonight closed every remaining item that could be
closed without a clone, which has the uncomfortable effect of making the single remaining gap
*more* conspicuous rather than less: **preparation is now essentially complete, authorisation
exists, cost is ~$0.04, and the capability is still untested because of one dashboard click.**
Do not let the volume of ✅ above read as readiness. **A backup nobody has restored is a
rumour, and this project's is still a rumour.**

| | Why not |
|---|---|
| **Any restore, of any kind** | **STILL THE OPEN BLOCKER, and now for one reason only: the click.** Authorisation exists (Tyler, 2026-08-15, both billable steps on the clone). Cost is ~$0.04. The drill was attempted the same evening and **stopped at step 2 — restore-to-a-new-project has no Management API, re-audited across all 115 paths today.** Nothing else stands in the way. §9's box has the exact five-step click. |
| ~~**The pooler username shape for a custom role**~~ | ✅ **CLOSED 2026-08-15 by execution.** `hr_engine_login.<ref>` confirmed, with four controls including the one that makes it a verdict. §6b. Automated as `tools/pooler-probe.mjs`. |
| ~~**`hr_unlocks` DR classification**~~ | ✅ **CLOSED.** Census green: 67 tables, 22 seeded, 61 = 61. |
| **Creating a project or a branch** | Out of scope for this task and billable. |
| **Enabling PITR** | A recurring charge. §8 is the recommendation; the decision is Tyler's. |
| **The §9 rehearsal** | Needs mechanism B, which needs a dashboard click and a cost approval. |
| **RTO measurement** | Falls out of the rehearsal. Every "unknown" in §10 closes with one run. |
| **`hearthrise-leaderboards` in a rebuilt DB** | PGlite cannot host `pg_cron`; the cause is proven ✅ but the job's presence after a *real* rebuild is gate 5, by hand. |
| **`player_ledger` access path at volume** | 3 rows today. Re-measure post-cutover. |

---

## 13. Currency audit — every section walked against production, 2026-08-15 20:55 UTC

The failure mode this table exists to prevent: a DR document that reads authoritative and is
quietly six migrations out of date. **Twelve migrations landed on 2026-08-15/16 and four
sections were already wrong.** Re-run this walk after any migration batch.

| § | Claim | Verdict | Note |
|---|---|---|---|
| 0 | Summary | **STALE → FIXED** | seeded 21→22; `player_*` no longer empty |
| 1 | 8 daily backups, all COMPLETED | **VERIFIED-CURRENT** | re-fetched; identical, cadence gap ≤24h03m |
| 1 | Backup schedule is Enterprise-only (HTTP 402) | **VERIFIED-CURRENT** | unchanged |
| 1 | `hr_engine_login` password set | **STALE METHOD → FIXED** | `pg_roles` cannot answer this; `pg_authid` can. `hr_engine` has *no* password |
| 1 | Restore points unavailable (HTTP 400) | VERIFIED-CURRENT (asserted from prior run, not re-fetched) | |
| 2a | Digest `df0fbe3178…`, 75/171/74/102… | **STALE → FIXED** | now `f166dc74f8e0…`, 76/175/75/103/15/187/447/67/1 |
| 2a | `production_only: NONE` | **VERIFIED-CURRENT (counts)** | object-level delta still last proven 2026-08-14 |
| 2b | Census green, 21 seeded, 66 tables | **STALE → FIXED** | census is **RED**: `hr_unlocks` unclassified; 22 seeded, 67 tables |
| 2c | Group A row counts all 0 | **STALE → FIXED** | every progression table now non-zero |
| 2c | Group C operational counts | **STALE → FIXED** | + `hr_rate_counters` is UNLOGGED (restores empty) |
| 2d | `auth.users` = 8, 17 FKs | **VERIFIED-CURRENT** | count re-confirmed 8 |
| 3 | The four things a restore must carry | **VERIFIED-CURRENT** | unchanged and still correct |
| 4a | Classify-before-restore triage | **VERIFIED-CURRENT** | health endpoint all four services healthy |
| 4b | Mechanism A vs B comparison | **VERIFIED-CURRENT** | API surface unchanged |
| 4c / 4d | The restore procedures | **UNTESTABLE-WITHOUT-RESTORE** | the open blocker |
| 5 | Ref-change checklist | **STALE → FIXED** | `hr-accrue` v12 → **v22**; secret names re-confirmed present |
| 6 gates 1–3 | | **STALE → FIXED** | digest, `hr_unlocks`, `reltuples` trap |
| 6 gate 4 | progression as a set | **VERIFIED-CURRENT** | and now actually exercisable — the tables have rows |
| 6 gate 5 | 9 cron jobs | **VERIFIED-CURRENT +** | all 9 present, active, **zero failures in 48h** |
| 6 gate 6 | `hr_engine` zero table privileges | **VERIFIED-CURRENT** | confirmed 0 after b353 |
| 6 gate 7 | custom-role reset | **VERIFIED-CURRENT** | role shape / membership / 10-fn surface all re-measured ✅; the password reset itself needs a restore target |
| 6b | Pooler username shape | **INFERRED → VERIFIED ✅** | `hr_engine_login.<ref>`, 4 controls, `tools/pooler-probe.mjs`. **The last inferred line in the document** |
| 6 gate 8 | player round-trip | **UNTESTABLE-WITHOUT-RESTORE** | |
| 7 | What Tyler must click | **VERIFIED-CURRENT +** | API re-audited today: 115 paths, still zero clone endpoints; `POST /v1/projects` has no source-backup field |
| 8 | PITR $100/mo | **VERIFIED-CURRENT +** | + $5/mo Micro→Small = **~$105/mo**; trigger is nearer |
| 9 | The rehearsal | **ATTEMPTED → BLOCKED AT STEP 2** | §9a records per-gate results, $0.00 billed, **RTO still unmeasured** |
| 10 | RTO/RPO | **UNTESTABLE-WITHOUT-RESTORE** | every "unknown" closes with one drill |
| 11 | Capacity | **STALE → FIXED** | disk/db/events refreshed; **connection model added**; retention coverage audited |

---

## Appendix — the guards that keep this document from going stale

* `tests/schema-drift.mjs` — the repo rebuilds the schema to a pinned fingerprint.
  `--mutate` proves it sees failure (7 planted defects).
* `tests/restore-census.mjs` + `tests/restore-census.baseline.json` — **new.** Which rows a
  rebuild gives back and which only a backup has; pins all 22 seeded catalogues and 8 cron
  jobs; **fails the build on a new table whose DR class nobody has decided**. `--mutate`
  proves it sees failure (5 planted defects, 4 caught by the census and 1 deliberately
  caught upstream — see below).
* `tools/gen-catalogues.mjs --check` — content drift in the generated catalogues. Stronger
  than any count; do not duplicate it.
* `hr_assert_grant_hygiene()` — nightly on `pg_cron`, owns grants and role capability.
* `tools/pooler-probe.mjs` — **new.** Proves a pooler username shape **without a password**,
  so it is safe against production and runnable during an incident. Carries its own controls
  (a known-good role, a bare username, a NOLOGIN role and a nonexistent one), so a single
  green line is a verdict and not a sample. Run it after any restore, before setting
  `HR_ENGINE_DB_URL`. Not part of the smoke suite — it makes a real network connection.

> **One finding from building the census, recorded because the *shape* of it recurs.**
> The plan was to prove the count-pin bites by shrinking `hr_castle_items` — the catalogue
> that `server-authority.md` §3.4 records as having no drift guard. It was caught, but **by
> `2026-08-08-clan-seat.sql`'s own self-check, not by the census** — so as a proof of *this*
> guard it was worthless, and had it been left there this file would have shipped with a
> mutation that validated somebody else's assertion. That self-check reads `if v_n < 34`: a
> **floor**, not an equality. So a catalogue that *shrinks* fails the migration and a
> catalogue that **grows** applies perfectly clean. The mutation is now a **pair** — shrink
> (caught upstream, by design) and grow (caught only by the exact count pinned here) — and
> the census carries the only guard that covers the second direction. §3.4's claim was
> right about content drift and wrong about count drift, and the difference was only
> visible by executing the mutation instead of reasoning about it.

---

## 14. Capacity & health baseline — measured 2026-09-18, BEFORE the world tick

Everything in this section was read from production `nezapsylztqbbwuwembx` through the
read-only management query endpoint (the `tools/vitals.mjs` pattern: token read as file
bytes from `~/.supabase-token`, never printed, never in argv), between 01:10 and 01:35 UTC
on 2026-09-19. **No statement in this section wrote anything.** It exists because
`docs/planning/WORLD_TICK_DESIGN.md` is about to change the write pattern from "a burst on
claim" to "a steady small write per 10 s per active character", and §11's baseline is from
2026-08-15 with a ledger row size that has since nearly doubled.

Read §11 first; this section supersedes its *numbers* and keeps its *shape*.

### 14a. Size — the database is healthy and the `game_events` incident stayed fixed ✅

`pg_database_size` = **49,908,883 B (47.6 MB)**. The 244 MB / 94%-`game_events` incident is
still resolved and has stayed resolved for a month: `game_events` is now **329 rows /
256 kB**, i.e. **0.5% of the database**, running at **~45 rows/day** across all players.
Retention is not merely configured, it is *firing* — `maintenance_log` holds 7
`trim-game-events` runs in the last 7 days.

Top tables by `pg_total_relation_size`:

| Table | total | heap | index | live rows | measured row bytes (`pg_column_size`) |
|---|---|---|---|---|---|
| `player_ledger` | **11.94 MB** | 9.25 MB | 2.65 MB | 22,170 | **407 B** (538 B/row all-in) |
| `player_intents` | 1.23 MB | 0.41 MB | 0.78 MB | 610 | 145 B |
| `hr_combat_xp_credit_log` | 1.09 MB | 0.17 MB | 0.88 MB | 696 | 128 B |
| `hr_db_samples` | 0.61 MB | 0.55 MB | 0.03 MB | 464 | 1,103 B |
| `hr_kill_credit_log` | 0.30 MB | 0.06 MB | 0.20 MB | 170 | 147 B |
| `game_events` | 0.26 MB | 0.14 MB | 0.08 MB | 329 | 313 B |
| `hr_rejections` | 0.14 MB | 0.05 MB | 0.06 MB | 221 | 237 B |

**The correction that matters: `player_ledger` is 407 B/row, not the 215 B §11 projected
from.** Every capacity number below is 1.9× §11's for that reason alone. Note also that
three tables are now *mostly index* (`player_intents` 63% index, `hr_combat_xp_credit_log`
80% index) — harmless at this size, but it means their growth multiplier is ~3–5×, not 1×.

### 14b. Growth — measured per day, not estimated

`player_ledger` over the last 7 complete days: **5,489 rows across 7 distinct
(user_id, slot) characters = 784 rows/day = ~112 rows per active character per day.** That
is **well under** the 300/char/day §11 assumed, so today's arrival rate is comfortable. The
oldest ledger row is **2026-08-23** — 27 days old. Other journals: `player_intents` ~550/day,
`hr_kill_credit_log` and `hr_combat_xp_credit_log` bursty with play (610 rows on the busiest
day), `game_events` ~45/day, `hr_db_samples` exactly 24/day, `maintenance_log` exactly
25/day. All bounded and all pruned.

**Projection at 90-day retention, 538 B/row all-in, 112 rows/char/day**, against the **2 GB
disk** (§11 established that the disk, not `pg_database_size`, is the binding ceiling, and
that the filesystem already holds several hundred MB of WAL/catalog/logs before any table):

| active characters | `player_ledger` at 90 days | verdict against a 2 GB disk |
|---|---|---|
| 7 (today) | ~38 MB | fine |
| 70 (10×) | ~380 MB | comfortable, no longer trivial |
| 350 (50×) | **~1.90 GB** | **the ledger alone consumes the entire disk** |
| 700 (100×) | ~3.80 GB | a paid autoscale event, not an outage |

**So the 50× line is where today's write pattern breaks the disk, and it breaks on
`player_ledger` alone.** The lever is the one §11 named — `hr_ledger_config.retain_days`,
currently **90** — and the rollup already preserves the aggregate history. This is not urgent
at 7 characters; it must be decided before 50×, not during it.

### 14c. ⚠ The 90-day rollup has never executed. It is the `game_events` pattern, again.

`public.player_ledger_rollup` holds **0 rows**, and the oldest `player_ledger` row is **27
days old** against a **90-day** window. `hr_ledger_prune` runs hourly and has therefore
**never deleted or rolled up a single row** — it cannot have, because nothing is old enough.
First real fire is approximately **2026-11-21**.

This is precisely the failure shape the `2026-08-11-telemetry-retention.sql` header
documents: *"the retention job was calibrated so it could never fire… a policy that cannot
fire is worse than no policy, because the dashboard reads as covered."* The retention
coverage table in §11 marks `player_ledger` "✅ covered" on the strength of a cron job that
has only ever returned zero. **The rollup path — the part that aggregates value before
deleting it — is unexecuted code holding the only summary of deleted player value.**

Remediation, and it does not need a migration: exercise the rollup on a **branch** (never
production) by applying the chain, seeding synthetic aged rows, and running
`hr_ledger_prune`. Assert that gold in/out totals per (user, slot, month, kind) survive the
delete. Until that has been run and read, §11's "✅ covered" for `player_ledger` should be
read as **"scheduled, never fired"**.

### 14d. Indexes — no missing index on the hot path, and that is a measured verdict ✅

Every per-character table on the accrue/settle path carries a primary key that *is* the hot
predicate: `player_state (user_id, slot)`, `player_skills (user_id, slot, skill_id)`,
`player_inventory (user_id, slot, item_id)`, `player_progress (user_id, slot, kind, key,
period_key)`, `player_workers (user_id, slot, uid)`, `player_ledger (user_id, slot, at desc)`
plus four partial indexes by `kind`, `hr_rate_counters (user_id, bucket)`.
**I am proposing no index migration**, because there is no access path that wants one — a
hunch-driven index here would be pure write amplification on the exact tables the tick is
about to hammer.

The large `seq_scan` counts (`hr_unlocks` 288,684 scans / 19.9M tuples; `player_skills`
193,750 / 14.9M; `player_progress` 260,121 / 5.3M) are **the planner being right**: these
tables are 41–1,726 rows and a seq scan beats an index probe at that size. They are recorded
here as a *tripwire*, not a defect — `hr_unlocks` is a **catalogue**, so its scan cost grows
with **content**, not players, and at 10× content the same call pattern reads ~200M tuples.
Re-read this line when the catalogue crosses ~1,000 rows.

Unused indexes (`idx_scan = 0`, non-unique, non-primary): `bug_reports_created_at_idx`,
`bug_reports_resolved_idx`, `clan_invites_user_idx`, `clan_withdrawals_open_idx`,
`hr_rejections_incident_idx`, `hr_xp_table_xp_idx`, `market_sales_item_idx`,
`player_ledger_hearthfind_item_idx`. Combined size **~112 kB**. **Recommend no action**:
several guard features that are simply not exercised yet (clan withdrawals, incident triage),
dropping them reclaims nothing meaningful, and a `drop index` is a destructive change that
would need explicit authorisation to buy 112 kB. Recorded so nobody re-discovers them.

Vacuum health is good: no table exceeds a ~20% dead-tuple ratio, and every hot table shows an
`last_autovacuum`/`last_autoanalyze` within the last 24–48 h. `autovacuum = on`.

### 14e. Query cost — what production actually spends its CPU on

From `pg_stat_statements`, ranked by total execution time. This is the part that should
change how the tick is built.

| statement | calls | mean | total | note |
|---|---|---|---|---|
| realtime WAL decode (`wal->>…`) | 4,509,426 | 5.72 ms | **25,793,809 ms ≈ 7.16 h** | **the single largest consumer in the database** |
| `hr_leaderboard_refresh` | 9,430 | 52 ms | 493,052 ms | every 5 min, cost grows with players |
| `hr_state_of` + `hr_offline_cap_ms` | 141,422 | **3.23 ms** | 456,890 ms | the envelope projection — cheap and healthy ✅ |
| `hr_rate_gate` + `hr_state_of` wrapper | 1,113 | **271 ms** (max **6,823 ms**) | 302,052 ms | **the slowest player-facing statement by 5×** |
| `hr_apply` | 14,240 | **9.35 ms** | 133,147 ms | the only writer; the tick's cost unit |
| `hr_town_refresh` | 20,929 | 6.28 ms | 131,342 ms | every 25 s |
| `SELECT name FROM pg_timezone_names` | 953 | 298 ms | 283,676 ms | PostgREST schema-cache reloads; 4.7 min of pure waste |

Two findings:

1. **The realtime decoder walks every WAL record whether or not the table is published.**
   Only **`public.chat_messages`** is in the `supabase_realtime` publication, yet logical
   decoding (`wal_level = logical`, two active replication slots) has processed 4.5M records
   for **7.16 hours of CPU** and **6.87 × 10¹² buffer hits**. **476 GB of WAL has been
   generated since boot.** The consequence for the tick is direct and non-obvious: *every row
   the tick writes is paid for twice — once to write it, and again to decode it for a
   subscription that will never match it.* Both slots are healthy (7,560 B lag, `active`),
   so this is a cost observation, not an incident.
2. **`hr_rate_gate` is the serialisation point, not `hr_state_of`.** Called directly,
   `hr_state_of` is 3.23 ms over 141k calls. Wrapped behind `hr_rate_gate` the same
   projection costs **271 ms mean and 6.8 s worst case** — and `hr_rate_gate` upserts
   `hr_rate_counters (user_id, bucket)`, i.e. it takes a **row lock per character per gated
   call**. A 10 s tick multiplies exactly this call.

### 14f. Connections, locks, and what a tick writer adds

* `max_connections` = **60**, `superuser_reserved_connections` = **3**. Currently **22** in
  use (8 idle + 1 active `supabase_admin`, 4 idle `authenticator`/PostgREST, 3 unattributed,
  plus the replication connections). **Headroom: ~35.**
* Pooler: `aws-1-us-west-2.pooler.supabase.com:6543`, `pool_mode = transaction` (§6a-iii,
  verified 2026-08-15).
* Locks now: **none waiting.** The only long-running statement is the replication slot
  (`START_REPLICATION`, 58,132 s — expected and healthy).
* `shared_buffers` = 256 MB, `effective_cache_size` = 768 MB, `work_mem` = 3.5 MB,
  `max_wal_size` = 4 GB. Micro compute.

Projecting the tick at `hr_apply` = 9.35 ms measured, one apply per character per 10 s
worst case (8,640 applies/character/day), and a conservative **~2 kB WAL per apply**
(`player_state` is a wide `jsonb` row, so full-page images dominate):

| active characters | applies/sec | CPU from apply alone | WAL/day | ledger rows/day (1 row/apply) |
|---|---|---|---|---|
| 4 | 0.4 | 0.4% of one core | ~69 MB | 34,560 |
| 50 | 5 | **4.7% of one core** | ~864 MB | **432,000** |
| 500 | 50 | **47% of one core** | **~8.6 GB** | 4,320,000 |

Connections are **not** the binding constraint provided the tick uses a **small bounded pool
through the transaction pooler (6543)** — 4–8 connections serves all three columns. One
connection per character is fatal above ~35 and must never be built.

### 14g. ⛔ The number that blocks a per-tick ledger write

`hr_ledger_prune(20000)` runs **hourly**, and the limit is per invocation — a hard ceiling of
**480,000 rows/day** (§11 established this; it still holds). The table above shows the tick
reaching **432,000 ledger rows/day at 50 active characters** if every tick writes one ledger
row.

> **At ~56 concurrent active characters, a per-tick ledger write makes the arrival rate
> exceed the prune rate, and `player_ledger` grows without bound.** At 50 characters the
> 90-day footprint would be 8,640 × 50 × 90 × 538 B ≈ **20.9 GB** against a 2 GB disk.

This is not an argument for a bigger disk or a faster prune. It is the rule CLAUDE.md
already states — **journal aggregates and value transfers, never per-tick** — arriving with
a number attached. **The world tick must write one ledger row per credited window or per
value transfer, not one per 10 s tick.** `WORLD_TICK_DESIGN.md` §4 already routes the tick
through `hr_apply` with the accrual path's own delta, which is the right shape; this section
exists so the *row-count consequence* is decided deliberately rather than discovered at 56
players. **I will block a per-tick ledger write on capacity grounds, and this paragraph is
the number that justifies it.**

### 14h. Durability — posture, stated plainly

From `tests/restore-census.mjs` (exit 0) plus live SQL:

* `wal_level = logical`, `archive_mode = on`,
  `archive_command = /usr/bin/admin-mgr wal-push %p` (wal-g), `archive_timeout = 120 s`.
* `pg_stat_archiver`: **22,479 WAL segments archived, 0 failed**, last archived
  `0000000200000076000000EE`. **WAL archiving is working ✅** — verified by SQL.
* Plan: **Pro. Daily physical backups, 8 retained. PITR is OFF.**
* **Accepted data-loss window today: UP TO 24 HOURS.** With PITR: minutes.

**What SQL cannot tell us, and needs Tyler in the dashboard:** whether PITR is purchased,
the actual backup retention the plan is billing for, whether any backup has ever been
*restored*, and the RTO. `archive_mode = on` with a healthy archiver proves WAL is being
shipped — it does **not** prove PITR is enabled, because Supabase archives WAL on Pro
projects to build the daily base backups regardless. **Do not read "0 failed" as "PITR is
on".**

**`restore-census.mjs` re-measured live against production today** (it was 20 days stale at
2026-08-30). Results:

* **26,642 rows exist nowhere but the database and its backups**, up from 20,832 — a **28%
  increase in irreplaceable data in 20 days**. Largest: `player_ledger` 22,169,
  `player_progress` 1,726, `player_skills` 697, `hr_combat_xp_credit_log` 696,
  `player_inventory` 595, `hr_kill_credit_log` 170, `player_farm` 153.
* Replay produced **105 base tables; production reported 105** ✅.
* **3 findings that must be reconciled BEFORE any rebuild or restore:**
  * `hr_unlock_offers` — production **142** rows, a repo rebuild produces **139**.
  * `hr_unlocks` — production **82**, rebuild **80**.
  * `hr_flags` operator-tunable row has moved: census recorded
    `[{town_presence:false}]`; production now runs
    `[{inventory_absolute:true},{town_presence:true}]`.

  The catalogue divergences are the dangerous pair: **a restored player earned their unlock
  rows against production's 142/82, and a rebuild would hand them 139/80.** These belong to
  the Backend Architect to reconcile; the census is now the detector and it is red.

**The register entry from §12 is unchanged and remains the top durability risk: no backup of
this project has ever been restored.** 26,642 irreplaceable rows now sit behind a capability
that is still a rumour. Cost to close is ~$0.04 and one dashboard click (§9).

**Recommendation, unchanged and now better-priced:** enable **PITR before the world tick
ships**. The tick converts the write pattern from "a burst on claim" to "a continuous stream
of small value writes", which means a 24-hour restore window stops costing *a day of claims*
and starts costing *a day of continuously-accrued progression for every active character* —
the same wall-clock window, far more lost player-hours, and no client-side copy to
reconcile against since the cutover.

### 14i. Observability — the alert channel is saturated with stale criticals ⚠

`public.maintenance_alerts` holds **13 open (unacked) alerts**, including **2 `critical`**
dating to **2026-08-11 — 38 days**:

* `trim-market-sales FAILED: column "sold_at" does not exist`
* `trim-expired-listings FAILED: column "expires_at" does not exist`

**Both of those cron jobs no longer exist** — `cron.job` now lists `hr-market-expire` and
`hr-market-sales-prune`, which replaced them. So the alerts are **stale, correct at the time,
and never acknowledged**. The remaining 11 are `info`-level "job has no run history yet"
notices for jobs that have since run fine.

The detector is good and is guarded (`tests/cron-health.mjs` carries mutation proofs for
every arm, including the growth arm). The gap is the half that guard explicitly scopes out:
*"assumes an operator ever reads `maintenance_alerts`. That is an ops question."* **It is now
an ops answer: nobody does.** A channel whose oldest entry is a 38-day-old critical for a
deleted job is a channel in which a real critical is invisible. This is mine to close: the
alerts need acking (a targeted `update … set acked_at`, which is a **write to production and
therefore requires explicit authorisation** — flagged, not performed), and the vitals surface
should show the open-critical count so saturation is visible daily.

All 14 active cron jobs are healthy: **zero failed runs in the last 7 days**, and
`hr-cron-health` has logged 168 runs in 7 days (hourly, exactly as scheduled) ✅.

### 14j. The stuck client — bounded, confirmed by measurement ✅

One character, `b94fa8c0…` slot 0, has produced `forbidden_field` refusals for six
consecutive days: **127 / 725 / 532 / 604 / 646 / 684 / 64 (partial)**, every one of them on
verb **`hr_put_client_state`**.

**Storage impact: bounded, and negligibly so.** `hr_rejections` is a daily aggregate keyed
`(user_id, slot, day, code)`. Measured: **exactly 1 row per day for that character, 237 bytes
each** — the counter `n` increments, no row is inserted. Six days of ~700 refusals/day cost
**~1.4 kB total**. Whole-table: 221 rows carrying 4,586 occurrences, with a 180-day prune
(`hr-rejections-prune`, daily) already covering it.

**Nothing else grows per refusal — verified, not assumed:**

| table | rows attributable to the refusals | why |
|---|---|---|
| `player_intents` | **0** (610 total, **0** non-ok, **0** from this character) | a refusal returns before the intent row is claimed |
| `player_ledger` | **0** in 7 days from this character | no value moved |
| `game_events` | 8 in 7 days | ordinary telemetry, unrelated rate |
| `hr_rate_counters` | 27 rows, bounded by PK `(user_id, bucket)` | upsert, never append |

**So this is not a capacity problem and should not be triaged as one.** The real costs are
(a) ~700 wasted RPC round trips per day, and (b) ~700 HOT `UPDATE`s per day against a *single
row* — invisible at one character, but the same aggregate row is a lock hotspot if a client
bug ever ships to everyone at once. The actual defect is a client writing a non-allowlisted
field into `hr_put_client_state` (the `RESIDUE_FIELDS` allowlist, CLAUDE.md §6) and retrying
forever without backoff. **That is a Systems Engineer bug, P2, and the durable fix is client
backoff on a refusal that will never succeed.** Reliability's only ask is the backoff, so a
future stuck client costs tens of writes rather than hundreds.

### 14k. Retention coverage — re-audited, tables added since §11

| Table | rows | policy | enforced by | verdict |
|---|---|---|---|---|
| `player_ledger` | 22,170 | 90 d + rollup | `hr-ledger-prune` hourly | ⚠ **scheduled, never fired** — §14c |
| `game_events` | 329 | 7 d | `trim-game-events` daily | ✅ firing, 7 runs/7 d |
| `player_intents` | 610 | 24 h | `hr-intents-prune` hourly | ✅ |
| `player_progress` | 1,726 | 31 d, periodic rows only | `hr-progress-prune` daily | ✅ |
| `hr_rejections` | 221 | 180 d | `hr-rejections-prune` daily | ✅ |
| `hr_kill_credit_log` | 170 | pruned | `hr-kill-credit-prune` daily | ✅ |
| `hr_combat_xp_credit_log` | 696 | pruned | `hr-combat-xp-credit-prune` daily | ✅ |
| `chat_messages` | 1 | 60 d | `trim-chat-messages` daily | ✅ |
| `hr_db_samples` | 464 | 30 d | inside `hr_cron_health` | ✅ |
| `maintenance_log` | 957 | 180 d | inside `hr_cron_health` | ✅ |
| `hr_rate_counters` | 1,826 | bounded by PK | upsert | ✅ by design |
| `town_snapshot` | 1 | rewritten in place | `hr-town-refresh` 25 s | ✅ by design |
| `player_ledger_rollup` | 0 | none, deliberate | — | ✅ deliberate (§11) |
| `world_finds` | 0 | **none** | — | ⚠ **no retention story** |

**`world_finds` is the one table with no policy and no stated reason.** It is 0 rows today
and it is a rare-drop journal, so permanence is plausibly *intentional* (the "super-rare drop
moment" design wants the history). But CLAUDE.md requires the retention story in the
migration that creates the table, and this one does not have it. **Decision needed, not a
migration: is `world_finds` permanent by design?** If yes, write that down; if no, it needs
a policy before the tick makes finds routine. It is unbounded either way, and at a rare-drop
rate it is genuinely tiny — this is a documentation debt, not a capacity risk.

### 14l. What "healthy" looks like, numerically

So a future reader can tell drift from noise. Green = all of:

| signal | healthy today | alarm at |
|---|---|---|
| `pg_database_size` | 47.6 MB | > 500 MB, or +20% week over week |
| disk utilisation | (dashboard) | > 60% of 2 GB |
| `player_ledger` rows/char/day | ~112 | > 500 sustained |
| `player_ledger` total rows | 22,170 | rising 7 consecutive days after the 90-day mark |
| `player_ledger_rollup` rows | 0 | **still 0 after 2026-11-21** |
| connections used / max | 22 / 60 | > 45 |
| `hr_state_of` mean | 3.23 ms | > 15 ms |
| `hr_apply` mean | 9.35 ms | > 30 ms |
| `hr_rate_gate` wrapper mean | 271 ms ⚠ | already over; target < 50 ms |
| cron failed runs, 7 d | 0 | ≥ 1 |
| open `critical` alerts | **2 (stale)** ⚠ | ≥ 1 that is *not* stale |
| `pg_stat_archiver.failed_count` | 0 | ≥ 1 |
| replication slot lag | 7,560 B | > 100 MB (a stalled slot fills the disk) |
| restore-census findings | **3** ⚠ | ≥ 1 |

### 14m. Not executed, and destructive steps flagged

* **Nothing in this section wrote to production.** Read-only throughout.
* **Acking the 13 stale `maintenance_alerts` rows is a WRITE and is NOT done.** It needs
  explicit authorisation. What would be lost: nothing — `acked_at` is set, the rows and their
  messages remain readable. Proposed statement is targeted at the two dead jobs plus the 11
  `info` rows, never a blanket update.
* **No index DDL is proposed** (§14d) — deliberately, there is no plan that asks for one.
* **No migration is staged by this lane.** The two real remediations are (1) a branch-only
  rollup drill, and (2) a design decision about the tick's ledger granularity. Neither is
  DDL.
* **PITR remains off and no backup has ever been restored** (§12, unchanged).

---

## 15. The big release drill — the Danger-scale release (R6, 2026-11-22)

*Added by lane/r6-release-plan (QA). 11-build-audit risk 1: "a big-bang release with no restore". The release is every
STAGED file from 1009 on that `tools/release-plan.mjs` plans, one hr-accrue deploy at the point it derives, and the
client half after. There is still no point-in-time restore (§0, §8): the only way back is the newest daily backup
(~10:28 UTC), so the data-loss window of a bad release is everything written since that backup.*

### 15a. The procedure

| Step | Who | What | Touches |
|---|---|---|---|
| 0 | Coordinator | `node tools/release-plan.mjs --strict`. Exit 0 means nothing is held or blocked. Exit 1 lists what is owed: rule on each (re-fate, regenerate, or ship without it) and run it again. Never hand-edit the order: it is replay order by construction. | repo |
| 1 | Coordinator | `node tools/release-plan.mjs --replay` (about 1 min): the whole chain on PGlite with every held and blocked file blanked. 0 failures is required. A failure is a dependency the notes do not state: write it into the failing file's sidecar ("after NNNN", "NNNN's image") so step 0 sees it next time. | PGlite, no secrets |
| 2 | CI | `tests/schema-drift.mjs` (the chain, a second apply byte-identical), `tests/restore-census.mjs` and `tests/release-plan.mjs` green on the release SHA. | GitHub |
| 3 | any lane | `node tools/qa/local-world.mjs smoke`: a new account plays the real client and engine on the replayed chain. | local, no secrets |
| 4 | Coordinator | Wait for that day's daily backup to read COMPLETED (§1), then start at once: the release's RPO is the minutes between that backup and the first apply. Or Tyler buys PITR-7 for the release week (§8, his spend), and §9b's drill runs first. | read-only |
| 5 | Coordinator | Apply in plan order, one file a call, with the apply tool (CLAUDE.md §2). Each file's §4 self-check runs inside its apply and rolls that file back on failure. On a failure, STOP: the database sits at a clean prefix (below). | production |
| 6 | Coordinator | At the `>>> EDGE DEPLOY <<<` line: `node tools/deploy-edge.local.mjs --deploy`, and the live `payload_sha256` must equal `pack-edge --hash`. Then the files after the line. | production edge |
| 7 | Coordinator | `live-hash-drift --live --write`, every applied sidecar flipped (`node tools/migration-note.mjs applied`), restore-census re-pinned, in one commit (CLAUDE.md §3.3 lane C). Then the client release. | repo |

**Why stopping at a failure is safe.** The plan never reorders the replay, so every prefix it can stop at is a
state the replay itself passed through. Before the edge line every applied file is "before" or "either" (its note
says the old edge runs safely over it); after the line, every file still owed is "after" or "either" (the new edge
runs safely without it). A stop leaves the game running and the fix ships forward. **A restore (§4c, in place,
destructive, Tyler's explicit yes) is only for a file that wrote bad rows**, because nothing else undoes a row.

### 15b. Rehearsed on 2026-11-22, with no production access

| What | Result |
|---|---|
| `node tools/release-plan.mjs` on `set/v0.2.144` + R6 | (with R2's 1057 and R8's 1058 merged) 20 files planned, the edge right after `1053-hunt-report.sql`; 17 held by 12-targets 2.7, 16 blocked. With `--keep 1012,1016,1020,1021,1027,1028` it plans 40 files and the edge lands right after 1054, then 1055, 1056, 1057 and the 1058s, as the handoff says, but two edge collisions refuse it. Exit 0 (no refusal); `--strict` exits 1. **12 held or blocked files are paired with the edge** (1016, 1023, 1026, 1028-1031, 1048, 1051, 1052-settle-flush, 1054, 1056): the one deploy is packed from today's `src/`, so shipping this plan as it stands puts the engine and the database on two designs (1054's note: every settle holds `world_shape_pending`). Do not ship it until that list is empty |
| `--replay` under 12-targets' fates (26 files blanked) | 849 applied, **2 failed**: `1048-narrow-town-read` and `1051-company-start` refuse without `1032-approved-cuts`' grant detector (link 25). Their notes say so in words the reader did not know ("1032's image", "rides 1032's link 25"); it does now, and both are BLOCKED statically |
| `--replay --keep 1012,1020,1021,1027,1028` | 2 failed: `1055` refuses without `1016`'s Level curve (its VERIFY(c): 1534 in SQL against 625 in the engine at Level 9). Now written into 1055's sidecar |
| `--replay --keep 1012,1016,1020,1021,1027,1028` | **851 applied, 0 failed.** The static plan still refuses that set: two edge collisions (1016 is edge-first; 1028 and 1054 each want the edge right after them) |
| `tools/pitr-drill.local.mjs --selftest` | green |
| `tests/restore-census.mjs` (offline) | exit 0; durability unchanged: daily backups, PITR off, up to 24 h at risk |
| `node tools/qa/local-world.mjs smoke` on the full replayed chain (every STAGED file, held ones too) | exit 1: 8 steps green (the chain replays and opens, a new account signs up from the real screens, makes a hero, hunts the Mill Cellar, a 10-minute skip settles on the real engine, the hunt ends itself at Level 5), then 3 red at the outgrown end card. The smoke still expects "Next ground: Meadowbrook Thicket" and its Go to press; since the recruits lane (1053, RD-Q6 a) a first hero's Level 5 card leads with "Recruit your party", so this reads as a stale smoke step, not a broken chain. Not proven: routed in the lane report. R6 changed no client file |

### 15c. NOT rehearsed — the honest register

- **No restore was run.** No clone and no copy of production: both need the token and a spend, outside any lane.
  §9's click and §9b's PITR drill remain the only path, and remain unrun.
- **No apply ran against anything but PGlite.** PGlite is PG18, production PG17 (§2a).
- **Rows were not rehearsed.** The replay proves the schema and the catalogues; a file that rewrites player rows
  (1036's slots, 1038's kits, 1047's fold) is proven only on its own fixture rows.
- **The edge order was not run live.** "The old edge is safe over this file" and "the new edge is safe without that
  one" come from each file's note, which no test executes.
- **The flush kill switch (1052) and the journal kill switch (1047) are untested** (11-build-audit section 2).

---

## 16. The wipe (Friday 2026-12-18, 8:00 PM Central) and the opening (Saturday 12:00 PM Central, 18:00 UTC)

The wipe is permanent. Tyler gave the go for Friday on 2026-12-17, after reading what it deletes. Every command runs from
the Coordinator's main checkout, at main's tip. Times are Central.

| When | Do | Go on only if |
|---|---|---|
| Fri 7:00 PM | Friday's last release before the wipe is live. `node tools/launch-wipe.local.mjs rehearse`, then `check` | `rehearsal green`, and nothing on `unknown`. A release after this means rehearsing again: the copy must have production's schema |
| 7:30 | Nothing else is applying or deploying. `check` again | the only line left is `too early` |
| 8:00 | `node tools/launch-wipe.local.mjs wipe --go`. It keeps a fresh copy first, then shuts the door, wipes, and puts the Market back on. The door stays shut | it ends without an error. A file that fails rolled back whole: fix the cause, run it again from the top |
| 8:15 | On the allowlisted QA account: make a hero, hunt, loot, list one Market item. `node tools/hunt-health.local.mjs` | the hero starts from nothing and the hunt settles |
| Overnight | Releases may ship behind the shut door, each tested on the clean game. QA plays on the QA account only, and its heroes are deleted in the game before noon | |
| Sat 10:30 | No more pushes to main, applies or engine deploys until 2:00 PM | |
| 12:00 | `node tools/launch-wipe.local.mjs open --go`, then a new account with no invite gets in | the front page lets it through |
| 12:00 to 2:00 | `node tools/hunt-health.local.mjs --watch 30` | see the table below |

Accounts on `hr_access_allowlist` can play between the wipe and noon. Only the QA account should.

**If it goes wrong**

| Sign | Do |
|---|---|
| The game is not ready by 11:55 AM Saturday | Leave the door shut. From Friday noon the closed screen names the opening day and time, then says "Opening any minute" for an hour after noon and checks by itself. Post the delay in Discord |
| New accounts get no email | The confirmation mail is capped per hour for the whole project. Supabase, Authentication, Rate Limits, and the mail provider's own daily cap |
| Hunts `FREEZING` or `STALLED`, connections near 90 | Shut the door to new arrivals (apply `1304-beta-close.sql`), and play is closed for everyone but the allowlist. Find the cause, then `open --go` |
| About 500 open tabs | Realtime's concurrent limit. Live updates stop for the tabs over it. The limit is the plan's, in Supabase, Realtime settings |
| A bad release | Section R, once `tools/rollback.local.mjs` is on main. Until then revert on main and push |
| Server down | `node tools/site-status.mjs set outage --for 60` once that tool is on main (v0.3.18), commit `status.json`, push |
| Heroes lost after the opening | §4. PITR is off: a restore goes back to the last daily backup, so up to a day is lost |
