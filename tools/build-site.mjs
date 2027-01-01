#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/build-site.mjs — THE SITE IS WHAT THE GAME LOADS, NOT THE REPOSITORY.
//
//   node tools/build-site.mjs [--out DIR]   copy the publish set into _site/ (or DIR), check the copy, print its size
//   node tools/build-site.mjs --check       the same build into a scratch folder, removed after (the smoke.yml guard)
//   node tools/build-site.mjs --left-out    what stays behind under assets/, by folder (--all: every file)
//   node tools/build-site.mjs --selftest    planted holes must go RED by their own rule, the real set GREEN
//   --deliver bundle|minify|plain           how the modules are served (default bundle; see THE DELIVERY below)
//   node tools/build-site.mjs --boot-path [--list]          what a player loads to the sign-in screen and to the first town, and its ceilings
//   node tools/build-site.mjs --boot-path-raise "<why>"     raise what is over its ceiling to today's measure (+ BOOT_ROOM), with the reason
//   node tools/build-site.mjs --boot-path-write             lower what is under it to today's measure (+ BOOT_ROOM); never raises
//
// WHY (2026-11-10). GitHub Pages published the whole repository from main: 472 MB, then 253 MB once art/review left
// it. v0.2.114's deploy ran past GitHub's 10-minute limit four times, so a release whose server half was live sat
// undeployed for over an hour. The game asks for 10 MB of that. .github/workflows/pages.yml builds this folder and
// deploys it as the Pages artifact; nothing else in the repository is served.
//
// PUBLISH below is the whole list. A file the game asks for that is not in it FAILS THE BUILD, so a hole is a red
// deploy (the site keeps serving the last good one) and never a 404 for a player:
//   SITE-1  every local file a page's tags name (src, href, the link-preview image)
//   SITE-2  every module a published module imports: static, a literal import(), new URL('…', import.meta.url)
//   SITE-3  every url() of a published stylesheet
//   SITE-4  every repository file a published module names in a string: a file exactly, a folder or a name stem by
//           at least one published file (a new art family the allowlist has not heard of). A string that names
//           nothing the repository holds is prose (the data rows cite deleted modules), not a hole in the site.
//   SITE-5  every icon and atlas the data rows name: one per item, basic supply and ability tile, two per atlas set
//   SITE-6  the art left out on purpose (LEFT_OUT) is still drawn by no module
//   SITE-7  the site is under SITE_BUDGET_BYTES (the 10-minute limit is reached by growth nobody measured)
//   SITE-8  non-vacuity: every PUBLISH row matches a file and every reader found a real number of references
//   SITE-9  THE STAMP: every relative specifier in every published module, and every local tag in every page, carries
//           ?v=<BUILD.version>, no other ?v= is left anywhere in a module (a pinned one is a cache lock, b511), and
//           build-info's cache is its version. The build writes the stamp (tools/lib/version-stamp.mjs) as it copies:
//           the source carries none once tools/strip-version-stamps.mjs has run, so a browser keys each release's
//           modules apart (a module at two stamps runs twice, b493) and the service worker kill-switch reads the
//           release off the page's own tags.
//
// THE DELIVERY (architecture audit 2026-11-19, items 1, 3 and 5; tools/lib/site-delivery.mjs). The checks above read the site
// as written and stamped; what a player is served is then, by default (--deliver bundle), every ES module minified and the
// page's graph bundled (esbuild, a devDependency: the one third-party package the deploy runs). --deliver minify does the
// first step alone, --deliver plain neither (the site as written, no esbuild needed). Two more rules read what is served:
//   SITE-10 THE BOOT PATH: the modules and the gzip bytes a player loads to the sign-in screen (play.html's scripts,
//           stylesheets and preloads, and every module their static imports reach) and to the first town (that, plus the
//           list boot.js preloads, src/app/game-modules.js, and its static graph) stay under their ceilings in
//           tests/boot-path.baseline.jsonl (346 modules on 10-31 became 616 by 11-19 and nothing watched). A ceiling goes up
//           only with --boot-path-raise "<what grew and why>"; a cut of more than BOOT_SLACK is red until
//           --boot-path-write locks it in. Only the default delivery is judged. Images and fonts (loaded on use) are not counted.
//           Two lanes' raises merge without a conflict: THE MERGE RULE below.
//   SITE-11 THE DELIVERY IS FAITHFUL: no module minifies differently at the publish target than at esnext (syntax the target
//           would lower or drop); every minified module keeps every relative specifier it had; every `new URL('….js',
//           import.meta.url)` load in the source is a bundle entry or a listed runtime file (RUNTIME_MODULES / RUNTIME_FILES),
//           and every row there is still loaded so; every import of the served graph resolves to a served file; every stylesheet
//           is served minified (no comment, no line break) with its source's rules, every one in the source's order (site-delivery
//           cssRules: a rule dropped, merged or moved, a selector or a condition rewritten, a declaration lost is red).
//   SITE-12 EVERY RUNTIME LOAD IS WRITTEN WHOLE: no module builds an address from a name, `new URL(rel, import.meta.url)`. SITE-11 reads
//           only a written path, so from 12-09 to 12-17 seven windows behind such a helper (src/shell/renderers.js `at(rel)`) were served
//           beside the bundle: the first open of the Shop fetched 387 files (599 KB gzip) and ran a second copy of the game's modules.
//   SITE-13 THE TAB ICON IS SMALL: a page's `rel=icon` file is at most ICON_MAX_BYTES. A browser asks for it on every cold load, beside the
//           town's sheets, and draws it 16 to 32 px wide; it was the 512 px mark (280 KB) until 12-17.
//   SITE-14 A POLICY PAGE IS SERVED WITHOUT ITS NOTES: the front page links legal/*.md as plain files, so their <!-- --> notes to the owner
//           and the lawyer were on the player's screen (2026-12-18). The build takes every comment out as it copies them.
//   SITE-15 A CLOSED GROUND'S SHEETS STAY HOME (tools/lib/closed-art.mjs): an atlas sheet only closed maps draw from is not published, and
//           is with the first build that opens one of them. Their manifests are, since the game reads every one.
//   SITE-16 WHAT A MODULE IMPORTS FOR ITS EFFECT RUNS BEFORE IT, as served. On v0.3.43 the Party window's chunk ran before the chunk that
//           adds its words, so the guides had no names (Sentry 2026-12-24), and the House had lost two headings the same way. Every source
//           test had the rows: only the bundle's order was wrong (tools/lib/site-delivery.mjs, WHAT A MODULE IMPORTS FOR ITS EFFECT).
//
// THE MERGE RULE (SITE-10's ceilings, lane/boot-path-merge 2026-12-10). The old tests/boot-path.baseline.json kept each stage's
// ceiling as its LAST absolute row, so two lanes that each raised it appended two rows at one tail: a conflict on nearly every merge
// of a growing lane (five or more in the week to 12-10), each resolved by re-running the raise on the merged tree, because neither
// side's number fit the merged tree. Now each line of tests/boot-path.baseline.jsonl is ONE MOVE,
// {"id","on","move":{"<stage>":{"<dimension>":<signed change>}},"why"}, and a stage's ceiling on a dimension is the SUM of every
// line's move on it. Code that grows on two branches adds up when they merge, and so do their lines:
//   1. The tool only APPENDS a line (a fresh 8-hex id). A line is never edited, reordered or folded into another: .gitattributes
//      merges this file with merge=union, which keeps both sides' new lines, and under union an edit beside the tail keeps BOTH
//      versions of the line. One id seen twice counts once when the lines are the same text (a cherry-picked raise) and is red
//      when they differ (a hand edit); a line the tool would not write is red.
//   2. A raise moves only the dimensions OVER their ceiling: a lane claims its own growth and never locks in a cut already on its
//      base, which a lane beside it could lock in again (twice the cut, red on the merge). A write lowers every dimension UNDER it.
//   3. Both land at the measure plus BOOT_ROOM (64 bytes gzip, none on the counts). Two lanes' code merged does not compress to
//      exactly the sum of their growths: three real merges of 12-09 and 12-10 (a68267d21d, e067adfe25, 385134b9c6; both stages)
//      came out -7 to +4 bytes off their sum (a chunk both edited, the hashed chunk names its importers carry). The room is that
//      error's margin, and the only growth a lane makes after a raise without one; it sits far inside BOOT_SLACK, the room a cut
//      already leaves. The check is unchanged: a byte over the ceiling is red, and 1 KB of growth no lane raised for is red on the
//      merged tree (tests/boot-path-merge.mjs proves both through a real git merge).
//   4. What can still need the tool on a merged tree, as a red and never a conflict: two lanes that both moved a dimension over a
//      base sitting under its ceiling by more than their rooms (a cut nobody locked in, which each lane's line spends again: two
//      raises over 2 x BOOT_ROOM of gzip, or two writes over a module or file of headroom), and two lanes that each added a round
//      of requests the merge shares (rounds take the larger, lines add). Run --boot-path-raise or --boot-path-write on the merge;
//      it appends one more line.
//   A lane branched before 12-10 that raised the old .json: take the set's deletion of it and run --boot-path-raise on the merge.
//
// No dotfile is published: a workflow deploy runs no Jekyll, so .nojekyll is not needed there (it stays in the
// repository for a rollback to the branch source), and actions/upload-pages-artifact leaves dotfiles out.
// Exit: 0 green · 1 a hole · 2 a harness or usage problem.
// The proof plants into in-memory copies of the plan and its readers, never a tree file. Its art cases are drawn from:
// mutant-anchors: src/data/item-art.js src/data/items.js src/data/supply-basics.js src/data/world/atlas-sets.js src/data/world/art-budget.js
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-5, step "Site publish set - every file the game asks for is in the Pages artifact"):
//  THE SITE IS WHAT THE GAME LOADS (2026-11-10: Pages published the whole repository, 253 MB, and v0.2.114's
//  deploy timed out four times). .github/workflows/pages.yml deploys the folder tools/build-site.mjs builds from
//  its allowlist. A file a page, a module, a stylesheet or an art row asks for that the allowlist lacks is red
//  HERE, on the release branch, not at the deploy after main is pushed. A new art folder: one PUBLISH row there.
//  The build also writes the release stamp (?v=<version>) onto every import and page tag (SITE-9, architecture
//  audit 2026-11-18 item 1); tools/strip-version-stamps.mjs is the one-time codemod that takes it out of the source.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, statSync, existsSync, mkdirSync, mkdtempSync, copyFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';
import { join, dirname, posix, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { lex } from './guard-anchors.mjs';
import { isMain } from '../tests/_is-main.mjs';
import { strip } from '../tests/_js-strip.mjs';
import { closedSheets } from './lib/closed-art.mjs';
import { narrowSheet } from './lib/css-narrow.mjs';
import { readBuild, stampFile, stripFile, stampKind, moduleSpecifiers, moduleStamps, pageTags } from './lib/version-stamp.mjs';
import { loadEsbuild, minifiable, minifyModule, minifiableScript, minifyScript, bundleGame, gameListText, preloadBlock, moduleGraph, isEsm,
  minifiableCss, minifyStylesheet, cssUnminified, cssRules, reaches, RUNTIME_MODULES, RUNTIME_FILES, GAME_LIST, IRON_ENTRIES, ENTRY } from './lib/site-delivery.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// THE PUBLISH SET: one row per reason a browser asks. A star stays inside one folder; two stars and a slash are any depth.
export const PUBLISH = Object.freeze([
  '*.html',                                                  // the pages at the root: the notice and the game
  'CNAME',                                                   // the custom domain (a branch deploy reads it; kept for the rollback)
  'sw.js',                                                   // the worker that keeps the ?v= files (src/platform/sw-killswitch.js registers it)
  'src/**/*.js', 'src/**/*.css',                             // every module and stylesheet
  'assets/brand/hearthrise-crest.png',                       // the loading shell, the sign-in screens, the front page
  'assets/brand/hearthrise-crest-90.png',                    // the same drawn for 90 px: phones and the missing-page screen
  'assets/brand/hearth-square.png',                          // Hearth Square behind the account screens (src/app/auth-backdrop.js)
  'assets/brand/hearthrise-icon.png',                        // the tab icon (64 px; SITE-13)
  'assets/brand/hearthrise-icon-16.png',                     // the same at 16 px, drawn for that size
  'assets/brand/share-party.jpg',                             // the link preview: the game as it is, 1200x630 (index.html og:image)
  'status.json',                                             // the team's deploy or outage notice (tools/site-status.mjs, src/net/site-status.js)
  'assets/brand/front-party.jpg',                            // the front page's one screenshot of the game (index.html)
  'assets/ui/iron/*.png',                                    // the new interface's materials (?ui=iron, src/render/ui-skin.js; windows.css IRON · foundation)
  'assets/ui/iron/kit/*.png',                                // the new interface's kit: the approved frame, sockets, plates, fire (iron.css IRON · kit)
  'assets/icons/gold.svg',                                   // the coin beside the gold in the new interface's Inventory (iron-inventory.css)
  'assets/ui/iron/market/*.png',                             // the new interface's Market: the weights and the inkwell on the weighmaster's counter (iron-scales.js)
  'assets/ui/iron/talents/*.png',                            // the new interface's Talents: the marks, plates, lock and ember (src/shell/windows/talents/iron-art.js)
  'assets/ui/iron/character/*.png',                          // the new interface's Character screen: the hero's niche, the combat skills (iron-character.css)
  'assets/ui/iron/hud/*.png',                                // the new interface's Hunting HUD: medallion, hearth fire, sockets, plates (iron-hud.css)
  'assets/ui/iron/report/*.png',                             // the new interface's Hunt Report: rolled scrolls, seals, marks (report.css, report-parchment.js)
  'assets/ui/iron/shop/*.png',                               // the new interface's Shop: the stall, Bess at her counter, signs, shelves, price tags (iron-shop.css)
  'assets/ui/iron/town/*.png',                               // the new interface's Farm, House and Havora: the props their scenes stand up (src/data/world/town-props.js)
  'assets/ui/iron/tower/*.webp',                             // the new interface's Burning Tower: the chimney, the two wings, the Keepers (iron-tower.css)
  'assets/ui/iron/storage/*.png',                            // the new interface's Storage: the five chests, shut and open (iron-storage.css)
  'assets/ui/iron/social/*.png',                             // the new interface's Party, Friends, Clan and Leaderboards: banners, campfire, lantern post, clan cloths, steps (iron-social.css)
  'assets/ui/iron/work/*.png',                               // the new interface's Work: the nine trades' signs, the five gathering places, the workstation tiers (iron-work.css)
  'assets/ui/iron/book/*.png',                               // the new interface's Book: the drawn creatures, their studies, each ground's props (src/shell/windows/book-iron/pictures.js)
  'assets/ui/iron/map/*.png',                                // the new interface's Hunts map: the land of each region at five sizes, the paper, the grounds' drawings (src/shell/windows/hunt-map-art.js)
  'assets/ui/iron/door/square.webp',                         // ...and the Hearth's square they stand on, lossless
  'assets/ui/iron/door/*.png',                               // the new interface's first screens: the Hearth at night, the forged name, smoke, banner (src/app/iron)
  'notes/*.md',                                              // the same notes in Portuguese and Polish, the newest release alone
  'CHANGELOG.md',                                            // the newest release's notes on the first screens' notice board (src/app/iron/notices.js)
  'assets/ui/iron/depth/*.png',                              // Hunting Depth's pictures: each ground's own setting (tools/make-depth-scenes.mjs)
  'assets/ui/*.png',                                         // the frames and plates the stylesheets draw
  'assets/ui/tower/*.png',                                   // the Burning Tower window: chimney, firebox, chests (tower.css)
  'assets/world/atlas-*.png', 'assets/world/atlas-*.json',   // the world atlases and their manifests
  'assets/icons-bundle/pixel/items/*.png',                   // one 32 px icon per item row
  'assets/icons-bundle/pixel/abilities/*.png',               // one tile per ability
  'assets/icons-bundle/pixel/signs/*.png',                   // a creature's status effects, and the task list's marks
  'assets/icons-bundle/pixel/supplies/*.png',                // one icon per basic supply
  'assets/icons-bundle/pixel/heads/*.png',                   // one 32 px head per creature
  'assets/icons-bundle/pixel/factions/*.png',                // each side's mark and each piece standing buys
  'assets/icons-bundle/pixel/titles/*.png',                  // one badge per title, on the Titles tab
  'assets/audio/sfx/*.mp3',                                  // the sound effects (src/data/sounds.js), fetched on the first gesture
  'assets/audio/ambience/*.mp3',                             // the places' background sound (src/data/ambience.js), the two or three loops of the place on screen
  'assets/audio/music/*.mp3',                                // the music (src/data/music.js), a track fetched as it is about to play
  'assets/fonts/*.woff2', 'assets/fonts/OFL-*.txt',         // the self-hosted faces tokens.css names, and their licence (SIL OFL 1.1)
  'legal/PRIVACY_POLICY.md', 'legal/TERMS_OF_SERVICE.md', 'legal/pt-BR/PRIVACY_POLICY.md', 'legal/pt-BR/TERMS_OF_SERVICE.md',
  'legal/pl-PL/PRIVACY_POLICY.md', 'legal/pl-PL/TERMS_OF_SERVICE.md',    // read by the sign-in screens
  'legal/THIRD_PARTY_NOTICES.txt',                           // the bundled libraries' licences, linked from Credits (src/data/credits.js)
]);

/* NAMED BY THE CODE, LEFT OUT ON PURPOSE: the painted item and monster sets (590 files, 22 MB). Their folders are
   constants in the two art manifests, but ITEM_ART_SET is 'pixel' and no module imports a name that builds a painted
   path, so no screen asks for one. SITE-6 holds exactly that: wire one back and the build is red until its folder is
   a PUBLISH row. `names` are the exports of each manifest that never reach a painted folder. */
export const LEFT_OUT = Object.freeze({
  prefixes: Object.freeze(['assets/icons-bundle/hearthfire/', 'assets/icons-bundle/painted/']),
  names: Object.freeze({
    'item-art.js': Object.freeze(['PIXEL_DIR', 'ABILITY_DIR', 'ABILITY_ART', 'SUPPLY_DIR', 'SUPPLY_ART_AHEAD', 'ITEM_ART_AHEAD', 'ITEM_ART_SET', 'fileFor',
      'FACTION_DIR', 'FACTION_ART', 'SIGN_DIR', 'SIGN_OF']),
    'monster-art.js': Object.freeze(['HUNT_ART_ALIAS', 'HUNT_WALK_ART', 'HEAD_DIR', 'HEAD_ART', 'HEAD_ART_AHEAD', 'headPathFor']),
  }),
});

/* Measured 2026-11-10: 10.2 MB. GitHub's limits are a 1 GB site and a 10-minute deploy; 253 MB took 77 s to 17 min
   and 472 MB never finished. Raise this only with the new size and a deploy time beside it.
   Raised 2026-12-15 to 28 MB: v0.3.12 is 25.71 MB (16 wardrobe looks and four new grounds' atlases, about 2 MB); v0.3.11's deploy step
   took 7 s (run 49428713906), and a 5 min 20 s one on 12-13 was Pages-side at the same size.
   Raised 2026-12-18 to 32 MB: v0.3.20 is 30.66 MB as copied, 27.12 MB as served (six grounds' bodies and painted floors, 2.5 MB);
   v0.3.17's deploy step took 7 s at 24.29 MB served (run 50151100489).
   Raised 2026-12-18 to 34 MB: 32.15 MB as copied with Portuguese and Polish (1.5 MB of texts, loaded only in that language);
   v0.3.20's deploy step took 6 s at 27.11 MB served (run 50306991716).
   Raised 2026-12-22 to 36 MB: the ?ui=iron build is 34.42 MB as copied (v0.3.35's 33.99 plus the new Shop, Storage and Character windows:
   189 KB of modules, 47 KB of stylesheets, 63 KB of words in three languages, 120 KB of art after a lossless recompression that saved 15 KB);
   v0.3.36's deploy step took 15 s at 30.84 MB served (run 50972688406).
   Raised 2026-12-24 to 37 MB: v0.3.48 is 36.12 MB as copied (three weapons' heroes and icons, 53 abilities in three languages, 168 redrawn
   combat clips) after every atlas was recompressed without loss; v0.3.45's deploy step took 7 s (run 51651230652).
   Raised 2026-12-25 to 39 MB: 38.25 MB as copied with the background sound (15 loops, 1.2 MB, of which a player fetches the two or three of the
   place on screen, after the town stands) and the weapons' blows (90 KB); the last deploy step took 14 s (run 51720448948).
   Raised 2026-12-25 to 43 MB: three music tracks, 4.0 MB. Sound starts muted, and a muted page fetches none of it; a player who turns it on
   fetches a track (0.6 to 2.4 MB) only as it is about to play.
   Raised 2026-12-25 to 45 MB: v0.3.50 joined is 43.45 MB as copied, with the three Christmas outfits (six sheets, 1.06 MB, a sheet fetched
   only when a hero wearing it is on screen) beside the sound and music.
   Raised 2026-12-26 to 50 MB: v0.3.52's art, about 4 MB in all with the new town: monsters redrawn ground by ground (a ground's sheets are fetched only on a hunt
   there), the new Great Hearth (0.28 MB, the old one's files gone) and the item icons.
   Raised 2026-12-26 to 53 MB: v0.3.52 with Greenfire Smelter redrawn is 50.04 MB as copied, 47.9 MB as served, and the five redrawn grounds
   after it add about 0.4 MB each (a ground's sheets are fetched only on a hunt there); the last deploy step took 8 s (run 51838549113).
   Raised 2026-12-26 to 54 MB: 53.07 MB as copied with Wickstead, the Meadowbrook Thicket and the Mosslight Glade each one painted sheet
   (1.05 MB more, a sheet fetched only on a hunt there) in place of a floor painted in the browser; five pieces no ground lays are gone.
   Raised 2026-12-26 to 58 MB: 56.93 MB as copied with the last nine open grounds painted, the Muster Barrows to Gallowgate (about 0.4 MB each, every
   atlas squeezed, a sheet fetched only on a hunt there); v0.3.53's deploy step took 8 s (run 51994621609). The closed grounds' sheets stay home.
   Raised 2026-12-27 to 59 MB: 58.1 MB as copied, 55.8 MB as served, with the party's sounds and the boss moments (their sounds, Captain Hask's death,
   the first win's card: about 0.4 MB); the same 8 s step carries it.
   Raised 2026-12-27 to 60 MB: 59.07 MB as copied, with v0.3.57's Ultimate Abilities, four more in v0.3.58 (sounds, tiles, texts) and the moving grounds.
   Raised 2026-12-28 to 61 MB: 60.13 MB as copied with Spirit Blades (its tiles, hero, sounds and texts, about 0.4 MB with the last Ultimate Abilities) */
export const SITE_BUDGET_BYTES = 61 * 1024 * 1024;

const MARKER = '.built-by-build-site';
const VENDOR = 'src/vendor/';   // third-party bundles, pinned by hash: they load nothing by path, and are not ours to read
/* SITE-1's floor: play.html's tags name the sign-in screen's files only since lane b-first-load (2026-11-13: 63 tags; the game's
   modules are named by src/app/game-modules.js and reached by SITE-2), so the floor reads a broken reader, not the old count. */
const FLOORS = Object.freeze({ 'SITE-1': 40, 'SITE-2': 300, 'SITE-3': 10, 'SITE-4': 5, 'SITE-5': 100 });
/* SITE-9's floor: 2026-11-19 the site carries 2,994 module specifiers and 64 page tags; a reader under these finds nothing to hold. */
const STAMP_FLOORS = Object.freeze({ specifiers: 1500, tags: 40 });

// ── THE PLAN ─────────────────────────────────────────────────────────────
const globRe = (g) => new RegExp('^' + g.split('**/').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')).join('(?:[^/]+/)*') + '$');

/** Every file under `root` as a posix path from it; with `tops`, the root's own files and those folders only. */
function walk(root, tops) {
  const out = [];
  const into = (rel) => {
    for (const e of readdirSync(join(root, rel), { withFileTypes: true })) {
      const p = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) { if (rel || !tops || tops.has(e.name)) into(p); } else if (e.isFile()) out.push(p);
    }
  };
  into('');
  return out.sort();
}

/** CHANGELOG.md as the site serves it: its newest release alone, all the notice board reads (src/app/iron/notices.js). Pure. */
export const newestNotes = (text) => (/^## v[\s\S]*?(?=^## v|$(?![\s\S]))/m.exec(text) || [text])[0];
const NOTES = 'CHANGELOG.md';

/** The files the rows publish, less the `closed` ones (artFacts closed, SITE-15): { files: Map<path, bytes>, dead: rows that matched nothing, repo: every file under the rows' folders }. */
export function publishSet(root = ROOT, rows = PUBLISH, closed = []) {
  const res = rows.map(globRe), hit = new Set(), files = new Map();
  const repo = walk(root, new Set(rows.filter((g) => g.includes('/')).map((g) => g.split('/')[0])));
  for (const rel of repo) {
    const rowsHit = res.map((r, k) => (r.test(rel) ? k : -1)).filter((k) => k >= 0);
    if (!rowsHit.length) continue;
    for (const k of rowsHit) hit.add(k);
    if (closed.includes(rel)) continue;
    files.set(rel, rel === NOTES ? Buffer.byteLength(newestNotes(readFileSync(join(root, rel), 'utf8'))) : statSync(join(root, rel)).size);
  }
  for (const f of unasked(files, (p) => readFileSync(join(root, p), 'utf8'))) files.delete(f);
  return { files, dead: rows.filter((_, k) => !hit.has(k)), repo };
}

/** The modules no page reaches: the engine's and the tools' own (src/core, src/data), 320 KB the site sent and no player's browser asks for.
 *  Followed with SITE-2's and SITE-4's own reader from every page's tags and the worker, so what those rules hold, this keeps. Pure. */
export function unasked(files, read) {
  const scripts = Array.from(files.keys()).filter((f) => f.startsWith('src/') && f.endsWith('.js')), kept = new Set(), queue = [];
  const tops = Array.from(new Set(Array.from(files.keys()).filter((f) => f.includes('/')).map((f) => f.split('/')[0])));
  const keep = (f) => { if (f && !kept.has(f) && f.endsWith('.js') && files.has(f)) { kept.add(f); queue.push(f); } };
  for (const page of Array.from(files.keys()).filter((f) => /^[^/]+\.html$/.test(f))) for (const m of read(page).matchAll(/\b(?:src|href)\s*=\s*"([^"]*)"/g)) keep(local(m[1], ''));
  keep('sw.js');
  while (queue.length) {
    const f = queue.pop();
    if (f.startsWith(VENDOR)) continue;
    const got = scanJs(f, read(f), tops);
    for (const [, p] of got.imports) keep(p);
    for (const p of got.named) if (/\.[A-Za-z0-9]{1,5}$/.test(p)) keep(p); else if (p.startsWith('src/') && p.length > 4) for (const x of scripts) if (x.startsWith(p)) keep(x);
  }
  return scripts.filter((f) => !kept.has(f));
}

/** What the data rows say the game draws: the icons and atlases by path, which item art set is live, and the sheets closed grounds alone draw from (`opened`: closedSheets). */
export async function artFacts(root = ROOT, opened = []) {
  const at = (p) => import(pathToFileURL(join(root, p)).href);
  const [{ ITEMS }, art, { BASIC_SUPPLIES }, sets, { atlasPaths }, mart] = await Promise.all([
    at('src/data/items.js'), at('src/data/item-art.js'), at('src/data/supply-basics.js'), at('src/data/world/atlas-sets.js'), at('src/data/world/art-budget.js'), at('src/data/monster-art.js')]);
  const png = (dir, ids) => ids.map((id) => dir + id + '.png');
  /* a sheet a town window paints with is on every player's screen, whatever ground it was drawn for: the road to Morrow is Choose a Side's (2026-12-26) */
  const { SHEETS } = await at('src/shell/windows/town-iron/brush.js'), town = Array.from(new Set(Object.values(SHEETS).flat())).filter((s) => s !== 'props').map((s) => atlasPaths(s).image);
  const closed = (await closedSheets(root, opened)).filter((p) => !town.includes(p));
  return {
    closed, town,
    artSet: art.ITEM_ART_SET,
    item: png(art.PIXEL_DIR, Object.keys(ITEMS).concat(art.ITEM_ART_AHEAD)),
    head: png(mart.HEAD_DIR, mart.HEAD_ART.concat(mart.HEAD_ART_AHEAD)),
    supply: png(art.SUPPLY_DIR, BASIC_SUPPLIES.map((b) => b.id).concat(art.SUPPLY_ART_AHEAD)),
    ability: png(art.ABILITY_DIR, art.ABILITY_ART),
    atlas: sets.LOADED_SETS.concat(Object.keys(sets.KEY_SETS)).flatMap((set) => [atlasPaths(set).image, atlasPaths(set).manifest]).filter((p) => !closed.includes(p)),
  };
}

// ── THE READERS ──────────────────────────────────────────────────────────
const STATIC_RE = /(?:^|;)[ \t]*(?:import|export)\b([^;'"]*?)\bfrom\s*['"](\.{1,2}\/[^'"]+)['"]/gm;
const BARE_RE = /(?:^|;)[ \t]*import\s*['"](\.{1,2}\/[^'"]+)['"]/gm;
const DYNAMIC_RE = /\bimport\(\s*['"](\.{1,2}\/[^'"]+)['"]/g;
const URL_RE = /\bnew URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url\s*\)/g;
const BLIND_RE = /\bnew URL\(\s*(?!['"])([^,()]+?)\s*,\s*import\.meta\.url\s*\)/g;   // SITE-12: an address no reader here can follow
const ICON_MAX_BYTES = 16 * 1024;   // SITE-13: a 64 px icon is about 8 KB
const SCANNED = new Map();   // file + source -> what it names (a planted edit rescans one file, not five hundred)

function scanJs(file, src, tops) {
  const key = tops.join() + '\0' + file + '\0' + src;
  if (SCANNED.has(key)) return SCANNED.get(key);
  const from = (spec) => posix.normalize(posix.join(posix.dirname(file), spec.split(/[?#]/)[0]));
  const imports = [], clauses = [], named = [];
  for (const m of src.matchAll(STATIC_RE)) { imports.push(['import', from(m[2])]); clauses.push([m[1], from(m[2])]); }
  for (const m of src.matchAll(BARE_RE)) imports.push(['import', from(m[1])]);
  for (const m of src.matchAll(DYNAMIC_RE)) { imports.push(['import()', from(m[1])]); clauses.push(['*', from(m[1])]); }
  for (const m of src.matchAll(URL_RE)) imports.push(['new URL', from(m[1])]);
  const token = new RegExp('(?<![\\w./-])((?:' + tops.join('|') + ')/[\\w./-]*)', 'g');
  for (const s of lex(src).strings) for (const m of s.matchAll(token)) named.push(m[1].replace(/\.+$/, ''));
  const blind = src.search(BLIND_RE) < 0 ? [] : Array.from(strip(src).noC.matchAll(BLIND_RE), (m) => m[1]);   // a comment may say it
  const got = { imports, clauses, named, blind };
  SCANNED.set(key, got);
  return got;
}

/** A page or stylesheet reference as a site path, or null when it leaves the site (another host, data:, #). */
function local(ref, dir) {
  if (!ref || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref)) return null;
  const path = ref.split(/[?#]/)[0];
  return posix.normalize(path.startsWith('/') ? path.slice(1) : posix.join(dir, path));   // the site sits at its domain's root
}

// ── THE CHECK ────────────────────────────────────────────────────────────
/**
 * Everything the site's own files ask for, against the site. Pure: `site.read` and `facts` are arguments, so the
 * proof hands this the real plan with one hole in it.
 * @param {{files: Map<string, number>, dead?: string[], repo: string[], read: (path: string) => string}} site
 * @param {Awaited<ReturnType<typeof artFacts>>} facts
 * @returns {{problems: string[], needs: {rule: string, via: string, path: string, by: string}[], bytes: number}}
 */
export function audit(site, facts, budget = SITE_BUDGET_BYTES) {
  const needs = [], problems = [];
  const need = (rule, via, path, by) => needs.push({ rule, via, path, by });
  const all = Array.from(site.files.keys());
  const repo = new Set(site.repo);
  const held = (p, stem) => (stem ? site.repo.some((f) => f.startsWith(p)) : repo.has(p));   // does the repository hold what a string names?
  const tops = Array.from(new Set(all.filter((f) => f.includes('/')).map((f) => f.split('/')[0])));
  const hosts = site.files.has('CNAME') ? [site.read('CNAME').trim()].flatMap((h) => [h, 'www.' + h]) : [];

  for (const page of all.filter((f) => /^[^/]+\.html$/.test(f))) {
    const html = site.read(page).replace(/<!--[\s\S]*?-->/g, '');
    for (const m of html.matchAll(/\b(?:src|href)\s*=\s*"([^"]*)"/g)) { const p = local(m[1], ''); if (p) need('SITE-1', 'tag', p, page); }
    for (const m of html.matchAll(/\bcontent\s*=\s*"https?:\/\/([^/"]+)\/([^"]+)"/g)) if (hosts.includes(m[1])) need('SITE-1', 'tag', local(m[2], ''), page);
    for (const m of html.matchAll(/<link\b[^>]*\brel\s*=\s*"[^"]*\bicon\b[^"]*"[^>]*>/g)) {
      const icon = local((/\bhref\s*=\s*"([^"]*)"/.exec(m[0]) || [])[1], ''), n = icon ? site.files.get(icon) : 0;
      if (n > ICON_MAX_BYTES) problems.push('SITE-13 ' + page + ' takes ' + icon + ' for its tab icon: ' + Math.round(n / 1024) + ' KB on every cold load, over ' + ICON_MAX_BYTES / 1024 + ' KB.');
    }
  }
  for (const file of all.filter((f) => f.endsWith('.css'))) {
    const css = site.read(file).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)|@import\s+['"]([^'"]+)['"]/g)) { const p = local(m[1] || m[2], posix.dirname(file)); if (p) need('SITE-3', 'url()', p, file); }
  }
  for (const file of all.filter((f) => f.endsWith('.js') && !f.startsWith(VENDOR))) {
    const got = scanJs(file, site.read(file), tops);
    for (const [via, p] of got.imports) need('SITE-2', via, p, file);
    for (const what of got.blind) problems.push('SITE-12 ' + file + ' builds an address from ' + what + ' (new URL(' + what + ', import.meta.url)): no reader can follow it, so what it loads is served beside the bundle, a second copy of every module the game already runs. Write the path out at each load.');
    for (const p of got.named) {
      const via = /\.[A-Za-z0-9]{1,5}$/.test(p) ? 'string' : 'stem';
      if (!LEFT_OUT.prefixes.some((x) => p.startsWith(x)) && held(p, via === 'stem')) need('SITE-4', via, p, file);
    }
    for (const [clause, target] of got.clauses) {
      const safe = LEFT_OUT.names[posix.basename(target)];
      if (!safe) continue;
      const names = clause.includes('*') ? ['*'] : (/\{([^}]*)\}/.exec(clause) || ['', ''])[1].split(',').map((n) => n.trim().split(/\s+as\s+/)[0]).filter(Boolean);
      const wired = names.filter((n) => !safe.includes(n));
      if (wired.length) problems.push('SITE-6 ' + file + ' takes ' + wired.join(', ') + ' from ' + target + ': that can draw the painted art, which is not published. Add its folder to PUBLISH (and drop it from LEFT_OUT) first.');
    }
  }
  if (facts.artSet !== 'pixel') problems.push('SITE-6 ITEM_ART_SET is ' + JSON.stringify(facts.artSet) + ': the painted set it switches to is not published (LEFT_OUT).');
  for (const via of ['item', 'supply', 'ability', 'head', 'atlas']) for (const p of facts[via]) need('SITE-5', via, p, 'the ' + via + ' rows');

  for (const p of facts.town) if (!site.files.has(p)) problems.push('SITE-15 ' + p + ' is what a town window paints with (town-iron/brush.js SHEETS) and is not in the site.');
  for (const p of facts.closed) if (site.files.has(p)) problems.push('SITE-15 ' + p + ' is drawn by closed grounds alone and is in the site: publishSet leaves it out until one of them opens (tools/lib/closed-art.mjs).');

  const missing = new Map();   // rule + path -> who asks
  for (const n of needs) {
    if (n.path.startsWith('../')) { problems.push(n.rule + ' ' + n.by + ' names ' + n.path + ', outside the site.'); continue; }
    const there = n.via === 'stem' ? all.some((f) => f.startsWith(n.path)) : site.files.has(n.path);
    if (there) continue;
    const key = n.rule + ' ' + n.path;
    missing.set(key, (missing.get(key) || new Set()).add(n.by));
  }
  for (const [key, by] of missing) {
    const who = Array.from(by);
    problems.push(key + ' is asked for by ' + who.slice(0, 3).join(', ') + (who.length > 3 ? ' +' + (who.length - 3) : '') + ' and is not in the site: add a PUBLISH row in tools/build-site.mjs, or stop naming it.');
  }
  const bytes = Array.from(site.files.values()).reduce((a, b) => a + b, 0);
  if (bytes > budget) problems.push('SITE-7 the site is ' + mb(bytes) + ' MB, over its ' + mb(budget) + ' MB budget. Largest: ' + Array.from(site.files).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([f, n]) => f + ' ' + mb(n)).join(', ') + '.');
  for (const row of site.dead || []) problems.push('SITE-8 the PUBLISH row ' + row + ' matches no file: a stale row or a typo.');
  for (const [rule, floor] of Object.entries(FLOORS)) {
    const n = needs.filter((x) => x.rule === rule).length;
    if (n < floor) problems.push('SITE-8 ' + rule + ' found ' + n + ' references, under its floor of ' + floor + ': its reader is not reading.');
  }
  problems.push(...stampProblems(site, all));
  for (const p of all) if (isLegalPage(p) && /<!--|-->/.test(site.read(p))) problems.push('SITE-14 ' + p + ' is served with an HTML comment in it: those are the notes to the owner and the lawyer (stripComments takes them out as the file is copied).');
  if (site.files.has(NOTES) && (site.read(NOTES).match(/^## v/gm) || []).length !== 1) problems.push('SITE-14 ' + NOTES + ' is served with more or less than its newest release (newestNotes cuts it as the file is copied).');
  return { problems, needs, bytes };
}

/* SITE-14's files: the policy pages, linked as plain Markdown by the front page. */
const isLegalPage = (rel) => /^legal\/.+\.md$/.test(rel);
/** A policy page without its <!-- notes --> and the blank lines they leave. Pure. */
export const stripComments = (text) => text.replace(/[ \t]*<!--[\s\S]*?-->/g, '').replace(/(\r?\n)(?:[ \t]*\r?\n){2,}/g, '$1$1');

/** SITE-9: every module specifier and page tag of the site, as it will be served, at the one release stamp. */
function stampProblems(site, all, floors = true) {
  if (!site.files.has('src/build-info.js')) return ['SITE-9 src/build-info.js is not in the site: nothing names the release to stamp.'];
  let build;
  try { build = readBuild('', site.read('src/build-info.js')); } catch (e) { return ['SITE-9 ' + e.message]; }
  const want = '?v=' + build.version, out = [], off = new Map();
  if (build.cache !== build.version) out.push('SITE-9 src/build-info.js says cache ' + build.cache + ' and version ' + build.version + ': a release is one string (./bump-version.sh writes both).');
  const flag = (file, what) => off.set(file, (off.get(file) || new Set()).add(what));
  let specs = 0, tags = 0;
  for (const file of all) {
    const kind = stampKind(file);
    if (kind === 'module') {
      const text = site.read(file);
      for (const s of moduleSpecifiers(text)) { specs++; if (s.query !== want) flag(file, "'" + s.spec + s.query + "'"); }
      for (const s of moduleStamps(text)) if (s.version !== build.version) flag(file, s.text);
    } else if (kind === 'page') {
      for (const t of pageTags(site.read(file))) { tags++; if (t.query !== want) flag(file, t.ref + t.query); }
    }
  }
  for (const [file, what] of off) {
    const l = Array.from(what);
    out.push('SITE-9 ' + file + ' is served with ' + l.length + ' reference(s) not at ' + want + ': ' + l.slice(0, 3).join(', ') + (l.length > 3 ? ' +' + (l.length - 3) : '')
      + '. The build stamps every relative specifier and page tag (tools/lib/version-stamp.mjs); a ?v= written in the source is a pin no release moves.');
  }
  if (floors && (specs < STAMP_FLOORS.specifiers || tags < STAMP_FLOORS.tags)) out.push('SITE-8 SITE-9 read ' + specs + ' module specifiers and ' + tags + ' page tags, under its floor of ' + STAMP_FLOORS.specifiers + ' and ' + STAMP_FLOORS.tags + ': its reader is not reading.');
  return out;
}

// ── THE BOOT PATH (SITE-10) ──────────────────────────────────────────────
export const BOOT_PAGE = 'play.html';
const CEILINGS_FILE = 'tests/boot-path.baseline.jsonl';
export const BOOT_BASELINE = join(ROOT, 'tests', 'boot-path.baseline.jsonl');
/* 'computer': the town and the new interface's own files, which a computer waits for before it draws anything (2026-12-31: 170 KB in some fifty chunks,
   asked for one round after another once the game half had run, and no ceiling saw them) */
export const BOOT_STAGES = Object.freeze(['sign-in', 'town', 'computer']);
/* What the page appends by hand before the town draws, which no import names: the icon atlas (src/app/glyphs-loader.js; the game screen waits for it).
   No ceiling counted it, and 46 of its 81 KB were icons nothing drew (2027-01-01). */
const BOOT_APPENDED = Object.freeze(['src/data/glyphs.js']);
/* A cut bigger than this is red until --boot-path-write locks it in, so the ceiling follows every real cut down. */
export const BOOT_SLACK = Object.freeze({ modules: 2, gzipBytes: 4096, files: 2, rounds: 0 });
/* What a raise or a write leaves above the measure (THE MERGE RULE 3): the margin for two lanes' code compressing a few bytes
   off the sum of its halves once merged. Counts merge exactly, so they get none. */
export const BOOT_ROOM = Object.freeze({ modules: 0, gzipBytes: 64, files: 0, rounds: 0 });
const MIN_WHY = 20;
/* Non-vacuity: a reader that found no page tag or no import measures nothing. */
const BOOT_FLOORS = Object.freeze({ 'sign-in': 4, town: 5, computer: 20 });

/** The files play.html itself asks for: classic and module scripts, stylesheets, preloads. { file, module }. */
export function pageLoads(html) {
  const out = [];
  for (const m of html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(script|link)\b([^>]*)>/g)) {
    const attr = (k) => (new RegExp('\\b' + k + '\\s*=\\s*"([^"]*)"').exec(m[2]) || [])[1];
    const ref = m[1] === 'script' ? attr('src') : /^(?:stylesheet|preload|modulepreload)$/.test(attr('rel') || '') ? attr('href') : null;
    const file = ref && local(ref, '');
    if (file) out.push({ file, module: m[1] === 'script' ? attr('type') === 'module' : attr('rel') === 'modulepreload' });
  }
  return out;
}

/** The repository paths a served game list names (src/app/game-modules.js: the source's modules, or the bundle's chunks). */
const listed = (text) => Array.from(text.matchAll(/['"](src\/[^'"]+\.js)['"]/g), (m) => m[1]);
export const gameList = (text) => listed(text.split('IRON_MODULES')[0]);
/** ...and what it asks for beside them on a computer: the new interface's own. */
export const ironList = (text) => listed(text.split('IRON_MODULES')[1] || '');

/**
 * THE WATERFALL (QA pass 14, 2026-12-04): the round in which a browser asks for each script and stylesheet of the boot path, the page
 * being round 1. A round is a trip to the server and back (Chrome's Fast 3G: 0.56 s). Chromium's preload scanner asks for NOTHING in a
 * document that carries a CSP meta, so a tag is asked for when the parser reaches it, and the parser waits at every blocking classic
 * script until it has arrived (measured on the local Pages copy, tools/load-bench.mjs: two blocking scripts first in <head> put every
 * other file two rounds back). With no CSP meta the scanner asks for every tag in round 2. A module's static import that nothing asked
 * for sooner comes one round after its importer. The game list (boot.js's preloads) is asked for once the sign-in graph has run.
 * `iron`: { named, entries }, the new interface's files the page asks for with that list, and its entries, asked for once the town is in.
 * Pure: the page, the graph and the lists are arguments. @returns {{ round: Map<string, number>, run: number }}
 */
export function waterfall(html, graph, list, iron = { named: [], entries: [] }) {
  const page = html.replace(/<!--[\s\S]*?-->/g, '');
  const scanner = !/<meta\b[^>]*http-equiv\s*=\s*"Content-Security-Policy"/i.test(page);
  const round = new Map();
  const ask = (file, r) => { if (file && (!round.has(file) || round.get(file) > r)) round.set(file, r); };
  let at = 2;   // the parser's round: the page has arrived
  for (const m of page.matchAll(/<(script|link)\b([^>]*)>/g)) {
    const attr = (k) => (new RegExp('\\b' + k + '\\s*=\\s*"([^"]*)"').exec(m[2]) || [])[1];
    const isLoad = m[1] === 'script' ? !!attr('src') : /^(?:stylesheet|preload|modulepreload)$/.test(attr('rel') || '');
    const file = isLoad ? local(m[1] === 'script' ? attr('src') : attr('href'), '') : null;
    if (!file) continue;
    ask(file, scanner ? 2 : at);
    const blocking = m[1] === 'script' && attr('type') !== 'module' && !/\b(?:async|defer)\b/.test(m[2]);
    if (blocking) at = Math.max(at, round.get(file) + 1);
  }
  const follow = (seeds) => {
    const todo = Array.from(seeds);
    while (todo.length) {
      const f = todo.shift(), r = round.get(f);
      for (const t of (graph.get(f) || { static: [] }).static) if (!round.has(t) || round.get(t) > r + 1) { round.set(t, r + 1); todo.push(t); }
    }
  };
  follow(round.keys());
  const run = Math.max(at, Math.max(...round.values()) + 1);   // the entry runs once its graph is in and the page is parsed
  for (const f of list.concat(iron.named)) ask(f, run);
  follow(list);
  const town = Math.max(...round.values());
  for (const f of iron.entries) ask(f, town + 1);
  follow(iron.named.concat(iron.entries));
  return { round, run };
}

/**
 * What a player loads to the sign-in screen and to the first town, as served. Pure: the site and its import graph
 * (tools/lib/site-delivery.mjs moduleGraph) are arguments, so the proof plants a growth into either.
 * @param {{files: Map<string, number>, read: (path: string) => string}} site
 * @param {Map<string, {static: string[], dynamic: string[]}>} graph
 */
export function bootPath(site, graph) {
  const loads = pageLoads(site.read(BOOT_PAGE));
  const closure = (seed) => {
    const set = new Set(seed);
    for (const f of set) for (const t of (graph.get(f) || { static: [] }).static) set.add(t);
    return set;
  };
  const signIn = closure(loads.map((l) => l.file));
  const list = (site.files.has(GAME_LIST) ? gameList(site.read(GAME_LIST)) : []).concat(BOOT_APPENDED.filter((f) => site.files.has(f)));
  const town = closure([...signIn, ...list]);
  /* the entry that never reads the list asks for none of it (the bundler drops an import nothing uses) */
  const reads = site.files.has(ENTRY) && site.read(ENTRY).includes('IRON_MODULES');
  const iron = { named: reads && site.files.has(GAME_LIST) ? ironList(site.read(GAME_LIST)) : [], entries: IRON_ENTRIES.filter((f) => site.files.has(f)) };
  const computer = closure([...town, ...iron.named, ...iron.entries]);
  const { round } = waterfall(site.read(BOOT_PAGE), graph, list, iron);
  const measure = (set) => {
    const files = Array.from(set).filter((f) => site.files.has(f)).sort();
    const gzip = files.reduce((a, f) => a + gzipSync(Buffer.from(site.read(f))).length, 0);
    const rounds = files.reduce((a, f) => Math.max(a, round.get(f) || 0), 0);
    return { modules: files.filter((f) => f.endsWith('.js')).length, files: files.length, gzipBytes: gzip, rounds, list: files };
  };
  return { 'sign-in': measure(signIn), town: measure(town), computer: measure(computer) };
}

/* WHAT A CEILING HOLDS: the modules and gzip bytes since 2026-11-19; the files a stage asks for (its requests for code and style) and the
   rounds it waits through (THE WATERFALL) since QA pass 14. A dimension's ceiling is the sum of the lines' moves on it (THE MERGE RULE). */
const DIMS = Object.freeze([
  { key: 'modules', say: (n) => n + ' modules' },
  { key: 'gzipBytes', say: (n) => kb(n) + ' KB gzip' },
  { key: 'files', say: (n) => n + ' files' },
  { key: 'rounds', say: (n) => n + ' rounds of requests' },
]);
const MOVE_ID = /^[0-9a-f]{8}$/, MOVE_DAY = /^\d{4}-\d{2}-\d{2}$/, MOVE_KEYS = 'id,move,on,why';

/** Why a parsed line is not one the tool writes, or '' when it is. */
function moveShape(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e) || Object.keys(e).sort().join() !== MOVE_KEYS) return 'its keys are not ' + MOVE_KEYS;
  if (!MOVE_ID.test(e.id)) return 'its id is not 8 hex digits';
  if (!MOVE_DAY.test(e.on)) return 'its day is not YYYY-MM-DD';
  if (typeof e.why !== 'string') return 'its reason is not text';
  const stages = e.move && typeof e.move === 'object' && !Array.isArray(e.move) ? Object.entries(e.move) : [];
  if (!stages.length) return 'it moves no stage';
  for (const [stage, dims] of stages) {
    if (!BOOT_STAGES.includes(stage)) return 'it moves a stage there is none of: ' + stage;
    const pairs = dims && typeof dims === 'object' && !Array.isArray(dims) ? Object.entries(dims) : [];
    if (!pairs.length) return 'it moves nothing on the ' + stage + ' stage';
    for (const [k, n] of pairs) {
      if (!DIMS.some((d) => d.key === k)) return 'it moves a dimension there is none of: ' + k;
      if (!Number.isInteger(n) || n === 0) return 'its ' + stage + ' ' + k + ' move is not a whole number other than 0';
    }
  }
  return '';
}

/**
 * The ceilings file's lines: { id, on, move, why, line, text } each, or { line, bad } for one the tool would not write.
 * Blank lines and '#' lines are notes. One id twice counts once when both lines are the same text (THE MERGE RULE 1).
 */
export function readMoves(text) {
  const out = [], seen = new Map();
  String(text).split('\n').forEach((raw, i) => {
    const t = raw.trim(), line = i + 1;
    if (!t || t.startsWith('#')) return;
    let e;
    try { e = JSON.parse(t); } catch { out.push({ line, bad: 'it is not JSON' }); return; }
    const bad = moveShape(e);
    if (bad) { out.push({ line, bad }); return; }
    const was = seen.get(e.id);
    if (was) { if (was.text !== t) out.push({ line, bad: 'its id ' + e.id + ' is line ' + was.line + '\'s, with another move or reason' }); return; }
    const move = { id: e.id, on: e.on, move: e.move, why: e.why, line, text: t };
    seen.set(e.id, move);
    out.push(move);
  });
  return out;
}

/** Each stage's ceilings: { modules, gzipBytes, files, rounds }, each the sum of the lines' moves on it, absent when no line moved it. */
export function ceilingsOf(moves) {
  const out = Object.fromEntries(BOOT_STAGES.map((s) => [s, {}]));
  for (const e of moves || []) if (!e.bad) for (const [s, dims] of Object.entries(e.move)) for (const [k, n] of Object.entries(dims)) out[s][k] = (out[s][k] || 0) + n;
  return out;
}
const raises = (e) => !e.bad && Object.values(e.move).some((dims) => Object.values(dims).some((n) => n > 0));

/** SITE-10 against the ceilings file's lines (readMoves). */
export function bootPathProblems(measured, moves) {
  const out = [], list = Array.isArray(moves) ? moves : [], ceilings = ceilingsOf(list);
  for (const e of list) {
    if (e.bad) out.push('SITE-10 ' + CEILINGS_FILE + ' line ' + e.line + ' is not a line the tool writes (' + e.bad + '): move a ceiling only with node tools/build-site.mjs --boot-path-raise "<why>" or --boot-path-write.');
    else if (raises(e) && String(e.why).trim().length < MIN_WHY) out.push('SITE-10 ' + CEILINGS_FILE + ' line ' + e.line + ' raises a ceiling with no reason (at least ' + MIN_WHY + ' characters): raise only with --boot-path-raise "<what grew and why>".');
  }
  for (const stage of BOOT_STAGES) {
    const m = measured[stage], c = ceilings[stage];
    if (m.modules < BOOT_FLOORS[stage]) out.push('SITE-8 SITE-10 found ' + m.modules + ' modules to the ' + stage + ' stage, under its floor of ' + BOOT_FLOORS[stage] + ': its reader is not reading.');
    if (!(m.rounds >= 2)) out.push('SITE-8 SITE-10 read ' + m.rounds + ' rounds of requests to the ' + stage + ' stage: its waterfall reader is not reading (the page itself is round 1).');
    if (!Object.keys(c).length) { out.push('SITE-10 the ' + stage + ' stage has no ceiling: node tools/build-site.mjs --boot-path-raise "<why>" pins it.'); continue; }
    const over = [], cut = [];
    for (const d of DIMS) {
      const at = c[d.key];
      if (!Number.isFinite(at)) { out.push('SITE-10 the ' + stage + ' stage has no ceiling on its ' + d.key + ': node tools/build-site.mjs --boot-path-write pins it at today\'s measure.'); continue; }
      if (m[d.key] > at) over.push(d.say(m[d.key]) + ' (ceiling ' + d.say(at) + ')');
      if (at - m[d.key] > BOOT_SLACK[d.key]) cut.push(d.say(at - m[d.key]));
    }
    if (over.length) out.push('SITE-10 a player now loads ' + over.join(' and ') + ' to the ' + stage + ' stage. Keep it off the boot path (an import() on need; a file the page asks for in a tag, never behind a blocking script), or raise with node tools/build-site.mjs --boot-path-raise "<what grew and why>".');
    if (cut.length) out.push('SITE-10 the ' + stage + ' stage is ' + cut.join(' and ') + ' under its ceiling: lock the cut in with node tools/build-site.mjs --boot-path-write.');
  }
  return out;
}

// ── THE DELIVERY (SITE-11) ───────────────────────────────────────────────
/**
 * Pure: `minified` maps each minified module to { before (stamped text), after (served text), drift }; `newUrl` is every
 * `new URL('….js', import.meta.url)` target the source loads (the logical audit's SITE-2 'new URL' needs); `missing` the
 * imports of the served graph no served file answers.
 */
export function deliveryProblems({ minified = new Map(), newUrl = [], missing = [], bundled = false, sheets = new Map() }) {
  const out = [];
  for (const [file, { source, served }] of sheets) {
    if (cssUnminified(served)) out.push('SITE-11 ' + file + ' is served as written (a comment or a line break): the delivery minifies every stylesheet (tools/lib/site-delivery.mjs minifyStylesheet).');
    const want = cssRules(narrowSheet(source)), got = cssRules(served);
    const at = Array.from({ length: Math.max(want.length, got.length) }, (_, i) => i).find((i) => want[i] !== got[i]) ?? -1;
    if (at >= 0) {
      out.push('SITE-11 ' + file + ' is served with ' + got.length + ' rules where its source has ' + want.length + ', and rule ' + (at + 1) + ' differs: the source has '
        + JSON.stringify(String(want[at]).slice(0, 120)) + ', the served copy ' + JSON.stringify(String(got[at]).slice(0, 120)) + '. A stylesheet is minified by whitespace only, never merged, dropped or moved.');
    }
  }
  for (const [file, m] of minified) {
    if (m.drift) out.push('SITE-11 ' + file + ' minifies differently at the publish target than at esnext: it uses syntax the target lowers or drops (tools/lib/site-delivery.mjs TARGET / SUPPORTED).');
    const specs = (t) => moduleSpecifiers(t).map((s) => s.spec + s.query).sort().join('\n');
    if (specs(m.before) !== specs(m.after)) out.push('SITE-11 ' + file + ' lost or changed a relative specifier when minified: ' + JSON.stringify(specs(m.before).split('\n').filter((s) => !specs(m.after).split('\n').includes(s)).slice(0, 3)));
  }
  if (bundled) {
    const urls = new Set(newUrl.filter((p) => p.endsWith('.js')));
    for (const p of urls) if (!(p in RUNTIME_MODULES) && !(p in RUNTIME_FILES)) out.push('SITE-11 ' + p + ' is loaded by a URL built at run time (new URL(…, import.meta.url)) and is neither a bundle entry nor a runtime file: add it to RUNTIME_MODULES (a module) or RUNTIME_FILES (read another way) in tools/lib/site-delivery.mjs.');
    for (const p of Object.keys(RUNTIME_MODULES).concat(Object.keys(RUNTIME_FILES))) if (!urls.has(p)) out.push('SITE-11 ' + p + ' is listed as loaded by URL at run time, and nothing in the source loads it so: drop its row (tools/lib/site-delivery.mjs).');
  }
  for (const p of missing) out.push('SITE-11 the served graph imports ' + p + ', which the site does not serve.');
  return out;
}

/** SITE-16. Pure: `needs` is [module, what it imports for its effect] as the source has it, `inputs` module -> the served file that holds it, `graph` the served static imports. */
export function orderProblems({ needs, inputs, graph }) {
  const out = [], held = needs.filter(([a, b]) => inputs.has(a) && inputs.has(b) && inputs.get(a) !== inputs.get(b));
  if (!held.length) return ['SITE-8 SITE-16 found no import for its effect that crosses two served files: its reader is not reading'];
  const statics = new Map(Array.from(graph, ([f, g]) => [f, g.static]));
  for (const [a, b] of held) {
    if (!reaches(statics, inputs.get(a), inputs.get(b))) out.push('SITE-16 ' + a + ' (served in ' + inputs.get(a) + ') runs without waiting for ' + b + ' (' + inputs.get(b) + '), which it imports for its effect: a word it reads while loading is blank.');
  }
  return out;
}

const kb = (n) => (n / 1024).toFixed(1);
const mb = (n) => (n / 1048576).toFixed(2);
const reader = (root) => { const held = new Map(); return (p) => { if (!held.has(p)) held.set(p, readFileSync(join(root, p), 'utf8')); return held.get(p); }; };
const summary = (files, bytes) => files.size.toLocaleString('en-US') + ' files, ' + mb(bytes) + ' MB (' + Math.round(100 * bytes / SITE_BUDGET_BYTES) + '% of the ' + mb(SITE_BUDGET_BYTES) + ' MB budget)';

// ── THE BUILD ────────────────────────────────────────────────────────────
/** Empty `out` for a rebuild. Only a folder this tool built (its marker) or an empty one is ever deleted. */
function prepare(out) {
  if (out === ROOT || (ROOT + sep).startsWith(out + sep)) throw new Error(out + ' holds the repository');
  if (!existsSync(out)) return;
  if (readdirSync(out).length && !existsSync(join(out, MARKER))) throw new Error(out + ' is not a folder this tool built (no ' + MARKER + '): delete it yourself, or pick another --out');
  rmSync(out, { recursive: true });
}

/** A file as the site serves it: a module or page with the release stamp written on (SITE-9), anything else as it is. */
const served = (rel, version) => (stampKind(rel) ? Buffer.from(stampFile(rel, readFileSync(join(ROOT, rel), 'utf8'), version))
  : isLegalPage(rel) ? Buffer.from(stripComments(readFileSync(join(ROOT, rel), 'utf8')))
    : rel === NOTES ? Buffer.from(newestNotes(readFileSync(join(ROOT, rel), 'utf8'))) : null);

export const DELIVERIES = Object.freeze(['bundle', 'minify', 'plain']);
const sizes = (out) => new Map(walk(out, null).filter((f) => f !== MARKER).map((f) => [f, statSync(join(out, f)).size]));

/**
 * The site into `out`: the plan copied and stamped and checked (SITE-1..9), then delivered (`deliver`: tools/lib/site-delivery.mjs)
 * and checked as served (SITE-10 against the ceilings file's `moves` when the delivery is the default one, SITE-11).
 */
async function build(out, deliver = DELIVERIES[0], moves = readMoves(readCeilings())) {
  const facts = await artFacts(), plan = publishSet(ROOT, PUBLISH, facts.closed), { version } = readBuild(ROOT);
  prepare(out);
  const want = new Map();
  for (const [rel, n] of plan.files) {
    mkdirSync(dirname(join(out, rel)), { recursive: true });
    const body = served(rel, version);
    if (body) writeFileSync(join(out, rel), body); else copyFileSync(join(ROOT, rel), join(out, rel));
    want.set(rel, body ? body.length : n);
  }
  writeFileSync(join(out, MARKER), 'Built by tools/build-site.mjs. This folder is deleted and rebuilt on every run.\n');
  const copied = sizes(out);
  const drift = Array.from(want).filter(([f, n]) => copied.get(f) !== n).map(([f]) => f).concat(Array.from(copied.keys()).filter((f) => !want.has(f)));
  const logical = reader(out);
  const got = audit({ ...plan, files: copied, read: logical }, facts);
  if (drift.length) got.problems.unshift('the copy is not the plan: ' + drift.slice(0, 5).join(', '));

  /* THE DELIVERY: every ES module minified, then (bundle) the page's graph bundled over it */
  const esbuild = deliver === 'plain' ? null : loadEsbuild(ROOT);
  const minified = new Map();
  let bundled = null;
  if (esbuild) {
    for (const rel of copied.keys()) {
      if (minifiableCss(rel)) { writeFileSync(join(out, rel), minifyStylesheet(esbuild, readFileSync(join(ROOT, rel), 'utf8'))); continue; }
      const before = logical(rel);
      const script = minifiableScript(rel, before);
      if (!script && !minifiable(rel, before)) continue;
      const { code, drift: d, parsed } = (script ? minifyScript : minifyModule)(esbuild, before);
      writeFileSync(join(out, rel), code);
      minified.set(rel, { before: parsed, after: code, drift: d });
    }
    if (deliver === 'bundle') {
      bundled = await bundleGame(esbuild, out, version, logical);
      for (const [rel, text] of bundled.files) { mkdirSync(dirname(join(out, rel)), { recursive: true }); writeFileSync(join(out, rel), text); minified.delete(rel); }
      writeFileSync(join(out, GAME_LIST), gameListText(bundled.game, bundled.iron));
      minified.delete(GAME_LIST);
      writeFileSync(join(out, BOOT_PAGE), preloadBlock(logical(BOOT_PAGE), bundled.signIn.concat(GAME_LIST), version));   // the list is boot.js's static import too
    }
  }
  const files = sizes(out), read = reader(out);
  const site = { files, read };
  /* every stylesheet as served, beside its source (a stylesheet carries no stamp: the repository's file is what was copied) */
  const sheets = new Map(esbuild ? Array.from(files.keys()).filter(minifiableCss).map((rel) => [rel, { source: readFileSync(join(ROOT, rel), 'utf8'), served: read(rel) }]) : []);
  /* the served graph, from the page, the game list and the runtime entries */
  const roots = pageLoads(read(BOOT_PAGE)).filter((l) => l.module).map((l) => l.file)
    .concat(files.has(GAME_LIST) ? gameList(read(GAME_LIST)) : [], Object.keys(RUNTIME_MODULES)).filter((f, i, a) => a.indexOf(f) === i && files.has(f));
  const graphOf = esbuild || loadEsbuildOrNull();
  let boot = null;
  if (graphOf) {
    const { graph, missing } = await moduleGraph(graphOf, read, (p) => files.has(p), roots);
    boot = bootPath(site, graph);
    const newUrl = got.needs.filter((n) => n.rule === 'SITE-2' && n.via === 'new URL').map((n) => n.path);
    got.problems.push(...deliveryProblems({ minified, newUrl, missing, bundled: !!bundled, sheets }));
    if (bundled) got.problems.push(...orderProblems({ needs: bundled.needs, inputs: bundled.inputs, graph }));
    if (esbuild) got.problems.push(...stampProblems(site, Array.from(files.keys()), false));   // the served stamps; the floors read the site as written
    if (deliver === DELIVERIES[0]) got.problems.push(...bootPathProblems(boot, moves));
  }
  return { ...got, files, boot, deliver, bytes: Array.from(files.values()).reduce((a, b) => a + b, 0) };
}

/** esbuild when it is installed, else null (a --deliver plain build reads its graph only when it can). */
function loadEsbuildOrNull() { try { return loadEsbuild(ROOT); } catch { return null; } }

/** tests/boot-path.baseline.jsonl as text, or '' when there is none. */
function readCeilings(file = BOOT_BASELINE) { return existsSync(file) ? readFileSync(file, 'utf8') : ''; }

/**
 * --boot-path-raise / --boot-path-write as one pure step: the move today's measure asks of `moves`, { stage: { dimension: change } },
 * or null when nothing moves. A raise moves each dimension over its ceiling (or never pinned), a write each one under it (or never
 * pinned) on a stage already pinned (THE MERGE RULE 2); either lands at the measure plus `room` (THE MERGE RULE 3).
 */
export function nextMove(moves, measured, how, room = BOOT_ROOM) {
  const ceilings = ceilingsOf(moves), move = {};
  for (const stage of BOOT_STAGES) {
    const m = measured[stage], c = ceilings[stage], pinned = Object.keys(c).length > 0, dims = {};
    for (const { key } of DIMS) {
      const at = c[key], to = m[key] + (room[key] || 0), never = !Number.isFinite(at);
      const goes = how === 'raise' ? never || m[key] > at : how === 'write' && pinned && (never || to < at);
      if (goes && to !== (at || 0)) dims[key] = to - (at || 0);
    }
    if (Object.keys(dims).length) move[stage] = dims;
  }
  return Object.keys(move).length ? move : null;
}

/** One line of the ceilings file, as the tool writes it. */
const moveLine = ({ id, on, move, why }) => JSON.stringify({ id, on, move, why });

/** A write's own reason: what it pinned for the first time, else the cut it locks in. */
const writeWhy = (move, ceilings) => {
  const said = Object.entries(move).map(([s, dims]) => s + ' ' + Object.entries(dims).map(([k, n]) =>
    Number.isFinite(ceilings[s][k]) ? k + ' ' + n : k + ' pinned at the measure').join(', '));
  return 'a cut locked in by --boot-path-write: ' + said.join('; ');
};

/** The notes the tool writes at the head of a new ceilings file. */
const CEILINGS_HEAD = Object.freeze([
  'The boot path\'s ceilings (tools/build-site.mjs SITE-10): the modules, files, gzip bytes and rounds of requests a player loads to the',
  'sign-in screen and to the first town, as the default delivery serves them. ONE MOVE PER LINE: {"id","on","move":{"<stage>":',
  '{"<dimension>":<signed change>}},"why"}. A stage\'s ceiling on a dimension is the SUM of every line\'s move on it.',
  'Only node tools/build-site.mjs --boot-path-raise "<why>" and --boot-path-write write here, and they only APPEND a line: never',
  'edit, reorder or fold one. Two lanes\' lines merge without a conflict (.gitattributes merge=union) and their sum is the merged',
  'tree\'s ceiling: THE MERGE RULE in the tool\'s header.',
]);

/**
 * Append `move` to the ceilings file as one line with a fresh id (a new file starts with CEILINGS_HEAD). Never rewrites a line
 * already there: under merge=union that is what keeps two lanes' raises a clean merge. @returns the line written.
 */
export function appendMove(file, move, why, on = new Date().toISOString().slice(0, 10)) {
  const was = existsSync(file) ? readFileSync(file, 'utf8') : CEILINGS_HEAD.map((l) => '# ' + l).join('\n') + '\n';
  const taken = new Set(readMoves(was).map((e) => e.id));
  let id;
  do id = randomBytes(4).toString('hex'); while (taken.has(id));
  const line = moveLine({ id, on, move, why });
  writeFileSync(file, was + (was === '' || was.endsWith('\n') ? '' : '\n') + line + '\n');
  return line;
}

async function leftOut(every) {
  const plan = publishSet(ROOT, PUBLISH, await closedSheets(ROOT)).files, groups = new Map(), rows = [];
  for (const f of walk(ROOT, new Set(['assets'])).filter((x) => x.includes('/') && !plan.has(x))) {
    const key = f.split('/').slice(0, f.startsWith('assets/icons-bundle/') ? 3 : 2).join('/') + '/';
    const g = groups.get(key) || { n: 0, bytes: 0 };
    g.n++; g.bytes += statSync(join(ROOT, f)).size;
    groups.set(key, g); rows.push(f);
  }
  const total = Array.from(groups.values()).reduce((a, g) => ({ n: a.n + g.n, bytes: a.bytes + g.bytes }), { n: 0, bytes: 0 });
  for (const [key, g] of Array.from(groups).sort((a, b) => b[1].bytes - a[1].bytes)) console.log(mb(g.bytes).padStart(8) + ' MB ' + String(g.n).padStart(5) + '  ' + key);
  console.log(mb(total.bytes).padStart(8) + ' MB ' + String(total.n).padStart(5) + '  left out under assets/ (still in the repository; no page, module, stylesheet or art row asks for one)');
  if (every) for (const f of rows) console.log(f);
}

// ── THE PROOF ────────────────────────────────────────────────────────────
async function selftest() {
  /* the site as the build writes it: every module and page stamped at the release (the source may carry stamps or not) */
  const facts = await artFacts(), plan = publishSet(ROOT, PUBLISH, facts.closed), { version } = readBuild(ROOT), raw = reader(ROOT);
  const read = (p) => (isLegalPage(p) ? stripComments(raw(p)) : p === NOTES ? newestNotes(raw(p)) : stampFile(p, raw(p), version));
  const clean = audit({ ...plan, read }, facts);
  /* a real file one reader asks for: one that no other reader also asks for when there is such a file, so the named rule stands alone */
  const pick = (rule, via) => {
    const mine = clean.needs.filter((n) => n.rule === rule && n.via === via && plan.files.has(n.path));
    const others = new Set(clean.needs.filter((n) => n.rule !== rule || n.via !== via).map((n) => n.path));
    return (mine.find((n) => !others.has(n.path)) || mine[0] || {}).path;
  };
  const without = (path) => { const files = new Map(plan.files); files.delete(path); return { ...plan, files, read }; };
  /* the source of `file` gained `more`, and the build stamped it */
  const grown = (file, more, repo = plan.repo) => ({ ...plan, repo, read: (p) => (p === file ? stampFile(p, raw(p) + more, version) : read(p)) });
  /* one served file as `edit` leaves it, after the build */
  const served = (file, edit) => ({ ...plan, read: (p) => (p === file ? edit(read(p)) : read(p)) });
  const host = clean.needs.find((n) => n.rule === 'SITE-2' && n.via === 'import').by;   // any real module to plant a line into
  const near = posix.dirname(host) + '/';
  const toArt = posix.relative(posix.dirname(host), 'src/data/item-art.js').replace(/^(?!\.)/, './');
  /* an art family no PUBLISH row has heard of, as if a lane had just added its first file to the repository */
  const HORN = 'assets/sfx/horn.ogg', withHorn = plan.repo.concat(HORN);
  const hole = (name, rule, via) => { const path = pick(rule, via); return [name + (path ? ': ' + path : ''), path && without(path), facts, undefined, rule, path]; };
  /* SITE-15 both ways: a closed sheet in the site, and a ground that opened with its sheet still left out (the first staged map with a sheet of its own) */
  const shut = facts.closed[0] || 'assets/world/atlas-havora.png', { STAGED_MAPS } = await import('../src/data/world/maps/index.js');
  let opens = null;
  for (const m of STAGED_MAPS) {
    if (opens) break;
    const after = await artFacts(ROOT, [m.id]), sheet = facts.closed.find((p) => after.atlas.includes(p));
    if (sheet) opens = { sheet, facts: after };
  }
  const cases = [
    ['the real publish set', { ...plan, read }, facts, undefined, null],
    hole('a file a page tag names is missing', 'SITE-1', 'tag'),
    hole('a statically imported module is missing', 'SITE-2', 'import'),
    ['a module imported second on its line is missing', grown(host, "\nimport { a } from './" + posix.basename(host) + "'; import { b } from './never-built.js';\n"), facts, undefined, 'SITE-2', near + 'never-built.js'],
    ['a module behind a literal import() is missing', grown(host, "\nimport('./never-built.js');\n"), facts, undefined, 'SITE-2', near + 'never-built.js'],
    ['a module behind new URL(…, import.meta.url) is missing', grown(host, "\nexport const BODY = new URL('./never-built.js?v=1', import.meta.url).href;\n"), facts, undefined, 'SITE-2', near + 'never-built.js'],
    hole('a stylesheet url() is missing', 'SITE-3', 'url()'),
    hole('a file a module names in a string is missing', 'SITE-4', 'string'),
    ['a module names a new file the allowlist has not heard of', grown(host, "\nexport const HORN = '<audio src=\"" + HORN + "?v=1\">';\n", withHorn), facts, undefined, 'SITE-4', HORN],
    ['a module names a new folder the allowlist has not heard of', grown(host, "\nexport const SFX_DIR = 'assets/sfx/';\n", withHorn), facts, undefined, 'SITE-4', 'assets/sfx/'],
    hole('an item icon is missing', 'SITE-5', 'item'),
    hole('a basic supply icon is missing', 'SITE-5', 'supply'),
    hole('an ability tile is missing', 'SITE-5', 'ability'),
    hole('an atlas file is missing', 'SITE-5', 'atlas'),
    ['a closed ground\'s sheet is published: ' + shut, { ...plan, files: new Map(plan.files).set(shut, 64), read }, { ...facts, closed: facts.closed.concat(shut) }, undefined, 'SITE-15', shut],
    ['a town window paints with a closed ground\'s sheet (Choose a Side stood on a missing road, 2026-12-25)', { ...plan, read }, { ...facts, town: facts.town.concat(shut) }, undefined, 'SITE-15', shut],
    ...(opens ? [['a ground opens and its sheets stay home: ' + opens.sheet, { ...plan, read }, opens.facts, undefined, 'SITE-5', opens.sheet]] : []),
    ['a module wires the painted item set back', grown(host, "\nimport { wiredIconMap } from '" + toArt + "';\n"), facts, undefined, 'SITE-6', 'wiredIconMap'],
    ['the item art switch is flipped to painted', { ...plan, read }, { ...facts, artSet: 'painted' }, undefined, 'SITE-6', 'ITEM_ART_SET'],
    ['the site is a byte over its budget', { ...plan, read }, facts, clean.bytes - 1, 'SITE-7', 'budget'],
    ['a PUBLISH row that matches nothing', { ...publishSet(ROOT, PUBLISH.concat('assets/sfx/*.ogg'), facts.closed), read }, facts, undefined, 'SITE-8', 'assets/sfx/*.ogg'],
    ['a module reader that reads nothing', { ...plan, read: (p) => (p.endsWith('.js') ? '' : read(p)) }, facts, undefined, 'SITE-8', 'SITE-2'],
    ['a module the build left unstamped (served stale for ten minutes after a release)', served(host, (t) => stripFile(host, t)), facts, undefined, 'SITE-9', host],
    ['a specifier at another release (the b493 double load: one module, two keys, two states)', served(host, (t) => t.replace('?v=' + version, '?v=0.0.1')), facts, undefined, 'SITE-9', '?v=0.0.1'],
    ['a page whose tags the build left unstamped (the kill-switch reads the release off them)', served('play.html', (t) => stripFile('play.html', t)), facts, undefined, 'SITE-9', 'play.html'],
    ['a quoted ?v= pin in the source (b511: a cache lock no release moves)', grown(host, "\nexport const PIN = BASE + '?v=88';\n"), facts, undefined, 'SITE-9', "'?v=88'"],
    ['build-info names two releases (cache is not version)', served('src/build-info.js', (t) => t.replace(/(cache:\s*')[^']*'/, "$10.0.1'")), facts, undefined, 'SITE-9', 'says cache'],
    ['a window behind a helper that builds its address (src/shell/renderers.js 12-09)', grown(host, "\nconst at = (rel) => new URL(rel, import.meta.url).href;\nexport const LATE = at('./" + posix.basename(host) + "');\n"), facts, undefined, 'SITE-12', host],
    ['a policy page served with its notes', served('legal/PRIVACY_POLICY.md', () => raw('legal/PRIVACY_POLICY.md')), facts, undefined, 'SITE-14', 'legal/PRIVACY_POLICY.md'],
    ['the changelog served with every old release', served(NOTES, () => raw(NOTES)), facts, undefined, 'SITE-14', NOTES],
    ['the tab icon is a big picture again', served('play.html', (t) => t.replace('assets/brand/hearthrise-icon.png', 'assets/brand/share-party.jpg')), facts, undefined, 'SITE-13', 'share-party.jpg'],
    ['CONTROL a comment that says new URL(rel, import.meta.url)', grown(host, "\n// at(rel) was new URL(rel, import.meta.url)\n"), facts, undefined, null],
    ['CONTROL a runtime module URL at its importer\'s own stamp (game-master.js)', grown(host, "\nexport const LATE = new URL('./" + posix.basename(host) + "', import.meta.url).href + new URL(import.meta.url).search;\n"), facts, undefined, null],
    ['CONTROL a comment that names the new file', grown(host, "\n// the horn is '" + HORN + "'\n/* under `assets/sfx/` */\n", withHorn), facts, undefined, null],
    ['CONTROL a string that names what the repository does not hold', grown(host, "\nexport const ORIGIN = ['src/never-was.js', '" + HORN + "', 'assets/voice/'];\n"), facts, undefined, null],
    ['CONTROL one more published file nothing asks for', { ...plan, files: new Map(plan.files).set('assets/ui/spare.png', 64), read }, facts, undefined, null],
  ];
  let bad = 0;
  for (const [name, site, f, budget, rule, needle] of cases) {
    if (!site) { console.log('✗ ' + name + ' → HARNESS: nothing on the real tree to plant this into'); bad++; continue; }
    const got = audit(site, f, budget).problems;
    const ok = rule === null ? got.length === 0 : got.some((p) => p.startsWith(rule + ' ') && p.includes(needle));
    if (!ok) bad++;
    console.log((ok ? '✓ ' : '✗ ') + name + ' → ' + (got[0] ? got[0].slice(0, 150) : 'GREEN') + ' (want ' + (rule || 'GREEN') + ')');
  }
  const delivered = await deliveryCases(plan, read, clean);
  bad += delivered.bad;
  if (bad) { console.error('✗ build-site --selftest: ' + bad + ' case(s) wrong'); return 1; }
  console.log('✓ build-site --selftest: all ' + (cases.length + delivered.n) + ' cases behave');
  return 0;
}

/** SITE-10 and SITE-11, planted into the site as written (its graph read by esbuild, as the build reads the served one). */
async function deliveryCases(plan, read, clean) {
  const esbuild = loadEsbuild(ROOT);
  const files = plan.files, has = (p) => files.has(p), site = { files, read };
  const roots = pageLoads(read(BOOT_PAGE)).filter((l) => l.module).map((l) => l.file).concat(gameList(read(GAME_LIST)), IRON_ENTRIES);
  const { graph, missing } = await moduleGraph(esbuild, read, has, roots);
  const measured = bootPath(site, graph);
  /* the ceilings file as the tool writes it, read back by readMoves: pinAt() pins every stage at the measure (or as `edit` moves it) */
  let ids = 0;
  const lineOf = (move, why = 'the measure, pinned by the proof') => moveLine({ id: (++ids).toString(16).padStart(8, '0'), on: '2026-11-19', move, why });
  const fileOf = (...lines) => readMoves(lines.join('\n'));
  const dimsOf = (m) => ({ modules: m.modules, gzipBytes: m.gzipBytes, files: m.files, rounds: m.rounds });
  const pinLine = (edit = (s, m) => m) => lineOf(Object.fromEntries(BOOT_STAGES.map((s) => [s, dimsOf(edit(s, measured[s]))])));
  const grownBy = (by) => Object.fromEntries(BOOT_STAGES.map((s) => [s, { ...measured[s], gzipBytes: measured[s].gzipBytes + (by[s] || 0) }]));
  /* THE MERGE RULE: lanes A and B raise over one base; a union merge keeps both lines. Their growths and the merged tree's error are
     the solid-props merge's (385134b9c6: sign-in -2 and -2, town +153 and +2,034, the merge +4 bytes off the sum on both stages). */
  const base = pinLine(), raisedBy = (by, why) => lineOf(nextMove(fileOf(base), grownBy(by), 'raise'), why);
  const laneA = raisedBy({ 'sign-in': -2, town: 153 }, 'lane A: the tutorial ladder, +0.2 KB town'), laneB = raisedBy({ 'sign-in': -2, town: 2034 }, 'lane B: solid-prop blocks, +2.0 KB town');
  const mergedTree = grownBy({ 'sign-in': -2 - 2 + 4, town: 153 + 2034 + 4 });
  /* 1 KB and more of code the gzip cannot shrink (a 32-bit LCG's high bits, 64 symbols), for the ceiling the tool raised over the measure */
  let seed = 0x2545f491;
  const kbNoise = Array.from({ length: 2000 }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-'[(seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 26]).join('');
  const kbHeavier = bootPath({ files, read: (p) => (p === ENTRY ? read(p) + '\nexport const NOISE = `' + kbNoise + '`;\n' : read(p)) }, graph);
  const raisedFile = fileOf(base, raisedBy({ 'sign-in': 300 }, 'a lane grew the sign-in screen by 300 bytes, raised by the tool'));
  const overRaised = kbHeavier['sign-in'].gzipBytes - ceilingsOf(raisedFile)['sign-in'].gzipBytes;
  /* THE WATERFALL's plants: the page with its blocking head scripts back in front of its tags (before QA pass 14), a game module the
     list no longer names (asked for one round after its importer), one more stylesheet the page links */
  const page = read(BOOT_PAGE), list = gameList(read(GAME_LIST));
  const HEAD_SCRIPTS = /<script (?:async )?src="src\/platform\/(?:https-upgrade|sw-killswitch)\.js[^"]*"><\/script>\r?\n/g;
  const scriptsFirst = page.replace(HEAD_SCRIPTS, '').replace(/(<meta charset="utf-8">\r?\n)/, (all) => all + (page.match(HEAD_SCRIPTS) || []).join('').split('<script async ').join('<script '));
  const pageAs = (html, listText) => ({ files, read: (p) => (p === BOOT_PAGE && html ? html : p === GAME_LIST && listText ? listText : read(p)) });
  /* the plant takes a listed module that another listed one imports AND whose own imports run to the waterfall's floor: one at the
     floor's height or less moves no stage's rounds (its importer's round plus its own chain is still the deepest), so it proves nothing */
  const without = (g) => read(GAME_LIST).split("'" + g + "'").join("'src/never-listed.js'");
  const deeper = (g) => { const b = bootPath(pageAs(null, without(g)), graph); return BOOT_STAGES.some((st) => b[st].rounds > measured[st].rounds); };
  const imported = list.find((g) => list.some((f) => f !== g && (graph.get(f) || { static: [] }).static.includes(g)) && deeper(g));
  const listLess = imported ? without(imported) : null;
  /* the new interface's files named in the list, as the bundle names them; then a list that lost them, and an entry that never asks */
  const late = measured.computer.list.filter((f) => f.endsWith('.js') && !measured.town.list.includes(f));
  const ironText = read(GAME_LIST).replace('IRON_MODULES = Object.freeze([])', 'IRON_MODULES = Object.freeze(' + JSON.stringify(late) + ')');
  const ironNamed = bootPath(pageAs(null, ironText), graph);
  const deaf = bootPath({ files, read: (p) => (p === GAME_LIST ? ironText : p === ENTRY ? read(p).split('IRON_MODULES').join('NOTHING') : read(p)) }, graph);
  const ironPin = fileOf(lineOf(Object.fromEntries(BOOT_STAGES.map((s) => [s, dimsOf({ ...ironNamed[s], gzipBytes: ironNamed[s].gzipBytes + 4096 })]))));
  const oneSheetMore = page.replace('</head>', '<link rel="stylesheet" href="src/styles/notice.css">\n</head>');
  const pinAt = (edit) => fileOf(pinLine(edit));
  /* the sign-in entry imports the game half statically (lane b-first-load's 520 files before the form, back) */
  const leaked = new Map(graph);
  leaked.set(ENTRY, { ...graph.get(ENTRY), static: graph.get(ENTRY).static.concat('src/app/game-half.js') });
  /* 4 KB of code the gzip cannot shrink, in a module the sign-in screen loads */
  const noise = Array.from({ length: 4096 }, (_, i) => String.fromCharCode(33 + ((i * 7919 + (i >> 3) * 104729) % 89))).join('').replace(/[`$\\]/g, 'x');
  const heavier = { files, read: (p) => (p === ENTRY ? read(p) + '\nexport const NOISE = `' + noise + '`;\n' : read(p)) };
  const planted = (p) => (p === ENTRY ? read(p) + "\nimport './never-built.js';\n" : read(p));
  const minified = (file, text) => { const m = minifyModule(esbuild, text); return new Map([[file, { before: m.parsed, after: m.code, drift: m.drift }]]); };
  const newUrl = clean.needs.filter((n) => n.rule === 'SITE-2' && n.via === 'new URL').map((n) => n.path);
  /* every published stylesheet as the delivery serves it; the planted cases change windows.css (the most rules) after the minify */
  const css = Array.from(files.keys()).filter(minifiableCss);
  const sheets = new Map(css.map((rel) => [rel, { source: read(rel), served: minifyStylesheet(esbuild, read(rel)) }]));
  const SHEET = 'src/styles/windows.css', sheet = sheets.get(SHEET) || { source: '', served: '' };
  const end = (k) => { let at = 0; for (let i = 0; i < k; i++) at = sheet.served.indexOf('}', at) + 1; return at; };   // past its k-th rule (its first rules are top-level)
  const [r1, r2, r3] = [end(1), end(2), end(3)], cut = (a, b) => sheet.served.slice(a, b);
  /* SITE-16: the entry loads both chunks, as esbuild writes them; `waits` is what the guide's own chunk imports */
  const order = (waits) => ({ needs: [['src/party-guide.js', 'src/late/sinks.js']], inputs: new Map([['src/party-guide.js', 'guide.js'], ['src/late/sinks.js', 'words.js']]),
    graph: new Map([['party.js', { static: ['guide.js', 'words.js'] }], ['guide.js', { static: waits }], ['between.js', { static: ['words.js'] }], ['words.js', { static: [] }]]) });
  const servedAs = (text) => new Map(sheets).set(SHEET, { ...sheet, served: text });
  const cases = [
    ['CONTROL the boot path at its own measure', () => bootPathProblems(measured, pinAt()), null],
    ['CONTROL a cut inside the slack', () => bootPathProblems(measured, pinAt((s, m) => ({ ...m, modules: m.modules + BOOT_SLACK.modules, gzipBytes: m.gzipBytes + BOOT_SLACK.gzipBytes, files: m.files + BOOT_SLACK.files }))), null],
    ['the sign-in entry imports the game half statically', () => bootPathProblems(bootPath(site, leaked), pinAt()), 'SITE-10', 'to the sign-in stage'],
    ['4 KB more code the sign-in screen loads', () => bootPathProblems(bootPath(heavier, graph), pinAt()), 'SITE-10', 'KB gzip (ceiling'],
    ['the icon atlas grows by a kilobyte and more (a script the page appends, which no import names)',
      () => bootPathProblems(bootPath({ files, read: (p) => (p === 'src/data/glyphs.js' ? read(p) + '\n// ' + kbNoise + '\n' : read(p)) }, graph), pinAt()), 'SITE-10', 'to the town stage'],
    ['a cut past the slack, not locked in', () => bootPathProblems(measured, pinAt((s, m) => ({ ...m, gzipBytes: m.gzipBytes + BOOT_SLACK.gzipBytes + 1 }))), 'SITE-10', 'lock the cut in'],
    ['a raise line with no reason', () => bootPathProblems(measured, fileOf(pinLine((s, m) => (s === 'town' ? { ...m, gzipBytes: m.gzipBytes - 1 } : m)), lineOf({ town: { gzipBytes: 1 } }, ''))), 'SITE-10', 'no reason'],
    ['a stage never pinned', () => bootPathProblems(measured, fileOf(lineOf({ town: dimsOf(measured.town) }))), 'SITE-10', 'no ceiling'],
    ['CONTROL two lanes\' raises over one base, both lines kept by a union merge: the merged tree is under their sum', () => bootPathProblems(mergedTree, fileOf(base, laneA, laneB)), null],
    ['the merged tree, with the second lane\'s line lost (the old shape kept one side)', () => bootPathProblems(mergedTree, fileOf(base, laneA)), 'SITE-10', 'KB gzip (ceiling'],
    ['1 KB more code the sign-in screen loads, past a ceiling the tool raised (its room included)',
      () => (overRaised >= 1024 ? bootPathProblems(kbHeavier, raisedFile) : ['HARNESS the planted code is only ' + overRaised + ' bytes over the ceiling']), 'SITE-10', 'KB gzip (ceiling'],
    ['CONTROL a raise moves only what is over (a module of headroom on the base stays, for no lane beside it to lock in again)', () => {
      const move = nextMove(pinAt((s, m) => ({ ...m, modules: m.modules + 1 })), grownBy({ 'sign-in': 300 }), 'raise');
      return JSON.stringify(move) === JSON.stringify({ 'sign-in': { gzipBytes: 300 + BOOT_ROOM.gzipBytes } }) ? [] : ['the raise moved ' + JSON.stringify(move)];
    }, null],
    ['CONTROL a cut past the slack, locked in by the write\'s line', () => {
      const cutTree = grownBy({ town: -10000 }), before = pinAt(), move = nextMove(before, cutTree, 'write');
      const red = bootPathProblems(cutTree, before).some((p) => p.includes('lock the cut in'));
      return red && move ? bootPathProblems(cutTree, fileOf(pinLine(), lineOf(move, 'a cut locked in by the proof'))) : ['HARNESS the cut was ' + (red ? '' : 'not ') + 'red before, the write moved ' + JSON.stringify(move)];
    }, null],
    ['CONTROL one line twice (a union merge kept a cherry-picked line twice): it counts once', () => bootPathProblems(measured, fileOf(base, base)), null],
    ['a line a hand broke', () => bootPathProblems(measured, fileOf(base, '{"id":"0badc0de","on":"2026-12-10","move":{"town":')), 'SITE-10', 'is not a line the tool writes (it is not JSON)'],
    ['one id on two lines that differ (a hand edit a union merge kept beside the tool\'s line)', () => bootPathProblems(measured, fileOf(base, base.replace(/"why":"[^"]*"/, '"why":"the measure, edited by hand"'))), 'SITE-10', 'with another move or reason'],
    ['a line that moves a dimension there is none of', () => bootPathProblems(measured, fileOf(base, lineOf({ town: { kilobytes: 1 } }, 'a move the tool would never write'))), 'SITE-10', 'there is none of: kilobytes'],
    ['a boot path reader that reads nothing', () => bootPathProblems(bootPath({ files, read: (p) => (p === BOOT_PAGE ? '<html></html>' : read(p)) }, new Map()), pinAt()), 'SITE-8', 'SITE-10'],
    ['the blocking head scripts in front of the page\'s tags again (no preload scanner under a CSP meta: two rounds on every file)',
      () => (page.match(HEAD_SCRIPTS) || []).length === 2 && scriptsFirst !== page ? bootPathProblems(bootPath(pageAs(scriptsFirst), graph), pinAt()) : ['HARNESS the head scripts are not where the plant expects'], 'SITE-10', 'rounds of requests (ceiling'],
    ['a game module the list no longer names (asked for a round after its importer)',
      () => (imported ? bootPathProblems(bootPath(pageAs(null, listLess), graph), pinAt()) : ['HARNESS no listed module another listed one imports']), 'SITE-10', 'rounds of requests (ceiling'],
    ['CONTROL the new interface\'s files asked for beside the game half', () => (late.length > 20 ? bootPathProblems(ironNamed, ironPin) : ['HARNESS only ' + late.length + ' files are the new interface\'s own']), null],
    ['the new interface\'s files are no longer in the list (asked for one round after another once the town is in)', () => bootPathProblems(measured, ironPin), 'SITE-10', 'rounds of requests (ceiling'],
    ['the entry never asks for the new interface\'s files', () => bootPathProblems(deaf, ironPin), 'SITE-10', 'rounds of requests (ceiling'],
    ['one more stylesheet the page links', () => bootPathProblems(bootPath(pageAs(oneSheetMore), graph), pinAt()), 'SITE-10', 'files (ceiling'],
    ['a stage whose files and rounds were never pinned', () => bootPathProblems(measured, fileOf(lineOf(Object.fromEntries(BOOT_STAGES.map((s) => [s, { modules: measured[s].modules, gzipBytes: measured[s].gzipBytes }])), 'pinned before QA pass 14 by the proof'))), 'SITE-10', 'no ceiling on its files'],
    ['CONTROL every runtime URL load the source makes is an entry or a listed file', () => deliveryProblems({ newUrl, missing, bundled: true }), null],
    ['a new runtime URL load nobody listed', () => deliveryProblems({ newUrl: newUrl.concat('src/shell/windows/never-listed.js'), bundled: true }), 'SITE-11', 'never-listed.js'],
    ['a listed runtime load the source no longer makes', () => deliveryProblems({ newUrl: newUrl.filter((p) => !(p in RUNTIME_MODULES)), bundled: true }), 'SITE-11', 'drop its row'],
    ['syntax the publish target lowers (a ||= b is ES2021)', () => deliveryProblems({ minified: minified('src/x.js', 'export let a = 0; export const f = (b) => { a ||= b; };') }), 'SITE-11', 'differently at the publish target'],
    ['CONTROL import attributes survive the target (src/world/atlas.js)', () => deliveryProblems({ minified: minified('src/x.js', "export const j = (u) => import(u, { with: { type: 'json' } });") }), null],
    ['a minified module lost a specifier', () => deliveryProblems({ minified: new Map([['src/x.js', { before: "import './a.js?v=1';", after: '', drift: false }]]) }), 'SITE-11', 'lost or changed'],
    ['the served graph imports a file the site lacks', async () => deliveryProblems({ missing: (await moduleGraph(esbuild, planted, has, [ENTRY])).missing }), 'SITE-11', 'never-built.js'],
    ['CONTROL a module\'s chunk waits for the words it imports, through another chunk', () => orderProblems(order(['between.js'])), null],
    ['a chunk that runs before the words it imports (the Party window\'s guides, v0.3.43)', () => orderProblems(order([])), 'SITE-16', 'src/party-guide.js (served in guide.js) runs without waiting for src/late/sinks.js'],
    ['an order reader that reads nothing', () => orderProblems({ ...order([]), needs: [] }), 'SITE-8', 'SITE-16'],
    ['CONTROL every published stylesheet as the delivery minifies it', () => (css.length >= 10 && sheet.source ? deliveryProblems({ sheets }) : ['HARNESS ' + css.length + ' stylesheets']), null],
    ['a stylesheet served as written (the minify step gone)', () => deliveryProblems({ sheets: servedAs(sheet.source) }), 'SITE-11', SHEET + ' is served as written'],
    ['a minified stylesheet that dropped a rule', () => deliveryProblems({ sheets: servedAs(cut(0, r1) + cut(r2)) }), 'SITE-11', 'rules where its source has'],
    ['a minified stylesheet with two rules swapped (the cascade order moved)', () => deliveryProblems({ sheets: servedAs(cut(0, r1) + cut(r2, r3) + cut(r1, r2) + cut(r3)) }), 'SITE-11', 'rule 2 differs'],
    ['a minified stylesheet that lost a declaration', () => deliveryProblems({ sheets: servedAs(cut(0, r1) + cut(r1, r2).replace(/;[^;{}]*\}$/, '}') + cut(r2)) }), 'SITE-11', 'rule 2 differs'],
  ];
  let bad = 0;
  for (const [name, run, rule, needle] of cases) {
    const got = await run();
    const ok = rule === null ? got.length === 0 : got.some((p) => p.startsWith(rule + ' ') && p.includes(needle));
    if (!ok) bad++;
    console.log((ok ? '✓ ' : '✗ ') + name + ' → ' + (got[0] ? got[0].slice(0, 150) : 'GREEN') + ' (want ' + (rule || 'GREEN') + ')');
  }
  return { n: cases.length, bad };
}

// ── THE CLI ──────────────────────────────────────────────────────────────
if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  try {
    if (args.includes('--selftest')) process.exit(await selftest());
    if (args.includes('--left-out')) { await leftOut(args.includes('--all')); process.exit(0); }
    const opt = (k) => (args.includes(k) ? String(args[args.indexOf(k) + 1] || '') : null);
    const deliver = opt('--deliver') || DELIVERIES[0];
    if (!DELIVERIES.includes(deliver)) throw new Error('--deliver takes ' + DELIVERIES.join(' | ') + ', not ' + JSON.stringify(deliver));
    const raise = opt('--boot-path-raise'), lower = args.includes('--boot-path-write'), report = args.includes('--boot-path');
    if (raise !== null && raise.trim().length < MIN_WHY) throw new Error('--boot-path-raise needs its reason: what grew and why (at least ' + MIN_WHY + ' characters)');
    if ((raise !== null || lower) && deliver !== DELIVERIES[0]) throw new Error('the ceilings judge the default delivery (' + DELIVERIES[0] + ') only');
    const checkOnly = args.includes('--check') || raise !== null || lower || report;
    const out = checkOnly ? mkdtempSync(join(tmpdir(), 'hr-site-'))
      : resolve(opt('--out') ?? join(ROOT, '_site'));
    let got;
    try { got = await build(out, deliver); } finally { if (checkOnly) rmSync(out, { recursive: true, force: true }); }
    const stageLine = (b) => BOOT_STAGES.map((s) => s + ' ' + b[s].modules + ' modules / ' + b[s].files + ' files / ' + kb(b[s].gzipBytes) + ' KB gzip (' + b[s].gzipBytes + ' B) / ' + b[s].rounds + ' rounds').join(' · ');
    if (got.boot && (report || raise !== null || lower)) {
      const moves = readMoves(readCeilings());
      console.log('boot path (' + deliver + '): ' + stageLine(got.boot));
      console.log('  ceilings (' + CEILINGS_FILE + ', ' + moves.length + ' lines summed): ' + stageLine(ceilingsOf(moves)));
      if (args.includes('--list')) for (const s of BOOT_STAGES) console.log('  ' + s + ': ' + got.boot[s].list.join(' '));
      if (raise !== null || lower) {
        const move = nextMove(moves, got.boot, raise !== null ? 'raise' : 'write');
        if (move) console.log('✓ appended ' + appendMove(BOOT_BASELINE, move, raise !== null ? raise.trim() : writeWhy(move, ceilingsOf(moves))) + '\n  to ' + BOOT_BASELINE);
        else console.log('✓ no ceiling to move in ' + BOOT_BASELINE);
        process.exit(0);
      }
    }
    for (const p of got.problems) console.error('✗ ' + p);
    if (got.problems.length) { console.error('✗ build-site: ' + got.problems.length + ' problem(s); the site is not fit to deploy'); process.exit(1); }
    const tops = new Map();
    for (const [f, n] of got.files) { const t = f.includes('/') ? f.split('/')[0] + '/' : '(root)'; tops.set(t, (tops.get(t) || 0) + n); }
    console.log('✓ build-site' + (checkOnly ? ' --check' : '') + ' (' + deliver + '): ' + summary(got.files, got.bytes) + (checkOnly ? '' : ' in ' + out));
    console.log('  ' + Array.from(tops).sort((a, b) => b[1] - a[1]).map(([t, n]) => t + ' ' + mb(n)).join(' · ') + ' · every file the pages, modules, stylesheets and art rows ask for is there, every module and page stamped ?v=' + readBuild(ROOT).version);
    if (got.boot) console.log('  boot path: ' + stageLine(got.boot) + (deliver === DELIVERIES[0] ? ' (under its ceilings, ' + CEILINGS_FILE + ')' : ' (not judged: the ceilings are the ' + DELIVERIES[0] + ' delivery\'s)'));
    process.exit(0);
  } catch (e) {
    console.error('✗ build-site: HARNESS: ' + (e && e.message || e));
    process.exit(2);
  }
}
