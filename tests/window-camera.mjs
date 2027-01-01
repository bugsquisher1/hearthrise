#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/window-camera.mjs — WINDOWS NEVER MOVE EACH OTHER, THE WORLD OR THE HERO; RIGHT-CLICK WORKS.
//
//   node tests/window-camera.mjs           the rules, in a real Chromium
//   node tests/window-camera.mjs --mutate  every planted defect must turn a rule RED
//
// mutant-anchors: src/shell/window-manager.js src/shell/shell.js src/shell/window-drag.js src/world/core/camera.js src/world/render/canvas-backend.js src/styles/world.css src/hunt-view/scene.js src/world/world-boot.js src/world/town-zoom.js src/session/residue.js src/data/world/hunt-light.js
// mutant-writes-tree: no — mutants are served overrides
//
// Tyler's playtest, 2026-10-18 (v0.2.1), on play.html with supabase-js and the
// REST paths stubbed (tests/_client-harness.mjs), the character standing in
// town (tests/fixtures/alpha-envelope.json). The hero never walks on its own
// (Tyler 2026-10-19), so the
// camera moves only for the reason a rule is about.
//   WC-1  THE X CLOSES: with the House | Services | Gathering and crafting (Hunt prep became the
//         wide setup builder on 2026-11-11, so the House stands in as the third docked window)
//         docked side by side, a real press and release on Services' X
//         closes it; the other two keep their exact rects; presses on a window's
//         head (a hand's few px of wander included) move no window; a reopen comes
//         back to its rect
//   WC-2  CLICKS IN A WINDOW NEVER MOVE THE WORLD: three presses inside a docked
//         window leave the camera and the hero where they were; the stage and the
//         pane cannot be scrolled (a focused control past the edge would scroll
//         the canvas with them)
//   WC-3  WINDOWS FLOAT OVER THE WORLD (Tyler 2026-10-19): at 1440x900 the
//         canvas size, the camera and the hero's screen spot are identical
//         before and after opening two windows, focusing one, dragging one
//         off the dock and closing both, sampled every frame through each
//   WC-5  A MODAL FLOATS: with three windows docked, Configure action opens and
//         closes over them; no window closes or moves, the camera and hero stay
//   WC-5b ITS HEAD DRAGS IT (Tyler 2026-10-27): the modal follows the hand, a drag
//         past the edge leaves it wholly on screen, the docked windows stay
//         (`--shots <dir>` writes configure-action-dragged.png for the visual gate)
//   WC-4  RIGHT-CLICK: a real right-click on another player in town (on the
//         figure or on the name over it) opens the player menu, and the
//         browser's own menu is suppressed there
//   WC-6  A DOCKED WINDOW NEVER SHOVES THE BAR (Tyler 2026-10-22: a Settings tab pushed
//         the action bar to the far left): at 1440x900, 1920x1080 and 922x423, with Settings open,
//         every tab leaves the action bar exactly where it stood with Settings open on
//         its first page; on desktop that is its home (bottom-centre) and the docked
//         window ends above it
//   WC-7  THE HUNT CAMERA IS ON THE VIEWED HERO (Tyler 2026-10-22, "this is ridiculous": the
//         viewed hero stood at the analyzer's edge, most of the World empty cave wall). At
//         2000x790, a party of four on Coppercap Warrens, two of them this account's (Wrenna,
//         seat 1, not the leader; tyler, seat 3): town -> hunt -> switch hero -> town -> hunt ->
//         switch back. In every hunt the camera follows the viewed hero's unit, which stands
//         within the dead zone of the middle of the World the panels leave uncovered, except
//         where the map's edge stops the camera (Coordinator 2026-12-09); the hero's ring (its tile and the tiles touching it) is
//         never under a panel
//   WC-11 THE CAMERA ON THE MAP, AND STILL NO BLACK BAND (the UI audit's N10, rewritten 2026-12-09): the
//         Mill Cellar at 1440x900, 1280x800 and 922x423, on its start tile and its patrol's east
//         corner (which must show World past the art's east edge): the WC-7 rules, and every strip
//         of canvas past the map's art carries the art's edge on, read off the pixels (the tile past
//         each edge at least 80% as bright as the tile inside it), never a dark band
//   WC-12 THE GREAT HEARTH ON A NEW HERO'S FIRST FRAME (the UI audit's town camera): on hearth_square's
//         first stand, at 1440x900 the camera looks up the Hearth until its top shows or the hero
//         stands one tile over the action bar; at 1920x1080 it shows from its banner's rod down
//   WC-13 THE FIGHT IN VIEW ON A PHONE (QA phone pass 2026-12-11: a healer at Distance 5 watched an empty
//         corridor at 922x423): the Mill Cellar, a rat four tiles north of the hero, its figure in the World
//         the panels leave; a 1280x800 desktop keeps the WC-7 rules with a rat seven tiles north
//   WC-8  THE TOWN ZOOM: its steps, its presses at each zoom, the phone (see townZoom below)
//   WC-9  THE TOWN ZOOM IS THE VIEWER'S, NOT THE HERO'S (Andy's report #75: "Apollo's screen is very zoomed out after a hunt, but the others
//         aren't"): one hero's old bare `townZoom: 1` draws no hero zoomed out; a press on one hero shows on the other and goes into both
//         residues; a reload keeps it on both; a hero that holds an older pick does not put it back, whichever hero is on screen
//   WC-10 THE BITMAP IS ITS BOX (Steam shell lane 2026-11-04: 2 px over, so a screen at x2 lost two columns and two rows of art): at
//         1440x900, 1366x768, 1280x800 and 844x390, each at DPR 1, 1.25, 1.5 and 2, the canvas's bitmap is the stage's inner box in device px
//         as the browser snaps it, its box is that box, its zoom is whole, and nothing keeps resizing
//   WC-14 THE WORLD STANDS STILL IN MENUS (Tyler 2026-12-24, "camera bouncing around when i'm in menus next to the great hearth"), ?ui=iron: the
//         hero still, Inventory, Hunts and Character opened and closed never move a drawn frame of the World, beside the Great Hearth with a tip up
//         and the party out hunting (1911x936) and in a hunt on a low screen (1366x768); another hero picked with a window open, in plain sight,
//         finds the World where it stood, and takes the camera once it walks; one picked out of sight is framed on its own
//   WC-15 NO WINDOW MOVES THE TOWN (Tyler 2026-12-25, "I really fucking hate this camera shift when i open and close windows in town"), ?ui=iron: every
//         window there is, opened, switched and closed at the Hearth with the party out hunting at 2560x1271, 1911x936 and 1366x768, on the shore at
//         1911x936 and in the Westwood's corner (Chat's own) at 1366x768, never moves a drawn frame; the hero's next step still takes the room a closed Chat gave back
//   WC-16 A HERO IN TRAINING, THE TOWN AND ITS PANELS STILL (Tyler 2026-12-26, "this is the problem i'm having with the camera man"), ?ui=iron: four
//         heroes training at 1912x962, the server answering through all of it: Heroes opened and closed, Chat pressed and dragged, abilities hovered,
//         another hero picked. The town never moves, and the training bar, its panel and Tasks stand in every drawn frame where they stood; a session
//         that starts and ends on screen moves no town either
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-2, step "Windows, camera and right-click (play.html)"):
//  WINDOWS, CAMERA AND RIGHT-CLICK (Tyler's playtest, 2026-10-18): the X
//  closes on a real press (docked windows keep their slots; focus never
//  re-sorts the dock); presses in a window move no window, camera or hero;
//  the stage cannot scroll under a focused control; the camera eases on an
//  inset change; a right-click on a peer (figure or name) opens the player
//  menu with the browser menu suppressed. --mutate plants six defects.
// ════════════════════════════════════════════════════════════════════════
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ROOT, UID, serve, SDK_STUB, signIn } from './_client-harness.mjs';
import { harnessFail, judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';
import { pressAccount } from './_bar.mjs';
import WARRENS from '../src/data/world/maps/coppercap_warrens.js';
import CELLAR from '../src/data/world/maps/mill_cellar.js';
import SEWER from '../src/data/world/maps/millrace_sewer.js';
import { ART_KEEP_TILES } from '../src/world/core/camera.js';
import WICKSTEAD from '../src/data/world/maps/wickstead.js';
import { STATION_BY_ID } from '../src/data/world/stations.js';
import { SHOWPIECES } from '../src/data/world/town/sites.js';
import { at as planAt } from '../src/data/world/town/plan.js';
import { scopedMutants } from '../tools/lib/mutant-scope.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { bootAnswer } from './_boot-answer.mjs';
import { openManifest } from '../src/data/world/art-budget.js';

const FIXTURE = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
/* WC-11: the cellar patrol's east corner (its path's second corner), a panel's width from the art's east edge */
const CELLAR_EAST = CELLAR.path[1];
/* WC-12: a new hero's first stand, and the Great Hearth's visible top (art px: its contact row less the art's measured height) */
const HEARTH_STAND = STATION_BY_ID.hearth_square.stands[0];
const HEARTH_ART = openManifest(JSON.parse(await readFile(join(ROOT, 'assets/world/atlas-hearth.json'), 'utf8'))).sprites.great_hearth;
const HEARTH_ROW = SHOWPIECES.find((r) => r.id === 'great_hearth');
const HEARTH_TOP = (planAt(HEARTH_ROW.x, HEARTH_ROW.y)[1] + HEARTH_ART.footprint[1]) * 32 - 1 - HEARTH_ART.height;
/* WC-15: stands where the map's own edge stops the view, so the bar, its medallion and Chat reach the hero: the shore, and the Westwood's south-west corner */
const SHORE = STATION_BY_ID.shore.stands[20], WESTWOOD = STATION_BY_ID.westwood.stands.find((q) => q[0] === 1);
const clone = (o) => JSON.parse(JSON.stringify(o));
const ANDY = 'aaaaaaaa-0000-4000-8000-0000000000a1';
const PEER = 'Bartholomew Underhill';   // a long name: its ends lie beyond the figure's box
const PEER_AT = [13, 9];
/* the hero's server stand (hr_town_view / hr_town_here `me`): the Common's arrival, its start tile */
const STAND = { map: 'town_common', inst: 1, station: 'arrival', stand: 1, x: 11, y: 9, gx: 11, gy: 9, dir: 's', at: [11, 9], work: false, since_ms: 1 };

/* A read-only hook, served (never written to the tree): the World pane's runtime on window.__world. */
const PANE = 'src/app/world-pane.js';
const paneSrc = await readFile(join(ROOT, PANE), 'utf8');
if (!paneSrc.includes('    runtime.sync();\n')) throw new Error('window-camera: the hook anchor moved');
const HOOKS = { [PANE]: paneSrc.replace('    runtime.sync();\n', '    runtime.sync();\n    window.__world = runtime;\n    window.__wm = () => shell && shell.wm;\n') };

function townEnv() {
  const e = clone(FIXTURE);
  for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null });
  return e;
}

async function stub(page, residue, perSlot) {
  let version = 1;
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const body = JSON.parse(r.request().postData() || '{}');
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    /* perSlot (WC-9): the account's heroes, each with the residue the server holds for it: { slot: {...} }, kept by every put */
    if (perSlot && name === 'hr_put_client_states') { for (const [slot, p] of Object.entries(body.p_puts || {})) Object.assign(perSlot[slot], p); return json({ ok: true }); }
    const loadOf = (slot) => (perSlot && !perSlot[slot] ? { ok: false, error: 'no_character', hero_slots: Object.keys(perSlot).map(Number) }
      : Object.assign(townEnv(), { version: ++version }, perSlot ? { hero_slots: Object.keys(perSlot).map(Number), account: { max_concurrent: 4 }, name: 'Hero ' + slot, client_state: perSlot[slot] } : residue ? { client_state: residue } : {}));
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(body, loadOf));
    if (name === 'hr_load') return json(loadOf(body.p_slot));
    if (name === 'hr-accrue') return json({ accrued: false });
    /* the town (2027-01-28-town-stands.sql): the server stands the hero on its stand (the arrival's first, the Common's start tile) */
    if (name === 'hr_town_here') return json({ ok: true, me: Object.fromEntries((body.p_slots || []).map((s) => [s, STAND])), refused: {} });
    if (name === 'hr_town_view') return json({ ok: true, map: body.p_map, inst: 1, cap: 120, full: true, cursor: 1, area: [0, 0, 23, 13], gone: [], me: STAND, walkers: [
      { id: ANDY, slot: 0, name: PEER, level: 9, role: 'healer', x: PEER_AT[0], y: PEER_AT[1], gx: PEER_AT[0], gy: PEER_AT[1], dir: 'w', age_ms: 0, station: 'arrival', work: false }] });
    if (name === 'hr_chat_recent') return json({ ok: true, zone: 'local:town', party: null, lines: [] });
    if (name === 'hr_social_state' || name === 'hr_social_poll') return json({ ok: true, friends: [], incoming: [], outgoing: [], blocks: [] });
    if (name === 'hr_whispers_recent') return json({ ok: true, lines: [] });
    return json({ ok: true });
  });
}

const wait = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

async function enter(browser, base, viewport, residue, perSlot, contextOpts) {
  const ctx = await browser.newContext(Object.assign({ viewport }, contextOpts));
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await stub(page, residue, perSlot);
  /* the page load is the machine's, not a rule: a cold module graph on a slow disk took 12 s (2026-10-22) */
  await page.goto(base + '/play.html', { waitUntil: 'load', timeout: 30000 });
  await signIn(page);
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'), null, 45000);
  await page.click('[data-app="play"][data-slot="0"]');
  const up = await wait(page, () => window.__world && window.__world.stats().walk && window.__world.screenOf(0, 0) && !document.querySelector('.is-opening') && document.querySelector('.hs-launchers'), null, 45000);
  await page.waitForTimeout(400);
  return { ctx, page, errors, up };
}

/* Each live window's rect, rounded, by id. */
const rects = (page) => page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('[data-hs-win]:not(.is-leaving)'))
  .map((w) => { const r = w.getBoundingClientRect(); return [w.getAttribute('data-hs-win'), [r.left, r.top, r.width, r.height].map(Math.round).join(',')]; })));
/* Where the camera is: the map's corner tile on screen; and the hero's cell. */
const camera = (page) => page.evaluate(() => { const p = window.__world.screenOf(0, 0); return Math.round(p.x) + ',' + Math.round(p.y); });
const hero = (page) => page.evaluate(() => window.__world.stats().walk.cell.join(','));
/* A real press and release at the middle of an element. */
async function press(page, sel, jitter = 0) {
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Error('no ' + sel);
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  /* a hand is never still: a click that wanders a few px is still a click */
  if (jitter) { await page.mouse.move(x + jitter, y + 1); await page.mouse.move(x + jitter / 2, y); }
  await page.mouse.up();
}
const settle = (page) => page.waitForTimeout(350);
/* the windows' rects once they have stopped growing: a window's faces load with its first opening, and on a busy runner they landed after `settle` */
async function atRest(page) {
  let was = '', same = 0;
  await page.waitForFunction(() => document.fonts.status === 'loaded' && Array.from(document.querySelectorAll('[data-hs-win]')).every((w) => w.querySelector('.hs-win-body *') && Array.from(w.querySelectorAll('img')).every((i) => i.complete)), null, { timeout: 8000 }).catch(() => null);
  for (let i = 0; i < 40 && same < 6; i++) { const now = JSON.stringify(await rects(page)); same = now === was ? same + 1 : 0; was = now; await page.waitForTimeout(250); }
  return JSON.parse(was);
}

