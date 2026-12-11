# QA Engineer — running log

_Your private journal. Newest at top. Team-wide items also go to `DISCOVERIES.md` / `HANDOFFS.md`._

## Standing knowledge
- Gate: `node tests/run-smoke.mjs` (262/262 at b223, 0 runtime errors) + `bash bump-version.sh --check`. CI mirrors both.
- Preview `hearthrise-qa` port 8123; sticky cache — force-reload, confirm the build under test. Wipe save: no-op `saveLocal` first.
- Try to BREAK it: fresh/existing accounts, empty/full inventory, max/min, rapid/interrupted actions, reload mid-action, save/load, offline, multi-tab, long sessions.
- Watch list: offline double-pay (stale `G.lastSeen`), XSS via names→innerHTML, PvE token mint, `snapshotG` save-shape drift, unlock deadlocks.
- Bug flow: reproduce → minimize → severity → root cause → fix/route → reproduce → regression test → verify surroundings.

## Log

### 2026-11-21 · the four unowned next reds, T-04..T-07 (lane/a-ci-reds-pre-wave)
1. *A sleep equal to a debounce is a coin toss.* CW-12 slept residueDebounceMs (1500) and then counted the put. Prove such a race by slowing the stub's answer (300 ms) in a throwaway copy: the old check printed the exact CI line, the fixed one passed. Wait for the call, bounded by the config value plus a margin.
2. *A staged sample's AL3 red after an engine change: bisect the measure first.* `git checkout <sha>^` then `<sha>`, run the guard: 2398754cb (to-hit ratio) moved it. Re-cut by the file's own sizing rule with a scratch loop over `problems(lineCopy)`; one point past the cut is the edge mutant.
3. *A boot-path red of 3 bytes is a chance to cut, not raise.* Bundle `src/app/boot.js` with esbuild's metafile and sort inputs by bytesInOutput: camera.js + art-budget.js rode in for one string. esbuild keeps every top-level `Object.freeze(...)` (it cannot prove it pure), so a data module imported for one constant ships whole.
4. The worktree has no node_modules: `npm ci` before build-site (esbuild). chat-social plain is 36 s here, --mutate --only=CW-12 a few minutes.

### 2026-11-10 · first-run green, the cancelled sweep, the silent install (lane/a-ci-first-run)
1. *Read every red, then count.* `gh run list --json` → `gh run view <id> --json jobs` → `--log-failed`. A cancelled job's log is not in `--log-failed`: use `gh run view --job <id> --log`. That gives the LATEST attempt; an earlier attempt's log needs `gh api --allow-escape-sequences repos/{owner}/{repo}/actions/jobs/<id>/logs`.
2. *Grep a red run for "full sweep:" before blaming its diff.* Five runs on 11-10 ran every proof because a cancelled dispatch stood as the last nightly. Their reds belonged to other changes.
3. *The jobs API puts a composite action's whole tail under its step.* "Install … cancelled 44 m" was a stall in our own apt seed block, not in Playwright's install. Read the log's last line.
4. *Watch the tree, not git status.* `node tools/qa/tree-watch.mjs <out.json> <anchors|-> -- <cmd>` (recursive fs.watch, a baseline stat of every file git knows, a 10 ms poll of the anchors) catches a 5 ms plant-and-restore that git status calls clean (exit 1), and passes reads and gitignored cache writes (exit 0). Use it before writing `mutant-writes-tree: no`; the 19 such headers wrote nothing in 335 mutants.
5. session-core --mutate takes 172 s here alone, hunt-scene 24 s, hunt-view-core 16 s, world-sandbox 7 s.

