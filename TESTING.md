# Hearthrise — Testing

> **One rule:** every bug we fix gets a test added in the same commit.
> If a bug came back after a "fix," the fix wasn't real — it just hid until conditions lined up again.

---

## How to run the tests

The record gate is the GitHub matrix (`.github/workflows/smoke.yml`, CLAUDE.md §3.3). Locally:

| Command | What it is |
|---|---|
| `node tools/lane-done.mjs` | the lane gate: ratchets, client guards, the replay guards your diff touches (CLAUDE.md §4) |
| `node tests/run-smoke.mjs` | the node guard suite: server, engine, economy, catalogue, asset, secret and edge-payload checks |
| `node tests/client-boot.mjs` | boots the client in headless Chromium |
| `node tests/hunt-core/<module>.mjs`, `tests/session-core.mjs`, `tests/envelope-contract.mjs` | module tests for the hunt engine, character sessions and the envelope |
| `node tests/schema-drift.mjs` | replays the migration chain from the longest cached prefix (tests/pglite-template.mjs bootChain; `--full` from zero) and applies the staged tail a second time, byte-identical |
| `node tests/run-ci-local.mjs` | reproduces a GitHub red locally; never a gate |
| `node tests/core-loop.mjs` | the nightly loop against the real edge verbs |

The in-browser suite (`src/features/smoke-test.js`, `Ctrl+Shift+T`) was deleted with the old client on 2026-10-17.

---

## Run tests in the cloud, not on Tyler's PC

Tyler plays and streams on that PC. Anything longer than a minute or two goes to GitHub (free, this repository is public).

| You want | Do this | Costs |
|---|---|---|
| The tests your branch touches | Commit and push, then `gh workflow run lane-tests.yml --ref <branch>` | 1 machine |
| One or a few tests, proofs included | `gh workflow run lane-tests.yml --ref <branch> -f tests="tests/party-ui.mjs, tests/party-ui.mjs --mutate"` | 1 machine |
| Any branch, before a full run | Push it, then `node tools/before-release.local.mjs --remote` | 2 to 24 machines, up to an hour |
| Everything a release would run for your change | `node tools/guards-for.local.mjs --remote` | about 60 machines, once, when the branch is ready |

- **From a cloud thread**, where `gh workflow run` is refused: `gh api -X POST repos/bugsquisher1/hearthrise/actions/workflows/lane-tests.yml/dispatches -f ref=<branch> -f 'inputs[tests]=tests/party-ui.mjs'`.
- **Read the answer:** `gh run view <id> --log-failed`, or `gh api repos/bugsquisher1/hearthrise/actions/runs/<id>/jobs`. End your turn while it runs; never sleep in a loop for it.
- **Not on `main` yet?** GitHub starts a workflow by hand only once its file is on `main`.
- **A cloud thread can also run them itself:** `npm ci`, then `HR_CHROME=/opt/pw-browsers/chromium node tests/<name>.mjs`, one page test at a time.
- **Still on the PC:** applies, deploys, the play gate, and anything that needs its token.
- **The account runs about 40 machines at once.** A release goes first, so look before a wide run: `gh run list --limit 10`. Never cancel another thread's run, and never start a bare `smoke.yml` on your branch: that is the full sweep.
- **While a release run is going, your branch's own `smoke.yml` run plays only the tests your branch touches**, on one machine, and says so at the end (`tools/release-proven.mjs --touched`). It is a quick check, not the record: start the wide one again after the release. A full sweep asked for by name (`rehearse_range=full`) waits for the release instead.
- **Before any full run**, run `node tools/before-release.local.mjs --remote` on the pushed branch (a cloud thread too). It starts at the last look or full run that judged your work and asks what that run left red, cut off or unasked, what changed since, and the last nightly's reds, as plain tests and as planted faults. A test that lists a folder something changed in, and every short text test, is asked plain too, touched or not. It keeps going past a red, so the reds come together. Fix them, push, run it again: the second look asks only those and your fix. Green means everything was asked, so a check that had no time is not green. `--list` shows the plan without running it.
- **A full run is refused without a green look at its very commit** (prose and apply notes apart): a release that must be its own full sweep, and a bare `smoke.yml` on a feature branch. So bump the version before the look. In an emergency, a commit message line `Full run without a look: <reason>` starts it.
- **Update tests with the change.** The commit that changes a screen, a word or a number also changes the tests and planted faults it outdates. `node tests/mutant-anchors.mjs` (40 s) finds planted faults whose code moved; run it after every merge.
- **A release proves itself.** When no full sweep has seen the commit a release is built on, its own run is the full sweep (about two hours), and every job has to be green. Planted faults in look, wording and balance tests wait for the nightly. Otherwise it proves only what it changed. No sweep of `main` has to be started for a release.
- **A new guard** registers itself with its `// ci-step:` header and `node tests/ci-shape.mjs --write`. The plain and database jobs run three guards side by side, each in its own copy of the tree (`tools/ci-slot.sh`), so a guard may plant faults in files but may not rely on a fixed port, a fixed path outside the tree, or what another guard left behind.