/* WC-6: the action bar's rect, then Settings' every tab; the bar must not move. */
const barRect = (page) => page.evaluate(() => { const b = document.querySelector('[data-hs-widget="action-bar"]'); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left, r.top, r.width].map(Math.round).join(','); });
async function settingsTabs(page, tag, fails, home) {
  /* No window open: the bar at its home. Then Esc (with nothing open) opens Settings. */
  for (let i = 0; i < 4 && (await page.evaluate(() => !!document.querySelector('[data-hs-win]:not(.is-leaving):not([data-hs-win="chat"])'))); i++) { await page.keyboard.press('Escape'); await settle(page); }
  const b0 = await barRect(page);
  if (!b0) { fails.push('WC-6 [' + tag + '] no action bar'); return; }
  await page.keyboard.press('Escape');
  if (!(await wait(page, () => document.querySelector('[data-hs-win="settings"]:not(.is-leaving) .st-tab'), null, 3000))) { fails.push('WC-6 [' + tag + '] Esc did not open Settings'); return; }
  await settle(page);
  const b1 = await barRect(page);
  if (home && b1 !== b0) fails.push('WC-6 [' + tag + '] opening Settings moved the bar: ' + b0 + ' -> ' + b1);
  const tabs = await page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-win="settings"] .st-tab:not([hidden])')).map((t) => t.getAttribute('data-cat')));
  if (tabs.length < 2) fails.push('WC-6 [' + tag + '] Settings shows ' + tabs.length + ' tab(s)');
  for (const cat of tabs) {
    const back = await page.$('[data-hs-win="settings"] .hs-win-head .hs-back');
    if (back && await back.isVisible()) { await back.click(); await page.waitForTimeout(80); }
    await page.click('[data-hs-win="settings"] .st-tab[data-cat="' + cat + '"]');
    await settle(page);
    const b = await barRect(page);
    if (b !== b1) { fails.push('WC-6 [' + tag + '] the ' + cat + ' tab moved the bar: ' + b1 + ' -> ' + b); break; }
    if (home) {
      const over = await page.evaluate(() => { const w = document.querySelector('[data-hs-win="settings"]').getBoundingClientRect(), r = document.querySelector('[data-hs-widget="action-bar"]').getBoundingClientRect(); return w.left < r.right && r.left < w.right && w.top < r.bottom && r.top < w.bottom; });
      if (over) { fails.push('WC-6 [' + tag + '] the ' + cat + ' tab ran Settings over the bar'); break; }
    }
  }
  await page.keyboard.press('Escape');
  await settle(page);
}

/* ── WC-7: the hunt camera ──
   A party of four on Coppercap Warrens (Tyler's 2026-10-22 screenshot): slot 0 plays Wrenna (seat 1, not the
   leader), slot 1 plays tyler (seat 3). Spot A is the Tool Store at the room's east edge, B the Copper Face
   mid-room. Each slot's server answer is s.env[slot]; a pushed frame that skips a version makes it re-read. */
const PARTY = [['Brannoc', 'shield'], ['Wrenna', 'bow'], ['Fingerguns', 'staff'], ['tyler', 'wand']];
const SEAT_OF = { 0: 1, 1: 3 };
const SPOTS = { A: [[52, 10], [53, 11], [50, 12], [49, 15]], B: [[37, 8], [36, 9], [34, 8], [35, 10]] };
function huntEnvFor(slot, spot) {
  const e = clone(FIXTURE), seat = SEAT_OF[slot], at = SPOTS[spot];
  e.name = PARTY[seat][0];
  e.account = { max_concurrent: 4 };
  e.state = Object.assign({}, e.state, { active_kind: 'combat', active_id: 'coppercap_warrens' });
  e.hunt = Object.assign({}, e.hunt, { hunt_id: 'coppercap_warrens', hero: Object.assign({}, e.hunt.hero, { unit: seat + 1, name: PARTY[seat][0] }),
    pose: { at_ms: e.hunt.pose.at_ms, units: at.map(([x, y], i) => ({ u: i + 1, side: 'hero', x, y }))
      .concat([{ u: 101, side: 'monster', kind: 'goblin_skulker', x: at[0][0] + 1, y: at[0][1] - 1 }]) } });
  e.hunt_track = [];
  e.hunt_events = [];
  const m0 = e.party.members[0];
  e.party = { leader: 1, self: seat + 1, self_seat: seat, leader_seat: 0, open: true,
    members: PARTY.map(([name, weapon], i) => Object.assign({}, m0, { unit: i + 1, seat: i, name, weapon, aggro: i === 0 })) };
  return e;
}
const townEnvFor = (slot) => Object.assign(townEnv(), { name: PARTY[SEAT_OF[slot]][0], account: { max_concurrent: 4 } });

/* a hero's own stand (s.stands, by slot), else the page's */
const standOf = (s, slot) => (s.stands && s.stands[slot]) || s.stand || STAND;
async function stubSlots(page, s) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const body = JSON.parse(r.request().postData() || '{}');
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    const slot = body.p_slot ?? body.slot ?? 0;
    const envAt = (at) => (s.env[at] ? Object.assign(clone(s.env[at]), { version: ++s.version }) : { ok: false, error: 'no_character' });
    const env = () => envAt(slot);
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(body, envAt));
    if (name === 'hr_load') return json(env());
    if (name === 'hr-accrue') return json(s.env[slot] ? Object.assign({ accrued: true }, env()) : { accrued: false });
    if (name === 'hr_town_here') return json({ ok: true, me: Object.fromEntries((body.p_slots || []).map((sl) => [sl, standOf(s, sl)])), refused: {} });
    if (name === 'hr_town_view') return json({ ok: true, map: body.p_map, inst: 1, cap: 120, full: true, cursor: 1, area: [0, 0, 23, 13], gone: [], me: standOf(s, slot), walkers: [] });
    if (name === 'hr_chat_recent') return json({ ok: true, zone: 'local:town', party: null, lines: [] });
    if (name === 'hr_social_state' || name === 'hr_social_poll') return json({ ok: true, friends: [], incoming: [], outgoing: [], blocks: [] });
    if (name === 'hr_whispers_recent') return json({ ok: true, lines: [] });
    return json({ ok: true });
  });
}
/* Both slots answer `spot` (a hunt spot, or 'town') from now on, and each gets it pushed: a frame on its own topic
   carrying the whole character (2026-12-25-frame-push-revive.sql), applied like a load. */
async function moveBoth(page, s, spot) {
  for (const slot of [0, 1]) s.env[slot] = spot === 'town' ? townEnvFor(slot) : huntEnvFor(slot, spot);
  for (const slot of [0, 1]) {
    const e = Object.assign(clone(s.env[slot]), { version: ++s.version });
    await page.evaluate(([topic, env]) => window.__hub.send(topic, { t: 'state', frame: env.version, env }), ['hr:' + UID + ':' + slot, e]);
  }
}
/* The World as it stands: the scene, the unit the camera follows, the viewed hero's tile on screen, the part of
   the World the four hunt panels leave uncovered (their own boxes), the canvas, the strips the camera was told
   (the backend's inset), the map's art and the room the camera frames (the map's `frame`, else the art), in
   client px. `map`: the hunt map's row. */
const huntView = (page, tile, map = WARRENS) => page.evaluate(([tx, ty, mw, mh, fr]) => {
  const w = window.__world, s = w.stats();
  const c = document.querySelector('#panel-world canvas').getBoundingClientRect();
  const box = (id) => { const e = document.querySelector('[data-hs-widget="' + id + '"]'); const r = e && e.getBoundingClientRect(); return r && r.width > 0 ? r : null; };
  const party = box('party'), an = box('analyzer'), top = box('hunt-topbar'), bar = box('action-bar');
  const sz = 32 * s.z / s.dpr, p = w.screenOf(tx, ty), o = w.screenOf(0, 0), e = w.screenOf(mw - 1, mh - 1);
  const rect = (x0, y0, x1, y1) => { const a = w.screenOf(x0, y0), b = w.screenOf(x1, y1); return a && b && [a.x - sz / 2, a.y - sz / 2, b.x + sz / 2, b.y + sz / 2]; };
  /* the Party panel is cleared on ONE axis, the cheaper (hud.js hudInsetOf): by the left strip, or by the top strip when the panel is short (a lone
     hero's, with no coach card docked under it since Chat at home is the card's floor, art review 2026-11-21 #8). Either way it is the camera's to clear */
  const byTop = !!party && !!s.inset && s.inset.top >= party.bottom - c.top - 2;
  return { kind: s.kind, map: s.scene, unit: s.hunt && s.hunt.hero ? s.hunt.hero.unit : null, tile: sz,
    p: p && [p.x, p.y], open: [party && !byTop ? party.right : c.left, Math.max(top ? top.bottom : c.top, byTop ? party.bottom : c.top), an ? an.left : c.right, bar ? bar.top : c.bottom],
    canvas: [c.left, c.top, c.right, c.bottom], inset: s.inset,   // CSS px (canvas-backend.js setInset)
    art: o && e && [o.x - sz / 2, o.y - sz / 2, e.x + sz / 2, e.y + sz / 2],
    room: fr ? rect(fr[0], fr[1], fr[0] + fr[2] - 1, fr[1] + fr[3] - 1) : o && e && [o.x - sz / 2, o.y - sz / 2, e.x + sz / 2, e.y + sz / 2] };
}, [tile[0], tile[1], map.rows[0].length, map.rows.length, map.frame || null]);
/* THE HUNT CAMERA'S RULES ON ONE VIEW (src/world/core/camera.js frameView; Tyler 2026-10-22, and the UI audit's N10,
   2026-11-18): the hero is off the middle of the uncovered World only where an edge stops the camera (the uncovered
   World at the room's edge, the canvas at the art's, or the hero's ring at a panel); the hero's ring (its tile and
   the tiles touching it, 1.5 tiles from its middle) is never under a panel; the canvas shows the void past the map's
   art only as far as that ring needs (the camera's own strips, the backend's inset). */
function framed(v, tag) {
  const out = [], ring = 1.5 * v.tile;
  for (const [ax, i] of [['x', 0], ['y', 1]]) {
    /* uncovered: what the panels' own boxes leave and the camera's strips leave, both (a strip the shell never sent, or one
       wider than its panel, the phone's coach card, still counts) */
    const clo = v.canvas[i], chi = v.canvas[i + 2], a = v.inset[i ? 'top' : 'left'], b = v.inset[i ? 'bottom' : 'right'];
    const lo = Math.max(v.open[i], clo + a), hi = Math.min(v.open[i + 2], chi - b);
    const p = v.p[i], off = p - (lo + hi) / 2;
    /* the camera was told what the panels cover (measured where it arrives, the backend: 2026-10-22 it had {0,0,0,0}) */
    if (a < v.open[i] - clo - 2 || b < chi - v.open[i + 2] - 2) out.push(tag + ': the camera\'s strips on ' + ax + ' (' + [a, b].map(Math.round) + ') are short of the panels\' (' + [v.open[i] - clo, chi - v.open[i + 2]].map(Math.round) + ')');
    /* the dead zone: the lean toward the fight (camera.js FIGHT_LEAN_MAX_TILES, 2) and a quarter tile of the eased follow, away
       from the map's edges; at an edge the camera stops on the map (Coordinator 2026-12-09), tests/world-core.mjs C9. On a wide screen the whole canvas stops on the map too,
       while the hero keeps ART_KEEP_TILES of open World beside it (2026-12-26) */
    const kept = ART_KEEP_TILES * v.tile, near = off < 0 ? p - clo - a : chi - b - p, over = !v.art ? 0 : off < 0 ? v.art[i] - clo : chi - v.art[i + 2];   // over: the void past the map on that side
    const stopped = !!v.art && near >= kept - 2 && (Math.abs(over) <= 2 || over > 0 && near <= kept + 2);
    if (Math.abs(off) > DEAD_ZONE_TILES * v.tile && !stopped && !(v.art && (clo + a >= v.art[i] - 2 && clo + a <= v.art[i] + 2 || chi - b >= v.art[i + 2] - 2 && chi - b <= v.art[i + 2] + 2 || v.art[i + 2] - v.art[i] <= chi - b - clo - a + 2))) out.push(tag + ' stands ' + (off / v.tile).toFixed(1) + ' tiles off the middle of the uncovered World on ' + ax + ' (uncovered ' + [lo, hi].map(Math.round) + ', canvas ' + [clo, chi].map(Math.round) + ')');
    if (p - lo < ring - 2 || hi - p < ring - 2) out.push(tag + ': the hero\'s ring is under a panel on ' + ax + ' (hero ' + Math.round(p) + ', uncovered ' + [lo, hi].map(Math.round) + ')');
  }
  return out;
}
/* WC-7 on one view: `unit` is the viewed hero's, standing on `tile`. */
function centred(v, who, unit) {
  if (v.kind !== 'hunt' || v.map !== 'coppercap_warrens' || !v.p || !v.room) return ['WC-7 ' + who + ': the World is not on the Warrens hunt (' + v.kind + ' ' + v.map + ')'];
  const out = [];
  if (v.unit !== unit) out.push('WC-7 ' + who + ': the camera follows unit ' + v.unit + ', not the viewed hero (unit ' + unit + ')');
  return out.concat(framed(v, 'WC-7 ' + who));
}

