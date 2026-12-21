# Playtest loop: state at hand-over (2026-12-21)

Lane `lane/playtest-loop`. The loop: a blind fresh player plays a fast-forwarded local copy, says when and why they would quit, Tyler hears the planned fixes in plain words, the fixes are built with tests, a row goes in `docs/playtest-loop/log.md`, commit, push, next loop. Nothing here is released; no GitHub runs.

## Head

`lane/playtest-loop` is pushed. Loops 1 to 24 are built, logged and pushed. Loop 25 was playing when the work stopped. Its build was local only, not pushed: `play/loop25`, which is this lane with `lane/tower-pays`, `lane/temper-early`, `lane/rat-king-call-low`, `lane/give-to-hero` and `lane/level-curve-v0336` merged. Only generated files clashed: the lever registry, `levers.json` (kept ours, then `levers.mjs --write`) and `tools/balance-sim/level-pace.json` (kept ours).

## How to run a loop

- Seat: `node tools/qa/fastforward/seat.mjs serve --shots <dir>` from the build's folder (port 8811). Its verbs are look, click, press, key, type, scroll, watch, away, eval, text and stop.
- Player: a fresh agent on Opus, never Fable, given the loop brief. Readers for new words run on Sonnet.
- New English text needs pl-PL and pt-BR rows. Then run `node tests/lang-pack.mjs --write`, then `read-receipts --list`, have a fresh reader answer, then `--sign <answers> --name playtest-loop`.
- Migrations for this lane: 1390 to 1399 and 1420. The next free one is 1421. Stay clear of 1400 to 1419.

## Results so far

Loops 18, 19 and 21 quit before 2.5 hours at the screen. Loops 20, 22 and 23 played 2 hours without quitting, reaching Levels 16, 23 and 17. Loop 24 quit at 73 minutes. The middle game is the wall: the Tower stops the party at Floor 41, a second climb pays no floor gold, Tamsin's three daily tasks run out, the House's next step costs 270k gp, and there is nothing to decide between check-ins. Loop 25 plays the middle-game lanes to judge exactly this.

## Open findings, not handled yet

Each loop's full list is the "Reported in loop N, not handled yet" lines at the foot of the log. The ones that came back more than once:

- The House builds from the viewed hero's bag only, not the whole party's (loops 22 and 24).
- The hunt scene stays stale after a tab switch or a climb's end, keeping the hero twice and the monsters for about 15 s (loops 22 and 24).
- Hero tabs shift as their status text grows, which causes misclicks (loop 22). "Enter with party" moves when Steady drops the warning (loop 23).
- Depth falls with no reason, and what Depth means is unclear (loops 23 and 24). This belongs to the hunt bar thread, as do the back-in-town buttons below the summary's gap, the floating combat words and the Town button.
- The start bar's Thin Turnip Juice is not in the slot editor's drink list (loop 24).
- The What next tip comes back after Got it (loop 23). About ten tips appear in the first 90 seconds (loop 22).
- Red "1" badges on hero tabs have no tooltip (loop 23).
- Words new players did not understand: Stamina, Depth, Charm, talent route, Cinders, Stoke, Tempering Salts, Signature, Remains, Dispatch loot, Item Level, Ward and Dodge armor.

Checks that were already red, not caused by this lane:
- `character-window` CW-11 (faction hours).
- `alpha-windows-return` AW-66 (summary on a phone).
- The `tally-window-pure` mutant "the weight that suits is said twice" (HARNESS).
- `level-curve` C7.

## Design backlog (noted, not built)

- Talents pay late.
- The mid-game is empty between check-ins, with long watches and nothing to decide.
- The boss call-out wall (`lane/rat-king-call-low` addresses it).
- Giving items between heroes (`lane/give-to-hero`).
- "In town only" walls while the heroes are always out (Tamsin's Take, Storage, Deposit, Dispatch).
- Gold sinks must be a group decision, per Tyler.

## Before hand-over of the lane

Run text-home, `levers --check`, mutant-anchors, restore-census, breakpoint-guard, type-tokens, patch-chain-guard, typecheck-ratchet, read-receipts, plain-words, comment-ratio-ratchet, lang-pack, module-preload and the build-site boot path.
