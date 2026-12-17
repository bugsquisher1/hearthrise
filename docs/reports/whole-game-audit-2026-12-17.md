# Whole-game audit, 2026-12-17

**Build audited:** v0.3.15 (`7e0c051ca5`), the live version.
**How:** six area reviews by reading the code, the migration chain replayed on a local database, read-only production queries, and GitHub run history. The main findings were then checked a second time against the code, production or GitHub. Nobody played the game for this audit, and no load test was run.

This repository is public. Two security findings are described only as "held back" here. Their details are in the private copy on Tyler's PC.

**Labels.** P0 = players are losing something now. P1 = hurts players, releases or the launch soon. P2 = a real risk or a clear improvement. P3 = cleanup. Size: S = hours, M = a day or two, L = a week or more. "Checked" = confirmed in code, production or GitHub. "Likely" = read from the code, not reproduced.

## Summary

- **No P0.** The reviews found no way to duplicate or lose gold, items or XP. The Market has its own review running.
- **The game itself is in better shape than what surrounds it.** The biggest gaps are recovery when a hunt breaks, moderation, the release gate, and everything a paid launch needs.
- **Very few people are playing.** 68 accounts exist, 3 of them made in the last 30 days, and no more than 2 had any recorded activity on a single day in the past week. Problems that need several players at once have had almost no chance to show up.

## Top findings, in order

| # | Finding | Level | Size |
|---|---|---|---|
| 1 | The nightly test job `db-replay-12` runs past its 65-minute limit, which will hold up the next release | P1 | S |
| 2 | An engine error can freeze a hunt, and the player can't leave it | P1 | M |
| 3 | Nothing stops an untested build going live | P1 | S |
| 4 | Moderation isn't finished: the tools aren't set up, players can't report each other, and the rename tool doesn't change the name players see | P1 | M |
| 5 | Nobody is told if the database or sign-in goes down | P1 | S |
| 6 | Hall Works sell a look the town never draws | P1 | S to stop, L to draw |
| 7 | Levels 19 to 31 have one hunting ground, and it pays less than the one before it | P1 | M |
| 8 | The icon set needs a credit and the game doesn't show one | P1 | S |
| 9 | The hunt alarms miss refused hunts and will ring falsely once people play | P2 | S |
| 10 | The sign-up log keeps full network addresses with no end date | P2 | S |
| 11 | The server goes live before the game client, by 8 minutes to about 11 hours | P1 | M |
| 12 | No Steam build, purchase check, Premium grant or account deletion exists yet | P1 for launch | L |

## 1. Reliability and the engine

**R1. An engine error can freeze a hunt with no way out. P1, M. Code path checked; the error itself was not reproduced.**
If the engine throws while settling a hunt, the error is caught and counted, but the database is never told (`supabase/functions/hr-accrue/tick.js:1211-1216`). The rule that gives up after six refusals only counts refusals the database sees. Leave, Change and the Game Master's stop all wait for a settle that can't land, so up to four heroes stay stuck until new code ships. This happened on 2026-12-08: one hunt stood still for about 24 hours with the alarm ringing. The fix was written after 7 hours and then waited about 17 hours for a full release. That one cause is closed, but the path is still open.
*Fix:* count engine errors per hunt with a slow limit, restart the hunt's world first, and end the hunt from its last save only if that fails. Don't count when many hunts fail at once, so a bad deploy can't end everybody's hunt. Add a short hotfix path for engine faults.

**R2. One failing hunt can hold up others. P2, S. Accounting gap checked; the effect is likely.**
A run that throws isn't charged to the shared time budget (`hunt-settle.js:562-563`), and a party of four retries it four times in one pass.
*Fix:* always charge the run, and skip the rest of that party for the pass.

**R3. The "tick is refusing" alarm can't see hunts. P2, S. Checked.**
Hunt results sit under `hunts`, and the summary reads only the top level. After a deploy that refused every hunt, this alarm would stay silent.

**R4. The "hunts freezing" alarm will ring falsely. P2, S. Checked.**
It still calls a watched hunt late after 32 seconds, but watched hunts now save every 90 seconds by design. With two or more people watching hunts, it would ring most of the time.

