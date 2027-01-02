#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/module-preload.mjs — THE CLIENT PAGE FETCHES EVERY MODULE AT ONCE, THE SIGN-IN SCREEN'S FIRST.
//
//   node tests/module-preload.mjs             the guard
//   node tests/module-preload.mjs --write     regenerate play.html's block and src/app/game-modules.js (after adding or dropping an import)
//   node tests/module-preload.mjs --selftest  planted defects must go RED, the clean page GREEN
//
// mutant-anchors: none — the proof edits in-memory copies of play.html, the list and the module map, never the tree
//
// The browser finds an ES module only when its importer has arrived and been
// parsed, so the client's modules came in one import level at a time: on
// 10-23 eight levels cost 1.61 s of a cold boot (live v0.2.38 in the pane: the
// module graph done 6.9 s after navigation). So every module is asked for at once.
// A preload is fetched, never run early: evaluation order stays the import graph's.
//
// TWO HALVES (lane b-first-load 2026-11-13). Asked for all at once from the HTML, the game's 520 files stood in front
// of the sign-in form (a throttled phone: 17 s before it showed). The entry (src/app/boot.js) now imports only what
// the sign-in screen draws; the rest of the game is src/app/game-half.js, a dynamic import boot.js starts as it runs,
// with its files preloaded at that moment from a generated list. So the sign-in half's files come first and alone,
// and the game's land while the player types (or, signed in already, straight after).
//   MP-1  play.html's block lists exactly the SIGN-IN HALF: the entry and its static graph (no dynamic import followed)
//   MP-5  src/app/game-modules.js lists exactly the rest of what the page loads: every literal dynamic import() and
//         ITS graph (the game half, the World pane's runtime src/world/world-boot.js), less the sign-in half
//   MP-2  each preload in the block at the source's own query (tools/lib/version-stamp.mjs sourceQuery: '' once the source is
//         bare; a different ?v= is another module key, a second fetch, the preload wasted). The site build stamps the block
//         with the rest of the page (tools/build-site.mjs SITE-9). The list carries none; boot.js adds its own stamp.
//   MP-3  non-vacuity: the entry is found in play.html and the whole graph is deep
//         (a reader that stopped at the first level would pass MP-1 vacuously)
//   MP-4  the classic scripts after the block (the https move and the async kill-switch at the end of <head> since QA pass 14,
//         then the body's: supabase-js, storage) are preloaded too: each blocks the parser or waits behind one, so
//         unpreloaded they came one round trip after another, after the modules (measured 10-24)
//   MP-6  THE FIRST-LOAD CEILING: the sign-in half (its modules and the body's classic scripts, as files on disk) stays
//         under BOOT_BUDGET in count and bytes. A big eager import into the entry's graph (the session, the shell, a
//         data table) goes red here with the file that brought it, instead of quietly putting it back in front of the
//         sign-in form. The game half has no ceiling here: it loads behind the first screen.
//   MP-7  ON NEED STAYS ON NEED (lane/boot-path-diet 2026-11-27: the town's ceiling rose ten times in two days, mostly code a hero in
//         town never runs): no module of ON_NEED is in either half and no stylesheet of ON_NEED is linked by the page. Each loads by
//         URL when its window opens or a viewed hunt starts (tools/lib/site-delivery.mjs RUNTIME_MODULES), never with the page.
//   MP-8  A LATE MODULE CAN BE ASKED FOR AGAIN (lane/qa10-state, QA pass 10: one lost child file kept the Farm and the Book shut until a
//         reload): a module the page loads makes no import() of a URL it built itself but through src/utils/late-import.js (whose own
//         import() is the one; a JSON manifest, `with: { type: 'json' }`, is a leaf that draws stubs), and late-import's reader of a
//         file's imports (SPEC) finds every one this file's readers find, as written and as the site minifies them.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-5, step "Client module preload"):
//  play.html's generated modulepreload block IS the page's module graph, so every
//  module is asked for at once (10-23: eight import levels, 1.61 s of a cold boot).
//  After adding or dropping an import: node tests/module-preload.mjs --write
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { strip } from './_js-strip.mjs';
import { SPEC } from '../src/utils/late-import.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = 'play.html';
const LIST = 'src/app/game-modules.js';
const BEGIN = '<!-- MODULE PRELOAD';
const END = '<!-- /MODULE PRELOAD -->';
const HEAD = BEGIN + ' (generated: node tests/module-preload.mjs --write). The sign-in screen\'s modules, asked for at once\n'
  + '     while this page is parsed; the game\'s are src/app/game-modules.js, asked for by boot.js. Fetched, never run early. -->';
