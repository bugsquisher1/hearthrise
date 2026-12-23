# Next new UI copy: where it stands
Written by "Assemble the next new UI copy". Branch claude/project-thread-j3wkvf. Read this instead of waiting for a message.

## NOW (2026-12-23 20:42Z): v0.3.42 work is parked, only the switch goes on
- Full run with the new look on: GitHub 51428500339, on ce06c410ac (v0.3.40 d18e8f45fb plus test lines). It waits for release run 51427750617 to end, then takes about 45 minutes.
- Its perf job will be red for known reasons, none of which breaks play: memory note next-ui-copy.md names them.
- Parked v0.3.42 UI work and how to pick it up: v0342-wip/README.md beside this file. Nothing of it is on GitHub.

## THE FINISHED COPY FOR v0.3.40 (2026-12-23, 17:27Z): 26394501d6
26394501d632a139e1cc30212b7745edb4a49ef7, head of claude/project-thread-j3wkvf, on set/v0.3.40 5305a251a6. The new look is OFF in it (status.json is {}).
**For v0.3.40 everything from here is in release/v0.3.40 (f1ee128bf9), 31dc352ca1 (the monster's Level over a fight) included. Take nothing more from this branch for it.**
- 19:25Z: the head, 22dee7e8ad, is release/v0.3.40 f1ee128bf9 with sixteen `// site-ui: today` header lines in tests and no other change. It is what the full run with the new look on judges; that run starts when 51417654185 has ended.
- For v0.3.42, built here and not pushed yet (one commit after its tests): the new Call Out and Boss Hall windows (ulrm3k 67357d1faa), ej53ix 05644cad3d, "Move to Storage" in Work, and four notes of v0.3.40-first-half-hour.md: Give shuts Item Details, a boss leads Hunt Highlights' first kills, the Tasks list ends above Chat beside the Inventory (town), a club hero's Power Strike points count for Club. Also Give from the Hunt Report.
- **Conflicts to expect:** the Culvert Bat commit's comment in src/data/monsters.js (this copy has the set's file unchanged; comment-ratio-ratchet is red until that commit).
- **Checked here:** run-smoke (red only where it needs the live server), 20 short checks, build-site --check, read-receipts, tutorial-once and its 74 mutants, iron-steady, iron-top, iron-hud, talents-iron, leftovers-iron, book-iron, work-iron, action-iron, tally-window, hunt-summary, site-status and its 15 mutants.
- **Turn on, after the owner's go and v0.3.40 live:** on main `node tools/site-status.mjs ui iron`, commit status.json alone, push, dispatch pages.yml with `emergency_reason`. Off: the same with `ui off`. Open pages hear it within 3 minutes: "iron" waits for their next load, "off" puts today's look back at once.
- **The full run with the new look on** (after v0.3.40's own run): smoke.yml on this branch with inputs `site_ui=iron` and `rehearse_range=<merge base with main>..<head>`. Tests headed `// site-ui: today` read today's screens and stay on today's look in it.
- **Left out on purpose, for v0.3.42:** ha7qcs c270828fd5 and dfd0640cae, mamddo 6d05963b74 (1813), tlf1nx 252abcc0d3 (1803, 1804), ulrm3k 67357d1faa (Call Out, Boss Hall).
### After 26394501d6
- **LAST CLIENT COMMIT FOR v0.3.40: a8ac8ac369ccdf5b2855a289edd1fd12695f10a2** (18:18Z), on top of set/v0.3.40 74537c2fe3, client and tests only: 10 files. Checked: run-smoke (red only where it needs the live server), iron-item-look, iron-top, alpha-windows-inventory, phone-touch PH-27, build-site --check, mutant-anchors, dead-css, read-receipts. comment-ratio-ratchet is red for src/data/monsters.js until fshsik's commit.
- Left for v0.3.42: ej53ix 05644cad3d (two P4s: a friend's name in the top bar on half a screen; the longest ground name under the tasks icon).
- **The finished copy on the owner's PC, keeping the account they play:** that world lives in the memory of its own process, so it can't be restarted or moved to another copy (about 70 server files differ). Run the finished copy BESIDE it: a new folder at a8ac8ac369, `node tools/qa/fastforward/ready.mjs --port 8797` (about 6 min, wait for READY), then http://127.0.0.1:8797/play.html?ui=iron with a fresh account, or ready@local-world.test / local-world-password. Leave port 8787 and its folder alone. Once v0.3.40 is live, `?ui=iron` on the live game shows the same with their real account.
- ej53ix ed4d4da4a9 (T166 to T168: half-width windows) and set/v0.3.40 bfcd571ae4 joined.
- Imbue button on the equipped weapon, body armor and helmet in Item Details (it was reachable before, through Change Equipment or the imbuement in the bag).
- Today's look too: Work's stylesheet blanked or ran together the Inventory's equipment lists; the set's own fix (7c04a3be6c) is used, IL-21 in iron-item-look holds it as well.
- WAY-IN CHECK, 17:55Z: every window and the hunt screen opened in both looks on one world, every press compared. Nothing in today's look is out of reach. Call Out and Boss Hall sit at the bottom of the Preparation tab (new windows: ulrm3k 67357d1faa, v0.3.42). One shortcut is missing: Work's "Move to Storage" for materials in another hero's bag; that hero's Inventory does it.

## Earlier today
- **FROZEN: e48faca25f** (e48faca25f1c6617433e2583e2b5f7f1badc8a16), pushed 07:59Z 12-23. This is the copy to review and to compare against. Start a fresh world: its server files changed (1703, the reviewed fix for Work's hours, is in; 1669 is gone).
- From here only fixes for something broken go in, as new commits after the freeze, each listed below under "After the freeze".
- **10:30Z**: findings in (write them to your own file in this folder; no message needed). 10:30 to 12:00Z fixes only. 12:00 to 13:15Z re-check of what was fixed. 14:00Z ready for the owner.
- No full GitHub run until the release thread gives it a turn. Test on your own machine.

## THE SWITCH, and the copy for v0.3.40 (2026-12-23, 15:30Z)
Commit: see the top of claude/project-thread-j3wkvf. Head 5d8d5046e6 (15:38Z), set/v0.3.40 joined through e7adaaa58b.
- **How to turn it on for players:** on main, `node tools/site-status.mjs ui iron` (or `ui off`), commit status.json alone, push, then dispatch pages.yml with `emergency_reason`. Open pages hear it within 3 minutes. It is OFF in the file now. Only after the owner has played it and said yes.
- Computers get the new look; phones and tablets stay on today's. A player picks in Settings > Display > Interface Style (New / Classic). `?ui=iron|off|auto` in the address still wins.
- Each look keeps its own panel places and window sizes (4 of 10 live accounts had moved Chat onto what is now the action bar).
- In it: qqo1uw 980804bf1a (small laptops), mamddo 0b3a78fb74 + d93e18185f, and the harsh critic's findings below.
### The harsh critic's findings (2026-12-23-last-pass)
- Done: A4 (Gear Bonuses, Defense Rating, Defense), A5 (Party XP/h in the report's header), A6 (Reward and Change stay at the Tally's foot, her words on parchment). A1 to A3 are "Fix stat lines written as sentences".
- Done: tooltip on the side of the pointer; name over the medallion hidden under a window; Supplies names its switches; no tooltip under a resting pointer in Create Hero; Confirm Email's line; Start Training says gp/h; the picked Work job is in sight; a party invite leads the notices.
- Not a fault: "no scroll bar". The test browser hides them; `HR_SCROLLBARS=1` shows them (tests/_chrome.mjs). The tagline is the owner's own wording. Start Training is off while the hero works. Work's cost is the local world with benches off.
- For v0.3.42: right-click opens Item Details beside the menu; Friends and Clan when empty; Shop's band under the list; Farm's right column; Character's Statistics; the bar under Work's Amount has no label; menu names; "Loading..." for a moment after Leave Hunt.
### Joined since
- Party cards open by default in a hunt from 800 px of page height (owner, 15:22Z). Under that the small cards stay: at 1366x768 the open ones hide the tips and push Chat onto the Analyzer. A player's own pick is kept. Party Settings (three dots on the cards' header) opens the block with Leave Party and When Stamina Runs Out; the thread "Party Settings" makes it a panel of its own on top.
- qqo1uw c70f9e7943 (1366x641 in a hunt), owuzb4 79e13f0e7a (perk rows).
### Still expected
Leave Hunt words and the empty report after leaving (aqench), first-steps guide (ye81k9), Ammo and Whetstone slot, Bleed badge, stuck item panel in the report (ulrm3k), Configure Action follow-up (mamddo), wording A1 to A3 (owuzb4), Party Settings panel, bag-relief (through the set).

## FINAL, THE OWNER'S COPY: b5bd3b0a7a (pushed 11:37Z, on top of e48faca25f). Nothing more goes in unless it stops play.
b5bd3b0a7abc8216fdcef502e0f1fbc4dbe8cadd on claude/project-thread-j3wkvf.
- **On the PC:** `node tools/qa/fastforward/ready.mjs --port 8787` from that commit, about 6 minutes, and it must stay running. Wait for the line READY, then open http://127.0.0.1:8787/play.html?ui=iron at 1911x936.
- **Ready-made account:** ready@local-world.test, local-world-password. **Fresh account:** Create Account with any other address and password, in the same world.
- **The Market:** ready.mjs opens it in that world by itself and puts another seller's 19 goods in Browse. No extra step. The released settings keep it closed.
- **Checked on it:** 20 screen tests, none red; the speed check alone on a quiet machine passed; the full check red only where it needs the live server; the ready-made account and a new account played, no errors.
- New since 5ae47645bd: fx56io 9c469f34d9 (the hero list's While Away time), ulrm3k 322e4325e8 (Welcome Back after a finished job has the new look), the Market in ready.mjs (58e84fc869).
- **Not for players yet:** the proofread wording also shows with the new look off.
Since 91f4d3f265 also:
- **ej53ix cfd020e93d** T147: no bulk sale takes a Hearth Chest weapon, Catacombs armor or world-boss piece.
- **0d9722a1a5** H177: a break after a hunt that ended by itself opens the Hunt Report ("Welcome Back"), no longer the old gray window. Please check this one on a fresh account.
- **f4b2652139, 5ae47645bd** the ready-made account: about 50 of 100 kinds in the bags, no purse offer on sign-in, Hunts opens on the recommended ground (Hask's Ford).
Since 9f92eaa670 also: rxsjjo's last ten wording lines (d5ee242ba1); ulrm3k's f123994bdf (a long item name under an opened Rare stands whole, a boss's drop leads Loot Kept).
Joined since the freeze:
- **ulrm3k a2f715ae14, c87e957aae** H160, H161, H164, H165, H170 to H172 (a boss's drop leads Loot Kept, a full bag's report leads to the Inventory, XP/h after a death), Leave Hunt in reach under a long report; H149, H155 to H158, A10, B5, T114, T135; Loot Kept's pick and trade-off lines.
- **ej53ix d843c8256c, b510e4d3b2** T133, T136 (the Action Bar and menu come back after a small window, Seals stay unopened), T115, T118, T119, T121, T123, T124, T126 to T128, T130, T131, T138, T139, B1, B3, B4, Party Upgrades wears what it buys.
- **aqench 997a1c77c3 to 8d1db0348b** Training opens on the hero's own weapon skill, Sell Spare Gear counts pieces, Hunt Again asks first (B7, H150), names who stays in training and who is out of Stamina; H166 to H168; a Start that can't go keeps paid training; a hero in training is not "Party Hunting"; B6, B8, B10.
- **qqo1uw 42fea706d8, f483c8a4e1** Item Details on every item, long names, the Market whole in Polish and Portuguese.
- **mamddo d4f9cd346d** Loadouts names a missing piece and says the one in use follows the gear (B2's words, G12). **ye81k9 3a2ed1e265, 4eb4b47af0** H148, H153, today's Farm, House and Havora labels.
- **tlf1nx e4af84f547** pictures come back after a dropped connection, a Seal opened then shows what it held, a device with a wrong clock can sign in. **fx56io 3bc7e21920** T144 (the Portuguese label stays "Painel da Saia", which fits now). **yh3tbs 41f0b6deb4** Create Hero in Portuguese.
- **rxsjjo 7c6f8296a4, d5ee242ba1** the last read: about 170 lines; every line in the copy has a reader's receipt. **ha7qcs 4aa886e9fe** the Book: no "Undefined Material", the index follows the page.
- **1eb8b79860** Loot Kept lists every kind once the hunt has ended. 2ab1127955: 1640 written whole, no change in play. yh3tbs' tests.
- **Ready-made account**: `node tools/qa/fastforward/ready.mjs --port 8787` makes a world with four heroes at Level 43, geared, 3.7M gold, ten unopened Seals, goods in Storage. Sign in: ready@local-world.test, local-world-password. About 6 minutes.
- **THE NEW UI IS IN set/v0.3.40 since 13:36Z (a54f5c600e), switched off.** Base new fixes on set/v0.3.40 and hand them to the release thread in small, checked commits. Newest here: af00b7b590 (ej53ix 2f893eaf26: T134, T129, T117), a fast-forward of set/v0.3.40 3a54ae943b.
- In it: 1708/1709, the Gold Reserve (1790), 1797, Cancel Invitation (1799/1800), Loadouts with saved gear (1794), Mossback's report, Interface Size and the three privacy settings, rxsjjo 68c6630867, ha7qcs abcbe3b44c, tlf1nx 38c6a163ad, qqo1uw 2a30bcfa2d, aqench f53f441fae, ye81k9 3e689f3966, ej53ix 70761d82c8, ulrm3k a1728fb7aa, 62h56u 439309aea0, yh3tbs cdb6dc86d7, mamddo 31e5f31ec1 (not 6d05963b74: it needs 1813), zgagy4 0003 to 0005, hunt-endings welcome-back-working.patch.
- Server files it adds over set/v0.3.40: 1643, 1647, 1675-grove-and-bow-colors, 1677, 1678. The proofread wording also shows with the new look off.

## New in e48faca25f since 83c8bff76f
- **ulrm3k dc9bd5f880**: H146 (the Hunt Report's second scrollbar is gone), a party's Supply Cost at a Depth adds up every hero's own.
- **aqench d4570bffa2**: Hunts stays open after Leave Hunt.
- **rxsjjo 56a328891e**: the last four lines are read and signed. Every line in the copy is read.
- Own work: Loadouts ships with the built site (it opened only on a development copy); 1669 out, 1703 in, identical to set/v0.3.40's.

## New in 05528a666c since 11b94c4a50
- Own work: a hero in a party trains without leaving it (the server has allowed it since 1654), the party's cards stay away while it trains, Hunts says "Not available while training"; the Hunt Report opens at its height; a report names a Catacomb wing whole.
- **qqo1uw 1bb67a972b**: T105. **ye81k9 4d26630817**: T110, H133, H134, H140, H141, H142. **mamddo 108577eb92**: T104, T106. **ulrm3k 1cfa8befd3**: H137, IT-12, older reports keep their own party.
- **62h56u 9cc26e0c0f**: T89, T111, H143, Hearth Chest's next chance. **ej53ix 7eb63fbd17**: long names in Heroes. **tlf1nx 060f3c1a93**, **aqench 08fbcd0d58**, **rxsjjo 0adfeccca3**, **yh3tbs 454b6e7021**.

## New in 83c8bff76f since 05528a666c
- T112 (the Training Report keeps its skill in view with Seals waiting; the Climb Report says its Highest Floor in the rows then).
- T109 (Work stands whole at 1366x768 while a hero trains), T96 (food hours count hunting only).
- Work's workstation pictures in Portuguese and Polish.
- **ye81k9 426be65793**: H144, H145. **aqench 7e21d2f573**: Start Hunt and Hunt Again ask first with no food and gold at the Gold Reserve, H147, H130. **yh3tbs 9bdf0a17db**: tests.

## Left out, named
- H105 (hunting frame over the town for a second), H72, H135, Cancel Invitation in Party, A8.

## Checks
- Green on e48faca25f: 18 short checks, types, tokens, receipts, session-core, the site build with its size limits, version check. Full game check (run-smoke) on e48faca25f: only the deployed-engine check is red, which the cloud can't reach. early-iron, hunt-report, confirm-press, small-iron, iron-hud green. iron-centre: IC-10 red in one of two runs (Leave Hunt, above).
- Every control pressed once in 24 windows at 1911x936 (nothing dead, no errors); 28 windows dragged past all four edges at 1911x936 (title and X always in reach); 1366x768 running.
- New account at 1911x936 on 83c8bff76f: creation, first hunt, report, Level 5, three recruits, The Sewer as a four. No errors.
Harness trap: `/wait` moves the open session back over the one before it, so the next report adds both. Not a game bug.