**R5. The engine's database login has no time limit of its own. P2, S. Setting checked; a pile-up is likely.**
Player logins have an 8-second limit. The engine falls back to the server's 120 seconds, and it has 20 connections, so one stuck lock could use them all.
*Fix:* set statement, lock and idle limits on the login role.

**R6. Database time is the first limit on growth. P2, L. Times measured, projection is arithmetic.**
Saving a hunt takes 193 ms on average. That suggests 100 running hunts are fine, and that around 1,000 would need more than today's two database cores. The average includes older, slower versions.
*Fix:* profile one save and cut its largest part, then consider saving unwatched hunts less often.

**R7. Monitoring costs more than hunting. P3, S. Checked.**
Two monitoring jobs that run every minute have used about twice the database time of all hunt saves.

**R8. Some server errors leave no log line. P3, S.** Unexpected errors in `hr-accrue/index.ts` return a 500 and write nothing.

## 2. Security, privacy and moderation

**S1. Moderation isn't finished. P1, M. Checked.**
- The mute and ban tools still need their Game Master account set up. Tyler needs to make the account first.
- Players can block someone but can't report a player, a name or a chat line.
- The rename tool (`hr_mod_force_rename`) changes the profile name, but chat, friends and parties show the hero's name. It reports success and nothing visible changes.

*Fix:* set up the account and its second sign-in step, rename heroes instead of profiles, and add Report player with the chat line attached.

**S2. The sign-up log keeps full network addresses. P2, S. Checked.**
`beta_signup_log` holds 22 full addresses going back to August, with no clean-up. The privacy policy says the server keeps a scrambled form, "never the address itself".
*Fix:* store the scrambled form, blank the old values, and delete rows after 90 days.

**S3. Account deletion and data export don't exist. P1 for launch, M. Checked.**
Deleting the account of someone who founded a clan fails, even after they leave it. For others, rows stay behind that the policy doesn't mention. No clans exist today, so nobody is blocked.

**S4. Signed-out visitors can list names and clans. P2, S. Checked.**
No email or address is exposed. Nothing in the client needs this access.

**S5 and S6. Two findings held back. P2.** One is an already-known item in the security list. The other concerns sign-up.

**S7. The leaderboard refresh can run inside a player's request. P2, S. Growth checked; the lock problem is likely.**
It gets slower with every hero, and a timeout there could block later refreshes. Let only the scheduled job refresh it.

**S8. Release tooling. P2, S. Checked.** The edge deploy always downloads the newest Supabase tool while holding the production token. GitHub's secret scanning and dependency alerts are off. Pin the version and turn both on.

**Must close before Early Access,** from the project's own security list: the known held-back item, the Game Master's second sign-in step, the store's daily limit, a server record of who bought the game, and a verdict on five old migrations still marked staged. The list was read, and each item's status was not re-checked.

## 3. Releases, tests and operations

**O1. `db-replay-12` is past its limit. P1, S. Checked.**
It took 21 minutes on December 3, 57 on the last run that finished, and was cut off at 65 last night. One leaderboard proof takes 39 of those minutes. A cancelled nightly makes the next release run that job in full, under the same limit.
*Fix:* give that proof its own job now, then let it use the cached database like its neighbors.

**O2. Nothing stops an untested build going live. P1, S. Checked.**
`main` has no protection, and every push to it deploys. Five of the last eight releases went live before their own test run was green. One of those, v0.3.12, was a test-only change that the rules allow. No release run was found for v0.3.9 or v0.3.10. The run on `main` went red after v0.3.8 and v0.3.9 were live.
*Fix:* require one passing check on `main`, with a bypass for emergencies.

**O3. The server goes live before the client. P1, M. Order checked; no player was seen hitting it.**
The release test can't pass until production already runs the new engine. The gap was 8 minutes for v0.3.15 and about 11 hours for v0.3.9. In that time, players run the old client against the new engine. It also causes most of the recent false reds.
*Fix:* report the mismatch on release branches instead of failing. After green, one script applies, deploys, checks and pushes.

**O4. Nobody is told when the whole service is down. P1, S. Checked in the repo.**
The alarms live inside the database they watch. The outside check was never connected, and the daily "keep warm" job skips itself and still shows green. Needs Tyler to create a free monitor.

