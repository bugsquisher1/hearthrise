# Release state: handover (2026-12-15)

## Live
- **v0.3.12 "Hand Over" is live and green.** main = `add761d755`. hearthrise.net serves 0.3.12.
- Production has migrations applied **through 1268**. The edge function hr-accrue is deployed from 87481a2161d4.
- Discord was posted, hunt-health is clean, and the release re-run is green.

## Next release: v0.3.13 (not shipped yet)
Branch `set/v0.3.13` is pushed. It was cut from main add761d755, and its tip is `bdcf4ed315` unless the Depth lane has merged since.
Worktree: `R:\the game\set0310-wt`.

Merged and done:
1. Upgrade advice: when better weapons tie, it reads "Upgrade, pick one on the doll" instead of "No clear upgrade".
2. Wardrobe: a third shelf, "Other weapons", for looks this hero's weapon can't wear. The worn look says "Wearing", with a Take off button.
3. Return card: a "Compare N sidegrades" row. The away card now counts the hero you were viewing when you left.
4. Five all-weapon Shop looks (Barrow King, Bellfounder, Pyre-Sworn, Mosslight Stalker, Frost Reaver), from the art thread.
   - **Staged migration `1269-all-weapon-looks-outfits-catalogue.generated.sql`.** Security S-117 says ship: no free premium, and the Crowns store stays closed. restore-census is re-pinned to 36.
   - When you apply it, run `restore-census --live-compare`. Expect hr_outfits to go from 31 to 36.
   - Boot path budget raised by +507 B gzip for town. The coordinator said they would confirm this with Tyler.

Still in flight at handover:
- **Depth 20 in the first sitting (NOT merged).** The work-in-progress is on `lane/v0313-depth` at d117471c2b and is not LANE DONE.
  - Ruling: this is a bug. Depth is now cut on the four players actually field (`DEPTH_FOUR`), so a fresh four reads mid-depth.
  - It moves money: max coin per kill rises, Rare odds and Trait rank by depth change, and pay past band tops falls in the edge bundle. It needs a Security review before merge.
  - Its migrations are numbered 1269-1271, which **collides with the looks' 1269**. Renumber them with `--renumber` to 1270+ on top of the set.
  - Still to run: `guards-for.local.mjs --run`, first-week-bands, level-curve, and lineup-v4 `--mutate`.
  - Choice: finish it for 0.3.13, or ship 0.3.13 without it and take it into 0.3.14.

Not in 0.3.13 (other threads):
- Market, the newcomer bug fixes, and new grounds such as the zones branch `claude/project-thread-8bqco0`. That branch has placeholder icons, pay cuts that need Security, and is about 78 KB over the edge budget.
- The 48 missing wardrobe weapon versions wait for the PixelLab credit reset on 01-14 (at 0 gens now).
- Before the Crowns store opens, see memory `crowns-store-open-checklist`.

## To ship 0.3.13
Follow the release flow in CLAUDE.md and the systems-program memory. The steps:
1. Push the set to `next` and wait for one green GitHub run.
2. Run `node tools/release-preflight.local.mjs`.
3. Deploy edge if it changed: `node tools/deploy-edge.local.mjs --deploy`.
4. Apply the migration: `node tools/apply-migration.mjs 1269-all-weapon-looks-outfits-catalogue.generated.sql`. Pass the bare filename.
5. Run `node tests/live-hash-drift.mjs --live --write`.
6. Flip the sidecar: `node tools/migration-note.mjs applied …`.
7. Bump the version, add the CHANGELOG entry, and push `release/v0.3.13`.
8. Push main and confirm build-info shows 0.3.13.
9. Post to Discord (dry-run first), then run hunt-health and `live-hash-reseed --release v0.3.13`.

## Standing rules (from Tyler)
- Ship without asking for go-aheads.
- Never ask Tyler to sign the QA account in. Never type passwords on the live site.
- Write to production only through tools/apply-migration.mjs. Never edit an applied migration (≤1268).
- Never commit the Discord webhook or any secret. Never loosen a guard.
- Never use git stash. Agents never push main.
- No domestic dogs as enemies (wolves are fine). No placeholder art or emoji art.
