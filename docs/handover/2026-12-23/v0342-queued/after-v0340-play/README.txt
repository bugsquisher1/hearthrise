FOR THE RELEASE AFTER v0.3.40. Two patches, each serving today's UI and ?ui=iron, on set/v0.3.40 8a553194a6 (which holds both UIs). Client only.

0001-trade-take-asks-first.patch
  Trade's Take reads "Buy 120 for 4,200 gp", asks, and pays on the second press. Cancel or closing the window ends the question.
0002-equip-upgrades-in-the-hunt.patch
  "While you were away" (today's UI) and Welcome Back's foot (new UI): Equip Upgrades puts the pieces on during the hunt (hr_hunt_equip), nobody leaves.
  A piece the hunt refuses is named. Going back in for it stays the player's own press and says it can reduce the Depth.

Apply: git am 0001-*.patch 0002-*.patch. They stand on their own files, except tests/confirm-press.mjs (both), so keep the order.
Checked: applied and tested on 8a553194a6. Town load 937,753 B, under its limit. early-iron in full was green on 3a54ae943b.
Not run: tests/run-smoke.mjs (the engine did not move) and phone-touch in full. The phone size was looked at by hand (844x390).
Seen, not from these patches: at 1366x768 the new Hunt Report scrolls by 4 px when the worn pieces' names take two lines.
