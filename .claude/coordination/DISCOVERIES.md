# DISCOVERIES

_Important things agents learn about the codebase, game, or constraints. Append new entries at the top. Every entry: DATE · AGENT · DISCOVERY · AFFECTED SYSTEMS · REQUIRED ACTION. This is how the team avoids rediscovering the same knowledge._

---

## 2026-12-11 · game-designer (lane/d-tower-dials) · the balance sim plays the tier path where the server starts Steady, and V4's fronted pool had no tank
- **DISCOVERY:** (1) A `tools/balance-sim` cell with no `options.risk` plays the tier path (`dangerOn` false: no roles, no splash, no climb, the monster rows as written). The server never starts one on an open ground: `hr_danger_freeze` (1105, after 1057) freezes Steady on every scale ground when the plan names no Risk, from the floor for a hero that never held one; only a density on the instance or a stance outside the catalogue skips it, and no client intent sends either. All 11 open grounds are on the scale. So every `first-week-bands` case (solo, party, glade-harder, words, rungs, pull) reads a hunt no player can start. glade-harder's healer reads 1 dip under 25% in 4 tier hours and 0 in 16 Steady hours. (2) `tests/lineup-v4.mjs` V4-3 compared the frontless fours only with hammer-fronted fours. With the tank in the pool the front seat wins 11 of 12 grounds after one claim a tile, and a tank four holds deeper than any hammer or frontless four on all 12.
- **AFFECTED:** every sim guard that plays a scale ground without naming a Risk (first-week-bands first; read others the same way before tuning a row for them), the Glade's and the first grounds' monster rows (on the scale the formula writes their health and blows, so a row cut moves only the tier path), V4's lineups.
- **REQUIRED ACTION:** QA: HANDOFFS 2026-12-11 (first-week-bands onto the scale). Anyone handed a sim band red: check which path the cell plays (`options.risk`) and whether a player can start it, before naming a dial. Designer: the tank four is the best four on 9 of 12 grounds, 1.03x to 1.35x the hammer mixed four C7 reads; read it with the next reference re-cut.
## 2026-12-11 · game-designer (lane/d-tower-dials) · a ranger's crit fills the gear slice from a full leather set of item Level 60, and the weapon answer fills it on any weak target's basic blow
- **DISCOVERY:** (1) `src/core/hunt/amount.js heroRows` counts crit's mean as gear-slice steps. A hero's crit is its pieces' `critB`, its armor set's tier in percent (`combat.js armorSetBonus`, five pieces of one tier and class, any class) and a ring's Keen, and leather adds crit by the piece, so a bow's crit is 20 steps at Muster Barrows and 28 at Krell's Hold (every other seat's 6 and 7). From about Level 50 every offense Trait, a Signature's step and the weakness answer add 0 to a bow or crossbow user (Krell's Hold: 92,840 an hour bare and with each of five Traits). (2) The weapon answer is 52 steps, so on a weak target's basic blow it fills the slice alone for every seat, and a Trait that holds only there (Soft Scale) reads about 0. (3) `tools/balance-sim/pool.mjs` holds new jobs while the PC is over `cpuMax` (85% by default) for up to 40 tries of 4 s each, so on a shared PC at 96 to 100% a run crawls unless it passes `cpuMax: 100`. (4) `tools/guards-for.local.mjs` does not pick `tests/edge-bundle.mjs` for a change to a data file the engine imports: a comment in `traits.js` put hr-accrue 131 B over its ceiling and only a hand run of edge-bundle saw it.
- **AFFECTED:** every ranger Trait or Signature read, Soft Scale, the 12-10 Tower read, Lab runs on a busy PC.
- **REQUIRED ACTION:** Systems: CONFLICTS 2026-12-11 (crit's own cap). Designer: the weapon answer's place, measured before Wyvern Roost opens. Anyone reading a Trait on a ranger: read the slice (`ledgerSteps`) first. Reliability: teach guards-for that edge-bundle reads every module the edge packs (`tools/pack-edge.mjs`); until then a lane touching src/data or src/core runs it by hand.
## 2026-12-11 · systems-engineer (lane/tower-trait-reads) · shooting Storage or the Market on a fresh local-world hero
- **DISCOVERY:** (1) A hero just made sees four top-bar windows (the Path, `src/session/path-sections.js`): the T and M keys open nothing, so a shot walk waits out its timeout. (2) The replayed chain keeps the Weighhouse closed (`hr_market_config.enabled` false: Browse hides its search) and `hr_market_listing_gate` refuses a listing below `min_level` 10 (`market_locked`). (3) The 2026-12-10 entry's action for Systems (below) is done: the Lab unions `fixedTraitsOf` per seat (`tools/balance-sim/worn-traits.mjs`).
- **AFFECTED:** any `tools/qa/local-world.mjs` walk past the first screens (visual gates, QA shots).
- **REQUIRED ACTION:** In the throwaway world only: `update public.player_state set client_state = client_state || '{"showEveryWindow":{"on":true,"at":1}}'` (the player's own Settings switch) before a reload, and `update public.hr_market_config set enabled = true, min_level = 1` before seeding a listing.

## 2026-12-10 · game-designer (lane/d-tower-chests) · on a scale ground a +skill only aims, and the Lab never wears a plain item's fixed Trait
- **DISCOVERY:** (1) `combat.js` reads a weapon's +skill for accuracy only once the step pipeline sets the amount (any hunt with a stance on a ground with a refLevel), so a +skill weapon measures within noise of its twin: the Tower's +1 to +4 was +0.0 to 0.7% of its wearer's damage. (2) A Trait plays only with a stance (`amount.js stepsOn` reads `dangerOn(world)`): a Lab or test hunt with no `risk` plays the old chain and every Trait reads 0, silently. (3) `tools/balance-sim/cell.mjs` hands a seat only `cell.traitsBySeat`, never the Traits its worn plain items always carry (the server unions `hr_piece_fixed` in `hr_worn_traits_of`), so a kit wearing a Tower weapon or the Barrow-King's Mantle under-reads.
- **AFFECTED:** every balance read of a +skill item or a fixed-Trait item; `tools/balance-sim`, `tools/balance-program/grid-kit.mjs` BIS kits.
- **REQUIRED ACTION:** Systems: union `src/data/gear-steps.js fixedTraitsOf(item)` over each seat's worn items in the Lab, as `hr_worn_traits_of` does. Anyone measuring Traits: set `options: { risk, danger }`.

## 2026-11-27 · game-designer (lane/designer-greater-mend) · a town's borrow card says when a move opens, never what it costs
- **DISCOVERY:** the Talents window's town and Havora options (`src/shell/windows/talents/card.js`, the `.rdw-opt-at` line) show "Opens at Level N" from `borrowBand`, but not the band's price. A hero reads "Use Greater Mend with any weapon" and gets a fifth of its heal (the fourth band, −80%), or −30% / −50% on other moves, with nothing on the card to say so. A good mechanic that reads badly: the price is the decision.
- **AFFECTED:** the Talents window (R-UI), every border town and the Havora crossing.
- **REQUIRED ACTION:** Art Director with Systems (client): show the band's price on the option beside its opening Level, one short genre label from `borrowBand(...).penaltyPm` (for example "−80% power"), a text row not a code string. No data change needed.

## 2026-11-26 · art-director (lane/a1-rare-frame) · where a Rare or Signature renders a placeholder today (v0.3.0 gate 12)

No emoji is rendered anywhere for an item: the `icon:` emoji fields in `src/data/items.js` are data no screen reads. The placeholders are:

| # | Where | What a Signature or Rare shows | Action |
|---|---|---|---|
| 1 | Every `itemIconHtml` surface (bag, Storage, worn slots, picked item, loot rows, hunt summary drops, return card Best find, market, monster and wiki drop lists, Hunts' Rare list) | a Signature id has no ITEMS row and no art: the generic chest glyph inside the gold frame, the name spelled from its id ("Cairn belt"), filed under Other | S1: an ITEMS row keyed by the Signature id; then the icon (HANDOFFS 2026-11-26 art director, sample of 5) |
| 2 | `tower-chest.js revealHtml` (the find rising from the Hearth Chest) | an `<img>` of `PIXEL_DIR + id`: a Signature from the Gold lock (#16, #19, #37) with no art is a broken image, and no frame | when the Chest's Signatures land: draw the reveal through `itemIconHtml` (the haul list below it already does) |
| 3 | `share-card.js` (the rare find's card) | no ITEMS row: no icon, so no frame; the name in gold | lands with #1 |
| 4 | the rare-drop alert line (`src/shell/widgets/alerts.js`) and the combat log / scene float | a glyph and the item's name, never its icon or frame; the event names an item id, not a piece | T1's drop moment: the rare_drop event carries the piece (its rarity, its Signature), the alert shows `itemIconHtml(piece)` |
| 5 | every bag stack before T1 | the client has no piece row, only `{ id: qty }`, so no Rare can show its frame yet | T1: project trait_pieces rows and pass them to the surfaces (one call each, `itemIconHtml(glyphs, piece)`) |
## 2026-11-26 · qa-engineer (lane/ro-release-order) · the release order's first pass

| # | Found | Sev | Affected | Action |
|---|---|---|---|---|
| 1 | `release-plan` read "the hr-accrue right after NNNN" (an earlier NNNN) only as "this file goes after the edge", never checking NNNN was the file the edge follows. `1061-bar-metrics` asked for the deploy right after 1058 while the plan deployed after 1054, and nothing showed it | P2 | tools/release-plan.mjs | Fixed: rule `anchor` (EDGE ANCHOR refusal), a planted case, mutation-proved. The 1061 sidecar was re-cut to either |
| 2 | Hunts hold `world_shape_pending` from 1054's apply until `1058-hunting-blocks-hunt-sessions-catalogue` applies, because today's src matches only that file's shape row (production 2858418573, 1054 2158801959, src 2244835175). That is harmless in one sitting, but no note or tool said so | P3 | the release sitting | Written in HANDOFFS and 13-security-list section 6 |
| 3 | 1023's "scaled hunts are dark" is false on production (switch `everyone`, one hero with 57.6 bought minutes) | P3 | 1023, 1031, scaled hunts | Routed to lane/retire-tier-chain (CONFLICTS 2026-11-26) |
| 4 | 33 history sidecars still lead with STAGED for files production ran or later dropped. The DR record overstates what is left to run | P3 | supabase/migration-notes (history) | Evidence in 13-security-list section 5. Coordinator flips them with `migration-note.mjs applied` |
| 5 | 13-security-list was stale: four "held" rows were in the plan, and eight flagged sidecars (1059-company-trades, 1061-danger-grounds, two 1063-tower files, four 1069 files) plus 1024's gold-moving verb had no row | P2 | docs/design/redesign/13-security-list.md | Fixed: S-14 to S-21, L-3, section 3 re-titled, section 5 given production evidence |

## 2026-11-23 · qa-engineer (lane/ci-reds-orphans) · the orphaned "not mine" reds on set/v0.2.144

| # | Found | Sev | Affected | Action |
|---|---|---|---|---|
| 1 | tools/lib/guard-deps.mjs matched by basename: an import of `…/qa/local-world.mjs` counted as an import of `levers/world.mjs` (`\b` sits between `-` and `w`), and a path string `src/session/scaled-hunts.js` counted for `src/data/hunts.js`. Over the tree: 247 import pairs and about 4,200 path pairs picked by a name that was not theirs; every one of those checked was another file | P2 | tools/lib/guard-deps.mjs (guards-for, mutant-gate, preflight, mutant-scope) | Fixed: imports resolve to the real path (a `./` probe string also from the root), path strings bind on the whole file name and the tail of their directories; guards-for --selftest cases + 4 mutants |
| 2 | guards-for ran by-hand tools no workflow runs (the `*-world.mjs` walks, the retired T-03 party-class-xp-line), so lanes reported their reds as the set's | P2 | tools/guards-for.local.mjs | Fixed: tests/guards-unregistered.json `guards` entries are named, never run |
| 3 | The three world walks were stale against the redesign, not game bugs: a hero needs a way picked at creation (GR-24), a heroless account sees one slot (RD-Q6 a), and Hask's Ford is a Danger scale ground where Steady falls back | P3 | tests/char-wipe-world.mjs, hero-colors-world.mjs, away-recap-world.mjs | Fixed; all three green locally |
| 4 | Bold at Level 12 on Hask's Ford held Depth 1 (the bottom) for 100 s of play with 10 fall backs, the last at 7% HP, and no death. A fall back from Depth 1 has nowhere to go: is that a stance that can die? | P3 | src/core/hunt/danger.js, src/data/danger.js RISKS | Route: game-designer (Bold at the floor step: die, or keep falling back) |
| 5 | balance-sheet.mjs is red on the set head (`ref-hero-generated`, GitHub db-replay-8 too), so it judges no mutant while red | P2 | tests/balance-sheet.mjs | Route: the balance lane that owns ref-hero rows |

## 2026-11-22 · systems-engineer (lane/ar6-goodbye-stamp) · AR-6, the lost goodbye stamp

| # | Found | Sev | Affected | Action |
|---|---|---|---|---|
| 1 | AR-6's cause: the goodbye put (alerts.js leaving, flushResidue keepalive) only reached `fetch` after `await o.token()`, so after the pagehide handler and its microtasks. A page being closed can be torn down right after pagehide, so on a starved CPU the stamp never left and the card counted the watched hunt. Reproduced in headless Chromium with CDP CPU throttling at the close: 30x, old code 0/5 landed (card +33,583 Level XP for 1 h, the reported symptom), 10x 3/3. A real close on a slow or busy device loses it too | P2 | src/session/server.js post, src/net/auth.js tokensFor, src/app/boot.js | Fixed: a keepalive call sends with the token in hand (`held`), inside the caller's turn; a hidden page sends a pending stamp even inside the residue debounce. session-core RES-BYE (3 mutants). 30x: 3/6 landed after the fix |
| 2 | No client change can make the goodbye certain (a crash, an OS kill, a starved tab). The return still counts from the last stamp that landed: in view that is at most STAMP_EVERY_MS (10 min, 3 for a new hero) of watched hunting. A strict "never overstate" needs a server-known boundary: the engine marking the viewed character's numbers at its viewed polls (a server awaySeen), or the in-view stamp renewed every LEAVE_EVERY_MS (+1 put a minute per viewed hero, against the 2026-11-01 cost cut) | P3 | src/shell/away-recap.js, hr-accrue, hr_state_of | Coordinator: pick one (lane C + engine, or a cost call); not built here |
| 3 | AR-6's CONTROL counted any account's stamp of any age. It now reads this account's row and, for AR-6, requires the goodbye's own time (at the close, not the hunt's first stamp). Mutant (leaving writes no stamp): CONTROL red, where the old check passed | P3 | tests/away-recap-world.mjs | Done; `--only AR-6[,..]` runs sections alone |

## 2026-11-22 · qa-engineer (lane/set144-reds) · the manual-walk reds on set/v0.2.144

| # | Found | Sev | Affected | Action |
|---|---|---|---|---|
| 1 | away-recap-world AR-1, AR-9, AR-11 and `local-world.mjs smoke` were stale, not game bugs: a gathering job now ends at its count (1026 job counts, default 100), Carry on is the away card's one gold press (Tyler 27-1), and a Level 5 lone hero's outgrown card leads with Recruit your party (1052/1053). Neither file is on GitHub (guards-unregistered.json: manual walks), so nothing judged them | P3 | tests/away-recap-world.mjs, tools/qa/local-world.mjs | Fixed to the current design; mutants (job end dropped, two gold presses, Recruit not leading) each red |
| 2 | AR-6 is intermittent: red 2 of 3 runs on the same source. The return card credits XP from the first in-view stamp (about 250 XP into the hunt), so the goodbye stamp written on close (alerts.js leaving, stampAway(cs, true) + flushResidue keepalive) did not reach the server. Its CONTROL step only checks that SOME hunt stamp exists. Not ruled out: a real browser close losing the goodbye, which makes the card say "+33,859 Level XP" for an hour away when most of it was watched | P2 | src/shell/alerts.js leaving, src/shell/away-recap.js stampAway, src/session/character-session.js flushResidue, tests/away-recap-world.mjs AR-6 | Route: systems engineer (does the keepalive put survive a close; tighten the CONTROL to the goodbye's own stamp) |

## 2026-11-22 · qa-engineer (lane/a-ci-reds-social) · the social layer's reds on set/v0.2.144

| # | Found | Sev | Affected | Action |
|---|---|---|---|---|
| 1 | A dynamic `import()` of a module the game half already holds is not free: boot.js's `import('../social/friend-link.js')` made it a bundle entry, and esbuild re-split every chunk whose entry set changed (sign-in 12 to 13 modules, town 21 to 24). Reach game-half code through `G` once it is loaded | P2 | src/app/boot.js, SITE-10 | Fixed (G.arriveByLink); 12 / 21 again |
| 2 | An account-wide write still answers with ONE hero's envelope (rule 11): name the hero on screen as p_slot and carry `hr_state_of(uid, p_slot)`, as 1017 hr_farm_tend does. The Friends window had paid a second hr_load for every quiet press | P2 | 1045 hr_presence_quiet_set, friend-link.js, friends.js | Fixed; session-core QUIET-CARRIES. live-hash baseline wants a Coordinator `--write --no-live` (the signature moved) |
| 3 | apply-order-honesty's last-toucher rule mis-fires on a generated catalogue: every forward file restates its trigger body byte for byte, so live = replay says nothing about the newest file. Evidence now walks back over identical literal restatements (comments inside the body count, as the md5 does) | P2 | tests/apply-order-honesty.mjs | Fixed; 5 planted cases, 3 mutants each red |
| 4 | say-why SW-2 is red on four lane/c-social controls with no visible reason: clan.js:117 (Join a full clan), clan.js:125 (Found with no quoted price), friends.js:119 (Copy link before the code), friends.js:123 (Quiet presence with no `presence` section). Pre-existing on 020f01ac4 | P2 | src/shell/windows/clan.js, friends.js, src/data/text/clan.js, tests/say-why.mjs | Fixed (second pass, coordinator's ask): the press reads Clan full / Waiting for the price, the empty link field reads Getting your link… (or No link right now when refused), the switch's line reads Waiting for the server. REASONS rows; 5 static plants each SW-2 red |
| 5 | chat-social CW-8 is red at 1440x900 on the set's own source (my six src files put back to 27ad7f5c2's: same red): the folded hunt-bar tips `[data-hs-widget="hunt-topbar"] .hs-pointer.is-min [data-hs-act="coach-open"]` was blamed first. CORRECTED on the second pass: the folded tab lands; the red is the next press, Don't show tips, which ed344328c (D-1 1.3 rule 5, Chat never moves for the card) hides by design when the card is tight (shell.css: no words, no foot) | P2 | tests/chat-social.mjs CW-8 | Fixed in the test: pressed only where the card shows it; a new CW-8 mutant (an open, not tight card hiding its foot) caught at 922x423 |
| 6 | Since ed344328c a desktop hunt card with no room over Chat (a four-seat party at 1440x900) is tight for the whole hunt: pressing its title opens it to a title, a minimize and a close, with no words and no Don't show tips (Tyler 2026-11-11: every card has both). A press that shows nothing | P3 | src/styles/shell.css is-coach-tight, hud-room.js dockCoach | Route: art director (what an opened tight card shows under the hunt bar) |

## 2026-11-21 · qa-engineer (lane/a-ci-reds-pre-wave) · the four unowned next reds (04c T-04..T-07)

| # | Found | Sev | Affected | Action |
|---|---|---|---|---|
| 1 | T-04: to-hit as a ratio (2398754cb, bisected: its parent green, it red) left a Melee point unable to pay for armor over the line, so the hidden armor sample's heavy plate pieces read 100.07 to 100.60% of the line. Re-cut by the file's own sizing rule (most armor under the line): Breastplate 105 to 100, Leg Plates 86 to 81, Visor 70 to 55, Watchman's Helm 84 to 67, Limewashed 130 to 128. The Breastplate and Visor now sit AT the line's armor with a Melee cost: their "heavy" trade is gone (atkB -8 buys only 4 armor back; strB buys it) | P3 (hidden content) | tools/balance-sim/staged/armor-line.js; the Roost healerTiers deaths were measured with the Leg Plates at 86 | **Game Designer / FB-8 stage 1**: re-price heavy plate in strB (or another lever) when the uniques are re-cut; re-measure the Roost's healerTiers |
| 2 | T-05: `blessingPrice` is alive since 184f28d45 (the Balance Lab's lab-core.mjs, an entry tool). `skillCapOf` and `totalLevel` are dead again, correctly on the baseline | P4 | tests/dead-exports.baseline.json | Done (pruned with --write) |
| 3 | T-06: the sign-in stage carried src/world/core/camera.js and the whole src/data/world/art-budget.js for one string, MOBILE_QUERY (sign-in.js, off-why.js). It now lives in src/render/mobile-query.js: sign-in 197.9 to 195.2 KB gzip, 12 modules. The cut is inside BOOT_SLACK, so the ceiling (202,673 B) was not lowered: FB-5 has 2.7 KB of room | P2 | play.html preload, src/app/game-modules.js | Coordinator: lock it in with `--boot-path-write` if the room is not wanted |
| 4 | T-07: CW-12 slept 1500 ms, exactly SESSION_CONFIG.residueDebounceMs, before reading the residue put, so a busy runner lost the race. With a 300 ms stub answer the old check reproduces the CI line. CW-7 (2200 ms) has the same shape with 700 ms of margin | P1 (red in-page test) | tests/chat-social.mjs | Done for CW-12; a test reading a debounced put waits for it, never a fixed sleep |

## 2026-11-21 · systems-engineer (lane/c-balance-matrix) · the measuring tool's step 1

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | Every buildCell cell (grid, matrix, ground rates) now plays the real death rule, Blessings, real shopping and the four seated as the real Krell four (hammer, bow, mage, healer). Cached grids, rates and paths read before 2026-11-21 used re-entry and the shield four | progression-grid.json, ground-rates.json, paths.json, atlas.json | Re-measure before quoting any survival, death or gold number from them |
| 2 | cell.mjs keeps re-entry (`deathRule: 'reenter'`) as the default for the legacy tables and guards that pin it | tools/balance-sim tables, tests that read runCell | A new tool asks for `deathRule: 'real'` (buildCell does) |
| 3 | Talents play through a scratch hook (patches/talents-hook.json): the game has no seam yet | 10-level-choices.md, the Talents build lane | The build lane writes the real seams; the hook's four edits are the spec |

## 2026-11-21 · systems-engineer (lane/c-balance-matrix, phase 3) · the proposed game is a base

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | Every balance tool can stand on THE PROPOSED GAME: `balance-matrix.mjs --base proposed` plants every recommended proposal of `tools/balance-program/proposals.json` on a scratch copy (cache `balance-matrix-proposed.json`); `--sweep --base proposed --variants <id>` measures one proposal's effect on it | balance lanes, the lab | Judge a new patch on the proposed game, not on today: `--diff <patch> --base proposed` |
| 2 | A knob on a proposal base is found on the line the proposals left (patchEdits plants edits first); a knob a proposal rewrote away is refused as `KnobGone` | knobs.json, sweeps | A proposal that removes a knob's line says so in its note; the lab marks that slider not on the proposed game |
| 3 | A proposal registered without the cells it reaches reads "nothing moved": GR-5b, GR-27 and world-2 move only the early grounds or the Dangerous row | proposals.mjs --selftest | The selftest's mini plan carries Levels 10 and 30, every tier and BiS; a new proposal that reaches other cells adds them there |

## 2026-11-21 · systems-engineer (lane/c-balance-matrix, phase 2) · sweeps on GitHub, Balance Lab v3

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | `gh workflow run <file> --ref <lane>` answers HTTP 404 for a workflow_dispatch file that is not on the default branch: a lane cannot dispatch its own new workflow | every new manual workflow | balance-sweeps.yml also starts on a push to `balance-sweeps/**` (`git push origin HEAD:refs/heads/balance-sweeps/<lane>`); once main holds it, dispatch works as written |
| 2 | A sweep job is about 9.5 min a knob on a 4-core runner (4 steps x 136 s) and the matrix hash read on Linux equals Windows', so the committed subset cache serves every job. The run's jobs queue behind the account's other runs (9 of 33 done after 25 min) | balance-sweeps.yml | Dispatch at a quiet hour; 33 knobs take about an hour of wall time |
| 3 | A knob changes a cell's PLAN as well as its play: under a formula knob a PROJECTED cell's placeholder rows move, and under a tier knob every harder tier's pull. The matrix plans on the copy's data (`dataView`); the browser re-derives both (lab-v3.mjs). Before that fix LIVE moved 0 of 10 projected cells for monster damage | balance-matrix.mjs, tools/balance-lab/v3 | Fixed here; parity.mjs v3knobs holds it (both paths' mutants caught) |

## 2026-11-21 · systems-engineer (lane/c-balance-matrix) · the balance matrix's first reads (subset, 1 seed x 1 h, real engine)

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | The solver's ground-rates.json played Dangerous and Deadly at the ground's BUILT pull: its jobs named the tier but no `density`, so a lone Deadly hero met Normal's crowd and read 0 deaths (the grid, which passes the tier row's pull, read 104-219). On the matrix's cells a lone MID hero on Krell's Deadly at 85 dies 42 times in 2 h | atlas/measure.mjs, paths.mjs, sources.mjs (V3) | Fixed here: ground-rates.json is written from the matrix's `grounds` block (the grid's buildCell); re-measure it with `node tools/balance-program/balance-matrix.mjs --rates` |
| 2 | V4's seat damage is the seat, not the engine: on Krell's Deadly the harness heroes in the REAL four's ways (hammer, bow, mage, healer) at Level 79 take the real split (front 72%, healer 26%; real 69% and 28%); the grid's four (a sword-and-shield tank) puts 96% on the tank | standards.mjs PARTIES, every party survival and supply band | Game Designer and the baseline lane: decide the four the bands are read on (the real players' or the ruled one) |
| 3 | `tools/gen-ground-stats.mjs --write` throws at the first monster row that lives in a ground pack (`no row troll_picker in monsters.js`): a STAT_FORMULA change cannot be written by the game's own tool today | gen-ground-stats.mjs, every formula knob | Formula roadmap owner: point writeRows at each row's file (matrix-regen.mjs does, for scratch copies) |
| 4 | Today's harness four at 85 on Krell's Deadly kills 1,386 an hour (real 1,251, +11%); the store bill is 1.9x real (the kit buys the Level's rune tier) | V2, F5 | The calibration row prints on every --diff |
## 2026-11-20 · qa-engineer (lane/c-hollow-proofs-browser) · the 21 OWED page runners judged by a named rule; the scan widened

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | P2 tests · named catch-alls filed a page throw under a rule id, so a crash read as that rule's catch: observability `OB-0 the browser checks stopped`, instant-press `IP-1 the page broke`, new-version-banner `t()` (`NV-n: threw`), chat-social's two loops (`threw:`; a comment there ruled a page throw "is caught"). death-popup `DP [tag] threw` and phone-touch `PH threw` had no id, but their loops counted any line | those runners | Fixed: `harnessFail`; `verdict` reads `<ID> threw` and `<ID> fixture:` as HARNESS (selftest plants both) |
| 2 | P3 tests · a plant that does not parse kills the page's module graph, and the first rule to look reads "the town did not mount", a named line: a crash scored as a catch in a browser | every page runner | Fixed: `judgePlanted` parses each planted .js first (`plantBroken`, node --check); selftest plants a broken and a blind parser |
| 3 | P3 tests · `HP-1/HP-6 the roll reads` has no id `ruleOf` can read: 2 honor-window mutants HARNESS | honor-window | Fixed: one id a line (HP-6 when the unshaped row is drawn, else HP-1) |
| 4 | P3 tests · hunt-screen HS-19's Swap press threw (30 s) under the HS-22 mutant: the Chat pane (opens at home since lane/a-chat-opens) lay over the bar's drop menu. Hidden on `next` because the gate scoped shard 8 to nothing | hunt-screen shard 8 | Fixed: a covered or off Swap is HS-19's red (3 s), never a thrown harness |
| 4b | P2 tests · 4 mutants the old loops scored as caught only by a throw (rehearsal 44866483507): chat-social "a whisper rejoin never catches up" (`rt.joinW is not a function` threw RC-1's own line away), both CW-8 mutants (a 30 s click on the hunt bar's tips under Chat's title), town-walk "boot opens only the viewed character" (`character(1).load` on null: no rule said boot must open slot 1) | chat-social, town-walk | Fixed: WH-2 guards the call; a covered widget press is CW-8's red; TW-11 states boot opens the other character (new rule line) |
| 4c | P2 tests · one real ESCAPE: death-popup "OK scrolls off a phone on a long card" (rehearsal 44869461943). DP-8 put its long words, waited 200 ms, and the card's repaint had re-written them (48 real characters; the card overflowed 4 px), so OK stood on screen with or without the sticky answers: the phone rule had gone vacuous | death-popup DP-8 | Fixed: put and measured in one task, the why line twice, a card overflowing < 40 px is a `DP-8 fixture:` line (HARNESS, never a pass) |
| 5 | P2 tests · the scan only knew the exact fail-count spelling. Widened (a list's length printed as caught unless filtered to the mutant's own rule or finding; a throw filed into the scored list; a named catch-all) it found 38 more runners; 9 fixed or cleared here (vitals and economy-watch selftests, town-life, town-yard-farm, button-system, drop-tables' floors; outfit-masks, town-criers, world-assets already filter by rule) | `OWED_FOUND` in `tests/_mutant-verdict.mjs`, 29 frozen | Follow-up lane: 21 file a throw into the list they score (titles, town-shows/works/crier, world-tick-*, hunt-live, hunt-scene-live, setup-slots, tally-tasks ...); 8 count any line (no throw path) |
| 7 | P1 tests (set, not this lane) · on set/v0.2.144 after lane/c-spell-rule: hunt-screen + hunt-screen-pure HS-20 (the wrong-weapon slot now reads "Requires Shield, sword, club, hammer or bare hands", the rule wants "Requires Melee weapon"), hunt-scene-live LV-25 control (187 kills in 10 min, wants 200+) and LV-27, balance-calibration and party-class-xp-line RED | in-page-3, client-guards, client-guards-2, in-page-11, economy-selftests | Coordinator: route to lane/c-spell-rule (a design call on the requirement words, fixtures re-measured) |
| 6 | P4 tests · a catch by a rule's own "zero console errors" clause counts (it is named) but is the page throwing, not the rule measuring the plant; `report` now labels it "by a console error" | every page runner | Read the label; RP-2's "the console errors are not attached" is a real rule and is not labelled |

## 2026-11-20 · qa-engineer (lane/c-hollow-proofs) · mutation proofs that passed because the harness threw

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | P2 tests · `tests/hunt-core/hunt-tiers.mjs`: all 25 mutants "caught" by `threw Cannot find module ... _is-main.mjs` (its plant copied tools/balance-sim without it). Re-proved: 26/26 by a named case; 2 could never load (balance-sheet's own throw) and now plant the reader half | hunt-tiers proof | Fixed here |
| 2 | P2 tests · the third time this class bit (h2.js `src/render` 11-18, to-hit-ratio 11-20, hunt-tiers): `R.ok(!!why, ...)` after `why = 'threw ' + e.message` in h1/h2/h35/h4 `suite()` and 18 hunt-core runners; tally-window and https-upgrade scored ANY fail line's first word; jewelry-rolls `if (why)` | every hunt-core proof, tally-window, https-upgrade, jewelry-rolls | Fixed here: `tests/_mutant-verdict.mjs` caseVerdict / caughtBy (a throw or `fixture:` line is HARNESS); its plain run now scans every runner in tests/ and tools/ |
| 3 | P3 tests · 21 page runners still count any fail line as a catch (the fail-count line), each a browser `--mutate` | `_mutant-verdict.mjs` OWED list | A hardening lane moves each onto judge/report/exitOf and runs its proof; the list only shrinks |
| 4 | P2 tests · once a throw stopped counting, 110 hunt-core mutants in 10 files read HARNESS: sewer 90 (plant lacked src/hunt-view, src/net, src/social, two market migrations, the alpha envelope), drop-tables 6 and forest-cave 4 (plants lacked hr-accrue, src/render), 10 caught by a load-time or designed throw (roles, abilities, world-state x2, temper x2, engine-parity x2, conditions, elements' fixture line). Loaded, 11 ESCAPED: real gaps | sewer, drop-tables, roles, abilities, world-state, hunt-tiers | Fixed here: plants widened; designed throws named as their rule; 4 rules added (sewer: the last hunt beats the highest, a held card an hour on, an empty slot with a full purse, chain cards past the Thicket; world-state: one owner a field); 5 mutants re-aimed (the reader half planted, or the sale-ladder floor re-measured); 2 sewer escapes were vacuous lines (`f &&`), now bind |
| 5 | P3 design · the sale-ladder floor moved under the income dial: a tier-4 rate can fall 0.075 -> 0.0667 (tier 5 0.033 -> 0.020, tier 6 0.015 -> 0.0088, tier 7 0.007 -> 0.0038) before a piece sells under its twin; the 11-08/11-13 "one notch under" mutants were inert since the dial and hid it | drop-tables sale-ladder, loot-sale.js | Game Designer: rule whether the slack stands (mutants re-aimed to the measured floors) |
| 6 | P4 code · `tutorial-sections.js` projects `death.saved`, read by no card since the 11-14 label ruling | tutorial-sections.js | Systems: drop the field (its mutant retired as equivalent) |

## 2026-11-19 · game-designer (lane/d-balance-audit-2) · the complete balance look (board "2026-11-19 Complete balance look")

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | The ledger rebuilds any hero's life: `player_ledger` combat rows carry `meta.delta.lx` (Level XP), `meta.ms` and `meta.mon`, so a running sum gives the hero's Level at every gold movement, hunted hours by ground, and first-hours paths. `hunt_sessions` keeps only about 20 rows a hero | economy and first-hour audits | Use the ledger, not the session table, for anything older than a few days |
| 2 | Scaled hunts and the Catacombs are OFF in `hr_feature_switches`. The first audit read their absence as zero use. The Tower went on 11-17 18:08 UTC | vitals, audits | Read the switch before calling a feature unused |
| 3 | A played life (XP and skills carried, the advised ground) reproduces real accounts: the newest player's first 12 h to the Level, the busiest four's Level 25 / 50 / 70 within 10% | tools/balance-sim | A life is a better pace check than a cell with skills set to the Level |
| 4 | Handoff, Art Director: the Rare reveal fires every few minutes in a four (a Rare-band drop every 0.5-1.0 hero-hours), so the big moment should be the Trophy band's. A stamina refill is one press a hero (18 presses in a minute in the record): it wants one press for all heroes with the total shown. The Hunts card for a party ground could say what it costs alone (the Warrens: twice the XP, no profit) | loot reveal, action bar, Hunts window | Board fixes 8 and 9 |
| 5 | Handoff, Systems: the Mill Cellar needs an end at Level 5 for a hero who entered under it (board fix 1), and the monster to-hit slope is the Defense training lever (`combat.js` monsterAccuracyPerPoint, board fix 4) | hunt sessions, combat | Board fixes 1 and 4 |

## 2026-11-18 · systems-engineer (lane/d-late-items-rescue) · the late-items chain re-landed on v0.2.139

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | P1 tests · `tests/hunt-core/fixtures/h2.js` planted mutant copies without `src/render`, so every mutant in damage, pull-cycle, roles, targeting and temper threw "Cannot find module ... player-text.js" and counted as caught. Fixed (the 11-15 fix never merged); with real plants all five stay green, and roles' "ranged distance measured from the leader" had gone vacuous (a ReferenceError: leaderOf no longer imported), re-armed. Still caught by a throw, not its rule: roles' "a bow is one-handed again" (chests.js refuses the data at load) | hunt-core suites | qa-engineer: a mutant caught by "threw" is not a proof; H2_WHY=1 prints why |
| 2 | P2 grader · the `--uniques` kit counts a Hearth Chest weapon as gettable (catalogue-coherence reach), so from 88 every hero wears its family's Platinum Tower weapon (Dawnsteel +4 skill) wherever no hidden unique beats it there. A weekly lottery read as a drop | tools/balance-sim/gear.mjs bestOf | game-designer: should a grade assume a chest piece? (a `--chest` opt-in is one line in `can`) |
| 3 | P2 data · special-attributes.js files +skill as `skillB`; the engine reads `meleePlus`/`rangedPlus`/`magicPlus`/`defensePlus` (combat.js SKILL_PLUS_FIELDS). The Mudlark's Mitts would ship as nothing | special-attributes.js, tests/special-attributes.mjs | game-designer + systems: move the catalogue to the engine's fields; uniques-proof U4 re-aims then |
| 4 | P3 · since Deadly brings six on the late grounds (lane/d-flat-party-xp), a healerless four holds Deadly on Carter's Rest, the Ox Road and the Roost (1 / 3 / 4 per 16 hero-hours at the floor); only the Vaults is a Healer's tier | late packs | none (measured, built) |

## 2026-11-18 · systems-engineer (lane/a-honesty-rescue) · three finished 11-16 lanes re-landed; one red found on the set

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | P1 CI · `node tests/entry-gates.mjs` EG-IDEM is RED on set/v0.2.139 (646a3f992): it re-applies the three 2027-05-05 entry-gates files after the WHOLE chain, and the later 2027-05-06 drop-homes and sewer-from-five hunt-sessions catalogues rewrite `hr_boss_calls` (his drops), so the older catalogue moves the rows back. No file of this lane touches what it snapshots | tests/entry-gates.mjs EG-IDEM | The entry-gates lane: scope EG-IDEM to the chain as of its own files (the TG-AGAIN / FS-AGAIN pattern), never loosen it |
| 1b | P1 CI · three more reds on a clean copy of set/v0.2.139 (646a3f992), the same on this lane: `hunt-live` LV-SCALE-SPELL (a scaled Sewer Muck Fling hits 128 over the scaled row's 121), `level-curve` C1 and its `--selftest` (grounds or monsters moved since the pace was measured, b400ad80 to 5aee7da5), `phone-touch` PH-6 (the 1440x900 desktop coach is capped at 586 px) | Sewer from 5 (lane/d-party-pace), the coach | The lanes that moved them; level-curve wants a re-measure, never a loosened fingerprint |
| 2 | Design fact · a Deadly four with no Healer dies only near the floor: the Muster Barrows 9.3 / 3 / 1.3 / 1 / 0 deaths in 16 hero-hours at Levels 55 / 57 / 58 / 59 / 60, Krell's Hold 6.7 / 1 / 0.7 / 0 at 85 / 88 / 89 / 90 (6 seeds a cell); a four with a Healer 0 everywhere | the Hunts page tier note, any later "needs a Healer" line | A pack's `healerTiers` is `{ tier: Level }`, said under the first Level measured at less than one death in 16 hero-hours (Barrows 60, Hold 89); AW-25 holds it both ways with `checks.deadlyFourNeeds` |

## 2026-11-15 · game-designer (lane/d-mage-110) · the balance-sim graded every staged ground without Krell's hall drops
- `tools/balance-sim/gear.mjs` reachWith built a staged ground's reach from `OPEN_GROUNDS` plus the ground and left out `OPEN_HALL_GROUNDS`, which `reachableSources`' own default carries. At Carter's Rest a Level 110 hammer wore the Ember Warhammer and Ember plate and a bow the Runewood Bow, while the Mage kept its Duskwood wand. Fixed on lane/d-mage-110. Every Morrow and Pauper Vaults grade before it read Melee and the bow a weapon tier short (Carter's Rest hammer 0.97 of the contract where it is 1.09).
- The Mage's high-Level lead was cloth's `magicStrB` (0.4 of plate's defence a slot), not spawn density: the board's "2026-11-15 The Mage at 110 and up".

## 2026-11-15 · game-designer (lane/d-catacombs) · past Dawnsteel the one formula gets harder with every Level

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | P1 design, every post-Morrow ground · Dawnsteel (tier 7, worn from 88) is the last armor, but the stat formula keeps aiming a ground's monsters at a same-Level hero. On one tree (the Morrow's three packs open, quick grade) Carter's Rest at 110 reads a lone tank's Normal low 73% and a four's Deadly 2 deaths; Unmarked Catacombs at 165 read 59% and 38. Spells are 6% of what lands. | src/data/balance-sheet.js STAT_FORMULA, the unique pieces (the Morrow's section 9), every ground past 128 | Tyler's call, on the board's "2026-11-15 Unmarked Catacombs" section 8: the uniques carry the armor curve, or the formula reads the gear a hero can have at that Level. Not papered over with a named exception |
| 2 | P2 economy, printed only · A lone melee at 165 eats about 300-350 Salted Lobster an hour (216 HP each against a 2,291 HP tank) and nets -33k to -34k; a bow +14k, a Mage +44k. The store's food stops at Level-50 sizes | src/data/supply-basics.js heal rows | NO PROFIT MOLDS: brought to Tyler as a case-by-case look, not tuned |

## 2026-11-14 · art-director (lane/b-map-audit) · a unit's feet land on its tile's SOUTH pixel row, so a bridge drawn on the tile rows misses them

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | P1 player-visible, fixed in data · compose.js puts a unit's contact row on the tile's south pixel row. The crossings had been placed by the rows they span, so the feet fell off them: the Glade's sluice boards and the Warrens' Drop (one 75 px deck over 91 px of water), the Thicket's log raft (6 px above the feet and 23 px short), the Sewer's grate (17 px above the feet). Rule [wet] in tests/world-assets.mjs now reads the painted pixels under every open tile's foot. | every hunting map's `objects` crossings, tools/world-art/crossings.mjs | Any lane placing a bridge: read it in tools/qa/region-kit.html with `at=` on each crossing tile, then run world-assets. |
| 2 | P2 art · The Glade's and the Thicket's fords are three open columns of painted deep water. Nine stepping stones (one a tile) now hold every foot, but a 3x3 lattice of one sprite reads as placed by a script. | mosslight_ground, meadowbrook_ground | Asset Director: paint both fords as shallows or a gravel bar (Wickstead's ford is painted dry and reads right), then thin the stones. |
| 3 | P3 class, not fixed · The engine's grid is materials only (src/core/hunt-ground.js): a hunter walks through every solid prop (carts, trees, barrels) the client draws on an open tile. Known since S1. | hunt-ground.js, every hunting map | Systems: export the compiled object mask to the engine (maskHash is the contract) when a ground is next reworked. |

## 2026-11-14 · game-designer (lane/b-barrow-numbers) · Krell's Hall measured, a mend that froze a fight, the March's tree, and a renamed id the Tally table still held

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | P2 design · In Krell's Hall the good bar with NO Challenge wins more than the good bar with it (100% against 95% at Level 98, 100% against 71% at 85; 40 and 24 tries on the real settle). Challenge pulls Hask and both Grave Guards onto the tank beside Krell. The Target setting is the answer that bites (95 down to 60 with damage left on Krell). The hall's warning tells the player to keep adds off the back line. | `src/data/grounds/krells_hold/pack.js` hall, `src/data/boss-halls.js` warn lines | Designer, before the hall opens: either the wave should threaten the back line more than it threatens the tank, or the warning stops pointing at Challenge. Not a blocker for the staged pack. |
| 2 | P1 class, fixed in data · A monster's mend sized like a hit can out-heal the slowest hero: three Pyre Priests at a full hit every 8 s left a lone tank (Level 110, Dangerous) in a fight with no end, no death and 7.5k XP an hour. The grader shows it only as one `feel-tier-less` row. | any future `shape: 'mend'` row; the grader | Systems (optional): a grader line for a held cell with almost no kills. The Pyre Rite is now half a hit every 16 s. |
| 3 | P3 art · The March's gather tree is the sprite `alder` on the data row `willow_tree` (a node kind must be a gathering.js row and there is no alder wood). It replaced the oak stand-ins on the Ford, the Slake and the Muster Barrows. `alder_b` and `alder_c` are unused: a kind has one sprite. | `hunt-grounds.js GROUND_NODE_KINDS`, the three maps' gather line, `tools/world-art/registry.mjs` (still says "on no map yet") | Art Director: read the three maps at x2 and flip the registry line. Systems, when the gathering engine lands: a kind that can draw one of several sprites. |
| 4 | P2 process · The 11-14 tier-7 rename left `hr_tally_tiers` naming the old ids: `gen-tally-tasks --check` was red on set/v0.2.130's tip. The forward file is `2027-04-21-tally-tier7-names.generated.sql`, staged last in the apply order. | every generated table that names an item id | Any lane renaming an id runs every `tools/gen-*.mjs --check`. |

## 2026-11-11 · qa-engineer (lane/r-client-health) · a tab left open for an hour stays flat; an own hero's hunt started elsewhere is invisible until the first flush (tools + one server routing)

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | Verdict, no bug · `tools/qa/long-session.local.mjs` (new) on the local world, party of 4 own heroes: 40 min watched (hunt aged 2 game min per real min), 10 hero switches, 120 window opens (Hunts, Bag, Character, Gathering, Market, Monster page), 30 hunt cycles, 15 min hidden, 5 min Chrome-frozen, a second tab on the same account. After 3 forced GCs: heap plateaus at 18-19 MB, DOM nodes, listeners (225-264), timers (6 timeouts, 9 intervals), canvases (19-24), WebSocket (1) and topics (8) are flat, 60 fps, 0 long tasks, no detached DOM after the churn (heap-snapshot retainer walk). Heap growth across hunt cycles is V8 compiled code, DevTools network buffers and the performance timeline's capped LCP/layout-shift buffers. | client | None. Report: `.claude/coordination/client-health-2026-11-11.md`. |
| 2 | P3 · An own hero's hunt started anywhere but this page (a second tab, a phone, a party Start from outside) shows "In town, idle" until the world tick's first flush settle frame (flush_seconds 90). The local world's 5 consecutive 70 s party hunts started from outside never showed at all. `hr_party_nudge` (2027-02-11-party-nudge.sql §1) skips the caller's own account, on the premise that "the acting client re-reads its own"; that holds only for the tab that acted. A press of Enter there in the meantime is refused, and the refusal's resync heals it, so nothing sticks. | `supabase/migrations/2027-02-11-party-nudge.sql` hr_party_nudge; solo starts send no nudge at all | Route: backend-architect (lane C). Nudge own heroes too (the client already coalesces: one hr_load per nudgeMs), and consider a nudge on a solo hunt_sessions insert. |
| 3 | P3 tooling · `tools/qa/pane-probe.js` waited for ever on a hidden tab: it counts animation frames, and a hidden tab gets none. That is the "QA tab froze after idle" of CLAUDE.md §9 as the tool saw it. The page itself resumes in ~150 ms when shown and in ~140 ms when thawed from Chrome's freeze (measured). | `tools/qa/pane-probe.js` | Done: it answers at once on a hidden tab and marks a run whose frames stop part way `stalled`. Proof: the old probe HUNG (15 s cap) on a hidden page and on one hidden part way; the new one answered in 1 ms and in 5 s, `stalled: true`. The harness's HIDDEN phase now runs it on the real hidden page. |
| 4 | P4 harness lesson · `page.waitForSelector` and `page.$` answer an ElementHandle, and one never disposed keeps its whole tree alive after the page lets it go: 2,120 retained nodes per window round and ~1,200 for the first hero switch, read as a leak. | any page harness that measures nodes | The harness waits with locators (`seen`). tests/perf-budget.mjs PB-LEAK already uses page.click only. |

## 2026-11-10 · qa-engineer (lane/a-ci-first-run) · why release runs go red on their first try; a cancelled sweep and a silent install; `mutant-writes-tree: no` (tools/CI only)

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | P2 process · The 60 newest smoke.yml runs on main and release/* (11-06 16:01Z to 11-11 00:06Z), every red log read: 30 green, 16 red, 14 cancelled (6 of them with a red or a cap inside, 8 cancelled with no verdict). Releases v0.2.103 to v0.2.116: 3 of 14 green on their first run (21%). Causes, by red runs: a proof the change left behind (an escaped mutant, a stale anchor, a clean control red) 12; a forgotten pin (typecheck ratchet 3, comment ratio 2, a mutant-rules row 2, module-preload 1, hand-rolled isMain 1) 8; the cancelled sweep, #2, 3 (5 runs forced into full); alpha-windows "Equip upgrades" HARNESS `page.click: Timeout 6000ms` 3 (fixed 11-10 by lane/a-aw-harness-step, none in the 9 runs since); client-guards cancelled at its 32 min cap in a full sweep 3 (fixed 11-10 by the client-guards-3 split, now 15 of 32 min in the 11-10 nightly); a real content red 2; one each: the install stall (#3), AW-60's fixed 500 ms (fixed c3834be8e), chat-social CW-3 (fixed 11-06), `registerHooks` on Node 20 (fixed), a GitHub runner shutdown. | smoke.yml runs | Fixed here: #2 and #3, the two harness causes still open. The first two rows are process: `preflight --proofs` and the FIRST/LONG pins are the tools for them. |
| 2 | P2 process · `readNightly` took dispatch 42735502405 on main as "the last nightly". It was cancelled at 5 min with 0 of 45 jobs judged. For 15 h, until the 11-10 nightly, every job of every push ran every proof: 42743412477, 42758317717, 42766578296, 42785532468, 42833851633. Three were red only for what that full sweep added: client-guards at its cap twice, and escapes or stale anchors in jobs those diffs never touched (drop-tables caster-floor, db-replay-9 ANCHOR, party-pull-bound, hunt-tiers-db, settings-registry STALE). | `tools/lib/ci-history.mjs` readNightly | Done: a sweep cancelled before any job reached a verdict is passed over (up to 4 sweeps back), and the sweep before it decides, under the same 48 h. A sweep cut short with one job judged still counts, and its cancelled jobs still run in full. Regression: mutant-gate --selftest gets 2 nightly checks and 2 mutants. The first check is red on the old reader. |
| 3 | P2 CI · Run 42758317717 attempt 1, in-page-2: "Install Playwright + Chromium" was silent for 43 min 49 s inside the apt seed block. "apt archive seeded" never printed, and the block's only network call is `sudo apt-get update -qq`, which had no deadline. The job hit its 44 min cap with no test run; the re-run went green. (The jobs API files the composite's whole stall under that step. The log shows the install itself was never reached.) | `.github/actions/playwright-chromium/action.yml` | Done: `timeout` on the index refresh (if it stalls, nothing is seeded and the install downloads) and on the install (two tries; apt keeps the .debs the first try finished). Regression: ci-shape CI-SHAPE-11 requires `timeout` on every apt-get update/install and every `playwright install` in a composite action. It is red on the old action and has 2 selftest arms and 1 control. On stubs: the old step held a 30 s outer limit with the index stalled, and the new one finished in 4 s (6 s with the first install stalled). |
| 4 | P3 process (11-10 #2, lane/a-preflight-race) · `// mutant-writes-tree: no — <why>` was read as yes, so 19 guards ran SOLO and preflight never ran them. | `tools/guard-anchors.mjs` directives/guardEntry, `tools/preflight.local.mjs` | Done: `: no — why` is honoured. It outranks the write heuristic (party-flow's only "write (" is in a comment) but never mutation-safety. `: no` without a reason, `: no` beside mutation-safety, and an unknown word are errors. Watched: each of the 19 ran its proof under a recursive fs watch, a baseline stat of every file and a 10 ms poll of its anchors (a 5 ms plant-and-restore is caught; git status misses it). 335 mutants, 0 writes to the tree. The one exception is equip-intent: it writes only the shared, gitignored PGlite cache (pid temp + rename). SOLO 75 to 56. Preflight, proofs runnable when touched: plan 72 to 76, --proofs 211 to 221, --pages 247 to 267. session-core --mutate (172 s here) goes on SLOW for the plan; --proofs runs it. Regression: guard-anchors M2, M5, X6 to X8, and a preflight --selftest real-plan check, all red on the old reading. |
| 5 | P3 process · A release pushed after main already holds its commit (42802974372: v0.2.114, main 50 s later) gets `usableBase`'s fail-safe full sweep. Since the client-guards split that fits every cap, but it re-proves everything and pins other changes' latent reds on the release. | `tools/mutant-gate.mjs` ciBase/usableBase | Route: tooling. When main already holds HEAD, measure from the newest release/* head that is an ancestor of HEAD. Not done here: 1 run in 60. |

## 2026-11-10 · qa-engineer (lane/a-preflight-race) · preflight ran a proof that plants into src/ beside one that copies it (tools only)

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | P2 process (false red) · set/v0.2.116's preflight: `no-client-copy-of-projection --selftest` red, "selftest anchor missing in src/session/envelope.js"; green alone. Cause: `tools/guard-anchors.mjs --selftest` arm E writes a doubled space into that exact anchor line of the REAL `src/session/envelope.js` (then runs lane-done on it). Watched here: the real file held the mutant for 2.70 s; a copy of src/ made in that window (planted()'s first step) throws the reported error. Both proofs anchor on envelope.js, so a diff that moves it starts both, 4 apart in a 3-slot pool. guard-anchors was not SOLO: its solo test matched only `'./mutation-safety.mjs'`, and it imports `'../tests/mutation-safety.mjs'` from tools/ (and it also uses mkdtemp, so "writes without a temp dir" missed it). | `tools/guard-anchors.mjs`, `tools/preflight.local.mjs`, `tools/lane-done.mjs` (same race in its pool) | Done: the regex takes the tools/ path; guard-anchors declares `mutant-writes-tree: yes`. Preflight now leaves it for GitHub; lane-done runs it alone. Static scan of tests/ and tools/: it was the only pool proof that writes the real tree. Regression: guard-anchors M4, X5; a preflight --selftest real-plan check. All three were red against the old regex. |
| 2 | P3 process · `// mutant-writes-tree: no — <reason>` (19 guards: session-core, hunt-live, party-flow, chat-social, phone-touch, town-walk...) is read as YES. `directives()` tests `^\s*//\s*mutant-writes-tree\b` and ignores the "no". So all 19 run SOLO in lane-done, and preflight never runs them ("plants into the tree"). guard-anchors M2 asserts session-core is SOLO although session-core says it plants into a temp copy. preflight's header says party-flow and hunt-live DO plant. | `tools/guard-anchors.mjs` directives(), the 19 headers | Route: systems-engineer / tooling lane. Check each "no" against its code, then honour `: no` (or delete the stale headers). Un-soloing 19 proofs changes preflight's load, so it was not done here. |

## 2026-11-10 · qa-engineer (lane/a-sql-tests-red) · `tests/run-sql-tests.mjs` was red on main (77) and ran in no job

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | P2 process · the server tier's static lints ran in NO CI job (guard-hygiene counted the file "reached" because `tests/live-settlement.mjs` READS it). 77 fails since 2026-10-27, reported "pre-existing" by four lanes. 56 were the lint behind the schema, 21 were 11 real findings (rows 2, 3). | `tests/run-sql-tests.mjs`, `.github/workflows/smoke.yml` | Done: lints updated with 12 planted defects (`--selftest`), registered in smoke.yml. Real findings are pinned by name in `OPEN_SERVER_FINDINGS` (printed every run; a stale pin fails). |
| 2 | P3 server · a rate-limited call returns `rate_limited` and writes no `hr_rejections` row (C2), so `vitals --refusals` cannot see chat spam, scraping or a hammered gold sink. The lint reads 10 (hr_chat_send, hr_whisper_send, hr_inspect, hr_town_walkers in `2026-10-27-core-bodies.sql:4867-4972` and `2027-03-13-gm-tools.sql:505-550`). At chain end it is 26 direct `hr_rate_ok` refusals of 56, incl. the gold verbs hr_crier_send, hr_hearth_burn, hr_town_works_give. `hr_rpc_gate` callers record; direct `hr_rate_ok` callers since 2026-10-25 do not. | chat, social, town, gold sinks | backend-architect: one migration that records and samples them (the `hr_apply` shape, core-bodies:625-643), then delete the pins. Not written here. |
| 3 | P4 server · `clan_contribute__ungated(uuid,bigint,integer)` is executable by `service_role`: `2026-08-27-clan-economy-sinks.sql:376` revoked only public, anon, authenticated; `2026-12-15-account-gold.sql:3792` restates that grant. No player key reaches it (clan doors closed, service key server-only). | grants | security-engineer, Early Access review: revoke it. Pinned. |
| 4 | For the EA Security review · `level_xp` (ranked Level XP) is an hr_apply delta key with a per-call clamp, a hunt-only gate and a kills x per-kill-XP bound, but no `*_in` ledger column and no daily dimension. Classified 'bounded' in DELTA_KEY_CLASS with that said. | `2026-10-27-core-bodies.sql:930-945, 2845` | security-engineer decides whether a ranked key wants a daily ceiling. |
| 5 | P2 coverage · run-sql-tests reads a hand-kept file list: 286 of the 385 migrations that create a public function are not on it (157 dated 2026-10-25 or later), so its grant and rate lints never see them. The replay's `hr_assert_grant_hygiene` covers ACLs; nothing covers row 2 for them. | `ALSO_LINTED` | A follow-up lane: read the whole apply order, pin what surfaces. Not done here (it will surface findings in files this lane did not read). |

## 2026-11-09 · qa-engineer (lane/a-aw-harness-step) · the Equip upgrades mutant's HARNESS in alpha-windows (tests only)

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | P1 (red nightly) · nightly 42678595702 and main 42735492394: "Equip upgrades wears what the hero cannot use yet" HARNESS, `page.click: Timeout 6000ms exceeded.`, 41 to 44 s in, and no word of which click. | `tests/_mutant-verdict.mjs` | Done: harnessFail adds the guard's own stack lines (throwing line < caller) and Playwright's last wait (`p.hh-intent-msg intercepts pointer events`, `element is not enabled`, `nothing matched locator(...)`). --selftest plants a nameless HARNESS and catches it. |
| 2 | P1 · the likeliest step: AW-9's left press on the rat tails THROUGH its own open item menu (the menu's corner stands on the stack's middle, the press point). Playwright reached it only on its 4th try, after scrolling the bag (pw:api log). The step came with a33a2a080 (11-08). The 11-08 nightly caught this mutant at AW-21 with the same mutant before it. Both runs since threw at the time the step runs. NOT reproduced on the old step: 4 local copies at once, page CPU 4x, the CI order locally (3 at once, and after the item-truth mutants), and two CI rehearsals (42752016353, 42753252717) all caught it at AW-21. | `tests/alpha-windows.mjs` | Done: Esc puts the menu away, then a checked press (`pressBlock`: on screen, on, topmost at its middle once scrolled the player's way) that fails AW-9 by name. New mutant "Esc leaves the item menu over the stack (AW-9)" is caught AW-9. |
| 3 | P3 player · Hunt prep, 1440x900: after "Carried 25 Cooked Shrimp into this hunt." the sticky answer line lies on that row's own Carry press (button y 660 to 690, line 646 to 677). press-ack's clearOfAnswer passes it by: the ask is bound to the amount menu's press, outside the window. Same class as AW-65/AW-67. The test's second Carry gets through only on Playwright's 3rd try (the next most fragile click this mutant passes). | `src/shell/carry-in.js`, `src/shell/press-ack.js` | Route: lane-A client fix (bring the row clear of the answer after a carry) + an AW-65 rule on it. Not changed here. |
| 4 | P3 player · Inventory, 1440x900, hunting with three better pieces in the bag (the mutant's Equip upgrades line, the same words a real Level 30 hero gets): "Sell selected" opens its confirmation wholly below the column fold (y 690 to 730, fold 677). Nothing reveals it, so the player sees no answer to the press. | `src/shell/windows/inventory/*` | Route: lane-A client fix (reveal `.hw-confirm` when it opens, as the Shop does) + an AW-6 "in view" rule. Not changed here. |

## 2026-11-06 · qa-engineer · chat-social CW-CRIER/CW-3 flake on main run 42253408437 (lane a-chat-flake, tests only)

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | P1 (red in-page test) · after a refused cry, chat-crier.js re-quotes (hr_town_sinks_view) inside press-ack's chain window, so the read is bound to the Cry press: the button stays aria-busy until it lands and press-ack swallows a press on it. The test re-pressed as soon as the refusal text showed; on a slow runner the read had not landed, the second cry never left the page (only one rpc), the line stayed in the field, and CW-3 then typed "wasd" into the middle of it. Reproduced 7/7 red with a 600 ms delay on the re-quote. Not a player bug: by design one press per answer, the re-read protects against a stale price. | `tests/chat-social.mjs` | Done: wait until the control is no longer aria-busy before a second press (CW-CRIER, FR-2 Ask); CW-3 starts from an empty field; CW-CRIER now asserts a paid line leaves the field, with a mutant. |
| 2 | P1 (red in-page test) · CW-HAVORA-GIFT mounted its test window in the shell's managed `[data-hs-layer]` and then awaited the Works read; shell.js paintWindows (on any window-manager change or resize) removes every layer child it did not place, so a repaint inside the wait left it measuring a detached window (every height 0). One resize during the wait reproduces it every time. Not the press-ack class. | `tests/chat-social.mjs` | Done: the test window gets its own unmanaged `.hs-layer` (the only rule the layer carries); the same planted resize then measures 36/30 px. |
| 3 | Sweep of the 43 play.html runners for a second press on a press-ack control before its press is answered: the only other one is `tests/town-shows-world.mjs` SW-5 (the same Crier refusal then re-cry, a manual walk). The rest press client-only confirms first, wait for the chained read's own result, sleep 800 ms or more, or use another context. | `tests/_press.mjs` (new), `tests/town-shows-world.mjs` | Done: `answered()` moved to `tests/_press.mjs`; SW-5 waits on it. |

## 2026-10-24 · backend-architect · where the client's address is known server-side (lane c-play-cap)
PostgREST calls carry it: hr_request_ip() (cf-connecting-ip; the project answers `server: cloudflare`) keyed 246
distinct anon rate buckets live, and one hash-matches an address GoTrue recorded in auth.sessions, so it is the
client's address, not a gateway's. hr-accrue's statements carry NONE (direct pooler connection: no request.headers,
no JWT GUC), so anything per-address on the engine path must read a value stored from the account's own PostgREST
call (2027-01-19-play-cap.sql: account_play_net). auth.sessions.ip is not used as a fallback: which header GoTrue
trusts behind Supabase's gateway is unverified, and a client-authored address there could pin a stranger's network.
A trigger refusing through hr_reject (HR000) reaches the player cleanly from hr_apply (its handler returns
{ok:false, error, ...detail}) but as a raw exception from an RPC without that handler: refuse in the RPC first.
REQUIRED ACTION: a per-address rule on the edge path needs the edge to forward the address it sees, verified first.

## 2026-10-24 · qa-engineer · v0.2.44 release reds, all harness-side (lane a-v0244-ci, tests only)

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | P2 · account-gold `per_hero_read` planted in hr_state_of in 2026-12-15-account-gold.sql; 2027-01-18-dead-surfaces-cut.sql restates it last, so the plant never ran on production's body (staleAnchors refused it). The chain-end envelope had no one-purse check at all (G2/G8 asked only as of account-gold). | `tests/account-gold.mjs` | Done: plant in the cut file (its §4 blinded), column kept via `also` in account-gold; G2 + G8 now also run at the chain end (caught by G2 there). |
| 2 | P2 · live-hash-drift `restated_once_untracked` planted on hr_social_resolve, which 2027-01-17-social-pass.sql §0 now md5-pins: rules restate+pin, the replay refused at that pin. | `tests/live-hash-drift.mjs` | Done: re-planted on hr_market_rules (restate-only); a new `only` pre-check names the next time the target gains a rule. |
| 3 | P2 · chat-social: under the first page mutant (menu closes itself) CW-6 pressed Esc anyway; window-manager onEscape closed the chat, `b` closed the bag, and CW-10's page.click timed out, killing the sweep. Clean control green: not a player break. | `tests/chat-social.mjs` | Done: Esc only with a menu up; CW-10's missing tab is a recorded fail naming the open windows. |

## 2026-10-24 · qa-engineer · CI speed and three blind guards (lane b-ci-speed, tests only)

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | P2 · `tests/party-ui.mjs` quietHuntPoll waited for a second hr-accrue from an UNVIEWED hero; since only the viewed hero streams live (a-accrue-storm Part 2) none comes, so it sat out its full 20 s timeout on every page run, silently (15 runs per --mutate = 300 s). | `tests/party-ui.mjs` | Fixed: models both poll clocks (viewed: last gap; unviewed: `unviewedPollMs` from page open) and a missed window is HARNESS, never a silent pass. Pure mutants share one src copy under `?gen=N` imports. |
| 2 | P1 (guard blindness) · `tests/live-hash-drift.mjs` tracked 214 names; a body restated by one file was derived by nothing, and the literal §0 pin `md5(prosrc) … where oid = '<sig>'::regprocedure` (54 files) matched no pin alternative (not even a harness error). The applied hr_social_resolve fix was invisible. | `tests/live-hash-drift.mjs`, baseline (Coordinator) | Fixed: rule `restate` (every create [or replace] in the apply order) + the literal-oid read; 214 -> 650 names (138 dropped). The baseline needs `--live --write`; until then the CI half / --selftest are red by design. |
| 3 | P2 · `tests/run-sql-tests.mjs` (not in CI) had 16 static reds, all test-side: four chain links never listed in ALSO_LINTED (derivation walk read ''), a `foreach … format('revoke … %s from public', f)` loop and `revoke all` unread, hr_outfit_set (baselined client RPC) missing from CLIENT_CALLABLE. Listing the links exposes 45 reds the old list hid. | `tests/run-sql-tests.mjs`; core-bodies, account-depot, account-gold | Fixed the 16. Route: Security — 29 restatements in core-bodies/account-depot rely on a preserved ACL (no revoke restated; each file runs `hr_assert_grant_hygiene(true)`), clan_contribute__ungated granted to service_role (account-gold §6), DELTA_KEY_CLASS lacks `level_xp` (stale `recovering_until`); Systems — core-bodies' frozen HR_APPLY removals miss 2 `hr_level_from_xp(s.xp)` lines; Backend — 6 `hr_rate_ok` refusals in core-bodies return without `hr_record_rejection` (C2/S6). Not registered in CI until those close. |

## 2026-10-24 · art-director · three things the Forged Steel screens shots found (lane b-forged-steel-screens)

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | Hero creation used the chat's class prefix (hc-*): its `.hc-body { display:flex; gap:18px }` laid out every chat line body (a link floated 18 px off its words; a long line could not wrap) and the chat's `.hc-name` rules hit the hero's name field. | `src/app/hero-create.js`, `src/styles/app.css`, chat lines | Done: the step is hero-*; chat-social CW-1 asserts an inline line body (mutant proves it). A class prefix is a namespace: grep the stylesheets before reusing one. |
| 2 | Chat opened at 1440x900 on its OLDEST lines: they were written before the dock capped the window, and "at the bottom" was judged on the old geometry. | `src/shell/windows/chat.js` | Done: a log stays at its foot until the player scrolls up (chat-social CW-9). |
| 3 | The alert stack (screen layer, anchor ml) draws over the chat's title band and the party panel's foot at 1440x900 while alerts are up (`art/review/forged-steel-screens-2026-10-24/chat-under-alerts-1440.png`). Chat's home placement (`shell.js` capDock / `hud.js` homeAt) avoids World-layer widgets only. | alerts widget, chat home placement | Open: HUD owner (alerts) decides who yields; a test like CW-8 with alerts up. |

## 2026-10-22 · art-director · the Hunts page shows what the envelope cannot yet say (lane b-hunts-detail)

Building the master-detail Hunts window (designer plan 2026-10-22, B #1 / A #1 / A #5 / B #3) on v0.2.31:

| # | Found | Affected | Action |
|---|---|---|---|
| 1 | `hunt_presets` (hr_hunt_presets_view) carries name, gear and restock, never a bar. Go as can show the bar's first four actions only for the setup in use, and Before you go can only say another setup's supplies "show once it is on". | `hr_hunt_presets_view`, `src/shell/hunt-go.js` | Lane C: project each setup's first four actions and its supply slots (item, own count, store row) |
| 2 | `hr_hunt_party_finder(p_hunt)` matches `hunt_parties.hunt_id` = the ground the party LAST hunted. Find a party now sends the ground (as briefed), so a newly listed party that has not hunted yet does not show under a ground filter. | finder RPC, `party-finder.js` | Lane C, plan C #1 (a listing carries its own ground, seat levels, leader) |
| 3 | `hr_hunt_preset_apply` refuses `missing_item` with `item`, but `src/session/refusal.js` reads only `item_id`, so the words cannot name the missing piece. | `refusal.js` / the RPC | Systems: read `item` too, or send `item_id` |
| 4 | The fresh hero's live default bar holds Flame Strike with no Fire Rune (designer report #7). Before you go now says it on the page: "Runes: no Fire Rune left. Flame Strike will not fire." | starter bar data | Designer (already on the board) |
| 5 | Every alpha-windows mutant re-runs the whole page suite (87 s a run here after AW-24..28). 68 mutants on two CI shards would be ~48 min a job; sharded to three (in-page-12 added, ci-shape re-registered). | `smoke.yml`, `tests/alpha-windows.mjs` | none; a per-block mutant scope would cut it further |

## 2026-10-14 · qa-engineer · the core loop plays end to end on b580; three feel findings (lane b-loop-gate)

`tests/core-loop.mjs` (nightly, `.github/workflows/nightly-loop.yml`) plays four loops on the real edge
verbs against the replayed chain: 30 steps, all green on origin/main b580 (release/b581 changes no
server-side input, only `?v=` and client world maps). Every verb's envelope equalled hr_load at every
step; the return settle paid once. Its header is the LOOP MAP a later lane must keep alive. Not dead
ends, but measured, and each needs a design call:

| # | Sev | Finding (measured) | File | Owner |
|---|---|---|---|---|
| 1 | P2 | Named hunts stop at tier 2. Ridge Camp `[15, 99]` is the only hunt above combat 15 and fields tier-2 monsters (hp 26-34); 81 of 113 monsters (tiers 3-6) exist only as one-monster training fights. A combat-40 steel character there eats 9 trout/h and nets +7,176 gold/h, so supplies barely bite. | `src/data/hunts.js:46` | game-designer |
| 2 | P2 | The first night with only the kit pays 27 of 600 minutes (4.6%): 115 kills, 15 falls, KO for 43 min at return. A hero who lands one kill per life never reaches the Retreat (`resolveKill` resets `consec_falls`), so this is the busy-wait rev. 3 set out to end, for any hero weak enough to die and strong enough to kill once. Not stranded: gather and NPC food are accepted while KO and the hunt resumes after `recovering_until`. | `src/core/away.js:436-504` (`retreatAtFall`), `src/data/start-kit.js:74` | game-designer |
| 3 | P3 | The NPC upgrade arrow is spent in about 90 minutes. The 7 melee-relevant `equip.*` offers cost 2,165 gold in total. The start kit's 500 gold (350 after one food pack) already buys the first upgrade, and one 30-min Mill Cellar hunt (+881 gold) makes all seven affordable. After that, a melee player's next tier is crafted only (iron: mining 15, smithing 15/20, oak plank) or dropped (iron_sword about 1 per 450 Ridge Camp kills). | `src/data/shops.js` `equip.*` rows -> `supabase/functions/hr-accrue/catalogue.js:279` `GOLD_OFFERS` | game-designer |

REQUIRED ACTION: game-designer rules on 1-3. Any lane that swaps a system on the map (hunt sessions and
supply bags replacing "away", hybrid supplies, gear enhancement) runs `node tests/core-loop.mjs`
before it reports. A red step names its arrow (`LOOP-1 step 8: no upgrade reachable from the gold
earned`).

## 2026-10-11 · qa-engineer · utc-midnight-replay was load-dependent by construction; a killed child read as a red arm (lane fix-utc-midnight-flake)

P2 (guard flake, blocks lane-done/CI intermittently). Two causes, both fixed. (1) The clock shim offset the REAL clock from process start, and the probe that turned "fixture seconds" into that offset was measured in one replay and spent on the next — so under load every file of the chain began at a load-dependent instant (12.9 s to the fixture idle; one baseline run took 20 min on this box) and an arm's label was a hope. Now `tests/schema-replay.mjs` calls `globalThis.__HR_CLOCK_PIN__(i, name)` before each file (no-op without the shim) and the shim serves file i at exactly midnight + k s + i ms, reads advancing 1 µs, timers advancing virtual time (Postgres re-arms its timeouts forever on a read-counted clock otherwise — measured: replay done, process alive 10 min). The probe is now an assertion (fixture reads 0 µs off its pin); every arm must show `HRCLOCK pins=<chain length>` or it is HARNESS. (2) MEASURED on this lane's own 20× run: arm "+0 s" died exit 143 with no output when something outside the guard SIGTERMed the node process tree — the bare "→" of both reports. Red now requires the replay's own verdict (`failed to apply:` / `SCHEMA DRIFT:`); anything else exits 2 naming exit code, signal and output. **Route (Coordinator):** something on the shared box kills msys-launched node trees mid-run (seen 2026-10-11 ~04:20 UTC); find the lane doing a broad `pkill`/`kill` of node.

## 2026-10-10 · game-designer · W0 fun list (lane w0f): art owed, and the Vigour ruling (handoff: Asset Director)

Eight new items and five new monsters ship on fallbacks (the renderer draws a medallion, never an
emoji): elderscale_platebody, riftmaw_carapace, voidheart_robe, tusker_charm, packlord_band,
mirewort_drops, barrowking_mantle, jarls_rimetorc; old_tusker, gnoll_packlord, mire_witch,
barrow_king, frost_jarl. REQUIRED ACTION: asset-director paints them (item-art.js / monster-art.js).
VIGOUR vs the away limit, final ruling: BOTH STAY. The away limit bounds one absence for every
activity; Vigour bounds one day of hunting, watched or away, and is the only bound on attended
combat. Merging would either uncap attended combat or cap honest gathering per day. The free grant
already equals the away limit (vigourGrantMin), so the Codex teaches them as one length (bind
vigourMatchesAwayCap). No backend lane is owed.

## 2026-10-08 · qa-engineer · the replay bars ran ~4 000 engine chains on one core; db-replay-5 timed out (lane b565-ci-replay5-split)

CI db-replay-5 (set/b565 @3ea45544, run 37725703255) was CANCELLED at 20 min: the parity-probe step went 42 s (main@e6a12d3a) → 367–899 s across today's next runs with NO code change between the 367 s and 765 s runs, so the cost was structural and the spread was runner variance. Root cause: 210c1065 put a seeded replay behind every combat probe (probe-bar: 12 replicas × 15 probes per read, PB-1/PB-2/PB-2p/every mutant re-running the same chains) and d051c835 took the evaluator's --selftest to 120 replicas × 12 probes; world-tick-vigour-line added 300 seeds per side; one shadow chain of a 4 h span is ~0.2 s, all on one core. Fixed without touching a replica count, fixture or bar: `tools/world-tick-replay-pool.mjs` runs the pure replica tasks across worker threads (results in task order; `HR_REPLAY_THREADS=1` = serial reference), probe-bar computes each distinct (chain, mutation, fixture, start, span, seed) once (`tests/_probe-bar-chains.mjs`; the reproduction re-run is never memoised; PB-0c proves pooled == inline). Every read diffs byte-identical to the serial code. The pricing family moved to a new `db-replay-8`. **Lead, not fixed (P3, route Systems Engineer):** in one process the engine gets ~2.5× slower per chain after the first ~25 replays at constant work — `--trace-deopt` shows `computeAccrual` (supabase/functions/hr-accrue/accrual.js) deopt-looping on "unexpected name in keyed access" / "wrong map". The live edge runs the same function per settle; worth a look for edge CPU, not changed here (it moves the payload hash).

## 2026-10-07 · qa-engineer · a control must remove the thing the mutant plants (lane b564-hollow-mutants)

Closes the three P3s below. (1) `goal-counters --mutate` was NOT vacuous: all 13 arms are JS mutants (`loadMutant`), and `HR_REPLAY_SCOPE_CONTROL` drops SQL patches only, so the "control" left every mutant planted ("looted nothing" was M12/M13's own effect, message reworded). With the honest control (`HR_MUTANT_CONTROL=1`: anchors checked, unmutated copy loaded) all 13 read GREEN. (2) `world-tick-token-failclosed` MF2 was genuinely vacuous: d10 alone is unobservable behind §0b (its live half is MF1 + MF3); MF2 now plants §0b over-firing on the credential-free replay (F-1a), which survives the control. (3) The 13 unwired proofs run in a new `db-replay-6` job. Standing guard: `tests/mutant-control.mjs` runs every registered guard under `HR_MUTANT_CONTROL=1` (bootReplay drops patches, scope kept) and is red unless every `[mutant]` arm reads `survived`; guards join by printing `[mutants] N` / `[mutant] <id> caught|survived`. Only two guards speak the protocol so far; the rest are owed (qa lane).

## 2026-10-07 · qa-engineer · a mutant replay must declare its scope; LAST_PATCHED is not always the honest one (lane b564-guard-upto)

CI db-replay-5 (set/b564 @346abaf9) was red because world-tick-channel-arm's mutants replayed the WHOLE chain and 2026-10-09-party-hunt-start-gate.sql's §0 lock refused first. Class fix: `bootReplay` refuses a patched replay without `upTo` (or `LAST_PATCHED`) or a `fullChain` reason; `tests/replay-scope-guard.mjs` (CI + lane-done) holds every caller to it. Measured while converting: "the newest patched file" is the wrong scope whenever the arms call an API a later file installed — 22/22 rejections-journal mutants were "caught" by `hr_farm_upgrade_plot(int,uuid,int) does not exist`. So every converted guard was proven twice: real (mutants red) and `HR_REPLAY_SCOPE_CONTROL=scoped` (patches dropped, scope kept: every SQL-planted mutant must survive; =full is the baseline). Eleven guards needed a named later scope (REPLAY_UPTO). Found, not fixed (P3, qa lane): `goal-counters --mutate` is vacuous at every scope (no patch planted, the combat night loots nothing, all 13 read "caught"); `world-tick-token-failclosed` MF2 is caught with no mutant (the unpatched file already refuses on the T1 marker under SHIM_VAULT); 13 guards' mutation proofs are wired into no CI step (artisan-progress-model, auto-eat-at-creation, bounty-difficulty-count, client-write-sweep-5, companion-codes-severity, companion-grant-hardening, cron-health, gem-daily-budget, goal-counters, goal-gold-retune, intent-mismatch, market-v2, unlock-buy).

## 2026-10-06 · qa-engineer · P1 in-page red: a test sent a real hr_farm_plant to production (lane b563-plant-toast-leak)

`b220: auto-replant produces a plot that actually matures` drove `maybeReplant` → real `plantCrop` → real `farmPlant` with no transport stub. The request left the page for the live realm (401 with no session in CI; on a signed-in Ctrl+Shift+T run it would plant a real turnip and spend a real seed), and its refusal toast "Could not plant (http_401)" landed ~300 ms later — inside INTENT-LATCH-1's 60 ms no-toast window on GitHub (set/b563 @fe39ce9c). Timing-dependent, not caused by the sell lane. Fix: b220 runs under `withFarmServer`; class guard: the runner wraps fetch (`watchLiveRpc`, `_harness.js`) and FAILS any test under which a session-only RPC reached the real transport (ANON_CALLABLE reads exempt). Measured on a full run: zero other offenders. Routed: none (qa lane).

## 2026-10-06 · systems-engineer · sells: display-bounded, server answers; Sell All is the one confirmed-count gesture (lane b563-sell-server-bag)

Sell 1 / tap-sell / quick-sell send the display-bounded count and render the server's receipt; a provably-unwritten chunk (refused, e.g. all-or-nothing `insufficient_item`) gets its gold rolled back by gold.js and its items put back by `sellReceipt`. Sell All sells the server-confirmed stack and holds its button until its own answer (`answerLock`, registered with the intent-latch teardown). gold.js's deadline now spans the body read (`callDeadline`). **Open, P2 systems lane:** Sell Selected and sell-junk still settle through `goldSettle(…, null)` / `B.BULK_VENDOR` and never reach the server per sale — their gold is a prediction with no intent behind it.

## 2026-10-03 · systems-engineer · settle-then-gate: a collect-first verb is its own settle (lane b562-craft-gate-server-bag)

The last stated server bag (`G._serverBag`) is up to one 90 s cadence old. Anything gathered since is real
on the server and absent from it. A verb with `collectsFirst:true` (set_activity, equip, vendor_sell,
shop_buy, market_*) settles that window before it decides, and set_activity's collect has **no 60 s floor**
(the accrue verb does — `requestAccrual` inside 60 s of the last settle answers `below_min_span` and returns
no fresh bag). So "request a settle, then gate" cannot close the gap; the switch can. Ruling: a gate on
the last bag may only *accept early*, never *refuse*. Bench: a funded last bag arms now; a short one sends
the switch, paints "Counting…", and arms on the switch's envelope (stops and names the shortfall if the
collect still cannot fund it). Loadout: funded from the display bag, skipped slots named, ✓ waits for the
equip answer. hr_apply's activity branch has **no input check** (`2026-09-14-hr-apply-restatement.sql`
§4a) — a run on an empty bag is accepted and pays nothing, so the client's stop-to-idle is what keeps the
pointer honest.

| # | Not fixed in this lane | Owner |
|---|---|---|
| 1 | Sell All per the Game Designer ruling #5: label/quantity from the server-confirmed stack ("Sell All 37 · 74g"), disabled "Sell All · counting…" while unconfirmed, receipt from the server's answer — `legacy.js` item flyout (~10065) + `shop-counter.js invSellAll` | systems-engineer (next lane; button copy art-director) |
| 2 | `invSellSelected` and `inv-context-menu.js sellJunk/settleJunk` count `G.inventory` and predict gold for a stack the server may not hold; the receipt is the prediction, not the server's answer | systems-engineer |
| 3 | `invSellOne` toasts "Sold 1×" before `vendor_sell` answers (a refusal rolls the gold back but the toast stands) | systems-engineer |
| 4 | Dead renderers `renderArtisanActivities` (two copies) and legacy `onItemTap`/`renderInventory` are still exercised by PRAYER-LADDER-1, REEDTIDE-5, DEEPSEAM-4, SELFSUPPLY-1 — tests of a surface no player sees; re-point them at `tileForArtisan` or delete the renderers | qa-engineer |


## 2026-10-03 · backend-architect · lane C follow-ups from the expected-rung review (Security GO-WITH-CHANGES on 3a525095)

C1/C2/C3 landed on `lane/b562-server-expected-level`. What the review listed and this lane did NOT fix:

| # | Finding | Evidence | Sev | Owner |
|---|---|---|---|---|
| 1 | `hr_vigour_refill` is an escalating relative verb with no server-side expected rung. Closed on the honest path only (src/net/vigour.js coalesces and reuses its key); a second key buys the next, dearer rung | migration header "DELIBERATELY DOES NOT DO" | P2 | backend-architect + security |
| 2 | `hr_bounty_spend` reroll: the paid-reroll index is client residue (`rerollsToday`/`freeRerolls`), so no honest caller can name it. Project today's paid-reroll count from the server first, then add `p_expect_index` | same | P2 | backend-architect + security |
| 3 | `clan_upkeep_settle` (2026-08-08-clan-seat.sql:401) takes no lock and its treasury debit is unjournalled: N concurrent callers after a weekly boundary each read the stale row, and each `update ... treasury = treasury - v_gold_paid` re-evaluates on the committed row, so the clan is charged N times | body read 2026-10-03; clans not launched | P2 | backend-architect + security |
| 4 | Lock-order deadlock: `clan_tier_up` locks `clans` then updates `clan_stores`; `clan_deposit__ungated` (2026-08-18-clan-deposit-ownership.sql) upserts `clan_stores` then updates `clans.standing`. Concurrent calls can raise 40P01 (one aborts, no corruption) | both bodies read 2026-10-03 | P3 | backend-architect + security |
| 5 | `lane/b562-intent-latch` (758843cb) conflicts with this lane in `farm-sync.js` farmUpgradePlot, `farm-progression.js` upgrade `.then`, `clan-seat-ui.js` tierUp (+ this file). Merged result: the latch runs the call AND sends `p_expect_level`/`p_expect_tier` with the `missing_expect` early return; `.then` handles both in-flight silence and `stale_level`; tierUp keeps its stale_tier re-read | trial merge, aborted | P2 | systems-engineer (whichever lane merges second) |
## 2026-10-03 · Systems · value verbs: which ones the SERVER makes idempotent (for the migration lane)

The client latch (`src/net/intent-latch.js`, lane `b562-intent-latch`) holds a gesture for
max(answer, send + 600 ms) and re-sends the SAME `p_idem` on a re-tap after an ambiguous answer
(timeout / network / http / unreadable body). That only closes the double-buy if the server
replays a key it has seen. Measured from the latest migration body of each verb:

| Verb | Shape | Server replays `p_idem`? | Server-side need |
|---|---|---|---|
| `hr_farm_upgrade_plot` | RELATIVE (`plot_level + 1`) | yes (`hr_intent_replay`, per key+intent+slot) | none; the client latch was the hole |
| `hr_farm_plant` / `_water` / `_harvest` | per-plot absolute (occupied / window / ready) | yes | none |
| `hr_worker_hire` | materialise up to the PAID cap | yes (`player_intents`) | none |
| `hr_unlock_buy worker_hire.N` | absolute rung (`already_owned` receipt) | yes | none |
| `hr_bounty_spend` reroll | ESCALATING (5 + 5 × paid today) | yes (self-check asserts "replay same idem: no re-debit") | none |
| `hr_vigour_refill` | spend | yes (client already reuses `_pendingIdem` on network) | none |
| **`clan_tier_up`** | **RELATIVE (`castle_tier + 1`, shared stores)** | **NO `p_idem` parameter** | **add `p_idem` + replay; the client latch cannot cover a timeout retry** |
| **`clan_work_supply`** | **RELATIVE (delivers `least(qty, need, has)` per call)** | **NO `p_idem`** | **add `p_idem` + replay; client latch BUILT (`clan-seat-ui.js supplyOrder`, INTENT-LATCH-11) closes the double-click, not the timeout retry** |
| `hr_unlock_buy property.<tier>` (Upgrade Property) | RELATIVE in the client (next tier is read after the envelope advances) | yes (gold intent key) | client latch BUILT (`namedLatch('homestead')`, the latch idem rides the buy; INTENT-LATCH-7) |
| `hr_unlock_buy bank.<k>` (bank gold expansion) | RELATIVE in the client (`bank.<goldBuys>` after the envelope) | yes | client latch BUILT, keyed `'bank'` not per offer (INTENT-LATCH-8) |
| **`clan_deposit`** | **RELATIVE (each call deposits `qty` and debits it)** | **NO `p_idem`** (signature cannot carry one, 2026-08-18 header) | **migration lane: `p_idem` + replay; client latch NOT built (open → Systems)** |
| **`clan_feast_deposit`** | **RELATIVE (each call lays `qty` food)** | **NO `p_idem`** | **gated by `CLAN_LAUNCHED`; add `p_idem` + a client latch before the launch flip (open → Systems + migration lane)** |
| `clan_contribute` | RELATIVE (gold `p_amount` per call) | NO `p_idem` | refused client-side under the gold arm (`clans.js` contribute, b511) — unreachable; must get `p_idem` before it is re-armed (backend-architect) |
| **`market_buy` (edge)** | **RELATIVE (`qty` from one listing per call, fresh key per press)** | yes per key | **client latch NOT built: a double-click on a listing with stock buys twice (open → Systems; Quartermaster-style row lock)** |
| **`shop_buy` (edge, `screens/shop-counter.js`)** | **RELATIVE (one purchase per press, fresh key)** | yes per key | **client lock NOT built (QA 3b saw one intent on a synchronous double `click()`, not proven for a real dblclick with a fast answer) — apply the Quartermaster ruling (row lock until the answer) (open → Systems)** |
| `hr_renown_claim` / gem unlocks / recipe scrolls | absolute (once per rank / unlock id) | server once-guard | none: a second press after a fast answer is an `already_*` receipt; booleans left as is |
| `clan_feast_call` | absolute (cooldown after a feast) | no `p_idem` | none (server-bounded) |
| `clan_board_claim` | absolute (`claimed_by` array, once per user) | no `p_idem` | none (server-bounded) |
| `raid_strike` | absolute (`already_struck_today`) | no `p_idem` | none (server-bounded) |
| `quartermaster_buy` (edge) | RELATIVE (one item per press, fresh key per press) | yes per key | client lock BUILT per the Game Designer ruling (no timer: the pressed row is disabled "Buying…" until its answer; INTENT-LATCH-12) |
| `hr_farm_harvest` chain | harvest → settle → harvest (~45 s) | yes | the latch holds 50 s for this chain (INTENT-LATCH-10) |

REQUIRED ACTION: the migration lane adds `p_idem uuid` + `hr_intent_replay` to `clan_tier_up`,
`clan_work_supply` and `clan_deposit` (money-adjacent: Security GO). The client then passes the latch's
`idem` (the `fire(idem)` argument) — `clan-seat-ui.js tierUp` and `supplyOrder` already run inside the
latch. Every latch is registered and the in-page harness resets them all after every test
(`HearthriseIntentLatch.__resetAll`, smoke-test.js); a new latch needs no teardown line.

Out of this lane (Game Designer ruling 2026-10-03, the `#ab-meta` overflow items), routed, not built here:

| # | Item | Owner |
|---|---|---|
| R1 | `compact` Lifetime chip → `compactNumber` form, full figure in the title | Art Director (ab-meta lane) |
| R2 | `togo` then `streak` compaction steps while `#ab-meta` overflows; vigour / bounty / away verdict never compacted, no chip hidden | Art Director (ab-meta lane) |
| R2c | `compactNumber` prints "1000K" for 999,500-999,999 (and "1000M" under 1B): roll over to "1M"/"1B" + a test that fails on "1000K" | Systems Engineer (one line; lands with R1/R2 to avoid a conflict on the formatter) |
| R3 | `short` XP chip: skill atlas glyph instead of "STR", title/aria "Strength 72 · 1,228,825 XP to go", three letters fail-safe | Art Director |
| R5 | SELL ALL sells the server-confirmed stack, "Sell All 37 · 74g", disabled "Sell All · counting…" while unconfirmed | Systems Engineer (needs the server stack seam) + Art Director (button) |
## 2026-10-03 · Backend Architect · lane/b562-bounty-abandon-fee (2026-10-04-bounty-abandon-server-fee.sql, STAGED)

hr_bounty_spend is now `(p_slot, p_reason, p_bounty_id, p_idem)`; the abandon fee reads active_bounty.marks_reward + the server BH level, and abandon deletes the contract. Listed, not fixed here:

| # | Item | Owner | Action |
|---|---|---|---|
| 1 | `node tests/live-hash-drift.mjs` is RED by design on this branch (untracked `hr_bounty_spend`; replay-missing 5-arg `hr_bounty_spend__ungated`; replay-extra 4-arg) | Coordinator | `--write --no-live` with a real why at merge (staged), `--live --write` after apply — agents may not edit that baseline |
| 2 | The signature changes: apply at the cut, immediately before the client push; in between an old client's reroll/abandon answers rpc_missing (no value moves) | Coordinator | sequence the apply with the cut |
| 3 | `tests/patch-chain-guard.mjs` (green) asks for `--write` to record `hr_bounty_spend__ungated` chain 1 → 0, but a write also re-grandfathers ~30 other files' chains (hr_apply depth 9) measured since 2026-09-23 | Coordinator | re-measure deliberately, not from a lane |
| 4 | `rerollBountyBoard` still prices and gates the PAID reroll on a client-computed `5 + rerollsToday*5` (display gate; the server re-derives), and keeps a DORMANT local Marks debit | Systems Engineer | project the next reroll cost from the server (`hr_state_of`), drop the dormant debit |

## 2026-10-03 · qa-engineer · the stated server bag leaked across the in-page suite (snapshotG + per-test check)

`G._serverBag` (+ the two stamps `reconcileInventory` writes with it, `_bagFromServerAt`, `_startKitHintAt`)
was off `snapshotG`, so a test that stated a bag left it for every later test. `lane/b562-serverbag-snapshot`
puts the triple on the list (guard M10a-c, in-page SNAP-BAG-1). That covers only the tests that snapshot: a
test that applied an inventory envelope through production WITHOUT restoreG still leaked, and
`serverBagFixture().restore()` put back `_serverBag` alone. Security GO-WITH-CHANGES on da4e7b38 named nine;
the per-test check names sixteen (WAVE2 only while the fixture restored the bag alone). Now: the fixture
restores all three (SNAP-BAG-2), the sixteen hold and
restore the triple, and `runSmokeTest` compares the triple around EVERY test (overlayResidue's shape), fails
the test that moved it by name and puts it back. Mutation: one restore removed → that test red by name.

| # | Test | Alone / in order | Class / priority | Disposition |
|---|---|---|---|---|
| 1 | DGN-SETTLE-3 | red "armed: the run must be accepted" — passed in order only on a leaked bag | P2 suite order-dependence | fixed: `serverBagFixture().agree()` (both lanes; set/b562's hunk kept) |
| 2 | DGN-COOLDOWN-1 | red `{pending:true,"counting your keys"}` — same | P2 | fixed: same |
| 3 | B353-3b | red "topbar stayed in the pending state after the balance came back" — NOT the bag (gold/gems record) | P2 order-dependence, another unrestored field | open → systems-engineer (balance/record owner) |
| 4 | b269 bank space, b166 daily login, b337 REPLACES, ACT-1/3/4, B354-1/2/3/4, claim regression (top bar), goal-claim regression, B355-1/2/3, B354-10/11/12/13, B345-2, b348 bag space, EQUIP-GESTURE, EQUIP-ASSERT-1, WAVE2 upgradeRoom | moved `_serverBag` + `_bagFromServerAt` for the next test (runner check, 627-test envelope slice) | P2 suite order-dependence | fixed: `serverBagFixture()` held + `restore()` in the finally (WAVE2 via the fixture fix) |
| 5 | b305 cloud snapshot | red "persistent progress key MUST be uploaded: gold" in the 713-test envelope slice, identically on set/b562 (green in full order) | P3 filtered-order dependence (an earlier test leaves `G.gold` unset) | open → qa-engineer |
| 6 | RETREAT-A4c | leaves `#hr-hf-veil` open in the same slice, identically on set/b562 | P3 filtered-order dependence (overlay) | open → qa-engineer |

Required action: a test that wants a gate SENT states the server bag (`serverBagFixture`); a test that applies
an envelope holds `serverBagFixture()` and restores it. The runner names any test that does neither.

## 2026-10-03 · QA · b562 exploratory rerun (toast storm, reload mid-run, double-clicks) on b560

Harness (`__HR_TEST_HARNESS__`), local build, desktop 1440x900 + 922x423, scratch Playwright.

| # | Probe | Observed | Verdict |
|---|---|---|---|
| 1 | 60 distinct `notify()` in one task | 4 visible / 12 queued / 44 dropped; all drained by +32 s; 0 toast timers left; no throw | OK |
| 1b | 60 identical | 1 row "x60" | OK |
| 1c | 60 with Settings open | 0 painted, 5 held, replayed one at a time after close | OK |
| 1d | hover a toast mid-storm | all timers cleared while paused; drains after mouse leaves | OK |
| 1e | `notifyAction` inside a storm | its own `children>5` cap removes queue-owned nodes; `#notifs` 5 nodes vs `visible` 4 | P4, `legacy.js` notifyAction |
| 1f | 4 toasts at 922x423, fight view | short toasts: column 47% of height, over the foe name/HP bar; two-line toasts: 69%, over `#ab-stop` + Quests | **P3 → Art Director** (`toasts.js` MAX_VISIBLE / short-view column) |
| 2 | reload with fight / gather / craft running, and instant reload after start | always Idle after reload, no console errors, no stale pointer, no timers left. The harness has no server, so the RESUME path is not exercised | OK (harness limit) |
| 3 | double click: daily Claim (real dblclick) | 1 `claim_reward` intent, +500 once | OK |
| 3b | shop Buy, synchronous double `click()` | 1 `shop_buy`, display moved by exactly one purchase | OK |
| 3c | bounty Accept / Upgrade Property / Upgrade Plot / Plant all / Water | no intent reached the faked hr-accrue wire (other transports, or refused locally); not proven either way | NOT COVERED |
| 4 | activity strip label | "Woodcutting — normal tree", "Cooking — cook shrimp": the raw id (bar AND the Character panel's progress strip) | **P3, FIXED** (`hrActivityTargetName`, activity-tile.js; regression `b562: the activity strip names…`) |

Fake-wire recipe for the next pass: `HearthriseAuth.wireServerIntents(window,{url:<local>/fake-sb, …})`,
answer `hr_load` with `{ok,skills,inventory,equipment,progress:[],state:{slot:0,hp,max_hp,active_kind:'idle',gold,gems}}`
so `isCharacterHydrated()` flips, then hold hr-accrue POSTs 900 ms and 503 them.

Follow-up rows (GO-WITH-CHANGES on the row-4 fix, same day):

| # | Finding | Repro | Severity · route |
|---|---|---|---|
| 5 | **Toasts eat taps at 922x423.** `.notif` is `pointer-events:auto` (legacy.css `.notif`) and a tap on one dismisses it (toasts.js `build` click handler), so a tap aimed at the control underneath never reaches it. Expands 1f from "covers" to "intercepts". | Harness, viewport 922x423, `showTab('combat')`, `startCombat('slime')`, skip the FTUE, then four two-line `notify()`. Column lands at x 630-910, y 79-394. `elementFromPoint` at the centre of `#ab-stop` (886,146) returns `.notif`; at `.arena-foe-hp` (755,269) returns `.notif-text`; `#ab-meta` centre also a toast. The player's Stop tap dismisses a toast instead of stopping the fight, for up to ~8 s per toast. | **P3 → Art Director** (short-view column placement or `pointer-events:none` + an explicit close target; toasts.js `layout()` already measures chrome to avoid) |
| 6 | **`notifyAction` removes nodes the toast queue still counts.** legacy.js `notifyAction` appends to `#notifs` and trims with `while(el.children.length > 5) el.children[0].remove()`, which deletes queue-owned toasts without telling toasts.js. | Harness: 8× `notify('storm toast N')` then 2× `notifyAction(…,'Undo',fn)`. `HearthriseToasts.state()` still reads `visible 4, pending 4` while only 3 queue toasts are on screen ("storm toast 0" is gone); the 4 pending wait behind a phantom slot until the removed toast's timer fires. No throw, no leak. | **P4** → whoever next touches toasts (route `notifyAction` through the queue) |
| 7 | **The Character "current activity" card is unreachable.** legacy.js wraps `window.renderCharacter` to `setTimeout(applyCharExtensions)` (~14943), but a later `window.renderCharacter = function(){…}` (~16811) replaces it without calling the wrapper, so `applyCharExtensions` → `buildActivityCard` / `buildLoadoutDoll` / the skill-card rate patch never run. Corrects row 4: the "card named the node" claim was the code, not the screen. | Harness: `startSkill('woodcutting','normal_tree')`, `showTab('character')`, `renderCharacter()`, wait 300 ms: `.char-active-card` count 0, `.ca-info` count 0. | **P3 render debt → Systems Engineer** (delete the cluster + `window._calcForSkill` + the `.char-active-card` / `.char-loadout` CSS in one paydown; the GO's ask to test `buildActivityCard` has no player surface to test until then) |
| 8 | `G.activeAction` / `G.activeArtisanRecipe` have no writer in `src/**`; `stopAction` exists nowhere. | grep | **FIXED here**: their branches in `refreshActivityBar`, `refreshPanelProgress`, `stopCurrentActivity`, `_activityProgress` deleted. Still read (board P3, untouched): `activity-bar-clickable.js`, `companions.js`, `death-sheet.js`, `restedContextLine`, `snapshotG` |
| 9 | **`absence-priced-at-return` R2 flakes under load (a lane-done guard, red with no defect).** Two clocks: (a) each order's window is 2 h + the wall time from `fighter()` to its first settle, which differs between orders; (b) `combat_xp_accrued_to` was left at creation, so the XP leg priced only the wall time since setup (`{}` vs `{}` on a fast box, 13 XP on a slow one). | lane-done with six suites running: R2 red. Scratch copy sleeping 12 s inside order A: bones 752 vs 750, red every time. | **P1 (guard flake), FIXED**: each order runs in one transaction (one `now()`), `fighter()` sets `combat_xp_accrued_to`. Proof: 12 s skew in A or B green; XP leg now compares 7237 vs 7237; `--mutate` 6/6 caught; a planted whole-night drop buff in A still goes red (goblin_ear 402 vs 383); pin removed + 12 s skew red again |

## 2026-10-03 · systems-engineer · b562 projection sweep: three item gates still read the merge bag (CLAUDE.md §6)

`lane/b562-projection-sweep` moved Build / property / plot / market-list onto `gateItemCount` (accrue.js:1309,
the `player_inventory` mirror; unstated reads pending). The sweep found three more readers of `G.inventory`
(the raise-only MERGE bag, which a client-rolled surplus can sit above the server) that were left out of scope:

| # | Reader | Where | Class / priority | Required action |
|---|---|---|---|---|
| 1 | `hasItem` = `G.inventory[id] >= qty` | `src/legacy.js:3758`; gates at **8428** (vendor sell after the confirm), **9668** (`applyLoadout` equips a held item), **9695** (`applyLoadout` restores the food slot) | §6 "client shows X, server refuses" — **P2** (each gate fronts a server intent that refuses on its own; the client lights a control the realm then denies) | `hasItem` reads `gateItemCount`; unstated = not held. One test per site that fails with a display-bag surplus |
| 2 | artisan `hasInputs(recipe)` → `core.artisan.hasInputs(recipe, G.inventory)` | `src/legacy.js:14510`; craft-start gate in `startArtisan` **14726** + its missing-list **14728**; recipe card `canDo` **14756** + "Missing materials" **14762** | **P1 of the §6 class** — Start lights and the card says "ready" on a surplus the server will refuse at the first settle; the missing list prints the display count | pass a server-bag view to `hasInputs` (core stays pure: the caller picks the bag), pending when unstated; both-path test (attended start + away accrual of the same recipe) |
| 3 | auto-eat picker option label `×${G.inventory[id]}` (and the `foods` list built from `G.inventory`) | `src/legacy.js:7386`, `:7451` | display-only count — **P3**; the picker spends nothing, but it is the number a player reads before trusting auto-eat | label from `gateItemCount` (pending glyph when unstated); list built from the server bag |
| 4 | House cost chips' met / short / pending colours never paint on hearthlight: `theme-cozy.css` `body[data-theme="hearthlight"] #panel-house :not(…) { color: var(--ink) !important }` beats `.hh-cost.is-*` (measured: all three classes compute `rgb(236,225,204)`) | `src/styles/theme-cozy.css` (the per-panel `:not(…)` ink rule), `src/styles/homestead-rooms.css:365-368` | visual, **P4** — b562 made the class honest (`is-pending`, italic shows); the colour is flattened by the blanket rule | **Art Director**: exempt `.hh-cost` from the panel ink rule (one selector), do not stack an override |

## 2026-09-18 · QA · adversarial pass on b548 (combat-XP deferral) + b549 (conflict retry)

Both shipped "pushed, unplayed". Driven in the headless harness (Node against the real modules for
the accrue seam; `benchSwitchArc` in `src/features/smoke/record-seam-and-hydration.js` for the
switch seam), fake transport, settle held open on the wire. Matrix and verdicts:

| # | Scenario | Observed | Class | Where | Test |
|---|---|---|---|---|---|
| 1 | Backgrounded tab, two `settle_first` refusals before the first deferral resolves | Second snapshot MAX-merged (`{attack:250}`, not 350); one confirmed settle restores once, no double count | **OK** | `src/net/accrue.js:483` | existing COMBAT-XP-SETTLE-FIRST-4 |
| 1b | Confirmed settle -> admitted re-flush (retire + drain) -> a SECOND confirmed settle | Restores 0, pending stays 0 — the retired debt is not resurrected | **OK** | `accrue.js:503` | existing |
| 2 | Activity switched combat->smithing with a deferral outstanding | The deferred combat XP is re-submitted after the switch. Correct: it is XP the player really fought for and the server clamps it; matches the "accepted loss" note (the switch's delta NULLs the span stamp, so it is priced away, not lost) | **OK / documented undercount** | `accrue.js:553` | existing |
| 3 | **Character switch (or sign-out) with a deferral outstanding** | **Character A's 1060 deferred XP is restored into character B's pending map and flushed with `slot=1`.** The deferral carries no identity; `resolveCombatXpDeferral` writes into whatever `window.G` is current and the flush resolves the slot at call time | **value bug (P2)** | `src/net/accrue.js:480,511,564` + `src/net/goal-claim.js:53` | **NEW, RED:** `tests/combat-xp-deferral-identity.spec.mjs` |
| 3b | Sign-out teardown | `auth.js:935` calls `resetAccrualGate()` as the identity reset; it does not clear `deferredCombatXp`. Account A's XP stays in module state | **value bug (P2, same root)** | `src/net/auth.js:935`, `accrue.js:595` | same spec, assertion (3) |
| 4 | Settle unreachable, answers 3 min later (> the 120 s top-up grace) | Nothing is dropped: an unconfirmed outcome retires no deferral and the pending map is untouched, so the XP survives for the next flush. It is then priced at the away rate — an undercount the code states, not a browser/server disagreement | **cosmetic / known undercount** | `accrue.js:559` | existing COMBAT-XP-SETTLE-FIRST-3 |
| 5 | b549: rapid A->B->C during a held `version_conflict` | Three taps put ONE `set_activity` on the wire while the conflict is parked; after release the coalesced newest tap lands and the bench converges on C | **OK** | `src/net/activity.js:1121` | **NEW:** `QA-B549-3` |
| 5b | b549: `awaitSettleRaceClear` with nothing in flight / with a hung settle | Returns `false` on the next microtask with no settle; with a settle held open it waits and is bounded at 15 s (`SETTLE_RACE_WAIT_MS`), timer cleared in `finally`. A timed-out wait sends the retry anyway — degrades to pre-b549, never blocks the tap | **OK** | `accrue.js:419` | existing B549-1 |
| 5c | b549: the refusal toast on a conflict the retry CLOSES | Silent — the toast fires only from `recoverCollectRefusal`, after the loop has given up. No false alarm | **OK** | `src/net/activity.js:687` | **NEW:** `QA-B549-4` |
| 6 | Recipe switch while a combat-XP deferral is outstanding | The switch's own settle is the one that resolves the deferral; no interaction beyond #2's documented undercount | **OK** | — | — |

### QA-DEFER-ID (#3/#3b) — routed to **Systems Engineer**, P2, value class

Root cause: `let deferredCombatXp = null` (`src/net/accrue.js:480`) is a bare module-global holding a
per-skill XP map with no user id and no slot. Both halves of the hand-back resolve LATE — the restore
targets `window.G` (`accrue.js:511`), the flush resolves the slot at call time
(`accrue.js:564` -> `goal-claim.js:53`) — so a deferral outstanding across a character switch is
credited to the INCOMING character on a ranked surface.

Reachability, stated honestly and the reason this is P2 and not P0: `switchSlotAsync`
(`src/multi-character.js:339`) calls `location.reload()` and usually kills the module first. But the
pointer has ALREADY moved when the reload starts (`multi-character.js:391`), navigation does not
commit synchronously, the `noReload` path exists, and the sign-out hook has the same hole with no
reload in front of it at all. It is a race, not a rule, on the one class of value CLAUDE.md §1 says
must never cross between characters.

Suggested fix (owner's call): stamp `{ userId, slot }` at defer time; `resolveCombatXpDeferral`
DROPS rather than restores a snapshot whose identity does not match the live one; clear the deferral
in `resetAccrualGate()` so sign-out is a hard reset.

**The spec is RED and UNREGISTERED on purpose.** `tests/combat-xp-deferral-identity.spec.mjs` is not
in `.github/workflows/smoke.yml` and not in `tests/run-smoke.mjs` — the suite has no expected-fail
channel and §4 forbids weakening a gate to stay green. Register it in the SAME commit as the fix.

### Mutation proof for the two new in-page tests

`QA-B549-3` is a guard, not a decoration: mutating the coalescer at `src/net/activity.js:1124` to
keep the OLDEST queued tap (`if (!queued) queued = …`) turns it red and nothing else in the suite
(1310/1324, 1 failed), and the mutation was reverted. While chasing its first red I also learned the
`benchSwitchArc` fixture seeds only `iron_bar`/`oak_plank`, so a third recipe must have its inputs
seeded or the tap never starts locally and the test measures the fixture — the test now asserts the
local start before it asserts anything about the wire.

### What I could NOT rule out

- Every scenario above was driven against a stubbed transport. None of it was played on live (QA has
  no live sign-in in this lane), so the real server's `settle_first` cadence, the 120 s top-up grace
  and the real span stamp are still unobserved end to end. The #4 undercount in particular is
  argued from the code's own contract, not measured against the RPC.
- A genuinely throttled background tab (10+ min of real rAF starvation) is simulated here by driving
  the seam directly; I did not reproduce browser throttling itself.
- Multi-tab: the single-active-session latch was not exercised against an outstanding deferral.

---

## 2026-09-13 · Game Designer · lane `worktree-agent-a947d40b1e095f590` · the SELF-SUPPLY RATCHET IS PAID: 57 → 0

**THE RULING (final, mine).** *A material is made where its tier opens, and no rung may ask for a tier
the player cannot yet open* — formally, for every recipe R and every input i, `req(R) ≥ the cheapest
level at which i can be MADE`. Applied in a precedence that never costs the player content:
1. **A supply rung sits at its own tier's gate** (`MATERIAL_TIERS.smith`/`.craft`) and never above the
   first rung that consumes it. NINE moved down: steel bar 35→30, gold 40→25, mithril 55→45, rune
   75→60, deathsteel 62→60, ember 82→75, dawn 92→88, duskwood plank 90→88, blank runes 4→1.
2. **A rung that names a material from a tier above its own band keeps its level and loses the
   material** (the level is the authored pacing decision; the material was the slip). THREE:
   longbow willow→oak plank, apprentice staff oak→normal plank, ruby signet rune→mithril bar.
3. **Only when the item's identity IS the higher tier does the level rise** to that tier's gate. FIVE:
   crown of the fallen king 85→88, dawnbound amulet 86→88, dawnforged signet 87→88, dragon gem earrings
   86→88, demoncaller staff 68→75. No WIELD level moves anywhere — a requirement a player already meets
   is never raised to tidy a recipe.

**THE TIE-BREAK, AND IT WAS EARNED BY BEING WRONG FIRST: the player's ladder outranks the material's
flavour.** The first draft raised `jewel_ruby_signet` 52→60 to meet its rune band; the b343 guard
immediately measured a **25-level hole** in ring availability (35→60) in the one slot a player wears two
of. The band became mithril instead. Same shape, second time: `smelt_gold` at 25 still demanded 2 coal,
and `b525` (the played Bronze Wall) caught it — the only gatherable coal is Mining 30. Gold lost the
reagent, exactly as bronze did; coal's first sink is now Steel at Smithing 30, the same rung Coal Rock
opens on at Mining 30. **Two of the four guards in this area found a real defect in my own first draft.
Write the data change, then let the standing guards grade it — they are measuring the player, not the
table.**

**WHAT THE EARLIER ENTRY GOT WRONG (below):** it said the mithril half "cannot be fixed by lowering
`smelt_mithril`" because mithril ore is Mining 60 either way. That conflates two ladders. The ARTISAN
ladder's promise is "the tier opens, here is its bar, then its gear"; the GATHERING ladder's promise is
its own. A smith who mines is now early to the bar and late to the ore, which is what the market, the
drop tables and the Deep Seam band exist for — and no player is worse off, because bars already dropped
and traded. Re-seating the ore nodes would have moved the paced Mining curve (b226/b390) for a promise
Mining never made. The re-cut was one afternoon of data, not a program.

**DEEPSEAM-5 IS NO LONGER A RATCHET, IT IS A PROPERTY**: it asserts ZERO across all 503 rungs, carries
a CONTROL (≥300 recipes scanned, or it is reading nothing) and a MUTATION ARM (break one smithing rung
one level below its input in a shallow copy; the scan must name it). Server half staged as
`supabase/migrations/2026-09-13-self-supply-ladder.sql` (14 `hr_activities.req_lv` rows, §2 asserts the
property on 14 supply/consumer pairs with an inverted control, and EXECUTES hr_apply refusing Smithing
29 the Steel Bar and accepting it at 30).

**STILL OPEN, and it is the next rung down the same idea:** the *gathering* ladder makes one promise it
does not keep either — `gold_ore` is Mining 45 while the jewellery lane it feeds opens at Crafting 25
(gold bar now 25). The bar is fed by two monster drops (Bandit 6%, Captain 50% + bars at 25%), so the
lane is playable by the combat route, but a jeweller who mines has a 20-level wait. Fixing it is a new
early gold node, i.e. a paced-Mining change with the b226/b390 xp/s guards — a content lane, not this
one. AFFECTED: `src/data/gathering.js` (`ROCKS`). Mine, backlogged.

---

## 2026-09-13 · Game Designer · lane `worktree-agent-a8c5ab879be15d9c0` · the SELF-SUPPLY CURVE is broken on 57 shipped rungs (SUPERSEDED — paid to 0 above)

**DISCOVERY — 57 crafting rungs require a material the same level cannot MAKE.** Measured while pacing
the Mining 40→60 / Smithing 27→50 band (`node` over `ARTISAN_RECIPES`: for every rung, the cheapest
`req` at which each of its inputs is produced). 34 are smithing, and the shape is systematic rather
than a set of typos: the generated gear curve gates a piece at `MATERIAL_TIERS[t].smith + slot.lvOff`
(steel 30, mithril 45, rune 60, ember 75, dawn 88) while the BAR rows sit 5–10 levels above their
tier's gate (steel 35, mithril 55, rune 75, ember 82, dawn 92). So every tier opens with 3–6 forges for
a bar the smith cannot yet smelt — `forge_steel_gauntlets` 31 vs the steel bar at 35, twelve mithril
rungs 46–54 vs the mithril bar at 55, `forge_rune_gauntlets` 61 vs 75, `forge_ember_gauntlets` 76 vs
82, `forge_dawn_gauntlets` 89 vs 92 — plus the arrow lane (`fletch_mithril_arrows` 48 vs 55), the
jewellery lane (`jewel_ruby_signet` 52 vs the rune bar at 75, `craft_gold_ring` 25 vs the gold bar at
40) and `bind_air_runes` 1 vs `rune_blank` 4.

**IT IS NOT "UNOBTAINABLE", AND THAT IS THE WHOLE SUBTLETY.** steel/mithril/rune/gold bars are also
shop stock AND monster drops, so the rung is craftable with bought or looted stock and nothing is
soft-locked. What is broken is SELF-SUPPLY — the thing the smithing screen actually teaches ("mine it,
smelt it, forge it") — so a player who follows the loop meets 3–6 tiles per tier that they cannot feed.
**The mithril half cannot be fixed by lowering `smelt_mithril`** either: mithril ORE is Mining 60
regardless, so the gate simply moves to the other skill. A real fix re-cuts the bar reqs to
`MATERIAL_TIERS[t].smith` AND re-seats the ore nodes, i.e. it moves the top-tier bars 5–10 levels
earlier for every existing player — a balance program with an economy review, not a content batch.

**AFFECTED:** `src/data/recipes.js` (bar rows), `src/data/gear-tiers.js` (`MATERIAL_TIERS.smith` +
`ARMOUR_SLOTS.lvOff`, the authority the b348 order guard reads), `src/data/gathering.js` (`ROCKS` ore
levels), and the `hr_activities` req_lv rows generated from them.

**ACTION — frozen, not fixed, in this lane; PAID TO 0 on 2026-09-13, see the entry above.** `DEEPSEAM-5` in the in-page suite measured the count
across every bench and RATCHETS it at 57: it may shrink, never grow, and it separately asserts that
none of the new Deep Seam rungs is in the list. Route the re-cut to a balance lane with Systems +
Security (it moves gear availability, which moves the market). Every rung b545 adds is self-supplying:
`verdite_bar` smelts at Smithing 42 from ore at Mining 36 and fluxsalt at Mining 40, and the five
forges that eat it sit at 45–52.

**SECOND FINDING — the `shield` slot has ZERO items in the whole 538-item catalogue.** `EQUIP_SLOTS`
declares it and the paper doll paints the socket for every player, exactly the hole `slot-ladders.js`
closed for earrings / ammo / cape / jewellery and never closed for shields. NOT taken here: a shield
lane is a 7-rung ladder that adds defence at every tier at once, which lands straight on the open
defence-saturation program — it needs that ruling first. Route: Game Designer backlog (mine), after
defence saturation. AFFECTED: `src/data/gathering.js` (`EQUIP_SLOTS`), `src/data/slot-ladders.js`,
`src/render/icons.js` (the empty-slot glyph already exists).

---

## 2026-09-13 · QA Engineer · lane `worktree-agent-a35d279de41fa6a75` · the SNAP-2 seal exposed two leak-fed tests

**DISCOVERY — the right fix for a dropped snapshot field is ABSENCE, not an empty.** `snapshotG`'s 26
bare `f: G.f` entries were droppable because `JSON.stringify` drops `undefined`. Hardening each with
`?? <empty>` needs 26 correct empties and a wrong one is worse than the leak (`skills: {}` restores a
level-1 character over a real one; a zeroed `bank` takes capacity a player bought with gems). Every one
of those 26 is absent for a reason that names the value: 9 because `forgetServerOfRecord(G)` deletes
them at the end of every load, 17 because they are not depth-1 keys of the fresh-character literal. So
the snapshot RECORDS the absence (`SNAP_ABSENT` sentinel) and `restoreG` `delete`s the key — value AND
own-property presence round-trip for every field at once, with no empty to choose. 566 SNAP-2 findings
→ 0. AFFECTED: `src/features/smoke-test.js` (sealSnapshot/restoreG/SNAP-2),
`tests/snapshot-allowlist-guard.mjs` (readSeal + M7/M8/M9). ACTION: none — landed.

**P2 — TWO IN-PAGE TESTS ASSERTED AN INVARIANT THEY DID NOT ESTABLISH (fixed here).** `b133: v3→v4
migration applied …` and `b136: G.plotLevels is a number >=1 …` read `typeof G.plotLevels === 'number'`
off the AMBIENT character. Nothing in the boot path sets `plotLevels` post-cutover (the v3→v4 save
migration is pre-cutover; the beta was wiped), so the number they read was the previous test's write
surviving the bare entry. Repro: `run-smoke --only "b136"` 9/9 on ccad203a, 8/9 with the seal armed.
Both now assert `HearthriseFarm.getPlotLevel()` — the only reader, whose migration-safety branch is
what guarantees a tier-1 farm — plus the heal it writes back; strictly stronger, because the old form
could not tell a healed 1 from an inherited 3. NOT player-visible: the fail-safe works on the live page.

**RESIDUAL, NOT RULED OUT — route: Coordinator / the next full in-page run.** The seal changes ambient
`G` for every test after a restore, so any other test whose precondition was a leak goes red. Probed 6
families: SNAP-2 1/1, inventory 268/268, shop 71/71, AWAY 65/65, room 110/110, b13x 35/38 (3
pre-existing self-skips) — all at their pre-change counts. Swept the file statically for tests that
assert one of the 26 fields without establishing it: 33 candidates, all but the two above supply their
own state via a fixture or an envelope. Only a full suite closes this; this lane was scoped to filtered
runs.

**P3 — SNAP-1 IS STILL 263 WRITES ACROSS 41 FIELDS — route: Systems Engineer.** `G.monsterHp` /
`monsterMaxHp` ×73, `lastOfflineSummary` ×22, `combatLog` ×12, `streak`, `dailyReward`, `collection`,
`enchant`, `entitlements`, `settings` and the `_`-scratch family are not on the snapshot list at all.
The seal makes each fix a one-line addition with NO empty to choose, which is what made this batch
expensive before. The CI census step stays `continue-on-error` until the plain run is green; the TODO
in `.github/workflows/smoke.yml` carries the current numbers.

---

## 2026-09-13 — Backend Architect (lane c-rejections-verb-map-2): two follow-ups Security routed out of the refusal-journal lane

**F1 — NOTHING PROVES A `why` IS A SERVER LITERAL (route: Backend Architect / QA, a tree-scan guard).**
AFFECTED: every `hr_reject(<code>, jsonb_build_object(..., 'why', <x>))` site in
`supabase/migrations/**`, `public.hr_rejection_why`, `public.hr_rejections.whys`,
`tools/vitals.mjs --refusals`.
`2026-09-13-rejections-verb-map-2.sql` promotes the `why` key of a refusal detail into a jsonb **map
key** on `hr_rejections.whys`, so "a why is a small server-authored token" stopped being a comment and
became load-bearing. The key is bounded by construction — lowercased, filtered to `[a-z0-9_.-]`, cut
at 24 characters, capped at 12 keys + `(other)` — so the WORST case is already a bounded, ugly key and
not unbounded growth or log injection. What is NOT checked is the source: today every `why` in the tree
is a literal, and the day one body writes `'why', v_some_client_string` the breakdown silently becomes
a client-chosen dimension and its cardinality is spent on garbage. REQUIRED ACTION: a credential-free
tree scan over `supabase/migrations/**` asserting that the argument after `'why',` inside any
`hr_reject(`/`hr_record_rejection(` detail is a single-quoted literal (or a block-local `constant`),
with a `--selftest` that plants a variable and requires it caught. Cheap, static, milliseconds; it is
NOT urgent, because the bound already caps the damage.

**F3 — THE FORGED BUFF SHAPE NEEDS ITS OWN CODE, `bad_buff_shape`, CLASSIFIED `c_incident`
(route: the owner of hr_apply — lane ab287b7d; the Coordinator is routing it).**
AFFECTED: `supabase/migrations/2026-09-13-consumable-buffs.sql:427` (the `forbidden_key` arm),
`hr_record_rejection`'s `c_incident` array, `tests/buff-queue.mjs`, `tools/vitals.mjs --refusals`.
`bad_buff_item` is answered by three unrelated situations: a `buff_apply` carrying any key other than
`item` (i.e. a delta that NAMES a buff's magnitude, type or expiry — a forgery an honest client cannot
emit, because no client code path builds that shape), a `buff_apply` that is not an object (a client
bug), and an item that simply carries no buff (a Trout, a bronze sword — ordinary play). The new `whys`
map separates them for an operator (`forbidden_key` / `not-an-object` / `(none)`), which is the
observability half and has landed. The SEVERITY half cannot land in the map: severity is derived from
the CODE, one row per (user, slot, day, code), so a forgery that must alarm on occurrence ONE shares
its row and its `normal` severity with a player clicking a Trout. REQUIRED ACTION: raise a distinct
`bad_buff_shape` at the `forbidden_key` site, add it to `c_incident` (first-occurrence alarm — it is
never player behaviour and the damage is attempted on call one), add it to `hr_apply`'s
`c_release_codes` beside `bad_buff_item` (nothing was written, and withholding the key would brick it
for 25 hours), and extend `tests/buff-queue.mjs`'s forged-shape arms to assert the new code. Deliberately
NOT done in the refusal-journal lane: re-using `bad_buff_item` for a forgery signature is the exact
defect that lane exists to fix, and the fix belongs to the body's owner rather than to a third patcher
of a 36-deep chain.

## 2026-09-13 — Systems Engineer (lane/b544-reed-and-tide): two P3s found while adding six cooking rows

**P3 — THE 35 QTY-1 COOKING ROWS ARE UNGUARDED ON VENDOR RATIO.**
AFFECTED: `tests/recipe-yield-guard.mjs`, `src/data/recipes.js` cooking, `vendorPriceOf`
(supabase/functions/hr-accrue/catalogue.js), the `vendor_sell` verb.
CHECK 2 — the batch faucet ratio, the one with teeth — is scoped to `outputQty > 1` **by design**, and
the file argues that correctly: a flat global ratio across 358 recipes is a false-positive machine, and
gear is priced on POWER, which is why CHECK 4 caps it PER LADDER RUNG instead. Cooking falls between
the two. Every one of the 35 cooking rows produces qty 1, so NO check measures any of them, and cooking
is the one bench whose inputs are RAW (the vendor bids 20% of book) while its output is not (100% of
book) — a 5x vendor step built into the bench before an author types a number. This batch's two combos
sit at 1.42x and 1.46x of book input value and were checked BY HAND against no ceiling at all. Nothing
is exploitable today; the hole is that the next dish's `v` is unpoliced, exactly as `iron_arrows` was
at v:60.
REQUIRED ACTION: not a flat ratio — a cooking-ladder guard in the shape of CHECK 4. Per rung,
`vendorPriceOf(output)` over the summed `vendorPriceOf(inputs)`, with the ceiling read off the shipped
rungs rather than typed, PLUS gold-per-hour MONOTONICITY across the bench by `req` (a low rung that
out-earns a high one is the defect this class actually produces, and it is invisible to a ratio cap).
Ceiling value is the Game Designer's call; the guard is ours.

**P3 — THE MIGRATION SELF-CHECK LEAK PROOF ENUMERATES SEVEN TABLES, AND TWO MORE NOW EXIST.**
AFFECTED: the §4 self-check template carried by `2026-09-13-prayer-ladder-and-item-gates.sql`,
`2026-09-13-reed-and-tide.sql` and every file that copies it.
Each one closes with the same list: `player_state`, `player_skills`, `player_inventory`,
`player_equipment`, `player_intents`, `player_ledger`, `auth.users`. A probe that is REFUSED also
writes `hr_rejections` (aggregate per user/slot/day/code since 2026-08-11, widened with the verb map
in the `c-hr-rejections-journal` lane), and `hr_create_character` touches `profiles`. Both writes sit
INSIDE the HR812 subtransaction, so nothing leaks today — the defect is that the PROOF does not cover
them, so a probe later moved outside the sentinel would leak silently through exactly the two tables
the deliberately-refusing gates write most (and these files refuse on purpose, repeatedly).
REQUIRED ACTION: add `hr_rejections` and `profiles` to the enumeration in the template and in the
files carrying it — two lines each. It is the assertion that is thin, not the behaviour.

---

### 2026-09-13 — Systems Engineer — **ALL TEN new Prayer rungs consume a drop that already had a competing sink, and `grave_dust` is the SHRINE'S OWN upgrade cost.** (design, for the Game Designer — measured, not guessed)

AFFECTED SYSTEMS: `src/data/recipes.js` (prayer bench), `src/data/shops.js` (room/property offers), the crafting + cooking benches.

The ten rungs added at Prayer 40–99 are pure XP sinks fed by monster drops. Every one of those
drops is ALREADY spent somewhere else. Measured by walking `ARTISAN_RECIPES` and `SHOP_OFFERS`:

| rung input | competing recipes | competing room/property offers |
|---|---|---|
| `bone_chips` | smith_iron_fitting, tailor_woolen_cloak | — |
| `grave_dust` | forge_lazlos_maul, craft_wraithsilk_shroud | **room.shrine.4 ×20** |
| `razor_claw` | craft_nightstalker_pelt | — |
| `vamp_dust` | craft_wraithsilk_shroud | — |
| `demon_shard` | craft_demoncaller_staff | — |
| `wraith_veil` | craft_wraithsilk_shroud, jewel_wraithglass_drops | — |
| `dragon_scale` | cook_dragon_stew | property.castle ×4, room.forge.5 ×6, room.kitchen.5 ×8, room.trophy.3 ×2, room.trophy.5 ×6 |
| `lich_soul` | cook_lich_soup | — |
| `ancient_claw` | forge_dragonrend_greatblade, jewel_dawnbound_amulet | room.trophy.4 ×3 |
| `void_chitin` | 9 recipes (the whole chitin armour set, void_censer, chitinweave_cloak, weave_voidchitin) | — |

THE SHARP ONE: **`room.shrine.4` costs 20 grave dust, and the Shrine is the room that sells
`prayerSpeed`.** So `consecrate_grave_dust` makes a player choose between Prayer XP now and a
faster Prayer bench forever — with the same item. That may be a good tension or a trap; it is the
Designer's call, not mine, and I authored no number. `craft_wraithsilk_shroud` alone eats THREE of
the ten (grave_dust 6 + vamp_dust 2 + wraith_veil 1), and `dragon_scale` is the single most
contested id in the game (5 offers + a recipe + now a rung).

REQUIRED ACTION (Designer): decide whether any rung should move to a LESS contested drop. Nothing
is blocked — these are real sinks for items that mostly vendored for gold — but "Prayer 99 is
reachable" and "the castle is affordable" are now the same grind, and nobody chose that. Retuning
is a data edit in `src/data/recipes.js` plus `node tools/gen-catalogues.mjs`; the level/xp/ms
triples are pinned literally by PRAYER-LADDER-1, so the test moves with the ruling.

---

### 2026-09-13 — Systems Engineer — **Closing a wield gate does NOT strip gear already worn, and the item modal will now print an UNMET requirement on a slot the player is wearing.** (P3, one live character on `fox_companion`)

AFFECTED SYSTEMS: `hr_apply` §EQUIPMENT, `src/legacy.js` `canWield`/`gearWieldReq` (~8725), the item
detail modal (~10827), `src/item-ux.js:137`, `src/features/combat-screens.js:1253`,
`src/render/shop.js:301`.

Provenance: the Coordinator's read after the 01:06 UTC apply found **one** character wearing
`fox_companion` below the new Defence 15. This is BY DESIGN on the server — `hr_apply` checks a
requirement on the EQUIP and never re-checks the worn set, so nobody is un-equipped by an apply
(the alternative is stripping live players' kit, which is worse). The same was true of the 34 rows
the 2026-09-12 file gated.

THE P3 IS THE UI, and it is the half a gate sweep forgets: `canWield` is now false for that
character while the fox is still equipped, so the item modal renders the
`inv-stat-unmet` branch — "**Defence 15** · to wear · you have 9" — on a companion they are
visibly already wearing. Nothing breaks, nothing is lost, and re-equipping after an unequip WILL
be refused (correctly). But the screen contradicts itself for exactly as long as that character
stays under the level.

REQUIRED ACTION: not fixed in this lane (it is a presentation decision on a surface the Art
Director owns, and it is one character). The honest fix is a third state in the one authority —
worn-and-unmet reads "Defence 15 · worn, below requirement" rather than "to wear" — which is a
change to `gearWieldReq`'s CALLERS, not to the gate. Do it when the next gate sweep lands, or it
will recur with every closed gate.

---

### 2026-09-12 — Systems Engineer — **A Node driver that imports a `src/net` module WITHOUT its `?v=` gets a SECOND instance, and every test seam it sets lands on the copy nobody runs.** (method, P3 for any bespoke driver)

Measured while driving the real `sendDungeonSettle`: `import(".../dungeon-scrip-record.js")` +
`__setDungeonSettleArm(true)` left the transport answering `switch-off` on all six paths, because
dungeon-settle.js imports `./dungeon-scrip-record.js?v=541` — a different specifier, so a different
instance with its own `armOverride`. With the `?v=` the same script returned settled / refused /
unreachable / unsendable correctly. **A driver that stubs module-local state must use the EXACT
specifier its subject imports.** The in-page suite never meets this — the browser has one graph.

**DISPOSITION of the three dead-code findings (lane `worktree-agent-ad02bed6e9955b458`, off `set/b541`):**
the dungeon-settle hook is DELETED rather than wired (`hooks`/`fire`/`record`/`last` + the unused
`isServerAccrualEnabled` import), and the comment now states what the code does — the CALLER applies the
envelope. legacy.js `_switchQuiesced`/`_activeSaveSlot`: gone. The in-page `during.save === null` now
parks a sentinel at SAVE_KEY (the switch clears that key itself, so an absence asserted nothing) and is
mutation-proven: give `saveLocal()` its blob write back → that one assertion is the only red.

**P4 for the dungeon lane, same pass:** a refused settle DOES carry a full envelope (`on_cooldown` is not
on the Edge's `STATELESS_REFUSALS`; a measured 409 body is version+state+inventory) and the callers apply
only the COOLDOWN half — `reconcileFromEnvelope` runs on settled/replayed only. Harmless while the client
mints nothing under the arm (a free refresh left on the table, not drift), worth one line if the rewards
mirror ever predicts again. `src/dungeons.js`, `src/dungeon-scavenger.js`.

### 2026-09-12 — Systems Engineer — **`src/net/dungeon-settle.js`'s `hooks.onEnvelope` has NO setter and NO caller: the module's claim that "the envelope is the truth whether the settle landed or not" is inert.** (P2, latent)

`let hooks = { onEnvelope: null, onOutcome: null };` is module-private and nothing in the repo exports or
assigns a way to fill it (`grep -rn "setDungeonSettleHooks\|onEnvelope" src/` finds only the declaration
and the two call sites inside this file). So `verdict.applied` is never `true`, and the block commented
"A refused settle … carries the server's current state, and applying it is what puts the optimistic
local prediction back to server truth" has never once run. `configureDungeonSettle` wires config only.

**AFFECTED SYSTEMS.** `src/net/dungeon-settle.js`, `src/dungeons.js` `settleRunServer`,
`src/dungeon-scavenger.js` `showResult`. Consequence today: every reconcile off a settle answer has to be
done BY THE CALLER (`reconcileFromEnvelope`, and now `reconcileDungeonCooldowns`) — which is why b540
adopts the cooldown mirror at the two call sites rather than at the transport.

**REQUIRED ACTION.** Either wire the hook (export a `setDungeonSettleHooks`, point `onEnvelope` at
`applyEnvelopeState`, and a refused settle reconciles the whole envelope for free) or delete the dead
hook and its comment. Do NOT leave a comment describing behaviour the code does not have — that comment
is why the b540 brief expected the mirror to arrive on its own. Not urgent: the callers cover the two
fields anyone reads today.

---
### 2026-09-12 — QA Engineer — **A `--selftest` with no CLEAN arm scores its own corpse as proof: 23 CI steps ran a guard ONLY with a mutation flag, and every bespoke driver read a throw as "the guard went red".** (P1 for the gate, P0 for anything read off it)

Confirmed by execution, not by reading. The security review of `tests/dungeon-cooldown.mjs` planted
`where kind = NOSUCHCOLUMN_XYZ` in the GUARD's own SQL — a defect that makes the guard incapable of
measuring anything — and `--selftest` printed *"All 6 mutations caught… non-vacuous"*, exit 0, while
the plain run of the same file was red. Two independent mistakes compound into it:

1. **No floor.** The driver only ever runs MUTATED arms, so nothing has an expected colour of green.
2. **`catch (e) { threw = true; /* RED */ }`.** A throw is also what a mis-anchored patch, a failed
   chain replay, an OOM-killed PGlite and a typo in the guard's own query produce.

**Census (block-scalar aware, `run:` lines in `smoke.yml` + plain invocations from `run-smoke.mjs`):**
101 guards implement a proof flag; 70 steps pass one; **23 had NO plain run anywhere in CI**. Proof
that the plain arm carries information the proof arm does not: `tests/snapshot-allowlist-guard.mjs`'s
plain run is **red on today's tree (838 findings)** with its `--selftest` green beside it.

**AFFECTED:** `.github/workflows/smoke.yml` (23 steps), `tests/dungeon-settle.mjs`,
`quartermaster-buy.mjs`, `dungeon-scrip-reload.mjs`, `dungeon-marketability.mjs`, `guard-hygiene.mjs`,
new `tests/mutation-proof.mjs`. `tests/dungeon-cooldown.mjs` is covered-by-lane (its author lands R2).

**DONE in lane `worktree-agent-a3906653b0a242bc2`:** shared driver `tests/mutation-proof.mjs` (clean
baseline first and required green; `reset()`/`failures()` proven wired; an undeclared throw is exit 2
HARNESS; a *declared* refusal must name the file it was planted in; 12 graded shapes) · the four
drivers converted · `guard-hygiene` RULE 5 + M8/M9/M10 requires the plain run beside every proof step
· 22 plain runs registered (measured ~110 s total), `visual-qa.mjs` exempted with a reason.

**ROUTED — still open:**
- **P2, backend-architect + QA:** the dungeon proofs are mostly the MIGRATION's §4 self-check refusing
  the defect, not the guard's assertions — `dungeon-settle` 6/9, `quartermaster-buy` 4/7,
  `dungeon-scrip-reload` 2/2. Now printed on every run and NOTEd when it is all of them. The fix is
  gate-blind arms (`tests/state-of-farm-projection.mjs` `GATE_BLIND`), per migration.
- **P2, QA:** ~14 other drivers still score an undeclared throw as CAUGHT (`attended-loot-credit`,
  `bounty-accept-bh-clamp`, `hearthfind-*`, `recovery-rest`, `max-hp-tracks-hitpoints`, …). They now
  all have a CI floor, so a guard broken at rest is loud; converting them to the shared driver is the
  remaining paydown.
- **P3, fixed here:** `smoke.yml` claimed the dungeon guards' green pass ran "inside run-smoke's
  `dungeonServerGuardsPreflight`". No such function exists in `tests/run-smoke.mjs`, and never did.
- **P3, class note:** a shared driver's own CLI block runs at IMPORT time — the first draft of
  `mutation-proof.mjs` hijacked its callers' proofs (`node tests/dungeon-marketability.mjs --selftest`
  printed the HARNESS's 10 green scenarios and exited 0). Gated on `import.meta.url === argv[1]`; a
  scan for the same pair elsewhere in `tests/` found **zero** others.


### 2026-09-11 — QA Engineer — **`snapshotG`'s allowlist protects a field only SOMETIMES, because `JSON.stringify` drops `undefined` and `restoreG` iterates `Object.keys(snap)`. 873 test writes to `G` are not restored.** (P2 for the suite, P1 for anyone debugging it)

**Measured on the real booted page** (headless chromium + `__HR_TEST_HARNESS__`), running
`snapshotG`/`restoreG`'s exact semantics one field at a time on the live `G`:

| field | own property on G? | snapshot kept a key? | leaked after restore |
|---|---|---|---|
| `G.traits` | **no** | no | **yes** — this is the `F7-1`-after-`B495-4` flake |
| `G.gold` | **no** | no | **yes** — and `gold` IS in the fresh-character literal |
| `G.activeAction` bare (pre-27bae883) | — | no | **yes** — b252 verbatim |
| `G.activeAction` with `\|\| null` (shipped) | — | yes | no |

`G.gold` is the finding nobody expected: `gold` is in `let G={…}` and is **still absent at runtime**,
because it is on `SERVER_OF_RECORD` (`src/net/record.js`) and `loadLocal()` ends with
`forgetServerOfRecord(G)`. The whole armed family — gold, gems, skills, equipment, rooms, marks,
dungeonScrip, restedXp, restedAt, offlineBudget — is deleted off `G` until an envelope re-states it,
so every bare allowlist entry for one of them restores nothing.

**AFFECTED:** `src/features/smoke-test.js` (`snapshotG` ~line 1313, `restoreG` ~1530, and 873 writes
across 1,231 tests). Nothing player-facing — this is suite isolation — but it is why a red in-page
test can have nothing to do with what it tests, and CLAUDE.md §4 calls a red in-page test a P1.

**ACTION:** `tests/snapshot-allowlist-guard.mjs` now measures it (`--report`), 15/15 mutation-proven,
registered in `smoke.yml` under `client-guards` (`--selftest` blocking, the census
`continue-on-error: true` with a TODO naming the batches). Two fix batches, routed to whoever owns
the suite: **batch 1** is 29 operators — `f: G.f` → `f: G.f ?? null` (`??`, not `||`: `|| null` would
rewrite a legitimate `gold: 0`); **batch 2** is the 43 SNAP-1 fields, one judgement each, headed by
`G.monsterHp`/`G.monsterMaxHp` ×73 and `G.lastOfflineSummary` ×22. `G._serverPlotLevel` shows up on
its own list — `withFarmServer`'s header already documents that it leaks past `restoreG`, and the
guard rediscovered it independently, which is the corroboration that the rule is the right one.

⚠ `tests/run-ci-local.mjs` did NOT honour `continue-on-error`, so it was STRICTER than the gate it
models. Fixed in the same commit; a soft step now prints `REPORT` and is counted separately from
green.

---

### 2026-09-07 — Systems Engineer — **A hero row that repeats a row directly below it is a CLASS on Home, not a First Light collision.** (P2, fixed)

`HearthriseLaunchpad.getNextMilestone()` picks the closest OPEN GOAL out of skills + `G.quests` +
`G.daily.tasks` — and `home-dashboard.js` renders that pick as a hero row **directly above the same
two lists**. So the milestone has always been able to restate a row it is about to print: with a
fresh daily slate Home shows "Kill 60 monsters" as the milestone and "Kill 60 monsters" as the first
daily, ten pixels apart, with two buttons. It became visible when the First Light card made it happen
on day one with a chain quest, but it predates that by builds.

**AFFECTED:** `src/features/home-dashboard.js` (render), `src/features/profile-launchpad.js`
(selection — untouched, and it should stay untouched: the SELECTION is right for every consumer,
including `legacy.js`'s hidden `dash-milestone-body`).

**ACTION / the rule now in the code:** the milestone is nulled before render when its goal is one of
the rows Home is about to draw (by identity and by id, against both the chain and the first three
daily tasks). If that empties the "Next up" section, the section is removed rather than filled with
an empty state about a different quest system. `FIRST-LIGHT-2b` asserts the assembled DOM draws each
label at most once, mutation-proven.

---

### 2026-09-07 — Systems Engineer — **`window.__smokeTest({only:'PREFIX'})` makes a battery runnable in ~40 s, and a shared NAME PREFIX is what makes it usable.** (method)

`runSmokeTest`'s `only` is a **source-text match on the registration closure** (`String(fn)
.indexOf(only)`), not a tag system. So a lane whose tests all start with the same token —
`FIRST-LIGHT-1..5` here — is filterable as one battery, and a lane whose tests are each named after
their own build number is not. **Name a lane's tests with a shared prefix.** One headless page can
then run the battery, mutation-prove it, and take the screenshots, which is the whole verification
budget for a lane-B branch that must not run the full suite.

⚠ **Two traps in that page.** (1) The suite leaves the Chronicle/Collection overlays OPEN — reload
before screenshotting or you photograph a modal. (2) The suite runs SIGNED IN during the play gate,
so a test that drives `updateQuest` to a completion posts a real `hr_claim_quest` for the QA
character unless it stubs `HearthriseGoalClaim`.

---

### 2026-09-07 — Systems Engineer — **A signed-out reload cannot test persistence any more, and a test that tries is measuring the absence of an account.** (correction to a habit)

`saveLocal()` is now a `lastSeen` stamp and nothing else (b515 deleted the blob write; the b455
capstone made the server the sole copy), and the residue rides `putClientState` to the SERVER. A
headless harness page is signed out, so "set state → reload → compare" reports total loss for
correct code. It did, for me, once.

**The assertable property instead:** the field is on `RESIDUE_FIELDS` (`src/net/client-state.js`) and
the consumer survives the JSON round trip the residue is made of. `quests` and `stats` are both on
the list (51 fields), which is why the First Light card needs **no new persisted state and has zero
save-migration surface** — `q.claimed`, `q.done` and `q.progress` already ride the quest rows.

---

### 2026-09-07 — Systems Engineer — **There are TWO `window.__smokeTest` definitions and which one a headless driver gets is a load-order RACE. The loser runs 20 stale tests, 5 of them red, and reports them as the suite.** (P2, pre-existing on main and on the merge-base — NOT fixed here)

`src/legacy.js:18826` defines a "Smoke Test v1" runner over its own 20-entry `TESTS` array;
`src/features/smoke-test.js setupSmokeTest()` later overwrites `window.__smokeTest` with the real
1,174-test suite. **Measured, not theorised:** a driver that waits on
`typeof window.__smokeTest === 'function'` and calls it immediately got the LEGACY one — which
ignores `opts.only` entirely — and reported `F icons: skill icons mapped`, `F renders: skills +
activities`, `F companions: data + state` and two more as failures of a filtered run that should
have matched nothing. A second call in the same page hit the real runner. Same page, same build,
different answer.

`tests/run-smoke.mjs:3868` waits on the same ambiguous predicate. It has presumably always won the
race (the ESM module is evaluated before `load` fires), but "presumably" is the exact shape §4
calls a flake: the failure mode is a GREEN-looking 15/20 that is not the suite at all.

**The unambiguous sentinel that exists today:** `window.__hrAddSmokeButton`, set only by
`setupSmokeTest` under `__HR_TEST_HARNESS__`. Waiting on it cannot resolve early.

**AFFECTED SYSTEMS:** `src/legacy.js` (the dead v1 suite), `src/features/smoke-test.js`,
`tests/run-smoke.mjs`, any headless driver. **REQUIRED ACTION:** delete the v1 suite from
legacy.js (it is ~200 lines of dead, stale-red duplicate — a cleanup-slice candidate) and, until
then, harden the wait in `run-smoke.mjs` to the sentinel. Both are their own branch with their own
gate; neither belongs in a merge commit.

### 2026-09-07 — Systems Engineer — **Two different in-page tests are both numbered `SYNC-5`.** (P3, main's own collision, introduced by b519 `7284e6f0` — deliberately NOT renamed by me)

`SYNC-5: an away receipt says WHY it stopped and that you got back up` (new in b519) and
`SYNC-5: an ATTENDED live settle says nothing; an absence and a death still speak` (pre-existing).
Both pass today, so nothing is red — but a CI line reading "SYNC-5 failed" names two tests, and
`opts.only 'SYNC-5'` runs both. Confirmed present on `main` before this merge and absent from the
merge-base, so it is not a merge artefact. Not renamed here: silently renumbering another lane's
test inside a merge commit changes an ID the Coordinator and CI logs refer to.

**AFFECTED SYSTEMS:** `src/features/smoke-test.js`. **REQUIRED ACTION:** whoever owns b519 renames
the newer one (`SYNC-6`). Note the file already carries 9 other duplicate IDs
(`B349-1 B431-1 COMBAT-UI-23 FARM-TIER-1/2/3 WAVE1/2/3`) — the class is worth one sweep and a
uniqueness guard, not nine one-off fixes.

### 2026-09-07 — Art Director — **`background: var(--panel, var(--panel-2))` in legacy.css names two tokens that do not exist, so that surface paints nothing.** (P3, found by the new token guard, deliberately NOT fixed here)

`src/styles/legacy.css:3006` reads
`background:var(--panel, var(--panel-2));border:1px solid var(--gold-2);`
and neither `--panel` nor `--panel-2` is declared anywhere — not in CSS, not via `setProperty`, not
in JS-authored style text. A `var()` chain whose last resort is also undefined makes the whole
declaration **invalid at computed-value time**, so `background` reverts to its initial value and the
element is transparent. It has presumably looked "fine" because the surface behind it is dark.

This is the only one of its kind: the guard separates a BARE `var(--x)` (fatal) from
`var(--x, fallback)` (an intentional hook, 12 of those and all harmless). It is ratcheted at 1 in
`tests/token-single-source.baseline.json`, so a second one is red.

**AFFECTED SYSTEMS:** `src/styles/legacy.css`. **REQUIRED ACTION:** whoever next touches that rule
decides what the surface should be and points it at a real token — it is a pixel-changing fix, so
it needs the visual gate and does not belong in a zero-delta cleanup commit.

### 2026-09-07 — Art Director — **Two screenshots of the same unchanged build differ by up to 38,799 pixels. Any "the refactor changed nothing" claim based on comparing two browser runs is worthless.** (Method, affects every visual verification)

Measured on this tree, twice, at 1440x900 and 922x423 with a pinned clock and a seeded PRNG: an
unchanged codebase produced 38,799 differing pixels on inventory (a transient toast) and thousands
more at Delta 1 across gradients — Chromium's dithering is not bit-stable between rasters. Even
within ONE page load, a stylesheet swap forces a re-raster, so the two captures must follow the
same NUMBER of swaps or the byte-identical control still shows 14,124 px.

The working method, now shipped as `tools/css-ab-pixel-diff.mjs`: one page load, freeze the DOM
(clear every timer and stub rAF), warm-up swap, capture, swap, capture. Control floor 0; a planted
`--ink` change shows 44,607 px on 8/8 screens.

**AFFECTED SYSTEMS:** every visual verification claim. **REQUIRED ACTION:** if you assert a CSS
change is invisible, run the tool with `--control` in the same session and quote both numbers.

### 2026-09-07 — Systems Engineer — **Two of the three defects named in the last-away-receipt security follow-up do not exist; the coverage hole is the OTHER map bound.** (measured, not read)

**F3 (`awayMs` classifies the b345 night as 31 s).** FALSE. `accrual.js` `windowEnvelope` publishes
two spans on adjacent lines and they are not the same number:
`awayMs: credit.paidMs` is the **credited window**, `paidMs: earned` is the **span that earned**.
Driven through the shipped engine (8 raw shrimp, cooking bench, 12 h window, seed 0x5eed1234):
`awayMs = 43,200,000` · `paidMs = 30,720` · `classifiesAway = true` · **receipt stored**. The
headline case works. Changing the classifier to the elapsed window would have bought nothing and
cost a `player_state` write per tab-away, which is the journal-rule-6 failure the classifier exists
to prevent. Pinned instead: `AWAY-RECEIPT-40..42` drive the real engine, and the mutation
`classifier_reads_the_earning_span` (`s.awayMs` → `s.paidMs`) is now RED.

**F5 (the §4(e) oversized probe trips the 64-entry cap first).** INVERTED. `hr_apply` checks V2
(size, 2 KB) **before** V7 (entries, 64), and the fixture is 10,490 bytes across 400 entries — so
it trips SIZE and the 2 KB rule already had its proof. The rule with **no executing proof anywhere**
was the entry cap: 65 short-named entries serialise to ~915 bytes, under the size door, and that
shape existed in no probe. Added on both sides (migration §4(e) `too_many_entries` + `(e-ii)` 64-entry
control; guard `AWAY-RECEIPT-35b/c/d`), plus `sql_drops_the_entry_cap` as a mutation. Before this,
deleting V7 outright stayed green.

**AFFECTED:** `supabase/functions/hr-accrue/{accrual.js,away-receipt.js}`,
`supabase/migrations/2026-09-07-last-away-receipt.sql`, `tests/away-receipt-journal.mjs`.
**REQUIRED ACTION:** none outstanding — but the lesson generalises: when a brief names a line
number and a symptom, execute the line before changing it. Both of these read correctly and
measured wrong.

### 2026-09-06 — Art Director — **The arena stage has NEVER fitted its card at 900px, and every b227 red was a symptom of that.** (P1, fixed in b513)

Two builds in a row diagnosed the b227 flake as a text-measurement accident one row above the Eat
button (b499's transient, b512's style-row wrap). Both were real. Neither was the cause.

**MEASURED, pre-b513, 1440x900, fresh boot, nothing else running:** the arena card is **690px** and
the stage inside it is **723px**. In the DEFAULT state, with no test having run before it, the
metrics strip (871–893) and the session tally (897–918) were already being painted **outside the
card and below the 900px fold**, and the Eat button had **23px** of margin left. On five fresh
boots the style row alone came back **98.5px or 133.1px** — a **34.6px swing between two identical
boots**, with all four buttons at 47px in both. 34.6 > 23, so which way b227 fell was decided by a
coin flip and by whatever the preceding tests had left on the screen. It was never "the state the
suite leaves behind" in the sense of one findable class or flag; it was a layout with less headroom
than its own measurement noise.

**Why the old cure could not work.** The foe plate was sized
`min(42vh, 340px, calc(100vh - 540px))`, where 540 was a hand-derivation of "376px of fixed rows +
~148px of shell + 16px cushion" written into the comment. Nine of the stage's ten rows are TYPE.
Any state that spends a line — a longer provision name, b511's knocked-out activity line, a style
label that wraps — spends a pixel the constant does not know about. Re-tuning the constant buys
one build.

**AFFECTED SYSTEMS:** `src/styles/combat-screens.css` (the `.arena-vs.fs-stage` grid, the plate
rules, `.fs-logrow`), `src/features/smoke-test.js` (b227), and any future geometry guard on this
screen.

**REQUIRED ACTION / what to reuse:**
1. **Never size an elastic row with a `calc()` derived from a comment.** Row 1 is now
   `minmax(0, min(42vh, 340px))` and the stage carries `max-height: 100%`; the browser measures the
   nine rows below and the plate takes the remainder. `1fr` is the wrong spelling and was tried
   first — a `fr` track collapses to min-content whenever the grid's own height is indefinite, and
   the foe measured 96px on a 1080p screen.
2. **`align-self: stretch` does nothing to an `aspect-ratio` box** (it is not auto-sized in either
   axis). Use `height: 100%` + `width: auto` + `aspect-ratio`.
3. **`minmax(0, X)` lets a track be 0 when free space is negative.** That is right on a desktop and
   wrong on a phone: at 922x423 it rendered a 0px track with the fixed 64px plate hanging out of the
   TOP of the card, over the screen's own header. The phone keeps explicit row heights and
   `align-content: start`, so its overflow goes downward into the log's space where §3.9's scroll
   can reach it.
4. **A geometry guard must ask for HEADROOM, not for "did not quite touch the edge".** b227 now
   asserts the stage fits the card, and that Eat clears the card's bottom edge by >=8px, in two
   states.

**STILL OPEN (not blocking, filed for whoever next touches this screen):** the style row's 34.6px
bimodality is still there — `.fs-style` occasionally lays its four buttons out in three rows
instead of two. b513 makes it harmless (the plate absorbs it) but b512's guard cannot see it,
because all four BUTTONS are 47px in both modes; only the ROW changes. A guard on the row's height
across repeated paints would catch it.

---
### 2026-09-06 — Art Director — **A geometry guard can go red with an empty diff: the b512 "layout regression" was a WRAP COINCIDENCE, not a code change.** (P1)

`b227: the Eat button is on the stage and reachable without scrolling` failed deterministically on
the assembled b512 tree. `git diff 180ed086..HEAD -- src/styles` is EMPTY — no stylesheet moved in
the whole merge. The 6px came from `.fs-style`, the grid row directly above the action bar:
the four combat-style buttons laid the button NAME and its `<small>` side by side in a 148px box,
which leaves the sub-label a ~66px slot for TWO facts ("Atk/Str/Def" + the swing time) at the
14.5px `--t-micro` FLOOR. Whether that run took two lines or three was decided by a couple of
pixels of text measurement, so the SAME markup measured **110px on one boot and 127px on the
next** — and the arena card has ~11px of headroom at 900px, less than one line of type.

**AFFECTED SYSTEMS:** `src/styles/combat-screens.css` (`.fs-style` / `.csb-btn`), the arena stage
grid, any future guard that asserts geometry on the combat screen.

**REQUIRED ACTION / what to reuse:**
1. **`--t-micro` IS 14.5px** (`art-direction.css:100`, "THE FLOOR"). `font-size: var(--t-micro, 11px)`
   does NOT give you 11px, and the b227 type guards forbid going under it. Anyone reading that
   fallback as the value will size a component wrong.
2. **Measure the combat stage with `body.in-combat` SET.** `audit-overrides.css` restyles
   `.csb-btn` only under `body.in-combat #panel-combat.active`, and that is the rule that lays the
   name and sub-label side by side. A guard measured without the class grades a layout no player
   ever sees — mine passed a mutation that visibly prints "Atk/Str/Def" out through the button's
   gold border until I added the class.
3. **The arena stage OVERFLOWS its card by design at 900px** (stage bottom 927 vs card bottom 890):
   `.fs-metrics` and `.fs-metrics.fs-session` live outside the card and below the fold. Filed on
   2026-08-29 as needing the foe-plate ratio `min(42vh, 340px, calc(100vh - 540px))` re-tuned. Until
   that happens, every row added above the action bar is spending headroom that is not there.
4. **922x423 landscape is NOT covered by the mobile media query** (`max-height:540px` requires
   `max-width:900px`, and 922 > 900), so that device gets desktop rules squeezed into 423px and the
   action bar sits ~65px below the arena card. Pre-existing, unchanged by this fix, and it means a
   "mobile-landscape" check at 922 wide is checking the DESKTOP sheet.

---
### 2026-09-05 — QA Engineer — **SA-013 measured: the runner counted NO assertions, so a test that verified nothing passed identically to a real one — now instrumented (increment 1, staged in worktree-agent-a5ca16427c2cdb971).** (P1)

`src/features/smoke-test.js` reported PASS for any body that did not throw and tracked zero
assertion coverage. I instrumented `assert` to COUNT per test (reset by the runner before each
body), and `runSmokeTest()` now emits a verdict-NEUTRAL diagnostic (surfaced through
`tests/run-smoke.mjs` so CI sees it). A `HR_ASSERT_STRICT` flag (OFF this increment) will fail
zero-assert PASSes in increment 2. **Real numbers vs the audit's estimates** (measured on the
green 1137/1137 b505 run):
- **zero-assert PASSes: 28** — of which **asserts-nothing: 0** (was 3 before this increment:
  `renders: farm + house`, `action: cook a fish…`, `action: smelt a copper bar…` — now fixed),
  **throw-only: 13** (the `clicks:` / `action:` tests that verify via a bare `throw`, uncounted),
  **early-return-before-assert: 15** (audit guessed ~200; the ~200 was the STATIC count of tests
  *capable* of early-returning — only 15 actually skipped past their asserts this run; several are
  legit env gates: mobile-only tests on a desktop run, https-only, empty-equipment fresh account).
- **assert(true) skip sites: 62 literals across 50 tests** (audit ~62 ✓) — all `if (seam absent){
  assert(true,'…'); return; }` capability gates; MANY guard shipped P0/P1 player bugs (b342 P0
  companion-proc-once, ACT-6 away-death, paione's b256-b264 combat regressions, b329 auto-eat,
  b305/b303 offline save invariants). These execute ONE vacuous assert so they are NOT caught by a
  zero-assert gate — increment 2 must give them a real SKIP verdict distinct from PASS.

AFFECTED SYSTEMS: the whole test harness / every guard verdict. REQUIRED ACTION: Coordinator
integrates increment 1 (staged, suite green, teeth-proven). Increment 2 (separate) works the
backlog and flips `HR_ASSERT_STRICT` on.

### 2026-09-05 — QA Engineer — **DEAD DUPLICATE `window.__smokeTest` (a 22-test "Smoke Test v1") still lives in `src/legacy.js` (~18237-18535) and can silently shadow the real 1137-test ESM suite.** (P2 → Systems Engineer)

`legacy.js` is a CLASSIC script that unconditionally assigns `window.__smokeTest = function(){…}`
(22 tests) plus GLOBAL `assert`/`tryRun`/`pass`/`fail`/`warn`. The real suite
(`src/features/smoke-test.js`, 1137 tests) overrides it because `main.js` is a deferred module that
runs after classic scripts — so ESM wins in every normal load (CI proves 1137). **But it is a
latent false-green trap:** in a cold, isolated page where `main.js`'s `tryBootFeatures()` has not
completed, `window.__smokeTest()` returns the LEGACY 22-test suite reporting "22/22 passed" —
reproduced here three times in a focused Playwright harness. It is exactly the "coverage vs
silence" failure SA-013 is about, and the global `assert`/`tryRun` it defines can collide with
future code. AFFECTED SYSTEMS: `src/legacy.js`, test integrity. REQUIRED ACTION: **Systems
Engineer delete the dead v1 block** (it is ~300 lines of the monolith; not my lane to cut, and it
crosses the legacy-refactor track). Not a live-CI failure today — do not gate a release on it.

---
### 2026-08-31 — Game Designer — **DEFENCE SATURATES AT TIER 3-4. Every point above it is dead, and it is why the offhand slot could never be filled.** (P1)

Found while pricing a shield ladder. `monsterCombatRolls` clamps monster accuracy at
`monsterMinAccuracy = 0.10`, and `monsterAccuracyPerPoint = 0.006` means the whole
0.50 → 0.10 range is spanned by **67 points of defence**. The plate ladder delivers **281**.

Measured (⚠ `levelOf` reads XP, not a level — pass `XP_TABLE[L-1]` or every number below is
wrong by 80 levels; that mistake cost me a whole run and a wrong conclusion):

| tier | lvl | plate set def | vs the tier's worst monster — plate% / leather% / cloth% |
|---|---|---|---|
| 3 Steel | 40 | 66 | **10.0** / 18.2 / 27.8 |
| 4 Mithril | 55 | 104 | **10.0** / **10.0** / 23.0 |
| 5 Rune | 70 | 153 | **10.0** / **10.0** / 23.0 |
| 6 Ember | 82 | 210 | **10.0** / **10.0** / 22.4 |
| 7 Dawn | 92 | 281 | **10.0** / **10.0** / **10.0** |

Consequences, each measured rather than reasoned:
1. **From Mithril, plate and leather are identical in outcome.** Both floored. Leather is 30%
   cheaper (9.1k vs 13.1k a set at T4), carries `rangeAtkB` and up to 12% crit, and out-DPSes
   plate for *every* style (sword 30.4 vs 29.1, ranged 30.4 vs 25.2, magic 39.6 vs 23.5). The
   smithing armour lane — the most expensive branch of the crafting tree — has no buyer above
   Steel.
2. **Defence is binary, not a gradient**: you are floored (safe) or you are fighting above your
   tier (lethal). There is no in-between for an item to sell into.
3. **An offhand carrying +58 defence changes incoming damage by 0.0% from tier 5 up**, against
   every monster in the game (highest `atk` is 105, Green Dragon). That is why the b343 guard's
   `KNOWN_EMPTY = ['shield']` has survived since b216: the stated reason was handedness, but the
   real reason is that the slot had nothing to sell.

**The fix is already precedented in the same file.** Wave 5b added `ACC_DEF_MUL = {4:1.15,
5:1.30, 6:1.50}` to scale monster DEFENCE against player accuracy "so weapon atkB still matters
at the top of the ladder". The mirror on the ATTACK side was never written. A per-tier scale on
the monster's effective `atk` restores the whole triangle with one symmetric table.

**AFFECTED:** `src/core/combat.js` (SHA-pinned into combat-sim → repack + edge redeploy +
AWAY-1 parity), the plate/leather/cloth identities, the Defence skill's endgame payoff, the
offhand slot, and any future defensive item. **REQUIRED ACTION:** routed to the Systems
Engineer as a scoped build with its own play-gate — it makes fighting above your tier genuinely
dangerous, which is a felt difficulty change, not a tune. Do NOT ship a defence item before it.

---
### 2026-08-31 — Game Designer — **17 of the 31 auto-eatable provisions are `raw:true` crafting stock, so the NULL auto-eat policy eats the Cooking supply chain.**

`foodClassOf` answers `'healing'` for anything with `heals` and no explicit `foodClass` — which
is every raw fish and most raw crops. So `bestHealingFood` (the server's fallback when
`auto_eat_food` is NULL, i.e. for every character alive) will happily spend a **Raw Moonfish
(24 hp, 900 g)** or a **Moonbloom (20 hp, 850 g)**. One auto-eaten Moonbloom destroys 1,750 g and
780 Cooking XP of Moonbloom Elixir. It also **overheals**: `resolveAutoEat` caps at maxHp, so a
42 HP Cooked Shark spent on a 20 HP deficit throws away 22 HP *and* costs 45.0 g/HP where Cooked
Lobster costs 9.6. Over a 12 h night at one meal per 45 s a late-game cook burns **864,000 g
where 230,400 g does the identical job**. Ruled: cheapest-sufficient, processed-before-raw, with
`bestHealingFood` demoted to the fallback for when nothing covers the deficit (DECISIONS
2026-08-31 §2). **AFFECTED:** `src/core/auto-eat.js` (dual-runtime → edge redeploy).

---
### 2026-08-31 — Game Designer — **The rich welcome-back modal (v2) is dead on the return path; the flat one is what players see.**

Confirmed by playing, not by reading. `maybeShowWelcome` fires at boot+1500 ms and stamps
`G.lastWelcome`; welcome-v2's own IIFE fires at boot+1800 ms and returns early on
`Date.now() - G.lastWelcome < 5000`. Measured in a headless boot: `oldShown: true`,
`v2WouldSkip: true`. So the modal with the XP/items/drops sections only ever appears via
Profile → "Last Session Summary". The b341 comment flagged "which of the two welcome modals
survives is a design call" — **RULED: the OLD one survives.** It reads the server receipt
(`lastOfflineSummary`, b342) and prints the death row; v2's `calcRichCatchup()` is a
CLIENT-SIDE ESTIMATE, which is exactly what the away-honesty program forbids on a payout
surface. Retire v2 or re-source it from the receipt — routed to Systems, not urgent.
**AFFECTED:** `src/legacy.js` welcome blocks.

---
### 2026-08-31 — Game Designer — **`stats.deaths` DOES increment now** (`src/core/combat-sim.js:166`, since b325). The long-standing backlog item "deaths never increments" is CLOSED and removed from my open list; the Hero screen has a real number.

---
### 2026-08-29 — QA Engineer — **A stale `?v=` does not serve old code. It loads the module TWICE, with two copies of its module state. That is what broke the b493 assembly (19 tests), and it is a whole class.**

**Root cause of the b493 release blocker.** 19 smoke tests failed on the assembled tree that every
constituent branch had passed in isolation. None of the branches were wrong. Fourteen `?v=491`
import specifiers survived the 492→493 bump:

| file:line | specifier |
|---|---|
| `src/main.js:368` | `import ./features/boot-hydration.js?v=491` |
| `src/features/boot-hydration.js:69,70` | `../net/record.js?v=491`, `../net/capstone.js?v=491` |
| `src/net/client-state.js:51` | `./accrue.js?v=491` |
| `src/net/record.js:115` | `./predict.js?v=491` |
| `src/net/accrue.js:1280,1284` | `../core/styles.js?v=491`, `./property-record.js?v=491` |
| + 6 more in `main.js` / `smoke-test.js` | |

**THE MECHANISM, and it is the part worth internalising.** A `?v=` is not decoration to the browser
— it is part of the **module key**. `record.js?v=491` and `record.js?v=493` are two DIFFERENT
modules: fetched twice, evaluated twice, **each with its own module-level state**. Six modules ran
as doubles: `record`, `accrue`, `capstone`, `predict`, `auth`, `styles` — two accrual kill-switch
overrides, two prediction ledgers, two blob-retire capstones, two sessions. Whichever copy evaluated
LAST won the `window.Hearthrise*` handle, and `boot-hydration.js` is imported last in `main.js`, so
the 491 copies won. The suite then drove one instance while the game ran on the other:

```
R = window.HearthriseRecord     → the ?v=491 copy (evaluated last)
R.__setSkillsRecordArm(false)   → disarms the 491 copy
S.skillXpOf(...)                → skill-record.js imports record.js?v=493, still ARMED
✗ "dormant skillXpOf did not answer the local value: source:'record'"
```

That is why the failures clustered on arm seams, predictions and inventory and looked like a
state-pollution bug: **every failing test drove a `window.*` handle while production code used the
other instance.** Fixing the 14 specifiers took the in-page suite from 1063/1082 to **1082/1082**,
and also healed the blob-retire capstone guard and the save-slot guard, which were failing for the
same reason.

**In production this is worse than a failing test** — it is a player whose gold prediction is
retired on a ledger nobody reads, and a session restored into an auth module the game does not use.

**WHY BOTH EXISTING GATES MISSED IT.** `bump-version.sh <new>` rewrote only `?v=<old>` (492→493) and
then verified only that no `?v=<old>` was left. A specifier merged in from a branch cut at build 491
matched *neither*, so it passed the bump's own verification silently. `--check` **would** have
caught it (it compares against the CURRENT number) — but it was a separate command nobody ran, and
`node tests/run-smoke.mjs`, the gate everyone *does* run, never asserted the invariant at all. Two
gates, one blind, and the blind one was the one in the loop.

**FIXED, three ways** (commit on `main`):
1. The 14 specifiers normalised to 493.
2. `bump-version.sh` — new step 3b NORMALISES every quoted versioned specifier to the new build
   instead of only rewriting `$old`; the post-bump verification now calls the SAME `check_invariant`
   function `--check` does, so the two can never disagree again; and `./bump-version.sh <same-number>`
   no longer early-exits with "nothing to do" — that refusal meant the one command that repairs a
   post-merge tree declined to run on exactly the tree that needs it.
3. `tests/cache-buster-guard.mjs` + a preflight in `tests/run-smoke.mjs` — runs FIRST, before the
   browser, ~200 ms, and asserts the thing the shell check cannot: **no module is reachable at two
   versions.** Verified to fail: injecting `predict.js?v=491` into `src/net/record.js` exits 1 in
   under a second naming `src/net/record.js:115` and the remedy.

**THE RULE TO CARRY.** After ANY merge or cherry-pick into a release tree, run
`bash bump-version.sh --check` (or just the suite now). A branch cut at build N and integrated at
build N+2 carries stale specifiers *by construction* — this will happen again, and the merge is
where it is born. The `?v=` is not cosmetic and a mixed tree is not "slightly stale", it is a
**split-brain runtime**.

### 2026-08-29 — Systems Engineer — **The in-page smoke suite is AT its 120s budget on this hardware. Runs will "time out" for reasons that have nothing to do with the diff.**

Measured, both trees, same machine, same probe (boot the page, `await window.__smokeTest()`, time it):

| tree | tests | in-page duration |
|------|-------|------------------|
| `main` (b491) | 1071 | **126.5 s** |
| `fix/boot-hydration-loud` | 1074 | **118.6 s** |

`SUITE_TIMEOUT_MS` defaults to **120 s** (`tests/run-smoke.mjs`). So `main` itself is over budget here,
and a run's verdict is decided by how busy the machine is rather than by the code. I lost roughly an
hour treating `Harness failure: suite timed out` as a regression in my own change before measuring
it; the same run passed at `HR_SUITE_TIMEOUT_MS=300000` with **1074/1074, 0 failed, 0 runtime
errors**.

**Two things follow.** (1) `Harness failure: suite timed out` is not evidence about a diff — measure
before you chase it, and `HR_SUITE_TIMEOUT_MS` is the knob. (2) This needs an owner: either the
budget rises, or the suite gets per-test timings so the expensive ones are visible (`summary.results`
carries no duration today, which is why the probe above had to time the whole thing). CLAUDE.md's
"the suite runs on a quiet machine" rule is doing more load-bearing work than it looks — with a ~1%
margin it is the difference between green and red, and three concurrent runs put the machine at
2.2 GB free.

### 2026-08-29 — Systems Engineer — **The boot-hydration chain had TWO un-timed, single-flight-latched fetches. A browser `fetch` has no default timeout, and `if (inFlight) return inFlight` turns one stalled socket into a dead session.**

Found while root-causing the live "36 seconds ready on a factory-default character" P1
(branch `fix/boot-hydration-loud`).

`src/net/record.js requestRecord` and `src/net/character.js ensureCharacter` both did:

```js
if (inFlight) return inFlight;
inFlight = (async () => { const res = await fetch(url, init); ... })();
try { return await inFlight; } finally { inFlight = null; }
```

Two compounding faults, and **every other value-bearing intent module already avoided both**
(activity.js 15s, eat.js 15s, enchant.js 15s, equip.js 15s, gold.js 15s, build-watch.js 8s — all
with an AbortController; record.js and character.js had zero):

1. **No timeout.** A socket opened while the network stack is still coming up (Chrome cold start
   after a reboot) or orphaned by a tab freeze stays pending for the life of the page.
2. **The latch is released by the CALLER'S FRAME.** `finally { inFlight = null }` runs when *this
   invocation* resumes — which never happens if the promise never settles. So every later caller is
   handed the corpse. Release from the promise's own settlement instead, guarded on identity:
   `const mine = inFlight; const release = () => { if (inFlight === mine) inFlight = null; };
   mine.then(release, release);`

**Why it was invisible:** legacy.js chains the record read off `ensureThenAccrue().then(fn)` — a
ONE-ARGUMENT `.then`, so a wedged ensure deletes every hr_load the session would ever make, silently.
And a hand-typed `HearthriseAccrual.requestAccrual()` still works, because accrue.js has its own
latch — which is exactly what made the live diagnosis look impossible ("the transport works, so why
didn't the boot load?").

**Check any module with this shape.** The pattern `if (inFlight) return inFlight` + a bare `await
fetch` is a permanent per-session wedge, not a transient failure, and no test that mocks a
*responding* transport can see it. B492-1 drives a socket that only ever settles on abort.

### 2026-08-29 — Systems Engineer — **The blob-retire capstone left the FRESH-G FACTORY LITERAL in a live G under an armed record, and it is what the player is shown when the boot read fails.**

`loadLocal()` returns at its first statement under `isBlobRetired()`, so it never reaches the
`forgetServerOfRecord(G)` belt fourteen lines further down. The strip only ever removed moved fields
from the SAVE BLOB — and under the capstone there is no blob, so nobody noticed the third source:
the `let G = {…}` literal itself (`gold:500`, `skills:{attack:0,…,hitpoints:1154}`,
`equipment:{weapon:'bronze_sword'}`).

It is invisible while the server answers (applyRecord overwrites it within a second) and becomes the
character the moment it does not. **A SECOND WRITER PUTS IT BACK, and gating that one is NOT safe yet**: measured on a
patched boot, `migrate()` (legacy.js — a 0/100/500/1500ms timer AND every `getActiveCombatStyle()`
call) re-creates `G.skills = {ranged: 0}` a tenth of a second later. It is an ungated client write of
a server-of-record field. **I gated it, measured it, and reverted it**: gating leaves `G.skills`
genuinely ABSENT for the whole pre-hydration window, and raw readers that index it without a guard —
`src/ftue.js:183` (boot path) and legacy.js's `gainedXp` (`Object.keys(G.skills)`) — throw. A boot
crash is strictly worse than a level-1 map that the b492 veil never lets a player see.
**Order of operations, so nobody does it backwards:** (1) sweep every raw `G.skills[...]` read onto
src/net/skill-record.js, the way gold got balance.js; (2) THEN gate the write. The full rationale is
in a block comment at the call site.

**The general lesson: an early return past a cleanup belt is a hole the belt cannot see, a
`X = X || {}` on a moved field is a writer, and you cannot delete a default until every reader
tolerates its absence.** Grep for all three when arming a record field.

**Ambient-state footgun for the whole team:** several guards silently depended on the fresh-G
factory literal being in G at boot (`G.skills[s] = …` with no precondition, a `catch (e) {}` around
the seeding). When the literal went away they did not fail loudly — they measured an EMPTY game and
kept passing. `tests/run-smoke.mjs` landscapeGuard and `tests/visual-qa.mjs` MID_GAME now state their
preconditions and the landscape guard has a vacuity check. If you seed a save in a guard, seed it
from nothing and assert you seeded it.

### 2026-08-29 · Art Director (session-tally strip, live b491) · THE FIGHT SCREEN RENDERS IN ONE INK VALUE — EVERY SECONDARY AND HINT ROLE ON IT IS DEAD, KILLED BY ONE `!important` BLANKET

**AFFECTED SYSTEMS:** `src/styles/theme-cozy.css` (the blanket, ~line 2857), `src/styles/combat-screens.css`
(the victim), and by the same mechanism `#panel-character`, `#panel-inventory`, `#panel-shop`,
`#panel-market`, `#panel-bounty`, `#panel-skills`, `#panel-dungeons`, `#panel-stable`,
`#panel-farming`, `#panel-house`, `#panel-social` — eleven more screens on the same rule.

**THE MEASUREMENT.** Booted the real client and read the computed colour of every ink role on the
live fight screen. `.fs-metrics`, `.fs-metrics b`, `.fs-metrics s`, `.fs-lv`, `.fs-tile em`,
`.fs-tile b`, `.fs-weak`, `.arena-name` and `.fsm-head` **all return `rgb(236,225,204)`** — a single
value, `--ink`. The sheet authors three roles (`--ink` / `--ink-2` / `--ink-3`) on that screen and
the browser paints one. Every `color:` declaration in `combat-screens.css` shallower than
`#panel-combat .arena-vs …` has been decorative for as long as the blanket has existed.

**THE MECHANISM, worth internalising because it will bite the next component too:**
`body[data-theme="hearthlight"] #panel-combat *:not(.shops-tabs,…,.hr-room *) { color: var(--ink) !important }`
is **(1 id, 2 classes, 1 element)** — `body`(0,0,1) + `[data-theme]`(0,1,0) + `#panel-combat`(1,0,0)
+ `:not(…)`(0,1,0), where `:not()` takes the highest specificity among its arguments. A component
rule like `#panel-combat .fs-metrics` is (1,1,0) and *plain*, so it loses twice over. **To state a
colour role inside one of those twelve panels you need BOTH `!important` AND ≥ (1,3,0).**

**WHY IT MATTERED HERE.** The b487 handoff filed `.fs-sess-best`/`.fs-sess-foes` as "no dedicated
CSS → render identical to body text". They were not missing CSS. They were being overpainted — and
so was the strip they were supposed to be quieter than, which is why the two readouts at the foot
of the fight screen were literally indistinguishable. **A "missing style" report on any of these
twelve panels should be checked against the blanket before anyone writes a new rule**, or the new
rule will be dead on arrival too.

**REQUIRED ACTION (not taken here — out of scope, needs its own visual gate).** The correct fix is
to take `#panel-combat` **off** that list, exactly the way `#panel-profile` left it (there is a
b222 note beside the blanket naming this as the exit criterion: *a screen leaves the list when it
stops needing it*). Combat is now largely token-authored, so it is the strongest candidate. That
change repaints the whole screen and must be gated, so b492 reclaimed **only** the two readout
strips (`#panel-combat .arena-vs .fs-metrics …`, `!important`, documented as §3.10 in
combat-screens.css with a "do not copy this outward" note). **Owner: Art Director. Cost: one
screen-wide visual gate, no logic.**

---

### 2026-08-29 · Art Director (session-tally strip, live b491) · AN IMPLICIT GRID ROW IS AN UNNAMED ROW, AND AN UNNAMED ROW IS ONE CLASS ATTRIBUTE AWAY FROM BEING SOMEBODY ELSE'S

**AFFECTED SYSTEMS:** `src/styles/combat-screens.css` (the fight stage grid), any future row added to it.

The fight stage declared `grid-template-rows: auto ×8` and then placed two further children on rows
9 and 10 by hand. `#fs-session` is `class="fs-metrics fs-session"` — it borrows the metrics strip's
type idiom on purpose — so it ALSO inherited `#panel-combat .fs-metrics { grid-row: 9 }` and **the
two readouts were assigned the same cell.** They printed character-over-character ("S6s:XPvo:KP/h2-
kHbrfirrGift" in Tyler's live capture) and at 922x423 the tally wrapped to two lines and printed
through the strip above it. Nothing threw, nothing 404'd, and no automated check could see it: the
whole defect is two individually-correct rules meeting on an unnamed row.

**REQUIRED ACTION:** when you add a row to a grid whose children are placed BY CLASS, declare it in
`grid-template-rows` and name it in a comment. A shared class is not the bug — silently sharing a
cell with it is. `COMBAT-UI-23` in `smoke-test.js` now asserts the two strips sit on different rows
**and** that their boxes do not intersect (a grid-row check alone would pass a layout that overlaps
for some other reason), plus that the tally holds its one-line bound.

---

### 2026-08-31 - QA Engineer (bounty-board hunt, live b486) - THE BOARD WAS SELLING CONTRACTS THE GAME COULD NOT PAY, AND THE ONE IT COULD PAY DIDN'T SHOW UP

**HOW IT WAS FOUND.** Tyler: *"there is still a bug with the bounty board."* No detail. Drove the
real board headless (own static server + `__HR_TEST_HARNESS__`) through every interaction a player
has: view, accept, reroll free + paid, kill toward target, turn in, buy from the shop, day
rollover, boot with a save mid-contract. **Six defects. None of them was the thing the last two
bounty commits (b484/b485) fixed.**

**1. P1 - A PROOF/WEAPON/STREAK CONTRACT COULD BE ACCEPTED, FILLED, AND THEN HAD NOWHERE TO LAND.**
`supabase/migrations/2026-08-23-bounty.sql` wires accept/claim for `cull` ONLY and refuses the rest
(`type_not_server_verifiable`), on the stated assumption that the others *"keep their existing
client behaviour"*. **That sentence stopped being true the day gold armed.** Their client behaviour
is `finalizeBounty()`, whose credit is `if (clientMayWriteRecordField('gold'))` - permanently false
since b421/b454. Measured on the real board: **26/26 on the notice, `completed` still 0, no gold,
no Marks, no XP, and NO TOAST**, and the board rail hides "New notices" while a bounty is active, so
one unpayable contract locked the entire board. Exit price: a Marks-charging Abandon.
**Reach: from Bounty-Hunter level 5 the board's MIDDLE SLOT is proof EVERY TIME** (the generator's
`secondType` is `proof` whenever it is unlocked). BH 5 is ~9 tier-1 turn-ins. So essentially every
player past their first session had a permanently bricked slot.

**THE CLASS, not the bug.** This is the b411 bare-return again - the same idiom the b461 sweep
deleted from the milestone, rank, quest and modal-goal claims after Tyler found every Claim button
was a silent no-op. It survived here because it lives in a *turn-in* rather than a *claim*.
**Grep `!clientMayWriteRecordField(` for a bare `return` before assuming this was the last one.**

**2. P1 - bug_reports #46 "completed 1 task but I got 0 marks", REPRODUCED, and the RPC is innocent.**
`hr_claim_bounty` succeeds and credits `player_state`. But gold and marks are SERVER-OF-RECORD, so
`finalizeBounty`'s local credit is a no-op, and **nothing asked for the balance the server had just
written**. Measured: 100 Marks -> `hr_claim_bounty ok, +5` -> **100 Marks, zero `hr_load` requests**,
toast reading "+5 Marks". `buyTrait` had solved exactly this (`requestRecord`, *"the cheapest honest
refresh there is"*); the largest Marks credit in the game never got the line. Second half: the
client-only 10% bonus toast announced Marks the server has no bonus roll for - two toasts, one
turn-in, both naming a number the balance never showed.

**3. `MARKS_RECORD_ARM_ENABLED` HAS SAID `// DORMANT` NEXT TO `= true` FOR 32 BUILDS.** b454 flipped
the value and left the comment, and on 2026-08-31 that stale comment produced a live misdiagnosis
(the 0-marks bug was triaged on the premise that "marks are client-authored today"; they are not -
measured `clientMayWriteRecordField('marks') === false` on a b486 boot). Comment corrected.
**Check the other arm flags for the same drift.**

**4. P2 - THE BOARD HAD NO DAY.** `freeRerolls` / `rerollsToday` were seeded once and reset by
nothing; `boardGeneratedAt` was written and never read; the shop's "+1 Free Reroll/day"
(`extraRerolls`) was read by nothing. So: **one free reroll per ACCOUNT lifetime**, and the client's
`5 + N*5` price ratcheted forever - while `hr_bounty_spend` derives the same price from **today's**
ledger, which does reset. The client therefore drifts permanently ABOVE the server and starts
refusing rerolls the player can afford.

**5. P1 - THE BOUNTY SHOP'S OWN FIVE ROWS WERE A DEAD SURFACE.** With 500 Marks on the board, all
five rendered an ENABLED, primary-styled **Buy** and all five answered *"That upgrade is unavailable
right now"* - `spendMarks` fails closed because `BOUNTY_SHOP` has no server spend verb
(`hr_bounty_spend` knows only `reroll` and `abandon`). The refusal is correct; **rendering the
control as live was the bug.** Live since b454.

**6. P3 - `spendMarks('reroll_token')` charged, then called `rerollBountyBoard(true)` - a function
that took no arguments** - so a purchased reroll ALSO burned the free one (or charged the escalating
Marks price a second time); and it debited before checking the function existed. (The b465 handoff
flagged half of this; the double-charge half was not seen.)

**AFFECTED SYSTEMS.** `src/core/bounty.js`, `src/legacy.js` (ensureBountyState / finalizeBounty /
completeBounty / rerollBountyBoard / spendMarks / renderBountyTab), `src/net/record.js` (comment),
`supabase/migrations/2026-08-23-bounty.sql` (read-only - the root of #1).

**REQUIRED ACTION.**
- 1,2,4,5,6 fixed on `worktree-agent-aebc5bfea551b3078`; tests `BOUNTY-PAY-1/2/3`, `BOUNTY-MARKS-1`,
  `BOUNTY-REROLL-1/2`, `BOUNTY-SHOP-1`, each mutation-proven to fail without its fix.
- **SYSTEMS + DESIGNER:** three of the four bounty types are now gated OFF by
  `BOUNTY_TURN_IN` in `src/core/bounty.js` because nothing can settle them. Restoring them is a
  server verb, not a client change. One word in that table brings each back. See HANDOFFS.
- **SYSTEMS:** `BOUNTY_SHOP` needs a `hr_bounty_spend` sibling (or a generic marks spend) before its
  five rows can be sold again; two of them (`goldBoost`, `cosmeticCloak`) are read by nothing even
  if bought.

---

### 2026-08-23 - Art Director (emoji-as-icon sweep) - A REPO GREP CANNOT SEE THIS PROBLEM, WHICH IS WHY IT SURVIVED FOUR PURGES

**DISCOVERY.** `grep` over `src/**` reports ~1,800 pictographs and always will: they live in DATA
rows no renderer reads any more (`ITEMS[].icon`, `MONSTERS[].icon`), inside COMMENTS that explain
why an emoji was removed, and in CHANGELOG prose that is allowed to keep them. A grep cannot tell
the violation from its own fix note, so every previous pass measured a number that could not reach
zero and stopped somewhere arbitrary. **The only measurable surface is the rendered DOM.** Booting
the real client and walking visible text nodes across 20 screens x 2 viewports gave the true figure:
**10 distinct STRUCTURAL sites** — an emoji that is the ENTIRE content of its element, i.e. the
element is an icon slot. Not the ~64 the live audit estimated, and not the 1,800 a grep reports.

**THE SECOND HALF, which nobody had counted.** Emoji is not the only thing that reads as generated.
A live boot showed **49 unmapped item ids collapsing onto the SAME `uiChest` glyph**, so the bottom
four rows of a full inventory were one chest repeated. `itemGlyphKey` had 10 patterns; it has 26
now, every one derived from that list of 49 rather than guessed, and the chest count is **2**.

**THE THIRD THING, and it is the nastiest.** `stripChromeEmoji()` in `src/features/icon-set.js`
DELETES pictographs out of a fixed selector list at runtime. Where the atlas had no glyph to draw,
that left a HOLE: Runecrafting and Stonemason rendered an EMPTY medallion in the skills rail and on
the Character sheet, and the mobile activity strip (`.ams-btn`) and combat sub-tabs (`.cmt-btn`)
drew labels with nothing above them. **Stripping is not fixing** — a de-emoji pass with no glyph to
put back ships blanks. Both skills now have hand-authored glyphs (`src/data/glyphs-extra.js`) and
both strips draw atlas keys.

**AFFECTED SYSTEMS.** `icon-set.js` (the strip list), `itemGlyphKey`/`itemFallbackIcon` (the b217
backstop), and every renderer that ended in `|| x.icon`: legacy.js, market.js, item-ux.js,
dungeons.js, dungeon-scavenger.js, collection-log.js, recipe-book.js, combat-render.js,
combat-screens.js, bestiary.js, achievements.js, active-effects.js, levelup-celebration.js,
lifetime-stats.js, profile-launchpad.js, homestead.js, renown.js, workers.js, companions.js,
activities-grid.js, the two mobile tab strips, inv-context-menu.js.

**REQUIRED ACTION.** Measure this in the DOM, never by grep. The guard
`art: ZERO emoji-as-icon in the rendered DOM of the main screens` in `smoke-test.js` is pinned at
**0** and is mutation-proven. When you add a data row, give it a **`glyph`** (an atlas key), never
an **`icon`** (a character) — seven data tables were converted this pass for exactly that reason
(`DAILY_GOAL_POOL`, `WEEKLY_GOAL_POOL`, `ACHIEVEMENTS`, `HOUSE_THEMES`, `BUFFS_DEF`, homestead
`TIERS`, and the dungeon + scavenger configs).

**A REAL BUG FOUND WHILE LOOKING.** `confirmIAP()` printed `p.icon` at 54px — and no `IAP_CATALOG`
row has ever carried an `icon` field (they carry `glyph`). Every purchase-confirmation modal in the
game has been showing the literal word **"undefined"** above the product title. Fixed.

**A SECOND ONE, same class as b371's F20.** The Quests modal reward line printed raw ids:
"5x small_bones". Routed through a name resolver with a titleiser fallback.

---
### 2026-08-23 - Game Designer (b465 voice pass) - THE COPY DEFECTS ARE A CLASS, NOT A LIST, AND THE CLASS IS "A SURFACE THAT SAYS SOMETHING THE ENGINE DOES NOT DO"

**DISCOVERY.** Tyler is holding the Reddit post because the game "reads as AI slop". Playing it as a
new account, the writing problems all reduce to ONE failure, in four costumes:

1. **Filler** — a sentence that occupies the space where information should be. Every quest row
   printed "Complete this objective to claim your reward." Three rows, one non-sentence, three
   times. It is in our own store screenshots.
2. **A promise the flag says no to** — Events honestly said the muster is "coming in Open Beta 1"
   while the TOPBAR ticked "Rally in 8:01:35" beside it, and the combat rail offered a lit "Join ▸"
   to a gated clan raid, and Social said "Find a clan" when there are none. `CLAN_LAUNCHED` gated
   the CARDS in b385; nobody gated the surfaces that point AT the cards.
3. **A promise the DATA says no to** — `gold_500` advertised "5x small_bones" for a reward that pays
   zero gold and two item ids that exist nowhere in the game.
4. **Our vocabulary leaking** — "req Lv 50 prayer", "No reroll function found", "running on old
   schema", "Product not found", "Need at least 3 chars", "Claim failed (reward_unavailable)".

**THE GENERAL LESSON, and it is the reusable one:** *every one of these is invisible to the smoke
suite, because the suite reads STATE and these bugs are entirely in the WORDS.* A guard that asserts
a countdown is correct cannot notice that the countdown should not be on screen at all. That is why
`VOICE-1/1b/1c/2/2b/3` assert on **rendered text** and on **derivation** (mutate the data, the copy
must follow) rather than on values.

**AFFECTED SYSTEMS.** Quests modal · muster topbar pill · combat destination rail · Social signpost ·
clan chat empty state · companion shop rows · hero-slot rail · renown ladder · collection log ·
IAP / save-migration / account-gate toasts.

**REQUIRED ACTION.** Two standing rules for everyone, both cheap to honour:
- **A gate is one flag, and EVERY surface behind it must agree with it.** When you gate a feature,
  grep the flag and fix the pointers too — the pill, the rail card, the signpost, the chat empty
  state. A card that says "coming soon" next to a topbar that counts down is worse than either
  alone, because now the game contradicts itself in one screenshot.
- **A price, a name or a reward may never be a literal if the data exists.** `companionSourceLabel`
  already did this right; the four companion shop rows next to it did not.

**ALSO FOUND (not copy, raised in HANDOFFS):** `spendMarks('reroll_token')` deducts the Marks before
the branch that can fail; `reward.item` (singular) is read by no claim path in the game and was
silently dropped by every payout; `xp:{combat:…}` on three goals pays into a skill id that does not
exist.


### 2026-08-23 - Art Director (paper-doll rebuild) - EQUIPMENT WAS DRAWN TWICE, DIFFERENTLY, AND NEITHER DRAWING WAS A PAPER-DOLL

**DISCOVERY.** Tyler: *"this player doll layout makes no fucking sense. in what game have you seen
it work like this?"* He was looking at the FIGHT SCREEN rail, not the Character doll — his
description (Weapon/Offhand/Ammo, Necklace/Helmet/Body, Pants/Cape/Gloves, Boots/Ring 1/Ring 2)
is `MANAGE_SLOTS` in `src/features/combat-screens.js` auto-flowing in ARRAY ORDER into a
3-column grid. The other doll (`buildTibiaDoll`) was a separate 4x4 TABLE. **Same component name in
everyone's head, two different arrangements, so a slot sat in a different place depending on which
screen you opened.** Anyone told to "fix the doll" will open `src/render/equipment-doll.js` and fix
only half of it — that is what the brief I was handed did.

**A SECOND, QUIETER TRAP IN THE SAME PLACE.** `legacy.css` carried a full block of
`.td-doll .td-helmet{grid-column:2;grid-row:1}` positions describing a 3x6 arrangement. It had been
**dead since b216** — the renderer sets inline `style.gridColumn`, which beats it — so the sheet
read like the source of truth for a layout it had no effect on. Deleted. Positions now come from
ONE table, `src/render/doll-layout.js` (`window.HearthriseDollLayout`), read by both renderers and
applied inline.

**AFFECTED SYSTEMS.** Character > Equipment, Inventory > Equip, the Fight screen loadout rail,
`legacy.css` / `theme-cozy.css` / `art-direction.css` / `combat-screens.css` (all four authored a
piece of this one grid — the b369 lesson, still true).

**REQUIRED ACTION (others).**
- **Adding a gear slot to `EQUIP_SLOTS` now requires a cell in `doll-layout.js`.** An unplaced slot
  is APPENDED and auto-flows — silent, and the exact defect above. The `DOLL-LAYOUT` guard fails on
  a homeless slot, so you will be told, but know it before you add one.
- **No stylesheet may declare the doll's `grid-template-rows`.** The row COUNT is a property of the
  slot set (the Fight rail omits belt + earrings and draws 5 rows where Character draws 6); the
  renderer sets it inline from the same `place()` call that positions the slots. An `!important`
  row count in a sheet silently wins over that — `art-direction.css` had one.

**STANDING, NOT FIXED (Asset Director / iconography):** the empty-slot line glyphs in
`slotGlyphSVG` (legacy.js:14178) are now much more prominent — they are the whole cell. Two read
badly at size: **`ammo` is a bare diagonal arrow that reads as a UI resize handle**, and **`cape` is
a rectangle with a centre line**. The restored slot captions carry the meaning for now, but on the
landscape phone the captions are hidden and the glyph is all there is.

**ALSO STANDING:** `cozy-light` remains an unreachable theme whose surviving scoped rules can never
match (`theme-picker.readSaved()` returns `'hearthlight'` unconditionally). Forcing
`body[data-theme="cozy-light"]` renders the whole app black-on-black. Any task that says "verify in
cozy AND Hearthlight" is asking for a state no player can reach — the useful check is that a new
rule is theme-NEUTRAL (identical computed geometry under both attributes), which is what I verified.

---
### 2026-08-23 - Game Designer (b432 Runecrafting coherence) - THREE silent DUPLICATE-AUTHORING defects, one false dead end, and a "how do I get this" line that quoted the hardest recipe

Tyler: *"it doesn't look like you ever fixed runecrafting to make more sense."* He was right, and the
root cause was not a bug in any one file. It was **four correct decisions that never met each other**,
plus a family of defects underneath them that only shows up when you play the skill from an empty bag.

**1 · THE SAME CONTENT AUTHORED TWICE, THREE TIMES OVER.** This repo's signature failure is a second
copy nobody knows about, and Runecrafting had three at once:
  * `rune_of_ember` / `rune_of_frost` / `rune_of_poison` (library2-items.js, dormant) were a second
    authoring of `ember_rune` / `frost_rune` / `poison_rune`, which Elements v1 had already shipped as
    LIVE craftables. Retired; their painted art was renamed onto the live ids.
  * `STONECRAFT_DESC` in `src/data/stonecraft.js` — 24 hand-written flavour lines with **NO IMPORTER**.
    `item-descriptions.js` composes ITEM_DESC from WAVE3/SLOT/LIB2 and never from stonecraft.js, and
    LIB2_DESC carried a line for all 24 of the same ids. Every word was shadowed from the day it was
    written. **I found it by measuring, not by reading**: I rewrote the seven staff-rune lines, then
    asked the live page for `itemDesc('air_rune')` and got the OLD line back.
  * `STONECRAFT_ITEMS` and `library2-items.js` both declare `dressed_block`, `granite_block`,
    `basalt_block`, `fine_rune_blank` and `ashlar` with **DIFFERENT `v` values** (22/20, 85/120,
    230/300, 28/24, 1500/1200). Stonecraft currently wins the merge. NOT fixed here — flagged below.

**2 · "HOW DO I GET THIS?" ANSWERED "IT MAY HAVE BEEN REMOVED" FOR EVERY CRAFTABLE IN THE GAME.**
`showAcquisitionTip` (legacy.js) knew about shops, crops, gathering nodes and mob drops and **nothing
about the ~150 artisan recipes**. Measured on the live page: Stone Block, Normal Plank and Ember Rune
all returned *"No known sources · This item may be quest-locked or removed."* Not merely unhelpful —
FALSE, and it tells a player who could act right now to stop looking. Fixed (data-driven, so a new
recipe describes itself); guarded by the new `b432` acquisition test.

**3 · THE SOURCE LINE QUOTED THE HARDEST RECIPE, ALWAYS.** `item-index.js` assigned
`S(r.output).craft` with a bare `=`, so the LAST producer won — and `ARTISAN_RECIPES` is sorted by
`req` ASCENDING, which makes the winner the highest gate every time. A Blank Rune reported
*"Crafted · Stonemason Lv 22"* when `cut_rune_blanks` makes one at Lv 4. Affects every item with two
recipes (blanks, planks, bars). Lowest req now wins.

**4 · A GUARD THAT HAD STOPPED ASSERTING WHAT IT SAID.** `b357`'s "one stat curve" test ended on a
ROW COUNT across the three ammo ladders, with the message *"a shorter ladder is a style with no top
end"*. Row count only stood for that while all three ladders were shaped identically; deleting a
dormant duplicate no player could obtain "shortened magic's ladder", which is not a thing that
happened. Rewritten as a TIER SET comparison plus an explicit 1-7 no-gaps assertion — strictly
stronger on the axis it names (it now fails a ladder missing tier 4 even at ten rows).

**5 · `PENDING_SYSTEMS.elements` was `live: false` and had been wrong for a while.** Its note read
*"no combat term reads it yet"*; `src/core/combat.js:244` calls `elementMultFor` inside
`weaknessInfo`. Nine dormant items were resting their reachability exemption on a false premise.
Flipped live; the six that are genuinely still blocked now name `elemental_variants`, which is what
actually blocks them.

**AFFECTED SYSTEMS:** Runecrafting / Crafting recipe ownership · ARTISAN_CATEGORIES · item-art
manifest · item-index source lines · the acquisition overlay · SEED_SHOP (now the Supplies counter)
· the generated shop + item catalogues.

**REQUIRED ACTION (not mine, or not now):**
  * **Systems** — the duplicate `v` values above are a live drift generator. One of the two tables
    should stop declaring those five items.
  * **Systems** — `hr-accrue` needs a redeploy (src/data changed) and
    `2026-08-11-catalogue.generated.sql` needs applying. NOTE the deployed payload was ALREADY out of
    sync with main before this branch (deployed `5e8115e9…`, clean main packs `833ecaeb…`).
  * **Art Director** — `poison_rune` has no painted art and falls back to a **treasure-chest** glyph
    on the Runecrafting bench, beside two correct runes. Screenshot in the b432 report.
  * **Art Director / UI** — the landscape-phone skill quick-strip (WOOD·MINE·FISH·FARM·COOK·CRAFT·
    SMITH·PRAYER·MAGIC) omits **Runecrafting and Stonemason**, two shipped skills. Reachable via the
    Activities list, but not from the strip that exists to make skills reachable.

### 2026-08-23 - QA Engineer (b456 test-debt burn-down) - FOUR live defects the b454/b455 cutover left behind, all found by modernising the suite to the armed model

Filed together because they share one shape: **a protection or a flag that did not follow the thing
it protects when authority moved.** Each is reproduced, each has a red guard pinning it, and none is
silenced. Full repro detail is in the test comments named below.

**P1 · The cooking settlement arm is HALF-FLIPPED — cooking XP is server-owned and never paid.**
`src/data/item-authority.js:91 COOKING_SETTLEMENT_ARM_ENABLED = true` while its coupled twin
`src/core/artisan-sim.js:547` is still `false`. Both files' own headers say the three legs (plus
`record.js ROOMS_RECORD_ARM_ENABLED`, which IS true) flip together. b454 flipped two of three.
MEASURED in this build: `classifySkill('cooking') === 'accrued'`, `serverAccruedSkill('cooking') === true`,
`benchPayable('cooking') === false` (blocked on `noBurn`, because `serverOwnedBonusKeys()` is empty).
So cooking is enrolled as server-settled — the absolute envelope ASSIGNS its xp, including downward —
while the settlement engine (the same artisan-sim.js `tools/pack-edge.mjs` vendors into the Edge
Function) refuses to pay the bench. Cooking xp cannot advance and every settle re-asserts it down;
this is the live "cooking XP resets on reload" report returning. The Home "banking offline" row also
now tells the player cooking banks away time, which it does not.
AFFECTED: `src/core/artisan-sim.js`, `src/data/item-authority.js`, `src/data/skill-authority.js`,
`src/features/home-dashboard.js` (copy only).  RED GUARDS: `B431-4`, `B431-5`, `B385-CLIENTSKILL`,
`OFFLINE-CLARITY 2`.  ACTION → **Systems Engineer**: flip `artisan-sim.js:547` to `true` and redeploy
the Edge Function (it vendors that file). Do not "fix" it by relaxing the guards.

**P1 · A hero slot cannot be bought at all under the retired blob.**
`src/multi-character.js unlockSlot()` earns its atomicity by PROVING the write: it calls `saveLocal()`
and reads `hearthbound-save-v2` back, requiring both the gem debit and `heroSlotsUnlocked` to be in the
blob before granting. b455 retires that blob (saveLocal returns before writing; loadLocal removes any
leftover), so the readback is `null`, `durable` is false, and **every** purchase rolls back.
MEASURED: `unlockSlot(1)` → `{ok:false, reason:"Couldn't save your purchase, so nothing was charged."}`,
gems untouched, slot not granted. Nothing is charged, so it is a hard block rather than a loss — but a
200/400/1500-gem premium purchase is dead. It also blinds two CI guards: `saveSlotGuard` and
`slotSwitchGuard` build their multi-character fixtures through the real `unlockSlot` and now correctly
report vacuity ("the harness never reached character 3").
ACTION → **Systems Engineer**: move the durability proof to a store that still exists (a server
slot-purchase verb, or the durable profile / `client_state` record). Do NOT delete the proof — it is
what stopped the b371 gem dupe (entitlement outliving the payment).  RED GUARD: `SLOT-BUY-1`.

**P1 · The capstone's save write bypasses the auth breaker AND the gateway retry.**
Under `BLOB_RETIRED`, `sync.js snapshotIfDue` takes the `isBlobRetired()` branch and PUTs through
`hr_put_client_state` (`src/net/client-state.js putClientState`) — a bare `fetch`. It does not go
through `fetchWithAuthRetry`, so the one periodic save the game still makes lost, in one step:
(1) b371's single jittered retry on 502/503/504 (measured: a 503 costs the save outright, one attempt);
(2) b331's auth accounting — a 401 is not counted as server evidence, the dead-token latch never
closes, and `onAuthExpired` never fires, which is the infinite-retry loop that guard exists to prevent;
(3) the clock-skew lesson a 200-carrying-an-"expired"-token teaches.
Reads still go through the wrapper, so a poll may still teach the gate — the WRITE path's own hardening
is simply gone.  ACTION → **Systems Engineer**: route `putClientState` through the same auth/retry
wrapper (or give it equivalent accounting).  RED GUARDS: `b371: a write killed in flight is retried
ONCE` (part 4), `authResilienceGuard` (the ARMED leg).

**P3 · Settings still advertises a 30-second sync cadence the game stopped using.**
b371 derived the cadence in the auth card (`src/settings-page.js` ~546, `syncing every ' + everySec + 's'`)
but left an un-derived twin six lines below: `cloudMeta = 'Auto-syncing every 30s — waiting for first
round-trip.'` (~595). That branch is taken whenever a live session has no `G.cloudSyncedAt` yet — i.e.
every player's first minute. The real cadence is 60s.  ACTION → derive it from the same
`syncCfg.snapshotIntervalMs` the line above already reads.  RED GUARD: `b371: 503 writes + 200 reads
must NOT claim "cloud save active"`.

**Also filed (not a defect, a standing debt):** `renderCombat` loses its error boundary
non-deterministically — three wrap-by-reassignment sites (`src/features/combat-screens.js` ~1483,
`src/legacy.js` ~9836 and ~10167) reassign it at module-init without carrying `__hrWrapped` through, and
which of them lands relative to the boundary's `wrapAll()` is module load order. MEASURED: 4/4 fresh
boots showed it wrapped; 3/8 full suite runs on the same build showed it stripped. It is pinned as
RACY in `b334` with its reason (the same treatment `renderProfile` already has) rather than left as a
coin-flip red. The real fix is the standing `wrapShowTab` debt — stop hooking by reassignment;
`showTab` already paid it via the tap registry.

**A harness lesson worth keeping.** `applyRecord` replaces `G._record` WHOLESALE. Mixing
`stampBalanceLikeLoad` with `stampRecordLikeLoad` in one test silently drops the fields the other one
supplied — measured as a Kitchen rung vanishing mid-test and a "Build" button appearing where the test
expected "Upgrade". Use ONE stamper per test, and stamp BEFORE the action you are measuring (a stamp
carrying a fresh `accrued_to` legitimately retires the display predictions you just made).

### 2026-08-17 - Art Director (b374) - The Home hearth banner now shares the login's painted plate; the flat-vector SVG scene is retired from Home (still exported)

**Discovery / change.** The Home dashboard's hearth band (`.hd-hearth`, built in
`src/features/home-dashboard.js`) drew a flat-vector SVG silhouette landscape
(`window.HearthriseBackdrop.homesteadScene(tier)` in `src/features/backdrop.js`). Beside the painted
account-gate/login (`assets/brand/hearthrise-splash.jpg`, wired in `src/net/account-gate.js`) it read
as "two games". The band now paints the SAME splash plate via `.hd-hearth::before`, with a
legibility-aware two-gradient scrim (`--scene-scrim-*` tokens + transparent only) darkening the
left flank (identity), right flank (XP/Kills/Harvest ledger) and floor, leaving the centre-top open
for the painting. Name / eyebrow / rank-online subline / ledger verified fully legible at 1440x900
AND 922x423 (compact 56px strip).

**Affected systems.** `src/features/home-dashboard.js` (band CSS + scene injection removed);
regression guard `b374` in `src/features/smoke-test.js`. `backdrop.js` UNTOUCHED — `homesteadScene()`
stays exported (a future per-tier painted plate can reuse its stage logic).

**Required action / known limitation.** The band LOST homestead-tier progression (the old SVG grew
camp→cottage→manor→castle; the painted plate is fixed). The tier is still spoken by the eyebrow text
("Wanderer's Camp" → "Hearthrise Castle"). Restoring visual tier progression = a set of 4-6 painted
tier plates (ART request, briefed to Asset Director in HANDOFFS). Medium/nice-to-have, not blocking.

### 2026-08-17 - Game Designer (b373) - The FTUE's worst moment was not a missing feature: it was three correct systems each staying silent

**Discovery.** The b372 audit's biggest FTUE gap ("first death is silent and punishing") decomposed
into three things, and only one of them was a bug:
1. `resolveDeath` **already full-heals**. The 2/10 respawn came from `src/net/accrue.js` overwriting
   the heal - a module boundary, not a combat rule. See CONFLICTS.md.
2. Death **already costs nothing but the run** - no item loss, no gold loss. The game had simply
   never said so, so a new player's default RPG assumption ("I was robbed") went uncorrected.
3. The player was **carrying the answer** (8 shrimp) and the word "Eat" appeared nowhere on screen
   at the moment it mattered.
**The lesson worth keeping:** when a moment feels punishing, check whether the rules are already
generous and merely mute. Two of the three fixes here were statements, not mechanics.

**Practical notes for whoever touches this next.**
- `G.playerHp` is `NO_SYNC` **and** written by the accrual envelope. If a health bug is reported,
  suspect the envelope before the sim.
- `refreshActiveMeta()` in `src/multi-character.js` used to copy `G.playerName` into the active
  slot's record on **every save tick**. Since `identity.js adopt()` sets `G.playerName` to the
  account's server-claimed name, every hero an account played silently renamed itself to the account
  - which is why the audit saw a list of identical "Tyler" rows. A per-tick mirror between two
  scopes is a scope leak on a timer; it will not show up in a diff review of either file alone.
- `hearthrise:profile` (slot metadata: names, levels, lastSeen) is **device-local and never
  uploaded**. Anything stored there is a promise you cannot keep on the player's second device.
  This is why per-hero nicknames were refused rather than faked.
- Auto-Eat ownership is `G.traits.auto_eat` (a Bounty Marks purchase); the eligibility rule for what
  counts as a healing provision is `src/core/auto-eat.js isAutoEatable`. Reuse both - the death
  sheet names the food the game would actually have eaten, not the first row of the bag.
- `window.prompt()` had survived in `home-dashboard.js` long after b371 killed `window.confirm()`
  for the character switch. When you retire a class of native dialog, grep for the whole class.


### 2026-08-17 · Art Director (b371) · TWO of the audit's UI bugs were one UI SCRAPING ANOTHER UI, and neither is findable in a diff

**DISCOVERY.** The quest badge and the toast column failed for the same species of
reason: a consumer that depends on a producer's *rendered output* rather than its state.

1. **`src/quests-topbar-button.js` derived the badge count with `/(\d+)\s*active/`
   run over the TEXT of `#global-quests-strip`.** The strip said "QUESTS · 3 active"
   when that was written. `renderStrip()` has emitted PILLS for many builds; the word
   "active" appears nowhere in it. So the regex matched nothing and the badge returned
   the literal **0 for every player in every state** — the audit saw a 0 next to a
   claimable reward. Nothing failed, nothing logged, and no diff to the quest strip
   could ever show that it had broken a consumer. Fixed by publishing
   `window.questBadgeState()` from the quests module, computed with the same
   `isComplete`/`isClaimed` the Claim button enforces with.

2. **`.notif`'s entrance animated from `translateX(110%)` with `animation-fill-mode:
   both`.** Measured live at 1745x950 with the renderer stalled: both toasts sat at
   left **1771 in a 1745px viewport — 406px off the right edge, held there** with
   their text cut at the window edge. That is F21's "toasts clip off the right
   viewport edge", all six examples, and the same audit session recorded 30s+ renderer
   stalls (F17). **An entrance transform whose from-state is outside the element's own
   footprint is a correctness bug, not a motion choice** — it is only invisible while
   frames keep arriving. Now 14px + opacity.

**AFFECTED SYSTEMS.** Any UI reading another UI's DOM text; any entrance animation
using a percentage translate.

**REQUIRED ACTION.** If tempted to scrape a rendered string, publish state instead.
If authoring an entrance, keep the from-state inside the element's box — the
`b371 (F21)` guard in `smoke-test.js` scans the CSSOM for the keyframe.

### 2026-08-17 · Art Director (b371) · `showTab('home')` leaves the app with NO active panel (blank screen). Home is `panel-profile`.

**DISCOVERY.** `showTab()` with an unknown key deactivates every `.panel` and activates
nothing — verified: `.panel.active` is `null` afterwards while `#panel-profile` still
holds its 87 KB of rendered dashboard. No UI passes `'home'` today (the sidebar passes
`'profile'`), so this is not live-reachable, but it means **a future nav typo is a blank
screen rather than a no-op**, and it cost me one misread screenshot.
**REQUIRED ACTION (Systems Engineer):** make `showTab` a no-op on an unknown key.

### 2026-08-17 · Art Director (b371) · A theme blanket's `:not(.iap-card)` excluded the card but not its CHILDREN

**DISCOVERY.** `theme-cozy.css`'s hearthlight blanket
`#panel-shop [class*="iap"]:not(.iap-card) { background: var(--bg-2) !important }`
matched `.iap-icon`, `.iap-foot` and `.iap-price`, so **every product card on the
real-money screen wore a 230x42px opaque brown slab behind its icon.** Nobody chose
that; it is a wildcard attribute selector meeting a component whose own styling lives
in a different sheet. The audit read the result as "generic monochrome line icons".
**REQUIRED ACTION.** When a blanket excludes a component, exclude `:not(.x):not(.x *)`.
There are ~20 more `[class*="…"]` blankets in that file with the same shape.

### 2026-08-17 · Art Director (b371) · The landscape-phone breakpoint was giving the store the PORTRAIT layout

**DISCOVERY.** `legacy.css`'s `@media (max-width:900px), (max-height:540px) and
(max-width:1024px)` forced `.iap-grid{grid-template-columns:1fr}`. A 922x423 landscape
phone satisfies the SECOND clause, so it got **one 794px-wide product card filling the
whole screen** — nine full-screen scrolls to see the store. CLAUDE.md's mobile ruling is
explicit that a wide landscape phone gets the SCALED-DESKTOP layout. **That breakpoint
is shared by many rules; any `1fr` inside it should be re-read with a landscape phone in
mind, because the clause that catches portrait phones is only the first one.**

### 2026-08-17 · Art Director (b369) · FIVE stylesheets were each authoring one piece of the paper-doll's grid, and the two that disagreed produced a live overlap on two surfaces

**DISCOVERY.** `.td-doll` is one component with five mounts and, until b369, five
authors of its geometry: `legacy.css` (three 110px columns for a doll placed in
FOUR — stale since b216), `legacy.css` again in a mobile block (three columns at
130px), `legacy.css` a third time at `.invc-equip-col .td-doll`
(`repeat(3,1fr)` columns + `repeat(6,minmax(64px,90px))` rows + `width:100%`),
`art-direction.css` (fluid columns against a FIXED 84px row), and
`theme-cozy.css` (square slots via `aspect-ratio:1/1; height:auto`).

**A fixed row track cannot describe a square cell whose width is fluid.** The
moment the host is wider than the row is tall, every slot grows out of its own
row and paints over the row beneath it. Measured on the shipped build at
922x423 by widening the host: 340px → 0 overlapping pairs; 440px → 10; 700px →
10 (170px cells in an 84px row); 860px → 16 (210px cells). That is Tyler's
report — "the weapon sprite is floating ~200px tall over the Cape cell". The
inventory Equip pane was not latent at all: 152px cells and **19 overlapping
pairs at 922x423, 9 on a 1440px desktop, in the shipped build**.

**AFFECTED SYSTEMS.** Character → Equipment, Inventory → Equip, the Combat
loadout column; `src/styles/{legacy,art-direction,theme-cozy}.css`.

**REQUIRED ACTION / RULE.** Geometry for `.td-doll` now lives in exactly one
place: `--td-cell` in `legacy.css`, columns capped at it, rows `auto` so a row
can never disagree with the cell in it. **No other sheet may declare a track on
`.td-doll`.** Themes retint; mounts add chrome; only the base rule sizes.

**TWO SECOND-ORDER LESSONS.**
1. *A default belongs at the same specificity as its overrides.* Parking
   `--td-cell: 84px` on `body[data-theme] .td-doll` silently beat the plain
   `.td-doll` the mobile-landscape media query uses, so a themed page kept the
   desktop cell on a phone. Same family as the b361 base-rule trap.
2. *The existing 922x423 landscape guard (b327) renders `#panel-inventory`
   markup only.* The paper-doll also lives on Character → Equipment, and no
   guard had ever rendered that panel at a short viewport — the component was
   covered on the surface nobody reported and uncovered on the one Tyler
   photographed. **A guard keyed to a PANEL cannot protect a COMPONENT that has
   more than one mount.** b369's guard mounts the same doll twice on purpose.

---

### 2026-08-17 · Art Director (b369) · The equip rollback repainted three surfaces and there were four

`restoreEquipSnapshot` in `legacy.js` put `G.equipment` back on a server refusal
and repainted `renderInventory` / `renderLoadout` / `_renderInvFancy`. The b366
Fight-screen management rail is a FOURTH surface that draws worn gear — and it
is the one on screen when you equip from a fight, so the refusal a player is
most likely to see was the one the rollback could not correct: Tyler saw his
sword worn in the rail and sitting in his bag at the same time. There is now one
`repaintEquipSurfaces()` list (published as `window.__repaintEquipSurfaces`),
which also covers the Character → Equipment doll. **Anything new that paints
`G.equipment` must be added to that list, not to a fourth call site.**
### 2026-08-17 (bg pack) · Art Director · **The Fight stage has no wide open area for a backdrop — it has three vertical slots; and `cozy-light` is unreachable, so every `body[data-theme="cozy-light"]` rule in the codebase is dead**

**DISCOVERY 1 — the backdrop brief in `combat-screen-rework.md` §5 is wrong about WHERE the hole is,
and I only know that because I photographed the screen instead of reading the spec.** §5 says put the
detail in the OUTER THIRDS and keep the CENTRE quiet. Measured on the rendered client at 1440x900:
`.combat-arena` spans x 432–1430, the player plate sits at 587–756 and the foe plate at 1019–1361,
and every row below the portraits (names, HP bars, swing bars, six stat tiles, four style buttons) is
opaque type across the FULL width. **The painted plate is visible through three vertical slots about
155, 263 and 69 px wide, in the top half only.** At 922x423 it is a single full-width band of ~85 px
in a 291 px arena (29%). So the composition law is TOP THIRD + REPEATS ACROSS THE WIDTH + dark quiet
lower half — a single painted focal object lands behind a hero plate and is never seen.
**AFFECTED:** `docs/design/combat-screen-rework.md` §5, COMBAT-UI-17, any future backdrop wave.
**REQUIRED ACTION:** none pending — the corrected law is written into
`docs/design/background-session-pack.txt` §2 with the measurements behind it.

**DISCOVERY 2 — `cozy-light` cannot be reached, so a whole class of rules is inert.**
`src/theme-picker.js`: `THEMES` has cozy-light COMMENTED OUT, `readSaved()` returns `'hearthlight'`
unconditionally, and `applyTheme('cozy-light')` REMOVES the data-theme attribute rather than setting
it. Therefore `body[data-theme="cozy-light"]` can never match anything. `combat-screens.css` carries
a block of them (the b362 "the light theme gets a light stage" fix, with a long comment explaining
why it matters) plus a cozy-light token set in `board-and-shop.css`. Harmless today, but it means
**a cozy-light verification that SETS the attribute is testing a state no player can be in** — and
it also means new work should simply author under `body[data-theme]`, which always matches.
**AFFECTED:** `src/styles/combat-screens.css`, `board-and-shop.css`, `theme-cozy.css`, and the
"verify both themes" step in every visual gate.
**REQUIRED ACTION (Systems/Art, low priority):** decide — delete the dead rules, or make the theme
real. Do not add more of them meanwhile.

**DISCOVERY 3 — three stylesheets independently paint `dungeon.jpg` onto `.combat-arena` with
`!important`, and their scrims stack.** `audit-overrides.css:560` (`center/cover` + 2 gradients),
`art-direction.css:2039` (`center bottom/cover` + 2 more gradients, whose own comment says the stack
"could not be seen at all"), `theme-cozy.css:4528`. Plus `legacy.css:3054`'s `::after` and
`combat-screens.css`'s `.fs-scrim`. Five darkening layers over one photograph. Any backdrop wiring
that ADDS a sixth rather than deleting the first four reproduces the exact bug art-direction.css is
already apologising for.
**AFFECTED:** `.combat-arena` in four sheets. **REQUIRED ACTION:** the COMBAT-UI-17 wiring pass must
delete, not layer — written up as a guard in the pack's §4.6.

**DISCOVERY 4 — `src/features/combat-screens.js:97` renders a raw emoji as monster art**
(`return \`<span class="${cls} is-emoji">${(m && m.icon) || '👾'}</span>\``) whenever a monster has
neither painted art nor an atlas glyph. 104 of 111 are wired so it is rarely reached, but it is a
live emoji-as-art path in the file that owns the two densest combat surfaces.
**AFFECTED:** War Table cards, Fight stage, ribbon. **REQUIRED ACTION (Art Director, next combat
pass):** replace the tail with a gilt atlas glyph; the 7 unwired monsters are the reproduction.

---

### 2026-08-16 (b368) · Art Director · **`setupArenaVs()` in legacy.js is a SECOND AUTHOR of the Fight stage, and it wins the race on every resume-into-a-running-fight**

**DISCOVERY 1 — one root cause behind three separate player reports.** legacy.js's `setupArenaVs()`
builds a pre-b365 `.arena-vs` into `#panel-combat .combat-arena` from a 200ms interval. On a COLD LOAD
WITH `G.activeMonster` SET it runs before `setupCombatScreens()`, and `buildStage()` bailed on any
`.arena-vs` at all — so the whole b365/b366 Fight screen (levels, swing bars, forecast tiles, style
picker, action bar, metrics strip) was replaced by the legacy stage **for the rest of the session**.
Downstream, `refreshArenaVs()` parks inline `display:none` on that stage whenever no fight is live,
and the CSS that un-hides it in preview is scoped `.arena-vs.fs-stage` — which is why clicking a foe
then produced a completely EMPTY stage showing only backdrop art. Fixed in combat-screens.js (class
test + replace + re-assert per render); guarded by COMBAT-UI-19c, whose mutation also takes
COMBAT-UI-13 and COMBAT-UI-21 down — that trio IS the blast radius players were photographing.
**AFFECTED:** `src/legacy.js` (setupArenaVs / refreshArenaVs), `src/features/combat-screens.js`.
**REQUIRED ACTION (Systems Engineer):** two modules author the same DOM region and only one knows it.
Every future change there races. Retire `setupArenaVs`'s builder, or give it the same `.fs-stage`
awareness, so the ownership is stated rather than won.

**DISCOVERY 2 — a probe that starts the thing it measures can never see a boot-order bug.** b366
measured the swing bar in four contexts and reported 20 distinct animation frames in 20. All true,
and all blind to this: every one of those probes STARTED a fight and then looked. The defect only
exists when the fight was already running before the module booted. **Any harness for a module that
wraps or races the engine must include a state-restored-from-save path, not only a
gesture-from-clean path.**

**DISCOVERY 3 — `src/net/accrue.js` does NOT persist the accrual halt.** No localStorage, no snapshot
field. What persisted in the field report was the SHEET: `hideAccrualHaltedSheet` had exactly one
caller, the player's own button, so a halted sheet outlived the outage for as long as the document did
(days, on a phone). Fixed: a recovered server takes its own sheet down, and `verifyHaltedState()`
re-checks a carried-over halt with one silent forced request on the foreground edge before the player
is told anything. A halt earned in-session still announces on the third failure, unchanged.
**AFFECTED:** `src/net/accrue.js`. **REQUIRED ACTION:** none outstanding; guarded by HALT-BOOT-1.

**NON-DISCOVERY, recorded so nobody re-chases it:** an empty equipment set does NOT break the Fight
preview. `G.equipment = {}` renders every row at 1440×900 and 922×423 with zero console errors. The
only real defect in that state was the swing row printing the damage CLASS ("Neutral · 2.40s")
instead of "Unarmed", because a `|| 'Unarmed'` fallback sat behind a always-truthy label lookup.

### 2026-08-16 (b366 fight-screen density) · Art Director · **The layout defect that every MEASUREMENT said was fine, and only a screenshot found — plus two live emoji sites**

**DISCOVERY 1 — a mid-fight-only overflow that computed style could not see.** The combat style
selector's four buttons overflowed their 300px stage column by ~1000px in the LIVE state and printed
across the VS divider over the foe's weakness line. Every probe I ran said the container was exactly
300px, because the CONTAINER was: it is the CHILDREN that escape, and only once the live labels grow
("Accurate ATTACK · 2.35s"). Something upstream wins `flex-wrap` in the live state. Fixed by asserting
wrap and giving each button a real basis. **The lesson is the one the release visual gate is made of:
a measurement of the element you suspect is not a measurement of the screen.** I only found it because
I read a capture I had already declared clean, and only proved it by printing the buttons' own rects
rather than the block's.

**DISCOVERY 2 — the War Table shipped four emoji AS ART in b365.** Target, castle, shield and globe
pictographs at 26px in the destination cards, plus a star kicker and a crossed-swords fallback — the
one thing this project's art direction forbids outright. They came in with the b365 destination row and
passed review because no guard can see a pictograph in a template literal. Now baked-atlas glyphs via
`HR.icon`.

**DISCOVERY 3 — the COMBAT LOG still renders emoji, and it is the last big site.** Shield-miss,
sword-hit, box-drop, coin-loot, blood, whiff and sparkle-RARE glyphs — engine-authored strings in
legacy's `renderCombat`, visible on the densest screen in the game. Out of scope for a render-layer
pass (it is a vocabulary change across many call sites) and left untouched deliberately. **This is the
highest-value emoji cleanup left in the game.**

**AFFECTED SYSTEMS.** `src/features/combat-screens.js`, `src/styles/combat-screens.css`, the combat log
in `src/legacy.js`.

**REQUIRED ACTION.** Someone owns DISCOVERY 3 — it is a small, well-defined legacy pass with a real
visual payoff. And when any agent verifies a layout: print the rects of the CHILDREN, not the box.

---

### 2026-08-16 (b361 brand session) · Coordinator · **Some Recraft DOWNLOADS carry a visible "AI GENERATED" watermark pill — the monster batch must be checked before shipping**

**DISCOVERY.** The 10 player-avatar source PNGs Tyler downloaded from Recraft each carried a visible **"AI GENERATED" pill in the bottom-right corner** (confirmed on `assets/avatars/a-young-woman-knight-…png`). The prefab-avatar agent removed it (clone-from-above, feathered seam) before downscaling, and the shipped webps are clean. **BUT it is inconsistent:** the monster JPGs in `~/Downloads` (e.g. `drake-…jpg`) are watermark-FREE. So watermarking depends on HOW the asset left Recraft — the quick "download" button stamps it on the credit tier; the **Export dialog with "Add visible AI label" toggled OFF** does not (that is how the brand shield/wordmark/splash were exported, and they are clean).

**AFFECTED SYSTEMS.** Any pipeline ingesting Recraft downloads: the **Hearthfire monster-portrait intake** (the ~80-image batch a parallel session is processing), future theme-icons (#27), any avatar re-rolls.

**REQUIRED ACTION.** The monster-intake owner MUST visually check each portrait for the bottom-right "AI GENERATED" pill and strip it (or have Tyler re-export via the Export dialog with the AI-label toggle OFF) BEFORE downscaling — a stamped pill baked into a downscale is unrecoverable. Do not assume the batch is clean because one sample was. Going forward: prefer Recraft **Export (AI label OFF)** over the quick download button.

**FOLLOW-UP SPOT-CHECK (Coordinator, same day).** Ran a full corner-crop contact-sheet pass over the *shipped* repo art (`hearthfire/monsters` 74, `hearthfire/items` 216):
- **Monsters: ALL 74 CLEAN.** No pill on any.
- **Items: 28 CARRY THE PILL** (out of 216). The shipped icons are only ~128 px and trimmed-to-content, so an automated luminance detector is NOT reliable at that size (it missed all 28 and false-flagged 4 bright-metal corners — `big_bones`, `colossus_plate`, `dawnbound_amulet`, `warlords_torc`, all verified clean). The list below is from a zoomed **visual** pass; the fixer should re-verify each after fixing.
- **28 dirty items:** `abyssal_greaves, basalt_block, brute_plate, death_steel, deep_rune_blank, dragon_scale, fox_companion, gold_ore, granite, granite_block, heartwood_cape, iron_bar, lexarch_seal, mithril_bar, mithril_whetstone, razor_claw, riftmaw_husk, slime_gel, steel_bar, troll_hide, void_chitin, voidmaw_scepter, warband_bulwark, warboss_standard, warden_girdle, willow_plank, wyrmgilt_mantle, yew_plank`.
- **RECOMMENDED FIX: re-export those 28 from Recraft with the AI-label toggle OFF**, then re-run the item trim/resize pipeline. Clone-painting a 128 px icon corner risks damaging real art (the pill often overlaps the item), so re-export beats de-watermarking here. **These must not ship as-is.** Contact sheets: `scratchpad/z_items_{1..4}.png`.

**RESOLUTION (Coordinator, same day) — 26 of 28 re-exported clean; 2 still owed.** Bulk-selected all 99 objects in the Recraft **items** project (`e32ea37d-48df-49f6-b27e-8f6b045d939b`), confirmed the **"Add visible AI label" toggle was ON** (root cause), turned it OFF, and re-exported → clean 1024² PNGs. Matched to shipped ids by filename; disambiguated the 9 items that had two generations against the shipped icon. **Caught one trap:** `death_steel` shipped from a follow-up-prompt render (`this-should-have-a-skull-etched-on-it…`), NOT the `----death-steel----` generation — the skull variant is the correct source (verified visually). All 26 corners re-verified watermark-free.
  - **DELIVERED:** 26 clean, id-named 1024² sources in **`assets/_wm-fixed-item-sources/`** (gitignored). **ACTION for the item-pipeline owner:** run the normal trim/resize on these 26 and replace the watermarked icons in `hearthfire/items/`.
  - **STILL OWED (2):** `dragon_scale` and `riftmaw_husk` are **NOT in the items project** — they were generated elsewhere. Tyler needs to locate their source project and re-export (AI-label OFF), or point the Coordinator at it. Until then those two stay watermarked.

---

### 2026-08-16 (b362) · Art Director · **A SHIPPED id is never re-reviewed, so five wrong icons have been live since b358 — and the way I found them was by using the shipped set as a CONTROL for a judgment call**

**DISCOVERY 1 — five wired icons depict the wrong object, and they are wired, not withheld.**
`assets/icons-bundle/hearthfire/items/`: **`oak_plank`, `duskwood_plank` and `runewood_plank` are
round SHIELDS with bosses and rim studs. `bronze_bar` is a hammer resting on an anvil. `copper_bar`
is a polished SPHERE.** They render that way in the Recipe Book right now — visible in
`assets/art-pilot/_screenshots/wave2/06b-recipe-book.png`, where "Bronze Bar" and "Oak Plank" appear
as ingredient chips wearing a hammer and a shield. Every one passed b358/b361 review.

**AFFECTED SYSTEMS:** `src/data/item-art.js` `SHIPPED`, the icon bundle, every crafting/recipe/
inventory surface. **REQUIRED ACTION:** re-shoot these five (Asset Director); until then they are the
top of the worklist. Deliberately NOT unwired in b362 — unwiring swaps wrong art for a fallback glyph
and needs its own verified pass, and mixing that into a wiring pass would hide it.

**DISCOVERY 2, and this is the transferable one — the method, not the finding.** I did not go looking
for these. I was deciding whether two marginal new planks (`willow_plank`, `yew_plank` — chunky, more
timber-block than board) were good enough, and I built a contact sheet of the ALREADY-SHIPPED planks
and bars to calibrate the bar. The control answered a different question than the one I asked it.
**b360 established base-rate-against-the-shipped-control as the way to diagnose a failing class; this
is the same instrument turned around — the control is also an audit, for free, every time you draw
one.** The general rule: **a judgment call about new work is the cheapest moment to re-examine the
old work, because you are already looking at both at the same size.** A review that only ever looks
at the delta can never find a defect that shipped.

**DISCOVERY 3 — `assets/items/` is 51 MB of 1024 px source raws tracked at the DEPLOY ROOT.**
Committed in b361 alongside the wave. `CLAUDE.md` says `assets/icons-bundle/` is the only icon folder
shipped; this one is not covered by that rule and is not gitignored, so it uploads. For scale, the
entire hearthfire bundle is 23 MB. **REQUIRED ACTION:** Coordinator / Asset Director — move under
`assets/art-pilot/` (already gitignored) or add an ignore. Not moved unilaterally here: it is Tyler's
own source drop and relocating tracked files is an integration decision, not an art one.
## 2026-08-18 · QA · P0 LIVE ITEM DUPLICATION ON EQUIP · accrue.js envelope merge / equip flow · FIXED in lane

Reported by a T6 player: "every time I am using the corresponding weapon type it gets duplicated when
I equip it." Weapons are tradeable on the server market, so this is economy-severity — one dupe per
equip round trip. Severity P0. Fixed by QA (merge-site, `src/net/accrue.js`); no design/art impact.

**Model, proved from the migrations rather than assumed.** Both sides hold gear DISJOINTLY from the
bag: server-side `hr_apply`'s `equip` op is a transfer (2026-08-11-apply-engine.sql §EQUIPMENT debits
`player_inventory`, inserts `player_equipment`) and `hr_create_character` explicitly asserts no
starting item is in both; client-side `equipItem`/`equipToSlot`/`applyLoadout` all `removeItem(id,1)`
and write `G.equipment[slot]`. **But nothing tells the server about a client equip — there is no
equip verb anywhere in `src/net/*`.** So the server's inventory row is a stale view that still counts
the worn copy, the client correctly counts zero, and b359's per-key MAX hands the stale figure back
into the bag beside the copy in the slot.

**Fix (minimal; b359 max-merge intact).** `applyEnvelopeState` subtracts, from a NAMED key's server
figure, only the copies equipped locally that the envelope does NOT also show equipped
(`unaccountedEquipped`, counted by item id, never by slot name). It can only lower the server figure,
so the worst case is under-crediting a bag copy — which the next settle heals; a dupe never does.
Regression `B362-DUPE-1` (4 blocks incl. no-double-deduction and two rings of one id);
mutation-proved red on revert.

**Sweep of the same class.** Market listing is SAFE — `market_list` deletes from `player_inventory`
server-side (2026-08-17-market-v2.sql:838). The food slot is a POINTER, not a transfer (food stays in
the bag until eaten). `G.tools` is vestigial (never debited). Seed planting, crafting, burying and
vendor sales are CONSUMPTION, not transfers — they fall under b359's already-documented and accepted
under-deduction (double-spend) risk, not the dupe class. Loadout apply routes through the same
`G.equipment` transfer and is covered by the merge-site fix.

**REQUIRED ACTION (Systems Engineer, not done here):** the real end state is an `equip` INTENT so the
server learns about equips; this deduction retires with it, exactly as b359's max retires when live
drops become server-authored.

**Recoverability.** Existing dupes are identifiable only in principle: `player_ledger` records
server-side grants and market moves, so an inventory count exceeding (ledger grants − ledger spends)
for a gear item is a dupe candidate. But the extra copy only ever existed in the client snapshot and
equips are unjournalled entirely, so no count can be attributed to a specific equip event. No cleanup
action taken; the beta wipe at cutover subsumes it.

---

### 2026-08-16 (b361) · Art Director · **An AI image model draws a garment correctly only if you tell it the garment is EMPTY — and a test control keyed to a hardcoded id list has a shelf life**

**DISCOVERY 1 — the state, not the words.** Describing clothing as an *object at rest* ("an empty
hooded cloak hanging flat with no one wearing it" / "a pair of empty leggings laid out flat side by
side, no wearer") took the cloak/cape/mantle/robe/sash/leggings classes from a **73% failure rate to
15 of 17 correct**. b360 had already measured that anatomy words ("shoulders", "hem") were *not* the
cause and correctly threw away a fix built on them. Both are true: **the fault was a state that was
absent, never a word that was present.** Generalised rule, now in `art-direction-picker.md` §0.10d:
**name what the object uniquely HAS, or the state it is uniquely IN — never name what it must not be.**
Naming the artefact to ban it has now failed three separate times in this programme.

**DISCOVERY 2 — some subjects are a model limit and no prose reaches them.** Ten generations across
three wrapper cuts could not make Recraft v3 draw a plain slender pole in a square frame: it returns a
short fat baton and ignores an explicit 8:1 aspect ratio *while obeying it for arrows in the same run*.
Naming a canonical noun made it worse — `oak_staff` came back as a **signpost with the word
"Quarterstaff" rendered as text on it**. Know when to stop; the remaining lever is an API field.

**DISCOVERY 3 — a passing test can be a rotting test.** The b358 guard's control filtered ids by the
hardcoded suffixes `_helm|_platebody|_sword` to prove the generated gear mapper still runs. Wiring
`dawn_platebody` covered the last one, and the control went **vacuous**. It failed loudly here only by
luck of ordering. **AFFECTED:** any guard whose control is a hardcoded id list over a growing dataset.
**REQUIRED ACTION:** derive a control from live state, not from a literal. And note the second trap
found while fixing it — `mapGeneratedGear` opens with `if (LOCAL_ITEM_ICON[id]) return`, so it is
idempotent by short-circuit and a clear-and-repaint mutation on it can never pass.
### 2026-08-16 · Art Director · **A flat studio key does not need a paid matte — it needs a flood fill**

**DISCOVERY.** The 73-portrait monster wave arrived as flattened Recraft WEB-UI JPEGs and was routed to
the vendor's paid `removeBackground` endpoint. It did not need it. I measured the backdrop first
(`tools/art-bg-probe.mjs`): **82 of 83 files key on a flat near-white**, the 83rd is a baked
transparency CHECKERBOARD whose two greys the same code path picks up automatically, and exactly one
alternate has a genuinely painted sky. A learned matte buys nothing against a known uniform key — and
this repo already documents what the paid one actually delivers (`tools/art-batch-process.mjs`
header): a **~3%-translucent subject interior**, a canvas-wide speckle that defeats the bbox crop, and
a soft-alpha backdrop band. Every one of those is a defect the local pipeline then has to undo.
**Cost: $0.00 instead of ~$0.83, and a better matte.**

**THE THREE THINGS THAT MAKE A LOCAL MATTE CORRECT** (all three earned by looking at the output, not by
reasoning): (1) **flood fill from the border, never a global "white is transparent" test** — this wave
contains a frost giant's beard, a mountain ram's fleece, a banshee's smoke and a mammoth's ivory, and
a global threshold punches holes through all of them; (2) **the key is MEASURED off the border ring**,
which is why the checkerboard file needed no special case; (3) **colour decontamination on the soft
edge** — skip it and every dark subject ships a white halo that is invisible on a light review surface
and glaring on hearthlight.

**THE PART THAT ONLY SHOWED UP ON A MAGENTA CONTACT SHEET.** Border connectivity cannot reach a key
region **enclosed by the subject** — the white between a mammoth's trunk and tusks, inside a wyvern's
furled wing, between a brood spider's legs, under a wasp's abdomen. Those shipped as blown-out white
blobs and were **completely invisible on a dark review tile**. The discriminator is not "is it white"
(most white here is paint) but **"is it FLAT"**: composited backdrop has a luminance standard
deviation near zero over a large area; nothing a hand painted does. `std < 2.5 over >= 1200 px` fixed
all four and left every painted white intact.

**AFFECTED SYSTEMS.** Any future art delivery that arrives flattened; `tools/art-wave-matte.mjs`;
`tools/art-bg-probe.mjs`; the art budget.

**REQUIRED ACTION.** Before funding background removal on a delivery, run `art-bg-probe.mjs` on it.
If `flat%` is high and the mode is a uniform light neutral, use `art-wave-matte.mjs` and spend nothing.
Reserve the paid endpoint for genuinely painted backdrops — which in this wave was **one file out of
83**, and that one is unshippable for other reasons anyway.

---

### 2026-08-16 · Art Director · **The item-detail popup rendered a raw emoji at 48px — the largest item render in the game**

**DISCOVERY.** Tyler reported the item popup "still shows the OLD icon". It was not a stale map:
`openInvDetail()` in `legacy.js` interpolated **`it.icon` — the emoji out of the ITEMS data table** —
straight into hand-rolled HTML, at `font-size:48px`. So the single biggest item render in Hearthrise
was a system pictograph, on a project whose first non-negotiable is "no emoji as art anywhere". Three
more were in the same card (`🪙` in the value stat and both Sell buttons) and a `✕` close mark.

**WHY IT SURVIVED b217.** The b217 no-emoji backstop works by making the *renderers* incapable of
drawing an emoji (`itemArt()` / `itemImg()` → `_itemPath` → gilt-glyph fallback). This site called
neither, so it was outside the backstop's reach **and** outside `__applyHearthfireItemIcons()`'s. A
hand-rolled HTML string is how an emoji gets back onto the screen.

**AFFECTED SYSTEMS.** `openInvDetail()`; `.inv-detail-icon` styling; the no-emoji invariant.

**REQUIRED ACTION.** When adding any surface that shows an item, call `itemArt(id, px)` — never
`it.icon`. Also note `.hr-item-art` has **no size rule anywhere in the sheets**: an unconstrained
hearthfire PNG lays out at its intrinsic 256px. Every existing call site happens to sit in a
constraining container; a new one will not.

---

### 2026-08-16 · Art Director · **A batch can pass every automated QC check and still be 21% WRONG**

**DISCOVERY.** The 512-image item batch was handed over "QC-verified: real alpha, zero hash-duplicates,
zero backdrops". All three claims are true and I re-verified all three. **107 of the 512 depict the
wrong object**, and no automatable check in this repo could have caught one of them. `yew_staff` is a
woodcutting axe. `iron_ore` is a hammer. `slime_gel` is a **pool 8-ball**. `yew_plank` is a
**chessboard**. `spellstone_diagram` is a **dartboard**. `potato`, `gold_ore`, `granite`, `troll_hide`
and `warlock_body` are **humanoid figures**, which the prompt wrapper bans outright. The failure
CLUSTERS by noun class — staffs, rods, arrows, needles, cloaks/mantles/capes and whetstones collapse
into swords, axes and hammers, and `_body`/`_pants` sometimes collapse into a round shield — which is
a generator behaviour, not random noise.

**AFFECTED SYSTEMS.** Any future funded art batch; `tools/qc-art.mjs`; the prompt sheets.

**REQUIRED ACTION.** **Budget a human review pass at RENDER SIZE for every funded batch, and treat it
as non-optional rather than as polish.** The mechanism that made 512 reviewable in one sitting is
`tools/art-contact-sheet.mjs` — 48 icons per sheet on the hearthlight surface with the id printed
under each. Eight sheets, eight looks. **Not one of these defects was visible in a file browser and
not one was invisible on a contact sheet.** This is the same lesson as the pilot's `oak_log`
duplicate, one order of magnitude larger: automated QC proves a file is well-FORMED, never that it is
CORRECT. Corollary for prompt work: naming the object is not enough for a noun the model has a strong
prior against (a "rod" becomes a hammer); those classes need their silhouette described, or a
different lane.

### 2026-08-16 · Art Director · **The item size spec is 128 px long edge — measured, not argued**

**DISCOVERY.** `item-art-prompts.md` said 128, the b357 pilot shipped 256 on a devicePixelRatio
argument, and **the pilot's argument double-counts**. The measured render ceiling is 64 CSS px (the
item-detail popup); the inventory grid is 34 px. 64 CSS px at DPR 2 is **128 device px**, so 128 px
art is exactly 1:1 there. On a DPR 3 phone items render 34–44 CSS px = 102–132 device px, so 128 is
~1:1 there too. I rendered a 128-vs-256 A/B into the real 64 px and 34 px boxes at DPR 2 and the two
rows are **indistinguishable** — while 256 costs **47 MB against 14 MB** across the batch, on an
`assets/icons-bundle/` that is 6 MB in total.

**AFFECTED SYSTEMS.** `docs/design/item-art-prompts.md` spec table; `tools/art-batch-process.mjs`;
bundle weight on mobile. Monsters are unaffected — they stay **square 256**, because a bestiary
portrait is a different render size with a different ceiling.

**REQUIRED ACTION.** The ruling and its measurements are written into the header of
`src/data/item-art.js` so the discrepancy cannot drift back. Someone should copy the number into the
prompt sheet's spec table.

### 2026-08-16 · Art Director · **The batch exports have a full-canvas alpha speckle that defeats a bbox crop**

**DISCOVERY.** `tools/art-pilot-process.mjs` auto-crops to the alpha bounding box at threshold 8. On
the full batch that crop **never fired — 501 of 512 sources returned a bbox of exactly 1024×1024.**
The exports carry a faint uniform speckle across the entire canvas (~0.1% of pixels in every one of
the 16 alpha bins; corners measured at alpha 2–32), so "is any pixel here?" always hits the frame
edge, and raising the threshold to 128 does not help because the speckle reaches that high too. Left
in, it renders as a grey haze over the whole tile on the dark surface.

**AFFECTED SYSTEMS.** Every future batch processed through the pilot tool.

**REQUIRED ACTION.** `tools/art-batch-process.mjs` replaces the bbox with a **row/column projection
with a minimum run**, and zeroes alpha ≤ 32 before cropping. Use it, not the pilot tool, for anything
larger than a handful of files. The alpha histogram is strongly bimodal (0–15 and 240–255, ~1.5% in
between), which is what makes both thresholds safe.

## 2026-08-16 · Art Director · P1 — a Recraft custom style transfers the seeds' PALETTE, not just their hand; `controls.colors` is the only override
**Affected systems:** `tools/gen-art.mjs`, `docs/design/art-direction-picker.md` §0.10c, the whole ~600-image art batch.

Three things established by execution (27 generations, $1.09), each of which was previously assumed the other way:

1. **The style-seed cap is exactly 5.** `POST /v1/styles` with 7 files → `400 invalid_request_parameter: "Number of images must be between 0 and 5"`.
2. **A custom style transfers the seed images' colour distribution, not merely their brushwork.** Seeding with true-greyscale copies of the approved pilots produced **monochrome output, 5/5** — composition and bans perfect, chroma absent. So a "palette-neutral anchor that teaches only the hand" is not a thing that can exist.
3. **`controls: {colors:[{rgb:[r,g,b]}]}` is accepted alongside a custom `style_id`** — the docs do not promise this — **and it overrides the anchor's palette.** It is the only mechanism found that makes a named colour actually appear. It works on ITEMS (object fills the frame) and fails on MONSTER busts (the palette is spent as a backdrop wash in the empty canvas around the creature).

**Required action:** never re-cut the wrapper to fix a colour or composition problem — **prompt text is not the lever, and this is now the third time that lesson has been paid for** (§0.2 blamed prompt length, §0.10b blamed the anchor, §0.10c was asked to blame seed spread). Ask which API request field is wrong first. `gen-art.mjs --colors <file.json>` is wired and refuses to run without `--style-id`.

## 2026-08-16 · QA Engineer · P2 — the b357 BANE primitive shipped with ZERO gate coverage. Mutation-proved.
**Affected systems:** `src/core/bane.js`, `src/core/combat.js` `weaknessInfo` (the hand-merged function),
`src/features/smoke-test.js`. **Fixed here** — regression test `BANE-1` added, suite 761 → 762.

Two independent mutations of the shipped code were run against the full gate:
- `weaknessInfo`'s `baneMult` hard-wired to `1` — i.e. **bane gear deleted from the game outright** →
  `761/761 passed, 0 failed`.
- `baneMultFor`'s `MAX_BANE_MULT` ceiling removed — i.e. **the fuse gone**, so a `bane:{mult:40}` row
  becomes a live 40x damage multiplier → `761/761 passed, 0 failed`.

The word `bane` appeared exactly once in the whole 761-test suite, in an unrelated comment about
`dragonsbane_key`. `MAX_COMBINED_DAMAGE_MULT` appeared zero times. So the entire class-multiplier
mechanic — and the half of the hand-merged `weaknessInfo` that carries it — was unguarded on both the
live tick and the Edge accrual (one expression, two callers).

The BEHAVIOUR itself was verified CORRECT before the test was written: 111 monsters x 5 weapon types
x 5 bane weapons produced 0 anomalies; each bane weapon hits exactly its own class and no other
(undead 14, vermin 13, dragon 8, plant 6, extra_dimensional 6 — matching the taxonomy census); a
forged `mult: 1e9` clamps to 1.40 and the weapon-weakness x bane product clamps to exactly 1.68.
This was a coverage defect, not a behaviour defect.

→ REQUIRED ACTION (general): **a hand-resolved SEMANTIC merge of two agents' rewrites of one function
is exactly where to run a mutation probe before declaring green.** "The suite is green" proved nothing
here, because the suite had never been told the mechanic existed. Any new primitive whose name does
not appear in an `assert` is untested regardless of the pass count.

## 2026-08-16 · Art Director · The ~600-image art batch is NO-GO. Three constraints nobody had measured.
**Affected systems:** `tools/gen-art.mjs`, `tools/qc-art.mjs`, `docs/design/art-direction-picker.md` §0.10b (the full ruling + evidence), both prompt sheets, the whole art batch.

**1 · Sending no style to Recraft is not "no style" — it is `realistic_image`.** `gen-art.mjs` omitted
both `style` and `style_id` when `--style-id` was absent, so the "un-anchored control" was actually a
fourth style, and it returned **photographs**: a photorealistic wolf in a snowy forest, a sword on a
teal app-store tile, a log inside a badge with a pine forest in it. **There was never a control in the
comparison.** The tool now refuses to run unless one of `--style`/`--style-id` is passed, and
`--style`/`--substyle` were added.
→ REQUIRED ACTION: never compare prompt variants across different style settings; pin the style first.

**2 · A Recraft custom style transfers PALETTE, not just hand — and 4–5 seeds over-fit badly.** The
same anchored prompt run twice gave a Hellhound (*char black, ember red*) as white-and-ice-blue then
as a black-and-tan rottweiler, and a Winter Wolf (*snow white*) as char-black-with-ember-horns then as
brown. The item anchor paints cold iron and neutral grey rock **salmon pink**, having generalised
`wheat_bread` + `cooked_shrimp` into a palette. **The anchor defeats C-METAL and the neutral-material
lock — the exact clauses it was built to reinforce.**
→ REQUIRED ACTION: rebuild both anchors with many more, palette-spread seeds before any batch.

**3 · Prompt bans do not survive Recraft v3; only the anchor holds composition.** Un-anchored and
built-in generations ignored "no backdrop, scenery, ground, frame, text" wholesale — one came back as
a **parchment infographic with callout lines and five labels of gibberish pseudo-text**. Every
*anchored* generation was correctly isolated. So the anchor is both the problem (2) and the only thing
holding the framing; it must be fixed, not removed.

**4 · The QC warm% proxy scores the BACKDROP, not the subject** — it counts warm pixels over the whole
opaque canvas, so an overcast sky scores 3% and "wins". It is documented as advisory in §0.11 check 6
and was read as authority. **Second time this program has been misled by a number nobody looked
behind (§0.2 was the first).**
→ REQUIRED ACTION: no QC number is a verdict on art until the file has been opened.

**5 · Colour type 6 ≠ has a cut-out, but corner alpha is NOT the detector.** Measured across 9 real
files: none had opaque corners. A leaked backdrop survives as a **semi-transparent 16–249 band** (up
to 83% of canvas), which `qc-art.mjs` check 1 already flags. Use that; don't write a corner check.

## 2026-08-16 · Art Director · Hearthfire art pilot: what the 13 Recraft exports actually did in-game
**Affected systems:** `applyLocalIcons()` in `src/legacy.js`, `assets/icons-bundle/`, the art-prompt specs.

**1 · `items/oak_log.png` is a byte-for-byte duplicate of `weapons/bronze_sword.png`** (both md5
`807eea02c0963e92643ba68859891b8e`). It depicts a sword. Withheld from the wiring; 12 of 13 shipped.
The generic lesson: **hash the batch before wiring it.** A duplicate across two *different category
folders* is invisible to a filename check and invisible to an alpha/size check — only a content hash
or a human eye catches it, and at 426 files a human eye will not.
→ REQUIRED ACTION: add a duplicate-hash gate to the batch QC before the full run.

**2 · The exports come back ~3% translucent, and it is not deliberate.** Every one of the 13 has its
SOLID interior sitting at alpha 240–254 (mean ≈ 247/255), not 255 — measured with a per-file alpha
histogram, not sampled. Over the hearthlight dark surface that reads as a faint wash on every icon.
The fix is one line and belongs in the pipeline, not in the prompt: lift `a >= 240` to 255 **on the
1024 source, before the downscale**, so the resample interpolates already-correct values. The true
anti-aliased edge ramp lives below 240 and must be left alone. `tools/art-pilot-process.mjs` does this.

**3 · The arena portrait is a CIRCLE, and `monster-art-prompts.md` does not say so.** The spec's
framing rule is "eyes and face inside the middle 70%", which `elk_king` satisfies — and its antlers,
which are the entire silhouette read of the character, are still clipped, because `.arena-portrait` is
a **92 px circular mask with `object-fit: cover`**. A 256 × 256 square loses its four corners there.
→ REQUIRED ACTION: amend the monster spec — the whole readable silhouette must fit the **inscribed
circle**, not the square. Horned / antlered / winged / haloed subjects are the ones this bites.

**4 · 128 px long-edge for items ignores devicePixelRatio.** The figure in `item-art-prompts.md` was
derived from the 64 px CSS box of the item-detail modal. At DPR 2 that box is 128 device px, so 128 px
art is exactly 1:1 with zero headroom; on a DPR 3 phone it is upscaled. The pilot ships **256 px
long-edge** (~120 KB/icon) to restore the intended 2×. Proposed amendment, not yet ratified.

**5 · The pipeline needs no image dependency — Playwright's chromium is enough.** `sharp`/`jimp` are
not installed and do not need to be. Canvas `drawImage` + `getImageData` does alpha stats, alpha-bbox
auto-crop, high-quality downscale and RGBA re-encode; the PNG IHDR is then re-read from disk to *prove*
dimensions and colour type 6 rather than trusting the encoder. See `tools/art-pilot-process.mjs`.

**6 · How to screenshot any screen headlessly, for any agent.** `page.addInitScript` setting
`window.__HR_TEST_HARNESS__ = true` clears the account wall; **also set
`localStorage['hearthrise:ftue:completed'] = '1'`** or the 6-step welcome tour dims every capture, and
expect the daily-reward modal on top of that. For an arena portrait, set `G.playerMaxHp`/`G.playerHp`
high first — a dead champion drops the arena back to "Choose a foe" and there is nothing to photograph.
Harness: `tools/art-pilot-shots.mjs`.
### 2026-08-17 · Game Designer · P1 · THE PER-CALL ITEM CLAMP IS A CONTENT-DESIGN CONSTANT, AND IT PINS EVERY CONSUMABLE BATCH IN THE GAME

Found while sizing Runecrafting and Stonemason (b357). `hr_apply`'s `c_max_item_delta` is **1,000,000
units of any one item per call** and the reachable offline cap is **15 h**, so the arithmetic every
future recipe author needs is:

```
units_at_the_cap = floor(54,000,000 / (recipe.ms × PACE.actionMs)) × recipe.outputQty
```

That caps production at **~40,000 units per hour of crafting, for anything**, and the guard line is
60% of the clamp. It is not a server detail — it is the single hardest constraint on consumable
design in the game, and it decides the answer to "how long does supplying a night cost?" before any
designer opens a spreadsheet. Magic burns 1,429 runes/h, so the clamp *mandates* ~21 hours of
casting supplied per hour of crafting and no more. The seven shipped `fletch_*` rows (batch 500-1000)
sit at **4.0-7.7×** the clamp and are amnestied in `AMMO_CLAMP_BASELINE`; they pay a player ~1/8 of
their night with an incident logged on every degrade attempt.

**AFFECTED:** every `outputQty` in `src/data/**`, `tests/accrual-engine.mjs` clamp guard, Fletching.
**ACTION:** size batches from the formula, not from "how many arrows feels like a stack". The full
derivation — and the design argument for why ~23 min/night is *better* than the 500-batch's ~4 min —
lives in the header of `src/data/stonecraft.js`. Do not add to the amnesty list.

---

### 2026-08-17 · Game Designer · P2 · A NEW SKILL RENDERS CORRECTLY AND LOOKS UNFINISHED — TWO ART GAPS, NEITHER MINE TO FIX

Verified in a real browser (1440×980, zero console errors) with Runecrafting 34 / Stonemason 48.
Both skills list, open, paint their tile grid and drive the lane strip natively. Two legibility gaps:

**1. NO SKILL MEDALLION (→ Art Director).** In the Activities rail every existing skill shows a gilt
medallion; Runecrafting and Stonemason show **blank space** where it should be, because
`HearthriseIconSet.medallion(id, 30)` has no entry for them and the fallback is empty rather than a
glyph. Two rows in the sixteen read as broken rather than as new.

**2. EVERY RECIPE TILE FALLS BACK TO A PLACEHOLDER (→ Asset Director).** All 11 Runecrafting tiles
draw the same **chest** glyph and all 7 whetstone tiles the same **sparkle**, because the 24 new item
ids have no entry in `LOCAL_ITEM_ICON` / `_itemPath`. A ladder whose rungs are visually identical is
a ladder the player reads as one thing — which is precisely what the tier tint (`itemTintClass`) was
introduced to solve for shared sprites, and it cannot help here because there is no sprite at all.

**AFFECTED:** `applyLocalIcons()` in `src/legacy.js`, `assets/icons-bundle/resources/`,
`HearthriseIconSet.medallion`. **ACTION:** 24 item icons (3 stone, 3 block, 3 blank, 7 rune,
7 whetstone, 1 ashlar) + 2 skill medallions. The mechanics are complete and tested; this is the
difference between shipping it and shipping it well.

---

### 2026-08-16 · Art Director · P1 · A `<span>` INSIDE A NUMERAL IS RESTYLED BY THIS CODEBASE, AND `|| 0` IS A FULL-BALANCE BUG WITH THE SIGN HIDDEN

**Three findings from the UNKNOWN-balance sweep (b356), all measured, all of which will bite the next agent.**

**1. NEVER WRAP A RENDERED NUMBER IN A NEW ELEMENT.** `src/styles/*` ship several
`… span { font-size: … }` and `… span { color: … }` readability blankets. Adding
`<span class="bal-known">1,234,567</span>` inside an existing `<b>` — purely for DOM symmetry, no
styling of its own — dropped Home's user-card gold figure from **21.5px to 14.5px** and changed its
colour in cozy-light. The blankets target the tag, so the wrapper is the thing that gets styled.
**AFFECTED:** any renderer that thinks about wrapping a value for a hook. **ACTION:** put the class
on the element that already holds the number (`paintBalance` does), or emit bare text. If you must
introduce an element, it needs `font-size: inherit` and a colour at a specificity that beats an
id-anchored `!important` — see §16 of `art-direction.css` for the measured numbers.

**2. A STATE CLASS NEEDS MORE THAN `!important` HERE — READ THE MATCHED-RULE LIST.** Two live rules
are `!important` **and** id-anchored (`body[data-theme="hearthlight"] #top-gems`,
`body[data-theme="hearthlight"] #panel-house :not(…)`). A new `.my-state { color: X !important }`
loses to both. The reliable way to find out *which* rule is winning is to walk
`document.styleSheets` and `el.matches(sel)` on the live element — guessing from source cost an hour.

**3. `(G.value || 0)` AS A BASELINE IS A FULL-VALUE BUG, NOT A ROUNDING ONE.** Three independent
copies of "record today's starting gold" used `G.gold || 0`. Once `gold` can be UNKNOWN the baseline
is recorded as **zero**, and the first server envelope's *entire balance* is then reported as
"earned today" — auto-completing the *Earn 500 gold* daily and inflating two Home surfaces.
**AFFECTED:** every watermark/delta pattern, not just gold — inventory, skill xp and hearth tokens
follow the same field onto `SERVER_OF_RECORD`. **ACTION:** a baseline you cannot measure is not
taken. Refuse and re-attempt on the next tick; do not substitute a zero.

**AND A NOTE ON CENSUSES:** the handoff's "359 unguarded `G.gold` reads" counted `smoke-test.js`,
which owns 330 of the 501 occurrences in `src/**`. The production surface was 171. Re-derive a
census before you plan against it.

### 2026-08-15 · Systems Engineer · P0 (integration) · A DERIVED SERVER LIST WIDENS SILENTLY, AND THE CLIENT HALF OF THE CONTRACT DOES NOT COME WITH IT

**Discovery:** `supabase/functions/hr-accrue/set-activity.js` defines
`SETTABLE_KINDS = ['idle', ...PAYABLE_KINDS]`. Deriving it is *good* design and its author says so
in a comment — "when gathering accrual lands, PAYABLE_KINDS grows and this grows with it, in one
edit, with no second list to remember." That is exactly what happened, and it is precisely why b348
shipped broken: the edit that taught the engine to pay gathering **also widened the client-facing
contract, in a file no client author was reading, with no diff on the client side to review.**
The client's `ACTIVITY_KINDS` stayed `['combat','idle']`, `startSkill` declared nothing, and Tyler's
first switch-on test died in minutes with `player_intents` at 0 rows and `player_state.version` at 0.

**The general lesson, which is bigger than this seam:** *derivation removes the second list, it does
not remove the second SIDE.* Any derived server-side allowlist that a client must mirror needs a
mechanical link, or the derivation actively hides the widening from review. Both halves looked
correct in isolation and both were reviewed.

**Affected systems:** the activity intent (client `src/net/activity.js`, `src/legacy.js`; server
`set-activity.js`, `accrual.js`), and every future intent that copies this shape — gold, inventory,
craft, equip. Nine more intents are planned on this pattern.

**Required action (done for this one, and the pattern to copy):** two links, because one cannot
cover both failure modes.
  1. `tests/activity-seam.mjs` (Node, in `run-smoke.mjs`) — the server's list and the client's list
     must be the SAME SET, and every settable kind must have a declaration CALL SITE. Catches
     "nobody wrote it".
  2. `B348-2/3/4` (browser) — iterate the client's list and drive a **real player gesture** for each,
     asserting the bytes on the wire. Catches "it is written and unreachable".
Mutation-proven: widening `PAYABLE_KINDS` to include `artisan` now turns the build red by name.

**Second discovery, same investigation:** `active_kind = 'idle'` on the wire is TWO different
sentences — "you stopped, and I know because you told me" and "I have never been told anything" —
and they are byte-identical. Every character that has never declared starts idle, so treating idle
as authority ends the session of every player whose save predates the seam. The client must track
which of its own declarations the server ACKNOWLEDGED (`isActivityConfirmed`) and only obey an idle
that contradicts an acknowledged pointer; an unacknowledged one is a cue to DECLARE, not to stop.
Any future intent that reconciles a client pointer to a server default has this same problem.

---

### 2026-08-15 · Systems Engineer · P0 (test integrity) · `tryRun(name, asyncFn)` IS AN ALWAYS-GREEN TEST — the sync runner cannot see an async body fail

**Discovery:** `smoke-test.js`'s `tryRun` is `try { fn(); return pass(name); } catch {...}`. Give it an
`async` function and it gets a **promise**: nothing throws synchronously, the catch is unreachable, and
`pass(name)` is returned before one assertion has executed. The test prints `✓` and is
indistinguishable from a real one. `tryRunAsync` is the awaiting runner (18 tests use it correctly).

**How it was found — and this is the transferable part.** I wrote two of these while fixing Xarn's
reports. Seven separate mutations, **including restoring the exact bug the tests were written for**,
all came back **GREEN**. Reading the tests would never have found it; only mutation did. This is the
same family as b347's lying `buffsPaused` guard and b332's "proof of the adjacent thing", moved one
layer down: not a wrong assertion, but a runner that never reaches any assertion.

**AFFECTED SYSTEMS:** every test in `src/features/smoke-test.js`; by extension every count this
project has ever reported.

**REQUIRED ACTION (DONE in b348):** `tryRun` now detects a thenable return and FAILS with
`ASYNC BODY ON A SYNC RUNNER … Register it with tryRunAsync()`. Mutation-proven: registering an async
body on `tryRun` is RED. Audited at the time of writing — only my two new tests were affected;
the other 676 registrations are clean. **If you write an async test, use `tryRunAsync`.**

### 2026-08-15 · Systems Engineer · P1 · THE GEAR LADDER HAS TWO AUTHORITIES, AND SIXTEEN RUNGS SIT OFF THE CURVE

**Discovery:** `src/data/gear-tiers.js` generates a level curve; `src/data/recipes.js` hand-authored
rows are spread FIRST and win the merge. **Five of those rows share an ID with their generated twin**
(`forge_iron_helm`, `forge_steel_helm`, `forge_iron_platebody`, `forge_steel_platebody`,
`forge_bronze_belt`), so `mergeGenerated` drops the generated recipe by id and the hand-authored `req`
replaces the curve leaving **no trace at all**. Measured across all 22 lanes: **16 rungs off the
curve, 3 lanes disordered** — plate/platebody INVERTED (steel 60 > mithril 55, exactly Xarn's report),
plate/helm and plate/belt TIED.

**Why no test could see it:** a guard that rebuilt the lanes from item-id patterns would carry a
SECOND copy of the id scheme (plate is `mat.id + '_' + slot.key`; leather and cloth are
`tierId + '_' + slot.slot`), i.e. the same two-authority bug one layer up.

**AFFECTED SYSTEMS:** every craftable tiered weapon and armour piece; the b343 availability guard;
the generated `hr_activities` catalogue.

**REQUIRED ACTION (DONE in b348):** the generator now publishes `GEAR_LADDERS` — every lane, its
rungs in tier order, each carrying `itemId`, `recipeId` and the `curveReq` it generated. The guard
reads that and grades the LIVE merged `ARTISAN_RECIPES` gate for **strict monotonicity** (a deviation
from the curve stays legal; a deviation that DISORDERS the ladder does not), and looks rungs up by
**OUTPUT** so an override that renames the recipe (`tailor_leather_boots` beating
`craft_leather_boots`) is still seen. Mutation-proven five ways, including blinding it with an empty
lane set.

### 2026-08-15 · Systems Engineer · P2 · `window.renderInvFancy` HAS NEVER EXISTED — seven guarded call sites resolve to nothing

**Discovery:** the published name is `window._renderInvFancy` (underscore). `item-ux.js` ×2,
`dungeons.js` ×3, `companions.js` ×3, `admin.js` and `dungeon-scavenger.js` all call
`window.renderInvFancy()` behind a `typeof` guard, so they have silently done nothing for their whole
lives. **Verified at runtime:** `typeof window.renderInvFancy === 'undefined'`.

It is masked because `addItem`/`removeItem` are wrapped (legacy.js) to repaint an active bag anyway —
which is why nobody noticed, and why this is a latent trap rather than a live bug.

**REQUIRED ACTION (DONE in b348):** aliased, and DELEGATING rather than binding, so it always resolves
the currently-wrapped implementation (the drag/drop hook re-wraps `_renderInvFancy` later in the file).

### 2026-08-15 · Systems Engineer · P1 · `power-budget.js` RE-WRAPS `window.getBonus` EVERY SECOND, FOREVER — any test that substitutes it is stable for under a second

**Discovery:** `src/features/power-budget.js` installs itself as the OUTERMOST `window.getBonus`
wrapper and then runs `setInterval(ensureOutermost, 1000)` permanently. It re-wraps anything that
does not carry `getBonus.__hrPowerBudget === true`. So a test that does

```js
window.getBonus = (k) => k === 'allXP' ? real(k) + 3 : real(k);
await something();          // <-- one second passes
window.actionRate(...)      // <-- reads a DIFFERENT, re-clamped stack
```

is measuring a stack it did not install. **Measured:** an override reading `3.03` came back as
`0.28` at the next assertion, and the same fixture produced a 3,724ms action interval during a run
and 3,763ms when read back a moment later. The existing synchronous overrides in the suite
(`smoke-test.js` ~3269–3298) are safe *because they are synchronous*; every async one is exposed.

**Affected systems:** any async test or measurement that substitutes `getBonus`, and any code that
caches a bonus across more than a second. It is also the most likely explanation for the
long-standing `b227: OFFLINE output is byte-identical…` flake (it replays a 3h absence twice against
the wall clock).

**Required action:** if you must substitute `window.getBonus`, set `f.__hrPowerBudget = true` on
your replacement — that is power-budget's own published idempotence flag, so it stays outermost and
untouched — and restore the original in `finally`. If your assertion depends on an ACTION INTERVAL,
pin the speed keys (`gatherSpeed`/`cookSpeed`/`smithSpeed`/`craftSpeed`/`prayerSpeed`) to a constant
too; buffs decay and world events rotate underneath a running test. Do NOT buy a tolerance instead —
a tolerance on a span accepts a genuinely mis-measured one.

---

### 2026-08-15 · Systems Engineer · P1 · A GUARDED CALL TO A NAME THAT IS NOT IN SCOPE — `legacy.js` block scope is not one scope

**Discovery:** `processOffline`'s artisan away loop read
`if(typeof hasInputs==='function' && !hasInputs(rec)) break;`. `hasInputs` is declared inside the
IIFE that begins around `legacy.js:10670` and is never published, so at `processOffline`'s scope the
free identifier resolves against the **global object** and is `undefined` — the `typeof` test was
false and **the `break` never executed in the function's entire life**. Measured: 7,500
`doArtisanAction` calls into a bag that had been empty since call 9 (11,250 at the 12h cap); with a
global `hasInputs` published, 8.

**The trap under the trap:** naively "fixing" the guard *removes player-facing behaviour*. The
honest stop the player currently gets — `G.activeSkill` cleared and the "Out of Raw Shrimp — cooking
stopped" toast — comes from `doArtisanAction`'s own refusal branch, i.e. from the extra call the
broken loop kept making. Proved by mutation: publishing a global `hasInputs` left `activeSkill`
stuck on `'cooking'` and deleted that toast entirely.

**Affected systems:** every `typeof someName === 'function'` guard in `legacy.js` that names a
function declared inside one of its ~30 IIFE blocks. `grep` finds the declaration and makes the
guard look wired.

**Required action:** in `legacy.js`, a cross-block call must go through `window.X` (and be *published*
there) or through `window.HearthriseCore.*`, which is in scope everywhere. A bare `typeof X` guard
across block boundaries is silently always-false. When you repair one, check what the broken path was
incidentally *doing* before you delete it.

---

### 2026-08-14 · Systems Engineer · P0 · A WRAPPER PAIR IS A DOUBLE-COUNT. b228 fixed one instance; there were four more in the same feature

**Discovery:** the b228 companion double-count was not a one-off, it was a **pattern**, and the b228
fix only removed the first instance of it. `src/legacy.js` and `src/features/companions.js` each
installed a full, independently-correct set of wrappers on `window.killMonster`,
`window.combatTick`, `window.addItem`, `window.invItemTap` and `window.harvestPlot`. Each wrapper
calls the next, so every one of those seams ran its post-effect **twice**.

Measured in the real client (headless Chromium, real `index.html`, proc chance forced to 1 and the
payout marked so nothing else could be confused with it):

| seam | before | after |
|---|---|---|
| `killMonster` proc | 2 applications, 2 toasts | 1, 1 |
| `killMonster` pet XP | 1.0 (a utility pet earns 0.5) | 0.5 |
| `combatTick` proc | 2, 2 | 1, 1 |
| `addItem` gather proc | 2, 2 | 1, 1 |
| `addItem` cook proc | 2, 2 | 1, 1 |
| `killMonster` companion drop | 2 independent rolls | 1 |
| `invItemTap` Dragon Egg | **2 `confirm()` prompts** | 1 |
| `harvestPlot` `cropsHarvested` | **+2 per harvest** | +1 |

**The lesson worth keeping:** this is invisible to review — *each wrapper is correct on its own*, in
a different file, written by a different layer. Neither `grep` nor reading finds it. The only thing
that finds it is **executing the seam once and counting the applications.** b228's own note said so
and the fix still missed the four instances next door.

**Affected systems:** companions/pets (procs, XP, drops, acquisition), the power budget's companion
census, `HearthrisePetSession` (it only heard from the ESM copy, so it under-reported by exactly
half), the farm/bunny quest and the weekly `wk_harvest` ladder.

**Required action for everyone:** when a feature exists in both `legacy.js` and an ESM module,
**assume the wrappers are duplicated until you have counted them at runtime.** The remaining
suspects are the other seams `legacy.js` and `src/features/*` both wrap — `addXp`, `getBonus`,
`showTab` (wrapped 23×), `renderProfile`, `updateDaily`. Each needs one behavioural count, not a
read. `showTab` in particular is the highest-fanout seam in the codebase and nobody has counted it.

**Guarded by:** `b342 P0: a companion proc applies EXACTLY ONCE per trigger` and
`b342: one harvest counts once, and one Dragon Egg tap asks once`, both mutation-proven RED against
`git checkout HEAD -- src/legacy.js`.

---

### 2026-08-14 - Systems Engineer - P1 - `information_schema` DOES NOT LIST MATERIALIZED VIEWS. Every grant check written against it reads NULL on a matview, forever

**Discovery:** materialized views are not in the SQL standard, so PostgreSQL omits them from
**every** `information_schema` relation - including `role_table_grants`. A check of the form
`select ... from information_schema.role_table_grants where table_name='leaderboard_ranked'`
therefore returns NO ROWS whether or not `anon` holds SELECT on it, and a self-check built on it
passes on a database where the grant is still live.

Found in my own SS5(b) of `2026-08-14-leaderboard-view-lockdown.sql`, by the `matview_left_readable`
mutation firing on the *behavioural* check (SS5(g), `set role authenticated`) instead of on the grant
check that was supposed to catch it. Instance **#14** of the assertion-that-asserts-nothing family,
and the fourteenth was caught only because the mutation proof asserts WHICH assertion fires, not
merely that the migration was refused.

**AFFECTED SYSTEMS:** any migration or audit reasoning about privileges on `leaderboard_ranked`
(the only matview in this schema today) or on any future one. `hr_assert_grant_hygiene` check (4)
uses `information_schema.role_table_grants` for TRUNCATE/REFERENCES/TRIGGER and is blind to matviews
for the same reason - not a live risk today (a matview has no such grants worth holding), but it is
the same hole and it is now written down.

**REQUIRED ACTION:** ask `has_table_privilege(role, relation, priv)` - it reads the ACL directly,
follows role membership, and works on every relkind. Keep the behavioural `set role` probe beside it
anyway: the catalogue answer and the answer a role actually gets are different questions, and this
is the second time on this project that only the second one was true.

**GENERALISE:** a mutation proof that only asserts "the migration was refused" would have scored
this as a pass. Assert the MESSAGE, so a defect caught by the wrong check is a failure.

---

### 2026-08-14 · Systems Engineer · P1 — `pg_depend` CANNOT SEE A PL/pgSQL CALLER. Every "nothing else calls this" assertion built on it reads 0 forever

**Discovery:** a PL/pgSQL function body is stored as an opaque string (`pg_proc.prosrc`). Calling
another function from it creates **no `pg_depend` edge**. Measured on production: `pg_depend`
callers of `hr_rate_ok` = **0**; bodies whose text contains `public.hr_rate_ok(` = **6**.

`2026-08-14-character-bootstrap.sql` §5(K) used `pg_depend` to assert "nothing else calls
`hr_create_character`, so no future STABLE caller can reintroduce the A11 25006 outage". It returned
0 on every database, including the day such a caller is added — the exact outage it was written for.
Instance #13 of the assertion-that-asserts-nothing family, and it was inside the guard that exists
*because of* instance #12.

**AFFECTED SYSTEMS:** any migration self-check reasoning about callers. `prosrc ~ '\yname\y'` is
the measurement that works (it is already the idiom in `authenticated-surface-lockdown` §A9 and
`grant-hygiene`); `pg_depend` works for tables/types/views, not for call edges.

**REQUIRED ACTION:** never assert a caller set through `pg_depend`. And a `prosrc` scan is only
worth more than `pg_depend` if something proves it is SIGHTED: §5(K) now plants a known caller,
requires the scan to find it by name, drops it, and only then believes the zero — with **one query
text executed twice** so the control and the assertion cannot be blinded separately. Mutation-proven
both ways (`nonvolatile_caller_planted`, `caller_scan_blinded`, `caller_scan_pattern_blinded` in
`tests/character-bootstrap-guard.mjs`).

---

### 2026-08-14 · Systems Engineer · P1 — a test that does its own setup of the module under test cannot see the CALLER being wrong. Mutate the caller

**Discovery:** b339's S6 fix made `src/net/accrue.js` resolve the active character slot instead of
using a hard-coded 0, and removed `slot: 0` from `src/net/auth.js`. The new test configured
`accrue.js` itself, so when the mutation put `slot: 0` back **in auth.js**, the suite stayed GREEN —
the bug was fully restored and nothing noticed. Same family as b332's "a proof of the ADJACENT
thing": both halves were real, and the join between them was untested.

**AFFECTED SYSTEMS:** every module in `src/net/**` whose configuration is built inside
`enableLiveSync()`, which no test can reach without a live session.

**REQUIRED ACTION:** when a fix spans a module and its caller, run the mutation on **the caller**.
If the caller is unreachable from a test, that is the bug — extract it. `auth.js` now exports
`buildIntentWiring`/`wireServerIntents`, which the suite drives with spy modules and asserts the
literal objects handed over (B339-3b).

---

### 2026-08-12 · QA Engineer · P1 — HALF THE WEEKLY BLESSING POOL CAN NEVER BE DEALT. `hash()` in world-events.js is not FNV-1a: `h * 0x01000193` is a FLOAT multiply, and the product exceeds 2^53
**Discovery:** `world-events.js` documents its picker as "FNV-1a — tiny, deterministic, good enough
spread". It is not FNV-1a. FNV requires a 32-bit wrapping multiply; this line

```js
h ^= s.charCodeAt(i); h = (h * 0x01000193) >>> 0;
```

does an IEEE-754 double multiply first. `h` reaches ~2^32 and the prime is ~2^24, so the product is
~2^56 — past the 53-bit mantissa — and the low bits, which are the only bits `>>> 0` keeps, are
rounded away. The result is a hash with almost no avalanche on the near-identical sequential keys
this module feeds it (`hr-weekly-w2947`, `hr-weekly-w2948`, …).

**Measured, in the shipped client, over 730 consecutive days (104 weeks) from 2026-08-12:**

| pool | dealt | never dealt |
|---|---|---|
| WEEKLY (6) | `guild_works` 261d · `grand_fair` 224d · `deep_veins` 245d | **`kings_bounty`, `war_drums`, `long_harvest` — 0 days** |
| DAILY (9) | all nine, 72–91 days each | — |

So **The King's Bounty (+4% gold find), War Drums (+4% combat XP) and The Long Harvest (+1 farm
yield · +4% gather speed) are shipped content that no player will ever see** — and `kings_bounty`
is the worked example the pacing and bonus-rebase docs both cite. The dailies survive only because
9 happens to be a kinder modulus than 6; the daily spread is still visibly lumpy and the same key
repeats for several days running.

**Reproduce:** in the live client — `W = HearthriseWorldEvents;` walk `W.weekly('w' + n)` for
n = 2947…3051 and collect the ids; only three ever appear. (Note you must use the game's own
`_hash`; re-implementing it with `Math.imul` gives a DIFFERENT and correctly-spread answer, which
is itself the proof of the defect.)

**Affected systems:** `src/features/world-events.js` (`hash`, `daily`, `weekly`) and anything that
reads the calendar — the blessing card, the login toast, the live activity note, `liveBonusFor`,
and the power budget's `blessingPart`.

**Required action → Systems Engineer (root cause) + Game Designer (sign-off).** The fix is one
character-class — `h = Math.imul(h, 0x01000193) >>> 0` — but it **re-rolls every player's daily and
weekly blessing**, so it is a player-visible change that needs a Designer nod and a CHANGELOG line,
not a QA drive-by. Ship it with a guard in the same commit: walk both pools over ≥ 2 years of keys
and assert **every** pool member is dealt at least once, and that no single member takes more than
~2× its fair share. That guard fails today, which is exactly why it belongs with the fix. QA has
NOT added it — a knowingly-red test on `main` is the thing this whole ticket existed to remove.

### 2026-08-12 · QA Engineer · P2 — A DATE-DEPENDENT TEST IS A REAL BUG CLASS HERE: the calendar wraps `getBonus`, so any test whose baseline is "ambient bonus is zero" is red on the days its key is blessed
**Discovery:** the long-standing red on `main` (`b222 SEAM 1: goldFind multiplies monster gold`,
first assertion "with no goldFind, gold must be untouched") was **the test, not the game**.
`goldFind` is properly wired (`pacing.applyGoldFind` → `combat-sim.resolveKill`), but since b227 the
daily pool contains `open_coffers` (+3% gold find) and the weekly contains `kings_bounty` (+4%),
and `world-events.js` wraps `window.getBonus` — so on a blessed day the ambient `goldFind` is 0.03
and `applyGoldFind(1000)` correctly returns 1030. **Settled by execution: the UNMODIFIED test passes
under a clock pinned to 2026-08-15 (`harvest_fest`) and fails under 2026-08-12 (`open_coffers`),
with zero code change in between.** It went red roughly 1 day in 4.

A sweep of the whole suite under a pinned clock across all nine dailies found **three more instances
of the same class**, all latent and due to land on the next `steady_fire` day (2026-08-29): the
b225 burn tests assume an open fire is 25%, and `steady_fire` pays `noBurn 0.25`.

**Affected systems:** any test asserting on `getBonus`, `applyGoldFind`, `cookBurnChance`,
`burnRiskLine`, `activityIntervalMs`, `harvestPlot` or `addXp` without pinning the calendar. The ten
blessed keys are `allXP · combatXP · gatherSpeed · cookSpeed · smithSpeed · craftSpeed ·
prayerSpeed · farmYield · goldFind · noBurn`.

**Required action:** none outstanding — all four are fixed. **If your test needs a known baseline for
any of the ten keys above, say so: `E._force({ daily: E.QUIET, weekly: E.QUIET })`, restored with
`E._force(null)` in `finally`.** The idiom already existed and these four simply never adopted it.
And when you pin the calendar, spend the extra three lines asserting the blessing you pinned
actually PAYS — the red was, accidentally, the only evidence anywhere that a gold-find blessing
reaches a gold drop. That is now asserted on purpose.

**Also worth knowing (→ Game Designer):** the burn curve is SUBTRACTIVE
(`burn% = BASE − noBurn − relief`), so `steady_fire`'s `noBurn 0.25` against the 25% base makes an
open camp fire **completely burn-proof for the day** — that is Kitchen L3 (the Cast-Iron Range),
the endpoint of a ladder costing a build and three upgrades, handed out free on ~1 day in 9. The
`noBurn`-is-outside-the-power-budget argument ("burn-proof is burn-proof and there is no
burn-proof-er") is about stacking, and does not address a blessing that reaches the endpoint on its
own. Balance call, not a bug — flagging, not changing.

---

### 2026-08-12 · Systems · The `?v=` bundler answer was WRONG, and `bump-version.sh` has a blind spot
**Discovery (1):** the first real `supabase functions deploy hr-accrue` failed at the bundler with a
clean 400 — **Supabase's hosted eszip resolves a relative specifier as a literal FILE PATH, query
string included** (`Module not found "file:///tmp/user_fn_.../vendor/core/combat.js?v=326"`). The
handoff recorded the opposite ("keep them, no `--strip-query` needed"), proven with local Deno 2.9.5
`deno bundle`. That proof was real and it proved the ADJACENT thing; its own caveat — "not yet run
against Supabase's hosted eszip" — was the finding. New variant of the assertion-that-asserts-nothing
family: **a sound proof of a near-identical stand-in, recorded as if it were the result.**

**Discovery (2), independent:** `bump-version.sh` walks `src/` only (`find src -name '*.js'`), so
`supabase/functions/**` and `tests/**` were never bumped. The Edge Function's imports sat frozen at
`?v=326` while their vendored targets moved to `?v=331` — **five builds of silent drift**, invisible
because the query is inert in Node. `tests/conservation-fuzz.mjs` had the same rot at `?v=328`,
hidden behind a `const V = '?v=328'` indirection that no specifier-shaped regex would find.

**Affected systems:** Edge deploy, `tools/pack-edge.mjs`, the cache-buster contract, smoke suite.

**Required action:** the cache-buster contract is now split with no overlap and no gap —
`bump-version.sh --check` says everything the BROWSER loads carries the CURRENT version;
`versionQueryGuard()` (`tools/pack-edge.mjs`, run by `run-smoke.mjs`) says everything the browser
does NOT load carries NONE. **Do not "fix" the drift by widening the bump script's `find`** — that
would put a version where it has no job and make every bump move the Edge payload hash. `pack()` now
takes no option that can change the payload, so the guard and the deploy pack identically by
construction. Payload is `752c6a7a…` (22 files, 230,560 bytes) — always derive, never trust a
transcribed digest.

---

### 2026-08-11 · Systems Engineer · A "flaky test" on this project has meant a fixture that does not guarantee what it asserts — twice, and both times the fix was a SEAM, never a tolerance
**Discovery:** two long-standing intermittent failures were diagnosed to root cause rather than
patched.
1. **`b260`** (~1 run in 4) replays five real minutes of away combat through `combat-sim`, whose rng
   is seeded from `Math.random()` at boot — so **every run fought a different five minutes**, and on
   the unlucky seeds the player *died*. A death clears `G.activeMonster`, so `resumeActiveActivity()`
   correctly re-armed nothing and the test called the engine broken. Proven by execution: weakening
   the fixture on purpose produced 2 failures out of 2 with that exact message.
2. **`b307`** asserted "a second read of the SAME INSTANT banks nothing" while sampling `Date.now()`
   five separate times; it only held when two calls landed in the same millisecond (an instrumented
   run measured 160/200 returning 1–4ms). `claimOfflineMs(now, active)` *takes the instant as a
   parameter* for exactly this reason.
**Affected systems:** every test that drives `combat-sim`, `processOffline`, `__hrResume`,
`claimOfflineMs` or anything else reading the wall clock or the global rng.
**Required action:** if your test runs the simulator, **pin the seed** (`HearthriseCore.reseed(n)`,
restore with `randomSeed()`) or make the outcome impossible to vary, and **assert the precondition**
so a future balance change fails loudly instead of going flaky. If your test names an instant, pass
that instant — a tolerance on a double-pay guard silently accepts a real double-pay (the b214 class).

### 2026-08-11 · Systems Engineer · `RoomModal.paint()` rebuilt every form control from its descriptor, so any repaint silently reverted what the player had picked or typed
**Discovery:** `refresh()` is called by an armed button, a finished RPC and a 30-second feast timer.
Each one destroyed and rebuilt the modal. Found by driving the panel in a browser with a stubbed
`fetch`: choosing a 24-hour ban and clicking Remove (which arms, which repaints) **sent 168 hours**.
The Storehouse's deposit picker had the identical latent defect.
**Affected systems:** every `kind:'field'` control in the clan-seat room modal, and any future
consumer of the room-modal component (the homestead is specced to reuse it).
**Required action:** none — fixed in `paint()`, which now carries `[data-cs-sel|qty|txt]` values,
focus and caret across a repaint (it already carried `scrollTop` for the same reason) and re-fires
`change` so derived previews stay honest. Guarded by `b330`. **Do not add a new form control that
keeps its state anywhere other than the DOM**, or it will fall outside this.

### 2026-08-11 · Art Director · `legacy.css`'s mobile `.panel.active` declares ONE explicit grid track in each axis, `!important` — any panel that tries to become a real grid on a phone silently lands in implicit tracks
**Discovery:** in `@media (max-width:900px), (max-height:540px) and (max-width:1024px)`,
`legacy.css` sets `.panel.active { grid-template-columns: 1fr !important; grid-template-rows: auto !important }`.
Two consequences that look like browser bugs and cost me an hour:
1. `grid-column: 1 / -1` resolves `-1` against the **explicit** grid, i.e. line 2 — so a "span
   everything" item is laid out at the width of column 1. Measured: 607px where 842px was expected.
2. With one explicit row, everything you place lands in implicit `auto` rows, and `align-content`'s
   default `stretch` then splits the panel's height **evenly** between them. A 30px sub-tab strip
   measured **106px**.
Neither declaration errors, neither shows up in `getComputedStyle` as wrong (it faithfully reports
the implicit tracks), and both are silent.
**Affected systems:** any panel-level grid authored inside a mobile/short-viewport media query
(inventory now; combat, skills, farm next).
**Required action:** when you declare `grid-template-columns/rows` on `.panel.active` inside a mobile
media query, declare them `!important` — otherwise your track list never applies. Prefer explicit line
numbers over `-1` there, and set `align-content: start` unless you want the even split.

### 2026-08-11 · Art Director · `.main` still reserves 68px for a bottom nav that is a LEFT RAIL in landscape — 16% of a 423px screen
**Discovery:** `theme-cozy.css` `@media (max-width:540px), (max-height:540px) and (max-width:1024px)`
sets `.main, #app .main, .panel.active { padding-bottom: calc(60px + var(--safe-b) + 8px) !important }`.
b317 reclaimed that reserve on `.panel.active` and `#panel-combat.active` but **not on `.main`**, so
in the b310 landscape-rail layout (where the bottom nav is a left rail and the reserve is a phantom)
every panel was capped at 287px of a 423px viewport before it rendered anything. Fixed for landscape
only — in PORTRAIT the bottom nav is real and the reserve must stay.
**Affected systems:** every panel on a landscape phone, not just inventory.
**Required action:** other short-viewport work should assume it now has ~68px more to spend, and
should not re-add a bottom-nav-sized bottom pad in the landscape-rail block.

### 2026-08-11 · Art Director · `renderInvFancy()` destroys the inventory's own Bag/Equip/Saved navigation on every tick; it was only restored by a 1500ms poll
**Discovery:** `renderInvFancy()` does `panel.innerHTML = …` on the whole `#panel-inventory`, which
deletes `#inv-mob-tabs` (inserted by `inventory-mobile-tabs.js` as `firstChild`). The only thing
putting it back was a `setInterval(…, 1500)`. It fires on every combat/skill tick, so on a phone the
screen's primary in-screen navigation was blinking out for up to a second and a half at a time.
Same shape as the b230 finding (`market.js` re-rendering its own nav control away).
**Affected systems:** `src/inventory-mobile-tabs.js`, `renderInvFancy` in `legacy.js`.
**Required action:** fixed with a `MutationObserver` on the panel (restores within one microtask; the
poll stays as a backstop) and `window.HearthriseInvSubTabs = {install, paintIcons, subs}` is now
published so a caller — or a test — can restore it synchronously. **If you add another strip that a
wholesale re-render can eat, observe the mutation; do not poll.**
### 2026-08-11 · Designer → QA · TWO smoke tests in the offline area are wall-clock flaky (measured)
**Discovery:** while verifying b329 I hit intermittent reds in `b307: the offline cap is PER-ABSENCE`
and `b260: robust resume re-arms combat`. Neither has any causal path to the change under test. I
measured the b307 one directly: its assertion

```
assert(window.claimOfflineMs(Date.now(), true) === 0,
  'a second read of the same instant must bank nothing (timer reset / double-pay guard)');
```

only passes when the two `Date.now()` calls land in the **same millisecond**. Instrumented in the
browser, 200 iterations with 0–4 ms of intervening work: **160/200 returned 1–4 ms, not 0.** So the
test passes today by luck of scheduling and fails whenever the machine is busy or the suite is a
little slower. The behaviour it guards (no double-pay) is correct — the assertion is just too sharp.

`b260` is in the same family: it drives a real 5-minute away replay through `__hrResume` and asserts
the combat loop is armed afterwards. Driven 40× in isolation it was 40/40 stable, so it is
suite-context/timing dependent, not seed dependent.

**Affected systems:** `src/features/smoke-test.js` (b307, b260), CI reliability.
**Required action (QA):** give the b307 re-claim assertion a tolerance (`< 50` rather than `=== 0`,
or freeze the clock for the block) and find b260's suite-context dependency. A test that fails ~1 run
in 3 for reasons unrelated to any change trains the team to re-run instead of investigate, which is
how a real red gets waved through.

### 2026-08-11 · Designer · Xarn was right — and the same audit found a WHOLLY dead style stat
**Discovery (the report):** no combat style has EVER had a speed term. `combatTickMs()` read gear
speed (`spdB`) and the weapon-FAMILY identity (`WEAPON_SPEED_MOD`) and nothing else, so a style
literally named *Rapid* swung at exactly the interval of Precise and Longrange — 2112 ms on a bare
bow, all three. Fixed in b329: `speedMod` added to the style table, consumed by a new shared
`swingIntervalMs(eq, style)` in `src/core/combat.js` that BOTH `combatTickMs()` and the accrual
engine's `deriveTickMs()` now delegate to (they were two hand-copies reconciled by a comment).

**Discovery (the bigger one — NOT fixed here): `style.defenseMod` is read by NOTHING.** It is
authored on all 13 style rows (`defensive` 1.05, `guard` 1.05, `longrange` 1.05, `warded` 1.05,
`controlled` 1.02) and consumed in zero places — `monsterCombatRolls` builds `playerDefense` from
skill + `defB` + `bonus('defense')` and never looks at the style. Four styles have quietly promised
5% mitigation since combat styles v2. It never became a complaint only because the picker showed no
numbers at all — the same root cause as Xarn's report.
**Deliberately left dead:** wiring it changes monster accuracy against every player on four styles at
once, i.e. a combat-wide rebalance, not a ranged bug fix. b329's copy therefore never promises
defence as a stat, and guards in `tests/core-purity.mjs` + the smoke test enforce that until it is.

**Discovery (third): magic `focus` strictly dominates `cast`** — +8% accuracy AND +3% max hit for no
cost, so `cast` is a dead option for every magic player. Same class of bug as the ranged triple: a
"choice" that is not one. Untouched here; pricing it needs its own magic pass.

**Affected systems:** combat styles, swing interval, the away tick budget, the style picker.
**Required action:** `defenseMod` and `focus` are Designer backlog — raised in HANDOFFS.

---

### 2026-08-11 · Art Director · The Active Effects card — the game's ONLY buff panel — has been `display:none` since the Home dashboard shipped
**Discovery:** `#active-effects-card` (food buffs + house buffs, `renderActiveEffects` in legacy.js
block 8) is appended to `#panel-profile`. `home-dashboard.js`'s b213 reset hides every legacy card in
that panel: `#panel-profile.active:has(#hd-root) > .card{display:none !important}`. Measured in-browser:
computed `display:none`, rect 0x0. So `__renderBuffsSection` has been painting buff rows into an
invisible container, and the ONLY visible statement about buffs anywhere in the game was Home's
one-liner **"Food buff active."** — no name, no magnitude, no clock. House buffs have no visible surface
at all.
**Affected systems:** `legacy.js` block 8 (`renderActiveEffects`), block 36 (`__renderBuffsSection`,
`refreshBuffTimers`), `home-dashboard.js`, `audit-overrides.css` + `legacy.css` `.buff-row` /
`.active-effects-card` rules (~30 selectors styling a hidden element).
**Required action:** b326 gave buffs a real home — Home's **Upkeep** block now renders the full ladder
(name · magnitude · preserved time · paused state), which is where the away ruling's "a paused buff
renders as paused" clause actually lands. The legacy card is still dead: someone should either delete it
and its food section outright, or **give HOUSE buffs a surface** — they are currently unreadable, and
`renderActiveEffects` still emits literal emoji for them (🍳🔨⭐🍀🌿🌾🎃🔥🧰), a 0-emoji-rule violation
that is only invisible by accident. Systems/Asset Director.

### 2026-08-08 · Systems Engineer · ES modules re-wrap `window.*` AFTER every classic script — never assert a hook by reading a marker off a live global
**Discovery:** `window.killMonster` / `window.addXp` are wrapped by at least six places (legacy's bestiary
+ level-up IIFEs, `collection-log.js`, `pets.js`, `dungeons.js`, and `companions.js`). Five are classic
scripts and run in document order; **`companions.js` is an ES module imported by `main.js`**, so it is
deferred and re-wraps AFTER *every* classic script has finished — including anything appended at the very
bottom of `index.html`. Your wrapper is still in the chain and still fires, but a `fn.__myMarker` flag you
set is no longer on the outermost function, so a test that reads the marker off the global reports a hook
you definitely installed as missing. Cost a red smoke test on the Chronicle wave.
**Affected systems:** anything wrapping a legacy global — collection-log, pets, companions, dungeons,
chronicle, and any future decorator.
**Required action:** compose (capture `orig`, call it, never replace), and if you need to *prove* the hook
exists, keep your own installation registry inside your module (`HearthriseChronicle._hooks()` is the
pattern) rather than probing the global.

### 2026-08-08 · Systems Engineer · There are TWO save allowlists and they fail in opposite directions
**Discovery:** new persistent state on `G` has to be registered in two unrelated places, and forgetting
either is silent.
1. `snapshotG()` in `src/features/smoke-test.js` — a manual field list the suite restores after every
   player-action test. **Missing → the suite writes its test data into the real player's save.**
2. `snapshot(G)` in `src/net/events.js` — the CLOUD payload allowlist. **Missing → the field survives
   locally forever and is silently destroyed the first time the player restores on another device.**
The local save itself is `JSON.stringify(G)`, so it needs no registration at all — which is exactly why
these two get forgotten: everything looks fine until a test run or a device switch.
**Affected systems:** every feature that adds a `G.*` field.
**Required action:** when you add persistent state, add it to BOTH lists in the same commit, with a
comment saying why it belongs in the cloud payload (or a deliberate note saying why it does not).

### 2026-08-09 · Systems Engineer · `isPresent()` is TRUE during offline catch-up — a presence gate alone is not a gate
**Discovery:** `processOffline()` runs inside `loadLocal()`, on a **visible** tab, with the presence
input timestamp **freshly initialised** and an activity **set**. Every clause of "the player is here"
is satisfied while the game is simulating an absence. Anything gated on presence therefore applies in
full to offline output unless it *also* checks an explicit offline-replay flag. This is not
hypothetical: b204's world-event blessings applied to every offline catch-up from the day they
shipped, and b226's flat ×1.12 presence bonus multiplied every offline `addXp` grant for the same
reason. Measured in the browser: a 3h absence paid **11,250 XP** with the b227 latch and **36,000 XP**
with the latch removed and nothing else changed.

**Second half of the same trap:** bonuses that are *baked* rather than *read* escape any live gate.
`G.skillMs` froze the gather/artisan speed stack at `startSkill()`, and the offline replay divides
elapsed time by it — so a session begun under a speed bonus carried that speed into the night no
matter what the gate said. Live-read keys (`allXP`, `combatXP`, `goldFind`, `farmYield`, `noBurn`)
gate themselves; baked ones must be re-derived.

**Affected systems:** `legacy.js` (`processOffline`, `processOfflineCombat`, `addXp`, `startSkill`,
`startArtisan`), `features/world-events.js`, and **every future system that pays differently online**.

**Required action — regression tripwire:**
1. Every new simulator of elapsed wall-clock runs inside `withOfflineReplay()`. No exceptions. This
   is the b214 double-pay class of bug wearing a different hat.
2. Gate on `HearthrisePresence.blessingsApply()`, never on `isPresent()` alone.
3. A bonus that affects a DURATION must be re-derived through `activityIntervalMs()`, not stored.
4. Guard tests: *"OFFLINE output is byte-identical with and without an active blessing"* and *"the
   replay latch shuts the blessing even on a visible, active, freshly-touched tab"* in `smoke-test.js`.

**Also found (filed, not fixed):** `#dash-active` — the legacy Home dashboard block — is
`display:none` since the b219 Home rewrite. The offline welcome-back line it hosts (b225's burn
count, b226's daily-budget readout, b227's rate note) is **invisible to players**; the only surface
they see is the transient `processOffline()` toast.

**Also found:** `getBonus('rareDrop')` has **no consumer**. `rareDrop` exists only as an
equipment/pet ITEM stat (`getEquipmentStats().rareDrop`). Do not grant it from rooms, clans, renown
or events until a drop-roll seam reads it.

---

### 2026-08-08 · Coordinator · Seeded ground-truth (from project memory + audits)
**Discovery:** The following are established facts, carried in so no agent relearns them the hard way.
- **Data double-copy trap (fixed b215):** `legacy.js` top-level `const ITEMS/MONSTERS/...` lexically shadow `window.*`, so ESM data never reached the engine. Fix: `legacy` publishes `window.__LEGACY_INLINE`; `main.js` identity-merges ESM in. Guard test asserts identity. **Do not reintroduce.**
- **Theme-leak trap (fixed b216):** ~310 `html:not([data-theme])` rules were always-true, painting retired cozy-light under hearthlight; plus unscoped cocoa/cream rules; `:root` held light tokens. Fix: rescoped to `body[data-theme="cozy-light"]`; `:root` now dark. Guard tests fail if patterns return.
- **Offline rewards paid 2–3×/login (fixed b214):** processOffline + two catch-up systems read the same unrefreshed `G.lastSeen`.
- **Stored XSS (fixed b214):** market `sellerName` → `innerHTML` (JWT theft). Sanitize all user-supplied strings before DOM insertion.
- **hearth_token minted in PvE (fixed b214):** dropped at chance 1.0 in all 6 dungeons — the IAP-only bond must never mint in PvE.
- **XP_TABLE gap (fixed b215):** level 99 needs 11,805,606; it was missing, making 99 unreachable.
**Affected systems:** engine data flow, theming, economy, offline, security.
**Required action:** All agents treat these as regression tripwires — guard tests exist; keep them green.

**Affected systems:** all.
**Required action:** none — reference material.

---

### 2026-08-08 · Coordinator · b224 ship incident — two traps, both mine
**Discovery:** (1) A worktree contained a `node_modules` JUNCTION into the main tree; `rm -rf` on the worktree dir followed it and gutted the main tree's node_modules. (2) My ship command chained gate→commit→push as separate statements in one call: the gate silently failed (no node_modules), the commit never happened, and the push still ran — production briefly served hotfix code under the OLD ?v cache keys (the exact CLAUDE.md mixed-cache trap). Caught within minutes; bump committed and pushed; kill-switch + v=224 heals all clients.
**Affected systems:** ship discipline.
**Required action (binding on Coordinator):** never `rm -rf` a worktree that may contain junctions — use `git worktree remove` and if it fails, inspect before force-deleting. Never put gate/commit/push in one compound call — run the gate, READ its output, then commit, then push, as separate verified steps. Agents: do not create junctions in worktrees; run tests via an explicit path to the main tree's node_modules instead.

### 2026-08-08 · Game Designer · THREE LIVE PRODUCTION EXPLOITS in the raid economy
**Discovery:** (1) **P1 — unlimited raid strikes:** the 1/day limit is client-side only (`raids.js:93`, `G.raids.lastStrikeDay`); the `raid_strike` RPC (`schema.sql:377`) has NO day check — a tampered save strikes unlimited times (bounded only by the 50k clamp). (2) **P2 — chest-hopping:** `claim()` pays the FULL chest to any contributor and `clan_members` join/leave is open (`schema.sql:288-293`) — join a near-dead pool, strike once, claim, leave, repeat. (3) **P3 — solo claim replay:** `st.claimed[wk]` is local-only; a save edit re-grants the chest.
**Affected systems:** raids, clan economy, gold/gem supply.
**Required action:** Systems Engineer hardening task dispatched (Wave 1b). Server-side enforcement in Supabase; client mirrors for UX only. Also note: `HearthriseWorldEvents` doubles as the shared clock utility raids depends on (`_hash`, `utcDayKey`, `utcWeekKey`) — never rename/restructure it; add new systems ALONGSIDE.

### 2026-08-08 · Coordinator · Feature code is more modular than the monolith memory implies — use the right file
**Discovery:** `legacy.js` lives at **`src/legacy.js`** (not repo root). Several requested areas have dedicated modules: `src/features/companions.js`, `src/features/clans.js`, `src/features/ui-overlap.js` (chat/notification overlap handling), `src/chat.js`, `src/net/auth.js`, `src/multi-character.js`, `src/market.js`, plus renown/raids/pets/homestead/daily-reward/collection-log under `src/features/`. Styles: `src/styles/{legacy,theme-cozy,audit-overrides}.css`.
**Affected systems:** all UI/feature work.
**Required action:** Prefer editing the dedicated feature module over `src/legacy.js` when one exists — smaller blast radius, fewer merge collisions. `src/legacy.js` is still the entangled core (render loop, tabs, toasts) — announce edits to it in `ACTIVE_WORK.md`.

### 2026-08-08 · Coordinator · `src/legacy.js` entanglement forbids reckless parallel edits
**Discovery:** Almost every backlog item ultimately touches `src/legacy.js` (render loop, `showTab`, toasts, inventory). Fanning out many agents to edit it in parallel guarantees merge conflicts and semantic breakage.
**Affected systems:** integration strategy.
**Required action:** Serialize `legacy.js` implementation across waves; parallelize only work with disjoint footprints (CSS vs engine) via worktree isolation, plus read-only design/spec work. Coordinator integrates one logical change at a time.

_(New discoveries below this line, newest first.)_

### 2026-08-11 · QA · The server tier is now RUNNABLE IN `node` — PGlite executes the real migrations
**Discovery:** all four server-authority migrations (`player-state`, `catalogue.generated`,
`apply-engine`, `market-v2`) apply **verbatim and clean** to **PGlite 0.5.4 (PostgreSQL 18, WASM)**
in-process. The only scaffolding needed is `tests/sql/pglite-fixture.sql`: `auth.users`, `auth.uid()`
(reads `request.jwt.claim.sub`, exactly as Supabase does), `public.profiles`, and a `cron.*` shim
whose `unschedule()` raises on a missing job (that raise is why `hr_cron_drop` exists, so the shim
keeps the guard live). The fixture also recreates the **pre-market-v2 world** — the v1 table plus the
two armed nightly jobs — so market-v2 §0c's escrow-ordering assertion is a real check here and not
vacuous. `hr_apply` is reachable via `set role hr_engine`; `pg_advisory_xact_lock`,
`hashtextextended`, `gen_random_uuid`, PL/pgSQL, RLS DDL and `SECURITY DEFINER` all work.

**Affected systems:** the whole server tier's testability.
**Required action (Systems Engineer):** `tests/sql/server-authority.test.sql` today can only run by
being emitted and pasted at a live database — 215 KB through an HTTP-fetch trick, against production,
inside a rolled-back transaction. It could run **on every push** through this fixture instead. Worth
doing: the S6 intent-collision defect was found only when someone actually executed a block that had
passed three reviews by being read.
**Limits, stated:** the harness runs as owner, so RLS and EXECUTE grants are NOT enforced against it
(those stay with `run-sql-tests.mjs` + the behavioural suite), and PGlite is a single backend, so
locks are exercised but never raced.

### 2026-08-11 · QA · Conservation fuzz shipped; 10/10 planted violations caught, 0 real ones found
**Discovery:** `tests/conservation-fuzz.mjs` proves the property Security asked for — after N seeded
random ops across M characters, `Σ inventory + Σ equipment + Σ listings` per item and
`Σ gold + Σ market_sales.tax` reconcile against modelled mint/burn counters. ~61,000 ops across 24
seeds, up to 4,000 ops × 12 characters: **no conservation violation in the foundation.** The escrow
path (list→cancel, list→buy, list→expire) conserves exactly, rejections move nothing, replays apply
once, and the b328 degrade ladder reaches `accrue_forfeit` moving the watermark and nothing else.
**A clean fuzz is worth nothing on its own**, so `--selftest` plants ten real conservation bugs in
the migration text and demands each is caught. All ten are. Two of the ten exist only to prove
sub-assertions are not decoration.
**Affected systems:** market v2, hr_apply, accrual, CI.
**Required action:** keep `node tests/conservation-fuzz.mjs --selftest --ops=400` green (~22s, wired
into `.github/workflows/smoke.yml`). **Adding an RPC that moves value without adding an op to the
fuzz's table is how this stops being a proof.** Anyone editing the migrations must re-check the
injection anchors — a stale anchor fails LOUD (exit 2) by design, not silently.

---

## 2026-08-16 · Art Director — b357: creature portraits are SQUARE, and four measured art-pipeline facts

**1 · The arena portrait was cropping twice, and the second crop was invisible.** It was a 96 px
**circle** with `object-fit: cover`. `cover` throws away the overflow of a non-square source — 30 of
the 36 shipped monster files are 128 px long-edge and non-square — and the circle then took the
corners off whatever survived. Corners are where a creature keeps the information a bestiary is read
by: antlers, horns, a scythe, a crest. It also silently imposed a "compose inside an inscribed
circle" rule on every future generation, which costs ~21% of a square frame, 600 times over.
**Every creature-portrait surface is now a square plate with `contain`** — arena, bestiary row,
monster row, preview modal, bounty notice, pet badge, companion badge — on one shared token
`--r-portrait: 6px`. Guarded by smoke test `b357`. **The medallion (`.hr-med`) stays a circle
deliberately: it is a struck coin holding a centred vector glyph at 60% size, so it never crops.**

**2 · The delivered AI art is not opaque, and it is not a fringe.** Measured across all 13 Hearthfire
pilots by canvas pixel read: only **0.3–2.0%** of pixels in any file are alpha 255. The modal interior
alpha is **254**, with **50–80% of the canvas** sitting at 252–254. That is an artefact of Recraft's
`removeBackground` matting, which runs after generation — **no prompt wording can affect it.** Fixed
by `tools/qc-art.mjs --snap` (a>=250 -> 255, a<=16 -> 0, 17–249 untouched). Proven: opaque goes to
16–64%, the soft band to 4–8%, and a second run changes 0 files.

**3 · A duplicate download is completely silent, and one shipped.** `oak_log.png` and
`bronze_sword.png` in the pilot are **byte-identical** (SHA-256 match). Nothing in the pipeline
noticed. `tools/qc-art.mjs` now hashes the whole batch. **Any batch-download tool needs this check.**

**4 · A warm key light repaints neutral materials.** `iron_ore` is specced as grey rock with rust
streaks and came back polychrome red/violet — 38% of its opaque pixels warm-dominant, against 16% for
the correctly-cold `iron_sword`. The cause is structural, not a bad line: **when a subject's material
is a neutral (stone, ore, bone, ash, coal, plain iron, dressed masonry) the palette clause has
nothing legitimate to land on, so it repaints the material.** The production wrapper now pins the
palette to the LIGHT and to stated trim only.

**Affected systems:** every monster/creature render surface; the whole art batch pipeline.
**Required action (Asset Director + whoever runs the batch):** monster art must now be composed to
the **full square with a small even margin and nothing touching the edge** — the old "eyes inside the
middle 70%" rule is retired. Run `node tools/qc-art.mjs <dir> --snap --neutral <ids>` as the gate
before wiring anything.

---

## 2026-08-16 · Art Director — three measured facts about how icons actually render

**1 · No item icon in this game is ever displayed above 64 × 64 px.** Measured in-browser (six real
stylesheets inlined into a 1440×900 same-origin iframe with real container markup under
`body[data-theme="hearthlight"]`, every host read with `getBoundingClientRect()`). The ladder is
15 px (cost chip) → 22 → 30 → 34 → 36 → ~44 (equip doll) → ~54–68 (inventory tile) → **64 (item detail
modal, the maximum)**. `itemization-and-art-pipeline.md` cites a 96 px level-up celebration icon as an
item render size: **it is dead.** `legacy.css:2390` declares `width:96px;height:96px`;
`audit-overrides.css:128` overrides it to `32px !important` and wins. This is why 128 px long-edge is
the correct source spec — a clean 2×, not a guess.

**2 · The `painted/monsters/` set is NOT all 256 × 256, and 30 of its 36 files are being cropped in
production.** A PNG header walk of all 36: **30 are 128 px long-edge and non-square** (as extreme as
`venom_spider.png` at 128 × 83), only the 6 Hunt bosses are 256 × 256. `itemization-and-art-pipeline.md`
Appendix D says the whole set is 256 × 256 — it sampled only those six. This matters because the
**bestiary row and the arena portrait both use `object-fit: cover` on a SQUARE box**: a 128 × 83
portrait is upscaled and has ~35% of its width cropped away today. Item icons are the opposite —
`contain` at every measured site, plus an inline `object-fit:contain` written into `window._itemSVG` by
`applyLocalIcons()` — so item icons may safely be non-square, and monsters may not.

**3 · A complete item-art set makes `SLOT_ART` dead code, and that is the point.** The generated-gear
fallback mapper in `applyLocalIcons()` opens with `if (LOCAL_ITEM_ICON[id]) return;`. Landing a file for
every id therefore retires the mapper entirely — and with it the game's current worst art defect: nine
different plate gauntlets spanning tiers 1–8, including the raid-boss unique `choirbone_gauntlets`, all
rendering the identical `leather_gloves.png`. **Delete the mapper in the same pass** rather than leaving
it as a silent trap for the next item added.


## 2026-08-16 - Systems Engineer - findings from the monster roster wave

### 1. `data-integrity.js` has been BLIND since b137, and completely so since b214
`legacy.js` publishes `window.__LEGACY_INLINE_ITEMS = ITEMS` and
`window.__LEGACY_INLINE_MONSTERS = MONSTERS`. Those are **references, not copies**, and `main.js`
`unifyObject` merges the ESM data INTO those same objects. So by the time the check runs (1500 ms
later) it compares the merged object against the ESM module - i.e. against itself - and prints
"in sync" unconditionally. That is precisely the b137 bug the snapshot was added to prevent,
reintroduced by aliasing, and it is why b342 could find 14 of 31 monster entries diverging (two of
them silently deleting a live `troll_hide` drop) with a permanently green guard.
**MONSTERS half: fixed at the source** - legacy.js declares no roster at all now
(`const MONSTERS={}`), and an eagerly-evaluated COUNT (a number, immune to the merge) is what the
guard asserts stays 0. Guarded by `MON-ONECOPY-1`.
**ITEMS half: STILL BLIND.** `__LEGACY_INLINE_ITEMS` is still a reference to the object main.js
merges into. Reconciling the inline ITEMS literal is its own change and I did not take it in this
one. **Next Systems agent: this is the highest-value item on the debt list.**

### 2. `remapItemIds` never walked `G.dropLog[monster].drops[item]` - fixed
Pre-existing since b244 and flagged by b342. An item rename has always orphaned the per-monster drop
history. Counts now merge rather than overwrite (a save can hold both ids either side of a deploy).
Guarded by `MON-ALIAS-5`.

### 3. A bounty id cannot be parsed positionally - monster ids contain underscores
`makeBounty` builds `type_<monsterId>_<now>_<rand>`, and `weak_skeleton` / `dark_wizard` /
`goblin_warlord` all contain `_`. The obvious `split('_')[1]` reads "weak", so the rewrite silently
does nothing and an accepted bounty can never complete. Parse from BOTH ENDS instead. **My own test
caught this before commit** - `MON-ALIAS-2` went red on exactly this, which is the mutation proof
that the alias regression suite is not vacuous.

### 4. The b332 pooled-selector fairness floor was fitted to the pools that existed
The constant 0.5 is a large-sample claim. The weekly draw is sampled per DAY but keyed per WEEK, so
1461 days is only ~209 distinct draws. At the historical 7-member pool that gives expected 29.9 per
member, sd 5.1, so a 3-sigma-low bin already landed at ratio 0.49 - the floor was only *just*
satisfiable, and ANY growth of the weekly pool would fail it on legitimate content rather than on
skew. The weekly row now carries an explicit `minRatio: 0.25` with the arithmetic written out (the
same pattern the daily-tasks row already used). It is still far above the 0.08 the b332 float-hash
bug produced, and `dead.length === 0` - the actual unreachable-content assertion - is untouched.

### 5. The `neutral` retirement was a hidden 13% drop nerf
Deleting `neutral` deletes `weaknessInfo`'s only path to `NEUTRAL_DROP_BONUS`, which 7 monsters -
including the Green Dragon, the game's capstone - were being paid for opting out of the triangle.
**Ruling (DEC-NEUT-01 open item, closed):** re-homed as an explicit per-monster `dropBonus: 1.15` on
exactly those 7 rows. Nobody is worse off, the engine loses a magic constant, and drop-rate identity
becomes a data lever any monster can carry rather than a side effect of having no weakness. Guarded
by `MON-NEUT-1`, which asserts all 7 still measure exactly 1.15 and that `goblin` did not acquire one.

---

## 2026-08-29 — SYSTEMS · A declared defect is a defect the team agreed to keep (b492)

`kill_any` / `kill_more` / `wk_kills` paid **zero** XP for the entire life of `hr_claim_goal`, because
their reward named skill id `'combat'` — which is not an `hr_skills` row. The server filtered it into
`skipped_xp` and paid the gold; the modal went on quoting the XP as part of the price.

**It was known the whole time, in two places, and both were designed to keep the build green:**
- the migration's §8 gate raised a `NOTICE` naming it at apply time;
- `tests/modal-goal-claim.mjs` carried it in a `PHANTOM_XP_SKILL` map with an owner attached.

That is the pattern worth naming. **An exemption list with an entry in it is a defect with a
signature on it.** It converts "this is broken" into "this is filed", and filed things do not turn a
suite red. Four builds, every player, silently short-paid — under a green suite that was *reporting
the bug it was hiding*.

Three rules taken from it, now enforced rather than written down:
1. **If the condition is "this must never be authored", the verb is `raise exception`.** A `notice` in
   an apply log nobody reads is a comment with a transaction id. Both probes were promoted.
2. **Grade a catalogue on the side that SPENDS it.** The old check read the client's `SKILLS_DEF`,
   which only proved two client copies agree. `hr_claim_goal` spends `hr_skills`, so the new `C14b`
   reads `hr_skills` out of the rebuilt database — two independent sources, either can catch the other.
3. **An exemption that must exist gets a staleness check.** The one carve-out left (the open b464
   `gold_500`/`small_bones` repo⟷prod drift, which also fixtures GATE(e)+C9) now raises if the row
   stops needing it. An exemption that can outlive its reason is the next silent failure.

Related, and generalisable beyond goals: **"the RPC handles it safely" was true and irrelevant.**
`skipped_xp` protects the economy perfectly and short-pays a price the UI already quoted. Safe for the
server is not the same as correct for the player — and the player is never told.

---

## 2026-08-30 · GAME DESIGNER · b495 balance audit — two handoffs to the ART DIRECTOR

Both are cases where a good mechanic reads badly. Neither is a UI redesign request; both are copy /
affordance calls that I do not own.

**1. THE DEATH SHEET FIRES 19–36 TIMES IN THE FIRST THIRTY MINUTES.**
Measured on the shipped kit (36) and on the b495 kit (19). The sheet is the game's best teaching
moment and it is currently the game's most repeated interruption. Whatever it costs to dismiss, a
brand-new player pays it every ~50 seconds. Worth a look at whether the second and subsequent deaths
in a session should degrade to a toast, or whether the sheet should carry a "don't show again this
session" that the first one earns. I have removed the CAUSE as far as data can (food + damage), but
the frequency at the low end is structural: 10 maxHP against a 1-damage-per-hit monster is ~46
seconds of life, at EVERY tier (the ratio is roughly constant — an Emberforged character at tier 6
survives 1.8 kills unfed).

**2. THE AWAY LINE IS THE BEST COPY IN THE GAME AND ALMOST NOBODY SEES IT HONESTLY.**
`awayLineHtml` (legacy.js ~12300) already answers the player's actual question — "can I leave this
running?" — with two states that name the real limit (death, then food). It is excellent. But it
reads `G.foodSlot`, which was `null` on every fresh character, so the branch a new player got was
always *"about 5 kills, then you fall"* while they were carrying food. b495 fixes the default. The
remaining ask is placement: this sentence is the single most valuable thing on the monster preview
for a semi-idle game and it sits below the fold of the stat grid. Consider promoting it.

**Not a handoff, recorded for the record:** the goal/quest reward line at `rewardSummaryHTML`
(legacy.js ~20094) prints the RAW skill id while the claim toast resolves it through
`SKILLS_DEF.name`. Already filed by Systems in the b492 handoff; I am confirming it from the design
side — "300 hitpoints xp" is a debug string on a reward.

---

## 2026-09-07 · QA · P3 (test-only) — the b231 "Switch to <the other rally>" test was hour-shaped and half-dead

**Symptom.** `src/features/smoke-test.js` `b231: the pledged card offers "Switch to <the other rally>"
until its window opens` went red at 00:02 UTC 2026-09-07 with `a pledged card must still offer the
switch`, and green in four daytime runs the same day. Its comment claimed "the test never depends on
the hour". It did.

**Root cause — NOT a rollover bug in muster.js.** Two independent defects in the test:

1. The rally slots are 01:00 and 13:00 UTC. The test's main path required BOTH of today's slots to
   still be ahead (`todaysWindows().filter(w => now < w.startMs).length >= 2`), which is true only
   between 00:00 and 01:00 UTC. For the other 23 hours it took an early return that asserted a pure
   seam and rendered nothing — so the DOM half of this test ran in ~4% of runs.
2. In that one hour it asserted DOM that b385/b465 had already removed: the muster card, pill and
   modal are all behind `CLAN_LAUNCHED === false`, so `#hr-muster-card` renders the coming-soon panel
   and `[data-mu="pledge"]` cannot exist. Reproduced with a pinned clock: at 00:01, 00:02 and 00:59
   UTC the card is 418 bytes of coming-soon copy and the button is absent; lift the clan flag at the
   same instants and the button renders correctly with `data-key` = the other rally and the text
   "Switch to The Forge Levy". **muster.js is correct — there is no rollover rendering bug and no
   player-facing defect.**

**Fix (QA lane, test only).** The test now pins the module clock with `M._setSkew` to 00:30 UTC of
the current UTC day (relative, so the offset stays inside the `|0` int32 `_setSkew` takes), lifts the
`clanLaunched` product gate for the render only and restores it in `finally`, asserts anti-vacuity
(`.mu-slots` present) before looking for the button, keeps every original assertion at full strength,
and now runs the switch-target/canPledge invariant that the dead early-return branch used to be the
only carrier of in EVERY run. Verified green by running the real suite under six emulated wall clocks
(00:02, 00:45, 06:00, 11:00, 13:30, 23:59 UTC).

**Class to sweep (routed to QA, not urgent).** Any test that reads the wall clock and branches on it
is a test that mostly does not run. Worth a grep for `todaysWindows()`/`Date.now()`-shaped branching
with an early `return` in the suite.

---

## 2026-09-07 · QA · P3 (flake, unowned) — `F18-2` stale-carry assertion failed once in three runs

While gating the b231 clock fix I ran the full suite three times (twice with the fix, once on
baseline). `F18-2: a reconcile RESUMES the carried fight instead of restarting the foe` failed in
exactly ONE of the three, on the stale-carry leg:

    a carry for ANOTHER monster was applied to this one

i.e. after `stopCombat()` + `reconcileActivityPointer({kind:'combat',id:'dragon'}, {monster:'goblin',
hp:5, kills:99})` the dragon was still on ≤5 HP instead of being restarted at the catalogue 520. It
did NOT reproduce on the two runs either side, including the run with the identical build, so it is
timing-dependent — the most likely shape is a combat tick or a deferred render from the preceding leg
landing between `stopCombat()` and the reconcile, so `startCombat()` sees a fight it thinks is
already running and does not reset `monsterHp`.

NOT caused by the b231 change (the b231 test restores skew, pledge, muster state and the tab, and the
run WITH the change was green). Two of three runs green is not a verdict either way — this needs a
loop, not another single sample. Routed to **QA** to reproduce under repetition, and to **Systems
Engineer** if the root cause is `startCombat()`/`stopCombat()` racing a tick rather than the test.
A flaky guard on the fight-carry column is worth killing: that column is what stops a settle throwing
away a boss fight.

Also standing red in every run, unrelated and already known: `2026-09-06: the market backend opens no
Realtime channel` — "the Supabase market backend is not published — this test would pass vacuously".

---

## 2026-09-07 · QA · **P1** — the welcome-back receipt is under-reported on the server path: SIX honesty fields the renderers read are never sent

Found while re-pointing the 31 away tests off the deleted local engine (b515). Not a b515
regression — b515 only removed the client-side simulation that was FILLING these fields inside the
test harness, which is what had been masking a live gap since the b454 accrual cutover. On a real
signed-in device the local path never ran either (the b353 switch defaulted ON), so this has been
the player-facing behaviour for ~60 builds.

**THE GAP, measured on the shipped bytes.** `supabase/functions/hr-accrue/index.ts` builds the
`away:` payload (~line 1163) out of exactly 23 keys:

    grantMs capped awayMs paidMs unpaidMs windowFrom windowTo tickMs kills crits died diedTo
    autoEat foodEaten blessed buffsPaused featuredMs featuredDropMult gold xp items levelUps events

`src/net/accrue.js summaryFromAway` — the ONE translator from that payload to
`G.lastOfflineSummary` — reads, and therefore silently zeroes:

| field | what the renderer does with it | what the player sees today |
|---|---|---|
| `deaths` | `home-dashboard.js` "fell N times" | always 0 |
| `recoverMs` | "8m spent recovering" | always 0 |
| `recoverRemainingMs` | "still 1:47 to go" | always 0 |
| `recoverLadder[]` | the ladder as CHARGED, one entry per fall | always empty |
| `burnt` | `legacy.js` "· N burnt on the fire" | hardcoded `burnt: 0` in summaryFromAway |
| `buffPaidMs` / `buffsExpired[]` | AWAY-9's coverage report | 0 / empty |

…and `stoppedBy` / `stoppedById` are read by **four** client sites
(`home-dashboard.js` :531 :536 :625 :758, `legacy.js` :14295 :14298 :14392) and are neither sent by
the server NOR copied by `summaryFromAway`. The engine HAS them — `accrual.js` :3158 journals
`meta.stopped` / `meta.out_of` into `game_events`, and the artisan/gather summaries carry
`stoppedBy` + `stoppedById` — they are dropped at the response boundary.

**WHY THIS IS A P1 AND NOT A COSMETIC.** It is the b345 bug, restored in full, on the only path
that runs:

  · Starter cook, 8 Raw Shrimp on `cook_shrimp`, away 8h. The run earns for ~31 SECONDS
    (0.107% of the night) and then the bag is empty. The card and the toast report eight hours of
    honest pay and say nothing about the stop. b345 exists because a designer hit exactly this and
    could not tell why the night was empty.
  · Recovery rev.2 is the headline first-night mechanic and its whole player-facing surface is the
    death/recovery rows. On a server-stated receipt they render as "0 deaths", so a night that ended
    four falls in looks identical to one that ran clean.

**REPRO (no account needed).** In the console on any build:
`HearthriseAccrual.summaryFromAway({grantMs:3.6e6, kills:1, deaths:4, recoverMs:480000, burnt:11,
stoppedBy:'supplies', stoppedById:'shrimp'}, {version:1})` → `deaths:4, recoverMs:480000` survive
(they ARE read), but `burnt:0` and no `stoppedBy` at all. Then check `index.ts`: the server never
puts `deaths`/`recoverMs`/`burnt`/`stoppedBy` on the wire in the first place, so on a real envelope
every one of them is the default.

**DISPOSITION — routed, NOT fixed here.** Two halves and both are outside the QA lane:
  1. **Backend / Systems (edge):** add `stoppedBy`, `stoppedById`, `deaths`, `recoverMs`,
     `recoverRemainingMs`, `recoverLadder`, `burnt`, `buffPaidMs`, `buffsExpired` to the `away`
     payload in `index.ts`. `out.summary` already holds all of them.
  2. **Systems (client):** `summaryFromAway` must carry `stoppedBy`/`stoppedById` through and stop
     hardcoding `burnt: 0`. A client read alone changes nothing — it needs (1).
Requires an edge redeploy; it is a receipt/telemetry surface, not a value movement, so it is not a
Security-GO surface on its own.

**TEST COVERAGE, stated honestly.** `B345-1` is re-pointed so that the two halves it CAN still hold
are held — the ENGINE states the stop (`simulateArtisanSpan` → `stoppedBy:'supplies'`,
`stoppedById:'shrimp'`, `paidMs === 8 × interval`) and the THREE SURFACES render it when the receipt
carries it (toast / away card / welcome modal — b345's own M2, M3 and M4 mutations). What is NOT
covered, and is named in the test where a reader will meet it, is the WIRE between them. Closing
that gap should land with a test that drives `applyServerEnvelope` on a real envelope and asserts
the card names the stop — which is red today and is the reason this entry exists.

### …and what changed while filing it (same entry, 2026-09-07)

**FIXED HERE (client half, `src/net/accrue.js summaryFromAway`).** Seven fields the translator was
dropping now come off the payload, stated and never inferred:
`paidMs`, `burnt` (was a hardcoded `0`), `stoppedBy`, `stoppedById`, `stoppedSkill`,
`stoppedPerHour`. Each is read by a shipped renderer (`home-dashboard.js` :524 :531 :536 :758,
`legacy.js` :14295 :14298) and each was reaching them as `undefined`. Guarded by `B345-1`, which now
drives the real `simulateArtisanSpan` → `applyServerEnvelope` → `summaryFromAway` chain and asserts
the away card names the bench, the item, the span that earned and the consumption rate.
`deaths` / `recoverMs` / `recoverRemainingMs` / `recoverLadder` were already read correctly and are
guarded by the re-pointed `b341`.

**STILL OPEN, and both need an owner:**

1. **P1 · Backend (edge) — the payload.** `hr-accrue/index.ts` (~1163) still does not SEND
   `stoppedBy`, `stoppedById`, `stoppedSkill`, `stoppedPerHour`, `burnt`, `deaths`, `recoverMs`,
   `recoverRemainingMs`, `recoverLadder`, `buffPaidMs` or `buffsExpired`. `out.summary` holds every
   one of them. Until this ships the client fix above degrades honestly (says nothing) instead of
   dishonestly (claims a full night) — but the player still cannot see why an empty night was empty.
   Needs an edge redeploy; no DB change, no value movement, so not a Security-GO surface on its own.

2. **P2 · Systems + Game Designer — b515 deleted the b345 STOP TOAST and the rev.2 fall/recovery
   toast, with no replacement.** `7c84c111` removed processOffline's local receipt block, which was
   the only code that produced *"Cooking ran out of Raw Shrimp 31s in; the remaining 7h 59m paid
   nothing."* and *"…fell 3× and got back up, 6m spent recovering."* The server-path toast is
   `accrue.js receiptSentence` and it has never had either clause — for a stopped night it prints
   *"⏰ Away 8h — the server credited +8 items, +174 XP, +0 gold"*, which is verbatim the sentence
   b345 exists to have deleted. It needs a `skillLabel`/`itemLabel` injection beside the existing
   `foeLabel` (the module is pure and must not reach for catalogues). Named in `B345-1` where the
   assertion used to be, so it cannot be forgotten quietly. On LIVE nothing regressed — the deleted
   toast only ever fired on the client-authored path, which no signed-in device took — so this is
   "the good toast has never shipped on the path that runs", not "b515 broke a live surface".

3. **P2 · Systems — the welcome-back receipt does not survive a reload.** `lastOfflineSummary` is
   not on `RESIDUE_FIELDS` and is not projected by `hr_state_of`, and with the local blob retired
   there is nothing else carrying it. The absence is already paid, so no new away envelope rebuilds
   it: the "durable" away card is a session surface. Either it joins the residue or the copy should
   stop calling itself durable. `B345-1`'s round-trip assertion is retired against this entry.

---

## 2026-09-07 · QA · **P2** — b313 is back on the path that runs: a server-stated companion level-up leaves a stale doll

Found while re-pointing the companion tests off `pinClientAuthoritative`. Same shape as the receipt
entry above and, again, not a b515 regression on LIVE — b515 only removed the client-side
implementation that had been masking it inside the harness.

**THE ORIGINAL BUG (paione, b313).** The equipment doll's Companion pane is only rebuilt when the
doll is, so after a pet LEVELS UP the pane kept showing the old level and stats while inventory and
combat — which read the live bonus on every call — already showed the higher numbers. The fix was a
`refreshAllDolls()` (and a `renderStable()`) on the level change inside
`src/features/companions.js awardCompanionXp`.

**WHY IT IS BACK.** `awardCompanionXp` returns on its first two lines
(`COMPANION_XP_SERVER_BACKED`, then `blobRetired()` — which b515 made the literal `true`), so the
level-up branch and its repaint are UNREACHABLE for every caller. The level now arrives through
`accrue.js reconcileCompanions`, which rebuilds `G.companions.xp` from the envelope and repaints
nothing. Its caller `applyServerEnvelope` calls `refreshAll()`, which is `updateTopbar()` plus the
ACTIVE TAB's renderer (legacy.js :7377) and never touches the dolls.

**REPRO.** Equip a pet one XP shy of a level. Let a settle land that crosses it. Inventory and combat
show the new bonus; the Companion pane on the equipment doll still says the old level until
something else rebuilds the doll.

**DISPOSITION — routed to Systems.** The level-up repaint belongs on the reconcile: compare the
per-id level before/after inside `reconcileCompanions` (or in `applyServerEnvelope` around it) and
fire the same two calls `awardCompanionXp` used to. `awardCompanionXp`'s now-unreachable level-up
branch should go with it rather than being left as a second implementation.

**TEST COVERAGE.** `b313` is re-pointed to assert what IS live — the client authors no companion XP,
and a server-stated level change moves the live bonus that inventory and combat read — with the
repaint gap named in the test where a reader will meet it. It is not asserted, because asserting a
repaint nothing performs is a red that teaches the next reader to delete the assertion.

### Also, same sweep · **P3** — two orphans b515 left behind

`window.simulateAwayCombat` (legacy.js ~6386) and `withOfflineReplay`/`_offlineReplay` have no
production caller now: `processOffline`'s local replay was their only one. `simulateAwayCombat` is a
~55-line wrapper over `simulateSpan` that several tests were still driving, which is coverage of dead
code — the re-pointed away tests drive `simulateSpan` directly instead. `window._applyCatchup`
(legacy.js :15125) is worse than orphaned: it calls `addXp`/`addItem` off a client-side ESTIMATE, so
it is a loaded gun with no trigger — the injector that used to call it was deleted in b342 and the
b214 double-pay is exactly what re-attaching it would recreate. All three should be deleted rather
than left unreferenced; `tests/dead-exports.mjs` is the natural home for the guard.

---

## 2026-09-07 · QA · **P1 (LIVE, player-visible)** — a room or property purchase never shows as owned on its own answer: `applyGoldEnvelope` drops `progress`

**⚠ THIS ONE IS FIXED IN THIS BRANCH (one line, `src/net/gold.js`), and it sits on the gold-verb
path, so it wants a Systems read and a Security glance before it ships even though it moves no
value.** Filed here in full because the fix is small and the reasoning is not.

**THE DEFECT.** `src/net/gold.js applyGoldEnvelope` ended with:

    window.HearthriseRecord.applyRecord(G, env);        // env = envelopeOf(body)

`envelopeOf()` deliberately narrows a verb answer to what the BALANCE applier needs —
`{ok, version, now, state, skills, inventory, equipment}`. `progress` is not on that list. But
`progress` is *how a room rung and a property tier travel*: `hr_state_of` returns
`progress[] = {kind:'unlock', key:'room:<id>', value:<rung>}` verbatim (2026-08-11-apply-engine.sql
~254), `hr_unlock_buy`'s answer is `{...res}` so it carries it, and `record.js pickRooms` is its only
reader. So the rung was stripped one line before the only function that could have applied it.

**WHY THAT IS b227's DOUBLE-BUILD REPORT, RESTORED BY OMISSION.** b500 moved the rung write to the
server on purpose — `upgradeRoom` sends `room.<id>.<rung>` and, under the armed rooms record,
`clientMayWriteRecordField('rooms')` is false so it advances NOTHING locally ("the rung advances ONLY
on the server's ok"). The ok arrives, the gold moves, the toast says *"the Forge is yours"* — and the
rung stays UNKNOWN, so `renderHouse` keeps drawing **Build** at the next price. A player who taps
again inside that window buys the NEXT rung. The window closes only when an unrelated `hr_load` or a
90-second settle happens to carry a full envelope, so it is up to ~90 seconds of a lit Build button
on a room that has already been paid for. That is the exact report b227 exists to guard, and the
guard could not see it because the test was running client-authoritative and writing `G.rooms`
itself.

**THE FIX.** Pass the BODY, falling back to `env` when the body is not an object:

    const forRecord = (body && typeof body === 'object' && !Array.isArray(body)) ? body : env;
    window.HearthriseRecord.applyRecord(G, forRecord);

`body` is a superset of `env` — same `version`, same `state`, same `skills` — so this is strictly
more of what the server said, never a different reading of it, and `applyRecord`'s own
`decodeRecord` re-validates and stays monotonic on `version`. It cannot mint: `pickRooms` reads the
server's own rows and the client supplies nothing.

**MUTATION PROVEN.** Reverting the line to `const forRecord = env;` turns
`b227 regression: building a room repaints the House` red with *"the build did not land"*; restoring
it turns it green. The test drives the real `upgradeRoom` against a stubbed transport, asserts the
intent is exactly one `unlock_buy` naming `room.forge.1` with no price field, and reads the balance
back as the SERVER's number (deliberately not `before - 800`, so it cannot pass on a client debit).

**ROUTED:** Systems Engineer to review the applier change; Security for a glance because it is on the
gold-verb path (it is an APPLY-what-the-server-sent change, not a value movement). Worth checking
whether any other verb answer carries a field `envelopeOf` drops — `farm`, `companions` and
`hero_slots` are all on `hr_state_of` and all reconciled elsewhere, so `progress` may not be the only
one.

---

## 2026-09-12 — QA (lane/harden-recover17-slot-switch): the b372 quiesce hole the mutation proof uncovered

**THE TWO REDS ARE FIXED IN THIS LANE** (RECOVER-17 asserted a hydration record.js and accrue.js both
forbid, green only on RECOVER-16's leaked module-local; `slot-switch --mutate` could not see the
quiesce latch because b515 deleted the SAVE_KEY write it was watching). Both now carry mutation
proofs. The three findings below are NOT mine to fix.

**P3 — THE RESIDUE PUT IS NOT COVERED BY LAYER 2 OF THE b372 DEFENCE (route: Systems Engineer).**
The switch quiesce has two layers in `src/net/sync.js`: `snapshotIfDue()` refuses to START a send
while quiesced, and `ownerSlotForLiveG()` addresses one already in flight to the OUTGOING slot.
Layer 2 only reaches `buildSnapshotRequest` (game_saves). The residue PUT that replaced the blob is
addressed by `putClientState(patch, { pinnedSlot: config.slot })` -> `buildClientStatePutRequest` ->
`resolveActiveSlot(pinnedSlot)`, which reads `HearthriseProfile.activeSlot()` LIVE, and `config.slot`
is null in production (auth.js pins nothing). So a cadence `snapshotIfDue(false,false)` parked on
`await fetchClaimRow()` when a switch lands has ALREADY passed the quiesce gate, and builds its body
afterwards against the INCOMING slot — the outgoing hero's residue upserted onto the target hero's
`client_state` row. Narrow (needs a stale claim view plus a switch inside that one network read) and
it cannot touch authority fields, but it is the class b372 exists for. Suggested fix, one line, in
the lane that owns sync.js: pass `pinnedSlot: ownerSlotForLiveG(config.slot)`, or re-test
`switchQuiesced()` after the await — with a regression test that parks the claim read then switches.

**P3 — DEAD CODE IN src/legacy.js (route: Systems Engineer).** `_switchQuiesced()` (line ~824) and
`_activeSaveSlot()` (line ~830) have ZERO callers since b515 emptied `saveLocal()`; they are the
blob-era readers of the latch, and their header still describes them as live. Delete both with the
retirement, or the next reader will believe legacy.js still defends that write.

**P4 — ONE IN-PAGE ASSERTION IS NOW VACUOUS (noted; header corrected in this lane).** In the in-page
`b372: a hero-slot switch cannot clone the outgoing character...` test, `during.save === null` cannot
fail any more (nothing writes SAVE_KEY). Its live assertion is `during.snapSlot === 0`. The header's
mutation recipe pointed at the `saveLocal` line b515 deleted; it now names `tests/slot-switch.mjs`,
which watches the residue PUT instead. The assertion stays: a blob write re-appearing is still worth
catching.

**P3 — `player_state_buffs_sane` PINS NO ELEMENT SHAPE (route: Backend, a segments follow-up).**
The CHECK asserts `jsonb_typeof(buffs) = 'array'` and a length bound, and nothing else: an element
may carry no `type`, a non-numeric `magnitude`, or an `until` that is not timestamptz-castable. Three
consequences, all latent rather than live today — `hr_item_buffs.type` is NOT NULL and is the only
source of a segment's type, segments are built only by hr_apply's own
`jsonb_build_object('type', v_buff_type, ...)`, no delta key can post a queue, and production carries
zero malformed entries:
  - a typeless entry is the ONE row on which the old and new §2c rebuild predicates differ (3VL:
    `NULL or true` keeps it, `NULL or (NULL and true)` drops it). Security found this on 96f6cfb1;
    the new form is the fail-closed side, and 2026-09-13-buff-segments-predicate.sql §4(b2) now
    asserts the divergence AND re-asserts `hr_item_buffs.type NOT NULL` as the reachability bound.
  - `(e.v->>'until')::timestamptz` inside hr_apply would raise 22007 on a garbage expiry, landing in
    the bad_delta handler and refusing the player's whole settle.
  - `src/core/buffs.js buffQueueFromServer` already drops what it cannot pay, so the ENGINE is safe;
    it is the SQL side that would raise rather than ignore.
The fix belongs to a segments follow-up, not to a predicate convergence: a CHECK requiring every
element to carry a non-null text `type`, a numeric `magnitude` and a castable `until` — written so it
can be evaluated with `pg_get_expr` at a good and a bad element, the way
`player_state_consec_falls_sane` is fired in 2026-09-07-retreat.sql §4(a-iii).


## 2026-09-13 - Art Director: two findings from the emoji-as-icon red (lane b544)

**P1 (fixed, 94c6d401) - the art pin was red on `origin/main` too; `next` did not introduce it.**
Measured, not inferred: `node tests/run-smoke.mjs --only "emoji-as-icon" --url http://127.0.0.1:8232/index.html`
against a server holding a `git archive origin/main` export fails with the SAME single offender.
`index.html`'s `#combat-area` seed empty state has carried a literal crossed-swords emoji since
e3029522; `renderCombat` overwrites that node on its first repaint, which is why it survived every
emoji purge. With the War Table as the default combat view the Fight view (`.fs-view`) is
`display:none` and that repaint never runs, so the emoji sits in the live DOM. It is never on screen
(the whole ancestor chain measures 0px high) - but the pin is a DOM pin and is right to be.
THE CLASS: any emoji baked into `index.html` because "a renderer overwrites it anyway" becomes a
live-DOM emoji the moment that renderer stops being reached. `[data-hr-glyph]` +
`paintSeedGlyphs()` in `src/features/icon-set.js` is now how a static seed asks for an icon, and an
unknown key leaves the host EMPTY - the `_hrGly` fail-safe, so a missing icon cannot regress into a
pictograph. The seed emoji still in index.html are the `.bn-btn` / `.tap` nav ones, which `paintNav`
genuinely does overwrite at boot.

**P2 (route: QA) - COMBAT-UI-22/23 flaked once under `--only "combat"`.** One run on this branch
reported `222/225, failed 2` (COMBAT-UI-22 "only real combat drops reach Drops this fight",
COMBAT-UI-23 "a REAL kill declares its drops end to end"). The same filter against a `git archive
HEAD` export (this branch WITHOUT the fix) gave `224/225, failed 0`; a re-run on this branch gave
`224/225, failed 0`; `--only "COMBAT-UI-2"` in isolation gave `6/6`. Both tests start a real fight
and sample the loot ledger, so leftover fight state from an earlier test is the likely source.
Reported rather than pocketed: by CLAUDE.md section 4 a flake is a P1 to be fixed at its source, and
re-running until green is exactly what that rule forbids. Nothing in 94c6d401 touches the ledger.

---

## 2026-09-14 — QA, lane `no-client-copy-of-projection`: what the new guard found on today's tree

The guard asks the REPLAYED `hr_state_of` for its real key set (26 top-level + 36 `state`) and maps
every key to the client field and the reader that owns it. Four projections had no honest client
half. Executed evidence, not inference — `bootReplay()` + `select public.hr_state_of(...)`.

**P1 (FIXED IN THIS LANE) — the weapon enchant was never adopted from an envelope.**
`hr_state_of` builds `'enchant', coalesce(v_st.enchant,'{}')` as a SIBLING of `'state'`, and
`hr_apply` returns `hr_state_of`'s envelope verbatim. `applyEnvelopeState` (src/net/accrue.js) read
`res.state.enchant`, which is `undefined` on every envelope the game has ever applied — so the block
never ran. `G.enchant` is not on `RESIDUE_FIELDS`, so the enchant a player paid runes for vanished
from the browser on the next reload while the server kept computing away combat with it: the badge
disappears and `equipmentStats()` predicts damage the realm does not agree with. §6, exactly.
Regression: ELEM-5b (proved red against the old read, green with the fix). `enchant` also added to
`snapshotG` — ELEM-5 has been assigning it with no restore.

**P2 (route: the recipe-learn lane, client half) — `unlocked_recipes` is projected and read by
NOTHING.** Landed 2026-09-14 (`hr_recipes_of`). `legacy.js gateOk()` and `recipe-book.js` still gate
the craft on the residue copy `G.unlockedRecipes` (13 raw reads, now ratcheted). Residue-ahead: the
realm can learn a recipe the browser keeps locked, and the browser can offer one the realm refuses.

**P2 (route: the gem-unlock-buy lane, client half) — `reconcileGemUnlocks` does not exist.**
`legacy.js` documents it by name as what lands `G._gemUnlocks`; no such function is in `src/`. So
`ownsGemUnlock()` falls back to the residue (`ownedThemes`/`ownedCosmetics`) forever and the
projection that landed today is unread. (The grandfather-seeding warning in `src/net/gem-sites.js`
still applies the day it IS read.)

**P3 (route: systems-engineer) — `state.tool_carry` is projected and unread.** `G.toolCarry` is a
client-owned fractional gather carry a reload rewinds while the server holds its own. Bounded < 1
item per tool by construction, so P3, not P1.

All four are pinned: the guard's OWED list is a ratchet at 3 and may only fall, and every raw
`G.<field>` read of a split field in `src/render`, `src/features` and `src/legacy.js` is counted
(streak 26, unlockedRecipes 13, toolCarry 5, autoActions 5 ...) and may only fall. A NEW projection
without a client reader is red on the day the migration is written.

**Not ruled out:** the raw-read ratchet excludes each reader's OWN module, so `ownedThemes` /
`renownHigh` pin at 0 only because `legacy.js` / `renown.js` are their reader files. And
`streak-chip.js` still ADVANCES `G.streak.count` on a client clock — the guard freezes the read
count, it does not yet forbid the client-authored write.

## 2026-09-16 · QA · buys = 0 is DEMAND, not a break — plus two pre-existing reds on set/b548

**Buys = 0 (2026-09-16/17): no client-side break found.** The verb was not renamed: the edge still
journals `kind:'shop'`, `intent:'shop_buy:<offer>'` (`supabase/functions/hr-accrue/shop-buy.js:103-104`)
and `tools/vitals.mjs:57` still counts exactly that, so a real buy is still visible. Every one of the
32 shop rows (`SEED_SHOP`/`EQUIP_SHOP`, `src/legacy.js:553-554`) resolves through `resolvePurchase`
(`src/net/gold.js:228`) to a real offer — 0 unsendable, so no gesture dies at the one client-side
step the journal cannot see, and `offerByItem` drops 0 offers to ambiguity. The ledger's
`kind='shop'` path was ALIVE on 2026-09-16 (`rooms = 4`, i.e. `unlock_buy:room.*` rows).
**Not ruled out:** a live buy on the QA account — the smoke suite signs in with the harness against
its own static server, and the only live-intent tool (`tools/probe-intent.mjs:50`) prompts for a
password I do not have and must not enter. One live buy would close this in a minute.

**Fail-closed affordability is the one remaining candidate and it is BY DESIGN:** `gold` is
server-of-record, so `balanceOf` returns UNKNOWN whenever the record has no gold
(`src/net/balance.js:111-121`), `balCanAfford` refuses (`src/legacy.js:10399`) and
`src/render/shop.js:274,306` renders every Buy button `disabled`. Correct (a player is never told a
lie about their gold), but a player in that state presses nothing and the server sees nothing —
worth a telemetry line if buys stay flat: a DISABLED shop is indistinguishable from an empty one.

**P3 · the desktop-mode banner covers the gold readout — but ONLY in the state it fires in.**
Measured on set/b548 with real Playwright device contexts: at 852x393 and 922x423 in the visual-qa
harness environment (no touch, desktop UA, dpr 1) AND on a REAL landscape phone (Android UA, dpr
2.75, hasTouch) the predicate is FALSE and no banner is built. It fires only with Desktop Site ON
(touch + desktop UA + dpr 1 + innerWidth >= 820), which is the state it exists for — and there it is
91px tall at `top:0` and overlaps `#top-gold` / `#top-gems` by 17px and `.topbar` by 40px
(`src/desktop-mode-detector.js:96-104`). So the Art Director's "every landscape screen" reading is
their own environment, not set/b548's harness (the committed `docs/reports/visual-qa/findings.json`
on set/b548 contains zero `under-fixed-bar` findings); the DEFECT they name is real in the fire
state — push the app down or dock the banner at the bottom, it must not cover gold.

**P1 (release gate, not mine) · `node tests/run-smoke.mjs` on set/b548 = EXIT 1**, 1302/1315 passed,
0 test failures, 0 runtime errors, 13 skipped — red on two GUARDS, both pre-existing:
(1) `2026-09-14-hr-state-of-restatement.sql` is not on `HR_STATE_OF_CHAIN` in
`tests/run-sql-tests.mjs` (route: Backend / the lane that applied it);
(2) the edge payload guard — deployed `hr-accrue` reports `e33b8b8e…`, this repo packs to
`66d7614e…`, so hr-accrue needs a redeploy before the cut (route: Coordinator).

**settle_first ×27/×14 on `hr_credit_combat_xp`, one character:** expected ordering, with a real
cost. The server refuses the credit when the settle watermark is more than 180s stale
(`supabase/migrations/2026-09-09-combat-xp-settle-first.sql:212-214`) and the client then DROPS the
pending attended XP (`src/legacy.js:4386`) because the away settle owns that window. No XP is lost
outright — the watermark never moved, so the next settle still pays that window — but it pays it by
SIMULATION, which by the client's own comment "prices this window UNATTENDED and undercounts 60-99%"
(`src/legacy.js:3606-3610`). Note the asymmetry: the boot path drops its snapshot only after a
CONFIRMED `accrued`/`nothing` (`src/net/accrue.js:535-538`), the settle_first path drops on the
refusal alone. So 27 refusals in a day = up to 27 windows of attended combat repriced as away, on
one character whose accrual cadence lagged >180s (a backgrounded tab throttles the timers). Routed
to Systems as the attended-settle-gap class, P2 — not an XP-credit loss.

## 2026-09-16 · Art Director · the landscape destination rail has no scroll affordance (P2, open)

Found while clearing b548's desktop rail clips. On a landscape phone the six War Table destinations
are a sideways-scrolling chip rail: the panel shows four, and Clan Raid + World Event sit past the
panel edge with nothing on screen that says they are there. The visual gate reports them as six
`clipped-by-parent` P1s on landscape/combat; they are NOT clipping bugs and I did not widen the
gate's EXCLUDE to silence them, because the underlying complaint - two destinations a player cannot
discover - is real.

Why b548 did not fix it, measured rather than argued: the chip's height floor is b285's 40px thumb
target on its button plus a 46px glyph, so a chip is ~112px tall. Two rows of three costs 229px of a
393px-tall screen; one row of six at 123px wide breaks "The Hollow Regent" over four lines and costs
MORE height than it saves. Neither is shippable, so the scroller stays.

The cheap fix is an affordance, not a relayout: an edge fade (mask-image) or a persistent scroll
indicator on `.wt-dest-rail` under the max-height:560 block, so the rail reads as scrollable. Worth
one slice; also worth asking the gate's owner whether `clipped-by-parent` should stop its ancestor
walk at the first ancestor that is scrollable in the offending axis, since scrolled-out content of an
`overflow-x:auto` rail is reachable by definition.

Second finding, same pass: `#panel-combat .wtd-img { width:20px; height:20px }` and
`.wt-dest footer .btn { min-height:18px }` inside the max-height:560 block are both overridden by a
higher-specificity rule elsewhere (measured 46px and 40px live). The button's 40px is b285's thumb
target and is correct; the 46px glyph is not intentional and is half the landscape chip's height.
Whoever takes the affordance slice should take that with it.


## 2026-09-18 · art-director · A visual-gate finding can be a REACHABILITY question, not a defect

`tests/visual-qa.mjs`'s clip walk climbed to the first `overflow:hidden` ancestor and called any
horizontal escape a clip. On the landscape War Table that produced eight P1s blaming `.panel` for
text a player reaches by swiping: the chips live in an `overflow-x:auto` rail that is genuinely
scrolled (776px box, 1120px scrollWidth at 852x393, measured). The walk now stops at a real
scroller and the container carries a new P2 `scroller-no-affordance` instead. If a future finding
reads "cut by .panel" on a rail, measure the rail's scrollWidth before believing it.

## 2026-09-18 · art-director · b548's rail-containment assertions are VACUOUS inside the suite

`b548: War Table destinations fit their rail and never trim a name` measures rects on `#panel-combat`
without making the panel active. In the headless suite the panel is hidden, every
`getBoundingClientRect()` is 0, and `rail.scrollWidth <= rail.clientWidth` is trivially 0<=0. The
name/wrap half of that test is real (computed styles resolve on a hidden element); the CONTAINMENT
half proves nothing where it runs. Any test that measures geometry must `showTab()` the screen first
and skip loudly if it did not paint - both b550 rail tests do. Whoever next touches that test should
give it the same treatment.

## 2026-10-03 · game-designer · the bag paints TWO class strips with the same eleven icons (handoff: Art Director)

Played first-30 on b560 (desktop 1440×900 and 922×423): the bag shows the standing loot filter
(`.invc-lootfilter`, now labelled "Show", multi-select, persisted) and directly under it the momentary
category strip (`.invc-cat-btn`, icon-only, scratch). Same classes, same glyphs, stacked; at 922×423
both rows are icon-only circles/squares and a new player cannot tell which one they pressed or why
there are two. Mechanics are fine; it reads badly. Ask: merge into one strip (tap = lens, long-press
or a pin = standing) or visibly separate them. Not changed in lane/b562-first-30-polish (UI design).

## 2026-10-03 · art-director · phoneFrame's "theme face" is the OS fallback, never Alegreya

`phoneFrame()` copies `cssRules` into an iframe; the Google Fonts sheet is cross-origin, so its
@font-face rules are skipped and every frame-measured layout runs in the OS fallback: Segoe UI on
Tyler's PC, DejaVu Sans on the CI runner (~18% wider). A fit test green locally can be red on GitHub
for that reason alone (b562 FIGHT-PHONE-DENSITY). Any layout test measured in a frame should also run
a forced wide face (`font-family: Verdana, "DejaVu Sans"`) the way FIGHT-STATUS-VERB-1 does.

## 2026-10-03 · art-director · the XP chip is the only bar chip with no glyph anchor (P3)

At the bar's `short` fit step every chip reads glyph + value except XP, so at 922x423 the kills chip
and the XP chip run together: "1,234 STR 72 · 45,678 to go" - the inter-chip gap (6px) is narrower
than the XP chip's own " · " separator, so proximity groups the wrong things. Not changed in
lane/b562-combat-strip-polish (scope: clipping). Candidate fix: the skill's own atlas glyph replaces
"STR" at `short` (narrower than the word), after checking it does not read as the kills sword.

RESOLVED 2026-10-04 in lane/b562-combat-strip-polish (Game Designer ruling 3): at `short` the XP chip's
"STR" is the skill's own atlas glyph (the fist for Strength; it does not read as the kills sword),
level kept gold-bold, title/label "Strength 98 · 1,228,825 XP to go"; no glyph keeps the letters.

## 2026-10-04 · art-director · the FIGHT-PHONE-DENSITY "flake" was a retired button racing the boot (FIXED)

Not a flake. Measured on 8 fresh loads with a layout dump: on 2 of them the Fight screen's stance
block carried an extra 44px "Events" row, pushing the action bar 48px down and the food row out of
the arena card at 922x423 (410 vs 405). `nav-consolidation.js` injected the b362-retired combat
Events shortcut into the style ribbon whenever its boot pass ran before `combat-screens.js` built
`.cbt-views`, and deliberately KEPT a ribbon copy afterwards. Players on a slow boot saw it too.
The injector and its two dead CSS blocks are deleted; FIGHT-EVENTS-SHORTCUT-1 replays the slow boot
on a stand-in panel and fails by name on the old code. FIGHT-PHONE-DENSITY: 30/30 fresh pages green.
Lesson for every "N in 21" layout flake: dump the card's subtree on a passing and a failing load and
diff them before touching a threshold.

## 2026-10-04 · art-director · Game Designer rulings 4 and 5 (Quartermaster buy lock, Sell All) are unowned (handoff: Systems Engineer)

The 2026-10-03 rulings that came with the combat-bar give-way also decided two shop behaviours this
lane did not implement (scope: the bar). 4: the Quartermaster row's button is disabled and reads
"Buying…" from the press until that buy's envelope or refusal returns (no timer floor; one press per
confirmed buy). 5: "Sell All 37 · 74g" sells the stack the server last confirmed, never a predicted
count; unconfirmed reads "Sell All · counting…" (disabled, title "Not counted yet — the realm is
still counting your bag"); the receipt reports what the server sold. Owner: systems-engineer (client
intent + projection); the server half of 5 (sell-by-confirmed-quantity) may need backend-architect.

## 2026-10-10 · art-director · three things found while merging the records into the Journal

1. `window.activeTab` does not exist — legacy.js keeps `let activeTab` private. Every smoke test that
   saved `const prevTab = window.activeTab` and restored it has been restoring `undefined` (falls back to
   'profile'). The menu reads the open screen from the DOM (`main .panel.active`), the one truth every
   module can see.
2. The Collection Log's Four Hearthfinds section rendered UNSTYLED on any session where no Hearthfind
   reveal had opened first (`collectionSection` never called hearthfind's `ensureStyle`): icons stacked
   over text, and the `.rr-unique` rarity glow ringed every UNFOUND row in teal. Fixed (ensureStyle +
   `.miss{box-shadow:none}`).
3. The bestiary's `×` count and the drop table's "N slain" fell back to `G.bestiary` (client residue)
   when the server count was 0/unknown, and the Collection Log's "% complete" read `G.collection` /
   `G.bestiary`. The Journal prints the server's counts (`HearthriseTrophies`, `serverStats()`) or the
   pending dash; JOURNAL-SERVER-1 pins it.

## 2026-10-11 · art-director · "uneven squares" was three causes, only one of them CSS (lane/b568-even-recipe-cards)
1. Heights: `.act-grid{align-items:start}` (art-direction.css) plus a lock line only locked cards had.
   Measured 194 vs 222.6 vs 247px in one Smelting row. Cards are now fixed slots (art box, name, meta,
   two-line inputs, one pinned status line) and rows stretch.
2. Icon size: every icon BOX was already equal; the sprite canvases are not (copper ingot fills ~70% of
   256px, iron fills all of 128px). Fixed by an alpha-bbox crop via `object-view-box`, sized on the long
   axis. A letterboxed view box still paints the cropped pixels, so `object-fit:contain` alone is wrong.
3. Widths: grid tracks were equal (226.5px); `auto-fit` made one-card lanes (Castle Stores) full-width.
   Now `auto-fill`.

## 2026-10-14 · art-director · the v3 mockup defects were all measurable in the pixels (lane/w2-world-art)
Run against the v3 raws, `tools/world-art/validate.mjs` names each defect the feedback named: the v3
chest is 27 px tall (box budget 20) with 17 px under its contact row, the strongbox rests on 8 of its
28 columns, four fresh PixelLab chests came back corner-on (iso-corner), the skull is 23 px (small budget 12), barrels 35 px (24-28), the bush and oak
carry baked ground. "Characters look huge" was the v3 hero at 50 px; at size 40 the v3 generator draws
36 px. Three measuring lessons:
1. **A unit stands on its feet, a prop on its base.** The "widest row near the bottom" contact rule is
   right for chests and wrong for a side-on rat (the belly is wider than the paws): units use the lowest
   row two columns bottom out on; props the widest; legged furniture and posts their feet.
2. **Measure the mass, not the box.** A 3x3 opening drops blades, tails and antennae, so a sword does not
   inflate the hero's body and a tail does not inflate a rat. Line art (webs, decals) has no mass and is
   measured on its box; fliers on their narrower extent (spread wings are their sword).
3. **Iso is a shape, not a size.** A corner-on box still rests >40% of its width within 2 px of its
   lowest row (2:1 stairs). The tell is the underside: one short run at the middle and a straight stair
   of 1-3 px steps climbing >=3 rows on both sides. Barrels (long bottom run) and footed chests (two
   runs) pass.
PixelLab: standard quadrupeds draw south == north (one overhead view, head up); the building kit returns
muddy 2-tile walls in its own projection (unused); map objects bake a grass patch under trees; a Pro Flash
door asked for at 28x52 came back 32 px tall. Compressed PNG bytes differ by zlib build, so the drift
guard compares decoded pixels (sha256 of RGBA), never file bytes.

### 2026-10-14 · lane/b-palette-trial (Art Director): where the brown actually lives
A palette is not the --bg-* ladder. Measured on rendered 1440x900 shots, the brown a player sees is the
panel floor (art-direction.css), the sidebar/topbar glass and the veil over the global backdrop (all
JS-injected strings in backdrop.js), the medallion disc (home-dashboard.js + icon-set.js), the toast
and chat-pill plate, the bag tile lift and five modal plates (audit-overrides.css). All are tokens now
(--panel-floor-*, --sidebar-glass, --topbar-glass, --backdrop-veil, --medallion-bg, --toast-bg,
--tile-raised, --modal-bg, --avatar-bg, --lit-wash), default values identical (computed-style check +
tools/css-ab-pixel-diff.mjs). What stays warm under a cool palette is ~30 hairline/inset highlights at
<=16% alpha (rgba(255,236,200,...) / rgba(236,225,204,...)), not visible as hue; sweep them into
--line-soft when the pick becomes the default. Gold washes over navy cancel to GREY (complementary
mix): the Home reward card needed its own --lit-wash per palette. A mid-grey UI blends with the
town's grey cobbles exactly as a brown UI blends with the cellar's dirt; separation from the pixel
world comes from VALUE (darker than the art), not only from hue. Today's --red as text is 2.8:1.
SHIPPED the same day: Charcoal & Gold is the default; the warm-white tints are one token (--hl) mixed at
their own strengths, so a future palette moves every highlight by changing one value. Not swept, on
purpose: src/bug-report.js inline styles (own literal ink) and src/net/account-gate.js (keeps literal
fallbacks so the front door paints before anything else loads).
## 2026-10-14 · art-director · the World runtime boots standalone
`bootWorld(panel)` needs only a `#panel-world.active` with `.world-stage` and `.world-chrome`, a `window.G`,
and a document base at the repo root (atlases resolve against `document.baseURI`). With those it runs outside
the game with no sign-in: prototypes/world-shell uses this. Every `win.*` read in world-boot fails safe. The
in-world taps route through `window.showTab`, `openSkillDetail`, `HearthriseHomestead.openRoom` and
`HearthriseCombatScreens.showHunt`, the four seams the shell cutover rewires to windows.
## 2026-10-15 · art-director · a black outline does nothing on a dark floor
The Mill Cellar earth's median luminance is 0.027; the rat's outline pixels average 0.016 (1.17:1), so the
silhouette is carried only by the body just inside the outline (2.36:1). Measure readability on that inner
ring, not on the sprite's mean (40% of the rat is near-black outline and shadow). The loot bag is 1.06:1 and
lands on the corpse's tile. ART_DIRECTION §4 makes 3:1 the rule; prototypes/world-shell/samples/readability.html
is the meter.
## 2026-10-15 · art-director · PixelLab facts that shape our specs
create_character v3 without a reference always returns 8 rotations, so the hero (03dec2e0) should already have
diagonal rotations; only the clips and the engine are missing (R0 confirms). Characters have no
replace_existing: a redone clip is a new group, and the old one is kept. animate_character v3 animates ONE
direction per call. Pixelify Sans (OFL) at the 14.5 px floor falls off its pixel grid: a pixel face is only crisp
at whole multiples of its grid, which is why the HUD keeps Alegreya (ART_DIRECTION §9).
## 2026-10-24 · art-director · four phone layout traps, each invisible from the source
(1) A modal sheet with `min-width: 100%; max-width: none` fits a 922 px screen and runs 133 px off a 667 px one:
the window manager's inline width (800) is only capped by a max. (2) `overflow: hidden` still scrolls when told to:
a focus or a scroll-into-view slid the whole game 102 px left at 667x375 because the icon row (710 px) and the
character strip (726 px) are wider than the screen; `overflow: clip` cannot be scrolled at all. (3) A fit-content
flex bar is never narrower than its nowrap items' min-content, so `min-width: 0` on the ground's name never let it
give way; width auto does. (4) A hidden column must hide its head too: `.ca-head .ca-c:nth-of-type(2)` counted the
icon and Name spans and matched nothing, so four heads sat over three columns and "You carry" wrapped to a second
row. Give the head cells the rows' data-c and hide both with one selector.

## 2026-10-25 · art-director (lane/b-hearth-art) · Hearth Square layout vs one-angle art
- One camera angle (south): every building shows its door to the south. The depot (rev 2: x108-129 y60-73, counters
  on y59) sits SOUTH of the square, so its door faces away from it and the counters would stand at its back wall. Fix
  in the layout (Storage on the north or east side) or give it a south forecourt. Game-designer's call.
- rev 2 lots overlap: general_store x106-123 y24-35 and guard_barracks x116-131 y26-37 share x116-123 (the mock puts
  the store at x106-117, the barracks at x119-129).
- A 24x24 flagstone field is monotonous even with decals and the hearthstone ring: the map lane should structure it
  with props (oaks in planters, lampposts, a kerb, the well), not more paving.

## 2026-10-26 · art-director (lane/b-havora-art-2) · the Common grounds ARE one tileset family
- A PixelLab Map Workshop ground is drawn on the DUAL grid: cut at (16 + 32k) it is exactly its tilesets' tiles
  (common_ground: 21 distinct tiles in 299 cuts). The grass tile is pixel-identical in common, meadowbrook, cottage and
  mosslight; the dirt in common and square_dirt_flag; so grass/earth (all 16 keys painted) and grass/water (14 + 2
  composed diagonals) were recovered with `port-pixellab.mjs wang`, zero generations. Any new town pair should be
  chained from the same base tiles (grass 42099ab7…, dirt 97e71544…: square_grass_flag.json / square_dirt_flag.json).
- The plaza's puddle decals are grey stone stains: on dirt they read as holes. Dirt needs its own wear decals.
- This agent session had NO PixelLab tools (deferred, no tool search) and the token route is blocked by the permission
  classifier: buildings, the bridge, walls, rock, sand, planks and tilled soil could not be generated tonight.

## 2026-10-31 · qa-engineer (lane/a-andy-reports) · what Andy's reports left open (fixed items are in the LANE DONE commit)
- P3, systems-engineer / game-designer: with TWO tanks at density 8 the off-tank stands in the holder's box. Warrens
  pockets 2 and 4 (Andy's tank+tank+ranger+healer, L38, real settle, commits every 2 s): 7 of 8 beside the holder at
  rest, 8 of 8 with one tank. The second tank's mark walk (roles.js closeIn) takes a box slot; not the #64 terrain cause.
- P3, backend-architect / game-designer (lane C): a Thicket hunt under 10 minutes leaves no server record (hunt_bests
  starts at 10 min), so a hero who goes Thicket (short) -> Cellar gets "Cash in" and "Tamsin's wolves" back
  (tutorial-sections.js `visited`). Needs a durable visited-grounds fact in the envelope; #58's own flow is fixed.
- P4, backend-architect (lane C): hr_hunt_settings_view `usable` for an ability checks discipline and runes, not the
  shots a shot spell spends; the bar now strikes it client-side from the bag and the store rows (action-facts.js
  hasShot, ranger-bar shot-spell-words). Folding it into the server's struck state would make the two one rule.
- P4, hardening: no standing guard pins "every pocket spawns its full pull at every density up to its max on the
  production grid" (measured green today for all six grounds, Sewer to 12); tests/hunt-core/pull-cycle.mjs is its home.

## 2026-10-31 · qa-engineer (lane/a-party-soak) · what the party soak found and left open (fixed items are in the LANE DONE commit)
- P3, backend-architect: hr_hunt_settle_refused counts hr_apply's `rate_limited` (240 applies a minute, an account) as a seat's strike, six a forfeit. Real time never reaches it (a 4-hero commit is 4 applies, about 6 commits a minute); the skip did. A rate limit is "owed", never a forfeit reason: make it no strike on the next settle-body change.
- P3, game-designer + client: a kicked hero's summary says "You left the hunt." (`left`); hr_hunt_view has no kick fact.
- P3, game-designer: a stranger's town work (gather, artisan) yielding to the leader's Start loses its unsettled stretch since the last tick (`activity_yield`): the leader's client settles only its own heroes. Bounded by the tick (90 s flush). Same-account heroes are settled first.
- P3, game-designer: Start admits a member with seconds of stamina (no_stamina only at exactly 0); its hunt ends `stamina` after a swing and sends every ticked hero home. The strip shows the bar; nothing warns the leader.
- P4, client: pressing Start while a leave pends reads "Everyone in the party is already hunting." (already_hunting).
- DESIGN CALL for game-designer to overrule: a full bag never stops a hunt, loot lands past the cap (2027-02-11-hunt-loot-past-bag-cap.sql header). No ruling covers a full bag; the only other honest options are a new END_ORDER reason or loot left behind.
- NOTE, game-designer: store `bronze_arrows` is FREE_RUNG (src/data/supply-basics.js), a Ranger on them spends nothing, against the 10-23 "1 g a shot for tiers 1-3" (provisional). Not changed.

## 2026-11-04 · qa-engineer (lane/a-door-panel) · what the door and the blind panel left open (fixed items are in the LANE DONE commit)
- P1, Tyler (dashboard, not code): a confirmation link lasts ONE HOUR (`mailer_otp_exp = 3600`, re-read on live by the Coordinator 2026-11-04 08:33 UTC: still 3600). An invitee who opens the mail next morning has a dead link. The client now says so and offers Send me a new link (client-boot B-6); raising it to 86400 removes most of the trips. The new link goes through `auth.resend`, which only a real email can prove.
- P2, unverified: no real mail was sent. Confirm mail, reset mail, Send me a new link, redirect back to play.html: walked with the hash the auth server sends and a stubbed `/resend`, never with a real inbox. The redirect allowlist itself is VERIFIED (Coordinator, live, 2026-11-04 08:33 UTC): `https://bugsquisher1.github.io/hearthrise/**,https://hearthrise.net/**,https://www.hearthrise.net/**`.
- P2, game-designer: the wall at hour 20. Level 17, 70k gold, every ground seen; the only ground ahead is the Glade until Warrens at 32 with a party or 45 alone (played on v0.2.85; on v0.2.86 the Warrens is no longer shut under 18, so re-read this wall there). Hunts' "Fits your level" named Wickstead (33k XP/h) at Level 15 with the Sewer (64k) and the Glade (75k, under its floor) beside it; the XP/h column answers "where" and the label disagrees.
- P2, art-director: the bag at 1366x768 still shows two rows beside a cut paper doll (97 px between toolbar and foot). A window's room ends at the bar; the tabs row and the search row could share a line.
- P3, game-designer: Equip after an edited bar keeps the last weapon's moves struck and adds the new ones after them: bow to club left Hunter's Mark, Flame Volley and Precision Shot locked in slots 1-3 and Power Strike in 7, and Before you go then warns about Flame Volley's runes to a club hero.
- P3, client: Hunts' Before you go counts slots the worn weapon cannot use (above).
- P4, client: the last answer in a window stands when it is reopened hours later ("Put on 3 pieces.", "You stopped mining the Copper Rock.").
- P4, client: pressing Turnip Juice reads "Cooking Turnip: 0 cooked so far" while it runs (buryingWord names the input); its answer is right.
- P4, client: one 409 from hr-accrue per session or so stays in the console (first seen v0.2.83); no player sees it and I did not catch its body.
- NOT RULED OUT: after a hunt ended while away, the first load consumed the summary and the away card when a slow load timed out in my harness and the page was opened again: the second load showed neither. A real reload in the middle of a first load would read the same. Seen once under an interrupted load.

## 2026-11-07 · art-director (lane/a-region-kit) · the river region's art, read through the real renderer
- P2, art: the March and Muster atlases (unmerged art branches) are RGBA and their six bodies idle on one frame: both fail today's world-assets ([sheet-encoding], [live]) the day they merge. Rebuild + brief 02 (60 gens).
- P2, art: the March mud is one 32 px fill; across a flat it shows a regular pebble lattice (art/review/region-kit-2026-11-07/ford-south.png). The Slake is 1,373 tiles of it: wear decals (brief 04, mr_silt_*) at one per 12 tiles, never on a grid.
- P3, art: the Ford's gravel bars are painted as rectangles (ford-crossing.png): the paint followed the walk grid. Paint edges organic.
- P3, art: mb_stepping_stones are near-white, brighter than any actor's body on the March shallows (ART_DIRECTION §4).
- P3, art: the eight hero outfits and the two town NPCs still idle on one frame; every monster breathes since v0.2.98 (brief 05).
- Measured, not a bug: a scripted verdigris re-pour moves only a body's metal ramps, so it fails on bodies without plate (repour-sample.png).

## 2026-11-08 · art-director (lane/a-art-brief-11) · what the combat and town art does on screen, read from the clips
- P2, art: the Mill Cellar's whole roster (rat, slime, hive_wasp) and 4 of the Sewer's 6 (cistern_spider, culvert_bat, kobold_tosher, rat_king) have NO drawn attack or death: tools/world-art/derive-combat.mjs scripts them from idle pixels. The rat's attack barely moves; the spider, bat and wasp land as their own idle flipped, so the corpse reads alive (art/review/brief-11-2026-11-08/). Brief 11 line 1 draws them.
- P2, systems: compose.js draws a placed map object at frame 0 facing south, so the station NPCs' approved idles (crier, smith) and brief 10's N1 keepers never play in town. Handoff filed.
- P3, art: every death (all 30 live bodies) and B3 / H1 / F1 are s, e, n, w beside 8-facing idles and walks: about half of all kills turn 45 degrees on the fall's first frame. Brief 11 lines 3, 4, 5, 10.
- P3, art: every flame (wall_torch, brazier, candle, forge, cook fires, ovens: 26 placed in the grounds, 10 in town) is a still. Brief 11 line 2.
## 2026-11-09 · qa-engineer (lane/a-v0111-reds) · what the v0.2.111 reds left open (fixed items are in the LANE DONE commit)
- P2, process (all lanes): a refactor that moves logic off the line a mutant patches leaves the mutant planted in dead code. v0.2.111 moved the loaded slot's cost into cast-facts.js stockOf and left bar-draft storeOf's `worn` branch with no caller; mutant-anchors still found the line, so only a full alpha-windows sweep showed it. A lane that moves code re-anchors the mutants on the old lines.
- P3, process: a lane that renames or adds a hunt-screen mutant gives it its row in tests/hunt-screen.mutant-rules.json (the rule its own run printed); mutant-gate --selftest goes red without it and now names the mutant.
- P3, game-designer: Field Cookbook, Marrow Cookbook and Soul Recipe Scroll (items.js `recipe:` rows, v 0) file under Junk in the bag (bag-model kindOf: a drop nothing spends). Sell all junk skips them (no bid), but a recipe headed Junk reads wrong. Pre-existing as "Loot".

## 2026-11-09 · qa-engineer (lane/a-bugs-75-78) · reports #75, #78 and the "Leaving in 5s" sample, on v0.2.112 (no source change)
- #75 (P2, already fixed in v0.2.85, 44b08131b): the town zoom was one hero's residue; now one pick on every open hero, newest wins (src/world/town-zoom.js:25-46, src/session/residue.js:203). Filed on build 0.2.81. tests/window-camera.mjs WC-9 exit 0 here, its three #75 mutants 3/3 caught. Coordinator: mark bug_reports 75 fixed.
- #78 (server, by design + one P3): Andy's old account's four heroes were gathering, so they keep playing after Sign out (hr_playing, 2027-01-19-play-cap.sql:255; hr_town_live_of, 2027-01-28-town-stands.sql:241) and filled the network's four seats for his new account. Played on local-world: an IDLE hero's town body goes at once on Sign out (hr_town_move null), but it stays in "N online" for about 70 s (measured: the chip fell between +61 and +71 s) because character_presence and social_presence only age out at 75 s (hr_players_online, hr_social_state). Smallest fix, backend-architect: one verb the sign-out calls that deletes the caller's character_presence and social_presence rows, called from AccountSession.signOut before auth.signOut.
- #78 (P2, game-designer): a player who signs out to play another account on the same connection is refused by the network cap and can only stop the old heroes by signing back in. Rule whether Sign out should say "N heroes keep working" or offer to stop them.
- "Leaving in 5s" (not reproduced on a visible page): two leaves measured every 50 ms, no value stood longer than 1,016 ms, "Leaving now…" 554 and 734 ms, then town. With the page HIDDEN the line stood on "Leaving in 16s" for over 10 s: the display tick skips a hidden page (src/shell/shell.js:466) and only an envelope repaints. Most likely the sample was read from a pane showing another tab. Coordinator: read play-gate text with the QA tab in front.
- P3, game-designer (the class behind #75): these picks are still kept per hero, so a change on one hero does not show on the others: window opacity (panelAlpha), floating numbers (combatText), HUD layout (hudLayout; the 10-25 ruling says "kept per viewer"), window sizes (winSize), combat log filters (combatLog), alert kinds switched off (alerts.off). Rule which are the player's; src/session/player-switch.js is the pattern.

- 2026-11-12 (art-director, lane/a-phone-touch-24): on a phone the coach card's foot ("Don't show tips" + Got it, both 44 px)
  shares the title's row, so on the 277 px card at 667x375 the title wraps one word per line (Shop's "Sell what only pays
  coin" takes five lines; three at 844x390). Pre-existing with the town-criers foot. Fix: move "Don't show tips" under the
  words on a phone and re-measure PH-6/PH-18's text caps for the extra row. Screen:
  art/review/phone-touch-24-2026-11-12/shop-coach-667x375.png.
- 2026-11-12 (art-director, lane/a-phone-coach-foot): FIXED for the town card and window cards (foot row under the words).
  Still open: the card UNDER THE HUNT BAR keeps the shared row (its room has no line to spare, PH-27), so at 667x375 "Your
  hero fights on its own" stands four lines beside Don't show tips. Options for the game-designer: shorter hunt-card titles
  (two words), or a wider hunt-bar card at 667 if PH-10 allows. Not a CSS-only fix.
  FIXED 2026-11-14 (art-director, lane/a-phone-hunt-coach): the hunt-bar card has the foot row too; title 4 lines -> 1 at
  667x375 and 844x390, card 127 -> 99 px. Words under the hunt bar set at 1.25. Neither listed option worked: beside both
  presses the title column is ~75 px in Cinzel (two-word titles still took 3 lines), and +20 px of card at 844 fails PH-10.
- 2026-11-12 (art-director, lane/a-phone-coach-foot) INCIDENT: the session scratchpad is shared across lanes; I ran a stale
  `scratchpad/edit.cjs` (another lane's, written 15:58) by name and it re-applied its edits to
  `.claude/worktrees/agent-ad943bab7953c3a92` at 16:21:51. That worktree now holds each edit TWICE: monster.js lines 25
  (import), 57 (mf-face span), 110-120 (paintFace), 158 (paintFace call); windows.css lines 1135-1137 (.mf-face rules). Delete
  those second copies to restore it; I was not permitted to touch it. Lesson: unique scratch names per lane.
- 2026-11-13 (art-director, lane/b-ground-art-pipeline): the hd64 sandbox (art/world/sandbox64) has seven sources that are wholly
  on the palette AND graded by their material (sandbox_ground terrain: 100% of pixels moved; pine 62%, bush 78%, sign 55%,
  barrel 44%, well 43%, rocks 11%). They ship as read, listed in tools/world-art/validate.mjs REGRADE_KEPT. If the 64 px grid
  goes further, re-read them as `native` at x1 beside the graded look and pick one; until then no change.
- 2026-11-13 (art-director, lane/b-ground-art-pipeline): tools/lib/guard-deps.mjs picks a test by a changed file BASENAME, so
  any committed `request.json` (PixelLab samples under art/world-src/ keep one) schedules 13 edge and intent tests and
  run-smoke for an art-only diff. I left that file out of this lane. Owner: reliability-engineer (match on the path, or skip
  art/world-src/**).
- 2026-11-14 (art-director, lane/b-march-floors): atlas-slake is 2048x1924 of the 2048x2048 cap after the Slake's wear patches
  (a painted ground packs every unique cell). The next Slake art (a body, a prop) will hit [atlas-size]: split the ground into its
  own set, or coarsen the patches. Owner: asset-director.
- 2026-11-14 (art-director, lane/b-march-floors): Krell's gatehouse is 156 px tall over a two-row passage, so a unit in the yard
  just inside (rows 35-37) stands behind its towers. The arch is now see-through (units in the passage show); hiding behind the
  towers needs an occluder fade like the roofs' (compose.js, a `gate` class rule). Owner: systems-engineer.
- 2026-11-15 (art-director, lane/b-open-march-art): the Barrow March cast fails ART_DIRECTION §4's 3:1 ring on its own floors.
  ring-contrast.mjs on the Muster's painted ground (median 0.074): Barrow Knight 1.11, Barrow Pikeman 1.60, Cairn Wight 1.34; on the
  Ford mud ref (0.051) the shipped banded_pikeman and barrow_knight stills read 1.00. No guard measures it. The fix is a lit-rim on
  the light-facing outline and a one-step body lift per body (§4), done once for the region. Owner: asset-director.
  FIXED same day on lane/b-open-march-art: the Ford and Muster floors shaded 3 steps (0.077/0.089 -> 0.015 under the spawns),
  bodies lifted (build.mjs `lift`/`shade`), every March monster now 3.06:1 or more on all four facings; world-assets [ring] holds it.
  Left: lifted earth-ramp bodies (Barrow Knight, Captain Hask) read as one warm brown with less dark weight than their drawings; a
  palette-born regen with a real lit rim would keep Hask's menace (gens, asset-director's call).

## 2026-11-16 · qa-engineer (lane/a-text-short) · what re-pinning the short text pass turned up
- P3, FIXED here: label lines (no period) glued into prose. Away card "The hunt has ended. Died Then Wrenna waited..." and "...train at the Yard Stamina now" (src/shell/away-recap.js now ends each label with a period); farm "Room for 2 plots 1 extra plot, gone..." (farm.js joins with " · "); Tempering way "...1 Bone Chips Bone Chips drop from..." (temper-pane.js puts a period after the smith's label). Class: any shell code that joins t() labels with ' ' into a sentence; not swept beyond these three.
- P3, game-designer: facts the label sweep (base 5c64124de) dropped that a test used to prove: "waited in town" no longer gives the yard fee and purse (away.done_gold); the yard note lost "(can't pay: waits in town)"; already_in_party lost "Leave it in the Party window"; the stamina end lost "refills hour for hour"; wrong-weapon and no-weapon slots both read "Requires Shield". Pins now follow the source; rule whether any should come back.
- P2, qa-engineer (open): phone-touch PH-6 CONTROL red at all 8 viewports: the longest real coach card is now 199 characters (base sweep 81afe2cf6/8dd0afffa made What next one label per goal and cut the deed line's material list), under the 300 the phone scroll proof needs. Needs a new long-card fixture (more goals in longCoach: tally, plant, saving, temper), not a lower bar.
- P1 class, FIXED here: training-window TR-2 put `since` exactly 65 min back, so a server clock a few ms behind floored to "1 hour 4 minutes" (red once in 3 runs). Now 65.5 min.
- 2026-11-16 update, PH-6 (P2, art-director + qa-engineer): the long-goal fixture now passes the 300-char control (deed at the server's 60-char cap, a party ground's how-to, the plant line), but the scroll proof still cannot bite: What next shows ONE goal in .hs-coach-text and the rest under More (.hs-coach-also, 96 px cap on phones, no gold tip), and no single label overflows a phone's text box. The coach-text scroll CSS and its PH-6/PH-27 mutants now guard a path no real card reaches; rule whether PH-6 should prove the More list instead.
- 2026-11-16 (art-director, lane/a-ground-variety) WANG TRANSITIONS STILL REPEAT. Floor interiors now vary (terrain kind `variety`,
  world-core family V), but every wang pair still has ONE tile per transition key, so the town shows a regular pebble row along every
  grass/dirt edge and the water is one tile. The same edge-preserving shift (tools/world-art/variety.mjs) could vary a transition's
  own-material half; or a PixelLab Tileset Pro set with variant fills. Owner: art-director (pipeline) / asset-director (gens). P3.
- 2026-11-16 (art-director, lane/a-havora-art) the note above is DONE for the town: the town's grass/earth, grass/water and two cobble pairs are
  rebuilt by tools/world-art/havora-seams.mjs on lane/a-ground-seams's seams.mjs (ragged, bank, scatter; 4 variants a key)
  and grass|dirt and cobble|dirt|grass edges are also drawn ragged at cell scale
  (src/world/core/ground-rough.js, blend.rough; the walk mask is untouched; world-core family E). STILL OPEN: (1) Havora's river
  dead-ends into the P10 home lot (rows 62-71 are earth under the lot) and reappears south of it: a plan fix (move the lot or
  route the river), game-designer / Coordinator; (2) the square's six benches sit in a 2x3 grid because their seats are
  server-held stands (2027-01-28 town-stands catalogue): arranging them round the ring is a lane C change; (3) the mountain
  rock meets the dirt on a straight run (rock is solid: a walk-mask edit near the quarry stands, not done here).
- 2026-11-16 (art-director, lane/a-ground-seams) GROUND SEAM AUDIT, every hunting ground rendered (art/review/ground-seams/before).
  Fixed: Krell's Hold (kerb, scatter, rock outcrop), the Slake (shores). Open, ranked by what a player sees: (1) Wickstead: the
  footbridge is a flat painted strip on a ruler-straight brook; the Burned House and the tilled plot are bare rectangles. (2) Meadowbrook:
  the log raft (72 px of logs) sits a row below the trail and short of the west bank of a 160 px brook. (3) Mosslight: the river is one
  straight band with a hairline bank. (4) Pyre Field: cinder pits and charred blocks are hard squares on the ash. (5) Sewer: the sewage
  channel's L has no kerb. (6) Warrens: the chasm is a hard rectangle. (7) Muster: the barrow mounds step on the grid. (8) Hask's Ford:
  the ford's water edges are straight. Mill Cellar: nothing. 1-3 are PixelLab view_map grounds with no paint grid: they need a grid
  classified from their pixels and the pre-seam paint kept in art/world-src. No new PixelLab pixels needed so far. Owner: art-director.
  UPDATE same day: shipped Wickstead (wk_footbridge), Meadowbrook (mb_log_bridge_long), Mosslight, Pyre Field, Sewer (kerb),
  Warrens (all on lane/a-ground-seams, 0 gens). OPEN: Hask's Ford and Muster Barrows. Their pixel-read grids misclassify the
  3-step-shaded bank cells (thicket squares over the ford: reverted). The paint grids their sidecars name
  (art/briefs/hasks-ford-grid-2026-10-28.txt, muster-barrows-grid-2026-10-29.txt) are NOT in the tree: they exist only in WIP
  commit a9277639e (b-muster-barrows-art). Next: restore those two files, feed them to seam-grounds as `grid`, render and read.
  UPDATE round 3: SHIPPED Hask's Ford and the Muster Barrows from the restored briefs (`grid`), 0 gens. All eight are now done; what
  is left, ranked: (1) EVERY ground's alder/thicket edge is still the painted one and steps on the grid (both March grounds, Wickstead,
  Meadowbrook, Mosslight): a ragged cut through the canopy loses the crowns and the soil line that tell the wall from the grass at
  night (rendered, rejected), so the next step is a `canopy` style that lays whole crowns along a wandering line. (2) Mosslight /
  Meadowbrook / Wickstead lost a little canopy overhang where a grass cell touching both water and thicket was redrawn (the crowns
  end on the cell line there): rerun them with `over: 'T'` (seam-grounds.mjs), render, read. (3) The Muster's barrow turf and its
  mud track render the same dark brown at shade 3, so a mound reads as track (pre-existing; the turf needs its own value). Owner:
  art-director (1, 2), asset-director/art-director (3). P3 each.
  UPDATE round 4 (Coordinator's gate before new players): all three CLOSED. (1) seams.mjs style `canopy`: the thicket wall on all
  five thicket grounds is laid in whole crowns on a jittered hex lattice along a wavy line, outlined, lit up-left, with a soil line
  (March) or a cast shadow (meadow); read at night on the March grounds. (2) closed by (1): the overhang is drawn, not restored.
  (3) the Muster's barrow turf is lifted two ramp steps (`lift`). Side effects to know: the whole-ground reseams overflow their sets,
  so the Meadowbrook, Mosslight and Muster grounds now live in forest-floor, glade-floor and a new muster-floor (one ATLAS_SETS row);
  the world-assets [wet] selftest had pointed at tiles the round-2 banks had moved (red since round 2), re-pinned; the Sewer's
  crossing is a kerbed walkway since round 2 (no water under the grate). Still painted: the meadow grounds' dirt paths (G/D steps).
- **2026-11-17 art-director (lane/a-cave-walls): the Warrens' picture disagreed with its walk mask in two places, both fixed.**
  (1) Every south wall face was painted a row too high: the floor ran on over the blocked row under each face, so the torches on
  the faces hung on floor and each pillar's last row looked walkable. tools/world-art/cave-walls.mjs draws the walls from the map
  rows (faces in the wall row over the floor, never rock on a walked cell: counted, 0). (2) The Drop's two end lips (chasm on the
  rows) were painted as floor a cell and a half wide, ground a hero could not walk round it on: the chasm now runs wall to wall.
  Same class (the Thicket's and the Glade's fords stamped on a 3x3 grid): CLOSED in round 2, both lay the six FORD_STONES. Round 2 also
  reshaped the Warrens' map rows off their rectangles (walk mask moved: mask hash and engine-parity warrens-4 re-pinned). Found: the
  called Chief's adds at 4,26 and 4,36 stand in rock on the rows; the engine moves them to the nearest free tile (P4, game-designer).
- **2026-11-17 art-director (lane/fix137-prep-and-bag): Hunt prep's bar grid is cut by its sticky footer at 1518x845 (pre-existing).**
  In town at 1518x845 the builder's second slot row (11-20) runs under the Close/Save foot, cut through its "+" marks; it was so before
  this lane (art/review/fix137-prep-and-bag/before/08-1518x845-hunt-prep.png) and after. window-fit.js rule 3 should end the body on a
  whole row; AW-93 measures Hunts, Inventory, Shop and Market but not Hunt prep. Owner: art-director (CSS) with window-fit.js. P2.
  CLOSED in the same lane (Coordinator review): the dock left Hunt prep 526 px at 1518x845 (cap over the 480 rise threshold), its
  rows sat 1 px into the foot's rule, so rule 3 counted them whole. Hunt prep's row now has `rise` (shell-windows.js): in town it
  rises over the bar whenever it needs the room, as it already did at 1280 and 1366. AW-101 measures every slot against the foot's
  drawn rule at 5 sizes, town and hunt. Left as is: in a hunt (no window rises over the hunt's bar, AW-95) at 1518 and under, and
  on the phone sheet, the bar is one scroll down below Carry, Fights as and the four panels: whole once scrolled, never cut at rest.
- **2026-11-18 art-director (lane/b-ui-character): Gathering and crafting opens one recipe tall (pre-existing).** A crafting skill's
  rows at 1440x900: window-fit rule 3 ends the region on a whole row, and a short-input row with its "Dropped by ..." links is
  ~150 px, so the window opens 401 px of a 580 px dock, before and after this lane. Readable (one scroll), but it looks shrunk: a
  tall row should not cost the window half its height (window-fit's ROW_SHARE). (The typecheck-ratchet and session-core LVL-0
  reds at 99511ead1 were fixed on main by 62652a528, merged here.)
- **2026-11-18 art-director (lane/b-ui-configure): a spell's weapon words stutter, "Two axes or Axes or Club or Hammer or Bare hands".**
  action-facts.js weaponsFor lists one word a ROLE_KEY, so Cleave names five weapons and Rend "Two axes or Axes" (the dual_axe and axe
  keys, WEAPON_WORDS). Configure action now shows the requirement on a locked row (rowNeed, the same words): Cleave's ends in an
  ellipsis on a desktop (the row's title and the details pane say it whole). The fix is words, not layout: one word a discipline, or
  drop a word another already covers; it moves the bar's refusal, the hover and Configure action's details together (AW-27 holds weapon
  naming). Owner: game-designer. P3. Also: at 667x375 IN A HUNT the Configure sheet starts under the hunt bar (44 px lower than in
  town) and its sentence takes two lines ("+ Add a condition" wraps), so the list opens on its heads and one scroll brings the rows
  (922x423: town 3 whole rows, hunt 2; 844x390 hunt 1; PH-1 holds each). Owner: art-director, P3, if a modal sheet may cover the hunt bar.
- **2026-11-18 art-director (lane/b-ui-wave2): the bag's five rows at 1440x900 hold only with no coach line in the window.** A docked
  Inventory over the action bar is ~570 px tall at 1440x900; the doll at 52 px wells needs 296 of it. With the foot under both
  columns the bag shows 5 whole rows in the fixture town (AW-103) and 5-6 for a mid-game hero, but a coach card drawn as the window's
  line ("Weapon sets the style", 48 px) plus a waiting "Equip upgrades" box (71 px beside the doll) leave 4. The fix is the coach's,
  not the bag's: a window's coach line could fold to its title after its first reading, as the hunt's card does (launcher.js
  restsNow). Owner: game-designer (coach), P3. Also seen, not touched: a recipe's "Dropped by ... at X." link line leaves its
  closing period alone on the last line in the 380 px Skills window (goto.js placesParts), and the Tally widget reads "Kill tasks:
  Tamsin's board, Hearth Square" at 300 px once her task is paid, wider than its 180 px counting state (tally-hud.js).
- **2026-12-11 qa-engineer (lane/qa-blind-1211, local world on set/v0.3.7 fe4dc4f708): Storage food the bar promises goes to other heroes.**
  P2, owner: backend-architect (1127 storage draw + 1193 bar view). Repro: fresh account, Staff hero, Mill Cellar to Level 5, recruit
  3, Work -> Cook Shrimp 2 batches (292 into Storage); the town bar reads "Cooked Shrimp 292" for EVERY hero (1193 counts all of the
  account's Storage per hero); Enter with party (Glade): Sol takes 266, Mab 21, Brenna (who cooked, leader, slot 0) 0 and buys
  Salted Shrimp from the store, her slot 5 "Out of Cooked Shrimp". Same on the first Sewer start after 150 were deposited (Brenna 0,
  likely R = 0 from a Mill Cellar with no food eaten). The bar view should count the share the draw would give, or the draw should
  serve the bar that names it first. The town food socket was aligned to the 1193 count in this lane (AW-83b), so it inherits the fix.
- **2026-12-11 qa-engineer: "If one comes home: All come home" reads as if a Leave ends the party.** P3, owner: game-designer. By the
  12-08 ruling a Leave pulls out only its hero (LEAVES_ALONE), said only in the switch's tooltip. Played: leader pressed Leave hunt
  with All come home lit, the three recruits hunted on. The label could name what it answers (stamina, supplies).
- **2026-12-11 qa-engineer: Configure action pins a picked drink above the Food run.** P3, owner: art-director. Slot 8 Thin Turnip
  Juice opens with its pinned row (72, 6, 0.08, store) directly over the Food heads "Heals / Gold / g per HP", so 72 mana reads as
  72 heals (configure-action.js .ca-pinned sits above every run). Give the pin its run's heads, or a unit on its first cell.
- **2026-12-11 qa-engineer (lane/qa-mid-1211, local world on set/v0.3.7 ebb9c4a17f, one account, four heroes, Level 5 to 19): mid-game pass.**
  FIXED in this lane, each with its test: (1) P1 class, the town Food socket counted the bag plus ALL of Storage ("Food ×2,336") beside
  slots that read the hero's 1197 share (1,013) and a start that drew the share (vitals-hub.js foodStockOf now takes a named slot's
  server count; AW-83c). (2) P2, a party Tally card for a recruit who never opened Tamsin's window read "Pick an armor weight first",
  had no pick, its Take was refused in those words (said twice), and the reason stood once a weight was set; the card's Take now sets
  the weight her window would (worn armor, else the role's) and then answers (tally-asks.js answerTallyAsk; AL-TALLY-WEIGHT). Server
  half left: 1194 auto-takes own heroes with a null weight, so a recruit with none never auto-takes (owner: backend-architect, P3).
  (3) P2, "Wear upgrades: On" stood beside the Hunts window's Enter, the Tower's and the Catacombs', and only the One Start dressed
  anyone (13 h of hunts, recruits still in practice gear; a Bold death at 0 kills in it); every start door now sends company_wear
  first (carry-on-intents.js wearForStart; AW-26b). (4) P3, the "Kobolds shoot the farthest hero" card rose over a first fall back
  in Wickstead; it speaks in the Sewer only now (TO-10).
- **2026-12-11 qa-engineer (lane/qa-mid-1211): the day-two away card headlines one hero's job.** P3, owner: art-director (typography
  lane). Repro: four heroes in town jobs, day skip 1, reload: the card's display line is the viewed hero's job sentence in caps
  ("CORWEN AT WORK: COOK SHRIMP · JOB DONE · 292 COOKED SHRIMP, +502 COOKING XP"), the other three only under Details, and no
  "Away 24 h" headline. Same card: "Party +20" sits in the Level column, and "Store supplies: 50,540 gp · Mirela 32,541 gp" does not
  say whether Mirela's is part of the first figure.
  FIXED 2026-12-11 (art-director, lane/away-card-reads): one head for the party ("Away 24 h 2 min" in the UI face), hunt heroes in a
  Hero/Level/Gold table with a Total row (no "Party +20" in Level), town jobs in a Hero/Job/Made/Trade XP table, the bill "Mirela's share
  N gp", every number the server's line. Stamps one stamp pace apart read as one absence (the render put "Away 12 h 16 min" on three
  lines under a 12 h 13 min head). Tests: alpha-windows-return AW-109, return-card RC-12, shell-core R3. Shots: art/review/away-card-reads.
- **2026-12-11 qa-engineer (lane/qa-mid-1211): a second own hero's Take raises a new card for the rest.** P3, owner: game-designer.
  Repro: Corwen takes Glade Poachers at her board, Tobin answers his card; Brask's card now reads "Tobin took Glade Poachers ...
  Take it too?" (a new ask, a new 24 h clock) instead of the leader's one. Unanswered cards expire after 24 h, so a recruit whose
  card is never opened silently never gets the task.
- **2026-12-11 qa-engineer (lane/qa-mid-1211): text and small reads, P4 unless said.** (a) Work quote "Makes about 2,044 Cooked
  Shrimp (14 h of hunting) · 58 m": the trailing time has no label (work-jobs.js quoteWords). (b) Cook detail "Needs 146 Turnips,
  have 0 ·" ends on a separator. (c) Tower knock-out notices for heroes not on screen carry a "Hunt summary" button that is off with
  no reason (press their tab instead). (d) Tower Chest tab says "Keys: 0" and "Keys held 0/120" for one count. (e) The Tower hunt
  summary's Party table lists only the heroes knocked out on the same floor (Corwen, Brask at 30; Mirela, Tobin climbed to 34).
  (f) Services: "Bless all" crowds the TEMPER header at 1440x900 (styles lane). (g) Combat floating text stacks over heroes in a
  four-hero fight (scene.js lane). (h) The town Food socket's tooltip still reads "Food in bag and Storage: N" where N is now this
  hero's share (hud.js where_town).
  (a)-(g) FIXED 2026-12-11 (art-director, lane/away-card-reads), each with its test: (a) the quote's time reads "Time 58 m", (b) no
  trailing dot, (c) a notice's Hunt summary opens that hero's card (played: Tobin's press switched to Tobin, his Floor 42 card), (d) one
  key count, (e) every hero's own Floor (played: 43, 42, 42, 42), (f) Bless all clear of TEMPER at 1440x900, (g) 3 floats a hero and 8
  on screen. (h) open, not this lane's (hud.js).
- **2026-12-11 qa-engineer (lane/qa-mid-1211): not reached this pass.** Level 40 (four heroes reached 19 in about 24 game hours,
  Steady on the Glade ~52k Level XP/h); a Tower chest (Bronze Key at Floor 40, the party's best is 34); Steady and Careful never
  died (Careful held Depth 1 for 2 h, Steady fell back 6 times at Depth 16); the one Bold death (Warrens, Level 17, practice gear)
  cost 21,297 Level XP with the Blessing's 50% (server and card agree to the point, Level 17 to 16).
- **2026-12-11 systems-engineer (lane/set-reds-1211): a swing against a MOVING foe can still turn 45 degrees mid-clip.** P3, owner:
  art-director with hunt-view. SC-10's red was a mid-step swing aimed from where the draw lagged (12.2,8.2, the rat 24 degrees below
  east, se now drawn), not from the tile the server struck from (13,9, due east). Fixed: a walking swing aims from its step's tile
  (timeline positionAt tx/ty). Left: scene.js reads the foe's bearing every frame, so a foe walking across an octant line turns the
  swing mid-clip. Latching a one-shot's facing at its window's start would end it; a look call, not taken in a reds lane.
  FIXED 2026-12-11 (art-director, lane/swing-latch): the look call is ONE FACING A CLIP, read at the clip's EVENT, not its window's
  start. A swing, cast or skill faces its foe where its blow lands, from the tile it struck from; a flinch keeps the facing it was
  struck in (clip-hook.js H7 heldAt, scene.js S14). Latched at the window start, a rat stepping across the line during the wind-up
  drew the strike frame 45 degrees off its own spark. Not latched: the knight's guard (a held stance; it keeps the shield on its foe
  like an idle), walks and idles. Death was already latched (S6). SC-35 is red on the base in all three cases, 5 mutants. Found in the pane (Thicket, per-frame draw log): a second cause of the same turn, a ring (Turning Cut) hitting two wolves at once turned to the last one at its strike frame, 3 of 52 skills in 90 s. Fixed in the same lane (H7: a strike keeps all its same-instant blows, so the clip after the blow is the one it wound up as), SC-35 ring and mixed cases red without it, 2 mutants.
- **2026-12-11 systems-engineer: every shipped combatant now has a flinch within one 45 degree step of every facing.** P4, info. The
  recoil (clip-hook.js H2, ART_DIRECTION §11) plays for no shipped sprite and stays for new art. SC-15 proves it on a rat whose north
  three flinches are taken out (tests/hunt-scene.mjs withoutFlinch), so the rule holds whatever the atlas draws next.
- **2026-12-11 qa-engineer (lane/next-reds-1211b): ground-dressing DR-7 one-kind rule has never been red, and spacing and density have no mutant of their own.** P3,
  owner: qa-engineer (hardening, not a fix lane). Per mutant, the DR-7 sub-rules that fire (a scratch copy printing each planted run):
  no mutant trips MAX_ONE_KIND, spacing and density always fire beside another rule; only the re-aimed scattered mutant proves the
  stand-alone share alone (it escapes with that rule off). Fixed here: that mutant and the open-ground-flinches stale selftest no
  longer lean on live data that only grows or shrinks. Left: one mutant each for a field of one prop, a grid, and a dense ground.
- **2026-12-11 qa-engineer (lane/qa-mid-1211): alpha-windows-frame AW-93 CONTROL can go red under load.** P2 (P1 if GitHub
  sees it), owner: the next set-reds lane (test-only). Seen once in guards-for --run at 4 at a time on a busy PC: "AW-93 CONTROL: the
  667x340 Market is not the empty one"; alone exit 0. Cause: tests/alpha-windows-frame.mjs opens the Market, sleeps a fixed 400 ms,
  then reads `.hw-mk-invite.is-on` once, so a slow first draw reads as no empty Market. Fix: wait for that selector with a timeout
  instead of the fixed sleep, then run the CLIPPED read.
- **2026-12-11 art-director (lane/swing-latch): two hero attack clips miss one diagonal.** FIXED 2026-12-11 (asset-director, lane/swing-diagonals: berserker sw, dawnward se; HANDOFFS has what is left). P4, owner: asset-director. outfit_berserker attack has no sw facing, outfit_dawnward attack no se; a foe there is struck 45 degrees off (reach 1). Art gap, handed to the Asset Director (HANDOFFS 2026-12-11).
- **2026-12-11 art-director (lane/visual-type): tower-window TW-12 "CONTROL: no end card" went red once in the guards-for pool at 100% CPU, exit 0 alone.** P3,
  owner: qa-engineer (harness, not a fix lane). replay() gives the hero-pick Play button 4 s and TW-12's end-card step never checks what replay
  returned, so under load the click is skipped and the `l` press lands on no hero. Fix at its source: check replay's result as its own
  CONTROL line, or wait on the button as long as the rest of the file waits (8 s).
- **2026-12-11 backend-architect (lane/tally-own-take): the qa-mid tally cards, server half, STAGED.** 1203-tally-own-take.sql (S-94)
  closes qa-mid (2)'s server half and the second own hero's card: the first take owns a card (never re-worded or re-timed), an own hero
  that can't take it yet keeps a standing take with no clock that lands at its next start or a freed place, and the server picks and
  keeps the armor weight (1202 hr_role_weights). The client's answerTallyAsk weight step is gone (AL-TALLY-WEIGHT, AL-TALLY-OWN).
- **2026-12-11 qa-engineer (lane/qa-late-1211, local world on set/v0.3.8 b279bbc8da, one account, four heroes, Level 1 to 40 in 10 game
  days, read from the screen; all four read "→ 40" on the away card and hold Level 40 XP on the server): the v0.3.8 items and the late game.** Info, nothing above P3 found. Held when played, reloaded and played
  again: Leave takes out only its hero (7 Leaves, the rest hunted on, town at 5.6 to 6.8 s after "Leaving in 4s", Rejoin works); 292
  Storage Cooked Shrimp read 73, 73, 223 (150 + 73), 221 on the four town bars and the party start drew exactly that; Tamsin's board
  lists Pups, Gray Wolves, Briarcoats in that order; a leader's Take (Pups, Turncoats) and Carry on's Glade Poachers (4 days, one
  ledger instant) took for all four; Wear upgrades dressed all four at the Tower door and the Hunts door (company_wear rows, practice
  and Bronze gear to Iron, a Palisade Sword moved from Hollis's bag to Wren); 28 Tower weapons carry their key's rank in hr_piece_fixed
  (Bronze 1, Silver 2, Gold and Platinum 3, no miss) and a Bronze Key gave "Palisade Sword · Sword +1 · Worrier I"; names and floats are
  pixel type and floats stacked in two 3x frames; no unit on, pathing through or cutting the corner of a blocked tile (server samples:
  Wickstead 2,275 units and 223 path steps, Coppercap 12,142 and 496). Late game: Floor 40 at Level 16 in 11 min, 8 Bronze Keys opened (1 weapon, 1 Signature); Steady fell back 12+ times
  a day for 5 days with no death (lowest 5%, Wren, Walking Vine and Spore Cloud); Careful fell back 12+ times in Coppercap at Level 20
  (lowest 44%); Bold killed Wren in Coppercap at Level 20 after 28 s and the card ("Death cost: 75,517 Level XP, 4,209 Defense XP and
  939 Melee XP · Level 20 to Level 19") equals the ledger's death_xp row (the Hunts window had said "about −75,511"). Not played: the
  drink half of the Storage share (no drink without a farm and a press; party-storage-draw PD-BOTH exit 0), the coach card ladder on Go
  on alone (tally-ladder exit 0), a facing turn by eye (hunt-scene SC-35 exit 0), and the Catacombs door: hr_catacomb_section returns
  null while hr_feature_on('unmarked_catacombs') is off, so the Tower window has no Catacombs tab.
- **2026-12-11 qa-engineer (lane/qa-late-1211): a fresh party's first Take still asks the recruits.** P3, known (qa-mid-1211's server
  half, owner backend-architect, lane/tally-own-take in flight). Reproduced on v0.3.8: fresh account, Mill Cellar to Level 5, recruit
  3, the leader takes Gray Wolves at Tamsin's board: hero_tally_asks rows for slots 1 to 3 with reason weight_needed, three cards "Hollis
  took Gray Wolves ... Take it too?", and after Wren answered, Ilse's and Corin's asks were re-raised from slot 1 and slot 2. Once each
  had answered one card, every later leader Take took for all four at the same instant.
- **2026-12-11 qa-engineer (lane/qa-late-1211): no one press moves or ends a party hunt.** P3, owner: game-designer. Repro: the party
  hunts The Sewer, Hunts window, Wickstead: "Enter with party" is off ("Party still hunting The Sewer"); a Risk change waits ("Risk saved:
  Bold (from next hunt)"). Moving four heroes took four tab switches and four Leave presses each time (Sewer to Wickstead, Careful to
  Bold in Coppercap, Bold back home). The end card already has "Hunt again, all four"; a party move or a "Leave, all four" is the same
  press the other way. **RULED 2026-12-11 (game-designer, lane/d-tower-dials): PRIORITY_BOARD 2026-12-11 item 4, briefed for its own lanes.**
- **2026-12-11 qa-engineer (lane/qa-late-1211): small reads, P4.** (a) Floats draw over name plates (owner: art-director, scene.js):
  in a four-hero Coppercap fight at 3x, "16" covered the H of "Hollis" and "Power Strike" with "15" covered "Corin"; the floats
  themselves did not touch. (b) The Tower Chest tab reads "Bronze · Held: 1" (this hero's) beside "Keys held 4 / 120" (all four
  heroes'), the qa-mid (d) class (owner: lane/away-card-reads). (c) Hunt summary per-hero counts carry no unit beside a Level column:
  "Sell junk for 7,803 gp · Hollis 18 · Wren 16 · Ilse 16 · Corin 17" with all four at Level 16, "Equip 18 better pieces · Wren 5 ·
  Hollis 3 · Ilse 5 · Corin 5" (owner: art-director). (d) The same summary's "Lowest health 44%" is the viewed hero's and "Fell back 12+
  times (last Wren at 28%)" the party's, side by side with no scope word.
  (a)-(d) FIXED 2026-12-11 (art-director, lane/away-card-reads), each with its test: (a) a float stands on any name plate it would
  cover (stackFloats takes the laid plates; world-type WT-STACK), (b) "Keys held (all heroes)" (tower-window TW-7), (c) "Hollis 18
  stacks", "Wren 5 pieces", "1 item", a hero's part never split by a wrap (hunt-summary T10), (d) "Corwen's lowest health 17%" and
  "Party fell back 12+ times", on the live card too (hunt-report HR-PARTY). Shots before and after: art/review/away-card-reads.
- **2026-12-11 art-director (lane/away-card-reads): small reads seen in the gate, not this lane's.** P4. (1) A hero who leaves a party
  hunt on an ordinary ground gets a card with no Party table while the rest hunt on (party-result.js counts a hero still out only on a
  run ground). (2) spanWords says "Away 4 h 0 min" for a whole hour (after-hunt.js). (3) The viewed hero's own hurt float is not lifted
  over its own plate (nameTop has no self unit), it stands beside the HP bar. (4) Knock-out notices wrap "lost" alone onto a second line.
- **2026-12-11 qa-engineer (lane/qa-phone-1211, local world on set/v0.3.8 1cac5362be, one account, four heroes, Level 1 to 11, played blind at 922x423, 844x390 and 667x375 touch): the Work sheet's list had no room on a phone.** P2, FIXED in this lane.
  Repro: Work, Jobs tab, in town: the jobs list kept 20 px at 667x375, 35 px at 844x390 and 68 px at 922x423 (rows are 45 px), and 0 px in
  a hunt at 922x423 with the picked job's card cut by the sheet's foot; while a job ran its line read "Pull Turnips · Collect in…". Cause:
  work.css's phone sheet stacked the tabs (48), the day line (56), an empty why line held by a no-break space (22), the categories and the
  card over the list. Fix (work.css, phone query only): the why is the day line's second line inside its 44 px, the running line wraps to
  two lines beside Collect and Stop, tighter gaps. The list now holds 48 to 72 px at 667x375, 81 to 87 at 844x390 and 90 (two whole jobs)
  at 922x423; in a hunt the card fits and "Leave the hunt first" reads. Regression: tests/phone-touch.mjs PH-42 (a whole job under the card,
  844x390 and 667x375 touch), red on the old work.css, and its mutant "PH-42 the day line and the why each keep a row over the jobs".
- **2026-12-11 qa-engineer (lane/qa-phone-1211): the Work sheet on a phone, still open.** FIXED 2026-12-11 (art-director, lane/phone-reads): (a) a sheet's strip past its edge carries a 40 px more press at its end and a back press at its start (work-jobs.js catsCue); (b) the work left stands whole, the last job takes what is left; (c) while nothing can start and no job runs (.hw-jobs.is-out) a sheet hides the card and the day row, the why alone over the strip: one whole job at 812x375 in a hunt. PH-42 cases + 6 mutants. P3, owner: art-director (work.css) with the game-designer
  for which line gives way. (a) 667x375: the category strip cuts "Crafting" and hides "Runes" past the sheet's edge with no scroll cue
  (overflow-x auto, scrollbar none). (b) Every phone size, after a first job: the idle day line holds the work left and the last job side
  by side, each cut ("Town work left today: …" and "Last job: 2,044 Turnips in Storage …"), so the hours left are lost. (c) In a hunt the sheet
  ends above the bar: at 922x423 (274 px) the list keeps a 17 px sliver, at 812x375 (226 px) none and the card is cut under its quote;
  nothing can start there ("Leave the hunt first" reads), but nothing can be browsed either.
- **2026-12-11 qa-engineer (lane/qa-phone-1211): a recruit's tally card offers Take while the asked heroes hunt, and the refusal is silent.**
  FIXED 2026-12-11 (backend-architect, lane/tally-own-take): own heroes get no card (a standing take, No thanks only); another player's
  card lists the server's reason NOW (1203 hr_tally_party_view, hr_tally_blocker) and its Take is held (off) while it says one, a Take
  answers only heroes free to take it, and any refusal on a merged line is said (tests: tally-party TP-15, party-ui AL-TALLY-HELD).
  P3, owner: lane/tally-own-take (tally-asks.js and the ask SQL). Repro (922x423): a party of four hunts The Sewer; view the leader, Leave;
  Tamsin's tally, Take Gray Wolf Pups; Hunts, Rejoin. The card reads "Wrenna took Gray Wolf Pups… Should Fenn, Liss and Tobin take it too?
  (Tamsin's board is in town)" and still offers Take; a press sends hr_tally_ask_answer, the server answers {"ok":false,"error":
  "tally_in_town"}, and the button goes "Sending…" then back to Take with no words. The card should hold Take until they are in town, or say why.
- **2026-12-11 qa-engineer (lane/qa-phone-1211): the hero strip on a phone.** FIXED 2026-12-11 (art-director, lane/phone-reads 1bea330283: four tabs in reach at 667x375, each marked hunting or in town; PH-36). P3, owner: art-director (the strip's CSS). (a) 667x375 in a
  hunt with four heroes: Fenn's tab (x 320 to 364) lies under the window icon row, a press there lands on the icon, and Liss's is half
  hidden; only Heroes reaches Fenn (PH-36 holds four tabs from 844x390 up). (b) Every phone size: recruit tabs are 44x38 icons with no
  hunting or in-town mark (only the aria-label says it), so after the leader's Leave nothing on screen says the other three hunt on
  without their healer.
- **2026-12-11 qa-engineer (lane/qa-phone-1211): Storage tips are hover only.** P3, owner: systems-engineer (storage.js; item-tip.js is
  lane/tower-trait-reads'). storage.js act shows the tip on mouseover alone; on touch a tap moves one and a hold asks the amount, so a phone
  player cannot read a stack in Storage without moving it (the Bag window still opens it). Repro: 667x375 touch, Town, Storage, press a stack.
- **2026-12-11 qa-engineer (lane/qa-phone-1211): the Tower on a phone.** FIXED 2026-12-11 (art-director, lane/phone-reads): (a) the floor and its time stand under the name, the hunt clock gives way in a climb, and beside the open Party panel under 690 px the floor stands over its time while the name gives way; the phone bar now clears the 240 px panel (100% - 252px, was cut for a 200 px one) and a folded one (100% - 132px); PH-37 climb cases + mutants. (b) the start pick is 40 px on a phone (the "Floor1" draw not reproduced in the harness); (c) the stage passes a swipe on at its ends (overscroll auto); TW-5 + 2 mutants. (a) P3, owner art-director (hunt-topbar): at 667x375 the Tower's
  hunt bar reads "THE …" for The Burning Tower (63 of 192 px) and "Floor 16" and "3:00 left" each wrap to two lines (PH-37 holds a
  ground's name at 844x390 only). (b) P4, owner art-director (tower.css): the Climb tab's Start Floor select is 36 px tall and draws
  "Floor1" at 922x423. (c) P4: the Tower sheet scrolls in two nested regions at 922x423 (its body 329 of 813 px, the climb stage 270 of
  392), so a swipe on the stage moves the stage, not the sheet.
- **2026-12-11 qa-engineer (lane/qa-phone-1211): a back-line hero's camera on a phone.** FIXED (camera) 2026-12-11 (art-director, lane/phone-reads 4ab9a74992: camera.js fightFit; world-core C12, WC-13); the floats stay lane/away-card-reads'. P3, owner: art-director (camera; the floats are
  lane/away-card-reads'). Repro: 922x423, view a Staff healer at Distance 5 in The Sewer with a party of four: the fight is often off the
  view or under the hunt bar, the Party panel and the action bar, and name plates ("Liss") and floats ("Cooked Shrimp", "Greater Mend")
  are cut by the top strip and the hunt bar.
- **2026-12-11 qa-engineer (lane/qa-phone-1211): words and money presses, P3 unless said.** (a) Settings, Interface: "Show tips: Coach cards
  under the icons and criers' calls in Local chat" names a Local chat the game does not have (tabs Global, Party, System, Combat; the
  criers speak in Global) (owner: game-designer). (b) Shop, Services, 922x423: "Blocks to buy daily" Off, 1, 2 are 39, 25 and 27 px
  wide side by side, on a setting that buys a 2 h block every day (owner: lane/away-card-reads, Services styles). (c) P4: Tamsin's board
  at 922x423, "Level 5 · 0.25–0.5 h (0.25 h party)" (.ht-row-lvl, nowrap, x 535 to 716) runs under the reward box (x 708 to 740)
  (owner: lane/tally-own-take; FIXED 2026-12-11 there: each piece of the Level line unbroken, the wrap at its dot, tally-window TW-21).
  (d) "Bless all" touching the Temper head is qa-mid (f), seen at 922x423 too.
  (owner: lane/tally-own-take). (d) "Bless all" touching the Temper head is qa-mid (f), seen at 922x423 too.
  (b) and (d) FIXED 2026-12-11 (art-director, lane/away-card-reads): the daily block presses are 44, 40 and 40 px wide (30 tall at the
  desk, 40 at 922x423; services-window SV-14, 2 mutants); the same rule styles the Work window's line (not shot); Temper stands 12 px under Bless all at
  922x423 (shot 40-services-phone-after; SV-13 holds it at 1440x900).
- **2026-12-11 qa-engineer (lane/qa-phone-1211): small reads and presses, P4.** Presses under 40 px, measured at 922x423 with a mouse: Town
  and Home 56x30, DPS and HPS 97x30, the Party panel's Remove 47x35, "The rest hunt on" 84x38, "All come home" 78x38, Leave party 86x30
  and Disband 69x30, Analyzer rows 30, a hunt's enemy links 98x23, the Book's links 28, Chat's link buttons 32, the summary's Back in town
  presses 36, Tally Abandon 69x36 (owner: art-director). Words (owner: game-designer): "Fixed green, colors kept for other outfits" over
  a Staff hero's empty Pick colors, "Fires automatically, set when below", "Blocks damage up to 143% of Max Hit", "Sell all junk: keeps 1
  Material stack (6 gp)", "Show the chat, small panel", "Tip: take a party to the Sewer" (colon-joined). Layout (owner: art-director):
  hero creation at 922x423 hides "You start with 3,200 gold." and its Name field scrolls away with the weapon list; the Town menu shows
  the hunt bar and the What next card through its items at 667x375 in a hunt; "Party of 3" stood a moment before "Party of 4" after the
  third recruit; Hunt summary's head carries a check mark while the hunt runs; in a hunt the bag's foot (gold, Dispatch loot) is the
  scroll's end (PH-35 pins it in town only).
- **2026-12-11 qa-engineer (lane/qa-phone-1211): tests/work-board-world.mjs (a manual walk) is stale.** P4, owner: qa-engineer. It exits 2
  (HARNESS) on the base and on this lane alike: G on a brand-new hero opens no Work window (Work joins the Path after the party's first
  10 minutes), so the walk never reaches WB-FIT, WB-KEEP or WB-PLAY. Repro: node tests/work-board-world.mjs. Fix: hunt the first 10
  minutes in the walk, or open Work after Settings, Show every window.
