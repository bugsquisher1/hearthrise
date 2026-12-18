# Now — what the team is working on

<!-- PLAYER-FACING, and no longer posted anywhere: .github/workflows/daily-devlog.yml,
     which posted it to Discord, was retired 2026-12-17 (lane/release-safety) after
     three months of skipping itself green on this stale copy. Each release's Discord
     note (tools/post-changelog.mjs) is what players read now. If it is ever revived:
     3-6 bullets, plain language, NO security/exploit details ever. -->
<!-- updated: 2026-09-05 -->

✅ **The big one is fixed (b504, live now)**
- **Drops you see are the drops you keep.** The server now credits the fight you actually had — it checks its own kill log and pays the difference its cautious estimate missed. This was the root of the vanishing-items reports and the reason almost nobody could reach the second homestead tier.
- **Bounty Hunter levels are real.** Turn-ins now credit the skill on the server, so your level climbs and the higher board tiers genuinely open. Until now every character in the game was stuck at level 1 without knowing it.
- Earlier this week: homestead tiers correct themselves on load (nothing you paid for is lost), and confirming your email drops you straight into the game signed in.

👀 **This week**
- We're watching the new crediting live for a full week with standing checks, and re-tuning its safety bounds from real play data.
- Next fixes in the queue: dungeon scrip resetting, and the remaining "earned it, lost it on reload" reports.

🗺️ **The road to Beta 3:** the progression wall is fixed → next we prove it with a fresh character playing all the way through → full wipe → new invite keys. No date until it is genuinely ready.
