#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/phone-touch.mjs — THE PHONE: SHEETS THAT FIT, PANELS THAT CLOSE, TARGETS A THUMB CAN HIT.
//
//   node tests/phone-touch.mjs                the rules
//   node tests/phone-touch.mjs --mutate       every planted defect must turn a NAMED rule RED; a plant that does not parse, a step
//                                             that throws or a line with no PH id is HARNESS, never a catch (tests/_mutant-verdict.mjs)
//   ... --mutate --shard=K/N                  every Nth mutant from the Kth, with its own clean control (tests/_mutant-shard.mjs;
//                                             tests/page-mutant-shards.mjs holds smoke.yml's shards to every mutant once, in budget)
//   node tests/phone-touch.mjs --only PH-6    one rule's pages alone (with --shots, that rule's shots alone)
//   node tests/phone-touch.mjs --shots <dir>  also write the visual-gate screenshots (667x375, 844x390,
//                                             922x423, portrait 390x844 and desktop 1440x900, fonts loaded)
//
// TWO SHARDS (lane/ci-inpage-shard, 2026-11-28). In in-page-40 the plain run took 5.8 min, then --mutate a 5.8 min clean control
// and 156 mutants in 20.2 (each on its own pages, BLOCKS_OF): 34.7 of the job's 45 on run 46132371081. Half the mutants stay
// beside the plain run, about 25 min; the other half have a job of their own, about 19 min, x2 = 39.
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
// ci-step: in-page-40 | Phone touch, the rules and mutants shard 1 of 2 (play.html)
// ci-run: node tests/phone-touch.mjs
// ci-run: node tools/mutant-gate.mjs node tests/phone-touch.mjs --mutate --shard=1/2
// ci-step: in-page-57 | Phone touch, mutants shard 2 of 2 (play.html)
// ci-run: node tools/mutant-gate.mjs node tests/phone-touch.mjs --mutate --shard=2/2
//
// mutant-anchors: src/styles/character.css src/render/format.js src/shell/widgets/vitals-hub.js src/shell/windows/inventory/grid.js src/shell/windows/hunts.js src/shell/window-head.js src/app/hero-create.js src/shell/context-menu.js src/styles/market.css src/shell/launcher-coach.js src/shell/coach-rest.js src/shell/widgets/party-panel.js src/shell/windows/item-tip.js src/shell/windows/party.js src/shell/windows/storage.js src/styles/hunt.css src/shell/time-offer-card.js src/shell/widget-stack.js src/styles/windows.css src/styles/shell.css src/styles/app.css src/shell/shell.js src/shell/shell-hud.js play.html src/shell/windows/configure-action.js src/shell/action-facts.js src/data/text/bar.js src/shell/widgets/hunt-topbar.js src/shell/widgets/analyzer.js src/shell/windows/settings.js src/data/hud-widgets.js src/shell/windows/characters.js src/shell/widgets/action-bar.js src/shell/launcher-names.js src/shell/off-why.js src/shell/windows/tally.js src/shell/windows/shop.js src/app/world-pane.js src/app/sign-in.js src/app/boot.js src/net/connection.js src/shell/windows/boss-hall-pane.js src/shell/windows/inventory/index.js src/shell/hud-room.js src/shell/windows/work.js src/styles/work.css src/shell/windows/work-jobs.js src/shell/settings-model.js src/data/text/heroes.js src/shell/premium-words.js src/data/text/hud.js
// mutant-writes-tree: no — page mutants are served overrides
// mutant-rule-functions: townPick shopAnswer characterTabs huntBag townBarWords huntsWholeRows bagReach configureFits analyzerToggles analyzerOverTown portrait settingsTouch tallEnough bagByTouch coachFits coachOffFight barFits desktopBar staminaBuy coachSheet coachSheetHunting gotItRests huntBarApart fourTabs huntBarWords huntBarClear towerBarWords workCatsReach seatsInView cardComesBack partyActs tappedItem createDoor heroDoor groundPage groundBackHunting detailsTabs detailsTotals offerPrice wordsFit partyFolds barPresses weighhouse sorts partyInvite menuSending inviteToast sheetWords mouseWordsAndTargets stripReach inviteByPress slotPage chatFoot touchMeaning touchHunt alertStack townCard waitWords leaveWords doorRule hallDoor barBesideSheet keylessScreen workFirstPress workOutHunting workOffPress placeholdersFit placeholdersInTown sheetInHunt rules
// mutant-runner-functions: main
//
// QA's phone playtest (2026-10-24) scored mobile 4/10. play.html with supabase-js and the REST paths stubbed
// (tests/_client-harness.mjs): tests/fixtures/hunt-envelope.json in a hunt, tests/fixtures/alpha-envelope.json
// in town. Phones are landscape (CLAUDE.md §1, §7); the phone query is the frozen one.
//   PH-1 CONFIGURE ACTION FITS (667x375, 844x390, 922x423): on the Spells, Food & drink and Ammo tabs the list scrolls
//        inside the sheet until its LAST row is on screen and pressable, while Save, Cancel and the close stay
//        on screen and pressable; a new tab's list starts at its first row; the column heads sit over their own
//        columns (the head's cells line up with the rows' cells, none wraps to a second line); the page itself
//        never pans sideways. THE LIST GETS THE HEIGHT (UI audit 2026-11-18: at 922x423 the list showed its heads and
//        no row): before any scroll the action and its first condition stand on one line and whole rows show under
//        the heads (3 at 922x423, 2 at 844x390, 1 at 667x375); no head or cell wraps or runs past its column.
//        On a desktop (1440x900, the same audit): on every tab no head or cell wraps or runs past its column ("1 Fire
//        rune" stood on two lines); every locked row names what it needs under its name and an open one names nothing,
//        from the server's discipline and skills: a Shield hero's Hunter's Mark needs its weapons, a Sword hero at
//        Melee 9 sees Cross Cut need "Melee 10", and at the server's Melee 10 it opens
//   PH-2 HUNT DETAILS IS A TOGGLE, THE ANALYZER CLOSES, AND NEITHER TRAPS THE HUNT BAR (844x390, 667x375):
//        Hunt details shows the analyzer (pressed) and a second press hides it; the analyzer has its own close;
//        open, it never crosses the hunt bar or the action bar; closed stays closed after a reload, open comes
//        back clear of the hunt bar; a pending leave ("Leaving in Ns") stands where Leave hunt was and keeps the
//        hunt bar on one line, inside the screen and off the Party panel (on screen: a party of two, its Leave party and
//        Disband up, ends above the action bar). At 1440x900 the analyzer shows by default and the same toggle works. Over the town (a training
//        session, 667x375, 922x423, 667x320 and 667x230, where its room under the hunt bar is under its floor) Details opens it
//        wholly on screen, its widget box too, clear of both bars, its close in reach
//   PH-3 PORTRAIT: a touch phone held upright (390x844, 375x812) sees ONE full-screen "turn your phone
//        sideways" card on top of everything, its words >= 12 px; a phone in landscape, a touch tablet either
//        way up and a desktop (a narrow window included) never see it
//   PH-4 SETTINGS BY TOUCH (844x390): a press on a toggle's words flips its box; every toggle's pressable
//        line is >= 44 px tall; the Window opacity slider's own target is >= 44 px tall
//   PH-5 TOUCH TARGETS (844x390): the Shop's Buy, the hunt bar's buttons and the analyzer's tabs are >= 40 px
//        tall; an item's tooltip fits the screen whole (nothing cut off); with a long bag, the picked item's
//        Equip is on screen and pressable without scrolling
//   PH-6 A LONG COACH ENDS ABOVE THE ACTION BAR (667x375, 844x390, 922x423; under the hunt bar and under the icon
//        row in town): a high Level's "What next" card ends above the bar's top and on screen; its words end part-way
//        into a line (the cue they scroll) and scroll to their end under a wheel over them while its fold stays on
//        screen, pressable, and folds it. At 1440x900 the card is never capped
//   PH-7 THE PHONE'S OWN BAR (667x375, 844x390, 922x423; Tyler 10-25): stance, Chase, distance, the setup's name, its
//        saved setups and sliders, and the stamina "+" are each on screen, cut by no clipping box and pressable where
//        drawn; the tutorial's hooks (data-coach-hook) are each on one shown element; the ring's words sit inside its
//        disc and no pixel medallion is left; a sideways swipe over the slots reaches slots 10 and 20
//   PH-8 THE PHONE'S BAR NEVER COSTS THE DESKTOP (1280x800, 1440x900, 1920x1080; Tyler 10-25): the bar on screen,
//        every filled slot's icon 64 px (x2), the fight controls and the stamina "+" in view and pressable without
//        opening anything, the ring's words inside its disc, no pixel medallion
//   PH-9 THE STAMINA "+" (844x390; Tyler 10-25): a panel wholly on screen with the server's quote and Buy in reach;
//        ONE hr_time_buy (a 2 h hunting block, 1058-hunting-blocks.sql) at that price, Buy off until the answer, the stamina from the re-read; the question asks
//        the price the server quotes at the press; a refusal in words, and one that brings new state (quote_changed,
//        already full) replaces what the panel offers (lane/a-quote-changed); today's blocks bought or too little gold turn Buy off with the reason and keep the "+"; the premium note
//        for a hero without premium only
//   PH-10 THE COACH NEVER LIES ON THE FIGHT (922x423, 844x390; first-hour playtest 10-29 #10: the card covered the hero
//        mid-fight): in a hunt, the open card under the hunt bar crosses neither the viewed hero nor a party member
//        (each figure's tile and the name plate over it), nor does the camera push them under the Party panel to
//        make room; the card stays on screen. At 1440x900 too (audit 2026-11-15 F1): the card stands in the left column
//   A phone player's three days (2026-10-31, art/review/player-feedback-2026-10-31/phone.txt on lane/f-phone):
//   PH-11 THE STRIP (667x375, 844x390, 922x423): "Heroes" a 40 px press clear of the icon row, every icon on screen and
//         at least 40 px wide, a shown hero tab at least 44 px wide and clear of the row, the strip no taller than 40 px;
//         its sheet names every window the top bar reaches, its groups' too (each >= 44 px, each opens its window; the bar's
//         groups, 2026-11-16); the Menu holds Character list and Sign out in reach (8b.4, lane/ux-first-screen-2: no account word
//         stands in the strip). In a hunt (844x390, 922x423: no place in the strip, so the words would have its room) none of them stands there
//         either. At 1440x900 the strip keeps its three words, the chips stay, none of the phone's routes show
//   PH-12 INVITE WITHOUT A LONG PRESS (the same sizes): with two heroes the other's row has a visible Invite, ONE
//         hr_hunt_party_invite_own for its slot, the answer in words; the sheet tells a phone no "right-click" or key, in its line or its
//         tooltip, and its line says how a phone invites
//   PH-13 NOTHING LOST OFF THE EDGE (667x375; the chat at 922x423 too): a gold press beside the slots brings 10 and 20 on
//         screen and back; the chat's box and Send on the sheet, 40 px tall, no tooltip left on the sheet's title
//   PH-14 MEANING WITHOUT HOVER (touch, 667x375 and 922x423): a held icon names itself and opens nothing, a tap opens; no
//         key chip on a sheet; a press on a grey Buy says why beside it; a slot's sheet says why it will not fire;
//         hunting, Tamsin's board says why every Take is grey
//   PH-15 ONE CARD AT A TIME (667x375, 922x423): three alerts show as one solid card and a count, clear of the bar and of
//         the coach card; in town the card stands clear of the hero's column and the place's name, and so does its folded tab
//   PH-16 NEVER A SILENT WAIT (667x375): with the world's module held, offline says so on the waiting line and the
//         connection's line, and both clear back online; a leave with no answer says it waits, and says the connection is
//         gone; a counting leave says what the wait is for, under the bar
//   PH-17 THE DOOR (phones, 1440x900): no focus on a phone (it throws the keyboard up), links >= 44 px, nothing scrolls;
//         a desktop keeps the first field's focus
//   The panel's second read (2026-11-01, art/review/player-feedback-2026-11-01/phone-perf.txt on lane/f2-phone-perf):
//   PH-18 A CARD NEVER HIDES WHAT IT NAMES (667x375): in Hunts the card is at most 90 px and the ground it names is on
//         screen and on top; a ground's page keeps 165 px and Enter; a card folded to its tab opens on the tab's press, its title
//         at most two lines, its foot under its words; Got it raises no next card at once (QA pass 16 A: a tip holds until its situation changes);
//         a running hunt's note stands aside for a Hunts card
//   PH-19 Summary and Leave at least 16 px apart; a folded card off the Details panel's close (667x375)
//   PH-20 Leave party and Disband inside the sheet at every phone size; Disband's first press asks, its second sends ONE
//   PH-21 A TAPPED ITEM (touch, 667x375): its tip stands off the sheet, takes no press, the action is hit first time;
//         no tip for an item nobody pressed
//   PH-22 THE DOORS: Create account and Back to sign in on screen (667x375, 844x390); Enter town and its way back (667x375)
//   PH-23 Refresh in the sheet, in the purse's row and on no tab; How many, Price each and List on screen together; Sort in the sheet (667x375)
//   PH-24 A PARTY ON A PHONE: an invite from the Party window, ONE hr_hunt_party_invite and its answer in words; an invite
//         shows beside an open sheet (844x390), clear of the town card (What next served long) and its Join with it; the red count says what it wants; no mouse
//         words and no press under 40 px in seven windows (667x375)
//   The small-phone panel on v0.2.83 (2026-11-03, 844x390 and 667x375):
//   PH-25 A GROUND'S PAGE GETS THE SHEET: with its card up, at least 190 px to read (it was 104; its last row is whole), the sheet's head in reach in
//         town, the card beside the sheet, Enter and the way back on screen at the page's end; mid-hunt the way back still works
//   PH-26 HUNT DETAILS: all four tabs whole and clear of the fold and the close, no sideways pan; alone, no hero / party switch and
//         at least 72 px of numbers (the list and the hero line, XP and profit an hour, 2026-12-06) with Next level in showing (it was 61, its first 30 a head that said Session again); in a party the switch stays, and
//         in Portuguese and Polish words it still leaves the tabs, the fold and the close whole
//   PH-27 EVERY CARD'S WORDS FIT: each tutorial card's words (three times over since the one-line cards) whole without a scroll, in the town's card, beside a sheet and under the
//         hunt bar, up to the length each room holds (under the hunt bar the cards a hunt can show, each title on one line, its presses on a row under the words; in the middle of the screen in three languages, its press in reach); a longer
//         card's corner shows the gold tip until its words end; at 1440x900 no title of three words or more ends on one word
//   PH-28 HOW THIS HERO FIGHTS (GR-24, nine pick cards since v0.3.48): the lead and the first way (at twice their English) whole with no scroll,
//        "More below" while a way is under the fold and gone at its end, every way reachable; a refusal keeps Enter town on screen
//   PH-29 THE PARTY PANEL: folded to its name and plus, alone and in a party (owner 2026-12-18), and a press opens it for good; a desktop from 1280 px starts open with its dash (narrower: HS-28)
//   PH-30 THE BAR'S PRESSES: the slots' page at least 36 px wide, the setup's name 36 px tall and clear of its neighbour
//   PH-31 AFTER CREATE ACCOUNT: only the answer and the way back, no word left from the form
//   PH-32 A KEYED HALL'S DOOR (922x423; the Krell hall check 2026-11-14: its red food line under the fold, Open Krell's Hall half under
//         Enter): with the hall's head at the top of a ground's page, its red food line and its press are whole inside the page, clear of
//         Enter's foot and pressable; at the page's end the press is still clear of the foot
//   PH-33 THE BAR BESIDE A TOWN SHEET (667x375, 844x390, 922x423; audit 2026-11-15 F27: slots 9, 10, 19 and 20 lay under the bag's sheet,
//         and where the slots page, the page press with them): with the bag open in town the bar ends left of the sheet, every slot on
//         screen takes a press, and the rest come round with the page press; closed, the bar is whole again with its hub
//         PH-33c: Storage's kinds are the one select beside Sort too, whole in the sheet, and a pick is taken (QA pass 13)
//   PH-34 THE HUNTS SHEET SHOWS WHOLE LINES (667x375, 844x390, 922x423, in a hunt; audit 2026-11-15 F27, still open 2026-11-18: the sheet over the
//         action bar held two lines, the top one cut): the lines are set tight, so at rest the list shows 3 whole ground lines at 922x423, 2 at
//         844x390 and 1 at 667x375 (a hero who has hunted: three-line grounds), none cut at its top; a scroll or a wheel that stops part-way
//         into a line comes to rest on a line's top
//   PH-35 THE BAG'S FOOT IN REACH (667x375, 844x390, 922x423, in town; phone audit 2026-11-29 PH1: Dispatch loot stood at y 495 on a 423 px
//         screen): as the bag's sheet opens its foot (the gold, Dispatch loot) is wholly on screen and takes a press, and stays so with the
//         sheet scrolled to its end
//   QA pass 10 (2026-12-02, the layout faults of player B):
//   PH-36 FOUR HEROES IN THE STRIP (844x390, 922x423, 1366x768, 1280x800, 1024x768, in town, a badge on every hero): each hero's tab is wholly inside
//         the strip's tabs and takes its own press, at least 44 px wide on a phone; the viewed hero's name (on a desktop every name and what it
//         does) reads whole, its bars inside its tab; Town and Home take their own press. The Menu holds Character list at every size
//         Four 20-letter names (QA pass 11: at 1024x768 the hero on screen was the one cut the most, "Wen..."): every name on a desktop, the
//         viewed hero's on a phone, is whole inside its tab, the tabs in the strip, whichever hero is viewed
//         A party of four in a hunt (667x375, 844x390, 922x423, and four 20-letter names at 667x375; QA phone pass 2026-12-11: at 667 the
//         fourth tab lay under the icon row): every tab whole in the strip, a thumb's press clear of the row, the hero on screen named once
//         (its tab, or Heroes over its word).
//         On a phone each tab's glyph carries where its hero is, inside its tab: a sword in a fight, the Town icon's castle in town
//   PH-37 THE HUNT BAR'S WORDS ON A PHONE (844x390): "Meadowbrook Thicket" whole over its Risk and depth, both inside the bar; beside an open
//         sheet the Risk and depth read whole inside the bar, the bar is at most 96 px tall with its Leave (the clock, Details and Summary wait), and
//         the coach card under that bar waits for the sheet to close
//   PH-38 FOUR SEATS IN VIEW (844x390, 922x423): with every seat's state and Remove up, each seat's name, HP and mana are inside the Party
//         panel's view with no scroll, the state whole and clear of the mana, Remove on the name's line and pressable; the panel ends on a whole line
//         (QA pass 13: it cut through the one under the seats)
//   PH-39 A COACH CARD HIDDEN BY AN ALERT COMES BACK (844x390, in a hunt): while the alert stands the card under the hunt bar is hidden; the
//         alert dismissed, the card is there again with its words, and the camera has framed the fight beside it (PH-10's own measure)
//   PH-40 THE HUNTS SHEET IS FULL (844x390, in town; QA pass 11: four hunts over 51 px of nothing, a ground's page with an empty "Enemies"): the list's
//         whole lines end within 8 px of its foot, the list at the sheet's; a ground's page opens with a creature whole under Enemies; and
//         the window's own rule (window-fit.js), on a page whose section starts under the foot line: the head goes with it, and where that is
//         more than the page may give up, nothing is cut
//   PH-41 NO KEY WHERE THERE ARE NO KEYS (QA pass 14: a phone whose browser reports a hover gets no :root.is-touch, and the Town sheet
//         stood a key under every window): in the phone layout with a mouse (844x390, 667x375) and on a touch screen of desktop size
//         (1024x768), the Town group's windows, a window's head and its help line, a hover chip and Settings (its tabs and a search) show no key
//   PH-43 EVERY PLACEHOLDER FITS (667x375, 844x390, 1024x768, touch; the hero step at 667x375; QA pass 14): in Chat, Clan, Friends, Settings,
//         Storage, the Book, the bag and the hero's name, the words a box shows before it is typed in fit it whole
//   PH-42 THE WORK SHEET'S FIRST PRESS (844x390, 667x375, touch; QA pass 14: the bought hours stood over every job): with work left the first
//         job's Start is whole in the sheet with no scroll, and the Jobs list shows a whole job under its card (QA phone pass 2026-12-11: the
//         day line and the why each took a row, and the list kept 20 px at 667x375 and 35 at 844x390); with the day spent the block's Buy is,
//         above the first job; while a job runs a press on an off Start puts its why on the window's line (QA pass 14: "Job started" stood over it);
//         out hunting (922x423, 812x375) the list has the sheet's room: as many whole jobs as it holds, the why over them
//   PH-44 AN OFF EQUIP SAYS WHY IN A HUNT (844x390, 922x423; QA pass 16: Equip greyed mid-hunt with no reason shown): a picked piece of gear
//         the hunt's rules refuse (a bow for the worn sword, 1175-hunt-equip.sql) says why ("Only another sword while hunting") whole in the
//         sheet, on the picked line pinned to its foot
//   PH-45 A NEW BAR SAYS NO ALARM IN TOWN (844x390; QA pass 16: "Out of Turnip Juice" on a new hero's slot 5, "Food: ~4 gp" read as minus 4): in
//         town an own drink with none in the bag and a store drink after it is drawn as ever (no strike), its words "No ... in bag"; out of own
//         food the socket reads "N gp each" (no sign before the price)
//   The fast-forward playtest (2026-12-06, in town at 750x342, 667x375 and 844x390):
//   PH-46 A PICKED ITEM'S EQUIP TAKES THE PRESS: its line pinned to the sheet's foot is on top (the bag's foot stuck on it and took the press for
//         Dispatch loot), and Dispatch loot is in reach at the bag's end
//   PH-47 THE SHOP'S ANSWER COVERS NO BUY: wherever the list is scrolled, "Paid 8 gp." lies over no Buy the list shows
//   PH-48 THE CHARACTER SHEET'S TABS: all six (Faction and Talents offered) whole inside the sheet, each taking its press, each --tap tall
//   The critic audit (2026-12-11, phone at 750x342: Details showed one row of numbers, a sheet in a hunt ended over the action bar, the Shop's list 53 px):
//   PH-49 A HUNT ON A SHORT PHONE HAS ROOM (667x375, 844x390, 750x342): open Details shows at least five whole rows of numbers and runs beside the
//         action bar, never under it, the bar its slots alone; a sheet opened in the hunt (the Shop) runs to the screen's foot beside the bar
//         (it ended over the bar); as either closes the fight panel is back
//   PH-50 "EXTRA HUNTING TIME" SAYS ITS PRICE (fast-forward QA 2026-12-11 at 750x342: the price sat in the card's 46 px scroll box): the server's
//         block price line whole on screen, cut by no box that clips it, and every answer pressable (750x342, 667x375 and 844x390 in town); in a hunt the card waits for town (750x342)
//   PH-51 DETAILS SHOWS THE TOTALS (fast-forward QA 2026-12-11 at 750x342: the Totals head over one row or none, the frame cutting the list's
//         floor; lane/drop-notice-phone's rule, kept over PH-49's column): open, the Totals head and at least three whole Totals rows inside the
//         list's box, the panel's frame and the screen; the panel under the hunt bar's foot, its Details, Summary and Leave pressable on one line,
//         the bar off the Party panel, and the session clock shown (844x390, 667x375, 750x342; alone and in a party)
//   PH-52 THE PRE-LAUNCH AUDIT'S PHONE LIST (2026-12-18): the sign-in and name boxes, Town and Home, a clan's boxes, a creature's name and a
//         leaderboard name 40 px tall (844x390); a hero's colors 32 px tall and at least 24 wide (844x390, 667x375), and Pick colors before a
//         weapon says what to do first; every trade's next unlock whole; Set as next hunt on Enter's row; offline, the connection's line clear
//         of the hunt bar, whose "nothing sent" goes once the connection is back
// ════════════════════════════════════════════════════════════════════════
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, serve, SDK_STUB, tradeJobsFixture, quotesAnswer, waitWin } from './_client-harness.mjs';
import { RING_WORDS, RING_WORDS_WIDEST } from './_bar-probes.mjs';
import { talentsAt } from './_talents.mjs';
import { scopedMutants } from '../tools/lib/mutant-scope.mjs';
import { mutantShard, controlArgv } from './_mutant-shard.mjs';
import { harnessFail, judgePlanted, report, exitOf, cleanControl, stopAtFirstRed, FIRST_RED } from './_mutant-verdict.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { withServerLevel } from './_server-level.mjs';
import { pressBar, barWindows, rowIcon } from './_bar.mjs';
import { bootAnswer } from './_boot-answer.mjs';
import { TALLY_TEXT } from '../src/data/text/tally.js';
import { BAG_TEXT } from '../src/data/text/bag.js';
import { HEROES_TEXT } from '../src/data/text/heroes.js';
import { HUD_TEXT } from '../src/data/text/hud.js';
import { HUD as HUD_PT } from '../src/data/text/pt-BR/hud.js';
import { HUD as HUD_PL } from '../src/data/text/pl-PL/hud.js';
import { HEROES as HEROES_PLW } from '../src/data/text/pl-PL/heroes.js';
import { COACH_TEXT } from '../src/data/text/coach.js';
import { COACH as COACH_PT } from '../src/data/text/pt-BR/coach.js';
import { COACH as COACH_PL } from '../src/data/text/pl-PL/coach.js';
import { MARKET_TEXT as MARKET_EN } from '../src/data/text/market.js';
import { MARKET as MARKET_PT } from '../src/data/text/pt-BR/market.js';
import { MARKET as MARKET_PL } from '../src/data/text/pl-PL/market.js';
import { CONTROLS_TEXT as CONTROLS_EN } from '../src/data/text/controls.js';
import { CONTROLS as CONTROLS_PT } from '../src/data/text/pt-BR/controls.js';
import { CONTROLS as CONTROLS_PL } from '../src/data/text/pl-PL/controls.js';
import { SHOP_TEXT as SHOP_EN } from '../src/data/text/shop.js';
import { SHOP as SHOP_PT } from '../src/data/text/pt-BR/shop.js';
import { SHOP as SHOP_PL } from '../src/data/text/pl-PL/shop.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
const HUNT = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/hunt-envelope.json'), 'utf8'));
/* The Mill Cellar says nothing but at its two doors (Tyler 2026-12-25, tests/tutorial-once.mjs TO-15), so the rules about a card in a hunt read The Sewer's. */
HUNT.hunt.hunt_id = 'millrace_sewer';
const ALPHA = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
/* The scene plays huntPlaybackDelayMs behind the server (src/session/config.js), as tests/hunt-screen.mjs states it. */
HUNT.hunt_server_now_ms += (await import(pathToFileURL(join(ROOT, 'src/session/config.js')).href)).SESSION_CONFIG.huntPlaybackDelayMs;
const { ITEMS } = await import(pathToFileURL(join(ROOT, 'src/data/items.js')).href);
const { charXpForLevel } = await import(pathToFileURL(join(ROOT, 'src/core/xp.js')).href);
const { storeFoodAt } = await import(pathToFileURL(join(ROOT, 'src/core/store-food.js')).href);
const { CROPS } = await import(pathToFileURL(join(ROOT, 'src/data/gathering.js')).href);
const { HUNT_INDEX } = await import(pathToFileURL(join(ROOT, 'src/data/hunts.js')).href);
const { HUNT_TUTORIAL } = await import(pathToFileURL(join(ROOT, 'src/data/hunt-tutorial.js')).href);
/* the analyzer's floor (its height at the least, shell.js), which a phone's room under the hunt bar may undercut (PH-2 over the town) */
const ANALYZER_FLOOR = (await import(pathToFileURL(join(ROOT, 'src/data/hud-widgets.js')).href)).HUD_WIDGETS.find((w) => w.id === 'analyzer').min[1];
/* A long bag (the playtest's hero carried 42 stacks): thirty more stacks of plain materials. */
const MATERIALS = Object.keys(ITEMS).filter((id) => !ITEMS[id].kind && !ITEMS[id].type && !(id in ALPHA.inventory)).slice(0, 30);
/* The town prep: that long bag, and a tool and a piece of gear for sale (the Shop sells no supplies, AW-7). */
function longBag(env) {
  for (const id of MATERIALS) env.inventory[id] = 3;
  env.shop = Object.assign({}, env.shop, { offers: env.shop.offers.concat([{ offer: 'supply.bronze_axe', item: 'bronze_axe', kind: 'tool', price: 120 },
    { offer: 'supply.leather_gloves', item: 'leather_gloves', kind: 'gear', price: 160 }]) });
}

/* A read-only hook, served (never written to the tree): the World pane's runtime on window.__world (PH-10 reads the
   figures' screen spots), as tests/window-camera.mjs serves it. */
const PANE = 'src/app/world-pane.js';
const paneSrc = await readFile(join(ROOT, PANE), 'utf8');
if (!paneSrc.includes('    runtime.sync();\n')) throw new Error('phone-touch: the World hook anchor moved');
const WORLD_HOOK = { [PANE]: paneSrc.replace('    runtime.sync();\n', '    runtime.sync();\n    window.__world = runtime;\n') };

const PHONES = [{ width: 667, height: 375 }, { width: 844, height: 390 }, { width: 922, height: 423 }];
const tagOf = (vp) => vp.width + 'x' + vp.height;
const LOAD_MS = 15000;
/* A navigation is 380 module files on a shared machine; how long they take is no rule of this guard (a slow disk read it as RED). */
const NAV_MS = 90000;
const wait = (page, fn, arg, ms = LOAD_MS) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

function scripted(fixture, prep) {
  /* Like the real server, the residue a put stores comes back in every later envelope (client_state). */
  const s = { env: clone(fixture), version: 1, calls: [], residue: { showEveryWindow: { on: true, at: 1 } } };   // every window shown: the reveal is tests/path-reveal.mjs
  if (prep) prep(s.env);
  /* a fixture's own residue is where the server keeps it: the store every later envelope echoes */
  if (s.env.client_state) { s.residue = Object.assign({ showEveryWindow: { on: true, at: 1 } }, s.env.client_state); delete s.env.client_state; }
  /* The server states the Level itself (hr_state_of's `level` block): the stub states it for the XP a case set (./_server-level.mjs). */
  s.next = () => withServerLevel(Object.assign(clone(s.env), { version: ++s.version, client_state: clone(s.residue) }));
  return s;
}

async function stub(page, s, fonts) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  /* Shots load the real faces (a judgement needs them); the rules run offline on GitHub's own wide fallback, on every machine (tests/_test-fonts.mjs). */
  if (!fonts) await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const body = JSON.parse(r.request().postData() || '{}');
    s.calls.push({ name, body });
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    /* PH-36: a fixture with a name a slot */
    const named = (e, slot) => { if (e.stub_names) { e.name = e.stub_names[slot] || e.name; delete e.stub_names; }
      /* ...and a party of the account's own heroes: each slot its own seat in it */
      if (e.stub_seats) { if (e.party) e.party.self_seat = e.stub_seats[slot]; delete e.stub_seats; }
      return e; };
    /* one hero first (Tyler RD-Q6 a): no empty slot shows beside a hero, so the creation step's door here is a hero the server holds unnamed */
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(body, (slot) => (s.unnamedSlot1 && slot === 1 ? { ok: false, error: 'needs_name', slot: 1, hero_slots: [0, 1] } : named(s.next(), slot))));
    if (name === 'hr_load' && s.unnamedSlot1 && body.p_slot === 1) return json({ ok: false, error: 'needs_name', slot: 1, hero_slots: [0, 1] });
    if (name === 'hr_load') return json(named(s.next(), body.p_slot));
    if (name === 'hr-accrue') return json(Object.assign({ accrued: true }, named(s.next(), body.slot)));
    if (name === 'hr_put_client_states') { s.residue = Object.assign({}, s.residue, ...Object.values(body.p_puts || {})); return json({ ok: true }); }
    /* THE ACCOUNT'S COACH (1039-account-coach.sql): a case's cards read (its seeded residue coach.read) are the account's now; marks join them as a union */
    if (name === 'hr_account_coach') {
      if (!s.coach) { const c = s.residue && s.residue.coach; s.coach = { read: c && Array.isArray(c.read) ? c.read.slice() : [], taught: [], v: 1 }; }
      for (const k of ['read', 'taught']) for (const id of (body['p_' + k] || [])) if (!s.coach[k].includes(id)) { s.coach[k].push(id); s.coach.v++; }
      return json(Object.assign({ ok: true }, s.coach));
    }
    /* PH-9: a hunting block, held while s.holdRefill (s.releaseRefill answers it); s.onRefill is the server. */
    if (name === 'hr_time_buy' && s.onRefill) { if (s.holdRefill) await new Promise((ok) => { s.releaseRefill = ok; }); return json(s.onRefill(body)); }
    /* PH-14: her board; PH-16: a leave whose answer does not come (a tunnel). */
    if (name === 'hr_tally_view') return json({ ok: true, board: [], hunting: true });
    /* PH-42: the Jobs list's read, over the case's trade_jobs */
    if (name === 'hr_trade_job_quotes' && s.env.trade_jobs) return json(quotesAnswer(s.env.trade_jobs, s.env.now, s.version));
    if (name === 'hr_hunt_leave' && s.holdLeave) return undefined;
    if (name === 'hr_hunt_leave' && s.cutLeave) return r.abort('internetdisconnected');   // PH-52
    if (name === 'hr_hunt_party_invite_own' && s.holdOwnInvite) return undefined;
    return json({ ok: true });
  });
}

/* Signed in and playing: the bar (and, in a hunt, the party with both heroes). A reload keeps the session. */
async function play(page, base, town, crew = 2) {
  if (base) await page.goto(base + '/play.html', { waitUntil: 'domcontentloaded', timeout: NAV_MS });
  await wait(page, () => document.querySelector('form[data-auth="sign-in"], [data-app="play"][data-slot="0"], .hb-bar'));
  if (await page.$('form[data-auth="sign-in"]')) {
    await page.fill('input[name=email]', 'qa@example.test');
    await page.fill('input[name=password]', 'not-a-real-password');
    await page.click('.auth-submit');
  }
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"], .hb-bar'));
  if (await page.$('[data-app="play"][data-slot="0"]')) await page.click('[data-app="play"][data-slot="0"]');
  if (town) return wait(page, () => document.querySelector('.hb-bar') && document.querySelectorAll('.hb-slot[data-item]').length > 0 && document.querySelector('.hs-launchers'));
  return wait(page, (n) => document.querySelectorAll('.hp-m').length === n && document.querySelector('.ht-bar'), crew);
}

/* Rects in the viewport's px, and the plain facts every rule reads. */
const RECT = `window.__r = (q, root) => { const e = typeof q === 'string' ? (root || document).querySelector(q) : q;
  if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect();
  return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width, height: b.height }; };
  window.__onScreen = (r) => !!r && r.width > 0 && r.height > 0 && r.left >= -0.5 && r.top >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5;
  window.__cross = (a, b) => !!a && !!b && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  window.__hits = (e) => { if (!e) return false; const b = e.getBoundingClientRect(); const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!t && (t === e || e.contains(t)); };`;

/* ── PH-1 ── */
/* Configure action's shown heads and number cells that take a second line or run past their column, as "words height/size". */
const WRAPPED = () => Array.from(document.querySelectorAll('.ca-runs .ca-head > .ca-c, .ca-runs .ca-head > .ca-name, .ca-runs .ca-row .ca-c'))
  .filter((e) => e.getClientRects().length && getComputedStyle(e).display !== 'none' && (e.textContent || '').trim())
  .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().height > 1.8 * parseFloat(getComputedStyle(e).fontSize))
  .map((e) => e.textContent.trim() + ' ' + e.scrollWidth + '>' + e.clientWidth + 'px wide, ' + Math.round(e.getBoundingClientRect().height) + 'px tall at ' + getComputedStyle(e).fontSize);
/* A row's lock and what it needs: [{ id, locked, need }] for every row of the list shown. */
const NEEDS = () => Array.from(document.querySelectorAll('.ca-runs .ca-row')).map((r) => {
  const t = r.querySelector('.ca-need-t'), shown = !!t && t.getClientRects().length > 0;
  return { id: r.getAttribute('data-id'), locked: r.classList.contains('is-locked'), need: shown ? t.textContent : '', cut: shown && t.scrollWidth > t.clientWidth + 1 };
});
/* What the server's discipline and skills leave a spell row needing (src/shell/action-facts.js rowNeed, the window's own words). */
const { rowNeed } = await import(pathToFileURL(join(ROOT, 'src/shell/action-facts.js')).href);
const { ABILITIES } = await import(pathToFileURL(join(ROOT, 'src/data/abilities.js')).href);

/* PH-1 on a desktop: every tab whole (no head or cell wraps), every locked row says what it needs and an open one nothing. */
async function configureDesk(page, tag, fails, discipline) {
  await page.click('.hb-slot[data-slot="2"]');
  if (!(await wait(page, () => { const f = document.querySelector('[data-hs-win="configure-action"] .ca'); return f && !f.classList.contains('is-empty'); }))) { fails.push('PH-1 [' + tag + '] a bar slot did not open Configure action'); return null; }
  let spells = null;
  for (const tab of ['ammo', 'food', 'spells']) {
    await page.click('.ca-tab[data-tab="' + tab + '"]');
    if (await page.evaluate((t) => { const b = document.querySelector('.ca-tab[data-tab="' + t + '"][aria-selected="true"]') && document.querySelector('.ca-all'); return !!b && !b.hidden; }, tab)) { await page.click('.ca-all'); await page.click('.ca-tab[data-tab="' + tab + '"]'); }
    if (!(await wait(page, (t) => document.querySelector('.ca-tab[data-tab="' + t + '"][aria-selected="true"]') && document.querySelectorAll('.ca-runs .ca-row').length > 3, tab, 4000))) { fails.push('PH-1 [' + tag + '] the ' + tab + ' tab shows no list'); continue; }
    const cut = await page.evaluate(WRAPPED);
    if (cut.length) fails.push('PH-1 [' + tag + '] ' + tab + ': a head or cell wraps or runs past its column: ' + cut.slice(0, 4).join(' | '));
    const rows = await page.evaluate(NEEDS);
    const mute = rows.filter((r) => r.locked !== !!r.need);
    if (mute.length) fails.push('PH-1 [' + tag + '] ' + tab + ': a locked row says nothing of what it needs, or an open one says it needs something: ' + JSON.stringify(mute.slice(0, 3)));
    if (tab === 'spells') spells = rows;
  }
  /* a Shield hero's Hunter's Mark: the weapons that cast it, the window's own words for the server's discipline */
  if (discipline === 'shield') {
    const mark = (spells || []).find((r) => r.id === 'hunters_mark');
    const said = rowNeed({ type: 'ability', id: 'hunters_mark' }, { discipline });
    if (!mark || !said || mark.need !== said || mark.cut) fails.push('PH-1 [' + tag + '] a Shield hero\'s Hunter\'s Mark does not say it needs ' + JSON.stringify(said) + ': ' + JSON.stringify(mark));
  }
  return spells;
}

/* THE LIST GETS THE HEIGHT (UI audit 2026-11-18: at 922x423 the sheet showed the list's heads and no row): as the sheet opens, the
   action and its first condition share one line, and at least `want` whole rows show between the heads and the scroller's foot. */
async function listGetsHeight(page, tag, want, fails) {
  const fit = await page.evaluate(() => {
    const mid = document.querySelector('.ca-mid').getBoundingClientRect();
    const head = document.querySelector('.ca-runs .ca-head').getBoundingClientRect();
    const rows = Array.from(document.querySelectorAll('.ca-runs .ca-row')).filter((r) => { const b = r.getBoundingClientRect(); return b.top >= head.bottom - 0.5 && b.bottom <= mid.bottom + 0.5; }).length;
    const lead = document.querySelector('.ca-lead').getBoundingClientRect(), c0 = document.querySelector('.ca-cond[data-cond="0"]').getBoundingClientRect();
    const tall = (q) => { const e = document.querySelector(q); return e && e.getClientRects().length ? Math.round(e.getBoundingClientRect().height) : 0; };
    return { rows, scrolled: document.querySelector('.ca-mid').scrollTop, lead: Math.round((lead.top + lead.bottom) / 2), cond: Math.round((c0.top + c0.bottom) / 2),
      condH: Math.round(c0.height), mid: [Math.round(mid.top), Math.round(mid.bottom)], head: Math.round(head.top), sentence: tall('.ca-sentence') };
  });
  if (fit.scrolled || fit.rows < want || Math.abs(fit.lead - fit.cond) > 4 || fit.condH > 48) {
    fails.push('PH-1 [' + tag + '] the sheet opens with ' + fit.rows + ' whole rows (want ' + want + ') or the action and its condition on two lines: ' + JSON.stringify(fit));
  }
}

/* The audit's own view: in town at 922x423, three whole rows as the sheet opens. */
async function configureTownFits(page, tag, fails) {
  await page.click('.hb-slot[data-slot="2"]');
  if (!(await wait(page, () => { const f = document.querySelector('[data-hs-win="configure-action"] .ca'); return f && !f.classList.contains('is-empty'); }))) { fails.push('PH-1 [' + tag + '] a bar slot did not open Configure action in town'); return; }
  await page.waitForTimeout(300);
  await listGetsHeight(page, tag + ' in town', 3, fails);
}

async function configureFits(page, tag, fails) {
  await page.click('.hb-slot[data-slot="2"]');
  if (!(await wait(page, () => document.querySelector('[data-hs-win="configure-action"] .ca-rank')))) { fails.push('PH-1 [' + tag + '] a bar slot did not open Configure action'); return; }
  /* A press on a slot opens this, and a player may have meant to use it: the foot says the hero does it alone, clear of its buttons (QA 2026-11-04). Every icon at a whole pixel scale (28 px drew 0.875x). */
  const foot = await page.evaluate(() => { const p = document.querySelector('.ca-self'), r = p && p.getBoundingClientRect(), b = document.querySelector('.ca-foot [data-x="clear"]').getBoundingClientRect();
    return { said: !!r && r.width > 0 && /^It fires on its own/.test(p.textContent), clear: !!r && r.right <= b.left + 0.5, tall: r ? r.height : 0, icons: Array.from(document.querySelectorAll('.ca-ico .hh-icon')).map((e) => e.getBoundingClientRect().width).filter((w) => w > 0) }; });
  if (!foot.said || !foot.clear) fails.push('PH-1 [' + tag + '] the foot does not say the hero acts alone, or lies on its buttons: ' + JSON.stringify(foot));
  if (!foot.icons.length || foot.icons.some((w) => Math.abs(w - 32) > 0.01)) fails.push('PH-1 [' + tag + '] an icon is off the whole-pixel scale: ' + JSON.stringify(foot.icons.slice(0, 4)));
  /* In a hunt the sheet starts under the hunt bar, 44 px lower than in town (configureTownFits holds town at 922x423). At 667x375 that
     band is 132 px: the sentence's two lines and the heads fill it, and one scroll brings the rows (below). */
  await listGetsHeight(page, tag, { '922x423': 2, '844x390': 1, '667x375': 0 }[tag] || 0, fails);
  for (const tab of ['spells', 'food', 'ammo']) {
    await page.click('.ca-tab[data-tab="' + tab + '"]');
    /* the whole list, locked rows too: it opens on what this hero can use now (fight-explains FE-3) */
    if (await page.evaluate(() => { const b = document.querySelector('.ca-all'); return !!b && !b.hidden; })) { await page.click('.ca-all'); await page.click('.ca-tab[data-tab="' + tab + '"]'); }
    if (!(await wait(page, (t) => document.querySelector('.ca-tab[data-tab="' + t + '"][aria-selected="true"]') && document.querySelectorAll('.ca-runs .ca-row').length > 3, tab, 4000))) {
      fails.push('PH-1 [' + tag + '] the ' + tab + ' tab shows no list'); continue;
    }
    /* The column heads: each shown head cell sits over the same column's cells (centre inside the cell). */
    const heads = await page.evaluate(() => Array.from(document.querySelectorAll('.ca-runs .ca-run')).map((run) => {
      const shown = (e) => getComputedStyle(e).display !== 'none' && e.getClientRects().length;
      const hc = Array.from(run.querySelectorAll('.ca-head > .ca-c')).filter(shown).map((e) => e.getBoundingClientRect());
      const row = run.querySelector('.ca-list .ca-row');
      const rc = row ? Array.from(row.querySelectorAll('.ca-c')).filter(shown).map((e) => e.getBoundingClientRect()) : [];
      const head = run.querySelector('.ca-head').getBoundingClientRect();
      const name = run.querySelector('.ca-head .ca-name').getBoundingClientRect();
      const off = hc.map((h, i) => { const r = rc[i]; const cx = h.left + h.width / 2; return r && cx >= r.left - 2 && cx <= r.right + 2 ? null : Math.round(cx); }).filter((x) => x !== null);
      const oneLine = hc.every((h) => h.top >= head.top - 0.5 && h.bottom <= head.bottom + 0.5 && Math.abs((h.top + h.bottom) / 2 - (name.top + name.bottom) / 2) < 12);
      return { run: run.getAttribute('data-run'), heads: hc.length, cells: rc.length, off, oneLine };
    }));
    for (const h of heads) {
      if (h.heads !== h.cells || h.off.length) fails.push('PH-1 [' + tag + '] ' + tab + ' / ' + h.run + ': ' + h.heads + ' head cells over ' + h.cells + ' columns, ' + h.off.length + ' off their column');
      else if (!h.oneLine) fails.push('PH-1 [' + tag + '] ' + tab + ' / ' + h.run + ': a column head wrapped below the row of heads');
    }
    /* ...and no head or cell takes a second line or runs past its column (a head that wrapped grew the row of heads with it, so
       the line-up above never saw "g per HP, cheapest first" stand four lines tall) */
    const cut = await page.evaluate(WRAPPED);
    if (cut.length) fails.push('PH-1 [' + tag + '] ' + tab + ': a head or cell wraps or runs past its column: ' + cut.slice(0, 4).join(' | '));
    /* Scroll the list the way a thumb (or a wheel) does, over its first row (or the middle of a short screen when
       that row is further down), until its last row shows. A new tab's list starts at its first row. */
    const first = await page.evaluate(() => { const r = window.__r('.ca-runs .ca-row'); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2, vh: innerHeight }; });
    if (!first || first.y > first.vh) { fails.push('PH-1 [' + tag + '] ' + tab + ': the list starts below the screen'); continue; }
    if (first.y < 0) { fails.push('PH-1 [' + tag + '] ' + tab + ': the tab opened with its list scrolled past its first row'); continue; }
    await page.mouse.move(first.x, Math.min(first.y, first.vh * 0.55));
    let seen = null;
    for (let i = 0; i < 60; i++) {
      seen = await page.evaluate(() => { const rows = document.querySelectorAll('.ca-runs .ca-row'); const last = rows[rows.length - 1];
        return { on: window.__onScreen(window.__r(last)) && window.__hits(last), n: rows.length }; });
      if (seen.on) break;
      await page.mouse.wheel(0, 120);
      await page.waitForTimeout(30);
    }
    if (!seen.on) fails.push('PH-1 [' + tag + '] ' + tab + ': the last of ' + seen.n + ' rows never scrolls on screen inside the sheet');
    const keep = await page.evaluate(() => Object.fromEntries([['Save', '.ca-foot [data-x="save"]'], ['Cancel', '.ca-foot [data-x="cancel"]'], ['the close', '.ca-close']]
      .map(([k, q]) => { const e = document.querySelector(q); return [k, window.__onScreen(window.__r(e)) && window.__hits(e)]; })));
    for (const [k, ok] of Object.entries(keep)) if (!ok) fails.push('PH-1 [' + tag + '] ' + tab + ': ' + k + ' is off screen or covered with the list scrolled down');
  }
  /* The page itself never slides sideways (at 667 px a too-wide icon row let a tap pan the whole game 43 px). */
  const pan = await page.evaluate(() => { const d = document.scrollingElement; const app = document.querySelector('.app');
    return { doc: d.scrollWidth - innerWidth, left: d.scrollLeft + (app ? app.scrollLeft : 0) }; });
  if (pan.doc > 0 || pan.left) fails.push('PH-1 [' + tag + '] the page pans sideways: ' + pan.doc + ' px wider than the screen, slid ' + pan.left + ' px');
  /* ...and never will: the screen layer is the screen. Once the moved widgets came to be clamped on screen (widget-move,
     v0.2.46) nothing of today's fixture runs past the edge, so a screen widget wider than its room is planted (the 667 px
     icon row of 10-24, a long name, a future widget at its default place): the page still may not widen. */
  const wide = await page.evaluate(() => { const scr = document.querySelector('.hs-screen'); if (!scr) return null;
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;top:0;left:calc(100% - 40px);width:480px;height:8px;pointer-events:none';
    scr.appendChild(probe);
    const out = { doc: document.scrollingElement.scrollWidth - innerWidth, past: probe.getBoundingClientRect().right - innerWidth };
    probe.remove(); return out; });
  if (!wide) fails.push('PH-1 [' + tag + '] CONTROL: no screen layer (.hs-screen)');
  else if (wide.past <= 0) fails.push('PH-1 [' + tag + '] CONTROL: the planted wide widget does not run past the screen');
  else if (wide.doc > 0) fails.push('PH-1 [' + tag + '] a screen widget wider than its room widens the page by ' + wide.doc + ' px');
}

/* ── PH-2 ── */
const AN = `({ an: window.__r('.ha-analyzer'), bar: window.__r('.ht-bar'), hub: window.__r('.hb-bar'), party: window.__r('.hp-party'),
  pressed: (document.querySelector('[data-hs-act="details"]') || {}).getAttribute && document.querySelector('[data-hs-act="details"]').getAttribute('aria-pressed') })`;
const anState = (page) => page.evaluate((src) => (0, eval)(src), AN);
async function analyzerToggles(page, base, tag, fails, phone) {
  const details = '.ht-bar [data-hs-act="details"]';
  /* A press a thumb can make: the button on top where it is pressed (a panel over it eats the press). */
  const pressDetails = async () => { if (await page.click(details, { timeout: 2500 }).then(() => true, () => false)) return true;
    fails.push('PH-2 [' + tag + '] Hunt details cannot be pressed (something lies over it)'); return false; };
  let a = await anState(page);
  if (phone && a.an) fails.push('PH-2 [' + tag + '] the analyzer shows on a phone before Hunt details is pressed');
  if (!phone && !a.an) fails.push('PH-2 [' + tag + '] the analyzer does not show by default on a desktop');
  if (!phone) { if (!(await pressDetails())) return; await page.waitForTimeout(250); a = await anState(page); if (a.an) fails.push('PH-2 [' + tag + '] Hunt details did not hide a shown analyzer'); }
  if (!(await pressDetails())) return;
  await page.waitForTimeout(300);
  a = await anState(page);
  if (!a.an) { fails.push('PH-2 [' + tag + '] Hunt details did not show the analyzer'); return; }
  if (a.pressed !== 'true') fails.push('PH-2 [' + tag + '] Hunt details does not read pressed while the analyzer shows (' + a.pressed + ')');
  if (window_cross(a.an, a.bar)) fails.push('PH-2 [' + tag + '] the analyzer covers the hunt bar: ' + JSON.stringify([a.an, a.bar]));
  if (window_cross(a.an, a.hub)) fails.push('PH-2 [' + tag + '] the analyzer runs over the action bar: ' + JSON.stringify([a.an, a.hub]));
  if (!(await pressDetails())) return;
  await page.waitForTimeout(300);
  a = await anState(page);
  if (a.an) fails.push('PH-2 [' + tag + '] a second press on Hunt details did not hide the analyzer');
  else if (a.pressed !== 'false') fails.push('PH-2 [' + tag + '] Hunt details still reads pressed with the analyzer hidden');
  /* Its own close: the phone's (on a desktop, as every HUD panel, Hunt details and HUD layout hide it). */
  if (!phone) return;
  if (!(await anState(page)).an && !(await pressDetails())) return;
  await page.waitForTimeout(300);
  const close = await page.evaluate(() => { const b = Array.from(document.querySelectorAll('.ha-analyzer button')).find((x) => /close|hide/i.test(x.getAttribute('aria-label') || x.textContent));
    if (!b) return 'none'; const r = window.__r(b); if (!window.__onScreen(r) || !window.__hits(b)) return 'covered'; if (r.height < 40 || r.width < 40) return 'small ' + Math.round(r.width) + 'x' + Math.round(r.height); b.click(); return 'ok'; });
  await page.waitForTimeout(300);
  if (close !== 'ok') fails.push('PH-2 [' + tag + '] the analyzer has no close a thumb can press (' + close + ')');
  else if ((await anState(page)).an) fails.push('PH-2 [' + tag + '] the analyzer\'s close did not hide it');
  /* Closed stays closed after a reload; open comes back clear of the hunt bar. */
  await page.waitForTimeout(2200);   // the residue put (debounced: residueDebounceMs, 1.5 s)
  await page.reload({ waitUntil: 'domcontentloaded', timeout: NAV_MS });
  await play(page, null, false);
  await page.evaluate(RECT);
  await page.waitForTimeout(500);
  if ((await anState(page)).an) { fails.push('PH-2 [' + tag + '] a closed analyzer came back after a reload'); return; }
  if (!(await pressDetails())) return;
  await page.waitForTimeout(2200);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: NAV_MS });
  await play(page, null, false);
  await page.evaluate(RECT);
  await page.waitForTimeout(600);
  a = await anState(page);
  if (!a.an) fails.push('PH-2 [' + tag + '] an open analyzer did not come back after a reload');
  else if (window_cross(a.an, a.bar)) fails.push('PH-2 [' + tag + '] after a reload the analyzer covers the hunt bar: ' + JSON.stringify([a.an, a.bar]));
}
/* A FIGHT SHOWN OVER THE TOWN (a training session at the yard). Before v0.2.141 the World kept its title row there, so the hunt bar's foot was
   48 px lower than in a hunt and 667x375 left 110 px above the action bar, under the analyzer's 120 px floor: Details stepped it below the bar,
   off the screen, and showed nothing (lane/a-training-leftovers). The row is in the top bar now (667x375: 156 px), so 667x320 is where the floor
   must yield. Opened, it lies wholly on screen, clear of both bars, its close a thumb's. */
const atTheYard = (env) => {
  env.hunt = Object.assign({}, env.hunt, { hunt_id: 'training_yard_melee' });
  env.state = Object.assign({}, env.state, { active_kind: 'combat', active_id: 'training_yard_melee' });
  env.training = { skills: ['melee', 'ranged', 'magic', 'defense'], max_hours: 12, quotes: [{ skill: 'melee', level: 20, fee_h: 170, xp_h: 30000, hours_to_next: 1 }],
    run: { skill: 'melee', where: 'yard', since: new Date(env.hunt_server_now_ms - 20 * 60000).toISOString(), fee_h: 170, paid: 340, boosted: false, boost_ms: 0 },
    last_stop: null, rate: { xp_h: 30000, xp_h_item: 90000, boost_pm: 3000, min_level: 10, level: 20 }, gear: [], offers: [], shop: { on: false, today: 0, max: 10 } };
};
async function analyzerOverTown(page, tag, fails, underFloor = false) {
  if (!(await wait(page, () => /^Training Melee/.test((document.querySelector('.ht-bar .ht-name') || {}).textContent || '')
    && document.querySelector('#panel-world[data-scene]') && document.querySelector('#panel-world').getAttribute('data-scene') !== 'hunt', null, 6000))) {
    fails.push('PH-2 [' + tag + '] CONTROL: no training session shown over the town'); return;
  }
  if (!(await page.click('.ht-bar [data-hs-act="details"]', { timeout: 2500 }).then(() => true, () => false))) { fails.push('PH-2 [' + tag + '] Details cannot be pressed'); return; }
  await page.waitForTimeout(400);
  /* where the floor must yield, the room hud-room.js gives the analyzer is under its floor (HUD_WIDGETS min), or this size proves nothing of it */
  if (underFloor) {
    const room = await page.evaluate(() => parseFloat((document.querySelector('[data-hs-widget="analyzer"]') || { style: { getPropertyValue: () => '' } }).style.getPropertyValue('--hs-room')));
    if (!(room < ANALYZER_FLOOR)) { fails.push('PH-2 [' + tag + '] CONTROL: the analyzer has ' + room + ' px under the hunt bar, not under its ' + ANALYZER_FLOOR + ' px floor'); return; }
  }
  const a = await page.evaluate(() => { const c = document.querySelector('.ha-analyzer .ha-close');
    return { an: window.__r('.ha-analyzer'), hub: window.__r('.hb-bar'), bar: window.__r('.ht-bar'), close: !!c && window.__onScreen(window.__r(c)) && window.__hits(c),
      on: window.__onScreen(window.__r('.ha-analyzer')), train: !!window.__r('.ha-analyzer .ha-train'),
      /* ...and its widget's box, what a stacked widget (the tally) sits under: its floor yields to the room too (shell.js), or it runs off the screen */
      box: window.__onScreen(window.__r('[data-hs-widget="analyzer"]')) }; });
  if (!a.an || !a.on || !a.close || !a.box) fails.push('PH-2 [' + tag + '] Details opened no analyzer wholly on screen (its panel and its widget box) with a close in reach: ' + JSON.stringify(a));
  else if (!a.train) fails.push('PH-2 [' + tag + '] CONTROL: the analyzer does not show the training session');
  else if (window_cross(a.an, a.hub)) fails.push('PH-2 [' + tag + '] the analyzer runs over the action bar: ' + JSON.stringify([a.an, a.hub]));
  else if (window_cross(a.an, a.bar)) fails.push('PH-2 [' + tag + '] the analyzer covers the hunt bar: ' + JSON.stringify([a.an, a.bar]));
}
function window_cross(a, b) { return !!a && !!b && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5; }

/* ── PH-3 ── */
async function portrait(browser, base, fails, shots) {
  const CASES = [
    { vp: { width: 390, height: 844 }, touch: true, want: true }, { vp: { width: 375, height: 812 }, touch: true, want: true },
    { vp: { width: 844, height: 390 }, touch: true, want: false }, { vp: { width: 768, height: 1024 }, touch: true, want: false },
    { vp: { width: 1024, height: 768 }, touch: true, want: false }, { vp: { width: 1440, height: 900 }, touch: false, want: false },
    { vp: { width: 390, height: 844 }, touch: false, want: false },
  ];
  for (const c of CASES) {
    const tag = tagOf(c.vp) + (c.touch ? ' touch' : ' desktop');
    const ctx = await browser.newContext({ viewport: c.vp, hasTouch: c.touch, isMobile: c.touch });
    const page = await ctx.newPage();
    const s = scripted(ALPHA);
    await stub(page, s, !!shots);
    await page.goto(base + '/play.html', { waitUntil: 'domcontentloaded', timeout: NAV_MS });
    await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
    await page.waitForTimeout(200);
    const r = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('body *')).filter((e) => /sideways/i.test(e.textContent || '') && e.children.length === 0 && e.getClientRects().length);
      const top = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      const screen = top && top.closest('[role="alert"], [role="dialog"], [aria-modal]');
      const box = screen && screen.getBoundingClientRect();
      const words = screen ? Array.from(screen.querySelectorAll('*')).filter((e) => e.childNodes.length && (e.textContent || '').trim() && e.getClientRects().length).map((e) => parseFloat(getComputedStyle(e).fontSize)) : [];
      return { shown: cards.length > 0, onTop: !!screen && /sideways/i.test(screen.textContent), full: !!box && box.left <= 0.5 && box.top <= 0.5 && box.right >= innerWidth - 0.5 && box.bottom >= innerHeight - 0.5,
        minPx: words.length ? Math.min(...words) : null };
    });
    if (c.want && !(r.shown && r.onTop && r.full)) fails.push('PH-3 [' + tag + '] a phone held upright sees no full-screen "turn sideways" card on top: ' + JSON.stringify(r));
    if (c.want && r.shown && !(r.minPx >= 12)) fails.push('PH-3 [' + tag + '] the turn-sideways card has text at ' + r.minPx + ' px');
    if (!c.want && r.shown) fails.push('PH-3 [' + tag + '] the turn-sideways card shows where it must not');
    if (shots && c.want && c.vp.width === 390) await page.screenshot({ path: join(shots, 'portrait-390x844-turn-sideways.png') });
    await ctx.close();
  }
  /* PLAY IN LANDSCAPE (src/platform/turn-phone.js): pressed, it asks for full screen and then the lock; a browser with no lock never shows it, and one that
     refuses the lock is taken out of full screen and loses the button. The browser's own two calls are stood in for: a headless one cannot turn. */
  for (const [phone, want] of [['turns', { seen: true, calls: 'full landscape', after: true, h: true }], ['refuses', { seen: true, calls: 'full landscape exit', after: false, h: true }], ['has no lock', { seen: false, calls: '', after: false, h: true }],
    ['has no full screen', { seen: false, calls: '', after: false, h: true }]]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.addInitScript((kind) => {
      window.__turn = []; let full = null;
      Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => kind !== 'has no full screen' });
      Object.defineProperty(Document.prototype, 'fullscreenElement', { get: () => full });
      Element.prototype.requestFullscreen = async function () { full = this; window.__turn.push('full'); };
      Document.prototype.exitFullscreen = async () => { full = null; window.__turn.push('exit'); };
      ScreenOrientation.prototype.lock = kind === 'has no lock' ? undefined : async (o) => { window.__turn.push(o); if (kind === 'refuses') throw new DOMException('no', 'NotSupportedError'); };
    }, phone);
    await stub(page, scripted(ALPHA), !!shots);
    await page.goto(base + '/play.html', { waitUntil: 'domcontentloaded', timeout: NAV_MS });
    await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
    await page.waitForTimeout(300);
    const button = page.locator('.turn-phone-go'), seen = await button.isVisible();
    const tall = seen ? (await button.boundingBox()).height : 0;
    if (shots && phone === 'turns') await page.screenshot({ path: join(shots, 'portrait-390x844-play-in-landscape.png') });
    if (seen) { await button.tap(); await page.waitForTimeout(150); }
    const got = { seen, calls: await page.evaluate(() => window.__turn.join(' ')), after: await button.isVisible(), h: !seen || tall >= 44 };
    if (JSON.stringify(got) !== JSON.stringify(want)) fails.push('PH-3 Play in Landscape on a phone that ' + phone + ': ' + JSON.stringify(got) + ', want ' + JSON.stringify(want));
    await ctx.close();
  }
}

/* ── PH-4 ── */
async function settingsTouch(page, tag, fails) {
  await page.keyboard.press('Escape');   // Escape opens Settings with no window open
  if (!(await wait(page, () => document.querySelector('[data-hs-win="settings"] .st-tab[data-cat="interface"]'), null, 4000))) { fails.push('PH-4 [' + tag + '] Settings did not open'); return; }
  await page.click('.st-tab[data-cat="interface"]');
  await page.waitForTimeout(250);
  const rows = await page.evaluate(() => Array.from(document.querySelectorAll('[data-page="interface"] .st-row:not([hidden])')).map((row) => {
    const c = row.querySelector('input[type="checkbox"], input[type="range"]');
    if (!c) return null;
    const labels = Array.from(c.labels || []);
    const tall = Math.max(0, ...labels.map((l) => l.getBoundingClientRect().height));
    return { id: row.getAttribute('data-row'), type: c.type, target: c.type === 'range' ? c.getBoundingClientRect().height : Math.max(tall, c.getBoundingClientRect().height), linked: labels.length > 0 };
  }).filter(Boolean));
  if (!rows.some((r) => r.type === 'checkbox')) fails.push('PH-4 [' + tag + '] no toggle on the Interface page');
  for (const r of rows) {
    if (r.type === 'checkbox' && r.target < 44) fails.push('PH-4 [' + tag + '] the ' + r.id + ' toggle can be pressed on a strip ' + Math.round(r.target) + ' px tall' + (r.linked ? '' : ' (its words are not its label)'));
    if (r.type === 'range' && r.target < 44) fails.push('PH-4 [' + tag + '] the ' + r.id + ' slider is ' + Math.round(r.target) + ' px tall to a thumb');
  }
  /* A press on the words flips the box. */
  const id = 'panel.online';
  await page.evaluate((i) => document.querySelector('[data-row="' + i + '"]').scrollIntoView({ block: 'center' }), id);
  await page.waitForTimeout(150);
  const before = await page.evaluate((i) => document.querySelector('[data-row="' + i + '"] input[type="checkbox"]').checked, id);
  const words = await page.evaluate((i) => window.__r('[data-row="' + i + '"] .st-label'), id);
  if (!words) { fails.push('PH-4 [' + tag + '] the ' + id + ' row has no words'); return; }
  await page.mouse.click(words.left + Math.min(40, words.width / 2), words.top + words.height / 2);
  await page.waitForTimeout(250);
  const after = await page.evaluate((i) => document.querySelector('[data-row="' + i + '"] input[type="checkbox"]').checked, id);
  if (after === before) fails.push('PH-4 [' + tag + '] a press on "' + id + '"\'s words did not flip its box');
}

/* ── PH-5 ── */
async function tallEnough(page, q, min, what, tag, fails) {
  const hs = await page.evaluate((s) => Array.from(document.querySelectorAll(s)).filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
    .map((e) => Math.round(e.getBoundingClientRect().height)), q);
  if (!hs.length) fails.push('PH-5 [' + tag + '] no ' + what + ' to measure');
  else if (Math.min(...hs) < min) fails.push('PH-5 [' + tag + '] ' + what + ' are ' + Math.min(...hs) + ' px tall (want >= ' + min + ')');
}
/* a window's frame stands before its contents (each window's own files load as it opens): its first press is in, or a busy runner's 8 s have passed */
const filled = async (page, id) => { await wait(page, (w) => document.querySelector('[data-hs-win="' + w + '"] .hs-win-body :is(button, select, input)'), id, 8000); return true; };
async function openKey(page, key, id) {
  for (let i = 0; i < 4 && await page.evaluate(() => document.querySelectorAll('[data-hs-win]:not(.is-leaving):not([data-hs-win="chat"])').length > 0); i++) {
    await page.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  }
  await page.keyboard.press(key);
  return await waitWin(page, id, 4000) && filled(page, id);
}
async function bagByTouch(page, tag, fails) {
  if (!(await openKey(page, 'v', 'shop'))) fails.push('PH-5 [' + tag + '] V did not open the Shop');
  else { await page.waitForTimeout(250); await tallEnough(page, '[data-hs-win="shop"] [data-hs-act="buy"]', 40, 'the Shop\'s Buy buttons', tag, fails); }
  if (!(await openKey(page, 'b', 'inventory'))) { fails.push('PH-5 [' + tag + '] B did not open the Inventory'); return; }
  await page.waitForTimeout(300);
  const pocket = '.hw-pocket[data-item="iron_helm"]';
  await page.evaluate((q) => document.querySelector(q).scrollIntoView({ block: 'center' }), pocket);
  if (!(await page.click(pocket, { timeout: 2500 }).then(() => true, () => false))) { fails.push('PH-5 [' + tag + '] the iron helm cannot be pressed in the bag'); return; }
  await page.hover(pocket, { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(300);
  const tip = await page.evaluate(() => { const t = document.querySelector('.hw-tip.is-on'); if (!t) return null; const r = window.__r(t);
    return { r, on: window.__onScreen(r), cut: t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1, vh: innerHeight }; });
  if (!tip) fails.push('PH-5 [' + tag + '] the iron helm shows no tooltip');
  else if (!tip.on || tip.cut) fails.push('PH-5 [' + tag + '] the tooltip does not fit the ' + tip.vh + ' px screen whole: ' + Math.round(tip.r.height) + ' px tall' + (tip.cut ? ', cut off' : '') + ' (' + Math.round(tip.r.top) + '..' + Math.round(tip.r.bottom) + ')');
  await page.mouse.move(2, 200);
  await page.waitForTimeout(200);
  const eq = await page.evaluate(() => { const b = document.querySelector('.hw-pick.is-on .hw-primary'); if (!b) return 'none'; return window.__onScreen(window.__r(b)) && window.__hits(b) ? 'ok' : 'off screen ' + JSON.stringify(window.__r(b)); });
  if (eq !== 'ok') fails.push('PH-5 [' + tag + '] with a long bag the picked item\'s Equip is not on screen (' + eq + ')');
  /* THE PICKED SLOT'S LIST OPENS IN VIEW (v0.2.141 gate, 922x423: a press on the doll's weapon opened its list 65 px under the sheet's fold) */
  await page.click('[data-hs-win="inventory"] .hw-doll .hw-slot[data-slot="weapon"]', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(300);
  const head = await page.evaluate(() => { const h = document.querySelector('[data-hs-win="inventory"] .hw-slothead'), b = document.querySelector('[data-hs-win="inventory"] [data-hs-body]');
    if (!h || !h.getClientRects().length) return null; const r = h.getBoundingClientRect(), k = b.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), from: Math.round(k.top), fold: Math.round(Math.min(k.bottom, innerHeight)) }; });
  if (!head || head.top < head.from - 1 || head.bottom > head.fold + 1) fails.push('PH-5 [' + tag + '] the weapon slot\'s list opens out of view: ' + JSON.stringify(head));
}

/* ── PH-6 ── A high Level's "What next" (the Coordinator's 10-24 gate: a Level 29 mage at 844x390, the card ran down
   over HP / XP / MP). Since the label sweep (2026-11-16) every goal is one short label, so the long card is a hero with many goals: first the deed
   (its name the server's longest: home-sections.js takes 60; since 12-targets 24.2 the day's goal leads and the harvest waits behind More), then
   the armor, the ground to hunt and the harvest (the longest list a line holds). A Level 29 mage who has walked the grounds above her.
   NO ENGLISH LABEL RUNS PAST FIVE LINES on a phone (set v0.2.135: the whole harvest list is 4 lines at 667x375 and fits every cap), so the card's
   words never scrolled and this rule proved nothing. The cap and its scroll are still the card's guard for longer words (a translation, a
   longer name), so PH-6 serves the deed row at five times its English (LONG_WORDS, through open()'s route): the layout reads the words the
   page draws, never where they came from. */
const LONG_ROW = "  goal_deed: 'Buy the {deed} in the House',";
const LONG_WORDS = async (page) => {
  const real = await readFile(join(ROOT, 'src/data/text/coach.js'), 'utf8');
  if (!real.includes(LONG_ROW)) throw new Error('PH-6: src/data/text/coach.js has no deed row ' + LONG_ROW);
  const body = real.replace(LONG_ROW, "  goal_deed: '" + Array(5).fill('Buy the {deed} in the House').join(', then ') + "',");
  await page.route(/\/src\/data\/text\/coach\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'Cache-Control': 'no-store' }, body }));
};
function longCoach(env) {
  env.state = Object.assign({}, env.state, { level_xp: charXpForLevel(29) + 100, gold: 5000 });
  env.hunt_settings = Object.assign({}, env.hunt_settings, { role: 'mage', discipline: 'staff' });
  env.skills = { magic: { xp: 9000000, level: 44 }, defense: { xp: 900, level: 5 } };
  /* the account's field with one plot of every crop ready (a Keep's ten plots): the longest list a line holds, behind the deed's More
     (hunt-tutorial.js nextGoal: the deed the purse covers leads, the harvest after the day's goals) */
  env.farm_land = { cap: 10, plot_level: 1, plots: Object.keys(CROPS).map((crop, i) => ({ i, crop, ready: true, ready_in_s: 0, waterable: false, regrows_left: 0, by: 0, by_name: 'Basil' })) };
  /* walked: the Warrens, Hask's Ford and the Slake, so no unwalked ground has better equipment for her */
  env.hunt_bests = { min_ms: 600000, grounds: Object.fromEntries(['coppercap_warrens', 'hasks_ford', 'the_slake'].map((g) => [g, { solo: { xp_h: 90000, balance_h: 100 }, party: null }])) };
  const materials = ['crow_quill', 'glowing_copper_fleck', 'mosslight_tendril', 'coppercaps_tallow', 'dented_copper_pot', 'skulkers_shiv', 'goblin_totem', 'foremans_lash', 'snare_wire', 'raw_bear_meat', 'raw_wolf_meat', 'magic_essence', 'cooked_shrimp', 'silk_thread', 'lamp_jelly', 'bone_chips'];
  env.home = { tier: 1, rooms: [], tiers: [{ offer: 'home.stonecross', name: 'Stonecross Manor with its Walled Garden and Old Cider House', tier: 2, need: 1, owned: false, gold: 1, items: Object.fromEntries(materials.map((id) => [id, 1500])) }] };
  /* the bag covers it: a deed short of a material is no next step (owner 2026-12-23, hunt-tutorial.js deedLine) */
  env.inventory = Object.assign({}, env.inventory, Object.fromEntries(materials.map((id) => [id, 1500])));
  /* the reactive cards a Level 29 hero has long since read (residue coach.read), and no better gear in its bag, so
     the coach is the long "What next" line, not "Your hero just ate" or "Wear what you found" */
  env.client_state = Object.assign({}, env.client_state, { coach: { read: ['first_eat', 'first_drink', 'fight_settings', 'storage', 'stamina_low'] } });
  if (env.inventory) for (const id of ['bronze_sword', 'steel_sword', 'iron_helm', 'iron_platebody', 'shortbow']) delete env.inventory[id];
}
const COACH = `(() => { const p = document.querySelector('.hs-widget .hs-pointer:not(.is-min)'); if (!p) return null;
  const t = p.querySelector('.hs-coach-text'), dash = p.querySelector('.hs-coach-min');
  return { id: p.getAttribute('data-tutorial'), card: window.__r(p), hub: window.__r('.hb-bar'), chars: (p.textContent || '').length, maxH: getComputedStyle(p).maxHeight, coachH: getComputedStyle(p).getPropertyValue('--coach-h'),
    dash: window.__onScreen(window.__r(dash)) && window.__hits(dash), text: t && window.__r(t), top: t ? t.scrollTop : 0, end: t ? t.scrollHeight - t.clientHeight : 0,
    lines: t ? t.clientHeight / parseFloat(getComputedStyle(t).lineHeight) : 0 }; })()`;
const coachState = (page) => page.evaluate((src) => (0, eval)(src), COACH);
/* longCoach's field stands ready, so its notice is up (alerts.js `crops`, 30 s), and on a short phone any alert puts the coach away (shell.js
   is-short-room). These rules are the coach's own, so the notice is dismissed first, as a player would. */
async function cropsSeen(page) {
  while (await page.click('.hw-alert-x', { timeout: 1500 }).then(() => true, () => false));
  await page.waitForTimeout(400);
}
async function coachFits(page, tag, fails, phone) {
  const c = await coachState(page);
  if (!c) { fails.push('PH-6 [' + tag + '] CONTROL: no open coach card'); return; }
  if (c.chars < 300) { fails.push('PH-6 [' + tag + '] CONTROL: the coach (' + c.id + ') says only ' + c.chars + ' characters, so it proves nothing'); return; }
  if (!phone) {
    /* THE DESKTOP'S HUNT CARD STANDS IN THE LEFT COLUMN (hud-room.js dockCoach; audit 2026-11-15 F1: under the hunt bar it lay on the hero): whole where the column has the room,
       else it ends above the action bar with its fold in reach and its words scroll to their end under a wheel. The town's card is never capped. */
    /* lane/b-ui-wave2 (set/v0.2.139) docked the TOWN card too, under the Tally in the right column (max-height --coach-h), so the town's card is
       judged as the hunt's: on screen above the action bar, its fold in reach, its words scrolled to their end. (Was: "the town's card is never capped".) */
    /* CHAT AT HOME IS THE CARD'S FLOOR (D-1 1.3 rule 5; art review 2026-11-21 #8): with no room above Chat the hunt card folds to its title under the hunt
       bar (hud-room.js is-coach-tight), so it has no words to scroll: its title stays on screen, clear of Chat, and nothing moved Chat for it */
    if (!c.text) {
      const chat = await page.evaluate(() => { const w = document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'); return w ? window.__r(w) : null; });
      const on = !!chat && c.card.left < chat.right && chat.left < c.card.right && c.card.top < chat.bottom && chat.top < c.card.bottom;
      if (!window_onScreen(c.card, page.viewportSize()) || on) fails.push('PH-6 [' + tag + '] the folded desktop coach is off screen or on Chat: ' + JSON.stringify({ card: c.card, chat }));
      return;
    }
    if (!c.hub || !window_onScreen(c.card, page.viewportSize()) || c.card.bottom > c.hub.top + 0.5) { fails.push('PH-6 [' + tag + '] the desktop coach card runs over the action bar or off the screen: ' + JSON.stringify(c.card)); return; }
    if (!c.dash) { fails.push('PH-6 [' + tag + '] the fold of the desktop coach is off screen or covered'); return; }
    /* whole where the column has the room: a desktop card's words scroll only once it has filled its room down to the action bar */
    { const cap = parseFloat(c.maxH), room = parseFloat(c.coachH);
      if (c.end > 0 && room > 0 && !(cap >= room - 2)) { fails.push('PH-6 [' + tag + '] the desktop coach scrolls ' + c.end + ' px capped at ' + c.maxH + ' inside a ' + Math.round(room) + ' px room'); return; } }
    await page.mouse.move(c.text.left + c.text.width / 2, c.text.top + c.text.height / 2);
    let d = c;
    for (let i = 0; i < 20 && d.top < d.end - 1; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(40); d = await coachState(page); }
    if (d.top < d.end - 1) fails.push('PH-6 [' + tag + '] the words of the desktop coach never scroll to their end (' + Math.round(d.top) + ' of ' + Math.round(d.end) + ' px)');
    return;
  }
  if (!c.hub) { fails.push('PH-6 [' + tag + '] CONTROL: no action bar'); return; }
  if (!window_onScreen(c.card, page.viewportSize()) || c.card.bottom > c.hub.top + 0.5) {
    fails.push('PH-6 [' + tag + '] the coach card runs ' + Math.round(c.card.bottom - c.hub.top) + ' px over the action bar (' + Math.round(c.card.top) + '..' + Math.round(c.card.bottom) + ', the bar at ' + Math.round(c.hub.top) + ')');
    return;
  }
  if (!c.dash) { fails.push('PH-6 [' + tag + '] the coach\'s fold is off screen or covered'); return; }
  /* A phone shows its scrollbar only while it scrolls: the words' box ends part-way into a line, so the cut says "more". */
  const part = c.lines % 1;
  if (c.end > 0 && (part < 0.25 || part > 0.75)) { fails.push('PH-6 [' + tag + '] the coach\'s words end on a whole line (' + c.lines.toFixed(2) + ' lines shown), so nothing says they scroll'); return; }
  /* Its words scroll to their end under a wheel (a thumb) over them, and the fold stays in reach and folds it. */
  await page.mouse.move(c.text.left + c.text.width / 2, c.text.top + c.text.height / 2);
  let s = c;
  for (let i = 0; i < 20 && s.top < s.end - 1; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(40); s = await coachState(page); }
  if (!(c.end > 0) || s.top < s.end - 1) { fails.push('PH-6 [' + tag + '] the coach\'s words never scroll to their end (' + Math.round(s.top) + ' of ' + Math.round(s.end) + ' px)'); return; }
  /* PH-27: the gold tip in the box's corner says the words go on, and goes when they end. */
  const atEnd = await goldIn(page, corner(s.text));
  await page.evaluate(() => { document.querySelector('.hs-widget .hs-pointer:not(.is-min) .hs-coach-text').scrollTop = 0; });
  await page.waitForTimeout(60);
  const atTop = await goldIn(page, corner(s.text));
  if (atTop < 4) fails.push('PH-27 [' + tag + '] a card with more words shows no gold tip (' + atTop + ' gold px in the corner)');
  if (atEnd > 1) fails.push('PH-27 [' + tag + '] the gold tip stays once the words have ended (' + atEnd + ' gold px)');
  await page.evaluate(() => { const t = document.querySelector('.hs-widget .hs-pointer:not(.is-min) .hs-coach-text'); t.scrollTop = t.scrollHeight; });
  if (!s.dash) { fails.push('PH-6 [' + tag + '] the coach\'s fold scrolls away with its words'); return; }
  if (!(await page.click('.hs-widget .hs-pointer .hs-coach-min', { timeout: 2500 }).then(() => true, () => false))) { fails.push('PH-6 [' + tag + '] the coach\'s fold cannot be pressed'); return; }
  if (!(await wait(page, () => document.querySelector('.hs-widget .hs-pointer.is-min'), null, 3000))) fails.push('PH-6 [' + tag + '] a press on the coach\'s fold did not fold it');
}
function window_onScreen(r, vp) { return !!r && r.left >= -0.5 && r.top >= -0.5 && r.right <= vp.width + 0.5 && r.bottom <= vp.height + 0.5; }
/* The corner of a card's words where its tip stands; gold px in a box of the screen, read by a blank page (the repo has no PNG reader). */
const corner = (t) => ({ x: Math.round(t.right - 14), y: Math.round(t.bottom - 10), width: 14, height: 10 });
async function goldIn(page, box) {
  const png = await page.screenshot({ clip: box });
  const blank = await page.context().newPage();
  try {
    return await blank.evaluate(async (b64) => {
      const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode();
      const c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
      const x = c.getContext('2d'); x.drawImage(i, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let k = 0; k < d.length; k += 4) if (d[k] > 170 && d[k + 1] > 110 && d[k + 2] < 130) n++;
      return n;
    }, png.toString('base64'));
  } finally { await blank.close(); }
}

/* ── PH-10 ── The first card of a hunt ("Your hero fights alone"): the hero and each party member, as boxes on screen
   (the figure's tile and the name plate a tile over it), never under the card. */
async function coachOffFight(page, tag, fails, phone, crew) {
  const f = await page.evaluate((units) => {
    const w = window.__world, s = w && w.stats();
    if (!s || !s.hunt || !s.hunt.hero) return null;
    const p = document.querySelector('[data-hs-widget="hunt-topbar"] > .hs-pointer:not(.is-min)');
    const t = 32 * s.z / s.dpr;
    const box = (x, y) => { const q = w.screenOf(x, y); return { left: q.x - t / 2, right: q.x + t / 2, top: q.y - 1.5 * t, bottom: q.y + t / 2 }; };
    const mates = (s.hunt.units || []).filter((u) => units.includes(u.unit) && u.unit !== s.hunt.hero.unit);
    return { card: p && window.__r(p), id: p && p.getAttribute('data-tutorial'), party: window.__r('.hp-party'),
      figures: [['the hero', box(s.hunt.hero.x, s.hunt.hero.y)]].concat(mates.map((u) => ['party unit ' + u.unit, box(u.x, u.y)])) };
  }, crew);
  if (!f) { fails.push('PH-10 [' + tag + '] CONTROL: no World runtime or no hero in the hunt'); return; }
  if (!f.card) { fails.push('PH-10 [' + tag + '] CONTROL: no open coach card under the hunt bar'); return; }
  if (f.figures.length !== crew.length) { fails.push('PH-10 [' + tag + '] CONTROL: ' + f.figures.length + ' figures drawn, want the hero and ' + (crew.length - 1) + ' party member(s)'); return; }
  if (!window_onScreen(f.card, page.viewportSize())) { fails.push('PH-10 [' + tag + '] the coach card runs off the screen: ' + JSON.stringify(f.card)); return; }
  /* the desktop too (audit 2026-11-15 F1: at 1280x720 the card under the centred hunt bar lay on the hero the camera centres) */
  const hit = f.figures.filter(([, b]) => window_cross(f.card, b)).map(([n, b]) => n + ' at ' + Math.round(b.left) + '..' + Math.round(b.right));
  if (hit.length) fails.push('PH-10 [' + tag + '] the coach card (' + f.id + ', ' + Math.round(f.card.left) + '..' + Math.round(f.card.right) + ' x '
    + Math.round(f.card.top) + '..' + Math.round(f.card.bottom) + ') lies on ' + hit.join(', '));
  /* ...and a card that only pushes the fight under the Party panel has hidden it all the same */
  if (!f.party) { fails.push('PH-10 [' + tag + '] CONTROL: no Party panel'); return; }
  const under = f.figures.filter(([, b]) => window_cross(f.party, b)).map(([n, b]) => n + ' at ' + Math.round(b.left) + '..' + Math.round(b.right));
  if (under.length) fails.push('PH-10 [' + tag + '] with the coach card up the camera puts ' + under.join(', ') + ' under the Party panel (its right edge ' + Math.round(f.party.right) + ')');
}

/* ── PH-7 ── THE PHONE'S OWN BAR (Tyler 10-25: "Not having it there is dangerous for the player"; "mobile needs its own
   bar"). Every fight control and the stamina "+" on screen, uncut by any box that clips it and pressable where it is
   drawn; the tutorial's hooks each on one shown element; the ring's words inside its disc; the last column of slots
   reachable by a sideways swipe over them when the screen is too narrow for all ten. */
const HOOKS = ['fight-settings', 'preset', 'stance', 'chase', 'distance', 'level', 'stamina', 'stamina-buy'];
const BAR_FIT = `(() => {
  const cut = (c) => { const r = c.getBoundingClientRect();
    for (let a = c.parentElement; a && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const q = a.getBoundingClientRect(); if (r.left < q.left - 0.5 || r.right > q.right + 0.5 || r.top < q.top - 0.5 || r.bottom > q.bottom + 0.5) return true; }
    return false; };
  const ctl = Array.from(document.querySelectorAll('.hb-plaque [data-opt="stance"], .hb-plaque [data-opt="chase"], .hb-plaque [data-opt="distance"], .hb-plaque .hb-more, .hb-plaque .hb-prep, .hb-set .hs-name, .hb-stam-buy'));
  const bad = ctl.filter((c) => !(window.__onScreen(window.__r(c)) && window.__hits(c) && !cut(c))).map((c) => (c.getAttribute('data-opt') || c.className) + (c.getAttribute('data-val') ? ' ' + c.getAttribute('data-val') : ''));
  const hooks = ${JSON.stringify(HOOKS)}.filter((h) => { const e = document.querySelectorAll('[data-coach-hook="' + h + '"]'); return e.length !== 1 || !window.__onScreen(window.__r(e[0])); });
  return { n: ctl.length, bad, hooks };
})()`;
async function barFits(page, tag, fails) {
  await wait(page, () => document.querySelector('.hb-plaque [data-opt="stance"]:not([disabled])'));
  const f = await page.evaluate((src) => (0, eval)(src), BAR_FIT);
  if (f.n < 9 || f.bad.length) fails.push('PH-7 [' + tag + '] fight controls off screen, cut or covered: ' + f.bad.join(', ') + ' (' + f.n + ' found)');
  if (f.hooks.length) fails.push('PH-7 [' + tag + '] the tutorial hooks missing, doubled or off screen: ' + f.hooks.join(', '));
  const ring = await page.evaluate((src) => (0, eval)(src), RING_WORDS);
  if (ring.err || !ring.n || ring.out.length || ring.bitmap || ring.crisp) fails.push('PH-7 [' + tag + '] the ring: ' + JSON.stringify(ring));
  const widest = await page.evaluate((src) => (0, eval)(src), RING_WORDS_WIDEST);
  if (widest.err || !widest.n || widest.out.length) fails.push('PH-7 [' + tag + '] the ring at its widest words (XP 99% under Level 999): ' + JSON.stringify(widest));
  /* A swipe over the slots (a sideways wheel, as a thumb scrolls) brings slots 10 and 20 into reach. */
  const g = await page.evaluate(() => window.__r('.hb-grid'));
  if (!g) { fails.push('PH-7 [' + tag + '] CONTROL: no slot block'); return; }
  await page.mouse.move(g.left + g.width / 2, g.top + g.height / 2);
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(240, 0); await page.waitForTimeout(40); }
  await page.waitForTimeout(250);
  const last = await page.evaluate(() => ['9', '19'].map((n) => { const s = document.querySelector('.hb-slot[data-slot="' + n + '"]'); const r = window.__r(s), g = window.__r('.hb-grid');
    return !!r && window.__onScreen(r) && window.__hits(s) && r.left >= g.left - 0.5 && r.right <= g.right + 0.5; }));
  if (last.some((x) => !x)) fails.push('PH-7 [' + tag + '] slots 10 and 20 cannot be reached by a swipe over the slots: ' + JSON.stringify(last));
}

/* ── PH-8 ── THE PHONE'S BAR NEVER COSTS THE DESKTOP (Tyler 10-25: "I don't want to sacrifice shit on desktop for mobile
   ever"). At 1280x800 (a Steam Deck), 1440x900 and 1920x1080 the bar is on screen, every filled slot's icon is 64 px (its
   32 art px at x2, the bigger icons he asked for), the setup, its buttons, target, stance, chase, distance and the
   stamina "+" are in view and pressable without opening anything (the Gold reserve lives in More settings), the ring's words sit inside its disc and no pixel
   medallion (its clock ticks and stepped bezel) is left. */
const DESK_BAR = `(() => {
  const bar = document.querySelector('.hb-bar').getBoundingClientRect();
  const icons = Array.from(document.querySelectorAll('.hb-slot[data-item] .hh-icon')).map((i) => Math.round(i.getBoundingClientRect().width) + 'x' + Math.round(i.getBoundingClientRect().height));
  const ctl = Array.from(document.querySelectorAll('.hb-plaque [data-opt]:not([data-opt="gold_floor"]), .hb-plaque .hb-more, .hb-plaque .hb-prep, .hb-set .hs-name, .hb-stam-buy'));
  return { inside: bar.left >= 0 && bar.right <= innerWidth && bar.bottom <= innerHeight, icons, n: ctl.length,
    hidden: ctl.filter((c) => !(window.__onScreen(window.__r(c)) && window.__hits(c))).map((c) => c.getAttribute('data-opt') || c.className) };
})()`;
async function desktopBar(page, tag, fails) {
  await wait(page, () => document.querySelector('.hb-plaque [data-opt="stance"]:not([disabled])'));
  const d = await page.evaluate((src) => (0, eval)(src), DESK_BAR);
  if (!d.inside) fails.push('PH-8 [' + tag + '] the desktop bar runs off the screen');
  if (!d.icons.length || d.icons.some((s) => s !== '64x64')) fails.push('PH-8 [' + tag + '] the slot icons are not 64 px (x2): ' + d.icons.join(' '));
  if (d.n < 9 || d.hidden.length) fails.push('PH-8 [' + tag + '] fight controls not in view and pressable on the desktop bar: ' + d.hidden.join(', ') + ' (' + d.n + ' found)');
  const ring = await page.evaluate((src) => (0, eval)(src), RING_WORDS);
  if (ring.err || !ring.n || ring.out.length || ring.bitmap || ring.crisp) fails.push('PH-8 [' + tag + '] the ring: ' + JSON.stringify(ring));
  const widest = await page.evaluate((src) => (0, eval)(src), RING_WORDS_WIDEST);
  if (widest.err || !widest.n || widest.out.length) fails.push('PH-8 [' + tag + '] the ring at its widest words (XP 99% under Level 999): ' + JSON.stringify(widest));
}

/* ── PH-9 ── THE STAMINA "+" (Tyler 10-25), on a phone (844x390): it opens a panel wholly on screen with the server's quote
   ("+2 h for 1,880 gp", "3 h 12 m of 10 h") and Buy in reach; Buy sends ONE hr_time_buy (a hunting block, 1058-hunting-blocks.sql)
   at that price and is off until the answer; the stamina shown moves only with the re-read; a refusal reads in words; today's
   blocks bought or too little gold turn Buy off with the reason and keep the "+"; the premium note tells a hero without
   premium what it adds, and a premium hero its day (fit bar D7: Premium was on and no screen said so). */
const H2 = 2 * 3600000;
/* the `time_blocks` section as hr_time_blocks_view states it: { hunt: quote } */
const blocks = (quote) => (quote ? { hunt: Object.assign({ kind: 'hunt' }, quote) } : quote);
const freeHero = (gold, quote) => (env) => {
  env.premium = { active: false };
  env.state = Object.assign({}, env.state, { gold });
  env.stamina = Object.assign({}, env.stamina, { ms: 11520000, max_ms: 36000000 });
  env.time_blocks = blocks(quote);
};
const QUOTE = { available: true, why: null, block_ms: H2, price: 1880, n: 2, bought: 1, per_day: 2 };
const PANEL = `(() => { const b = document.querySelector('.hb-buy'), q = (k) => b.querySelector(k), shown = (e) => !!e && e.getClientRects().length > 0;
  return { on: shown(b), whole: window.__onScreen(window.__r(b)), now: q('.hb-buy-now').textContent, quote: q('.hb-buy-quote').textContent, why: q('.hb-buy-why').textContent,
    premium: shown(q('.hb-buy-premium')), premiumText: q('.hb-buy-premium').textContent, off: q('.hb-buy-go').disabled, reach: window.__onScreen(window.__r(q('.hb-buy-go'))) && window.__hits(q('.hb-buy-go')),
    msg: q('.hb-buy-msg').textContent, plus: window.__onScreen(window.__r('.hb-stam-buy')) }; })()`;
const panelOf = (page) => page.evaluate((src) => (0, eval)(src), PANEL);
async function staminaBuy(open, fails, done) {
  const tag = '844x390', vp = { width: 844, height: 390 };
  const a = await open(vp, HUNT, freeHero(25000, QUOTE));
  if (!a.up) { fails.push('PH-9 the hunt did not mount'); await a.ctx.close(); return; }
  await a.page.click('.hb-stam-buy', { timeout: 2500 }).catch(() => null);
  await a.page.waitForTimeout(250);
  /* the player's ask: a coach card it would stand half over waits while it is up (QA pass 10), in a hunt and in town */
  const coachUp = () => a.page.evaluate(() => { const h = document.querySelector('.hs-hud'), p = document.createElement('div'); p.className = 'hs-pointer'; p.textContent = 'x'; h.appendChild(p); const up = p.getClientRects().length > 0; p.remove(); return up; });
  if (await coachUp()) fails.push('PH-9 [' + tag + '] a coach card stands under the open stamina panel');
  const p0 = await panelOf(a.page);
  if (!p0.on || !p0.whole || !p0.reach || !/\+2h for 1,880 gp/.test(p0.quote) || p0.off || p0.now !== '3h 12m of 10h') fails.push('PH-9 [' + tag + '] the "+" did not open the server\'s quote whole on screen: ' + JSON.stringify(p0));
  if (!p0.premium) fails.push('PH-9 [' + tag + '] a hero without premium is not told premium raises the cap');
  a.s.holdRefill = true;
  /* The first press asks, in the Shop's words, at the price the server quotes NOW (town rest moved it while the panel stood open, QA 11-14);
     nothing is sent until the second. */
  a.s.env.time_blocks = blocks(Object.assign({}, QUOTE, { price: 1840 }));
  await a.page.click('.hb-buy-go', { timeout: 2500 }).catch(() => null);
  await wait(a.page, () => /\?$/.test(document.querySelector('.hb-buy-quote').textContent), null, 4000);
  const asked = await panelOf(a.page);
  if (!/^Buy 2h of stamina for 1,840 gp\?$/.test(asked.quote) || a.s.calls.some((c) => c.name === 'hr_time_buy')) fails.push('PH-9 [' + tag + '] the first press on Buy (the server quotes 1,840 gp now): ' + JSON.stringify(asked));
  a.s.onRefill = () => { a.s.env.stamina = Object.assign({}, a.s.env.stamina, { ms: a.s.env.stamina.ms + H2 }); a.s.env.time_blocks = blocks(Object.assign({}, QUOTE, { price: 520, n: 2, bought: 1 })); return { ok: true }; };
  await a.page.click('.hb-buy-go', { timeout: 2500 }).catch(() => null);
  for (let i = 0; i < 40 && !a.s.calls.some((c) => c.name === 'hr_time_buy'); i++) await a.page.waitForTimeout(50);
  const mid = await panelOf(a.page);
  if (!mid.off || mid.now !== '3h 12m of 10h') fails.push('PH-9 [' + tag + '] Buy stayed on (or the stamina moved) before the server answered: ' + JSON.stringify(mid));
  a.s.holdRefill = false;
  if (a.s.releaseRefill) a.s.releaseRefill();
  const bought = await wait(a.page, () => document.querySelector('.hb-buy-now').textContent === '5h 12m of 10h' && document.querySelector('.hb-buy-msg').textContent === 'Stamina added', null, 6000);
  const sent = a.s.calls.filter((c) => c.name === 'hr_time_buy');
  if (sent.length !== 1 || sent[0].body.p_price !== 1840 || sent[0].body.p_kind !== 'hunt' || sent[0].body.p_slot !== 0 || !sent[0].body.p_idem) fails.push('PH-9 [' + tag + '] Buy sent ' + JSON.stringify(sent.map((c) => c.body)));
  if (!bought) fails.push('PH-9 [' + tag + '] after the server answered the panel reads ' + JSON.stringify(await panelOf(a.page)));
  /* A refusal that brings new server state replaces what the panel offers (lane/a-quote-changed; live 11-14: 197 gp shown, 169 quoted, every
     retry refused; "+1 m for 31 gp" offered at 11:59 h after the server said full): the price moved, then the bar filled. */
  const askThenBuy = async () => {
    await a.page.click('.hb-buy-go', { timeout: 2500 }).catch(() => null);
    await wait(a.page, () => /\?$/.test(document.querySelector('.hb-buy-quote').textContent), null, 4000);
    await a.page.click('.hb-buy-go', { timeout: 2500 }).catch(() => null);
  };
  a.s.onRefill = () => { a.s.env.time_blocks = blocks(Object.assign({}, QUOTE, { price: 410, n: 2, bought: 1 })); return { ok: false, error: 'quote_changed', time_blocks: a.s.env.time_blocks }; };
  a.s.env.time_blocks = blocks(Object.assign({}, QUOTE, { price: 520, n: 2, bought: 1 }));
  await askThenBuy();   // the question reads 520 (the server's then); the server moves to 410 under the second press
  const moved = await wait(a.page, () => /^Prices changed\. Check the total and try again\.$/.test(document.querySelector('.hb-buy-msg').textContent) && / 410 gp$/.test(document.querySelector('.hb-buy-quote').textContent), null, 6000);
  if (!moved) fails.push('PH-9 [' + tag + '] after quote_changed (the server quotes 410 gp) the panel reads ' + JSON.stringify(await panelOf(a.page)));
  a.s.onRefill = () => { a.s.env.stamina = Object.assign({}, a.s.env.stamina, { ms: 50400000 }); a.s.env.time_blocks = blocks({ available: false, why: 'stamina_full', block_ms: H2, n: 2, bought: 1, per_day: 2 });
    return { ok: false, error: 'stamina_full', time_blocks: a.s.env.time_blocks }; };
  await askThenBuy();
  const full = await wait(a.page, () => document.querySelector('.hb-buy-go').disabled && /^Stamina full$/.test(document.querySelector('.hb-buy-why').textContent), null, 6000);
  if (!full) fails.push('PH-9 [' + tag + '] after the server said the bar is full the panel still offers a block: ' + JSON.stringify(await panelOf(a.page)));
  await done(a, tag);
  /* The time left reads "3h 12m", "14h" on the hour and "1d" in the day's first minute (red at 10:00 UTC, run 51560036644). */
  /* Cannot be bought: Buy off with the server's words, the "+" still there; a free hero is told what premium adds, a premium hero its day
     (fit bar D7), the beta's with no end */
  for (const [label, prep, words, premium] of [
    ['today\'s blocks bought', freeHero(25000, { available: false, why: 'block_limit', block_ms: H2, n: 2, bought: 2, per_day: 2 }), /^Daily stamina purchase limit reached\. Resets in (?:1d|\d+h(?: \d+m)?|\d+m)\.$/, /^Premium: \+2h stamina cap$/],
    ['not enough gold, a premium hero', (env) => { freeHero(100, QUOTE)(env); env.premium = { active: true }; }, /^Not enough gold$/, /^Premium: 12h hunting day$/]]) {
    const o = await open(vp, HUNT, prep);
    if (!o.up) { fails.push('PH-9 [' + label + '] the hunt did not mount'); await o.ctx.close(); continue; }
    await o.page.click('.hb-stam-buy', { timeout: 2500 }).catch(() => null);
    await o.page.waitForTimeout(250);
    const p = await panelOf(o.page);
    if (!words.test(p.why) || !p.off || !p.plus) fails.push('PH-9 [' + tag + '] ' + label + ': ' + JSON.stringify(p));
    if (!p.premium || !premium.test(p.premiumText)) fails.push('PH-9 [' + tag + '] ' + label + ': the premium note reads ' + JSON.stringify(p.premium ? p.premiumText : null) + ', want ' + premium);
    await done(o, tag);
  }
  /* PH-9b THE QUESTION'S PRESSES ARE WHOLE (QA pass 9, 1440x900: "Buy for 217,064 gp" pushed Cancel 14 px out of the 280 px box): a six-figure
     price on the desktop and the phone, both presses inside the box and pressable */
  for (const big of [{ width: 1440, height: 900 }, vp]) {
    const at = big.width + 'x' + big.height;
    const o = await open(big, HUNT, freeHero(99000000, Object.assign({}, QUOTE, { price: 88217064 })));
    if (!o.up) { fails.push('PH-9b [' + at + '] the hunt did not mount'); await o.ctx.close(); continue; }
    await o.page.click('.hb-stam-buy', { timeout: 2500 }).catch(() => null);
    await o.page.waitForTimeout(250);
    await o.page.click('.hb-buy-go', { timeout: 2500 }).catch(() => null);
    await wait(o.page, () => /\?$/.test(document.querySelector('.hb-buy-quote').textContent), null, 4000);
    const box = await o.page.evaluate(() => {
      const b = document.querySelector('.hb-buy').getBoundingClientRect();
      return ['.hb-buy-go', '.hb-buy-no'].map((q) => { const e = document.querySelector(q), r = window.__r(e);
        return { q, shown: e.getClientRects().length > 0, in: r.left >= b.left - 0.5 && r.right <= b.right + 0.5, hits: window.__hits(e), whole: e.scrollWidth <= e.clientWidth + 1 }; });
    });
    for (const b of box) if (!b.shown || !b.in || !b.hits || !b.whole) fails.push('PH-9b [' + at + '] ' + b.q + ' is not whole in the question: ' + JSON.stringify(b));
    await done(o, at);
  }
}

/* ── PH-18 to PH-24 ── THE PANEL'S SECOND READ (2026-11-01, art/review/player-feedback-2026-11-01/phone-perf.txt on lane/f2-phone-perf). */
const insideSheet = (page, win, q) => page.evaluate(([w, s]) => { const sheet = window.__r('[data-hs-win="' + w + '"]');
  return Array.from(document.querySelectorAll('[data-hs-win="' + w + '"] ' + s)).filter((e) => e.getClientRects().length).map((e) => { const r = window.__r(e); return { t: (e.textContent || e.value || '').trim().slice(0, 18), in: r.left >= sheet.left - 0.5 && r.right <= sheet.right + 0.5, on: window.__onScreen(r) }; }); }, [win, q]);
async function coachSheet(page, tag, fails) {
  await page.click('.hs-launch[data-hs-open="hunts"]', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelector('[data-hs-win="hunts"] .hs-win-coach .hs-pointer') && document.querySelector('.hw-hunt b'), null, 4000))) { fails.push('PH-18 [' + tag + '] CONTROL: no card in Hunts'); return; }
  await page.waitForTimeout(250);
  const f = await page.evaluate(() => { const card = window.__r('[data-hs-win="hunts"] .hs-win-coach .hs-pointer'), sheet = window.__r('[data-hs-win="hunts"]'), name = document.querySelector('.hw-hunt b'), r = window.__r(name);
    return { over: Math.max(0, card.right - sheet.left), on: window.__onScreen(r) && document.elementFromPoint(r.left + 8, r.top + r.height / 2) !== null && name.contains(document.elementFromPoint(r.left + 8, r.top + r.height / 2)), name: name.textContent, cardOn: window.__onScreen(card) }; });
  if (f.over > 0.5) fails.push('PH-18 [' + tag + '] the card in Hunts lies ' + Math.round(f.over) + ' px over the sheet, not beside it');
  if (!f.cardOn) fails.push('PH-18 [' + tag + '] the card beside the sheet runs off the screen');
  if (!f.on) fails.push('PH-18 [' + tag + '] the ground the card names (' + f.name + ') is covered or off screen');
  await page.click('.hw-hunt[data-hunt="millrace_sewer"]', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(300);
  const g = await page.evaluate(() => ({ body: window.__r('[data-hs-win="hunts"] .hs-win-body').height, enter: (() => { const b = document.querySelector('.hw-hunt-enter'); return !!b && window.__onScreen(window.__r(b)) && window.__hits(b); })() }));
  if (g.body < 165 || !g.enter) fails.push('PH-18 [' + tag + '] a ground\'s page gets ' + Math.round(g.body) + ' px beside its card, Enter ' + g.enter);
}
/* The how-to already stands aside on every screen (shell.css .is-hint), so a hero in town no longer tells: only a hero mid-hunt with a Hunts card
   up still has a note, "You are hunting in …", and on a phone it gives the sheet's room to the card and the grounds as well. */
async function coachSheetHunting(page, tag, fails) {
  await page.click('.hs-launch[data-hs-open="hunts"]', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelector('[data-hs-win="hunts"] .hs-win-coach') && document.querySelector('.hw-hunts-now') && document.querySelector('.hw-hunt b'), null, 4000))) { fails.push('PH-18 [' + tag + '] CONTROL: no Hunts window mid-hunt'); return; }
  /* no card of today's chain points into Hunts mid-hunt (the Sewer's waits for town since playtest loop 8), so a card is planted, as AW-62 does */
  await page.evaluate(() => document.querySelector('[data-hs-win="hunts"] .hs-win-coach').insertAdjacentHTML('beforeend', '<p class="hs-pointer"><b>A card</b></p>'));
  await page.waitForTimeout(250);
  const n = await page.evaluate(() => { const note = document.querySelector('.hw-hunts-now'); return { hint: note.classList.contains('is-hint'), said: note.textContent, box: note.getClientRects().length }; });
  if (n.hint || !/^You're hunting /.test(n.said)) fails.push('PH-18 [' + tag + '] CONTROL: mid-hunt the note reads ' + JSON.stringify(n));
  else if (n.box) fails.push('PH-18 [' + tag + '] the note of the running hunt stands over the grounds the card names');
}
/* Got it hands the sheet back: the card a Got it would raise waits for its own moment (QA pass 16 A: a tip holds until its situation changes),
   so nothing stands in the Shop after it. A card folded to its tab opens on the tab's press, its foot a row of its own under its words. */
async function gotItRests(page, tag, fails) {
  await pressBar(page, 'shop').catch(() => null);
  if (!(await wait(page, () => document.querySelector('[data-hs-win="shop"] .hs-win-coach .hs-coach-got'), null, 4000))) { fails.push('PH-18 [' + tag + '] CONTROL: no card with Got it in the Shop'); return; }
  const first = await page.evaluate(() => document.querySelector('[data-hs-win="shop"] .hs-win-coach .hs-pointer').getAttribute('data-tutorial'));
  const shown = () => page.evaluate(() => { const p = document.querySelector('[data-hs-win="shop"] .hs-win-coach .hs-pointer'); return p && { id: p.getAttribute('data-tutorial'), min: p.classList.contains('is-min'), h: window.__r(p).height }; });
  /* the card folded, then opened from its tab */
  await page.click('[data-hs-win="shop"] .hs-win-coach .hs-coach-min', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(400);
  const folded = await shown();
  if (!folded || folded.id !== first || !folded.min || folded.h > 60) { fails.push('PH-18 [' + tag + '] CONTROL: the card did not fold to its tab: ' + JSON.stringify(folded)); return; }
  await page.click('[data-hs-win="shop"] .hs-win-coach .hs-coach-tab', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(400);
  if (await page.evaluate(() => document.querySelector('[data-hs-win="shop"] .hs-win-coach .hs-pointer').classList.contains('is-min'))) { fails.push('PH-18 [' + tag + '] the tab does not open the card'); return; }
  /* That card's foot is its own row under its words (2026-11-12: on the title row it stood "Sell what only pays coin" one word to a line, under Don't show tips). */
  await page.waitForTimeout(150);
  const t = await page.evaluate(() => { const p = document.querySelector('[data-hs-win="shop"] .hs-win-coach .hs-pointer'), b = p.querySelector(':scope > b'), w = p.querySelector('.hs-coach-text'), f = p.querySelector('.hs-coach-foot');
    return { title: b.textContent, lines: Math.round(window.__r(b).height / parseFloat(getComputedStyle(b).lineHeight)), under: !!f && window.__r(f).top >= window.__r(w).bottom - 0.5 }; });
  if (t.lines > 2 || !t.under) fails.push('PH-18 [' + tag + '] the card "' + t.title + '" takes ' + t.lines + ' title lines, its foot ' + (t.under ? 'under' : 'beside') + ' its words');
  await page.click('[data-hs-win="shop"] .hs-win-coach .hs-coach-got', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(500);
  const next = await shown();
  if (next && next.id === first) fails.push('PH-18 [' + tag + '] CONTROL: Got it on ' + first + ' left it standing');
  /* in the first days (under Level 25) the next step stands at once, no taller than the sheet spares it; past them it waits (tests/tutorial-once.mjs TO-13) */
  else if (!next || next.min || next.h > 90) fails.push('PH-18 [' + tag + '] after Got it a new hero\'s next step reads ' + JSON.stringify(next));
}
/* ── PH-19 ── Summary and Leave apart; the fold's tab off the Details panel's close. */
async function huntBarApart(page, tag, fails) {
  const gap = await page.evaluate(() => window.__r('.ht-bar [data-hs-act="leave"]').left - window.__r('.ht-bar [data-hs-act="summary"]').right);
  if (gap < 16) fails.push('PH-19 [' + tag + '] Summary and Leave are ' + Math.round(gap) + ' px apart');
  await page.click('.ht-bar [data-hs-act="details"]', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(300);
  const x = await page.evaluate(() => { const b = document.querySelector('.ha-close'); return window.__onScreen(window.__r(b)) && window.__hits(b); });
  if (!x) fails.push('PH-19 [' + tag + '] a folded card lies over the Details panel\'s close');
}
/* ── PH-20 ── Leave party and Disband in the sheet; Disband asks once. */
async function partyActs(o, tag, fails) {
  const { page, s } = o;
  await pressBar(page, 'hunt-party').catch(() => null);
  if (!(await wait(page, () => document.querySelector('[data-hs-win="hunt-party"] .hw-party-acts [data-hs-act="disband"]:not([hidden])'), null, 4000))) { fails.push('PH-20 [' + tag + '] CONTROL: the leader has no Disband: ' + await page.evaluate(() => (document.querySelector('[data-hs-win="hunt-party"]') || { innerText: 'no window' }).innerText.slice(0, 160))); return; }
  await page.waitForTimeout(250);
  const out = (await insideSheet(page, 'hunt-party', '.hw-party-acts button')).filter((b) => !b.in);
  if (out.length) fails.push('PH-20 [' + tag + '] outside the sheet: ' + out.map((b) => b.t).join(', '));
  await page.click('[data-hs-win="hunt-party"] [data-hs-act="disband"]', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(200);
  const asked = await page.evaluate(() => ({ word: document.querySelector('[data-hs-win="hunt-party"] [data-hs-act="disband"]').textContent, msg: document.querySelector('[data-hs-win="hunt-party"] .hw-party > .hh-intent-msg').textContent }));
  if (s.calls.some((c) => c.name === 'hr_hunt_party_disband')) fails.push('PH-20 [' + tag + '] one press disbanded the party');
  if (asked.word !== 'Confirm' || !/Confirm/.test(asked.msg)) fails.push('PH-20 [' + tag + '] the first press asks nothing: ' + JSON.stringify(asked));
  await page.click('[data-hs-win="hunt-party"] [data-hs-act="disband"]', { timeout: 2500 }).catch(() => null);
  for (let i = 0; i < 40 && !s.calls.some((c) => c.name === 'hr_hunt_party_disband'); i++) await page.waitForTimeout(50);
  if (s.calls.filter((c) => c.name === 'hr_hunt_party_disband').length !== 1) fails.push('PH-20 [' + tag + '] the second press did not disband, once');
}
/* ── PH-21 ── A tapped item's tip stands off the sheet and takes no press; no tip that nothing asked for. */
async function tappedItem(page, tag, fails) {
  await page.tap('.hs-launch[data-hs-open="inventory"]', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelector('[data-hs-win="inventory"] .hw-pocket[data-item="iron_helm"]'), null, 4000))) { fails.push('PH-21 [' + tag + '] CONTROL: no helm in the bag'); return; }
  await page.evaluate(() => document.querySelector('.hw-pocket[data-item="iron_helm"]').scrollIntoView({ block: 'center' }));
  await page.tap('.hw-pocket[data-item="iron_helm"]', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(350);
  const t = await page.evaluate(() => { const tip = document.querySelector('.hw-tip.is-on'), go = document.querySelector('.hw-pick.is-on .hw-primary'), sheet = window.__r('[data-hs-win="inventory"]');
    return { tip: !!tip, cross: !!tip && window.__r(tip).right > sheet.left + 0.5, none: tip ? getComputedStyle(tip).pointerEvents : '', go: !!go && window.__onScreen(window.__r(go)) && window.__hits(go) }; });
  if (!t.tip) fails.push('PH-21 [' + tag + '] CONTROL: the tapped item shows no tip');
  if (t.cross) fails.push('PH-21 [' + tag + '] the tip lies on the sheet');
  if (t.none !== 'none') fails.push('PH-21 [' + tag + '] the tip takes presses');
  if (!t.go) fails.push('PH-21 [' + tag + '] the item\'s action is covered');
  const un = await page.evaluate(() => { document.querySelector('.hw-tip').classList.remove('is-on'); const other = document.querySelector('.hw-pocket[data-item]:not([data-item="iron_helm"])'); other.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); return !!document.querySelector('.hw-tip.is-on'); });
  if (un) fails.push('PH-21 [' + tag + '] a tip showed for an item nobody pressed');
}
/* ── PH-22 ── The doors fit: Create account's way back, Enter town's foot. */
async function createDoor(browser, base, vp, fails) {
  const tag = tagOf(vp);
  const ctx = await browser.newContext({ viewport: vp });
  try {
    const page = await ctx.newPage();
    await stub(page, scripted(ALPHA), false);
    await page.goto(base + '/play.html', { waitUntil: 'domcontentloaded', timeout: NAV_MS });
    await wait(page, () => document.querySelector('[data-auth-go="create"]'));
    await page.click('[data-auth-go="create"]');
    await page.waitForTimeout(150);
    const d = await page.evaluate(RECT + `;(() => { const l = document.querySelector('[data-auth-go="sign-in"]'), s = document.querySelector('.auth-submit'); return [l, s].every((e) => window.__onScreen(window.__r(e))); })()`);
    if (!d) fails.push('PH-22 [' + tag + '] Create account or Back to sign in is off the screen');
    /* the legal sentence's two links are a thumb tall (QA pass 10: 19 px), and take their own press */
    const legal = await page.evaluate(RECT + `;(() => Array.from(document.querySelectorAll('.auth-legal .auth-link')).map((e) => ({ h: Math.round(window.__r(e).height), hits: window.__hits(e), on: window.__onScreen(window.__r(e)) })))()`);
    if (legal.length !== 2 || legal.some((l) => l.h < 40 || !l.hits || !l.on)) fails.push('PH-22 [' + tag + '] a legal link is not a thumb\'s press: ' + JSON.stringify(legal));
    /* PH-31: sent, the answer and the way back are all that is left. */
    await page.fill('input[name=email]', 'new@example.test');
    await page.fill('input[name=password]', 'not-a-real-password');
    await page.fill('input[name=confirm]', 'not-a-real-password');
    await page.click('.auth-submit');
    if (!(await wait(page, () => document.querySelector('.auth-card.is-sent'), null, 5000))) { fails.push('PH-31 [' + tag + '] CONTROL: Create account never sent'); return; }
    const sent = await page.evaluate(RECT + `;(() => { const shown = (q) => Array.from(document.querySelectorAll(q)).filter((e) => e.getClientRects().length && (e.textContent || '').trim()).map((e) => e.textContent.trim());
      return { lines: shown('.auth-card p:not(.auth-links)'), back: window.__onScreen(window.__r('[data-auth-go="sign-in"]')) }; })()`);
    if (sent.lines.length !== 1 || !/^Check your email/.test(sent.lines[0])) fails.push('PH-31 [' + tag + '] after Create account the card says: ' + JSON.stringify(sent.lines));
    if (!sent.back) fails.push('PH-31 [' + tag + '] after Create account the way back is off the screen');
  } finally { await ctx.close(); }
}
/* PH-28 READS THE LEAD AND THE FIVE WAYS AT TWICE THEIR ENGLISH. Since the label sweep (set v0.2.135, src/data/how-to-play.js) the lead is 113
   characters and each way a short line, so the step kept 85 px to spare at 667x375 and release run 44118906758 let the missing font-size-adjust
   and a lead moved down and narrowed through. Twice over is about what v0.2.134 said, the length the step was built to hold (a translation, a
   longer rule). Served over the page's own copy (a served mutant stays), never written to the tree: the layout reads the words the page draws. */
const HOW_STYLE = 'const style = (id, role, weapons, name, does, uses) => Object.freeze({ id, role, weapons: Object.freeze(weapons), name, does, uses });';
/* the rule above the cards is three label/value rows (iron play-test P1-4, CLAUDE.md §11), their values the heroes text table's: each is doubled */
const HOW_ROWS = /(\n  create_(?:class_none|role_by|swap_when): )('(?:[^'\\]|\\.)*')/g;
const howTwice = (src) => src.replace(HOW_STYLE, () => HOW_STYLE.replace('does, uses });', "does: does + ' ' + does, uses: uses + ' ' + uses });"));
const rowsTwice = (src) => src.replace(HOW_ROWS, (m, k, lit) => k + lit + " + ' ' + " + lit);
const HOW_TWICE = async (page) => {
  const real = await readFile(join(ROOT, 'src/data/how-to-play.js'), 'utf8'), words = await readFile(join(ROOT, 'src/data/text/heroes.js'), 'utf8');
  if (!real.includes(HOW_STYLE) || (words.match(HOW_ROWS) || []).length !== 3) throw new Error('PH-28: src/data/how-to-play.js moved its style() or src/data/text/heroes.js its rule rows');
  await page.route(/\/src\/data\/how-to-play\.js(\?|$)/, async (r) => { const res = await r.fetch(); return r.fulfill({ response: res, body: howTwice(await res.text()) }); });
  await page.route(/\/src\/data\/text\/heroes\.js(\?|$)/, async (r) => { const res = await r.fetch(); return r.fulfill({ response: res, body: rowsTwice(await res.text()) }); });
};
async function heroDoor(page, tag, fails) {
  await wait(page, () => document.querySelector('[data-app="create"]'));
  await page.click('[data-app="create"]');
  if (!(await wait(page, () => document.querySelector('.hero-confirm'), null, 5000))) { fails.push('PH-22 [' + tag + '] CONTROL: no hero creation'); return; }
  await page.waitForTimeout(150);
  const on = await page.evaluate(RECT + `;[document.querySelector('.hero-confirm'), document.querySelector('.hero-back')].every((e) => window.__onScreen(window.__r(e)))`);
  if (!on) fails.push('PH-22 [' + tag + '] Enter town or its way back runs off the screen');
  await placeholdersFit(page, tag, 'the hero step', fails);   // PH-43
  /* The step's box takes no height from its words, so its own height is what shows them. */
  const tall = await page.evaluate(() => Math.round(document.querySelector('.hero-body').getBoundingClientRect().height));
  if (tall < 150) fails.push('PH-22 [' + tag + '] How you fight is ' + tall + ' px tall');
  /* PH-28: the lead and the first way whole with no scroll on a phone's screen; the nine cards with their tags and cost lines run on, and the cue says so
     until the end (D-1's cost line and tags made the list longer than a phone: each way is reached by scrolling the step, never hidden). */
  const how = () => page.evaluate(() => { const s = document.querySelector('.hero-body'), h = s.querySelector('.hero-how'), box = (e) => e.getBoundingClientRect(), first = box(h.querySelector('.hero-way')), last = box(h.querySelector('.hero-way:last-of-type')), lead = box(s.querySelector('.hero-how-lead')), b = box(s), name = box(s.querySelector('.hero-name')), cue = h.querySelector('.hero-how-more'), c = box(cue);
    return { ways: h.querySelectorAll('.hero-way').length, over: Math.round(first.bottom - b.bottom), below: Math.round(last.bottom - b.bottom), leadOver: Math.round(lead.bottom - b.bottom), leadOnName: lead.top < name.bottom - 0.5, leadOnWays: lead.right > box(h).left + 0.5, field: Math.round(name.width), end: s.scrollHeight - s.clientHeight, cue: !!cue.getClientRects().length && c.bottom <= b.bottom + 1 && c.top >= b.top - 1 }; });
  for (const vp of [SMALL_PHONES[0], SMALL_PHONES[1]]) {
    await page.setViewportSize(vp);
    await page.waitForTimeout(150);
    const f = await how();
    if (f.ways !== 10) fails.push('PH-28 [' + tagOf(vp) + '] CONTROL: ' + f.ways + ' ways to fight');
    if (f.over > 0) fails.push('PH-28 [' + tagOf(vp) + '] How this hero fights is cut: its first way ends ' + f.over + ' px below the step');
    if (f.below > 1 && !f.cue) fails.push('PH-28 [' + tagOf(vp) + '] a way is ' + f.below + ' px below the step with no sign of it');
    if (f.leadOver > 0) fails.push('PH-28 [' + tagOf(vp) + '] the lead is cut: it ends ' + f.leadOver + ' px below the step');
    if (f.leadOnName || f.leadOnWays) fails.push('PH-28 [' + tagOf(vp) + '] the lead lies on ' + (f.leadOnName ? 'the name' : 'the five ways'));
    if (f.field < 110) fails.push('PH-28 [' + tagOf(vp) + '] the name\'s field is ' + f.field + ' px wide');
    if (f.cue && f.below <= 1) fails.push('PH-28 [' + tagOf(vp) + '] the step says More below with nothing below');
    const on = await page.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(); return [r('.hero-confirm'), r('.hero-back'), r('.auth-card')].every((b) => b.top >= -0.5 && b.bottom <= innerHeight + 0.5); });
    if (!on) fails.push('PH-28 [' + tagOf(vp) + '] the card runs off the screen');
  }
  /* A refusal's line takes its room from the step: Enter town stays on screen, and the step says it runs on. */
  await page.click('.hero-confirm', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(250);
  const said = await page.evaluate(() => { const m = document.querySelector('.auth-message'), r = (e) => e.getBoundingClientRect(); return { words: m.textContent, on: [r(m), r(document.querySelector('.hero-confirm')), r(document.querySelector('.hero-back'))].every((b) => b.bottom <= innerHeight + 0.5) }; });
  if (!said.words) fails.push('PH-28 [667x375] CONTROL: an empty name was not refused');
  else if (!said.on) fails.push('PH-28 [667x375] a refusal pushes Enter town off the screen');
  await page.setViewportSize({ width: 844, height: 300 });
  await page.waitForTimeout(250);
  const short = await how();
  if (!(short.end > 0)) { fails.push('PH-28 [844x300] CONTROL: the step does not overflow on a short screen'); return; }
  if (!short.cue) fails.push('PH-28 [844x300] the step runs on with no sign of it');
  await page.evaluate(() => { const s = document.querySelector('.hero-body'); s.scrollTop = s.scrollHeight; });
  await page.waitForTimeout(150);
  await page.evaluate(() => { const s = document.querySelector('.hero-body'); s.scrollTop = s.scrollHeight; });
  await page.waitForTimeout(150);
  if ((await how()).cue) fails.push('PH-28 [844x300] More below stays at the step\'s end');
}

/* ── PH-25 to PH-30 ── THE SMALL-PHONE PANEL ON v0.2.83 (2026-11-03). */
const SMALL_PHONES = [{ width: 844, height: 390 }, { width: 667, height: 375 }];
/* PH-26 at 750x342: the numbers' least height, two of their one-line rows (hunt.css .ha-scroll in the phone query) */
const DETAILS_SHORT_FLOOR = 34;
/* PH-49: open Details shows at least this many whole rows of numbers at every phone size (critic audit 2026-12-11: one, at 750x342 and 844x390) */
const DETAILS_ROWS = 5;
/* PH-26: the This hero / Party switch in each shipped language's words, in its buttons' order (hero, party) */
const SCOPE_WORDS = Object.freeze([['pt-BR', HUD_PT], ['pl-PL', HUD_PL]].map(([lang, T]) => [lang, [T.an_hero || HUD_TEXT.an_hero, T.an_party || HUD_TEXT.an_party]]));
/* The analyzer's Session sections opened, as a player reading them has (residue hudFolds, src/shell/hud-folds.js): they start folded under
   the hero line, and PH-26 measures the room the numbers get when they show. */
const foldsOpen = (env) => { env.client_state = Object.assign({}, env.client_state, { hudFolds: { 'an.totals': true, 'an.rates': true, 'an.supplies': true, 'an.loot': true } }); };
/* A hero with no party: the server's party of one. */
const aloneInHunt = (env) => { env.party = Object.assign({}, env.party, { members: [env.party.members[0]] }); };
async function groundPage(page, tag, fails, floor) {
  await page.click('.hs-launch[data-hs-open="hunts"]', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelector('[data-hs-win="hunts"] .hs-win-coach .hs-pointer') && document.querySelector('.hw-hunt b'), null, 4000))) { fails.push('PH-25 [' + tag + '] CONTROL: no card in Hunts'); return; }
  await page.waitForTimeout(250);
  /* The sheet's head stands at the icon row, on top: Town and Home go under it, and nothing clips it. */
  const head = await page.evaluate(() => { const x = document.querySelector('[data-hs-win="hunts"] .hs-close'), h = window.__r('[data-hs-win="hunts"]'), row = window.__r('.hs-launchers'); return { close: window.__onScreen(window.__r(x)) && window.__hits(x), gap: h.top - row.bottom }; });
  if (!head.close) fails.push('PH-25 [' + tag + '] the sheet\'s close is cut off or covered');
  if (head.gap > 8) fails.push('PH-25 [' + tag + '] the sheet starts ' + Math.round(head.gap) + ' px below the icon row');
  await page.click('.hw-hunt[data-hunt="mill_cellar"]', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(300);
  /* The page ends on a whole row (src/shell/window-fit.js trimEnds): the part of a row it gives up at its foot is room it had. More than one row of the page (24 px) is not. */
  const facts = () => page.evaluate(() => { const s = document.querySelector('.hw-hd-page'), e = document.querySelector('.hw-hunt-enter'), b = document.querySelector('[data-hs-win="hunts"] .hs-win-head .hs-back');
    const ended = Math.min(24, Math.max(0, window.__r('.hw-hd-foot').top - window.__r('.hw-hd-page').bottom));
    return { read: Math.round(s.clientHeight + ended), end: s.scrollHeight - s.clientHeight, enter: window.__onScreen(window.__r(e)) && window.__hits(e), back: window.__onScreen(window.__r(b)) && window.__hits(b), over: window.__cross(window.__r('[data-hs-win="hunts"] .hs-win-coach .hs-pointer'), window.__r('[data-hs-win="hunts"]')) }; });
  const f = await facts();
  if (f.read < floor) fails.push('PH-25 [' + tag + '] a ground\'s page has ' + f.read + ' px to read, under ' + floor);
  if (f.over) fails.push('PH-25 [' + tag + '] the card takes room in the ground\'s sheet');
  if (!f.enter || !f.back) fails.push('PH-25 [' + tag + '] on a ground\'s page Enter ' + f.enter + ', the way back ' + f.back);
  /* The line beside Enter gets the foot's width, on its own row, as a refusal does (a tier's words stood a word or two a line in 100 px, 2026-11-05). */
  const why = await page.evaluate(() => { const p = document.querySelector('.hw-enter-why'), foot = document.querySelector('.hw-hd-foot'), was = p.textContent, up = [p.parentElement, p.closest('.hw-enter-holds')], shut = up.map((e) => e.hidden); up.forEach((e) => { e.hidden = false; }); p.textContent = 'Dangerous: more monsters at once, and they hit harder.'; const out = { w: p.getBoundingClientRect().width, foot: foot.clientWidth }; p.textContent = was; up.forEach((e, i) => { e.hidden = shut[i]; }); return out; });
  if (why.w < why.foot * 0.8) fails.push('PH-25 [' + tag + '] the line beside Enter has ' + Math.round(why.w) + ' px of the foot\'s ' + why.foot);
  if (!(f.end > 0)) { fails.push('PH-25 [' + tag + '] CONTROL: the page does not scroll'); return; }
  await page.evaluate(() => { const s = document.querySelector('.hw-hd-page'); s.scrollTop = s.scrollHeight; });
  await page.waitForTimeout(100);
  const low = await facts();
  if (!low.enter || !low.back) fails.push('PH-25 [' + tag + '] at the page\'s end Enter ' + low.enter + ', the way back ' + low.back);
  await page.click('[data-hs-win="hunts"] .hs-win-head .hs-back', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(200);
  if (!(await page.evaluate(() => !!window.__r('.hw-hunt-list')))) fails.push('PH-25 [' + tag + '] the way back did not bring the list');
}
/* ── PH-33 ── THE BAR BESIDE A TOWN SHEET: no slot under the sheet, every slot in reach. */
async function barBesideSheet(page, tag, fails) {
  await page.click('.hs-launch[data-hs-open="inventory"]', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelector('[data-hs-win="inventory"] .hs-win-body'), null, 4000))) { fails.push('PH-33 [' + tag + '] CONTROL: the bag did not open'); return; }
  await filled(page, 'inventory');
  await page.waitForTimeout(700);
  /* PH-33b THE BAG READS AS A BAG (QA pass 9, 844x390 and 922x423: the category tabs ran out of the sheet at "Ammo & ru", and one row of
     pockets showed above the foot with the second cut mid-icon): every category control on show is whole inside the sheet, and as the
     sheet opens two whole rows of pockets stand above its foot */
  const bag = await page.evaluate(() => {
    const w = document.querySelector('[data-hs-win="inventory"]'), sheet = window.__r(w), body = window.__r(w.querySelector('.hs-win-body'));
    const foot = w.querySelector('.hw-inv-foot'), floor = Math.min(body.bottom, foot && foot.getClientRects().length ? window.__r(foot).top : Infinity);
    const cats = Array.from(w.querySelectorAll('.hw-cat, .hw-catpick')).filter((e) => e.getClientRects().length > 0)
      .map((e) => { const r = window.__r(e); return { t: (e.textContent || e.value || '').trim().slice(0, 14), in: r.left >= sheet.left - 0.5 && r.right <= sheet.right + 0.5 && r.right <= innerWidth + 0.5 }; });
    const tops = new Set(Array.from(w.querySelectorAll('.hw-pockets > *')).map(window.__r).filter((r) => r.height > 0 && r.top >= body.top - 0.5 && r.bottom <= floor + 0.5).map((r) => Math.round(r.top)));
    return { cats, rows: tops.size };
  });
  const cut = bag.cats.filter((c) => !c.in);
  if (!bag.cats.length || cut.length) fails.push('PH-33b [' + tag + '] the bag\'s categories run out of the sheet: ' + JSON.stringify(cut.length ? cut : bag.cats));
  if (tag !== '667x375' && bag.rows < 2) fails.push('PH-33b [' + tag + '] the bag opens with ' + bag.rows + ' whole row(s) of pockets above its foot');
  const read = () => page.evaluate(() => { const sheet = window.__r('[data-hs-win="inventory"]'), bar = window.__r('.hb-bar'), grid = window.__r('.hb-grid'), press = document.querySelector('.hb-page');
    const slots = Array.from(document.querySelectorAll('.hb-slot')), shown = slots.filter((e) => { const r = window.__r(e); return r.left >= grid.left - 0.5 && r.right <= grid.right + 0.5; });
    return { sheet: sheet.left, bar: bar.right, n: slots.length, shown: shown.map((e) => Number(e.getAttribute('data-slot'))), dead: shown.filter((e) => !window.__hits(e)).length,
      cut: grid.right < window.__r(slots[slots.length - 1]).right - 0.5 || grid.left > window.__r(slots[0]).left + 0.5, press: !!press && press.getClientRects().length > 0 && window.__hits(press) }; });
  const a = await read();
  if (a.n !== 20) { fails.push('PH-33 [' + tag + '] CONTROL: the bar has ' + a.n + ' slots'); return; }
  if (a.bar > a.sheet + 0.5) fails.push('PH-33 [' + tag + '] the bar runs ' + Math.round(a.bar - a.sheet) + ' px under the bag sheet');
  if (a.dead) fails.push('PH-33 [' + tag + '] ' + a.dead + ' of the slots on screen beside the sheet take no press');
  const seen = new Set(a.shown);
  if (a.cut) {
    if (!a.press) fails.push('PH-33 [' + tag + '] slots are cut beside the sheet and the page press is not in reach');
    else { await page.click('.hb-page', { timeout: 2500 }).catch(() => null); await page.waitForTimeout(300); const b = await read(); for (const i of b.shown) seen.add(i);
      if (b.dead || b.bar > b.sheet + 0.5) fails.push('PH-33 [' + tag + '] after the page press ' + b.dead + ' slots on screen take no press'); }
  }
  if (seen.size !== 20) fails.push('PH-33 [' + tag + '] beside the sheet only ' + seen.size + ' of 20 slots can be reached');
  /* PH-35: the bag's foot is in reach as the sheet opens and at its end */
  const foot = () => page.evaluate(() => { const f = document.querySelector('[data-hs-win="inventory"] .hw-inv-foot'), g = f && f.querySelector('.hw-gold');
    return { on: !!f && window.__onScreen(window.__r(f)), hits: !!g && window.__hits(g), r: f ? JSON.stringify(window.__r(f)) : null }; });
  const top = await foot();
  if (!top.on || !top.hits) fails.push('PH-35 [' + tag + '] as the bag opens its foot is not in reach: ' + JSON.stringify(top));
  await page.evaluate(() => { const b = document.querySelector('[data-hs-win="inventory"] .hs-win-body'); b.scrollTop = b.scrollHeight; });
  await page.waitForTimeout(100);
  const end = await foot();
  if (!end.on || !end.hits) fails.push('PH-35 [' + tag + '] at the end of the bag its foot is not in reach: ' + JSON.stringify(end));
  await page.click('[data-hs-win="inventory"] .hs-close', { timeout: 2500 }).catch(() => null);
  /* PH-33c STORAGE'S KINDS ARE THE ONE SELECT TOO (QA pass 13: its row ran out of the sheet at "Materials") */
  await page.keyboard.press('t');
  if (!(await wait(page, () => document.querySelector('[data-hs-win="storage"] .hw-find'), null, 4000))) fails.push('PH-33c [' + tag + '] CONTROL: Storage did not open');
  else {
    await page.waitForTimeout(500);
    const kinds = await page.evaluate(() => { const w = document.querySelector('[data-hs-win="storage"]'), s = window.__r(w), e = Array.from(w.querySelectorAll('.hw-cat, .hw-catpick')).filter((x) => x.getClientRects().length).map((x) => [x.className.split(' ').pop(), window.__r(x)]);
      return e.map(([c, r]) => c + (r.left >= s.left - 0.5 && r.right <= s.right + 0.5 ? '' : ' cut')); });
    if (kinds.join() !== 'hw-catpick') fails.push('PH-33c [' + tag + '] Storage\'s kinds read ' + JSON.stringify(kinds.slice(0, 10)));
    else {
      await page.selectOption('[data-hs-win="storage"] .hw-catpick', 'material');
      await page.waitForTimeout(200);
      const picked = await page.evaluate(() => (document.querySelector('[data-hs-win="storage"] .hw-cat[aria-pressed="true"]') || { getAttribute: () => null }).getAttribute('data-cat'));
      if (picked !== 'material') fails.push('PH-33c [' + tag + '] a kind picked in Storage left it on ' + picked);
      await page.selectOption('[data-hs-win="storage"] .hw-catpick', 'all');
    }
    await page.click('[data-hs-win="storage"] .hs-close', { timeout: 2500 }).catch(() => null);
    await wait(page, () => !document.querySelector('[data-hs-win="storage"]'), null, 3000);
  }
  const whole = await wait(page, () => !document.querySelector('[data-hs-win="inventory"]') && document.querySelector('.hb-hub').getClientRects().length > 0 && document.querySelector('.hb-plaque').getClientRects().length > 0, null, 4000);
  if (!whole) fails.push('PH-33 [' + tag + '] with the sheet closed the hub and fight panel did not come back');
}
/* ── PH-34 ── THE HUNTS SHEET SHOWS WHOLE LINES: as many as the room over the action bar holds, set tight, and every scroll rests on a line's top.
   The whole lines at rest in a hunt, a hero who has hunted (three-line grounds), the lead on two lines: at 87 px a line the 922x423 sheet held one. */
const WHOLE_LINES = Object.freeze({ '667x375': 1, '844x390': 2, '922x423': 3 });
async function huntsWholeRows(page, tag, fails) {
  await page.click('.hs-launch[data-hs-open="hunts"]', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelectorAll('[data-hs-win="hunts"] .hw-hunt b').length > 3, null, 4000))) { fails.push('PH-34 [' + tag + '] CONTROL: no list in Hunts'); return; }
  /* the whole road, as long as the list gets: the grounds far above stand behind one line until it is pressed (hunts.js foldRows) */
  await page.evaluate(() => { const f = document.querySelector('[data-hs-win="hunts"] [data-hs-act="far"]'); if (f) f.click(); });
  await page.waitForTimeout(400);
  /* the lines the list shows whole, and how far its first shown line starts above the list's top (> 0: cut) */
  const read = () => page.evaluate(() => { const l = document.querySelector('[data-hs-win="hunts"] .hw-hunt-list'), b = l.getBoundingClientRect(), top = b.top + l.clientTop, foot = top + l.clientHeight;
    const rows = Array.from(l.querySelectorAll('.hw-hunt')).map((e) => e.getBoundingClientRect()).filter((r) => r.bottom > top + 0.5 && r.top < foot - 0.5);
    const w = document.querySelector('[data-hs-win="hunts"]').getBoundingClientRect();
    return { whole: rows.filter((r) => r.top >= top - 0.5 && r.bottom <= foot + 4).length, cut: rows.length ? Math.round(top - rows[0].top) : null, at: l.scrollTop, h: l.clientHeight,
      lines: rows.map((r) => Math.round(r.height)), sheet: [Math.round(w.top), Math.round(w.bottom)], list: [Math.round(top), Math.round(foot)] }; });
  const rest = await read();
  if (rest.whole < WHOLE_LINES[tag] || rest.cut > 0.5) fails.push('PH-34 [' + tag + '] at rest the list shows ' + rest.whole + ' whole line(s) in ' + rest.h + ' px (want ' + WHOLE_LINES[tag] + '), its first cut by ' + rest.cut + ' px: ' + JSON.stringify(rest));
  /* a scroll that stops part-way (a swipe's flick, the window revealing a pick), then a wheel over the list */
  await page.evaluate(() => { const l = document.querySelector('[data-hs-win="hunts"] .hw-hunt-list'); l.scrollTop = Math.round(l.querySelector('.hw-hunt').offsetHeight * 0.6); });
  await page.waitForTimeout(500);
  const flick = await read();
  if (flick.cut !== 0) fails.push('PH-34 [' + tag + '] a scroll that stopped part-way rests with the top line cut by ' + flick.cut + ' px (scrolled ' + flick.at + ')');
  /* past half a line, as a wheel's notch is: the lines keep the height they stood at (a list that stands scrolled is not fitted again, window-fit.js), so 37 px of a 77 px line rests back where it was */
  const box = await page.evaluate(() => { const l = document.querySelector('[data-hs-win="hunts"] .hw-hunt-list'), r = l.getBoundingClientRect(); return [r.left + r.width / 2, r.top + 30, Math.round(l.querySelector('.hw-hunt').offsetHeight * 0.6)]; });
  await page.mouse.move(box[0], box[1]);
  await page.mouse.wheel(0, box[2]);
  await page.waitForTimeout(700);
  const wheel = await read();
  if (wheel.cut !== 0 || wheel.at === flick.at) fails.push('PH-34 [' + tag + '] a wheel over the list rests with the top line cut by ' + wheel.cut + ' px (scrolled ' + flick.at + ' -> ' + wheel.at + ')');
}
/* ── PH-32 ── A KEYED HALL'S DOOR ON A PHONE. The data opens no hall yet (every hall's pack is staged), so the page is served a
   boss-halls.js whose hallFromGround hands every ground Krell's hall (open() o.route); the hero holds its key and eats its Level's store
   food, and the served hall asks for the store's strongest, so the hall's own red food line speaks (the run's setup says why). */
async function hallDoor(page, tag, fails) {
  await page.click('.hs-launch[data-hs-open="hunts"]', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelector('.hw-hunt b'), null, 4000))) { fails.push('PH-32 [' + tag + '] CONTROL: no list in Hunts'); return; }
  await page.click('.hw-hunt[data-hunt="pyre_field"]', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => { const h = document.querySelector('.hw-hd-hall'), f = h && h.querySelector('.hw-hall-food'), b = h && h.querySelector('.hw-call-press');
    return !!h && !h.hidden && !!f && !f.hidden && !!b && !b.disabled; }, null, 4000))) { fails.push('PH-32 [' + tag + '] CONTROL: no hall door with its red food line and an open press'); return; }
  const at = async (where) => {
    await page.evaluate((w) => { const s = document.querySelector('.hw-hd-page');
      s.scrollTop = w === 'end' ? s.scrollHeight : s.scrollTop + document.querySelector('.hw-hd-hall .hw-hd-h').getBoundingClientRect().top - s.getBoundingClientRect().top; }, where);
    await page.waitForTimeout(150);
    return page.evaluate(() => { const s = window.__r('.hw-hd-page'), foot = window.__r('.hw-hd-foot'), press = document.querySelector('.hw-hd-hall .hw-call-press');
      const inside = (r) => !!r && r.top >= s.top - 0.5 && r.bottom <= s.bottom + 0.5 && !window.__cross(r, foot);
      return { food: inside(window.__r('.hw-hd-hall .hw-hall-food')), press: inside(window.__r(press)) && window.__hits(press) }; });
  };
  /* the Depth Limit's own press opens its row, and stays where it was pressed, whole (played on a phone 2026-12-30: open, half of it lay under the screen's edge) */
  const fold = () => page.evaluate(() => { const b = document.querySelector('.hw-limit-fold'), f = document.querySelector('.hw-hd-foot').getBoundingClientRect(), r = b.getBoundingClientRect(); return { open: b.getAttribute('aria-expanded'), whole: r.height > 20 && r.top >= f.top - 0.5 && r.bottom <= Math.min(f.bottom, innerHeight) + 0.5, above: r.bottom <= document.querySelector('.hw-hd-foot .hw-tiers').getBoundingClientRect().top + 0.5 }; });
  await page.click('.hw-limit-fold', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(250);
  const wide = page.viewportSize();
  await page.setViewportSize({ width: 734, height: 343 });
  await page.waitForTimeout(500);
  const opened = await fold();
  if (opened.open !== 'true' || !opened.whole || !opened.above) fails.push('PH-32 [' + tag + '] pressed, the Depth Limit reads ' + JSON.stringify(opened));
  await page.setViewportSize(wide);
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('.hw-hd-foot .hw-limit').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(150);
  /* Bold's Depth Limit, on the same foot: both presses and the number a thumb's (30 x 26 until the review of 2026-12-24) */
  const limit = await page.evaluate(() => Array.from(document.querySelectorAll('.hw-hd-foot .hw-limit :is(.hh-seg, input)')).map((b) => { const r = b.getBoundingClientRect(), x = r.left + r.width / 2; let h = 0; for (let y = r.top - 30; y < r.bottom + 30; y++) if (document.elementFromPoint(x, y) === b) h++; return Math.round(r.width) + 'x' + h; }));
  if (limit.length !== 3 || limit.some((x) => x.split('x').some((n) => n < 39))) fails.push('PH-32 [' + tag + '] the Depth Limit\'s presses are ' + JSON.stringify(limit));
  await page.click('.hw-limit-fold', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(250);
  const head = await at('head');
  if (!head.food) fails.push('PH-32 [' + tag + '] with the hall\'s head at the page\'s top, its red food line is under the fold or under Enter');
  if (!head.press) fails.push('PH-32 [' + tag + '] with the hall\'s head at the page\'s top, its press is cut off or under Enter');
  const end = await at('end');
  if (!end.press) fails.push('PH-32 [' + tag + '] at the page\'s end the hall\'s press is cut off or under Enter');
}
/* Mid-hunt Enter is off, and the way back is not. */
async function groundBackHunting(page, tag, fails) {
  await page.click('.hs-launch[data-hs-open="hunts"]', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelector('.hw-hunt b'), null, 4000))) { fails.push('PH-25 [' + tag + '] CONTROL: no list mid-hunt'); return; }
  await page.click('.hw-hunt[data-hunt="millrace_sewer"]', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(250);
  const off = await page.evaluate(() => ({ enter: document.querySelector('.hw-hunt-enter').disabled, back: (() => { const b = document.querySelector('[data-hs-win="hunts"] .hs-win-head .hs-back'); return !b || b.hidden || b.disabled; })() }));
  if (!off.enter) fails.push('PH-25 [' + tag + '] CONTROL: Enter is on mid-hunt');
  if (off.back) fails.push('PH-25 [' + tag + '] mid-hunt the way back to the list is off');
}
const TABS_NOW = () => { const an = document.querySelector('.ha-analyzer'), strip = an.querySelector('.ha-tabs'), s = strip.getBoundingClientRect(), fold = window.__r('.ha-analyzer .hs-wfold'), x = window.__r('.ha-close');
  const tabs = Array.from(an.querySelectorAll('.ha-tab')).filter((t) => t.getClientRects().length).map((t) => ({ t: t.textContent, r: window.__r(t), hits: window.__hits(t) }));
  /* whole rows of numbers the list shows as it opens (analyzer.js ROWS), for PH-49 */
  const box = window.__r('.ha-scroll'), rows = Array.from(an.querySelectorAll('.ha-scroll :is(.ha-stats > dt, .ha-sec-head, .ha-line, .ha-later, .ha-none)')).map((e) => e.getBoundingClientRect())
    .filter((q) => q.height > 0 && q.top >= box.top - 0.5 && q.bottom <= box.bottom + 0.5).length;
  return { an: window.__r(an), rows, pan: strip.scrollWidth - strip.clientWidth, list: Math.round(window.__r('.ha-scroll').height + window.__r('.ha-analyzer .ha-hero').height), scope: !!window.__r('.ha-analyzer .ha-scope'), alone: an.classList.contains('is-alone'), n: tabs.length,
    bad: tabs.filter((q) => q.r.left < s.left - 0.5 || q.r.right > s.right + 0.5 || window.__cross(q.r, fold) || window.__cross(q.r, x) || !q.hits).map((q) => q.t), close: window.__hits(document.querySelector('.ha-close')), fold: window.__hits(an.querySelector('.hs-wfold')) }; };
async function detailsTabs(page, tag, fails, floor, alone) {
  await page.click('.ht-bar [data-hs-act="details"]', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelector('.ha-analyzer .ha-tab'), null, 4000))) { fails.push('PH-26 [' + tag + '] CONTROL: Details opened nothing'); return; }
  await page.waitForTimeout(250);
  const f = await page.evaluate(TABS_NOW);
  if (f.n !== 4) fails.push('PH-26 [' + tag + '] CONTROL: ' + f.n + ' tabs');
  if (f.bad.length) fails.push('PH-26 [' + tag + '] tabs cut or under the buttons: ' + f.bad.join(', '));
  if (f.pan > 0) fails.push('PH-26 [' + tag + '] the tabs need a sideways pan of ' + f.pan + ' px');
  if (!f.close || !f.fold) fails.push('PH-26 [' + tag + '] the panel\'s close ' + f.close + ', its fold ' + f.fold);
  if (alone && f.scope) fails.push('PH-26 [' + tag + '] a hero alone keeps the This hero / Party switch');
  if (!alone && !f.scope) fails.push('PH-26 [' + tag + '] a party lost the This hero / Party switch');
  if (f.list < floor) fails.push('PH-26 [' + tag + '] the numbers have ' + f.list + ' px, under ' + floor);
  /* ...and with the switch in a longer language's words: the 12-21 voice cut "This hero" to "Hero", so the English switch fits the fold's and the
     close's columns and a span over them alone no longer shows; Portuguese and Polish words still widen both. The words go back after. */
  if (!alone) for (const [lang, words] of SCOPE_WORDS) {
    const was = await page.evaluate((words) => Array.from(document.querySelectorAll('.ha-analyzer .ha-scope [data-scope]'), (b, i) => { const o = b.textContent; b.textContent = words[i]; return o; }), words);
    const g = await page.evaluate(TABS_NOW);
    await page.evaluate((was) => document.querySelectorAll('.ha-analyzer .ha-scope [data-scope]').forEach((b, i) => { b.textContent = was[i]; }), was);
    if (was.length !== 2) fails.push('PH-26 [' + tag + ' ' + lang + '] CONTROL: the switch has ' + was.length + ' buttons');
    if (g.bad.length || g.pan > 0 || !g.close || !g.fold) fails.push('PH-26 [' + tag + '] the switch in ' + lang + ' words cuts the tabs or widens the fold and the close: ' + JSON.stringify({ bad: g.bad, pan: g.pan, close: g.close, fold: g.fold }));
  }
  if (f.rows < DETAILS_ROWS) fails.push('PH-49 [' + tag + '] Details shows ' + f.rows + ' whole rows of numbers, under ' + DETAILS_ROWS);
  /* ...beside the action bar, never under it: the bar steps left of the column with its slots alone, and its fight panel is back as Details closes */
  const bar = await page.evaluate(() => ({ an: window.__r('.hs-widget.is-analyzer'), bar: window.__r('.hb-bar'), plaque: !!window.__r('.hb-plaque') }));
  if (window_cross(bar.an, bar.bar)) fails.push('PH-49 [' + tag + '] open Details and the action bar overlap: ' + JSON.stringify(bar));
  if (bar.plaque) fails.push('PH-49 [' + tag + '] the fight panel stays beside open Details');
}
/* PH-49 A SHEET IN A HUNT (critic audit 2026-12-11, 750x342: it ended over the action bar and the Shop's list had 53 px): full height as in town, the bar
   beside it, its fight panel back as it closes. */
async function sheetInHunt(page, tag, fails) {
  await page.click('.ha-analyzer .ha-close', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(300);
  if (!(await page.evaluate(() => !!window.__r('.hb-plaque')))) fails.push('PH-49 [' + tag + '] the fight panel did not come back as Details closed');
  if (!(await openKey(page, 'v', 'shop'))) { fails.push('PH-49 [' + tag + '] CONTROL: V did not open the Shop'); return; }
  await page.waitForTimeout(400);
  const m = await page.evaluate(() => ({ win: window.__r('[data-hs-win="shop"]'), bar: window.__r('.hb-bar'), plaque: !!window.__r('.hb-plaque'), h: innerHeight }));
  if (!m.win || m.win.bottom < m.h - 16) fails.push('PH-49 [' + tag + '] the Shop in a hunt ends ' + (m.win ? Math.round(m.h - m.win.bottom) : '?') + ' px over the screen\'s foot');
  if (window_cross(m.win, m.bar)) fails.push('PH-49 [' + tag + '] the Shop and the action bar overlap: ' + JSON.stringify([m.win, m.bar]));
  if (m.plaque) fails.push('PH-49 [' + tag + '] the fight panel stays beside the Shop');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  if (!(await page.evaluate(() => !!window.__r('.hb-plaque')))) fails.push('PH-49 [' + tag + '] the fight panel did not come back as the Shop closed');
}
/* PH-51 (lane/drop-notice-phone's Details rule, kept over PH-49's column, 2026-12-11): the open Details as the page draws it. `rows`: the Totals
   lines whole on screen, inside the list's box, the panel's frame and the screen at once (750x342 showed the head and none, the frame cutting the
   list's floor; PH-49 counts any line inside the list's box alone). The hunt bar over it keeps its three presses and the session clock. */
const DETAILS_TOTALS = 3;
const TOTALS_NOW = () => {
  const an = document.querySelector('.ha-analyzer'), bar = document.querySelector('.ht-bar');
  const A = window.__r(an), cs = getComputedStyle(an), S = window.__r(an.querySelector('.ha-scroll'));
  const top = Math.max(A.top + parseFloat(cs.borderTopWidth), S ? S.top : Infinity, 0), foot = Math.min(A.bottom - parseFloat(cs.borderBottomWidth), S ? S.bottom : -Infinity, innerHeight);
  const whole = (q) => !!q && q.top >= top - 0.5 && q.bottom <= foot + 0.5;
  const rows = Array.from(an.querySelectorAll('[data-sec="totals"] .ha-stats > dt')).filter((d) => whole(window.__r(d))).length;
  const presses = ['details', 'summary', 'leave'].map((k) => { const b = bar.querySelector('[data-hs-act="' + k + '"]'), q = window.__r(b);
    return { k, top: q && Math.round(q.top), on: window.__onScreen(q) && window.__hits(b) && !window.__cross(q, A) }; });
  const party = window.__r('.hs-widget.is-party .hp-party') || window.__r('.hs-widget.is-party');
  /* the session clock wherever the page shows it: the hunt bar's, or the panel's own row */
  const clocks = [bar.querySelector('.ht-clock'), an.querySelector('[data-clock="session"]')].filter((e) => e && window.__onScreen(window.__r(e))).map((e) => e.textContent.trim());
  return { an: A, bar: window.__r(bar), head: whole(window.__r(an.querySelector('[data-sec="totals"] .ha-sec-head'))), rows, presses, party, clocks };
};
async function detailsTotals(page, tag, fails) {
  const s = await page.evaluate(TOTALS_NOW);
  if (!s.head) fails.push('PH-51 [' + tag + '] the Totals head is cut or off the list');
  if (s.rows < DETAILS_TOTALS) fails.push('PH-51 [' + tag + '] Details shows ' + s.rows + ' whole Totals row(s) inside its frame and the screen, under ' + DETAILS_TOTALS);
  if (window_cross(s.an, s.bar) || s.an.top < s.bar.bottom - 0.5) fails.push('PH-51 [' + tag + '] Details left the hunt bar\'s foot: ' + JSON.stringify([s.an, s.bar]));
  const off = s.presses.filter((p) => !p.on).map((p) => p.k), lines = new Set(s.presses.map((p) => p.top));
  if (off.length) fails.push('PH-51 [' + tag + '] with Details open the hunt bar\'s ' + off.join(', ') + ' cannot be pressed');
  if (lines.size > 1) fails.push('PH-51 [' + tag + '] with Details open the hunt bar\'s presses stand on ' + lines.size + ' lines');
  if (window_cross(s.party, s.bar)) fails.push('PH-51 [' + tag + '] the hunt bar lies over the Party panel');
  if (!s.clocks.some((c) => /\d+:\d\d/.test(c))) fails.push('PH-51 [' + tag + '] with Details open the session clock shows nowhere: ' + JSON.stringify(s.clocks));
}
/* Each row's words in the card as a host draws it, by the row's own title. Long cards scroll: `under` is the length each room must hold. */
/* A wrapped title never leaves one word alone on its last line (1440x900, 2026-11-14: "Your hero fights on its / own"). The open card's
   title is the one launcher.js drew (keepLastWords: its last two words held by a no-break space); then every title of three words or more,
   through the page's own keepLastWords, is drawn in the card a word to a span, and its last line must hold at least two words. */
async function titlesBalance(page, sel, tag, fails) {
  const titles = HUNT_TUTORIAL.map((c) => [c.id, c.title]).filter(([, t]) => typeof t === 'string' && t.trim().split(/ +/).length >= 3);
  const out = await page.evaluate(async ([q, list]) => {
    const p = document.querySelector(q); if (!p) return null;
    /* the module as the page imports it: the same ?v= as its own scripts, so it is the same (served) file launcher.js runs */
    const v = (Array.from(document.scripts).map((s) => s.src).find((u) => /\?v=/.test(u)) || '').split('?v=')[1];
    if (!v) return { control: 'no ?v= on the page\'s scripts' };
    const { keepLastWords } = await import(new URL('src/render/format.js?v=' + v, location.href).href);
    if (typeof keepLastWords !== 'function') return { control: 'src/render/format.js has no keepLastWords' };
    const b = p.querySelector('b'), keep = b.innerHTML, bad = [], own = b.textContent;
    if (own.trim().split(/ +/).length >= 3 && !/ \S+\s*$/.test(own)) bad.push('the open card\'s title "' + own + '" does not hold its last two words together');
    /* the card's drawing itself (launcher-coach.js coachHtml) on a title of three words or more: the 12-21 titles are short, so the open
       card may show two words and prove nothing on its own */
    const { coachHtml } = await import(new URL('src/shell/launcher-coach.js?v=' + v, location.href).href);
    const drawn = (coachHtml({ read: () => undefined, record: { residue: {} } }, { id: 'ph27', title: list[0][1], text: 'x' }).match(/<b class="hs-coach-title">([^<]*)<\/b>/) || [])[1] || '';
    if (!/\u00a0\S+$/.test(drawn)) bad.push('the card draws its title "' + drawn + '" without holding its last two words together');
    let wrapped = 0;
    /* At the card's own width, and at 150 px: the guards' fallback face is narrower than Cinzel and wraps no title at 260 px. */
    for (const w of ['', '150px']) {
      b.style.maxWidth = w;
      for (const [id, t] of list) {
        b.textContent = '';
        const spans = keepLastWords(t).trim().split(/ +/).map((x, i) => { if (i) b.append(' '); const s = document.createElement('span'); s.textContent = x; b.append(s); return s; });
        const top = (s) => s.getBoundingClientRect().top, n = spans.length;
        if (top(spans[n - 1]) > top(spans[0]) + 1) wrapped++;
        const last = spans.filter((s) => Math.abs(top(s) - top(spans[n - 1])) <= 1).reduce((k, s) => k + s.textContent.split(/\s+/).length, 0);
        if (last < 2) bad.push(id + ' "' + t + '"' + (w ? ' at ' + w : ''));
      }
    }
    b.style.maxWidth = ''; b.innerHTML = keep;
    return { bad, wrapped, n: list.length };
  }, [sel, titles]);
  if (out === null) { fails.push('PH-27 [' + tag + '] CONTROL: no open card'); return; }
  if (out.control) { fails.push('PH-27 [' + tag + '] CONTROL: ' + out.control); return; }
  if (out.n < 20 || out.wrapped < 3) { fails.push('PH-27 [' + tag + '] CONTROL: ' + out.n + ' titles, ' + out.wrapped + ' wrap, so the rule proves nothing'); return; }
  if (out.bad.length) fails.push('PH-27 [' + tag + '] a title ends on one word: ' + out.bad.join('; '));
}
/* `hunting`: the card under the hunt bar. It shows only the cards a hunt can show (none gated on being in town: those are held to the
   town's card above), and its presses stand on a row under the words, so every title is one line across the card (phone 2026-11-14: on
   the title's row they left it 75 px, and "Your hero fights on its own" stood four lines at 667x375).
   EACH CARD'S WORDS THREE TIMES OVER, as PH-6 serves the harvest row. Since the label sweep (set v0.2.135, src/data/text/coach.js: one line of
   at most ten words) the longest card is 57 characters, at most two lines, while the rooms hold 171 (under the hunt bar) to 283 (the town's card at
   844x390), the same on v0.2.134 and v0.2.135: every card fit however the card was drawn, and release run 44118906758 let the narrow cards, the
   presses' column, the 1.3 leading and the missing font-size-adjust through. Run together three times (57 characters is 173), the words come
   back to the length each room holds, the guard for a longer line (a translation, a longer name): the layout reads the words the page draws.
   SAID ONCE, NO TIP IS EXCUSED (2026-12-23): the tips of two sentences (98 characters, 293 three times over) pass what a room holds, and a card
   past its room's length was left out of the rule. So every row of the tips, in English, Portuguese and Polish with a long name in each gap, is
   also read once, whole, in every room, whatever its length. */
const GAPS = Object.freeze({ pct: '100', n: '100', mana: '100', gold: '100,000', level: '100', count: '100', hp: '100', slot: 'slot 10' });
const TIP_ROWS = Object.entries({ en: COACH_TEXT, pt: COACH_PT, pl: COACH_PL }).flatMap(([lang, pack]) => Object.entries(pack)
  .filter(([k, v]) => typeof v === 'string' && !k.endsWith('_title') && v.length > 40).map(([k, v]) => ({ id: lang + ' ' + k, words: v.replace(/\{(\w+)\}/g, (m, g) => GAPS[g] || 'Meadowbrook Thicket') })));
async function wordsFit(page, sel, field, under, tag, where, fails, hunting = false) {
  const inTown = (c) => (c.when || []).some((w) => w && w.kind === 'in_town');
  const thrice = (s) => Array(3).fill(s).join(' ');
  const rows = HUNT_TUTORIAL.filter((c) => typeof c.text === 'string' && !(hunting && inTown(c))).map((c) => ({ id: c.id, title: c.title, words: thrice((field === 'in' && (c.textIn || c.inWindow)) || c.text), lines: hunting }));
  if (hunting && rows.length < 20) { fails.push('PH-27 [' + tag + ' ' + where + '] CONTROL: only ' + rows.length + ' cards a hunt can show'); return; }
  if (TIP_ROWS.length < 150) { fails.push('PH-27 [' + tag + ' ' + where + '] CONTROL: only ' + TIP_ROWS.length + ' rows of tips'); return; }
  const out = await page.evaluate(([q, list, cap, once]) => {
    const p = document.querySelector(q); if (!p) return null;
    if (p.classList.contains('is-middle')) return ['CONTROL: the card in the middle of the screen, not the one that stands here'];
    const t = p.querySelector('.hs-coach-text'), b = p.querySelector('b'), keep = [b.textContent, t.textContent], bad = [];
    for (const c of list) {
      b.textContent = c.title; t.textContent = c.words;
      if (c.words.length < cap && t.scrollHeight > t.clientHeight + 1) bad.push(c.id + ' (' + c.words.length + ' characters, ' + t.clientHeight + ' of ' + t.scrollHeight + ' px)');
      const n = b.getBoundingClientRect().height / parseFloat(getComputedStyle(b).lineHeight);
      if (c.lines && n > 1.5) bad.push(c.id + ' title "' + c.title + '" takes ' + Math.round(n) + ' lines');
    }
    for (const c of once) {
      t.textContent = c.words;
      if (t.scrollHeight > t.clientHeight + 1) bad.push(c.id + ' said once (' + c.words.length + ' characters, ' + t.clientHeight + ' of ' + t.scrollHeight + ' px)');
    }
    b.textContent = keep[0]; t.textContent = keep[1];
    return bad;
  }, [sel, rows, under, TIP_ROWS]);
  if (out === null) fails.push('PH-27 [' + tag + ' ' + where + '] CONTROL: no open card');
  else if (out.length) fails.push('PH-27 [' + tag + ' ' + where + '] cut: ' + out.join('; '));
}
/* THE CARD IN THE MIDDLE (shell.css .is-middle, the tutorial's own, 2026-12-25) grows with its words, so nothing in it scrolls: every row of the
   tips, in three languages, leaves its words whole and its press on the screen, clear of the bar at the foot. */
async function middleFits(page, tag, fails) {
  const out = await page.evaluate((rows) => {
    const p = document.querySelector('.hs-launchers > .hs-pointer.is-middle:not(.is-min)'); if (!p) return null;
    const t = p.querySelector('.hs-coach-text'), keep = t.textContent, bad = [];
    for (const c of rows) {
      t.textContent = c.words;
      const r = window.__r(p), w = window.__r(t), cut = !(w.height > 8) || w.bottom > r.bottom || w.right > r.right + 1 || p.scrollHeight > p.clientHeight + 1;
      const go = p.querySelector('.hs-coach-got'), g = go && window.__r(go), on = !!g && g.width > 0 && g.bottom <= innerHeight && window.__hits(go);
      if (cut || !on || r.top < 0 || r.left < 0 || r.right > innerWidth) bad.push(c.id + ' (' + c.words.length + ' characters' + (cut ? ', cut' : '') + (on ? '' : ', its press is off or covered') + ', ends at ' + Math.round(r.bottom) + ' of ' + innerHeight + ')');
    }
    t.textContent = keep;
    return bad;
  }, TIP_ROWS);
  if (out === null) fails.push('PH-27 [' + tag + ' in the middle] CONTROL: no card in the middle');
  else if (out.length) fails.push('PH-27 [' + tag + ' in the middle] ' + out.length + ' do not fit: ' + out.slice(0, 6).join('; '));
}
const PARTY_NOW = () => { const w = document.querySelector('.hs-widget.is-party'), f = w.querySelector('.hs-wfold'), m = w.querySelector('.hp-m');
  return { folded: w.classList.contains('is-folded'), box: window.__r(w), panel: window.__r('.hp-party'), member: !!m && m.getClientRects().length > 0, fold: !!f && f.getClientRects().length > 0 && window.__hits(f), said: f ? f.getAttribute('aria-expanded') : null }; };
async function partyFolds(o, base, tag, fails) {
  const { page, s } = o;
  const f = await page.evaluate(PARTY_NOW);
  if (!f.folded || f.member) fails.push('PH-29 [' + tag + '] a hero alone starts with the Party panel open: ' + JSON.stringify(f));
  if (!f.fold) fails.push('PH-29 [' + tag + '] the folded panel\'s plus cannot be pressed');
  if (f.box.width > 140 || f.box.height > 64) fails.push('PH-29 [' + tag + '] the folded panel\'s box is ' + Math.round(f.box.width) + ' x ' + Math.round(f.box.height) + ' px');
  await page.click('.hs-widget.is-party .hs-wfold', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(250);
  const open = await page.evaluate(PARTY_NOW);
  if (open.folded || !open.member || open.said !== 'true') fails.push('PH-29 [' + tag + '] a press on the plus did not open the panel: ' + JSON.stringify(open));
  /* PH-29b A SEAT'S LINE READS WHOLE (QA pass 9, 922x423: "Left the h..." beside Remove): the fullest row a leader sees (a state and Remove,
     written where the panel writes them; the next patch puts the server's back) is cut nowhere and stays inside the panel */
  const seat = await page.evaluate(() => {
    const m = document.querySelector('.hp-party .hp-m'), pr = window.__r('.hp-party');
    m.querySelector('.hp-state').textContent = 'Away, seat kept 7m';
    m.querySelector('.hp-kick').hidden = false;
    return ['.hp-name', '.hp-state', '.hp-kick'].map((q) => { const e = m.querySelector(q), r = window.__r(e); return { q, shown: r.width > 0, cut: e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1, out: r.left < pr.left - 0.5 || r.right > pr.right + 0.5 }; });
  });
  for (const b of seat) if (!b.shown || b.cut || b.out) fails.push('PH-29b [' + tag + '] a seat\'s line is cut: ' + JSON.stringify(b));
  /* The player's press is theirs: a reload keeps it open. */
  for (let i = 0; i < 40 && !(s.residue.hudLayout && s.residue.hudLayout.phone); i++) await page.waitForTimeout(50);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: NAV_MS });
  await play(page, null, false, 1);
  await page.evaluate(RECT);
  await page.waitForTimeout(300);
  const back = await page.evaluate(PARTY_NOW);
  if (back.folded || !back.member) fails.push('PH-29 [' + tag + '] the panel the player opened folded again after a reload');
  await page.click('.hs-widget.is-party .hs-wfold', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(250);
  if (!(await page.evaluate(PARTY_NOW)).folded) fails.push('PH-29 [' + tag + '] a press on the dash did not fold the panel');
}
async function barPresses(page, tag, fails) {
  const f = await page.evaluate(() => { const n = document.querySelector('.hb-set .hs-name'), t = n.querySelector('.hs-name-t'), r = window.__r(n), g = window.__r('.hb-page');
    return { page: g && g.width, h: r.height, w: r.width, cross: window.__cross(r, window.__r('.hb-prep')), hits: window.__hits(n), cut: t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1, words: t.textContent }; });
  if (f.page ? f.page < 36 : tag !== '922x423') fails.push('PH-30 [' + tag + '] More slots is ' + f.page + ' px wide'); // at 922 px all ten columns fit: no press
  if (f.h < 36 || f.w < 44) fails.push('PH-30 [' + tag + '] the setup\'s name is a ' + Math.round(f.w) + ' x ' + Math.round(f.h) + ' px press');
  if (f.cross) fails.push('PH-30 [' + tag + '] the setup\'s name runs under the saved setups\' press');
  if (!f.hits) fails.push('PH-30 [' + tag + '] the setup\'s name is covered');
  if (f.cut) fails.push('PH-30 [' + tag + '] the setup\'s name "' + f.words + '" is cut');
}
/* ── PH-23 ── The Weighhouse and the sorts: whole inside the sheet; the sell sheet's two fields and List together. */
async function weighhouse(page, tag, fails) {
  await pressBar(page, 'market').catch(() => null);
  if (!(await wait(page, () => document.querySelector('[data-hs-win="market"] .hw-mk-refresh'), null, 4000))) { fails.push('PH-23 [' + tag + '] the Weighhouse did not open'); return; }
  await page.waitForTimeout(300);
  const re = await insideSheet(page, 'market', '.hw-mk-refresh');
  if (!re.length || !re[0].in || !re[0].on) fails.push('PH-23 [' + tag + '] Refresh is cut: ' + JSON.stringify(re));
  /* ...and in the purse's row, on no tab (v0.2.131 gate, 922x423: the tabs lead now, and a Refresh pinned to the top lay on Browse). */
  const lie = await page.evaluate(() => { const b = window.__r('[data-hs-win="market"] .hw-mk-refresh');
    return { on: Array.from(document.querySelectorAll('[data-hs-win="market"] .hw-tab')).filter((t) => window.__cross(b, window.__r(t))).map((t) => t.textContent),
      row: window.__cross(b, window.__r('[data-hs-win="market"] .hw-mk-greet')), hits: window.__hits(document.querySelector('[data-hs-win="market"] .hw-mk-refresh')) }; });
  if (lie.on.length || !lie.row || !lie.hits) fails.push('PH-23 [' + tag + '] Refresh lies on a tab or out of the purse\'s row: ' + JSON.stringify(lie));
  /* every tab whole in Portuguese and Polish (frozen copy 2026-12-23: History cut by 23 and 45 px at 922x423), on one row or two */
  const small = page.viewportSize();
  for (const size of [small, { width: 922, height: 423 }]) {
    await page.setViewportSize(size); await page.waitForTimeout(150);
    for (const [lang, m, c, sh] of [['en', MARKET_EN, CONTROLS_EN, SHOP_EN], ['pt-BR', MARKET_PT, CONTROLS_PT, SHOP_PT], ['pl-PL', MARKET_PL, CONTROLS_PL, SHOP_PL]]) {
      const cut = await page.evaluate(([to, words]) => {
        const root = document.documentElement, was = root.lang, row = document.querySelector('[data-hs-win="market"] .hw-tabs'), tabs = [...row.querySelectorAll('.hw-tab')], old = tabs.map((e) => e.textContent);
        root.lang = to; tabs.forEach((e) => { e.textContent = words[e.getAttribute('data-tab')] || e.textContent; });
        const edge = row.getBoundingClientRect().right, out = tabs.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > edge + 1).map((e) => e.textContent + ' +' + Math.round(e.getBoundingClientRect().right - edge));
        root.lang = was; tabs.forEach((e, i) => { e.textContent = old[i]; });
        return out;
      }, [lang, { browse: m.browse, sell: c.sell, offers: sh.offer_tab, mine: m.my_listings, history: m.history }]);
      if (cut.length) fails.push('PH-23 [' + size.width + 'x' + size.height + '] a tab is cut in ' + lang + ': ' + cut.join(', '));
    }
  }
  await page.setViewportSize(small); await page.waitForTimeout(150);
  await page.click('[data-hs-win="market"] .hw-tab[data-tab="sell"]', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelector('.hw-mk-sell .hw-mk-row'), null, 4000))) { fails.push('PH-23 [' + tag + '] CONTROL: nothing to sell'); return; }
  await page.click('.hw-mk-sell .hw-mk-row', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelector('.hw-mk-sheet.is-on'), null, 4000))) { fails.push('PH-23 [' + tag + '] CONTROL: the stack\'s sheet did not open'); return; }
  await page.waitForTimeout(250);
  const see = await page.evaluate(() => ['#hw-mk-qty', '#hw-mk-ask', '[data-hs-act="ms-list"]'].map((q) => { const e = document.querySelector(q), r = window.__r(e); return [q, !!r && window.__onScreen(r) && window.__hits(e) && r.height >= 40]; }));
  for (const [q, ok] of see) if (!ok) fails.push('PH-23 [' + tag + '] ' + q + ' is not on the sell sheet with the others');
  /* The sheet's layout, not only its fit (the one window header left room for both mutants to fit anyway): a picked
     stack hides the purse and the tabs, and its two fields stand above what it would fetch. */
  const lay = await page.evaluate(() => {
    const shown = (q) => Array.from(document.querySelectorAll('[data-hs-win="market"] .hw-mk > ' + q)).filter((e) => e.getClientRects().length > 0).length;
    const qty = document.querySelector('#hw-mk-qty'), facts = document.querySelector('.hw-mk-sell.is-paged .hw-mk-facts');
    return { purse: shown('.hw-mk-greet'), tabs: shown('.hw-tabs'), factsFirst: !!qty && !!facts && facts.getBoundingClientRect().top < qty.getBoundingClientRect().top };
  });
  if (lay.purse || lay.tabs) fails.push('PH-23 [' + tag + '] the sell sheet keeps the purse or the tabs: ' + JSON.stringify(lay));
  if (lay.factsFirst) fails.push('PH-23 [' + tag + '] what it would fetch stands above How many');
}
async function sorts(page, tag, fails) {
  for (const win of ['inventory', 'storage']) {
    await pressBar(page, win).catch(() => null);
    if (!(await waitWin(page, win, 4000))) { fails.push('PH-23 [' + tag + '] ' + win + ' did not open'); continue; }
    await page.waitForTimeout(250);
    const out = (await insideSheet(page, win, '.hw-sort select')).filter((b) => !b.in);
    if (out.length) fails.push('PH-23 [' + tag + '] ' + win + '\'s Sort is cut at the sheet\'s edge');
    await page.click('[data-hs-win="' + win + '"] .hs-close', { timeout: 2500 }).catch(() => null);
    await page.waitForTimeout(250);
  }
}
/* ── PH-24 ── A party on a phone: an invite from the Party window, an invite that reaches a player reading a sheet, words a
   thumb can follow, presses a thumb can hit, a count that says what it wants. */
async function partyInvite(o, tag, fails) {
  const { page, s } = o;
  await pressBar(page, 'hunt-party').catch(() => null);
  await wait(page, () => document.querySelector('.hw-party'), null, 4000);
  await page.click('[data-hs-win="hunt-party"] .hw-tab[data-tab="invites"]', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(200);
  if (!(await page.fill('.hw-invite-in', 'Marlow', { timeout: 2500 }).then(() => true, () => false))) { fails.push('PH-24 [' + tag + '] the Party window has no way to invite'); return; }
  await page.click('[data-hs-act="invite-name"]', { timeout: 2500 }).catch(() => null);
  for (let i = 0; i < 40 && !s.calls.some((c) => c.name === 'hr_hunt_party_invite'); i++) await page.waitForTimeout(50);
  const sent = s.calls.filter((c) => c.name === 'hr_hunt_party_invite');
  if (sent.length !== 1 || sent[0].body.p_name !== 'Marlow') fails.push('PH-24 [' + tag + '] the invite sent ' + JSON.stringify(sent.map((c) => c.body)));
  if (!(await wait(page, () => /Invite sent to Marlow/.test(document.querySelector('.hw-party > .hh-intent-msg').textContent), null, 4000))) fails.push('PH-24 [' + tag + '] the inviter is told nothing');
}
/* The menu's Invite answers at once on a slow signal, before the server does. */
async function menuSending(o, tag, fails) {
  const { page, s } = o;
  s.holdOwnInvite = true;
  const opened = await wait(page, () => document.querySelector('.char-tab:not(.is-shown)'), null, 6000);
  if (!opened) { fails.push('PH-24 [' + tag + '] CONTROL: no second hero\'s tab'); return; }
  await page.evaluate(() => { const t = document.querySelector('.char-tab:not(.is-shown)'), r = t.getBoundingClientRect(); t.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 4, clientY: r.top + 4 })); });
  if (!(await wait(page, () => document.querySelector('.hw-menu [data-hs-act="party-invite"]'), null, 3000))) { fails.push('PH-24 [' + tag + '] CONTROL: no Invite in the tab\'s menu'); return; }
  await page.click('.hw-menu [data-hs-act="party-invite"]', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => /Sending/.test((document.querySelector('.hw-menu-say') || {}).textContent || ''), null, 1500))) fails.push('PH-24 [' + tag + '] the menu\'s Invite says nothing until the server answers');
}
/* The town's card beside the sheet is What next served long (longCoach, LONG_WORDS: PH-6's card), so its ROOM sets where it ends. Since the
   label sweep (set v0.2.135) the cards are one line, and the hero's next card (Sell junk) ended 86 px down, nowhere near the invite under
   any room: release run 44118906758 let a room that runs past the invite through. */
async function inviteToast(page, tag, fails) {
  await wait(page, () => document.querySelector('.hw-alert'), null, 6000);
  await pressBar(page, 'chat').catch(() => null);
  await wait(page, () => document.querySelector('[data-hs-win="chat"] .hc-field'), null, 4000);
  await page.waitForTimeout(300);
  const a = await page.evaluate(() => { const e = document.querySelector('.hw-alert'), r = window.__r(e), sheet = window.__r('[data-hs-win="chat"]'), join = e.querySelector('.hw-alert-do');
    const p = document.querySelector('.hs-launchers > .hs-pointer:not(.is-min)'), t = p && p.querySelector('.hs-coach-text');
    return { seen: getComputedStyle(e).visibility === 'visible' && window.__onScreen(r), clear: r.right <= sheet.left + 0.5, join: window.__hits(join), box: r, card: p && window.__r(p), scrolls: !!t && t.scrollHeight > t.clientHeight + 1 }; });
  if (!a.seen || !a.clear || !a.join) fails.push('PH-24 [' + tag + '] with a sheet open the invite does not show beside it: ' + JSON.stringify(a));
  if (!a.card || !a.scrolls) { fails.push('PH-24 [' + tag + '] CONTROL: no town card long enough that its room decides where it ends: ' + JSON.stringify(a.card)); return; }
  if (window_cross(a.card, a.box)) fails.push('PH-24 [' + tag + '] the town\'s card lies on the invite beside the sheet: ' + JSON.stringify([a.card, a.box]));
}
async function sheetWords(page, tag, fails) {
  await page.click('.char-tool.is-all', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelector('[data-hs-win="characters"] .hw-char'), null, 4000))) { fails.push('PH-24 [' + tag + '] All characters did not open'); return; }
  await page.waitForTimeout(250);
  /* "Also here" (the windows a phone's row had no icon for) left with the bar's groups (2026-11-16): every window is two presses from the
     row on a phone too (tests/top-bar.mjs TB-3 at 922x423 and 667x375), so nothing waits ~700 px down this sheet. */
  const c = await page.evaluate(() => { const w = document.querySelector('.hw-char-waits'), r = window.__r(w);
    return { wait: w ? w.textContent : '', seen: !!r }; });
  if (!c.seen || !/invite/i.test(c.wait)) fails.push('PH-24 [' + tag + '] the red count does not say what it wants: ' + JSON.stringify(c));
}
/* PH-24 Expand in reach: at 922x423 the Storage sheet's Expand bag sits inside the sheet's visible body on opening, with the server's offer, no
   scroll and no press (2026-12-23: under Details none of 37 live heroes had bought one). */
async function bagReach(page, tag, fails) {
  await pressBar(page, 'storage').catch(() => null);
  if (!(await wait(page, () => document.querySelector('[data-hs-win="storage"] [data-hs-act="expand"]'), null, 4000))) { fails.push('PH-24 [' + tag + '] Storage did not open'); return; }
  await page.waitForTimeout(1500);
  const f = await page.evaluate(() => { const b = window.__r('[data-hs-win="storage"] .hs-win-body'), e = window.__r('[data-hs-win="storage"] [data-hs-act="expand"]');
    return { b, e, text: document.querySelector('[data-hs-win="storage"] [data-hs-act="expand"]').textContent }; });
  if (!f.e || !f.b || f.e.top < f.b.top || f.e.bottom > f.b.bottom || !window_onScreen(f.e, page.viewportSize())) fails.push('PH-24 [' + tag + '] Expand bag is below the Storage sheet\'s fold: ' + JSON.stringify(f));
  if (!/^Expand bag \(\+20\)/.test(f.text)) fails.push('PH-24 [' + tag + '] CONTROL: Expand does not read the server\'s offer: ' + f.text);
}
async function mouseWordsAndTargets(page, tag, fails) {
  for (const win of ['storage', 'friends', 'shop', 'tally', 'hunts', 'hunt-party', 'inventory']) {
    await pressBar(page, win).catch(() => null);
    if (!(await waitWin(page, win, 4000))) { fails.push('PH-24 [' + tag + '] ' + win + ' did not open'); continue; }
    await page.waitForTimeout(250);
    /* with its Details open: the words and presses tucked in there (Tyler 2026-12-19) are a thumb's too */
    await page.evaluate((w) => { for (const d of document.querySelectorAll('[data-hs-win="' + w + '"] details')) d.open = true; }, win);
    await page.waitForTimeout(120);
    const f = await page.evaluate((w) => { const root = document.querySelector('[data-hs-win="' + w + '"]');
      /* The paper doll's slots are a figure of 36 px wells, side by side with the bag's grid: its look, not a stray control. */
      const small = Array.from(root.querySelectorAll('button:not(.hw-slot), select, input:not([type="checkbox"]):not([type="range"])')).filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().height < 39.5)
        .map((e) => (e.className || e.tagName) + ' ' + Math.round(e.getBoundingClientRect().height));
      return { mouse: /right-click|shift-press/i.test(root.innerText), small: small.slice(0, 4), reading: /Reading your storage/.test(root.innerText) }; }, win);
    if (f.reading) fails.push('PH-24 [' + tag + '] CONTROL: the Storage note never got past reading');
    if (f.mouse) fails.push('PH-24 [' + tag + '] ' + win + ' tells a thumb to use a mouse');
    if (f.small.length) fails.push('PH-24 [' + tag + '] ' + win + ' has presses under 40 px: ' + f.small.join(', '));
    await page.click('[data-hs-win="' + win + '"] .hs-close', { timeout: 2500 }).catch(() => null);
    await page.waitForTimeout(200);
  }
}

/* ── PH-11 to PH-17 ── A PHONE PLAYER'S THREE DAYS (art/review/player-feedback-2026-10-31/phone.txt, lane/f-phone). */
/* THE ACCOUNT'S PRESSES ARE THE MENU'S (8b.4, lane/ux-first-screen-2): the Menu opened from its icon, each of Character list and Sign out on
   screen, taking its own press, at least `tall` px; then the menu shut. { characters: 'ok' | why, 'sign-out': 'ok' | why }. */
async function menuAccount(page, tall) {
  await page.click('.hs-launchers [data-hs-group="menu"]', { timeout: 2500 }).catch(() => null);
  await wait(page, () => document.querySelector('.hs-launch-menu [data-app]'), null, 3000);
  /* measured once the sheet has slid in (shell.css hs-in), not part way */
  await page.evaluate(() => Promise.all(document.querySelector('.hs-launch-menu').getAnimations({ subtree: true }).map((a) => a.finished.catch(() => null))));
  const out = await page.evaluate((min) => Object.fromEntries(['characters', 'sign-out'].map((app) => {
    const e = document.querySelector('.hs-launch-menu [data-app="' + app + '"]');
    if (!e || !e.getClientRects().length) return [app, 'none'];
    const r = window.__r(e);
    return [app, window.__onScreen(r) && window.__hits(e) && r.height >= min ? 'ok' : JSON.stringify(r)];
  })), tall);
  /* the one way to turn sound on: the row's speaker, or the Menu's line where the row has no room for it; its press answers at once */
  out.sound = await page.evaluate(async (min) => {
    const row = document.querySelector('.hs-launchers > .hs-sound'), line = () => document.querySelector('.hs-launch-menu .hs-sound-line'), seen = (e) => !!e && e.getClientRects().length > 0;
    if (seen(row) === seen(line())) return 'row ' + seen(row) + ', Menu ' + seen(line());
    if (seen(row)) return window.__hits(row) ? 'ok' : 'covered';
    const h = window.__r(line()), was = line().getAttribute('aria-checked');
    if (!window.__onScreen(h) || !window.__hits(line()) || h.height < min) return JSON.stringify(h);
    line().click(); await new Promise((res) => setTimeout(res, 400));
    return seen(line()) && line().getAttribute('aria-checked') !== was ? 'ok' : 'a press changes nothing, or shuts the Menu';
  }, tall);
  await page.keyboard.press('Escape');
  return out;
}
/* ── PH-11 ── The strip: nothing under the icon row, nothing squashed; All characters holds every way a phone lost. */
const twoHeroes = (env) => { env.hero_slots = [0, 1]; env.account = Object.assign({}, env.account, { max_concurrent: 4 }); env.party = null; env.party_invites = []; };
async function stripReach(page, tag, fails) {
  const f = await page.evaluate(() => {
    const all = document.querySelector('.char-tool.is-all'), box = document.querySelector('.char-tabs');
    const shown = (e) => e.getClientRects().length > 0;
    return { all: window.__r(all), hit: window.__hits(all), row: window.__r('.hs-launchers'), word: all.scrollWidth <= all.clientWidth + 1,
      strip: window.__r('.char-strip'), stage: window.__r('.world-stage'),
      icons: Array.from(document.querySelectorAll('.hs-launch')).map((e) => window.__r(e)),
      tabsBox: shown(box) ? window.__r(box) : null, tabs: shown(box) ? Array.from(box.querySelectorAll('.char-tab')).map((e) => window.__r(e)) : [],
      tools: Array.from(document.querySelectorAll('.char-tool:not(.is-all)')).filter(shown).length,
      now: (() => { const n = document.querySelector('.char-tool-now'); return n && shown(n) ? n.textContent : null; })(),
      viewed: (document.querySelector('.char-tab.is-shown .char-tab-name') || {}).textContent,
      viewedSeen: shown(box) && !!document.querySelector('.char-tab.is-shown .char-tab-name') && shown(document.querySelector('.char-tab.is-shown .char-tab-name')),
      viewedCut: (() => { const n = document.querySelector('.char-tab.is-shown .char-tab-name'); return n && shown(n) ? n.scrollWidth > n.clientWidth + 1 || !!n.closest('.is-names') : null; })(),   // a name on two lines with room for one is cut too
      /* the icon row stands over the strip's foot: its band then draws the strip's steel rule along its own foot (a ::before), at the strip's width */
      band: (() => { const row = document.querySelector('.hs-launchers'), st = document.querySelector('.char-strip'), a = getComputedStyle(row, '::before');
        return { rowBottom: Math.round(row.getBoundingClientRect().bottom), stripBottom: Math.round(st.getBoundingClientRect().bottom), rule: a.content !== 'none' ? a.borderBottomWidth : '0px',
          stripRule: getComputedStyle(st).borderBottomWidth }; })() };
  });
  /* ONE RULE UNDER THE BAND (v0.2.141 gate: the icon row's band ran over the strip's rule, a 4 px step at its edge) */
  if (f.band.rowBottom >= f.band.stripBottom && f.band.rule !== f.band.stripRule) fails.push('PH-11 [' + tag + '] the icon row\'s band steps over the strip\'s rule: ' + JSON.stringify(f.band));
  /* THE HERO ON SCREEN READS WHOLE where the tabs have room (v0.2.141 gate: "Bre…" at 110 px with a strip of room beside it) */
  if (f.tabsBox && f.tabsBox.width >= 180 && f.viewedCut) fails.push('PH-11 [' + tag + '] the hero on screen is cut with room beside it: ' + JSON.stringify([f.viewed, f.tabsBox.width]));
  /* The hero on screen is named whichever way the strip fits, and once: its tab, or the press to every hero (667 px: no tab, no name anywhere,
     QA 2026-11-04; a party of four in a hunt at 667, every tab its glyph, QA phone pass 2026-12-11). */
  if (!f.viewedSeen && (!f.now || f.now !== f.viewed)) fails.push('PH-11 [' + tag + '] no tab names the hero on screen and Heroes does not: ' + JSON.stringify([f.now, f.viewed]));
  if (f.viewedSeen && f.now) fails.push('PH-11 [' + tag + '] the tab and Heroes both name the hero');
  if (!f.all || !window_onScreen(f.all, page.viewportSize()) || !f.hit || f.all.height < 40) fails.push('PH-11 [' + tag + '] All characters is not a thumb\'s press on screen: ' + JSON.stringify(f.all) + ' hit ' + f.hit);
  else if (window_cross(f.all, f.row)) fails.push('PH-11 [' + tag + '] the icon row lies over All characters: ' + JSON.stringify([f.all, f.row]));
  if (!f.word) fails.push('PH-11 [' + tag + '] All characters\' word is cut');
  if (f.tools) fails.push('PH-11 [' + tag + '] ' + f.tools + ' more word(s) still stand in the strip');
  /* the row's buttons: Hunts, Bag, Character, Skills, the Book and the groups' icons (tests/top-bar.mjs holds how many) */
  if (f.icons.length < 5 || f.icons.some((r) => r.width < 39.5 || !window_onScreen(r, page.viewportSize()))) fails.push('PH-11 [' + tag + '] an icon is under 40 px wide or off screen: ' + JSON.stringify(f.icons[0]));
  if (f.tabsBox && (f.tabsBox.width < 44 || window_cross(f.tabsBox, f.row))) fails.push('PH-11 [' + tag + '] the tabs get ' + Math.round(f.tabsBox.width) + ' px, or run under the icons');
  if (f.tabs.some((r) => r.width < 44 || r.height < 40)) fails.push('PH-11 [' + tag + '] a hero tab is squashed: ' + JSON.stringify(f.tabs));
  if (f.strip.height > 40) fails.push('PH-11 [' + tag + '] the strip costs the World ' + f.strip.height + ' px');
  /* Character list and Sign out: the Menu's, a thumb's press, before the sheet covers the row */
  for (const [app, ok] of Object.entries(await menuAccount(page, 44))) if (ok !== 'ok') fails.push('PH-11 [' + tag + '] the Menu\'s ' + app + ' is out of reach: ' + ok);
  /* every window the row reaches, its groups' menus read too (tests/_bar.mjs), before the sheet covers the row */
  const reach = (await barWindows(page).catch(() => [])).sort().join();
  await page.click('.char-tool.is-all', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelector('[data-hs-win="characters"] .hw-char'), null, 4000))) { fails.push('PH-11 [' + tag + '] All characters did not open'); return; }
  await page.waitForTimeout(250);
  const names = await page.evaluate(() => { const rows = Array.from(document.querySelectorAll('[data-hs-win="characters"] .hw-icon-names .hw-icon-name'));
    return { ids: rows.map((r) => r.getAttribute('data-hs-open')).sort().join(), small: rows.filter((r) => r.getBoundingClientRect().height < 44).length, empty: rows.filter((r) => !r.textContent.trim()).length }; });
  if (!reach || names.ids !== reach || names.small || names.empty) fails.push('PH-11 [' + tag + '] the sheet does not name every window the row reaches at a thumb\'s size: ' + JSON.stringify(Object.assign({ reach }, names)));
  /* A grouped window's name opens it from here too. */
  await page.evaluate(() => document.querySelector('[data-hs-win="characters"] .hw-icon-name[data-hs-open="honor"]').click());
  if (!(await wait(page, () => document.querySelector('[data-hs-win="honor"]'), null, 3000))) fails.push('PH-11 [' + tag + '] Leaderboards cannot be opened on a phone');
  await page.click('.char-tool.is-all', { timeout: 2500 }).catch(() => null);
  await wait(page, () => document.querySelector('[data-hs-win="characters"] .hw-char'), null, 4000);
  /* A named icon opens its window. */
  await page.evaluate(() => document.querySelector('[data-hs-win="characters"] .hw-icon-name[data-hs-open="inventory"]').click());
  if (!(await wait(page, () => document.querySelector('[data-hs-win="inventory"]'), null, 3000))) fails.push('PH-11 [' + tag + '] a named icon opens nothing');
}
/* ...and a hero's Invite: a visible press, ONE ask for that slot, its answer in words; a phone reads no "right-click". */
async function inviteByPress(o, tag, fails) {
  const { page, s } = o;
  await page.click('.char-tool.is-all', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelectorAll('[data-hs-win="characters"] .hw-char').length === 2, null, 6000))) { fails.push('PH-12 [' + tag + '] CONTROL: not two heroes in the sheet'); return; }
  await page.waitForTimeout(250);
  const line = await page.evaluate(() => document.querySelector('.hw-parties-line').textContent);
  if (/right-click|\(Y\)/i.test(line)) fails.push('PH-12 [' + tag + '] the sheet tells a phone: ' + line);
  /* a phone has no pointer for the desktop's tooltip (characters.js partiesTip): its own line says how to invite, and no tooltip says right-click */
  const tip = await page.evaluate(() => document.querySelector('.hw-parties-line').getAttribute('title') || '');
  if (!line.includes(HEROES_TEXT.parties_how_phone) || /right-click/i.test(tip)) fails.push('PH-12 [' + tag + '] the sheet tells a phone no way to invite, or a tooltip it cannot hover: ' + JSON.stringify({ line, tip }));
  const inv = await page.evaluate(() => { const b = Array.from(document.querySelectorAll('.hw-char-invite')).filter((e) => e.getClientRects().length); if (b.length !== 1) return 'shown on ' + b.length + ' rows'; b[0].scrollIntoView({ block: 'nearest' }); const r = window.__r(b[0]); return window.__onScreen(r) && window.__hits(b[0]) && r.height >= 40 ? 'ok' : JSON.stringify(r); });
  if (inv !== 'ok') { fails.push('PH-12 [' + tag + '] no Invite a thumb can press on the other hero: ' + inv); return; }
  await page.click('.hw-char-invite:not([hidden])', { timeout: 2500 }).catch(() => null);
  for (let i = 0; i < 40 && !s.calls.some((c) => c.name === 'hr_hunt_party_invite_own'); i++) await page.waitForTimeout(50);
  const sent = s.calls.filter((c) => c.name === 'hr_hunt_party_invite_own');
  if (sent.length !== 1 || sent[0].body.p_other_slot !== 1) fails.push('PH-12 [' + tag + '] Invite sent ' + JSON.stringify(sent.map((c) => c.body)));
  if (!(await wait(page, () => { const m = document.querySelector('.hw-parties-msg'); return m && m.textContent && !/Sending/.test(m.textContent); }, null, 4000))) fails.push('PH-12 [' + tag + '] Invite\'s answer says nothing');
}

/* ── PH-13 ── The slots' page press, and the chat's input on the sheet. */
async function slotPage(page, tag, fails) {
  const on = await page.evaluate(() => { const b = document.querySelector('.hb-page'); return !!b && b.getClientRects().length > 0 && window.__hits(b); });
  if (!on) { fails.push('PH-13 [' + tag + '] slots 10 and 20 are cut and nothing on screen says so'); return; }
  const at = (n) => page.evaluate((i) => { const s = document.querySelector('.hb-slot[data-slot="' + i + '"]'), g = window.__r('.hb-grid'), r = window.__r(s); return window.__onScreen(r) && window.__hits(s) && r.left >= g.left - 0.5 && r.right <= g.right + 0.5; }, n);
  const sliced = () => page.evaluate(() => [...document.querySelectorAll('.hb-slot')].filter((s) => { const r = window.__r(s), y = r.top + r.height / 2, on = (x) => { const e = document.elementFromPoint(x, y); return !!e && s.contains(e); }; return on(r.left + 3) !== on(r.right - 3); }).map((s) => Number(s.getAttribute('data-slot')) + 1));
  let half = await sliced();
  if (half.length) fails.push('PH-13 [' + tag + '] slots ' + half + ' stand cut (reviews, 2026-12-31)');
  await page.click('.hb-page', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(200);
  if (!(await at(9)) || !(await at(19))) fails.push('PH-13 [' + tag + '] the press does not bring slots 10 and 20 on screen');
  half = await sliced();
  if (half.length) fails.push('PH-13 [' + tag + '] on the second page slots ' + half + ' stand cut');
  await page.click('.hb-page', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(200);
  if (!(await at(0)) || !(await at(10))) fails.push('PH-13 [' + tag + '] a second press does not bring slots 1 and 11 back');
}
async function chatFoot(page, tag, fails) {
  await pressBar(page, 'chat').catch(() => null);
  if (!(await wait(page, () => document.querySelector('[data-hs-win="chat"] .hc-field'), null, 4000))) { fails.push('PH-13 [' + tag + '] the chat did not open'); return; }
  await page.waitForTimeout(250);
  const c = await page.evaluate(() => Object.fromEntries(['.hc-field', '.hc-send'].map((q) => { const e = document.querySelector(q), r = window.__r(e); return [q, !!r && window.__onScreen(r) && window.__hits(e) && r.height >= 40]; })));
  for (const [q, ok] of Object.entries(c)) if (!ok) fails.push('PH-13 [' + tag + '] the chat\'s ' + q + ' is off the sheet or under 40 px');
  /* The icon stays hovered and focused after its press (Chat's: its group's, tests/_bar.mjs): its tooltip must not be there to lie over the sheet's title. */
  const tip = await page.evaluate((q) => getComputedStyle(document.querySelector(q), '::before').display, rowIcon('chat'));
  if (tip !== 'none') fails.push('PH-13 [' + tag + '] the pressed icon\'s tooltip lies over the sheet\'s title');
}

/* ── PH-14 ── Meaning without hover, by touch. A touch context: isMobile, hasTouch. */
const holdIcon = (page, id, ms) => page.evaluate(async ([i, t]) => {
  const icon = document.querySelector('.hs-launch[data-hs-open="' + i + '"]');
  const b = icon.getBoundingClientRect(), at = { bubbles: true, pointerType: 'touch', clientX: b.left + 8, clientY: b.top + 8 };
  icon.dispatchEvent(new PointerEvent('pointerdown', at));
  await new Promise((ok) => setTimeout(ok, t));
  const n = document.querySelector('.hs-launch-name');
  const r = n && n.getBoundingClientRect();
  const out = { name: n ? n.textContent : null, on: !!r && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight };
  icon.dispatchEvent(new PointerEvent('pointerup', at));
  icon.click();
  return out;
}, [id, ms]);
async function touchMeaning(page, tag, fails) {
  const held = await holdIcon(page, 'inventory', 550);
  if (held.name !== 'Inventory' || !held.on) fails.push('PH-14 [' + tag + '] a held icon names nothing: ' + JSON.stringify(held));
  await page.waitForTimeout(200);
  if (await page.$('[data-hs-win="inventory"]:not(.is-leaving)')) fails.push('PH-14 [' + tag + '] letting go of a held icon opened its window');
  const tipOff = await page.evaluate(() => getComputedStyle(document.querySelector('.hs-launch'), '::before').display);
  if (tipOff !== 'none') fails.push('PH-14 [' + tag + '] the hover tooltip still waits on the icon for a focus to stick it');
  /* A tap still opens at once, and no sheet shows a keyboard's chip. */
  await pressBar(page, 'shop', { tap: true }).catch(() => null);
  if (!(await waitWin(page, 'shop', 4000))) { fails.push('PH-14 [' + tag + '] a tap on an icon opened nothing'); return; }
  await page.waitForTimeout(250);
  const chips = await page.evaluate(() => Array.from(document.querySelectorAll('.hs-win-head .hs-key')).filter((k) => k.getClientRects().length).map((k) => k.textContent));
  if (chips.length) fails.push('PH-14 [' + tag + '] a sheet shows the key chip ' + chips.join(' '));
  /* A press on a grey Buy says why, on screen, beside it. */
  const buy = await page.evaluate(() => { const b = document.querySelector('[data-hs-win="shop"] [data-hs-act="buy"]:disabled'); if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = window.__r(b); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  if (!buy) { fails.push('PH-14 [' + tag + '] CONTROL: no grey Buy with the purse emptied'); return; }
  await page.touchscreen.tap(buy.x, buy.y);
  await page.waitForTimeout(150);
  const said = await page.evaluate(() => { const e = document.querySelector('.hs-off-why'); return e && { text: e.textContent, on: window.__onScreen(window.__r(e)) }; });
  if (!said || !/^Need \d[\d,]* gp more$/.test(said.text) || !said.on) fails.push('PH-14 [' + tag + '] a press on the grey Buy says ' + JSON.stringify(said));
}
/* ...in a hunt: the slot's reason first on its sheet, Tamsin's Take says why, every grey Take on her words. */
async function touchHunt(page, s, tag, fails) {
  const slot = await page.evaluate(() => { const s = Array.from(document.querySelectorAll('.hb-slot')).find((x) => x.querySelector('.hb-why').children.length); return s ? s.getAttribute('data-slot') : null; });
  if (slot === null) { fails.push('PH-14 [' + tag + '] CONTROL: no slot with a reason on the fixture\'s bar'); return; }
  /* The first tap reads the ability over the fight, nothing opens; a press elsewhere puts it away; tapped twice, its sheet opens (review 2026-12-29). */
  const Q = '.hb-slot[data-slot="' + slot + '"]', tapSlot = async () => { await page.tap(Q, { timeout: 2500 }).catch(() => null); await page.waitForTimeout(200); };
  const readNow = () => page.evaluate(() => { const e = document.querySelector('.hb-tip.is-on'), l = e && e.querySelector('.is-tap'), r = window.__r(e); return { tip: !!l && !!r && window.__onScreen(r), win: !!document.querySelector('[data-hs-win="configure-action"]') }; });
  await tapSlot();
  const first = await readNow();
  if (!first.tip || first.win) fails.push('PH-14 [' + tag + '] a first tap on an ability in a hunt: ' + JSON.stringify(first));
  await page.waitForTimeout(600);   // longer than a paint of the bar: the tooltip stands through it
  if (!(await readNow()).tip) fails.push('PH-14 [' + tag + '] the ability tapped is gone at the bar\'s next paint');
  await page.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' })));
  if ((await readNow()).tip) fails.push('PH-14 [' + tag + '] a press elsewhere leaves the ability\'s tooltip up');
  await tapSlot();
  await tapSlot();
  if (!(await wait(page, () => document.querySelector('[data-hs-win="configure-action"] .ca-rank'), null, 4000))) { fails.push('PH-14 [' + tag + '] a second tap on the slot opened nothing'); return; }
  await page.waitForTimeout(250);
  const why = await page.evaluate(() => { const e = document.querySelector('.ca-why'), r = window.__r(e); return { text: e.textContent, on: !!r && window.__onScreen(r) }; });
  if (!why.text || !why.on) fails.push('PH-14 [' + tag + '] the slot\'s sheet does not say why it will not fire: ' + JSON.stringify(why));
  await page.tap('.ca-close', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(250);
  await pressBar(page, 'tally', { tap: true }).catch(() => null);
  /* After her board's answer: the line once stood only until the board had loaded. */
  for (let i = 0; i < 60 && !s.calls.some((c) => c.name === 'hr_tally_view'); i++) await page.waitForTimeout(50);
  await page.waitForTimeout(400);
  const line = await page.evaluate((said) => { const l = document.querySelector('[data-hs-win="tally"] .ht-board-why'); return !!l && l.getClientRects().length > 0 && l.querySelector('span').textContent === said; }, TALLY_TEXT.board_hunting);
  if (!line) fails.push('PH-14 [' + tag + '] hunting, her board does not say why every Take is grey');
}

/* ── PH-15 ── One solid alert, clear of the card; the town's card clear of the hero. */
async function alertStack(page, tag, fails) {
  await wait(page, () => document.querySelector('.hw-alert'), null, 6000);
  await page.waitForTimeout(250);
  const a = await page.evaluate(() => { const list = Array.from(document.querySelectorAll('.hw-alert')); const shown = list.filter((e) => e.getClientRects().length);
    const card = document.querySelector('.hs-widget > .hs-pointer:not(.is-min)'); const more = document.querySelector('.hw-alerts-more');
    return { all: list.length, shown: shown.length, box: shown[0] ? window.__r(shown[0]) : null, bg: shown[0] ? getComputedStyle(shown[0]).backgroundColor : '', card: card ? window.__r(card) : null, more: more && more.textContent, moreOn: !!more && window.__onScreen(window.__r(more)), bar: window.__r('.hb-bar') }; });
  if (a.all < 3) { fails.push('PH-15 [' + tag + '] CONTROL: ' + a.all + ' alerts from three invites'); return; }
  if (a.shown !== 1) fails.push('PH-15 [' + tag + '] ' + a.shown + ' alerts stacked at phone size');
  if (/rgba?\([^)]*,\s*0?\.\d+\)|\/ 0?\.\d/.test(a.bg) || a.bg === 'transparent') fails.push('PH-15 [' + tag + '] the alert is see-through: ' + a.bg);
  if (a.more !== (a.all - 1) + ' more' || !a.moreOn) fails.push('PH-15 [' + tag + '] nothing counts the alerts waiting: ' + a.more);
  if (a.box && a.box.bottom > a.bar.top) fails.push('PH-15 [' + tag + '] the alert runs onto the bar');
  if (a.card && a.box && window_cross(a.card, a.box)) fails.push('PH-15 [' + tag + '] the card and the alert lie on each other: ' + JSON.stringify([a.card, a.box]));
  /* A tall alert (164 px): no sliver of a card stays by it, open (QA 2026-11-04; a title with no words is no card either, QA pass 9) or folded. */
  await page.evaluate(() => { const t = document.querySelector('.hw-alert .hw-alert-text'); if (t) t.style.minHeight = '110px'; });
  await page.waitForTimeout(1200);
  const tall = await page.evaluate(() => ({ box: window.__r(Array.from(document.querySelectorAll('.hw-alert')).find((e) => e.getClientRects().length)),
    cards: Array.from(document.querySelectorAll('.hs-widget > .hs-pointer')).filter((e) => e.getClientRects().length).map((e) => window.__r(e)) }));
  if (tall.box && tall.cards.length) fails.push('PH-15 [' + tag + '] a card with no room for its words stands by a tall alert: ' + JSON.stringify(tall));
  /* ...and folded: its title may wrap to two lines, taller than the room an open card is capped to (v0.2.90's run: 56 px at 922x423) */
  await page.evaluate(() => { const b = document.querySelector('.hs-widget .hs-pointer .hs-coach-min'); if (b) b.click(); });
  await page.waitForTimeout(1200);
  const folded = await page.evaluate(() => ({ box: window.__r(Array.from(document.querySelectorAll('.hw-alert')).find((e) => e.getClientRects().length)),
    cards: Array.from(document.querySelectorAll('.hs-widget > .hs-pointer')).filter((e) => e.getClientRects().length).map((e) => window.__r(e)) }));
  if (folded.box && folded.cards.some((c) => window_cross(c, folded.box))) fails.push('PH-15 [' + tag + '] a folded card lies under a tall alert: ' + JSON.stringify(folded));
}
async function townCard(page, tag, fails, vp) {
  const c = await page.evaluate(() => { const p = document.querySelector('.hs-launchers > .hs-pointer:not(.is-min)'); return p ? window.__r(p) : null; });
  if (!c) { fails.push('PH-15 [' + tag + '] CONTROL: no open card in town'); return; }
  const hero = { left: vp.width / 2 - 40, right: vp.width / 2 + 40, top: 0, bottom: vp.height };
  if (window_cross(c, hero)) fails.push('PH-15 [' + tag + '] the town\'s card lies on the hero\'s column: ' + JSON.stringify(c));
  if (!window_onScreen(c, vp)) fails.push('PH-15 [' + tag + '] the town\'s card runs off the screen: ' + JSON.stringify(c));
  const chrome = await page.evaluate(() => window.__r('.world-chrome'));
  if (chrome && c.top < chrome.bottom - 0.5) fails.push('PH-15 [' + tag + '] the town\'s card lies over the place\'s name');
  /* What next's More shows on a phone (QA 2026-11-04: the one goal, the rest out of reach); only a window's one-line More stays off, its line wraps there. */
  const more = await page.evaluate(() => { const box = document.querySelector('.hs-launchers > .hs-pointer'), b = document.createElement('button'); b.className = 'hs-coach-more'; box.appendChild(b);
    const goal = getComputedStyle(b).display; box.classList.add('is-line'); const line = getComputedStyle(b).display; box.classList.remove('is-line'); b.remove(); return { goal, line }; });
  if (more.goal === 'none' || more.line !== 'none') fails.push('PH-15 [' + tag + '] What next\'s More reads ' + JSON.stringify(more));
  /* FOLDED, ITS TAB STAYS CLEAR OF THE HERO TOO. Since the icon row's own rule (set v0.2.135, shell.css: every screen hangs the town's card at
     the first icon, left: auto) the open card is placed by its own width and right alone, and the phone's rule that keeps the card at the left
     reaches only the folded tab: release run 44118906758 deleted it unseen. Without it the tab hangs under the first icon (252..357 at 667x375). */
  await page.click('.hs-launchers > .hs-pointer:not(.is-min) .hs-coach-min', { timeout: 2500 }).catch(() => null);
  const tab = (await wait(page, () => document.querySelector('.hs-launchers > .hs-pointer.is-min'), null, 3000)) ? await page.evaluate(() => window.__r('.hs-launchers > .hs-pointer.is-min')) : null;
  if (!tab) { fails.push('PH-15 [' + tag + '] CONTROL: the town\'s card did not fold to its tab'); return; }
  if (window_cross(tab, hero)) fails.push('PH-15 [' + tag + '] the town\'s folded card lies on the hero\'s column: ' + JSON.stringify(tab));
  if (!window_onScreen(tab, vp)) fails.push('PH-15 [' + tag + '] the town\'s folded card runs off the screen: ' + JSON.stringify(tab));
}

/* ── PH-16 ── Words while waiting: the world's line and the connection's, a leave with no answer, a leave counting down. */
async function waitWords(browser, base, tag, vp, fails) {
  const ctx = await browser.newContext({ viewport: vp });
  try {
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    const s = scripted(ALPHA, (env) => { env.hunt = null; });
    await stub(page, s, false);
    /* The world's module never arrives: the pane stays on its line. */
    await page.route('**/src/world/world-boot.js*', () => undefined);
    await page.goto(base + '/play.html', { waitUntil: 'domcontentloaded', timeout: NAV_MS });
    await wait(page, () => document.querySelector('form[data-auth="sign-in"], [data-app="play"]'));
    if (await page.$('form[data-auth="sign-in"]')) {
      await page.fill('input[name=email]', 'qa@example.test');
      await page.fill('input[name=password]', 'not-a-real-password');
      await page.click('.auth-submit');
    }
    await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
    await page.click('[data-app="play"][data-slot="0"]');
    if (!(await wait(page, () => document.querySelector('.world-status')))) { fails.push('PH-16 [' + tag + '] CONTROL: no waiting line'); return; }
    await ctx.setOffline(true);
    const off = await wait(page, () => /No connection/.test(document.querySelector('.world-status').textContent) && /No connection/.test((document.querySelector('.conn-line') || {}).textContent || ''), null, 3000);
    if (!off) fails.push('PH-16 [' + tag + '] offline, the wait reads: ' + JSON.stringify(await page.evaluate(() => [document.querySelector('.world-status').textContent, (document.querySelector('.conn-line') || {}).textContent])));
    await ctx.setOffline(false);
    const back = await wait(page, () => { const l = document.querySelector('.conn-line'); return !/No connection/.test(document.querySelector('.world-status').textContent) && (!l || l.hidden); }, null, 3000);
    if (!back) fails.push('PH-16 [' + tag + '] back online, the "no connection" words stayed');
  } finally { await ctx.close(); }
}
async function leaveWords(page, s, ctx, tag, fails) {
  s.holdLeave = true;
  await page.click('.ht-bar [data-hs-act="leave"]', { timeout: 2500 }).catch(() => null);
  /* it asks first: its words whole, on screen and in the bar, under the same thumb */
  const ask = await page.evaluate(() => { const b = document.querySelector('.ht-bar [data-hs-act="leave"]'), r = window.__r(b), bar = window.__r('.ht-bar');
    return { t: b.innerText.trim().toLowerCase(), whole: b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().height < 60, on: window.__onScreen(r) && r.right <= bar.right + 1 && r.left >= bar.left - 1 }; });
  if (ask.t !== 'press again to leave' || !ask.whole || !ask.on) fails.push('PH-16 [' + tag + '] the first press of Leave does not ask in the bar: ' + JSON.stringify(ask));
  await page.click('.ht-bar [data-hs-act="leave"]', { timeout: 2500 }).catch(() => null);
  const line = () => page.evaluate(() => (document.querySelector('.ht-leaving') || {}).textContent);
  const onBar = () => page.evaluate(() => { const l = document.querySelector('.ht-leaving'); return !!l && !l.hidden && window.__onScreen(window.__r(l)); });
  if (!(await wait(page, () => /^Leaving/.test((document.querySelector('.ht-leaving') || {}).textContent || ''), null, 2000))) fails.push('PH-16 [' + tag + '] the press reads: ' + await line());
  if (!(await wait(page, () => /Still connecting/.test(document.querySelector('.ht-leaving').textContent), null, 6000))) fails.push('PH-16 [' + tag + '] a leave with no answer still reads: ' + await line());
  if (!(await onBar())) fails.push('PH-16 [' + tag + '] the leave\'s words are not on screen');
  if (!(await wait(page, () => /Slow connection/.test((document.querySelector('.conn-line') || {}).textContent || ''), null, 8000))) fails.push('PH-16 [' + tag + '] an ask out for 8s does not say the connection is slow');
  await ctx.setOffline(true);
  if (!(await wait(page, () => /^Connection lost/.test(document.querySelector('.ht-leaving').textContent), null, 3000))) fails.push('PH-16 [' + tag + '] with the connection gone the leave reads: ' + await line());
  await ctx.setOffline(false);
}

/* ── PH-36 ── */
async function fourTabs(o, tag, fails, phone) {
  const { page } = o;
  if (!(await wait(page, () => document.querySelectorAll('.char-tab[data-slot]').length === 4, null, 10000))) { fails.push('PH-36 [' + tag + '] CONTROL: the strip holds ' + await page.evaluate(() => document.querySelector('.char-tabs').textContent)); return; }
  await page.evaluate(() => document.querySelector('.char-tab[data-slot="0"]').click());
  await wait(page, () => document.querySelector('.char-tab.is-shown[data-slot="0"]') && document.querySelector('.hs-launchers'));
  await page.waitForTimeout(700);
  const f = await page.evaluate(() => {
    const whole = (e) => !!e && e.getClientRects().length > 0 && e.scrollWidth <= e.clientWidth;   // half a pixel over is an ellipsis
    const tabs = Array.from(document.querySelectorAll('.char-tab'));
    for (const b of tabs) { const g = b.querySelector('.char-badge'); g.textContent = '2'; g.classList.add('is-on'); }
    const box = window.__r('.char-tabs');
    const now = document.querySelector('.char-tool-now'), said = now.getClientRects().length > 0 ? now.textContent : '';   // is-glyphs: the press to every hero names the one on screen
    return { box, said, names: tabs.map((b) => b.querySelector('.char-tab-name').textContent).join(), tabs: tabs.map((b) => { const r = window.__r(b), bars = window.__r(b.querySelector('.char-bars')), main = window.__r(b.querySelector('.char-tab-main'));
      return { name: b.querySelector('.char-tab-name').textContent, w: Math.round(r.width), in: r.left >= box.left - 0.5 && r.right <= box.right + 0.5, hits: window.__hits(b), shown: b.classList.contains('is-shown'),
        read: whole(b.querySelector('.char-tab-name')), doing: whole(b.querySelector('.char-tab-doing')), bars: !bars || (bars.right <= main.right + 0.5 && bars.width >= 8) }; }),
      place: Array.from(document.querySelectorAll('.char-place .world-scene')).map((b) => window.__hits(b)),
      tools: Array.from(document.querySelectorAll('.char-strip .char-tool')).filter((e) => e.getClientRects().length).map((e) => e.getAttribute('data-app')) };
  });
  if (f.tabs.length !== 4 || f.names !== 'Aldous,Wenna,Corliss,Kip') { fails.push('PH-36 [' + tag + '] CONTROL: the strip holds ' + f.names); return; }
  for (const t of f.tabs) {
    if (!t.in || !t.hits || (phone && t.w < 44)) fails.push('PH-36 [' + tag + '] ' + t.name + '\'s tab is under the place\'s presses, cut or too narrow: ' + JSON.stringify(t));
    if ((!phone || t.shown) && !t.read && !(phone && f.said === t.name)) fails.push('PH-36 [' + tag + '] ' + t.name + '\'s name is cut: ' + JSON.stringify(t));
    if (!phone && (!t.doing || !t.bars)) fails.push('PH-36 [' + tag + '] ' + t.name + '\'s line is cut, or its bars run out of its tab: ' + JSON.stringify(t));
  }
  if (f.place.length !== 2 || f.place.some((x) => !x)) fails.push('PH-36 [' + tag + '] Town or Home cannot be pressed: ' + JSON.stringify(f.place));
  /* no account word takes the names' room: Character list is the Menu's at every size (8b.4) */
  if (f.tools.some((a) => a !== 'all')) fails.push('PH-36 [' + tag + '] an account word still stands in the strip: ' + f.tools.join());
  if (phone) await placeMarks(page, tag, fails, 'uiCastle');
  /* a press on a hero moves no other: the glyphs carry no name, so a hero that changes place is a press on the wrong one (four-hero review 2026-12-24) */
  await page.evaluate(() => document.querySelector('.char-tab[data-slot="2"]').click());
  await wait(page, () => document.querySelector('.char-tab.is-shown[data-slot="2"]'));
  await page.waitForTimeout(400);
  const order = await page.evaluate(() => Array.from(document.querySelectorAll('.char-tab')).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).map((b) => b.getAttribute('data-slot')).join());
  if (order !== '0,1,2,3') fails.push('PH-36 [' + tag + '] with the third hero on screen the heroes stand ' + order);
  const menu = await menuAccount(page, phone ? 44 : 1);
  if (menu.characters !== 'ok') fails.push('PH-36 [' + tag + '] the Menu holds no Character list in reach: ' + menu.characters);
  if (menu.sound !== 'ok') fails.push('PH-36 [' + tag + '] sound has no one way to turn it on: ' + menu.sound);
}

/* PH-36 WHERE EACH HERO IS (QA phone pass 2026-12-11: a phone's tabs are glyphs, its doing line hidden, so no tab said whether its hero
   hunted or stood in town): each tab's glyph carries one mark, drawn, inside its tab, and the one for the place its hero is in (`want`:
   the sword `attack` in a fight, the Town icon's `uiCastle` in town; character-strip.js WHERE_GLYPH). */
async function placeMarks(page, tag, fails, want) {
  const marks = await page.evaluate(() => Array.from(document.querySelectorAll('.char-tab')).map((b) => {
    const m = b.querySelector('.char-where'), r = window.__r(m), t = window.__r(b), g = m && m.querySelector('svg');
    return { name: b.querySelector('.char-tab-name').textContent, key: m && m.getAttribute('data-where'), drawn: !!r && r.width >= 12 && !!g && g.getBoundingClientRect().width >= 12,
      in: !!r && !!t && r.left >= t.left - 0.5 && r.right <= t.right + 0.5 && r.top >= t.top - 0.5 && r.bottom <= t.bottom + 0.5 };
  }));
  if (marks.length !== 4) { fails.push('PH-36 [' + tag + '] CONTROL: ' + marks.length + ' tabs to mark'); return; }
  for (const m of marks) if (m.key !== want || !m.drawn || !m.in) fails.push('PH-36 [' + tag + '] ' + m.name + '\'s tab does not say where the hero is (want ' + want + '): ' + JSON.stringify(m));
}

/* PH-36 IN A HUNT (QA phone pass 2026-12-11: at 667x375 a party of four of the account's own heroes laid its fourth tab under the icon row
   and half hid its third, the party's head and the viewed hero's name taking the room): every tab whole inside its box, a thumb's press,
   clear of the icon row; the hero on screen named once (its tab, or the press to every hero over its word); each tab marked a fight. */
const FOUR = ['Aldous', 'Wenna', 'Corliss', 'Kip'];
const partyOf = (names) => (env) => {
  twoHeroes(env); env.hero_slots = [0, 1, 2, 3]; env.stub_names = names; env.stub_seats = [0, 1, 2, 3];
  env.party = Object.assign(clone(HUNT.party), { id: '11111111-0000-4000-8000-00000000000c', max: 4, leader_seat: 0, self_seat: 0,
    members: names.map((name, seat) => Object.assign(clone(HUNT.party.members[seat % 2]), { unit: seat + 1, seat, name, hunting: true, weapon: ['club', 'shield', 'staff', 'bow'][seat] })) });
};
async function fourInHunt(o, tag, fails, names, view) {
  const { page } = o;
  if (!(await wait(page, () => document.querySelectorAll('.char-unit.is-party .char-tab[data-slot]').length === 4, null, 10000))) {
    fails.push('PH-36 [' + tag + '] CONTROL: no party of four in the strip: ' + await page.evaluate(() => document.querySelector('.char-tabs').textContent)); return; }
  /* THE PRESS FITS THE STRIP ITSELF (lane/phone-strip: the fit keyed on the tabs' words and the room, never on which hero is on screen, so a
     long name pressed on screen kept the fit of the short one, 7 px over at 667x375 once Friends joined the icon row, until a resize happened
     to come): what the tabs need is read in the task the press lands in, before any resize could fit them again, and must be inside the
     strip's box at rest (the box itself is not read there: the shell swaps its icon row between heroes in that task) */
  const pressed = await page.evaluate((k) => new Promise((done) => {
    const b = document.querySelector('.char-tab[data-slot="' + k + '"]'), list = document.querySelector('.char-tabs');
    if (b.classList.contains('is-shown')) { b.click(); done(null); return; }
    const mo = new MutationObserver(() => { if (!b.classList.contains('is-shown')) return; mo.disconnect();
      const units = Array.from(list.children).filter((c) => c.getClientRects().length);
      done({ need: units.reduce((n, c) => n + c.scrollWidth, 0) + 2 * Math.max(0, units.length - 1), mode: document.querySelector('.char-strip').className }); });
    mo.observe(b, { attributes: true, attributeFilter: ['class'] });
    b.click();
    setTimeout(() => { mo.disconnect(); done(null); }, 4000);
  }), view);
  if (!(await wait(page, (k) => document.querySelector('.char-tab.is-shown[data-slot="' + k + '"]') && document.querySelector('.ht-bar'), view))) { fails.push('PH-36 [' + tag + '] CONTROL: slot ' + view + ' did not come on screen'); return; }
  await page.waitForTimeout(700);
  const f = await page.evaluate(() => {
    const shown = (e) => !!e && e.getClientRects().length > 0, box = window.__r('.char-tabs'), row = window.__r('.hs-launchers');
    const name = document.querySelector('.char-tab.is-shown .char-tab-name'), now = document.querySelector('.char-tool-now');
    return { box, row, mode: document.querySelector('.char-strip').className, viewed: name && name.textContent, nameSeen: shown(name) && name.scrollWidth <= name.clientWidth, now: shown(now) ? now.textContent : null,
      tabs: Array.from(document.querySelectorAll('.char-tab')).map((b) => { const r = window.__r(b);
        return { name: b.querySelector('.char-tab-name').textContent, w: r && Math.round(r.width), h: r && Math.round(r.height), hits: window.__hits(b),
          in: !!r && r.left >= box.left - 0.5 && r.right <= box.right + 0.5, under: window.__cross(r, row) }; }) };
  });
  if (f.tabs.map((t) => t.name).join() !== names.join()) { fails.push('PH-36 [' + tag + '] CONTROL: the strip holds ' + f.tabs.map((t) => t.name)); return; }
  /* a party's frame takes its two 1 px lines from the strip's 40 (app.css .char-unit.is-party): a tab in it is 38 tall, the frame's line beside it */
  if (pressed && pressed.need > f.box.width + 1) fails.push('PH-36 [' + tag + '] the press on slot ' + view + ' left tabs needing ' + pressed.need + ' px in a ' + Math.round(f.box.width) + ' px strip until a resize came (' + pressed.mode + ')');
  for (const t of f.tabs) if (!t.in || !t.hits || t.under || t.w < 44 || t.h < 38) fails.push('PH-36 [' + tag + '] ' + t.name + '\'s tab is cut, under the icon row or no thumb\'s press: ' + JSON.stringify(t) + ' box ' + JSON.stringify(f.box) + ' (' + f.mode + ')');
  if (f.nameSeen ? !!f.now : f.now !== f.viewed) fails.push('PH-36 [' + tag + '] the hero on screen is not named once: tab ' + f.nameSeen + ', Heroes ' + JSON.stringify(f.now) + ' for ' + f.viewed + ' (' + f.mode + ')');
  await placeMarks(page, tag, fails, 'attack');
}

/* PH-36 with the longest names the game takes: whole, whichever hero is on screen, and no tab over another; on a phone whose row can't hold
   the viewed hero's name, the press to every hero says it instead (is-glyphs, as in a hunt) */
const LONG_NAMES = ['Wenna Holt', 'Torrinvald Holtstead', 'Ysoldewyn Marshfield', 'Corrabelle Wintermos'];
async function longNames(o, tag, fails, phone) {
  const { page } = o;
  if (!(await wait(page, () => document.querySelectorAll('.char-tab[data-slot]').length === 4, null, 10000))) { fails.push('PH-36 [' + tag + '] CONTROL: the strip does not hold four long names'); return; }
  for (const slot of [0, 3]) {
    await page.evaluate((k) => document.querySelector('.char-tab[data-slot="' + k + '"]').click(), slot);
    await wait(page, (k) => document.querySelector('.char-tab.is-shown[data-slot="' + k + '"]') && document.querySelector('.hs-launchers'), slot);
    await page.waitForTimeout(700);
    const f = await page.evaluate(() => {
      const box = window.__r('.char-tabs'), strip = window.__r('.char-strip');
      for (const g of document.querySelectorAll('.char-tab > .char-badge')) { g.textContent = '2'; g.classList.add('is-on'); }   // the next patch puts the server's back
      const now = document.querySelector('.char-tool-now'), said = now.getClientRects().length > 0 ? now.textContent : '', all = Array.from(document.querySelectorAll('.char-tab'));
      return all.map((b) => {
        const n = b.querySelector('.char-tab-name'), g = document.createRange(), r = window.__r(b), seen = n.getClientRects().length > 0;
        g.selectNodeContents(n);
        const t = g.getBoundingClientRect(), nb = n.getBoundingClientRect();   // its words against its own box: scrollWidth rounds a fraction up
        return { name: n.textContent, shown: b.classList.contains('is-shown'), seen, said: said === n.textContent, under: all.some((o) => o !== b && window.__cross(r, window.__r(o))), w: Math.round(r.width), in: r.left >= box.left - 0.5 && r.right <= box.right + 0.5,
          badge: !seen || b.querySelector('.char-badge').getBoundingClientRect().right <= t.left + 1, at: [t.right - nb.right, t.bottom - nb.bottom, r.right - t.right].map((x) => Math.round(x * 10) / 10), whole: seen && t.right <= nb.right + 0.5 && t.bottom <= nb.bottom + 1 && t.left >= r.left - 0.5 && t.right <= r.right + 0.5 && t.bottom <= strip.bottom + 0.5 };
      });
    });
    if (f.map((t) => t.name).sort().join() !== LONG_NAMES.slice().sort().join()) { fails.push('PH-36 [' + tag + '] CONTROL: the strip holds ' + f.map((t) => t.name)); return; }
    for (const t of f) {
      if ((!phone || t.shown) && !t.whole && !(phone && !t.seen && t.said)) fails.push('PH-36 [' + tag + '] with slot ' + slot + ' on screen "' + t.name + '" is cut: ' + JSON.stringify(t));
      if (t.under) fails.push('PH-36 [' + tag + '] with slot ' + slot + ' on screen another tab lies over "' + t.name + '"');
      if (!t.badge) fails.push('PH-36 [' + tag + '] with slot ' + slot + ' on screen the badge covers the first letter of "' + t.name + '"');
      if (!t.in) fails.push('PH-36 [' + tag + '] with slot ' + slot + ' on screen "' + t.name + '"\'s tab runs out of the strip: ' + JSON.stringify(t));
    }
  }
}

/* ── PH-40 ── */
async function huntsSheetFull(o, tag, fails) {
  const { page } = o;
  await page.click('.hs-launch[data-hs-open="hunts"]', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelectorAll('[data-hs-win="hunts"] .hw-hunt b').length > 3, null, 4000))) { fails.push('PH-40 [' + tag + '] CONTROL: no list in Hunts'); return; }
  /* the whole road, as long as the list gets: the grounds far above stand behind one line until it is pressed (hunts.js foldRows) */
  await page.evaluate(() => { const f = document.querySelector('[data-hs-win="hunts"] [data-hs-act="far"]'); if (f) f.click(); });
  await page.waitForTimeout(700);
  const l = await page.evaluate(() => {
    const list = document.querySelector('[data-hs-win="hunts"] .hw-hunt-list'), r = list.getBoundingClientRect(), foot = r.bottom - list.clientTop, cols = window.__r('[data-hs-win="hunts"] .hw-hunts-cols');
    const rows = Array.from(list.querySelectorAll('.hw-hunt')).map((e) => e.getBoundingClientRect());
    const whole = rows.filter((q) => q.bottom <= foot + 4);
    return { rows: rows.length, whole: whole.length, blank: Math.round(foot - whole[whole.length - 1].bottom), under: Math.round(cols.bottom - r.bottom), more: list.style.getPropertyValue('--hs-row-more') };
  });
  if (!(l.rows > l.whole)) fails.push('PH-40 [' + tag + '] CONTROL: the list shows every hunt: ' + JSON.stringify(l));
  if (l.blank > 8 || l.under > 8) fails.push('PH-40 [' + tag + '] the list ends over empty room: ' + JSON.stringify(l));
  /* a room between two whole-line counts: each line takes its share */
  const odd = await page.evaluate(async () => {
    const list = document.querySelector('[data-hs-win="hunts"] .hw-hunt-list'), row = list.querySelector('.hw-hunt').offsetHeight;
    const WF = await import(new URL('src/shell/window-fit.js' + (new URL(document.querySelector('script[type=module][src]').src).search), document.baseURI).href);
    list.style.height = row * 3 + 30 + 'px'; list.style.flex = 'none';
    WF.trimEnds(list.closest('.hs-win'));
    const r = list.getBoundingClientRect(), rows = Array.from(list.querySelectorAll('.hw-hunt')).map((e) => e.getBoundingClientRect()).filter((q) => q.bottom <= r.bottom + 2);
    const out = { h: Math.round(r.height), room: row * 3 + 30, whole: rows.length, blank: Math.round(r.bottom - rows[rows.length - 1].bottom) };
    list.style.height = ''; list.style.flex = '';
    WF.trimEnds(list.closest('.hs-win'));
    return out;
  });
  /* the list keeps the room it is given (its rows take the spare): a list cut short to its whole rows leaves the spare blank UNDER it. Since
     one kind of hunt the real sheet's rows fit its room at 844x390 with nothing to share (`more` ""), so this planted room is the arm that
     reads the share (run 49064774189 in-page-57: the mutant escaped when only the blank inside the list was read) */
  if (odd.whole < 2 || odd.blank > 8 || odd.h < odd.room - 2) fails.push('PH-40 [' + tag + '] a room of three lines and a half leaves its spare blank: ' + JSON.stringify(odd));
  /* a ground in the hero's range: no warning takes the creatures' room */
  if (!(await page.evaluate(() => { const r = Array.from(document.querySelectorAll('.hw-hunt')).find((e) => e.querySelector('.hw-hunt-fit[data-tone="in"]')); if (r) r.click(); return !!r; }))) fails.push('PH-40 [' + tag + '] CONTROL: no ground in range');
  await wait(page, () => document.querySelector('.hw-hd-lineup .hw-hd-mon.is-drawn'), null, 5000);
  await page.waitForTimeout(700);
  const p = await page.evaluate(() => {
    const s = document.querySelector('.hw-hd-page').getBoundingClientRect(), mon = window.__r('.hw-hd-lineup .hw-hd-mon'), h = window.__r('.hw-hd-head + .hw-hd-h');
    return { page: [Math.round(s.top), Math.round(s.bottom)], ground: document.querySelector('.hw-hd-name').textContent, head: h && Math.round(h.bottom), mon: mon && [Math.round(mon.top), Math.round(mon.bottom)] };
  });
  if (!p.mon || !p.head || p.mon[0] < p.head) fails.push('PH-40 [' + tag + '] CONTROL: the page reads ' + JSON.stringify(p));
  else if (p.mon[1] > p.page[1] + 1) fails.push('PH-40 [' + tag + '] no creature stands whole under Enemies as the page opens: ' + JSON.stringify(p));
  const rule = await page.evaluate(async () => {
    const WF = await import(new URL('src/shell/window-fit.js' + (new URL(document.querySelector('script[type=module][src]').src).search), document.baseURI).href);
    const out = [];
    for (const lead of [300, 190]) {   // px of facts over the head: in a 400 px region the head may go at 300, not at 190
      const f = document.createElement('section');
      f.style.cssText = 'position:fixed;left:0;top:0;width:200px;height:400px;display:flex;flex-direction:column';
      f.innerHTML = '<div style="flex:1;min-height:0;overflow:auto"><div style="height:' + lead + 'px"></div><h4 style="margin:0;height:20px">Head</h4><ul style="margin:0;padding:0;list-style:none">'
        + '<li class="x" style="height:250px">a</li><li class="x" style="height:250px">b</li></ul></div>';
      document.body.appendChild(f);
      WF.trimEnds(f);
      out.push(f.firstChild.style.maxHeight);
      f.remove();
    }
    return out;
  });
  if (rule.join() !== '300px,') fails.push('PH-40 [' + tag + '] a head whose section starts under the foot line: cut to ' + JSON.stringify(rule) + ', not ["300px",""]');
}

/* ── PH-37 ── */
/* The HUD places a widget from its last size (hud.js placeWidget, after its size settles): words a case plants on the bar are read once the
   bar stands inside its HUD box for them and holds still for 4 frames, each frame planting them again (the next patch puts the server's back;
   it gives up after 120 frames, never after seconds: a slow machine draws 7 in 4 s, and the bar takes about 8;
   the page's own words put back and planted over within one frame are a size its observer never sees change, so the bar stood where they had put it,
   100 px out of its box (run 51918461098): two letters more, three frames in twenty, are a size it sees
   (one frame was not enough: the observer's pass runs a frame later, by then at the planted size it had already placed, run 51938242877);
   inside the SCREEN was not enough: a climb's bar stood 11 px past its box, placed from the width it had with the clock). {name, mark, task?, floor?, left?} */
const barPlanted = (page, p) => page.evaluate(() => { window.__barStill = ['', 0, 0]; }).then(() => page.waitForFunction((w) => {
  const q = (s) => document.querySelector('.ht-bar ' + s);
  const more = window.__barStill[2] % 20 >= 12 && window.__barStill[2] % 20 < 15 ? 'WW' : '';
  q('.ht-name').textContent = w.name + more; q('.ht-mark').textContent = w.mark + (w.mark && more);
  if (w.leave) q('.is-leave').textContent = w.leave;
  if (w.task) { q('.ht-task').hidden = false; q('.ht-task').textContent = w.task; }
  if (w.floor) { q('.ht-tower').hidden = false; q('.ht-floor').textContent = w.floor; q('.ht-floor-left').textContent = w.left + more; }
  const e = document.querySelector('[data-hs-widget="hunt-topbar"]'), b = e.getBoundingClientRect(), box = e.parentElement.getBoundingClientRect();
  const sig = [b.left, b.right, b.top, b.bottom].map(Math.round).join(), s = window.__barStill;
  window.__barStill = [sig, sig === s[0] ? s[1] + 1 : 0, s[2] + 1];
  return b.left >= box.left - 0.5 && b.right <= box.right + 0.5 && window.__barStill[1] >= 4 ? 'still' : window.__barStill[2] >= 120 && 'never';
}, p, { timeout: 60000, polling: 'raf' })).then(async (h) => (await h.jsonValue()) === 'still', () => false);
async function huntBarWords(o, tag, fails) {
  const { page } = o;
  /* (with the first minute's task beside the clock, as a new hero's bar has it: local world 2026-12-11 at 667x375, "Giant Rats done" cut the
     depth to "Depth 5 of") */
  const read = async () => (await barPlanted(page, { name: 'Meadowbrook Thicket', mark: 'Risk Steady · Depth 9 of 20', task: 'Giant Rats done' })) && page.evaluate(() => {
    const q = (s) => document.querySelector('.ht-bar ' + s), n = q('.ht-name'), m = q('.ht-mark');
    n.textContent = 'Meadowbrook Thicket'; m.textContent = 'Risk Steady · Depth 9 of 20';   // the longest early ground; the next patch puts the server's back
    const bar = window.__r('.ht-bar'), r = (e) => window.__r(e), inside = (b) => !!b && b.left >= bar.left - 0.5 && b.right <= bar.right + 0.5 && b.top >= bar.top - 0.5 && b.bottom <= bar.bottom + 0.5;
    /* the words themselves, whatever box holds them: a clipped or overflowing line reads wider than its box */
    const words = (e) => { const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; };
    const shownIn = (e) => { const w = words(e), ground = e.closest('.ht-ground'), g = ground.getClientRects().length ? ground.getBoundingClientRect() : bar; return inside(w) && w.left >= g.left - 0.5 && w.right <= g.right + 0.5; };
    const card = document.querySelector('[data-hs-widget="hunt-topbar"] > .hs-pointer');
    return { name: shownIn(n) && n.scrollWidth <= n.clientWidth + 1, mark: shownIn(m), squeezed: !!document.querySelector('.hs-widget.is-hunt-topbar.is-squeezed'), bar: bar && Math.round(bar.height),
      card: !!card, cardUp: !!card && card.getClientRects().length > 0, acts: Array.from(document.querySelectorAll('.ht-bar button:not([hidden])')).filter((b) => b.getClientRects().length).map((b) => window.__hits(b)), over: r(n) && r(m) && r(n).bottom <= r(m).top + 1 };
  });
  const a = await read();
  if (!a) { fails.push('PH-37 [' + tag + '] the hunt bar never stood inside the screen with "Meadowbrook Thicket" on it'); return; }
  if (!a.name || !a.mark || !a.over || a.bar > 64) fails.push('PH-37 [' + tag + '] the ground\'s name or its Risk and depth are cut on the hunt bar: ' + JSON.stringify(a));
  if (!a.cardUp) { fails.push('PH-37 [' + tag + '] CONTROL: no coach card under the hunt bar'); return; }
  /* (Chat's sheet: the one a hunt's card stays beside, shell-windows.js besideCoach) */
  await page.keyboard.press('Enter');
  await wait(page, () => document.querySelector('[data-hs-win="chat"]:not(.is-entering)'), null, 4000);
  await page.waitForTimeout(500);
  const b = await read();
  if (!b) { fails.push('PH-37 [' + tag + '] beside a sheet the hunt bar never stood inside the screen'); return; }
  if (!b.squeezed) { fails.push('PH-37 [' + tag + '] CONTROL: the sheet did not squeeze the hunt bar'); return; }
  /* (QA pass 13: name, depth, clock and presses on three rows stood over the hero, in every window) */
  if (b.bar > 96 || !b.acts.length) fails.push('PH-37 [' + tag + '] beside a sheet the hunt bar is ' + b.bar + ' px tall over the hunt, with ' + b.acts.length + ' presses: ' + JSON.stringify(await page.evaluate(() => ['.ht-bar', '.ht-name', '.ht-mark', '.is-leave'].map((q) => { const r = document.querySelector(q.startsWith('.ht-bar') ? q : '.ht-bar ' + q).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }))));
  if (!b.name || !b.mark || b.acts.some((x) => !x)) fails.push('PH-37 [' + tag + '] beside a sheet the hunt bar loses words or presses: ' + JSON.stringify(b));
  if (b.cardUp) fails.push('PH-37 [' + tag + '] beside a sheet the coach card stands under the squeezed hunt bar, over its own words');
  await page.click('[data-hs-win="chat"] [data-hs-close="chat"]', { timeout: 2500 }).catch(() => null);
  await page.waitForTimeout(700);
  if (!((await read()) || {}).cardUp) fails.push('PH-37 [' + tag + '] the sheet closed and the coach card did not come back');
}

/* PH-37 BESIDE THE OPEN PARTY PANEL AT ITS FULLEST: a ground's name too long for the bar (it gives way) and the bar never over the panel
   (at 224 px off the World's width, cut for a 200 px panel, the bar at 667x375 lay 24 px over the 240 px one) */
async function huntBarClear(o, tag, fails) {
  if (!(await barPlanted(o.page, { name: 'Meadowbrook Thicket', mark: 'Risk Steady · Depth 9 of 20' }))) { fails.push('PH-37 [' + tag + '] the hunt bar never stood inside its box with "Meadowbrook Thicket" on it'); return; }
  const f = await o.page.evaluate(() => { const bar = window.__r('.ht-bar'), party = window.__r('[data-hs-widget="party"]');
    return { full: document.querySelector('.ht-bar .ht-name').scrollWidth > document.querySelector('.ht-bar .ht-name').clientWidth, bar: bar && [Math.round(bar.left), Math.round(bar.right)], party: party && [Math.round(party.left), Math.round(party.right)], clear: !!bar && !!party && !window.__cross(bar, party),
      acts: Array.from(document.querySelectorAll('.ht-bar button:not([hidden])')).filter((b) => b.getClientRects().length).map((b) => window.__hits(b)) }; });
  if (!f.full) fails.push('PH-37 [' + tag + '] CONTROL: the bar had room for the whole name, so its fullest width was not read: ' + JSON.stringify(f));
  if (!f.clear) fails.push('PH-37 [' + tag + '] the hunt bar at its fullest lies over the open Party panel: ' + JSON.stringify(f));
  if (f.acts.length < 3 || f.acts.some((x) => x !== true)) fails.push('PH-37 [' + tag + '] beside the open panel the hunt bar loses a press: ' + JSON.stringify(f.acts));
}

/* PH-37 IN A CLIMB (QA phone pass 2026-12-11 at 667x375: "THE …" for The Burning Tower, and "Floor 16" and "3:00 left" each on two lines beside
   the clock): the name whole, the floor and its time left each on one line, on the line under the name (a climb's Risk and depth), inside the bar
   with every press of it, and the bar clear of the Party panel. The longest words a climb says (tower.bar_keeper). */
async function towerBarWords(o, tag, fails, nameWhole) {
  if (!(await barPlanted(o.page, { name: 'The Burning Tower', mark: '', floor: 'Floor 30, Keeper', left: '9:59 left' }))) { fails.push('PH-37 [' + tag + '] a climb\'s bar never stood inside the screen'); return; }
  const f = await o.page.evaluate(() => {
    const q = (s) => document.querySelector('.ht-bar ' + s), n = q('.ht-name'), tw = q('.ht-tower');
    n.textContent = 'The Burning Tower'; q('.ht-mark').textContent = ''; tw.hidden = false;   // the next patch puts the server's back
    q('.ht-floor').textContent = 'Floor 30, Keeper'; q('.ht-floor-left').textContent = '9:59 left';
    const bar = window.__r('.ht-bar'), party = window.__r('[data-hs-widget="party"]');
    const inside = (b) => !!b && b.left >= bar.left - 0.5 && b.right <= bar.right + 0.5 && b.top >= bar.top - 0.5 && b.bottom <= bar.bottom + 0.5;
    /* the words themselves: a line broken in two is two boxes */
    const words = (e) => { const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(); return { lines: g.getClientRects().length, b: { left: b.left, right: b.right, top: b.top, bottom: b.bottom } }; };
    const nm = words(n), fl = words(q('.ht-floor')), lf = words(q('.ht-floor-left'));
    /* (the name's line box, not its words: a face's ascent runs past the line it stands on) */
    return { name: inside(nm.b) && n.scrollWidth <= n.clientWidth + 1, floor: fl.lines === 1 && inside(fl.b), left: lf.lines === 1 && inside(lf.b),
      under: !window.__r(n) || window.__r(tw).top >= window.__r(n).bottom - 1, clock: !!window.__r(q('.ht-clock')), bar: Math.round(bar.height), party: party && [Math.round(party.left), Math.round(party.right), Math.round(party.bottom)],
      clear: !party || !window.__cross(bar, party), acts: Array.from(document.querySelectorAll('.ht-bar button:not([hidden])')).filter((b) => b.getClientRects().length).map((b) => window.__hits(b) || (b.dataset.hsAct + ' under ' + (((e) => e && (e.tagName + '.' + String(e.className).split(' ')[0]))(document.elementFromPoint(window.__r(b).left + window.__r(b).width / 2, window.__r(b).top + window.__r(b).height / 2))))) };
  });
  if ((nameWhole && !f.name) || !f.floor || !f.left || !f.under || f.bar > 64) fails.push('PH-37 [' + tag + '] a climb\'s bar cuts the Tower\'s name or breaks its floor or time, or they stand beside the name: ' + JSON.stringify(f));
  if (!f.clear) fails.push('PH-37 [' + tag + '] a climb\'s bar lies over the Party panel: ' + JSON.stringify(f));
  /* one clock a climb: the floor's time left, never the hunt's time beside it (two clocks on a phone's bar, "00:33:36" by "9:59 left") */
  if (f.clock) fails.push('PH-37 [' + tag + '] a climb\'s bar draws the hunt clock beside the floor\'s time left: ' + JSON.stringify(f));
  if (f.acts.length < 3 || f.acts.some((x) => x !== true)) fails.push('PH-37 [' + tag + '] a climb\'s bar loses a press: ' + JSON.stringify(f.acts));
}

/* ── PH-38 ── */
async function seatsInView(o, tag, fails) {
  const f = await o.page.evaluate(() => {
    const body = document.querySelector('.hp-party .hh-panel-body'), b = body.getBoundingClientRect(), rows = Array.from(document.querySelectorAll('.hp-party .hp-m'));
    const said = ['Targeted', 'Away, seat kept 7m', 'Drinking', 'Stamina 12m'];
    rows.forEach((m, i) => { m.querySelector('.hp-state').textContent = said[i]; m.querySelector('.hp-kick').hidden = i === 0; });
    body.scrollTop = 0;
    const inView = (r) => !!r && r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5 && r.left >= b.left - 0.5 && r.right <= b.right + 0.5;
    return rows.map((m) => { const q = (s) => m.querySelector(s), r = (s) => window.__r(q(s)), n = r('.hp-name'), k = r('.hp-kick'), st = q('.hp-state'), mana = r('.hh-gauge.is-mana');
      return { name: inView(n), hp: inView(r('.hh-gauge.is-hp')), mana: inView(mana) && mana.height >= 4, state: st.scrollWidth <= st.clientWidth + 1 && inView(window.__r(st)) && !window.__cross(window.__r(st), mana),
        kick: !k || (Math.abs((k.top + k.bottom) / 2 - (n.top + n.bottom) / 2) < 4 && window.__hits(q('.hp-kick')) && k.left >= n.right - 0.5) }; });
  });
  const cut = await o.page.evaluate(() => { const b = document.querySelector('.hp-party .hh-panel-body'), q = b.getBoundingClientRect();
    return Array.from(b.children).filter((e) => e.getClientRects().length && !e.matches('.hp-members')).map((e) => [e.className, window.__r(e)]).filter(([, r]) => r.top < q.bottom - 1 && r.bottom > q.bottom + 1).map(([c, r]) => c + ' ' + Math.round(q.bottom - r.top) + ' of ' + Math.round(r.height) + ' px'); });
  if (cut.length) fails.push('PH-38 [' + tag + '] the Party panel cuts through ' + cut.join(', '));
  if (f.length !== 4) { fails.push('PH-38 [' + tag + '] CONTROL: ' + f.length + ' seats'); return; }
  f.forEach((s, i) => { if (Object.values(s).some((x) => !x)) fails.push('PH-38 [' + tag + '] seat ' + (i + 1) + ' is not whole in the Party panel\'s view: ' + JSON.stringify(s)); });
}

/* ── PH-39 ── */
async function cardComesBack(o, tag, fails) {
  const { page } = o;
  const look = () => page.evaluate(() => { const c = document.querySelector('[data-hs-widget="hunt-topbar"] > .hs-pointer'), t = c && c.querySelector('.hs-coach-text');
    return { card: !!c, up: !!c && c.getClientRects().length > 0, min: !!c && c.classList.contains('is-min'), words: !!t && t.getClientRects().length > 0 && !!t.textContent.trim() && window.__onScreen(window.__r(t)),
      alert: Array.from(document.querySelectorAll('.hw-alert')).filter((e) => e.getClientRects().length).length }; });
  await wait(page, () => document.querySelector('.hw-alert'), null, 6000);
  await page.waitForTimeout(900);
  const up = await look();
  if (!up.alert || !up.card || up.min) { fails.push('PH-39 [' + tag + '] CONTROL: no alert over an open coach card: ' + JSON.stringify(up)); return; }
  if (up.up) { fails.push('PH-39 [' + tag + '] CONTROL: the alert hides no card here: ' + JSON.stringify(up)); return; }
  /* ...but never the Mill Cellar's: the fight waits for that tip, so the notice waits behind it (played 2026-12-26: a Talent notice left a paused fight with nothing to press) */
  const wear = (id) => page.evaluate((x) => { const c = document.querySelector('[data-hs-widget="hunt-topbar"] > .hs-pointer'), was = c.getAttribute('data-tutorial'); c.setAttribute('data-tutorial', x); window.dispatchEvent(new Event('resize')); return was; }, id);
  let was = null;
  for (const id of ['cellar_food', 'quest_home', 'quest_claim_gear']) {   // and the way home after a long hunt (played 2026-12-29: a Rare notice hid it)
    const wore = await wear(id); was = was || wore;
    await page.waitForTimeout(700);
    const held = await look(), over = await page.evaluate(() => { const l = document.querySelector('.hw-alert'); return !!l && getComputedStyle(l).visibility === 'visible'; });
    if (!held.up || !held.words || over) fails.push('PH-39 [' + tag + '] a notice stands where ' + id + ' waits: ' + JSON.stringify({ ...held, over }));
  }
  await wear(was);
  /* ...nor a step of First Steps (reviewed 2026-12-31: "finished Cook Rat Meat" hid the next one under a second hero's Summary) */
  const step = (on) => page.evaluate((x) => { const c = document.querySelector('[data-hs-widget="hunt-topbar"] > .hs-pointer'); if (x) { const e = document.createElement('small'); e.className = 'hs-quest-step'; c.appendChild(e); } else c.querySelectorAll('.hs-quest-step').forEach((e) => e.remove()); window.dispatchEvent(new Event('resize')); }, on);
  await step(true); await page.waitForTimeout(700);
  const ask = await look(); if (ask.up) fails.push('PH-39 [' + tag + '] a party invite waits behind a step of First Steps');
  const kind = (k) => page.evaluate((x) => { const l = document.querySelector('.hw-alert'), was = l.getAttribute('data-kind'); l.setAttribute('data-kind', x); window.dispatchEvent(new Event('resize')); return was; }, k), was2 = await kind('work');
  await page.waitForTimeout(700);
  const led = await look(), lies = await page.evaluate(() => { const l = document.querySelector('.hw-alert'); return !!l && getComputedStyle(l).visibility === 'visible'; });
  if (!led.up || !led.words || lies) fails.push('PH-39 [' + tag + '] a notice hides a step of First Steps, or lies over it: ' + JSON.stringify({ ...led, lies }));
  await kind(was2); await step(false);
  await page.waitForTimeout(700);
  await page.click('.hw-alert-x', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => !Array.from(document.querySelectorAll('.hw-alert')).some((e) => e.getClientRects().length), null, 4000))) { fails.push('PH-39 [' + tag + '] CONTROL: the alert did not go'); return; }
  await page.waitForTimeout(900);
  const back = await look();
  if (!back.up || !back.words) fails.push('PH-39 [' + tag + '] the alert is gone and the coach card did not come back with its words: ' + JSON.stringify(back));
  else await coachOffFight(page, tag + ' after the alert', fails, true, HUNT.party.members.map((m) => m.unit));
}

/* ── PH-52 ── The pre-launch audit's phone list. */
const shortOf = (page, q, min) => page.evaluate(([sel, m]) => { const l = Array.from(document.querySelectorAll(sel)).filter((e) => e.getClientRects().length); return l.length ? l.map((e) => Math.round(e.getBoundingClientRect().height)).filter((h) => h < m).join() : 'none on screen'; }, [q, min]);
async function thumbDoor(page, tag, fails) {
  const low = await shortOf(page, '.auth-field input', 40);
  if (low) fails.push('PH-52 [' + tag + '] a sign-in box is under 40 px: ' + low);
  await page.fill('input[name=email]', 'qa@example.test');
  await page.fill('input[name=password]', 'not-a-real-password');
  await page.click('.auth-submit');
  await wait(page, () => document.querySelector('[data-app="create"]'));
  await page.click('[data-app="create"]');
  if (!(await wait(page, () => document.querySelector('.hero-confirm'), null, 5000))) { fails.push('PH-52 [' + tag + '] CONTROL: no hero creation'); return; }
  await page.click('.hero-pick');
  const says = await page.evaluate(() => { const l = document.querySelector('.hero-no-colors'); return l.getClientRects().length ? l.textContent : ''; });
  if (!/weapon/.test(says)) fails.push('PH-52 [' + tag + '] Pick Colors before a weapon says ' + JSON.stringify(says));
  await page.click('.hero-pick');
  await page.click('.hero-way');
  await page.click('.hero-pick');
  const name = await shortOf(page, '.hero-name', 40);
  if (name) fails.push('PH-52 [' + tag + '] the name box is under 40 px: ' + name);
  for (const vp of [{ width: 844, height: 390 }, SMALL_PHONES[0]]) {
    await page.setViewportSize(vp);
    await page.waitForTimeout(150);
    const d = await page.evaluate(() => Array.from(document.querySelectorAll('.hero-region:not([hidden]) .hero-dye')).map((e) => e.getBoundingClientRect()).map((q) => [Math.round(q.width), Math.round(q.height), q.right <= innerWidth]));
    if (d.length < 16 || d.some(([w, h, on]) => w < 24 || h < 32 || !on)) fails.push('PH-52 [' + tagOf(vp) + '] a color is no thumb\'s press: ' + JSON.stringify(d.slice(0, 2)));
  }
}
async function thumbTown(page, tag, fails) {
  const low = await shortOf(page, '.char-place .world-scene', 40);
  if (low) fails.push('PH-52 [' + tag + '] Town or Home is under 40 px: ' + low);
  await pressBar(page, 'skills-trade').catch(() => null);
  await page.click('[data-hs-win="skills-trade"] .hw-tab[data-tab="skills"]', { timeout: 4000 }).catch(() => null);
  if (!(await wait(page, () => { const b = document.querySelector('[data-hs-win="skills-trade"] .hw-tab[data-tab="skills"]'); if (b && b.getAttribute('aria-selected') !== 'true') b.click(); return Array.from(document.querySelectorAll('.hw-trades .hw-skill-one')).filter((e) => e.clientWidth && e.textContent).length > 3; }, null, 6000))) fails.push('PH-52 [' + tag + '] CONTROL: no trades on the Skills tab');
  await page.waitForTimeout(300);
  const cut = await page.evaluate(() => Array.from(document.querySelectorAll('.hw-trades .hw-skill-one')).filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
  if (cut.length) fails.push('PH-52 [' + tag + '] a next unlock is cut: ' + JSON.stringify(cut));
  if (!(await openKey(page, 'h', 'hunts'))) { fails.push('PH-52 [' + tag + '] CONTROL: Hunts did not open'); return; }
  await page.click('.hw-hunt[data-hunt="millrace_sewer"]', { timeout: 4000 }).catch(() => null);
  await wait(page, () => document.querySelector('.hw-hd-lineup .hw-hd-mon.is-drawn'), null, 5000);
  const f = await page.evaluate(() => ['.hw-limit-fold', '.hw-hunt-enter'].map((q) => window.__r('[data-hs-win="hunts"] ' + q)).map((q) => q && [Math.round(q.top + q.height / 2), Math.round(q.left), Math.round(q.right)]));
  if (f.some((q) => !q) || Math.max(...f.map((q) => q[0])) - Math.min(...f.map((q) => q[0])) > 4) fails.push('PH-52 [' + tag + '] the folded Depth Limit and Enter are not on one row: ' + JSON.stringify(f));
  else if (f[1][1] < f[0][2]) fails.push('PH-52 [' + tag + '] Enter is not at the row\'s end: ' + JSON.stringify(f));
  const mon = await shortOf(page, '[data-hs-win="hunts"] .hw-hd-mon-name', 40);
  if (mon) fails.push('PH-52 [' + tag + '] a creature\'s name is under 40 px: ' + mon);
  /* a clan's box and a leaderboard name need a server's rows: their classes are drawn in the open window */
  const drawn = await page.evaluate(() => { const b = document.querySelector('[data-hs-win="hunts"] .hs-win-body'), d = b.appendChild(document.createElement('div'));
    d.innerHTML = '<input class="hcl-field"><label class="hcl-check"><input type="checkbox">x</label><button class="hr-who"><b>x</b></button>'; const h = Array.from(d.children).map((e) => Math.round(e.getBoundingClientRect().height)); d.remove(); return h; });
  if (drawn.some((h) => h < 40)) fails.push('PH-52 [' + tag + '] a clan\'s box, its checkbox line or a leaderboard name is under 40 px: ' + drawn);
}
async function offlineBar(page, s, ctx, tag, fails) {
  s.cutLeave = true;
  await ctx.setOffline(true);
  await wait(page, () => { const l = document.querySelector('.conn-line'); return l && !l.hidden; }, null, 4000);
  for (let k = 0; k < 2; k++) await page.click('.ht-bar [data-hs-act="leave"]', { timeout: 2500 }).catch(() => null);   // Leave hunt asks first (HS-15)
  if (!(await wait(page, () => /Nothing was sent\./.test(document.querySelector('.ht-bar .hh-intent-msg').textContent), null, 9000))) { fails.push('PH-52 [' + tag + '] CONTROL: an offline Leave gave no reason'); await ctx.setOffline(false); return; }
  const b = await page.evaluate(() => ({ bar: window.__r('.ht-bar'), line: window.__r('.conn-line') }));
  if (window_cross(b.bar, b.line)) fails.push('PH-52 [' + tag + '] the connection\'s line lies on the hunt bar: ' + JSON.stringify([b.bar.bottom, b.line.top]));
  await ctx.setOffline(false);
  if (!(await wait(page, () => !document.querySelector('.ht-bar .hh-intent-msg').textContent, null, 8000))) fails.push('PH-52 [' + tag + '] back online the hunt bar still says ' + JSON.stringify(await page.evaluate(() => document.querySelector('.ht-bar .hh-intent-msg').textContent)));
}
/* ── PH-41 ── No key where there are no keys: every key chip, hover chip, help line key and Controls row, read off what the page draws. */
const KEYS_SHOWN = () => {
  const on = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none';
  return {
    chips: Array.from(document.querySelectorAll('kbd, .hs-key, .hs-launch-key')).filter(on).map((e) => e.textContent.trim()),
    tips: Array.from(document.querySelectorAll('.hs-launch')).filter((e) => getComputedStyle(e, '::before').display !== 'none').map((e) => e.getAttribute('data-tip')),
    help: Array.from(document.querySelectorAll('.hs-win-help')).map((e) => e.textContent).filter((x) => /Shortcut:/.test(x)),
    helpKeys: document.querySelectorAll('.hs-help-keys').length,
  };
};
async function keylessScreen(page, tag, touch, fails) {
  const opts = { tap: touch };
  const keys = async (where) => { const k = await page.evaluate(KEYS_SHOWN); if (k.chips.length || k.tips.length || k.help.length || k.helpKeys) fails.push('PH-41 [' + tag + '] ' + where + ' shows a key: ' + JSON.stringify(k)); };
  await (touch ? page.tap : page.click).call(page, '.hs-launchers [data-hs-group="town"]', { timeout: 2500 }).catch(() => null);
  const items = await wait(page, () => document.querySelectorAll('.hs-launch-menu .hs-launch-item').length >= 4, null, 4000);
  if (!items) { fails.push('PH-41 [' + tag + '] CONTROL: the Town group opened no sheet'); return; }
  await keys('the Town sheet');
  await (touch ? page.tap : page.click).call(page, '.hs-launchers [data-hs-group="town"]', { timeout: 2500 }).catch(() => null);
  await pressBar(page, 'inventory', opts).catch(() => null);
  if (!(await wait(page, () => document.querySelector('[data-hs-win="inventory"] .hs-win-help'), null, 4000))) { fails.push('PH-41 [' + tag + '] CONTROL: the bag opened with no help line'); return; }
  await keys('the bag');
  await pressBar(page, 'settings', opts).catch(() => null);
  if (!(await wait(page, () => document.querySelector('[data-hs-win="settings"] .st-search'), null, 4000))) { fails.push('PH-41 [' + tag + '] CONTROL: Settings did not open'); return; }
  const tab = await page.evaluate(() => { const b = document.querySelector('.st-tab[data-cat="controls"]'); return !!b && b.getClientRects().length > 0; });
  if (tab) fails.push('PH-41 [' + tag + '] Settings lists the Controls page');
  await page.fill('[data-hs-win="settings"] .st-search', 'Open');
  await page.waitForTimeout(300);
  const found = await page.evaluate(() => document.querySelectorAll('[data-hs-win="settings"] .st-row:not([hidden])').length);
  await keys('a search of Settings (' + found + ' rows)');
}

/* ── PH-50 ── "Extra hunting time" says its price (fast-forward QA 2026-12-11, 750x342: the block's price stood in the card's 46 px scroll box,
   under the offer's sentence). The server's offer and its block quote (src/session/time-sections.js timeOfferOf, item-sections.js huntBlockOf). */
const OFFER_PRICE = 12345;
const offerOn = (env) => { env.time_blocks = Object.assign({}, env.time_blocks, { offer: { kind: 'hunt', choices: [1, 2], threshold: 9000 },
  hunt: { available: true, bought: 0, per_day: 2, block_ms: 7200000, price: OFFER_PRICE } }); };
async function offerPrice(page, tag, fails) {
  const price = OFFER_PRICE.toLocaleString('en-US') + ' gp';
  if (!(await wait(page, (p) => Array.from(document.querySelectorAll('.hs-pointer.is-offer')).some((e) => e.getClientRects().length && e.textContent.includes(p)), price, 6000))) {
    fails.push('PH-50 [' + tag + '] CONTROL: no "Extra hunting time" card with the server\'s price'); return;
  }
  await page.waitForTimeout(300);
  const o = await page.evaluate((p) => {
    const card = Array.from(document.querySelectorAll('.hs-pointer.is-offer')).find((e) => e.getClientRects().length && e.textContent.includes(p));
    /* the offer's words and its price line at a longer language's length (v0.3.22 and the 12-21 voice cut the English short): the words
       stand at 210 characters (twice the longest pt-BR/pl-PL offer line), the price doubled: the price wraps, the words scroll */
    for (const q of ['.hs-coach-text', '.hs-coach-price']) {
      const e = card.querySelector(q), w = e && document.createTreeWalker(e, NodeFilter.SHOW_TEXT).nextNode();
      if (w) w.data = q === '.hs-coach-text' ? (w.data + ' ').repeat(Math.ceil(210 / (w.data.length + 1))).slice(0, 210) : w.data + ' ' + w.data;
    }
    /* the innermost element that holds the price: its whole box shows, inside every box that clips it, at the scroll it opens with */
    const line = Array.from(card.querySelectorAll('*')).filter((e) => e.textContent.includes(p)).pop();
    const q = window.__r(line);
    let cut = '';
    for (let a = line.parentElement; a && a !== document.documentElement && !cut; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const r = a.getBoundingClientRect(), top = r.top + a.clientTop, left = r.left + a.clientLeft;
      if (q.top < top - 0.5 || q.bottom > top + a.clientHeight + 0.5 || q.left < left - 0.5 || q.right > left + a.clientWidth + 0.5) cut = (a.className || a.tagName) + ' (' + Math.round(a.clientHeight) + ' px tall)';
    }
    const answers = Array.from(card.querySelectorAll('[data-hs-act="time-offer"]')).filter((b) => !(window.__onScreen(window.__r(b)) && window.__hits(b))).map((b) => b.textContent);
    /* and nothing else of the card's lies on it: its words' box or an answer */
    const over = (r) => r.width && r.height && r.left < q.right - 0.5 && q.left < r.right - 0.5 && r.top < q.bottom - 0.5 && q.top < r.bottom - 0.5;
    const lies = Array.from(card.querySelectorAll('.hs-coach-text, [data-hs-act="time-offer"]')).filter((e) => !e.contains(line) && over(e.getBoundingClientRect())).map((e) => e.className || e.tagName);
    return { cut, on: window.__onScreen(q), answers, lies };
  }, price);
  if (!o.on) fails.push('PH-50 [' + tag + '] the block\'s price line is off the screen');
  if (o.cut) fails.push('PH-50 [' + tag + '] the block\'s price line is cut by ' + o.cut);
  if (o.answers.length) fails.push('PH-50 [' + tag + '] the card\'s answers cannot be pressed: ' + o.answers.join(', '));
  if (o.lies.length) fails.push('PH-50 [' + tag + '] the block\'s price line lies under ' + o.lies.join(', '));
}

/* ── PH-44 ── The bag in a hunt: a picked piece's why in view beside its off Equip, on the line pinned to the sheet's foot. */
/* the why a bow has beside the worn Iron Sword (src/shell/gear-gate.js huntSwapWords: hunt_weapon_type, wears 'sword') */
const HUNT_SWORD_WHY = BAG_TEXT.hunt_weapon_only.replace('{type}', 'sword');
async function huntBag(page, tag, fails) {
  if (!(await openKey(page, 'b', 'inventory'))) { fails.push('PH-44 [' + tag + '] CONTROL: B did not open the Inventory'); return; }
  await page.waitForTimeout(400);
  /* a bow for the worn Iron Sword: another weapon type, which a hunt refuses (Tyler 2026-12-06; an armor upgrade would go on) */
  if (!(await page.click('[data-hs-win="inventory"] .hw-pocket[data-item="shortbow"]', { timeout: 2500 }).then(() => true, () => false))) { fails.push('PH-44 [' + tag + '] CONTROL: no bow to pick'); return; }
  await page.waitForTimeout(400);
  const m = await page.evaluate(() => {
    const b = document.querySelector('[data-hs-win="inventory"] [data-hs-body]').getBoundingClientRect(), go = document.querySelector('.hw-pick.is-on .hw-primary');
    const why = document.querySelector('[data-hs-win="inventory"] .hw-pick-why');
    const q = why && why.getClientRects().length ? why.getBoundingClientRect() : null;
    return { off: !!go && go.disabled, words: why ? why.textContent : '', why: q && { top: Math.round(q.top), bottom: Math.round(q.bottom) },
      body: { top: Math.round(b.top), bottom: Math.round(Math.min(b.bottom, innerHeight)) } };
  });
  if (!m.off) fails.push('PH-44 [' + tag + '] CONTROL: the bow\'s Equip is not off in a hunt ' + JSON.stringify(m));
  else if (m.words !== HUNT_SWORD_WHY) fails.push('PH-44 [' + tag + '] the off Equip\'s why is not the hunt\'s ("' + HUNT_SWORD_WHY + '"): ' + JSON.stringify(m));
  else if (!m.why || m.why.top < m.body.top - 1 || m.why.bottom > m.body.bottom + 1) fails.push('PH-44 [' + tag + '] the off Equip\'s why is not in the sheet: ' + JSON.stringify(m));
}

/* ── PH-46 / 47 / 48 ── The fast-forward playtest's phone faults (2026-12-06, 750x342 and 667x375), in town. */
/* PH-46: a picked piece in town: its Equip (on the line pinned to the sheet's foot) takes the press; the bag's foot with Dispatch loot is in reach
   at the bag's end. (The foot and the picked line stuck to one edge, the foot on top: Equip's press went to Dispatch loot.) */
async function townPick(page, tag, fails) {
  if (!(await openKey(page, 'b', 'inventory'))) { fails.push('PH-46 [' + tag + '] CONTROL: B did not open the Inventory'); return; }
  await page.waitForTimeout(400);
  if (!(await page.click('[data-hs-win="inventory"] .hw-pocket[data-item="iron_helm"]', { timeout: 2500 }).then(() => true, () => false))) { fails.push('PH-46 [' + tag + '] CONTROL: no helm to pick'); return; }
  await page.waitForTimeout(400);
  const eq = await page.evaluate(() => { const b = document.querySelector('.hw-pick.is-on .hw-primary'); if (!b) return { none: true };
    const r = window.__r(b), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { on: window.__onScreen(r), hits: window.__hits(b), under: t && !(t === b || b.contains(t)) ? (t.closest('[data-hs-act]') || t).getAttribute('data-hs-act') || t.className : null, top: Math.round(r.top) }; });
  if (eq.none) fails.push('PH-46 [' + tag + '] CONTROL: the picked helm shows no Equip');
  else if (!eq.on || !eq.hits) fails.push('PH-46 [' + tag + '] the picked item\'s Equip does not take the press: ' + JSON.stringify(eq));
  await page.evaluate(() => { const b = document.querySelector('[data-hs-win="inventory"] .hs-win-body'); b.scrollTop = b.scrollHeight; });
  await page.waitForTimeout(150);
  const go = await page.evaluate(() => { const b = document.querySelector('[data-hs-win="inventory"] .hw-inv-foot [data-hs-act="dispatch"]');
    return !b || !b.getClientRects().length ? 'none' : window.__onScreen(window.__r(b)) && window.__hits(b) ? 'ok' : JSON.stringify(window.__r(b)); });
  if (go !== 'ok') fails.push('PH-46 [' + tag + '] with an item picked, Dispatch loot is not in reach at the bag\'s end: ' + go);
}
/* PH-47: the Shop's answer to a Buy ("Paid 8 gp.") lies over no Buy the list shows, wherever the list is scrolled. Each Buy is judged by the part
   of it its own scroll box shows (a row the box clips is not on show). */
const COVERED_BUYS = () => {
  const msg = document.querySelector('[data-hs-win="shop"] .hw-shop > .hw-shop-foot > .hh-intent-msg');
  if (!msg || !msg.textContent || !msg.getClientRects().length) return null;
  const m = msg.getBoundingClientRect(), out = [];
  for (const b of document.querySelectorAll('[data-hs-win="shop"] [data-hs-act="buy"]')) {
    if (!b.getClientRects().length) continue;
    let box = b.parentElement;
    while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    const r = b.getBoundingClientRect(), k = box ? box.getBoundingClientRect() : { top: 0, bottom: innerHeight };
    const top = Math.max(r.top, k.top), bottom = Math.min(r.bottom, k.bottom);
    if (bottom - top > 0.5 && top < m.bottom - 0.5 && m.top < bottom - 0.5 && r.left < m.right - 0.5 && m.left < r.right - 0.5) out.push(b.getAttribute('data-offer') + ' ' + Math.round(top) + '..' + Math.round(bottom) + ' under ' + Math.round(m.top) + '..' + Math.round(m.bottom));
  }
  return out;
};
async function shopAnswer(page, tag, fails) {
  if (!(await openKey(page, 'v', 'shop'))) { fails.push('PH-47 [' + tag + '] CONTROL: V did not open the Shop'); return; }
  await page.waitForTimeout(400);
  const buy = '[data-hs-win="shop"] [data-hs-act="buy"]:not([disabled])';
  if (!(await page.click(buy, { timeout: 2500 }).then(() => true, () => false))) { fails.push('PH-47 [' + tag + '] CONTROL: no Buy to press'); return; }
  if (!(await wait(page, () => { const m = document.querySelector('[data-hs-win="shop"] .hw-shop > .hw-shop-foot > .hh-intent-msg'); return m && m.textContent.trim(); }, null, 4000))) { fails.push('PH-47 [' + tag + '] CONTROL: the Buy got no answer on the Shop\'s line'); return; }
  /* the list from its top to its end, a step at a time, the answer standing */
  const seen = [];
  for (let i = 0; i < 80; i++) {
    const c = await page.evaluate(COVERED_BUYS);
    if (c === null) { fails.push('PH-47 [' + tag + '] CONTROL: the answer left the line while the list scrolled'); return; }
    for (const x of c) if (seen.length < 3) seen.push(x);
    const more = await page.evaluate(() => { const b = document.querySelector('[data-hs-win="shop"] [data-hs-act="buy"]');
      let box = b.parentElement; while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
      if (!box) return false; const at = box.scrollTop; box.scrollTop = at + 24; return box.scrollTop > at; });
    if (!more) break;
    await page.waitForTimeout(30);
  }
  if (seen.length) fails.push('PH-47 [' + tag + '] the Shop\'s answer lies over a Buy on show: ' + seen.join('; '));
}
/* PH-48: every tab of the Character sheet the server offers (Faction and Talents too) whole inside the sheet, a thumb tall, taking its press. */
async function characterTabs(page, tag, fails) {
  await page.click('.hs-launch[data-hs-open="character"]', { timeout: 2500 }).catch(() => null);
  if (!(await wait(page, () => document.querySelectorAll('[data-hs-win="character"] .hw-cs > .hw-tabs .hw-tab:not([hidden])').length, null, 4000))) { fails.push('PH-48 [' + tag + '] CONTROL: the Character sheet did not open'); return; }
  await page.waitForTimeout(300);
  const f = await page.evaluate(() => { const w = window.__r('[data-hs-win="character"]'); const tap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tap'));
    return Array.from(document.querySelectorAll('[data-hs-win="character"] .hw-cs > .hw-tabs .hw-tab')).filter((e) => e.getClientRects().length).map((e) => {
      const r = window.__r(e); return { t: e.textContent, whole: r.left >= w.left - 0.5 && r.right <= w.right + 0.5 && window.__onScreen(r), hits: window.__hits(e), h: Math.round(r.height), tap }; }); });
  if (f.length !== 6) fails.push('PH-48 [' + tag + '] CONTROL: ' + f.length + ' tabs (want all six: ' + f.map((x) => x.t).join(', ') + ')');
  const bad = f.filter((x) => !x.whole || !x.hits || !(x.h >= x.tap - 0.5));
  if (bad.length) fails.push('PH-48 [' + tag + '] Character tabs cut, covered or under --tap tall: ' + JSON.stringify(bad));
}

/* ── PH-45 ── A new hero's bar in town: its own drink waits quietly behind the store's, and the food socket's price has no sign before it. */
async function townBarWords(page, tag, fails) {
  const m = await page.evaluate(() => {
    const s = document.querySelector('.hb-slot[data-item="consume:turnip_juice"]');
    return { slot: s ? { off: s.classList.contains('is-off'), label: s.getAttribute('aria-label') } : null, food: (document.querySelector('.is-food .hb-socket-k') || {}).textContent };
  });
  if (!m.slot) fails.push('PH-45 [' + tag + '] CONTROL: no Turnip Juice slot on the bar');
  else if (m.slot.off || /Out of/.test(m.slot.label) || !/You have no Turnip Juice in your bag/.test(m.slot.label)) fails.push('PH-45 [' + tag + '] a new hero\'s own juice reads as an alarm in town: ' + JSON.stringify(m.slot));
  if (!/^\d[\d,]* gp each$/.test(m.food || '')) fails.push('PH-45 [' + tag + '] out of own food the socket reads ' + JSON.stringify(m.food));
}

/* ── PH-42 ── The Work sheet's first press stands in the sheet unscrolled: a job's Start with work left, the block's Buy with the day spent. */
const workCase = (spent) => (env) => {
  for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete env[k];
  env.state = Object.assign({}, env.state, { active_kind: 'idle', active_id: null, gold: 50000 });
  env.inventory = Object.assign({}, env.inventory, { shrimp: 30 });
  env.work_day = { cap_ms: 36000000, today_ms: spent ? 36000000 : 0, left_ms: spent ? 0 : 36000000, premium: false };
  env.time_blocks = { work: { kind: 'work', available: true, why: null, block_ms: 7200000, price: 13894, n: 1, bought: 0, per_day: 4, cap_ms: 36000000, used_ms: 0, left_ms: 36000000, room_ms: 7200000, auto: { up_to: 0, max_price: null, bought: 0 } } };
  env.trade_jobs = tradeJobsFixture(env.now, { cooking: 3 });
  /* a first job done: its result stands beside the work left (QA phone pass 2026-12-11: each cut, the hours lost) */
  env.trade_jobs.last = { id: '22222222-2222-4222-8222-222222222222', recipe: 'meal_b0', name: 'Cook Shrimp', face: 'cooked_shrimp', settled_at: env.now, result: { end: 'done', attempts: 2044, plain: 2044, fine: 0, master: 0, xp: 20440 } };
};
async function workFirstPress(page, tag, spent, fails) {
  await pressBar(page, 'skills-trade', { tap: true }).catch(() => null);
  const W = '[data-hs-win="skills-trade"]';
  if (!(await wait(page, (w) => document.querySelector(w + ' .hw-job [data-hs-act="work-go"]') && !document.querySelector(w + ' .hw-work-blocks[hidden]'), W, 6000))) { fails.push('PH-42 [' + tag + '] CONTROL: no job row or no block in the Work sheet'); return; }
  await page.waitForTimeout(300);
  const m = await page.evaluate((w) => {
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
    const list = document.querySelector(w + ' .hw-trade-list');
    /* the Jobs list's lines whole in its own view, the window's and the screen's, unscrolled (QA phone pass 2026-12-11: 20 px of list) */
    const rows = document.querySelector(w + ' .hw-jobs-rows'), rr = rows ? rows.getBoundingClientRect() : null;
    const foot = rr ? Math.min(rr.top + rows.clientTop + rows.clientHeight, document.querySelector(w).getBoundingClientRect().bottom, innerHeight) : 0;
    const lines = rows ? Array.from(rows.querySelectorAll('.hw-jobs-line')).filter((l) => { const q = l.getBoundingClientRect(); return q.height > 0 && q.top >= rr.top - 0.5 && q.bottom <= foot + 0.5; }).length : 0;
    return { H: innerHeight, scroll: list.scrollTop, list: box(list), start: box(document.querySelector(w + ' .hw-jobs-detail .hw-job .hw-work-go')),
      buy: box(document.querySelector(w + ' [data-hs-act="wblock-ask"]')), day: document.querySelector(w + ' .hw-work-day').textContent, dayWhole: ((d) => d.scrollWidth <= d.clientWidth + 1)(document.querySelector(w + ' .hw-work-day')), last: document.querySelector(w + ' .hw-jobs-last').textContent,
      win: box(document.querySelector(w)), coach: box(document.querySelector(w + ' .hs-win-coach')), msg: box(document.querySelector(w + ' .hh-intent-msg')), body: box(document.querySelector(w + ' .hs-win-body')),
      rows: box(rows), rowsScroll: rows ? rows.scrollTop : null, lines, line: box(rows && rows.querySelector('.hw-jobs-line')) };
  }, W);
  const whole = (b) => !!b && b.top >= m.list.top - 0.5 && b.bottom <= Math.min(m.H, m.list.bottom) + 0.5;
  if (m.scroll) fails.push('PH-42 [' + tag + '] CONTROL: the sheet opened scrolled ' + m.scroll + ' px');
  if (!/Last job/.test(m.last)) fails.push('PH-42 [' + tag + '] CONTROL: no last job beside the work day: ' + JSON.stringify(m.last));
  if (!spent && !m.dayWhole) fails.push('PH-42 [' + tag + '] the work day is cut beside the last job: ' + JSON.stringify([m.day, m.last]));
  if (!spent && !whole(m.start)) fails.push('PH-42 [' + tag + '] with work left the first job\'s Start is not in the sheet unscrolled: ' + JSON.stringify(m));
  if (!spent && (m.rowsScroll !== 0 || m.lines < 1)) fails.push('PH-42 [' + tag + '] with work left the Jobs list shows no whole job under the card unscrolled: ' + JSON.stringify(m));
  if (!spent) await workCatsReach(page, tag, fails);
  if (spent && (!whole(m.buy) || !m.start || m.buy.bottom > m.start.top)) fails.push('PH-42 [' + tag + '] with the day spent the block\'s Buy is not in the sheet above the jobs: ' + JSON.stringify(m));
}
/* ...and every category is in reach (QA phone pass 2026-12-11 at 667x375: "Crafting" cut and "Runes" past the strip's edge, no cue): each one
   whole in the strip, or the strip's more press up at its end (40 px, pressable), and pressed until it goes, the last category whole and pressable, a back press up at its start */
async function workCatsReach(page, tag, fails) {
  const W = '[data-hs-win="skills-trade"]';
  const read = () => page.evaluate((w) => {
    const strip = document.querySelector(w + ' .hw-jobs-cats'), sb = strip.getBoundingClientRect(), more = document.querySelector(w + ' .hw-jobs-cats-more:not(.is-back)');
    const mb = more && !more.hidden && !more.classList.contains('is-back') ? more.getBoundingClientRect() : null;
    const cats = Array.from(strip.querySelectorAll('.hw-jobs-cat')).map((b) => { const r = b.getBoundingClientRect(); return r.left >= sb.left - 0.5 && r.right <= (mb ? mb.left : sb.right) + 0.5; });
    const back = document.querySelector(w + ' .hw-jobs-cats-more.is-back');
    return { cats, back: !!back && !back.hidden && window.__hits(back) && back.getBoundingClientRect().height >= 40, more: mb && { w: Math.round(mb.width), h: Math.round(mb.height), hits: window.__hits(more) }, lastHits: window.__hits(strip.querySelector('.hw-jobs-cat:last-of-type')) };
  }, W);
  let m = await read();
  if (m.cats.every(Boolean)) { if (m.more) fails.push('PH-42 [' + tag + '] the strip\'s more press stands with every category in view: ' + JSON.stringify(m)); return; }
  if (!m.more || m.more.h < 40 || m.more.w < 40 || !m.more.hits) { fails.push('PH-42 [' + tag + '] categories past the strip\'s edge and no more press to reach them: ' + JSON.stringify(m)); return; }
  for (let i = 0; i < 4 && m.more; i++) { await page.tap(W + ' .hw-jobs-cats-more').catch(() => null); await page.waitForTimeout(500); m = await read(); }
  if (!m.back) fails.push('PH-42 [' + tag + '] the strip scrolled to its end shows no back press to its first categories: ' + JSON.stringify(m));
  if (m.more || !m.cats[m.cats.length - 1] || !m.lastHits) fails.push('PH-42 [' + tag + '] the more press never brought the last category whole into reach: ' + JSON.stringify(m));
}
/* ...and OUT HUNTING (QA phone pass 2026-12-11: at 922x423 the list kept a 17 px sliver under the card, at 812x375 none): nothing starts, so the
   list has the sheet's room, whole jobs in view, and the why says it. Six Cooking jobs, more than the room holds, so the count is the room's
   (one job filled any room: the sheet is full height in a hunt, set v0.3.9). The floor is the room's whole jobs (HUNT_JOBS_FLOOR, by size);
   the card or the day line back over the list each cost one there (PH-42's two out-hunting mutants). */
const HUNT_JOBS = [['drink_b0', 'Press Turnip Juice', 'drink', 0, 'turnip_juice', 1, { turnip: 146 }], ['meal_b1', 'Cook Trout', 'meal', 1, 'cooked_trout', 11, { trout: 83 }],
  ['drink_b1', 'Press Carrot Juice', 'drink', 1, 'carrot_juice', 11, { carrot: 83 }], ['meal_b2', 'Cook Pikeperch', 'meal', 2, 'cooked_pikeperch', 21, { pikeperch: 73 }],
  ['drink_b2', 'Press Tomato Juice', 'drink', 2, 'tomato_juice', 21, { tomato: 47 }]];
/* whole 45 px job lines the list shows out hunting, by size: 4 at 922x423 and 3 at 812x375 (36 and 33 px to spare); the card over the list
   left 3 and 2, the day line over the why 3 and 2 */
const HUNT_JOBS_FLOOR = Object.freeze({ '922x423': 4, '812x375': 3 });
const workHunting = (env) => {
  const kept = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'].map((k) => [k, env[k]]), kind = env.state && env.state.active_kind;
  workCase(false)(env);
  const tj = env.trade_jobs, quote = tj.recipes[0].quote;
  tj.trades.cooking = { xp: 0, level: 21 };
  for (const [id, name, k, band, face, rLevel, inputs] of HUNT_JOBS) tj.recipes.push({ id, name, trade: 'cooking', kind: k, band, face, r_level: rLevel, inputs, quote });
  for (const [k, v] of kept) if (v !== undefined) env[k] = v;
  env.state = Object.assign({}, env.state, { active_kind: kind });
};
async function workOutHunting(page, tag, floor, fails) {
  await pressBar(page, 'skills-trade', { tap: true }).catch(() => null);
  const W = '[data-hs-win="skills-trade"]';
  if (!(await wait(page, (w) => document.querySelector(w + ' .hw-jobs-line'), W, 6000))) { fails.push('PH-42 [' + tag + '] CONTROL: no job in the Work sheet out hunting'); return; }
  await page.waitForTimeout(400);
  const m = await page.evaluate((w) => {
    const rows = document.querySelector(w + ' .hw-jobs-rows'), rr = rows.getBoundingClientRect(), win = document.querySelector(w).getBoundingClientRect();
    const foot = Math.min(rr.top + rows.clientTop + rows.clientHeight, win.bottom, innerHeight);
    const lines = Array.from(rows.querySelectorAll('.hw-jobs-line')).filter((l) => { const q = l.getBoundingClientRect(); return q.height > 0 && q.top >= rr.top - 0.5 && q.bottom <= foot + 0.5; }).length;
    const why = document.querySelector(w + ' .hw-jobs-why');
    return { jobs: rows.querySelectorAll('.hw-jobs-line').length, lines, why: why.textContent, whyUp: why.getClientRects().length > 0 && why.getBoundingClientRect().bottom <= win.bottom, out: document.querySelector(w + ' .hw-jobs').classList.contains('is-out') };
  }, W);
  if (!/hunt/i.test(m.why)) fails.push('PH-42 [' + tag + '] CONTROL: the hero is not out hunting for the sheet: ' + JSON.stringify(m));
  if (m.jobs <= floor) fails.push('PH-42 [' + tag + '] CONTROL: the list has ' + m.jobs + ' jobs, not more than the ' + floor + ' its room holds: ' + JSON.stringify(m));
  if (m.lines < floor || !m.whyUp) fails.push('PH-42 [' + tag + '] out hunting the Work sheet shows under ' + floor + ' whole jobs, or not why none starts: ' + JSON.stringify(m));
}
/* ...and a press on a Start that is off (a job runs) puts its why on the window's line, never an older "Job started" (QA pass 14) */
const workRunning = (env) => {
  workCase(false)(env);
  env.trade_jobs.job = { id: '11111111-1111-4111-8111-111111111111', recipe: 'meal_b0', name: 'Cook Shrimp', face: 'cooked_shrimp', trade: 'cooking', band: 0, count: 10, fee: 0,
    started_at: env.now, ends_at: new Date(Date.parse(env.now) + 4 * 3600000).toISOString(), attempt_ms: 1440000, due: false };
};
async function workOffPress(page, tag, fails) {
  await pressBar(page, 'skills-trade', { tap: true }).catch(() => null);
  const GO = '[data-hs-win="skills-trade"] .hw-jobs-detail .hw-job .hw-work-go';
  if (!(await wait(page, (q) => { const b = document.querySelector(q); return !!b && b.disabled; }, GO, 6000))) { fails.push('PH-42 [' + tag + '] CONTROL: no Start off while a job runs'); return; }
  await page.tap(GO, { force: true }).catch(() => null);
  await page.waitForTimeout(400);
  const r = await page.evaluate((q) => ({ why: document.querySelector(q).getAttribute('data-off-why'), line: document.querySelector('[data-hs-win="skills-trade"] .hh-intent-msg').textContent }), GO);
  if (!r.why || r.line !== r.why || /Makes/.test(r.why)) fails.push('PH-42 [' + tag + '] a press on an off Start does not put its why on the line: ' + JSON.stringify(r));
}

/* ── PH-43 ── Every placeholder a page shows fits its box whole (QA pass 14: "3 to 20 letters or num" at 844x390, "Message everyo" at 1024x768),
   measured in the box's own font; a placeholder the page hides (the phone bag's, beside its kinds) is none.
   The room is the border box less its borders and padding: Chrome 158 (Chromium build 1243) reports a text field's clientWidth without its padding, so
   clientWidth less the padding took the padding twice (the Clan tag and Chat read cut on a phone with room to spare). */
const PLACEHOLDERS_CUT = () => {
  const c = document.createElement('canvas').getContext('2d');
  return Array.from(document.querySelectorAll('input[placeholder]')).filter((e) => e.getClientRects().length && e.offsetWidth && e.placeholder
    && getComputedStyle(e, '::placeholder').opacity !== '0').map((e) => {
    const s = getComputedStyle(e), p = getComputedStyle(e, '::placeholder');
    c.font = p.fontStyle + ' ' + p.fontWeight + ' ' + p.fontSize + ' ' + p.fontFamily;
    const words = p.textTransform === 'uppercase' ? e.placeholder.toUpperCase() : e.placeholder;
    return { box: e.className, words: e.placeholder, room: Math.floor(e.offsetWidth - ['borderLeftWidth', 'borderRightWidth', 'paddingLeft', 'paddingRight'].reduce((n, k) => n + parseFloat(s[k]), 0)), need: Math.ceil(c.measureText(words).width) };
  }).filter((x) => x.need > x.room);
};
async function placeholdersFit(page, tag, where, fails) {
  const cut = await page.evaluate(PLACEHOLDERS_CUT);
  if (cut.length) fails.push('PH-43 [' + tag + '] ' + where + ': a placeholder is cut ' + JSON.stringify(cut));
}
async function placeholdersInTown(page, tag, fails) {
  for (const id of ['chat', 'clan', 'friends', 'settings', 'storage', 'wiki', 'inventory']) {
    await page.evaluate(() => { for (const b of document.querySelectorAll('.hs-close')) b.click(); });
    await page.waitForTimeout(150);
    await pressBar(page, id, { tap: true }).catch(() => null);
    if (!((await waitWin(page, id, 4000)) || await page.$('[data-hs-win="' + id + '"] input'))) { fails.push('PH-43 [' + tag + '] CONTROL: ' + id + ' did not open'); continue; }
    await page.waitForTimeout(250);
    await placeholdersFit(page, tag, id, fails);
  }
}

/* ── PH-17 ── The door: no keyboard thrown up on a phone, links a thumb can hit, and the desktop keeps its focus. */
async function doorRule(browser, base, vp, phone, fails) {
  const tag = tagOf(vp);
  const ctx = await browser.newContext({ viewport: vp });
  try {
    const page = await ctx.newPage();
    await stub(page, scripted(ALPHA), false);
    await page.goto(base + '/play.html', { waitUntil: 'domcontentloaded', timeout: NAV_MS });
    await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
    await page.waitForTimeout(200);
    const d = await page.evaluate(() => ({ focus: document.activeElement && document.activeElement.tagName, links: Array.from(document.querySelectorAll('.auth-link')).map((a) => a.getBoundingClientRect().height),
      over: document.scrollingElement.scrollHeight - innerHeight }));
    if (phone && d.focus === 'INPUT') fails.push('PH-17 [' + tag + '] the email box takes the focus: a phone throws its keyboard up');
    if (!phone && d.focus !== 'INPUT') fails.push('PH-17 [' + tag + '] a desktop lost the first field\'s focus (' + d.focus + ')');
    if (phone && (!d.links.length || Math.min(...d.links) < 44)) fails.push('PH-17 [' + tag + '] the links are ' + d.links.join(', ') + ' px tall (want >= 44)');
    if (phone && d.over > 0) fails.push('PH-17 [' + tag + '] the sign-in runs ' + d.over + ' px past the screen');
  } finally { await ctx.close(); }
}

async function rules(overrides, shots, { stopAtFirst = false, blocks = null } = {}) {
  /* `blocks`: a mutant runs only the pages its rule reads (BLOCKS_OF), so --mutate costs seconds a mutant, not the suite. */
  const run = (b) => !blocks || blocks.includes(b);
  const fails = [];
  if (stopAtFirst) stopAtFirstRed(fails);   // tests/_mutant-verdict.mjs
  const { server, port } = await serve(Object.assign({}, WORLD_HOOK, overrides));
  const base = 'http://127.0.0.1:' + port;
  const browser = await leaseBrowser(chromium);
  const opened = [];
  const open = async (vp, fixture, prep, o = {}) => {
    const ctx = await browser.newContext(o.touch ? { viewport: vp, hasTouch: true, isMobile: true } : { viewport: vp });
    opened.push(ctx);
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    /* A HUNT PAGE HERE IS A PLAYER WATCHING: the stamp a page writes on the hunt it shows, a minute old. With none, a hunt past 10 min reads as a return (away-recap.js
       backWithNoStamp), and every card folds to its tab, so PH-6, 10, 15 and 27 would see no open card. `o.back`: the return itself. */
    /* A PARTY'S PANEL STANDS OPEN HERE AS A PLAYER LEFT IT (it starts folded since 2026-12-18, PH-29): every rule about the open panel reads it so. `o.unpressed`: the default. */
    const s = scripted(fixture, (env) => { if (prep) prep(env);
      if (!o.unpressed && (o.crew || 2) > 1 && env.hunt && !(env.client_state && env.client_state.hudLayout)) env.client_state = Object.assign({}, env.client_state, { hudLayout: { phone: { party: { folded: false } } } });
      if (!o.back && env.hunt && !env.hunt.ended && !(env.client_state && env.client_state.awaySeen)) env.client_state = Object.assign({}, env.client_state, { awaySeen: { s: env.hunt.session_id, at: Date.parse(env.now) - 60000, xp: env.state.level_xp } }); });
    await stub(page, s, !!shots || o.fonts === true);   // `o.fonts`: the web font itself, where the words' own width is the rule
    if (o.route) await o.route(page);
    const up = await play(page, base, fixture === ALPHA, o.crew);
    await wait(page, () => !document.querySelector('.is-opening'), null, 6000);   // the World's first frame: until then the page is still opening (src/app/opening.js)
    await page.evaluate(RECT);
    await page.waitForTimeout(o.settle || 400);
    return { ctx, page, s, up, errors };
  };
  const shot = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, name + '.png') }); };
  const done = async (o, tag) => { if (o.errors.length) fails.push('PH [' + tag + '] console errors: ' + o.errors.slice(0, 2).join(' | ')); await o.ctx.close(); };
  try {
    for (const vp of run('configure') ? PHONES : []) { // PH-1
      const tag = tagOf(vp);
      const o = await open(vp, HUNT);
      if (!o.up) { fails.push('PH-1 [' + tag + '] the hunt did not mount'); await o.ctx.close(); continue; }
      await configureFits(o.page, tag, fails);
      await shot(o.page, 'configure-items-scrolled-' + tag);
      await o.page.click('.ca-tab[data-tab="spells"]').catch(() => null);
      await o.page.waitForTimeout(250);
      await shot(o.page, 'configure-spells-' + tag);
      await done(o, tag);
    }
    if (run('configure')) { // PH-1 in town at 922x423 (the audit's view)
      const vp = { width: 922, height: 423 }, tag = tagOf(vp);
      const o = await open(vp, ALPHA);
      if (!o.up) fails.push('PH-1 [' + tag + '] the town did not mount');
      else { await configureTownFits(o.page, tag, fails); await shot(o.page, 'configure-town-' + tag); }
      await done(o, tag + ' in town');
    }
    if (run('configure')) { // PH-1 on a desktop: the fixture's Shield hero, then a Dual Axes hero at the server's Melee one under Gash's level and at it
      const desk = { width: 1440, height: 900 }, tag = tagOf(desk);
      const o = await open(desk, HUNT);
      if (!o.up) fails.push('PH-1 [' + tag + '] the hunt did not mount');
      else { await configureDesk(o.page, tag, fails, HUNT.hunt_settings.discipline); await shot(o.page, 'configure-spells-' + tag); }
      await done(o, tag);
      const lvl = ABILITIES.gash.unlock;
      for (const [lv, need] of [[lvl - 1, 'Melee ' + lvl], [lvl, '']]) {
        const axes = await open(desk, HUNT, (env) => { env.hunt_settings.discipline = 'dual_axe'; env.hunt_settings.role = 'melee_dps'; env.skills = Object.assign({}, env.skills, { melee: { xp: 0, level: lv } }); });
        const at = tag + ' Melee ' + lv;
        if (!axes.up) { fails.push('PH-1 [' + at + '] the hunt did not mount'); await axes.ctx.close(); continue; }
        const rows = await configureDesk(axes.page, at, fails, 'dual_axe');
        const cut = (rows || []).find((r) => r.id === 'gash');
        if (!cut || cut.locked !== !!need || cut.need !== need) fails.push('PH-1 [' + at + '] a Dual Axes hero at the server\'s Melee ' + lv + ' sees Gash ' + JSON.stringify(cut) + ' (want ' + (need ? 'locked, needing "' + need + '"' : 'open') + ')');
        await done(axes, at);
      }
    }
    for (const vp of run('hunt') ? [{ width: 844, height: 390 }, { width: 667, height: 375 }, { width: 1440, height: 900 }] : []) { // PH-2
      const tag = tagOf(vp);
      const phone = vp.width < 1024;
      const o = await open(vp, HUNT);
      if (!o.up) { fails.push('PH-2 [' + tag + '] the hunt did not mount'); await o.ctx.close(); continue; }
      await analyzerToggles(o.page, base, tag, fails, phone);
      if (phone) await shot(o.page, 'hunt-analyzer-open-' + tag);
      await done(o, tag);
      if (!phone) continue;
      /* A pending leave: "Leaving in Ns" to the server's leave_at (90 s off on the hunt's server clock,
         hunt_server_now_ms: the fixture's `now` is a year from it), the button off. The party of two is the server's own, with its
         presses: 243 px, which the bar pushes off these screens uncapped (the fixture's bare two seats are 205 since QA pass 10). */
      const leaving = await open(vp, HUNT, (env) => {
        const seat = env.party.members[0].seat;
        Object.assign(env.party, { id: '11111111-0000-4000-8000-00000000000b', max: 4, self_seat: seat, leader_seat: seat });
        env.hunt.session = Object.assign({}, env.hunt.session, { id: env.hunt.session_id, leave_at: new Date(env.hunt_server_now_ms + 90000).toISOString(), phase: 'leaving' });
      });
      if (!leaving.up) { fails.push('PH-2 [' + tag + '] the leaving hunt did not mount'); await leaving.ctx.close(); continue; }
      const l = await leaving.page.evaluate(() => ({ line: (document.querySelector('.ht-leaving') || {}).textContent, bar: window.__r('.ht-bar'), party: window.__r('.hp-party'), hub: window.__r('.hb-bar'),
        acts: Array.from(document.querySelectorAll('.hp-acts button')).filter((b) => b.getClientRects().length).length,
        rows: (() => { const tops = Array.from(document.querySelectorAll('.ht-bar > *')).filter((e) => e.getClientRects().length && getComputedStyle(e).display !== 'none' && (e.textContent || '').trim())
          .map((e) => { const b = e.getBoundingClientRect(); return Math.round(b.top + b.height / 2); }); return new Set(tops.map((t) => Math.round(t / 12))).size; })(),
        /* every shown word of the bar inside the bar, and the bar on screen */
        spill: Array.from(document.querySelectorAll('.ht-bar > *')).filter((e) => e.getClientRects().length && getComputedStyle(e).display !== 'none' && (e.textContent || '').trim())
          .map((e) => e.getBoundingClientRect()).filter((b) => b.right > Math.min(innerWidth, document.querySelector('.ht-bar').getBoundingClientRect().right) + 1).length,
        /* the countdown stands where Leave hunt was: the button (off until the hunt ends) takes no room beside it */
        leaveShown: (() => { const b = document.querySelector('.ht-bar [data-hs-act="leave"]'); return !!b && b.getClientRects().length > 0; })() }));
      if (!/^Leaving in \d+s$/.test(String(l.line))) fails.push('PH-2 [' + tag + '] CONTROL: the pending leave shows "' + l.line + '"');
      else if (!l.acts) fails.push('PH-2 [' + tag + '] CONTROL: the party of two shows no Leave party');
      else if (!(l.party && l.hub && l.party.top >= 0 && l.party.bottom <= l.hub.top)) fails.push('PH-2 [' + tag + '] the Party panel of two does not end on screen above the action bar: ' + JSON.stringify([l.party, l.hub]));
      else if (window_cross(l.bar, l.party)) fails.push('PH-2 [' + tag + '] the leaving hunt bar runs ' + Math.round(l.party.right - l.bar.left) + ' px over the Party panel');
      else if (l.rows > 1) fails.push('PH-2 [' + tag + '] the leaving hunt bar wraps to ' + l.rows + ' lines');
      else if (l.spill) fails.push('PH-2 [' + tag + '] ' + l.spill + ' part(s) of the leaving hunt bar run past its edge or the screen\'s');
      else if (l.leaveShown) fails.push('PH-2 [' + tag + '] the switched-off Leave hunt still takes room beside "' + l.line + '"');
      await shot(leaving.page, 'hunt-leaving-' + tag);
      /* PH-5: the hunt bar's buttons and the analyzer's tabs are thumb-sized. */
      if (vp.width === 844) {
        await tallEnough(leaving.page, '.ht-bar button:not([hidden])', 40, 'the hunt bar\'s buttons', tag, fails);
        await leaving.page.click('.ht-bar [data-hs-act="details"]', { timeout: 2500 }).catch(() => null);
        await leaving.page.waitForTimeout(300);
        await tallEnough(leaving.page, '.ha-analyzer .ha-tab', 40, 'the analyzer\'s tabs', tag, fails);
      }
      await done(leaving, tag);
    }
    /* 667x320: the 667 phone with a browser's bar over the page. Since the place's row went into the top bar (v0.2.141, run 44494376765) the
       hunt bar's foot over the town is 103 px, as in a hunt, and 667x375 leaves the analyzer 156 px over the action bar, above its 120 px floor:
       only a shorter screen still needs the floor to yield (hud-room.js, shell.js). Since the critic audit 2026-12-11 the analyzer is an overBar row
       (hud-widgets.js): it runs to the World's foot and the action bar steps beside it, so 667x320 gives it 194 px and its floor never binds.
       667x230 (a landscape phone with its keyboard up) still gives it 104 px, under its 120 px floor: there the floor yields, and the CONTROL
       (the room hud-room.js gives, under ANALYZER_FLOOR) proves the size still bites (lane/drop-notice-v039: 667x320 had stopped biting). */
    for (const vp of run('hunt') ? [{ width: 667, height: 375 }, { width: 922, height: 423 }, { width: 667, height: 320 }, { width: 667, height: 230 }] : []) { // PH-2 over the town (a training session)
      const tag = tagOf(vp) + ' training';
      const o = await open(vp, HUNT, atTheYard);
      if (!o.up) { fails.push('PH-2 [' + tag + '] the training session did not mount'); await o.ctx.close(); continue; }
      await analyzerOverTown(o.page, tag, fails, vp.height === 230);
      await shot(o.page, 'training-analyzer-open-' + tagOf(vp));
      await done(o, tag);
    }
    if (run('portrait')) await portrait(browser, base, fails, shots); // PH-3
    for (const vp of run('town') ? [{ width: 844, height: 390 }] : []) { // PH-4, PH-5 in town
      const tag = tagOf(vp);
      const o = await open(vp, ALPHA, longBag);
      if (!o.up) { fails.push('PH-4 [' + tag + '] the town did not mount'); await o.ctx.close(); continue; }
      await settingsTouch(o.page, tag, fails);
      await shot(o.page, 'settings-interface-' + tag);
      await bagByTouch(o.page, tag, fails);
      await shot(o.page, 'inventory-equip-' + tag);
      await done(o, tag);
    }
    /* PH-6: the card under the hunt bar in a hunt, and under the icon row in town (no hunt: the hunt bar is gone). */
    const inTown = (env) => { longCoach(env); env.hunt = null; env.state = Object.assign({}, env.state, { active_kind: null, active_id: null }); };
    for (const vp of run('coach') ? [...PHONES, { width: 1440, height: 900 }] : []) {
      const tag = tagOf(vp);
      for (const [where, fixture, prep] of [['hunt', HUNT, longCoach], ['town', ALPHA, inTown]]) {
        const o = await open(vp, fixture, prep, { route: LONG_WORDS });
        if (!o.up) { fails.push('PH-6 [' + tag + '] the ' + where + ' did not mount'); await o.ctx.close(); continue; }
        await cropsSeen(o.page);
        await shot(o.page, 'coach-long-' + where + '-' + tag);
        await coachFits(o.page, tag + ' ' + where, fails, vp.width < 1024);
        await done(o, tag);
      }
      /* A RETURN NEVER LOSES THE CARD (v0.2.90): it folds to a tab a press can reach, and the press opens it. */
      const back = await open(vp, HUNT, longCoach, { back: true });
      if (!back.up) { fails.push('PH-6 [' + tag + ' return] the hunt did not mount'); await back.ctx.close(); continue; }
      await cropsSeen(back.page);
      const tab = await back.page.evaluate(() => { const t = document.querySelector('.hs-widget .hs-pointer.is-min .hs-coach-tab'); return !!t && window.__onScreen(window.__r(t)) && window.__hits(t); });
      if (!tab) fails.push('PH-6 [' + tag + ' return] the folded card has no tab a press can reach');
      else {
        await back.page.click('.hs-widget .hs-pointer.is-min .hs-coach-tab', { timeout: 2500 }).catch(() => null);
        if (!(await wait(back.page, () => document.querySelector('.hs-widget .hs-pointer:not(.is-min) .hs-coach-text'), null, 3000))) fails.push('PH-6 [' + tag + ' return] a press on the tab opens nothing');
      }
      await done(back, tag);
    }
    /* PH-6: a fresh hero's first card, over the town and inside the bag's sheet: it ends above the bar, and its Got it is on
       screen and can be pressed (played at 667x375, 2026-10-31: it ran off the foot, and the hero could not get past it). */
    for (const vp of run('coach') ? PHONES : []) {
      const tag = tagOf(vp);
      const o = await open(vp, ALPHA, (env) => { env.hunt = null; env.state = Object.assign({}, env.state, { level_xp: 0, active_kind: null, active_id: null });
        env.equipment = Object.assign({}, env.equipment, { weapon: 'practice_sword' }); env.client_state = Object.assign({}, env.client_state, { coach: { read: [] } });
        env.tally = { per_day: 3, held_max: 3, paid_today: 0, held: [], recent: [] }; });
      if (!o.up) { fails.push('PH-6 [' + tag + ' first card] the town did not mount'); await o.ctx.close(); continue; }
      const town = await o.page.evaluate(() => { const p = document.querySelector('.hs-launchers > .hs-pointer:not(.is-min)'); return p && { id: p.getAttribute('data-tutorial'), foot: window.__r(p).bottom, bar: window.__r('.hb-bar').top }; });
      if (!town || town.id !== 'to_the_cellar') fails.push('PH-6 [' + tag + ' first card] CONTROL: the first card is ' + JSON.stringify(town));
      else if (town.foot > town.bar + 0.5) fails.push('PH-6 [' + tag + ' first card] it runs ' + Math.round(town.foot - town.bar) + ' px over the action bar');
      /* the first card starts the Mill Cellar since 2026-12-26 (a party of four fights first): inside Hunts it keeps its press */
      await pressBar(o.page, 'hunts');
      await wait(o.page, () => document.querySelector('.hs-win-coach .hs-coach-got'), null, 3000);
      await shot(o.page, 'coach-first-in-bag-' + tag);
      const got = await o.page.evaluate(() => { const b = document.querySelector('.hs-win-coach .hs-coach-got'); return b && window.__onScreen(window.__r(b)) && window.__hits(b); });
      if (!got) fails.push('PH-6 [' + tag + ' first card] inside Hunts its press is off screen or covered');
      await done(o, tag);
    }
    for (const vp of run('fight') ? [{ width: 922, height: 423 }, { width: 844, height: 390 }, { width: 1440, height: 900 }, { width: 1280, height: 720 }] : []) { // PH-10
      const tag = tagOf(vp);
      const o = await open(vp, HUNT, (env) => { env.state = Object.assign({}, env.state, { level_xp: 0 }); }, { settle: 1500 });
      if (!o.up) { fails.push('PH-10 [' + tag + '] the hunt did not mount'); await o.ctx.close(); continue; }
      await shot(o.page, 'coach-fight-' + tag);
      await coachOffFight(o.page, tag, fails, vp.width < 1024, HUNT.party.members.map((m) => m.unit));
      await done(o, tag);
    }
    for (const vp of run('bar') ? PHONES : []) { // PH-7
      const tag = tagOf(vp);
      const o = await open(vp, HUNT, (env) => { env.hunt_settings.presets[0].name = 'Preset 1'; }); // a new hero's own setup's name
      if (!o.up) { fails.push('PH-7 [' + tag + '] the hunt did not mount'); await o.ctx.close(); continue; }
      await shot(o.page, 'bar-' + tag);
      await barFits(o.page, tag, fails);
      await barPresses(o.page, tag, fails); // PH-30
      await done(o, tag);
    }
    for (const vp of run('desk') ? [{ width: 1280, height: 800 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }] : []) { // PH-8
      const tag = tagOf(vp);
      const o = await open(vp, HUNT);
      if (!o.up) { fails.push('PH-8 [' + tag + '] the hunt did not mount'); await o.ctx.close(); continue; }
      await shot(o.page, 'desk-bar-' + tag);
      await desktopBar(o.page, tag, fails);
      await done(o, tag);
    }
    if (run('stamina')) await staminaBuy(open, fails, done); // PH-9
    const townOnly = (env) => { env.hunt = null; env.state = Object.assign({}, env.state, { active_kind: null, active_id: null }); };
    for (const vp of run('strip') ? PHONES : []) { // PH-11, PH-12
      const tag = tagOf(vp);
      /* a name long enough that a tab held to 110 px cuts it (the gate's "Bre…") */
      const o = await open(vp, ALPHA, (env) => { townOnly(env); env.name = 'Wilhelmina'; });
      if (!o.up) { fails.push('PH-11 [' + tag + '] the town did not mount'); await o.ctx.close(); continue; }
      await shot(o.page, 'strip-' + tag);
      await stripReach(o.page, tag, fails);
      /* ...and with Polish's longer word: it takes its room from the tabs, and the first hero's glyph is never under it */
      await o.page.evaluate((w) => { document.querySelector('.char-tool.is-all .char-tool-short').textContent = w; }, HEROES_PLW.strip_all_short);
      await stripReach(o.page, tag + ' pl-PL', fails);
      await done(o, tag);
      /* In town the strip is short of room with the words in it, so it goes tight and .is-tight hides them too (app.css); a hunt takes the place
         off the strip and leaves them room, so there only the phone's own rule keeps them out. */
      if (vp.width > 667) {
        const hunt = await open(vp, HUNT);
        if (!hunt.up) { fails.push('PH-11 [' + tag + ' hunt] the hunt did not mount'); await hunt.ctx.close(); continue; }
        const st = await hunt.page.evaluate(() => ({ tight: document.querySelector('.char-strip').classList.contains('is-tight'),
          words: Array.from(document.querySelectorAll('.char-tool:not(.is-all)')).filter((e) => e.getClientRects().length).map((e) => e.textContent.trim()) }));
        if (st.words.length) fails.push('PH-11 [' + tag + ' hunt] more words still stand in the strip: ' + st.words.join(', '));
        else if (st.tight) fails.push('PH-11 [' + tag + ' hunt] CONTROL: the strip is tight with one hero in a hunt');
        await done(hunt, tag + ' hunt');
      }
      const two = await open(vp, ALPHA, (env) => { townOnly(env); twoHeroes(env); });
      if (!two.up) { fails.push('PH-12 [' + tag + '] the town did not mount'); await two.ctx.close(); continue; }
      await inviteByPress(two, tag, fails);
      await shot(two.page, 'all-characters-' + tag);
      await done(two, tag);
    }
    if (run('strip')) { // The desktop keeps its strip, its chips and its sheet.
      const o = await open({ width: 1440, height: 900 }, ALPHA, townOnly);
      if (o.up) {
        await o.page.click('.char-tool.is-all');
        await wait(o.page, () => document.querySelector('[data-hs-win="characters"] .hw-char'), null, 4000);
        const d = await o.page.evaluate(() => { const shown = (q) => Array.from(document.querySelectorAll(q)).filter((e) => e.getClientRects().length).length;
          return { phoneOnly: shown('.hw-phone-only') + shown('.hw-char-invite') + shown('.char-tool-short'), tools: shown('.char-tool'), chip: shown('.hs-win-head .hs-key'), left: window.__r('.hs-launchers').width }; });
        if (d.phoneOnly) fails.push('PH-11 [1440x900] the phone\'s routes show on a desktop');
        if (d.tools !== 1) fails.push('PH-11 [1440x900] the desktop strip has ' + d.tools + ' words, not its one (All characters: Character list and Sign Out are the Menu\'s)');
        if (d.chip < 1) fails.push('PH-11 [1440x900] the desktop lost a window\'s key chip');
      } else fails.push('PH-11 [1440x900] the town did not mount');
      await done(o, '1440x900');
    }
    for (const vp of run('four') ? [{ width: 844, height: 390 }, { width: 922, height: 423 }, { width: 1366, height: 768 }, { width: 1280, height: 800 }, { width: 1024, height: 768 }] : []) { // PH-36
      const tag = tagOf(vp);
      const o = await open(vp, ALPHA, (env) => { townOnly(env); twoHeroes(env); env.hero_slots = [0, 1, 2, 3]; env.stub_names = ['Aldous', 'Wenna', 'Corliss', 'Kip']; });
      if (!o.up) { fails.push('PH-36 [' + tag + '] the town did not mount'); await o.ctx.close(); continue; }
      await fourTabs(o, tag, fails, vp.width < 1000);
      await shot(o.page, 'four-heroes-' + tag);
      await done(o, tag);
    }
    /* PH-36, a party of four in a hunt; at the smallest with four 20-letter names too, "Ysoldewyn Marshfield" on screen, whose name has to
       give way even on two lines */
    for (const [vp, names, view] of run('four') ? PHONES.map((p) => [p, FOUR, 0]).concat([[PHONES[0], LONG_NAMES, 2]]) : []) {
      const tag = tagOf(vp) + ' hunt' + (names === FOUR ? '' : ' long');
      const o = await open(vp, HUNT, partyOf(names), { crew: 4 });
      if (!o.up) { fails.push('PH-36 [' + tag + '] the hunt did not mount'); await o.ctx.close(); continue; }
      await fourInHunt(o, tag, fails, names, view);
      await shot(o.page, 'four-heroes-hunt-' + tag.replace(/ /g, '-'));
      await done(o, tag);
    }
    for (const vp of run('longfour') ? [{ width: 844, height: 390 }, { width: 922, height: 423 }, { width: 1280, height: 720 }, { width: 1024, height: 768 }] : []) { // PH-36, 20-letter names
      const tag = tagOf(vp);
      const o = await open(vp, ALPHA, (env) => { townOnly(env); twoHeroes(env); env.hero_slots = [0, 1, 2, 3]; env.stub_names = LONG_NAMES; });
      if (!o.up) { fails.push('PH-36 [' + tag + '] the town did not mount'); await o.ctx.close(); continue; }
      await longNames(o, tag, fails, vp.width < 1000);
      await shot(o.page, 'four-long-names-' + tag);
      await done(o, tag);
    }
    if (run('huntsfull')) { // PH-40
      const vp = { width: 844, height: 390 };
      const o = await open(vp, ALPHA, (env) => { townOnly(env); });
      if (!o.up) fails.push('PH-40 [844x390] the town did not mount');
      else { await huntsSheetFull(o, tagOf(vp), fails); await shot(o.page, 'hunts-full-844x390'); }
      await done(o, tagOf(vp));
    }
    const newHero = (env) => { env.state = Object.assign({}, env.state, { level_xp: 0 }); };
    /* [the phone, a lone hero (its Party panel folded to its name and plus), a climb]: the 667 px hold is a lone hero's (QA's): beside an open
       panel the bar's 425 px hold three presses and the clock, and a ground's name gives way first there, a climb's floor and time never */
    for (const [vp, alone, climb] of run('barwords') ? [[{ width: 844, height: 390 }, false, false], [PHONES[0], false, false], [PHONES[0], true, false], [PHONES[0], true, true], [PHONES[0], false, true], [{ width: 844, height: 390 }, false, true]] : []) { // PH-37
      const tag = tagOf(vp) + (alone ? ' alone' : '') + (climb ? ' climb' : '');
      const o = await open(vp, HUNT, alone ? (env) => { newHero(env); aloneInHunt(env); } : newHero, { settle: 1500, crew: alone ? 1 : 2 });
      if (!o.up) { fails.push('PH-37 [' + tag + '] the hunt did not mount'); await done(o, tag); continue; }
      const folded = await o.page.evaluate(() => !!document.querySelector('.hs-widget.is-party.is-folded'));
      if (folded !== alone) fails.push('PH-37 [' + tag + '] CONTROL: the Party panel is ' + (folded ? 'folded' : 'open') + ' (want ' + (alone ? 'folded' : 'open') + ')');
      if (climb) await towerBarWords(o, tag, fails, alone || vp.width > PHONES[0].width);
      /* beside the open panel at 667 the longest early ground's name gives way, and the bar at its fullest stays off the panel */
      else if (vp.width <= PHONES[0].width && !alone) await huntBarClear(o, tag, fails);
      else await huntBarWords(o, tag, fails);
      /* (the shot is the climb's: planted again and held there while it is taken, each patch of the server's ground put back before a paint) */
      if (climb && shots) await o.page.evaluate(() => {
        const q = (x) => document.querySelector('.ht-bar ' + x);
        const plant = () => { const w = [['.ht-name', 'The Burning Tower'], ['.ht-mark', ''], ['.ht-floor', 'Floor 30, Keeper'], ['.ht-floor-left', '9:59 left']];
          for (const [k, v] of w) if (q(k).textContent !== v) q(k).textContent = v; if (q('.ht-tower').hidden) q('.ht-tower').hidden = false; };
        plant(); window.__holdBar = new MutationObserver(plant); window.__holdBar.observe(document.querySelector('.ht-bar'), { subtree: true, childList: true, characterData: true, attributes: true });
      }).then(() => o.page.waitForTimeout(400));
      await shot(o.page, (climb ? 'tower-bar-' : 'hunt-bar-words-') + tagOf(vp) + (alone ? '-alone' : ''));
      await done(o, tag);
    }
    /* PH-37 IN POLISH, the party's panel folded as it starts (tutorial reviews 2026-12-28: at 667x375 "Drużyna" lay over the ground's name and its Risk) */
    for (const vp of run('barwords') ? [PHONES[0], { width: 844, height: 390 }] : []) {
      const tag = tagOf(vp) + ' pl-PL', o = await open(vp, HUNT, newHero, { settle: 1500, unpressed: true, fonts: true, route: (page) => page.addInitScript(() => localStorage.setItem('hr.lang', 'pl-PL@2')) });
      if (!o.up) { fails.push('PH-37 [' + tag + '] the hunt did not mount'); await done(o, tag); continue; }
      let still = false, f = null;
      /* the game's own pass gives a bar whose words grew its new left: on a slow machine five still frames came before that pass, the bar read at the room its shorter words had
         (52610139792, 52624335437: left at 257, 161 here). A bar cut by a rule stays cut through every one of these. */
      for (let k = 0; k < 8 && !(f && f.mark && f.clear); k++) {
        if (k) await o.page.waitForTimeout(400);
        still = await barPlanted(o.page, { name: 'Głogowy Labirynt', mark: 'Ryzyko Zwykłe · Głębia 1 z 20', leave: 'Opuść Polowanie (Wszyscy 4)' });
        /* its ą and ł come from a font file of their own, fetched when they are first drawn: on a slow machine the words were read in the wider stand-in (52610139792) */
        await o.page.evaluate(() => document.fonts.ready.then(() => 0));
        f = await o.page.evaluate(() => { const bar = window.__r('.ht-bar'), party = window.__r('[data-hs-widget="party"]'), m = document.querySelector('.ht-bar .ht-mark'); m.textContent = 'Ryzyko Zwykłe · Głębia 1 z 20'; document.querySelector('.ht-bar .is-leave').textContent = 'Opuść Polowanie (Wszyscy 4)';
          return { left: document.querySelector('.hs-widget.is-hunt-topbar').style.left, mark: m.scrollWidth <= m.clientWidth + 1, lang: document.documentElement.lang, folded: !!document.querySelector('.hs-widget.is-party.is-folded'), bar: [Math.round(bar.left), Math.round(bar.right), Math.round(bar.height)], party: [Math.round(party.left), Math.round(party.right)],
            clear: !window.__cross(bar, party), tall: Object.fromEntries(Array.from(document.querySelectorAll('.ht-bar, .ht-bar > *, .ht-ground > *')).filter((e) => e.getClientRects().length).map((e) => [e.className, Math.round(e.getBoundingClientRect().height)])),
            acts: Array.from(document.querySelectorAll('.ht-bar button:not([hidden])')).filter((b) => b.getClientRects().length).map((b) => window.__hits(b) && b.scrollWidth <= b.clientWidth + 1) }; });
      }
      if (!still || f.lang !== 'pl-PL' || !f.folded) fails.push('PH-37 [' + tag + '] CONTROL: not a still Polish bar beside a folded panel: ' + JSON.stringify([still, f]));
      if (!f.clear || !f.mark || f.bar[2] > 64) fails.push('PH-37 [' + tag + '] the hunt bar runs under the Party panel, or its Risk and depth are cut: ' + JSON.stringify(f));
      if (f.acts.length < 3 || f.acts.some((x) => x !== true)) fails.push('PH-37 [' + tag + '] the hunt bar loses a press: ' + JSON.stringify(f));
      /* ...and each press in the language's own capitals ("Kliknij Znowu, Aby Wyjść", tutorial reviews 2026-12-28) */
      const caps = await o.page.$$eval('.ht-bar .hh-tool', (l) => l.map((e) => getComputedStyle(e).textTransform));
      if (caps.length < 3 || caps.some((x) => x !== 'none')) fails.push('PH-37 [' + tag + '] a press on the Polish bar takes English capitals: ' + caps);
      await shot(o.page, 'hunt-bar-pl-' + tagOf(vp));
      await done(o, tag);
    }
    for (const vp of run('seats') ? [{ width: 844, height: 390 }, { width: 922, height: 423 }] : []) { // PH-38
      const tag = tagOf(vp);
      const o = await open(vp, HUNT, (env) => { env.party.members.forEach((m, i) => { m.seat = i; }); for (let i = env.party.members.length; i < 4; i++) env.party.members.push(Object.assign({}, env.party.members[1], { unit: i + 1, seat: i, name: ['Brannoc', 'Fingerguns'][i - 2] })); }, { crew: 4 });
      if (!o.up) { fails.push('PH-38 [' + tag + '] the hunt did not mount'); await o.ctx.close(); continue; }
      await seatsInView(o, tag, fails);
      await shot(o.page, 'four-seats-' + tag);
      await done(o, tag);
    }
    if (run('comesback')) { // PH-39
      const vp = { width: 844, height: 390 };
      const o = await open(vp, HUNT, (env) => { newHero(env); env.party_invites = [{ id: '00000000-0000-4000-8000-000000000001', hunt: 'mill_cellar', from: 'Mira' }]; }, { settle: 1500 });
      if (!o.up) fails.push('PH-39 [844x390] the hunt did not mount');
      else await cardComesBack(o, tagOf(vp), fails);
      await done(o, tagOf(vp));
    }
    for (const vp of run('slots') ? [{ width: 667, height: 375 }] : []) { // PH-13
      const tag = tagOf(vp);
      const o = await open(vp, HUNT);
      if (!o.up) { fails.push('PH-13 [' + tag + '] the hunt did not mount'); await o.ctx.close(); continue; }
      await slotPage(o.page, tag, fails);
      await done(o, tag);
    }
    for (const vp of run('slots') ? [{ width: 667, height: 375 }, { width: 922, height: 423 }] : []) { // PH-13 chat
      const tag = tagOf(vp);
      const o = await open(vp, HUNT);
      if (!o.up) { fails.push('PH-13 [' + tag + '] the hunt did not mount'); await o.ctx.close(); continue; }
      await chatFoot(o.page, tag, fails);
      await shot(o.page, 'chat-' + tag);
      await done(o, tag);
    }
    if (run('slots')) {
      const o = await open({ width: 1440, height: 900 }, HUNT);
      if (o.up && await o.page.evaluate(() => { const b = document.querySelector('.hb-page'); return !!b && b.getClientRects().length > 0; })) fails.push('PH-13 [1440x900] the page press shows on a desktop');
      await done(o, '1440x900');
    }
    for (const vp of run('meaning') ? [{ width: 667, height: 375 }, { width: 922, height: 423 }] : []) { // PH-14
      const tag = tagOf(vp);
      const o = await open(vp, ALPHA, (env) => { townOnly(env); longBag(env); env.state = Object.assign({}, env.state, { gold: 0 }); if (env.account) env.account = Object.assign({}, env.account, { gold: 0 }); }, { touch: true });
      if (!o.up) { fails.push('PH-14 [' + tag + '] the town did not mount'); await o.ctx.close(); continue; }
      await touchMeaning(o.page, tag, fails);
      await shot(o.page, 'grey-why-' + tag);
      await done(o, tag);
      const h = await open(vp, HUNT, null, { touch: true });
      if (!h.up) { fails.push('PH-14 [' + tag + '] the hunt did not mount'); await h.ctx.close(); continue; }
      await touchHunt(h.page, h.s, tag, fails);
      await done(h, tag);
    }
    if (run('meaning')) { // PH-14: a touch screen too big for the phone query has no keys and no hover either
      const o = await open({ width: 1024, height: 768 }, ALPHA, townOnly, { touch: true });
      if (o.up) {
        await pressBar(o.page, 'shop', { tap: true }).catch(() => null);
        await waitWin(o.page, 'shop', 4000);
        const t = await o.page.evaluate(() => ({ chips: Array.from(document.querySelectorAll('.hs-win-head .hs-key')).filter((k) => k.getClientRects().length).length, heads: document.querySelectorAll('.hs-win-head').length, tip: getComputedStyle(document.querySelector('.hs-launch'), '::before').display }));
        if (!t.heads) fails.push('PH-14 [1024x768 touch] CONTROL: no window opened');
        else if (t.chips || t.tip !== 'none') fails.push('PH-14 [1024x768 touch] a touch screen shows a key chip or keeps the hover tooltip: ' + JSON.stringify(t));
      } else fails.push('PH-14 [1024x768 touch] the town did not mount');
      await done(o, '1024x768');
    }
    for (const c of run('keyless') ? [{ vp: { width: 844, height: 390 }, touch: false }, { vp: { width: 667, height: 375 }, touch: false }, { vp: { width: 1024, height: 768 }, touch: true }] : []) { // PH-41
      const tag = tagOf(c.vp) + (c.touch ? ' touch' : ' mouse');
      const o = await open(c.vp, ALPHA, townOnly, { touch: c.touch });
      if (!o.up) { fails.push('PH-41 [' + tag + '] the town did not mount'); await o.ctx.close(); continue; }
      await keylessScreen(o.page, tag, c.touch, fails);
      await shot(o.page, 'keyless-' + tag.replace(' ', '-'));
      await done(o, tag);
    }
    for (const vp of run('workfold') ? [{ width: 844, height: 390 }, { width: 667, height: 375 }] : []) for (const spent of [false, true]) { // PH-42
      const tag = tagOf(vp) + (spent ? ' spent' : '');
      const o = await open(vp, ALPHA, workCase(spent), { touch: true });
      if (!o.up) { fails.push('PH-42 [' + tag + '] the town did not mount'); await o.ctx.close(); continue; }
      await workFirstPress(o.page, tag, spent, fails);
      await shot(o.page, 'work-first-' + tag.replace(' ', '-'));
      await done(o, tag);
    }
    for (const vp of run('workfold') ? [{ width: 922, height: 423 }, { width: 812, height: 375 }] : []) { // PH-42: out hunting
      const tag = tagOf(vp) + ' hunting';
      const o = await open(vp, HUNT, workHunting, { touch: true, settle: 1500 });
      if (!o.up) { fails.push('PH-42 [' + tag + '] the hunt did not mount'); await o.ctx.close(); continue; }
      await workOutHunting(o.page, tag, HUNT_JOBS_FLOOR[tagOf(vp)], fails);
      await shot(o.page, 'work-hunting-' + tagOf(vp));
      await done(o, tag);
    }
    if (run('workfold')) { // PH-42: an off Start's press
      const o = await open({ width: 844, height: 390 }, ALPHA, workRunning, { touch: true });
      if (o.up) { await workOffPress(o.page, '844x390 running', fails); await shot(o.page, 'work-off-press-844x390'); await done(o, '844x390 running'); } else { fails.push('PH-42 [844x390 running] the town did not mount'); await o.ctx.close(); }
    }
    for (const vp of run('placeholders') ? [{ width: 667, height: 375 }, { width: 844, height: 390 }, { width: 1024, height: 768 }] : []) { // PH-43
      const tag = tagOf(vp);
      const o = await open(vp, ALPHA, townOnly, { touch: true });
      if (!o.up) { fails.push('PH-43 [' + tag + '] the town did not mount'); await o.ctx.close(); continue; }
      await placeholdersInTown(o.page, tag, fails);
      await done(o, tag);
    }
    for (const [vp, where] of run('offer') ? [[{ width: 750, height: 342 }, ALPHA], [{ width: 750, height: 342 }, HUNT], [{ width: 667, height: 375 }, ALPHA], [{ width: 844, height: 390 }, ALPHA]] : []) { // PH-50
      const tag = tagOf(vp) + (where === HUNT ? ' hunt' : ' town');
      const o = await open(vp, where, (env) => { offerOn(env); if (where === ALPHA) townOnly(env); });
      if (!o.up) { fails.push('PH-50 [' + tag + '] the page did not mount'); await o.ctx.close(); continue; }
      if (where === HUNT) {
        if (!(await wait(o.page, () => !!document.querySelector('.ht-bar')))) fails.push('PH-50 [' + tag + '] CONTROL: no hunt bar');
        await o.page.waitForTimeout(1500);
        if (await o.page.evaluate(() => !!document.querySelector('.hs-pointer.is-offer'))) fails.push('PH-50 [' + tag + '] the offer lies on the fight');
      } else await offerPrice(o.page, tag, fails);
      await shot(o.page, 'offer-' + tag.replace(' ', '-'));
      await done(o, tag);
    }
    for (const vp of run('huntbag') ? [{ width: 844, height: 390 }, { width: 922, height: 423 }] : []) { // PH-44
      const tag = tagOf(vp);
      /* a long bag (the picked line pins), and the Iron Sword the rule names worn: without it the hero is unarmed in the hunt and the why is
         another rule's (bag.hunt_weapon_town) */
      const o = await open(vp, HUNT, (env) => { env.inventory = Object.assign({}, ALPHA.inventory); for (const id of MATERIALS) env.inventory[id] = 3; env.equipment = Object.assign({}, ALPHA.equipment); });
      if (!o.up) { fails.push('PH-44 [' + tag + '] the hunt did not mount'); await o.ctx.close(); continue; }
      await huntBag(o.page, tag, fails);
      await shot(o.page, 'hunt-bag-' + tag);
      await done(o, tag);
    }
    /* PH-46..48 in town: a long bag, the Shop's gear and tools, and the server offering the Faction and Talents tabs */
    const townFull = (env) => { longBag(env); env.hunt = null; env.state = Object.assign({}, env.state, { active_kind: null, active_id: null });
      env.factions = { standing: {}, pieces: [], can_join: true }; env.talents = talentsAt(env.level && env.level.level || 20, 'sword'); };
    for (const vp of run('phonefix') ? [{ width: 750, height: 342 }, { width: 667, height: 375 }, { width: 844, height: 390 }] : []) {
      const tag = tagOf(vp);
      for (const [step, name] of [[townPick, 'town-pick'], [shopAnswer, 'shop-answer'], [characterTabs, 'character-tabs']]) {
        const o = await open(vp, ALPHA, townFull);
        if (!o.up) { fails.push('PH-46 [' + tag + '] the town did not mount'); await o.ctx.close(); continue; }
        await step(o.page, tag, fails);
        await shot(o.page, name + '-' + tag);
        await done(o, tag);
      }
    }
    if (run('townbar')) { // PH-45: a new hero out of own food, its own juice none, the store's drink after it
      const o = await open({ width: 844, height: 390 }, ALPHA, (env) => {
        townOnly(env); newHero(env);
        for (const id of ['cooked_trout', 'cooked_shrimp', 'goldenroot_tea']) delete env.inventory[id];
        env.hunt_settings.slots = [{ action: { type: 'consume', id: 'salted_shrimp' }, conditions: [], join: 'and', usable: true },
          { action: { type: 'consume', id: 'turnip_juice' }, conditions: [], join: 'and', usable: false, why: 'none_left', count: 0 },
          { action: { type: 'consume', id: 'thin_turnip_juice' }, conditions: [], join: 'and', usable: true }];
        env.hunt_settings.store = env.hunt_settings.store.filter((b) => b.id !== 'salted_shrimp' && b.id !== 'thin_turnip_juice')
          .concat({ id: 'salted_shrimp', kind: 'heal', partner: 'cooked_shrimp', heals: 12, mana: 0, price: 4 }, { id: 'thin_turnip_juice', kind: 'mana', partner: 'turnip_juice', heals: 0, mana: 40, price: 3 });
      });
      if (o.up) { await townBarWords(o.page, '844x390', fails); await shot(o.page, 'town-bar-words-844x390'); await done(o, '844x390'); } else { fails.push('PH-45 [844x390] the town did not mount'); await o.ctx.close(); }
    }
    for (const vp of run('stack') ? [{ width: 667, height: 375 }, { width: 922, height: 423 }] : []) { // PH-15
      const tag = tagOf(vp);
      const invites = (env) => { env.party_invites = [1, 2, 3].map((n) => ({ id: '00000000-0000-4000-8000-00000000000' + n, hunt: 'mill_cellar', from: 'Mira' })); };
      const o = await open(vp, HUNT, invites);
      if (!o.up) { fails.push('PH-15 [' + tag + '] the hunt did not mount'); await o.ctx.close(); continue; }
      await alertStack(o.page, tag + ' hunt', fails);
      await shot(o.page, 'alert-over-card-' + tag);
      await done(o, tag);
      const t = await open(vp, ALPHA, (env) => { townOnly(env); longCoach(env); townOnly(env); });
      if (!t.up) { fails.push('PH-15 [' + tag + '] the town did not mount'); await t.ctx.close(); continue; }
      await townCard(t.page, tag, fails, vp);
      await shot(t.page, 'town-card-' + tag);
      await done(t, tag);
    }
    for (const vp of run('waits') ? [{ width: 667, height: 375 }, { width: 1280, height: 720 }] : []) { // PH-16 (and the desktop's why, audit 2026-11-29 R-18)
      const tag = tagOf(vp);
      const desk = vp.width > 1024;
      if (!desk) await waitWords(browser, base, tag, vp, fails);
      const o = desk ? { up: true, ctx: { close: async () => {} } } : await open(vp, HUNT);
      if (!o.up) { fails.push('PH-16 [' + tag + '] the hunt did not mount'); await o.ctx.close(); continue; }
      if (!desk) await leaveWords(o.page, o.s, o.ctx, tag, fails);
      await o.ctx.close();
      const c = await open(vp, HUNT, (env) => { env.hunt.session = Object.assign({}, env.hunt.session, { id: env.hunt.session_id, leave_at: new Date(env.hunt_server_now_ms + 90000).toISOString(), phase: 'leaving' }); });
      if (!c.up) { fails.push('PH-16 [' + tag + '] the leaving hunt did not mount'); await c.ctx.close(); continue; }
      const why = await c.page.evaluate(() => { const w = document.querySelector('.ht-why'), r = window.__r(w), bar = window.__r('.ht-bar'); return { text: w.textContent, on: !!r && window.__onScreen(r), clear: !!r && r.top >= bar.bottom - 0.5, sized: !!r && parseFloat(getComputedStyle(w).fontSize) >= 12,
        over: !!r && [r.left + 3, (r.left + r.right) / 2, r.right - 3].every((x) => document.elementFromPoint(x, (r.top + r.bottom) / 2) === w) }; });   // ...and nothing lies on it (2026-12-18: the analyzer did)
      /* a Leave lands on the clock, never at a fight's end (1191-leave-one-hero.sql; the owner read "Leaves after the current fight" and left in the middle of one, 2026-12-23) */
      if (/fight|combat|pull/i.test(why.text)) fails.push('PH-16 [' + tag + '] a counting leave names a fight it does not wait for: ' + why.text);
      if (!why.text || !why.on || !why.clear || !why.sized || !why.over) fails.push('PH-16 [' + tag + '] a counting leave does not say what the wait is for: ' + JSON.stringify(why));
      await shot(c.page, 'leave-why-' + tag);
      await done(c, tag);
    }
    const SMALLEST = { width: 667, height: 375 };
    const readSoFar = (id) => HUNT_TUTORIAL.slice(0, HUNT_TUTORIAL.findIndex((c) => c.id === id)).map((c) => c.id);
    const reading = (env, id, xp) => { townOnly(env); env.state = Object.assign({}, env.state, { level_xp: xp }); env.client_state = Object.assign({}, env.client_state, { coach: { read: readSoFar(id) } }); };
    if (run('coachsheet')) { // PH-18
      const tag = tagOf(SMALLEST);
      const o = await open(SMALLEST, ALPHA, (env) => reading(env, 'to_the_cellar', 0));
      if (o.up) { await coachSheet(o.page, tag, fails); await shot(o.page, 'coach-in-hunts-' + tag); await done(o, tag); } else fails.push('PH-18 [' + tag + '] the town did not mount');
      /* the Blessing card comes only where a hero can die (RD-Q3 a, lane/first-hour-rewrite): this hero's plan is Bold */
      const c = await open(SMALLEST, ALPHA, (env) => { reading(env, 'bless', charXpForLevel(5)); longBag(env); env.danger = { risk: 'bold', limit: 35, held: {}, playing: null };
        env.blessings = { tiers: [1, 2, 3].map((tier) => ({ tier, permille: 320, price: 0, held: false })), permille: 0, free_until: 30 }; });
      if (c.up) { await gotItRests(c.page, tag, fails); await done(c, tag); } else fails.push('PH-18 [' + tag + '] the town did not mount');
      const h = await open(SMALLEST, HUNT);
      if (h.up) { await coachSheetHunting(h.page, tag, fails); await done(h, tag); } else fails.push('PH-18 [' + tag + '] the hunt did not mount');
    }
    if (run('apart')) { // PH-19
      const tag = tagOf(SMALLEST);
      const o = await open(SMALLEST, HUNT, (env) => { env.client_state = Object.assign({}, env.client_state, { coach: { min: true } }); });
      if (o.up) { await huntBarApart(o.page, tag, fails); await done(o, tag); } else fails.push('PH-19 [' + tag + '] the hunt did not mount');
    }
    for (const vp of run('partyacts') ? PHONES : []) { // PH-20
      const tag = tagOf(vp);
      const o = await open(vp, ALPHA, (env) => { townOnly(env); const seat = HUNT.party.members[0].seat; env.party = Object.assign(clone(HUNT.party), { id: '11111111-0000-4000-8000-00000000000b', max: 4, self_seat: seat, leader_seat: seat }); });
      if (!o.up) { fails.push('PH-20 [' + tag + '] the town did not mount'); await o.ctx.close(); continue; }
      await partyActs(o, tag, fails);
      await shot(o.page, 'party-acts-' + tag);
      await done(o, tag);
    }
    if (run('tapped')) { // PH-21
      const tag = tagOf(SMALLEST);
      const o = await open(SMALLEST, ALPHA, longBag, { touch: true });
      if (o.up) { await tappedItem(o.page, tag, fails); await shot(o.page, 'tapped-item-' + tag); await done(o, tag); } else fails.push('PH-21 [' + tag + '] the town did not mount');
    }
    if (run('doors')) { // PH-22
      for (const vp of [SMALLEST, { width: 844, height: 390 }]) await createDoor(browser, base, vp, fails);
      const ctx = await browser.newContext({ viewport: SMALLEST });
      try {
        const page = await ctx.newPage();
        const s = scripted(ALPHA, (env) => { env.hero_slots = [0, 1]; });
        s.unnamedSlot1 = true;
        await stub(page, s, false);
        await HOW_TWICE(page);
        await page.goto(base + '/play.html', { waitUntil: 'domcontentloaded', timeout: NAV_MS });
        await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
        await page.fill('input[name=email]', 'qa@example.test');
        await page.fill('input[name=password]', 'not-a-real-password');
        await page.click('.auth-submit');
        await heroDoor(page, tagOf(SMALLEST), fails);
        await shot(page, 'hero-door-' + tagOf(SMALLEST));
      } finally { await ctx.close(); }
    }
    if (run('thumbs')) { // PH-52
      const vp = { width: 844, height: 390 }, tag = tagOf(vp);
      const ctx = await browser.newContext({ viewport: vp });
      try {
        const page = await ctx.newPage(), s = scripted(ALPHA, (env) => { env.hero_slots = [0, 1]; });
        s.unnamedSlot1 = true;
        await stub(page, s, false);
        await page.goto(base + '/play.html', { waitUntil: 'domcontentloaded', timeout: NAV_MS });
        await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
        await thumbDoor(page, tag, fails);
      } finally { await ctx.close(); }
      const o = await open(vp, ALPHA, (env) => { townOnly(env); workCase(false)(env); env.company = { wear_upgrades: true, heroes: 1 };
        const [first] = env.trade_jobs.recipes;   // four long next unlocks, each with more behind it (the live list's own names)
        for (const [trade, name] of [['cooking', 'Press Carrot Juice'], ['smithing', 'Forge Iron Arrowheads'], ['woodcrafting', 'Fletch Iron Arrows'], ['runecutting', 'Cut Scored Earth Runes']])
          for (const more of ['', ' again']) env.trade_jobs.recipes.push(Object.assign({}, first, { id: trade + '_b1' + more.trim(), name: name + more, trade, band: 1, r_level: 11, quote: { ok: false, error: 'rung_locked' } })); });
      if (o.up) { await thumbTown(o.page, tag, fails); await shot(o.page, 'thumbs-ground-' + tag); } else fails.push('PH-52 [' + tag + '] the town did not mount');
      await done(o, tag);
      const h = await open(vp, HUNT);
      if (h.up) await offlineBar(h.page, h.s, h.ctx, tag, fails); else fails.push('PH-52 [' + tag + '] the hunt did not mount');
      await h.ctx.close();
    }
    for (const vp of run('ground') ? SMALL_PHONES : []) { // PH-25
      const tag = tagOf(vp);
      const o = await open(vp, ALPHA, (env) => reading(env, 'to_the_cellar', 0));
      if (o.up) { await groundPage(o.page, tag, fails, vp.width === 844 ? 200 : 190); await shot(o.page, 'ground-page-' + tag); await done(o, tag); } else fails.push('PH-25 [' + tag + '] the town did not mount');
    }
    for (const vp of run('hall') ? [{ width: 922, height: 423 }] : []) { // PH-32
      const tag = tagOf(vp);
      const HALL_FROM = 'export function hallFromGround(huntId) { return Object.values(OPEN_BOSS_HALLS).find((h) => h.id === huntId) || null; }';
      /* Level 85, the hall's own band: a hall's food floor speaks from there (src/shell/weak-food.js hallFloor, the 139 audit's B2). Every ground
         now names its Level's store food (12-targets 22.8, src/core/store-food.js: Salted Swordfish at 85, over Krell's Salted Lobster), so a bar
         under it is named by the ground's Before you go and the hall names that slot no more (notSaid, once per slot): the bar eats the Level's
         own food, so the ground says nothing, and the served hall asks for the store's strongest, so the hall's line speaks */
      const eats = storeFoodAt(85), asks = ALPHA.hunt_settings.store.filter((s) => s.kind === 'heal').sort((a, b) => b.heals - a.heals)[0].id;
      const route = (page) => page.route('**/src/data/boss-halls.js*', async (r) => { const res = await r.fetch(), body = await res.text();
        if (body.split(HALL_FROM).length !== 2) throw new Error('PH-32: the hallFromGround anchor moved');
        return r.fulfill({ response: res, body: body.replace(HALL_FROM, () => 'export function hallFromGround() { return BOSS_HALLS.krells_hold ? Object.assign({}, BOSS_HALLS.krells_hold, { storeFloor: '
          + JSON.stringify(asks) + ' }) : null; }') }); });
      const o = await open(vp, ALPHA, (env) => { townOnly(env); env.inventory = Object.assign({}, env.inventory, { hall_key: 1 });
        /* on Bold, what a death takes stands over the press (BR-1): the tallest the panel is */
        env.danger = { risk: 'bold', limit: 35, rooms: {}, held: {}, playing: null };
        env.state = Object.assign({}, env.state, { level_xp: charXpForLevel(85) });
        for (const sl of env.hunt_settings.slots) if (sl && sl.action && sl.action.id === 'cooked_trout') sl.action.id = eats; }, { route });
      if (o.up) { await hallDoor(o.page, tag, fails); await shot(o.page, 'hall-door-' + tag); await done(o, tag); } else fails.push('PH-32 [' + tag + '] the town did not mount');
    }
    for (const vp of run('barsheet') ? PHONES : []) { // PH-33
      const tag = tagOf(vp);
      const o = await open(vp, ALPHA, (env) => { env.hunt = null; env.state = Object.assign({}, env.state, { active_kind: null, active_id: null }); });
      if (o.up) { await barBesideSheet(o.page, tag, fails); await shot(o.page, 'bar-beside-sheet-' + tag); await done(o, tag); } else fails.push('PH-33 [' + tag + '] the town did not mount');
    }
    for (const vp of run('huntlist') ? PHONES : []) { // PH-34
      const tag = tagOf(vp);
      /* a hero who has hunted: the server's bests put "Best ..." on the lines, as the audit's phone saw them */
      const o = await open(vp, HUNT, (env) => { env.hunt_bests = { min_ms: 600000, grounds: { mill_cellar: { solo: { xp_h: 9413, balance_h: 450 }, party: null } } }; });
      if (o.up) { await huntsWholeRows(o.page, tag, fails); await shot(o.page, 'hunts-list-hunting-' + tag); await done(o, tag); } else fails.push('PH-34 [' + tag + '] the hunt did not mount');
    }
    if (run('ground')) {
      const tag = tagOf(SMALLEST);
      const o = await open(SMALLEST, HUNT);
      if (o.up) { await groundBackHunting(o.page, tag, fails); await done(o, tag); } else fails.push('PH-25 [' + tag + '] the hunt did not mount');
    }
    /* 750x342 (newcomer audit 2026-12-05, a phone with its browser bar): the list's grid row was 0 px and snapRows held it there, so Details showed
       its tabs over one row of numbers or none; it keeps two rows (DETAILS_SHORT_FLOOR) however short the screen. PH-49 and PH-51 (2026-12-11:
       still the Totals head over one row or none): open, it runs to the World's foot beside the action bar, under the hunt bar */
    const SHORT_PHONE = { width: 750, height: 342 };
    const floorOf = (vp, alone) => (vp === SHORT_PHONE ? DETAILS_SHORT_FLOOR : vp.width === 844 ? (alone ? 88 : 60) : (alone ? 72 : 45));
    for (const vp of run('details') ? [...SMALL_PHONES, SHORT_PHONE] : []) { // PH-26
      const tag = tagOf(vp);
      const o = await open(vp, HUNT, (env) => { aloneInHunt(env); foldsOpen(env); }, { crew: 1 });
      if (o.up) { await detailsTabs(o.page, tag + ' alone', fails, floorOf(vp, true), true); await detailsTotals(o.page, tag + ' alone', fails); await shot(o.page, 'details-alone-' + tag); await done(o, tag); } else fails.push('PH-26 [' + tag + '] the hunt did not mount');
      const two = await open(vp, HUNT, foldsOpen);
      if (two.up) { await detailsTabs(two.page, tag + ' party', fails, floorOf(vp, false), false); await detailsTotals(two.page, tag + ' party', fails); await shot(two.page, 'details-party-' + tag); await sheetInHunt(two.page, tag, fails); await done(two, tag); } else fails.push('PH-26 [' + tag + '] the hunt did not mount');
    }
    for (const [vp, town, sheet, hunt] of run('cards') ? [[SMALL_PHONES[0], 999, 290, 185], [SMALL_PHONES[1], 200, 200, 160]] : []) { // PH-27
      const tag = tagOf(vp);
      const o = await open(vp, ALPHA, (env) => reading(env, 'styles', 5000));   // Level 5, past the tutorial: its cards stand in the middle, at a width of their own (2026-12-25)
      if (o.up) { await wordsFit(o.page, '.hs-launchers > .hs-pointer:not(.is-min)', 'text', town, tag, 'town', fails); await shot(o.page, 'card-town-' + tag); await done(o, tag); } else fails.push('PH-27 [' + tag + '] the town did not mount');
      const m = await open(vp, ALPHA, (env) => reading(env, 'styles', 0));
      if (m.up) { await middleFits(m.page, tag, fails); await shot(m.page, 'card-middle-' + tag); await done(m, tag); } else fails.push('PH-27 [' + tag + '] the town did not mount');
      const w = await open(vp, ALPHA, (env) => reading(env, 'to_the_cellar', 0));
      if (w.up) {
        await w.page.click('.hs-launch[data-hs-open="hunts"]', { timeout: 2500 }).catch(() => null);
        await wait(w.page, () => document.querySelector('[data-hs-win="hunts"] .hs-win-coach .hs-pointer:not(.is-min)'), null, 4000);
        await w.page.waitForTimeout(250);
        await wordsFit(w.page, '[data-hs-win="hunts"] .hs-win-coach .hs-pointer:not(.is-min)', 'in', sheet, tag, 'beside a sheet', fails);
        await shot(w.page, 'card-sheet-' + tag); await done(w, tag);
      } else fails.push('PH-27 [' + tag + '] the town did not mount');
      const h = await open(vp, HUNT, (env) => { env.state = Object.assign({}, env.state, { level_xp: 0 }); }, { settle: 800 });
      if (h.up) { await wordsFit(h.page, '.hs-widget.is-hunt-topbar > .hs-pointer:not(.is-min)', 'text', hunt, tag, 'under the hunt bar', fails, true); await shot(h.page, 'card-hunt-' + tag); await done(h, tag); } else fails.push('PH-27 [' + tag + '] the hunt did not mount');
    }
    if (run('cards')) { // PH-27 at the desktop: no title ends on one word
      const d = await open({ width: 1440, height: 900 }, HUNT, (env) => { env.state = Object.assign({}, env.state, { level_xp: 0 }); }, { settle: 800 });
      if (d.up) { await titlesBalance(d.page, '.hs-widget.is-hunt-topbar > .hs-pointer:not(.is-min)', '1440x900', fails); await shot(d.page, 'card-hunt-1440x900'); await done(d, '1440x900'); } else fails.push('PH-27 [1440x900] the hunt did not mount');
    }
    for (const vp of run('partyfold') ? SMALL_PHONES : []) { // PH-29
      const tag = tagOf(vp);
      const o = await open(vp, HUNT, aloneInHunt, { crew: 1 });
      if (o.up) { await shot(o.page, 'party-folded-' + tag); await partyFolds(o, base, tag, fails); await done(o, tag); } else fails.push('PH-29 [' + tag + '] the hunt did not mount');
      const two = await open(vp, HUNT, null, { unpressed: true });
      if (two.up) { const f = await two.page.evaluate(PARTY_NOW); if (!f.folded || f.member || !f.fold) fails.push('PH-29 [' + tag + '] a party\'s panel starts open, or its plus cannot be pressed: ' + JSON.stringify(f)); await done(two, tag); } else fails.push('PH-29 [' + tag + '] the hunt did not mount');
    }
    if (run('partyfold')) { // PH-29: a desktop at or past the fold width (tokens.css --hud-fold-below) keeps a lone hero's panel open; its dash folds it (2026-11-11)
      const o = await open({ width: 1366, height: 768 }, HUNT, aloneInHunt, { crew: 1 });
      if (o.up) { const f = await o.page.evaluate(PARTY_NOW); if (f.folded || !f.member || !f.fold) fails.push('PH-29 [1366x768] the desktop\'s panel starts folded, or has no dash to fold it: ' + JSON.stringify(f)); await done(o, '1366x768'); } else fails.push('PH-29 [1366x768] the hunt did not mount');
    }
    if (run('market')) { // PH-23
      const tag = tagOf(SMALLEST);
      const o = await open(SMALLEST, ALPHA, (env) => { townOnly(env); longBag(env); });
      if (o.up) { await sorts(o.page, tag, fails); await weighhouse(o.page, tag, fails); await shot(o.page, 'sell-sheet-' + tag); await done(o, tag); } else fails.push('PH-23 [' + tag + '] the town did not mount');
    }
    if (run('partyphone')) { // PH-24
      const tag = tagOf(SMALLEST);
      const noParty = (env) => { townOnly(env); env.party = null; env.party_invites = []; };
      const o = await open(SMALLEST, ALPHA, noParty);
      if (o.up) { await partyInvite(o, tag, fails); await done(o, tag); } else fails.push('PH-24 [' + tag + '] the town did not mount');
      const invited = (env) => { townOnly(env); env.party = null; env.party_invites = [{ id: '00000000-0000-4000-8000-000000000001', hunt: 'mill_cellar', from: 'Mira' }]; };
      const t = await open({ width: 844, height: 390 }, ALPHA, (env) => { longCoach(env); invited(env); }, { route: LONG_WORDS });
      if (t.up) { await inviteToast(t.page, '844x390', fails); await shot(t.page, 'invite-beside-sheet-844x390'); await done(t, '844x390'); } else fails.push('PH-24 the town did not mount');
      const c = await open(SMALLEST, ALPHA, invited);
      if (c.up) { await sheetWords(c.page, tag, fails); await done(c, tag); } else fails.push('PH-24 [' + tag + '] the town did not mount');
      const m = await open(SMALLEST, ALPHA, (env) => { townOnly(env); longBag(env); env.account = Object.assign({}, env.account, { bank: { coal: 3 } }); env.bank = { coal: 3 }; });
      if (m.up) { await mouseWordsAndTargets(m.page, tag, fails); await done(m, tag); } else fails.push('PH-24 [' + tag + '] the town did not mount');
      const sn = await open({ width: 922, height: 423 }, ALPHA, (env) => { townOnly(env); twoHeroes(env); });
      if (sn.up) { await menuSending(sn, '922x423', fails); await sn.ctx.close(); } else fails.push('PH-24 the town did not mount');
      /* A Storage that holds something (thirty stacks): with ONE stack the plain order left Expand 1 px inside the fold once the help lines
         became labels (v0.2.134), and the planted "Expand below the fold" escaped. The rule is about a Storage a player has filled. */
      const held = Object.fromEntries(MATERIALS.map((id) => [id, 3]));
      const bx = await open({ width: 922, height: 423 }, ALPHA, (env) => { townOnly(env); env.bag_expand = { cap: 100, rung: 0, max: 30, next: { offer: 'bank.0', gold: 3000, adds: 20 } };
        env.account = Object.assign({}, env.account, { bank: held, depot: { used: MATERIALS.length, cap: 100, next: { name: 'Millrace Crate', stacks: 20 } } }); env.bank = held; env.depot = env.account.depot; });
      if (bx.up) { await bagReach(bx.page, '922x423', fails); await shot(bx.page, 'storage-expand-922x423'); await done(bx, '922x423'); } else fails.push('PH-24 the town did not mount');
    }
    if (run('door')) { // PH-17
      for (const vp of PHONES) await doorRule(browser, base, vp, true, fails);
      await doorRule(browser, base, { width: 1440, height: 900 }, false, fails);
    }
    if (shots && !blocks) await moreShots(open, shot);
  } catch (e) {
    /* the array's own push: under stopAtFirst `fails.push` throws, and a throw here would leave rules() rejected */
    if (e !== FIRST_RED) Array.prototype.push.call(fails, harnessFail('a page step', e));
  } finally {
    for (const c of opened) await c.close().catch(() => null);
    await browser.close().catch(() => null);
    server.close();
  }
  return fails;
}

/* The rest of the visual gate: every touched screen at every phone size, and the desktop unchanged. */
async function moreShots(open, shot) {
  for (const vp of [...PHONES, { width: 1440, height: 900 }]) {
    const tag = tagOf(vp);
    const phone = vp.width < 1024;
    const h = await open(vp, HUNT);
    if (h.up) {
      await shot(h.page, 'hunt-' + tag);
      if (phone && vp.width === 922) {
        await h.page.click('.ht-bar [data-hs-act="details"]').catch(() => null);
        await h.page.waitForTimeout(400);
        await shot(h.page, 'hunt-analyzer-open-' + tag);
        await h.page.click('.ht-bar [data-hs-act="details"]').catch(() => null);
        await h.page.waitForTimeout(300);
      }
      await h.page.click('.hb-slot[data-slot="2"]');
      await h.page.waitForTimeout(500);
      await shot(h.page, 'configure-open-' + tag);
    }
    await h.ctx.close();
    if (vp.width === 922) {
      const l = await open(vp, HUNT, (env) => {
        env.hunt.session = Object.assign({}, env.hunt.session, { id: env.hunt.session_id, leave_at: new Date(env.hunt_server_now_ms + 45000).toISOString(), phase: 'leaving' });
      });
      if (l.up) await shot(l.page, 'hunt-leaving-' + tag);
      await l.ctx.close();
    }
    const t = await open(vp, ALPHA, longBag);
    if (t.up) {
      for (const [key, id] of [['v', 'shop'], ['escape', 'settings']]) {
        if (await openKey(t.page, key === 'escape' ? 'Escape' : key, id)) {
          if (id === 'settings') { await t.page.click('.st-tab[data-cat="interface"]').catch(() => null); }
          await t.page.waitForTimeout(300);
          await shot(t.page, id + '-' + tag);
        }
      }
      if (await openKey(t.page, 'b', 'inventory')) {
        await t.page.click('.hw-pocket[data-item="iron_helm"]').catch(() => null);
        await t.page.hover('.hw-pocket[data-item="iron_helm"]').catch(() => null);
        await t.page.waitForTimeout(300);
        await shot(t.page, 'inventory-tip-' + tag);
        if (phone && vp.width !== 844) {
          await t.page.mouse.move(2, 200);
          await t.page.waitForTimeout(250);
          await shot(t.page, 'inventory-equip-' + tag);
        }
      }
    }
    await t.ctx.close();
  }
}

/* The pages each rule reads: a mutant named for a rule runs those alone, or the pages its own fifth field names
   (PH-5's hunt bar and analyzer tabs are measured on the hunt pages, its Shop, tooltip and Equip in town). */
const BLOCKS_OF = Object.freeze({ 'PH-1': ['configure'], 'PH-2': ['hunt'], 'PH-3': ['portrait'], 'PH-4': ['town'], 'PH-5': ['town'], 'PH-6': ['coach'], 'PH-7': ['bar'], 'PH-8': ['desk'], 'PH-9': ['stamina'], 'PH-10': ['fight'], 'PH-11': ['strip'], 'PH-12': ['strip'], 'PH-13': ['slots'], 'PH-14': ['meaning'], 'PH-15': ['stack'], 'PH-16': ['waits'], 'PH-17': ['door'], 'PH-18': ['coachsheet'], 'PH-19': ['apart'], 'PH-20': ['partyacts'], 'PH-21': ['tapped'], 'PH-22': ['doors'], 'PH-23': ['market'], 'PH-24': ['partyphone'], 'PH-25': ['ground'], 'PH-26': ['details'], 'PH-27': ['cards', 'coach'], 'PH-28': ['doors'], 'PH-29': ['partyfold'], 'PH-30': ['bar'], 'PH-31': ['doors'], 'PH-32': ['hall'], 'PH-33': ['barsheet'], 'PH-34': ['huntlist'], 'PH-35': ['barsheet'], 'PH-36': ['four', 'longfour'], 'PH-40': ['huntsfull'], 'PH-37': ['barwords'], 'PH-38': ['seats'], 'PH-39': ['comesback'], 'PH-41': ['keyless'], 'PH-42': ['workfold'], 'PH-43': ['placeholders', 'doors'], 'PH-44': ['huntbag'], 'PH-45': ['townbar'], 'PH-46': ['phonefix'], 'PH-47': ['phonefix'], 'PH-48': ['phonefix'], 'PH-49': ['details'], 'PH-50': ['offer'], 'PH-51': ['details'], 'PH-52': ['thumbs'] });
/* Each planted defect undoes one fix; each must turn a rule red. */
const MUTANTS = [
  ['PH-36 the Menu has no line for sound', 'src/styles/shell.css', '  html:not([data-ui]) .hs-launch-item.hs-sound-line { display: grid; }\n', '', ['four']],
  ['PH-36 a badge takes its room from the tabs', 'src/styles/app.css', '.char-tab > .char-badge { position: absolute;', '.char-tab > .char-badge { position: static;'],
  ['PH-36 the place\'s name keeps its room on a tight strip', 'src/app/character-strip.js', "    for (const tight of [false, true]) {", "    for (const tight of [false]) {"],
  ['PH-36 a line too long for its tab never takes its short word', 'src/app/character-strip.js', "      for (const b of tabs) text(line(b), b.getAttribute('data-short') || b.title.match(", "      if (false) for (const b of tabs) text(line(b), b.getAttribute('data-short') || b.title.match("],
  ['PH-36 the hero bars run out of a narrow tab', 'src/styles/app.css', '.char-strip.is-tight .char-bars { width: auto; }', '.char-strip.is-tight .char-bars { width: 160px; max-width: none; }'],
  ['PH-36 the Menu holds no way to Character list', 'src/data/shell-windows.js', "  Object.freeze({ app: 'characters', text: 'heroes.character_list', iron: 'heroes.hero_list', glyph: 'uiPeople' }),\n", ''],
  ['PH-36 the viewed tab never gives up room (its party unit holds it since lane/party-one-unit)', 'src/styles/app.css', '  .char-unit:has(.is-shown) { flex: 0 1 auto; }\n', ''],
  ['PH-36 the hero on screen jumps to the front', 'src/styles/app.css', '  .char-unit:has(.is-shown) { flex: 0 1 auto; }', '  .char-unit:has(.is-shown) { order: -1; flex: 0 1 auto; }', ['four']],
  ['PH-36 the next tab lies over the viewed hero\'s name', 'src/styles/app.css', '  .is-names .char-unit:has(.is-shown) { flex: none; }', '  .is-names .char-unit:has(.is-shown) { flex: 0 1 auto; }', ['longfour']],
  ['PH-36 four long names keep their short words', 'src/app/character-strip.js', "      cls(host, 'is-names', tight);", '', ['longfour']],
  ['PH-36 a name on two lines is cut to one', 'src/styles/app.css', '-webkit-line-clamp: 2; width: min-content; max-width: 100%;', '-webkit-line-clamp: 1; width: min-content; max-width: 100%;', ['longfour']],
  ['PH-36 the viewed hero\'s name is cut on a phone', 'src/styles/app.css', '.is-names .char-tab-row:has(.is-shown) { flex: none; }\n', '.is-names .char-tab-row:has(.is-shown) { max-width: 60px; }\n', ['longfour']],
  ['PH-36 a badge covers a long name\'s first letter', 'src/styles/app.css', '.is-names .char-tab > .char-badge { right: calc(100% - 29px); }\n', '', ['longfour']],
  /* a party of four in a hunt on a phone (QA phone pass 2026-12-11) */
  ['PH-36 a hero pressed on screen keeps the strip\'s fit for the one before', 'src/app/character-strip.js', "(b.classList.contains('is-shown') ? '*' : '') + b.getAttribute('aria-label')", "b.getAttribute('aria-label')", ['four']],
  ['PH-36 a phone\'s party of four overruns its strip in a hunt', 'src/app/character-strip.js', '    if (phone && phone.matches) {', '    if (false) {', ['four']],
  ['PH-36 the viewed hero keeps its name where the tabs need its room', 'src/styles/app.css', '  .char-strip.is-glyphs .char-tab.is-shown .char-tab-main { display: none; }\n', '', ['four']],
  ['PH-36 no word names the hero whose tab gave its name up', 'src/styles/app.css', '  .char-strip.is-glyphs .char-tool-now { display: block;', '  .char-strip.is-glyphs .char-tool-now { display: none;', ['four']],
  ['PH-36 a tab never says where its hero is', 'src/app/character-strip.js', "  patchWhere(li.querySelector('.char-where'), x.doing.kind, glyphs);\n", '', ['four']],
  ['PH-36 a phone draws no place mark', 'src/styles/app.css', '  .char-where:not([hidden]) { display: grid; }\n', '', ['four']],
  ['PH-36 a hunting hero is marked in town', 'src/app/character-strip.js', "{ hunting: 'attack', training", "{ hunting: 'uiCastle', training", ['four']],
  ['PH-32 the Depth Limit\'s row cuts the page over it', 'src/styles/windows.css', '{ row-gap: 2px; padding-block: 4px 6px; }', '{ row-gap: 2px; padding-block: 60px; }'],
  ['PH-32 the Depth Limit\'s number is a thin line to a thumb', 'src/styles/windows.css', '.hw-limit input { position: relative; height: 42px;', '.hw-limit input { position: relative; height: 16px;'],
  ['PH-32 the Depth Limit\'s press goes under the screen once open', 'src/styles/windows.css', '.hw-hd-foot.is-limit-open > .hw-limit-fold { order: 0; }', '.hw-hd-foot.is-limit-open > .hw-limit-fold { order: 3; }'],
  ['PH-32 the Depth Limit\'s presses are 26 px on a phone', 'src/styles/windows.css', "  .hw-hd-foot .hw-limit .hh-seg::before { content: ''; position: absolute; inset: -3px 0 -13px; }\n", ''],
  ['PH-40 the list leaves its spare room blank', 'src/shell/window-fit.js', "    if (n) { el.style.setProperty(MORE, cut / n + 'px'); el.setAttribute(TRIM, ''); return; }", ''],
  ['PH-40 a creature\'s words stand under it on a phone', 'src/styles/windows.css', '  .hw-hunt-detail .hw-hd-mon { display: grid;', '  .hw-hunt-detail .hw-hd-mon { display: flex; flex-direction: column; row-gap: 24px;'],
  ['PH-40 a head stands over nothing', 'src/shell/window-fit.js', '>= line - CUT_MIN_PX) { cut += Math.ceil(line - t); line = t; }', '>= line - CUT_MIN_PX) { ; }'],
  ['PH-37 the name shares a line with its depth', 'src/styles/hunt.css', '  .ht-ground { display: flex; flex-flow: column; flex: 0 1 auto;', '  .ht-ground { display: flex; flex: 0 1 auto;'],
  ['PH-37 a squeezed bar cuts its Risk', 'src/styles/hunt.css', '  .app .hs-widget.is-squeezed .ht-bar .ht-mark { flex: 1 1 0; margin: 0; white-space: normal; font-size-adjust: var(--f-ui-aspect); }\n', ''],
  ['PH-37 a squeezed bar keeps the clock, Details and Summary', 'src/styles/hunt.css', '> :is(.ht-clock, .hh-tool[data-hs-act="details"], .hh-tool[data-hs-act="summary"]),', '> .ht-none,'],
  ['PH-37 a climb\'s floor and time stand beside the clock', 'src/shell/widgets/hunt-topbar.js', '<span class="ht-tower" role="timer" hidden><b class="ht-floor"></b><span class="ht-floor-left"></span></span><span class="ht-wide ht-at"></span></b>\'', '<span class="ht-wide ht-at"></span></b><span class="ht-tower" role="timer" hidden><b class="ht-floor"></b><span class="ht-floor-left"></span></span>\''],
  ['PH-37 a climb keeps the hunt clock beside its floor', 'src/styles/hunt.css', '  .ht-bar:has(> .ht-ground > .ht-tower:not([hidden])) > .ht-clock { display: none; }\n', ''],
  ['PH-37 beside the open panel at 667 a climb keeps its name over floor and time', 'src/styles/hunt.css', '    .app:has(.hs-widget.is-party:not(.is-folded)) .ht-bar .ht-ground:has(> .ht-tower:not([hidden])) > .ht-name { display: none; }\n', ''],
  ['PH-37 the bar keeps clear of a 200 px panel, not the 240 px one', 'src/styles/hunt.css', '  .hs-widget.is-hunt-topbar { max-width: calc(100% - 252px); }', '  .hs-widget.is-hunt-topbar { max-width: calc(100% - 224px); }'],
  ['PH-37 beside a folded panel the bar keeps clear of the open one', 'src/styles/hunt.css', '  .app:has(.hs-widget.is-party.is-folded) .hs-widget.is-hunt-topbar { max-width: calc(100% - 132px); }\n', ''],
  ['PH-37 the first minute\'s task cuts the ground\'s depth', 'src/styles/hunt.css', '  .ht-bar > .ht-task { display: none; }\n', ''],
  ['PH-37 the card stands under the squeezed bar', 'src/styles/hunt.css', '  .hs-widget.is-hunt-topbar.is-squeezed > .hs-pointer { display: none; }\n', ''],
  ['PH-38 a seat keeps its role, state and Remove on lines of their own', 'src/styles/hunt.css', '.is-tight .hp-line.is-sub { display: contents; }\n', ''],
  ['PH-38 the panel cuts through the line under the seats', 'src/shell/hud-room.js', '    if (body.style.maxHeight !== v) body.style.maxHeight = v;\n', ''],
  ['PH-38 a phone seat keeps the desktop\'s mana bar', 'src/styles/hunt.css', '.is-thin .hp-main > .hh-gauge.is-mana { height: 5px; }\n', ''],
  ['PH-39 a card an alert hid stays hidden', 'src/shell/shell.js', "      w.classList.toggle('is-short-room', !!alert && room < SHORT_ROOM);", "      if (!!alert && room < SHORT_ROOM) w.classList.add('is-short-room');"],
  ['PH-39 a notice takes the room of the Mill Cellar\'s tip', 'src/shell/shell.js', ' && !worldHud.querySelector(\'.hs-pointer:is([data-tutorial^="cellar_"], [data-tutorial^="quest_home"], [data-tutorial^="quest_claim_"]):not(.is-min)\')', ''],
  ['PH-39 a notice hides a step of First Steps', 'src/shell/shell.js', "!!card.querySelector('.hs-quest-step') && ", 'false && '],
  ['PH-39 a notice lies over a step of First Steps', 'src/styles/windows.css', '  .app:has(.is-step-first) .hs-widget.is-alerts { visibility: hidden; }', '  '],
  ['PH-39 a notice lies over a Claim', 'src/styles/windows.css', ', [data-tutorial^="quest_claim_"]):not(.is-min)) .hs-widget', '):not(.is-min)) .hs-widget'],
  ['PH-39 a notice lies over the Mill Cellar\'s tip', 'src/styles/windows.css', '  .app:has(.hs-pointer:is([data-tutorial^="cellar_"], [data-tutorial^="quest_home"], [data-tutorial^="quest_claim_"]):not(.is-min)) .hs-widget.is-alerts { visibility: hidden; }\n', ''],
  ['PH-39 the camera never hears the card came back', 'src/shell/shell.js', "    if (card) widgets.push({ anchor: phoneLook(doc)", "    if (false) widgets.push({ anchor: phoneLook(doc)"],
  ['PH-9 the stamina panel stands over the coach card', 'src/styles/hunt.css', '  :root:has(.hb-buy.is-on) .hs-hud .hs-pointer { display: none; }\n', ''],
  ['PH-22 the create screen\'s legal links are a line tall', 'src/styles/app.css', '  .auth-legal:not(.is-links) .auth-link { padding: 11px 4px; margin: 0 -4px; }', '  .auth-legal:not(.is-links) .auth-link-x { padding: 11px 4px; }'],
  ['PH-29 a seat\'s state is cut on its bar', 'src/styles/hunt.css', '.is-tight .hp-state { grid-area: 2 / 1 / 3 / 3; justify-self: end;', '.is-tight .hp-state { grid-area: 2 / 1 / 3 / 3; justify-self: end; width: 60px; overflow: hidden;'],
  ['PH-9 the question stays 280 px wide', 'src/styles/hunt.css', 'width: max-content; min-width: 280px; max-width: calc(100vw - 16px); box-sizing: border-box;', 'width: 280px;'],
  ['PH-33 a kind picked in Storage is not taken', 'src/shell/windows/storage.js', "  if (action === 'cat-pick' && ev.type === 'change') { setPref(cs, 'cat', el.value); repaint(); return false; }\n", ''],
  ['PH-33 the bag\'s kinds run out of the sheet again', 'src/styles/windows.css', '  .hs-win .hw-cats { display: none; }\n', ''],
  ['PH-1 the configure sheet\'s list does not scroll', 'src/styles/hunt.css', '  .hs-win[data-hs-win="configure-action"] .ca-mid {', '  .hs-win[data-hs-win="configure-action"] .ca-mid-x {'],
  ['PH-1 the configure sheet is the window\'s 800 px on a 667 px screen', 'src/styles/hunt.css', 'width: 100%; min-width: 100%; max-width: 100%;', 'width: 100vw; min-width: 100%; max-width: none;'],
  ['PH-1 the screen widgets widen the page', 'src/styles/shell.css', '.hs-screen { z-index: 6; overflow: clip; }', '.hs-screen { z-index: 6; }'],
  ['PH-1 a new tab opens mid-list', 'src/shell/windows/configure-action.js', "v.hover = null; repaint(); listToTop(body); return; }", "v.hover = null; repaint(); return; }"],
  ['PH-1 the column heads hide the wrong cell', 'src/styles/hunt.css', '  .ca-head .ca-c[data-c="1"], .ca-row .ca-c[data-c="1"] { display: none; }', '  .ca-head .ca-c:nth-of-type(2), .ca-row .ca-c[data-c="1"] { display: none; }'],
  /* UI audit 2026-11-18: the list's height, a head four lines tall, the rune column, a lock with no requirement */
  ['PH-1 the phone sentence stands its condition on a line of its own', 'src/styles/hunt.css', '  .ca-conds { display: contents; }\n', ''],
  ['PH-1 the run\'s name takes a line over its heads again', 'src/shell/windows/configure-action.js', "(run.label ? ' aria-label=\"' + esc(run.label) + '\"' : '') + '>'", "'>' + (run.label ? '<h3 class=\"ca-run-label\">' + esc(run.label) + '</h3>' : '')"],
  ['PH-1 a column head says cheapest first on four lines', 'src/data/text/bar.js', "  col_per_mana: 'gp per Mana',", "  col_per_mana: 'gp per Mana, cheapest first',"],
  ['PH-1 the rune column wraps beside an empty third of the window', 'src/styles/hunt.css', 'minmax(0, 1fr) 44px 76px 140px;', 'minmax(0, 1fr) 44px 76px 60px;'],
  ['PH-1 a locked row says nothing of what it needs', 'src/shell/windows/configure-action.js', "  text(el.querySelector('.ca-need-t'), r.locked ? r.need || '' : '');", "  text(el.querySelector('.ca-need-t'), '');"],
  ['PH-1 a spell under its level reads open', 'src/shell/action-facts.js', '    return have !== null && have < r.unlock ? level(abilitySkill(r), r.unlock) : null;', '    return null;'],
  ['PH-1 the level wait ignores the server\'s skills', 'src/shell/action-facts.js', '(skills[abilitySkill(r)] || { level: 1 }).level : null);', '1 : null);'],
  ['PH-2 Hunt details only shows', 'src/shell/widgets/hunt-topbar.js', "    if (analyzerOpen(ctx)) { hud.setVisible('analyzer', false); return; }", "    if (analyzerOpen(ctx)) return;"],
  ['PH-2 the analyzer has no close', 'src/shell/widgets/analyzer.js', "  if (action === 'hide') { ctx.hud.setVisible('analyzer', false); return; }", ''],
  ['PH-2 the analyzer sits over the hunt bar', 'src/data/hud-widgets.js', "    below: Object.freeze(['hunt-topbar']),\n", ''],
  ['PH-2 the phone hunt bar is as wide as the ground\'s name', 'src/styles/hunt.css', '  .ht-bar { flex-wrap: nowrap; width: auto; justify-content: flex-end; }', '  .ht-bar { flex-wrap: nowrap; width: fit-content; }'],
  ['PH-2 the phone analyzer keeps its floor over the town', 'src/shell/shell.js', "phoneMq.matches ? 'min(' + floor + ', var(--hs-room, ' + floor + '))' : floor", 'floor'],
  ['PH-2 a party of two runs under the action bar', 'src/styles/hunt.css', '  .hp-party { max-height: calc(100vh - 160px); }', ''],
  ['PH-2 the leaving hunt bar keeps every word', 'src/styles/hunt.css', '  .ht-bar:has(> .ht-leaving:not([hidden])) .is-leave { display: none; }', ''],
  ['PH-3 Play in Landscape shows on a phone that cannot turn', 'src/platform/turn-phone.js', " && typeof lock === 'function'", ''],
  ['PH-3 Play in Landscape stays after a refusal', 'src/platform/turn-phone.js', '      button.hidden = true;\n', ''],
  ['PH-3 no turn-sideways card', 'src/styles/app.css', '  :root:not([data-upright]) .turn-phone { display: flex; }', '  .turn-phone { display: none; }'],
  ['PH-3 the turn-sideways card on every small screen', 'src/styles/app.css', '@media (orientation: portrait) and (max-width: 600px) and (hover: none) and (pointer: coarse) {', '@media (max-width: 540px), (max-height: 540px) and (max-width: 1024px) {'],
  ['PH-4 the words are not the toggle\'s label', 'src/shell/windows/settings.js', "? '<label class=\"st-line\">'", "? '<div class=\"st-line\">'"],
  ['PH-4 the slider is its 14 px track', 'src/styles/hunt.css', '  .st-row input[type="range"] { height: var(--tap);', '  .st-row input[type="range"] { height: 14px;'],
  ['PH-5 the Shop\'s Buy is 30 px', 'src/styles/windows.css', '  .hs-win .hh-tool, .hs-win .hh-select,', '  .hs-win .hh-select,'],
  ['PH-5 the tooltip runs off a short screen', 'src/styles/windows.css', '  .hw-tip { --tip-gap: 3px; width: 460px; columns: 2;', '  .hw-tip { width: 240px; columns: 1;'],
  ['PH-5 the picked item scrolls away', 'src/styles/windows.css', '  .hw-pick.is-on { position: sticky;', '  .hw-pick.is-on { position: static;'],
  /* v0.2.141 gate P3s */
  ['PH-5 the weapon slot\'s list opens under the fold', 'src/shell/windows/inventory/index.js', '  showSlotLine(root, st);\n', ''],
  ['PH-11 the icon row\'s band steps over the strip\'s rule', 'src/styles/shell.css', "  .hs-launchers::before { content: ''; position: absolute; left: -2px;", '  .hs-launchers::before { content: none; position: absolute; left: -2px;'],
  ['PH-11 the hero on screen is cut at 110 px', 'src/styles/app.css', '  .char-tab.is-shown { max-width: 180px; }\n', ''],
  ['PH-11 Heroes names the hero beside its own tab', 'src/styles/app.css', '.char-tool-short, .char-tool-now, .char-tool .char-all-badge { display: none; }', '.char-tool-short, .char-tool .char-all-badge { display: none; }'],
  ['PH-5 the analyzer tabs are 30 px', 'src/styles/hunt.css', '  .ha-tab, .ht-bar .hh-tool { min-height: 40px; }', '  .ha-tab, .ht-bar .hh-tool { min-height: 30px; }', ['hunt']],
  /* the card's cap is the fallback where round() or lh is missing (the words' box is the tighter cap in Chromium): undo both */
  ['PH-6 nothing caps the phone coach', 'src/styles/shell.css', '{ max-height: calc(var(--coach-room) - 20px); }\n  .hs-pointer:not(.is-min) > .hs-coach-text {\n    grid-area: 2 / 1 / 3 / -1; padding-right: 14px;\n    min-height: 0; max-height: calc(round(down, var(--coach-room) - 76px - var(--coach-foot) - .5lh, 1lh) + .5lh);',
    '{ }\n  .hs-pointer:not(.is-min) > .hs-coach-text {\n    grid-area: 2 / 1 / 3 / -1; padding-right: 14px;\n    min-height: 0;'],
  ['PH-6 the coach\'s room is never measured', 'src/shell/shell.js', '    roomForCoach();   // before the inset: a card an alert hid is back on screen in this pass, and the camera frames beside it (QA pass 10)\n', ''],
  /* re-anchored 10-25 (lane/b-widget-move-fold): the coach's own thin scrollbar left for the game's one scrollbar (app.css) */
  ['PH-6 the coach\'s words take no thumb', 'src/styles/shell.css', '    pointer-events: auto;', ''],
  ['PH-6 the coach\'s words end on a whole line', 'src/styles/shell.css', 'max-height: calc(round(down, var(--coach-room) - 76px - var(--coach-foot) - .5lh, 1lh) + .5lh);', ''],
  ['PH-6 the whole card scrolls, its fold with it', 'src/styles/shell.css', '{ max-height: calc(var(--coach-room) - 20px); }\n  .hs-pointer:not(.is-min) > .hs-coach-text {\n    grid-area: 2 / 1 / 3 / -1; padding-right: 14px;\n    min-height: 0; max-height: calc(round(down, var(--coach-room) - 76px - var(--coach-foot) - .5lh, 1lh) + .5lh); overflow-y: auto; overscroll-behavior: contain;', '{ max-height: calc(var(--coach-room) - 20px); overflow-y: auto; pointer-events: auto; }\n  .hs-pointer:not(.is-min) > .hs-coach-text {\n    grid-area: 2 / 1 / 3 / -1; padding-right: 14px;\n    min-height: 0;'],
  ['PH-7 the slots never give way, so the panel runs off a small phone', 'src/styles/hunt.css', '  .hb-grid { order: 1; display: flex; gap: 2px; min-width: 0; padding-right: 1px; overflow-x: auto;', '  .hb-grid { order: 1; display: flex; gap: 2px; min-width: max-content; overflow-x: visible;'],
  ['PH-7 the phone stance folds away', 'src/styles/hunt.css', '  .hb-pl-row.is-stance { grid-area: stance; min-height: 0; }', '  .hb-pl-row.is-stance { display: none; }'],
  ['PH-7 the stamina + takes no press', 'src/styles/hunt.css', '.hb-stam-buy { position: relative; width: 36px;', '.hb-stam-buy { pointer-events: none; position: relative; width: 36px;'],
  ['PH-7 the phone ring carries the desktop words', 'src/styles/hunt.css', '  .hb-lv-k, .hb-xp-k { display: none; }', '  .hb-lv-k, .hb-xp-k { }'],
  ['PH-8 the slot icons stay x1 on a desktop', 'src/styles/hunt.css', '.hb-slot .hh-icon, .hb-socket-ico .hh-icon { width: round(down, 100% - 3.9px, var(--icon-step)); height: round(down, 100% - 3.9px, var(--icon-step)); }', '.hb-slot .hh-icon, .hb-socket-ico .hh-icon { width: 32px; height: 32px; }'],
  ['PH-8 the ring is the pixel medallion again', 'src/styles/hunt.css', '.hb-medal { grid-area: medal; align-self: start; position: relative; width: 120px; height: 120px; }', '.hb-medal { grid-area: medal; align-self: start; position: relative; width: 120px; height: 120px; background: url(../../assets/ui/bar-medal.png) center / 100% 100% no-repeat; }'],
  ['PH-8 the ring words run onto the ring', 'src/styles/hunt.css', 'justify-content: center; gap: 1px; line-height: 1;', 'justify-content: center; gap: 12px; line-height: 1;'],
  ['PH-8 the stance folds away on a desktop', 'src/styles/hunt.css', '.hb-stance { display: flex; width: 100%; }', '.hb-stance { display: none; width: 100%; }'],
  ['PH-9 the block sends a price of its own', 'src/shell/widgets/stamina-buy.js', "cs.buyTime('hunt', q.price)", "cs.buyTime('hunt', q.price + 1)"],
  ['PH-9 the daily limit says no time left', 'src/shell/intent-words.js', "line.replace('{reset}', () => dayLeft(nowMs))", "line.replace('{reset}', '')"],
  ['PH-9 a premium hero is told what premium adds, not its day', 'src/shell/premium-words.js', "  if (!p.active) return t('hud.stam_premium',", "  if (true) return t('hud.stam_premium',"],
  ['PH-9 the premium note hidden again', 'src/shell/widgets/stamina-buy.js', "cls(box.querySelector('.hb-buy-premium'), 'is-on', !!prem);", "cls(box.querySelector('.hb-buy-premium'), 'is-on', false);"],
  ['PH-9 a refused refill loses its words', 'src/shell/widgets/stamina-buy.js', "s.msg = r.ok ? t('hud.stam_done') : refusalWords(r.error);", "s.msg = r.ok ? t('hud.stam_done') : '';"],
  ['PH-9 Buy stays on when a refill cannot be bought', 'src/shell/widgets/stamina-buy.js', "prop(go, 'disabled', !!why || s.pending);", "prop(go, 'disabled', s.pending);"],
  ['PH-9 Buy stays on while the refill is in flight', 'src/shell/widgets/stamina-buy.js', "prop(go, 'disabled', !!why || s.pending);", "prop(go, 'disabled', !!why);"],
  ['PH-9 the stamina panel is wider than a phone', 'src/styles/hunt.css', 'width: max-content; min-width: 280px; max-width: calc(100vw - 16px); box-sizing: border-box;', 'width: 900px;'],
  ['PH-10 the phone card hangs at the hunt bar\'s left end, over the hero', 'src/styles/shell.css', '  .hs-widget.is-hunt-topbar > .hs-pointer { left: auto; right: 0; }\n', ''],
  ['PH-10 the camera frames the fight under the card', 'src/shell/shell.js', "widgets.push({ anchor: phoneLook(doc) ? 'bc' : side(card), rect: rel(card) });", ';'],
  ['PH-37 the Polish bar keeps only the English panel\'s room', 'src/styles/hunt.css', '.hs-widget.is-hunt-topbar { max-width: calc(100% - 156px); }', '.hs-widget.is-hunt-topbar { max-width: calc(100% - 132px); }'],
  ['PH-37 the Polish bar takes English capitals', 'src/styles/hunt.css', '  :root:lang(en) .ht-bar .hh-tool { text-transform: capitalize; }', '  .ht-bar .hh-tool { text-transform: capitalize; }'],
  ['PH-37 the Polish Leave Hunt stands on one line', 'src/styles/hunt.css', 'max-width: 132px; padding: 0 2px; white-space: normal; line-height: 1.1; text-wrap: balance;', ''],
  ['PH-11 a longer word runs under the first hero (Polish)', 'src/styles/app.css', 'box-sizing: border-box; min-width: 58px; padding: 0; white-space: nowrap; }', 'box-sizing: border-box; width: 58px; padding: 0; white-space: nowrap; }'],
  ['PH-11 the tabs squash to a sliver', 'src/styles/app.css', '  @container char-strip (max-width: 150px) { .char-tabs { display: none; } }\n', '  .char-tab { min-width: 0; width: 12px; padding: 0; }\n'],
  ['PH-11 an account word stands in the strip again', 'src/app/character-strip.js', "<span class=\"char-badge char-all-badge\"></span></button></span>';", "<span class=\"char-badge char-all-badge\"></span></button><button type=\"button\" class=\"char-tool\" data-app=\"sign-out\">Sign Out</button></span>';"],
  ['PH-11 the sheet names no icons', 'src/shell/windows/characters.js', '    + iconListHtml(ctx)\n', ''],
  ['PH-11 the sheet names only the row\'s own icons, none of a group\'s', 'src/shell/windows/characters.js', "  + iconNames(ctx, iconRows(ctx)) + '</ul></div>';", "  + iconNames(ctx, iconRows(ctx).filter((r) => !r.group)) + '</ul></div>';"],
  ['PH-11 no way to sign out on a phone', 'src/data/shell-windows.js', "  Object.freeze({ app: 'sign-out', text: 'controls.sign_out', iron: 'account.sign_out', glyph: 'uiDoor' }),\n", ''],
  ['PH-11 the phone\'s routes show on a desktop', 'src/styles/windows.css', '.hw-phone-only, .hw-char-invite { display: none; }', '.hw-phone-only { display: block; } .hw-char-invite { display: none; }'],
  ['PH-12 no Invite on the other hero', 'src/shell/windows/characters.js', "prop(inv, 'hidden', !can);", "prop(inv, 'hidden', true);"],
  ['PH-12 the sheet still says right-click', 'src/shell/windows/characters.js', 'partiesLine(inParty, peers.length, !!(ctx.isPhone && ctx.isPhone()),', 'partiesLine(inParty, peers.length, false,'],
  ['PH-12 a phone gets the desktop\'s right-click tooltip', 'src/shell/windows/characters.js', "'title', partiesTip(!!(ctx.isPhone && ctx.isPhone()),", "'title', partiesTip(false,"],
  ['PH-13 no page press', 'src/shell/widgets/action-bar.js', "    prop(press, 'hidden', !over);\n", ''],
  ['PH-13 the page press goes nowhere', 'src/shell/widgets/action-bar.js', "  grid.scrollLeft = atEnd(grid) ? 0 : grid.scrollWidth;\n", ''],
  ['PH-13 the chat\'s box starts below the screen', 'src/styles/hunt.css', '  .hs-win[data-hs-win="chat"] .hc-chat { flex: 1; min-height: 0; }\n', '  .hs-win[data-hs-win="chat"] .hc-chat { min-height: 520px; }\n'],
  ['PH-13 the icon\'s tooltip stays on a tapped sheet', 'src/styles/shell.css', '  .hs-win-head .hs-key, .hs-launch::before { display: none; }\n', '  .hs-win-head .hs-key { display: none; }\n'],
  ['PH-14 a held icon says nothing', 'src/shell/launcher-names.js', 'swallow = true; show(icon); }', 'swallow = true; }'],
  ['PH-14 letting go of a held icon opens it', 'src/shell/launcher-names.js', "function onClick(e) { if (swallow && ", "function onClick(e) { if (false && "],
  ['PH-14 the key chips stay on touch', 'src/styles/shell.css', ':root.is-touch .hs-win-head .hs-key, :root.is-touch .hs-launch::before { display: none; }', ':root.is-touch .hs-launch::before { display: none; }'],
  ['PH-14 a grey button says nothing', 'src/shell/off-why.js', "if (words) show(b, words); else hide();", "hide();"],
  ['PH-14 a first tap in a hunt opens the settings', 'src/shell/widgets/action-bar.js', 'if (press.touch && !press.stood && ', 'if (false && '],
  ['PH-14 a tapped ability is never put away', 'src/shell/widgets/action-bar.js', "if (!li.contains(e.target)) hideTip(el); }", '}'],
  ['PH-14 a slot\'s sheet does not say why', 'src/shell/windows/configure-action.js', "text(root.querySelector('.ca-why'), fireWhy ? fireWhy.text : '');", ''],
  ['PH-14 her board does not say why while it is loaded', 'src/shell/windows/tally.js', "const why = !sc.board ? '' : st.away ? t('tally.board_hunting') : takeWhyOf(tally, st.away, suggest);", "const why = !sc.board ? '' : takeWhyOf(tally, st.away, suggest);"],
  ['PH-13 the bar ends in half a slot', 'src/shell/widgets/action-bar.js', "style(grid, 'clip-path', cut ?", "style(grid, 'clip-path', false ?"],
  ['PH-15 a sliver of card stays under a tall alert', 'src/styles/shell.css', '  .hs-widget.is-hunt-topbar.is-short-room > .hs-pointer { display: none; }\n', ''],
  ['PH-6 a press on a folded card\'s tab opens nothing on a return', 'src/shell/coach-rest.js', 'pressed = openedBy(cs, card);', 'pressed = false;'],
  ['PH-15 every alert stacks on a phone', 'src/styles/windows.css', '  .hw-alert-list > .hw-alert:not(:first-child) { display: none; }\n', ''],
  ['PH-15 the alert is see-through', 'src/styles/windows.css', 'padding: 0 0 0 10px; background: var(--bg-2); }', 'padding: 0 0 0 10px; }'],
  ['PH-15 nothing counts the alerts behind', 'src/styles/windows.css', '  .hw-alerts-more:not(:empty) { display: block; }\n', ''],
  ['PH-15 the card runs under the alert', 'src/shell/shell.js', "const shared = alert && (w.matches('.is-hunt-topbar') || beside) ? at.top - 8 : floor;", 'const shared = floor;'],
  ['PH-15 the town\'s card hangs on the hero', 'src/styles/shell.css', '  .hs-launchers > .hs-pointer { left: auto; right: calc(100vw - 268px); }\n', ''],
  ['PH-16 the world waits in silence', 'src/app/world-pane.js', 'statusEl.textContent = loadingWords(connection.state(), Date.now() - waitFrom, firstWords);', 'statusEl.textContent = firstWords;'],
  ['PH-16 no connection line', 'src/app/boot.js', "mountConnectionLine(doc, undefined, { words: (s) => lostWords(s, online(), site.last()), ask: (s) => (s === 'lost' && online() ? site.get(false) : null) }), ", ''],
  ['PH-16 the connection line never clears', 'src/net/connection.js', "    line.hidden = s === 'ok';\n", '    if (s !== \'ok\') line.hidden = false;\n'],
  ['PH-16 a leave with no answer stays on "Leaving"', 'src/shell/widgets/hunt-topbar.js', "return t(waitedMs >= WAIT_WORDS_MS ? LEAVE_WAIT.slow : LEAVING", "return t(LEAVING"],
  ['PH-16 a leave does not know the connection went', 'src/shell/widgets/hunt-topbar.js', "  if (state === 'lost') return t(LEAVE_WAIT.lost);\n", ''],
  ['PH-16 the analyzer lies on a counting leave\'s why', 'src/styles/shell.css', '.hs-widget.is-hunt-topbar:has(.ht-why:not([hidden])) { z-index: 1; }', ''],
  ['PH-16 a leave is said to wait for the fight', 'src/data/text/hud.js', "leave_why: 'The hunt continues until then.'", "leave_why: 'Leaves after the current fight'"],
  ['PH-16 a counting leave does not say why', 'src/shell/widgets/hunt-topbar.js', "if (why) prop(why, 'hidden', over || !!train || !cd || cd.phase !== 'counting');", ''],
  ['PH-17 the email box throws the keyboard up', 'src/app/sign-in.js', "if (!win || !win.matchMedia('(pointer: coarse), ' + MOBILE_QUERY).matches) input.focus();", 'input.focus();'],
  ['PH-17 a desktop loses its focus', 'src/app/sign-in.js', "if (!win || !win.matchMedia('(pointer: coarse), ' + MOBILE_QUERY).matches) input.focus();", 'void win;'],
  ['PH-17 the links are 24 px', 'src/styles/app.css', '  .auth-link { min-height: var(--tap); padding: 0 8px; }\n', ''],
  ['PH-18 a card stands in the sheet again', 'src/styles/shell.css', '  .hs-win:not(.is-modal) > .hs-win-coach > .hs-pointer { position: absolute; margin: 0; top: 10px; left: calc(min(400px, 48vw) + 5px - 100vw); }\n', ''],
  ['PH-18 the note stands over the ground the card names', 'src/styles/shell.css', '  [data-hs-win="hunts"]:has(.hs-win-coach .hs-pointer) .hw-hunts-now { display: none; }\n', '  [data-hs-win="hunts"]:has(.hs-win-coach .hs-pointer) .hw-hunts-now { min-height: 120px; }\n'],
  ['PH-18 Got it keeps a new hero\'s next step back', 'src/shell/launcher-coach.js', '    if (!firstHourOf(cs) && !firstTownOf(cs) && (!live', '    if (!firstHourOf(cs) && (!live'],
  ['PH-18 the coach foot shares the title row again', 'src/styles/shell.css', '  :is(.hs-launchers, .hs-win-coach, .hs-widget.is-hunt-topbar) > .hs-pointer:not(.is-min) > .hs-coach-foot { grid-area: 3 / 1 / 4 / 3; margin: 0; white-space: normal; }\n  :is(.hs-launchers, .hs-win-coach, .hs-widget.is-hunt-topbar) > .hs-pointer:not(.is-min) > .hs-coach-foot > :is(.hs-coach-got, .hs-coach-off) { min-height: 40px; }\n  :is(.hs-launchers, .hs-win-coach, .hs-widget.is-hunt-topbar) > .hs-pointer:not(.is-min):has(> .hs-coach-foot) > .hs-coach-min { grid-area: 3 / 3; }\n  :is(.hs-launchers, .hs-win-coach, .hs-widget.is-hunt-topbar) > .hs-pointer:not(.is-min):has(> .hs-coach-foot) > .hs-coach-title { grid-area: 1 / 1 / 2 / -1; padding-right: 8px; line-height: 1.05; }\n', ''],
  ['PH-19 Summary and Leave stay 7 px apart', 'src/styles/hunt.css', '  .ht-bar [data-hs-act="leave"] { margin-left: 10px; }\n', ''],
  ['PH-19 the folded card lies on the Details close', 'src/styles/hunt.css', '.app:has(.hs-widget.is-analyzer) .hs-widget.is-hunt-topbar > .hs-pointer { display: none; }', '.app:has(.hs-widget.is-analyzer) .hs-widget.is-hunt-topbar > .hs-pointer:not(.is-min) { display: none; }'],
  ['PH-20 the party\'s presses run off the sheet', 'src/styles/windows.css', '  .hw-party-acts { flex-wrap: wrap; }\n', '  .hw-party-acts { flex-wrap: nowrap; min-width: 460px; }\n'],
  ['PH-20 Disband goes on one tap', 'src/shell/widgets/party-panel.js', '    if (!sc.disbandArmed) {', 'if (false) {'],
  ['PH-21 a tip for an item nobody pressed', 'src/shell/windows/item-tip.js', '  if (touch && !(pressed && anchor.contains(pressed))) return;\n', ''],
  ['PH-21 the tip lies on the sheet', 'src/shell/windows/item-tip.js', "const r = ((touch && anchor.closest('.hs-win')) || anchor).getBoundingClientRect();", 'const r = anchor.getBoundingClientRect();'],
  ['PH-21 a mouseout puts the tip away', 'src/shell/windows/item-tip.js', '  if (touching(doc) && !byPress) return;\n', ''],
  ['PH-22 Back to sign in falls off the screen', 'src/styles/app.css', '  .auth-card[data-auth="create"] { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 6px 10px; }\n', ''],
  ['PH-22 How you fight loses its height', 'src/styles/app.css', 'overflow-y: auto; overscroll-behavior: contain; }\n  .auth-card.is-create .auth-message:empty', 'overflow-y: auto; overscroll-behavior: contain; max-height: 120px; }\n  .auth-card.is-create .auth-message:empty'],
  ['PH-23 Refresh is cut in half', 'src/styles/market.css', '  .hw-mk-refresh { position: absolute; top: calc(100% + 6px); left: 0; margin: 0; }\n', ''],
  ['PH-23 Refresh lies on Browse', 'src/styles/market.css', '  .hw-mk-refresh { position: absolute; top: calc(100% + 6px); left: 0; margin: 0; }\n', '  .hw-mk-refresh { position: absolute; top: 0; left: 0; margin: 0; }\n'],
  ['PH-23 the tabs stand on one row whatever their words', 'src/styles/market.css', '  .hw-mk > .hw-tabs { flex-wrap: wrap; }\n', ''],
  ['PH-23 the sell sheet keeps its purse and tabs', 'src/styles/market.css', '  .hw-mk:has(.hw-mk-sell.is-on.is-paged) > :is(.hw-mk-greet, .hw-tabs) { display: none; }\n', ''],
  ['PH-23 what it would fetch comes first', 'src/styles/market.css', '  .hw-mk-sell .hw-mk-facts { order: 1; }\n', '  .hw-mk-sell .hw-mk-facts { order: -1; min-height: 80px; }\n'],
  ['PH-23 Sort is cut at the sheet\'s edge', 'src/styles/windows.css', '  .hw-find .hw-search { flex: 1 1 0; min-width: 0; }\n', '  .hw-find .hw-search { flex: none; width: 260px; }\n'],
  ['PH-24 the menu\'s Invite is silent until the answer', 'src/shell/context-menu.js', "        say(t('shell.sending'));\n", ''],
  ['PH-24 no invite in the Party window','src/shell/windows/party.js', "cls(root.querySelector('.hw-invite-name'), 'is-on', true);", ''],
  ['PH-24 the inviter is told nothing', 'src/shell/windows/party.js', "(r) => { done(); return invitedWords(ctx.account, cs, inviteeName(r, own || name), !!own || uiIron(ctx.doc)); }", "(r) => { done(); return ''; }"],
  ['PH-24 no toast beside a sheet', 'src/styles/hunt.css', '  :root:has(.hs-win:not(.is-modal):not(.is-leaving)) .hs-widget.is-alerts { transform: translateX(calc(-1 * min(400px, 48vw) - 8px)); }\n', ''],
  ['PH-24 the red count says nothing', 'src/shell/windows/characters.js', "text(li.querySelector('.hw-char-waits'), wait ? wait.text : '');", ''],
  ['PH-24 Expand below the Storage fold on a phone', 'src/styles/windows.css', '  .hw-store > :is(.hw-store-note, .hw-store-do, .hw-store-more) { order: 2; }\n', '  .hw-store > :is(.hw-store-note, .hw-store-more) { order: 2; }\n  .hw-store > .hw-store-do { order: 5; }\n'],
  ['PH-24 Storage tells a thumb to shift-press', 'src/shell/windows/storage.js', "(keylessOn(ctx) ? t(all ? 'bag.store_help_touch_all' : 'bag.store_help_touch') : ", '(false ? "" : '],
  ['PH-24 the sheet\'s presses stay 30 px', 'src/styles/windows.css', '  .hs-win .hh-tool, .hs-win .hh-select, .hs-win .hh-seg, .hs-win .hh-num, .hs-win .hw-search, .hs-win .hf-name, .hs-win .hcl-field, .hs-win .hcl-check, .hs-win .hr-who, .hs-win .st-search, .hs-win .hs-close { min-height: 40px; }\n', ''],
  ['PH-24 the town card lies over the invite beside a sheet', 'src/shell/shell.js', "(w.matches('.is-hunt-topbar') || beside) ? at.top - 8", "w.matches('.is-hunt-topbar') ? at.top - 8"],
  ["PH-24 a window card's foot stays 24 px", 'src/styles/shell.css', '> .hs-coach-foot > :is(.hs-coach-got, .hs-coach-off) { min-height: 40px; }', '> .hs-coach-foot > :is(.hs-coach-got, .hs-coach-off) { min-height: 24px; }'],
  ['PH-25 a ground\'s page keeps its frame and padding', 'src/styles/windows.css', '  [data-hs-win="hunts"]:has(.is-paged) .hs-win-body { padding: 0; }\n', '  [data-hs-win="hunts"]:has(.is-paged) .hw-hd-page { max-height: 104px; }\n'],
  /* the place's row is in the top bar (UI audit #10), so a sheet in town starts under the icon row with no rule of its own: put back
     over the World, the row pushes every sheet in town 50 px down */
  ['PH-25 the place\'s row is back over the World', 'src/app/world-pane.js', '  if (placeSlot) placeSlot.replaceChildren(chrome);\n', ''],
  ['PH-25 a ground\'s page has no way back in the sheet\'s head','src/shell/windows/hunts.js', "renderHunts.inner = (ctx, body) => (ctx.isPhone() && body.querySelector('.is-paged') ? 'back' : null);", 'renderHunts.inner = () => null;'],
  ['PH-25 the line beside Enter stands in a column', 'src/styles/windows.css', ".hw-enter-holds:not([hidden]) { flex: 1 0 100%;", ".hw-enter-holds:not([hidden]) { flex: 0 0 120px;"],
  ['PH-25 mid-hunt the way back is off', 'src/shell/window-head.js', "  attr(back, 'hidden', !(inner || to));", "  attr(back, 'hidden', true);"],
  ['PH-26 the switch\'s span widens the fold and the close', 'src/styles/hunt.css', '  .ha-analyzer .ha-scope { grid-area: 2 / 1 / 3 / -1; justify-self: end; margin-bottom: 0; }\n', '  .ha-analyzer .ha-scope { grid-area: 2 / 2 / 3 / 4; justify-self: end; margin-bottom: 0; }\n'],
  ['PH-26 the panel is too narrow for its tabs', 'src/styles/hunt.css', 'column-gap: 2px; width: min(376px, calc(100vw - 232px));', 'column-gap: 2px; width: 300px;'],
  ['PH-26 a hero alone keeps the switch', 'src/styles/hunt.css', '  .ha-analyzer.is-alone .ha-scope { display: none; }\n', ''],
  ['PH-26 a party loses the switch', 'src/shell/widgets/analyzer.js', "cls(panel, 'is-alone', !crew || crew.members.length < 2);", "cls(panel, 'is-alone', true);"],
  ['PH-27 the presses keep a column down the card', 'src/styles/shell.css', '  .hs-pointer:not(.is-min) > .hs-coach-min { position: static; grid-area: 1 / 3; width: 40px; height: 40px; }\n', '  .hs-pointer:not(.is-min) > .hs-coach-min { position: absolute; top: 0; right: 0; width: 44px; height: 44px; }\n  .hs-pointer:not(.is-min) { padding-right: 48px !important; }\n'],
  ['PH-27 the town\'s card stays narrow', 'src/styles/shell.css', '{ width: min(340px, calc(50vw - 56px)); right: calc(100vw - 8px - min(340px, calc(50vw - 56px))); }', '{ width: 200px; }'],
  ['PH-27 a wrapped title leaves its last word alone', 'src/render/format.js', '.split(/ +/).length >= 3 ? t.replace(', '.split(/ +/).length >= 99 ? t.replace('],
  ['PH-27 the open card draws its title unglued', 'src/shell/launcher-coach.js', ">' + esc(keepLastWords(card.title)) + '</b>", ">' + esc(card.title) + '</b>"],
  ['PH-27 the words under the hunt bar set at 1.3','src/styles/shell.css', '  .hs-widget.is-hunt-topbar > .hs-pointer:not(.is-min):has(> .hs-coach-foot) > .hs-coach-text { line-height: 1.25; }\n', ''],
  ['PH-27 the card under the hunt bar keeps its presses on the title\'s row', 'src/styles/shell.css', '  :is(.hs-launchers, .hs-win-coach, .hs-widget.is-hunt-topbar) > .hs-pointer:not(.is-min):has(> .hs-coach-foot) { padding: 0 0 0 12px; }\n  :is(.hs-launchers, .hs-win-coach, .hs-widget.is-hunt-topbar) > .hs-pointer:not(.is-min) > .hs-coach-foot { grid-area: 3 / 1 / 4 / 3; margin: 0; white-space: normal; }\n  :is(.hs-launchers, .hs-win-coach, .hs-widget.is-hunt-topbar) > .hs-pointer:not(.is-min) > .hs-coach-foot > :is(.hs-coach-got, .hs-coach-off) { min-height: 40px; }\n  :is(.hs-launchers, .hs-win-coach, .hs-widget.is-hunt-topbar) > .hs-pointer:not(.is-min):has(> .hs-coach-foot) > .hs-coach-min { grid-area: 3 / 3; }\n  :is(.hs-launchers, .hs-win-coach, .hs-widget.is-hunt-topbar) > .hs-pointer:not(.is-min):has(> .hs-coach-foot) > .hs-coach-title { grid-area: 1 / 1 / 2 / -1; padding-right: 8px; line-height: 1.05; }\n', '  :is(.hs-launchers, .hs-win-coach) > .hs-pointer:not(.is-min):has(> .hs-coach-foot) { padding: 0 0 0 12px; }\n  :is(.hs-launchers, .hs-win-coach) > .hs-pointer:not(.is-min) > .hs-coach-foot { grid-area: 3 / 1 / 4 / 3; margin: 0; white-space: normal; }\n  :is(.hs-launchers, .hs-win-coach) > .hs-pointer:not(.is-min) > .hs-coach-foot > :is(.hs-coach-got, .hs-coach-off) { min-height: 40px; }\n  :is(.hs-launchers, .hs-win-coach) > .hs-pointer:not(.is-min):has(> .hs-coach-foot) > .hs-coach-min { grid-area: 3 / 3; }\n  :is(.hs-launchers, .hs-win-coach) > .hs-pointer:not(.is-min):has(> .hs-coach-foot) > .hs-coach-title { grid-area: 1 / 1 / 2 / -1; padding-right: 8px; line-height: 1.05; }\n'],
  ['PH-27 the card under the hunt bar stays narrow', 'src/styles/shell.css', '  .hs-widget.is-hunt-topbar > .hs-pointer:not(.is-min) { width: min(320px, 100%); }\n', '  .hs-widget.is-hunt-topbar > .hs-pointer:not(.is-min) { width: min(200px, 100%); }\n'],
  ['PH-27 no tip says the words go on', 'src/styles/shell.css', 'linear-gradient(to bottom left, var(--gold-2) 50%, transparent 50%) no-repeat right 7px bottom 2px / 5px 6px,\n      linear-gradient(to bottom right, var(--gold-2) 50%, transparent 50%) no-repeat right 2px bottom 2px / 5px 6px;', 'none;'],
  ['PH-7 the ring\'s XP grows past the disc', 'src/styles/hunt.css', '.hb-read, .hb-socket-k, .hb-xp { font-size-adjust: var(--f-ui-aspect); }', '.hb-xp { font-size-adjust: .7; }'],
  ['PH-26 a wide font pans the tabs', 'src/styles/hunt.css', '  .ha-analyzer .ha-tabs .ha-tab { font-size-adjust: var(--f-ui-aspect); }\n', ''],
  ['PH-27 a wide font cuts a card', 'src/styles/shell.css', '  .hs-pointer:not(.is-min) > .hs-coach-text { font-size-adjust: var(--f-ui-aspect); }\n', ''],
  /* RETIRED 2026-11-21 (FB-5, run 44959863591): "a wide font cuts How you fight". Since D-1's six cards the ways run on in a scrolled step with
     its cue, so a wider font lengthens the scroll and cuts nothing. Measured at twice the English (HOW_TWICE): the first way ends 139 px (667x375)
     and 154 px (844x390) above the step's foot with or without the rule, and the lead 59 and 74 px, of which the wide font takes 19. No rule here
     reads the font's width any more; PH-7, PH-26 and PH-27 keep their own font-size-adjust lines. */
  ['PH-27 the card in the middle is held to one line', 'src/styles/shell.css', 'width: min(400px, 80vw); max-height: none;', 'width: min(400px, 80vw); max-height: 60px;'],
  ['PH-27 the card in the middle starts too low on a phone', 'src/styles/shell.css', 'is-middle.is-middle:not(.is-min) { inset-block-start: 88px; }', 'is-middle.is-middle:not(.is-min) { inset-block-start: 260px; }'],
  ['PH-27 the tip never goes', 'src/styles/shell.css', "  .hs-pointer:not(.is-min) > .hs-coach-text::after { content: ''; display: block; height: .5lh; margin: -.5lh -14px 0 0; background: var(--bg-2); }\n", ''],
  ['PH-28 the lead stays in the column', 'src/styles/app.css', '  .hero-how-lead { position: absolute; left: 0; top: 66px; width: 200px; margin: 0; line-height: 1.3; }\n', ''],
  /* the rule is three short rows since the iron play-test (P1-4), so the lead is moved further down to run past the step */
  ['PH-28 the longer lead runs past the step', 'src/styles/app.css', '  .hero-how-lead { position: absolute; left: 0; top: 66px; width: 200px;', '  .hero-how-lead { position: absolute; left: 0; top: 170px; width: 150px;'],
  ['PH-28 the lead lies on the name\'s field', 'src/styles/app.css', '  .hero-how-lead { position: absolute; left: 0; top: 66px;', '  .hero-how-lead { position: absolute; left: 0; top: 42px;'],
  ['PH-28 a refusal pushes Enter town off the screen', 'src/styles/app.css', '  .auth-card.is-create:has(.auth-message:not(:empty)) .hero-body { height: min(calc(100vh - 176px), 246px); }\n', ''],
  ['PH-28 nothing says the column runs on', 'src/app/hero-create.js', '    if (more.hidden !== hide) more.hidden = hide;\n', ''],
  ['PH-29 a hero alone keeps the panel open', 'src/data/hud-widgets.js', "phone: Object.freeze({ dx: 4, dy: 4, folded: 'always' }),", 'phone: Object.freeze({ dx: 4, dy: 4 }),'],
  ['PH-29 a party\'s panel starts open', 'src/data/hud-widgets.js', "phone: Object.freeze({ dx: 4, dy: 4, folded: 'always' }),", "phone: Object.freeze({ dx: 4, dy: 4, folded: 'alone' }),"],
  ['PH-29 a folded panel keeps its empty box', 'src/shell/shell.js', "el.style.setProperty('--hs-min-w', L.folded ? '' : row.min[0] + 'px');", "el.style.setProperty('--hs-min-w', row.min[0] + 'px');"],
  ['PH-29 a wide desktop folds a lone hero\'s panel', 'src/data/hud-widgets.js', "folded: 'narrow-alone',", "folded: 'alone',"],
  ['PH-30 More slots stays 24 px', 'src/styles/hunt.css', 'align-self: center; width: 36px; height: 74px;', 'align-self: center; width: 24px; height: 74px;'],
  ['PH-30 the setup\'s name stays a line of text', 'src/styles/hunt.css', '  .hb-set .hs-name { width: 100%; height: 100%; }\n', ''],
  ['PH-30 the name runs under its neighbour', 'src/styles/hunt.css', '  .hb-set { grid-area: set; align-self: stretch;', '  .hb-set { grid-area: set; align-self: stretch; min-width: 90px;'],
  ['PH-30 the name reads Pre...', 'src/styles/hunt.css', '  .hb-set .hs-name-t { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; white-space: normal; overflow-wrap: anywhere; }\n', ''],
  ['PH-32 the hall\'s door stands under what wins, a screen below its head', 'src/shell/windows/boss-hall-pane.js', '\'<p class="hw-call-line"></p><p class="hw-before-line is-short hw-hall-food" hidden></p>\'', '\'<p class="hw-call-line"></p><p class="hs-note hw-hall-bars" hidden></p><ul class="hw-before hw-hall-tips"></ul><p class="hw-before-line is-short hw-hall-food" hidden></p>\''],
  ['PH-31 the form\'s words stay after Create account', 'src/styles/app.css', '.auth-card.is-sent .auth-lead { display: none; }\n', ''],
  ['PH-6 the coach is capped on a desktop too', 'src/styles/shell.css', '.is-coach-docked > .hs-launchers > .hs-pointer:not(.is-min) { display: flex; flex-direction: column; box-sizing: border-box; max-height: var(--coach-h); }', '.is-coach-docked > .hs-launchers > .hs-pointer:not(.is-min) { display: flex; flex-direction: column; box-sizing: border-box; max-height: 200px; }'],
  ['PH-33 the bar keeps its full width beside a town sheet', 'src/styles/hunt.css', '  #panel-world:has(.hs-win:not(.is-modal):not(.is-leaving)) .hb-bar { max-width: calc(100vw - min(400px, 48vw) - 40px); }\n', ''],
  ['PH-33 the hub and the fight panel stay beside a town sheet', 'src/styles/hunt.css', '  #panel-world:has(.hs-win:not(.is-modal):not(.is-leaving)) :is(.hb-hub, .hb-plaque) { display: none; }\n', ''],
  ['PH-34 the phone list rests part-way into a line', 'src/styles/windows.css', '  .hw-hunt-list { flex: 1 1 auto; scroll-snap-type: y mandatory; }', '  .hw-hunt-list { flex: 1 1 auto; }'],
  ['PH-34 the phone lines keep the desktop\'s height', 'src/styles/windows.css', '  .hw-hunt-main { flex-direction: row; flex-wrap: wrap; align-items: baseline; gap: 0 8px; line-height: 1.15; }\n', ''],
  ['PH-35 the foot of the bag runs under the fold of a phone', 'src/styles/windows.css', '  #panel-world:not([data-scene="hunt"]) [data-hs-win="inventory"] .hw-inv:not(:has(.hw-pick.is-on)) > .hw-inv-foot { position: sticky; bottom: -10px; z-index: 1; margin: 8px -10px -10px; padding: 6px 10px 8px; background: var(--bg-1); }\n', ''],
  ['PH-41 a phone with a hover shows a key under every window in the Town sheet', 'src/styles/shell.css', '  .hs-launch-key { display: none; }\n', ''],
  ['PH-41 Settings lists the Controls page on a phone', 'src/shell/settings-model.js', "  if (row.type === 'hotkey' && keylessOn(ctx)) return false;\n", ''],
  ['PH-41 a phone\'s help line names its shortcut','src/shell/window-head.js', 'headHtml(row, ctx.glyphs, keylessOn(ctx))', "headHtml(row, ctx.glyphs, ctx.doc.documentElement.classList.contains('is-touch'))"],
  ['PH-42 the bought hours stand over every job', 'src/shell/windows/work.js', "cls(root.querySelector('.hw-jobs'), 'is-spent', !!day && leftMs <= 0);", "cls(root.querySelector('.hw-jobs'), 'is-spent', true);"],
  ['PH-42 a spent day keeps the block at the list\'s foot', 'src/shell/windows/work.js', "cls(root.querySelector('.hw-jobs'), 'is-spent', !!day && leftMs <= 0);", "cls(root.querySelector('.hw-jobs'), 'is-spent', false);"],
  ['PH-42 a press on an off Start leaves the old answer on the line', 'src/shell/windows/work.js', "renderWork.events = Object.freeze(['pointerdown']);\n", ''],
  ['PH-42 a strip past its edge has no more press', 'src/shell/windows/work-jobs.js', '  catsCue(pane);\n', ''],
  ['PH-42 no back press once the strip is scrolled', 'src/shell/windows/work-cats-cue.js', " prop(back, 'hidden', !(strip.scrollLeft > 1));", ''],
  ['PH-42 the more press is a sliver', 'src/styles/work.css', 'z-index: 1; min-width: 40px; min-height: 40px; padding: 0;', 'z-index: 1; min-width: 16px; min-height: 40px; padding: 0;'],
  ['PH-42 out hunting the card keeps the list\'s room', 'src/styles/work.css', '  .hs-win .hw-jobs.is-out:not(.is-spent) .hw-jobs-side { display: none; }\n', ''],
  ['PH-42 out hunting the day line keeps its two rows', 'src/styles/work.css', '  .hs-win .hw-jobs.is-out:not(.is-spent) > .hw-jobs-now { display: none; }\n', ''],
  ['PH-42 the last job cuts the work day', 'src/styles/work.css', '  .hs-win .hw-jobs-now:not(.is-on) > .hw-work-day { flex: 0 0 auto; max-width: 100%; }\n', '  .hs-win .hw-jobs-now:not(.is-on) > .hw-work-day { flex: 0 0 auto; max-width: 60px; white-space: nowrap; }\n'],
  ['PH-42 the day line and the why each keep a row over the jobs', 'src/styles/work.css', '  .hs-win .hw-trade-list > .hw-tabs { margin-bottom: 2px; }\n  .hs-win .hw-jobs > .hw-jobs-now { height: 44px; box-sizing: border-box; margin-bottom: 2px; padding-top: 2px; padding-bottom: 2px; }\n  .hs-win .hw-jobs > .hw-jobs-why { position: absolute; top: 23px;', '  .hs-win .hw-jobs > .hw-jobs-now { height: 84px; box-sizing: border-box; margin-bottom: 4px; }\n  .hs-win .hw-jobs > .hw-jobs-why { position: static; top: 23px;'],
  ['PH-43 the chat box gives its placeholder no room', 'src/styles/hunt.css', '.hc-field { flex: 1 1 200px;', '.hc-field { flex: 1;'],
  ['PH-43 the hero name hint runs past its box', 'src/data/text/heroes.js', "create_name_hint: '3 to 20 characters',", "create_name_hint: '3 to 20 letters or numbers',"],
  ['PH-33 the widget keeps its 320 px floor beside a sheet', 'src/styles/hunt.css', '  #panel-world:has(.hs-win:not(.is-modal):not(.is-leaving)) .hs-widget.is-action-bar { min-width: 0; }\n', ''],
  /* QA pass 16 */
  ['PH-44 the off Equip\'s why stands under the pinned line', 'src/shell/windows/inventory/grid.js', "'</button>'\n    /* why its press is off", "'</button></div>'\n    /* why its press is off"],
  ['PH-45 a new hero\'s own juice is struck in town', 'src/shell/action-facts.js', "      if (!hero && !packed && laterOfKind(sl, set)) return", "      if (false) return"],
  ['PH-45 the town\'s food price wears a sign', 'src/shell/widgets/vitals-hub.js', "t('hud.food_store', { price: gold(store.price) })", "(huntBagOf(cs) ? '' : '~') + t('hud.food_store', { price: gold(store.price) })"],
  /* the fast-forward playtest */
  ['PH-46 the bag\'s foot stays stuck over a picked item\'s Equip', 'src/styles/windows.css', '[data-hs-win="inventory"] .hw-inv:not(:has(.hw-pick.is-on)) > .hw-inv-foot { position: sticky;', '[data-hs-win="inventory"] .hw-inv > .hw-inv-foot { position: sticky;'],
  ['PH-47 the Shop\'s answer sticks over the list on a phone', 'src/styles/windows.css', '  [data-hs-win="shop"] .hs-win-body { display: flex; flex-flow: column; overflow: hidden; }\n', ''],
  ['PH-48 six Character tabs keep one row', 'src/styles/character.css', '  .hw-cs > .hw-tabs { flex-wrap: wrap; }\n  .hw-cs > .hw-tabs:not(:has(> .hw-tab[hidden])) { display: grid; grid-template-columns: repeat(3, 1fr); }\n', ''],
  /* the critic audit 2026-12-11 (phone, 750x342) */
  ['PH-49 Details stops over the action bar', 'src/shell/hud-room.js', 'hud.row(idOf(e)).overBar ? [] : bars', 'bars'],
  ['PH-49 the bar stays whole under open Details', 'src/styles/hunt.css', '  #panel-world:has(.hs-widget.is-analyzer:not(.is-folded)) :is(.hb-hub, .hb-plaque) { display: none; }\n', ''],
  ['PH-49 a sheet in a hunt ends over the bar', 'src/shell/shell.js', 'const bars = phoneMq.matches ? [] : shown', 'const bars = phoneMq.matches && !hunting ? [] : shown'],
  ['PH-48 the Character tabs are 40 px', 'src/styles/character.css', '.hw-tab { min-height: var(--tap);', '.hw-tab {'],
  ['PH-50 the price rides in the words\' scroll box', 'src/shell/time-offer-card.js', "+ '<span class=\"hs-coach-text\">' + esc(works ? t(iron ? 'coach.io_works' : 'coach.offer_works') : work ? t('coach.stamina_out') + ' ' + t('coach.offer') : goldFirstWords(cs) || t('coach.offer'))", "+ '<span class=\"hs-coach-text\">' + esc(works ? t(iron ? 'coach.io_works' : 'coach.offer_works') : work ? t('coach.stamina_out') + ' ' + t('coach.offer') : goldFirstWords(cs) || t('coach.offer')) + (block ? '<small class=\"hs-coach-sub\">' + esc(block) + '</small>' : '')"],
  ['PH-50 the words stand their own height over the price', 'src/styles/shell.css', ':has(> .hs-coach-price) > .hs-coach-text { grid-area: 3 / 1 / 4 / -1; align-self: stretch; }', ':has(> .hs-coach-price) > .hs-coach-text { grid-area: 3 / 1 / 4 / -1; }'],
  ['PH-50 the price shares the words\' row', 'src/styles/shell.css', '  .hs-pointer.is-offer:not(.is-min) > .hs-coach-price { grid-area: 2 / 1 / 3 / -1;', '  .hs-pointer.is-offer:not(.is-min) > .hs-coach-price { grid-area: 3 / 1 / 4 / -1;'],
  /* PH-51, the lane's Details rule over the set's column: the bar over open Details keeps its clock and its three presses */
  ['PH-51 the hunt bar gives its clock up while Details shows', 'src/styles/hunt.css', '  .ht-bar.is-last > :is(.ht-ground, .ht-clock) { display: none; }', '  .ht-bar.is-last > :is(.ht-ground, .ht-clock), .app:has(.hs-widget.is-analyzer:not(.is-folded)) .ht-bar > .ht-clock { display: none; }'],
  ['PH-52 the colors are 16 px again', 'src/styles/app.css', '.hero-dye { width: 100%; height: 32px; }', '.hero-dye { width: 16px; height: 16px; }'],
  ['PH-52 Pick Colors before a weapon is an empty page', 'src/app/hero-create.js', "(set ? '' : t('heroes.colors_pick_first'))", "''"],
  ['PH-52 the next unlock shares the XP\'s line', 'src/styles/windows.css', '  .hw-trades .hw-skill-next { grid-column: 1 / -1; white-space: normal; }\n', ''],
  ['PH-52 the folded Depth Limit takes a row of its own', 'src/styles/windows.css', '.hw-limit-fold:not([hidden]) { display: block; }', '.hw-limit-fold:not([hidden]) { display: block; flex: 1 0 100%; }'],
  ['PH-52 the connection\'s line lies on the hunt bar', 'src/styles/app.css', '  body:has(.ht-bar .hh-intent-msg:not(:empty)) > .conn-line { top: 132px; }\n', ''],
  ['PH-52 nothing sent stays on the hunt bar', 'src/shell/widgets/hunt-topbar.js', "attr(msg, 'data-lost', null); text(msg, '');", "attr(msg, 'data-lost', null);"],
  ['PH-52 Town and Home are 30 px', 'src/styles/app.css', '  .char-place .world-scene { min-height: 40px;', '  .char-place .world-scene { min-height: 30px;'],
  ['PH-51 open Details rises over the hunt bar\'s foot', 'src/shell/widget-stack.js', '      const top = stackBelow(at, above, DOCK_EDGE);', '      const top = stackBelow(at, above, DOCK_EDGE) - 24;'],
];

async function main() {
  const at = process.argv.indexOf('--shots');
  const shots = at > 0 ? resolve(process.argv[at + 1] || 'phone-shots') : null;
  if (shots) await mkdir(shots, { recursive: true });
  /* --only PH-n: that rule's pages alone (a fast loop on one rule; the gate runs them all). */
  const oi = process.argv.indexOf('--only');
  const blocks = oi > 0 ? BLOCKS_OF[process.argv[oi + 1]] : null;
  if (oi > 0 && !blocks) { console.log('phone-touch: --only takes one of ' + Object.keys(BLOCKS_OF).join(' ')); process.exit(2); }
  if (!process.argv.includes('--mutate')) {
    const fails = await rules(null, shots, { blocks });
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'phone-touch: ' + fails.length + ' rule(s) RED' : 'phone-touch: the configure sheet scrolls with Save in reach, Hunt details toggles and the analyzer closes clear of the hunt bar, portrait asks to turn, Settings and the bag answer a thumb, a long coach ends above the action bar and never lies on the fight, the phone bar keeps every fight control in reach, the desktop bar keeps its 64 px icons, the stamina + buys at the server\'s quote' + (shots ? ' (shots in ' + shots + ')' : ''));
    process.exit(fails.length ? 1 : 0);
  }
  /* --mutate --only PH-n: that rule's own mutants over its own pages (the gate runs them all). */
  /* --shard=K/N: every Nth mutant from the Kth (tests/_mutant-shard.mjs), so N jobs hold every mutant once; then a gated push
     proves only the shard's mutants its diff touches (tools/lib/mutant-scope.mjs), the nightly all of them. */
  const shard = mutantShard('tests/phone-touch.mjs', MUTANTS);
  if (shard.harness) { console.log('  ✗ ' + shard.harness); process.exit(2); }
  if (shard.line) console.log(shard.line);
  const MINE = scopedMutants('tests/phone-touch.mjs', shard.list, { tag: shard.tag });
  if (!MINE.length) process.exit(0);
  const planted = oi > 0 ? MINE.filter(([name]) => name.split(' ')[0] === process.argv[oi + 1]) : MINE;
  const clean = await cleanControl(() => rules(null, null, { blocks }), { argv: controlArgv(), samePlain: !blocks });
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  /* A mutant is caught only by a NAMED rule (PH-n); a plant that does not parse, a page step that throws, or a line with no rule id
     ("PH [tag] console errors") is HARNESS, never a catch (tests/_mutant-verdict.mjs; lane/c-hollow-proofs-browser 2026-11-20: this
     loop scored ANY fail line as the catch). */
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to, only] of planted) {
    const text = await readFile(join(ROOT, file), 'utf8');
    if (text.split(from).length !== 2) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found once in ' + file); counts.harness++; continue; }
    const plant = { [file]: text.replace(from, to) };
    console.log(report(name, await judgePlanted(plant, () => rules(plant, null, { stopAtFirst: true, blocks: only || BLOCKS_OF[name.split(' ')[0]] })), counts));
  }
  console.log(exitOf(counts) ? 'phone-touch --mutate' + shard.tag + ': ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'phone-touch --mutate' + shard.tag + ': ' + planted.length + '/' + planted.length + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}

main();
