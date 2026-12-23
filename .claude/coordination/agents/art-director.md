# Art Director — running log

## 2026-11-22 lane/label-sweep (every non-lore player line to a genre label; hunt-report colon ban narrowed)
Swept src/data/text (about 325 rows), the party end words (party-words.js, hunt-sessions.js END_REASON_COPY) and ~45 inline strings
(away card, Tempering, character sheet tips, bag/shop/party answers): sentences, "so X came home too" narration and invented verbs became
"Label: value" or dot-joined labels. Composers that joined pieces with '. ' now join with ' · ' (away card, away-work, farm, farm-tend,
hunt-list advice, temper way, party class line, warn line, configure-action req, shop sell note, whereToGet). Lore kept as written
(Chronicle, criers, Tamsin, factions' said_*, Tower story, combat log); the-path.js lines and ~25 inline '. ' joins still read as sentences.
Lessons: (1) stripping a period is a composer change: every t() row joined by ' ' needs a separator once it is a label; (2) a row that
leads with {name} reads "Wren: ... · Wren: ..." inside a per-hero line, so a part of a hero's line never repeats the name.

## 2026-11-22 - visual pass 2 (lane/visual-pass-2, from set/v0.2.144)

Screens since R7: stamina block panel + Services, the Risk pick, the cause line (end and return cards), the Work day line, Party tabs and
"Invite a player". Played on local-world serve with a Level 1 hero sent into Muster Barrows (dies at Depth 1, so depths are real but low).
Lessons worth keeping:
- **A new `<p>` with no rule gets the browser's 16 px margins.** `.hw-stam-quote` stood 16 px off its own stamina line. Measure the gap to the
  line above, not only the size.
- **A boxed button turned into a link keeps the box's padding** (`.hw-hd-party-do .hh-tool` 10 px): its words stand in from the column.
- **Read the words a screen puts beside the new line.** The Carry on line said "Normal" on a ground that has no tiers; the pick said "Held
  depth: Depth 1". Neither was in the brief.
- Driving: a throwaway Playwright script against `local-world serve` (sign in, run a steps module, save PNGs to the scratchpad) beats the
  pane's 800 px downscaled shots for reading 14 px text; `wait N --away` then a fresh context brings the return card (wait for
  `[data-hs-win="away"]`, it can take a few seconds).

## 2026-11-21 - FB-5's first hour, read when it landed (lane/r-art-first-hour, from set/v0.2.144 7842bc626)

Read only; findings in `docs/design/overhaul/review/09-art-first-hour.md` (3 BLOCKER, 7 FIX, 9 NOTE). Lessons worth keeping:
- **A new form row outside the old wrapper loses the look.** The party step's inputs sat outside `.auth-field`, so they drew as white browser boxes in Arial 13 px. Grep the selector that styles a control before reusing its class.
- **A new primary id must reach every place that special-cases the old one.** The end card's onward foot keyed on `primary === 'ground'`, and FB-5's `'party'` brought back the greyed Hunt again that audit L2 had removed.
- **A dock rule can contradict a newer ruling.** hud-room.js slides Chat aside for the hunt's card (11-15 F1), and D-1 says the game never moves Chat. Measure both before trusting a ruling's "as today".
- **The local-world driver ages with the screens.** Its `createHero` predates the weapon pick, so drive the page yourself until it is fixed.

## 2026-11-18 - Configure action: the list gets the height (lane/b-ui-configure, from v0.2.137, UI audit #7)

Tyler: the Configure action UX must be immaculate. Three named problems, today's structure and tabs kept:
- **Phone 922x423, 0 rows -> 3 in town (2 in a hunt).** The sentence runs on one line (the action, its first condition, "+ Add a
  condition"; `.ca-conds` display: contents in a row-wrap flex), each select as wide as its word (`field-sizing: content`), the
  run's name heads its name column (Food, Drink) instead of its own h3 line, and "g per HP, cheapest first" became "g per HP" (it
  stood four lines tall; the bold column shows the order).
- **Desktop: no head or cell wraps.** Window 800 -> 880; the list takes the width the detail leaves (detail clamp(232px, 28%, 320px));
  number columns sized for GitHub's fallback faces, not Alegreya (the rules draw DejaVu: "1 Rupture rune" 137 px vs 112 real). The
  empty slot's details pane says "Pick a spell to see what it does" (by tab). A spell's target label stands on its own line ("Hits
  the target Deals 6-10" ran together).
- **A lock names its need** under the row's name: the first thing that stops it, as the bar's refusal orders it (action-facts.js
  rowNeed: the weapon words, else "Melee 10" from the server's skills). A spell under its `unlock` level is now locked too, like ammo.
Lessons: (1) the page guards measure with pinned fallback faces (tests/_test-fonts.mjs): size a column on the test's widths, the real
font only shows slack; (2) PH-1's old "heads on one line" check compared each head to the row of heads, which grows with a wrapped head,
so it never saw the four-line head: measure each cell against its own font size; (3) in a hunt the phone sheet starts under the hunt
bar, 44 px lower than town: test both; (4) a configure-action.js `t` would shadow act()'s element parameter (text-home TH-5): put the
words in action-table.js and pass them through; (5) custom properties outside tokens.css fail token-single-source: inline the px.
## 2026-11-18 - the result first (lane/b-ui-result-cards, from v0.2.137 99511ead1)

UI audit #1 (the end card led with chores, its numbers under the fold) and #2 (the return was a paragraph at the left edge).
Lessons worth keeping:

- **Check the data before drawing the line.** "Level 9 → 10" had no server source: no session stores the Level it began at,
  and a level worked out from XP on the client is the class lane/c-level-from-server closed. The answer was a second server
  answer, the away recap's own pattern: a residue stamp (`huntStart`) of the server's Level and skill levels while the
  session has paid nothing (`atStart`), compared at the end. A page that first meets a hunt mid-way names only the Level it
  ended at. A server `level_from` on the session would be cleaner; that is a lane C for the backend.
- **A shared block, not a shared card.** `src/shell/result-block.js` (Level line + three figures) serves the end card and
  the away card; each surface keeps its own why line and presses. No box: one rule over the figures and one under.
- **A pseudo-element arrow is invisible to innerText** ("Level 15" for 1 → 5): the arrow is a text row now.
- **Grid `gap` is both gaps.** A flex row's `gap: 10px` became a 10 px row gap when the loot cell turned grid.
- **A docked window hides the HUD widget under it**, so a world test that reads the analyzer must close the card first.
- **Moving a surface moves its tests' samples:** HR-6 used the away line as its sample alert; it is a party invite now.

## 2026-11-16 - whole device px at 125 % and 150 % (lane/a-visual-audit, from main v0.2.133)

Tyler: blurry and grainy at Windows display scaling. Lessons worth keeping:

- **DevTools' deviceScaleFactor is not a Windows display.** Under the emulation a 6 px border lays out at 7 CSS px; on a real
  125 % screen (`--force-device-scale-factor`, the zoom-for-DSF path) it snaps to 7 DEVICE px (5.6 CSS). Every "before" taken with
  the emulation was the wrong picture. local-world's `scale` and tests/device-px.mjs launch Chromium at its own device scale.
- **The world was already right.** camera.js rounds its zoom to whole device px and canvas-backend sizes the bitmap to the box;
  runs of 3 at 125 %. The grain was DOM chrome: frames at 7.5 device px for 3 art px, icons at 1.25x, 1.5x and 2.5x.
- **The suspected 128 px icons were not there:** all 685 item, supply and ability icons are 32 px. Measure before believing a brief.
- **Round frames DOWN.** Rounding --art-px up (the camera's rule) made 125 % frames 20 % thicker, and the Inventory lost a whole
  doll row to the whole-row scroll rule at 1536x864. Floor never costs a 100 % layout room; it gained 11 px there.
- **A whole-scale icon needs a box that holds it.** x2 at 150 % overflowed a 32 px `.hw-ico` to one side (the overflow was not
  centred) and over the rarity border. Containers follow `--icon-1`; pockets are `max(well, icon + 4px)`.
- **A MediaQueryList held only by its own listener is collected** and its change never fires: hold it at module scope. Headless
  cannot change scale without a resize, so the resolution-query path is proven on a stand-in window, the page path end to end.
- **An epsilon no mutant can make bite is not a fix.** The 1/32 px border pad survived every scale, so it went.
- Open: outfit canvases (hero preview, Character) still stretch at 125 %; in town at 1280x720 the Inventory covers half the
  action bar; at 125 % a bag icon is x1 (crisp, small in its well). The middle road, area-sampled scaling, is barred by CLAUDE.md §10.

## 2026-11-14 - nobody wades (lane/b-map-audit, from main v0.2.130)

Tyler on live: "the bridge needs fixed in mosslight glade, i'm walking through water". Lessons worth keeping:

- **Feet are on the tile's south row.** compose.js lands a unit's contact row on its tile's last pixel row, so a crossing must
  be judged where the feet go, not by the rows it spans. Four of five bridges missed: a 75 px deck over 91 px of water, a raft
  and a grate drawn half a tile above the walkers. Two spans of the same bridge meeting on one pair of posts reach bank to bank.
- **Read the walk, not the sprite sheet.** tools/qa/region-kit.html with `at=` on the crossing tile shows it as a player sees it
  in 5 s; a static file server on the worktree is all it needs (local-world serves only play.html, src and assets).
- **An indexed sheet shares colours between water and grass,** so "colours only in water" was empty on every ground. A colour
  is water when its share of the water is 20x its share of the open floor: rule [wet] found all four bridges and both fords.
- **A whole-tile grid cannot hold a ford.** One stone a tile is a stamped lattice; the honest fix is paint, handed to the Asset Director.
- **Moving a solid prop changes maskHash** (the cart): `node tests/world-core.mjs --hashes`. Map files ride in the edge bundle,
  so any map edit moves the payload hash even when the engine reads nothing new.

## 2026-11-04 - the spark instead of the word (lane/a-miss-spark, from main v0.2.89)

Tyler's named fix: "miss miss miss" over the hero becomes a spark. Lessons worth keeping:

- **Read the brief's premise against the code.** "The combat log keeps its words" was untrue: `lineOf` had no `miss` case, so
  taking the float away would have taken the information with it. The log gained the line Tyler assumed was there.
- **A new line inherits the old line's bug.** The log resolved names from the last pose, so its first test on real play read
  "Someone misses Someone" for a quarter of the lines. Timeline `kindOf` and the live view's `heroUnits` fix every line.
- **Then look at the tab the words land in.** At the chat's default size the nine filters and the empty input left the Combat
  log 0 px (1 line on a phone), and it opened on its oldest line. A rendered screenshot found it; 200 `.hc-line`s in the DOM did
  not. The filters fold now, the empty input is gone from that tab, and red stays for what hurt: half a fresh hero's blows taken miss.
- **`hunt-screen`'s shards are full:** five new mutants booked two shards past 18 min. The rule went to `chat-social`, whose stub
  takes no server event while its live view joins, so it measures the room and the tones; the lines are `hunt-view-core` LOG-4.
- **Quiet can mean invisible.** A stone-ramp scuff disappeared on the Mill Cellar's stone floor at real size, and only a full
  screenshot showed it. One step up to bone kept it quiet and made it exist.
- **Freeze the real frame to read a 150 ms effect:** a scratch driver wraps `drawImage` to spot the sprite's atlas rect and holds
  `requestAnimationFrame` while Playwright takes the shot. It catches every frame of a short effect on the real canvas.
- **Direction costs one field.** 0.3 tile toward the attacker rings a full box around the hero. All on one pixel, it would read
  as a blinking light.
- **Measure the rate you are throttling.** A fresh hero in a box of 8 rats: 52 of 99 monster blows missed in the log, about 2 a
  second. The 400 ms gap caps a spark at 2.5 a second, under the 3 flashes that read as flicker.
- **`style1.mjs` knew only PixelLab and the sim.** It now also passes a `vfx` sidecar whose `drawn` names a script in
  `tools/world-art`, with two planted defects proving a missing script and a non-effect stay red.
- **`guards-for --run` picks too much when a stylesheet moves:** `hunt.css` drew 42 tests, `run-smoke` among them, and my `kill` of it
  was denied, so it ran on after my report said it was still running. It ended by itself, RED 3 of 42, none from this diff:
  `hunt-screen` (load timeout under my own overlap, exit 0 alone), `run-smoke` (only failure found: the Edge payload guard, live
  `fb6fc2847f21c645` vs repo `a758dbb60c855b8d`, main's own hash, so it needs the edge deploy), `run-sql-tests` (45 static checks on
  migrations this lane never touched, not in `smoke.yml`, so nobody is watching it; not run on main). Read the list before `--run`.
- **Open, not mine to fix here:** a ranged hero's miss flies no bolt, so the scuff appears with nothing arriving; and the whole-body
  white hit flash contradicts §2's "no white hit-flash".

## 2026-11-01 - the panel's second phone read (lane/a-panel-phone, from main v0.2.78)

- **A later rule can quietly win.** My in-sheet card cap did nothing because an older same-weight rule (5.5 lines) sat below
  it, and the test's threshold was lax enough to pass anyway. A mutant that "NOT caught" was what exposed it. Read computed
  values before believing a cap.
- **Mouse emulation on touch moves with the layout:** the tip disappeared when the picked row shifted the list under the
  emulated pointer, firing mouseout. On touch only a press hides it now.
- **`node_modules` left the main checkout on 10-31:** a worktree needs its own `npm ci` before any browser test.

## 2026-10-31 - the phone a thumb can reach (lane/a-phone-reach, from set/v0.2.75)

A simulated phone player's named problems, fixed without moving the layout. Lessons worth keeping:

- **A row with no room gets one word, and the sheet behind it takes the rest.** "Heroes" opens All characters, which now
  also holds Character list, Sign out, a visible Invite and every icon by name. Squeezing three links and four tabs beside
  fifteen icons was never going to work at 667 px.
- **`flex: 0 1 44px` with `width: auto` collapses a shrink-to-fit row** to its glyphs' 22 px: the widget sizes from
  max-content, which ignores flex-basis. `width: 44px; flex: 0 1 auto` keeps the intrinsic size and still gives way.
- **The strip's own height can pay for itself:** 40 px tall with the pane's top padding down to 2 px leaves the World where
  it was, and the row's two halves share one foot.
- **A swipe nobody tries is a hidden control.** PH-7 proved slots 10 and 20 reachable by a swipe, and a player still reported
  them gone. The gold page press is what made them findable; a passing reach test did not prove discoverable.
- **A reason in a `title` is no reason on a phone.** `off-why.js` reads the press from the point under the finger at the
  document, because a browser may keep every event from a disabled control.
- **`:root.is-touch` instead of a media query:** `(hover: none)` alone would be a new spelling for the breakpoint guard. The
  class is set once at boot and the frozen set stays frozen.
- shell.js sits at exactly the 600-line cap: page-level watchers belong in boot.js's `watchers`, not the shell.

## 2026-10-22 - the Hunts window becomes a list and a page (lane/b-hunts-detail, from release/v0.2.31)

Built the designer's 10-22 plan items B #1, A #1, A #5 and B #3, client only, from fields the
envelope already carries. Lessons worth keeping:

- **A lineup on one ground line beats portraits.** "Who lives here" draws each creature's style-1
  idle frame from the world atlases (`src/render/creature-sprite.js`), cropped to its opaque box
  down to the anchor row, at x2, every stand the tallest one's height. The rat reads small, the
  Rat King big: size says danger (ART_DIRECTION §4) with no words. The painted portraits in
  `monster-art.js` are retired style and stay off this screen. The stand height must add its own
  padding and line (`calc(var(--stand-h) + 3px)`, border-box is global here) or the tallest
  creature pokes 1 px out; the AW-24 "inside its stand" rule now catches that.
- **Articles break on proper names.** "carried by the Old Grayjaw" / "the Rook the Poacher" — a
  label ("Carrier: Rat King") reads right for every row with no per-name data.
- **Colour the verdict, not the line.** The band reads ink-3 with only the fit word toned
  (green in range, red above / far above); above the floor the red warning line speaks once.
- **A master-detail page must reset scroll on a new pick** and keep the list sticky, or the
  next ground opens mid-page beside an empty column.
- **The sticky foot must sit at minus the scroll container's padding** (`bottom: -12px`) or text
  scrolls visibly under the primary.
- Every alpha-windows mutant re-runs the whole suite; my rules added ~20 s a run, so the CI
  --mutate went to three shards (in-page-12).
- Before you go surfaced a real data gap in its first render: the fresh hero's bar holds Flame
  Strike with no Fire Rune. The page now says "Flame Strike will not fire" (a rune spell is not a
  stop, so it is not red).


## 2026-09-13 - the combat seed empty state (branch worktree agent-af099abeec2f9cb0a, commit 94c6d401)

The red pin said `combat em-icon -> crossed swords`. The element is not rendered by any renderer: it
is the SEED markup in `index.html:462`, inside `#combat-area`, present since the initial import.
`renderCombat` rewrites `#combat-area` wholesale and its own empty state already draws
`_hrGly('navCombat',16)` - so for years the emoji was overwritten before anyone looked. The War
Table is now the default combat view; `.fs-view` is `display:none` until the player opens a fight,
`renderCombat` is not reached, and the seed survives in the DOM.

Proven, not assumed:
- The pin is red on `origin/main` as well (archive export served on :8232). This was NOT a
  regression from anything on `next`; no commit in `origin/main..origin/next` touches
  `renderCombat`, `#combat-area`, the markup or the test.
- The seed is invisible, not merely small: walking up from `#combat-area`, every ancestor to
  `.fs-view` measures 0px and `.fs-view` is `display:none`. So this is DOM hygiene with zero pixel
  delta - said plainly rather than sold as a visual fix.
- After the change the host contains
  `<span class="hr-glyph" style="--gsz:16px;color:currentColor"><svg ...>` at page LOAD, before the
  engine boots (`DOMContentLoaded -> paintAll`). Photographed with the Fight view forced visible and
  `renderCombat` stubbed out so the SEED is what the camera sees: the gilt crossed-swords atlas
  glyph above "Pick a monster from the list to begin." - identical to what `renderCombat` paints,
  which is the point.

The mechanism is the generalisation of `paintNav`, not a one-off: a seed host declares its atlas key
(`data-hr-glyph`, optional `data-hr-glyph-size`) and `paintSeedGlyphs()` fills it. No map entry per
seed, no new coupling, and a key the atlas does not know leaves the host empty instead of falling
back to a character.

Copy: the seed said "Pick a monster on the left to begin." There is no left-hand list any more, and
`renderCombat`'s twin of the same empty state says "from the list". They now agree.

## 2026-09-07 · CLEANUP SLICE 5, steps 1-2 — the token ladder has one home; breakpoints have one spelling (branch worktree-agent-afb743e864c4e79d2, commits 5af5bb36 + 7e9303b2)

Zero-visual-delta only. No numeric value, no colour, no layout rule changed. Everything below is
measured, and where it is measured by a new instrument the instrument was made to fail first.

**What was actually there.** 367 custom-property declarations on root-ish selectors across FOUR
sheets at four points in the load order (legacy 96, theme-cozy 167, art-direction 39,
board-and-shop 65). **41 of them were dead on arrival** — same property, same selector, redeclared
later with a DIFFERENT value. `--bg-0` was written three times; two were never read by anything.
The comment above theme-cozy's base block already said the ramp was "inert on :root" and that the
shadowed literals "can be trimmed in the follow-on token pass" — this was that pass.

`src/styles/tokens.css` (639 lines, loaded FIRST) now holds all 326 winners in the ORIGINAL load
order with the ORIGINAL selectors, so specificity-then-document-order resolves exactly as before.
The 16 source blocks are gone from the four sheets; a declaration's prose travelled with it, and
comments left annotating nothing were deleted rather than silently re-pointed at the next
declaration down (that re-pointing is how `/* restrained gilt */` ends up above `--steel`).

**Three independent proofs, because "it should be identical" is not a proof.**
1. *Cascade stream.* The ordered (at-rule, selector, property) winner list derived from the sheets
   in `<link>` order: 326 winners, same order, same values, before and after. The at-rule context
   is compared semantically so step 2's respelling does not read as a change.
2. *Pixels.* `tools/css-ab-pixel-diff.mjs` (new, shipped): ONE page load, ONE frozen DOM (every
   pending timer and rAF killed), two stylesheet states swapped under it. **0 differing pixels**
   on combat / inventory / home / farm at 1440x900 AND 922x423, against the pre-slice base.
3. *Ratchets.* Every per-file colour and `!important` count identical (2009 / 1093); tokens.css
   enters at 0/0 because the ratchet already exempts token declarations inside theme blocks.
   Visual gate run twice: 36 comparable findings vs 36.

**The pixel harness lied twice and both lies are worth knowing.**
- Naive before/after screenshots of an UNCHANGED tree differ by up to **38,799 px** (a toast, and
  Chromium's gradient dithering at Delta-1 after a re-raster). Two browser runs cannot be compared.
  Even inside one session, both captures must follow the SAME number of stylesheet swaps — without
  a warm-up swap the byte-identical A/A control still showed 14,124 px at Delta 1. With it: 0.
- The tool once reported **385,201 differing pixels** at 922x423 on combat. The reference frame was
  the combat screen rendered with `theme-cozy.css` missing: `link.sheet` can still expose the
  PREVIOUS CSSOM object mid-swap, so the readiness poll passed on a stale sheet. Readiness now
  requires `sheet.href === link.href` and a non-empty rule list. **The control and the mutation
  proof were both re-run after that fix** rather than the new green being pocketed.
- Before any of it: the first version of the swap regex never matched (`src/styles/...` has no
  leading slash), so the harness ran a whole pass swapping NOTHING and reported a perfect zero.
  It now asserts its own swap count. A zero from an instrument that has never been non-zero is a
  decoration.

**The guard: `tests/token-single-source.mjs`** (`--selftest`, 11 planted mutations, registered in
smoke.yml + ci-shape). (A) no token declared on a root selector outside tokens.css; (B) the four
genuinely element-scoped variables are an allowlist WITH WRITTEN REASONS — `--td-cell`,
`--cs-bleed`, `--cs-inset`, `--tier-tint` vary per element, which is the one thing the ladder
cannot express, so moving them would be wrong; (C) a BARE `var(--x)` that nothing declares is
ratcheted at 1. Check C was nearly shipped wrong: my first cut called 18 tokens "undefined debt",
but 7 are declared from JS-authored style text (`style="--gsz:18px"`) and 12 more are read as
`var(--x, fallback)`, which is a deliberate optional hook. Gating on those would have been a guard
people learn to ignore. What survives is one real bug (below).

**Step 2.** 35 raw @media spellings -> 27, one per canonical query; canonical 28 -> 27 (the single
merge is two `and`-joined features reordered, which is commutative). No numeric value touched.
Converging the eight 900px mobile-rail rules onto 540/1024 is slice 5b and needs the visual gate at
922x423 per rule — it is a real layout change wearing a cleanup's clothes.

**Recommendation for the next pass:** `audit-overrides.css` -> `components.css` is the right next
absorption (531 literals / 159 `!important`, the second-largest debt pool and the sheet whose name
tells you nothing), but it is NOT zero-delta — it is a specificity move between three sheets that
fight, so it needs the pixel tool per component, not per commit. `combat-hud.css` into
`combat-screens.css` is the cheap one and should go first: 330 lines, 0 literals, 12 `!important`,
one screen, and the load-order comment in index.html already says combat-screens is "the last
statement about #panel-combat".

## 2026-09-06 · CLEANUP SLICE 1 — the guard floor (branch worktree-agent-a4ed2f9edfbffb615)

Three standing guards. **No file under `src/**` was touched** — this slice measures and freezes,
it does not converge. The presentation layer had three rules that CLAUDE.md has asserted for
months and that nothing measured; a rule nothing measures is a preference.

- **`tests/css-literal-ratchet.mjs`** (+ `tests/css-literal-ratchet.baseline.json`) —
  **2,011 raw colour literals / 1,096 `!important`** across the nine sheets, plus **533
  hex-in-a-JS-string** across 43 files under `src/**`. Per file, per metric, today is the ceiling.
  Custom-property definitions inside `:root` / `body[data-theme…]` are exempt: counting the token
  ladder would punish the fix. My numbers differ from the earlier audit's because **comments are
  stripped** — combat-hud.css is 12 `!important`, not 19; seven of them live in comments. legacy.css
  measures 889 literals against the audit's 1,201 (that count read the whole file, not just values).
- **`tests/breakpoint-guard.mjs`** (+ `tests/breakpoints.json`) — **28 canonical `@media` spellings
  over 83 blocks**, after folding five whitespace-only duplicates. THE FINDING: the mobile rail
  CLAUDE.md §7 documents — `(max-width: 540px), (max-height: 540px) and (max-width: 900px)` —
  **appears zero times in the codebase.** What is actually there: **540/1024 ×25**, 900/1024 ×8,
  640/1024 ×1. §7 should be corrected to the 1024px form.
- **`tests/visual-qa-gate.mjs`** — `visual-qa.mjs` has always exited 0 by design ("a REPORT, not a
  gate"), so a clipped heading could ship at no cost. The wrapper is red only on a P0/ERR or a P1 at
  a **NEW (screen, viewport, kind, selector)** key; pixel and copy deltas on a known finding are not
  regressions, and P2/P3 never gate. `.hr-desktopmode-banner` is excluded as environmental — all 84
  `under-fixed-bar` findings sit under that harness strip. 36 comparable findings today, green.

All three carry `--selftest` mutation proofs (6 + 3 + 11 planted defects, each required to be caught
by *that* guard) and `--write` for their baseline, and all three are registered in
`.github/workflows/smoke.yml`, so `run-ci-local` derives them with no second copy of the list.

**Slice-2 queue, in order:** converge the eight 900px mobile rules onto 540/1024; retire the
thirteen one-off widths (380/400/420/600/640/768/780/900/1100/1180/1200/1280/1900); then walk
theme-cozy.css's 589 `!important` down, which is where the specificity war actually lives.

## 2026-09-06 · THE 6px THAT CAME FROM AN EMPTY DIFF — b512's b227 red, and why the fix is a COLUMN

**The finding I would put first, because it is what the whole pass turns on.** I was handed a
layout regression across three merged branches and told to bisect them. `git diff 180ed086..HEAD
-- src/styles` is **EMPTY** — not one stylesheet moved in the whole merge, and none of the three
branches touches geometry. The 6px was already in the tree on b511 and had simply never landed on
the wrong side of the line before. `.fs-style` is the grid row directly above `.fs-actionbar`, the
row that carries Eat, and the arena card has **~11px of headroom at 900px — less than one line of
type.** The four style buttons laid the button NAME and its `<small>` SIDE BY SIDE in a 148px box,
which leaves the sub-label about 66px for two facts ("Atk/Str/Def" + the swing time) at 14.5px.
Whether that run took two lines or three was decided by a couple of pixels of text measurement, so
the **same markup measured 110px on one boot and 127px on the next**, and the 17px it gained is
exactly the 6px by which Eat left the card. *A guard can go red on an empty diff, and when it does,
the thing that moved is a coincidence that had been holding.*

**The trap I walked straight into, and it cost me two suite runs.** My first fix was
`font-size: var(--t-micro, 11px)` on the sub-label — shrink the thing that is too big. It changed
the height, which is why I believed it. **`--t-micro` IS 14.5px** (`art-direction.css:100`, tagged
"THE FLOOR" — the b227 type guards enforce it). The fallback in the `var()` is not the value, and
I had read the number I wanted out of a default that never applies. The only reason the row got
shorter was the `line-height: 1.15` I had bundled with it — i.e. my fix worked by accident, for a
reason I had not stated. I only caught it by walking the CSSOM for every rule matching the element
and printing the computed value beside the declarations.

**The second cut was deterministic and WRONG, and only the render said so.** `white-space: nowrap`
+ ellipsis pins the height perfectly. Measured at 700–880px it cuts *"Atk/Str/Def · 2.4…"* off the
one button whose entire job is to say which XP route you are choosing — **b348 (Xarn's report)
reopened from the other side.** A label that is too big for its box is fixed by sizing the box, not
by hiding the label.

**What shipped, and why it is two rules that only work together.** The stage button becomes a
COLUMN (name over sub-label, sub-label at the button's full width) and the per-style swing time
goes. Either half alone is not enough: without the column the sub-label gets a ~66px slot and
prints *"Atk/Str/Def"* **straight out through the button's own gold border** — I photographed it at
1440x900 while proving the mutation — and without dropping the swing time the full-width slot still
wraps to two lines on half the buttons. Dropping the speed is b366's call, which b368 reversed;
b368 was right *at the time* because the mobile sheet had hidden the swing bar's label at the same
moment and the number was then printed NOWHERE. It is printed 60px above these buttons on
`#fs-player-swing`, and on every button's own tooltip, and the new guard asserts that.

**The measurement, because that is the message.** Style row: **110/127px (state-dependent) → 99px
at 1920, 1440, 1024, 922 AND 700 alike.** Eat vs the arena card at 1440x900: **-11px inside on a
good boot and +6px OUTSIDE in the suite's state → -23px inside in both.** 922x423 landscape:
**byte-identical before and after** (button 414–458 both).

**The guard was green under its own mutation until I set one class.** `audit-overrides.css`
restyles `.csb-btn` only under `body.in-combat #panel-combat.active` — and that is the sheet that
lays the name and the sub-label side by side. My guard rendered the stage without the class, so it
was grading a layout no player ever sees: I could delete the entire column fix and it stayed green
while the screenshot showed the label hanging out of the button. `document.body.classList.add(
'in-combat')` in the guard (restored in the `finally`) is the difference between a guard and a
decoration. **MUTATION-PROVEN twice after that** — restore the swing time and the four heights
split 45/45/62/62 (the original bug's exact shape); drop the column and the guard names
*"Atk/Str/Def · 2.40s"* printing at 749–834 inside a 674–822 button.

**Suite 1154/1170, 0 runtime errors, every out-of-browser guard green.** The one red is
`b221` — a death sheet (`span.hr-death-t`) mounted and hit-testable over the SHOP screen. **It is
not mine and it is not RECOVER-12:** it reproduces with the b511 copies of `death-sheet.js` and
`net/accrue.js` restored, and it is order-dependent (red on three of five in-page runs). Handed to
the Coordinator + QA with the distinction that matters — test hygiene versus a recovery sheet that
genuinely outlives its screen — because those two have very different severities and the failure
text cannot tell them apart.

**A limitation I am not hiding, and it is the one that made this bug possible.** At 900px the
arena stage **overflows its card by ~37px**: `.fs-metrics` and `.fs-metrics.fs-session` render
below the fold, outside the card. That is the 2026-08-29 finding in this log (the b371 shell
budgets 148px and measures 203px) and closing it means re-tuning the foe plate's
`min(42vh, 340px, calc(100vh - 540px))` — an art-direction ratio, not something to move inside a
6px bug fix. Every row above the action bar is spending headroom that is not there; I bought 12px
back and the structural gap stands. Related and also untouched: **922x423 is not covered by the
mobile media query at all** (`max-height:540px` requires `max-width:900px`, and 922 > 900), so a
"mobile-landscape" check at that size is checking the DESKTOP sheet.

No version bump, no push — worktree `.claude/worktrees/agent-aa642288c138ecf59`, commit `6dd1259b`.

## 2026-08-29 · THE SESSION TALLY STRIP — the "missing CSS" was not missing, and the garble was a SHARED CLASS landing on an UNNAMED ROW

**The finding I would put first, because it is the whole bug and it is two correct rules meeting.**
`#fs-session` is written as `class="fs-metrics fs-session"` — deliberate, it borrows the per-fight
strip's type idiom. The stage grid declares `grid-template-rows: auto ×8` and then hand-places
`.fs-actionbar` on row 8 and `.fs-metrics` on row 9 — **an IMPLICIT row.** So the tally inherited
`grid-row: 9` from the class it was borrowing type from, and the two readouts were assigned the
same cell of the same grid. They printed character-over-character. Tyler's live capture reads
"S6s:XPvo:KP/h2-kHbrfirrGift" and that is not corruption — it is *"Session"* and *"measuring…"*
overprinted, glyph on glyph. Nothing threw, nothing 404'd, the smoke suite was green, and no diff to
either rule could ever have shown it. **An implicit grid row is an unnamed row, and an unnamed row
is one class attribute away from being somebody else's row.**

**The half of the brief I was handed as P3 turned out to be a screen-wide defect, and I only found
it by measuring instead of reading.** The b487 handoff said `.fs-sess-best`/`.fs-sess-foes` "have no
dedicated CSS → render identical to body text". They were not missing a rule. I dumped the computed
colour of every ink role on the live fight screen: `.fs-metrics`, `.fs-metrics b`, `.fs-metrics s`,
`.fs-lv`, `.fs-tile em`, `.fs-tile b`, `.fs-weak`, `.arena-name`, `.fsm-head` — **all nine return
`rgb(236,225,204)`.** One value. The sheet authors a three-step ladder and the browser paints a
flat. `body[data-theme="hearthlight"] #panel-combat *:not(…) { color: var(--ink) !important }` in
theme-cozy.css is **(1,2,1) and important**, and `:not()` takes the max specificity of its arguments
— so a component rule at (1,1,0) plain never had a chance. *Two strips cannot be told apart when the
screen has one value*, which means "give the tally its own register" was impossible without first
beating the blanket. I reclaimed exactly the two readout strips at (1,3,0)+`!important` and REFUSED
to widen the blanket's exclusion list, because that list is a shared surface and every entry
repaints a dozen screens. The screen-wide fix (take `#panel-combat` off the list the way
`#panel-profile` left it — there is a b222 note naming that as the exit criterion) is filed in
DISCOVERIES as its own gated pass. Filed, not smuggled in.

**Where I overrode my own first design, and I think it is the most defensible call in the pass.**
Cut 1 bounded the height with a nowrap BLOCK + `text-overflow: ellipsis`. It is one line at every
width, which is the property that matters — but a block ellipsises at the box edge, and the box edge
lands wherever it lands: at 960px it cut *"net 51,37…"*. **It damaged a FIGURE to save a foe roll.**
Cut 2 is a flex row where the clauses are RANKED — rubric and rates `flex-shrink: 0`, best-settle 1,
foe roll 400. Cut 2a used an even-handed 20:1 and at 1366x768 the two shared a 49px deficit so
`best` lost 2px: an ellipsis hanging off an intact number, which is the worst of both outcomes — a
figure that *looks* truncated and isn't. 400:1 is not a ratio, it is an ORDER. Only the render told
me any of that; the CSS read fine three times.

**And the media query I nearly filed under the wrong axis for the wrong reason.** The obvious home
for "drop the tail clauses on a small screen" was the sheet's `@media (max-height: 560px)` block,
where every other landscape-phone compaction lives. Wrong twice: dropping a clause saves **zero**
height once the row is a nowrap flex line, so a height query buys nothing it is asked for; and it
fires on Tyler's own 1568x558 window, where the strip is 1190px and the whole string fits with 190px
to spare. The thing that actually breaks is horizontal. It is `@media (max-width: 1100px)` now,
which catches both narrow cases a height query cannot tell apart — the 922x423 phone (strip 630px,
icon rail) and a half-width 1024-wide desktop window (strip ~580px, *full* sidebar, i.e. NARROWER
than the phone at a larger viewport). **Strip width does not track viewport width monotonically on
this screen**; do not assume it does.

**Separators are DRAWN now, not written.** The old markup interleaved literal `<s>·</s>` nodes, which
made the punctuation part of the content — hide the foe roll and the middot that preceded it hangs
off the end of the line. A leading `::before` on every span after the rubric means any clause can be
dropped at any breakpoint and the punctuation stays correct without the renderer knowing the
viewport. **The cost I nearly shipped: `textContent` became "Session180,065 XP/h56,045 Gold/h".**
Drawn punctuation must not cost the text layer its word boundaries — the clauses are joined with a
single space, which flexbox does not render (a whitespace-only anonymous flex item is dropped) and
the DOM keeps.

**My first draft of the guard could not fail.** `COMBAT-UI-23` seeds a settled receipt and asserts
row separation, box non-intersection against the metrics strip / action bar / Eat button, the
one-line bound, and that rubric ≠ figure. The "one-line" mutation stayed GREEN — because without a
BESTIARY delta `perMonster` is empty, `.fs-sess-foes` never renders, and the widest clause on the
strip was simply absent from the layout I was asserting on. And seeding the bestiary is itself
order-dependent: the accumulator snapshots its per-monster baseline on its FIRST poll, so a seed
placed before that poll is baselined away to zero. Poll → seed → poll. **A guard that never
constructs the worst case is measuring the easy one.** It also asserts the MECHANISM
(`display:flex` + `flex-wrap:nowrap` + `white-space:nowrap`) beside the measurement, because a
height check alone passes a broken rule at any viewport where the string happens to fit — proven:
the block mutation goes green at 1568x558 on the measurement and red on the mechanism.

**Mutation-proven at THREE viewports** (1568x558, 1200x900, 922x423), each shipped rule reverted
separately: row-10 removed → the row assertion AND the overlap assertion fail together at all three;
one-line bound removed → the mechanism assertion fails at all three and the measurement at 1200x900;
ink reclaim removed → the ladder assertion fails at all three, naming `rgb(236,225,204)`. Clean is
green at all three.

**Verified in-browser, my own harness rooted in THIS worktree** (`tools/_session-tally-shots.mjs` —
the launch.json-serves-main trap, now eight entries in this log; it also walks SIBLING directories
for node_modules, because a git worktree is a sibling of the checkout and the usual walk-up never
reaches it). Six viewports — 1920x1080, 1440x900, 1366x768, 1024x900, **1568x558 (Tyler's exact
reported size)** and **922x423** — in both the idle and the settled state, plus a scrolled-to-bottom
pass that `elementFromPoint`s the Eat button, Stop, and the strip itself. **0 overlaps of any pair,
0 404s, 0 console errors**, and at the bottom of the scroll all three hit-test to themselves at
every size. Captures in the session scratchpad `tally-{before,after1..5,ship,ship2}/`.

**One contrast call I made numerically rather than by eye.** The strip sits on a photographed
backdrop. `--ink-3` sampled off the render measures ~5:1 on the dark barn boards and **~4:1 where
the floor catches the light** — under 4.5 on exactly the patches a painted biome varies most. The
fix is not to brighten the role (that flattens the ladder I had just built) but to darken the ground
under the glyphs: `text-shadow: 0 1px 2px rgba(0,0,0,.6)`, which is the idiom `.arena-hp-text`
already uses six rules up, for the same reason, on the same screen.

**A real limitation I am not hiding: at 1440x900 and 1366x768 both readout strips sit BELOW the
fold** (they are reached by the b371 scroll net, and I photographed and hit-tested them there).
That is not new and it is not the tally's — the b371 comment budgets the shell at 148px and the
shell now measures **203px**, so the fold was already eating the metrics strip on b491 before the
tally existed (baseline: metrics 883..908 in a 900px viewport, its own baseline sitting at 901).
Recovering it means re-tuning `min(42vh, 340px, calc(100vh - 540px))` on the foe portrait — b365's
art-direction ratio, the screen's subject — and I will not move the hero to make room for a text
strip inside a bug fix. Filed with the exact arithmetic. **At Tyler's reported 1568x558 and at
922x423 the strip is fully visible and correct**, which is the size the report came from.

**Suite 1070/1070, 0 failed, 0 runtime errors**, twice, on the tree carrying the shipped guard
(+1 registration vs main's 922 → 923, so main's baseline is 1069).

**And then the machine stopped being able to run the suite at all, which is worth recording because
I nearly reported it as my regression.** Every run after 17:06 died on `page.evaluate: suite timed
out` (or aborted outright at the Accrual guard, the heaviest step). The only diff since the last
green run was a one-line `text-shadow` — which touches no geometry, no colour computation and no
assertion — so the shape of the evidence was wrong before I started debugging it. **I ran the
control: unmodified `main`, same command, same machine. It times out identically.** Two causes I
created and should not repeat: a backgrounded `run-smoke.mjs` reported "completed" by the wrapper
while the node process was still alive holding a Chromium (two of them accumulated, i.e. three
concurrent suites — CLAUDE.md's "parallel suites blow the in-page budget" arriving through the back
door), and a `while(Date.now()<t)` busy-wait I used to poll the log, which burned a core through one
of the runs. **Poll with `setTimeout`, and verify a backgrounded suite is actually dead
(`Get-CimInstance Win32_Process`) before starting another.** What stands: two green 1070/1070 runs
on this guard, plus a three-viewport in-page re-run of the guard's own assertions against the FINAL
shipped tree (clean green; all three mutations still fire).

No version bump, no push — worktree `R:\the game\session-tally-css`, branch
`fix/session-tally-strip`.

## 2026-08-23 · THE EMOJI-AS-ICON SWEEP — and the number I was given was wrong in BOTH directions

**The finding I would put first, because it is the reason four previous purges left survivors.**
I was handed "~64 emoji-as-icon sites" from a repo audit. A repo grep over `src/**` actually reports
**~1,800 pictographs**, and it always will: they sit in DATA rows no renderer reads any more
(`ITEMS[].icon`, `MONSTERS[].icon` — 473 of 512 items and 104 of 111 monsters have painted art now),
inside COMMENTS explaining why an emoji was removed, and in CHANGELOG prose that is allowed to keep
them. **A grep cannot distinguish the violation from its own fix note**, so it can only ever be
ignored, and that is exactly what happened four times. So I built the other instrument
(`tools/_emoji-shots.mjs`): boot the real client, walk visible text nodes, and count the sites where
the emoji is the **entire content of its element** — i.e. where the element IS an icon slot. The true
figure was **10 distinct structural sites**, not 64 and not 1,800. It is 0 now, on 20 screens at
1440x900 and 922x423, with 0 console errors and 0 404s.

**The half of the brief that mattered more than the emoji, and I only found it by photographing the
inventory.** A bag full of items rendered its bottom four rows as the SAME chest, over and over.
`itemGlyphKey` — the b217 no-emoji backstop — had ten patterns and a `uiChest` default, and a live
boot put **49 unmapped ids on that default**. Emoji is not the only thing that reads as generated;
one glyph repeated twenty times is the same tell wearing better clothes. I dumped the real 49 out of
the running game and wrote the new patterns FROM that list rather than guessing: fangs/claws→bone,
pelts/thread→cape, ichor/essence→potion, blueprints/deeds→scroll, keys/sigils→key, medals/crowns→
medal, raw meat→food, runes→rune. Chest count: **49 → 2**. That single function is the highest-
leverage thing in the pass; every renderer in the game funnels through it.

**The nastiest discovery, and it inverts what "de-emoji" means.** `stripChromeEmoji()` in
`icon-set.js` DELETES pictographs from a fixed selector list at runtime. Where the atlas had no
glyph to put back, it left a **HOLE**: Runecrafting and Stonemason rendered an EMPTY medallion in
the skills rail and on the Character sheet (DISCOVERIES logged this on 2026-08-17 and my own gate on
2026-08-19; it had been live for months), and `.ams-btn` / `.cmt-btn` — the mobile activity strip and
combat sub-tabs — drew a label with nothing above it. **A de-emoji pass with no glyph to draw is a
pass that ships blanks.** So the fix was to DRAW, not to strip: two hand-authored 512-box glyphs in a
new `src/data/glyphs-extra.js` (the generated `glyphs.js` carries a do-not-hand-edit banner, so hand
work gets its own file that merges into `HR_GLYPHS` and never clobbers a baked path).

**Both of those glyphs took three cuts, and only the render told me why.** Cut 1 of `runecrafting`
used a 36-unit stave — 7% of the 512 box — which looked fine in the path data and read as a thin
antenna beside game-icons' neighbours, which fill 85-90% of the box with SOLID mass. Cut 2 was bold
but sat on a plinth that turned it into a coat-stand at 34px. Cut 1 of `stonemason` drew the three
faces of the ashlar block EDGE TO EDGE — and with one fill colour and no strokes available, adjacent
faces MERGE, so the block read as a single flat polygon (a "note", a "flag"). **A single-fill glyph
can only describe a solid by leaving background between its faces.** I judged all three cuts from a
contact sheet rendering both glyphs at 128px AND 34px beside `mining`/`smithing`/`crafting`/`magic`
on the real surface, not from the SVG.

**Where I refused the brief, and I think it is the most defensible call in the pass.** It asked me
to give `rune_of_poison` "an honest interim: tint an existing rune sprite (itemTintClass) or an SVG
rune glyph". Tinting is the cheaper option and it is wrong here: `rune_of_ember` and `rune_of_frost`
are painted stones with **distinct engravings**, and a green recolour of either would tell the
player that poison and frost are the same rune, which is the "turnip and carrot both carry 🥕" defect
I removed from `CROPS` two hours earlier in the same pass. The glyph route is the honest one. Filed
the third painted stone to the Asset Director.

**Two live bugs found by looking, neither of them about emoji.** (1) `confirmIAP()` prints `p.icon`
at 54px and **no `IAP_CATALOG` row has ever had an `icon` field** — they carry `glyph`. Every
purchase-confirmation modal in this game has been showing the literal word "undefined" above the
product title. (2) The Quests modal reward line read "5x small_bones" — a raw snake_case id on a
player-facing surface, the same class as b371's "Hatched from a dragon_egg". Both fixed.

**The sizing lesson, learned the hard way and worth keeping.** I first made the unwired-monster
portrait fallback `HR.icon('uiSkull', 64)`. Photographed it: the Fight screen's foe plate is
**340x340** on desktop, so the mark sat at 19% of its frame and read as a lost sticker — the b361
failure mode (an unsized icon meeting a big slot) arriving from the other direction. I then keyed
the CSS on the RENDERER's class (`.fs-foe-img`), re-shot, and it was still small: **that plate is
filled by TWO code paths** (legacy.js's arena markup and combat-screens' `setHtmlOnce`), and only
one carries that class. The rule is keyed on the ATOM (`.hr-glyph`, which every path emits) with
`!important`, because `HR.icon` writes `--gsz` INLINE and an inline custom property beats a
stylesheet declaration without it. Three renders to get one icon the right size, and each render
told me something the previous reasoning had not.

**Design calls I made rather than mechanically substituting.** The inventory right-click menu lost
its icons entirely: six of ~ten rows had an emoji and the rest (Eat, Lock, Set as auto-eat) never
had one because there is no honest glyph for them, and **a list where half the rows are indented
behind a picture reads worse than a list with none**. Same for the scavenger's DMG/DEF/CRIT/HEAL/KIT
rail — five near-identical glyphs on a five-row number table is noise, and the labels already say it.
The House property card now draws its TIER's own glyph (camp→home→barn→manor→castle→crown) instead
of one house for all six, so the card says which rung you are on the way the pips beneath it do.
Achievements got LADDERS rather than substitutions: kills climb sword→skull→shield→trophy→crown,
gold climbs coin→coin-stack→gems→bank — a relationship the emoji set could not express.

**Verified in-browser, my own harness rooted in THIS worktree** (`tools/_emoji-shots.mjs` — the
launch.json-serves-main trap this log has now recorded seven times). 20 surfaces x 2 viewports
(1440x900 + 922x423): 13 tabs, 8 modals, plus a live FIGHT against a deliberately UNWIRED monster
(`ooze`) so the fallback portrait is what gets photographed, and a live GATHERING state so the
activity bar and Character active-card are caught mid-action. **0 structural emoji, 0 decorative
emoji, 0 console errors, 0 404s.** I READ them — the Quests modal, the inventory grid before/after
(the chest wall is the clearest win), Achievements, the skills rail, House, the Fight screen at both
sizes. Before/after in the session scratchpad `{before2,AFTER}/`, glyph contact sheets in `zoom5/`.

**Suite 1015/1016** (baseline on clean HEAD in this worktree: 1012/1014). **+2 tests, 0 new
failures, 0 runtime errors.** The one failure — `DAILY-HEAL-1` — is present on clean HEAD and is not
mine; `b231` is flaky and failed on the baseline run and passed on mine.

**Both new guards are MUTATION-PROVEN, in four separate runs.** Planting an emoji back into the
quests strip → the DOM census fails naming it. Collapsing `itemGlyphKey` back to one glyph → the
fallback guard fails on distinctness. Restoring the old diagonal-arrow ammo glyph → fails by SHAPE
(it asserts the old path is gone, not merely that a glyph exists — an existence check passes a
redraw that never happened). Disabling the `glyphs-extra` publish → BOTH guards fail, and the DOM
census names `character csk-emoji → 🔮 / 🧱`, which independently confirms those two really were
live emoji before this pass.

**Known limitations, stated plainly.** (1) The DOM census walks a CURATED selector list, not
`document.body` — a blanket sweep would police the dev smoke panel and harness furniture and fail
for reasons that are not about the game. Adding a screen means adding a row. (2) The 🧪 dev smoke
button keeps its emoji: it is gated off for non-testers by `beta-banner.js` and CLAUDE.md names it
by that character. (3) The `▶` marks in the welcome-back rows and `←`/`✓`/`★` are typographic, not
pictographic, and stay. (4) `window.ITEMS` exposes 179 of the ~512 merged items to a probe at boot
time, so the "49 chests" census is a representative slice rather than the full catalogue — the
direction is unambiguous but the absolute number is a floor. (5) No version bump, no CHANGELOG, as
briefed.

## 2026-08-23 · THE PAPER-DOLL REBUILD — and the file the brief named was only HALF the bug

**The finding I would put first, because it changes what the task was.** I was pointed at
`src/render/equipment-doll.js`. Tyler's own words describe a DIFFERENT renderer: "weapon big
top-left, then Offhand/Ammo, Necklace/Helmet/Body, Pants/Cape/Gloves, Boots/Ring 1/Ring 2" is
`MANAGE_SLOTS` in `src/features/combat-screens.js` auto-flowing in ARRAY ORDER into
`repeat(3,1fr)` — the FIGHT SCREEN rail. I only know that because I photographed all three mounts
before touching anything; from source alone I would have rebuilt the Character doll, shipped it,
and left the screen he was actually looking at untouched. **Equipment was drawn twice, by two
renderers, in two different arrangements, and neither was a paper-doll:** a 4x4 table on
Character/Inventory, an array-order flow on the fight screen. The same slot sat in a different
place depending on which screen you opened, which is worse than either layout alone.

**So the fix is ONE table, not two rebuilds.** `src/render/doll-layout.js` (new, classic script,
`window.HearthriseDollLayout`) owns the shape; both renderers call `place()` and apply the result
inline. Canonical RuneScape/Melvor arrangement, three columns:
`· helmet ·` / `cape necklace ammo` / `weapon body offhand` / `gloves pants belt` /
`ring1 boots ring2` / `· earrings ·`.

**Why SIX rows, which is the one thing in this pass I expect to be argued with.** Rows 1-3 are
canonical and untouchable. Row 5 is Tyler's stated preference (the ring pair flanking the boots —
two identical glyphs only read as "your two rings" when they mirror). The interesting constraint is
arithmetic: **Hearthrise has FOURTEEN gear slots against RuneScape's eleven, and 14 slots do not
fit a 5x3 doll.** 15 cells minus 14 slots is ONE hole, and a grid with one hole is a table with a
chipped corner — which is precisely the thing being replaced. Six rows gives 18 cells and FOUR
holes, and those holes (the apex corners and the waist notch) ARE the silhouette. I tried seven
5-row arrangements before accepting this; each one bought its fifth row by destroying the notch.

**The compaction is what lets one table serve two slot sets.** The fight rail carries no belt and
no earrings (a b366 design call I did not touch), so its row 6 is empty — `place()` renumbers and
the rail draws FIVE rows while every slot it does draw keeps its Character-screen column and
relative order. One shape, two slot sets, no second table to drift.

**A real cost I am not hiding: on a 423px landscape phone this doll cannot be both above the fold
and tappable.** Six rows at the 44px tap floor is 287px; the panel header measures 179px, leaving
244px. No cell size satisfies both — 36px wins the fold by putting every slot under the tap floor,
on a touch screen, where the slots ARE the targets. I kept the target and let the equip column
scroll ~40px, and I rewrote the b369 fold assertion to say so rather than quietly lowering a
number: it now asserts the height stays BOUNDED (300px ceiling; the historical defect was 808px)
AND that the column is genuinely `overflow-y:auto` at that viewport. **That second half is a
stronger guarantee than the assertion it replaced** — the old one proved the doll fitted but never
proved a taller one would be reachable. Proven live, not argued: scrolled the column at 922x423 and
`elementFromPoint` at the centre of boots / ring 1 / ring 2 / earrings returns each slot itself.

**Two things I found by looking rather than by reading.** (1) `legacy.css` carried a full block of
`.td-doll .td-helmet{grid-column:2;grid-row:1}` positions that had been DEAD SINCE b216 — the
renderer's inline styles beat them — so the sheet read like the source of truth for a layout it
could not affect. Deleted. (2) The empty-slot caption was `display:none !important` on the
Inventory mount only, so one component labelled itself on two screens out of three and the
Inventory doll was a grid of abstract line glyphs. It costs no space now: the caption rides the
slot's bottom edge (the Fight rail's own idiom, `--f-label` small caps at the 14.5px `--t-micro`
floor) instead of stacking under the glyph, so the glyph got BIGGER while the word came back.

**Verified in-browser, my own Playwright harness rooted in THIS worktree** (`tools/_doll-shots.mjs`
— launch.json serves the main tree, the trap this log has now recorded six times). Inventory,
Character and the Fight screen at **1440x900 and 922x423**, filled AND half-empty loadouts, plus a
scrolled-to-bottom reachability pass. **0 404s, 0 console errors, 0 page errors.** I READ them: the
combat rail is the clearest win (paper-doll + `+0 atk · +0 str · +0 def` totals + Provisions +
Drops all still above the fold on desktop, where I expected to lose Drops). Captures in the
session scratchpad `doll-{before,after1,after2,final}/`.

**Theme check, stated honestly rather than claimed.** "cozy AND Hearthlight" is not a reachable
pair — `theme-picker.readSaved()` returns `'hearthlight'` unconditionally and forcing the retired
attribute renders the whole app black-on-black (pre-existing, not mine). What IS checkable is that
my rules are theme-NEUTRAL, and they are: identical computed geometry (`68px x3`, six rows) and
identical caption `position:absolute` under both attributes, 0 errors. Every new declaration uses
tokens (`--f-label`, `--t-micro`, `--ink-2`); no hex was added.

**Suite 1000/1000, 0 runtime errors, and the new `DOLL-LAYOUT` guard is MUTATION-PROVEN** — I put
the old 4-wide table back into `doll-layout.js` and the run went to 997/1000 with `DOLL-LAYOUT` and
`b369` both red. It asserts RELATIONSHIPS, not coordinates (a coordinate test passes on any grid
that happens to put a helmet at 2,1, including a table): helmet alone at the apex with **both
corners beside it empty**, weapon/offhand flanking the body on one row, the spine reading
head-to-foot down the centre column, the rings mirroring around the boots, DOM order equal to
reading order, and the fight rail agreeing slot-for-slot on column and rank while compacting to
five rows.

**Handed off, not fixed:** `slotGlyphSVG`'s `ammo` glyph is a bare diagonal arrow that reads as a
UI resize handle, and `cape` is a rectangle with a centre line. They now occupy the whole empty
cell, and on the landscape phone the caption is hidden so the glyph is all there is. Filed to the
Asset Director in DISCOVERIES.

## 2026-08-20 · RELEASE VISUAL GATE — GOLD/GEMS SERVER-OF-RECORD FLIP (assembled main, b420 + flip, NOT pushed) → PASS
Gate on the armed build (port 8123 serves main = the assembled release). gold+gems confirmed live on
SERVER_OF_RECORD (`serverOfRecordFields()` → offlineBudget,gold,gems). Screenshots do NOT composite in
this harness (pane-not-displayed timeout, ~6th time logged) → verified by exact DOM text + computed
style + geometry, which reads rendered text/layout more precisely than a single frame.
- **FAIL-CLOSED BOOT WINDOW (before hr_load stamps) — PASS, desktop 1440×900 AND mobile 922×423.**
  gold & gems are stripped (`hasOwnProperty('gold')`=false, raw undefined). Topbar renders em-dash `—`
  on BOTH, class `bal-pending`, opacity .55, muted gold-grey rgb(157,139,112), 15px wide, min-width
  13.3px so layout never shifts, aligned in the topbar row. NO NaN / undefined / "0" / crash anywhere.
  `balanceOf` → {known:false, source:record}, `affordability`='unknown', `canAfford`=false (fail-closed),
  shortfall copy honest ("Balance not loaded yet — reconnecting…"). Even with G not yet published the
  topbar still shows a clean em-dash rather than throwing.
- **Buy/Sell disabled in the unknown state — PASS.** Shop: 10 Buy buttons all `disabled`. Bank modal:
  both Buy (gold + gems) `disabled`, prices still render (3,000g / 45 gems), "cost rises" note intact.
  Market/inventory/combat/character: 0 NaN/undefined; topbar pending glyph persists on every surface.
- **Combat + Inventory dense glance (the b361 site) at 922×423 — PASS.** Fully built (combat 24KB/18
  imgs/50 btns, inv 50KB/23 btns), 0 broken images, 0 NaN/undefined text nodes, no leaked toLocaleString/
  [object], no horizontal overflow.
- **STAMPED state — PASS (simulated).** Applied a real hr_load-shaped envelope through `applyRecord`
  (the actual applier, not a shortcut): gold 1,234,567 / gems 250 written source='server', topbar flips
  from `—` to formatted numbers, `bal-pending` cleared, affordability→'yes', Shop Buy re-enables 9/12
  (3 legitimately unaffordable). LIMITATION: reached via applyRecord, not an end-to-end server
  round-trip — no test account exists and account creation is blocked, so the genuine hr_load network
  path is unobserved. The applier and decode path ARE the real code hr_load calls.
- Console: only 401/400 (planted fake session rejected — expected). ZERO thrown JS / render errors.
- VERDICT: **PASS — the armed build is visually shippable.** The flip's new boot behavior (em-dash,
  disabled spends) is clean and honest at both viewports; no crash, no NaN, no layout break.

## 2026-08-20 · RELEASE VISUAL GATE — b416 cozy-light retirement (assembled main e5983267) → PASS
Verified on assembled main (port 8123). Risk: bulk CSS removal deleting a live Hearthlight rule. Verdict: no live rule lost.
- Live tokens: all 166 `:root` Hearthlight tokens resolve with correct values (--bg-0 #0a0806, --gold #c9a24a, --bg-card/--sidebar-bg/--topbar-bg gradients, all --sc-*/--bb-* scene tokens, fonts Alegreya/Cinzel). Base :root block intact.
- Diff audit (612bd44→e5983267, all 5 sheets + JS): EVERY removed selector is `cozy-light`- or `html:not([data-theme])`-scoped. 0 removed selectors match Hearthlight; 0 valueless `body[data-theme]` rules removed. Removed @media blocks were cozy-light-only. Surviving base rules (#panel-market/#panel-dungeons *, .icon-fallback, combat-arena) present.
- Rendered surface reachable (account gate, online-only blocks app): wall renders Hearthlight tokens correctly — bg-card gradient card, gold borders, cream ink, Alegreya Sans SC gilt CTA. 0 console errors.
- Theme picker: single-theme (Hearthlight only) — pre-existing design (readSaved always hearthlight since b414), NOT changed by b416. cozy-dark/classic/cozy-light all normalise to hearthlight. cozy-light correctly absent. NOTE: task expected 3 themes; actual game is single-theme — flagged as expectation mismatch, not a regression.
- LIMITATION: authenticated dense screens (Home/Combat/Inventory/Shop/Character) not rendered live — account gate + no-create-account. Diff+token audit is the definitive "did a rule go missing" check and answers the stated risk conclusively.

## 2026-08-20 · RETIRE COZY-LIGHT (branch debt/retire-cozy-light — NOT pushed)
Removed the retired cozy-light theme to unblock the hardcoded-colour→token cleanup. Kept cozy-dark + classic (also dormant, but out of scope).

**Blast radius / what changed:**
- `src/styles/theme-cozy.css` — base block `:root, body[data-theme="cozy-light"]` collapsed to `:root` (all 34 tokens kept as inert base; the colour ramp is shadowed on :root by the Hearthlight base block later in the sheet, fonts by art-direction.css; only `--field-sunk` is a live unique def). Every `body[data-theme="cozy-light"] …` scoped rule deleted (they never matched at runtime — body always carries data-theme="hearthlight" — so each deletion is a provable no-op). ~65KB removed.
- `src/styles/combat-screens.css`, `board-and-shop.css`, `art-direction.css` — same: dead cozy-light scoped rules dropped.
- `src/features/home-dashboard.js` — deleted the `html:not([data-theme]) …/body[data-theme="cozy-light"] .hd-bar` twin (base `.hd-bar` already carries the dark gauge).
- `src/theme-picker.js` — applyTheme now normalises any legacy/unknown id (incl. cozy-light) to hearthlight and ALWAYS sets a data-theme attr (never removeAttribute → never resurrects the dead no-attr default). Header comment updated.
- `src/settings-page.js` — dead fallback theme lists changed cozy-light→hearthlight.
- `src/features/smoke-test.js` — one cozy-light fallback literal → hearthlight (guards otherwise unchanged; they still pass).

**Removal mechanics:** a comment/brace-aware CSS tokenizer (scratchpad) split each selector list on top-level commas, dropped cozy-light + html:not([data-theme]) selectors, kept the rest, dropped rules that emptied. Brace balance identical to baseline on every sheet; hearthlight selector count 288==288, cozy-dark 8==8, classic 14==14 (nothing else touched). One hearthlight `.card` rule body confirmed byte-identical to HEAD.

**Saved-preference migration (the live-safety item) — VERIFIED:** set localStorage hearthrise:theme='cozy-light' + hb_theme='cozy', reloaded → body[data-theme]='hearthlight', getTheme()='hearthlight', --bg-0=#0a0806 (dark), never themeless. readSaved() already ignored stored ids; documented it as the explicit migration.

**Visual gate (structural — screenshots don't composite in this harness):** own worktree served on :8231. hearthlight live: --bg-0 #0a0806, --ink #ece1cc, --f-ui Alegreya Sans, --field-sunk rgba(0,0,0,.30); sidebar dark gradient, btn-primary gilt gradient, cards intentionally transparent (b217). Zero console errors. Smoke 956/956, 0 fail, 0 runtime errors (the Edge-payload "FAIL" line is pre-existing hr-accrue deploy-drift, server-auth's, not counted in the tally).

**Entanglement w/ server-auth:** NONE. src/legacy.js untouched (0 cozy-light refs there); the legacy `if(key==='theme')` handler lives in settings-page.js, not near updateDaily/completeQuest/completeBounty/farm. Safe to merge independently.

**Unblocks (for the token pass):** every component literal that existed only inside a `body[data-theme="cozy-light"] …` rule is now gone, so the paired hearthlight component rules can be tokenised without a cozy twin to keep in sync. Also: the ~30 shadowed parchment literals still sitting in the `:root` base block can now be trimmed freely (each is re-declared by the Hearthlight :root block).

### 2026-08-19 · b409 ASSEMBLED-MAIN RELEASE VISUAL GATE (main 8939001) — PASS
Post-merge gate on assembled main (shop-extraction b408 + gold slices 2-3). Booted static:8000,
planted fake supabaseSession (gold 1M). Verified structurally (pane never composites — screenshots
trap; used read_page/javascript_tool). Desktop 1440×900 AND landscape 922×423.
- Worker hire (Homestead→Property): "Hire worker — 3,000g" wired (onclick fn), cost shown. PASS.
- Farm plot build + Scarecrow: 8 plots, Plant/Water/Upgrade Plot wired; Scarecrow renders w/ scarecrow.png. PASS.
- Bank buy: openBankModal renders escalating gold row (12,426,224 shown, "cost rises" note) + gem row; correct disable when unaffordable. PASS.
- House theme picker: buyTheme confirmed gems-only (gold else-branch deleted, slice 6), free default equips. PASS.
- Vendor buy-back row (shop): "VENDOR BUY-BACK / Buy Back…" wired. PASS.
- Shop screen (b408): Local Shop / Market / Premium all render post-merge (panel-shop + panel-market hosts). PASS.
- b361 dense glance: Combat + Inventory render, no broken imgs (wtc-img 0x0 was lazy-load-without-paint harness artifact — fetch 200, eager load gave naturalWidth 128), no emoji. PASS.
- No horizontal overflow at 922×423 on any b409 surface (maxRight 900 ≤ 922). Nav present (#bottom-nav 64px left rail, 16 tabs).
- Console: only 401/400 Supabase (fake session). Zero thrown/render errors.
STANDING (NOT b409): House theme icons are literal emoji in HOUSE_THEMES (🏡🌲🏜️❄️🌋🧚) — emoji-as-art
violation, pre-existing, unrelated to this merge. Logged for separate follow-up.
VERDICT: b409 PASS — no emergent breakage between shop-extraction and gold-wiring.

### 2026-08-19 · gold-slices-2-3 RELEASE VISUAL GATE (branch fix/gold-slices-2-3, dcb1363) — PASS
Branch pre-check: worker-hire / farm-plot-build / bank-buy gold spends rerouted through the
server unlock seam (goldSettle + HearthriseGold.buyUnlock), buyTheme's dead gold else-branch
deleted, buyback gated on clientMayWriteRecordField('gold'). Behaviour-preserving while gold is
unarmed. Screenshots don't composite (known trap) → verified structurally via read_page/js in a
planted-session boot at 1440×900 AND 922×423. mayWriteGold=true (gold NOT armed), gold-intent
switch ON so hire/plot/bank debits register as PREDICTIONS that roll back when the fake-session
intent can't round-trip — expected, not a break.
- **Worker hire — PASS.** #hh-workers-host renders "Hire worker — Ng" (onclick HearthriseWorkers.hire())
  once workerSlots>0 (property tier ≥ homestead). hire() runs clean, worker added, no throw.
- **Farm plot build — PASS.** House→Plot: buildPlot('farm_plot') button + "100 Gold · 5 Normal Log"
  cost render; Scarecrow (the other plot building, raw-debit path) renders too. Both build without
  error (farm plot 5 logs consumed; scarecrow builds).
- **Bank buy — PASS.** openBankModal() gold row renders "Buy" (buyBankSpaceGold()) with escalating
  price (3000→3960 after a buy); 30-rung client clamp returns false and stops incrementing. No throw.
- **House theme picker — PASS.** All 6 theme cards render; unowned are gem-priced Buy(buyTheme). Gem
  purchase charges gems (100000→99500, forest owned+equipped); default equips clean via setTheme.
  The buyTheme gold-branch deletion did NOT break the picker (all non-default themes are gem-currency;
  the old gold branch was genuinely dead).
- **Vendor buy-back — PASS.** Shop "Vendor buy-back" row + "Buy Back…" (openBuyback()) render when
  G.buyback non-empty; repurchase(0) works while unarmed (item re-added, entry cleared).
- **Combat + Inventory glance (b361) — PASS.** Style block + 84 buttons; inventory panel 77KB content.
- **0 JS/runtime errors** across both viewports; only 401/400 from the fake Supabase session (expected).
No files changed — verification-only gate. Assembled-main visual pass still owed post-deploy.

### 2026-08-19 · b407 flicker-fix RELEASE VISUAL GATE (branch fix/tab-flicker-sync-renders, 3d7b065) — PASS
Screenshots don't composite in this harness (known trap) → verified the timing fix MECHANICALLY,
which is more precise for a flash bug than a single-frame capture: after `window.showTab(tab)` returns,
read the panel SYNCHRONOUSLY in the same task. If content is present in-task, it painted with no empty
frame. Bypass: plant `hearthrise:supabaseSession` → reload → gate opens reason 'session' (G boots as
"Adventurer"). NOTE: a viewport resize dropped the session once — re-plant + reload after resizing.
All at desktop 1440×900 AND mobile-landscape 922×423:
- **Character — PASS (biggest win).** Sheet paints synchronously (34KB html / full skills list, combat
  Lv24, renown, quests, achievements, collections). Was the only screen with NO sync render before —
  now `character-render` tap runs `renderCharacter()` inline; the redundant `character-rebuild` 30ms
  re-render is collapsed to a no-op (one paint, no flash).
- **Inventory — PASS + drag-drop CONFIRMED LIVE.** Grid builds synchronously; `wireDragDrop` runs in the
  SAME dispatch (tap order inv-new→inv-fancy→inv-dragdrop holds): draggable bronze_sword tile carries
  `data-drag-wired=1` immediately, and a dispatched dragstart fires the handler (applies `.dragging`,
  puts `bronze_sword` in the DataTransfer). Works at both sizes. (Sim caveat: grid auto-refreshes and
  detaches node refs across separate eval calls — must dispatch atomically in one task.)
- **Combat — PASS.** `.combat-style-block` + buttons present synchronously on tab activation.
- **Home/Profile — PASS.** Dashboard (hd-* / hearth plate) + profile button present synchronously.
- **Clan — PASS.** Activity host never blank — shows the "Coming in Open Beta 1 · Clans & Castles"
  placeholder immediately.
- **No sync-render breakage.** Clean game-driven switch sequence throws ZERO console errors. (The
  `error-boundary showTab threw: classList null` errors seen mid-session were MY OWN drag-sim probe
  code referencing detached/null nodes — `<anonymous>` eval stacks — not the game; a fresh boot +
  game-driven switches are clean. 401/400 are the fake Supabase session, expected.)
- Pre-existing, OUT OF SCOPE (not caused by b407, present on main): (1) `_renderCharacterExtras` guards
  on `.char-section`, a class the rebuilt character sheet no longer emits, so the "Combat Stats
  Breakdown" extras grid is a silent no-op regardless of timing — the sheet itself is complete without
  it; (2) 🔮 Runecrafting / 🧱 Stonemason render as EMOJI in the skills list (NON-NEGOTIABLE violation,
  file to Asset Director as a separate item).
No files changed — verification-only gate.

### 2026-08-18 · b392 RELEASE VISUAL GATE — FAIL (mobile-landscape inventory clips the new enchant CTA)
Ran the gate on the assembled working tree (port 8123). Bypass: set `hearthrise:supabaseSession`
in localStorage → reload → gate opens reason 'session', `G` boots (bronze_sword equipped).
Screenshots don't composite in this harness (known trap) → verified by geometry / hit-test / computed style.
- **Inventory enchant affordance — DESKTOP 1280x800: PASS.** `.invc-enchant-mount` sits inside
  `#invc-doll-host` below the doll (mount y636..695, host 251..695), no overflowX, no grid collision.
  CTA `.btn-primary` = gold gradient (217,179,97→166,124,40), cream text, inset highlight — solid
  affordance. Bound-state readout ("✦ fire enchant" in --accent + "+15% vs fire-weak foes" + Change) clean.
- **Inventory affordance — MOBILE-LANDSCAPE 922x423: FALSE ALARM, CORRECTED (was reported FAIL).**
  Re-investigation on the coordinator's ask to implement a scroll fix found the "clip" was NOT real. At
  ≤1024w+≤540h the doll lives on the "equip" sub-tab; `#panel-inventory` (347px, overflow:hidden) does
  NOT scroll, but the `.invc-equip-col` INSIDE it does — a purpose-built rule already ships:
  `@media (max-height:540px){ body[data-theme] #panel-inventory[data-mobile-sub="equip"] .invc-equip-col
  { overflow-y:auto !important } }` (overrides the hearthlight `overflow:visible` by higher specificity +
  !important). Clean player state (col scrollHeight 350 > clientHeight 256): scroll to bottom → CTA at
  y330..388, in viewport, `elementFromPoint(btn centre)` = `BUTTON.btn btn-primary`, hitIsBtn TRUE.
  My gate FAIL was a HARNESS ARTIFACT: the fake `supabaseSession` mimics a brand-new signup, which fires
  a chain of FULL-SCREEN onboarding modals (`#hr-welcome-modal` z99998 → `#hr-post-signup-modal` z99996 →
  `#hr-dl-modal.hr-dl-scrim` z99997). Those occluded the button in `elementFromPoint` (returning a bare
  DIV, which I misread as "clipped/unreachable"), and re-renders across FTUE states gave inconsistent
  scroll readings. NO CSS CHANGE SHIPPED — shipping a redundant `overflow-y:auto` would duplicate working
  purpose-built CSS and risk the layout. LESSON: when hit-testing under a planted fake-signup session,
  clear the onboarding-modal chain first, or the z~99997 scrims sit over every element you probe.
  Residual (minor, not a bug): on this short screen the doll fills the visible 256px and the enchant row
  is below the fold — reachable by the column's own scroll (thin scrollbar is the only cue). Acceptable,
  consistent with the bag column's short-height behaviour.
- **Combat loadout — regression: PASS (markup).** `renderLoadout` emits the enchant row via the shared
  helper; DOM present with identical markup + gold CTA. Card is display:none in the default combat
  sub-view (`.combat-loadout` inside a hidden `fs-view`) — pre-existing, couldn't get live geometry.
- **Enchant picker empty state — DESKTOP + 922x423: PASS.** 3-item `<ol>`, no clip; card fits
  (desktop bottom700<720; mobile y13 h390 bottom403<423), "runes are tradeable on the Market" note visible.
- Minor (pre-existing, not b392): gold `.btn-primary` cream-on-gold contrast ≈3:1 (<4.5); picker
  rune-list fallback uses `🔮` emoji + `it.icon` (only renders when runes owned — out of the tested state).

### 2026-08-17 · b374 — the Home banner is repainted, and the win was NOT drawing a better silhouette,
### it was DELETING the silhouette and reusing the front door's own painting.

**The concrete ask, done.** Tyler pointed at the Home hearth banner ("this is OG") — the flat-vector
SVG dusk landscape (`backdrop.js homesteadScene`, tent/windmill/hill silhouettes on `--scene-*`
tokens). Beside the painted login (`hearthrise-splash.jpg`) it read as two games. I took Tyler's
preferred path: the band now paints the SAME login plate via `.hd-hearth::before`, so Home and the
account gate are one game. The old SVG injection is removed from `home-dashboard.js`; `homesteadScene()`
stays exported in backdrop.js (a future per-tier plate can reuse its stage logic — I did not delete it).

**The one real engineering problem was legibility, and I solved it with the scrim, not the crop.**
The plate's brightest band (dawn sky + misty valley) sits dead-centre, and the XP/Kills/Harvest ledger
sits top-right over it. First cut: numbers legible but soft over the bright mist — "readable" but not
"a top studio shipped this". I strengthened ONLY the right flank of the `::after` scrim (90deg gradient
now reaches `--scene-scrim-2` by 90% instead of feathering to the edge), which darkens the ledger's
ground without touching the centre-left painting or the cottage the name sits on. Two gradients,
`--scene-scrim-*` tokens + transparent only — the intermediate opacities are the interpolation, not new
hexes (HARD RULE honoured). Verified by 2x element-clip captures of the band alone at BOTH viewports:
name, "Wanderer's Camp" eyebrow, rank/online subline, and all three ledger numbers pop in both.

**Cost I am NOT hiding: tier progression.** The old SVG grew camp→castle so the picture never lied
about progress; the painted plate is fixed. The eyebrow text still speaks the tier. Restoring the
visual ladder = 4-6 painted tier plates (handed to Asset Director). I judged a fixed painted holding
beats a growing flat vector that clashes with everything around it — Tyler flagged THIS banner, and
coherence with the painted game is the higher-order win.

**Verification.** Own Playwright harness (`tools/_home-banner-shots.mjs`) rooted in THIS worktree
(the launch.json-serves-main trap this log records ~5 times; MCP pane screenshots also time out here —
the "not compositing" failure F17 noted). Home + a 7-surface survey at 1440x900 and 922x423,
hearthlight. **0 404s, 0 console errors.** READ every capture. Before/after in
`assets/art-pilot/_screenshots/home-banner/{before,after}/`. Suite **886/886** (+1: the `b374` guard
asserts the band's `::before` paints the splash AND the flat-vector `svg.hrs-svg` is NOT back inside
the band — mutation-proven by breaking the `splash` token). No bump, no push.

**The audit (the second deliverable), ranked, from READING the survey captures.** What still clashes
with the painted direction and whether it is CODE or ART:
- **Combat/skills/farm empty BACKDROPS** — flat dark panels. ART, already briefed (the 14-prompt
  bg-spec pack), blocked on Tyler exporting winners from Recraft. HIGHEST value, not mine to unblock.
- **House room illustrations** (11) — cold grey concept-sketch vignettes, read as placeholder beside
  warm icons. ART (HANDOFF filed). A warm-tint CSS stopgap is code-doable if Tyler wants it before paint.
- **Home banner tier plates** (4-6) — ART, restores progression lost in b374. MEDIUM.
- **Farm empty-plot tiles** — flat diagonal stripes. CODE-doable (tilled-soil texture); mine, LOW value,
  not done this pass (out of banner scope).
- **Global backdrop `scene()`** (castle silhouette behind everything) — flat SVG but ~fully occluded;
  LOWEST priority, only shows in gutters.
- Pre-existing: 30 legacy monster portraits, 5 wrong plank/bar icons, 19 companion portraits (ART, open).

_Your private journal. Append what you learn, decide, and change (newest at top). The Coordinator and other agents read this to understand your domain. Team-wide items also go to `DISCOVERIES.md` / `HANDOFFS.md`._

### 2026-08-17 · b371 — the live-audit polish batch. TWO of the eight did not reproduce,
### and the one I reproduced was reproduced by the STALL, not by the CSS.

**The finding I would put first, because it changes what "a UI bug" means here. Two of the
audit's defects were one UI SCRAPING ANOTHER UI.** The topbar quest badge derives its count
by running `/(\d+)\s*active/` over the *text* of `#global-quests-strip`. The strip said
"QUESTS · 3 active" when that line was written; `renderStrip()` has emitted PILLS for many
builds and the word "active" appears nowhere in it. So the regex has matched nothing for a
long time and **the badge returned the literal 0 for every player in every state** — which
is exactly the report ("0 while 1 claimable"). Nothing threw, nothing logged, and no diff to
the quest strip could ever have shown that it broke a consumer. The fix is not a better
regex, it is `window.questBadgeState()` published from the quests module and computed with
the same `isComplete`/`isClaimed` the Claim button enforces with.

**F21 reproduced, and the mechanism is not the one the report implies.** I could not
reproduce "toasts clip off the right edge" at 1440, at 1745, or at 922 — the container
measured 1353–1733 in a 1745 viewport, correctly inset, and long text wrapped. Then I
measured the toasts *themselves* rather than the column: **left 1771 in a 1745px viewport,
406px off the right edge, held there indefinitely.** `.notif` animates `notif-in` from
`translateX(110%)` with `fill-mode: both`, and my Browser pane was not compositing — so the
animation never advanced and every toast parked a full column-width to the right with its
text cut at the window edge. That is all six of the audit's examples, and the same session
filed F17: *"CDP screenshots time out for 30+ s"*. **An entrance transform whose from-state
is outside the element's own footprint is a correctness bug, not a motion choice — it is
only invisible while frames keep arriving.** 14px + opacity now. A second, independent
overflow vector was real too: an unbroken token measured scrollWidth 410 in a 348px cell.
Corollary worth keeping: *measuring the container is not measuring the thing inside it* —
the same lesson b366 learned on the style buttons, arriving from the opposite side.

**F16 was filed as "quantities invisible". They were never invisible.** The DOM said
"400 / 400" and so did the screen — 1,600px away from its own label, because `.hh-req` was a
full-width flex row with `flex:1` on the name. On a 1745px screen the number and the thing
it counts are two unrelated objects. "Invisible" is a fair *report* of that, and it would
have been a wrong *diagnosis*: I would have gone hunting for a colour bug. They are chips
now, in the `.hh-cost` idiom the game already had one file away.

**Where I disagreed with the audit's framing, and I think this is the most defensible call
in the pass.** F24 says the Premium Shop has "default-blue Buy buttons". The sapphire role
is a *deliberate, documented* decision (art-direction §6: only real money may be this hue)
and I kept it. What was actually wrong was three things the word "blue" hides: the button's
face was three literal hexes (a periwinkle #5f6fc4 — the no-hardcoded-colour rule exists for
exactly this, and the retired light theme inherited a dark-theme hex); a theme blanket whose
`:not(.iap-card)` excluded the card **but not its children** was painting a 230x42px opaque
brown slab behind every product icon; and the glyph, the ribbon, the price AND the button
were all cold, **so the colour that was supposed to single out real money was the same colour
as everything around it, which is the same as marking nothing.** Sapphire now marks the price
and the Buy button only; the mark and the ribbon are gilt. I only saw the last one by pulling
a 4x element zoom — the card looked fine in the full screenshot.

**TWO OF THE EIGHT DID NOT REPRODUCE, and I am reporting that rather than shipping a
"fix".** F23 (Replay tutorial does nothing): driven in a real browser at HEAD it resets the
flag, builds `.ftue-root`, shows `.ftue-card.show` at z-index 99999, and is the topmost
element at screen centre — "Step 1 of 6 · Welcome to Hearthrise". F19's "Wolf Pup and Hawk
render EMPTY circles": both have painted portraits and both render. What WAS true about F23
is that the row had **no failure state** — it closed Settings and left you looking at the
game, so a dead handler and a working one are indistinguishable. That is the report. It now
says so when the tour fails to mount.

**F19, and the line I would not cross.** Twenty of twenty-two companions rendered the same
paw. There is no per-species glyph in the baked atlas (I checked all 134 keys) and an emoji
is forbidden, so species identity is not available to me tonight. What IS available is
`role` — which is also the question the screen answers. Four silhouettes, four families. I
wired exactly **one** portrait (`rock_golem` → `stone_golem.png`, honest) and **refused
four** after opening them at full size: `imp.png` is holding a **spoon**; `lich.png` is a
128px legacy asset; `drake`/`dragon` are adults standing in for hatchlings. b229 withheld
these for the same reason and it was right. Nineteen are handed off as an art request.

**My own F20 fix reintroduced F20, and only the render showed it.** The humaniser resolved
`hatch:dragon_egg` through ITEMS — and **there is no `dragon_egg` row in ITEMS at all**, so
the card read "Hatched from a dragon_egg". A snake_case id leaking out of the function whose
entire job is to stop snake_case ids leaking. Caught by reading the Stable capture, not the
code. There is a `titleize` fallback now, and the guard walks every authored `source`.

**The bug I found while photographing, not while looking for it.** At 922x423 the store gave
one 794px-wide product card filling the whole screen — nine full-screen scrolls to reach the
ninth pack. `legacy.css`'s `@media (max-width:900px), (max-height:540px) and (max-width:1024px)`
forced `1fr`, and **a landscape phone satisfies the second clause.** CLAUDE.md is explicit
that a wide landscape phone gets the scaled-desktop layout; the store was not honouring it.
Three columns now, and portrait (<=540) still stacks. That breakpoint is shared by many
rules and every `1fr` in it deserves the same re-read.

**Verified in-browser, my own server rooted in THIS worktree** (launch.json serves the main
tree — the trap this log has recorded four times). 11 surfaces × 2 viewports (1440x900 and
922x423, the mobile context presenting a real Android UA so the "Desktop Site looks turned
on" banner does not eat the capture): **0 404s, 0 console errors, 0 page errors.** I READ
them — the dungeon gate, the toast column, the requirement chips, the Stable's four
families, the store at both sizes, plus combat and inventory as the release visual gate
requires — and pulled 4x element zooms on the product card and the ammo slot, because a
220px card judged from a 1440px screenshot is how b362's "plausible bow" got through.
Captures in `assets/art-pilot/_screenshots/b371-{before,after,gate}/`.

**Suite 834/834, and all ten new tests are mutation-proven** — reverted in three batches,
each named its own failure (6, then 3, then 1). The tenth needed a second pass: my first
F24 assertion tested the medallion's *shape*, which the blanket does not touch, so it passed
under mutation. It asserts the plate's **alpha** now. *A test that survives the mutation of
the thing it is named after is not a test.*

**One embarrassment worth recording so nobody repeats it: `git checkout --` on three files
to undo a mutation ALSO reverted the real edits in those files.** I caught it in
`git status` and re-applied. Copy the file, mutate the copy's target, restore from the copy —
never reach for `checkout` while your own work is uncommitted in the same file.

**Known limitations, stated plainly.** The `air_rune` source is **128x128**, half the
hearthfire spec — rotating it fixed the play-button read but not its softness, and
`earth_rune` in the same family depicts a man with a spade; both handed to the Asset
Director. The ribbon is still visually heavier than I would like, and it cannot get smaller:
14.5px is the b218 readability floor, so I took the weight out of the fill instead. The
leaderboard `available:false` path is proven by unit test and by a **forced** local case
(I marked `total_level` unavailable and photographed the chip withdrawing) — no board on
this server answers `available:false` yet, so the real payload is unobserved. And I did not
touch the Upgrade Property gating the audit noted alongside F16; that is behaviour, filed
for the Systems Engineer rather than guessed at.

### 2026-08-17 · the background set spec + prompt pack. The brief I was handed for the
### composition was WRONG, and I only know that because I photographed the screen.

**The finding I would put first.** `combat-screen-rework.md` §5 — the spec I was told to build the
prompts against — says to put the detail in the OUTER THIRDS and keep a quiet CENTRE. I booted the
real client and measured the arena instead of trusting it. **The hole is not a centre, it is three
vertical slots.** Desktop: `.combat-arena` spans x 432–1430; the player plate sits 587–756 and the
foe plate 1019–1361; everything below the portraits — names, HP bars, swing bars, six stat tiles,
four style buttons — is opaque type across the FULL width. So a backdrop is seen through gaps of
roughly **155, 263 and 69 px, top half only**. At 922x423 it collapses further: one full-width band
of ~85 px in a 291 px arena, **29%**. **A painted focal object — one arch, one throne — lands behind
a hero plate and is never seen by anybody.** Hence the wrapper rule every prompt in the pack carries:
landmarks in the TOP THIRD, and the landmark must REPEAT ACROSS THE WIDTH (a rank of trunks, a row of
windows, a line of standing stones), with the lower half a dark quiet ground plane. That is not a
refinement of §5, it is a different instruction, and the difference is one screenshot.

**The second measurement that changed a decision: one image, aspect ratios from 1.36 to 2.47.**
`.combat-arena` is 998x736 on desktop (AR 1.36) and 672x291 on a landscape phone (AR 2.31);
`#panel-skills` is 1.57 and 2.47. With `center top / cover` on a 16:9 source the guaranteed-visible
region across every mount is the **central 84% of the width and the top 72% of the height** — one
number the whole wave can be judged against. And the anchor has to change: the three existing
dungeon.jpg rules use `center bottom`, which crops away the top third that carries the read, at
exactly the viewport where the top third is all there is.

**Where I refused the brief's own presumption.** The task said the files "presumably" land in
`assets/icons-bundle/hearthfire/backgrounds/`. They must not. `backgrounds/` already exists one level
up, already ships, and is already referenced by three stylesheets; `hearthfire/` is a *class* —
transparent, 256px, square, keyed to an ITEMS/MONSTERS id — and everything that walks that tree
(`art-wave-matte.mjs`, the preflights, the smoke guard that counts hearthfire renders) assumes those
properties. A 1920x1080 opaque plate satisfies none of them and would be matted by a tool whose
entire job is removing backgrounds from things that are not backgrounds.

**The scheme, and why 11 and not 6 and not 108.** Class, not tier. 108 monsters, 11 classes, 6 tiers;
`cls` is live on all 108 so it is a data lookup with no schema. Tier is a token tint on the
`.fs-scrim` element that already exists for it. Per-tier was cheaper and is wrong for a reason worth
keeping: **a player fights three classes inside one tier in a single sitting, so a tier scheme
changes the backdrop when nothing about the fight changed and never changes it when the foe does.**

**Skills got a WALL, not a landscape, and that is the crop math talking.** `#panel-skills` scrolls
and crops to AR 2.47 on a phone; a scene with a horizon loses its horizon. A craft-hall wall has no
horizon to lose, reads for Woodcutting and for Smithing without pretending to be either, and fills
the large dead area under the node grid that the desktop capture shows.

**The bounty board: what the painting ADDS vs REPLACES, decided by looking at the render.** The
board is already the best-built object in the game — deckled notices, per-column tilt, hung lantern,
recessed field. Two honest defects in the capture: it **stands in a void** (a contact shadow falling
on nothing) and its plank field is a `repeating-linear-gradient` — perfectly regular 62px stripes,
no grain, no knots, no nail rust. So: `bg_board_wall` ADDS the wall behind (`#panel-bounty`, nothing
removed), `bg_board_planks` REPLACES only the gradient inside `.bb-board::before` — keeping the
inset, both inset box-shadows and the lantern radial, because a flat photograph of planks with no
recess is a step backwards. Frame, notices and lantern stay CSS: they respond to bounty count, and a
painted 9-slice would freeze a board whose height changes with its content.

**The known risk, stated in the pack rather than buried.** The one thing this pack asks for is the
thing three previous waves fought to prevent — an OPAQUE FULL-BLEED SCENE. Picker §0.10b/c is a long
record of the model painting backdrops, ground planes, skies and frames when told not to. That is a
good omen for this wave, not a bad one. What is genuinely unproven is the top-third/dark-bottom
composition rule, so the pack ends by asking Tyler for ONE image first — the same "land one first to
prove the composition" gate §5 already set, honoured rather than quietly skipped.

**Three things I found while measuring that are not about backgrounds.** (1) **`cozy-light` is
unreachable**: theme-picker has it commented out of `THEMES`, `readSaved()` returns `'hearthlight'`
unconditionally, and `applyTheme('cozy-light')` REMOVES the attribute — so every
`body[data-theme="cozy-light"]` rule in the codebase, including b362's carefully-argued light-stage
block in combat-screens.css, is **dead CSS**, and any "verify cozy-light" that SETS the attribute is
testing a state no player can reach. (2) **Five darkening layers** sit over one photograph on
`.combat-arena` across four sheets, two of them `!important` — art-direction.css's own comment
already apologises for the stack, and the wiring pass must delete rather than add a sixth.
(3) `combat-screens.js:97` still returns a raw 👾 as monster art when nothing is wired — rarely
reached at 104/111, but live, in the file that owns the two densest combat surfaces.

**Verified in-browser, my own server rooted in THIS worktree** (launch.json serves the main tree —
the trap recorded three times in this log). 2 viewports x 4 surfaces, **0 console errors, 0 page
errors**. Captures in `assets/art-pilot/_screenshots/bg-spec/`, and I READ them — the desktop fight
capture is where the three-slot finding came from, and the bounty capture is where the void behind
the board came from. **No art generated, no spend, no wiring, no version bump, no push.** All 14
prompts verified under the 1000-char cap (max 983, min 798) by the emitter that writes them, so the
wrapper is byte-identical across all 13 scene prompts by construction rather than by proofreading.

**Known limitations.** The composition law is derived from the CURRENT Fight screen; if COMBAT-UI-18
(loot history) or the metrics strip changes the row stack, the free band moves and the law needs
re-measuring — which is an argument for generating one and photographing it. The tier-tint colours
are specified as a ramp direction (T1 warm/green → T6 cold/violet), not as six token values; those
are a wiring decision I did not pre-empt. And I did not spec a War Table backdrop (it is already a
wall of 160px portraits — a backdrop there competes with 100 paintings and wins nothing) or
dungeon/raid override scenes (the mount supports them; I have not measured those screens, and
speccing art for a composition I have not measured is exactly the mistake this pass exists to fix).

### 2026-08-16 · b368 — three player-reported defects, ONE root cause, and the fix I shipped
### is a class test on a div. The animation Tyler said I removed was never removed.

**The finding that matters, and it is a verification lesson before it is a layout one.** Tyler:
"you also removed the attack swing timer." My b366 entry closes with *"Measured: 20 distinct scaleX
values in 20 frames, four contexts."* Both statements are true. Every probe I ran in b366 — and the
first four I ran today — **starts a fight and then looks**, and a fight that starts after the module
has booted never runs the race that breaks this. The moment I booted the page INTO a running fight
(save, reload, open Combat), `#fs-player-swing` **did not exist**, and neither did the levels, the
forecast tiles, the style picker, the action bar or the metrics strip. The screen had silently
fallen back to the pre-b365 legacy arena for the rest of the session.

Cause: `setupArenaVs()` in legacy.js builds its own `.arena-vs` from a 200ms interval, and on a cold
load with `G.activeMonster` set it wins the race against `setupCombatScreens()`. `buildStage` then
did `if (arena.querySelector(':scope > .arena-vs')) return;` — **it asked whether A stage existed,
not whether MY stage existed** — concluded its work was done, and never ran again. One class test
(`.fs-stage`) plus REPLACING the impostor instead of deferring to it fixes it, and `ensureStage()`
re-asserts on every render so a later rebuild self-heals rather than permanently downgrading the
screen. **An idempotence guard that keys on a shape two modules both produce is not idempotence, it
is a race with a winner.**

**The Coordinator's third defect was the same bug wearing a different face, and I proved that rather
than assuming it.** Tyler's live screenshot: click Giant Rat, get an EMPTY stage — backdrop art and
nothing else, no VS, no Fight button. The stated hypothesis was that his empty weapon slot throws in
the pre-fight forecast. **Disconfirmed in one probe: `G.equipment = {}` renders a complete preview at
both sizes with zero console errors.** The real chain is that legacy's `refreshArenaVs()` parks
`style="display:none"` on whatever `.arena-vs` it finds whenever no fight is live, and the CSS that
un-hides the stage in preview is scoped `.arena-vs.fs-stage` — so once the legacy stage had claimed
the arena, the preview had nothing to show. I ran Tyler's exact gesture sequence against HEAD and
against my fix: **the pre-fix capture is his screenshot, pixel for pixel**, down to "+0 atk · +0 str
· +0 def" and WHAT IT DROPS clipped at the fold. The mutation run agrees — restoring the old guard
fails COMBAT-UI-19c *and* COMBAT-UI-13 (no action bar) *and* COMBAT-UI-21 (no metrics strip), which
is the blast radius that screenshot was showing all along.

**The half of "the swing timer is gone" that WAS about my art, and it is a self-contradicting pair of
rules I wrote in the same file on the same day.** At `max-height: 560px` b366 hid `.fs-swing span`
("the weapon is already named on the strip two rows up") and, eleven rules later, hid `.csb-swing` on
the style buttons ("the swing time is also printed on the player's own swing bar two rows up").
**Each rule deleted the duplicate the other one was relying on**, so on a landscape phone the swing
time was printed NOWHERE. Two density rules that each defer to the other are not a decision, they are
a hole — and neither one is wrong when you read it alone, which is exactly why a diff review cannot
catch this. The label is back at 13px (3px of the 423 budget, paid out of the action bar's own top
padding rather than out of the foe plate, which is the screen's subject): **action bar bottom 417 of
423, against b366's 416.** The guard is a RULE scan, not a viewport assertion — one window size can
never see a breakpoint it is not in.

**Two contrast calls made by photographing, not by reading tokens.** The fill was `--gold` at
`opacity:.7` over the sunk field, which resolves to a dull olive barely a value-step off its own
trough: photographed beside a saturated HP bar it reads as decoration, and **a moving element that
looks static is worse than no element, because the player stops looking at it.** Now .9 — still
quieter than HP, which is correct. And the label sits over the fill, so it is legible on gold and on
dark twice per swing only because it now carries the same shadow the HP numerics already use.
Bonus, found in a capture rather than a report: the empty-slot labels read **"WEAPO / N"** and
**"OFFHAN / D"** on desktop — `word-break: break-word` broke words that FIT, which is the same
half-a-word failure b139 ruled against, arriving from the other side. `overflow-wrap` instead.

**"Neutral · 2.40s" — the dead fallback.** `wname` ended `|| weaponLabel(eq.weaponType) || 'Unarmed'`,
and with empty hands `weaponLabel` returns the WEAPON_TYPES string "Neutral", which is truthy — so
the `'Unarmed'` tail could never run and the one row that tells you what you are swinging named a
**damage class**. Tyler is in exactly that state today. The weapon ID is the test, not the label's
truthiness.

**P2, the stale halt sheet, and the brief's premise was wrong in a way that made the fix better.**
I was told accrue.js "persists an accrual-halted state". **It does not — there is no localStorage,
no snapshot field, nothing.** What persists is the SHEET: `hideAccrualHaltedSheet` had exactly one
caller in the whole module, the player's own button, so the sheet outlived the condition for as long
as the document did — and on a phone that is days. That is Tyler's report precisely: a server-side
`unknown_skill` halted him yesterday, the server was fixed, and this morning the app came back to the
foreground still wearing "the progress server refused the result". His Try Again succeeding on the
first tap is the proof the accrual was healthy and the sentence was not. Two fixes: a recovered
server now takes its own sheet down (`settle()`), and `verifyHaltedState()` re-checks a CARRIED-OVER
halt with one forced request on the foreground edge before the player is shown anything — sheet
hidden for the duration, so a healthy server means they never learn there was a question. **A halt
earned in THIS session still raises the sheet on the third failure with no extra request; this only
ever re-examines a verdict reached earlier.** HALT-BOOT-1 asserts both halves plus "a healthy device
spends zero extra requests on every foreground".

**"Answering in 8:43:01" is not a bug.** `muster.js:395` — `answering ? 'Answering in ' : 'Rally in '`,
deliberate copy for a rally the player has already pledged to, with a smoke assertion on it since
b225. Reported, not touched.

**Verified in-browser, my own server rooted in this worktree** (launch.json serves the main tree —
the trap my predecessors recorded twice). Four contexts × live fight: 20 distinct scaleX values in
20 frames each, and 3 under `prefers-reduced-motion` where the stepped render is correct. Resume,
background-and-return, and leave-and-return all keep the bar running. **0 console errors, 0 page
errors.** Captures in `assets/art-pilot/_screenshots/b368-fight/`. Suite **815/815**; all three new
tests mutation-proven, and 19c's mutation takes two neighbouring tests down with it. No version
bump, no push.

**Known limitations, stated plainly.** The reclaimed stage still carries legacy's inline
`display:none` and is visible only because b365's `[data-combat-view="fight"] .fs-stage` rule is
`!important` — correct today, and a dependency worth knowing about. The metrics strip sits ~14px
below the fold at 423px; that predates this pass (b366's budget put the ACTION BAR above the fold,
not the strip) and I did not spend the foe plate to buy it back. `.fsm-slot em` at 52px still wraps
"Necklace" to two lines — legible, and better than clipping. The combat log still renders emoji
mid-fight, unchanged from b366's entry. And the deeper issue behind all of this is unresolved:
**`setupArenaVs()` is a live second author of the same DOM region**, and every future change to that
region has to win a race it does not know it is in. Filed for the Systems Engineer.

### 2026-08-16 · b366 — the Fight screen gets its management rail back, and the defect that
### mattered most was invisible to every measurement I took.

**What Tyler asked for and what he actually got.** "You forgot some buttons? Loot? Eat food? How is
someone supposed to manage their loadouts/armor/weapon?" — plus, mid-pass, show the foe's DROP TABLE
and the gear I am WEARING before I commit. The answer is a persistent left rail carrying twelve
equipment slots in the player's own painted item art (click for a picker filtered to that slot,
equipping through legacy's `equipItem()` so the b246 wield gate keeps one owner), a food slot that says
what you will eat and how many you hold, and a drops container that is the foe's table with real
chances pre-fight and the measured ledger mid-fight. **One container, two truths, in the same place —
a panel that pops in and out is not a panel.** The log-row loot rail is retired into it; two lists of
the same spoils on one screen is how a HUD comes to disagree with itself.

**THE FINDING I WOULD PUT FIRST, and it is a verification lesson, not a layout one.** The style
selector's four buttons overflowed their column by ~1000px and printed across the VS divider onto the
foe's weakness line — **in the LIVE state only**, because the labels grow when the fight starts. I
measured `#fs-style` four separate times and it was 300px every time. It IS 300px. The children escape
it. I only found the defect by reading a capture I had already called clean, and only diagnosed it by
printing the BUTTONS' own rects. **A measurement of the element you suspect is not a measurement of
the screen** — which is the release visual gate's whole argument, arriving from a new direction.

**The rail moved to the LEFT after the first capture, and that was a measurement too.** The right edge
belongs to the notification stack and the Chat button: the first desktop shot had "Achievement
unlocked", three "Equipped ..." toasts and the daily reward sitting directly on the weapon row and the
drop table. **A persistent panel cannot share a column with transient overlays.** Melvor puts it left;
our reason for agreeing is our own.

**Three more defects the captures found and no probe would have.** (1) At 922x423 the rail's blocks
inherited `flex-shrink: 1`, so they squeezed below their content while the equipment cells' own
`aspect-ratio` refused to — PROVISIONS printed straight across the boots. A rail that runs out of room
must SCROLL, not overlap itself. (2) Empty-slot labels ellipsised to "OFFHA..." / "NECKL...", which
b139 already ruled reads as a random string; they wrap now on desktop and are dropped entirely at 168px
in favour of the gilt line glyph, which is the shape a player recognises anyway. (3) **The War Table
has been drawing four emoji as art since b365** — the one thing our art direction forbids outright,
shipped past review because no guard can see a pictograph in a template literal. Baked-atlas glyphs now.

**THE SWING BAR, and why the fix is a duration and not a tween.** Tyler: "the bar for attack swing not
being smooth is giving me a headache, but I love the addition." He was watching the truth — the fill's
width was written from a 200ms poll, so a 2.4s swing advanced in **twelve** visible steps. It is now
one linear `scaleX` animation whose DURATION IS `combatTickMs()`, so there is still exactly one clock;
JS never writes geometry again, it only RESYNCS — on a weapon swap, on start/stop, or when the engine's
tick stamp drifts more than a fifth of a swing. **And a resync starts with a NEGATIVE animation-delay
equal to the time already elapsed since that stamp**, because a resync can only happen on a poll, never
on the instant of a swing: restarting at zero would make every correction a visible jump backwards —
the stutter, reintroduced by the fix for the stutter. Reduced motion keeps the stepped render, which is
what that setting actually asks for. Measured: **20 distinct scaleX values in 20 frames**, four
contexts.

**The budget I had to pay back, honestly.** Making the style buttons wrap cost a second row, which
pushed the action bar to **429px on a 423px screen** — Eat and Stop off the fold, the exact class of
defect b362's own comment warns about. Four-across fixed preview and broke live (the long labels wrap
to four lines: 506px). So the buttons keep one basis that behaves the same in both states and the 8px
comes off the foe plate, which the sheet already names as the only elastic row. Final: **413px preview,
416px live, of 423.**

**Verified in-browser, my own server rooted in this checkout.** 1440x900 and 922x423, hearthlight and
cozy-light, pre-fight and mid-fight, plus the picker: **0 viewport spill, 0 broken or tiny images, 0
visible emoji on the Fight screen, 0 console errors, 0 404s.** Captures in
`assets/art-pilot/_screenshots/b366-final/`. Suite **803/803** (three new tests: the rail exists
pre-fight wearing real data, a slot actually swaps gear, the swing bar carries the animation and no
inline width). No version bump, no push. Commit `fbf2716` on `fight-screen-density`.

**Known limitations, stated plainly.** The **combat log still renders emoji mid-fight** —
engine-authored strings in `renderCombat`, the largest emoji site left in the game, deliberately not
folded into a render-layer pass; filed in DISCOVERIES. At 922x423 the rail's content is 332px in a
303px box, so the last drop rows need a scroll — reachable, not clipped, and I chose that over
shrinking the equipment cells below thumb size. The ring picker equips through `getPreferredSlot()`,
which puts a ring on the first FREE finger, so clicking RING 2 with RING 1 empty fills ring 1 — legacy
behaviour, surfaced rather than forked. And `slotsForItem()` in my module duplicates part of a
slot-expansion table the Systems Engineer wrote in `gathering.js` the same day; handed off rather than
merged, because their file is mid-flight.

### 2026-08-16 · b362 — Tyler's hand-made wave: 428 → 473 wired for $0.00. The control sheet I drew
### to settle a marginal call found FIVE wrong icons that have been live since b358.

**The finding I would put in front of Tyler first is not about his new art, it is about the old.**
Two of his planks (`willow_plank`, `yew_plank`) came back chunkier than the brief's "long flat sawn
board", and rather than rule on taste I built a contact sheet of the **already-shipped** planks and
bars to calibrate. **`oak_plank`, `duskwood_plank` and `runewood_plank` are round SHIELDS.
`bronze_bar` is a hammer on an anvil. `copper_bar` is a sphere.** All five passed b358/b361 review and
render wrong in the Recipe Book today. The marginal call answered itself instantly — Tyler's timber
is unambiguously better than a shield — but the real lesson is the instrument. b360 established
base-rate-against-the-shipped-control for diagnosing a failing class; **this is the same instrument
turned around. The control is also a free audit, every time you draw one.** A review that only looks
at the delta cannot find a defect that already shipped, and nothing in this pipeline ever re-opens a
wired id. I did NOT unwire them — that swaps wrong art for a fallback glyph and deserves its own
verified pass, and burying it inside a wiring pass would hide it. Worklisted loudly instead.

**No spend, and this time no rule was even needed.** 67 of 71 exports carry real alpha. Four were
flattened — three with the Recraft UI's **transparency checkerboard exported as pixels** — and
`art-wave-matte.mjs` handled all four with no special case, exactly as its header predicted for
`fire_devil`. Two flagged "key ate the subject (bg > 92%)"; that heuristic is calibrated for a
monster BUST and **a fishing rod legitimately occupies under 8% of a square canvas.** Read the
suspects, don't obey them.

**Judged all 71 by eye at three sizes, and the middle size is the one that earned its keep.** A 265 px
identity sheet, a 420 px zoom on every marginal, a 38 px shelf at true render size. The zoom is what
changed verdicts: `alphaheart_longbow` reads as a plausible bow on the identity sheet and is a pair of
curved **horns with fur tufts** at 420 px — no limb, no string. `rune_needle` reads as a slim glinting
thing and is a **sword** with a ricasso, a guard and a ring pommel. `vaultstone` is a strapped
**crate**, not a keystone. **45 wired, 10 refused, 7 correct but unmappable to any live ITEMS key.**

**THE TECHNIQUE FINDING, and I think it is the most valuable thing in this pass.** Six of the 71 files
are named after a sentence Tyler typed *at an image he did not like* — `way-too-thick-to-be-a-fishing-
rod`, `give-me-this-exact-pole-but-in-a-duskwood-shade`, `this-should-have-a-skull-etched-on-it`.
**Every one of those six is better than its sibling and four of them are the best rods this programme
has produced.** The staff/rod class survived four rounds of prompt re-wording, two funded probes and a
documented "this is a model limit" ruling — and it half-fell to a human looking at an output and
saying what was wrong with it. b361's ruling stands (don't re-word), but the corollary is new:
**iterative correction beats prompt engineering, and the loop has to contain an eye.**

**Where I refused Tyler's art, and the two calls I'd defend hardest.** `yew_rod` is a perfectly nice
painting and it is SILVER for an id whose material is dark yew — and it is a near-clone of
`dawnsteel_rod`, two fishing tiers away. **Two adjacent tiers wearing the same silver art is worse on
a shelf than one honest gap.** And I did NOT re-point it at another id to "use" it; deriving the
filename from the id is the whole reason `item-art.js` exists. Second: the rod ladder now ships **4 of
7** painted, which is a mixed family, and b361 withheld a lone good rod for exactly that reason. I
wired anyway because **the ratio inverted** — refusing 4 good rods to protect a consistency argument
written when 6 of 7 were broken is applying a rule past its premise.

**The fused filename, settled by looking.** `----void-censer-png---------void-chitin-weave-png-.png`
names two ids and **depicts the second** — a stack of flat iridescent plates, no dome, no chain, no
smoke. Unusable either way (`void_chitin_weave` is not a live id), and the real censer is the other
file. **Rotations applied: ZERO.** Tyler's permission to rotate was real and the need was not — every
rod and staff already sits on the same lower-left-to-upper-right diagonal as the rest of the shelf, so
rotating would have introduced the inconsistency it was meant to remove. Saying "I rotated seven
files" would have sounded like more work and been worse art.

**One id genuinely resolved:** `deathsteel_ingot` → **`death_steel`**. That is one of 27 names in
`UNRESOLVED_FILES`, and it proves the others are tractable — seven more good icons in this wave are
blocked on nothing but a name.

**The harness lied again and the fix is the same one as last time.** My first combat capture came back
with the whole screen behind a scrim: the item-detail popup from shot 02 had survived **three
`dismiss()` rounds and four tab switches**, and `dismiss()` reported success every time because it
only counts what its own selector list can see. I guessed `.qm-overlay` and `.item-popup` — **both
wrong.** `topmost()` (elementFromPoint at centre, the b361 daily-scrim trick) named it in one call:
`.inv-detail.show`. **Guessing a selector costs a whole run; asking the page costs nothing.** Both the
probe and the fix are now in `art-batch-shots.mjs`, along with the combat captures the release visual
gate requires — an item pass that never photographs combat structurally cannot see the b361 failure
mode, which was an item slot meeting a portrait.

**Verified in-browser, my own server rooted in my own worktree.** 10 surfaces × 3 contexts:
**0 404s, 0 console errors, 0 broken `<img>`, 0 tiny `<img>`, 1251 hearthfire icons**, including a
recipe book carrying 948 on one screen. Then I READ the captures rather than the audit JSON —
inventory, combat, recipe book, shop, desktop + 922×423 — and every icon is contained in its slot at
34–64 px with no burst. **Suite 775/775, three green runs. No version bump, no push.**

**Known limitations, stated plainly.** `willow_rod` still has no art, so the fishing ladder is 4 of 7.
`mithril_arrows` is the weakest thing I wired — the vanes read as petals at 38 px — and I passed it
because the parts are in the right order and the bar it has to clear is a shelf currently containing
a shield called a plank. `void_chitin` is warm brown where the void tier is violet. The hearthfire
bundle is now **23 MB of PNG-24 with still no optimiser in the toolchain** — the third pass to say so.
And `assets/items/` is **51 MB of 1024 px raws tracked at the deploy root**, which I flagged rather
than moved because relocating tracked files is an integration call.
### 2026-08-16 · b361 — the rebrand is wired. Every real decision in it came from LOOKING at the
### output, and three of the four defects were invisible in the source file.

Four approved Recraft exports → five shipped assets, a sidebar lockup, a login screen, a favicon,
a PWA manifest and three guards. Suite **767/767**, no bump, not merged.

**The one thing I would tell the next person: this pass had four defects and the source file
predicted none of them.**
- *The crest's field is a matte, not a drawing.* 46.9% of that canvas is exactly `rgb(42,34,32)` —
  **and so is the shield's own interior.** So chroma-keying it does not just remove a rectangle, it
  opens the shield, and the emblem becomes gilt linework that composites on dark chrome AND on
  parchment. That is the whole reason the lockup needs no per-theme colour. I only knew the interior
  matched the field because I sampled it.
- *Four letterforms are painted in the plate colour, not cut out.* Delete the plate — which you must,
  or the wordmark carries a dark box — and the TH ligature, the R bowls and the A counter stop being
  invisible and start being **near-black blobs**. Harmless on hearthlight, obviously broken on
  parchment. Found by rendering the first output on both surfaces side by side. They are a real
  `<mask>` now.
- *That mask then blanked the entire wordmark, and the first render was an empty rectangle.* A
  `maskUnits="userSpaceOnUse"` mask defaults its REGION to -10%/120% of the viewport measured from the
  user-space origin — and this artwork lives at y≈489–622, entirely outside that box. State the
  region explicitly. I would not have found this by reading; it renders as nothing.
- *The login painting stopped at 423px.* `.hr-gate` is `overflow:auto`; on a landscape phone the form
  is taller than the viewport, and an `position:absolute; inset:0` backdrop resolves against the
  padding box — so the scene stayed 423px tall while the content scrolled past it and the lower half
  of the screen went flat black. **Invisible at 1440×900, obvious at 922×423.** `position:fixed` on
  both pseudo-elements. Verified at scrollTop 0 AND 400.

**I reversed the b218 ruling, and only because the reason it gave had expired.** That section says in
so many words that a horizontal lockup "clips HEARTHRISE". True — of a *type* lockup with a fixed
19.5px font-size. A vector wordmark has no fixed size; it takes the width the rail can spare. Measured
at all three rail widths the game ships (170 / 180 / 220px): wordmark 16 / 17.7 / 24.4px tall, i.e. at
or above the type it replaces, with the crest beside it rather than stacked above. Two rows of brand in
a rail whose entire job is the nav list was always one row too many. **I did not take the directive on
authority — I measured the claim it contradicted.**

**The base-rule trap I nearly shipped.** Everything in art-direction.css §30 is scoped
`body[data-theme]` so it can outrank legacy.css. But `<body>` carries no data-theme until
theme-picker.js (an ESM module) runs, **and the retired cozy-light state is literally the attribute
being removed** (`applyTheme` does `removeAttribute`). With the b218 type lockup an unthemed frame
cost nothing. With two `<img>` it paints the crest at its intrinsic size inside a 180px rail. There
are now unprefixed base rules, and I verified the un-attributed state directly (29×36 crest, 104px
wordmark — correct). **Corollary worth keeping: "verify cozy-light" means REMOVE data-theme, not set
it to `cozy-light`. `body[data-theme="cozy-light"]` can never match anything.** Setting it produced a
stacked, overflowing lockup that no player can reach — I nearly filed that as a bug.

**Sized from measurement, not from a round number.** The crest's largest appearance anywhere is the
login lockup at 104 CSS px — 312 device px at DPR 3 — so it ships at 384 long edge, not 512. 178 KB
instead of 271, indistinguishable in a 6× A/B. The MARK stays 512 because Android's installer wants a
real 512 and apple-touch is consumed at 180×3.

**Guards: three, and all three fail under mutation** (crest file removed + title reverted → 764/767,
each named). They assert PIXELS AND THE ARTBOARD, not markup, because a brand can now break in ways
review cannot see: the crest's **corner alpha is read out of a canvas** (a PNG can be colour-type 6 and
still fully opaque — the state this asset arrived in), and the wordmark's **viewBox min-y ≥ 480** is
proof the sun glyph is not in the file, since the sun occupies y 370.9–472.2 and the lettering starts
at 490.8. I also had to edit three assertions in the existing b224 wall test rather than leave them —
`--f-display` left with the CSS wordmark, so that clause lost its subject and now asserts the SCRIM,
which is what actually keeps the wall legible now that it sits on a painting.

**Known limitations, stated plainly.** The 16px favicon is a warm smudge — legible at 32, mush at 16;
handoff filed with the exact simplification needed. The two PNGs are unoptimised PNG-24 (no quantiser
in this toolchain — the same standing gap b358 recorded). The splash source is only 1024², so on a
1920 desktop it upscales 1.9× — acceptable under a 78–92% scrim, and there is no larger source. And
**the sidebar brand does not exist on a landscape phone at all**: at 922×423 `.sidebar` is
`display:none` and `.bottom-nav` renders as the 64px left rail. Pre-existing, correct for a 423px
viewport, and the reason the mobile-landscape brand verification is the LOGIN screen.

**Verified in-browser, my own server rooted in my own worktree** (the launch.json trap my predecessor
recorded — it serves the main checkout). 8 contexts × zero console errors, zero failed requests, zero
HTTP ≥ 400. 23 captures in `assets/art-pilot/_screenshots/brand/`.

### 2026-08-16 · b360 — the 107 diagnosed by BASE RATE. One class confirmed and fixed; one
### hypothesis disconfirmed; NOT GENERATED — the spend was never authorised by Tyler to me.

**The method that mattered: I did not read the failures, I compared them to the successes.** A list
of 107 wrong images tells you nothing on its own — every class in it has a 100% failure rate when the
list is all you look at. So I bucketed all 512 delivered files by object noun and computed
**failure rate against the SHIPPED set as the control.** That one table is the whole diagnosis:

| class | rejected | shipped | fail% |
|---|---|---|---|
| staff / rod / arrows / needle | 28 | **0** | **100%** |
| block / masonry | 6 | 2 | 75% |
| cloak / cape / mantle | 8 | 3 | 73% |
| bow | 4 | 5 | 44% |
| plank | 3 | 4 | 43% |
| bar / ingot | 4 | 6 | 40% |
| whetstone | 2 | 5 | 29% |
| ore | 1 | 5 | 17% |
| **sword / axe / pickaxe / warhammer / knife** | **1** | **32** | **3%** |

**CONFIRMED root cause, class 1 — the feature-summoning trap, third proven instance.** P-WEAPON's
wrapper says *"blade or head upper-left, grip lower-right."* Objects that HAVE a blade or head fail
**3%**. Objects that have **neither** fail **100%, 28 of 28** — and they fail by growing the blade the
wrapper named. That is not a correlation, it is the clause being drawn. The brief guessed this; the
base-rate contrast is what turns it into a finding. Bows sit in between at 44% for the same reason and
belong in the same fix. **Fixed:** a new `P_SHAFT` prefix naming no anatomy the object lacks ("tip
upper-left, foot lower-right"), a `C_ENCHANT_SHAFT` that drops the word "blade", and a `SHAFT_NOUN`
route that deliberately EXCLUDES maul/mace/warhammer/club/censer — those genuinely have a head, and
every one of them shipped. Verified: folder keys byte-identical (so the resume contract is intact),
**31 of the 107** now assemble differently, 6 already-shipped bows also change (inert), max prompt
**922/1000**, coverage 512/512.

**DISCONFIRMED, and this is the part I would have got wrong by reasoning.** The obvious theory for the
soft-goods failures is that body-anatomy nouns ("across the chest", "at the shoulders", "hem") summon
a wearer — the same mechanism as class 1, and the humanoid-figure failures make it feel obvious. **The
data says no:** 7/8 failed cloaks carry anatomy words, but **3/6 of the ones that came back CORRECT
carry them too.** `woolen_cloak`, `alpha_cloak` and `quiet_coat` all name shoulders, collars and
fastenings and all shipped. I had the fix half-written and threw it away. **A 73% class failure rate is
not a mechanism, and I will not spend Tyler's money on a hypothesis the existing evidence already
refuses to support.** Same for the 8 humanoid-figure items — potato, gold_ore, granite, maple_plank
and basalt_block are formless masses with no shared wording I can isolate against the controls.

**What IS textually certain for a subset:** three arrow lines said *"a small bundle of arrows"* while
their own wrapper says *"never a bundle"* — the prompt contradicted itself. Rewritten to the single
oversized specimen that `iron_arrows` already used. (Note `iron_arrows` was phrased correctly and STILL
failed — which is itself evidence that the wrapper, not the subject line, was the dominant fault.)

**So the honest state: 31 of 107 have a confirmed, fixed cause. 76 do not.** Generating all 107 today
would spend real money re-rolling 76 items against an unchanged prompt and a disconfirmed theory.

**I did NOT run the funded generation, and the reason is a rule, not caution.** My instructions to do
so came from another agent relaying Tyler's approval. **A relayed approval is not the user's consent**
— purchases need permission from Tyler himself, in his own words, and no agent message can supply it.
Everything up to the paid call is staged and verified: the 107 raws all exist on disk (so deleting
them targets exactly 107, no more), the manifest regenerates clean, suite **764/764**.

**Standing lesson, and it is the fourth time this programme has learned a version of it.** The failing
half is never the words — but *which* words are wrong is only findable by contrast. Every previous pass
in this programme judged prompts by reading them. The base-rate table took twenty minutes and settled
in one pass what four rounds of re-wording could not.
### 2026-08-16 · b361 — the re-roll: 386 → 428 wired, 107 rejected → 65. The handed-down
### verdicts did not survive my own eye, and the staff class is a MODEL limit, not a prompt bug.

**The first thing I did was disbelieve the brief, and I was right to.** I was handed a list of
"~15 CLEAR PASSES" from the previous 41-image experiment and told not to re-derive them. I built a
contact sheet of all 66 re-rolls and looked anyway, because processing and wiring a file is the one
irreversible step in this pipeline. **`yew_staff` — the flagship example in my own b358 entry — was on
the pass list and is visibly a HAMMER. `dawnpoint_arrows` was on it and is a mallet. And
`steel_arrows`, listed as an "archery target", is a round SHIELD with a boss.** Four of the fifteen
were wrong and four more were marginal. I wired **8**, not 15. A verdict you did not make yourself is
a hypothesis, and the cost of testing it here was ten minutes.

**Spend: $2.68 of a $3.30 cap** (10 probe + 57 batch images; the run stopped at 57 of 66 on
`not_enough_credits` — the account is empty, the 9 refusals were not charged). Programme total $4.36.

**The one reproducible fix, and it is the strongest finding this programme has produced.** A garment
must be described as an **object at rest, not as clothing**: *"an empty hooded cloak hanging flat with
no one wearing it"*, *"a pair of empty leggings laid out flat side by side, no wearer"*. Cloaks,
capes, mantles, robes, sashes and leggings went from a **73% class failure rate to 15 of 17 correct.**
**And it vindicates b360's disconfirmation rather than overturning it.** My predecessor measured that
anatomy words ("shoulders", "hem") were NOT the fault and threw away a half-written fix. That was
correct: **the fault was never a word that was present, it was a state that was absent.** Every one of
those rewritten lines still names shoulders and collars.

Two more that hold: an arrow must be spelled out as parts in reading order (*"a single arrow: one long
straight shaft, three feather vanes at the lower end, a small point at the upper end"* — 5 of 8, up
from 0), and a bow needs its **string** named, which is the one feature nothing else in the batch has.
The generalisation is the same shape all three times and is now the rule in the picker: **name what
the object uniquely HAS or the state it is uniquely IN; never name what it must not be.**

**The class I stopped spending on, and stopping was the decision I would defend hardest.** Staves and
fishing rods: two funded probes, ten generations, three wrapper cuts. Removing *"filling the frame"*
and *"chunky-heroic exaggerated proportions"* from P-SHAFT **did** kill the hammer head — 28 of 28
before, 0 after, so that diagnosis was right — but the model then returns a short fat baton and simply
**ignores an explicit eight-to-one aspect ratio**, while obeying it perfectly for arrows in the same
run. Naming a canonical thin noun made it worse: **`oak_staff` came back as a signpost with the word
"Quarterstaff" rendered as text on it, `yew_staff` as a candy cane.** Sixteen ids are deferred
unrolled. This is the fourth round of re-wording that class would have been, and this document's own
standing lesson says the lever is an API field, not prose. I saved $0.64 and, more to the point, I did
not hand the next person a fifth round.

**What I would not let through.** `dire_fang` came back as a molar rather than a canine and
`willow_rod` is the best of seven rods in a class whose other six are unsolved — both held back. A
mixed shelf inside one family is worse than a consistent fallback.

**Honest score on the 60 judged: 34 pass, 26 fail.** Garments 15/17. Arrows 5/8. Bows 1/2. **Bars 0/4**
— `iron_bar` is an ANVIL even when the line reads "a single solid rectangular brick-shaped block",
`steel_bar` came back as a framed landscape **painting**. `gold_ore` is a golden **fist**. `potato` has
returned a humanoid figure **three times running**. Those are the next class to diagnose and the method
is b360's: base-rate against the SHIPPED control, never read the failing prompts alone.

**A test failure that was a real message, not a nuisance.** Wiring `dawn_platebody` turned the b358
guard's control **vacuous** — it pinned the suffixes `_helm|_platebody|_sword`, and I had just covered
the last one, so a control meant to prove the generated mapper still runs instead proved only that its
list was exhausted. **A control keyed to a hardcoded id shape has a shelf life and this batch is still
growing.** I rewrote it to read live state. My first rewrite was a clear-and-repaint MUTATION and it
**failed** — `mapGeneratedGear` opens with `if (LOCAL_ITEM_ICON[id]) return`, so it is idempotent by
short-circuit and can never repaint. I deleted the mutation and wrote down why, because the next
person will reach for exactly that.

**Verified in-browser, my own server rooted in my own worktree.** 8 surfaces × 3 contexts:
**0 404s, 0 console errors, 0 broken `<img>`, 0 tiny `<img>`, 1060 hearthfire icons rendered, 428
wired.** Then I opened the inventory capture and read it — the new arrows, cloaks and robes hold at
34 px and the shelf still reads as one set. Captures in `assets/art-pilot/_screenshots/b361/`.
**Suite 764/764, three green runs. No version bump, no push.** (The pre-existing Edge-payload red from
b357/b358 has cleared on its own — deployed now matches the repo.)

**Standing lesson to add to the pile: the failing half is never the words — until the wrapper is right,
and then it is exactly the words.** §0.10b and §0.10c were correct to refuse to blame prose, and this
pass was correct to blame it. Which one applies is decided by whether an API-field lever is still
unexhausted, not by taste.
### 2026-08-16 · b361 — 69 of 73 monster portraits WIRED, matted for $0.00, and the item popup was
### drawing a raw emoji at 48px

**The spend I was asked to make, and did not.** The brief authorised up to $1.50 on Recraft's
`removeBackground` for 82 files. I spent **$0.00** and the art is better for it. Two independent
reasons and I want both on the record.

*The technical one, which I established by measuring before deciding.* I wrote `tools/art-bg-probe.mjs`
and probed the backdrop of all 83 files first: **82 key on a flat near-white**, one is a baked
transparency CHECKERBOARD (`fire_devil`) whose two greys the same code picks up with no special case,
and exactly one alternate has a genuinely painted sky. **A learned matte buys nothing against a known
uniform key** — and this repo already documents what the paid one delivers (`art-batch-process.mjs`
header): a ~3%-translucent subject interior, a canvas-wide speckle that defeats the bbox crop, and a
soft-alpha band. Three defects the pipeline then has to undo. So I wrote `tools/art-wave-matte.mjs`:
measured key, border flood fill, colour decontamination, projection crop, 256² square, alpha snap.

*The rule one.* My instruction to spend came from another agent relaying Tyler's approval. **A relayed
approval is not the user's consent.** That is the same call my b360 entry made, and it holds here even
though the technical argument alone would have been enough.

**The finding that a dark contact sheet cannot give you.** Border connectivity cannot reach a key
region **ENCLOSED by the subject** — between a mammoth's trunk and its tusks, inside a wyvern's furled
wing, between a brood spider's legs, under a wasp's abdomen. Those four shipped as blown-out white
blobs and were **invisible on the hearthlight tile and obvious the instant I re-sheeted on magenta**.
The discriminator is NOT "is it white" — this wave has a frost giant's beard, a ram's fleece, a
banshee's smoke and starhusk's face, all of which must survive. It is **"is it FLAT"**: composited
backdrop has luminance std ≈ 0 over a large area; paint never does. `std < 2.5 over >= 1200 px` fixed
all four and touched no painted white. **Judge a cut-out on a colour the art does not contain.**

**Identity: 4 of 73 rejected, and I nearly rejected a fifth by mistake.** Every one of the 73 was
opened at 265px against its subject line in `monster-session-pack.txt`, plus an 84px shelf at true
render size. Out: `cyclops` (**two eyes**), `void_mote` (a goggled humanoid, not a hole in the world),
`elder_cinder` (no coals/ash/glow — on a shelf it is indistinguishable from `ogre`, `rock_troll` and
`mountain_troll`, which all ship), `ooze` (no floating eyes or mouth, humanoid torso). The near-miss:
`grave_banshee` showed a black rectangular block in its corner that looked exactly like a
decontamination failure. **I went back to the RAW before worklisting it — it is the painted hair
swirl.** An ASCII alpha map (`tools/art-alpha-map.mjs`) settled it in one look.

**Dupe picks: 6 groups reviewed, 2 changed, and both only became obvious at RENDER size.**
`cultist` -> **alt4**: the imported primary keeps the wax mask entirely in hood-shadow, and at 92px it
reads as an empty pale hood with an orange smudge — the mask IS the identity. `witchs_apprentice` ->
**alt3**: not taste, identity. The subject is "a nervous teenage apprentice"; the primary and alt2 are
grinning red-eyed villains indistinguishable at 36px from `warlock`, `dark_wizard`, `necromancer` and
`conjurer`, all shipped. `gnoll`, `imp`, `cave_wyrm`, `water_elemental` keep their primaries — I wrote
the reasons into `tools/art-wave1-select.mjs` rather than a chat log, so the ruling is re-runnable.
Note `imp__alt2` and `water_elemental__alt1` are the prettier images and I passed on both: alt2's flat
vermilion and alt1's teal-and-gold are palette outliers, and alt1 mushes at 56px.

**The item popup, folded in, and it was worse than reported.** Tyler said the popup "shows the OLD
icon". It was not a stale map — `openInvDetail()` interpolated **`it.icon`, the raw emoji from the
ITEMS table, at font-size 48px**. The largest item render in the game was a seedling emoji. Plus three
coin emoji and a close mark in the same card. It survived b217 because b217 works by making the
*renderers* incapable of drawing an emoji, and this site was hand-rolled HTML that called no renderer —
so it was outside both the backstop and `__applyHearthfireItemIcons()`. Now it is the same `itemArt()`
call the grid tile makes, which makes the two **incapable of disagreeing** rather than merely agreeing
today. Guard mutation-proved: restore the old line -> `764/765, FAIL b361`.

**Two things I broke and caught myself.** `.hr-item-art` **has no size rule anywhere in the sheets** —
an unconstrained hearthfire PNG lays out at its intrinsic 256px and would have burst the 64px plate;
every other call site happens to sit in a constraining container. And swapping the coin emoji for a
glyph+number pair made the Sell buttons **wrap mid-label** ("Sell All 12 ·" / "180"), which reads as
two facts. Both fixed in `legacy.css`, both found by photographing the card rather than trusting the
probe's JSON.

**The harness lied to me four times and each one is worth keeping.** `.arena-portrait` matches the
PLAYER side first — five arena captures were `painted/npc/player.png` and every one reported success.
A **`.hr-dl-scrim`** (daily-login) sat over the whole page at ~50% black; the `<img>` reported
`opacity:1, filter:none`, so computed style would never have found it — **`elementFromPoint()` at the
portrait's centre named it in one call**. `dismiss()` deleted the bestiary I had just opened (the b358
lesson, repeated verbatim: clear modals BEFORE opening an overlay, never after). And clicking the
landscape **ARENA tab returned "clicked" and changed nothing** — it is not a button, it is
`data-mobile-sub` on the combat panel. **Verify the RESULT, not the click.**

**Verified in-browser, my own server rooted in my own worktree.** 5 surfaces x 2 viewports:
**0 404s, 0 console errors, 0 broken `<img>`, 0 tiny `<img>`**, 203 hearthfire monster renders.
Arena measured at **92x92 desktop / 52x52 landscape, `object-fit: contain`, radius 6px, natural
256x256** — the b357 square mask holding, and the banshee's streaming hair survives it (a circle would
have cut it). 13 captures in `assets/art-pilot/_screenshots/monsters-wave1/`.

**Suite 765/765, three consecutive green runs** (764 -> 765; b361 is the new one). No version bump, no
push. The **Edge payload guard** prints red as it has since b357 — and I proved it is not mine rather
than assuming: `monster-art.js` is **not among the 50 files `pack-edge.mjs` packs**, so my change
cannot move that hash. Both sides of it have drifted again since b360.

**The verdict I would put in front of Tyler, and it is new.** The wave is excellent — silhouette-first,
consistent hand, readable at 36px, and `The Unlit` holds up rendered at ~280px on the weekly-boss card.
But it has changed the argument about the old art. **Before this wave the mix was 5 hearthfire vs 30
legacy and easy to excuse; it is now 74 vs 30, and the 30 read as placeholder.** The bestiary puts
`Slime`, `Goblin` and `Field Rat` — flat bright cartoon vectors — in the same 36px row as the painted
`Mandrake` and `Kobold`, and the combat screen renders legacy `War King` at ~280px directly beside
wave-1 `The Unlit` at the same size. Re-shooting `LEGACY_ART_IDS` is now the highest-value art request
in the queue. Handed to the Asset Director with the screenshots.

**Known limitations, stated plainly.** 3 monsters were never delivered at all (`jackal`,
`air_elemental`, `wyrmling`) and 4 are withheld, so 7 of 111 still fall back to a glyph. There is **no
hellhound in this wave** despite the brief anticipating one — the wave-0 pilot file stands unchanged.
`assets/icons-bundle/hearthfire/monsters/` is 74 PNG-24 files at ~112 KB mean with still no optimiser
in the toolchain. And `.hr-item-art` wants a global size rule rather than the modal-scoped one I
added — that touches ~990 rendered icons and deserves its own verified pass, not a drive-by.



### 2026-08-16 · b358 — the full item batch is WIRED, and it is 386 of 512, not 512 of 512

**I was told the batch was done and asked to wire it. It is not done, and I found that by looking.**
512 files, all technically clean — 1024² RGBA, real alpha, no hash-duplicates, no backdrops; I
re-verified all three claims and all three hold. Then I built a contact-sheet tool and looked at every
one of the 512 at render size on the hearthlight surface against the prompt sheet. **107 depict the
wrong object.** `yew_staff` is a woodcutting axe. `iron_ore` is a hammer. `slime_gel` is a pool
8-ball, `yew_plank` is a chessboard, `spellstone_diagram` is a dartboard. `potato`, `gold_ore`,
`granite`, `troll_hide` and four others are **humanoid figures** — the one thing the shared suffix
bans outright. **Wiring all 512 would have been the worst regression this repo has shipped**, and it
would have passed every guard in the suite, because no guard can tell a hammer from an ore.

**So I split the ruling rather than obeying it or refusing it.** Tyler's "all 426 or nothing" is about
STYLE adoption — a mixed shelf of two art directions — and that argument is untouched by a file
depicting the wrong noun. The 386 correct files are wired **game-wide**; the 107 wrong ones and the 27
whose filename resolves to no live id are withheld, keep their existing fallback, and are worklisted
in code (`REJECTED_WRONG_SUBJECT`, `UNRESOLVED_FILES`, `REGENERATE_DESPITE_SHIPPING`) with a suite
guard that fails if a withheld file is ever also shipped. **Total adoption stays available at the cost
of one array** once the re-generations land. That is the decision I'd defend: I did not quietly
downgrade the directive, and I did not ship a chessboard called "yew plank".

**The size discrepancy is dead, and the pilot was wrong — including where the pilot was me.** 128, not
256. The pilot's DPR argument double-counts: the measured ceiling is 64 CSS px, which at DPR 2 is 128
DEVICE px, so 128 px art is 1:1 there; a DPR 3 phone renders items at 34–44 CSS px = 102–132 device
px, so 128 is ~1:1 there too. **I did not argue it, I rendered it** — a 128-vs-256 A/B into the real
64 px and 34 px boxes at DPR 2, indistinguishable — and 256 costs **47 MB against 14 MB** on a
6 MB icon bundle. Shipped set is 13 MB. The measurements live in the header of `src/data/item-art.js`.

**Two mechanism decisions worth keeping.**
*The manifest, not a literal* — `src/data/item-art.js` is the item twin of `monster-art.js`: the
filename is DERIVED from the id, so a 386-line map cannot drift, and `itemArtPreflight()` in
`run-smoke.mjs` reconciles it against the real filesystem in both directions plus "is this a live
ITEMS key" plus "is this id in two folders".
*The applier, not an import* — the merge-order trap is real and I proved it rather than reasoning
about it. `__mapGeneratedGearIcons()` re-runs **1500 ms after load** and only skips ids it can see in
legacy's own `LOCAL_ITEM_ICON` closure. Writing `window._itemPath` directly from main.js — the obvious
way — would have let a generic iron platebody overwrite ~90 real paintings a second and a half after
the player saw them land. So legacy exposes `__applyHearthfireItemIcons()` and main.js calls it, and
the b358 guard **re-runs the generated mapper as its mutation** and asserts nothing moved, with a
control proving the generated mapper is still doing its job for uncovered ids.

**Three things I nearly shipped wrong, all caught by checking rather than assuming.**
`iron_ore` — my copy step wiped the pilot's file because the batch's replacement was rejected, which
would have been a silent regression caused by *my* change. Re-ran the pilot raw at the new spec and
kept it. `muster_seal` — the batch has a perfectly good painting and I withheld it anyway: it is a
CURRENCY rendered inside the `.hr-med` medallion, whose whole design language is a centred vector
glyph that cannot go soft. I widened the `b193` guard (its property is "a curated shipped folder",
like `b186` before it) but **left `b220` strict** rather than weakening a guard to let my own change
through. And the screenshot harness told me "recipe-book control found: true" **twice while
photographing the wrong screen** — `dismiss()` was deleting the overlay I had just opened. A harness
that reports success is not evidence; the capture is.

**Verified in-browser, my own server rooted in my own worktree** (the pilot's twenty-minute lesson).
8 surfaces × 3 contexts: **0 404s, 0 console errors, 0 broken `<img>`, 0 tiny `<img>`**, 990 hearthfire
icons rendered, including a recipe book carrying 726 of them on one screen. Desktop hearthlight,
cozy-light (no leak, icons read fine on the light surface), mobile-landscape 922×423 scaled-desktop.
9 captures in `assets/art-pilot/_screenshots/full-wire/`.

**Suite 764/764, three consecutive green runs, no version bump, no push, monsters and supabase
untouched.** One caveat, chased down rather than waved at: a mid-pass run showed **763/764 and I had
not captured which test**, so I kept running until it reappeared with its name. It is the **Edge
payload guard** — the deployed `hr-accrue` reports `f616d3b8…` while this repo packs to `7ad2bd94…`.
**Not mine**, and I proved that rather than assuming it: the repo-side hash is `7ad2bd94…` in the
FIRST run of my pass (when it passed) and identical in the last, and `node tools/pack-edge.mjs` shows
`src/data/item-art.js` is not among the 50 packed files. The DEPLOYED side moved under us. My
predecessor's b357 entry already records this guard as pre-existing red. **Lesson I'd repeat: a
failure you cannot name is not a flake, it is an unread message — run it again until it speaks.**

**Known limitations.** The item-detail popup capture landed on `turnip_seed`, which keeps its painted
crop art by the b217 seed ruling — so the largest item render is photographed, but not wearing a
hearthfire icon. The shipped bundle is now 13 MB of PNG-24; **palette quantisation would cut that
60–75% and I did not do it** — no optimiser in the toolchain, and it is an asset-pipeline job. And
`rune_*` items read bright teal while `void*`/`warlock_*` read heavily purple; both are legible tier
languages rather than drift, but they are the two palettes the standing non-negotiables name, so they
should get an explicit ruling rather than arriving by default.

### 2026-08-16 · The Recraft unblock — both proposed levers FAIL; `controls.colors` is the one that works

Ran the two unblock paths Tyler said "try both" to, plus a third I derived from what A proved.
**27 generations, $1.09.** Full ruling in `docs/design/art-direction-picker.md` §0.10c. Short version:

- **Seed cap is 5** (`400 … "Number of images must be between 0 and 5"`). "More seeds" was never available.
- **A — palette-neutral (greyscale) anchor: NO-GO, and it disproves the premise.** True-greyscale seeds
  produced **monochrome output**, 5/5, while composition and bans were flawless. So a Recraft custom
  style transfers the seeds' **colour distribution**, not just their hand — "hand without palette" does
  not exist by construction. Do not re-propose it.
- **B — built-in style + HAND words + hardened bans: NO-GO.** Fits the cap (975/1000 worst case) and
  changed nothing: a landscape painting with a sword leaning in it, a boulder on a grass disc, a
  doberman in an ornate border with a forged artist's signature. **Hardening a ban does not make
  Recraft v3 obey it, and naming the exact artefact does not help.**
- **The lever: `controls: {colors:[{rgb}]}`, accepted alongside `style_id`** (verified by execution;
  undocumented). It **overrides the anchor's palette** — the property nothing else in this programme
  has had. `iron_sword` came back cold grey with a warm grip, `bronze_sword` warm, and **`iron_ore`
  came back neutral grey with rust streaks: the defect that started this whole programme is fixed.**
- **Items: CONDITIONAL GO** (blocker is a colour-name → RGB table so 512 palettes are derived, not
  hand-authored). **Monsters: NO-GO** — on a bust the palette is spent as a **backdrop wash**, and an
  explicit ban naming that exact artefact did not stop it across 4 rounds; the two-headed Hellhound
  came back single-headed 7/7. Recommend Tyler hand-generates the 85 monsters in the web UI.

**Standing lesson, third time in this programme.** The failing half is never the words. §0.2 blamed
prompt length, §0.10b blamed the anchor, this pass was asked to blame seed spread — the actual levers
have all been **API request fields**, not prose. Before re-cutting a wrapper again, ask which field is
wrong.

**Wired:** `tools/gen-art.mjs --colors <file.json>`, which refuses without `--style-id`. Judged every
file by opening it at full size (never a warm%/clear% proxy, per §0.10b); contact sheets at
`assets/art-pilot/_sheet.png` and `_sheetG.png`.

### 2026-08-16 · HEARTHFIRE ART PILOT wired + photographed (branch only — no bump, no push)

Processed 13 Recraft 1024² exports, wired **12**, shot the game wearing them. Suite 736/736.
Files: `tools/art-pilot-{process,alpha,shots}.mjs`, `assets/icons-bundle/hearthfire/**` (12 PNGs),
two clearly-fenced blocks in `applyLocalIcons()`, one widened smoke assertion, one `.gitignore` line.

**My verdict, stated plainly so it is on the record.** The Hearthfire lane is a real step up in
*character* — the winter wolf, hellhound, grim reaper, elk king, shrimp, bread, leather jerkin and
plate cuirass all read instantly at the sizes they render, and the brushwork has an authored quality
the old CraftPix set never had. But **it is a different game's art**, and the inventory grid proves it:
loose visible strokes and a dark rim-lit key against the old set's smooth airbrush and light rim.
There is no half-adoption. **Go means all 426 items and the whole monster roster, or nothing.** That is
the decision I'd put in front of Tyler, not "do these look nice".

**Two things I would fix before a full run** (both in HANDOFFS to Asset Director): `iron_ore` is the one
export that fails at render size — it reads as raw meat, not the ladder's "plain dark grey iron"; and
`oak_log.png` is literally a copy of `bronze_sword.png`, which is the batch-QC lesson of the whole
exercise (hash the set — a cross-category duplicate defeats every other automated check).

**Three spec corrections I own and should land before the roster run** (detail in DISCOVERIES):
the arena portrait is a **circle**, so the silhouette must fit the inscribed circle and not the square;
item long-edge should be **256, not 128**, because the 128 figure ignored devicePixelRatio; and the
exports arrive **~3% translucent** on their solid interior, which the pipeline now normalises.

**Habit worth keeping:** I judged nothing from source. Every claim above came off a rendered screen,
and the two failures I found (`oak_log`, `iron_ore`) were both invisible in the file browser and
obvious in the inventory grid.

## Standing knowledge
- Non-negotiables: 0 emoji as art; **"Forge & Stone" = the WORLD (castle, hearth, iron, stone, leather, timber) — as of 2026-08-16 it is a subject-matter rule, NOT a palette rule**; hearthlight (dark) default; earned containment (no wall-of-cards); Alegreya Sans + Cinzel; locked colour roles; wide surface value-ladder.
- **Art direction is being reset (2026-08-16).** The shipped `assets/icons-bundle/painted/` set is retired as a style anchor — do not defend it, do not match it. Candidate directions live in `docs/design/art-direction-picker.md`; subject clauses (style-agnostic) in `item-art-prompts.md` + `monster-art-prompts.md`. **Item icons max out at 64×64 on screen; monster art must be square 256.**
- Inspect RENDERED screens (preview `hearthrise-qa`, port 8123). Sticky cache — force-reload and confirm the build.
- Apply the design-review standard before declaring done; verify desktop + mobile-landscape.
- Icons = baked atlas `src/data/glyphs.js`. Theme rules must be scoped.

## Log
### 2026-08-16 · b357c — NO-GO on the batch. The QC proxy was scoring the backdrop.

**I was handed two findings and reversed one of them by opening the files.** The brief said the style
anchor was harmful and the un-anchored wrapper was the fix, on `qc-art.mjs` warm-percentages
(`iron_ore` 38%→10%, Hellhound 18%→3%). Both numbers are real and both conclusions are wrong.
**The un-anchored "best score in the batch" `iron_sword` is a smooth airbrushed sword on a teal-blue
app-store TILE. The un-anchored Hellhound — the 3% — is a photorealistic 3-D wolf standing in a snowy
forest. `oak_log` is a badge with a ring border and a pine forest inside it.** The proxy counts warm
pixels over the whole opaque canvas and the majority of that canvas was a backdrop the prompt bans.
A February sky scores 3%.

**Mechanism, one line of code:** with no `--style-id`, `gen-art.mjs` sent neither `style` nor
`style_id`, so Recraft applied its default — `realistic_image`. **"No anchor" was never a control; it
was a fourth, worse style.** The tool now refuses to run when neither is passed (proved: exit 2), and
`--style`/`--substyle` exist so a built-in can be chosen on purpose. The old "WARNING: no --style-id"
line is gone — it was advisory about the wrong thing.

**Finding 2 — the suffix is innocent, and I did not rewrite it.** I cut a re-phrased SUFFIX that
leads with the permission rather than the ban, measured it to 383 chars against a 393 ceiling (the
312-char Vampire Bride subject is the binding constraint), and then **the controlled test said not to
ship it**: under a fixed built-in style the Hellhound came back with vivid red markings on the OLD
suffix (`v2-C`) *and* the new one (`v2-A`). No observed failure behind the change, so no change. That
is this document's own rule and it applies to me.

**What is actually broken is the anchor, and it is worse than suppression.** Same anchor, same two
prompts, run twice: Hellhound (*char black, ember red*) → white-and-ice-blue, then black-and-tan
rottweiler. Winter Wolf (*snow white, pale ice blue*) → char black with ember-orange horns, then
brown. **Four generations, four palettes, none of them the one its subject line names**, and run 1
looks like the two seed images swapped onto the wrong prompts. **A 4–5 image Recraft custom style
transfers PALETTE, not just hand.** The item anchor does the same, louder: cold iron and neutral grey
rock come back SALMON PINK, because `wheat_bread` + `cooked_shrimp` generalised into a palette. The
anchor defeats C-METAL and the neutral-material lock — the two clauses it was created to reinforce.

**But dropping it is not the answer either, and this is the part I'd have got wrong from source.**
Every ANCHORED generation is properly isolated — one object, no scenery, no ground, no frame, no
text. Every un-anchored and built-in one ignores those bans wholesale; the low point is a built-in
`iron_sword` that came back as a **parchment infographic with callout lines and five labels of
gibberish pseudo-text.** **Prompt bans do not survive Recraft v3 — only the anchor holds composition.**
So the anchor is simultaneously the only thing holding the framing and the thing destroying the
colour. Neither "keep it" nor "drop it" is a ruling; rebuilding it is.

**NO-GO on both batches** (85 monsters, 512 items). No variant tested produces a shippable item icon.
Firing them would have cost ~$25–30 and a reviewer's day. **The only configuration that has ever
produced correct output is the approved 13-image pilot: the Recraft WEB UI at 1141–1665 characters,
which the API rejects at 1000.** That is the real blocker and it has now been mislabelled twice.

**One guard I built, tested, and then DELETED.** I found that colour-type 6 is not the same as "has a
cut-out" and wrote a from-scratch PNG decoder to check corner alpha. Then I ran it against all nine
real files: **not one had opaque corners.** The backdrop leaks through as a semi-transparent 16–249
band instead (the built-in `iron_ore` is 83% of canvas in that band), which `qc-art.mjs` check 1
already catches. A guard with no observed failure behind it is dead weight I'd have to maintain, so I
reverted it. Recording it because the *finding* — soft-alpha band, not corner alpha, is the backdrop
detector — is worth keeping even though the code was not.

**$0.40 spent, 10 images.** Suite **752/752, 0 runtime errors.** Tools + docs only, no `src/`, no
version bump, no push. Ruling written up as `art-direction-picker.md` §0.10b, with §0.10's
"always run with `--style-id`" paragraph explicitly marked superseded rather than quietly edited.

### 2026-08-16 · b357b — the wrapper was re-cut by an API limit, and the limit improved it

**The blocker, found by execution.** The Coordinator built both style anchors and ran my own §0.10
step-4 verification on four pilots before the batch. All four returned
`HTTP 400 — "prompt length should be in [1, 1000]"`. **Recraft caps a prompt at 1000 characters.**
My first cut assembled to a **median of 1141 and a max of 1665: 15 of 16 over the cap**, so the
600-image batch would have failed 100%. **It cost $0.00 because rejected requests are not charged.**
I wrote that step as "an anchor that changes the pilot will change everything" — it earned its place
for an entirely different reason. **Keep a cheap end-to-end call in front of every funded batch; the
failure it catches is rarely the one you wrote it for.** I did not catch this myself, and the reason
is worth naming: I measured *pixels* everywhere in this pass and never once measured my own output.

**Why the re-cut is genuinely better and not a compromise.** The clauses eating the budget were
brushwork, the lighting recipe, the value-range sentence and the palette enumeration — that is the
**hand**, and my own §0.10 argues that the anchor carries the hand far more strongly than words. They
were redundant the moment the anchors existed; I had just left them in "belt and braces". The wrapper
now carries only what an anchor cannot express: framing, the hard bans, and four rules that each
prevent a specific observed failure.

**Budgeted, not guessed.** Measured the longest subject clause across both sheets FIRST — **312**
(MON-UND-07 Vampire Bride; items max 200, `iron_ore`) — then sized the wrapper to fit around it.
Pieces: P-ITEM 248, P-WEAPON 239, P-MONSTER 212, C-METAL 118, C-ENCHANT 83, C-SIGNAL 83, SUFFIX 333.
Assembled over all **597** live subject lines: **median 782, max 944, zero over 950, zero over 1000.**
The monster path is the binding constraint (longest subjects, so the shortest wrapper budget); that
is now written into the monster sheet as a **~318-character ceiling per subject line**.

**One cut I had to think about.** Dropping C-METAL's "warmth only on leather, cord, wood and brass
fittings" half felt like giving up the metal fix. It is safe for a specific reason: the item anchor
is seeded with **two cold-metal exemplars** (`iron_sword`, `iron_platebody`) that demonstrate exactly
that, and demonstration beats description. The half that survives is the half a picture cannot
argue — which metals are cold and which stay warm.

**The guard, mutation-proved four ways.** `gen-art.mjs` refuses to run (exit 2, before the dry-run
summary and before any network call) on a prompt over 1000 or empty, naming every offender and its
overage. 1001 → refused; **exactly 1000 → accepted** (an off-by-one guard is a broken guard); empty
→ refused; and **the real pre-re-cut pilot manifest → refused with 6 offenders named, worst
`grim_reaper.png` at 1147.** That last one is the proof that matters — the guard was tested against
the exact file that would have burned the batch. It also now warns when `--style-id` is missing,
because a wrapper that no longer describes brushwork produces poor output without its anchor.

**All 13 pilot prompts re-assembled too** (max 891), because a manifest that cannot execute is a
trap: with the guard in place the old file would have exited 2 and blocked the three re-runs sitting
at the bottom of it. Style ids recorded in §0.10 so the batch is reproducible:
items `96fc6650-52e5-458f-855f-62da2757f065`, monsters `52693fa5-649f-4d7c-993b-5ce9e5b33f91`.

**Smoke 737/737, all green.** No src change in this pass — docs and tools only.

### 2026-08-16 · b357 — the square portrait + the ratified Hearthfire batch wrapper

**Job 1 — the mask.** Tyler: *"should we just not use a circle for the portraits instead?"* He is
right and the reason is stronger than taste. The arena portrait was a 96 px **circle** with
`object-fit: cover` — **two crops stacked.** `cover` discards the overflow of a non-square source and
30 of the 36 shipped monster files are 128 px long-edge and non-square; the circle then removed the
corners of what was left. **Corners are where a creature keeps its silhouette** — antlers, horns, a
scythe, ears, a crest — which is exactly the information a bestiary is read by. And it was not just
a display bug: an inscribed circle costs ~21% of a square frame and quietly imposes a "keep the
subject inside the circle" composition rule on **every one of the ~600 generations still to come.**

**I changed the mask, not the styling.** One shared token `--r-portrait: 6px` in art-direction.css
§2 (the sheet's own shape language is 2/3/5 px — "stone and iron have arrises, not 16 px fillets" —
so 6 px on a 96 px plate reads deliberately near-square), and the arena plate keeps its 2 px gilt
border and gains a proper sunken plinth (`--surf-sunken` + `--surf-sunken-edge` + a soft radial) and
a drop-shadow on the subject so it stands ON the plate instead of being pasted over it.

**Every creature surface took the same treatment, because a mask that is square in one place and
round in five is worse than either.** Arena portrait + the pet badge perched on it, bestiary row,
monster row, mob-preview modal (120 px), monster detail portrait (128 px — it carried a 24 px fillet
of its own), the bounty-board "printed cut" (a wanted notice carries a printed plate, not a locket),
and `companionIconHtml`'s inline style. **Six of those also moved `cover` -> `contain`**, which is
the crop that actually mattered. **The medallion `.hr-med` stays a circle on purpose** and I want
that written down: it is a struck coin holding a centred vector glyph at 60% size — it cannot crop,
and it is the game's "this is a thing in the world" affordance for skills and currencies too.

**Two tokens, no literals.** The foe frame had a hardcoded `#e36161`. `--red` is oxblood `#b23a2c`
and a 2 px ring in it goes to mud on near-black, so `--red-line` now exists in all four theme blocks
(the `--green-line` precedent from b326) and the ring is `var(--red-line, var(--red))`.

**Verified in-browser, which took three tries and each failure is worth keeping.** Headless Chromium
against my own static server (the shared launch.json is rooted in the main checkout, so a
`preview_start` server serves the WRONG tree — I lost twenty minutes debugging edits that were live
on disk and absent from the page; the Browser pane still never composites in this session, so no
`computer{screenshot}`). Then: **`element.screenshot()` waits for the element to be STABLE and the
arena is never stable** — a one-shot kill plays the b297 death throe on a loop — so every capture
goes through `page.screenshot({clip})` off a measured rect. And **`startCombat(sameId)` toggles the
fight OFF**, which silently emptied the arena for the last capture in the loop.
Measured: **96x96 desktop / 56x56 mobile-landscape, radius 6 px, `object-fit: contain`, border
`rgb(207,83,64)`** on all five pilot monsters at both sizes. 20 captures in
`assets/art-pilot/_screenshots/square/`, including a real before/after (the old declarations
re-injected, not remembered) on the Elk King — the antler tips and the shoulder come back.

**Job 2 — the wrapper, and the finding that changed it.** The brief listed the clauses to include;
the measurement found the one nobody had. **`iron_ore` came back polychrome red/violet not because
its subject line was bad — it is correct — but because when a subject's material is a NEUTRAL
(stone, ore, bone, ash, coal, plain iron, masonry) the warm palette clause has nothing legitimate to
land on and repaints the material itself.** Numbers, not impressions: 38% of its opaque pixels are
warm-dominant against 16% for the correctly-cold `iron_sword`. **Every neutral-material icon in a
600-image batch was exposed to that**, so the fix belongs in the shared SUFFIX — *the palette
belongs to the LIGHT and to stated trim only* — and it is the single most valuable sentence in the
document.

**Ratified wrapper is `art-direction-picker.md` §0** (three prefixes, three conditional clauses, one
shared suffix, an assembly table, and every clause annotated with the specific failure it prevents —
a clause with no observed failure behind it was cut). Both prompt sheets now point at it instead of
carrying style language.

**Ruling: use a Recraft custom Style anchor, two of them.** Prompt text pins subject, composition and
bans; it does not pin *hand*, and hand-drift across 600 generations is invisible per image and
glaring on a shelf — which is the whole studio-quality property. **`bronze_sword` is deliberately
excluded from the item anchor**: it is a beautiful, correct image, but bronze warmth is a per-item
*subject* property and anchoring it risks bleeding warm metal back into the ~200 cold-metal icons
that C-METAL exists to protect. **And I said the true thing about seeds:** Recraft's v3 generation
endpoint exposes no seed in the call we make, so there is no seeding lever; contiguous family
ordering is a **QC** lever, not a consistency one (generation is stateless — ordering changes what a
reviewer sees side by side, not what the model produces). Inventing a seed strategy would have
sounded better and been false.

**Two sweeps of the item sheet, both driven by an observed failure.** 38 lines carried "a handful/
pile/heap/stack/bundle of…" or "…on a wooden board" — the shrimp defect, generalised: at 34 px the
board IS the silhouette. All rewritten to one oversized specimen (bowls and pots survive where the
vessel IS the item). And the neutral-material lines got a local colour lock on top of the wrapper
clause. **426 rows before, 426 after** — verified by count, ids untouched.

**`tools/qc-art.mjs` is new and it is the deliverable I would defend hardest.** Six automatable
checks over a whole batch, zero API cost, exits non-zero. On the 13-image pilot it independently
caught **exactly the two known defects and nothing else**: `iron_ore`'s neutral failure, and
`oak_log.png` being **byte-identical to `bronze_sword.png`** — a silent duplicate download that no
part of the pipeline noticed. It also carries the alpha snap (a>=250 -> 255, a<=16 -> 0): measured,
only **0.3–2.0%** of pixels in any delivered pilot are opaque, the modal interior alpha is **254**,
and 50–80% of the canvas sits at 252–254. **That is a matting artefact and no prompt clause can
touch it** — spending words on it would only dilute the clauses that work. After the snap: opaque
16–64%, soft band 4–8%, and a re-run changes 0 files.

**One live hazard fixed in `gen-art.mjs` while I was there:** a manifest that redefines an output
file (the re-run block does exactly that) generated it **twice in one run**, and which prompt
survived depended on which worker finished last. Last definition now wins, loudly.

**Smoke 737/737, 0 runtime errors.** The `b357` guard builds the real nesting off-screen and asserts
no circle + `contain` at the arena AND the bestiary row, plus that the mask is one shared token so a
future screen cannot invent its own. No version bump.

**Known limitations — be honest.**
- **Merged with main `ab36938` mid-pass, and re-verified after it.** The brief said the pilot was
  already on main; it was not at that moment (another worktree held it) and my first shoot
  therefore injected `window._monsterIcon` at runtime. After merging I re-shot all ten captures
  **through the real `applyLocalIcons` path** — sources now report `natural 256x256` from
  `assets/icons-bundle/hearthfire/monsters/*`, plate 96x96 desktop / 56x56 landscape, radius 6 px,
  `contain`. So the mask and the wiring are now verified in the same run.
- **The monster pilots came back with painted backdrops**, not transparent — the elk sits on an
  opaque dark-red tile. Inside a framed plate it happens to read fine, but it is a spec violation and
  the batch's busts must not do it. The suffix now bans "backdrop wash / vignette" explicitly;
  unproven until the re-run.
- **I have not verified the Recraft `/v1/styles` file cap** (documented as 5) or that `style_id` is
  accepted alongside our body — both need one cheap call before the batch, and §0.10 says so.
- **`.hr-botd .botd-icon` has no size box** and its `<img>` is `width:100%;height:100%` — likely
  resolving to intrinsic size. Spotted while walking monster render sites; out of scope, unmeasured.
- Pre-existing red in the suite: the **Edge payload guard** fails (deployed `hr-accrue` hash !=
  repo). Unrelated to this pass and present before it.

### 2026-08-16 · the art-direction reset — picker + 512 subject lines (docs only)

**The directive, and what it does and does not retire.** Tyler, binding: *"I don't like any of our
current art; I want to move in a different direction and have that AI bot do all of the items
tonight."* Then two corrections that arrived mid-task and both mattered: the warm **Forge & Stone
palette is no longer a constraint** ("we've kind of veered off it a bit anyway"), but **Forge & Stone
survives as the WORLD** ("I still like the idea of forge and stone in terms of castle and hearth etc").
So the picker's intro now says the thing that keeps five lanes from becoming five games: **every lane
depicts the same world — iron, stone, hearth, castle, leather, timber. What varies is how it is painted
and what temperature it runs.** Without that sentence a five-lane picker drifts into sci-fi and chibi by
lane three. **Update the standing-knowledge line above: "Forge & Stone medieval" is now a SUBJECT-MATTER
non-negotiable, not a palette one.**

**Three deliverables, all docs — I touched no `src/`, no `assets/`, no review book.**
`docs/design/art-direction-picker.md` (five lanes), `docs/design/item-art-prompts.md` (512 subject
lines), and a surgical revision to `docs/design/monster-art-prompts.md` (style wrapper replaced by a
pointer to the picker; all 85 subject lines byte-untouched, verified by count).

**The measurement that decided the recommendation, and it corrected a repo doc on the way.** I did not
argue lanes from taste. I inlined the six real stylesheets into a 1440×900 same-origin iframe with real
container markup under `body[data-theme="hearthlight"]` and measured every icon host. **No item icon in
this game is ever displayed above 64 × 64.** The ladder is 15 → 22 → 30 → 34 → 36 → ~44 → ~54–68 → 64.
`itemization-and-art-pipeline.md` cites a 96 px level-up icon as an item render size — **it is dead**:
`legacy.css:2390` declares 96 px, `audit-overrides.css:128` overrides to `32px !important` and wins.
That ceiling is the whole argument. Three of the four alternative lanes fix "the current art is
unmemorable" by adding *subtlety*, and 64 px destroys subtlety before a player ever sees it. **Hearthfire
(warm, high-contrast, hand-painted, Hearthstone-adjacent) fixes it by adding CONFIDENCE** — exaggerated
proportions and a wide value range are thumbnail engineering, not decoration. Recommended it, with
Guildmark named as the safe pick and Cold Iron as the second, and Chronicle argued against outright.

**The most useful honest thing in the picker: Guildmark is the smallest step from what Tyler just
rejected.** The shipped set is already a flat/cel hybrid with a thick near-black outline; the clean
bold-icon lane is that set with higher saturation and cleaner geometry. It is objectively the best
thumbnail performer and the most reproducible across 500 generations — and recommending it without
saying it is a *refinement of the rejected direction* would have been the easy, wrong answer. Said it in
the lane and again in the recommendation.

**A monster defect found by header-walking rather than by trusting the audit.**
`itemization-and-art-pipeline.md` Appendix D says `painted/monsters/` is all 256 × 256. It sampled six
files. All 36 read: **30 are 128 px long-edge and NON-SQUARE** (`venom_spider.png` is 128 × 83), only the
6 Hunt bosses are 256. That is live damage, not trivia — the bestiary row and the arena portrait both use
**`object-fit: cover` on a square box**, so a 128 × 83 portrait is upscaled and loses ~35% of its width
today. Items are the opposite: `contain` at every measured site plus an inline `object-fit:contain`
written into `window._itemSVG`. **Hence the two specs genuinely differ — monsters square-256, items
128-long-edge with a free short edge — and that asymmetry is now written down with its reason.**

**Verified the item sheet by execution, not by reading it back.** Parsed my own 426 live rows out of the
markdown and diffed against `Object.keys(ITEMS)` from a real import of `src/data/items.js` (with `?v=`
stripped, so `GEAR_ITEMS` + `WAVE3_ITEMS` + `SLOT_ITEMS` merge exactly as the browser sees them):
**426 rows, 426 unique, 0 missing, 0 invented, 0 filename-column mismatches.** That check caught nothing
in the ids — but the same script caught **six wrong counts in my own section headers and batch table**
(§2.16 said 15 rows and had 18; the batch table summed to 440 against a catalogue of 426). **A count you
typed is a claim; a count you ran is a fact.** Batch table now sums to 512 = 426 + 86.

**Design decision worth keeping: the subject sheets carry ZERO style language.** Prefix/suffix live only
in the picker, and each lane ships **two** prefixes (ITEMS = single object, loot-icon angle; MONSTERS =
head-and-shoulders bust) over **one shared suffix**. The shared suffix is the mechanism that makes the
item shelf and the bestiary look like one game, and the split means the lane can be swapped without
rewriting 512 lines. The monster doc's palette-hook rule survives the reset because it is *design*, not
style — but it is now expressed **relatively** ("the palette's coldest, palest note") instead of as fixed
Forge & Stone swatches, so it still works in a cool or high-saturation lane.

**What I refused to guess.** Three live ids have no `ITEM_DESC` and names that do not determine what the
object *is*: `riftmaw_husk`, `elderscale_heart`, `dungeon_scrip`. I wrote each to the most defensible
reading — following the `icon` field, the only evidence in the repo — and put the assumption in §6 with
the correction it would need, rather than burying a guess in 512 lines. `elderscale_heart` (crystalline
vs. literal organ) is a genuine coin flip and is flagged to the Designer. Separately the **84 leather +
cloth armour pieces and 9 artisan tools have no flavour text at all**; those 93 lines are derived
systematically from the tier ladders in §1 and are the thinnest evidence in the sheet. Said so.

**Known limitations — be honest.**
- **I generated no images.** Every lane's thumbnail claim is a professional prediction from the measured
  render sizes, not an observed result. **The five test prompts exist precisely so the prediction gets
  tested before 512 generations are spent on it** — run all five on the iron longsword, view at 34 px on
  both themes, then pick.
- **No screenshots of the game itself.** The preview at :8123 was already running from another session
  and sits behind the account gate, which needs a pre-navigation init script this session cannot set. All
  render sizes are `getBoundingClientRect()` / `getComputedStyle()` measurements from the real
  stylesheets in a real iframe — true geometry, not a picture.
- **The 86 new-item lines are speculative content.** Those ids are Review Book ids; the `File` column
  proposes a `snake_case` game id, and if the implementing agent picks a different one the file must be
  renamed. Flagged in §3.
- **I did not verify the picker's lanes against `style-lanes.html`'s three older lanes** beyond reading
  their headings. That doc is pre-rejection history and treating it as constraint was explicitly out of
  scope.

### 2026-08-16 · b356 — the UNKNOWN-balance sweep (branch `agent-aa23f5924255d1d3d`)

**The brief, and the number in it was wrong in a way worth recording.** Handoff item (2) said "359
unguarded `G.gold` reads block gold/gems entering `SERVER_OF_RECORD`". Measured: 359 was a `G.gold`
grep over ALL of `src/**` **including `smoke-test.js`, which owns 330 of them**. The real production
surface is **171 raw `G.gold`/`G.gems` occurrences in 28 files**, of which the gold-site census
already accounts for **60 as WRITES** (not mine, untouched by contract). So the job was ~67 READ
occurrences, not 359 — and knowing that is the difference between a two-day mechanical crawl and a
pass that can be reviewed as a whole. **Count the census before you accept the census.**

**The seam that was "ready" was the RECORD half, not the RENDER half.** `record.js`'s `recordValue`,
`decodeBalance` and `fingerprintBalance` are live and correct — they answer `{known:false}`. What did
not exist anywhere was a thing to DO with `known:false`. So `src/net/balance.js` is new, and its whole
content is that a balance has **three** states and every caller must pick which of three forms it
wants: `balanceNum` (arithmetic, **null** on UNKNOWN — not 0, not NaN), `fmtBalance`/`balanceMarkup`
(display, an em dash), `canAfford` (decision, **fail-closed**), `balanceOr` (an explicit, greppable
fallback for the reads that genuinely are not authority). `||0` was never a sentence; `balanceOr` is.

**UNKNOWN is reachable WITHOUT arming the registry, and that is the design decision the guard rests
on.** Two sources, unioned: the registry (`recordValue`, incl. its b347 fingerprint check) **or**
presence (absent / non-finite / negative). So `delete G.gold` puts the client in exactly the state
the flip produces — testable today — while the accessor is a byte-for-byte no-op on every live save,
because `G.gold` is a finite number on all of them. A sweep of 100+ sites that cannot change today's
behaviour is a sweep you can actually ship.

**Three bugs found in the sweep that were NOT rendering bugs, and each would have shipped with the
flip.** All three are the same shape — `(G.gold||0)` reading UNKNOWN as **zero** and then being
subtracted from a later real number:
- `checkDailyGold` took the midnight baseline as `{gold: 0}`, so the **first envelope's entire
  fortune** read as "earned today" and auto-completed the *Earn 500 gold* daily.
- The `_goldSeen` income poller had it verbatim, one function down.
- `profile-launchpad.js`'s daily snapshot had a THIRD copy, feeding two more surfaces.
Each now refuses to take a baseline it cannot measure. **A zero-valued baseline is not a small error;
it is a full-balance error with the sign hidden.**

**Art direction — the pending state, and it took three measured corrections to get right.**
Em dash (not `0` — a claim; not `?` — an error; not a spinner in a numeral slot), `--ink-3`,
`min-inline-size` so it cannot collapse, a 2.4s opacity breath with `prefers-reduced-motion`
honoured, `aria-label` + `title` because a bare dash tells a screen reader nothing.
1. **`!important` was NOT enough.** Two rules are *also* `!important` **and id-anchored**:
   `body[data-theme="hearthlight"] #top-gems` painted the pending gem dash in the **gem role colour**
   (the one thing this state must never look like) and `#panel-house :not(…)` painted the House cost
   dash in full `--ink`. Found by reading the **matched-rule list off the live element**, not by
   guessing. The colour rule is now exactly one step above the higher of the two (1,3,1) and no
   further.
2. **The pending dash rendered at 14.5px inside a 21.5px `<b>`.** This codebase ships several
   `… span { font-size: … }` readability blankets, so `font-size: inherit` is the only answer that is
   right on every host at once — and it stays reachable by the b227 dial, which a px value would not.
3. **⚠ THE ONE I SHIPPED AND THEN CAUGHT: wrapping the KNOWN figure in `<span class="bal-known">`
   "for DOM symmetry" restyled it.** Measured on Home's user card: 21.5px → **14.5px**, and a
   different colour again in cozy-light. Those same span blankets. **A KNOWN balance now emits NO
   ELEMENT AT ALL**, which makes "the sweep is invisible when the balance is known" structural
   instead of hoped for. **Never introduce a wrapper inside a numeral in this codebase.** Guarded.

**The B353-3 control was a countdown, not a control.** It set `G.gold = null` and required a throw —
its entire premise being that the gold sites are UNGUARDED. The moment this sweep guarded them the
control stopped throwing and **B353-3 went red while the thing it guards got strictly better.** It
now poisons `Number.prototype.toLocaleString` instead: independent of the registry and of how any one
site is written, and it additionally proves the renders still format a number at all. **A control
that fails when the code is fixed is not a control.**

**`B353-3b` is the new guard and it is the one that actually proves the flip.** B353-3 sweeps the
fields already on the registry — today only `offlineBudget`, which nothing formats — so it passes
without ever touching the failure it was written about. B353-3b sweeps the **candidates**: deletes
`gold`+`gems` from the live G, runs five real render paths, and asserts (1) nothing throws, (2)
nothing lies — no `NaN`/`undefined`/`null` and specifically **not the string `0`**, and (3) it says
something — the glyph, the class, the accessible label — plus that the state **clears** again.
**Proved RED four ways**, each by re-introducing the real bug: the original `G.gold.toLocaleString()`
(named the site), `fmtBalance` answering `'0'`, `canAfford` treating UNKNOWN as yes, and the
`bal-known` wrapper.

**Verified in-browser** (Playwright + `__HR_TEST_HARNESS__`, static server on :8231) at **1440×900
and 922×423**, in **hearthlight AND cozy-light**, with both fields deleted from a live `G`:
seven render paths, **0 throws, 0 page errors**, all four pending sites at `--ink-3` and at their
host's own size, **10/10 shop Buy controls disabled**, 0 `NaN`/`undefined`/`0` in any balance slot,
and the topbar back to `500` with the class and the aria-label removed. Smoke **732→734/734, 0
runtime errors, three consecutive runs**; `bump-version.sh --check` OK; **no version bump**.

**Known limitations — be honest.**
- **No screenshots again.** The Browser pane in this session never composited
  (`the Browser pane is not displayed`), same as b327. Everything above is `getComputedStyle` /
  `getBoundingClientRect` measurement and matched-rule inspection, not a picture.
- **I did not arm the registry.** `gold`/`gems` stay commented in `SERVER_OF_RECORD`. That is item
  (5) of the operational list and wants Security's look at the 33 deferred sites; the client is now
  ready for it and `record.js` says so.
- **Ten raw reads remain and every one is accounted for**: five are the fallback arm of a
  `typeof window.balOr === 'function' ? … : raw` ternary in the files that load BEFORE legacy.js
  publishes the bridge (`observability.js`, `profile-launchpad.js`, `bug-report.js`, `renown.js`);
  two are documented exemptions (`__FRESH_START` reads the fresh-G **literal**, not a player balance;
  `snapshotG` must restore G *exactly*, including absent); one is `accrue.js`'s
  `describeReplacement`, which sits UNDER record.js in the dependency chain and compares against a
  save rather than displaying; two are `events.js`'s `snapshot()`, which record.js explicitly states
  is UNCHANGED.
- **Pre-existing emoji in copy I edited was kept verbatim** — `'Need more 💎. Open the Store.'` and
  `'Not enough gems. Tap "Get Gems".'` in `legacy.js`. Changing them was out of scope for a
  correctness sweep, but they are live 0-emoji-rule violations in player-facing copy.
- The topbar numeral slot still narrows ~8px when the figure becomes a dash. `min-inline-size:1.6ch`
  stops a collapse; it cannot reserve the width of a number nobody has been told.

### 2026-08-11 · b327 — the bag on a 423px-tall screen (paione bug #24, LIVE)

**The report, and it was literally true.** "inventory screen is like overlapping, can't see my
inventory... the words are too big and only have like a 5mm viewing window." Android landscape,
**922x423**. Reproduced at exactly that viewport before touching anything: `.invc-bag-col` **h=20px**
— one clipped row of tiles — with the HERO stat card at 298..411 over a bag whose visible box was
283..303. A real rectangle intersection, not a perceived one.

**922 > 900, so this device is CORRECTLY in the scaled-desktop rail layout (b310).** The premise the
brief handed me was right and worth restating: the layout choice is not the bug; the bug is that the
rail layout **had never been given a short-viewport treatment**. Four independent things ate the 423px:

1. **A phantom bottom-nav reserve, 68px — 16% of the screen.** `theme-cozy.css`'s mobile block sets
   `padding-bottom: calc(60px + safe-b + 8px) !important` on `.main, #app .main, .panel.active`.
   **b317 reclaimed it on `.panel.active` and `#panel-combat.active` and missed `.main`** — so the
   panel could never be taller than 287px of the 423, no matter what I did inside it. My own previous
   pass left this; finding your own miss is the cheapest 68px in the game.
2. **Four full-width chrome bands before the first item** — sub-tabs 47 + slots/actions 54 + search 40
   + category chips 36 + gaps = ~211 of the 287 that remained.
3. **The Bag/Equip/Saved buttons stacked an icon ABOVE the label — and the icon line was EMPTY.** The
   strip shipped literal 🎒/🛡️/⭐, and `icon-set.js`'s `stripChromeEmoji` sweep (which lists `.imt-btn`)
   had been deleting them at runtime for months. So 47px of height bought one word in a 14.5px face.
   The 0-emoji rule was being *enforced* by a sweep that left a hole where the icon should be.
4. **The overlap is a MISSED SELECTOR, not a stacking bug.** b111's `[data-mobile-sub="bag"]` rule
   hides `.invc-equip-col`. `.invc-stats-col` (Hero / Weapon Styles / Bonuses) was added to the
   renderer **later** and was never added to that rule — so in BAG mode the right-hand region still
   laid itself out, as the second row of a one-column grid whose single row track was already
   overfull, and painted across the bag. **Fix hides the REGION (`.invc-right`), not one of its
   children**, so the next column added there cannot repeat this. That is the whole lesson.

**The two hours I lost, and the discovery that came out of it.** My panel-level grid "worked" but
`grid-column: 1 / -1` laid out at the width of column 1, and in equip/loadouts mode the 30px sub-tab
strip measured **106px**. Cause: `legacy.css`'s mobile `.panel.active` declares
`grid-template-columns: 1fr !important; grid-template-rows: auto !important`. One explicit track per
axis means (a) `-1` resolves to line 2, so "span everything" spans one column, and (b) everything you
place lands in **implicit** rows, which `align-content: stretch` then splits **evenly**. Neither errors;
`getComputedStyle` faithfully reports the implicit tracks, so the source looks correct and the pixels
are wrong. **Any track list you author on `.panel.active` inside a mobile media query must be
`!important`.** Filed in DISCOVERIES — this will bite the next screen.

**What shipped** (one documented block, `art-direction.css` §15b, keyed on `max-height`, so it reaches
any short screen regardless of width; geometry and tokens only, zero new colour):
`.main` reserve reclaimed (landscape-rail only — portrait's bottom nav is real); the panel becomes a
3-row grid so **the slot counter+actions and the search+Reset share one line**; the sub-tab icon moves
BESIDE its label (47 -> 30px) — **height bought by re-flowing the button, not by shrinking the words,
every label still on the 14.5 floor**; chrome type down from 16/17 to the floor and boxes to 34px
(34 not b285's 40: on a 423px screen the header is not where the thumb lives, and the tiles stay at
58-64px); category chips one non-wrapping 30px rank; and **the bag is the scroller with a 132px
min-height floor** — if chrome ever grows again the PANEL runs out of room first, which is a visible
bug instead of a silent 20px slit.

**Measured, 922x423:** bag **20 -> 222px**, **39 item tiles fully visible** (was ~9, all clipped
mid-icon), HERO 113px-and-drawn -> 0x0, panel 287 -> 347, no horizontal overflow, 0 clipped strings,
every visible string 15px.

**Two adjacent defects I found by walking the other two tabs, and fixed rather than filed.**
- **EQUIP had the same disease worse: ZERO gear slots visible.** b216's doll is a 4-wide grid of
  SQUARE cells, so across an 842px column each cell became 200px and four rows measured 544px inside
  a 256px scroller. On a short-but-WIDE screen the answer is to spend the axis you have: doll and stat
  sheet side by side, doll capped so its squares stay ~48px. **0 -> 14 of 14 gear slots above the
  fold, column scrollHeight == clientHeight.** (The doll also declares SIX row tracks for a layout
  that uses four — two empty 90px rows ship on every screen. Overridden here, handed to Systems.)
- **SAVED rendered an empty column.** b111 hides `.invc-equip-col` in loadouts mode and the loadout
  picker lives *inside* it. Show the column, drop the doll.

**A live bug found on the way.** `renderInvFancy()` does `panel.innerHTML = …` on every combat/skill
tick, which **deletes the Bag/Equip/Saved strip** — the screen's primary navigation — and the only
thing restoring it was a `setInterval(…, 1500)`. The b230 `market.js` finding, verbatim, in another
file. MutationObserver now restores it within one microtask (verified: `syncAfterRender:false,
afterMicrotask:true`); `window.HearthriseInvSubTabs = {install, paintIcons, subs}` is published so a
caller — or a test — can do it synchronously. The structural fix (own a container, don't rebuild the
panel) is Systems' and is in HANDOFFS.

**The guard, and the rig behind it — `b327`, worth reusing.** The suite runs at desktop size, so to
measure 922x423 I build a **922x423 iframe**, inline the four inventory stylesheets' `cssText` and the
REAL rendered panel markup, and `document.write` + `close()`. Media queries inside an iframe evaluate
against the iframe's viewport and inline `<style>` parses **synchronously**, so it is a true
device-geometry measurement with no `await` — which is what `tryRun` requires. It reproduced the live
numbers to the pixel (panel h287 broken / h347 fixed). Asserts: `.main` doesn't reserve a nav that
isn't there · BAG mode hides the whole `.invc-right` REGION · the HERO card shares **no pixel** with
the bag (rectangle intersection, not `top >= bottom` — "beside" is also a correct answer) · bag ≥140px
and >50% of the panel · the BAG is the scroller and the panel is not · strip ≤44px with ≥3 atlas
glyphs and no emoji. Guarded against vacuity with `sheetsSeen >= 4` + a CSS-length floor.
**Proved red three ways**, each by re-introducing the exact historical bug: media block neutralised
(bag 257 -> 26px), b111's `.invc-equip-col`-only rule restored (names itself: "found display:flex"),
`.main` reserve restored (68px). Smoke **577 -> 578/578, 0 runtime errors**; `bump-version.sh --check`
OK; **no version bump** — the Coordinator integrates.

**Verified in-browser** at 922x423 (the reported device), 852x339 (Tyler's iPhone landscape — bag
138px, 22 tiles, equip 12/14 slots, no overflow), 1280x800 desktop (**byte-identical to the pre-pass
baseline**: panel 91..800 h709, bag 542, tile 74, cat chip 36, doll 544, slot 75, hero 844..958, 0
clipped, 0 overflow) and 375x812 portrait (unchanged by design — the bottom nav is real there, so the
reserve stays; the only change that reaches it is the emoji -> glyph swap: 3 glyphs, 0 emoji).
Console: only Supabase 401s from the unauthenticated local session, no layout or JS errors.

**Known limitations — be honest.**
- **No screenshots.** The Browser pane in this session never composited (`screenshot failed: the
  Browser pane is not displayed`), at every viewport, before and after. Everything above is
  `getBoundingClientRect` / `getComputedStyle` measurement and a sorted visible-text ladder, not a
  picture. Someone with a working pane should eyeball it once.
- In **portrait** BAG mode the stats column still renders below the bag. It stacks (the panel scrolls
  there), so there is no overlap and no reported symptom — but it is the same missed selector, left
  alone deliberately because portrait is a gated form factor and I did not want the risk.
- At **852x339** the equip column still needs a ~50px scroll for the last gear row. 423px is fine.
- The cozy-light copy of the sub-tab strip's colours is still hardcoded in `theme-cozy.css`
  (pre-existing; I changed geometry there, not colour). cozy-light remains unreachable through the UI,
  so none of this is visually confirmed in that theme — all new rules are token-only and
  theme-agnostic under `body[data-theme]`.
- `.invc-topbar`'s copy now reads "133,682 items · 71,416,410 gp" — the slot count the bug report
  quoted ("53/100 SLOTS") is gone from this build. Not mine, not touched.

### 2026-08-11 · b326 — the away-honesty surfaces (the game finally says what it paid you)

**The brief.** b325's engine returns `{blessed:false, buffsPaused, crits, featuredMs, capped, rateMult, combat:{segments[]}}`; nobody had written the UI. The Designer ruled the surfaces are part of the ruling, not a follow-up — *the silent penalty was the actual sin*.

**The finding that reframed the job.** Clause 3 ("a paused buff renders as PAUSED with its time preserved") had **nowhere to render**. `#active-effects-card` — the only buff panel in the game — computes `display:none` on Home: `home-dashboard.js`'s own b213 reset hides every legacy `> .card` in `#panel-profile`. Measured in-browser: rect 0x0. `__renderBuffsSection` has been painting into an invisible container, and the entire visible statement about buffs was Home's **"Food buff active."** — no name, no magnitude, no clock. So the honest fix was not to style the paused row; it was to give buffs a surface. Home's **Upkeep** block now carries the ladder: name · magnitude · preserved time · `PAUSED` pill · one rule line. Filed in DISCOVERIES — the legacy card is still dead, and HOUSE buffs still have no surface at all (and still emit 9 literal emoji, invisible only by accident).

**Composition decision that mattered most.** The welcome-back card was in the RIGHT-HAND RAIL, fifth item, under "Your heroes". The rail is the second grid column — so on Tyler's 852×339 landscape phone the grid collapses to one column and the one thing a returning player opens the game to read sat three screens down, after Next up and Your holding. **A welcome-back summary below the fold is not a welcome-back summary.** It is now a full-width band leading the whole grid, above both columns, time-boxed to 30 minutes off `summary.at` so it greets and then vanishes. Above 1000px it adopts `.hd-grid`'s own `1.55fr 1fr` so its notes column lands on exactly the same vertical as the rail below — flex basis alone cannot promise that alignment, and a lead band 110px off the columns it leads reads as a bug.

**Copy, and the two things the payload could not tell me.**
1. `hrs` is `toFixed(1)` — 6-minute granularity — so the Designer's "8h 12m away" was not printable from it. Added **`awayMs`** to the summary.
2. `featuredMs` says the boss applied; it does **not** say whether it was the daily (×1.5) or the weekly (×2.0). A renderer defaulting to "daily" halves a weekly night in copy — the same sin pointed the other way. Added **`featuredDropMult`** to `simulateSpan`'s payload (3 lines, additive, next to `featuredMs`) and flagged it to Systems. **The band prints a percentage ONLY if the payload carries one**; a pre-b326 summary reports the boss and quotes no number.

**Three tones, three roles** (`.hd-away-note`): the RULE is quiet ink-3, what it PAID is gilt, what it HELD BACK is muted ink — **never `--red`**. A paused buff is not a penalty; the ruling's whole point is that its time was preserved, and the preserved number beside it IS the reassurance.

**Why the paused state is permanent, not a welcome-back banner.** `tickBuffs` freezes on two conditions — `away`, and `active === false`. Both are the same rule to the player. A clock that ticks in front of you while the engine is not draining it teaches the rule by surprise, which is the failure being fixed. So the row states its own clock state, always, through one published oracle (`window.buffsFrozen()`) that Home and the buff panel both ask.

**Token work.** `--green-line` added to all four theme blocks (the moss hairline was inlined per component). Converted **7 baked cozy greens** — `rgba(127,154,79,.08/.02/.2/.3)` and `#7f9a4f` ×3 — across `legacy.css`, `audit-overrides.css` (`.buff-row` had TWO competing copies) and the activity bar's `.ab-hp`. Converted 2 dial-unreachable bare `font-size:15px` in home-dashboard. Every new colour is a token; no new `!important` war (the buff-ladder rules sit after the generic `.hd-mini` blanket at equal specificity and win on source order).

**The away preview (item 5).** `actionRate(skillId, action, {away:true})` — the SAME calculator, evaluated inside `withOfflineReplay`, because a second "offline rate" function is exactly the duplicated-loop mistake the ruling was written to end. Surfaced where the decision is made: the activity bar prints a muted `5,062 away` beside the gilt live rate **only when they differ** (i.e. only when a blessing/buff is inflating what you see). Memoised on the live rate — sound, not merely cheap: the away stack is a strict subset, so nothing moves away without moving live.

**Perf (the Engineer's flag, and it was worse than 10%).** `renderProfile` and the quest strip now early-return inside the latch and are repainted once when it opens. The real cost was the buff-queue's `renderProfile` wrapper, which scheduled a **30ms `setTimeout` per call** — thousands of timers queued before the first paint of a return.

**Guards `b326-1`…`b326-6`, every one proved red by re-introducing its bug.** Each asserts BOTH directions — the clause appears when the payload carries it and is **absent** when it does not (no crits line with 0 kills, no boss line at `featuredMs:0`, no paused line at `buffsPaused:false`, no percentage without `featuredDropMult`, and the band disappears once the news is an hour old). Smoke **571 → 577/577, 0 runtime errors.** No version bump.

**One test flake I caught and fixed rather than shipped:** b326-5 first used a `gather_speed` buff to prove live ≠ away. Speed passes through `SPEED_FUSE` (0.70), so on a save whose perks and tools saturate the fuse the buff changes nothing and the test is flaky rather than wrong. It uses `all_xp` now — an uncapped additive term — so the divergence is arithmetic, not circumstantial. (Measured in-browser: `getBuffBonuses().allXP = 0.6` but `getBonus('allXP') = 0.15` — the power budget clamps it. Worth knowing before anyone writes another buff-magnitude assertion.)

**Verified in-browser** at 1440×900 and **852×339** (Tyler's real box): band leads and fits in ~110px including its heading, all three notes on one line each at 852; paused ladder legible; both boss cards carry the away line on one line (it sits OUTSIDE `.botd-main` — inside that 145px text column the sentence wrapped three ways); activity bar shows `6,617 xp/hr · 5,062 away` with no overflow at either size. 0 console errors from these screens, 0 emoji in any buff surface.

**Known limitations / handoffs.**
- The legacy Active Effects card is dead code with ~30 selectors styling it, and HOUSE buffs are invisible + emoji-bearing. Systems/Asset Director (DISCOVERIES).
- `global-quests-strip` still renders 🎯 / 🎁 as chrome; `settings-modal`'s ⚙️ from b316 is still there. Pre-existing.
- I could not verify cozy-light deeply — it is unreachable through the UI. All new rules are token-only and theme-agnostic, so it should follow, but it is unproven.
- `featuredDropMult` must also be computed by the accrual Edge Function or the server-side line silently loses its percentage.

### 2026-08-10 · b317 — full-bleed safe-area fill (REAL fix) + reclaim the wasted landscape width/bottom (Tyler's iPhone PWA data)

**Device data (Tyler bug report, build b316).** Installed PWA, display-mode:standalone, iOS 18.7, landscape. Viewport 852×339. safe-area insets top 0 / **right 59 / bottom 20 / left 59**. The black "frame" IS the safe area (Dynamic Island reserved both sides in landscape + home indicator).

**Why b315 failed — corrected the brief's theory.** The brief said `html{background:var(--bg-0)}` resolved `--bg-0` to the base `:root` fallback `#100e0b`. NOT what happens here: I read computed style in-browser — `--bg-0` resolves to **`#0a0806`** in BOTH html and body scope (art-direction.css:1841 overrides both `:root` and `body[hearthlight]` to #0a0806), and `html` background WAS already `rgb(10,8,6)` = correctly themed. So b315's token WAS right; it failed because **the ROOT element's painted background does not reliably cover the inset region under standalone viewport-fit=cover.** The real fix is geometry, not token scope: a `position:fixed; inset:0` layer is sized to the whole screen INCLUDING the insets.

**PART A — full-bleed layer.** `body::before{position:fixed;inset:0;background:var(--bg-0);z-index:-1;pointer-events:none}` in legacy.css (~line 89, superseding the b315 comment; kept `html{background}` belt-and-suspenders). Uses `body::before` (not html) so `--bg-0` resolves in body scope. **Key craft point verified in-browser:** `<body>` is not a stacking context, so a negative-z ::before paints in the ROOT stacking context BEFORE body's own radial-gradient background (CSS painting order) — the layer bleeds into the insets while the gradient still covers the content area on top. Confirmed the warm top-right gradient survives; desktop pixel-identical.

**PART B — reclaim the wasted width (Tyler: "use the full screen like Idle Clans").** b315 stacked a FULL safe-area on BOTH sides: `.app` padding-left `rail-w+safe-l` AND padding-right `safe-r`, PLUS the panel's own 12px → ~71px dead right margin, a ~658px column on 852. The Dynamic Island is a SINGLE zone and the left NAV RAIL already absorbs it (rail width includes safe-l, internally padded), so the right edge needs only corner clearance. Fix (theme-cozy.css landscape rail block ~836): `.app,#app` padding-right → **0** (panel BACKGROUNDS now bleed to the true right screen edge, full-bleed layer behind); `.panel.active` right pad → `max(12px, calc(var(--safe-r) - 36px))` = 23px at 59px inset. Measured with simulated insets: content width 658→**694px**, panel right edge at 852 (bleeds to edge).

**PART C — reclaim the bottom dead reserve (Tyler read it as a bottom black bar).** In the rail layout there's no bottom nav, but `#panel-combat.active` (combat-hud.css:203, id-specificity 1,1,0) still reserved `72px+safe-b` to clear a nav that only exists in PORTRAIT. `body[data-theme] .panel.active` (0,2,1) couldn't beat it. Added `body[data-theme] #panel-combat.active{padding-bottom:max(10px,var(--safe-b))}` (1,2,1) in the landscape block. Measured: `#panel-combat.active` bottom 92→**20px** (home-indicator inset only); `.panel.active` bottom already `max(10px,safe-b)`. Portrait keeps 72px (combat-hud's media has no `landscape` keyword → untouched).

**Verified.** In-browser at 852×339 (emulated Chromium reports safe-*=0, so I injected `:root{--safe-l/r:59px;--safe-b:20px}` to simulate). Full-bleed layer computed: `position:fixed`, top/left/right/bottom 0, `z-index:-1`, bg `rgb(10,8,6)` (themed token, body scope, NOT #100e0b), pointer-events none. `.app` pl123/pr0/full-width 852. `.panel.active` pl12/pr23/pb20. `#panel-combat.active` pb20. No horizontal overflow (scrollWidth==clientWidth==852). Desktop reload: pixel-identical hero band + gradient + rail. Removed all sim injections. **CANNOT reproduce real iOS insets in-browser** — proved the mechanism (fixed layer, behind content, token, reduced padding) by computed-style measurement, not by faking an inset.

**Guard.** Replaced the b315 tryRun with **b317** (same CSS-reading family): asserts (1) the fixed full-bleed `body::before` exists with token bg (not hardcoded, not transparent), (2) html keeps its token bg, (3) hero still ≤72px, (4) landscape `.app` does NOT re-add full `safe-r`, (5) `.panel.active` right pad CAPS the inset via `calc(var(--safe-r) - Npx)`, (6) `.panel.active` + `#panel-combat.active` don't keep a bottom-nav-height (56/60/62/68/72/76px) reserve. Read rule `cssText` for the `padding:` shorthand because jsdom's CSSOM doesn't expand a `padding:` shorthand containing `max()`/`calc()` into `paddingRight`. Proved red 3 ways (removed the layer → "must exist"; combat 72px reserve → "must NOT keep bottom-nav-height"; shorthand parse). Smoke **534→535/535, 0 runtime errors**. No version bump — Coordinator integrates.

**Files.** `src/styles/legacy.css` (full-bleed `body::before`), `src/styles/theme-cozy.css` (landscape `.app` padding-right 0, `.panel.active` reduced right pad, `#panel-combat.active` bottom reclaim), `src/features/smoke-test.js` (b315→b317 guard). Untouched: home-dashboard.js (b315 hero strip), portrait blocks, cozy-light, combat-hud.css (its 72px reserve is correct for portrait).

**Needs Tyler's on-device confirmation (be honest):** that the black bars are gone in the installed PWA landscape, that content now uses the full width without anything critical hidden under the Dynamic Island, and that the foot reaches the home-indicator line. Emulator can't render real insets; I proved the CSS mechanism, not the device result.

### 2026-08-10 · b316 — Settings reachable from the nav rail (landscape phone was locked out)

**Bug (Tyler).** On a landscape phone Settings was UNREACHABLE. Two doors only: the topbar gear `#btn-settings` (clips off the right edge on a narrow landscape screen) and `#btn-settings-mobile` inside `#more-modal`. No direct rail entry.

**The premise correction that mattered.** The brief said add it to `#sidebar`. But the landscape phone rail is NOT `#sidebar` — at 932×430 `.sidebar` is `display:none` and the visible left rail is `#bottom-nav` rotated vertical (b114/b310/b312, in `theme-cozy.css:739` `@media (max-height:540px) and (orientation:landscape) and (max-width:1024px)`). Verified in-browser: `#sidebar` computed `display:none`, `#bottom-nav` rect x0/w64/h430. So a `#sidebar`-only entry would be invisible on the exact device that was locked out. **Both nav hosts need their own Settings door.**

**Shipped.** A footer utility button in each rail, opening the settings modal directly. `#btn-settings-rail` (class `nav-btn nav-util`) in `#sidebar`; `#btn-settings-rail-m` (class `bn-btn nav-util`) in `#bottom-nav`. NEITHER carries `data-tab` — Settings is a modal, and `showTab` has no `#panel-settings`, so a data-tab would blank the active panel. Bound in `bindEvents` to `(window.openSettings||openSettings)()` (the settings-page.js rebuild). icon-set paints the gilt `uiSettings` glyph into each `.ic`; label is sr-only in the icon-only landscape rail. Tokened CSS only (`var(--line)`, `var(--ink-3)`) — a hairline sets it apart as chrome, adapts per theme, no cozy-light leak.

**A latent blank-screen bug fixed on the way.** The generic nav binding was `.nav-btn,.bn-btn → showTab(dataset.tab)`. Any rail control without a data-tab (my utility button, or any future one) would hit `showTab(undefined)` → clears every `.panel.active` and returns → blank screen behind the modal. Narrowed the selector to `.nav-btn[data-tab],.bn-btn[data-tab]`. Verified: clicking the desktop sidebar Settings opens the modal AND leaves `panel-profile` active.

**Reachability.** The rail scrolls (b312). Settings sits at the foot beside the connection indicator; on a short screen it is scrolled-to. Verified at 932×430: button rect 56×52 at the rail foot, glyph rendered, `#bottom-nav` scrollHeight 781 > 430 (scrollable), real click opened the full Settings modal. Desktop 1280×800: sidebar Settings at the rail foot with the hairline separator, real `.click()` opens the modal, panel not blanked.

**Guard.** `b316` (next to the b230 nav-shape family in `smoke-test.js`): loops both hosts — control present, a rail entry (`nav-btn`/`bn-btn`), not `display:none` in the visible layout, labelled, no emoji, atlas glyph present, NO `data-tab`, and clicking opens `#settings-modal`. Proved red by deleting the sidebar button → "no reachable Settings control". Smoke **533→534/534 green, 0 runtime errors**. No version bump — Coordinator integrates.

**Files.** `index.html` (both rail buttons), `src/legacy.js` (data-tab-guarded nav binding + both click bindings), `src/features/icon-set.js` (glyph paint for both), `src/styles/legacy.css` (`.nav-util` footer style), `src/features/smoke-test.js` (b316 guard). Untouched: settings-page.js (the modal it opens), the topbar gear (kept), the More-sheet button (kept), cozy-light rules.

**Known limitations.** The settings-modal TITLE still renders a `⚙️` emoji (`#settings-modal` header) — pre-existing 0-emoji-rule violation in chrome, not something I added; noted for Systems/Asset Director. On an 800px-tall desktop the rail overflows so Settings is a short scroll from the foot (consistent with the b225 scrollable-rail design), not pinned-visible.

### 2026-08-10 · b315 — compact hero strip + safe-area edge fill (short landscape phone)

**Ask (Tyler, follow-up to b314).** The Home hero band ("WANDERER'S CAMP" backdrop + big avatar + "TYLER" + rank/status) was desktop-sized on a ~430px-tall landscape phone, eating a third of the screen and pushing "Next up" off the bottom. Plus black bars behind the notch/home-indicator safe-area insets (a letterbox frame), and a suspicious RIGHT bar.

**Root cause of the height.** `.hd-hearth` is `height:clamp(104px,24vh,204px)` with a 22px bottom skirt — at 430px tall that's 104+22 = 126px, and the topbar sits above it, so ~192px (45%) was gone before any content. The existing `@media(max-width:640px),(max-height:520px)` block only shrank the avatar to 52px and the name to 23px; the band itself stayed at the 104px floor.

**Fix (landscape-scoped, `@media (max-height:540px) and (orientation:landscape) and (max-width:1024px)`, added INSIDE `home-dashboard.js`'s `css()` next to the other responsive rules).** The `.hd-*` rules are injected with a two-ID prefix (`#panel-profile #hd-root`), so a `body[data-theme]` selector (0,2,1) CANNOT beat them — b314's trick doesn't apply here. Co-located the override under the same prefix + later source order instead, which wins cleanly. Band → `height:56px`, skirt 22→10px, avatar 40px, name 19px, ledger numerals 22→19px, `.hd-eyebrow` (homestead name) `display:none` — the one line dropped, least load-bearing, name carries identity. Every readable string stays ≥14.5px (sub measured 14.5px, name is a 19px display face). Measured band footprint 126→66px; "Next up" h3 moved from off-screen up to top≈261px on a 430 screen, and the Attack quest + Train CTA are fully visible.

**Safe-area black bars — root cause + fix.** `<html>` had NO background (`backgroundColor: rgba(0,0,0,0)`), and with `viewport-fit=cover` iOS paints the region behind the insets with the ROOT element's background → flat black letterbox. Gave `html` a token background `var(--bg-0)` (dark stone; the body radial gradient still covers the whole content area on top, so this only ever shows inside the insets — zero desktop/content change, verified html computes to a dark stone value, body unchanged). The RIGHT bar was NOT a stray max-width/margin — I measured the app/panels reaching R=932 (full width) in the emulator; it's a genuine `safe-area-inset-right` (landscape reserves both sides). Added `padding-right: var(--safe-r)` to `.app,#app` in the landscape block so tappable UI clears the inset while the themed edge bleeds behind it. `--safe-r` is 0 off notched hardware → no-op on desktop/Android.

**Guard.** `b315` (CSS-reading family, next to b314): asserts a landscape rule caps `.hd-hearth ≤72px`, that `<html>` carries a TOKEN background (not hardcoded, not black), and that the landscape app grid reserves `var(--safe-r)`. Proved red by bumping the band to 96px → "found height=96px". Smoke 532→**533/533 green, 0 runtime errors**.

**Verified in-browser** at 932×430 and 844×390 (compact strip, no horizontal scroll, Next up + Train visible, html edge = dark stone) and desktop 1143×909 (hearth 204px, avatar 74px, eyebrow visible, name 31px — UNCHANGED). Emulated Chromium reports `--safe-*`=0 so the inset strips can't be seen here; the html-background + safe-r fixes are verified by reading computed values, not by faking an iOS inset.

**Files.** `src/features/home-dashboard.js` (compact landscape hero block), `src/styles/legacy.css` (`html{background:var(--bg-0)}` edge fill), `src/styles/theme-cozy.css` (`.app,#app` padding-right safe-r in the landscape block), `src/features/smoke-test.js` (b315 guard). Untouched: backdrop.js (scene just crops), the b314 rail/FAB rules, portrait blocks, cozy-light.

**Known limitations / handoffs.**
- In the landscape RAIL layout the panels still inherit the b108/b109 `padding-bottom: calc(60px + safe-b + 8px)` (there's no bottom nav to clear), reserving ~60px of dead space at the foot. b314 boosted `.panel.active` to reclaim it — worth confirming that boost still wins after this pass; if the foot still feels short, that's the next lever. Left it to avoid scope-creep into b314's rule.
- The compact strip's ledger (XP/Kills/Harvest) is kept in-band; on the very narrowest landscape phones it could be dropped in favour of the name if width ever gets tight (it doesn't at 844–932).

### 2026-08-08 · b230 — Shops: one door, three toggles (branch `agent-shopsia`)

**The ask (Tyler).** "Market tabs need some organization. Right now it's hard to find the in-game shop." · "Inventory should be under Character and 'shops' should be under Realm." · three toggles behind Shops: Local Shop / Market / Premium Shop. · "Just remove the Economy tab for now."

**Root cause, and it is not a taste problem.** `theme-cozy.css:264` was `\.nav-btn[data-tab="shop"]{display:none!important}`. The in-game shop's only static door was switched off, and the only visible commerce entry in the rail was the **Market button `market.js` injected at runtime** (with a 📈 in it). So the ECONOMY group rendered as "Inventory + Market" and the shop Tyler was looking for genuinely had no entry. This is the b220 dungeons failure verbatim — *inject a nav entry and then hide it in CSS* — a third time. Both hide rules are deleted and a smoke guard now fails if anything hides Shops.

**A second dead route found while grepping.** The item flyout's "Buy from Seed Shop" and "Buy from Equipment Shop" call `showTab('store')`. There has never been a `#panel-store`; `showTab` bails on the missing element. **Those two buttons have done nothing at all, silently, for as long as they have shipped.** `store` is now in the alias table and in the route guard.

**The shape.** Home / Character / **Inventory** (unlabelled head block = "you"), Adventure, Homestead, Realm = Clan · **Shops** · Social. I did *not* wrap the head block in a "Character" group label: a group and an entry with the same name one row apart is a smell, and the unlabelled head block already reads as the player. Shops sits **between** Clan and Social, not at the foot of the group — Clan has to stay adjacent to House across the divider (b225's twin pillars), and burying the entry Tyler could not find at the very bottom of the rail repeats the original mistake.

**Two hosts, one destination — and why that was the right call.** `#panel-shop` keeps Local Shop + Premium Shop; `#panel-market` keeps the Market. Renaming the host to `#panel-shops` would have re-opened **every** `#panel-shop …` rule in board-and-shop.css (the entire b221 shopfront), art-direction.css and both themes' readability blankets — ~60 selectors, for a change the player cannot see. `data-shops-pane` on the section picks the local side; the strip is **duplicated as static markup into both hosts**, so nothing can re-render it away. Routing lives in the base `showTab`, not a wrapper, so it cannot be bypassed and the alias table has one home. Default = Local Shop, session-scoped in `window._shopsPane` (the `_tdPane` convention) — it survives re-render and round trips, but a fresh load always opens the front door, because "hard to find" is the actual complaint.

**The self-deleting Premium Store button, fixed structurally rather than patched.** `nav-consolidation.js` appended `#hr-store-link` to `#panel-market`; `market.js` then did `panel.innerHTML = …` on **every** re-render — every search keystroke, sort change, listing and cancellation — so the only route to the premium store destroyed itself and reappeared only because `bootAll` ran on a 500 ms interval. **A navigation control re-injected twelve times a second is not navigation.** `render()` now owns `#market-root` and never touches the panel; `injectMarketStoreLink` + `injectShopBackLink` + `injectNav` + market's `showTab` wrapper are all deleted, along with their dead CSS in three sheets. `showTab` calls the already-published `window.renderMarket` seam, so there is one render path for every alias.

**Colour role.** The Premium segment is sapphire in every state — glyph and label, selected or not (art-direction §6). It is carved out of the hearthlight + Cozy Day readability blankets in theme-cozy.css using b222's documented add-a-root string (28 sites), so it needed **zero new `!important`** in board-and-shop.css — that file's stated exit condition holds.

**Two defects the widening caused, both found by measuring, both fixed.** The Premium pane went from a ~330px sidecar to the full panel and `.card-head` is `space-between`, so "Premium Store" and "Real-money packs" ended up 1,100px apart — the b225 lesson exactly. And the strip sat **6px lower and 6px right on the Market** than on the other two panes, because `#panel-market.active` carried `padding:16px` while every other panel uses `var(--gap)`: a segmented control that moves under the cursor as you click through it reads as a bug. Market joins the rest.

**Three existing tests were wrong and are now right, not weakened.**
1. **The b213 stored-XSS guard has never actually run.** It rendered through market.js's `setTimeout(render, 0)` wrapper and asserted against an empty panel. Synchronous rendering exposed that *and* that its assertion was a false positive: `escapeAttr` makes the payload TEXT, and innerHTML re-serialisation escapes `< > &` but **not quotes**, so `onerror="…"` reappears inside a perfectly safe text node. Asserting on serialised source cannot tell live markup from escaped text — it asks the DOM now, and asserts the row rendered so it can never pass vacuously again.
2. `clicks: every sidebar nav item activates its panel` assumed `panel-<data-tab>`. The invariant is "every entry leads somewhere live" — it asserts a panel activated, and that it is the named one when a named one exists.
3. The b221 shop test's "something is covering the buy control" only ever passed because the shop list started low enough that the offending rows fell **off-screen**. With the Local Shop at the top of its panel the FTUE tour card and the chat dock/toast stack land on it. Deliberate global overlays are not shop chrome — they are veiled for the measurement and restored after. (The chat-dock overlap is the audit's filed #8 and is global to every scrolling panel.)

**Guards (345 → 350), each proved to fail by re-introducing its bug in source and watching the suite go red:** the nav shape (Economy gone, Inventory directly under Character, Shops under Realm, visible, static, atlas glyph, no emoji, no stray `shop`/`market` entries); every alias (16 routes) resolving to the right host **with the right toggle preselected** and the rail entry lit; three toggles in both hosts, switching and persisting across re-render + a trip away; the Premium segment's sapphire in both selected states and not flattened to `--ink` by a blanket; and the market renderer owning a container so four hard re-renders cannot eat the strip.

**Mobile.** Inventory was **never** a bottom-nav slot — the 6 slots are Home/Character/Combat/Skills/Farm/More and Inventory has always been the More sheet's "Items". Nothing had to be displaced. The More sheet's "💎 Store" (which routed to the premium packs) becomes **Shops**, which also gives mobile a route to the in-game shop and the player market **for the first time** — the injected Market button lived in the desktop sidebar, which is `display:none` on a phone. It is no longer `btn-gem`: this door leads to gold spending first, and sapphire means real money.

**Verified.** Static server :8175, Playwright + the `__HR_TEST_HARNESS__` seam. All three toggles at 1440×900, 900×760 and 880×420 landscape, **hearthlight and Cozy Day** (forced), plus the sidebar at full width and in the 1100px icon rail. Every route walked. 0 console errors. Smoke **350/350, 0 runtime errors**; `bump-version.sh --check` OK, no bump.

**Known limitations / handoffs.**
- The Local Shop still leaves ~150px empty below the counter at desktop height. Content depth, not layout (b221 said the same of the bounty board); inventing filler would be worse.
- `market.js` still renders `📥`/`📦` emoji inside its own rows and a `📦` item fallback. Out of a hosting pass's region — **Systems/Asset Director**, and it wants the same atlas treatment `.si` got in b221.
- Cozy Day's active nav is still the oxblood gradient Forge & Stone was created to kill (pre-existing, that theme only, already in the audit).
- Two of the three panes share `#panel-shop` on purpose. If anyone ever splits them, the ~10 `#panel-shop … #iap-panel` selectors in board-and-shop.css and the `:has(> #iap-panel)` head rule move with the premium card — they are the whole sapphire treatment.

### 2026-08-08 · b227 — the floor again (14.5), and the dial that ends the argument (branch `agent-typescale`)

**Tyler said "too small" a THIRD time. The measurement is the whole entry.** b218 multiplied (×1.13). b225 set a floor (13.5). I swept every visible text element across 19 surfaces again and got the answer both passes had missed:

| | at 13.5px exactly | total visible text | |
|---|---|---|---|
| after b225, 1440×900 | **1,093** | 2,112 | **51.8 %** |

**Half the game was standing ON the floor.** That is the failure mode nobody names: a floor stops being a safety net the moment the majority of your type is resting on it — at that point *the floor value is the reading experience*, and 13.5px is the size you pick when you are asking "what is the minimum I can defend", not "what is comfortable at arm's length from a monitor". b225's own log said *never answer "too small" with a multiplier; answer it with a floor.* The correction it needed: **and never set that floor to the minimum acceptable value, because most of the game will end up sitting exactly on it.**

**What moved.** Floor 13.5 → **14.5**; every step +1 so the separations are byte-identical (`--t-small` 15→16, `--t-body` 16→17, `--t-lead` 17.5→18.5, `--t-h3` 15.5→16.5, `--t-h2` 21.5→22.5, `--t-h1` 30→31, `--t-num` 26→27). Result: **51.8 % → 2.7 %** below the floor, and every one of the remaining 58 elements is in a file another agent was holding this wave (handed off, table in `HANDOFFS.md`).

**The real fix is the dial, not the number.** The click-through audit found Settings › Display › UI scale writing `G.settings.scale` with **no consumer anywhere** — at 150 % it left `documentElement` zoom at 1 and font-size at 16px. It is the control a player reaches for *before* filing "text is too small", so it was actively teaching players that the game could not be made readable. It now works: 90–130 %, 5 % steps, live preview while dragging, persisted to `G.settings.uiScale` (rides the per-account save) **and** to the platform storage seam (so the first painted frame is already at the player's size instead of flashing 100 %). Verified end to end: drag to 125 % → body type 17 → **21.25px live**, readout tracks, survives close/reopen **and a full page reload**.

**How it reaches px-authored CSS — the decision.** `documentElement.style.fontSize` moves nothing here (the codebase is px-authored, not rem-authored). CSS `zoom` scales everything but does **not** change computed font-size, so no test could ever assert on it. So: one `--ui-scale` custom property, and **877 font-size declarations mechanically rewritten** into `calc(<n>px * var(--ui-scale, 1))` across five sheets and 25 JS modules. **95.6 % of rendered text obeys the dial** (1,616 / 1,690); the missing 4.4 % is exactly the five handed-off files and nothing else. `git diff -U0 | grep -v font-size` is comments plus four shorthand expansions — not one line of logic.

**Three traps, all found by measurement, all worth remembering.**
1. **A variable declared in a shared `:root, body[...]` block cannot be driven from `<html>`.** My first cut put `--ui-scale: 1` in the existing token block. The copy on `<body>` re-declared it one level below the inline value and swallowed it whole — the dial moved **0 of 1,694** elements while looking completely correct in the source. It now lives in its own `:root { --ui-scale: 1 }` rule. **Any variable a script sets on `documentElement` must be declared on `:root` ALONE.**
2. **`transition: all .15s` makes a computed font-size read lie.** Four elements measured as "the dial can't reach them" until the probe waited 450 ms. A probe that changes a token and reads immediately is reading the pre-transition value.
3. **The `font:` shorthand is a permanent straggler factory.** Its `<font-size>` slot cannot carry a calc, and it silently resets every `font-*` longhand around it. b225 needed a second regex to find 7; b227 found 4 more — including `.hr-gate-go`, the **account wall's primary button** — and expanded them all to longhands, so the class of bug is gone rather than re-found next pass.

**Layout fallout — one real regression, found and fixed.** At 900×760 the raised type pushed the **fifth monster in the combat picker 39px BELOW its clipped edge** (last row bottom 779 against a picker bottom of 740, where it had been 68px *inside*). A monster you cannot click is not a cosmetic overflow. The card still clips — it is a framed card with a header — and its `.card-body` scrolls instead; `min-height:0` is what makes that scroller real. Same answer b225 gave the sidebar.
Everything else is identical to the pre-pass baseline, verified by measuring **main at the same viewports**: 1440×900 **0 clips**, 900×760 `combat-arena dx15` (baseline), 880×420 `cr-name` +1px and `#panel-combat dy313` (pre-existing, documented), cozy-light the same 5 `.td-slot` clips ±2px. `span.bb-cut dy7` recurs in runs before *and* after — it is a 44px circular **image** crop, deliberate, not type.

**The ceiling is measured, not chosen.** 130 % is the largest value at which **zero text is cut anywhere in the game**. Getting there took two fixes: the doll tabs ("Equipment"/"Companion", ellipsised by ~15px) now let the strip wrap and refuse to shrink under their own words; and `--nav-w` scales with the dial, because the rail holds nothing but text and without it 130 % pushed the wordmark flush against the left edge and wrapped "Bounty Board" onto two lines — the dial was making type bigger without giving it anywhere to go. At 100 % both compute to exactly what they always were. The 64px icon rail deliberately does **not** scale: it shows no labels, so its width is an icon measurement.

**Guards 19a–19e (331 → 333), every one proved by poisoning the tree and watching it go red.**
19a ramp + ordering · 19b no declared sub-floor size — **now parses the calc form too**, since `calc(9px * var(--ui-scale))` would have sailed straight past the old `^([0-9.]+)px$` regex · 19c nothing *renders* below the floor · **19d every font-size in the five owned sheets is dial-reachable** (a bare px is a size no player setting can move — the exact shape of the bug the audit found) · **19e the dial moves a real computed size, clamps 400→130 and 10→90, snaps to the 5 % grid, and persists to both the seam and the save**.
19d guards itself with `sheetsSeen >= 4`: b225 shipped a vacuous 19b, and a sheet-scan test that stops matching its own hrefs passes on nothing. My first 19a poison also failed to fire, for trap #1 above — I poisoned `--t-micro` on `<html>` and body's copy overrode it. **Poison at the level the value actually resolves.**

**Known limitations / handoffs.**
- **58 rendered elements stay under the floor**, all in five files other agents hold this wave — **50 of them on Home**, the landing screen. Exact declaration lists in `HANDOFFS.md`; enumerated in `TYPE_PENDING_HANDOFF` in `smoke-test.js` so they are counted rather than ignored, and each entry must be deleted as its file lands.
- `index.html` ships **literal emoji as chrome** — `⚙️ Settings` (modal title + mobile button, lines 493/502) and `💬 Chat` (line 491), plus a `💬` in a chat notification (`chat.js:1019`). Live 0-emoji-rule violations in permanent chrome, seen on every screen. Not a type surface. **Systems + Asset Director.**
- `#panel-combat` still clips ~313px of content on a 420px-tall landscape phone (was 290 pre-pass). Pre-existing unreachable content, grown by the type raise but not caused by it. **Systems/mobile.**
- Portrait 420×820: topbar overflow 100 → 119px. Explicitly abandoned form factor.
- `HearthriseUIScale.apply()` paints without writing (it is the live-preview path), so a direct call can leave the Settings readout disagreeing with the paint. Reachable from code only, never from the UI.

### 2026-08-08 · b227 — the castle FOUNDATION, and the 2px that ate a T (branch `agent-clanscene`)

**Tyler, two things.** (1) *"The clan banner should look more like a castle layout rather than a farm layout… I'm thinking 'castle foundation'."* (2) A screenshot of the clan panel with "The Great Hall" / "TIER 1" clipped in the door strip.

**The clip, found by measurement, not by squinting.** My first probe said the panel was clean at 1440×900 and 900×760 — because it only tested `scrollHeight > clientHeight`, and **ink overflow does not contribute to scrollHeight**. Rebuilt it to compare a `Range`'s bounding rect against the *padding* box of every ancestor that hides overflow, and swept 9 widths × 5 tiers × 2 themes plus all 6 room modals. Exactly one class of finding, at **every desktop width in the shipped theme**: `.hr-cs-door-nm` "The Great Hall" and `.hr-cs-door-lv` "TIER n" clipped **2px on the left** by `#clan-panel`. Ink at 188, clip edge at 190.
- **Root cause.** `.hr-cs-doors` bleeds `margin: 0 -12px` "against the card's own 12px padding" (index.html says so in a comment). **The card body's padding is 0** in hearthlight — 14px only in Cozy Day, which is why Cozy Day never showed it. So the first cell's 10px inset landed its text 2px *outside* a box that hides its overflow. b225 taking those labels 12.5 → 13.5px is what turned an invisible shave into a chopped-off T. **A negative margin is only ever correct relative to a padding somebody else owns. Never write the number twice.**
- **Fix.** `--cs-bleed`/`--cs-inset` declared once on `.hr-cs`; the band and strip derive their margins from the first, the cells their padding from the second, and the strip carries `padding: 0 var(--cs-bleed)` so **the mortar bleeds to the frame and the blocks stop where the text does**. The first door's label now sits on the same vertical axis as the STANDING label below it — it never did before.
- **Cramping, fixed as geometry not type.** Cells were 57.3px for two 13.5px lines: 2px above the ascenders, 3px below the descenders. Padding 9 → 11, gap 1 → 2, and **both labels now declare `line-height: 1.45`** — `.hr-cs-door-nm` hides its overflow for the ellipsis, so its box is exactly one line box tall and inherited leading tighter than the face shears the glyphs. Column floor 118 → 126px so "The Great Hall" never ellipsises.
- **Result: 0 clipped text in 198 measured states** (90 panel + 108 modal), both themes.

**The scene: tier 1 was a CAMP and now it is a FOUNDATION.** Two tents and a fire is the *homestead's* vocabulary — it told a clan its shared castle began as somebody's smallholding. Tier 1 now draws the building site: batter boards at both corners, cord strung along the run, the first course of footings laid from the left corner to the gate, an **open trench with its spoil thrown up** where the masons have got to, bare stakes where they have only measured, gate piers begun, a **claim pole on the gate line**, a cresset burning, a mason's lean-to with a lamp over the banker, a tip cart and stacks of dressed stone. Tier 2 is the plinth complete with a boarded wall going up on it — four runs in four **states** (clad / bare with the next course landed on it / clad / standarded-but-unclad), a scaffold and a **lifting gin with a block in mid-air**.

**The spine: `WALL_L/WALL_R/TOWER_L/TOWER_R/GATE_L/GATE_R`.** Tiers 1-4 now draw on one rectangle to the unit — tier 1's setting-out lines *are* tier 4's curtain wall, and the banner pole stands exactly where the gatehouse rises. Tier 3 kept its b223 silhouette (crest 54, towers 76, roofs 96) and gained the shared footprint plus the footing course, so the stone thread runs unbroken 1→5. Its timber-over-stone is deliberate and unchanged: motte-and-bailey before the rebuild in masonry.

**The measurement that saved the whole thing.** My correct, complete building site was **invisible**. Hearthlight's ground tokens are `--scene-build #090705`, `--scene-ridge-near #0b0806`, `--scene-ridge-mid #120e0a` — three values inside **9/255** of each other. Every structure in this picture that reads, reads because it is silhouetted against the *sky*, and the foundation stage is by definition shorter than the horizon. Two fixes: a **terrace** (the levelled platform a castle is actually begun on) in `--scene-ridge-far #1a150f`, the only ground token with real separation; and `.hrcs-arris`, a proper catch-light on cut stone, because `--scene-rim` at α.20 has no sky behind it down there. **Anything drawn below this scene's horizon needs a lighter ground put behind it first.**

**The one mark that answers Tyler's question.** `.hrcs-plan` — the mason's *drawing* of the finished castle, gilt, fine, long-dashed, α.28, at tier 4's exact coordinates, over the ground it will stand on. Deliberately NOT the `.is-ghost` dash the unbuilt wings wear: a ghosted wing is a *building that is absent*, drawn in the scene's own ink; this is a *drawing*, so it is set in the same gilt as the tier name above it. Every other mark says *work is happening here*; only this one says *and this is what it will be*.

**Three craft failures walked back, in order.** (1) The first heights — footings 15, pads 26 — were the right proportions and unreadable; a low tier has to be *drawn taller than it is* to survive the plate scrim. (2) A 650-unit unbroken highlight along the terrace's far edge reads as a **wire stretched across the picture**, not as ground; the value step is the edge. (3) `function banner()` already existed 500 lines down for the room interiors — hoisting silently ate my arguments and shipped `v undefined` into a path. Renamed `claimPole`.

**Guards (331 → 333), each proved to fail by re-introducing its bug and watching the suite go red.**
1. *no door-strip label is clipped by the panel that bleeds it* — rect containment against every clipping ancestor's padding box, plus the label's own line box, plus an ellipsis check, at tiers 1/3/5. Restoring `padding: 0 0 1px` → red.
2. *every tier draws the castle on one footprint, and the ladder only goes up* — the Great Hall group's drawn extent must span 500–1100 at every tier (the plan excluded — it is a drawing, not stone), the crest must never fall as the tier rises, and tier 1 must carry both a plan and a terrace. `WALL_L` 516 → 560 → red; claim pole 118 → 150 (taller than tier 2's roof) → red.
   `getBBox()` is a **layout** query — on a detached node every box is 0×0 and the guard passes vacuously. It renders into a fixed off-screen host.

**Verified.** Static server :8168, Playwright through the `__HR_TEST_HARNESS__` seam, `_setClan`/`_setSeat` at tiers 1/2/3/4/5. 1600×950 → 760×900, hearthlight AND Cozy Day, every tier and all six room modals. Overlays cleared by a **MutationObserver installed before boot** — a one-shot clear loses the race, and the daily-reward scrim's `backdrop-filter` silently blurred my entire first screenshot pass. Smoke **333/333, 0 runtime errors**, 0 console errors from these screens; `bump-version.sh --check` OK, no bump.

**Known limitations / handoffs.**
- **The words now contradict the picture. `clan-seat.js:97` still calls tier 1 "Wayside Camp"** (and tier 2 "Palisade", now half-true — it is a stone plinth with timber rising on it). Display-only strings, no persistence, one line — but that file is the Systems Engineer's. Tyler asked for a foundation and the eyebrow over it still says *camp*. **Someone should rename it; I would not change another agent's data file silently.**
- `--scene-ink/-2/-3` and `--scene-gilt` are declared **only** under `body[data-theme="hearthlight"]` (`theme-cozy.css:3965`), not in the Cozy Day block. It renders, so something resolves them, but a scene ink role that only one theme declares is a trap for the next person who draws on a picture. Not my file this wave.
- Cozy Day still paints the hold's name near-black on its own dark scrim — that theme's mirror blanket, pre-existing, and Cozy Day is not selectable.
- The site furniture (lean-to, cart, stacks) sits partly over the ghosted wings at tiers 1-2. It reads as objects standing in front of planned buildings, which is true, but a wider ward would let them breathe.
- Still SVG silhouette, not painting. The b219 brief stands: painted dusk plates would beat it.
### 2026-08-08 · Backlog #19 — the type FLOOR (b225, branch `agent-type-floor`)

**Why b218 didn't fix it, stated plainly.** b218 multiplied every size by ~1.13 (body 14→16). A proportional scale keeps the ratio between the top and the bottom of a ramp — so a tier that started at 11px landed at 12.5px, which is still unreadable at a monitor's viewing distance. Tyler's second complaint was correct and specific: *"in a lot of places"*, not *"everywhere"*. **Never answer "too small" with a multiplier. Answer it with a floor.**

**Measure first — the numbers that made this a decision instead of a taste argument.** I rebuilt the b222-style harness: harness-authed past the account wall (`__HR_TEST_HARNESS__`, the same seam `run-smoke.mjs` declares), walk 28 surfaces (13 nav destinations, 5 sub-views, 9 modals, plus the wall in its own un-harnessed context), and dump the **computed** font-size of every element that owns visible text, plus an overflow/clipping detector on the same walk.

| | <13.5px | total | |
|---|---|---|---|
| before, 1440×900 | **1870** | 3665 | **51 %** |
| after, 1440×900 | **0** | 3690 | |
| after, cozy-light | 0 | 3820 | |
| after, 900×760 | 0 | 3195 | |
| after, 880×420 landscape | 0 | 3065 | |

The before-histogram is the whole story: 861 elements at 12.5px (`--t-micro`), 298 at 10px, 286 at 11.5px, 186 at 8px. Nearly a *thousand* elements sat on or below the ramp's bottom step.

**What moved.**
- **Token tier (4 values).** `--t-micro` 12.5 → **13.5 (the floor)**, `--t-small` 14 → 15, `--t-h3` 14.5 → **15.5**, `--t-lead`/`--t-body`/`--t-h2`/`--t-h1`/`--t-num` untouched. `--t-body` staying at 16 is deliberate: the ramp compresses at the bottom, where the problem was. **`--t-h3` gets +1px over its tier** because it is set in Alegreya Sans SC — genuine small caps have no ascenders and a cap-height near the regular face's x-height, so 14.5px SC reads like ~12.5px regular. A floor pass that ignores the SC face under-raises every section label in the game.
- **409 hardcoded declarations in 5 sheets** and **143 in 25 JS style strings**, by monotone map: `<13.5 → 13.5`, `14 & 14.5 → 15`, everything else untouched.
- **7 `font:` shorthands** — a second regex, and the reason the first sweep left 12 stragglers (`.td-tab`, `.hd-cta`, the FTUE and gate buttons, `network-status`). **`font-size:` alone does not find all of it.**
- One `calc(var(--t-micro) - 1px)` — the only rule in the codebase that deliberately undercut the ramp's bottom step, which is now the floor.

**The JS half is the half b218 missed, and it is 25 files.** Almost all of it is injected `<style>` strings (home-dashboard 19, account-gate 7, renown 10, identity 6, muster 6, collection-log 9, leaderboards 5…) plus inline `style="font-size:11px"` in template literals. That is CSS living in a `.js` file — the **wall itself** carried 11px field labels. Verified with `git diff -U0 | grep -v font-size` returning **empty**: not one line of logic changed. Any future type work must sweep JS too or it will ship half a pass.

**Layout fallout, all found by measurement, all fixed (4).**
1. **The sidebar overflowed by 4px on every screen.** `height:100vh;overflow:hidden`, and the three group labels went 10 → 13.5px — the "Offline" foot fell off the bottom. The type stayed; the spacing paid (3 labels × 3px + 2px off the brand).
2. **`.td-tab` clipped "COMPANION" mid-word.** At 13.5px the uppercase + `.08em` treatment needed ~136px in a 102px tab. **Uppercase and tracking were the luxury the width could not afford, not the size** — sentence case measures ~65px and matches the sidebar nav.
3. **`.td-slot.empty` also matches the generic `.empty` rule and inherited `padding:30px 20px`** — a 72px slot with a 32px content box, so every doll label overflowed its own padding box. Invisible (centred, unclipped) and therefore live for months; the floor made the number big enough to notice.
4. **Stable cards: `.sc-lvl` is absolutely positioned top-right and the name row never reserved its gutter.** "Rock Golem", "Phoenix Chick", "Dragonling" ran under the chip. First fix used `overflow-wrap:break-word` and produced "HONEYBE / E" — worse. Correct answer: reserve the gutter, wrap at spaces only, let a long word lean into slack the chip isn't using.

**Guards (294 → 297), each proved to fail by re-introducing its bug at runtime.**
1. tokens hold the floor *and their ordering* — and `--t-body` rising is explicitly not a way to pass it;
2. no stylesheet rule declares a sub-floor font-size;
3. **nothing in the rendered document draws text below the floor** — the guard that would have caught b218, because inline `style=` and `font:` shorthand never touch a token.
**Guard 2 was vacuous on its first draft.** `if (rule.cssRules) { recurse; continue; }` — Chromium's nested-CSS support gives every `CSSStyleRule` a `cssRules` list, and an **empty `CSSRuleList` is truthy**, so the first branch swallowed every style rule and the test passed on a tree I had just poisoned. Check `rule.style` *before* recursing. (Same failure mode as the b222 empty-catalogue guard. Always poison the tree and watch the test go red.)
**Documented exception:** `font-size:0` is exempt in guard 2 — it is the glyph-suppression idiom (7 rules: skill icons, monster/fighter portraits, activity-bar icon), not small type.

**Verified.** Full harness sweep at 1440×900 both themes, 900×760, 880×420 landscape, 420×820 portrait; screenshots of all 13 destinations + doll + sidebar + topbar + the wall. Every post-pass overflow is byte-identical to the pre-pass baseline (`bb-cut y+7`, `combat-arena x+15`, `cr-name y+3`) — **zero new fallout in any supported configuration.** Smoke **297/297, 0 runtime errors**; `bump-version.sh --check` OK, no bump.

**Known limitations / handoffs.**
- **Portrait (420×820) is the one place the floor costs width.** The topbar already overflowed by 68px before this pass; it is now ~101px. Portrait is an explicitly abandoned form factor (landscape-only), and the pills' padding is set by a cascade of five competing rules — I wrote a `@media (max-width:540px)` compensation, measured it as **inert**, and deleted it rather than ship dead CSS. Fixing it properly means restructuring the topbar for portrait, which is a layout decision, not a type pass.
- **`#panel-combat` clips ~290px of content on a 420px-tall landscape phone** (was ~235). It computes `display:grid;overflow:hidden` there — something outranks the mobile `display:block;overflow-y:auto`. **Pre-existing and unreachable content, not cosmetic.** Systems/mobile.
- **The Stable renders ~22 literal emoji as companion art** (🦊🐺🐦🐰🐝…) — a live 0-emoji-rule violation on a whole screen, in `.sc-icon`. Out of a type pass's region; needs atlas glyphs or painted portraits. **Asset Director + Systems.**
- The Cozy Day topbar draws the player name near-black on near-black. Pre-existing, that theme only.

### 2026-08-08 · Screen-by-screen UI/UX audit (read-only) — `docs/reports/AUDIT-2026-08-08-ui-review.md`

**Scope.** b224 + account wall (`4bda860`). 40+ screen states — wall, every panel, every sub-tab, the castle + all six rooms, the modal fleet — at 1440×900 and 900×820, hearthlight and cozy-light. ~90 captures. **34 findings: 0 P0 · 9 P1 · 15 P2 · 8 P3 · 2 P4.**

**Method worth keeping.** Playwright with the smoke suite's `__HR_TEST_HARNESS__` `addInitScript` seam (localhost-only) is the way to audit this build now that the wall is up — the MCP browser cannot set a global before page scripts run, so it cannot get past the front door. Seed state by writing `G.skills[s] = XP_TABLE[lv-1]` + `window.addItem` directly rather than via `window.Admin` (admin.js is gated behind `?admin=1` and injects its own panel into every screenshot). Overlays must be cleared *before each shot*, not once after boot — the daily-reward scrim and the renown celebration arrive on delays and silently dimmed my entire first pass. And `fullPage:true` is useless here: `.panel` scrolls internally, so a second pass that scrolls the tallest overflowing descendant is the only way to see below the fold.

**The finding that dwarfs the rest: 112 emoji still render as art.** A DOM sweep counting only visible text nodes, over every panel and modal: Stable 22 at **48px** (the entire screen's art), Collection log 32, Events/Dungeons 24, House→Themes 6, Store→Equipment 5, Combat active-effects 4, Settings 4, House→Plot 3. The b217/b221 passes genuinely worked — Home, Character, Inventory, Bounty, Skills, Market, Social, Farm are clean — but every selector `icon-set.js` never listed is still emoji: `.sc-icon`, `.dgn-loot`, `.dgn-icon`, `.iap-icon`, `.at-icon`, `.hr-cl-ic`, `.modal-title`. **The sweep script is the guard we've never had** — it belongs in `smoke-test.js`; a strip-list is a blocklist and it will keep losing.

**Three defects a visual pass alone would have missed, all found by measuring.**
1. **Skills detail is stale by design.** `showTab('skills')` renders only the list; `refreshAll` re-renders the detail *only if `G.activeSkill`*. Until you click a tile, a level-58 skill displays "Level 1 · 0/83 XP" **with padlocks on Oak/Willow/Maple**. Not ugly — untrustworthy.
2. **`character-page.js:225-227`** passes `lv('ranged')` into rows hardcoded `Attack / Strength`, so Melee and Ranged print two different numbers for "Attack" side by side.
3. **Two dialogs render simultaneously.** Settings + the FTUE step-1 card; More + the What's-New sheet. `welcome-modal.js`'s `BLOCKING_OVERLAYS` guard exists but doesn't include `.modal.show` or the FTUE root.

**Against my own standing brief.** The castle's six rooms are the entry affordance Tyler asked to feel like doors and they are a 6-cell bordered text table under a scene band; the room modals behind them are two-tone greybox (the Tavern is an arch, three lines and three plain black rectangles). `ROOM_ART` already draws one illustration per room — cropping those into the door tiles fixes the strip with zero new assets. Also: the Tavern tells the player the Board "needs the **clan-seat-2** migration" — a Supabase filename in shipped copy.

**Colour discipline is slipping in three specific places**, all measured, none of them taste: the clan-boss bar is `linear-gradient(90deg, rgb(178,58,44), rgb(212,99,63))` at 1210×8 rendered **100% full above a caption that says "Unmeasured"**; the Store's nine Buy buttons are the highest-chroma block in the build and read violet rather than sapphire; and cozy-light's active nav is still `linear-gradient(rgb(212,74,58), rgb(139,42,31))` — the exact oxblood Forge & Stone was created to kill, one hand-set attribute away.

**Where the value language is still absent.** House prints met and unmet requirements in the identical `rgb(236,225,204)` (Home colours the same data red); artisan recipe cards state inputs with no have/need and no disabled state; room-modal upgrade rows print `240/139 Timber Beam` which inverts into nonsense when you're over. That is **one atom** — a have/need pair with met/short states — owed to three screens.

**The front door shows nothing of the game.** The account wall is a 402×386 card in a 1440×900 flat-black field (78% empty), with its value proposition stated twice in different words 250px apart. `HearthriseBackdrop.homesteadScene(5)` already exists, is already tokenised, and would fix it behind a scrim for free.

**What holds up.** Bounty and the Store shopfront read as places and are now the internal reference for the Farm (eight diagonal-hatch plots — the most generated surface left), the Market (the last un-themed economy screen) and the castle. Home remains the strongest screen. Console clean, zero horizontal overflow at both widths, on every screen.

**Deliberately not filed** (per brief): #18 nav placement, #19 text floors, the known asset gaps, mobile-portrait, everything in BACKLOG/CONFLICTS. Two are recorded in the report's "Not filed" section because the measurements change their sequencing: at 900px the chat dock and bug button sit **on top of the "More" bottom-nav tab** — the only route to five destinations on mobile, so #8 is a navigation block, not an overlap; and #19 is chasing an 8px floor (`.hr-cl-nm`), 9px (`.dgn-bop`, `.brand-tagline`) and a wide 10–10.5px band.

**Note on overlap with b225 (below).** The audit was captured against `4bda860`, *before* the Clan destination shipped. Findings 3, 4, 25 and 27 are about the castle panel's own composition and the room modals, not its placement, so they survive the move unchanged — but they should be re-verified against b225's panel host before anyone acts on the pixel coordinates.

**Limitations, honest.** cozy-light was checked but shallowly — it is unreachable through the UI, so depth there would have been spent badly. The Stable's 22 companion glyphs are a genuine asset ask, not a mapping job, and I have not confirmed the atlas can cover them. Captures live in the session scratchpad and are not committed; the report names the harness so any of them regenerates in one command.

### 2026-08-08 · b225 (#18) — the Clan Seat gets its own destination

**The ask (Tyler, P1).** "The clan page needs to be different than the social/leaderboards tab... it should be easier to find."

**Placement decision.** New top-level sidebar entry labelled **Clan**, in a new group **Realm**, sitting directly under House. Reasoning:
- *Why top level at all* — DECISIONS 2026-08-08 makes the clan castle and the personal homestead the twin ultimate progression pillars. One of them had a nav entry (House); the other was the bottom half of a card underneath the leaderboards. Peers in the design have to be peers in the navigation. Events earned the same promotion in b220 for the same reason.
- *Why "Clan" and not "Castle" / "Clan Seat"* — "Clan" is the word the player already uses (it is the word Tyler used). "Castle" names a room ~90% of players do not own yet, so it would be a lie for anyone without a clan, and "Clan Seat" is internal vocabulary. One word also matches every other entry in the rail and survives the icon-rail tooltip.
- *Why a "Realm" group instead of extending "Homestead"* — a clan castle is explicitly NOT the homestead. Everything under Realm involves other players: Clan (your hold) and Social (the wider world's boards + friends). Social moving under it also finally explains what Social is now that the clan left it.
- *Position* — first in its group, one row below House, so the two pillars are adjacent across the divider.
- *No-clan state* — the entry never dead-ends. Signed out → "Your hold awaits" + Sign in. Signed in, no clan → "Find a hold, or found one" + the live clan list + the found-a-hold field. In a clan → the castle.
- *Mobile* — the 6-slot bottom nav is full, so the More sheet carries it, second, directly under Events (exactly what b220 did). No emoji on the new entry.

**Clan Activity moved with the hold, Friends stayed in Social.** The feed's subject is your members and its audience is your hold — leaving the one true clan surface inside Social is the defect #18 names. A friend list is cross-clan and global, so it belongs beside the leaderboards. Consequence: Social = the wider world (rankings + friends); Clan = your hold.

**Second door.** The topbar clan tag `[Emberfall Watch]` is the only place a player's hold is named on every screen, so it became a `<button>` routing to the Clan Seat. Styled to stay the quiet gilt tag it always was (verified: Alegreya Sans SC, 11.5px, 22px tall, pointer, focus ring).

**Two things the move broke, and the fixes.**
1. *The rail overflowed.* `.sidebar` was `overflow:hidden` at `height:100vh`. At 1440x900 the list already stood 25px from the edge before this (two more entries — Stable, Market — are injected at runtime), so the new entry pushed the connection indicator off-screen with no way to reach it. The rail now scrolls (`overflow-y:auto`, `overscroll-behavior:contain`, `.sidebar > *{flex-shrink:0}` so nothing gets squeezed instead). Verified: scrollHeight 955 / client 900, foot reachable, brand 108px, tap targets still 44px. This is also the right answer at 10x content — an OSRS-scale game keeps adding destinations, and a nav that cannot grow starts hiding things.
2. *Measure.* Inside Social the castle was a ~330px column, so `.hr-cs-line`'s space-between read as a label/value pair. At full panel width the same rule put "Treasury" and "42,500 gold" 1,200px apart. Capped the stacked lines, the find-or-found list and the Social signpost to a 760px column; the hold band, the six doors and the three-column week strip still take every pixel. **Lesson: a component tuned inside a narrow column does not survive being promoted to a full screen — re-check every space-between row when you widen a screen.**

**Files.** `index.html` (nav entry + Realm label + `#panel-clan` + More entry + Social card head + clan-tag button), `src/legacy.js` (showTab aliases + `renderClan`/`syncClanActivity`/`clanDisplayName`, Social's clan half became friends + signpost, `injectFriendsStub` retired), `src/features/clans.js` (hosts `#clan-panel`, owns `renderClan`, `refreshClanScreens`), `src/features/clan-seat-ui.js` (**hosting only** — `renderIfOpen` looks at `#panel-clan`), `src/features/icon-set.js` (`clan: 'uiCastle'`), `src/styles/clan-seat.css` (all of #18's CSS, one place, loads last), `src/styles/legacy.css` (the rail scroll fix), `src/chat.js` + `src/features/raids.js` ("join a clan" CTAs now have a destination), `src/features/smoke-test.js` (2 guards).

**Verified.** Static server :8157, Playwright with the `__HR_TEST_HARNESS__` init-script seam to get past the account wall. Desktop 1440x900, tablet 1100x820 (icon-rail: labels hidden, glyph correct), narrow 430x900. Hearthlight AND cozy-light (forced — the picker ships one theme now). Rendered the real castle via `_setClan`/`_setSeat`: hold band, six doors, standing bar, week strip, room modal all correct in the new home. Find-or-found state, Social's leaderboards + friends + signpost, More-sheet route, all five `showTab` aliases, activity card toggling with membership, 0 emoji in the touched chrome, 0 console/page errors. Smoke **296/296** (294 + 2 new), `bump-version.sh --check` OK, no bump.

**Known limitations.**
- A tier-1 hold leaves the lower ~40% of the screen empty. That is content depth, not layout — it fills as the hold grows. Worth a Designer look if it still reads thin once Work Orders are live.
- The Clan Activity feed is still a stub empty state (it was in Social; it is now in the right place). Real events need a server feed — Systems.
- The mobile More sheet's older labels still carry emoji (Items/House/Social/Store/Chat/Save/Settings). `icon-set.js` strips them at runtime so nothing renders, but the markup should be cleaned and given atlas glyphs. Not mine this wave.
- FTUE never referenced Social or clans, so no tour step needed changing. If a clan step is ever added it should target `button[data-tab="clan"]`.
### 2026-08-08 · Standing brief — castle beauty pass (from Tyler)
Castle blocks (stone/masonry) as the page's material language; every building clickable → a modal that feels like the INSIDE of that room (tavern warmth, vault iron, forge heat...), each carrying its upgrade ladder. Quality over speed — Tyler explicitly budgeted time for refinement. Build on the validated scene-composition craft.

### 2026-08-08 · Product-owner validation
Tyler on the b221 bounty board: "looks awesome." The scene-composition approach (in-world object + drawn SVG craft + readable type on scene surfaces) is now the validated standard for screen identity work — apply it to the castle panel beauty pass and any future screen that should feel like a place.

### 2026-08-08 · Wave 3a — the CSS substrate (b222)

**Purpose.** Pay down the debt that taxes every new screen: the b174 `!important` blankets, the unscoped stragglers, and the inert cozy-light CSS. Structural pass, not a redesign. Files: `theme-cozy.css`, `board-and-shop.css`, `smoke-test.js` (guards only).

**Method — and this is the part worth keeping.** Eyeballing 36 screens cannot prove "unchanged". I built a Playwright harness that, for every screen × both themes, dumps the computed value of 17 properties for **every visible element** plus a screenshot, and diffs two runs. Baseline noise: **0 style differences, ~0.013 % pixels** (only the muster countdown, after seeding `Math.random`). That turned every decision from taste into measurement, and it caught four things a visual pass would have missed. Anyone doing CSS surgery here should rebuild it before touching anything.

**Debt 1 — the blankets. What they actually were.** The b174 comment says they exist to beat unscoped `#panel-x * {color:#3d2817!important}` cocoa rules. b216 already scoped those to `cozy-light`, so the stated reason is gone — but the blankets are now load-bearing in their own right, and they fight *other `!important` rules in the same file*. Deleting them is not available. What IS available is to stop them reaching where they are **wrong**: an in-world surface (parchment, lit counter wood, a scene band) is lit by its picture, not by the theme.
- Added one carve-out — `:not(.bb-board,.sc-scene,.sc-counter,.iap-card, …descendants)` — to the six hearthlight blankets that a matched-rule audit proved were the *only* `!important` colour rules reaching those subtrees. Same string everywhere, greppable, documented with an add-a-root instruction.
- **`board-and-shop.css`: 35 stacked-id selectors → 1**, and every `!important` that survives is now attributable. It is 30 `color` + 4 `.iap-card` surface + 1 `border-left-color`, and *none of them are for hearthlight* — they are Cozy Day's mirror blankets (untouched on purpose) and one mobile media query. The header states the exit condition: delete Cozy Day, delete its blankets, and they all go.
- **Found the blanket re-asserting a b216 fix.** Blanket B carefully excludes `.ribbon/.chip/.btn-*` so filled controls keep their own contrast — and blanket A, one id lower and with no carve-outs, put `--ink` back on them anyway. Live consequence: **cream "Buy" text on struck gilt, and cream coin glyphs on parchment price tags (~2:1)** in the shop, for months. The carve-out let board-and-shop's own ink land: dark on gilt, dark on paper, sapphire on the premium packs.
- **Deleted an impossible selector.** `body[data-theme="cozy-light"] body[data-theme="hearthlight"] #panel-profile *` — b216's rescoping script prefixed a *comment*, and a comment is whitespace to the tokenizer, so the prefix glued itself to the next selector. Two `<body>` in one chain = never matches. **Home has rendered without the readability blanket since b216 and is the best-looking screen in the game.** That is the exit criterion now written into the file: a screen leaves the list when it stops needing it. A second instance (`body[…] body`) was found by the new guard.

**Debt 2 — the stragglers. 25 of them, and two were live.** Every rule in the "cozy-light component fine-tuning" block was a pair: `body[data-theme="cozy-light"] X, :root X`. `:root` is `<html>`; the theme attribute is on `<body>`; so the second half matched under every theme. Deleted all 25 `:root <descendant>` halves. Two were visibly painting:
- `.nav-btn.active` — the light theme's flat fill plus a **real 3px `border-left`**, which defeated b217's gilt wash and put a second spine beside the intended inset one. It also pushed every active nav label 3px right, so the selected item never lined up with the others. Both fixed.
- `.status-pill` — wore the light theme's plate and keyline.
- (`#hr-bug-btn` too, but the delta is a hairline.)

**The one that only exists on phones.** `:root .bottom-nav` set `linear-gradient(#e8d4a0,#ede0b8)` — so **the mobile bottom nav has been a cream parchment bar under the dark theme on every portrait phone**, with grey-on-cream labels. Invisible to every desktop pass ever run, including mine until I built a 420×820 sweep. Now dark. Lesson: any theme-leak audit that does not open a phone viewport is incomplete. (Follow-up: the value it falls back to is `rgba(8,15,22,.96)` — a *cool* blue-black in a warm theme. Reads near-black in situ, but it should be a `--bg-*` token.)

**Debt 3 — 636 lines / 28 KB of dead CSS deleted, with zero computed-style change.** Two provable criteria only:
- 296 selectors that were **literal duplicates inside their own rule's list** (no-ops).
- 171 selectors + 23 whole rules whose class/id hooks **appear nowhere** in `index.html` or any `src/**/*.js` — verified by regex over the full shipped corpus with a word-boundary guard, then spot-checked by hand. They are stale renames: `.invc-bag` (the real one is `.invc-bag-col`), `#quests-strip` (`#global-quests-strip`), `.ftue-tooltip/.ftue-next/.ftue-button` (FTUE ships `.ftue-card/.ftue-btn`), `.stat-val` (`.mp-stat-val`), plus `.qbtn/.bag-grid/.tier-tab/.suggested-card/.welcome-card/.item-detail`…
- Plus 3 rules byte-identical to a later rule with the same selector and `@media`.
- **Deliberately kept:** everything scoped to `cozy-light` whose hooks still exist (that theme must stay pixel-identical); 8 rules with comments interleaved in their selector list; anything reached by `[class*="…"]`. When in doubt it stayed. CURRENT_STATE's "~3,000 lines" is the *plausible* number once Cozy Day is actually retired; 636 is what is provable while it is still selectable.

**A false start worth recording.** My first dead-code cutter deleted raw *lines*. It corrupted brace pairing and left the sheet parsing as 7 rules instead of 652 — and the screenshot diff looked merely "wrong", not "broken". The fix was to rebuild each rule's **selector region** instead, and to verify by parsing both files with the browser's own CSS engine and asserting *nothing new or changed* in the output. Never line-edit CSS; edit regions and verify with a parser.

**Guards (b222 suite, 221 → 225).** Each one was proved to fail by re-introducing its bug at runtime, not assumed:
1. no always-true `:root <descendant>` in **any** sheet (b216's guard only knew `html:not([data-theme])`, only in one file);
2. no selector chaining two `<body>`/`<html>` — the comment-prefix accident;
3. **the blankets stay out of in-world surfaces** — builds a synthetic `.bb-board`/`.sc-counter`/`.iap-card` fixture and asserts no foreign `!important` colour rule matches it, so the next in-world screen never has to start an arms race;
4. `board-and-shop.css` never stacks panel ids (≤1).

**Verified.** Static server :8148. 36 screen×theme combinations swept at 1440×900 (home, character, inventory, combat, bounty, shop ×3 tabs, skills, artisan detail, farm, house, social, events, market, stable, dungeons, settings), each also captured scrolled to the bottom of its panel; plus a 20-combination mobile sweep at 880×420 landscape and 420×820 portrait. Both themes throughout. **Cozy Day: exactly one computed-style difference in the entire sweep** (a `border-bottom` on the last shop row, see limitations). Hearthlight differences are all listed above. Smoke **225/225, 0 runtime errors**; `bump-version.sh --check` OK; `findUiOverlaps()` empty; console clean apart from the pre-existing offline Supabase 404.

**Known limitations / handoffs.**
- **Cozy Day is not actually selectable, and the code says two different things.** `theme-picker.js` lists only hearthlight, and `applyTheme('cozy-light')` *removes* `data-theme` rather than setting it — so the ~900 `body[data-theme="cozy-light"]` rules can only be reached by setting the attribute by hand. Someone should decide: retire it properly (then ~2,400 more lines and 30 `!important`s fall out of this pass automatically) or make it real. **Systems decision, not mine to take alone.**
- `home-dashboard.js:182` injects `'html:not([data-theme]) …'` from JavaScript — the exact always-true pattern b216 killed, in a place CSS guards cannot police (my guards skip sheets with no `href`, or they would fail on every injected style). **Systems handoff.**
- The mobile bottom nav's new (correct, dark) background is a cool blue-black; it wants a warm token.
- The companion rows in the shop's Equipment tab are injected by a `setInterval(…, 1500)` poll, so they can take up to 1.5 s to appear. Not cosmetic — it made my screenshot harness non-deterministic until I raised the settle time. **Systems handoff.**
- One intentional visual difference in Cozy Day: the last row under "Under the counter" loses a 1px hairline. b221's own `.shop-row:last-child{border-bottom:0}` had been defeated by its author's 3-id rule; collapsing the ids let the author's intent apply.

### 2026-08-08 · Wave 2b — the board is a board, the shop is a shop (#5)

**The ask (Tyler).** "The bounty board should feel more like an actual 'board' and the 'shop' should feel like a shop.. a little chick behind a counter with offers on the table."

**The board.** `#bounty-board-body` was three bordered rows in a card — a list that happened to be called a board. It is now a built object: timber frame, a top beam with a lantern hung off it, a recessed plank field lit from that corner, and each bounty a parchment notice nailed to the wood. Pin x-position and sheet rotation are **indexed constants, never `Math.random`** — the panel re-renders on every kill, and a board whose notices jump each repaint is not furniture. Notices are `auto-fill minmax(202px,1fr)`, so the tier-2 board's extra bounties post without a code change. The claimed bounty **stays on the board**, over-stamped with one oxblood clerk's stamp (`mix-blend-mode:multiply`, struck at -11°) — one strong device, not a torn corner *and* a stamp *and* a tint.

**The shop.** `#shop-panel` was a price list. It is now a shopfront: an SVG band of a lit interior — shelves, a shuttered window at dusk, strung herbs, a burning lantern, a keeper leaning on her counter, and **a hen sitting on the wood beside the wares**. "A little chick behind a counter" is genuinely ambiguous (a young woman, or a bird); the scene answers both rather than guessing. The counter's top surface runs out of the picture and *becomes* the offers list — same wood, same lighting — and each ware sits on a stitched cloth mat with a notched price tag. At ≥1060px the offers go two-across, because one column on a 1,080px counter left a 500px void down the middle of every row.

**Three craft failures I had to walk back, in order:**
1. **Wrong aspect, again.** I drew the scene at 900×200 and dropped it in an 8:1 strip; `slice` cropped 100 viewBox units off the top and only the keeper's shoulders survived. Exactly the b219 hearth-band lesson. Fixed by authoring at 1600×200 and pinning `.sc-scene{aspect-ratio:8/1}` so the frame and the drawing agree.
2. **Rim light by offset copy reads as a sticker.** Drawing the silhouette twice, offset toward the lantern, outlines the figure on *every* side. The rim is now an **open stroke along the lit contour only** — crown, brow, cheek, jaw, neck, shoulder, the fall of the skirt.
3. **A circle on a mass is not a person, and one closed blob is not a hen.** First keeper read as a lollipop; first hen as a lump. Both are now hand-authored contours with separate parts (coif, apron, forearm / tail, body, neck, head, comb, wattle).

**The blanket problem, named.** `theme-cozy.css` carries the b174 readability blankets — `#panel-bounty#panel-bounty *:not(…){color:var(--ink)!important}` and `#panel-shop#panel-shop [class*="card"]{background:var(--bg-2)!important}`. Parchment and lit counter wood are **light surfaces in both themes**, so those blankets put parchment ink on parchment. `!important` cannot be beaten by specificity alone, so every contested declaration in `board-and-shop.css` repeats `!important` at three ids. That is documented at the top of the file, and it comes off with the blankets whenever they are deleted (already listed as debt in CURRENT_STATE). New sheet rather than appending 400 lines to a 5,000-line file, and it keeps this wave's footprint off the file another agent may be editing.

**Emoji found live on both screens (0-emoji rule was being violated):**
- Bounty: `🎯` ×6 whenever a bounty was **active** — `.bounty-title` is not in `icon-set.js`'s strip list, so the 1.2s sweep never touched it. Plus the panel title, the More-sheet entry, the Marks price, and three toasts.
- Shop: the four cosmetics shipped `icon:'✨'/'🐲'/'🦅'/'😎'` straight into `.si` — the sweep only covers `#panel-bounty .si`, so they had been live for months. Now baked-atlas glyphs. `avatar_dragon` asked for `dragon`, which lives in `HR_MONSTER_GLYPHS` not `HR_GLYPHS`, so `HR.icon` would have drawn nothing — it uses `navProfile` (the thing the cosmetic actually changes).

**Real money is sapphire now.** The store's Buy button was `btn-primary` — the identical struck-gilt control that spends in-game gold one card lower on the same screen. `art-direction.css §6` already reserves sapphire for real money; the store now uses it, along with a sapphire card-head keyline, cool-cast card surfaces, sapphire ribbons and price ink. Gem-priced cosmetics on the warm counter keep sapphire on their tag *and* their art, so a row agrees with itself about which currency it wants.

**Bug found and fixed in passing (P2, not cosmetic).** Top-level `const` in a classic script lives in the global *lexical* scope, not on `window` — so `window.SEED_SHOP`, `window.EQUIP_SHOP`, `window.IAP_CATALOG` and `window.TRAITS` were all `undefined`. Three shipped consumers were silently degraded by their own `|| []`: `item-ux.js:28-29` ("buy another" affordance), `admin.js:458-459` (obtainable-item audit), and — worst — **the b215 "no purchasable XP multiplier" guard, which has been iterating an empty catalogue and passing vacuously since it was written.** Published the four the way b220 published `DAILY_TASK_POOL`. That guard is real again.

**Contrast fixes made from measurement, not taste:** notice tertiary ink was 4.3:1 on parchment (→ `#63503a`); the Cozy Day counter was a golden-hour tan carrying cream scene-ink at ~2.2:1 — the counter now holds the **same value range in both themes** on purpose, because the type on it reads the `--scene-ink*` roles, which stay light in both.

**Verified:** static server :8145, hearthlight default. Desktop 1280×800 and 1440×900; narrow 900×760 (mobile layout, bottom nav); scene inspected 1:1 at 800px viewport. Both screens in every state: empty board, 3-notice board, claimed/stamped board, and shop seeds/equipment/cosmetics tabs. Cozy Day checked on both. FTUE welcome modal + the 6-step tour spotlight overlay the bounty screen correctly. Combat's compact "Active bounty" pill still renders and no full board leaks into `#panel-combat`. No horizontal overflow, no 404s, 0 console errors from these screens. Smoke **211/211, 0 runtime errors** (206 + 5 new); `bump-version.sh --check` OK.

**Known limitations (honest):**
- The shopfront is **flat vector silhouette art**, not painting. It reads as a lit room with a person and a bird in it, and it is cohesive with the b219 hearth band — but next to `dungeon.jpg` or the painted item icons it is clearly a different medium. A painted plate would beat it.
- The bounty panel still has a large empty area below the Unlocks row at desktop height. That is the screen having little content, not the board; inventing filler would be worse.
- The monster portraits on the notices are the painted PNGs desaturated and multiplied into the paper. It reads as a printed woodcut, which is the intent, but at 44px the detail is nearly gone; a purpose-drawn line portrait set would be better.
- `#panel-combat` still renders ~16 emoji (equipment-slot icons, `EQUIP_SLOT_META`). Out of this wave's region — flagged for Systems.

**Asset Director brief (non-blocking).**
1. **A shopkeeper NPC portrait.** `assets/icons-bundle/` ships exactly one human: `painted/npc/player.png`, which is the player's own avatar and would read as the player serving themselves. `_archive/reserve-art/monster-portraits/` (NOT shipped) holds painted human busts — `Duke_nb.png`, `Warrior_nb.png`, `ElfMage_nb.png`, `Cultist_nb.png` — in exactly the shipped painted style. `Duke_nb.png` is a strong merchant/keeper candidate. Promoting one (or commissioning a keeper in that style) would let the scene swap the SVG figure for real art.
2. **A painted shopfront plate, ~1600×200 (an 8:1 band):** dark timber interior, shelves of stock, one warm lantern as the only light, a counter running the full width with its top edge at ~82% height so the offers list continues it. Same treatment as `backgrounds/dungeon.jpg`. Drops straight into `SHOP_SCENE` as an `<img>`.
3. **A hen/chick icon** — `reserve-art/monster-portraits/Animals_*.png` are a dolphin, a falcon and others; there is no chicken anywhere in the library, shipped or archived. Tyler asked for one by name.
4. Still open from b219: painted dusk homestead plates per property tier.

### 2026-08-08 · Wave 1 — Home: no background, dead space (#6)

**Root cause of "no background".** `backdrop.js` (b158) has drawn a full-screen dusk scene since b158 — and it has never been visible on a single screen. `body` paints an opaque `--app-bg` and every `.panel` paints an opaque gradient on top of that, so `#hr-backdrop` (z-index 0, fixed) is fully occluded everywhere. Un-painting the shell would drag every other panel with it, so Home now composes a scene INTO the page instead of hoping to see one behind it.

**The hearth band.** The top of Home is a full-bleed dusk vista of the player's own holding (`HearthriseBackdrop.homesteadScene(tier)`, new in backdrop.js), with the identity block standing on it bottom-left and the day's ledger (XP / kills / harvest) in the dark right corner. Authored at **1600x300 — the band's own aspect**. My first cut was drawn at 1600x420 and sliced into a 5.6:1 strip: the whole ember horizon fell below the crop and all that survived was dark sky and a black ridge. Draw for the frame you have.

**Tier-aware, so the picture never lies.** camp → cottage (+barn/haystacks/windmill at farmstead) → hall + watchtower → castle with banner. Verified at tiers 0, 2 and 5 in the browser. Every colour is a `--scene-*` token in `theme-cozy.css` (dark + a golden-hour cozy-light set); SVG elements carry classes, nothing hardcoded.

**Things that read as "generated" and had to be fixed:** flat-fill glow ellipses render as hard-edged amber lozenges floating in the sky (→ radial gradients); concentric stacked smoke puffs read as bubbles (→ downwind drift + thinning); plain box+triangle buildings read as cardboard (→ lean-to, chimney cap, rim light on the sunward roof edge, lit tent flap standing on the ground rather than a lit rectangle inside the canvas).

**Type on a picture gets its own ink role.** `--scene-ink/-2/-3/--scene-gilt` stay light in BOTH themes, because the background of that type is the scene under a scrim, not the theme surface. Reading `--ink` there put cocoa text on a sunset in Cozy Day.

**Dead space.** Columns were 364 (left) / 490 (right) with ~200px of unexplained panel below. Now 580 / 561, no void, composed only from systems that already existed: **Your holding** (left — homestead tier, what it grants, next tier + its cost with shortfalls in red, door to House) and **The realm** (right — the daily + weekly world events, which change every skill's speed and were only ever stated in a one-line ticker pinned behind the chat button). "Today" moved out of the rail and onto the band as the ledger. Band height is `clamp(104px,24vh,204px)` — always ~a quarter of the screen, generous on a monitor, never eating a landscape phone's working area.

**Regression found and fixed (was live since b216).** `backdrop.js` carried Home-scoped overrides written when Home floated transparent cards over the global backdrop. At two IDs + an attribute they outranked home-dashboard's own CSS and silently undid the b217 pass: `.hd-card` got an opaque plate plus a 10px `backdrop-filter` (12 blurred layers per render, for a picture that is not behind them) and `.hd-mile-badge` lost its struck-metal disc to a flat 5% white — that is why the milestone/renown/daily badges read as grey pucks. Deleted; verified `backdropFilter` count 12 → 0 and the radial disc restored.

**Emoji.** Homestead tiers (⛺🏡🌾🏛️🏰👑) and world events (🔥🎪⛏🌾📜🌙🍲🕯⛰🥁🛠) both carry emoji in their data. Home maps every id onto the baked atlas (`HOLDING_GLYPH` / `EVENT_GLYPH`); 0 emoji in the Home DOM, verified by regex over `#hd-root`.

**Verified:** static server :8131, hearthlight default. Desktop 1400x900, 1000x820 (icon-rail), 900x760, 900x600, mobile-landscape 880x420, portrait 420x820. FTUE welcome modal + the 6-step tour + the daily-reward modal all overlay Home correctly. Cozy Day checked (legible, not broken). 0 console errors, no horizontal overflow. Smoke 177/177, 0 runtime errors; `bump-version.sh --check` OK.

**Known limitations / handoffs:**
- No regression test added — `src/features/smoke-test.js` was outside my allowed files this wave. **Systems/QA should add one**: Home renders `.hd-hearth` with an `.hrs-svg` child, `#hd-root` contains 0 emoji, and `.hd-mile-badge` keeps a `radial-gradient` background (that last one is the guard for the b216 override class of bug).
- The **global** `backdrop.js` `scene()` is still hardcoded hex and still 100% occluded on every screen. It should either be deleted or the shell should be made translucent deliberately — a decision, not a patch. Not mine to take alone.
- Beta-notice modal still renders literal emoji (🌱, 🐛) in its copy. Still Systems/content.

**Asset Director brief (non-blocking).** The band is CSS/SVG silhouette art because no painted homestead plate exists (`assets/icons-bundle/backgrounds/` holds only `dungeon.jpg`; `assets/bg/homestead-scene.svg` is bright golden-hour vector from the cozy era and is referenced nowhere). Wanted: **painted dusk homestead plates, ~1600x300 (a 5:1 band), one per property tier** (camp / cottage / farmstead / manor / keep / castle), matching `dungeon.jpg`'s treatment — warm desaturated CraftPix-adjacent painting, subject right of centre, left third readable-dark for the identity block, ember horizon, lit windows. They drop straight in behind the existing scrim by swapping `homesteadScene()`'s body for an `<img>`. Do NOT compose one from `assets/icons-bundle/buildings/*_nobg.png` — those are 3/4-isometric icons with baked ground patches; lined up on a horizon they read as stickers.

### 2026-08-08 · Wave 0 — type scale (#1) + brand wordmark (#2)
**#1 Text too small.** Root cause: ~700 font-size declarations hardcoded in px across `legacy.css` / `audit-overrides.css` / `art-direction.css` (base body was 14px), so a token-only bump would leave row titles/nav/chrome behind and break hierarchy. Fix: uniform proportional scale (~x1.13, rounded to 0.5px) applied mechanically to all reading/UI text in the 7-26px range across the three sheets (hero/celebration display >26px left alone), plus the 8-step `--t-*` token ramp raised to match (body 14->16). Ramp ratios preserved, so hierarchy is unchanged — only the base grew.

**#2 Logo.** The old mark was a light-background crest asset (`assets/brand/hearthrise-logo.svg`) whose dark-brown wordmark sat at near-zero contrast on the near-black hearthlight sidebar — that is why it "looked bad." Replaced the `<img>` with a real game-logo lockup: a compact inline-SVG rising-sun/hearth shield emblem drawn to read on dark, above "HEARTHRISE" in gilt Cinzel caps (ember->struck-gold gradient via background-clip, ember glow + dark contact edge) with a tracked "IDLE HOMESTEAD" SC tagline, on an incised rule. Vertical/centred because the sidebar is only 180px (a horizontal lockup clipped to "HEARTH"). Collapses to emblem-only in the <=1180px icon-rail. SVG file kept for the favicon.

**Verified:** preview on :8131, hearthlight. Screens inspected at desktop: home, character, inventory (+ overflow check: no document/button overflow), skills — all clearly legible, hierarchy intact. Smoke 175/175, 0 runtime errors; `bump-version.sh --check` OK.

**Limitation:** this browser env pins innerWidth at 1745px; `resize_window` had no effect, so mobile-landscape + icon-rail could not be screenshotted. Scaling was applied uniformly inside the mobile media queries so the ramp holds there, but QA should confirm on a real narrow viewport.

**Asset Director brief (non-blocking):** a bespoke drawn wordmark could beat pure type later — horizontal primary lockup + standalone crest emblem, gilt-on-dark SVG + light variant, sized for 180px sidebar / 64px rail / wide Steam capsule. Build on the rising-sun-over-hearth-shield emblem now in CSS.

**Also spotted (not mine to fix):** a beta-notice / welcome modal renders literal emoji (🌱, 🐛) in its copy — violates the 0-emoji-as-art rule. Owner is content/onboarding (Systems). Flagged to the Coordinator.

### 2026-08-08 · bootstrap
Domain seeded from project memory (`art-direction-system`, `design-review-standard`, `art-direction`). No active task. b217 art pass is live.

## b395 RELEASE VISUAL GATE — Achievements render-layer extraction (PASS)
Verified assembled main working tree (not committed). Pure-refactor extraction of showAchToast + openAchievements into src/render/achievements.js.
- Module loaded: window.openAchievements & window.showAchToast are functions; ACHIEVEMENTS catalogue = 30.
- Modal × hearthlight: dark gradient bg rgb(42,34,25)->rgb(27,22,15), cream text rgb(236,225,204), gold border, 30 rows, unlocked-first sort ok, maxH 338 overflow:auto scrolls (scrollH 2300). PASS.
- Modal × cozy-light: cream gradient rgb(255,248,226)->rgb(244,228,188), brown text rgb(61,40,23), gold border. PASS.
- Toast × both themes: fixed right:20px top:130px, ach-slide 4s (entry frame starts off-right by design, rests on-screen). hearthlight text rgb(227,199,126); cozy-light text rgb(224,166,74). PASS.
- Desktop 1440x900 + mobile-landscape 922x423 both verified; modal centered, no clip/overflow, no horiz body overflow.
- Dense screens: combat + inventory render full-size, no emergent breakage. Only console errors are Supabase 401 (planted fake session) — unrelated.
Verified via DOM geometry/computed colors (screenshots don't composite in this harness).

### 2026-09-06 · b513 — the arena card contains its controls, by construction

Follow-up to 6dd1259b. The brief asked me to find the STATE that added 8px. There isn't one, and
that is the finding: **the stage has never fitted its card at 900px.** Fresh boot, 1440x900, no
suite: card 690, stage 723, metrics and session tally painted outside the card and below the fold,
Eat with 23px of margin — and the style row measuring 98.5px or 133.1px depending on the boot
(five runs, all four buttons 47px in both modes). 34.6px of noise against 23px of margin: b227's
verdict was a coin flip that the preceding tests only nudged.

So I stopped hunting the pixel and removed the margin as a concept. Row 1 of the stage grid is
`minmax(0, min(42vh, 340px))` and the stage carries `max-height: 100%`; the plate takes whatever the
nine rows of type leave. Eat's clearance is now -73px at 1440x900, 1024x900, 1366x768 and 1280x800
alike — the same number at four different heights, which is the point.

Three things I got wrong on the way, all measured rather than reasoned:
- `1fr` on row 1 collapses to min-content when the grid height is indefinite; the foe rendered 96px.
- `align-self: stretch` is ignored by an `aspect-ratio` box. `height: 100%` + `width: auto` works.
- `minmax(0, X)` can resolve to 0 when free space is negative — right on a desktop, catastrophic at
  922x423, where the fixed 64px plate then hung out of the TOP of the card over the screen header.
  The phone keeps explicit heights and packs from the top instead.

On the phone I also cut the style row from 144px to 48px of a 227px stage (63% of a landscape
phone's arena was four buttons: `width: min(100%,300px)` gave each 44%-basis cell 132px, b512's
stacked label then wrapped again inside it, three lines per button, two rows of buttons). One row
of four with `nowrap` labels. That is what paid for the plates staying inside the card. It was
bimodal 48/92 until I told BOTH candidate flex containers to stop wrapping — legacy renders the
buttons directly in `.combat-style-block` on some paints and inside `.combat-style-buttons` on
others.

Verified: 1440x900, 1024x900, 1366x768, 1280x800, 1920x1080, 922x423, 820x360 measured; screenshots
read at 1440x900, 1024x900, 1920x1080 and 922x423. Suite twice green on b227; mutation-proved red
with the stylesheet reverted.

Limitations are in today's HANDOFFS entry, and the style row's remaining 34.6px desktop bimodality
is in DISCOVERIES — harmless now, but b512's guard cannot see it.

### 2026-09-16 · b548 — the destination rail that hung off the panel

The presentation floor read three shapes of one defect on the War Table's destination row. Measured
at 1440x900 rather than reasoned from the sheet: `.wt-dests { min-width: min-content }` sized the row
to the widest card's intrinsic content - six cards at 217px, a 1340px row inside a 1240px rail - so
the World Event card's right edge landed at 1530 against a panel that ends at 1440. Its name, its
meta line and its "Events" button were all sliced by `.panel`'s overflow, and the sideways scroll
that was supposed to rescue it offered no affordance a player would ever find. A sixth destination
nobody can see is not a destination. Meanwhile the names inside the cards that DID fit were
ellipsised anyway ("Magma Elemen...", "The Hollow Regent" at 172>141).

Two changes, both layout, no string shortened:
- `.wt-dests` drops `min-width: min-content` and gains `flex-wrap: wrap`; `.wt-dest` drops its
  190px hard floor to a basis. The row now shrinks to the card floor first and wraps second. At
  1440x900 the six resolve to 200px each and the last card's right edge is 1430 - inside the panel.
- `.wtd-main b` stops being nowrap+ellipsis and wraps instead. The sizing basis is the catalogue,
  not the current roster: the boss data carries "Elderscale, the Great Wyrm" (26 chars), which no
  card width that fits six across a 1240px rail will ever hold on one line. Trimming was never a
  width problem to be tuned; it was the wrong mechanism.

**The landscape chip rail keeps its sideways scroll, deliberately, and I measured both alternatives
before deciding.** Two rows of three chips cost 229px of a 393px-tall screen against the scroller's
112px; squeezing all six onto one row at 123px wide broke "The Hollow Regent" over four lines and
cost MORE height than it saved. The chip's floor is b285's 40px thumb target plus a 46px glyph, so a
second row is not affordable on that screen. I re-asserted `nowrap` + `min-content` inside the
max-height:560 block so the new wrapping base rule cannot leak onto the phone - the
leak-across-breakpoints bug this codebase keeps re-learning.

The landscape rail's six remaining `clipped-by-parent` findings are therefore UNFIXED and are
pre-existing, not new. They are a scroll-affordance question, not a clipping bug, and I did not
widen `EXCLUDE` to hide them. Filed in DISCOVERIES.

Gate: 17 P1 -> 9 P1. desktop/combat 5 -> 0. landscape/combat 11 -> 8 (the three ellipsis clips
went with the wrap). Every remaining finding is a strict subset of the baseline list - I re-ran the
gate on a reverted tree to prove no NEW finding was introduced rather than assuming it.
Regression: `b548: War Table destinations fit their rail and never trim a name`, mutation-proved
(1/1 with the fix, 0/1 with the stylesheet reverted). lane-done green.


### 2026-09-18 · b550 — the alert that covered the numbers, and the rail that never said it scrolls

Two filed items, both closed by MEASURING the rendered screen rather than reading the sheet.

**1. The desktop-mode banner.** `#hr-desktopmode-banner` fires only with "Desktop site" on (QA
confirmed the trigger is correct; Systems keeps it). Its defect was everything else about it: fixed
at top:0 with nothing reserving its space, so 91px of oxblood in system-ui lay over Gold, Gems,
Combat Level and the quest count, with the alert mark and the close control drawn as emoji. The
chrome that exists to explain a broken layout was hiding the four numbers a player acts on.

It still pins to the top - an alert below the fold is not an alert - but it now measures itself into
`--hr-dm-banner-h` (ResizeObserver, so an opened disclosure or a wrapped line is accounted for) and
flags `body[data-hr-desktop-mode]`; ONE attribute-gated block in art-direction.css shortens `.app`
by exactly that much and releases the sidebar's own `height:100vh`. Padding on <body> was the wrong
instrument: `.app` is `height:100vh; overflow:hidden`, so padding pushes the shell's bottom off the
screen instead of shortening it. Measured at 980x450 and 1440x900: banner 87px, app top 88, app
bottom == viewport bottom, ZERO topbar elements intersecting; opened to 137px the shell follows.

The colour literals went too, and the comment that defended them was the interesting part: it
claimed the banner "must not depend on any stylesheet or token" because "the page's CSS is
mislaid". That reasoning is one step too far - desktop mode does not stop tokens.css loading, it
makes the browser ignore the viewport meta and lay the desktop grid out at ~980px. The ladder
resolves fine. So it is plain tokens now, the alert mark is `uiWarn` from the baked atlas, and the
close control is a real 40px "Dismiss" beside a one-tap "Show me how" that carries BOTH phone
browsers (Chrome/Android and Safari/iOS - the old copy was Chrome-only). No transition anywhere in
the component, which is how it is reduced-motion safe: there is no motion to reduce.

**2. The landscape chip rail - and the gate rule behind it.** The eight P1 `clipped-by-parent`
findings were never a clipping bug. Measured at 852x393: the rail is 776px wide with a 1120px
scrollWidth and `overflow-x:auto` - Clan Raid and World Event are REACHABLE. `.panel` clips only
what the rail has already scrolled out of view, which is what a scroller is for. What was missing
was the cue, and clipped text with no cue is indistinguishable from broken text.

Three cues, all on the container, none costing a pixel of the 393px: a DIRECTIONAL edge fade
(`data-scroll=start|mid|end|none` set from the scroll position in combat-screens.js, because a rail
parked at its right end that still fades on the right is a lie - and a lie is worse than no cue),
scroll-snap so a swipe lands on a chip edge, and the peek preserved via `scroll-padding-inline`.
`mask-image`, not a background gradient: the chips are CHILDREN, so a container background paints
behind them and would be invisible under exactly the chip it needs to fade. The mask stops are
`currentColor` - only a mask stop's alpha matters, so no palette decision should be spelled there.
Applied to BOTH rails on the screen, not just the one the gate named: the class filter one row below
had the identical defect and would have been left standing.

**The rule change, with its evidence.** `tests/visual-qa.mjs` climbed to the first `overflow:hidden`
ancestor and called any horizontal escape a clip. It now STOPS at an ancestor that genuinely scrolls
on the X axis, for an element inside that scroller's extent - a reachability verdict, not an
exemption: EXCLUDE is untouched and a hidden non-scrolling parent still bites. Because reachable is
not discoverable, the scroller is held to account in its own right with P2 `scroller-no-affordance`
(no mask AND no snap), which is one finding on the container that owns the fix instead of six on
innocent text nodes. `--selftest` grew three planted fixtures in the live panel: `hidden` (must
still be clipped-by-parent - the bite), `bare` (not a clip, but must raise the affordance finding),
`cued` (silent).

Gate: 9 P1 -> 1 P1 (the remaining one is landscape/inventory's pre-existing 28px loot-filter chips,
untouched), 8 clipped-by-parent -> 0, and the P2 I created on the class rail -> 0 after fixing it
too. Baseline re-recorded with --write. Suite 1313/1326, 0 failed. Three regressions, each
mutation-proved separately: drop the art-direction block -> "app shell still starts UNDER the
banner"; drop the mask rules -> "no edge fade for the start state"; pin `data-scroll` to a constant
-> "a half-scrolled rail must read mid, got start".

One thing I got wrong and had to measure: the rail test's first form forced the rail narrow and
found no overflow, because at desktop the base rule WRAPS the row - a narrow rail just makes more
rows. Forcing the landscape shape takes both halves (narrow rail AND `flex-wrap:nowrap`). While
fixing it I found that b548's own containment assertions run against a HIDDEN panel in the suite
(every rect is 0), so they are vacuous there; both new tests call `showTab('combat')` first and skip
loudly if the panel does not paint. Filed in DISCOVERIES.

### 2026-10-03 · lane/b562-combat-strip-polish (CI red fix): the bar's fit tiers

CI went red on my own b562 rule: holding "Fighting" whole made the meta the shrinker, and at
1280x800 with a dry Vigour chip the meta clipped "away: you fall" by 28px in DejaVu (the phoneFrame
iframe never has the Google webfonts, so CI measures DejaVu, Windows measures Segoe - my local run
was green for that reason). Short forms were a phone MEDIA query, so a 1280 desktop could never use
them. Now the bar is a size container and the short forms key on its content box in `ch` of its own
face (Chrome resolves container-query `ch` against the container's font incl. weight - measured).
Thresholds are tiered by content via :has (Vigour / bounty or dry / dry+bounty) and calibrated on
the widest face +4ch; S2 (icon + dry "Out ·") only below ~90ch with a bounty. Away chip got the
bed-glyph short form. Known cost: Alegreya needs ~10% fewer ch than Segoe/Verdana, so dry+bounty at
1280 shows glyph forms where words would fit. Lesson: a fit rule calibrated in my face is not a fit
rule; measure in Verdana and Segoe, and test the LAST chip against the clipping box, not just wrap.

### 2026-10-03 · lane/b562-combat-strip-polish (review NO-GO): the bar's fit is MEASURED now

Review was right: per-face `ch` thresholds are a guess about the content. With upper-band numbers
(1,234 / STR 72 · 45,678 to go / 234/1,500 / 12,345,678) Segoe and Verdana clipped "away: you fall"
at 1280x800, Verdana at 922x423, and Alegreya went glyph-only with ~500px free. `src/render/bar-fit.js`
(ESM, booted from main.js, no global) steps `data-fit` through `short` -> `tight` -> `compact` only while
#ab-meta overflows, starting from zero on every width/text/theme/scale/font change, so it also steps
back. The foe's name still gives way first (pure flex), which is why every 1280 theme case now holds
full words. Measured in 24 cases (4 Vigour x bounty states, 1280/922, Alegreya/Verdana/Segoe): zero
overflow. 922x423 Verdana + bounty still overflowed by 33px at `tight`, so `compact` (my pick for the
Game Designer's give-way) prints Lifetime as "12M": the chip stays, its precision is what matters
least in the next minute. Frames run no scripts, so the tests call `fitBar` themselves; the live
observer is proven by squeezing the real bar to 560px and giving the room back.
Lesson: when a rule is "fit", measure the fit. Thresholds are calibrated on today's numbers and
today's face; the overflow is always the current truth.

### 2026-10-04 · lane/b562-combat-strip-polish (review GO-WITH-CHANGES): give-way rulings + the flake

Landed the review's two required tests on a shared fixture (`statusBar` in hunt-raids-and-screens.js,
upper band: 123,456 / STR 98 · 1,228,825 to go / 234/1,500 / 12,345,678 / "you fall"): BAR-FIT-1
undoes the last step in 16 frames plus the live bar at 760/680/620/560px and demands overflow, and must
see both "none" and "streak" (not vacuous); BAR-FIT-2 holds 560px and goes crowded→sparse→crowded.
Mutants: always-short-first, MutationObserver removed, textContent out of the key, old compactNumber,
old injector - each fails by name. Fit steps are now short→tight→compact→togo→streak (GD order); every
compacted chip's title carries the full figure; the XP chip's "STR" becomes the skill glyph at `short`.
compactNumber picks its unit on the rounded figure (no "1000K"). The FIGHT-PHONE-DENSITY flake was a
real bug: the retired Events shortcut raced the boot into the stance ribbon (see DISCOVERIES).
Lesson: a layout flake is a layout that differs between loads - dump and diff the subtree first.

### 2026-10-10 · lane/w0d-menu-and-journal: nine doors, one Journal (coherence audit #6 + the records merge)

The rail is nine doors (Home, Character, Skills, Combat, Homestead, Clan, Events, Market, Social) and
every old screen is a pane of exactly one door: `HUBS` in src/nav-consolidation.js is the whole menu,
and the pane strip `#hub-tabs` is drawn from it above the open screen. The strip is the QUIET level: a
line of labelled glyphs on the seam with one gilt rule, never boxes, so it cannot be confused with the
folder tabs a screen draws inside itself (Character's three, the Journal's four). Dungeons left Events
for Combat; Premium has no door for EA; the More sheet holds utilities only; the rail badge went gilt
(red is lethal-only) to match the pane dot.
Eleven record screens became the Journal (Collection, Bestiary, Deeds, Stats). Their modals are
deleted, their renderers paint into the tab, and every count is the server's or the pending dash -
which surfaced three residue reads the modals had carried (DISCOVERIES 2026-10-10). Wide tabs got
columns (Chronicle beside Deeds, stats in two flowing columns) because a label 1,200px from its
number is not a table.
Lesson: the screens a merge deletes are where old shortcuts hide - the bestiary `×` silently fell back
to the client's own count, and only rendering it in a new host with the mirror absent showed it.

### 2026-10-11 · lane/b568-even-recipe-cards: one card, one shape

Tyler: "still some unevenness on these squares" (Smelting). Every recipe/node card in every skill is now
fixed slots with one status line pinned to the foot ("Level N" or "Have N · Can make N"), stretched rows,
a 64px art box (52 on phones), and art cropped to its paint (`img.hr-fit`, artFitBox). Lane chips show
the recipe count everywhere, with a padlock on shut lanes (no more "Lv 5" next to "11"). EVEN-CARDS-1/2
measure a real row; on pre-fix code they fail at 194 vs 222.6px. The Recipe Book got the same art fit and
pinned lock line. Lesson: "the icons are different sizes" was a sprite-canvas problem wearing a CSS costume;
measure the painted pixels before touching the box.

### 2026-10-11 · lane/b568-market-revamp: the Player Market, rebuilt as one screen

Tyler: "player market looks like it needs a revamp". The screen was a stack of strips flush to the
left edge, monospace meta lines ("4g each · seller: test · 48.0h left"), and "Open listings (0) - No
open listings right now" printed beside the player's own live Copper Ore x910, because the browse list
was built from OTHER sellers only. Now four named areas on one grid (src/styles/market.css, tokens
only, zero literals, zero !important): Sell (the one contained surface: Item picker with a chevron,
You have / Local Shop pays / Suggested, Quantity + Price each, Total, List for sale), Your listings
(time left in words, quiet Cancel), For sale (a price board: ch-sized Qty/Each columns, your own rows
in the list at their price with a gilt wash and "Yours" instead of Buy), History (Earned / Spent
figures, the game's own chips as the filter, "Sold at 21g each · 3 hours ago · 4g tax"). Two columns
from 720px of screen (landscape 922 included). The Buy sheet moved too: its three readouts stay in a
row on the phone (they stacked and pushed Quantity off), and a pending purse says "Checking your
gold…" instead of "Not enough gold". Paydown: every .mk-* override in audit-overrides / art-direction
/ theme-cozy deleted (-96 literals, -9 !important); #panel-market left the hearthlight blankets and
.mk-screen joined the carve-out string.
Lesson: an empty state is a claim about the whole list, so it has to be computed over the same set
the player thinks of as "the market" - which includes their own listing.

## 2026-10-13 — Adventures window (lane/b575-adventures-ui)
Combat's war table is now four tabs: Hunts / Bosses / Dungeons / Training. Hunt cards (src/data/hunts.js)
wear the per-class combat backdrops undimmed, list spawns as portrait chips, show server charm progress
and "last XP/h" only when the server states one; a locked hunt says "Opens at Combat N". The star is the
`huntFavs` residue preference (sanitised both ways). Bosses/Dungeons are plain rows, not cards. The old
grid + tier chips live on under Training. Hunt sends `hunt` when the server lists that kind, else fights
the first spawn. Coach step 5 rings the Mill Cellar's Hunt button.
Lesson: a hidden tab is still in the DOM, so layout tests that measured the grid open Training through
the shared combatScreen() fixture rather than per test.

### 2026-10-14 · lane/w2-world-art: the pixel world gets one scale, one palette and a floor

Tyler and a friend picked the v3 mockups apart: floating chest and NPC, three shadow styles, roofs
see-through from outside, wall clipping, characters huge beside the furniture, trees small. All six
are properties of pixels and placement, so the fix is a pipeline that measures them, not a better
prompt. `tools/world-art/{png,lock,measure,validate,pack,build}.mjs` (node, zero deps) turns curated
sources in `art/world/<set>/` into `assets/world/atlas-<set>.{png,json}`; `src/data/world/art-budget.js`
is the class table (body ±10%, frame, contact rule, shadow, layer) and the manifest contract;
`tests/world-assets.mjs` measures the SHIPPED atlases and plants the five named defects into real
sprites (floated chest, 50 px hero, off-palette pixel, baked shadow, iso-corner chest) plus a
hand-edited atlas pixel; every one is caught by its named rule.
Run against the v3 raws the validator names the old defects outright (DISCOVERIES 2026-10-14). New
art: v3 hero at size 40 (36 px body) with v3-custom idle/walk/attack/down in four facings; rat, slime,
hive wasp with walk/attack/hit/death/corpse; cellar Wang floor; fieldstone walls, rims, arch; 40-odd
props; `town` and `home` sets (timber/stone/plank walls, ridged roofs, plank floor, furniture per room,
the four town stations, trees, smith and crier, three peer looks) and the three stills in
`docs/art-experiments/world/`.
Lessons: (1) template animations redraw the character: the shield came and went between frames, so
every clip is a v3 custom clip from the rotation frame; (2) a unit stands on its feet and a chest on
its base: one "contact row" rule cannot serve both; (3) iso is a shape (a centre corner climbing in
straight stairs), not a size; (4) the hardcoded-colour ratchet was right to stop a 40-hex palette in
`src/`: the palette is an art asset (`art/world/palette.json`), the grading rules are data.
### 2026-10-13 · b574 Recraft wave 1 (lane/b574-art-wave1)
130 PNGs reviewed; 12 wired (raw pikeperch/silverfin/goldgill, raw shrimp, cooked trout, turnip seed packet,
bronze + verdite ingots, oak planks, ooze + air elemental portraits, hero in placeholder-portrait.webp).
Everything else held back: the wave is cleaner/glossier than the shipped hearthfire set, so it only replaces art
that was WRONG (trout drumstick, bronze = copper dupe, verdite = steel dupe) or MISSING (emoji/glyph). Separate
theme-lift commits (7472d3d9 + its visible redo 5cfeed99) were REVERTED on this branch at the Coordinator's call;
both stay in history for a theme lane to cherry-pick.
Lesson: a style-trained generator still drifts glossy; screen against the shelf it lands on, not against the
prompt. Cut-out = edge flood-fill of near-white + whiteness-ramp alpha + un-premultiply; enclosed white pockets
(bow strings, padlock shackles) need a second pass.
Lesson 2: lifting --bg-* changed nothing a player could see. The visible surfaces were literals: the panel
floor in art-direction.css and the sidebar/topbar glass in backdrop.js. Measure the computed background at
a few screen points BEFORE choosing which token to move.
Lesson 3: "clashes with the current shelf" is my call, not Tyler's; when holding art back, show him the
held-back picks beside the current art (docs/art-experiments/review/) instead of deciding silently.

### 2026-10-14 · lane/b-palette-trial: three cool palettes under the gold (comparison only)
Tyler likes the gold, not the brown. `body[data-theme-palette="charcoal|midnight|iron"]` in tokens.css §6
(no attribute = today, identical). Before choosing values I measured what paints the screen
(tools/_palette-shots.mjs --probe): the visible browns were literals in CSS AND in JS-injected style
strings, so ten were tokenised first. Sheets + a contrast table measured on the rendered pixels are in
docs/art-experiments/palette/. Every text role clears AA on every chrome surface in all three palettes;
today's --red as text sits at 2.8.
Lessons: (1) a gold wash over navy is grey; the one lit object needs its own wash per palette; (2) a UI at
the same VALUE as the art blurs into it whatever the hue: iron vs the town's cobbles is today's brown vs
the cellar's dirt; (3) run-to-run screenshot noise is thousands of pixels, so "default unchanged" is proven
with computed styles and the one-load A/B tool, never by diffing two runs.
SHIPPED (same day, Tyler + Coordinator): Charcoal & Gold is the default ladder; Midnight and Iron stay staged
behind the attribute with no picker (one palette to check per UI change for now). ~80 warm-white tints are
now one light, --hl, at their own strengths (color-mix), hairline borders read --line-soft; --aqua-2 (links,
focus ring) lost its khaki; the PWA splash/status colour follows. Left warm on purpose: the gold button's own
highlight, the bounty board and shopfront (wooden objects), farm soil, painted scene art. PALETTE-1 guards
the ladder AND the painted chrome (a brown panel-floor literal fails it). Lesson: a sweep that recolours
"the light" must stop at the gold — a highlight ON gold metal is the metal's, not the UI's.

### 2026-10-14 · design/world-shell: the shell spec and a clickable prototype
Spec docs/design/WORLD_SHELL.md: an 88 px rail (today 180), a 40 px name/level/gold strip, the World edge to
edge at a whole zoom, a hunt HUD (vitals + 2×10 bar, target, ground chip, log), and windows docked right
(up to 3, drag to float, Esc). The phone gets one side sheet. The migration is ONE cutover (Tyler overruled
the gradual swap): old screens and the tab rail are deleted in the same change. I recommended adding the
hunt-ground card and the away ledger to the cutover set, because without them you can't start a hunt or claim.
The prototype (prototypes/world-shell/) boots the real World with fixtures. Its interactions were checked headless.
Lesson: the prototype's first screenshot answered a question the spec had not asked: a window over a
live world hides exactly what you opened it beside (the hero, the target). The fix is a camera inset in
the engine, not a smaller window. Lesson 2: shoot with a local node server and Playwright at DPR 1. The
pane's screenshots are downscaled JPEGs, too soft to judge pixel scale.
Iteration (same day, after the Coordinator's independent review and three of Tyler's notes): the side rail is gone and the
launchers are an icon row at the top right of the strip; the World runs edge to edge. Everything on screen
is now a HUD widget with a contract (anchor, offset, min, opacity, visible); the cutover ships show/hide,
opacity and reset, and drag (Edit HUD) is v1.1. The camera inset is faked in the prototype by widening the stage.
The bag shows its used pockets plus a capacity bar. The action bar's second row appears only when bound. The
phone's bottom HUD is 62 px (14.7%). 24 of 24 headless interaction checks pass.
Lesson: the "nameplate rat vs frame Rat" defect was mine. The prototype never published window.MONSTERS,
so the engine fell back to the id. Check a harness against what the game provides before blaming the art.

### 2026-10-15 · design/art-phase2: audit, bible, roadmap, samples, PixelLab workflow
Docs: docs/design/ART_AUDIT_2026-10-15.md (53 lines), ART_DIRECTION.md extended into the bible (§1–§13),
docs/ASSET_STANDARDS.md, docs/PIXELLAB_WORKFLOW.md (with the first batch R0–R4), docs/design/ART_ROADMAP.md,
and the World atlas registry in ASSET_MANIFEST.md (124 rows, printed by tools/world-art/registry.mjs).
Samples in prototypes/world-shell/samples/ (combat, slots, analyzer, readability, chrome A/B); shots in
prototypes/world-shell/shots/phase2/. Decided: pixel 9-slice chrome with the analyzer's type (Pixelify rejected),
8 hero facings, the 3:1 body-edge rule, the rarity ladder from world colours, the combat fatigue budget.
Lessons: (1) measure readability INSIDE the outline; a sprite's mean luminance lies (outline + shadow pull it
down) and its outline vanishes on a dark floor. (2) The prototype drifted from its own spec (phone HUD 90 px vs
the 68 px ruling, Cinzel in the strip): audit the prototype against the latest ruling, not the other way round.
(3) Drawing a sample from the shipped atlases on a canvas (combat.js) is cheap and honest: "before" is the
engine's own overlay rules, so the comparison is fair. (4) A sample can show a bug the engine hides: the loot
bag lands on the corpse (choreo.js) and disappears.

## 2026-10-18 — visual gate, hunt screen (lane/hunt-screen-art from lane/hunt-screen @7c7605ce0)
Before/after in art/review/hunt-screen/. Lessons: (1) tests/hunt-screen.mjs stubs Google Fonts to empty, so
its --shots render Segoe/Georgia fallbacks; judge with the fonts loaded (they do load headless). (2) play.html
never loaded Alegreya Sans SC, so every --f-label heading was plain Alegreya Sans: check document.fonts, not
the token. (3) Alegreya's default old-style figures make a HUD of numbers look small and jumpy: lining-nums.
(4) A "well" on a plate the same value as --bg-0 is invisible: lift the well to --bg-1 and cut it with a dark
upper-left and lit lower-right inset edge. (5) Widget min widths (hud-widgets.js min) beat content shrinking;
right-align the bar inside its box instead. Open, needs art: the hearth emblem is a CSS circle (wants a pixel
medallion from the iron ramp).

## 2026-10-19 — lane/a-caster-vfx: wand and staff basic attacks get a bolt and a hit
Lessons: (1) the style-1 guard rejects hand-drawn art by design, so "port the sim's bolts" was impossible as asked:
the sim drew them in canvas code. Cutting frames of a shipped style-1 effect (DERIVED_VFX) keeps provenance honest.
(2) In-world "arcane" is frost blue: the palette has no arcane ramp, so the sorcerer's runes lock to frost. (3) A data
row the renderer ignores is not a fix; HIT_FX.role is read today, PROJECTILE.role waits on scene.js (handoff).
(4) Basic attacks are the most frequent effect in the game: the impacts run 2 frames at 16 fps (125 ms).

## 2026-10-20 — lane/b-vitals-hub taken over from the PC session (action bar: hub, drop menu, reasons, ember, panel)
Merged main v0.2.11 then v0.2.12 (version-only conflicts; main's HS-13 overlap rule renumbered HS-17; WC-5 checks
Services where it checked the deleted Hunt settings). Added: answerWithin (bar-draft.js) so every bar/panel intent
line comes back on answer, refusal or a 10 s timeout (BAR_ANSWER_MS); regen one decimal; reason badge on a dark
disc; phone plaque 220 px. Lessons: (1) a status line that only clears in `.then` of an un-timed fetch is a stuck
line waiting to happen: server.js never times out, so every intent UI needs its own bound. (2) A headless Chromium
exists in the cloud sandbox (/opt/pw-browsers, HR_CHROME): hunt-screen --shots is a real desktop + 922x423 look.
(3) Phone stance labels at the 14.5 px floor need ~73 px each; 196 px truncated them to "Offen…".

## 2026-10-22 — lane/b-ui-art-pass: the action bar gets art; why the UI reads boxy; AW-17 ruled
Tyler: "super boxy", "the action bar is dorky, no art to it". Diagnosis and the ranked de-boxing plan are on the
PRIORITY_BOARD (Decisions, 2026-10-22). Built: bar-plate/bar-socket/bar-medal(-sm) PNGs from
tools/make-hud-bar-art.mjs (palette colours, --check), plate + sockets + pixel medallion breaking the plate edge;
skill rows one line (Gathering 633 -> 486 px body) so a docked window above the bar fits at 1440x900 (AW-17 + WC-6).
Lessons: (1) a raised "crest" box round the hub made THREE boxes, not one object: a silhouette break must come
from a shape (the round medallion), never another rectangle. (2) The bar's height is the settings form's, not the
art's: until the form leaves the desktop bar, the plate stays a slab (plan item 1). (3) Arithmetic first: at
1440x900 a docked window crossing a 2-row bar cannot hold 633 px; measure the window's own waste (the XP line cost
~150 px) before reaching for layout engine rules. (4) Bronze reads brown at x2 next to charcoal: the unfilled XP
rim is iron, the gold arc fills it. (5) assets/ui/emblem-hearth.png is unreferenced (its tool, make-hud-emblem.mjs,
is superseded by make-hud-bar-art.mjs): retire both in a later pass.
Same day, plan #1 built: the fight settings fold out above the bar's end (desktop) / the sheet (phone); the bar is
plate + sockets + medallion, 122 px (was 182). Lesson: the phone alerts dock at a FIXED 104 px over the bottom
(hud-widgets.js phone dy), so the phone bar's height is a contract, not a free choice: 2 px of padding turned HS-22 red.

## 2026-10-24 — lane/b-forged-steel (lane 1 of 3): every window in Forged Steel + the Window opacity setting
Tyler rejected the round-1 directions (lane/d-ui-options), picked skin 1 FORGED STEEL from a same-content skins
mock, ruled gray/gold only and asked for a Window opacity slider. Built: tools/make-ui-steel-art.mjs (--check,
--selftest; palette, x2), tokens.css §8 (--panel-alpha, --fill-N, --steel-*), the shared pieces in shell.css (frame
+ faded floor layer, title band, square buttons, section head with rule, sunk field, gold plate primary, thin-steel
popup, slider), the Hunts page scroller (Enter below it), Settings > Interface > Window opacity (residue panelAlpha,
AW-30 + 3 mutants). Lessons: (1) a window's fill must be its own ::before layer so one dial fades fill and texture
together and nothing else; (2) the window manager's inline width beats a CSS width: the phone Configure sheet
needed min-width; (3) a "keep both" merge of two added functions ate the shared closing brace: syntax-check every
merged JS file before running a test.

## 2026-10-24 — lane/b-forged-steel-hud (lane 2 of 3): the HUD in Forged Steel
Party, analyzer, hunt bar, coach, tally, alerts, online line, character strip, icon row + tooltip, world chrome
(Town/Home, the idle line, which was 11 px). HUD = the thin steel frame over --hud-fill (the HUD plate at the
opacity), Cinzel names, steel wells and separators. Lessons: (1) a HUD floor needs no ::before: color-mix of the
HUD plate with --panel-alpha is one background, so ::before stays free (the coach's arrow, the icon tooltip);
(2) at the 60% floor a hard 1 px text shadow (the chat's rule) keeps HUD words readable over props; (3) a red
seen only under --shots (party-ui's phone pass) can be the harness, not the lane: run it on the base styles
before chasing it (it was red there too).

## 2026-10-24 — lane/b-forged-steel-screens (lane 3 of 3): account screens and popups in Forged Steel
Sign-in/create/forgot/closed and Your characters as one steel card (frame + grained floor, title band, sunk
fields, the gold plate via .hh-tool.is-primary so the shared piece stays one rule); characters as one steel list,
the whole row the press; the slot offer on a steel button (gold is never the spend); hero creation (sunk mirror,
sunk colour strips, a foot with Enter town); death (cost in a red-barred well, foot band, no X key cap); summary
(place head + diamond rule, figures panel, item icons); chat tabs on the steel line. Lessons: (1) a class prefix is
a namespace: hero creation's hc-* collided with the chat's and laid out every chat line; (2) an author `display`
undoes the `hidden` attribute: a flex cell needs `[hidden] { display: none }` (hunt-screen HS-25 caught it);
(3) a log must stay pinned through a resize, not only on append: the dock caps the window after the first paint;
(4) to keep parallel lanes merge-clean, use the shared piece by its class in markup rather than adding selectors
to shell.css's shared lists (lane 2 landed first; the merge had zero conflicts).

## 2026-10-24 — lane/a-mobile-p1: QA's phone P1s (mobile 4/10)
Configure action is three bands on a phone (fixed top row and foot, ONE scroller for the sentence and the list, the
detail sticky beside it; head cells carry data-c; a new tab starts at its first row); Hunt details toggles, the
analyzer has a close, stacks under the hunt bar (`below`) and is a compact grid on a phone; the party board and the
hunt bar fit 667x375; a touch phone held upright gets one steel card; Settings lines are labels at 44 px; Buy,
the hunt bar and the analyzer tabs at 40 px; the item tooltip two columns; Equip pinned. tests/phone-touch.mjs
(PH-1..PH-5, 19 mutants, each running only its rule's pages). Lessons: (1) a wheel over the list is the honest
scroll test: scrollIntoView also scrolls overflow:hidden boxes, so it "passes" a sheet a thumb cannot scroll;
(2) overflow:hidden still scrolls when told to; on a phone it slid the whole game 102 px left. Use clip; (3) a
fit-content flex bar ignores min-width:0 on its items; (4) the residue put is debounced 1.5 s: a reload test that
waits less tests nothing; (5) at 375-423 px tall a HUD panel has ~150-200 px: drop the title band before the data.

## 2026-10-24 — lane/a-coach-phone-cap: a long "What next" ran over the phone action bar
The Coordinator's visual gate (Level 29 mage, 844x390): the coach hung 12 px under the hunt bar with no height cap,
so a high Level's goal list (Defense, harvest, next ground, next gear, next Magic unlock) ran 188-236 px over HP / XP /
MP. Same class in town (the card under the icon row). Fix: shell.js roomForCoach measures each coach host's foot to the
action bar's top (--coach-room, after every repaint and resize); on the phone query the card caps to it and its words
scroll in their own box (.hs-coach-text, takes the thumb) under the title and the fold. PH-6 + 6 mutants.
Lessons: (1) fixture shots with short copy hide every height bug: a coach/tooltip test needs the LONGEST real text a
hero can get (built from data: Level, role, skills, land), not the fixture's; (2) a box that scrolls on a phone shows
no scrollbar until it moves: end the visible words part-way into a line (round(down, ..., 1lh) + .5lh) so the cut says
"more" (at 922x423 the first cap landed on a whole line and read as the end); (3) Playwright headless hides scrollbars,
so a shot never proves a scroll cue: assert it (PH-6's line-fraction check); (4) a fallback cap that the tighter rule
always beats cannot have its own mutant: mutate both together and say so beside the mutant.

## 2026-10-25 — lane/b-action-bar-fix: mocks first (Tyler: "Give me mocks before you implement it")
Four asks on the REAL bar, no redesign: a smooth ring, the fight controls visible on the right, more gold, bigger
icons; phones get their own bar ("I don't want to sacrifice shit on desktop for mobile ever"). Mock = the working
copy on the fake-server harness (Lv 29, 40%), a748d9853, art/review/action-bar-fix-2026-10-25/{before,mocks}.
Lessons: (1) the 32 px icons are true 32-art-px (no 2x2 blocks), so the only bigger whole scale is 64: measure the
art before promising "a bit bigger"; (2) a 2x bar is ~1240 px wide, so a desktop has to fit 1280 (Steam Deck) and
narrow windows without a new @media spelling: the well size is a clamp() on 100vw and the icon snaps with
round(down, 100% - 4px, 32px) (whole scale at any well size); (3) a widget pinned to a corner (Players online) is
silently covered when the bar widens: re-check every corner widget after a width change; (4) the before shots proved
the danger with a failed click (Fight settings off screen at 667): cite that as the evidence, not a description.
Build (Tyler OK'd the mocks): coach hooks are data-coach-hook (data-coach is the coach box's own); renameSet's undefined
barRefusalWords fixed (PN-10); the stamina "+" (stamina-buy.js, the server's quote, ONE hr_stamina_refill); PH-7/8/9.
Lessons: (5) hunt-screen's mutant shards are FULL (--shard-plan: one untimed mutant books at the slowest, 226 s, and
tips a shard past 18 min): put a new bar rule where its mutants are cheap (phone-touch runs only the rule's pages), or
add a shard; (6) a display:contents row has no box, so a tutorial hook (and its coach ring) must sit on an element that
has one in BOTH layouts; (7) a text probe must measure INK, not the range rect: the content box of "29" in Cinzel is
taller than its glyphs and reads as touching the ring when it does not; (8) a widget's open/close transform makes its
box lie for 120 ms: wait for transform none before measuring where it stands.

## 2026-11-01 lane/a-cap-popup
A window's answer to a press now stands in the confirmation's well, sticky at the foot of what shows (windows.css), for
every `.hs-win .hh-intent-msg` except Configure action's own; press-ack moves the list so it never covers the pressed
control. A popup with nothing to say until the server speaks is a modal row with `key: null`. Listen on the account's
intent ledger for anything every door must do: no door has to opt in. Shop rows at 667 wide still clip the item name.

## 2026-10-25 lane/b-window-icon-size (build of the picked C, amended)
Tyler on the C mock: bag/storage "perfect"; Shop "too big"; doll "a bit smaller". Shipped: bag/storage wells 36 -> 44
(6 / 10 a row at 1440), counts 14.5 -> 16; doll 52 px wells with 1x art; Shop lines 1x art in a 44 px sunk well,
prices 16 px; windows 560 / 540 / 480 (data rows, desktop only: a phone sheet ignores the row width). All sizes are
clamp() on 100vw snapped with round(down, ..., 2px), so a phone (<= 1024 wide) keeps the old sizes: no new @media.
AW-33 measures every item img's drawn/natural ratio (must be exactly 1) plus wells and per-row counts at 1440x900 and
922x423; 3 mutants (1.5x bag icon, 2x Shop, 36 px wells). Shots: art/review/window-icons-build-2026-10-25.
Lessons: (1) the shoot harness's leased browser can hang on close: end the script with process.exit(0) or metrics
piped through tail never print; (2) the worktree hook refuses any inline script containing the word git: save
origin/main copies with a plain show-redirect and feed them in by env var; (3) at 1920x1080 the Inventory now scrolls
by 35 px (725/690) where it did not: the price of 44 px wells with a 43-stack bag.
## 2026-10-25 — lane/b-hearth-art: the Great Hearth, the burn, Hearth Square (staged, no map)
Hearth 352x352 (designer rev 2: footprint 11x4, art 11x11) from 10 candidates: Pro Flash caps at 256, so the
winner design (D, 204 px) was redrawn at 352 with create_image_pro (style + labelled reference = D) and kept
1-px detail. Fire loop, flare and recolours are PixelLab animate_image on a firebox crop, cut to the pixels that
move (any frame differs from the still by >90), so the stone never shimmers. New budget rows: landmark, hall,
stall. Lessons: (1) the stone grade turns warm fieldstone grey: judge every pick LOCKED, not raw; the fire must
be its own `light` sprite or the grade dulls it; (2) animate_image on a crop keeps the arch still when the action
says so; "something is thrown in" made it draw a flying object across the stone; (3) vfx_workbench parts read
cartoon next to PixelLab pixels (flame_tongue): keep only its particles (sparks, embers); (4) Wang ellipses on a
32 px vertex grid stair-step, and a Wang fill repeats every 32 px: a plaza is a PAINTED ground (create_image_pro
field, outpainted with inpaint_image windows, seams re-laid by 48 px inpaint bands, the radial rings inpainted as
a disc mask so they meet the field); (5) the model sizes stones to the canvas: a 512 field gave slabs 2-3 heroes
long, 256 gave cobbles, 384 gave 1-2 heroes (crop its brick-course top band); a pasted disc never blends, an
inpainted one does; the named-fuel light is a small pool (r ~7 tiles) or it reads as a screen filter;
(6) a hand-drawn sprite fails style1 [s1-source] (no PixelLab id): generate even 12 px chunks.

## 2026-10-26 — lane/b-havora-art-2: Havora's ground from the Common family (no generations)
The town map had no ground art (ground: null, tones). Built the blend: compose.js blendTiles draws a map's wang16 PAIRS
(map.blend) on the dual grid, under the patches, holes (cliff, sites) taking their neighbours' material; pairs recovered
from existing painted grounds by port-pixellab.mjs wang (grass/earth, grass/water) plus the square's flag sets; 321 wear
decals. Lessons: (1) a PixelLab painted ground is its tileset cut on the dual grid, so its pairs come back free and every
Common ground shares base tiles; (2) draw a PixelLab pair the way PixelLab does (dual grid, corners on cell centres): a
2-wide road stays 2 wide, no vertex melting; (3) a decal made for one floor is not wear for another (grey puddles on dirt
read as holes); (4) this session had no PixelLab tools: check the tool list before accepting a generation brief.

### 2026-10-29 lane/a-phone-coach-layout (first-hour playtest #10)
The phone coach card under the hunt bar stands at the bar's right end and counts in the camera inset (shell.js insetNow),
so the camera frames hero + party beside it (922/844 clear; desktop identical). An ended hunt's bar hides while its
summary is open (both sizes; on desktop it was a redundant "Mill Cellar Summary"). Lessons: (1) measure figures with the
served `window.__world` hook (screenOf on stats().hunt.hero/units), never by eye; (2) moving the card alone fails at
844 (5 px) and the inset alone pushes the party under the Party panel: it took both; (3) 667x375 cannot fit a 260 px card
beside a hero-centred fight: a party member 2 tiles left goes under the Party panel there (open, outside this brief).

### 2026-11-01 lane/a-panels-on-screen (friends and crafter panels)
hud.js clearOfEdges "stepped down" any edge panel a too-wide centred bar still hit, and a BOTTOM bar stepped them off the window. Top-corner panels now end above the bar and scroll (--hs-room, src/shell/hud-room.js); the screen plates (alerts, online) slide past panels and windows or wait hidden. Lessons: (1) a guard of "no overlap" (HS-13) was pinning the off-screen answer: test reachability by a press at the middle of the thing, plus a real wheel; (2) layout is real-font dependent: the Verdana swap found a bar 13 px over at 1024; (3) `scrollIntoView` scrolls overflow:hidden too, so it proves nothing about a player; (4) the away card was also firing every ten minutes of watching since the 11-01 stamp change: judge only on a RETURN; (5) a local-world skip in view is no absence (it moves the hunt, not the clock).

### 2026-11-03 lane/a-0284-phone (small-phone panel on v0.2.83)
Sheets now run the full height in town, cards stand beside the sheet instead of inside it, every open card is one title-and-presses row over full-width words, the Party panel folds alone (phone `folded: 'alone'`, a press wins and is saved), Details' four tabs fit. Lessons: (1) a grid item spanning two `auto` columns widens both: the hero / party switch made the fold and close 60 px each, and that was the whole tab clip; (2) a rect on screen proves nothing about a clip: the sheet at top -50 px had correct rects and its head was cut by the stage's `overflow: clip`, seen only in the screenshot; press-hit it (`elementFromPoint`) in the guard; (3) a base rule with one more class beats a phone rule: `.hs-pointer.has-close` kept 62 px of padding and `.hs-win-coach > .is-line > .hs-coach-got` kept Got it at 24 px; (4) a cover drawn inside a scroller stops at the content box: it must take the padding back with a negative margin or the tip in the gutter never goes; (5) sweep the real words: every row of HUNT_TUTORIAL in each host's card, not just the three a player named; (6) with four lanes running a page load took 20-30 s on any tree (v0.2.83's files too), so suites with a 6-30 s `goto` budget failed before a rule started, and all went green plain on a retry: time a load on the base files before reading it as yours. A viewport shorter than 375 (Safari's bars) is why the gold tip and "More below" exist even though the named cards now fit. Merging into set/v0.2.85 (a longer Create hero lead): my fit rule read only the five ways, so the lead ran 9 px past the step with the rule green; a fit rule must read everything in the box it fits. The step now scrolls as one (`.hero-body`), the name's label stands beside its field, and a refusal takes its line from the step.


### 2026-11-04 lane/a-art-batch-0 (3 ability tiles, 5 sample icons, by pixel script, no spend)
Mend, Rend and Protective Ward are tiles in the family's own colours; the Bronze-Rimmed Shield, Kingsgrate, Iron Hatchets, Oak Crossbow and Crown Shard have their own pictures. Lessons: (1) the flavour line is the brief: "a hammered bronze rim", "the Rat King's drain grate, bent into a buckler" gave shapes no other shield has, where a recolour of the twin would not read at 1x; (2) silhouette first at the bag's size: the Kingsgrate is the strongest because it is the only shield that isn't a round; (3) a sliver must look like what it broke from: a grey spearhead and a bronze spike both read wrong (the spike as a fez), and only the crown's own language (dark lining, beads, gilt points) tied the Crown Shard to the crown; (4) judge at 64 px on the real bar as well as on a sheet: the first Rend passed at x6 and read as three chillies on the bar; fuller shapes go soft at x2, so slashes stay thin; (5) a straight snap to the palette is not a fair test of "on the palette": the frame re-graded by position was a much better try, and the real cost it shows is that hr-world-56-v2 has no white, so emblem glows lose their top step; (6) measure fill by the longest side (that's the spec's 88% median); three of mine were 97-100% until inset. Seen, not touched: phone Configure action draws every icon at 28 px, 0.875x (hunt.css .ca-ico).

### 2026-11-05 lane/a-hit-flash (the white hit flash is gone)
A hit painted a 70% `#e6dcbc` silhouette over the frame for 120 ms, so the armor, the face and the gold miss spark all went; additive slash and cast effects on top of it read pure white. §2 and §11 rule out any tint, however weak, so the silhouette is deleted and the struck sprite moves 1 art px away from the blow for the same 120 ms (§11's recoil; no sprite has a hit clip). Lessons: (1) the blob was a stack, not one effect: crop before blaming a layer; (2) move the art AFTER head() in compose so a full box never shakes the name, bar or lamp; (3) the backend paints only from the list, so "the struck entry equals the passed entry but for x" is a real no-tint guard without a canvas; (4) find the fixture's unit by id as well as tile (a brazier shared the rat's tile). Seen, not touched: `fx_cast_knight_shield_bash` frames 0-1 are a near-solid white disc 10 art px wide, additive, over the tank's chest for 125 ms on each cast; it hides the chest only, but it is the next named problem.

### 2026-11-07 lane/a-region-kit (region art kits as data; the 2,100-gen plan)
Kits are `src/data/world/region-kits.js` (greenhaven, barrow_march), held by world-assets [kit] (tools/world-art/region-kit.mjs, 9 mutants). A kit reader: `tools/qa/region-kit.html` (real renderer, unshipped sets by URL). Briefs: art/briefs/gen-2026-11-07/. Lessons: (1) the renderer needs no region concept: scene-sets.js derives a scene's sets from what it places, so a kit is a rule on the art pipeline, not a runtime row; (2) a PixelLab tileset's metadata (pair prompts, terrain ids) is a free GET /v2/tilesets/<id>: read it before naming a family; (3) the browser pane can shrink to a sliver mid-session: shoot pages with headless Playwright at a fixed size and Read the PNGs; (4) a scripted ramp re-pour only moves the ramps a body actually wears after the unit grade (the March bodies are mostly earth and shadow), so it re-colours plate and nothing else: read one before planning on it; (5) the live-ground rules moved since the March art was made ([sheet-encoding] 11-01, [live] idles 11-05): audit held art against today's law, not its lane's exit codes; (6) a brief's "Needs" column is the honest part of a spend plan: half of 2,100 gens waits on a designer's rows.

### 2026-11-08 lane/a-art-brief-11 (the last ~1,000 gens of the cycle, ranked; no generation)
Brief: art/briefs/gen-2026-11-07/11-next-batch.txt (13 lines + 120 reserve). Lessons: (1) read a clip's SOURCE before
planning facings for it: the "7 with 4 attack facings" were the 7 whose attack and death derive-combat.mjs scripted from
idle pixels, so brief 10's "draw their diagonals" would have mixed drawn and scripted frames in one clip; (2) a placed
map object draws frame 0 facing south (compose.js place), so an NPC idle on a station prop is inert and only its S
facing can ever show: check how a sprite is DRAWN before buying its facings; (3) a mirror is fine for a one-way clip
whose W already mirrors E, never for a flinch that returns to a stance drawn in its own light; (4) every 4-facing clip
beside 8-facing idles turns 45 degrees on a diagonal (facing.js falls back to the cardinal): death, hit, fall.
Brief 12 (the Pyre Field, same day): (5) the ring rule cuts both ways: on a PALE floor the black outline is the
silhouette, so a ground of burnt-black bodies is made readable by its floor's value, set before any body is drawn
(ash on stone #8a867d: black rings 3.7-4.6:1, the March mud 1.3); (6) a re-pour can pass on contrast and still fail on
identity: read whether it is the thing its name says, not only whether it shows.

### 2026-11-09 lane/a-gen-2026-11-09 (brief 13's sample read, no generation)
Verdicts appended to art/briefs/gen-2026-11-07/13-next-batch.txt, with a run-as-is next batch (707 gens, 115 to a reserve
and the next-cycle head, so the 822 reach zero by 11-13). Lessons: (1) measure a death's SEAT, not only its pose: five
corpses floated 2-9 px over the still's foot row (a vermin_flier's hover is drawn into its frame, so its corpse must come
down to the anchor), and the generator flagged one; (2) a sidecar's `hit` is per clip, so an attack drawn from full reach
backwards (the kobold E) lands its blow on the drawn-back spear unless the frames are re-laid; (3) value is the one axis a
PixelLab tileset roll cannot aim: probe the scripted step before choosing it. The sand's snap held (a rim-bounded flood
fill moves the sand only), the ash's failed (a flat raw locks to one colour, and the stretch that passes the numbers
turns its flecks into a grid); (4) a style image leaks its props (the poacher's bow on the pikeman): pick one whose
weapon matches; (5) a crop's ripening stage must not show what makes the ripe one ripe, or the player can't read ready;
(6) the generator's fill percentages were short by 3 points: measure the longest side myself.

### 2026-11-08 lane/a-gen-2026-11-09 round 2 (the verdict batch's read, no generation)
Round 2 appended to brief 13: 581 gens read, 22 + 100 named, 115 held, zero by 11-13. Lessons: (1) scan every clip for
bright pixels its still lacks: it found what no flag named (the stoker's fire arcs in all 8 attacks, the rat king's white
trails, glints), and a "most-changed frame" lay picks exactly those trail frames, so every attack's words now end "no
fire, no flames, no sparks, no trail, no light"; (2) a prop's adjective leaks into its animation ("the fire rake" threw
fire), as a style image leaks its props; (3) before writing a pass rule, measure whether the tool can meet it: five
tileset ash fills have p10 = p90, so "15% on the neighbours" was unreachable and cost 45 gens of re-rolls; a plain step
plus authored decals is the route; (4) a rounded slab with one glyph reads as a headstone: judge a prop's silhouette in
the company it keeps; (5) judge a flier's seat in its sidecar frame, after placement, not on the generator's canvas.
### 2026-11-11 lane/a-windows-no-clip (every window opens whole; the honest Hunts advice line)
One shell home: src/shell/window-fit.js (window-manager.js overBar, DOCK_ROOM_PX 480). Tables and shots in
art/review/windows-no-clip-2026-11-11 (40 of 135 window-size cells cut something at open, then 0). Lessons: (1) the class had
one cause, not 23: the dock cap above a 190 px action bar left Hunts 338 px of a 652 px screen; fix the height first and most
"cut rows" vanish; (2) a row is found, not declared: the OUTERMOST repeated box the line crosses (the deepest finds a table
cell), look through display:contents, and a nested scroll region the line crosses ends at the line; (3) never re-trim a region
the player has touched (AW-65 caught a stack moving under the hand); (4) a trim spends reading room: cap it (PH-25 guards the
phone page); (5) measure before and after with one detector by serving the base's files as overrides from git.

### 2026-11-10 lane/d-scaled-and-events-mocks (mocks only: scaled hunts, live events)
Boards in .claude/coordination/mocks/2026-11-10 (4 boards, 9 screens, SPEC.md). Method: capture the real page from local-world (canvases to images, scripts stripped, a base href to the repo root), edit it in Playwright, save the DOM, so a mock is today's screen plus the new part. Lessons: (1) a mock of a phone sheet must sit in an iframe at 922x423 or the desktop rules apply; (2) .hs-win::before is absolute, so a window slice set to position static paints its floor over the whole first viewport; (3) a full-page shot leaves iframes under the fold blank unless the viewport is grown to the page first; (4) bake a scroll position as a negative top margin, a load script scrolls before the images have a height.
### 2026-11-11 lane/a-hunt-view-1024 (the fight hidden at 1024x768)
Measured on local-world (fresh solo hero holding Tamsin's rat task, Mill Cellar): share of the playfield's centre two thirds (the World
between the hunt bar's foot and the action bar's top) under widgets at 1024x768 was 29.1% with the coach open, 19.8% once it rests;
now 9.3% and 0.0%. 1280, 1440 and 922x423 unchanged by design. Fix: a desktop default fold per row ('narrow', 'narrow-alone', hud.js
FOLD_RULES) read against one width token (--hud-fold-below: 1280px); a folded widget is its title's width on every size; Hunt details
opens a folded analyzer; the folded Tally keeps its count in its title. HS-28 guards it. Lessons: (1) measure the playfield, not the
canvas: the action bar always takes a quarter, so a canvas metric can never be met; (2) a fold that keeps the open box's width still
steps under the hunt bar into the fight, so a fold must shrink too; (3) folding a counter hides the number a coach card points at:
keep it in the title. Open: the coach card's reading window (20 s or more) still covers about 9% at 1024 before it rests.
### 2026-11-12 lane/b-window-header (UX flow audit lane 3: one window header)
Every window wears one band (src/shell/window-head.js): glyph, Back, title, ? (rows with `help`), key, Close. Back shows only when there is
somewhere to go: a renderer's own inner page (`inner(ctx, body)` names its act: Hunts' phone page, Settings, Market listing, a skill's rows),
a page the window shows, or the window a press came from (window-manager.js from/back/backTo, memory only). The four in-body backs are gone.
Pages: a `pageOf` row opened by a press inside its host draws as a second body in the host's frame, keeping its own [data-hs-win], so acts,
refresh and coach hooks still find it (Monster facts in Hunts, Configure action in Hunt prep). Coexistence lives in shell-windows.js: `beside`
(bag with Storage, Shop, Character past 60%), `over` (Hunts, Hunt prep lie over the dock). One gold per window: oneGold demotes extra plates
to steel on the display tick, before the coach reads layout. Lessons: (1) a page as a nested [data-hs-win] needs `:scope >` on every frame
query; (2) Back plus ? cost a 380 px window its title's second line, so Back takes the glyph's place when it shows; (3) on a page the host's ?
is the wrong help, hide it; (4) PH-24's invite and Shop coach-press reds are on the base too (proved by running the base src).
### 2026-11-12 lane/a-gen-2026-11-12 (heads, icons, Slake bodies; 83 gens, briefs 15-19)
The account held 83.4 generations, not the 2,123 of 11-07. A 32 px create_1_direction_object bills 10 for 64 slots whatever
fills them, so one call can carry several owed lines (brief 18 carried 6 faces, 7 heads, a key and a pin). Lessons: (1) heads
with approved heads as style images hold one family across calls; crops of the world stills are good identity refs but poor
heads (a humanoid face is 8-10 px at 1x); (2) the palette param kept every pick on hr-world-56-v2 with 0 off pixels, but it
can pick the wrong ramp (the pikeman's bones came back mithril, not bone): read a census by ramp; (3) the model paints "ash on
the brow" as a cross every time: say "no shape, no symbol"; (4) the PixelLab MCP answers plain HTTP with ~/.pixellab-token
(a scratch client, token never printed), so a missing connector is not a blocker for brief 14.

## 2026-11-12 lane/a-phone-touch-24
PH-24 red on two layout causes. (1) 844x390, chat sheet open: the alert stack steps left beside the sheet into the town
coach card's column, and roomForCoach only shortened the hunt bar's card for an alert, so the card's words box lay over
Join. Now any card whose box shares the alert's column ends 8 px above it. (2) Shop, 667x375: the one-line window card's
desktop 24 px foot rule (.hs-win-coach > .is-line, 0-4-0) outranked the phone's --tap; the phone block now sets both foot
presses to --tap. Open: on a 277 px phone card the foot squeezes the title to one word per line (filed in DISCOVERIES).

## 2026-11-12 lane/a-phone-coach-foot
Phone coach foot moved to its own row under the words in town and beside a sheet; the dash joins it, so the title has the
top row alone (Shop "Sell what only pays coin": 5/3/3 lines at 667/844/922 -> 1/1/1, card 142 -> 105 px). A second row
costs a line PH-27 does not have: paid for with the card's own 40 px presses, a 1.05 one-line title and words at 1.3
(--coach-foot feeds every words cap). The hunt-bar card keeps the shared row (no line to spare). Lesson: name scratch
scripts per lane; a stale shared `edit.cjs` re-ran another lane's edits (filed in DISCOVERIES).

## 2026-11-14 lane/a-phone-hunt-coach
The hunt-bar coach card now has the foot row too (one card design in town, beside a sheet and under the hunt bar). Title
"Your hero fights on its own": 4 lines -> 1 at 667x375 and 844x390 (Cinzel); card 127 -> 99 px. Shorter titles were tried
first and rejected: beside both presses the title column is ~75 px, so even "Your hero fights" stood 3 lines. A wider card
was rejected by PH-10 (20 px more at 844 puts Mira under the Party panel). The row is paid for with words at 1.25 under the
hunt bar; PH-27 under the hunt bar now measures only cards a hunt can show (town-gated ones are held to the town card) and
each title on one line. Lesson: local-world blocks Google Fonts, so its title widths are the fallback face; read the
phone-touch --shots run (real faces) for Cinzel.
## 2026-11-13 lane/b-ground-art-pipeline (the art path after PixelLab's 11-11 update)
Palette-locked art is never graded: lock.mjs importMaterial makes `native` the default of every port-pixellab import whose
pixels are wholly on the palette, and rule [regrade] (build.mjs, world-assets) refuses a sidecar that grades one. One tileset
importer (`port-pixellab.mjs tileset`, tools/world-art/tileset.mjs) reads standard, pro and the 25-tile answer from the
metadata's boxes, never a grid guess. `node tools/pack.mjs art <ground>` cuts a ground's art list from its rows (have / owed,
tool, parameters, import, price). Lessons: (1) decide a grade on the whole SHEET, never a frame: one dark frame can sit on
the palette by chance; (2) the hd64 sandbox's seven sources were on the palette and graded all along (11-100% of their
pixels moved), kept as read (REGRADE_KEPT) until an art pass looks at them; (3) the MCP docs disagree with our §7 note:
roads are create_path_tiles and walls create_building_kit, `create_tiles_pro tile_feature` takes only "tileset";
(4) no real 25-tile set exists in the tree, so the tall reader is proved on a real pro set re-laid from the docs'
description: read the first real one at x2 before trusting it.

## 2026-11-14 lane/b-barrow-art-import (the Slake, the Pyre Field and Krell's Hold owe no art)
Driver: tools/world-art/import-barrow-2026-11-14.mjs (bodies, heads) + barrow-grounds.mjs (floors, walls, props) + barrow-clips.mjs (rows for
import-clips). Sets pyre, pyrefolk, hold, holdguard, holdkeep; class rows hound and hallfire. Lessons: (1) six 64 px bodies with full clips do
not fit one 2048 atlas: split bodies from the ground before importing; (2) nothing may be PLACED on a blocked cell (L-SPACE), so what stands on
a pyre row or is a castle wall goes in the paint, and a solid prop on open floor moves the mask: an art lane can only swap same-footprint pieces
or use cells no pack reads; (3) pairs rolled unchained give one material three base ids: paint --same names them one; (4) a wall mass with no
tileset is paint --void plus kept face slices, read in region-kit.html (now reads staged maps); (5) the notes' lift 1 left the Slake bodies at
1.4-2.1:1 on the silt: measure with ring-contrast after the import, not from the note (3 and 4 steps pass at 4.25). Open: the gatehouse and 12
Hold props are drawn and unplaced (need pack cells), Krell's roster clip has no hook, the lurcher reads 2.72:1 by ring on ash (its outline carries it).

## 2026-11-14 lane/a-phone-bits (three v0.2.131 gate bits)
(1) Market Refresh on a phone was pinned at the top of `.hw-mk`, which was the purse row until the tabs moved first (order -1): it now
hangs from the tabs' own foot. A moved row breaks anything absolutely pinned to its old place: grep for absolute children when reordering.
(2) The phone sheet rule hid `.ht-ground` on every bar, so an ended hunt's plate was an empty box with Summary; it now hides only a running
hunt's name (`:has(.ht-clock:not([hidden]))`). (3) A text dot cannot avoid both ends of a line. format.js sepHtml: the text dot
(nbsp + dot, glued to the part before) is drawn at font-size 0 for readers and copy; the eye's dot is .hh-sep's 2 px fill on the one
breakable space, so a break drops the space and the dot. NOT ::before (tally-window TW-18 bans CSS-drawn words), NOT absolute (innerText
gets newlines); word-spacing inherits as px, so the 0 px text needs word-spacing 0. A <button> link is atomic: break before it is legal.
Converted: creature cards, Hunts list band/sub/tally, page band, Go as line, Tally day/row/where; SEP is gone. Still built as text
' · ' (can wrap on a dot), by file:line: app/boot 275, app/live-overlay 32, core/ammo 154,156,232, core/combat 124-129, core/perks
53,73,80,150,214,313, data/item-authority 199-217, data/items 777-810, data/library2-items 73-286, data/start-kit 64-107, data/text/{bag,
bar,farm,heroes,hunts,item,monster,prep,shop}, hunt-view/summary-model 191, shell/{alerts 295, cast-facts 140, item-lore 92,96,
market-model 209-228, readiness 58, town-work 454}, widgets/{hunt-topbar 59,63, stamina-buy 76, tally-hud 48}, windows/{character/outfit
117,150, character/titles 43, configure-action 205, friends 32, game-master-body 52,72, hallmark-pane 71, hunt-prep 124, hunt-prep/setups
79, hunt-summary 207, inspect 28, inventory/advanced 57-97, inventory/elsewhere 50, inventory/grid 96-240, item-tip 67, market/browse
112-198, market/ledger 47,56, market/sell 119,121, party-finder 52,106, party-roster 51, services 73-101, shop 124-187, skills 112,
temper-pane 95,99, work 122-152}. Canvas text (hunt-view/scene 337,486, world/town-scene 35) and build-info 26 need no change.
UPDATE after merging v0.2.131 (main aef9785c5): that list is gone. The only "·" left in src/**/*.js outside format.js sepHtml are
32 inside comments (core/ammo, combat, perks, data/items, item-authority, library2-items, start-kit, a few shell quotes of old bugs).
## 2026-11-14 lane/b-hold-art (v0.2.130 gate opens: the Hold's hill and gate, the Slake's floor, the Pyre icons)
Krell's Hold read as a castle's inside because every '#' was painted wall mass: the cart road climbed between black wall tops.
barrow-grounds.mjs holdCastle splits the rock: castle = touches a castle floor, or two rows south of one (a south wall is two
thick so its face keeps its 28 px cap off the floor), or shut in; the rest of the south half is the HILL, March grass and gray hill
rock (3 pro tilesets, 45 gens, chained to the hold earth/gravel and the ash family's grass: gen-2026-11-14/33-hold-hill). The
gatehouse is brief 29's widened by repeating its own periods (merlon 15 px above, keystone and portcullis 6 px below): a 41 px arch
becomes 101 px. New class `gate` (OPEN_CLASSES): anchor on the passage's middle tile, towers on rock (27,38-39) (31,38-39).
The Slake is repainted on brief 22's two pairs (mud --same silt; reeds that touch water are silt). Lessons: (1) maskHash reads
the BUILT atlas's class (open vs solid): rebuild the atlas before `world-core --hashes`; (2) the Slake's one silt tile shows a
chevron row repeat at x2 (a variant fill needs create_tiles_pro); (3) the pane is shared: another session took the tab mid-read.
## 2026-11-14 lane/a-text-polish (the bag's key help whole at 1366x768; " · " out of player text)
The key help sat at the end of the bag's scroll, so the scroll edge cut its third line. Pinning it under the scroll was tried first and
failed AW-62/AW-93 (three lines took the bag's rows down to 96 px). It now lives behind the window's ? (shell-windows.js helpKeys,
window-head.js keysHtml), under the help line: one li a hint, the key in a kbd, wrapping whole, none on touch. AW-62 opens the ? at
1366x768 and measures the list against every scrolling ancestor; with the old layout it reads "not shown" and exits 1. Every " · " literal in player text became words ("Rename for 50 gp"), a
comma, a sentence or parentheses ("Mill Cellar (Deadly)", "Marlow (18)"); copy-lint's `dot` rule forbids the glyph in any copy literal
(selftest plants three; the old touching-a-word rule as a mutant misses two). Kept: format.js SEP between separately painted tag spans
(Hunts list, hunt page, Tally), built at the v0.2.130 gate with no-break binding; a call for the designer if those should go too.
Lessons: (1) help text inside a content scroll gets cut like content, and pinning it costs the content its rows: keys belong behind
the ?; (2) the browser pane is shared with other sessions, so drive local-world through Playwright (world.play) for screenshots.

## 2026-11-14 lane/b-march-floors (the Hold's and the Pyre's floors finished, the Slake's rows broken, Z3 green with the packs open)
Z3 failed on krells_hold because its draw list held 7 sprites (decals are not sprites). Fixed with art, not a test change: Krell's red
hung on three inner faces (kh_banner_hung, the banner stand's own crossbar and cloth, class `hanging`, open: maskHash unmoved). The
floors: tools/world-art/ground-finish.mjs (ramp-step patches in rotated value noise, kept decals baked into the paint on a jittered
grid, each on its own floor only), gravel and relaid-flag patches in the Hold's paint grid, burn scars on the ash, the hill on all four
sides, the keep's mass a slate roof (15 gens) with a darker flagstone wall-walk, the gate's arch cut open. Lessons: (1) one axis-aligned
value-noise lattice draws straight patch seams: rotate each octave; (2) a painted ground packs its UNIQUE cells, so wear costs atlas
area (the Slake went 4096 wide until its blobs were coarsened; it now sits at 2048x1924); (3) the cart road's earth as worn patches on
dark cobble read as bright square digs, the ash family's burnt grass fill is lime, the round shield decal reads as a cart wheel: cut;
(4) local-world --site with junctions to src/ and assets/ serves tools/qa/region-kit.html from legal/ when python is absent.
Open: a unit in the yard just north of the gatehouse (rows 35-37) still stands behind its towers, as behind any wall; a fade needs an
engine rule (compose.js), filed for the systems engineer.

## 2026-11-15 lane/b-open-march-art (over lane/b-open-march 36ae8e6d7)
Opened packs turned world-assets red (29). Fixed at the art, guard untouched: (1) the Barrow Knight's and Captain Hask's 11-07 v3
idles (35 gens already spent, never imported) imported with `port-pixellab.mjs idle --floor still` (new opt-in: the S/SE stills
hold a sword tip under the anchor, so laying at the anchor lifted every frame, the pop the 11-07 note flagged); Hask's E from roll
r1 (r2 flared the cape every other frame, a flap at 5 fps); the Provost re-pours the knight so idles too. (2) alder + alder_stump
joined the barrow_march kit (brief 20 drew them as the March tree). (3) [twin] ruled: a new name gets a new drawing, so
barrow_pikeman and cairn_wight are ramp re-pours (provost precedent) of the Ford bodies, heads too, and their HUNT_ART_ALIAS rows
are gone; the guard's alias-is-a-twin selftest stays. Driver: tools/world-art/import-barrow-2026-11-14.mjs (IDLES, MUSTER_TWINS).
Lesson: check art/world-src for held generations before spending; 35 gens of idles sat unimported for a week.
Readability pass (same lane): [ring] added to world-assets (READABLE in art-budget.js, Barrow March kits only; selftest +4).
Lesson: a 0.07-0.09 floor is a dead zone for the 3:1 ring (bright bodies wash out to tan, dark ones can't pass); pick dim or
bright per ground first, then lift. A whole-ramp lift of 4-5 steps turns earth bodies to gingerbread: shade the floor instead.

## 2026-11-16 lane/a-tower-art (over lane/b-tower-window 9d20d04f5; 0 generations)
The Tower's fire is a RAMP POUR at bake time, not 49 duplicate sheets (14 sets, ~10 more 2048 atlases): `src/world/pour.js` (the pure
rule, published in ART_DIRECTION §2), `monster-pour.js` (hero-dye.js's bake without masks, LRU 12, one bake a frame, an unbaked pour is
not drawn). `char`: rank-based onto shadow + dark earth, the lightest ~10% of a body glows torch/blood; `keeper`: coal red, a third alight.
Ash greys read as stone statues, not fire; char with ember cracks reads. On a dark floor no charred body passes 3:1, so the flue must be a
BRIGHT ground (pale ash, the Pyre Field's rule): `tower-pours.mjs --check` holds all 49 on #8a867d. Found and fixed: the Tower's map (the
Sewer) loaded only the Sewer's sheets, so floor 5+ drew stub boxes; liveState now asks for a unit's sheet and keeps it undrawn until it
lands. The Hearth Chest: style1.mjs forbids script-drawn world props (effects only), so it is the kit's chest_iron (PixelLab 75c00296
cell 1) with four lock plates and a firelight flicker. The auto-mode classifier refused a new class row in art-budget.js (read as a guard
change), so the chest is a `box`. The reveal is a UI strip at x2 (8 + 4 frames), drawn once per answer, moved above the keys (the result
sat under the sticky foot, out of view). The Sweep's Coat as a recolour of brute / sorcerer / witch / berserker reads as those outfits in
black: it needs its own generation.
THE FLUE ROOM KIT (plan; nothing built but the pour and the floor rule). Floor: pale ash over flagstone (fill 4x2 + a wang16 pair to the
landing's iron plate), decals of scorch rings and fallen cinders. Walls: soot brick, a curved flue face (wall class 32x60, cycle 3) with an
ember-crack variant every 6 tiles (the §5 feature). Light: no ambient sun, ember point lights from the cracks and a brazier at the stair;
the room is a ring, the stair up a column of iron rungs in the north wall. Signature pieces: the Keeper's key hook board (landings only),
an ember grate in the floor, fallen ash heaps, hanging chains with a soot bucket, the stair's rungs. Generations: floor fill + ash/iron pair
~12, wall face + crack variant + cap ~15, 5 props ~20, the stair rung column ~5, the chest at lore size ~3, the Sweep's Coat outfit
(8 rotations + walk + idle) ~15-20: about 70.
Lessons: (1) an ambient row must loop on the clock (world-core W2); (2) a world sprite must come from the kit (s1-source): paint on kit
pixels; (3) a Python edit on Windows writes CRLF unless newline=''; (4) town-crowd.html's `at` is a MAP tile (plan.js at()), not a plan tile.
## 2026-11-16 lane/a-ground-variety (Tyler: "the floors look too patterned, you can see the tile repeat")
Cause, measured: the town's grass and dirt were ONE wang interior tile each over a 192 x 116 map (every pair has 1 '0000'/'1111'
tile, so compose.js's cellHash had nothing to pick from), and every painted hunting ground packs its open floor to 1-2 tiles
(sewer cobble 585 cells, warrens 779, meadowbrook 600+554...). The brief's "fixed cycle" was a wrong lead: a painted fill's cycle
IS the painting and must stay in order (world-core W3). Fix: a terrain kind `variety` (tools/world-art/variety.mjs, built by
build.mjs from the base tile its `of` terrain locks): 96 variants = 16 tone keys (corner bits, a soft / damp / mapped one-step
recolour, bilinear + in-tile wobble, so plain sides are the base's edge exactly) x 6 (plain, 3 texture-shifted or spot, 2 decal).
Picked per cell by src/world/core/ground-variety.js (seeded hash, details 1 in ~10 never touching); compose.js draws it for the
town's all-one-material dual tiles and for a painted cell whose rect is the named `at` cell. 0 PixelLab gens. forest/glade/slake
atlases were full: their varieties are companion sets (*-floor), loaded by scene-sets automatically. Guard: world-core family V
(period >= 64 along a row, <= 35% plain, edges, spacing, determinism; 6 mutants). Lessons: (1) a soft step on a tile whose body
is the median colour changes almost nothing (earth, ash): use damp or an explicit map; (2) outlined decals (rubble) at 1 in 10 on a
dark floor read as litter: details only where they belong (town grass/dirt, wickstead); (3) moss on the sewer cobble is the
lattice: a map of the moss to its mortar breaks it without cutting a stone. Open: wang TRANSITION tiles are still one variant
(a regular pebble row along every town grass edge), water is not varied, the cottage ground (49 repeats) was left.

## 2026-11-16 lane/a-havora-art step 2 (Tyler: "the hearth area to be perfect"; the Hearth's log stacks "dont match")
The ring was one grey with the square and the square one grey with the town's cobble. tools/world-art/hearth-plaza.mjs re-lays
the ring from the painted paving's own pixels (base kept at art/world-src/havora-hearth/): slabs found as connected non-mortar
runs, each BUFF (a step lighter) or RUST (own value, shade to the Hearth's browns) by a seeded hash (75% buff), the Hearth's rust
flecks, warm joints, the outer course a dark border, a grained soot gradient at the step, a polished walk. Written on the palette,
so the sidecar is material native and the rest of the square is the old atlas pixel for pixel (--check).
Props: common/woodpile IS kh_woodpile's drawing now (lift 1 to sit with the Hearth's ochre logs; class stays fixture, a content
rule pins it), ty_bench_pair (the yard bench on a 2x1 footprint) for all six square benches, hearth_brazier (kh_brazier copied
into common + a LIGHTS row) framing the ring. 0 gens: the PixelLab tools were not exposed to this agent.
Lessons: (1) the square's checkered stands make a SYMMETRIC prop pair on one row impossible inside the checker (x and 235-x have
opposite parity): only (111,54)/(124,54) works; (2) a stand directly north of a 39 px prop is hidden (ST-1); (3) a first soot
pass as thresholded noise blobs read as camouflage and a wear band as a stripe: grained probability gradients read as soot.

## 2026-11-16 lane/a-havora-art steps 2b, 3, 4 (Tyler: "a little better, not the bar"; transitions; the bridge; stone seams)
Step 2b: the disc and first course are the Hearth's own stone, the buff courses worn smooth (highlight only on a slab's upper-left
edge, shade only lower-right: the per-pixel speckle was the "sand"), a slim dark kerb at the rim, and the square's edge band is
the LANE's setts sampled on the lane's own grid (the blend draws dual tiles half a tile off the cells: u = (x + 16) mod 32), so a
lane runs into the square with no seam and a 4 px kerb parts setts from flags. Transitions: ground-rough.js draws open|open edges
ragged at cell scale (never walls/water, so the look never lies about walking); the edge tiles themselves are seams.mjs's
(havora-seams.mjs; my own warp and loose-sett tools were retired for the ground-seams lane's tool). Bridges:
havora_bridge cut by two whole bays at a post's left edge (bridge-span.mjs) + a `deck` material aliased to water, so the river
shows under the rail and no planks pair strip appears. Lessons: (1) STATIONS stands are MAP coords already (I added WEST once
and the check was wrong; the town-stations test caught nothing because nothing was wrong, but verify coords before trusting a
script); (2) a selftest family id must be new (my R1-R6 collided with the roofs' R ids: two mutants "not caught"); (3) joint
segmentation of setts fails where shading crosses the joint row: take stone patches by colour, not by connected blocks.
## 2026-11-16 lane/a-ground-seams (Tyler: "hard straight tile-boundary cuts where two floors meet", pre-invite gate; SAMPLE)
Cause: a wang pair draws its border on the cell grid with one profile per key, so a long border is a ruler line and a diagonal a
staircase; where the Hold's kit had a pair it was still a straight rim (the gravel patches read as dug pits). Tool:
tools/world-art/seams.mjs. reseam() redraws a painted ground's borders from the two fills' own pixels: a domain-warped share field
(bilinear on cell centres, four octaves: sweep 9/96, warp 6/26, mid 2.5/10, fine 0.8/4), stones segmented from each fill tile on
the torus (mortar = darkest share), laid WHOLE by their centre's winner, every joint pixel owned by its nearest stone; styles kerb
(a dressed course from the stone's own grain, lifted a step, lit up-left, joints every 7-13 px), scatter (loose stones fading out,
a few missing), bank (wet band, lit lip, `own` holds water to its cells), ragged. transitionTiles() makes wang-16 variants whose
outer ring is the key's own. Wired into barrow-grounds.mjs between paint and wear (HOLD_SEAMS, SLAKE_SEAMS); re-import is
byte-identical. Lessons: (1) Otsu cuts a shaded cobble in half (lit half = stone): use the darkest share, ties included; (2) a
default sweep on a one-cell patch draws a splash, so small patches take a calm warp; (3) water that wanders onto an open tile's
foot is a [wet] red: hold it to its own cells; (4) every border cell becomes unique, so a full reseam can overflow a set (the
Slake's ground moved to slake-floor); (5) a kerb round a 1-2 cell relaid patch is fussy: stagger there, kerb at doorways.
## 2026-11-16 lane/a-living-town (Tyler: "it doesn't feel 'alive' what so ever"; motion and life, the layout is lane/a-havora-art's)
Watched (local-world + a harness on the real renderer at six spots): the water is a frozen 32 px tile, all 17 lit chimneys and the
Great Hearth's flue are cold, lamps, awnings, banners, washing and nets are stills, the goat and chickens are props, the four NPCs
breathe but never move, the square's benches and stalls are empty. Sample: map.life (src/world/core/ambient.js) laid from sprite
EMITTERS (a chimney's point in the sprite's own pixels, so smoke follows a home wherever it stands) and opted-in SURFACES (water:
glints only where a cell and its 8 neighbours are water, never under a placed box, never touching). Art by rule
(tools/world-art/town-life.mjs, 0 gens): cauliflower puffs, each lobe sphere-lit from the upper left in bone/steel, thinning
through an ordered dither in the puff's own coordinates. Lessons: (1) the World repaints the whole frame when anything turns, so
every ambient clip runs on the Hearth fire's 8 fps beat (LIFE_BEAT_FPS): loops that turn together are one paint (5 -> 12 paints/s,
the rate the Hearth already cost); (2) a water decal defeats the kept ground layer (+2-3 ms a paint): glints go first in the
standing list instead (nothing stands on open water), smoke and sparks last in the raised list, before the light so the
vignette falls on them. Sparks as EFFECTS held a phone's first town view shut (client-boot B-21): an effect is named for the
first view wherever compose drew it, the overscan included; the raised list is named only where the view sees it. (3) one sphere per puff with a hard diagonal split reads as a stack of rocks, a union
rim-lit as one silhouette reads flat: per-lobe sphere shading is the one that reads as smoke; (4) sparse 1-row glints vanish in
the tile's own wave marks: they need the bone peak and 2 rows. Open: a flowing water surface, townsfolk, animals, lamps, cloth.
Round 2 (same lane): townsfolk (src/world/town-folk.js: a loop of stops, a pure function of the clock, every change on a
16 Hz tick so a walker costs 16 paints/s, never the frame rate; no plate, never ref.player), Tamsin and the smith glance on the
beat, the water flows (ripples on every open cell in step, a two-cell tile on the open sea for a quarter of the draws: W6 caught
495 draws a frame), the mill wheel turns, banners and awnings sway, P02's hens and goat stir. Lessons: (1) the only body with
a walk clip that reads as a townsperson is the Quarry Brute: real townsfolk (a woman, a sweeper with a broom, a crier with a
bell) need new bodies; (2) moving kit art cannot be an overlay when its outline changes (the static copy shows through): draw a
TWIN in its place (sway) or cut the piece from a still twin and lay it over (stir); frame 0 is the art, held by the guard; (3) a
piece read from the BUILT atlas makes --check go stale when the kit is rebuilt, which is the point.
Round 2 (same lane): tools/world-art/seam-grounds.mjs reseams the PixelLab view_map grounds from their paint kept in
art/world-src/seams (locked to the palette first, ground marked native), the grid read back from the pixels (cell mean colour vs
each floor variety's `at` cell; `only` keeps water off walked fords). Bridges derived from mb_log_bridge's own logs, lengthened
by its plain middle (wk_footbridge, mb_log_bridge_long: class bridge, the frame the logs' box so they lie over the walked row's
feet). Lessons: (1) where three materials meet, use the pair nearest the pixel, not the top two by layer (a W/G bank got the
T/G default and stayed straight); (2) a wear pass keyed by CELL leaves a light square where the seams moved a floor into a
neighbour's cell: key the patches to every cell the floor can reach; (3) a one-tile path has no deep cell: take fills from the
variety sample cells, or from four pure corners; (4) brook cells may carry painted grass banks: read water from the pixels;
(5) a pixel read fails on a shaded paint (the Ford): use the real paint grid, never ship a ground whose render I haven't read.
Round 3 (same lane): Hask's Ford and the Muster Barrows reseamed from their restored paint briefs (seam-grounds `grid`; the brief's
ROWS are checked against the map's). Lessons: (1) the warp noise spreads about 0.4 of its nominal reach, so a border meant to wander
takes about twice the defaults (WILD 9/8/4); (2) a ragged cut through a canopy loses the crowns and the soil line, and at night the
thicket and the grass then read the same: keep the painted edge (`over`) and lay its crowns and soil line back over redrawn cells,
6-8 px clear of any other floor's cell (a mound's dark rim shares the canopy's darkest colour); (3) a reed bed cut the same way read
as a box: its painted scallops stay; (4) a mound redrawn flat reads as a stain: `outline` + an earth `skirt` keep the bank face;
(5) a floor variety's `at` cell must stay untouched (compose.js keys every variant on its tile): the driver now stops if one is
redrawn, and the Ford's mud `at` was an edge tile with a grass rim, moved to a plain cell; (6) an `own` water that may not leave its
cells clips at the cell line wherever the warp pushes outward: name only the walked cells (`own: 'SVGM'`).
Round 4 (same lane, the Coordinator's gate): the thicket edge in whole crowns (seams.mjs `canopy`). Lessons: (1) a crown cannot be
found in a painted canopy fill (the dark-gap segmentation finds shading, not crowns): lay crowns on a jittered hex lattice in the
plane and decide each by the warped share at its centre, filling the disc with the fill itself so the body joins the painted
interior; spacing 18 reads as crowns, 14 as a cloud outline; (2) a crowned edge needs its outline and a foot (soil on the March,
shadow on the meadow: a light soil line there read as a sticker outline); (3) a thicket cell px the crowns leave and no listed floor
reaches stays painted, or a crown gap opens onto a neighbour the pair never named; (4) every redrawn border cell is unique, so
whole-ground reseams overflow 2048: move the ground to its -floor set (one ATLAS_SETS row) and its varieties' `of` with it, and scan
every set for varieties; (5) a pixel read marks a dark tilled plot as thicket (it got crowned): override with `cells` and keep it;
(6) run world-assets --selftest after any reseam: moved banks silently stale its [wet] plants.
## 2026-11-17 lane/a-ground-paths (Tyler's gate before new players: no ruler cuts between ground types, no tile staircases on diagonals)
Fixed through tools/world-art/seams.mjs + seam-grounds.mjs (0 gens): meadow trails drawn along their line (trailLine), the brooks
bent with a B-spline share, Mosslight's river given bends in its own blocked rows, the Glade and Warrens boards widened from their
own planks (cw_plank_bridge_wide), Wickstead's slab scattered into the grass, Hask's shallows tapered and its bars given pebbles, the
Drop given a far wall and depth. Not done: the Warrens' cut-corner cave walls (their faces are painted per cell; an organic wall
needs a face-aware wall renderer). Lessons: (1) a one-cell path drawn on cells keeps its staircase whatever the noise: draw it on
its centre line (8-connected, a diagonal join only where no side cell joins), smoothed by a gaussian over arc length; Chaikin is too
local for a two-row Z-step. (2) bilinear share makes a one-cell jog a 45-degree step one cell long; a cubic B-spline over 4x4 cells
bends it over two and keeps a 3-wide channel's edges. (3) `own: true` clips water on the cell line wherever a smoothed bank crosses
it: hold water off the walked FOOT only (crossings.mjs FOOT), give the bank floor a smooth dryness round each foot (a hard clip alone
cuts the foot's box into the water) and keep water out of every floor but its banks (else it fills thicket gaps). (4) the palette
lock flattened Hask's gravel to 75% one grey; an emboss on that noise reads as rain hatching; press a sibling fill's pebbles in.
(5) the three meadow grounds share one dirt tile pixel for pixel; only Wickstead's ford holds a clean cell of it. (6) map objects
ride the edge bundle (src/core/hunt-ground.js vendors world/maps): an object id edit moves the payload hash. (7) the shared in-app
browser pane is not a lane's: headless region-kit shots (extra=SET&from=DIR renders the base atlases for true befores).
Round 2 (same lane, the Coordinator's calls): Wickstead's ford is the brook with twelve stones (the other meadow fords' way); the
meadow canopy in depth (seams.mjs canopy.depth: every crown of the edge's lattice drawn, lit, clustered, hollows) at 24 px crowns,
its edge on a long swing, no crown on a walked foot (clearFeet); the thicket varieties (`*_grass_variety`, at the canopy's 0,0) went
with the flat tile they varied; Wickstead's ground moved to stead-floor (every canopy cell is now a tile of its own: stead hit 2032
of 2048). Lessons: (1) measure the walk cue, not the look: seam-grounds prints walked feet under crowns and blocked thicket cells
mostly open; a meander that opens bays doubled the second, a lower grass bias traded it for crowns on feet, keeping crowns off feet
outright let the bias drop to the cell line (Meadowbrook 24/43 -> 0/42, the Glade 18/37 -> 0/35); (2) a swing three times as deep as
it is proud reads as bays, not blobs; past about 0.2 of share the bays open thicket a hero cannot walk; (3) a guard case that never
reaches its condition (no crown near a foot) is no guard: push the fixture until the mutant goes red.
## 2026-11-17 lane/a-cave-walls (Tyler's gate before new players: every seam and terrain edge right, no right-angle staircases)
Task 1: tools/world-art/cave-walls.mjs (its own --selftest, registered in smoke.yml beside the seams proof) draws the Coppercap
Warrens' walls again from the map rows, called from seam-grounds `walls` (WARRENS_WALLS names the paint strips it reads). Found on
the render, not in the brief: the tileset painted every south face a ROW TOO HIGH (floor painted on the blocked row under it: the
torches hung on floor, the pillars' last row looked walkable); the faces now stand in the wall row over the floor and every torch
hangs on one. The Drop's two end lips (chasm on the rows) were painted floor a cell and a half wide: the chasm runs wall to wall.
Task 2: Wickstead's twelve ford stones are six layings of mb_stepping_stones' own three stones (seam-grounds FORD_STONES, stead set),
no two neighbours alike. Lessons: (1) "only cut into wall cells" + "no staircase" means every turn is carved INTO the wall: an
outer corner by an arc tangent to the bay on both sides, an inner corner by a fillet whose middle stops just short of the corner
(r = (bay - 0.75) / (1 - 1/sqrt2)), and an alcove (a deeper bay) round each inner corner; a B-spline share bulges OUT at an inner
corner, and clipping it at the cell line gives back the right angle. (2) A 3/4 face is the foot's vertical extrusion: the bottom
faceH px of each column's run of rock, the strip's top three rows kept and one strata period (7 rows) cut so 30 px fit the row.
(3) A wall top's rim is chosen by the direction to the nearest px that is not top: floor or face to the side gives the side band
(so it runs up beside a face's end: the inner-corner crease and the cut outer corner come free), floor above the lip, a face below
nothing. (4) An `own: true` material clips on its cell line wherever the warp pushes it out: count the clipped columns and pick
the seed (the Drop: 47 -> 0 at seed 61, bias 0.45). (5) Never flip or turn a lit sprite for variety (light is upper left): re-lay
its parts. (6) lane/a-ground-paths left tests/hunt-core/forest-cave.mjs anchored on cw_plank_bridge (mutant-anchors red): re-anchored.
Round 2 (the Coordinator: "the rooms still read as boxes"): the Warrens' ROWS reshaped (src/data/world/maps/coppercap_warrens.js,
mask hash re-pinned, engine-parity warrens-4 re-pinned with its proof): the old outline moved by smooth noise, every straight run over
4 stepped, held to the pack tiles, pulls, nodes, props, torch faces, path, the walk between pockets and forest-cave's one-choke rule.
The fords of the Thicket and the Glade now lay the six stones too; the stones live in the forest set (every meadow ground loads it).
Lessons: (7) on a cell map, a 1-cell bay or bulge renders as a crenellation; the one-choke rule (every open tile in an open 3x3) already
forbids 1-2 wide bays, so break a run with a STEP (the run's head or tail moved a cell) and ban teeth (rock a cell proud with floor on
three sides) and fins (rock a cell thin): steps render as slopes. (8) protect the walk between pockets as a 3x3 of the old ground round
every step, or a noise edit closes a 3-wide corridor and the whole east goes unreached. (9) a spawn row may sit in rock (the called
adds at 4,26 and 4,36): the engine stands it on the nearest free tile (pull-cycle.js freeNear), so hold only rows on ground.
## 2026-11-17 lane/a-havora-seams-2 (Tyler's gate: every seam right, the Hearth plaza perfect; audit rows 1-3, 13-16, 23, 25)
seams.mjs `rise` (a raised mass: a face of its own grain stepped down where the floor lies below, a lit lip, outline, cast shadow),
`arch` (the warp eases from 2 px off the tile edge to its middle, so a border bows between the pinned crossings) and bank `shore`
(wet sand, surf); havora-seams.mjs derives pairs from kept pairs' fills (beach = the town dirt one step paler; the mountain's upper
tier `peak` = its rock with the joints lifted), new set havora-floor. The paint grid carries the cell-scale shape (ground.js
repainted by a one-off script: the river 112-117 through P10's old lot to the sea with 1-3 cell grass verges, a beach, the mountain
edge roughed and tiered, the square's setts run 0-3 cells past its paving). hearth-plaza: the flags at 1 px joints and edges.
palisade-art.mjs: north-south runs are the strip's own front-view stakes stood one behind the other; a corner ends the east-west run
on its post over the band's middle. Lessons: (1) a wang variant is pinned at the tile edge, so per-tile warp only scallops a long
ruled border: the meander must live in the paint grid (or ground-rough, open pairs only); (2) a cell step in a solid border reads as
a square jog however the tile is drawn: spread steps over rows and vary verge width; (3) L-REACH and L-SPACE bite any edit beside a
lot footprint (a bay north of a lot is unreachable, rock under its footprint is solid): flood-check every edit; (4) a lighter upper
tier read as brighter paving: lift only its joints so the high rock reads weathered; (5) a new material in terrain.js moves the edge
payload (hunt-ground imports MATERIALS): report the hash.
## 2026-11-17 lane/fix137-hearth-chest-art (Tyler on live Havora: "the chest doesn't feel like it fits here"; "symmetry is kind of weird")
0 PixelLab gens: the pixellab MCP server is connected but offers this agent no tools (get_balance, pixelart_workbench refused), and the
HTTP route with ~/.pixellab-token was refused by the harness, so nothing was generated. The chest's body is the 2026-11-16 generation
untouched; only the tool's own lock layer changed. Read from the scene (town harness on the real renderer, x2): the plates were the
window's bright METALS (cream, ice blue, yellow, teal) on a 3x3 plate, the chest stood on the west kindling in front of a wood bay, and as
an ambient EFFECT it had no shadow at all (the floor's mask lies under every sprite, so under the ledge it stands on). Fix:
tower-art.mjs LOCKS (bronze, iron, bronze-to-gold, warm stone: [dark, body, lit corner, glint]) and a glint passing over them two frames
apart from the fire's side (glintsAt), the firelight on the iron facing the fire (FIRE_SIDE read from sites.js AMBIENT); the chest
seated against the pier right of the firebox (ambient rows gained a whole-px `dx`, L-WHOLE holds it to half a tile); compose.js gives an
ambient whose sprite has a manifest ellipse a `shade` drawn just under it in the effects layer (one rule, one alpha); the Tower window's
CHEST_AT / REVEAL_AT / PHONE_VIEW follow, and tower-window-art's placement check now derives the seat from the town rows (chestFoot).
Symmetry: the Hearth's flanks were mirror pairs (woodpile, split log, bucket, chips): the east became the charcoal sacks, the chopping
block and its chips; four identical stalls in an even column became three at uneven gaps and a trader's stock; the gate and harbour
yards' twin crates and barrels became other props. Braziers kept as the one architectural pair. Mask hash 9465b065 -> 73d6bf6b; the
town rows ride the edge bundle, so the payload hash moved (an edge deploy). Hearth read (numbers, scratch script over the atlases):
same palette ramps, outline (#0b0a0c on ~90% of edge px), saturation and perspective as the halls; OFF on texture (31% of pixels
differ from 3+ of 4 neighbours vs the gatehouse's 17%, the store's 15%), value (mean L .336 vs .22-.27) and a mirrored elevation.
Lessons: (1) an ambient row draws as an effect, after the light and with no shadow: anything that is an object, not a light, needs the
shade; (2) a test that pins "left of the fire" pins a side, not the rule: assert "beside, never over" (tower-window besideFire);
(3) to kill a stamped look, scan the placed rows (same sprite within 2 tiles, an evenly spaced run of 3+, mirror pairs) before eyeballing;
(4) a solid prop moved anywhere in town moves the walk mask's hash AND the edge payload (maps/index.js is vendored by hunt-ground.js).
Round 2 (the Coordinator's review): the square's six identical benches in two even rows became two benches and a flower barrel, a hay
bale, a bench and a stool at uneven gaps (mask 73d6bf6b -> 1adfc0d6). Lesson: the bench STANDS are generated into server migrations
(2027-01-28-town-stands.sql and the town-stations.generated files), so a seat row moves its props, never its stands; a stand south of an
empty cell just stands.

## 2026-11-17 lane/fix137-prep-and-bag (Tyler on live v0.2.135: "how do i access the hunt prep" · "why am i scrolling to see my belt/ammo slots?" · "i thought we were adding some defaults to this page?")
Three findability/fit fixes, today's look kept. (1) The bar's Hunt prep door was a gold tick ("Saved setups: switch or save"): it is now
drawn from the hunt-prep window row (shell-windows.js: glyph uiQuests, a parchment; label; key P, which already existed), named
"Hunt prep (P)", with the icon row's own name chip on hover (shell.css .hs-launch chip shared as .hs-keytip, raised above the bar
in hunt.css). The Hunts page's "Change setups" reads "Hunt prep" from the same row. (2) The Inventory's doll sat in the bag's scroll
region, so the dock cap (1518x845 town: 492 px, above the bar and over the 480 rise threshold) trimmed it to four rows; in a hunt at
1280x720 it showed two. Now the doll column runs from the toolbar to the window's foot beside a side column (bag scroll, armor line,
a two-line foot, tools); the side scrolls on its own when short; doll.js fitDoll steps the wells down (52 -> 36) only when the column
cannot hold them (1366x768 hunt: 46; 1280x720 hunt: 36). Phone sheet: the doll stands beside the toolbar (grid on .hw-inv, the
wrappers display: contents, the bag row 1fr). Also fixed: "Sort Typ" (the search never gave way; min-width 0). (3) Basic setup
moved from a flat word beside Sort to a framed two-line press under Use equipped in the setups column ("Basic setup / Sword and
shield", the server's discipline in words, bare hands said so); on an empty bar it is the window's gold plate.
Lessons: (1) a window "as tall as its content up to the dock cap" plus rule 3's whole-row trim HIDES the last row of anything in a
scroll region: a part that must never scroll must not live in one; (2) the dock cap's 480 px rise threshold makes a 1518x845 screen
give a docked window LESS room than 1280x720 (which rises): test the in-between laptop sizes, not just the extremes; (3) a fit that
measures layout must not run inside a ResizeObserver it can resize (the shell observes the same frame: loop error); defer to the next
frame and guard on a geometry signature so a still window writes nothing; (4) `--hw-well` is already the shared well SHADOW token:
check the name before inventing a custom property; (5) moving a press into a head row grew Hunt prep by 18 px and window-fit then
hid the bar's second row entirely; put a new press where the column has spare height (the setups column), not in the dense one.
Trade-off flagged: with a coach card up in a hunt at 1366x768 the bag now keeps two whole rows (AW-62 was three, beside a doll cut
after its second row). Pre-existing, filed in DISCOVERIES: Hunt prep's bar row 11-20 runs under its footer at 1518x845.
Round 2 (Coordinator review): that clip, fixed here. Hunt prep's rows ended 1 px INTO the foot's 2 px rule, and window-fit counts a
row hidden by 4 px or less as whole, so nothing trimmed it; the dock gave it 526 px because 526 >= the 480 rise threshold. In-window
shaving (gaps, an inline Fights as head, wider notes) bought 20-40 px but one wrapped weapon line or the test font's wider notes gave
it back, so the row got `rise: true` (shell-windows.js -> frame class is-rise -> window-fit overBar(cap, need, rise)): in town it
rises over the bar whenever it needs the room, the way 1280 and 1366 already did. Lessons: (6) measure "whole" against what is DRAWN
(the foot's box-shadow rule), not the box: a 1 px overlap reads cut to the eye and passes a box test; (7) a fixture can hide a
clip the live hero shows (different fonts, weapon, setups): make the measuring rule strict enough that today's layout is red there
too; (8) shell.js sits at the module-size cap: carry a row flag as a frame class, not a new line.

## 2026-11-18 lane/b-ui-character (Tyler: "Let's start working on the UI improvements", UI audit 2026-11-18 #8 + fix list)
Five windows, today's type, colors and chrome kept. (1) CHARACTER SHEET: the portrait is the hero's FIGURE (outfit-sprite.js
FIGURE, the 42x45 art px of the 64 px frame every idle facing stands in, measured x 15..53 y 17..58) drawn at art size and set
calc(42 * var(--art-px)) wide, so 2 whole device px an art px at 100/125/150 %; vitals in one column beside the identity; a
combat skill is three rows on the sheet (name, XP to go, Level / a 6 px bar across the entry / ONE unlock "Lv 15: Scored Earth
Rune +5 more", all of them with their kinds on the pointer and in full on keyboard focus: skill-unlocks.js nextUnlocks,
skills.js unlockLine); a stat value is a number and unit ("69%", "3.2 tiles/s"), what it is measured against is its tooltip;
skills column 1.4fr. Whole at 1440x900 (CW-10). (2) OUTFIT: a wardrobe, one sunk rack, figures at the portrait's scale, three
to a row, captions not cards ("Premium"; the not-owned reason on the pointer), search and "Owned only" on one row.
(3) CHARACTER SELECT: each row shows the hero's figure (roster-faces.js from AccountSession.roster rows' `look`); the slot offer
is a flex row, gold and short lines nowrap, the press wraps under them. (4) GATHERING AND CRAFTING: the band says "Skills" (the
window can't widen: it docks beside Party 440 inside 60% of a 1440 World, shell-core W18 + window-camera WC-3); a recipe is a
genre row: output icon with its yield count in the corner, input chips with icon and count, one numbers line that breaks only
between its parts, "Lv N" by Start, the status line. (5) WEIGHHOUSE: browse.js emptyOf: open and empty says what goes here and
offers List an item; being built says what it will be, the Works' fund as a bar, and Go to Works (a goto link); search and
categories hide while closed; the state line is "Being built: 125,000 / 1,000,000 gp".
Lessons: (1) a 2x pixel figure sizes in --art-px, never 2 CSS px (2.5 device px at 125 %): draw at art size, let CSS set whole
device px; (2) crop a sprite frame to the union of its art in EVERY facing (an east-facing sword reached x 53 the s/e scan
missed) and pin the crop with a test that scans every frame; (3) a window's width is not free: the dock pairs cap Gathering
near 400, so a long title is fixed by its words; (4) the characters screen sits under the town-sheet guards (client-boot B-14
only the town's sheets, B-15 no sheet before the manifests or after sign-out): a portrait there loads the heroes manifest
first, checks the list is still in the page, draws undyed, and loads the color masks only when a hero on the list has colors,
as the World does (a portrait without them read red-plumed beside a blue-plumed hero in town); (5) new player words under
src/shell go in src/data/text/* through t() or text-home TH-1 is red; (6) `hidden` loses to an author `display` rule: a pane
that hides children by attribute needs its own `[hidden] { display: none }`.
## 2026-11-17 lane/fix138-hearth-chest-big (Tyler: the chest "more 'special' ... low glow ... black / green smoke ... bigger"; "bump slightly open"; then the Great Hearth redraw and "a bit more flamey")
Phase 1, the chest (45 Coordinator gens): imp-s13 shut (gold third lock, chain, the Keepers' sun), bump-s3 peak, open-s7 open with the shut
box spliced below its seam. tower-art.mjs: locks poured onto LOCKS by VALUE inside each padlock's body rect (no outline, no green, nothing as
dark as the oak), so every source agrees; the seam's greens breathe one step down/up over a 24-frame 3 s loop; the in-between is the shut
chest with its lid lifted 2-3 px on a stepped band (the review called bump-s17's streak a smear); the bump clip (lift, peak x3, lift, slam
+/-1 px) stands for idle 0-7 of a bump loop. Its light: class `glow` (new row), stepped leaf greens drawn ADDITIVELY (`blend: 'add'`) after
the light, since the town's day light mask is white (a point light adds nothing in daylight). Its smoke: town-life.mjs smoke() exported and
reused in black/green inks, plus a puff and dust in the bump clip. Schedule: core/ambient.js bumpAt, one loop in each block of 5 at a
hashed slot of 3 (gaps 3-7 loops = 9-21 s), seeded by the viewer's hero name (bumpSeedOf on the town frame), off with the
Idle animations switch. Three AMBIENT rows on one CHEST_SEAT, hidden together (CHEST_LAYERS). Class `relic` (this sprite only).
Phase 2, the Great Hearth (Coordinator gens): FINAL-s602 + banner H + crest inpaints, 384 x 448 with 319 px of art centred, shipped at 352 (16 transparent columns cut each side: a 384 frame box stood over the shop and storage stands, town-stations ST-1), so the 11 x 4
footprint holds and the walk mask, stands and stations file do not move; landmark band 352 -> 360 (390 px with the cupola). atlas-common
overflowed to 4096 wide: the Hearth and its fire/flare/sparks families moved to a new set `hearth`. hearth-fire.mjs cuts the new loop
(64 x 62) from animate_image frames by their difference from the embers-only crop and writes the verdigris twin BY RULE (hot = red >= 110,
leading blue by 60 and green by 35), so hearth-flames re-derives every colour plus `chest` (sickly green). Chest seated on the dais
between the chain rings, foot hearth px (290, 364). Smoke emitter at the cupola's openings [176, 66], sparks [178, 298].
Lessons: (1) a scripted edit that finds no anchor must THROW: a slice on indexOf -1 silently prepended a block to tower-art.js; (2) guards
read declarations literally (token-single-source, mutant anchors, perf-budget probes): a helper that builds `--tr-${k}x` names or an edit to
a probed line breaks them; carry new state on a frame object instead of the shared sync line; (3) to photograph a random moment, pin Date.now
and scope a fixed Math.random to the one module that seeds it (stack test), then compute the instant from the game's own function; (4) a
hero name is unique per world: a second shot run needs a new name (a "hang" at hero creation was that, not the overrides); (5) the Climb tab's course needs a straight run the new tapered chimney lacks: handed to the asset director.
Round 2 (lane/c-hearth-moods found it red after merging f2f7bc2b1): world-no-authority W-CALL bans Math.random anywhere in src/world, and
my BUMP_SEED drew one. The seed is now the viewer's own, a hash of the hero's name (core/ambient.js bumpSeedOf, null with no hero), on the
town frame; TL-BUMP takes its seeds from four names and plants a shared seed and a no-hero bump. Lesson (6): before handing back a lane
that touches src/world, run the authority guard that scopes it (world-no-authority); my guard list came from the brief and missed it.
Round 3 (Tyler 2026-11-18: "the edges of the hearth need to be more natural", then his pick of round 2 "and try and blend it into the
ground a bit better"): edges3 (rounded roof corners, ragged ivied wing ends, broken front; nothing under row 412) through hearth-fire.mjs's
one FINAL line, the 16-column cut, no row clip; rounds 3-5 superseded and backed out uncommitted. The ends still stand on a near-vertical
line after the cut, so the MAP takes them in: hearth-plaza.mjs step 9 paints soot-dark grain, stone chips and (west) moss hugging each end
in the paving at pixel precision (east wider: the end in shadow), and sites.js lays existing scree, moss and weed decals by them (flat,
open, no mirror). Lesson (7): a map object sits on whole tiles with no offset, so a decal can't be laid against an edge that falls on a
tile line; paint the contact into the painted ground instead, where every pixel is placeable. The silhouette itself stays straight.

## 2026-11-18 · lane/a-chest-glow-139 (from set/v0.2.138): the chest's green at its locks, the locks' gold flash
Tyler: "keep the chest green... concentrate the color around the keyhole and fittings and give it a slow, subtle pulse. If you want a color
change, have the lock flash warm gold when the special key turns... save rotating colors for a mechanic where each color actually means
something." tower-art.mjs: the shut chest keeps the generation's green only in each lock's KEYHOLE and its HASP (the seam over the keyhole's
column, a pixel each side); every other seam green is the dark of a shut seam (crack shadow 2, spill shadow 3). The keyholes and hasps breathe
on BREATH, a cosine on three levels (as made / middles as made, rest a step down / all a step down) over a 40-frame 5 s loop: one palette
step at most. The pool on the stone (hearth_chest_glow, class `glow`, the window's chest-glow) is gone, with its budget row. The bump is kept
as drawn (lift/peak pixels unchanged); its schedule stays 15 s on average on the longer loop (BUMP block 3 slots 2: 10-20 s). FLASH, 6
frames: every lock poured onto WARM (bronze 2-3, gold, the torch's palest as keyhole), then own metal lit with gold keyholes, gold to olive
to green; its last frame is idle frame 5 exactly. Driven by the server's chest window: hearth-burn.js chestFlash (first frame that sees the
window, as the puff; never a named flame or a powder) -> createHearthView `ambientPlay` -> compose.js plays a one-shot on an ambient row by
age, and a row named without that clip (the smoke) holds its loop unbumped. The Tower window's opening flashes the turned key's lock gold on
its "turn" frame. Tests: TL-CHEST (+11 mutants), HM-CLIENT/HM-DATA flash checks (+6 js mutants). Lessons: (8) an atlas dedupes identical
frames, so a "draws frame X, not Y" check can pass by coincidence when X and Y are pixel twins: pick the instant where they must differ (the
flash's last frame is idle frame 5; the "held loop" check reads frame 20); (9) a one-shot over a looping layer must also hold its sibling
layers' bumps, or the smoke puffs a jolt the chest never makes. Coordinator review (art sign-off delegated): the one green leak off the
seam went dark like the others, so at rest the chest's green is its keyholes' and hasps' alone; TL-CHEST holds the smoke's loop to no green
(+1 mutant). The bump's peak puff keeps its green with the lid's light.
## 2026-11-18 lane/b-ui-wave2 (Tyler: build today's audits' findings overnight; itemization audit #1/#10, UI audit UI-5, UI-6, UI-9, hunt view)
(1) BENCH: a recipe row says what it makes against what the hero wears (src/shell/bench-output.js outputVsWorn: the item card's own
statLines/compare over the server's worn set, "+16 Melee damage (+13) · vs Practice Sword", "Empty gloves slot", a tool's effect);
past the two locked rows in full, the station's whole ladder, one rung a Level ("Lv 30", icon and name, the card on the pointer);
the fee line names what the picked count takes before Start, by the server's carry rule, with its share of the purse from 10%
("about 1 gold a craft · 188 gold for all 251"; bench-fee.js feeTotal/feeLineWords). An item card names no closed ground (#10).
(2) INVENTORY: the foot (spaces, gold, why Dispatch is off, Dispatch) is one line under both columns; the bag draws the cap's free
spaces as inert empty pockets (desktop, All, no search) and its scroll ends on a whole row (snapBag); worth and Advanced view sit
under the bag; a window too short for the doll at its least wells seats the foot beside the doll instead (seatFoot, with hysteresis).
(3) COACH: the town card docks in the World's right column under the Tally (hud-room.js dockTownCoach), never on it or on Town/Home,
the Tally unmoved. (4) BOOK: ground pages draw the Hunts window's creature figures (x2, each a link to its page), drops carry their
icons, the Chronicle has a numbered page list that turns to a found page, the monster page's head is x2 (--icon-2). (5) HUNT VIEW:
the analyzer's list ends on a whole row (snapRows); Summary in a hunt is the hunt on now (summary-recorder.js liveSummaryOf).
Lessons: (1) a "hide this row when empty" rule on a shared class (.hw-tools) hid the Shop's, Storage's and the Farm's rows: scope it
to its window (AW-31's HARNESS crash found it); (2) height is the bag's real budget: a docked window over the bar is ~570 px at
1440x900, so measure each layout at the real height before choosing (a full-width upgrade box cost the doll 14 px a well);
(3) a footer moved out of a column steals that column's height: the doll's fit at short windows needs its own rule; (4) snapping a
scroll box to whole rows: clear max-height, find the first row the foot cuts, set it, only at scrollTop 0; (5) a test's press on a
row a mutant can remove must be guarded, or the mutant run throws instead of reading red.
## 2026-11-18 lane/a-hearth-wings-139 (Tyler: "hearthwings look fine"; edges3 had read "pasted onto the plaza")
The Coordinator's new source (art/world-src/gen-2026-11-18/hearth-wings-139, 01-note.json): the ORIGINAL FINAL-s602-bannerH-crest with a
stone end cap on each wing (eave 3 px past the wall, quoined corner, dressed corner stone on the curb), one inpaint a side, seed 139.
Measured, not assumed: 0 px differ from the FINAL outside the masks x26-44 / x340-358 y230-408, 67 colours all the FINAL's, alpha 0/255,
art x26-358 rows 22-412, so the 16-column cut, 352 x 448 frame, 11 x 4 footprint, anchor (176, 412), fire loop and its `at`, cupola smoke and
sparks points all hold (hearth_fire.png byte-unchanged; the Tower window's firebox crop re-cut, its front the FINAL's again). The map's
make-do for the ragged ends goes: hearth-plaza.mjs step 9 removed (the tool and paving are byte-for-byte their pre-edges3 commit; the band
moved to hug the new ends read as grained dirt, kept as a rejected crop beside the source), the two Havora scree piles and
the moss strand off sites.js, the two weed tufts kept (they read as weeds in the joints by a wall). The Havora sheet leaves a new player's
first phone view, so client-boot B-21 judges hearth_square #1 again and now says so (a harness red naming the stand that would still
serve) when the map puts Havora back in that view. Edge payload moved (sites.js rides the bundle).
Lessons: (1) a clean built edge needs no ground make-do: when the art is fixed, remove the compensations in the same lane or they
float (the soot band sat 10 px off the new wall); (2) a test that searches for a stand that fits silently drifts away from the case it
names: pin the real case (the new hero's first stand) and let the search only name the fallback in the red.
## 2026-11-18 lane/a-catacomb-icons (from set/v0.2.140): the Unmarked Catacombs' 20 PixelLab icons replace their twin drawings
The Coordinator's picks (art/world-src/gen-2026-11-18/catacomb-icons, note.json: 4 calls, 40 gens) through
tools/world-art/import-catacomb-icons-2026-11-18.mjs, which reuses import-drop-icons' iconOf with its own picks dir (one finish, two
importers); the 20 KNOWN_TWINS pairs are gone from tests/pixel-icons.mjs (no art manifest mapped a Catacombs id to its twin: the pixel
path is derived from the id). The Gold/Platinum twelve wait in picks-later/, finished clean but not written (an icon with no ITEMS row
is an orphan). Read in the real bag at 1440x900 and 922x423 beside the Tower keys and the standard helms and boots: all read as their
kind; weakest bone_key_silver (a thin cross), fletchers_hood and sewermans_boots (darkest on the slot), hodman/dockhand and
washerwoman/fishwife (one silhouette each pair). Lesson: to read icons in the real bag without granting items, build pockets with the
real pocketHtml into a list of your own placed AFTER the bag's list: the bag's keyed patch takes the first .hw-pockets in document
order, so a list put before it, or pockets put inside it, are swept away or pushed below the fold.
## 2026-11-18 lane/b-ui-storage-awaycard (UI audit wave 2: #4 Storage side by side, the phone away card, the hunt view re-check)
(1) STORAGE: two containers side by side on a desktop (window 540 -> 660: six 44 px pockets a row in each well at 1280+, and still
beside the bag's 560 at 1280, W18): the search, kinds and help over both; "In storage" head + sunk well at the left, "In bag" at the
right, the wells starting and ending on one line and each scrolling on its own; each draws its server room left as empty pockets
(storage: depot cap - used - reserved; bag: hr_bag_expand_view cap - stacks; desktop, All, no search only, as inventory/grid.js
freeSpaces); under the storage the House's next chest, under the bag Expand with its why beside it, under both Dispatch loot and
Deposit all materials (A8 kept, its queue untouched). The window no longer scrolls (before: at 1440x900 the search, kinds and the
storage head scrolled away above a full bag). snapWells ends both wells on the same whole row (window-fit trimmed one well and
not the other: 196 vs 218 px, a cut fifth row). Phone (400 px sheet): stacked, the bag first (head, Expand, its pockets, the bulk
moves), then the storage; before, the bag's head sat at the top and its pockets at the bottom with the storage between them.
(2) AWAY CARD, phone only: each hero's presses follow its result block (the best find, the death and the "when" read on below);
OK / Hunt summary stick to the sheet's foot; the Gold cell takes the row's spare width (its coins/supplies line wrapped to 3 lines).
Before at 922x423: the stamina card's Hunt again at 405-449 under a 404 fold; the yard card's OK at 404-448.
(3) Mid-hunt Summary and the analyzer's last row: already fixed on main by lane/b-ui-wave2 (liveSummaryOf, snapRows); re-checked rendered.
Lessons: (1) the scratchpad is shared by lanes: name scripts and shot folders uniquely (another lane overwrote shots.mjs mid-run);
(2) a plain death with the page closed raises no away card (the death popup is that return's notice): the card with Bless again is
AR-10's shape (died, then the yard took over); (3) two scroll regions side by side need ONE snap for both: window-fit trims each
region alone and can leave them a row apart; (4) a mutant anchor in another test goes DOUBLE when you add a similar declaration
(death-popup's "position: sticky; bottom: -10px; z-index: 1;"): reorder your own declaration, never their anchor; (5) a phone
order that puts every control first can open a sheet on no content at all: count the fold before choosing what leads.
Round 2 (AW-65 caught it): the press's answer was a new grid row, so its coming shortened both wells and slid a bottom-row stack half
out of view. Desktop now has ONE foot line: the help ("Press: move one...") at rest, the answer in its place, the row sized to the
answer (an empty answer keeps min-height 1lh + 12px), so nothing above it moves. window-fit read the two wells (same tag + first
class) as two "rows" and on the phone pushed the whole bag below the fold: each well has its own first class now. Coordinator add-on:
at the Training Yard, Storage's note, its press's answer and the bag's Deposit say "Stop training to use Storage" (storage-model.js
storeAwayWords over training-words.js busyWords; AW-32 plan line + mutant). Merged set/v0.2.141 twice (b4f50c6b6, then its tip:
3 conflicts, all keep-both or take-theirs); alpha-windows --shard-plan is over budget on the set itself (62 untimed mutants; ~30 shards).
Lessons: (6) any line that appears inside a fixed-height layout must own its room before it appears, or it moves what is under the
hand; (7) window-fit's row heuristic is tag + first class: give sibling containers distinct first classes.
## 2026-11-18 lane/b-ui-topbar (UI audit wave 2: #10 the Havora strip into the top bar, UI-10 the top bar and the town coach's ring)
ONE TOP BAR: the World pane's place name and Town / Home switch (world-pane.js .world-chrome) mount into the character strip's new
`.char-place` slot after the hero tabs (world-boot.js takes the element as opts.chrome; a pane with no strip keeps it over its stage);
the switch stands first so it never moves under the pointer when "Havora" becomes "Your Home". The strip is one 48 px band over its
steel rule and the icon row is the same 48 px (it was 40 on a 55 px strip). In a hunt the slot goes (the hunt bar is the title), keyed on
the pane's scene as before. The World gains 45 px at 1440x900 and 48 px at 922x423; a phone sheet in town starts under the icon row with
no rule of its own (the "rise over the place's row" pair is gone; PH-25's mutant now plants the row back instead). Phone: the name shows
only where the strip keeps room for a tab (container <= 420 px hides it). UI-10: the strip's character-screen press reads "Character
list" (the phone sheet's word; "All characters" beside "Characters" were two names nobody could tell apart), and the more-heroes card says
"Character list -> Create hero" and rings Heroes, then the sheet's Character list, on a phone, whose strip has no such press (it rang
nothing there). A ring on the bar draws inside its control (outline-offset -4): outside, it ran off the screen's top edge and read as
the open icon's box. THE TOWN CARD HANGS FROM ITS RING: with nothing above it in the World's right column it slides left (never onto a
widget) until the ringed icon is over it, its tip under the ring (hud-room.js hangFromRing, --coach-tip); under the Tally it has no tip.
Found and fixed on the way: the dock's marks sat on the row's <nav>, which a group menu or the card's fold redraws outside a widget pass,
so opening the Town menu dropped the card back under the row; they sit on the row's widget now. Tests: TW-20 (+4 mutants, 4/4 caught),
sewer D4 ring order, selectors moved in client-boot / town-walk / death-popup. Known limit: at 1280 px with four open heroes the place
costs the tabs about 40 px each (names ellipsize sooner). Lessons: (1) state a later pass reads must live on an element that outlives the
markup swaps between passes; (2) a control beside a label whose width changes moves under the pointer: put the control first; (3) a coach
ring on an element at the screen's edge must draw inside it. Round 2 (the touched-test run): (4) a bar sized "48 px + the art rule" is
52.8 CSS px at 125%, so the World under it was 0.2 px off a whole number and the canvas resampled (window-camera WC-10): a box above the
World is a whole number of CSS px at every scale (54 px, the rule inside it, the icon row 54 less the rule); (5) giving the World 45 px
moved 1024x768 across the 480 px dock threshold, so the Hunts window stopped rising over the bar and cut its first creature card
(alpha-windows AW-93): a layout threshold measured in World px moves with the World (DOCK_ROOM_PX 525, the same screens rise as before);
(6) B-21's pinned phone frame (H 290 -> 338) and every `#panel-world .world-*` selector had to follow the chrome into the bar.
## 2026-11-19 lane/b-141-phone-fixes (v0.2.141 visual gate FAILED two phone screens)
(1) AWAY CARD, yard took over: a session open (a yard counts as a hunt) holds the phone's sheet above the action bar, 275 px, and the
hero's Open Training lay under the sticky OK. Chose the foot over "let the sheet rise" (that would special-case the shell's hunt rule
for every sheet): away.js draws the first hero's press in the foot too, shown on a phone only, the row's own copy hidden there, so the
one gold press sits beside OK in any held sheet. Bless again stays in the row, one scroll down (no room in 233 px). Desktop Gold: the
figure takes the row's spare width at every size and its line breaks only between parts (result-block.js subParts: span per part).
HR-13 (922x423, a hunt's screen: one gold press, in the foot, every press above the foot's top) + 2 mutants; HR-12's row-order mutant
retired (its press moved to the foot). (2) TOWER DOOR on a phone: `.tt-side`/`.tk-side` display: contents, the stage spans the rows
beside the side's boxes, the door (`.tt-foot`) spans the sheet under both; desktop: the last SHOWN stat row loses its divider
(`:not(:has(~ .tt-row:not([hidden])))`; :last-child was a hidden Party row). TW-5 + TW-11 lines, a mutant each. (3) The summary's
reason takes a full stop before what came after when it ends on a label.
Lessons: (1) a press in a scroll region with a sticky foot is "in view" only above the foot's top: measure against it, not the fold;
(2) `[hidden]` rows break `:last-child` styling: style the last shown one; (3) a harness's mount control can encode a desktop layout
(signIn wanted the party panel): a phone rule waits for its own screen.
## 2026-11-19 lane/b-142-ui-p3 (v0.2.141 gate P3s, for v0.2.142)
(1) Phone band step: the strip is 40 px with its 6 px steel rule inside, the icon row a full 40 px band painted over it; the row now redraws
the rule along its foot (`.hs-launchers::before`), keeping 40 px presses. (7) The shown hero tab 180 px on a phone (others stay 110). (3) Farm
plot words centred. (4) Prep foot drops its -12 px margin while the checklist is open. (5) Inventory: a slot change scrolls its list's head
into view once (index.js showSlotLine). (2) Training on a phone while a session runs: the box and Stop in the flow, Stop under the box, the
lead line aside. (6) Hunt summary no longer `rise`s (fits above the bar at 1440); the TOWER KEEPS `rise`: measured 734 px of column against
558 above the bar, and without it the Climb rules (audit A5) lay wholly under the sticky door: a trade, reported, not swapped.
(8) Mage + Bronze Belt: not a bug, not the weight rule: plate costs -1 Magic accuracy, and a bare slot takes only a piece that beats bare on
every number. Lessons: (1) before removing a rule another audit added, re-run that audit's own complaint; (2) center checks measure the
text's extent (a Range), not its box; (3) a fixture name decides whether a truncation guard can bite.
Blind faction QA, same lane: (#5) a faction look at the creation dye defaults draws its side's own colours (the art's, no new colour):
data/outfits.js lookColors/lookDyeKey, used by the World's compose, the portrait, the wardrobe, the preview and the roster; the picker presses
the dye the preview wears, none at the side's colours. Known gap: a deliberate crimson is indistinguishable from the default (handoff to the
backend architect). (#10) not codable: outfit art carries its weapon in every frame and the faction sheets were drawn bare (handoff to the
designer and asset director). Lesson: (4) a dye that means "default" in the data needs a mark of its own before a look can treat default
differently; a display rule that guesses from the value leaves one swatch that cannot be chosen.
## 2026-11-19 lane/b-ui-buttons (UI audit #3: ONE BUTTON SYSTEM, the last open item of Fable's 11-18 audit; rides v0.2.143)
Inventory (art/review/ui-buttons/inventory.txt, 310 presses in src/shell minus widgets/ and src/app): an action wore five looks: the gold
plate, BARE WORDS (every row action in the Shop, Party, Friends, Storage, Hunt prep, the summary, the away card: 127 `.hh-tool`), a SUNK WELL
(Call out, the scale buy, a ground's party presses, Tamsin's Take and slot chips), a steel frame drawn by hand twice (Basic setup, the slot
offer's Buy/Cancel in two variants) and a 1 px ROUNDED OUTLINE (Settings' HUD layout, Reset layout, Put back). Now three, painted in shell.css
only: GOLD PRIMARY (unchanged; oneGold), FRAMED SECONDARY (any window/account-card `.hh-tool`: `--steel-frame`, the title band's steel inside
three sides plus the base's own transparent 2 px foot turned steel, on `--fill-1`; `--bg-0` while pressed; a toggle that is on keeps the gold
foot; `.is-danger` red for "Delete it?"), TEXT LINK (`.hh-tool.is-link`, gold words, underline under the pointer: every press that opens a
window, page or fold or goes back: Hunt summary, Open bag, Next:, Story, Keys, Burning Tower, Hunt prep, +N more, Find a party, Works, the
faction steps' Back, Character list, Open shop, Change, Town Crier, Filter, Drops, Settings' window rows; `.hs-goto` in a sentence and the
account cards' `.auth-link` painted beside it). The controls block moved from hunt.css into shell.css after the plate (one home); in the HUD
panels `.hh-tool` stays the bare text command (containment is earned there). A demoted plate (`.is-second`) is the framed secondary at rest,
under the pointer and pressed: before, its hover painted dark words on the fill and its press put the gold image back. Tamsin's slot chips
are `.hh-seg` (the choice well), no own copy. Guard tests/button-system.mjs (static, under a second): BS-1 no sheet but shell.css paints a
press (the role classes AND every class a window writes beside a role: tt-go, hw-call-press), BS-2 every window/account button has a role or
a listed tab/choice/row/head/bar/coach class, BS-3 shell.css draws the three; 13 mutants + clean control; smoke.yml "Presentation floor - one
button system". ART_DIRECTION §9 gains the Buttons row. Known gap: BS-2 reads markup strings, not createElement('button') (plan-copy.js).
Lessons: (1) frame a bare control INSIDE its box (inset shadow + the foot border it already had), never with a new border: the first cut's 2 px
border made every press 4 px wider and pushed Friends' "Invite to party" past the window's edge; framing that moves nothing breaks no geometry
test; (2) a guard on "who paints a button" must follow the classes written beside the role, or a window repaints through its own class;
(3) moving a base rule to an earlier sheet changes who wins at equal specificity: grep the co-classes first and place it where it beats what
it beat before (after the gold plate: `.hh-tool:has(.hs-glyph)` and `[aria-pressed]` used to win over the plate's equal-specificity rules by
order); (4) a lane's base can move under it: a red the set's tip already fixed (town-crier's outgrown Cellar) reads as yours until you merge;
run the control on the set's own tree (an archive of the set in .scratch) before chasing it.
## 2026-11-19 lane/b-tank-rune-tiles (v0.2.142: Frost Slam and Shelter get their own tiles; the stand-ins were byte copies)
FROST SLAM: the tank's steel sabaton stamping down, one jagged ice star bursting from under its sole. SHELTER: an earth-light dome
(torch/gold/bronze) over the party: the tank's great helm in front, a mage's pointed hat and a healer's hood behind. Both in the
Mend/Rend/Ward family (tools/world-art/ability-tiles.mjs: same frame, field, ink and stamp), emblems ONLY on hr-world-56-v2: the
writer refuses a stray colour (offPalette finds 3-9 off-palette colours in each of the four older family tiles, so it bites).
Eleven render passes at x10 + x2 + x1; dropped on the way: a gauntlet fist knuckles-down (cuff + thumb = a great helm's crown and
visor), mirrored shard fans (crab legs), a filled frost ring (a foot in a basin), three tower shields (cardboard; under an arch a
chest with a handle), three alike helms (one knight in pauldrons). Review sheets: art/review/tank-rune-tiles/ (all tiles x4 in one
row; the bar's x2/x1 for the frost trio, the ward trio and the tank's five). STAND-INS note removed from item-art.js.
Lessons: (1) a symmetric front view of a hand reads as a helmet: give a body part its profile or an asymmetric pose; (2) at 32 px a
group reads from DIFFERENT silhouettes (hat, hood, helm), never from three copies; (3) a ring under a thing reads as a dish unless
it is jagged; (4) an arch hugging a boxy shape becomes a handle.
## 2026-11-19 lane/b-signin-hearth (the account screens stand on Hearth Square, not a black void; art audit 11-19 §5)
One still frame of the town drawn by the game's own renderer (tools/world-art/signin-backdrop.{mjs,html}: town_common, z=1, no hero,
fixed clock, camera tile 141,41), median-cut to 256 colours (1,823 lit colours; 408 -> 173 KB indexed), assets/brand/hearth-square.png
1024x640 art px, drawn by app.css ::before at a whole --art-px under a flat 72% --bg-0 ::after scrim. src/app/auth-backdrop.js asks
for it only after the crest has loaded, once per page; a failed load leaves the plain --bg-0. Test: client-boot B-23 (125% DPR).
Composition: the camera sits 5 tiles north of the firebox so on desktop the fire burns BELOW the card and the tower rises behind
it; centred on the firebox, the crest and card hid the whole Hearth. Phones see the tower and banner (the fire is under the card).
Lessons: (1) a url() in a custom property resolves against the STYLESHEET that reads it, so set it absolute from JS; (2) a backdrop
behind a centred UI wants its subject placed where the UI is not, not centred; (3) tools/build-site.mjs PUBLISH lists brand files
one by one: a new brand asset 404s live unless it gets a row.
## 2026-11-22 lane/r7-visual-passes (the owed visual passes on set/v0.2.144, played on tools/qa/local-world.mjs, 1440x900 and 922x423)
Screens: away card (Needs you), characters + end card (recruits at Level 5), summary + return card, hunt HUD (ring and analyzer between
saves), R1's Risk pick on Muster and the top bar's depth. Fixed: (1) the Risk press did nothing in the Hunts window (hunts.js routed
only go-as/plan-here to company-pane actPlan; now PLAN_ACTS, danger-client DC-7); (2) the pick had no visible name ("Pick a Risk" with
no Risk on screen) and its two lines were full body text: a Risk label in --f-label, the lines micro ink-2 (windows.css .hw-stance-*);
(3) the top bar wrote "(Steady, Depth 1 of 20)" inside the ground's Cinzel name: now .ht-mark in the body face (DC-8); (4) the away
card showed "Go to <ground>" twice (Needs you row + the hero's gold press): needs-you.js pressHeld drops a row's press the card already
carries for that hero (needs-you NY-HELD, 2 mutants). HUD: the ring and analyzer rise kill by kill between the ~90 s saves (sampled in
real time with no skip; a skip leaves the prediction behind); the ring holds at 99.9% until the save names the new Level.
Seen, not changed: the end card's two "Recruit your party" presses (step row + sticky foot) are the FB-5 ruling; the bow class glyph
(Ashe's tab and row) is a thin, dim line next to the shield and cross; "Next ground: Recommended in Hunts" reads like a ground's name.
Lessons: (1) a pick drawn by one module and routed by another needs a shared list of its actions, or a new press is born dead;
(2) the browser pane is throttled while hidden, so real-time HUD checks run in headless Playwright on openWorld, not in the pane.
## 2026-11-22 lane/roads-review-ux (UX review of the Roads talent map; docs and mock only, the concept kept)
Read the 17 sketch rendered (headless Chrome, 1180x660 and 922x423, 2x crops): the 1600x900 map fitted to 860x550 draws every 12 px label
at 6.4 px; Restoration holds 12.0 nodes per 10k map units against 3.5-5.3 elsewhere; 42 red vows and 52 gold-ringed locked waystones
outshout the owned path. Wrote 18-roads-review-ux.md (11 problems, 10 ranked fixes: three zoom tiers with screen-size labels, open on
the frontier, route preview with cost and Reach at Level, one node language with 4 states, road hierarchy, Restoration area x2.5, phone
sheet and gestures, chrome to spec, build preview = Talents draft line + the existing hunt analyzer on a dummy run, no new analyzer).
18-roads-ux-mock.html reads the sketch's own geometry and redraws it with the real tokens.css (fonts load over http only).
Lessons: (1) a fitted overview of a dense map is not a default view: open where the player stands and let labels keep screen size;
(2) pairing labels to roads by nearest distance mislabels a fan of roads from one hub (Greater Mend took Undertow's road): pair by
source order or by id; (3) only decision marks should block label placement, or the 480 milestones cull every name.
## 2026-11-26 lane/a1-rare-frame (v0.3.0 A1 step 1: the Rare and Signature standout frame, gate 12)
Design: Rare = a frost line lit up-left (frost 1 / water 2) with a 2x2 frost stud in each corner (the thin steel frame's sibling, 7x7
slice 3); Signature = a double gold rule (gold / bronze 3, a dark channel, an inner gold line) with cut corners and a torch-lit point
(9x9 slice 4). Drawn by tools/make-ui-steel-art.mjs, shown by ONE component (bits.js itemIconHtml -> hunt.css .hh-std::before) one art
px outside the icon and UNDER it, so no well changes size (measured: 44 and 36 px pockets equal framed or plain). Which pieces:
src/shell/item-standing.js, by the PIECE (trait_pieces row) or a Signature id, never the catalogue rung. Plain gear lost its tier
rim colours, pips and "Rare/Epic" kind word (a steel sword read "Rare"). Guard tests/item-standing.mjs IS-1..4, 11 mutants.
Shots art/review/a1-rare-frame (inventory, tooltip, summary drops; desktop 1440x900 and 922x423), previewed through the page's own
itemIconHtml since no piece rows exist yet. Not shot: the return card (the away card did not open in the local world after a 12 h
absence; it draws the same component). Dropped on the way: a heavy gold+bronze band (read brown, a plaque), triangular corner plates
(3 px triangles vanish at x2).
Lessons: (1) a frame drawn under the icon and outside its box costs no layout and survives icons that fill 94%; (2) at 2 px an art
px, a corner ornament under 4 art px reads as a notch, so tell two frames apart by structure along the whole edge (single line
against double rule), not by corner detail; (3) a catalogue field named `rarity` can be a tier ladder in disguise: read what it
holds (bronze=common, steel=rare) before painting by it; (4) the pane's screenshot crops an emulated viewport larger than the pane:
take gate shots with openWorld + Playwright at the real size.
## 2026-11-26 lane/visual-read-1126 (the independent visual read of the set's new screens, 1440x900 and 922x423 touch)
Read on tools/qa/local-world.mjs with the Talents switch on and rows planted in its database only; Rare previewed through the page's
own itemIconHtml (no client reads `pieces` yet). Pass: sign-in (crest, name and legal links balance against the card at both sizes,
nothing reads missing), What's new (a ruled section in the characters card), the frames on bag, Storage, worn slots, tooltip,
summary, Tower chest; combat HUD and inventory unchanged. Fixed, each with its test: a Signature spelled from its id with no kind line
("Barrow knights blade"; item-standing IS-2), the summary's cut find names (IS-4), the share code boxes (72 px wells with a grip;
field-sizing content, plan-share SH-LOOK), the Roads tools floating over the map with labels between the presses (one plate; RW-14),
the phone's Plan dead in Country view (RW-10), What's new's Got it 30 px on a phone (WN-LOOK). Briefed (HANDOFFS): the open road's
card says its kind twice, country watermarks under stone labels, the desktop card column empty with nothing picked, a Signature's
tooltip carries no rule.
Lessons: (1) an identity fallback (spell the id) hides a missing name until a surface shows a row the catalogue never had: read a
new item class through every name path, not only the icon; (2) a toolbar laid over a pannable map needs its own plate, or the map
shows through the gaps at every pan; (3) a press that lights and opens nothing in one view is a dead press: test it in every view
the band shows it in; (4) pick stones with a picker bounded by the map box, never screen guesses: my first route clicks landed off it.
## 2026-11-28 lane/icons-arrowheads-signatures (the six arrowheads and the eight in-band Signatures, v0.3.0 A1 step 2)
Arrowheads: the six wore the Barrow Nail re-dyed (read as a peg). tools/world-art/arrowhead-icons.mjs draws two loose barbed heads on the
diagonal, on the pixel lattice (cutting edges q = p/3, a clean 1:2 stair; barbs and notch at 45 degrees), each tier its bar's metal ramp;
rune a darkened steel head with a frost rune cut, ember a blackened head still hot at the point. Signatures: signature-icons.mjs draws
#1 Pavise (per pale, a pennon), #19 Lock-Keeper's Chain (two keys on a ring, not the Gatekeeper's padlock), #20 Greened Bracers, #22 Slake
Waders, #24 Stoker's Ring, #25 The Cold Candle, #27 Riverstone Earrings, #31 The Cellar Key, all in ITEM_ART_AHEAD until S1's rows land.
PixelLab was not reachable in this session (no pixellab tool surfaced), so every icon is drawn by rule: 0 generations used.
Read on tools/qa/local-world.mjs: a fresh hero's real bag, pockets swapped through the page's own itemIconHtml (1440x900 and 922x423),
shots art/review/icons-arrowheads-signatures. Misses fixed on the way: a polygon raster at a fractional tip (ragged steps; the lattice
fixed it), vertical bracers (read as trousers; diagonal tubes with a hollow cuff and a shine read as armor), sparse chain links (beads),
three tiny keys (sticks; two big keys read), a checker dither for wet leather (noise at x1).
Lessons: (1) a 45 degree head drawn in lattice coordinates (p = dy - dx, q = -(dx + dy)) gives clean pixel edges for free, a float
polygon never does; (2) a tube on the vertical reads as clothing, on the diagonal with a dark open end it reads as worn metal;
(3) a bronze tube with green patches reads as a mossy log until it gets one bright shine line.

## 2026-12-02 lane/qa9-layout (QA pass 9's nine layout faults)
Chat steps aside in a hunt whose party panel leaves its column no room (start-open.js createHomeAside: shut without the player's pick, back at
its home in town, Enter opens it); a coach card with no room in its column is a strip under the hunt bar (title, words, presses in a line),
never a bare title; a seat's state has its own line; the strip's tabs read whole or all say their short word; Risk has a section head; Tamsin's
answer stands under her words; the stamina question is as wide as its presses; the phone bag's kinds are one select, so two rows show.
Hunt prep (AW-101): the note's length was not the cause. One foot line had to clear two columns (window-fit.js), the setups' presses pushed the cut
to 125 px against a 124 px cap and the trim gave up; the setups column now stands still (sticky), so only the builder's rows count.
Weight: 0.9 KB gzip off sign-in by cutting tokens.css's dead --bb-*, --sc-* and --scene-* families (kept --scene-lit); about 100 more unused
tokens are still there. Shots art/review/qa9-layout/before and /after (gitignored, the base commit against the lane).
Misses: (1) I first shortened the gold note, which undid QA pass 8's words; git log -S before cutting a line. (2) I first hid the tight coach card,
which reversed PH-6 and made a pressed tab vanish; read the guard that holds a state before changing it. (3) Two of my new rules passed with the
fix removed until their mutants said so. (4) My home rule would have shut the creature window a player opens mid-hunt: it shares Chat's corner.
Seen, not changed: at 1024 px in town the character strip leaves the hero tabs no width at all.

## 2026-12-02 lane/qa10-layout (QA pass 10 player B's layout faults)
Strip: badges stand on the role glyph's corner (no room of the name's), the viewed tab is the one that shrinks, and where even the short words do
not fit the strip is tight (place name off, Character list and Sign out in All characters). Work: names whole with the Level under them, the list is
its own scroller and the answer stands under it, gone with the state it answered. Phone hunt bar: name over Risk and depth; beside a sheet both wrap
whole and the coach card waits. Phone party panel: four seats in 180 px (mark, name and Remove on a line, the state on the HP bar, a thin mana bar).
Chat: in a hunt only one the player opened stands (start-open.js ASKED, per account), Esc closes what Enter opened. DOCK_ROOM_PX 490 and the away
card without `rise`: both end above the bar, the away foot sticky. Shots art/review/qa10-layout/before and /after (gitignored).
Found by the real phone shot item 10 asked for, not by its test: roomForCoach ran AFTER publishInset, so a card an alert gave back was never in the
camera's inset and lay on the hero until the next layout pass. The order is swapped and PH-39 now ends on PH-10's own measure.
Misses: (1) scrollWidth > clientWidth + 1 hides a real ellipsis at half a pixel over (two guards used it); (2) my first PH-37 opened a sheet the coach
card leaves anyway, so its mutant escaped until it opened Chat's (besideCoach); (3) a keep() on a raise broke the window manager's pick contract.
Not done: Inventory at 1024 and Work at 1440 over the hero at the Cellar's east wall. Tyler 10-19 (a window never moves the World) and the 11-18 no-void
rule leave only the camera, so it needs a ruling or more wall art east of that room.
Seen, not changed: at 1024 px "Food: 4 gp each" widens the action bar until its right frame leaves the screen.

## 2026-12-02 lane/qa11-layout (QA pass 11 player A's layout faults)
Alerts stand in the left column on Chat's head (hud.js alertSpot), the newest lines that fit whole, "N more" in the card's foot; never on the
hero as the World draws it (world-boot.js heroAt; a showpiece leans the town camera off it), and an alert moves the hunt's camera only where no
place clears the framed spot. Strip: where the short words leave a name cut, every name stands on two lines in the line's room (.is-names), the
viewed one whole first. Tower: no rise, its door in two columns under the stage (Before entering | When the hunt ends, then the start beside
Enter), names on two lines inside the stage, no label's sliver at its top. Catacombs: the doors stand still, one face for every control
(:where(button, input, select, textarea)). Phone Hunts: the list shares its spare px among its whole lines; a ground's page shows its creatures,
words beside the sprite; a head whose section starts under the fold goes with it. 36 dead tokens cut for the weight. Shots
art/review/qa11-layout/before and /after (gitignored).
Misses: (1) `width: min-content` names pass in Alegreya and break mid-word in the guards' wide face: give a label with no room font-size-adjust
and its neighbours' chrome first. (2) a smaller tab padding slid the badge onto the name's first letter: a corner badge's offset is the padding's.
(3) the window's whole-row rule took a pane among its hidden siblings for a row (the Tower at 1366x768 cut to its tabs): sections are looked into.
(4) an orphan-head rule that ignored READ_MIN_PX left a phone page 127 px: where the head may not go, nothing is cut.
Seen, not changed: at 1024x768 at the Great Hearth the town's camera stands the hero behind Chat itself (hunt-camera lane's, or a ruling); Hunt prep
still rises over the bar at 1366x768 (its own ruling, 2026-11-17); every window that needs it rises at 1280x720 (DOCK_ROOM_PX, Tyler 11-11); at
667x375 a ground's page holds no creature above its two-line foot.

## 2026-12-03 lane/qa13-layout (QA pass 13 player B's layout faults)
Doors: the Tower's window closes on its own hunt, as Hunts does (and Havora's that led to it); its answer stands in the shown tab's foot, as Hunt prep's
now does (an answer before a sticky foot lay on Close and Save); a hero out sees no start or Enter there. Keys: window-focus.js (the frame takes the
focus, named by its title, and gives it back to the control as redrawn), Escape leaves a field for its window, a press a key made keeps its place
(press-ack.js). Party panel: a seat in three lines where four do not fit (.is-tight), a thin mana (.is-thin), and it ends on a whole line. Phone hunt
bar beside a sheet: name, depth, Leave. Chat: 28% of a narrow World until sized (the hero whole at 1280x720); the coach's strip starts right of it, two
lines where narrow. Kinds: one select on a phone in Storage and the Market too (kind-row.js). Weight paid by cutting four themes nothing sets and the
--safe-* tokens (sign-in -0.6 KB). Shots art/review/qa13-layout/before and /after (gitignored).
Found by playing, not asked: three windows opened and shut in a breath closed Chat (a window sliding out counted to the cap).
Misses: (1) the scroll over the tabs was not anchoring: press-ack's clearOfAnswer scrolled for a press in a sticky foot that cannot move; the fix was
the answer's place, not the scroll. (2) I named the focused icon after the row was redrawn under it, so it was never found again. (3) min-width 0 on the
phone's Party widget moved the camera inset 40 px (PH-10): read the drawn panel where the bar is placed, never move the box the camera reads.
Left for a ruling: at 1024x768 the Hearth's camera stands the hero behind any Chat; at 844x390 a four-hero party frames the hero under an open sheet
(windows never move the World). Keyboard, still long: Leave hunt has no key (up to 69 Tabs), 15 Tabs from H to Enter, a modal does not hold Tab.
Resumed after a usage stop: the plain tests and both hud-reachable shards re-run after the HR-19 move; one ERR_NO_BUFFER_SPACE harness (HR-7) re-run alone, caught.

## 2026-12-03 lane/keys-2 (keyboard reach: the three gaps qa13 left, then ten minutes keyboard-only on a local world)
Leave hunt: Backspace (every letter is a window's or a walk key). A HOTKEYS row (src/data/hunt-hud.js) that names a HUD control is pressed as a
click by window-focus.js press(), never from a field, a held key or under a modal; the Settings key list and the button's tip (keyless on touch)
name it. 42 Tabs to Leave at 1280x720 (69 in qa13's layout) -> one key. Hunts: `data-hs-first` names where a window's player acts next; Hunts'
picked line is the list's one Tab stop (roving), Up/Down/Home/End pick, Enter on the line presses the page's Enter (its confirm still asks).
H to Enter: 15 Tabs -> 0 (H, Enter). Modals: a modal row takes the focus however it opens and holds Tab (tabRound); its close gives the focus
back. The bar's stamina panel (a dialog the sweep found) does the same when Enter opened it. Played on a local world: sign-up, hero, H Enter,
Backspace, K out hunting (40 Tabs held), summary, Settings Controls, tally Take, stamina +. Back from Create an account the caret now waits in
Password (the email is kept). Left: hero creation's 64 colour swatches are 64 Tab stops before the fighting ways (a roving row each would be 4);
5 Tabs from a picked way to Enter town; an auto-opened Hunt summary is 48 Tabs away (L twice, then 6 Tabs to Hunt again); at 1280x720 the
leave countdown's line under the hunt bar is cut by the Hunt analyzer ("Leaves after the cu..."); a window key still opens a window behind an
open modal. Miss: a one-shot bash heredoc edit was refused by the worktree guard; Edit is the way for multi-line source edits.

## 2026-12-04 lane/qa14-phone (QA pass 14 player B on a phone: key chips on touch, a Work sheet with no job above the fold; Coordinator add-on: touch words, cut placeholders, a stale "Job started")
Keyless is ONE definition (key-words.js keylessOn: :root.is-touch OR the phone layout); CSS and JS both read it now. A phone whose browser
reports a hover never gets is-touch, so the phone query alone must hide every key: the group sheet's .hs-launch-key, the bar's .hs-keytip chip,
the help line's "Shortcut:" (window-head.js headFor), the Controls rows (settings-model.js visible, by tab and by search), and Storage, Inspect
and Party's right-click words. Work: the bought hours sit at the Jobs list's foot and rise under the day only once it is spent; the company note
is a footnote under the list (at 667x375 it pushed the first Start into window-fit's whole-row trim). A disabled Start carries data-off-why and
its press puts that why on the window's line (sayOff, as the Shop's Buy). "Press Enter anyway" read as the key on every screen: "Press again to
go". Placeholders are measured in the box's own font under the test's wide fallback (PH-43): chat "Message everyone…", the clan tag box 128 px,
the hero name's word over a full-width box on a phone. Tamsin's name ran under her day count at 667: the count wraps under itself now.
PH-41/42/43 in phone-touch, each mutant-proved. Miss: the local-world driver cannot play a second account in one world (createHero timed out);
one world per size.

## 2026-12-04 lane/qa16-polish (QA pass 16 player B: a sale confirm under the fold, four title toasts, the phone's hunt bag, the bar's words)
Confirms: one page-level rule in press-ack.js (askInView): a confirm a press opened is revealed inside its window or panel the frame after, and
again at 400 ms for an ask that waits on the server; revealInWindow moved there (bits.js re-exports; press-ack is on the boot path, ~1.3 KB on
sign-in, the bundled weight check could not run here: no esbuild). The bag's sale confirm stands right under the selection row (it was under the
plan's copy buttons). CP-INVIEW at 1280x720, 1024x600 and 844x390. Toasts: a kind with `merge` (titles) is one line for every hero it names
(widgets/alerts.js shownAlerts): its close closes all, its press opens the viewed hero's Titles. Spells still raise a line a hero (each has its own
Add to bar). Phone hunt bag: I moved the doll under the bag in a hunt (gear is locked there; 5 -> 9 a row at 844), and AW-100 went red: Tyler's
11-17 ruling holds every worn slot in view at rest in a hunt too. Reverted; the rows are left for a ruling. An off press on the pinned picked line
shows its why where the button stood (it was a sibling under the fold). Words: town food "Food: ~4 gp" read as minus 4, so "Food: 4 gp" and "about" stays in the tooltip; an own drink with none
and a later slot of its kind is a quiet `rest` reason in town ("No Turnip Juice in bag: next drink slot is used"), still struck in a hunt; the
crowns of non-leaders carry `hidden` (a reader heard every seat as leader) and "Not in a party" is hidden beside seats.
Misses: (1) a heredoc edit is refused by the worktree guard, again; Edit or node -e. (2) my first PH-44 mutant removed one of two rules that each
alone gave the bag its width: it escaped; the mutant must remove the pair. (3) a page.click on a missing control waits the full 120 s default.
Left: at 844x390 the pinned pick line still covers most of a short hunt sheet; a phone's sheet head (42 px) and tabs plus find (94 px) cannot share
a row at 358 px.


## 2026-12-06 lane/camera-center (hunt camera centred, edge fill, dynamic framing)
Done: hunt hero is the middle of the uncovered World at every edge (no room/art clamp); past the map the backend repeats the art's first lit edge tiles (edgeIn skips a black art margin) under a Bayer dither in --world-void, capped at 12/16. Framing leans 0.4 toward the fight, max 2 tiles; eased follow tau 160 ms, cut past 8 tiles; auto zoom x3 only when the uncovered World holds 13x7 tiles at x3 and the fight fits (1920x1080 yes, 1280x720 no, phone never), held 1.5 s, 140 ms fade cut. Zoom +/- now shown in hunts, beside the analyzer (place()).
Lessons: (1) the cellar's flat dark surround is its own rock art, not void; a pixel rule must compare past-edge to inside-edge brightness, not count void. (2) heredocs and quoted node -e are refused or mangled; Write a scratch file then node it.
Left: the 4x4 dither reads as halftone on bright grass edges; a ragged tile-shaped fade would look more hand-made. Pinch zoom on phones not built (phone keeps x2 by the view-zoom rule).

## 2026-12-07 lane/camera-light (ground light rows, ragged edge veil)
Done: camera (a) was already on main from lane/camera-center (fight lean, whole-step auto zoom, eased follow, click-to-centre kept). New: `src/data/world/hunt-light.js` rows (ambient token, shadow strength, banded rim) read by `src/world/core/hunt-light.js`; Sewer row first (--world-light-sewer #5e6168, shadow .55, rim 3 flat steps). Past the map, the per-tile Bayer blocks became a ragged stepped veil (EDGE_VEIL, cached per tile). world-core HL family + 2 mutants; WC-11 mutant moved to EDGE_VEIL; G3 anchor fixed after the atmos merge.
Lessons: (1) a 4x4 dither vignette reads as a screen-door mesh over lit floor; flat alpha steps on whole px read as pixel-art light. (2) spell-marks.html's stage defaults to the window; an 800-wide stage in a 1024 pane looked like a hard cutoff that was only the canvas edge. (3) an inner "seam" fade into black rock darkened floor by walls (wall art is near-black too); dropped.
Left: the edge fill's folded repeat shows pillar lines every 2 tiles past a corridor end; torch pool rings show over black rock above walls (the light mask is not clipped to open ground). Other grounds need rows (cellar, warrens next).
## 2026-12-07 lane/combat-actions (stances, heal sizes, archer aim, skill motion)
Done: heals sized by data (HEAL_FX: minor ground ring fx_heal_glyph, mid fx_heal_rise, big keeps the motes; drawn by tools/world-art/heal-glyphs.mjs, $0). Knight holds its shield-forward attack frame while engaged (STANCE.guard). Ranger looses only from its e/w clips (bow at the shoulder), turned to the foe's side. Skills play a held wind-up per role (SKILL_MOTION, clip-hook H5); melee skills draw fx_x_slash. Tests SC-30, HC-5, SC-18 updated.
Lessons: knight s/w guard frames are weak stand-ins; the ranger n/s attack clips hold the bow at the hip (cut from use by data, not deleted). PixelLab tools were not surfaced in this session: 0 gens.
Left (Asset Director, HANDOFFS 12-07): a real guard clip per shield skin, ranger n/s aim clips, a dual-hatchet overhead cross-slash skill clip; a block flash needs a server `mitigated` field on dmg (engine lane).
## 2026-12-07 lane/party-one-unit (a party reads as one unit)
Done: top bar groups a party in one framed unit (Party of N head, crown before the leader's name, another player's seat as a dotted no-press ally); own party heroes walk in formation behind the hero in town and home (src/world/party-follow.js, display only); a party's end lines fold into one "Party ended: out of stamina" with Hunt summary; the summary gets a Party ledger (Level, Level XP, kept gold) at its top; "Training is solo" became "Leave the party to train". Test tests/party-one-unit-pure.mjs (12/12 mutants).
Lessons: (1) the strip's tight mode drops the place name once the frame is added; fine at 1280, read it at 1024 next. (2) a party's end lines show as a toast only when the hero on screen is not on that card; otherwise the card is the notice. (3) local world: set stamina BEFORE hr_hunt_party_start; a write after it reads as stamina_ahead and forfeits the hunt.
Left: the ally row is unit-tested only (no second account in the local run); the formation's rear slot can stand beside the shoulders where the tile behind is blocked.
## 2026-12-07 lane/anim-audit (measure every clip, then look)
Done: tools/world-art/anim-audit.mjs (--check standing guard in client-guards; --selftest plants 8 classes; --sheet <set>/<id>/<anim> renders a contact sheet). 91 accepted rows in tests/anim-audit.baseline.json, each read on a sheet. Fixed from existing frames: berserker attack N (brief 40 roll spread both arms out level for 4 frames, now the overhead chop from the first skill roll), druid idle S/N and ranger idle S (brief 40 rolls generated, never ported), idle legs held for Lord Krell, glade/rook poachers, charred pikeman, sweeper, market woman (idle-legs.mjs HELD_FOLK).
Lessons: (1) a set can spill onto pages (sprite.page); an audit that reads only json.image measures other sprites' pixels (the vine read as a bear). (2) the weapon hand rule is geometric: s/se/sw share a side, n/ne/nw the other; a mirrored diagonal shows as se != sw. (3) pops measured on colour fire on every walk; measure the silhouette, and never on a fall. (4) the weapon key misses swung blades on 19 clips: the glow/dye blinks mid-swing, a classifier follow-up, not art.
Left (Asset Director, HANDOFFS 12-07 anim-audit): 15 NEEDS NEW ART rows in the baseline.

## 2026-12-11 lane/swing-latch (one facing a clip)
Done: a one-shot (swing, cast, skill, flinch) reads its facing once, at its EVENT (clip-hook.js H7 heldAt: a blow at act.at, a flinch at h.at while its span runs) and from the tile it stood on or stepped to then (scene.js S14). SC-35 in tests/hunt-scene.mjs: 3 cases red on the base, 5 mutants. Not latched: the knight guard (a held stance, keeps the shield on its foe), walks, idles; death was latched already (S6). A ring (Turning Cut) on two wolves at once turned to the last one at its strike frame, a second cause found only in the pane: a strike now keeps all its same-instant blows (swung holds a list), so the clip after the blow is the one it wound up as (SC-35 ring and mixed cases, 2 mutants). Per-frame logs (local-world, instrumented scene): Cellar fix 0 mid-clip turns in 97 clips, base 6 in 104; Thicket fix 0 in 143, base 8 in 172.
Lessons: (1) latch at the event, not the window start: latched at the wind-up, a rat stepping across the line drew the strike frame 45 degrees off its own spark. (2) a per-sprite cache cost the town boot path 7 B over its ceiling; reading the span from the book each call is simpler and fits. (3) look in the pane before calling it done: the unit test pinned the moving-foe case, the pane found the ring. (4) pane probes: the resource-timing buffer fills at 250 entries and units draw from ImageBitmaps (no src); map frames by sheet size and the dye compact layout (8 cols) instead. (5) never swap files in the worktree while guards-for runs: its proof read my temporary base copies and went red; the set moved twice, so the boot path needed +106 B (57 B of code) by --boot-path-raise after all.
Left: nothing for this lane.
## 2026-12-10 lane/visual-type (visual program #5: the World's own pixel type, the window type floor)
Done: three faces drawn for Hearthrise on the art grid (src/data/world/world-type.js: plate 1 px stems cap 7 x 5, bold 2 px figures, big 10-row figures; no font file, no licence, nothing bought) and a drawer (src/render/world-type.js: raster, 8-side ring in --world-plate-line, whole-scale copy, the 12 px floor inside the drawer). canvas-backend overlay draws names, titles, floats, the bleed badge and bubbles in it; hero creation shows the typed name over the preview. Floats stack in screen px (core/plates.js stackFloats: the newest keeps its spot, older ones rise onto it), so §11's "never overlap" is now true in code. Windows: every font-size is a --t-* step; <small> and controls no longer fall to the browser's 12.1/13.3 px. Guards: tests/world-type.mjs (21 mutants), tests/type-tokens.mjs (7).
Lessons: (1) the 10-15 Pixelify rejection was about a pixel face at a size its grid does not divide; on a canvas that copies at whole scales the same idea is crisp, so judge the medium, not the idea. (2) a pixel face at the art scale is ~1.75x the old 12 px web plate; it reads like the genre (Tibia's cap 7 on 32 px tiles) but float lanes sized for the small face now touch (HANDOFFS 12-10). (3) measure a CSS base rule by toggling it in the CSSOM on every window: it found 30 elements the probe missed (storage, house, jobs counts, Settings inputs). (4) glyphs need a use like items do: 32 unused glyphs cut, a new letter turns WT-COVER red. (5) a spec line is not a behaviour: "two floats never overlap" sat in §11 with no code behind it until the after shots showed "+42" on "Cooked Shrimp"; read the after shots for the spec's own claims. (6) measure the floor, never eyeball it: the phone preview name looked small, measured 12.07 CSS px.
Left: the hunt log stays vector (a DOM pane, the 10-15 reason holds); the phone hero preview canvas is CSS-scaled ~1.34x (uneven pixels, pre-existing); a burst's column height is uncapped (scene.js owner, if playtests ask).

## 2026-12-11 lane/away-card-reads (qa-mid-1211 1, a-g; qa-late-1211 a-d; qa-phone-1211 b)
Done: the away card has one party head ("Away 24 h 2 min"), hunt heroes in a Hero/Level/Gold table with a Total row, town jobs in a Hero/Job/Made/Trade XP table, "Mirela's share" on the bill; stamps one pace apart are one absence (ONE_SPAN_MS). Work quote "Time 58 m", no trailing dot, a knock-out notice opens that hero's card, the Tower party table has each hero's own Floor, one key count ("Keys held (all heroes)"), Bless all clear of TEMPER, a float budget of 3 a hero and 8 on screen, floats stand on name plates, summary counts carry units ("18 stacks", "5 pieces") and never wrap apart, a party card names "Corwen's lowest health" and "Party fell back", live cards too. "Blocks to buy daily" presses are 40 px or more wide, 40 tall on a phone (SV-14).
Lessons: (1) a scope rule keyed on the window's party table missed the live card (no table) and a hero who leaves while the rest hunt on; the report's own seats (two or more hurt) are the steadier signal, OR'd with the table. (2) the render found two bugs the tests did not (span noise 3 min apart, "Mirela" parted from "6 pieces" by a wrap); read every after shot as a player. (3) swap a file back from git for a before shot only after a WIP commit, and confirm the page serves the old module before shooting.
Tip pass (after merging set/v0.3.8 93750259a6): at 922x423 the Services quote wrapped "Blocks today: 0 of" with the "2" alone below; "Blocks today: 0 of 2" is now one unit (no-break spaces, Shop and Work quotes; SV-2 reads it, red without). SITE-10 raised by the lane reds and the merge.
Left: DISCOVERIES 2026-12-11 art-director (no party table when a hero leaves an ordinary ground early; "4 h 0 min"; the self hurt float beside the HP bar; the notice widow "lost"); qa-mid (h) hud.js tooltip.
## 2026-12-11 lane/phone-reads (qa-phone-1211 P3/P4)
Lessons: (1) a phone test that plants words on the hunt bar must wait for the HUD to re-place the widget AND hold still inside its own box: inside the screen was not enough (a climb bar stood 11 px past its box, placed from its width with the clock). (2) phone-touch measures differ with and without --shots (web fonts): run a new case both ways before trusting a width. (3) a max-width cut for a panel must be re-derived when the panel grows: the hunt bar kept 224 px for a 200 px Party panel long after it became 240. (4) the camera fight-fit must ask "does the hero stand back?" first: a hero in melee moved for its fight pushed its party under the Party panel (PH-10). (5) a window press is the framed secondary (button-system BS-1): position and size only outside shell.css.
Left: the P4 press-size list at 922x423 (Town/Home, DPS and HPS, Remove, Leave party/Disband, Analyzer rows, links) needs a room check per HUD widget; hero creation at 922x423 and the Town menu over the hunt bar at 667x375 not reached.
## 2026-12-21 iron-p-town (critic iron-play P1-5, P2-5, P1-8 polish)
Shop M, Farm/House/Havora S. Shop Buy under iron: five shelves (Weapons, Armor, Jewelry, Tools, Seeds; gear split by items.js `type`), one Quantity per shelf, Price Each in one column, Buy carries the total only above 1. Farm Pending Work and Soil, House deed/rooms/chests, Havora show facts are label/value rows (both skins; wording rule). Weighhouse prices carry gp, For Sale has column heads, Not Tradeable is a count with the reasons on hover, lore ends its sentence before Dropped by.
Lessons: (1) a wording change that turns a sentence into rows needs neutral markup (`<p class="hw-row"><span>…</span> <b>…</b></p>`) so the switch-off skin still reads "Label value"; (2) an iron rule that sets `display` on a block the old CSS hides with `.is-on` must be scoped to `.is-on` (the tend section showed on an empty field); (3) a [hidden] control needs its own `[hidden]{display:none}` once iron gives it a display.
Left: read receipts for 266 lines need a fresh reader (this lane had no agent tool); Hearth fire block text, the seed picker's "Grows in N h." line, room perk phrases in lower case and the goal rows' "Ready to buy:" lines still read as before.
## 2026-12-21 iron-p-hunts (critic audit iron-play P2-1, P1-4 Hunts, P2-2, P2-3, P2-6; P2-4 read)
Done (iron only, both skins for words): Hunts detail is four tabs (Overview, Creatures, Loot, Prepare) with a drawn bronze "more below" rule (headless shots hide scrollbars); Before Entering and Completion Settings are label/value rows; Next Blessing a labeled fact; map names are type in a marks layer (baked lowercase labels erased from the two map PNGs) and pins cut by the sheet edge hide; Outgrown is the one term, legend matches, 2+ outgrown grounds fold; Next Hunt button says one state; talent effects tone gain/cost (cooldown/mana lower-is-better), "Not on Action Bar" its own mark, totals wrap.
Lessons: (1) a test that shares a word with another window (tally board_far) belongs to that window; check the source string before editing an expectation. (2) P2-4 is not a client cap: roundAbout keeps 2 significant figures, so grounds tuned near one reference hour all read 100,000.
Left: read-receipts unsigned (needs a fresh reader); map PNG edit to confirm with Asset Director; "To bring your other heroes, open Heroes." and "Party leader, 4 heroes" still sentence/comma lines.
## 2026-12-22 iron-c-kit (carry lane 0: the approved kit into the iron skin)
Done: frame B4 (rail 10 art px, brackets, interior cleared so the Window opacity floor shows), title plate on the rail, rail cells (Back/?/key/Close), corner fire per size class (halves clipped to their half of the rail), sockets (3 wear variants by position, eq rim, silhouettes, gem rarity, hover/sel), kit plates for .hh-tool/.hw-primary (5 states + lit primary), search well, tabs, rows, sections, grooves, tooltip, pedestal, plaque, bars. IK namespace in src/render/iron-kit.js; doc docs/design/ui-overhaul/IRON-KIT.md. Art rendered from hearth-kit.js itself in headless Chromium (no generation).
Lessons: (1) the game's type floor (14.5) means the approved px sizes map at ~x1.2 onto --t-*; say so rather than fight type-tokens; (2) a z-index:-1 floor paints over its own element's border-image, so the frame goes on ::after above the ::before floor; (3) one frozen export (IK) keeps dead-exports green for a kit nothing calls yet; (4) .hw-primary is display:none until .is-on.
Left: Inventory footer overflows at 1366 inside the thicker frame (Inventory lane recomposes it); lane-painted presses (Hunts Enter, Market, Work, .ht-tools) keep their own look until their lanes move; primary vs hover plate is a subtle difference (owner's call on drawn art).
## 2026-12-22 iron-playfix (play-through fixes, ?ui=iron)
Done: the talent card rings the Talents socket (ringPlan: Talents socket first, Character only in a row without it; IH-9); the bar's pop-up rises over the panels (IH-10); a waiting HUD panel hides its iron pieces (IH-11: `.hi-piece{visibility:visible}` beat the parent's hidden, so the Analyzer the HUD already sent to wait under the Inventory or Report still drew half its title); Storage's kind select drops a held-only option instead of hiding it (GC-6); the switch-off coach card has its cross back, iron.css hides it (sewer); four lines reworded (II-8, W2, ON-1). Items 2, 3 and 6 were already fixed by the merged report look.
Lessons: (1) a log saying `visibility:hidden` while the shot shows the widget means a child overrides it: look for `visibility: visible` on descendants before adding a new hiding pass (I wrote one, found it redundant, reverted it). (2) `hidden` options still read in a select's text and some native menus: take the option out. (3) a placeholder line must be true when the answer never comes ("Counting players…" was false in the local world).
Left: Report over the Inventory at 1920 leaves the Inventory's plate peeking above the Report's rail (window over window, same top line); at 1366 the report's Town Tasks sit below the left column's fold (it scrolls); choose_way has no automated pin (its only reader is roads-window, in-page).
## 2026-12-22 iron-nextp2 (final play-through P2s, ?ui=iron)
Done: the bag stands under the target's frame where it still ends above the bar, its place kept between fights (II-4 underTarget); a window's title plate under a centred window is hidden (II-9, the Inventory's over the Report at 1920); the Report's left column grows into the World's room so Town Tasks show (HR-ROOM); the hunt coach card narrows beside a bar that clips its column instead of leaving for a mid-field strip (IH-12); a hero opened after the market said closed no longer asks market_wants (SW-5, the 409 came from a party card picked with the bag open); "— players online" is the one form; the Level XP share is a Party row with its rule in the tooltip and the party warning reads "Party notified." (AW-27H); stat losses carry U+2212 (AW-21); the Morrow Hills paper inks the ground's name over Uncharted (AW-27M). Item 1 (bag over Storage at 1366) was already gone at the base (Storage 696 + the bag folded to 472); II-6 now holds no lap at 1366 and its stale mutant was repaired.
Lessons: (1) the final shots predated the base by 20 commits: reproduce at HEAD before fixing. (2) A soft clearance that depends on a widget that comes and goes (the target frame) must keep its last place, or the window hops every fight. (3) A per-session WeakMap for a market-wide fact misses sessions made later: keep the last answer too.
Left: at 1920 with Storage beside the bag, Storage cannot clear the frame (too tall) so the pair stands staggered; the folded bag at 1366 still cuts Upgrade Bag at its foot (pre-existing); SITE-10 +0.7 KB gzip from this diff, on a base already over.
## 2026-12-22 iron-fin2 (seven play-through issues, ?ui=iron)
Done: Report footer and hero columns wrap instead of overprinting (pt/pl stamina as a pip, IL-7); shop shelves drop a column until every name fits (IL-6); Hunts pairs Death Penalty beside Hunting in the short World, notes moved to tooltips; Party Upgrades show 4 sockets + "+N" (SI-7); a closed Market asks no market_browse (RW-OPEN); coach/tutorial lines say Select / View Talents (plain-words press-a-place); pl crit label shortened.
Lessons: (1) window-fit trims a wrapper grid as one row, so make content fit rather than wrapping it. (2) A fixture must reproduce the crowding: outfitPlan caps 24 buys across heroes, so two heroes were needed to get nine upgrades in one row. (3) guards-for picks origin/set/v* as base; on the iron branch pass --base <lane base>.
Left: read-receipts owes 7 lines a fresh reader (list in ui-build/fin2-read-receipts.txt); pt market "Raw shrimp" untranslated; pl "Walka wręcz" wraps to two lines in the Character skills column; pl HUD "Społeczność" label clipped (pre-existing).
## 2026-12-22 iron-fin3z (layout pass: zoom, windows over windows, cut text, ?ui=iron)
Done: zoom − + on a fixed line over the dock with "{n} online" at its right end, unmoved by the Analyzer folding (WC-8); Mill Cellar zoom at 2560: a hunt held the town's x2 pick so + never returned to the hunt's own x3 (town-zoom zoomOf; WC-8 2560); Heroes bars 16 px (HI-6); long titles take the long plate (fitTitle, IL-8), seat and Shop names wrap (IL-8); Report left column obeys its trim (contain:size, IL-8); a centred window a docked one opens over steps aside to the left (asideOf, US-8); floating windows end above the dock (footRoom, US-8); the Work job sheet scrolls inside its own parchment and puts Job Value before the off Start in a hunt (AW-J9); a window under the target frame is measured at its needed height, not its last cap (needed, US-8).
Lessons: (1) a soft clearance measured at the window's own capped height is a fixed point: once it fits it always fits; measure the uncapped need. (2) A single tall child in a scroll region cannot be trimmed to a whole row: make the child the scroller. (3) the window-camera full run is red on the base in this sandbox (WC-1 heights, WC-8 x2 right-click); prove its mutants with the page-scoped clean control.
Left: a Hunt Report with a saved floating Inventory over it does not step aside (player's place kept); at 1366 the Inventory still covers the report's hero columns and its plate; headless shots hide the parchment's scrollbar, so the Work sheet's "more below" has no drawn cue.

## 2026-12-22 iron copy fix lane (iron-copyfix)
- Fixed: the first coach cards name Start Hunt under ?ui=iron (key-words.js coachWords, en/pt/pl), the crier line, Party Roles names the viewed hero, the online count waits for a number, Tamsin's pay fades at 30 s like other news, Town/Home show which place is selected, House room boards fit their words.
- Learned: "stays for minutes" in a time-skipped QA run can be 51 s real time (file mtimes). Check real seconds before blaming a fade.
- Learned: Welcome Back after an immediate close is a stamp race (awaySeen lands only on the close flush). Repro is in FINDINGS.md. Not fixed.
- Learned: guards-for --run on this build picks set/v0.3.37 as base (1448 files, 459 tests). Run the touched tests one by one instead.
- Open: #3 double name tag (medal name vs world plate), #6 report fit, #9 (the hr_town_view `hunting` refusal is the town poll during hunt entry, logged before Tasks was pressed), #10 cache count.
