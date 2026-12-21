#!/usr/bin/env node
// mutant-rule-functions: checks
// mutant-runner-functions: main shardPlan
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-screen.mjs — THE HUNT SCREEN'S PANEL RULES, IN A REAL CHROMIUM.
//
//   node tests/hunt-screen.mjs                the rules
//   node tests/hunt-screen.mjs --mutate       every planted defect must turn a rule RED
//   node tests/hunt-screen.mjs --mutate --shard=K/N   the Kth of N shards, balanced by measured seconds (CI splits them)
//   node tests/hunt-screen.mjs --mutate --only <words>   only the mutants whose name holds <words>
//   node tests/hunt-screen.mjs --shard-plan   no browser: smoke.yml's shards partition MUTANTS within budget
//     (on a push, tools/mutant-gate.mjs narrows a shard to the mutants its diff touches —
//      tools/lib/mutant-scope.mjs; the nightly runs every mutant)
//   node tests/hunt-screen.mjs --shots <dir>  also write the visual-gate screenshots
//                                             (1440x900 and 922x423)
//
// mutant-anchors: src/render/images.js src/world/atlas.js src/session/character-session.js src/session/hunt-leave.js src/session/hunt-poll.js src/shell/windows/hunts.js src/shell/widgets/hunt-topbar.js src/render/paint.js src/shell/shell.js src/shell/shell-hud.js src/shell/widgets/ src/shell/windows/ src/data/condition-metrics.js src/shell/hud.js
//
// play.html with supabase-js and the REST paths stubbed (tests/_client-harness.mjs);
// the character's envelope is tests/fixtures/hunt-envelope.json.
//
// THE PURE HALF RUNS IN NODE (lane/c-rules-in-node 2026-11-20, architecture audit item 8): tests/hunt-screen-pure.mjs proves the
// logic half of HS-4, HS-5, HS-7, HS-8, HS-11, HS-19, HS-20, HS-24, HS-25 and HS-27 on this same fixture, through the readers the
// widgets call, and holds the 23 mutants planted in modules with no DOM (action-facts, action-table, bar-draft, hunt-sections,
// summary-model, hunt-go, hunt-list, combat-text, the residue put), each caught there by the rule id that caught it here. Every
// rule below still runs in the page (what is shown, where, and what a press sends); this guard's mutants are the ones that need it.
//   HS-1  a hunting character mounts the four hunt panels, zero console errors
//   HS-2  PATCH IN PLACE: a new envelope changes the numbers on the SAME nodes
//         (party rows, analyzer stats, bar slots), and an idle display tick
//         writes nothing to the DOM
//   HS-3  INTENT-ONLY EDITS: a stance press sends exactly one hr_action_set_options
//         with that option, turns the plaque's controls off at once, and the
//         pressed stance stays the server's until the re-read envelope says
//         otherwise; a refusal keeps the server's value and says why
//   HS-4  THE ANALYZER RENDERS ONLY SERVER DATA: its numbers are the section's;
//         an envelope without the section shows none; a free character sees
//         the basic rows, none of the premium ones and one quiet line; premium
//         sees every row (Tyler 2026-10-19)
//   HS-5  BADGE DEFAULTS: Settings shows the bleed count on bosses and off on
//         regular monsters; every other float type on for both
//   HS-6  the combat log (Chat, Combat tab) shows each server event once, even
//         when the next envelope restates the same events
//   HS-7  CONFIGURE ACTION: a bar slot opens it, centred, on that slot and its
//         tab; its metric picker is the registry (src/data/condition-metrics.js);
//         Save sends ONE intent with the whole bar; the slot's tooltip keeps the
//         server's setup until the re-read envelope; a refusal shows on its condition
//   HS-8  IN TOWN: the bar shows (no hunt vitals, a "+" on empty slots); an empty
//         slot is set to Salted Trout (the Food run sorted cheapest per point, its
//         numbers the server's) IF My HP % below 60 - ONE intent; after a reload it comes back
//         (the tier picker it once checked left with the tiers, 12-targets 8.4 item 4: the Risk is HS-14's)
//   HS-9  the Hunts window follows the server's hunt: once the hero is hunting
//         it says so, never a stale "On the way to ..." (Tyler 10-19)
//   HS-10 a hunt that is over keeps only the way back to its summary: no Leave
//         hunt, no Hunt details; a running hunt shows Leave hunt
//   HS-34 THE FOOD AND DRINK SOCKETS (Tyler 2026-12-20): the bar's first food and first drink sit in their sockets with a 1 and a 2 by the order
//         the engine tries them, and are not drawn twice on the grid; the swap sends ONE intent that puts the drink rows first, the rest of the
//         bar unmoved; own food the bar doesn't name offers "Eat my N X", one intent that puts it first ahead of every consume row
//   HS-11 A SLOT THAT NEVER FIRES: an earlier slot with the same action under
//         weaker conditions marks it "!" with the reason; emptying it clears that
//   HS-12 THE BAR PANEL holds target, stance, chase, distance and the gold to keep (nothing
//         else): the first four in view and pressable on the bar before anything opens (Tyler
//         10-25), the gold folded out from the bar's sliders (shut until pressed, then on top
//         above the bar); each is ONE intent, shows the server value (the gold field keeps it
//         while in flight and after a refusal), survives a reload; no Hunt settings window
//   HS-29 THE FIRST TARGET (lane/c-target-kind): the fold offers None and the ground's own monsters at the server's pick;
//         a change is ONE hr_hunt_target_kind_set (slot, ground, kind), the select off and on the server's pick until the
//         re-read says otherwise; a refusal keeps it and says why; None sends no kind; a reload brings it back; on a phone
//         (922x423, 667x375) the fight sheet starts at its head, holds it and the gold to keep, and scrolls to its Effects door
//   HS-13 no two hunt panels overlap at 1440x900 or on a narrower desktop, nor with a window docked
//   HS-28 THE FIGHT STAYS CLEAR AT 1024x768 (designer 2026-11-11): a lone hero with a kill task; below the fold width
//         (tokens.css --hud-fold-below) the analyzer, the Tally and the Party panel start folded and no widget crosses
//         the centre two thirds of the World between the hunt bar and the action bar; Hunt details opens the folded
//         analyzer; at 1440x900 all three start open
//   HS-14 THE LEADER CHOOSES THE RISK (Tyler 2026-10-20; re-aimed from the retired tier picker, 12-targets 8.4 item 4): a party
//         member's Risk picks on a ground's page (company-pane.js) are off, its line says the leader sets the Risk, and a press
//         sends nothing; the leader's picks are on, and its press is ONE hr_hunt_risk_set naming the stance
//   HS-15 LEAVE HUNT: the press answers at once ("Leaving…" beside the button, which is off, sent
//         once); a number shows within about a second (from the leave's own answer, the settle after
//         it still out): "Leaving in Ns" to the SERVER's leave_at on the server's clock (3 h ahead of
//         the device here), ticking, in gold label text >= 12 px; a reload keeps it; never 0 or below;
//         a hair after leave_at the hunt ends on screen (only Summary left)
//   HS-16 a leave past its leave_at reads "Leaving now…"; one still open a while later says it is
//         still being processed, the button stays off, and the close is still asked
//   HS-17 AN IMAGE LOADS ONCE: five repaints, the bar leaving for an envelope and
//         back, and a loot line leaving and back fetch no image (the cache is
//         off here, so only a kept node passes); an atlas asked for thrice is one image
//         (Coordinator QA 2026-10-20: 216 repeated image requests in a hunt)
//   HS-18 THE VITALS HUB: HP, mana, level, XP and stamina from the envelope, replaced by
//         the next one; a melee hero with no mana pool still shows its mana gauge; regen
//         reads per second with one decimal (the server's per-minute mana over 60) while
//         hunting, and nothing once the hunt is over or in town (no server rate there)
//   HS-19 DRAG: onto an empty slot it moves; onto an action a menu (Swap with X / Insert
//         here, shift the rest / Escape or a press away cancels); one intent per choice;
//         nothing moves before the server's re-read says so; the status line always comes
//         back: cleared on the answer, the reason on a refusal, a plain line on the timeout
//   HS-20 every struck or waiting slot says why (glyph + the tooltip's first line), one slot a reason
//   HS-26 A DOCKED WINDOW NEVER COVERS THE ANALYZER (r11), at 1920x1080, 1440x900 and 922x423:
//         with the Shop docked, then Work (760, over the dock), then the Character window, the analyzer's box
//         crosses no docked window; where the row has room right of the fight (1920 with the 480 Shop) it
//         moves beside the dock instead of hiding; hidden, it is back the moment the windows close; docking never moves the camera on a desktop. The chat
//         is no docked window (Tyler 10-22: home bottom-left): on a desktop it opens in the World's
//         left half, low, and never over the action bar
//   HS-22 THE PHONE BAR (922x423; the height also at 844x390 and 667x375), in a hunt and in town: at most 100 px tall, the alerts dock
//         above its top, and the fight settings are a slide-out sheet (shut until the bar's
//         button opens it, then on top of everything, shut again on Escape)
//   HS-23 THE HEAL WARNING: a heal slot whose HP % is fewer HP than the hunt's biggest blow (the same for
//         every party size since 2026-11-08: a lone hero walks the King's hall too) says so in Configure action's sticky foot beside Save ("The Rat King has a Max Hit of 75.
//         At 30% you have 66 HP, so one hit can kill you before you eat."), in view at 922x423 whenever Save is;
//         it hides at a safe threshold, and a lone hero is warned like a party
//   HS-21 THE COOLDOWN EMBER: the hero's played cast cools that ability's slot for its
//         catalogue cooldown; the ember rises and the seconds fall as it runs out
//   HS-24 THE PICKER'S PERSONAL BESTS (designer 2026-10-21, master-detail 2026-10-22): each
//         ground's list line shows the server's best Level XP an hour ("Best 12,400 Level XP/h")
//         or "New"; its page a line per mode ("Best alone: 12,400 Level XP per hour · balance
//         3,100 gp per hour") or ONE "No best here yet", >= 12 px, and the next envelope REPLACES
//         them (never merged)
//   The desktop bar's 64 px icons, its fight controls and ring (Tyler 10-25) and the stamina "+" are tests/phone-touch.mjs
//   PH-8 and PH-9: this suite's mutant shards are full (--shard-plan books each within 18 min).
//   HS-27 THE BAR IS CONFIGURABLE IN TOWN (Tyler 10-25): every control the server sends a value for (out of a hunt
//         hr_hunt_settings_view projects the engine's pick, 2027-01-25-town-defaults.sql) is on and shows THAT value;
//         one it leaves unset is off (no client copy of the rule); a press sends ONE absolute value and the re-read
//         envelope's value replaces it
//   HS-25 THE HUNT SUMMARY shows the server's balance per hour to every character, and raw
//         XP per hour only when the server sent it (premium), its row named for the party and solo bonus it leaves out,
//         in the analyzer's own words
//   HS-30 A TRAINING SESSION'S HUNT BAR says what is happening (lane/a-training-display): "Training Melee at the Training Yard",
//         the time left (the server's start plus its longest run), the hour's fee and Stop training; the hero's tab says the same
//   HS-32 (UI audit 2026-11-18) Summary pressed in a hunt shows the hunt on now (its ground, In progress, the analyzer's kills; no Hunt again),
//         the earlier hunt listed under it; the analyzer's list ends on a whole row at rest (1440x900, 1366x640)
//   HS-33 (Tyler 2026-12-06) ONE HERO LINE A PANEL: the analyzer leads with the server's XP and profit an hour, large, above its tabs;
//         its Session sections and the party's DPS and HPS start folded, a press is kept in the residue (hudFolds) and holds over a
//         reload; a seat's health bar leads its row; no text on either panel under 12 px; under XP/h a line says it counts toward the
//         hero's own next Level, so a lower Level reads less XP/h and still levels sooner (Tyler 12-20)
//   HS-31 ITS ANALYZER shows the trained skill's level, its XP an hour, the fee and the gold paid (the server's training section and
//         skill_levels), and none of the hunt's rows (it read "Monsters killed 0, Level XP 0, Gold 0")
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-3, step "Hunt screen panels (play.html)"):
//  THE HUNT SCREEN'S PANELS (2026-10-17, week plan steps 10-14): the party
//  board, analyzer, bottom bar, settings editor, combat log and Settings on
//  the fixture envelope. Built once and patched in place; edits are intents
//  with the controls off until the server confirms; the analyzer shows only
//  the server's section and only for premium; the bleed badge defaults;
//  each log line once. --mutate plants ten defects; HS-7 is the bar slot editor.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards, step "Hunt screen shard plan — every mutant in exactly one shard, every shard in budget"):
//  HUNT-SCREEN SHARD PLAN (2026-10-22, run 39765799475: shard 1/3 CANCELLED at
//  46 min). No browser: the --shard=K/N lines in this file are 1..N of one N,
//  the time-balanced plan for N puts every hunt-screen mutant in exactly one
//  shard, and no shard is booked over 18 min (tests/hunt-screen.mutant-times
//  .json). Four planted defects (a dropped shard, an off-by-one plan, a mutant
//  planned twice, a shard over budget) must each be caught in the same run.
// ════════════════════════════════════════════════════════════════════════
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { ROOT, UID, serve, SDK_STUB, openFar } from './_client-harness.mjs';
import { pathToFileURL } from 'node:url';
import { scopeMutants, gateScope, planShards, checkShards } from '../tools/lib/mutant-scope.mjs';
import { judge, report, exitOf, cleanControl, guardLines } from './_mutant-verdict.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { withServerLevel } from './_server-level.mjs';
import { bootAnswer } from './_boot-answer.mjs';
/* Level totals on the shipped curve (src/core/xp.js), never typed: the curve is data (lane/b-level-curve). */
const { charXpForLevel, skillXpForLevel } = await import(pathToFileURL(join(ROOT, 'src/core/xp.js')).href);
/* The Risk picker's words, never typed: HS-14 reads them from the text table (src/data/text/hunts.js). */
const { HUNTS_TEXT } = await import(pathToFileURL(join(ROOT, 'src/data/text/hunts.js')).href);
/* HS-27's gold note names the server's cap on the reserve (QA pass 8): the number from the data, never typed */
const { GOLD_FLOOR } = await import(pathToFileURL(join(ROOT, 'src/data/hunt-sessions.js')).href);
/* HS-23's numbers from the data, never typed: the fixture hero's 220 HP, the Sewer's biggest blow (pull-cycle.js biggestBlowOn, the warning's
   own read, the same for every party size since 2026-11-08), and a warned threshold in whole HP under it (a multiple of 5%: 11 HP a step). */
const PULL_CYCLE = await import(pathToFileURL(join(ROOT, 'src/core/hunt/pull-cycle.js')).href);
const HS23_HP = 220, HS23_STEP = (HS23_HP * 5) / 100;
const SEWER_BLOW = PULL_CYCLE.biggestBlowOn('millrace_sewer');
const HS23_PCT = 5 * Math.floor((SEWER_BLOW.hit - 1) / HS23_STEP), HS23_AT = (HS23_HP * HS23_PCT) / 100;
const HS23_HARNESS = !(HS23_PCT >= 5 && HS23_HP / 2 >= SEWER_BLOW.hit)
  ? 'HS-23 HARNESS: the Sewer\'s biggest blow (' + SEWER_BLOW.hit + ') leaves no warned threshold at ' + HS23_HP + ' HP' : null;
const xpInto = (L, share) => charXpForLevel(L) + Math.ceil(share * (charXpForLevel(L + 1) - charXpForLevel(L)));

const FIXTURE = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/hunt-envelope.json'), 'utf8'));
/* The scene and its log play huntPlaybackDelayMs behind the server (src/session/config.js): the fixture's
   window is stated that far in the past, so its events are due the moment it lands. */
FIXTURE.hunt_server_now_ms += (await import(pathToFileURL(join(ROOT, 'src/session/config.js')).href)).SESSION_CONFIG.huntPlaybackDelayMs;
const clone = (o) => JSON.parse(JSON.stringify(o));
/* LOAD-PROOF (2026-10-21, P1: HS-7/HS-8/HS-12/HS-15/HS-21 went red on loaded boxes, a different one each run).
   A rule waits for the STATE it checks, never for wall time: LOAD_MS is only how long a state may take to
   arrive on a slow box, never a rule. A rule ABOUT time (the leave countdown, the cooldown ember, the bar's
   answer wait) runs on the page's pinned clock (page.clock): virtual time moves only when the test moves it,
   and only while no request is out (drive), so a loaded box changes how long the run takes, not what it sees. */
const LOAD_MS = 15000;
/* A (re)load waits for DOMContentLoaded: every module script of the boot has run (module scripts are deferred), so
   the app is up and what follows waits for its STATE. Never the `load` event, which also waits for every image, the
   favicon and the font sheet, none of which a rule reads at that moment (HS-8: page.reload timed out at 30 s on a
   loaded box waiting for it, 2026-10-22). A page on the pinned clock keeps `load`: drive() moves time only while
   no request is out, and the images are requests. */
const BOOTED = 'domcontentloaded';
const wait = (page, fn, arg, ms = LOAD_MS) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Node-side: until `fn()` holds (a call reached the stub, a reply went out), or false after LOAD_MS. */
async function until(fn, ms = LOAD_MS) {
  for (const end = Date.now() + ms; !fn();) { if (Date.now() > end) return false; await sleep(20); }
  return true;
}
/* Which envelope the page has read: every server answer the client parses (src/session/server.js res.json())
   is noted, so a test can wait until the page HAS the envelope it pushed instead of guessing a delay. */
const SEEN_SCRIPT = `(() => { const j = Response.prototype.json;
  Response.prototype.json = async function () { const v = await j.call(this);
    if (v && Number.isInteger(v.version)) window.__hsSeen = Math.max(window.__hsSeen || 0, v.version); return v; }; })();`;
/* THE STUB SERVER'S CLOCK IS THE PAGE'S (nightly 45179414574: HS-15's clean control read "Leaving in 7s" where 6 was due).
   The stub stamps an answer with its own clock when it builds it, and the page measures the server's clock when it
   parses it (server.js res.json()). Before pauseClock the page's clock runs, so a loaded runner's transit during boot
   (about a second) went into the page's server-clock offset, and the timeline moves that offset only a tenth of the way
   per later answer (timeline.js T3): the paused part of the rule inherited the boot's lag. This page script restates
   an answer's server clock as the page's own clock + `skew` at the moment it is parsed: a server with no transit,
   which is what the paused part already is (virtual time never moves while a request is out). A paused page's
   clock is clockOf.now, so a stamp made after the pause passes unchanged. */
const serverClockAtReceipt = (skew) => `(() => { const j = Response.prototype.json;
  Response.prototype.json = async function () { const v = await j.call(this);
    if (v && typeof v === 'object' && Number.isSafeInteger(v.hunt_server_now_ms)) {
      const t = Date.now() + ${Number(skew)}; v.hunt_server_now_ms = t; if (typeof v.now === 'string') v.now = new Date(t).toISOString(); }
    return v; }; })();`;

/* ── the pinned clock ── */
const CLOCKS = new WeakMap();   // page -> { paused, now }
/** Stop the page's clock (page.clock must be installed): from here virtual time moves only through drive(). */
async function pauseClock(page) {
  const c = CLOCKS.get(page);
  for (let margin = 500; ; margin *= 2) {
    const t = (await page.evaluate(() => Date.now())) + margin;
    try { await page.clock.pauseAt(t); c.now = t; c.paused = true; return c; } catch (e) { if (margin > 60000) throw e; }
  }
}
async function resumeClock(page) { const c = CLOCKS.get(page); await page.clock.resume(); c.paused = false; }
/**
 * Move the paused clock in `step` ms steps, ONLY while no request is out (a held stub reply does not
 * count): a slow box makes the network slow, never the page's time. Stops when `pred` (a page function)
 * holds, or after `maxMs` of virtual time. `onStep` runs before each step. -> { ok, used }
 * A request out for `stuckMs` of real time is a stuck harness: it throws, naming it.
 */
async function drive(page, { maxMs, pred = null, arg, step = 50, onStep = null, stuckMs = LOAD_MS }) {
  const c = CLOCKS.get(page);
  let used = 0;
  let outSince = 0;
  for (;;) {
    if (pred && await page.evaluate(pred, arg)) return { ok: true, used };
    if (onStep) await onStep();
    if (used >= maxMs) return { ok: !pred, used };
    if (c.out.size > c.held.size) {
      /* A request out longer than stuckMs is a stuck harness, said out loud, never an endless wait. */
      if (!outSince) outSince = Date.now();
      else if (Date.now() - outSince > stuckMs) throw new Error('drive: ' + (c.out.size - c.held.size) + ' request(s) out for ' + stuckMs + ' ms: ' + [...c.out].filter((q) => !c.held.has(q)).map((q) => q.url().slice(-80)).join(', '));
      await sleep(10); continue;
    }
    outSince = 0;
    await page.clock.runFor(step);
    c.now += step;
    used += step;
  }
}

/* A reload cancels the old document's requests, and Playwright reports NEITHER requestfinished NOR requestfailed
   for one its route was still answering (measured 2026-10-22: a held hr-accrue released just before the reload
   stayed "out" for good, and drive() threw at 15 s on CI). When the main frame commits a new document, every
   request the old one had out is forgotten: the new page is not waiting on it. */
function forgetOldDocument(c) {
  for (const q of [...c.out]) if (q.resourceType() !== 'document') { c.out.delete(q); c.held.delete(q); }
}

/* HS-0 (node, no page): drive() still throws on a request that is really never answered, naming it, and a
   reload forgets the old document's requests but keeps the new document's own. */
async function driveSelfCheck() {
  const fails = [];
  const req = (url, type) => ({ url: () => url, resourceType: () => type });
  const page = { clock: { runFor: async () => {} }, evaluate: async () => false };
  const stuck = req('https://nezapsylztqbbwuwembx.supabase.co/functions/v1/hr-accrue?forceFunctionRegion=us-west-2', 'fetch');
  CLOCKS.set(page, { paused: true, now: 0, out: new Set([stuck]), held: new Set() });
  const got = await Promise.race([drive(page, { maxMs: 1000, stuckMs: 200 }).then(() => 'returned', (e) => String(e.message)), sleep(3000).then(() => 'still waiting after 3 s')]);
  if (!/^drive: 1 request\(s\) out for 200 ms: .*hr-accrue/.test(got)) fails.push('HS-0 an unanswered request did not stop drive() by name: ' + got);
  const doc = req('http://127.0.0.1/play.html', 'document');
  const c = { out: new Set([stuck, doc]), held: new Set([stuck]) };
  forgetOldDocument(c);
  if (c.out.size !== 1 || !c.out.has(doc) || c.held.size !== 0) fails.push('HS-0 a reload did not forget the old document\'s requests (kept ' + c.out.size + ', held ' + c.held.size + ')');
  return fails;
}

/** A scripted server: `env` is what hr_load and hr-accrue answer (version bumped each call). */
function scripted() {
  const s = { env: clone(FIXTURE), version: 1, calls: [], optionsReply: { ok: true }, optionsDelayMs: 300, kindReply: { ok: true }, waiting: {} };
  /* answer every held reply of a kind, and stop holding that kind */
  s.release = (kind) => {
    if (kind === 'accrue') s.holdAccrue = false; else if (kind === 'firsts') s.holdKind = false; else s.holdOptions = false;
    for (const go of (s.waiting[kind] || []).splice(0)) go();
  };
  s.sent = (name) => s.calls.filter((c) => c.name === name);
  /* `clock`: a server clock of the test's own (ms); each answer then states it as `now` and hunt_server_now_ms. */
  /* The server states the Level itself (hr_state_of's `level` block): the stub states it for the XP a case set (./_server-level.mjs). */
  s.next = () => withServerLevel(Object.assign(clone(s.env), { version: ++s.version },
    s.clock ? { now: new Date(s.clock()).toISOString(), hunt_server_now_ms: s.clock() } : {}));
  return s;
}

/** A reply the test holds back (a slow settle, an unanswered save) until s.release(kind): it is out, and drive() moves the clock past it. */
function hold(page, r, s, kind) {
  const c = CLOCKS.get(page);
  const req = r.request();
  if (c) c.held.add(req);
  return new Promise((ok) => { (s.waiting[kind] = s.waiting[kind] || []).push(() => { if (c) c.held.delete(req); ok(); }); });
}

async function stub(page, s) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const url = r.request().url();
    const body = JSON.parse(r.request().postData() || '{}');
    const name = url.split('?')[0].split('/').pop();
    s.calls.push({ name, body });
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(JSON.parse(r.request().postData() || '{}'), (slot) => ((body) => s.next())({ p_slot: slot })));
    if (name === 'hr_load') return json(s.next());
    if (name === 'hr-accrue') {
      if (s.holdAccrue) await hold(page, r, s, 'accrue');
      s.accrueLive = (s.accrueLive || 0) + 1;   // answering now (not held)
      try {
        if (s.accrueDelayMs) await sleep(s.accrueDelayMs);
        if (s.onAccrue) s.onAccrue();
        return await json(Object.assign({ accrued: true }, s.next()));
      } finally { s.accrueLive--; }
    }
    if (name === 'hr_action_set_options') {
      if (s.holdOptions) await hold(page, r, s, 'options'); else await sleep(s.optionsDelayMs);
      /* the server saves what it confirms at the moment it answers (never before the gesture) */
      if (s.onOptions && s.optionsReply.ok) s.onOptions(body.p_opts);
      return json(s.optionsReply);
    }
    /* The First target per ground (hr_hunt_target_kind_set, HS-29): held or answered like a settings save; the server saves it as it answers. */
    if (name === 'hr_hunt_target_kind_set') {
      if (s.holdKind) await hold(page, r, s, 'firsts'); else await sleep(s.optionsDelayMs);
      if (s.kindReply.ok) s.env.hunt_target_kind = { picks: Object.assign({}, (s.env.hunt_target_kind || {}).picks, { [body.p_hunt]: body.p_kind }) };
      if (s.kindReply.ok && body.p_kind === null) delete s.env.hunt_target_kind.picks[body.p_hunt];
      return json(s.kindReply.ok ? Object.assign({ hunt: body.p_hunt, kind: body.p_kind }, s.kindReply) : s.kindReply);
    }
    if (name === 'hr_hunt_leave' && s.onLeave) { await sleep(400); const out = s.onLeave(); await json(out); s.leaveAnswered = true; return undefined; }
    /* `keepResidue`: the server keeps what hr_put_client_states sends and hands it back in every envelope (as hr_state_of does). */
    /* `residueLate`: the server has not stored the put yet when the next re-read is built (s.lateResidue holds it until the test lands it). */
    const patch = name === 'hr_put_client_states' ? Object.assign({}, ...Object.values(body.p_puts || {})) : null;
    if (patch && s.keepResidue && s.residueLate) s.lateResidue = Object.assign({}, s.lateResidue, patch);
    else if (patch && s.keepResidue) s.env.client_state = Object.assign({}, s.env.client_state, patch);
    return json({ ok: true });
  });
}

async function signInAndPlay(page, base, town, heroes = 2) {
  if (base) await page.goto(base + '/play.html', { waitUntil: 'load' });
  /* A reload keeps the signed-in session: the sign-in form, the character list or the World, whichever comes. */
  await wait(page, () => document.querySelector('form[data-auth="sign-in"], [data-app="play"][data-slot="0"], .hb-bar'));
  if (await page.$('form[data-auth="sign-in"]')) {
    await page.fill('input[name=email]', 'qa@example.test');
    await page.fill('input[name=password]', 'not-a-real-password');
    await page.click('.auth-submit');
  }
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"], .hb-bar'));
  if (await page.$('[data-app="play"][data-slot="0"]')) await page.click('[data-app="play"][data-slot="0"]');
  if (town) return wait(page, () => document.querySelector('.hb-bar') && document.querySelectorAll('.hb-slot[data-item]').length === 20);
  /* Mounted = the party lists its heroes (both, unless a rule made the hero alone) and the analyzer (where the size class shows it) has its numbers. */
  return wait(page, (n) => document.querySelectorAll('.hp-m').length === n && (!document.querySelector('.ha-analyzer')
    || document.querySelector('.ha-stats dd[data-stat="kills"]').textContent !== ''), heroes);
}

/**
 * A new full envelope for the shown character, the way the live game gets one: a pushed frame
 * (2026-12-25-frame-push-revive.sql) that carries the WHOLE character at the next version, applied
 * like a load (envelope.js E2). Resolves when it has been applied.
 */
async function pushEnvelope(page, s) {
  const env = s.next();
  /* The hub delivers synchronously, so the page holds the envelope when this returns; noted like a parsed answer. */
  await page.evaluate(([uid, e]) => { window.__hub.send('hr:' + uid + ':0', { t: 'state', frame: e.version, env: e });
    window.__hsSeen = Math.max(window.__hsSeen || 0, e.version); }, [UID, env]);
  const c = CLOCKS.get(page);
  if (c && c.paused) { await drive(page, { maxMs: 2000, pred: (v) => (window.__hsSeen || 0) >= v, arg: env.version }); return; }
  await wait(page, (v) => (window.__hsSeen || 0) >= v, env.version);
  await page.evaluate(() => new Promise((ok) => setTimeout(() => setTimeout(ok, 0), 0)));
}