const MIN_MODULES = 100;   // MP-3: the client is ~500 modules
/* MP-6: measured 2026-11-13 at 34 modules + 3 classic scripts, 430 KB on disk (the 520-file 5.6 MB first load before the split).
   About a fifth of headroom: a few small modules pass, one big table or the session's graph does not.
   2026-12-18 (lane/pt-br): 47 files, 498 KB with the language layer (language.js, lang.js, the sign-in words); the byte ceiling stands.
   2026-12-22 (merge7 of the iron UI): 48 files, 520.3 KB: the game-half list (game-modules.js) names the lanes' new modules, chat-channels.js
   gains the Trade room (engcjg), boot.js opens Recruit Heroes (ye81k9). +1 KB.
   2026-12-24 (Streamer Mode): 48 files, 523 KB: streamer.js is written on <html> before the sign-in draws, whose email field is dots under it. +3 KB.
   2026-12-25 (outside audit): 48 files, 524.9 KB: a lost stylesheet is asked for again (ui-skin.js), a slow first visit starts in the new interface
   (site-notice.js), and the sign-up limit is said as a day's wait (auth.js). +2 KB.
   2026-12-25 (3070): 48 files, 526.4 KB: every spot for new players taken, said with a link to the Discord server (auth.js, sign-in.js, boot.js). +1 KB.
   2026-12-25 (chat and sign-up joined): 48 files, 527.6 KB: the captcha's line and token (auth.js, supabase-bootstrap.js), built switched off, beside sign-up spots. +1 KB.
   2026-12-25 (itch.io page check): 48 files, 528.2 KB: boot.js asks src/app/other-site.js where the page is framed. +1 KB.
   2026-12-25 (the new moves): 48 files, 526.2 KB: the game-half list names their two modules. +1 KB.
   2026-12-27 (week audit 101, 120): 48 files, 531 KB: the game-half list names Patch Notes' four modules, and a language picked where the browser keeps nothing
   stands in the address (language.js). +1 KB.
   2026-12-27 (v0.3.58 joined): 48 files, 531.2 KB: the game-half list names this update's new modules (Boss Trials, the boss card, a boss's look). +1 KB.
   2026-12-27 (crafting and the faster first Start joined): 48 files, 531.3 KB: the game-half list names their modules. +1 KB.
   2026-12-27 (the Tower's Stop Training): 48 files, 531.0 KB: the game-half list names training-intents.js, 35 bytes. +1 KB.
   2026-12-29 (tutorial, reviewers' fixes and Traits joined): 48 files, 532.2 KB: the game-half list names their new modules. +1 KB.
   2026-12-28 (Bold's dangers): 48 files, 532.0 KB: the game-half list names their two modules, 65 bytes. +1 KB.
   2026-12-31 (a busy server): 48 files, 533.5 KB: server.js asks again, in order, for what the server was too busy to take, the sign-in's own reads
   included. +1 KB. */
