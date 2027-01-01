// ════════════════════════════════════════════════════════════════════════
// tools/lib/site-delivery.mjs — HOW THE SITE'S MODULES REACH A PLAYER: EACH ONE MINIFIED, THE GAME BUNDLED.
//
// The source is written to be read: 45% of its bytes are comments (architecture audit 2026-11-19, item 1), and the page
// asked for some 600 files one by one (item 5). tools/build-site.mjs publishes the site through these two steps; the
// repository, the tests and the test servers keep the source as written (tests/_client-harness.mjs and
// tools/qa/local-world.mjs serve the source; `local-world --site _site` serves this delivery).
//
//   minifyModules  every ES module of the site, one by one (esbuild transform), at TARGET. A classic script (no import or
//                  export: the platform scripts, the glyph atlas), src/vendor/ (pinned by name and sha384) and AS_IS stay
//                  byte for byte.
//   minifyStylesheet  every src/ stylesheet, comments and whitespace out, selectors narrowed, and nothing else (THE STYLESHEETS below).
//   bundleGame    the page's module graph from src/app/boot.js, with splitting: the sign-in half becomes boot.js and the
//                  chunks it imports, every literal import() becomes its own chunk under src/chunks/, and code two of them
//                  share is one chunk, so each module still runs once. RUNTIME_MODULES (a module imported by a URL built at
//                  run time) are entries too, at their own paths, sharing the same chunks. src/app/game-modules.js (the list
//                  boot.js preloads) stays its own file, written with the chunks behind the sign-in screen (what the entry's
//                  literal import()s reach, never a chunk only a runtime entry needs); play.html's preload block names the
//                  sign-in chunks.
//
// A RUNTIME ENTRY IS BUNDLED AFTER THE GAME HALF (lane/boot-path-diet, 2026-11-27). Each is loaded by a module of the game half,
// so the game half is always there before it. esbuild splits code by the set of entries that reach it, and an entry reaching
// some of the game half's modules cut its chunks in pieces (the hunt engine as a third entry: 25 files to the town became 31).
// So each runtime entry is bundled with an import of the game half first (RUNTIME_AFTER): every module of the game half is
// reached by it too, the game half's chunks stay whole, and the import is the page's own instance, already run.
// WHAT A MODULE IMPORTS FOR ITS EFFECT RUNS FIRST (Sentry 2026-12-24: "player-text: no row sinks.guide_drillmaster" on v0.3.43). A late
// surface's words join by `import '…/late/sinks.js'`, a bare import. esbuild carries a bare import to the ENTRY that reaches it, not to the
// chunk its importer lands in, so a chunk that reads a word while it loads ran before the chunk that adds it, and the words were blank for
// the session. bundleGame writes that import back on the importer's own chunk (`needs`); tools/build-site.mjs SITE-16 holds the served site to it.
//   moduleGraph    the static and dynamic imports of any set of served modules, read by esbuild's own parser (minified
//                  or not, comments never count): tools/build-site.mjs SITE-10 walks it.
//
// TARGET: the source needs nothing past ES2020 but import attributes (`{ with: { type: 'json' } }`; none today),
// which an es2020 target DROPS without a word (measured 2026-11-19). So SUPPORTED keeps them, and every module is minified
// twice, at TARGET and at esnext: a module whose two differ uses syntax the target lowers or drops, and the build is red
// with its name (build-site SITE-11) instead of serving it changed.
//
// import.meta.url inside a bundle is the CHUNK's address, not the module's: `new URL('./x.js', import.meta.url)` would
// point beside the chunk. Each bundled module's import.meta.url is therefore its own original address (at the chunk's own
// ?v=), written as a path from the site root that each output file fills in for its own folder.
// mutant-anchors: none — a library; its proofs are tools/build-site.mjs --selftest (SITE-10, SITE-11)
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join, posix, relative, sep } from 'node:path';
import { createRequire } from 'node:module';
import { stampModule } from './version-stamp.mjs';
import { narrowSheet } from './css-narrow.mjs';

export const TARGET = 'es2020';
export const SUPPORTED = Object.freeze({ 'import-attributes': true });
export const VENDOR = 'src/vendor/';
export const ENTRY = 'src/app/boot.js';
export const GAME_LIST = 'src/app/game-modules.js';
/** The new interface's first screens and HUD: boot.js awaits both on a computer before it mounts anything (iron/entry-door.js, iron-door.js). */
export const IRON_ENTRIES = Object.freeze(['src/app/iron/entry.js', 'src/shell/widgets/iron-hud.js']);
export const CHUNKS = 'src/chunks/';

/* Read as text, not run as a module: minifying it would change what its reader parses. */
export const AS_IS = Object.freeze({
  'src/build-info.js': "pages.yml and the release check read its version: '…' line; src/app/new-version.js fetches it as text",
});

/* A module imported at run time by a URL its importer builds (`import(new URL('./x.js', import.meta.url))`): no bundler can
   follow that, so each is an entry of the bundle at its own path and shares the bundle's chunks (one instance of every
   module). build-site SITE-11 holds this list to the source's `new URL('….js', import.meta.url)` loads, with RUNTIME_FILES. */