---

## When a test fails

1. **Read the failure reason** — the ✗ line names the assertion that broke.
2. **Don't disable the test** — the test is the contract. If the contract changed, update the test in the same commit as the behaviour change.
3. **Don't ship while a test fails.** A guard is never loosened, skipped or deleted to get green (CLAUDE.md §2); the one exception is Tyler's 2026-10-19 test-only push while the game is closed (CLAUDE.md §3.3).

---

## When to add a new test

> **Whenever you fix a bug OR ship a new feature. No exceptions.**

Two trigger conditions:

**1. Bug fixes** — every fix gets a regression test in the same commit. The test should fail without the fix and pass with it. That's how we know the fix is real instead of "the symptom went away on this branch but the underlying mechanism is still broken."

**2. New features** — every new feature gets at least one happy-path E2E test in the same commit it ships. The test exercises the feature the way a player would: send the intent, read the envelope the server returns, verify the state changed. Anything touching combat, death, hunt sessions, stamina or supplies also gets a test with the browser closed (the hunt keeps running on the server).

The "extra time" rule: budget 10–20% of every feature's build time for its tests. A 2-hour feature gets ~15 min of test work. A full-day feature gets ~1 hour. Tests written *during* the feature take a fraction of the time of tests written later (you already have the API surface and edge cases in your head). Tests written *after* a regression are always the most expensive — you're rebuilding context plus paying interest on the bug.

Put the test in the owning module's test file under `tests/` (e.g. `tests/hunt-core/<module>.mjs`) and register any new file in `.github/workflows/smoke.yml`. A standing guard also carries a `--selftest` or `--mutate` proof that it goes red when the code it guards breaks.

### The fixture rule (named after four instances, 2026-08-30)

> **A fixture assembled from a base object — or hard-coding a value it does not
> own — tests the fixture, not the system.** Build every fixture from the
> producer's REAL output, and read every threshold from the catalogue that owns it.

The four instances that earned this a name, all found by security review or
mutation proof, none by the suite itself:

1. The (since retired) away-vs-live parity fixtures compared the two sides *with each other*, so
   an away-only condition planted on `fx.autoEat` moved both identically and
   stayed green — the blind spot that let a false "server only eats away" premise
   survive two weeks and nearly ship an item-destroying "fix" (b497).
2. The renown-faucet prune probe ran on rows younger than the prune's own 7-day
   floor, so "nothing was deleted" passed identically whether the rows were
   protected or not. A nothing-was-deleted assertion is evidence ONLY when
   something else WAS deleted in the same run.
3. The bounty-accept refusal fixture was built on a success base carrying
   `bounty_id` — a shape the server cannot emit — so the test passed while the
   entire refusal branch was dead code (b497 F7).
4. `intent-mismatch.mjs` hard-coded a goal target of 25, so a legitimate balance
   retune turned an unrelated guard red with a message pointing at the intent
   cache (fixed in b497 by reading the target from `hr_goal_rewards`).

---

## Changing a database function (hr_apply and the rest)

Nobody edits an installed function by find and replace any more. From migration 4000 on it is written whole, and `tests/patch-chain-guard.mjs` (PATCH-6) refuses anything else, with no waiver.

1. Edit `supabase/current/hr_apply.sql`. It is the text the database runs. No file for your function? `node tools/current-sql.mjs --write <function>`.
2. `node tools/current-sql.mjs --migration <slug> hr_apply` makes the migration with the whole text in it.
3. Write why at its top, its self-check at its end, and its note in the sidecar.
4. `node tests/current-sql.mjs`, then `node tests/schema-drift.mjs`.

The review reads the change as the diff of `supabase/current/hr_apply.sql`. Two lanes changing one function meet there as an ordinary merge conflict: settle the file, then run step 2's text again for the later one. **A branch that joins from now on brings no find-and-replace edit, whatever its number.** Files numbered below 4000 on open branches still edit installed text, and PATCH-6 starts at 4000, so it lets them by. The joiner renumbers such a file past 4000 and states its functions whole. `node tools/new-migration.mjs --renumber <file>` gives the next free number, which is past 4000 only once a 4000 file is on the branch, so check the name it prints. Joined as it was, `tests/current-sql.mjs` goes red for every function it changed.

Never use `--write` to quiet a red after an edit: it copies what is installed and leaves the edit in no migration.

## Living document

When the suite changes, this file should change with it.