export const BOOT_BUDGET = Object.freeze({ files: 48, bytes: 534 * 1024 });
/* MP-7: what loads on need, and what loads it. A module here imported into either half, or a sheet linked by the page, is red. */
export const ON_NEED = Object.freeze({
  'src/app/in-language.js': 'the game\'s tables put in another language: src/app/boot.js loads it before the game half, in that language only',
  'src/app/in-polish.js': 'the same in Polish',
  'src/app/word-tables.js': 'the list of those tables, loaded with it',
  'src/hunt-view/live-engine.js': 'the hunt prediction: src/session/live-link.js loads it when a viewed hero\'s hunt opens',
  'src/hunt-view/live-diff.js': 'what a diverged start point differs in: live-engine.js re-exports it, read only from a running prediction',
  'src/core/combat-sim.js': 'the instance engine, run in the browser only by the prediction',
  'src/core/hunt/signature-rules.js': 'Signature rules (the engine\'s)',
  'src/core/hunt/reactions.js': 'monster reactions (the engine\'s)',
  'src/core/hunt-rewards.js': 'the reward roll (the engine\'s)',
  'src/core/trait-roll.js': 'trait pieces (the engine\'s)',
  'src/core/personal-loot.js': 'personal loot dealing (the engine\'s)',
  'src/shell/windows/talents/index.js': 'the Talents window: src/shell/windows/talents.js loads it on its first open',
  'src/session/clan-intents.js': 'the clan\'s intents: the Clan window loads them, and a clan invite\'s Accept (src/shell/widgets/alerts.js) by URL (lane/signin-weight)',
  'src/styles/heroes.css': 'the Heroes window\'s stylesheet under ?ui=iron, loaded with the window',
  'src/styles/roads.css': 'the Talents window\'s stylesheet, loaded with the window',
  'src/shell/windows/wiki-body.js': 'the Book: src/shell/windows/wiki.js loads it on the window\'s first open',
  'src/styles/game-master.css': 'the Game Master window\'s stylesheet, loaded with the window',
  'src/styles/book.css': 'the Book\'s stylesheet, loaded with the Book',
  'src/shell/windows/work.js': 'the Work window: src/shell/windows/work-door.js loads it on the window\'s first open',
  'src/styles/carry.css': 'the Carry over page\'s stylesheet, loaded with the page',
  'src/styles/work.css': 'the Work window\'s Jobs board stylesheet, loaded with the window',
  'src/shell/windows/farm-body.js': 'the Farm: src/shell/windows/farm.js loads it on the window\'s first open',
  'src/shell/windows/honor.js': 'the Leaderboards: src/shell/windows/honor-door.js loads it on the window\'s first open',
  'src/shell/windows/market/index.js': 'the Weighhouse: src/shell/windows/market-door.js loads it on the window\'s first open',
  'src/shell/windows/market/state.js': 'the Weighhouse\'s reads, loaded with it',
  'src/shell/market-model.js': 'what the Weighhouse\'s answers mean, loaded with it (the town reads market-news.js)',
  'src/shell/windows/tower.js': 'the Burning Tower: src/shell/windows/tower-door.js loads it on the window\'s first open',
  'src/shell/windows/tower-chest.js': 'the Hearth Chest, loaded with the Tower',
  'src/shell/windows/tower-catacombs.js': 'the Catacombs, loaded with the Tower',
  'src/shell/tower-stage.js': 'the Tower drawn, loaded with the Tower or a climb\'s end card',
  'src/shell/windows/report-stage.js': 'the Hunt Report\'s stage: src/shell/windows/hunt-summary-iron.js loads it with the first report under the new interface',
  'src/shell/windows/report-find.js': 'an ordinary find on the Hunt Report\'s sheet: loaded with the stage',
  'src/shell/windows/report-parchment.js': 'the parchment and the wax: src/shell/rare-square.js loads it when the first unopened Rare waits, or the stage does',
  'src/shell/tower-end-card.js': 'a climb\'s end card: src/shell/windows/climb-card-door.js loads it when the hunt summary first shows a climb',
  'src/shell/windows/boss-call-pane.js': 'Call out: src/shell/windows/boss-door.js loads it on the first ground whose boss can be called',
  'src/shell/windows/boss-hall-pane.js': 'a keyed hall: src/shell/windows/boss-door.js loads it on the first ground that has one',
  'src/shell/windows/plan-share.js': 'Share plan: src/shell/windows/plan-share-door.js loads it on the window\'s first open',
  'src/shell/windows/clan.js': 'the Clan: src/shell/windows/clan-door.js loads it on the window\'s first open',
  'src/shell/windows/house.js': 'the House: src/shell/windows/house-door.js loads it on the window\'s first open',
  'src/shell/windows/house-dummy.js': 'the House\'s training dummy, loaded with it',
  'src/shell/windows/settings.js': 'Settings: src/shell/windows/settings-door.js loads it on the window\'s first open',
  'src/shell/windows/report.js': 'Report a problem: src/shell/windows/report-door.js loads it on the window\'s first open',
  'src/shell/report-model.js': 'what a problem report says, loaded with its window',
  'src/shell/windows/inspect.js': 'Inspect: src/shell/windows/inspect-door.js loads it on the window\'s first open',
  'src/shell/windows/friends.js': 'Friends: src/shell/windows/friends-door.js loads it on the window\'s first open',
  'src/shell/windows/block-list.js': 'the block list, loaded with Friends',
  'src/shell/windows/character/outfit.js': 'the Outfit tab: src/shell/windows/character/index.js loads it the first time it is shown',
  'src/shell/windows/character/outfit-looks.js': 'the faction looks, loaded with the Outfit tab',
  'src/shell/windows/character/faction.js': 'the Faction tab: src/shell/windows/character/index.js loads it the first time it is shown',
  'src/shell/windows/hallmark-pane.js': 'the Hallmark section: src/shell/windows/work.js loads it the first time the server offers one',
  'src/session/hallmark-intents.js': 'the Hallmark\'s intents, loaded with it',
  'src/shell/windows/chat-crier.js': 'the Crier\'s bar: src/shell/windows/chat-crier-door.js loads it on its button\'s first press',
  'src/shell/windows/training.js': 'the Training yard: src/shell/windows/training-door.js loads it on the window\'s first open',
  'src/shell/windows/havora/index.js': 'the Havora window: src/shell/windows/havora-door.js loads it on the window\'s first open',
  'src/shell/windows/havora/works.js': 'the Havora window\'s Works tab, loaded with it',
  'src/shell/hearth-fire.js': 'the Hearthrise\'s fire on the Havora window\'s Hearth tab, loaded with it',
  'src/shell/windows/temper-pane.js': 'Temper: src/shell/windows/temper-door.js loads it the first time Services is drawn while the server sends temper_steps',
  'src/session/temper-intents.js': 'Temper\'s intents, loaded with it',
  'src/shell/windows/inventory/imbue-line.js': 'the Imbue block: src/shell/windows/inventory/slot-doors.js loads it on the first imbuable slot line while the server sends imbues',
  'src/session/imbue-intents.js': 'the Imbue block\'s intent, loaded with it',
  'src/shell/windows/inventory/carry.js': 'Carry over: src/shell/windows/inventory/slot-doors.js loads it on the first slot line that shows a free Trait piece',
  'src/shell/windows/inventory/piece-give.js': 'a Rare\'s Give: src/shell/windows/inventory/slot-doors.js loads it on the first slot line that shows a piece the server says may be given',
  'src/session/carry-over.js': 'Carry over\'s quotes and press, loaded with it',
  'src/session/talent-intents.js': 'the Talents\' intents, loaded with the Talents window or Share Plan',
  'src/data/item-descriptions.js': 'the items\' flavour lines: src/shell/item-flavour-door.js loads them once the town is idle, or for the first card that wants one',
  'src/data/style-gear.js': 'the style gear\'s rows and lines, read only by the flavour lines',
  'src/shell/windows/configure-action.js': 'Configure action: src/shell/windows/configure-action-door.js loads it the first time a bar slot opens it',
  'src/shell/windows/configure-runes.js': 'a rune spell\'s supply block, loaded with Configure action',
  'src/shell/action-table.js': 'Configure action\'s rows table, loaded with it',
  'src/core/hunt/pull-cycle.js': 'the hunt\'s hardest blow, which Configure action\'s heal warning reads (the engine\'s too)',
  'src/core/hunt/roles.js': 'the pull cycle\'s roles, loaded with it (the engine\'s too)',
  'src/shell/windows/hunts-iron.js': 'the Hunts window of the new interface: src/shell/windows/hunts.js loads it on the window\'s first open while the switch is on',
  'src/shell/windows/hunt-iron-page.js': 'the ground\'s page of that window, loaded with it',
  'src/shell/windows/hunt-iron-face.js': 'the heroes\' faces in that window, loaded with it',
  'src/shell/windows/hunt-chart.js': 'the map of that window, loaded with it',
  'src/shell/windows/hunt-facts.js': 'the stat rows of that window, loaded with it',
  'src/data/hunt-chart.js': 'the map\'s charts and pins, loaded with it',
});

