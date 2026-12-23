# Free supplies in Mossback's room (S-270), for v0.3.42

Food, potions, ammunition and runes cost nothing in Mossback's room, and none leave the hunt bag. Mossback stays switched off.

- **Easiest:** merge `claude/project-thread-ha7qcs`: v0.3.40 f1ee128bf9 plus this and the Call Out change (`../call-out-counts/`), nothing else.
- **Or the file:** `0001-free-supplies.patch`, remade 2026-12-23 20:15Z on f1ee128bf9. Take it with `git am -3`, before the Call Out patch.
- **No migration.** It needs that release's hr-accrue deploy together with the page. Either half alone is safe: his switch is off.
- **If it conflicts:** `tests/edge-bundle.baseline.json` and `tests/boot-path.baseline.jsonl` can. Keep the set's side, then
  `node tests/edge-bundle.mjs --raise "free supplies in the world boss's room (hs.free in action-rules.js, one line in combat-sim.js, the ground's freeSupplies)"`.
- **Run after joining:** hunt-core/consumables, world-boss-db, settle-properties, iron-hud, live-events-window, edge-bundle, mutant-anchors.
- **Safety review:** GO 2026-12-23. The row is S-270 in docs/design/redesign/13-security-list.md.
- **Whose call:** the coordinator's, 2026-12-23 14:44Z. The owner judges it when they play him.
- **To undo:** take `freeSupplies: true` off the ground row in src/data/world-boss.js and deploy hr-accrue.
