# lane/hunt-bar-redesign — state at hand-over (2026-12-21, ~03:10 UTC)

Head: see `git log -1 lane/hunt-bar-redesign` (this note's commit).

## What it is
Tyler 12-20: hunt bar, party panel and analyzer redesign (Food socket left, Drink right, each saying why; reasons in words on slots;
four vitals bars; compact party seats; analyzer XP/h note), Depth says why it holds, tester's three fixes (float ceiling, summary order,
Town/Home switch). UI only, no migrations. Boot path raised (reasons in tests/boot-path.baseline.jsonl).

## Merge order
Rebased onto lane/ammo-clear e6fc39e13 (which is on v0.3.34 2e1931838). The lane carries lane/one-save's commit (e3e022404) too.
So: ammo-clear, then this lane (one-save comes with it).

## Coordinator follow-ups done (12-21)
- Ammo socket sits beside Drink in the bar's sockets (consume-sockets.js patchAmmo); charm socket gone. Desktop empties cap one column
  less when it shows.
- A slot's hover and aria name it by the grid's number (CSS order), not its index (HS-20 check + mutant).
- "Needs 3+ hurt allies" is now "3+ hurt allies" (pt/pl shortened too), HS-20 checks at most two lines.
- pl-PL ammo_store_title reworded by a fresh reader; all read-receipts signed.

## Tests (container, after the rebase)
Green: hunt-screen, alpha-windows-return, alpha-windows-hunts, alpha-windows-pure, party-ui, fight-explains, window-camera, hunt-summary,
world-type, guards (mutant-anchors, css-literal-ratchet, token-single-source, breakpoint-guard, type-tokens, client-module-size,
dead-exports, layering, text-home, say-why, lang-pack, plain-words, qa13-words, restore-census, econ-levers, read-receipts), build-site --check.
Red on base too: hud-reachable HR-21; phone-touch PH-43 (and PH-6/PH-40 vary by run).

## Left open
- phone-touch PH-27 [844x390 town] go_below card words cut (122 of 151 px) WITHOUT --shots (fallback fonts). With --shots (game fonts)
  it passes, and ammo-clear's head passes both ways. Cause: the town bar here starts at y 267 vs the card bottom; the "Eat my 5 Cooked
  Shrimp" press under the sockets (.hb-socket-own, in-flow in .hb-cons) makes the phone bar taller. Fix idea: on phone keep the own-food
  press inside the sockets' height (one short line, or let it replace the sockets' when-lines without adding height), then re-run
  `node tests/phone-touch.mjs --only PH-27`.
- New HS-20 mutants (hover number, 3-line reason) are anchored but not yet run with --mutate.
- Charm socket: removed; Tyler may later want it to show the Bestiary charm.
