# Systems Engineer — running log

_Your private journal. Newest at top. Team-wide items also go to `DISCOVERIES.md` / `HANDOFFS.md`._

## 2026-12-11 · lane/tower-weapon-keep (upgrade-pick weighs fixed Traits)
1. *A protection gate must price both sides with one function.* The worn piece was priced in steps but the bag and plain worn items were not, so the gate leaked both ways. One `itemStepsPm` for any plain id (bare = 0) and `pieceStepsPm` adding its base's fixed Traits closed it.
2. *A Trait at equal numbers is invisible to Pareto dominance.* The Palisade Sword ties the Iron Sword on every number; only a steps-aware `beats` (more steps at the same numbers) puts it on and keeps id order from picking the plain twin.
3. *A pick whose gain is not a number needs its own words.* At the twin's numbers the line said only "Upgrade: Palisade Sword"; `traitGains` names the Trait it adds. GS-6 reads comments too (a Trait's name in prose is red), so the example names no Trait.

## 2026-12-11 · lane/next-reds-1211c (run 48759632680 on next: levers, type ratchet, CR-1, TW-4)
1. *Shoot the screen before calling a test red a render bug.* TW-4's `--shots` run on the base showed the chest's weapon line whole ("Sword +1 · Worrier I · Requires Level 10"); the reader took the loot item's first `span`, which became the icon's Rare frame once standingOf read fixed Traits. Read the text column the way the stylesheet addresses it (`> span:not(.hh-icon)`), and sweep every reader of that markup (catacombs-window had the same latent read).
2. *A data file under the engine is edge payload, comments included.* pack-edge vendors src/data verbatim, and hr-accrue sat exactly at its ceiling, so a JSDoc type in traits.js was EB-1 red (+370 B). Write the type compact and raise with the reason. guards-for never picks edge-bundle for a core/data edit: pack-edge's walk is a runtime import graph the pick rule cannot see.
3. *A JSDoc on a destructured param is matched by position.* For `draw(ctx, text, x, y, { ... } = {})` every earlier param needs its own @param before the options' tag.
4. *An index signature in a spread param type is dropped from the result.* `T({ seat, ...o })` typed `{seat, source, [k]: any}` returned rows with best/source/scope only; a precise param type flows every field out and turns a misspelled row field red (TS2561, proven on a typecheck overlay).
5. *The levers `keys` pin reads a content-id map as fields.* fixedOn is keyed by item id, so every named piece at a typed rank (3) is a "new key"; named in the gear.traits row, then --write. At 10x named pieces this pin trips on every one (handoff below).

## 2026-12-04 · lane/signin-weight (the set's sign-in stage +39 KB after qa15-social)
1. *Not the bundler: one import.* social-watch.js (a sign-in module, imported by boot.js) took `t` from render/player-text.js, which is every text table (41 files). esbuild only ever puts on the sign-in stage what the entry's static graph reaches. Attribute per source module with the metafile's bytesInOutput (a spy on esbuild.build) on a `--deliver minify` build, base and tip side by side.
2. *Three guards were red and nobody ran them.* MP-1/5/6 and SITE-10 all said so; the lane ran build-site with `--deliver plain` (no esbuild) and guards-for never listed module-preload, which reads every client module by its imports, never by name. guards-for now lists it (and names build-site --check) for any client edit.
3. *A static import of a window's intents is the town's weight.* alerts.js imported clan-intents.js for one Accept press: 3.7 KB minified on the town path. On need by URL (lateImport, a RUNTIME_MODULES row), and MP-7 holds it there.
## 2026-12-04 · lane/qa15-ui (QA pass 15 player A: keys, Chat, coach, Hunts, summary words)
1. *A focus rule cannot judge a mouse.* "Acts only from the World or a HUD control" passed with a popup open by mouse, because a click leaves the focus on its icon. The Leave key now also needs no window but the HUD's own (`startsOpen`, Chat) open and no dialog, question or menu shown, wherever the focus stands. State beats focus for a key nobody can take back.
2. *A home window can be pushed into the fight by a layout rule written for town.* homeAt slides Chat past a four-seat panel; in a hunt that is the middle of the scene. A Chat carried in from town steps aside when its home is cramped; one opened in this hunt is the player's pick.
3. *A pane's keys die between two shells.* The old shell's listener leaves with it and the new one arrives only after the World boots. world-pane holds the keys in between and presses them again on the document (never a HUD control's).
4. *A scratch pick outlives its reason.* Hunts kept a Level 1 hand pick of the Cellar for the session; an opening now gives an outgrown hand pick back to the advice. A window re-opened while it slides out reuses its body, so "a fresh opening" is a new frame, not a key press.
5. *Not reproduced:* the "Better gear found" launcher card over the open Bag (4 heroes, 1366x768). Every producer gates on coachCovered and the widget repaints on each window change; one hero never showed it. Next suspect: a screen layer left behind by a hero switch (count `[data-hs-hud]` after switches with four heroes).

## 2026-12-04 · lane/qa14-load (QA pass 14: Fast 3G first load and return; the waterfall, the worker, a truthful bar)
1. *Measure on a copy of Pages, not on the local world.* QA's 92 s to the character list was the local world: HTTP/1.1 (six connections shared with the API), no-store, and the source's 634 unbundled modules. tools/load-bench.mjs (h2, gzip, etags, max-age, the 28% etag flip) read the bundled site at 19 s to town cold and 8.7-12.3 s back. Fix the tool before trusting it: it imported an export local-world no longer had.
2. *Chromium's preload scanner asks for nothing in a document with a CSP meta,* wherever the meta sits (moving it first changed nothing, measured). So every file is asked for when the parser reaches its tag, and two blocking head scripts first put every stylesheet and module two round trips back (Fast 3G 1.3 s). Tags first, the https move last in <head>, the kill-switch async: sign-in 3.4 -> 2.0 s.
3. *A waterfall is countable without a browser.* build-site's `waterfall` walks the page as the parser does (a blocking script holds every later tag a round), then each module's static imports, then the game list after the entry runs. SITE-10 now ceilings `files` and `rounds` per stage beside modules and bytes; it found a real one on the source: renderers.js had `/* … */import { renderWiki } …` on one line, so the line-start preload reader never listed the Book's module (fixed in tests/module-preload.mjs by reading with comments blanked).
4. *A worker's `keep` racing a test's delete reads as a broken rule.* The page's hand-over keeps ~700 files for a while after the worker is active, and re-kept the file RL-10 had just dropped. Let the cache settle first. And Cache.delete honours Vary: delete with `ignoreVary`, and assert it deleted something.
5. *Emulated throttling does not reach a worker's own fetches,* so a cold visit with the worker on reads flattering. Report cold from a worker-off run.
6. *Measured, median of 2 (load-bench, instant typing):* Fast 3G first visit sign-in 3.4 -> 2.0 s, list 12.7 -> 11.2, town 19.9 -> 17.2; return to town 10.7 -> 3.1 s (54 -> 17 requests on the wire, 942 -> 41 KB). Fast 4G first 1.0/2.9/4.6 -> 0.6/2.4/4.0; return 3.1 -> 1.2 s.
7. *Next levers, measured, not built:* PostHog's 204 KB lands in a cold town stage (defer to the first town frame without losing the funnel's pre-game events); the 512 px tab icon is 273 KB fetched after `load` (asset-director: a 32-64 px icon); 40 atlas manifests are 161 KB in 40 requests.

## 2026-11-29 · lane/a29-party-rules (audit R-03, R-27, the away-night coach handoff)
1. *A per-seat rule read through one helper becomes a party rule by changing only the helper.* hr_party_leave_together_of had three readers (the engine's input, the cascade proof, the panel); making it return the open party's leader's line left all three byte for byte and the engine untouched, the stance's precedent (1056) for "the leader's line is the party's".
2. *An anchor kept inside its own replacement double-splices on a second apply.* Two of my view splices ended with their anchor; the 1025/1059 loop (`v_n = 0 and strpos(repl)`) would have spliced again. Ask "is the replacement already there" first.
3. *A later splice of a staged body re-pins every earlier staged file that pins it.* 1025 and 1059 pin hr_hunt_party_view; the second apply of the staged tail runs them over my image, so each takes 1089's md5 (the established "A RETRY AFTER ..." note).
4. *The tool's "\\'" is a trap in heredoc edit scripts.* Twice a template literal lost its backslash and broke a test file; use the Edit tool for any line holding an escaped quote.
5. *Comment-only edits in src/core pull 160+ tests into guards-for.* Worth it for accuracy here, but plan the run time.
6. *A party rule must still prove a boss room.* The engine forces All come home in a room (combat-sim.js roomOf); the per-hero default had masked that the cascade proof never knew it. With the default off, boss-call-db and boss-hall-db read end_not_proven until the helper answered true while a room is open.
7. *Handed:* the board's state column truncates "Left the hunt" beside the leader's Remove (art-director, CSS).

## 2026-11-29 · lane/a29-social (audit R-17: P-09, P-10, MM-6, C-12)
1. *Time the bug before naming its cause.* "The request never arrives" was 28.8 s: the other screen read at its 30 s poll. A two-account probe with a timer (local-world, `waitFor` in 250 ms steps) told cause from symptom in one run.
2. *A pushed "read yourself" beats a faster poll.* The inbox every client already holds (chat:inbox:<uid>) took one more event; triggers on the two friend tables cover every verb and the purge, spare the caller and a blocked pair, and send only to an online account. No state in the push, so nothing in it can disagree with the server.
3. *A second reader makes order matter.* A poll sent before a nudge's read and answered after it would put the ask back out and drop its alert for good (social-watch tells each ask once). Number the reads at send; show an answer only if no newer one has shown.
4. *Reproduce the audit's click, not only the player's.* MM-6 played fine three ways; `text=Invite to party` lands on the coach card's own text and closes the menu. A harness artifact is a finding too: report it with the repro.

## 2026-11-28 · lane/imbue-d21-d22 (21 11.6: the Leech and the conversion on the contest curve, Fire Edge's waiting row)
1. *Merge the moving base before reading a ceiling.* typecheck-ratchet, edge-bundle and SITE-10 all read red on the brief's base; two of those reds were another lane's work in flight (sig4-followups), and after the merge only my own +20 B gzip and +982 B edge remained.
2. *The town path is minified gzip, so measure it exactly.* Comments cost nothing there; code does. `--boot-path-raise` into the baseline then `git checkout` the file gives the exact bytes. Folding imbueRows to one branch a row (no `continue`, the channel test once, no `set` copy) took my +20 B to 0 without a raise and is clearer code.
3. *A restructure that leans on a data invariant makes the invariant a rule.* One branch a row lets a conversion reach holdsOn, which is only safe because a conversion has no condition; validateImbues now refuses one, with a plant in IM-1 and a mutant.
4. *A candidate anchored on the line you build dies with it.* im-krell-curve edited `leechOf`'s old return; on the new tree it would throw. It now plays the set on the tree, and its why says so.

## 2026-11-27 · lane/p1-dealt-rows (12-targets 8.11 item 2: a guarantee is dealt under personal loot)
1. *A deterministic deal is only as fair as its key is mixed.* (monster unit + swing) mod n: my first synthetic test fed arithmetic sequences (unit +1, swing every 7th kill) and read 29/29/29/14%; real play is mixed by the fight's dice. Measured on the real settle (Muster four, 3 secrets x 4 h): 975 Big Bones for 975 kills carrying it, seats 24.7/27.0/23.4/24.9%. Test with seeded gaps, and measure the real engine before trusting a rotation.
2. *Move an event's shape into one exported function, keep the old anchor.* `drops.js dropEvent` now builds the drop event for a rolled and a dealt unit; returning `({ ... })` kept drop-tables.mjs's "the roller reveals nothing" anchor live without editing that slow guard, and the mutant now bites both paths.
3. *A new divisor needs an empty-set guard.* `itemOwner(j, 0, …)` throws, so the "rollers of nobody" mutant became a HARNESS throw, not a catch; `if (!by.length) return;` makes the kill fail safe and the mutant is caught by PLP-1 again.
4. *A dealt rule gives Security an exact bound.* Sum over seats of a guarantee's units = the window's kills of the monsters carrying it; PLP-4 asserts it on both doors (S-31's row).

## 2026-11-27 · lane/job-goods-vendor (HANDOFFS kit-bands-2-3 item 5: a job good never sells past its inputs plus its work, S-33)
1. *Measure the sale, not the book.* The handoff priced Steel Bars at book 125; the vendor pays 25 (BULK_GOODS sell at the raw fifth). Read `vendorPriceOf` and the generated table before believing a faucet, and before choosing a fix that moves prices.
2. *A proposed floor can be the faucet.* Pricing every job good at its store bid lifted dropped Coal 2 -> 105 and the start kit's arrows 0 -> 362. A cap that only lowers kills the class without opening a free-source faucet.
3. *A bound that binds nothing today still needs a test that bites.* No job good breaks the bound on this tree, so the arm also plants each good's book at 10,000,000: without the cap 46 of 82 go red, with it none.
4. *Comment bytes are edge bytes.* An 11-byte comment edit after `--raise` put hr-accrue over its ceiling: trim, never raise twice.
## 2026-11-27 · lane/e5-borrowing (v0.3.0 E5, 19 L6: the borrow engine and the heal rule)
1. *Reuse the mechanism that already means the rule.* "A borrowed heal shares Mend's clock, casting either starts it" is exactly `replaces: ['mend']` (clockOf: fire only while Mend's cooldown is up, the cast starts it). 19's proposed `clock: 'mend'` field would have been a second mechanism with the same meaning.
2. *Put a lent rule on the row as the hero casts it, keyed on the one borrow list.* lentModsOf marks every id of heroSetup's `borrowed` (build grants and the Lab's handed seam alike) as a `lent` mod, so moddedRow applies the rules once and rowsFor caches on one object. A rule keyed only on the talents path would have left every Lab measurement playing the old engine.
3. *Two docs, two cells, two verdicts.* 19 V4 sizes the borrowed heal on the hammer beside a healer (7.5, passes); 17's band reads "a four that lacks it", no healer (40.3, fails). Measure both before calling done, and report the one the band rule actually reads.
4. *A rule that caps a count makes the value follow power.* Before the heal rule the penalty barely bit (cast count drove it); after it, 100/70/50% power read 40/31/18. The penalty is a lever again, which the designer's menu can use.
5. *Run measurements from a git-archived snapshot (with package.json for ESM).* The live tree kept changing under the engine edits; the snapshot's run.sh with OUT pointed back kept every cell on one commit.
6. *An anchor in four test files is the cost of a new call argument.* Passing `row` to challengeable/challengeFrom staled five mutant anchors across targeting, talent-effects, abilities and talents; re-aimed each and ran its file's inline mutants (all caught). A fix outside the brief (the replaced row's modded cooldown) staled two more, so it was reverted and handed on.
7. *A typed number in engine code is a lever claim.* A memo bound needs a NOT_LEVERS reason, and a step-grid literal is HUNT_TUNING.stepMs; `levers --write` then re-reads the moved lines.

## 2026-11-27 · lane/refhero-recut (12-targets 8.5 item 2: REF_HERO from the clock's careers, 72 formula rows, 16 bands re-cut)
1. *A formula ground plays REF_HERO live.* monster-formula.js reads aim and evasion from to-hit.js at the ground's refLevel, so the generated rows' aim/evasion are what off-scale fights and the print read, not what the scale plays. The cells do not wait on the rows: measure first, write rows before the write that pins the print.
2. *The coin level needs two passes.* The first cut's coin is derived on the old refStep; the pay reads refStep, so a moved refStep moves the coin a kill. Write, replay the reference cell on the written row, read again (finish2: until "as played" and the band unchanged).
3. *Two hour definitions disagree.* gen-drop-hours keeps hours at the reference step's kill shares; drop-tables measures paces on its own fixture. A refStep move re-derives chances that drop-tables then reads out of band: put those rows back on the set's chances (`--convert`), and only trophies that still sit out get new hours.
4. *A frozen provenance beats a re-derived one.* SUPPLY_GATES and BC-6 were derived from careers on the old curve; the live snapshot moved to the clock. Freeze the old snapshot as evidence and point the derivation at it (skill-lines-geometric.json), with a check the two curves never meet.
5. *Data moves fixtures out from under their mutants.* Six mutants went equivalent or escaped (DF-5, the falls depth, the ilevel stamp, the Glade's halving, DF-7's own first plant, glade-between): each plant was re-aimed to the state the rule is about, never dropped, one retired with its subject.
6. *Never edit a file a background writer rewrites.* new-ground --write rewrites danger.js whole; my edit raced one settle and survived only by luck. Hold data edits until the queue's writes finish.
7. *Classify against the set before owning.* git archive the set, lay one file at a time: REF_HERO alone moves muster-steps-4 and the Tower's cost, the rows alone the tier scenarios, the bands alone Muster's tally.
8. *A retired field leaves a crash, not a red.* career.mjs traced `tier` after the tier rows left: every pace career threw in 2 s and sim.mjs printed "8 failed". A probe in the guard that owns the measurement (level-curve C9) keeps it from rotting again.
## 2026-11-27 · lane/ci-reds-1127 (three reds on next, the job budgets)
1. *Size a job from the slowest of many runs, not the last one.* The Hunt core read 11.0 min on a nightly and 26.5 on a push a day later with every file about twice as slow: the runner, not the tree. Eleven runs' slowest per step (`gh api .../jobs`, steps' start and end) is the number; one run would have under-sized it again.
2. *A one-word edit in src/core pulls 99 tests.* A JSDoc field in abilities.js (no behavior) made guards-for list every settle test; the cheap proof of "no behavior" is typecheck + edge-bundle, the rest goes to `--remote`.
3. *A shard nobody registers is a proof that silently shrinks.* `--shard=K/N` families had no guard that every K ran; CI-SHAPE-14 now holds it, both ways (a K left out, a K cut with another N).
4. *A proof that re-measures what the plain run just measured is paying twice.* lineup-v4 --mutate played the plain run's 324 cells again, then 324 more where only 144 move; the world is handed over in the step, and the engine mutant plays 24 cells.
5. *Generated regions are the merge's easy half.* The one conflict on the base merge was a header rename inside a SELF-REGISTERED region: take either side and `ci-shape --write`.

## 2026-11-26 · lane/r-ui-roads (the Roads screen, R-UI)
1. *A window that is mostly one big view loads on need.* Eager, the map put +15.4 KB gzip on every player's town stage; behind a door (`new URL('./talents/index.js', import.meta.url)`, the game-master pattern, listed in `site-delivery.mjs RUNTIME_MODULES`) it costs +4 KB. Measure the base with `git archive` into the scratchpad and the same borrowed esbuild before blaming the lane.
2. *Geometry derived from rows needs a look, not a proof.* Every numeric test passed on a map whose trunks were 240 px long and whose vows fanned back over their road; the screenshot found it. Shoot early, then pin the properties (no overlap, density band) in the test.
3. *A forced label clamped to the stage lands on its neighbour.* Names past the rim pushed back on screen stacked at the top edge; mid-wedge names cannot collide (the wedges are disjoint).
4. *A gate reads the server's own number first.* `spendProblem` derives the points from the Level; the button also reads the section's `left`, so a section that says none keeps it off whatever the formula says (RW-9 caught it).
5. *A mutant must model the defect, not a side path.* "Owned before the answer" escaped because the route class outranked the owned class; the mutant that also dropped the route is the real prediction.

## 2026-11-26 · lane/scale-grounds-sweep steps 2 and 3 (the bronze grounds, the Morrow Hills, the wings on 8.3)
1. *A capped climb measures the cap.* The Bone Wing's, the Ox Road's and the Roost's strong fours held exactly their row's topStep (580, 200, 200); a placeholder or an old top is a ceiling, so lift it (refStep + gapMax or more) before the cut and read the BIS hold again.
2. *Compute the formula's companies before reading a cut.* `companyKits` said the Ox Road's top Level 128 cannot wear Cobalt (worn from 130), so its strong four rates 122 and the reference reads depth 18 whatever the steps say; one Level band move (top 130) puts it at 10. The Lab's MID kit wears the Level's best tier (wearAhead), so Carter's Rest's reference at 117 wears Dawnsteel, a tier over its base 100.
3. *A cut weapon is not a replacement.* Bronze's weapon rung is the practice kit (catalogue-coherence's PENDING_SOURCE names every rung-1 copy as cut), so a bronze ground drops no weapon; read the cut list before picking a swap.
4. *A named piece of a ladder tier is stamped by that tier's home.* The Kingsgrate is a tier-2 SHIELD_ITEMS row, so the Glade stamps it at 20 and the Sewer's `pieces` threw two item Levels; the piece moves tier, not the ground.
5. *Never edit a running bash script, never chain a write after a killable cell.* sed -i on the helper mid-run, and a killed v1-climb followed by `new-ground --write` re-pinned the Ox Road on the old capped report. Write a new helper file; gate the write on the cell's exit code.
6. *A clipped floor hides the fresh company.* Carter's Rest's fresh four held step 0.2 with 8.8 falls an hour on anchor 70: under the scale. A chosen anchor (formulaStep 120) puts it at 12.5 and the band reads it.
7. *Convert drops to hours after the band, not before.* `gen-drop-hours --convert` keeps today's chance at the ground's kill shares, which the formula's pull reads off the band; converted on a placeholder row, the write moved every chance 12% (the Rat King's Rares out of their band). Re-aimed the hours to the base chances.
8. *A mutant whose premise left the data is not re-aimed by a new anchor.* GP-3's plant landed and missed: no shipped pack is partly folded any more. The rule takes the fold it reads (`unfold`), the mutant stages its premise with a clean control, then plants.
9. *A measure that skips the scale shrinks as the scale grows.* `armor-power.mjs lateGrounds` reads grounds off DANGER_GROUNDS, so moving the Morrow grounds left the staged lines one ground to answer to. Grep a tool's ground filter before moving grounds onto the scale.

## 2026-11-23 · lane/scale-grounds-2 (V4 on 7.5, the Glade and the Warrens on the scale)
1. *Compute the formula before measuring.* `companyKits` + `ratingPm` on a candidate row says in milliseconds whether a base fits a Level band: rating = gear wherever gear is over the Level, so a ground whose base sits over its reference Level and whose top cannot wear the tier ahead reads its reference near depth 20 (Wickstead degenerate, the Sewer 19, Carter's Rest 19). Held those for the designer before spending a run.
2. *A placeholder band poisons every pay reading.* The pay reads refStep, so the first C-target run on a placeholder row is good for holds and deaths only. Order: cut the band, then the C cells on it, then the coin level, then one cell as played; pin the as-played cell as the reference evidence or NG-1 re-cuts a different coin level.
3. *A pipe eats the exit code.* `gen-hunt-sessions --write | tail` printed EXIT 0 over a thrown error. Redirect to a file and branch on `$?`.
4. *A copied table drifts.* The called bosses held typed copies of their field rows; hours-derived rows broke the copy at once. Join it in code from the one source.

## 2026-11-23 · lane/scale-early-grounds step 1 (the scale view only for a fight on the scale)
1. *A view keyed by the ground, not the fight, is a hidden mode switch.* `scaleItems` answered by ground id, so a tier fight on a scale ground fought a frozen cached copy; the fix keys it on the same plan the world opens by (`combat-sim.js planOf`), one function for both, so the two can't drift.
2. *Decide once per start point, carry it.* The browser asked `scaleItems` at three sites; now `start()` decides and the swings and slot tester read `s.items`. Fewer doors, one answer.
3. *Touching combat-sim.js selects ~200 tests in guards-for* (version-stamp.mjs names it). Run the ones whose outcome the change can move (the tier-path class, the engine pins, the readers' guards) and let GitHub judge the rest; at 99% CPU the full list is hours.

## 2026-11-23 · lane/ci-reds-client-1123 (next run 45189052837, balance and screen side)
1. *A data generator moved, the screen tests did not.* The gear formula (c0c39be28) changed leather and bronze numbers; hunt-summary T1/T5, AW-98 and AW-21 still quoted the hand tables. Same class across three files: sweep every literal that quotes a derived stat when a formula lands.
2. *G14 reads model.mjs, not levers.mjs.* Two lever registries exist: the BL-2 registry (levers.mjs, numeric classes) already claimed the four strangers; the balance guard's scan needs a carrier + LEVER_KEYS + a stack class in model.mjs. A field the sweep catches by accident ("MaxPm" reads as xp) is still worth a carrier when it is a real drop lever.
3. *A selftest that reads the wrong seat goes red when balance moves.* The Blessing check read the pair's Level 60 bow, which only died by accident; R10 put the pair on Muster and the bow holds. Read the hero that is built to die, and price it at a Level that has a price.
4. *A re-measured kill rate is a `gen-drop-hours --write`.* The tuning pass moved the Ford's refKillsHead to 235 and left 32 drop chances stale (DF-1).
5. *Kill the transitive guards-for monsters.* A tools/ edit pulls mutant-control (every registered guard's control) and run-smoke through import chains; stop them and run the tests the change can reach, then `--remote`.
## 2026-11-23 · lane/roads-borrow-values (the six towns' owed V0, and the refusal that keeps a town from lending nothing)
1. *Measure a borrow on the engine's own path once the engine has one.* 18's clones read the borrower's blow; 17 since ruled the native blow and `borrow-blow.js` plays it. `cell.borrowedBySeat` -> play-ground `opts.borrowed` -> `heroSetup` `borrowed` lends the native row with no build (no idle points to confound the pair). A move already on the role's played bar keeps its own slot and conditions.
2. *A measurement that reads zero casts is an engine gap, not a value.* Raking Shot never fired off a bow: `castShotOf` looses only what the worn weapon shoots, and its unlock reads Ranged 10, which a sword never trains. Measured with 17's rule as a scratch seam (`roads-lend-rules.json`), the gap is in CONFLICTS. Greater Mend is the same story for reach: 1 tile +20.2, 7 tiles +97.4.
3. *A noisy value at a band edge is not a hold.* Greater Mend at +20.2 ± 3.3 would have been "not offered" by 0.2 steps; the ruled reach puts it at 97, so the V4 hold is data, not luck.
4. *Refuse in the order the server asks.* `not_offered` sits right after `bad_pick`, before `no_points`, in both twins, and the test asks it at Level 5 so a full purse can't hide it (mutant "asked after the points").
5. *A class bigger than the brief gets a shrinking list, not a red build.* Four town sides lend nothing because both moves are the hero's own or unoffered: town-values holds them as a list that only shrinks; the engine-castability half (Shelter's Melee unlock on a healer, a taunt off a tank) is reported, not guarded, because the predicate would copy engine rules into a test.
6. *The set's levers row had a stray quote* (c2c70a5f6 gear-economy.mjs:203), so `levers --check` could not load; fixed here and re-written with the new BORROW_VALUES keys named in roads.borrow-bands.
7. *A `levers.json` re-pin pulls the browser world tests into guards-for*, and on this PC the ones that wait for `.world-stage canvas` time out (Playwright wants headless shell 1255, 1234 is installed): char-wipe-world and hero-colors-world read the same on an archived base (`git archive` the whole set into `.scratch/full`, run there), as does away-recap-world's AR-10 (the Level 12 hero's Hask's Ford hunt never ends `died`; cause not read here).

## 2026-11-22 · lane/e2-e3-statuses (E2 statuses as rows, E3 auras and shields)
1. *Prove a migration by switching the one new reading off.* The general status system moved glade-4's timeline only; with the new `shield_break` emit disabled every pin held at all 48 settles, which separates "the engine is the same" from "the engine now says one more thing".
2. *A hidden row must stay out of the server's catalogue.* `EFFECT_IDS` feeds the bar's SQL vals (1061); a new status id would turn conditions.mjs red without a migration. Rows carry `hidden: true`; the engine reads them, the picker and the server do not, until the move ships.
3. *A rule built as the doc says can still be dead.* Armor Break on `defenceReduction` moves nothing: monster defence takes at most 2 points off a blow (CONFLICTS.md, 2026-11-22).
4. *Offense-only steps buy about half a depth step.* An 11-step offense aura on all four moved damage +3.9% (its budget exactly) and held depth +6 +- 4 (Muster L60, 6 seeds).

## 2026-11-22 · lane/bar-metrics (the Roads' engine prerequisites, 18-roads-review §9 step 1)
1. *A new bar test is a registry row, its evaluator and the server's rows.* The metrics block now lives in 1061-bar-metrics.sql (tests/hunt-core/conditions.mjs --print). hr_hunt_cond_check already treats any kind other than pct, count or bool as "one of vals", so the named-value kind `move` only needed the table's kind check widened. No function body changed.
2. *A test that reads time gets the step's instant passed in, never a world clock.* `testSlot(…, atMs)`, `pickSlot(…, atMs = sc.atMs)`. The display tester takes the world's own instant (live-engine `st.next`). A Mark read with no instant fails safe to "not Marked".
3. *A persisted unit field moves the world shape.* Regenerate the hunt-sessions catalogue into the newest STAGED forward file (1058 here). Otherwise every DB guard settles nothing (`world_shape_pending`).
4. *"Last move" is read per lane.* A rotation lives on the offense lane, and a Mark or a Challenge cast between two strikes would break "after Quarry Blow" if the test read every lane. A supply slot or a stop rule reads the last move on any lane.
5. *The borrowed-blow rule alone doesn't price the borrowed heal.* At Level 60 the staff's reference blow is 40 against the hammer's 46, so a hammer's Greater Mend loses about 13%, nowhere near the +49.9 steps. The value comes from cast count on an idle lane, so step 2's heal rule has to fix it.

## 2026-11-22 · lane/v1-climb V1.1 (Steady must not die; Bold's own answer)
1. *A fall back between pulls cannot answer a spike inside one.* Breaking a pull off at the next sub-step still let one Steady seed die (a burst from over 25% to 0 inside a sub-step); stopping every monster swing and spell landing the moment a hero is under the line (damage.js resolveAttacks, monster-spells.js castSpells, both reading danger.js breaksOff) made Steady deathless in 48 seed-days at its own thresholds, so it gave up no depth (held 589-635 against 592-634).
2. *A cascade is a re-climb, not a fall.* Bold's wipes came from the three left after the front died climbing back to the four's edge under the same thresholds; settling the stance one notch safer after a death (RISKS afterDeath) ended the wipes (0 in 96 Bold days over two settings) without touching the death itself.
3. *Session length is what makes the stance a choice.* A death costs the dead hero the rest of the session, so its expected price grows with the hours left: Bold can out-earn Steady over 2 hours and lose over 12 at the same death rate. The window is narrow (about 0.5-1 death a day here); at 150 / 350 Bold died too rarely and won the day too.
4. *A merge with the side seam*: my one raw `.side` read (danger.js noteHurt) moved to sides.js isHero; two Bold seeds replayed after the merge walked the same 1,612 pulls with the same deaths.

## 2026-11-22 · lane/v1-climb (the redesign roadmap's probe V1: the Danger scale on the real engine)
1. *A mechanic for the Lab is engine code that is inert until hunt data names it.* The Danger scale (src/core/hunt/danger.js, numbers in src/data/danger.js) runs only when the leader's plan names a stance (`hero.risk`); every tier hunt plays digit for digit as before. Proof of identity: engine-parity's four scenarios with the world string set aside, timeline and tally chains equal to the old pin; only the stored world string moved (six blank fields), re-pinned with that note. No `ctx` rule switch.
2. *Put the dial where every reader already looks.* The step's dial is a hunt-tiers-shaped row (pull, hpPm, dmgPm, xpPm, plus aimPm/lvPm so the step's growth is the ratio once, not again through to-hit and armor), set as `inst.tier` per swing and again the instant the step moves (pullEnds), so damage, spells, kill XP and pull HP needed no new reads. The pack is re-formed and re-sized to the step at pull start (fitPull), so a pack that stood up at another step is never stale.
3. *Pull size on a smooth curve.* A pull's count grows with half the step (rounded, held to a full box) and each monster carries n0/count of the step's total, so the pull's total health, blow and pay grow by exactly the ratio across every size change (tests/hunt-core/danger.mjs `scale`).
4. *Measure the margin where HP falls, not where a sub-step samples it.* noteHurt in damage.landHit (after hurt) keeps the lowest HP any hero reached in the pull; a runPhase sample misses a hit healed in the same sub-step.
5. *A probe that pays depth on today's rows levels its subjects.* payStepXp 0.7% on rows not derived from the hours table paid a held step of ~600 about 40x Normal and the four gained 16-27 Levels in a day, so the held step drifted up with power. A control with payStepXp 0 (power nearly fixed) is the clean "settles" reading: drift under 9 steps, 77-94% of settled time within 20 steps.
6. *What decides deaths on a climb is where the stance parks, not its trigger.* Steady's fatal pulls came out of a typical margin near its climb threshold (45%), mostly with no fall back in the three pulls before; a fall back read at a pull's end cannot see a one-pull spike. Careful (climb at 65%) had none in 128 seed-days. Two rule variants (an 18-step fall back with a 10-pull cool-down: kept; a one-step creep after the first fall back: dropped, it crept so slowly the held step read +-30 across seeds and killed the same seeds) moved Steady from 15 deaths / 3 wipes to 5 / 0 on its base cell.
## 2026-11-21 · lane/lab-p3-variants (Balance Lab phase 3: variants)
1. *A slot needs no cut when its rule is already one module's exports.* Armor (mitigation.js), party XP (party-class-xp.js partyClassXp) and death cost (action-rules.js deathXpLoss + levelDeathLoss) are slots with no src change: a family is `export * from './<name>.shipped.js'` (the overlay keeps the replaced file beside it) plus its own rule exports. The contract's `inherited` line (every non-rule export === the shipped one) is what keeps a family from drifting, and `offPath` (transitive callers of a rule export) is what keeps an inherited caller from running the old rule beside the new one.
2. *Hero power was not cut on purpose:* its line is the live knob playerAttack's site and roadmap step R2's seam (planned knobs skillPower/gearPower/basePower). A cut here would race the formula lane; it is a git-ref slot with the reason written.
3. *A contract the shipped module breaks is a wrong contract.* "More armor never lands more" and "a harder attacker never lands less" hold for the shipped chain only in expectation and within a point and a permille of the blow (the cap's whole-permille ceiling): MEASURED, 1.96 points on a 5,000 blow.
4. *Basenames matter to the CI gate.* tools/lib/guard-deps.mjs matches a changed file to guards by basename + extension: `slots.json` and three `copy.js` picked about 100 unrelated guards. Hence `rule-slots.json` and `<slot>.<family>.js` (derived, never typed).
5. *The repo's ?v= scan reads test strings too:* a mutant that plants a stamped import is built from two halves.
6. *A sum over cells is the Level 5,000 cells.* Role readings weigh each cell the same (mean of ln(B/A) a seed, an interval over seeds); a group's median change is (B - A) / |A| (a net from -1,000 to -100 is +90%, not -90%).
7. *Handoff (CONFLICTS 2026-11-21):* the harness prices a death itself (matrix-metrics.mjs:121, grid-derive.mjs:135), so the band judge cannot see a death-cost family; the fix reads the tree's levelDeathLoss and belongs where the pinned instrument is cut.
## 2026-11-22 · lane/w1-side-seam (wave 1's first engine batch: every unit fights on a side, one enemy test)
1. *`side` was already the kind.* The persisted unit field `side` ('hero' | 'mon') is read as KIND by world-state, the browser's scene and ~50 fixtures; repurposing it would have moved the world's SHAPE (hr_hunt_world_shape: a catalogue migration and a world restart for every live hunt). So the seam is `src/core/hunt/sides.js`: `sideOf(u)` = `u.team` when a unit was placed on a side, else its kind's label; `isEnemy` / `isAlly` by side, `isHero` / `isMonster` by kind. `team` is a span-only working value until the arena batch persists it.
2. *Two questions, not one.* Every raw `.side` compare in src/core (the 93 regex sites in 22 modules; about 123 call sites in 25 modules on the diff) is now relational (target, area, heal, shield, threat, condition lists, a monster spell's victims and mends, a shooter's aim, kill pay: by side) or what-it-is (rows, mitigation, leash, pack, corpse, formation, solidity: by kind). Hunt structure stays kind on purpose; the arena is its own mode.
3. *A shared accessor cost nothing measurable; a Map in the index did.* Only a paired in-process A/B (both trees' engines in one process, ABBA, CPU time) reads a few percent on a loaded PC; a null A/B of two identical trees reads ~1.6% positional bias. The first side-keyed index (a Map and group objects a sub-step) read ~4% slower; reading the side groups off the kind lists while no unit is placed (every hunt) brought it inside the noise. Inlining every isHero/isMonster call (an experiment copy) did not read faster.
4. *A hero's target is written untracked* (chooseTargets, closeIn), so a side list that holds a hero keeps no engaged/targeted answer (read fresh); in a hunt nobody asks the heroes' side for one.
5. *A refactor moves other tests' anchors.* 56 mutant anchors in 21 test files moved with the seam (plus balance-matrix's selftest stall, engine-parity's writer pins and index audit, and boss-call's DOOR constants, which mutant-anchors cannot read); each was re-read on its new line with the same defect. A new core module also regenerates src/app/game-modules.js (`tests/module-preload.mjs --write`).

## 2026-11-20 · lane/c-carry-on (balance program 30-plan row L07: Carry on, Hunt again all four, own heroes apart, Storage first)
1. *One press, the existing doors.* hr_carry_on runs, per hero in its own subtransaction, the doors a hand already presses (hr_loot_dispatch, hr_tally_claim, hr_blessing_buy, hr_bank_move_stack, hr_hunt_enter_for): no second purchase or start path, so every clamp, price and journal is the door's. A hero refused at a door rolls back alone (HRC70) and is named.
2. *Plan and press share one derivation.* hr_carry_on_plan_of is read twice by the press (unlocked to pick the locks, then under them); the card shows the same plan, and the shown Blessings gold only refuses (quote_changed). Storage is shared in slot order through a running drawn map, never read whole per hero.
3. *Lock order for a multi-hero write:* every party (sorted), then each hero (slot order), then the account's Storage key; the doors take the purse and the play locks after. Taking a hero after Storage would invert hr_bank_move's order.
4. *The settle harness defaults to its fixture Cellar* (tests/hunt-sessions-settle.mjs fixtureRow = groundRow): a real-ground settle passes `grounds: {}`, or the chain's bounds rightly refuse the fixture's wolves (value_over). Not a game bug.
5. *A hero needs a name before hr_load answers* (needs_name): a fixture that drives the real client names its heroes.
6. *An unsaid box is a third state.* The 10-22 box was NOT NULL DEFAULT true, so "only if you say so" needed null = unsaid; one reader (hr_party_leave_together_of, plpgsql in the plan-cache shape: a SQL function with a SET clause re-plans per call on PG17, settle-budget SB-3) feeds the engine, its proof and the panel, so they cannot disagree. PARTY-LEAVE's live-body mutants re-anchored; the as-of mutant now anchors on the CASE arm both bodies hold.

## 2026-11-19 · lane/d-first-day-path (complete look changes 1 and 8)
1. *A state-based end beats a crossing-based one.* `outgrown` reads the hero's Level at every boundary (stored XP), so a cut between the kill and the end moves nothing (CO-ENGINE cuts, LV-OUTGROWN one long commit = 16 s commits), and a hero who was already past it (scaled hours ran out, a pre-deploy session) is ended too. The cost was the fixtures: ~30 hunt-live rules, no-fight, temper-play, boss-call, combat-training, live-events, arm-switches and scaled-hunts-server staged Level 6-40 heroes in the Cellar because it was the quiet room. Fixed by the fixture's honest state (Level 4, a stage via play-ground.mjs `stageOf` for no-fight, Level XP under the exit with the rule's skills in hunt-live's server, an exit-less real ground for the DB arms), never by turning the exit off in src.
2. *A data field the engine reads directly still needs the server half.* END_ORDER is mirrored into hr_hunt_end_reasons and the end_reason CHECK, and the settle re-proves every end: a new reason is a catalogue regen + a proof arm, and the door is `hr_hunt_admit` (every way in), never `hr_hunt_gate` (hr_apply's named-hunt arm calls it on a settle).
3. *Scaled hunts are the edge case of any Level gate.* The engine skips the exit on a scaled window (`play.level`), the door through `hr_hunt_scaled_at_door` (hr_scaled_hunt_of's rule before an instance exists).
4. *A pace fingerprint holds the advice.* Changing `soloFrom` turned level-curve C1 red: the re-measure belongs on the assembled set (CONFLICTS 2026-11-19).
5. *Seen, not mine:* core-loop LOOP-5 (a Combat-99 day on Krell's Hold) ended `died` twice and `stamina` on the third run, same tree; the away card holds a hidden second press (the phone foot), so a test counting `button.is-primary` must count the visible ones.

## 2026-11-19 · lane/c-cookbook-cut-guards (v0.2.141 run-smoke: feast drift + unlock repair list reds)
1. *Read which file a fold names before regenerating it.* The feast guard named 05-16 only because 05-16 was the LAST seed of the cut feasts; with 05-16 regenerated (injected) it named 05-12. The real defect: gen-catalogues only upserted hr_feast_foods, so a cut food stayed on the clan feast's price list (34 rows at chain end, 31 foods; restore-census had pinned the 34). The generator now empties it with the other tables, its self-check pins the count and each row's hr_items heal (mutant: the upsert-only file over a planted ghost raises "32 rows, generator emitted 31"), and the guard folds a top-level unscoped delete; any other delete shape is a problem, never skipped.
2. *A generated file is a snapshot of its own chain point.* 05-16 stays as generated (its digest is the data it shipped); the forward file carries the cut.
3. *Seen, not mine:* selfcheck-no-global-dml EXIT 1 on the set tip (17 call findings): 05-17-scaled-best restates hr_hunt_apply_instance whole, so the tally-clearing `update … from hunt_sessions h where h.instance_id = p_instance` acknowledged as a 04-24 splice is now a literal body.

## 2026-11-19 · lane/c-jewel-idem (v0.2.141 preflight: jewel-guarantees-db G-IDEM red)
1. *A generated catalogue is idempotent only at its own chain point.* G-IDEM re-applied the 05-16 files at head; since the 05-22 cookbook-cut catalogues restate hr_activities (372 -> 369) and hr_bench_inputs() (163 -> 160) whole, the re-apply put 05-16's catalogue back (the red's after-md5s equal the 05-16 state exactly). The switch never moved; the switch file is a true no-op. G-IDEM now boots `upTo: MIG` (the bounty-gems-close G1 / boss-call-db BD-AGAIN pattern); the arms stay at head.
2. *Moving a check's chain point needs a mutant at the new point.* `on conflict do update set scope = 'off'` applies clean, keeps every arm green and only G-IDEM catches it; MISSED under HR_MUTANT_CONTROL.
3. *Cost:* one more prefix (770 files, ~75 s cold locally, ~2.4 s warm) per CI run of client-guards-3. Pre-existing: the guard's edge mutants ignore HR_MUTANT_CONTROL (plant() does not read it); it is not on mutant-control's register.

## 2026-11-18 · lane/c-arm-switches (live events + scaled hunts on for everyone)
1. *Arming a wall-clock feature in the chain arms it in every test database.* PGlite's now() is the machine's clock, so with the event switches at everyone a guard reads a waived fee on Wednesday evenings and +25% Level XP every other weekend: boss-call-db went EXIT 2 on the live calendar inside Open Halls, EXIT 0 quiet, same tree, same hour. bootReplay now turns every event TYPE's switch back off after the chain (quietCalendar, the premiumPerCharacter pattern); `liveCalendar: true` opts in (arm-switches, the QA world's serve/smoke, the restore drill's rebuild).
2. *A test of the calendar moves the catalogue's own row to now* (holdNow), never waits for Friday and never invents a probe row.
3. *A naked Level 20 dies in the scaled Cellar inside six minutes* (scaled-hunts-server already knew: KIT_20). A happy path wears its Level's gear.
4. *Read a label against the engine before shipping it:* the designer's "Loot ×N" would be false (only coin scales), so it is a CONFLICTS item, not a row.
5. *Measure the economy before building the server half of a faucet.* Scaled loot at the card's multiple was ~40 lines of engine (multi-roll at chance × x / ceil(x), so unscaled hunts keep one draw a row and byte parity) and matched the card to ±10% a kill, but the designer's fee-guard went red on the Cellar alone (a lone L20 scaled Cellar out-earns the Sewer after the fee). Parked on wip/scaled-loot; the arm file is staged and HELD behind it.
6. *A per-session fact the fold needs goes on the tally, not hunt_sessions:* hunt_sessions carries before-update triggers (hr_hunt_clock_ms) and end-of-hunt triggers; hunt_session_tally carries none. A scaled window marks every member's tally inside hr_hunt_apply_instance, under the locks it already holds.
7. *A sale price in data reads the edge's rule through its guarded mirror:* the raw rate (0.20) lives in the edge's catalogue.js, but shops.js DERIVED_PRICES carries it (pinned equal by gold-intents), so the drops multiple prices a raw at 20% like the trader does. Without it the Cellar's items read 14.5 gp a kill against the sim's 3.2, and every multiple came out ~4x too low.
## 2026-11-18 · lane/a-analyzer-coins (analyzer coins vs cover sales; N4; post-140 audit C1 C3 C9 C13)
1. *A purse figure is every gold row of its session, not the one the read was written for.* hr_hunt_stats_of folded kill coins only; the settle's sell-to-cover (vendor_cover, tally cover_gold/covered) also credits the purse, and the sold units stayed priced as loot. Fixed at the read (2027-05-15-analyzer-cover-coins.sql): coins += cover_gold, loot_value prices looted less covered. Latent today (no junk row, hr_hunt_cover_items empty), so the regression plants bones as coverable (as PARTY-GRIEF does): kill coins 26, cover 28, store 154, purse -100; the old read said -128.
2. *A yard that takes over bills the same purse from another session.* Its fee is a `shop` row (never session-stamped), so no analyzer sees it; the training section's run.paid / last_stop.paid is the server's figure. A fee the server has not said makes no Gold, never a short one.
3. *"so X fell to Y" is a claim the numbers can deny.* The reserve line now states the rule the server applied (no supply under the reserve) and the tally, no cause. The server keeps no purse at the stop, so none is printed.
4. *N4 was already fixed in v0.2.138* (5600403a4, DP-0 + its mutant); the 11-18 full sweep ran on 137.

## 2026-11-18 · lane/a-end-card-gold (the end card's Gold, kill the class)
1. *One figure, one reader.* `result-block.js goldFig` (fed by `summary-model.js goldKeptOf`, coins + loot value − balance) is the Gold on both cards; a record with no spend is labelled Coins, never Gold. The analyzer's coins row says Coins on both tabs.
2. *Known gap, server work:* the analyzer's `coins` leave out loot sold to cover supplies (the tally's `cover_gold`), so after a cover sale the net under-reads the purse by that much.
3. *Run typecheck-ratchet with the touched tests:* return-cards-2 left alerts.js TS2339 2 to 3 (`again.said` on a union with the bench line, which has none); paid here with a JSDoc cast.

## 2026-11-18 · lane/a-return-cards-2 (post-patch audit B3 B4 B5)
1. *"Gold reserve reached" was a real stop, a wording gap.* Played: a solo Level 5 in the Sewer bought 1,160 gp of store food for 680 gp of coins in 19 min; the purse went 787 to 307 against the 300 gp reserve. The card now says both numbers and the reserve (server tally + `hunt_settings.gold_floor`, now one reader, hunt-sections goldFloorOf). Whether that hunt should lose money is the designer's.
2. *A session that is no longer the newest still has an analyzer.* `hr_hunt_analyzer(p_slot, p_session)` is a live read; the yard's card reads the hunt it took over once (session/past-hunt.js) instead of a new section.
3. *Two dedupe layers hide each other's mutant.* The once-rule needed a rescan while the read is in flight to be provable.
4. *Hero names are world-unique in the local world:* a second "Solo" never gets past createHero (a 120 s canvas timeout, not load).
## 2026-11-18 · lane/c-party-roster-f1 (KNOWN-F1 from tests/settle-properties.mjs: a survivor's defaults switched at the next settle)
1. *A value the read resolves is frozen at the read's instant.* heroSetup baked the role defaults (chase, target mode) from the party the read saw, so a partner's end moved them at whichever settle came next. The fix moves the party-dependent default to where the party lives: heroSetup carries only the player's own settings; combat-sim syncUnit lays them over `roles.settingsOf(role, own, rolesOf(inWorld(members)))` at every boundary. No migration: inside a window the engine already knows each end's instant, and the next read starts at or after it.
2. *"The party" is the heroes standing in the world* (not left, unit placed), the same members density, hold and tier read. A member walking in counts from its arrival, so a late joiner is cut-independent too (the read's open list counted it from whatever settle came first). Arrival order now matters for a few seconds at a party start: the first hero in plays a lone hero's defaults until the next arrives.
3. *A both-paths arm must make the defect visible, not just present.* PARTY-ROSTER with the leave at 75 s read the same rows under the F1 mutant (a 12 s gap held no pull); at 5 s (84 s gap) it goes red, and red on the pre-fix tree (exported with git archive into scratch, the new arm dropped in).
4. *The old hunt-live harness hands ended members back to the engine*; LV-ROSTER splices them out as the database's read does.
5. *Left (P4):* ~60 inert `partyRoles:` keys in test fixtures (heroSetup no longer reads one); a sweep touches nine hot test files, so it waits for a quiet set.

## 2026-11-18 · lane/a-prep-truth-2 (139 audit B1 store food won't stick, B2 two picks / silent grounds, B6 off-weight belt)
1. *Replay the player's exact keys.* B1 did not reproduce with Configure's own Save; it did with "pick, then the window head's Back, then Hunt prep's Save": Configure opened as a PAGE of Hunt prep, and Back closes a page without the renderer hearing it. A hosted edit now lands in the builder's copy as it is made (bar-draft.js keepInHost); Cancel restores the slot as it opened.
2. *Two module instances, two WeakMaps.* A pure test that imports bar-draft.js without the build's `?v=` gets a different HOST map than configure-action.js's import: the test must import the same URL the module under test does.
3. *A measured threshold speaks only where it was measured.* Floors are for a lone hero in the band; under the band no food fixes anything, so the line is silent on every ground alike, and a page names each slot once.
4. *Reversing a designer rule leaves a mutant pinning the old one.* "A bare slot never waits" had its own mutant; the brief reversed it for armor slots, so the mutant was replaced by one that pins the new rule, and CONFLICTS says so for the designer.

## 2026-11-18 · lane/a-return-cards (full-game audit A2 A3 A6 A17 A22 A23 A24: the return moment lies or goes silent)
1. *A return line keyed on "the newest session is the stamped one" goes silent whenever the server opens the next session itself.* The after-hunt plan's yard did exactly that (A2). The server already says the link (`hunt_after.last`, the newest ended hunt, while the yard runs) and when the yard began (`hunt_from`); the stamp now carries its ground (`h`) and the plan's skill (`k`/`sl`/`sx`), so the hunt, its death row and the yard are all told from server numbers.
2. *"Gold" on a return is the purse's own delta.* The analyzer already sends `waste` (the store's gold); stamping it beside `coins` makes the card's Gold the coins less the supplies (played: card +2,397, purse +2,397). A stamp without it says no gold rather than the coins alone.
3. *"Told once" by a bounded seen list and an id built on a clock is fragile.* The harness's `wait --away` moves the stamp's `at`, and the list holds 64; a line read now moves the stamp past the hunt's end (stampAway `told`), so nothing can raise it again (A23).
4. *A3 did not reproduce on v0.2.138 at the audit's own numbers* (8,710 lost, 26,130 saved, Rat King call-out, both skip and live tick): hr_death_log_view joins the blessing_used row and the card reads "3 Blessings saved ..., used up". The client half was the press: "Bless again" once the death used them.
5. *Fade timers held Node tests open* (a 120 s fade is a 2 min hang); alerts.js now unrefs them where the runtime can.
## 2026-11-18 · lane/b-arch-guards (audit items 2 and 3: import direction, real-consumer dead code)
1. *A layer table needs a row for every folder, or it rots at the first new one.* tests/layering.mjs makes an unplaced src/ folder RED (LAYER-3); render sits beside session (neither imports the other), net under session, the three view layers are peers. 31 file-to-file breaches on a shrinking baseline; a fixed breach left on it is STALE and red.
2. *"Mentioned anywhere" is not "used".* The old census counted tests, docs and SQL comments as reach and exempted all of src/core and src/data for being edge-vendored: green with 122 dead exports and 12 orphan files. Alive is now the production graph (root pages, the edge entry, named generator tools), comments blanked.
3. *A side-effect `import './x.js'` is an edge too.* The first regex read only `from` / `import(` / `new URL(`; the dead-exports selftest's "orphan the client starts importing" case found it. Both guards share the fixed pattern.
4. *A planted `?v=` in a tests/ string is versionQueryGuard's to refuse*: assemble it (`'?v' + '=1'`).
5. *Owed:* the 90 dead exports left are mostly test-only (oracles, validators, bookkeeping lists); cut each with its assertions or move the validator into its guard. typecheck-ratchet was already red at 99511ead1 (src/world/core/compose.js, src/data/world/maps/town_common.js): not this lane's files.
## 2026-11-18 · lane/a-hunt-prep-truth (A25 weak food at the Hold, A26 one bar truth, A11 Next buy off-weight)
1. *A measured threshold is only as true as the kit it was measured in.* The March's store-food floors were measured in the ground's own gear tier with skills at the Level; a hero arriving at the floor wears the tier below and trails in skills. At the Hold that difference is 0 deaths vs 8 in 4 h on Salted Shrimp (audit's 81-minute Gatekeeper death reproduced with its own kit at Defense 80). Measure warnings in the kit the player walks in with.
2. *One rule, one home, server numbers.* The ground page, the hall door and the bar slot each had their own weak-food words; now `src/shell/weak-food.js` decides and words it, reading heals from the server's store rows (`amount`), never `CONSUMABLES`/`BASIC_SUPPLIES`. A missing server row says nothing.
3. *"Not saved" meant two things.* The setups column's "Not saved: Preset 1" (no hunt_presets row) sat next to a Save that only wrote the bar. Save now also keeps the bar in use as its setup when it has no row (town only, under setup_slots count; the server's own preset_save keeps the stored slots on conflict, so order matters: bar first, then the row).
4. *A dirty copy should take what it did not touch.* Hunt prep held a whole stale copy when the HUD changed one slot; a three-way fold (prep-draft.js rebaseDraft) takes the server's slot where the player changed nothing and only a true conflict holds the copy.
5. *Don't override a designer rule to finish a bug.* Equip upgrades never swaps an off-weight worn piece (AW-21 pins it); I first changed it, found the pin, reverted, and routed it in CONFLICTS.md. The Next buy filter plus the "where it comes from" line fix the purchase without touching that rule.
6. *A local world serves the working tree live.* My before run broke mid-edit (an export removed before its importer moved). Before shots come from `--site` on a `git archive origin/main` copy; never edit src while an after run is open.

## 2026-11-16 · lane/d-flat-party-xp (LV-PULL's viewed drift: a peer's level the browser never sees)
1. *Name the first differing event before theorising.* The diverged world named one monster's HP (74 vs 51); the events at that instant named Eddie's swing: dmg 23 on the server, a miss in the browser. His Melee had gone 41 -> 42 at the 608 s commit; the browser's frozen Eddie never did. A party-XP change only moved the level earlier.
2. *A frozen peer is frozen for the whole prediction.* The browser never holds a peer's XP (Tyler 10-20), so it cannot foresee a peer's level; and it only took new rows on a divergence, so a stale peer ran until some roll flipped (150 s here, never in other seeds). Each viewed commit now names every member's frozen-row key (member.js frozenKey) and a moved key asks for a start point.
3. *A key the browser compares must come from the same function as the row it holds.* The commit's keys are read BEFORE the window runs, through huntLive's own frozenAt, not from the engine's sides after the run (a boss room rewrites a member's hero in-sim: a key from that copy would differ from every start point and restart the view each commit). Costs one window of lag, exact by construction; LV-PULL bounds refreshes by the levels that moved, so a loop goes red.
4. *A guard shortened to get green hides the class.* 736 s sat just under a drift logged "apart, not chased" since 11-08 (1,024 s); the fix holds 0 of 93 commits off to 1,500 s in both modes.

## 2026-11-11 · lane/b-town-criers (tips are never mandatory; three criers call tips in Local chat; Tyler 11-11)
1. *A switch the player holds for every hero already had a home.* "Show tips" is a player-switch row (src/data/tips.js, residue `tips` { on, at }, newest pick wins, src/session/player-switch.js), the same shape as Idle animations and the recording switch, so Settings, the coach (launcher.js tipsOn) and the criers read ONE rule and a press from any card reaches every open hero.
2. *Got it on a server-fact card is a hide, not a read.* `coach.read` finishes a card that teaches (pointerCardOf reads it); a card the server finishes is only HIDDEN (`coach.hid`, bounded like `seen`) and the chain keeps moving on the server's facts: tests/town-criers.mjs TC-7 reloads the hero on the next fact and the next card shows. Two lists, two meanings, no gate.
3. *A client-made chat line must survive the server's re-read.* ChatStore.refresh replaces every server tab with hr_chat_recent's window; the System tab kept its alerts by `l.system`, so a crier line is `l.npc` and the keep filter names both (chat-social's "a re-read keeps lines" mutant re-anchored on the new line). `tell(tab, line)` is the one door in; nothing is sent.
4. *Two modules with one basename collide in a keyed loader.* src/data/town-criers.js and src/shell/town-criers.js: a test that keyed modules by basename loaded the data table twice and the shell never. Key by role (shell, data, facts), never by file name.
5. *A "never two in a row" rule needs a scene where only it tells.* With every fact true the fewest-said pick rotates the criers by itself, so the mutant that drops the turn rule escaped; the pure pick with A (a line never said, spoke last) against B (said once) is the case where the turn rule alone decides. An escaped mutant is first a question about the scenario.
6. *The first gap starts when the clock first SEES the hero in town*, not at mount: a hero back from a hunt waits firstMs again, so no line lands on the summary. A test must tick once "in town" before counting the gap.
7. *Text-home needs a family prefix for a built id*: `t('criers.' + id)` is a bare surface (TH-3); the rows are `say_<id>` / `go_<id>` and the calls `t('criers.say_' + ...)`.
8. *Owed:* more criers are data rows (TOWN_CRIERS + CRIERS_TEXT, plus a fact in crier-facts.js when a new one is needed); the smith's name (Garrick) is a data row for the designer to keep or change; no browser pass was run (RAM 1.6 GB free, under the 5 GB rule), so the chat line's look and the card's foot are unverified on screen.

## 2026-11-10 · lane/b-one-difficulty (the last reds, two base merges, the Hunts page's odds)
1. *A thin margin read on two seeds is a coin, on both trees.* temper-play's Level 24 bow stands 1.5% clear with or without this lane; two seeds passed on main by luck (8 of 8 seeds agree there, 7 of 8 here, where a kill is fewer and bigger). Measure the baseline on more seeds before calling a red the lane's or the guard's. A row under 3% clear now plays eight.
2. *A fingerprint has a definition, and a merge can change it under a pinned value.* level-curve C1 went red with no data moved: main read the pick to the Level under the ceiling, the lane's snapshot was stamped the old way. The proof is the old function on the new tree giving the old value; then re-stamp, no re-measure.
3. *A pinned digest needs every cause named.* xp-frac-carry X4 moved for two reasons (the Slime's row, the solo boost). Putting back one of them did not restore the old hash; putting back both did. "Only that row" is a claim to run, not to write.
4. *Two lanes can merge with no conflict and not load.* lane/b-monster-facts imports the party scale this lane deletes (CONFLICTS.md 2026-11-10). A removed export is a link error git cannot see: grep the other open lanes for every name a lane deletes.
5. *The session's scratchpad is shared.* Another lane overwrote run-list.mjs there mid-run, and the scratch PostgreSQL 17 cluster on port 55417 is one data directory for every lane (it lost base/1/4171, so no new chain template builds; HR_PG_PORT and HR_PG_DATA give a private one). Name scratch files after the lane.
6. *A generated file's header is generated too.* After the death-share merge the catalogue's header still said "the world's shape is unchanged" above a file that moves it. Read the header of a regenerated forward file as the person applying it will.

## 2026-10-21 · lane/b-death-equip-online (death popup r15, instant equip + players online r16)
1. *The engine's answer IS the envelope.* Every hr-accrue intent returns hr_state_of after its commit, yet the client re-read hr_load after each: two round trips per equip. edgeIntent now applies the answer (envelope.js still refuses stale/malformed); RPC answers always re-read (session-core EQUIP-1 pins both).
2. *A counter must not stamp the world tick's signal.* player_state.last_seen_at changes how often hunts flush; the prior WIP stamped it. Presence for a count gets its own home (character_presence) and a shared 15 s cached count, so 10x players costs one row read per ask.
3. *A popup and an auto-open collide.* The hunt summary auto-opened on any ended hunt; a death now yields to the death popup, whose Hunt summary button opens it. Dismissal ids live in the residue's alerts.seen so the alert centre and the popup agree on "already shown".
4. *Run the widget layout at 922x423 before choosing a corner.* bottom-left was clear on desktop and under the action bar on the phone; the counter is off by default there.

## 2026-10-21 · lane/b-bug-report (Sentry send gate + hang signal, Report a problem window)
1. *An empty Sentry is not a quiet game.* Rate-limited events keep no content, so the flood cannot be named from Sentry; the game only sent from v0.2.22 (10-21 ~09:40 UTC), so a week of drops and zero accepted point at the plan's quota, not a loop. The send gate (5 per error, 25 per load, network weather dropped) makes any future loop bounded either way.
2. *A hang throws nothing.* src/net/diagnostics.js measures a 500 ms heartbeat's lateness (visible tab, < 2 min = not a sleeping laptop); one Sentry message per load names each open hunt's swing and engine state. A loop that never returns still cannot report itself (needs a Worker watchdog).
3. *Sentry breadcrumbs carry earlier console lines.* A test counting envelopes that CONTAIN a string overcounts; parse the event's own message.
4. *Python text mode wrote CRLF again* (lesson repeated from 10-17): convert back with `sed -i 's/\r$//'` before any anchor-matching guard runs.

## 2026-10-15 — lane/s-shell-framework (World shell framework, unwired)
- Built `src/shell/{window-manager,hud,launcher,renderers,shell}.js`, `src/data/{shell-windows,hud-widgets}.js`,
  `src/styles/shell.css`, `assets/ui/frame-iron{,-thin}.png` (copied from the approved A/B "B" samples).
- Rows ship only with a renderer (`hud` window, `launchers` widget): a launcher never opens an empty
  frame, and `tests/shell-renderers.mjs` enforces the pairing. Bag/Gear/Skills/Home/Settings arrive as row+renderer.
- The residue field is `hudLayout`, not `hud`: a unique name is what lets `tests/hud-layout-display-only.mjs`
  confine readers by scan. ARCHITECTURE_CONTRACTS P6 updated to match.
- Learned: a framed window must be `box-sizing: border-box`, or the dock width, the inset and the painted
  width disagree by the frame (measured 396 vs 380 px before the fix).

## 2026-09-12 — THE DEPOT: a dormant server verb finally has a client (bank-store, b438 → b544)

**Branch** `worktree-agent-a50e80b5a0c025fcb`, merged `origin/next` twice (7b45f2f8, then the
renderer-deletion set) — zero conflict hunks both times. New: `src/net/bank-sync.js`,
`src/render/bank-panel.js`. `lane-done` green, `--only "BANK-1"` 1/1, `--only "bank"` 53/53.

**What future-me should keep.**

1. **A guarded call site is not a feature.** `openInvDetail` carried
   `if(typeof bankItem === 'function') acts.push('→ Bank')` for a hundred builds and `bankItem` is
   defined NOWHERE in the repo — so the button rendered exactly never, and `grep bankItem` "proving"
   the bank had a door was a lie the code told. The server half (table, RPC, projection, rate bucket,
   RPC baseline row) had been live and unreachable since b438. When a feature "exists", find the
   CALLER that is reached, not the symbol.
2. **The read model belongs to the projection, not to the RPC answer.** `farm-sync` reconciles from
   its own RPC response because farming has no projection. The bank HAS one (`res.bank`, folded
   absolutely by `reconcileBank`), so `bankMoveSettled()` sends the intent and then asks for an
   envelope; the panel paints that. BANK-1 answers the RPC with `qty 3` and the envelope with `99`
   and asserts 99 — a test that would pass either way proves nothing about who authored the number.
3. **Two things called "bank cap" are different numbers.** `player_state.bank_cap` / `G._bankCap` /
   `bankCap()` is the BAG's stack ceiling (`bag_full` on a withdraw). The Depot's ceiling is
   `c_max_bank_stacks = 1000`, a server constant that `hr_state_of` does not project. Printing
   "/ 1000" client-side would have been residue-ahead wearing a capacity label.
4. **The monolith ratchet is a design tool, not a tax.** +20 lines in `legacy.js` went red; folding
   the Depot door onto the EXISTING "Buy space" line and replacing the dead `bankItem` line with one
   call to `HearthriseDepot.flyoutButtonHtml()` landed the same feature at net ZERO monolith lines,
   with every byte of markup in `src/render/*` where §7 wants it. The ratchet pushed the code to the
   better place.
5. **Measure the modal at 922×423 before calling it mobile-ready.** Playwright against the worktree
   showed the sheet clipping its last rows with no scroll and 23px tap targets. `max-height:92vh;
   overflow:auto` + `min-height:36px` on the phone query fixed both; the numbers came from the page,
   not from reading the CSS.

## 2026-09-12 — CLEANUP: three dead things, and the one that was worth keeping as an assertion

**Branch** `worktree-agent-ad02bed6e9955b458`, off `set/b541` (merged in first, fast-forward, zero hunks).
Deleted: legacy.js `_switchQuiesced`/`_activeSaveSlot`; dungeon-settle.js `hooks`/`fire`/`record`/`last`
+ an unused `isServerAccrualEnabled` import (14 `return record(x)` call sites became `return x`, which is
what `record` did once `last` had no reader). `lane-done` green, 179/179 on `--only slot`, 44/44 on
`--only dungeon`.

**What I want future-me to have.**

1. **"Delete the dead hook" is only safe after you find who does the job instead.** Here all three
   callers already applied the envelope explicitly (`reconcileFromEnvelope`), so the hook was redundant
   AND dead. Had they not, deleting it would have removed the last (latent) applier and I would have
   been flagging a gap instead of paying down debt. Check the CONSUMER before the DECLARATION.
2. **A vacuous assertion is often a MEASUREMENT problem, not a dead assertion.** `during.save === null`
   was unfalsifiable because the switch itself clears that key for an empty target. Parking a sentinel
   in the window turned the same line into "nothing wrote AND nothing cleared", and the mutation
   (`saveLocal` writes a blob again) reddens exactly that one assertion. Deleting it would have thrown
   away a retirement guard; the fix was to give it an observable.
3. **Drive the real function in Node before claiming an identity refactor is one.** 14 mechanical edits
   parse-check green is not proof; a stubbed `fetch` over settled/refused/unreachable/unsendable/
   quartermaster/arm-off returning the same six verdict shapes is. That run is also where the `?v=`
   dual-instance trap showed up (DISCOVERIES).

## 2026-09-07 — FIRST LIGHT: the feature was built, it had no renderer, and the tie-break was the bug

**Branch** `worktree-agent-a5ec5d462bc708b2b`, off `08b34654`. Client-only. Not bumped, not pushed.
FIRST-LIGHT 6/6 + OFFLINE-CLARITY 1 + b227 57/58 (1 pre-existing skip) + RETUNE-2, 0 console errors,
0 failed requests. Nine mutations planted, nine caught by the right test.

### The three things I want future-me to have

1. **Before authoring a surface for a "missing" feature, check whether the gap is a RENDERER.** The
   designer wrote this and it held twice more inside one lane: the first-day chain was five
   server-credited quests with no card, and the away card's "cooking does not pay" line was prose
   standing where `COOKING_SETTLEMENT_ARM_ENABLED` had been true for a hundred builds. Both fixes are
   reads, not systems. The tell in both cases is a comment that names its own expiry condition
   ("restore cooking to this line only when it pays away") with no test holding it to that.
   **A copy/flag pair with no test between them WILL drift.** FIRST-LIGHT-5 now binds the sentence to
   `benchPayable('cooking')` in BOTH directions, so flipping the arm reddens the copy.

2. **The mutation proof deleted code I had already written and believed.** I shipped a
   started/unstarted rank term in `getNextMilestone` to implement "a 0% skill loses to an open
   quest", planted the obvious mutation, and the guard did not bite: every case the term fired on,
   the `_cmp`/`_tier` comparison had already answered the same way. A level's floor is
   `xpForLevel(lv)` exactly, so "zero progress" IS the tie — the ruling's case and the tie-break case
   are the same case. The term was decoration that read load-bearing. Removed, with the finding
   written at the site so nobody re-adds it without a case where the two disagree.
   **A mutation that escapes is not always a missing test; sometimes it is redundant code.**

3. **Each half was individually correct and the assembled screen was wrong.** The launchpad ruling
   makes the chain quest the leading milestone; the new card draws that same quest four rows above.
   Nothing in either change is wrong, and day-one Home printed "Cook 5 dishes · 0/5 · [Go cook]"
   twice within ten pixels. I only saw it because I read the screenshot. That is the b361 shape and
   the reason the visual gate exists. While fixing it I found the SAME class already shipped: the
   milestone can restate a daily task it is about to list ("Kill 60 monsters" over "Kill 60
   monsters"). Killed the class, not the instance.

### Model notes (so nobody re-derives them)

* **The chain is `QUEST_DEFS` in authored order, joined to `G.quests` by id.** Uncapped and
  unwindowed on purpose — a cap would let a lane-C row ship and never be shown, which is the exact
  failure the feature exists to end. The contract is written at the site: a quest that is not part of
  a new player's first session does not belong in `QUEST_DEFS`.
* **There is no "claim" verb for these quests and there must not be one.** `completeQuest` fires
  `hr_claim_quest` on the completion tick and `hrSweepUnclaimedQuests` recovers a dropped one; the
  card's `claimable` state is `done && !claimed && server-payable`, a state the player passes THROUGH
  and never acts on. It therefore says so and offers no button — a "Claim" that re-fires a
  60-second-throttled sweep would be a dead affordance 59 seconds out of 60.
* **`questServerPays` reads the SAME catalogue the sweep does** (`HearthriseCore.goalCatalogue
  .questItemsAreServerCredited`) and fails to FALSE when the bridge has not settled, so the card can
  never claim a reward is on its way that nothing is waiting for.
* **A SIGNED-OUT reload proves nothing about persistence.** `saveLocal` is a `lastSeen` stamp (b515
  deleted the blob write) and the residue rides `putClientState` to the server, so my first
  reload-and-compare measured the absence of an account, not a defect. The assertable property is
  that `quests` and `stats` are already on `RESIDUE_FIELDS` and the model round-trips through the
  JSON the residue is made of — which is what the verifier checks now. **No new persisted field:
  zero save-migration surface.**
* **The suite runs signed in during the play gate**, so any test that drives `updateQuest` to
  completion MUST stub `HearthriseGoalClaim` or it posts a real `hr_claim_quest` for the QA
  character. FIRST-LIGHT-1 stubs it and asserts the fire, which is strictly better than avoiding it.

### The focused-verification recipe (no full suite, no run-ci-local)
ONE headless page, static-serve the worktree, `__HR_TEST_HARNESS__=true`, then
`window.__smokeTest({silent:true, only:'FIRST-LIGHT'})` — the runner's `only` is a SOURCE-TEXT match
on the registration closure, so a shared name prefix makes a battery filterable. Same page then
takes the Home screenshots at 1440×900 and 922×423. **Reload before screenshotting**: the batteries
leave the Chronicle/Collection overlays up, and a screenshot of a modal is a screenshot of nothing.
Scripts kept at the session scratchpad (`fl-verify.mjs`, `fl-mutate.mjs`), deliberately NOT added to
`tests/` — they are a lane affordance, not a standing guard.

### Handoffs raised
Art Director (First Light phone rhythm + the standing `.ach-toast` overlap), Coordinator (lane-C
capstone row + no edge/DB work in this lane). See HANDOFFS.

## 2026-09-04 — THE SIGN-UP DOOR: the lesson is that the assertion I most wanted to write is the one that proves nothing

**Branch:** `fix/signup-door` (worktree `.claude/worktrees/agent-abdad166ac278fc2e`), base main
`ee7eb675`. Pure guard 21/21 mutations caught; in-page `DOOR-1..7` + `OPEN-3` 8/8 with 0 console
errors; every one of the 8 proved RED with the fix reverted. Not bumped, not pushed.

### THE TRAP, AND I WALKED INTO IT ONCE BEFORE CLIMBING OUT
`signUp` was called with no `emailRedirectTo`. The obvious test is "assert `emailRedirectTo` was
passed". I wrote it — against `signUpWith(client, …, redirect)`, handing the redirect in myself —
and then, on the first run of my own RED proof, **reverting `signUp()` to `…, metadata, null)`
left it GREEN.** The test graded the payload BUILDER and never touched the production BINDING.
The fix was to swap the LIVE client's `auth.signUp` for a recorder and drive the real `signUp()`,
which puts no request on the wire and reads exactly what left.

**Generalise: when a function's whole job is to BIND two things, a test that supplies one of them
is testing the other one.** The mutation catalogue is what found it; a green suite never would.

### THE SECOND ONE THE SUITE COULD NOT SEE
`.hr-gate-sent{display:none}` in the sheet, `sent.style.display = ''` in the code. `''` means "use
the stylesheet", so the panel stayed hidden — while `assert(sent.style.display !== 'none')` was
**true**. The check-your-email screen rendered as an EMPTY BOX and every test was green. The
release visual gate caught it in one screenshot. `!== 'none'` is not a visibility assertion; on a
detached node there is no computed style to ask, so the honest guard is to pin the value that
paints (`=== 'block'`) and say why in the test.

### THE THIRD: A CLASSIC SCRIPT ASKING A DEFERRED MODULE A QUESTION
The wall mounts at parse time. `window.HearthriseSupabase` is published by a deferred ESM module.
So the new invite-LINK pre-check fired before the cloud config existed, could not build a request,
and **refused every linked code including good ones** — and it did it wearing the generic "that
code cannot be used", because `validateInvite`'s no-config early return was the one branch I had
not marked as a TRANSPORT failure. Two separate mistakes producing one confident lie to the player.
Found by loading a real `?invite=` URL, not by driving the function. `whenCloudConfigured()` now
guards it, the way `wire()` has always gone through `whenAuthReady()` first.
**Rule: any classic-script code path that makes a network call must wait for the module that owns
the credentials. There is no timing in which it is already there.**

### THE HONESTY RULE THAT IS ARCHITECTURE, NOT COPY
`supabase-js auth.resend()` RESOLVES with `{data, error}`; it does not throw. A `.then(() => say('Sent'))`
therefore tells a rate-limited player to go and wait for a mail that was never dispatched — which
is strictly WORSE than having no resend button, because it stops them trying. That asymmetry is why
`resendOutcome()` is a pure function returning a machine `kind`, and why `kind === 'sent'` is the
only value allowed to render as success. Same shape as the b499 lesson about a cost reduction also
being camouflage: a failure that looks like a success is not a smaller bug than a visible failure.

### WHAT I REFUSED TO DO
- **I did not invent an `expired` invite state.** `beta_invites` is (code, note, used_by, used_at,
  created_at) — no expiry column, so no server answer can mean expired. The vocabulary was asked
  for; the branch exists keyed off a machine code nothing emits, and is documented as unreachable
  rather than presented as working. A client-side expiry check would have made it "fire" and would
  have made the client an authority it is not.
- **I did not mark the door done on a green test.** Three mechanisms reproduce the exact beta-2
  signature with no client bug (redirect allowlist, itch iframe storage partitioning, built-in
  SMTP throughput). They are in `docs/design/signup-door-config-gates.md` with per-gate steps and
  owners. GoTrue does not error on an un-allow-listed redirect — it silently uses the Site URL.

### THE RUNNER CHANGE, AND WHY IT IS NOT A SHORTCUT
`runSmokeTest({only})` — a source-text filter, default unchanged, summary carries `only` +
`registered`. The project's own rule (b461) is that two in-page suites at once read as flakes, so
an agent proving one battery had a choice between destabilising someone else's run and shipping a
test it had never watched go green. Now there is a third option. `tests/signup-door-page.mjs` uses
it; CI does not.


## 2026-08-31 — THE AUTO-EAT COMPLETION: a Pareto change you cannot prove by reading it

**Branch:** `fix/autoeat-fallback-and-arm` (worktree `R:/the game/wt-autoeat-complete`), base
main `f9a04b0a` (b499 live). Suite **1107/1107, 0 runtime errors** (baseline 1103, +4). Edge
payload `c17cd6bd…` → `2efae5aa…`. Not bumped, not pushed.

### WHAT SHIPPED
Designer rulings 2 (cheapest-sufficient, processed-before-raw) and 2b (arm the ON/OFF sync, with
all three of its binding conditions), as one branch. Details in HANDOFFS/CONFLICTS today.

### THE LESSON I WANT BACK LATER: "HP-IDENTICAL" IS A CLAIM ABOUT A NIGHT, NOT ABOUT A FUNCTION
The ruling's whole justification is *"(b) is HP-identical to today and strictly cheaper — a
Pareto improvement, never a nerf."* Every instinct says that is obvious: "covers the deficit"
means "heals to full", `resolveAutoEat` caps at maxHp, so the post-eat HP is the same number.
Reading the diff proves it.

**It is not enough, and the reason is that the chooser is INSIDE a seeded loop.** The claim that
actually matters is *the fight does not move* — same ticks, same kills, same crits, same death,
same survivedMs, same XP, same gold, same loot — and that only holds while the covering stack
lasts. The moment a stack empties the two rules diverge for real. A unit test on the pick order
cannot see any of that. So the guard runs a **twelve-hour night twice on the same seed**, once
through a transcription of the pre-ruling rule and once through the shipped one, and asserts the
identity field by field while the bag bill drops:

```
late-game fisher/cook vs magma_elemental: 1429 meals · 1,286,100 g (1429x cooked_shark)
  → 322,634 g (144x cooked_shark + 705x cooked_lobster + 362x cooked_trout + 218x cooked_shrimp)
  = 4.0x cheaper, same 2415 kills / 18556 ticks / died=false
farmer holding Moonbloom vs slime: 48 meals · 40,800 g (48x moonbloom) → 864 g (48x cooked_shrimp)
  = 47.2x cheaper, same 16005 kills / 18556 ticks / died=false
```

**The rule I am taking from it:** when a change is defended as "identical except for X", the test
must run the thing end to end with X varied and assert the identity — because the interesting
failure is never in the branch you changed, it is in what the branch feeds.

### THREE THINGS THE TESTS CAUGHT THAT REVIEW DID NOT
1. **`Number(null)` is 0.** `chooseFood(nominated, inv, items, deficit)` treated an omitted
   deficit as "you are at full health", which makes every food in the bag sufficient and hands
   the cheap branch to a caller that never stated one. This file's own header documents the same
   trap on `thresholdFromPct` twelve lines away and I walked straight into it. `typeof !== 'number'`
   FIRST, every time, on any parameter whose absence has a different meaning from its zero.
2. **`JSON.stringify` is an ordered comparison.** The mixed-bag parity assertion reported
   "the two sides drained DIFFERENT STACKS" on identical maps — the client walks the bag, the
   server accumulates as it eats, so the key orders differ by construction. Sort before comparing
   maps, or the guard cries wolf on its first real run and gets weakened by whoever is in a hurry.
3. **A copy pin earned its keep.** Rewording the death-sheet tip to lead with the ruling's phrase
   dropped "already have Auto-Eat" — the exact fact that test was written for — while every other
   assertion stayed green. Kept the assertions separate so a future rewrite is told *which* of the
   three facts it lost.

### THE HOLE THE RULING MADE ME FIND
Condition 2 says the receipt must NAME the cause. It could not: **`summaryFromAway` carried no
death at all above the nested `combat` block** — no `diedTo`, so a server-stated death rendered
"You died" with a blank where the monster goes, and on a **0-kill** death `combat` is `null`, so
`receiptDied()` read false and the row vanished entirely. The absence that most needs explaining
is precisely the one that ended sixty seconds in, and it was the one the receipt could not
describe. b341 built that row on the client path and the server cutover quietly took it away.
Generalise: **when a payment path is replaced, diff the RECEIPT field by field, not just the
totals.** The totals were right the whole time.

### THE ADDENDUM: RULING 2c CAME BACK THE SAME DAY, AND THAT IS THE SYSTEM WORKING
I filed the full-bar eat as "found, not mine to rule" and moved on. It was ruled within hours
(option (a): refuse), security made it a ship condition (E2), and it came back to this branch.
Two things worth keeping:

**The ruling's reason for urgency was one I had not seen.** I wrote "ruling 2 reduces the damage
without removing it — 18 g a swing instead of 900 g" as *mitigation*. The Designer read the same
fact the other way: *landing the chooser alone makes this bug 50x cheaper and therefore 50x
harder to notice, while it drains the bag all night just the same.* A fix that lowers the cost of
a defect also lowers the odds anyone reports it. **I will not describe a cost reduction as
mitigation again without asking whether it is also camouflage.**

**The guard SHAPE was the whole ruling, and the TEST is what enforces it.** `deficit > 0`, not
`threshold < 1` — the state, not the setting, because regen, heal-over-time or a maxHp change
reaches the same `<=` boundary and a guard on the setting has to be rediscovered each time. A
test phrased "threshold 1.0 does not eat" passes against the WRONG shape. It is the CONTROL that
separates them: same threshold, one HP down, must still eat. Proved by planting the wrong-shaped
guard — the control goes red and nothing else does. Generalise: **whenever a ruling says "kill
the class, not the instance", the suite needs a case only the class-killing version passes.**

And the prediction held — the HP-identity fixtures came out **byte-identical** before and after
2c (same 1429/48 meal counts, same gold, same kills, same ticks). A zero-deficit eat healed 0 by
definition, so no honest fixture could have had one baked into its meal count.

### PERFORMANCE, MEASURED
247-key late-game bag, 300k calls: pre-ruling `chooseFood` 22.67 µs, shipped 24.11 µs — **+6.3%**
on a function that runs about 1,400 times in a twelve-hour night, i.e. **+2 ms per night**. It is
ONE pass, not two: `scanProvisions` answers both questions at once, because for a maxed character
the "nothing covers it" fallback is the COMMON case (74 HP down, largest Provision heals 42) and a
try-cheapest-then-best shape would have walked the bag twice on every meal.

## 2026-08-30 — THE WORKER EFFICIENCY ANCHOR: a nerf that missed by 60%, and the guard that watched it happen

**Branch:** `fix/worker-efficiency-anchor` (worktree `R:/the game/wt-worker-anchor`), base main
b496 `fe2a7111`.

### THE DEFECT IN ONE LINE
Both engines computed `perTickMs = node.ms / eff` while a player gathers at
`pacedActionMs(node.ms)` (`PACE.actionMs` = 1.60). So a worker produced `1.60 x eff` of an active
player, not `eff`: a Lv10 crew of six was **1.65 active-player-equivalents**, not the 1.03 b389
ruled. The nerf landed 60% short, in the direction of the faucet it was written to close.

### WHAT MAKES IT INTERESTING, AND THE RULE I TOOK FROM IT
`docs/design/bonus-rebase.md` §244 already stated the model exactly right — worker efficiency is
"a *fraction* of [your rate] … **It inherits `PACE` automatically** and cannot inflate." The design
was correct and the implementation simply never expressed it, because **the thing the fraction was
a fraction OF had no name in the code.** `eff` existed (twice, mirrored, with a "Mirrors …"
comment); its denominator existed nowhere. An unnamed quantity cannot be reviewed, cannot be
tested, and cannot drift *loudly*.

**THE GUARD IS THE REAL LESSON.** `smoke-test.js` "b389: worker rebalance — a full castle crew ≤ ~1
active-equivalent" was written specifically to stop this and asserted `6 * W.eff(...) <= 1.1`. It
was green for four builds while the rule was broken, because **it measured one HALF of a ratio and
assumed the other.** Generalised, and worth applying elsewhere: *a guard on a RATIO must divide the
two quantities, each through the function its own consumer calls.* A guard on a proxy is satisfied
by construction and tells you nothing. Both new guards (W11 in `tests/worker-accrual.mjs`, the
rewritten in-page one) now compute `actionIntervalMs(node) / workerTickMs(node)` — two functions in
two modules with two different consumers, so no single edit can satisfy them.

Same shape as the b493 "pinned BY VALUE" ruling and the gold-site census: **the assertion has to be
in the dimension of the thing you care about.**

### WHAT I BUILT
`src/core/workers.js` — the crew rate model as one authority: the constants, the level/eff curve,
`workerEffE` (the integer that keeps the server's tick split exact), and the newly-named
`workerAnchorMs` = `pacedActionMs`. `accrual.js` imports and **re-exports** it (index.ts and the
Node suite keep their import sites, and there is no second definition to drift);
`src/features/workers.js` reaches it through core-bridge. The client is display-only under
`WORKER_PRODUCTION_SERVER_BACKED`, so the reason this had to be lockstep is not value — it is that
the crew card was **advertising a rate the settle would not pay**.

Deliberately NOT in the anchor: the player's own speed perks + tool ladder. A share of the BASE
paced action, not of what the employer is wearing — otherwise a Rune Axe speeds the whole crew, the
client can never predict the server (perks are re-derived server-side), and the rate moves on every
tool swap. Written into the module header so the omission reads as a decision.

### THE THING I CHECKED THAT NOBODY ASKED ABOUT
`WORKER_MAX_ACC_MS = 900000` is a **security** constant — `hr_apply` REFUSES (never clamps) an
`acc_ms` outside `[0, it)`. Its justification lived in a comment: "largest perTickMs =
max(node.ms)/min(eff) = 13000/0.10 = 130,000". That was stale **twice**: the slowest node is 14,000
ms today, and the anchor moved it to 224,000. Still inside 900,000 — but I found that out by
computing it, and the next person would have found out from a `bad_worker_carry` rejection in
production. **A comment cannot notice it has gone stale**, so W13 walks the real node catalogue and
fails if the achievable carry ever reaches the constant. That is the derivation as a test, and it
holds at 10x the content. (The applied migration's comment is left as history; the live rationale
now lives in `src/core/workers.js`.)

### THE DEPLOY BOUNDARY, PROVEN NOT ARGUED
`acc_ms` is banked TIME, and the anchor only ever LENGTHENS a tick — so a carry written under the
old regime is `< oldPerTick < newPerTick` and cannot buy a tick on its own. W12 asserts both
directions: the largest possible legacy carry mints nothing across a 1 ms settle (no burst), and
the same carry still buys its tick once enough new time joins it (not confiscated).

### DEPLOY ORDER MATTERS AND ONLY IN ONE DIRECTION
Client-first is safe (display under-quotes, server over-pays for a few minutes); edge-first
over-promises. No correctness hazard either way — the client mints nothing under the arm — but the
honest order is client, then edge.

### VERIFICATION
Suite **1089/1089, 0 failed, 0 runtime errors** (edge-payload guard red by construction until the
Coordinator redeploys). `tests/worker-accrual.mjs` all green; **mutation: reverting the anchor to
the raw `node.ms` turns 7 assertions red and reports exactly 1.651 equivalents — the audit's
measured figure.** Runtime in the real client: the crew card renders "Normal Tree · ~75/hr", banks
75, and the player-side prediction is 75 — three numbers that used to be 120 / 120 / 75. 0 console
errors, 0 page errors.

### TWO TESTS I HAD TO FIX, AND WHY THAT IS PART OF THE FINDING
`WORKER-LEDGER-1` asserted `L.total > 80` and the legacy-mint test `gained > 80 && gained < 350` —
hand-tuned bands around magic numbers, one of them with arithmetic its own comment got wrong
("~1.5 qty" on a `[1,1]` node). A band that has to be re-tuned every time a rate moves is a band
that cannot detect a rate moving. Both are exact now and predicted from the PLAYER's side of the
ratio, so the worker engine cannot satisfy them by agreeing with itself.
## 2026-09-04 — b497 DATA RETUNE: "one migration on hr_goal_rewards" was THREE surfaces

**Branch:** `data/goal-gold-retune` (worktree `R:/the game/wt-data-retune`), base main b496
`fe2a7111`. Designer balance ruling, implemented as authored.

### THE FIRST THING I DID WAS DISPROVE THE BRIEF, AND IT WAS THE WHOLE JOB
The task said "+ ONE forward migration on `hr_goal_rewards`", and told me to check that before
assuming it. The eight retuned ids do **not** live in one place. They live in three, and the
difference decides the shape of every fix:

| system | where its catalogue lives | how you move PRODUCTION |
|---|---|---|
| modal goal board (`gather_logs`/`mine_ore`/`fish`/`cook`/`plant`) | **rows** in `public.hr_goal_rewards` | `UPDATE` |
| daily TASKS (`daily_kill`/`_big`/`daily_smith`/`daily_craft`) | a **`case`** inside `hr_claim_daily__ungated` | patch the function body |
| onboarding QUESTS (`farmhand`) | a **`case`** inside `hr_claim_quest__ungated` | patch the function body |

**The reusable lesson: "is it server-catalogued?" and "is it a ROW?" are different questions, and
only the second one tells you what a forward migration has to be.** A catalogue that lives inside a
function body cannot be UPDATEd; it can only be re-created, and re-creating a ~90-line body this
change did not author is exactly how the b484-b487 wave silently reverted other migrations. So §2/§3
use the programmatic-patch idiom (`pg_get_functiondef` + an anchored `regexp_replace` that refuses to
patch blind), which takes over no last-toucher role and cannot delete a stranger's change.

`src/data/goal-catalogue.js`'s `BLOCKED_GOAL_BOARD` string says the modal board has no server model.
**That has been false since 2026-08-23** (`hr_goal_rewards` + `hr_claim_goal` + `goal-period.js`'s
counters). `src/net/gold-sites.js DAILY_COUNTERS` repeats it and cites it. I did NOT fix them — a
gold-site blocker is censused and this was not my ruled scope — but I nearly reasoned from a comment
that has been wrong for two weeks. Filed in HANDOFFS.

### THE HOLE I FOUND WHILE BINDING THE CATALOGUE
`hr_claim_daily__ungated`'s CASE catalogue exists in **two** migrations —
`2026-08-20-goal-reward-rpc-credit.sql` §6 and its verbatim restatement in
`2026-08-29-daily-task-eligibility.sql` §4 — and `goal-catalogue-drift.mjs` read **only the first**.
The second is the one a rebuild installs (it runs later). So the checked copy was the one that does
not matter, and the two could disagree forever. Same two-copies-nothing-compares shape the file
exists to prevent, one layer down. Both are bound now, plus the forward migration's ruled
replacements — mutation-proven (planting 900 in the restatement reads RED).

### THE CLOTH FAUCET WAS A GENERATOR DEFECT, NOT A RECIPE
`recipe-yield-guard.mjs`'s own header has recorded "gear ratios reach 700x (`craft_voidweave_body`:
108 g of silk and essence into a 75,600 g robe)" since the day it was written, and guarded nothing.
It was right that a flat ratio cap can't express the gear rule; it was wrong that no rule could.
Measured: plate and leather cost `[tier material] × [slot weight]`; cloth had **neither term**, so a
whole 42-item line ran 160 g → 540 g of input while its output ran 50 g → 75,600 g, **and a Voidweave
Sash cost exactly what a Voidweave Robe Top did**. One wrong expression, 42 wrong rows — which is why
no per-recipe review would ever have seen it. CHECK 4 now caps the vendor faucet ratio **per ladder
rung**, stated over `GEAR_LADDERS` and resolved **by output item** (an id-keyed lookup silently skips
12 rungs, because a hand-authored recipe wins under its own id — `forge_bronze_sword` beats
`make_bronze_sword`). Cap 20; post-fix population tops out at 11.2×; the replanted defect reads 700×.
The mechanism I chose (the tier's plank at half the slot's weight) borrows a material rather than
adding a cloth-bolt ladder — flagged to the Designer in CONFLICTS with the measurement behind it.

### THE RETUNE WOULD HAVE SHIPPED TWO SAVE-BLOB BUGS, AND I ALMOST DIDN'T LOOK
Everything above was green when I asked the CLAUDE.md question — *what does this write, and how
long does it live?* Both answers were bad, and both are the "forgotten in the save blob" class:

- **`G.quests` freezes the DEFINITION.** A quest row is a copy of its QUEST_DEFS entry made once,
  and the b341 merge only ever adds MISSING rows. So `farmhand` goal 10 → 6 reached **nobody** —
  every live save would keep `goal:10` and the label "Harvest 10 crops" forever while the server
  started accepting 6. A ruling authored, tested, migrated onto production, and delivered to no one.
  That is the *same sentence* b341 wrote about ADDING a quest; it fixed one half and left the other.
  Fixed by stating the model: a quest row is AUTHORED DATA plus exactly TWO save fields
  (`progress`, `done`), and the authored half is re-read on every merge.
- **`G.daily.tasks` freezes the SLATE, and the failure is worse than staleness.** Stored
  "Smith 8 items" + a server goal of 40: the player smiths 8, `updateDaily` latches `done` and fires
  `claimDaily` **once**, fire-and-forget; the server answers `incomplete`; `done` means it can never
  fire again; and under the gold arm the local credit is a no-op. The daily is spent, nothing is
  paid, and the UI says it is finished. A **fresh instance of the exact class I fixed on the rank and
  milestone claims last week** — created by a pure balance change, which is what makes it worth
  writing down: *a data retune can manufacture a fire-and-forget loss if any consumer latches a
  completion flag against the old number.*

The daily repair is deliberately TWO things, because they break independently: the numbers are
re-read from the authored pool, and **`done` is re-derived from `progress >= goal` unconditionally**.
The second is not a consequence of the first — the pre-existing b461 eligibility rebuild already
produces the bad state on its own by copying an old `done` onto a freshly generated task, so a repair
gated on "the numbers differ" walks straight past it. `done` unsupported by its own progress is never
legitimate, which makes it an invariant of the structure rather than a guess about how it broke.

### VERIFICATION NOTES WORTH KEEPING
- **THREE "mutated" runs were not mutated, and they all looked like results.** My patch script
  asserted on a multi-line anchor written with `\n` against a file read with `newline=''` — i.e. CRLF
  — so it raised, `python` exited 2, and the next command in the chain ran the suite on CLEAN source
  anyway. Two of those runs timed out (I blamed load) and one reported **1091/1091 green**, which I
  was one keystroke away from recording as "the mutation was not caught". A mutation harness must
  PROVE it planted something; single-line anchors, or a newline-normalising read, or an explicit
  post-check. `bootReplay`'s own patcher gets this right and throws — mine did not.
- **`HR_SUITE_TIMEOUT_MS` exists for exactly the machine I was on.** The in-page budget is 120 s and
  I had been running PGlite replays back to back beside Tyler's 1.4 GB Chrome; the suite flaked
  twice on unmodified code. It is documented in run-smoke.mjs's own header (b461) and it is not a
  licence to widen an assertion — only the wall clock flexes.
- **A mutation that plants no observable defect proves nothing.** My first `verify_is_decoration`
  only softened the migration's read-back — but §1 still wrote, so every assertion passed either way
  and the selftest said MISSED. The configuration a real defect survives in is BOTH halves (the write
  dropped AND the gate softened), which is precisely how b492's phantom XP lived four builds.
  Restated as a `pairs` mutation; now caught.
- **Drift is a property of the DATABASE, so plant it there.** For the migration's fail-closed proof I
  drift each surface *in the booted database* (an `UPDATE`, and two `regexp_replace` re-authorings of
  the installed bodies) rather than in an authoring file — patching a file would test a
  differently-built chain instead of a drifted one, and it also costs three extra full replays.
- **`59 logs must be REFUSED`** is the assertion that proves the TARGET moved. A gold-only check
  passes just as happily against a target still sitting at 25 — the mutation run printed
  `target: 25, gold: 250, outcome: applied`, and that is what caught it.
- `[[:space:]]+`, never `\s+`, in any SQL that normalises a function body. The b493 note is right:
  the two runtimes disagree on backslash classes under `standard_conforming_strings`.

## 2026-08-29 — P1: THE RANK CLAIM WAS FIRE-AND-FORGET OVER A SERVER VERDICT

**Branch:** `fix/rank-claim-silent-loss` (worktree `R:/the game/wt-rank-claim`), commit `0f69312c`,
base main b493 `62c7b293`. Found by the security pass on the renown kill-faucet fix (F2).

### THE SHAPE OF THE BUG, AND WHY IT IS A CLASS
`claimRank` fired `hr_claim_rank` with `.catch(noop)` and then did `s.claimed.push(rankId)`
**unconditionally**. Three facts have to be held at once for it to be visible, which is exactly why
it survived a migration written *by* a security review:

1. the server decides on ITS OWN score (`hr_renown_of` → `renown_high`) and can answer
   `not_reached`;
2. `G.renown` is **residue** — `client-state.js RESIDUE_FIELDS` — so the claimed mark survives
   every reload, forever;
3. under the gold arm the local credit is a **no-op**, so the only thing the click actually did was
   consume the rank.

Fire-and-forget is safe *only* where a refusal costs nothing a later call cannot recover — that is
literally the sentence in `goal-claim.js`'s own header, written for `claimDaily`/`claimQuest`, where
the claim slot is not consumed until the server credits it. Ranks broke the precondition by
consuming the slot LOCALLY and PERMANENTLY. **The lesson generalises: fire-and-forget is a property
of the PAIR (transport, local state lifetime), never of the transport alone.** Audit rule for next
time — for every `.catch(noop)` RPC, ask "what does the client write regardless, and how long does
it live?" If the answer is residue or a record, it is not fire-and-forget, it is a two-phase commit
missing its second phase.

**I applied that rule and it found a second instance immediately — so I killed the class, not the
bug** (CLAUDE.md session criterion 3). `collection-log.js claimMilestone` is byte-for-byte the same
defect: `.catch(noop)`, unconditional `s.claimed.push(id)`, and `collectionLog` is residue.
**It is arguably WORSE, because its refusal is the common case rather than the edge one:**
`getStats` counts `G.bestiary`/`G.collection` — everything the ATTENDED player saw — while
`hr_claim_milestone` counts `hr_bestiary_of`/`hr_collection_of`, rows the away/span-sim writes,
which realise 60–99% fewer kills (goal-claim.js `creditKills`). Client 12 monsters, server 4,
`incomplete`, milestone consumed, nothing paid. The renown one needed the faucet fix to start
biting; this one has been live. Fixed in the same shape, second commit, separable.

Both are now the ONLY two remaining `.catch(noop)` claim transports that consume residue.
`claimDaily`/`claimQuest` are genuinely fire-and-forget (the slot is not consumed until the server
credits); `creditKills`/`creditCombatXp`/`bountyReroll`/`equipCompanion`/`setStyle` write nothing
permanent a refusal cannot recover.

### WHAT I DID NOT DO, AND WHY
Did **not** hide the Claim button on a rank the server is known to be short on. `hr_claim_rank`
advances `renown_high = greatest(renown_high, hr_renown_of(...))` **before** it decides — the click
is the only thing that moves the server's number — so the b487 fail-closed-on-knowledge treatment
would have converted a dead button into a permanent dead END. Fail-closed is not free; it is only
correct where something else advances the state.

Did **not** add the server-score projection. `hr_renown_of` is revoked from `authenticated` on
purpose and `hr_state_of` is the b487 anchored-patch danger zone. Instead the client caches the
`renown_high` + `min` the refusal envelope **already carries** — zero migration, and it makes the
refusal honest in the server's own figures. Full projection scoped in HANDOFFS (recommendation: a
new `hr_renown_state(p_slot)`, additive, rather than patching `hr_state_of`).

### FOUND WHILE THERE
- **`snapshotG()` did not cover `G.renown`** while it did cover `renownHigh`. Four tests assign
  `{claimed:[],seenRank:0}`, and `renown` is residue — so a smoke run in the live page **erased the
  player's record of which rank rewards they had taken, and persisted it.** The suite's snapshot
  list is an allowlist over a residue allowlist; the two drift silently. Worth a mechanical guard
  (every `G.<field>` a test assigns vs `snapshotG` keys), same shape as `arm-homing-guard`.
- **An ok credit refreshed nothing.** gold/gems are SERVER_OF_RECORD, so the largest single payout
  in the game (1,000,000 gold) left the topbar untouched until the next envelope — the
  bug_reports #46 "completed, 0 marks" class, third occurrence. `requestRecord()` is one line and
  three surfaces now use it; it should be part of the definition of "server-credited claim".
- **The gold-site census earned its keep.** Renaming the write site `claimRank` → `grantLocally`
  failed the run *twice over* (undeclared new site + a ledger row naming code nobody runs). That is
  a guard that cannot be satisfied by accident.

### Verification
**Rebased onto current main `9dfab9d4` (which already carries the kill-faucet integration) and
verified there: suite 1085/1085, 0 failed, 0 runtime errors, 0 console errors.** On my original
base it was 1084/1085, the one failure pre-existing and **date-dependent**: today's Boss of the Day
is `cyclops`, which has no wired art, and `bossIconHtml()` falls through to the monster's raw emoji.
I traced it to source before assuming it was not mine — and main had independently exempted
declared-pending icons from the pin in the meantime. **The underlying hole is still open:**
`bossIconHtml` has no atlas-glyph fallback, so an unwired monster still renders an emoji to a real
player even though the test no longer fails on it. Handed to Art/Asset. Runtime proof: booted the real client at 1440x900 and 922x423, drove a
REAL `not_reached` through the real transport (mocked only the wire), and read the ladder — the
Knight row keeps its Claim button, gains "The realm has counted 1,840 of 2,200 — this unlocks
itself as it catches up", `getClaimable` still offers it, no gold/gem prediction, `overflowX 0`,
zero page errors. Same for the Collection Log's Novice Hunter row ("counted 4 of 10 monsters"),
still claimable, button intact. `RANK-CLAIM-1` and `MILESTONE-CLAIM-1` both fail on clean HEAD (the
unconditional push).

## 2026-08-29 — LIVE P1: the SILENT BOOT-HYDRATION FAILURE ("my character is gone")

**Branch:** `fix/boot-hydration-loud` (worktree `R:/the game/boot-hydration-wt`) · base main b491.

### THE REPRO, AND THE ONE FACT THAT CRACKED IT
Chrome cold start after a PC restart. 36+ seconds "ready" showing attack 0 / hitpoints 1154 xp /
500 gold on an account holding attack 428 and 7,520 gold. Pill "Online". No banner. No gate.
**A hand-typed `HearthriseAccrual.requestAccrual('probe')` from that same page hydrated everything
instantly.** That is the whole diagnosis in one sentence: the transport and the token were fine, so
the boot read had failed and *nothing was ever going to ask again*. accrue.js has its OWN in-flight
latch — which is why the probe worked while the boot chain stayed dead.

### FOUR DEFECTS, EACH SUFFICIENT ALONE
1. **No timeout + a caller-frame latch release** (record.js, character.js). A browser `fetch` never
   times out; `try { return await inFlight } finally { inFlight = null }` only releases when *this
   frame* resumes. One stalled socket = a permanently wedged session, and legacy.js's 4s resume
   watchdog (the only thing that re-fires the boot read today) is handed the corpse.
2. **No retry this module owns.** `settle()` answered a failure with one `console.warn`.
3. **`p.then(fn)` — a one-argument then** on `ensureThenAccrue()`. A rejected/never-settling ensure
   silently deleted every hr_load the session would make.
4. **The capstone early return skips `forgetServerOfRecord(G)`**, so the fresh-G factory literal
   (gold 500, attack 0, hitpoints 1154 xp, a bronze sword) lived in a live G under an armed record.

### THE JUDGEMENT CALL I GOT WRONG FIRST, AND WHY IT MATTERS
My first fix gated skill-record.js's display rung (b) on "has the server ever spoken". **B429-6 went
red and B429-6 was right**: with the capstone dormant the blob has loaded a real character and
`_record` may legitimately be absent, so that predicate collapses a genuine level 5 to level 1 — the
exact bounce b456 exists to make unreachable. PRESENCE was never the wrong test; what was broken was
the *meaning* of presence. Fixed at source instead. The wrong lever is documented in-place in
skill-record.js so the next person does not reach for it again.

### WHAT I DID NOT DO, DELIBERATELY
- **No cadence floor on hr_load**, even though `processOffline` → `beginRecordLoad` fires it every
  4 seconds per player (~15 rpm against a 180/min budget — real, measurable debt). Adding one on a
  P1 trust fix would remove the incidental safety net my ladder is layered *under*. Filed, not taken.
- **Did not fix `migrateEquipmentSlots()`**, which writes all-null slots into `G.equipment` on every
  inventory/loadout render and permanently breaks the b347 equipment fingerprint. Real, known
  (getWeaponType's b455 block already works around it), separate blast radius.
- **Gated `migrate()`'s ungated `G.skills` write, measured it, and REVERTED it.** Gating leaves
  `G.skills` genuinely absent for the whole pre-hydration window, and `src/ftue.js:183` +
  legacy.js's `gainedXp` index it raw and throw. **A boot crash is worse than a level-1 map the veil
  never shows.** The correct order is: sweep the raw readers onto skill-record.js FIRST, then gate.
  Written up in full at the call site so it is not re-attempted backwards.

### LEARNINGS
- **Measure the patched boot, do not reason about it.** The `migrate()` second writer was invisible
  in the source and obvious in a 40-line Playwright probe printing `hasOwnProperty(G, field)` four
  seconds after load. So was the fact that gating it breaks the boot.
- **The suite had an undeclared dependency on the fresh-G factory literal.** Five places seeded a
  character by indexing `G.skills[...]` bare — and when the literal vanished they did not fail, they
  measured an EMPTY game and kept passing (a `catch (e) {}` around the seeding). Fixed by stating the
  precondition + adding a vacuity check, not by putting the literal back.
- **A guard that is also silent is half a defect.** Seven `catch (e) {}` blocks in `settle()` could
  drop the farm, the bag or the crew while still reporting `loaded` and lifting the veil. They are
  now `hydrationStep(name, fn)` — same guard, named casualty, surfaced on `bootHydrationState()`.
- **Fail-closed authority needs a fail-loud PICTURE.** record.js has always been right that an
  un-arrived field is UNKNOWN. Nothing rendered UNKNOWN for the *character*, so the render defaulted.
  Save-invariant #2 ("act only on certainty") had never been applied to a screen.

## 2026-08-29 — LIVE P0 (4 reports, b467→b479): "eaten food gets restocked"

**Branch:** `worktree-agent-acfefa38410638b13` · **Smoke:** 1057/1057, 0 failed, 0 runtime errors,
clean console (b488, merged main). Runtime-verified in the booted game.

### ROOT CAUSE — TWO DEFECTS, ONE REPORT
1. **The reconcile restocks by construction.** `src/net/accrue.js reconcileInventory` takes the
   LARGER of the client's copy and the envelope's figure (merge: `Math.max(have, q)`; absolute-
   excluded: same max; absolute-owned: the server's figure outright). A locally-eaten unit makes the
   client's copy SMALLER, so ANY envelope naming the pre-eat count hands it back — and because
   `have` is itself the ratcheted value, the eat's own correct response then loses the max and the
   client stays permanently one ahead of the server. Not a race that heals: a ratchet that locks.
2. **Nobody debited an auto-eaten Provision.** `HearthriseAuto.maybeAutoEat()` (the path that fires
   in a fight, via `COMBAT_FX.autoEat`) healed and decremented LOCALLY and sent nothing — and the
   server was not eating either, because its engine only eats when `player_state.auto_eat_enabled`
   is set and `hr_set_auto_eat` (that column's only writer) has never had a client caller.
   `2026-08-29-auto-eat-tiers.sql` records it: **"0 rows on production — no character has
   auto_eat_enabled"**. That is the deterministic half of "every time I use 1 it returns".

### THE FIX
- `src/net/pending-consume.js` (new, pure, node-importable) — a scratch, session-only hold of what
  the client has spent and the server has not agreed to. Folded OUT of the envelope's figures before
  EITHER branch reads one; drains on EVIDENCE (the server's own figure coming down), TTL only as a
  safety valve. **Only ever LOWERS a figure** — no branch adds a key, raises one, or writes the bag,
  so it cannot mint under any envelope with any ledger, forged or not.
- `noteServerAutoEat` / `clientOwnsAutoEatDebit` in accrue.js — the client sends an auto-eat intent
  ONLY on a definite `state.auto_eat_enabled === false` from the server. Fail-closed on unknown.
- `window.noteItemConsumed(id, qty, opts)` in legacy.js — ONE seam for a client-local consumption:
  records the hold, gates the send, paces the auto path (3 s, 120-deep, sized inside the hold's TTL)
  against the shared 30/min `activity` bucket, and is a no-op during an away replay.

### LEARNINGS
- **The dangerous direction was the OPPOSITE of the bug.** My first cut sent an `eat` intent for
  every auto-eat. If the server's `auto_eat_enabled` is ever true it eats the same food itself and
  states the debit in `away.items` — the intent would then debit TWICE, which is item LOSS, strictly
  worse than a restock. The fix is not a constant ("the server doesn't eat today") but an
  OBSERVATION of `state.auto_eat_enabled`, which hr_state_of already projects on every envelope. It
  retires itself the day the settings sync lands, with no flag to remember.
- **A `Math.max` reconcile is a ratchet, and a ratchet has no reverse.** Every "the server's number
  is lower and that's fine" merge is also "the client can never come down". Worth checking every
  such site for a client-side DECREMENT that has no server verb yet.
- **Session scratch is not fixture state.** The hold broke `b337` — a test whose envelope fixture
  read one lower because an EARLIER test's `maybeAutoEat` left a hold on the live `G`. Cleared at
  every `tryRun`/`tryRunAsync` boundary. In production the equivalent (a wholesale bag replacement)
  only happens on paths that reload, so scratch dies anyway.
- Debt paid: manual and automatic eating now share ONE consumption seam instead of two half-wired
  paths. Debt added: the hold is a reconcile-ordering correction, not authority — it retires when
  every consumption is an intent the server settles before it can build an envelope.

### HANDOFF (raised in HANDOFFS.md)
The remaining root cause of the auto-eat half is that **nothing syncs the client's auto-eat settings
to the server**. `hr_set_auto_eat` is granted to `authenticated` and takes (slot, enabled, food, pct,
…); wiring `HearthriseAuto.setEat` to it makes the server's sim eat exactly what the client's does,
debit it for real, and retires the client-side eat intent automatically. It belongs with the
auto-eat-tiers track, not bolted on here.

## 2026-08-17 — b372 — F7 auto-eat never fires · F18 fight resume broken (live audit)

**Branch:** worktree `agent-ab5e4fe2d47d3fce8` · **Smoke:** 830/830, 0 runtime errors, exit 0. No bump, no push.

### F7 — WHICH BRANCH IT WAS, TRUTHFULLY
Branch (a). Measured in a real browser on the audit's exact state (HP 3/10, Raw Lobster ×5):

| | before | after |
|---|---|---|
| `isAutoEatable(ITEMS.lobster)` | **true** | true |
| no trait: `maybeAutoEat()` | false | false *(correct)* |
| no trait: Settings offers a live threshold slider | **YES — the bug** | no: `LOCKED` + price + "press Eat" |
| trait owned: one live `combatTick()` | — | HP 3 → 10, one lobster consumed, `🍖 Auto-ate Raw Lobster (+12 HP)` |

The food was never the problem and neither was the engine. The gate is
`enabled && owned` (`features/auto-actions.js maybeAutoEat`) and BOTH were false.
The SCREEN was the defect: Settings › Gameplay painted a live, draggable,
**persisted** control for a 100-Bounty-Mark trait the character did not own — and
for an `enabled` switch that had **no UI anywhere in the game** (reachable only by
buying the trait or picking a food). The combat screen has said the honest thing
since b361; Settings contradicted it.

Also found and fixed, a genuine branch-(b) hole: migration **v5→v6** grants the
trait when `save.foodSlot` is set, and that arm matches saves whose
`autoActions.eat.enabled` is FALSE. Those players got a paid trait plus an off
switch with no UI — auto-eat dead forever, for exactly the players the migration
exists to protect.

### F18 — TWO DEFECTS, ONE OF THEM ARCHITECTURAL
1. **`startCombat` is a TOGGLE** (`if(G.activeMonster===mId){stopCombat();return;}`)
   and `getResumePayload()`'s "is anything running" guard is evaluated at **paint**
   time, not at click time. Home renders the chip while idle → boot's `loadLocal()`
   re-arms the saved fight → the player presses Resume → **the fight stops.**
   "A Resume chip appeared but did not resume", verbatim.
2. **The client had no reader for the server's fight carry.** `player_state.fight`
   has been server state since `2026-08-17-fight-carry.sql`, `hr_state_of` projects
   it and hr-accrue resumes from it every span — but `activityOf()` read
   `active_kind`/`active_id` and stopped there. So every reconcile that had to move
   the pointer called `startCombat`, which sets `monsterHp = m.hp`, and **restarted**
   the foe the server was still holding. On a 520-hp dragon that is the whole fight,
   every settle. The server resumed; the client did not.

Verified at runtime: a reconcile of `{combat,dragon}` + `{monster:dragon,hp:5,kills:4}`
now lands on **dragon 5/520, 4 kills**; pressing Resume on a live dragon leaves it at
**9 hp** instead of stopping it.

### FILES CHANGED
- `src/settings-page.js` — `ownsAutoEat()` / `autoEatPrice()` / `autoEatHtml()`; locked row when unowned, ON/OFF switch + slider when owned; `[data-autoeat]` binder routed through `HearthriseAuto.setEat` (NOT the generic `data-set` writer — one authoritative writer, per b326/b329).
- `src/styles/audit-overrides.css` — `.ss-row.is-locked .ss-label`, `.ss-locked-tag`. Tokens only, 14.5px (the b227 floor — my first draft at 13px was caught by the type guard).
- `src/save-migrations.js` — v5→v6 also sets `eat.enabled = true` and carries `foodSlot` → `eat.foodId`.
- `src/net/activity.js` — new `fightOf(body)`; `lastServerFight` module state; `fire()` widened to a 3rd arg; both `onReconcile` call sites carry the fight; exported on `HearthriseActivity`.
- `src/legacy.js` — new `applyCarriedFight(id,fight)`; `reconcileActivityPointer(a,fight)` applies it **only on a restart**; the `onReconcile` hook forwards it.
- `src/features/profile-launchpad.js` — the Resume action re-asks at CLICK time.
- `src/features/smoke-test.js` — 6 new guards (F7-1/2/3, F18-1/2/3/4).

**Intentionally untouched:** `src/core/auto-eat.js` (the decision was already right),
`combat-sim.js`, `accrue.js`, `snapshot()`/`NO_SYNC`, all SQL and the Edge payload.

### BLAST RADIUS
- `fire()` gained a 3rd parameter — additive; `onEnvelope`/`onOutcome` ignore it.
- `applied.reconciled` shape is UNCHANGED (the fight is passed BESIDE the pointer, never merged into it), so the b347 diagnostic assertions still hold.
- `reconcileActivityPointer`'s new parameter is optional; the gather/idle/artisan branches are byte-identical.
- CSS: two new selectors, no existing rule touched, no new colour.

### SAVE MIGRATION
No new persistent field and no schema bump. The v5→v6 change is to an EXISTING
migration and is guarded by the same `hadAutoEat` predicate, so a fresh save still
cannot enter it (asserted in F7-3). `autoActions` already rides the snapshot.

### MUTATION PROOF (each mutant RED, on its own guard, with the intended message)
| mutation | guard that died |
|---|---|
| Resume click-time guard reverted | F18-4 "pressing Resume STOPPED the fight" |
| `fight.monster!==id` neutered + carry apply removed | F18-2 "the dragon is on 520/520 instead of 5" |
| carry applied to a LIVE fight too | F18-3 "the dragon went back to 520" |
| `if(!ownsAutoEat())` → `if(false)` | F7-1 "the threshold slider is live without the trait" |
| migration's `{enabled:true}` removed | F7-3 "the trait was granted but auto-eat stayed off" |
| `fightOf`'s `hp > 0` guard removed | F18-1 "a zero-hp carry was accepted" |

### VISUAL
Settings › Gameplay screenshotted and READ at desktop 1280×900 and mobile-landscape
922×423, both branches (locked / owned). Locked reads as "not yours yet" with the
price, the shop and the alternative on one line; owned shows a real switch above the
slider. Console clean in every context.

### PERFORMANCE
Nothing per-tick. `fightOf` runs once per envelope; `applyCarriedFight` only on a
pointer restart. The Settings toggle repaints ONE hint node rather than re-rendering
the panel (a re-render would collapse every open section and lose scroll position).

### TECHNICAL DEBT
Paid down: the client now reads the fight carry the server has been maintaining
alone; `autoActions.eat.enabled` finally has a UI. Added: none.

### KNOWN LIMITATIONS
1. The carry is applied ONLY on a reconcile restart. A cold boot still resumes from
   the LOCAL save (which does hold `activeMonster`/`monsterHp` — verified), and the
   server's carry only corrects it on the first envelope. Cross-device mid-fight
   resume therefore costs one settle round trip. Correct, but not instant.
2. `fightOf` is wired to `set_activity` answers only. Wiring it to the plain
   `accrue` envelope in `src/net/accrue.js` would close (1) — deliberately NOT done
   here: that path owns the replacement gate and is outside this change's blast radius.
3. Settings still has no auto-eat FOOD picker; that lives on the combat screen and
   the inventory detail modal. Not regressed, not extended.

## 2026-08-16 — b355 — the invisible blueprint (Tyler, live, Kitchen room modal)

**Symptom.** "This doesn't tell me anywhere it requires a blueprint or how to get a blueprint."

**Root cause — structural, not copy.** The blueprint check was an inline loop over `ITEMS` *inside*
`upgradeRoom`, reachable only by ACTING. So no surface could state it — and worse, the view
DISAGREED with the authority: `roomDescriptor().next.affordable` looked only at gold/materials, so a
player holding the gold and the logs got a lit, PRIMARY Build button that then refused with a toast.

**The seam.** `window.roomRungItemGate(id, want)` in `legacy.js` — TOTAL (answers for any rung,
owned or not), returns `{id,name,need,have,ok,source}` or `null`. `upgradeRoom` now enforces with
the same function every view reads, so authority and view cannot drift. `source` comes from
`window.itemSourceLine` (b242), never from prose.

**Learning worth keeping.** The b242 reverse index did NOT index dungeon loot or the Quartermaster —
which is exactly why the old toast had to hardcode "they drop from dungeons". A requirement that can
only be discovered by failing is not a requirement, it is a trap; and hardcoded prose in a toast is
the tell that some seam is missing data. Both are fixed at the data layer now, so every dungeon-only
item (8 blueprints, farm deeds, the signature boss weapons) describes itself everywhere.

**Requirement classes are now three, deliberately.** (a) met cost and (b) short cost are the same
component in two states — correct. (c) ITEM GATE gets its OWN line, because rendering it as a third
cost chip ("0/1 Kitchen Blueprint II") reads as one more plank when it means "you cannot start".

**Handoff / open.** `farm-progression.js`'s Farmer's Deed card (House › Plot) is the one other
GATED-BY-ITEM surface. It is NOT invisible — it already prints "Have N Deeds · need M" at the
decision point — but it never says where deeds come from and it is hand-rolled rather than going
through the `gates` seam. Worth folding onto the seam when that card is next touched; not urgent.

## 2026-08-15 — b349 — 19% of all traffic was a question the client had no right to ask

Worktree `agent-aea11985dd254af77`, commit `ce9dc9c`. Suite **710/710** (baseline 707; +3), 0 runtime
errors, **four consecutive clean runs**, no `AWAY-16` flake. **Nine mutations, each RED on exactly its
target.** No version bump, nothing deployed. `src/core/**`, `src/data/**`, `supabase/functions/**`,
migrations, `hr_client_rpc_baseline` — all untouched. No grant changed.

**The lesson: A RATIO THAT IS AN EXACT INTEGER IS NOT A COINCIDENCE, IT IS AN ATTRIBUTION.** The
offender table looked like nine unrelated problems. It was two. `53` divides every non-`hr_server_now`
row exactly — 6 RPCs sharing `p_clan_id` → 318, 3 sharing `p_day_key` → 159, 2 sharing `p_slot` → 106,
1 alone → 53 — and the multiplier is the *count of `tests/rpc-resolution.targets.json` entries with
that parameter signature*. So 2,014 of the 5,217 are 53 CI runs of a deliberate, documented,
production-safe anon probe, and I changed nothing about it. The remaining 3,196 are one client bug.
**Arithmetic did the attribution that reading nine call sites would not have.**

**The bug was not "signed-out players".** That was my first hypothesis and it was wrong by an order of
magnitude. Driven in real Chromium with a VALID cached session and the wall open on `reason:'session'`,
`isSignedIn()` true: `hr_server_now` still went out anonymous. It is a **boot race that always loses** —
muster boots at DOMContentLoaded+420ms, auth.js cannot publish a session until a CDN `import()` of
supabase-js resolves, measured 94 / 159 / 358 / 1,040ms later across four runs *on localhost*. Every
player, every page load. **A hypothesis about who is affected is worth exactly one measurement.**

**The mechanism was one expression, copied six times:**
`'Authorization': 'Bearer ' + ((s && s.access_token) || c.anonKey)`. That fallback does not mean "call
this anonymously"; it means "send it without the standing to send it". Fixing it at the call site would
have been three lines and would have taught nothing.

**Fixing it exposed a second bug the first was hiding** — the same shape as b347's `fire('onEnvelope')`.
`hydratePledge` lost the identical race but *quietly*, because it had its own `isSignedIn()` check: at
boot it did nothing, and the probe sat un-run until the 60s tick — defeating the exact "settle before
the player's first click" promise its own comment makes. After the fix, boot sends BOTH RPCs,
authenticated, at +2.1s. **A guard that returns early is not the same as a guard that waits.**

**Design call I would defend: the predicate is INVERTED.** `ANON_CALLABLE` lists what may go out
without a session (one entry) rather than what may not (38). A new RPC is protected the day it is
written by nobody remembering anything, and the maintained list is the short one. The failure
directions are asymmetric and that is the argument: omitting an anon RPC breaks a visible feature in
one boot; omitting an authenticated RPC — the old shape — cost nothing visible for months.

**Two sources that cannot vouch for each other.** The client's `ANON_CALLABLE` is checked against
`tests/rpc-resolution.baseline.json`, which is CI-verified against the LIVE grants and maintained by a
different concern for a different reason. M4 and M5 redden it in opposite directions.

**Operational, and it cost me an hour: MY MUTATION HARNESS ATE MY UNCOMMITTED WORK.** `restore()` ran
`git checkout --` on three files *before* the first mutation, against an uncommitted tree. Recovered
from context, then committed BEFORE re-running. **A mutation harness that restores with git is only
safe against a committed baseline — commit first, always.** (Second gotcha: the worktree is CRLF and
the anchors were LF, so every anchor missed until the harness normalised.)

**Not mine, captured as asked:** the Edge payload guard has been RED since partway through this
session — deployed `hr-accrue` reports `a2a42250dd81e795…`, this repo packs `2f6334133c627f81…`. It was
GREEN on my first run and RED on every run after, with no change from me; my diff touches no
`src/core`, `src/data` or `supabase/functions`. Another agent deployed. Someone owns that redeploy.

## 2026-08-15 — b347 — the seam, and the record that had two writers

Branch `worktree-agent-aa3e8484ab2c37486`, commit `b0b7ac4`. Suite **702/702** (baseline 692; +10),
0 runtime errors, 0 console errors, four consecutive full runs after the last code change. **Thirteen
mutations, each RED on exactly its target.** `AWAY-1 PARITY` never moved. No version bump, nothing
deployed. `src/core/**`, `supabase/functions/**`, `src/data/**`, `docs/design/*.md` untouched.

**The lesson, stated once: A DIAGNOSTIC THAT REPORTS AN INTENTION AS AN OUTCOME IS AN ASSERTION THAT
ASSERTS NOTHING, WEARING A DIFFERENT HAT — and it is worse, because it is what an incident gets read
from.** Two instances, one hour apart, both found by driving a real gesture rather than by reading:

1. `getActivityState().applied.envelope` was set to `true` immediately after `fire('onEnvelope')`. It
   meant "a hook was called". It read as "the envelope was applied". Measured in real Chromium on a
   switch where the replacement gate had refused and NOTHING was written: `envelope: true`, gold
   unmoved, no receipt. `fire` now returns the hook's value and the field is `!!wrote`.
2. Which immediately exposed the second: legacy's hook was `function(res){ applyServerEnvelope(...); }`
   — no `return`. So the honest field reported `false` on a switch that had genuinely paid 512 gold.
   The first bug had been *hiding* the second.

**The same family, one layer out, in my own test.** ACT-6 ("the away death branch declares nothing")
first drove `window.simulateAwayCombat()` — which is what the b341 death test does — and went RED
with a captured stack showing `onDeath → stopCombat → declareActivity`. Not a bug in the seam:
`ctx.away` is `inOfflineReplay()`, the b227 latch, and **the latch is set by `processOffline`, not by
the simulation.** Called directly the sim runs the LIVE death branch, so my assertion was grading the
wrong half of an `if`. Generalise: *when a test asserts that a branch does NOT do something, first
prove the fixture reaches that branch.* And the control is the whole test — "zero calls" passes
trivially against a dead spy, so ACT-6 requires the same spy to record exactly one live stop first.
Mutation M12 (delete the declare from `stopCombat`) reddens ACT-6 as well as ACT-1, which is that
control doing its job.

**The design call I would defend: one applier for two verbs.** The spec's warning was "route
`collected` through the SAME renderer the away card uses, not through a second one written for this
call". Obeying that literally was impossible — `applyEnvelope` demands `accrued:true` and an `away`
block, which a `set_activity` answer has neither of. So the *shared part* was factored out
(`applyEnvelopeState`, and `summaryFromAway` was already shared) and legacy grew ONE
`applyServerEnvelope(res,{intent})` where the b337 hook body used to be. Two verbs, one idea of what
a server answer means. Adapting the body into a fake `accrued:true` envelope would have been three
lines and a lie in the shape.

**And the one the spec did not mention.** `applyRecord` fails closed on `ok !== true`, so a
`stage:'switch'` refusal — which DID collect, and therefore DID move `accrued_to` — would have left
the record stale by exactly the window that was just paid. `applyIntentEnvelope` returns its
CONSTRUCTED envelope and legacy hands that to `applyRecord`, so a refusal's state reaches the record
without `decodeRecord` learning to trust `ok:false`.

**Part 2 is four lines of guard and a page of reasoning, and the reasoning is the deliverable.**
`offlineBudget` is the only entry on `SERVER_OF_RECORD` and it had two live client writers after b340
moved it — `saveLocal` advancing it to `lastSeen` on every autosave, and the cloud overlay
re-stamping it to `cloudAt` **three lines after stripping it out of that same snapshot**. The header
of `record.js` said "there is no third writer and no fallback"; that was true of `record.js` and
false of the game. What makes it not recur is that the rule is now *askable* (`mayClientWrite`, one
implementation, switch from accrue.js and field list from record.js so neither vouches for the
other's absence, failing CLOSED) and *checkable* (`fingerprint` + `_record.stamp`, so `recordValue`
compares what is there against what it saw arrive). Prevention alone would have left the accessor
still able to lie the day a fifth writer appears for gold.

**Both R-tests mutate the CALLER, which is the b339 condition.** B347-R1 drives the real
`window.saveLocal()` with `document.hidden` forced false — without that force the line never runs in
the harness and the test would pass with the fix reverted, deleted, or replaced by anything at all.
B347-R2 drives `auth.js`'s own `applyCloudOverlay`, which now contains the whole cloud→G seam so that
`pullAndMaybeRestore` (unreachable without a live session) holds no blob→G statement of its own. Both
carry a switch-OFF **control**: a "fix" that freezes the watermark unconditionally breaks a shipping
game to protect a field nothing owns yet.

**Not mine, captured as asked:** `AWAY-16` went red ONCE, alongside mutation M1, and did not recur in
five further M1 runs or eight clean runs. M1 restores the pre-b347 line, which is behaviourally
identical to the shipped one whenever the switch is off — and AWAY-16 runs with it off, so M1 cannot
be the cause. It runs two 8-hour gather nights against the wall clock and compares action counts, so
a tick boundary between the two changes the pile: the same shape as the known `b227 blessing` flake.
Someone should pin its clock.

**Operational note for the next agent:** the session scratchpad is SHARED between concurrently
running agents. A file I wrote as `mutate.mjs` was overwritten mid-session by another agent's harness
of the same name, pointing at a different worktree. Nothing crossed into my files (git status stayed
exactly my seven), but a long background job reading a generically-named scratchpad script can be
swapped under it. Use a name nobody else would pick.
## 2026-08-15 — b348 — Xarn's five, and the runner that could not fail

Branch `agent-a597c79506d8d0445`. Suite **696/696** (baseline 692; +4), 0 runtime errors, 0 console
errors, five consecutive full runs. **Seventeen mutations, each RED on exactly one test.** No version
bump, nothing deployed, nothing applied. Labelled b348 — b347 is the merged away-buff work.

**THE LESSON, AND IT IS ABOUT MY OWN TOOLING: A TEST RUNNER CAN BE THE THING THAT ASSERTS NOTHING.**
`tryRun` is `try { fn(); return pass(name); } catch {…}`. Hand it an `async` body and it receives a
PROMISE — nothing throws synchronously, the catch is unreachable, and PASS is returned before one
assertion executes. I wrote two of those. **Seven mutations, including restoring the exact bug the
tests existed for, all came back GREEN.** Reading them would never have found it. This is b347's
lying-guard family one layer DOWN: not a wrong assertion, a runner that never reaches an assertion.
`tryRun` now fails loudly on a thenable return, naming `tryRunAsync`. **Generalise: when a whole
batch of mutations comes back green, suspect the harness before you congratulate the code.**

**The bug under Xarn's bug was structural, exactly as the brief guessed.** Two recipe authorities: the
generated curve in `gear-tiers.js`, and hand-authored rows in `recipes.js` spread FIRST so they win.
Five of those rows share an ID with their generated twin, so `mergeGenerated` drops the generated
recipe by id and the hand-authored `req` replaces the curve **leaving no trace at all**. Measured
across 22 lanes: **16 rungs off the curve, 3 lanes disordered** — platebody INVERTED (steel 60 >
mithril 55, Xarn's exact case), helm and belt TIED. I moved five values onto the curve and left the
other eleven, because they are ORDERED and retuning them is balance churn with no defect behind it.

**The guard's shape is the part I would defend.** Rebuilding the lanes from item-id patterns would
carry a SECOND copy of the id scheme (plate is `mat.id + '_' + slot.key`; leather/cloth are
`tierId + '_' + slot.slot`) — the same two-authority bug one layer up. So the generator PUBLISHES
`GEAR_LADDERS`, and the guard grades the live merged table against it. It asserts **monotonicity, not
equality to the curve**: a deliberate deviation that keeps the ladder ordered stays legal, because
order is the property the player actually experiences. And it looks rungs up by **OUTPUT**, so
`tailor_leather_boots` beating `craft_leather_boots` is still seen.

**Report #2 was a stylesheet eating a fact, and the archaeology matters.**
`#panel-combat .csb-btn small { display:none }` — comment: *"hide ATTACK/STRENGTH/DEFENSE labels"* —
landed in **b110**, when that font was 10px and the block had no room. Then b227 raised the type floor
to 14.5px (the density argument expired) and **b329 put the per-style SWING TIME inside the same
`<small>`** — the number that answered Xarn's PREVIOUS report, invisible on his phone from the day it
shipped. Measured at 922×423: computed `display:none`, innerText carrying neither fact. And on mobile
`.csb-meta` is hidden too, so there was **no surface at all** stating the XP route. Fixed by splitting
the two facts into `.csb-trains` / `.csb-swing` so a future density pass can drop the speed and never
the route. **Generalise: when you add a fact to an existing element, check what already governs it.**

**Two guards, deliberately, for one bug.** An in-page test cannot force a media query, so it walks the
**CSSOM** (rules inside `@media` included) and fails on any rule hiding the label — it grades the rule
wherever it sleeps. The landscape guard then proves the RESULT at 820×360, because a future density
pass could hide it by a mechanism no rule-scan would name (a zero height, a clipped parent). Its first
run failed for the wrong reason and that was worth more than a pass: the picker was not laid out
because the seeded save is mid-fight and `combat-mobile-tabs.js` steers a live fight to the Arena
until the player chooses. Writing `dataset.mobileSub` is undone within 1.5s; **tapping** the tab sets
`_playerChose` and sticks. The guard now taps, and reports "not laid out" as a DISTINCT failure from
"hides its label", so the next reader is not sent after the wrong thing.

**Report #3 had two causes and only fixing both makes the purchase visible.** The grid sized itself
`max(88, ceil(items/11)*11)` — item count, and the `/11` did not even align to a row because
`.invc-grid` is `repeat(auto-fill, minmax(72px,1fr))`. AND `_renderInvSummary()` overwrote the whole
`.invc-space` node on every tab entry, so the one label stating capacity survived ~50ms and was
replaced by "16 items · 63 gp". Measured before: 88 tiles at cap 100, **88 at cap 160 after paying 45
gems**, 88 at cap 200. After: 100/160/200. **Perf is bounded and measured** — an empty tile costs
~0.006ms, so the grid draws capacity up to a 600 ceiling (~18ms, plateaus there) and states the
surplus as one chip; gold slots self-limit at 1.32× a buy but GEM slots are flat, so capacity has no
upper bound and neither would the DOM.

**A mutation caught my filtered-view assertion being satisfiable by the bug.** I asserted
`filtered.total < bankCap()`. Free space is `cap − used`, so a lane holding fewer items than the bag
lands under the cap **even when it IS deriving from capacity** — the mutation stayed green. Rewritten
as an equality against the container fill, it goes red at "155 tiles for 1 matches (cap 160)".
**A `<` on a derived quantity is usually a `=` you have not worked out yet.**

**Report #4's data half is the same one-authority story.** The six classic hand-authored plate pieces
carry NO `reqSkill`/`reqLv` at all — their gate comes from `tier` through `gearWieldReq`. So
`openInvDetail`'s `if(it.reqSkill && it.reqLv)` line **existed and printed nothing for exactly the gear
a mid-game player is deciding about**. Every surface now asks `gearWieldReq`, the pair `equipItem()`
enforces and the b341 shop row already asked.

**Found in passing, not fixed:** on the generated ladder a tier's gear unlocks BELOW the bar it is
made from — bronze gauntlets 2 / boots 3 / belt 4 / helm 6 against `smelt_bronze` at **8**; mithril
gauntlets 46 through body 55 against `smelt_mithril` at **55**. Pre-existing, systemic, and a
MATERIAL_TIERS design call rather than a bug fix. And `AWAY-16` is **flaky** — twice in ~20 runs under
mutations that cannot touch it.

**Edge payload hash moved; catalogue regenerated (5 `hr_activities` rows, nothing else) — REDEPLOY
AND RE-APPLY NEEDED, NEITHER PERFORMED.**

## 2026-08-15 — b347 — the loop that paid a buff all night and spent none of it

Branch `worktree-agent-a454de83fe91b6768`, with `agent-a06ecbcee310aa2c7` merged in. Suite
**692/692**, 0 runtime errors, 0 console errors, four consecutive full runs. Seven mutations, each
RED on exactly one test. No version bump, nothing deployed.

**The lesson, stated once: a RULE THAT LIVES IN A TABLE REACHES EVERY CONSUMER, AND NOT EVERY
CONSUMER IS READY FOR IT.** `AWAY_SCOPE` was built precisely so the away/active split could not be
a code path — that was the right call and it is why the b326 exploit stayed closed. But flipping
`buff: false → true` opened the channel for three callers simultaneously, and only one of them owned
a clock. The table made the payout universal and could not make the DRAIN universal, because
draining needs a timeline and a timeline is a property of the caller. **When a scope table gains a
member whose rule has two halves, audit every consumer for the half the table cannot express.**

**Measured before/after**, 8h away, woodcutting Normal Tree, one 10-minute consumable eaten on the
way out: `gather_speed +4%` bought **250 extra actions** (6,250 vs a 6,000 control) and drained
**0 of 600,000 ms**; `all_xp +5%` bought **+20.0% XP**. After: **+5 actions**, **+0.417% XP**, buff
spent to zero and pruned. 50× and 48× overpay. **`AWAY-1 PARITY` and `AWAY-5` pass with every bit
of that present** — the combat path was genuinely correct, which is exactly what made the gap
invisible.

**The shape I did NOT invent.** `simulateSpan` asks "is a buff alive?" once per swing, which works
because combat's tick length is fixed. Copying that here would have been wrong: `gather_speed`
changes THE INTERVAL, the number the tick count is derived from. So `replayAwaySpan` uses core's
other established shape — `utcDaySegments` — splitting the span at boundaries and running each slice
at its own rate, carrying the sub-tick remainder across exactly as the UTC-midnight split does. With
no buff held there is ONE slice and the arithmetic is identical to the flat loop, which is what let
every pre-existing away test stay honest rather than be re-baselined. Two boundary sources, one
mechanism.

**A mutation caught a lying guard of MINE, and that is the part worth remembering.** I asserted
`buffsPaused === false` on the expiring-buff scenario. Mutation (iv) — restore the old
`G.buffs.some(alive)` expression — came back **GREEN**: the buff is pruned during the replay, so the
old expression is coincidentally false by summary time. The two expressions differ ONLY when a buff
outlives the absence. **An assertion placed on the wrong fixture is indistinguishable from a passing
one, and only mutation tells you which you wrote.** Four lying guards were found on this repo in a
day; this would have been the fifth, and it would have been mine.

**Termination is a design property, not an accident.** Each pass either consumes the rest of the
span or drains the soonest buff to exactly zero, so the pass count is bounded by the queue. The
64-slice budget exists for the one shape that breaks that — core present but `advanceBuffClock`
missing — and it **flattens to the old behaviour rather than abandoning the night.** `while(guard++
< N)` would have exited with `remaining` unspent, i.e. the player silently losing their absence,
which is the failure mode of every away bug in this file's history. Mutation (vii) demonstrated it
live: with every boundary forced to 0, the budget held and the night still paid.

## 2026-08-15 — b345 — the break that never broke, and two more surfaces that argued with the engine

Branch `worktree-agent-a7cbb539ab26abecb`. Suite **687/687** (baseline 684; +3), 0 runtime errors,
0 console errors, four consecutive full runs. Twelve mutations, each RED on exactly one test with
every other test green. No version bump, nothing deployed.

**The brief's diagnosis was right about the symptom and wrong about the cause, and the difference
mattered.** It said `legacy.js:1342` "KNOWS the run stopped and drops that fact on the floor."
Measured: line 1342 knew nothing. `if(typeof hasInputs==='function' && !hasInputs(rec)) break;` names
a function declared inside the IIFE at ~10670 and never published, so the free identifier resolved
against the global object, the `typeof` was false, and the break **never executed once in its life**.
7,500 `doArtisanAction` calls into a bag empty since call 9 (11,250 at the 12h cap). Had I only added
fields to the summary I would have shipped an honest receipt attached to a loop still burning 11,241
no-op calls.

**And the trap under that.** The obvious repair — make the break work — DELETES player-facing
behaviour. The one honest line the player currently gets ("Out of Raw Shrimp — cooking stopped", plus
the activity actually stopping) is fired by `doArtisanAction`'s own refusal branch, i.e. by the extra
call the broken loop kept making. Proved before believing it: publishing a global `hasInputs` left
`G.activeSkill` stuck on `'cooking'` and the toast gone. So the loop now decides to stop and then
asks the refusal branch to do its job ONCE, rather than growing a second copy of stop-and-say-why.
**Generalise: when you repair a path that never ran, first find out what the broken path was
incidentally doing.**

**Design call I would defend:** death was FOLDED INTO the new `stoppedBy` seam rather than left
beside it. `died`/`diedAfterMs`/`diedTo` are untouched (three surfaces read them, and death owns
richer copy), but a death also reports as `stoppedBy:'death'` — so a renderer asks ONE question
("did the run end before the absence did, and what ended it?") and a future reason (a full bank, a
despawn) is a new VALUE plus a copy row, not a new field and a new branch. That is `AWAY_SCOPE`'s
lesson applied one layer out. `paidMs` is set on EVERY receipt, and the renderers key on the stated
`stoppedBy` — never on `paidMs < awayMs`, which tick-flooring makes true on an ordinary night.

**The thing the browser caught that reading could not.** With the stop line added, the card read
"Cooking ran out of Raw Shrimp 30s in — the remaining 11h 59m paid nothing." immediately above
"Capped at your 12h away max — upgrades raise this." A true sentence standing where a cause belongs,
selling an upgrade that would have bought that player nothing. Both the card and the toast now
suppress the cap line when the run stopped early — and a capped night that ran the whole way keeps
it, asserted both ways so the fix cannot over-correct.

**My own tests were flaky and I found it by mutating.** `power-budget.js` re-installs itself as the
outermost `window.getBonus` on a permanent 1-second interval, so an async test's substituted getBonus
is a different stack after a second (measured: an override reading 3.03 came back 0.28). And
`offlineIntervalMs()` resolves the CURRENTLY ACTIVE action, so reading it after a run that stopped
the activity falls back to a stale `G.skillMs` (3,763 vs the 3,840 the run used). Both fixed by
removing the moving part — claiming `__hrPowerBudget` and pinning the speed keys, capturing the
interval before the run — never by a tolerance. A tolerance on a span accepts a mis-measured span,
which is the whole bug.

**A false-positive mutation, worth more than the true ones.** `M7` (revert `activities-grid.js`'s XP
expression) went RED twice before the pinning and GREEN after — because the reds were the getBonus
instability, not the mutation. The twin is a DEAD renderer: legacy block 27 assigns
`window.renderSkillDetail` last, so reverting the ESM copy changes nothing a player sees. A twin no
test can reach is a twin that drifts, so it now publishes `__tileForGather`/`__tileForArtisan` (the
`__awayCardHtml` pattern) and the suite grades it directly. **Mutation-prove in both directions: a
red that goes away when you stabilise the fixture was never proving your fix.**

**Handed off, not fixed:** `actionRate()` omits the gathering tool's `toolXpB` (which
`doSkillAction` applies before `addXp`), so every xp/hr readout understates a tooled gatherer by up
to 14%; and it omits artisan tool speed, which `activityIntervalMs()` applies. Both live in
`src/core/pacing.js`, shared with the accrual payload — a coordination point, not a drive-by. Neither
is a live/away divergence and the server calls neither today.
## 2026-08-15 — the away buff rule: paying and spending are ONE rule

Branch `worktree-agent-a06ecbcee310aa2c7` · smoke **685/685**, 0 runtime errors, four consecutive runs.

`AWAY_SCOPE.buff` false -> **true**; `blessing` stays false. The scope table's line was never
timed-vs-permanent — it is **server-wide vs personal**, and `clan` already sitting on the permanent
channel was that same call, half-made.

**The measurement that framed the job.** Before: an 8h away night holding a 10-minute +100%
drop_rate buff paid **0 of 12,000 ticks**, and the buff still read 600,000ms afterwards — neither
paid nor drained. After: **250 of 12,000 ticks** (600,000ms exactly), expired and pruned mid-night.
And the half that makes it honest: restoring the freeze while leaving the payout open pays the
**whole** 3,600,000ms absence out of a 300,000ms consumable — a **12x mint**, strictly worse than the
exploit b326 closed. Pay and drain are not two features; they are one rule with two halves.

**Where the clock lives, and why there.** `src/core/combat-sim.js simulateSpan`, per tick — the only
away caller that owns a TIMELINE (it already segments the absence by UTC day for the Boss of the
Day). Nothing was plumbed to make the payout follow: `ctx.bonus` is the client getBonus chain, whose
buff term reads the same `G.buffs` the clock drains. One identity, not two copies reconciled by a
guard — the property `unifyObject` buys for the data layer, applied to time.

**The gap I could not close, stated rather than shipped quietly.** `AWAY_SCOPE` is a TABLE, so it
opens for every away caller at once, and legacy's gather/artisan replay is a flat single-rate loop
(`ticks = floor(spanMs / offlineIntervalMs())`, interval derived once) with no clock inside it — it
pays a buff all night and drains none. Measured ceiling with the shipped catalogue: **+4% speed,
+5% XP**. The fix is a legacy split at the buff-expiry boundary and I do not hold that file. Logged
as a BLOCKER in CONFLICTS.md and written into the foot of `src/core/away.js`, so the next reader
finds it at the table rather than in a document nobody opens.

**Two lessons worth more than the fix.**
1. *A test can pass while asserting nothing, and the giveaway is a mutation that stays GREEN.* My
   first aliasing guard swapped `state.buffs` for a new array mid-span. It could not fail:
   `filter()`/`slice()` share the ELEMENT objects, so a stale array reference drains the live buffs
   anyway. The case that distinguishes the implementations is a buff **appearing** in a queue that
   was empty at span start. Rewritten, the mutation went red at `expected 600000, got 0`.
2. *Fixing the vacuous test exposed a real bug.* Re-reading the queue after the tick — which looks
   equivalent — charged a buff added during that tick for an interval it was never alive for
   (597,600 vs 600,000), because `fx.onSwing` runs inside `simulateTick`. Read once, before the
   tick; charge and drain that one.

**Balance, measured, nothing retuned.** Shipped buff foods are magnitude 1–5 for 2–20 minutes.
Against a 12h cap the longest covers **2.78%** of the night, so a full 12h absence gains **+0.11% to
+0.15%** total output — sub-noise. The ceiling is a fully-covered short absence: 20 minutes with
every stackable combat buff held is **+5.2% XP**. Away crit with `damage_crit` food: **7.67% ->
11.25% effective for the buffed window**, **+1.7% crits** over a full night. The `CHANNEL.CRIT`
comment claiming crit is "gear-sourced by construction when away" was made false by this and is
rewritten in the same commit.

**Perf.** 12h span, 18,000 ticks, median of 7: 2.1ms with no queue, 2.9ms with one. Under 1ms per
replay, and the rig has no fx, so well under 1% of a real catch-up.

**Save.** `G.buffs` is not in `NO_SYNC`, so the drained queue persists by default. Verified through
the real path: a 15-min buff expired and was pruned, a 2h buff came out at exactly 3,600,000ms after
a 1h night, and both `saveLocal` and `HearthriseEvents.snapshot` carried the drained values.

Edge payload hash moved `65f0e8ed297f71b5` -> `95d8adf9c138425b` — **redeploy needed, not performed**.

## 2026-08-14 — b342 — the Field Licence had a rule, honesty copy, and NO SURFACES

Branch `worktree-agent-ae97e9393a06e3ca9` · commit `1a4eeb8` · smoke **675/675**, 0 runtime errors.

**The finding under the five findings.** b341's guard asserted `G._awayLicence` EXISTS. It does. The
away card that was supposed to read it was never built, and the assertion could not tell. That is
this repo's "passes while asserting nothing" family one layer out: it graded DATA where the contract
was EXPERIENCE. Every b342 test reads a rendered surface — `.hd-awayband` inside `#hd-root`,
`#ab-meta`'s text, `.botd-away`'s classList, a click on `.ce-next`, `#welcome-rows` — and not one of
them is satisfied by a field being present in G.

**The receipt is the seam.** A declined night now writes `lastOfflineSummary` (every gain an explicit
0, `licence.declined` stated) instead of only the `_`-prefixed scratch field, so it travels the paths
that already exist: Home card, welcome-back modal, dashboard line. One receipt per absence, whatever
happened in it. Verified: survives save/load, present in the local save, **absent from the cloud
snapshot** (`NO_SYNC` untouched).

**Two things the browser caught that reading could not.**
1. `.botd-away` is a flex row with a `::before` rule, so an unwrapped `<b>41 / 100</b>` became a
   second COLUMN and the sentence broke mid-clause. Wrapped in one `<span>`.
2. Both boss cards only fully re-render on a UTC day rollover — the 1s tick otherwise just rewrites
   the countdown. State-dependent copy would have gone stale until midnight. The tick now watches the
   verdict, and the cache is written by `awayLine()` (the one place that puts it in the DOM), not by
   the tick. A cache of what something ELSE did is the rewire-walker shape b341 retired.

**Measured, adjacent, and someone should decide on it:** whether the welcome-back modal appears at
all is a RACE. Both modals gate on `Date.now() - G.lastSeen`, and `chronicle.js reconcile()` →
`persist()` → `saveLocal()` stamps `lastSeen = now` at ~315ms — before the 1500ms boot timer reads
it. A seeding or newly-levelled account never sees the modal; a quiet established one does. I fixed
the modal's CONTENT, not its trigger: making a currently-intermittent modal reliable is a design
call, and there are still TWO welcome modals (b341 already flagged that the v2 block's "suppression"
suppresses nothing).

**Handoff — the licence gate is still client-only.** `legacy.js:1205` claims "The authority is
hr-accrue, which asks the same fieldLicence() against server-known `stats.kills`". There is no
`licence` anywhere in `supabase/functions/hr-accrue/**`, and `summaryFromAway()` carries no licence
field. `isServerAccrualEnabled()` is off by default, so the client path is what the beta runs and
this is correct today — and wrong the moment the switch flips: under server accrual a declined night
would go silent again. Spec §3.2 / §11 owns it.

## 2026-08-14 — b342 P0 — the companion proc hooks fired TWICE per trigger (measured, fixed)

Branch `worktree-agent-a45c8f05da721f460`. Suite **670/670** (baseline 668; +2), 0 runtime errors,
0 console errors. No version bump, nothing deployed.

**The suspicion reproduced.** `rollProc` existed in `src/legacy.js` (block 31) *and* in
`src/features/companions.js`, and BOTH files wrapped `window.killMonster`, `window.combatTick` and
`window.addItem`. Each wrapper calls the next, so one trigger ran two rolls. This is the b228 bug
one layer up: b228 deleted the duplicated `getBonus` wrapper and left the proc hooks standing.

**Measured, not inferred** — real client, headless Chromium, real `index.html`, proc chance forced
to 1 and the payout marked at 1e7 so no ordinary kill reward could be confused with it:

| trigger | proc applications | toasts | companion XP (want 0.5) |
|---|---|---|---|
| `killMonster()` | **2** | 2 | **1.0** |
| `combatTick()` | **2** | 2 | — |
| `addItem()` gather | **2** | 2 | — |
| `addItem()` cook | **2** | 2 | **1.0** |

After the fix: 1 / 1 / 0.5 across the board. A Raccoon advertising "20% on kill" really fired at
1 − 0.8² = **36%**. Every proc pet paid ~double its declared rate against a power budget that had
never been told — and `HearthrisePetSession`, which only the ESM copy reports to, showed the player
**exactly half** of what their pet was really paying. Block 31 also ran a 250ms interval that fired
a THIRD gather proc each time `G.skillProgress` crossed 0.99.

**The same removal's other half.** legacy.js block 35 duplicated the acquisition hooks too:
- `killMonster` → two independent drop rolls per kill (Wolf Pup's 1% was really 1.99%). The legacy
  copy rolled on `Math.random()`; companions.js deliberately rolls on the **seeded** core stream so
  an away kill stays replayable — so deleting it *paid down* one unseeded roll on the away path.
- `invItemTap` → **measured: one Dragon Egg tap raised TWO `confirm()` prompts.** Now 1.
- `harvestPlot` → **measured: `G.stats.cropsHarvested` moved by 2 per harvest.** The Bunny quest
  ("harvest 100") completed at 50 and the weekly `wk_harvest` ("Harvest 120 crops") at 60. Now 1.

**Kept:** block 35's shop-row injection, `_buyCompanion` and `parseSource` — no ESM equivalent.

**Mutation proof.** `git checkout HEAD -- src/legacy.js` (the exact bug, new tests kept) →
**668/670, the two new tests RED**, every other test green. Restored → **670/670**.

**Standing debt, NOT fixed here (one line, different concern):** `src/features/companions.js:205`
still rolls procs on `Math.random()`. `COMBAT_FX.killMonster` resolves through the wrapper chain
(legacy.js:3020–3028, bare identifiers on purpose), so an **away** kill fires proc rolls outside the
seeded stream — the one remaining unseeded roll on a path whose contract is byte-identical replay.
It is also why `AWAY-1 PARITY` passes by luck: its rig never resets `G.companions`, and only a
`kill`-trigger pet would make live and away gold diverge. The server's `hr-accrue` deliberately has
no `killMonster` fx at all, so it models no companion proc — documented in `accrual.js:284–302`.

## 2026-08-14 - b340 - getting the client off two tables it should never have been touching

Branch `worktree-agent-a9521184e802dbc3f`. Suite **645/645** (baseline 640; +5), 0 runtime errors,
0 console errors. `leaderboard-lockdown-guard` clean with 5/5 mutations RED; `market-offers-guard`
clean; `schema-drift` OK; `rpc-resolution` 41/41. No version bump. **Nothing applied.**

**The finding worth keeping** is in DISCOVERIES: `information_schema` omits materialized views, so
my own grant check on `leaderboard_ranked` was an always-null probe (#14). It was caught because the
mutation harness asserts WHICH assertion fires, not just that the apply was refused - a mutation
proof that only checks "it was refused" scores an always-null probe as a pass.

**Second finding, cheaper but real:** the handoff's market-v2 blocker list was a list of LINE
NUMBERS (`73,93,107,120`), and a line-number list cannot describe `collectSales`, which reads a
COLUMN market-v2 deletes. Closing the four named writes and stopping would have shipped a
minute-by-minute silent 400. When a blocker is recorded as coordinates, re-derive it from the schema
diff before believing the list is complete.

**Design calls I made and would defend:**
- ONE home for "does this RPC exist yet" (`src/net/server-rpc.js`, a classic script because its two
  consumers sit on opposite sides of the module boundary). leaderboards.js keeps its copy - no churn
  - but a suite test now requires the two copies to AGREE across nine status/body shapes. Five copies
  of FNV-1a cost this project five builds of deleted content; two copies pinned to each other cost
  nothing.
- A refusal is never an absence. Only 404/PGRST202/42883/42P01 fall back; 401/403/429/5xx surface.
  A fallback on a bad day reopens exactly the write the migration exists to close, at exactly the
  wrong moment.
- `clans.js` stopped owning a second leaderboard transport. `leaderboards.js` has owned that screen
  since b222; the override now calls its `fetchBoard`. It reads all THREE stat boards rather than
  padding two columns with zeroes, because the fallback renderer prints Lv/CL/gold on every row and
  a zero there is fabricated data about another player.
- `placeOffer` deliberately still writes `market_buy_offers` directly. That table got the full
  stamping/immutability/cap treatment in the APPLIED 2026-08-12 migration and market-v2 does not
  touch it; routing it through an RPC would invent a third market authority model for nothing.

**Mutation-proven RED, each named:** M1 createListing POSTs the table (caller), M2 listClans GETs
clan_leaderboard (caller), M3 NetClient.leaderboard reads the view (caller), M4 collectSales polls
regardless of schema (caller), M5 isMissingRpc reads 401 as absent. Four of the five are on the
SHIPPING METHOD, not on a helper - b339's lesson.

**Handed off:** market-v2 is unblocked on the client-write precondition ONLY; `player_inventory` is
still empty and the gold/inventory rewire is still open. F5's migration must not be applied until
b340 is deployed.

---

## 2026-08-14 · b339 — clearing Security's six conditions, and a guard that asserted nothing INSIDE the guard about guards

Branch `worktree-agent-accebe93e640a7e76`. Suite **640/640**, 0 runtime errors (baseline 632; +8
tests). `character-bootstrap-guard --selftest`: 18/18 mutations caught, 3 of them new. No version
bump. **The migration was EDITED, NOT APPLIED.**

**The finding worth keeping.** §5(K) of `2026-08-14-character-bootstrap.sql` counted callers of
`hr_create_character` through `pg_depend`. **A PL/pgSQL body is an opaque string to the dependency
tracker — a function->function call creates no edge.** Measured: `pg_depend` callers of `hr_rate_ok`
= 0, text-scan callers = 6. So the assertion returned 0 on every database that will ever exist,
including the day the non-VOLATILE caller it was written to catch arrives. That guard existed
*because of* the A11 outage, which existed because a volatility claim was made about a call tree
nobody had scanned. Instance #13.

**What I did differently from "swap pg_depend for prosrc".** A prosrc scan is just as unfalsifiable
if nothing proves it can see anything, so the replacement PLANTS a STABLE function that calls the
target, requires the scan to find it by name, drops it, and only then believes the scan's zero. And
the scan is ONE query text `execute`d twice — control and assertion — so blinding the assertion
blinds its own proof. That is the b332 pack-edge lesson (a property defended by two call sites
agreeing is defended by nobody) applied to an assertion instead of a build.

**The mutation that SLIPPED, and why it is the most useful result of the session.** I wrote a test
proving `accrue.js` resolves the active character slot, and separately took `slot: 0` out of
`auth.js`. Then I ran the mutation — put `slot: 0` back in `auth.js` — and the suite stayed 639/639
GREEN. The test configured the module itself, so it could never see the wiring. That is the "proof
of the ADJACENT thing" family from b332, and I only found it because I mutation-tested a fix I was
already confident in. The fix: `enableLiveSync`'s two inline object literals (unreachable without a
live session) became `buildIntentWiring`/`wireServerIntents`, driven by the suite with spy modules.
**Generalise: if a test does its own setup of the thing under test, it is testing the module, not
the integration. Mutate the CALLER, not just the callee.**

**A side effect I nearly shipped.** Stamping the away watermarks inside `setServerAccrualEnabled`
(so flipping the switch back OFF cannot re-pay a span the server already paid) meant the SMOKE SUITE
flips it four times against the live `G` — so a player running the suite in-game would lose their
banked rested charges to a test. Fixed by save/restoring in the two switch-only tests and by only
stamping on an actual CHANGE. Worth remembering: a function that becomes stateful is a function
every existing caller now has a new relationship with, tests included.

**Known-flaky, NOT mine:** `b227: OFFLINE output is byte-identical with and without an active
blessing` failed once in ~13 runs (11390 vs 11415 XP) and passed every other time, including all
nine mutation runs. It re-runs a 3h absence twice against the wall clock, so crossing a tick
boundary between the two runs changes the pile. It runs long before anything b339 touches. Someone
should pin its clock.


## 2026-08-12 · Making `hr-accrue` deployable — the `?v=` strip, and a five-build drift

Branch `fix/edge-payload-strip-query`. 597/598 (the one red is the pre-existing, someone else's
`b222 SEAM 1: goldFind`). **No version bump — Tyler ships.** New payload
`752c6a7a83cd49e70b31fc91a5c68a42b1a978c4c77dc35476d2207dcf8da381`, 22 files, 230,560 bytes.

**The decision I want to be able to defend later.** `pack-edge`'s header spent forty lines
defending "the vendored files are byte-identical to the repo", and it was defending a real thing.
I gave it up, and I want the reasoning on the record rather than the outcome: byte-identity was
always the MEANS; the END was "the server runs exactly the rules the client does". A payload the
hosted bundler rejects runs no rules at all, so the means had to yield. What I refused to do was
replace it with *nothing*: the invariant is now

    vendored payload bytes === stripVersionQueries(repo bytes)

— identity after ONE named, total, mechanical transform, asserted by `--check` against the raw disk
bytes (not against a re-run of the transform under test, which is the S10 trap this file already
carries a scar from).

**Why the strip is unconditional and not a flag.** Three options: flag, default-on flag, only
behaviour. The brief called a must-remember flag the weakest and I agree, but the decisive argument
is stronger than "people forget": if `pack()` accepts an option that changes the payload, then the
smoke suite's hash guard and the hand-run deploy agree only because two call sites pass the same
argument *today*. Remove the parameter and they agree **by construction**. And the failure mode of
disagreement is nasty — a permanent hash mismatch whose obvious "fix" is to loosen the comparison,
which converts the only deployed-bytes-equal-reviewed-bytes check in the program into decoration.

**Two guards, both mutation-proven RED before I trusted either.**
1. `pack()` fails if any relative specifier survives into the packed bytes with a `?v=`. It is
   deliberately BROADER than the transform: `stripVersionQueries` only understands `… from '…'`, so
   a side-effect `import './x.js?v=331';` would slip past it and reproduce the exact 400. Proved by
   planting one in `src/core/combat-sim.js` (RED), and again by reverting `vendorSource` to return
   `src` (14 RED, plus 4 from the vendored-equality check).
2. `versionQueryGuard()` fails if any file under `supabase/functions/**` or `tests/**` carries a
   `?v=` on disk. Proved by restoring `?v=326` on one import — RED through `--check` AND through
   the full smoke run, because a guard is only wired if you have seen it fail *there*.

**The second bug was the more valuable one.** `bump-version.sh` walks `src/` only, so the function's
imports had been frozen at `?v=326` since b326 while their targets moved to `?v=331`. I did not
widen the script. A cache-buster is a browser mechanism; nothing under those roots is served to a
browser, so a version there has no job and can only rot. Removing it also means **a bump no longer
moves the payload hash** — verified by rewriting `?v=331 → ?v=999` across `src/**` and repacking to
the identical digest. That deletes a whole class of "redeploy required for a change that altered no
behaviour".

**Debt paid:** `pack-edge --check` existed and nothing invoked it on a push; it is now in
`run-smoke.mjs`, and `pack()`'s own problems — previously discarded while the hash was kept — are
surfaced. Reporting a hash for a payload that cannot deploy is the decoration failure in miniature.

**Known limitation, stated:** I have not deployed. The bundler-acceptance claim is inference from
its own error message (it named the file it could not open), not execution. First person to deploy
should confirm, and if it still fails, the next suspect is `npm:postgres@3.4.5` — not the queries.

## 2026-08-11 · b330 — the clan management surface, and two flakes that were never flaky

Branch `feat/clan-management-b330`, off `173665d` (b329). **590/590, 0 runtime errors.** No version bump.

**The lesson I want to keep.** Both "flaky" tests were tests whose fixtures did not guarantee what
they asserted, and in both cases the honest fix was a *seam*, never a tolerance.

- `b307` asserted "a second read of the SAME INSTANT banks nothing" while sampling `Date.now()`
  five separate times. `claimOfflineMs(now, active)` takes the instant as a parameter for exactly
  this reason. Freezing it made the test say what it meant. A tolerance would have accepted a real
  few-millisecond double-pay — the b214 class.
- `b260` replayed five real minutes of away combat with an rng seeded from `Math.random()`. On the
  unlucky seeds the player *died*, which clears `G.activeMonster`, so the resume correctly re-armed
  nothing and the test called it a failure. I proved that rather than assuming it: weakening the
  fixture on purpose produced 2 failures out of 2 with that exact message. Death is now removed by
  construction, the seed is pinned, and the precondition is an assertion — a future balance change
  fails loudly instead of going flaky.

**The bug I would not have found by reading.** Arming the two-step Remove repaints the modal, and
the repaint rebuilt every control from its descriptor — so picking a 24-hour bar and then clicking
Remove sent **168**. Caught by driving the panel in a browser with a stubbed `fetch` and reading the
request body. Fixed in `paint()` (which already preserved `scrollTop` for the same reason), so the
whole `[data-cs-sel|qty|txt]` family is covered, including the Storehouse deposit picker's identical
latent defect.

**What I deliberately did not do.** No `clan_invites` SELECT policy, no invented decline path, no
session-only invite list. The outstanding-invitations list is derived from `clan_ledger` (public
read, journalled by every membership RPC) and the replacement RPC is specified in `CONFLICTS.md`.

## 2026-08-11 · XARN'S AUTO-EAT — a control that wrote to nobody

Branch `fix/auto-eat-threshold-b329`, commit `2f90ad8`. **581/581, 0 runtime errors.**

The bug was not in the combat path at all. Settings › Gameplay's threshold slider wrote
`G.settings.autoEatPct` + `G.autoEatPct`; the engine (`maybeAutoEat`) reads
`G.autoActions.eat.threshold`. `ensureShape()` bridged them exactly ONCE, at branch creation.
So the control was live-looking, saved, rendered its own value back — and reached nothing.
**A settings control that persists its own copy is indistinguishable from a working one.**
The class of bug to hunt: config with a UI copy and an engine copy and a one-shot bridge.

Two things I nearly shipped badly, both caught by EXECUTING rather than reading:
1. `setEat()` mirrored `G.autoEatPct` via `eatThreshold()`, which re-enters `ensureShape()` —
   whose new adoption branch read the still-stale mirror and clawed back the value being set.
   The b133 round-trip guard caught it. Never re-enter a normaliser from inside a writer.
2. The adoption branch ("mirror wins when they diverge") made the slider APPEAR fixed even
   with the write-through reverted — i.e. it had quietly reinstated the mirror as a permanent
   second writer, the exact shape of the bug. Only reverting the fix to check the test had
   teeth exposed it. It is now marked with `eat.pctSynced` so it is a MIGRATION, not a rule.

`x || 0.5` on a numeric config is a bug generator: 0% ("never auto-eat") became 50%. Swept.
Half the report — "does not heal up to the threshold" — was the DESIGN, not a defect
(one Provision per `fx.autoEat` call, once per tick, live and away identically). I documented
it in the UI and handed the balance question to the Designer rather than deciding it.

## 2026-08-11 · THE UNIFICATION — one combat loop for active and away play

`processOfflineCombat` is DELETED. Live play and away accrual now run one function,
`src/core/combat-sim.js simulateTick(state, ctx)`, with `ctx.away` deciding which bonus
channels are in scope. Ruling: `docs/design/away-time-ruling.md`. **Smoke 569/569 (was
554/554, +15). Runtime errors 0. No version bump, no commit.**

**The second loop had drifted in ELEVEN ways, all silent losses to the away player** — no
crits, no `m.xp` (~21% of combat XP), no Boss-of-the-Day lift, no `dropRate` term, no drop
log, no dailies, no quests, no deeds, no `stats.deaths`, the flat 2.4s tick instead of
`combatTickMs()` (a hammer swung 26% MORE often asleep than awake), and — the one nobody had
counted — it never called `window.killMonster`, so the five modules that WRAP that name
(dungeon keys, companions, pets, collection log, chronicle) were skipped away too. Nine of
the eleven are one copy-paste gap repeated. That is the whole argument for one formula.

**The rule is a TABLE, not a code path.** `src/core/away.js` publishes `AWAY_SCOPE`
(permanent/crit/botd/heal = pay away; blessing/buff = do not) and `channelApplies()`. The
world-events wrapper already asked the b227 latch; the buff-queue wrapper now asks the same
one. An UNKNOWN channel defaults to PAYING — the five omissions were all base rewards that
silently vanished, so "quietly missing" must never be the default.

**Three prerequisites, built as core modules.** `botd.js` — the rotation as `botdFor(atMs)`,
byte-identical hash/keys/pool order so today's boss did not move; `buffs.js` — `BUFFS_DEF`
plus `tickBuffs(buffs, elapsedMs, ctx)`, a clock that is a function of elapsed time rather
than a `setInterval`; `combat-sim.js` — the loop. `_toolCarry` → `toolCarry` (migration
v12→v13): the `_` prefix kept a real, earned fractional carry out of the cloud snapshot, so
a device switch discarded it.

**A live exploit closed.** Eat a 10-minute buff → shut the tab → collect twelve buffed hours
→ return with the buff still reading 10:00. Buffs reached the away replay through `getBonus`
while the clock only ran in a live tab. Frozen now: no pay, no drain, no food consumed.

**Three unseeded rolls found IN the kill path** and routed through the RNG seam:
`dungeons.js trySpawnKeyDrop` and `companions.js` drop roll were bare `Math.random()`. The
PARITY test caught the first one within a minute of being written — identical seeds,
identical drop tables, different key counts. That is the value of the test: it does not just
guard the ruling, it finds every remaining hole in replayability.

**A P1 perf defect found with the CPU profiler, unrelated to the ruling but on the same hot
path.** `observability.js` subscribes to the event bus with `on('*')` and its `track()` did a
full read-modify-write of a 500-entry JSON buffer through localStorage PER EVENT. 46% of a
12-hour catch-up, and it costs LIVE play on every kill. Same shape as the incident sync.js
documents above its `EVENT_ALLOWLIST`. Buffer is in memory now, persisted on a 1s trailing
debounce plus immediately on error/flush/pagehide. Also memoised two per-kill table rebuilds
(`pets.js parse()` ran on every `addXp` — three to five times per TICK; `companions.js` drop
sources are indexed by monster now). **12h replay: 848ms → 336ms**, while doing nine more
systems' work than the loop it replaced (which was 184ms).

**Measured, not asserted.** 12h/18,000 ticks/973 kills: 336ms, 2 UTC segments, `rateMult` 1.00.
22h: 296ms. Away XP on a level-appropriate foe: kill XP +58.2%, plus a typical 7.5% gear crit
→ **+65.2%** vs the deleted loop (the ruling's ~+30% is a portfolio average across tiers; the
share is larger where per-kill XP dominates per-damage XP). `toolCarry` round-trips through
`saveLocal` AND `events.snapshot`; no `_`-prefixed key reaches the cloud.

**What I could not reconcile, stated plainly:** away no longer calls `stopCombat()` on death
(it nulls `activeMonster` instead), so the launchpad's `recordStop` still does not fire for an
away death. Calling it would repaint during `loadLocal()`, before the combat panel exists.
Status quo, not a regression — flagged rather than guessed at.

## 2026-08-11 · b323 P1 HOTFIX — the core readiness gate (Phase 0 cold-load crash)

**The regression.** Phase 0 rewrote ~50 simulation call sites in `src/legacy.js` (a CLASSIC
script) onto `window.HearthriseCore`, published by `src/core-bridge.js` (a MODULE, therefore
deferred). Between "legacy.js parsed" and "core-bridge evaluated" the engine is armed but its
maths is missing. Nothing on DOMContentLoaded is at risk (that fires AFTER deferred modules, by
spec — which is why `boot()` was fine). The exposure is work classic scripts SCHEDULE at parse
time: legacy.js alone registers 21 top-level `setTimeout`/`setInterval`s.

Measured on a cold load (only `/src/core/` + `core-bridge.js` responses delayed): **6 pageerrors**
— `getCombatLevel` ×3 via `renderMonsterList`, `getArmorSetBonus` ×2 via `applyAll`, `getLevel`
×1 via `checkAchievements`. A property-getter trap on `window.HearthriseCore` found **49 pre-core
reads across 8 distinct sites** — three more than the crash showed (`migrate` at legacy.js:7750,
`renown.js computeRenown`, `_eqStatsTotals`); the visible crashes were only the subset that
happened to dereference.

**The fix: `src/core-ready.js`** — a classic script placed after the non-engine scripts and
before every engine script. It parks `setTimeout`/`setInterval` registered in the boot window and
releases them, in registration order, when `core-bridge.js` calls `window.__hearthriseCoreOnline()`
as its last statement; then it uninstalls itself. Registration order == file order, so the
scripts above it (theme-picker, observability, storage seam, account gate) are never delayed.

**Why not the alternatives.** Fifty guards is O(call sites), regresses at site 51, and a guard
that returns 0 makes a renderer paint a wrong number silently. A synchronous core would need a
classic mirror of `src/core/*` — a second copy of rules an Edge Function also runs, i.e. exactly
the "one identity" property Phase 0 bought. The timer queue is the single choke point the whole
failure class passes through.

Also published: `whenCoreReady(fn)`, `isCoreReady()`, `HearthriseCoreReady` (promise).
`renderStyleSelector`'s ad-hoc 200ms re-arm poll now uses the gate.

**Two traps found while building it, both fixed:**
1. A released timeout runs under a NEW platform id, so a caller holding the parked id could not
   cancel it. Both `clear*` now consult a remap table which self-empties.
2. Adopting `whenCoreReady` in `renderStyleSelector` created infinite recursion on the *coreless*
   release path (release sets ready → waiter fires immediately → re-registers). **Anyone adopting
   `whenCoreReady` for a RETRY must check `isCoreReady()` first and give up if it is already
   true.**

**Guards added:** `coldLoadGuard` in `tests/run-smoke.mjs` (delays the core module graph 2s via
Playwright route interception, so it works against `--url` production too) plus one in-page
contract test in `smoke-test.js`. Both fail without the fix; the node guard reports exactly 6.

Smoke **554/554** green (was 553). Runtime: 0 pageerrors at 0 / 1.5s / 6s module delay, engine
functional (monster list renders, the 100ms tick survived parking, `saveLocal` works,
`window.PACE === core.PACE`). No version bump, no commit — Coordinator integrates.

## 2026-08-11 · PHASE 0 EXECUTED — the shared simulation core (`src/core/`)

Phase A of `docs/design/server-authority.md`. Behaviour-preserving extraction; the client still
calls everything. **Smoke 544/544 (was 540/540, +4 new). Console clean. No version bump, no commit.**

**Created — 1,529 lines:** `src/core/{rng,xp,combat,drops,pacing,rested,tools,farm,progression,index}.js`
(911 ln, pure ESM — zero `window`/`document`/`Math.random`/`Date.now`/timers/`console`);
`src/core-bridge.js` (206 ln, the ONE impure adapter, the only file that knows both worlds);
`tests/core-purity.mjs` (332 ln — DOM-free guard + PRNG determinism + balance anchors, wired as a
Node-side preflight in `tests/run-smoke.mjs`).
**Net `src/legacy.js` 15,050 → 14,915** while ADDING ~90 lines of comment, so ~220 lines of live
simulation actually left the monolith.

**Three things to know before touching this:**

1. **LOAD ORDER.** `core-bridge.js` is a MODULE: it runs after every classic script but before
   DOMContentLoaded. So `legacy.js` must do NO parse-time work needing the core. Exactly one such
   call existed (`migrateBountyHunterSkill` → `ensureBountyState` → `getCombatLevel`, `:6140`) and
   is deferred to DOMContentLoaded. The account-wall guard fails the build on any console error —
   that is the net that caught it, and the net for the next one.
2. **THE CONSTANTS ARE ONE OBJECT.** `XP_TABLE`, `COMBAT_BALANCE`, `PACE`, `DROP_BAND_MAX`,
   `SPEED_FUSE`, `RESTED_*`, `COMBAT_XP_SKILLS` etc. are deleted from `legacy.js` and published on
   `window` by the bridge FROM the core. `window.PACE === core PACE` — identity, not a copy, which
   is why the b226 tests that stub `window.PACE.xp` still move the real grant. They are window
   properties now, not lexical `const`s: never read them at parse time.
3. **DELEGATION MUST NOT DROP A LINK.** `getEquipmentStats`, `getArmorSetBonus` and
   `restedQuantum` are WRAPPED at runtime (companions.js, clan-seat, the suite). The bridge routes
   through `window.*` for those deliberately — calling core directly would silently escape the
   wrapper. A smoke test asserts the other 21 entry points are one-line hand-offs (source-text
   check; ES module namespaces are frozen, so stubbing is not available as a proof).

**The RNG seam.** `Math.random()` is gone from every extracted path; randomness is injected
(`src/core/rng.js` — mulberry32 + `hashSeed`). The client seeds once from `Math.random()` at boot,
so behaviour is unchanged. `HearthriseCore.setRng()` replaces the old `Math.random = () => 0` test
trick (b235's crit test uses it now — strictly stronger, since it can only pass if the engine
genuinely takes randomness through the seam).

**Divergence found, NOT fixed — Designer call.** `processOfflineCombat` (`:1171`) is a SECOND
combat loop: it never rolls crits, and its drop chance omits the `dropRate` food buff and the
Boss-of-the-Day lift. Offline therefore pays less than online, invisibly. Predates this work;
preserved exactly and flagged in-code rather than quietly "fixed".

**Perf:** 12-hour offline combat replay (~18,000 ticks) measured **184 ms before, 184 ms after**.
Save/load round-trips `restedXp` / `restedAt` / `_toolCarry` unchanged.

**Remaining Phase A:** `doArtisanAction` (`:9910/:9917/:9947` — three bare `Math.random()`),
bounty generation (`:2194/:2218/:2314`). Timer/retime machinery deliberately NOT ported (§4.4: the
server deletes it). `power-budget.js` NOT ported — it polices a wrapper chain, it is not
simulation; server-side the perk sum is computed directly, so porting it would be cargo cult.

**Pre-existing, not mine:** `src/features/character-page.js:23-25` imports `../data/*.js?v=309`
against build 318, so `bump-version.sh --check` fails today.

## 2026-08-09 · Itemization Program Phase 1 — Slice B audit (READ-ONLY, no code changed)
Deliverable: `docs/reports/itemization-audit/B-combat-bosses-dungeons.md`. Scope: combat/monsters/bosses/dungeons/raids-Hunt/bounties/drop-tables.

**Headline findings:**
- **Bosses: 8 data-modeled** — 6 Hunt (`raids.js` BOSSES L79-104) + 2 `boss:true` monsters (`lich`/`dragon`, `monsters.js` L46-47). `boss:true` is a DECORATIVE flag — no combat consumer. Dungeon "bosses" are just HP numbers + loot tables (only Bone Lord has real stats, via the one scavenger config).
- **Boss framework: HALF data-driven.** You can add a HUNT boss by editing data, but it's welded to the clan-raid economy. No framework for ordinary/daily/progression bosses. Rotation engine to REUSE exists and is clean: `HearthriseWorldEvents.utcDayKey/utcWeekKey` + FNV1a `_hash` (`bossOfWeek` raids.js L345).
- **Daily boss: 0.** Weekly = the Hunt (=weekly+raid are the same feature). No daily-boss rotation despite the machinery being right there.
- **Dungeons: 7 solo instances, 3 run paths unevenly built** — scavenger (the good one) configured for ONLY crypt_of_bones; voidbringer/ancient_wyrm are auto-run-only. NO dungeon-native item identity (no set/token/currency/dungeon gear).
- **Drop tables: NOT standardized.** No rarity bands; "rare" = magic `ch<=0.05` threshold at consumer (`killMonster` L2431); rates scattered across monsters.js/dungeons.js(×2)/raids.js/bounty tables; runtime `dropMult` mutates declared rates. Only ~26 items carry `rarity:`, ~16 `tier:`.
- **Combat reads accuracy + maxHit + weakness-match + style ONLY** (`combatTick` L2367, `getPlayerCombatRolls` L1269). **Crit is displayed on 4 screens but NEVER applied** (dead stat). No elemental/status/DoT/passive combat system. Emberfang-style boss effects → HOOKS MUST BE BUILT. `rollProc` (L11410) is a companion ECONOMY proc (gold/doubleDrop), reusable as a dispatcher pattern only.
- **Orphan drops: ~29 of 73** (verified by script) consumed by nothing & no equip/food/scroll identity — incl. marquee boss/Hunt/dungeon loot `death_steel`/`void_chitin`/`hell_ember`/`war_crown`/`dragon_gem`/`ruby`. The 6 Hunt SIG mats are the exception: each feeds a tier-8 unique recipe (recipes.js L128-131,178) — the one working boss→unique-gear loop.
- `boss`/`chain` bounty types defined (BOUNTY_TYPE_MULT L607) but never generated.

**Top 5 (full rationale in the report):** (1) data-driven boss schema + rotation engine, back-port the Hunt onto it; (2) standardized banded drop-table schema, one tunable source; (3) retire/route the ~29 orphan drops; (4) build combat status-effect subsystem + activate crit; (5) dungeon item identity + finish run experience.

## Standing knowledge
- Content authored ONCE in `src/data/*`; `main.js` identity-merges ESM into `window.__LEGACY_INLINE`. Never reintroduce the data double-copy (top-level `const` shadowing). Guard test asserts identity.
- Theme: `:root` = dark tokens; `body[data-theme="cozy-light"]` for retired light. Guard tests fail if unscoped patterns return. When a visual bug recurs, find what re-asserts it — don't stack overrides.
- Economy server-authoritative (Supabase, `schema.sql` applied); no PvE Hearth Token mint; race-safe market + seller ledger.
- Save: `snapshotG` = manual 24-field allowlist (fragile); new state must survive save/load.
- Don't rewrite working architecture without strong evidence. Think at 10× content.

## Standing debt (b214 audit, grade C−)
`showTab` wrapped 23×; `wrapShowTab`/`HearthriseIdentity` built, 0 consumers; 27 files use `localStorage` directly vs 3 on the seam; ~3,000 lines inert cozy-light CSS deletable; gear wield/level-requirement seam unbuilt.

## Log
### 2026-08-09 · CHARACTER/SKILLS SCREEN REWORK — Phase 1 · branch `agent-charscreen` (on b228)

Spec: `docs/design/character-skills-rework.md` (APPROVED, DECISIONS 2026-08-09). Worktree `.claude/worktrees/manual-charscreen`. Built the combined Character screen (sub-tabs **Skills · Equipment · Hero**, Skills default), moved the REAL multi-character selector to Home, cut the fake paywall, mitigated the 3 named breakage risks, and built the Time-Played counter.

**Files:** `src/features/character-page.js` (rewrite — shell/pane split, Account stat grid, skills→character alias, isSkillsVisible seam, scoped token CSS), `src/legacy.js` (isSkillsVisible + broadened 3 live-progress guards @ skillProgressInterval/refreshAll/artisan-progress; `G.stats.playMs` + `tickPlayMs` presence-gated off the existing 10fps activity-bar loop; `window.HearthrisePlayTime`; `window.ACHIEVEMENTS` publish; per-tab progress strip retargeted `panel-skills`→`panel-character`), `src/multi-character.js` (shared `slotRows()`/`selectSlot()`/`esc`; drawer refactored to consume them), `src/features/home-dashboard.js` ("Your heroes" block + wiring, account-gated), `src/ftue.js` (skills step retargeted to `data-tab="character"` — data string only, NOT the filed listener-leak fix), `index.html` (removed standalone Skills nav-btn + bn-btn; `#panel-skills` → empty stub; ids moved into `#panel-character`), `src/features/smoke-test.js` (+11 new b229 tests; 6 existing retuned honestly for the fold).

**3 risks (each with a test):** (1) live bar freeze — every `activeTab==='skills'` hot path now asks `isSkillsVisible()` (`activeTab==='skills' || (character && _charPane==='skills')`); test asserts true on Character/Skills, false on Hero. (2) sub-tab snap-back — `window._charPane` persisted exactly like `_tdPane`, shell built once (never re-innerHTML'd), content repainted into stable `#skills-list`/`#skill-detail`; test re-renders twice and asserts Hero survives. (3) alias/deep-links — `showTab('skills')` aliased in the ESM wrapper (shell built synchronously so `openSkillDetail`'s deferred paint lands); `#skills-list`/`#skill-detail`/`#skill-detail-title` kept in DOM (moved into `#panel-character`); quest-nav/Home-cook/FTUE all funnel through unchanged; tests assert character/skills/profile all resolve.

**Account panel sources (real):** CL `getCombatLevel`, TL `getTotalLevel`, Total XP ΣG.skills, Quests `G.quests.filter(done)`, Achievements `G.achievements[*].unlocked` / `ACHIEVEMENTS.length`, Bounties `G.bountyHunter.completed`, Collections `HearthriseCollection.getStats().overall`, Renown `HearthriseRenown.getState().rank.name`. **NEW:** Time Played `G.stats.playMs` — presence-gated (`blessingsApply()`), delta-capped at 4s (skips sleep/background gaps), ticked from the existing `setInterval(refreshActivityBar,100)`. Total XP + Time Played behind "click to reveal" (`window._charReveal`).

**Migration table (38 items):** ~26 preserved/relocated (doll wholesale incl. companion pane + `_tdPane`; quest-nav/lanes/train-goal/avatar-upload all keep working — identity.js still wraps renderCharacter, decorate re-fires on sub-tab switch because switches go through `window.renderCharacter`), ~9 moved/merged (hero/combat/rates→Hero; skills seams→Skills sub-tab by id; equip summary→real Equipment sub-tab + "Full inventory →"), 3 cut (fake `buildSlotsCard` paywall, standalone Skills nav-btn/bn-btn, dead legacy renderCharacter path left for later cleanup). Nothing silently lost.

**Deferred to Phase 2 (per spec §7.2):** OSRS square-tile grid ART (Phase 1 reuses the existing tiles relocated), the playMs "reveal" flourish (counter itself is built + live), doll internal-Stats vs Hero-stats de-dup, removing the Inventory doll copy + `#panel-skills` stub.

**Verify:** smoke **435/435** (424 baseline + 11), 0 runtime errors; `bump-version.sh --check` OK (no bump). Browser (own Playwright server :8180, harness-flag bypass, cache-busted): Skills default renders grid + detail; Equipment shows the doll with Equipment/Stats/Companion tabs; Hero shows identity + Upload-portrait + 9-cell Account grid (**Time Played read "8s" live — real, not faked**) + Melee/Ranged/Magic; a skill tile → 7 activity tiles inside the Character screen; Home shows "Your heroes" (Adventurer ACTIVE·now, Second Hero·Play, slots 3-5 Buy/locked); clicking Play → `selectSlot(1)`. Did NOT bump build/CHANGELOG (Coordinator does at integration).

### 2026-08-09 · THE BONUS REBASE + THE RENOWN PACE RETUNE · branch `agent-rebase` (b228)

Tyler, binding: *"the % boosts across the board are way too high. 50% smithing? it should be like increments of 2%."* and *"we need to explain how to gain renown, because I don't even know. It also seems to be going way too fast."* Blueprint: `docs/design/bonus-rebase.md`. Worktree `.claude/worktrees/manual-rebase`. Files: `src/features/power-budget.js` (NEW), `src/legacy.js`, `src/data/companions.js`, `src/data/items.js`, `src/features/{companions,renown,world-events,muster,clan-seat,clan-seat-ui,profile-launchpad,smoke-test}.js`, `src/market.js`, `src/main.js`, `index.html`, `tests/run-smoke.mjs`, `supabase/migrations/2026-08-09-bonus-rebase.sql` (NEW), `CHANGELOG.md`. **Untouched on purpose:** the tool ladder (it is gear, and the 57.2-day pacing floor was derived WITH it — rebasing it re-opens the anchor Tyler approved), gear/monster stats, `PACE`, worker efficiency, food heal amounts, and the homestead room ladders (already at the small grammar in b227 — verified, not re-touched).

**1 · The fuse left the castle, because it could not do its job there.** `getBonus` is a base function plus six additive monkey-patch wrappers. The only fuse in the game sat at layer 4 (`clan-seat-ui.js fuseAllXp`) and reduced **only layer 4's own contribution** — companions, food buffs, the muster aura and the whole blessing calendar were added *above* it and were unpoliced. It also policed one key, which is exactly how `smithSpeed` reached +90% with nobody noticing. New `features/power-budget.js` installs as the **final** wrapper: `permanent ≤ 0.20 · temporary ≤ 0.15 · total ≤ 0.30`, per key, on the nine throughput keys, with counts/reliability/duration/ghosts named explicitly as exempt rather than defaulted. The permanent/temporary split is read from each owner directly (`feastBonus`, `liveBonusFor`, the new `muster.liveAura`, `getBuffBonuses`) so no wrapper ordering can fool it, and an owner that throws reads 0 → the power counts as *permanent*, which is the strict direction. **Load order is not trusted:** clan-seat-ui retries its hook on a 200ms timer and the ESM boot installs after every classic script, so `ensureOutermost()` re-wraps whenever something else lands on top (re-clamping is idempotent — min(min(x)) = min(x)), it is called explicitly from `main.js` after `setupCompanions()`, and a 1s watchdog holds it. `CASTLE_TOTAL_CAP` and `PERMANENT_ALLXP_CAP` are **deleted**, not left disagreeing; `CASTLE_KEY_CAP` stays at 0.05 because it is the castle's own *share*, enforced where it is granted. `speedClamp` stays at the consumption choke-point as the last line of defence, retuned 0.85 → **0.70** — derived, not chosen: the largest legal reading is `gatherSpeed` at the 0.30 peak plus the out-of-budget tool ladder's 0.35 = 0.65, so it never binds on a legal stack and still stops `ms × (1 − speed)` reaching zero.

**2 · The magnitudes.** Castle wings `0.005/level` → **+1% at L4, L7, L10** (three felt steps, not ten invisible ones); Great Hall +1%/tier **above the first** → +4% at T5; War Room 10% → 3% with its panel copy re-led on the **Hunt tier ceiling**, which is what that building actually sells. Feast ladder .08/.12/.15/.18 → **.01/.02/.03/.04**, Last Call **+8%**, hours untouched. All 15 blessings ~4× down (Grand Fair 4, forge_fires 4, guild_works 6, deep_veins 6) — deliberately **not** to 2%: a blessing is double-discounted (temporary AND presence-gated to ~17% of the day), so the Grand Fair at +4% is worth 0.69% of a week against the Great Library's 5.00%, and cutting it further would make b227's entire online-pays mechanic worth +0.3%. Muster aura 10% → 2%. Companion bases .05–.10 → **.01** (×2.45 at Lv30 = the budgeted +2.45%). Food buffs onto a 1/2/3/4/5 tier ladder (Lich Soul Soup 50% → 5%). Toolshed 5% → 2%; capstone 5% → 2%; renown four ranks to +1% each.

**3 · Four non-% conversions.** Rested XP: potency → **flat XP quantum** (Tavern 160/level → 1,600; Library L4 800, L5 1,600 + bank 80→120; the larger road wins — §H5's "two roads, one ceiling" survives in new units). It is added **after** the multiplier block, so no perk scales a welcome-back grant. Renown Count → **+1 market listing slot**, King → **+1 daily task slot** — both fields were declared in `getPerks()` and read by nothing since renown shipped; `market.js listingLimit()` and `generateDailyTasks()` are the readers. `farmYield` stopped being floored: `rollFlatBonus()` pays the whole part always and the fraction as its own probability, so expected yield equals the bonus — this alone revives the Scarecrow, Bunny, Squirrel, Carrot Stew and Roasted Pumpkin, all of which had paid **exactly zero since launch**. `farm_yield` buffs also left `isPercent` (they were being divided by 100 into a fraction of a crop and then floored away).

**4 · Four real bugs found on the way, all fixed inside this commit because three of them are power INCREASES.** (a) **P0 — companion bonuses were counted twice.** A getBonus wrapper adding `getCompanionBonus()[key]` existed in *both* `legacy.js` and `features/companions.js`; each is correct alone, so only a behavioural test can hold it. Measured before the fix: a Forge Imp declaring `.10` moved `getBonus('smithSpeed')` by `0.20`. legacy's copy deleted, along with its stale 12-entry `COMPANIONS` table (the module owns the 22). (b) **P1 — `combatXP` skipped ranged and magic**; `COMBAT_XP_SKILLS` is now the one list, shared with `activeBonusKeys()`. (c) **P1 — five companion keys were misspelled** (`xpB`/`goldBonus`/`prayerXp`): Fox, Lichling, Raccoon, Owl and Grave Wisp have paid nothing since they shipped. (d) **The companion XP cap did not match its own curve** — a flat 50,000 against a curve needing 792,783, so every pet stopped dead at level 14 on a bar the Stable draws as "/ 30", and the budget's "level 30 = ×2.45" line was unspendable. Cap now derived from the curve.

**5 · The renown pace.** Weights only; **thresholds are frozen** and a test pins all twelve — `min` is compared against the `renownHigh` ratchet, so lowering a weight can never demote anybody whereas raising a threshold demotes everybody at once. `totalLevel` 14→**2**, `combatLevel` 15→2, `kill` .5→**.05**, `questDone` 200→25, `collection` 25→3, `skill99` 900→100, `streakBest` 25→5, `bountyDone` 12→2, `goldLog` 45→8. Derived against the pacing model: a fresh account scored **~380 before taking a single action** (24 starting levels × 14), and one day of post-PACE play reached ~3,000 — Knight on day one. Now: Serf day 1-2, Squire week 1, Knight day 17-24, Baron day 44-60. Four modelled saves assert the brackets. **This supersedes the spec's §4.3 line "renown weights unchanged"** — that was written before Tyler's directive this session; flagged in CONFLICTS. The Throne screen gained **"How renown is earned"**, generated from the live `W` table (a test moves a weight and asserts the text moves), plus "+N Renown today" off `profile-launchpad`'s existing midnight snapshot — no second clock invented, and the line is omitted entirely rather than guessed when the snapshot has no renown field.

**6 · Server mirrors.** `supabase/migrations/2026-08-09-bonus-rebase.sql` — additive, idempotent, client-first, `create or replace` only. Re-creates `clan_feast_call` (the four `all_xp` constants; hours and `last_call_ms` untouched) and `clan_rested_grant` (potency → `quantum`, 160 XP/level, `potency` hard-zeroed so an old client reads a truthful zero rather than a stale 0.20). Every watermark, guard, cap and ledger write preserved byte for byte. Castle building perks needed no migration — `hr_castle_buildings` stores costs, never perks.

**Verify:** smoke **418/418** (baseline 406 + 12), 0 runtime errors, `bump-version.sh --check` OK, **did not bump**. New **migration guard** in `tests/run-smoke.mjs` (the `</content>` artifact that leaked into a migration yesterday): every `.sql` must end on a SQL terminator and carry no tool-artifact tag. Browser :8179 with a maxed stack + Last Call + Scholar's Day + Grand Fair + a tier-5 draught: `allXP` raw 0.27 → paid **0.22** with `atLimit` true and the note *"the realm's blessing is at its limit"* rendering; every governed key inside its cap; a real `addXp` grant paying 1,220 for 1,000 authored XP; ranged and attack earning **identical** combatXP (1,290 each); grammar sweep clean across rooms, blessings, feast, companions and buffs; the renown explainer rendering all ten live weights, "1 per 20" for the 0.05 kill weight, and "+N Renown today".

**Filed, not built — and this is a deliberate refusal.** `bonus-rebase.md` §5.3 converts the three Keystone L5 benches to **batch capacity ("one action produces five")**. The spec's own §5.5 phasing puts it in b229, and it is not a retune: batching converts an artisan skill's bottleneck from TIME to MATERIALS, which is a ~5× move on artisan XP/hour and directly reverses §5.2's stated "the artisan block collapses onto its no-perks column". That is a pacing decision with Tyler's name on it, not a magnitude I may pick while applying a magnitude spec. The L5 rungs are **not dead** in the meantime — they pay +10% speed and an 8% proc, honestly stated — but the Keystone price is still thin, and that is the open question. **→ Game Designer:** name the batch size (and whether the Shrine's specced bulk-bury of 10 is the same mechanic), then Systems builds it in b229.

### 2026-08-09 · RALLY PLEDGES v2: AUTO-JOIN, THE SWITCH, THEMED CHESTS, NO PLUMBING COPY · branch `agent-rallyv2`
Files: `src/features/muster.js`, `src/features/smoke-test.js`, new `supabase/migrations/2026-08-09-rally-v2.sql`. Untouched on purpose: `world-events.js` (the blessing layer), `raids.js`, every CSS sheet, and the b220 join/contribute/claim RPCs.

**1 · Auto-join.** Pledged + online at any point inside the window = the pledge upgrades itself into the ORDINARY join (`join(true)`, confirm bypassed — the pledge *was* the confirmation). Nothing downstream changed: contribution, the community bar, the aura and the chest are the same code. Online is `HearthrisePresence.isOnline` — the blessing gate's one oracle, asserted equal in the suite so the two can never tell the player different stories. Rides the 1Hz pill tick, not the 60s settle pass, so 13:00:01 is already mustered. `autoJoinDecision()` is pure and returns on its first line in every state but the one that matters.
**No-double-pay:** auto-join is not a payout, it is a join, so all four existing locks hold — local mirror, day-spent, the new in-flight `autoJoining` latch, and `world_event_joins`' PK. Once it lands `adopt()` latches `joined` on the PLEDGE (which outlives the day-rolled mirror), so `pledgeOutcome()` forfeits and the server's LOCK 2 refuses independently. Verified end to end in a real browser: full chest paid once, second settle paid 0.
**2 · Switch.** The choice now lives on the card that HOLDS it: "Switch to <the other rally's name>", exactly one control, gone the moment the pledged window opens (`switchTarget()` returns only a target `canPledge()` would actually accept, so the button can never offer a refused move).
**3 · Themed chests.** Six tables, one per rally, derived from its blessing domain (Forge Levy → smithing+crafting XP + iron bars & coal; Deep Seam → gathering XP + ore & logs; …). Theming CONVERTS value: the server's band is a gold BUDGET and the table decides what it is paid IN — 30% materials at their own vendor value, 20% XP at 2 XP/gold, the rest gold, every division flooring. `chestValue() <= band` is asserted for all six at 750/1500/3000/7500. Gems and Seals untouched. Half honors = the same table on the 750g band. **XP goes through `addXp`** — measured: a 1,500-XP grant landed as 585 after PACE, which is the point.
**4 · Copy ban.** "Provisional / recorded on this device" and the whole class is gone, and there is no local-only pledge any more — if the server cannot hold it, the affordance HIDES (at most "Rally pledges are unavailable right now."). A banned-copy sweep runs the card in all four supported×pledged states plus every refusal sentence and the half-honors toast.
**Migration** `2026-08-09-rally-v2.sql` is additive, idempotent, and does NOT assume rally-preselect ran — it re-states every object it shares with that file and reaches `world_event_joins` through `to_regclass` + dynamic SQL, so it self-checks cleanly standalone. It ports the client's FNV-1a draw to the server (`hr_fnv1a`/`hr_rally_event_id`) so the chest can be derived server-side, and adds `world_event_pledge_settle` (closes a pledge the instant it was answered live; can only record a join that already exists).
**Verify:** smoke **410/410**, 0 runtime errors (current main baseline 406/407 — the one failure there, "running out of materials stops the activity honestly", is pre-existing and not in my footprint; it passes in this tree). `bump-version.sh --check` OK, no bump. Browser :8181 with the harness seam, the module's `_setSkew` clock seam and a stubbed transport so the SERVER paths ran, not the degraded ones: pledge → online at open → auto-joined (`world_event_pledge`, `world_event_join`, `world_event_pledge_settle`) → 3,770g + 10 gems + 15 Iron Bar + 22 Coal + 585/585 smithing/crafting XP + 1 Seal; pledge → offline window → 430g + 1 gem + 1 Iron Bar + 2 Coal + 58/58 XP, and 0 on the replay; switch clicked in the real UI moved the pledge and re-pointed the button, and vanished once the window opened; live-DOM copy sweep clean.
**Known limitations:** the live chest's SPLIT is derived client-side from the mirrored table (the server still owns the BAND, and the ceiling is mirrored exactly as `reduceClaim` already does) — `hr_rally_chest()` is the definition of record and the migration self-check pins the constants, but the two copies are kept in step by assertion, not by a round trip. `XP_PER_GOLD = 2` and the 30/20 split are anchored on the smelting economy and want **Designer ratification** alongside the bonus-magnitude rebase. Legacy saves holding a pre-b231 provisional pledge still settle locally so nobody loses honors; no new one can be created.
### 2026-08-09 · CLAN GOVERNANCE: WORK-ORDER VISIBILITY, VICE LEADERS, THE OPT-IN VOTE · branch `agent-clangov`

Tyler's three clan directives + the tier-gate sentence he could not parse. Worktree `.claude/worktrees/manual-clangov`. Files: `supabase/migrations/2026-08-09-clan-governance.sql` (new), `src/features/clan-seat.js`, `src/features/clan-seat-ui.js`, `src/styles/clan-seat.css`, `src/features/smoke-test.js`, `.claude/launch.json` (:8178). **Untouched on purpose:** world-events, combat, the House region, settings, the Stable, and the door strip / hold scenes that had just been reworked — the WO block sits BELOW them and changes nothing about the picture.

**1 · The Work Order is the panel's lead story.** It was a 40px bar in a three-column strip reading "supply 62%". A percentage is not an instruction: a member who reads "62%" cannot go and fix it, a member who reads "Iron Fittings 80 / 200" can. `workOrderLeadHtml()` now draws, above Standing, an eyebrow + "The Tavern → Level 5" + phase pill, then **every** required material as its own named have/need row with a bar and "260 still needed · 410 waiting in the Storehouse", then the labour meter with the member's own 400/day, then one **Contribute** button straight into that wing's room. The old strip tile is deleted **only when an order is open** — the same news told twice, worse the second time. New CSS section 4b enforces the **cost-text law**: `.hr-cs-wo-mat-nm/-qty/-foot/-hint` are all 14.5px and a smoke test measures the computed size against the real stylesheet rather than trusting the source.

**2 · Only the Leader and Vice Leaders post.** Mapped onto the existing `role` + nullable `charge` model exactly as the spec intended: `'vice'` joins the charge CHECK and **`'steward'` stays accepted, never granted again** — a rename must never silently demote a member a leader promoted last week. The rule now exists ONCE (`hr_clan_may_post` in SQL, `HearthriseClanSeat.mayPostOrder` on the client), and the three functions that each carried their own copy of the steward test (`clan_work_post`, `clan_feast_call`, `clan_withdraw`) were re-created against it — a Vice Leader who could commission work but not call the Feast would be an office nobody could explain. Grant/revoke is `clan_vice_set`, **leader-only**, and it will not clear a Marshal charge by accident. The UI is in the roster inside the Great Hall (the only list that already holds every member's name); the button is not drawn for non-leaders, on the leader's own row, or on a project where the RPC is known missing.

**3 · The opt-in vote.** `clan_order_votes` + `clan_order_ballots`, RLS on with **zero client policies** (RPC-only, or the box could be stuffed directly), **one vote per member enforced by the primary key** `(vote_id, user_id)` with an upsert so changing your mind is free, and a **partial unique index** giving one open ballot per hold. `clan_vote_open` (2–4 candidates, each validated as something the hold could actually commission — a candidate that could never be built is theatre), `clan_vote_cast`, `clan_vote_close`, `clan_vote_read`. **It settles LAZILY**: `clan_vote_read` closes anything past its deadline before answering, the same discipline `clan_upkeep_settle` uses for the Sunday boundary — no cron invented for one feature. **A tie is reported, never broken**: breaking it by row order is a coin flip the player cannot see, so the card says who tied and leadership picks. Posting is factored into `hr_clan_order_create` so the leader's Commission button and a vote closing on a winner derive the 1.58^(n-1) bundle from one place.

**4 · Copy, before → after.** `"3 different members must supply the bundle, each after 72 hours in the hold. Buildings are capped at level 4 until the hold rises."` → **"Needs contributions from 5 different members (1 so far). New members count 3 days after joining — this keeps holds honest. Buildings can reach level 6 now — raise the hold to unlock higher."** The parenthesis is the whole value of the sentence, and the client could not know it — so `clan_seat_read` was re-created with **`tier_contributors`**, the exact query `clan_tier_up` gates on. Missing field ⇒ the clause is **dropped, never zeroed**. Also: the Great Hall's tier rung got the same treatment (spoils now read "150 combat spoils from tier 4 monsters"); every "Steward" refusal became "Only the leader and vice leaders post work orders"; "Only the leader **may**" → "**can**"; the roster's "does not count toward a tier gate for 72h" → "counts toward tier gates in 2d 15h"; and the Tavern Board's **"needs the clan-seat-2 migration"** — a migration filename in player copy — became "the Board is not running on this hold's server". A new test walks every text node in the panel and all six rooms and fails on `.sql|migration|jsonb|rpc|supabase|user_id|clan_members|castle_tier|null|§n`.

**The latent bug I found on the way.** Every action in `clan-seat-ui.js` reduced refusals as `reduceX(d.action === 'accept' ? 200 : 400, {ok:false,error})`. A Supabase RPC refusal is **HTTP 200 with `ok:false`** — status only carries transport failure — so `400` sent every server refusal down the envelope's network branch and the player was told "Could not reach the server" when the server had answered them clearly. Fixed at all five sites. Also fixed: `myRole()` read only the sign-in-time cache on the clan row, so a member promoted mid-session saw the wrong buttons until reload; it now prefers `clan_seat_read.my_role` (which `readSeat` already writes back onto the row).

**Verify:** smoke **361/361** (+6), 0 runtime errors. `bump-version.sh --check` OK; **did not bump**. Browser :8178 — the WO block with all three materials named and Contribute opening the Tavern's supply section; the running vote (tally, "Your vote.", "Close the vote now" for a vice, "7 of 11 members have voted"); the tie card; the opener toggling 1→2 picks and arming/disarming the button; the roster showing Leader / Vice leader / Marshal / Member with grant + revoke and no button on the leader's own row.

**Handoff / known limitation:** the vote card is hidden entirely until `2026-08-09-clan-governance.sql` is run on the project — deliberate, but it means QA cannot see it on the live beta until the migration ships. `clan_withdraw` has no UI caller yet; its gate was updated for coherence, not because anything presses it.

### 2026-08-09 · THE BLESSING GATE BECOMES SESSION-ONLINE · branch `agent-online`

Tyler, on the shipped b227 copy ("…an activity running, this tab open"): *"Reword this, that's confusing. The tab shouldn't need to be open, they just need to be online."* Worktree `.claude/worktrees/manual-online`. Files: `src/legacy.js`, `src/features/world-events.js`, `src/features/home-dashboard.js`, `src/network-status.js`, `src/features/smoke-test.js`, `.claude/launch.json` (:8177). **Untouched on purpose:** the muster LIVE-aura and rally live-join rules (`muster.js` — join-gated content keeps its own contract), the offline BUDGET (`claimOfflineMs`), the b227 replay latch itself.

**The new gate, exactly.** `blessingsApply() = !inOfflineReplay() && sessionOnline()`. `sessionOnline()` asks ONE oracle — `HearthriseNetStatus.getMode() !== 'offline'` — and **fails open** (no honest disconnection signal ⇒ online, because the code is running in their session). The whole attention layer is DELETED, not deprecated: `isPresent()`, `PRESENCE_IDLE_MS`, `_lastInputAt`, the three input listeners, `_setLastInput`/`_lastInput` are gone, and a test asserts they cannot come back as aliases. Two consequences worth naming: a backgrounded tab is blessed (that was the ask), and a farm harvest clicked with **no activity running** is now blessed too — the old gate's `activeSkill||activeMonster||activeArtisanRecipe` clause silently denied `farmYield` to exactly the click that reads it.

**`degraded` is deliberately NOT a disconnection.** Three Supabase 5xx means our cloud is struggling, not that the player left; revoking a blessing there charges the player for our outage. Test asserts it.

**The ordering trap I nearly shipped.** The obvious retiming hook — `window.addEventListener('offline', retimeActivity)` in legacy.js — is WRONG: `network-status.js` loads at index.html:869, legacy.js at :763, so legacy's listener fires FIRST and reads the stale `mode`. Fixed properly by having the oracle announce its own settled state (`hearthrise:netmode` CustomEvent, dispatched inside `setMode` after the assignment); legacy subscribes to that. Ordering is now impossible to get wrong and the oracle stays singular. Verified in-browser: a flip alone retimes a running loop 3600 → 4800 → 3600ms with no action taken.

**Copy, before → after.** Blessing card: "Blessings apply only while you are playing: an activity running, this tab open. Offline progress earns the base rate." → **"Alive while you're in the game. Away? You earn the steady base rate."** (dim branch: "Active — blessings pay while you play." / now "Reconnecting — blessings resume the moment you're back online."). Home "The realm": "Blessings apply while you play. Offline progress earns the base rate." → same sentence as the card. Activity note: "· while you play" / "— idle" → "· alive while you're in the game" / "— reconnecting". Offline toast + `#dash-active`: "at the base rate" → "at the steady base rate". Login toast: "…while you play" → "…alive while you're in the game". **"— idle" as a state no longer exists anywhere.**

**Tests: 355 → 358.** Rewrote the b227 gate tests to drive the REAL connectivity oracle (`NS.setMode`) instead of the retired idle clock, and added three: a **genuinely backgrounded tab** (drives `document.visibilityState`/`hidden` via defineProperty and proves XP grant, interval, gate and note are all identical), a forced disconnect (dims to "reconnecting", pays 0, restores), and a **four-surface copy test** that asserts the shipped strings and forbids the words "tab" and "idle". **The two latch tests kept every assertion verbatim** — only the removed `_setLastInput` seam calls were dropped, and `isPresent()` → `isOnline()` inside the "latch shuts it in a live session" test is a rename of the signal, not a weakening. They are still the crown jewels: the latch, not the gate, is what holds the offline boundary.

**Verify:** smoke **358/358**, 0 runtime errors. `bump-version.sh --check` OK; **did not bump**. Browser :8177 — blessing verified paying with the tab REALLY backgrounded (a second tab fronted, `visibilityState:"hidden"`, XP 4485 = 4485, interval 3600 = 3600, `liveBonusFor('allXP') = 0.15`); offline replay byte-identical under a QUIET vs an all-keys LOUD blessing (11250 XP / 2250 items both ways, `summary.blessed === false`); all four copy surfaces read on screen. **Observation, not touched:** the topbar `#status-pill` renders its own "🟠 Reconnecting…" from the auth/sync layer, independent of `HearthriseNetStatus` — a second connectivity *presentation* (it was honest here: the local verification session really was 401). Worth unifying with the b229 nav-foot rework at some point; out of scope for a blessing-gate change.

### 2026-08-08 · THE CHRONICLE — the dead bell becomes the player's permanent record · branch `agent-chronicle`
Tyler: *"I don't think the notification button actually does anything. Where do the achievements end up after they go away? How can I look at them permanently?"* — audit finding #3. Worktree `.claude/worktrees/manual-chronicle`. Files: **new** `src/features/chronicle.js`; `src/features/toasts.js` (one hook), `src/save-migrations.js` (v8→v9), `src/net/events.js` (cloud allowlist), `src/features/smoke-test.js` (snapshotG allowlist + 17 tests), `index.html` (script tag). **Untouched on purpose:** `renown.js` / `homestead.js` / `clan-seat*.js` / `raids.js` / `identity.js` / `legacy.js` — every milestone source is reached by a WRAPPER installed from chronicle.js onto an already-exported seam, because those regions are held by parallel agents this wave.

**The finding, confirmed.** `#btn-notif` had no `onclick` property, no `onclick` attribute and no `addEventListener` anywhere in `src/`; `#nb-dot` was hardcoded `0` with class `hide` and no writer. A permanently dead control on every screen.

**Two tiers, because they are two different questions.** *"What did I miss while I looked away"* is a session question; *"what have I accomplished"* is a permanent one, and one list cannot serve both.
- **Recent** — an in-memory ring (100) fed from the single `push()` choke-point in `toasts.js`, hooked deliberately ABOVE the queue's visibility decision so a toast the queue *drops* (burst overflow / stale) is still recorded — that is exactly the one the player missed. **Not persisted, argued:** a toast worth outliving the session is a milestone and belongs in the other tier; an idle game emits thousands of `+3 Oak Log` a day, which would be pure noise in the save AND the cloud snapshot; and after a cloud restore on another device a replayed toast log describes events that never happened on that screen. The section is labelled "This session" so the contract is visible, not implied.
- **Milestones** — `G.chronicle.entries`, persisted, capped 500 with compaction that drops the oldest droppable and may never drop a rank-up or a 99 (at most ~24 protected entries exist, so the rule cannot deadlock the cap). Eight kinds shipped: renown rank-up, level marks 25/50/75/92/99, boss first kill, companion/pet unlock, homestead tier, clan-seat castle tier, Hunt clear, name claim.

**Two ways in, one identity.** A HOOK at the source gives a real timestamp; RECONCILE derives from save state and covers everything a hook could not have seen (progress that predates the build, progress made offline, server-authoritative state that mirrors down later). Every entry carries a stable `id` and `record()` is idempotent on it, so hook and sweep can both fire for one moment and exactly one row appears. That is what makes `Chronicle.record(kind, text, {id})` a one-line seam for future systems.

**The rule I would not break: no invented timestamps.** The FIRST reconcile on a save is the seed and cannot know when any of it happened, so those entries are `dated: 0` and render under **"Before the Chronicle"** with the word `undated`, plus a line saying the date is genuinely unknown. Every reconcile AFTER the seed *observed* the transition (it saw the lower value last sweep) so it may honestly date it. The one derived kind that carries a real date into the seed is boss first-kills — legacy's bestiary decorator has always stamped `firstKill`, so that date was written down at the time, not reconstructed.

**Badge semantics.** Unseen = milestones with `ts > seenAt`. Milestones ONLY — a badge fed by toasts sits at 9+ forever and teaches the player to ignore it. Undated seed entries never count, and the seed stamps `seenAt = now` so an existing save opens at 0, not at its whole history. Cleared on open. Repainted the badge gilt (`--gold`): `--red` is destructive-and-lethal only, and "you have something new" is the interactive/attention role — the legacy rule baked three raw hex values, overridden from my own scoped block rather than editing `legacy.css` (held this wave).

**Migration v8→v9 reserves the shape and writes NO entries, deliberately.** A migration runs on a parsed save before any module boots; seeding would need `HearthriseRenown`, `HearthriseHomestead.TIERS`, `MONSTERS`, `COMPANIONS`, `SKILLS_DEF` — live tables that keep moving. A migration must describe the world as it was. `chronicle.js` seeds on first boot instead, with the current tables in front of it.

**Two allowlists, both on purpose.** `snapshotG` (smoke-test) — the suite drives `record()`/`reconcile()` and opens the panel, which stamps `seenAt`; without it a run would write test milestones into the player's permanent history and clear the badge on real unread ones. `snapshot()` (net/events.js, the CLOUD payload) — leaving it out means a restore on a new device silently hands the player a character with no history, which is the one thing this feature exists to prevent. Same reasoning as `restedXp`.

**One trap worth recording (cost me a red test).** `src/features/companions.js` is an ES **module**, so it re-wraps `window.killMonster` AFTER every classic script — my wrapper is still in the chain and still fires, but the `__hrChron` marker is no longer on the outermost function. Never assert "is X hooked" by reading a marker off a live global in this codebase; chronicle.js keeps its own `_hooks()` registry and the test asserts that.

**Verify.** `node tests/run-smoke.mjs` → **363/363, 0 runtime errors**, stable across 3 consecutive runs (baseline on this branch was 346 → +17). `bump-version.sh --check` OK; did NOT bump. Browser on **:8176** via the `__HR_TEST_HARNESS__` seam: drove five milestone kinds through their REAL sources — `addXp` crossing 25, `killMonster` on the Lich, `unlockCompanion('beaver')`, `HearthriseRenown.celebrate`, and a homestead tier picked up by the sweep — then opened the panel **by clicking the bell**. Badge read 8 gilt, cleared to hidden on open; 10 rows rendered with real ages ("1 day ago", "5 days ago", "5 weeks ago"), the two undated ones under "Before the Chronicle"; the Recent tier showed `+3 Duskwood Log ×3` coalesced; Escape closed it; console clean (0 errors). Screenshots: badge, panel top, panel bottom, empty state.

**Known limitations, plainly.** (1) A Hunt clear names the tier from the clan's own ceiling, not the raid row's tier — the claim consumes the server row and does not hand the tier back; solo correctly reads "the Lone Hunt". (2) Castle tier-up records on the sweep ~1.5s after `tierUp()`, because the seat row is re-read asynchronously. (3) If a cloud restore ever brought back an older `chronicle` whose `seeded` is set but whose entries are missing, the next sweep re-dates those as "just now" — self-healing and harmless, but not perfectly honest; a stricter fix would need a per-entry provenance field I judged not worth the save weight. (4) The Recent ring dies with the tab, by design.

### 2026-08-09 · THE HOUSE IS A PLACE — room grid, room modals, and the double-build · branch `agent-homestead`

Two Tyler reports and three coordinator directives, one wave.

**"It let me just keep building the forge" — the root cause was a MISSING REPAINT, not a missing guard.** `refreshAll()` renders profile/inventory/skills/combat/shop and has never rendered the House (there are two `refreshAll` definitions in legacy.js and neither calls `renderHouse`; nothing else repainted after a mutation either). So the row kept the level, price and "Build" label it was painted with. Click two bought rung 2 at rung 2's price with still no acknowledgement; click four hit `if(!nx)return` — a SILENT no-op. Three real purchases at escalating cost, zero feedback, then a dead button, which reads exactly like a screen letting you buy the same forge over and over. **The save is NOT corrupted and no gold was lost:** the only two writers of `G.rooms` are `upgradeRoom` (advances by one, only when `levels[lv]` exists) and homestead.js's grandfather pass (writes the literal 1), so no live path can exceed the ladder. He owns what he paid for; he could not see it. Fixed: repaint at the mutation (`renderHouseSurfaces()`, deliberately NOT inside refreshAll — that fires on every kill and would fight the player's clicks), max refuses out loud in the STATE path, the tier gate now runs on EVERY rung (it ran only at lv 0 — harmless with three rungs, a hole the moment L4 needs a Manor), unknown ids refuse instead of throwing. `buildPlot` had the identical stale-row bug; fixed with it. Save migration v8→v9 clamps room levels to the live ladder as *insurance, not repair* — it only clamps down or up-to-zero, leaves unknown room ids alone, and skips entirely if `window.ROOMS` is absent.

**Phase 1 built: the House is the homestead's Clan Seat.** Rooms tab → grid of structures (owned = lit + gilt "Lv 3/5" badge + rung name; available = dashed outline; tier-locked = dim + lock + which property opens it) → per-room themed modal consuming `window.HearthriseRoomModal` **as published**, descriptor in / modal out, no clan vocabulary, `theme` the only pillar hook. `roomDescriptor(id)` is pure and DOM-free so the suite asserts the ladder rather than HTML. Eight interiors drawn with the castle's own global svg classes so the two pillars stay identical as tokens move. All ladders five rungs; L4 gated tier≥3, L5 tier≥4/5. Cellar repurposed per the §4 ruling via `registerBuffScaler('homestead.cellar')` — zero new machinery, zero migration, and `storage` (read by nothing, ever) is retired.

**THE FUSES ARE NOT WHERE THE SPEC PUT THEM, and my own test is why.** §8 specs the speed and rested clamps as one-liners inside `getBonus`. Built there, measured 0.8999 on prayerSpeed through a clamp that said 0.85 — **`getBonus` is a CHAIN of seven additive wrappers**, so a clamp in the base is escaped by every wrapper above it. A fuse that can be escaped is a false assurance in the code. Both moved to the point of CONSUMPTION: `speedClamp()` at all 10 sites that spend `ms × (1 − speed)` (including the `activities-grid.js` renderer TWIN — patch both or patch neither), and the rested cap inside `spendRestedCharge`, the one reader. The suite asserts this behaviourally (drive a 400% cook speed, read the committed `G.skillMs`) rather than by scanning source, because `startArtisan` is defined three times and a source scan tests the wrapper's shape.

**THREE P1s FOUND, two of them by the test I was told to write.**
1. **Room-cost deadlock (Tyler/coordinator).** Workshop L1 cost `normal_plank:15`; the only plank source is `saw_normal`; crafting is bench-gated on the Workshop. Fresh accounts could never build it. b213 fixed this class for TIER costs and never walked ROOM costs; spec §7 proves its new L4/L5 goods and *assumes* the live rungs. Now `{gold:700, normal_log:40}` (cost-side only — existing owners keep it) plus an **executable §7 proof** that walks every rung of every room against a reachability fixpoint. **My first draft of that proof PASSED the bug**: the Workshop is a tier-2 room, so at T=2 a naive walk counts the crafting bench as available and the plank cost looks fine *via the Workshop*. That circularity IS the deadlock. Rung 1 now excludes the bench the room itself provides, and the exclusion is itself asserted.
2. **The ESM merge silently eats legacy drop injections — live, ~80 builds old.** The proof reported Field Rations unreachable and was right. legacy.js pushed 11 drops onto `MONSTERS` at parse time; `main.js` then runs `unifyObject` = `Object.assign(legacyObj, esmObj)`, a PER-KEY overwrite replacing each whole monster object and discarding every push. Lost: 3 raw meats (so `cooked_wolf_meat`, therefore `field_ration` — a castle good the Clan Seat Storehouse also wants) and **6 recipe scrolls**, so six `gated:` recipes could never unlock. Moved to `src/data/monsters.js` where every other drop lives; b145's Phase-B suppression preserved and re-asserted. **FOR THE TEAM: this trap is general — any legacy-side mutation of MONSTERS/ITEMS/CROPS/SKILLS_DEF running before main.js is equally dead. I only fixed the entries in front of me; a sweep is warranted.**
3. **Costs were unreadable (Tyler's screenshot).** `_costPart` appended the item's display NAME *only in its no-artwork branch* — so every material with an icon rendered as a 15px picture and a bare number, the name suppressed by the thing meant to illustrate it. Name is never optional now, plus hover text naming the item and what you hold, plus met/short as colour (`--green`/`--red` — I had reached for a `--good` token that does not exist). Card faces carry the next rung's price as named text; modal ladders use the have/need checklist.

**The magnitude rebase (Tyler, binding, mid-build)** — "50% smithing? it should be like increments of 2%". All eight ladders retuned to the ratified scheme; **costs and levels untouched**, which is the half of §1's corollary that still stands and is frozen literally in a test. Duration exempt (not throughput power) so the Cellar keeps 20→100%. Library L4/L5 pay in allXP alone — the Rested potency payload is stated on the rung as *reserved for the rested rework* rather than shipped as a promise a player cannot feel. The three proc keys were unnamed by the directive; brought into the grammar at 4/8% for internal coherence and flagged for Designer ratification.

**Verify.** Smoke **352/352**, 0 runtime errors (336 baseline + 16). Every new guard confirmed to FAIL without its fix in two break-and-run batches (repaint removed → the double-build test goes red on the RENDERED dom; plank cost restored → the generic proof names the circularity; drops reverted → the merge guard fires). `bump-version.sh --check` green; **did not bump**. Browser on own server **:8173** through the harness seam, console clean: the three grid states mutually exclusive across all 8 rooms, Forge/Cellar/Shrine/Kitchen-max modals, the double-build walk (clicks 1-3 accepted at 800/3,000/12,000 with the screen moving each time, clicks 4-5 refused at 0 gold), mobile landscape with no horizontal overflow. **Two things I changed only after LOOKING:** the locked cards printed their lock reason twice (line + footer — reads as a rendering bug, not emphasis), and the first scene pass was unreadable because in the dark theme the wall (#1a150f) and the furniture (#090705) are eleven luminance points apart, so every room was an orange blob on black; the wall is now lifted toward its own firelight and furniture takes a warm rim.

**Known limitations.** (a) L4/L5 flourishes the spec describes but I did not build — the Garden's watering-window and seed return, the Shrine's bulk-bury, the Trophy Room's Collection Log display, the Rested cap raise. Those rungs pay in their headline key only; nothing advertises what is not there. (b) `field_ration` and `goldenroot_roast`/`moonbloom_elixir` in the Cellar/Kitchen L4-L5 costs are reachable but *deep* — they need cooking 22/65/92 and, for the last two, plot level 4-5. Legal by the proof, but the Designer should sanity-check the grind. (c) The room grid uses painted EXTERIOR building art where it exists and the drawn interiors elsewhere; the modal always uses interiors. Coherent (grid = structures, modal = the room you walk into) but the two art languages are visibly different, and Workshop/Shrine have no painted asset at all. (d) The card footer truncates a long gate sentence with an ellipsis; the modal states it in full. (e) Spec §0.4 claims the three b215 crops are unplantable and blocks the Garden ladder — **that is stale**, b223 fixed it, so the Garden shipped with its spec'd costs.### 2026-08-09 · RALLY PRE-SELECTION + THE 50% ABSENCE BAND · branch `agent-rally`
Tyler: *"allow users to choose which rally they plan to join that day; if they are offline, they will get 50% participation reward during the event."* Worktree `.claude/worktrees/manual-rally`. Files: `src/features/muster.js`, `supabase/migrations/2026-08-09-rally-preselect.sql` (new), `src/features/smoke-test.js`, `.claude/launch.json` (:8174 entry). **Untouched on purpose:** `world-events.js` (the b227 presence-gated blessing rework is a different layer and must stay that way — the blessing is the no-login-required fairness valve, the rally is the join-gated one), the b220 muster RPCs (read, never altered), `legacy.js`, CSS sheets.

**The shape.** A pledge is NOT a join. `G.rallyPledge` is a separate save slice from `G.muster` **on purpose**: the muster mirror is pruned at the UTC day roll, and the whole promise of half honors is "we'll settle it whenever you come back" — a player returning on Thursday still collects Tuesday's. At most one pledge is ever outstanding (`pledge()` settles the old one first), so the consolation can never accrue into a savings account.

**The no-double-pay proof — two independent locks, either sufficient.**
1. **The day must be over.** `dayCloseMs(dayKey)` = the end of the day's LAST window (13:45 UTC), not the first. Before that a live join is still possible, so nothing is owed. Client `pledgeOutcome` returns `hold`; server `world_event_absence_claim` returns `day_open`. This is the lock that catches the nastiest case: pledged slot 1, skipped it, then turned up for slot 13 — verified in-browser, pays the 1,500g chest and 0 consolation.
2. **The b220 join PK.** `world_event_joins (day_key, user_id)` already guarantees at most one join per user per day, so "answered live" is one unambiguous fact. A row → the pledge closes as `answered_live` paying zero. Client-side the same fact is latched in `adopt()` onto the *pledge* (not the mirror), because settlement can be days after the mirror is gone.
Plus: the payout is a conditional `update … where settled = false` with a checked `row_count`, on a table keyed `(day_key, user_id)`. A replay gets `already_settled`.

**Ownership rule (the cross-device trap I nearly shipped).** A pledge the SERVER registered is settled ONLY by the server; a provisional (local) pledge only locally. Without this, a signed-out client would pay half honors from a pledge the server still holds open, and the account would collect again on the next device. `settlePledge()` returns `hold` rather than guessing. Guarded by a test.

**Economy.** `ABSENT_BAND` = 750g + 1 gem + **0 seals**, derived as `SOLO_BAND × 0.5` and stated once more as constants inside the claim RPC. Against live play: base chest 1,500g/2 gems, ceiling 7,500g/10 gems/1 Rally Seal when the realm holds. Absence is **50% of the floor, 10% of the ceiling**, never a Seal (the Seal means the realm HELD — that needs people who were there), never a share of the community bar, and it costs the player their whole day's rally. Presence wins 2× at worst, 10× at best.

**Degradation.** All three RPCs feature-detected on the existing ten-minute negative-probe seam. Un-migrated or signed-out → a **provisional** pledge under identical rules, labelled in the card, the note and the toast — the same honesty pattern as the solo rally. Client ships first.

**Verified:** smoke **349/349**, 0 runtime errors, 0 console errors; `bump-version.sh --check` OK (no bump). Browser :8174 (worktree served directly; the preview tool's `launch.json` lookup reads the main repo, so `preview_start {url}` + a seeded dev session was the way in). Drove both seams through `_setSkew`: 00:30 pledge → changed slot → changed back → 01:10 lock (`locked`, no buttons render) → next-day 09:00 settle = **+750g +1 gem, once**, second settle pays nothing; and 00:30 pledge → 01:10 live join → chest +1,500g/2 gems → two days later settle = `forfeit`, total unchanged. A fabricated JWT correctly produced 401/PGRST301 → `fail` with no pledge written (a payout is never invented out of an error).

**Known limitations / handoffs.**
- The **server** path is proven only by the unit-tested reducers plus the migration's own `do $$` self-check (schedule, both locks, day-key parse/normalise). The RPCs themselves are unexercised until `2026-08-09-rally-preselect.sql` is run. **Whoever applies it: run it AFTER `2026-08-08-muster.sql`** — the self-check raises if `world_event_joins` is missing, because that PK is lock 2.
- Pledging is **today-only** (the server derives the day from `now()`, which is also what bounds the feature — you can only pledge on a day you were actually online). After 13:45 UTC the card honestly says tomorrow's rallies open at the day roll. If Tyler wants next-day pledging, that is a design call, not a patch.
- A provisional pledge does **not** upgrade to server-registered if the player signs in mid-day; it stays provisional and settles locally. Correct and labelled, but a future nicety.
- **Designer:** the pill now reads `Answering in mm:ss` when the next window is the pledged one. Its `.mp-lab` still says "RALLY" alongside `Rally in …` in the unpledged case — pre-existing b225 redundancy, deliberately not touched (guarded by the b220 pill test); worth a copy pass.

### 2026-08-09 · THE COMBAT STAGE — actions on the stage, reference in modals · branch `agent-combat` (worktree `manual-combat`)

**Tyler, twice, about one screen:** *"The eat food button is hard to read, and it needs to be closer to the character screen. Right now I have to scroll down to see it — that's crazy."* and *"The possible loot / DPS statistics should be modals that you click on near the enemy avatar, not a scrollable thing across the bottom."*

**Root cause — one structural fault, not two complaints.** The combat screen is a fixed stage (`.arena-vs`: portraits + HP bars) sitting above `#combat-area`, which is the card body and therefore **the only scrolling box on the screen**. Every other control rendered into it: `.combat-xp-forecast` (injected at the top by `injectCombatExtras`), the six-tile `.calc` grid, the combat log, `.cbt-food`, and the `.combat-drops-list`. Measured with a real fight running: **735px of content in a 441px box at 1440×900, and 796px in a 91px box at 900×760.** The Eat button rendered LAST, so the control that stops you dying sat ~470px below the fold *during combat*. "Hard to read" and "scroll down to see it" are the same bug seen from two angles.

**The rule I implemented, which is what should survive this change:** on the combat screen an **ACTION belongs to a fighter and is drawn beside that fighter, in the region that cannot scroll**; **REFERENCE belongs in a modal** and costs a click instead of permanent screen height. Eating is yours → Eat under YOUR HP bar. Sizing up the foe is about them → Loot / Stats under THEIRS.

**Files.** `src/features/combat-render.js` (new `HearthriseCombatHud` — paints both action slots, owns both modals), `src/legacy.js` (combat region only: two mount `<div>`s in `ensureArenaVs`, a `HearthriseCombatHud.refresh()` call on the 200ms arena tick and at the end of `renderCombat`, `.calc`/drops-line/Eat removed from `renderCombat`, `injectCombatExtras` + `rarityClass` deleted, `WEAPON_TYPES`/`COMBAT_BALANCE` published), `src/styles/combat-hud.css` (**new, loads last**), `index.html` (one `<link>`), `src/features/smoke-test.js`.

**Three things worth remembering.**
1. `COMBAT_BALANCE` had **no `tickMs` key** while five readers probed for it and silently fell through to their own `|| 2400`. Added the key and routed both `setInterval(combatTick, 2400)` sites through it — the swing interval now has one answer. Same number; not a balance change.
2. The HUD reads `getPlayerCombatRolls` / `getMonsterCombatRolls` / `getWeaknessInfo` rather than re-deriving. A stats panel that disagrees with the fight it describes is worse than no stats panel, and the smoke test pins the modal's numbers to the engine's rolls so a future divergence fails.
3. The action slots repaint on a **200ms** tick, so both slots **diff before they write** (`mount.dataset.sig`). Replacing the node every tick cancels a press mid-click — a button you cannot reliably press is a worse bug than the one being fixed. The click handler is delegated from `.arena-vs` and the "already wired" flag lives on the **element**, not in the module closure.

**Two pre-existing layout faults fixed in passing, because they were spending exactly the height the Eat button needed** (both ≤1180px, both one rule in the new sheet): (a) `legacy.css` hides `.combat-loadout` below 1180px but `audit-overrides.css` declares its column track with `!important` and no media query — **320px of empty painted column** beside the monster list, 340px beside the arena in combat; (b) in combat, `.csb-meta` is `flex:1; min-width:0` next to four `nowrap` style buttons, so below ~1180px it is crushed to ~100px and the style ribbon stacks one word per line at **270px tall** — a third of a 760px window.

**The art director's 420px landscape clip is fixed.** `#panel-combat.active` is declared `display:grid; overflow:hidden` with `!important` and **no media query** in `audit-overrides.css`, so it outranks the unweighted `#panel-combat.active{display:block}` in legacy.css's phone block — the mobile rule was always there, it simply never won. Measured on pristine main at 880×420: `display:grid, overflow-y:hidden, scrollHeight === clientHeight (284)` with the overflow swallowed inside the grid children. After: `display:block, overflow-y:auto, scrollHeight 598 / clientHeight 284` — **314px of content that is now reachable.** This is the one place in the new sheet that uses `!important`, and it is undoing one.

**Verify.** Smoke **333/333** (331 base + 2 new), 0 runtime errors, `bump-version.sh --check` OK, **no bump**. Browser on own static server **:8167** with real fights: Eat measured in-viewport at **1440×900 (y 408–455)** and **900×760 (y 401–448)**; `#combat-area` no longer scrolls at either (382/382 and 193/193, was 735/441 and 796/91); real click on the Eat button heals 2→10 HP; both modals open from the enemy chips, carry every drop with its rate and the full combat maths, close by scrim and by X, and neither overflows the viewport at 1440×900 / 880×420 / 420×820; the modal closes itself when the fight ends. `findUiOverlaps()` **byte-identical to pristine main** at 1440×900, 1280×800 and 900×760 (the one hit at 900×760 is the pre-existing chat-pill-over-bottom-nav pair, present on main). Console clean. Longest Provision in the game ("Eat Cooked Panther Meat") measured at 200×48 with no overflow.

**Handoff — Art Director.** New scoped sheet `src/styles/combat-hud.css`, loaded after `clan-seat.css`. It reuses `.combat-drop-row` + its five rarity bands from `legacy.css` inside the room modal (those band colours are the game's drop-rate vocabulary; re-declaring them here would be a second copy that drifts) and neutralises only that class's own chrome — fill, radius, padding — keeping the band. **Note there are two rarity systems in the codebase and they mean different things:** `.r-common…r-legendary` = *how often this drops*, `RARITY`/`itemRarity()` = *how good this item is*. The drop table uses the first, deliberately.

**Flagged, not fixed (deliberate — three shared sheets, four agents editing them concurrently this wave):** removing the strip left dead CSS in files I should not be editing mid-wave — `#combat-area .calc` (audit-overrides.css ~777-780), `#combat-area .calc > div` (theme-cozy.css ~2306), `.combat-xp-forecast` + `.cxr-*` (legacy.css ~2486-2495), and the `.combat-drops-list` container (legacy.css ~2497). ~20 lines total, zero runtime cost. Delete after integration, in one pass, when the sheets are not contested.

**Known limitations.** (1) The Loot modal has **no icon column**: 35 of the 59 items that drop in the game have no painted art, and the alternative the old strip used was an emoji, which the Final Directive forbids. Add the column when the asset coverage exists. (2) At ≤640px `HearthriseRoomModal` goes full-bleed, so there is no scrim to click and the X is the only dismissal — inherited from the shared component, not introduced here. (3) `.combat-log` is `flex-direction: column-reverse`, so now that it grows into the freed space a short log sits at the bottom of its box with empty room above. That is the chat idiom and it fills in within a minute of fighting.### 2026-08-08 · TWO SMALL, SHARP FIXES — stale "Offline" badge + avatar-is-the-affordance · branch `agent-smallfix`
Two Tyler directives, worktree `.claude/worktrees/manual-smallfix`. Files: `index.html`, `src/legacy.js`, `src/network-status.js`, `src/styles/legacy.css`, `src/features/identity.js`, `src/features/smoke-test.js`, `.claude/launch.json` (added the :8172 preview entry). **Untouched on purpose:** `src/net/auth.js` / `#status-pill` (a separate, correctly-live indicator — see below), `src/features/character-page.js` (identity.js's existing `decorateCharacterPage()` hook already owns the portrait node; no template change needed there).

**#1 root cause, exact.** `#net-status` (the sidebar-foot indicator) was driven by `legacy.js updateNetStatus()`, which gated on `NetClient.online()` — `navigator.onLine && !!ENDPOINT`, and `ENDPOINT` two lines above is **hardcoded `null`** (a pre-Supabase mock-backend relic, comment literally says "set to ...later"). So the sidebar foot read "Offline" **permanently**, for every player, signed in or not, connected or not — the function ran once at `boot()` and from `NetClient.signIn`/`signOut`, neither of which the real auth flow (`src/net/auth.js`, wired to actual Supabase) ever calls. `#status-pill` (topbar) is a *different* indicator, owned by `auth.js renderAuthUi()`, correctly reflecting the live session — that one was never broken and I left it alone.

**The fix.** Ownership of `#net-status` moved entirely to `src/network-status.js` (already the module tracking real connectivity for the floating banner). `updateNetStatus()` no longer touches the element at all. Presentation, per the ruling "connected is the normal state, not a status": default markup ships `hide`d; `network-status.js`'s `updateNavFoot()` hides it whenever `mode==='ok'` and reveals an amber "Reconnecting…" (new `.dot.warn`, off `--gold-2`) otherwise. Detection got a real upgrade, not just a rewire: `probeHost()` does a no-cors `HEAD` against the **actual Supabase host** (`HearthriseSupabase.getConfig().url`, 5s `AbortController` timeout) — `navigator.onLine` only means an interface is up, not that the backend is reachable, so the `online` event now **confirms** via the probe before declaring recovery (a captive-portal wifi still fires `online`), and a 4s background poll runs while disconnected so the badge clears itself even if the browser never fires `online` at all.

**#2 — "clicking the icon should upload an avatar."** The b221 affordance was a text bar (`Upload/Change portrait`) pinned to the bottom of the Character-page portrait; the topbar avatar had none. Both surfaces now: the portrait *itself* is `role="button" tabindex="0"`, click or Enter/Space opens the same `ensureFileInput().click()` pipeline through one new shared trigger, `openAvatarPicker()` (exposed on `window.HearthriseIdentity`, no fork). Character page: `decorateCharacterPage()` wires the (fresh-per-render) `.cr-hero-portrait` node directly, guarded by `data-hr-clickable` for the one path where it re-runs without a re-render (post-upload). Topbar: new `decorateTopbarAvatar()`, called from `refreshUi()` (fires on every avatar-affecting path — boot, upload, clear, remote hydrate) since `.player-avatar` is a static index.html node whose `<img src>` is the only thing ever swapped; wires once, refreshes the tooltip label every call. The existing bottom-bar button's `stopPropagation()` keeps a click on it from double-opening the picker via bubbling to the new container listener — verified with a call-count spy, not assumed.

**One real bug caught by browser verification, not by the tests.** `src/styles/art-direction.css` sets a baseline `body[data-theme] .player-avatar` box-shadow at CSS specificity (0,2,1) — one selector heavier than a bare `.hr-id-clickable:hover` (0,2,0). The topbar hover ring silently never painted; `getComputedStyle` after a real Playwright hover showed the exact same box-shadow idle vs hovered. Fixed by pairing the class with each host selector (`.player-avatar.hr-id-clickable:hover, .cr-hero-portrait.hr-id-clickable:hover { ... }`, specificity (0,3,0)) — wins outright regardless of load order. Re-verified: both surfaces now produce the identical ring (`rgb(20,17,12) 0 0 0 2px, rgb(227,199,126) 0 0 0 4px`).

**Verify.** `node tests/run-smoke.mjs` → **333/333, 0 runtime errors** (331 baseline + 2 new: one drives the real `offline`/`online`-shaped state machine end to end including the legacy-no-longer-writes regression, one spies on the shared file-input's `.click()` to prove both surfaces — plus the existing bottom-bar button — reach the pipeline exactly once, never twice via bubbling). `bump-version.sh --check` OK, did NOT bump. Browser: own static server **:8172** (added to `.claude/launch.json`), verified through the same `window.__HR_TEST_HARNESS__` seam `run-smoke.mjs` uses (a real account-walled page cannot be reached without credentials, which are out of bounds to enter) — sidebar hidden while connected (screenshot), amber "Reconnecting…" on a dispatched `offline` event (screenshot), both hover rings painting the correct gold ring (screenshot + computed-style check), `role="button"`/`tabindex="0"` present on both nodes, console clean throughout. Also confirmed on the plain (un-bypassed) gate page in the shared Browser pane: console clean pre-wall.

**Known limitations.** `#status-pill` (topbar, next to the player name) currently reads "Offline" in this sandboxed dev environment because it depends on a CDN import (`cdn.skypack.dev/@supabase/supabase-js`) that has no outbound path here — that is a pre-existing, environment-specific condition on a different indicator, not something this change touches or should touch (out of my assigned surfaces). The reconnect poll is a plain `setInterval`, not exponential backoff — fine at 4s/disconnect-only, would want backoff if extended to a background health-check while connected (deliberately not added — scope discipline, and it would mean every player's browser pinging Supabase every N seconds forever).

### 2026-08-09 · b227 — the calendar IS the online bonus · branch `agent-presence`

**Brief:** DECISIONS *"Presence rework: blessings are presence-gated; flat +12% removed"*.

**THE OFFLINE AUDIT VERDICT: yes, blessings leaked into offline — completely.** `world-events.js`
wraps `window.getBonus` additively, and `processOffline()` replays through the same
`doSkillAction` / `doArtisanAction` / `addXp` / `applyGoldFind` the live loop uses. Every catch-up
was paid at the day's and week's blessing. **And the naive gate would have reproduced it exactly:
`isPresent()` is TRUE during a catch-up** — `processOffline()` runs inside `loadLocal()` on a
visible tab with `_lastInputAt` freshly initialised and an activity set. b226's own flat ×1.12
leaked into offline grants for precisely this reason (it multiplied every `addXp` inside the
replay). Hence the **replay latch**: a depth counter held across the whole simulation, released in
a `finally`; `blessingsApply() = !inOfflineReplay() && isPresent()`.

**Second leak, subtler: the SPEED keys were baked.** `G.skillMs` was computed once at
`startSkill()` / `startArtisan()`, and `processOffline` divides elapsed time by it — so a session
begun under a Gathering Surge carried blessed speed into the night, and an AFK player kept it too.
Now one shared `activityIntervalMs()` is read by the live loop, a per-action `retimeActivity()` and
the offline replay (which re-derives inside the latch). Free side-fix: buying a tool or a room
mid-session applies on the next swing instead of the next restart. Also de-duplicated the artisan
timer arming, which existed twice in `legacy.js` and could have drifted.

**Not leaks, checked:** `calcCatchup()` is display-only since b214 (grants nothing); farm harvest
reads `farmYield` at click time, which is always a present action — so a farm blessing pays on the
harvest you take, by design.

**Pool:** 9 daily × 6 weekly, ten wired keys. Added goldFind (Open Coffers / King's Bounty) and
noBurn (Steady Fire) families; Grand Fair 10% → 12% (Tyler's number). Removed the dead `glyph:`
emoji field from the data and exported `EVENT_GLYPH` so Home and Events read ONE map. **`rareDrop`
deliberately excluded — no `getBonus('rareDrop')` consumer exists** (it is an equipment/pet item
stat only); a pool entry for it would be a ghost promise of the exact kind b222/b225 had to fix.

**Tests:** 330 → 337. Rewrote the b204 world-events test (bonus now travels *conditionally*) and
replaced the b226 `presence is ×1.12` test with the new contract — deliberately stricter, an exact
equality (`present grant == absent grant with no blessing`) rather than the old ratio. Added a
harness seam `HearthriseWorldEvents._force({daily, weekly})` so tests and browser checks can pin a
KNOWN blessing instead of asserting against the wall clock.
### 2026-08-09 · QUEST NAVIGATION — "take me to the area the quest is asking for" · branch `agent-quest-nav`

Audit finding #2, targeted slice (NOT the two-to-do-list merge). Tyler: *"if it's asking me to catch fish, take me to the fishing section."*

**What was actually wrong — three separate dead ends, not one.** (1) The Quests modal had **no navigation at all**: it named a task and offered only Claim. (2) Home's `questRoute()` was a private regex table keyed on the task LABEL, whose fallback was `View` → `openQuestsModal()` — the audit's exact complaint, a button that opens a window not containing the quest you clicked; its gold rule also navigated to `market` two builds *before* a market panel existed. (3) The milestone row's `deepLink` did the same modal-open trick.

**The fix: one derived resolver.** New `src/features/quest-nav.js` — `questDestination(goal) → {tab, skillId, detail, verb, label, glyph, via}`, total (never null). **Derived, not hand-tagged** — no pool entry grew a `destination:` field (the b220 taxonomy lesson). Layers, strongest first: `goal.source` (what the goal *measures*) → `goal.type` (`updateDaily()`'s existing action vocabulary) → bounty shape → the goal's own words → skills-grid fallback. The gathering third of the source table is **inverted from `window.SKILL_ACTION_STAT`**, newly published from `doSkillAction()`'s old inline literal — one list, so adding a gathering skill wires its counter *and* its quest navigation in a single edit. The artisan **lane** is matched only against `HearthriseArtisanCat.groups(skillId)` (the LIVE category list), so a renamed lane degrades to "no lane" instead of persisting a dead key. Arrival writes `_artisanCat[skill]` *before* `openSkillDetail` so the right lane paints on the first pass instead of flashing the default.

**Wired:** modal rows (Go button + whole row, `[data-goto]`, registered after the claim handler and never present on a claimable row — one primary action per row; closes the modal, because an overlay over the destination is the same dead end), Home's Next-up cards, and the milestone deepLink. Claim untouched. The strip's chips are **not** wired — `theme-cozy.css:2111` hides `.global-quests-strip` entirely (the topbar Quests button replaced it in b224), so per-chip handlers would be dead code; the whole-strip → modal click stays.

**Two real bugs found while wiring, both fixed (both in the ladder this task is about).**
- **`window.xpForLevel` has never existed.** `profile-launchpad.js` has guarded on `typeof window.xpForLevel === 'function'` since b138, so the entire **SKILL half of Home's "Next up" milestone has never run once** — the closest-to-levelling skill, the thing an idle game's home screen most wants to point at, was silently unreachable and the row could only ever show a quest. Added next to `levelFromXp` (same maths `admin.js` already inlines). Verified in-browser: the row now renders "Fishing Lv 4 → 5 · 97%".
- **`var sid` closure in `getNextMilestone()`.** Function-scoped, so every skill `deepLink` shared one binding and read the loop's final value — Train always opened **Bounty Hunter**. Never noticed because of the bug above. `let` per iteration. Regression test added.

**Verify:** smoke **335/335**, 0 runtime errors (330 baseline + 5). New tests: resolver totality over every live pool (zero fallbacks, and the fallback still reachable for an unknown goal), the type→destination table as shipped, arrival (right panel AND right skill AND right lane chip), the modal Go button end-to-end, and the milestone-Train regression. `bump-version.sh --check` OK; **did not bump**. Browser on :8166 (harness seam), 9 goal types clicked end-to-end: `fish`→Fishing detail · `gather_logs`→Woodcutting · `mine_ore`→Mining · `cook`→Cooking w/ Provisions lane · `kill_any`→panel-combat · `plant`→panel-farming · `gold_500`→panel-market · `level_up`→skills grid · Home `smithed`→Smithing/smelting lane, `harvest`→farm, `gather`→grid. Console clean.

**Design pass:** Go is the quiet ghost button, Claim keeps the lit gilt slab — the claimable reward stays the only lit object on a quest row. Gave `.qm-q-go` + `.qm-q-claim` one shared `min-width` because the action column was ragged (three different x positions in one list). New CSS is token-derived (`color-mix` off `--gold-2`); the hardcoded gilt above it is pre-token debt I did not rewrite.

**Known limitations.** (a) A grid destination (`level_up`, generic `gather`) lands on the skills tab with whatever detail was last open still showing — closing it would need new nav machinery, which was explicitly out of scope. (b) The resolver reads a bounty's shape but nothing *renders* bounties as quest rows yet, so that branch is test-covered, not player-visible. (c) The two to-do lists (`DAILY_TASK_POOL` vs `DAILY_GOAL_POOL`) are still two — this task deliberately only made both of them navigable. (d) Artisan counters (`stats.cooked/smithed/crafted`) are still written inline at two call sites rather than through `SKILL_ACTION_STAT`; unifying them touches the live economy path and did not belong in a navigation change.

**Also touched (one line, same file as my tests):** the b220 artisan test's `finally` restored `window.activeTab`, which is a legacy `let` and therefore **not on window** — `showTab(undefined)` was a no-op. Added `|| 'profile'`. Same class of silently-inert nav restore.### 2026-08-09 · LIVE HOTFIX — "it's asking me to choose a name I already have" · branch `agent-login-flow`**Root cause, exact.** `identity.js mustPrompt()` answered *"does this account have a name?"* from the LOCAL record only. That record is written by `adopt()` and by nothing else — i.e. only by a claim **this browser performed**. Tyler's claim reached the server by a different route entirely: `display_names.canonical = 'khemphill22'`, `claimed_at 2026-05-03T21:38Z`, which is his `profiles.created_at` — **section 4 of the unique-names migration backfilled it**. No client ever ran `adopt()`, so the local record was empty, so a player who has owned that name for three months was shown the first-run "Choose your name" modal. Verified by a READ-ONLY REST probe against production (`display_names`, `profiles`, and the `user_id=eq.<uid>` filter the fix uses — all 200, all confirmed). **The backfill makes this the default for the entire existing player base, not an edge case** — and it recurs on any second device or after clearing site data.

**What b221 got wrong against its own contract.** Its comment promised *"re-claims silently once the RPC exists; the player is re-prompted only if someone took it meanwhile."* That promise is `reconcile()`, and `reconcile()` only ever runs when `rec.name` is already set. With an empty record there is nothing to reconcile, so the silent path was unreachable and the modal was the only outcome. b221 treated **ignorance** and **absence** as the same state.

**The fix.** `identity.js` §5b: one memoised GET of `display_names?user_id=eq.<uid>` per session (anon-readable, `for select using (true)`), reduced by a pure `reduceServerName()` in the same shape as the file's other reducers. `found` → adopt silently as `confirmed` (record + `G.playerName`), no modal. `none` → prompt. `unknown` → **silence**: a missed prompt costs one login and the Character screen still offers "Choose a name", while a wrong prompt takes the game away and invites a rename. `shouldAdoptServerName()` is the policy: a **provisional** local name always wins (the player chose it, `reconcile()` is claiming it — overwriting would silently undo a rename), a differing **confirmed** one loses to the server (another device renamed). `owedPrompt()` is now true while the read is IN FLIGHT too, bounded at 15s, so the welcome sheet waits instead of opening in the gap.

**Two more real defects found by WALKING the sequence in a browser rather than reading it.** (1) `daily-reward.js`'s blocker list never contained `.hr-id-scrim` or `#hr-post-signup-modal` — the once-a-day sheet opened straight on top of both, 1.0s later. Exempt since b169; every other first-run flow already named them. (2) The mirror: `identity.js FRONT_DOOR` never contained `.hr-dl-scrim`, so with the daily sheet up the name modal landed on IT. Both directions are now mutually exclusive and whichever is ready first goes first — verified that dismissing the daily sheet still delivers the deferred name prompt, one modal on screen, never two.

**Seamlessness.** `account-gate.js` replaced its flat `setTimeout(reload, 220)` with `whenSessionPersisted()` — it waits for the **fact** (the cached session on disk, the same predicate the next boot's `decide()` reads) rather than for a duration. Faster in the common case (resolves on the first poll) and correct in the slow one, where 220ms meant the reloaded page met the wall again and the player signed in twice. `auth.js`'s `onAuthStateChange` used to delete that cached session on **any** event arriving without one — an `INITIAL_SESSION` replay, an unresolved refresh, a blip — which evicted a signed-in player back to the wall on their next load. Lifted to a pure exported `decideSessionEvent()`: only `SIGNED_OUT`/`USER_DELETED` clear it.

**Falsified, so not "fixed".** I expected the wall to paint on top of an already-visible game shell (`account-gate.js` sits at index.html:738, ~610 lines below `<body>`). Measured it: FCP at 208ms, the gate ran at 204ms, `.app` was already `visibility:hidden` at first paint. The classic scripts above it block the parser, so there is no flash and no head-level pre-hide was warranted. **Did not add the risk.**

**Drive-by outside my lane, flagged not buried.** `b225: the Kitchen is the producer of noBurn` asserted an ABSOLUTE `getBonus('cookSpeed') === 0.25`. `window.getBonus` is wrapped additively by world-events/companions/clans/clan-seat-ui/muster, and the daily/weekly pool contains Feast Day (+0.30 cookSpeed) and Guild Works (+0.20) — so the team's merge gate went red or green **on the UTC date alone**. It was red when I started and green an hour later without a code change. Now measured as a delta. A gate that flips on the calendar is worse than no gate.

**Verification.** `node tests/run-smoke.mjs` → **315/315, 0 runtime errors** (308 baseline + 7 new b226 guards; the flaky b225 cooking test is one of the 308 and is now deterministic). `bump-version.sh --check` green, no bump. Browser walk with a stubbed supabase-js + routed REST, three scenarios, before-tree vs after-tree — sequences in the handoff.

**Known limitations.** The read is one GET per boot; a player who renames on device B sees it on device A only after A's next boot (no realtime subscription — deliberate, it is not worth a channel). `post-signup-welcome.js` still renders in retired cozy-light literals (`#fff8e2`) — visual domain, not mine, but it is the ugliest screen in the login sequence. The b225 `b226: cooking marks its tile active` test is `async` inside a synchronous runner, so its assertions cannot fail the gate — not mine to fix on a hotfix branch, but it is a hole.

### 2026-08-09 · THE PACING RETUNE — 8-week first 99, daily offline budget, +12% presence · branch `agent-pacing`
The whole `docs/design/pacing-overhaul.md` package at Tyler's re-anchor (56 days, not 28). Derived table + arithmetic published as **Appendix A** in the spec; Designer ratifies at integration.

**Constants:** `PACE = { xp: 0.39, actionMs: 1.60 }`. Day model 12h budget + 2.5h × 1.12 = 14.8 eff h/day; 56 × 14.8 = 828.8h against the spec's ratified 120.5h baseline → F = 6.878; holding actionMs at 1.60 leaves `PACE.xp = 1.60/(6.878 × 0.60) = 0.39`. Realised 56.0 / 56.6 / 54.0 days (WC/MI/FI) at 0% allXP — within 4.9%, which is the §4.1 curve correction doing its job.

**The one architecture call I made against the spec's letter.** §4.1 said publish final XP in `gathering.js`. That freezes the pacing dial into 22 data rows, and this doc has already been re-anchored once before a single player saw it. So: **curve correction in data (a balance statement about the rungs), `PACE.xp` live at one choke-point (a speed statement about the game).** `book × 0.55` reproduces §4.1's published table exactly, so the spec's arithmetic is untouched. The cost is that a card would print a book value — paid for by routing **every** XP/duration/rate readout through `pacedXp()` / `pacedActionMs()` / `actionRate()`.

**That cost was real and I nearly shipped it.** Browser verification caught the activity bar advertising **18,000 xp/hr** while woodcutting ticked at 5,250, and tiles reading "15 XP · 3.0s" for an action paying 5 XP every 4.8s. Four separate renderers each did their own book-value arithmetic: `activities-grid.js` tiles (the live `renderSkillDetail`), legacy.js's shadow copy of the same tiles, `_activityXpHr()`, and `gatherRates()` in both character-page files. **Lesson for the team: `renderSkillDetail` and the tile builders exist TWICE — `features/activities-grid.js` overrides legacy.js's copy at boot. Patch both or you patch neither.** There is now one calculator, `window.actionRate(skillId, action)`, and a test that a quoted rate equals a real grant.

**Rulings §11 asked me for.** (1) Presence sits OUTSIDE the additive `allXP` fuse, multiplicative — confirmed; it is a mode multiplier, not a perk, and inside the block it would blow the ≤0.60 fuse for a bonus nobody earned. (2) `renownHigh` ratchet: shipped, one number, every rank decision reads `effectiveRenown()`. (3) **The daily budget wants a watermark, and it got one.** `G.offlineBudget = {dayKey, usedMs, at}` — `at` is the exact instant already accounted for, advanced on EVERY call (even when nothing was running, because the wall-clock passed either way), same shape as Rested XP's `restedAt` and for the same b214 reason. `saveLocal()` keeps `at` level with `lastSeen` during a live session, or a 3-hour evening of play would be charged as an absence.

**Also shipped:** `G.skillMs` now stores the tool-adjusted interval (§1.6 — a straight buff to geared players offline); farming exempt from `PACE.xp` with crop XP ×14 (99 in 8.2 months, was 9.6 years); `VENDOR_RAW_RATE = 0.20` at one `vendorPrice()` choke-point with `raw` **derived** from every gathering `prod` so a future rung cannot be missed; Mithril `ms` 9000→8000; per-skill gather counters; qty `[1,1]` on low tiers; renown 10→14 / 600→900 + ratchet; Founder's mark on `createdAt`.

**Two pre-existing bugs found and fixed while in the files.** (a) `item-ux.js`'s quick-sell slider paid `v × 0.5` while every other sell button in the game paid full `v` — the same item fetched two prices depending on which control you pressed. All six sell paths now read `vendorPrice()`. Net effect on crafted goods: that one path goes 0.5v → 1.0v. It creates no new exploit (the craft-to-vendor margin already filed in CONFLICTS was always computed at full `v` via `invSellAll`), but **it is a semantic change the Designer should see** — flagging rather than burying it. (b) The daily/weekly/achievement gather goals all read item-specific `collection.*` counters, so a Duskwood chopper scored 0 on "Chop 500 logs". Switching to `stats.chopped/mined/fished` would have **zeroed real achievement progress**, so save-migration v7→v8 **seeds them from the collection log** (a cumulative lifetime count). Nobody loses a step; stuck players gain hundreds.

**Verify:** smoke **322/322**, 0 runtime errors; `bump-version.sh --check` OK, no bump. Every new test confirmed to FAIL without its fix, in four break-and-run batches (qty / mithril / raw flags / renown weights / goal sources; skillMs / presence / founder gate / vendor rate; budget cap / farming exemption / addXp pacing / actionMs; ratchet). **One test was too weak and I found it by breaking the code**: the budget test used literal 9h gaps, which is not a violation for a player whose cap is 18h — it now sizes gaps as a fraction of the live cap. Browser (own server **:8163**, harness seam): chopped 60s → 12 actions, 84 XP = exactly 12 × 7, `G.skillMs` 4800ms, activity bar 5,250 xp/hr against a derived 5,250, tiles "5 XP · 4.8s", presence note renders and **dims to "+12% present — idle"** when the 10-minute window lapses (grant 480 → 429 = ÷1.12), console clean.

**Existing tests retuned, honestly.** Three offline tests moved from `G.lastSeen = now - 2h` to a `setAway(h)` helper that drives `G.offlineBudget.at` — not a loosened bound, a corrected one: the watermark IS the clock now, and a test that only moved `lastSeen` was asserting against a field the engine no longer reads. The b225 burn test asserted `burnXp === CF.burnXp(rec)` (8); a burn is a rate, so it now pays `floor(book × PACE.xp)` = 3. Expectation derived from the same dial rather than pinned to 3, because the relationship being guarded (a burn pays the consolation fraction, never the full cook) is what matters and 3 will rot at the next re-anchor.

**Known limitation, filed not fixed (Appendix A.7):** an XP-side stretch cuts items per *hour* but raises the total item count for a 99 (WC 50,705 → 216,020). §6.3's Phase-2 sink scaling is now load-bearing rather than a nicety.

Did NOT bump build version / CHANGELOG (Coordinator does at integration). §8.2's daily/weekly *targets* and the in-game release note are Phase 2 / Designer.
### 2026-08-08 · THE CAMPFIRE RULING — cooking ungated, the open fire burns · branch `agent-campfire`
Hotfix for the binding product-owner ruling (DECISIONS 2026-08-08; `homestead-deepening.md` §2 amendment). Beta testers were walled out of cooking at the tier-1 camp.

**What was gated, and what I removed.** The gate is ONE call: `startArtisan` (legacy.js block 21) → `HearthriseHomestead.hasWorkbench(skill)`, backed by `WORKBENCH = {cooking:'kitchen', smithing:'forge', crafting:'workshop', prayer:'shrine'}`. I did **not** delete the cooking→kitchen mapping — three other readers need it (the grandfather pass that restores a veteran's Kitchen, the `cookSpeed` lookup, the House copy). Instead `hasWorkbench` short-circuits on a declared `UNGATED = {cooking:true}`, so the exemption is greppable and can't silently spread. Forge / Workshop / Shrine verified still gated in the browser.

**The curve as shipped (v1, Designer owns retuning).** `burnChance(recipe, cookingLevel, noBurn) = clamp(0.25 − noBurn − 0.01×max(0, lv − recipe.req), 0, 0.25)`, pure and DOM-free in the new `src/features/cooking-fire.js`. Kitchen rungs produce `noBurn` 0.13 / 0.19 / 0.25 → **25% open fire, 12% / 6% / 0%**; mastery is −1pt per level over the recipe req, stacking, so 25 levels over req is burn-proof on the open fire too. Burn XP = 25% of the recipe (floor 1). Burn consumes the ingredients and yields one generic `burnt_food` (v:1, no `heals`/`foodClass` → `foodClassOf` null → auto-eat can never spend it).

**`noBurn` finally has a producer.** It was one of the six ghost bonus keys (§0 finding 2) — listed in the House panel, produced by nothing. Room rungs gained an optional secondary bonus map `bx:{}` that `getBonus` reads alongside `bk`/`bv`, because the Kitchen now sells two things off one rung and a single bk/bv pair can only express one. A guard test asserts `ROOMS.kitchen.levels[i].bx.noBurn === KITCHEN_NO_BURN[i]` so the two tables can't drift.

**One number, three surfaces.** `cookBurnChance()` is the only reader of live state; the cook, the offline replay and the "Burn risk: N%" line all call it, so what the player is shown is by construction what is rolled. Offline uses the same `doArtisanAction` with `{silent:true}` — burns are counted into `lastOfflineSummary.burnt` and reported once instead of queueing thousands of toasts.

**Quest honesty:** a burn never ticks `stats.cooked` / `updateDaily` / `updateQuest`, so "Cook 5 dishes" counts successes only. Proven: 40 forced burns → progress 0; 5 forced successes → 5/5 done. No deadlock — raw ingredients are infinitely gatherable.

**Found while browser-verifying (real bug, fixed here).** `renderSkillDetail` memoises on an `activeKey` that did not include `noBurn`, so building or upgrading a Kitchen left the OLD odds on screen until some unrelated event changed the key. A live number behind a stale cache is worse than no number. `noBurn` joined the key in **both** renderer twins (legacy block 27 + `features/activities-grid.js`). Regression test included.

**Also fixed:** `b217: cooking progresses daily + quest trackers` cooked 3× at Kitchen L1 and asserted exactly 3 — a 12% coin-flip after this change, i.e. ~1-in-3 flaky for a reason unrelated to what it tests. Pinned to the burn-proof Kitchen L3.

**Verify.** Smoke **302/302**, 0 runtime errors, stable across 3 consecutive runs (294 baseline + 8 new). `bump-version.sh --check` OK, no bump. Browser gate on own static server **:8162** through the `__HR_TEST_HARNESS__` seam, real `index.html`, console clean (0 errors): fresh camp (tier 0, `rooms:{}`) starts a cook — 40 cooks **32.5% observed**, 5,000 cooks **24.56%** (level pinned; the 40-sample is just variance on n=40); Kitchen L1 **11.05%** / L2 **6.05%** / L3 **0.00%** over 2,000 each; +6 levels on the open fire **18.4%** (predicted 19%), +25 levels **0.00%** over 500; burn toast reached the b219 queue and coalesced (`x13`); Burnt Food in the bag, v1, `foodClassOf` null, `bestProvisionId` refuses it; burn XP 8 vs success 33 (0.242 ≈ the documented 0.25). Screenshotted the camp cooking screen (risk line legible under the inputs row, `--red` token) and the Kitchen-L3 screen (no risk line at all).

**Files:** new `src/features/cooking-fire.js`; edited `index.html` (one script tag, outside the nav region), `src/features/homestead.js`, `src/features/activities-grid.js`, `src/data/items.js`, `src/legacy.js`, `src/features/smoke-test.js`. **Untouched on purpose:** all CSS (two agents hold it — the risk line reuses `.at-meta` + the `--red` token inline), `nav-consolidation.js`, `src/net/*`, `DECISIONS.md` / shared coordination files.

**Notes for the Designer.** (1) Because relief is per-level-over-`req`, the burn is a *frontier* mechanic: you burn on food you have just unlocked and stop burning on food you have outgrown (shrimp is burn-proof at cooking 26). That is the genre-standard shape and matches "a nuisance that fades, not a wall", but it does mean the 25% headline is only felt on new recipes. (2) The burn-risk line currently also renders on level-LOCKED tiles; accurate, but if it reads as clutter, gating it on `unlocked` is a one-line change in both twins.

### 2026-08-08 · THE ACCOUNT WALL — accounts are required, no account-less play · branch `agent-account-gate`
Built to DECISIONS 2026-08-08 ("Accounts are REQUIRED") plus the Coordinator's nuance: what is removed is *playing without an account*, not local caching for account holders. **New:** `src/net/account-gate.js`. **Edited:** `index.html` (script tag + pill label), `src/legacy.js` (boot deferral, saveLocal guard, 2 copy strings), `src/net/auth.js` (`decideRestore` extracted + exported, 2 copy strings), `src/features/{identity,daily-reward,raids,home-dashboard,smoke-test}.js`, `src/{ftue,beta-banner,welcome-modal,post-signup-welcome,multi-character,settings-page}.js`, `tests/run-smoke.mjs`. **Untouched on purpose:** `sync.js` (adoption already worked — I proved it rather than changing it), `storage.js`, `supabase-bootstrap.js`, every anon/degraded code path (muster solo, Lone Hunt, local names, degraded leaderboards — those are network-resilience now, not product surfaces; only the UI that *invited* account-less play was removed).

**The mechanism, and why it is this and not an overlay.** A wall you can only see is theatre. Everything that makes Hearthrise *progress* is started from `legacy.js boot()` — `loadLocal()` (which runs `processOffline()` and resumes the combat tick), `startFarmCheck()`, the 90s autosave. So the gate defers that one call via `HearthriseGate.whenOpen()`; behind the wall `window.G` does not exist, there is no offline catch-up, no tick, and no write. Verified: `typeof window.G === 'undefined'`, `hearthbound-save-v2` byte-identical, zero modals.

**The single most dangerous line in the change** is the new early-return in `saveLocal()`. Behind the wall `boot()` has not run, so `G` is still the factory default — one stray autosave would write a brand-new character over a beta player's save. Persistence is hard-off until the gate opens, with a test that forces the gate shut and asserts a sentinel survives.

**Sign-in RELOADS rather than handing off in place.** Dozens of modules have already taken their one shot at DOMContentLoaded by then; resuming that half-built page would be a bug farm, and the thing at stake is the player's save. One clean boot with a live session runs the original, well-tested order.

**Adoption — proven, not assumed.** `sync.js` already adopted correctly; the conflict rule was *inlined* inside `pullAndMaybeRestore()`, which made the one promise this project cannot break unprovable. Lifted it out as pure exported `decideRestore()` → `'none' | 'adopt' | 'prompt'`, with deliberately **no** branch that overwrites a local save without asking. Browser-proven end to end with a network-level Supabase stub (real `auth.js` path, nothing monkey-patched): a 376-byte beta save (Old Beta Hand, 48,210g, 1,877 kills, TL 267) survives the wall untouched, comes back live after sign-in, logs `local save kept (Total Lv 267 vs cloud 100)`, and a *stronger* cloud save raises the confirm instead of clobbering.

**The harness seam.** `window.__HR_TEST_HARNESS__ === true` **AND** a non-player origin. Both halves required, and it is a JS global set by Playwright `addInitScript` — not a URL parameter, so it cannot be typed, bookmarked or shared. On `hearthrise.net` / `bugsquisher1.github.io` it is ignored and `console.error`s. Consequence to know: `run-smoke.mjs --url <production>` now correctly hits the wall instead of bypassing it — live-deploy smoke needs a signed-in profile or the local server.

**New gate in `run-smoke.mjs`, worth more than the in-page tests.** A clean context, storage wiped, no flag: asserts the wall is up, `window.G` absent, shell hidden, nothing written, no modals, console clean. It is the *only* automated check that can reach the walled state — no in-page test can, since the suite runs through the bypass. It is what caught `raids.js`.

**Two real bugs found while verifying, both pre-existing, both fixed + tested.** (1) `raids.js:1110` dereferenced `window.G.raids` bare; because `render()` is async the throw escaped `boot()`'s try/catch as an unhandled rejection. Any early caller hit it — the wall just made it reachable on purpose. Now uses `ensureState()`, which has handled a missing G since it was written. (2) The b221 name modal **raced the FTUE tour**: both fired at DOMContentLoaded+600 and identity guarded on `.ftue-card.show`, which the tour only adds ~80ms after building `.ftue-root` — so a first-sign-in player met two stacked modals. Guard is the tour ROOT now (`_FRONT_DOOR`, exposed + tested), identity's first tick moved to +1200. This *extends* the b223 precedence work rather than regressing it; the new re-prompt sheet joins the same queue.

**The re-prompt is not a second wall.** A lapsed token shows a dismissible sheet beside a running game ("Keep playing offline for now"), never an eject. Getting the trigger right took a rewrite: my first version assumed a lapse from the *cached blob*, which false-alarms on any slow CDN load. It now fires only when `HearthriseAuth.getClient()` exists **and** reports no session — so a slow network stays quiet, a genuinely unreachable CDN stays quiet (nothing to sign into), and a real expiry prompts exactly once.

**Verify:** smoke **286/286**, 0 runtime errors, + the wall guard green; 19/19 browser scenarios green (own server :8154) covering clean boot, local-save adoption, both conflict directions, brand-new account, reload-authed (**zero wall flash** — the cached session opens the gate at parse), mid-session expiry, and deferral. `bump-version.sh --check` OK. Did NOT bump build/CHANGELOG.

**Known limitations, stated plainly.** (1) **This is not a security boundary** and must never be described as one — it is static hosting; devtools deletes the node. It is UX enforcement of an online-only product, and it is *sufficient* only because the server already owns the economy, market, chat, clans, raids, leaderboards and unique names. (2) The gate opens **optimistically** on a cached session rather than blocking the door on a round-trip; a token the client cannot validate is one the server refuses anyway, and the player is re-prompted the moment supabase-js rejects it. (3) **Support gap for the Coordinator:** the floating bug-report button is now hidden behind the wall (it was invisible-but-tab-reachable under it), so a player who *cannot sign in* has no in-game channel — the wall's error copy says "check your connection and reload" and nothing more. Whether a Discord line belongs on the first impression is a product call, not mine.

### 2026-08-08 · b224 LIVE HOTFIX — "the quests are not updating when doing the task" · branch `agent-quest-hotfix`
Files: `src/legacy.js`, `src/features/smoke-test.js`. **Untouched on purpose:** `muster.js`, `clan-seat-ui.js`, `home-dashboard.js`, `profile-launchpad.js` — the prime suspect was innocent (see below).

**The prime suspect was NOT the bug.** b220-b223's two `updateDaily` wrappers (`muster`, `castleLabour`) are both on the chain, both fire exactly once per action, and the Home "Next up" ladder + `G.daily.tasks` tick correctly. Reproduced on b223 in a headless browser: 9s of chopping moved `gatherer` 0→22/15 and `daily_gather_big` 0→22/120 on the rendered Home cards. The b222 SEAM 4 test already guarded that chain, and it was right to.

**Root cause — `readSource()` is trapped inside an IIFE.** `legacy.js` block 16 (`ui-overhaul-js`, opens L5961) is an IIFE. `function readSource(path)` lives inside it. The **Quests strip + modal** — block 40, its own IIFE — read progress with a bare `readSource(...)` behind `if(typeof readSource !== 'function') return 0;`. That guard never threw; it answered **0**. So `getProgress()` returned 0 for every daily and weekly quest, forever: the strip pinned under the topbar on *every screen* read `0 / N` no matter what the player did, `isComplete()` was never true, and nothing was ever claimable. Zero console output. This is the third read out of that scope to be caught this way — b127 fixed `hoursTillUTCMidnight`, b130 fixed `getGoalsForToday`; `readSource` was the one whose failure was silent, so nobody found it. **The player was right and the counter was right; only the panel was blind.**

Two more instances of the same trap, found while proving the fix and fixed with it:
- `claimQuestReward()` resolved a daily goal from `DAILY_GOAL_POOL`, also block-16 scoped → `typeof` was `'undefined'` → every daily claim returned on the next line. Even a finished quest had a **dead Claim button**. Now resolves through the exported `getGoalsForToday()`, which is already narrowed to today's three picks (stricter than the whole pool).
- The strip's `HearthriseEvents.on('*')` subscription was evaluated at legacy.js parse time, *before* main.js boots the ESM bus, so it silently never happened — the strip only ever repainted on its own 2s timer. Bounded retry (50 × 200ms), same late-binding pattern as everything else there.
- `_dailyGoldDelta` is a **derived** source, not a path into G. `readSource` walked `G._dailyGoldDelta` → undefined → 0, so "Earn 500 gold" could never move even with the export in place. Now derived exactly as `readPath()` (block 17) already does it.

**The windfall I nearly shipped.** `G.weeklyGoals.startValues` were captured *in block 40*, i.e. always `0`. Fixing the read alone would have handed every established player three instantly-complete weeklies ("Slay 100 monsters", "Cut 250 logs") and their full rewards — thousands of gold and gems nobody earned. Weekly state now carries `sv:1` and a pre-`sv` baseline is **re-captured once** against the live sources. Nothing real is lost: the panel showed 0 and could not be claimed, so no weekly progress was ever actually tracked. Daily baselines needed no such repair — those were captured *inside* block 16, where `readSource` was always visible, which is exactly why the daily numbers were correct in state and wrong only on screen.

**Why 274 tests were green while quests were dead in production.** Every quest test in the suite asserted the panel **opens** (b127 `closeAllModals`), **closes** (b127 `showTab`), or **lays out** (b132 mobile columns). Not one asserted that a number **moves**. b127 even added `hoursTillUTCMidnight exposed on window` — the right test for the wrong two-thirds of the seam. Closed with 4 tests that drive real counters and read the rendered text back: strip `0 / 30` → `7 / 30` → claim pays; `readSource` walks G, clamps a missing path to 0 and derives the gold delta, and **every source both live pools name is readable**; a pre-`sv` weekly re-baselines and renders `0 / N` with no Claim button; and one real `doSkillAction()` gather moves the ladder while two freshly-registered wrappers each see it **exactly once** on top of the two live ones (boot-order independence). Confirmed to fail without the fix: removing the export → **3 red + a console error** (the new `console.error` fails the headless gate on its own); reverting only the claim fix → 1 red.

**Verify:** smoke **278/278**, 0 runtime errors, console clean. `bump-version.sh --check` OK. Browser (own static server :8155, headless Chromium on this worktree): chopping drove "Gather 25 logs" 0/25 → 25/25 with the claimable marker; 3 kills drove "Slay 30 monsters" 0/30 → 3/30 and `first_blood` 0→3/5; a harvest drove `farmhand` and `daily_harvest` 0→3/10. **Muster + Labour re-verified after the fix:** roster still `muster,castleLabour`, `_addPoints(25)` accrues 25 points / 25 pending, castle Labour grants exactly **400** and stops. Did NOT bump build version / CHANGELOG (Coordinator does at integration).

**Standing debt this exposes (not fixed, bigger than a hotfix):** `legacy.js` is 40 IIFEs that talk to each other through `window` by hand. Every cross-block read is a hand-written export that can be forgotten, and the house style guards them with `typeof x !== 'function'` fallbacks that **return a plausible value instead of failing**. That pattern is why this survived 97 builds. Rule going forward: a missing cross-block export is a wiring break — log it loudly (the smoke gate treats console errors as failures) and never substitute a silent zero.### 2026-08-08 · Wave 3b — backlog #10 THE VISIBLE CLAN SEAT · branch `worktree-agent-a0bb23f14cf83f91d`
Built to `docs/design/clan-overhaul.md` v2 §16 steps 4-8, as amended mid-wave by two product-owner directives (castle reads as BLOCKS; every structure clickable → its own themed room) and a vision-level one (castle + homestead are the twin ultimate progression pillars → the room component must be reusable). Files: **new** `src/features/clan-seat-ui.js`, `src/styles/clan-seat.css`, `supabase/migrations/2026-08-08-clan-seat-2.sql`; **edited** `src/features/clans.js`, `src/styles/theme-cozy.css` (carve-out only), `index.html` (2 tags), `src/features/smoke-test.js`, `.claude/launch.json`. **Untouched on purpose:** `raids.js`, `muster.js`, `legacy.js`, `leaderboards.js`, `schema.sql`, `2026-08-08-clan-seat.sql`.

**Not one formula re-derived.** Every number the panel draws comes from `window.HearthriseClanSeat` (the b222 tested reducers). The only constants declared in the renderer are §7's building→getBonus perk column and §8's budget, and they sit next to the getBonus wiring that consumes them with a test asserting §8.2's audited table.

**THE PERK-CAP RULING (closes the open CONFLICTS entry "Perk stacking power budget").** `getBonus` is a chain of six additive wrappers. A clamp anywhere in it either bites TEMPORARY power it must not touch (§8.4 deliberately budgets a Tavern-10 Last Call feast *above* the permanent ceiling) or is escaped by whoever wraps last. So the fuse is not a blind clamp: it computes the permanent stack directly from its four named sources (homestead capstone, renown, clan ladder, castle) and, when that would exceed +60% allXP, reduces **the castle's own contribution**. The newest system yields — which is the spec's own standing rule written as code. Today the fuse does not bind (5 + 22 + 0 + 5 = 32%). That is the point: a fuse, not a nerf. Per-key castle cap +10% (binds exactly on `raidPower`); `restedXp` is exempt from that cap because it is a per-action multiplier drawn from an 80-charge bank, and clamping it would silently halve the Tavern's stated +20%.

**§8.3 re-scope landed in the same commit,** as the conflict demanded: the clan auto-level ladder loses +25% allXP / +8% gather / +5% artisan and keeps only +1h and +2h offline plus a cosmetic banner. Net power REDUCTION. The b206 test that asserted the old ladder was rewritten, not disabled, and now asserts the grants are *gone at every level*. Also corrected the file header, which documented a fourth invented threshold ladder ("10k, 50k, 200k, 800k, 3M") that has been wrong since b206.

**Rested XP — the trap I nearly walked into.** `legacy.js accrueRestedXp()` already banks charges from `G.restedAt`, and `clan_rested_grant` banks them from `clan_members.last_seen`. Adding the server's charges to `G.restedXp` would have paid the same offline hours twice — the exact b214 double-pay class both watermarks exist to prevent. Ruling: **the client is the only writer of the bank**; the RPC is consulted for the potency (which depends on Tavern level and upkeep state, both server-owned) and for its ledger row. Verified in-browser: bank 5 → 4, and 1,000 XP became 1,130 with a charge vs 1,110 without at Tavern 1 — exactly +2%.

**The room-modal seam (`window.HearthriseRoomModal`).** Published deliberately generic — descriptor in, modal out; `{id,title,subtitle,theme,scene,sections[],onAction}` with section kinds `note|meter|rows|ladder|actions|field`. It contains no clan vocabulary and a test asserts that by regexing its own source. The upgrade ladder is the reusable piece that matters: "what does level N+1 cost and what does it give me" is the same question a homestead stove asks. CSS is `.hr-room-*` (already carved out of the b174 blankets) so `homestead.js` can adopt it without touching `theme-cozy.css` again.

**Integration fix found while verifying:** `raids.js` derives the Hunt tier ceiling from `HearthriseClans.myClan().castle_tier` / `.upgrades`, and that row is only populated at sign-in. A tier-up or a completed War Room order would not have raised the ceiling until reload. `readSeat()` now writes the authoritative four fields back onto the clan row.

**Verify:** smoke **270/270**, 0 runtime errors (250 base + 11 Hunt after merging main + 9 mine). `bump-version.sh --check` OK; did NOT bump. Browser (own static server :8149) with a stubbed in-memory server implementing the real RPC envelopes: full chain — read → deposit 60 beams (inv 400→340, +882 Standing) → post Tavern order → supply from Storehouse → phase flips to labour → 900 real `updateDaily('crafted')` calls → labour stops at exactly 400/day → complete → Tavern Lv 1 → `getBonus('restedXp')` 0.02 → a real `addXp` burns one charge → Tavern 7 feast meter 1440/1440 → call → +15%/3h → Last Call doubles to 0.30 → tier-up to Fortified Keep → clan row synced (ceiling recomputed). Degraded (404/PGRST202): **zero bars rendered**, honest "not chartered yet" copy, treasury still shown. Anon: sign-in prompt, every castle key exactly 0. Console clean of anything from this code. Screenshots at tiers 1/3/5 + all six rooms.

**Two things I changed after LOOKING at them, which the tests would never have caught:** (1) the room caption started as an overlay plate on the vignette — the idiom the hold band uses correctly, because a castle skyline is tall — and it covered the floor of every interior, i.e. exactly where a room keeps its furniture. Caption moved below the scene. (2) The interiors were black-on-black: `--scene-build` furniture on a `--scene-build-2` wall works outdoors against a lit sky and is invisible indoors. Inverted: inside a room the WALL is the lighter surface catching the fire, the furniture is the silhouette.

**Known limitations, stated plainly:** the Board's weekly siege task is catalogued and NOT rolled (`live=false`) because nothing feeds a `raid_damage` counter yet — one boolean when the Hunt lands one. Board gem rewards are not implemented (server cannot grant a client currency honestly). Deposits remain client-trusted for possession (§12.3) — never describe Phase A as fully server-authoritative for materials. Killing Blow / First Blood clan-chat posts: staged, not built — they need an event seam out of `raids.js`, which was not my surface this wave. Mobile spot-checked only (no horizontal overflow at 375px, six doors render); landscape remains the deferred target.

### 2026-08-08 · Wave 3b — backlog #16 THE TIERED HUNT · branch `worktree-agent-a5feef0ed0ef95040`
Built to `docs/design/clan-boss-events.md` §§3-8 + §10.2-10.5, as amended by the Clan Seat v2 reconciliation. Files: `src/features/raids.js` (rewritten in place), `src/data/{items,recipes}.js`, `supabase/migrations/2026-08-08-hunt.sql` (new), `src/features/smoke-test.js`. **Untouched on purpose:** `clans.js`, `clan-seat*.js`, `muster.js`, leaderboards, every CSS file, `index.html`, `legacy.js`, `schema.sql`.

**Why the flat pool had to go.** `CLAN_POOL_HP = 250000` for every clan on earth. Measured: it is *harder than Tier IV at n=10*, i.e. it was tuned for a ~25-person endgame clan and served to a 6-person one. Never downed in production. `pool = TIER_BASE + TIER_PER_MEMBER × members_at_declaration` is the whole fix; it also makes alt-stuffing self-defeating (every alt raises your own boss's HP) and freeloaders a visible cost, which is what ties #16 to #10 instead of leaving two features sharing a table.

**Architecture notes for whoever touches this next.**
- The tier ceiling is computed ONCE, in `HearthriseClanSeat.maxHuntTier` — `raids.js` calls it, never re-derives it. Two copies of a gate is how the card and the castle panel end up disagreeing about what is legal. Castle state is READ via `HearthriseClans.myClan()` (castle_tier / upgrades.war_room / myRole) and never written.
- `render()` paints the solo card **before its first `await`** on purpose. An `async` function runs synchronously to its first await, so a signed-out player still gets a card in the same tick — the b219/b220 DOM tests call `render()` without awaiting and would otherwise assert against an empty node. Cost me one failure; don't "tidy" it into a post-await assignment.
- `simulateStrike(boss, {clamp})` is the only consumer of `getBonus('raidPower')`, applied to the total BEFORE the clamp so the War Room can never push a strike past a tenth of the pool. The clamp is `max(5000, pool × 10%)` — self-scaling, so a new tier never needs a new constant.
- The claim mirror now keeps **two** week keys (current + grace), not one. It still prunes; it is still a mirror, not a ledger.
- `G.raids` is local-save only — it is deliberately NOT in `net/events.js snapshot()`. That is the documented b219 P3 posture (solo claim replay is local-only). Clan claims are server-ledgered, so nothing of value rides on it. No `snapshotG` change was needed.

**Server.** `2026-08-08-hunt.sql` EXTENDS `raid_strike`/`raid_claim` in place (same signatures) rather than replacing them, and re-asserts every b219 rule in its own DO-block. New: `clan_hunt_declare`, `hr_hunt_tiers`, `hr_hunt_bosses`, `hr_max_hunt_tier`, `hr_hunt_pool`, `hr_hunt_clamp`, `hr_week_start`. It declares `clan_members.charge` with the same `add column if not exists` clan-seat uses, so the two are order-independent; and it writes `clans.standing` only if that column exists, leaving `standing_paid` FALSE when it doesn't — a kill must not be recorded as paid for a currency that isn't there yet.

**Two things I decided rather than invented silently — both need a Designer ruling.**
1. **§8.6 contradicts §5.2.** The spec's test says a 100-damage contributor against a 750 median takes a *Partisan* share; §5.2's own table puts the Partisan floor at 20% of the median, and 100/750 = 13%. Both cannot be true. I implemented §5.2 (the normative body, with the reasoning) and corrected the test expectation, with the discrepancy written into the test's own comment so it can't be rediscovered as a bug.
2. **§3.1 never says what happens if nobody declares.** Refusing the whole week holds a roster hostage to one absent officer; auto-founding immediately steals the leadership decision the tier ladder exists to create. Ruling: officers own the first **3 days** of the UTC week; after that the next strike auto-founds a **Tier I** Hunt (the floor tier every clan qualifies for). Constant `c_grace_days` in `raid_strike`, one line to re-tune.

**Open dependency I did NOT close:** `getBonus('raidPower')` now has a consumer but still has **no producer**. Nothing in `legacy.js getBonus` contributes it, because the War Room perk publisher is castle-owned and adding one here would double-count the moment that agent wires it. → Castle/clan owner: publish `raidPower = war_room_level × 0.01` (clan-overhaul v2 §7) and the Hunt picks it up with no further change. Verified in-browser that a granted 0.10 produces exactly ×1.10.

**Verify:** smoke **261/261**, 0 runtime errors (baseline was 250/250; +11 new tests). `bump-version.sh --check` OK. Browser on own server **:8151** (headless Chromium — the shared tab pool was at cap with three other agents' tabs; did not evict theirs): pools for n=5/10/40 across all five tiers match the spec table; ceiling castle-4/War-Room-6 → Tier III; over-ceiling declaration refused with **zero** RPC calls; stubbed declare accepted; 404 declare reads as "not built yet", not an error; the card shows the tier badge, 12,000/155,000, The Faltering, and your damage vs the median at 211px tall with no holes; the undeclared card offers exactly Tiers I-III to an officer, nothing to a member, and **keeps Strike** so pre-Hunt realms still work; raidPower 720 → 792; every b219 refusal still refuses; anon/offline renders the Lone Hunt with no server and an honestly *unmeasured* pool. Console clean. Did NOT bump build version / CHANGELOG (Coordinator does at integration).

### 2026-08-08 · Wave 3a — backlog #10 THE CLAN SEAT foundation · branch `worktree-agent-a7483d838e0205914`
Built to `docs/design/clan-overhaul.md` v2 §16 steps 1-3. New: `src/features/clan-seat.js`, `supabase/migrations/2026-08-08-clan-seat.sql`. Touched: `src/data/{items,recipes}.js`, `src/main.js`, `src/legacy.js` (four seams + the farm writers), `src/net/events.js`, `src/features/{muster,farm-progression,smoke-test}.js`, `src/save-migrations.js` (comment only), `index.html` (one script tag). **No castle UI** — `src/features/clans.js` render, the leaderboard surfaces and every CSS file are untouched (two other agents hold them).

**The lane had to land in the same commit as the items, and the ORDER of the derivation is the real decision.** Four `tag:'castle'` goods match no existing category, so adding them alone breaks the zero-uncategorized regression test (CONFLICTS #2). I made "Castle Stores" the **LAST** claim in each of the three skills rather than the first. A derived taxonomy must never *steal* a recipe from a more specific lane: the Phase-B Cellar ales are specced as `foodClass:'buff'` AND `tag:'castle'`, and §14.3 explicitly wants them in "Feasts & Draughts" where the player drinks them. Castle-first ordering would have silently moved three future ales out of the cooking tab, and nobody would have found it until Phase B. Guarded with a synthetic castle-tagged buff food asserting it still lands in `feasts`.

**Four engine seams. The only one with teeth is Rested XP, and its teeth are the watermark.**
- **`goldFind`** (CONFLICTS #3) — declared since the buff registry shipped, read by nothing. Lich Soul Soup has been promising +50% gold find for 5 minutes and delivering zero; the Treasury perk would have been the second broken promise on the same key. One choke-point (`applyGoldFind`), wired into BOTH kill paths. Scoped to monster gold DROPS only — vendor sales, quest/daily/bounty payouts and chests are designed numbers, and multiplying them here would silently re-tune six systems under a one-line task.
- **Buff scaling** (CONFLICTS #4) — `registerBuffScaler(name, fn)` consulted once inside `applyBuff`, multiplicative, default exactly 1.0×1.0. Named registration is what makes it idempotent: a boot retry re-registering cannot compound a player's buff durations. Scale is applied at APPLICATION time, not tick time — a buff poured under a level-10 Tavern keeps its length even if the Tavern is later dimmed by unpaid upkeep, because the alternative shortens an effect the player is already watching count down. The extend-an-existing-buff branch uses the scaled duration too; that branch is exactly where a "just multiply at the call site" fix would have leaked.
- **Rested XP** (CONFLICTS #5) — `G.restedXp` is a bank of charges; potency is `getBonus('restedXp')`, which is 0 today, so a charge is never burned for nothing and the seam is genuinely inert. **Accrual is WATERMARKED, not elapsed-based:** `G.restedAt` is the instant already paid for and advances by exactly the charges granted. b214 shipped offline rewards paid 2-3× per login because processOffline and two catch-up systems all re-read one unrefreshed `G.lastSeen`; a watermark cannot be double-read, because the second reader sees an already-advanced clock. Test drives the exact b214 shape (stale `lastSeen`, two `processOffline()` calls) and asserts the bank moves once. Capping the grant without capping the watermark would have let a member re-bank the surplus — so the watermark advances by what was *paid*, and the same rule is written into the server's `clan_rested_grant`.
- **`updateDaily` roster** (CONFLICTS #6) — `wrapUpdateDaily(name, after)` keeps `updateDaily.__wrappedBy` as a Set copied forward on every wrap. Double-wrap under the same name THROWS. The private-boolean pattern (`window.__musterCountersHooked`) is what produces the bug it is meant to prevent, because a second system cannot see the first one's flag; muster.js now registers by name and keeps its local flag only to short-circuit a double `boot()` before the chain throws.

**Save allowlist.** `restedXp` + `restedAt` added to `net/events.js snapshot()` deliberately, as a PAIR. A bank that evaporates on cloud restore is not a bank — and a restored save with a *fresh* watermark would re-bank the same offline hours on next login, which is the b214 shape again arriving through the back door.

**`watered` dual-write deleted** (b220's own contract said "delete in the build after b220"; b220 and b221 both shipped). Removed from all four writers (`startFarmCheck`, `plantCrop`, `applyWatering`, the regrow branch). The two READERS — `save-migrations` v6→v7 and `normalizePlot` — are kept and now carry a "do not delete" comment: pre-b220 saves and old cloud snapshots still carry the boolean, and it is the only signal for whether to retro-credit a window. The b220 test that asserted the dual-write EXISTS is inverted rather than removed, so the contract change is visible in the suite.

**Migration.** ~950 lines, house style, additive, self-checking. The design call worth recording: **deposits are only server-authoritative for value if the server owns the item table**, so the migration ships `hr_castle_items` (34 rows — the 4 refined goods + 30 of the 34 routed orphan drops), `hr_castle_tiers` and `hr_castle_buildings`. The 4 absent drops are the RECIPE inputs (slime_gel, bone_chips, ancient_fragment, cracked_spellstone) — the Storehouse must refuse what a workbench consumes, exactly as it refuses a log, and the self-check asserts they are absent. Work Order bundles and labour targets are derived from those tables, never accepted from the client. The daily Labour cap is the primary key `(clan_id, user_id, day_key)` plus `check (ticks between 0 and 400)` — keyed on clan, NOT on order, or a tier-3 clan's second build slot would silently double every member's ceiling to 800.

**Deviations from spec, all flagged:** (1) §6.5's table prints 18,776 labour at building level 10; its own stated formula `round(800 × 1.42^9)` gives **18,780** — the formula wins and the difference is pinned by a test. (2) Deposit clamps (1M gold value/call, 5M/member/day, 40 item kinds, 100k qty) are **mine, not the spec's** — chosen ~400× above honest play so they are an abuse ceiling, not a gameplay limit. (3) Storehouse cap uses `2500 × greatest(1, treasury_level)`, so a hold without a Treasury still has 2,500 of headroom per item rather than instantly paying 0.4× on everything. (4) `sticky_core`/`goblin_totem`/`alpha_fang` are specced for Phase-B Archives/Armory; I catalogued them as ordinary spoils NOW, because leaving three drops as vendor trash for another wave reopens the problem this table exists to close.

**Verify:** smoke **236/236** (+15), 0 runtime errors; `bump-version.sh --check` OK; no version bump. Runtime (own static server :8146, headless Chromium): boot clean, `__errorLog` empty, 0 console errors and 0 warnings from my code; artisan lanes still total exactly (smithing 82/82, crafting 37/37, cooking 28/28, **0 uncategorized in all three**) with castle 1/2/1; `applyGoldFind(1000) === 1000` and `buffScaleFor({})` identity at boot (both seams inert); `updateDailyWrappers()` → `['muster']`; `G.restedXp` 0 with a live numeric watermark; the save snapshot carries `restedXp`. The only failed request on the page is `hr_server_now` 404 against production Supabase — the Muster's own feature-detection probe for a migration Tyler has not run yet, identical on the baseline.

**Known limitations, plainly.** (1) **The migration's SQL has never been executed** — no Postgres in this environment. Its own `do $$` self-check is the safety net (catalogue counts, the Standing gate, the CP/Standing worked pair from §3.4, the Sunday-boundary function at three edges, and a scan for any client write policy on the new tables). Highest-risk constructs are `hr_clan_week_start`'s ISO-week shift and the dynamic `clan_raids.tier` probe. (2) **Possession is client-trusted.** `clan_deposit` is server-authoritative for currency, gates, rewards and rate, and CLIENT-TRUSTED for item possession, clamped and audited — CONFLICTS #8's wording is echoed verbatim in the file header and above the function. Do not let anyone describe Phase A as fully server-authoritative for materials. (3) Rested XP charges accrue on login and are worth nothing until a Tavern exists; that is intended inertness, but it does mean a save field grows before any reader exists. (4) The Tavern Board's RPCs are NOT built (its table is); Work Order slots, tier-up, upkeep, feast, withdrawal and succession all are. (5) `raidPower` is still unconsumed — `simulateStrike` is Hunt work, not this wave.

**Handoffs.** Art/Asset: four goods need icons in `assets/icons-bundle/` (`timber_beam`, `iron_fitting`, `field_ration`, `keystone`) — they currently fall back to gilt `uiChest`/`uiOre` glyphs, never emoji. Designer: the 18,776/18,780 table-vs-formula discrepancy, and a ruling on whether the three Phase-B reagents should stay Phase-A depositable. Whoever builds the castle panel: everything it needs to compute is already in `window.HearthriseClanSeat` and under test — do not re-derive any of it in a renderer.

### 2026-08-08 · Wave 3a — backlog #11 leaderboards · branch `worktree-agent-aac7fb8d700564099`
New: `src/features/leaderboards.js`, `supabase/migrations/2026-08-08-leaderboards.sql`. Touched: `src/net/sync.js` (derived snapshot fields), `src/legacy.js` (ONLY the `RENDER — Social` region L2534-2580 + one line at L31), `index.html` (leaderboard card markup + one script tag), `src/features/smoke-test.js`. Untouched: `src/data/*`, `src/features/clan*`, all CSS files (the module injects its own scoped `#hr-lb-style`).

**The shape decision: ONE materialized view in LONG format.** `(board, subject_id, name, clan_name, score, rank, saved_at)`, one row per player per board, `row_number() over (partition by board order by score desc, subject_id)`. Top-N, "my rank" and "my two rivals" all become index scans on the same two indexes, so the cost is flat from 50 players to 50,000, and board #22 is one more UNION branch with **no schema change, no new index and no client change**. The alternative (per-skill generated columns on `game_saves`) needs 15 ALTERs on the save table and a new client contract per board. `subject_id` rather than `user_id` is deliberate: it lets clan boards share the identical rank/neighbour machinery.

**Rank is a strict total order on purpose.** Ties broken by subject_id → ranks are 1..N with no gaps, which is what makes "the rival directly above you" a single always-present row. An ambiguous tie set would break the one hook the whole feature exists for.

**The refresh is attempted, never assumed.** I could not verify whether `refresh materialized view concurrently` is permitted from inside a function on this server, so the function tries it, falls back to the plain refresh on any error, and returns the stale timestamp if both refuse. `hr_leaderboard` wraps the refresh call in its own exception handler: a stale board is a disappointment, a board that errors is a broken screen. pg_cron is scheduled if present and skipped with a NOTICE if not.

**Two real bugs found while building, both fixed:**
1. **`window.XP_TABLE` never existed.** Top-level `const` in a classic script is global-LEXICAL, not `window`. `renown.js lvlFromXp` therefore returned 1 for every skill, so the meta-spine scored a fresh save's 24 total levels as 15 — **verified 220 Renown where the correct score is 310** — and `admin.js`'s set-level tool dead-ended on `if(!window.XP_TABLE) return;`. Fixed with one assignment in legacy.js (crossed the region boundary deliberately: the Throne board's score IS computeRenown, so shipping the board on a wrong score would have shipped a lie). Regression test added.
2. **`snapshot.combatLevel` was never written.** `public.leaderboard` has read `snapshot->>'combatLevel'` since b205 and nothing ever wrote it — the Combat board has been sorting every player as null since it shipped. Fixed in the same `derivedSnapshotFields` seam as `renown`/`bossKills`.

**Derived-field seam.** `sync.js` now has one exported, testable `derivedSnapshotFields(cfg, win)` instead of an inline totalLevel stamp. Each field takes a config provider if wired, else the live global, else is **omitted** — a client that cannot compute renown is absent from the Throne board rather than ranked at zero. `bossKills` returns null (not 0) when there is no bestiary, for the same reason.

**Intent vs resolution.** The picker keeps `want*` (what the player asked for) separate from `cur*` (what the server can serve). Collapsing them has a long tail: pre-migration the Throne category does not exist, so a naive first render would "choose" Overall, persist it, and the flagship board would never become the default even after the migration landed.

**Verify:** smoke **231/231** (+10), 0 runtime errors; `bump-version.sh --check` OK; no version bump. Browser (own server :8147) across six states with the RPC stubbed present / 404-PGRST202 / 401: migrated Throne default with the self block at #412 of 1,204 and the rank title as the third column; all 15 skill chips with glyphs and horizontal scroll; degraded reads the REAL live view (2 ranked, correct names) with only the boards it can answer; anonymous shows 25 rows and claims no rank; refusal says so; 390px mobile has no horizontal page overflow. Console clean in every state.

**Flagged, not built (would have been fake):** the seasonal "Climbers" board and the Top-25 gem claim (leaderboards.md §5–6) need a `renown_season` baseline table, a claim ledger and a month-rollover job. Staged for its own migration — I will not ship a season with no rollover. Weekly Raid-Damage boards are also unbuilt: they read `raid_contributions`, which the parallel Systems agent holds this wave.
### 2026-08-08 · Wave 2b — backlog #9 unique display names + player portraits · branch `worktree-agent-a75530557b0006b08`
New: `src/features/identity.js`, `supabase/migrations/2026-08-08-unique-names.sql`. Touched: `src/utils/{profile,image-fallback}.js`, `src/features/{character-page,smoke-test}.js`, `src/{chat,market,settings-page,post-signup-welcome}.js`, `index.html` (one script tag + the avatar `onerror`). **Did NOT touch `src/legacy.js`** — every portrait render site there already reads `window._playerAvatar` at render time, so writing that one seam updates all of them.

**The seam decision: ADOPT `HearthriseIdentity`, don't route around it — but split read from write.** `src/utils/profile.js` (b214, 0 consumers) is 40 lines of thin accessors, and it is ESM; a modal + RPC transport + canvas pipeline does not belong in it, and the feature pattern here is classic scripts. So `identity.js` is the WRITE authority and **merges** into the same `window.HearthriseIdentity` (`Object.assign(window.HearthriseIdentity || {}, …)`), and profile.js now merges too instead of assigning. One global, load-order-independent, and the b214 file finally has real callers (market, chat, character-page, settings). A guard test asserts BOTH halves survive — merge-becomes-replace would otherwise fail as "names work but portraits don't" on some loads and the reverse on others.

**Race safety is a primary key, not application logic.** `display_names.canonical` IS the PK, so two concurrent claims become two INSERTs into one unique index: Postgres blocks the second and raises `unique_violation`. Exactly one wins, with no advisory locks and no check-then-insert window. A **rename is a single UPDATE that moves the PK** — if the new name is taken the statement raises and the subtransaction rolls back with the old row intact, which is literally "the old name frees only on success". Delete-then-insert would have leaked the name to a squatter watching for that gap. `canonical` folds case, `_ - .` → space, drops apostrophes, collapses runs — so `Sir_Bob`/`sir bob`/`SIR   BOB` are one name (OSRS precedent; impersonation by punctuation is the cheapest attack and costs nothing to close).

**Four real defects found while building — all caught by tests, not by reading:**
1. **Reserved-list bypass.** `canon('Adm_in')` = `'adm in'`, which never matched `'admin'`. So did `'A d m i n'`. Reserved names are now matched with separators *removed* (the uniqueness key still keeps spaces — `Iron Vale` and `Ironvale` are two players, not one attack).
2. **`image-fallback.js` replaces any failed local `<img>` with an EMOJI span, in the CAPTURE phase.** That pre-empts an element's own `onerror` AND removes the img outright, so a portrait that failed once could never be swapped for a good one — and a failed player portrait would render 📦, i.e. emoji as art. Added an additive `data-no-fallback` opt-out (portraits only; icons keep the greedy behaviour, which is right for them).
3. **The topbar avatar's `onerror` swapped in a ⚔️ pictograph** — same directive violation, previously unreachable, now reachable by any upload. Falls back to the painted default once, then hides.
4. **The FTUE guard in `post-signup-welcome.js` has never worked.** It tests `.hr-ftue`; FTUE renders `.ftue-root > .ftue-card.show`. That sheet has been free to land on top of the tutorial since b141. Fixed, and the precedence is now tutorial → name → welcome (the welcome greets you by *email prefix* until you have a name, so naming must come first).

**Second-writer bug closed.** Settings' "Display name" field wrote `G.playerName` after `trim().slice(0,20)` and nothing else — it could set a name the claim flow refuses, backed by no server row, silently diverging from the unique name everyone else sees. It now goes through `claimName()`. One writer, one rule set.

**Client-first.** Both RPCs feature-detected (404/PGRST202 → `unsupported`) with the 10-min negative-probe expiry, same as muster/raids. Un-migrated → the modal still works, the name is **provisional** (honestly labelled, `isUniqueName()` false) and `reconcile()` re-claims it *silently* once the RPC exists — the player already chose, so they are never asked twice; they are re-prompted only if someone took it meanwhile. Avatar upload degrades identically: bucket missing → local-only portrait, no data loss.

**Portrait pipeline.** Decode → centre-crop square → redraw at 256×256 → re-encode webp (jpeg fallback) stepping quality down until ≤512KB. Re-encoding from *pixels* is what drops EXIF/GPS — the original bytes never leave the device. Enforced: type, pre-decode 16MB refusal, output dimensions, output size (asserted against `blob.size`, not an estimate), owner-only write by path folder. **Not enforced: what the image depicts** — that is moderation, out of scope, said plainly rather than implied.

**Storage placement.** The record lives in `HearthriseStorage` (`hearthrise:identity`), NOT in `G`: the name is account-level (matches `profiles.id = auth.uid()`, which the leaderboard view already reads) so it must survive a character switch, and a 512KB dataURL inside `snapshotG` would upload to `game_saves` every 60s. A test asserts no `data:image/` ever appears in `G`.

**Verify:** smoke **216/216** (+10), 0 runtime errors; `bump-version.sh --check` OK. Browser (own server :8144, scripted Playwright drive-through with stubbed RPC/storage shapes): anonymous boot shows no modal and the default portrait → faked sign-in opens the modal unprompted → live validation refuses short/markup/reserved → claim against an un-migrated server yields `provisional` → migration "lands", `reconcile()` confirms silently with no second prompt → a lost race keeps the held name → upload of a generated 1400×500 image produces 14,888-byte webp, local-only with no bucket, `synced` with one → reload persists name + portrait, seam intact, no re-prompt. Console clean (the only errors are my own stub 404/400s; the clean `run-smoke.mjs` run reports 0).

**Known limitations:** (1) **One name per ACCOUNT, not per character** — `profiles`/`display_names` are keyed on `auth.uid()`, which is what the leaderboard already assumes; all 5 slots share the unique name. Per-slot uniqueness would need a different namespace and was not invented here. (2) Profanity is checked client-side only (ChatFilter); duplicating a curated list in SQL guarantees drift, so it is deliberately one-sided — a determined player can bypass it via a direct RPC call. (3) Other players' avatars are not rendered in chat/leaderboards — that needs a per-user URL fetch and would create broken-image states for everyone without an upload. (4) The migration's SQL could not be executed here (no Postgres); its own self-check DO block is the safety net and raises loudly on drift. (5) Existing players are backfilled from `profiles.display_name` (earliest account wins a collision) so their re-prompt is a one-click confirm, not a forced rename.

### 2026-08-08 · Wave 2 — #15 the Muster + #14 discoverability · branch `worktree-agent-ab0b40724b7d21abb`
Built the joinable layer of world events and the Events destination, per `docs/design/world-event-cadence.md`. New: `src/features/muster.js`, `supabase/migrations/2026-08-08-muster.sql`, `assets/icons-bundle/medieval/muster-seal.svg`. Touched: `index.html` (nav + More sheet + script tag), `src/data/items.js`, `src/dungeons.js`, `src/nav-consolidation.js`, `src/features/{raids,world-events,icon-set,smoke-test}.js`, `src/styles/theme-cozy.css`. **Did NOT touch `src/legacy.js` at all** — two other agents held the farm and artisan-render regions, and everything I needed (topbar pill, showTab tap, contribution counters) was reachable by injection or by the same thin-additive-wrapper pattern `world-events.js` already uses on `getBonus`. Smaller blast radius than the brief assumed.

**Schedule.** Derived, never stored: slots at 01:00/13:00 UTC, 45-minute windows, `event_key = utcDayKey + '#' + utcHour`. Day key reuses `HearthriseWorldEvents.utcDayKey` (UNPADDED `2026-8-8`) so it is byte-identical to `hr_utc_day_key` in the raid migration — the spec's illustrative `2026-08-08` would have silently disagreed with the server. **Sub-finding worth keeping:** picking both slots by FNV-1a alone collides ~1 day in 6, and the whole design argument for "join once per day" is that the two slots are a real *choice*. Slot B is now drawn from the pool with slot A removed, so `eventFor(d,1) !== eventFor(d,13)` is a guarantee, not a probability (tested over 30 consecutive days).

**serverSkewMs (the thing CONFLICTS.md said had no equivalent).** One `hr_server_now` RPC per session; `skew = server − (t0+t1)/2`, ignored under 1.5s so a healthy clock never acquires a permanent wobble. **The useful discovery: the pre-migration fallback works.** The `Date` response header of the *same 404* is readable cross-origin against the live Supabase project (PostgREST exposes it), so skew is correct BEFORE Tyler runs the migration, not only after. Every piece of slot maths in the module reads `now()`, never `Date.now()`.

**Client-first compatibility, concretely.** All four RPCs are new, so nothing pre-existing changes and a pre-b220 client is unaffected by the migration. The client feature-detects each (404/PGRST202 → `unsupported`) with a 10-minute negative-probe expiry, mirroring the Wave-1b `raid_claim` pattern, so a session open across the migration self-heals. Un-migrated/offline/anon degrades to a **solo muster**: real join, real contribution, real chest — but no community bar and **no Muster Seal**, because neither can be honest without a server. Reducers are pure and directly unit-tested.

**Economy.** Chest caps are enforced on BOTH sides (server computes the band from the median of contributors ≥200 pts; client re-clamps to 7,500g / 10 gems / 1 seal and zeroes the seal unless `held`). `muster_seal` is new, `bop:true`, and has exactly one source — a guard test scans MONSTERS drops, DUNGEONS loot, ARTISAN_RECIPES and raid boss rewards for leaks. No code path names `hearth_token`.

**#14.** `Events` is now a real static nav entry (index.html) + a More-sheet entry; `#panel-events` holds muster → Blessing → clan boss → dungeons. `dungeons.js injectNav()` and the `[data-tab=dungeons]` hide rules are both **deleted** — "inject a button then hide it in CSS" IS the bug. `showTab('dungeons')` still resolves (mapped to `events`), so every deep link survives. **Root cause of the 16px raid card:** `.panel.active { display:grid }` with no row template — an injected card became an implicit row in a fixed-height container. `#panel-events.active` is a scrolling block column; the card measures 173px desktop / 227px mobile.

**Found and fixed while in the files:** the static `#more-modal .tap[data-tab]` buttons (Items/House/Social/Store) had **no click handler at all** — only Bounty and Stable worked, because each attaches its own when injecting. One delegated listener fixes the whole sheet. Also de-emoji'd the Blessing strip (atlas glyphs, same map home-dashboard.js uses) and its login toast, since relocating it to a dedicated panel made the emoji prominent.

**Verify:** smoke **194/194** (+6), 0 runtime errors, stable across 3 runs; `bump-version.sh --check` OK; `findUiOverlaps()` empty; only console 404 is the one feature-detection probe. Every new test confirmed to FAIL when its guard is removed (6/6 mutations: hide-rule reinstated, raid card back to `panel-dungeons`, WINDOW_MIN→30, seal added to a dungeon loot table, reward-outranks-live, `already_joined` disabled). Browser (own server :8142): all 7 pill states driven via `_setSkew`; full offline/anon flow — confirm modal → join → real `updateDaily` kills scoring 10 pts → rally once → second slot refused → chest 1,500g/2 gems/**0 seals** → replay refused; mobile 375px pill fits with no overflow, More-button state dot, Events entry routes.

**Known limitations:** (1) `grantReward`-style client-side crediting persists — the server decides *whether* and *how often*, not the inventory write (pre-existing gap, `schema.sql` §3). (2) Home "Next up" muster rows (spec §7.3) and the CL 25/30 unlock moments (§7.4) are NOT built — out of the brief's scope and `home-dashboard.js` is contested. (3) Dungeon/raid card emoji inside the Events panel are pre-existing data glyphs, not mine.

**Deviation from spec, stated plainly:** §4.5 says guests see only "Sign in to join". I let signed-out players join a *solo* muster (honestly labelled, base band, no seal) because (a) the Coordinator's brief requires the offline/anon join path to work, and (b) `raids.js` already sets the precedent that content is never a locked door. State 7 still exists and fires when signed out with no live window.

### 2026-08-08 · Wave 2 — backlog #13 farming: optional watering + working auto-replant · branch `worktree-agent-a87d9d620003063a5`
Built to the Game Designer's spec (`docs/design/farming-watering.md`). Files: `src/features/farm-progression.js`, `src/save-migrations.js`, `src/legacy.js` (farm + daily-pool regions only), `src/styles/art-direction.css`, `src/features/smoke-test.js`. No balance number deviates from the spec.

**The bug was a gate with no timeout.** `startFarmCheck` flipped a plot ready on `elapsed >= crop.hours && p.watered`. `plantCrop` wrote `watered:false`; so did every Tomato regrow; so did `maybeReplant`. An unattended plot therefore stalled **forever**, and `renderFarm` printed `'Tap to water'` with *no percentage and no bar*, so a permanently dead plot was pixel-identical to a fresh one. `calcRichCatchup` carried its own copy of the same predicate, so offline never counted dry plots either. Four re-derivations of "is this crop done", two with the gate baked in.

**Fix shape: one pure function, everything else reads it.** `HearthriseFarm.growthHours(plot, now) = elapsed + min(waterBonus, elapsed)`, derived purely from `plantedAt` + a `waterings[]` timestamp list — no stored counter, nothing to desync, offline-correct for free, and re-derivable server-side later (the §8 handoff). Tick, offline catch-up, progress %, ready check and both renderers now call it. `min(bonus, elapsed)` is the load-bearing line: a forged/duplicated `waterings` array can never beat 2× elapsed (test forges 20 duplicates and asserts the bound). Watering caps itself — the windows must fit inside the shortened grow time, so `floor(hours/4)`, no cap table.

**Migration v6→v7** converts `watered:true → [plantedAt]` (retro-credits one window; strictly better) and `watered:false → []` (the plot *starts finishing*). `farm-progression.normalizePlot()` repeats it defensively on first read for cloud saves / other char slots that never pass through `applyMigrations`. `watered` is **dual-written for exactly this one build** as "has an active window" so a rollback to b219 reads a sane value — **delete the field in b221**. `snapshotG`'s 24-field allowlist is untouched and `net/events.js snapshot()` ships `farmPlots` wholesale, so the shape change needs no allowlist work (confirmed, per §3.3).

**Two things I added that the spec implied but didn't spell out.** (1) `fmtTime()` lives inside another block's scope in `legacy.js` and is NOT reachable from the farm region — a local `fmtSpan()` was needed; the first build threw `ReferenceError: fmtTime is not defined` inside the error boundary on every `renderFarm`. Worth remembering: `legacy.js` top-level `function` decls are global but the file is *not* one flat scope. (2) The 1Hz window countdown is a text-node updater guarded on `activeTab==='farming'`, and only escalates to a real `renderFarm()` when the waterable **count** changes (i.e. a plot crossed a state boundary), so a 2-hour countdown costs no layout.

**Deviation from spec (1, minor):** §5.2 wanted the disabled "Water all" button to read `All plots watered · next in 47m`. The reason lives in the button's `title` and in the status line above it (`Next watering in 1:47:23`) instead — a long stateful button label reads badly next to three sibling buttons. Behaviour identical.

**Verify:** smoke **196/196** (188 base + 8 new), 0 runtime errors; `bump-version.sh --check` OK. Clamp test confirmed to FAIL when `min(bonus, elapsed)` is removed (21 growth-hours in 5h). Browser (own static server :8141): dry turnip runs 0%→ready and the real 5s tick flips it; watered wheat 359m vs identical dry wheat 479m (exactly one 2h window = 2 gifted growth-hours, spec's 8h→6h); auto-replant chained 3 unattended cycles, each maturing dry; reload mid-growth preserved `waterings` and the window countdown; a seeded **v6** save with `watered:false` past grow time loaded through `applyMigrations` and came up **Ready** (it was frozen forever on b219); daily goals measured 10/300g · 18/540g · 36/1080g at 2/6/12 plots. Console clean. Did NOT bump build/CHANGELOG.

**Known limitations, stated plainly.** Farm growth is still client-clocked — moving the system clock forward still fast-forwards crops, exactly as on b219; this change adds the *first* bound (2× elapsed) but does not close it. Auto-replant still requires a manual harvest to fire; there is no auto-harvest, so "unattended" means the chain no longer *stalls*, not that it runs while logged out. Dailies are generated once per day and persisted, so upgrading your property mid-day keeps yesterday's goal until tomorrow (accepted in spec §7). `daily_kill` and `daily_gather` have the identical fixed-goal-vs-variable-capability problem and were left alone — out of scope, worth a ticket.
### 2026-08-08 · Wave 1b — raid economy hardening (server-authoritative) · branch `worktree-agent-a285ce3822eaee1fb`
Closed the Game Designer's three live production exploits **plus a fourth I found while writing the SQL**. Files: `supabase/migrations/2026-08-08-raid-hardening.sql` (new), `supabase/schema.sql` (kept canonical — the two agree), `src/features/raids.js`, `src/features/smoke-test.js`. No balance number changed.

**The shape of the fix.** Everything the client was *trusted* with moved into Postgres; `raids.js` is now explicitly a mirror for UX.
- **P1 unlimited strikes** — `raid_strike` derives the UTC day itself (`hr_utc_day_key`, byte-identical to `HearthriseWorldEvents.utcDayKey`: unpadded `2026-8-8`) and gates on it. The gate IS the contribution upsert: `on conflict … do update … where last_strike_day is distinct from excluded.last_strike_day` — Postgres row-locks before evaluating the WHERE, so two concurrent same-day strikes cannot both pass; `row_count = 0` ⇒ refuse. **Critical sub-finding:** a day gate keyed on a client-supplied `p_week` is no gate at all — invent a fresh week key per request and you get a fresh gate. `p_week` is now validated against the server's own key, never trusted.
- **P2 chest-hopping** — new `raid_claims` table, PK `(user_id, week_key)`. The primary key *is* the rule: one chest per player per UTC week regardless of how many clans you join. `raid_claim()` additionally requires membership `joined_at <= clan_raids.downed_at` (turning up after the kill earns nothing) and ≥1 recorded strike on that pool. The client's direct `PATCH raid_contributions` policy is **revoked** — which also stops a tampered client forging the `damage` figure the Wave-3 bands will read.
- **P3 solo claim replay** — solo claims go into the same server ledger (`scope='solo'`). `G.raids.claimed[wk]` is now a render mirror only.
- **P4 pool forgery (new, mine)** — `raid_strike` took the pool size from the *client* (`p_max_hp`). The first striker of the week could declare a 1-HP boss and hand the whole clan a free chest. `p_max_hp` is now accepted-for-signature-compatibility and **ignored**; 250,000 is a server constant (same number, so not a balance change).

**Backward compatibility — deliberately engineered, this was the hard part.** `raid_strike` keeps its EXACT 5-arg signature (a changed signature would 404 for every cached client). `raid_claim` is NEW, so the client feature-detects it (404 / `PGRST202` → falls back to the b209 PATCH) with a 10-min negative-probe expiry so a session open across the migration self-heals. Pure reducers `_reduceStrike` / `_reduceClaim` carry the contract and are directly unit-tested, including the pre-migration response shape (`{ok,hp_remaining,downed}` with no `day`/`week`/`max_hp`). **Order matters: ship the client, THEN run the migration** — the legacy PATCH policy is revoked by the migration, and it is safe to revoke because per the designer's audit no clan pool has ever been downed in production.

**Two design decisions worth remembering.** (1) The mirror now moves *after* the server accepts, not before-with-rollback — a failed request can no longer lock an honest player out of a real strike. (2) Clock disagreement is reconciled with a *self-expiring* correction (`clockFix` keyed on the local key it disagreed with) and exactly ONE bounded retry, never a loop.

**Verify:** smoke **179/179**, 0 runtime errors (both new tests confirmed to FAIL when the guard they protect is removed — I broke each and re-ran). `bump-version.sh --check` OK. Browser (own static server :8133): clock matches `HearthriseWorldEvents`, offline/anon solo path — strike lands, second same-day strike refused, chest pays 4,000g/10 gems (0.4× Hollow Regent) exactly once, replay refused, card re-renders to "Chest claimed"; console clean. Did NOT bump build/CHANGELOG.

**Known limitation, stated plainly:** `grantReward` still applies gold/gems/items *client-side*. The server now decides *whether* and *how often* a chest is granted, which is what closes all four exploits — but a fully rewritten client can still mint its own inventory. That is the pre-existing "full server inventory authority is the next pass" gap noted in `schema.sql` §3, not something this migration regressed.

**Handoff — Art Director (not mine, not touched):** `#hr-raid-card` renders **16px tall** (collapsed) inside `#panel-dungeons`, whose used `grid-template-rows` gives row 1 only 26px against a 159px card. Reproduced identically on pristine b218 at :8134, so it is pre-existing and NOT from this change; an inline `grid-column:1/-1;display:block` does not fix it, so the fix is in CSS, which is off-limits to me this wave. Note `world-event-cadence.md` §7.2 plans to move this card to the Events panel anyway — fix it there rather than twice.
### 2026-08-08 · Wave 1 — backlog #7 (toasts) + #8 (chat button) + beta-modal emoji · branch `worktree-agent-a6734a16f384fc2ed`

**#7 root cause (all three complaints, one corner).** `notify()` in `src/legacy.js` was six lines: 13.5px type, a flat 3500ms timeout, and `while(el.children.length>5) el.children[0].remove()` — which *destroys* toasts on arrival during a burst rather than queueing them. Positionally, `.notifs` (z 1000, bottom-right 12px), `#chat-dock.mini` (z 10000, bottom-right 16px) and `#hr-bug-btn` (bottom-right, bottom 62px) are **three pieces of floating chrome in one corner** — the chat pill outranks the toasts, so the newest notification was literally behind it. The `audit-overrides.css` zone comment claims `.notifs` owns "zone-toasts" while two other elements sit in it; the zone policy was documentation, not enforcement.
**Fix:** new `src/features/toasts.js` owns the queue (legacy `notify()` delegates, keeps a fallback render). Body-size type (`--t-body`), duration = 4s floor + 55ms/char capped at 9s, ≤4 visible with a real pending queue (stale entries >15s skipped, not shown minutes late), identical messages coalesce to one row with `xN`, pause-on-hover, click to dismiss. Clearance is **measured, not hardcoded**: `layout()` reads the live rects of everything in `OBSTACLES` (`#chat-dock`, `#hr-bug-btn`, `#bottom-nav`) and lifts the column above them; if the required lift exceeds 42% of the viewport (expanded chat panel) it side-steps horizontally instead. New floating chrome adds a selector — no new magic offsets.

**#8 root cause:** the chat pill had no position state at all. **Fix:** pointer-drag on `#chat-dock-min` with a 5px click/drag threshold, edge snap, and clamping that keeps it **below the topbar + activity strip** (movable must not create the same problem elsewhere). Position persists as normalised `{fx,fy}` fractions of the free space — raw pixels saved on a big monitor would strand the pill in a small window — through the **platform storage seam** (`HearthriseStorage`, 4th consumer; the 4 pre-existing chat keys still bypass it, migrating those is a separate change). Free positioning is desktop-only (`innerWidth > 540`); mobile media queries own the pill with `!important` there. Custom position applies to the mini pill only — the expanded panel keeps its default anchor, and the toast queue side-steps it.

**Found while verifying (real pre-existing bug):** claiming the daily reward printed ~700 characters of raw `<svg>` path data as a toast. `daily-reward.js` handed `rewardText()` (built for `innerHTML`) to `notify()`, which renders with `textContent`. Always broken; the b219 toast just stopped it being small and brief enough to miss. Fixed at the call site (plain text + a real toast type — `'gold'` was never one) **and** defensively in the renderer (tags stripped; still `textContent`, never `innerHTML` — that path was the b214 stored-XSS hole).

**Also (Final Directive, files already open):** chat send button was a dingbat arrow `➤` (the project's own emoji filter flags U+27A4) → line-art SVG; `DEFAULT_CHANNELS` carried dead emoji `icon` fields unrendered since b213 → removed.

**Verify:** smoke **185/185**, 0 runtime errors, stable across 3 consecutive runs; `bump-version.sh --check` OK; `findUiOverlaps()` empty; console clean. Each new test confirmed to FAIL without its fix (disabled `toasts.js` → 6 fail; reverted toast font to 13.5px → 1 fail; re-added `🌱` → 1 fail). Browser (own server :8132, cache-busted): real toasts from combat kills / drops / daily-reward claim measured clear of both the chat pill and the bug button (column bottom 808 vs bug top 818), 16px type, 4-up stack with `x6` coalescing, queue drains without dropping, drag persists across reload, click still toggles, expanded panel triggers the side-step, mobile 375px clears the bottom nav.

**Test-harness note for the team:** the game tick runs THROUGH the suite and earlier tests leave combat active, so a real toast can land in `#notifs` mid-test. Never assert on `querySelector('#notifs .notif')` — use the new `findToast(mark)` / `findToasts(mark)` helpers. Cost me 3 flaky failures.

**Flagged, not fixed (not mine / bigger than this change):** `theme-cozy.css:3995` has an unscoped `:root .notif {...}` — the same always-true theme-leak pattern DISCOVERIES records as fixed in b216. My `body[data-theme]` rules outrank it, but the leak is still there and there are likely siblings. Art Director's call.

Did NOT bump build version / CHANGELOG (Coordinator does at integration).
### 2026-08-08 · Wave 0 — backlog #3 (sub-tab snap-back) + #4 (companion tab) · branch `worktree-agent-a5fe79b25379a4838`
Both fixed. Files: `src/legacy.js` (buildTibiaDoll), `src/styles/theme-cozy.css`, `src/features/smoke-test.js`.

**#3 root cause:** the equipment doll (Equipment | Stats | Companion sub-tabs, `buildTibiaDoll()` ~L7280) is rebuilt from scratch on every panel re-render. On the Inventory page that re-render fires from the wrapped `updateTopbar`/`addItem`/`equip`/`unequip` (i.e. every resource gain / kill while idle-training), and each rebuild hardcoded the Equipment pane `active` — snapping the player back within seconds. NOT an idle-timer bug: 7s idle on inventory = 0 rebuilds; the trigger is activity. **Fix:** persist selected pane in `window._tdPane` (same `window._*` UI-state convention as `_invFilter`/`_invMultiSelect` — no new global pattern) and restore it via `applyPane(activePane)` on build.

**#4 root cause:** the Companion sub-tab pane held ONLY the companion equip slot (a lone icon) — no companion level/XP/stats. Beside the doll, `invc-stats-col` always shows the PLAYER's Hero/Weapon-Styles/Bonuses sheet, so opening "Companion" left the player looking at their own stats. All companion progression data already exists and is exposed on window by the companions ESM module (`companionLevelFromXp`, `companionXpToReach`, `getCompanionBonus`, `COMPANIONS[id]`), rendered correctly in the Stable + profile card but never wired into the doll tab. **Fix (contained, per task):** render the equipped companion's own name/level/XP-bar/effective-bonuses/proc into the pane, reusing those existing functions. Styled with tokens, scoped `body[data-theme="hearthlight"]`. No invented fields → nothing routed to Game Designer.

**Verify:** smoke 177/177 (added 2 b218 regression tests), 0 runtime errors; `bump-version.sh --check` OK. Browser (own server :8132, cache-busted, confirmed live code): Companion + Stats sub-tabs survive real `addItem`/`updateTopbar` re-renders and a 6s wait; Companion pane shows "Fox Lv 1 · UTILITY · 0/50 XP · +1 STR +2% XP +1 gold"; console clean. Did NOT bump build version / CHANGELOG (Coordinator does at integration).

### 2026-08-08 · bootstrap
Domain seeded. No active task. Base green at `119a698`.
### 2026-08-09 · Itemization rework Phase 1 — READ-ONLY audit, Slice A (items · data · economy)

Wrote `docs/reports/itemization-audit/A-items-economy.md`. No game code touched (audit only). Grounded every claim in code — counted the table, cross-referenced recipe inputs, traced stat readers.

**Counts:** 281 items (materials 92, armour 52, food 44, weapons 30, tools 21, keys/blueprints 14, recipe-scrolls 9, seeds 9, castle 4, currency 2, jewelry 2, ammo 1, companion 1). 156 recipes (smithing 87, crafting 38, cooking 28, prayer 3). 186/281 items carry no rarity.

**Key findings:**
- **Three ITEMS definitions** — canonical `data/items.js` + TWO dead-but-DRIFTED inline copies in legacy.js (`const ITEMS@149`, `NEW_ITEMS@8694`). Buff magnitudes disagree across them (lich_soul_soup gold_find 50 vs 5, tomato_soup 10 vs 2). ESM wins at boot so the legacy values are dead, but they're a maintenance landmine.
- **34 orphan drops** with no recipe/sink still live — b222 comment claimed they were "routed to castle demand" but only 4 actually were. ~13 of them vendor at FULL `v` (not on RAW_DROPS list) = unintended gold faucet.
- **Dead stats/buffs:** `critB` (never rolled — visual crit is just dmg>=8), `spdB` (never consumed), `rareDrop` (counter only). Buff types `drop_rate`/`monster_respawn`/`damage_crit` have no engine reader → Void Banquet (2400g), Lich Soul Soup, Hunter's Feast deliver nothing or were wired years late.
- **Migration is program-blocking:** mature for SHAPE changes (v10 registry) but ZERO item-id rename/alias mechanism. Inventory/equipment/collection/market/autoActions all key on raw id; any rename/removal in the rework silently drops stacks / ghosts listings unless an alias layer ships first.
- **Schema gap:** current table is a render-payload — missing `desc`, `category`, item-level `level_req`, `source`/`drop_sources`, `passives`, upgrade linkage; `rarity` coupled to `v`. gear-tiers.js generator is the model to extend.

**Top-5 changes:** (1) one item source + id-alias/migration layer BEFORE renames; (2) delete/repurpose 34 orphans + make vendor-trash derived not hand-listed; (3) kill-or-wire dead stats/buffs; (4) extend gear-tiers generator to a full content schema, rarity decoupled from v; (5) make tier/level_req/source legible in UI + per-slot gear icons.

Handoff to synthesis: §7 (migration) is a hard blocker for the whole program; §4 (dead buffs) crosses into the combat slice.

---

## 2026-08-11 — WS0 pivot → SERVER-AUTHORITY FOUNDATION (design + schema, not applied)

Economy-containment work (market caps, forensic audit, save amnesty) was cancelled mid-task by
the Coordinator: the beta is wiped at cutover, so protecting existing data has no value. Nothing
from that brief was written. Re-scoped to the greenfield foundation design.

**Delivered (review-only, nothing applied, no version bump, no commit):**
- `docs/design/server-authority.md` — data model, intent protocol, accrual engine, logic-reuse
  findings with line refs, cutover plan, ~92 engineer-day costing.
- `supabase/migrations/2026-08-11-player-state.sql` — real tables replacing `game_saves.snapshot`.
- `supabase/migrations/2026-08-11-apply-engine.sql` — `hr_load` (client) + `hr_apply`
  (service-role only) — the single transactional commit point for Deno Edge Functions.
- `supabase/migrations/2026-08-11-market-v2.sql` — market with real escrow + seller paid at sale.

**The finding that matters most:** `processOffline()` (`legacy.js:1073`) is ALREADY the accrual
engine — it replays the same action functions the live loop uses, behind a `silent` flag, inside
`withOfflineReplay()`. The server engine is that loop with `G` swapped and the render calls
removed. That de-risks the highest-risk workstream.

**Second finding:** `hr_castle_items` (`2026-08-08-clan-seat.sql:154`) is hand-seeded "from
items.js" by comment only, with NO drift guard. Latent hole; the catalogue generator should
absorb it.

**Ordering rule handed to the Coordinator:** Phase 0 (extract shared sim core, client still
calling it, 540-suite as the equivalence proof) gates every later phase. Do not move authority
for a domain before its logic is extracted and proven.

Smoke: 540/540 green, migration guard green. No `src/` files touched.

---

## b325 follow-up — the accrual tick interval is now safe by construction (2026-08-11)

Three items from the Designer's b325 ratification, done together. No version bump, no commit.

**1. `simulateSpan`'s 1ms tickMs floor was a latent server exploit.** `ticks = floor(elapsed /
tickMs)` makes the swing interval a DIVISOR of elapsed time — at a 1ms floor a 12h absence budgets
43,200,000 ticks instead of ~18,000 (~2400x). The client call was incidentally safe (gear cannot
change while away); the accrual Edge Function is the exposure. Fixed at the primitive:
`COMBAT_BALANCE.minTickMs = 600` is now ONE constant shared by `combatTickMs()` (legacy.js:2496)
and the new `resolveTickMs(ctx)` (combat-sim.js). Finer granularity is an explicit `ctx.minTickMs`
opt-in, never a permissive default.

Measured: the real minimum `combatTickMs()` can produce today is **1689 ms** (ranged 0.88 at the
20% `spdB` cap) — sword 1920, hammer 2592, magic 2016. I floored at 600 anyway, matching
`combatTickMs()`'s own clamp, because 1689 is a function of today's `WEAPON_SPEED_MOD` data and
would become a silent PIN rather than a floor the day a faster family or a larger spd cap ships.
**A clamped-but-client-chosen 600 ms still pays 4x the honest sword rate**, so the clamp is the
second line of defence; the first is the rule now written into `docs/design/server-authority.md`
§3: the server DERIVES tickMs from server-owned equipment and never reads it from the client, and
must not spread a request body into the sim ctx (`minTickMs` would ride in the same way).

**2. AWAY-12 was a regex on source text.** It caught a literal revert and nothing else. Added
`AWAY-12b`, which measures the actual tick budget over a fixed 1h span with real gear equipped:
sword 1500 · hammer 1111 (want 1111.11) · bow 1704 (want 1704.55), ratios read off
`WEAPON_SPEED_MOD` rather than pinned. `AWAY-12c` guards the hostile-tickMs class. The regex stays
as a cheap canary.

**3. Doc drift.** `pacing-overhaul.md` A.4's "gear-independent and therefore exact" went stale at
**b245**, not b325 — `spdB` + `WEAPON_SPEED_MOD` entered the LIVE half then. Corrected to the 0%
anchor wording; the 57.2-day floor is unchanged (combat XP/hour tracks DPS, not swing count).

**Handoff to the Game Designer** — recorded in `pacing-overhaul.md` §A.7b, not actioned:
`spdB` sits OUTSIDE the additive +52% permanent fuse (independently clamped at 0.20 inside
`combatTickMs()`), so the true permanent combat ceiling is `+52% XP x 1.25 rate` and since b325 it
pays 24h/day. Only `leather_boots` (.02) grants it today, so live impact is ~2% — but a real
speed-gear ladder breaks A.4's "cannot get below five weeks". Also: `atkB` is a dead stat at 99
(accuracy clamps at 0.95 with a bronze sword vs tier 6), making sword the worst endgame family.

**Debt paid:** the 600ms swing floor was a bare literal inside `combatTickMs()`; it is a named
balance constant now. **Debt noted, not paid:** the 0.20 `spdB` cap is still a bare literal in
`legacy.js` and belongs in `COMBAT_BALANCE` beside it — it is a Designer-owned value, so I left it.

Smoke: **571/571 green**, 0 runtime errors (569 + the two new guards).

---

## 2026-08-13 · b333 · The fix that could not reach its player (build-watch)

**Problem, from production.** b331/b332 are live; user `b94fa8c0…` was still emitting ~350 HTTP
401/hour two days later with a `game_saves` row stale for 2 days 40 minutes. Receiving a client-side
fix requires a reload they are not doing. There was **no build-version detection anywhere** —
`location.reload()` only behind explicit user actions, and the SW's `skipWaiting()`/`clients.claim()`
only helps the NEXT navigation. For an idle game a tab open for days is the intended way to play, so
"ships" and "arrives" are separate events with an unbounded gap: a structural hole under every client
fix we will ever ship.

**Shape.** `src/net/build-watch.js` — pure decision (`decideBuildUpdate`, `decideBuildPoll`,
`parseDeployedBuild`, `nextPollBackoffMs`) separated from fetching and DOM. 15-min poll while
visible; hidden tabs never poll; `visibilitychange → visible` re-checks (60s throttle) because the
returning player is the one about to act. Two severities: a dismissible bottom-centre card, and —
when `HearthriseSync.getAuthGate().dead` — escalation composed **into** the b331 sheet from outside.
Nothing reloads without a click; the copy never claims the progress is saved, because in that state
saving is what is failing.

**`src/net/{sync,auth}.js` untouched.** `getAuthGate()` was already exported, and
`showAuthExpiredGate()` already returns the existing element — so escalation composes with the b331
sheet without one line of churn in code that just shipped.

**Two things a mutation caught that review did not:**
1. The dismissal latch was **dead code** — `promptedFor` masked `dismissedFor`, so removing the
   dismissal changed nothing observable. Fixed by making the two facts distinct: only a dismissal is
   permanent; a card that vanished unacknowledged (DOM re-render) goes back up.
2. A per-poll `?bw=<ts>` cache-buster would have been a **slow Cache Storage leak** — the SW
   (legacy.js b111) treats every same-origin `.js` as shell and `caches.put()`s each distinct URL,
   so 96 permanent entries/day/tab. Dropped it: `no-store` bypasses the HTTP cache and the SW's
   shell strategy is network-first anyway. Guarded by a test that two polls hit the same URL.

**Limitation, stated.** This cannot rescue tabs already open on b332 and earlier — they have no copy
of it. It closes the hole from b333 forward. A server-pushed variant (realtime broadcast) would be
strictly better and rests on exactly the connection that is dead in this failure mode.

Smoke: **609/609**, 0 runtime errors (602 + 7). Ten mutations, each RED on the intended test.

---

## 2026-08-15 · b343 · Removing a rule the player could not parse — without removing its tests

**Ruling (Tyler, verbatim).** *"I think we just needed to make it a quest and get rid of the
license shit it's way too confusing. The marks that sell auto complete basically make it desirable
to do afk combat anyway."* He could not parse his own UI; round two wipes all 20 beta players to
hour one, so they meet the word with less context than he had. That is a usability finding and it
is decisive.

**What the gate actually was.** b341 shipped `src/core/licence.js` — a precondition asked once,
before `simulateSpan`, that declined a whole combat absence under 100 hand-landed kills. b342 built
five surfaces to explain it. Three facts settled the removal:

1. **It was a second lock on a door that was never open.** `TRAITS.auto_eat` is the real gate:
   `auto-actions.js` eats nothing without the trait, so an unattended fight ends in ~60 seconds. The
   trait costs 100 Bounty Marks and marks come from bounties played by hand. The economy already
   enforced "learn combat attended".
2. **The P0 it shipped for was an HONESTY bug, not a balance bug** — a new character died ~60s into
   an 8h absence and the card reported a normal base-rate night. That fix (`died` / `diedAfterMs` /
   `diedTo` on the receipt) is independent of any gate and survives untouched.
3. **`supabase/functions/hr-accrue` never adopted it** — zero references. The gate was client-only,
   i.e. decorative against the save-editing it was never meant to stop. Confirmed by the Edge payload
   hash being byte-identical after deleting the module (`65f0e8ed297f71b5…` before and after).

**The engineering lessons worth keeping.**

- **A rename of a quest id is a SAVE MIGRATION.** `field_licence → hundred_kills` looks like a data
  edit; it is not. `ensureRetentionState` merges by id, so renaming without moving the saves that
  hold it leaves the retired LABEL on screen AND seeds the new id fresh — a 1,500 XP re-grant to
  every player who had already finished it. `QUEST_ID_RENAMES` + `migrateQuestIds()` renames in
  place, carries `done`/`progress`, and dedupes (two rows under one id complete twice and PAY twice).
  Gated behind a `some()` pre-check so the hot path allocates nothing.
- **A predicate that three surfaces answer must be ONE function.** The gate's one genuine virtue was
  that every surface asked `licence.check()`. Replacing it with per-surface `hasTrait && foodSlot`
  copies would have rebuilt the drift. `awayFightSustains()` is that one function, published on
  window only because `features/combat-render.js` needs it.
- **Removing a state-dependent surface removes machinery you forget about.** b342's boss cards
  needed a third paint watermark (`lastLicOk`) and a once-a-second predicate call purely so the card
  would notice a player crossing the gate mid-session. Gone with the branch.
- **A mutation that "escapes" is usually telling you the test is aimed at the wrong thing.** Two
  did. (a) Parking the offline watermark did not fail my budget test — because `saveLocal` pins
  `offlineBudget.at` to `lastSeen` on every visible save, so `claimOfflineMs` is not the only writer.
  I re-aimed the mutation at the per-absence cap and wrote the masking into the test's comment rather
  than leaving an assertion that claims more than it proves. (b) The rename-dedupe carry-over was
  unreachable from my fixture until I built a save holding BOTH ids — and only in the order where
  the FRESH row is met first. Defensive code nothing exercises is debt, not safety.
- **Removing a gate makes previously-unreachable code paths reachable, and they may be wrong.**
  Measured in the browser: a new character's first away card printed
  `0m on the Boss of the Day (+100% drops)` — the featured line was gated on `featuredMs > 0` while
  `fmtSpanShort` floors to minutes. Unreachable while the span was declined; now the FIRST card a new
  player sees. Fixed to `>= 60000`, the same one-minute slack the death line uses.

**The word guard.** `b343-1` asserts /licen[cs]e/i appears in no player-facing copy via three passes
— authored tables (`QUEST_DEFS`, FTUE steps, `TRAITS`), BOTH branches of every state-dependent
renderer (away card x4 receipts, activity bar x2, boss cards x2, monster preview x2), and all 16
rendered panels including `title` attributes. Deliberately NOT a source scan: comments and test names
must be free to record WHY the thing was removed, and deleting that record is how it comes back.

**Verification.** 681/681 x 3 runs, 0 runtime errors, 0 console errors. 18 mutations, each RED on the
named test. Runtime-verified in a real browser: zero hits sweeping all 16 tabs + quests modal +
monster preview; the away card reads *"8h away — your camp was quiet. You died to Green Dragon 2s in
— the remaining 7h 59m paid nothing."* with a Train-a-skill CTA.

---

## b348 — THE SWITCH-ON TEST: half a seam, and the two lists that could not see each other

**The task.** Tyler ran the first real switch-on test and it failed in minutes: started woodcutting,
left, came back to a stopped run and (he reported) the daily-login panel again.

**What I measured before touching anything.** Three harnesses, each more faithful than the last:
the smoke-harness flag; a plain reload; and finally **no harness flag at all** (the account gate
opened by a planted session), which is the only configuration where the b260 4-second resume
watchdog actually runs — it is disabled under `__HR_TEST_HARNESS__`, so every previous
investigation of this path had been looking at a client Tyler does not have.

  * **Symptom 1 reproduced exactly.** `startSkill` put ZERO requests on the wire; `player_state`
    stayed `idle`/version 0. Cause: b347 wired four COMBAT declaration sites; the next merge widened
    `PAYABLE_KINDS` to include `gather`, `SETTABLE_KINDS` grew from it *by derivation*, and no client
    site was ever added. Nothing was wrong on either side.
  * **Symptom 2 did NOT reproduce, and the brief's hypothesis is falsified by the server's own
    records.** `version 0` + `0 player_intents` means `hr_apply` never ran, so no `accrued:true`
    envelope ever came back, so `applyEnvelopeState` never executed — it cannot have clobbered
    anything. Nothing in the accrue/record/activity path writes `G.dailyReward`; the claim persists
    to the local save and survives a reload; and the daily modal has exactly one auto-opener
    (`autoBoot`, once per page load, early-returns when not claimable). **Therefore the panel
    returning requires `lastClaimDay` to have been rolled back — i.e. a page reload with a stale
    save, of which `auth.js pullAndMaybeRestore` → `applyCloudOverlay` + `location.reload()` is the
    only candidate in this flow.** Reported as an open question with the one measurement that would
    settle it, rather than a fix aimed at a mechanism I could not demonstrate.

**The engineering lessons worth keeping.**

- **Derivation removes the second LIST, not the second SIDE.** `SETTABLE_KINDS = ['idle',
  ...PAYABLE_KINDS]` is good design and it is *why* this shipped broken: the widening happened in a
  file no client author reads, with no client-side diff to review. Any derived server allowlist a
  client must mirror needs a mechanical link, or the derivation hides the change from review.
- **One guard could not cover it.** "Nobody wrote the call site" and "the call site exists and is
  unreachable" are different failures. Node guard (lists ≡, call sites exist, catalogues ≡) +
  browser guard (iterate the client list, drive a REAL gesture, assert the bytes). Chain:
  *server ≡ client* ∧ *client ⇒ gesture on the wire*.
- **`idle` is two sentences that are byte-identical.** "You stopped and I know" vs "I was never
  told". Every character starts idle, so obeying idle as authority ends the run of every player whose
  save predates the seam. The client has to track which of its OWN declarations were acknowledged;
  an unacknowledged idle is a cue to DECLARE, not to stop. This generalises to every future intent
  that reconciles a client pointer against a server default.
- **A spy placed one level too high deletes the mechanism it is testing.** My first "one gesture is
  one intent" test spied `window.declareActivity` — which is where the quiet counter lives — so it
  recorded calls the real seam suppresses and failed on a bug that was not there. Moved to
  `HearthriseActivity.declare`, one level below the counter and above the kill switch.
- **A fixture that starts from the state where the bug cannot happen proves nothing.** The same test
  started every gesture from IDLE, so the activity mutex's cross-stop had nothing to stop, and the
  mutation that removes the quiet wrapper left the suite GREEN. Rewritten so each gesture
  *interrupts the other kind* — which is what a player does — and the mutation now goes red.
- **A latch's lifetime is a design decision.** The one-re-assertion-per-pointer bound was leaking
  across runs. Fixing it as "the budget belongs to a RUN; `endActivityRun()` returns it on any stop"
  is both the correct semantics and the thing that made the tests isolate.
- **Finishing a seam makes previously-unreachable code reachable, and it may be wrong.** b339's
  replacement gate carried the note "today this cannot fire". It fires now, on the first tap of a
  tree, and where the ack latch is already set it replaces the character silently — taking the daily
  reward's gold with it. Flagged as a P1 handoff rather than overturned: it is a standing ruling and
  a Designer/UX call, not a systems bug.

**Verification.** 712/712 × 4 runs, 0 runtime errors, 0 console errors; `AWAY-1 PARITY` green;
`bump-version.sh --check` green at 348. 16 mutations (8 Node, 8 browser), each RED and each naming
its own fault, every one bracketed by a green control and a green restore. Tyler's exact sequence
driven end to end in a real browser on the fixed build: intent recorded, `player_state` =
`gather/oak_tree` version 1, woodcutting still running on return, daily still claimed, stop declares
`idle`, cooking declares `idle` (not silence), zero console errors.

---

## 2026-08-15 · Revalidating the parked consumable-buffs branch, and Design Ruling 3.5

**Branch `worktree-agent-a06ecbcee310aa2c7` (`98e20a1`) needed no merge: it is already an ancestor
of `main`.** `git merge-base 98e20a1 main` returns `98e20a1` itself — it landed through
`b6aaa39 → b348`, and the KNOWN GAP it shipped with (legacy's flat gather/artisan replay could pay a
buff all night and drain none) was closed afterwards by b347 and generalised by b351's
`skillSim.sliceSpan`. Nothing survived to merge, nothing was redundant to delete, and no semantic
conflict was left to resolve. **`main` is a strict superset of the branch**, so the honest work was
to re-measure the claims and pay down the one duplication Ruling 3.5 names.

**Re-measured on merged main, in pure core (no browser, no legacy), exact numbers:**

| claim | combat (`simulateSpan`) | gather (`simulateSkillSpan`) |
|---|---|---|
| 10-min buff over an 8h night | `buffPaidMs` **600,000 ms**, expired + pruned | **600,000 ms**, expired + pruned |
| that night's work | 12,000 ticks | **6,005** actions vs a **6,000** control (**+0.0833%**) |
| **the 12× shape** — 300,000 ms buff, 3,600,000 ms absence | pays **300,000 ms** = **1.0000×** | **300,000 ms** = **1.0000×** |
| drain-is-not-a-nerf — 60-min buff, 15-min absence | spends **900,000 ms**, 2,700,000 left | spends **900,000 ms**, 2,700,000 left |

6,005 is the branch's own "honest" figure reproduced exactly; the pre-b347 flat loop produced 6,250.
**Both halves of Tyler's rule hold together** — buffs pay AND drain on all three away callers — and
the 1.0000× ratio is the number that says the pay-without-drain mint (12.0000×) is gone.
Existing coverage was already sufficient and was NOT duplicated: AWAY-5 measures the 12× shape on
combat (a 300,000 ms buff against a 3,600,000 ms absence), AWAY-16 on gather/artisan, AWAY-23 on the
over-cap window. The forfeited-tail drain lives OUTSIDE the branch arms in `processOffline`, so
AWAY-23 covers gather's capped night by construction; a gather-flavoured copy would have asserted
the same line twice.

**Ruling 3.5 — `blessed` had FOUR authors, not one.** The ruling named `combat-sim.js`'s literal;
b350/b351 had since copied the same `blessed: false` into `skill-sim.js` and `artisan-sim.js`'s
`emptySummary`, and `legacy.js`'s `lastOfflineSummary` carried a fourth. Each restated "blessings are
presence-gated (b227)" in its own comment. They agreed with `AWAY_SCOPE.blessing` by coincidence of
authorship. All four now read `channelApplies(CHANNEL.BLESSING, ctx)` — the resolver `buffs.js` asks
and the file `rateMult` already comes from — so the first world-boss blessing that pays away flips
one line and every receipt follows, including the Edge Function's (it imports `combat-sim.js`).
Guarded by **AWAY-24**, four mutations, each RED independently after a green control.

**Learnings.**
- **"Parked branch, needs merging" is a claim to verify, not a premise.** One `git merge-base` saved
  a whole speculative conflict resolution.
- **A duplicated constant multiplies while a branch is parked.** One `blessed: false` became four
  because b350/b351 copied `emptySummary` from a *correct* sibling. Copying a correct file is how a
  restated rule spreads — the copy gets reviewed against the original, never against the authority.
- **`Object.freeze` on the authority makes the obvious test impossible.** `AWAY_SCOPE` cannot be
  flipped at runtime, so a guard cannot mutate the table. Discriminating by *context* (`away:true`
  vs `away:false` on the same span) catches a re-hardcoded literal in both regimes without
  unfreezing anything; where there is no second context (`processOffline` is always an absence) the
  discriminator has to be structural, which is what AWAY-12 already established here.
- **Do not add a defensive fallback that cannot fire.** My first `_awayBlessed` returned `null` when
  core was missing. `processOffline` dereferences `window.HearthriseCore.away.creditWindow` a
  hundred lines earlier, so the branch was unreachable — and the only value it could have returned
  was a fifth handwritten copy of the rule. Removed; the call is unguarded, matching the stated
  convention of the `creditWindow` call above it.

**Verification.** 723/723, 0 failures, 0 runtime errors (722 baseline + AWAY-24). Edge payload guard
RED as expected — `src/core` changed, so the deployed `hr-accrue` bytes no longer match the repo
(`2673befa442f5c40…` deployed vs `788b4222fb255f75…` packed). Redeploy is the Coordinator's, not
mine; no push, no deploy, no migration.

## 2026-08-16 · b354 · Two small client features, and the one I nearly built twice as expensive

**Task.** (1) Sell auto-eat (100 Bounty Marks, Tyler 2026-08-09) in the Bounty Shop, where the marks
are. (2) Move the Build button on every building-upgrade panel above the fold.

**1 — the offer.** The instruction was "add the row in the SOURCE the generator reads and
regenerate". I did exactly that first: a `{trait:'auto_eat'}` row in `legacy.js` BOUNTY_SHOP,
`spendMarks` delegating to `buyTrait`, `gen-shops.mjs` mapping a delegating row to `trait:auto_eat`,
both generated files regenerated. It worked, 735/735 in-page — and the **Edge payload guard went
RED**: `src/data/shops.js` is bundled into the deployed `hr-accrue` payload, so a shop-table change
of any size requires a production redeploy. Measured, not assumed: HEAD packs to `295c0c62…`, which
is exactly what production reports.

That is the cost that made me look at the design again, and the design was wrong on its own terms:
`bounty.auto_eat` and `trait.auto_eat` would be **two offer ids for one purchase** — same price, same
currency, same unlock — which is a second thing to bookkeep once-per-character the day marks get a
server home, and a permanently-refused `namespace_unsupported:trait` row in `hr_unlock_offers` until
then. The generated catalogue's unit is the purchase, not the button.

Shipped instead: `bountyShopOffers()` — the board's own upgrades **plus every trait priced in
marks**, composed at render. One authored offer, two storefronts. The catalogue, both generated
migrations and the Edge payload are byte-identical to HEAD; no redeploy, no migration, nothing
staged. It also scales by data: the next marks-priced trait appears on that screen by existing, and
a test asserts that rule rather than that row.

**Bounty purchases are still 100% client-side** — `spendMarks` moves `G.bountyHunter.marks` locally,
and `marks` has no server column at all (`catalogue.js` refuses every marks-priced offer by name).
Nothing here made that better or worse; it is the same debt, now with one more thing priced in it.

**2 — the Build button.** The cause was structural, not cosmetic: `actions` was the LAST section of a
descriptor whose earlier sections are a flavour note, a bonus list and a five-rung ladder, all inside
`.hr-room-body`, which is the element that scrolls. Fixed in the **shared seam** rather than in two
callers: a descriptor marks one control `pin: true`, `RoomModal` hoists it out of the body into a bar
between the header and the scroll container, with its `costs` chips. Both pillars adopt it by adding
a flag (homestead Build/Upgrade — pinned even when disabled, because "here is what is short" is the
answer the player came for; castle Commission and Raise the hold). Any future consumer of the seam
gets it free, and `hoistPin` is pure and returns a new section list, so `roomDescriptor` stays the
one answer to "what controls exist" while the renderer owns "where they are drawn".

**Learnings.**
- **A guard that fails on a correct change is telling you the change costs more than you thought.**
  The Edge payload guard did not find a bug in my row; it priced it. A redeploy of the engine that
  owns every progression value, to sell an offer the server refuses by name, is a bad trade — and it
  was only visible because that guard was made un-skippable after the b343 incident.
- **"Add it to the source the generator reads" is right for a NEW thing and wrong for a SECOND
  STOREFRONT.**
- **Pin the disabled control too.** The pre-fix screen's real failure was a player opening a room and
  seeing nothing actionable; a Build button reading "Missing 500 gold" at the top answers that, and
  one hidden below three sections does not.
- Mutation-proven, each RED alone after a green control: build bar removed → the b354 DOM test only;
  composition removed → the b354 offer test only; `spendMarks` charging before delegating (the
  double-debit) → the offer test, on the exact 137→37 arm.

**Verification.** 735/735, 0 failures, 0 runtime errors, **three consecutive runs**, every infra
guard green including Edge payload parity. Runtime-verified in Chromium at 1280×820 and at 922×423
(paione's landscape phone): Build fully in the viewport with the body genuinely scrolling under it,
console clean, Auto-Eat at the top of the Bounty Shop at 100 marks. No new persistent state, so
nothing to migrate. No push, no version bump, no deploy, no migration.


---

## 2026-08-16 - THE MONSTER ROSTER WAVE (b356) - branch `worktree-agent-a50a3e6ac6538c778`

**Purpose.** Land the Tyler-approved 81-monster roster + 11-class taxonomy as DATA, ship the
`MONSTER_ALIAS` prerequisite first, and update every consumer. **31 -> 111 monsters, 2 -> 14 bosses,
6 families -> 11 classes.** Smoke **752/752, 0 runtime errors, three consecutive runs** (was 736).

**The four architectural decisions, and why.**

1. **The CLASS carries the weakness; a monster overrides AT MOST ONE AXIS.** `src/data/monster-classes.js`
   is the whole taxonomy. Adding a monster is `cls:'undead'` and nothing else; a class-wide balance
   change is one row, not 112 edits. `overrideAxisOf()` + `auditRoster()` make "a monster with two
   overrides is rejected in review" mean *the test run rejects it*. 19 of 111 monsters override, all
   single-axis.
2. **The profile is MATERIALISED onto the row, not resolved at read time** (`applyClassProfiles`,
   idempotent + pure, called once at the bottom of `monsters.js`). Twelve live consumers read
   `monster.weaponWeak` as a plain field and two are shared with the Edge Function. A resolver-only
   design would have meant touching all twelve AND leaving a permanent trap where any new reader that
   forgets the resolver silently sees `undefined` and disables the weakness. This way the class table
   stays the single authoring point and the row stays a plain, fully-specified object.
3. **The tier curve is a TABLE, and it is measured, not invented.** `TIER_BANDS` is the literal
   min/max of every stat of the 31 originals, per tier, reproduced by a one-liner in the file's own
   header. All 80 new monsters were placed inside those bands by archetype. `auditRoster` fails the
   build on a stat outside its band - so a future content drop cannot flatten the pacing curve, which
   is the thing that actually breaks at 10x content.
4. **Portrait paths became a MANIFEST** (`src/data/monster-art.js`). A hand-written map cannot express
   "expected but not yet delivered" - only "404" or "silently missing". The manifest names all 111,
   `SHIPPED` names the 30 that exist, `wiredIconMap()` is the intersection, and the FILENAME IS
   DERIVED FROM THE ID so a mis-map is unrepresentable. `monsterArtPreflight` reconciles it against
   the filesystem in both directions.

**Debt paid down (not asked for, but it was the blocker).**
- **legacy.js's second `MONSTERS` copy is DELETED** (`const MONSTERS={}`). b342 measured 14 of 31
  entries diverging and two silently deleting a live drop. `MON-ONECOPY-1` keeps it gone.
- **`data-integrity.js`'s MONSTERS check was BLIND** - it compared a *reference* to the merged object
  against ESM, i.e. against itself. Replaced with a count captured eagerly (a number, immune to the
  merge). **The ITEMS half is still blind** - see DISCOVERIES, it is now the top debt item.
- **`remapItemIds` never walked `dropLog[mon].drops[item]`** (pre-existing since b244). Fixed.

**Ruling I made and own: DEC-NEUT-01's open item.** Retiring `neutral` deletes the x1.15
`NEUTRAL_DROP_BONUS` that 7 monsters - including the Green Dragon - were paid for opting out of the
triangle. Re-homed as an explicit per-monster `dropBonus:1.15` on exactly those 7. Nobody is worse
off, the engine loses a magic constant, and drop-rate identity becomes a data lever any monster can
carry. `MON-NEUT-1` measures all 7 at exactly 1.15 and asserts `goblin` did not acquire one.

**Files changed.** `src/data/monster-classes.js` (new), `src/data/monster-art.js` (new),
`src/data/monsters.js`, `src/legacy.js`, `src/main.js`, `src/core/combat.js`, `src/core/bounty.js`,
`src/core/botd.js`, `src/utils/data-integrity.js`, `src/features/smoke-test.js`,
`tests/run-smoke.mjs`, `supabase/migrations/2026-08-11-catalogue.generated.sql` (regenerated).
**Intentionally untouched:** `src/dungeons.js` KEY_DROPS (no live id renamed, so nothing broke;
adding sources is an economy change -> Designer), `src/data/glyphs.js` (new monsters fall through to
emoji, which is the existing last-resort fallback), `bosses.js` (Elderscale stays a raid boss - the
review book names it only to unify vocabulary, so it is NOT a 111th... it is not a MONSTERS row).

**Save migration.** No new persistent state. `MONSTER_ALIAS` ships empty-but-live (no live id was
renamed - deliberately, because the layer did not exist yet). `FAMILY_ALIAS` is NOT empty and runs on
every load: it folds `killsByFamily` so a veteran does not get a dead "Beast" row beside "Mammal".
Mythic held two monsters and an aggregate cannot be split - **ruled: fold Mythic into Demon**, which
keeps total kills exact at the cost of a small misattribution in one display-only stat.

**Performance.** `applyClassProfiles` is one O(n) pass over 111 rows at module load. No new
per-tick or per-frame work. `_monsterIcon` grew by 0 entries today (81 pending), so no new requests.

**Known limitations.** (1) The Edge Function MUST be redeployed before this ships or away combat on
the 80 new monsters pays nothing - it fails closed, so no time is confiscated, but the player earns
nothing. (2) 81 portraits are owed; they degrade to glyphs until then. (3) Collection-log completion
% drops for existing players (denominator 31 -> 111) - the accepted pre-wipe cost. (4) The element
axis is DATA now but no combat term reads it yet; that is the enchanting/elements work, sequenced
after this by Tyler's own ruling.

**Not done, per instructions:** no version bump, no push, no migration applied, no Edge deploy.

---

## b361 — "AWAY 0h" DURING LIVE PLAY, AND THE TRADE LEDGER (2026-08-16, Systems Engineer)

Two Tyler reports, one seam: **server events surfacing to the player.** Branch `agent-a8a3e731129bdbafc`.

### TASK 1 — THE SENTENCE WAS WRONG, THE MECHANICS WERE NOT

**Render sites found (all four, because "the toast" was only one of them):**
- `src/legacy.js` `applyServerEnvelope()` — the toast. **This was the reported site.**
- `src/features/home-dashboard.js` — the `While you were away` card + its `>= 0.1h` liveness gate.
- `src/legacy.js:~10755` — the welcome-back modal's row list (already keys on `_fresh` + a real span).
- `src/net/activity.js` — writes `source:'switch'`, the ONLY discriminator that existed.

**The defect.** Since b356–b360 a span settled WHILE ONLINE goes through the same envelope, the same
applier and the same `summaryFromAway` receipt as a genuine absence — by design, one payment path
(`live-settlement.md` §0). The only thing telling the two apart was `source === 'switch'`, which an
**accrue**-triggered settle never sets. So every live settle fell through to the absence branch and
claimed "Away 0h". Nothing about what is credited was wrong, or is changed.

**The signal chosen: THE CREDITED SPAN (`grantMs`), threshold 10 min. NOT `document.hidden`.**
Three reasons, in order of weight:
1. `grantMs` is **server-stated**; `document.hidden` is a client observation, and this whole module
   exists because a client observation is not authority.
2. **`document.hidden` cannot see the case that matters most.** The commonest real absence is closing
   the tab; a page that is not running never fires `visibilitychange`, so on the next boot there is no
   "was hidden" flag — only a document that has been visible since ms zero. A visibility rule would
   label an eight-hour night a "sync". That is the same bug pointed the other way, and **worse**:
   under-claiming a real night is a bigger lie than over-claiming ninety seconds.
3. It degrades honestly. A four-minute kettle break rendering "Synced — +N items" is still true;
   "Away 0h" on a live settle is not true of anything.

10 min is derived, not taste: §3.1 recommends a 90 s settle cadence, the rate gate allows 30/min, so
no legitimate settle is near it — and it is comfortably under the away card's own 0.1 h (6 min) gate,
so **the toast and the card now read the same classifier and cannot drift** (the b342 failure).
Death overrides the span, keeping b343's ruling verbatim.

**Second, structural fix:** the sentence was inline in `applyServerEnvelope`, reachable only with a
live envelope + session + server — i.e. **no test could read the string that was wrong.** It is now
`accrue.js#receiptSentence`, pure, and `SYNC-4` asserts the literal reported text.

### TASK 2 — THE TRADE LEDGER

**Data access path: an EXISTING RLS read. No new surface, nothing for Security to review.**
`2026-08-17-market-v2.sql` §2 already ships
`create policy "own sales readable" on public.market_sales for select using (auth.uid() = seller_user_id or auth.uid() = buyer_user_id)`
plus `grant select on public.market_sales to authenticated`. A plain PostgREST GET with an `or=` filter
reads exactly the caller's own rows on both sides. **The `or=` filter is bandwidth, not the boundary —
RLS is, and it holds with the filter deleted.** No RPC, no SECURITY DEFINER, no migration, no deploy.

**⚠ NO COUNTERPARTY NAME, AND THAT IS THE SERVER'S ANSWER, NOT AN OMISSION.** market-v2 carries no
denormalised name on `market_sales` (unlike `market_listings`, which keeps `seller_name`) — S17
specifically stripped this table's public read because it published both auth UUIDs and every player's
trade history. A name would need a new join/view or a definer function. The panel names the ITEM and
the GOLD and stays silent about who; `LEDGER-3` asserts no auth UUID reaches the DOM.

**Three states, and the middle one is load-bearing:** `unknown` (never read — say so) vs `ok`+empty
(genuinely no trades) vs populated. A failed read rendering "you have never traded" would be the client
asserting what it cannot know — the same absence-is-not-a-claim rule `applyEnvelopeState` follows.

### SELF-CRITIQUE THAT CHANGED THE WORK
- First draft of the sync toast duplicated the sentence logic in legacy.js. **Extracted** — an
  untestable sentence is how the bug shipped.
- First draft gave the ledger amounts a gold pill and a muted outlined pill. **Measured in a real
  browser: colour, background AND border were all overridden** by `#panel-market`'s Hearthlight sweep.
  I did not win the specificity war — direction is carried in words (`+`/`−`, "Sold"/"Bought"). Net
  new theme-fragile CSS: **zero**. Logged in CONFLICTS.md for the Art Director, with the one-line fix.
- The away card's gate now excludes `source:'switch'` receipts too. Deliberate — a switch is not an
  absence — and a behaviour change worth naming rather than burying.

### VERIFICATION
- `node tests/run-smoke.mjs` **771/771, three consecutive runs, 0 runtime errors, 0 console errors.**
  (Baseline 764; +7.) One run aborted on `ERR_MODULE_NOT_FOUND` when the shared `node_modules` was
  wiped mid-run by something outside this worktree — external, retried clean.
- **All 7 new tests mutation-proved**, 6 mutants: classifier→always-away, announce→always-true,
  salesSince→count purchases, unknown→renders-empty, goldDelta→always-net, sync→always-name-gold.
  Each turned exactly the intended tests red.
- **Runtime, real browser, real renderers:** live settle → `Synced — +13 items, +104 XP` (no "Away",
  no "+0 gold"); real night → full away receipt **+ ` · 2 listings sold · +340 gold`**; zero-value
  settle → **`null`, silent**; away card → `Your market stall: 2 listings sold · +340 gold.`; live
  settle draws NO card, an 8h night does. Console clean.
- **Layout: 4 combinations** (desktop 1440×900 + landscape phone 852×339) × (hearthlight + cozy-light).
  0 px document overflow, 0 overflowing rows even with a 1,200-qty / 342,000g row, tab selected-state
  distinguishable by border in both themes, 14.5 px floor respected. Screenshots reviewed.

### BLAST RADIUS / DEPENDENCIES
Touches the ONE receipt every welcome-back surface reads, so the classifier is deliberately additive:
every existing field keeps its meaning, `summaryFromAway` is unchanged, and every new function is pure
and fails open to the pre-b361 sentence if `HearthriseAccrual` never published. `market-history.js` is
imported eagerly (not lazily like the Supabase market backend) so its pure half exists in a build that
was never signed in; it reaches the backend through `window` at call time, so no Supabase build is a
hard dependency. Nothing in either task is consulted by a payment path.

**Save migration: NONE, by construction.** The ledger cache is module scope, never `G`. The
"since last seen" window is derived from the receipt the server already wrote
(`windowFrom`/`windowTo`, falling back to `at - awayMs`), so there is no new save field and no new
server state — a summary with its own watermark would be a second, drift-prone idea of "last here".

**Performance.** The ledger read is coalesced (one in-flight request), TTL 60 s, capped at 200 rows
server-side, and fires only from a market render or a receipt. It repaints the panel only while the
market is the active tab. No new per-tick or per-frame work.

### TECHNICAL DEBT
Paid down: one untestable inline sentence became a pure tested function; the away card and the toast
now share one classifier instead of two independently-drifting gates.
Added: none intentionally — no new persistent state, no new server surface, 3 new CSS rules (tabs
only), one new gold-site census row (declared, `false-positive`).

### KNOWN LIMITATIONS
1. **No counterparty name** — the server does not expose one (above). Not a client fix.
2. The ledger shows the last 200 rows and does not paginate. At 10× content that is a "load more",
   not a rewrite: the read already takes a `limit` and `market_sales_seller_idx (seller_user_id, at desc)`
   makes a keyset page free.
3. The away line counts **sales only**, not purchases — deliberate (a purchase was your own action),
   but it means a player who bought while away via a buy offer sees nothing. Buy offers have no server
   story at all yet (`MARKET_BUY_OFFERS` in gold-sites.js), so there is nothing to report.
4. `.mk-qty` renders ink instead of gold on the market screen in Hearthlight — **pre-existing**, found
   by this work, logged in CONFLICTS.md, Art Director's ruling.

**Not done, per instructions:** no version bump, no push, no migration, no deploy. Imports at `?v=360`.

---

## b372 — P0: THE HERO-SLOT SWITCH DUPLICATED THE CHARACTER (live FTUE finding)

**Root cause (confirmed in code, then reproduced in a real browser):** `switchSlot()` moves
`profile.activeSlot` and clears/replaces SAVE_KEY, then `switchSlotAsync` calls `location.reload()`.
The reload fires `pagehide` **while `window.G` is still the OUTGOING character**, and two listeners
write it: `legacy.js` pagehide -> `saveLocal()` (rewrites SAVE_KEY, undoing the clear) and
`net/sync.js` pagehide -> `snapshotIfDue(true,true)` (uploads it with the slot resolved LIVE, i.e.
onto the **target's** `game_saves` row). Boot then prefers the "newer" local clone over the target's
older cloud save and the next autosave cements it. Net effect per switch: one character cloned, one
character's save destroyed.

**Fix — a save QUIESCE LATCH, armed before the pointer moves, held through the reload.**
`multi-character.js` `beginQuiesce(outgoingSlot)` / `saveQuiesced()` / `quiescedOutgoingSlot()`.
`saveLocal` becomes a no-op while quiesced (the same shape as the b318 `__saveParked` gate);
`snapshotIfDue` refuses to start a new upload; `buildSnapshotRequest` addresses an already-in-flight
one to the **outgoing** slot. Nothing is lost: `switchSlotAsync` already does a synchronous
`saveLocal()` **and an awaited cloud flush** of the outgoing character before it swaps, and refuses to
swap at all if that flush times out. The latch **self-heals by age** (15s) so a reload that never
happens can never silently disable local saving.

**Second layer (the class, not the instance):** the save blob is now stamped `_saveSlot`
(`_`-prefixed -> never uploaded), and `loadLocal` **parks** (never deletes) a save stamped for a
different slot and boots as if there were no local save — cloud or fresh. Unstamped (pre-b372) saves
are never accused, so no existing player is parked on upgrade.

### LEARNINGS
- **A busy latch cleared in a promise tail cannot protect a teardown.** `_switching` is cleared in a
  `.then()` — a microtask, which runs *before* `unload`. Anything that must survive the navigation has
  to be a separate latch that the *new page* resets.
- **"Which slot is active" and "which character are these bytes" are two different questions.** Every
  cross-slot data-loss bug so far (b339, b342, b372) is the gap between them. `resolveActiveSlot()`
  answers the first; during a switch only the second is safe, which is why `ownerSlotForLiveG()` exists.
- **`switchSlot()` removes SAVE_KEY via raw `localStorage`, bypassing `HearthriseStorage`,** whose
  in-memory mirror therefore keeps a stale copy for the life of the page. Harmless today because a
  reload always follows — a real trap for any future no-reload switch. Logged as debt.
- The only way to observe the transition window from outside is a seam: `location.reload()` cannot be
  stubbed. Hence `switchSlotAsync(id, { duringTransition })`, and a browser-level guard that drives a
  REAL reload and reads what actually survived.

---

## 2026-08-23 — OPEN BETA at the front door (branch `agent-a4b1b5fffc2a6ed2a`, commit `653b0bf7`)

The invite code stops gating account creation. `src/net/account-gate.js` + `src/settings-page.js`
now put the code BELOW the credentials, optional, collapsed behind a `Have an invite code?`
disclosure; `src/beta-banner.js` copy switched. Suite **1003/1003** (999 + 4 new guards).

### HANDOFF (also in CONFLICTS.md)
The SERVER gate (`2026-08-23-beta-invite-gate.sql`) is untouched — `supabase/**` was out of lane.
Until it comes off, a codeless signup is refused. **Switch the server gate off FIRST, then ship
this build**; the old client always sends a code, so it survives a relaxed gate, while the reverse
order costs signups. The transitional copy exists either way.

### LEARNINGS
- **`null` vs `{}` vs `{invite_code:''}` is the whole change.** `auth.js signUp()` takes a
  no-metadata branch on a falsy third argument, so ONLY `null` produces a GoTrue body with no `data`
  key and therefore `raw_user_meta_data->>'invite_code'` = SQL NULL. `{invite_code:''}` satisfies
  every DOM assertion a test could write and still reaches the gate as a blank string. Proven by
  mutation: re-planting the old literal escapes the markup checks and is caught only by reading what
  left the client.
- **Removing a required field is not the same as making it optional.** A visible field labelled
  "Invite code" reads as a closed door regardless of the word "optional" beside it — which is why
  this is a disclosure and not an un-`required` input.
- **Making a pre-check conditional matters as much as making the field optional.** Left
  unconditional, `validateInvite('')` POSTs `p_code:''`, the RPC refuses it, and the NORMAL signup
  dies on a check for a thing it deliberately does not carry. Mutation M3 reproduces exactly that.
- **One opaque server error can have two causes, and only the client knows which.** GoTrue answers a
  refusing trigger with "Database error saving new user" whether or not a code was presented, so
  `humaniseAuthError` now takes `hadCode`. Translating without it blames the player for our rollout.
- **A guard whose premise the product retires should be AMENDED, not deleted.**
  `tests/beta-invite-gate.mjs` kept its whole server half (gate is AFTER INSERT, exactly-once, fails
  closed) and only re-pointed its client half. A gate that is switched off but still installed is one
  migration from being switched back on.
- Debt paid: the front door's Discord URL was written twice; it is now `DISCORD_INVITE` +
  `discordLink()`. Debt added: none. New seams `_wire` / `_humaniseAuthError` exist because the
  wall's markup was testable and its BEHAVIOUR was not.

---

## 2026-08-29 — b492 · KILL-GOAL XP: the phantom `combat` skill that never paid (security S7)
**Branch** `fix/kill-goal-xp-hitpoints` (worktree `worktrees/kill-goal-xp`, rebased onto `dce57d2f`)
**Commit** `aca6088f`

### THE DEFECT (pre-existing, live, invisible)
`hr_goal_rewards` priced the XP of `kill_any` / `kill_more` / `wk_kills` as skill id `'combat'`.
`combat` is not an `hr_skills` row — the table carries attack/strength/defense/hitpoints/ranged/
magic/prayer, and "combat level" is DERIVED from them. `hr_claim_goal`'s mint planner filters with
`exists (select 1 from hr_skills where skill_id = v_k)`, so all three grants went into `skipped_xp`
from the day the RPC shipped: **the XP component of every kill goal in the game has never been paid**,
while the quest modal went on printing it as part of the price. Client-side, `addXp('combat')`
mirrored the mistake and invented a phantom `G.skills.combat` that no settle ever confirmed.

### WHY IT SURVIVED — the lesson worth keeping
It was **documented**. §8 of `2026-08-23-modal-goal-claims.sql` raised a `NOTICE` naming it at apply
time, and `tests/modal-goal-claim.mjs` carried it in a `PHANTOM_XP_SKILL` exemption map with an owner
attached. Both were honest and both were useless: a notice in an apply log nobody reads is not a
control, and a declared defect keeps the build green by construction. **An exemption map with an
entry in it is a defect the team has agreed to keep.** Four builds, every player, silently short-paid.

### THE FIX (Designer ruling, final)
XP lands in **hitpoints**, RETUNED not translated: kill_any 50→**100**, kill_more 200→**300**,
wk_kills **1000** held. Gold/gems/targets/counters untouched. `hitpoints` is a real `hr_skills` row
AND a server-accrued skill (`skill-authority.js ALWAYS_COMBAT_XP_SKILLS`), so the credit lands in the
record the absolute envelope reconciles — it cannot evaporate on the next settle, which is the whole
reason a period reward is credited server-side.

### ANTI-MINT (hard rule, recorded)
**No conversion of any existing `G.skills.combat` into hitpoints, anywhere.** That number was never
server-authored; folding it in would mint RANKED XP (hitpoints feeds combat level and the
leaderboards) out of a client artefact. `2026-08-17-cutover-import.sql` already drops the key by name
and `tests/cutover-import.mjs` C7/C8 assert both that it never reaches `player_skills` and that the
drop is REPORTED. The only surviving reads were in `smoke-test.js` (save/restore scaffolding) and are
now gone. Ceiling for the record: **400 HP XP/day + 1,000/week**, structural (catalogue + once-guard).

### THE CLASS-KILL (three nets, all mutation-proven)
1. §GATE(b) promoted `raise notice` → `raise exception` on BOTH probes (xp-vs-`hr_skills`,
   items-vs-`hr_items`). An authored reward naming a non-skill/non-item now **fails the apply**.
2. `PHANTOM_XP_SKILL` **deleted**. New `C14b` grades every catalogued xp key against the **rebuilt
   `hr_skills` table** (a different source from the client's `SKILLS_DEF`, which BIND-PAY uses), with
   **no exemption list**. Two new mutations: `phantom_xp_skill_at_apply` (the database must refuse)
   and `phantom_xp_skill_past_the_gate` (the repo must still refuse with the database gate softened
   back to a notice — the exact configuration the defect lived in).
3. In-page `b224` asserts the claim MOVES `G.skills.hitpoints` by ≥ the authored 300 and never writes
   `G.skills.combat`. Mutation-proven: reverting the client row to `{combat:200}` turns the suite red
   with *"claiming a kill goal paid 0 hitpoints XP"*.

### THE ONE CARVE-OUT I DID NOT CLOSE (deliberate, named)
The items probe keeps exactly one exemption: `gold_500`/`small_bones`, the **open b464 repo⟷prod
drift** — and that row also fixtures §GATE(e) and C9 as the empty-reward case. Closing it means
fixing the row AND re-pointing two fixtures at a synthetic goal: a separate change with a separate
owner. So the carve-out is **staleness-checked** — if the row stops naming the phantom, GATE(b)
raises telling you to delete the exemption. It cannot outlive the drift it exists for.

### PRODUCTION DISCIPLINE
`2026-08-23-modal-goal-claims.sql` is **NOT re-applied** — it owns the table wholesale
(`delete` + refill) and would silently revert the live gold_500 hand-patch. The prod change is
`supabase/migrations/2026-09-01-kill-goal-xp-hitpoints.sql`: REVIEW ONLY, three rows, `xp` column
only, fail-closed on drift, idempotent (accepts the ruled shape so a repo rebuild still replays),
self-verifying (re-runs `hr_claim_goal`'s own `hr_skills` filter and asserts gold/gems did not move).
Registered in `tests/schema-apply-order.json` §order with a full note.

### LEARNINGS
- **A `raise notice` is documentation, not a gate.** If the condition is "this must never be
  authored", the only honest verb is `raise exception`. Everything else is a comment with a
  transaction id.
- **The side that SPENDS a catalogue is the side that must grade it.** Checking reward xp keys against
  the client's `SKILLS_DEF` only proved two client-side copies agree. `hr_claim_goal` spends
  `hr_skills`, so C14b reads `hr_skills` out of the rebuilt database. Two independent sources, either
  can catch the other.
- **A skipped component is safe for the server and unsafe for the player.** `skipped_xp` protects the
  economy and silently short-pays a price the modal already quoted. "The RPC handles it safely" was
  true and irrelevant.
- **Rule now recorded in three places so the two XP patterns cannot drift:** XP the CLIENT pays for
  something it OBSERVED IN THE MOMENT may style-route (`completeQuest` → `killXpRoute` — correct,
  left alone); XP the SERVER grants for a PERIOD objective names a CONSTANT skill id, because no
  style exists at claim time and the server may neither invent one nor trust a client-supplied one.
- Debt paid: one exemption map deleted, two `raise notice`s promoted to gates, a phantom's last two
  client reads removed. Debt added: one staleness-checked carve-out (the pre-existing b464 drift),
  and `b224` now also restores `G.playerMaxHp` because a REAL skill can level where the phantom could
  not.

### TEST RESULT (final, post-rebase onto `dce57d2f`, quiet machine)
`passed 1071/1071 · failed 0 · runtime errors 0 — All green` (exit 0; 1071 not 1070 because main's
session-tally integration added one test). Two earlier post-rebase attempts died at exit 127 mid-run
under concurrent-agent load (3 node.exe at 620MB/1.1GB/815MB + 27 chrome.exe) and flagged
`auth-resilience` + `icon-boot-order`; **both pass in the clean run**, confirming the documented
parallel-suite flake rather than a regression. Mutation proof of the new in-page assert: reverting the
client row to `{combat:200}` gives `1069/1070 failed 1` on exactly
*"claiming a kill goal paid 0 hitpoints XP, but the reward line promises 300."*

### HANDOFF
- **Coordinator** — apply `supabase/migrations/2026-09-01-kill-goal-xp-hitpoints.sql` to production
  via the Management API. It is fail-closed: if prod has drifted it raises `... has DRIFTED ...` and
  changes nothing. Client bump required (`src/legacy.js` changed).
- **Art Director (P4, pre-existing)** — `rewardSummaryHTML` (legacy.js ~20094) prints the RAW skill id
  in the modal's reward line (`300 hitpoints xp`) while `rewardSummary` (the claim toast) resolves it
  through `_rsSkill` → `SKILLS_DEF.name` (`300 Hitpoints XP`). Not introduced here — it printed
  `200 combat xp` before — but it is now the only place the fixed reward reads wrong. Fixing it
  changes rendered text on every goal row, so it belongs to a visual-gated pass, not this one.
## b492 — the property TIER is derived from the server rung, not residue alone (branch `fix/property-tier-derive`, commit `2b588db1`)

**Two live reports, ONE root** (Paione, 2026-08-29): "hire a worker and it disappears" +
"the problem with the planting in farm". Both are the same integer coming back 0.

### What was actually wrong
`G.homestead.tier` is a **RESIDUE** field — a self-only bag the server stores verbatim and
derives no authority from. Six systems read it through one function (`getTier`): farm-plot
count, worker slots, room prerequisites, offline-cap hours, the castle XP capstone, and the
next-upgrade price. When a residue save was lost — the rpc-gate window froze
`client_state_put` for five builds — the tier fell back to 0 and **nothing re-derived it**
from the rung the player had paid for. The server had `property:homestead = 1` and
`worker_hire = 1`; the client showed Wanderer's Camp, 2 plots and `Workers 1/0` beside a
worker the server owned.

### The rung was already on the wire
`hr_state_of` projects **every permanent `player_progress` row** in the top-level `progress`
array (permanent rows, `period_key = ''`, are read unfiltered). So the fix is **client-only**:
no migration, no server change, no security review. `src/net/property-record.js` is the read
side — the exact analogue of `rooms-record.js`, which already shapes `room:<id>` rows out of
that same array.

### Learnings worth keeping
- **A residue field that GATES capability is a bug waiting for a lost save.** Residue is the
  right home for "what have I already been shown"; it is the wrong sole home for "what have I
  bought". The test for a residue field is now: *if this value vanished, would the player lose
  an ability?* If yes it needs a server-derived floor. `heroSlotsUnlocked`, `unlockedRecipes`,
  `entitlements`, `ownedThemes`, `ownedCosmetics` and `renown.claimed` all deserve the same
  question — several already have server rows nobody reads. **This is a class, not a bug.**
- **max(server, residue) — never server-only.** `progress` is capped at 1000 rows with a
  `progress_truncated` flag, and a build predating a projection sends no array at all. Under
  server-only, every one of those DEMOTES a castle owner to a bedroll — the same bug from the
  other side, hitting players whose residue was fine. Absence is not a claim.
- **Separate OBSERVE from REPAIR and the ordering hazard disappears.** `notePropertyUnlocks`
  only ratchets a module cache, so it is safe to call from any path at any point in boot;
  `healPropertyTier` repairs at the READ. A heal written into G at envelope time would have
  been clobbered by the residue hydrate that follows it in `settle()` — the exact race class
  that produced this bug's neighbours all week. Repair-at-read cannot lose that race, and
  because `homestead` is residue the raised value uploads itself on the next save.
- **The idle-boot class is now three deep** (inventory b46x, crew b477, property b492). Any
  state hydrated ONLY from `applyEnvelopeState` is lost on an idle boot, because hr-accrue
  answers `{accrued:false}` and that function never runs. **Anything hydrated from an envelope
  needs a call site on the boot `hr_load` path too.** Worth a guard that enumerates them.
- **Two rows, two independent heals.** The crew cap is floored by `worker_hire` as well as by
  the tier, so a truncated `progress` that drops either row still heals the crew.
- **Found while there:** `getTier()` was unclamped, so a garbage residue tier made
  `TIERS[n].plots` a TypeError that would take the House *and* the farm down (the farm asks for
  the plot cap every render). Latent since b201; closed by clamping at the one read.

### Verification
Suite **1074/1074, 0 failures, 0 runtime errors** (clean-HEAD baseline 1070/1070 — exactly +4).
**Mutation-proven:** reverting ONLY the read site in `homestead.js` (module and observers left
in place) turns all four b492 tests red with the right diagnostics. Runtime proof in a real
booted client: House card goes Wanderer's Camp / 2 plots / `Workers 1/0` → Hearthside Homestead
/ 4 plots / `Workers 1/1`, the farm goes 2 tiles → 4 plantable, Kitchen + Garden unlock while
the Forge stays correctly locked, residue patch carries `{tier:1}` so the heal survives reload.
0 page errors. Desktop 1440x900 + mobile-landscape 922x423 both read clean.

---

## b497 · The attended auto-eat gate — the fix I was asked for was the bug (2026-08-30)

**Branch `fix/attended-eat-intent-gate` off `cb97ae17`. Zero behavioural change, on purpose.**

Asked to make `noteItemConsumed` always send the `eat` intent for an ATTENDED auto-eat, with
`inOfflineReplay()` excluding away — on the premise (from
`2026-09-04-auto-eat-at-creation.sql`'s header) that "the server's sim only eats during AWAY
accrual", so lane A's universal `auto_eat_enabled = true` would silence the intent and leave free
food.

**The premise is false.** Full reasoning in `CONFLICTS.md` (2026-08-30). The one line worth carrying
forward:

> `src/net/accrue.js decideSettle`: `if (!st.visible) return { settle: false, reason: 'hidden' }`

The 90-second settle loop runs **only while the tab is visible**. The periodic settle is therefore
an *attended-only* loop — away time is settled on return by a different trigger — and
`computeAccrual` has no away or presence input at all: `fx.autoEat()` is gated on `autoEatEnabled`
alone. Measured: a fresh 10-HP goblin fight with the flag on eats 2 meals over 60 s, 3 over 90 s,
each with the matching negative item delta; with it off the same window pays **0 kills and dies**.

So the settle already debits the attended meal, and the requested change is a double debit — item
loss, strictly worse than the restock it was meant to fix. `EAT-RESTOCK-6` block 2 already had
teeth against it (it goes red the moment the gate is dropped).

### The lesson, generalised

**"Away" and "the server computed it" are different questions, and the codebase has one predicate
for the first and none for the second.** `inOfflineReplay()` answers "is the client replaying an
absence" — a *client-side* latch. Whether the SERVER will state a debit for a window is a property
of the character's server columns (`auto_eat_enabled`), not of the client's latch or the wall clock.
Every time those two get conflated the result is a double-count or a double-debit; the combat-XP
watermark (`combat_xp_accrued_to`) exists because of exactly the same conflation on the XP side.
When a gate reads "am I away?", ask what it actually needs to know.

### What I shipped instead

- `tests/accrual-engine.mjs` — new `attendedSettleAutoEatGuard()`: the engine eats and debits at
  `ACCRUE_MIN_MS`, 90 s and 5 min, and the flag-off control at the same spans pays 0 kills / dies.
  Mutation-proven: an "away-only" condition on `fx.autoEat` turns it red while the pre-existing
  **12-hour** parity fixtures stay green — which is precisely the hole that let the premise survive.
- `src/features/smoke-test.js` — `EAT-RESTOCK-6` block **2b**: while the server owns the debit and
  the eat is ATTENDED, the client must still record the pending-consume HOLD. Mutation-proven: a
  return before `P.noteConsumed` is caught by this assertion **and nothing else in 1091 tests**.
  ("The server owns the debit" is a statement about the intent, never about the hold — the settle is
  up to ~90 s away and every envelope in between names the pre-eat count.)
- Comment corrections in `src/legacy.js` (the seam header + `_clientOwnsAutoEatDebit`) and
  `src/net/accrue.js` (the `clientOwnsAutoEatDebit` header, whose "0 rows on production" measurement
  b497 invalidates). Comment-only: `git diff` adds no executable line to either file.

### Handoff raised

`hr_set_auto_eat` has **zero client call sites**. After b497, `auto_eat_food` is NULL server-side for
every new character, so the engine eats `bestHealingFood` (the biggest healer in the bag) while the
client honours `G.foodSlot`. Counts converge; the two sides can drain different stacks. See
CONFLICTS.md — Systems owns the wiring, Designer owns the toggle question.

**Suite: 1091/1091, failed 0, runtime errors 0.**

---

## E1 — the arrow is spent on the swing (branch `fix/ammo-consumption`, rebased onto `61d3417a`)

**Paione, 2026-08-20 (board §8 P2): "crafted arrows/ammo craft fine but are never spent in combat."**

### What was actually true before I started
Most of this was already built, and finding that out first was worth more than any code I wrote.
`src/core/ammo.js` shipped in b357 — the whole arithmetic (`ammoPerShot`, the deterministic carry,
`consumablesPerHour`, `hoursOfSupply`, `dryAtMs`, `ammoDamageMult`), PURE, tested by three browser
guards, and consumed by nothing. Its own header said so in capitals: *"`simulateTick` does NOT yet
call `spendForSwings`. That wiring is design-doc item E1."* `docs/design/consumable-economy.md`
(1,282 lines, every number produced by running the real engine) had already ruled the model, and
`src/data/slot-ladders.js` / `stonecraft.js` / `library2-items.js` had already authored 21 ammo rows
against it.

So the bug was not "nobody designed this". It was **one missing call**, deliberately deferred because
`combat-sim.js` is vendored byte-for-byte into the Edge function and the author did not want a parity
failure with two candidate causes. That deferral was correct and it cost eleven days.

### Three defects I found in the seam while wiring it
The wiring itself is two lines. The value of the commit is in what wiring it surfaced:

1. **`AMMO_STYLES` answered two questions with one table**, and `spendForSwings` gated the SPEND on
   it — so `sword: false` meant melee never spends. A Dawnsteel Whetstone (+18 strB, v 990,
   `ammoPerShot: 0.02`) was a **permanent free stat**. R5's actual words are "melee's FLOOR is free;
   melee's CEILING is paid" — two questions, and the second table (`AMMO_SPEND_STYLES`) is what makes
   the second half sayable. **Lesson worth keeping: when a boolean table gates two different
   decisions, one of them is wrong and the tests will not know.**
2. **`spendForSwings.mult` restated the fail-soft rule** as `after > 0 ? 1 : AMMO_DRY_MULT` instead of
   asking `ammoDamageMult`, so it reported 0.25 for a melee run with an empty whetstone slot — a
   family that by ruling takes no penalty at all. It reached nothing today (the fight reads
   `startMult`), which is exactly how a latent wrong answer waits for its first consumer. Now one
   expression, asked twice.
3. **The mechanic is OPT-OUT and nobody had noticed.** `ammoDamageMult` cannot tell a loaded free
   tier-1 rung from an EMPTY slot, so an archer with no ammo at all fights at full strength.
   Measured on the real catalogue at Ranged 99 with a Duskwood Bow: supplied 69 maxHit, run dry 17,
   **no ammo equipped 58**. Not equipping is 3.4x better than running dry. Left shut behind a frozen
   `AMMO_EMPTY_SLOT_IS_DRY = false` because §14 owes the Art Director an empty-quiver indicator and
   shipping the cliff before the sign turns a correct mechanic into a support ticket.

### The one architectural decision that mattered
`readAmmo` needs the weapon FAMILY, and the obvious move was a new `ctx.weaponType` at every call
site. I derived it from `state.equipment.weapon` + `ctx.items` instead, with `ctx.weaponType` kept as
an explicit override for the projection surface.

**Why:** `simulateTick` has four callers (the live tick, the away accrual, the client's away replay,
and every fixture). A required new ctx key is a key one of those four can forget, and the failure mode
of forgetting it is SILENT — `undefined` becomes `'neutral'`, `styleSpendsAmmo('neutral')` is false,
and that caller quietly spends nothing. That is *this exact bug*, re-introduced through a different
door. A derivation cannot be forgotten. The drift risk (two readings of one catalogue field) is closed
by `AMMO-E7`, which walks every weapon in `ITEMS` and asserts `weaponTypeOf` agrees with
`equipmentStats().weaponType`.

Same reasoning drove keeping the spend **ctx-blind**: nothing in `simulateTick` or `ammo.js` reads
`ctx.away`, so AWAY-1 is true of the quiver for the same structural reason it is true of the XP —
there is one path, not two that agree.

### Where the fight's supply state lives, and why not on `state`
First draft accumulated `state.ammoSpent` for the span tally. Wrong: on the client `state` IS `G`, so
that is a new top-level G field, which is a save-allowlist question (b462/b466 strand class) for a
number that is only ever a per-span readout. It rides the tick RESULT instead (`r.supply`) and
`simulateSpan` folds it. The only field that *does* land in G is `ammoCarry`, which genuinely is
persistent progress — and it went into `RESIDUE_FIELDS`, not `NO_SYNC`.

### The gap I could not close in one commit, stated honestly
`player_state.ammo_carry` does not exist, and adding a delta key means replacing `hr_apply` verbatim
(~2,200 lines, the `2026-08-25-workers.sql` copy). The design doc's own sequencing note is explicit —
*"E1 should land as its own commit with its own parity re-verification, not bundled"* — so the engine
ships wired through the `tool_carry` self-configuring-null idiom (null ⇒ start empty, OMIT the key)
and the SQL is a spelled-out handoff.

I tried three ways to avoid the migration and each failed for a reason worth recording:
- **Ride `tool_carry`.** Dead: `hr_apply` validates every carry key against `public.hr_skills` and
  answers `unknown_skill`, which 409s the whole night. A prefixed key does not help.
- **Ride `player_state.fight`.** Rejected: the fight is VOIDED to `{}` whenever it ends, which is
  exactly when a carry must survive, and muddling the two facts is how the next author loses one.
- **Derive the fraction statelessly** from the swing's absolute instant. Rejected: the client's tick
  grid and the server's `credit.fromMs + i*tickMs` grid are out of phase, so parity would be
  approximate — and AWAY-1 is byte-identical or it is nothing.

**Cost of the gap, measured not guessed:** an integer `ammoPerShot` is exact either way (the carry
lands on 0 after every swing), so the REPORTED BUG is fully fixed today. Only whetstones (0.02) are
under-charged, and only while attended. `AMMO-E6` asserts both halves rather than describing them.

### Verification
`node tests/accrual-engine.mjs` GREEN, including the pre-existing AWAY-1 parity fixtures (unchanged
byte-for-byte — a no-ammo loadout takes the identity path through `applyAmmoMult`) plus eight new
`AMMO-E` blocks. `core-purity`, `mutation-safety`, `combat-xp-settle-split`, `artisan-accrual`,
`worker-accrual`, `live-settlement`, `goal-counters`, `kill-daily-credit`, `auto-eat-authority`,
`combat-style` all green. `bump-version.sh --check` green at 498. `pack-edge --check` 0 problems.

**Ten mutation proofs, each caught by NAMED assertions** (harness: the new `ammoGuardProblems()`
export, so a mutation run costs no network round trip):

| # | mutation | caught by |
|---|---|---|
| M1 | the pre-E1 engine (no spend at all) | 14 assertions across E1/E2/E3/E5/E6 |
| M2 | gate the spend on `needed` (the original one-table defect) | E5 (melee never spends) |
| M3 | drop `applyAmmoMult` (spend but never weaken) | E3 ("the dry span killed the same") |
| M4 | never propose `ammo_carry` | E6 |
| M5 | `weaponTypeOf` always `'neutral'` | 16 assertions |
| M6 | `supply.startMult` -> `supply.mult` at the call site | E1b (source) |
| M7 | `startMult` hardcoded to 1 | E1b + E3 |
| M8 | server `fx.removeItem` missing | E1/E2/E3 |
| M9 | client pending-consume hold dropped | E8 |
| M10 | `ammoCarry` stranded (not in RESIDUE_FIELDS) | E8 |

Two fixture-rule bugs in my OWN tests, caught by running them (TESTING.md instance 1 is real):
- the short-stack fixture asserted "running dry did not kill me" against an UNFED character, and
  every parity fixture in that file dies — so it was asserting a property of the fixture. Fed it, and
  added the CONTROL assertion that the supplied run survives, or the dry run proves nothing.
- the fed fixture then picked its food by `heals` sort and got `void_banquet`, which is
  `foodClass: 'buff'` and which `isAutoEatable` REFUSES. The character starved and the failure
  pointed at ammo. Now the food is chosen by the engine's own `bestHealingFood`.
- and the seam fixture's `fx.removeItem` only RECORDED, so the stack never emptied and the
  "next swing is weak" assertion passed for the wrong reason. Both real sinks decrement; so does it.

**Measured behaviour, 12 h fed span, maxed ranged vs slime, Duskwood Bow + Barbed Arrows:**

| | ticks | kills | arrows spent | dryMs | weakMs | meals |
|---|---|---|---|---|---|---|
| supplied | 20,454 | 17,462 | 20,454 | null | 0 | 6 |
| 5,113 arrows (1/4 night) | 20,454 | 13,668 | 5,113 | 10,798,656 | 32,400,192 | 16 |

20,454 is exactly the figure `consumable-economy.md` §4.2 publishes for a 12 h Rapid bow, derived
independently there. `dryMs` is `5113 x 2112` to the millisecond — the closed form `dryAtMs()` quotes
before the span begins. And the meals going 6 -> 16 is §3.4's predicted second-order effect
("running dry makes you eat more") showing up unprompted in a real run.

### Debt paid / added
**Paid:** the `ammoPerShot` field stopped being inert after eleven days; `spendForSwings.mult` stopped
being a second statement of the fail-soft rule; four stale "NOTHING CONSUMES THESE YET" headers in
`src/data/*` stopped being lies.
**Added:** one owed migration (spelled out in HANDOFFS), one dormant `AMMO_EMPTY_SLOT_IS_DRY` switch,
and the E3 pointer-model gap (now a `hr_equip` SQL concern, not a client one). All three are named,
measured, and pinned by tests that go red in a readable way when they are addressed.

### Post-review: the rebase, and two checks that were about themselves

Security returned GO with four conditions; three were mine. Rebased onto `61d3417a` (b499): every
CODE file auto-merged — only the two coordination markdowns collided, both tail-append conflicts. I
read main's full `src/legacy.js` delta rather than trusting the clean merge, because the coordinator
flagged it as a possible semantic neighbour. Verdict: five hunks, all at 8657+, mine at 6164 — no
line overlap, and no semantic one either. `noteItemConsumed` is UNCHANGED, and my sink passes
`{send:false}`, which returns before any auto-eat branch, so b499's `hr_set_auto_eat` wiring cannot
reach my path. The real neighbour is `renderModal`/`maybeShowWelcome` — the streak vocabulary moved
in exactly the renderer §10's away-card copy will land in. Nothing reads my `consumed`/`dryMs` fields
yet, so it is a handoff fact, not a conflict.

**THE LESSON, AND IT REPEATED ON THIS BRANCH.** Twice now a check I had just written turned out to be
about itself:

1. the dry-run fixture asserted "running out did not kill me" against an UNFED character, where every
   fixture in that file already dies;
2. the A1 coupling scanned `src/` for a marker token — including `src/core/ammo.js`, the file that
   DEFINES the marker and documents the coupling. The "flag flipped, no indicator" mutation passed
   GREEN. An unfalsifiable check that reads like a strong one.

Both were found by MUTATING, never by reading. The generalisation I want to carry: **a guard that
searches for evidence must be told where evidence may not come from**, and the first mutation to run
is always "make the thing the guard forbids, and watch it stay green." The fix in (2) was also the
correct rule independently — `src/core` is DOM-free by construction, so an indicator cannot honestly
live there — which is the tell that the exclusion was a missing invariant rather than a patch.

Also worth keeping: **the marker name is mine, the mechanism is theirs.** A cross-discipline coupling
only becomes enforceable if one side defines a cheap anchor the other can satisfy any way it likes.
Asserting on a CSS class would have been me designing the Art Director's indicator; asserting on a
token they must carry asks for evidence of the OUTCOME and leaves the implementation alone. And it is
an IMPLICATION, not a biconditional — the UI must be allowed to land first.

---

## The "gained, then gone on reload" dungeon class — the guard hole was in the MINT census, not the field census (branch `fix/dungeon-rooms-persistence-class`)

**Three live P1 reports, one root:** Dungeon Scrip → 0 after dungeons; BoP keys (bone_key/goblin_seal)
vanish; a built Forge disappears. All "gained then gone on reload."

### The root, stated precisely
`src/net/capstone.js` **BLOB_RETIRED = true is LIVE** (it only needs `isServerAccrualEnabled()`, which
defaults ON). Under it `loadLocal()` skips the blob entirely, so **G.inventory is rebuilt ONLY from the
server envelope on every reload** (`reconcileInventory`). Any item a CLIENT path mints that the server
never settles was carried across reloads by the blob before — with the blob retired it is simply GONE.

The dungeon economy is entirely client-authored, no server write:
- `src/dungeons.js` `awardDungeonScrip` → `addItem('dungeon_scrip')` (bug #3)
- `src/dungeons.js` `trySpawnKeyDrop` (a `window.killMonster` wrapper, NOT in MONSTERS.drops nor
  combat-sim.js) → `addItem(keyId)` (bug #2)
- `src/dungeons.js` `awardLoot` → `addItem(roll.id)`; `buyFromQuartermaster` → `addItem(id)`
- `src/dungeon-scavenger.js` per-node loot

These ids are **non-ownable** (scrip/keys are unclassified; dungeon loot + boss sigs are EXCLUDED in
item-authority.js), so the absolute-flip DELETE branch KEEPS them — which is exactly why everyone
thought they were safe. They are not: **"excluded = safe" was only ever true while the blob existed.**

**Bug #1 (Forge) is NOT the same root.** The task's hypothesis ("no server intent writes room:<id>")
is DISPROVEN: `upgradeRoom` fires `buyUnlock('room.<id>.<rung>')` → `hr_unlock_buy`, the offer
`room.forge.1`..`.5` EXISTS in the generated catalogue, and the cost is `{gold:800, copper_ore:30}`
(copper_ore is a server-settled gather product). Under the rooms arm `clientMayWriteRecordField('rooms')`
is false so G.rooms is server-only. So the write path is present and structurally correct — the Forge
failure needs LIVE reproduction (a server-side hr_unlock_buy refusal, or the phantom-material variant
of the same client-mint class). Flagged to backend; not fabricated a client fix.

### The guard hole — and it was NOT arm-homing-guard
`tests/arm-homing-guard.mjs` is GREEN (75 fields homed) and CORRECTLY so: it works at G-FIELD
granularity, and `inventory` IS homed (a SERVER_MECHANISM) and `rooms` IS homed (a record). It
structurally cannot see that specific ITEMS inside G.inventory are client-minted without settlement.

The guard that owns that is **`tests/inventory-mint-census.mjs`**, and it had TWO holes:
1. **Coverage:** `src/dungeons.js` and `src/dungeon-scavenger.js` were never in `FILES`. The entire
   dungeon reward economy minted unseen for months.
2. **Semantic:** it modelled only the absolute-flip DELETE (ownable ids), treating non-ownable client
   mints as "safe" — which stopped being true the day BLOB_RETIRED armed.

### What I fixed (client-side, one commit, test-only)
`tests/inventory-mint-census.mjs`: added the two dungeon files to `FILES`+`BASELINE`; added a **(4)
BLOB-RETIRE PERSISTENCE** section with a `BLOB_RETIRE_UNSAFE_LANES` registry (each dungeon lane named
with the server intent it is owed) that FAILS the build if a dungeon-file mint token is neither
declared unsafe nor proven `serverOwnedItem`; reads `BLOB_RETIRED` from capstone.js source and
fail-closes if the anchor is renamed; fails if a dungeon file drops out of `FILES` (the original hole).
Mutation-proven M1 (drop dungeons.js from FILES → "must watch, not scanned"), M2 (undeclare
'dungeon_scrip' → "UN-DECLARED"), M4 (empty registry), M5 (rename the BLOB_RETIRED anchor → fail-closed).

Also NAMED, in the guard file itself, one confirmed **sibling**: `src/legacy.js` `addItem(r.item,…)`
(~6021) — quest REWARD ITEMS, which the code's own comment calls a "later arming slice" (client-applied,
no settlement) → also lost on reload. Enforcement is dungeon-scoped for now (a full legacy.js token
audit is its own commit); the sibling is documented so it is not re-found from a player report.

### What is DEFERRED to server intents (spec in the change report)
ALL THREE reports are authority-deferred. A client-side residue mirror for scrip/keys was REJECTED on
purpose: it re-authors a currency the server-authority program spent months removing, fragments the
item model (some inventory items in a side bag), and makes scrip self-forgeable. The right home is
server settlement — spec'd: `hr_dungeon_settle` (scrip + loot), server-side key drops (fold KEY_DROPS
into the combat drop model), `quartermaster_buy` (QM_STOCK → src/data catalogue; the item-ledger
drains itself the day it ships), and a live repro of the Forge `hr_unlock_buy` round-trip.

**Verify:** `node tests/inventory-mint-census.mjs` OK; `node tests/arm-homing-guard.mjs` 75/75.
Browser suite could not run (node_modules degraded to 4 entries — the emptying warned about; Playwright
absent). Change is test-only, no `src/` touched, so runtime/browser behaviour is unchanged by construction.

---

## The free-premium-purchase class — the census was CURRENCY-SHAPED and only gold had one (branch `fix/gem-spend-server-backed`)

Three gem purchases (`buyTheme`, `buyCosmetic`, `buyBankSpaceGem`) debited `G.gems` client-side with
no server call and recorded ownership in residue. `gems` is `SERVER_OF_RECORD` and ARMED, so the
debit was refunded by the next envelope while `ownedThemes`/`ownedCosmetics` (residue) and
`bank.gemBuys` (carried untouched by `reconcileBank`) kept the goods. Free premium purchases,
repeatable, from three unmodified buttons.

### The root cause is not "we missed three"
b500 swept exactly this class and fixed `buyBankSpaceGold` — then walked past `buyBankSpaceGem` TWO
FUNCTIONS BELOW IT. The reason is mechanical: the sweep was driven by `src/net/gold-sites.js` +
`tests/gold-site-census.mjs`, whose scanner matches `/\.gold\s*(\+=|-=)/`. **A `G.gems -= price` is
invisible to it, in every file, forever.** Gold had a census that cannot go stale in silence; gems
had nothing. That is the whole finding, and it generalises: *marks* has nothing either.

### The dispatch's premise was wrong, and verifying it was the highest-value hour
The task said "the server already sells all of these — wire the client to the offers that exist,
most likely no migration". It does not, and it is a missing COLUMN rather than a missing row:
`SELLABLE_NAMESPACES = ['room','property']` refuses theme/cosmetic BY NAME; the generated catalogue
carries every such row with `gold = null, refusal='namespace_unsupported:<ns>'`; `hr_unlock_offers`
has a gold column and no other (the hero-slot migration's header says so verbatim — it is why that
slot needed its own verb); and `gold-ladders.js` has no gem rung at all. Wiring `buyUnlock` would
have turned a silent exploit into a permanently dead button and looked like a fix in review.

**The lesson to carry: when a dispatch names the fix, verify the fix EXISTS before verifying the
bug.** The bug was real and took ten minutes to confirm; the prescribed remedy was impossible and
took an hour to disprove, and shipping it would have been worse than shipping nothing.

### What shipped, and why a refusal is the right client half
`gemSpendIsClientAuthored()` + `refuseGemPurchase()`, at four sites. Under the arm the gesture is
refused by name, nothing debited, nothing granted — which is **precisely what
`multi-character.js serverBuySlot` already does** while `hr_buy_hero_slot` is unapplied. Not a new
policy: the shipped, reviewed precedent for this exact class, one surface over. Switch-off is
byte-for-byte the old path, pinned by GEM-OK-1.

### Four more defects found by the sweep, none of them reported
1. **`redeemHearthToken`** — the only one pointing AT the player: burns the IAP-only bond with a
   local `removeItem` and credits 150 gems the envelope erases. The inventory absolute arm is
   dormant, so the token does not come back. Net: the bond destroyed for nothing.
2. **`buyTheme` re-charged an owned theme.** The only thing between a player and a second 1,000-gem
   Volcanic Keep was the House card rendering "Apply" instead of "Buy". A UI guard on a money
   surface is not a guard. `buyCosmetic` had the identical hole plus an un-deduplicated push.
3. **`ownedCosmetics` was missing from `snapshotG`** — the b494 class exactly: a residue field the
   suite mutates and never restores, written straight through to the player's real account.
4. **`G.bank.goldBuys`/`gemBuys` are homed only by preservation.** `reconcileBank` carries them
   through untouched and nothing ever SOURCES them from the server, so under `BLOB_RETIRED` both
   reset to 0 on reload — including the rung b500's server-backed gold path just paid for. Reported,
   not fixed here (it is the bank's own lane).

### The durable deliverable: `tests/gem-site-census.mjs` + `src/net/gem-sites.js`
20 sites, all declared. Its **L5** is the rule the gold census has no counterpart for: every unwired
gem grant or spend must carry an `armGuard` whose token is **source-probed** in the gating
function's body — a claim turned into a check. That rule, existing on the day `buyTheme` was
written, would have failed the build.

### Three lessons, each earned by a check that was about itself
1. **The body probe was column-zero-anchored** and every gem GRANT lives two spaces deep inside an
   IIFE — so the "enclosing function" was the whole module and the probe answered yes for a token
   anywhere at all. Indent-aware now.
2. **L7 (the delegation to the gold census) read Node's MODULE CACHE.** The M6 mutation renamed
   `assignBulk` there and L7 saw the baseline copy — GREEN, unfalsifiable. `bust` is load-bearing on
   every import a mutation can touch. This is the b499 lesson repeating for the third time: *the
   first mutation to run is always "make the thing the guard forbids, and watch it stay green."*
3. **M3's first version was a FALSE RED** — it cut to the next `'},'`, which landed inside a `why:`
   string, so the ledger stopped parsing and the census reported "could not load". Red, and
   worthless: it proved the guard notices a broken file. **A mutation must plant a DEFECT, not a
   syntax error**, and the way to know the difference is to make the mutation prove the file still
   parses before handing it over.

Also: `theme.*/cosmetic.*` written inside a `/* */` comment closed the comment early and took the
ENTIRE 1,123-test suite down to 22. Caught in one run because the probe reports the total.

### Verification
in-page suite **1123/1123, 0 runtime errors** (`tools/_gem-suite-probe.mjs`, standalone — the
assembled gate stays the Coordinator's). Nine mutations reinstating each shipped defect, each
required to turn its NAMED test red (`tools/_gem-mutate.mjs`). Census selftest: six mutations, all
red. Gold census still 68/68. `arm-homing-guard` 75/75 unchanged (`_gemUnlocks` is `_`-scratch).
`bump-version.sh --check` green at 501; no version bump, no push, no prod writes.

---

## 2026-09-06 — ATTENDED DEATH IS THE SERVER'S (P0 from the b509 live play-gate)

**Branch** `worktree agent-a2d6d4904531de04a`, off `b3f283a8`.

### The root cause, in one line
`src/legacy.js` `COMBAT_FX.onDeath` (live branch) called `stopCombat()`, and `stopCombat()`
declares `idle`. hr_apply stamps `accrued_to = now()` on any delta carrying `activity`
(the S5 half, `supabase/migrations/2026-08-15-gem-daily-budget.sql`), and the collect that runs
before the switch refuses any window under `ACCRUE_MIN_MS` (60 s). So an attended death 19 s into a
fight CLOSED the window it happened in without anything ever simulating it: no `recovering_until`,
no `deaths` delta, no ledger row, and the pre-rev.2 free full heal (the envelope's raise-only hp
floor then wrote the server's stale-full 12/12 straight back over the 40% resume). Meanwhile the
sheet counted down from 1:38 — a rung `resolveDeath` computed by adding the LIFETIME
`G.stats.deaths` to an unseeded `deathsTodayBefore`, because nothing seeds those on the live client.

### The fix, and why it is an ABSENCE
A fall stops the SWING and nothing else. The pointer survives ⇒ the window stays open ⇒ the next
settle prices it with the ONE engine that already handles away deaths (AWAY-12). No second death
path, no new verb, no edge change, no SQL. The client records that it asked (`noteFall`), asks at
the earliest LEGAL instant (`noteSettleEvent('death')` — §3.6's existing degraded event trigger),
and renders the answer off the envelope. Five phases, stated rather than inferred from whether a
number happens to be zero: `up / pending / recovering / down-free / unconfirmed`.

### What I deliberately did NOT do
* **Did not lower `ACCRUE_MIN_MS`.** Security owns it; `ACCRUE_MIN_SPAN_MS`'s comment in
  src/net/accrue.js says in as many words that this file may not change the floor and that the
  event trigger therefore ships DEGRADED. The cost is real and is the one honest limitation: a fall
  early in a fight waits up to ~60 s for its timer, and the sheet says it is asking rather than
  inventing one.
* **Did not touch `src/core/**`.** It is packed verbatim into hr-accrue; one byte there forces a
  coordinated redeploy. The live stand-up (full-HP foe, same fight) is therefore a 4-line restatement
  of `simulateSpan`'s `if (downed)` branch in legacy.js, documented as such at the site.
* **Did not add a persisted field.** Nothing here survives a reload, deliberately (exploit R1):
  after a reload the only truth is `player_state.recovering_until` off the next envelope.

### Learnings worth keeping
1. **"The server answered" is `accrued_to >= the fall`, not "an envelope arrived" and not "a
   recovery line exists".** The day's first fall is a real, confirmed death with NO line at all; a
   stale sync arrives with no line either. Keying on the line would resolve every free fall as a
   divergence. The watermark is the only fact that distinguishes them.
2. **Any client number that has no envelope behind it will eventually be shown to a player as
   truth.** `info.recoverMs` was added as a stopgap "until the next envelope confirms it" — and on
   the path where no envelope ever came, the stopgap WAS the product. The rule that replaces it: if
   the sheet cannot source it from `state`, the sheet says it is asking.
3. **The engine's `resolveDeath` ladder inputs are away-shaped.** `deathsTodayBefore` /
   `deathsLifetimeBefore` are seeded by the accrual engine from `player_progress`; live they are
   `undefined`, and `soFar = G.stats.deaths` (lifetime) is added to both. Any live surface reading
   `info.deathsToday` / `recoverMs` is reading garbage. The counters are on the envelope
   (`state.deaths_today` / `deaths_lifetime`) — use those.

### Handoffs
* **Coordinator:** no edge redeploy for this lane (no `supabase/**`, no `src/core/**` change). One
  new CI step registered in `.github/workflows/smoke.yml`; `run-ci-local.mjs` derives it.
* **CONFLICTS.md:** semantic overlap with the `agent-a9c422306456b86bd` cadence-floor lane (cause vs
  effect of the same live rows) and a standing P2 — an activity switch inside 60 s silently forfeits
  the window with no ledger row.
* **Art Director:** while a fall is pending/recovering the combat panel now shows a PAUSED fight
  behind the sheet (pointer intact, monster at 0 HP) instead of an emptied one. The sheet covers it,
  but the panel itself has no "knocked out" state yet. Small, visible, and not mine.

---

## 2026-09-07 — CLEANUP SLICE 1b: THE FOUR DEBT RATCHETS

**Branch** `worktree-agent-a28e0a63e40d0eaa8`, off `762a1672`. No file under `src/**` or
`supabase/migrations/**` touched — a guard slice that edits product code cannot be trusted as a
baseline.

### What landed
`tests/monolith-ratchet.mjs` (MONO-1..5), `tests/comment-ratio-ratchet.mjs` (CR-1..4),
`tests/patch-chain-guard.mjs` (PATCH-1..5), `tests/test-file-ratchet.mjs` (TF-1..3), each with a
`--write` baseline JSON and a `--selftest`, registered in `.github/workflows/smoke.yml` under
`client-guards` and re-registered in `tests/ci-shape.baseline.json` (90 commands / 5 jobs). All
eight CI commands together run in **under 3 s**, inside a 5-minute job budget.

### Learnings worth keeping
1. **Three of the audit's four headline numbers do not reproduce, and the difference is METHOD, not
   drift.** Colour literals 2,317 → 2,009 (the ratchet exempts theme-block token definitions);
   breakpoint spellings 14 → 28; seeds:gestures 9:1 → 6.2:1. `hr_state_of`'s "39 patch chains" is
   really 12 anchored edits plus 9 restatements, and `hr_rpc_gate`'s "24" is **twelve restatements
   and a chain of one** — it is the best-maintained body on that list, not the worst, and the audit's
   ordering would have sent slice 7 at it first. This is why the scoreboard now carries an
   **Instrument** column: a number with no named instrument is folklore, and it was about to
   misdirect a day of server work.
2. **Normalisation is not a patch.** Half the programmatic blocks open with
   `replace(def, chr(13), '')` (CR-tolerance for a body applied from a CRLF working copy) or
   `regexp_replace(def, '[[:space:]]+', ' ')` to hash it. Counting those inflated every chain by one
   and made twelve one-edit bodies read as two. The reader also runs a **backwards reachability
   closure** from each `execute`, so a scratch variable that never reaches it is not counted, and a
   `do` block that READS a body without executing it is a §4 self-check, not a patch.
3. **Apply order is not filename order and it changes the answer.** `2026-08-22-rested-record.sql`
   applies AFTER `2026-08-25-workers.sql`, and `2026-09-08-hero-slot-buy.sql` before
   `2026-09-06-recovering-until.sql`. "Since the last restatement" computed on filenames would be a
   history that never happened, so the guard takes its order from `tests/schema-apply-order.json` —
   the same list `schema-drift` replays — and reports the two files that are in neither.
4. **A ratchet must survive the refactor it exists to protect.** `test-file-ratchet` measures a
   CORPUS (`smoke-test.js` + `src/features/smoke/**`), not a file, so slice 6's pure-move split
   leaves every number identical; `--selftest` simulates that split across 20 modules and requires
   silence. A guard that goes red on the planned work is a guard that gets switched off.
5. **`src/render` is ratcheted with a FLOOR, which is unusual on purpose.** 11 files landed
   2026-08-24 and nothing has been extracted since, while `legacy.js` grew 6,885 lines. The failure
   mode here is not growth, it is an extraction being quietly undone while the plan reads as done.
6. **Every guard proves its READER as well as its comparator.** Bending numbers only proves the
   comparison; a broken reader reports zero problems forever and every arm still passes. So
   `monolith-ratchet` plants its five defects again as real text in a temp tree, `patch-chain-guard`
   builds a temp migrations tree with a real apply-order file and a real ack header, and the other
   two grade their classifiers on synthetic sources with known answers.

### Handoffs
* **Slice 7 (backend-architect + Security):** the target list is now printed by
  `node tests/patch-chain-guard.mjs --report` and pinned in CLEANUP_PROGRAM. **`hr_apply` first** —
  depth 10 but from only THREE files (`rested-record` ×2, `recovering-until` ×6,
  `cadence-recovery-floor` ×2), the cheapest large restatement on the board. `hr_state_of` is depth
  12 across 11 files and is the expensive one. `hr_rpc_gate` should drop down the queue (depth 1).
* **Everyone authoring a migration:** a new anchored patch onto a body already ≥ 2 deep is now RED.
  The escape is one line in the file header — `-- RESTATEMENT-DEBT-ACK: <reason ≥ 20 chars>` — and it
  is deliberately in the diff and in `git blame` forever.
* **Coordinator:** `tests/ci-shape.baseline.json` was re-written with `--write` in this commit (8 new
  commands registered); nothing else derived was touched. `tests/live-hash-drift.baseline.json`
  untouched. Two migrations sit outside `tests/schema-apply-order.json`
  (`2026-08-10-dr-legacy-cloud-save.sql`, `2026-08-12-clan-members-rls-drop.sql`); the second is in
  `excluded` with a reason, the first is in neither and is reported as a note on every run.

---

## 2026-09-07 — the three red ratchets on `21f3b5bf`, made green honestly (+ one P1 found on the way)

### MONO-3 — `src/legacy.js` top-level function-consts 3 -> 4 (CODE, not the guard)

Block 22's mutex held TWO module-level primitives after the knocked-out fix: `q` (the quiet
cross-stop) and `recovering` (the recovery gate). They are ONE ORDERED DECISION — the gate must land
ahead of the cross-stop, the pointer write and the timers, and that is the whole fix — so they are
now one primitive, `clearToStart(kind, id, stop)`, returning FALSE when the caller must not start.
Two bindings became one; the count is back to 3 (NetClient, IAP, clearToStart) and the baseline was
NOT moved.

**Why not "inline the three call sites":** the helper's body is a `typeof` guard plus a `try/catch`,
which cannot be inlined into an `if` condition without three copies or losing the degrade-open
behaviour. **Why not indent it out of the guard's column-0 predicate:** that is gaming, not fixing.

**The behaviour-identity argument, in full.** `stop` is a THUNK, invoked only after the gate passes,
so each wrapper's own precondition (`G.activeMonster && typeof stopCombat === 'function'`) is read at
exactly the moment it was read before — no argument-evaluation-order change. `activityQuietly` is a
balanced `_activityQuiet++/--` bracket around `fn()`, so bracketing a no-op thunk is unobservable,
which is what lets startSkill/startArtisan move their conditional inside. `q`'s return value was
discarded at all three call sites, so turning it into a boolean breaks nobody. Independently:
`hrRefuseWhileRecovering` has NO side effects on any path that returns false (`_activityQuiet`,
`hrCombatDownPeek` -> `fallState().phase`, `declarationFor` — all pure reads), so even the
non-thunked form would have been safe.

### CR — the prose ratchet: 116 build tokens paid, and CR-1 re-specified

CR-2/CR-3 were paid as briefed: every build token in a comment line added since the baseline tree
(**`762a1672`**, NOT `51011d13` — the ratchets branched one commit earlier, so b520's own prose was
also unmeasured) is gone, plus enough older archaeology to clear the per-file ceilings. Corpus
4,290 -> **4,174** (the brief asked for <= 4,233). 94 lines rewritten in place, 22 deleted with the
paragraph they belonged to. **Zero code lines changed in accrue.js / record.js / sync.js /
settings-page.js / home-dashboard.js** — verified line-by-line through the ratchet's own classifier,
not by eye.

CR-1 was WRONG as specified and is re-specified with a mutation proof — see CONFLICTS.md for the two
measurements. The short version: a whole-file ratio ceiling goes red when CODE IS DELETED, so it
fought the extraction MONO-1/4/5 rewards, in the same commit. Marginal form now; identical to the old
rule wherever code grew (asserted); `--write` pins the rate only downward.

**What I did NOT do:** waive anybody's debt. `accrue.js` needed -107 comment lines under BOTH specs
and got them; `home-dashboard.js` -76; `smoke-test.js` -27; `record.js` -44; `settings-page.js` -7.

### TF-1/TF-2 — a corpus AVERAGE is not a ceiling

Re-specified per the brief: CODE lines per test (the sibling ratchet's `classify()` is IMPORTED, so a
line cannot be a comment to one guard and code to the other), an absolute +1% band, `--write` pinning
only downward. Baseline re-measured on today's tree: **33.32 code lines** and **50.24 physical** per
test, over 1,176 tests; seeds 2.0404 pinned, today 2.0570 (inside the band, and the pin did not move
up). TF-2 came in one seed over the band, so the RECOVER-17 fixture stopped seeding five activity
pointers to `null` and now calls `stopSkill/stopCombat/_stopArtisan` and ASSERTS the pointer is
clear — which is also the better fixture, since nulling a pointer while its interval is still armed
is the exact phantom that test exists to catch.

### The P1 nobody was looking for

`src/legacy.js:12487` called `setActivityIcon(...)` bare after the icon extraction namespaced it.
Every repaint of a KNOCKED-OUT player's activity bar threw `ReferenceError`; the countdown never
drew and `refreshPanelProgress()` never ran. `RECOVER-17` was red on the assembled tree because of
it, and I would not have found it without running the filtered suite rather than trusting the guards.
Full write-up + the open guard gap in CONFLICTS.md.

### Learnings

1. **An arm that measures a delta from TODAY only bites while the tree sits ON its ceiling.** Both
   re-specified selftests had this: CR-2/CR-3's `+1` arms and TF's `+400` arm reported themselves
   green the moment this build paid debt down. Every arm is now anchored on the BASELINE (`bp`,
   `atRatio(mult)`), so the proof holds however much slack the corpus has. This is the same family as
   "a guard that has never been red is not a guard" — a guard whose MUTATION PROOF has gone quiet is
   worse, because it still prints green.
2. **When two guards land in one commit, check them against each other before checking them against
   the tree.** MONO-1/4/5 and CR-1 were written by the same hand on the same day and disagree about
   an extraction. Nothing caught that but running both on a tree that had actually extracted
   something.
3. **A band's width is arithmetic, not a feeling.** I wrote "+1% is narrow enough that a 400-line
   scaffold is red", then the selftest proved it is not (+1% of 1,176 tests is 392 code lines). The
   header now states the measured number and the arms are sized to it — and the honest answer to "a
   400-line scaffold fits" is clause (c): the band is spent ONCE, because `--write` never pins a
   drift upward. That arm is now in the proof.
4. **The baseline tree is not always the merge-base you were told.** These baselines were cut at
   `762a1672`, one commit before `51011d13`, so b520's own prose was invisible to the brief's
   accounting. Measure the baseline commit before attributing a delta to a lane.

### Handoffs

* **Coordinator:** three baselines re-pinned by `--write` IN THIS COMMIT, every number tightening —
  `monolith-ratchet` (lines 21936->21132, fns 516->506, consts 3->3, render floor 11->12 files /
  1505->2550 lines), `comment-ratio-ratchet` (corpus b-lines 4233->4174; legacy.js's marginal RATE
  held at the historical 0.698525 rather than today's 0.711 — the down-only rule biting as designed),
  `test-file-ratchet` (new `codeLinesPerTest` metric pinned at 33.3206; `seedsPerTest` held at
  2.040378). `live-hash-drift.baseline.json` and `ci-shape.baseline.json` untouched.
* **`patch-chain-guard` is STILL RED** and is not mine: `2026-09-07-last-away-receipt.sql` adds 1
  anchored patch to `hr_state_of` (chain 12) and 5 to `hr_apply` (chain 10). It is a lane-C item with
  its own documented escape (`-- RESTATEMENT-DEBT-ACK:`), and the release cannot be green until
  backend-architect either restates a body or acknowledges the debt in the file header.
* **Whoever takes slice 8b onward:** read the `setActivityIcon` entry in CONFLICTS.md BEFORE moving
  the next unit. The bare-identifier census is the guard that would have caught it and does not exist.
* **qa-engineer, latent and pre-existing:** `opts.only` (the focused-runner affordance) exposes a
  test-isolation leak the full suite hides. Under `only: 'settings'`, `B495-4` runs immediately
  before `F7-1` and leaves the auto-eat trait / foodSlot state it set; `F7-1` then fails on "the
  threshold slider is live for a character without the trait". Verified on the PRISTINE tree
  (`git checkout HEAD -- src/settings-page.js`, same filter, same failure) and `F7-1` passes alone,
  so it is B495-4's teardown, not the subject under test. A test that passes only because of what a
  neighbour happened to leave behind is the class CLAUDE.md §4 keeps meeting, and `opts.only` is
  now the thing that makes it visible.

---

## cleanup slice 1d — the three ratchets, red again after three lanes, paid the same way (2026-09-07)

Branch `worktree-agent-ad408251ef743025a`, on top of `dbd31eb0`. artisan-after-reload, collection-log
and bury→bench moved MONO-1 +161, CR-1/2/3 +7 counts, TF-2 past its band. Nothing was waived and no
ratchet was re-pinned upward.

**MONO-1 21,293 → 21,123** (ceiling was 21,132), top-level fns 506 → 504. Three extractions, all into
`src/core-bridge.js` because `src/core/*` is VENDORED into the Edge bundle and touching it would have
forced an `hr-accrue` redeploy for a cleanup lane:
* `resumeTarget(kind,id)` — the gather/artisan pointer resolver plus the one WARN-and-decline voice
  the two reconcile branches were duplicating. The BRANCHES stay in legacy.js: `activity-seam` S2b
  greps for a literal `kind==='artisan'` inside `reconcileActivityPointer`, and moving them out would
  have meant editing that guard, i.e. loosening it.
* `carriedFight(fight,id,maxHp)` — the fail-closed carry decision (stale monster, hp>0, clamp to max,
  kills floor) is now pure and testable; `applyCarriedFight` is 6 lines of assignment.
* `artisanRecipeFor(skill,itemId)` + a memoised REVERSE index (input item → benches), keyed on the
  forward index's identity. It reads `recipeInputs()`, so it finds a modern `inputs:{}` row as well as
  a legacy `input:` one — the lane's hand-rolled `rows[i].input === id` found only the second.

**The bury gesture moved to `src/features/inv-context-menu.js`** (`buryRecipeFor` / `buryGate` /
`buryBones`, published as `window.HearthriseBury`). It belongs outside legacy.js because all THREE
surfaces that offer it — this menu, the item-ux slider, the inv-detail flyout — are outside legacy's
render path, and a lookup living in one of the three is a lookup the other two may disagree with.
legacy.js's `openInvDetail` now READS `HearthriseBury.gate(id)` instead of re-implementing the
workbench/level gate inline.

**CR: all 35 b-number comment lines the three lanes added are gone**, plus 8 pre-existing ones inside
passages that had started LYING and were rewritten rather than trimmed:
* `record.js`'s "ORDER OF MIGRATION" table listed gold/inventory/skills/hearth_token as "may move
  when…" — every one of them has been on `SERVER_OF_RECORD` since the cutover. Replaced by the rule
  itself (ratio 1.733 → 1.689, the worst file in the repo).
* legacy.js's `wk_bury` block said "UNBLOCKING IS ONE WORD: delete `blocked` the day burying is
  server-settled" directly under a paragraph explaining that burying IS now server-settled and the row
  still cannot pay. One statement now, naming the real blocker (no `prayer` row in `BENCH_COUNTERS`).
* the `renderModal` note still pointed at `applyRichCatchup` "just above" after b521 deleted it.

**TF-2 2.0645 → 2.0560** (ceiling 2.0608), −10 seeds, every one converted rather than deleted:
* the bury test's bag now arrives through `HearthriseAccrual.reconcileInventory` — the away path — and
  the count is READ back, so "the stack is untouched" measures a real number instead of a fabricated 20;
* COLLECT-HELD-1's 14,800 granite arrives the same way, which is the path the log was blind to, so the
  fixture is now the bug;
* `G.skills.prayer = 0` deleted — the XP baseline is what the character really holds, which is a
  stronger "no client XP" measurement than a seeded zero;
* `stopBench()` no longer nulls the pointer after calling the player's own Stop (that would hide a Stop
  that stopped neither), and the rite-less probe no longer seeds an inventory `buryBones` never reads.

**Two baselines re-pinned DOWNWARD in this commit, and only downward** — `monolith` (21,132→21,123,
506→504) and `test-file` (TF-3 floor 1176→1178; `codeLinesPerTest` and `seedsPerTest` UNCHANGED, held
by `pinDown`). Not cosmetic: **all three `--selftest`s are CI steps, and two were RED until the re-pin**
— with slack over the baseline the MONO-2 arm ("one new top-level function") and the TF-3 arm ("a test
deleted") no longer fire, so an unpinned pay-down silently disarms the guard's own mutation proof.
`comment-ratio` was NOT written: its `--write` re-pins per-file comment counts from today, which would
have RAISED smoke-test.js's ceiling 16,249 → 16,333. Its notes name what it wants; that is the
Coordinator's call at integration.

**Verified:** three gates + three `--selftest`s green; 10 static guards green (`activity-seam`,
`no-client-xp-mint`, `artisan-accrual`, `modal-goal-claim`, `dead-exports`, `window-globals-exist`,
`cache-buster-guard`, `core-purity`, `no-duplicate-toplevel-fns`, `activity-intent`) plus the four
client-write sweeps and the presentation guards; ONE headless page, 28/28 in-page tests across
`b521:` · B520-1 · COLLECT-HELD-1 · B348-* · RECOVER-10..18 · F18-1..4 · AWAY-20 · INV-HYDRATE-1 ·
b140 (context menu) · openInvDetail, 0 fail, 0 skip, 0 runtime errors, 0 console errors; a runtime
probe proved `carriedFight` reproduces the old truth table row for row (stale monster→null, hp 0→null,
hp 99 clamped to max 10, kills −3→0, null fight→null, max 0→null) and that `buryRecipeFor` answers all
three bones, refuses a rite-less bone AND refuses `iron_ore` (the reverse index's skill filter).

**No save-migration surface:** nothing added to `G`, the residue or `SERVER_OF_RECORD`; the one field
the lanes deleted (`G.stats.buried`) stays deleted. No `src/core/*` change, so the Edge payload hash is
untouched and no redeploy is owed.

* **Known limitation:** the bury gesture living in `inv-context-menu.js` is the smallest correct home
  today, not the final one. If a second item→bench gesture appears ("Cook this", "Smelt this"), promote
  the trio to a `src/features/bench-gestures.js` keyed on `(skill, inputId)` — `artisanRecipeFor`
  already takes that shape, so the promotion is a move.
* **Owed to whoever runs the assembled gate:** `comment-ratio-ratchet` wants a `--write` it must not be
  given blind — read the four "fell" notes first.

## 2026-09-07 — the forge/workshop ruling: rooms sell speed, levels sell permission

Two rulings, one branch. **1a** — smithing and crafting join cooking and prayer in
`homestead.js` `UNGATED`, so every consumer corrects from one line; then the machinery the
exemption made unreachable was DELETED rather than left dormant: `hasWorkbench`'s refusal branch,
`startArtisan` seam 7's `if(!wb.ok)` arm, `hrArtisanGateClick`'s route-to-House arm,
`tileForArtisan`'s `wbInfo/wbOk` bench-lock chip, `roomDescriptor`'s "Gates: <Skill>" fact, and the
"Required for Smithing/Crafting" copy on both rooms. **2** — `GRANDFATHER_ROOM_FROM_XP` and BOTH XP
arms of `ensureState` are gone; the inference reads OWNED rooms and plots only, and only when
`serverRungKnown()`.

### What the mutation proof taught (three of nine mutations first came back GREEN)

* **A guard on a SEAM does not cover the GESTURE.** Restoring `hasWorkbench`'s refusal alone left
  the played happy path green, because the *caller* in legacy.js had also been deleted. Only
  restoring both (M9) turned it red. Two mechanisms, two mutations — a single-mechanism mutation
  against a two-part gate proves nothing and looks like a passing proof.
* **Plant the mutation where the historical code actually lived.** Re-adding the XP tier loop
  INSIDE `if (serverRungKnown() && (hasAnyRoom || plotCount > 0))` never fired: the shipped bug set
  `existing` from `artisanXp` FIRST. A faithful re-plant (`|| xpMut`) went red at once.
* **Deleting code can turn a comment ratchet red.** CR-1's allowance is
  `base.comment + rate * max(0, code - base.code)`; while a file sits ABOVE its baseline code count,
  removing code REMOVES earned allowance. This branch shed 19 code lines from legacy.js and went
  from 98 to 109 comment lines over — with no prose added. Budget prose against the DELETION, not
  against the file.

### The one real judgement call

`serverRungKnown()` gating the room/plot inference is belt-and-braces for rooms (the rooms map
already fail-closes to empty when the record is UNKNOWN) but LOAD-BEARING for plots: `plotBuildings`
is a RESIDUE field, so without the gate a client-held array raises a server-owned rung. The narrow
cost: a session whose residue is lost AND whose `progress` was truncated in a way that dropped the
`property:` row while keeping a `room:` row now reads Wanderer's Camp until the next complete
envelope, where before it inferred the room's tier. Self-healing, ~zero population, and the
alternative is the class CLAUDE §6 forbids by name.

### Handoffs

* **Coordinator:** the three cleanup ratchets are RED ON `main` BEFORE THIS BRANCH (proved on a
  pristine `git archive HEAD` tree — see CONFLICTS.md). Every number here moves the right way
  (legacy 21299→21264 lines; smoke-test 63.5→58.0 comment lines over allowance; corpus b-lines
  4201→4187; seeds/test 2.072→2.069; homestead.js stays green) and none of them clears. They need a
  re-pin or a payment pass of their own; a lane-A branch cannot close a 109-line prose debt.
* **game-designer / backend-architect:** `DAILY_TASK_REQUIREMENTS` now gates an OFFER that no
  longer gates the ability. Left standing per the ruling; the twin is in
  `2026-08-29-daily-task-eligibility.sql`, so changing it is lane C. Written up in CONFLICTS.md.
* **art-director:** two room `desc` strings are the designer's exact copy; the Workshop's ROOM_META
  `flavour` said "every plank in the game", which was an exclusivity claim after the ruling, so it
  now reads "a rack of drying planks … it saws faster, and now and then for nothing". Re-voice
  freely — the constraint is only that no room copy may claim permission.
* **qa-engineer:** the WAVE1 "artisan tiles show a persistent workbench lock" test was RETIRED (it
  had been a bare `skip` since SA-013, and its name asserted the opposite of the shipped rule). The
  SA-013 seam-exposure debt is still real and still parked on the gather twin beside it.

## 2026-09-07 · The Retreat, second pass — the honest guard note, the reload, the adversarial replay
`worktree-agent-a4fe88a314834df6b` · Security signed GO-WITH-CHANGES; this is the three changes.

### C1 — the deployment record stopped naming a file that does not exist
`tests/schema-apply-order.json`'s note for `2026-09-07-retreat.sql` claimed
`tests/retreat-attended.mjs (RETREAT-A1..A5)`. There is no such file and there never was: the
attended battery is registered inside `src/features/smoke-test.js` as `RETREAT-A/W5`. The note now
names (a) that in-page battery test by test, (b) `tests/accrual-engine.mjs`'s RETREAT-W1..W8 +
FORECAST-1 (and says WHY there is no W5 there), (c) `tests/retreat-apply.mjs`, (d) schema-drift +
apply-order-honesty. Still `STAGED, NOT APPLIED` — the Coordinator flips it.

### C2 — RETREAT-A4, and the P1 it found
**Measured, not inferred.** Driving the real `record.js` boot (`requestRecord` → settle →
`applyRecord`) with an `hr_load` body carrying `recovering_until +32m`, `active_kind idle`,
`consec_falls 3`, the client came up: `phase 'up'`, `recoveringUntilMs() 0`, `G.consecFalls
undefined`, bar "Idle — pick an activity", no sheet. `applyEnvelopeState` — where every one of
those observations lived — runs ONLY on `accrued:true`, and a retreat ALWAYS ends with the pointer
idle, so the next boot is answered `{accrued:false, reason:'idle'}` and the observation never ran.
b510 verbatim, through the idle-boot door, PLUS the rule forgetting itself: a reload restarted the
consecutive-fall count at zero and handed the player back the grind the realm had just ended.

**Fix, in the shape the codebase already prescribes for this class.** `reconcileFall(G, res)`
extracted VERBATIM from `applyEnvelopeState` (`src/net/accrue.js`) and called from `record.js`
settle as `hydrationStep('fall')` — the fifth instance of the idle-boot hydration class record.js
names in its own comments (inventory b467, crew b477, hero slots SA-016, hp b511). Plus the
activity bar's knocked-out readout got its IDLE twin (`refreshActivityBar`, `src/legacy.js`); the
combat branch has had one since b510 and a retreat never reaches it.

### C3 — `tests/retreat-apply.mjs`
Security's adversarial harness, adapted to the repo's PGlite chain template. Proves `hr_apply`'s
`consec_falls` contract BY EXECUTION, not by strpos (which is all the migration's own §4 can do).
`--selftest` plants two defects that APPLY CLEAN — the range predicate's ceiling arm dropped, the
JSON-type predicate disarmed — because a mutation that stops the file installing proves nothing.
Registered in `db-replay`; `tests/ci-shape.baseline.json` regenerated (84 → 86 commands).

### Learnings worth keeping
1. **`applyEnvelopeState` is not "every envelope" — it is "every PAID envelope".** Anything a
   player must still see when the server has nothing to pay them belongs in a shared reconcile that
   the boot `hr_load` path also calls. The idle-boot hydration class has now bitten five times and
   every instance had the same tell: state that only exists after an `accrued:true` answer.
2. **A mechanic that ENDS an activity is structurally the worst case for envelope-gated state**,
   because ending the activity is exactly what makes the next envelope say `accrued:false`. Any
   future "the server stops you" feature should assume the boot path is the ONLY path it gets.
3. **A mutation that makes a migration fail to APPLY proves nothing.** The two mutations here were
   chosen from the predicates §4 does not assert, precisely so the mutated file installs green and
   only the executed guard can see the defect.
4. **`window.G` swap + `finally` is not a full teardown for the accrual singleton.** The recovery
   line is module state; restoring G leaves a live 32-minute knockout gating the tick for every
   later test. The only sanctioned retirement is an envelope stating the character is up.

### Handoffs
* **Coordinator:** no `supabase/**` and no `src/core/**` change — the edge pack hash is still
  `3f22ab0f…0f5b7e61`, so no redeploy for this lane. The migration body is untouched (schema-drift
  fingerprint unchanged, `4faa7eb33c35…`). One new `db-replay` step; `ci-shape.baseline.json`
  regenerated with `--write`. `tests/live-hash-drift.baseline.json` NOT touched (Coordinator-only).
* **Game Designer / Art Director:** see CONFLICTS.md 2026-09-07 — after a reload a retreated player
  is currently shown an ORDINARY knockout ("Back on your feet in 31:47" + "Your run picks up the
  moment you are up · automatic"), which the idled pointer will not honour. The distinguishing fact
  is server-stated (`active_kind idle` + a running `recovering_until`), so it needs no second copy
  of the rule — but the words are the Designer's. My new bar meta line is provisional.

---

## 2026-09-12 · lane/b538-wield-grandfather-server-truth · residue-ahead census item 3: `G.wieldGrandfather`

**The finding, root-caused.** `canWield` (src/legacy.js) short-circuited to `{ok:true}` on
`G.wieldGrandfather[id]` — a client-held, residue-PERSISTED exemption map written by three equip
paths (`equipItem`, `applyLoadout`, `equipToSlot`). It was a pre-cutover mercy (b246 invented gear
requirements after players were wearing the gear). The realm has **no counterpart**: hr_apply
§EQUIPMENT re-checks `hr_items.req_skill`/`req_lv` against `hr_level_from_xp(player_skills.xp)` under
the row lock and answers `requirement_not_met` (current body `2026-08-25-workers.sql`;
`supabase/functions/hr-accrue/equip.js` documents it as the authority, and deliberately does NOT
answer the requirement early). Grep for grandfather/wield/req_lv across `supabase/**`: no table, no
column, no branch. So the flag could do exactly one thing — light a control the realm then refused.

**The fix, at one seam.** `canWield` reads the requirement against the server-mirrored skill level and
nothing else; the three writers and the `RESIDUE_FIELDS` entry are deleted. Every wield-gated surface
(fight-screen slot picker, inventory flyout, shop row, tooltip, crafting preview) already asked
`canWield`, so one line fixed five surfaces. The tooltip's dead "already unlocked for you" branch
(src/item-ux.js) went with it — it was only reachable through the exemption.

### Learnings worth keeping
1. **A client-held permission with no server counterpart is not a mercy, it is a lie with a save
   behind it.** The tell is a `return {ok:true}` short-circuit ahead of the real predicate. Look for
   that shape whenever a pre-cutover kindness survived the cutover.
2. **The worn set is not the equip gate.** hr_apply checks the requirement on the EQUIP only and
   never strips a slot, so the server's `equipment` projection can legitimately hold an
   above-requirement piece. A "hide what you cannot wear" fix would have stripped a player's kit on
   sight. The honest client asks the gate about PUTTING ON, never about WEARING — arm (d) of WIELD-1
   pins exactly that, and it is the arm a careless fix breaks.
3. **The DISPLAY level is the right read for an equip pre-check** (not the raw record): this verb
   collects the open window BEFORE it swaps, so the round trip that checks the requirement is the one
   that settles the prediction — and with nothing arrived from the realm it floors to 1, i.e. locked.
4. **The comment ratchets bite hardest on a fix whose value IS the explanation.** Both files I
   touched (legacy.js, smoke-test.js) sat at their CR-1 ceiling, so the rationale had to move to an
   unpinned file that owns the subject: `src/net/equip.js` §THE GATE, the wire that carries the
   `requirement_not_met` refusal. Deleting code does not buy comment headroom, and cutting a test's
   code lines LOWERS its allowance — pay CR-1 with prose, not by shrinking the test.

### Handoffs
* **Coordinator:** client-only; no `supabase/**` and no `src/core/**` change, so no edge redeploy and
  no migration. `tests/live-hash-drift.baseline.json` untouched. `lane-done` green in-lane (all 17
  steps, exit 0) — the four ratchets were paid here, where the code was written.
* **Game Designer + backend/catalogue lane:** CONFLICTS.md 2026-09-12 — 31 of 237 equippables carry
  `tier` and no `reqLv`, so the client's tier ladder gates gear `hr_items.req_lv` leaves NULL. The
  client is stricter than the realm there (fail-safe, but still one rule with two answers). Needs
  authored rows + a catalogue regeneration, i.e. lane C.
* **QA:** the census (`snapshot-allowlist-guard`) moved SNAP-1 274 → 271 and SNAP-3 446 → 445; SNAP-2
  gained the two instances every equip test has (`skills`, `equipment` are SERVER_OF_RECORD, so
  snapshotG's bare reads are droppable). The prescribed one-operator fix (`|| null`) would clear that
  class suite-wide but changes restore semantics for hundreds of tests — its own lane, with a full
  suite behind it, not a lane-A rider.

---

## 2026-09-13 — consumable buffs, step 2 (the emitter + the client mirror)

Branch `worktree-agent-a26409ea8bdf37b34`. Step 1 gave the server the buff clock and shipped with
no emitter on purpose; this lane is the emitter, the client mirror, and the two rulings that landed
mid-flight (wall-clock drain, per-segment stacking).

### THREE THINGS WORTH REMEMBERING

**1. "Emit the buff when the food has one" was a P0 as written, and the reason is a data shape.**
Fifteen `foodClass:'healing'` rows carry an incidental buff, and the auto-eater eats that pool at up
to 20 sends/min. Buffing every heal caps the 60-minute queue in ~90 s and then every auto-eat is
refused `buff_at_max` — **which rolls back the debit**, restocking the food: the b467 P0 rebuilt out
of a feature. The lesson generalises: *a refusal that rolls back an apply is a restock*, so any new
refusal on a path the client fires automatically has to be checked against the consumption it was
carrying. The fix was to make the GESTURE explicit on the wire (`auto`) rather than to guess from
the catalogue.

**2. A client freeze is a lie the moment the server owns the clock.** `tickBuffs`'s
`ctx.active === false` freeze was only ever reachable from legacy's 1s tick — combat-sim, skill-sim
and artisan-sim all pass `active: true` — so the server had *always* drained by wall clock while the
pill stopped counting. The visible symptom is the worst kind: a countdown that reads 8m 40s for an
hour on a buff that is already over. When authority moves to the server, go and find the client
state machine that still models the old rule; it will be rendering it.

**3. Two lanes wrote the same grouping in the same function, five hours apart.** The per-segment
ruling needs "which segment is running" in exactly one place; step 1 inlined it in `buffBonuses`,
this lane factored it as `effectiveBuffs`. The merge kept the factored one because the PILL needs
the same answer — a private grouping would have been re-derived by the renderer within the day. When
a ruling is about *selection*, export the selector, not the result.

### SEAMS THIS LANE ADDED (reuse them)

· `src/core/buffs.js effectiveBuffs(buffs)` — the running segment per type. The bonus chain, the
  away engine and both pills ask it. Never sum same-type entries.
· `src/net/accrue.js reconcileBuffs(G, res)` — the envelope replaces the queue; absence is not a
  statement, `[]` is. Lands `remaining_ms` (server-subtracted) rather than re-deriving from `until`
  against a client clock that may be skewed.
· `src/net/eat.js refusalCopyFor(verdict, name)` — a refusal's player-facing sentence lives with
  the transport that produces the code, keyed `code` and `code/why`. Pure, graded in
  `tests/eat-intent.mjs`.
· `src/render/active-effects.js buffRowsHTML(rows, queue)` — pure rows-to-HTML. The fourth render
  helper out of the monolith; legacy's `__renderBuffsSection` now only finds the host.
· `supabase/functions/hr-accrue/request.js readAuto(body)` — the shape for a client fact that may
  only make the server's answer smaller. Argued in the docstring rather than assumed.

### THE RATCHETS COST AN HOUR, AND THE REASON IS WORTH WRITING DOWN

`comment-ratio` and `monolith` are both *rate* guards, so a dense, well-argued comment block pays
the same toll as a lazy one and a new top-level function in legacy.js costs three. Budget for it:
write the code where it belongs FIRST (core / render / the transport), and the ratchets are quiet.
Four functions went into legacy.js and all four had to come back out — 20 minutes of churn that
choosing the right file first would have avoided.

## 2026-10-10 — lane/b567-discord-join (Discord invite + once-per-account gem gift, STAGED)

· The invite URL had three copies (account-gate, settings, beta-banner). It now lives once in
  `src/features/discord-invite.js` (classic script, loaded before account-gate.js); the gift sheet
  delegates its click from the document because Home repaints its markup every 1.5 s.
· hr_rpc_gate's splice chain hit PATCH-1 (two deep). Restating from the replay was safe ONLY
  because live-hash-drift recorded live == replay; the restatement is PINNED to that pre-image md5
  (and accepts its own post-image for re-apply), so a gate spliced by another lane in between is
  refused rather than clobbered. §8 pins the post-image too: a dropped bucket is red at apply.
· A cold PGlite replay in a fresh worktree took ~20 min on a loaded machine; once the prefix
  template exists the guard is ~20 s. Start the first replay early.
· Handoffs: Security GO on 2026-10-18-discord-gift.sql; Designer confirms 50 gems; Coordinator
  rules on the operator rotation tool (CONFLICTS.md) and re-pins live-hash-drift after apply.
· REDESIGNED after review (2026-10-11): THE REPO IS PUBLIC, so a committed sha256 of a short code
  IS the code (29.7 bits cracks offline). A shared secret that must rotate belongs in Vault and is
  DERIVED per period (HMAC over the ISO week), so rotation needs no write and nothing reaches git.
  Assert oracle ACLs on aclexplode(proacl), not has_function_privilege (which misses hr_engine).
  Test both environments: the no-Vault replay proves fail-closed, a Vault + pgcrypto-shim run
  (tests/world-tick-token-shims.mjs) proves the paying half and pins the derivation against Node.
  Amount ruled 25 gems.

## 2026-10-10 — W0a cuts and copy (lane/w0a-cuts-and-copy)

· Catalogue coherence is now DERIVED (src/data/catalogue-coherence.js) and guarded (tests/catalogue-coherence.mjs, C1-C7, 9 mutants). A guard that mutates data objects must import them through the SAME module specifier the code under test uses (?v=NNN) — a bare import is a second module instance and the plant never reaches the function. Fixed by re-exporting the identities from the module.
· Regenerating 2026-08-11-catalogue.generated.sql after a REMOVAL cascades into later applied files that name the removed rows or pin exact counts (09-12 req-lv, 09-18 unlock count). Replay-only POST-APPLY AMENDMENTS are the precedent; run schema-drift right after any catalogue regeneration.
· legacy.js now authors NO table: ITEMS/SKILLS_DEF/TREES/ROCKS/FISH_SPOTS/CROPS are empty bindings (b356 rule); __LEGACY_INLINE_COUNTS + LEGACY-ONECOPY-1.
· Handoffs: w0f owns the 7 PENDING_USE ids (boss mats/trophies) and w0e owns PENDING_CONSUMER prayer in tests/catalogue-coherence.mjs — delete the row in the commit that gives each a use (a stale row fails). Muster chest XP is still client-authored via addXp (world_event_claim credits no XP) — flagged, not in scope.

---

## 2026-10-11 — lane L1, the one pointer (`lane/b569-spine-pointer`)

One bar under the topbar on every tab but Home, Home's top step card, the "Daily x/y" chip (the
topbar Quests button is retired into it) and a first-sighting unlock moment. Data
`src/data/spine-pointer.js` (display columns keyed by `src/data/spine.js` step id; reuses L2's
`need`/`via`/`whenDone`), logic `src/core/spine-pointer.js`, render `src/render/spine-pointer.js`,
guard `tests/spine.mjs` (+`--selftest`).

1. *A non-monotonic fact needs a forgiveness rule, not a flag.* Worn gear and bag stacks fall, and a
   dungeon clear has no server counter yet: they are SOFT needs, forgiven behind the furthest FULLY
   done step. "Furthest hard-done" was wrong: an all-soft step is vacuously hard-done.
2. *One key per fact.* Steps read `kills`/`cooked` while hr_claim_quest graded `ev:kill_any`/`ev:cooked`;
   SP2 now requires a linked server-paid quest to be graded on a counter its step reads.
3. *A route that refuses is not a route that is hidden.* quest-nav's `go()` silently refuses shut doors,
   so the walk in SPINE-REVEAL-10 passed a dead Go button; SPINE-POINTER-8 asserts it is not DRAWN.

Server gap (lane C): nothing projects a dungeon clear (`hr_dungeon_settle` journals the ledger only).
Step 17 reads `dungeon_clear:<id>` progress rows, shows the pending dash, and is forgiven once the Keep stands.

## 2026-10-14 — W4.1 platform seam (`lane/w4-platform-seam`)

Every web-storage touch in shipped src goes through `src/platform/storage.js` (device store +
`.session` tab store + `createStore` for a shell adapter); `tests/platform-seam.mjs` (PS-1..5,
18-case selftest) forbids the rest and EXECUTES the seam's contract in a vm.

1. *A seam with a memory mirror is not "the same behaviour".* The old seam wrote every value to
   an in-page mirror and answered from it whenever the backend said null, so a key another tab (or
   a sign-out) removed kept reading back here. The stand-in now exists only for writes the backend
   REFUSED, cleared by the next good write/remove. Routing 40 raw call sites through the old
   mirror would have changed cross-tab semantics silently.
2. *Durability is part of some callers' meaning.* A device id, the tab instance id, a park copy
   and the core-retry mark are "landed or nothing": a refused id that reads back on the next call
   flips 'd-ephemeral' to a random id mid-page (a tab id that changes evicts its own claim).
   `set(k, v, {durable:true})` keeps nothing on refusal; `set` answers a boolean.
3. *Inject the store, not the host.* core-ready's retry decision read `host.sessionStorage`; it now
   takes a seam store, and the in-page test builds its refusing / blocked fakes with `createStore`,
   so the real seam code runs under the fake backend.
4. Not done, on purpose: `src/platform/env.js` (no caller needs detection yet and its contract
   depends on the shell — W4.2); supabase-js's own auth persistence (vendor: pass `auth.storage`
   from the seam once a non-localStorage backend exists); index.html's head kill-switch (runs
   before any src script by design).

## 2026-10-14 — lane W1, the world runtime (`lane/w1-world-runtime`)

Canvas 2D World pane (Home's second pane) behind `{mount,setMap,sync,snapshot,destroy}`; pure core in
`src/world/core/*`; maps as rows in `src/data/world/maps/*`; shipped OFF behind the `world` product.

1. *Make the node test read the same list the canvas paints.* Both backends draw `composeFrame()`'s output,
   so y-sort, roof and shadow rules are asserted on real maps without a browser; the canvas only executes.
2. *A vacuous `every()` hid a dead check.* R3 passed over an empty slice list because the inn was culled out
   of the default view; the selftest caught it. Pin the population (`length === 6`) next to every `every`.
3. *Deep writes slip a first-segment regex.* `G.stats.kills++` passed the first W-G pattern; the guard now
   allows a member chain after the captured first segment. Plant nested writes in any write guard.
4. *A filtered `run-smoke --only` still runs the whole node gate list first.* For one in-page slice on a
   busy box, drive `__smokeTest({only})` from a scratch harness boot instead.
5. *Headless rAF is not the game's frame rate.* Idle rAF was 17-32/s on the loaded box; measure loop
   frames against raw rAF before blaming a throttle.

## 2026-10-14 — lane W4, the town and the home (`lane/w4-world-town-home`)

Walkable scenes in the World pane: `src/world/{walk-scene,town-scene,home-scene,steer-local}.js` over
`src/data/world/{stations,house-layouts}.js`; guard `tests/world-town-home.mjs` (+`--selftest`, 13 mutants).

1. *Read the record seam, not the field.* `G.rooms` set by hand reads as NO rooms: rooms are server-of-
   record, so `HearthriseRooms.roomsMap(G)` is empty until an envelope (or `stampRecordLikeLoad`) states
   them. The first home screenshot was all signposts for exactly that reason, which is the correct answer.
2. *A lint over the superset proves every subset.* Each room's signpost stands on its first piece's tile,
   so "every rung of every room placed at once" blocks a superset of any real house; one L-REACH run over
   it proves no build order can wall off a tile. Three yard layouts failed it before one passed.
3. *A redundant rule needs its own fixture.* "No peer inside a building" never bit on the town (its
   buildings are closed, so their floors are unreachable anyway); it only goes red on the cottage map.
4. *Python text mode on Windows writes CRLF.* Every `open(p,'w')` edit flipped a file's endings; git
   normalised the blob, but the working copy diverged. Use the Edit tool or `newline=''`.
5. *Plan inputs get checked against the schema.* `state.plot_level` is farm soil, not the house; the
   template keys on the property rung (CONFLICTS.md 2026-10-14).

## 2026-10-14 — lane B, client perf (`lane/b-perf-badges-toasts`)

In-page suite 742.6 s -> 223.2 s; COMBAT-UI-24 in the full order 85.8 s -> 3.2 s (same scratch timer, same box).

1. *Profile the test you were told about, in its full-order position, before trusting the diagnosis.* With the
   two named hot paths fixed, COMBAT-UI-24 did not move. A scoped profile (in-page `console.profile`; a protocol
   `Profiler.start` sent during a long sync test is served only after it) put 46 of 57 s in `notify` from an
   AWAY replay: `simulateAwayCombat` set `ctx.away` on its own ctx, but every kill rebuilds its ctx from the
   offline latch, so the one unlatched caller ran ~6,500 kills as watched. The span now holds the latch.
2. *Forced style is the next floor after forced layout.* `sheetOpen()` reads pointer-events first and
   `checkVisibility()` for the box, so a toast forces no layout; it still forces a style recalc while a closed
   toggled scrim lingers (#inv-detail-overlay, #hr-death-scrim, #prof-pop-objectives). Cheap at one kill per
   tick; a burst-proof answer needs delivery batched per frame, which changes push()'s synchronous contract.
3. *Static markup can be kept, if staleness is self-detecting.* Doors are cached and revalidated by
   `isConnected`; a menu re-render replaces nodes, which invalidates the cache with no hook to forget.
4. Next lead, not taken: `HearthriseReveal.shows()` recomputes the whole reveal per call (~10-20 per paint).

## 2026-10-14 — lane A, record claims hold (`lane/a-record-claims-hold`)

`applyRecord` rebuilt `known`/`stamp` from each fresh answer alone, so an answer that did not
mention a field un-vouched it. Matrix (10 claim fields x 6 answer shapes): hr_load, the accrue
settle, gold verbs and the gap heal restate all ten; frames ({state,skills,buffs,place}) omit
`equipment` and `rooms`; intent answers (activity.js's constructed envelope) omit `rooms`.

1. *A partial answer is silence, not a retraction.* Carry the CLAIM (the server's fingerprint),
   never a re-stamp of `G`: that keeps the b347 forgery check intact for free. Only a restatement
   replaces; an unreadable restatement drops (fail-closed); disarm, another slot and forget carry nothing.
2. *Carrying claims breaks "known means as new as the record".* The stale gap-fill keyed on
   `known`; a held claim from v10 would have blocked a v11 answer arriving after a lean v12. A
   per-field `statedAt` restores it: a stale answer fills a claim older than itself, never one a
   newer answer stated.
3. *Read the shape the applier hands on, not the body.* The server sends `progress` on every
   set_activity answer; activity.js's `envelopeOf` drops it, and that envelope is what reaches the record.
4. *Git Bash rewrites a leading-slash argument.* `run-smoke --only "/A|B/"` arrived as
   `C:/Program Files/Git/A|B/`, matched nothing, and printed "passed 0/0 ... All green" after 35 min
   of node gates. Prefix `MSYS_NO_PATHCONV=1`, and read the count before the verdict.
5. *A filtered slice has its own pre-existing reds.* MOD-NAME-1, b221 Settings rename and B353-3b
   fail on main in a filtered order (they lean on ambient G from earlier tests); compare against a
   baseline slice before blaming the lane.

## 2026-10-14 — lane A, shop flicker (`lane/a-shop-flicker`)

Root cause: live frames run refreshAll() -> renderShop(), which rebuilt the whole counter and
wiped the four shop companions a 1.5 s legacy poller re-appended BELOW "Under the counter".
Companions now render inside renderShop (poller deleted); `src/render/paint.js`
(HearthrisePaint.html/rows/text/mount) guards ~30 frame-path writers on 7 screens, the 10 Hz
activity bar and the topbar.

1. *Measure redundancy by census, not by reading.* An innerHTML/textContent setter override that
   flags "same value to the same host" over 20 frames found 42 hosts; reading refreshAll's callees
   would have found a third of them. It is now PAINT-SWEEP-1.
2. *Ownership is "my nodes are still children", not "first/last child unchanged".* Decorators
   PREPEND siblings (inventory mobile tabs, the combat doll); a first-child check rewrote every
   frame and re-triggered the decorator. Tolerate foreign siblings; rewrite only when ours left.
3. *A poller that re-adds what a renderer wipes IS the flicker, whatever its period.* Move the rows
   into the renderer; the inventory mobile-tab strip (MutationObserver re-install) is the same shape.
4. *Never `git checkout <ref> -- src/` for a proof over uncommitted edits.* The restore came from
   the WIP commit and silently dropped an edit made after it. Commit, then prove.
5. B353-3, B353-3b and the emoji-as-icon "home DIV" red reproduce ALONE in a scratch harness boot on
   origin/main too: runner context (run-smoke's page setup), not lane regressions.

## 2026-10-18 — alpha windows (lane/alpha-windows)
1. *Shell events are opt-in per renderer (`.events`).* Routing keydown/contextmenu/drag to every `.act` would have let a keypress on the bar's stance button send an intent (its act treats any non-change event on a button as a press).
2. *A `position: fixed` popover inside a window that slid in with a filled transform animation is placed against the WINDOW*, and focusing it scrolled the stage sideways. Menus and tooltips float at page level (float-menu.js, item-tip.js).
3. *A full envelope REPLACES the residue from `client_state`.* A stub server that does not echo `hr_put_client_state` makes display state look lost on the next envelope; page-test stubs echo it like the server does.
4. *Python `open(...,'w')` on Windows writes CRLF.* Mutant anchors with `\n` then report "anchor not found"; normalise to LF before proving.
5. *Data conflict found, not mine:* items.js weaponType (sword/hammer/ranged/magic) never matches hunt-roles WEAPON_ROLES keys, so no catalogue weapon yields a role (CONFLICTS 2026-10-18 #6).

## 2026-10-17 — client reset (lane/w1-client-reset)
1. *Delete the client, keep the server guards honest.* About 60 guards read the old client; each was retired with a one-line reason (its surface is gone) or re-pointed at the new seam (envelope.js, residue.js, server.js, play.html). No server or money guard was loosened; the edge payload hash did not move.
2. *Edge-bundled data files are frozen by the payload hash.* Editing a header comment in `src/data/shops.js` changes the deployed sha. Generator inputs that lived in legacy.js moved to a new non-bundled file (`src/data/homestead-tiers.js`).
3. *`import.meta.url === \`file://${argv[1]}\`` never matches on Windows* — retired-capability-copy printed nothing and exited 0 locally. Use `pathToFileURL(argv[1]).href`.
4. *Meta-guards anchor on real files:* guard-anchors' incident proof moved from envelope-frame-gate/gold.js to no-client-copy-of-projection/envelope.js; it is derived, so it follows the next move.

## 2026-10-14 — lane D3, demolition keep-strip (`lane/demo-keep-strip`)

Removed every read of a deleted system from the KEEP files D3 owns; new `src/net/hr-clock.js`
(server clock from the envelope's `now`, no RPC) and `src/render/room-modal.js` (moved verbatim
out of clan-seat-ui.js — the homestead's room modal lived inside the clan seat).

1. *A shared component inside a deleted feature is the trap the inventory did not list.*
   HearthriseRoomModal (homestead, combat-render, legacy) and the castle-good glyphs lived in
   clan-seat-ui.js; deleting that file whole would have broken the Homestead. Grep every
   whole-file delete for `window.X =` publishers before deleting it.
2. *Reader-first demolition moves the red into the data owner's guards.* Removing a reader makes
   its data row dead (reveal-coverage R4, signposts SIGN-1, dead-exports). Pay it in the same
   commit, even across a lane boundary, or the lane cannot be green.
3. *A pinned hash from the old module is the cheapest byte-identity proof.* perk-channel P10
   hashes makeBonus over 81 kept inputs x 16 keys; run it once against origin/main's perks.js
   (hash green, CONTROL red) before trusting it.
4. *Lockstep client/server bindings cannot be split by lane.* Hero-slot gold prices and the
   plot-tier deed column are bound to SQL catalogues (hero-slot-buy, plot-tier-parity); their
   client half waits for M2 rather than landing red.

## 2026-10-14 — lane D1, demolition shell (`lane/demo-shell`)

Deleted the client half of clans/raids/party/muster/rally/events/renown/dailies/streaks/deeds/
bounty/marks/traits/dungeons/Quartermaster/gem unlocks/themes/IAP/Hearth Token/charms/Ledger/
companions/pets/BotD/night plan/enchant/Stonemason and the Auto-Eat surface; legacy.js 16,396 →
13.2k lines; new standing guard `tests/demolition-absence.mjs` (shrink-only ALLOW for C2/B1 reads).

1. *A deleted feature file can host a live counter.* companions.js's harvestPlot wrapper was the
   only writer of `stats.cropsHarvested` (the Home "Harvest" tile). The fix was not to re-home the
   wrapper but to read the server's `ev:harvest` projection (`stats.harvested`). Grep a deleted
   file's `window.X = function` wrappers, not just its publishers.
2. *Deleting an override exposes what it covered.* clans.js re-routed `NetClient.leaderboard`
   through hr_leaderboard; with clans gone the pre-Supabase mock (eight invented players) became
   the fallback again. Delete the mock with the override.
3. *An in-page suite the set never ran is debt the next lane inherits.* D2/D3 merged data and UI
   cuts without touching src/features/smoke; ~200 tests went red at once. Re-point the test in
   the commit that moves its subject, same as a guard.
4. *A dead-css guard that counts string prefixes misses whole families.* `'qm-' +` anywhere kept
   every `.qm-*` rule alive; a per-class sweep over the demolished prefixes removed ~240 more.
5. *Crossings found, not fixed (not mine):* accrue.js still refuses to arm inventory authority
   without `window.DUNGEONS` (C2); D2 left gear items with no recipe (b243/b247/LUCKY-7) and
   `bone_key`/`oak_rod` unclassified in item-authority.


## 2026-10-18 — lane/hunt-scene: the hunt lives in the World pane

src/hunt-view/scene.js plays the character's timeline; 8-facing pipeline (FACINGS); vfx class + set;
guard tests/hunt-scene.mjs (SC-1..8, 13/13 mutants).

1. *A new subscriber to a shared timeline is an ordering hazard.* The World now advances the
   timeline from its first frame, so the combat log (subscribed after the World booted) missed
   the first events. hunt-screen HS-6 caught it; the log now subscribes before the World boots.
2. *Make animation a function of time and the server's data, never of frames drawn.* The walk
   frame comes from an odometer stored on each track step and effects start at clientAt(atMs);
   the 30-vs-144 fps rule then compares whole frames byte for byte.
3. *Python text-mode writes on Windows turn LF into CRLF.* Mutant anchors stopped matching; edit
   repo files with node or the Edit tool.
4. *A scene that reads the snapshot lazily stays right under any caller.* Events delivered by the
   shell's display tick were staged against an empty read until the scene pulled readHunt itself.


## 2026-10-18 · lane/action-engine (conditional action engine, solo healer P1, density)
1. *A P1 reproduced in the sim may not reproduce in the engine.* The solo-healer wall was an element immunity; the settle sends element '' so the real engine never met it. The acceptance runs both elements, and a mutant of the shipped engine proves it can go red.
2. *Defaults belong in the one system.* Eat-at / drink-at, an ability's whenBelowPct and areaMin became DEFAULT CONDITIONS of slots, so there is one decision path and the editor shows them as slots.
3. *A rule id must be what the player sees.* Defaults are placed in the first empty tablet on both sides (engine placeDefaults, SQL settings view), so a decision event's rule id is the tablet index.
4. *HP scaling moves every pinned kill rate.* Re-pin with the rate measured and the ruled hours kept, never the other way round.

## 2026-10-21 · lane/b-supplies-bury (store-by-slot, rune store, bury, refusal words, Configure action)
1. *A dropped column makes history unreplayable.* `hunts-c1` C1 re-applies 2026-10-27-core-bodies.sql, whose LANGUAGE sql `hr_hunt_member_read` reads `hr_hunt_travel.tier`; the catalogue keeps both tier columns unwritten instead (schema digest unchanged).
2. *A slot-order fallback needs a deferred gold_out.* An unaffordable store food marks gold_out only when no consume slot fed the hero this step; marking at the first refusal ended hunts a later own-stock slot would have fed.
3. *Fixtures that relied on "Any food" died silently.* hunt-fixture, the settle arms and settle-hooks now name their food in a slot; a default threshold change (60%) moves economy guards (forest-cave net chain).
4. *Python text-mode writes CRLF on Windows*; mutant anchors with "\n" then miss. Edit with node or newline=''.

## 2026-10-21 · lane/a-rare-roll (party rare roll, Tyler L8)
1. *A world field drawn on the loot stream diverges the live hash.* `rareWon` rides the world (both paths identical), but the browser runs `r` on a constant, so a party's real rare re-seeds the viewed prediction once (eased). Never hash-exclude a field to hide that; it is once per 10-20 h.
2. *Server-only events need two seams.* The prediction filters SERVER_ONLY_EVENTS (events.js) out of its feed, and character-session ingests exactly those from the server's answer while live; otherwise a live viewer never sees them.
3. *A new world field moves hr_hunt_world_shape.* Regenerate the STAGED hunt-sessions catalogue in the same lane; the edge deploy and that apply go together.

## 2026-10-21 · lane/a-firefox-perf (hunt page perf in Firefox/Chromium, analyzer clock, party death)
1. *A page harness that shifts the engine's clock must shift EVERY instant.* World cooldowns, lanes and pack respawns (and a peer's frozen session) hid past 1e12 inside the start point; shifting only the top-level fields made every party prediction diverge in the harness and looked like a real bug. Shift every number past 1e12 and re-hash the world.
2. *An emit cascade is a perf bug.* One answer emitted, its alert wrote residue (emit), the recorder wrote residue (emit): the world pane drew the canvas and repainted the shell 2-3 times per answer. Coalesce per task (queueMicrotask) where the expensive listener lives; never draw a frame synchronously when the rAF loop is already running.
3. *A display clock anchored on "when the answer arrived" steps back whenever the server's number is older than the answer.* hunt_ms is time to the settle; run it on the server clock from settled_to.
4. *"Ends at the next boundary" is not "stops now".* A death ended the party at each member's next swing boundary but the rest of the swing still ran: the survivor kited away. Stop the swing at the death's sub-step (world-step.js); the end stamping stays.
5. *Python heredocs here can turn "\\n" into a real newline.* Use the Edit tool for any string with a backslash.


## 2026-10-22 · lane/b-presets-c4 (ruling C4: rename/delete saved setups, name the action set)
1. *Read the data model before the brief's rule.* "Delete refuses the last, the active falls back" fits action sets, but no client path reaches a second action set, so every saved setup points at set 0. Built what the player can reach; the model gap went to CONFLICTS.md for the designer.
2. *A mutant the patch heals is no mutant.* Writing the new name into the DOM before the answer was undone by the next patch (text() writes the server's name back); the honest defect is a window that keeps the typed name and shows it over the server's.
3. *A rewritten JSON baseline re-escapes it.* JSON.stringify turned `§` into `§` on unrelated rows; insert registry rows as text.
4. *The intent-surface guard reads literal `server.rpc('name'` calls.* A helper taking the RPC name as a variable hides it; name the parameter `server` and keep the literal.
## 2026-10-22 · lane/c-density-home (density's own server home, per ground; forfeit end words)
1. *A setting in the wrong table leaks into every reader of that table.* Density sat in the action set's options, so the settings view, the party view, the freeze and copy-settings all carried it. Moving it meant restating four bodies; leaving the dead option would have kept a `not_leader` branch and a `density: null` key alive.
2. *A per-ground cap belongs on the ground's own catalogue row, generated from the one clamp* (`densityFor`), never a second copy of the numbers: `hr_hunt_grounds.density_max` = `densityFor(g, n, DENSITY_PICK.max)` per party size.
3. *A fixture that never saves a setup has no action-set row:* an `update ... where` on it moves nothing and a CONTROL goes red for the wrong reason. Upsert what the test means to plant.
4. *A UI test that reads only before and after a save misses a draft leaking across lines;* read the other lines mid-draft.
## 2026-10-22 · lane/b-rare-broadcast (the rare-drop broadcast + the shareable card)
1. *Hook the event row, not the settle body.* The settle writes `rare_drop` only for an item its fold looted (ledger high-water mark), so an AFTER INSERT trigger on hunt_session_events inherits replay safety and restates nothing another lane may be restating. Journal UNIQUE (event_id) and (session, item, instant) make it idempotent against any re-writer.
2. *A sender stamp keyed on auth.uid() is a hidden dependency for server-written lines.* hr_chat_name_authority overwrites from_id with a signed-in caller; the trigger journals `refused` rather than post under a foreign JWT (§4(d) proves it).
3. *selfcheck-no-global-dml cannot read `execute`.* Write privilege probes as static, probe-scoped statements, one begin/exception block each.
4. *A client-rendered marker needs a trust boundary.* `[[hunt:id]]` names a hunt only on a System row (no player can write that channel); in a player's line it stays as typed.
## 2026-10-22 · lane/a-v0232-reds (full-sweep reds of release/v0.2.32)
1. *A mutant tree must be the whole src at its own layout.* Three harnesses copied hand-picked dirs (src/session, +data, +hunt-view); the next relative import (residue.js -> ../data/) broke one. Copy src minus binaries.
2. *Re-applying an old migration over the chain end puts back bodies later files restated.* party-flow re-applied six 10-28..10-31 files: 12-07 re-signed hr_hunt_party_list, the re-applied 3-arg one made every call ambiguous, and the enter/start mutants planted bodies nothing ran. Run ONE statement on the chain end, and refuse a mutant whose function the chain end no longer runs from that file.
3. *mutant-anchors cannot see this class:* an anchor in an old file still "matches" because the old file still exists. Only a live-body check (hunt-sessions-db reads the live def, alpha-server's staleAnchors, party-flow's prosrc compare) bites.
## 2026-10-22 · lane/a-hunt-camera (Tyler: the viewed hero at the analyzer's edge)
1. *A subscription that only repeats changes loses the value published before anyone listened.* The shell published the HUD inset inside mountShell; world-pane subscribed after, and publishInset dedupes, so every pane mounted mid-hunt (a reload, every hero switch) framed the hero in the whole stage. A subscriber now hears the current value at once.
2. *A clamp that is right for one scene pins the hero in another.* NO VOID (whole view on the map) was ruled for town; in a 60-tile hunt room it pinned the hero against the analyzer anywhere within 17 tiles of the edge. The rule is per map kind in frameView, not a second camera.
3. *Measure the inset where it arrives (the backend), not where it is computed.* Every rect looked right; the camera had {0,0,0,0}.
4. *Anchor geometry lies on the phone.* A top-right-anchored bar was read as a full-height side panel and an off-screen panel as a left one: the inset clips to the box and picks the cheaper strip for a corner widget.
## 2026-10-22 · lane/a-chat-overlap (v0.2.32 gate: Chat over a four-seat party panel)
1. *Two clearance systems that never see each other leave a gap between them.* clearOfEdges kept widgets apart and clearOfDock kept docked windows off widgets, but the home window (Chat) is neither, so nothing kept it off the party panel. homeAt measures every World widget over its column.
2. *Slide past what binds, not everything that crosses.* The first cut slid Chat past every widget over its column, the hunt bar too, which ran it off the box and fell back to a 79 px chat. Only the widgets that leave it under the resize floor move it.
3. *Measure from the home column every time.* A slid window re-measured from where it stood would never come back when the panel shrank.
## 2026-10-23 · lane/b-loot-bands (phase A: the loot bands on the Thicket, no bound gear, gear sells at half book)
1. *Put the yield share in any pace claim before calling it wrong.* 165 kills x 0.55% reads 0.9 pieces/h, but a solo hero kills for 0.55 of a row's yield (packScalePermille): 0.5/h, exactly the designer's claim.
2. *A pinned value must not move with the change it judges.* Realized coin and commons shift whenever a drop row is added (one `r` stream per kill); expected values on the run's kills (the loot stream never moves a kill) compare exactly against TOTAL_TODAY.
3. *A price change can disarm an old mutant.* Half-price gear left the Warrens "cartload" mutant under the 0.35 faucet; re-aim the mutant, never the rule.
4. *The settle refuses an item no kill bound names (value_over).* A new drop item is a catalogue change applied right before the edge deploy; an old edge's removed row (the Shortbow) is refused in between.
5. (phase B) *A flat pace against a steep value curve needs a curved price.* ~1 piece/h everywhere with book value x4 a tier put tier-3 gear at 164% of the Warrens' coin; the sell rate goes by tier, not by ground, so it stays one price per item.
6. *A second door disarms a reachability mutant.* Once the made rungs became drops too, "the rung loses its recipe" no longer cut the style's upgrade; the mutant closes both doors.
7. *A rule written for a rare event breaks when the event becomes common.* "Never hash-exclude rareWon" held at one party Rare per 10-20 h; at several an hour every Rare re-seeded the view. Server-only state belongs outside the reconcile key, blanked so an untouched world hashes as before.
8. (phase C) *A ladder guard finds the values a sink inflated.* The outfitter's book is half its Shop price, so "no piece sells under its lower twin" caught the shop pieces, not drops; lifting the undropped twins kept the sink.
9. *Retiring a fixture exemption moves an item's only source.* Small Fang left the Cellar's Uncommon slot and was out of reach; the coherence ceiling only falls, so it stays a Common until the designer trims the rat.
## 2026-10-23 · lane/b-town-work-ticker (Tyler: town-work items and XP count up between payouts)
1. *Predict with the server's own loop, not its formula.* The ticker runs simulateSkillSpan / simulateArtisanSpan on a scratch copy of the envelope (watermark, bag, worn set, levels, bench_run.left as maxActions): the interval, the level gate and the bench's supply stop come with it and cannot drift.
2. *"Rounded down" is a property you can test against the engine.* No perks (the interval can only be longer), a floor RNG (a range's low end, every chance "no"), the tool carry from zero, XP floored per action: TK-10 runs the engine the way the server does (perks, a real roll, its carry and XP remainder) over many windows and asserts the ticker never shows more.
3. *One roll breaks a floor RNG: the burn.* Its "no" is the good outcome, so a dish that can burn is `unsure` (in no stack, burn XP only); the floor RNG alone would have counted dishes the server burns.
4. *A stateless prediction makes replace-never-merge automatic.* Nothing is stored; the memo keys on the record object and a 100 ms bucket of the server clock, so a payout or a stop changes the answer at once. The one fact the record lacks is a refusal to settle: CharacterSession.settleRefusal, tied to the version it was answered at.
5. *Test clocks must clear the memo bucket:* +10 ms past an action boundary rounds back below it; read a boundary at +100.
## 2026-10-22 · lane/b-hunts-detail merge of next (set/v0.2.34)
1. *Rule ids collide silently in a 3-way merge.* Both sides named a new rule AW-24 (next: the town ticker; the lane: the Hunts page) and git merged every non-adjacent use without a hunk. The side not yet landed renumbers (the Hunts rules are now AW-25..AW-29); grep the ids per side before trusting a clean auto-merge.
2. *Lane-only files keep the old ?v=.* Only conflicting files get looked at; new files the lane added (hunt-detail, hunt-go, hunt-ground-facts, creature-sprite) stayed at 0.2.32 until `bump-version.sh --check`.
## 2026-10-23 · lane/a-andy-hunt-bugs (Andy a08 / a17 / a16 / a23)
1. *Judge a target mode by what the hero hits, not by its sort.* Every ORDER unit test was green; on the real settle a melee "Follow" hero stood on the leader's monster at 56% of boundaries. The sort was right; the inputs were stale (the leader's LAST blow, a monster of the pack before at every pull) and the sticky melee rule never re-asked it.
2. *A "fall where it stands" rule needs a "was it on screen".* The scene's restart rule treated every unit missing from the new world as standing NOW; after a switch of character that was every monster killed off screen, all falling at once. Track the last frame drawn and what it drew.
3. *Freeze a corpse at its death instant, not at its first dead frame.* The live engine re-times a step to roll on from the last one's end, so a step can start after the kill in its own sub-step; the corpse glided 1.5 tiles.
4. *A rule two doors enforce differently is one bug.* Setup Use refused `hunt_open`; the bag's Equip (the same setup's gear) settled and swapped. Find every door to the state before picking which answer is right.
## 2026-10-23 · lane/a-hunt-view-perf (a long live hunt slows down)
1. *A forget rule that one mode never runs is no bound.* T5 forgot units through the pose, and the live view never reconciles a pose: a 2 h Thicket duo held 3,594 units for ~20 drawn and the frame did 25x the first minute's work. Find which path each bound lives on.
2. *The drawer forgets, the store refuses the past.* The scene knows when a corpse is done (S8); the timeline drops it only when nothing is still to play and refuses a step or book row at or before that instant (T11), so a restated tail cannot stand a corpse up.
3. *A second path to the same property masks the first one's mutant.* SC-8's T5 mutant escaped once S8 also forgot the unit at the next frame; read the timeline before the frame. LV-18's own-scene mutant already escaped on the andy lane (a17's restart rule hides every non-alive unit); it now checks that a young corpse still lies on the return.
## 2026-10-23 · lane/b-party-leave-together (Tyler: "Leave if anyone leaves the hunt or dies", per hero, default on)
1. *Hang a cascade off the one place every end is decided.* Every hunt end is the engine's (the settle) or a forfeit (which already ends the whole instance); combat-sim cascadeFrom runs at each boundary over every member's OWN end before any end is applied, so key order never decides who leaves a swing late, and a cascaded end is never a trigger (no loop).
2. *A first-trigger-wins flag needs both key orders tested.* "A later end at the same boundary renames the cascade" survived until the dying hero was keyed BEFORE the leaver; the mutant only bites when the overwriting trigger comes second.
3. *Pin a splice's post-image by md5, not by its marker.* "Body contains LEAVE-TOGETHER" accepts any later edit of that body; §0 now takes exactly pre or post, and §4 asserts the landed body IS the post pin, so a second apply is proven by the pin it must pass.
4. *A display put-back before a synchronous repaint is dead code.* runIntent repaints at once from the server value; the extra `checked = server` line had an equivalent mutant, so it went.
5. *A flag that lives for one span must only be set where the span decides it.* A walker flagged by an end before it arrives keeps the flag only if the window reaches its arrival: cut-dependent. The cascade reaches a walker only when it arrives by the trigger instant (it ends on arrival), and the stamped end loop ends such a walker too, so every cut agrees. Still open: a hero arriving later than the end (a restart rejoining) is not sent home; that needs a persisted per-session flag.
6. *Derive a rare cause from state the write path already leaves, before adding a column.* "Kicked" = still hunting in its party's instance but no longer seated in it: Leave party and Disband refuse while hunting and the sweep skips hunters, so only hr_hunt_party_kick produces it.
## 2026-10-23 · lane/a-accrue-storm (Andy's 1,906 `rate_limited` a day; the leave-together storm)
1. *Read the gate's key before trusting the brief's budget.* hr_rate_counters is keyed (user, bucket): the 30/min accrue budget is the ACCOUNT's, shared by every hero, not per (user, slot). Four sessions get 7.5 each.
2. *Read the kill switch before suspecting a code path.* Live hr_tick_config.frame_push = false: no frame has been pushed since 10-07, so the per-frame hello could not be the live storm. The class-kill is a per-session budget (ask-pacer.js), not one caller.
3. *A refusal that makes the client ask sooner is a feedback loop.* A 429 left the live look-ahead short and refillDelayMs restarted at 300 ms: measured, sessions asked MORE under refusals (16 -> 24/min). A refusal now holds a look-ahead margin.
4. *Coalescing must keep the newest ask.* One-in-flight alone answered a frame that came mid-flight with the older state (alpha-windows AW-3/4): one in flight plus ONE trailing ask.
5. *A lockstep harness hides the race it tests.* Four sessions opened at t=0 asked on the same tick, so every settle's frames were duplicates of the answers and the per-frame mutant escaped. Stagger the opens.
6. *A virtual-clock loop that never yields runs the whole span before a microtask:* await one setImmediate per tick, or an intent's continuation lands seconds late (and an await nothing resolves exits node with 0, silently).
7. *A frame raises the version, not the knowledge.* Frames state some keys; after one that skipped versions the record claims V but holds V's keys only in part. "Same version, skip the re-read" must compare against the version known WHOLE (last full read, then consecutive frames), or the bag/sheet go stale (character-window CW-2/3 caught it).
8. *A re-read nothing versioned forces still has readers.* Party invites move no player_state version; the idle-answer skip is a hunter's only, town keeps its full read.
9. *Unviewed means no live view AND no gap-driven reads:* gap frames pulled each unviewed hero's minute read forward (3.4 reads/min once frames carry gaps); only the viewed hero re-reads on a gap, the others wait for their minute or their switch.
## 2026-10-24 · lane/a-v0238-ci (AW-25 flake on main; release/v0.2.38 jobs cancelled at their limits)
1. *Read the failing commit's test, not the branch's.* main's AW-25 pushEnvelope sent a gapped delta, waited for the re-read REQUEST, then a fixed 250 ms for its ANSWER: a slow answer read the list before it and the page after. No date or wall clock is read; release/v0.2.38's full state frame (painted in a microtask) already removed the race. Proof: main + a 400 ms answer = AW-25 red, v0.2.38 + the same = AW-25 green.
2. *Size budgets from a run that ran everything.* A release that touches a shared test helper (tests/_client-harness.mjs) runs every gated --mutate; that run, not a scoped push, is a job's real cost. The hunt-screen booking (v0.2.28) was half of today's (9,987 s for 88 mutants, 205 s a clean control): re-measure from such a run's caught lines.
3. *A single-guard job is rebalanced by sharding the guard,* not by its timeout: utc-midnight-replay --shard=K/N runs the control and probe in every shard, the arms split.
## 2026-10-24 · lane/a-coach-minimize (coach fold, drop odds, Tamsin's words, front-facing lineup, gear refusals)
1. *A message line at a window's foot is a silence.* The Inventory set the refusal words correctly, 10 px below the fold: "nothing happened". A control's answer goes on the line pressed, and a press's answer that changes it scrolls into view (widgets/why-line.js); a reason that is simply there never moves the scroll.
2. *A stub refusal must answer in the engine's shape.* AW-21's stub answered HTTP 200 {ok:false}; live is 409 with the whole envelope riding it. A stub that cannot fail the way live fails proves less.
3. *A gate exposes the fixture's impossible successes.* AW-4 equipped a Melee-30 sword at Melee 20 mid-hunt and the stub said yes; the engine never would. Fix the fixture to the legal case, never loosen the gate.
4. *Odds on screen are per kill at the party's yield share.* The authored `ch` is the full-party number; pull-cycle spawns a party-scaled monster at yieldPermille(size), so a solo kill rolls 0.55x. The page reads effectiveDropChance at that share, never `ch` raw.
5. *A component drawn in two places needs a redraw key that carries its whole display state.* The hunt bar redrew the coach on `data-tutorial` only, so a fold in a hunt would never have shown; `data-coach` = id + fold + mark.
## 2026-10-24 · lane/a-client-load (Tyler's optimization pillar: cold boot, characters screen, sheets by scene, poll vs push)
1. *Measure the waterfall where it exists.* Localhost and an HTTP/1.1 harness (6 connections) hide it; a TLS h2 server with CDP latency (150 ms) shows it: module discovery 2.4 s -> 0.6 s, boot-to-DCL from the first request 2.6 s -> 1.2 s. Under a loaded PC the robust metric is the span from the first module request, not navigation time.
2. *A preload list is a generated artefact with a drift guard,* never a hand list (tests/module-preload.mjs --write; MP-1..4). The entry and the body's classic scripts belong in it too: left to their tags they were asked for last.
3. *Record what the renderer looks up; never mirror its rules.* The sheets a scene needs come from compose.js's own frame/tile lookups over the whole map (a recording book) plus the actors the data names. compose looks a frame up before its view cull, so a "whole map" mutant was equivalent: dropped.
4. *Every door to a resource is the class.* The Hunts window's creature line loaded all nine sheets too; per-scene loading in the World alone would have been undone by the first Hunts open.
5. *A lazy load needs a "still alive" check where it lands.* A sheet landing after its pane closed re-ran a frame that woke the hero's parked town presence (walkers read twice): `gone` in world-boot (B-13); the sandbox's grid art had the same race.
6. *Check the harness before blaming the code.* playLive's clearTimer was a no-op, so every frame's deferral ADDED a timer and frames looked like they doubled the asks (19 vs 9). With a real clear, v0.2.38 and this branch both ask 9 times and read twice in 120 s with or without frames. The repeat-version asks left are the live view's seed asks: a frame carries no seeds (a server change, if wanted).
7. *A lost feed must bring the fallback back at once.* Frames deferred the hunt re-read a whole delay (60 s unviewed); a channel error now re-arms it at once, once per fed spell (HUNT-4).
## 2026-10-24 · lane/a-party-switch-freeze (Andy: Chrome "Page Unresponsive" at a party start, a hero switch, a boot)
1. *A "repeat until nothing moves" loop that rounds is a spin on fractional input.* stackBelow set top = round(bottom) while testing top < bottom: a bottom of 581.40625 (the analyzer's min(560px, 100vh - 200px), a 1/64 px LayoutUnit on a scaled display) put the top back at 581 for ever. Move only on a strict rise (ceil) and cap the passes at what the proof allows (above.length + 1).
2. *Headless at DPR 1 with integral fixtures cannot see it.* Every harness passed for hours; the hang needs a fractional rect. A pure layout loop gets a fractional-input test, run off-thread with a deadline so the old code is a red, not a hung run.
3. *Read the screenshot's frozen state before the engine.* "Gathering the party..." still on screen meant the paint after the re-reads never finished: the CDP pause put the stack in the shell paint, not the live engine (catch-ups measured fine: 4-12 ms a swing, <= 64 a call, worst view 260 ms in a 30-party fuzz).
## 2026-10-24 · lane/i-v0241 (integration: set/v0.2.41 + main v0.2.40, Forged Steel)
1. *bump-version.sh normalises every `?v=` under src/ but rewrites only `?v=<old>` in root pages.* A `?v=` conflict in play.html taken from the branch side (0.2.39) survived the 0.2.40 -> 0.2.41 bump, and its own post-bump check named it. Take ours, then normalise the page to the new version before --check.
2. *Size a CI job on the slowest runner seen, not the median.* GitHub runners here differ about 2x on the same steps (hearthfind 224-504 s). economy-selftests looked fine on recent runs (61% worst) but v0.2.38's slow runner plus the grown conservation fuzz projected 73%, so the fuzz moved to artisan-selftest (projected 40%). db-replay-6 with the grown market-v2 projects 65% and stays.
## 2026-10-23 · lane/b-spell-core (S1a: runes as spell reagents, mana basics, slots that do what they say)
1. *A field that only feeds suggestions still has a reader.* whenBelowPct / minHurt / areaMin left the engine for abilities.js suggestedTrigger; effect-readers checks them there (SUGGEST) with a mutant, rather than being loosened.
2. *Retiring a hidden default moves every fixture that leaned on it.* The h4 supply bar, the sewer party and the drop-table caster check all fired bare slots; each now writes the suggested conditions on its slots, as a player's new slot does.
3. *A re-anchored mutant can silently weaken.* "A ranged basic swings without a shot" moved onto `if (!paid) continue` and survived (the hunt still ended ammo_out); anchoring it on the payment itself restored the catch.
4. *An item attack slot aimed by bestAim missed every pull's first shot* (the pack held no target yet) and fell to the loaded ammo: a one-target item now shoots the swing's own target.

## 2026-10-23 · lane/b-spell-content (S3: rune families x tiers, spell versions, Mend, Protective Ward, Sickness)
1. *Balance pins couple to the default bars.* A store rune on every default rune slot sank the Sewer floor net under the Thicket and the Warrens floor tank under +25%; the fix was policy (only a role's core spell names the store), not numbers. Measure the floor parties on the real settle before raising per-level output.
2. *A filter layered on another hides its mutant.* The ignore near-filter was redundant with the aim check, so its mutant survived; the test pairs a slot that aims with one that does not, against the same monster.
3. *Marking statuses need their own shape.* A takenPm row must not tick or scale by stacks, and its mutant must be "marks nothing": a one-stack status is never recast, so a stacking mutant is invisible.
4. *Git Bash heredocs eat backslashes and commit messages run backticks.* Write scripts with the Write tool and run node on them; keep commit messages free of backticks.
## 2026-10-23 · lane/b-spell-roles (S1b: support lane, shield tank, club discipline, heals between pulls, Barrier refund)
1. *A role is not a discipline.* Once a sword alone and a club both play Melee DPS on their own lists, the discipline belongs to the worn set's ROLE KEY (hunt-roles.js ROLE_KEYS), and the server's one reader of the key (hr_hunt_weapon_of) is where the shield arm goes: every role reader (seat, finder, walker, chat, inspect) followed with one restated sql function.
2. *A fixture default is a role.* hunt-fixture's huntSpan defaulted weaponType 'sword' (= the tank until today); three pinned kill rates moved and looked like an engine change. Bisect by tree (git archive into the scratchpad, swap files) before re-pinning anything.
3. *A guard's mutants are sized to an economy.* The shield + between-pull heals took the Warrens floor bills to a tenth of the share; the old cost levers no longer reach +25%. Measure which levers still bite and say so in the comment; the floor itself never moves.
4. *Merging two staged forward catalogues means a third.* Each generator gets ONE new forward file carrying both lanes; order the staged ones so every self-check still holds in sequence.
## 2026-10-23 · lane/b-spell-balance (the designer's 1 g store shot, Iron Arrows that a Ranger reads)
1. *A ratio change disarms a ratio mutant.* supplies-catalogue B1's "under twice the crafted arrow" mutant priced mithril at 4 g, exactly 1x its book once BASIC_AMMO_PREMIUM fell to 1, so it passed; re-aimed under book (3 g), the rule itself untouched.
2. *A price list that caps a bid couples two economies.* The ammo price rows are both the store shot and the vendor's buy-back cap (half of it), so halving the shot halved the vendor's bid on mithril-and-up arrows: hr_hunt_vendor_value moved in the generated diff although no vendor value was briefed. Read every generated row that moved, not only the ones you meant to move.
3. *A fixture that hard-codes every hero's kit cannot wear one hero differently.* play-ground now hands out kitFor(L, role, full), so a test swaps the Ranger's weapon, shield and ammo and leaves the measured party as it was.
## 2026-10-24 · lane/b-spell-balance merge of v0.2.38 (the spell release onto the ranger fix; Andy a41)
1. *A second door disarms the first door's mutant.* Once the bar refuses a whetstone (attackItem, slot-truth), the engine's per-hero shootsItem gates are never reached for one, so every "a bow shoots the whetstone" mutant escaped; the honest mutant opens both doors (the live bug had both open). hunt-live's mutant tuple grew a `more` edit list for it.
2. *A merge can strand a fixture on a rule it no longer meets.* main's shot abilities loose only what the hero's role can shoot, so a role-less fixture hero stopped casting Precision Shot; every shot-ability fixture names its Ranger.
3. *Re-dating staged files is a reference sweep, not a rename.* Seven files moved past the APPLIED 12-27: §0 messages, ORDER comments, markers inside restated bodies, generator OUT names, the sql-rows pins and the settle/selfcheck arms all name files; grep the old names until none is left.
4. *Two merges, one JSON line:* a note the Coordinator flipped on a set branch conflicts with a lane that appended after it; resolve from the set's text, then merge the set and keep ours.
5. *A per-slot store fallback outranks carried stock behind it.* "First slot that can fire, fires" let an empty Barbed slot buy every shot ahead of the worn Bronze (Andy #63). Walk the lane twice, carried only then the store, in one order shared by the swing and the shot spells.
6. *A boss Trophy judged on one played hour is quantized at a kill (about 5%).* Mean the boss's kills over seeds; a single seed flips at the band's edge on any engine change.
## 2026-10-24 · lane/b-gear-by-level (Tyler: every piece of gear is worn by the hero's Level; supplies keep their skill)
1. *A rule two lanes half-built is a data marker, not a code branch.* item-lore already read `reqSkill: 'level'`; the class kill was every equipment row naming it (gear-tiers.js LEVEL_REQ, 269 rows), one SQL reader (hr_item_requirement_unmet), and the generator failing a row that breaks the rule, with the landed-rows half in its self-check.
2. *Order a gate patch before the rows it reads.* A 'level' row under the old hr_apply reads as a skill nobody holds (level 1): every gated piece refused. The body change applies first and reads the old rows as before.
3. *A refusal that says what it read lets the screen say the server's numbers.* requirement_not_met now carries req / need / have; refusalOf already turned need / have into counts, so the words come from the answer, not from a section that may lag.
4. *A coach filter is only as true as its door list.* "Only items a player can get" is catalogue-coherence reachableSources, never a second list; it costs +5 boot modules, +26 KB gzip (2.4% of the preload): measured and reported.
5. *Prove a server regression by excluding the fix, not by reasoning.* The manifest guard refuses a file in neither `order` nor `excluded`; moving the two files to `excluded` for one run turned E2g red (Scholar Hat refused at Level 30 / Defense 19; Steel Helm worn at Level 28 / Defense 40).
## 2026-10-24 · lane/b-social-pass (Friends, whispers, inspect, blocks, chat played with two accounts, one with two heroes, one renamed)
1. *An account-level name on a per-character game is a lie the moment an account has two heroes.* hr_social_name named an account by its NEWEST-NAMED hero, so B on Bree read as Wren everywhere (friends, asks, blocks, whisper stamps, inspect, party seats). One reader of "the account's current hero" (hr_social_slot = the hero on screen, presence) and every surface that knows a slot uses hr_character_name(user, slot).
2. *Name and target must be the same hero.* Inspect from a friend row showed the on-screen hero's gear under the newest-named hero's name; a typed name opened the CALLER's p_slot. The person now carries its slot, the row's menu target carries it, and a typed name resolves to (user, slot) through one helper (hr_social_target over the unchanged hr_social_resolve).
3. *A keyed list that never patches is frozen at its first read.* Friend/ask/block rows and chat/whisper lines were built once; a rename only showed after a reload. The stores refresh a held line's name on a re-read, the rows patch name + target every paint (FR-2, WH-2, CW-10).
4. *Prove a self-check bites with mutants of the file itself, in a transaction on the chain up to its predecessor.* Two whisper-stamp mutants escaped the first §4 (with presence on hero 0 the new and old names coincide); the probe had to whisper to the OTHER hero to tell them apart. 12/12 after.
5. *The harness has no cross-page realtime.* A party invite reached the other browser only after a reload there; pushes need __hub.join (inbox catch-up) or a live check, so "not seen" in the harness is not yet a bug.
## 2026-10-24 · lane/b-tutorial-fixes (the designer's 5/10 tutorial: ring, card in its window, town half, no solo wall)
1. *A card that names a slot must read the slot from the bar the server shows.* "slot 1 is your own Cooked Shrimp" went stale the day role spells moved in front of the kit's food; the words are now written from hunt_settings.slots ({slot:item} tokens), and the walk-through builds the real default bar with heroSlots.
2. *Any Save restates the whole bar, so "a slot with a condition" proves nothing.* The server cannot tell which slot was edited (wireSlot drops ids); "a FOOD slot saved with a condition" is the strongest server fact, and the ring is what steers the press.
3. *A town step must be judged on a fact that stays.* Land empties at harvest and Tamsin's recent payments age out after 24 h; Farming/Cooking XP and her armor weight (asked once) do not, so the card never moves back.
4. *A plain widget that compares innerHTML cannot carry a DOM-set attribute.* The icon row re-rendered on every envelope once a ring attribute was set on its button; the row now draws its own ring as the button's last attribute.
5. *A new client module is a play.html edit.* module-preload lists every module of the graph; when play.html belongs to another lane, fold the code into an existing module instead.
6. *The playtest harness compresses badly in small steps.* Five-minute skips gave ~1,600 Level XP/h against ~4,100/h for one long skip; quote real-time pace from a single measured run, never from summed skips.
## 2026-10-25 · lane/b-tutorial-cards (tutorial lane 1: 34 cards, the bar during combat, the whole loop, more heroes)
1. *"Never appeared" was a whole-bar Save.* Configure action restates every slot, so the kit's own 60% food slot came back STORED on any Save (a rune pick, a Challenge edit) and "Tell your hero when" finished unseen (reproduced on origin/main's files: kit bar restated -> into_the_thicket). A stored fact must be about what the slot now SAYS (an HP other than the kit's), never that it exists.
2. *Three-valued facts make "never a wall" structural.* Each fact answers true / false / null (not sent); `when` reads null as not met, `done` as met. A card that finishes on a read the shell cannot record is then passed by with no special case (the explicit gate was redundant, its mutant equivalent; the honest mutants flip the null).
3. *A card that cannot be stated truly is passed by.* Word builders return null when the slot, price or row they need is gone, and currentCard skips such a card: the bug-#2 class (a card naming a slot that is not there) closes in one place, with a mutant.
4. *The shell's "passed" replay constrains data order.* heldCard replays an AUTO card lying between the old and the new card, so reactive cards sit after the first-minute AUTO cards and 'unlock' left AUTO_KINDS (validate enforces it).
5. *A gate that waits must not skip.* A Level gate on a chain card makes the chain jump past it and come back; pace the chain by the player's own presses instead.
## 2026-10-25 · lane/a-tank-open-ground (Tyler + Andy: "the tank doesn't stand next to the wall. During an 8 box it ruins the whole point")
1. *Measure the box on the production grid, not the test mask.* Both runtimes build hunt-ground.js gridOfMap (materials only; props are walked through); the hunt-core fixtures compile the mask with props. The designed boxes' own pulls were already 8/8 there; the misses were a pull from a corridor mouth (Sewer slimes 5/8), from the pack area's edge (Cellar 7/8) and any engagement by a wall (146 probed: mean 5.06 of 8).
2. *A walkable neighbour is not a fillable slot.* Scoring tiles by walkable neighbours moved the tank onto worse boxes (Copper Face 7 -> 6, a drift to 4 on the mask grid). What predicts the fill is the slots ONE stretch of ground round the box can feed (a wall cutting the ring two away splits it; a pack walks in from one side): roles.js roomAt, terrain + leash only, so a strictly-better rule never steps back and forth.
3. *Use an existing claim before adding a persisted field.* The tank's chosen tile is his `spot` (the ranged claim, already persisted and cleared out of a fight); "spot = his own tile" doubles as "planted" and throttles the re-look with no new state.
4. *A test's data row must be the engine's module instance.* src/core imports src/data with ?v=; a test importing without it holds a different MONSTERS object, so raising its HP changed nothing (hunt-live load() ENGINE_MONSTERS).

## 2026-10-25 · lane/b-tutorial-rings (tutorial lane 2: shell facts, Got it, hooks, Services in the Shop, the clean return)
1. *A shared helper living in the wrong module turns every new import into a cycle.* glyphSvg sat in launcher.js and bits.js imported it, so the coach could not import the bag or upgrade code without bits -> launcher -> upgrade-line -> bits; moving the helper down (launcher re-exports it) removed the cycle with no importer touched.
2. *A ring that scrolls to its target hides the bug it was meant to prove.* The coach's reveal scrolled the Shop's confirmation into view, so "the confirmation sits under the list" escaped AW-31; measure the window's own behaviour in the same task as the press, before the coach can land.
3. *An auto-open that lives inside a widget dies with the widget.* The summary opened from the hunt bar's patch; once the bar left town with the hunt, nothing opened it, and the late open evicted another window. Move the follower to the shell (paint, tick and mount).
4. *A rule that rings the first row rings the wrong row.* "Decide once" rang Bones (the first This hunt row) for "Sell at the shop"; mark the rows the lesson means (coin-only, by Sell all loot's own rule) and ring those.
5. *Follow the ring to play the tutorial.* A headless driver that presses only the ringed control (Got it when offered) walked a new account from sign-up to Tamsin; every stall it hit was a real ring or card bug (read cards ringing Save, the − ring leaving at 55% of a 50% goal).

## 2026-10-25 · lane/a-switch-catchup (Andy #64/#65: match 0, "froze, then super sprinted, then jumped" toggling heroes)
1. *A peer the browser draws must carry every input the engine reads, as a number.* Spell versions/output by level (5a6e449b6, v0.2.42) read `h.skills`; a frozen peer had `{}` (level 1), so any party with a caster diverged at almost every commit (headless Warrens 4-party: 17/30 match on v0.2.42-45, 30/30 on v0.2.40). Frozen `lv` (levels of the skills its bar reads, never XP) and `shots` (blows by every item its attack lane can spend, carried and at the store's share) make the predicted world viewer-independent.
2. *Bisect by exported trees, one plain `git archive -o` per call.* The worktree hook refuses loops and computed tar targets; archive each commit in its own call, extract, run the same repro per tree.
3. *A free ammo rung never runs out.* Bronze Arrows (ammoPerShot 0) never reach the bar's next ammo; a fixture that must exercise "the bar's other arrows" and "the store's share" wears a depleting arrow.
4. *A delay switch is a teleport.* The unviewed timeline plays 19 s behind; seeding dropped it to 150 ms and every unit leapt to its newest step (8.4 tiles in one frame). Switching in goes to the live delay at once (the pushed pose shows) and holds windows until the start point eases forward.
5. *A pose places units with no kind.* A unit an older frame's pose placed and the newest no longer lists is held unnamed (T5 forgets after 34 s); at a live delay nothing of it is still to come, so the join forgets it (T11).

## 2026-10-25 · lane/b-widget-move-fold (Tyler: move and minimize the Hunt analyzer and the Tally; one scrollbar)
1. *Extend the contract that already holds the fields.* hudLayout stored anchor/dx/dy per size class since v1 ("drag is v1.1"); move is setPlace on the same three fields plus one boolean (`folded`), no new residue field. A widget opts in by markup ([data-hs-wdrag], [data-hs-wfold]), so the next one is two attributes.
2. *A moved widget is the player's own, like a floating window:* clamped on screen, stacked under nothing, out of every centred bar's row (the bar never slides for it, Tyler 10-22) and out of the camera inset. Store it from the NEAREST corner (placeFrom) so a resize keeps it there, and save the place whole (a later default never mixes into a partial diff).
3. *A residue change inside the 1.5 s debounce dies with a reload.* One-press HUD changes (a drop, a fold) are put at once (flushResidue); a slider keeps the debounce. The test waits for the put, never a sleep.
4. *Measure a title row before adding a control to it.* The fold wrapped "Hunt analyzer" to two lines at 290 px beside This hero / Party (16 -> 32 px); the switch moved under the clocks (the phone already seats it there).
5. *Headless Playwright hides scrollbars* (--hide-scrollbars): a scrollbar shot needs ignoreDefaultArgs, or before and after are the same picture.
6. *Mutation anchors from four suites pin shell.js lines verbatim* (tally-window, hunt-screen, window-camera, chat-social): add beside them, never reword them. A new client module is a play.html preload line (module-preload --write).

## 2026-10-25 lane/a-say-why (Tyler: "if I try to do something and cannot, tell me why")
1. *A greyed control with a reason only in title= is a silent no-op on a phone.* The item menu now prints a .hw-mi-why line under any off entry (actions.js item(act, label, on, extra, why)); new menu entries pass their reason as the 5th arg (lane/c-store-all plan choices still use title=).
2. *One sentence for client pre-check and server refusal:* intent-words.js skillShortWords (bench/gather above the skill) and floorWords (hr_hunt_enter activity_locked: band_min - refuse_under + 1, from refusal.js floor). town-work.js maps the engine activity_locked to level_too_low WITH the skill facts.
3. tests/say-why.mjs is the standing guard: SW-1 every intent call site in shell/app speaks or hands its answer up; SW-2 every rule-disabled control is listed in REASONS with words that must stay in its file. A new rule-disabled control is red until it says why on screen.
## 2026-10-25 lane/a-v0246-followups — learnings
1. *`account.viewed` is null while the FIRST character loads* (AccountSession._open sets it after load): an "on screen" test during the opening scan treats null as "this one", the account's own rule.
2. *A catalogue `dflt` null means "the engine decides at spawn"*: in town the view reads null. Read the server SQL before blaming a client lock.
3. *hunt-screen's stopAtFirst makes a mutant cost as deep as its rule sits*: put a new rule FIRST when the shard plan is full (HS-27 ~25 s vs ~190 s beside HS-8).
4. *Python text mode on Windows writes CRLF*: rewrite repo files with newline=''.
## 2026-10-25 lane/i-v0248 (integration) — learnings
1. *Never pipe a merge through `tail`*: the first conflict lines scrolled off and three files were committed with markers (caught by `git grep` for markers before the next merge; amended). Read the full `--diff-filter=U` list, then `git grep -n "^<<<<<<< "` before every merge commit.
2. *Conflicts across ?v= bumps are mostly noise*: when one side only bumped versions, take the other side and re-run the bump rewrite; union import lines per module (symbol-wise) so both sides' new names survive.
3. *An integration exposes guard drift neither lane saw*: say-why (written beside store-all) had REASONS for controls store-all had changed; fix the reasons on screen, not the REASONS list.

## 2026-10-25 lane/b-town-map (L1 real town) — learnings
1. *Trace a reference picture, don't eyeball it.* The blueprint PNG classified per 8 px (majority colour, dots ignored) gave every site's exact rect; the plan's own table had three overlaps (gate yard over P07/mill, the grate inside P06, store over barracks) that only the trace showed.
2. *A painted fill tiles its picture.* On a map bigger than the painting the lanes repeat; a 192 x 116 town is 6144 x 3712 px, past the 2048 atlas cap, so no single painted ground fits. Placeholder tones (ground: null) are honest until district art lands.
3. *A closed painted footprint is open inside* (only its edge blocks): anything placing bodies must use reachFrom, not the mask (the crowd harness first stood people inside the hearth).
4. *Stands behind a prop are hidden*: test every stand against the compile's OVER bits (two storage rows sat behind the counters).
5. *Time renders with a simulated clock*: a pane that is not fronted throttles requestAnimationFrame to 1-2 fps and the first frames bake chunks; a page-relative atlas path 404s from tools/qa unless the page sets `<base>`, and the numbers then time stub boxes (report `stubbed`).
6. *Every hall faces the camera (south)*: a building opens onto a square only from the square's north side. Check a plan's "across the square" pairs against the art's facing before laying lots; tall landmark art hides every tile it spans (no stands there).

## 2026-10-26 · lane/b-balance-sim (Tyler's 10-25 balance ruling: the real-engine simulator and today's baseline)
1. *A ground's spawn cap, not the hero, sets XP an hour.* As built every style at every Level from the floor to +5 earns within ~15-25% on a ground (Cellar 7-8k, Thicket 21-25k, Glade 56-85k): the respawn limit binds, so gear, skills and Level move kill speed and damage taken, not XP/h. Measure an upgrade where the hero is the limit (the full box), and plan hours per ground, not per Level.
2. *A hand-written kit drifts from the ladder.* play-ground's Ranger wore a bow a tier above its Level; build kits from GEAR_LADDERS + reqLv + reachableSources, and the simulator can only wear what a player can get (it found tier 4+ has no source at all).
3. *Paired dice make an A/B a measurement.* Secrets keyed by (seed, segment), never by cell, so "weapon one tier behind" and every what-if replay the same draws.
4. *The settle's cut costs a party, not a solo.* A four's 10 s cuts cost +40% an hour; 30 s cuts plus a per-window regeneration rate fitted to the engine's own end HP keep encounter dips within ~2-4 points of the per-swing truth (checked against 2 s cuts).
5. *Budget by measured cost per (ground, party size, density), and run the long jobs first.* A 15-minute probe under contention overstated an hour 3-7x (JIT + other lanes); the 643-job baseline took 1.6 h at 4 workers.
6. *"Nobody dies" is a sustain fact, not a damage fact.* x1.5 monster damage moved eating and gold, never deaths: food on one 2 s lane plus 6%/s regeneration out-heal everything while gold lasts. Find the term that can kill (a level gap on atk does, steeply) before tuning damage.
7. *A string built in a Python heredoc can turn '\n' into a real newline in JS source*: patch JS from a JS script (or String.fromCharCode(10)).
## 2026-10-27 · lane/b-level-curve (balance layer 1: the Level curve to Tyler's 10-25 pace)
1. *No single polynomial meets a hand-written pace table.* Tyler's hours (6 / 36 / 168 / 600 ... 23,520) have a log slope that dips between L100 and L500 and rises again; a sum of positive powers only ever steepens, so the best 4-term polynomial on any smooth rate missed by ~20%. Pace brackets (each a quadratic step in the Levels since its start, the step continuous across brackets) at 1 / 5 / 10 / 50 / 300 meet every target within ~4%, stay exact integers in JS and SQL, and let a later layer re-tune one bracket without moving the rest.
2. *Hours are linear in the curve's coefficients, so the fit is an LP.* Minimax relative error over the targets plus the early-Level constraints is a dozen-variable linear program (tools/balance-sim/lp.mjs): exact in milliseconds, where the old report grid-searched millions of polynomials.
3. *Fit what is measured; contract what is not.* Past the last ground (L50) no rate exists to measure; the curve can only be held to a declared one. LEVEL_PACE.contract is data, the guard checks it against the measured in-band ladder (C5), and it doubles as the brief for the next ground's XP.
4. *A measurement guard needs a freshness key.* The committed pace (tools/balance-sim/level-pace.json) carries the curve it was taken on and a fingerprint of what sets XP an hour (monster xp/hp/level/atk/def, the open grounds); either moving turns C1 red with the re-measure command, so the snapshot cannot silently rot.
5. *Dropping a row an old body reads is an ordering hazard.* With level_quartic / level_cubic / level_linear gone, the old hr_char_level's coalesce(null, 0) made every Level cost 0 XP and its walk-up loop never ends. One self-contained curve file (rows + both bodies + self-check) applies first; the forward catalogue that drops the rows refuses in its precondition until it has.
6. *A typed curve total in a test is a bug class.* Six tests pinned the old curve's totals (21,591 = L10, 321,000 = L21, 577,109 = L24 62%, 1,736 = L5); every one now asks src/core/xp.js.
7. *Time a whole career before budgeting one.* A 2-hour probe of Levels 1-7 ran at 0.9 s a hero-hour; a 170-hour career (deep in the Glade) took 60-90 min, forked or in-process, on a PC shared with other lanes, and a full-box career 134 min. Run the careers in parallel processes and start the costly bounds (full box, a party of four) first, or not at all.
## 2026-10-27 lane/b-inner-flame (Tyler 10-25: Inner Flame replaces Prayer; fuel the Great Hearth; named fuels colour the square)
1. *Rename a key in place, in ONE transaction, BEFORE the generated catalogues.* A catalogue full-replace that drops `prayer_regen_*` before the body reading them is restated leaves every vitals read null for the gap between two applies. The hand-written file renames the rows in place (skills, limits, perks, hosts, bench ids, every pointer) and restates the readers; the generated files after it are then no-ops on those rows.
2. *A hardcoded skill list is the bug class; read the catalogue.* hr_hunt_apply_member's death skills and hr_apply's away-span sum now read `hr_skills where cat = 'combat'`, so the next combat skill needs no body edit (its mutant goes red in DEATHXP-FLAME).
3. *A history file a generator still writes needs a frozen view, not an edit.* gen-companion-unlocks emits the APPLIED 2026-08-19 file; its emission maps inner_flame back to the cut's `prayer` (AT_CUT) while its drift guard reads today's names, and the live row is renamed by the forward migration.
4. *A recolour pair is a mask.* The art-director's *_verdigris twins differ from their base only on flame pixels; the other colours re-pour exactly those pixels (tools/world-art/hearth-flames.mjs), no generation.
5. *A full replay is cold for ~25 min on a loaded box when the manifest's prefix changes; `bootReplay({ upTo })` + exec'ing the new files whole is ~15 s.* Measure post-image md5s and the second apply that way, then let the real guard run once.
6. *A stub server is enough for review shots of a server-decided flow*: answer hr_town_view with the `me` the migration would place and the `hearth` it would carry; the real client walks, throws and recolours from those answers.
7. *A rename breaks every chain CUT before it.* Slice guards (activity-intent's 2026-08 chain, skills-from-storage's replay up to its own file) run today's edge and client on yesterday's catalogue; state the rename in one shim (tests/fixtures/inner-flame-slice-shim.sql) instead of reverting a key or widening the slice.
8. *A new drop family is a SLOT question, not just a rate.* The four-slots rule counted a family fuel as the spider's own product, so its "junk row lost" mutant escaped; the family list is data (hearth.js FAMILY_FUELS) and the guard reads it as the body's bones row (plus a mutant that plants bones beside it).
9. *A page.goto timeout with static requests PENDING is the box, not the page.* play.html loads in 0.4-0.9 s idle; with drop-tables and other lanes' --mutate runs the harness server answered nothing for 20 s. Log the pending URLs before calling it a regression.
## 2026-10-28 · lane/b-curve-smooth (new-player walk: five Levels in 15 min, then a 7x wall at Level 6)
1. *Smooth the minutes, not the XP.* Where the recommended ground's pay jumps (Cellar 7.7k -> Thicket 24k), the XP step must jump by the same factor for the minutes to stay smooth; a guard on XP ratios forbids exactly the shape the player needs. C6 bounds hours per Level at the reference rate.
2. *A fixed end and a fixed sum leave little room.* With Level 10's step held (all of Level 10 on unchanged) and Level 10 near 6 h, a geometric climb from 15 min must reach that step by Level 9; 1.5-1.8x is only reachable if the last step flattens. Do the arithmetic before promising a ratio band.
3. *A quadratic cannot follow a geometric climb.* Two-to-five-Level brackets fit 1.8x growth badly (the LP returned 20-40% misses); one-Level brackets make the early table explicit and exact, in the same model and the same SQL.
4. *A chunk is a delay.* A simulated career stays on its chunk's ground after a Level opens the next one; attributing a chunk's rate to every Level it spans blended the Cellar into the Thicket's first Level (15.8k). Attribute to the start Level; report the lag the chunk still adds.
5. *Keep the totals where they were when you can.* Landing Level 9's step so Level 10's total stays 137,918 means no live character from Level 10 up moves, and the death floor and every gate above read the same.
## 2026-10-29 · lane/a-pull-freeze (report #69: "long pauses after killing some pulls", Wickstead duo, v0.2.63)
1. *Read the bug report row before the lag tool.* bug_reports.state carries the client live stats (match/diverged/reseeds/starves, fps, stalls): #69 said starves 0, diverged 0, 165 fps, so neither the settle nor the browser had paused. The pause was the engine itself.
2. *A per-account "watched" flag lies for multi-hero accounts.* The rate bucket names the viewed slot (accrue:3); judged per user, the account viewing one party flagged its other party's 0-100 s tick sawtooth as FREEZING 82 s. tools/lib/hunt-lag.mjs watchedOf judges per hero now.
3. *The ledger is the settle timeline.* player_ledger accrue rows (meta.from/to/ms, kills) per slot show the cadence: viewed = 16-26 s windows ending at now; unviewed = 100 s tick windows. Two parties on one account never serialized (refusals 0).
4. *Every pack down was a dead end in travel().* With nothing alive the leader returned without a goal and stood on the pocket it had cleared until a respawn, then walked (Wickstead duo: up to 6 s still + 10 s walk after the bottom-right pull; the Cellar knight 18 s a lap). awaitPack walks it to the route pocket and waits just outside the spawn at dist + 2.
5. *A behaviour fix can turn a metric red that measured the bug.* LV-M counted enter-pull-fight-leave as a back-and-forth because idling between had broken the A-B-A pattern; the flip now needs no kill between the step out and back (its mutant still bites: 30 flips vs 13.8 allowed). LV-R's one-tile tamper healed on the walk; the tampered hero is rooted (speed 0).
6. *The scratchpad is shared by every lane of the session.* A generic log name (gf.txt) was overwritten by another lane's run; prefix scratch files with the lane.
7. *A behaviour change surfaces latent visual bugs in the timing it newly creates.* Waiting at the spawn means a pack is hit in the swing it respawns; combat-sim booked a newborn unit at its after-swing HP, so the timeline counted those blows twice (empty bars on standing monsters). Book a unit born mid-swing at its birth HP (the swing's own HP events taken back).
8. *A ground data change is three lanes of cost: the catalogue regen (lane C, kill bound order), the start-flow chain and the pace fingerprint.* respawnMs is in hr_hunt_grounds (the settle's kill bound: a longer respawn TIGHTENS it, so edge first) and in level-curve C1's fingerprint (a 2-3 h pace + ladder re-measure). Price both before proposing a respawn tweak.
9. *A re-fit needs a second re-measure.* level-curve C1 pins the curve the snapshot was written on and C3 reads the careers' own hours, which depend on the curve they climbed: --fit, edit LEVEL_CURVE, re-run plan pace into a FRESH --out (the pool resumes a dir's finished cells), then --write. Careers now run in 2-4 min, not 60-90.
## 2026-10-29 · lane/a-party-forfeit (#73 party forfeit, #59/#61 Challenge, #60 Coppercap capped at 3)
1. *Read the forfeit's code before designing who goes home.* All eight window_forfeit rows were value_over on the bear's drops (a world defect), pinned seat by seat by the isolation file's per-member count. The cause decides the cascade: a world code should end the instance at once; an own-state code should end only its seat.
2. *A party's instance is the party id, reused for every hunt.* Anything frozen 'once per instance' (hunt_instances.density, via a where-null trigger) is frozen per PARTY: #60 was a party playing its first pick forever. When an instance restarts, every per-hunt column must reset in the same UPDATE.
3. *The live table answers a two-week-old report.* hunt_instances.density = 3 on #60's own party id proved the cause in one read, after the engine played 3/6/8 correctly.
4. *An exit code piped through tail is tail's.* Redirect to a file, then echo $?.
## 2026-10-29 · lane/a-town-heal (designer: every hunt end sends the hero home at full HP and mana; Pellow 135/160 for four days)
1. *Follow the stored value to its one writer before deciding the lane.* player_state.hp is written by hr_apply from the settle's delta.hp, clamped to [0, derived max] with no floor; delta.hp is the engine member's HP (accrual.js). So the end HP is the engine's (combat-sim.js endMember): lane A plus an edge deploy, no DB body.
2. *Mana is never stored outside an instance*: heroOf passes no mana and hunt-spawn enters every hero at maxMana; the town reads mana as full (character-sections.js heroVitalsOf). "Full mana" needed no change, only a test.
3. *A hurt start makes an end-HP test deterministic.* Out of a fight a hero regains 6% of max a second, so one hurt mid-hunt is usually whole again before a Leave lands (the live horizon is 32 s and never before now()). Walk the hero in at 20/240 and end it within 6 s; the pre-fix mutant then fails every reason on both doors (78/93/105/49 of 240).
4. *Check every end path, not only the engine's.* Leave, kick and change are pending (leave_at / change_at) and end in the engine; the one DB-only close left is the forfeit (hr_hunt_forfeit_seat), which keeps the last landed HP: a lane C follow-up (hr_hunt_close writes the derived max).
5. *A fix can make a neighbouring waste universal.* The bag's Eat on a plain food in town now always heals 0 and still spends the food (eat.js keeps no full-HP gate, for a legacy reason the hunt_open refusal already covers). Flagged as a follow-up, not widened here.
## 2026-10-29 · lane/a-perf-basics (night lane: optimization, measured before -> after)
1. *Headless Chromium draws canvas in software (SwiftShader).* Its frame times are software-raster numbers: the town at 4x CPU is 25 fps there and 59 fps on the GPU (chrome-headless-shell + `--enable-gpu --use-angle=d3d11 --ignore-gpu-blocklist --enable-gpu-rasterization`; CDP SystemInfo 2d_canvas "enabled" proves it). Rank on the GPU run, report both.
2. *Chrome caches nothing from an origin with a certificate error,* and Playwright's page.route switches the HTTP cache off. A warm-load measure needs served overrides and a trusted cert (`--ignore-certificate-errors-spki-list`), or every "warm" load is cold.
3. *Never measure the tree you are editing.* An edit mid-set changed what the later runs loaded; snapshot the base (git archive) and run BEFORE and AFTER interleaved with one probe.
4. *toLocaleString builds a new Intl.NumberFormat per call*: 1.5% of a 4x hunt's main thread, a third of the party panel's display tick. One module-level formatter, same strings.
5. *A per-frame whole-map walk hides behind a near() test.* compose placed all 966 town objects and scanned 22,272 cells every frame to keep ~150; an index per (map, book, materials, T) culls by the drawn box with the same list (signature equal over 3,000 frames on 4 maps; W6 equivalence on 12 views).
6. *Every release changes ?v= on every sheet,* so a returning player's first Play after a release is cold: prefetch the first scene's sheets while the roster is read (the glyph atlas precedent), into the page's one held copy.
7. *hunt-screen's mutate shards are full* (each ~17.4 of 18 min): a new mutant there needs an 11th shard in smoke.yml. Prove a new HS rule red by hand on the baseline tree instead, and say so.
8. *Not fixed, designed:* the tab-return catch-up (live-engine fastForward, up to the ~16-swing look-ahead in one call inside visibilitychange: 213-259 ms at 4x, 28-53 ms at 1x) wants a resumable fastForward run <=4 swings a frame with one rebase at the end; the SQL settle wants one hr_hunt_limit / level read per settle (239 and 150 calls now).
9. *The numbers (before -> after, interleaved, same probe):* cold Play -> town frame 1,512 -> 262 ms with 3 s on the roster (1,543 -> 1,202 instant; 40 ms RTT, 20 Mbps, median of 3); town 4x GPU frame 9.0 -> 5.9 ms, tick 6.4 -> 4.0 ms; Coppercap 4-hero 4x GPU tick 11.2 -> 9.1 ms, long tasks 5 -> 1 per 40 s; heap over 30 min hunting +2.9 MB, flat after minute 20 (+0.06 MB/min), DOM 1,128 -> 1,128.
10. *observability.mjs on a loaded Windows box refuses the tail of the 341-module preload burst* (route.fetch ECONNREFUSED on src/world/*, the alphabetical tail): red on the BASE tree too (4 checks, then 1, around two greens) and on this branch with every source change reverted (6 checks): the code does not decide it. Harness load, not the product; GitHub (Linux) is the judge. A fix would give route.fetch a keep-alive agent or the server a bigger backlog.
## 2026-11-03 · lane/c-risk-ladder (Tyler: harder ground, more XP, real risk, never blocked)
1. *Before removing a block, measure what it stops.* A Level 1 behind three Level 37s took no blow and earned 190k XP/h, and the block already let a Level 18 do it. The fix belonged in the share (xp-share.js), read per kill like the class factor: a party that pushes together is untouched because the rule asks for under the floor AND far under the top.
2. *A gap on atk is both accuracy and blow, so its effect is steep.* 50 to 150 to 200 per Level moved the Glade's average hero from safe to 13 min at 6 under, with the built hero still holding. Sim k values by editing the one data row into a fresh --out (workers load at start): a full 120-cell plan took about 3 min at 4 workers.
3. *A proportional gap can't frighten a ground whose blows are small.* Thicket and Wickstead stay soft under their floor at any k that keeps the Glade playable. Say so rather than bend the first hour.
4. *The same dice prove "in range unchanged".* 36 in-range cells on today's data and the final data compared digit for digit: cheaper and stronger than a tolerance.
5. *Dropping a catalogue limit is an order trap.* The old gate read a missing below_range_refuse as a hard floor at band[0], so the gate body applies first, the catalogue second. Old edge on the new catalogue is safe: no world shape moved.
## 2026-11-04 · lane/c-no-level-penalty (Tyler: "They are just simply harder ... not a penalty driven system")
1. *I built a penalty because the ruling said "danger must bite", and tuned it until a table looked right. The designer's question was what the fight does by itself.* Before adding a term to make a number land, ask whether the number is the mechanic. Measure what the game does with the term gone first.
2. *Prove a removal with its opposite.* A guard that tested the multiplier dies with it; what stays is "same stats, same dice, same blow at any Level", with planted terms on the blow and on the to-hit roll.
3. *Read the cell, not its summary, before writing a bar.* Glade L6 in the practice set is "dies in 16 min" over two seeds and no death at all on seed 0: a hero who survives the first hour levels out of it. A bar on one seed needs a cell that dies on that seed.
4. *A mutant caught for the wrong reason is a red clean arm.* The verbose list showed a share mutant caught by a line about the practice set: that line fails with no mutant at all. Read why it was caught.
5. *Look for what favors the low hero too.* The armor curve (value / (value + k x Level), capped at 60%) gives a Level 1 more from bronze than a Level 16, which is why danger is so flat under a floor. No gap sweep finds it, because it never reads the ground.
## 2026-11-04 · lane/c-armor-truth (armor reads the attacker, not the hero)
1. *Read the floor guard before the table.* A pooled table showed Warrens x1.25 at +1,774%; `drop-tables` read the tank's own seat at -47%, because costs are personal and pooling hides who pays. The same table showed the Glade floor at +320%; the guard's helm-and-body reference group read +19%.
2. *A curve moved to a new reader needs its constant moved too.* Floors meet monsters above their Level, so "in range barely moves" was false at the old k. Fit k on the guard, then re-read the pushing numbers.
3. *One seed at the bar is a coin.* The crossbow Ranger's reading wandered 20-28% across small k changes with no causal link (dodge k changed nothing). Measure six seeds before calling a move real, and say the bar is sitting on dice.
4. *To compare two rules, export the base tree (git archive) and run the guard there.* It needed assets/world too. Toggling data in the worktree is safe only with nothing else running that loads it.
## 2026-11-04 · lane/c-hero-sinks (setup slots, then titles: two of Tyler's nine gold sinks)
1. *Ask the chain who writes, not the brief which verbs.* A replayed `prosrc` search found five bodies that can open a setup number, among them a copy to another hero and a verb no client calls. Either one left unchecked is a free slot, because a bar on a number makes it "not new". The list became a standing arm (SS-WRITERS), so the sixth writer can't slip in.
2. *"New" is a two-table question.* A setup is a row in player_hunt_presets, its bar a row in player_action_sets, and a hero can hold either alone. Ask both before refusing, or a kept setup gets blocked; and copy must read them BEFORE its delete.
3. *Read every number from the row, including in the tests.* Tyler may say 3 free with one row. SS-FLIP moves the row and watches all of it follow; that arm is what catches a hardcoded free, and it is why the tests never name a price.
4. *A reason that shares the answer line disappears for 30 s.* "Saved Setup 2." hid "You need 4,500 gp more." beside a greyed button. The play script found it, not a guard. The reason now has its own line, and a mutant holds it there.
5. *The local world can earn it for real.* 18 skips of 30 min took about 40 s on a loaded PC: 2,585 rats, 6,790 gp, no fixture needed. Try the real path before writing the shortcut; the script's FIXTURE branches never ran.
6. *One refused command in a parallel batch leaves the rest running on the old file.* A hook refused my cleanup script while the next step in the batch replayed the chain and looked green. The mutation proof's anchors caught it ("anchor not found once"). Read each result in a batch before building on it.
## 2026-11-05 · lane/c-armor-tiers (armor rungs, Levels 1-8, the crossbow floor, the Glade four)
1. *When the rule is a closed form, compute it.* Two sim hours on leather read -6% to +11% for one piece because dodge draws dice. The exact per-swing arithmetic through the engine's own functions needs no dice; use the settle only to check the arithmetic (plate whole sets within 3 points).
2. *A zero in a ladder can be fixed from either end.* Raising the upper rung pushed the next rung under the bar; lowering a hand-made outlier to its ladder value fixed it in one number.
3. *Twelve seeds settle what one guard seed can't.* The crossbow floor was +24 under both armor rules; the guard was reading a coin that happened to land.
4. *To say "no stats-only answer", list every stat you moved and what it did to the row that shares it.* The lone hero's floor bounds what the four can be charged.
## 2026-11-05 · lane/c-armor-tiers (the v0.2.90 red, the crossbow pin, the Level 1 bow)
1. *A rule that moves every bill needs every guard that reads a bill.* I ran `sewer` and `first-week-bands` on the armor rule; `forest-cave` read the same money from the other end and went red in the release. Grep the bars, not the file names.
2. *A coin roll's low end is the cheap lever.* The generated kill bound reads only the top roll, so raising the low end moves the mean with no catalogue apply. Check with `gen-hunt-sessions --check`.
3. *A scratch skip is not a tick.* A ten-minute `world.skip` pays coin only at the window's end, and a store use reads the purse mid-window; one-minute steps are closer. The real gold-out on a fresh hero is the 300 g gold floor, and the sim has no purse at all: only the page shows it.
7. *An escaped mutant is either a gap or dead code; read which.* "An answer hides why Save is off" escaped because no rule held the line with an answer showing: rule added. "A refused save loses the hero" escaped because the argument it removed did nothing: the argument went, not the rule.
## 2026-11-05 · lane/c-armor-tiers (the poacher rows, and the map the fixture plays)
1. *When the page disagrees with the sim, stop and find the difference before believing either.* The sim said bill +63%; the page said +9%. Four hypotheses died (settle window, options, kill mix, dice) before the two grid builders turned up. The sim's map has object footprints the server's does not.
2. *`opts.monsters` in the fixture does not reach a monster's speed*: pull-cycle imports the rows itself, so identical arms read as "no effect". Six identical lines is a broken arm, not a result. Plant the row in a tree copy.
3. *Check a single row before calling a pair right.* The Rook moved everything on the fixture; the Glade Poacher moved nothing on either map.
4. *A flat to-hit point is worth what the chance already is.* A guard point at a 9% chance to land is 22% of it. Rung bars in percent cannot be met by integer points there.
## 2026-11-05 · lane/c-armor-tiers (the sim plays the server's map)
1. *One builder, and test what the run played, not a helper.* The check reads the grid the fixture's `run` answers, so a bypass inside `run` goes red too.
2. *A number read off a wrong map is not a bar.* "3 deaths in a seed's hour" was a reading; the rule is "the unready hero dies". Say which is which when it moves.
## 2026-11-05 · lane/c-armor-tiers (guard off capes)
1. *Lowering a bar needs a mutant on that very line.* A catch by an earlier line proves nothing about the new one, so the mutant names the line it must fail on (`expect`).
2. *An existing hook beats a new one.* Tempering's last-step cut took a cape in one sum and one floor; the jewelry spec's Steady now needs one row field.
3. *To show a player-visible limit, ask the server where the hero stands, then shoot the page.* One read found the hero inside a tree.
## 2026-11-05 · lane/c-armor-tiers (the guard foods)
1. *Size a rewire by what the data row is named in.* A new buff type would have touched the hunt catalogue. Keeping the type and moving what it pays touched one generated file with two numbers.
2. *The scratchpad is shared with other lanes.* Another lane's `run-guards.mjs` replaced mine and ran my guard list as nonsense with exit 0. Name scratch tools for the lane and read the output, not the exit of the wrapper.
## 2026-11-05 · lane/a-kiter-resets (the holder's walk stays in its pack area)
1. *A filter on where a walk ends is not a filter on the walk.* Every retreat tile was inside the area and the A* to it was not: a blocked re-plan round the pack stepped one tile out, and that one tile healed the whole pack. Put the rule where every plan and step already asks (leashAllows), not on the caller.
2. *Re-measure a bug on the server's map before sizing it.* "XP down to 44%" (821 resets an hour, L60 mage) was the fixture's old map; on the engine's grid the same cell loses 5-6%. The fix cures both, and the report says which number is real.
3. *The same dice answer "normal play unchanged".* 42 of 58 cells digit for digit: every default pull at the Glade and the Warrens, every melee cell, the shield four. Only kiters at big pulls move.
4. *A red on your branch may not be yours: run it on the tree without your change before touching anything.* temper-play's blows-pay went red the moment the server's map met v0.2.91, same digits with and without this fix. It read a coin on a saturated cell (the mage out-clears the respawn), so the guard moved to where only the hero bounds it, with both mutants still caught.
## 2026-11-05 · lane/a-silent-triggers (a slot that waits says why)
1. *Play it before believing the green.* Eleven cases and sixteen mutants were green and every fixture bar was full. The real bar has empty slots, asking the engine about one threw every frame of a fight, and the bar stopped patching. The case came second.
2. *Ask the engine, don't restate it.* The words read `testSlot` on the prediction's own world (it writes nothing), so they can't drift from what the settle does, and no `src/core` moved.
3. *Not every wait is news.* Marking every unmet condition would have flagged every food slot at full health. A mark goes where the screen shows nothing else that explains it; the rest is words.
## 2026-11-05 · lane/c-caster-starter-bars (a new caster's first fights)
1. *Run the file, not the case.* The ruling's chain was played the way its case plays it and matched digit for digit; the next case in the same file, `glade-between`, was red on that very number. A partial read can only agree with itself.
2. *A window smaller than its noise is a dice roll.* The Sewer's rung has 17.5 g/h between two guards, and neighboring mana gates read 1,824 to 1,899.5 in no order. Lowering a gate doesn't tune that, it rerolls it. Say so in the row's comment and in the report, or the next reader believes 78 means something.
3. *A fixture that can't shop proves nothing about a bar that shops.* `solo-healer` ran a Healer with no store rows: it could never cast Greater Mend, and Tyler's P1 passed on staff blows. The fixture now carries what `hr_hunt_member_read` hands the settle.
4. *An offer's words are about the thing it names.* "Trains Magic" was true of every spell "A spell costs runes" had offered, until the axes got it and Rend trains Melee. A row reaching a card for the first time is a new input to its words.
## 2026-11-05 · lane/c-jewelry-sample (crafted jewelry, the sample)
1. *Ride the unit as numbers, like Tempering.* Follow-through and Surge are `followPm` / `surgePm` on the snapshot and the frozen peer row; Keen folds into critChance, which only basic blows read. hunt-live LV-JEWEL proves the browser predicts a party in Hallmarked rings, 15 of 15 commits.
2. *A roll is a second outcome everywhere the code assumed one.* `recipe.output` stays the piece; `recipeOutcomes` is the list, and every reader that meant "what can this make" moved to it (coherence, item lore, item authority, bag-full, the ticker, the end line). The ticker would have shown a guessed grade: J7's mutant shows it doing so.
3. *An exemption is a data rule, not a generator's skip.* `benchTaxed` (bench-tax.js) is read by gen-bench-tax and tests/bench-tax.mjs alike; the first cut skipped in the generator only, and T-RATES went red against the data's own fee.
4. *Play it to the end.* The listing failed four times for harness reasons (Escape opens Settings; the rebuilt chain ships the Weighhouse closed) before it listed at 60,000 g, above the old 26,000 g cap. Only play proved the ceiling.

## 2026-11-05 · lane/t-v097-reds (three reds on release/v0.2.97)
1. *A conservative "missing" is a blank screen, not a safe one.* missing() named every cast shadow's sheet "whatever its box says"; one new map object (the Weighhouse plaque, from the last-fetched sheet) sat just under a phone's first view, and the town opened blank until havora landed. Name a sheet by the box the shadow falls in (castBox), and key the mask on the sheet's arrival so an off-canvas stub never outlives it.
2. *A mutant whose bite needs the chain to lack something dies when the chain grows.* char-wipe's skip-if-absent mutant was caught only while some listed table had not landed; the guard now plants that absence itself (an unlanded one, else an unreferenced one dropped in the rolled-back transaction).
3. *A full sweep that cannot finish is a loop.* in-page-2 cancelled, so the nightly never proved it, so every run swept in full and cancelled. Each window-camera mutant ran all seven pages for one rule; scoping to the rule's pages took --mutate from 17.3 min (CI) to 7 min (local, loaded).
## 2026-11-05 · lane/a-polish-1105 (Weighhouse card at bench 30, Tempering's answer, purse-short buys)
1. *A sticky answer is a cover on a phone sheet.* At 844x390 "Your Iron armor is at rung 1." stood stuck to the sheet's foot over the note saying where the next salts come from. The answer goes where the question stood, in the flow; the rule reads every line under it after scrolling up, so a sticky line can't hide.
2. *The server's room is not the purse.* hr_town_works_view's max_gift ignores the purse, so the last button offered 25,000 gp to a 500 gp purse. Off-before-the-press reads the envelope's purse against the server's number and takes the smaller; with no purse stated the server judges.
3. *An escaped mutant was a dead path.* Scrolling the answer into view did nothing: the collapsing confirm already clamps the sheet to it. The code went, not the rule.
4. *A card after the chain can't reach a hero who never hunts.* The bench route fires for a hero past the chain; a crafter who never entered the Cellar still reads "Rats in the mill". Ordering is the designer's.
5. *Read the projection before promising a field.* The ended session (hr_hunt_view) carries the instance id, not its tier, and hunt_tier.playing is null once ended: the summary's tier needs one server field first.
6. *Apostrophes through a heredoc lose their backslash.* Two Python edits wrote `can't` into a single-quoted JS string; node --check caught it. Use Edit for quoted JS.
## 2026-11-06 · lane/t-v099-reds (eight reds on release/v0.2.99, every DB file already applied)
1. *A guard's domain is the server's, not the data file's.* core-curves compared hr_monster_level for every MONSTERS row; a called row has no hr_activities row by design (SETTLE-1c; an is_boss row would mint renown per called kill). The fix is the guard's expectation (0, a mutant both ways), not a catalogue that opens a door.
2. *A data rule one lane removes is a red in another lane's guard.* Jewelry rightly took the Signet off the Kobold's lucky row; lucky-finds (e) wants four a tier. A row that fits (an Iron Helm, a band item, off the roster) still costs a forward hunt-sessions catalogue and an edge deploy: every monster has a kill bound, and monsters.js is in the bundle.
3. *Re-pointing at "the newest catalogue" is a treadmill.* Three idempotency checks re-applied an old full replace over the chain end and were re-pointed by every lane since. Replaying up to the file under test (BD-AGAIN's rule) ends it; each now carries a mutant whose second apply moves a row.
4. *A spliced body has no file to plant in.* boss-call's anchored splices (no md5 pin) made hr_hunt_view and hr_hunt_apply_member text no file holds; party-flow and settle-hooks now plant those mutants in the live body, as alpha-server has since r-release-gate.
5. *bash -e hides the next red.* A red CI step skips its later commands (settle-hooks --mutate was red behind alpha-server's selftest): run every command of a red step, not only the one that printed.
## 2026-11-06 · lane/c-small-1106 (a muted Crier says why; an ended hunt keeps its tier)
1. *A raise is not a refusal, even when the client reads its word.* raisedCode already turned the row lock's HR000 'muted' into words, so the screen looked fine; the server still paid every gate, raised at the insert, rolled back and noted nothing. Refuse where the other refusals are, before the charge, and keep the lock as the second one.
2. *An instance is not a session.* A party's instance is the party's id and is re-frozen at its next start (hunt, tier, pull), so reading an ended session's tier off its instance names the NEXT hunt. Stamp the session as it ends (BEFORE UPDATE OF ended_at, WHEN ending): one trigger, every end path, no body restated.
3. *A display lookup on a residue value needs an own-property check.* The summary residue is the player's file; TIER_NAME['constructor'] is a function, and the card would have printed it.
## 2026-11-06 · lane/a-phantom-purse (Andy's 500k: another account's sign-in on this device)
1. *Prove the leading hypothesis on the real page before fixing it.* Same-page sign-out, sign-up, sign-in showed B's own 500 gp: boot builds a new AccountSession per login, and Check again reloads. The leak was a page whose account stayed while the auth's session became another account's (supabase-js tells every tab sharing the device store: its broadcast, its refresh tick, getSession's re-read). The local world showed it in one run: every call as B, B's hero on the strip, A's 580,340 gp in the bag.
2. *A raise-only value needs a fixed owner.* Keeping the newest wallet version was right; letting two wallets feed one AccountSession was the bug. Keying the purse by a client-held uid would compare the very belief that was wrong (the hero's uid was A while its answers were B's). The key that holds is the token: a login's link sends only that login's token (auth.tokensFor), and a switch reloads the page, which resets every in-memory cache at once.
3. *Windows python writes CRLF.* A text-mode rewrite turned three LF files into CRLF and a mutant's `\n` anchor stopped matching. Edit through node or the Edit tool.
## 2026-11-06 · lane/a-sign-out (Sign out sometimes lands on the character list)
1. *Measure the button before blaming the code.* Every Sign out press on the real page landed on sign-in with nothing stored. The list came from the press itself: on a desktop the strip's tools rode behind the hero tabs (flex 0 1 auto, no auto margin), so Sign out jumped 297 px in the 270 ms the other heroes took to open and moved with every tab's status text, with Characters as its left neighbour.
2. *A measured padding moves a pinned box too.* The strip clears the shell's icon row with an inline padding set on its next patch, so an "x stays the same" check raced the patch. The invariant that holds is relative: Sign out stands against the icon row.
3. *Read the requests after the press, not only the screen.* Closing the shown hero first re-showed the next one: one settle and one chat read per hero, sent after Sign out. Signing out now shows no one and ends the social side before the heroes.

## 2026-11-07 · lane/b-ground-formula-fix (the formula's six reds)
1. *Read the span before calling it a §6 bug.* LV-CLASS's 436 vs 420 was the prediction's look-ahead: a swing plays once its START is reached, so the browser stood one swing past the last commit, and the formula's Cellar put two kills in it. Same atMs, same 8 XP each on the next commit. The rule now sums the settled swings and holds the look-ahead to the next commit.
2. *A fixture that needs an event must not lean on the danger of a ground the formula can soften.* The Sewer became gentle (floor 8, the blow cap): its duo stopped dying, and at Levels 4-14 only 6 did, at 300 s (chaotic). LV-Q moved to a full ground (Glade, 18, pull 5), with the neighbours (17-20) dying too. A death inside the first commit is invisible to a harness that names heroes after it.
3. *Place a window off the data, not a clock.* LV-12's pause (typed 46-51 s) fell between kills; it now opens before the first two kills 4 s apart, read off the server's own kills, and counts deaths by their instant (the world snapshot misses a unit born and killed between two commits).
4. *Prove a re-pin is only the moved row.* X4's hash: the Slime's stat line put back to main's gives the old 439f106a / 9aabde49 exactly. Same draws, same kills.
5. *A frozen peer cannot level.* A Level 5 Melee pair at the Thicket diverges at 144 s: the peer's Melee 5->6 moves its acc/maxHit on the server, the browser holds its frozen row until the next start point. Known (LV-P privacy), not the formula's; avoid it in fixtures.
6. *A cap can eat a promise.* Cloth's ward (13) puts every regular Sewer blow (max 16-21) on the 40% keep floor, so a full Armor ladder takes 0% off them: temper-play reads 1.9%, under its 2% bar. Designer's call, not a test fix.
7. *Four settle arms leaned on how often a rat bites.* The formula's rats bite less and pay [1, 2]: SUPPLY-RULE's L9 hero never needed food at the (now gentle) Sewer (Kobold Toshers do), CARRY-IN's race went 60 s unhurt (run to +180 s as its first half does), PARTY-GRIEF's 50 g bone covered three meals so no window sold more than it looted (a bone is now one meal, read off the store row), and RUNE-SPEND's 30-basic bar was the fixture's respawn cap (now: more basics than runes held, one in the last respawn).
## 2026-11-07 · lane/b-tier-dials (one tier table for every ground; HP is a dial)
1. *Prove a refactor on the paths, not the function.* 168 runs (every ground x tier pick x party, the settle in windows, and the edge commits against the browser's prediction) digested on the base tree and on the lane: one digest, 7483d9a3. The first packs spawn inside newHuntWorld with no tier on the inst; an HP dial read only by respawns would have passed every per-swing check.
2. *A default of 1000 is a silent rename.* The dial reader reads a missing dial as the row, so every balance-sim what-if still writing `powerPm` would have played Normal's blows with no error. The worker now refuses a tier row naming a field the engine doesn't read.
3. *A words test on balance numbers goes red on every balance lane.* AW-25 typed 4 and 50% and went red the day tier-risk moved the Glade; it now sets fixed rows on the very instance the page reads (the build's ?v=), so only a wording change can turn it.
4. *A stated bound beats a guessed one, and model it on the term that pays.* The server bounds kill XP by K x a Normal kill (HP x per-HP XP + the kill's XP), so the generator refuses HP or XP dials past K. Damage isn't in that term: it moves Defense XP, bounded by its own worst case (16 foes a swing x K), so the table's 4000 cap already fits inside. My first cut also capped damage at K and would have refused the formula's own Wickstead 3351.
5. *Never loosen a ruled guard to fit new numbers.* I swapped the 11-05 "+25% XP at most" cap for the sheet's rule to fit x1.4. The Coordinator reverted it, and the ladder red I had flagged came from that same x1.4. The guard was right and the numbers moved.
6. *A balance lane's rows are inputs to every fixture that typed a number.* Formula-2's rows put the foreman's to-hit on its cap (a damage.mjs mutant escaped) and took the Rat King from 75 to 37 (HS-23). Read those numbers from the data, and keep fixtures off a stat's caps.
8. *A deadly case is built, not borrowed.* LV-Q now lifts the Sewer rows on the engine's own instance until a blow is a sixth of the tank's max HP (member.js, monsterMaxHit), put back after; the death no longer depends on what a ground's rows happen to hit for. perf-budget's death scene has the same dependency and a worse one: its kill instant moves with the wall clock (start aligned to whole minutes), and between pulls a 1 HP tank regenerates to full on the gentle Sewer (230 s: dead at 370 s). Fixing it needs both the node engine and the served page to agree on the what-if.
9. *A runner with a 15 min cap is not a reason to start run-ci-local.* guards-for picks tests/run-ci-local.mjs; it runs the CI-only families in parallel and was cut at the cap (its perf family was green inside it, on a lucky instant).
## 2026-11-07 · lane/b-coverage-bot (a bot that plays every skill and ground and says where it sticks)
1. *A tool that imports src/data without the ?v= shares the engine's module instance.* On tools/qa/local-world.mjs the engine (hr-accrue/catalogue.js) imports src/data plain, as the tool does, so one Set or array is both. A plant made before openWorld reaches the engine; one made after is lost to its load-time indexes (goldOffers, offerRefusals). Read the paper map first, plant second, open the world third: the map keeps the door the plant closes.
2. *"Away" is wall-clock presence.* A party start marches in only members whose page polled in the last 75 s (hr_party_away reads social_presence.seen_at against now()). A bot that compresses time must poll as the open page does (hr_social_poll), or every start reads not_ready / away.
3. *A refusal body's lists are the finding.* The first not_ready read "{ok:false,error:not_ready}" because the journal kept scalars only; the `seats` list named the cause. Keep short JSON of a refusal's lists.
4. *A fighter's brain never sees the house.* 20 h, 33k gold, no Homestead: it needs ore and logs, and a hunter gathers only when stamina is out. "Fetch what a wanted build needs once the purse is there" is a sensible player's step, and the land's next tier (a deed) waits on it too.
5. *Follow the game's own advice where it has one, and read its signature.* The brain asks src/shell/hunt-list.js recommendedHunt, which takes a Level or a list of Levels; my first call sent {level} and the advice stayed on the Cellar for two hours.
## 2026-11-07 · lane/b-idle-toggle (Settings > Interface > Idle animations)
1. *A viewer's preference is the player's, not the hero's.* The brief said store it like combatText (per hero). The World draws every hero, and a per-hero pick is Andy's #75 class (a pick that shows only on the hero that made it). It is a player switch: one { on, at } pick into every open hero, the newest wins, the town zoom's and the recording switch's rule.
2. *The third copy is the time to extract.* The recording switch's newest-pick code moved to src/session/player-switch.js; recording and idle share it through one 'switch' bind store in Settings, not a store per switch. The town zoom keeps its own copy: its mutant anchors live in a browser test (window-camera).
3. *Clamp where every draw passes, not where frames are chosen.* Town units pass an age (compose clipFrame), the hunt view a frame (hunt-view idleFrame); compose's place() is the one point both reach, so stillIdle clamps there. An idle clip animated outside place() (an ambient loop) would not obey it: lane/b-hero-idles must draw NPC idles as units or placed objects with anim 'idle'.
4. *Count the right thing on a busy canvas.* In a fight, distinct frames per spot don't tell a breath from a spark or a death; a loop does (a frame drawn again at the same spot after another one). Two traps on the way: drawImage's 9-argument spot is a[4], a[5] after the image, not a[6], a[7] (that is the size, and every 48 px sprite was one "spot"); and the camera-centred hero walks at ONE screen spot, so its walk loops too. Read the loops by sheet: the unit atlases went from 5 breathing spots to 0, the hero's dyed sheet kept walking.
5. *New art is not a new animation until the renderer plays it.* After the hero-idles merge the crier and the smith had 4-frame idle clips and still stood as stills: they are map objects, and compose placed every object on its first frame. A unit sprite placed as an object now goes through place() with anim 'idle' on the state's clock (flagged once per map in the standing index), so the switch holds it with no second rule; a prop with a clip stays a still.
## 2026-11-07 · lane/b-text-home (one home for player text)
1. *A lint can only read the sentence it is shown.* "Needs a {rune} for each cast: you carry none." was a colon join for months: ' for each cast: ' was its own literal, so copy-lint never saw four words before the colon. The table showed it on the first run. A move is also an audit: waive what it uncovers for the wording review, never fix it inside the move.
2. *Prove a move by calling it, not by reading it.* Every export of a pure module, called with the same generated inputs on the base tree and on the lane (257,016 calls, byte for byte), plus a planted wording change that must differ; the windows read off the real page on both trees. A diff of 300 swapped literals is not a proof.
3. *A dynamic id from a bare surface ('hunts.' + x) marks every row of it used.* TH-4 went vacuous for the whole surface without a word; TH-3 now refuses a family prefix under three letters after the dot.
4. *An event handler's `(…, t)` shadows the reader.* Four windows named the clicked element `t`; t('farm.planting') would have called a button. TH-5 is the static half, the window tests the runtime half.
5. *Mutant anchors are text too.* Every moved sentence a mutant stood on is re-anchored on the call or the row in the same commit; the edit hook names each stale one at once.
## 2026-11-07 · lane/b-ground-pack (a new hunting ground as a pack that only adds)
1. *The pack's rows are a difference, never a second copy.* The additive file is what the whole generators emit with the pack folded in, minus the committed files; nothing about a ground's server shape is typed twice. The whole files leave out every pack their apply-order position doesn't fold (tools/pack/whole.mjs, a module load hook re-running the generator on the folded index), so adding a ground moves no whole file.
2. *Prove the path with content you already trust.* Every shipped ground, cloned under new ids as a pack, must write exactly its own rows renamed (GP-5), and six such packs applied to the replayed chain must equal the whole files folding them (GP-6). The first run caught the fixture, not the system: a ground's tier override lives on a shared table, so a clone without it wrote other tier rows.
3. *A fingerprint covers what was measured.* The pace fingerprint read every ground and the pick to the top band, so a ground past the content forced a 2-3 h re-measure. Careers stop at the ceiling: the grounds under it and the pick under it are the whole of what they played.
4. *The first PGlite template in a fresh worktree costs ~30 min under load.* Budget for it once before a fold proof; later boots restore it.
## 2026-11-08 · lane/b-area-engine (monster spells, area shapes, Chill, the five conditions, the resist seam)
1. *A registry row and its server mirror are one unit.* The five metrics and Chill moved the ⟦metrics⟧ block that conditions.mjs sql-rows pins, so the catalogue rows were staged in the lane (2027-03-22-area-conditions.sql) rather than left red for the server lane.
2. *A settle window ends at a swing boundary.* A cut lands inside a windup only when the windup outlasts the swing: the "cast not persisted" mutant escaped until the cuts went 1 ms after each cast start with a 2.4 s windup.
3. *A redundant check is a dead path.* slowPmOf's `left > 0` could never fail (tickStatuses drops a stack the sub-step it runs out); its mutant escaped, so the code went.
4. *Key a landing by its caster.* Two monsters landed in one instant and the both-paths check read eight hits on four heroes.
5. *A unit holds only its persisted fields.* makeUnit dropped a fixture's resistPm; unpersisted numbers (armour, resistPm, shieldWorn) ride the unit from syncUnit at every boundary, and a peer's from its frozen snap.
6. *Quotes in a `node -e` replacement break the file three edits later.* Test edits with apostrophes go through a script file or the Edit tool.
7. *One rule of a long harness, run alone.* hunt-live runs every rule per mutant; a scratch copy whose rules() holds only LV-SPELL proved the rule and its three mutants in minutes, and the full file stays the gate.
## 2026-11-08 · lane/b-area-data (the area spells' rows: 8 monster spells on 8 rows, 4 hero area abilities)
1. *Content turns a measurement into a lie.* Five tank-holding arms (hunt-live LV-T, LV-HOLD, LV-PULL; party-defense lone-tank-holds) counted every monster dmg/miss at a hero as a swing. A group spell strikes everyone by design, so the off-tank "took swings". A landing is keyed by its caster and the sub-step its spell_end closes (the caster swings in no sub-step of its windup), and those hits are filtered out.
2. *A harness that feeds a dead member resurrects it.* LV-PULL's "4 of 37 commits off the prediction" looked like a parity bug: the under-geared Fremulon died at 516 s, hunt-live's server() kept feeding him, and he came back as a new unit only the server had. Diff the decoded worlds at the first diverged commit before suspecting the engine.
3. *A guard sitting 0.26 points over its bar flips on any dice change.* weapon-rungs read +5.26% before; the spells add dice draws and it reads +4.2% (2 seeds) and +4.3% (6 fresh seeds). Measured on more seeds before calling it noise; it is not, so it went to CONFLICTS, not into the guard.
4. *A party heal's rule can be right and never fire.* Spring Tide's designed "2 allies under 60% and the fight is on" cast 0 times in half an hour at the Warrens' Deadly; with "the fight is on" alone it fires 58 an hour. The row works; whether the rule is too strict waits on the tiers settling.
5. *Every new ability needs a 32x32 bar tile* (pixel-icons ABILITY_ART). The design's art table lists only hit effects, so the bar tiles had no owner until flagged.
6. *This PC throttles a process ~22x after 3 s of CPU.* One balance cell per fresh process, many processes side by side (20 cores), a runner script in the scratchpad; a compound shell loop is refused by the worktree guard.
7. *A design measured on risk is not measured on money.* The rows held Normal at 0 deaths, yet cost enough food to break the money ladder (Glade floor 2,020 to 1,672 g/h, a lone tank at the Warrens at 45 billing 8x the food). Before calling a content batch done, play its grounds' economy guards with the content on and off; the with/without pair is what tells a real cost from rerolled dice (hunt-tiers dials was dice: no-spell seed 1 reads 0.720 too).
## 2026-11-07 · lane/b-idle-toggle (Settings > Interface > Idle animations)
1. *A viewer's preference is the player's, not the hero's.* The brief said store it like combatText (per hero). The World draws every hero, and a per-hero pick is Andy's #75 class (a pick that shows only on the hero that made it). It is a player switch: one { on, at } pick into every open hero, the newest wins, the town zoom's and the recording switch's rule.
2. *The third copy is the time to extract.* The recording switch's newest-pick code moved to src/session/player-switch.js; recording and idle share it through one 'switch' bind store in Settings, not a store per switch. The town zoom keeps its own copy: its mutant anchors live in a browser test (window-camera).
3. *Clamp where every draw passes, not where frames are chosen.* Town units pass an age (compose clipFrame), the hunt view a frame (hunt-view idleFrame); compose's place() is the one point both reach, so stillIdle clamps there. An idle clip animated outside place() (an ambient loop) would not obey it: lane/b-hero-idles must draw NPC idles as units or placed objects with anim 'idle'.
4. *Count the right thing on a busy canvas.* In a fight, distinct frames per spot don't tell a breath from a spark or a death; a loop does (a frame drawn again at the same spot after another one). Two traps on the way: drawImage's 9-argument spot is a[4], a[5] after the image, not a[6], a[7] (that is the size, and every 48 px sprite was one "spot"); and the camera-centred hero walks at ONE screen spot, so its walk loops too. Read the loops by sheet: the unit atlases went from 5 breathing spots to 0, the hero's dyed sheet kept walking.
5. *New art is not a new animation until the renderer plays it.* After the hero-idles merge the crier and the smith had 4-frame idle clips and still stood as stills: they are map objects, and compose placed every object on its first frame. A unit sprite placed as an object now goes through place() with anim 'idle' on the state's clock (flagged once per map in the standing index), so the switch holds it with no second rule; a prop with a clip stays a still.
## 2026-11-08 · lane/b-area-client (danger marks, the Effects sliders, the area abilities' words)
1. *A reload skips the start of what is still running.* The live view's restart plays only what lies after its instant (deaths excepted), so a cast begun before a reload or a tab's pause never reached the screen. The cure is the server's world, not a client clock: the start point's persisted `cast` becomes its `spell` event (live-engine.js castsOf/openCasts), and a catch-up carries the casts open at its instant (forward's `spells`). LV-36 proves both doors, each mutant caught.
2. *Build on the pattern the brief names, even when it is on another lane.* player-switch.js lived only on lane/b-idle-toggle; this branch merged it (its ?v= conflicts only, normalized by bump-version) rather than write a second switch. So this lane ships with or after v0.2.110.
3. *A scene's `read` is anyone's.* A test builds its own read with none of the new fields; `read.fx.marks` threw there. Every new read field is optional at its use.
4. *Shoot the look before calling it intentional.* The first mark was a flat wash with a box round the caster (the ring's own hole). A world-anchored hazard hatch and filling a one-tile hole made it read as danger ground. tools/qa/spell-marks.html draws it with the real renderer for the visual gate until a live caster can be played.
5. *A rejoin's join waits on the harness's cadence.* LV-36's switch-back arm judged no frame until `clears` and a short latency matched LV-27's own options: read a harness's existing arm before writing a new one.
## 2026-11-10 · lane/b-area-set (area spells on one difficulty: three merges, the server half, one switch)
1. *A digest of an encoding is not a digest of the fight.* Two new persisted unit fields moved every stored world's bytes, so the raw digests could never match. What held: each tree decodes its own world and hashes the base tree's field list, and a new field that is not blank is hashed too. 342a5481 on one difficulty, with the engine merged, with the data's spells cleared and with the switch off; with the spells on only the four grounds with casters move.
2. *An import union needs the base.* Uniting two import lists re-added three names the shipped side had deleted (ammoPerShot, familyCount, storeWords). Read the merge base to tell "theirs added" from "ours removed".
3. *A bound's assumption is a row.* The settle's Defense term prices a block every swing interval; a spell's landing is a plain blow a windup. The line (least windup x block multiple >= swing interval) is now a limit the catalogue's self-check executes and the generator refuses, and the engine case shows which rule holds it: a caster that swings through its windups pays 27.2 against the bound's 24.8.
4. *Read every table before and after.* "Only the area rows differ" was a text diff of two generated files until the test read all the tables, constraints and bodies round the apply. It found the shape's own journal (hunt_world_shape_move), which no file diff shows, and the deploy rule behind it: a server on the old shape answers world_shape_pending and forfeits nothing.
5. *The harness someone built is the shortest test.* tools/settle-cost.mjs already had both doors on real grounds. Two seams (gear per seat, beforeEnter) made a four with area abilities a thirty-line fixture, and the session tally (dealt by ability, taken by element) is the proof on stored rows.
6. *A switch is clean only if the suite reads the same both ways.* Tests whose subject is the spells turn the row on for themselves; the balance guards read it as shipped. Run the reds with it on and off before calling it a switch, and ship it off while a ruled guard is red with it on.
7. *New words go to the text home in the merge.* The client lane's literals predate the text home; TH-1 and TH-5 named each one (two log lines, a local `t` beside the reader), and a dynamic id needs its family prefix as a literal or TH-4 reads its rows as unused.
8. *A copy of the tree is not the tree.* A scratch copy with the spell lists cleared went red on a missing icon folder and a missing module. The same question asked of the real tree with one row flipped answered in one run.
9. *Turning content on is a fixture change (round 2).* The designer's switch and stagger moved three guards that never read a spell: a one-coin-short hero met Muck Fling before its first coin (it plays with no monster casting now), a rule that pauses at fixed instants lost its windup (it plays with no stagger), a one-seed loot ratio crossed its bar at 1.154 (it reads four seeds, with a mutant for its bite). Name a fixture's subject and take the rest out of its dice.
10. *Two lanes can move one number apart.* The hatchets' tier 4 strength: 21 for its own rung (Phase 0), 18 to stay above a re-tuned tier 3 (tuning). Take the value that holds both reasons, let the ruled guard judge it, and tell both owners in CONFLICTS.
11. *Unite imports three-way.* The second round's union read the merge base (git's stage 1), so a name one side deleted stayed deleted: 22 files, no stray import.
12. *A scratch folder is shared.* Another lane overwrote run-list.mjs in the shared scratchpad mid-run. Name scratch files for the lane.
13. *Turning a switch on re-rolls every fixture that fights a caster, and the guard mapping does not see them.* guards-for and the gate pick a test when its source NAMES a changed file, so a test that reaches monster-spells.js only through the engine was not listed. With casts on, boss-call-db's "a death" ended `died` twice (one cast, one instant), and it was found only by grepping tests for the engine and the hunt fixtures and running each plain. Do that sweep the day a switch flips, before the proofs.
14. *The app's cap is per process, so width is the only speed here, and it is the PC's cost.* One process gets about 6% of a core (a 12 s test took 27 minutes). Seven at a time finished 20 tests in the time three streams finished 9, and put the machine at 100% with the other lanes. Ask the Coordinator for the width before fanning out. `mutant-gate --explain --base origin/main` lists the proofs GitHub will run (156 of 318 for this diff): run the ones that fight, name the rest.
## 2026-11-10 · lane/b-return-weight (a reload reads each hero once; the boot seam was tried and taken out, item 11)
1. *The suggested one-liner was an existing mutant.* The baseline note said "let :511 skip the re-read for an idle hero". tests/session-core.mjs already planted exactly that edit and ASK-3 caught it: a party invite moves no version (2027-02-11-party-nudge.sql), so in town "same version" is not "nothing changed". The fix that holds is narrower: no second read when the server gave the whole copy under 3 s before the ask left (the join after the roster's read). Read the guard's mutant list before taking a fix from a measurement note.
2. *Fetched is not waited on.* play.html has preloaded every module since 10-23 (tests/module-preload.mjs), so an import() changes no request count. What it changes is what the entry waits on: its static graph. Count that (399 before, 273 after), and say the request count did not move.
3. *A seam pays only if the preload order follows it.* Sorted by name, the last module the entry waits on landed 46 ms before the last of all 442 scripts (src/world/* sorts last, and five of them are first-screen), so the seam alone bought nothing. Listed first-screen-first, and measured back to back on a quiet machine, the first read left 12% sooner on localhost (281 to 246 ms) and 30% sooner at 60 ms and 40 Mbit (6.02 to 4.19 s). MP-6 keeps the order.
4. *One edge beat twenty-six.* Lazy windows needed the shell's synchronous paint to go async, with 54 tests mounting or driving it, for 64 modules. boot.js to world-pane.js is one edge at a point that already awaited, holds 126, and leaves no window that can open before its module: the pane is awaited before the shell mounts.
5. *A one-origin test server queues the API behind the scripts.* On the local world under CDP throttling the roster's read left 2.2 s sooner and still came back with the last script: HTTP/1.1, six connections, files and API on one origin. Production has two. Report which number is the machine's.
6. *Resource Timing keeps 250 entries.* 442 scripts filled the buffer and every hr_load entry was dropped without a word; setResourceTimingBufferSize in the init script before reading API times off it.
7. *An import() moves WHEN a module runs, and a module that registers as it runs is then late.* src/shell/windows/hunt-summary.js calls observeSessions(attach) when it is evaluated. Behind the seam a reload opened its hero first, the recorder never heard that session, and the "Last hunt" bar stood back up in town (tests/death-popup.mjs DP-4, red in this lane's own touched run, not in the unit tests). Before moving a graph behind import(), list its column-0 statements that are not declarations (here 67 in 163 modules, one a registration). The fix restores the order for all of them at once: play() waits on the modules, then opens the hero.
8. *A probe is an anchor no anchor guard reads.* tests/perf-budget.mjs plants its envelope probe on `_take(body, why) {`; a third argument was a harness exit 2 that tests/mutant-anchors.mjs could not see (33 lists it does not parse). Grep tests/ and tools/ for every removed line before the commit, in the escaped form a test stores it in.
9. *Measure A and B back to back, or not at all.* With three other lanes running, "before" read 1330 ms to the HUD and "after" 950, and I wrote -29% in a commit message. On a quiet machine an hour later, main and the lane one after the other read 474 and 467: the first read leaves sooner, the hero does not arrive sooner. The game screen still needs all 442 scripts; the seam only moves what waits on what. What would move the hero: fewer scripts needed for the game screen (windows behind their own import(), which needs the shell's paint to wait for one), the roster's second round trip, and the service worker below.
10. *A done lane can sit unmerged.* lane/b-return-load (11-04, LANE DONE, a service worker that keeps the ?v= files: a return asks for 6 files, not 395) is on no board and not on main. It is the larger fix for a return, and it stacks with this one. Grep the branch list for the problem's name before starting.
11. *Ship what the HUD measures, not what the first read measures.* The seam (items 2-4, 7) made the first read 75 ms sooner and the HUD 103 ms later on the old PC, so it came out (Coordinator 11-10) and is not on main. The one-read fix alone, measured on the new PC: hr_load per reload of an idle hero 2 -> 1, and first read and HUD equal to main within noise (two batches of 5, arms alternated in one world: HUD 376/376 and 385/374 ms). The second read came after the HUD, so a player does not see it; the server does.
12. *A long-lived test tab drifts.* Ten reloads in one Playwright tab read 1.3 s rising to 4.3 s to the first read (the page's scripts and the world's hr_load both slowed run after run, in the one Node process that hosts both), so whichever arm ran last "lost". A fresh context per run (sign in, Play, one measured reload) read a flat 242-298 ms. Alternate the arms AND start each run in a fresh tab.
## 2026-11-09 · lane/b-monster-facts (a monster's page, the wiki's first)
1. *A fact is the engine's function called on the row, never the row's field.* A row says hp 21; a lone hero meets 11, because every open ground scales HP, XP, coin and each drop chance by the party's share (hunt-grounds.js packHpFor, yieldPermille). The page calls those, and the roller's own ends for a blow (rollAttack with a lowest and a highest die), so a dial that moves in data moves the page with no edit.
2. *The test does the arithmetic again, from the raw row.* tests/monster-facts.mjs never imports the model for its expected values: a shared helper would agree with itself. Nine mutants, one per fact a player would act on.
3. *Found while reading: the Hunts page's odds leave out the monster's own dropBonus* (hunt-ground-facts.js rowChance against hunt-rewards.js payKill's dropMult): the Slime's three drops read 13% low there. Not fixed here (lane/b-one-difficulty owns the Hunts page this week). And `weaponResist` has no engine reader, so the page claims no weapon resistance.
4. *A link is the smallest hook.* The Hunts window got one attribute (goto.js gotoAttr) and a button for the name; the shell's one link door did the rest, phone sheet and Enter key included.
5. *This PC loads play.html in about 8 s under the app's CPU cap.* A page test with the house's 6 s ceilings fails on goto before any rule runs (honor-window, unchanged, did). The new test's ceilings are generous; a green run never waits on them.
## 2026-11-10 · lane/b-live-events-client (the live events in the game, hidden behind the server's switches)
1. *The switch is the section.* hr_live_events_view answers null while every event switch (event_xp_bonus, event_open_halls) is off for the account, so the client keeps no flag of its own: every reader (src/shell/live-events-view.js) answers nothing on null and the plate's whole box goes. LW-OFF proves a null section and an absent key.
2. *A window ends on the server's clock, not on the next envelope.* The section moves only with an answer; the plate, the Hunts lines and Call out read `starts`/`ends` against CharacterSession.serverNow on every display tick. The quote is the one number that must be asked again: the fee events on now are part of the Call out quote's key (feeKey), so a "for free" press never outlives Open Halls.
3. *Words a dial can make false are gated on the dial.* "for free" shows only when the server's fee dial is 0 (a 500 dial shows the quote's price and no event line), and the XP event's tooltip says what the server's rule keeps the same (coin, drops, skill XP), checked against 2027-03-22-live-events.sql.
4. *0 is a price.* quoteOf and callOut refused a price under 1, so a free call read as "no quote" and the press stayed off (the P2). On the real local world the free call journals boss_call:rat_king:0 with fee_pm 0 and event open_halls, gold unmoved.
5. *A new module is a play.html preload line* (tests/module-preload.mjs --write). The base branch had also left out src/session/hunt-ask.js there.
## 2026-11-10 · lane/c-brook-bear (the Brook Bear stands in Vine Hollow as built; the designer's ruling 3, option (b))
1. *Run the generator's --check before writing the migration the brief asks for.* The brief assumed the world shape moved and asked for a 2027-04-07 hunt-sessions catalogue. `gen-hunt-sessions --check` stayed green after the data change: a spawn row is a per-monster COUNT over a pocket's whole pack, and the bear and a crow only traded places in it. A re-issued 2,174-line file that moves nothing is churn Tyler has to apply. The edge carries the bear alone.
2. *A pace re-measure finds every drift since the last one, not only yours.* C1 forced plans pace + ladder; C5 then read -13.4% at Level 300. Attribution by re-fitting the ladder with one point moved at a time: the bear alone -3.0%, the Warrens' +8.7% (other lanes since 11-09, invisible to C1's fingerprint, which reads monster rows and grounds, not engine or gear) -10.3%. The contract re-pin and the --fit-past brackets are the lane's one forward file; Levels 1-51 cost what they did.
3. *A guard that reads one seed can sit on the bar.* drop-tables' Glade profit-floor reads +10.2% against +10% on its fixed seed; six seeds mean +9.3% (one a loss). Green is not "in band". Logged to CONFLICTS for the designer, not tuned here.
4. *When a contract change empties a code path, plant the old world to keep it bitten.* No open ground has a creature only a bigger pull brings any more, so house-pelts' "only comes to a party" words and settle-drop-bounds' spawn-row mutant run on a planted tree with the bear back in the fill rows; the live tree is judged on the new contract (the page says nothing, the tip names the Glade).
5. *Scale a party row as a whole when the lone side moves, and drop it when the ruling moves under you.* The bear lifts the median lone hero 3-5%; x1.04 on the Glade's whole row kept every party where it stood (party-class-xp-line --mixed: the four 1.265 against the same heroes, said +25). Mid-lane Tyler retired the party pull (11-11) and the Coordinator asked for no cell re-tune until the designer reads the table, so the x1.04 came back out: a measurement on half-tuned cells helps nobody.
6. *A ruling that retires a field retires its readers.* partyPull had a data row on four grounds, a reader in the engine (densityFor), one in the Hunts window (tierPull), a term in the server catalogue's bound and six tests' pins. Removing the rows alone would leave a road back; validate now refuses the field, and each pin is re-aimed at the ruling with a mutant that brings a piece of the old rule back.
## 2026-11-10 · lane/a-strip-all-heroes (the strip lists every hero; one press plays one not open here)
1. *A class is a contract.* Ten page tests and the coach's rings read `.char-tab[data-slot=N]` as "hero N is OPEN" (wait for it, click it to switch, ring it for Invite). A not-open hero is a `.char-unopened` with its own action (`open-hero`), so none of them changed meaning.
2. *Boot opens in two steps, and a roster-built list sees the gap.* play() opens the shown hero, mounts the strip and the pane, and only then opens the others; a strip listing "roster minus open" showed Play on heroes about to open for the whole pane mount. boot.js holds those slots off (`soon`) until openOthers has tried them, and B-9 watches every paint of a reload for it.
3. *1280 px leaves the strip about 280 px.* The launcher row takes ~730. Four tabs share it whatever their kind, so the not-open tab dropped its role glyph (28 px) and Play leads the second line: the name survives, the status is what gets cut. Measured on the local world: art/review/strip-all-heroes (1280, 1920, 922x423).
4. *A fixed line inside a phone strip is held by the strip.* The phone strip is a size container (layout containment makes it the containing block for fixed children), so the line goes on the body, as off-why's bubble does.
5. *No hero can be closed in the game.* So the cap line says "sign out and pick {name} first", the one way that is true today (play() opens the picked hero first). A Close on a tab is the real fix: designer's call, not built here. The cap is reachable only with a fifth hero bought before the cap fell, or a lower server limit.
## 2026-11-10 · lane/a-hunt-clips (the animation hook; the reviewed swings, flinches and falls imported)
1. *A swing's blow frame belongs ON the blow's instant, so its wind-up must start before the event plays.* The live view delivers an event ~150 ms ahead at best; the hook reads the timeline's queue (timeline.js T15 `upcoming`) instead of keeping its own copy, so a rebase that drops the blow drops its wind-up too, and the strike frames only ever show after the event has played.
2. *pickFacing is a draw fallback, not a rule for one-shots.* It ends at 's' and the first facing, so a north-facing rat would have flinched in its south clip. One-shots resolve their facing first (facing.js clipFacing, bounded reach) and hand compose an exact facing.
3. *Register a raw clip on the SHIPPED still, never on the canvas centre.* The hunt-sim rat sits 4 px right of its PixelLab rotation (and clips its own E nose at the frame edge); the bat 8 px up. Mask registration put every one of 38 sprites' 600-odd facings on its still; a `material: native` body's ramps and lift are read back out of its notes.
4. *A fall that hops can break [feet] and [below-anchor] at once* (the spider's SE frame 1: legs splayed below the foot row, body 6 up). No whole-pixel seat meets both: the frame is dropped from the lay and the note says so.
5. *Atlases are the budget now:* forest 1988 and glade 1972 of 2048 after the falls; the heroes' approved swings and falls (576 frames) need a set split before they can land.

## 2026-11-11 · lane/a-max-hit (a monster's biggest hit reads "Max Hit", Tyler 11-11)
1. *Tyler's quote came from the wiki mocks, not the game.* "Its Level, for your armor" is a row only in lane/d-wiki-mocks (screens/desk-monster*.html, phone-monster*.html, wiki-pages.html: "One hit, up to" and "Its Level, for your armor" per tier). The game had "One hit: 1 to N, before your armor" on the monster page and "The X can hit for N" in the heal warning; both now say Max Hit. The wiki build must use Max Hit and drop the Level-for-armor row.
2. *A label pinned by a literal, not by t().* tests/monster-facts.mjs types the expected label 'Max Hit'; a test that computes the expected through the same text row agrees with any rewording. One new mutant (the row back to 'One hit') proves it bites.
3. *The model lost a fake die.* monster-facts.js no longer rolls rollAttack with a lowest and a highest die to read a floor of 1 and a ceiling that IS monsterMaxHit; it hands `maxHit: top`, the engine's own number.

## 2026-11-11 · lane/r-engine-profile (the one engine, profiled: -25% a party settle, byte-identical)
1. *Pin the output before touching the code.* tests/hunt-core/engine-parity.mjs hashes world, timeline and tally per settle on 4 scenarios; the pin was committed on the unoptimized engine (d86e0ac4f) before the first edit, so every later change is judged against the engine as it was, not as it became.
2. *A mutant that changes one damage roll can change nothing.* "+1 on the 400th roll" was not caught: that blow killed, and hurt() caps the dmg at the HP left. The mutant that bites picks a monster with well over twice the blow's HP left and adds 5 (past every floor). An uncaught mutant is first a question about the mutant.
3. *A conservative fast path has mostly equivalent mutants.* sealedOff (A*'s goal-side proof) only ever proves "no way"; flooding MORE (cutting corners, ignoring a blocker) only proves less, so those mutants are slower, not wrong. The mutants that bite make it flood LESS (straight moves only) or take "too big to tell" for "sealed".
4. *Two engine copies in one process skew each other.* An in-process A/B read a lone Thicket tank +10%; one process a side read -9%. engine-profile --base runs each side in its own process, alternating, and reads thread CPU round the whole run (Windows updates it every 16 ms: never round one settle).
5. *The cost was the floods, not the plans.* 20,636 A* calls at the Glade averaged 3 nodes; 259 of them flooded ~1,100 nodes to answer null (82% of all nodes). Count calls and expansions with a planted counter before choosing between "cheaper per node" and "fewer nodes".
6. *A default parameter keeps a seam's arity.* candidateTiles(.., keep = null) and standable(.., claims = null) still read 6 and 5 in tests/hunt-core/seam.mjs; every old caller is the old call.
7. *Left for a lane of its own:* the bar (castAbilities -> pickSlot) and targeting re-filter all ~52 units per hero per slot per sub-step, now ~30% of a party's engine. The fix is a per-sub-step index of engaged monsters and living heroes with invalidation at every retarget, death, spawn and corpse clear; engine-parity + engine-profile --base are its proof.
## 2026-11-11 · lane/r-engine-profile part 2 (the sub-step's unit lists, -12% a party settle on top of part 1)
1. *Count the scans before building the index.* A planted counter keyed by caller read 37.5 unit-list scans a sub-step for a party of four, 20 of them unitById. The id map was the first thing built and the first thing dropped: a Map a sub-step cost more than finds that stop at a hero near the front of the list.
2. *A cache that can go stale needs an audit, not only a pin.* The output hashes caught a death that forgot the index, but not a pull or a retarget (each read again only after the sub-step dropped it anyway). The audit planted into the index checks every answer against a fresh scan (856,599 in four hunts) and throws on the first stale one, whether or not it moves a hash.
3. *A mutant the scenarios can't reach gets its own case.* A retarget moves a list only when it drops a target (no living leader), which no pinned hunt meets; tests/hunt-core/targeting.mjs builds exactly that and holds it.
4. *Freeze what you share.* The index hands out frozen arrays: pickTargets sorted engaged() in place, which on a shared list would have reordered every later reader silently. Frozen, it throws.
5. *Pin the writers by line.* index-writers lists the 20 lines in src/core that write alive, a target or a unit list, each with why the index stays true; a new one fails until it calls staleIndex or says why not.
6. *Selection is sorting when the order is total.* basicTarget's first-in-range of a sorted pack is the least in-range monster, because pickTargets' order is lexicographic on (mode key, distance, unique id).
7. *A short solo run is noise.* A lone hero's 50 settles hold under 0.5 s of engine time and read -9% to +10% run to run; measure solos over 200 settles.
## 2026-11-11 · lane/a-station-sort (a crafting station's Sort menu: Can make, Level, Name; Andy, Discord 11-11)
1. *A window whose act names the clicked element `t` cannot import t().* TH-5 (tests/text-home.mjs) forbids the shadow, and work.js's act is `(ctx, body, action, ev, t)`. The menu's words and markup live in src/shell/station-sort.js, which owns t(); work.js gained no player literal (the TH-1 ceiling held at 2085).
2. *A sort that only reorders must keep the set.* AW-76 works every expected order out of the raw BENCH_INDEX rows, for every bench skill at every level a recipe unlocks, and goes red if the three orders never differ or no locked row was in the lists (a fixture where they agree proves nothing). 8 pure mutants, 8 caught.
3. *Bound a residue map by the catalogue, not by a number.* stationSort keeps only keys SKILLS_DEF defines, so 10x skills need no edit and a forged key is dropped. The value is checked for shape only; the reader falls back to Can make (the bagView split).
4. *Start the local world first.* A fresh worktree builds its PGlite template on the first `serve`; started before writing code, it was ready by the time the screenshots were. The isolation hook refuses commands that read another worktree's cache, so borrowing one is not an option.
5. *Per hero, like every other sort.* The pick follows bagView/storeView/marketView (per hero).
## 2026-11-13 · lane/b-barrow-boss-room (Barrow March engine pieces 5, 6, 7: a keyed hall that pays, named adds, a spell that speeds up under a line)
1. *A new room kind is a sibling, not a flag on the old one.* The called room's money line (pays nothing) is the reason boss-call.mjs exists; a hall that pays shares the FIGHT (src/core/hunt/boss-room.js roomOf: limit, one fight, felled, no reset) and nothing of the pay. combat-sim keeps `call` for the rewards' one door and adds `room` for the rest, so every boss-call mutant anchor still lands.
2. *Read the room from the ground row, not a frozen table.* roomOf takes a hall's boss from its one spawn, so a test plays a fixture hall through the real settle (the edge's `grounds` seam) without a row in BOSS_HALLS. The tables stay the single source the server and the client read.
3. *Most of "a named add with his own kit" already worked.* swingRow and castSpells read any row; an undefined addsPm never crosses. The work was the RULES (gen-hunt-sessions hallRows: enrage only, no wave, no guard), the words and the bar, and tests that prove it plays.
4. *A cooldown that speeds up needs two halves.* spellCdOf at each start, AND the crossing cuts the wait already running (min, never raised, never twice), else the first flare under the line is a full 20 s away.
5. *Keep a mutant's anchor when you widen a body.* The settle's owed-limit splice puts the hall's line BEFORE the call's, so boss-call-db's 'the limit is not owed' still finds its text; hr_boss_fight_ok nests the call check under the hall check for the same reason.
6. *An arm that crashes is that arm red.* A planted engine that threw on a hall read as "THREW", which no `want` matched; the guard now tags a throw with its arm.
7. *The pack's hall block was written for a room that pays nothing.* CONFLICTS 2026-11-13: the fold has to drop `_called` and move `prize` onto the boss row. DISCOVERIES 11-09 asks the designer which viewer picks are the player's (player-switch.js); if sorts are ruled player-wide, all four move together.
## 2026-11-10 · lane/b-muster-barrows (Captain Hask: a boss's two lines on a normal ground)
1. *Generalise by finding the one thing that only held in the special case.* boss-phases.js was already ground-blind; what made it called-only was "his HP only falls", which a ground breaks in one place (the leash reset). Sending his adds away IN the reset keeps the module stateless: each try crosses the lines once and brings one wave. No stored flag, no world-shape move, no catalogue regen for the shape.
2. *An add is a unit fact, not a row fact.* Hask's wave is the ground's own Barrow Knights (a second row would be a re-skin with a Bestiary entry). spawnAdds places them with no `home` (the tile a reset walks a monster to), and leash.js isAdd reads that only in a pocket that names `adds`, so a fixture world built without homes is never read as a wave. The guard reads the same predicate, so a ground boss with `guardPm` would work too.
3. *The play harness re-settles ended heroes.* play-ground.mjs kept feeding a dead hero back into every window (the grader wants that: deaths an hour), so a pair whose leader falls disagreed across cuts. `dropEnded: true` settles as the server does; both-paths tests that outlive a death need it.
4. *A reset removes units mid-swing.* resetPack runs inside a blow (fallen > leader died), so the leaving adds are marked dead before they come off the list: a loop still walking the old array passes them by. Heroes aiming at one are cleared.
## 2026-11-14 · lane/b-barrow-integrate (the Barrow March on one branch: five staged packs, the keyed hall folded, the ground boss, the art that was importable)
1. *Normalize the cache-buster before a 3-way merge.* A branch one release behind conflicts on every hunk beside an import. Two dangling commits (base and tip with every `?v=` at the set's version) and `git merge-tree --merge-base` left only the real hunks (15 files down to 3); the same pair makes a 500-commit-stale lane's one commit cherry-pick cleanly. Record the merge parent with `merge -s ours --no-commit`, then `read-tree -u --reset <tree>`.
2. *One generator vouches for one file.* Two lanes each staged the next hunt-sessions catalogue. Applied in turn, the first would have undone the file before it until the second landed. Staged and unapplied files of one generator collapse into one, as 12-21/22/24 did.
3. *The whole view hides an unshipped pack from the generators, not from a test.* `catalogueRows()` called in-process sees every pack's rows; the committed SQL is rendered with the packs absent (tools/pack/whole.mjs). A "served nowhere" check reads the committed file's text, never the in-process rows.
4. *A staged table needs its OPEN twin on day one.* BOSS_HALLS, HALL_HUNTS and HALL_GROUNDS fold every pack's hall; the generators and the door read OPEN_* only. The test opens the real hall in a copy of the source and runs the generator's rules on it, so the rules first read Krell today, not the day his pack ships.
5. *A fold surfaces what "carried, not folded" hid.* Krell's prize named four items that existed only on an unmerged rename (tier 7 Slakehide and Shroudweave), and a named add's lines broke boss-call's "lines belong to a boss, never an add". Fold early, even staged.
6. *Not done here, named for the next lane:* tools/pack/sql.mjs PACK_TABLES has no hr_boss_halls (pack ship refuses the Hold), src/world/scene-sets.js groundIds reads HUNT_GROUNDS only (a hall's own body is in no scene set), and the raw clips of three grounds (art/world-src/gen-2026-11-14) wait on an asset-director import.
5. *Per hero, like every other sort.* The pick follows bagView/storeView/marketView (per hero). DISCOVERIES 11-09 asks the designer which viewer picks are the player's (player-switch.js); if sorts are ruled player-wide, all four move together.
## 2026-11-13 · lane/b-barrow-monster-kinds (Krell's Hold engine pieces 2, 3, 4: a monster that shoots, one that mends, the kind first)
1. *A new behaviour is a row field every reader answers as before without.* `range` is read only through monsterRangeOf/rangeOf, so engine-parity's four pins held byte for byte with no re-pin; the only edits to existing tests were three mutant anchors and one index-writer pin on the startPull line.
2. *Reuse the cast path, not a second one.* A mend is a `shape: 'mend'` row through monster-spells.js begin/land (castTarget picks a packmate instead of a hero), so windup, standing still, no swing, cooldown, first-cast stagger and drop-on-death came free. mutant-anchors' DOUBLE check caught the first draft, a parallel beginMend/landMend that copied the windup and cooldown lines.
3. *An event that already renders beats a new type.* A mend lands as a `heal` naming its `spell`: HP bar, float and log line work with no EVENT_VERSION bump. tally.js credits heals to heroes only, so it skips a heal that names a spell from a non-hero and still throws on any other.
4. *A marks reader must refuse a kind it does not know.* castShape and markOfEvent return null for a cast that is no shapes.js kind; otherwise anyMark calls a mend a ground mark and every ranged hero re-plans for it.
5. *A non-persisted hero setting goes through syncUnit, set and delete,* like resistPm: `tkind` moves no world shape (no hr_hunt_world_shape catalogue, no world restart on deploy). makeUnit keeps only persisted fields, so heroUnit sets it after.
6. *A viewed-path mutant needs a peer whose setting moves its blows.* A peer ranger with no ammo never swung, and a "Follow" peer naming the slime was already on the leader's slime: the frozen-row mutant escaped until the peer named the rat.
7. *Left:* `target_kind` storage per ground (hunt_density column, setter RPC, the instance read's overlay) is lane C, then the bar's choice; the Lookout's `range` and the Pyre Priest's mend row are the designer's numbers.
## 2026-11-15 · lane/a-audit-ui-2 (audit F16, F19, F23, F18, the local-world blessing clock)
1. *A refusal code is said of whoever the SQL checked, not the caller.* hr_party_seat_own answers `already_in_party` for the INVITED own hero; the client's one generic line said it to the inviter. Carry the subject (`invitee`) from the press into refusalText instead of re-wording the code for everyone.
2. *alpha-windows page mutants never run the pure rules* (checks(over) skips pure()). A rule judged only in huntsPure escapes its own mutant; put it in the page's in-page import block (the `own` evaluate) so the overlay is what is judged.
3. *A skip must move every clock the hunt's clocks are compared with.* player_blessings.bought_at is read `<= window start` by hr_blessing_take; moveClocks now moves it, and --selftest runs the mover on a planted PGlite (Node 20 safe, ~1.5 s).
4. *F18 did not reproduce:* "Sell spare gear" (Shop > Sell, since 11-03) cleared 80 of 116 outgrown stacks in 2 presses at Level 60. Left: 28 Rare-only stacks (isRareOnly: Bronze Sword, Steel Belt, Iron Gauntlets...) by the 10-14 "never sell Rares unasked" rule, and the confirm says "Sell 64 stacks?" without naming them. Both are the designer's call.
5. *F19 is two facts, not a coupling:* the market switch and the Works total are independent; the closed line now says both without promising that finishing the Works opens trading. Whether it should is the designer's/Tyler's.
## 2026-11-15 · lane/c-krell-uniques (Krell's Tollgate and the Banded Legguards; the physical resistance hook)
1. *The seam was already there.* `hurt` hands `elementOn`'s permille to `mitigate` for every blow, so physical resistance is one key in the same profile (`heroElementPermille` reads `physical` when a blow names no element) and a cap of its own in data. No edit to damage.js, mitigation.js, combat-sim.js or the world shape: the profile already rides the unit unpersisted.
2. *Read the newer design before the brief's wording.* The brief said "40% cap, damage.js landHit" (board 11-14); the designer's 11-15 section had measured a 10% cap at the elements.js seam. Built to the newer one and said so (CONFLICTS).
3. *A sample file becomes the source by being imported, not copied.* The Hold's pack reads the two rows, their text and their slice from special-attributes.js; SA1 changed from "hidden" to "hidden, or shipped exactly as written", with mutants for both halves.
4. *A pack that brings a shield writes hr_hunt_shields.* `pack ship` refused it as a world move until PACK_TABLES named the table (the hr_boss_halls precedent). A re-ship of an applied pack is a `-2` file that restates the pack and moves its one changed row by upsert.
5. *A whole catalogue that lists "every wearable" moves with any new wearable.* gen-tally-tasks --check went stale on the legs (hr_tally_tiers); run every generator's --check after adding an item, not only the pack's four.
6. *Play the card, not only its model.* The tooltip in the page showed "Dropped by creatures on grounds that aren't open yet" on both pieces and on all 14 of Krell's standard pieces: dropsAt read OPEN_GROUNDS only. Fixed with the hall's own name and a link to the door's ground; house-pelts HP-5 had the same blind spot (it called Krell unmet).
7. *A heredoc is not a safe way to write a test string.* Git Bash collapsed `\\n` inside a quoted heredoc and split a JS string across lines; write the edit script to a file with raw strings.
8. *Left:* upgrade-plan.js does not weigh resistance (equal numbers, so it neither puts the Legguards on over Dawnsteel legs nor takes them off); the off-hand and outfit layers for the two pieces are not drawn; tests/special-attributes.mjs is still in guards-unregistered.json (smoke.yml is lane/a-133-ci-time's).
9. *(same lane, the audit's F21 and F22)* *A guarantee is one more fact in the read, not a second roll.* The first-win piece is the same one draw with the empty part handed to the rows the data marks `first`; the server only has to say "this roll is your first" (a `first` flag on the day row the claim already stamps, kept past the 7 days). Changing a staged, unapplied migration in place kept the chain one patch deep; its pin on hr_hunt_instance_read had to be re-measured (boss-hall-db HD-AGAIN prints the md5; its message slice was too short to read one).
10. *Measure the party size the card names.* The fit table had no "door's bar, two heroes" row, so the card said "a tank and a healer" while that pair timed out at the floor. The "Size:" rows now stand beside the ship rows.
11. *(same lane, resumed after the pause)* *A fold is still a line on a phone.* The prize table's folded summary under the press pushed the press 26 px off the top of a 922x423 page scrolled to its end (phone-touch PH-32, red alone twice, measured with a rect probe). Moved the fold above the door, under the hall's name: what he drops is read before the key is spent, and the space under the press is back to the c-krell-daily lane's. A real first-time hero carries two loot lines under the press that the PH-32 fixture does not (no `boss_halls` section), so the end-of-page budget there is about one line; if the hall page grows again, the loot lines go above the press too, and PH-32's fixture should carry the section.
## 2026-11-14 · lane/b-faction-ui (the factions' client half, hidden behind the `factions` switch)
1. *A switch belongs at the server's door, not only the page's.* 2027-04-23-faction-section.sql serves the section NULL while `factions` is off AND restates the verbs' shared door (hr_faction_locked) with feature_off after the key replay, so an account the switch is off for can't join through a raw RPC either. The page reads the section's presence and nothing else (CLAUDE.md §6).
2. *A section can carry what a view leaves out without restating the view.* hr_faction_section = hr_faction_view || the swap's need and the cooldown; lane C's body stays untouched.
3. *jsonb objects come back with keys sorted by length,* so "last_ember" outranked "first_flame". The page orders sides by the pieces array (the catalogue's ord); faction-window FW-2 holds it with a mutant.
4. *ONE GOLD PER WINDOW demotes the second plate:* two equal choices must be two steel tools, or the prompt is unfair by construction (FW-2 compares both presses' computed look).
5. *"Not now" rides the death popup's residue list* (`faction:join` in alerts.seen): no new residue field, a reload never asks again, the Faction tab always offers it.
6. *Left:* the outfit art and the 16 px marks (glyph placeholders uiFlame / uiFire, for the art lane); Bulwark and Reap; the Coordinator applies the file and turns the switch on (testers first).
## 2026-11-16 · lane/b-tower-window (the Burning Tower's client half, hidden behind `burning_tower`)
1. *The section was the missing server piece.* The climb lane wrote "NOT HERE: the window and its section", the chest lane "the window lane projects hr_chest_section". 2027-04-28-tower-section.sql is one read (null while off) holding the rules, the mode's pay, the starts (hr_tower_starts, the door's own list), the week's landings and keys, the climb now and the last one, and the chest's menu. Its §3 runs a real climb through hr_tower_start/check/write/close.
2. *A pick that is a save keeps the press honest.* The stoke picker saves the default (hr_chest_stoke_default) and Use sends p_stokes null, so "Your chance" is always the server's chance_ppm at exactly what the press will use; the page never multiplies base x warmth x stoke.
3. *A run's end instant is the engine's, not the wall's.* `last` ordered by ended_at picked the older climb after a late settle (the local world's skip showed it); the newest STARTED ended run is the one the card is about.
4. *The live view needed the floor too.* combat-sim throws on the Tower without ctx.towerFloor; live-engine now reads hunt_live.instance.tower_floor and the ground's own mode, and exposes tower() for the bar.
5. *A death in the Tower is not a death on screen.* The popup, the alert and the end card all read the hunt id and say "spat out"; "What happened" (death-explain) still says "died" there: left, named.
6. *A window with no key and no icon needs a second door for tests and phones:* the Havora window's Hearth tab, beside the Hearth tap.
7. *KEY FAMILIES (Tyler 2026-11-16) landed on the client before the server named them.* The cap is chests OPENED a week per hero per family, a held limit per family. origin/lane/c-tower-chest had no field names, so the window reads a PROPOSED shape in one place (tower-sections.js familyOf / key row `family`; refusal `week_limit`, TODO KEY-FAMILIES) and answers null until the server sends it: no cap line, nothing gated on a guessed 6 or 30 (TW-7 and its mutant prove it). A full catacomb week never holds a Tower key (the gate reads the picked key's own family).
8. *Labels, not sentences (Tyler 2026-11-14 widened).* The Climb and Chest tabs' status lines, facts and refusals now read "Best floor: 27", "Weapon chance: 16%", "Weekly limit reached (6)"; the summary (asked for in plain words) and the story (lore) stay sentences. "Half the time it's the type you have equipped" was a number of the page's: it now reads the server's own_pm. The summary dropped "earn 6 keys a week" (superseded by the open cap).
9. *CHECKPOINTS (Tyler 2026-11-16) made the start picker one control.* A row of floor buttons grows with the hero's best; a select does not. The Start Floor select stands on the foot beside Enter (the floor the press sends is never scrolled away), offers only the server's `starts` (read in one place, startsOf, TODO for lane/c-tower-checkpoints, not pushed), defaults to the highest (the best), and the window no longer reads `week_back` (a rule being removed would have nulled the whole section). The party gate stays while hr_tower_start refuses in_party (TODO there).
11. *The real contract landed (lane/c-key-ring 7818e6818 on c-tower-checkpoints and c-tower-chest).* Merging it meant integrating the server lanes my branch already carried (c-tower-paydown's door lock and plpgsql helpers, d-tower-weapons' 28 rows) with the checkpoints rewrite of hr_tower_start: the lock and key re-read sit before the party/solo split, the new checkpoint and record helpers are plpgsql (SB-3, the section reads them each settle), gen-chests regenerated with families AND weapons. My own section migration was re-cut: checkpoints + record replace starts/landings/week, last run keys come from the mint's ledger rows (+ withheld). The window reads the server's names; the family label is the server's name; the Cinders label is the item's own name.
10. *A merged-in lane's generated catalogue was stale.* lane/d-tower-weapons' 28 weapons never reached hr_hunt_weapons / vendor values in the chain-end hunt-sessions catalogue (gen-hunt-sessions --check red here since the weapons merge); regenerated by its generator, guards re-run.
## 2026-11-15 · lane/a-training-words (the coherence pass's fix lane B: a training session's end card, its 12-hour line, the World's yard line, the stamina-out line)
1. *A session that reuses the hunt engine reuses the hunt's words unless someone says otherwise.* A yard session is a hunt session, so every hunt surface (summary stats, END_WORDS, the after-hunt NEXT map, the World's unmapped banner) spoke hunting about it. The fix is one test per surface on `trainingOf(hunt)` (src/data/training.js), never a second session kind.
2. *The figure a card needs belongs on the server's projection before the card is built.* The fee a session cost lived only in ledger rows and in `run.paid` while it ran; after the end nothing projected it. `last_stop` now carries session, xp, paid, level and from (the staged 2027-04-23-training-gear.sql, its §0 post pin re-measured). The client never sums fees.
3. *Two sections, two arrival times.* The `training` section can land after the `hunt` one that ended the session, so the recorder stores the card from the tally's XP and fills fee and levels once the stop for that session id arrives (summary-model.js withTrainingStop).
4. *A local-world `wait` moves session clocks but not the idle pointer's stamp,* so after-hunt lines that compare `active_since` with the end read "moved since" and say nothing. Proving those lines at runtime means putting the pointer at the end by hand; the unit tests (shell-core R3c, R3d, R3n, R3t) hold the logic.
5. *Left:* the hunt bar still says "Hunting in Training Yard" / "Leave hunt" and the analyzer shows hunting zeros during a session; the Training window's ended line could name the levels now that last_stop carries them; the World banner sits under the hunt bar at 1440x900 (Art Director).
## 2026-11-15 · lane/a-training-display (lane/a-training-words' three leftovers: the hunt bar, the analyzer, the World's line)
1. *"The hunt bar" was two places.* "Hunting in Training Yard" was the hero's tab (party-sections.js assignmentOf); the hunt top bar read "Training Yard 00:20:13 ... Leave hunt". Both now read "Training Melee at the Training Yard" from one phrase (training-sections.js trainingPhrase); the bar adds the time left and the hour's fee, Details and Stop training.
2. *Time left is the only derived figure:* the run's `since` plus the section's `max_hours`, against the session's server clock. A yard session can end sooner (gold_out); nothing projects that, so the bar shows the session's longest run.
3. *A widget the mount waits for must keep writing.* hunt-screen's mount waits for the analyzer's kills cell, so the training analyzer keeps patching the hunt rows and hides them with `.is-training` instead of skipping them.
4. *Place an overlay from the shell's inset, not a guess.* The World's line sat 10 px off the stage foot, under the action bar at all four sizes. runtime.setInset already hands the World the bottom widgets' height (the camera uses it); bannerFoot(inset) puts the line just above it. On a phone it moves to the left half and shows only its button (the bar already says the sentence), clear of the hero and the coach card.
5. *A fight over the town is a different phone layout.* With the World's title row up, the hunt bar's foot is 48 px lower, so the phone analyzer (capped for the hunt scene) hit the action bar and the step-down put it below the screen: Details showed nothing at 922x423. The cap is 48 px shorter there; at 667x375 the 110 px left is under the panel's 120 px floor, so it is still off screen (a HUD-room job: --hs-room on the phone).
6. *A browser suite at its shard cap takes no new mutant.* Two hunt-screen mutants booked at the 226 s fallback put all 12 shards over 18 min, so HS-30/HS-31 stand on their red-before-fix runs.
7. *Left:* the coach under the bar says "Your Defense isn't training..." during a Melee session; the itinerary's analyzer line says "After this hunt"; an ENDED training session's analyzer is still the hunt one (its end card covers it); 667x375's analyzer as in 5.
## 2026-11-15 · lane/a-training-leftovers (lane/a-training-display's four leftovers, each reproduced on play.html with tools/qa/local-world.mjs first)
1. *A coach goal is about what the hero is doing now.* nextGoal's armour line keys on Defense XP 0, so a Melee session at the yard read "Your Defense isn't training". While the server's `training` section has a run, the goal is that run's skill and the hours its quote gives to the next level (training.coach_next); the armour line waits for the session to end. Test: hunt-core/sewer tutorial-launcher-card (red before).
2. *A shared sentence names its subject from the session, not the call site.* The itinerary's then_* rows take {session}: a training ground's session is a "training session" (data/training.js trainingOf on the hunt id), any other a "hunt". Test: shell-core R3f (red before).
3. *Not reproduced: an ended training session's analyzer.* shell-hud huntUp drops the analyzer the moment the hunt section says ended. Polled every 400 ms across the 12-hour end, a Stop training press and a reload after the end: no analyzer in the DOM, only the end card. Nothing changed.
4. *A floor must yield to the room a phone has.* The phone analyzer had a CSS cap guessed from the hunt bar's foot and a 120 px inline min-height. Over the town (title row up, foot 48 px lower) 667x375 leaves 108 px, so the floor overlapped the action bar and clearOfEdges stepped the panel below the screen. On a phone a panel stacked under the hunt bar now gets --hs-room to 2 px over the bar (the cap's own line) and its min-height is min(floor, room). The Party panel stays roomless on a phone (HR-8); the hunt scene's rects are unchanged. Test: phone-touch PH-2 over the town (red before: top 376 of 375) + one mutant; tally-window's folded-minimum mutant re-anchored (still caught).
5. *Paid down here:* text-home was red on the last lane's hunt-topbar (22/17) and analyzer (47/45) literals; they read hunts.bar_* / an_* rows now.

## 2026-11-15 lane/a-next-steps (on lane/a-audit-ui-1): the first Dangerous run, the next buy, resistance in Equip upgrades
1. *A trait is weighed where it plays, from one place.* Banes and resistances both ask which grounds hunt at this Level (upgrade-plan.js groundsAt); a second copy of the band filter would have left the F15 mutant anchor matching twice.
2. *Read what the engine resolves, not the row.* The plan reads `eq.resistPm` (combat.js equipmentStats, resistProfile-capped), so `physical` counts the day lane/c-krell-uniques adds the key, and the cap is never restated on the client.
3. *A server fact that can be undone needs a sticky read.* hunt_tier.picks drops a Normal pick, so "taken" is the pick OR the running tier OR the last hunt's ended tier, and the Hunts window records a harder pick as the card's read (residue coach.read); otherwise Normal again re-offers it.
4. *Python on Windows writes CRLF in text mode.* Two files went CRLF and every mutant anchor carrying a newline stopped matching (HARNESS, not a catch). Edit with node, or open with newline=''.
5. *Left:* the next buy's order (gear, Tempering, dummy, room) is a Systems call the designer may re-rank; the Tollgate's fire resist counts on grounds only, never in Krell's hall (halls are not OPEN_HUNTS spawns), the same as the bane rule; `skillB` (special attributes) is still unpriced by Equip upgrades.
## 2026-11-16 · lane/a-party-xp-tier (hotfix: a mixed four on a big-pull Deadly earned 3.7-4.5x the pace contract)
1. *Measure the whole option space once, then replay it.* tools/balance-sim/party-tier-xp.mjs plays every ground x tier x floor/middle once (1,364 cells); every factor after is arithmetic on the cached rows (a party cell scales a party's Level XP linearly). Three of Tyler's options were answered in seconds that way.
2. *One flat factor could not hold both bars:* the four's lead over its heroes alone runs 1.13x (Muster) to 2.19x (Glade) on Deadly, and a hero alone on a big-pull Deadly already reads 1.5-2.0x the contract, so a 2.5x cap leaves ~1.2x headroom. The fix is per ground AND tier on the mixed 3- and 4-hero cells (party-class-xp.js PARTY_TIER_PM), read from inst.tier.id in xp-share.js (one core, both paths).
3. *Fit the tier order too, not only the cap:* the first fit let Dangerous pay a four what Deadly did; the Dangerous four is now ~0.90-0.97x the Deadly one.
4. *A contract-ratio cap means nothing on the first Levels:* on the Sewer, Thicket and Wickstead a hero alone reads 2.2x at Level 5-8 too, and their Deadly brings no bigger pull, so the guard's cap binds only where Deadly's pull > 0.
5. *Left:* the Glade's Deadly four reads ~1.15x its Normal four at the floor (the grader's tiers.deadly 1.25 line) because Normal is untouched; a scaled hunt's tier row carries no id, so it reads Normal's cells (its partyPm 700 thins them).
## 2026-11-16 lane/a-next-steps, resumed: merged lane/a-audit-ui-1, lane/d-audit-balance-2 and main (v0.2.133)
1. *Two lanes fixed F4 twice.* ui-1 and balance-2 both made "Eat on time" name the store food slot; the merge keeps the designer's (slotOf/isFood, its endsWith + no-store check and mutant), whose text still satisfies ui-1's check. Before a lane fixes a finding, grep the other audit branches for the same finding id.
2. *A merged-in lane brings its reds with it.* balance-2 was red alone on three guards its own LANE DONE did not list: AW-27's mutant anchor (the old weakFoodLine call), TH-1 (two new temper-pane strings in code) and CR-1 (shops.js +2 comment lines). Paid here, since this branch is where they meet: re-aim, move to text/temper.js, reflow.
3. *Two copy rules met: labels (Tyler 11-14) and copy-lint's "dot".* A label never carries a literal "·": "Buy X for 140 gp", "+1 Defense vs Practice Shield", "Yard speed, no fee". T5 now fails a next-buy line ending in a full stop.
4. *The designer's handoff decides an order a Systems lane guessed:* room rung before the dummy (board F12), held by a mutant per swap.

## 2026-11-16 · lane/b-tower-window, direction A "The Chimney" (Tyler's pick; the chest on the ledge beside the fire)
1. *Art geometry has one home.* src/data/tower-art.js holds every art-pixel place (the chimney course, the firebox crop, the fire and the chest where the town map puts them); the tool cuts from it and checks the placement against sites.js AMBIENT and the hearth sidecars, and the window turns it into custom properties. The CSS repeats no art number, so moving the chest is one row.
2. *Inline custom properties beat the stylesheet.* A phone override of a var set in an element's style attribute must be declared on a DESCENDANT (`.tt-shaft`), which then inherits the narrower value; the token guard wants those component vars allowlisted with a reason, and JS-authored ones written as `--x:${v}` text so it can see them.
3. *A control that is off for a rule needs words, or should not be a control.* Landings over the record became words (spans), not disabled buttons; only the server's checkpoints are presses. A key not held stays a slot whose own "x0" says why (say-why REASONS).
4. *Sort and de-overlap in the model, not the paint.* Markers and labels are pushed apart in stageModel (pure), so a run's words a floor apart never overlap and the test reads the same order the screen shows.
5. *The settle reads every section:* the rank/rivals read was NOT staged as a per-settle count over tower_progress; it belongs on a Tower board (leaderboard_ranked arm). best_before reads the hero's own runs only while the last climb holds the record.
## 2026-11-16 · lane/a-world-black-screen (report #81: the World black at 2560x1271 until a zoom)
1. *A canvas given a new size is cleared, and the World's is opaque: cleared is black.* measure() resized the shown bitmap from every path that asks the size (ready, missing), and both return without drawing while a frame is held (a zoom's or map's ground baking, a sheet on its way). A resize met then showed black for the whole hold, not "the last frame". The bitmap now takes its size only in draw(), in the frame that paints it (W and H are in the frame signature, so a new size always paints). world-core W5 + 2 mutants.
2. *A late sheet holds nothing for long.* The player's black outlasted a tab-out, which needs a hold that persists: a sheet that never settled held the town view (frozen picture) and, page-wide in heldImage, the first view of every remounted pane. view-sheets now holds a frame or the first view at most SHEET_HOLD_MS (6 s) per sheet, then draws without it (stubs, void ground) and wakes a pane with no loop; heldImage lets a request that stalls LOAD_WAIT_MS go and asks again (3 tries), then fails like any failed load. world-core W7 + 5 mutants. Not reproduced end to end: the report names no stuck sheet (its errors are 11 ResizeObserver lines).
3. *The Hearth lead, played on the local world:* fishing at the shore (74,93), "Fuel the hearth" (a bench of ONE) walks the hero toward the Hearth at once and the server body lands on hearth stand 1. No throw shows: the bench of one ends (pointer idle) long before a ~25 s walk arrives, and hearth-burn.js throws a bench fuel only while `active` names it. The visit hold (2027-03-23) covers named fuels and powders, not a bench of one, and the fishing is gone after (set_activity replaced it). Separate from the black; a design + lane C call.
4. *The ResizeObserver loop lines are the shell's,* not the World's (its observer only sets a flag): shell.js re-places widgets inside its observer callback. The spec delivers the skipped notes next frame; not changed without a repro at 2560.
## 2026-11-14 · lane/b-faction-ui (the factions' client half, hidden behind the `factions` switch)
1. *A switch belongs at the server's door, not only the page's.* 2027-04-23-faction-section.sql serves the section NULL while `factions` is off AND restates the verbs' shared door (hr_faction_locked) with feature_off after the key replay, so an account the switch is off for can't join through a raw RPC either. The page reads the section's presence and nothing else (CLAUDE.md §6).
2. *A section can carry what a view leaves out without restating the view.* hr_faction_section = hr_faction_view || the swap's need and the cooldown; lane C's body stays untouched.
3. *jsonb objects come back with keys sorted by length,* so "last_ember" outranked "first_flame". The page orders sides by the pieces array (the catalogue's ord); faction-window FW-2 holds it with a mutant.
4. *ONE GOLD PER WINDOW demotes the second plate:* two equal choices must be two steel tools, or the prompt is unfair by construction (FW-2 compares both presses' computed look).
5. *"Not now" rides the death popup's residue list* (`faction:join` in alerts.seen): no new residue field, a reload never asks again, the Faction tab always offers it.
6. *Left:* the outfit art and the 16 px marks (glyph placeholders uiFlame / uiFire, for the art lane); Bulwark and Reap; the Coordinator applies the file and turns the switch on (testers first).
## 2026-11-16 · lane/a-audit-leftovers (audit F25, F26, F18)
1. *F25 was already fixed on the stack:* origin/stack/release-v0.2.133-into-set's src/world/idle-banner.js says where the hero trains (lane/a-training-display, world-core G6). Nothing done here.
2. *A bulk sale past the engine's 64 lines sold NOTHING:* edgeBody refuses more than 64 lines client-side (bad_intent), so the bag's "Sell all gear" or a 95-stack selection did nothing on a big bag. The cap now lives in sellPlan (`more` counts what is left), so every bulk sale (bag, Shop, back-in-town) sends one sale's worth; spareSale's own cap and back-in-town's slice went with it, and `capped` keeps its one meaning (a stack past 1,000).
3. *Replay the audit's state, don't trust a "not reproduced":* audit-ui-2 read "80 of 116 in 2 presses"; the audit's Level 60 bag seeded on local-world left 54 after Sell spare gear, 41 of them Rares. The bag's "Select outgrown" + Sell selected cleared 140 of 145 in 9 presses (the start kit stays by rule).
4. *Scaled hunts' client half:* src/session/scaled-hunts.js (section reader, hr_scaled_hunt_buy/switch through quoted()), src/shell/windows/scale-pane.js (pure scaleView + the section), hunts.js `.events = ['input']` for the slider. Live only after the Coordinator flips `scaled_hunts`; envelope-contract turns it on in its own transaction, as it does live_events.
5. *say-why's BUSY regex knows `sc.pending`, not `v.pending`:* name a local `pending` in a pane so an in-flight-only `disabled` is not read as a rule.

## 2026-11-16 · lane/a-training-no-blow (Tyler live: a yard session ended "10 minutes without landing a blow ... headed home")
1. *"Free" at the pay door is not free at the pick door.* The yard made payBasic free, but damage.js pickShot decides first: a bow with nothing loaded (or loaded with none left and the store shut) answered `no_stock` and never swung, so the world's fightAt never moved and the hunt's no_fight end fired at 10 min. Reproduced on the real settle (play-ground run): ranger, empty bag, no ammo worn = no_fight at 10:00; every other role/weapon/option combo trained. The yard's free basic is now decided at the pick (training.js trainingBasic: no ammo, no mana), so payBasic's yard door was dead and went (its mutant re-anchored to the new door, caught by CT-FREE and CT-NOBLOW).
2. *A pay-by-time session has no business reading a fight clock.* combat-sim nulls fightAtMs on a training ground, so no quiet stretch (pathing, a future dummy) can end one. Proved by moving the stored world's last-blow instant an hour back mid-session (CT-NOBLOW quiet arm; without the line it ends no_fight at 12:02).
3. *Kill the class on the words:* the end card already routed training to its own rows, but the away line ("hunted Training Yard ... The hunt has ended. You went 10 minutes without landing a blow"), the off-screen alert ("hunt in Training Yard has ended · Start again", whose button sends the hunt's restart) and the running supply lines (a bow with no arrows warned while training) did not. All now read training labels; a `trained` alert kind opens the Training window.
4. *Left:* the server's settle still accepts a `no_fight` end on a training ground if an engine proposed one (harmless: it only ends the hero's own session early); a refusal there is a lane C one-liner if wanted. The edge bundle moves (engine), so v0.2.134 needs the deploy for the fix to reach live yards.
## 2026-11-16 · lane/b-prep-defaults (Hunt prep's Basic setup per weapon type; the new spell prompt on a level-up)
1. *A default that already exists is the data, not a second copy.* The server plays ROLE_RULES for an empty bar, measured triggers and Plain store runes included. src/data/basic-setups.js names only what is new per discipline (its role, a heal, the store food and drink) and src/shell/basic-setup.js reads the moves from ROLE_RULES, so a designer's change to a default move moves the Basic setup with it.
2. *A level-up prompt is a projection diff with a first-read baseline.* spell-news.js keeps the first `skills` this page read per hero; a read with no skills or no discipline judges nothing and keeps the old baseline, so a slow load can't eat or invent an unlock. No client level counter and no new residue field: the alert centre's `alerts.seen` (allowlisted, bounded) holds each move's id, and a line for several moves records every one (`also`).
3. *The browser brief named the wrong toast.* src/styles/notice.css is the static back-soon page. The corner lines are the alert centre (src/shell/alerts.js + widgets/alerts.js, data/alerts.js kinds), which already had once-per-id, fade, a per-kind off switch and a one-intent button: the prompt is one new kind, no new CSS.
4. *An equivalent mutant can be a real property seen from the wrong side.* "Announce a move already on the bar" escaped because the retire pass removed the line in the same scan; it still went out (seen recorded). The rule now reads both: nothing on screen and nothing kept as shown.
5. *Name the hero in a line that acts on one.* Up to four heroes play at once and Add writes to that hero's bar, so the prompt is the label "Basil: New spell Turning Cut" (labels, never sentences, outside lore: Tyler 2026-11-14; the state line is "Basic setup: unsaved").
6. *Real-server proof on the local world:* a fresh shield hero's Basic setup saved and came back from the server after a reload; a sword hero at Melee 9 saw nothing on load, real hunting crossed 10, ONE prompt, Add put Turning Cut in slot 7 through hr_action_set_options, a reload raised nothing; no console errors.
## 2026-11-16 · lane/b-bar-and-chronicle (the top bar 19 -> 8 icons, the Chronicle as the Book's first tab; tests and merge)
1. *A paint test that compares markup with innerHTML is never equal.* shell.js redrew the icon row when `el.innerHTML !== html`; the browser writes an SVG's `<path/>` back as `<path></path>` and `&#39;` back as `'`, so every paint rebuilt the row. With the bar's menus that is a player bug: an envelope that changed nothing took the keyboard off a menu line (TB-4 red before the fix). src/render/paint.js `markup(host, html)` remembers the string it wrote; the shell and the launcher's setMenu both write through it.
2. *A render-time ring is only provable at a rebuild.* With rebuilds rare, a row that leaves its ring to ringCoach looks the same at rest. TB-5 watches `data-coach-ring` attribute records while Hunts opens and shuts and while the menu opens: the row must come back ringed, so the coach never adds or moves one.
3. *A test helper beats a hundred selectors.* tests/_bar.mjs (pressBar, menuLines, barWindows, rowIcon, hasIcon) reads the group from src/data/shell-windows.js; fifteen tests and tools/qa/market-play.mjs moved to it, so the next regroup edits the catalogue, not the tests.
4. *A refactor strands mutant anchors in other suites.* groundsSeenOf moving into hunt-sections.js and the row's new ring markup left three anchors stale (sewer x2, shell-renderers DOUBLE); `node tests/mutant-anchors.mjs` finds them in 10 s where the browser shards find them an hour in.
5. *A mutant run can stop at its first red section.* top-bar --mutate went from ~12 to 5.7 min by returning at the first red section (a verdict needs one named rule) and running the cheap sections first.
6. *Retired with the property:* phone-touch's "Also here" checks and the phoneIcon mutants (every window is now two presses from the row on a phone, TB-3 at 922x423 and 667x375); PH-11 now compares the sheet's names with the bar's whole reach.
7. *Paid down here, written here:* launcher.js had grown 537 -> 657 lines (MS-1 red); the menu's state and keys moved to src/shell/launcher-menu.js (barPlan, menuOpenOf, actMenu, which takes the row's renderer as `draw` so no import loops). Two dead exports (chronicle-model pageOpen, launcher groupOfWindow) went private, and module-preload's game list gained chronicle.js and launcher-menu.js.

## 2026-11-17 set/v0.2.135 integration (systems-engineer)
Merged in order onto release/v0.2.134: a-text-short, d-supply-prices, a-audit-ui-2, c-training-gear-arm, a-training-no-blow, c-hearth-feed-visit, b-prep-defaults, d-turning-cut-melee, c-boss-call-b, a-visual-audit, a-ground-variety, a-style-fix, b-bar-and-chronicle, a-havora-art, a-ground-seams. Aborted (logic conflicts, back to their lanes): d-flat-party-xp, a-next-steps, c-sweeps-coat-drop (so a-tower-icons and c-tower-board too).
1. *A ?v= union can double a binding.* Unioning import hunks line by line imported the same module twice where one side had changed its names (8 files, a SyntaxError at parse). Merge same-module imports into one, then import every changed src module in node: `does not provide an export` is the link error a parse check misses (abilities.js trainingFree).
2. *One generator, one forward file.* Three lanes each staged a whole hunt-sessions file and two an items file; on the set they collapse into 2027-05-01-v0135-* regenerated once, the per-lane files deleted (never applied) and every reference repointed (boss-call-db SERIES_FILES, the series' PRECONDITION messages, the notes). A generator's own refusal finds the data seam between lanes: the called Chief's Cauldron had to follow d-mage-110's field rate.
3. *Text lanes leave server rows behind.* a-text-short reworded the live-events announcements without a forward file, so gen-live-events --check was red; the words now go in 2027-05-01-v0135-live-events-catalogue (the applied 03-22 file untouched).
4. *Left:* top-bar TB-4/TB-5 red on the set only (green on the lane alone): a repeated envelope rebuilds the row while the coach card is up. lane/b-bar-and-chronicle owns it.

## 2026-11-17 — lane/a-next-steps re-landed on set/v0.2.135 (merge of 5e2bffbb6)
1. *A lane that defers its regen to "the set" must be regenerated by whoever lands it.* balance-2 left items/bench/temper/tally stale for a set that never took it; on v0.2.135 the items and hunt-sessions forward files took the March shields and salts by a plain re-run, the tally file was amended in place (unapplied), and bench-inputs, bench-tax and temper got their own 2027-05-01-v0135-* forward files (the applied 2027-03-27 pair was being rewritten in place by gen-catalogues: OUT moved first, history restored).
2. *Short-text merges break pinned tests silently in the other lane's cases.* Every new string was rewritten as a label (Next buy: X (N gp), Try Dangerous, Hunts → X → Dangerous → Enter); hunt-summary, sewer, services-window, tally-window and alpha-windows were re-pinned to the rows, plus one set-side pin (the training goal, text-short's "Next: Melee 21 in about 2 hours").
3. *Shared scratchpad:* another agent's helper script had the same file name in the session scratchpad; use a private subfolder.

## 2026-11-17 set/v0.2.135 final assembly (systems-engineer)
Merged in order: lane/c-tower-all b1e4ab021, lane/a-next-steps ded1b94a6, lane/b-bar-and-chronicle 5d74178ef, lane/a-living-town 76513aca7, the 21 drop icons of c82dedc7c (cherry-pick, branch not merged), lane/d-flat-party-xp 93e336ed6.
1. *One generator, one forward file, across lanes too.* The Tower and next-steps each staged a bench-inputs file; 2027-05-01-v0135-bench-inputs (never applied) folded into 2027-04-27-tower-chest-bench-inputs (178 benches), regenerated once. Its self-check wants every bench's activity and input in hr_items, so it stays after the Tower's items file.
2. *A derived row follows its inputs across lanes.* gen-chests moved the Silver/Gold/Platinum keys' salts to Mithril/Ember once next-steps' tier 4 to 6 ladders landed (chests.js keySalts, designed C4): regenerate, never pin.
3. *One deploy point.* The flat tiers file sits last in the v0.2.135 list, the hr-accrue deploy right after it, then the Tower's files (their notes ask the deploy first) and next-steps' four.
4. *A merge that reverts a lane's resolution leaves anchors stale.* hunt-live's LV-SCALE anchor named the pre-Tower kindsOf call; mutant-anchors finds it in 4 s.
5. *An inline style is the thing re-asserting the !important.* The widget floor was `el.style.minWidth`; as `--hs-min-w` read by shell.css, F27's phone rule wins by specificity.
6. *A layout guard needs content that reaches the cap.* No English label scrolls a phone coach card since the label sweep; PH-6 serves the harvest row at 3x through open()'s route so the cap stays proved.
7. *A guard's code must match its own stated rule.* GP-3's partly folded branch said carried tables are the whole file's, then diffed them; under the income dial Krell's Hold's drops move hr_hunt_vendor_value, so the render threw. diffRows takes `carried`; the unfolded path and `tools/pack.mjs ship` stay strict (planted uncarried row: red).
8. *Left (red on the assembled set, owners named):* party-class-xp-line pauper_vaults 8 each tank+axes 1.051 (twice, same number; the flat lane read it green on set 0d2552906, so it arrived with next-steps' data between 0d2552906 and bc451d65d): lane/d-flat-party-xp's one-class pair cell. ground-pack --fold: GP-6 krells_hold-2 predates the income dial and the flat tiers (the designer's dial-vs-pack ruling, CONFLICTS 11-17), GP-5 mill_cellar planted as a pack misses the Tower's 'the_burning_tower' rat spawn row (lane/c-tower-all).
9. *Ruled the same day (Coordinator):* the pack carries its dial (PACK_MOVABLE: hr_hunt_vendor_value moves upserted, gone rows and every other table still refused; GP-4 holds both sides), krells_hold-2 regenerated with `tools/pack.mjs ship --in-place` (STAGED files only), GP-5 owns a hunt-keyed row by its hunt (the Tower's rat row is the Tower's). The GP-3 `carried` and GP-6 on-disk changes of item 7 are reverted: the strict originals pass. ground-pack and --fold green, --mutate 5/5, three hand mutants red (stale pack-2, no movable table, every table movable).

## 2026-11-17 · lane/a-tower-polish (the Burning Tower QA gate's findings, qa/tower-gate-v0.2.135 d84d1b5e2)
1. *An edge-bundled data file is no place for a display helper.* `chests.js` and `hunt-grounds.js` ship in hr-accrue (items.js imports chests.js), so a one-line predicate there moves the payload hash and owes a deploy. `isSuperRare` lives in src/shell/bag-model.js and `sessionModeOfHunt` in src/session/hunt-sections.js; `pack('hr-accrue')`'s file list is the check (none of this lane's files are in it).
2. *A label that says one press while the press does another.* The bag strip read "Sell" (primaryOf had no bundle branch) while its press ran doBundle. primaryOf and doPrimary now take the same branch: Use while the bundle can be used, Sell once the server's outfit section says owned (the sale's confirmation names "Super Rare: 1").
3. *A two-press ask inside a float menu must not repaint the menu away.* The bag's repaint closes its menu when `sc.menu` is null; the first Use now relabels its own button and keeps `sc.menu`.
4. *The board is everyone's, the envelope is one hero's.* Rank and rivals move on other players' climbs. Two cheap reads: one hr_load per Tower window opening (the Leaderboards pattern), and a new `tower.last.session` on one hero nudges the account's other heroes (the party nudge's coalescing, `_nudged`).
5. *Mode, not ground, is the death rule.* `first_death` and the Bless step key on the ended hunt's session mode (`deathLossPm === 0`), so the Catacombs' descent inherits it.
6. *Kept, against the brief:* "Died on floor 23" stays "Spat out: Floor 23" (the Tower's locked words; TW-6 refuses "died"); every other end is an "Ended: <the hunt card's label>" row and a climb gets no hunt advice line.
7. *Left:* the Key Warden's flavour line (chests.js CHEST_ITEM_DESC) repeats its new Used-for line; rewriting it is designer text in an edge file, so it waits for the next chests.js change.

## 2026-11-17 · lane/fix135-krell-advice (boss-hall-advice red on set/v0.2.135, run 44144849725)
1. *A card measured on one lane's numbers depends on every lane that moves them.* F22 fitted Krell's card on 0.4-of-plate cloth; d-mage-110 cut it and re-measured lone ways, not the hall. Bisect by file overlay on the red merge (4f520af3b): gear-tiers.js alone flips it. The card now asks for four (36 pairs measured); the designer question is in CONFLICTS.
2. *pack.js text is edge payload.* A card line moves hr-accrue's hash (67a50043 -> ad046e19), so a display-only fix still owes a deploy.
3. *Keyed hall moved to client-guards-4* (client-guards-3 cancelled at 30 min in full mutant-gate mode); the four-line guard is ~2.8 min plain locally, its --mutate 23 s plus the gate's clean control.

## 2026-11-18 · set/v0.2.138 integration (seven lanes green alone, red together)
1. *A new residue write at page open moves every "past the debounce" wait.* The result cards' `huntStart` (summary-recorder.js stampStart) put ~2 s into a load; B-17's hide at 2.5 s fell inside that put's debounce, so `flushResidue({ hidden })` held the away stamp for the timer (no keepalive). Real play writes the start with the hunt's first stamp in one put, so the fixture now carries what the server would hold (`huntStart` beside `awaySeen`). Pre-existing, not new: a hide within 1.5 s of ANY put defers the stamp to the timer.
2. *A check that reads a widget breaks when the widget is moved, not when the promise is.* The away card left `.hw-alert` for its own window; B-17's CONTROL reads `[data-hs-win="away"] .haway-gone`. Proof: "the card never opens" planted, caught. Limit (as before): the pagehide put is invisible to Playwright routes, so AWAY_READ_MS = 0 escapes B-17's reload check; B-18's real server is the only place that put is seen.
3. *Two decals can put a 615 KB sheet on a new player's first frame.* `havora_scree_a` (sites.js 111,45) brings the Havora atlas into the hearth's first stand's view: heroes, townsfolk, havora, common, hearth, mill. B-21's quiet view must also meet the v0.2.97 case (a Havora shadow the World's frame lists but casts off the view), or the shadow mutant escapes: the first pick (hearth_square #18, no Havora) let it through. The stand is now chosen on the World's own frame (camera.js frameView over a pinned PHONE_FRAME, 826x290 at z 2, HUD inset 93, which B-21 reads back from the page): Tamsin's tally #7; no idle stand meets both. Handoff to art/asset: draw the scree from the hearth or common sheet, or accept the cost.
4. *A selftest whose case left the tree goes vacuous.* W22 held narrow windows with long names; "Gathering and crafting" became "Skills". The plant now brings the case back (`also`), so the rule keeps its proof.

## 2026-11-18 · lane/d-jewelry-sample (itemization phase 2: the jewelry sample, on lane/d-drop-homes)
1. *A perk that fixes a probability belongs after the clamp, as a share of what is left.* Steady takes `steadyPm` off the MISS (accuracy += (1 - accuracy) x pm) after the 0.15..0.95 clamp, so a bow or wand at the 95% ceiling still gains and no hero reaches 100%. The additive form before the clamp is a planted mutant (jewelry-play earrings-show).
2. *A mana perk is a step function of whole mana.* Focus at 1% of max mana moved a Glade mage nothing (a kill returns 1 mana), 2% +3.2%, 4% +16%: size such a perk on the engine at several values, never by scaling one sample. Its effect shows in casts, not mana basics (a mage's basic is not mana-bound at the Glade).
3. *A plain-shipping piece is the same row as a rolling one.* JEWEL_PIECES carries `skill` and `next`; a piece whose slot has no played perk emits one ordinary job, so the necklace and cloak start rolling the build their perks join PERKS_PLAYED (and must then name a gem job, or the module throws).
4. *A stacked lane writes its own forward files.* drop-homes' four catalogues are STAGED; this lane's seven 2027-05-07 files carry them whole, so drop-homes can apply alone and these follow.
5. *Left:* the Kingsgrate Rivets pattern (`gated` exists in artisan.js, the server's learn path unverified), a Fine reforge and the perk swap, reforging a worn piece, Steady's built-for case only about 1.5x (misses rise slowly under the Level). lane/c-crafted-jewelry (jewel guarantees, unmerged) overlaps jewelry.js, work.js's odds words and the Banded Signet's bench.
## 2026-11-18 · lane/a-first-hours (audit A4 A5 A7 A8 A14 A16 A18 A19 A21)
1. *A tap the World names must be answered by the pane, or the hand cursor lies.* world-boot.js emitted `room` and `house` since the home landed; world-pane.js's SHOWS map answered neither, so every home signpost and room piece showed a pointer and opened nothing. The tap's window is now one pure function (world-pane.js tapWindowOf) a node test reads (world-town-home H), and the room-to-window row is data (house-layouts.js ROOM_WINDOWS: the Garden opens the Farm).
2. *Move a shared predicate down a layer rather than import in a cycle.* "A Rare is never Junk" needed hunt-ground-facts' isRareItem inside bag-model's kindOf, and hunt-ground-facts already imports bag-model. The Rare test moved into bag-model (it already reads MONSTERS); hunt-ground-facts re-exports it, so no importer changed. A V6 mutant that proved only a trophy DROP is Rare went vacuous (the crown is a Rare drop too): storage-view now carries a quest keepsake nothing drops.
3. *window-fit's rule 3 can leave a heading alone over a sticky foot.* A column that outgrows its window trims to a whole repeated box, and that box's heading can be the last thing above the foot (the summary's Back in town at 1280x720; the Tower's Climb box until the row got `rise`). Shared, the UI lane's: flagged, not fixed here.
4. *A burst of presses should merge, not race.* Storage presses made while one is out queue (storage-model.js queuePress/nextBatch); whole stacks of one direction go as ONE hr_bank_move_many (one rate token, one ledger row a stack, measured 13/13 on the local world).
## 2026-11-18 · lane/d-gold-sinks (A10: gold by band measured; Dawnsteel Tempering built from lane/d-temper-dawnsteel)
1. *Search the branches before building a design "ruled in principle".* I started a three-rung tier 7 from the plan's one line; the Coordinator pointed at ec9b3aa5a (11-16, never merged, 700 commits behind) with the whole design, its reasons and guards. `git log --all -S '<phrase>'` and a branch grep for the data name cost a minute; the rebuild cost an hour of revert.
2. *Bring a design, not its scaffolding.* The Dawnsteel commits sat on the unique-bands lane (temperTierOf, TEMPER_UNIQUE_*). Only temperLadder(track, tier) -> { rungs, pm } came over, without the band branch, so lane/d-armor-line-v2 extends the same function when it lands.
3. *A 2% effect is under one hour's dice on the settle.* Eight seeds of an hour at the Hold read +0.3% to +1.9% a blow for a full 2% Blows ladder (overkill is clipped off a kill). The play case proves both paths, that the rungs change the hunt and the Armor take exactly; the magnitude stays the unit tests' (the-mean-is-exact at 20 pm).
4. *A guard on a replay that stops early needs its new arm gated.* temper-buy's mutants replay up to the 02-28 files, before tier 7 exists; TB-DAWN runs only on the whole chain, or every SQL mutant would read "caught" by absence. Proof: Dawnsteel at a tier's 1% turns TB-DAWN red.
5. *Measured, not estimated:* the income dial is live (balance-sheet.js:285, the packs' gpFit; applied 11-17). Band gold for four lone lives to 110 is on the board ("2026-11-18 Gold by band"); everything (Tempering + six reforged pieces) is 1.04x to 1.37x the mean hero's band. The lone tank's 75-110 income is a third of the hammer's: Krell's Hold costs it 13k-26k g/h of food (designer).

## 2026-11-18 · lane/a-honesty-rescue (lane/a-compare-lines + lane/a-honest-lines + lane/d-coherence-fixes, finished 11-16, never merged)
1. *A rescue re-reads what the lane assumed, not just its diff.* lane/c-krell-uniques had since put the resistance on the card (`resistPm.<k>` keys); only the bane was still missing from the stat list and the compare. The bane key follows today's convention (`bane.<class>`), so the special catalogue's SA7 card check reads it by field and class.
2. *A measured warning carries the measurement's scope, and one rule for every ground.* "Bring a Healer" on the Barrows' Deadly was true at the floor and false from Level 60 (6 seeds a cell: 9.3 / 3 / 1.3 / 1 / 0 deaths in 16 hero-hours at 55 / 57 / 58 / 59 / 60, a Healer four 0 at every one). `healerTiers` became `{ tier: Level }`, said under the first Level measured at less than one death in 16 hero-hours. The same rule names Krell's Hold under 89 (6.7 / 1 / 0.7 / 0 at 85 / 88 / 89 / 90), which the 11-16 lane left out by a different yardstick (the sheet's bar of 9); the designer's Q4 "bring a Healer" (deadlyFourNeeds) now matches the page both ways.
3. *A forward catalogue file is still the cheap way to fix a server word.* Open Halls' announcer lines went in `2027-05-07-open-halls-words-live-events-catalogue.generated.sql` (the v0135 file is applied history); schema-drift, live-events (LE-CAT on the replay), apply-order-honesty and restore-census green with no baseline moved.
4. *A budget red can clear under you: re-read it after the merge.* The hunt-screen shard plan was red at my branch point (12 shards at 18.4 min), so HS-25's raw-row mutant was proven by `--only` and held back, as the 11-16 lane did; the set's 646a3f992 added a 13th shard, so after merging it is registered (111 mutants, every shard within 18 min).
5. *Left:* entry-gates EG-IDEM is red on the merged set and not from this lane (DISCOVERIES 2026-11-18).

## 2026-11-18 · lane/d-fists-phase1 (itemization plan §7 phase 1: two engine pieces, the hidden sample, measured)
1. *A sample hides behind one switch, not behind a missing source.* Real ITEMS/ABILITIES rows would have needed eight icons, two descriptions, three forward catalogue files and a PENDING_SOURCE row for content still being measured. `src/data/fists.js FIST_LINE.live` gates every table merge (items, disciplines, role keys, family skill, strikes); off, every generator's `--check` is unchanged and engine-parity holds its pins. The tool and the test plant a copy with it on (h1.js plant).
2. *Two settle instances of ITEMS.* play-ground.mjs imports items.js without `?v=`, so a test that edits the `?v=` copy changes nothing the settle reads. Swap the fixture's `P.ITEMS`.
3. *A boundary-only heal mutant can hide.* +1 HP in syncUnit at every boundary read the same under 10 s and 10 min cuts. The both-paths mutant is the wall-clock dice instead.
4. *The mana isn't the dial.* The fist's strikes wait on their cooldown and the fight: 8 -> 4 mana moved casts and XP under 1%. Measure which resource binds before tuning its price.
5. *Left:* the own heal emits no event (the analyzer and the HUD's regen line can't show it); bare hands still play the club list; Live Hand and Draw, tiers 3-7, Tower rows, drop homes, icons and catalogue files are phase 12 (CONFLICTS 2026-11-18 for the promise).
## 2026-11-18 · lane/d-late-items-rescue (lane/d-armor-line-v2's chain, finished 11-15/16, never merged)
1. *Measure the old cause on the new tree before porting its fix.* The throwers answered "a lone Mage holds Dangerous for profit"; since Dangerous brings six, the Roost and the Vaults already kill that Mage, and on Carter's Rest and the Ox Road the kit that makes it pay now breaks the lane's own "Normal stays clean" (a lone bow 12 and 9 close calls in 12 h). A what-if on the grader (`--what-if '{"monsters":{id:{"range":6}}}'`) A/Bs a data row on the same dice without touching src.
2. *A guard that passes everything is the first thing to check after a port.* `H2_WHY=1` showed every h2 mutant threw "Cannot find module"; the 11-15 fix sat unmerged. With real plants one roles mutant had gone vacuous (a dropped import).
3. *A hidden sample is not src.* dead-exports (11-18) counts a src/ file nothing runs as an orphan and its baseline only shrinks; AL2/WL2 forbid an importer. tools/balance-sim/staged/ satisfies both; the build lane moves the file with its first row.
4. *Today's engine paid a unique the tier-7 Dawnsteel rung* (it carries `tier: 7`): who-wins-where read +0.2-0.5% until `temperTierOf` came over. Any measure of a past-Dawnsteel piece needs the band reader.
5. *A rule's scope moves with the data under it.* The Vaults' "bring a Healer" holds on the uniques kit (no Healer 43 -> 7 across the band) and on the ladder kit even the Healer four dies (23.7 at 165): the pack carries both, and AW-25 now allows a line through the band's top.
## 2026-11-18 · lane/c-140-integration (set/v0.2.140's preflight reds)
1. *A ground rename is a cross-lane id change.* The Catacombs lane renamed `pauper_vaults` to `unmarked_catacombs`; the late-items rescue's staged rows still named the old id, so every ground fact read "no band / not placed" and temper-uniques threw on `HUNT_GROUNDS[g]`. The roster is unchanged (the same five monsters, Lime Sack poison, Snuff the Candles frost, a Human and a Construct), so the rename alone makes every fact true; grep the old id across tools/ and tests/ when a pack id moves.
2. *Give a shard plan headroom, not the bare minimum.* 26 shards read 21.9 min against the 22 cap and one more unmeasured mutant (booked at 286 s) re-reds it; 27 read 21.0.
3. *Build a refusal's extra field into the returned object* (`{ ...refusalOf(ans), bench }`), never assign it onto the typed value: the type ratchet starts a new file at zero.

## 2026-11-18 · lane/d-jewelry-2b (jewel guarantees rescued onto each piece's bench; Steady sized; post-140 audit C11)
1. *A rescue keeps the design, not the scaffolding it leaned on.* lane/c-crafted-jewelry served odds and dark-job visibility through a new `jewel_jobs` section and two generated tables, one row a rolled job in every envelope (O(jobs) each settle at 10x content). Since then the bench reads odds from the catalogue at the server-held level, and `features` already says which switches are on for an account. The rescue kept the data, the roll, the edge gate and the replayed-chain proof, and dropped the section: three 2027-05-16 files (activities, bench inputs, the switch row off), no new table.
2. *A gate's test fake must have the server's shape.* `features` sits beside `state` in hr_state_of's envelope; the DB mutant "reads it inside state" only shows on the ON path (G-VIEWED), never on G-OFF, where everything refuses anyway.
3. *Size a perk by its whole curve, not one cell.* Steady's gain under the Level is 1.4-1.7x its gain at the Level at every size from 15% to 70%: the plan's 3x is a shape question (a miss rises one point a skill level), not a size. Its real axis is melee vs the rest (bows and casters barely miss). 20% puts a melee hero 10 under at 2.9% with all ways at 1.3%, beside Keen 1.0 / Follow 1.1 / Surge 0.9 on the same harness. tools/balance-sim/steady-table.mjs replays it.
4. *A ladder that lists rows says a piece once per job.* Unlocks showed each crafted jewel twice (metal job + gem job, both `output` the piece) and would have shown five with the guarantees: ladderOf keeps its rows (AW-102's every-recipe-once) and adds `items`, one row a thing, which the window draws.
5. *Left:* the Kingsgrate Rivets pattern (a Rat King drop row in a live table, the gated reforge_steelgrate, and the server's learn path, which 2027-01-18-dead-surfaces-cut may have cut); the Hallmark/Fine words and the hidden Reforge heading (C11's other half, UI); whether plain earrings keep +1% crit.
## 2026-11-18 · lane/c-party-leave-stale-tab (full-game sweep A9 + A20)
1. *Close the leftover, don't teach fifty readers to look away.* A party of one with nothing to wait for (no hunt in its instance, no live invite, no listing) is no party: `hr_party_alone` is the one predicate; Leave, Kick and the sweep's lost seat close at the transition; the sweep's pass and `hr_hunt_after_start` catch the deferred cases. Never close under a running hunt: the instance's leader, hold seat and scaled level read the party row.
2. *Count the pushes before adding a write.* Closing the inviter's party inside a decline pushed the idle inviter twice (its seat row and the `declined` notice); PF-NOTICE caught it. Leave and the lost seat delete every seat in ONE statement (AFTER-ROW triggers see the whole statement), so each seat hears it once; a decline's leftover goes on the sweep.
3. *The server already sent the A20 fix.* hr-accrue's refusals carry the fresh envelope (envelope.js refusalBody, review C2) and the client threw it away. `_settled` now applies it (E7) and re-reads ONCE on any other refusal the server answered; the ad-hoc resyncs that re-implemented that rule (moveStorage, four priced verbs' wrapper, three unlock_buy call sites) are gone.
4. *A runner that drops an arm's reds when a later step throws hides a catch.* PF-ALONE's invite mutant "missed" because the next step threw on the invite the mutant had deleted; return at the check.
5. *Left:* module intents through `askVia` (farm, tally, carry, town, boss, loot, target, hearth, hunt-after) still each decide their own re-read after a refusal; one shared helper there is the follow-up.
## 2026-11-18 · lane/a-armor-slot-a11 (designer ruling 2b: undo B6, adopt A11)
1. *A rule that moves a worn piece must be a fixed point of one press.* Rule 1 (a bare slot takes any weight) then rule 2 (an off-weight piece moves to the chosen weight at its tier or higher) flip-flop over two presses when the bare pick is off-weight and a chosen-weight piece of its tier is in the bag (a heavy bow hero's bare boots: Leather, then Bronze). bestFor composes them: a bare pick off the chosen weight is followed by the move at once, and AW-21 checks the second plan is empty.
2. *Move only on a weight the player chose.* Rule 2 reads `chosen` (Tamsin's tally row), not preferredWeight: an inferred weight (the worn majority, heavier on a tie) would push a no-choice ranger's leather into plate. preferredWeight still settles ties and the bare-slot fallback.
3. *A trade is not an upgrade.* A move can lose numbers (Leather Gloves to Bronze Gauntlets: -1 Melee accuracy, -0.4% crit). The line names the cost (`costs`), and "Set bonus lost" reads the set's own crit (setCritOf), not the whole crit drop, which had called a piece's own crit a set bonus.
4. *The "dead" tie block was live again.* Under B6 every front was one weight; with a bare slot taking any weight it is rule 1's "a tie goes to the chosen weight", and the 11-04 fallback (none of that weight: the piece that guards most) is back for armor slots only (jewelry keeps "Keen against Surge is the player's pick").
5. *Left:* the outfitter comment in src/data/supply-basics.js ("the light pair are field-salvage finds") is in the engine bundle, so it rides the lane that cuts field salvage (ruling 4), not a client lane.
5. *Follow-up (same lane, after the apply):* the nine module asks named (farm, tally, carry, town, boss, loot, target, hearth, hunt-after) now hold the one rule (quoted-ask.js `afterRefusal`, also `_settled`'s and `quoted()`'s). session-core REFUSE-ASKVIA classifies every askVia call site and drives every `rule` one; 20 `own` sites (party 9, training 2, scaled 1, faction, hallmark, hero-color set, outfit, preset, storage, title, tower) are the next lane's, the table names them.
6. *Second follow-up:* 16 of those 20 moved too (party 9, training 2, faction, hero-color set, outfit, preset, title); their RE_READS lists and quote_changed loads are gone. Four stay `own` while other lanes edit their files (storage, tower, scaled switch, hallmark). A test stand-in with only `load` silently skips the rule: give it `resync` (hero-colors, setup-slots, titles did).
## 2026-11-18 · lane/d-itemization-rulings-1118 (the designer's rows 1a, 1b, 1c, 1f, 2a; the post-140 audit's C6)
1. *A ruling that moves a sample to a cell can move it onto a ground that does not exist.* Three of the four Appendix A cells (the Night Shift, the Old Guard, the Roost Mother) have no rows, so a `source` naming them turned every home, Level and element rule red. The grid became data (staged/morrow-grid.js) with one reader (`homeOf`): a planned place says `planned`, names no monster, and goes red the day the place is built, so the deferral expires on its own.
2. *At the anchor the line IS Dawnsteel*, so no weapon can stay under it and beat tempered Dawnsteel anywhere: Carter's Rest (floor 110) can't host a unique worn from its floor. WL5 now reads max(floor, the family's measured first Level), WEAPON_FIRST_LEVEL, held by WL10 like the armor line's AL10.
3. *Two fields for one concept will disagree.* The trolls are `cls: 'humanoid'` to the weakness table and `Troll` to bane.js (which reads `class`/`family`), so a Humanoid bane plays as nothing at Carter's Rest. Check the engine's resolver, not the row's label, before designing a bane.
4. *A re-size by ratio is not a re-size by the line.* The Visor at 64 x 138/125 = 71 read 1.0005 of the line at the Catacombs; 70 is the most that keeps its trade. Re-size with the guard's own measure.
5. *A field the engine never reads is a lie on the card.* The C6 melee pair on 52 bows, crossbows, wands and staves never moved a blow, but the card printed it and the doll summed it. SG-9 asks the engine's own profile (deriveProfile) which pair a weapon may carry.
6. *Re-measure a ruling's premise before reporting its outcome.* Row 1b leaned on "the Roost's lone sword reads 63.9"; on main it reads 58.8-59.6 in every kit, old plate or new (A/B on the grade's dice), while the move itself doubles the healerless Deadly four's tank deaths (9.3 -> 17.3 per 16 h). Plant the old rows as items and A/B them on the same cell: it separates what the change did from what the tree did.
7. *A shared scratchpad is shared.* Another lane ran my runner by name and truncated its summary. Scratch lives in the worktree's gitignored `.scratch/`, and a runner detaches stdin (`< /dev/null`).
## 2026-11-18 · lane/d-itemization-rulings-2 (the designer's answers: rows 2, 3a, 3b)
1. *A "first Level under the bar" needs more than one seed set near the bar.* 130 read 9.0 on six seeds and 9.2 on twelve, 132 read 9.7 then 7.8: pick the first Level from which every measured Level holds, and re-measure the band's edge on twelve.
2. *A set can arrive red in a guard you own.* The Catacombs' Platinum helm (a chest piece) out-won the Watchman's Helm in AL4 the moment it merged. The rule (chest pieces are the all-rounders, a unique is best in its case) already existed for the grade; the guard just had not been told.
3. *A last-resort fallback is the smallest fix for two fields that disagree.* `cls` read after `class` and `family` moves only the five rows with no other class; every other monster reads what it did.
## 2026-11-18 · lane/a-party-advice-glade (the party advice read groupFit 'solo'; lane/d-party-pace's "also seen")
1. *A hand tag that orders advice goes stale the day the balance moves.* groupFit 'solo' (the workbook's column) kept a party's advice off Wickstead and the Glade long after Tyler ruled no ground solo (11-16), so a four at 16-25 went to the Sewer at about half the Glade's pay, and at 26-31 BELOW its band with a note. A party's fit now reads the measured line the Party window already shows (PARTY_VS_ALONE, best tier, the mixed cell); the tag orders nothing for a party.
2. *Flipping the tag would have been the wrong fix.* 'both' on Wickstead sends a four at 8-15 to it (23k a head) instead of the Sewer (43k): the first grounds are walk-bound for a party on every tier. Play the alternatives before choosing the data fix.
3. *A relative line is a filter, not a ranking.* PARTY_VS_ALONE compares a party to its heroes alone on the SAME ground; at 45 the Warrens reads +40 and the Ford +15, yet the Ford pays the four 390k against 290k. Highest floor first among the grounds that pass the filter is what the settle agrees with (`tools/balance-sim/party-advice-table.mjs`, every Level played, three mixes).
4. *Advice that reads Levels needs a settle reading beside it.* party-advice-table plays every ground a Level can stand on, every tier, and says where the advice falls short; `--party hammer` reads the lone advice the same way (the Sewer's 63k against Wickstead's 39k is the Rat King hall rule, the designer's to rule).
## 2026-11-18 · lane/a-party-coach-card (the coach's party pitch; groupFit 'solo' retired)
1. *A lower layer gets a shell decision as a fact, not a copy.* The coach card lives in src/data and the advice in src/shell; the shell's coach facts carry `partyGround` (hunt-list.js partyGroundFor) down through tutorial-sections.js to nextGoal, so one function decides where a party goes.
2. *A label rename can trip a measurement pin.* level-curve C1 hashes groupFit, so 'solo' -> 'both' read as "content moved, re-measure (2-3 h)". Diff the pin's inputs on both trees first: here only the four labels moved (monsters, tier rows, lone pick and every catalogue identical), so the fingerprint was re-pinned with that proof instead of a re-measure that would replay the same seeds.
## 2026-11-19 · lane/d-rivets-learn (Kingsgrate Rivets step B: patterns learned per hero, hidden behind PATTERN_LINE.live)
1. *An item field can be an engine verb.* The b352 auto-unlock arms in hr-accrue's accrual.js (hunt, gather, artisan) turn any dropped item whose row carries `recipe` into the finder's recipe flag at once, never a bag row. The brief's `recipe: 'reforge_steelgrate'` measured 6 rare rolls and 0 items credited on 3 x 6 h; the pattern names its recipe as `teaches` and is catalogued through its gate. Grep the engine for a field name before giving data a field.
2. *Prove a hidden switch is hidden by identity, not by inspection.* ITEMS, MONSTERS, ARTISAN_RECIPES(_EVERY) and ITEM_DESC are JSON-identical to the set tip with the switch off, so no generator can move; the edge payload still moves by bytes (new imports in edge-packed data files), never by behaviour.
3. *A two-hero test must make the reader the second hero.* With hero 0 reading, a client that always sends slot 0 passes; making slot 1 the reader turned that planted defect red.
4. *A row added to a monster sits by band, not at the end.* The fold inserts before the first later-band row (the trophy), so band order holds and only the trophy's draw moves once live.
5. *Left:* the three b352 arms (dead since the cookbook cut, contrary to the per-hero ruling) are a backend edge lane (CONFLICTS 2026-11-19); going live is the switch, the pixel icon, gen-catalogues / gen-unlocks / the hunt catalogues, then an edge deploy. say-why is red on the set from lane/c-yard-stop (training.js:272), not this lane.
## 2026-11-19 · lane/b-tank-runes (Frost Slam + Shelter, the tank's party-only rune spells; the board's "2026-11-19 Tank rune spells")
1. *A refund that reads "any standing shell" spends another hero's rune as your mana.* Arcane Barrier refunded whatever shell stood, so a Mage recasting over a Healer's Ward (live today) or a tank's Shelter got their rune back as mana. Only the caster can say whose shell it is: `shieldBy` on the unit (abilities.js PERSISTED). That moves the world shape (one restart per running hunt at the deploy); engine-parity proved it moved nothing else: the timeline and tally chains held in all four pinned scenarios, only the world hashes were re-pinned.
2. *A status that acts as its strongest stack must let a stronger refresh lift it.* Chill has one stack and a refresh kept the first landing's scale, so with tiers a Graven slam on a monster a Chalked Hoarfrost chilled stayed at 30%. Non-ticking statuses now lift the refreshed stack (never lower it); ticking ones (bleed, five independent stacks) are unchanged.
3. *A guard that encodes an old ruling needs a named, ruled exception that enforces the new one.* area-moves-default held every unlock move ON its default bar (the v0.2.127 P1); Tyler ruled the tank runes OFF it. OFF_THE_DEFAULT_BAR names each with its ruling and is red both ways.
4. *Keep anchored lines byte-identical; add beside them.* Five mutant anchors in four suites sat on lines this lane touched (the alone filter, the Ward's shell, the area's landHit/afflict, the refresh line, the Challenge row's prefix); each new rule went on its own line, so no other lane's proof was re-aimed.
5. *Measure the A/B on the played profile with a slot hook, not a fork of the bar.* cell.mjs `addSlots` puts a what-if slot into the role's recorded bar after a named slot; the lone tank's base and both arms came out byte-identical on six cells, which is the party-only proof in balance terms.
6. *Left:* the two 32 px tiles are stand-ins (frost_slam = hoarfrost.png, shelter = protective_ward.png); the tiles are an art lane's.
7. *Measured (played profile, 6 seeds x 1 h, the A/B on one set of dice):* both spells cut a four's damage 7-26% (11-39% on the deepest rune the Level casts) and a tank+Healer pair's 15-24% (25-39%), Shelter the others' 20-62%, Healer drinks down; Level XP and kills 0 to +1% everywhere; the tank now drinks 0-54 an hour and pays 311-1,209 g/h on Plain runes (2.6k-15k on deeper); no party died in any arm; the lone tank is byte-identical with both on its bar (6 cells).
## 2026-11-19 · lane/d-audit-fixes-sim (the balance audit's fixes 1, 7 and 8)
1. *A harness key is an engine input.* The settle orders a party's members by key (accrual.js), and that order is who enters the world first, which tiles they take and who walks last. play-ground keyed `role + seat`, so every replayed party entered by role NAME; the Krell's Hold Lookout (shoots the hero farthest back at the pull) shot the replay's Ranger where the record had the Healer. memberKey now sorts by seat, as one player's heroes enter live (`user:slot`); BC-5 judges each seat's share of the damage, not only the party's sum.
2. *A party total within 3% can hide the wrong hero bleeding.* Calibrate per seat wherever the engine makes per-seat choices (aim, holds, heals).
3. *Skills come from a life, not a Level.* A career on the real engine (skill-lines.mjs) lands within 1-5 levels of every recorded hero's main skill; every-skill-at-the-Level read 13-16 high for a Deadly-party hero at 72. The lone line misses the Training Yard's Defense (Level 35 tank: 33 against 50 recorded).
4. *Grade a table on the hero it describes.* The pace of record is the plain hero's, so a lone hero on Normal is graded plain with a played twin beside it as the comparator for played parties and tiers; a rule's comparator must be the same profile as the cell it judges.
5. *Measure a default's cost on the same dice.* Flame Volley on the plain bow: +11.6% Level XP alone at 1-31 with net gold UP 5.3% (the kills pay the runes); the 10-29 "fifth of net gold" no longer holds. Spring Tide was already on the Healer's default; moving it up gained nothing.
6. *Left:* the pace of record (level-pace.json) predates the bow's Volley (+2-6 points on the quick grade's 4-way contract median); the Party window's lines stay the plain hero's (party-class-xp-line and first-week-bands would move to played together).
## 2026-11-19 · lane/a-tower-andy (Andy's 182-floor four on live 0.2.140: the freeze at the wipe, one floor less, no job after, "free keys")
1. *Read the refusal before the client.* The "freeze" was no long task (local world, a viewed four's wipe from floor 71: one 50 ms task at the end, no frame gap). hr_rejections had it: value_over level_xp {kills 0, level_xp 911} six times, then hr_hunt_forfeit ended every seat `server` at the last accepted boundary, so the watched wipe was never credited and no after-hunt plan ran.
2. *Two readers of "alive at the kill" must be one.* xp-share pays a kill's Level XP to the heroes alive at its sub-step; rewardSwing counted the kill (and split its coin and loot) on the world AFTER the swing. A hero who killed and fell in one swing was paid XP for a kill nobody counted for him. On the real settle: 6 of 120 Tower party deaths (L40/74, floors 30/60) proposed a refused window before, 0 of 120 after. Normal hunts hide it behind the window's other kills.
3. *A pinned seed is a brittle regression for an engine whose balance other lanes move.* The deterministic test is rewardSwing's rule on built events (the kill, its xp, the falls, in a swing's order); the real-settle scan stays a scratch proof.
4. *One window, two quantities.* The Tower window drew the hero at run.floor (the room standing) and its party at best_floor (the floor cleared): one less, always, not a lag. 2027-05-29-tower-party-floor.sql reads each climbing seat with the rule run.floor reads.
5. *A fuse is an automatic end too.* hr_hunt_forfeit_seat ended a seat `server` (resumes = true in hr_hunt_end_reasons) through hr_hunt_close alone, so a forfeited hunt never ran its plan; 2027-05-29-forfeit-plan.sql runs hr_hunt_resume after the close, as the settle does (FORFEIT-PLAN, both doors). Live: one forfeit event in 21 days, this one.
6. *String.replace eats `$$`.* Splicing a plpgsql body into a template with a string replacement turned `as $$` into `as $` (a `$$` is the replacement pattern for one `$`); splice with a function, `replace(x, () => body)`.
7. *Left:* engine-parity's warrens-4 pin is red on the set tip before this lane (211 -> 217 kills; identical fingerprints with and without this fix).
## 2026-11-19 · lane/b-factions-open (the factions switch files, the faction looks' art on need, the blind faction QA's fixes)
1. *A switch file excluded from the replay is never run by the replay.* schema-drift never executes 2027-05-26-faction-switch-qa.sql's self-check; prove it on the chain before the arm yourself (bootReplay upTo), then the arm over it, a second apply, and the parents re-applied over the armed row (.scratch/arm-proof.mjs shape).
2. *A set "loaded on need" has as many loaders as it has readers.* factionwear came in four ways: the World's scene sets (every OUTFITS sprite was an actor), the roster and Character window (outfitArt loaded every HERO_SET), the dyes (loadMasks loaded every MASK_SET) and the Hunts window's creatures (every ATLAS_SETS manifest). Find every reader of the list before fixing one; world-core A3 now holds the imports.
3. *A manifest fetched on need needs a routing table the client has without it.* WORN_SETS names each worn set's sprite ids, held to the built manifest both ways by world-assets [hero-set].
4. *An element built from a template belongs to the template's inert document until it is inserted.* A card's canvas.ownerDocument had no usable base URL, so the factionwear manifest URL threw and the faction faces never drew (CW-11 caught it). Hand the window's own document in; never derive a document from a node a rows() build just made.
5. *A paint signature must move when its art lands.* `!!MASKS` never changes once the first mask set is in; a `gen` counter of landings repaints every canvas once per landing.
6. *A callback fired while a boot function awaits can reach a `let` not yet declared.* The worn set's wake may run while bootWorld awaits its first scene, before `running` exists: wakeWorn is assigned once the loop's state is.
7. *Read the server before rewording a rule.* "No standing until done" was the screen's error, not the server's: during a swap the hero is still on its side, so its own grounds pay its standing and the new side's pay swap time only (the board's §6, hr_faction_credit). Words fixed, no server file.
8. *Left:* the arm (2027-05-27) is HELD until the Morrow Hills open (no live ground pays standing); #5 (Flamebearer's default crimson) and #10 (no weapon or shield on faction looks in town) are the art director's; the join lead line (#8) is the designer's.
8. *Merging second onto set/v0.2.142 (the sim lane's fix 7):* the conflict hunks were the release's ?v= bump on import blocks (this lane's imports kept, at 0.2.141), the sim lane's new conditions case beside OFF_THE_DEFAULT_BAR's comment (both kept, each comment over its own case) and the apply order. Apply order: 2027-05-25-volley-default-bar.sql, then this lane's catalogue, then its rune spells; the volley file replaces hr_hunt_role_rules alone and neither of this lane's files writes that table or a body it reads, so nothing is restated and no chain deepens. engine-parity was red on set/v0.2.142 itself (warrens-4 kills 211 -> 217: the bow's Flame Volley); the merged tree's timeline and tally chains equal the set's in all four scenarios, so the re-pin is the set's move plus this lane's world hashes. The set alone is 1,572 B over its edge ceiling; raised with that reason.
9. *A test that picks "the first locked row" assumed every lock is a weapon's.* hunt-screen HS-8 clicked the first locked spell and wanted "Requires a ..."; the tank's own Frost Slam (Melee 12) is now the first locked row in a low tank's list, a level lock with no weapon sentence by design. HS-8 now picks the first row locked by its weapon, and checks that a level-locked one says "Unlocks at Melee 12." with no weapon sentence (two new mutants, each caught). Found only by running the browser suite: the unit words test had both rules right.
## 2026-11-19 · lane/c-version-stamp (architecture audit item 1: the release stamp at publish time)
1. *Prove a codemod by identity before running it.* build(strip(tree)) was byte-identical to the stamped tree for 637 of 639 files; the two that were not (an `<img>` stamp inside a JS string, a stamp inside `new URL(…)`) were exactly the stamps the build could never write back. They moved to run time first (BUILD.cache for an asset, the importer's own `new URL(import.meta.url).search` for a module), and the codemod now refuses (CHANGED) any file the site would serve differently.
2. *Serve tests through the publish transform, not a copy of it.* Pointing the two test servers (tests/_client-harness.mjs, local-world) at the build's own per-file stamp left ~40 in-page tests untouched in both states: every page a test loads is the page a player loads.
3. *A stamp is an instance key in Node too.* ~90 Node sites appended `'?v=' + BUILD.version` to reach the engine's own module instance; on a bare source that is a SECOND instance. They read sourceQuery(root) now. And "write the what-if on both instances" became "write it twice on one" (balance-sim worker multipliers squared, two tables threw "already an item"): dedupe instances with a Set.
4. *A transitional rule needs a name for each state.* The source is `bare` or `stamped`, never both; cache-buster-guard decides by majority and names the fix for the minority (STAMPED: run the codemod; MISSING/STALE: bump), so a lane merging across the flag day is told which way to go.
5. *Left:* after the flag day, one small cleanup lane: drop the `stamped` halves (cache-buster-guard's stamped branch, bump's restamp, pack-edge's stripVersionQueries) and optionally inline sourceQuery to ''. The python static servers in .claude/launch.json serve bare source after the flag day (no cache busting, dev only): serve `_site` there.
## 2026-11-19 · lane/a-camera-framing (the UI audit's N10 hunt black band + the town camera; rides v0.2.143)
1. *A strip is not a panel.* The shell reduces each docked widget to a full-length strip, and the 10-22 hunt rule let the void fill a strip because "the panel covers it"; the party panel is 145 px of an 828 px strip, so the void showed below it. The hunt now holds the WHOLE view on the map's art (not the frame, which is only the room to centre) and lets only the hero's ring (its tile and the tiles touching it) pull it off: ring > no void > room > middle.
2. *Measure a camera rule on every tile before arguing about it.* Over every hunt map's fight tiles at the three sizes' measured insets the void showed on 44.9% at 1440x900 (the Mill Cellar 95%); now 8.4% (the cellar 47%, art-limited: its painting is 2-3 tiles past the floor, the analyzer 4.7 tiles wide). The ring's margin was picked on the same table (1 tile 7.6%, 1.5 8.4%, 2 14.1%).
3. *Some framings are geometry, not rules.* The Great Hearth is 390 art px; at 1440x900 the town's World over the action bar is 325. No camera shows its cupola with a hero on the first stand (two rows from its foot): the showpiece rule shows the chimney, banner and crest, and the whole top from two rows north or at 1920x1080. The last 50 px are the stand's (designer + a stations catalogue).
4. *Blend what the hero allows, not the wish.* Weighting a showpiece's raw aim (401 px away at the fade) ran the camera 3.6 px per px walked; weighting the hold-limited move keeps it under 2 (C10 walks four lines out of the framing in 1 px steps).
5. *A test that reads its tolerance from the constant it guards proves nothing.* C9 and WC-7/11 read the ring as the literal 1.5 tiles, so a HUNT_KEEP_TILES mutant reddens them; C10's box check restates compose's placement rule rather than reading artBox's output.
6. *A pushed pose is a walk, not a teleport.* The hunt scene steps a moved unit tile by tile, so a browser check on a new spot mounts it fresh instead of pushing a frame.
7. *A camera's first frame is another guard's model.* client-boot B-21 reads a new hero's phone view as a box centred on the hero; the showpiece moved that frame 104 px east and the town held the sheets the real frame needed. On a phone the World over the bar is 139 px of the Hearth's 390, so the showpiece frames nothing under half a landmark's height (product reason: no shoving the hero into a corner for a sliver of art), and the phone's frame is the one B-21 already models. B-21's centred box is still 23 px off the real frame (the hero sits mid-uncovered, not mid-canvas): pre-existing, flagged here, untouched.
8. *Left:* the cellar's residual void (a display-only surround or a wider painting), the first stand two rows north (lane C), the coach card at the cupola's edge (art director): CONFLICTS 2026-11-19.
## 2026-11-19 · lane/c-split-accrual (architecture audit item 7, second half: hr-accrue accrual.js, 2,473 lines, split)
1. *Split by copying the original's own lines, never by retyping.* A script cut each piece from line ranges of the saved original, so the only code edits are six added `export` keywords (nat, windowWaste, windowEnvelope, roundCarry, accrueGather, accrueArtisan); a comment-blanked multiset of code lines proves it (772 = 772). A differential harness then ran the old file (in a copied root) against the split one on the same inputs: 33,624 checks identical (the pure helpers fuzzed, 1,399 paying gather and bench windows, 41 hunts on every ground, called room, hall, yard, Tower and wing).
2. *Keep a door when 40 callers import one file.* accrual.js re-exports what its pieces own, so no edge file, test or tool changed an import; a piece imports only the pieces below it, never the door, so nothing cycles. The cost is the re-export lines; the gain is that an engine lane edits accrue-hunt.js or accrue-artisan.js, not a shared 2,500-line file.
3. *A text guard about "the engine" must read the engine, not a filename.* Six guards read accrual.js's text (SOURCE, SHELL inp.*, A17 reasons, finalWindow, the delta-key bodies, goal-counters' mutant copy). tests/_accrual-engine.mjs derives the engine from the door's own sibling imports (minus intents.js and hunt-seed.js), so a seventh piece is read the day it is imported, and it throws below six pieces rather than read a seventh of the engine and call it green.
4. *A mutant list mutant-anchors cannot read still has to be found.* 26 anchors went STALE in lists it reads; artisan-accrual's MUTATIONS (12), activity-intent's MUTATIONS (2), goal-counters (4), hunts-c1, catalogue-coherence C16b and two hearthfind fixture hooks were in shapes it cannot read. A scan of every test string literal against the ORIGINAL file, with where each now lives, found them all.
5. *The bundle can pay for a split's headers with comments that described nothing.* The six headers and per-piece imports cost +6.3 KB; the input contract's entries for fields the pointer accrual has not read since the hunt rebuild (fight, ammoCarry, hp, deathsLifetimeBefore, huntSession/Window/Secret, bestiaryKills; proved by the inp.* scan) and six dead imports (weaknessInfo, newHuntSession, makeBonus, EMPTY_PERKS, buffBonusFor, activeBuffs; each still reached elsewhere, the vendored set unchanged at 154 files) paid it back: 3,092,591 -> 3,091,939 bytes.
6. *Found, not fixed (not this lane):* boss-call --mutate escapes 2 (a loss that pays, a timeout that pays): their PAY_HERE plant calls `livingIds`, which lane/a-tower-andy renamed `livingAt` in src/core/hunt-rewards.js, so both THREW instead of planting. The plant needs the new name.
## 2026-11-19 · lane/c-delivery (architecture audit 11-19 items 1, 3, 4, 5, 9: boot-path ratchet, self-hosted fonts, minify, bundle, packs on need)
1. *A minifier's target can DROP syntax without a word.* esbuild at es2020 silently removed `{ with: { type: 'json' } }` from src/world/atlas.js's JSON import (the world would not draw). The delivery minifies every module twice (target and esnext) and any difference is SITE-11 red with the file's name; `supported: { 'import-attributes': true }` keeps it.
2. *A bundle moves import.meta.url.* Three modules build sibling URLs from it (glyphs, build-info, game-master-body); inside a chunk they would point beside the chunk. Each bundled module's import.meta.url is rewritten to its own original address (a site-root mark each output fills in for its folder), and a URL-loaded module is a bundle ENTRY (RUNTIME_MODULES) so it shares the chunks: one instance of every module. SITE-11 holds the list to the source's `new URL('….js', import.meta.url)` loads both ways.
3. *Read an import graph with the bundler's parser, not a regex.* The line-start readers miss minified code (every import on one line) and count a JSDoc `import('./x.js')` as a load. moduleGraph runs esbuild over the served files (metafile kinds); its entry keys come back as './src/…' (normalised, or the closure silently stops at the entry).
4. *A test tool that rewrites "the file that names production" breaks on a bundle.* local-world rewrote src/net/supabase-bootstrap.js by name; bundled, that config lives in a hashed chunk, so the page called production and the CSP refused it. It now rewrites whichever served module carries the ref, quote-agnostic, and still throws when a rewrite leaves the ref.
5. *Self-hosting a font moves the test pin too.* 37 page guards drew one face everywhere by routing Google's sheet; with the faces in tokens.css the pin swaps tokens.css's WEB FONTS block, and its faces come from the page's own origin because `font-src 'self'` refused the old gstatic pin (test-fonts' measured page now carries play.html's CSP, so that refusal is TF-2).
6. *Measured:* fonts before/after, same faces loaded (Alegreya Sans 400/700, SC 500/700, Cinzel 700), same glyph positions; 62 of 145,116 px differ on the sign-in card (antialiasing on the Cinzel title), 249 of 921,600 on the characters screen, 149 of 599,040 on Hunts.
7. *Left (not built):* packs on need. 13 data modules fold GROUND_PACKS synchronously into ITEMS, MONSTERS, HUNTS, HUNT_GROUNDS and WORLD_MAPS, which the edge and the client's live engine read synchronously; minified and gzipped the 9 packs are 31.4 KB of the 850.6 KB town path (3.7%). The safe split is the map (and ground pockets) of a pack ground behind an async loader the world and hunt view await, the catalogue rows staying eager. Two layering breaches stay too: hunt-tutorial.js -> core/member.js and -> core/xp.js are logic in a 1,348-line data module; the fix is to split its card engine into session modules (600 lines each).
## 2026-11-19 · lane/d-elements-6b (itemization phase 6b: Necrotic and Storm, the four-spell sample, dark)
1. *One switch, every table merges under it; the engine pieces stay real.* `src/data/necrotic-storm.js NECROTIC_STORM.live` gates the element list, the fixed rules, Withered, the Storm/Bone runes, the four spells and the class layer, each in its own home (elements.js, statuses.js, runes.js, abilities.js, monster-classes.js). With it off no table or generated catalogue moves (gen-catalogues --check green, engine-parity holds its pins); the heal cut, leech and mana back are code that reads rows, so they cost nothing until a row names them.
2. *Every way HP comes back goes through one reader.* src/core/hunt/heal-cut.js healTaken is called at the four HP-gain sites (spell heal, food, own heal, monster mend) and by the new leech; a mutant per site proves each is wired. Regeneration is deliberately not a heal (B1's list).
3. *Keep mutant anchors by moving the new logic, not the anchored line.* Food's cut lives inside `raise`, the own heal's on a new line before the anchored `hpMilli` line; the two anchors that had to move (the area hit, the monster mend) were re-pointed with the same mutant meaning.
4. *A cast that returns mana says so on its one cast event.* The effect runs with its events held so the cast event is written once with the mana KEPT (Magic XP is paid on it, as on a shell refund), then the held events follow in their own order, the order every other cast keeps.
5. *An element rule reads the HP the blow took.* A dodge or a blow a shield swallowed does neither rule; a guard lowers the damage, the burn and the Withered cut by the same percent because the cut's stack scale is the guard's taken permille, fixed at landing.
6. *Found, not mine:* tests/typecheck-ratchet.mjs is red on set/v0.2.143 for src/world/core/camera.js (5 -> 8) and src/shell/windows/hunt-summary.js (0 -> 1), neither in this diff.
## 2026-11-20 · lane/c-balance-guard (balance program 30-plan row L14: tests/balance-guard.mjs, report mode first)
1. *Reuse the harness by import, not by copy.* measure.mjs and gold-model.mjs ran their CLI on import (top-level dispatch, process.exit); both now export their pieces (refCell, rowOf, accountCost, MAIN; offer, BANK, lerp, levelAtBank) and run only as the entry (isMain). Every CLI mode printed byte-identical output before and after (cmp on model, price, both cost forms, all five gold-model modes).
2. *A sum does not read the cut; a low point does.* The settle walks the same swings at any window (TICK-1): bow, Healer and crossbow at Pyre Field read identical Level XP and kills at 10 s, 60 s and 300 s windows, 60 s about a fifth faster. Only cell.mjs's HP tracking re-anchors per window, so the guard's sums-only cells settle at 60 s and the low-point cells (G5) and every reference cell keep measure.mjs's cut.
3. *A ratchet needs a class for "on its way out".* G14 is red-mode from this lane, so every lever the data carries needed a class today; the cut list (food XP, charms, trophy multipliers, the relic boost) and the held companions are `cut` and `dark`, pinned by row count, so a new XP food row is red the day it lands. Carriers name the known homes; a name sweep over every src/data export catches a lever-named field in a new place.
4. *Plant on a clean row, or the proof is vacuous.* Most lines are already red today (Deadly does not bite, the yard runs ahead), so each selftest plant picks the first row that is NOT red on the clean measure and must turn exactly that row red; a plant with no clean row is a harness failure, not a pass. One plant goes through the real engine: Deadly's xpPm x1.6 by worker.mjs whatIf, Level XP read x1.60 at all seven points.
5. *Measured today (report):* Deadly's in-band low point 63-68% and 0 deaths in 128 hero-hours a ground; ten under the floor 41-49% and 0 deaths (D2 red); the fully invested four 2.95x at Hask's Ford; the gear pool cuts 3 to 13 times an armor step's damage (S6); the yard's +10 Melee is 0.49 lone hours of gold a 1% at Level 30 (under Tempering's 1.00); Krell's lone gold in falls 8% from Pyre Field. The harness four in the real Krell four's seats reads 0.83x its Level XP and kills and 0.51x its net gold.
6. *Left:* the economy-selftests budget (CONFLICTS 2026-11-20, the Coordinator's); four PROPOSED lever classes for the designer; G13 and G15 print "not built" until L20 and L47; G16 reads per-player-cost's fixtures until L11's Krell, Tower and town fixtures exist.
7. *(Plan audit follow-up) A calibration line should gate, not sit beside.* K1 read the harness four at 0.83 of the real one's XP and 0.51 of its gold while G3, G5 and G8 judged that same harness red or green. Lines read on the harness's party now carry a `gate` and print "uncalibrated" (never red, never an exit) until K1 is inside 0.9-1.1; a selftest control proves a planted x1.6 four stays uncalibrated, and every gated plant opens the gate first.
8. *A typed table is a citation; a played life is a measurement.* G9's bank now comes from `life.mjs --policy rec` (445k at Level 32 in 55 h, against the board's typed 371k), so the ruled 400k slot reads 0.90 and passes; the same life gives G20 its slot-2 weeks.
## 2026-11-20 · lane/b-end-card-sell (balance program L03: the end card sells junk, "Always sell these", Next buy walks the whole shelf, a Blessing's line)
1. *A new bulk press reuses the old rule, it never writes a second one.* The card's "Sell junk for N" is the plan's Sell stacks plus bag-model.js lootToSell (the Shop's own Sell all junk set), so the card and the Shop never disagree on what junk is. The 11-11 "never a second junk-only rule" note still holds.
2. *Amplifying a press finds the bugs under it.* kindOf filed the Hall Key (`opens: krells_hold`) as junk, so the Shop's Sell all junk already sold it; the end card would have sold it after every Krell hunt. A key (`opens`) is now never junk (T7 + mutant).
3. *A per-item RPC in a loop has a budget.* hr_loot_rule_set shares hr_rpc_gate('hunt') (30/min) with Hunt again; "Always sell these" sends at most 12 a press, together, so their re-reads ride the read gate's single flight. When L21 (loot by kind) lands, the press becomes one kind rule.
4. *A shelf is readers, not an if-chain.* next-buy.js SHELF: one reader a sink, each answering its own rungs in its own order, then the cheapest the purse covers, else the nearest with "Need N more". Gear and findPiece stay ahead (the designer's power-first order); a new sink is one reader.
5. *A world walk checks the card against the server without a second model:* the same module run over hr_state_of (what hr_load returns) must give the card's exact line; the account wallet and player_inventory are the money check (tests/end-card-world.mjs).
## 2026-11-20 · lane/c-tohit-ratio (balance program L15, engine batch 1: to-hit as a ratio of two ratings; Tyler ruled 21-1, 21-2, A-1, A-8)
1. *A rule's constants live in data, its arithmetic beside them.* The ratio, its base 20, its rails and the reference hero are one data module (`src/data/to-hit.js`): `combat.js` rolls with it and `balance-sheet.js` authors with it, so data never imports core and the two sides cannot hold different numbers.
2. *A generated table needs its generator and an in-test comparison, not a hand-typed copy.* `REF_HERO` is `tools/gen-ref-hero.mjs`'s; `tests/balance-sheet.mjs` re-derives it in-process and compares row for row, and its mutant moves one cell.
3. *Port hand rows by behaviour, not by field.* 118 hand rows had no role; each got the aim and evasion that land its old chances on the reference hero of its Level (both ways), so every row changed only its slope.
4. *A ratio removes cliffs both ways.* Over-Level heroes and shield guard protect less at Levels 10-60 (the Glade's top tank landed on 32% -> 53%); in band at 50-105 heroes take 15-25% less (the old 85% rail is gone). Guards that pinned old-engine snapshots ("over 90", a Level-31 lone Deadly fixture, mutants leaning on the 85%/95% caps) were re-read against the rule they guard, each with its measurement; the design question went to CONFLICTS.
5. *Every pace measured on the engine moves with the engine.* Drop paces, Hearthfind odds, the scaled-hunt XP dial, the Tower heat and the gentle grounds' tier rows each had a guard that read red; each re-fit is the smallest number that puts its guard back in band, stated in its own comment, and every server catalogue that carries one is a forward file (1020-1023).
## 2026-11-20 · lane/c-rules-in-node (architecture audit item 8: rules proven in Node, not the browser)
1. *Rank by job-seconds on a full sweep, not by a release run.* A release proves only what its diff touches, so its step times hide the proof. Nightly 44730692384: hunt-screen 16,400 job-s (13 --mutate shards), client-boot 4,930, perf-budget 4,866, tally-window 4,131, boss-call-window 2,863. perf-budget measures the page itself (fps, heap, DOM, requests): nothing in it is pure.
2. *Move the proof, keep the page rule.* A page rule reads on screen what a pure module computed; its assertion costs milliseconds inside a page that boots anyway. What costs is a mutant planted in that module re-booting Chromium and walking every rule before the catching one (hunt-screen: up to 249 s each). The Node half runs the same rule ids, in the page's order, through the readers the widgets call (slotWhy over whyFacts, tableOf, sendPlan, tallyOf, AccountSession.roster), so each moved mutant is caught by the rule the page named for it (the sidecar, or the nightly's log where there is none): 43 moved, 43/43 the same rule id.
3. *Checks that only borrow the page as a runtime move whole.* client-boot's B-20 legalHtml/readLegal ran inside page.evaluate; tally-window's TW-9 source scan, TW-18 stylesheet scan and the TW-15/TW-17 pure block ran beside the page from the repository root, so their mutants were caught only by a whole page run.
4. *guard-hygiene reads the --mutate branch in the guard file.* A shared runner that branched on argv made three guards "vacuous" and the helper "a proof never run"; each guard now hands `mutate: process.argv.includes('--mutate')` to tests/_pure-guard.mjs.
5. *A planted guess can throw instead of return.* tally's suggestedWeight with a forced weight and no role throws in t(); the rule wraps that one call and reads a throw as the guess it is (the verdict would score it HARNESS).
6. *Left:* hunt-screen keeps 13 shards at ~13.2 min booked (was ~18): about three could go (~6 job-min of setup and clean control each), a hand edit of smoke.yml's hand-written shard steps, the Coordinator's call. tally-window --mutate runs every rule for every mutant and scores its first fail line's first word (a HARNESS line would read as a catch): pre-existing. mutant-gate --selftest MISSES "a ?v= bump is a changed line" on set/v0.2.144: play.html has no ?v= stamps any more, so the probe's bump changes nothing (not this diff).
## 2026-11-21 · lane/c-lane-tests-light (lanes prove what a release proves)
1. *One filter, every caller.* `releaseScope(changed, how)` in `tools/mutant-gate.mjs` is what a release proves of a diff under smoke.yml's `HR_RELEASE_PROOFS`; the gate's plan and `preflight --proofs --as-release` (guards-for's lane default) both call it, and the local side reads the switch from smoke.yml's text (`releaseProofsOf`, CRLF-safe: a Windows checkout is CRLF). Flip the switch and lanes follow with no edit.
2. *A bare dispatch on a lane is the full sweep.* `gh workflow run smoke.yml --ref <lane>` with no range runs every proof (decideMode). `guards-for --remote` dispatches `-f rehearse_range=<merge base with the set>..<HEAD>` instead: run 44853569801 logged "a rehearsal of df6f825e6..62e0e4638; 3 changed file(s); 5 guard(s) touched", 72 jobs in 29 min, every other proof SKIPPED.
3. *A step with no `if: !cancelled()` hides behind any earlier red.* On that run the "Mutant gate" selftest step was SKIPPED because the set's dead-export census was red first; green elsewhere said nothing of it.
4. *A flag day can leave a fixture vacuous.* The line-view selftest bumped `?v=` in play.html; the source carries none since 11-20, so its mutant was MISSED. The fixture now stamps the page with the build's own `stampPage`.
5. *A solo proof can wait on another lane.* guard-anchors --selftest runs lane-done, which waits on the machine-wide lane-done lock; another lane's lane-done held it 3 h, so the proof sat NOT JUDGED at preflight's 20-min limit and left its plant in src/session/envelope.js (restored with git checkout).


## 2026-11-21 · lane/c-progression-grid (balance program 50-standards step 1: the harness)
1. *The stamina day is the server's, played.* `tools/balance-program/stamina-day.mjs` drives three heroes through 48 h on the replayed chain with no browser: the local world's auth and REST shims by `fetch` (`/auth/v1/signup`, `/auth/v1/token`, `/rest/v1/rpc/hr_create_hero`, `hr_hunt_enter`), time by `world.wait` (hunts and town rest move together). Free two starts 12.02 h a day, free one start 8.0, Premium one start 12.0, every end `stamina`, no refill. Two traps: `hr_create_hero` refuses `p_colors: null` (`bad_colors`; pass `BASE_DEFAULT_COLORS`), and the local world turns `beta_premium` on, so a free hero needs it off.
2. *A kit is a rule plus `also`.* `grid-kit.mjs kitFor` resolves the whole set in the main process and hands the worker `gear: { ...registration opts, accessories: true, also: <every slot, null for empty> }`, so the worker wears exactly that set whatever its own picks; `uniques: true` rides along whenever a staged row is worn (gear.mjs registers staged rows only then). Rules come from standards.mjs GEAR_STATES (pluggable: `loadKits(root, { states })`), so the selftest moves a kit by moving a rule.
3. *Projection reuses what-ifs, writes nothing.* Placeholder grounds are the Catacombs' roster re-statted by `formulaStats` at the floor (the template's own rows ARE the formula's at 165: `selfCheck`), its tier rows by `tierRowFor`; the projected gear line is the Dawnsteel row with its numbers moved to `lineWeapon` / `lineArmor` at the band, all as one worker.mjs `whatIf` (monsters, tiers, items), restored after the cell.
4. *A cache needs a hash of what moves a cell, not of its file.* progression-grid.json's `inputHash` covers tracked files only (`git ls-files`, so a local `out/` folder never reads as a change), the engine, data, cell runner, kit, projector, standards and advice, plus the SOURCE TEXT of buildCell / planCells / cellRates; progression-grid.mjs's report, packing and CLI can change without staling a 27-minute run. Packed (rows of named fields, kits rebuilt from the rule) it is 744 KB for 1,363 cells, from 2.9 MB plain.
5. *Deaths need their own sample.* At 2 seeds x 2 h a lone seat has 4 hours; one death reads 250 a 1,000 h. Every death band and `holds` prefer a cell's `deaths` block from `progression-grid.mjs --deaths` (4 x 8 h, a rotating third of the harder tiers, about 9 worker-hours), and print `thin` otherwise. Only one checkpoint's third has been played.

## 2026-11-21 · lane/c-engine-reds (next run 44863151394's four behaviour reds, on set/v0.2.144)
1. *Read which run printed the ✗.* world-tick-perks-parity's "✗ P3 THE TICK UNDER-PAYS THE PERK" was the `--mutate` run's planted defect (the perks read removed), which the gate needs red; the plain run above it read "✓ P3 146 == 146". db-replay-8 failed on level-curve C1 alone.
2. *A calibration must not contain work a JIT tier makes cheaper.* per-player-cost's unit had a tight integer loop that ran 110-125 ms until V8's optimizing tier replaced it mid-run, 15-31 ms after: one CI job read 141 ms and 90 ms while the settle read 1,791 and 1,892, and the CONTROL went red on a halved cap. Interleaved on one PC, the tree that wrote the baseline read red on its own baseline. The unit is now SQL + JSON (the settle's two kinds), median of seven, held by a three-readings arm (old x1.86-2.01, new x1.07).
3. *Bisect a balance red with archived trees, not worktrees.* `git archive <sha> src tools tests supabase package.json` into an untracked folder inside the worktree resolves node_modules from the repo root; the guard's own exports (fightOnce, calibrate.run) then play the same cells on each tree. Two trees either side of unrelated merges reading identical to the digit proves those merges moved nothing.
4. *A formula change owes its measured shift to every guard that pins real play.* balance-calibration's DECLARED_SHIFTS: the to-hit ratio and the spell rule, each measured before/after on the guard's own replay, per ground. The balance guard's K1 compared the harness on today's engine with the real Krell four's v0.2.142 numbers, so the two formulas read as the harness closing on real play (Level XP 0.83 -> 1.06, the gate opening on an engine change). `model.mjs REAL_KRELL_FOUR_SHIFTS` restates that hunt on today's engine (measured on K1's own cell; gold rebuilt from income and store, not a ratio of nets), and BC-7 holds every Krell declared shift to its twin there.
5. *Left:* level-curve after the re-measure is C2/C3/C5 red (Level 100 in 538 h against 600; the ladder pays 11.6% over the contract at Level 50). The cause is the two formulas, not content; the re-fit belongs to the 11-21 standards (the Level table timed on a MID four), not to the old lone targets.
6. *A --write absorbs every rise inside the band.* per-player-cost's re-pin for a unit change took the Thicket's journal rows 48 -> 57 with "nothing rose". When only the unit moves, only the unit's numbers move; the counts keep their pins.
7. *A claim that can only be checked one way escapes the other way.* boss-hall-advice proved the card's food WINS, never that it is the floor; once the spell rule made Salted Lobster win every party, the Lobster mutant escaped and the card billed every hero 432 gold a bite for nothing. HA-FLOOR plays one food cheaper and needs a party to lose there; the card now says Lobster. A formula change that makes content easier turns "enough" advice into over-asking advice, and only a two-sided rule sees it.
8. *Under the formula-layer ruling a balance red caused by a formula stays red with a note* (CONFLICTS "reds waiting on the overhaul": level-curve C2/C3/C5, party-class-xp-line), and only advice and guard truth are fixed in a reds lane.
## 2026-11-21 · lane/c-balance-matrix (40-formula-brief sections 5-7: the regression framework, phase 1)
1. *One cell builder, one judge.* The matrix plans every cell with progression-grid.mjs `buildCell` and judges with grid-derive.mjs `judgeGrid` (per way), so it is a superset of the grid, not a third harness; the solver's ground-rates.json is its `grounds` block (atlas/measure.mjs delegates). The old table played the harder tiers without the tier row's pull (no `density`), which is why it read 0 lone Deadly deaths.
2. *A what-if on source, not on rows.* `--diff` plants a scratch copy (h1.js `plant` plus the settle, the advice and the formula writer), scales knobs.json's numbers one edit a line (knobs that share a line compose, two on one number multiply), re-writes the monster rows from the formula in a child process (matrix-regen.mjs: the game's own `gen-ground-stats --write` stops at the first ground-pack row), and forks the real worker on the copy. An empty patch plays identical metrics: the selftest's identity proof.
3. *Time under a share of HP needs the trace, so it lives where the trace is.* cell.mjs and the lab twin (parity green) time every hero under 30% and 10% of max HP (stats.mjs `underInto`: never after a death, capped by the hunted time), total regeneration, damage by target kind and time to kill by kind. Additive: every old field equal (probe and parity), but the grid's inputHash moved.
4. *The calibration row splits the gap.* Real Krell four (11-20), the recorded heroes on the engine, the harness heroes in the real four's ways, the harness four: the real ways at Level 79 read the real damage split (front 72% against 69%, healer 26% against 28%); the harness four with a sword-and-shield tank puts 96% on the tank. V4's cause is the seat the harness sits, not the engine.

## 2026-11-21 · lane/c-balance-matrix (phase 2: Balance Lab v3 and the GitHub sweeps)
1. *A dispatch-only workflow must live on the default branch.* `gh workflow run balance-sweeps.yml --ref <lane>` answers 404 until main holds the file. balance-sweeps.yml also starts on a push to `balance-sweeps/**`, which only a deliberate `git push origin HEAD:refs/heads/balance-sweeps/<lane>` makes. One job a knob at about 9.5 min on a 4-core runner (4 steps x 136 s); the matrix hash read on Linux equals Windows', so the committed subset cache serves every job's baseline.
2. *One cell, three readers, one proof each.* The browser plays the matrix's own cells: cell.mjs `resolveOnly` answers the seats it would field (through the worker pool: a second cell runner in a process that loaded the kit builder registers the staged rows twice), lab-core plays `cell.resolved`, and parity.mjs proves the bundle against the worker (v3resolved), against the scratch copy under knobs (v3knobs), the formula's rows against matrix-regen (v3regen) and the page's metrics against cellMetrics (v3metrics). Each mutant is caught.
3. *A knob changes the plan, not only the play.* Under a formula knob a PROJECTED cell's placeholder rows and every harder tier's pull change, which the matrix gets by planning on the copy's own data (`dataView`). The bundle re-derives both at play time (grid-project placeholderWhatIf, the live tier row's pull); without that, LIVE moved 0 of 10 projected cells for monster damage.
4. *Knob numbers read at bundle creation.* build-v3 rewrites each knobs.json pick into `__hrK([ids], "text", float)` and wraps the registry in a factory, so a worker created with { knobs } is one setting of every knob, with knob-rules.mjs knobValue's rounding (the scratch copy's own).

## 2026-11-21 · lane/c-balance-matrix (phase 3: the proposed game against its targets)
1. *A proposal set is one patch.* `proposals.json` is the one registry (modelled: patch or derived reading, label, ships-with, excludes; not modelled: why; frame rulings that retire bands from the page). `composePatch` joins edits in registry order and refuses an alternative stacked on what it replaces; `--base proposed` plants the set once and every run, cache, sweep and build stands on it.
2. *A knob on a proposed game moves the proposed game's line.* patchEdits plants the patch's own edits FIRST and finds each knob on the text they leave; a knob whose line a proposal rewrote away is `KnobGone` by name. Before, a knob step on a base whose edit touched its line was built from today's line and the plant's exactly-once anchor refused it. Mutation proved in the selftest.
3. *Derived patches are measured in their ruled order.* R12 (kill reward from a reference kill-health line) on the proposed game without R12 and R13; R13 (Level law: ruled hours x the pace seat's measured multiple) without R13. A merge that moves cells (skill-lines) means re-deriving before the cache and the sweeps.
4. *An instrument check stays on the instrument's tree.* "Is the simulator true?" plays the harness on the tree the real hunt was played on, never on a proposal set: a design comparison and a measuring check are different questions.
5. *A toggle is a diff on the proposed game.* Each proposal's effect is the proposed game without it (or with an alternative in place) against the proposed game, flagged by its own targets (into band / out of band / moved a band it did not target). One GitHub job a toggle and one a knob (`--sweep-jobs`), joined by assembleSweeps.

## 2026-11-21 · lane/c-balance-matrix (the critical review's step 1: fix the measuring tool)
1. *A rule the harness bends is a rule it measures wrong.* cell.mjs re-entered a hunt after every death (59 deaths an hour on one probe) and booked at least a minute a hunt. `deathRule: 'real'` plays one hunt a seed with dropEnded: a dead hero stays home, the rest hunt on (27-1 amended) unless `endTogether`; each hero carries wallHours beside hours, and XP after deaths reads over the time offered. Legacy callers keep 'reenter' by name; buildCell (grid, matrix, rates) plays 'real'.
2. *The store bill was a shopping fault, the seat fault a lineup fault.* Casters one rune tier under their Magic and the healer's heals on Chalked brought the bill from 1.87x to 1.14x real; a shield tank in front takes 94% in any seat order, the real four's hammer-bow-mage-healer reads 0.697 / 0.293 against 0.691 / 0.285. Measured on the calibration cell before choosing.
3. *A seam the engine lacks is a scratch patch, not game code.* Talents ride m.perks.talents through four seams planted on the scratch copy (perks.js permanent damage, member.js def, maxHp, maxMana); a tree without the hook plays them as nothing (selftest proves both). Linger and the unlocks stay NOT MODELLED.
4. *A harness rule change re-reads every guard that read the old rule.* Two old selftest arms assumed re-entry (damage taken in a cell that now dies at once reads zero). They now read the death as a death, and every new arm was mutation-proved.

## 2026-11-21 · lane/a-no-fight-strong-four (the balance pass's "No hits landed" on a strong four)
1. *A no_fight end on a party that can still fight is an engine stall, not a reading.* Two causes, both in the one engine (src/core), both reached by the server's settle, viewed or not. Probe: a hook on the cell runner's onWindow decoding `out.world` (world-state.js decode) each 30 s window, printing phase, route index, the quiet clock, every hero's tile and target and every pack's state; the stall read at once as "travel, route 0, quiet 594 s, leader boxed".
2. *Passing through (Muster Barrows, Deadly, a full box).* respawnPacks brought the Long Barrows back while the leader walked over its ring heading home from Hask; placeRow keeps off hero tiles, not their neighbours, so the eight ringed him against the barrow wall, and travel only ever pulls the route's pocket. Fix: a pack that is not the route's next pull waits while a hero stands on or beside its tiles. The route's own pocket never waits (a ring on its leader is pulled by travel's walled rule), so no wait can hold a party up (awaitPack's leader waits at its own next pocket). Today's tree and dials, a mid four at Level 75: 2 of 2 seeds ended no_fight within ~3 h; fixed, 8 h of 8 hunted.
3. *A target that walked out (Wyvern Roost, Dangerous).* A death stops the swing (world-step.js), then the dead member's boundary runs leaveHero, which nulls every monster target on it; a monster with no target is not engaged, heroes pick only engaged ones, and chooseTargets turned only engaged monsters whose target fell. The Ledge Wyverns on the fallen hero stood idle in an aggro'd pack for good. Fix: chooseTargets also turns a living monster of a pack in the fight that holds no target (aimOf, as for a fallen target). Reached only with the "Leave if anyone leaves" box off on a survivor (live default on; the 27-1 amended default for own heroes is off).
4. *An invariant enforced twice makes a mutant equivalent.* pull-cycle's "only one monster aggros" stopped biting (the rest of the pack is turned onto the party in the same sub-step); replaced by "the pull turns the pack on a hero who did not pull it", proved caught.
5. *Before/after against an archived base, not a stash.* `git archive origin/set/... src tools tests supabase package.json | tar -x -C .nf-base` beside the lane; the same cell JSON played on both roots.
6. *Handoff (matrix lane):* every R0/R2 cell whose hunt ended no_fight measured the stall (5-52% of the time offered hunted, zero deaths), not the tier; re-play them on this fix. A cell that ends no_fight should read as a harness red.
## 2026-11-21 · lane/bl-baseline (balance baseline BL-1: the pinned snapshot, the coverage report, the regression framework)
1. *Measure a pinned tree by laying the harness over it, not by pointing the harness at it.* The set's harness reads data from its own ROOT in many places (loadGridData, loadKits, the skill lines, the calibration fixtures); a `root` argument reaches only some of them, so a pinned tree read "through" it leaks the harness tree's data. baseline/tree.mjs exports the game commit (`git archive`) and copies the harness paths over it, so ROOT is the game tree and both sides of a comparison run one harness.
2. *Some game data lives in a tools folder.* The designer's staged item lines (tools/balance-sim/staged) are what FB-8 re-cuts; an overlay of tools/balance-sim would have measured the candidate with the pin's lines. TREE_OWN keeps each tree's own copy and the harness hash leaves it out.
3. *A scenario list is pinned, never re-derived.* The spec (open grounds, the live top, the C-2 rows) is read once from the pin; a candidate that opens a ground plays the same characters and reports the cells whose advised ground moved.
4. *Keep one value a seed, not a mean.* Every outcome is stored per seed (8 seeds), so every number carries its own standard error; deaths are pooled counts read as Poisson rates.
5. *A large archive on a Windows stdin pipe ends early* (spawnSync EOF). Write the tar into the folder and extract it by a relative name (GNU tar reads `C:\` as a remote host).
6. *Two judges for one change is a semantic conflict.* Tyler ruled the current game's rulings are not targets; the regression reads BL-3's new-game targets (schema in 08-regression.md section 4) and plain movement elsewhere, while the matrix's --diff still reads standards.mjs bands (CONFLICTS 2026-11-21).
7. *Re-pinned mid-lane:* the first pin (v0.2.143 + the two engine fixes) was replaced by the overhaul start (set/v0.2.144 at 861ae52e3); the v0.2.143 branch I had pushed was deleted (nothing else used it).
8. *A cell builder can carry proposals.* buildCell laid the sitting's S-5 Blessing ladder on every cell, so a "baseline of the game as it stands" halved deaths past Level 100. Strip proposals in the baseline's plan hook and prove it with a played death (5b); scan the builder for the next one before trusting a "today" run.
9. *A harness that types a game rule a second time is blind to that rule.* The death price lived in standards.mjs and in src/core/action-rules.js; a death-cost variant moved the engine and no reader. Readers take the tree's rule and refuse a view without it (9m, two mutants caught).
10. *A text rule on tools/** corrupts a .gz.* `tools/** text eol=lf` rewrote the committed results' CR LF pairs (22 bytes, gzip invalid). `*.gz binary`, and a selftest that decompresses the committed pin (10).
11. *Reproduce the whole run, not a sample.* Two full GitHub runs 3.5 h apart on different runners matched in all 1,353 cells and 573,672 seed values; the determinism job alone (16 cells) would not have shown a shard-order or runner dependence.
12. *Read the value, not the verdict.* BL-3's targets name standards bands as READERS; storing each reader's value at join (status dropped) lets the regression judge BL-3's range on the tree that played it, without the old ruling's range.
13. *Left:* the gear curve past 110 reaches no cell (no item reads it; the kits past 110 are the staged rows and the projector's line); the pin predates the engine's sustain block, so mana starvation stays unread; the matrix's --diff still judges against standards ranges (CONFLICTS 2026-11-21, half resolved).

## 2026-11-21 · lane/lab-p2-readers (Balance Lab phase 2: readers, sustain counters, findings, experiment records)
1. *A counter the settle never asks for changes no hunt.* The tally's `sustain` block (src/core/hunt/tally.js) counts only when `roster.sustain` is true. The settle's analyzerOf asks for none, so engine-parity held with no re-pin, and a window whose only news was a mana wait still makes no hero entry (an analyzer that read null would read zeros). Proof by planting `sus = !!roster`: the case goes red.
2. *Regeneration is the one number that closes a window.* Every other HP move on a hero is a `dmg` or a `heal` of the HP it moved, so with anchors (the unit book's HP at the window's start, the settle's at its end, 0 at a death) regen = end - start - heals + blows, to the HP. A test-only plant in tickHeroes counted what it gave: equal in every anchored window. A silent heal reads as regen (only that counter catches it). A silent blow reads negative and is refused. The window a hunt ends in for another reason has no end HP in the answer (the hero goes home whole): its time is booked `regenUnreadH`.
3. *A browser twin doubles every read.* cell.mjs has a twin in tools/balance-lab/lab-core.mjs, and the page's liveMetrics is a third copy of METRICS. Parity caught both. The sustain reads live once in tools/balance-sim/sustain-reads.mjs (allowed into the bundle in build.mjs) and every copy calls it. A reading constant the client owns (the death explanation's 10 s) moved to src/data/hunt-tuning.js, since the bundle may not reach src/hunt-view.
4. *The first planted fault found the model, not the engine.* A heal cut moved dps, killsPerH and healPerH, which no path declared (EX-0002, refuted as written). O-DPS and O-KILLS now read +huntedShare (a hero whose hunt ended stops). O-HEAL reads -heal.cut, not +healCast: "+healCast" broke six sweep signs (a stronger hero heals less because it is hurt less). The sweeps' sign match went 251/257 to 262/268 with no new miss.
5. *Findings need ids that ignore values.* An id is the reader and the row's scope, hashed (lab-report.mjs), so a finding whose number moves stays unchanged. The heal cut against the base pin read 13 new, 7 gone, 134 unchanged, agreeing with an independent row count on every id (EX-0003).
6. *Write the record before the run, and keep the run deterministic.* experiments.mjs refuses a result made before its hypothesis. The model fix came after EX-0002's result, so the fixed model got its own record (EX-0004), and EX-0002's result was re-read on an archived tree at the hypothesis commit.
7. *Left (named):* storing sustain for the player's report is a fourth analyzer section in the settle's commit (a database change, not made). A drink's mana over time and natural mana regeneration carry no event. The reference bars almost never wait for mana, so manaWaitsPerH and SUST-4 read 0 until a bar policy that can starve exists. The headroom reader puts the Level curve past 2^53 - 1 at Level 63,244, which is the math lane's. Seventeen targets wait on named work (`until` in targets.json).

## 2026-11-22 · lane/a-ci-reds-144 (run 44979114749's nine red jobs on next)
1. *A known red hides the rest of its step.* `bash -e` stops a step at its first red. level-curve (T-02, red by design) is the third of 23 commands in "Core model", so start-kit-pace, balance-sheet, ground-pack --fold, scaled-hunts, gen-level-curve, hearth-fuel-rate and the rest have not run on a push to next while T-02 was red. Their 13 plain commands each EXIT 0 locally on 674e92e1e. A known red needs a step of its own.
2. *A mutant goes vacuous when another lane removes what triggered it.* TW-8's "Chat at home is watched" mutant needed something to move Chat's cap during the docked hunt. lane/c-first-hour stopped Chat moving for the coach card, so the mutant escaped (reproduced on the old test). TW-8 now reads the rule itself (what the page's ResizeObservers watch, tagged by an init script), with its preconditions required (Chat at home, the observer watching something).
3. *A splice moves a mutant's anchor in the live body.* 1046's `offset 0` splice landed inside target-kind-db's anchor text. Anchors stop short of a known splice point.
4. *A new SET-clause SQL function that an envelope section reads is plpgsql in its own file* (settle-budget SB-3): hr_presence_view (1045) and hr_company_falls_of (1051). Their replay md5s move, so live-hash-drift needs the Coordinator's re-seed.
5. *A wipe decides every new table, and a singleton is reset, not truncated.* hr_hearth_fire's fold returns 0 on a missing row, so truncating it would stop the Hearthrise until 1043 is re-applied. Its count is reset in §1 and k5 proves it.
6. *Handoff (shell owner):* on the clean build, resizing the window during a hunt raises one "ResizeObserver loop completed" error (widgets re-sized inside the observer's own pass). Found while probing TW-8 and not fixed here.
7. *Attribute a cost rise by bisecting archived trees, by kind.* G16's +7% / +19% journal rows were all `hunt supply_own`: the to-hit ratio (2398754cb) makes the L10 hero use supplies in 7 of 12 windows (its parent: 4). The tool was a one-line kind breakdown in per-player-cost's ledgerOf (not committed) and `git archive <sha> src tests supabase tools package.json` into `.scratch/` (ignored; node_modules resolve upward). The row is already one a hero a save, and 1047 folds it hourly, so the re-pin was the honest fix. The cut left is a single accrue + supplies row (hr_apply), an economy-journal change.

## 2026-11-23 · lane/foundations-block (26 ranks 2, 3 and 6)
1. *An own step is not a unit of strength until stage 3, so a band cannot be a formula in own steps.* A tier of kit moves a fresh four's hold 235 own steps on Muster, 101 on the Ford, 72 to 86 on the wings. The band is a formula in absolute steps (ratings of three companies); the own steps are the measured bridge, and new-ground measures only that.
2. *One depth, one home.* The browser and the edge each cut "Depth N" with their own rounding; both now read `src/core/bands.js depthAt`, and tests/bands.mjs BD-6 holds the three equal on every step of every band.
3. *Restructure around a mutant's anchor, don't move it.* tests/hunt-core/danger.mjs pins `coinPm: ... * PAY.coinPm };`, `steps = -gearSteps(...)` and the snapshot's `gearPm,` lines; the new terms went on their own lines so the old mutants kept their anchors.
4. *A skill on today's geometric curve is worth many Levels high up* (melee 152 at Level 1,000: 0.06 a Level), so weightSkill reads the skill as a Level on the career line; at 250 a skill 10 under its line costs about 5 steps at Level 60 (MEASURED -36.7 with the weight, -26.0 without).
5. *Handoff (designer):* the sustain shares are read, not yet the engine's input; heal rows and regeneration are checked against them at the reference (tests/sustain.mjs) and become inputs with the amount pipeline.
## 2026-11-22 · lane/flame-temper-build (21: Inner Flame, Temper on steps, imbuements, personal loot, carry-over)
1. *Write never checks whether a file exists.* `tests/inner-flame.mjs` was the shipped Hearth's guard; a new guard named after the new system overwrote it, and only guard-hygiene's VACUOUS PROOF line (its smoke step passes --selftest) gave it away. Name a new guard after its rule set (`tests/flame-rules.mjs`) and Glob first.
2. *A dark server system still needs a consumer for each export* (dead-exports): pure rules the roller or bench will read later earn their keep as the SQL twins' pins in the generator (`tools/gen-flame-temper.mjs`), never as test-only exports.
3. *Hunted time is `hunt_sessions.settled_to` advancing.* An AFTER UPDATE OF settled_to trigger runs in the settle's own transaction and needs no splice of hr_hunt_apply_member: the flame's decay and imbuement timers ride it, so nothing moves in town and both doors (viewed, tick) count the same windows.

## 2026-11-23 · lane/stage3-pipeline (27 stage 3: the amount pipeline, D-1 to D-8)
1. *Carry the unit, convert where it lands.* Every amount site already multiplied a share of `maxHit` (spells, heals, shells, ticks, monster spells, role caps, splash). On the scale the hero's top became a unit (1000) and the one conversion (share x reference health x s ^ gap x roll) sits in `hurt` and `healAmount`; the sites pass a MEAN and the pipeline draws the one roll. Five call sites changed, not fifty.
2. *A share of an item Level is not scale-free; steps are.* The first armor/ward split (heavy 1.25x of its item Level) made plate 15 steps of armor at item Level 60 and 75 at 300, and the scale test failed on it. In steps (+15 / -15 on the item Level) it passes.
3. *The scale test needs the same company, not the Level's company.* v1-climb builds kits and bars by Level; `--as-level N` plays the company built at its Level at Level N with its kit pinned (`also`), and the candidate moves content (rows, item Levels, food and mana anchors) as shares. Held 369 to 372 at Levels 30 to 3,000.
4. *A bridge anchored at the reference only holds at the reference's Level.* Old monster rows were sized on the old hero blow, whose share of a reference health fell with Level (7.4% at 60, 1.7% at 175). The Catacomb wings outgrew their bands under the pipeline; re-cut with `new-ground.mjs`, after lifting the old top first (a capped climb measures the cap, not the four).
5. *Exact steps with no logarithm.* `stepsOf` bisects on the squared ratios; `ratioOf` squares. Math.log's last bit is the engine's own (LV-33).
6. *Text-scan guards read field names.* A tag field named `dealtPm` hid effect-readers' mutant on the status row's `dealtPm`; named `dealerPm` it bites again.
7. *Handoffs:* monster-formula reads the pipeline's reference output (CONFLICTS 11-23); the designer owns C-2 (`weightGear*`), the band rule's narrow bands (NG-3) and `pressurePm` for the roll to hit off; foundations owes BD-1's `SKILL_LINE` re-read.

## 2026-11-23 · lane/monster-roles-ford-wings (29 section 5's owed roles: the Ford and both wings on the monster formula)
1. *A switch that changes the kill rate changes every per-kill reward.* XP and drops were already normalized by `refKillsHead`; coin was a row's roll a kill, so the Ford's hour fell to 0.55 of the wage when its kills fell from 232 to 134 a head. `coinKillsHead` (since `rowsKillsHead`, item 6: the rate a ground's rows were written at) keeps the hour, the same rule gen-drop-hours applies to drops; coin in hours (stage 9) retires it.
2. *An anchor and a measurement are two numbers.* On a formula ground refStep was both where the monsters are written and where the measured company holds; equal on Muster and the Ford, 60 to 80 steps apart on the wings (the Level 175 company is weaker than the formula's reference), so every stance paid under the floor and Careful out-earned Steady. `formulaStep` is the anchor, refStep goes back to the band rule.
3. *A full box is a wall.* A box of 8 rings its pull tile; in a three-wide corridor (the Flooded Vault at the bridge) it closes the corridor, and roomierEdge walked the leader round the whole map. An edge must be reached inside the pack area. It never showed on rows because the wing's pulls never passed 5.
4. *Run candidates from a copy you won't edit.* A candidate's scratch tree is copied from the worktree at each v1-climb start, so the tree is frozen until every candidate run ends; plan edits and runs around it (scripts in the scratchpad, applied in one go).
5. *Read a fast seed as a symptom.* 8-second seeds on the Flooded Wing were not speed but a no_fight end; `--raw` gives each hero's `ended`.
6. *One row serves two paths.* A scale ground's hand rows still play the tier path (a plan with no stance). Deriving drop chances at the formula's kill rate (135) doubled what a lone tier hero found and pushed a Scarce row past its band's odds; `rowsKillsHead` keeps the rows at the rate they were written at (235) and the scale pays that ratio more of coin and loot (`rowsKeptOf`). Check `hunt-core/drop-tables` (the tier floor hour) whenever a scale kill rate moves.
7. *A print hashes what it hashes.* CC-2's print is the hand rows, so a hand field the formula replaces (Muster's evasion) moves it while the measure stands; re-pin from the same reports with the cause, re-measure only where the played rows moved (the wings' derived aim, from REF_HERO).
8. *Name the owning dial by measuring it.* The magic dial was handed on for V4; planted at 740 it moved the Bone Wing's healer four 1.105 -> 1.096 and cost every mixed four 5 to 9%: not the owner. The healer four holds every ground's top; the cause is where the top sits against the anchor.
## 2026-11-23 · lane/moves-wave-3 (23-spell-audit wave 3: Stagger, Parry, Gash)
1. *A wind-up is already one engine state.* The monster formula writes a role's Heavy Blow as a monster-spells row, so a blow wind-up and a spell wind-up are both a persisted `cast`. "Ends a wind-up" is `monster-spells.js interrupt` (spell_end 'interrupted'); "my target is winding up" reads `cast.left`. No second mechanism.
2. *A "next blow" effect is a status with a flag, spent where the blow happens.* Parried (`parry: true`) is spent by `status.js spendFlag` in `damage.js resolveAttacks` (the swing and its splash) and `monster-spells.js land` (a wind-up's landing is its caster's blow). Persisted stacks keep a viewed hunt and a closed one alike.
3. *A status lasts durationMs minus one sub-step for every hook before tickStatuses.* It ticks in the sub-step it lands, so a 2 s Parry cast at a 2 s wind-up's start misses the landing (verified with a planted 2000 ms ring). Read a window against the hook order before calling it "within N s".
4. *A both-paths signature must be canonical.* The settle harness's `buys` map lists items in the order each window met them, so 10-minute and 100-second windows stringify differently on identical hunts. Sort keys, and compare the event streams too.
5. *A staged forward file earlier than the catalogue it checks cannot be regenerated in place.* 1029's self-check reads 1028's hr_hunt_abilities, so the rune spells moved to a new forward file after 1058 (1067) and 1029 stays as written.
6. *Handoffs (CONFLICTS 11-23):* the designer owns Gash's and Stagger's floors, Gash's Magic XP against Rend's 0, the unlocks (none, so no prompt) and Parry's window; the art director reviews parry.png and gash.png; hunt-view words Parried in the log.
## 2026-11-23 · lane/depth-reading-fix (12-targets 3.1a: Muster's floor and the depth reading's middle; guards-for's base)
1. *A field that means two things gets split, not overloaded.* On a formula ground refStep is the monsters' and the pay's anchor, chosen by hand, and the reference four holds 19 steps over it. The depth bridge read refStep as "where the reference company holds", so depths under the reference were squeezed. `refHeld` (absent: refStep) is the hold; `refHeldOf` is its one reader, and the Rare odds' x1 reads it too (normalized at refStep, the reference company would have found 1.37x its authored Rares).
2. *Teach the tool the rule, then let it write the row.* new-ground's cut takes the anchor for a `monsters: 'formula'` row and pins the hold as refHeld, so Muster's `hand` pin retired and NG-1 checks every key again. The re-cut went through `new-ground.mjs --write`, not a hand edit.
3. *A mutate harness needs a clean control.* tests/bands.mjs --mutate planted into a temp tree that lacked `tests/_is-main.mjs`; every planted run died on the import and every mutant "was caught". A clean-plant row per test (must exit 0) found it at once. Copy every file a test reads into the plant, including evidence named in data (the pins).
4. *An anchor never names a number a tool re-cuts.* gear.ground-tier anchored on Muster's whole row, band numbers included (320 / 710), so every re-cut broke it. It anchors on the tier and the Trait pool now. (The set's stray quote in levers/gear-economy.mjs, which hid it, was fixed on the set by lane/ci-reds-client-1123 while this lane ran: fetch before you fix a set red.)
5. *"Holds HEAD" is two cases.* guards-for skipped every ref whose merge base is HEAD: right for a set that took the lane in, wrong for a lane with no commit yet (its tip IS HEAD, the nearest base), which fell to main (2,359 files). Tip == HEAD is the base; a ref that moved on is read at the newest first-parent commit that does not hold HEAD (it bisects: holding is a prefix of the line). Checked on real history: 28e3d227e read against set/v0.2.144 finds the merge's first parent in 12 git calls.
6. *Handoffs:* HANDOFFS 2026-11-23 (roles lane: refHeld is written for you; BD-9 holds every pinned ground's arriving company at depth 6 or under, the Ford reads 6). Not fixed: guard-deps' basename match pulls the browser world tests into any lane that edits a `world.mjs`.
## 2026-11-23 · lane/client-talent-floaters (every event the talents switch adds reaches the screen named)
1. *An id on an event is not always a move any more.* Since the engine pieces a `heal`'s `ability` can be a status (Mending), a Roads reaction (Shield Priest) or a move's second share, and a `dmg`'s an engine piece (`bodyguard`, `carry`). One resolver, `src/render/source-names.js` (move, monster spell, status row, `fight.piece_<id>` text, the Roads node that grants the reaction), feeds the log, the analyzer (bits.js abilityName) and the report (`what`). A reaction's name is DERIVED from its node, never typed twice.
2. *A status tick has no number of its own on screen.* Its `dmg` (dot) or `heal` carries what landed and on whom; the tick's float drew every bleed twice, a Mending tick as a red damage number on the healed hero, and a ground patch's tick on the hero who laid it.
3. *A refresh is not news.* 3,297 Chill landings in a 15-minute Cold Ground + Cold Iron hunt against ~130 real starts and ends: the log says a status once until its status_off, and forgets a unit's on its kill (dropAll's status_off after a death is noise).
4. *guards-for picks by basename.* A text surface named `combat.js` pulled in every test that loads `src/core/combat.js`; name a new file by a basename nobody else uses (`git ls-files | grep /<name>.js$` first).
5. *A played guard finds what the brief did not list.* After merging the set, the same play caught `mf_brute` (a formula role's derived wind-up) reading "Mf brute": the id was built in core and named nowhere. Its home is now data (`roleSpellId`), the engine builds through it, the view names it.
6. *Prove "fails before" on an archived base.* `git archive -o <abs>/.scratch/base.tar origin/set/... src tests supabase package.json`, extract, copy the new test in, run: a module the base lacks is loaded with `.catch(() => null)` so the base reads RED (exit 1), not HARNESS.
7. *Handoffs:* (a) core: heal-rules.js landHeal's instant heal names no `ability`, so the report's Healing ledger and a heal slot's share read "Heal" for every cast heal (pre-existing; one field + an engine-parity re-pin); (b) art: the `crit` field (gear crits, Surge) is read by no view, and ground patches / status pips have no art (the log names them); (c) art FYI: a bleed tick no longer plays the dealer's weapon slash (a `dot` flies no bolt and shows only its own or its element's burst).

## 2026-11-23 · lane/gear-phase-b (27 G-2 phase B: the catalogue past Dawnsteel on item Levels)
1. *A tier is one row, so make the row carry its words.* The seven shipped tiers keep their hand arrays (Stone Maul, Shortbow, Apprentice Primer); a step tier (`gear-tiers.js STEP_TIERS`) carries its metal, wood, leather and cloth words, its homes and its four parts, and every family, line, codex, shield, jewel and cloak extends from it (`stepRungs`, `stepWords`, `STEP_JEWELS`). Four tiers are 124 rows from four data rows, sixteen lore lines and sixteen icon ramps.
2. *An authored number and a written-back one need different names.* withGearStats writes `iL` back onto every row, so the generator can never read a row's `iL` as its source. A step piece carries `step` (12-targets 8: the piece's tier for the market) and items.js derives `ITEM_LEVELS` = scale stamps + tierLevel(step), throwing if they disagree; gen-gear reads that map.
3. *A cap in a formula is a hole in the ladder.* GEAR_CURVE_TOP held stats flat past 88, so a step piece only moved the power step and the Tower (off the scale, the old chain) could not see it. Proportional past the top (budget(top) x iL / top) prices every item Level. Nothing past 88 is reachable on an open ground, so every played number on open content is byte-identical to the base (the Tower at 88 / 110 / 130 / 150 with open kits: the same tops seed for seed).
4. *A recipe whose input is a staged pack's item breaks the served view.* gen-catalogues renders hr_activities in the whole view (staged packs out); a made jewel taking a Carter's Rest part failed "consumes X, which is no hr_items row". `recipes.js servedMade` adds a step job only when its inputs are items in the view, and gen-bench-tax now renders in the same whole view (it read the full view and would have priced jobs the server does not have).
5. *Guards built on the old ladder read a new rung as a rival.* armor-line AL4 counted the step tiers among the pieces past Dawnsteel the staged uniques must beat; weapon-line WL1 read the ladder's last rung as "the tier-7 top". AL4 now measures the sample against the ladder it was cut on (CONFLICTS 11-23 owns the sort), WL1 reads the tier-7 rung.
6. *drop-tables does not read a ground's own drop rows.* expectedLoot walks MONSTERS[id].drops, so the wings' 24 named pieces and every base row on a home sit outside gear-pace, gear-faucet and total-value. Measured instead on v1-climb's income. Handoff in HANDOFFS 11-23.
7. *Borrow an install, never download one.* build-site's boot path needs esbuild, which Tyler's main checkout lacks; another worktree had it, and `NODE_PATH=<that>/node_modules` measured and raised the town stage (+4.5 KB gzip) with the tool.
8. *A removal can be regenerated in place; an addition cannot.* The named-pieces lane regenerated 1058 and 1063 in place because it took rows out. Adding rows that name new items to files that replay before the items catalogue (1065) broke the replay ("names an item hr_items does not have"). Those three generators moved to 1069 forward files after 1065 and their staged files went back to the base; release-plan reads "replays before 1065" in a note as an ordering claim, so a note names its order only as "after X".
9. *Re-stamping to the designer's grid (12-targets 8.3) is a field, not a list.* Every material became its rung's grid tier (`step = tier - 1`, item Level `tierLevel(step)`, worn from it less 10), so the special case "a step tier past the shipped seven" vanished and GSF-9 became one rule over every material. The two grounds that still drop a tier over their base keep the ground's stamp, named in the test (`RE_POINT_PENDING`): derived exceptions plus a named list that reds both ways, so a temporary seam cannot grow or outlive its cause.
10. *A grid field must stay off copies.* A named unique or a Catacomb twin spreads its base's row; once every ladder row carried `step`, the staged samples' WL5/AL5 and the TU7 fixture read "the base has step 6", and a unique that copied it would temper as its tier and not its band. `step` is the ladder's alone (OWN in WL5/AL5, the fixture strips it); the Catacomb twins keep it on purpose (they temper as their twin's tier) and CA1 reads their wear from the stamp.
11. *A ruling that moves an anchor stales every restated copy of it.* The staged weapon and armor lines restate Dawnsteel's numbers "never read, held by WL1"; Dawnsteel moving from item Level 88 to 120 turned 50 checks red across WL1/WL4/WL9/WL10, AL1/AL3/AL4/AL10 and TU6 from one cause. Grep for restated numbers before a re-stamp and hand the whole set to the owner at once (CONFLICTS 11-23 (1)).
12. *A wear Level typed on a row is a grid in disguise.* Forty named rows typed the old ladder's 15 / 30 / 45 / 60 / 88 as their wear; when the grid moved they silently stopped being their tier's piece (the Bramble Blade no longer "the Iron Sword plus a bane", the AW-21 compares red). One helper (`gear-tiers.js onTier`) and one rule (`items.js`: a `statsAs` twin is worn as its base) replaced every typed number; the fixtures now read the catalogue's numbers, so the next re-stamp moves no test.
13. *A measuring tool's writer must survive every ground kind.* party-class-xp-line --write threw on the Catacomb wings (no pack, no base row) after writing nine packs and before the base rows: a half-written table. It now prints a carried line and writes nothing for it.
## 2026-11-23 · lane/skills-time-parity (27 P-3, stage 7: the combat skills on the Level clock)
1. *A curve change is a measurement change.* Every snapshot or recording made on the old curve is read on the curve it was made on: the skill-lines careers (`AS_MEASURED` for REF_HERO, so no monster row moved), the calibration fixture's skill XP (`restateSkills`, so a replay plays the hero as it was), BC-6 (both sides on the old curve). The harness's played heroes re-read the careers on the clock (main skill at its Level, every other skill at its measured XP share).
2. *A table twin stops at 2^53 only on a geometric curve.* On the clock the total is quadratic, so 2^53 is a million levels away: the rows are computed in SQL from the levers (`div`, exact) to a stated top and pinned to the browser's walk by an md5 of all of them. The generator owns both curves and both functions; gen-catalogues keeps only the table's DDL.
3. *Restating a function another staged file splices:* keep its replacement text verbatim (its retry finds the post text) and name your image in its §0 allowlist; schema-drift's byte-identical second apply of the staged tail is the proof. A probe past 2^53 is no probe (x +- 1 is not a JS number there).
4. *`cat: 'combat'` is not the clock.* Inner Flame is uncapped but trains at the Hearth, and its fuel's XP is sized on the old curve: it keeps that curve under its own name until 21 retires the skill's XP.
5. *A band pushed out by the change gets its dial in the same pass.* The new player kills slower with parity skills (SK-2 4.64 h); the guard's named dial is the Level curve's steps 11-15, eased with thresholds only falling (no live Level lost).
6. *Kill only your own processes, by PID.* A wildcard on a test name matches other lanes' runs; list by the worktree path and the parent of what you started.
7. *When a gate moves, sweep the harness for typed copies of it.* The designer moved the rune gates in data, and EL-KIT still read 0.302: `tools/balance-sim/played.mjs` kept its own `[60, 45, 30, 15, 1]` and shopped the Level 60 mage a tier deeper. Grep the old numbers across tools/ and tests/ (four more tables held them; three tests hard-coded "Ranged 45, now 42") and make each read the row.
8. *A balance-blind fixture is only blind until a death.* LV-PULL's bug-#61 party ran out of shrimp near 1,000 s; one extra Melee level at 634 s was enough to tip Eddie into dying under Take turns. Give such a fixture what it needs to live the whole run (food) rather than steering the curve, and say why in the comment.
9. *Re-test a red before handing it on.* LV-STEPS' "gap 0 diverges" from the first pass did not reproduce on the merged tree (6 of 6 at Melee 60 and 61); a handoff written from a stale run sends another lane after nothing.
10. *A dial moves the mutants' own strings too.* boss-call's KING_TAIL anchor took the Crown's new chance, but the mutant still did `.replace('ch: .00141', ...)` and planted nothing: an escaped mutant only GitHub saw. Grep the old value inside the tests' replace strings, not only their anchors. And guards-for's picker missed `refusal-words` (it names no data file): the remote run is what caught the "Ranged 15" in it.
11. *Every generator, every merge.* A data dial can stale a catalogue the lane never named (the Crown moved the Sewer's scaled loot multiple in 1031; the eased Level curve moved 1063's death caps). Run every `tools/gen-*.mjs --check` after a dial and after each merge of the set.
## 2026-11-23 · lane/prices-wage-hours (27 stage 8: E-6, E-11, T-5, K-3; R-6 and T-3 measured and deferred)
1. *A price tag is a list price, not a meter.* Re-stating today's gold as hours of wage at 2 figures moved every tag up to 4% and turned 30 guards' pinned amounts red. The wage's price to two significant figures (`wageListPrice`) with EXACT hours (the whole milli-hours whose list price is today's tag) gives back every tag, keeps tags readable (25,000, not 24,569), and still moves every price with `wageBase` / `payStepCoin`. A price the server computes per buyer (blocks, Blessing, reset) stays exact (`wagePrice`, the SQL twin's last gold).
2. *Two catalogues that must agree cannot live in files that each re-issue a whole table.* The shop's prices (1009) and the vendor bids (1058) cross-check (bid at most half the price); K-3 raised some seed prices and lowered others, so ANY file order failed either the first replay or schema-drift's second apply. The fix is ownership: the price file lays the buy-back cap on the standing bids (the cap is the shop's rule), so the pair holds in either order; a self-check that typed a seed price (1017) reads the catalogue instead.
3. *Granularity is a real limit.* At step 1 one milli-hour is 12.9 gold, so 500 is unreachable (492 / 505 -> lists 490 / 510); two rows moved 2% for it, with a forward file each. Measure the unit against the smallest tag before choosing it.
4. *A guard that pins a historical migration's numbers must move to the chain end, not be loosened.* plot-tier-parity compared the client to the 2026-09-06 migration; after a forward re-price the chain end is what charges. Parity, priced, ladder and never-the-gate now read the generated file; MIG-SELF keeps the history honest; all 10 mutants re-anchored and caught.
5. *Measure before converting a sale rate.* R-6's per-tier sale climbs ~1.3x a tier (3.1 -> 13.8 milli-hours of wage(step), medians of every gear row) where the wage climbs 1.08x; with the first grounds paying ~1/30 of the wage (183 coin in a fresh hero's first 30 minutes, local-world), one share cannot hold both ends. It lands with stage 6.
6. *Retiring a dial on code that is being replaced is negative work.* PACE has 55 readers; it paces only the live town work the trades job slice replaces whole. Deferred to the slice, with the count.
7. *Handoffs:* HANDOFFS 2026-11-23 (designer: the jewels' Suggested anchor fell with K-3; scale-early-grounds: the step 1 to 10 rows re-read; backend: the yard's hour and hero colors to `hr_wage`), CONFLICTS 2026-11-23.
8. *A seam names the unit, not the number.* scale-early-grounds put the first hour on the wage (13,000 a hero-hour); the rows the first 30 minutes meet were priced from what they do in that unit: the purse is one hour of store kit at the reference share (250 milli-hours, 3,200 g), Tamsin pays 35% of the task's hours of wage at refLevel, read through DANGER_GROUNDS so a ground that joins the scale changes her pay with no row edit. Measured on a scratch merge of both lanes (git merge on a throwaway branch, aborted after): purse 3,200 -> 5,892 in 30 minutes, store 0.16 of the coin.
## 2026-11-23 · lane/traits-in-engine (the 40 Traits play in the engine, dark; Rare and Very Rare kits in the Lab)
1. *A rule that reads "the target" must say whose.* The bar's `target_is_boss` and `effect_missing` read the hero's own target; a Trait reads the blow's other side (the monster struck, or the monster striking for a defense Trait), and `ally_hp_pct` on a heal reads the heal's own target. Everything else is the bar's evaluator unchanged (`conditions.js holds`, `compare` now exported), so a Trait never grows a second condition engine.
2. *Thread a tag, not a module variable.* The blow's move reaches the pipeline as `c.tag` (pipedBlow builds the context, hurt lands it) and the Traits that held come back on `c.traits` to the dmg event; a heal's target and its Traits ride the cast's own closure (`to`, `cast.tr`). Anchored mutant lines (`amount().heal`, `offerShield(sc, u, t, amount().shield)`, `heroRows(...).concat(auraRowsOn(...))`) stay byte-identical: wrap them (`withTraits(<anchored expr>, ...)`), never edit them.
3. *The edit hook is the cheapest guard.* mutant-anchors and typecheck caught three stale anchors and every missing import the moment they happened; GS-6 caught a Trait NAME in a comment (it greps raw text for names, comments included).
4. *The free rung never depletes.* Bronze Arrows (ammoPerShot 0) never run low, so a running-low Trait needs a depleting shot in any real-settle test.
5. *Stop a Lab run before merging the set under it.* Each v1-climb invocation loads the tree when it starts; a merge between two runs of one comparison measures two trees.
## 2026-11-23 · lane/scale-early-grounds (27 stage 6 sample: the Mill Cellar and the Thicket on the Danger scale)
1. *A band's company is AT a Level; under Level 20 the Lab must hold it there.* A measuring day grows a Level 3 four to Level 10, and the Cellar's hunt ends at 5 within the hour, so the first cell read "held null". `--hold-level` (play-ground.mjs holdLevel, cell.mjs, v1-climb, new-ground, held-four) pays each window and never carries it; C7 reads the held Level's table.
2. *The wage is nearly flat in Level; the old rows' coin is not.* wage(3) is 13,035 an hour, a Giant Rat's coin row 1 gold: on the scale the kit (sized in wage hours, about 4,200 a hero-hour at any Level) cost the Cellar's four 4.2 times its pay. A ground's coin level (`coinPm`, measured, linear in coin and not in loot) is the bridge until coin is written in hours; the first hour now earns the wage, and town prices are still the old economy's (CONFLICTS).
3. *A field that meant two things needed a third split.* The depth-reading-fix lane split refHeld (the reading's middle) from refStep (the anchor) and left the pay on the anchor. On the Thicket the reference four holds 40 own steps over it and earned 1.36 of the hours table: the pay reads where refKillsHead and the coin level were measured (payRowOf). Muster moved with it (0.88, coinPm 7000). The anchors' offset is stage 2's (reference times by Level).
4. *Guards wrote "a real number is over 0" where 0 is a real tier.* GS-5 (gearLevel > 0), GSF-7 (iL > 0), gen-store-prices (gearLevel >= 1 as the wage step: K-5 says refLevel anyway) and the band rule's floor (lowest seed - margin went negative) each refused tier 0, the starting kit.
5. *An "off the scale" example names a ground that will not move.* gold-estimate's JS and SQL self-checks and danger-client DC-2 used mill_cellar as the off-scale ground; the Tower never joins the scale.
6. *Restructure around an anchor, again.* dangerDial's coin line and gapOf's return are mutant anchors: the coin level multiplies after the anchored line (only when the row has one, so every other dial is the same to the bit) and the pay row is swapped on the line above gapOf's return.
7. *Handoffs:* HANDOFFS 2026-11-23 (scale-early-grounds): coin levels and the pay at the hold for the roles lane, the tier map for gear-phase-b, the stance pick on the Cellar for first-hour-rewrite.
## 2026-11-26 · lane/signatures-sample (15's sample of 5 Signatures in the engine, dark; the Lab reading on each home)
1. *Look for the engine before building one.* lane/talent-effects had already built a general reaction engine "for the Roads, Signatures and Traits" (react-queue.js moments, reactions.js doers, clocks, caps, no chaining). A Signature is reaction rows on it; the sample needed three moments (death, heal, hp_below), two filters (has, belowPm) and three doers (ready, pass, boon), and the reset per kill already existed (`reset` with capMs). One vocabulary and one row check (`talents.js reactProblems`) for both.
2. *Read a moment's state as it happens.* "Vs a chilled target" and "below 30%" are read when the moment is queued (react-queue.js holdsNow), not when the queue drains after the hook: the same hook can chill the target or heal the hero first. A mutant reading it at drain time is caught.
3. *A pinned company cannot show a size.* The strong four sits at Muster's top (698 of 700), so a Signature's held delta there is zero by construction; the reference company (MID at refLevel, the `base` cell) holds mid-band and is the cell a Signature can move.
4. *An escaped mutant names a vacuous fixture.* A Roads build at Level 1 made no reactions (so "the Roads' rows go" could not show), and a tie broken by id made "never onto a marked monster" pass either way. Plant the state the rule is about, not a build that might make it.
5. *A rule a mechanic plays is not a ledger row.* The gear slice cap (conditionalStepsMax) clamps steps; a shield, a reset or a moved Mark has no steps to clamp, and Emboldened's dealtPm is its own held step. "Inside the gear slice" holds for a Signature only by its measured size (CONFLICTS 2026-11-26).
## 2026-11-26 · lane/retire-tier-chain (the tier chain and the scaled hunts leave, client to SQL)
1. *A staged body is edited in place, never moved by a later file.* The staged tail's second apply re-runs every staged file over the finished chain: a later file that changes a body an earlier staged file restates or md5-pins makes that file's retry raise or revert. Fold the change into the staged writer, re-pin its post, and name the new image in the retry allowances that already list a later file's image.
2. *Deep patch chains get restated from the replay's own image.* pg_get_functiondef of the spliced body, authored whole, keeps the prosrc and the §0 post pin byte for byte.
3. *Retiring a path can turn a latent path on.* With no tier frozen, the danger freeze's default Steady reached own-hero parties that used to play the tier path: a test pinned on the old dice (account-gold G5) moved for a real reason.
4. *A shim for a retired axis is imported statically.* The scratch trees copy src/core and src/data (some also tools/balance-sim); a tool constant loaded through the scratch root vanished in four of them.
5. *Re-aim a guard onto the replacement.* AW-99 moved to the Risk pick (risk_pick had no browser test), LV-DIAL and LV-SCALE to a step's formula rows (LV-ROWS), PF-RESTART to the strikes; an equivalent mutant (the frozen peer's rows off the Tower) is retired with its reason, not kept as a fake catch.
6. *A retired axis that fed a coverage floor or a calibration is replaced, never the floor lowered.* settle-properties went VACUOUS (deaths 10 < 15) when its tier axis left; the stance axis that replaced it, weighted toward the ground as built, read 26 deaths and 11,890 kills. The calibration's Deadly fours got a declared shift measured against the set's OWN harness (a materialized base with this lane's harness plays Normal on both sides and measures x1.000).
7. *Classify a red against a set copy before owning it.* git archive the set head into the scratchpad, junction node_modules, run the same test: eight of the ten plain reds read the same message there (one more needs PG17).
## 2026-11-26 · lane/signatures-batch-2 (15's batch 2: the move Signatures in the engine, dark; the Lab reading on each)
1. *Cross-check a Signature against the Roads' rows, not 16's text.* The candidates doc was written before the Roads v3 options landed; two rows repeated an option written later (Burning Volley now lays burning ground, Bleeding Rake lays a Bleed). "Never repeats a branch" is read against `src/data/talents.js`, where the options are code.
2. *A reaction's ticking status read the old chain's blow on the scale.* The `status` doer handed `u.maxHit` (the old snapshot) where a cast hands its top (PIPE_TOP), so a Roads Bleed ticked about a third of Rend's. One blow for both now (`reactions.js blowOf`); dark, engine-parity held, flagged for the Roads' readings (CONFLICTS).
3. *A fixture world on 'steady' with no low line breaks off every swing.* `danger.js breaksOff` reads `world.low`; a fixture that never set it reads under the line, so no monster swings. An off-scale fixture passes `risk: null`.
4. *A persisted field is a shape change.* Recording which move laid a shell would add a unit field, move the world fingerprint and re-pin engine-parity for every hunt. #3 and #21 read "a shell the wearer cast" (the shield discipline's only shell is Shelter's, a healer's Protective Ward's), named in the rows and CONFLICTS.
5. *Measure from a snapshot.* A three-hour Lab run loads the tree per cell; `git archive` into `.scratch/mN` keeps edits out of it. The hook refuses a recursive delete under the worktree, so each snapshot gets a new name.
6. *Read where the plain four holds before spending 12 seeds.* The tank four on Hask's Ford sits at its top (654.5 of 655) and the Bone Wing's at 602.9 of 605: a Signature there reads 0 by construction. Two seeds a cell found every pinned cell in minutes.
7. *A move's own trigger can keep it off the bar.* Shelter's trigger (two allies under 80%) never held for the reference four on Krell's Hold, so the four with Shelter added played the identical hunt. A move added for a Signature casts whenever it is ready (played.mjs playedSlot).
8. *Count a rule's moments before sizing it.* A one-hour real settle counting the events a Signature makes (`signature-depth/moments.mjs`, play-ground) said in ten seconds what 12 seeds would have: 9 Challenges an hour (the Pavise), no Guarded under 30% on Steady (the Pole), no Kindled where the mage is never hit (the Robe).
9. *Held depth sees survival, not damage.* Every shield, Guarded or Blunted read; every damage add read near 0 with Level XP up to 9%. Shape iterations converge fast on a defensive dial (a line, a share); a damage row has no dial that moves held depth. Raised as a metric question, not refit row by row.
10. *Play a shape as a temporary id, then prove the real id replays it.* Variants lived only in a scratch snapshot's data; the adopted row replayed by its real id gave the identical 12 held steps and XP (the Pole), so the reports stand for the committed rows.
## 2026-11-27 · lane/ci-reds-1126c (next 45900652922 and 45912760535: fixed at source what was still red on the head)
1. *A retired field leaves a pointer behind.* tp-im-steps renamed the parts' `imbue: {...}` to `part: true`; `DROP_HOURS.made.part` still named 'imbue', so DF-6 and CC-1 (the Roost's pool lost its made-slot Traits) went red from one string. Grep every reader of a renamed field's NAME, data that names a field included.
2. *A retired system leaves fixtures only it made bite.* The Tempering shelf was the one Next-buy shelf in its own order and T9's earlier-and-dearer shelf: without it two mutants went equivalent (proved: the whole suite green with each planted). Plant the state the rule is about (a chest before a bag), and replace an equivalent mutant with the same line's observable half, saying why.
3. *A rule that moves the scale moves what a guard can see.* On the Danger scale a shot's power is the rating, so a peer's frozen shots differ from its worn rolls by a tenth of a percent of to-hit, and the viewed LV-4P runs saw them only by luck. Read the frozen table straight against the server's member, with a CONTROL that some shot differs.
4. *A plant tree copies what the import graph needs.* gen-bench-tax grew an import of tools/pack/whole.mjs, so every jewelry-rolls mutant died at HARNESS for days.
5. *A whole restatement moves every anchor on its function.* 1071 restated hr_hunt_apply_instance and hr_hunt_instance_read; account-gold and alpha-server planted in the old bodies (staleAnchors caught both). The last-author constants plus the new file's self-check blind are the whole fix; when the restatement and the last patch are one file, the patched reading flags nothing either.
6. *Merge the set before the last check.* designer-pity landed mid-lane (which freed drop-hours.js) and b1-work-blocks put the set's edge 10,034 B over (work-day.js now packs time-blocks.js): the baseline conflict took the set's side and the tool re-raised it with that cause. My own comment edit was trimmed to stay under, not raised.
7. *Handoffs:* CONFLICTS 2026-11-27 (the uniques proof joins the staged-line cause; the reds already owned elsewhere, listed).
## 2026-11-27 · lane/retire-dawnsteel-lines (12-targets 8.8, 28 2.7: the staged lines past Dawnsteel retire, six uniques re-homed)
1. *Retiring a system is a dependency walk, not a file delete.* Two staged data files had 15 readers: two guards, two power tools, the grader's ranking, the grid kit, the matrix's gear curve, two formula probes, a spell audit, a lever row, standards, an input-hash list. Grep every export name, not only the path.
2. *Re-aim the catch, not the guard.* Each retired rule was sorted: subject gone (the line, its sample, its first Levels) or a property that outlives it (the Mage bar, one rule that answers home). The survivors moved to the owning guard (SG-8 on every tier, GSF-11), each with a mutant that escaped the old shape (the Rowan Wand past the old t<7 loop).
3. *A twin should inherit what it never types.* statsAs already carried step, iL and wear; tier and book were the next two numbers a named piece would have typed twice.
4. *Name a base red before you touch its area.* balance-matrix's Talents arm read 0.987 on the base before this lane changed anything; measured first, it stays named, not owned by accident.
5. *Handoffs:* HANDOFFS 2026-11-27 (retire-dawnsteel-lines): the drop rows wait on the art, the registers' closed findings, the stale matrix caches.
## 2026-11-27 · lane/named-piece-drops (28 2.7, 12-targets 8.8: the six named pieces past Dawnsteel drop)
1. *A guard that stops at its first red hides the second.* loot-structure returns on the first bad row, so the old file showed only the dropper's-tier red; the "not tier 8" red came out only with that line removed. Prove each retired rule on its own.
2. *A body shared by grounds breaks a per-ground pace rule.* One chance a kill (Tyler 11-09) on the Catacombs' five bodies cannot sit in band on three grounds that kill them 22 to 97 times an hour. Judge it at one sample point (where it is farmed), the BAND_ALT precedent, never a looser band.
3. *A new drop row is an input to every reader of drop rows.* The Trait roller's bases read every dropped piece at the ground's Level, so a named twin silently became a second door. Grep the readers (traitBasesOf, traitSlotsDropped) before calling a data row "data only".
4. *Handoffs:* HANDOFFS 2026-11-27 (named-piece-drops), CONFLICTS 2026-11-27 (the reference-company reading, Dunn's 57 h; four named non-twins already Trait bases).
## 2026-11-27 · lane/realtime-budget (the frame stream: 1.5 KB/s an online account against a 100 KB/s "limit")
1. *Read the platform's config before trusting a limit's name.* The Management API's `config/realtime` reads max_bytes_per_second 100,000, but supabase/realtime never reads that field (code search: schema, defaults, dashboard only). What it enforces is events per second (500 here) and concurrent connections (500 here). The wall at 500 online tabs is the real one.
2. *A delta is safe when it names its base and the client keeps that exact copy.* 2026-12-25 retired a key-subset delta for laying a subset on whatever the client held. 1076 lays a delta only on the push's own last copy (version-addressed), and a missing copy asks for a whole frame. Prove it by making every real frame whole and comparing it to the server's projection at its send (tests/frame-delta.mjs FD-1), not by reading the code.
3. *Write the memo in the message's transaction.* The memo and realtime.messages commit or roll back together, and the memo row lock orders two writers on one hero by commit, which is Realtime's delivery order.
4. *Handoffs:* HANDOFFS 2026-11-27 (realtime-budget), CONFLICTS 2026-11-27 (a delta again after 12-25, Security and Backend).
## 2026-11-27 · lane/signatures-batch-3 (15's batch 3: 15 Signatures in the engine, dark; the readings on pace steps)
1. *Batch by engine piece, not by the doc's numbering.* The doc's range held 24 rows; the 15 that are reaction rows shared a handful of general pieces (a pull moment, a moment's monster list, four filters, `every`, the doers' `to`). The other nine need pieces that are no reaction (a standing aura, a cast cost, the drop roller), and building those for half their rows splits one design over two batches.
2. *A reaction that answers a broken shell with a shell chains across blows.* "Never sets off another" holds inside one drain. Thrower's Ring as a 6% shell on a break read +115.7 pace steps unclocked and 1.1 at a 30 s clock: the strength was the self-renewing shell. Every shield-on-break rule needs a clock.
3. *Healing does not bind on a four with a healer.* A party heal read 0.0, a heal on a broken shell 1.1, a party shield 0.2 (a 3% shell never replaces the healer's bigger ward). Healing reads where nobody else heals (a lone hero, 7.5) or when it is aimed at the hero already chosen as hurt (a raised Greater Mend, 7.2). Same lesson as mana in batch 2.
4. *Read the size bar's own cell for moments.* moments.mjs plays play-ground's reference bar, not the played bars: there the tank casts 9 Challenges an hour, on the size bar's cell 266. A one-seed in-process probe of the v1-climb cell (signature-depth/probe.mjs) reads casts and reaction damage in 10 s.
5. *Read the quantity at the precision the bar needs.* v1-climb kept each seed's pace in hundredths, a quantum of about 2.6 pace steps a paired reading; `payX.exact` keeps five places, and sum.mjs reads it when both arms have it.
6. *Coin is a mean, not a pair.* v1-climb keeps no per-seed coin, so a 4-seed worn arm against a 12-seed plain mixed seed noise into the bill (the Candle read -108 against the 12-seed plain and -107 against its own 4 seeds, but the kills column moved 0.2% on an identical fight). Compare coin on the same seeds.
7. *One measuring process, and only one.* A dynamic file-driven queue (one line a run, re-read each time) let the plan change under measurement; releasing a second queue by writing its go-line ran two at once for a minute. Gate queues on one go-file you create yourself.
8. *Handoffs:* HANDOFFS 2026-11-27 (signatures-batch-3), CONFLICTS 2026-11-27 (batch 3's pick, re-worded rows, the heal and shield findings), `13` N-14.
## 2026-11-28 · lane/boot-path-diet (the boot path: town 964.5 -> 939.7 KB, sign-in 202.1 -> 197.3 KB gzip)
1. *Measure per source module, not per chunk.* An esbuild metafile's `bytesInOutput` per input, summed over the town's outputs, names what a player pays for. The dark Signature, reaction, reward, trait and personal-loot rules all came in through ONE static edge: src/session/live-link.js -> src/hunt-view/live-engine.js -> src/core/combat-sim.js. Cutting that edge (a URL import, an IDLE engine until it lands, the start point kept) took the engine off town without touching src/core.
2. *A runtime entry fragments the splitter.* esbuild splits code by the set of entries that reach it, so an entry reaching part of the game half cut its chunks in pieces (25 town files became 31). Bundling every runtime entry with an import of the game half first (site-delivery RUNTIME_AFTER) keeps the game half's chunks whole: 18 town files, 10 sign-in.
3. *The bundled game list preloaded every chunk*, including chunks only a runtime entry needs; it is now what the entry's literal import()s reach.
4. *Next lever, not taken here:* the stylesheets ship as written; esbuild's CSS minify measures 125.7 -> 59.6 KB gzip, about 66 KB off BOTH stages. A delivery change that needs the visual gate on every screen.
5. *Handoffs:* none open; tests/module-preload.mjs MP-7 (ON_NEED) names what must stay on need.
## 2026-11-28 · lane/css-minify (stylesheets served minified: sign-in 197.3 -> 134.8 KB, town 939.7 -> 877.2 KB gzip)
1. *Whitespace-only, not full minify.* esbuild's full CSS minify merges, drops and rewrites rules for 80 bytes of gzip more across the 12 sheets (59.6 vs 59.7 KB). The safe mode takes the whole lever with no cascade risk. No target (nothing lowered), ASCII charset (an escape stays an escape: `content:"\25BE"`).
2. *What it still re-spells:* quotes ('x' -> "x", url('x') -> url(x), [a="b"] -> [a=b]) and runs of spaces inside custom property values (`calc(17px   * 1)`, the font stacks). Computed styles of every element on ten screens were identical; the JS readers of those tokens (canvas fonts, the share card) trim and take either quote.
3. *A gate that isolates CSS from live state:* one world on the built site, each screen shot three times at one moment (served CSS, the source swapped in at the same URLs by a route, served again) with rAF and CSS animations held. Source vs served-again: 0 px on 7 of 10 screens; the other 3 differ only by the hunt clock, HP and a cooldown, as the served-vs-served control does.
4. *Handoffs:* none. SITE-11 holds each served sheet to its source rule for rule (site-delivery cssRules); a later switch to full minify goes red there by design.
## 2026-11-28 · lane/signatures-batch-4 (15's batch 4: 14 Signatures on the engine pieces P1 to P7 and P9, dark; the readings on each ground's pace step)
1. *A piece's home is the reader that already sums its kind.* The auras (P1) were specced as ledger rows, but the gear slice's cap would hold #45's +30% to 7% on its own wearer, the 11-26 ruling routes no Signature through that ledger, and the stacking keys put #35 and #46 in Guarded's key. So an aura is a standing effect handed to `effectPm` beside the unit's stacks (`standing`), counted as a row of its key under the key's cap: one new parameter, no new status rows, nothing persisted.
2. *A cost the tally cannot see is a tally error, not a test gap.* #44's health-for-mana passed every unit case, then the Lab's tally refused the window ("44 HP moved with no event"). A health cost rides its cast event (`paidHp`) and the tally counts it as HP the hero moved (`takenBy.cost`), never damage taken. A shell never pays a spell: the cost is not a blow.
3. *"Every fifth that lands" with the pay before the roll: count, then credit.* The arrow is taken before the shot lands, and drawing the hit first would move every ranger's dice. Five landed shots hold a credit; the next arrow-taking shot takes none. One arrow a run of five, as the row reads, and no arrow ever handed back.
4. *A living hero at 1 HP of 1,500 read as a death.* noteHurt floored 1 HP to a margin of 0, which pullEnds reads as a death (120 steps, the stance down). Latent until a save left a hero at 1 HP. A living hero now reads at least 1; engine-parity held with no re-pin.
5. *A death's leave lands at the settle boundary, so the hunt after a death is the window's.* The plain Bold four's closed and viewed runs differed after its first death (survivors hunt on to different boundaries, CLAUDE.md section 6). A both-paths case that touches a death stops its span before the next death, and the DB door case (BOTH-PATH-SAVE) uses the lone doomed hero, who has no survivors.
6. *A vacuous fixture hides an escaped mutant, again.* Two mutants escaped the first full run: a swarm's blow that left the ally at exactly 45% (the line is "under") and a ranger at 100% accuracy (a miss never happened). Plant the state the rule reads.
7. *A pair is two Signatures: read each half with its partner worn inert.* The pair read 32.5 as one, which says nothing about which half is big. A scratch partner that names the other but does nothing split it: the Bell 9.1, the Rein 19.0. Only the Rein was cut.
8. *Know which reader a fix reaches before re-running on it.* The tally fix came after the measuring snapshot. The probe threw on the Hood there (it reads the sustain anchors), the Lab cell did not (v1-climb reads none) and its 12 seeds stood; the engine was the same to the bit for every other row. A fix the cell cannot reach needs no new snapshot, one it can does.
9. *Handoffs:* HANDOFFS 2026-11-28 (signatures-batch-4), CONFLICTS 2026-11-28 (batch 4's calls), `13` N-14.
## 2026-11-28 · lane/signatures-batch-5 (15's batch 5: Magic XP on the written mana, 9 rows on 8 pieces and `saves.of`, dark; the readings on each ground's pace step)
1. *A spec's home can sit on the boot path.* "Parry's aim" wanted the slot's "my target is winding up" to read another monster, and that metric is conditions.js, which the town loads for the bar editor: +0.1 KB gzip of engine on the town path. The same rule as a reaction on the `windup` moment (#42's piece, built anyway) is `{ on: 'windup', within: 1, do: 'cast', move: 'parry' }`, all of it on need. Measure the town before and after an engine edit in a town module (build with the base file swapped in).
2. *A piece that reads exactly 0.0 (0.0) on 12 seeds never fired.* The aim version played the plain hunt to the bit on the Roost and Pyre Field. Paired dice make "never fired" visible, so a 0.0 with se 0.0 is a wiring check, never a reading.
3. *A move the recorded bars never cast is added to both arms on its own trigger.* Stagger, Parry and Gash are on no played bar; `--add-moves move@t` slots each on the trigger a player's new slot starts with (suggestedTrigger). Cast blind, Stagger and Parry would never meet the moment their Signature reads. The plains moved a lot with the move alone (the Pyre sword four held 48.8 to 64.5 with Parry), so a Signature on such a move is read only against the same bar.
4. *Compare a both-paths settle canonically.* A hero that buys nothing in a 10-minute window's first stretch enters the buy tally later than in a 100-second cut: the same buys, another key order. The Carter's Rest case read "two hunts" on the plain four with every event equal.
5. *A Steady four rarely has an ally under half as a wind-up begins.* The Danger scale holds the lowest near the clean line, so a rule on that coincidence fires seldom on a short hunt and the Boots' real-settle case cannot ask for it; their rule is the unit case's.
6. *probe.mjs throws on this tree* ("staged row mudlarks_mitts is already an item": the in-process run registers the staged gear twice); v1-climb's forked workers do not. Read moments through v1-climb with 1 seed, or fix the probe's registration.
7. *Handoffs:* HANDOFFS 2026-11-28 (signatures-batch-5), CONFLICTS 2026-11-28 (batch 5's built-as calls), `13` N-14 (item 1's bound).
## 2026-11-29 · lane/bc-reds-econ (the bench cut's economy, curve and hunt-core reds on GitHub 46246171057)
1. *A cut item's absence reads as a weaker game, not a missing row.* No guard named a deleted id: the kit builder just picked the next best reachable ring, so the staged grounds' fours lost 13 to 18 attack a piece and C7 read 0.65x. Diff the KITS across the cut (pre tree from `git archive`, one probe) before touching a band or a dial; here the kits were the whole cause and no dial moved.
2. *A held item's door is a planned source: open it where the plan says it is open.* The staged stretch already opens staged grounds; the Trait craft's bases are held "at bands 5 to 8", which only staged grounds reach, so the same stretch opens that door, capped at the deepest band opened.
3. *Prove a re-pin's cause by taking the one row out.* warrens-4's tally moved at settle 2; with Steelgrate's row removed only the run totals moved, and the totals diffed field by field named the second cause (Gold Ore lost `raw`: commons 677 -> 713).
4. *A guard on a forward catalogue replays to its verbs, then lays the generator's newest file over them.* storage-chests stopped at its own APPLIED file and so read the pre-cut chests; replaying further would have let later restatements eat its mutants.
5. *A retired subject leaves rules with no source.* The ground gather slider still names the deleted gathering rows; the claims built on them are retired, the map-art claims kept, the data call is the designer's.
6. *Handoffs:* HANDOFFS 2026-11-29 (bc-reds-econ), CONFLICTS 2026-11-29 (staged kits wear the Trait craft's bases; the ground gather slider).
## 2026-11-29 · lane/bc-rulings (the designer's three bench-cut rulings: the Trait-craft order guard, the ground gather nodes, the coverage bot)
1. *Read the ruling's premise against the tree before building to its letter.* (c) gated the job rule on a verb in edge-intents.js because "town work is gone from the client"; the Work window already presses company jobs through an RPC in trade-intents.js. Built to the letter, the bot would have reported the one working loop as "not wired". Built to the intent, it played four jobs in three in-game hours.
2. *Drive the client's own press from a tool, never a copy of it.* startTradeJob, endTradeJob and askJobQuotes run in Node on a stand-in session ({ status, slot, read }); the stub RPC is called synchronously, so a pure probe can tell whether the press exists, and the hands' arguments are the shipped client's by construction.
3. *A guard's line must be typed where the ruling typed it.* The first fixtures were relative to the guard's own constant, so moving the constant moved the fixtures and nothing went red. Planted rows on the ruled line (band 5 and band 4) made it bite. Plant the guard's own code too when plant() cannot reach it (a scratch runner that evals the case with the rule edited).
4. *A data mutant that throws at load is HARNESS, not a catch.* Moving an open ground's gearLevel trips danger.js's two-item-Level refusal; the band line moved to fixtures instead.
5. *A cut that other lanes' registries anchor on is not a data-only cut.* GROUND_NODE_KINDS is a lever site in tools/balance-program; probing the un-export (then reverting) gave the exact two reds to hand over, instead of a guess.
6. *Handoffs:* CONFLICTS 2026-11-29 (bc-rulings: (b)'s needs and the placement call, (c)'s reading, mutate.mjs's stale plant).
## 2026-11-29 · lane/a29-away-night (audit R-01: hunts end themselves and the night is wasted)
1. *"Outgrown" is two different rules.* On a scale ground it is a Needs you row and the hunt holds depth 20 (12-targets 3.2); only the Mill Cellar ends (`endsAtLevel` 5), and that end is the F-1 brake: with it off a lone hero levels 1.7x faster in the Cellar than in the Thicket. Measure the rule's job before removing it (a `git archive` copy with the one line edited, v1-climb `--hold-level`).
2. *A party that never climbs is a lineup until a probe says otherwise.* Four Clubs in the starting kit hold step 0 on the Thicket; the mixed four in its kit holds 110 (refHeld 105). Run the persona's exact composition and kit through v1-climb before suspecting the band or the server.
3. *Read why a "no line" rule exists before replacing it.* AR-4's silence protected the hunt's figures, and R3j's protected against one card nagging nine days. The idle line keeps both: no figure, once a hunt (an idle stamp never speaks), and never after a Leave by hand.
4. *A coach card can make the bug.* "Safe to close the game · Hunts on to Level 5" on the Cellar is the casual's "ended 2 min after close"; it is L1's file, handed in CONFLICTS.
5. *Handoffs:* CONFLICTS 2026-11-29 (outgrown while away; the Thicket four).
## 2026-11-29 · lane/early-pace (the early-pace dial's two reds and its Level 5 cliff)
1. *Split the dial before blaming dice.* Twelve seeds showed V4-1's shift was real (mixed four -1.6%), and two scratch trees (the hours ramp alone, the skill ramp alone) read exactly OFF and exactly ON: the skill half. The cause was a harness projection, not the game.
2. *A measured snapshot carries the clock it was measured on.* skill-lines' projection past Level 100 read stretch rates through this tree's curve; a curve change inside the stretch's levels (a caster's Defense 7) moved every projection past it. The reader now walks the snapshot's own clock (xp.js timeStepOf, the one formula) and --write stamps it. REF_HERO went back to the set's value with it.
3. *A sim cut is not a player action.* playLife re-opened the hunt 20 steps under every quarter hour, so a fresh Thicket hero never passed step 15 and Level 9 read cheaper than Level 8. A continuing hunt now goes on at its held step; the Level 9 dip was this artifact.
4. *Find the fixed cost before reshaping a curve.* Level 5's played time barely moved with its table hours (0.37-0.47 h for 288-461 s): the Thicket's opening climb is a floor about 0.23 h. That bounds what any hours lever can do, so the guard holds the hand-off at its measured best and the rest went to the designer.
5. *Comment bytes are edge bytes, again.* Moving the tools-only clock reader out of xp.js and tightening the lever note took the raise from 4,636 to 2,535 bytes.
6. *Handoffs:* CONFLICTS 2026-11-29 (lane/early-pace: the Roost's healer-four coin flip, the Thicket opening's 2.25x).
## 2026-11-29 · lane/no-kills (the designer's B-08: END_ORDER no_kills, the world's killAt, 1094's proof)
1. *Measure the dial on the designer's own company before trusting a fixture.* The play-ground fixture (start bar, ladder kit) and the matrix cell (played bars, LOW kit) disagree on WHERE floor hunts stall (Krell's four: Steady in one, Careful in the other), but both show 20 to 70 min gaps in hunts that keep killing; one seed hid half of it. kill-gaps.mjs plays the matrix cell with the end planted off.
2. *A ruled number can be wrong in its premise.* 15 assumed floor hunts kill every few minutes; measured, a winning four waits up to 39 min. The rule's own lever (raise the dial) went to 90, and the stalls went to the designer as findings, not as ground edits.
3. *An SQL mutant must be judged by a case that only the mutant changes.* "Proven before its minutes" survived the VALUE forgery because its window had kills (the kill clause still refused); the NO-KILLS arm's bare bow, no kill, is the case that bites.
4. *A splice beside a twin arm doubles an anchor's text.* The no_kills proof repeats no_fight's kill clause; the NO-FIGHT mutant still replaces the first match, and mutant-anchors stays green, but the next lane to splice there should restate the body (chain depth 2).
5. *A new END_ORDER reason touches five tables:* END_ORDER and RESUME_AFTER_END, END_REASON_COPY, summary.js END_WORDS, party-words CAME_HOME_BECAUSE, the catalogue's end reasons and CHECK, and the settle's CASE; a world field moves the shape (engine-parity re-pins its world hashes only).
6. *combat-sim.js sits at its cap (ONE-PATH: under 600 lines).* Three added lines went red in hunt-sessions-settle; the clocks now share their lines (fightAt = killAt on a fresh world, the yard folded into the read), no-fight's mutant re-aimed. A new END_ORDER reason also moves supplies-catalogue's pinned ruling list.
7. *View a no-kill hunt with a lone hero.* A viewed pair diverged as the frozen peer's skills rose (run() restarts only on a matched commit); a lone Level 1 tank in the Wyvern Roost kills nothing in 3 h and every commit matched.
8. *A tools/balance-sim edit pulls ~70 release proofs.* cell.mjs's opt-in killGaps put every balance-program selftest in this diff's release scope; 82 proofs locally was a 13 h job, so they went to GitHub (guards-for --remote).
9. *A set that moves under a lane takes its sequence.* b-bag-cap's 1094 also spliced hr_hunt_settle_session, so no-kills renumbered to 1096 and restated the body whole from the replayed chain (depth 2 -> 0), its kill clause reading the jsonb number so no_fight's DB mutant anchor stays unique; restore-census and the lever registry follow any new seeded row or typed number.
10. *Kill by verified PID only.* A stray heredoc-less cat hung a resolve; a kill by name also took another process's cat (pid 21260).
11. *Handoffs:* CONFLICTS 2026-11-29 (lane/no-kills: the dial at 90, the lone Careful damage dealer at the floor, the 20 to 70 min stalls), `13` S-39.
## 2026-11-29 · lane/fix-next-reds (run 46347200742's five reds on the set)
1. *A mutant typed against a seeded number dies with the number.* market-wipe's bag plant (`where qty = 20`) matched only the start kit's food; b-econ2's 150 made it delete nothing. gen-town-works planted 30,000 under a cap priced in hours of wage. Plant against the shape (one row, cap + step), never a value another lane owns.
2. *A second wall makes the first wall's mutant equivalent.* R-04 (ring only a card on screen) also covers the offer case, so FO-5's offerOwnsCoach plant rang nothing. Probe each wall alone and both before re-aiming; the plant takes down every wall the named defect needs.
3. *Anchor a patch on the narrowest stable seam.* R13's whole-import anchor broke twice on an added binding; ` } from '../data/core-model.js';` survives any binding.
4. *Name the real cause, not the suspect.* The brief's market suspect (1092-market-reserved) and FO-5's (a rename) were both wrong; a probe of the DB rows and of each layer found them in minutes.
## 2026-11-30 · lane/lone-ranged (a lone bow ate a tank's food: the close, and what the close is load-bearing for)
1. *Trace the blows before naming the rule.* An in-process hook on every monster swing (role, held or free, still or moving, distance to the leash edge) showed two thirds of a lone bow's hits were held brute and swarm swings and none came at the leash edge, so kiting, the leash and the spacing rule were cleared in one run.
2. *Know what the measuring tool plays.* supply-bands plays the 'played' profile (chase on, distance 4 for a Ranger), not the engine default (chase off, distance 3), so a kiting fix would have moved nothing it measures.
3. *A rule that looks wrong for one style can be load-bearing for another.* Freeing every lone hero fixed the bow's food but sent the lone mage to depth 77 and 91 against the four's 35 and 47 (1.32x and 1.21x the four's head). Measure the neighbours before choosing the scope; the slip went to the Ranger only, as a data row.
4. *Split a bill by line before calling it one problem.* After the slip the bow's food equals the hammer's (0.04 to 0.17 of pay); what is left of the 0.4 is a whole gold an arrow on every swing, the store's line. Handed to the designer, not bent in combat.
5. *Pipe exit codes lie.* `node x | tail; echo $?` reads tail. Every exit in the LANE DONE commit was read without a pipe.
6. *Handoffs:* CONFLICTS and HANDOFFS 2026-11-29 lane/lone-ranged (the designer: confirm `slipsAlone ['ranger']`, rule the arrow line; also seen: the lone healer earns the four's head on Krell's Hold and Carter's Rest).
## 2026-11-30 · lane/nk1-fallback-wounds (the designer's NK-1: a fall back keeps the pack's wounds 60 s; the floor kit's body piece)
1. *Split a reset into its halves before changing one.* resetPack did two things (turn home, heal whole); the fall back wanted the first now and the second later. `healPack` is the second half, called at once by the leash and a leader's death and at the window's end by respawnPacks. The non-fall-back paths stay bit-identical (engine-parity: world hashes only, every timeline and tally held).
2. *A rule that removes a stall class removes the fixtures built on it.* far-under (two Level 1 tanks in Krell's Hold) and LV-NOKILLS (a Level 1 tank in the Roost) were "lands blows, never kills"; with the wounds held they kill. No real ground stalls that way now, so the end's tests play the stall on a copy with the lever at 0, said so in their headers. A lever whose 0 is the old rule makes that cheap.
3. *Measure the repro the finding names, on the tool it was found with.* The play-ground fixture's Sewer hammer never fell back (80 kills either way); only the matrix cell (kill-gaps: Melee 3, Defense 1, played bar) reproduced 2 kills an hour. The test drives that cell; the planted copy needs all of src (the cell reads the client's hunt list).
4. *A `$'` in a String.replace replacement is a pattern.* An SQL check `'^[a-z]...$'` pasted through `t.replace(a, b)` spliced the rest of the file in. Always `replace(a, () => b)` for generated text.
5. *A sellable grant goes where the kit's sellable grants go.* The practice set is re-granted on every remake (it sells for nothing); a body piece sells, so it rides the hero kit's once-a-slot mark. Kit items are unlistable on the market by item id, so the body is NOT a kit item (hr_start_body, its own table), or every crafted bronze body would be unlistable.
6. *An equivalent mutant is a missing scenario, not a bad mutant.* "woundsUntil not persisted" escaped LV-WOUNDS because no window ran out un-pulled in 12 min; the unit `hold` case's stored-form round trip catches it. Dropped from hunt-live, named here.
7. *A rule that keeps state alive longer exposes the paths that end it elsewhere.* Wounded monsters walking home die of bleeds now, and a pack whose last monster fell outside its pull stood "alive" and empty, passed by the route forever. A one-line detector planted in a scratch copy and run through kill-gaps found it in minutes (500+ passes of one Cellar pack); the fix sits where the route notices (travel), which covers every writer.
8. *Handoffs:* HANDOFFS 2026-11-30 (nk1), CONFLICTS 2026-11-30 (BUILT NK-1: three built-as calls; the graph's pre-existing roles.close-alone red).
## 2026-11-30 · lane/charge-sheaf (the designer's ruling: a store charge sells a sheaf of 2; engine, server, both paths)
1. *A carry is session state: store it where the session's money already lives, and prove it, never trust it.* The rest of a sheaf rides hunt_session_tally.carry, written in the tally's one write (no new row write), handed in by the member read, proposed back by the engine and proved by the server (uses = carry in + sheaf x buys - carry out, never negative; a window that bought holds under a sheaf). The bill stayed buys x hr_store_price, so nothing that reads `bought` (supply-bands, the ledger, the day bound) changed meaning.
2. *Let the server hand the engine its rule.* The sheaf reaches the engine through the member read's basics, not a data import, so an engine deployed before the file reads sheaf 1, proposes no carry and bills as before (edge first is safe); the reverse order is the one named in the note.
3. *A control on the same dice beats counting.* With gold not binding, the same hunt sold one a use makes every use a buy, so "buys = ceil(uses / sheaf)" is exact on both cuts and both doors without instrumenting a single shot. The two DB doors compare only over the same span (the warm window counts).
4. *A splice whose replacement still holds its anchor is not idempotent.* The second apply re-spliced the locals (duplicate declaration) and the member read's key; anchor on a line the replacement changes.
5. *Another file's self-check may read your body's text.* 1053's VERIFY(d) locates `set bought = case when v_cost > 0`; moving it would have left its between at 0 on a retry. Re-anchored to keep it.
6. *Mutant anchors pin exact source lines across the repo.* Add the new branch beside an anchored line (the carried-use return before the store's `return canAfford(...)`) instead of rewriting it.
7. *Comment bytes are edge bytes (again).* +5,478 B trimmed to +3,293 B before the raise.
8. *Handoffs:* CONFLICTS 2026-11-30 lane/charge-sheaf (the bar's per-shot and per-cast words, designer and art director, before the release); HANDOFFS 2026-11-30; 13 S-42.
## 2026-11-30 · lane/nk2-heal-cap (the designer's NK-2: a monster healer slows a pull, never holds it)
1. *Put the per-pull state where the rule lives, not where the pull lives.* The pull's start and end are pull-cycle.js and leash.js (NK-1's files), but the cap is a mend rule, so the book is a pack field in monster-spells.js PERSISTED: opened by a mender on its first fighting sub-step (startPull hands every packmate a target the same sub-step) and closed once none of the pack is in the fight. No line in the pull cycle moved.
2. *"Out of the fight" is not "not held".* leaveHero drops a pack's aggro while its monsters fight on; closing the book on aggro alone would hand a mender a fresh cap every sub-step there. Close on "not held and no living packmate holds a target"; a mutant plants the aggro-only close.
3. *"The pack as the pull began" needs the corpse clock.* A packmate killed in the pull's first sub-step is already dead when the casts run; one from the last pull may still lie there. fallen sets deadMs 0 and clearCorpses ages it after the casts, so deadMs 0 is exactly "fell this sub-step". Two mutants (only the living, every corpse) bite on it.
4. *Measure the share the healer actually had.* An ordinary Krell's Hold pull put back 7k to 9k HP on a 5k pack (150% of it); Steady pulls ran 16 to 52 min on 4 seeds. The cap took Steady's longest pull to 3 min and doubled the start-bar four's kills, so this is a pace change the designer re-reads (NK-3), not a quiet safety net.
5. *A viewed four on the Danger scale does not match today.* Any party with a caster peer diverges at the first commits (the peer's basic magic shot misses on the server and hits in the browser), on every scale ground, base set included. The viewed half of the regression is the tank and bow pair; the divergence is handed off.
6. *A tool that writes evidence in a dry run writes into the tree.* new-ground.mjs rewrites tools/balance-program/redesign/grounds/<g>-*.json even without --write; restore them, or measure from a git-archive copy.

## 2026-11-30 lane/viewed-caster-desync: a caster peer on the Danger scale, viewed
1. *Diff the first diverged commit's events before theorising.* The first server-only event was a peer's `miss` where the browser had `dmg`, and the frozen numbers matched the server's member at the start point only once both read the same rows: the start point priced peers against the catalogue while the scale's swings read the formula's.
2. *A rail hides a wrong to-hit.* A bow's accuracy sits near the 0.97 rail, so a peer bow matched for a minute or more; a caster's to-hit is off the rail and showed in the first commits. A pair that "matches" can still be wrong.
3. *One plan rule, two doors.* fightItems already answered "does this fight play the scale" for the gear; the rows read the same answer (fightRows), so the start point cannot disagree with the settle on one and not the other.
4. *A level-up mid-window is not this class.* At low Levels a peer's key moves inside a window and that commit diverges until the page restarts on it; check `peersStale` before calling a divergence a bug.

## 2026-12-01 lane/bold-no-fallback: "Bold behaves like Steady" (not a bug)
1. *Reproduce the report on the tool it came from before reading the code for a cause.* The cell runner (balance-sim runCell) put a lone Level 6 hero on the Warrens on Bold at step 80 to 119 with no fall; the local world played the real chain and the real press, and in five Bold runs the hero never fell back and died (27 to 80 min). The QA picture (82 min, Depth 1, falls, no death, 46 kills at 40 min) came out of a Steady run to the digit.
2. *A fall back's HP names its stance.* Steady falls read 17 to 25%, Careful 39 to 45%, Bold under 8% or 0 (a death). The summary's falls list is the cheapest proof of which stance played.
3. *A harness write is not a player's press.* `update hero_plans set risk = 'bold'` hit no row (the plan row is made by the first plan verb), so the freeze played the default and my first run "reproduced" the bug. Drive the Risk by `.hw-stance [data-risk]` and read `hunt_instances.risk`.
4. *A warning written against a stall outlives the stall.* B-08's "few or no kills" was true while a fall back healed the pack; NK-1 made it false (68 to 69 kills an hour, 27 Levels under, Careful and Steady). Routed to the designer, not changed (player text).
5. *Handoffs:* CONFLICTS 2026-12-01 (lane/bold-no-fallback): the far-stance line (designer), the QA harness rule, the first-ever hunt's start at step 0 not the band's floor (C-8, a server change if the ruling stands).

## 2026-12-01 lane/qa6-reserve: a reserve set mid-hunt "ignored", the away card's "out of gold", "condition never met"
1. *Reproduce on the tool the report came from, then ask what the tool moves.* The local world's skip moves every hunt clock back and settles to the wall; a lever's hold (1005 hunt_setup_holds.until, 1053 hunt_parties.hold_seat_from) stayed on the wall, so a 34 s deferral covered every skipped minute (100,000 gp to keep, the store still bought). Production was never wrong: the hold lapses with real time. The fix is the mover's, like the Blessing's bought_at before it; any new "plays from the horizon" clock must join moveClocks.
2. *Read the hold table while the bug plays.* `hr_hunt_setup_of(s)->>'gold_floor'` read 300 with the setting at 100,000 and a hold row past settled_to: the cause in one query, before any engine theory.
3. *A lane's first waiter is the death card's input, not the report's.* rule_wait names only a lane's top waiter, so a rune spell behind Hunter's Mark's cooldown never said gold_short and read "condition never met". A new event (rule_passed) for the others, kept in the existing ruleWait json under '#' + rule id, moved no world shape and no consumer that reads rule_wait (death explanation, sustain counters, balance tools).
4. *Prove a re-pin by switching the new emit off.* notePassed returning at once held every old engine-parity pin (exit 0); with it on, world, timeline and tally moved and every kill count held.
5. *Counts of "once per change" waits are not durations.* An alternating gold_short and no_target pair is a coin flip on counts; the report now names a blocking wait (gold reserve, none left, skill) first.
6. *Handoffs:* CONFLICTS 2026-12-01 lane/qa6-reserve (designer: Carry on still offers a hero its reserve blocks; "store refills" for a crafted food the store does not sell; the prep's Save line could say a mid-hunt change lands in about half a minute).

## 2026-12-02 lane/qa7-work: the job quote vs the time left, "makes 143" made 111, food in Storage, the house's source, a meal set = a kit
1. *A quote that fits a stricter rule than the clamp belongs in the read, not the gates.* 1073 lets a count up to one work day start on purpose (bought work and the standing rule lengthen it); tightening the gates would have broken 1073's own §9 (f) in the day_ending window. The read now counts the time left plus the rule's blocks; the start's clamp and refund stay.
2. *Count what the rule will buy, or the rule dies quietly.* A quote sized to the time left alone leaves no sets for hr_trade_job_wants_block, so the standing work rule (09 4.11 row 7) would never fire again for a job.
3. *A unit multiplier needs its sale bound in the same change.* 146 goods a set at the old per-good NPC cap paid 292 gp for a 113 gp set; jobCapped now divides a set's bound by its goods, and 1069 and restore-census moved with it.
4. *A later restatement of a 1073 body must be kept on a 1073 retry.* The keep block remembers bodies by a mark in prosrc before §3 restates them; TJ-RETRY proves it.
5. *Handoffs:* CONFLICTS 2026-12-02 lane/qa7-work (designer: band 0 set size from the Level 60 reference hour; the charge line's same mismatch); Security S-46 (1110 inventory credit, edge first); Coordinator: live-hash reseed (hr_trade_job_rule_ms, the two restated bodies), the edge deploy before 1110.

## 2026-12-03 lane/qa11-br1: the Risk holds in a boss room (BR-1), and the held-Level read
1. *A column that means two things breaks its readers.* `hunt_instances.risk` is read by nine functions as "on the Danger scale" (and a CHECK ties it to a step), so a room's Risk is `room_risk`: no money reader moved.
2. *Freeze where the row opens.* hr_boss_call and hr_boss_hall_enter reach the room through the session insert, so the one trigger (hr_danger_freeze) freezes it under the locks both verbs hold: no verb took an argument.
3. *An end that bars what follows needs no stored flag.* The fall back is the swing's last blow (landHit refuses the rest, the swing stops), so a kill and a fall back can never share a swing, which the settle's win proof (called_pays) would have refused forever.
4. *An enrage is two dials.* Cutting Krell's enrage met Steady and let a cheaper food win (HA-FLOOR): a longer fight with a softer end met both.
5. *The "HP moved with no event" stop was the tool's, not the engine's.* A cell that HOLDS its Level leaves a unit raised by a mid-window Level over the held max; the settle's end HP is clamped under it (sustain-reads.js books that window unread, SU-4). (lane/regen-throw 2026-12-08: that fix covered only a window OPENED over the held max; one opened under it and ended over it threw on every Cellar floor seed at hpPm 400. Both anchors now come from the world, one source, no exclusion.)
6. *Handoffs:* Security S-50; the 1117 apply moves five live hashes and adds three; the town stage read 8 KB gzip under its ceiling before this lane too (SITE-10 asks for a lock-in).
7. *A restated body moves its proofs.* mutant-anchors reads files, never `fn:` plants into the live body: party-flow, danger-db and alpha-server named 1115, the old read and 1077 as last authors and only their own --mutate said so. Sweep every `find:` against the pre and post bodies when a migration restates one.

## 2026-12-03 lane/qa12-away: the away card counts its own absence (the loss, the finds, the span, the short screen, the ask's Risk)
1. *Read the reporter's own scripts before theorising.* Four guesses about lost goodbyes missed; the QA harness's steps showed two looks of seconds, the second on a hero never viewed before. 1060's first mark of a hero has no `away` to keep, so its 30 min beat the page's ten-hour stamp. The client rule: a mark more than one in-view renewal past its hero's own stamp was taken in a look too short to renew, so the stamp stands.
2. *A figure on an absence card is a difference or it is the hunt's.* Best find, the Trait pieces, the Flame's burn and the falls were all the whole hunt's. The stamp now keeps the gear and Rares with their counts (`b`, at most 48, one key order so a put confirms) and the burn (`n`); pieces and falls have the server's own times. A baseline that kept none says nothing.
3. *Math.max(0, x) on a difference is a silent lie.* The loss was two server answers all along.
4. *The same words need the same rule.* The ask read each hero's own Risk and the line the leader's; leadPlays (go-ask.js) is the one read, and a ground on two Risks is two warnings (the key carries the Risk).
5. *A locked byte ceiling is paid inside the files the lane owns:* 700 B of new code came out of two identical line builders, a second death-row read, four CSS rules and three identity text rows, 22 B under the ceiling.
6. *Handoffs:* art director: at 1280x720 in town the docked card opens on Needs you and Carry on, the heroes' results one scroll down (the presses stay in view; it rises as before when Carry on would not). Backend: 1060 could give a first mark its `back`, so the server itself says nothing for a look under the gap.
7. *A plan is not what plays while a hunt is open.* Carry on into a party's open hunt joins its instance at the Risk it stands at (`danger.playing.risk`, settled by a death), so that is read before anyone's plan; where only another account's heroes hunt on, no Risk is said (QA pass 12).
8. *"Hunts on" is a claim about another hero: judge it on that hero's own record* (its hunt over, or its Leave pressed), never on the section of the hero speaking, and take the line back when it stops being true.
## 2026-12-03 lane/qa12-fixes: fields, gold asks, a death in one unit, party presses
1. *A field that sets `color` and no ground reads on the browser's white.* The base rule in shell.css (:where, no specificity) gives every field both; tests/field-contrast.mjs reads every field the sources write, opened or not.
2. *An ask is one call now.* intent-words.js paysFirst / payWord: the question is keyed by what AND price (a moved price asks again), the scratch is held (holdAsks), the press-ack rule drops the double-click. CP-SWEEP reads src/shell/widgets too: the bar's stamina question was the one it missed.
3. *`asked` is armed-ask.js's word in any held scratch.* The Farm kept its own `asked` there (a read marker): renamed before it was held.
4. *Handoffs (migrations):* a kicked hunter's session ends `left`, so its summary and its seat say "Left the hunt" (hr_hunt_party_kick needs its own end reason, or end_by); nobody can pass the lead to another account's hero (hr_party_lead_set is own-party only).
5. *Open:* the HP regen line (11) and "Sending…" for 33 s (10): no client wait is that long, and src/session/server.js sends an rpc with no timeout, so a stalled answer holds its press.

## 2026-12-03 lane/set-reds-1203g: three reds on next from pace-20plus and the merges around it
1. *A tuned rule leaves its old walk-through behind.* pace-20plus set `STEP_UP.mostUnder` 15 to 5 (12-targets 22.9, QA pass 13) and never re-read hunt-core/sewer's What next walk; the stop moved to 11 (the Glade's first Level in reach) and 5 and 10 now assert no gear line (mostUnder 15 turns it red).
2. *A restated body kills the plants in the older one, silently.* 1104-weapon-glow-seen.sql restated hr_town_look after 2027-02-27, so TW-16's walker-role mutant planted in a body the chain never reads; it surfaced only when qa13-net edited town-walk.mjs and its proof ran. TW-PLANT (plain run) now refuses any SQL mutant not in its function's last author, so the restating push says so itself.
3. *A once-per-slot rule can swallow a control.* Every ground now names the Level's food (Swordfish at 85), over Krell's hall floor (Lobster), so notSaid hid the hall door's line PH-32 lays out. The bar eats the Level's food and the served hall asks for the strongest; the dead hall floor is the designer's (CONFLICTS 2026-12-03).

## 2026-12-04 lane/qa14-trades: QA pass 14 player B (trades, carry on, the report)
1. *A per-unit rule needs a neighbour check.* The free Bronze Arrow (ammoPerShot 0) counted its set as one good, so the per-input rule derived 1 head a bar and the rung sold one arrow for a set's fee. C21 now compares each rung with the one beside it (RUNG_SPREAD 10): the class, not the row.
2. *"Hours of hunting" is a chain walk, not a try count.* A material's hours divide by what a hunted hour burns of it through its consumers (hourGoodsOf), never by its own try's goods.
3. *Two surfaces that say "next" need one function.* leadRow is the Jobs list's and the Skills tab's; the Level-only line survives only until the quotes are read.
4. *A short measured against what was carried is always short.* Enter carries the whole stack, so short is loaded less the close's hunt_return hand-back (the journal, read once a hero by player_ledger_session). The ledger is append-only: a §4 probe orders its states instead of deleting a row.
5. *A QA tool that moves rows back must move date keys with them.* local-world's wait moved a job's start across UTC midnight and left player_state.work_day, so the close read a used-up yesterday (replay, real clock: work_cap, 0 made). Not a game bug; the mover now shifts the day by the days crossed.
6. *Handoffs:* designer, CONFLICTS 2026-12-04 (the free rung's 1,500, the far lead row, the drink line not built); Coordinator, the 1120 re-pin (prosrc 0cae1226…) and the edge payload (setGoods).

## 2026-12-04 lane/qa16-flow: QA pass 16 player B (regear, What next, presses, Hunt together)
1. *A report's "these two" may be the other two.* The regear P1 reproduced on the first local-world run once the party rule was set: "All come home" sent all four home on the two's Leave, and the Start named only the two, so the OTHER pair idled. The QA saw the idle pair and named them as the pressed ones. Read who the server sent (the answer's `went` slots) before trusting which heroes a report names.
2. *A Start a field's change disables eats its own press.* mousedown blurs the count field, its change asks a quote and the repaint turns Start off before mouseup, so no click fires. Keep the control on while the quote is out and hold the press until it lands.
3. *A press on a button off only for another press in flight still arrives as pointerdown.* The Shop holds one such Buy and sends it after; the same row's second press is a double-click and buys nothing.
4. *A filter that hides a whole kind of card hides it from its own Got it.* The goal line was never checked against `coach.hid`; key a line's hide by the line, not its moving id.
5. *Not reproduced is a result:* House Pay while hunting (4 runs, every Pay sent) and the invite's "Sending…" (two doors, both answered at once). Said in CONFLICTS 2026-12-04 lane/qa16-flow with the rest.

## 2026-12-05 lane/cloud-retire-flame-skill: the old Inner Flame skill and the hearth's fuel runs retire (1162-1166)
1. *Retire the rows, keep the machinery inert, plant the rows in tests.* Cutting the artisan channel with its last rows would have been a second lane's size (edge, SQL, tick, resume). The rows left everywhere real (src/data, hr_activities, the edge's `FUEL_RUNS = indexFuelRuns({})`); the ~70 guards that drive the channel plant `tests/_fuel-runs.mjs` (the last 17 rows) into their replay and into the edge's index, and `tests/retired-flame-skill.mjs` RF-3 refuses any src/ or supabase/ import of it.
2. *Plant into the instance the doors import.* An edge door imports `./catalogue.js` by its plain URL; a `?t=` copy is its own module. plantEdgeDir(dir) plants the plain one, also for a mutant's temp copy.
3. *A shared key name is not the retired thing.* `hr_flags.inner_flame` is the company flame's switch (1160): the guard forbids the skill row, never the key.
4. *Restating a pinned function breaks its pins.* 1162 first restated hr_lb_skills to drop the board; 1079's pins went red. The board ranks nobody without the skill (the Stonemason precedent), so it was left and owed.
5. *A comment can move an edge ceiling.* edge-bundle measures the packed bytes; after `--write` a longer comment in src/core/pacing.js was over by 4 bytes. Lock the cut in last.
6. *Handoffs:* HANDOFFS 2026-12-05 (apply order 1160-1166, the owed machinery), CONFLICTS 2026-12-05 (six design calls), S-79.

## 2026-12-06 lane/engine-movement: stop to shoot, one hero a tile, the follower wait, a pack on the way
1. *A goal re-picked every sub-step is the jitter, whatever it scores.* The kiter's retreat had no clock and no claim, so its best tile flipped as it and its chaser moved, and at a dead end flipped through the chaser. A move it chooses is now its claimed `spot`, walked to the end unless the spot goes bad (the tank's plantOpen precedent: reuse the persisted claim, add no field).
2. *"Never past the chaser" is a destination rule AND a path rule.* The way must not run along another monster's reach, and the tile must not lie toward the monster on it; either alone let the hero round its attacker (a two-wide lane, or the open room at distance 2).
3. *A literal design rule has a measured price; build it, then hand the price over.* Stepping off only at melee costs lone shooters blows in rooms with nowhere to step (the Sewer 2-3x); the matrix's medians moved 1-5%. The lever and the alternative went to the designer, not into the code.
4. *A detour pull needs no new state.* The pocket a fight is on is the pulled pack's (`aggro`, already persisted); a cleared detour keeps `routeIdx`, so the route goes on where it was bound.
5. *Read what the QA named before believing its cause.* "A* tie-break" was a planned-through-the-pack bump, a 0.5 s blocked wait and a sidestep. The fix cut it to zero and moved where the tank pulls (Krell's C7 0.84 -> 0.78), so it came out: a P4 "if cheap" is not cheap when it moves a band.
6. *A walk past a pack has an economy.* Pulling every pack the walk passes farmed the ones the lap already cleared (they stand up behind the party on the scale): Carter's C7 1.63x. Only packs still ahead in the lap; one pull a pocket a lap stays the route's.
7. *Isolate a band move by switching one rule off on a copy.* Carter's 1.43x was the ranged stand rule alone (off: 1.00x), not the pack on the way: three scratch trees, one change each, three runs.
8. *A guard calibrated on a bug reads the fix as a red.* LV-TGT's 90% Follow counted the follower standing on the tank's tile; LV-T's lap began at route[0]'s pull, so a pack pulled on the new lap's way read in the old lap; LV-44's frail control lived on two misses. Each fixed at its premise, with its mutants re-run.
9. *Fixtures encode the old walk.* h1's corridor start walks past two packs; cases about the route's own pull now stand only P0's pack (onlyPack, EAST_ROOM_START), cases about the new rule run the real Sewer.
10. *Handoffs:* CONFLICTS 2026-12-06 lane/engine-movement (four designer calls, Carter's C7 a known red), HANDOFFS 2026-12-06 (edge deploy, view lane).
11. *The second GitHub sweep found the fixtures the first local pass missed, all one cause.* The settle harness's h1 map shares the corridor start, so the DB arms whose controls assumed P0 first (H-ALL's pickups, REPORT's regen to the quarter line, RUNE-SUPPLY's split window, CARRY-HORIZON's death at 19 s, ANALYZER-COVER's thin purse) went red together; grep every fixture for the shared ground before calling a corridor start "fixed" in one suite.
12. *A mutant that escapes after a behaviour change may be a second door, not a dead guard.* LV-KITE's leash mutant escaped because the kite now picks only in-area tiles; dropping both doors (tile filter + leash) is the rule's real both-paths mutant (108 resets), each door keeps its unit proof in leash.mjs. LV-A escaped on 13 blows: lengthen the sample, never accept one.

## 2026-12-07 lane/ux-first-screen-2: Chat small, the account's presses in the Menu, one return card for the party (8b leftovers)
1. *Measure a "fuller" slot before shipping it.* The fuller first bar's only usable addition was Mend (the basic setup's heal). On the real settle it cast 0 times in 3 h at the Cellar and the Thicket, also with no food: the start food at 60% keeps HP over its 50%. A slot that never fires is padding; reverted and handed to the designer (CONFLICTS 2026-12-07) with the measured options.
2. *A press moved into a menu moves every test that pressed it.* Character list and Sign out had ~10 browser call sites; one helper (`tests/_bar.mjs pressAccount`, read from MENU_ACCOUNT) instead of ten hand-written menu opens. A screen-only press (the characters screen's own Sign out) is not the same control: read each site's screen before editing it.
3. *A new plate in a corner is slid by its neighbours.* hud-room slideClear pushed Chat's plate past the players-online line (their rows overlapped by 4 px); give a plate its own row (dy) and register it with the plates the alerts and the coach avoid (hud-room PLATES).
4. *A default flip needs its old guard rewritten, not deleted.* CW-12 asserted Chat open by default; it now plays a new account (the plate), the plate's press (one pick on), then the reload that opens it, so every older check (caret in the World, B opens the bag, Esc passes it) still runs on a returning player. TB-3's closeAll kept Chat open for the same old default; a Chat opened by Enter is the player's own, which Esc closes before Settings.
5. *An open tab's heroes off screen are stale.* Only the viewed hero streams; after a long absence with the page showing, the first judge read three heroes as "still hunting" and the headline said "Welcome back". The focus-return reads every hero afresh (hr_load) and only then judges.
6. *"Out of stamina" is a threshold, not the summary's short share.* 25% of the cap called a hero with 2 h left "out"; the card says "Ready to hunt: 2 h" and Rest only under 30 min. Rest outranks Carry on: a plan that would send heroes for three minutes is not the next step.
7. *A merged toast can carry a sum.* The alerts widget's `merge` adds the lines' `gold`, so Tamsin's four pays read as one line with the party's total; the card reads her pays at or after each hero's stamp from the `tally` section's `recent`.
8. *A closed `<details>` still answers getClientRects.* Chromium skips a closed details' content with content-visibility, so a press folded under Details measured as "shown, under the fold" (HR-12). Read shown-ness with `checkVisibility()`, never rect counts, once a card folds.
9. *A default flip reaches guards that never named the old default.* FO (first objective clear of Chat) waited for the Chat window; it now reads Chat in both forms (plate and window), with a plate mutant. Sweep every guard that waits on a startsOpen window, not only the ones that assert it.
10. *An animated sheet is measured after its animation, not after a timeout.* PH-11 read Sign out mid slide-in; wait on `getAnimations({subtree:true})` finishing.
## 2026-12-07 lane/combat-fixes-1207: the way in goes round (bounded), the kobold's spear, the bats verified, the kiter's range pull measured and left
1. *Measure a ruling's halves apart before building both.* Ruling 4 was "plan round the monsters AND end at the ring's edge". The edge end lifted Krell's Hold's C7 and broke the Flooded Wing's (0.92 -> 0.63 on every seed) and LR-1 (a lone hammer's food fell 42%); the way round alone kept the base's pull spots. Ship the half the numbers carry, hand the other with its price.
2. *"Round every monster" is a global rule; a side-step is a local one.* Unbounded, the way round sent the leader round the whole Flooded Wing instead of meeting its vault's ring in the corridor (8% of the four's pay, nine fresh seeds). Bounded by the local re-plan's own reach (2 x blockedAvoidRadius), the corridor pack is met as before.
3. *A rule that cannot reach its target is not the fix.* "Pull from the weapon's range" cannot start a pull outside the pack's area, and the Sewer's rooms put a bow 4 to 5 tiles off the pack as it enters: 3.9 -> 4.75 tiles, damage unchanged, while the Glade's lone bow took 25% more and dipped. The lever is the Sewer's pack areas (data, the designer's); the rule waits for it.
4. *Look for the mechanism in the guard's own party.* The play-ground four (full sets) read the Flooded Wing and the Glade bow unchanged or better; the C7 cell's MID four and the balance-sim bow, probed in-process (cell.mjs runCell on a planted copy), showed the lost pulls and the extra blows.
5. *Scope a movement rule to the complaint's seat.* "The tank zigzags": planned round for every leader, a lone bow (a kiter) came at the Glade's packs from a worse side and dipped, and a frontless four's mage leader won Wyvern Roost over the fronted four (V4-3). The way round is a melee leader's; a ranged leader keeps main's way and its walled re-check (reachable(), which went dead while every leader walked round, came back with the narrowing).
6. *A side-step lives inside a sub-step.* A settle boundary hides a 0.5 s blocked wait three times in four: the unit case reads waitMs every sub-step, the real-settle case plants an observer (never a rule) beside every run, mutants included.
7. *Re-read a bug report against the live engine before building.* The bats were movement-dials' fix, live in d2ff721d; the probe showed 0 walk-pasts, so the answer was evidence, not code.
8. *A recorded-play guard needs its shift per hunt and per profile.* One value over Krell's two fours left the second's played-profile taken under 25%; (7)'s precedent, each hunt its own inside its measured pair.
9. *Handoffs:* CONFLICTS 2026-12-07 lane/combat-fixes-1207 (the edge end's and the range pull's prices), HANDOFFS 2026-12-07 (edge hash, the spear's art).

## 2026-12-08 lane/regen-throw: the Cellar's regen throw, the re-cut, the row writer
1. *Two anchors from two sources is the bug, whatever the invariant says.* The tally's "HP moved with no event" was right; the reader paired the world's start HP with the settle's clamped end HP. Read both off the world and the special case (and the 12-03 exclusion) goes away.
2. *Measure before choosing the exclusion.* Booking the clamped windows unread would have dropped 914 of 1920 Cellar hero-windows and biased the regen share low; decoding the world costs 66 us a window.
3. *A one-line row regex is a contract on field order.* rewriteRow left the old coinPm behind a lane's new fields and JS took the later key; strip every band field wherever it stands.
4. *guards-for does not pick edge-bundle for a src/data edit*, so the levers lane shipped 813 B over EB-1 unseen. Run edge-bundle by hand on any data or core change until the selection reads the packed payload.
5. *A band re-cut moves the first hunt.* The floor is where 1105 opens a never-held ground, so a measured floor of 75 put a new player's first rat 1.3x tougher and pushed EP-2c to 2.64x (CONFLICTS 2026-12-08).

## 2026-12-08 lane/regen-throw EP-6: the start ground pays from its opening step
1. *Plant the brief's channel before building it.* The brief said `paidOn`; a planted copy with only that change read refStep 100 at 2.47x still. A second plant pinning only the XP gap's reference read 2.118x at 95 / 100 / 145. Two plants, ten minutes, the right file.
2. *A reference has every reader, not one site.* The pay's reference is read by the engine's gap, its reference pull, the store's depth and the server's ref_step: one helper (`payRefOf`) for all four, or a re-cut splits them.
3. *The Edit tool wrote whole files CRLF here.* src/data/danger.js grew 382 B of CR, so EB-1 read 824 over for a 400 B change; the edge packs working-tree bytes. Check `\r` counts with node (Git Bash grep missed them) before measuring a ceiling.
4. *mutant-anchors cannot read `[label, what, { edits }]`.* A file mutant goes in a `{ file, from, to }` list (FILE_MUTANTS) so its anchor is checked statically.
5. *The life reads src from its root.* A planted copy (h1.js plant with life.mjs LIFE_TREES) is the injection, 0.3 s a copy; a life to Level 6 is all EP-2c reads.
6. *A new PAY key is a registry row.* levers.mjs pins PAY's typed numbers and its anchors read adjacent keys: place a new key between unanchored neighbours and name it in a lever row, then --write.
## 2026-12-08 lane/run-in-place: the "hero running in place" was the town's carter marching in his idle
1. *Identify the body in the screenshot before theorising.* The brief named a hero, a hunting ground and three engine suspects. The sprite's colours named no hero outfit; the townsfolk sidecar's PixelLab request ("a wide-brimmed straw hat, a rust-brown jerkin, dark green breeches") did, and a slide-match of every frame at 2x picked idle n/1 (error 8 against 23+ for any walk frame). Ten minutes of pixel matching beat an hour of engine reading.
2. *"Walking with no movement" can be an idle.* The renderer's walk is distance-driven everywhere (timeline odometer, steer legs, folk legs); the only cycle on a fixed spot was the hunt's travel stand-in. A march-in-place idle is the visible twin: measure the art, not just the state machine.
3. *A foot rule reads each foot.* The whole-body contact row holds while one boot stays down, so anim-audit's [feet] missed the carter. [step] compares each half's lowest row against the other's (a bob, both feet together, is not a step), which also stopped flagging Krell's bob and a floating robe without an allowlist.
4. *Two lanes, one transform, identical bytes.* Using the same holdLegs on the same sources made three of my sheets byte-identical to lane/anim-audit's, so only the generated atlases conflict, and those are re-run by their tool.
5. *Handoffs:* CONFLICTS 2026-12-08 lane/run-in-place (the turncoat's held sword to the Art Director, "Walking to" over a standing hero to the designer).
## 2026-12-08 lane/leave-one-hero: one hero's Leave sent the party home; a leave lands in about 5 s
1. *The bug was a ruling, not a slip.* The client sends one hero's leave; the engine's cascade sent the party home because 1111 made the unsaid line All come home and a Leave was one of its triggers. The class is "what may trigger a cascade": a data list beside ENDS_ALONE (LEAVES_ALONE), read once in cascadeFrom, a boss room included.
2. *Re-aim a guard's trigger, never its claim.* PARTY-LEAVE-RULE, the kick and the walker proofs used a Leave as their cascade trigger; under the new rule they pass vacuously. Each now triggers by stamina (an end that still cascades), and the kick's "settle reads the kick" mutant needed the kicked seat's own non-leave end to stay killed.
3. *Align the close to the grid.* The engine ends a hunt at a swing boundary, so a leave_at between boundaries makes the bar count to 0 while the hero fights up to 2 s more. hr_hunt_close_at rounds up to the instance's grid (anchor i.next_swing_at), so the end is leave_at exactly and the browser's ask at +400 ms closes it: 4.4 to 6.4 s, press to closed.
4. *No on-demand settle was needed.* The closing settle already exists (closeInMs, the roster's every-fire pick of a pending leave); an extra settle at the press would only raise the per-settle cost. A shorter pending window saves the flush's pending saves.
5. *A splice keeps a function's pins honest only if every reader re-points.* Moving the kick's body by splice made party-flow's file mutants "a later body"; they plant on the live body (`fn`) now. Dropping hr_hunt_live_horizon_at needed three mutant replacements that named it.
6. *Handoffs:* CONFLICTS 2026-12-08 lane/leave-one-hero (1111 and BR-1 overturned in part, to the designer), 13-security-list S-90 (the 6 to 32 s seed foresight), STAGED 1190.
## 2026-12-09 lane/set037-reds-2: three set reds, one merge (lane/boot-path-diet-2)
1. *Bisect the lane's own tip, not just the set's merges.* The merge before boot-path-diet-2 was green and the lane tip 95b05930ee was already red on all three: the lane's guards-for never picked session-core, preset-names or party-ui.
2. *A load-time registration belongs to the app, never to a helper module.* Moving `observeSessions(attach)` from the doored hunt-summary window into summary-recorder.js made every importer of a card reader (away-recap > death-popup) attach a recorder to every bare session, so session-core's unviewed hero wrote residue (CLOCK-END) and armed a put timer (HUNT-1, LEAVE-1). The app's behaviour was unchanged; the registration now lives in src/app/game-half.js, guarded both ways (session-core CLOCK-END mutant, window-doors WD-CARD without it).
3. *A door window's `data-hs-built` is its loading line.* The fourth and fifth helpers that waited on it alone (preset-names openPrep, party-ui openWin) now wait past `[data-hs-body] > [data-hs-door]` too, as _alpha-windows, character-window and field-contrast do. The owner fix (built only once the window's own body is in, in shell.js) would end the class but moves the door contract and every page test: CONFLICTS 2026-12-09.
4. *gzip moves with chunk order.* Ten raw bytes moved between modules cost +100 B gzip to town; importing observeSessions via character-session.js instead cost +700 B. Measure each placement, raise with the tool and the reason.

## 2026-12-09 lane/solid-props: Wickstead's shed, fences and carts are solid to the engine (every hunt map)
1. *Read the module's own warning first.* src/core/hunt-ground.js had said since S1 that object footprints were not in the engine's grid; lane/props-off-edge (12-05) then moved every map row off the edge, so the atlas classes that make a prop solid never reached the server. Not a footprint bug: the blocked set was missing whole.
2. *Ship the client's mask as data, not the manifests.* blockRuns (map-compile.js) turns the compiled mask minus terrain into runs [x,y,length]; tools/grid-blocks.mjs writes them into each hunt grid; L-BLOCKS (lintMap) holds them to the drawn mask, EB-6 holds the map row to the grid's own object. 739 tiles over 16 maps, +8.2 KB on hr-accrue.
3. *The training yard is the one exception, by its data.* The dummy unit stands on the dummy prop's tile, so the town and the cottage stay terrain only (L-BLOCKS refuses blocks there).
4. *Find the seat that shows the bug before writing its test.* A tank and a four never stepped on a prop on Wickstead; a lone kiter did (93 hero and 156 monster steps in 30 min). The regression plays the Ranger, both cuts, against prop tiles compiled from the map row, never from the grid under test.
5. *Sweep reachability on the engine's own moves.* Every ground (31) from its start, 8 ways without corner cuts: no spawn, pack, pull or add tile on a prop, no room tile sealed. The one find was older: the called Warrens' two diggers are placed on rock (4,26 and 4,36), which freeNear moves.
6. *Handoffs:* HANDOFFS and CONFLICTS 2026-12-09 lane/solid-props (props block steps, not shots: the designer's call to keep; the duck puddle's class; the called diggers' tiles).

## 2026-12-10 lane/solo-town-recruit: Go on alone walks through town; the recruits card and Recruit rows
1. *Reproduce with the coach's residue printed.* The local world plus a dump of `client_state->'coach'` and `account_coach` at each beat showed the cause in one run: `quiet:"more_heroes"` keyed to the Thicket session for Level 5 to 10. A hunt is one "visit" however long it runs, so a visit-only release meant hours.
2. *Before narrowing a ruling, count its guards.* My first fix ("a step is never held") turned TC-7 red and would have turned B-18 red too: three guards enforced 24.7 for every card. The ruling's own words ("until something changes") allowed a fix that keeps all three: the quiet key is the visit at the server's Level (quietKey).
3. *A coach test harness needs the account's reads.* Without `cs.accountCoach`, a READ card is judged null and never current, so a test of a tip passes vacuously (sewer coach-hold's first re-aim walked past Depth).
4. *Replay the reporter's exact habit after the fix.* With the Level-keyed quiet alone, the Got-it-on-everything replay walked Depth (L6), food (L7), drink (L8): the recruits card sat four tips deep, one Level each. Its rank was the other half of "never ranked"; it now leads the hunt's tips (TO-11 proven red on the old order).
5. *Close into town, don't open Hunts.* The coach is not drawn while a window is open (coachCovered), so a town card cannot show over Hunts. Go on alone closes the card when the held card's window is not Hunts (back-in-town.js aloneWay), and opens Hunts as before with tips off or when the card is the ground's own Enter.
6. *Handoffs:* CONFLICTS 2026-12-10 lane/solo-town-recruit (a Got it in town quiets the rest of the town walk; more_heroes now ahead of Depth; the away card's outgrown Go to; Cook your catch waits for THICKET_BEHIND).

## 2026-12-10 lane/solo-town-2: the away card's Go to through town; scene.js under its cap
1. *One rule, two doors.* The away card's outgrown press asks the same aloneWay over that hero's held card (another hero's read on a copy of ctx), so both ways out of a Cellar end route alike. TO-12 drives renderAway.act with a stub wm in node; no browser needed.
2. *Split where the anchors are fewest.* `mutant-anchors --for <file> --list` shows every anchor patching a file; the frame's effect composition (effectsAt, placeOfFx, fxLifeOf) carried 3 of 94, re-aimed to scene-fx.js and re-proved (hunt-scene --mutate 92/92). A block with player text (standIn) would have moved text-home debt into a new file.
3. *A module boundary costs gzip.* +65 B to town with the away fix; raised with the tool and its reason.

## 2026-12-10 lane/ring-dance: one claim a tile, no two walkers trade one tile
1. *Trace the dance at 100 ms before naming the rule.* The brief's candidate (a monster's ring slot skips a hero's walk) alone left the hall's named add dancing: the Melee hero took the add's slot first. The class needs every door: hero standable, ring slot, queue tile, shooter tile (pairs over 6 configs: hero side alone 2, slot + hero 17, all three 0).
2. *A walker's goal is its claim; claimsOf lists monsters first.* An engine-parity mutant anchors on claimsOf's last line, so the new monster loop sits above the hero lines and the anchor still matches once.
3. *Detect the class on the settle's own track, not inside the engine.* A trade is one unit stepping A,B,A,B (4+ steps, each within 3 s, no blow between); a pair is two trading at once within 2 tiles. Base: 8 pairs in 3 of 34 runs; fix 0. Step floors 5 and 6 leave base one pair, so 4 is the floor the old-engine mutant needs.
4. *A stress control must allow a legitimate wipe.* A full box (density 8) at a ground's top Level wipes the Flooded Wing's Melee four in 5 min once monsters stop dancing; the sweep's control asks three runs in four to fight on, not every run.
5. *Compare two cuts by step time, not tile list.* A unit standing still across a 10 s cut repeats its tile in the track; dedupe by tile and time, or the viewed and closed fights look different when they are not.
6. *A claim relative to a unit never binds that unit.* The first cut let a monster's slot claim bind the tank it was coming for: a lone tank could not plant on open ground among his own pack's slots and stood where the ring was sealed (Sewer box 5 of 8, found only by guards-for's full roles run, not the one case I ran). Run the owning module's whole test file after an engine rule, not just the new case.
7. *An engine move can strand a mutant's fixture.* The best-tile plant mutant was read on one pull that the new claims no longer produce; scanning planted starts on four maps found four pulls that still show it. Re-aim the fixture, never drop the mutant.
8. *An engine change can wake a test branch that never ran.* tower-chest's "still climbing, leave first" branch had never landed a leave (the drive stopped a span short of the leave's close time); the base climber always fell first. Probe the row (ended_at, leave_at, settled_to) on both engines before blaming the engine.
9. *Known left (not this class):* a Melee hero in a churning ring re-aims every 500 ms and can flip between two goals reached from opposite sides (4 steps, then it settles; 1 run in 51); a single monster bouncing between slots it cannot reach.
## 2026-12-11 lane/set-reds-1211: four set reds (hunt-scene, MS-1 alerts.js, CR-1 canvas-backend, text-home)
1. *Bisect with `git archive` when worktrees are off limits.* src+tests+tools+art+assets/world of two set commits into the scratchpad ran hunt-scene in each: db4856a90a green, e3e750ba19 (art-gen-1210b) red, and that merge moved no code. A tool that needs esbuild runs there with NODE_PATH at the main checkout's node_modules.
2. *An art batch can retire a test's premise.* SC-15 needed a facing with no flinch; the rat's north was the last one any combatant lacked. A test of a fallback the atlas no longer exercises reads it on a book with the art taken out (withoutFlinch), never on a hope that some sprite still lacks it.
3. *Read the frames before taking a cause.* The brief's cause for SC-10 (the idle after a se swing) did not match the frames: every standing frame was e; the one se frame was the swing thrown mid-step at S0+150, aimed from where the draw lagged (SC-25 pace) instead of the tile the server struck from. The renderer fix (aim from the step's tile, timeline tx/ty) kept the guard as written; a mutant planting the old aim is caught by SC-10.
4. *Split the block no anchor touches.* alerts.js's switches (alertShown, setAlertShown, the residue read) carried no mutant anchor of 116, so the MS-1 split re-proved nothing.
5. *Handoffs:* DISCOVERIES 2026-12-11 (a swing mid-step turns 45 degrees mid-clip, to the art-director/hunt-view; the recoil plays for no shipped sprite).

## 2026-12-11 lane/tower-trait-reads: a Tower weapon reads as the Rare it is; the Lab counts its Trait
1. *One rule, every surface.* `standingOf(id)` reads the row's fixed Traits (source-names.js itemTraits, the twin of `hr_piece_fixed`), so the bag frame, the kind line, the doll's slot step, the chest haul's icon and the Market's icon all follow one line; `nameWithTraits`/`traitWords` say the Trait and rank on the lists (pocket label, picked line, worn line, fit rows, Storage, compare, Market).
2. *A narrow line cuts a long name.* `.hw-pick-name b` and `.hw-line-name b` are nowrap with an ellipsis: the first shot read "Palisade Sword · W…". On those two (the picked line, the Market rows) the Trait leads the small line under the name, as a Trait piece's fit row says it; lines that wrap keep it after the name. Shoot before calling a words change done.
3. *The Lab's twin of hr_worn_traits_of* is `tools/balance-sim/worn-traits.mjs seatTraitsOf`: fixed Traits of every worn item first (by equip slot, the server's order), then piece Traits only where the slot has room left. Gold axes at L90 Steady: 61,680 dealt/h before (the ladder's rune_hatchets, Worrier never held), 63,408 after (held on 385 of 1,080 blows).
4. *A new parity cell can find a gap that is not yours.* The first stance cell in parity found lab-core never logged the Danger pulls cell.mjs records (`party.danger`): every stance cell differed. Mirrored; parity's diff probe (shape by key) named it in one run.
5. *GS-6 reads comments.* A Trait's name in a src comment ("Worrier III" as an example) is a red: examples in src say `<Trait>`.
6. *Handoffs:* HANDOFFS 2026-12-11 lane/tower-trait-reads (Art: the Rare frame on Tower weapons and the Mantle; ring-dance: upgrade-pick.js prices a worn Tower weapon as plain; Coordinator: the Lab's chest-kit and BIS cells now carry the fixed Trait).

## 2026-12-22 iron-set37: set/v0.3.37 merged into the iron UI branch (52 conflicts)
1. *diff3 first.* `git checkout --conflict=diff3` on every conflicted file shows the base, so "ours reworded, theirs deleted" (prep stamina, market keys moved to town.js, shop temper_next) is read as a rule change or a move, not a coin flip.
2. *A key that moved files keeps the other side's rewording.* The set moved 28 market rows to `text/town.js` (SITE-10); the iron rewording of one of them had to be carried there by hand, or the merge silently reverts it.
3. *Two raises on one base's room overflow.* Both sides grew into the base's 1.1 KB / 2.9 KB boot-path room, so the union of their moves fell short; measured base, ours, theirs and merged (`git archive` + build-site --check), then `--boot-path-raise` with that reason. MP-6 (sign-in 520 KB on disk, a constant) has no raise tool: two stale boot.js comments were tightened instead; it sits 36 B under.
4. *A harness default can flip a rule.* The set's window manager defaults `stack` off; every older harness that builds one without it now plays one-window-at-a-time (ui-skin US-3 red). CONFLICTS 2026-12-22.
5. *Pre-existing reds named, not fixed:* hunt-core/sewer first-hour-roads, coach-folds, tutorial-shell-facts (same 3 on the iron side before the merge). iron-kit.js's 81 type errors (the kit lane's WIP) were typed (KitOpts) so the ratchet could be re-measured, not hand-merged.