**O5. No Supabase backup has been restored. P2 now, P1 before anyone pays. S.**
Daily backups are healthy, and up to 24 hours could be lost. A copy-and-rebuild drill was done in November, but never from a real backup. A test costs about $0.06 and needs Tyler's click.

**O6. No rollback plan. P2, M.** There is no written or scripted way back for a migration or an engine deploy.

**O7. Releases queue behind our own test runs. P2, S. Checked.** The same test run takes 31 minutes alone and 92 beside other runs. Start the sweep and the coverage bot after the release ships.

**O8. Scheduled jobs fail without anyone noticing. P2, S.** The nightly play-through was red for 23 days in a row. The nightly sweep was red or cancelled in 26 of its last 40 runs. The daily devlog has posted nothing for months and still shows green.

**O9. No staging, and no test against real sign-in or live chat delivery. P2, M.**

**O10. Test browsers reach production. P3, S. Checked.** In 24 hours, 518 refused save requests came from headless test browsers. They were all rejected, but they bury real errors in the logs. The cause wasn't traced.

**O11. Docs that contradict the game. P3, S.** `CLAUDE.md` still says production is frozen on v0.2.143. The restore guide says nothing was ever tested. The priority board is 1.5 MB, which is too big to read whole.

## 4. Game design and balance

Pay figures come from the project's own checked-in tables for a starter party on the starter action bar. No new simulations were run.

**G1. Hall Works sell a look the town never draws. P1. Checked in code; worth one look on a live account that owns one.**
The House says a work "Changes how your hall looks in town". Nothing in the world code reads them. The first costs 558,000 gold at Level 20, about 40 hours of income.
*Fix:* sell only the works that are drawn. Until some are, stop selling them.

**G2. Levels 19 to 31 are one ground, and it's a pay cut. P1, M. Measured from the tables.**
Mosslight Glade is the main option from 19 to 31. Gold drops from about 8,900 an hour at Level 18 to 5,800 at Level 31, and XP goes from 31% above target at Level 18 to 13% below it at Level 25. Bellstone Cut (24 to 35) is built but closed, and isn't in the current new-grounds plan. Part of the gap may be the starter kit, so re-measure first.
*Fix:* open Bellstone Cut, or raise the Glade.

**G3. Trades run out of things to unlock. P2, M. Measured.** Artificing opens everything at Level 1. Runecutting stops at 41 and Farming at 51. Switching on imbuement quality would give later Levels a purpose.

**G4. Nothing ranks Depth, and the main board ranks Level. P2, M.** Depth is the main chase and can't be compared with a friend. The design docs rule out a Level board because bought hours buy Levels.

**G5. Two of the three Krell's Hold Traits only work on bosses, which that ground doesn't have outside its keyed Hall. P2, S.** Make them work on elites too, and measure first.

**G6. Players never see what a Trait did. P2, M.** Add a line to the hunt report. The small numbers are a deliberate ruling, so leave them.

**G7. The store's daily limit on town goods isn't enforced. P2, M.** It was ruled a must before Early Access. Overlaps the Market review.

**G8. Little changes from week to week. P2, S to M.** The event calendar still uses a placeholder date, the world boss was seeded switched off, and most grounds have a single tally task.

**G9. On Hask's Ford and the Slake, splitting the party pays about the same XP as staying together. P2, S to M.** This applies to the starter action bar only. Improve that bar there.

**G10. Two small traps. P3, S.** Six Talent picks offer moves the project measured at zero value. Premium's daily login reward has no claim button and is a worthless practice sword.

**Already being handled:** nothing is open past Level 110. The new-grounds work covers it.

## 5. The client

This was the cleanest area. No stored script injection was found.