const FLOAT_IDS = ['dealt', 'taken', 'heal', 'xp', 'miss', 'supply', 'loot', 'ability', 'bleed_badge'];
/* Every secondary HUD row open (residue hudFolds, src/shell/hud-folds.js): the rules that read the analyzer's Session rows open them
   as a player would, since they start folded under the hero line (HS-33). */
const OPEN_FOLDS = Object.freeze({ 'an.totals': true, 'an.rates': true, 'an.supplies': true, 'an.loot': true, 'pp.stats': true });

const NODES = `({ row: document.querySelector('.hp-m[data-key="0"]'), kills: document.querySelector('[data-sec="totals"] dd[data-stat="kills"]'),
  slot: document.querySelector('.hb-socket[data-slot="3"]'), hp: document.querySelector('.hb-read-v[data-v="hp"]') })`;

/* A mutant needs ONE red rule: its run stops at the first (stopAtFirst), so the state waits a planted defect
   leaves hanging (LOAD_MS each) cost one wait, not twenty. The clean control and the plain run see every rule. */
const STOP = Symbol('first red');
/* `rules`: a mutant runs only the blocks that read its rules (rulesOf); the plain run and the clean control read every block. */
async function checks(overrides, shots, { stopAtFirst = false, rules = null } = {}) {
  const fails = [];
  if (stopAtFirst) fails.push = function (...a) { Array.prototype.push.apply(this, a); throw STOP; };
  const run = (...ids) => !rules || ids.some((r) => rules.includes(r));
  for (const f of await driveSelfCheck()) fails.push(f);
  const { server, port } = await serve(overrides);
  const base = 'http://127.0.0.1:' + port;
  const browser = await leaseBrowser(chromium);
  const open = async (o = {}) => {
    const ctx = await browser.newContext({ viewport: o.viewport || { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.addInitScript(SEEN_SCRIPT);
    if (o.init) await page.addInitScript(o.init);
    if (o.clock) {
      /* the page's clock, installed running (boot as usual); a timing rule pauses it and drives it */
      await page.clock.install();
      const c = { paused: false, now: 0, out: new Set(), held: new Set() };
      CLOCKS.set(page, c);
      page.on('request', (q) => c.out.add(q));
      page.on('requestfinished', (q) => c.out.delete(q));
      page.on('requestfailed', (q) => c.out.delete(q));
      page.on('framenavigated', (fr) => { if (fr === page.mainFrame()) forgetOldDocument(c); });
    }
    const s = scripted();
    if (o.prep) o.prep(s, page);
    /* In town: no hunt sections and no combat activity (the World's own "in a hunt" reads both). */
    if (o.town) {
      for (const k of ['hunt', 'party', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'hunt_server_now_ms']) delete s.env[k];
      s.env.state = Object.assign({}, s.env.state, { active_kind: null, active_id: null });
    }
    await stub(page, s);
    const up = await signInAndPlay(page, base, !!o.town, o.heroes);
    return { ctx, page, errors, s, up };
  };
  /* mutant-rules-start */
  try {
    /* HS-27 runs FIRST: its mutants are caught (stopAtFirst) a page boot in, not after every rule before it (shard budget). */
    if (run('HS-27', 'HS-7')) { // HS-27 THE BAR IS CONFIGURABLE IN TOWN (Tyler 2026-10-25, a Level-30 hero in town: target, stance, chase and distance
      // greyed out). Out of a hunt hr_hunt_settings_view projects the engine's pick for an unset option (role and party,
      // 2027-01-25-town-defaults.sql): every control the server sends is live and shows the SERVER's value, a press sends
      // ONE hr_action_set_options with an absolute value, and the re-read envelope's value replaces it. An option the
      // server leaves unset (here the target and the gold to keep) is off: the client never fills it (CLAUDE.md §6).
      const { ctx, page, s, up } = await open({ town: true, prep: (sv) => {
        Object.assign(sv.env.hunt_settings, { role: 'ranger', target_mode: null, stance: 'balanced', distance: 3, chase: false, gold_floor: null });
        sv.onOptions = (o) => Object.assign(sv.env.hunt_settings, o);
      } });
      if (!up) fails.push('HS-27 the town bar did not mount');
      else {
        const P = '.hb-plaque';
        const read = () => page.evaluate((p) => ({ off: Array.from(document.querySelectorAll(p + ' [data-opt]')).filter((c) => c.disabled).map((c) => c.getAttribute('data-opt') + (c.getAttribute('data-val') ? ':' + c.getAttribute('data-val') : '')),
          target: document.querySelector(p + ' [data-opt="target_mode"]').value, dist: document.querySelector(p + ' [data-show="distance"]').textContent,
          stance: (document.querySelector(p + ' [data-opt="stance"][aria-pressed="true"]') || { getAttribute: () => null }).getAttribute('data-val'),
          chase: document.querySelector(p + ' [data-opt="chase"]').getAttribute('aria-pressed'), gold: document.querySelector(p + ' [data-opt="gold_floor"]').value }), P);
        await wait(page, (p) => document.querySelector(p + ' [data-opt="stance"]'), P);
        const t0 = await read();
        /* the server's lone-Ranger pick (3 tiles, chase off, Balanced) is live; the two it left unset are off and empty */
        if (t0.off.join() !== 'target_mode,gold_floor') fails.push('HS-27 in town the bar controls off are ' + JSON.stringify(t0.off) + ' (want only the two the server left unset: target_mode, gold_floor)');
        if (t0.dist !== '3' || t0.stance !== 'balanced' || t0.chase !== 'false' || t0.gold !== '') fails.push('HS-27 in town the panel does not show only the server\'s values: ' + JSON.stringify(t0));
        /* the gold to keep says what it does, in plain words under the field (Tyler 10-25), and the server's cap on it (QA pass 8), at the 12 px floor or more */
        const note = await page.evaluate((p) => { const n = document.querySelector(p + ' .is-gold + .hb-pl-note'); return n ? { t: n.textContent, px: parseFloat(getComputedStyle(n).fontSize) } : null; }, P);
        if (!note || note.t !== 'When you\'re down to this much gold, you stop buying supplies. The hunt ends when they run out. You can keep up to ' + GOLD_FLOOR.max.toLocaleString('en-US') + '.' || !(note.px >= 12)) fails.push('HS-27 the gold to keep has no plain-English line under it: ' + JSON.stringify(note));
        const before = s.sent('hr_action_set_options').length;
        await page.click(P + ' [data-opt="distance"][data-val="1"]');
        await until(() => s.sent('hr_action_set_options').length > before);
        const got = s.sent('hr_action_set_options').slice(before).map((c) => JSON.stringify(c.body.p_opts));
        if (got.length !== 1 || got[0] !== '{"distance":4}') fails.push('HS-27 the town distance + sent ' + JSON.stringify(got));
        const shown = await wait(page, (p) => document.querySelector(p + ' [data-show="distance"]').textContent === '4' && !document.querySelector(p).classList.contains('is-pending'), P);
        if (!shown) fails.push('HS-27 after the server saved it the town distance does not read the re-read 4: ' + JSON.stringify(await read()));
        const b2 = s.sent('hr_action_set_options').length;
        await page.click(P + ' [data-opt="chase"]');
        await until(() => s.sent('hr_action_set_options').length > b2);
        const got2 = s.sent('hr_action_set_options').slice(b2).map((c) => JSON.stringify(c.body.p_opts));
        if (got2.length !== 1 || got2[0] !== '{"chase":true}') fails.push('HS-27 the town Chase sent ' + JSON.stringify(got2));
        if (shots) await page.screenshot({ path: join(shots, 'town-1440x900-fight-panel.png') });
        /* Every slot too, in town: an empty slot opens Configure action, whose tabs are Spells | Food & drink | Ammo
           (Tyler 2026-10-25: ammo on its own tab, never mixed in with food and drink; Tyler 2026-11-08: a rune spell is a spell, the
           Runes tab merged into Spells; HS-7 reads the same in a hunt). */
        await page.click('.hb-slot[data-slot="5"]');
        await wait(page, () => document.querySelector('[data-hs-win="configure-action"] .ca-rank'), null);
        const runsOn = async (tab) => { await page.click('.ca-tab[data-tab="' + tab + '"]');
          await wait(page, (t) => document.querySelector('.ca-tab[data-tab="' + t + '"][aria-selected="true"]'), tab);
          return page.evaluate(() => Array.from(document.querySelectorAll('.ca-runs .ca-run')).map((r) => r.getAttribute('data-run')).join()); };
        const food = await runsOn('food'), ammo = await runsOn('ammo');
        if (food !== 'food,drink' || ammo !== 'ammo') fails.push('HS-27 in town Configure action lists ' + JSON.stringify({ food, ammo }) + ' (want food,drink under Food & drink and ammo alone under Ammo)');
        await page.keyboard.press('Escape');
      }
      await ctx.close();
    }

    if (run('HS-1', 'HS-2', 'HS-4', 'HS-6', 'HS-18', 'HS-17')) { // HS-1, HS-2, HS-4 numbers, HS-6
      const { ctx, page, errors, s, up } = await open({ prep: (s) => { s.env.client_state = { hudFolds: OPEN_FOLDS }; } });
      if (!up) fails.push('HS-1 the hunt panels did not mount for the fixture character' + (errors.length ? ' (' + errors.slice(0, 3).join(' | ') + ')' : ''));
      else {
        await page.evaluate((src) => { window.__nodes = (0, eval)(src); }, NODES);
        const a = FIXTURE.hunt_analyzer.hero;
        const got = await page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('[data-sec="totals"] dd')).map((d) => [d.getAttribute('data-stat'), d.textContent])));
        const n = (v) => v.toLocaleString('en-US');
        /* The server sends XP per key: the Level's under level, each skill's under its id. The Session block shows LEVEL XP
           alone, never Level plus training (Tyler 2026-10-22); the fixture trains two skills, so a sum would show. */
        /* Gold is the COINS received; the loot's shop price is its own line (Brannoc 10-22: loot counted as gold). */
        const want = { kills: n(a.kills), levelXp: n(a.xp.level), gold: n(a.coins) + ' gp', lootValue: n(a.loot_value) + ' gp', waste: n(a.waste) + ' gp', balance: n(a.balance) + ' gp' };
        for (const k of Object.keys(want)) if (got[k] !== want[k]) fails.push('HS-4 analyzer ' + k + ' shows "' + got[k] + '"; the server sent ' + want[k]);
        /* Tracker r44: Next level in is the LEVEL's eta (1.5 h), not a skill's: the fixture's maxed Melee carries eta_h 0 and used to pin it at 00:00:00. */
        const nextClock = await page.evaluate(() => { const el = document.querySelector('.ha-analyzer [data-clock="next"]'); return el && el.textContent; });
        if (!/^01:(2\d|30):\d\d$/.test(String(nextClock))) fails.push('HS-4 Next level in shows "' + nextClock + '"; the server sent a Level eta of ' + FIXTURE.hunt_analyzer.hero.level.eta_h + ' h');
        /* Idle: display ticks with nothing new write nothing but the running session clocks. */
        const [idle, locales] = await page.evaluate(async () => {
          const paint = await import('/src/render/paint.js?v=0.1.0');
          const before = paint.writes();
          /* ...and format their numbers through format.js's one formatter: toLocaleString builds a new Intl.NumberFormat
             per call (perf lane 10-29: 1.5% of a 4x-CPU hunt, a third of the party panel's tick) */
          const own = Number.prototype.toLocaleString;
          let n = 0;
          Number.prototype.toLocaleString = function (...a) { n++; return own.apply(this, a); };
          await new Promise((ok) => setTimeout(ok, 1100));
          Number.prototype.toLocaleString = own;
          return [paint.writes() - before, n];
        });
        if (idle > 6) fails.push('HS-2 idle display ticks wrote ' + idle + ' DOM changes; only the session clocks may move');
        if (locales) fails.push('HS-2 idle display ticks made ' + locales + ' toLocaleString call(s): a number format built per number (src/render/format.js keeps one)');
        /* A new envelope: the hero is hurt, the kills rise. The same nodes carry the new numbers. */
        s.env.party.members[0].hp = 90;
        s.env.hunt.hero.hp = 90;
        s.env.hunt_analyzer.hero.kills = 170;
        /* The Level is the server's Level XP (r09: the hub and the Character tab read one field): Level 24 and
           62% of the way to 25 on the shared curve, the hunt hero's level and xp_pct. */
        s.env.state = Object.assign({}, s.env.state, { level_xp: xpInto(24, 0.62) });
        /* Its re-read answers 600 ms late, as on a slow runner: GitHub run 39640048955 (in-page-5, clean control)
           read these numbers 200 ms after the re-read was ASKED and saw kills 164, hp 180/220. pushEnvelope now
           waits until the page has parsed the answer, so the slow answer must still be read whole. */
        s.accrueDelayMs = 600;
        await pushEnvelope(page, s);
        s.accrueDelayMs = 0;
        const after = await page.evaluate((src) => {
          const now = (0, eval)(src);
          return { rebuilt: Object.keys(now).filter((k) => now[k] !== window.__nodes[k]), kills: now.kills && now.kills.textContent, hp: now.hp && now.hp.textContent };
        }, NODES);
        if (after.rebuilt.length) fails.push('HS-2 a new envelope rebuilt ' + after.rebuilt.join(', ') + ' instead of patching it');
        if (after.kills !== '170' || !/^90\/220$/.test(String(after.hp))) fails.push('HS-2 the patched nodes did not take the new numbers (kills ' + after.kills + ', hp ' + after.hp + ')');
        /* HS-18 THE VITALS: HP, mana, level, XP and stamina are the envelope's, and the next envelope replaces them (four bars, numbers inside:
           Tyler 2026-12-20). A bar's fill is its share, written as the fill's width. */
        const hub = () => page.evaluate(() => {
          const q = (s) => document.querySelector(s);
          const fill = (k) => (q('.hb-vit.is-' + k + ' .hb-vit-fill').style.width || '').replace('%', '');
          return { hp: q('.hb-read-v[data-v="hp"]').textContent, mana: q('.hb-read-v[data-v="mana"]').textContent, lv: q('.hb-lv').textContent,
            xp: q('.hb-xp').textContent, stam: q('.hb-stam-v').textContent, hpArc: fill('hp'), manaArc: fill('mana'), xpArc: fill('xp'),
            manaShown: q('.hb-vit.is-mana').getClientRects().length > 0, gauges: document.querySelectorAll('.hb-bar .hh-gauge').length };
        });
        const h1 = await hub();
        if (h1.hp !== '90/220' || h1.mana !== '40/60' || h1.lv !== '24' || h1.xp !== 'XP 62%' || h1.hpArc !== '40.9' || h1.manaArc !== '66.7' || h1.xpArc !== '62' || !/\d/.test(h1.stam)) {
          fails.push('HS-18 the hub does not show the envelope: ' + JSON.stringify(h1));
        }
        if (h1.gauges) fails.push('HS-18 the old flat gauges are still on the bar');
        /* A melee hero the server sends no mana pool still shows its mana gauge (every hero has mana). */
        Object.assign(s.env.hunt.hero, { mana: 0, mana_max: 0, level: 25, xp_pct: 0.05, hp: 220, regen_pm: 1000, mana_regen: 18 });
        s.env.state = Object.assign({}, s.env.state, { level_xp: xpInto(25, 0.05) });   // Level 25, 5% on
        s.env.party.members[0].hp = 220;
        await pushEnvelope(page, s);
        const h2 = await hub();
        if (h2.hp !== '220/220' || h2.mana !== '0/0' || h2.lv !== '25' || h2.xp !== 'XP 5%' || h2.hpArc !== '100' || !h2.manaShown) fails.push('HS-18 the next envelope did not replace the hub (or hid the mana gauge): ' + JSON.stringify(h2));
        /* Regen per second, one decimal: mana_regen is per MINUTE (18/min = 0.3/s); HP is the in-fight rate (220 x 3 permille x 1000 permille = 0.66/s). */
        const rg = await page.evaluate(() => [document.querySelector('[data-r="hp"]').textContent, document.querySelector('[data-r="mana"]').textContent]);
        if (rg[0] !== '+13/s regen' || rg[1] !== '+0.3/s') fails.push('HS-18 the hub regen reads ' + JSON.stringify(rg) + ', want ["+13/s regen","+0.3/s"]');
        /* the rate a watcher can see on the bar, the fight's in its title (first-hour play 2026-10-31: "+0.6/s" over HP racing back) */
        const hpTitle = await page.evaluate(() => document.querySelector('[data-r="hp"]').getAttribute('title'));
        if (hpTitle !== 'Health regen between fights, +0.7/s in a fight') fails.push('HS-18 the hub HP rate title reads ' + JSON.stringify(hpTitle));
        /* HS-18 THE FOOD SOCKET IS THE BAR'S FIRST FOOD (Tyler 2026-12-20: "food on the left and drink on the right"), counted from the hunt bag
           (Brannoc 10-22: "Food ×0" while the server's hunt bag held 20 Cooked Shrimp), and the next envelope replaces it. */
        const sock = () => page.evaluate(() => { const e = document.querySelector('.hb-socket.is-food');
          return { n: e.querySelector('.hb-socket-c').textContent, when: e.querySelector('.hb-socket-when').textContent, empty: e.classList.contains('is-empty'), slot: e.getAttribute('data-slot') }; });
        /* the icons this rule draws finish loading while they stand: a fetch the browser still held back (an image is a delayable request) landed
           inside HS-17's five repaints on a loaded runner (run 47304155447, in-page-8: cooked_shrimp and salted_shrimp, this rule's icons) */
        const iconsIn = () => wait(page, () => Array.from(document.images).every((i) => i.complete), null);
        s.env.hunt = Object.assign({}, s.env.hunt, { session: { bag: [{ item: 'cooked_trout', left: 20, loaded: 20, essential: true }, { item: 'chalked_fire_rune', left: 50, loaded: 50, essential: true }] } });
        const trout = s.env.hunt_settings.slots[2], troutWas = trout.count;
        trout.count = 20;
        await pushEnvelope(page, s);
        await iconsIn();
        const f1 = await sock();
        s.env.hunt.session.bag[0].left = 17;
        trout.count = 17;
        await pushEnvelope(page, s);
        const f2 = await sock();
        trout.count = troutWas;
        if (f1.n !== '20' || f2.n !== '17' || f1.empty) fails.push('HS-18 the food socket reads ' + JSON.stringify([f1, f2]) + ' while the server counted 20 then 17 Cooked Trout');
        /* A store food says its price a use, and when it is eaten (blind playtest 2026-10-31: "Food ×0" while the hero ate store shrimp). */
        s.env.hunt.session.bag = [];
        const barWas = s.env.hunt_settings.slots;
        s.env.hunt_settings.slots = [{ action: { type: 'consume', id: 'salted_shrimp' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 60 }] }];
        await pushEnvelope(page, s);
        await iconsIn();
        const f3 = await sock();
        /* (Salted Shrimp is under this Level's food on this ground: the socket says so in its words, weak-food.js) */
        if (f3.when !== 'Weak food' || f3.slot !== '0') fails.push('HS-18 with store shrimp on the bar, the food socket reads ' + JSON.stringify(f3));
        /* own food no slot names is said in the socket's hover: the bar buys the store's past it (fast-forward playtest 2026-12-06) */
        s.env.hunt.session.bag = [{ item: 'cooked_shark', left: 400, loaded: 400, essential: true }];
        await pushEnvelope(page, s);
        await iconsIn();
        await page.hover('.hb-socket.is-food');
        const f5 = await page.evaluate(() => document.querySelector('.hb-tip.is-on') ? document.querySelector('.hb-tip.is-on').textContent : '');
        await page.mouse.move(2, 2);
        if (!f5.includes('You have Cooked Shark in your hunt bag, but it isn\'t on your bar.')) fails.push('HS-18 400 Cooked Shark no slot names, the socket\'s hover reads ' + JSON.stringify(f5));
        s.env.hunt.session.bag = [];
        s.env.hunt_settings.slots = [];
        await pushEnvelope(page, s);
        const f4 = await sock();
        if (!f4.empty || f4.when !== 'Pick a food') fails.push('HS-18 with no food on the bar, the socket reads ' + JSON.stringify(f4));
        s.env.hunt_settings.slots = barWas;
        delete s.env.hunt.session;
        Object.assign(s.env.hunt.hero, { mana: 40, mana_max: 60, hp: 180, level: 24, xp_pct: 0.62 });   // back to the fixture for the screenshots
        s.env.state = Object.assign({}, s.env.state, { level_xp: FIXTURE.state.level_xp });
        s.env.party.members[0].hp = 180;
        await pushEnvelope(page, s);
        /* HS-6: the log shows each fixture event once, after a restated envelope too. */
        await page.keyboard.press('Enter');
        await wait(page, () => document.querySelector('[data-hs-win="chat"] .hc-log'));
        const ids = FIXTURE.hunt_events.map((e) => 'i:' + e.id);
        const allIn = (want) => want.every((k) => document.querySelector('.hc-line[data-key="' + k + '"]'));
        await wait(page, allIn, ids);
        await pushEnvelope(page, s);
        await wait(page, allIn, ids);
        const lines = await page.evaluate(() => Array.from(document.querySelectorAll('.hc-line')).map((l) => l.getAttribute('data-key')));
        const missing = ids.filter((k) => !lines.includes(k));
        const dupes = lines.filter((k, i) => lines.indexOf(k) !== i);
        if (missing.length || dupes.length) fails.push('HS-6 combat log lines: missing [' + missing.join(',') + '] repeated [' + dupes.join(',') + ']');
        /* HS-17: images load once. This page runs with the HTTP cache OFF (Playwright routes it), so any
           new <img> is a request: (a) five envelopes with moving numbers, (b) the server's bar leaving for
           one envelope and coming back, twice, (c) a loot line leaving and coming back, twice, all fetch
           no image. Garbage is collected while each is gone, so nothing rides on what the browser held. */
        await iconsIn();   // what the page drew before this rule has loaded: the count starts at the five repaints
        const pngs = [];
        const onReq = (q) => { if (/\.png(\?|$)/.test(q.url())) pngs.push(q.url().replace(base + '/', '')); };
        page.on('request', onReq);
        const cdp = await page.context().newCDPSession(page);
        const gc = async () => { await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(100); };
        for (let i = 0; i < 5; i++) { s.env.hunt_analyzer.hero.kills += 1; s.env.hunt_analyzer.hero.loot.rat_tail += 1; await pushEnvelope(page, s); }
        const repaintPngs = pngs.length;
        const bar = s.env.hunt_settings;
        let rebuilt = 0, sameNode = 0;
        for (let i = 0; i < 2; i++) {
          /* the node itself must come back: the browser's memory cache can serve a NEW <img> of the same
             URL without a request, so the request count alone never saw a rebuilt slot */
          await page.evaluate(() => { const im = document.querySelector('.hb-slot[data-slot="0"] img'); if (im) im.__hs17 = true; });
          delete s.env.hunt_settings;
          await pushEnvelope(page, s);
          if (await wait(page, () => !document.querySelector('.hb-slot[data-slot="0"] img'), null)) rebuilt++;
          await gc();
          s.env.hunt_settings = bar;
          await pushEnvelope(page, s);
          await wait(page, () => !!document.querySelector('.hb-slot[data-slot="0"] img'), null);
          if (await page.evaluate(() => { const im = document.querySelector('.hb-slot[data-slot="0"] img'); return !!im && im.__hs17 === true; })) sameNode++;
        }
        const loot = s.env.hunt_analyzer.hero.loot;
        const gel = loot.slime_gel;
        let lootBack = 0;
        for (let i = 0; i < 2; i++) {
          delete loot.slime_gel;
          await pushEnvelope(page, s);
          const gone = await wait(page, () => !document.querySelector('[data-sec="loot"] .ha-line[data-key="slime_gel"]'), null);
          await gc();
          loot.slime_gel = gel;
          await pushEnvelope(page, s);
          if (gone && await wait(page, () => !!document.querySelector('[data-sec="loot"] .ha-line[data-key="slime_gel"] img'), null)) lootBack++;
        }
        const oneAtlas = await page.evaluate(async () => {
          const v = new URL(document.querySelector('script[type="module"]').src).searchParams.get('v');
          const m = await import('/src/world/atlas.js?v=' + v);
          const [a, b] = await Promise.all([m.loadAtlasSet({ doc: document, version: v }, 'hunt'), m.loadAtlasSet({ doc: document, version: v }, 'hunt')]);
          const c = await m.loadAtlasSet({ doc: document, version: v }, 'hunt');
          return a.image === b.image && b.image === c.image;
        });
        page.off('request', onReq);
        if (sameNode !== 2) fails.push('HS-17 a slot icon that left and came back is a new <img> (' + sameNode + '/2 kept)');
        if (rebuilt !== 2) fails.push('HS-17 the bar did not empty when the server sent none (' + rebuilt + '/2), so the rebuild was never exercised');
        if (lootBack !== 2) fails.push('HS-17 the slime gel loot line did not leave and come back (' + lootBack + '/2), so its return was never exercised');
        if (repaintPngs) fails.push('HS-17 five repaints fetched images: ' + pngs.slice(0, repaintPngs).join(', '));
        if (pngs.length > repaintPngs) fails.push('HS-17 an icon that left and came back fetched its image again: ' + pngs.slice(repaintPngs).join(', '));
        if (!oneAtlas) fails.push('HS-17 the hunt atlas asked for three times was not one decoded image');
        if (shots) {
          await page.screenshot({ path: join(shots, 'hunt-1440x900-log.png') });
          await page.keyboard.press('Escape');
          await page.waitForTimeout(300);
          await page.screenshot({ path: join(shots, 'hunt-1440x900.png') });
          await page.keyboard.press('j');
          await page.waitForTimeout(300);
          await page.screenshot({ path: join(shots, 'hunt-1440x900-settings.png') });
        }
      }
      if (errors.length) fails.push('HS-1 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }

    if (run('HS-3', 'HS-12', 'HS-12b')) { // HS-3 intent-only edits on the bar's panel: confirmed, then refused; HS-12 the panel holds what Hunt settings held, and there is no Hunt settings window
      const { ctx, page, s, up } = await open();
      if (up) {
        /* Target, stance, chase and distance live ON the bar's panel, in view without opening anything (Tyler 10-19,
           10-25: "Not having it there is dangerous for the player"); only the gold to keep folds out above the bar
           from its sliders, shut at first. */
        const P = '.hb-plaque';
        await wait(page, (p) => document.querySelector(p + ' [data-opt="stance"]:not([disabled])'), P);
        const hidden = await page.evaluate((p) => Array.from(document.querySelectorAll(p + ' [data-opt]:not([data-opt="gold_floor"])')).map((c) => {
          const r = c.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && (h === c || c.contains(h)) ? null : c.getAttribute('data-opt') + ' ' + (c.getAttribute('data-val') || ''); }).filter(Boolean), P);
        if (hidden.length) fails.push('HS-12 fight controls not in view and pressable on the desktop bar before anything opens: ' + hidden.join(', '));
        const folded = () => page.evaluate(() => getComputedStyle(document.querySelector('.hb-pl-fold')).visibility);
        if (await folded() !== 'hidden') fails.push('HS-12 the gold to keep shows on the desktop bar before its sliders are pressed');
        const unfold = async () => { if (await folded() === 'visible') return true; await page.click(P + ' .hb-more');
          /* open AND done sliding up (a 120 ms transform), so its box is where it stands */
          return wait(page, () => { const f = getComputedStyle(document.querySelector('.hb-pl-fold')); return f.visibility === 'visible' && f.transform === 'none'; }); };
        if (!(await unfold())) fails.push('HS-12 the bar’s sliders did not fold the gold to keep out');
        const btn = P + ' [data-opt="stance"][data-val="offensive"]';
        /* What the server says once it has saved: it saves what it confirms AT its answer (s.onOptions), so
           no re-read before it (the live view polls) can show a value early; and the answer is HELD while
           the in-flight state is read, so a slow box cannot let it land first. */
        s.onOptions = (o) => Object.assign(s.env.hunt_settings, o);
        s.holdOptions = true;
        await page.click(btn);
        const mid = await page.evaluate(([b, p]) => ({ off: document.querySelector(b).disabled, pressed: document.querySelector(b).getAttribute('aria-pressed'),
          allOff: Array.from(document.querySelectorAll(p + ' [data-opt]')).every((c) => c.disabled) }), [btn, P]);
        if (!mid.off || !mid.allOff) fails.push('HS-3 the panel controls stayed on while the intent was in flight');
        if (mid.pressed !== 'false') fails.push('HS-3 the stance showed as chosen before the server confirmed it');
        await until(() => s.sent('hr_action_set_options').length >= 1);
        s.release('options');
        const sent = s.calls.filter((c) => c.name === 'hr_action_set_options');
        if (sent.length !== 1 || JSON.stringify(sent[0].body.p_opts) !== '{"stance":"offensive"}' || sent[0].body.p_slot !== 0) fails.push('HS-3 the press sent ' + JSON.stringify(sent.map((c) => c.body)));
        const done = await wait(page, (b) => !document.querySelector(b).disabled && document.querySelector(b).getAttribute('aria-pressed') === 'true', btn);
        if (!done) fails.push('HS-3 after the server confirmed, the stance did not show the server’s new value');
        /* Refused: the server's value stays and the panel says why. */
        s.optionsReply = { ok: false, error: 'bad_option' };
        const def = P + ' [data-opt="stance"][data-val="defensive"]';
        await page.click(def);
        await page.waitForTimeout(100);
        const back = await wait(page, (b) => !document.querySelector(b).disabled, def);
        const r = await page.evaluate(([b, p]) => ({ pressed: document.querySelector(b).getAttribute('aria-pressed'), msg: document.querySelector(p + ' .hh-intent-msg').textContent }), [def, P]);
        if (!back || r.pressed !== 'false' || !r.msg) fails.push('HS-3 a refusal did not keep the server’s stance with a reason (' + JSON.stringify(r) + ')');
        /* HS-12: exactly target, stance, chase and distance; no eat/drink thresholds, no supplies, no density, no gathering; J opens nothing. */
        s.optionsReply = { ok: true };
        const opts = await page.evaluate((p) => Array.from(new Set(Array.from(document.querySelectorAll(p + ' [data-opt]')).map((e) => e.getAttribute('data-opt')))).sort().join(), P);
        if (opts !== 'chase,distance,gold_floor,stance,target_mode') fails.push('HS-12 the panel holds ' + opts);
        /* The fold-out stands above the bar (never over its slots) and is on top where it stands. */
        await unfold();
        const fold = await page.evaluate(() => { const m = document.querySelector('.hb-pl-fold'), c = m.querySelector('[data-opt="gold_floor"]');
          const r = m.getBoundingClientRect(), b = document.querySelector('.hb-bar').getBoundingClientRect(), q = c.getBoundingClientRect();
          const h = document.elementFromPoint(q.left + 6, q.top + 6);
          return { above: r.height > 0 && r.bottom <= b.top, top: r.top >= 0 && r.right <= innerWidth, onTop: h === c || c.contains(h) }; });
        if (!fold.above || !fold.top || !fold.onTop) fails.push('HS-12 the fight settings fold-out is not on top above the bar: ' + JSON.stringify(fold));
        /* HS-12b the fold's Effects door opens Settings on its Effects page (playtest v0.2.127: the sliders were found only in Settings) */
        await page.click(P + ' .hb-effects');
        const fx = await wait(page, () => { const w = document.querySelector('[data-hs-win="settings"]'); const pg = w && w.querySelector('[data-page="effects"]');
          return !!pg && !pg.hidden && !!w.querySelector('.st-tab.is-on[data-cat="effects"]'); }, null, 4000);
        if (!fx) fails.push('HS-12 the fight settings’ Effects door did not open Settings on Effects');
        await page.evaluate(() => { const c = document.querySelector('[data-hs-close="settings"]'); if (c) c.click(); });
        await unfold();
        await page.keyboard.press('j');
        await page.waitForTimeout(300);
        if (await page.$('[data-hs-win="hunt-settings"]')) fails.push('HS-12 a Hunt settings window still opens');
        /* Each control is ONE intent and shows only the server's value. */
        const one = async (label, act, want, set) => {
          const before = s.calls.filter((c) => c.name === 'hr_action_set_options').length;
          /* The server saves the value at its answer (s.onOptions, as in HS-3), so the live view's own
             re-reads cannot show it early and make the gesture a no-change. `set` is what it saves. */
          await act();
          await until(() => s.sent('hr_action_set_options').length > before);
          await wait(page, (p) => !document.querySelector(p).classList.contains('is-pending'), P);
          if (Object.entries(set).some(([k, v]) => s.env.hunt_settings[k] !== v)) fails.push('HS-12 ' + label + ': the server did not save ' + JSON.stringify(set));
          await page.waitForTimeout(150);
          const got = s.calls.filter((c) => c.name === 'hr_action_set_options').slice(before).map((c) => JSON.stringify(c.body.p_opts));
          if (got.length !== 1 || got[0] !== want) fails.push('HS-12 ' + label + ' sent ' + JSON.stringify(got) + ' (all: ' + JSON.stringify(s.calls.filter((c) => c.name === 'hr_action_set_options').map((c) => c.body.p_opts)) + ')');
        };
        await one('the target', () => page.selectOption(P + ' [data-opt="target_mode"]', 'weakest'), '{"target_mode":"weakest"}', { target_mode: 'weakest' });
        const chase0 = FIXTURE.hunt_settings.chase;
        await one('chase', () => page.click(P + ' [data-opt="chase"]'), JSON.stringify({ chase: !chase0 }), { chase: !chase0 });
        const d0 = FIXTURE.hunt_settings.distance;
        await one('distance', () => page.click(P + ' [data-opt="distance"][data-val="1"]'), JSON.stringify({ distance: d0 + 1 }), { distance: d0 + 1 });
        /* The gold to keep: typed, sent once on change; in flight the field shows the server's 300, then the confirmed 500. */
        const G = P + ' [data-opt="gold_floor"]';
        await unfold();
        const g0 = await page.evaluate((g) => document.querySelector(g) && document.querySelector(g).value, G);
        if (g0 !== '300') fails.push('HS-12 the gold to keep does not show the server’s 300: ' + JSON.stringify(g0));
        const gBefore = s.calls.filter((c) => c.name === 'hr_action_set_options').length;
        /* The server's 500 is saved at its answer (s.onOptions); it used to be set BEFORE the typing, so a
           live-view re-read landing first on a slow box made 500 the server's already: no change, no intent. */
        s.holdOptions = true;
        await page.fill(G, '500');
        await page.dispatchEvent(G, 'change');
        const gMid = await page.evaluate((g) => ({ v: document.querySelector(g).value, off: document.querySelector(g).disabled }), G);
        if (gMid.v !== '300' || !gMid.off) fails.push('HS-12 the gold to keep showed the new value (or stayed on) before the server confirmed: ' + JSON.stringify(gMid));
        await until(() => s.sent('hr_action_set_options').length > gBefore);
        s.release('options');
        const gDone = await wait(page, (g) => document.querySelector(g).value === '500' && !document.querySelector(g).disabled, G);
        const gSent = s.calls.filter((c) => c.name === 'hr_action_set_options').slice(gBefore).map((c) => JSON.stringify(c.body.p_opts));
        if (!gDone || gSent.length !== 1 || gSent[0] !== '{"gold_floor":500}') fails.push('HS-12 the gold to keep sent ' + JSON.stringify(gSent) + ', shows ' + await page.evaluate((g) => document.querySelector(g).value, G));
        /* Refused: the server's 500 stays, the line says why. */
        s.optionsReply = { ok: false, error: 'rate_limited' };
        await page.fill(G, '800');
        await page.dispatchEvent(G, 'change');
        const gBack = await wait(page, (g) => !document.querySelector(g).disabled && document.querySelector(g).value === '500'
          && /^Too many changes/.test(document.querySelector('.hb-plaque .hh-intent-msg').textContent), G);
        if (!gBack) fails.push('HS-12 a refused gold to keep did not go back to the server’s 500 with a reason');
        s.optionsReply = { ok: true };
        const shown = await page.evaluate((p) => ({ target: document.querySelector(p + ' [data-opt="target_mode"]').value,
          chase: document.querySelector(p + ' [data-opt="chase"]').getAttribute('aria-pressed'), distance: document.querySelector(p + ' [data-show="distance"]').textContent }), P);
        if (shown.target !== 'weakest' || shown.chase !== String(!chase0) || shown.distance !== String(d0 + 1)) fails.push('HS-12 the panel does not show the server’s values: ' + JSON.stringify(shown));
        /* After a reload, the same values come back from the server. */
        await page.reload({ waitUntil: BOOTED });
        if (!(await signInAndPlay(page, ''))) fails.push('HS-12 the screen did not mount after a reload');
        else {
          const again = await page.evaluate((p) => ({ target: document.querySelector(p + ' [data-opt="target_mode"]').value, stance: (document.querySelector(p + ' [data-opt="stance"][aria-pressed="true"]') || {}).getAttribute ? document.querySelector(p + ' [data-opt="stance"][aria-pressed="true"]').getAttribute('data-val') : null,
            distance: document.querySelector(p + ' [data-show="distance"]').textContent }), P);
          if (await page.evaluate((g) => document.querySelector(g).value, G) !== '500') fails.push('HS-12 after a reload the gold to keep is not the server’s 500');
          if (again.target !== 'weakest' || again.stance !== 'offensive' || again.distance !== String(d0 + 1)) fails.push('HS-12 after a reload the panel is not the server’s: ' + JSON.stringify(again));
        }
      } else fails.push('HS-3 the screen did not mount');
      await ctx.close();
    }

    if (run('HS-29')) { // HS-29 THE FIRST TARGET (lane/c-target-kind, the Krell's Hold design's piece 4): in the fight settings' fold, the monster a hero
      // goes for first on THIS ground (None, then the ground's own monsters), shown from the server's `hunt_target_kind` section only. A
      // change sends ONE hr_hunt_target_kind_set naming the slot, the ground and the kind; the select is off and keeps the server's pick
      // until the re-read envelope says otherwise (CLAUDE.md §6); a refusal keeps the server's pick and says why; None clears it; a
      // reload brings the server's pick back.
      const { ctx, page, s, up } = await open({ prep: (sv) => { sv.env.hunt_target_kind = { picks: {} }; } });
      if (!up) fails.push('HS-29 the screen did not mount');
      else {
        const P = '.hb-plaque', SEL = '.hb-plaque .hb-pl-first select';
        const read = () => page.evaluate((q) => { const e = document.querySelector(q); const box = e && e.closest('.hb-pl-first');
          return e ? { v: e.value, off: e.disabled, hidden: box.hidden, opts: Array.from(e.options).map((o) => o.value).sort().join(), note: box.querySelector('.hb-pl-note').textContent,
            msg: document.querySelector('.hb-plaque .hh-intent-msg').textContent } : null; }, SEL);
        await page.click(P + ' .hb-more');
        await wait(page, (q) => { const e = document.querySelector(q); return e && !e.disabled && !e.closest('.hb-pl-first').hidden; }, SEL);
        const r0 = await read();
        if (!r0 || r0.hidden || r0.opts !== ',hive_wasp,rat,slime' || r0.v !== '' || !/Mill Cellar/.test(r0.note))
          fails.push('HS-29 the First target does not offer None and the Cellar\'s three monsters at the server\'s none: ' + JSON.stringify(r0));
        s.holdKind = true;
        const b0 = s.sent('hr_hunt_target_kind_set').length;
        await page.selectOption(SEL, 'slime');
        await until(() => s.sent('hr_hunt_target_kind_set').length > b0);
        const mid = await read();
        if (!mid || mid.v !== '' || !mid.off) fails.push('HS-29 the First target showed the pick (or stayed on) before the server confirmed: ' + JSON.stringify(mid));
        s.release('firsts');
        const done = await wait(page, (q) => { const e = document.querySelector(q); return e.value === 'slime' && !e.disabled; }, SEL);
        const sent = s.sent('hr_hunt_target_kind_set').slice(b0).map((c) => c.body);
        if (!done || sent.length !== 1 || sent[0].p_slot !== 0 || sent[0].p_hunt !== 'mill_cellar' || sent[0].p_kind !== 'slime' || !/^[0-9a-f-]{36}$/.test(String(sent[0].p_idem)))
          fails.push('HS-29 one pick sent ' + JSON.stringify(sent) + ' and shows ' + JSON.stringify(await read()));
        if (!/Slime/.test((await read()).note)) fails.push('HS-29 the line under the pick does not name the server\'s Slime: ' + JSON.stringify(await read()));
        if (shots) await page.screenshot({ path: join(shots, 'hunt-1440x900-first-target.png') });
        /* Refused: the server's Slime stays, the line says why. */
        s.kindReply = { ok: false, error: 'bad_kind' };
        await page.selectOption(SEL, 'rat');
        const back = await wait(page, (q) => { const e = document.querySelector(q); return !e.disabled && e.value === 'slime'
          && /^Monster not on this hunt/.test(document.querySelector('.hb-plaque .hh-intent-msg').textContent); }, SEL);
        if (!back) fails.push('HS-29 a refused pick did not go back to the server\'s Slime with a reason: ' + JSON.stringify(await read()));
        /* None clears it: one intent naming no kind. */
        s.kindReply = { ok: true };
        const b1 = s.sent('hr_hunt_target_kind_set').length;
        await page.selectOption(SEL, '');
        const none = await wait(page, (q) => { const e = document.querySelector(q); return !e.disabled && e.value === '' && !document.querySelector('.hb-plaque').classList.contains('is-pending'); }, SEL);
        const sentNone = s.sent('hr_hunt_target_kind_set').slice(b1).map((c) => c.body.p_kind);
        if (!none || sentNone.length !== 1 || sentNone[0] !== null) fails.push('HS-29 None sent ' + JSON.stringify(sentNone) + ' and shows ' + JSON.stringify(await read()));
        /* After a reload the server's pick comes back. */
        s.env.hunt_target_kind = { picks: { mill_cellar: 'hive_wasp' } };
        await page.reload({ waitUntil: BOOTED });
        if (!(await signInAndPlay(page, ''))) fails.push('HS-29 the screen did not mount after a reload');
        else {
          const again = await wait(page, (q) => { const e = document.querySelector(q); return e && e.value === 'hive_wasp'; }, SEL);
          if (!again) fails.push('HS-29 after a reload the First target is not the server\'s Hive Wasp: ' + JSON.stringify(await read()));
          /* A server that sends no picks (no hunt_target_kind section): the select is off and the line under it says why (say-why SW-2). */
          delete s.env.hunt_target_kind;
          await pushEnvelope(page, s);
          const why = await wait(page, (q) => { const e = document.querySelector(q);
            return e && e.disabled && /^Still connecting…$/.test(e.closest('.hb-pl-first').querySelector('.hb-pl-note').textContent); }, SEL);
          if (!why) fails.push('HS-29 with no picks from the server the First target is not off with its reason: ' + JSON.stringify(await read()));
        }
      }
      await ctx.close();
    }

    if (run('HS-29')) for (const vp of [{ width: 922, height: 423 }, { width: 667, height: 375 }]) { // HS-29 ON A PHONE (the gate's 922x423, the smallest
      // landscape phone): the fight settings' sheet, open and done sliding in, starts at its head INSIDE the sheet (never cut above it),
      // shows the First target (the server's Slime), the line naming the ground and the gold to keep, each on screen and not covered, and
      // its last row (the Effects door) is reached by scrolling the sheet, never cut off below it.
      const tag = vp.width + 'x' + vp.height;
      const { ctx, page, up } = await open({ viewport: vp, prep: (sv) => { sv.env.hunt_target_kind = { picks: { mill_cellar: 'slime' } }; } });
      if (!up) fails.push('HS-29 the screen did not mount at ' + tag);
      else {
        await wait(page, () => { const s = document.querySelector('.hb-pl-first select'); return s && !s.disabled && s.value === 'slime'; });
        await page.click('.hb-plaque .hb-more');
        const slid = await wait(page, () => { const p = document.querySelector('.hb-plaque'), c = getComputedStyle(p.querySelector('.hb-pl-more'));
          return p.classList.contains('is-open') && c.visibility === 'visible' && c.transform === 'none'; });
        const look = (scroll) => page.evaluate((last) => {
          const sheet = document.querySelector('.hb-pl-more').getBoundingClientRect();
          if (last) document.querySelector('.hb-plaque .hb-effects').scrollIntoView({ block: 'nearest' });
          const whole = (q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return { h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), on: r.width > 0 && r.top >= sheet.top && r.bottom <= sheet.bottom && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, hit: !!h && (h === e || e.contains(h)) }; };
          return last ? { effects: whole('.hb-plaque .hb-effects') } : { head: whole('.hb-pl-head b'), first: whole('.hb-pl-first select'), note: whole('.hb-pl-first .hb-pl-note'),
            gold: whole('.hb-plaque [data-opt="gold_floor"]'), value: document.querySelector('.hb-pl-first select').value };
        }, scroll);
        const got = await look(false);
        const end = await look(true);
        const ok = slid && got.value === 'slime' && got.first && got.first.h >= 36 && ['head', 'first', 'note', 'gold'].every((k) => got[k] && got[k].on && (k === 'note' || k === 'head' || got[k].hit))
          && end.effects && end.effects.on && end.effects.hit;
        if (!ok) fails.push('HS-29 at ' + tag + ' the fight sheet does not hold its head, the First target and the gold to keep, or its Effects door is out of reach: ' + JSON.stringify({ slid, ...got, ...end }));
        if (shots) await page.screenshot({ path: join(shots, 'hunt-' + tag + '-first-target.png') });
      }
      await ctx.close();
    }

    if (run('HS-4', 'HS-5')) { // HS-4 no section / free character; HS-5 badge defaults
      const { ctx, page, s, up } = await open({ prep: (sv) => { sv.env.client_state = { hudFolds: OPEN_FOLDS }; } });
      if (up) {
        delete s.env.hunt_analyzer;
        await pushEnvelope(page, s);
        const gone = await page.evaluate(() => ({ waiting: document.querySelector('.ha-analyzer').classList.contains('is-waiting'),
          shown: getComputedStyle(document.querySelector('.ha-main')).display !== 'none' }));
        if (!gone.waiting || gone.shown) fails.push('HS-4 with no hunt_analyzer section the analyzer still showed numbers');
        s.env.premium = { active: false, premium_until: null };
        s.env.hunt_analyzer = clone(FIXTURE.hunt_analyzer);
        await pushEnvelope(page, s);
        /* Tyler 2026-10-19: a free character sees the BASIC rows, none of the premium ones, and one quiet line. */
        const free = await page.evaluate(() => {
          const p = document.querySelector('.ha-analyzer');
          const shown = (el) => !!el && el.getClientRects().length > 0;
          const stat = (sec, k) => p.querySelector('[data-sec="' + sec + '"] [data-stat="' + k + '"]');
          return {
            basic: [['totals', 'kills'], ['totals', 'levelXp'], ['totals', 'gold'], ['totals', 'lootValue'], ['totals', 'balance'], ['rates', 'perHour.levelXp'], ['rates', 'perHour.goldAndLoot']].map(([a, k]) => shown(stat(a, k)) && /\d/.test(stat(a, k).textContent)),
            /* Training XP is premium's own tab (Tyler 2026-10-22): a free character sees neither the tab nor a training number. */
            premium: [['totals', 'waste'], ['rates', 'perHour.rawLevelXp'], ['rates', 'perHour.waste'], ['training', 'trainingXp'], ['training', 'perHour.trainingXp']].map(([a, k]) => shown(stat(a, k)) || /\d/.test(stat(a, k).textContent))
              .concat([shown(p.querySelector('[data-clock="next"]')), /\d/.test(p.querySelector('[data-clock="next"]').textContent),
                shown(p.querySelector('.ha-tab[data-tab="taken"]')), shown(p.querySelector('.ha-tab[data-tab="dealt"]')), shown(p.querySelector('.ha-scope')),
                shown(p.querySelector('.ha-tab[data-tab="training"]')), p.querySelectorAll('[data-sec="bySkill"] .ha-line').length > 0]),
            supplies: shown(p.querySelector('[data-sec="supplies"]')),
            more: shown(p.querySelector('.ha-more')) ? p.querySelector('.ha-more').textContent : null,
          };
        });
        if (free.basic.some((x) => !x) || !free.supplies) fails.push('HS-4 a free character does not see the basic analyzer rows: ' + JSON.stringify(free));
        if (free.premium.some((x) => x)) fails.push('HS-4 a free character sees a premium analyzer row: ' + JSON.stringify(free.premium));
        if (free.more !== 'More detail: premium') fails.push('HS-4 a free character has no quiet premium line: ' + JSON.stringify(free.more));
        s.env.premium = { active: true, premium_until: '2099-01-01T00:00:00Z' };
        await pushEnvelope(page, s);
        const paid = await page.evaluate(() => {
          const p = document.querySelector('.ha-analyzer');
          return { waste: p.querySelector('[data-sec="totals"] [data-stat="waste"]').getClientRects().length > 0 && /\d/.test(p.querySelector('[data-sec="totals"] [data-stat="waste"]').textContent),
            taken: p.querySelector('.ha-tab[data-tab="taken"]').getClientRects().length > 0, more: p.querySelector('.ha-more').getClientRects().length > 0 };
        });
        if (!paid.waste || !paid.taken || paid.more) fails.push('HS-4 a premium character does not see every analyzer row: ' + JSON.stringify(paid));
        /* Tyler 2026-10-22: premium's Training tab lists each combat skill's XP and XP an hour, apart from Level XP. */
        const training = await page.evaluate(async () => {
          const p = document.querySelector('.ha-analyzer');
          p.querySelector('.ha-tab[data-tab="training"]').click();
          await new Promise((ok) => setTimeout(ok, 50));
          const lines = Array.from(p.querySelectorAll('[data-sec="bySkill"] .ha-line')).filter((l) => l.getClientRects().length > 0)
            .map((l) => [l.querySelector('.ha-name').textContent, l.querySelector('.ha-count').textContent, l.querySelector('.ha-val').textContent,
              (l.querySelector('.ha-eta') || {}).textContent || '']);
          const total = p.querySelector('[data-sec="training"] [data-stat="trainingXp"]').textContent;
          p.querySelector('.ha-tab[data-tab="session"]').click();
          return { lines, total };
        });
        const fx = FIXTURE.hunt_analyzer.hero;
        const wantLines = Object.entries(fx.xp).filter(([k]) => k !== 'level').sort((x, y) => y[1] - x[1])
          .map(([k, v]) => [k.charAt(0).toUpperCase() + k.slice(1), '+' + v.toLocaleString('en-US'), fx.skills[k].per_hour.toLocaleString('en-US') + ' an hour',
            /* …and its next level in, as the server sent it (eta_h hours; a maxed skill's 0 says nothing). */
            fx.skills[k].eta_h > 0 ? 'next level in ' + Math.floor(fx.skills[k].eta_h) + ':' + String(Math.round(fx.skills[k].eta_h * 60) % 60).padStart(2, '0') + 'h' : '']);
        const wantTotal = Object.entries(fx.xp).filter(([k]) => k !== 'level').reduce((t, [, v]) => t + v, 0).toLocaleString('en-US');
        if (JSON.stringify(training.lines) !== JSON.stringify(wantLines) || training.total !== wantTotal) {
          fails.push('HS-4 the premium Training tab shows ' + JSON.stringify(training) + '; the server sent ' + JSON.stringify({ wantLines, wantTotal }));
        }
        /* Designer 2026-10-21: before 10 minutes the server sends no rate (per_hour null, the Level eta null):
           the totals still show, the rates give way to one line, and Next level in says when. */
        s.env.hunt_analyzer.hero.per_hour = null;
        s.env.hunt_analyzer.hero.level.eta_h = null;
        await pushEnvelope(page, s);
        const early = await page.evaluate(() => {
          const p = document.querySelector('.ha-analyzer');
          const shown = (el) => !!el && el.getClientRects().length > 0;
          return { kills: p.querySelector('[data-sec="totals"] [data-stat="kills"]').textContent, rates: shown(p.querySelector('[data-sec="rates"] .ha-stats')),
            line: shown(p.querySelector('.ha-later')) ? p.querySelector('.ha-later').textContent : null, next: p.querySelector('[data-clock="next"]').textContent, nextShown: shown(p.querySelector('[data-clock="next"]')) };
        });
        if (!/\d/.test(early.kills) || early.rates || early.line !== 'Per hour: after 10 min' || early.next !== '' || early.nextShown) {
          fails.push('HS-4 a session under 10 minutes (per_hour null) did not show totals plus "Per hour after 10 min.": ' + JSON.stringify(early));
        }
        s.env.hunt_analyzer = clone(FIXTURE.hunt_analyzer);
        await pushEnvelope(page, s);
        const later = await page.evaluate(() => document.querySelector('[data-sec="rates"] .ha-stats').getClientRects().length > 0
          && document.querySelector('.ha-later').getClientRects().length === 0);
        if (!later) fails.push('HS-4 once the server sent rates, the per-hour rows did not come back');
        await page.keyboard.press('Escape');
        await wait(page, () => document.querySelector('[data-hs-win="settings"] input[data-float]'));
        await page.waitForTimeout(300);
        const boxes = await page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('input[data-float]')).map((c) => [c.getAttribute('data-float') + ':' + c.getAttribute('data-target'), c.checked])));
        if (boxes['bleed_badge:regular'] !== false || boxes['bleed_badge:boss'] !== true) fails.push('HS-5 the bleed count default is not off on monsters and on for bosses: ' + JSON.stringify(boxes));
        for (const id of FLOAT_IDS.filter((x) => x !== 'bleed_badge')) if (boxes[id + ':regular'] !== true || boxes[id + ':boss'] !== true) fails.push('HS-5 ' + id + ' is not on by default');
        if (shots) await page.screenshot({ path: join(shots, 'hunt-1440x900-free-settings.png') });
      } else fails.push('HS-4 the screen did not mount');
      await ctx.close();
    }

    if (run('HS-9', 'HS-10', 'HS-9b', 'HS-18', 'HS-10b')) { // HS-9 the Hunts window follows the server's hunt; HS-10 a hunt that is over keeps only its summary (Tyler 10-19)
      const { ctx, page, s, up } = await open();
      if (up) {
        const hunting = clone(s.env);
        for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete s.env[k];
        s.env.state = Object.assign({}, s.env.state, { active_kind: 'idle', active_id: null });
        await pushEnvelope(page, s);
        await page.keyboard.press('h');
        await wait(page, () => document.querySelector('[data-hs-win="hunts"] .hw-hunt-detail .hw-hunt-enter'));
        s.env = hunting;   // the server's answer to Enter: the hero is hunting
        await page.click('[data-hs-win="hunts"] .hw-hunt-detail .hw-hunt-enter');
        await page.waitForTimeout(900);
        await pushEnvelope(page, s);
        /* HS-9b (designer playtest 2026-10-24: the window stayed over the hunt and the first two cards were never seen):
           once the server says the hero is hunting, the Hunts window that sent the Enter closes; opened again, it stays. */
        if (!(await wait(page, () => !document.querySelector('[data-hs-win="hunts"]:not(.is-leaving)'), null, 4000))) fails.push('HS-9b the Hunts window stayed open over the hunt it entered');
        await page.keyboard.press('h');
        await wait(page, () => !/On the way/.test(document.querySelector('[data-hs-win="hunts"] .hh-intent-msg').textContent)
          && /Hunting in/.test(document.querySelector('[data-hs-win="hunts"] .hw-hunts-now').textContent));
        const w = await page.evaluate(() => ({ msg: document.querySelector('[data-hs-win="hunts"] .hh-intent-msg').textContent,
          now: document.querySelector('[data-hs-win="hunts"] .hw-hunts-now').textContent }));
        if (/Heading to/.test(w.msg) || !/^You're hunting /.test(w.now)) fails.push('HS-9 the Hunts window does not follow the server’s hunt: ' + JSON.stringify(w));
        /* HS-10: the server says the hunt is over: the top bar keeps the summary, never Leave hunt. Judged on a DEATH,
           the one ended hunt whose bar a player sees (v0.2.66 shell.js huntUp: an ordinary end opens its summary at
           once and the bar leaves with it; a death holds the summary back behind the death popup, followSummary). */
        const hunted = clone(s.env.hunt);
        s.env.hunt = Object.assign({}, s.env.hunt, { ended: true,
          session: Object.assign({}, s.env.hunt.session, { end_reason: 'died', phase: 'ended' }) });
        s.env.death_log = [{ id: 901, at: new Date().toISOString(), hunt: s.env.hunt.hunt_id, session: s.env.hunt.session_id, monster: null, xp: null, xp_lost: null }];
        await pushEnvelope(page, s);
        await wait(page, () => !!document.querySelector('[data-hs-win="death"]'), null, 4000);
        const bar = await page.evaluate(() => {
          const b = document.querySelector('.ht-bar');
          const shown = (q) => { const n = b && b.querySelector(q); return !!n && n.getClientRects().length > 0; };
          return b ? { death: !!document.querySelector('[data-hs-win="death"]'), summaryWin: !!document.querySelector('[data-hs-win="hunt-summary"]'),
            leave: shown('[data-hs-act="leave"]'), details: shown('[data-hs-act="details"]'), summary: shown('[data-hs-act="summary"]'),
            ground: b.querySelector('.ht-ground').textContent } : null;
        });
        if (!bar) fails.push('HS-10 a death ends the hunt and the top bar is gone (its Summary is the way back while the death popup holds the summary)');
        else if (!bar.death || bar.summaryWin || bar.leave || bar.details || !bar.summary) fails.push('HS-10 a hunt that is over still offers more than its summary: ' + JSON.stringify(bar));
        /* ...and names the hunt as the LAST one: the hero is in town (core-loop play 2026-10-30: "Wickstead" over Havora). */
        else if (!/^Last hunt: \S/.test(bar.ground)) fails.push('HS-10 a hunt that is over is named as if the hero were there: ' + JSON.stringify(bar.ground));
        s.env.hunt = hunted;
        delete s.env.death_log;
        /* HS-18 the rate that applies NOW: a hunt that is over no longer fights, so its in-fight regen is gone from the hub. */
        /* the hub stays with the bar (shown in town too: hud-widgets.js action-bar `when: 'always'`), so a missing hub is a
           rule's red, never a harness throw (v0.2.46 run 40171591445: "the bar hides in town" read null here) */
        const overRg = await page.evaluate(() => ['[data-r="hp"]', '[data-r="mana"]'].map((q) => { const n = document.querySelector(q); return n ? n.textContent : null; }));
        if (overRg.includes(null)) fails.push('HS-18 the bar’s hub is gone once the hunt is over: ' + JSON.stringify(overRg));
        else if (overRg.join('') !== '') fails.push('HS-18 the hub still shows the hunt’s regen once it is over: ' + JSON.stringify(overRg));
        s.env.hunt = Object.assign({}, s.env.hunt, { ended: false });
        await pushEnvelope(page, s);
        const live = await page.evaluate(() => { const n = document.querySelector('.ht-bar [data-hs-act="leave"]'); return !!n && n.getClientRects().length > 0; });
        if (!live) fails.push('HS-10 a running hunt shows no Leave hunt');
        const liveName = await page.evaluate(() => document.querySelector('.ht-bar .ht-ground').textContent);
        if (/Last hunt/.test(liveName)) fails.push('HS-10 a running hunt is named as the last one: ' + JSON.stringify(liveName));
        /* HS-10b (visual gate v0.2.23 P1): the tutorial card of a hunting hero stands clear of the top bar (on the desktop in the
           left column since audit 2026-11-15 F1, hud-room.js dockCoach) and never covers it (Leave hunt is what the Cash in card points at); with a window open there is no card at all. */
        s.env.state = Object.assign({}, s.env.state, { level_xp: 0 });
        await pushEnvelope(page, s);
        const withWin = await page.evaluate(() => document.querySelectorAll('.hs-pointer').length);
        if (withWin) fails.push('HS-10b the tutorial card is drawn over an open window (' + withWin + ')');
        for (let i = 0; i < 4 && await page.$('[data-hs-win] [data-hs-close]'); i++) {
          /* A Close something else lies over is a player who cannot shut the window: a named fail, never a harness timeout. */
          const shut = await page.click('[data-hs-win] [data-hs-close]', { timeout: 3000 }).then(() => true, (e) => String(e.message || e).split('\n').find((l) => /intercepts/.test(l)) || 'unclickable');
          if (shut !== true) { fails.push('HS-10b an open window\'s Close cannot be pressed: ' + shut.trim()); break; }
          await page.waitForTimeout(300);
        }
        await wait(page, () => !document.querySelector('[data-hs-win]'));
        await pushEnvelope(page, s);
        await wait(page, () => document.querySelectorAll('.hs-pointer').length === 1);
        const geo = await page.evaluate(() => {
          const ps = Array.from(document.querySelectorAll('.hs-pointer'));
          const b = document.querySelector('.ht-bar');
          if (!b) return { err: 'no bar' };
          const r = b.getBoundingClientRect();
          const hit = ps.filter((p) => { const q = p.getBoundingClientRect(); return q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; });
          return { n: ps.length, hit: hit.length, inBar: ps.filter((p) => p.closest('.hs-launchers')).length, wins: Array.from(document.querySelectorAll('[data-hs-win]')).map((w) => w.getAttribute('data-hs-win')) };
        });
        if (geo.err || geo.n !== 1 || geo.hit || geo.inBar) fails.push('HS-10b the tutorial card must be one box under the hunt bar, clear of it: ' + JSON.stringify(geo));
      } else fails.push('HS-9 the screen did not mount');
      await ctx.close();
    }

    if (run('HS-15')) { // HS-15 LEAVE HUNT COUNTS DOWN TO THE SERVER'S CLOSE (live v0.2.20 "very buggy and delayed";
      // Tyler 10-20: "a countdown so they know it's not just stuck")
      /* ON THE PINNED CLOCK (2026-10-21, P1): this rule is about time, so the page's clock is paused once the
         screen is up and moves only through drive(); the stub's server clock is that same virtual time three
         hours ahead. Every number below is derived from it, so a loaded box (a reload taking 5 s, an answer
         taking 2 s) changes nothing the rule sees. The old wall-clock rule lost 3-5 s to a slow reload and read
         an empty line (the countdown had run out) or a "Leaving in 7s". */
      const SKEW = 3 * 3600000;
      const LEAVE_IN = 5500;
      let leaveAt = null, clockOf = null;
      const { ctx, page, s, errors, up } = await open({ clock: true, init: serverClockAtReceipt(SKEW), prep: (sc, pg) => {
        clockOf = CLOCKS.get(pg);
        sc.clock = () => (clockOf.paused ? clockOf.now : Date.now()) + SKEW;
        /* the live view's start-point asks wait for a first boundary an hour off, so only the ordinary
           poll and the leave's own close ask */
        sc.env.hunt = Object.assign({}, sc.env.hunt, { session: Object.assign({}, sc.env.hunt.session, { hunt_from: new Date(sc.clock() + 3600000).toISOString() }) });
        sc.onLeave = () => {
          if (leaveAt === null) leaveAt = sc.clock() + LEAVE_IN;
          /* every settle asked from the answer on is slow (held): the number must not wait for any of them */
          sc.holdAccrue = true;
          const session = Object.assign({}, sc.env.hunt.session, { id: sc.env.hunt.session_id, leave_at: new Date(leaveAt).toISOString(), phase: 'leaving' });
          sc.env.hunt = Object.assign({}, sc.env.hunt, { session });
          /* the server's answer: the session it set leave_at on (hr_hunt_leave -> hr_hunt_view) */
          return { ok: true, pending: true, session };
        };
        /* the hunter's settle closes it once the server's clock is past leave_at (hunt-settle.js: a pending leave is never held back) */
        sc.onAccrue = () => {
          if (leaveAt === null || sc.clock() < leaveAt || sc.env.hunt.ended) return;
          sc.closedAt = clockOf.now + SKEW;
          sc.env.hunt = Object.assign({}, sc.env.hunt, { ended: true, session: Object.assign({}, sc.env.hunt.session, { leave_at: null, phase: 'ended', ended_at: new Date(leaveAt).toISOString(), end_reason: 'left' }) });
          sc.env.state = Object.assign({}, sc.env.state, { active_kind: 'idle', active_id: null });
        };
      } });
      if (up) {
        const label = () => page.evaluate(() => { const b = document.querySelector('.ht-bar [data-hs-act="leave"]'); const l = document.querySelector('.ht-bar .ht-leaving');
          return b && l ? { t: l.textContent, line: l.getClientRects().length > 0, off: b.disabled, shown: b.getClientRects().length > 0,
            px: parseFloat(getComputedStyle(l).fontSize), gold: getComputedStyle(l).color === getComputedStyle(document.querySelector('.ht-ground')).color, next: l.nextElementSibling === b } : null; });
        const counting = () => { const l = document.querySelector('.ht-bar .ht-leaving'); return !!l && l.getClientRects().length > 0 && /^Leaving in \d+ s$/.test(l.textContent); };
        const n = (x) => Number(((x && x.t) || '').replace(/\D+/g, '')) || 0;
        /* What the line must read now: ceil(seconds to leave_at) on the server's clock (hunt-leave.js), which the
           page measures from its answers, so it may run up to one step (50 ms) behind ours. */
        const due = () => { const left = leaveAt - (clockOf.now + SKEW); return [Math.ceil(left / 1000), Math.ceil((left + 100) / 1000)]; };
        const reads = (x, want) => !!x && want.includes(n(x)) && /^Leaving in \d+ s$/.test(x.t);
        const press = () => page.evaluate(() => { const b = document.querySelector('.ht-bar [data-hs-act="leave"]'); if (b) b.click(); });
        await pauseClock(page);
        /* IT ASKS FIRST, as Backspace does (a leave can't be taken back): the button says so, nothing is sent, and unanswered for 10 s it reads Leave again */
        const word = () => page.evaluate(() => { const b = document.querySelector('.ht-bar [data-hs-act="leave"]'); return b.innerText.replace(/\s+/g, ' ').trim().toLowerCase() + '/' + b.disabled; });
        await press();
        const ask1 = await word(), sent1 = s.sent('hr_hunt_leave').length;
        await drive(page, { maxMs: 10300 });
        const ask2 = await word();
        if (ask1 !== 'press again to leave/false' || sent1 || !/^leave( hunt)?\/false$/.test(ask2) || s.sent('hr_hunt_leave').length) fails.push('HS-15 one press of Leave hunt does not ask and let go: ' + JSON.stringify([ask1, sent1, ask2, s.sent('hr_hunt_leave').length]));
        await press();
        await press();
        const t0 = clockOf.now;
        const flight = await label();
        await press();   // a second press while it pends
        if (!flight || flight.t !== 'Leaving…' || !flight.line || !flight.off) fails.push('HS-15 the press does not answer at once with Leaving… beside an off button: ' + JSON.stringify(flight));
        /* NO WORDLESS GAP: a number within 1.5 s of the press (page time), while the settle after it is still out */
        await until(() => s.leaveAnswered);
        const quick = await drive(page, { maxMs: 1500, pred: counting });
        if (!quick.ok) fails.push('HS-15 no number within 1.5 s of the press while the settle after it is out: ' + JSON.stringify(await label()));
        const a = await label();
        const wantA = due();
        if (!reads(a, wantA) || !a.off) fails.push('HS-15 the line does not count down to the server’s leave_at (want Leaving in ' + wantA.join(' or ') + 's, ' + (clockOf.now - t0) + ' ms after the press): ' + JSON.stringify(a));
        else if (!(a.px >= 12) || !a.gold || !a.next) fails.push('HS-15 the countdown is not gold label text >= 12 px right beside Leave hunt: ' + JSON.stringify(a));
        await drive(page, { maxMs: 1300 });
        const b = await label();
        const wantB = due();
        if (!reads(b, wantB) || !(n(b) < n(a))) fails.push('HS-15 the countdown does not tick (1.3 s later want ' + wantB.join(' or ') + 's): ' + JSON.stringify([a, b]));
        if (await page.$('.ht-bar [data-hs-act="leave"]:not([disabled])')) fails.push('HS-15 Leave hunt is pressable again while the leave pends');
        s.release('accrue');
        /* RELOAD during the wait: the same countdown, from the server's leave_at (the clock stays pinned) */
        await page.reload({ waitUntil: 'load' });
        const mounted = await drive(page, { maxMs: 4000, pred: () => !!document.querySelector('[data-app="play"][data-slot="0"], .hb-bar') });
        if (mounted.ok && await page.$('[data-app="play"][data-slot="0"]')) await page.evaluate(() => document.querySelector('[data-app="play"][data-slot="0"]').click());
        const back = await drive(page, { maxMs: 2000, pred: counting });
        const r = await label();
        const wantR = due();
        if (!back.ok || !reads(r, wantR) || !(n(r) >= 1 && n(r) <= n(b)) || !r.off) fails.push('HS-15 a reload during the leave lost its countdown (want ' + wantR.join(' or ') + 's): ' + JSON.stringify([b, r]));
        const leaves = s.sent('hr_hunt_leave').length;
        if (leaves !== 1) fails.push('HS-15 the leave was sent ' + leaves + ' times (want once)');
        /* THE CLOSE: asked a hair after leave_at, the hunt ends on screen, back in town; every line seen on the
           way is a whole number of seconds >= 1 or "Leaving now…" */
        const seen = new Set();
        /* ended on screen: Leave hunt HIDDEN (its own flag: with the summary open the whole bar is off, so its rects prove nothing), and the summary in reach (its window, opened by itself, takes the bar with it) */
        const done = () => { const bar = document.querySelector('.ht-bar'); const l = bar && bar.querySelector('[data-hs-act="leave"]');
          const win = !!document.querySelector('[data-hs-win="hunt-summary"]:not(.is-leaving)');
          return (!l || l.hidden) && (win || !!(bar && bar.querySelector('[data-hs-act="summary"]').getClientRects().length > 0)); };
        const end = await drive(page, { maxMs: LEAVE_IN + 4000, pred: done, onStep: async () => { const x = await label(); if (x && x.line) seen.add(x.t); } });
        const lineUp = await page.evaluate(() => { const l = document.querySelector('.ht-bar .ht-leaving'); return !!l && l.getClientRects().length > 0; });
        const lag = s.closedAt && leaveAt !== null ? s.closedAt - leaveAt : null;
        if (!end.ok) fails.push('HS-15 the hunt never ended on screen after leave_at: ' + JSON.stringify(await label()));
        else if (lag === null || lag > 1500) fails.push('HS-15 the close was asked ' + lag + ' ms after leave_at (want within 1.5 s)');
        const odd = [...seen].filter((x) => !/^Leaving in [1-9]\d* s$|^Leaving now…$/.test(x));
        if (odd.length) fails.push('HS-15 the countdown showed ' + JSON.stringify(odd) + ' on its way to the close');
        if (lineUp) fails.push('HS-15 the leaving line stays up after the hunt ended');
        if (errors.length) fails.push('HS-15 console errors: ' + errors.slice(0, 3).join(' | '));
      } else fails.push('HS-15 the screen did not mount');
      await ctx.close();
    }

    if (run('HS-16')) { // HS-16 PAST leave_at: "Leaving now…"; still open a while later: a plain still-processing line, still asked
      let iso = null;
      const { ctx, page, s, errors, up } = await open({ prep: (sc) => {
        sc.clock = () => Date.now();
        iso = (ago) => new Date(sc.clock() - ago).toISOString();
        /* a reload into a leave whose leave_at passed 3 s ago and whose close has not landed */
        /* leave_at is stamped when the page first reads it, not at prep: a slow runner's page load (13 s+ on CI) otherwise ate the 16.4 s 'now' window */
        let at = null;
        const session = Object.assign({}, sc.env.hunt.session, { phase: 'leaving' });
        Object.defineProperty(session, 'leave_at', { enumerable: true, configurable: true, get: () => (at = at || iso(3000)) });
        sc.env.hunt = Object.assign({}, sc.env.hunt, { session });
      } });
      if (up) {
        const line = () => page.evaluate(() => { const l = document.querySelector('.ht-bar .ht-leaving'); const b = document.querySelector('.ht-bar [data-hs-act="leave"]');
          return l && b ? { t: l.getClientRects().length > 0 ? l.textContent : null, off: b.disabled } : null; });
        const reads = (t) => wait(page, (x) => { const l = document.querySelector('.ht-bar .ht-leaving'); return !!l && l.getClientRects().length > 0 && l.textContent === x; }, t);
        if (!(await reads('Leaving now…'))) fails.push('HS-16 a leave past its leave_at does not read "Leaving now…": ' + JSON.stringify(await line()));
        /* the server's leave_at is now long past (the close is late): the line says so, plainly */
        const asked = s.sent('hr-accrue').length;
        s.env.hunt = Object.assign({}, s.env.hunt, { session: Object.assign({}, s.env.hunt.session, { leave_at: iso(20000) }) });
        if (!(await reads('Still leaving…'))) fails.push('HS-16 a late close never says it is still being processed: ' + JSON.stringify(await line()));
        const l = await line();
        if (!l || !l.off) fails.push('HS-16 Leave hunt is pressable while the late leave is processed: ' + JSON.stringify(l));
        if (!(await until(() => s.sent('hr-accrue').length > asked))) fails.push('HS-16 the late close is not asked again');
        if (errors.length) fails.push('HS-16 console errors: ' + errors.slice(0, 3).join(' | '));
      } else fails.push('HS-16 the screen did not mount');
      await ctx.close();
    }

    if (run('HS-30', 'HS-31')) { // HS-30 A TRAINING SESSION'S HUNT BAR SAYS WHAT IS HAPPENING; HS-31 ITS ANALYZER SHOWS TRAINING, NEVER HUNTING ZEROS
      /* lane/a-training-display (lane/a-training-words, left over): at the yard the bar read "Training Yard 00:20:13 ... Leave hunt", the
         hero's tab "Hunting in Training Yard", and the analyzer "Monsters killed 0, Level XP 0, Gold 0". Every figure is the server's
         `training` section (src/session/training-sections.js) and `skill_levels`; the time left is its start plus its longest run. */
      let iso = null;
      const { ctx, page, s, errors, up } = await open({ prep: (sc) => { sc.clock = () => Date.now(); iso = (ago) => new Date(sc.clock() - ago).toISOString(); } });
      if (up) {
        s.env.hunt = Object.assign({}, s.env.hunt, { hunt_id: 'training_yard_melee', session: Object.assign({}, s.env.hunt.session, { hours_limit: 2 }) });   // 340 gp at 170 an hour
        s.env.state = Object.assign({}, s.env.state, { active_kind: 'combat', active_id: 'training_yard_melee' });
        s.env.skills = Object.assign({}, s.env.skills, { melee: { xp: skillXpForLevel('melee', 20) + 1000, level: 20 } });   // the server's skill_levels follow (_server-level.mjs)
        s.env.training = { skills: ['melee', 'ranged', 'magic', 'defense'], max_hours: 12,
          quotes: [{ skill: 'melee', level: 20, fee_h: 170, xp_h: 30000, hours_to_next: 1 }],
          run: { skill: 'melee', where: 'yard', since: iso(20 * 60000), fee_h: 170, paid: 340, boosted: false, boost_ms: 0 },
          last_stop: null, rate: { xp_h: 30000, xp_h_item: 60000, boost_pm: 2000, min_level: 10, level: 20 }, gear: [], offers: [], shop: { on: false, today: 0, max: 10 } };
        await pushEnvelope(page, s);
        const read = () => page.evaluate(() => {
          const shown = (n) => !!n && n.getClientRects().length > 0;
          const q = (sel) => document.querySelector(sel);
          const b = q('.ht-bar');
          const an = q('.ha-analyzer');
          return {
            ground: b && b.querySelector('.ht-ground').textContent, clock: b && b.querySelector('.ht-clock').textContent,
            fee: b && shown(b.querySelector('.ht-fee')) ? b.querySelector('.ht-fee').textContent : null,
            leave: b && (b.querySelector('[data-hs-act="leave"]').innerText || '').trim(),
            tab: (q('.char-tab[data-slot="0"] .char-tab-doing') || {}).textContent || null,
            train: an && shown(an.querySelector('.ha-train')) ? an.querySelector('.ha-train').innerText.replace(/\s+/g, ' ').trim() : null,
            huntRows: an ? ['[data-sec="totals"]', '.ha-tabs'].filter((sel) => shown(an.querySelector(sel))) : null,
          };
        });
        const ok = await wait(page, () => /^Training Melee/.test(document.querySelector('.ht-bar .ht-ground').textContent), null, 4000);
        const r = await read();
        if (!ok || r.ground !== 'Training Melee at the Training Yard' || !/^0?1:(39:\d\d|40:00) left$/.test(r.clock) || r.fee !== '170 gp/h'
          || r.leave !== 'Stop training' || r.tab !== 'Training Melee at the Training Yard') {
          fails.push('HS-30 a training session\'s hunt bar does not say what is happening (want "Training Melee at the Training Yard", the two paid hours less 20 minutes, 170 gp/h, Stop training): ' + JSON.stringify(r));
        }
        if (!r.train || !/Melee level 20/.test(r.train) || !/Melee XP per hour 30,000/.test(r.train) || !/Fee per hour 170 gp/.test(r.train)
          || !/Paid so far 340 gp/.test(r.train) || !r.huntRows || r.huntRows.length) {
          fails.push('HS-31 a training session\'s analyzer shows hunting rows, or not the server\'s training figures: ' + JSON.stringify(r));
        }
        if (errors.length) fails.push('HS-30 console errors: ' + errors.slice(0, 3).join(' | '));
      } else fails.push('HS-30 the screen did not mount');
      await ctx.close();
    }

    if (run('HS-13', 'HS-28')) { // HS-13 no two hunt panels overlap at 1440x900 or on a narrower desktop (Tyler 10-19)
      /* Below the fold width the analyzer and the Tally start folded (HS-28); this player opened them (residue hudLayout), so the
         narrow passes still have open edge panels for the hunt bar to slide or step clear of. */
      const { ctx, page, up } = await open({ prep: (s) => { s.env.client_state = { hudLayout: { desktop: { analyzer: { folded: false }, tally: { folded: false } } } }; } });
      if (up) {
        const overlaps = () => page.evaluate(() => {
          const els = Array.from(document.querySelectorAll('[data-hs-hud="world"] [data-hs-widget]')).map((e) => [e.getAttribute('data-hs-widget'), e.getBoundingClientRect()]);
          const out = [];
          for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
            const [a, p] = els[i], [b, q] = els[j];
            if (p.width && q.width && p.left < q.right - 1 && p.right > q.left + 1 && p.top < q.bottom - 1 && p.bottom > q.top + 1) out.push(a + ' x ' + b);
          }
          return out;
        });
        /* layout settles on its own schedule (a resize, a docked window): read once it has, or after LOAD_MS */
        const settled = async () => { for (const end = Date.now() + LOAD_MS; ;) { const o = await overlaps(); if (!o.length || Date.now() > end) return o; await sleep(100); } };
        const bare = await settled();
        if (bare.length) fails.push('HS-13 hunt panels overlap with no window open: ' + bare.join(', '));
        /* A window floats over the World and never narrows it (Tyler 10-19), so the row that is too
           narrow comes from the screen: a narrow desktop makes the edge panels step below the bar. */
        /* 760 wide: the hunt bar has no room to slide beside the panels, so only the step keeps them apart. */
        for (const vp of [{ width: 1100, height: 800 }, { width: 1024, height: 700 }, { width: 760, height: 700 }]) {
          await page.setViewportSize(vp);
          await page.waitForTimeout(500);
          const narrow = await settled();
          if (narrow.length) fails.push('HS-13 hunt panels overlap at ' + vp.width + 'x' + vp.height + ': ' + narrow.join(', '));
        }
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.waitForTimeout(400);
        await page.keyboard.press('Enter');
        await wait(page, () => document.querySelector('[data-hs-win="chat"]'));
        await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
        await page.waitForTimeout(400);
        const docked = await settled();
        if (docked.length) fails.push('HS-13 hunt panels overlap with the chat window docked: ' + docked.join(', '));
      } else fails.push('HS-13 the screen did not mount');
      await ctx.close();
    }

    if (run('HS-28')) for (const vp of [{ width: 1024, height: 768 }, { width: 1440, height: 900 }]) { // HS-28 THE FIGHT STAYS CLEAR AT 1024x768
      // (designer re-read 2026-11-11: the Party card, the analyzer and the Tally hid the fight). A lone hero holding a kill task:
      // below the fold width (tokens.css --hud-fold-below) the analyzer, the Tally and the Party panel start folded to their
      // titles, so no widget crosses the centre two thirds (both ways) of the playfield, the World between the hunt bar's foot
      // and the action bar's top; Hunt details opens the folded analyzer. At 1440x900 (CONTROL: the fold is the narrow screen's,
      // not everyone's) the three start open. The coach card has its own clock (it rests to its title, launcher.js restsNow).
      const tag = vp.width + 'x' + vp.height, narrow = vp.width < 1280;
      const { ctx, page, up } = await open({ viewport: vp, heroes: 1, prep: (sv) => {
        sv.env.party = Object.assign({}, sv.env.party, { members: [sv.env.party.members[0]] });
        /* two held: ONE task on this ground is the hunt bar's line and the Tally stands quiet (tally-hud.js tallyInBar, lane/first-minute) */
        sv.env.tally = { held: [{ place: 1, task: 'cellar_giant_rats', hunt: sv.env.hunt.hunt_id, monster: 'rat', kills: 4, target: 120, keep: false, done: false },
          { place: 2, task: 'thicket_gray_wolves', hunt: 'meadowbrook_thicket', monster: 'gray_wolf', kills: 0, target: 45, keep: false, done: false }],
          paid_today: 0, per_day: 3, held_max: 3, order: [], recent: [] };
      } });
      if (up) {
        const read = () => page.evaluate(() => {
          const R = (e) => { const r = e && e.getBoundingClientRect(); return r && r.width > 0 && r.height > 0 ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
          const w = (id) => document.querySelector('[data-hs-widget="' + id + '"]');
          const scene = R(document.querySelector('.world-stage canvas')), bar = R(w('hunt-topbar')), act = R(w('action-bar'));
          const folded = {}, cross = [];
          for (const id of ['party', 'analyzer', 'tally']) folded[id] = w(id) ? w(id).classList.contains('is-folded') : null;
          if (!scene || !bar || !act) return { folded, cross, field: null };
          const top = bar.b, bot = act.t, f = { l: scene.l + (scene.r - scene.l) / 6, r: scene.r - (scene.r - scene.l) / 6, t: top + (bot - top) / 6, b: bot - (bot - top) / 6 };
          for (const e of document.querySelectorAll('[data-hs-widget]')) {
            const id = e.getAttribute('data-hs-widget'), r = R(e);
            /* an empty box (the alerts' stack with no alert) paints nothing */
            if (id === 'hunt-topbar' || id === 'action-bar' || !r || getComputedStyle(e).display === 'none' || !e.textContent.trim()) continue;
            if (r.l < f.r && r.r > f.l && r.t < f.b && r.b > f.t) cross.push(id + ' ' + JSON.stringify([r.l, r.t, r.r, r.b].map(Math.round)));
          }
          return { folded, cross, field: [f.l, f.t, f.r, f.b].map(Math.round) };
        });
        /* placement settles over a few frames (a fold resizes the widget, the stack follows): read once it has */
        let got = await read();
        for (const end = Date.now() + LOAD_MS; Date.now() < end && (got.folded.tally === null || (narrow && got.cross.length)); got = await read()) await sleep(100);
        if (got.folded.tally === null) fails.push('HS-28 [' + tag + '] CONTROL: the held task put no Tally on screen');
        if (!got.field) fails.push('HS-28 [' + tag + '] no World, hunt bar or action bar to measure');
        const want = narrow ? true : false;
        for (const id of ['party', 'analyzer', 'tally']) if (got.folded[id] !== want) fails.push('HS-28 [' + tag + '] the ' + id + ' starts ' + (got.folded[id] ? 'folded' : 'open') + ' (want ' + (want ? 'folded' : 'open') + ')');
        if (narrow && got.cross.length) fails.push('HS-28 [' + tag + '] widgets cross the centre of the fight ' + JSON.stringify(got.field) + ': ' + got.cross.join(', '));
        if (narrow) {
          /* folded, the Tally's title still says the server's count */
          const sum = await page.evaluate(() => { const e = document.querySelector('[data-hs-widget="tally"] .hs-tally-sum'); return e && e.getClientRects().length ? e.textContent : null; });
          if (sum !== '4/120') fails.push('HS-28 [' + tag + '] the folded Tally\'s title reads ' + JSON.stringify(sum) + ' (want the server\'s 4/120)');
          await page.click('.ht-bar [data-hs-act="details"]');
          const opened = await wait(page, () => { const a = document.querySelector('[data-hs-widget="analyzer"]'); return !!a && !a.classList.contains('is-folded'); }, null, 4000);
          if (!opened) fails.push('HS-28 [' + tag + '] Hunt details did not open the folded analyzer');
        }
        if (shots) await page.screenshot({ path: join(shots, 'hunt-' + tag + '-alone.png') });
      } else fails.push('HS-28 [' + tag + '] the screen did not mount');
      await ctx.close();
    }

    if (run('HS-26')) for (const vp of [{ width: 1920, height: 1080 }, { width: 1440, height: 900 }, { width: 922, height: 423 }]) { // HS-26 a docked window never covers the analyzer (r11)
      const phone = vp.width < 1000, tag = vp.width + 'x' + vp.height;
      /* The phone hides the analyzer by default: this player shows it (a display preference, residue hudLayout). */
      const { ctx, page, up } = await open({ viewport: vp, prep: (s) => { if (phone) s.env.client_state = { hudLayout: { phone: { analyzer: { visible: true } } } }; } });
      if (up && await wait(page, () => document.querySelector('[data-hs-hud="world"] [data-hs-widget="analyzer"]'))) {
        const cover = () => page.evaluate(() => {
          const an = document.querySelector('[data-hs-hud="world"] [data-hs-widget="analyzer"]');
          const a = an.getBoundingClientRect();
          const shown = getComputedStyle(an).visibility !== 'hidden';
          const wins = Array.from(document.querySelectorAll('.hs-win:not(.is-leaving):not(.is-floating):not(.is-modal)'));
          const hits = shown ? wins.filter((w) => { const q = w.getBoundingClientRect(); return a.left < q.right - 1 && a.right > q.left + 1 && a.top < q.bottom - 1 && a.bottom > q.top + 1; }) : [];
          return { shown, n: wins.length, hits: hits.map((w) => w.getAttribute('data-hs-win')) };
        });
        /* The analyzer moves, the World does not (Tyler 10-19): opening the windows publishes no new camera inset. */
        await page.evaluate(() => { window.__insets = []; window.addEventListener('hearthrise:shell-inset', (e) => window.__insets.push(JSON.stringify(e.detail))); });
        /* The chat opens at its home, bottom-left, standing above the bar where its column crosses it (never over it).
           Its planted defects live in chat-social CW-7 (the same rule, mutation-proved there; the shards here are full). */
        if (!phone) {
          await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
          await page.keyboard.press('Enter');
          await wait(page, () => document.querySelector('[data-hs-win="chat"]:not(.is-entering)'));
          await page.waitForTimeout(300);
          const chat = await page.evaluate(() => { const w = document.querySelector('[data-hs-win="chat"]'), b = document.querySelector('.hb-bar');
            if (!w || !b) return null; const q = w.getBoundingClientRect(), r = b.getBoundingClientRect();
            return { left: q.left < innerWidth / 2, low: q.bottom > innerHeight / 2, over: q.left < r.right && r.left < q.right && q.top < r.bottom && r.top < q.bottom }; });
          if (!chat || !chat.left || !chat.low || chat.over) fails.push('HS-26 at ' + tag + ' the chat does not open bottom-left clear of the bar: ' + JSON.stringify(chat));
          await page.keyboard.press('Escape');
          await wait(page, () => !document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'));
        }
        /* (the 1920 "moves beside" case was Gathering, 440 wide; the Work board is 760 and lies over the dock, so no row beside it clears the
           fight at 1920 and the analyzer rightly waits hidden: the Shop, 480, is the narrow docked window that leaves the room) */
        for (const [key, id] of [['v', 'shop'], ['g', 'skills-trade'], ['c', 'character']]) {
          await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
          await page.keyboard.press(key);
          await wait(page, (w) => document.querySelector('[data-hs-win="' + w + '"]:not(.is-entering)'), id);
          await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
          let r;
          for (const end = Date.now() + LOAD_MS; ;) { r = await cover(); if ((r.n && !r.hits.length) || Date.now() > end) break; await sleep(100); }
          if (!r.n) fails.push('HS-26 at ' + tag + ' no window docked after ' + key);
          if (r.hits.length) fails.push('HS-26 at ' + tag + ' the docked ' + r.hits.join(', ') + ' covers the analyzer');
          if (vp.width >= 1920 && id === 'shop' && !r.shown) fails.push('HS-26 at ' + tag + ' the analyzer hid with the Shop docked instead of moving beside it');
          if (shots) await page.screenshot({ path: join(shots, 'hunt-' + tag + '-docked-' + id + '.png') });
        }
        /* ...and a hidden analyzer waits only while the dock is wide: every window closed, it is drawn again */
        for (let k = 0; k < 4; k++) { await page.evaluate(() => { const c = document.querySelector('.hs-win:not(.is-leaving):not(.is-floating):not(.is-modal) .hs-close'); if (c) c.click(); }); await sleep(250); }
        let back;
        for (const end = Date.now() + LOAD_MS; ;) { back = await cover(); if ((!back.n && back.shown) || Date.now() > end) break; await sleep(100); }
        if (back.n) fails.push('HS-26 at ' + tag + ' CONTROL: Escape left ' + back.n + ' window(s) docked');
        else if (!back.shown) fails.push('HS-26 at ' + tag + ' the analyzer stays hidden with every window closed');
        const insets = await page.evaluate(() => window.__insets);
        /* Desktop only: the phone sheet hides the top bar's ground name (hunt.css), which moved the inset before r11 too. */
        if (!phone && insets.length) fails.push('HS-26 at ' + tag + ' docking a window moved the camera inset: ' + insets.slice(0, 2).join(' -> '));
      } else fails.push('HS-26 the analyzer did not mount at ' + tag);
      await ctx.close();
    }

    if (run('HS-7', 'HS-3')) { // HS-7 Configure action: a bar slot opens it centred; registry pickers; one whole-bar intent; off until confirmed; refusals inline
      const { ctx, page, s, up } = await open();
      if (up) {
        await page.click('.hb-socket[data-slot="2"]');
        const opened = await wait(page, () => { const f = document.querySelector('[data-hs-win="configure-action"].is-modal .ca'); return f && !f.classList.contains('is-empty'); }, null);
        if (!opened) fails.push('HS-7 pressing a bar slot did not open Configure action as a centred modal');
        else {
          const picks = await page.evaluate(async () => {
            const reg = await import('/src/data/condition-metrics.js?v=0.1.0');
            const shown = Array.from(document.querySelectorAll('.ca-cond[data-cond="0"] [data-f="metric"] option')).map((o) => o.value);
            const win = document.querySelector('[data-hs-win="configure-action"]').getBoundingClientRect();
            const mid = Math.abs((win.left + win.width / 2) - window.innerWidth / 2);
            return { ok: JSON.stringify(shown) === JSON.stringify(reg.METRICS.map((m) => m.id)), shown, title: document.querySelector('.ca-rank').textContent,
              picked: (document.querySelector('.ca-runs .ca-row.is-on .ca-name') || {}).textContent, tab: (document.querySelector('.ca-tab[aria-selected="true"]') || {}).textContent, mid };
          });
          if (!picks.ok) fails.push('HS-7 the metric picker is not the registry: ' + picks.shown.join(','));
          if (!/^Slot 3, used after slot 2$/.test(picks.title)) fails.push('HS-7 the window opened on "' + picks.title + '", not slot 3');
          if (picks.picked !== 'Cooked Trout' || picks.tab !== 'Food & drink') fails.push('HS-7 the server’s action is not the picked choice on its tab: ' + picks.picked + ' / ' + picks.tab);
          /* AMMO HAS ITS OWN TAB (Tyler 2026-10-25): Spells | Food & drink | Ammo (Tyler 2026-11-08: the Runes tab merged into Spells,
             "why bother having a 'spells' and 'runes' section"); Food & drink lists food and drink only, and every shot is under Ammo. */
          const tabsOf = async () => page.evaluate(() => ({ tabs: Array.from(document.querySelectorAll('.ca-tab')).map((b) => b.textContent),
            runs: Array.from(document.querySelectorAll('.ca-runs .ca-run')).map((r) => r.getAttribute('data-run')) }));
          const onFood = await tabsOf();
          if (onFood.tabs.join('|') !== 'Spells|Food & drink|Ammo') fails.push('HS-7 the tabs read ' + onFood.tabs.join(' | '));
          if (onFood.runs.join() !== 'food,drink') fails.push('HS-7 the Food & drink tab lists the runs ' + JSON.stringify(onFood.runs) + ' (ammo mixed in?)');
          await page.click('.ca-tab[data-tab="ammo"]');
          await wait(page, () => document.querySelector('.ca-tab[data-tab="ammo"][aria-selected="true"]'), null);
          const onAmmo = await tabsOf();
          if (onAmmo.runs.join() !== 'ammo') fails.push('HS-7 the Ammo tab lists the runs ' + JSON.stringify(onAmmo.runs));
          await page.click('.ca-tab[data-tab="food"]');
          await wait(page, () => document.querySelector('.ca-tab[data-tab="food"][aria-selected="true"]'), null);
          if (picks.mid > 30) fails.push('HS-7 the modal is not centred (' + Math.round(picks.mid) + ' px off)');
          await page.selectOption('.ca-cond[data-cond="0"] [data-f="op"]', 'lt');
          await page.fill('.ca-cond[data-cond="0"] [data-f="value"]', '40');
          await page.dispatchEvent('.ca-cond[data-cond="0"] [data-f="value"]', 'change');
          /* the server saves slot 3's new test AT its answer, held while the in-flight state is read (as HS-3) */
          s.onOptions = (o) => { if (o.slots && o.slots[2]) s.env.hunt_settings.slots[2].conditions = o.slots[2].conditions; };
          const tipBefore = await page.evaluate(() => { const li = document.querySelector('.hb-socket[data-slot="2"]'); li.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); return document.querySelector('.hb-tip').textContent; });
          s.holdOptions = true;
          await page.click('.hc-foot [data-x="save"]');
          const mid = await page.evaluate(() => Array.from(document.querySelectorAll('.ca-form button, .ca-form select, .ca-form input')).every((b) => b.disabled));
          if (!mid) fails.push('HS-7 Configure action stayed on while its intent was in flight');
          /* ...as a plain sentence, the words Configure action uses (core-loop play 2026-10-30: "When My HP % below 50%.") */
          if (!/When my HP is at most 50%/.test(tipBefore)) fails.push('HS-7 the slot tooltip did not show the server’s setup in plain words: ' + tipBefore);
          await until(() => s.sent('hr_action_set_options').length >= 1);
          s.release('options');
          const sent = s.calls.filter((c) => c.name === 'hr_action_set_options').map((c) => c.body.p_opts);
          const sl = sent[0] && sent[0].slots;
          if (sent.length !== 1 || !Array.isArray(sl) || sl.length !== 20 || JSON.stringify(sl[2].conditions) !== '[{"metric":"self_hp_pct","op":"lt","value":40}]'
            || JSON.stringify(sl[0]) !== JSON.stringify({ action: FIXTURE.hunt_settings.slots[0].action, conditions: FIXTURE.hunt_settings.slots[0].conditions, join: 'and' })) {
            fails.push('HS-7 the save sent ' + JSON.stringify(sent).slice(0, 300));
          }
          const done = await wait(page, () => !document.querySelector('[data-hs-win="configure-action"]'), null);
          const tipAfter = await page.evaluate(() => { const li = document.querySelector('.hb-socket[data-slot="2"]'); li.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); return document.querySelector('.hb-tip').textContent; });
          if (!done || !/When my HP is below 40%/.test(tipAfter)) fails.push('HS-7 after the server confirmed, the slot did not show the server’s new test and close: ' + tipAfter);
          /* A refusal: shown inline on the condition the server names; the server's bar stays. */
          s.optionsReply = { ok: false, error: 'bad_value', slot: 0, condition: 0 };
          await page.click('.hb-slot[data-slot="0"]');
          await wait(page, () => document.querySelector('[data-hs-win="configure-action"] .ca-rank'), null);
          await page.click('.ca-add');
          await page.click('.hc-foot [data-x="save"]');
          const shown = await wait(page, () => document.querySelector('.ca-cond[data-cond="0"]').classList.contains('is-error')
            && document.querySelector('.ca-msg').textContent.length > 0, null);
          /* The refusal keeps the draft: the added condition is still there. */
          if (shown && (await page.$$eval('.ca-cond.is-on', (n) => n.length)) < 1) fails.push('HS-7 a refusal threw the draft away');
          if (!shown) fails.push('HS-7 a server validation error was not shown on its condition');
          if (shots) await page.screenshot({ path: join(shots, 'hunt-1440x900-configure-action.png') });
        }
      } else fails.push('HS-7 the screen did not mount');
      await ctx.close();
    }

    if (run('HS-23')) { // HS-23 THE HEAL WARNING (designer 2026-10-21, Andy died in the Sewer healing at 40%)
      const { ctx, page, s, up } = await open({ prep: (st) => { st.env.hunt.hunt_id = 'millrace_sewer'; } });
      if (up) {
        await page.click('.hb-socket[data-slot="2"]');
        await wait(page, () => document.querySelector('[data-hs-win="configure-action"] .ca-rank'), null);
        const warn = () => page.evaluate(() => { const w = document.querySelector('.ca-warn'); return w && w.getClientRects().length ? w.textContent : ''; });
        /* Cooked Trout at HP 50% or below of 220 = 110 HP: above the ground's biggest blow, nothing to say. */
        const safe = await warn();
        if (HS23_HARNESS) fails.push(HS23_HARNESS);
        await page.fill('.ca-cond[data-cond="0"] [data-f="value"]', String(HS23_PCT));
        await page.dispatchEvent('.ca-cond[data-cond="0"] [data-f="value"]', 'change');
        const shown = await warn();
        /* A monster's biggest hit is "Max Hit" wherever the game shows it (Tyler 2026-11-11). */
        /* Tyler 2026-11-14: "Max Hit {hit} · Your HP {hp}", then "Eat earlier" */
        /* (the dot as a reader and a copy get it: format.js sepHtml, glued to the part before, never a line's start or end) */
        const said = 'Max Hit ' + SEWER_BLOW.hit + ' · HP ' + HS23_AT + '\nEat earlier';
        if (safe !== '' || shown !== said) {
          fails.push('HS-23 the heal warning did not follow the threshold in a party of two: at 50% "' + safe + '", at 30% "' + shown + '"');
        }
        const footOn = () => page.evaluate(() => { const f = document.querySelector('.hp-foot'); return !!f && f.getClientRects().length > 0; });
        const twoFoot = await footOn();
        /* Alone the same: a lone hero walks the King's hall too (Tyler 2026-11-08: one difficulty for every group), so the warning stands. */
        s.env.party.members = [s.env.party.members[0]];
        await pushEnvelope(page, s);
        const solo = await warn();
        if (solo !== said) fails.push('HS-23 a lone hero (who meets the Rat King too) was not warned the same: "' + solo + '"');
        /* Who pays for what is said to a party, never to a hero alone (door panel 2026-11-04: "Costs are personal." under one name). */
        if (!twoFoot || (await footOn())) fails.push('HS-23 the party panel\'s supplies line: two heroes ' + twoFoot + ', one hero ' + (await footOn()));
      } else fails.push('HS-23 the screen did not mount on the Sewer');
      await ctx.close();
    }
    if (run('HS-23')) { // HS-23 at 922x423 (v0.2.24 visual gate): the warning is on screen with Save, never scrolled away. The phone sheet
      // keeps the sentence (and its warning, one line) above the only scrolling parts; the detail pane says it whole.
      const { ctx, page, up } = await open({ viewport: { width: 922, height: 423 }, prep: (st) => { st.env.hunt.hunt_id = 'millrace_sewer'; } });
      if (up) {
        await page.click('.hb-socket[data-slot="2"]');
        await wait(page, () => document.querySelector('[data-hs-win="configure-action"] .ca-rank'), null);
        await page.fill('.ca-cond[data-cond="0"] [data-f="value"]', String(HS23_PCT));
        await page.dispatchEvent('.ca-cond[data-cond="0"] [data-f="value"]', 'change');
        const seen = await page.evaluate(() => {
          const inView = (el) => { const r = el && el.getBoundingClientRect(); return !!r && r.width > 0 && r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth; };
          const w = document.querySelector('.ca-warn');
          const whole = document.querySelector('.ca-d-warn');
          return { warn: inView(w), save: inView(document.querySelector('.ca-foot [data-x="save"]')), text: w && w.textContent,
            whole: whole && whole.getClientRects().length ? whole.textContent : '' };
        });
        if (!seen.warn || !seen.save || !/Eat earlier$/.test(String(seen.text))) fails.push('HS-23 at 922x423 the heal warning is not in view with Save: ' + JSON.stringify(seen));
        if (seen.whole !== seen.text) fails.push('HS-23 at 922x423 the detail pane does not say the whole warning: ' + JSON.stringify(seen));
      } else fails.push('HS-23 the screen did not mount at 922x423');
      await ctx.close();
    }

    if (run('HS-19', 'HS-22')) { // HS-19 drag on the bar: onto an empty slot it moves; onto an action a menu (Swap / Insert / cancel); one intent per choice; the status line clears
      const { ctx, page, s, up } = await open({ clock: true });
      if (up) {
        const wire = (x) => (x ? { action: x.action, conditions: x.conditions, join: x.join || 'and' } : null);
        const base = Array.from({ length: 20 }, (_, i) => wire(FIXTURE.hunt_settings.slots[i]));
        const drag = (from, to) => page.evaluate(([f, t]) => {
          const dt = new DataTransfer();
          const a = document.querySelector('.hb-slot[data-slot="' + f + '"]'), b = document.querySelector('.hb-slot[data-slot="' + t + '"]');
          a.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
          b.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
          b.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
          a.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
        }, [from, to]);
        const sent = () => s.calls.filter((c) => c.name === 'hr_action_set_options').map((c) => c.body.p_opts.slots);
        const lastIs = async (label, want) => {
          await until(() => sent().length >= want.n);
          const all = sent();
          if (all.length !== want.n || JSON.stringify(all[all.length - 1]) !== JSON.stringify(want.bar)) fails.push('HS-19 ' + label + ' sent ' + String(JSON.stringify(all[all.length - 1])).slice(0, 400));
          const cleared = await wait(page, () => document.querySelector('.hb-plaque .hh-intent-msg').textContent === '', null);
          if (!cleared) fails.push('HS-19 the status line stayed after the server answered ' + label);
        };
        const menuOn = () => page.evaluate(() => document.querySelector('.hb-drop').classList.contains('is-on'));
        /* Onto an empty slot: it just moves there. */
        await drag(4, 7);
        if (await menuOn()) fails.push('HS-19 a drop onto an empty slot opened the menu');
        const moved = base.slice(); moved[7] = base[4]; moved[4] = null;
        await lastIs('a move onto an empty slot', { n: 1, bar: moved });
        /* Onto an action: the menu names the dragged action and the target; Escape cancels with no intent. */
        await drag(0, 2);
        const menu = await page.evaluate(() => ({ on: document.querySelector('.hb-drop').classList.contains('is-on'), title: document.querySelector('.hb-drop-t').textContent,
          swap: document.querySelector('.hb-drop [data-x="swap"]').textContent, insert: document.querySelector('.hb-drop [data-x="insert"]').textContent }));
        if (!menu.on || menu.title !== 'Power Strike' || menu.swap !== 'Swap with Cooked Trout' || menu.insert !== 'Insert here') fails.push('HS-19 the drop menu reads ' + JSON.stringify(menu));
        await page.keyboard.press('Escape');
        await page.waitForTimeout(400);
        if (await menuOn() || sent().length !== 1) fails.push('HS-19 Escape did not cancel the drop (menu or an intent left)');
        /* A press elsewhere cancels too. */
        await drag(0, 2);
        await page.mouse.click(700, 300);
        await page.waitForTimeout(300);
        if (await menuOn() || sent().length !== 1) fails.push('HS-19 a press away did not cancel the drop');
        /* Swap: exactly the two change places. */
        await drag(0, 2);
        /* the menu's Swap is the player's press: covered or off, that is HS-19's red, never a thrown harness (rehearsal 44866483507: under
           the HS-22 mutant the Chat pane lay over it and the 30 s click threw) */
        if (await menuOn()) await page.click('.hb-drop [data-x="swap"]', { timeout: 3000 }).catch((e) => fails.push('HS-19 the drop menu\'s Swap could not be pressed' + guardLines(e)));
        else fails.push('HS-19 the drop menu did not open for a swap');
        const swapped = base.slice(); swapped[0] = base[2]; swapped[2] = base[0];
        await lastIs('a swap', { n: 2, bar: swapped });
        /* Insert: the target and the slots after it shift one place, up to the first empty slot — never past it (slot 9 stays). */
        s.env.hunt_settings.slots[8] = { action: { type: 'ability', id: 'challenge' }, conditions: [], join: 'and', usable: true, mana: 0 };
        await pushEnvelope(page, s);
        base[8] = wire(s.env.hunt_settings.slots[8]);
        await drag(0, 2);
        if (await menuOn()) await page.click('.hb-drop [data-x="insert"]'); else fails.push('HS-19 the drop menu did not open for an insert');
        const ins = base.slice(); ins[0] = null; ins[2] = base[0]; ins[3] = base[2]; ins[4] = base[3]; ins[5] = base[4];
        await lastIs('an insert', { n: 3, bar: ins });
        /* Nothing moves before the server says so: in flight the slots keep the server's actions, and after an
           answer that leaves the server's bar as it was (this stub's hr_load still holds it) they still do. */
        const items = () => page.evaluate(() => Array.from(document.querySelectorAll('.hb-slot')).sort((a, b) => a.getAttribute('data-slot') - b.getAttribute('data-slot')).map((l) => l.getAttribute('data-item') || ''));
        const line = () => page.evaluate(() => document.querySelector('.hb-plaque .hh-intent-msg').textContent);
        const before = await items();
        await drag(0, 2);
        if (await menuOn()) await page.click('.hb-drop [data-x="swap"]'); else fails.push('HS-19 the drop menu did not open for the in-flight check');
        const mid = await items();
        const midLine = await line();
        if (JSON.stringify(mid) !== JSON.stringify(before)) fails.push('HS-19 the bar moved before the server answered: ' + JSON.stringify(mid.slice(0, 4)));
        if (midLine !== 'Moving it…') fails.push('HS-19 no in-flight line on a drop: ' + JSON.stringify(midLine));
        const sw = base.slice(); sw[0] = base[2]; sw[2] = base[0];
        await lastIs('the in-flight swap', { n: 4, bar: sw });
        if (JSON.stringify(await items()) !== JSON.stringify(before)) fails.push('HS-19 the bar shows a move the server’s bar does not hold');
        /* A refusal: the line says why (never stays on "Moving it…") and the bar is the server's. */
        s.optionsReply = { ok: false, error: 'rate_limited' };
        await drag(0, 2);
        if (await menuOn()) await page.click('.hb-drop [data-x="swap"]'); else fails.push('HS-19 the drop menu did not open for the refusal');
        const refused = await wait(page, () => /^Too many changes/.test(document.querySelector('.hb-plaque .hh-intent-msg').textContent), null);
        if (!refused) fails.push('HS-19 a refused drop left the line on ' + JSON.stringify(await line()));
        if (JSON.stringify(await items()) !== JSON.stringify(before)) fails.push('HS-19 a refused drop moved the bar');
        /* No answer at all: the line comes back after the bar's wait (data/hunt-hud.js BAR_ANSWER_MS) and the next drop is taken. */
        /* ON THE PINNED CLOCK (2026-10-21, P1): the save is held unanswered and the page's clock driven past
           the bar's wait, so the timeout is measured in page time, not a wall-clock race on a loaded box. */
        s.optionsReply = { ok: true };
        const BAR_MS = await page.evaluate(async () => (await import('/src/data/hunt-hud.js?v=0.1.0')).BAR_ANSWER_MS);
        await pauseClock(page);
        s.holdOptions = true;
        const nHeld = sent().length;
        await drag(0, 2);
        if (await menuOn()) await page.evaluate(() => document.querySelector('.hb-drop [data-x="swap"]').click()); else fails.push('HS-19 the drop menu did not open for the timeout');
        await until(() => sent().length > nHeld);
        const timedOut = (await drive(page, { maxMs: BAR_MS + 500, pred: () => /^I couldn't connect\. Try again\.$/.test(document.querySelector('.hb-plaque .hh-intent-msg').textContent) })).ok;
        if (!timedOut) fails.push('HS-19 a drop the server never answered left the line on ' + JSON.stringify(await line()));
        s.release('options');   // the late answer lands (its effect is the re-read, like any other)
        await resumeClock(page);
        await until(() => CLOCKS.get(page).out.size === 0);
        await page.evaluate(() => new Promise((ok) => setTimeout(ok, 0)));
        const n0 = sent().length;
        await drag(0, 2);
        if (await menuOn()) await page.click('.hb-drop [data-x="swap"]');
        await until(() => sent().length > n0);
        if (sent().length !== n0 + 1) fails.push('HS-19 after a timeout the next drop sent nothing (still pending)');
        await wait(page, () => document.querySelector('.hb-plaque .hh-intent-msg').textContent === '', null);
        if (shots) { await drag(0, 2); await page.screenshot({ path: join(shots, 'hunt-1440x900-drop-menu.png') }); await page.keyboard.press('Escape'); }
      } else fails.push('HS-19 the screen did not mount');
      await ctx.close();
    }

    if (run('HS-20')) { // HS-20 every struck slot says why: a glyph on the slot, the reason first in its tooltip (the server's rules, action-facts.js reasonOf)
      const { ctx, page, s, up } = await open();
      if (up) {
        const why = (i) => page.evaluate((k) => {
          const li = document.querySelector('.hb-slot[data-slot="' + k + '"]');
          li.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
          const w = document.querySelector('.hb-tip .is-why');
          return { off: li.classList.contains('is-off'), wait: li.classList.contains('is-wait'), glyph: !!li.querySelector('.hb-why svg'), text: w ? w.textContent : '' };
        }, i);
        const S = s.env.hunt_settings;
        /* the server projects the role AND the worn set's ability discipline (hr_hunt_settings_view, lane b-spell-roles) */
        Object.assign(S, { role: 'tank', discipline: 'shield', supply_source: 'mine', on_empty: 'end' });
        s.env.hunt.hero.mana = 2;
        /* The struck state of a food or drink is the SERVER's (hr_hunt_settings_view usable + why), never a browser count. */
        S.slots[2] = Object.assign({}, S.slots[2], { count: 0, usable: false, why: 'none_left' });
        S.slots[5] = { action: { type: 'consume', id: 'salted_shrimp' }, conditions: [], join: 'and', usable: false, why: 'store_off', count: null };
        await pushEnvelope(page, s);
        await page.waitForTimeout(300);
        S.slots[7] = { action: { type: 'consume', id: 'cooked_shrimp' }, conditions: [], join: 'and', usable: false, count: 3 };
        await pushEnvelope(page, s);
        await page.waitForTimeout(300);
        const want = [
          [0, 'mana', /^Needs 6 mana \(you have 2\)$/, false],
          [1, 'rune', /^You have no Fire rune\. Pick the store rune/, true],
          [2, 'none left', /^You're out of Cooked Trout\. Your next food or drink slot takes over\.$/, true],
          [5, 'store off', /^When this runs out, you leave the hunt\.$/, true],
          [7, 'server', /^Can't use now$/, true],
        ];
        /* EVERY struck or waiting slot on the bar, not only the ones named: a glyph on it, the reason as its tooltip's first line. */
        const sweep = async (label) => {
          const all = await page.evaluate(() => Array.from(document.querySelectorAll('.hb-slot.is-off, .hb-slot.is-wait')).map((li) => {
            li.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
            const first = document.querySelector('.hb-tip p');
            return { slot: li.getAttribute('data-slot'), glyph: !!li.querySelector('.hb-why svg'), why: !!first && first.classList.contains('is-why') && first.textContent.length > 8 };
          }));
          const bad = all.filter((x) => !x.glyph || !x.why);
          if (!all.length || bad.length) fails.push('HS-20 ' + label + ': a struck slot without its glyph or reason ' + JSON.stringify(bad.length ? bad : all));
        };
        await sweep('the tank bar');
        for (const [i, label, re, strike] of want) {
          const w = await why(i);
          if (!re.test(w.text) || !w.glyph || w.off !== strike || w.wait !== !strike) fails.push('HS-20 the ' + label + ' slot reads ' + JSON.stringify(w));
        }
        if (shots) await page.screenshot({ path: join(shots, 'hunt-1440x900-slot-reasons.png') });
        S.role = 'healer'; S.discipline = 'restoration';
        await pushEnvelope(page, s);
        await page.waitForTimeout(300);
        const wrong = await why(0);
        /* slot 0's Power Strike names EVERY discipline that casts it (action-facts.js weaponsFor, d190f3abc: its first discipline alone
           said Shield): shield, sword and club since the spell rule (no dual axes). hunt-screen-pure HS-20 reads Turning Blow's label too. */
        if (wrong.text !== 'Requires Shield, sword, club, hammer or bare hands' || !wrong.off || !wrong.glyph) fails.push('HS-20 the wrong-weapon slot reads ' + JSON.stringify(wrong));
        await sweep('the healer bar');
        /* A SLOT THIS PARTY CAN'T FIRE (lane/a-silent-triggers): wanting more hurt heroes than the party holds never holds. Not struck: it says
           so, and the slot shows what it wants where an item shows its count (slot-waits.js), ahead of the mana it is also short of. */
        S.slots[9] = { action: { type: 'ability', id: 'mend' }, conditions: [{ metric: 'allies_below', op: 'gte', value: 3, subject: 'under_80' }], join: 'and', usable: true };
        await pushEnvelope(page, s);
        await page.waitForTimeout(300);
        const short = await why(9);
        const need = await page.evaluate(() => document.querySelector('.hb-slot[data-slot="9"] .hb-say-t').textContent);
        /* at most two lines over the icon (the UI overhaul's review 12-21: "Needs 3+ hurt allies" took three) */
        const lines = await page.evaluate(() => { const e = document.querySelector('.hb-slot[data-slot="9"] .hb-say-t'); return e.getClientRects().length ? Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)) : 0; });
        if (lines > 2) fails.push('HS-20 the group heal\'s reason takes ' + lines + ' lines over its icon');
        /* a slot's hover names it by the number the grid shows (the UI overhaul's review 12-21: "Slot 17" on the 15th) */
        const named = await page.evaluate(() => Array.from(document.querySelectorAll('.hb-slot:not([hidden])')).filter((li) => li.querySelector('.hb-n').textContent).map((li) => {
          li.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
          const n = document.querySelector('.hb-tip .hb-tip-n'), says = n ? n.textContent : '';
          li.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
          return says === 'Slot ' + li.querySelector('.hb-n').textContent ? null : li.querySelector('.hb-n').textContent + ' hovers as ' + JSON.stringify(says);
        }).filter(Boolean));
        if (named.length) fails.push('HS-20 a slot\'s hover names another number than the grid: ' + named.join('; '));
        if (short.text !== 'This slot waits for 3 or more heroes under 80% health, and your party has 2.' || short.off || !short.wait || !short.glyph || need !== '3+ hurt allies') fails.push('HS-20 the group heal this party can\'t fire reads ' + JSON.stringify(short) + ', its corner ' + JSON.stringify(need));
        await sweep('the bar with a slot waiting on a party');
        delete S.slots[9];
        delete S.role; delete S.discipline;
        await pushEnvelope(page, s);
        await page.waitForTimeout(300);
        const none = await why(0);
        if (none.text !== 'No weapon equipped' || !none.off || !none.glyph) fails.push('HS-20 the no-weapon slot reads ' + JSON.stringify(none));
        await sweep('the bar with no weapon');
      } else fails.push('HS-20 the screen did not mount');
      await ctx.close();
    }

    if (run('HS-24', 'HS-25')) { // HS-24 THE PICKER'S PERSONAL BESTS are the server's (hunt_bests), replaced by each envelope: the list line's best
      // (or "No best yet") and the ground's page (a line per mode, or ONE "No best here yet", designer plan 2026-10-22 B #1)
      const { ctx, page, s, errors, up } = await open({ town: true, prep: (sc) => {
        sc.env.hunt_bests = { min_ms: 600000, grounds: { mill_cellar: { solo: { xp_h: 12400, balance_h: 3100 } } } };
      } });
      if (up) {
        await page.keyboard.press('h');
        await wait(page, () => document.querySelector('[data-hs-win="hunts"] .hw-hunt[data-hunt="mill_cellar"]'), null, 4000);
        /* One ground: its list line's best, and its page's best lines (picked first, as a player would). */
        const card = async (hunt) => {
          /* Bounded: a picker that stops drawing is this rule's red (null below), not a harness throw. */
          await openFar(page);
          if (!(await page.click('[data-hs-win="hunts"] .hw-hunt[data-hunt="' + hunt + '"]', { timeout: 4000 }).then(() => true, () => false))) return null;
          return page.evaluate((h) => {
            const li = document.querySelector('[data-hs-win="hunts"] .hw-hunt[data-hunt="' + h + '"]');
            const shown = Array.from(document.querySelectorAll('[data-hs-win="hunts"] .hw-hunt-detail .hw-hd-best')).filter((n) => n.getClientRects().length > 0);
            return li ? { line: li.querySelector('.hw-hunt-bestline').textContent, page: shown.map((n) => n.textContent), px: Math.min(...shown.map((n) => parseFloat(getComputedStyle(n).fontSize))) } : null;
          }, hunt);
        };
        const a = await card('mill_cellar');
        if (!a || a.line !== 'Best 12,400 Level XP/h' || a.page.join('|') !== 'Best: 12,400 Level XP/h, balance 3,100 gp/h' || !(a.px >= 12)) {
          fails.push('HS-24 the picker does not show the server’s personal bests: ' + JSON.stringify(a));
        }
        const none = await card('meadowbrook_thicket');
        if (!none || none.line !== '' || none.page.join('|') !== 'No record yet. Hunt 10 minutes to set one.') fails.push('HS-24 a ground with no best does not say so once: ' + JSON.stringify(none));
        /* The next envelope REPLACES the bests (one line, one kind of hunt: the server's best of its two records). */
        s.env.hunt_bests = { min_ms: 600000, grounds: { mill_cellar: { party: { xp_h: 20500, balance_h: -450 } } } };
        await pushEnvelope(page, s);
        const b = await card('mill_cellar');
        if (!b || b.line !== 'Best 20,500 Level XP/h' || b.page.join('|') !== 'Best: 20,500 Level XP/h, balance \u2212450 gp/h') {
          fails.push('HS-24 the picker is not replaced by the next envelope: ' + JSON.stringify(b));
        }
        if (errors.length) fails.push('HS-24 console errors: ' + errors.slice(0, 3).join(' | '));
      } else fails.push('HS-24 the screen did not mount in town');
      await ctx.close();
    }

    /* HS-25 THE HUNT SUMMARY shows the hunt's balance and the server's balance per hour to everyone; raw XP per hour only
       to premium. A hunt under the server's 10-minute rate window (`short`: no per_hour) shows its balance and no
       per-hour row at all, never a bare "–" (core-loop play 2026-10-30: a new hero's first 4-minute hunt). */
    if (run('HS-25')) for (const [premium, short] of [[true, false], [false, false], [false, true]]) {
      const { ctx, page, s, up } = await open({ prep: (sc) => {
        sc.keepResidue = true;   // the stored summary is display residue: the server hands it back on a re-read
        sc.residueLate = true;   // ...but stores each put only when the test lands it (the crossed re-read below)
        if (premium) return;
        /* A free character: the basic analyzer (2026-11-04-hunt-bests.sql) carries balance per hour, never raw XP. */
        sc.env.premium = Object.assign({}, sc.env.premium, { active: false });
        sc.env.hunt_analyzer.tier = 'basic';
        delete sc.env.hunt_analyzer.hero.per_hour.raw_xp;
        delete sc.env.hunt_analyzer.hero.per_hour.waste;
        if (short) delete sc.env.hunt_analyzer.hero.per_hour;
      } });
      const tag = premium ? 'premium' : short ? 'short free' : 'free';
      if (up) {
        s.env.hunt = Object.assign({}, s.env.hunt, { ended: true });
        await pushEnvelope(page, s);
        /* A freshly ended hunt opens its summary; if it has not yet, the top bar's Summary does. */
        if (!(await wait(page, () => document.querySelector('[data-hs-win="hunt-summary"]'), null, 2000))) await page.click('.ht-bar [data-hs-act="summary"]').catch(() => {});
        const shown = await wait(page, () => { const d = document.querySelector('[data-hs-win="hunt-summary"] .hsum-card.is-on [data-stat="balance"]'); return d && d.textContent !== ''; }, null, 4000);
        /* and it stays: a re-read after the end (before or after the residue put) keeps the card */
        await pushEnvelope(page, s);
        /* THE CROSSED RE-READ, forced (it was a 1-in-N flake, 2026-10-22): the put has gone (nothing is pending in
           the page) but the server has not stored it, so the next re-read's client_state has no card. The card
           must stay; then the server lands the put and echoes it, and it still stays. */
        const carries = (c) => Object.values(c.body.p_puts || {}).some((p) => Array.isArray(p.huntSummaries));
        for (let i = 0; i < 100 && !s.sent('hr_put_client_states').some(carries); i++) await sleep(50);
        const putGone = s.sent('hr_put_client_states').some(carries);
        await pushEnvelope(page, s);
        const crossed = await page.evaluate(() => !!document.querySelector('[data-hs-win="hunt-summary"] .hsum-card.is-on'));
        s.residueLate = false;
        if (s.lateResidue) s.env.client_state = Object.assign({}, s.env.client_state, s.lateResidue);
        await pushEnvelope(page, s);
        if (!putGone || !crossed) fails.push('HS-25 the ' + tag + ' card ' + (putGone ? 'blinked out on a re-read that crossed its residue put' : 'was never put'));
        const got = await page.evaluate(() => {
          const v = (k) => { const d = document.querySelector('[data-hs-win="hunt-summary"] [data-stat="' + k + '"]'); return d && d.parentNode.getClientRects().length > 0 ? d.textContent : null; };
          const w = document.querySelector('[data-hs-win="hunt-summary"]');
          /* the raw row's words on the card (its dd's own dt) */
          const dt = (d) => (d && d.previousElementSibling ? d.previousElementSibling.textContent : null);
          return { balance: v('balance'), balanceH: v('balanceH'), rawXpH: v('rawXpH'), win: !!w, card: !!(w && w.querySelector('.hsum-card.is-on')),
            text: w ? w.textContent.slice(0, 160) : null, rawLabel: dt(document.querySelector('[data-hs-win="hunt-summary"] [data-stat="rawXpH"]')) };
        });
        const ph = FIXTURE.hunt_analyzer.hero.per_hour;
        const want = { balance: FIXTURE.hunt_analyzer.hero.balance.toLocaleString('en-US') + ' gp',
          balanceH: short ? null : ph.balance.toLocaleString('en-US') + ' gp', rawXpH: premium ? ph.raw_xp.toLocaleString('en-US') : null };
        if (!shown || got.balance !== want.balance || got.balanceH !== want.balanceH || got.rawXpH !== want.rawXpH) fails.push('HS-25 the ' + tag + ' summary shows ' + JSON.stringify(got) + '; the server sent ' + JSON.stringify(want));
        /* THE RAW ROW SAYS WHICH BONUS IT LEAVES OUT (lane/a-honest-lines 2026-11-16, re-landed by lane/a-honesty-rescue): "before bonuses" read as a
           party cutting a hero's XP; it is the even share of each kill, less the party's class cell or the solo boost. The card says the analyzer's
           own row (hud.an_raw_xp_h, which widgets/analyzer.js prints), so the two never drift. A live event's part is left out too, and the row
           says so (lane/c-arm-switches 2026-11-18: the weekend's Level XP read nowhere; its own row is the analyzer's "Weekend bonus"). The playtest
           (2026-12-01) shortened it to "Base Level XP per hour (no bonuses)": every bonus, party, solo or event, is out of it. */
        const rawWords = (await import(pathToFileURL(join(ROOT, 'src/render/player-text.js')).href)).t('hud.an_raw_xp_h');
        if (premium && !(got.rawLabel === rawWords && /^Base\b/.test(rawWords) && /\bno bonuses\b/i.test(rawWords) && !/before bonuses/i.test(rawWords)))
          fails.push('HS-25 the raw Level XP row reads ' + JSON.stringify(got.rawLabel) + ' on the card and ' + JSON.stringify(rawWords) + ' in the analyzer: both must be the one Base row that says it carries no bonuses');
      } else fails.push('HS-25 the ' + tag + ' screen did not mount');
      await ctx.close();
    }

    if (run('HS-33')) { // HS-33 ONE HERO LINE A PANEL, SECONDARY ROWS FOLDED AND REMEMBERED (Tyler 2026-12-06)
      const { ctx, page, s, up } = await open({ prep: (sc) => { sc.keepResidue = true; sc.env.client_state = { hudLayout: { desktop: { analyzer: { folded: false } } } }; } });
      if (!up) fails.push('HS-33 the screen did not mount');
      else {
        await wait(page, () => /\d/.test((document.querySelector('.ha-hero [data-hero="xp"]') || {}).textContent || ''), null, 4000);
        const look = () => page.evaluate(() => {
          const q = (sel) => document.querySelector(sel), px = (el) => (el ? parseFloat(getComputedStyle(el).fontSize) : 0);
          const shown = (el) => !!el && el.getClientRects().length > 0;
          const folded = Object.fromEntries(['totals', 'rates', 'supplies', 'loot'].map((id) => [id, q('[data-sec="' + id + '"]').classList.contains('is-folded') && !shown(q('[data-sec="' + id + '"] .ha-sec-body'))]));
          /* text under 12 px anywhere on the two panels (ART_DIRECTION: the floor) */
          const small = Array.from(document.querySelectorAll('.ha-analyzer *, .hp-party *')).filter((e) => shown(e) && e.childNodes.length && Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim()) && px(e) < 12).map((e) => e.className + ':' + px(e));
          return { xp: q('[data-hero="xp"]').textContent, profit: q('[data-hero="profit"]').textContent, label: q('[data-hero-label]').textContent,
            rateXp: q('[data-sec="rates"] [data-stat="perHour.levelXp"]').textContent, rateProfit: q('[data-sec="rates"] [data-stat="perHour.balance"]').textContent,
            heroPx: px(q('[data-hero="xp"]')), rowPx: px(q('.ha-stats dt')), heroTop: q('.ha-hero').getBoundingClientRect().top, tabsTop: q('.ha-tabs').getBoundingClientRect().top,
            folded, stats: shown(q('.hp-stats')), xpNote: shown(q('.ha-xp-note')) ? q('.ha-xp-note').textContent : '', xpNoteUnder: q('.ha-xp-note').getBoundingClientRect().top >= q('[data-hero="xp"]').getBoundingClientRect().bottom - 1, hpBar: q('.hp-m .hh-gauge.is-hp').getBoundingClientRect().height, hpPx: px(q('.hp-m .hh-gauge.is-hp .hh-gauge-text')), statePx: px(q('.hp-state')), small };
        });
        const a = await look();
        /* the hero line is the server's own rates (the rows under it say the same figures), large, above the tabs */
        if (!/\d/.test(a.xp) || a.xp !== a.rateXp || a.profit !== a.rateProfit || a.label !== 'Profit/h') fails.push('HS-33 the hero line is not the server\'s XP and profit an hour (the fixture is premium): ' + JSON.stringify(a));
        if (!(a.heroPx >= 1.4 * a.rowPx) || !(a.heroTop < a.tabsTop)) fails.push('HS-33 the hero line does not lead the analyzer (its size ' + a.heroPx + ' px over the rows\' ' + a.rowPx + ', above the tabs: ' + (a.heroTop < a.tabsTop) + ')');
        /* Tyler 12-20: his Level 15 hero read less XP/h than a Level 19 beside him; the line under XP/h says why */
        if (!/own next Level/.test(a.xpNote) || !a.xpNoteUnder) fails.push('HS-33 no line under XP/h says it counts toward the hero\'s own next Level: ' + JSON.stringify([a.xpNote, a.xpNoteUnder]));
        if (Object.values(a.folded).some((f) => !f)) fails.push('HS-33 the Session sections do not start folded: ' + JSON.stringify(a.folded));
        if (a.stats) fails.push('HS-33 the Party panel\'s DPS and HPS show before they were asked for');
        if (!(a.hpBar >= 20) || !(a.hpPx > a.statePx)) fails.push('HS-33 a seat\'s health bar does not lead its row: ' + a.hpBar + ' px tall, its number ' + a.hpPx + ' px beside the state\'s ' + a.statePx);
        if (a.small.length) fails.push('HS-33 text under 12 px: ' + a.small.slice(0, 4).join(', '));
        /* a press opens Per hour and is kept: one residue put, and the same fold after a reload */
        await page.click('[data-sec="rates"] .ha-fold');
        await page.click('.hp-party [data-hs-act="expand"]');
        const folds = (c) => Object.assign({}, ...Object.values(c.body.p_puts || {})).hudFolds;   // one put an account (residue-put.js)
        for (let i = 0; i < 60 && !s.sent('hr_put_client_states').some((c) => folds(c) && folds(c)['pp.stats'] === true); i++) await sleep(50);
        const put = s.sent('hr_put_client_states').map(folds).filter(Boolean).pop();
        if (!put || put['an.rates'] !== true || put['pp.stats'] !== true) fails.push('HS-33 the folds pressed were not kept in the residue: ' + JSON.stringify(put));
        await page.reload({ waitUntil: BOOTED });
        if (!(await signInAndPlay(page, ''))) fails.push('HS-33 the screen did not mount after a reload');
        else {
          await wait(page, () => /\d/.test((document.querySelector('.ha-hero [data-hero="xp"]') || {}).textContent || ''), null, 4000);
          const b = await look();
          if (b.folded.rates || !b.folded.totals || !b.stats) fails.push('HS-33 after a reload the folds are not the player\'s: ' + JSON.stringify({ folded: b.folded, stats: b.stats }));
        }
      }
      await ctx.close();
    }

    if (run('HS-32')) { // HS-32 SUMMARY IN A HUNT IS THE HUNT ON NOW; THE ANALYZER ENDS ON A WHOLE ROW (UI audit 2026-11-18)
      /* a hero with an earlier hunt stored (Wickstead), hunting the Cellar; the analyzer opened (it starts folded below the fold width) */
      const OLD = { id: 'old-1', hunt: 'wickstead', at: Date.parse('2026-10-18T09:00:00Z'), reason: 'stamina', kills: 9, xp: 90, gold: 12, ms: 3600000, loot: [], supplies: [], preset: 1, bag: [], deaths: [] };
      for (const vp of [{ width: 1440, height: 900 }, { width: 1366, height: 640 }]) {
        const { ctx, page, up } = await open({ viewport: vp, prep: (s) => { s.env.client_state = { huntSummaries: [OLD], hudFolds: OPEN_FOLDS, hudLayout: { desktop: { analyzer: { folded: false }, tally: { folded: false } } } }; } });
        const at = vp.width + 'x' + vp.height;
        if (!up) { fails.push('HS-32 the ' + at + ' screen did not mount'); await ctx.close(); continue; }
        await wait(page, () => document.querySelector('.ha-analyzer [data-stat="kills"]') && document.querySelector('.ha-analyzer [data-stat="kills"]').textContent !== '');
        await page.waitForTimeout(1200);
        /* no analyzer row stands cut by the foot of its list, at rest */
        const cut = await page.evaluate(() => {
          const box = document.querySelector('.ha-analyzer .ha-scroll');
          if (!box || !box.getClientRects().length) return 'no list';
          const foot = box.getBoundingClientRect().top + box.clientTop + box.clientHeight;
          const rows = Array.from(box.querySelectorAll('.ha-stats > dt, .ha-stats > dd, .ha-sec-head, .ha-line')).filter((e) => e.getClientRects().length);
          const hit = rows.find((e) => { const q = e.getBoundingClientRect(); return q.top < foot - 2 && q.bottom > foot + 2; });
          return hit ? hit.textContent.trim() + ' (' + Math.round(hit.getBoundingClientRect().bottom - foot) + ' px under the foot)' : null;
        });
        if (cut) fails.push('HS-32 at ' + at + ' the analyzer\'s list ends mid-row: ' + cut);
        if (vp.height === 900) {
          await page.click('.ht-bar [data-hs-act="summary"]');
          await wait(page, () => document.querySelector('[data-hs-win="hunt-summary"] .hsum-card.is-on'), null, 4000);
          const sum = await page.evaluate(() => { const w = document.querySelector('[data-hs-win="hunt-summary"]'); if (!w) return null;
            return { title: w.querySelector('.hsum-title').textContent, when: w.querySelector('.hsum-when').textContent, again: !!w.querySelector('[data-hs-act="again"]:not([hidden])'),
              text: w.querySelector('.hsum-card').textContent, past: Array.from(w.querySelectorAll('.hsum-past b')).map((b) => b.textContent) }; });
          const kills = FIXTURE.hunt_analyzer.hero.kills.toLocaleString('en-US');
          if (!sum || sum.title !== 'Mill Cellar' || !/^In progress/.test(sum.when) || sum.again || !sum.text.includes(kills) || !sum.past.includes('Wickstead'))
            fails.push('HS-32 Summary in a hunt shows ' + JSON.stringify(sum && { title: sum.title, when: sum.when, again: sum.again, past: sum.past, kills: sum.text.includes(kills) }) + ', not the hunt on now (' + kills + ' kills) over the earlier one');
        }
        await ctx.close();
      }
    }

    if (run('HS-21')) { // HS-21 the cooldown ember: the hero's played `cast` cools that ability's slot for its catalogue cooldown; the ember rises as it runs out
      /* ON THE PINNED CLOCK (2026-10-21, P1): paused before the cast lands, so the cooldown cannot run out
         between two reads on a loaded box (it was read at 0.2 s left, then over); 1 s of page time apart. */
      const { ctx, page, s, up } = await open({ clock: true });
      if (up) {
        const { delay, cdMs } = await page.evaluate(async () => ({ delay: (await import('/src/session/config.js?v=0.1.0')).SESSION_CONFIG.huntPlaybackDelayMs,
          cdMs: (await import('/src/data/abilities.js?v=0.1.0')).ABILITIES.power_strike.cdMs }));
        const D = Number.isFinite(delay) ? delay : 19000;
        const now = s.env.hunt_server_now_ms;
        /* A cast that plays at once (its time is already behind the playback delay) by the viewed hero (unit 1). */
        s.env.hunt_events = s.env.hunt_events.concat([{ id: 'cd:1', type: 'cast', atMs: now - D - 500, u: 1, t: 101, ability: 'power_strike' }]);
        /* MEASURED ON THE PAGE'S OWN CLOCK (2026-10-22, P1: read 0.9 s less instead of 1.0 under load). The slot
           repaints on the display tick AND whenever an envelope lands, which a loaded box lands at any page time,
           so two reads 1 s apart may come from two different paints. Every paint is recorded with the page time
           it happened at (the observer runs right after it, before the pinned clock moves). */
        await page.evaluate(() => {
          window.__hsCd = [];
          const snap = () => {
            const li = document.querySelector('.hb-slot[data-slot="0"]');
            if (!li) return;
            const r = { on: li.classList.contains('is-cooling'), h: parseFloat(li.querySelector('.hb-cd-ember').style.height) || 0,
              sec: li.querySelector('.hb-cd-s').textContent, other: document.querySelector('.hb-socket[data-slot="2"]').classList.contains('is-cooling'), t: Date.now() };
            const l = window.__hsCd[window.__hsCd.length - 1];
            if (!l || l.on !== r.on || l.h !== r.h || l.sec !== r.sec || l.other !== r.other) window.__hsCd.push(r);
          };
          new MutationObserver(snap).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
        });
        await pauseClock(page);
        await pushEnvelope(page, s);
        const ok1 = (await drive(page, { maxMs: 1000, pred: () => document.querySelector('.hb-slot[data-slot="0"]').classList.contains('is-cooling') })).ok;
        await drive(page, { maxMs: 1250 });
        const all = await page.evaluate(() => window.__hsCd);
        const cool = all.slice(Math.max(0, all.findIndex((r) => r.on)));
        const a = cool[0] || {};
        const z = cool[cool.length - 1] || {};
        /* Each shown value is the time left at the page time it was shown, to its one decimal: one cast time t0 fits
           every paint (|left - shown| <= 0.05 s), over at least 1 s of page time, and the ember only rises. */
        let lo = -Infinity;
        let hi = Infinity;
        for (const r of cool) { lo = Math.max(lo, r.t - cdMs + (Number(r.sec) - 0.05) * 1000 - 0.5); hi = Math.min(hi, r.t - cdMs + (Number(r.sec) + 0.05) * 1000 + 0.5); }
        const rises = z.h > a.h && cool.every((r, i) => r.on && (i === 0 || (r.h >= cool[i - 1].h && r.t >= cool[i - 1].t)));
        if (!ok1 || !a.on || !(a.h > 0 && a.h < 100) || !(Number(a.sec) > 0 && Number(a.sec) <= 6) || a.other) fails.push('HS-21 the cast did not cool its slot with an ember: ' + JSON.stringify(a));
        else if (!rises || !(z.t - a.t >= 1000) || !(lo <= hi)) fails.push('HS-21 the ember did not rise and the seconds fall with the page clock as the cooldown ran out (' + cdMs + ' ms): ' + JSON.stringify(cool.map((r) => [r.t - a.t, r.sec, r.h])));
        if (shots) await page.screenshot({ path: join(shots, 'hunt-1440x900-cooldown.png') });
      } else fails.push('HS-21 the screen did not mount');
      await ctx.close();
    }

    if (run('HS-34')) { // HS-34 the Food and Drink sockets: the engine's order, the swap, own food first
      const { ctx, page, s, up } = await open();
      if (up) {
        const wire = (x) => (x ? { action: x.action, conditions: x.conditions, join: x.join || 'and' } : null);
        const base = Array.from({ length: 20 }, (_, i) => wire(FIXTURE.hunt_settings.slots[i]));
        const sent = () => s.calls.filter((c) => c.name === 'hr_action_set_options').map((c) => c.body.p_opts.slots);
        const face = await page.evaluate(() => { const q = (k) => document.querySelector('.hb-socket.is-' + k);
          return { food: [q('food').getAttribute('data-slot'), q('food').querySelector('.hb-socket-n').textContent, q('food').classList.contains('is-first')],
            drink: [q('drink').getAttribute('data-slot'), q('drink').querySelector('.hb-socket-n').textContent],
            twice: ['2', '3'].filter((i) => !document.querySelector('.hb-slot[data-slot="' + i + '"]').hidden) }; });
        if (JSON.stringify(face) !== JSON.stringify({ food: ['2', '1', true], drink: ['3', '2'], twice: [] })) fails.push('HS-34 the sockets read ' + JSON.stringify(face));
        await page.click('.hb-swap');
        await until(() => sent().length >= 1);
        const swapped = base.slice(); swapped[2] = base[3]; swapped[3] = base[2];
        if (sent().length !== 1 || JSON.stringify(sent()[0]) !== JSON.stringify(swapped)) fails.push('HS-34 the swap sent ' + String(JSON.stringify(sent())).slice(0, 400));
        /* the swap's answer is in (its status line cleared) before the next press */
        await wait(page, () => document.querySelector('.hb-plaque .hh-intent-msg').textContent === '', null);
        s.env.hunt = Object.assign({}, s.env.hunt, { session: { bag: [{ item: 'cooked_shark', left: 400, loaded: 400, essential: true }] } });
        await pushEnvelope(page, s);
        const own = await wait(page, () => { const b = document.querySelector('.hb-socket-own'); return !!b && !b.hidden && b.getClientRects().length > 0; }, null);
        const words = await page.evaluate(() => document.querySelector('.hb-socket-own').textContent);
        if (!own || words !== 'Eat my 400 Cooked Shark') fails.push('HS-34 own food the bar does not name offers ' + JSON.stringify(words));
        else {
          const n = sent().length;
          await page.click('.hb-socket-own');
          await until(() => sent().length > n);
          const last = sent()[sent().length - 1];
          /* this server keeps the fixture's bar (food first): the shark goes in just before the first food, the drink moves to the first empty slot */
          const want = [last[2] && last[2].action.id, last[3] && last[3].action.id, last[5] && last[5].action.id, last[0] && last[0].action.id];
          if (JSON.stringify(want) !== JSON.stringify(['cooked_shark', 'cooked_trout', 'goldenroot_tea', 'power_strike']) || !last[2].conditions.length) fails.push('HS-34 "Eat my" sent ' + JSON.stringify(last.map((x) => x && x.action.id)));
        }
      } else fails.push('HS-34 the screen did not mount');
      await ctx.close();
    }

    if (run('HS-11')) { // HS-11 a slot that can never fire: the same action under weaker conditions earlier shows "!" and why; emptying the earlier one clears it
      const { ctx, page, s, up } = await open();
      if (up) {
        s.env.hunt_settings.slots[6] = { action: { type: 'ability', id: 'power_strike' }, conditions: [{ metric: 'enemies_in_aoe', op: 'lte', value: 1 }, { metric: 'self_hp_pct', op: 'gt', value: 50 }], join: 'and', usable: true, mana: 6 };
        await pushEnvelope(page, s);
        const blocked = await wait(page, () => document.querySelector('.hb-slot[data-slot="6"]').classList.contains('is-blocked')
          && !document.querySelector('.hb-slot[data-slot="0"]').classList.contains('is-blocked'), null);
        const tip = await page.evaluate(() => { document.querySelector('.hb-slot[data-slot="6"]').dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); return document.querySelector('.hb-tip .is-warn:not(.is-why)') ? document.querySelector('.hb-tip .is-warn:not(.is-why)').textContent : ''; });
        if (!blocked || !/Never fires\. Power Strike in slot 1 always goes first\./.test(tip)) fails.push('HS-11 the never-firing slot shows no "!" or no reason: ' + tip);
        s.env.hunt_settings.slots[0] = null;
        await pushEnvelope(page, s);
        if (!(await wait(page, () => !document.querySelector('.hb-slot[data-slot="6"]').classList.contains('is-blocked'), null))) fails.push('HS-11 emptying the earlier slot did not clear the "!"');
      } else fails.push('HS-11 the screen did not mount');
      await ctx.close();
    }

    if (run('HS-8', 'HS-18')) for (const vp of shots ? [{ width: 1440, height: 900 }, { width: 922, height: 423 }] : [{ width: 1440, height: 900 }]) { // HS-8 in town
      const { ctx, page, s, up } = await open({ town: true, viewport: vp });
      const tag = vp.width + 'x' + vp.height;
      if (!up) { fails.push('HS-8 the town bar did not mount (' + tag + ')'); await ctx.close(); continue; }
      const town = await page.evaluate(() => ({ bar: !!document.querySelector('.hb-bar.is-town'),
        mana: (document.querySelector('.hb-read.is-mana') || { getClientRects: () => [] }).getClientRects().length > 0,
        plus: getComputedStyle(document.querySelector('.hb-slot[data-slot="5"] .hb-plus')).display }));
      if (!town.bar || !town.mana) fails.push('HS-8 in town the bar or its vitals hub is missing: ' + JSON.stringify(town));
      if (town.plus === 'none') fails.push('HS-8 an empty slot shows no "+"');
      const townRg = await page.evaluate(() => [document.querySelector('[data-r="hp"]').textContent, document.querySelector('[data-r="mana"]').textContent]);
      if (townRg.join('') !== '') fails.push('HS-18 in town the hub shows a regen the server never sent: ' + JSON.stringify(townRg));
      if (shots) await page.screenshot({ path: join(shots, 'town-' + tag + '-bar.png') });
      /* Configure an empty slot from its "+": Items. THE PLAYER PICKS THE ONE ITEM (Tyler 2026-10-21): the Food run lists
         every food with its HP a use, gold a use and gold a point from the SERVER's rows (hunt_settings.store), cheapest per
         point first, unpriced last; no "Any food". Salted Trout, IF My HP % below 60. */
      await page.click('.hb-slot[data-slot="5"]');
      await wait(page, () => document.querySelector('[data-hs-win="configure-action"] .ca-rank'), null);
      /* An empty slot opens on Spells (art spec §9). Every spell is listed, the weapon's own first; one it cannot cast
         wears the lock, can still be picked, and the sentence says why it will stay struck (art spec §5, §8). */
      await page.click('.ca-all');   // the list opens on what this hero can use now (fight-explains FE-3)
      await wait(page, () => document.querySelector('.ca-runs .ca-row.is-locked'), null);
      const sp = await page.evaluate(() => ({ tab: (document.querySelector('.ca-tab[aria-selected="true"]') || { getAttribute: () => null }).getAttribute('data-tab'),
        rows: Array.from(document.querySelectorAll('.ca-run[data-run="spells"] .ca-row')).map((b) => ({ id: b.getAttribute('data-id'),
          locked: b.classList.contains('is-locked'), lock: getComputedStyle(b.querySelector('.ca-lock')).display !== 'none',
          need: (b.querySelector('.ca-need-t') || {}).textContent || '' })) }));
      const firstLocked = sp.rows.findIndex((r) => r.locked);
      if (sp.tab !== 'spells') fails.push('HS-8 an empty slot opened on ' + sp.tab + ', not Spells');
      if (firstLocked < 1 || sp.rows.slice(firstLocked).some((r) => !r.locked) || sp.rows.some((r) => r.locked !== r.lock)) fails.push('HS-8 the Spells list is not castable first, then locked with the lock showing: ' + JSON.stringify(sp.rows));
      else {
        /* a row locked by its WEAPON says which weapon casts it; one the weapon casts at a later LEVEL in its skill ("Melee 12": the tank's
           Frost Slam and Shelter, lane/b-tank-runes) is no weapon problem: it says its unlock instead, and no weapon sentence */
        const byWeapon = sp.rows.find((r) => r.locked && r.need && !/\d/.test(r.need)), byLevel = sp.rows.find((r) => r.locked && /\d/.test(r.need));
        if (!byWeapon) fails.push('HS-8 no spell is locked by its weapon: ' + JSON.stringify(sp.rows));
        else {
          await page.click('.ca-run[data-run="spells"] .ca-row[data-id="' + byWeapon.id + '"]');
          const why = await wait(page, () => /^Requires an? \S.*$/.test((document.querySelector('.ca-weapon') || {}).textContent || ''), null);
          if (!why) fails.push('HS-8 a locked spell picked does not say which weapon casts it: ' + JSON.stringify(await page.evaluate(() => document.querySelector('.ca-weapon').textContent)));
        }
        if (byLevel) {
          await page.click('.ca-run[data-run="spells"] .ca-row[data-id="' + byLevel.id + '"]');
          const said = await wait(page, (need) => (document.querySelector('.ca-req') || {}).textContent.includes('Unlocks at ' + need)
            && ((document.querySelector('.ca-weapon') || {}).textContent || '') === '', byLevel.need);
          if (!said) fails.push('HS-8 a spell its weapon casts at ' + byLevel.need + ' does not say its unlock, or blames the weapon: '
            + JSON.stringify(await page.evaluate(() => [document.querySelector('.ca-weapon').textContent, document.querySelector('.ca-req').textContent])));
        }
      }
      /* The rune section is the PICK's supply: a rune spell picked shows it, and a hovered shot under that slot never does (Tyler
         2026-12-06: Iron Bolts read "Use carried runes, No Water runes"). */
      if (await page.$('.ca-run[data-run="spells"] .ca-row[data-id="flame_strike"]')) {
        await page.click('.ca-run[data-run="spells"] .ca-row[data-id="flame_strike"]');
        const onPick = await wait(page, () => !!document.querySelector('.ca-runes.is-on'), null, 3000);
        await page.click('.ca-tab[data-tab="ammo"]');
        await wait(page, () => document.querySelectorAll('.ca-runs .ca-row').length > 0, null, 3000);
        const shot = await page.$eval('.ca-runs .ca-row', (b) => b.getAttribute('data-id'));
        await page.hover('.ca-runs .ca-row[data-id="' + shot + '"]');
        const offHover = await wait(page, (id) => (document.querySelector('.ca-d-name') || {}).textContent && !document.querySelector('.ca-runes.is-on')
          && document.querySelector('.ca-row:hover') && document.querySelector('.ca-row:hover').getAttribute('data-id') === id, shot, 3000);
        if (!onPick || !offHover) fails.push('HS-8 the rune section is not the pick\'s alone (on for a picked rune spell ' + onPick + ', off over ' + shot + ' ' + offHover + ')');
      } else fails.push('HS-8 Flame Strike is not on the Spells list to pick');
      await page.click('.ca-tab[data-tab="food"]');
      const food =await page.$$eval('.ca-run[data-run="food"] .ca-list .ca-row', (n) => n.map((b) => ({ id: b.getAttribute('data-id'),
        cells: Array.from(b.querySelectorAll('.ca-c')).map((c) => c.textContent) })));
      const heals = FIXTURE.hunt_settings.store.filter((r) => r.kind === 'heal');
      const priced = food.filter((r) => r.cells[2] !== '—');
      const rowOk = (r) => { const c = heals.find((h) => h.id === r.id); return !!c && r.cells[0] === String(c.heals) && r.cells[1] === String(c.price) && r.cells[2] === (Math.round((c.price / c.heals) * 100) / 100).toFixed(2); };
      if (food.some((r) => r.id === 'food' || r.id === 'drink')) fails.push('HS-8 the table still offers an "Any" row');
      if (priced.length !== heals.length || !priced.every(rowOk)) fails.push('HS-8 the Food run is not the catalogue\'s HP / gold / gold a point: ' + JSON.stringify(priced));
      else if (priced.some((r, k) => k && Number(r.cells[2]) < Number(priced[k - 1].cells[2]))) fails.push('HS-8 the Food run is not cheapest per point first: ' + JSON.stringify(priced.map((r) => r.cells[2])));
      if (food.slice(0, priced.length).some((r) => r.cells[2] === '—')) fails.push('HS-8 an unpriced row sorts above a priced one');
      /* Hover compares against the pick; the pick is the gold row, pinned. A new pick takes its own starting rule (bar-draft.js
         conditionsAfterPick), so the sentence above the list changes height and the list slides: measured 2026-11-10, Salted Trout is
         clicked at 584,614 and Salted Lobster then stands at 584,619, under the pointer. The browser's mouseover for it carries the
         click's own point, which Configure action passes over by design (pickedAt: Details never describes a row nobody aimed at), and
         a move inside the same row fires no second one. So the pointer travels over another row first, as a hand does. */
      await page.click('.ca-run[data-run="food"] .ca-row[data-id="salted_trout"]');
      const other = food.map((r) => r.id).find((id) => id !== 'salted_trout' && id !== 'salted_lobster');
      await page.hover('.ca-run[data-run="food"] .ca-row[data-id="' + other + '"]');
      await page.hover('.ca-run[data-run="food"] .ca-row[data-id="salted_lobster"]');
      const cmp = await page.evaluate(() => ({ vs: document.querySelector('.ca-vs').textContent, lines: Array.from(document.querySelectorAll('.ca-cmp li')).map((l) => l.textContent),
        pinned: (document.querySelector('.ca-pinned.is-on .ca-name') || {}).textContent, lead: document.querySelector('.ca-lead').textContent }));
      if (cmp.vs !== 'vs Salted Trout' || JSON.stringify(cmp.lines) !== JSON.stringify(['+96 HP a use', '+140 gp a use', '2.5× the gold per HP'])
        || cmp.pinned !== 'Salted Trout' || !/^Eat Salted Trout/.test(cmp.lead)) fails.push('HS-8 the comparison or the sentence read ' + JSON.stringify(cmp));
      /* Scrolled, the run's heads stick UNDER the pinned pick, never behind it (Tyler 2026-12-06 "clunky when scrolling"). */
      const stick = await page.evaluate(() => { const w = document.querySelector('.ca-well'); w.scrollTop = 160;
        const pin = document.querySelector('.ca-pinned.is-on').getBoundingClientRect(), h = document.querySelector('.ca-run .ca-head').getBoundingClientRect();
        const bg = getComputedStyle(document.querySelector('.ca-run .ca-head')).backgroundColor;
        return { pin: Math.round(pin.bottom), head: Math.round(h.top), top: w.scrollTop, bg }; });
      if (!stick.top || stick.head < stick.pin - 1 || !/^rgb\(/.test(stick.bg)) fails.push('HS-8 scrolled, the list\'s heads hide behind the pinned pick: ' + JSON.stringify(stick));
      await page.evaluate(() => { document.querySelector('.ca-well').scrollTop = 0; });
      /* A food slot starts at HP below 50% (Eat at is gone); the player moves it to 60. */
      if ((await page.$$eval('.ca-cond.is-on', (n) => n.length)) !== 1) fails.push('HS-8 a new food slot does not start with its HP condition');
      await page.fill('.ca-cond[data-cond="0"] [data-f="value"]', '60');
      await page.dispatchEvent('.ca-cond[data-cond="0"] [data-f="value"]', 'change');
      if (shots) await page.screenshot({ path: join(shots, 'town-' + tag + '-configure-action.png') });
      const want = { action: { type: 'consume', id: 'salted_trout' }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 60 }], join: 'and' };
      /* The server saves at its answer (never before the press, where a live re-read could show it early): the slot as sent. */
      s.onOptions = (o) => {
        if (o.slots && o.slots[5]) s.env.hunt_settings.slots[5] = Object.assign({ usable: true, count: 0 }, want);
      };
      await page.click('.hc-foot [data-x="save"]');
      await until(() => s.sent('hr_action_set_options').length >= 1);
      const sent = s.calls.filter((c) => c.name === 'hr_action_set_options').map((c) => c.body.p_opts);
      if (sent.length !== 1 || JSON.stringify(sent[0].slots[5]) !== JSON.stringify(want)) fails.push('HS-8 the town save sent ' + sent.length + ' save(s), slot 6 ' + JSON.stringify(sent[0] && sent[0].slots[5]));
      const saved = await wait(page, () => /Salted Trout/.test(document.querySelector('.hb-slot[data-slot="5"]').getAttribute('aria-label')) && !document.querySelector('[data-hs-win="configure-action"]'), null);
      if (!saved) fails.push('HS-8 the town slot did not show the server’s Salted Trout after it confirmed');
      /* Nobody is told to buy first (Tyler 10-19): with a store food on the bar and an empty bag, Hunt prep reads the store per use. */
      await page.keyboard.press('p');
      const prep = await wait(page, () => /Food: [^|]*Salted Trout \(40 gp\)/.test((document.querySelector('[data-hs-win="hunt-prep"] .hw-checks') || {}).textContent || ''), null);
      const prepText = await page.evaluate(() => (document.querySelector('[data-hs-win="hunt-prep"]') || {}).innerText || '');
      if (!prep || /0 food/.test(prepText)) fails.push('HS-8 Hunt prep does not read the store per use for a store food: ' + prepText.slice(0, 500));
      await page.keyboard.press('p');
      /* Reload: the slot comes back from the server, nothing from the browser. */
      await page.reload({ waitUntil: BOOTED });
      const back = await signInAndPlay(page, '', true);
      if (!back) fails.push('HS-8 the town did not mount after a reload');
      else {
        const slot = await wait(page, () => /Salted Trout/.test(document.querySelector('.hb-slot[data-slot="5"]').getAttribute('aria-label')), null);
        await page.click('.hb-slot[data-slot="5"]');
        const cond = await wait(page, () => { const n = document.querySelector('.ca-cond[data-cond="0"].is-on [data-f="value"]'); return n && n.value === '60'; }, null);
        if (!slot || !cond) fails.push('HS-8 after a reload the slot or its condition is not the server’s');
        await page.keyboard.press('Escape');
      }
      await ctx.close();
    }

    if (run('HS-14')) { // HS-14 THE LEADER CHOOSES THE RISK: a member's picks are off and say so, a press sends nothing; the leader's are on, ONE intent a press
      const { ctx, page, s, up } = await open({ town: true });
      if (up) {
        const seat = (n, name, weapon) => ({ unit: null, seat: n, hunting: false, name, level: 20, weapon });
        /* the server's Risk section (the plan's Steady) and a party led by the OTHER seat */
        s.env.danger = { risk: 'steady', held: {}, playing: null };
        s.env.party = { id: '0a47c0de-0000-4000-a000-00000000aa01', hunt: null, max: 4, open: true, leader: null, self: null,
          leader_seat: 1, self_seat: 0, members: [seat(0, 'Tyler', 'shield'), seat(1, 'Fingerguns', 'bow')] };
        await pushEnvelope(page, s);
        await page.keyboard.press('h');
        /* a ground of the Danger scale (src/data/danger.js DANGER_GROUNDS): its page shows the Risk */
        const picked = 'mosslight_glade';
        await wait(page, () => document.querySelector('.hw-hunt[data-hunt="mosslight_glade"]'), null);
        await openFar(page);
        await page.click('.hw-hunt[data-hunt="' + picked + '"]');
        const read = () => page.evaluate(() => {
          const box = document.querySelector('.hw-hunt-detail .hw-stance');
          return box ? { hidden: box.hidden, off: [...box.querySelectorAll('[data-risk]')].map((b) => b.disabled),
            on: (box.querySelector('[data-risk][aria-pressed="true"]') || { getAttribute: () => null }).getAttribute('data-risk'),
            note: box.querySelector('.hw-stance-note').textContent } : null;
        });
        const member = await wait(page, () => { const b = document.querySelector('.hw-hunt-detail .hw-stance'); return b && !b.hidden && b.querySelector('[data-risk]'); }, null);
        const m = await read();
        if (!member || !m || m.hidden) fails.push('HS-14 a member sees no Risk on a ground of the scale: ' + JSON.stringify(m));
        else {
          if (m.off.some((x) => !x)) fails.push('HS-14 a member\'s Risk picks are on: ' + JSON.stringify(m.off));
          if (m.note !== HUNTS_TEXT.stance_leader) fails.push('HS-14 a member\'s Risk line reads "' + m.note + '", not the leader\'s');
          if (m.on !== 'steady') fails.push('HS-14 the Risk does not show the server\'s Steady: ' + m.on);
        }
        const asks = () => s.calls.filter((c) => c.name === 'hr_hunt_risk_set').length;
        const before = asks();
        await page.evaluate(() => { for (const b of document.querySelectorAll('.hw-hunt-detail .hw-stance [data-risk]')) b.click(); });
        await page.waitForTimeout(500);
        if (asks() !== before) fails.push('HS-14 a member\'s Risk press sent an intent');
        /* The leader (the crown passes to seat 0): its picks are on, and a press is ONE intent naming the stance. */
        s.env.party = Object.assign({}, s.env.party, { leader_seat: 0 });
        await pushEnvelope(page, s);
        const lead = await wait(page, () => { const b = document.querySelector('.hw-hunt-detail .hw-stance'); return b && [...b.querySelectorAll('[data-risk]')].every((x) => !x.disabled); }, null);
        if (!lead) fails.push('HS-14 the leader does not get its Risk picks: ' + JSON.stringify(await read()));
        else {
          const sentBefore = asks();
          await page.click('.hw-hunt-detail .hw-stance [data-risk="bold"]');
          await until(() => asks() > sentBefore);
          await page.waitForTimeout(300);
          const sent = s.calls.filter((c) => c.name === 'hr_hunt_risk_set').slice(sentBefore).map((c) => c.body.p_risk);
          if (JSON.stringify(sent) !== JSON.stringify(['bold'])) fails.push('HS-14 the leader\'s Bold press sent ' + JSON.stringify(sent) + ' (want ONE hr_hunt_risk_set, bold)');
        }
      } else fails.push('HS-14 the town did not mount');
      await ctx.close();
    }

    if (run('HS-22')) for (const town of [false, true]) { // HS-22 THE PHONE BAR at 922x423 (v0.2.23 gate: 874 x 178, 42% of the screen)
      const tag = town ? 'in town' : 'in a hunt';
      /* three party invites waiting: three alert lines, so the stack has a height to collide with */
      const { ctx, page, s, up } = await open({ viewport: { width: 922, height: 423 }, town, prep: (sc) => {
        sc.env.party_invites = [1, 2, 3].map((n) => ({ id: '00000000-0000-4000-8000-00000000000' + n, hunt: 'mill_cellar', from: 'Mira' }));
      } });
      if (up) {
        await wait(page, () => { const a = document.querySelector('[data-hs-widget="alerts"]'); return !!a && a.getBoundingClientRect().height >= 60; });
        const rect = (sel) => page.evaluate((q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, h: b.height }; }, sel);
        const bar = await rect('.hb-bar'), alerts = await rect('[data-hs-widget="alerts"]');
        if (!bar || bar.h > 100) fails.push('HS-22 ' + tag + ' the phone bar is ' + (bar && Math.round(bar.h)) + ' px tall (want <= 100)');
        if (!alerts || alerts.h < 60) fails.push('HS-22 ' + tag + ' CONTROL: three invites made no alert stack (' + (alerts && Math.round(alerts.h)) + ' px)');
        else if (bar && alerts.bottom > bar.top) fails.push('HS-22 ' + tag + ' the alerts reach ' + Math.round(alerts.bottom) + ', below the bar top ' + Math.round(bar.top));
        /* A stack that GROWS after it was placed (a new line, a late stylesheet) still ends above the bar: it is
           re-placed at its new size, never grown down over the bar's buttons (v0.2.24 run 39670839568: the
           "No thanks" of an invite took the Fight settings press on a runner). */
        if (!town) {
          /* no envelope lands meanwhile (its repaint would re-place the stack and hide the bug): the settles are held */
          s.holdAccrue = true;
          const frames = () => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
          await until(() => !s.accrueLive);
          await page.evaluate(() => new Promise((ok) => setTimeout(ok, 0)));
          await frames();
          const grow = await page.addStyleTag({ content: '[data-hs-widget="alerts"] { padding-bottom: 48px !important; }' });
          const clear = (q) => { const a = document.querySelector(q.a).getBoundingClientRect(), b = document.querySelector(q.b).getBoundingClientRect(); return a.height > 0 && a.bottom <= b.top; };
          await frames();
          const grown = await rect('[data-hs-widget="alerts"]'), bar2 = await rect('.hb-bar');
          s.release('accrue');
          if (!grown || !bar2 || grown.bottom > bar2.top || grown.h < (alerts ? alerts.h + 40 : 100)) fails.push('HS-22 an alert stack that grew after it was placed reaches ' + (grown && Math.round(grown.bottom)) + ', below the bar top ' + (bar2 && Math.round(bar2.top)) + ' (' + (grown && Math.round(grown.h)) + ' px tall)');
          await grow.evaluate((n) => n.remove());
          await wait(page, clear, { a: '[data-hs-widget="alerts"]', b: '.hb-bar' });
        }
        /* Stance, chase and distance stay on the phone bar; the target and the gold are a sheet: shut, then open on the bar's sliders, on top, then shut on Escape. */
        const onTopFn = () => { const c = document.querySelector('.hb-pl-more [data-opt="target_mode"]'); const b = c.getBoundingClientRect();
          const h = document.elementFromPoint(b.left + 6, b.top + 6); return b.width > 0 && b.right <= innerWidth && b.left >= 0 && (h === c || c.contains(h)); };
        const onTop = () => page.evaluate(onTopFn);
        if (await onTop()) fails.push('HS-22 ' + tag + ' the fight settings show on the bar before its sheet is opened');
        /* No alert over the Party panel (its HP and MP rows) */
        const party = await rect('.hp-party');
        if (party && alerts && !(alerts.right <= party.left || alerts.left >= party.right || alerts.bottom <= party.top || alerts.top >= party.bottom)) {
          fails.push('HS-22 ' + tag + ' the alerts lie over the Party panel: ' + JSON.stringify([alerts, party]));
        }
        await page.click('.hb-plaque .hb-more');
        await page.waitForTimeout(300);
        await wait(page, onTopFn);
        if (!(await onTop())) fails.push('HS-22 ' + tag + ' the bar’s settings button did not slide the fight settings out on top');
        /* The sheet opens inside the World, under the hunt bar: Leave hunt and the icon row stay in reach (gate P3). */
        const sheet = await rect('.hb-pl-more'), ht = town ? null : await rect('.ht-bar');
        if (sheet && ht && !(sheet.top >= ht.bottom || sheet.left >= ht.right || sheet.right <= ht.left)) fails.push('HS-22 the fight settings sheet covers the hunt bar: ' + JSON.stringify([sheet, ht]));
        if (sheet && sheet.top < 40) fails.push('HS-22 ' + tag + ' the fight settings sheet starts at ' + Math.round(sheet.top) + ', over the top strip');
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        await wait(page, (src) => !(0, eval)(src)(), String(onTopFn));
        if (await onTop()) fails.push('HS-22 ' + tag + ' Escape did not close the fight settings sheet');
        /* An open window (Configure action, from a slot) has no alert drawn over it (gate P1: they hid its item names). */
        await page.click('.hb-socket[data-slot="2"]');
        if (await wait(page, () => document.querySelector('[data-hs-win="configure-action"]:not(.is-leaving)'), null)) {
          await page.waitForTimeout(300);
          const over = await page.evaluate(() => {
            const w = document.querySelector('[data-hs-win="configure-action"]').getBoundingClientRect(), a = document.querySelector('[data-hs-widget="alerts"]');
            const hits = [];
            for (const line of a.querySelectorAll('*')) {
              const b = line.getBoundingClientRect();
              const x0 = Math.max(b.left, w.left), x1 = Math.min(b.right, w.right), y0 = Math.max(b.top, w.top), y1 = Math.min(b.bottom, w.bottom);
              if (!(x1 > x0 && y1 > y0)) continue;
              const h = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
              if (a.contains(h)) hits.push(String(h.className || h.tagName));
            }
            return hits;
          });
          if (over.length) fails.push('HS-22 ' + tag + ' an alert draws over the open Configure action window: ' + over.slice(0, 3).join(','));
          await page.keyboard.press('Escape');
          await wait(page, () => !document.querySelector('[data-hs-win="configure-action"]'));
        } else fails.push('HS-22 ' + tag + ' a bar slot did not open Configure action');
        /* A slot's tooltip draws over the alert stack beside it (v0.2.23 gate P2a): every point where the two meet is the tooltip's. */
        /* a real hover: whatever covers the slot takes it (then no tooltip, and the rule says so) */
        /* the last slot the phone bar shows (the bar redesign, Tyler 12-20: a phone keeps only the empties that close its last column, so slot 8
           is not drawn), the one nearest the alerts */
        const lastShown = await page.evaluate(() => { const s = Array.from(document.querySelectorAll('.hb-slot:not([hidden])')).sort((p, q) => Number(q.style.order) - Number(p.style.order))[0]; return s ? s.getAttribute('data-slot') : '8'; });
        await page.hover('.hb-slot[data-slot="' + lastShown + '"]', { timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(300);
        if (!town) await wait(page, () => document.querySelector('.hb-tip').classList.contains('is-on'));
        const tipOver = await page.evaluate(() => {
          const t = document.querySelector('.hb-tip'), a = document.querySelector('[data-hs-widget="alerts"]');
          if (!t.classList.contains('is-on')) return 'no tooltip';
          t.style.pointerEvents = 'auto';
          const tb = t.getBoundingClientRect(), ab = a.getBoundingClientRect();
          const x0 = Math.max(tb.left, ab.left) + 4, x1 = Math.min(tb.right, ab.right) - 4, y0 = Math.max(tb.top, ab.top) + 4, y1 = Math.min(tb.bottom, ab.bottom) - 4;
          if (!(x1 > x0 && y1 > y0)) return 'apart';
          const out = [];
          for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) { const h = document.elementFromPoint(x, y); if (!t.contains(h)) out.push(String(h && h.className)); }
          t.style.pointerEvents = '';
          return out.length ? out.join(',') : 'ok';
        });
        if (!town && tipOver !== 'ok') fails.push('HS-22 the slot tooltip does not draw over the alerts: ' + tipOver);
      } else fails.push('HS-22 the phone screen did not mount ' + tag);
      await ctx.close();
    }
    /* HS-22 on the smaller phones too (lane/b-widget-move-fold 10-25 reported 104 px at 844x390, which put a shown
       analyzer in the bar's row): at most 100 px tall at 844x390 and 667x375, in a hunt and in town. */
    if (run('HS-22')) for (const [w, h] of [[844, 390], [667, 375]]) for (const town of [false, true]) {
      const tag = w + 'x' + h + (town ? ' in town' : ' in a hunt');
      const { ctx, page, up } = await open({ viewport: { width: w, height: h }, town });
      const bh = up ? await page.evaluate(() => document.querySelector('.hb-bar').getBoundingClientRect().height) : null;
      if (bh === null || bh > 100) fails.push('HS-22 ' + tag + ' the phone bar is ' + (bh === null ? 'not mounted' : Math.round(bh) + ' px tall (want <= 100)'));
      await ctx.close();
    }

    if (shots) { // the phone size class
      const { ctx, page, up } = await open({ viewport: { width: 922, height: 423 } });
      if (up) {
        await page.waitForTimeout(500);
        await page.screenshot({ path: join(shots, 'hunt-922x423.png') });
        await page.keyboard.press('j');
        await page.waitForTimeout(400);
        await page.screenshot({ path: join(shots, 'hunt-922x423-settings.png') });
        await page.keyboard.press('j');   // the phone sheet: the category list, then one page
        await page.keyboard.press('Escape');
        await wait(page, () => document.querySelector('[data-hs-win="settings"] .st-tab'));
        await page.waitForTimeout(300);
        await page.screenshot({ path: join(shots, 'hunt-922x423-settings-list.png') });
        await page.click('[data-hs-win="settings"] .st-tab[data-cat="combat_text"]');
        await page.waitForTimeout(200);
        await page.screenshot({ path: join(shots, 'hunt-922x423-settings-page.png') });
      } else fails.push('HS-1 the phone size did not mount');
      await ctx.close();
    }
  } catch (e) { if (e !== STOP) throw e; } finally {
    await browser.close();
    server.close();
  }
  return fails;
}

