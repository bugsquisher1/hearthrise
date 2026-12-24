---
name: talent-build-handover
description: where the new Talents build stopped (12-23 20:40Z) and what is next
---
# Stopped 2026-12-23 20:40Z (owner: hold everything but the new UI release, usage at 98%). Start nothing until the owner says go on.
- Branch claude/project-thread-yk2wwe at fa95de1d99, pushed. It holds the join with claude/project-thread-b3aj5x (019096d816). UNFINISHED: /verify not run, no LANE DONE. Rules and design: talent-redesign.md. How builds join: /mnt/project-files/combat-plan/build-order.md.
# Done
- Everything approved is built. About 460 tests ran on the join; real reds were fixed. New lines read and signed in three languages.
- Safety's early find (part 25 of security-review/2026-12-23-v0340-late-pieces.md) fixed in 1810: other picks or another name always make their own Saved Build; tests and planted faults in tests/talent-roads.mjs. Safety's thread was told; it wants the final 1945 and 1946 once made again on v0.3.42.
- Save Current Build now sends no build (it was stored as a planned one, never used).
- Phone window (talents/index.js): stops not started show only a name; the picked one has aria-pressed. window-rules --only talents is green.
# Next, in order
1. Node 24: node tests/window-rules.mjs --write, keep only the talents rows (density grew: the whole tree stands in one view).
2. On a quiet computer: hunt-sessions-settle (5 arms fixed one by one, whole run owed), book-iron, hud-reachable, phone-touch, perf-budget. They ran out of time under load, not judged.
3. per-player-cost: party4_L20_millrace_sewer ledger rows 69.8 against 56.3 (the base has 61.5): more small mana drinks bought. --write --raise "<why>", quiet computer only.
4. schema-drift again (--write, 1810 changed), talents-iron whole and its new TI-5 mutant, the proofs a release runs for this diff (guards-for / preflight --proofs --as-release), build-site --boot-path-write (SITE-10), then /verify, LANE DONE, tell the abilities thread.
5. Take in later b3aj5x commits (two-handed crossbow), renumber 1809 and 1810 to 1945 and 1946, then the tuning round and the Depth 25 and 35 rows.
- lineup-v4 and level-curve were not rerun: their heroes have no Talents, and a hunt with no Talents plays as before.
# Red on b3aj5x itself, theirs to fix
- hunt-floor-warning G8, hunt-summary T6, gear-steps GS-5 mutant, hunt-live LV-CAST (Power Strike never cast on a club), hunt-scene-live LV-62.
# For the reply to the owner when it lands
- Points come back free. Reset, switch and Saved Build are town only; new points and Auto-Allocate work in a hunt. Old Share Plan codes stop working. Phones get no first-point popup. "Temper" became "Endurance" in Vanguard. Unspent points no longer cost power. Counter Talents get their party damage bonus with the bosses.