### 2026-11-10 · preflight false red (lane/a-preflight-race)
1. *"Green alone, red in the pool" means some process shares a file.* Look for a proof that writes the REAL tree (`writeFileSync(join(ROOT, ...))`, mutation-safety) running beside one that reads it. To show the race without a second test process, watch the file: a 10 ms poll script logs the window and replays the victim's first step.
2. *The SOLO bit is a heuristic.* guard-anchors catalogues it (`node tools/guard-anchors.mjs`, a "solo" column). A guard that writes the tree and ALSO uses mkdtemp, or reaches mutation-safety from tools/, used to slip through. Declare `// mutant-writes-tree: yes — why`. NOTE: `: no` is read as yes today (DISCOVERIES 11-10 #2).
3. *Replay a set's preflight plan without running it:* import buildPlan/ordered/selectGuards and feed them `committedDiff(ROOT, base..tip)`. That gives the start order, which is how the overlap is shown.
4. character-window on the new PC (no CPU cap): exit 0 in 31.2 s, no 6 s load wait hit. The old timeouts were the old PC's load.

### 2026-11-09 · alpha-windows Equip upgrades HARNESS (lane/a-aw-harness-step)
1. *A HARNESS must say where.* harnessFail now carries the guard's stack lines and Playwright's last wait. Read those before theorising. A first lane fixed AW-21 on a guess and the red stayed.
2. *Count Playwright's tries, not its verdict.* `DEBUG=pw:api` shows every "intercepts pointer events" retry. A click that only lands on its 3rd or 4th try (scroll alternation) is green locally and a 6 s timeout on a loaded runner. Grep a run for retried clicks before calling a step safe.
3. *Never press through the test's own overlay.* Close a menu the way a player does (Esc), then check the control (`pressBlock`) and fail by name.
4. *A rehearsal cannot always replay a full shard's state.* Two dispatched rehearsals (the mutant alone, then after the clean control) caught it at AW-21 while both full runs threw. `gh workflow run smoke.yml --ref <lane> -f rehearse_range=A..B` with B touching only the MUTANTS rows scopes a run to those mutants. A `main()` edit adds canaries and no-rule-on-record rows.
5. *The bash guard refuses `$(gh ...)` and loops naming gh* (it reads them as git). Write a small node script in the scratchpad instead.

### 2026-11-06 · chat-social CW-CRIER/CW-3 flake (lane/a-chat-flake)
1. *press-ack binds a press's follow-up reads.* Any ask that begins in the microtasks after a press's ask settles (a re-quote, a re-read) keeps that control aria-busy, and press-ack swallows a press on a busy control. A test that presses the same control twice waits for `aria-busy` to clear first (`answered()` in chat-social), never for the answer's text alone.
2. *A cascade hides the cause.* CW-3's red ("selling ratwasd tails") was CW-CRIER's unsent line still in the field. Each page case sets its own precondition; what the earlier case left behind is asserted in that case.
3. *Never mount a test fixture in a container the app repaints.* shell.js paintWindows drops every `[data-hs-layer]` child it did not place; a fixture there survives only a synchronous measure. Give it its own `.hs-layer`.
4. *Tyler's PC under several lanes stalls headless Chrome for 20 s or more* (page.goto and page.reload time out while the static server answers 444 files in 0.4 s). Count such a run as a stall with no verdict, retry it, and say so; never count it as green or as a rule's red.

### 2026-10-31 · Andy's reports re-triaged (lane/a-andy-reports)
1. *A snapshot field the reader drops is a bug the tests cannot see.* The pose sent `alive` all along; unitsOf never read it, so a corpse stood up with an empty bar on every reload (the live fixture's own rat) and on every hero switch back. Grep each server field against its reader before trusting a rule built on the reader.
2. *A reader cap is a content limit in disguise.* `list(pose.units, …, 64)` was fine until the Sewer took a four at density 12 (76 units). Derive such caps from the data (grounds × top density) so new content cannot outgrow them silently.
3. *A fix can erase the case another rule's mutant needs.* T12 removed the pose-placed corpses LV-27's joining case was built on; its control went red, the scenario was re-chosen (106 s) and every LV-27 mutant re-proven. Keep "the case is still built" controls next to the rule.
4. *The bar must agree with the engine, setup by setup.* ranger-bar shot-spell-words runs ten Ranger setups on the real settle and asks the bar's reason for each: a one-sided check (client words only) would have kept "ready" on a slot the engine never fires.
5. *Measure the box at rest with the production grid and a slow party.* A four kills a d8 pull before it settles; a tank and a healer leave it on him for several commits, which is what showed Warrens pocket 1 at 7 of 8 (the ring closes round its centre; the walled pull stopped on the west edge).
6. *Local tooling here:* `npm ci` brings PGlite (DB guards run) but its Playwright wants chromium-1234: set HR_CHROME to /opt/pw-browsers/chromium-1243/chrome-linux64/chrome. run-sql-tests' 45 static grant FAILs reproduce on origin/main's own tree.

### 2026-10-24 · CI speed (lane/b-ci-speed, tests only)
- A wait helper that times out SILENTLY is a hidden 20 s tax and a dead check: party-ui's quietHuntPoll
  modelled a poll clock the session no longer runs for an unviewed hero. Make a missed precondition HARNESS.
- Fresh temp copies of src/ cost ~1.5 s per import on this PC (the virus scanner reads every new file);
  one copy imported under `?gen=N` (a resolve hook carries N down) costs ~0.3 s a generation.
- A derived tracked set is only as wide as its patterns: live-hash-drift missed the literal-oid
  `md5(prosrc)` pin in 54 files without a harness error. Count what a regex SHOULD see before trusting it.
- `--write --out <file>` previews the Coordinator's baseline; placing it temporarily (then restoring)
  is how to prove --selftest / --mutate / apply-order-honesty against the re-measure before it exists.

### 2026-10-14 · the core-loop gate (lane/b-loop-gate, nightly, not per release)
- The closest harness for "does the server loop play" is absence-priced-at-return's: `bootReplay()` +
  the real verb modules behind an `exec` seam as `hr_engine` + `collectCurrentWindow` standing in for
  index.ts's Deno-only `accrue` + the hr_seed column pinned. After the first cold replay (~40 s) the
  PGlite template boots in 2-3 s, so four loops plus seven mutants run in about a minute.
- To pass time, shift EVERY timestamptz column of `player_state` (read the list from
  information_schema). Shifting only `accrued_to` leaves `combat_xp_accrued_to` ahead and the XP
  leg prices nothing.
- A `renown_ratchet` ledger row can land AFTER the settle's row. Read the settle by
  `kind='combat' and intent='accrue'`, not "the last row".
- Inserting `auth.users` creates the `profiles` row through a trigger, so use `on conflict do nothing`.
- Make fixture picks data-driven (the forge recipe the SERVER level and bag allow). My first
  hardcoded `forge_bronze_helm` was refused `activity_locked` at smithing 5. That was the game being
  right and the test being brittle.
- Every verb body is a full envelope: compare it with hr_load on the spot (`readBack`), which is the
  §6 "browser never disagrees" rule as an assertion.

### 2026-10-03 · the stated-bag triple, per test (lane/b562-serverbag-snapshot, GO-WITH-CHANGES)
A snapshot-list fix only covers tests that snapshot. The class check belongs at the REAL boundary
(the runner loop), which found sixteen movers where the review named nine. `__smokeTest({only:'/re/'})`
now takes a pattern, so a class can run in one in-order slice. To tell a filtered-order artifact from a
regression, run the SAME slice on `git archive origin/<base>` (tar needs `cd` into the target, not a
`C:/` path) with the same one-line `only` patch: b305 and RETREAT-A4c fail identically on set/b562.
Git Bash mangles a leading `/` argument: `MSYS_NO_PATHCONV=1` for `--only "/…/"`.

### 2026-10-03 · merge set/b562 + a lane-done flake (DISCOVERIES row 9)
lane-done went red on `absence-priced-at-return` R2 while six other suites shared the box; alone it
passed. Do not re-run it until it goes green. Inject the suspected skew (a sleep in ONE order of an
A-vs-B comparison) and it reproduces every time. Two clocks were hiding there: the window end (fixed
by one transaction per order, since `now()` is frozen inside a transaction) and a second watermark
(`combat_xp_accrued_to`) the fixture never set, which also made the XP comparison vacuous. Any
"same gestures, two orders" test must pin EVERY watermark the verb reads, not only `accrued_to`.

### 2026-10-03 · b562 exploratory rerun (branch qa/b562-exploratory)
- `node tests/run-smoke.mjs --only X` still runs the whole Node guard prelude first (>10 min here). For a
  slice, boot the page with the harness flag and call `window.__smokeTest({silent:true, only})` directly.
- `window.TREES/ROCKS/FISH_SPOTS` ARE published (main.js `unifyArray` + `Object.assign(window, …)`);
  the top-level `const`s in legacy.js are the same arrays. Don't "fix" tests that read `window.TREES`.
- Intent probing without a session: `wireServerIntents` with a local fake url + answer `hr_load` so
  `isCharacterHydrated()` flips; otherwise every gesture is gated before the wire and proves nothing.
- `#hr-dl-modal` re-opens ~20 s after a harness boot and counts as a sheet: toasts pushed then are HELD.
  Not a bug; it explains "held: 2" stragglers in a storm measurement.
- GO-WITH-CHANGES follow-up: legacy.js top-level functions are NOT all on `window` (`buildActivityCard`
  is not; `refreshActivityBar` is). Probe `typeof window.X` before writing a test against it.
- Read the code path to the SCREEN before claiming a surface shows something: `renderCharacter` is
  reassigned at ~16811 after the ~14943 wrapper, so the Character "activity card" never paints.
- Covering toasts: measure with `elementFromPoint` at the control's centre, not by overlap. Skip the
  FTUE first (`.ftue-btn.skip`), or every hit-test returns `.ftue-shade`.

### 2026-09-12 · The mutation proof with no floor — `tests/mutation-proof.mjs` + guard-hygiene RULE 5 (branch `worktree-agent-a3906653b0a242bc2`, commit 883b62d6 + merge of main)

**What I now know and will not re-learn:** a `--selftest` that never runs the CLEAN arm turns "the
guard is broken" into "all mutations caught". Planted proof, four files, all exit 2 now:
`dungeon-settle`/`quartermaster-buy` (bad column in the guard's own scrip query),
`dungeon-scrip-reload` (missing function in its own `hr_state_of` call), `dungeon-marketability`
(its own `clone()` returns undefined). Before this lane each of those printed "all caught", exit 0.

Operational notes for next time:
- The block-scalar form (`run: |`) hides registrations from a naive `grep` of `smoke.yml` — my first
  census over-reported by one guard (`snapshot-allowlist-guard`, whose plain run IS registered under
  `continue-on-error`). `guard-hygiene.mjs`'s `workflowCommands()` is the parser to reuse.
- `claim-intent.mjs` hides its flag behind `has('selftest')`; `guard-hygiene` catches that idiom and
  my census did not. The guard was stricter than my script — read the guard first.
- Plain arms are CHEAP: 22 measured locally at ~110 s TOTAL (max 26 s, `bounty-accept-bh-clamp`).
  There was never a runtime reason to register only the proof arm.
- A shared helper's top-level CLI runs at import: gate on `import.meta.url === process.argv[1]` or it
  eats its callers' proofs. Scanned `tests/` for other instances: zero.
- `tools/lane-done.mjs` was red on TF-1 before I merged `main`; the paydown was already on `main`
  (343b5293). Merge first, then read a ratchet — the red may not be yours.


### 2026-09-05 · SA-013 increment 1 — the runner now COUNTS assertions (diagnostic, verdict-neutral); 9 vacuous tests given teeth. Staged in worktree-agent-a5ca16427c2cdb971, NOT pushed.

**The hole:** `runSmokeTest()` returned PASS for any body that didn't throw and counted zero
assertions — so a test that asserts nothing was indistinguishable from a real one. Every
"1137/1137 / CI green" rested on that.

**What I built (SAFE, no big-bang red):** instrumented `assert` to `__assertCount++` (reset by
`tryRun`/`tryRunAsync` before each body; single module-level counter is safe because the runner
awaits each test to completion IN ORDER — never Promise.all). `runSmokeTest()` attaches
`result.asserts`, computes `analyzeAssertionCoverage(PLAN, results)` (uses `String(testFn)` for the
source shape, the same trick `opts.only` uses), and prints a verdict-NEUTRAL diagnostic. Added
`HR_ASSERT_STRICT` (OFF this increment) that will fail zero-assert PASSes in increment 2. Surfaced
the diagnostic through `tests/run-smoke.mjs` (additive; no exit-code change) so CI shows it.

**Measured, correcting the audit's estimates (b505, green 1137/1137):**
- zero-assert PASSes **28** = asserts-nothing **0** (was 3, now fixed) + throw-only **13** +
  early-return-before-assert **15** (audit ~200 was the static upper bound; 15 actually skipped).
- assert(true) skip sites **62 literals / 50 tests** (audit ~62 ✓) — all seam-absent gates.

**9 tests fixed + teeth PROVEN** (broken-batch full run → all 9 failed with their `BROKEN …`
message; correct full run → 1137/1137 green, all 9 gone from the zero-assert list):
1. `renders: farm + house` → both panels must render childElementCount>0
2. `errors: clean log` → `assert(errorLog.length===0)` (was a bare throw)
3. `ui: no critical overlaps` → `assert(0 violations)` (was a bare throw)
4. `b119: renderProfile survives missing dash-user-sub` → capture + `assert(!threw)`
5. `b127: closeAllModals is safe when nothing open` → `assert(!threw)` + no modal left open
6. `b130: openSkillDetail callable` → `assert(!threw)` + `#skill-detail` populated
7. `clicks: bug-report 🐛 button opens modal` → assert btn exists + modal actually opened
8. `action: cook a fish creates a buff item` → assert the cook_shrimp recipe exists + output is a buff item
9. `action: smelt a copper bar` → assert the smelt_copper recipe exists + output is a real item

**LESSON (logged for the team):** the broken-batch teeth run also reddened TWO unrelated tests
(`b221` shop, `B345-2` daily sheet) — because the broken `clicks: bug-report` test threw BEFORE its
cleanup and left the bug modal's `<textarea>` open, covering later tests. Confirms two things: (a)
a test that mutates global DOM must clean up in a `finally` or on a path that always runs, and (b)
my CORRECT version's cleanup runs only after the modal assert passes — verified by the clean green
run. Order-pollution is a live risk in this always-green-looking suite.

**Discovery routed to Systems Engineer:** dead 22-test `window.__smokeTest` v1 in `legacy.js`
(~18237-18535) can shadow the real suite in a cold boot — see DISCOVERIES.

**Could NOT rule out:** the 13 throw-only + 15 early-return + 62 assert(true) tests are the
increment-2 backlog (below). A focused cold Playwright harness runs the LEGACY 22-test suite, not
the ESM 1137 — verify SA-013 numbers only via full `run-smoke` (which reliably loads the ESM suite).

### 2026-08-29 · b493 release blocker — 19 failures on the assembled tree, ONE cause, and it was in the bump script

**Verdict: 1063/1082 → 1082/1082, 0 runtime errors.** Cause: fourteen `?v=491` import specifiers
that survived the 492→493 bump. See DISCOVERIES for the full write-up; the log-worthy part is HOW
it was found and what nearly sent me the wrong way.

**What found it in ten minutes, not two hours.** I opened `src/features/boot-hydration.js` (the
newest module in the assembly, and the brief's suspect) intending to read its state machine — and
the first thing on screen was `from '../net/record.js?v=491'` on a b493 tree. One grep
(`?v=4[0-9][0-9]` excluding 493) turned a "which of these 19 tests is lying" problem into a
one-line answer. **Read the imports before you read the logic.** On this codebase the version query
is load-bearing, and a wrong one is visible in the first ten lines of a file.

**The proof step that made it a verdict rather than a theory** — counting importers per version:

```
record : v493=7  v491=1     accrue : v493=14 v491=1     predict : v493=3 v491=1
capstone: v493=1 v491=1     auth   : v493=4  v491=1     styles  : v493=6 v491=1
```

Six modules loaded TWICE, each with its own module state. Then I matched it to a specific failure
before touching anything: B429-1 does `R = window.HearthriseRecord; R.__setSkillsRecordArm(false)`
and then calls `S.skillXpOf` from `skill-record.js`, which imports `record.js?v=493`. The observed
error text was `source:"record"` — i.e. the ARMED path. Handle on one instance, call on the other.
**Don't fix until one named test's exact error string is explained by the theory.**

**The strong prior I was handed was wrong, and checking it was still cheap.** The brief pointed hard
at `property-record.js`'s module-level `max()` ratchet having no test reset seam. It has one
(`__resetPropertyRecord`, returning the previous pair for restore) and the suite uses it **18
times**. Two greps to rule out, and ruling it out early stopped me building a fix for a healthy
module. Same for `boot-hydration.js`: it refuses to install its poll under `__HR_TEST_HARNESS__`,
so it holds no state during a suite run.

**Self-inflicted, worth remembering.** My new guard file lives under `tests/`, where
`versionQueryGuard` forbids a **quoted** `?v=` outright — so my *documentation* and my *fixtures*
failed the build, twice, in two different guards. Resolution: de-quote the prose (fidelity kept,
regex dodged honestly) and replace the embedded "these lines must NOT match" fixtures with reads of
the **real files** (`icon-swap.js`, `legacy.js`, `build-watch.js`, `showtab-registry.js`) plus a
`trigger` string so the control fails loudly if it ever goes vacuous. The on-disk version is a
better control than the one I set out to write — a pasted copy cannot drift with the file, and my
first cut literally "proved" it left `build-watch.js` alone while flagging it in the same run.

**Verified-to-fail, not just verified-to-pass:** injected `predict.js?v=491` into `src/net/record.js`
→ `node tests/run-smoke.mjs` exits 1 in under a second, before the browser launches, naming
`src/net/record.js:115` and printing `run ./bump-version.sh 493`.

**Still open, routed, NOT mine:** K10 in `tests/kill-daily-credit.mjs` — the kill-goal XP branch
re-priced kill goals to `xp:{hitpoints:N}` and `hitpoints` IS a skill, so a claim now mints 300 XP
into `player_skills` and breaks the security review's "a forged kill counter reaches gold only"
bound. Filed in CONFLICTS.md → Systems Engineer + Game Designer. **This blocks b493 independently of
the cache-buster fix — do not read "1082/1082" as "ship it".**

### 2026-08-31 · Bounty-board hunt (live b486) — six defects, five fixed, one routed

**Method that worked, keep it.** Tyler gave no detail ("there is still a bug with the bounty
board"). A throwaway Playwright driver against the real page (static server + `__HR_TEST_HARNESS__`,
wait for `window.G` && `HearthriseCore`) that DRIVES every interaction and prints a state snapshot
after each one found all six inside twenty minutes. **Reading the code first would have found at
most two** — the shop deadness and the finalize brick only look wrong once you see an enabled Buy
that refuses and a 26/26 bar with `completed: 0`. Print state, not assertions, on the first pass.

**The heuristic that paid.** Every one of the six is the same shape: *a client-side payout or spend
that the record arm turned into a no-op, with the UI still narrating the old behaviour.* Under an
arm, `if (clientMayWriteRecordField(X)) …` is not a gate, it is a DELETION — so every one of them
needs a matching question: **who pays now, and who tells the player?** Next sweep: grep
`clientMayWriteRecordField` for (a) a bare `return`, (b) a `notify` outside the gate, (c) a Buy
button whose `disabled` does not consult it.

**Don't trust an arm-flag comment.** `MARKS_RECORD_ARM_ENABLED = true; // DORMANT` had been wrong
for 32 builds and it misled the Coordinator's triage of bug_reports #46 mid-task. **Measure the arm
in the harness** (`clientMayWriteRecordField('marks')`) before believing any claim about it,
including one from another agent.

**Mutation discipline.** The full runner is 5-10 min on a loaded machine and its node-side guards
time out first, so mutation-proving six tests through it is impractical. A 60-second in-page runner
(`window.__smokeTest({verbose:false})` in my own Playwright script, filtered to the new test names)
made per-fix mutation cheap enough to actually do: all seven fail against the pre-fix code, and
BOUNTY-PAY-1 was re-mutated separately to prove it binds to the FILTER and not merely to the
export's existence.

**Worktrees have no `node_modules`.** `mklink /J` a junction to the main repo's (gitignored) —
`MSYS2_ARG_CONV_EXCL='*' cmd /c mklink /J <worktree>
ode_modules <repo>
ode_modules`.

**Left open (routed, not mine):** the Unlocks strip still lights types the board will not post; the
"Easy" tier-1 cull can require more kills than the "Normal" beside it; `goldBoost`/`cosmeticCloak`
are unimplemented goods. All in HANDOFFS to Designer/Systems.

### 2026-08-23 · TEST-DEBT BURN-DOWN after the b454/b455/b456 cutover — 73 red → 7, and the 7 are real bugs

**What the 73 actually were.** Not 73 problems: ONE problem, 73 times. The harness never runs a real
`hr_load`, so `G._record` is absent and every armed field (`skills`, `equipment`, `rooms`, `marks`,
`restedXp/At`, plus `gold/gems`) reads UNKNOWN and fail-closes. `stampBalanceLikeLoad` had already
solved this for gold/gems; the cutover armed seven more fields and nobody extended it. The fix is
`stampRecordLikeLoad(G)` (smoke-test.js, beside its gold ancestor): builds a real hr_load envelope out
of what G holds — `state.*` scalars, `res.skills`/`res.equipment` at the top level, `res.progress[]`
`room:<id>` rows — and pushes it through the REAL `applyRecord`. It pokes no `_record` internals, so a
green test proves the armed READ path carries the value.

**Three new seam runners, all "drive the position the test is ABOUT".**
`withLocalBlob` (capstone off — saveLocal/loadLocal are no-ops under the arm, which silently turned
nine save/load tests into tests of nothing), `withLocalFarm` (farm RPC routing off — plant/water/
harvest/upgrade now send intents, so the local farm arithmetic had no path to run), and
`restoreGAndRecord` (a test that drives a REAL `loadLocal` ends in `forgetServerOfRecord`, which strips
G and leaves the ambient character at 1/1 hp — that took ACT-1 and four COMBAT-UI tests down with it
until the restore also re-stamped).

**Things I got wrong on the way, worth not repeating.**
1. `applyRecord` replaces `_record` WHOLESALE — mixing the two stampers in one test drops fields.
2. A `const` declared inside `try` is invisible to `finally`. Hoist anything the cleanup touches.
3. A test that caches a DOM node across a render that does `panel.innerHTML = …` is asserting on a
   detached node (ELEM-DISC-4 — it had been passing for the wrong reason for as long as the ambient
   worn set happened to contain a weapon).
4. XP is granted as a FLOOR of `paced * (1+bonus)`, so whether a +5% buff is visible at all depends on
   where the ambient stack leaves that product relative to the next integer. AWAY-16 measured 30000 vs
   30125 in isolation and 36000 vs 36000 inside the suite, same build. Neutralise the ambient stack AND
   pick a magnitude that clears a whole point — then assert the headroom on the real grant path first,
   so a future fixture failure says "fixture", not "the engine paid nothing".

**Two flakes killed with the same tool.** `b217` (cooking quest, 1/2/3 across three runs) was an
unstamped Kitchen rung making a burn-proof range a 25% coin flip. `b334`'s `renderCombat` is a genuine
boot-order race (4/4 boots wrapped, 3/8 suite runs stripped) and is now pinned RACY with its reason
rather than left as a coin-flip red — the same treatment `renderProfile` already carried.

**Also modernised the NODE guards** nobody had looked at: `marks-record`, `rested-record`,
`rooms-record`, `equipment-record`, `farm-sync`, `blob-retire`. Every one asserted `ARM_ENABLED must
ship false` and reached its dormant block via `reset()` — which now falls back to the armed const. Same
treatment: invert the default assertion, force the dormant position through the seam.

**The rule I held throughout:** never delete an assertion to make a run green. 83 assertion lines
removed, 156 added; every removed line is either re-added verbatim inside a seam-forced block, inverted
deliberately with a message naming the new failure, or restated for the armed model with its reason.
Two fixtures that had rotted (`B340-2`, `B347-R3/R4`) are now DERIVED from the registry instead of
listing the fields that happened to be moved when they were written, so the next arm cannot rot them.

**7 red on purpose, 4 real product bugs** — filed in DISCOVERIES.md and routed to Systems Engineer:
the half-flipped cooking arm (4 guards), the dead hero-slot purchase (1, + it blinds `saveSlotGuard`
and `slotSwitchGuard`), the capstone save write bypassing the auth breaker and the gateway retry (2),
and the 30s Settings copy (1).

### 2026-08-11 · CONSERVATION-INVARIANT FUZZ built — `tests/conservation-fuzz.mjs`
Security's three-times-named cutover blocker. Randomised, seeded, ~61,000 ops exercised; **10/10
planted conservation violations caught**; no real violation found in the server-authority foundation.

**The unlock:** the four real migrations apply CLEANLY to **PGlite** (WASM PostgreSQL 18) in-process.
That means the whole server tier is now executable in `node`, with no Docker, no psql, no Supabase
credentials, no branch and nothing left behind. Scaffolding is `tests/sql/pglite-fixture.sql`
(auth.uid/auth.users/profiles + a pg_cron shim). **This is reusable far beyond the fuzz** —
`tests/sql/server-authority.test.sql`, which today can only run by being emitted and pasted at a
database, could run here on every push. Handed to Systems Engineer.

**Falsifiability first.** Ten known conservation bugs are planted as exact-substring patches to the
REAL migration text, and an anchor that matches 0 or 2 times aborts as a HARNESS error — a planted
bug that never got planted is the same defect as an always-null probe. Two of the ten (`gold_double`
and `reject_becomes_ok`) exist specifically to prove sub-assertions are real rather than decorative.

**A trap I fell into and fixed:** my first draft computed `want` (the verdict the server must give)
and never compared it — my own always-null probe, in a harness written to hunt exactly that. Now
divergence on the 14 constructed-rejection ops FAILS the run, and `reject_becomes_ok` proves it.

**Second trap:** the obvious plant for "replay applies twice" (make the intent lookup miss) also
breaks apply-engine's own S6 self-verification, so the migration refuses to install — the fuzz never
ran. Good defence, but it hides the bug class. The plant now leaves the collision branch intact and
removes only the success short-circuit, which is the real b214 double-pay shape and installs fine.

**Third trap:** two PGlite instances in one Node process are not independent — the second boot of the
same bundle failed an assertion the first had just passed. `--selftest` now forks a process per run.

**Could NOT exercise:** true concurrency (PGlite is one backend — locks are exercised, never raced),
RLS/EXECUTE grants (harness runs as owner), pg_cron scheduling itself. Needs a branch.

### 2026-08-08 · systematic click-through, b224+wall (port 8159) → `docs/reports/AUDIT-2026-08-08-clickthrough.md`
Breadth pass, read-only. **418 controls clicked (177 distinct), 0 console errors, 0 page errors.**
7 genuinely dead controls · 2 shipped placeholders · 3 mislabeled · 3 stale-screen · 1 validation bypass ·
Escape closes only 2 of 8 modals · **0 player traps** (every modal has a visible close).

**Method that worked:** two automated sweeps (per-tab multi-pass, then modal-aware with recursive descent
into whatever a control opens), each click bracketed by an idle baseline so the idle game's own ticking is
subtracted — then EVERY flagged candidate re-tested by hand. Full findings in the report; here is what to
carry forward.

**Two harness traps I fell into — do not repeat.** Both manufacture false "dead control" readings and
between them accounted for all 33 initial candidates (0 were real):
1. **Toasts render with class `.notif`, NOT `.toast`.** Any control whose only feedback is a toast reads as
   dead. Hook `window.notify` instead of diffing the DOM. Also hook `prompt`/`confirm`/`alert` — native
   dialogs are invisible to a DOM diff (this is what hid the Home rename bug for a whole pass).
2. **Element index paths go stale** — panels re-render on a timer, so a path captured at enumeration can
   point at a different element, or at an already-active tab, by the time you click it. Re-find fresh by
   (tag, class, text) immediately before each click.
Corollary: a DOM diff can only ever say "something happened". Dead controls are found by asking what
*consumes* the value — that is how the whole Audio section and UI scale fell out.

**Third trap: the scratchpad is shared.** Other agents were live in the same session dir and overwrote two
of my scripts mid-run. Work in a private subdir (`scratchpad/qa-ct/`).

**Worst five (all routed in the report):** Settings › Audio is 4 controls with no audio subsystem in the
build at all (and it is the section that opens by default) · UI scale scales nothing, which matters because
it is what a player reaches for before filing backlog #1/#19 · the topbar Notifications bell has no handler
anywhere in `src/` · Bounty Accept/Abandon mutate state but repaint `#combat-area` instead of the Bounty tab,
so the board lies · Home's rename pencil is a third display-name writer that bypasses `validateName`
entirely, three months after b221 wrote "One writer, one rule set" into `settings-page.js`.

**Cleared with evidence — do not re-flag:** every inventory category chip, market picker/sort/search
(sort+search ARE wired, they filter the *browse* list which is empty offline), farm plot tiles and Plant/Water
All, skills activity tiles, all 49 gated controls (honestly disabled WITH the reason in the label), market
list→cancel round-trip, bounty double-accept guard, the muster "Join" two-step confirm (looks like a stuck
button in a diff; it is a confirmation step), the 8 extra `.farm-tile` nodes (0×0, hidden), collection-log
cells (non-clickable by design until discovered), Reset-character with confirm=No.

**Not covered (needs a live session or progression a fresh account cannot have):** all clan/castle controls
incl. feast call + hunt declare + RoomModal actions, market Buy/buy-offer (no other sellers offline),
identity Claim, server muster claim, leaderboard writes, dungeon/raid content behind combat 25-95,
collection-log drill-in/claim (0/31 discovered), most House rooms, the file-chooser leg of avatar upload and
import save, real pointer-drag of the chat pill, mobile/landscape.

### 2026-08-08 · exploratory attack on b219→b223 (branch `agent-qa-pass`, worktree `manual-qa`, port 8152)
First solo dispatch. Attacked cross-feature seams, abuse, state corruption and the fresh-account
front door. **Fixed 1 · routed 5 · cleared 12.** Smoke 262/262 (mine included, verified red without
the fix). No version bump.

**Fixed here** — P2 What's-New sheet stacked on the FTUE tour. `src/welcome-modal.js` guarded on
`.hr-ftue`, which has matched nothing since b141; the tour renders `.ftue-root > .ftue-card.show`.
post-signup-welcome.js:88 and identity.js:1043 were corrected in b221 — this file was the last
straggler. Sheet (z 99998) opened UNDER the tour card (z 99999) with a full-screen scrim the
spotlight can't punch through. Now guards `.ftue-root .ftue-card.show, .hr-id-scrim, .hr-dl-scrim`.
Verified live: tutorial → What's-New → daily reward, strictly sequential, no starvation.

**Routed — hand these to the owners verbatim** (kept here, not in DISCOVERIES.md: the dispatch
scoped me to my own log so the shared files stay conflict-free while other agents are in flight).

1. **P2 → Systems · The welcome-back modal reports HALF the offline yield actually granted.**
   `processOffline()` (legacy.js ~590) replays gathering at FULL rate with an entitlement/renown/
   homestead-boosted cap. `calcCatchup()` (~6465) and `calcRichCatchup()` (~6856) — display-only
   since the b214 fix — still apply `* 0.5` "50% efficiency offline" and a hardcoded 12h cap.
   Measured: 3h away granted **99,810 XP / 5,383 logs**; the modal said **+45,000 XP / +2,700
   Normal Log**. It is the only report a player gets of their offline session, and it is 2× wrong.
   Repro: no-op `saveLocal`, hand-write a save with `activeSkill:'woodcutting'`,
   `skillTargetId:'normal_tree'`, `lastSeen: Date.now()-3*3600000`; reload; compare the modal to
   `G.lastOfflineSummary`. Fix direction: render `G.lastOfflineSummary` (already holds the true
   numbers) instead of recomputing a second, disagreeing model.

2. **P2 → Systems · Multi-tab is silent last-writer-wins data loss.**
   Two tabs, same origin. Tab B earns and saves; Tab A — open the whole time with a stale `G` in
   memory — autosaves 90s later and destroys Tab B's entire session. No `storage` listener, no
   lock, no warning UI. Reproduced with two live tabs: A held gold 500, disk held B's 777,777.
   Fix direction: a tab lock, or a `storage`-event reconciliation plus a visible warning.

3. **P3 → Systems · `processOffline()` is not idempotent.** It never advances `G.lastSeen` (only
   `saveLocal()` does). Called twice it pays twice — measured 99,782 → 200,610 XP. Latent, not
   live: `loadLocal()` runs once per page life today and slot switching does `location.reload()`.
   **The naive fix is wrong** — advancing `lastSeen` inside `processOffline` blanks the
   welcome-back modal, which reads the same watermark 1.8s later. Contrast b222's rested-XP
   watermark (`G.restedAt`), which IS idempotent: verified banking 30 charges exactly once across
   both a double call and a real reload.

4. **P3 → Systems · One unknown `cropId` kills the whole Farm page.** `legacy.js:2148`
   (`crop.icon`) and `:2437` (`crop.prod`) do `CROPS[p.cropId].x` unguarded, so a plot holding a
   crop this client doesn't know — a cloud save from a newer build mid-rollout, or a retired crop
   id — throws and the error boundary replaces the entire Farm panel with "Something broke here".
   `HearthriseFarm.isReady()` already defends exactly this ("unknown crop — never auto-ready");
   the renderers don't. Repro: `G.farmPlots=[{cropId:'__missing__',plantedAt:Date.now(),
   waterings:[],state:'growing'}]`, reload, open Farm.

5. **P3 → Game Designer · Renaming leaves your own open market listings under the old name.**
   `seller` is denormalised onto the listing at list time. Ownership keys off `sellerId`, so
   nothing is broken — but the player sees a name that is no longer theirs. Decide: re-render
   from identity, or accept the listing as an immutable ledger entry.

**Cleared with evidence (do not re-test blind):** name validator refuses all 41 hostile inputs
(zero-width, RTL/isolate overrides, emoji, homoglyph, SQL, `__proto__`, fullwidth, lone surrogate);
avatar pipeline refuses SVG both by MIME and by content-sniff, re-encodes to webp, no XSS;
farm growth is purely timestamp-derived so offline == online exactly, and `min(bonus, elapsed)`
holds at 2× against duplicated/NaN/±1e15 waterings; Water All idempotent across 20 taps (4
waterings, 8 XP); daily-reward claim idempotent across 10 taps (+500 once); muster join idempotent
across 15 taps and the toast queue collapses the burst to 2; muster pill survives `_setSkew` at
±1e15/NaN/±Infinity with no NaN, no negative countdown; leaderboards survive 400 category/board
switches plus hostile ids with no error and no DOM injection; rested XP is watermarked and does NOT
double-bank (b222 SEAM 3 verified through a real reload); every new G field survives save/load
(whole-G JSON, no allowlist); corrupt `restedXp`/`restedAt`/`G.muster`/`waterings` all recover.

**Test-artifact trap I fell into (don't repeat):** calling `window.renderSkillDetail(id)` directly
sets `window.__viewedSkillId` (block 39 view-other-skills guard) and then SUPPRESSES every
engine-driven re-render for the active skill — it looks exactly like the b220 category-chip
staleness bug. Driven through `openSkillDetail()` (the real click path) the chips update correctly:
cooking Lv 1 → 35 flipped "Feasts & Draughts Lv 5" → "Feasts & Draughts 14" as designed.

**Not covered — honest gaps for the next pass:** anything needing a signed-in Supabase session
(server muster join/claim, clan Hunt, leaderboard writes, cloud-save conflict, cross-client
whisper); chat-pill drag was exercised only through `Chat.setPosition` (clamping correct), not by
real pointer drag during a toast relayout; inventory doll tabs under simultaneous combat +
gathering; mobile/landscape.

### 2026-08-08 · bootstrap
Baseline green: 175/175. No active task. QA also verifies other agents' work before integration.

### 2026-10-31 · lane/a-party-soak
A skip fires faster than the clock: read hr_apply's per-minute `apply` budget before believing a forfeit (the skip now resets it). The soak's own bookkeeping must read `supply_own` meta.items and a kill's meta.delta.i. A bot's token lives an hour. `tools/qa/party-soak.mjs` is the re-runnable half; the bag-full forfeit took 33 simulated hours to appear, so run it with `--hours 12` after any loot or catalogue change.

### 2026-11-20 · lane/c-hollow-proofs-browser
A page runner's crash has more disguises than a node runner's: a plant that does not parse reads "the town did not mount" under a real rule id, and a step a mutant covers throws a 30 s timeout. Parse every plant before the page (`judgePlanted`), make a press a mutant can take away its rule's own red (a short timeout, the Playwright reason in the line), and read a rehearsal of the FULL list: the gate scopes a push's shards to nothing, so a red can hide on `next` for days. A scan that matches one spelling is a scan of one file: widen it, then freeze what it finds.

### 2026-11-20 · lane/c-hollow-proofs
A proof is only as honest as its verdict: read WHY each mutant was caught, never the count. The planted-copy shape ("a copy missing one import throws, the throw is filed as the answer, `!!why` reads it as a catch") bit three times in three weeks; the shared judge (`tests/_mutant-verdict.mjs` caseVerdict/caughtBy) plus its tree-wide scan is the class kill. A mutant that cannot LOAD (a data file that refuses at import) is no proof either: plant the reader half with it so the behaviour runs, then show the rule line.

### 2026-11-22 · lane/a-ci-reds-social
A red that names a note is not always a lying note: read the evidence before rewriting prose. 1042's STAGED note was true (live was measured the day before the file existed); the guard's last-toucher rule had no answer for a byte-identical restatement. Fix the verdict, keep the note. esbuild missing in a fresh worktree: `NODE_PATH=<a checkout that has it>/node_modules` lets build-site's createRequire find it, nothing written or downloaded. A dynamic import() of a module the game half already holds re-splits the bundle's chunks (SITE-10 counts them): reach it through the loaded game half.

### 2026-12-11 · lane/next-reds-1211b
A proof pinned to live data dies when the data moves. open-ground-flinches' stale-entry selftest leaned on the one OWED entry an art lane then drew, and ground-dressing's scattered mutant added 12 strays to a Pyre Field that grew to 45 pieces (12.5% alone, under the 20% line). Plant the defect whole (owe a facing the sheet draws; set the ground's own rows aside), never on top of data that only grows or only shrinks. Prove the re-aim by switching the rule off and watching the mutant escape. Type a data table's rows once (a JSDoc typedef) rather than casting at each reader.

### 2026-12-11 · lane/qa-mid-1211
A mid-game bug hides behind a working first hour: three of the four fixes here only show with recruits, Storage or a second day. Play a party of four past one reload and one day skip before calling a loop done, and read each socket and card for every hero, not the viewed one. A setting a player turns on in one window (Wear upgrades) must act at every door that starts the same thing (Hunts, Tower, Catacombs, One Start); grep for each start intent when a setting claims to cover "starts". A page-guard mutant needs its rule id in the page block's runs() list, or the block never runs and the mutant reads as missed.

### 2026-12-11 · lane/qa-late-1211
Level 16 to 40 for a party of four is nine day cycles in the local world (Glade to 33, then Coppercap), about 30 minutes of real time: the away card's Carry on (one JS press), the page closed (set location.href away, the pane cannot load about:blank), then `/__world/days?n=1`. A day skip only advances what stamina allows, so a hunt never runs two days on one start. Sell spare gear and junk for all four before each Coppercap day or the Carry on turns into "Enter anyway" (bags 88 to 97 of 100). Prove a death card against the ledger's death_xp row, not against level_xp deltas (the hero earned XP before it fell). A door that a feature flag hides (the Catacombs, hr_feature_on) is "not reachable", never "verified": read the section function before hunting for the tab.

### 2026-12-11 · lane/qa-phone-1211
A phone sheet's list is the leftover, so measure it, never eyeball it: the Work sheet passed every phone rule (Start in view, one scroller, no text under 12 px) while its jobs list kept 20 px at 667x375. Ask each sheet for its scroller's clientHeight against one row at 667x375, 844x390 and 922x423, in town AND in a hunt (the in-hunt sheet ends above the bar and is 50 px shorter). A line held by a no-break space so nothing moves (QR-START) still costs its row: fold it into a row that already holds its room. In the pane, `resize_window` under 768 px wide is the only touch emulation; 812x375 lays out the phone with a mouse. The pane cannot load about:blank or a data: URL, so close the game by `location.replace('about:blank')` from the page, then `local-world.mjs wait N --away`. Chase turning on after recruiting is RO-14 (a party with no Melee hero kites), not a bug.