const MUTANTS = [
  /* The mutants planted in modules with no DOM are proven in Node (tests/hunt-screen-pure.mjs): a new one goes there, by the rule
     id that catches it here. These need the page: the widgets, the windows, the stylesheets, the layout data and the clocks. */
  /* Tyler 2026-12-06 (HS-8): Configure action's heads hide behind the pinned pick; a hovered shot shows the slot's rune section */
  ['Configure\'s heads stick behind the pinned pick again (HS-8)', 'src/styles/hunt.css', '.ca-pinned.is-on + .ca-runs .ca-head { top: 33px; }\n', ''],
  ['Configure\'s heads go see-through again, rows read through them (HS-8)', 'src/styles/hunt.css', 'min-height: 28px; background: var(--bg-1);', 'min-height: 28px; background: var(--surf-sunken);'],
  ['a hovered row shows the pick\'s rune section again (HS-8)', 'src/shell/windows/configure-action.js', 'patchRunes(root, showsPick ? d : { action: {} }, {', 'patchRunes(root, d, {'],
  /* Tyler 2026-12-06 (HS-33): one hero line a panel, the secondary rows folded and the pick kept */
  ['the analyzer\'s Per hour starts open again (HS-33)', 'src/shell/hud-folds.js', "  'an.rates': false,", "  'an.rates': true,"],
  ['the hero line is set at the rows\' size (HS-33)', 'src/styles/hunt.css', '.ha-big b { font-size: var(--t-num);', '.ha-big b { font-size: var(--t-micro);'],
  ['a fold press is not kept (HS-33)', 'src/shell/hud-folds.js', "  if (cs && typeof cs.setResidue === 'function') cs.setResidue('hudFolds', next);\n", ''],
  ['the fold residue is not allowlisted (HS-33)', 'src/session/residue.js', '  hudFolds: sanitizeHudFolds,', ''],
  ['a seat\'s health bar is the small gauge again (HS-33)', 'src/styles/hunt.css', '.hp-main > .hh-gauge { height: 22px; }', '.hp-main > .hh-gauge { height: 18px; }'],
  /* UI audit 2026-11-18 (HS-32): Summary in a hunt is the hunt on now; the analyzer's list ends on a whole row */
  ['Summary in a hunt shows the hunt before again (HS-32)', 'src/shell/windows/hunt-summary.js', 'const list = [...(now ? [now] : []), ...sanitizeSummaries(summariesOf(cs))];', 'const list = sanitizeSummaries(summariesOf(cs));'],
  ['the analyzer\'s list ends mid-row again (HS-32)', 'src/shell/widgets/analyzer.js', "  if (cut < foot) box.style.maxHeight = Math.max(0, Math.floor(cut - top)) + 'px';", ''],
  /* lane/c-target-kind: the First target is the server's, and one press is one intent (HS-29) */
  ['the First target shows the pick before the server confirms (HS-29)', 'src/shell/widgets/first-target.js', "  if (v !== null) prop(sel, 'value', v);", "  if (v !== null && !pending) prop(sel, 'value', v);"],
  ['the First target is off with no reason on screen (HS-29)', 'src/shell/widgets/first-target.js', "v === null ? t('bar.first_target_unknown')", "false ? t('bar.first_target_unknown')"],
  ['the First target sends nothing (HS-29)', 'src/shell/widgets/first-target.js', '  const r = await answerWithin(() => setTargetKind(ctx.account, cs, hunt, want));', "  const r = { ok: true };"],
  ['the phone fight sheet is cut at both ends again (HS-29)', 'src/styles/hunt.css', '  .hb-pl-more { justify-content: safe center; overflow-y: auto; overscroll-behavior: contain; }\n', ''],
  /* playtest v0.2.127: the Effects door opens Settings, but not on Effects (HS-12) */
  ['the Effects door opens Settings on its first page (HS-12)', 'src/shell/windows/settings.js', "if (want && SETTING_CATEGORIES.some((c) => c.id === want))", 'if (false)'],
  ['the shell rebuilds a component on every paint', 'src/shell/shell.js', 'if (render.patch) render.patch(el, ctx);', 'if (render.patch) { el.innerHTML = render(ctx); render.patch(el, ctx); }'],
  ['keyed rows rebuild every row (HS-2: a new envelope patches the party row it drew)', 'src/render/paint.js', 'let el = held.get(k) || (kept && kept.get(k));', 'let el = null;'],
  ['a setting shows before the server confirms', 'src/shell/widgets/settings-intent.js', [["  attr(root, 'data-pending', true);\n", "  attr(root, 'data-pending', true);\n  root.__want = el;\n"],
    ["else if (key === 'stance') attr(el, 'aria-pressed', String(v === el.getAttribute('data-val')));", "else if (key === 'stance') attr(el, 'aria-pressed', String(pending ? root.__want === el : v === el.getAttribute('data-val')));"]]],
  ['controls stay on while an intent is in flight', 'src/shell/widgets/settings-intent.js', "prop(el, 'disabled', pending || v === null);", "prop(el, 'disabled', v === null);"],
  /* Re-anchored 12-20 (the bar redesign): the count moved from the hub to the Food socket, which shows the server's count less the uses played
     since; the fault is a count read off the bag instead (Brannoc 10-22's "Food ×0" mid-hunt). */
  ['the food socket counts the bag mid-hunt, not the hunt bag (HS-18, Brannoc 10-22)', 'src/shell/widgets/consume-sockets.js', "  return Number.isInteger(s.count) && !kinds.has(s.action.id) ? stockNow(s.count, used, s.action.id) : carried(s.action, bag);", "  return carried(s.action, bag);"],
  /* the fast-forward playtest 2026-12-06 (HS-18): 400 Cooked Shark no slot named read "Food ×400" */
  ['the food socket\'s hover never names food no bar slot names (HS-18)', 'src/shell/widgets/action-bar.js', "  const idle = kind === 'food' ? foodOf(carriedNow(ctx.character), set).idle : null;", "  const idle = kind === 'food' ? foodOf(carriedNow(ctx.character), null).idle : null;"],
  ['the analyzer never says why heroes read different XP/h (HS-33)', 'src/styles/hunt.css', '.ha-xp-note { grid-column: 1 / -1;', '.ha-xp-note { display: none; grid-column: 1 / -1;'],
  ['the analyzer ignores the premium gate', 'src/shell/widgets/analyzer.js', 'const premium = isPremium(ctx.character);', 'const premium = true;'],
  ['a null per_hour shows dashes, not "Per hour after 10 min."', 'src/shell/widgets/analyzer.js', "prop(sec.querySelector('.ha-later'), 'hidden', v.rated);", "prop(sec.querySelector('.ha-later'), 'hidden', true);"],
  ['Configure action never warns a heal slot', 'src/shell/windows/configure-action.js', "healWarning(d, set, blow, vitalsOf(cs).hpMax)", "''"],
  ['a spell the weapon cannot cast reads like a castable one', 'src/shell/windows/configure-action.js', "  cls(el, 'is-locked', !!r.locked);", ''],
  ['Configure action never says a locked spell stays struck', 'src/shell/windows/configure-action.js', "  text(root.querySelector('.ca-weapon'), weaponWarning(d.action, set.discipline, set.role, skillsOf(cs)));", ''],
  ['the phone sheet cuts the heal warning to one line and says it nowhere whole', 'src/shell/windows/configure-action.js', "  markup(root.querySelector('.ca-d-warn'), warn);", ''],
  ['a lone hero is never warned of the King', 'src/shell/windows/configure-action.js', 'biggestBlowOn(h.huntId)', "(p && p.members.length > 1 ? biggestBlowOn(h.huntId) : null)"],
  ['the Hunts window keeps saying "On the way" while hunting', 'src/shell/windows/hunts.js', "  if (sc.msg && sc.msg === sc.enterMsg && (now || (h && h.ended))) { sc.msg = ''; sc.enterMsg = null; }\n", ''],
  ['the Hunts window stays over the hunt it entered (HS-9b, playtest 2026-10-24)', 'src/shell/windows/hunts.js', "    queueMicrotask(() => { ctx.wm.close('hunts'); if (by && by !== 'hunts' && !(ctx.wm.row(by) || {}).home) ctx.wm.close(by); ctx.wm.close('tally'); if (ctx.wm.clearWay) ctx.wm.clearWay(); });\n", ''],
  ['an edge panel never steps out of the hunt bar’s way', 'src/shell/shell.js', "        for (const p of at.push) edgeEls[p.i].style.top = p.top + 'px';\n", ''],
  /* HS-28 (designer 2026-11-11): the fight stays clear at 1024x768. */
  ['the analyzer starts open over the fight at 1024 (HS-28)', 'src/data/hud-widgets.js', "when: 'hunt', folded: 'narrow',", "when: 'hunt',"],
  ['a lone hero\'s Party panel starts open at 1024 (HS-28)', 'src/data/hud-widgets.js', "when: 'hunt', folded: 'narrow-alone',", "when: 'hunt',"],
  ['the fold width is never read (HS-28)', 'src/shell/shell-hud.js', 'narrow: () => host.innerWidth <', 'narrow: () => false && host.innerWidth <'],
  ['every desktop folds the analyzer (HS-28)', 'src/styles/tokens.css', '--hud-fold-below: 1280px;', '--hud-fold-below: 4000px;'],
  ['the folded Tally hides its count (HS-28)', 'src/styles/shell.css', '.hs-widget.is-folded .hs-tally-sum:not(:empty) { display: inline; }', '.hs-widget.is-folded .hs-tally-sum:not(:empty) { }'],
  ['Hunt details leaves a folded analyzer folded (HS-28)', 'src/shell/widgets/hunt-topbar.js', "    if (hud.layoutOf('analyzer').folded) hud.setFolded('analyzer', false);\n", ''],
  ['the hunt bar never slides clear of the edge panels', 'src/shell/shell.js', "        e.style.left = at.left + 'px';\n", ''],
  ['the hunt bar draws no tutorial card under itself', 'src/shell/widgets/hunt-topbar.js', "const html = leaving && !over ? '' : pointerFor(ctx, !over);", "const html = '';"],
  /* re-aimed 2026-11-15 (lane/a-audit-ui-1, audit F1): the desktop card is placed by the dock rule now, which overrides the old
     `.hs-widget > .hs-pointer` line, so a top planted there no longer reached the card; the dock's place lost, the card stands at the hunt bar's own corner, over it */
  ['the tutorial card hangs over the hunt bar', 'src/styles/shell.css', '.hs-widget.is-hunt-topbar.is-coach-docked > .hs-pointer { left: var(--coach-x); top: var(--coach-y); }', '.hs-widget.is-hunt-topbar.is-coach-docked > .hs-pointer { left: 0; top: 0; }'],
  ['one press of Leave hunt leaves (HS-15)', 'src/shell/widgets/hunt-topbar.js', "const asked = btn.hasAttribute('data-sure');", 'const asked = true;'],
  ['Leave hunt stays armed for good (HS-15)', 'src/shell/widgets/hunt-topbar.js', 'const SURE_MS = 10000;', 'const SURE_MS = 4e6;'],
  ['an ended hunt still offers Leave hunt','src/shell/widgets/hunt-topbar.js', "  prop(leave, 'hidden', over && !leave.hasAttribute('data-pending'));\n", ''],
  ['Leave hunt forgets a pending leave', 'src/shell/widgets/hunt-topbar.js', "  const cd = over ? null : ctx.character.leaveCountdown(typeof ctx.passNow === 'function' ? ctx.passNow() : undefined);", "  const cd = null;"],
  ['the leave countdown reads the device clock', 'src/session/character-session.js', "leaveCountdown(at, Number.isFinite(at0) ? this.timeline.serverNowAt(at0) : this.serverNow(),", "leaveCountdown(at, Date.now(),"],
  ['the countdown waits for the settle after the press', 'src/session/character-session.js', "      this._leaveAsk = leaveAskOf(ans.body.session);\n", ""],
  ['a late close never says so', 'src/shell/widgets/hunt-topbar.js', "late: 'hud.leaving_late'", "late: 'hud.leaving_now'"],
  ['the countdown line is not shown', 'src/shell/widgets/hunt-topbar.js', "  prop(line, 'hidden', !leaving || over);", "  prop(line, 'hidden', true);"],
  ['the leave closes a whole poll late', 'src/session/hunt-poll.js', "  return closeMs === null ? ms : Math.min(ms, closeMs);", "  return ms;"],
  ['a free character gets no basic analyzer', 'src/shell/widgets/analyzer.js', 'const a = analyzerOf(ctx.character);', 'const a = premium ? analyzerOf(ctx.character) : null;'],
  ['the Training tab drops each skill\'s next level in', 'src/shell/widgets/analyzer.js', "text(li.querySelector('.ha-eta'), it.nextMs === null ? '' : t('hud.an_next_in', { time: hoursMinutes(it.nextMs) }));", ''],
  ['the metric picker is a hard-coded list', 'src/shell/windows/configure-action.js', "options(METRICS.map((m) => [m.id, m.say]))", "options([['self_hp_pct', 'My HP %'], ['self_mana_pct', 'My mana %']])"],
  ['the controls stay on while a bar intent is in flight', 'src/shell/windows/configure-action.js', '  const off = s.pending;', '  const off = false;'],
  ['the bar hides in town', 'src/data/hud-widgets.js', "removable: true, when: 'always',\n    phone: Object.freeze({ dy: 2 }),", "removable: true, when: 'hunt',\n    phone: Object.freeze({ dy: 2 }),"],
  ['the comparison never shows', 'src/shell/windows/configure-action.js', '  const cmp = hover && picked && hover !== picked ? compareLines(hover, picked) : [];', '  const cmp = [];'],
  ['a party member presses the Risk', 'src/shell/windows/company-pane.js', "    prop(b, 'disabled', !d || o.pending || o.follower);", "    prop(b, 'disabled', !d || o.pending);"],
  ['the modal docks instead of centring', 'src/shell/window-manager.js', "  const isModal = (id) => rows.get(id).modal === true;", "  const isModal = () => false;"],
  ['the mana gauge hides for a hero with no pool', 'src/shell/widgets/vitals-hub.js', "  fill(el.querySelector('.hb-vit.is-mana .hb-vit-fill'), share(v.mana, v.manaMax));", "  fill(el.querySelector('.hb-vit.is-mana .hb-vit-fill'), share(v.mana, v.manaMax));\n  el.querySelector('.hb-vit.is-mana').style.display = v.manaMax > 0 ? '' : 'none';"],
  ['the hub keeps the first level it drew', 'src/shell/widgets/vitals-hub.js', '  const level = v.level;', '  const level = 24;'],
  ['the HP bar does not follow the server', 'src/shell/widgets/vitals-hub.js', "  fill(el.querySelector('.hb-vit.is-hp .hb-vit-fill'), share(v.hp, v.hpMax));", "  fill(el.querySelector('.hb-vit.is-hp .hb-vit-fill'), 1);"],
  ['a drop onto an action moves it without asking', 'src/shell/widgets/action-bar.js', '    else openDropMenu(ctx, el, hit, from, to, bar);', '    else runDrop(ctx, el, (b) => swapPlan(b, from, to));'],
  ['the status line stays after a drop', 'src/shell/widgets/action-bar.js', ".then((r) => { text(msg, r.ok ? '' : refusalWords(r.error)); renderActionBar.patch(el, ctx); });", ".then((r) => { text(msg, r.ok ? 'Moving it…' : refusalWords(r.error)); renderActionBar.patch(el, ctx); });"],
  ['a refused drop leaves the line on Moving it', 'src/shell/widgets/action-bar.js', ".then((r) => { text(msg, r.ok ? '' : refusalWords(r.error)); renderActionBar.patch(el, ctx); });", ".then((r) => { text(msg, r.ok ? '' : 'Moving it…'); renderActionBar.patch(el, ctx); });"],
  /* The record is deep-frozen (envelope.js), so an optimistic move can only be a client-side overlay the bar paints from. */
  ['a drop moves the bar before the server answers', 'src/shell/widgets/action-bar.js', [
    ["  text(msg, t('widgets.moving_it'));", "  text(msg, t('widgets.moving_it')); el.__plan = plan(serverBar(ctx.character));"],
    ['  const slots = s ? Array.from({ length: SLOTS }, (_, i) => s.slots[i] || { empty: true }) : [];',
      '  const slots = s ? Array.from({ length: SLOTS }, (_, i) => (el.__plan ? (el.__plan[i] ? Object.assign({ usable: true }, el.__plan[i]) : null) : s.slots[i]) || { empty: true }) : [];']]],
  ['the hub prints the server’s per-minute mana regen as /s', 'src/shell/widgets/vitals-hub.js', "regen(hero.manaPerS) : ''", "regen(hero.manaPerS * 60) : ''"],
  ['the hub prints regen with two decimals', 'src/shell/widgets/vitals-hub.js', "dec(r.toFixed(1))", "dec(r.toFixed(2))"],
  ['a struck slot carries no glyph', 'src/shell/widgets/action-bar.js', "g.innerHTML = seen ? glyphSvg(ctx.glyphs, seen.glyph) : '';", "g.innerHTML = seen && !seen.strike ? glyphSvg(ctx.glyphs, seen.glyph) : '';"],
  ['the panel’s chase sends nothing', 'src/shell/widgets/settings-intent.js', "  if (key === 'chase') { const c = valueOf(s, key, cs); return c === null ? null : { chase: !c }; }", "  if (key === 'chase') return null;"],
  /* Tyler 10-25: the bar is configurable IN TOWN from the server's projected picks; the client fills nothing (HS-27). */
  ['the fight panel locks a value the server sent in town (HS-27)', 'src/shell/widgets/settings-intent.js', "  return v === undefined || v === null ? null : v;", "  return null;"],
  ['the client fills an unset option with its own pick (HS-27)', 'src/shell/widgets/settings-intent.js', "  return v === undefined || v === null ? null : v;", "  return v === undefined ? null : v === null ? 'nearest' : v;"],
  ['the hub keeps an ended hunt’s in-fight regen', 'src/shell/widgets/vitals-hub.js', '  const hero = h && !h.ended ? h.hero : null;', '  const hero = h ? h.hero : null;'],
  ['the gold to keep shows the typed value before the server confirms', 'src/shell/widgets/settings-intent.js', "(pending || el.ownerDocument.activeElement !== el)", "(!pending && el.ownerDocument.activeElement !== el)"],
  ['the gold to keep sends nothing', 'src/shell/widgets/settings-intent.js', ": { gold_floor: n };", ": null;"],
  ['a press on the panel sends on pointerdown', 'src/shell/widgets/action-bar.js', "    if (ev.type !== (hit.tagName === 'SELECT' || hit.tagName === 'INPUT' ? 'change' : 'click')) return;", "    if ((hit.tagName === 'SELECT') !== (ev.type === 'change')) return;"],
  ['a cast never cools its slot', 'src/shell/widgets/action-bar.js', '  const on = left > 0;', '  const on = false;'],
  ['the ember stands still', 'src/shell/widgets/action-bar.js', "style.height = (Math.round((1 - left / r.cdMs) * 1000) / 10) + '%';", "style.height = '50%';"],
  ['a slot that comes back builds a new icon', 'src/render/paint.js', '  const el = k ? (m.get(k) || build()) : null;', '  const el = k ? build() : null;'],
  ['a loot line that comes back is built again', 'src/shell/widgets/analyzer.js', '    keep: true,\n', ''],
  ['an atlas is decoded once per caller', 'src/world/atlas.js', 'return atlasImageUrl(o, set).then((url) => heldImage(o.doc, url));', "return atlasImageUrl(o, set).then((url) => heldImage(o.doc, url + '&n=' + Math.random()));"],
  ['the phone bar keeps the whole panel (HS-22)', 'src/styles/hunt.css', '  .hb-pl-more { position: fixed;', '  .hb-pl-more { display: contents; } .hb-xx { position: fixed;'],
  ['the desktop bar keeps the settings form open (HS-12)', 'src/styles/hunt.css', 'transform: translateY(8px); visibility: hidden;', 'transform: translateY(8px); visibility: visible;'],
  ['the phone hub keeps the desktop\'s tall bars (HS-22)', 'src/styles/hunt.css', '  .hb-vit { height: 17px; padding: 0 4px; gap: 4px; }', '  .hb-vit { height: 26px; padding: 0 4px; gap: 4px; }'],
  ['a slot\'s hover names it by its index, not the grid\'s number (HS-20)', 'src/shell/widgets/action-bar.js', "tipHtml(i, ctx, kind, li.style.order === '' ? i : Number(li.style.order));", 'tipHtml(i, ctx, kind);'],
  ['the group heal\'s reason runs to three lines over its icon (HS-20)', 'src/data/text/bar.js', "say_hurt: '{n}+ hurt allies',", "say_hurt: 'Needs {n}+ hurt allies in the party',"],
  ['the world HUD stays under the alerts while a tooltip is open (HS-22)', 'src/styles/hunt.css', '.hb-buy.is-on) { z-index: 7; }', '.hb-buy.is-on) { z-index: 2; }'],
  ['the phone alerts dock on the left, over the Party panel (HS-22)', 'src/data/hud-widgets.js', "phone: Object.freeze({ anchor: 'br', dx: 4, dy: 104 }),", "phone: Object.freeze({ anchor: 'bl', dx: 4, dy: 160 }),"],
  ['the phone alerts draw over an open window (HS-22)', 'src/styles/hunt.css', '  :root:has(.hs-win.is-modal:not(.is-leaving)) .hs-widget.is-alerts { visibility: hidden; }', '.hs-widget.is-alerts { }'],
  ['the fight settings sheet starts at the top of the screen (HS-22)', 'src/shell/widgets/action-bar.js', "    sheet.style.top = Math.round(Math.max(box.top, hb ? hb.bottom + 4 : box.top)) + 'px';", "    sheet.style.top = '0px';"],
  ['a widget that grows after it is placed is never placed again (HS-22)', 'src/shell/shell.js', 'const sized = host.ResizeObserver ? ', 'const sized = false ? '],
  ['the picker card never shows the personal best (HS-24)', 'src/shell/windows/hunt-detail.js', "['.hw-hunt-best-top', best && best.best]", "['.hw-hunt-best-top', null]"],
  ['the raw Level XP row says "before bonuses" again (HS-25)', 'src/shell/windows/hunt-summary.js', "['rawXpH', t('hud.an_raw_xp_h'), whole]", "['rawXpH', 'Level XP per hour before bonuses', whole]"],
  ['a free summary shows raw XP per hour (HS-25)', 'src/shell/windows/hunt-summary.js', "prop(dd.parentNode, 'hidden', !!cur.train || cur[k] === null || cur[k] === undefined);", "prop(dd.parentNode, 'hidden', !!cur.train);"],
  ['a docked window covers the analyzer again (HS-26)', 'src/shell/shell.js', "clearOfDock(home, fixed, others, DOCK_EDGE, stage) : home.left,", 'home.left : home.left,'],
  ['the moved analyzer moves the camera (HS-26)', 'src/shell/shell.js', 'const left = dockHome.has(el) ? dockHome.get(el) : r.left - b.left;', 'const left = r.left - b.left;'],
];