export const RUNTIME_MODULES = Object.freeze({
  'src/app/iron/entry.js': 'src/app/iron/entry-door.js imports the new interface\'s first screens by URL beside the game half while the switch is on (?ui=iron)',
  'src/app/hero-create.js': 'src/app/hero-create-door.js imports the creation step by URL the first time a player makes a hero (the town\'s boot path, 2026-12-24)',
  'src/shell/windows/game-master-body.js': 'src/shell/windows/game-master.js imports it by URL on the window\'s first open',
  'src/shell/notice-watch.js': 'src/shell/watch-doors.js imports the watch on the Game Master\'s notices by URL once the World is up',
  'src/shell/notice-bar.js': 'src/shell/notice-watch.js imports the bar by URL when the first notice waits; the Announce page shares it',
  'src/data/text/pt-BR/pack.js': 'src/data/gm-events.js names the Portuguese by URL, for game-master-events.js, read on the Events page\'s first Preview (src/app/in-language.js imports it by name)',
  'src/data/text/pl-PL/pack.js': 'src/data/gm-events.js names the Polish by URL, for game-master-events.js, read on the Events page\'s first Preview (src/app/in-polish.js imports it by name)',
  'src/shell/windows/account.js': 'src/shell/windows/account-door.js imports Your account (data copy, Delete account) by URL on its first open (lane/privacy-deletion)',
  'src/shell/windows/talents/iron.js': 'src/shell/windows/talents.js imports the new interface\'s Talents window by URL on its first open while the switch is on',
  'src/shell/windows/talents/index.js': 'src/shell/windows/talents.js imports the Talents window of a phone by URL on its first open',
  'src/shell/windows/your-first-rare.js': 'src/shell/first-rare-door.js imports Your First Rare by URL when a new account has one',
  'src/shell/windows/first-steps-done.js': 'src/shell/quest-card.js imports First Steps Complete by URL on the tutorial\'s last step, once an account',
  'src/shell/windows/daily.js': 'the Daily Reward window is imported by URL on its first open',
  'src/shell/death-replay-view.js': 'the hunt report imports a death\'s replay by URL on Watch Replay\'s first press',
  'src/shell/free-rares.js': 'src/shell/widgets/upgrade-line.js imports it by URL at its first read, right after the town stands: Item Details\' rules are 4 KB the first load does without',
  'src/shell/wear-room.js': 'src/shell/widgets/upgrade-line.js imports it by URL when Equip Upgrades meets a full bag (the 50-party audit, 2026-12-26)',
  'src/shell/equip-across.js': 'src/shell/company-chores.js imports it by URL when the Hunt Report\'s Equip has pieces to take from other heroes\' bags',
  'src/shell/make-room.js': 'src/shell/windows/company-pane.js imports it by URL when a start is refused for a full bag or would go with one nearly full (the 50-party audit, 2026-12-26)',
  'src/shell/calm-loops.js': 'src/shell/watch-doors.js imports the small fires\' stepping by URL once the shell stands: until then they only cost more',
  'src/shell/item-menu.js': 'src/shell/watch-doors.js imports the item menu by URL on the first right-click no window took',
  'src/shell/party-outfit.js': 'src/shell/coach-outfit.js imports the Shop\'s own plan by URL the first time a tip asks if the party has pieces to buy',
  'src/shell/windows/hearth-forge.js': 'the Great Hearth imports the Hearthforge tab by URL on its first open, while its switch is on',
  'src/shell/windows/wiki-body.js': 'src/shell/windows/wiki.js imports the Book (the Chronicle and the wiki) by URL on the window\'s first open (lane/set-reds-1202)',
  'src/shell/windows/book-iron/book.js': 'src/shell/windows/wiki.js imports the new interface\'s Book by URL on the window\'s first open while the switch is on',
  'src/shell/windows/farm-body.js': 'src/shell/windows/farm.js imports the Farm by URL on the window\'s first open (lane/set-reds-1202c)',
  'src/shell/windows/honor.js': 'src/shell/windows/honor-door.js imports the Leaderboards by URL on the window\'s first open (lane/qa10-confirm)',
  'src/shell/windows/hearth.js': 'src/shell/windows/hearth-door.js imports the Hearth panel (the company flame) by URL on the window\'s first open (lane/cloud-company-flame)',
  'src/shell/windows/world-boss-pane.js': 'src/shell/windows/boss-door.js imports the World Boss panel by URL while the account has the event',
  'src/shell/windows/market/index.js': 'src/shell/windows/market-door.js imports the Weighhouse by URL on the window\'s first open (lane/boot-doors)',
  'src/shell/windows/market/iron.js': 'src/shell/windows/market/index.js imports the Weighhouse of the new interface by URL when the window first opens under ?ui=iron',
  'src/shell/windows/tower.js': 'src/shell/windows/tower-door.js imports the Tower, the Hearth Chest and the Catacombs by URL on the window\'s first open (lane/boot-doors)',
  'src/shell/windows/action-iron/page.js': 'src/shell/windows/configure-action.js imports Configure Action by URL the first time it opens under ?ui=iron',
  'src/shell/windows/depth-guide.js': 'src/shell/windows/hunts-depth.js imports the Depth Guide by URL the first time it opens under ?ui=iron',
  'src/shell/windows/report-stage.js': 'src/shell/windows/hunt-summary-iron.js imports the Hunt Report\'s stage by URL with the first report under the new interface',
  'src/shell/windows/gift.js': 'src/shell/renderers.js imports the Christmas popup by URL the first time an account that may still pick stands in town, or on Choose under Outfit',
  'src/shell/windows/arena.js': 'src/shell/renderers.js imports the Arena by URL on the window\'s first open, and the fight\'s film with it (src/shell/arena-watch.js)',
  'src/shell/windows/trials.js': 'src/shell/windows/trials-door.js imports Boss Trials by URL on the window\'s first open',
  'src/shell/windows/trials-film.js': 'src/shell/windows/trials.js imports the film of a try by URL when Watch Fight is first pressed',
  'src/shell/windows/recruit.js': 'src/shell/renderers.js imports Recruit Heroes by URL on the window\'s first open (?ui=iron)',
  'src/shell/windows/all-heroes/index.js': 'src/shell/renderers.js imports All Heroes by URL on the window\'s first open (?ui=iron)',
  'src/shell/windows/cache.js': 'src/shell/renderers.js imports the Cache by URL on the window\'s first open (?ui=iron)',
  'src/shell/windows/quests.js': 'src/shell/windows/quests-door.js imports the Quests window by URL on its first open',
  'src/shell/windows/patch-notes.js': 'src/shell/windows/patch-notes-door.js imports Patch Notes by URL on the window\'s first open',
  'src/shell/windows/report-parchment.js': 'src/shell/rare-square.js imports the parchment and the wax by URL when the first unopened Rare waits; the stage shares it',
  'src/shell/tower-end-card.js': 'src/shell/windows/climb-card-door.js imports a climb\'s end card by URL when the hunt summary first shows a climb (lane/boot-doors)',
  'src/shell/windows/boss-call-pane.js': 'src/shell/windows/boss-door.js imports Call out by URL on the first ground whose boss can be called (lane/qa11-design)',
  'src/shell/windows/boss-hall-pane.js': 'src/shell/windows/boss-door.js imports the keyed hall by URL on the first ground that has one (lane/qa11-design)',
  'src/shell/windows/boss-iron.js': 'src/shell/windows/boss-door.js imports the new interface\'s Call Out and Boss Hall by URL on the first ground with a boss while the switch is on',
  'src/shell/windows/plan-share.js': 'src/shell/windows/plan-share-door.js imports Share plan by URL on the window\'s first open (lane/qa12-fixes)',
  'src/shell/widgets/iron-loadouts.js': 'src/shell/widgets/iron-bar.js imports the action bar\'s Loadout menu by URL the first time the menu opens',
  'src/shell/windows/hunts.js': 'src/shell/renderers.js imports Hunts by URL on the window\'s first open, or once the town has stood three seconds',
  'src/shell/company-chores.js': 'src/shell/widgets/iron-tasks.js imports the town\'s chores by URL when the new interface\'s Tasks list is first shown',
  'src/hunt-view/cast-view.js': 'src/hunt-view/cast-door.js imports what the new action bar asks of a running hunt by URL, once one runs',
  'src/shell/windows/hunt-ready.js': 'src/shell/renderers.js imports Hunt Preparation by URL on the window\'s first open',
  'src/shell/windows/hunts-iron.js': 'src/shell/windows/hunts.js imports the new interface\'s Hunts window by URL on its first open while the switch is on',
  'src/shell/widgets/iron-hud.js': 'src/shell/widgets/iron-door.js imports the new interface\'s HUD by URL before the game is mounted, only with ?ui=iron on',
  'src/shell/widgets/phone-hud.js': 'src/shell/widgets/iron-door.js imports the new phone screens by URL before the game is mounted, only on a phone or a tablet (src/render/phone-look.js)',
  'src/shell/windows/character/iron.js': 'src/shell/windows/character/index.js imports the new interface\'s Character window by URL on its first open while the switch is on',
  'src/shell/windows/shop-iron.js': 'src/shell/windows/shop.js imports the new interface\'s Shop by URL on its first open while the switch is on',
  'src/shell/windows/settings-iron.js': 'src/shell/windows/settings.js imports the new interface\'s Settings by URL on its first open while the switch is on',
  'src/shell/play-extras.js': 'src/shell/play-prefs.js imports the FPS readout and the background alerts by URL the first time a player turns one on',
  'src/shell/windows/training-iron.js': 'src/shell/windows/training.js imports the new interface\'s Training by URL on its first open while the switch is on',
  'src/shell/windows/tower-iron.js': 'src/shell/windows/tower.js imports the new interface\'s Burning Tower by URL on its first open while the switch is on',
  'src/shell/windows/tower-iron/chest.js': 'src/shell/windows/tower-iron.js imports the new interface\'s Hearth Chest by URL when its tab is first shown',
  'src/shell/windows/farm-iron.js': 'src/shell/windows/farm-body.js imports the new interface\'s Farm by URL on its first open while the switch is on',
  'src/shell/windows/house-iron.js': 'src/shell/windows/house.js imports the new interface\'s House by URL on its first open while the switch is on',
  'src/shell/windows/havora-iron.js': 'src/shell/windows/havora/index.js imports the new interface\'s Havora by URL on its first open while the switch is on',
  'src/shell/windows/work-iron/body.js': 'src/shell/windows/work.js imports the new interface\'s Work (its order board and Workstations) by URL on its first open while the switch is on',
  'src/shell/windows/storage-iron.js': 'src/shell/windows/storage.js imports the new interface\'s Storage by URL on its first open while the switch is on',
  'src/shell/windows/party-iron.js': 'src/shell/windows/party.js imports the new interface\'s Party by URL (social-iron/door.js) on its first open while the switch is on',
  'src/shell/windows/friends-iron.js': 'src/shell/windows/friends.js imports the new interface\'s Friends by URL (social-iron/door.js) on its first open while the switch is on',
  'src/shell/windows/inspect-iron.js': 'src/shell/windows/inspect.js imports the new interface\'s Character Profile by URL (social-iron/door.js) on its first open while the switch is on',
  'src/shell/windows/clan-iron.js': 'src/shell/windows/clan.js imports the new interface\'s Clan by URL (social-iron/door.js) on its first open while the switch is on',
  'src/shell/windows/honor-iron.js': 'src/shell/windows/honor.js imports the new interface\'s Leaderboards by URL (social-iron/door.js) on its first open while the switch is on',
  'src/shell/windows/clan.js': 'src/shell/windows/clan-door.js imports the Clan by URL on the window\'s first open (lane/boot-doors)',
  'src/shell/windows/work.js': 'src/shell/windows/work-door.js imports the Work window by URL on its first open (lane/merge-reds-1206b)',
  'src/shell/windows/house.js': 'src/shell/windows/house-door.js imports the House and its training dummy by URL on the window\'s first open (lane/boot-doors2)',
  'src/shell/windows/settings.js': 'src/shell/windows/settings-door.js imports Settings by URL on the window\'s first open (lane/boot-doors2)',
  'src/shell/windows/report.js': 'src/shell/windows/report-door.js imports Report a problem by URL on the window\'s first open (lane/boot-doors2)',
  'src/shell/windows/credits.js': 'src/shell/windows/credits-door.js imports the Credits window by URL on its first open (lane/player-batch-1217)',
  'src/render/legal-html.js': 'src/app/legal-reader.js imports the legal pages\' Markdown by URL when one is opened (2026-12-31)',
  'src/shell/time-offer-card.js': 'src/shell/coach-late.js imports the time offer\'s card by URL with the first offer the server makes (2026-12-31)',
  'src/render/credits.js': 'src/app/legal-reader.js imports the Credits page by URL when the sign-in screen opens it (lane/player-batch-1217)',
  'src/shell/windows/inspect.js': 'src/shell/windows/inspect-door.js imports Inspect by URL on the window\'s first open (lane/boot-doors2)',
  'src/shell/windows/report-player.js': 'src/shell/windows/report-player-door.js imports Report player by URL on the window\'s first open (1326-player-reports.sql)',
  'src/shell/windows/friends.js': 'src/shell/windows/friends-door.js imports Friends and the block list by URL on the window\'s first open (lane/boot-doors2)',
  'src/shell/windows/training.js': 'src/shell/windows/training-door.js imports the Training yard by URL on the window\'s first open (lane/qa11-small)',
  'src/shell/windows/havora/index.js': 'src/shell/windows/havora-door.js imports the Havora window and its Works tab by URL on the window\'s first open (lane/qa11-small)',
  'src/shell/windows/character/outfit.js': 'src/shell/windows/character/index.js imports the Outfit tab by URL the first time it is shown (lane/boot-doors2)',
  'src/shell/windows/wardrobe.js': 'src/shell/windows/shop.js imports the Wardrobe tab by URL the first time it is shown (lane/wardrobe-shop)',
  'src/shell/windows/character/faction.js': 'src/shell/windows/character/index.js imports the Faction tab by URL the first time it is shown (lane/boot-doors2)',
  'src/shell/windows/hallmark-pane.js': 'src/shell/windows/work.js imports the Hallmark section by URL the first time the server offers this hero one (lane/boot-doors2)',
  'src/shell/windows/chat-crier.js': 'src/shell/windows/chat-crier-door.js imports the Crier\'s bar by URL on its button\'s first press (lane/boot-doors2)',
  'src/hunt-view/live-engine.js': 'src/session/live-link.js imports the hunt prediction\'s engine by URL when a viewed hero\'s hunt first opens',
  'src/shell/windows/house-works-body.js': 'src/shell/windows/house-works.js imports the hall works section by URL once the hall is whole or a return card names a work (lane/sw3-works-client)',
  'src/shell/windows/character/glow-body.js': 'src/shell/windows/character/glow.js imports the Weapon Glow row by URL once the server sends a hero its weapon_glow section (lane/gl3-glow-client)',
  'src/shell/share-card.js': 'src/shell/widgets/alerts.js imports the rare find\'s card by URL when its Share is first pressed (lane/v0324-fix-flow)',
  'src/session/clan-intents.js': 'src/shell/widgets/alerts.js imports the clan\'s intents by URL when a clan invite\'s Accept is pressed; the Clan window shares them (lane/signin-weight)',
  'src/shell/windows/character/titles.js': 'src/shell/windows/character/index.js imports the Titles tab by URL the first time it is shown (lane/sound-fit)',
  'src/shell/pictures-back.js': 'src/shell/watch-doors.js imports the pictures\' way back after a lost line by URL once an account is made (connection sweep 2026-12-23)',
  'src/shell/sound-watch.js': 'src/shell/watch-doors.js imports the sound effects\' watch and player by URL once an account is made (lane/sound-fit)',
  'src/shell/town-criers.js': 'src/shell/watch-doors.js imports the townspeople\'s tips and their words by URL once an account is made (2026-12-23)',
  'src/world/render/boss-look.js': 'src/world/boss-look-door.js imports a boss\'s enrage and death by URL on the first frame that holds one',
  'src/world/weapon-glow.js':'src/world/weapon-glow-door.js imports the weapon glow by URL on the first frame that draws a hero with a shown glow (lane/gl3-glow-client)',
  'src/world/extras.js': 'src/world/extras-door.js imports the town\'s painted ground, its walks to Storage and the heroes\' edge by URL beside the first scene\'s sheets (the town\'s boot path, 2026-12-26)',
  'src/world/town-moments.js': 'src/world/extras.js imports the town\'s small funny moments by URL as the first town scene is made (2026-12-26)',
  'src/hunt-view/pack-life.js': 'src/hunt-view/pack-door.js imports what a resting pack does by URL once the page is idle, or as the first hunt scene is made (2026-12-26)',
  'src/world/hunt-maps.js': 'src/world/hunt-door.js imports the hunting grounds\' maps by URL behind the town, or first when the hero is in a fight (lane/town-perf-1217)',
  'src/shell/windows/inventory/index.js': 'src/shell/renderers.js imports the Inventory by URL on the window\'s first open (the town\'s boot path, 2026-12-22)',
  'src/shell/windows/character/index.js': 'src/shell/renderers.js imports Character by URL on the window\'s first open (the town\'s boot path, 2026-12-22)',
  'src/shell/windows/party.js': 'src/shell/renderers.js imports the Party window by URL on its first open (the town\'s boot path, 2026-12-22)',
  'src/shell/windows/monster.js': 'src/shell/renderers.js imports a creature\'s page by URL on its first open (the town\'s boot path, 2026-12-22)',
  'src/shell/windows/away.js': 'src/shell/renderers.js imports the return card by URL when the alert centre first holds an away line (the town\'s boot path, 2026-12-22)',
  'src/shell/windows/faction-join.js': 'src/shell/renderers.js imports the join prompt by URL when the server first offers a side (the town\'s boot path, 2026-12-22)',
  'src/shell/windows/play-cap.js': 'src/shell/windows/play-cap-door.js imports the play cap\'s popup by URL on the first refusal (the town\'s boot path, 2026-12-22)',
  'src/shell/windows/hunt-summary.js': 'src/shell/renderers.js imports the hunt summary by URL on the window\'s first open (lane/town-perf-1217)',
  'src/shell/windows/tally.js': 'src/shell/renderers.js imports Tamsin\'s Tally by URL on the window\'s first open (lane/town-perf-1217)',
  'src/shell/windows/storage.js': 'src/shell/renderers.js imports Storage by URL on the window\'s first open (lane/town-perf-1217)',
  'src/shell/windows/shop.js': 'src/shell/renderers.js imports the Shop by URL on the window\'s first open (lane/town-perf-1217)',
  'src/shell/windows/death.js': 'src/shell/renderers.js imports the death window by URL on the window\'s first open (lane/town-perf-1217)',
  'src/shell/windows/characters.js': 'src/shell/renderers.js imports Characters by URL on the window\'s first open, src/app/party-unit.js on a load that owes a recruit its seat (lane/town-perf-1217)',
  'src/shell/windows/hunt-prep.js': 'src/shell/renderers.js imports Hunt prep by URL on the window\'s first open (lane/town-perf-1217)',
  'src/shell/windows/hunt-prep/loadouts.js': 'src/shell/windows/hunt-prep.js imports the new interface\'s Loadouts by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/monster.js': 'src/shell/renderers.js imports a creature\'s page by URL on the window\'s first open',
  'src/shell/windows/temper-pane.js': 'src/shell/windows/temper-door.js imports the Temper section by URL the first time the Services tab is drawn while the server sends temper_steps (lane/boot-path-cut)',
  'src/shell/windows/inventory/iron.js': 'src/shell/windows/inventory/index.js imports the new interface\'s Inventory by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/character/iron.js': 'src/shell/windows/character/index.js imports the new interface\'s Character screen by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/shop-iron.js': 'src/shell/windows/shop.js imports the new interface\'s Shop by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/settings-iron.js': 'src/shell/windows/settings.js imports the new interface\'s Settings by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/play-extras.js': 'src/shell/play-prefs.js imports the FPS readout and the background alerts by URL the first time a player turns one on',
  'src/shell/windows/training-iron.js': 'src/shell/windows/training.js imports the new interface\'s Training by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/tower-iron.js': 'src/shell/windows/tower.js imports the new interface\'s Burning Tower by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/tower-iron/chest.js': 'src/shell/windows/tower-iron.js imports the new interface\'s Hearth Chest by URL when its tab is first shown, only with ?ui=iron on',
  'src/shell/windows/farm-iron.js': 'src/shell/windows/farm-body.js imports the new interface\'s Farm by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/house-iron.js': 'src/shell/windows/house.js imports the new interface\'s House by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/havora-iron.js': 'src/shell/windows/havora/index.js imports the new interface\'s Havora by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/storage-iron.js': 'src/shell/windows/storage.js imports the new interface\'s Storage by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/hearth-iron.js': 'src/shell/windows/hearth.js imports the new interface\'s Great Hearth by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/faction-join-iron.js': 'src/shell/windows/faction-join.js imports the new interface\'s Choose a Side by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/small-iron/report.js': 'src/shell/windows/report-player.js imports the new interface\'s Report Player by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/small-iron/share.js': 'src/shell/windows/plan-share.js imports the new interface\'s Share Plan by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/small-iron/credits.js': 'src/shell/windows/credits.js imports the new interface\'s Credits page by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/small-iron/layout.js': 'src/shell/hud-settings.js imports the new interface\'s HUD Layout by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/small-iron/account.js': 'src/shell/windows/account.js imports the new interface\'s Account by URL on the window\'s first open, only with ?ui=iron on',
  'src/shell/windows/shop-iron/wardrobe.js': 'src/shell/windows/shop-iron.js imports the Wardrobe\'s shelves and fitting room by URL the first time the tab is shown, only with ?ui=iron on',
  'src/session/storage-chests.js': 'src/shell/windows/inventory/piece-acts.js imports the chest verbs by URL when a Rare goes into the chest the new interface\'s Storage stands open on; storage-iron.js imports them statically',
  'src/shell/windows/inventory/imbue-line.js': 'src/shell/windows/inventory/slot-doors.js imports the Imbue block by URL the first time a slot line opens on an imbuable slot while the server sends imbues (lane/boot-path-cut)',
  'src/shell/windows/inventory/carry.js': 'src/shell/windows/inventory/slot-doors.js imports the Carry over panel by URL the first time a slot line shows a free Trait piece (lane/boot-path-cut)',
  'src/shell/windows/inventory/piece-give.js': 'src/shell/windows/inventory/slot-doors.js imports a Rare\'s Give press by URL the first time a slot line shows a piece the server says may be given (lane/k9778z-give, 1267-piece-give.sql)',
  'src/shell/windows/inventory/scroll.js': 'src/shell/windows/inventory/scroll-door.js imports the Scroll of Wrongful Death\'s panel by URL on its first press (2380-death-scrolls.sql)',
  'src/shell/windows/inventory/mold.js': 'src/shell/windows/inventory/mold-door.js imports a Hearth Mold\'s panel by URL once the server sends a mold or its switch (2672-hearth-molds.sql)',
  'src/shell/windows/inventory/cache.js': 'src/shell/windows/inventory/slot-doors.js imports the cache panel by URL on the first Open pressed, or when the server holds an offer (lane/hunt-drops-3)',
  'src/session/ground-caches.js': 'src/shell/loot-dispatch.js imports the cache verbs by URL when a Dispatch loot opens a planned cache (lane/hunt-drops-3); cache.js imports it statically',
  'src/shell/windows/inventory/reroll.js': 'src/shell/windows/inventory/slot-doors.js imports the Trait reroll panel by URL on the first Reroll pressed (lane/trait-reroll)',
  'src/shell/boss-reports.js': 'src/shell/boss-moment.js imports a boss\'s first fall by URL once the new interface is on screen (the town\'s boot path, 2026-12-26)',
  'src/shell/windows/boss-card.js': 'src/shell/boss-reports.js imports the card by URL the first time a boss falls',
  'src/shell/equip-across.js': 'src/shell/company-chores.js imports Equip All across the heroes by URL on the first Equip pressed',
  'src/shell/quest-card.js': 'src/shell/quest-door.js imports the tutorial\'s card by URL once the town stands and the account has an open quest',
  'src/shell/replay-cards.js': 'src/shell/coach-replay.js imports Replay Tutorial\'s cards by URL on its press in Hunts',
  'src/shell/windows/party-guide.js': 'src/shell/windows/party-guide-door.js imports the party guide by URL the first time the Party window shows a party of two or more (lane/trait-reroll)',
  'src/shell/windows/configure-action.js': 'src/shell/windows/configure-action-door.js imports Configure action by URL the first time a bar slot opens it (lane/boot-path-cut-2)',
  'src/app/in-language.js': 'src/app/boot.js imports the tables in another language by URL, before the game half, in that language only (lane/pt-br)',
  'src/app/in-polish.js': 'src/app/boot.js imports the tables in Polish by URL, before the game half, in that language only (lane/pl-pl)',
  'src/render/size-frame.js': 'src/app/boot.js imports the zoomed frame by URL in place of the game half, only on a device that holds an Interface Size',
  'src/app/other-site.js': 'src/app/boot.js imports it by URL before the game half, only in a frame that is not the game\'s own (itch.io, or another site)',
  'src/data/item-descriptions.js':'src/shell/item-flavour-door.js imports the items\' flavour lines by URL once the town is idle, or for the first card that wants one (lane/boot-path-cut-2)',
});
/* What every runtime entry's importer runs inside: the game half, the entry's literal import() (src/app/boot.js). */
export const RUNTIME_AFTER = 'src/app/game-half.js';
/* These come after the World's own code too, whose modules they share: they stay one chunk. */
export const RUNTIME_AFTER_WORLD = Object.freeze({ 'src/world/extras.js': 'src/world/world-boot.js', 'src/world/town-moments.js': 'src/world/world-boot.js' });
/* But these run BEFORE the game half (src/data/lang.js: the tables are put in the language, then the game's modules read them), or in its place (the zoomed frame, which imports nothing). The tables reach the
   data modules alone, so those are one chunk of their own beside the game half's. */