| # | Finding | Level | Size |
|---|---|---|---|
| C1 | With an expired sign-in and a bad connection, a signed-in player sees the sign-in form and stays there after the network returns (`src/net/auth.js:203`, `src/app/boot.js:494`) | P2 | S |
| C2 | One failed image request leaves placeholder boxes in the World until a reload (`src/render/images.js`, `src/world/atlas.js`) | P2 | S |
| C3 | Every trait piece an account holds is sent with every update, with no limit. 300 pieces make it four times larger. The most anyone holds today is 1 | P2 | M |
| C4 | After switching heroes on a dropped request, chat keeps the last hero's Party and Clan tabs | P3 | S |
| C5 | Error reporting stops for good in a tab left open long enough to hit its limit | P3 | S |
| C6 | Every return to the window reloads all open heroes in full, with no minimum gap | P3 | S |
| C7 | Pinch zoom is switched off | P3 | S |
| C8 | Unblocking a player doesn't bring back their chat lines until a reload (likely) | P3 | S |

## 6. What a paid Early Access launch still needs

**Blocks the launch**
1. **Steam itself.** There is no desktop app, Steam sign-in or build upload. L.
2. **Proof of purchase.** Nothing checks that a player bought the game, and the web version is free to everyone. M.
3. **The 30 days of Premium.** Premium is stored per hero, with no link to a purchase. Everyone has it now through a beta switch. M.
4. **Account deletion and export** (S3).
5. **Legal pages.** They are drafts with no company, address or email, and some facts are out of date. They need a lawyer.
6. **Hosting.** The game runs on GitHub Pages, whose terms don't allow hosting an online business. S to M.
7. **Store and press text.** It describes a single-player game with six dungeons. M.

**Only if Crowns are sold at launch:** Steam payments, refunds and chargebacks, none of which exist. L. Launching without Crowns removes this from the list.

**Before or soon after launch**
- The AI art disclosure Steam asks for. S.
- A front page that matches the game. It says "Coming soon" and asks for an invite while sign-up is open.
- A maintenance message. During an outage the game still says "Your heroes keep hunting".
- A support mailbox. Support is Discord only.
- A lawyer's view on screen recording, which is on by default and isn't mentioned at sign-up.
- Proof of licence for the art packs in this public repository. Their source files may not be allowed here.
- Controller support and a Steam Deck test.
- A decision on keeping this repository public.

**Quick and worth doing now:** a Credits page. The game-icons.net set needs a credit. The code says it is in Settings > About, which doesn't exist.

## 7. Suggested work, in order

| Order | Work | Covers | Size | Needs Tyler |
|---|---|---|---|---|
| 1 | Split `db-replay-12` before v0.3.16 reaches its release run | O1 | S | No |
| 2 | Hunt recovery and alarms | R1 to R5, R8 | M | No |
| 3 | Safer, faster releases | O2, O3, O6, O7, O8, S8 | M | No |
| 4 | Moderation | S1 | M | Make the Game Master account |
| 5 | Privacy and account deletion | S2, S3, S4 | M | No |
| 6 | Levels 19 to 31 and Hall Works | G1, G2 | M | No |
| 7 | Credits, front page, maintenance message, client fixes | Section 5, parts of 6 | M | No |
| 8 | Outside monitor and one real restore | O4, O5 | S | Both |
| 9 | Build depth: trades, Depth ladder, Trait report, weekly goals | G3 to G10 | L | No |
| 10 | Early Access foundation: Steam app, purchases, Premium, hosting | Section 6 | L | Company name, lawyer, Crowns decision |

## 8. Checked and sound

- Hunt settling: retries, races, day rollover, and drop seeds that never reach the browser.
- The full migration chain rebuilds from empty with no failures. Players have no direct write access to any table.
- Every public server function that runs with raised rights has a fixed search path.
- All 37 scheduled database jobs ran without a failure in the last 24 hours. Discord alerts deliver. Daily backups are healthy.
- Premium and Crowns sell no extra power per hour. Deaths, Blessings and Rare fees match the rulings.
- Text escaping in chat, clan, party and market views, sign-in renewal while playing, two open tabs, and the update cache.

## 9. Not covered

- Live play, phones, touch, frame rate, contrast and screen readers.
- Two real players acting at the same instant, and any load test.
- Most money functions, which rest on the earlier security reviews.
- Fresh measurement of weapon, class, gear-shape and food balance.
- The PostHog, Sentry, Steamworks and billing dashboards. Legal points here are flags for a lawyer.
- Work other threads own: the Market review, the first 30 minutes, live Depth 20 hunts, town load size, the new grounds, and branch cleanup.