/* THE RULES A MUTANT RUNS (lane/inpage-timeouts3, 2026-12-04: Hunt screen shard 9 of 13 ran 21.2 min of in-page-15's 34 on 47336044489, three of
   its six mutants 4.6 to 4.9 min each, caught by HS-20, HS-21 and HS-32 after walking every block before theirs). A mutant runs only the blocks
   that read the rule on record as its catch (tests/hunt-screen.mutant-rules.json, refreshed by tools/mutant-gate.mjs --rules-from) or a rule its
   name says. A mutant with neither runs every block; a rule no block reads runs none, and the mutant reads ESCAPED. */
async function caughtRules() {
  try { return JSON.parse(await readFile(join(ROOT, 'tests', 'hunt-screen.mutant-rules.json'), 'utf8')); } catch { return {}; }
}
function rulesOf(name, caughtBy) {
  const ids = [...new Set([caughtBy[name], ...(name.match(/\bHS-\d+[a-z]?\b/g) || [])].filter(Boolean))];
  return ids.length ? ids : null;
}

/* Seconds per mutant on a GitHub runner (tests/hunt-screen.mutant-times.json); none read = every mutant booked alike. */
async function mutantSeconds() {
  try { return JSON.parse(await readFile(join(ROOT, 'tests', 'hunt-screen.mutant-times.json'), 'utf8')).seconds || {}; } catch { return {}; }
}