export const RUNTIME_BEFORE = Object.freeze(['src/app/in-language.js', 'src/app/in-polish.js', 'src/render/size-frame.js', 'src/app/other-site.js']);
/* A .js file loaded by URL that is not a module of the graph. */
export const RUNTIME_FILES = Object.freeze({
  'src/data/glyphs.js': 'a classic script src/app/glyphs-loader.js appends to the page',
  'src/build-info.js': 'src/app/new-version.js fetches it as text to read the release the site serves',
});

const ROOT_MARK = '@@HR_SITE_ROOT@@';

/** esbuild, from the repository's devDependencies; a clear harness error when it is not installed. */
export function loadEsbuild(root) {
  try { return createRequire(join(root, 'package.json'))('esbuild'); } catch (e) {
    throw new Error('esbuild is not installed (a devDependency): run npm install, or build with --deliver plain. ' + (e && e.message || e));
  }
}

/** An ES module (a static import or export at a line's start), as opposed to a classic script. */
export const isEsm = (text) => /^[ \t]*(?:import\s*[\w{*'"]|export\s)/m.test(text);

/** Is this site file minified as a module? */
export const minifiable = (rel, text) => rel.startsWith('src/') && rel.endsWith('.js') && !rel.startsWith(VENDOR) && !(rel in AS_IS) && isEsm(text);

const options = (target) => ({ loader: 'js', format: 'esm', minify: true, target, supported: SUPPORTED, charset: 'utf8', legalComments: 'none' });

/**
 * One module, minified. `drift` is set when the module minifies differently at TARGET than at esnext: syntax the target
 * would lower or drop. `parsed` is the module as esbuild reads it, not minified (its comments gone): what its specifiers
 * are held to (a JSDoc `import('./x.js')` type is not a load).
 * @returns {{ code: string, drift: boolean, parsed: string }}
 */
export function minifyModule(esbuild, text) {
  const code = esbuild.transformSync(text, options(TARGET)).code;
  const next = esbuild.transformSync(text, options('esnext')).code;
  const parsed = esbuild.transformSync(text, { ...options('esnext'), minify: false }).code;
  return { code, drift: code !== next, parsed };
}

/* THE CLASSIC SCRIPTS (QA pass 14, 2026-12-04): the page's own classic scripts (the platform scripts every visit runs first, the glyph
   atlas) were served as written, comments and all, on the boot path of every stage. Each is minified as a SCRIPT (no format, so a top-level
   name stays the global it is), held to the same two-target check as a module. src/vendor/ and AS_IS stay byte for byte. */
export const minifiableScript = (rel, text) => rel.startsWith('src/') && rel.endsWith('.js') && !rel.startsWith(VENDOR) && !(rel in AS_IS) && !isEsm(text);

/** One classic script, minified, with the module's `drift` (TARGET against esnext) and its text as `parsed`. */
export function minifyScript(esbuild, text) {
  const o = (target) => ({ loader: 'js', minify: true, target, supported: SUPPORTED, charset: 'utf8', legalComments: 'none' });
  const code = esbuild.transformSync(text, o(TARGET)).code;
  return { code, drift: code !== esbuild.transformSync(text, o('esnext')).code, parsed: text };
}

/* THE STYLESHEETS (lane/css-minify, 2026-11-28): every published src/**.css is served with its comments and its whitespace
   gone and its selectors narrowed (./css-narrow.mjs: the same elements, found faster), nothing else. Whitespace only, on purpose: esbuild's full CSS minify also merges and drops rules and rewrites values,
   and measured on the 12 stylesheets that buys 80 bytes of gzip past this (125.7 -> 59.7 KB, full minify 59.6). No target, so
   nothing is lowered. The repository keeps the source; every guard that reads CSS reads the source. build-site SITE-11 holds
   each served stylesheet to its narrowed source rule for rule (cssRules), and holds it minified. */
const CSS_OPTIONS = Object.freeze({ loader: 'css', minifyWhitespace: true, legalComments: 'none' });   // ASCII out: an escape stays an escape

/** Is this site file a stylesheet the delivery minifies? */
export const minifiableCss = (rel) => rel.startsWith('src/') && rel.endsWith('.css') && !rel.startsWith(VENDOR);

/** One stylesheet, as served. */
export const minifyStylesheet = (esbuild, text) => esbuild.transformSync(narrowSheet(text), CSS_OPTIONS).code;

/** A served stylesheet still written to be read: a comment, or a line break inside it. */
export const cssUnminified = (text) => /\/\*|\n[\s\S]*\S/.test(text.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, '""'));

/**
 * A stylesheet as its ordered rules: one row per block (a style rule, an at-rule's block, a keyframe) and per statement at-rule,
 * each "context | prelude | declarations", whitespace and comments squeezed out the same way on both sides. The source and
 * its served copy must give the same rows in the same order: a rule dropped, merged, moved (cascade order), a selector or an
 * @media / @supports / @container condition rewritten, or a declaration lost is a different row.
 * @returns {string[]}
 */
export function cssRules(text) {
  /* the spellings the printer picks and a reader cannot tell apart: a hex escape in either case, a string in either quote, url()
     and an [attr=value] quoted or not, a space after a colon or around a combinator, a comma, a slash, a bracket */
  const squeeze = (s) => s.replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, h) => '\\' + parseInt(h, 16).toString(16) + ' ').replace(/\s+/g, ' ').trim().replace(/ ?([,>+~/*()]) ?/g, '$1').replace(/ !/g, '!').replace(/: /g, ':')
    .replace(/'((?:[^'"\\]|\\.)*)'/g, '"$1"').replace(/url\("([^"()\s]*)"\)/g, 'url($1)').replace(/=["'](-?[A-Za-z_][\w-]*)["']\]/g, '=$1]');
  const decl = (s) => { const k = s.indexOf(':'); return k < 0 ? squeeze(s) : squeeze(s.slice(0, k)) + ':' + squeeze(s.slice(k + 1)); };
  const rows = [], stack = [];
  let buf = '', depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '/' && text[i + 1] === '*') { const end = text.indexOf('*/', i + 2); i = end < 0 ? text.length : end + 1; buf += ' '; continue; }
    if (c === '"' || c === "'") {   // a string, its escapes kept, so a brace or a semicolon in it is text
      let j = i + 1;
      while (j < text.length && text[j] !== c) j += text[j] === '\\' ? 2 : 1;
      buf += text.slice(i, j + 1); i = j; continue;
    }
    if (c === '(') depth++;
    else if (c === ')') depth--;
    if (depth > 0 || (c !== '{' && c !== '}' && c !== ';')) { buf += c; continue; }
    if (c === '{') {
      const frame = { at: rows.length, prelude: squeeze(buf), decls: [] };
      rows.push(null);
      stack.push(frame);
    } else {
      const top = stack[stack.length - 1];
      if (buf.trim()) { if (top) top.decls.push(decl(buf)); else rows.push(squeeze(buf)); }   // a declaration, or a statement at-rule
      if (c === '}' && top) {
        stack.pop();
        rows[top.at] = stack.map((f) => f.prelude).join(' > ') + ' | ' + top.prelude + ' | ' + top.decls.join(';');
      }
    }
    buf = '';
  }
  if (stack.length || buf.trim()) rows.push('UNCLOSED | ' + stack.map((f) => f.prelude).join(' > ') + ' | ' + squeeze(buf));
  return rows;
}

/** An import for its effect alone: `import './x.js';`. */
const BARE_RE = /(?:^|;)[ \t]*import\s*['"](\.{1,2}\/[^'"]+)['"]/gm;

/** Whether `from` waits for `to` before it runs, by the static imports of `graph` (file -> files). Pure. */
export function reaches(graph, from, to) {
  const seen = new Set([from]);
  for (const f of seen) for (const t of graph.get(f) || []) { if (t === to) return true; seen.add(t); }
  return false;
}

/** The path from a site file's folder back to the site root ('' at the root, '../' a folder down). */
const toRoot = (rel) => '../'.repeat(rel.split('/').length - 1);

/**
 * THE BUNDLE. `siteDir` holds the site as built (every module stamped at `version`); returns the files the bundle writes over
 * it, each stamped, with the lists the page needs.
 * @returns {Promise<{ files: Map<string, string>, entries: string[], signIn: string[], game: string[], iron: string[], inputs: Map<string, string> }>}
 *   files: site path -> text; signIn: the entry and every chunk its static graph reaches; game: every other chunk (the list
 *   boot.js preloads); iron: what the new interface's two entries load past those; inputs: source module -> the output that holds it.
 */
export async function bundleGame(esbuild, siteDir, version, read = (rel) => readFileSync(join(siteDir, ...rel.split('/')), 'utf8')) {
  const abs = (rel) => join(siteDir, ...rel.split('/'));
  const site = (p) => relative(siteDir, p).split(sep).join('/');
  const entries = [ENTRY, ...Object.keys(RUNTIME_MODULES)];
  const needs = [];   // [module, what it imports for its effect alone], as the source has them
  const plugin = {
    name: 'hearthrise-site',
    setup(b) {
      b.onResolve({ filter: /^\.\.?\// }, (a) => {
        const rel = posix.normalize(posix.join(posix.dirname(site(a.importer)), a.path.split(/[?#]/)[0]));
        if (rel === GAME_LIST) return { path: ROOT_MARK + rel, external: true };   // written by the build, after the chunks are known
        if (rel.startsWith(VENDOR)) return { path: ROOT_MARK + rel, external: true };
        return { path: abs(rel) };
      });
      b.onLoad({ filter: /\.js$/ }, (a) => {
        let text = read(site(a.path));
        for (const m of text.matchAll(BARE_RE)) needs.push([site(a.path), posix.normalize(posix.join(posix.dirname(site(a.path)), m[1].split(/[?#]/)[0]))]);
        if (site(a.path) in RUNTIME_MODULES && !RUNTIME_BEFORE.includes(site(a.path))) {   // bundled after the game half (RUNTIME_AFTER): one line, ahead of its own imports
          for (const first of [RUNTIME_AFTER_WORLD[site(a.path)], RUNTIME_AFTER].filter(Boolean)) {
            const up = posix.relative(posix.dirname(site(a.path)), first);
            text = 'import ' + JSON.stringify(up.startsWith('.') ? up : './' + up) + ';\n' + text;
          }
        }
        if (text.includes('import.meta.url')) {
          const self = JSON.stringify(ROOT_MARK + site(a.path));
          text = text.split('import.meta.url').join('new URL(' + self + ' + new URL(import.meta.url).search, import.meta.url).href');
        }
        return { contents: text, loader: 'js' };
      });
    },
  };
  const got = await esbuild.build({
    entryPoints: entries.map(abs), bundle: true, splitting: true, format: 'esm', minify: true, target: TARGET, supported: SUPPORTED,
    charset: 'utf8', legalComments: 'none', outdir: siteDir, outbase: siteDir, entryNames: '[dir]/[name]', chunkNames: CHUNKS + '[name]-[hash]',
    write: false, metafile: true, logLevel: 'silent', plugins: [plugin], absWorkingDir: siteDir,
  });
  const files = new Map(), inputs = new Map(), graph = new Map(), loads = new Map();
  for (const f of got.outputFiles) {
    const rel = site(f.path);
    if (!rel.endsWith('.js')) continue;
    files.set(rel, stampModule(f.text.split(ROOT_MARK).join(toRoot(rel)), version));
  }
  /* metafile paths are from absWorkingDir (the site), posix */
  for (const [out, o] of Object.entries(got.metafile.outputs)) {
    if (!out.endsWith('.js')) continue;
    for (const i of Object.keys(o.inputs)) inputs.set(i, out);
    graph.set(out, o.imports.filter((x) => x.kind === 'import-statement' && !x.external).map((x) => x.path));
    loads.set(out, o.imports.filter((x) => (x.kind === 'import-statement' || x.kind === 'dynamic-import') && !x.external).map((x) => x.path));
  }
  for (const f of files.keys()) if (!graph.has(f)) throw new Error('the bundle wrote ' + f + ' and its metafile does not name it');
  /* each such import on its importer's own chunk, unless the chunk already waits for it. Everything that reaches a module reaches what it
     imports, so the page was loading that chunk anyway, and no two chunks can come to wait for each other. */
  for (const [from, to] of needs) {
    const a = inputs.get(from), b = inputs.get(to);
    if (!a || !b || a === b || reaches(graph, a, b)) continue;
    if (reaches(graph, b, a)) throw new Error(from + ' needs ' + to + ' to run first, and ' + b + ' already waits for ' + a);
    const spec = posix.relative(posix.dirname(a), b);
    files.set(a, stampModule('import' + JSON.stringify(spec.startsWith('.') ? spec : './' + spec) + ';', version) + files.get(a));
    graph.get(a).push(b);
    loads.get(a).push(b);
  }
  const signIn = new Set([ENTRY]);
  for (const f of signIn) for (const t of graph.get(f) || []) signIn.add(t);
  /* The game list is what the entry's literal import()s reach (the source's list, tests/module-preload.mjs MP-5). A chunk only a
     RUNTIME_MODULES entry reaches (code a window or the hunt view shares with no module of the page) loads with that entry, on need. */
  const reached = new Set([ENTRY]);
  for (const f of reached) for (const t of loads.get(f) || []) reached.add(t);
  const game = Array.from(files.keys()).filter((f) => f.startsWith(CHUNKS) && reached.has(f) && !signIn.has(f)).sort();
  /* what a computer's first screen waits for past them (IRON_ENTRIES), so boot.js asks for it beside the game half and not one round after another */
  const iron = new Set(IRON_ENTRIES.filter((f) => files.has(f)));
  for (const f of iron) for (const t of graph.get(f) || []) iron.add(t);
  return { files, entries, signIn: Array.from(signIn), game, iron: Array.from(iron).filter((f) => !signIn.has(f) && !game.includes(f)).sort(), inputs, needs };
}

/** src/app/game-modules.js as the bundled site serves it: the chunks behind the sign-in screen, preloaded by boot.js at its own stamp. The
    source's list names the modules; this one names what the bundle made of them, and says no more: every byte is loaded before the sign-in form. */
export function gameListText(game, iron = []) {
  return 'export const GAME_MODULES = ' + JSON.stringify(game) + ',\n  IRON_MODULES = ' + JSON.stringify(iron) + ';\n';
}

/** play.html with its generated preload block naming `signIn` (the entry and its chunks) instead of the source's modules. */
export function preloadBlock(html, signIn, version) {
  const begin = html.indexOf('<!-- MODULE PRELOAD'), end = html.indexOf('<!-- /MODULE PRELOAD -->');
  if (begin < 0 || end < begin) throw new Error('play.html has no MODULE PRELOAD block to rewrite');
  const block = html.slice(begin, end).split('\n').filter((l) => !/rel="modulepreload"/.test(l));
  const links = signIn.map((f) => '<link rel="modulepreload" href="' + f + '?v=' + version + '">');
  return html.slice(0, begin) + block.concat(links).join('\n') + '\n' + html.slice(end);
}

/**
 * Every static and dynamic import of `roots` and what they reach, read by esbuild's parser from `read` (site path -> text).
 * @returns {Promise<{ graph: Map<string, { static: string[], dynamic: string[] }>, missing: string[] }>}
 */
export async function moduleGraph(esbuild, read, has, roots) {
  const graph = new Map(), missing = new Set();
  const plugin = {
    name: 'hearthrise-graph',
    setup(b) {
      b.onResolve({ filter: /.*/ }, (a) => {
        if (a.kind === 'entry-point') return { path: a.path.replace(/^\.\//, ''), namespace: 'site' };
        if (!/^\.\.?\//.test(a.path)) return { path: a.path, external: true };
        const rel = posix.normalize(posix.join(posix.dirname(a.importer), a.path.split(/[?#]/)[0]));
        if (!has(rel)) { missing.add(rel); return { path: rel, external: true }; }
        return { path: rel, namespace: 'site' };
      });
      b.onLoad({ filter: /.*/, namespace: 'site' }, (a) => ({ contents: read(a.path), loader: 'js' }));
    },
  };
  const got = await esbuild.build({ entryPoints: roots, bundle: true, write: false, metafile: true, format: 'esm', splitting: false,
    outdir: 'graph-out', logLevel: 'silent', plugins: [plugin] });
  const key = (p) => p.replace(/^site:/, '').replace(/^\.\//, '');   // an entry point is named './src/…' in the metafile
  for (const [k, v] of Object.entries(got.metafile.inputs)) {
    const file = key(k);
    const own = (kind) => v.imports.filter((x) => x.kind === kind && !x.external).map((x) => key(x.path));
    graph.set(file, { static: own('import-statement'), dynamic: own('dynamic-import') });
  }
  return { graph, missing: Array.from(missing) };
}
