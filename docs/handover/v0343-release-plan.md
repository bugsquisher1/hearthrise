# v0.3.43: release plan

(This set was called v0.3.42 until 2026-12-24, when the Christmas tree shipped under that number.)

Branch: `claude/rares-multi-select`. It ships after v0.3.41.

## In it
- Rares multi-select in the Inventory, Stop Current Job, the red ammo mark, Sell Spare Gear, Deposit Materials, rune prices, shared supplies.
- The queued branches: aqench, m4q94d (without 1815, untested), tlf1nx, mamddo, t5ilf0, ha7qcs, ulrm3k (its Call Out and Boss Hall windows), 8m8snu.
- The two client patches of `v0342-queued/after-v0340-play`: Trade's Take asks first, Equip Upgrades during the hunt.

## Still to join
- The abilities, Talents and Traits stack (it holds djrvqr and the stronger tank armor), once its changes are read again.
- Joined: `fix/role-armor-weight` d66a93e49e and `lane/crossbow-bolts` 78846e10d4 (S-291). Regenerate 1952 after the abilities join, or it undoes 1931. Test `hr_shot_arm` on the joined table.
- After the last join, regenerate the catalogues again (gen-alpha-catalogue, gen-store-prices, gen-hunt-sessions) as the last files.

## Server files: the order, and what must not happen
1. 1803, 1804, 1813, 1911, 1912, 1913. 1913 is the old 1823: it must follow 1911.
2. 1924 to 1930. 1929 locks live tables: a quiet minute. If it rolls back on a deadlock, run it again.
3. 1931 to 1949 and the hr-accrue deploy IN ONE GO, at a quiet minute. 1931 changes the world shape, so running hunts do not settle (Leave included) until the new engine is up. Nothing is lost.
   1931 and 1946 hold locks on live tables as well.
4. 1950 to 1956, BEFORE the engine deploy (or crossbow heroes stop shooting): apply 1956, wait over 2 minutes, deploy the engine, apply 1956 once more. It refuses once 1980 (claude/new-weapons) is on, so the second apply happens in this release. 1952, 1953 and 1955 carry the rune prices; regenerate them after the last join. Then 1970 and 1971. Shared supplies wants a quiet minute and `tests/hunt-restock-race.mjs` green first.
- `2027-02-25-character-wipe.sql` is NEVER applied. It clears every hero on every account. The edit to it is for its own test only.
- 1075, 1681, 1795 and `1304-beta-close` stay out, as before.

## Security reads
- Abilities stack at d318c9a776: GO, but 1946 GO-WITH-CHANGES (a free respec without end). The files that change are read again.
- Abilities stack re-read at c7198d60ec: 1929 GO, the wipe edit GO (the file is never applied), 1946 NO-GO until a Saved Build is free only when it is full at the hero's current Level (Tyler decides).
- 1950 to 1955 GO at 78846e10d4; 1956 GO at 8f5ea2d725. Its second apply, after the engine deploy, is mandatory.
- 1803, 1804, 1813, 1911, 1912, 1913, 1943, 1970: GO (2026-12-23). 1971: GO-WITH-CHANGES, and the change is in: it counts its locks first and refuses over a quarter of the lock table.
- Quiet minute for 1804 (holds the ledger's writes to its commit) and 1913 (holds player_state to its commit) as well.
- Later, small: 1970 line 218 stamps updated_at on a debit, so a settle can read the bar (about 4 ms) more often than its header says.

## Left out, for the release after: what remains of `v0342-ui-wip`
Saved on `claude/project-thread-096rfw`, `docs/handover/2026-12-23/v0342-ui-wip/` (README, bundle, patch). Its boss windows and small-fires fix are in by other branches. Check each of these against the game first:
- "Move to Storage" in Work. The service worker's rest after a hung request.
- Give closes Item Details. Give from the Hunt Report. Bosses first in Hunt Highlights. Club points in Talents. The Tasks list ends above Chat.
- A hero switch keeps no old screens (scene.js, world-boot.js, action-bar.js).
- next-buy.js findPiece stops at the first piece with a place (NOT tested: tests/hunt-summary.mjs, its T5 fault).
- Open: a hitch of 180 to 265 ms when the Hunt Report opens in the new look (today's look: 79 ms), mostly layout measured many times.

## The Christmas release goes first (2026-12-24)

v0.3.43 is now the Christmas XP event (feat/christmas-event, server file 1915), on top of v0.3.42. This set takes the next number and must
contain that release before it ships.

THE EVENT CATALOGUE IS REWRITTEN WHOLE. Any later branch that runs `tools/gen-live-events.mjs` must already hold 1915, or its file deletes the
Christmas rows. Checked 2026-12-24: this set, claude/new-weapons and claude/project-thread-m51mlm do not touch the catalogue.