/* A shard's booked mutant time. A job is ~1-8 min of setup (installs took 0.4-7.7 min on runs 40034325773..
   40043808165), ~3.4 min of clean control and, in in-page-3, ~3.4 min of plain run (re-measured on 40043808165):
   18 min of mutants keeps every job under 30 min of its 40 (25% headroom) in the slow-install case. Over it,
   add a shard (smoke.yml + ci-shape --write); re-measure the times file when a release runs every mutant. */
const SHARD_BUDGET_S = 18 * 60;

/** --shard-plan (no browser): smoke.yml registers shards 1..N of one N, the plan for that N is a
    partition of MUTANTS, and no shard is booked over SHARD_BUDGET_S. Then four planted defects must
    each be caught, so the check has been red. Exit code. */
async function shardPlan() {
  const yml = await readFile(join(ROOT, '.github', 'workflows', 'smoke.yml'), 'utf8');
  const names = MUTANTS.map(([name]) => name);
  const seconds = await mutantSeconds();
  const judge = (text, plan = planShards, budget = SHARD_BUDGET_S) => {
    const out = [];
    const reg = [...text.matchAll(/node tests\/hunt-screen\.mjs --mutate --shard=(\d+)\/(\d+)/g)].map((m) => [+m[1], +m[2]]);
    const ns = [...new Set(reg.map(([, n]) => n))];
    if (ns.length !== 1) return [`smoke.yml registers hunt-screen shards of ${ns.length} different N (${ns.join(', ') || 'none'})`];
    const n = ns[0];
    for (let k = 1; k <= n; k++) {
      const c = reg.filter(([x]) => x === k).length;
      if (c !== 1) out.push(`shard ${k}/${n} is registered ${c} time(s) in smoke.yml`);
    }
    const p = plan(names, n, seconds);
    out.push(...checkShards(names, p));
    p.forEach((s, i) => { if (s.seconds > budget) out.push(`shard ${i + 1}/${n} is booked ${Math.round(s.seconds / 60)} min > ${Math.round(budget / 60)} — add a shard`); });
    return out;
  };
  const real = judge(yml);
  /* hunt-screen's own shards only: smoke.yml shards other suites too (alpha-windows --shard=K/2, 2026-10-22). */
  const reg = [...yml.matchAll(/node tests\/hunt-screen\.mjs --mutate --shard=\d+\/(\d+)/g)];
  const n = reg.length ? +reg[0][1] : 0;
  if (n) planShards(names, n, seconds).forEach((s, i) => console.log(`  shard ${i + 1}/${n}: ${s.names.length} mutants, ~${Math.round(s.seconds / 6) / 10} min booked`));
  for (const f of real) console.log('  ✗ ' + f);
  const planted = [
    ['a shard dropped from smoke.yml', judge(yml.replace(`hunt-screen.mjs --mutate --shard=${n}/${n}`, 'hunt-screen.mjs --mutate --shard-dropped'))],
    ['the old round-robin off by one (the last mutant runs nowhere)', judge(yml, (ns, k) => Array.from({ length: k }, (_, i) => ({ names: ns.slice(0, -1).filter((_, j) => j % k === i), seconds: 0 })))],
    ['a mutant planned twice', judge(yml, (ns, k, s) => { const p = planShards(ns, k, s); p[0].names.push(p[1].names[0]); return p; })],
    ['a shard booked over its budget', judge(yml, planShards, 60)],
  ];
  let vacuous = 0;
  for (const [label, found] of planted) {
    if (!found.length) vacuous++;
    console.log(`  ${found.length ? 'caught' : 'MISSED'}  planted: ${label}${found.length ? ' — ' + found[0] : ''}`);
  }
  const bad = real.length + vacuous;
  console.log(bad ? `hunt-screen --shard-plan: ${real.length} problem(s), ${vacuous} planted defect(s) missed`
    : `hunt-screen --shard-plan: ${names.length} mutants over ${n} shards, each exactly once, every shard within ${SHARD_BUDGET_S / 60} min; 4/4 planted defects caught`);
  return bad ? 1 : 0;
}