/* Line-start import/export statements with a `from` (multi-line named lists included), bare
   side-effect imports, and literal dynamic import(): relative specifiers only. */
const STATIC_RE = /^[ \t]*(?:import|export)\b[^;'"]*?\bfrom\s*['"](\.{1,2}\/[^'"]+)['"]/gm;
const BARE_RE = /^[ \t]*import\s*['"](\.{1,2}\/[^'"]+)['"]/gm;
const BUILT_RE = /\bimport\(\s*[^\s'"][^;\n]*/g;   // MP-8: an import() whose URL is not a literal
const LATE = 'src/utils/late-import.js';
/* The three built import()s that need no second ask. The zoomed frame of an Interface Size (src/render/size-frame.js): lost, the game starts at 100 %
   (boot.js). And the tables in another language (src/app/in-language.js, in-polish.js), which the game half waits for. Lost,
   the game half is lost with it and the page itself reloads (boot.js gameFailed). Never in the list: an English page loads none of it. */
const BOOT_LOADS = Object.freeze(['src/app/boot.js', "import((/^pl/.test(pageLang()) ? new URL('./in-polish.js', import.meta.url) : new URL('./in-language.js', import.meta.url)).href)",
  "import(new URL('../render/size-frame.js', import.meta.url).href + new URL(import.meta.url).search)",
  /* the look at who holds a frame (src/app/other-site.js): lost, the game plays */
  "import(new URL('./other-site.js', import.meta.url).href + new URL(import.meta.url).search)"]);
/* the minifier's spellings of a static import (esbuild, build-site): no space before the quote */
const MINIFIED = 'import{a as b}from"./chunk-A.js";import"./side.js";export{c}from"../d.js";export*from"./e.js";var f=1;';
const DYNAMIC_RE = /\bimport\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g;

/** The repo-relative modules `file` imports (static, and literal dynamic unless `staticOnly`), resolved, queries stripped. Read with its
    comments blanked (QA pass 14: a block comment and `import { renderWiki } from './windows/wiki.js';` on one line in src/shell/renderers.js
    was no line-start import, so the Book's module was never preloaded and came a round late; a JSDoc `import('./x.js')` type is no load). */
export function importsOf(file, src, staticOnly = false) {
  const out = [];
  src = strip(src).noC;
  for (const re of staticOnly ? [STATIC_RE, BARE_RE] : [STATIC_RE, BARE_RE, DYNAMIC_RE]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(src))) out.push(posix.normalize(posix.join(posix.dirname(file), m[1].split('?')[0])));
  }
  return out;
}

/** Every module reachable from `entry` through `read(file) → source`: a sorted list, the entry first. `staticOnly`: the
    graph the entry needs before it runs (no dynamic import followed). */
export function graphOf(entry, read, staticOnly = false) {
  const seen = new Set([entry]), queue = [entry];
  while (queue.length) {
    const f = queue.shift();
    for (const d of importsOf(f, read(f), staticOnly)) if (!seen.has(d)) { seen.add(d); queue.push(d); }
  }
  return [entry, ...Array.from(seen).filter((f) => f !== entry).sort()];
}

/** The two halves of the page's graph: `boot` (the entry's static graph, the entry first) and `game` (the rest, sorted). */
export function halvesOf(entry, read) {
  const boot = graphOf(entry, read, true), inBoot = new Set(boot);
  return { boot, game: graphOf(entry, read).filter((f) => !inBoot.has(f)) };
}

/** The entry module play.html runs: its one <script type="module" src>. */
export function entryOf(html) {
  const m = /<script type="module" src="([^"?]+)(?:\?v=[^"]*)?"><\/script>/.exec(html);
  return m ? m[1] : null;
}

/** The classic <script src> tags after the block, an async one too (left to its tag it is asked for only once the parser is past the
    blocking one before it: SITE-10 rounds), in page order, queries stripped. */
export function classicOf(html) {
  const b = html.indexOf(END);
  return [...html.slice(b < 0 ? 0 : b).matchAll(/<script (?:async )?src="([^"?]+)(?:\?v=[^"]*)?"[^>]*><\/script>/g)].map((m) => m[1]);
}

/** The generated block for `modules` and the body's `classic` scripts at `query` (the source's: '?v=X.Y.Z' or ''). The entry is listed too, so its own
    fetch starts with the rest (measured: left to its tag at the end of the body it was asked for last, 0.5 s after the
    others, and the page waited on it). */
export function blockFor(modules, query, classic = []) {
  return HEAD + '\n' + classic.map((f) => '<link rel="preload" as="script" href="' + f + query + '">')
    .concat(modules.map((f) => '<link rel="modulepreload" href="' + f + query + '">')).join('\n') + '\n' + END;
}

/** src/app/game-modules.js for the game half `modules`: packed several to a line, so the list grows by a line for every few
    modules the game gains, not one each (tests/client-module-size.mjs holds src/app to its line cap). */
export function listFor(modules) {
  const lines = [];
  for (const f of modules) {
    const item = "'" + f + "',";
    if (lines.length && lines[lines.length - 1].length + 1 + item.length <= 120) lines[lines.length - 1] += ' ' + item;
    else lines.push('  ' + item);
  }
  return [
    '// src/app/game-modules.js — GENERATED by node tests/module-preload.mjs --write. Do not edit. Every module past',
    '// the sign-in screen (game-half.js, the World pane), for boot.js to preload.',
    '',
    'export const GAME_MODULES = Object.freeze([',
    ...lines,
    ']);',
    "/* The new interface's files past those, asked for beside them on a computer: named by the site build, which cuts it in some fifty chunks. */",
    'export const IRON_MODULES = Object.freeze([]);',
    '',
  ].join('\n');
}

/** The sign-in half's weight: `files` (its modules + the classic scripts) and `bytes` on disk; `heaviest` names the big ones. */
export function bootWeight(boot, classic, size) {
  const all = boot.concat(classic).map((f) => [f, size(f)]);
  return { files: all.length, bytes: all.reduce((a, [, n]) => a + n, 0), heaviest: all.sort((x, y) => y[1] - x[1]).slice(0, 4) };
}

/** Problems with `html`'s block and the generated `list` against the graph (`read`) at `query`; [] when they hold. */
export function check(html, read, query, list, size, specRe = SPEC) {
  const problems = [];
  const entry = entryOf(html);
  if (!entry) return ['MP-3 no <script type="module"> entry in ' + PAGE];
  const graph = graphOf(entry, read);
  const depth = (() => { let d = 0, level = [entry]; const seen = new Set(level); while (level.length) { d++; level = level.flatMap((f) => importsOf(f, read(f))).filter((x) => !seen.has(x) && seen.add(x)); } return d; })();
  if (graph.length < MIN_MODULES || depth < 4) problems.push('MP-3 the graph from ' + entry + ' is ' + graph.length + ' modules over ' + depth + ' levels: the reader is not following imports');
  const { boot, game } = halvesOf(entry, read);
  if (list !== listFor(game)) {
    const named = new Set([...String(list).matchAll(/'([^']+)',/g)].map((m) => m[1]));
    const missing = game.filter((f) => !named.has(f)), stale = [...named].filter((f) => !game.includes(f));
    problems.push('MP-5 ' + LIST + ' is not the game half (' + ([missing.length ? 'missing ' + missing.slice(0, 4).join(', ') : '',
      stale.length ? 'not in it ' + stale.slice(0, 4).join(', ') : ''].filter(Boolean).join('; ') || 'stale text') + '): run node tests/module-preload.mjs --write');
  }
  const a = html.indexOf(BEGIN), b = html.indexOf(END);
  if (a < 0 || b < a) return problems.concat(['MP-1 ' + PAGE + ' has no MODULE PRELOAD block: run node tests/module-preload.mjs --write']);
  const listed = new Map();
  for (const m of html.slice(a, b).matchAll(/<link rel="modulepreload" href="([^"?]+)((?:\?v=[^"]*)?)">/g)) listed.set(m[1], m[2]);
  const want = new Set(boot);
  const missing = [...want].filter((f) => !listed.has(f)), stale = [...listed.keys()].filter((f) => !want.has(f));
  if (missing.length || stale.length) {
    problems.push('MP-1 the preload block is not the sign-in half (' + [missing.length ? 'missing ' + missing.slice(0, 4).join(', ') + (missing.length > 4 ? ' +' + (missing.length - 4) : '') : '',
      stale.length ? 'not the sign-in screen\'s ' + stale.slice(0, 4).join(', ') : ''].filter(Boolean).join('; ') + '): run node tests/module-preload.mjs --write');
  }
  const scripts = new Map();
  for (const m of html.slice(a, b).matchAll(/<link rel="preload" as="script" href="([^"?]+)((?:\?v=[^"]*)?)">/g)) scripts.set(m[1], m[2]);
  const classic = classicOf(html);
  if (classic.join() !== [...scripts.keys()].join()) {
    problems.push('MP-4 the classic scripts preloaded (' + [...scripts.keys()].join(', ') + ') are not the body\'s (' + classic.join(', ') + '): run node tests/module-preload.mjs --write');
  }
  for (const [f, v] of scripts) listed.set(f, v);
  const off = [...listed].filter(([, q]) => q !== query);
  if (off.length) problems.push('MP-2 ' + off.length + ' preload(s) not at the source\'s query "' + query + '": ' + off.slice(0, 3).map(([f, q]) => f + q).join(', '));
  const w = bootWeight(boot, classic, size);
  if (w.files > BOOT_BUDGET.files || w.bytes > BOOT_BUDGET.bytes) {
    problems.push('MP-6 the sign-in screen now loads ' + w.files + ' files, ' + Math.round(w.bytes / 1024) + ' KB (ceiling ' + BOOT_BUDGET.files + ' files, '
      + Math.round(BOOT_BUDGET.bytes / 1024) + ' KB; heaviest ' + w.heaviest.map(([f, n]) => f + ' ' + Math.round(n / 1024) + ' KB').join(', ')
      + '): import the game\'s modules through src/app/game-half.js, not into ' + entry + '\'s static graph');
  }
  const halves = new Set(boot.concat(game));
  const back = Object.keys(ON_NEED).filter((f) => halves.has(f));
  const sheets = new Set([...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<link rel="stylesheet" href="([^"?]+)/g)].map((m) => m[1]));
  back.push(...Object.keys(ON_NEED).filter((f) => f.endsWith('.css') && sheets.has(f)));
  if (back.length) problems.push('MP-7 ' + back.join(', ') + ' now load(s) with the page, not on need (' + ON_NEED[back[0]] + '): import it by URL where it is needed, never statically or by a literal import()');
  const inside = boot.concat(game);
  const built = inside.filter((f) => f !== LATE && ((f === BOOT_LOADS[0] ? BOOT_LOADS.slice(1) : []).reduce((s, x) => s.replace(x, ''), strip(read(f)).noC).match(BUILT_RE) || []).some((m) => !/type:\s*['"]json['"]/.test(m)));
  if (built.length) problems.push('MP-8 ' + built.join(', ') + ' import()s a URL it built: a file lost once would stay lost until a reload. Load it with lateImport (' + LATE + ')');
  const spec = (src) => Array.from(src.matchAll(specRe), (m) => m[2].split('?')[0]);
  const unread = graphOf(entry, read).concat(Object.keys(ON_NEED).filter((f) => f.endsWith('.js'))).filter((f) => {
    const src = read(f), got = new Set(spec(src).map((s) => posix.normalize(posix.join(posix.dirname(f), s))));
    return importsOf(f, src, true).some((d) => !got.has(d));
  });
  const min = spec(MINIFIED).join();
  if (unread.length || min !== './chunk-A.js,./side.js,../d.js,./e.js') problems.push('MP-8 ' + LATE + ' does not read every import of ' + (unread.slice(0, 4).join(', ') || 'a minified file: ' + min));
  return problems;
}

const readFile = (f) => {
  const p = join(ROOT, f);
  if (!existsSync(p)) throw new Error(f + ' is imported but does not exist');
  return readFileSync(p, 'utf8');
};
const sizeOf = (f) => (existsSync(join(ROOT, f)) ? statSync(join(ROOT, f)).size : 0);   // a planted module (the proof) weighs nothing
const readList = () => (existsSync(join(ROOT, LIST)) ? readFile(LIST).replace(/\r\n/g, '\n') : '');
const queryOf = () => sourceQuery(ROOT);

if (process.argv.includes('--write')) {
  const html = readFile(PAGE), version = queryOf();
  const { boot, game } = halvesOf(entryOf(html), readFile);
  /* the page's own line endings (a Windows checkout writes CRLF): never a file of mixed endings */
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  const block = blockFor(boot, version, classicOf(html)).split('\n').join(eol);
  const a = html.indexOf(BEGIN), b = html.indexOf(END);
  const next = a >= 0 && b > a ? html.slice(0, a) + block + html.slice(b + END.length) : html.replace('</head>', block + eol + '</head>');
  writeFileSync(join(ROOT, PAGE), next);
  writeFileSync(join(ROOT, LIST), listFor(game));
  console.log('module-preload --write: ' + boot.length + ' sign-in modules in ' + PAGE + ' at "' + version + '", ' + game.length + ' game modules in ' + LIST);
  process.exit(0);
}

if (process.argv.includes('--selftest')) {
  const html = readFile(PAGE), version = queryOf(), list = readList();   /* `version` is the source's query: '?v=X.Y.Z' or '' */
  const { boot, game } = halvesOf(entryOf(html), readFile);
  const deep = boot[boot.length - 1];
  const extra = 'src/app/never-imported.js';
  const OTHER = ['0', '0', '1'].join('.');   // another build's cache-buster
  const withBoot = (text) => (f) => (f === 'src/app/boot.js' ? readFile(f) + text : f === 'src/app/never-listed.js' ? '' : readFile(f));
  const cases = [
    ['the shipped page', html, readFile, list, sizeOf, null],
    ['a module the sign-in half gained, not listed', html, withBoot("\nimport { x } from './never-listed.js" + version + "';\n"), list, sizeOf, 'MP-1'],
    /* QA pass 14: src/shell/renderers.js read `/* … *\/import { renderWiki } …` on one line, and the Book's module was never preloaded */
    /* lane/signin-weight: qa15-social gave social-watch.js (a sign-in module) the game's words, and the whole text table (41 files, +39 KB gzip)
       stood before the sign-in form; the list regenerated, the weight alone must still be red */
    ['a sign-in module takes the game\'s words (the whole text table before the form)', (() => {
      const words = withBoot("\nimport { t as words } from '../render/player-text.js" + version + "';\n");
      const h = halvesOf(entryOf(html), words);
      return html.slice(0, html.indexOf(BEGIN)) + blockFor(h.boot, version, classicOf(html)) + html.slice(html.indexOf(END) + END.length);
    })(), withBoot("\nimport { t as words } from '../render/player-text.js" + version + "';\n"), list, sizeOf, 'MP-6'],
    ['an import behind a comment on its own line, not listed', html, withBoot("\n/* a note */import { x } from './never-listed.js" + version + "';\n"), list, sizeOf, 'MP-1'],
    /* the page's own line endings (a Windows checkout is CRLF): the planted edit lands either way */
    ['a module dropped from the block', html.replace(new RegExp('<link rel="modulepreload" href="' + deep.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + '(?:\\?v=[^"]*)?">\\r?\\n'), ''), readFile, list, sizeOf, 'MP-1'],
    ['a module listed that nothing loads', html.replace(END, '<link rel="modulepreload" href="' + extra + version + '">\n' + END), readFile, list, sizeOf, 'MP-1'],
    ['a game module back in the block (it would compete with the sign-in screen again)', html.replace(END, '<link rel="modulepreload" href="' + game[0] + version + '">\n' + END), readFile, list, sizeOf, 'MP-1'],
    ['a preload at another version', html.replace('href="' + deep + version + '"', 'href="' + deep + '?v=' + OTHER + '"'), readFile, list, sizeOf, 'MP-2'],
    ['the block deleted', html.slice(0, html.indexOf(BEGIN)) + html.slice(html.indexOf(END) + END.length), readFile, list, sizeOf, 'MP-1'],
    ['a multi-line import list the reader must follow', html, withBoot("\nexport {\n  y,\n} from './never-listed.js" + version + "';\n"), list, sizeOf, 'MP-1'],
    ['a game module dropped from the list', html, readFile, list.replace(" '" + game[game.length - 1] + "',", ''), sizeOf, 'MP-5'],
    ['the dynamic import not followed (the World pane)', html, (f) => (f === 'src/app/world-pane.js' ? readFile(f).replace(/import\('\.\.\/world\/world-boot\.js(?:\?v=[^']*)?'\)/, "import(name)") : readFile(f)), list, sizeOf, 'MP-5'],
    ['a new dynamic import, not in the list', html, withBoot("\nconst late = () => import('./never-listed.js" + version + "');\n"), list, sizeOf, 'MP-5'],
    ['a reader that stops at the first level', html, (f) => (f === 'src/app/boot.js' ? readFile(f) : ''), list, sizeOf, 'MP-3'],
    ['a door that import()s its own URL again', html, (f) => (f === 'src/shell/widgets/iron-door.js' ? readFile(f).replace('lateImport(BODY_URL)', 'import(BODY_URL)') : readFile(f)), list, sizeOf, 'MP-8'],
    ['the sign-in half import()s another built URL', html, withBoot("\nimport(new URL('./never-listed.js', import.meta.url).href);\n"), list, sizeOf, 'MP-8'],
    ['late-import blind to a bare import', html, readFile, list, sizeOf, 'MP-8', /\b(?:from)\s*(["'])(\.{1,2}\/[^"'\n]+)\1/g],
    ['late-import blind to a minified import', html, readFile, list, sizeOf, 'MP-8', /\b(?:from|import)\s+(["'])(\.{1,2}\/[^"'\n]+)\1/g],
    ['a classic script added to the body, not preloaded', html.replace('<script type="module"', '<script src="src/platform/extra.js' + version + '"></script>\n<script type="module"'), readFile, list, sizeOf, 'MP-4'],
    ['a classic script with an attribute of its own, not preloaded', html.replace('<script type="module"', '<script src="src/platform/extra.js' + version + '" data-x></script>\n<script type="module"'), readFile, list, sizeOf, 'MP-4'],
    ['a classic script preload dropped', html.replace(/<link rel="preload" as="script" href="[^"]*">\r?\n/, ''), readFile, list, sizeOf, 'MP-4'],
    /* MP-6: the class this lane removed, put back: the session's graph imported by the entry (block and list regenerated, so only the ceiling can see it) */
    ...(() => {
      const heavy = withBoot("\nimport { AccountSession as A2 } from '../session/account-session.js" + version + "';\n");
      const h = halvesOf('src/app/boot.js', heavy);
      const page = html.slice(0, html.indexOf(BEGIN)) + blockFor(h.boot, version, classicOf(html)) + html.slice(html.indexOf(END) + END.length);
      return [['a big eager import into the sign-in half (the session), block and list regenerated', page, heavy, listFor(h.game), sizeOf, 'MP-6'],
        ['one big file in the sign-in half (a 600 KB module)', html, readFile, list, (f) => (f === deep ? 600 * 1024 : sizeOf(f)), 'MP-6']];
    })(),
    /* MP-7: the hunt engine imported statically by its link again (block and list regenerated, so only MP-7 sees it), and the map's sheet linked by the page */
    ...(() => {
      const eager = (f) => (f === 'src/session/live-link.js' ? "import { createLiveEngine } from '../hunt-view/live-engine.js" + version + "';\n" + readFile(f) : readFile(f));
      const h = halvesOf('src/app/boot.js', eager);
      const page = html.slice(0, html.indexOf(BEGIN)) + blockFor(h.boot, version, classicOf(html)) + html.slice(html.indexOf(END) + END.length);
      return [['the hunt engine back on the town path (live-link imports it), list regenerated', page, eager, listFor(h.game), sizeOf, 'MP-7'],
        ['the Roads stylesheet linked by the page again', html.replace('</head>', '<link rel="stylesheet" href="src/styles/roads.css">\n</head>'), readFile, list, sizeOf, 'MP-7']];
    })(),
  ];
  let bad = 0;
  for (const [name, h, read, l, size, want, re] of cases) {
    if (want !== null && h === html && read === readFile && l === list && size === sizeOf && !re) { console.log('✗ ' + name + ' → HARNESS: the planted edit changed nothing'); bad++; continue; }
    const got = check(h, read, version, l, size, re);
    const ok = want === null ? got.length === 0 : got.some((g) => g.startsWith(want));
    if (!ok) bad++;
    console.log(`${ok ? '✓' : '✗'} ${name} → ${got.find((g) => want && g.startsWith(want)) || got[0] || 'GREEN'} (want ${want || 'GREEN'})`);
  }
  if (bad) { console.error(`✗ module-preload --selftest: ${bad} case(s) wrong`); process.exit(1); }
  console.log('✓ module-preload --selftest: all ' + cases.length + ' cases behave');
  process.exit(0);
}

const html = readFile(PAGE);
const problems = check(html, readFile, queryOf(), readList(), sizeOf);
for (const p of problems) console.error('✗ ' + p);
if (problems.length) process.exit(1);
const halves = halvesOf(entryOf(html), readFile), weight = bootWeight(halves.boot, classicOf(html), sizeOf);
console.log('✓ module-preload: ' + PAGE + ' preloads the sign-in screen\'s ' + halves.boot.length + ' modules at "' + queryOf() + '" (' + weight.files + ' files, '
  + Math.round(weight.bytes / 1024) + ' KB of a ' + BOOT_BUDGET.files + '-file, ' + Math.round(BOOT_BUDGET.bytes / 1024) + ' KB ceiling); ' + LIST + ' the game\'s ' + halves.game.length);