async function huntCamera(browser, base) {
  const fails = [];
  const s = { env: { 0: townEnvFor(0), 1: townEnvFor(1) }, version: 1 };
  const ctx = await browser.newContext({ viewport: { width: 2000, height: 790 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  try {
    await stubSlots(page, s);
    await page.goto(base + '/play.html', { waitUntil: 'load', timeout: 30000 });
    await signIn(page);
    /* A press that shows slot n mounts a new pane; its runtime is the one the hook names (the old one is forgotten first). */
    const show = async (sel, n) => {
      await page.evaluate(() => { window.__world = null; });
      await page.click(sel);
      return wait(page, (k) => document.querySelector('#panel-world[data-slot="' + k + '"]') && window.__world && window.__world.stats().frames > 0 && document.querySelector('.hs-launchers'), n);
    };
    await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
    await show('[data-app="play"][data-slot="0"]', 0);
    await pressAccount(page, 'characters');
    await wait(page, () => document.querySelector('[data-app="play"][data-slot="1"]'));
    await show('[data-app="play"][data-slot="1"]', 1);
    if (!(await show('.char-tab[data-slot="0"]', 0)) || !(await wait(page, () => window.__world.stats().kind === 'town'))) { fails.push('WC-7 Wrenna\'s town did not mount'); return fails; }
    /* A hunt view settles when the scene is the Warrens with a hero and the hunt panels are up (then the camera's ease). */
    const inHunt = async () => {
      const ok = await wait(page, () => { const t = window.__world.stats(); return t.kind === 'hunt' && t.scene === 'coppercap_warrens' && t.hunt && t.hunt.hero
        && document.querySelector('[data-hs-widget="analyzer"]') && document.querySelector('[data-hs-widget="party"]'); });
      await page.waitForTimeout(450);
      return ok;
    };
    const steps = [
      ['Wrenna, the hunt starting on screen (spot A, the east edge)', 'A', null, 0],
      ['tyler, switched to mid-hunt (spot A)', null, 1, 1],
      ['tyler, back in town', 'town', null, 1],
      ['tyler, the next hunt (spot B, mid-room)', 'B', null, 1],
      ['Wrenna, switched back mid-hunt (spot B)', null, 0, 0],
    ];
    let spot = null;
    for (const [who, move, to, slot] of steps) {
      if (move) { spot = move; await moveBoth(page, s, move); }
      if (to !== null && !(await show('.char-tab[data-slot="' + to + '"]', to))) { fails.push('WC-7 ' + who + ': the switch did not show slot ' + to); break; }
      if (spot === 'town') {
        if (!(await wait(page, () => window.__world.stats().kind === 'town' && window.__world.stats().walk))) fails.push('WC-7 ' + who + ': the town did not come back');
        continue;
      }
      if (!(await inHunt())) { fails.push('WC-7 ' + who + ': the Warrens hunt did not mount'); continue; }
      const seat = SEAT_OF[slot];
      fails.push(...centred(await huntView(page, SPOTS[spot][seat]), who, seat + 1));
    }
  } finally {
    if (errors.length) fails.push('WC-7 console errors: ' + errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
  return fails;
}

/* One slot signed in and playing `env` on a `viewport` page (stubSlots; `stand`: its town stand), the World hooked. */
async function playOne(browser, base, viewport, env, stand, iron = false, more = {}) {
  const s = Object.assign({ env: { 0: env }, version: 1, stand: stand || null }, more);
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  if (iron) await page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await stubSlots(page, s);
  await page.goto(base + '/play.html', { waitUntil: 'load', timeout: 30000 });
  await signIn(page);
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'), null, 45000);
  await page.click('[data-app="play"][data-slot="0"]');
  const up = await wait(page, () => window.__world && window.__world.stats().frames > 0 && document.querySelector('.hs-launchers'), null, 45000);
  return { ctx, page, errors, up, s };
}
const SIZES = [['1440x900', { width: 1440, height: 900 }], ['1280x800', { width: 1280, height: 800 }], ['922x423', { width: 922, height: 423 }]];

/* ── WC-11: NO BLACK BAND IN A HUNT (Tyler's UI audit 2026-11-18, N10) ──
   The Mill Cellar, the first hunt and the smallest art (24 x 14 tiles), a hero alone with a rat beside it, at
   1440x900, 1280x800 and the phone's 922x423. On its start tile the canvas is the cellar's art edge to edge (the
   audit's band: the room clamped only the uncovered World, and the void showed under and below the short panels);
   on the patrol's east corner, a panel's width from the art's edge, the void shows only as far as the hero's ring
   needs. The WC-7 rules hold on both. */
/* `ground`: the new interface shows no Analyzer and no online count in the Mill Cellar, a new hero's first fight (iron-hud.css data-first-fight), so a rule about them plays The Sewer */
function cellarEnv(at, ground = 'mill_cellar') {
  const e = clone(FIXTURE);
  e.state = Object.assign({}, e.state, { active_kind: 'combat', active_id: ground });
  e.hunt = Object.assign({}, e.hunt, { hunt_id: ground, hero: Object.assign({}, e.hunt.hero, { unit: 1 }),
    pose: { at_ms: e.hunt.pose.at_ms, units: [{ u: 1, side: 'hero', x: at[0], y: at[1] }, { u: 101, side: 'monster', kind: 'rat', x: at[0] - 1, y: at[1] }] } });
  e.hunt_track = [];
  e.hunt_events = [];
  e.party = Object.assign({}, e.party, { members: [e.party.members[0]] });
  return e;
}
/* WC-11: the tile past each edge of the map's art (where the canvas shows a whole tile past it, CSS `past`: left, top,
   right, bottom) beside the tile just inside it, as [side, {outside, inside}]: their mean r + g + b off the World canvas,
   along the art's span on the canvas (never a corner). */
const WIDE = ['2560x911', { width: 2560, height: 911 }];
const EDGE_CARRIES = 0.8;
const DEAD_ZONE_TILES = 2.25;   // framed(): how far off the middle of the uncovered World the viewed hero may stand
const edgePixels = (page, v, past) => page.evaluate(([canvasBox, artBox, past, tile]) => {
  const cv = document.querySelector('#panel-world canvas'), g = cv.getContext('2d'), r = cv.getBoundingClientRect(), k = cv.width / r.width;
  const [cl, ct, cr, cb] = canvasBox, [al, at, ar, ab] = artBox;
  const sx0 = Math.max(cl, al), sx1 = Math.min(cr, ar), sy0 = Math.max(ct, at), sy1 = Math.min(cb, ab);
  const mean = (x0, y0, x1, y1) => {
    const px = Math.round((x0 - r.left) * k), py = Math.round((y0 - r.top) * k), w = Math.round((x1 - x0) * k), h = Math.round((y1 - y0) * k);
    if (w < 2 || h < 2) return 0;
    const d = g.getImageData(px, py, w, h).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
    return s / (d.length / 4);
  };
  const sides = [['left', past[0], () => [mean(al - tile, sy0, al, sy1), mean(al, sy0, al + tile, sy1)]],
    ['top', past[1], () => [mean(sx0, at - tile, sx1, at), mean(sx0, at, sx1, at + tile)]],
    ['right', past[2], () => [mean(ar, sy0, ar + tile, sy1), mean(ar - tile, sy0, ar, sy1)]],
    ['bottom', past[3], () => [mean(sx0, ab, sx1, ab + tile), mean(sx0, ab - tile, sx1, ab)]]];
  return sides.filter(([, p]) => p >= tile).map(([side, , f]) => { const [outside, inside] = f(); return [side, { outside, inside }]; });
}, [v.canvas, v.art, past, v.tile]);
/* WC-11: the half tile past the art's left edge against the half tile inside it, in the mirror and as it lies: the mean difference in r + g + b a px */
const edgeMirror = (page, v) => page.evaluate(([al, ct, cb, tile]) => {
  const cv = document.querySelector('#panel-world canvas'), r = cv.getBoundingClientRect(), k = cv.width / r.width, w = Math.round(tile * k / 2), W = 2 * w, x = Math.round((al - r.left) * k) - w;
  const y = Math.round((ct + (cb - ct) * 0.3 - r.top) * k), h = Math.round((cb - ct) * 0.4 * k), d = cv.getContext('2d').getImageData(x, y, W, h).data;
  const at = (px, py) => { const i = 4 * (py * W + px); return d[i] + d[i + 1] + d[i + 2]; };
  let mirrored = 0, repeated = 0;
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) { mirrored += Math.abs(at(w - 1 - px, py) - at(w + px, py)); repeated += Math.abs(at(px, py) - at(w + px, py)); }
  return { mirrored: Math.round(mirrored / (w * h)), repeated: Math.round(repeated / (w * h)) };
}, [v.art[0], v.canvas[1], v.canvas[3], v.tile]);
/* WC-11: the brightest column of World past the art's right edge (its mean r + g + b), from the screen's middle third */
const ROCK_LIT = 45;
const pastRight = (page, v) => page.evaluate(([ar, ct, cr, cb]) => {
  const cv = document.querySelector('#panel-world canvas'), r = cv.getBoundingClientRect(), k = cv.width / r.width, x = Math.round((ar - r.left) * k), w = Math.floor((cr - ar) * k);
  const y = Math.round((ct + (cb - ct) / 3 - r.top) * k), h = Math.round((cb - ct) / 3 * k), d = cv.getContext('2d').getImageData(x, y, w, h).data;
  let top = 0;
  for (let px = 0; px < w; px++) { let s = 0; for (let py = 0; py < h; py++) { const i = 4 * (py * w + px); s += d[i] + d[i + 1] + d[i + 2]; } top = Math.max(top, s / h); }
  return top;
}, [v.art[2], v.canvas[1], v.canvas[2], v.canvas[3]]);
async function huntVoid(browser, base) {
  const fails = [];
  /* each spot on its own mount: the hunt scene walks a moved unit tile by tile (it never jumps one), so a pushed pose is not where the hero stands */
  for (const [tag, vp] of [...SIZES, WIDE]) for (const [spot, at, ground, map] of [['the start tile', CELLAR.start, 'mill_cellar', CELLAR], ['the east corner', CELLAR_EAST, 'mill_cellar', CELLAR],
    /* the Cellar's new art ends in black rock, so a black band past it reads as bright as its edge (2026-12-25): Wickstead's snow is where a band shows */
    ['Wickstead\'s west edge', WICKSTEAD.start, 'wickstead', WICKSTEAD]]) {
    if (vp === WIDE[1] && at !== CELLAR_EAST) continue;   // the ultrawide: the one page that shows enough past the Cellar to find a second room there
    const { ctx, page, errors, up } = await playOne(browser, base, vp, cellarEnv(at, ground));
    try {
      const ok = up && await wait(page, ([x, y, id]) => { const t = window.__world.stats(); return t.kind === 'hunt' && t.scene === id && t.hunt && t.hunt.hero
        && t.hunt.hero.x === x && t.hunt.hero.y === y && document.querySelector('[data-hs-widget="party"]'); }, [...at, ground]);
      if (!ok) { fails.push('WC-11 [' + tag + '] the hunt in ' + ground + ' did not mount with the hero on ' + spot); continue; }
      await page.waitForTimeout(450);
      const v = await huntView(page, at, map);
      fails.push(...framed(v, 'WC-11 [' + tag + '] ' + spot));
      const past = [v.art[0] - v.canvas[0], v.art[1] - v.canvas[1], v.canvas[2] - v.art[2], v.canvas[3] - v.art[3]].map((d) => Math.max(0, Math.round(d)));
      /* the camera stops on the map (Coordinator 2026-12-09, camera.js): on an axis the art spans the uncovered World (the canvas
         less the camera's strips), that World is all art; only the panels may cover World past it.
         (lane/sweep-reds-1211: framed()'s edge exemption let a hero-centred, unbounded camera through: the mutant ESCAPED) */
      for (const i of [0, 1]) {
        const lo = v.canvas[i] + v.inset[i ? 'top' : 'left'], hi = v.canvas[i + 2] - v.inset[i ? 'bottom' : 'right'];
        if (v.art[i + 2] - v.art[i] >= hi - lo && (lo < v.art[i] - 2 || hi > v.art[i + 2] + 2)) fails.push('WC-11 [' + tag + '] ' + spot + ': the art spans the uncovered World on ' + (i ? 'y' : 'x') + ' (' + [lo, hi].map(Math.round) + ') but it reaches past the art (' + [v.art[i], v.art[i + 2]].map(Math.round) + '): the camera left the map');
      }
      /* only a panel on the right shows World past that edge, and on a phone the Mill Cellar has none since its tips went (2026-12-25) */
      if (at === CELLAR_EAST && (vp.width > 1024 || v.inset.right) && !(past[2] > v.tile)) fails.push('WC-11 [' + tag + '] HARNESS: the east corner shows no World past the art\'s east edge (' + past.join(', ') + '), so the edge fill goes unread');
      if (map === WICKSTEAD && vp.width > 1024 && !(past[0] > v.tile)) fails.push('WC-11 [' + tag + '] HARNESS: Wickstead shows no World past its west edge (' + past.join(', ') + '), so no lit edge is read');
      /* the edge carries on past the art: the tile just past each edge is at least EDGE_CARRIES as bright as the tile just inside it
         (the old void was 60% of the cellar's dark rock, a forest's a fraction), so no seam and no black band */
      for (const [side, band] of await edgePixels(page, v, past)) {
        if (band.inside > 0 && band.outside / band.inside < EDGE_CARRIES) fails.push('WC-11 [' + tag + '] ' + spot + ': past the art\'s ' + side + ' edge is a dark band, ' + Math.round(100 * band.outside / band.inside) + '% as bright as the edge inside it');
      }
      /* and it is the edge in the mirror, so a tree the map's edge cuts closes instead of starting over at a straight seam (owner's v0.3.53 at 3440x1440,
         2026-12-26). Past the Cellar's black rock is more black rock: no second room beside the first */
      if (map === WICKSTEAD && past[0] > v.tile) {
        const m = await edgeMirror(page, v);
        if (!(m.mirrored < 0.85 * m.repeated)) fails.push('WC-11 [' + tag + '] ' + spot + ': past the art\'s left edge the ground starts over instead of mirroring it (' + JSON.stringify(m) + ')');
      }
      if (at === CELLAR_EAST && past[2] > v.tile) {
        const lit = await pastRight(page, v);
        if (lit > ROCK_LIT) fails.push('WC-11 [' + tag + '] ' + spot + ': a lit room shows past the Cellar\'s black rock (r + g + b up to ' + Math.round(lit) + ')');
      }
    } finally {
      if (errors.length) fails.push('WC-11 [' + tag + '] ' + spot + ' console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
  }
  return fails;
}

/* ── WC-13: THE FIGHT IN VIEW ON A PHONE (QA phone pass 2026-12-11: at 922x423 a Staff healer at Distance 5 watched an empty corridor, its
   fight under the hunt bar, the Party panel or the action bar). The Mill Cellar, a hero with a rat four tiles north, more than the phone's
   World between its panels holds with the hero (3.4 tiles): at 922x423 the hero's figure (three quarters of a tile across, 1.25 up and half a tile
   down from its tile's middle) stands whole in the uncovered World, at its foot, so the rat is as near as that allows (owner 2026-12-18: the rat
   won, and the hero stood off the screen). On a 1280x800 desktop a rat seven tiles north leaves the WC-7 rules whole: a
   desktop's World holds a fight with the hero, so its camera never drops the hero for one (camera.js fightFit is the phone's). */
/* [viewport, the hero's tile, the rat's, a phone?, the least it stands off the hero on y]: the desktop's rat inside the fight's reach (fight-framing.js
   FIGHT_RADIUS_TILES, 7), so a fit asked there would have a monster to frame */
const FAR_RAT = [[{ width: 922, height: 423 }, [10, 7], [10, 3], true, 3], [{ width: 1280, height: 800 }, [10, 11], [10, 4], false, 5]];
async function fightInView(browser, base) {
  const fails = [];
  for (const [vp, at, rat, phone, apart] of FAR_RAT) {
    const tag = 'WC-13 [' + vp.width + 'x' + vp.height + ']';
    const env = cellarEnv(at);
    env.hunt.pose.units[1] = { u: 101, side: 'monster', kind: 'rat', x: rat[0], y: rat[1] };
    const { ctx, page, errors, up } = await playOne(browser, base, vp, env);
    try {
      const ok = up && await wait(page, (h) => { const t = window.__world.stats();
        return t.kind === 'hunt' && t.scene === 'mill_cellar' && t.hunt && t.hunt.hero && t.hunt.hero.x === h[0] && t.hunt.hero.y === h[1]
          && document.querySelector('[data-hs-widget="party"]'); }, at);
      if (!ok) { fails.push(tag + ' the Mill Cellar hunt did not mount with the hero on ' + at); continue; }
      await page.waitForTimeout(800);   // the eased follow settles (camera.js FOLLOW_TAU_MS)
      /* where the scene draws the rat now (it may have stepped toward the hero): too near, and the hero's own camera holds it, so nothing is proved */
      const r = await page.evaluate(() => { const u = ((window.__world.stats().hunt || {}).units || []).find((q) => q && q.unit === 101); return u ? [u.x, u.y] : null; });
      if (!r || Math.abs(r[1] - at[1]) < apart) { fails.push(tag + ' HARNESS: the rat stands at ' + JSON.stringify(r) + ', under ' + apart + ' tiles from the hero on ' + at); continue; }
      const v = await huntView(page, at, CELLAR);
      if (!phone) { fails.push(...framed(v, tag + ' a rat ' + Math.abs(r[1] - at[1]) + ' tiles north:')); continue; }
      for (const [ax, i, before, after] of [['x', 0, 0.75, 0.75], ['y', 1, 1.25, 0.5]]) {
        const lo = Math.max(v.open[i], v.canvas[i] + v.inset[i ? 'top' : 'left']), hi = Math.min(v.open[i + 2], v.canvas[i + 2] - v.inset[i ? 'bottom' : 'right']);
        const lo2 = v.p[i] - before * v.tile, hi2 = v.p[i] + after * v.tile;
        if (lo2 < lo - 2 || hi2 > hi + 2) fails.push(tag + ' the hero is off the World the panels leave on ' + ax + ': its figure ' + [lo2, hi2].map(Math.round) + ', the World ' + [lo, hi].map(Math.round));
        if (i && hi2 < hi - 4) fails.push(tag + ' the hero stands ' + Math.round(hi - hi2) + ' px over the World\'s foot, its fight ' + Math.abs(r[1] - at[1]) + ' tiles north no nearer than it was');
      }
    } finally {
      if (errors.length) fails.push(tag + ' console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
  }
  return fails;
}

/* ── WC-12: THE GREAT HEARTH ON A NEW HERO'S FIRST FRAME (Tyler's UI audit 2026-11-18: the camera centred the hero, so a
   fresh login never showed the Hearth's chimney, banner and crest) ──
   The hero on hearth_square's first stand (the server's `me`). At 1440x900 the camera looks up the Hearth until its top
   shows or the hero stands one tile over the action bar (the art, 416 px, is taller than the World over the bar, 325:
   the hero cannot stay in view with the cupola too); at 1920x1080 it shows from over the banner's flame down (98 art px under the
   finial: the owner 2026-12-22 put the stand before the fire, stations.js HEARTH_FRONT). Either way the hero stands a
   tile clear of the bar. Under ?ui=iron the medallion rises out of the bar's middle, right where a new hero is drawn (owner 2026-12-22: the hero
   was under it): the hero stands clear of it and of the name over it. */
async function hearthFrame(browser, base) {
  const fails = [], FLAME_PX = 98, CUTS = SHOWPIECES.find((s) => s.id === 'great_hearth').cuts;
  const [hx, hy] = HEARTH_STAND;
  for (const [tag, vp, banner] of [['1440x900', { width: 1440, height: 900 }, false], ['1920x1080', { width: 1920, height: 1080 }, true]]) {
    const { ctx, page, errors, up } = await playOne(browser, base, vp, townEnvFor(0), Object.assign({}, STAND, { station: 'hearth_square', x: hx, y: hy, gx: hx, gy: hy, at: [hx, hy] }));
    try {
      if (!up || !(await wait(page, ([x, y]) => { const t = window.__world.stats(); return t.kind === 'town' && t.walk && t.walk.cell[0] === x && t.walk.cell[1] === y; }, HEARTH_STAND))) { fails.push('WC-12 [' + tag + '] the town did not mount with the hero on ' + HEARTH_STAND); continue; }
      await page.waitForTimeout(450);
      const v = await page.evaluate(([x, y, top]) => {
        const w = window.__world, s = w.stats(), c = document.querySelector('#panel-world canvas').getBoundingClientRect();
        return { p: w.screenOf(x, y), top: w.screenOf(x, top).y, px: s.z / s.dpr, tile: 32 * s.z / s.dpr, edge: c.bottom - s.inset.bottom, canvasTop: c.top };
      }, [hx, hy, HEARTH_TOP / 32 - 0.5]);
      const over = v.edge - v.p.y, topShown = v.top >= v.canvasTop - 1;
      if (over < v.tile - 2) fails.push('WC-12 [' + tag + '] the hero stands ' + Math.round(over) + ' px over the action bar, under a tile');
      const cut = CUTS.some((k) => Math.abs(v.canvasTop - v.top - k * v.px) <= 1);   // a clean cut of its top (sites.js `cuts`)
      if (!topShown && !cut && Math.abs(over - v.tile) > 2) fails.push('WC-12 [' + tag + '] the Hearth\'s top is ' + Math.round(v.canvasTop - v.top) + ' px off the World with the hero ' + Math.round(over) + ' px over the bar: the camera could look further up');
      if (banner && v.top + FLAME_PX * v.px < v.canvasTop - 1) fails.push('WC-12 [' + tag + '] the flame on the Hearth\'s banner is cut by ' + Math.round(v.canvasTop - v.top - FLAME_PX * v.px) + ' px at the World\'s top');
    } finally {
      if (errors.length) fails.push('WC-12 [' + tag + '] console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
  }
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    const tag = 'iron ' + w + 'x' + h;
    const { ctx, page, up } = await playOne(browser, base, { width: w, height: h }, townEnvFor(0), Object.assign({}, STAND, { station: 'hearth_square', x: hx, y: hy, gx: hx, gy: hy, at: [hx, hy] }), true);
    try {
      if (!up || !(await wait(page, () => window.__world.stats().kind === 'town' && document.querySelector('.hi-medal > .hi-name')))) { fails.push('WC-12 [' + tag + '] the town did not mount with the medallion'); continue; }
      await page.waitForTimeout(450);
      const v = await page.evaluate(() => ({ y: window.__world.heroAt().y, tile: 32 * window.__world.stats().z / window.__world.stats().dpr,
        top: Math.min(...['.hi-medal', '.hi-medal > .hi-name'].map((q) => document.querySelector(q).getBoundingClientRect().top)) }));
      if (v.y + v.tile / 2 > v.top + 1) fails.push('WC-12 [' + tag + '] the hero\'s feet are ' + Math.round(v.y + v.tile / 2 - v.top) + ' px under the medallion\'s name');
    } finally { await ctx.close(); }
  }
  return fails;
}

/* ── WC-14: THE WORLD STANDS STILL IN MENUS (see the header) ── every drawn frame's camera is read, never only where it ends: the old slide was
   an ease out and back. A hero home while its party hunts on: the hunt's plate is up in town, and the coach's tip in the left column with it. */
const partyOutEnv = (slot) => {
  const e = huntEnvFor(slot, 'A');
  for (const k of ['hunt_analyzer', 'hunt_track', 'hunt_events']) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null });
  e.hunt = Object.assign({}, e.hunt, { ended: true, session: { end_reason: 'left', preset: 0, ended_at: '2026-10-25T00:20:00Z', phase: 'ended' } });
  Object.assign(e.party, { id: '00000000-0000-4000-8000-0000000000aa', hunt: 'coppercap_warrens', max: 4, hold_seat: null, invited: [], leader_seat: e.party.self_seat });
  for (const m of e.party.members) m.hunting = m.seat !== e.party.self_seat;
  e.stamina = { ms: 20880000, max_ms: 43200000, at: new Date().toISOString(), hunting: false };
  e.hero_slots = [0, 1, 2];
  return e;
};
/* how far the World moved while `act` ran and `ms` after it, CSS px, over every frame drawn */
async function moved(page, act, ms = 700) {
  await page.evaluate(() => {
    const seen = window.__cam = { x: [], y: [], on: true };
    const read = () => { const p = window.__world && window.__world.screenOf(0, 0); if (p) { seen.x.push(p.x); seen.y.push(p.y); } if (seen.on) requestAnimationFrame(read); };
    read();
  });
  await act();
  await page.waitForTimeout(ms);
  return page.evaluate(() => { const c = window.__cam; c.on = false; const far = (v) => Math.round(Math.max(...v) - Math.min(...v)); return { x: far(c.x), y: far(c.y), n: c.x.length }; });
}
const windowUp = (page) => page.evaluate(() => Array.from(document.querySelectorAll('.hs-win[data-hs-win]:not(.is-leaving)')).map((e) => e.getAttribute('data-hs-win')).filter((id) => id !== 'chat').join());
async function stillInMenus(browser, base) {
  const fails = [], [hx, hy] = HEARTH_STAND;
  const at = (n, x, y) => Object.assign({}, STAND, { station: 'hearth_square', stand: n, x, y, gx: x, gy: y, at: [x, y] });
  const menus = async (page, tag) => {
    for (const [key, id] of [['b', 'inventory'], ['h', 'hunts'], ['c', 'character']]) for (const open of [true, false]) {
      const m = await moved(page, () => page.keyboard.press(key)), up = await windowUp(page);
      if (up !== (open ? id : '')) fails.push('HARNESS ' + tag + ' ' + key + ' left these windows open: ' + (up || 'none'));
      if (m.n < 5) fails.push('HARNESS ' + tag + ' drew ' + m.n + ' frames while a window moved');
      if (m.x || m.y) fails.push(tag + ' the World moved ' + m.x + ', ' + m.y + ' px as ' + id + (open ? ' opened' : ' closed') + ', the hero standing still');
    }
  };
  {
    const tag = 'WC-14 [1911x936]', stands = { 0: at(1, hx, hy), 1: at(2, hx + 4, hy), 2: at(3, hx - 28, hy + 8) };
    const { ctx, page, errors, up } = await playOne(browser, base, { width: 1911, height: 936 }, null, stands[0], true, { env: { 0: partyOutEnv(0), 1: partyOutEnv(1), 2: Object.assign(partyOutEnv(1), { name: 'Tam', party: null, hunt: null }) }, stands });
    try {
      if (!up || !(await wait(page, () => window.__world.stats().kind === 'town' && document.querySelectorAll('.char-tab[data-slot]').length > 2, null, 20000))) { fails.push('HARNESS ' + tag + ' the town did not mount with three heroes'); return fails; }
      await page.click('[data-hs-win="hunt-summary"] [data-hs-close]').catch(() => {});
      await page.waitForTimeout(800);
      if (!(await page.evaluate(() => { const c = document.querySelector('.is-hunt-topbar.is-coach-docked > .hs-pointer:not(.is-min)'); return !!c && c.offsetWidth > 0; }))) fails.push('HARNESS ' + tag + ' no tip stands in the left column');
      await menus(page, tag);
      const pick = (slot) => async () => { await page.click('.char-tab[data-slot="' + slot + '"]'); await wait(page, (sl) => { const t = document.querySelector('.char-tab[data-slot="' + sl + '"]'); return !!t && t.matches('.is-shown, [aria-current], [aria-pressed="true"], [aria-selected="true"]'); }, slot); };
      await page.keyboard.press('b');
      await page.waitForTimeout(500);
      for (const slot of [1, 0, 1]) {
        const m = await moved(page, pick(slot), 1500), cell = await page.evaluate(() => window.__world.stats().walk.cell);
        if (cell[0] !== stands[slot].x || !(await windowUp(page))) fails.push('HARNESS ' + tag + ' hero ' + slot + ' stands on ' + cell + ' with these windows: ' + (await windowUp(page)));
        if (m.x || m.y) fails.push(tag + ' the World moved ' + m.x + ', ' + m.y + ' px as a hero in plain sight was picked with Inventory open');
      }
      const away = await moved(page, pick(2), 5000), seen = await page.evaluate(() => window.__world.heroAt());
      if (!away.x) fails.push(tag + ' a hero picked out of sight was never framed');
      if (!(seen.x > 0 && seen.x < 1911 && seen.y > 60 && seen.y < 780)) fails.push(tag + ' a hero picked out of sight stands off the screen: ' + JSON.stringify(seen));
      await pick(0)();
      await page.waitForTimeout(1200);
      await pick(1)();
      await page.waitForTimeout(800);
      await page.keyboard.press('b');
      const walk = await moved(page, async () => { await page.keyboard.down('ArrowDown'); await page.waitForTimeout(700); await page.keyboard.up('ArrowDown'); }, 1500);
      if (!walk.x) fails.push(tag + ' the hero picked walked off and the camera never came to it');
      if (errors.length) fails.push(tag + ' console errors: ' + errors.slice(0, 3).join(' | '));
    } finally { await ctx.close(); }
  }
  {
    const tag = 'WC-14 [hunt 1366x768]';
    const { ctx, page, up } = await playOne(browser, base, { width: 1366, height: 768 }, huntEnvFor(0, 'A'), null, true);
    try {
      if (!up || !(await wait(page, () => window.__world.stats().kind === 'hunt' && document.querySelector('.ht-bar.is-iron > .ht-ground')))) { fails.push('HARNESS ' + tag + ' the hunt did not mount'); return fails; }
      await page.waitForTimeout(2500);
      await menus(page, tag);
    } finally { await ctx.close(); }
  }
  return fails;
}

/* ── WC-15: NO WINDOW MOVES THE TOWN (see the header) ── every window there is, opened, switched and closed, at the sizes and on the stands where a
   strip of the World's edge could pull the view: under the medallion, beside Chat's corner, at the Hearth. Every drawn frame is read. */
const STILL_AT = [[[2560, 1271, 0], [1911, 936, 1]], [[1911, 936, 0]], [[1366, 768, 0], [1366, 768, 2]]];   // width, height, which stand; a row is one page after another
const PLAIN_TOWN = () => townEnv();
async function townStandsStill(browser, base) {
  const fails = [], [hx, hy] = HEARTH_STAND;
  const at = (x, y, more) => Object.assign({}, STAND, { x, y, gx: x, gy: y, at: [x, y] }, more);
  const spots = [['the Hearth', at(hx, hy, { station: 'hearth_square' }), partyOutEnv(0)], ['the shore', at(SHORE[0], SHORE[1], { station: 'shore' }), PLAIN_TOWN()], ['the Westwood', at(WESTWOOD[0], WESTWOOD[1], { station: 'westwood' }), PLAIN_TOWN()]];
  await Promise.all(STILL_AT.map(async (row) => {
    for (const [width, height, spot] of row) {
      const [where, stand, env] = spots[spot];
      const tag = 'WC-15 [' + width + 'x' + height + ', ' + where + ']';
      const { ctx, page, errors, up } = await playOne(browser, base, { width, height }, env, stand, true);
      try {
        if (!up || !(await wait(page, () => window.__world.stats().kind === 'town' && window.__world.stats().walk && window.__wm(), null, 60000))) { fails.push('HARNESS ' + tag + ' the town did not mount'); continue; }
        await page.evaluate(() => { const wm = window.__wm(); for (const id of wm.openIds()) wm.close(id); });
        await page.waitForTimeout(1500);
        const seen = await page.evaluate(async () => {
          const wm = window.__wm(), out = [], opened = [], frame = () => new Promise((r) => requestAnimationFrame(r));
          const watch = async (what, act) => {
            const xs = [], ys = [], read = () => { const p = window.__world.screenOf(0, 0); xs.push(p.x); ys.push(p.y); }, end = performance.now() + 130;   // a slide shows from its first frames
            read(); act();
            while (performance.now() < end || xs.length < 6) { await frame(); read(); }
            const far = (v) => Math.round((Math.max(...v) - Math.min(...v)) * 10) / 10;
            out.push([what, far(xs), far(ys), xs.length]);
          };
          const ids = wm.rows().map((r) => r.id);
          for (const id of ids) {
            await watch(id + ' opened', () => wm.open(id));
            if (wm.isOpen(id)) opened.push(id);
            await watch(id + ' closed', () => { for (const x of wm.openIds()) wm.close(x); });
          }
          await watch('chat opened', () => wm.open('chat'));
          for (const id of ['inventory', 'character', 'hunts', 'shop', 'chat', 'inventory']) await watch('switching to ' + id, () => wm.open(id));
          await watch('everything closed', () => { for (const x of wm.openIds()) wm.close(x); });
          return { out, opened };
        });
        if (seen.opened.length < 20) fails.push('HARNESS ' + tag + ' only these windows opened: ' + seen.opened);
        for (const [what, x, y, n] of seen.out) {
          if (n < 5) fails.push('HARNESS ' + tag + ' drew ' + n + ' frames: ' + what);
          if (x || y) fails.push(tag + ' the town moved ' + x + ', ' + y + ' px: ' + what);
        }
        /* the step after: Chat stood open as the town came up, and the room it gave back is taken as the hero walks */
        if (where === 'the Westwood') {
          const walk = await moved(page, async () => { await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(300); await page.keyboard.up('ArrowRight'); }, 1200);
          if (!walk.x) fails.push(tag + ' the hero walked with Chat closed and the view still stood clear of it');
        }
        if (errors.length) fails.push(tag + ' console errors: ' + errors.slice(0, 3).join(' | '));
      } finally { await ctx.close().catch(() => {}); }
    }
  }));
  return fails;
}

/* ── WC-16: A HERO IN TRAINING (see the header) ── each server answer hid the training bar and its panel, and the next press of a window brought them
   back, Tasks stepping aside each time. Read every frame: a panel gone for one frame is the flicker. */
const TRAINING_PANELS = ['hunt-topbar', 'analyzer', 'tally'];   // tally: the Tasks list
const trainingEnv = (slot, skill = 'defense') => {
  const e = Object.assign(huntEnvFor(0, 'A'), { name: PARTY[slot][0], hero_slots: [0, 1, 2, 3] }), id = 'training_yard_' + skill;
  delete e.party;
  e.tally = { held: [{ place: 1, task: 'cellar_giant_rats', hunt: 'mill_cellar', monster: 'rat', kills: 4, target: 120, keep: false, done: false }], paid_today: 0, per_day: 3, held_max: 3, order: [], recent: [] };
  e.state.active_id = id;
  e.hunt = Object.assign({}, e.hunt, { hunt_id: id, hero: Object.assign({}, e.hunt.hero, { unit: 1 }), pose: { at_ms: e.hunt.pose.at_ms, units: [{ u: 1, side: 'hero', x: 1, y: 1 }] } });
  return e;
};
async function trainingStands(browser, base) {
  const fails = [], tag = 'WC-16 [1912x962]', [hx, hy] = HEARTH_STAND, at = (x) => Object.assign({}, STAND, { station: 'hearth_square', x, y: hy, gx: x, gy: hy, at: [x, hy] });
  const more = { env: { 0: trainingEnv(0), 1: trainingEnv(1), 2: trainingEnv(2), 3: trainingEnv(3) }, stands: { 0: at(hx), 1: at(hx + 1), 2: at(hx + 2), 3: at(hx + 3) } };
  const { ctx, page, errors, up, s } = await playOne(browser, base, { width: 1912, height: 962 }, null, more.stands[0], true, more);
  const answer = async (slot, env) => { const e = Object.assign(clone(env), { version: ++s.version }); await page.evaluate(([topic, v]) => window.__hub.send(topic, { t: 'state', frame: v.version, env: v }), ['hr:' + UID + ':' + slot, e]); };
  /* every frame while `act` runs and 500 ms on, an answer of the server each 120 ms: how far the town moved, and each panel's places (`gone` a frame without it) */
  const watched = async (act) => {
    await page.evaluate((ids) => {
      const c = window.__still = { x: [], y: [], at: Object.fromEntries(ids.map((id) => [id, []])), on: true };
      const read = () => {
        const p = window.__world && window.__world.screenOf(0, 0);
        if (p) { c.x.push(p.x); c.y.push(p.y); }
        for (const id of ids) { const e = document.querySelector('[data-hs-widget="' + id + '"]'), r = e && e.getBoundingClientRect(), v = r && r.width > 0 ? Math.round(r.left) + ',' + Math.round(r.top) : 'gone'; if (!c.at[id].includes(v)) c.at[id].push(v); }
        if (c.on) requestAnimationFrame(read);
      };
      read();
    }, TRAINING_PANELS);
    let on = true;
    const answers = (async () => { while (on) { await answer(0, s.env[0]); await page.waitForTimeout(120); } })();
    try { await act(); await page.waitForTimeout(500); } finally { on = false; await answers; }
    return page.evaluate(() => { const c = window.__still; c.on = false; const far = (v) => Math.round((Math.max(...v) - Math.min(...v)) * 10) / 10; return { x: far(c.x), y: far(c.y), n: c.x.length, at: c.at }; });
  };
  const still = (m, what, panels = 'still') => {   // `beside`: a window that opens may push a panel aside, or lie on Tasks
    if (m.n < 5) fails.push('HARNESS ' + tag + ' drew ' + m.n + ' frames: ' + what);
    if (m.x || m.y) fails.push(tag + ' the town moved ' + m.x + ', ' + m.y + ' px: ' + what);
    if (panels) for (const id of TRAINING_PANELS) if (panels === 'beside' ? id !== 'tally' && m.at[id].includes('gone') : m.at[id].length > 1) fails.push(tag + ' the ' + id + ' panel came and went or moved (' + m.at[id].slice(0, 4).join(' / ') + '): ' + what);
  };
  try {
    if (!up || !(await wait(page, () => window.__world.stats().kind === 'town' && window.__world.stats().walk && document.querySelectorAll('.char-tab[data-slot]').length > 3, null, 20000))) { fails.push('HARNESS ' + tag + ' the town did not mount with four heroes'); return fails; }
    await page.waitForTimeout(1500);
    await page.click('.hk-tasks-go');
    await page.waitForTimeout(400);
    for (const id of TRAINING_PANELS) if (!(await page.evaluate((q) => !!document.querySelector('[data-hs-widget="' + q + '"]'), id))) fails.push('HARNESS ' + tag + ' no ' + id + ' panel while the hero trains');
    still(await watched(() => page.waitForTimeout(600)), 'the server answered');
    for (const id of ['party', 'inventory', 'character']) {
      still(await watched(() => page.evaluate((w) => window.__wm().open(w), id)), id + ' opened', 'beside');
      still(await watched(() => page.evaluate((w) => window.__wm().close(w), id)), id + ' closed', 'beside');
    }
    await page.evaluate(() => window.__wm().open('chat'));
    await page.waitForTimeout(400);
    const head = await page.locator('[data-hs-win="chat"] .hk-head').first().boundingBox();
    if (!head) fails.push('HARNESS ' + tag + ' Chat is not open');
    else {
      const x = head.x + head.width * 0.8, y = head.y + head.height / 2;
      for (const [dx, dy] of [[0, 0], [40, -120], [0, 0]]) still(await watched(async () => { await page.mouse.move(x, y); await page.mouse.down(); if (dx || dy) await page.mouse.move(x + dx, y + dy, { steps: 8 }); await page.mouse.up(); }), dx ? 'Chat dragged' : 'Chat pressed');
    }
    const bar = await page.locator('[data-hs-widget="action-bar"]').first().boundingBox();
    still(await watched(async () => { for (let i = 1; i < 6; i++) { await page.mouse.move(bar.x + bar.width * i / 6, bar.y + bar.height * 0.6); await page.waitForTimeout(120); } await page.mouse.move(900, 300); }), 'abilities hovered');
    for (const env of [townEnvFor(0), trainingEnv(0, 'melee')]) still(await watched(async () => { s.env[0] = Object.assign(env, { hero_slots: [0, 1, 2, 3] }); }), 'the training ' + (env.hunt ? 'began' : 'ended'), '');
    still(await watched(() => page.waitForTimeout(400)), 'the server answered after a new training began');
    if (errors.length) fails.push(tag + ' console errors: ' + errors.slice(0, 3).join(' | '));
  } finally { await ctx.close().catch(() => {}); }
  return fails;
}

/* THE PAGES, AND THE RULES EACH READS. A mutant runs the pages of the rules its name tags (pagesOf), the plain run and the clean control
   all of them: every mutant ran every page, about 37 s each on CI, 17 of in-page-2's 28 minutes (run 42096671527), so the job's full
   sweep never finished and the next run swept in full again. */
const PAGES_OF = { 'WC-1': ['wide'], 'WC-2': ['wide'], 'WC-5': ['wide'], 'WC-5b': ['wide'], 'WC-3': ['desk'], 'WC-4': ['desk'], 'WC-6': ['desk', 'bar'],
  'WC-7': ['hunt'], 'WC-8': ['zoom'], 'WC-9': ['viewer'], 'WC-10': ['box'], 'WC-11': ['void'], 'WC-12': ['hearth'], 'WC-13': ['fight'], 'WC-14': ['menus'], 'WC-15': ['still'], 'WC-16': ['train'] };
const PAGES = ['wide', 'desk', 'bar', 'hunt', 'zoom', 'viewer', 'box', 'void', 'hearth', 'fight', 'menus', 'still', 'train'];
/** The pages a mutant's tagged rules read; null when a name tags none, or one no page reads (main refuses those as HARNESS). */
function pagesOf(name) {
  const tags = String(name).match(/\bWC-\d+b?\b/g) || [];
  if (!tags.length || tags.some((t) => !PAGES_OF[t])) return null;
  return new Set(tags.flatMap((t) => PAGES_OF[t]));
}

/* `pages`: the pages to run (null: all) */
/* WC-1 and WC-3 read the dock, several windows side by side: the player's switch Keep several windows open (src/data/the-path.js
   STACK_WINDOWS; off by default since Tyler 2026-12-20, one window at a time, which tests/shell-core.mjs W31 plays) */
const SEVERAL = Object.freeze({ stackWindows: { on: true, at: 1 } });
async function checks(overrides, pages = null) {
  const fails = [];
  const on = (p) => !pages || pages.has(p);
  const { server, port } = await serve(Object.assign({}, HOOKS, overrides || {}));
  const base = 'http://127.0.0.1:' + port;
  const browser = await leaseBrowser(chromium);
  try {
    if (on('wide')) { // WC-1, WC-2 on a wide screen (three windows dock side by side inside 60% of the World)
      const { ctx, page, errors, up } = await enter(browser, base, { width: 2560, height: 1200 }, SEVERAL);
      if (!up) fails.push('WC-1 the town did not mount');
      else {
        for (const k of ['e', 'r', 'g']) { await page.keyboard.press(k); await settle(page); }
        const r0 = await atRest(page);
        if (Object.keys(r0).sort().join() !== 'house,shop,skills-trade') fails.push('WC-1 three docked windows did not open: ' + JSON.stringify(r0));
        else {
          const c0 = await camera(page), h0 = await hero(page);
          /* WC-2: presses inside a window (its head, its body) move no window, no camera, no hero. */
          for (const sel of ['[data-hs-win="shop"] .hs-win-title', '[data-hs-win="house"] .hs-win-title', '[data-hs-win="shop"] .hs-win-title']) { await press(page, sel, 3); await page.waitForTimeout(120); }
          await settle(page);
          if (JSON.stringify(await rects(page)) !== JSON.stringify(r0)) fails.push('WC-1 presses inside windows moved the dock: ' + JSON.stringify(await rects(page)) + ' vs ' + JSON.stringify(r0));
          if ((await camera(page)) !== c0) fails.push('WC-2 three presses inside a window moved the camera from ' + c0 + ' to ' + (await camera(page)));
          if ((await hero(page)) !== h0) fails.push('WC-2 three presses inside a window moved the hero from ' + h0 + ' to ' + (await hero(page)));
          /* A focused control past an overflow box's edge makes the browser scroll that box; neither may scroll. */
          const scrolled = await page.evaluate(async () => {
            const stage = document.querySelector('#panel-world .world-stage'), pane = document.querySelector('#panel-world');
            /* a control past the stage's right edge (in the windows' layer) and one past the pane's, focused like a click would */
            const inStage = document.createElement('button');
            inStage.style.cssText = 'position:absolute;left:calc(100% + 300px);top:calc(100% + 200px);pointer-events:auto';
            document.querySelector('[data-hs-layer]').appendChild(inStage);
            const inPane = document.createElement('div');
            inPane.style.cssText = 'flex:none;margin-left:150%;margin-top:400px;width:40px;height:40px';
            inPane.innerHTML = '<button>x</button>';
            pane.appendChild(inPane);
            inStage.focus();
            await new Promise((ok) => requestAnimationFrame(ok));
            const a = [stage.scrollLeft, stage.scrollTop];
            inPane.firstChild.focus();
            await new Promise((ok) => requestAnimationFrame(ok));
            const out = a.concat([pane.scrollLeft, pane.scrollTop]);
            inStage.remove(); inPane.remove();
            return out;
          });
          if (scrolled.some((n) => n !== 0)) fails.push('WC-2 the World can be scrolled under a window (stage, pane): ' + scrolled.join(','));
          /* WC-1: the X closes on a real press and release; the others keep their rects. */
          await press(page, '[data-hs-win="shop"] [data-hs-close]');
          await settle(page);
          const r1 = await rects(page);
          if (r1['shop']) fails.push('WC-1 a press on the Shop’s X did not close it: ' + JSON.stringify(r1));
          if (r1['house'] !== r0['house'] || r1['skills-trade'] !== r0['skills-trade']) fails.push('WC-1 closing one window moved the others: ' + JSON.stringify(r1) + ' vs ' + JSON.stringify(r0));
          await page.keyboard.press('r'); await settle(page);
          const r2 = await atRest(page);
          if (r2['shop'] !== r0['shop']) fails.push('WC-1 a reopened window did not come back to its rect: ' + r2['shop'] + ' vs ' + r0['shop']);
          /* WC-5 (Tyler, v0.2.6): the centred Configure action modal floats over the World: with three
             windows docked, opening it and closing it close no window and leave the camera and hero alone. */
          const mc0 = await camera(page), mh0 = await hero(page);
          await press(page, '.hb-slot[data-slot="2"]');
          if (!(await wait(page, () => document.querySelector('[data-hs-win="configure-action"]:not(.is-leaving)'), null, 3000))) fails.push('WC-5 a bar slot did not open Configure action');
          else {
            await settle(page);
            const mr1 = await rects(page), mc1 = await camera(page), mh1 = await hero(page);
            /* WC-5b (Tyler 2026-10-27, "let the configure action panel be dragged"): its head drags it like any
               window; it lands where the hand put it, and a drag past the edge leaves it wholly on screen. */
            const box = () => page.evaluate(() => { const r = document.querySelector('[data-hs-win="configure-action"]').getBoundingClientRect();
              return { x: Math.round(r.left), y: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: innerWidth, h: innerHeight }; });
            const drag = async (dx, dy) => {
              const h = await page.locator('[data-hs-win="configure-action"] .hs-win-head').first().boundingBox();
              const x = h.x + 40, y = h.y + h.height / 2;
              await page.mouse.move(x, y); await page.mouse.down();
              for (let i = 1; i <= 6; i++) await page.mouse.move(x + dx * i / 6, y + dy * i / 6);
              await page.mouse.up(); await settle(page);
            };
            const at0 = await box();
            await drag(-120, -60);
            const at1 = await box();
            if (Math.abs(at1.x - (at0.x - 120)) > 2 || Math.abs(at1.y - (at0.y - 60)) > 2) fails.push('WC-5b a drag on the modal’s head did not move it with the hand: ' + JSON.stringify([at0, at1]));
            if (SHOTS) await page.screenshot({ path: join(SHOTS, 'configure-action-dragged.png') });
            /* to the screen's far corner (the hand stays on the page): the panel would hang off the World there */
            const hd = await page.locator('[data-hs-win="configure-action"] .hs-win-head').first().boundingBox();
            await drag(at1.w - 4 - (hd.x + 40), at1.h - 4 - (hd.y + hd.height / 2));
            const at2 = await box();
            if (at2.x < 0 || at2.y < 0 || at2.r > at2.w || at2.b > at2.h) fails.push('WC-5b a modal dragged past the edge left the screen: ' + JSON.stringify(at2));
            const xAt = await page.evaluate(() => { const x = document.querySelector('[data-hs-win="configure-action"] [data-hs-close]').getBoundingClientRect();
              const e = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2); return e && !e.closest('[data-hs-close]') ? e.outerHTML.slice(0, 120) : null; });
            if (xAt) fails.push('WC-5b the dragged modal’s X is covered by ' + xAt);
            const mr1b = await rects(page);
            for (const id of ['house', 'shop', 'skills-trade']) if (mr1b[id] !== r2[id]) fails.push('WC-5b dragging the modal moved ' + id);
            await press(page, '[data-hs-win="configure-action"] [data-hs-close]');
            await settle(page);
            const mr2 = await rects(page), mc2 = await camera(page), mh2 = await hero(page);
            if (mr2['configure-action']) fails.push('WC-5 the modal’s X did not close it');
            for (const id of ['house', 'shop', 'skills-trade']) {
              if (mr1[id] !== r2[id] || mr2[id] !== r2[id]) fails.push('WC-5 the modal closed or moved ' + id + ': ' + [r2[id], mr1[id], mr2[id]].join(' -> '));
            }
            if (mc1 !== mc0 || mc2 !== mc0) fails.push('WC-5 the modal moved the camera: ' + [mc0, mc1, mc2].join(' -> '));
            if (mh1 !== mh0 || mh2 !== mh0) fails.push('WC-5 the modal moved the hero: ' + [mh0, mh1, mh2].join(' -> '));
          }
        }
      }
      if (errors.length) fails.push('WC-1 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }

    if (on('desk')) { // WC-3 no snap; WC-4 right-click; WC-6 at 1440x900
      const { ctx, page, errors, up } = await enter(browser, base, { width: 1440, height: 900 }, SEVERAL);
      if (!up) fails.push('WC-3 the town did not mount');
      else {
        /* Chat stands open at its home from the start (lane/a-chat-opens, CW-12): shut it first, so the steps below open a window
           over a World with none and close the last one again. With Chat left open a docked window that takes the World took it
           before the first reading and never moved it again (the WC-3 mutant escaped on next run 44852122216). */
        if (await page.$('[data-hs-win="chat"] [data-hs-close="chat"]')) {
          await press(page, '[data-hs-win="chat"] [data-hs-close="chat"]');
          await page.waitForFunction(() => !document.querySelector('[data-hs-win]:not(.is-leaving)'), null, { timeout: 3000 }).catch(() => {});
          await settle(page);
        }
        if (await page.evaluate(() => !!document.querySelector('[data-hs-win]:not(.is-leaving)'))) fails.push('WC-3 a window is still open before the steps');
        /* The World as the player sees it: the canvas box, the map corner and the hero on screen. */
        const view = () => page.evaluate(() => {
          const c = document.querySelector('#panel-world canvas').getBoundingClientRect();
          const w = window.__world, h = w.stats().walk.cell, o = w.screenOf(0, 0), p = w.screenOf(h[0], h[1]);
          return [c.left, c.top, c.width, c.height, o.x, o.y, p.x, p.y].map(Math.round).join(',');
        });
        /* Every animation frame for 500 ms after a step: a frame that differs is a moved World. */
        const frames = () => page.evaluate(async () => {
          const out = new Set(), t0 = performance.now();
          while (performance.now() - t0 < 500) {
            await new Promise((ok) => requestAnimationFrame(ok));
            const c = document.querySelector('#panel-world canvas').getBoundingClientRect();
            const w = window.__world, h = w.stats().walk.cell, o = w.screenOf(0, 0), p = w.screenOf(h[0], h[1]);
            out.add([c.left, c.top, c.width, c.height, o.x, o.y, p.x, p.y].map(Math.round).join(','));
          }
          return Array.from(out);
        });
        const v0 = await view();
        const vb = await page.evaluate(() => [innerWidth, innerHeight]);
        const [cl, , cw, , , , hx] = v0.split(',').map(Number);
        if (cw < vb[0] - 40) fails.push('WC-3 the World canvas does not span the screen: ' + v0 + ' in ' + vb);
        /* centred, unless the map's west edge is on screen (NO VOID holds the camera on the map: at the town zoom's
           x1 the World is 44 tiles wide and the hero stands 11 in) */
        const [ox, tile] = await page.evaluate(() => { const s = window.__world.stats(); return [window.__world.screenOf(0, 0).x, 32 * s.z / s.dpr]; });
        const westShown = Math.abs((ox - tile / 2) - cl) <= 1;
        if (Math.abs(hx - (cl + cw / 2)) > 48 && !(westShown && hx < cl + cw / 2)) fails.push('WC-3 the hero is not centred across the World: x ' + hx + ' in ' + v0);
        const steps = [
          ['opening Gathering and crafting', async () => page.keyboard.press('g')],
          /* Friends (380 px) beside Gathering and crafting: both dock inside 60% of a 1440 World (the House's 480 would drop the first). */
          ['opening Friends', async () => page.keyboard.press('n')],
          ['focusing Gathering and crafting', async () => press(page, '[data-hs-win="skills-trade"] .hs-win-title')],
          ['dragging Friends', async () => {
            const b = await page.locator('[data-hs-win="friends"] .hs-win-title').boundingBox();
            await page.mouse.move(b.x + 10, b.y + b.height / 2); await page.mouse.down();
            await page.mouse.move(b.x - 200, b.y + 120, { steps: 6 }); await page.mouse.up();
          }],
          ['closing Friends', async () => press(page, '[data-hs-win="friends"] [data-hs-close]')],
          ['closing Gathering and crafting', async () => press(page, '[data-hs-win="skills-trade"] [data-hs-close]')],
        ];
        for (const [what, act] of steps) {
          let seen;
          try { seen = await Promise.all([frames(), act()]).then((r) => r[0]); } catch (e) { fails.push('WC-3 ' + what + ' could not be done: ' + String(e && e.message).split('\n')[0]); break; }
          await settle(page);
          const moved = seen.concat([await view()]).filter((x) => x !== v0);
          if (moved.length) { fails.push('WC-3 ' + what + ' moved the World: ' + v0 + ' -> ' + moved[0]); break; }
        }
        /* WC-4: right-click the peer with the real mouse, on the figure and on the far end of the long name
           over it (beyond the figure's own box), and on bare ground (no menu, and no browser menu either). */
        await page.evaluate(() => { window.__ctxPrevented = []; window.addEventListener('contextmenu', (e) => window.__ctxPrevented.push(e.defaultPrevented)); });
        /* The first-minute coach card hangs over this spot, and its own buttons take presses: at GitHub's font its Got it lay on the
           name's far end (v0.2.81 run 41332990107). Folded, the rule reads the World and only the World. */
        if (await page.$('.hs-launchers [data-hs-act="coach-min"]')) { await press(page, '.hs-launchers [data-hs-act="coach-min"]'); await settle(page); }
        const spots = [['figure', async () => page.evaluate(([x, y]) => window.__world.screenOf(x, y), PEER_AT)],
          ['name', async () => page.evaluate((n) => { const q = window.__world.stats().names.find((x) => x.name === n); return q ? { x: q.r - 3, y: (q.t + q.b) / 2 } : null; }, PEER)]];
        for (const [where, at] of spots) {
          const p = await at();
          if (!p) { fails.push('WC-4 no ' + where + ' drawn for ' + PEER); continue; }
          const over = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.tagName === 'CANVAS' ? null : (e ? e.tagName + '.' + e.className : 'nothing'); }, [p.x, p.y]);
          if (over) { fails.push('WC-4 CONTROL: ' + over + ' lies over ' + PEER + '’s ' + where); continue; }
          await page.mouse.click(p.x, p.y, { button: 'right' });
          await page.waitForTimeout(250);
          const menu = await page.evaluate(() => { const m = document.querySelector('.hw-menu.is-on'); return m ? m.querySelector('.hw-menu-title').textContent : null; });
          if (menu !== PEER) fails.push('WC-4 a right-click on ' + PEER + '’s ' + where + ' opened ' + JSON.stringify(menu));
          await page.keyboard.press('Escape');
          await page.waitForTimeout(150);
        }
        const prevented = await page.evaluate(() => window.__ctxPrevented);
        if (!prevented.length || prevented.some((x) => !x)) fails.push('WC-4 the browser’s own menu was not suppressed on the World: ' + JSON.stringify(prevented));
        await settingsTabs(page, '1440x900', fails, true);
      }
      if (errors.length) fails.push('WC-3 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    /* WC-6 at 1920x1080 (the bar had room left of the dock there, so it jumped across), and on a phone, where the
       sheet is full height and the bar clears it the same on every tab */
    for (const [vp, home] of on('bar') ? [[{ width: 1920, height: 1080 }, true], [{ width: 922, height: 423 }, false]] : []) {
      const tag = vp.width + 'x' + vp.height;
      const { ctx, page, errors, up } = await enter(browser, base, vp);
      if (!up) fails.push('WC-6 [' + tag + '] the town did not mount');
      else await settingsTabs(page, tag, fails, home);
      if (errors.length) fails.push('WC-6 [' + tag + '] console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    if (on('hunt')) fails.push(...(await huntCamera(browser, base)));     // WC-7
    if (on('zoom')) fails.push(...(await townZoom(browser, base)));       // WC-8
    if (on('viewer')) fails.push(...(await viewerZoom(browser, base)));   // WC-9
    if (on('box')) fails.push(...(await canvasBox(browser, base)));       // WC-10
    if (on('void')) fails.push(...(await huntVoid(browser, base)));       // WC-11
    if (on('hearth')) fails.push(...(await hearthFrame(browser, base)));  // WC-12
    if (on('fight')) fails.push(...(await fightInView(browser, base)));   // WC-13
    if (on('menus')) fails.push(...(await stillInMenus(browser, base)));  // WC-14
    if (on('still')) fails.push(...(await townStandsStill(browser, base)));  // WC-15
    if (on('train')) fails.push(...(await trainingStands(browser, base)));  // WC-16
  } catch (e) {
    /* a step that threw is HARNESS, never a rule (2026-10-22, tests/_mutant-verdict.mjs) */
    fails.push(harnessFail('a page step', e));
  } finally {
    await browser.close();
    server.close();
  }
  return fails;
}

/* WC-8 THE TOWN ZOOM (Tyler 2026-10-26: "a bit too zoomed in", then "I think 2x is fine"; src/world/town-zoom.js,
   src/data/world/view-zoom.js). At 1440x900 the town opens at x2 with its + / − on the stage (+ off at the end);
   at every zoom a press on a ground tile walks to THAT tile and a right-click on the peer names the peer; − draws
   x1 on the next frame with the hero on screen and puts { z: 1 } into the residue (one hr_put_client_state);
   the wheel steps back to x2. Reloaded with that residue the town opens at x1. A 2560 px window draws the town at
   x2 too (no longer the wide x3). On the phone (922x423) there is no control and the screen class's x2 stays.
   IN A HUNT + COMES ALL THE WAY BACK (owner 2026-12-22, the Mill Cellar): at 2560 px the hunt opens at its own x3; − draws x1 and +
   draws x3 again, with + off there (it stopped at x2, + off, and the hunt's own framing never came back).
   AN ULTRAWIDE (Tyler 2026-12-26, his 2560x911): the hunt opens at x2, as 1920x911 does; − draws x1, + the x2 again.
   UNDER ?ui=iron THE CONTROL HAS ONE SPOT (owner 2026-12-22, the + and − adrift in the World once the Analyzer folded): − then + on the
   players-online line, the − at the dock's left end, in town and in a hunt at 1366x768 and 1920x1080, and folding the Analyzer moves neither. */
const TAP_AT = { x2: [11, 12], x1: [13, 12] };   // the arrival yard, south of the stand (a new tile per zoom: the hero stands on the last)
async function townZoom(browser, base) {
  const fails = [];
  const zoomNow = (page) => page.evaluate(() => window.__world.stats().z);
  const shown = (page) => page.evaluate(() => { const b = document.querySelector('.world-zoom'); return !!b && !b.hidden && b.getBoundingClientRect().width > 0; });
  /* the client point over `tile` once the view stands still: a dozen readings in a row the same, with drawn frames between. The view takes one more step when the panels are
     measured after a zoom, a second late on a slow machine: two readings before it were the same, and the press landed six tiles off (run 53094682751) */
  const stands = async (page, tile) => { let q = null; for (let i = 0, same = 0, was = ''; i < 60 && same < 12; i++, was = JSON.stringify(q)) { await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok, 60))))); q = await page.evaluate(([x, y]) => window.__world.screenOf(x, y), tile); same = JSON.stringify(q) === was ? same + 1 : 0; } return q; };
  async function hits(page, tag) {
    const at = TAP_AT[tag];
    const p = await stands(page, at);   // a press lands once the view has stopped: a busy runner's landed on the tile that was there before the zoom
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(150);
    const mark = await page.evaluate(() => window.__world.stats().walk.mark);
    if (!mark || mark.x !== at[0] || mark.y !== at[1]) fails.push('WC-8 [' + tag + '] a press on tile ' + at + ' walked to ' + JSON.stringify(mark));
    /* the view follows the hero to that tile: the peer is pressed once it stands still, since a busy runner's press lands where the peer was */
    await page.waitForFunction(() => !window.__world.stats().walk.mark, null, { timeout: 8000 }).catch(() => {});
    const q = await stands(page, PEER_AT);
    await page.mouse.click(q.x, q.y, { button: 'right' });
    await page.waitForFunction(() => !!document.querySelector('.hw-menu.is-on'), null, { timeout: 3000 }).catch(() => {});
    const menu = await page.evaluate(() => { const m = document.querySelector('.hw-menu.is-on'); return m ? m.querySelector('.hw-menu-title').textContent : null; });
    if (menu !== PEER) fails.push('WC-8 [' + tag + '] a right-click on the peer opened ' + JSON.stringify(menu));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
  }
  {
    const { ctx, page, errors, up } = await enter(browser, base, { width: 1440, height: 900 });
    const puts = [];
    page.on('request', (r) => { if (r.url().includes('hr_put_client_states')) { try { puts.push(...Object.values(JSON.parse(r.postData() || '{}').p_puts || {})); } catch (e) { puts.push(null); } } });
    if (!up) fails.push('WC-8 the town did not mount');
    else {
      if ((await zoomNow(page)) !== 2) fails.push('WC-8 the desktop town opens at x' + (await zoomNow(page)) + ', want x2');
      if (!(await shown(page))) fails.push('WC-8 no zoom control on the desktop town');
      if (!(await page.evaluate(() => document.querySelector('.world-zoom [data-zoom="1"]').disabled))) fails.push('WC-8 + is on at the closest zoom');
      await hits(page, 'x2');
      await press(page, '.world-zoom [data-zoom="-1"]');
      await settle(page);
      if ((await zoomNow(page)) !== 1) fails.push('WC-8 − did not draw x1 (z ' + (await zoomNow(page)) + ')');
      const onScreen = await page.evaluate(() => { const c = document.querySelector('#panel-world canvas').getBoundingClientRect(), h = window.__world.stats().walk.cell, p = window.__world.screenOf(h[0], h[1]);
        return p.x > c.left && p.x < c.right && p.y > c.top && p.y < c.bottom; });
      if (!onScreen) fails.push('WC-8 the hero left the screen at x1');
      await hits(page, 'x1');
      await page.waitForTimeout(1900);   // the residue debounce (SESSION_CONFIG.residueDebounceMs)
      if (!puts.some((p) => p && p.townZoom && p.townZoom.z === 1)) fails.push('WC-8 the pick was not put into the residue: ' + JSON.stringify(puts));
      const c = await page.evaluate(() => { const r = document.querySelector('#panel-world canvas').getBoundingClientRect(); return [r.left + r.width / 3, r.top + r.height / 3]; });
      await page.mouse.move(c[0], c[1]);
      await page.mouse.wheel(0, -120);
      await settle(page);
      if ((await zoomNow(page)) !== 2) fails.push('WC-8 the wheel did not step back to x2 (z ' + (await zoomNow(page)) + ')');
    }
    if (errors.length) fails.push('WC-8 console errors: ' + errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
  for (const [vp, residue, want, tag] of [[{ width: 1440, height: 900 }, { townZoom: { z: 1, at: 1 } }, 1, 'reload'], [{ width: 2560, height: 1271 }, null, 2, '2560 wide']]) {
    const { ctx, page, errors, up } = await enter(browser, base, vp, residue || undefined);
    if (!up) fails.push('WC-8 the town did not mount (' + tag + ')');
    else if ((await zoomNow(page)) !== want) fails.push('WC-8 [' + tag + '] the town opens at x' + (await zoomNow(page)) + ', want x' + want);
    if (errors.length) fails.push('WC-8 console errors (' + tag + '): ' + errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
  for (const [height, own] of [[1271, 3], [911, 2]]) {
    const at = 'hunt 2560x' + height;
    const { ctx, page, errors, up } = await playOne(browser, base, { width: 2560, height }, cellarEnv(CELLAR.start));
    const hunt = up && await wait(page, () => { const t = window.__world.stats(); return t.kind === 'hunt' && t.scene === 'mill_cellar'; });
    if (!hunt) fails.push('WC-8 the Mill Cellar hunt did not mount: ' + at);
    else {
      await page.waitForTimeout(450);
      const plusOff = () => page.evaluate(() => document.querySelector('.world-zoom [data-zoom="1"]').disabled);
      const opens = await zoomNow(page);
      if (opens !== own) fails.push('WC-8 [' + at + '] the hunt opens at x' + opens + ', want its own x' + own);
      await press(page, '.world-zoom [data-zoom="-1"]');
      await settle(page);
      if ((await zoomNow(page)) !== 1) fails.push('WC-8 [' + at + '] − drew x' + (await zoomNow(page)) + ', want x1');
      await press(page, '.world-zoom [data-zoom="1"]');
      await settle(page);
      const back = await zoomNow(page);
      if (back !== opens) fails.push('WC-8 [' + at + '] + came back to x' + back + ', not to the x' + opens + ' the hunt opened at');
      if (!(await plusOff())) fails.push('WC-8 [' + at + '] + is still on at the hunt\'s own zoom');
    }
    if (errors.length) fails.push('WC-8 console errors (' + at + '): ' + errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
  const spot = (page) => page.evaluate(() => {
    const r = (q) => { const e = document.querySelector(q); if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) }; };
    return { minus: r('.world-zoom [data-zoom="-1"]'), plus: r('.world-zoom [data-zoom="1"]'), dock: r('.hi-dock'), online: r('.hs-online'), analyzer: r('[data-hs-widget="analyzer"]') };
  });
  for (const vp of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
    const tag = 'iron ' + vp.width + 'x' + vp.height;
    const { ctx, page, errors, up } = await playOne(browser, base, vp, cellarEnv(SEWER.start, 'millrace_sewer'), null, true);
    const hunt = up && await wait(page, () => { const t = window.__world.stats(); return t.kind === 'hunt' && document.querySelector('[data-hs-widget="analyzer"] .hs-wfold') && document.querySelector('.hi-dock'); });
    if (!hunt) fails.push('WC-8 [' + tag + '] the hunt did not mount under the switch');
    else {
      await page.waitForTimeout(450);
      const a = await spot(page);
      if (!a.minus || !a.plus || !a.dock || !a.online) fails.push('WC-8 [' + tag + '] a piece is missing: ' + JSON.stringify(a));
      else {
        if (Math.abs(a.minus.l - a.dock.l) > 1) fails.push('WC-8 [' + tag + '] − stands at x ' + a.minus.l + ', not at the dock\'s left end (' + a.dock.l + ')');
        if (!(a.minus.r <= a.plus.l)) fails.push('WC-8 [' + tag + '] + stands before −');
        if (!(a.plus.b <= a.dock.t && a.plus.b >= a.dock.t - 12)) fails.push('WC-8 [' + tag + '] the control is not on the line just over the dock: ' + JSON.stringify(a));
        if (!(a.online.t < a.plus.b && a.plus.t < a.online.b && a.plus.r < a.online.l)) fails.push('WC-8 [' + tag + '] the control and the online count do not share one line: ' + JSON.stringify(a));
        /* ...and the Analyzer over it ends above that line (hud-room.js dockFloor; at 1366 it lay 6 px over the control) */
        if (a.analyzer && a.analyzer.l < a.online.r && a.minus.l < a.analyzer.r && a.analyzer.b > a.minus.t) fails.push('WC-8 [' + tag + '] the Analyzer reaches y ' + a.analyzer.b + ', over the zoom line at ' + a.minus.t);
        /* ...however much it says: the light Analyzer (2026-12-22) is short enough to clear the line by itself, so a long one is planted */
        await page.evaluate(() => { const x = document.createElement('p'); x.id = 'wc8-long'; x.style.cssText = 'flex: none; height: 1200px;'; document.querySelector('[data-hs-widget="analyzer"] .ha-analyzer .hh-panel-body').append(x); window.dispatchEvent(new Event('resize')); });
        await page.waitForTimeout(500);
        const long = await spot(page);
        if (!long.analyzer || long.analyzer.b <= a.analyzer.b) fails.push('WC-8 [' + tag + '] CONTROL: the planted Analyzer is no longer: ' + JSON.stringify([a.analyzer, long.analyzer]));
        else if (long.analyzer.b > long.minus.t) fails.push('WC-8 [' + tag + '] a long Analyzer reaches y ' + long.analyzer.b + ', over the zoom line at ' + long.minus.t);
        await page.evaluate(() => { document.getElementById('wc8-long').remove(); window.dispatchEvent(new Event('resize')); });
        await page.waitForTimeout(300);
        await press(page, '[data-hs-widget="analyzer"] .hs-wfold');
        await page.waitForTimeout(500);
        const b = await spot(page);
        if (JSON.stringify(b.minus) !== JSON.stringify(a.minus) || JSON.stringify(b.plus) !== JSON.stringify(a.plus)) fails.push('WC-8 [' + tag + '] folding the Analyzer moved the control: ' + JSON.stringify(a.minus) + ' -> ' + JSON.stringify(b.minus));
      }
    }
    if (errors.length) fails.push('WC-8 console errors (' + tag + '): ' + errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
  {
    const { ctx, page, errors, up } = await enter(browser, base, { width: 922, height: 423 }, { townZoom: { z: 1, at: 1 } });
    if (!up) fails.push('WC-8 the town did not mount (phone)');
    else {
      if ((await zoomNow(page)) !== 2) fails.push('WC-8 the phone town draws x' + (await zoomNow(page)) + ', want the screen class\'s x2');
      if (await shown(page)) fails.push('WC-8 the phone shows a zoom control');
    }
    if (errors.length) fails.push('WC-8 console errors (phone): ' + errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
  return fails;
}

/* WC-10: one page per device pixel ratio, resized through the four sizes (the re-measure is a live one, as a dragged window's is). */
async function canvasBox(browser, base) {
  const fails = [];
  for (const deviceScaleFactor of [1, 1.25, 1.5, 2]) {
    const { ctx, page, errors, up } = await enter(browser, base, { width: 1440, height: 900 }, undefined, undefined, { deviceScaleFactor });
    if (!up) fails.push('WC-10 the town did not mount at DPR ' + deviceScaleFactor);
    else for (const [width, height] of [[1440, 900], [1366, 768], [1280, 800], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await settle(page);
      const m = await page.evaluate(async () => {
        const stage = document.querySelector('#panel-world .world-stage'), c = stage.querySelector('canvas');
        const rs = () => { const r = stage.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].join(); };
        const before = rs();
        let calls = 0;
        const ro = new ResizeObserver(() => { calls++; });
        ro.observe(stage); ro.observe(c);
        for (let i = 0; i < 12; i++) await new Promise((ok) => requestAnimationFrame(ok));
        ro.disconnect();
        const r = stage.getBoundingClientRect(), q = c.getBoundingClientRect(), d = window.devicePixelRatio;
        /* the stage's inner box, and the device px the browser paints it on: its edges, each snapped */
        const x = r.left + stage.clientLeft, y = r.top + stage.clientTop;
        return { bitmap: [c.width, c.height], want: [Math.round((x + stage.clientWidth) * d) - Math.round(x * d), Math.round((y + stage.clientHeight) * d) - Math.round(y * d)],
          box: [q.width, q.height], inner: [stage.clientWidth, stage.clientHeight], z: window.__world.stats().z, moved: rs() !== before, calls };
      });
      const tag = 'WC-10 ' + width + 'x' + height + ' at DPR ' + deviceScaleFactor;
      if (m.bitmap.join() !== m.want.join()) fails.push(tag + ': the canvas is ' + m.bitmap.join('x') + ' device px in a box of ' + m.want.join('x') + ': the browser resamples the art');
      if (m.box.join() !== m.inner.join()) fails.push(tag + ': the canvas shows at ' + m.box.join('x') + ' CSS px in a stage of ' + m.inner.join('x'));
      if (!Number.isInteger(m.z)) fails.push(tag + ': the zoom is x' + m.z + ', not a whole number');
      if (m.moved || m.calls > 1) fails.push(tag + ': a resize loop (the stage moved: ' + m.moved + ', ' + m.calls + ' observer calls in 12 still frames)');
    }
    if (errors.length) fails.push('WC-10 console errors at DPR ' + deviceScaleFactor + ': ' + errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
  return fails;
}

/* WC-9: two heroes on one account, played from the characters screen; a hero tab shows the other. */
async function viewerZoom(browser, base) {
  const fails = [];
  const zoomNow = (page) => page.evaluate(() => window.__world.stats().z);
  const ofHero = async (page, slot) => {
    await page.evaluate(() => { window.__world = null; });
    await page.click('.char-tab[data-slot="' + slot + '"]');
    await wait(page, (k) => document.querySelector('#panel-world[data-slot="' + k + '"]') && window.__world && window.__world.stats().frames > 0 && document.querySelector('.hs-launchers'), slot);
    await settle(page);
    return zoomNow(page);
  };
  const bothOpen = (page) => wait(page, () => document.querySelector('.char-tab[data-slot="0"]') && document.querySelector('.char-tab[data-slot="1"]'));
  for (const [tag, held, want] of [
    /* the state of report #75: Apollo's old bare pick from before this rule, his friends with none */
    ['an old bare pick on one hero', { 0: {}, 1: { townZoom: 1 } }, 2],
    /* each way round, so it is the stamp that decides and not who is on screen */
    ['the other hero holds an older pick', { 0: { townZoom: { z: 2, at: 200 } }, 1: { townZoom: { z: 1, at: 100 } } }, 2],
    ['the hero on screen holds the older pick', { 0: { townZoom: { z: 2, at: 100 } }, 1: { townZoom: { z: 1, at: 200 } } }, 1],
  ]) {
    const { ctx, page, errors, up } = await enter(browser, base, { width: 1440, height: 900 }, null, held);
    if (!up || !(await bothOpen(page))) fails.push('WC-9 [' + tag + '] two heroes did not open');
    else {
      await settle(page);
      const a = await ofHero(page, 1), b = await ofHero(page, 0);
      if (a !== want || b !== want) fails.push('WC-9 [' + tag + '] the heroes draw x' + a + ' and x' + b + ', want both at x' + want);
    }
    if (errors.length) fails.push('WC-9 console errors (' + tag + '): ' + errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
  const held = { 0: {}, 1: {} };
  const { ctx, page, errors, up } = await enter(browser, base, { width: 1440, height: 900 }, null, held);
  if (!up || !(await bothOpen(page))) fails.push('WC-9 two heroes did not open');
  else {
    await press(page, '.world-zoom [data-zoom="-1"]');
    await settle(page);
    if ((await zoomNow(page)) !== 1) fails.push('WC-9 − did not draw x1');
    const other = await ofHero(page, 1);
    if (other !== 1) fails.push('WC-9 a pick on one hero left the other at x' + other);
    await page.waitForTimeout(1900);   // the residue debounce (SESSION_CONFIG.residueDebounceMs)
    if (!(held[0].townZoom && held[0].townZoom.z === 1 && held[1].townZoom && held[1].townZoom.z === 1)) fails.push('WC-9 the pick did not reach both heroes on the server: ' + JSON.stringify(held));
    await page.reload({ waitUntil: 'load', timeout: 30000 });
    await wait(page, () => window.__world && window.__world.stats().frames > 0 && document.querySelector('.hs-launchers'));
    await bothOpen(page);
    await settle(page);
    const after = [await ofHero(page, 0), await ofHero(page, 1)];
    if (after[0] !== 1 || after[1] !== 1) fails.push('WC-9 a reload lost the pick: the heroes draw ' + after.join(', '));
    await press(page, '.world-zoom [data-zoom="1"]');
    await settle(page);
    const back = await ofHero(page, 0);
    if (back !== 2) fails.push('WC-9 a second pick on the other hero left this one at x' + back);
  }
  if (errors.length) fails.push('WC-9 console errors: ' + errors.slice(0, 3).join(' | '));
  await ctx.close();
  return fails;
}

const SHOTS = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;

const MUTANTS = [
  /* (WC-11's "the hunt coach card yields its column to Chat at home" left: since 2026-11-21 that is the rule, D-1 1.3 rule 5, the game never moves Chat; art review #8) */
  ['a modal never drags (WC-5b)', 'src/shell/window-drag.js', '  if (!head || e.button !== 0 || phoneMq.matches) return;', '  if (!head || e.button !== 0 || phoneMq.matches || wm.row(id).modal) return;'],
  ['a dragged modal keeps its centring transform (WC-5b)', 'src/styles/shell.css', '.hs-win.is-modal.is-moved { transform: none; }', '.hs-win.is-modal.is-moved { }'],
  ['a modal is clamped by a 48 px head, not its height (WC-5b)', 'src/shell/window-drag.js', "  const h = win.classList.contains('is-modal') ? r.height : undefined;", '  const h = undefined;'],
  ['the dock follows the focus order (WC-1)', 'src/shell/window-manager.js', "else Object.assign(e, { docked: true, right: slot.has(id) ? slot.get(id) : DOCK_EDGE,",
    "else Object.assign(e, { docked: true, right: DOCK_EDGE + open.slice(i + 1).filter((d) => !floating.has(d)).reduce((s, d) => s + width(d) + DOCK_GAP, 0),"],
  ['a docked window that grows runs over the bar (WC-6)', 'src/shell/shell.js', '    capDock();\n', ''],
  ['a click that wanders a pixel drags the window off the dock (WC-1)', 'src/shell/window-drag.js', 'const DRAG_SLOP_PX = 5;', 'const DRAG_SLOP_PX = 0;'],
  ['the stage can scroll (WC-2)', 'src/styles/world.css', 'overflow: clip;   /* never scrollable', 'overflow: hidden;   /* never scrollable'],
  ['the pane can scroll (WC-2)', 'src/styles/world.css', '  overflow: clip;\n}', '  overflow: hidden;\n}'],
  ['a docked window takes the World again (WC-3)', 'src/shell/shell.js', '    const inset = insetNow();', '    const inset = Object.assign(insetNow(), { right: wm.openIds().length ? 420 : 0 });'],
  ['the canvas shrinks beside the windows (WC-3)', 'src/shell/shell.js', '  function onWm() { noteCoachWindows(ctx);', '  function onWm() { doc.querySelector(\'#panel-world canvas\').style.width = wm.openIds().length ? \'60%\' : \'\'; noteCoachWindows(ctx);'],
  ['a modal evicts the oldest docked window (WC-5b)', 'src/shell/window-manager.js', '    if (!isModal(id)) while (sheets().length >= MAX_OPEN) drop(sheets()[0]);', '    while (open.length >= MAX_OPEN) drop(open[0]);'],
  ['a name is not a target (WC-4)', 'src/world/render/canvas-backend.js', '      const hits = named.concat(', '      const hits = [].concat('],
  ['the bitmap takes the stage\'s border box again: 2 px over, art columns lost (WC-10)', 'src/world/render/canvas-backend.js', '    const r = canvas.getBoundingClientRect();\n    W = Math.max(1, Math.round((r.left + r.width) * dpr) - Math.round(r.left * dpr));\n    H = Math.max(1, Math.round((r.top + r.height) * dpr) - Math.round(r.top * dpr));', '    const r = host.getBoundingClientRect();\n    W = Math.max(1, Math.round(r.width * dpr));\n    H = Math.max(1, Math.round(r.height * dpr));'],
  ['the bitmap takes the stage\'s rounded client box: a row off at a fractional DPR (WC-10)', 'src/world/render/canvas-backend.js', '    const r = canvas.getBoundingClientRect();\n    W = Math.max(1, Math.round((r.left + r.width) * dpr) - Math.round(r.left * dpr));\n    H = Math.max(1, Math.round((r.top + r.height) * dpr) - Math.round(r.top * dpr));', '    W = Math.max(1, Math.round(host.clientWidth * dpr));\n    H = Math.max(1, Math.round(host.clientHeight * dpr));'],
  /* ("the hunt camera holds the hero only a tile in" left 2026-12-06: the hunt hero is the middle of the uncovered World, so the margin binds only to a keep-only cover) */
  ['the hunt camera unbounded again: the hero centred, half the screen past the map (WC-11, 2026-12-09)', 'src/world/core/camera.js', '    const s = Math.min(art[1] - u, Math.max(al, hold(t - u / 2))) - a;', '    return hold(t - u / 2) - a; const s = 0;'],
  ['past the map is flat void again: the black band (WC-11, N10)', 'src/world/render/canvas-backend.js', '    edgeFill(g, view);\n', ''],
  ['past the map darkens to solid void a tile out: the black band (WC-11)', 'src/data/world/hunt-light.js', 'export const EDGE_VEIL = row({ tiles: 5, rag: 10, run: 4, cap: 16 });', 'export const EDGE_VEIL = row({ tiles: 0.25, rag: 10, run: 4, cap: 16 });'],
  ['the edge past the map starts over at a straight seam: a tree cut in half (WC-11, 2026-12-26)', 'src/world/render/canvas-backend.js', 'g.scale(mx ? -1 : 1, my ? -1 : 1);', 'g.scale(1, 1); g.translate(mx ? -T : 0, my ? -T : 0);'],
  ['a second Cellar beside the first: its floor mirrored past its black rock (WC-11, 2026-12-26)', 'src/world/render/canvas-backend.js', 'const veil = rock ? ROCK_VEIL : open;', 'const veil = open;'],
  ['a new hero stands under the medallion (WC-12, ?ui=iron)', 'src/shell/hud-room.js', "{ left: Math.round(left), right: 0, top: 0, bottom } })", "{ left: Math.round(left), right: 0, top: 0, bottom: 0 } })"],
  ['the town frames no showpiece: a new hero never sees the Hearth\'s top (WC-12)', 'src/world/core/camera.js', 'show = a && a.w > 0 ? showAt(map, a, vh - inset.top - inset.bottom) : null;', 'show = null;'],
  ['a pane mounted mid-hunt never hears the HUD inset (WC-7)', 'src/shell/shell.js', 'insetListeners.add(fn); fn(insetNow());', 'insetListeners.add(fn);'],
  ['the town never takes the viewer\'s zoom (WC-8)', 'src/world/world-boot.js', '    backend.setZoom(zoom.zoomOf(sc.kind), zoom.own());\n    zoom.show(sc.kind);', '    backend.setZoom(null);\n    zoom.show(sc.kind);'],
  ['the town zoom is never put into the residue (WC-8)', 'src/world/town-zoom.js', "for (const cs of all) if (typeof cs.setResidue === 'function') cs.setResidue('townZoom', pick);", ''],
  ['a pick stays on the hero it was made on (WC-9, report #75)', 'src/world/town-zoom.js', "for (const cs of all) if (typeof cs.setResidue === 'function') cs.setResidue('townZoom', pick);", "if (character) character.setResidue('townZoom', pick);"],
  ['a hero reads only its own pick (WC-9, report #75)', 'src/world/town-zoom.js', 'const p = newestPick(heroes());', 'const p = newestPick(character ? [character] : []);'],
  ['the oldest pick wins (WC-9)', 'src/world/town-zoom.js', 'if (p && (!best || p.at > best.at)) best = p;', 'if (p && (!best || p.at < best.at)) best = p;'],
  ['an old bare pick still zooms one hero out (WC-9, report #75)', 'src/session/residue.js', 'return isObj(v) && TOWN_ZOOM.steps.includes(v.z)', 'if (TOWN_ZOOM.steps.includes(v)) return { z: v, at: 0 };\n  return isObj(v) && TOWN_ZOOM.steps.includes(v.z)'],
  ['a hunt holds the town\'s x2 pick: + never comes back to the hunt\'s own x3 at 2560 (WC-8, 2026-12-22)', 'src/world/town-zoom.js', 'return p !== null && p < TOWN_ZOOM.desktop ? p : null;', 'return p;'],
  ['under the switch the control still stands by the panel at the World\'s right edge (WC-8, 2026-12-22)', 'src/world/town-zoom.js', "const r = uiIron(doc) ? '' : (right + 10) + 'px';", "const r = (right + 10) + 'px';"],
  ['under the switch the Analyzer lies over the zoom line again (WC-8, 2026-12-22)', 'src/shell/hud-room.js', 'barsAtHome().concat(holdFolds(rel), dockFloor(rel))', 'barsAtHome().concat(holdFolds(rel))'],
  ['under the switch the control floats in the World again (WC-8, 2026-12-22)', 'src/styles/iron-hud.css', ':root[data-ui="iron"] #panel-world .world-zoom { position: fixed;', ':root[data-ui="iron"] #panel-world .world-zoom-x { position: fixed;'],
  ['the phone takes the desktop\'s pick (WC-8)', 'src/world/town-zoom.js', "const current = () => (phone() ? null : picked() ?? ((over === 'hunt' && o.wide && o.wide()) || TOWN_ZOOM.desktop));", 'const current = () => (picked() ?? TOWN_ZOOM.desktop);'],
  ['the hunt camera follows the party leader, not the viewed hero (WC-7)','src/hunt-view/scene-read.js', 'const viewed = h?.hero.unit ??', 'const viewed = p?.leader ??'],
  ['a tip moves the World as a window folds it (WC-14, 2026-12-24)', 'src/shell/shell.js', 'const card = bar && phoneMq.matches ? shown(', 'const card = bar ? shown('],
  ['a low screen\'s folded hunt plate moves the World (WC-14)', 'src/shell/hud-room.js', 'return whole.get(el) || h;', 'return h;'],
  ['a hero picked in a menu snaps the town to its own frame (WC-14)', 'src/world/world-boot.js', 'leftView = opts.held || null;', 'leftView = null;'],
  ['a hero picked out of sight stays there (WC-14)', 'src/world/core/camera.js', '- m ? { x: held.x, y: held.y } : null;', '- m || true ? { x: held.x, y: held.y } : null;'],
  ['a phone\'s hunt camera leaves the fight under its panels (WC-13)', 'src/world/render/canvas-backend.js', 'foes: hunt && phoneMq() ? state.foes : null,', 'foes: null,'],
  ['a desktop\'s hunt camera drops the hero for a far pull (WC-13)', 'src/world/render/canvas-backend.js', 'foes: hunt && phoneMq() ? state.foes : null,', 'foes: hunt ? state.foes : null,'],
  ['a phone\'s hero leaves the screen for its fight (WC-13)', 'src/world/core/camera.js', '  return w0 > h1 ? h1 : h0;', '  return w0 > h1 ? w0 : w1;'],
  ['the town takes a window\'s room while the hero stands still (WC-15)', 'src/world/render/canvas-backend.js', 'if (framed === inset || !(hunt || fresh || was !== stood)) return;', 'if (framed === inset) return;'],
  ['the town never takes a new room, the hero walking or not (WC-15)', 'src/world/render/canvas-backend.js', '(hunt || fresh || was !== stood)', '(hunt || fresh)'],
  ['each server answer paints a training hero\'s panels away, as if a hunt were coming (WC-16)', 'src/world/world-boot.js', "    if (running) turn.aim(hunts.ready() ? sceneNow().kind : activityOf(view()) ? 'hunt' : 'town');", "    if (running && activityOf(view())) { panel.toggleAttribute('data-coming', true); queueMicrotask(() => panel.removeAttribute('data-coming')); }"],
  ['the scene hands the camera no monsters (WC-13)', 'src/world/world-boot.js', 'fight: f.fight, foes: f.foes.map(', 'fight: f.fight, foes: [].map('],
];

/* Two layers keep the World still as a window docks: the shell counts no window in the room it hands over, and a town whose hero stands takes no new room
   (canvas-backend.js, WC-15). Either alone holds it, so the planted fault takes both. */
const COMPANION = {
  'a docked window takes the World again (WC-3)': ['src/world/render/canvas-backend.js', 'if (framed === inset || !(hunt || fresh || was !== stood)) return;', 'if (framed === inset) return;'],
};

async function main() {
  if (!process.argv.includes('--mutate')) {
    /* --page NAME: that page's rules alone (a lane reading its own) */
    const one = process.argv.includes('--page') ? new Set([process.argv[process.argv.indexOf('--page') + 1]]) : null;
    const fails = await checks(null, one);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'window-camera: ' + fails.length + ' rule(s) RED'
      : 'window-camera: the X closes; the dock never moves under the pointer; clicks in windows leave the World and the hero alone; windows float over the World; right-click on a player works; the hunt camera is on the viewed hero');
    process.exit(fails.length ? 1 : 0);
  }
  /* A gated push proves only the mutants its diff touches (tools/lib/mutant-scope.mjs); the nightly proves them all. */
  const MINE = scopedMutants('tests/window-camera.mjs', MUTANTS, { companion: Object.fromEntries(Object.entries(COMPANION).map(([k, v]) => [k, [v[0]]])) });
  if (!MINE.length) process.exit(0);
  /* a name that tags no rule, or a page no rule reads, is a harness slip: never a quiet full run, never a page left unproved */
  const untagged = MINE.filter(([name]) => !pagesOf(name)).map(([name]) => name);
  if (untagged.length) { console.log('  ✗ HARNESS: no page for ' + untagged.join('; ') + ' (tag each with its WC rule, PAGES_OF)'); process.exit(2); }
  const unread = PAGES.filter((p) => !Object.values(PAGES_OF).some((ps) => ps.includes(p)));
  if (unread.length) { console.log('  ✗ HARNESS: no rule reads ' + unread.join()); process.exit(2); }
  const clean = await cleanControl(() => checks(null), { samePlain: true });
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  const counts = { caught: 0, harness: 0, escaped: 0 };
  /* --only TEXT: just the mutants whose name holds it (a lane re-proving its own) */
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
  for (const [name, file, from, to] of MINE.filter((m) => !only || m[0].includes(only))) {
    const over = {}, lost = [];
    for (const [f, a, b] of [[file, from, to]].concat(COMPANION[name] ? [COMPANION[name]] : [])) {
      const text = over[f] || await readFile(join(ROOT, f), 'utf8');
      if (text.includes(a)) over[f] = text.replace(a, b); else lost.push(f);
    }
    if (lost.length) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + lost.join()); counts.harness++; continue; }
    console.log(report(name, await judge(() => checks(over, pagesOf(name))), counts));
  }
  console.log(exitOf(counts) ? 'window-camera --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)' : 'window-camera --mutate: ' + counts.caught + '/' + counts.caught + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}

main();