async function main() {
  if (process.argv.includes('--shard-plan')) process.exit(await shardPlan());
  const at = process.argv.indexOf('--shots');
  const shots = at > 0 ? resolve(process.argv[at + 1] || 'hunt-shots') : null;
  if (shots) await mkdir(shots, { recursive: true });
  if (!process.argv.includes('--mutate')) {
    const fails = await checks(null, shots);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'hunt-screen: ' + fails.length + ' rule(s) RED'
      : 'hunt-screen: panels mount; patch in place; intents only; the analyzer is the server’s; badge defaults; each log line once' + (shots ? ' (shots in ' + shots + ')' : ''));
    process.exit(fails.length ? 1 : 0);
  }
  /* --shard=K/N: the mutants split over N CI jobs (in-page-3 … in-page-9, in-page-14 … 16), BALANCED BY MEASURED TIME
     (2026-10-22: round-robin by count let shard 1/3 hit its 46-min limit on run 39765799475 — a mutant
     costs 2-155 s). planShards (tools/lib/mutant-scope.mjs) books each mutant at its seconds in
     tests/hunt-screen.mutant-times.json; checkShards proves the plan is a partition (every mutant in
     exactly one shard). --shard-plan checks the plan against smoke.yml without a browser. */
  const sh = process.argv.find((a) => a.startsWith('--shard='));
  const sm = sh ? /^--shard=(\d+)\/(\d+)$/.exec(sh) : null;
  if (sh && (!sm || +sm[1] < 1 || +sm[1] > +sm[2])) { console.log('  ✗ bad ' + sh + ' (want --shard=K/N, 1 <= K <= N)'); process.exit(1); }
  let shard = MUTANTS;
  if (sm) {
    const names = MUTANTS.map(([name]) => name);
    const plan = planShards(names, +sm[2], await mutantSeconds());
    const broken = checkShards(names, plan);
    if (broken.length) { console.log('  ✗ the shard plan is not a partition: ' + broken.join('; ')); process.exit(1); }
    const mineNames = new Set(plan[+sm[1] - 1].names);
    shard = MUTANTS.filter(([name]) => mineNames.has(name));
    console.log('  shard ' + sm[1] + '/' + sm[2] + ': ' + shard.length + ' mutant(s), ~' + Math.round(plan[+sm[1] - 1].seconds / 60) + ' min booked');
  }
  if (!shard.length) { console.log('  ✗ ' + sh + ' selects no mutant'); process.exit(1); }
  const tag = sm ? ' (shard ' + sm[1] + '/' + sm[2] + ')' : '';
  /* A push's gate hands over its diff (HR_MUTANT_SCOPE): only the mutants it can have moved run —
     the file a mutant patches changed, or its own entry here did; any other change to this file or
     to a tests/ helper it loads runs them all. No scope (nightly, manual, local) = all of them. */
  const scope = scopeMutants({ guard: 'tests/hunt-screen.mjs', root: ROOT, ...gateScope() });
  const onlyAt = process.argv.indexOf('--only');
  const onlyWords = onlyAt > 0 ? process.argv[onlyAt + 1] : null;
  const mine = (scope.all ? shard : shard.filter(([name]) => scope.keep.has(name))).filter(([name]) => !onlyWords || name.includes(onlyWords));
  if (onlyWords && !mine.length) { console.log('  ✗ --only ' + onlyWords + ' selects no mutant'); process.exit(1); }
  if (!scope.all) {
    console.log('  scope: ' + mine.length + ' of ' + shard.length + ' mutant(s)' + tag + ' touched by this diff');
    for (const [name] of mine) console.log('    ' + name + ' — ' + scope.why.get(name));
    if (!mine.length) { console.log('hunt-screen --mutate' + tag + ': no mutant in this shard is touched by this diff (the nightly sweep runs them)'); process.exit(0); }
  } else if (process.env.HR_MUTANT_SCOPE) console.log('  scope: every mutant — ' + scope.why);
  const clean = await cleanControl(() => checks(null, null));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  const caughtBy = await caughtRules();
  /* A mutant is caught only by a NAMED rule (HS-n); a run that throws is HARNESS, never a catch (tests/_mutant-verdict.mjs). */
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of mine) {
    let text = await readFile(join(ROOT, file), 'utf8');
    const pairs = Array.isArray(from) ? from : [[from, to]];
    const missing = pairs.find(([x]) => !text.includes(x));
    if (missing) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
    for (const [x, y] of pairs) text = text.replace(x, y);
    console.log(report(name, await judge(() => checks({ [file]: text }, null, { stopAtFirst: true, rules: rulesOf(name, caughtBy) })), counts));
  }
  console.log(exitOf(counts) ? 'hunt-screen --mutate' + tag + ': ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)' : 'hunt-screen --mutate' + tag + ': ' + mine.length + '/' + mine.length + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}
main();
