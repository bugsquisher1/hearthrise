# A boss beaten through Call Out counts for Tamsin's task, for v0.3.42

The owner's decision, 2026-12-23 16:56Z. It replaces `../call-out-not-counted/`, which is withdrawn: never take that one.

- **Easiest:** merge `claude/project-thread-ha7qcs`: v0.3.40 f1ee128bf9 plus free supplies (`../free-supplies/`, S-270) and this, nothing else.
- **Or the file:** `0001-call-out-counts.patch`, remade 2026-12-23 20:15Z on f1ee128bf9. Take it with `git am -3`, after the free supplies patch.
- **Server:** one file, `1943-tally-called-wins.sql` (S-274). Any time after 1555. It needs no hr-accrue deploy: the engine plays the same (its packed file changes by a few words, so its hash moves). The page can go before or after it.
- **Safety:** GO on S-274, 2026-12-23.
- **If it conflicts:** `13-security-list.md`, keep both sides' rows; `tests/boot-path.baseline.jsonl`, keep both sides' lines.
- **live-hash-drift wants:** `hr_tally_called_win` new, `hr_boss_call_step` changed. `tests/schema-drift.baseline.json`: run its tool again after joining.
- **If another file restates `hr_boss_call_step`** the pin in 1943 stops with the md5 it found: put section 2's marked line (TALLY-CALLED) into that newer text and pin its md5. Nothing on the list for v0.3.42 touched it on 2026-12-23.
- **Run after joining:** boss-call-db (its `tally`, `series` and `doors` parts), tally-window-pure, boss-call-window, mutant-anchors, schema-drift, build-site --check.
- **Passed on f1ee128bf9:** 24 tests one by one, window-rules, settle-properties, schema-drift and the local-world smoke among them.
- **Not run in full here:** `boss-call-window --mutate`. 24 of its planted faults were caught, the new one among them; the nightly proves the rest.
- **To undo:** put `hr_boss_call_step` back from section 2 of 2027-04-24-boss-call-series.sql, then drop `hr_tally_called_win`.

## What a player sees
- Each won Call Out fight adds one to the Rat King task, for every hero in the fight who holds it, in a series too, and with the game closed.
- A loss, the time limit and the monsters he brings add nothing. Call Out still gives no XP and no coin.
- The count shows beside the fight slider ("Hunting Task: The Rat King 2/5") and during the fight.
- The same rule holds for any later boss that has both a Call Out and a task. The Rat King is the only one today.

## Patch note line for v0.3.42
> Beating the Rat King through Call Out now counts for Tamsin's Rat King task, one for each win.
