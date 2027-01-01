#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hud-reachable.mjs — EVERY PANEL AND WINDOW STAYS IN REACH AT EVERY DESKTOP SIZE; THE AWAY CARD TELLS THE TRUTH AND BLOCKS NOTHING.
//
//   node tests/hud-reachable.mjs                 the rules
//   node tests/hud-reachable.mjs --mutate        every planted defect must turn a named rule RED (each runs only the blocks of the rule its name ends on)
//   node tests/hud-reachable.mjs --mutate --only <words>   only the mutants whose name holds <words>
//   node tests/hud-reachable.mjs --mutate --shard=K/N      every Nth mutant from the Kth (smoke.yml's in-page-46 and in-page-54)
//   node tests/hud-reachable.mjs --shots <dir>   also write a screenshot per size, solo and in a party of 4
//
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
// ci-step: in-page-46 | HUD in reach (play.html)
// ci-run: node tests/hud-reachable.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hud-reachable.mjs --mutate --shard=1/2
// ci-step: in-page-54 | HUD in reach, mutants shard 2 of 2 (play.html)
// ci-run: node tools/mutant-gate.mjs node tests/hud-reachable.mjs --mutate --shard=2/2
//
// mutant-anchors: src/shell/shell.js src/shell/hud-room.js src/shell/hud.js src/shell/window-manager.js src/shell/away-recap.js src/shell/alerts.js src/styles/hunt.css src/styles/app.css src/shell/widgets/alerts.js src/shell/windows/away.js src/styles/summary.css src/data/shell-windows.js src/styles/windows.css src/world/core/camera.js
// mutant-writes-tree: no — page mutants are served overrides
//
// Three friends' panel, 2026-11-01 (art/review/player-feedback-2026-11-01/friends.txt on lane/f3-friends): below about 1550 px
// wide and 820 px tall the Hunt analyzer started 5 px above the window's foot, in a party the Party panel too, on a page that
// does not scroll: no friends' HP, no XP per hour, no Remove. play.html with supabase-js and the REST paths stubbed
// (tests/_client-harness.mjs), on tests/fixtures/hunt-envelope.json. The sizes are the panel's, plus the smallest and the commonest.
//   HR-1 ON SCREEN (each size, solo and a party of 4, resized live): every shown widget lies inside the window; no two World panels overlap
//   HR-2 IN REACH (the same): every member's HP and mana, every Remove, Leave party and Disband, the analyzer's fold and its XP
//        per hour each come into view by scrolling their own panel and take a press there; the page itself never scrolls
//   HR-3 THE BAR STAYS HOME (the same; Tyler 10-22): it is centred, a tall panel neither slides nor pushes it
//   HR-4 A PANEL THE PLAYER MOVED (saved in the residue at 1920x1080, folded to its title in the corner the bar then clears), with Chat
//        shut and with the Chat the player opened in the hunt (Enter): at a smaller window its title is on screen and takes a press,
//        never behind the bar
//   HR-5 WINDOWS (each size): every window's head and close are on screen and take a press. Two docked at 1920x1080 and a float
//        dragged to the far corner stay in reach when the window shrinks to 1024x600, and go back to their places when it grows
//   HR-6 THE ALERTS BLOCK NOTHING (each size, solo and a party of 4, Chat open): the card and its button are on screen and pressable
//        beside the Party panel and the Chat window, every Chat tab and the Party panel's presses take theirs; a full screen of
//        windows leaves it waiting hidden, and it comes back when one closes
//   HR-7 THE AWAY CARD FOLLOWS THE SERVER (CLAUDE.md §6): "Still hunting" with the stamina of the envelope now, replaced by the next
//        one; the hunt ending or another starting takes the card away, on screen and after a reload. A card about a hunt that ended
//        while away keeps saying so, with whether the hero can hunt now and for how long, the stamina of each envelope; however tall it
//        is, the centred card stays inside the screen with its one press and its OK in reach
//   HR-8 THE PHONE KEEPS ITS OWN RULES (922x423): no desktop room is written on the Party panel or the alerts
//   HR-9 A HUNT IN VIEW IS NOT AN ABSENCE: past the stamp's age with the page open, no "While you were away", and the stamp renews
//   HR-10 THE NEW-VERSION BANNER (live 1365x846, 2026-11-01: the launcher row lay over Reload and Later): raised and dismissed on a
//        live page at each size and two phones, its line and presses are clear, the launchers and every panel sit in the room below it
//        and take their presses, a window's close too; Later gives the room back
//   HR-11 NOTHING DOCKS WHERE THE HERO STANDS (audit 2026-11-15 F1, F13: the coach card and the away card lay on the hero at 1280x720): at each size,
//        Chat open, the shown alert card and an open coach card both stand clear of the point the camera frames (the middle of the World the published inset leaves)
//   HR-12 WHILE YOU WERE AWAY IS ONE CARD (UI audit 2026-11-18 #2: a seven-line paragraph at the left edge beside a summary that hid its numbers), at
//        1440x900 and 922x423, a hunt that ended while the page was closed: the card is the centred one (Tyler 2026-12-07), the alert lines and the
//        hunt summary say nothing beside it, what ended leads, the table's row (the Level from the stamp's server Level to the server's now, the
//        gold) is whole as the card opens, Hunt again is its one gold press and sends ONE hr_hunt_restart for that session, OK reads it, a reload
//        does not bring it back. Every press the card shows (Hunt again, Hunt summary, OK) lies whole in view as it opens, no scroll (UI audit wave 2: at
//        922x423 Hunt again lay under the fold behind the best find and the why, OK further down)
//   HR-14 THE BAR HOLDS ITS WIDTH WHATEVER IT SAYS (QA pass 11: at 1024 "Food: 4 gp each" widened it until its right frame left the screen, four-figure
//        HP and mana did at 1280): at 1014x652, 1024x768, 1280x720, 922x423 and 844x390, with the dearest store food, four-figure HP and mana, a fast
//        regen, a full stamina clock and a setup name at its 24 letters, the bar lies inside the screen by the World's edge, on a desktop it is one
//        width whatever it says and no hub word reaches a slot, every word is 12 px or more, and a word the bar cuts is whole in its tooltip
//   HR-15 AN ALERT NEVER COVERS THE HERO (QA pass 11: five alerts stood on the hero in town, mid-height beside Chat): in town with Chat open, at
//        1440x900, 1280x720 and 1024x768, the lines stand in the left column on Chat's head, clear of the hero as the World draws it and of Chat;
//        with four waiting the list shows whole lines only and says how many more; a hero who walks under them moves them within a second. In a
//        hunt an alert that clears the spot the camera frames never moves the camera
//   HR-16 THE PARTY PANEL HOLDS ITS SEATS (QA pass 13, 1280x720: four heroes' panel cut through its fourth seat's mana and the party's presses): a party
//        of 4 at 1280x720, 1366x768, 1093x614 and 1024x576 (125 %): every seat's name, HP and mana is whole in the panel's view with no scroll and
//        nothing at its foot is cut through; at 1440x900 a seat keeps its lines
//   HR-17 CHAT NEVER LIES ON THE COACH'S CARD (QA pass 13, 1093x614 and 1024x576: it lay over "Your recruits are ready"): an ended hunt's bar in town
//        with Chat at its home (and sized wide, into the bar's row), and a hunt with Chat opened, at both sizes and 1280x720: the card crosses no
//        window, and is whole or waiting (hidden, never a sliver); nor the Party panel at 897x700 (live audit 2026-12-07)
//   HR-18 AN ANSWER NEVER LIES ON A FOOT'S PRESSES (QA pass 13: Hunt prep's on Close and Save): at 1366x650, each window the bar reaches and Hunt prep,
//        a line planted on its answer crosses no press of the window's own foot
//   HR-19 THE HERO IS NEVER DRAWN UNDER CHAT AT ITS HOME (QA pass 13, 1280x720: it stood on half the hero at the Great Hearth; designer 2026-12-03:
//        1024x768 drew it at x 260 under Chat's 21-304): in town at 1024x768, 1280x720 and 1366x768, on the Hearth's first stand, the Chat open at
//        start ends 24 px left of the hero as the World draws it (camera.js keep-only cover) and takes at most 0.3 of the World; at 1024x768
//        opening Character moves no hero; in a hunt with Chat the player opened, the same (a sized one: tests/shell-core.mjs W15c)
//   HR-20 A PHONE'S SHEET NEVER HIDES THE HERO (QA pass 14, 844x390: in a hunt the camera framed it 196 px right, behind the sheet): at 844x390
//        and 667x375, in a hunt with Inventory open the hero's tile as the World draws it ends left of the sheet, and the hero moved no nearer it
//        (camera.js keep-only cover, hud-room.js sheetKeep); in town the sheet moves nothing (Tyler 2026-12-25, window-camera.mjs WC-15)
//   HR-22 A PHONE'S BOSS BAR stands at the left edge, under the Party plate, and moves no hero (reviews 2026-12-31: under the hunt bar it lay over the Rat King)
//   HR-23 A PHONE'S PARTY PANEL opens over the bar, never under it (review 2026-12-31)
//   HR-21 CHAT ALWAYS SHOWS LINES (new-player playthrough 2026-12-18: in a hunt at 1280x720 the messages had 0 px and Send was cut): 72 px of messages and the
//        whole of Send in a hunt, in a hunt of 4 and in town, at 1280x720, 1366x657, 1536x730, 1920x1080 and 844x390, never over the bar
//   HR-13 THE CARD'S ONE PRESS IN VIEW ON A PHONE (v0.2.141 visual gate: Open Training lay under the sticky OK; Tyler 2026-12-07: one press): at
//        922x423 on a hunt's screen, the card's one gold press is the hero's, and every press it shows is whole in view as it opens
// ════════════════════════════════════════════════════════════════════════
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { ROOT, UID, serve, SDK_STUB } from './_client-harness.mjs';
import { judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';
import { scopedMutants } from '../tools/lib/mutant-scope.mjs';
import { mutantShard } from './_mutant-shard.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { withServerLevel } from './_server-level.mjs';
import { pressBar, barWindows } from './_bar.mjs';
import { STATION_BY_ID } from '../src/data/world/stations.js';
import { bootAnswer } from './_boot-answer.mjs';

/* HR-19's stand: the Hearth's west flank, where the camera leans hardest and draws the hero nearest to Chat (a new hero's own stand, in front of the
   fire since 2026-12-22, is drawn mid-screen, clear of it) */
const HEARTH = STATION_BY_ID.hearth_square.stands.find((p) => p[1] < STATION_BY_ID.hearth_square.stands[0][1]);
const FIXTURE = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/hunt-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const LOAD_MS = 20000;
const SIZES = [[1280, 720], [1366, 650], [1440, 780], [1536, 730], [1024, 600], [1920, 1080]];
const HOURS = 3600000;
const PARTY_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

/* A party of 4 with the leader viewing, as the server projects it: the hunt's numbers and the membership share the `party` section. */
function partyOf4(env) {
  const extra = [
    { unit: 3, seat: 2, name: 'Solace', level: 20, weapon: 'staff', hp: 90, hp_max: 110, mana: 80, mana_max: 140, stamina_ms: 27000000, dealt: 400, healed: 2100, dps: 2, hps: 14 },
    { unit: 4, seat: 3, name: 'Sorrel', level: 19, weapon: 'shield', hp: 140, hp_max: 180, mana: 20, mana_max: 40, stamina_ms: 26000000, dealt: 900, healed: 0, dps: 5, hps: 0 },
  ];
  env.party.members.push(...extra);
  env.party.id = PARTY_ID;
  env.party.max = 4;
  env.party.hunt = env.hunt.hunt_id;
  env.party.leave_together = true;
  for (const m of env.party.members) { m.hunting = true; m.hero_slot = 0; }
  env.hunt.pose.units.push({ u: 3, side: 'hero', x: 9, y: 10 }, { u: 4, side: 'hero', x: 11, y: 10 });
  return env;
}

function scripted(prep) {
  const s = { env: clone(FIXTURE), version: 1 };
  /* a player who has opened Chat before: these cases lay out round it (a new account's Chat starts small: tests/first-screen.mjs, chat-social CW-12) */
  s.env.client_state = Object.assign({ chatOpen: { on: true, at: 1 } }, s.env.client_state);
  if (prep) prep(s.env);
  /* The server states the Level itself (hr_state_of's `level` block): the stub states it for the XP a case set (./_server-level.mjs). */
  s.next = () => withServerLevel(Object.assign(clone(s.env), { version: ++s.version }));
  return s;
}

async function stub(page, s) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const body = JSON.parse(r.request().postData() || '{}');
    (s.calls = s.calls || []).push({ name, body });
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(JSON.parse(r.request().postData() || '{}'), (slot) => ((body) => s.next())({ p_slot: slot })));
    if (name === 'hr_load') return json(s.next());
    if (name === 'hr-accrue') return json(Object.assign({ accrued: true }, s.next()));
    /* The server keeps what hr_put_client_states sends and hands it back in every envelope (as hr_state_of does). */
    /* HR-19: the server stands the hero on the Great Hearth's square, on its west flank */
    const atHearthStand = { map: 'town_common', inst: 1, station: 'hearth_square', stand: 1, x: HEARTH[0], y: HEARTH[1], gx: HEARTH[0], gy: HEARTH[1], dir: 's', at: HEARTH, work: false, since_ms: 1 };
    /* hr_town_here: the account's one keepalive names its stands by slot (1183-presence-batch.sql) */
    if (s.env.atHearth && name === 'hr_town_here') return json({ ok: true, me: Object.fromEntries((body.p_slots || []).map((sl) => [sl, atHearthStand])), refused: {} });
    if (s.env.atHearth && name === 'hr_town_view') return json({ ok: true, map: body.p_map, inst: 1, cap: 120, full: true, cursor: 1, area: [0, 0, 23, 13], gone: [], walkers: [],
      me: atHearthStand });
    if (name === 'hr_put_client_states') { s.env.client_state = Object.assign({}, s.env.client_state, ...Object.values(body.p_puts || {})); return json({ ok: true }); }
    return json({ ok: true });
  });
}

const wait = (page, fn, arg, ms = LOAD_MS) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

async function signIn(page, base) {
  await page.goto(base + '/play.html', { waitUntil: 'load' });
  await wait(page, () => document.querySelector('form[data-auth="sign-in"], [data-app="play"][data-slot="0"], .hb-bar'));
  if (await page.$('form[data-auth="sign-in"]')) {
    await page.fill('input[name=email]', 'qa@example.test');
    await page.fill('input[name=password]', 'not-a-real-password');
    await page.click('.auth-submit');
  }
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"], .hb-bar'));
  if (await page.$('[data-app="play"][data-slot="0"]')) await page.click('[data-app="play"][data-slot="0"]');
  return wait(page, () => document.querySelector('.hb-bar') && document.querySelector('[data-hs-widget="analyzer"]') && document.querySelector('.hp-m'));
}

/* The next envelope, delivered as a frame (the game's own push), applied when this returns. */
async function pushEnvelope(page, s) {
  await page.evaluate(([uid, e]) => window.__hub.send('hr:' + uid + ':0', { t: 'state', frame: e.version, env: e }), [UID, s.next()]);
  await page.waitForTimeout(150);
}

/* Layout has settled when two reads a frame apart agree. */
async function settle(page) {
  await page.evaluate(() => new Promise((ok) => {
    let last = '', same = 0, n = 0;
    const read = () => Array.from(document.querySelectorAll('[data-hs-widget], .hs-win')).map((e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.width, q.height].join(); }).join(';');
    const tick = () => { const now = read(); same = now === last ? same + 1 : 0; last = now; if (same >= 3 || ++n > 120) ok(); else requestAnimationFrame(tick); };
    tick();
  }));
}

/* Does a press at this element's middle land on it, once its own panel scrolled it into view? A page function. */
const PRESS_LANDS = `(sel, root) => {
  const scope = root ? document.querySelector(root) : document;
  return Array.from(scope ? scope.querySelectorAll(sel) : []).filter((e) => e.offsetWidth).map((e) => {
    e.scrollIntoView({ block: 'nearest' });
    const q = e.getBoundingClientRect();
    const x = q.left + q.width / 2, y = q.top + q.height / 2;
    const on = x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight;
    const hit = on ? document.elementFromPoint(x, y) : null;
    return { what: (e.getAttribute('aria-label') || e.textContent || e.className).trim().slice(0, 40), ok: !!hit && (hit === e || e.contains(hit) || hit.contains(e)), at: [Math.round(x), Math.round(y)], on: hit ? String(hit.className).slice(0, 40) : 'off the window' };
  });
}`;
const presses = (page, sel, root) => page.evaluate(`(${PRESS_LANDS})(${JSON.stringify(sel)}, ${JSON.stringify(root || null)})`);
const scrollBack = (page) => page.evaluate(() => { for (const e of document.querySelectorAll('.hp-party .hh-panel-body, .ha-scroll')) e.scrollTop = 0; });

/** Every widget's box, by id. */
const boxes = (page) => page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('[data-hs-widget]')).filter((e) => e.offsetWidth && e.offsetHeight && getComputedStyle(e).visibility !== 'hidden').map((e) => {
  const q = e.getBoundingClientRect(); return [e.getAttribute('data-hs-widget'), { left: q.left, top: q.top, right: q.right, bottom: q.bottom, world: !!e.closest('[data-hs-hud="world"]') }];
})));
const crossing = (p, q) => p.left < q.right - 1 && p.right > q.left + 1 && p.top < q.bottom - 1 && p.bottom > q.top + 1;

/* HR-15: a read-only hook, served (never written to the tree): the World pane's runtime on window.__world (tests/window-camera.mjs) */
const PANE = 'src/app/world-pane.js';
const paneSrc = await readFile(join(ROOT, PANE), 'utf8');
if (!paneSrc.includes('    runtime.sync();\n')) throw new Error('hud-reachable: the hook anchor moved');
const HOOKS = { [PANE]: paneSrc.replace('    runtime.sync();\n', '    runtime.sync();\n    window.__world = runtime;\n') };

async function checks(overrides, shots, { stopAtFirst = false, rules = null } = {}) {
  const fails = [];
  if (stopAtFirst) fails.push = function (...a) { Array.prototype.push.apply(this, a); throw STOP; };
  /* `rules`: a mutant runs only the blocks that read its rule (rulesOf), as phone-touch's BLOCKS_OF; the plain run and the clean control read every block */
  const run = (...ids) => !rules || ids.some((r) => rules.includes(r));
  const { server, port } = await serve(Object.assign({}, HOOKS, overrides));
  const base = 'http://127.0.0.1:' + port;
  const browser = await leaseBrowser(chromium);
  const open = async (prep, viewport = { width: 1920, height: 1080 }) => {
    const ctx = await browser.newContext({ viewport });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => window.addEventListener('hearthrise:shell-inset', (e) => { window.__hrInset = e.detail; }));   // HR-11 reads the inset the camera was last told
    const s = scripted(prep);
    await stub(page, s);
    const up = await signIn(page, base);
    return { ctx, page, s, up, errors };
  };
  /* HR-18: a line planted on the answer of the pane on show crosses no press of a foot that sticks */
  const answerClear = async (page, id) => {
    const hit = await page.evaluate((i) => {
      const win = document.querySelector('[data-hs-win="' + i + '"]'), m = Array.from(win.querySelectorAll('.hh-intent-msg')).find((e) => e.parentElement.getClientRects().length && !e.textContent);
      if (!m) return null;
      m.textContent = 'An answer on one line';
      const a = m.getBoundingClientRect(), foot = Array.from(win.querySelectorAll('[class*="foot"]')).filter((e) => getComputedStyle(e).position === 'sticky');
      const out = a.height ? foot.flatMap((f) => Array.from(f.querySelectorAll('button, select'))).filter((b) => b.getClientRects().length).filter((b) => { const q = b.getBoundingClientRect(); return q.left < a.right - 1 && q.right > a.left + 1 && q.top < a.bottom - 1 && q.bottom > a.top + 1; }).map((b) => b.textContent.trim().slice(0, 30)) : [];
      m.textContent = '';
      return out;
    }, id);
    if (hit && hit.length) fails.push('HR-18 ' + id + ': its answer lies on ' + hit.join(', '));
  };
  const size = async (page, w, h) => { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(60); await settle(page); };
  /* A stamp two hours old: the first envelope raises the away card. */
  const stamped = (env, extra = {}) => {
    env.client_state = Object.assign({}, env.client_state, { awaySeen: { s: env.hunt.session_id, at: env.hunt_server_now_ms - 2 * HOURS, xp: Math.max(0, env.state.level_xp - 500), gold: 0, kills: 1 } }, extra);
  };
  try {
    /* HR-1, HR-2, HR-3: the panels, each size, solo and a party of 4, resized live as a player drags a window narrower. */
    if (run('HR-1', 'HR-2', 'HR-3')) for (const [tag, prep] of [['solo', null], ['party of 4', partyOf4]]) {
      const { ctx, page, up, errors } = await open(prep);
      if (!up) { fails.push('HR-1 ' + tag + ': the screen did not mount'); await ctx.close(); continue; }
      const seats = tag === 'solo' ? 2 : 4;
      if (!(await wait(page, (n) => document.querySelectorAll('.hp-m').length === n, seats))) fails.push('HR-2 ' + tag + ': the fixture shows ' + (await page.evaluate(() => document.querySelectorAll('.hp-m').length)) + ' seats, not ' + seats);
      if (tag !== 'solo') {
        /* The expanded board is the tallest one a player can make: the DPS and HPS lines on. */
        await page.evaluate(() => { const b = Array.from(document.querySelectorAll('.hp-party button')).find((x) => /DPS and HPS/.test(x.textContent)); if (b) b.click(); });
      }
      for (const [w, h] of SIZES) {
        const at = tag + ' ' + w + 'x' + h;
        await size(page, w, h);
        await scrollBack(page);
        const b = await boxes(page);
        for (const k of ['party', 'analyzer', 'action-bar', 'hunt-topbar']) if (!b[k]) fails.push('HR-1 ' + at + ': the ' + k + ' panel is not shown');
        for (const [k, q] of Object.entries(b)) {
          if (q.top < 0 || q.left < 0 || q.bottom > h + 0.5 || q.right > w + 0.5) fails.push('HR-1 ' + at + ': ' + k + ' runs off the window: ' + JSON.stringify([q.left, q.top, q.right, q.bottom].map(Math.round)));
        }
        const world = Object.entries(b).filter(([, q]) => q.world);
        for (let i = 0; i < world.length; i++) for (let j = i + 1; j < world.length; j++) {
          if (crossing(world[i][1], world[j][1])) fails.push('HR-1 ' + at + ': ' + world[i][0] + ' and ' + world[j][0] + ' overlap');
        }
        if (await page.evaluate(() => document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1)) fails.push('HR-2 ' + at + ': the page itself scrolls');
        const needed = ['.hp-m .hh-gauge.is-hp', '.hp-m .hh-gauge.is-mana', '.ha-analyzer .hs-wfold', '.ha-hero [data-hero="xp"]', '.hb-plaque .hh-step button'];
        if (tag !== 'solo') needed.push('.hp-kick', '.hp-acts button');
        /* A player scrolls with a wheel: a board cut off by its room must move under one. */
        const cut = await page.evaluate(() => { const e = document.querySelector('.hp-party .hh-panel-body'); if (!e || e.scrollHeight <= e.clientHeight + 1) return null; const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
        if (cut) {
          await page.mouse.move(cut[0], cut[1]);
          await page.mouse.wheel(0, 200);
          if (!(await wait(page, () => document.querySelector('.hp-party .hh-panel-body').scrollTop > 0, null, 2000))) fails.push('HR-2 ' + at + ': the Party panel does not move under a wheel');
          await scrollBack(page);
        }
        for (const sel of needed) {
          /* Below the fold width the analyzer starts folded to its title (hud-widgets.js 'narrow', hunt-screen HS-28): its XP per hour
             (the hero line, hud-folds.js: the Session rows under it start folded) is one press on its plus away, and that press must open it into a panel whose stats are still in reach. */
          if (sel.startsWith('.ha-') && await page.evaluate(() => !!document.querySelector('[data-hs-widget="analyzer"].is-folded'))) {
            await page.click('[data-hs-widget="analyzer"] .hs-wfold', { timeout: 3000 }).catch(() => null);
            if (!(await wait(page, () => !document.querySelector('[data-hs-widget="analyzer"].is-folded'), null, 3000))) fails.push('HR-2 ' + at + ': the folded analyzer\'s plus did not open it');
            await settle(page);
          }
          const got = await presses(page, sel);
          if (!got.length) fails.push('HR-2 ' + at + ': nothing shows ' + sel);
          for (const g of got) if (!g.ok) fails.push('HR-2 ' + at + ': "' + g.what + '" (' + sel + ') cannot be reached: at ' + g.at + ' lies ' + g.on);
        }
        await scrollBack(page);
        const bar = b['action-bar'];
        if (bar && Math.abs((bar.left + bar.right) / 2 - w / 2) > 1) fails.push('HR-3 ' + at + ': the action bar slid off its centre to ' + Math.round(bar.left));
        if (shots) await page.screenshot({ path: join(shots, tag.replace(/ /g, '') + '-' + w + 'x' + h + '.png') });
      }
      /* Shorter than any size we promise, where a panel's own minimum outgrows its room: it may touch the bar, it never leaves the window. */
      await size(page, 1100, 430);
      const low = await presses(page, '.ha-analyzer .hs-wfold');
      if (!low.length || !low[0].ok) fails.push('HR-3 ' + tag + ' 1100x430: the bar pushed the analyzer off the window: ' + JSON.stringify(low[0] || null));
      if (errors.length) fails.push('HR-1 ' + tag + ': page errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }

    if (run('HR-16')) { // HR-16 the party panel holds its seats
      const { ctx, page, up } = await open(partyOf4, { width: 1280, height: 720 });
      if (up && await wait(page, () => document.querySelectorAll('.hp-m').length === 4)) {
        for (const [w, h] of [[1280, 720], [1366, 768], [1093, 614], [1024, 576], [1440, 900], [1536, 864]]) {
          const at = w + 'x' + h;
          await size(page, w, h);
          const f = await page.evaluate(() => {
            const b = document.querySelector('.hp-party .hh-panel-body'), q = b.getBoundingClientRect(), r = (e) => e.getBoundingClientRect();
            const inView = (e) => { const x = r(e); return x.height > 0 && x.top >= q.top - 0.5 && x.bottom <= q.bottom + 0.5; };
            b.scrollTop = 0;
            const rows = Array.from(b.children).filter((e) => e.getClientRects().length);
            return { tight: document.querySelector('.hp-party').classList.contains('is-tight'), seats: Array.from(b.querySelectorAll('.hp-m')).map((m) => ['.hp-name', '.hh-gauge.is-hp', '.hh-gauge.is-mana'].filter((s) => !inView(m.querySelector(s))).join()),
              last: inView(rows[rows.length - 1]), cut: rows.filter((e) => r(e).top < q.bottom - 1 && r(e).bottom > q.bottom + 1).map((e) => e.className) };
          });
          if (f.seats.length !== 4 || f.seats.some(Boolean)) fails.push('HR-16 ' + at + ': not whole in the panel as it stands, by seat: ' + JSON.stringify(f.seats));
          if (f.cut.length) fails.push('HR-16 ' + at + ': the panel cuts through ' + f.cut.join(', '));
          if (at === '1440x900' && f.tight) fails.push('HR-16 1440x900: a seat lost its lines with the room for them');
          if (at === '1536x864' && !f.last) fails.push('HR-16 1536x864: the panel\'s last line is out of view, the seats on their four lines');
        }
      } else fails.push('HR-16 CONTROL: no party of 4');
      await ctx.close();
    }

    if (run('HR-19')) { // HR-19 the hero is never drawn under Chat at its home (designer 2026-12-03): three sizes on the Hearth's stand, a window opened for a moment moving nothing, a hunt
      /* the hero as the World draws it, Chat's right edge at its home (null: not at its home), past the camera's ease (camera.js INSET_EASE_MS) */
      const drawn = async (page) => { await settle(page); await page.waitForTimeout(500); return page.evaluate(() => { const h = window.__world.heroAt(), c = document.querySelector('[data-hs-win="chat"].is-home:not(.is-leaving)');
        const q = c && c.getBoundingClientRect();
        return { x: Math.round(h.x), left: q ? Math.round(q.left) : 0, right: q ? Math.round(q.right) : null, wide: q ? Math.round(q.width) : 0, world: Math.round(document.querySelector('.hs-shell').getBoundingClientRect().width) }; }); };
      const under = (at, r) => { if (r.right === null) fails.push('HR-19 CONTROL ' + at + ': Chat is not at its home'); else if (r.right > r.x - 24 && r.left < r.x + 24) fails.push('HR-19 ' + at + ': Chat stands at ' + r.left + '..' + r.right + ', on the hero drawn at ' + r.x); };
      const blur = (page) => page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
      for (const [w, h] of [[1024, 768], [1280, 720], [1366, 768]]) {
        const at = w + 'x' + h;
        const { ctx, page } = await open((env) => { env.hunt = null; env.state = Object.assign({}, env.state, { active_kind: 'idle', active_id: null }); env.atHearth = true; }, { width: w, height: h });
        const up = await wait(page, ([x, y]) => { const t = window.__world && window.__world.stats(); return t && t.walk && t.walk.cell[0] === x && t.walk.cell[1] === y && document.querySelector('[data-hs-win="chat"]') && window.__world.heroAt(); }, HEARTH);
        if (!up) { fails.push('HR-19 CONTROL ' + at + ': no hero on the Hearth\'s stand with Chat open'); await ctx.close(); continue; }
        const r = await drawn(page);
        if (r.x > 620) fails.push('HR-19 CONTROL ' + at + ': the Hearth leans no camera here, the hero is drawn at ' + r.x);
        under(at + ' on the Hearth\'s stand', r);
        /* ...and leaves the World its ground: an unsized Chat takes a share of a narrow World (QA pass 13; the share's sizing: shell-core W15c) */
        if (r.wide > 0.3 * r.world) fails.push('HR-19 ' + at + ': Chat at its home takes ' + r.wide + ' px of a ' + r.world + ' px World');
        if (w === 1024) {   // Character opened for a moment lies over the World (Tyler 10-19): the hero stays where Chat left it
          await blur(page);
          await page.keyboard.press('c');
          if (!(await wait(page, () => document.querySelector('[data-hs-win="character"]:not(.is-leaving)')))) fails.push('HR-19 CONTROL ' + at + ': c opened no Character');
          const o = await drawn(page);
          if (Math.abs(o.x - r.x) > 1) fails.push('HR-19 ' + at + ': opening Character moved the World, the hero from ' + r.x + ' to ' + o.x);
        }
        await ctx.close();
      }
      /* A hunt at 1024x768 with Chat the player opened: the hero stands clear of it, at its home or (no room for its lines there, HR-21) at the far end */
      const { ctx, page, up } = await open(null, { width: 1024, height: 768 });
      if (!up) fails.push('HR-19 CONTROL in a hunt: the screen did not mount');
      else {
        await blur(page);
        await page.keyboard.press('Enter');
        if (!(await wait(page, () => document.querySelector('[data-hs-win="chat"].is-home:not(.is-leaving)') && window.__world && window.__world.heroAt()))) fails.push('HR-19 CONTROL in a hunt: Enter opened no Chat');
        else { await blur(page); under('1024x768 in a hunt', await drawn(page)); }
      }
      await ctx.close();
      /* QA pass 16 (1366x768, a hunt with four seats: Chat opened in it, slid just past the panel, stood over the heroes and monsters): with no room
         at its home it opens at the far end of the bar's row, the World's right edge, never in the middle; the hero is drawn clear of it; the page throws nothing */
      const four = await open(partyOf4, { width: 1366, height: 768 });
      if (!four.up || !(await wait(four.page, () => document.querySelectorAll('.hp-m').length === 4 && window.__world && window.__world.heroAt()))) fails.push('HR-19 CONTROL 1366x768 four seats: no hunt with a party of 4');
      else {
        await blur(four.page);
        await four.page.keyboard.press('Enter');
        if (!(await wait(four.page, () => document.querySelector('[data-hs-win="chat"].is-home:not(.is-leaving)')))) fails.push('HR-19 CONTROL 1366x768 four seats: Enter opened no Chat');
        else {
          await blur(four.page);
          const r = await drawn(four.page);
          const col = await four.page.evaluate(() => { const c = document.querySelector('[data-hs-win="chat"]').getBoundingClientRect(), w = document.querySelector('.hs-shell').getBoundingClientRect();
            return { left: Math.round(c.left), right: Math.round(c.right), edge: Math.round(w.right) }; });
          if (col.edge - col.right > 40) fails.push('HR-19 1366x768 four seats: Chat opened in the hunt stands at x ' + col.left + '..' + col.right + ', in the middle of the World, not at its far end (' + col.edge + ')');
          if (col.left < r.x + 24 && col.right > r.x - 24) fails.push('HR-19 1366x768 four seats: Chat at x ' + col.left + '..' + col.right + ' lies on the hero drawn at ' + r.x);
        }
        if (four.errors.length) fails.push('HR-19 1366x768 four seats: page errors: ' + four.errors.slice(0, 2).join(' | '));
      }
      await four.ctx.close();
    }

    if (run('HR-21')) { // HR-21 Chat always shows lines: at least 72 px of them and the whole of Send, in a hunt and in town; a phone's sheet the same
      for (const [w, h] of [[1280, 720], [1366, 657], [1536, 730], [1920, 1080], [844, 390]]) for (const where of ['a hunt', 'a hunt of 4', 'town']) {
        const at = w + 'x' + h + ' ' + where;
        const { ctx, page } = await open((env) => {
          if (where === 'a hunt of 4') partyOf4(env);
          if (where === 'town') { env.hunt = null; env.state = Object.assign({}, env.state, { active_kind: 'idle', active_id: null }); env.atHearth = true; }
        }, { width: w, height: h });
        await page.waitForTimeout(800);   // a Chat left open in town slides out of a hunt first
        await settle(page);
        if (!(await page.$('[data-hs-win="chat"]:not(.is-leaving)'))) {
          await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
          await pressBar(page, 'chat').catch(() => null);
        }
        if (!(await wait(page, () => document.querySelector('[data-hs-win="chat"]:not(.is-leaving) .hc-pane.is-talk.is-on'), null, 5000))) { fails.push('HR-21 CONTROL ' + at + ': no Chat'); await ctx.close(); continue; }
        await settle(page);
        const r = await page.evaluate(() => {
          const win = document.querySelector('[data-hs-win="chat"]'), q = win.getBoundingClientRect(), send = win.querySelector('.hc-send').getBoundingClientRect(), bar = document.querySelector('.hb-bar').getBoundingClientRect();
          const list = win.querySelector('.hc-pane.is-talk.is-on').getBoundingClientRect(), body = win.querySelector('.hs-win-body').getBoundingClientRect();
          const f = win.querySelector('.hc-field'), fs = getComputedStyle(f), pen = document.createElement('canvas').getContext('2d'); pen.font = fs.font;
          /* the field's text room off its border box: Chrome 158 (Chromium build 1243) reports a text field's clientWidth without its padding (192 px wide, 8 px a side: 176),
             so clientWidth less the padding took the padding twice and read a cut 16 px early */
          const cut = Math.ceil(pen.measureText(f.placeholder).width - (f.offsetWidth - ['borderLeftWidth', 'borderRightWidth', 'paddingLeft', 'paddingRight'].reduce((n, k) => n + parseFloat(fs[k]), 0)));
          return { cut, list: Math.round(Math.min(list.bottom, body.bottom) - list.top), send: Math.round(body.bottom - send.bottom), win: [q.left, q.top, q.right, q.bottom].map(Math.round), over: q.left < bar.right && q.right > bar.left && q.bottom > bar.top + 1, barTop: Math.round(bar.top) };
        });
        if (shots) await page.screenshot({ path: join(shots, 'chat-' + at.replace(/ /g, '-') + '.png') });
        if (r.list < 72) fails.push('HR-21 ' + at + ': the messages have ' + r.list + ' px');
        if (r.cut > 0) fails.push('HR-21 ' + at + ': the field\'s words are cut by ' + r.cut + ' px');
        if (r.send < 0) fails.push('HR-21 ' + at + ': Send is cut ' + -r.send + ' px at the window\'s foot');
        if (w > 1024 && (r.over || r.win[0] < 0 || r.win[1] < 0)) fails.push('HR-21 ' + at + ': Chat ' + r.win + ' leaves the World or lies over the bar at ' + r.barTop);
        await ctx.close();
      }
    }

    if (run('HR-20')) { // HR-20 a phone's sheet never hides a hunting hero, and never moves the town
      for (const [w, h] of [[844, 390], [667, 375]]) for (const where of ['hunt', 'town']) {
        const at = w + 'x' + h + ' ' + where;
        const { ctx, page } = await open(where === 'hunt' ? (env) => { env.client_state = Object.assign({}, env.client_state, { tips: { on: false, at: 1 }, hudLayout: { phone: { party: { folded: false } } } }); } /* the Party panel as a player left it open: it starts folded (PH-29). Tips off: a lesson's card folds under the sheet, and its own room is HR-11's and PH-10's, not the sheet's */ : (env) => { env.hunt = null; env.state = Object.assign({}, env.state, { active_kind: 'idle', active_id: null }); env.atHearth = true; }, { width: w, height: h });
        const hero = async () => { await settle(page); await page.waitForTimeout(500); return page.evaluate(() => { const s = document.querySelector('[data-hs-win="inventory"]:not(.is-leaving)');
          return { x: Math.round(window.__world.heroAt().x), left: s ? Math.round(s.getBoundingClientRect().left) : null }; }); };
        if (!(await wait(page, (k) => { const t = window.__world && window.__world.stats(); return t && t.kind === k && document.querySelector('.hb-bar') && window.__world.heroAt(); }, where))) { fails.push('HR-20 CONTROL ' + at + ': no hero on screen'); await ctx.close(); continue; }
        const was = await hero();
        await page.click('[data-hs-open="inventory"]');
        const now = await hero();
        if (now.left === null || now.left < w / 3) fails.push('HR-20 CONTROL ' + at + ': no sheet on the right (' + now.left + ')');
        else if (where === 'hunt' && now.x + 32 > now.left) fails.push('HR-20 ' + at + ': the sheet starts at ' + now.left + ', on the hero drawn at ' + now.x);
        if (where === 'town' ? now.x !== was.x : now.x > was.x + 1) fails.push('HR-20 ' + at + ': opening the sheet moved the hero' + (where === 'town' ? '' : ' toward it') + ', from ' + was.x + ' to ' + now.x);
        await ctx.close();
      }
    }

    if (run('HR-23')) { // HR-23 a phone's Party panel, opened over a tall party, never lands under the bar (review 2026-12-31: its top at 391 of 390)
      const { ctx, page } = await open((env) => { partyOf4(env); env.client_state = Object.assign({}, env.client_state, { tips: { on: false, at: 1 } }); }, { width: 844, height: 390 });
      const on = await wait(page, () => { const w = document.querySelector('[data-hs-widget="party"]'); return !!w && w.classList.contains('is-folded') && w.offsetWidth > 0; });
      if (!on) fails.push('HR-23 CONTROL: no folded Party plate');
      else {
        /* the panel as it stands before its room is known: taller than what the bar leaves */
        await page.addStyleTag({ content: '.hs-widget.is-party:not(.is-folded) > .hp-party { min-height: 260px !important; max-height: none !important; }' });
        await page.click('[data-hs-widget="party"] [data-hs-wfold]', { timeout: 5000 }).catch((e) => fails.push('HR-23 CONTROL ' + e.message.split('\n')[0]));
        await settle(page); await page.waitForTimeout(400);
        const now = await page.evaluate(() => { const w = document.querySelector('[data-hs-widget="party"]'), r = w.getBoundingClientRect(); return { open: !w.classList.contains('is-folded'), top: Math.round(r.top), bar: Math.round(document.querySelector('[data-hs-widget="action-bar"]').getBoundingClientRect().top) }; });
        if (!now.open || now.top > now.bar - 100) fails.push('HR-23 the Party panel opened at ' + JSON.stringify(now));
      }
      await ctx.close();
    }

    if (run('HR-22')) { // HR-22 a boss's bar on a phone stands at the left edge, under the Party plate, and moves no hero (reviews 2026-12-31: it lay over the Rat King)
      for (const [w, h] of [[844, 390], [667, 375]]) {
        const at = w + 'x' + h, { ctx, page } = await open((env) => { env.client_state = Object.assign({}, env.client_state, { tips: { on: false, at: 1 } }); }, { width: w, height: h });
        const look = async () => { await settle(page); await page.waitForTimeout(500); return page.evaluate(() => { const q = (e) => { const r = document.querySelector('[data-hs-widget="' + e + '"]').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }, o = window.__world.heroAt(); return { x: o.x, y: o.y, bar: q('boss-bar'), party: q('party') }; }); };
        if (!(await wait(page, () => { const t = window.__world && window.__world.stats(); return t && t.kind === 'hunt' && document.querySelector('.hb-bar') && window.__world.heroAt(); }))) { fails.push('HR-22 CONTROL ' + at + ': no hero on screen'); await ctx.close(); continue; }
        const was = await look();
        await page.addStyleTag({ content: '.hs-widget.is-boss-bar.is-quiet { display: block; }' });
        const now = await look();
        if (now.bar[2] - now.bar[0] < 150) fails.push('HR-22 CONTROL ' + at + ': no boss bar ' + JSON.stringify(now));
        if (now.bar[2] > w * 0.4 || now.bar[1] < now.party[3]) fails.push('HR-22 ' + at + ': the boss\'s bar stands where he fights, or on the Party plate: ' + JSON.stringify(now));
        if (Math.abs(now.y - was.y) > 1 || Math.abs(now.x - was.x) > 1) fails.push('HR-22 ' + at + ': the boss\'s bar moves the hero from ' + [was.x, was.y] + ' to ' + [now.x, now.y]);
        await ctx.close();
      }
    }

    if (run('HR-17')) { // HR-17 Chat never lies on the coach's card
      const over = (page) => page.evaluate(() => { const c = document.querySelector('[data-hs-widget="hunt-topbar"] > .hs-pointer'), q = c && c.getClientRects().length ? c.getBoundingClientRect() : null, chat = document.querySelector('[data-hs-win="chat"]:not(.is-leaving)');
        const w = Array.from(document.querySelectorAll('.hs-win:not(.is-leaving), [data-hs-widget="party"]')).filter((e) => { const x = e.getBoundingClientRect(); return q && q.left < x.right - 1 && q.right > x.left + 1 && q.top < x.bottom - 1 && q.bottom > x.top + 1; }).map((e) => e.getAttribute('data-hs-win') || e.getAttribute('data-hs-widget'));
        return { card: !!c, shown: !!q, wide: q && !c.classList.contains('is-min') ? Math.round(q.width) : Infinity, w, chat: !!chat }; });
      const said = new Set();   // where a card, whole or folded, stands with Chat on screen
      const inSewer = (env) => { env.hunt.hunt_id = env.state.active_id = 'millrace_sewer'; partyOf4(env); };   // the Mill Cellar's tips speak at its doors alone (2026-12-25), so a hunt there shows no card to judge
      const ended = (env) => { stamped(env); env.hunt.ended = true; env.hunt.session = Object.assign({}, env.hunt.session, { end_reason: 'stamina', ended_at: new Date(env.hunt_server_now_ms - HOURS).toISOString() }); env.stamina = Object.assign({}, env.stamina, { ms: 2 * HOURS, hunting: false }); };
      /* ...and a Chat the player sized wide at its home (QA pass 16 keeps Chat in its home column in a hunt, so only a sized one reaches into the bar's row from the left: the strip starts past it) */
      for (const [tag, prep] of [['in town', ended], ['in town, Chat sized', (env) => { ended(env); env.client_state = Object.assign({}, env.client_state, { winSize: { chat: [560, 280] } }); }], ['in a hunt', inSewer],
        /* the bar leaves town with its hunt now and Chat's hunt home is the right side, so the strip meets Chat from the left only where a player put it: a wide one at the left, the card open */
        ['in a hunt, Chat put at the left', (env) => { inSewer(env); env.client_state = Object.assign({}, env.client_state, { winSize: { chat: [600, 280] }, winPlace: { at: 1, to: { chat: [20, 80] } }, coach: { min: false, seen: null } }); }]]) {
        const { ctx, page } = await open(prep, { width: 1280, height: 720 });
        await wait(page, () => document.querySelector('.hb-bar') && document.querySelector('.ht-bar'));
        if (tag.startsWith('in town')) { if (await wait(page, () => document.querySelector('[data-hs-win="away"] [data-hs-act="away-ok"]'))) await page.click('[data-hs-win="away"] [data-hs-act="away-ok"]'); await wait(page, () => !document.querySelector('[data-hs-win="away"]'), null, 4000); }
        else await page.keyboard.press('Enter');
        if (!(await wait(page, () => document.querySelector('[data-hs-win="chat"] .hs-win-head'), null, 5000))) fails.push('HR-17 CONTROL ' + tag + ': no Chat');
        await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
        /* a hunt folds the card after a while: the player's own press opens it for good, so an open one meets a row with no room */
        if (tag.endsWith('at the left')) { await page.evaluate(() => { const b = document.querySelector('[data-hs-widget="hunt-topbar"] > .hs-pointer.is-min [data-hs-act="coach-open"]'); if (b) b.click(); });
          if (!(await wait(page, () => document.querySelector('[data-hs-widget="hunt-topbar"] > .hs-pointer:not(.is-min)'), null, 3000))) fails.push('HR-17 CONTROL ' + tag + ': the card does not open'); }
        /* 897x700 (live audit 2026-12-07): the strip under the hunt bar stood over the Party panel's header */
        for (const [w, h] of [[1280, 720], [1093, 614], [1024, 576], [897, 700]]) {
          await size(page, w, h);
          const f = await over(page);
          if (f.w.length) fails.push('HR-17 ' + tag + ' ' + w + 'x' + h + ': ' + f.w.join(', ') + ' lies on the coach\'s card');
          if (f.shown && f.wide !== null && f.wide < 200) fails.push('HR-17 ' + tag + ' ' + w + 'x' + h + ': the card is a ' + f.wide + ' px sliver');
          if (f.chat && f.shown) said.add(tag);
        }
        await ctx.close();
      }
      if (!said.size) fails.push('HR-17 CONTROL: no size shows a card beside Chat');
    }

    if (run('HR-4')) { // HR-4 a panel the player moved
      const moved = { desktop: { analyzer: { anchor: 'bl', dx: 12, dy: 12, folded: true }, tally: { anchor: 'br', dx: 12, dy: 0 } } };
      const { ctx, page, up } = await open((env) => { env.client_state = Object.assign({}, env.client_state, { hudLayout: moved }); });
      if (up) {
        if (!(await page.evaluate(() => { const q = document.querySelector('[data-hs-widget="analyzer"]').getBoundingClientRect(); return q.left < 40 && q.bottom > innerHeight - 40; }))) fails.push('HR-4 CONTROL: the saved place did not land in the corner at 1920x1080');
        /* Chat stands in a hunt only when the player opened it there (QA pass 10), in the corner this panel was moved to. */
        for (const chat of [false, true]) {
          if (chat) {
            await size(page, 1920, 1080);
            await page.keyboard.press('Enter');
            await wait(page, () => document.querySelector('[data-hs-win="chat"] .hs-win-head'), null, 5000);
          }
          for (const [w, h] of SIZES) {
            const at = w + 'x' + h + (chat ? ' with Chat open' : '');
            await size(page, w, h);
            const t = await presses(page, '.ha-analyzer .hs-wfold');
            if (!t.length || !t[0].ok) fails.push('HR-4 ' + at + ': the moved, folded analyzer\'s title cannot be pressed: ' + JSON.stringify(t[0] || null));
            const b = await boxes(page);
            if (b.analyzer && b['action-bar'] && crossing(b.analyzer, b['action-bar'])) fails.push('HR-4 ' + at + ': the moved analyzer lies on the action bar');
            if (chat !== await page.evaluate(() => !!document.querySelector('[data-hs-win="chat"]'))) fails.push('HR-4 CONTROL ' + at + ': Chat is ' + (chat ? 'not ' : '') + 'on screen');
          }
        }
        /* open at the smallest: the moved panel still ends above the bar */
        await page.click('.ha-analyzer .hs-wfold');
        await size(page, 1024, 600);
        const b = await boxes(page);
        if (b.analyzer && b['action-bar'] && crossing(b.analyzer, b['action-bar'])) fails.push('HR-4 1024x600: the moved analyzer, opened, lies on the action bar');
        if (b.analyzer && b.analyzer.top < 0) fails.push('HR-4 1024x600: the moved analyzer, opened, starts off the top');
      } else fails.push('HR-4 the screen did not mount');
      await ctx.close();
      /* ...and one moved higher in Chat's own column, where the World is tall enough that Chat stands at home: Chat leaves it uncovered */
      const high = await open((env) => { env.client_state = Object.assign({}, env.client_state, { hudLayout: { desktop: { analyzer: { anchor: 'bl', dx: 12, dy: 260, folded: true } } } }); });
      if (high.up) {
        await size(high.page, 1920, 1080);
        await high.page.keyboard.press('Enter');
        if (!(await wait(high.page, () => document.querySelector('[data-hs-win="chat"] .hs-win-head'), null, 5000))) fails.push('HR-4 CONTROL: Chat did not open over the moved panel\'s column');
        await size(high.page, 1920, 1080);
        const t = await presses(high.page, '.ha-analyzer .hs-wfold');
        if (!t.length || !t[0].ok) fails.push('HR-4 1920x1080: Chat lies over the panel moved into its column: ' + JSON.stringify(t[0] || null));
      } else fails.push('HR-4 the screen did not mount');
      await high.ctx.close();
    }

    if (run('HR-5')) { // HR-5 a wide saved Chat beside a four-seat panel at the smallest size: no column clears, its head stays in reach
      const { ctx, page, up } = await open((env) => { partyOf4(env); env.client_state = Object.assign({}, env.client_state, { winSize: { chat: [900, 400] } }); }, { width: 1024, height: 600 });
      if (up) {
        await page.keyboard.press('Enter');
        await wait(page, () => document.querySelector('[data-hs-win="chat"] .hs-win-head'));
        await settle(page);
        const close = await presses(page, '.hs-win-head .hs-close', '[data-hs-win="chat"]');
        if (!close.length || !close[0].ok) fails.push('HR-5 a wide Chat at 1024x600 has no head to press: ' + JSON.stringify(close[0] || null));
        const tall = await page.evaluate(() => document.querySelector('[data-hs-win="chat"]').getBoundingClientRect().height);
        if (tall < 100) fails.push('HR-5 a wide Chat at 1024x600 is a ' + Math.round(tall) + ' px sliver');
      } else fails.push('HR-5 the wide Chat screen did not mount');
      await ctx.close();
    }

    if (run('HR-5', 'HR-18')) { // HR-5 windows
      const { ctx, page, up } = await open();
      if (up) {
        /* every window the top bar reaches: its icons and its groups' lines (tests/_bar.mjs) */
        const ids = await barWindows(page);
        if (ids.length < 8) fails.push('HR-5 CONTROL: the top bar reaches only ' + ids.length + ' windows');
        for (const [w, h] of [[1024, 600], [1366, 650]]) {
          await size(page, w, h);
          for (const id of ids) {
            await pressBar(page, id).catch(() => null);
            if (!(await wait(page, (i) => document.querySelector('[data-hs-win="' + i + '"]'), id, 5000))) { fails.push('HR-5 ' + id + ' did not open at ' + w + 'x' + h); continue; }
            await settle(page);
            for (const g of await presses(page, '.hs-win-head .hs-close, .hs-win-head [data-hs-close]', '[data-hs-win="' + id + '"]')) {
              if (!g.ok) fails.push('HR-5 ' + w + 'x' + h + ': ' + id + '\'s close cannot be pressed: at ' + g.at + ' lies ' + g.on);
            }
            const q = await page.evaluate((i) => { const e = document.querySelector('[data-hs-win="' + i + '"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top, left: r.left, right: r.right, bottom: r.bottom }; }, id);
            if (!q) { fails.push('HR-5 ' + w + 'x' + h + ': window ' + id + ' closed by itself'); continue; }
            if (q.top < 0 || q.left < 0 || q.right > w + 0.5 || q.bottom > h + 0.5) fails.push('HR-5 ' + w + 'x' + h + ': window ' + id + ' runs off the window: ' + JSON.stringify(q));
            if (w === 1366) await answerClear(page, id);
            await page.click('[data-hs-win="' + id + '"] [data-hs-close="' + id + '"]');
            await wait(page, (i) => !document.querySelector('[data-hs-win="' + i + '"]'), id, 5000);
          }
        }
        await page.keyboard.press('p');
        if (await wait(page, () => document.querySelector('[data-hs-win="hunt-prep"] .hpb-foot'), null, 5000)) { await settle(page); await answerClear(page, 'hunt-prep'); } else fails.push('HR-18 CONTROL: Hunt prep did not open');
        await page.click('[data-hs-win="hunt-prep"] .hs-close').catch(() => null);
        await wait(page, () => !document.querySelector('[data-hs-win="hunt-prep"]'), null, 5000);
        /* two docked and one floated at the far corner, then the window shrinks */
        await size(page, 1920, 1080);
        const docked = ['inventory', 'character'].filter((id) => ids.includes(id));
        for (const id of docked) { await page.click('[data-hs-open="' + id + '"]'); await wait(page, (i) => document.querySelector('[data-hs-win="' + i + '"]'), id, 5000); }
        await settle(page);
        const heads = () => page.evaluate((list) => list.map((i) => { const r = document.querySelector('[data-hs-win="' + i + '"]').getBoundingClientRect(); return { i, left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top) }; }), docked);
        const wide = await heads();
        await size(page, 1024, 600);
        for (const q of await heads()) if (q.left < 0 || q.right > 1024) fails.push('HR-5 a docked window runs off a smaller window: ' + JSON.stringify(q));
        await size(page, 1920, 1080);
        if (JSON.stringify(await heads()) !== JSON.stringify(wide)) fails.push('HR-5 the docked windows did not go back when the window grew: ' + JSON.stringify([wide, await heads()]));
        for (const id of docked) await page.click('[data-hs-open="' + id + '"]');
        await wait(page, (l) => l.every((i) => !document.querySelector('[data-hs-win="' + i + '"]')), docked, 5000);
        await page.click('[data-hs-open="inventory"]');
        await wait(page, () => document.querySelector('[data-hs-win="inventory"] .hs-win-head'), null, 5000);
        await settle(page);
        const hb = await page.locator('[data-hs-win="inventory"] .hs-win-head').boundingBox();
        await page.mouse.move(hb.x + 120, hb.y + 16);
        await page.mouse.down();
        await page.mouse.move(1700, 1000, { steps: 6 });
        await page.mouse.up();
        await settle(page);
        const far = await page.locator('[data-hs-win="inventory"]').boundingBox();
        /* the far corner is the float's bottom right at the World's: a floating window is held wholly inside the World
           (window-fit.js, lane/a-windows-no-clip), so a 611 px Bag's top can no longer pass 800 */
        if (!(far.x + far.width > 1800 && far.y + far.height > 1000)) fails.push('HR-5 CONTROL: the float did not land in the far corner: ' + JSON.stringify(far));
        await size(page, 1024, 600);
        const near = await presses(page, '.hs-win-head .hs-close, .hs-win-head [data-hs-close]', '[data-hs-win="inventory"]');
        if (!near.length || !near[0].ok) fails.push('HR-5 a float at the far corner is out of reach in a smaller window: ' + JSON.stringify(near[0] || null));
        await size(page, 1920, 1080);
        const back = await page.locator('[data-hs-win="inventory"]').boundingBox();
        if (Math.abs(back.x - far.x) > 1 || Math.abs(back.y - far.y) > 1) fails.push('HR-5 the float did not go back to its place when the window grew: ' + JSON.stringify([far, back]));
      } else fails.push('HR-5 the screen did not mount');
      await ctx.close();
    }


    /* A party invite waiting: the alert lines' own card (the return is its own window since UI audit 2026-11-18 #2, HR-12). */
    const invited = (env) => { env.party_invites = [{ id: '0b1e5a7c-0000-4000-8000-000000000006', from: 'Bramwell', hunt: env.hunt.hunt_id }]; };
    if (run('HR-6', 'HR-11')) for (const [tag, prep] of [['solo', null], ['party of 4', partyOf4]]) { // HR-6 the alerts block nothing
      const { ctx, page, up } = await open((env) => { if (prep) prep(env); invited(env); });
      if (up) {
        if (!(await wait(page, () => /invites/.test(document.querySelector('.hw-alert-text')?.textContent || '')))) fails.push('HR-6 CONTROL ' + tag + ': no alert line came up');
        await page.keyboard.press('Enter');
        await wait(page, () => document.querySelector('[data-hs-win="chat"] [role="tab"]'));
        await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
        for (const [w, h] of SIZES) {
          const at = tag + ' ' + w + 'x' + h;
          if (w < 1280) await page.evaluate(() => { // every frame from here on: a card made narrow wraps taller, and stood on the bar until the next pass (look 53085863299)
            const box = (id) => { const e = document.querySelector('[data-hs-widget="' + id + '"]'), q = e.getBoundingClientRect(); return { left: q.left, top: q.top, right: q.right, bottom: q.bottom, hidden: getComputedStyle(e).visibility === 'hidden' }; };
            const seen = window.__hrCard = { frames: 0, widths: [], on: null }, end = performance.now() + 1500;
            const tick = () => { const c = box('alerts'), b = box('action-bar'), wide = Math.round(c.right - c.left); seen.frames++; if (!seen.widths.includes(wide)) seen.widths.push(wide);
              if (!c.hidden && c.left < b.right - 1 && c.right > b.left + 1 && c.top < b.bottom - 1 && c.bottom > b.top + 1) seen.on = seen.on || [c, b];
              if (performance.now() < end) requestAnimationFrame(tick); else seen.done = true; };
            requestAnimationFrame(tick); });
          await size(page, w, h);
          if (w < 1280) {
            await wait(page, () => window.__hrCard.done);
            const seen = await page.evaluate(() => window.__hrCard);
            if (seen.on) fails.push('HR-6 ' + at + ': for a moment the alert card lay over the action bar ' + JSON.stringify(seen.on));
            if (seen.frames < 10 || (tag !== 'solo' && seen.widths.length < 2)) fails.push('HR-6 CONTROL ' + at + ': the card never changed its width, so the moment was not watched: ' + JSON.stringify(seen));
          }
          await scrollBack(page);
          /* HR-11 the hero's point, and the two cards that lay on it */
          const spot = await page.evaluate(() => { const i = window.__hrInset, b = document.querySelector('.hs-shell').getBoundingClientRect(); const box = (e) => { const q = e && e.getBoundingClientRect(); return q && q.width > 0 && getComputedStyle(e).visibility !== 'hidden' ? { left: q.left, top: q.top, right: q.right, bottom: q.bottom } : null; };
            return { at: i ? { x: b.left + (i.left + b.width - i.right) / 2, y: b.top + (i.top + b.height - i.bottom) / 2 } : null, away: box(document.querySelector('[data-hs-widget="alerts"] .hw-alert-list')), coach: box(document.querySelector('[data-hs-widget="hunt-topbar"] > .hs-pointer:not(.is-min)')) }; });
          if (!spot.at) fails.push('HR-11 CONTROL ' + at + ': the shell published no inset');
          else for (const k of ['away', 'coach']) { const q = spot[k]; if (q && spot.at.x > q.left && spot.at.x < q.right && spot.at.y > q.top && spot.at.y < q.bottom) fails.push('HR-11 ' + at + ': the ' + k + ' card lies on the spot the camera frames ' + JSON.stringify([spot.at.x, spot.at.y].map(Math.round)) + ': ' + JSON.stringify([q.left, q.top, q.right, q.bottom].map(Math.round))); }
          if (process.env.HR_DEBUG) console.log(at, JSON.stringify(spot));
          const card = await page.evaluate(() => { const e = document.querySelector('[data-hs-widget="alerts"]'); const q = e.getBoundingClientRect(); return { left: q.left, top: q.top, right: q.right, bottom: q.bottom, hidden: getComputedStyle(e).visibility === 'hidden' }; });
          const others = await page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-widget="party"], [data-hs-widget="analyzer"], [data-hs-widget="tally"], [data-hs-widget="action-bar"], [data-hs-widget="hunt-topbar"], .hs-win:not(.is-leaving)')).filter((e) => e.offsetWidth && getComputedStyle(e).visibility !== 'hidden').map((e) => { const q = e.getBoundingClientRect(); return { n: e.getAttribute('data-hs-widget') || e.getAttribute('data-hs-win'), left: q.left, top: q.top, right: q.right, bottom: q.bottom }; }));
          if (!card.hidden) {
            for (const q of others) if (crossing(card, q)) fails.push('HR-6 ' + at + ': the alert card lies over ' + q.n);
            if (card.top < 0 || card.bottom > h || card.left < 0 || card.right > w) fails.push('HR-6 ' + at + ': the alert card runs off the window');
            for (const g of await presses(page, '.hw-alert-do, .hw-alert-x')) if (!g.ok) fails.push('HR-6 ' + at + ': the card\'s "' + g.what + '" cannot be pressed: at ' + g.at + ' lies ' + g.on);
          } else if (w >= 1280) fails.push('HR-6 ' + at + ': the card waits hidden with room on the screen');
          for (const g of await presses(page, '[role="tab"]', '[data-hs-win="chat"]')) if (!g.ok) fails.push('HR-6 ' + at + ': the Chat tab "' + g.what + '" cannot be pressed: at ' + g.at + ' lies ' + g.on);
          for (const g of await presses(page, '.hp-m .hh-gauge.is-hp')) if (!g.ok) fails.push('HR-6 ' + at + ': a friend\'s health cannot be reached: at ' + g.at + ' lies ' + g.on);
          await scrollBack(page);
        }
        /* No free row (a wide window docked over all that is left): the card waits hidden, and comes back when the window closes. */
        await size(page, 1024, 600);
        await page.click('[data-hs-open="hunts"]');
        await wait(page, () => document.querySelector('[data-hs-win="hunts"]'), null, 5000);
        await settle(page);
        const under = await page.evaluate(() => { const e = document.querySelector('[data-hs-widget="alerts"]'), q = e.getBoundingClientRect(), w = document.querySelector('[data-hs-win="hunts"]').getBoundingClientRect();
          return { hidden: getComputedStyle(e).visibility === 'hidden', over: q.left < w.right && q.right > w.left && q.top < w.bottom && q.bottom > w.top }; });
        if (under.over && !under.hidden) fails.push('HR-6 ' + tag + ': the card lies over the Hunts window at 1024x600');
        await page.click('[data-hs-open="hunts"]');
        await wait(page, () => !document.querySelector('[data-hs-win="hunts"]'), null, 5000);
        await settle(page);
        if (await page.evaluate(() => getComputedStyle(document.querySelector('[data-hs-widget="alerts"]')).visibility === 'hidden') && !(await page.evaluate(() => document.querySelector('[data-hs-win="chat"]')))) fails.push('HR-6 ' + tag + ': the card stayed hidden after the window closed');
      } else fails.push('HR-6 ' + tag + ': the screen did not mount');
      await ctx.close();
    }

    if (run('HR-7')) { // HR-7 the away card follows the server
      const { ctx, page, s, up } = await open((env) => stamped(env));
      if (up) {
        const AWAY = '[data-hs-win="away"]';
        const line = () => page.evaluate((w) => document.querySelector(w + ' .haway-next')?.innerText || null, AWAY);
        const result = () => page.evaluate((w) => document.querySelector(w + ' .haway-rows')?.innerText || null, AWAY);
        if (!(await wait(page, (w) => !!document.querySelector(w + ' .haway-lead'), AWAY))) fails.push('HR-7 CONTROL: no away card came up');
        const first = await line(), was = await result();
        if (!/^Stamina Remaining: 7h 43m$/.test(first || '')) fails.push('HR-7 CONTROL: the first line is ' + JSON.stringify(first));
        /* the next envelope's stamina replaces the number */
        s.env.stamina = Object.assign({}, s.env.stamina, { ms: 5 * HOURS });
        await pushEnvelope(page, s);
        if (!(await wait(page, (w) => /^Stamina Remaining: 5h$/.test(document.querySelector(w + ' .haway-next')?.innerText || ''), AWAY, 5000))) fails.push('HR-7 the card keeps the stamina it came up with: ' + JSON.stringify(await line()));
        if (await result() !== was) fails.push('HR-7 what happened while away changed: ' + JSON.stringify([was, await result()]));
        /* the hunt ends ten minutes into the visit (past the return's own settle, away-recap.js endedOnReturn): no line says it is still hunting; the summary is the notice now */
        s.env.hunt_server_now_ms += 10 * 60000;
        s.env.hunt = Object.assign({}, s.env.hunt, { ended: true, session: Object.assign({}, s.env.hunt.session, { end_reason: 'stamina', ended_at: new Date(s.env.hunt_server_now_ms).toISOString() }) });
        await pushEnvelope(page, s);
        if (!(await wait(page, (w) => !document.querySelector(w), AWAY, 5000))) fails.push('HR-7 the hunt ended and the card still says: ' + JSON.stringify(await line()));
        if (/[Ss]till hunting/.test(await page.evaluate(() => document.body.innerText))) fails.push('HR-7 "Still hunting" is on screen after the hunt ended');
        await page.reload({ waitUntil: 'load' });
        await wait(page, () => document.querySelector('.hb-bar'));
        await page.waitForTimeout(400);
        if (/[Ss]till hunting/.test(await page.evaluate(() => document.body.innerText))) fails.push('HR-7 "Still hunting" came back on a reload');
      } else fails.push('HR-7 the screen did not mount');
      await ctx.close();
      /* A hunt that ended while away keeps its card, with the stamina of each envelope. */
      const ended = await open((env) => {
        stamped(env);
        env.hunt.ended = true;
        env.hunt.session = Object.assign({}, env.hunt.session, { end_reason: 'stamina', ended_at: new Date(env.hunt_server_now_ms - HOURS).toISOString() });
        env.stamina = Object.assign({}, env.stamina, { ms: 2 * HOURS, hunting: false });
      });
      const card = () => ended.page.evaluate(() => document.querySelector('[data-hs-win="away"] .haway')?.innerText || null);
      if (await wait(ended.page, () => /ran out of stamina/.test(document.querySelector('[data-hs-win="away"] .haway-lead')?.innerText || ''))) {
        if (!/has stamina to hunt for 2h/.test(await ended.page.evaluate(() => document.querySelector('[data-hs-win="away"] .haway-next')?.innerText || ''))) fails.push('HR-7 the card does not say plainly that the hero can hunt now and for how long: ' + JSON.stringify(await card()));
        ended.s.env.stamina = Object.assign({}, ended.s.env.stamina, { ms: 3 * HOURS });
        await pushEnvelope(ended.page, ended.s);
        if (!(await wait(ended.page, () => /has stamina to hunt for 3h/.test(document.querySelector('[data-hs-win="away"] .haway-next')?.innerText || ''), null, 5000))) fails.push('HR-7 the card about an ended hunt keeps an old stamina: ' + JSON.stringify(await card()));
        /* HOWEVER TALL IT IS (a company's card, planted, its Details open), the centred card stays inside the screen, its one press and its OK in reach */
        await ended.page.evaluate(() => { const d = document.querySelector('[data-hs-win="away"] .haway-each'); d.open = true; document.querySelector('[data-hs-win="away"] .haway-hero').style.minHeight = '900px'; });
        await ended.page.setViewportSize({ width: 1440, height: 901 });
        await ended.page.waitForTimeout(600);
        const over = await ended.page.evaluate(() => { const w = document.querySelector('[data-hs-win="away"]').getBoundingClientRect(), hit = (k) => { const q = k.getBoundingClientRect(); return k.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)); };
          return { top: Math.round(w.top), bottom: Math.round(w.bottom), tall: Math.round(w.height), lead: hit(document.querySelector('[data-hs-win="away"] .haway-lead-go')), ok: hit(document.querySelector('[data-hs-win="away"] .haway-foot [data-hs-act="away-ok"]')) }; });
        if (over.tall < 400) fails.push('HR-7 CONTROL: the planted card is ' + over.tall + ' px tall');
        if (over.top < 0 || over.bottom > 901 || !over.lead || !over.ok) fails.push('HR-7 the away card leaves the screen, or its one press or OK is out of reach: ' + JSON.stringify(over));
      } else fails.push('HR-7 CONTROL: a hunt that ended while away raised no card: ' + JSON.stringify(await card()));
      await ended.ctx.close();
    }

    if (run('HR-15')) { // HR-15 an alert never covers the hero
      const invites = (n) => ['Bramwell', 'Odette', 'Sorrel', 'Fenwick'].slice(0, n).map((from, i) => ({ id: '0b1e5a7c-0000-4000-8000-00000000001' + i, from, hunt: 'millrace_sewer' }));
      const read = () => {
        const p = window.__world.heroAt(), box = (e) => { const q = e.getBoundingClientRect(); return { left: q.left, top: q.top, right: q.right, bottom: q.bottom }; };
        const el = document.querySelector('[data-hs-widget="alerts"]'), list = el.querySelector('.hw-alert-list'), l = box(list), chat = document.querySelector('[data-hs-win="chat"]');
        const lines = Array.from(list.children).map(box);
        return { hero: p && { left: p.x - 48, top: p.y - 80, right: p.x + 48, bottom: p.y + 44 }, hidden: getComputedStyle(el).visibility === 'hidden', list: l, chat: chat && box(chat), n: lines.length,
          whole: lines.filter((q) => q.bottom <= l.bottom + 1).length, cut: lines.filter((q) => q.top < l.bottom - 1 && q.bottom > l.bottom + 1).length,
          more: (() => { const m = el.querySelector('.hw-alerts-more'); return m.getClientRects().length ? m.textContent : ''; })() };
      };
      for (const n of [2, 4]) {
        const { ctx, page, errors } = await open((env) => { env.hunt = null; env.state = Object.assign({}, env.state, { active_kind: 'idle', active_id: null }); env.party_invites = invites(n); }, { width: 1440, height: 900 });
        const up = await wait(page, (k) => window.__world && window.__world.stats().walk && document.querySelector('.hs-launchers') && document.querySelectorAll('.hw-alert').length === k, n);
        if (!up) { fails.push('HR-15 CONTROL: the town did not mount with ' + n + ' alerts'); await ctx.close(); continue; }
        if (!(await page.$('[data-hs-win="chat"]'))) await page.keyboard.press('Enter');
        await wait(page, () => document.querySelector('[data-hs-win="chat"] [role="tab"]'), null, 5000);
        await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
        for (const [w, h] of [[1440, 900], [1280, 720], [1024, 768]]) {
          const at = w + 'x' + h + ' (' + n + ')';
          await size(page, w, h);
          await page.waitForTimeout(700);   // the count of what waits is the display tick's
          const r = await page.evaluate(read);
          if (!r.hero || !r.chat) { fails.push('HR-15 CONTROL ' + at + ': ' + JSON.stringify([!!r.hero, !!r.chat])); continue; }
          if (r.hidden) fails.push('HR-15 ' + at + ': the alerts wait hidden in town');
          if (crossing(r.list, r.hero)) fails.push('HR-15 ' + at + ': an alert lies on the hero: ' + JSON.stringify([r.list, r.hero]));
          if (crossing(r.list, r.chat) || r.list.left > 40 || r.list.bottom > r.chat.top) fails.push('HR-15 ' + at + ': the alerts do not stand in the left column over Chat: ' + JSON.stringify([r.list, r.chat]));
          if (!r.whole || r.cut || (r.more || '') !== (r.whole < r.n ? (r.n - r.whole) + ' more' : '')) fails.push('HR-15 ' + at + ': ' + r.whole + ' whole and ' + r.cut + ' cut of ' + r.n + ' lines, saying "' + r.more + '"');
          if (shots) await page.screenshot({ path: join(shots, 'town-alerts-' + n + '-' + w + 'x' + h + '.png') });
        }
        if (n === 2) {
          /* the hero walks under them: the World's own answer moved there */
          await size(page, 1440, 900);
          const was = await page.evaluate(() => { const q = document.querySelector('.hw-alert-list').getBoundingClientRect(); window.__world.heroAt = () => ({ x: (q.left + q.right) / 2, y: (q.top + q.bottom) / 2 }); return q.left + ',' + q.top; });
          await wait(page, (w) => { const q = document.querySelector('.hw-alert-list').getBoundingClientRect(); return q.left + ',' + q.top !== w; }, was, 2000);
          const r = await page.evaluate(read);
          if (crossing(r.list, r.hero)) fails.push('HR-15 the alerts stay on a hero who walked under them: ' + JSON.stringify([r.list, r.hero]));
        }
        if (errors.length) fails.push('HR-15 page errors: ' + errors.slice(0, 2).join(' | '));
        await ctx.close();
      }
      const { ctx, page, s, up } = await open(null, { width: 1440, height: 900 });
      if (up) {
        await settle(page);
        const still = () => page.evaluate(() => ({ inset: JSON.stringify(window.__hrInset), alert: !!document.querySelector('.hw-alert') && getComputedStyle(document.querySelector('[data-hs-widget="alerts"]')).visibility !== 'hidden' }));
        const before = await still();
        s.env.party_invites = invites(1);
        await pushEnvelope(page, s);
        if (!(await wait(page, () => !!document.querySelector('.hw-alert'), null, 4000))) fails.push('HR-15 CONTROL: no alert came up in the hunt');
        await settle(page);
        const after = await still();
        if (before.alert || !after.alert || !before.inset) fails.push('HR-15 CONTROL: the hunt\'s alert reads ' + JSON.stringify([before, after]));
        else if (before.inset !== after.inset) fails.push('HR-15 an alert clear of the hero moved the camera: ' + before.inset + ' -> ' + after.inset);
      } else fails.push('HR-15 the hunt did not mount');
      await ctx.close();
    }

    if (run('HR-9')) { // HR-9 a hunt in view is never an absence: the clock passes the stamp's age with the page open, no card; the stamp renews
      const { ctx, page, s, up } = await open((env) => { env.client_state = Object.assign({}, env.client_state, { awaySeen: { s: env.hunt.session_id, at: env.hunt_server_now_ms - 596000, xp: env.state.level_xp, gold: 0, kills: 1 } }); });
      if (up) {
        /* the stamp turns ten minutes old with the page open, on the SERVER's clock: the next envelope says nine seconds passed (the stub's clock
           stood still, and the page's own drift past a 4 s margin decided the rule: the mutant escaped on a loaded runner, run 47304155447 in-page-54) */
        const was = s.env.hunt_server_now_ms - 596000;
        await page.waitForTimeout(9000);
        s.env.hunt_server_now_ms += 9000;
        s.env.now = new Date(s.env.hunt_server_now_ms).toISOString();
        await pushEnvelope(page, s);
        await page.waitForTimeout(300);
        const shown = await page.evaluate(() => (document.querySelector('[data-hs-win="away"]')?.innerText || '') + Array.from(document.querySelectorAll('.hw-alert-text')).map((e) => e.textContent).join(' | '));
        if (/\bAway \d/.test(shown)) fails.push('HR-9 a hunt on screen says "While you were away": ' + shown);
        /* ...and the stamp renews, PUT to the server (the stub keeps it): a stamp that never renews is the absence the next read judges */
        const stampAt = () => (s.env.client_state && s.env.client_state.awaySeen ? s.env.client_state.awaySeen.at : null);
        for (let i = 0; i < 40 && !(stampAt() > was); i++) await page.waitForTimeout(100);
        if (!(stampAt() > was)) fails.push('HR-9 a hunt on screen past the stamp\'s age left the stamp where it was (' + stampAt() + ')');
      } else fails.push('HR-9 the screen did not mount');
      await ctx.close();
    }

    if (run('HR-12')) { // HR-12 while you were away is one card
      const AWAY = '[data-hs-win="away"]';
      const back = (env) => {
        stamped(env, {});
        env.client_state.awaySeen.lv = 1;
        /* the card as a real return reads it (local-world, 922x423): Gold with its coins and supplies under it, and a best find, so the card is
           as long as the one whose Hunt Again lay under the fold */
        Object.assign(env.client_state.awaySeen, { sp: 0, b: {} });   // nothing found yet at the stamp: the helm is the absence's find
        env.hunt_analyzer = Object.assign({}, env.hunt_analyzer, { hero: Object.assign({}, env.hunt_analyzer.hero, { loot: Object.assign({}, env.hunt_analyzer.hero.loot, { bronze_helm: 1 }) }) });
        env.hunt.ended = true;
        env.hunt.session = Object.assign({}, env.hunt.session, { end_reason: 'stamina', ended_at: new Date(env.hunt_server_now_ms - HOURS).toISOString() });
        env.stamina = Object.assign({}, env.stamina, { ms: 2 * HOURS, hunting: false });
      };
      for (const [w, h] of [[1440, 900], [750, 342]]) {
        const at = w + 'x' + h;
        /* home from the hunt: the town mounts (the hunt screen's bar never comes, so signIn's answer is not the control here) */
        const { ctx, page, s, errors } = await open(back, { width: w, height: h });
        if (!(await wait(page, () => document.querySelector('.hs-launchers')))) { fails.push('HR-12 ' + at + ': the town did not mount'); await ctx.close(); continue; }
        if (!(await wait(page, (q) => !!document.querySelector(q + ' .haway-lead'), AWAY))) { fails.push('HR-12 ' + at + ' CONTROL: no away card came up'); await ctx.close(); continue; }
        await page.waitForTimeout(800);
        await settle(page);
        const seen = await page.evaluate((q) => {
          const win = document.querySelector(q), body = win.querySelector('[data-hs-body]') || win;
          body.scrollTop = 0;
          const b = body.getBoundingClientRect(), r = win.querySelector('.haway-rows').getBoundingClientRect(), nums = win.querySelector('.haway-nums')?.textContent || '';
          const gold = Array.from(win.querySelectorAll('button.is-primary')).filter((x) => !x.hidden && x.getClientRects().length);
          /* every press the card shows (the hero's and the card's own), whole inside the body's visible box as it opens, no scroll; a press
             folded under Details is not shown (a closed <details> skips its content, which still answers getClientRects: checkVisibility) */
          const presses = Array.from(body.querySelectorAll('button')).filter((x) => !x.hidden && x.checkVisibility()).map((x) => {
            const q = x.getBoundingClientRect();
            return { act: x.getAttribute('data-hs-act'), whole: q.top >= b.top - 1 && q.bottom <= Math.min(b.bottom, innerHeight) + 1, top: Math.round(q.top), bottom: Math.round(q.bottom) };
          });
          return { presses, foldAt: Math.round(Math.min(b.bottom, innerHeight)), best: !!win.querySelector('.haway-find:not([hidden])'),
            gold: nums, gone: win.querySelector('.haway-gone').textContent, heroes: win.querySelectorAll('.haway-hero').length,
            lead: win.querySelector('.haway-lead').textContent, level: nums,
            whole: r.height > 0 && r.top >= b.top - 1 && r.bottom <= Math.min(b.bottom, innerHeight) + 1, centred: win.classList.contains('is-modal'),
            goldPress: gold.map((x) => x.getAttribute('data-hs-act') + ':' + x.textContent), lines: document.querySelectorAll('.hw-alert').length,
            summary: !!document.querySelector('[data-hs-win="hunt-summary"]') };
        }, AWAY);
        if (seen.gone !== 'Away 2h' || seen.heroes !== 1) fails.push('HR-12 ' + at + ': the card reads ' + JSON.stringify(seen));
        if (!/^Reached Level \d+/.test(seen.level) || !/ran out of stamina\.$/.test(seen.lead)) fails.push('HR-12 ' + at + ': the row is not the two stamps\' difference, or what ended does not lead: ' + JSON.stringify([seen.lead, seen.level]));
        if (!seen.whole) fails.push('HR-12 ' + at + ': the rows are cut as the card opens');
        if (!seen.centred) fails.push('HR-12 ' + at + ': the card is not the centred one');
        if (!seen.best || !/(earned|cost) [\d,]+ gp/.test(seen.gold)) fails.push('HR-12 ' + at + ' CONTROL: the card is not a full return (a best find, the gold the purse kept): ' + JSON.stringify([seen.best, seen.gold]));
        if (!['away-go', 'away-ok'].every((act) => seen.presses.some((p) => p.act === act))) fails.push('HR-12 ' + at + ' CONTROL: the card shows no Hunt Again or OK: ' + JSON.stringify(seen.presses));
        else if (seen.presses.some((p) => !p.whole)) fails.push('HR-12 ' + at + ': a press lies under the fold as the card opens (fold at ' + seen.foldAt + '): ' + JSON.stringify(seen.presses));
        if (JSON.stringify(seen.goldPress) !== '["away-go:Hunt Again"]') fails.push('HR-12 ' + at + ': the gold presses are ' + JSON.stringify(seen.goldPress));
        if (seen.lines || seen.summary) fails.push('HR-12 ' + at + ': beside the card, ' + (seen.lines ? 'an alert line' : '') + (seen.summary ? ' the hunt summary' : ''));
        if (w === 1440) {
          await page.click(AWAY + ' [data-hs-act="away-go"]');
          await wait(page, (q) => !document.querySelector(q), AWAY, 5000);
          const sent = (s.calls || []).filter((c) => c.name === 'hr_hunt_restart');
          if (sent.length !== 1 || sent[0].body.p_session !== s.env.hunt.session_id) fails.push('HR-12 Hunt Again sent ' + JSON.stringify(sent.map((c) => c.body)));
          if (await page.$(AWAY)) fails.push('HR-12 the card stayed after the server started the hunt again');
        } else {
          if (!(await page.evaluate(() => document.querySelectorAll('.char-badge.is-on').length))) fails.push('HR-12 ' + at + ' CONTROL: the strip counts no away line before OK');
          await page.click(AWAY + ' [data-hs-act="away-ok"]');
          if (!(await wait(page, (q) => !document.querySelector(q), AWAY, 3000))) fails.push('HR-12 ' + at + ': OK did not close the card');
          /* OK reads the lines: the hero's alert count on the strip goes with them (a remount would raise the card again otherwise) */
          await page.waitForTimeout(500);
          const counted = await page.evaluate(() => Array.from(document.querySelectorAll('.char-badge.is-on')).map((b) => b.textContent));
          if (counted.length) fails.push('HR-12 ' + at + ': OK left the away lines counted on the strip: ' + JSON.stringify(counted));
          await page.waitForTimeout(400);
          await page.reload({ waitUntil: 'load' });
          await wait(page, () => document.querySelector('.hs-launchers'));
          await page.waitForTimeout(1500);
          if (await page.$(AWAY)) fails.push('HR-12 ' + at + ': the card read with OK came back on a reload');
        }
        if (shots) await page.screenshot({ path: join(shots, 'hud-reachable-away-' + at + '.png') });
        if (errors.length) fails.push('HR-12 ' + at + ' page errors: ' + errors.slice(0, 2).join(' | '));
        await ctx.close();
      }
    }

    if (run('HR-13')) { // HR-13 a sheet held above the bar keeps the card's press in view (v0.2.141 gate: a yard session's sheet, 275 px, hid Open Training)
      const AWAY = '[data-hs-win="away"]';
      /* a hunt's screen on a phone (signIn's control waits for the desktop's panels, which a solo phone folds away: the bar is the control) */
      const { ctx, page } = await open((env) => stamped(env), { width: 922, height: 423 });
      if (!(await wait(page, () => document.querySelector('.hb-bar')))) fails.push('HR-13 the hunt screen did not mount');
      else if (!(await wait(page, (q) => !!document.querySelector(q + ' .haway-lead'), AWAY))) fails.push('HR-13 CONTROL: no away card came up');
      else {
        await page.waitForTimeout(800);
        await settle(page);
        const seen = await page.evaluate((q) => {
          const win = document.querySelector(q), body = win.querySelector('[data-hs-body]') || win;
          body.scrollTop = 0;
          const b = body.getBoundingClientRect(), fold = Math.min(b.bottom, innerHeight);
          /* a press above the sticky foot must end above it: one under the foot is covered, not shown */
          const foot = body.querySelector('.haway-foot'), footTop = foot && foot.checkVisibility() ? foot.getBoundingClientRect().top : fold;
          /* a press folded under Details is not shown (checkVisibility, HR-12's reading) */
          const shown = Array.from(body.querySelectorAll('button')).filter((x) => !x.hidden && x.checkVisibility());
          return { winH: Math.round(win.getBoundingClientRect().height), fold: Math.round(fold),
            presses: shown.map((x) => { const r = x.getBoundingClientRect(), inFoot = !!x.closest('.haway-foot');
              return { act: x.getAttribute('data-hs-act'), gold: x.classList.contains('is-primary'), inFoot,
                whole: r.height > 0 && r.top >= b.top - 1 && r.bottom <= (inFoot ? fold : footTop) + 1 }; }) };
        }, AWAY);
        const gold = seen.presses.filter((p) => p.gold);
        /* the hero hunts on, so nothing needs the player: the one press is OK (Tyler 2026-12-20, "this is confusing"), and the foot's copy of it goes */
        if (gold.length !== 1 || gold[0].act !== 'away-ok') fails.push('HR-13 the card\'s one gold press is not its OK: ' + JSON.stringify(seen.presses));
        if (!seen.presses.length || seen.presses.some((p) => !p.whole)) fails.push('HR-13 a press lies under the fold of the card on a phone: ' + JSON.stringify(seen));
        if (shots) await page.screenshot({ path: join(shots, 'hud-reachable-away-held-922x423.png') });
      }
      await ctx.close();
    }

    if (run('HR-8')) { // HR-8 the phone keeps its own rules
      const { ctx, page, up } = await open((env) => { partyOf4(env); stamped(env); }, { width: 922, height: 423 });
      if (await wait(page, () => document.querySelector('.hb-bar') && document.querySelector('.hp-m'))) {
        await settle(page);
        const room = await page.evaluate(() => ['party', 'alerts'].map((id) => { const e = document.querySelector('[data-hs-widget="' + id + '"]'); return e ? e.style.getPropertyValue('--hs-room') : ''; }));
        if (room.some(Boolean)) fails.push('HR-8 the phone reads a desktop room: ' + JSON.stringify(room));
      } else fails.push('HR-8 the phone screen did not mount (' + up + ')');
      await ctx.close();
    }

    /* HR-14: what the bar can say at its longest, on the real page (the numbers are the projection's: here the widest digits of the widest real figures,
       a Level 200 Tank's HP and a Level 200 healer's mana, the store's dearest food with room for a third digit, the stamina of a 12 h day). */
    const NAME24 = 'Boss killing setup num 2';
    const SAYS = [{}, { '.is-food .hb-socket-k': '44 gp each' }, { '.is-food .hb-socket-k': 'Food ×1,888' },
      { '[data-v="hp"]': '2,888/2,888', '[data-v="mana"]': '2,888/2,888', '[data-r="hp"]': '+188/s regen', '[data-r="mana"]': '+18.8/s', '.is-food .hb-socket-k': '248 gp each', '.hb-stam-v': '11h 59m' }];
    if (run('HR-14')) for (const [w, h] of [[1014, 652], [1024, 768], [1280, 720], [922, 423], [844, 390]]) {
      const at = w + 'x' + h, phone = h < 541;
      const { ctx, page, up, s } = await open((env) => { env.hunt_settings.presets[0].name = NAME24; env.hunt_settings.store = env.hunt_settings.store.filter((b) => b.id !== 'salted_shrimp').concat({ id: 'salted_shrimp', kind: 'heal', partner: 'cooked_shrimp', heals: 12, mana: 0, price: 44 }); }, { width: w, height: h });
      if (!up && !(await wait(page, () => document.querySelector('.hb-bar')))) { fails.push('HR-14 ' + at + ': the bar did not mount'); await ctx.close(); continue; }
      /* the real words first: out of own food the socket says the store's price, through an envelope */
      s.env.hunt = Object.assign({}, s.env.hunt, { session: { bag: [] } });
      s.env.hunt_settings.slots = [{ action: { type: 'consume', id: 'salted_shrimp' }, conditions: [] }];
      await pushEnvelope(page, s);
      await settle(page);
      const widths = [];
      for (const says of SAYS) {
        const got = await page.evaluate((words) => {
          for (const [q, v] of Object.entries(words)) document.querySelector('.hb-bar ' + q).textContent = v;
          const bar = document.querySelector('.hb-bar'), b = bar.getBoundingClientRect(), small = [], over = [], cut = [];
          const sides = Array.from(bar.querySelectorAll('.hb-slots')).map((x) => x.getBoundingClientRect()).sort((p, q) => p.left - q.left);
          for (const el of bar.querySelectorAll('*')) {
            if (!el.getClientRects().length || el.closest('svg, .hb-tip, .hb-buy, .hb-drop, .hb-pl-more, .hh-intent-msg')) continue;
            const cs = getComputedStyle(el);
            for (const n of el.childNodes) {
              if (n.nodeType !== 3 || !n.textContent.trim()) continue;
              if (parseFloat(cs.fontSize) < 12) small.push(n.textContent.trim());
              const r = document.createRange(); r.selectNodeContents(n);
              const q = r.getBoundingClientRect();
              if (el.closest('.hb-hub') && (q.left < sides[0].right - 0.5 || q.right > sides[1].left + 0.5)) over.push(n.textContent.trim());
            }
            if (/hidden|clip/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1 && el.textContent.trim() && !el.matches('.hb-grid')) {
              const tip = el.closest('[title]');
              if (!tip || !tip.title.includes(el.textContent.trim())) cut.push(el.textContent.trim());
            }
          }
          return { left: b.left, right: b.right, w: Math.round(b.width), food: bar.querySelector('.is-food .hb-socket-k').textContent, small, over, cut, page: document.documentElement.scrollWidth > innerWidth + 1 };
        }, says);
        widths.push(got.w);
        const what = 'HR-14 ' + at + ' saying ' + JSON.stringify(Object.values(says));
        if (got.left < 4 || got.right > w - 4 || got.page) fails.push(what + ': the bar runs ' + Math.round(got.left) + ' to ' + Math.round(got.right) + ' of ' + w);
        if (got.small.length) fails.push(what + ': words under 12 px: ' + got.small.join(', '));
        if (!phone && got.over.length) fails.push(what + ': the hub\'s words reach the slots: ' + got.over.join(', '));
        if (got.cut.length) fails.push(what + ': cut with no full reading: ' + got.cut.join(', '));
        if (!Object.keys(says).length && got.food !== '44 gp each') fails.push('HR-14 CONTROL ' + at + ': out of own food the socket reads ' + JSON.stringify(got.food));
      }
      if (!phone && new Set(widths).size !== 1) fails.push('HR-14 ' + at + ': the bar is ' + widths.join(', ') + ' px wide by what it says');
      await ctx.close();
    }

    /* HR-10: the banner comes and goes on a live page (no resize event), at each size, phones too. */
    const raised = async (page) => {
      await page.route('**/src/build-info.js?n=*', (r) => r.fulfill({ contentType: 'text/javascript', body: "export const BUILD = { version: '9.9.9' };" }));
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      const up = await wait(page, () => document.querySelector('.new-version'), null, 5000);
      await settle(page);
      return up;
    };
    const bannerHolds = async (page, at, w, h, phone) => {
      for (const g of await presses(page, '.new-version-reload, .new-version-later')) if (!g.ok) fails.push('HR-10 ' + at + ': "' + g.what + '" cannot be pressed: at ' + g.at + ' lies ' + g.on);
      const read = await page.evaluate(() => {
        const b = document.querySelector('.new-version'), l = document.querySelector('.new-version-line').getBoundingClientRect();
        const ends = [l.left + 2, l.right - 2].map((x) => { const on = document.elementFromPoint(x, l.top + l.height / 2); return !!on && b.contains(on); });
        const row = Array.from(document.querySelectorAll('[data-hs-open]')).filter((e) => e.offsetWidth).map((e) => e.getBoundingClientRect().top);
        return { foot: b.getBoundingClientRect().bottom, ends, row, scrolls: document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1 };
      });
      if (read.ends.includes(false)) fails.push('HR-10 ' + at + ': something lies over the banner\'s line');
      if (!read.row.length || read.row.some((t) => t < read.foot - 0.5)) fails.push('HR-10 ' + at + ': the launcher row starts above the banner\'s foot ' + Math.round(read.foot) + ': ' + JSON.stringify(read.row.slice(0, 3).map(Math.round)));
      if (read.scrolls) fails.push('HR-10 ' + at + ': the banner makes the page scroll');
      const b = await boxes(page);
      /* A phone's panels are sheets, out of view until opened (phone-touch); its bar is what lives on screen. */
      if (phone) {
        const pb = b['action-bar'];
        if (!pb || pb.top < read.foot - 0.5 || pb.bottom > h + 0.5) fails.push('HR-10 ' + at + ': the action bar is not in the room below the banner: ' + JSON.stringify(pb || null));
        return;
      }
      for (const k of ['party', 'analyzer', 'action-bar']) if (!b[k]) fails.push('HR-10 ' + at + ': the ' + k + ' panel is not shown');
      for (const [k, q] of Object.entries(b)) if (q.top < read.foot - 0.5 || q.left < 0 || q.bottom > h + 0.5 || q.right > w + 0.5) fails.push('HR-10 ' + at + ': ' + k + ' is not in the room below the banner: ' + JSON.stringify([q.left, q.top, q.right, q.bottom].map(Math.round)));
      const world = Object.entries(b).filter(([, q]) => q.world);
      for (let i = 0; i < world.length; i++) for (let j = i + 1; j < world.length; j++) if (crossing(world[i][1], world[j][1])) fails.push('HR-10 ' + at + ': ' + world[i][0] + ' and ' + world[j][0] + ' overlap');
      const bar = b['action-bar'];
      if (bar && Math.abs((bar.left + bar.right) / 2 - w / 2) > 1) fails.push('HR-10 ' + at + ': the action bar slid off its centre');
      for (const sel of ['[data-hs-open]', '.hp-m .hh-gauge.is-hp', '.ha-analyzer .hs-wfold', '.hb-plaque .hh-step button', '.hp-kick', '.hp-acts button']) {
        const got = await presses(page, sel);
        if (!got.length) fails.push('HR-10 ' + at + ': nothing shows ' + sel);
        for (const g of got) if (!g.ok) fails.push('HR-10 ' + at + ': "' + g.what + '" (' + sel + ') cannot be reached: at ' + g.at + ' lies ' + g.on);
      }
      await scrollBack(page);
    };
    if (run('HR-10')) { // HR-10 desktop
      const { ctx, page, up } = await open(partyOf4);
      if (up) {
        await wait(page, () => document.querySelectorAll('.hp-m').length === 4);
        for (const [w, h] of [...SIZES, [1365, 846]]) {
          const at = w + 'x' + h;
          await size(page, w, h);
          if (!(await raised(page))) { fails.push('HR-10 CONTROL ' + at + ': no banner'); break; }
          await bannerHolds(page, at, w, h, false);
          /* A window opened with the banner up stays below it, and takes its press. */
          if (w === 1024) {
            const id = await page.$eval('[data-hs-open]', (e) => e.getAttribute('data-hs-open'));
            await page.click('[data-hs-open="' + id + '"]');
            if (await wait(page, (i) => document.querySelector('[data-hs-win="' + i + '"]'), id, 5000)) {
              await settle(page);
              for (const g of await presses(page, '.hs-win-head .hs-close, .hs-win-head [data-hs-close]', '[data-hs-win="' + id + '"]')) if (!g.ok) fails.push('HR-10 ' + at + ': ' + id + '\'s close cannot be pressed: at ' + g.at + ' lies ' + g.on);
              await page.click('[data-hs-open="' + id + '"]');
              await wait(page, (i) => !document.querySelector('[data-hs-win="' + i + '"]'), id, 5000);
            } else fails.push('HR-10 ' + at + ': ' + id + ' did not open under the banner');
          }
          await page.click('.new-version-later');
          await settle(page);
          /* Later gives the room back: the row is at the top of the page again and the bar at the foot, as with no banner. */
          const back = await page.evaluate(() => ({ gone: !document.querySelector('.new-version'), row: document.querySelector('[data-hs-open]').getBoundingClientRect().top, bar: document.querySelector('[data-hs-widget="action-bar"]').getBoundingClientRect().bottom }));
          if (!back.gone || back.row > 8 || back.bar < h - 40) fails.push('HR-10 ' + at + ': Later did not give the room back: ' + JSON.stringify(back));
        }
      } else fails.push('HR-10 the screen did not mount');
      await ctx.close();
    }
    if (run('HR-10')) for (const [w, h] of [[922, 423], [667, 375]]) { // HR-10 phones
      const { ctx, page } = await open(partyOf4, { width: w, height: h });
      if (await wait(page, () => document.querySelector('.hb-bar') && document.querySelector('.hp-m'))) {
        await settle(page);
        if (await raised(page)) await bannerHolds(page, w + 'x' + h, w, h, true);
        else fails.push('HR-10 CONTROL ' + w + 'x' + h + ': no banner');
      } else fails.push('HR-10 the phone screen did not mount at ' + w + 'x' + h);
      await ctx.close();
    }
  } catch (e) {
    if (e !== STOP) throw e;
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
  return fails;
}

const STOP = Symbol('first red');
/* The rule a mutant's name ends on, "(HR-15)": it runs the blocks that read that rule and no other (in-page-46 and in-page-54 were cancelled
   at their 49 and 40 min on runs 47270531852 and 47277923590, every mutant caught: a mutant walked every block before its own, 2 to 5 min
   each on the runner). A name with no rule runs every block; a rule no block reads runs none, and the mutant reads ESCAPED. */
const rulesOf = (name) => { const m = /\((HR-\d+)\)\s*$/.exec(name); return m ? [m[1]] : null; };

const MUTANTS = [
  ['the party\'s foot is measured short and its last line is out of view (HR-16)', 'src/shell/hud-room.js', 'PARTY_FOOT_PX = 150;', 'PARTY_FOOT_PX = 60;'],
  ['a seat keeps its four lines where the panel has no room (HR-16)', 'src/shell/hud-room.js', "el.classList.toggle('is-tight', phone || ", "el.classList.toggle('is-tight', phone && "],
  ['the mana keeps its bar in the shortest room (HR-16)', 'src/shell/hud-room.js', "el.classList.toggle('is-thin', phone || ", "el.classList.toggle('is-thin', phone && "],
  ['the panel ends mid-line (HR-16)', 'src/shell/hud-room.js', '    if (body.style.maxHeight !== v) body.style.maxHeight = v;\n', ''],
  ['the coach\'s strip starts under Chat (HR-17)', 'src/shell/hud-room.js', "...inRow.filter((q) => q.left + q.width / 2 < mid).map((q) => q.left + q.width + gap))", ')'],
  ["the coach's strip lies on the Party panel (HR-17)", 'src/shell/hud-room.js', 'Math.max(hb.left, ...under, ...inRow', 'Math.max(hb.left, ...inRow'],
  ['a waiting coach card stands as a sliver beside a sized Chat (HR-17)', 'src/styles/shell.css', '.hs-widget.is-hunt-topbar.is-coach-tight.is-coach-out > .hs-pointer { display: none; }', '.hs-widget.is-hunt-topbar.is-coach-out > .hs-pointer { display: none; }'],
  ['Chat keeps its width on a narrow World (HR-19)', 'src/data/shell-windows.js', 'typing: true, share: 0.281, ironBox', 'typing: true, ironBox'],
  ['the camera hears no keep from Chat at its home (HR-19)', 'src/shell/shell.js', ': homeKeep(hudInsetOf(widgets, box), layer, !fightOn(opts), worldHud, fold);', ': hudInsetOf(widgets, box);'],
  ['the camera hears no keep from a phone\'s sheet (HR-20)', 'src/shell/shell.js', '? Object.assign(sheetKeep(hudInsetOf(widgets, box), layer, b.width), ', '? Object.assign(hudInsetOf(widgets, box), '],
  ['a phone\'s boss bar stands under the hunt bar (HR-22)', 'src/data/hud-widgets.js', "phone: Object.freeze({ anchor: 'tl', dx: 4, dy: 72 }),", 'phone: Object.freeze({ dy: 44 }),'],
  ['a phone\'s boss bar moves the camera (HR-22)', 'src/shell/shell.js', "if (phoneHunt && el.classList.contains('is-boss-bar')) continue;", ''],
  ['a phone\'s Party panel steps down under the bar (HR-23)', 'src/shell/shell.js', "if (anchorOf(e)[0] === 'b' || (", "if (false || ("],
  ['a sheet on the right keeps the hero clear of the left (HR-20)', 'src/shell/hud-room.js', 'if (w.offsetLeft + w.offsetWidth / 2 < width / 2)', 'if (w.offsetLeft + w.offsetWidth / 2 > width / 2)'],
  ['a sheet beside the Party panel drops its keep (HR-20)', 'src/world/core/camera.js', 'if (u - ea - eb <= 0) ea = eb = 0;', 'if (u - ea - eb < 2 * m) ea = eb = 0;'],
  ['Hunt prep\'s answer lies on Close and Save (HR-18)', 'src/styles/windows.css', '.hs-win .hpb-foot > .hpb-msg:not(:empty) { flex: 1 0 100%; position: static; margin: 0; }', '.hs-win .hpb-foot > .hpb-msg:not(:empty) { position: absolute; left: 0; right: 0; bottom: 8px; }'],
  ['the camera lets the hero under the keep-only cover (HR-19)', 'src/world/core/camera.js', 'K = i.keep || cleanInset(null);', 'K = cleanInset(null);'],   // index 7: both HR-19 camera mutants in shard 2/2
  ['the return docks at the side again (HR-12)', 'src/data/shell-windows.js', "glyph: 'uiHourglass', width: 460, object: 'ledger', launcher: false, modal: true }", "glyph: 'uiHourglass', width: 460, object: 'ledger', launcher: false }"],
  ['the away card\'s OK scrolls under its foot (HR-7)', 'src/styles/summary.css', '.haway-foot { bottom: -12px; position: sticky;', '.haway-foot { bottom: -12px;'],
  ['the bar steps a tall panel below itself again (HR-3)', 'src/shell/shell.js', "if (anchorOf(e)[0] === 'b' || (!phoneMq.matches && anchorOf(e)[0] !== 't')) continue;", 'if (phoneMq.matches) continue;'],
  ['a panel gets no room above the bar (HR-1)', 'src/shell/hud-room.js', 'take(e, panelRoom(moved ? Object.assign(q, { top: 0 }) : q, c && c.top > q.top + DOCK_CAP_MIN_PX ? [...bars, c] : bars, height, gap));', ''],
  ['the Party panel ignores its room (HR-1)', 'src/styles/hunt.css', '.hp-party { width: 250px; max-height: var(--hs-room, none); }', '.hp-party { width: 250px; }'],
  ['the Party panel does not scroll (HR-2)', 'src/styles/hunt.css', '.hp-party .hh-panel-body { min-height: 0; overflow-y: auto; overscroll-behavior: contain; }', '.hp-party .hh-panel-body { min-height: 0; overflow: hidden; }'],
  ['the room is measured from where a slid bar is (HR-3)', 'src/shell/hud-room.js', 'const bars = phone ? els.filter(isBar).map(rel) : barsAtHome().concat(holdFolds(rel), dockFloor(rel));', 'const bars = [];'],
  ['Chat at home lies over a panel the player moved (HR-4)', 'src/shell/shell.js', '|| hud.isMoved(id) ||', '||'],
  ['a moved panel lies behind the bar (HR-4)', 'src/shell/hud-room.js', 'if (top !== Math.round(q.top)) e.style.top = top', 'if (false) e.style.top = top'],
  ['a docked window keeps its slot off a smaller window (HR-5)', 'src/shell/window-manager.js', 'return Math.max(DOCK_EDGE, Math.min(r, world().width - width(id) - DOCK_EDGE));', 'return r;'],
  ['a float keeps its place off a smaller window (HR-5)', 'src/shell/window-manager.js', 'return { x: Math.max(0, Math.min(w.width - width(id), f.x)), y: topOf(f.y) };', 'return { x: f.x, y: f.y };'],
  ['a Chat with no room is a sliver (HR-5)', 'src/shell/shell.js', "Math.max(at.max, minH) + 'px'", "at.max + 'px'"],
  ['a browser resize does not repaint the windows (HR-5)', 'src/shell/shell.js', 'function onResize() { paintWindows(); paintWidgets(); }', 'function onResize() { paintWidgets(); }'],
  ['the alerts stay in the left column over Chat and the party (HR-6)', 'src/shell/hud-room.js', "if (at) { alerts.style.left = at.left + 'px'; alerts.style.top = at.top + 'px'; }", ''],
  ['a card made narrow keeps the height of its full width (HR-6)', 'src/shell/hud-room.js', "if (at && at.width === ALERT_NARROW && !alerts", "if (false && !alerts"],
  ['the alerts ignore the windows in their row (HR-6)', 'src/shell/hud-room.js', 'return panels.concat(opened, windowsUp()).map((e)', 'return panels.map((e)'],
  ['the card with no room stays over the window (HR-6)', 'src/shell/hud-room.js', "alerts.classList.toggle('is-under-dock', lines.length > 0 && !at);", ''],
  ['an alert takes the place beside Chat before its own column (HR-15)', 'src/shell/hud.js', 'for (const own of [true, false]) for (const width of own ?', 'for (const own of [false]) for (const width of own ?'],
  ['a short column shows a line cut (HR-15)', 'src/shell/hud-room.js', 'room = Math.floor(cut ? at.height - pad - hang : floor - ceil);', 'room = cut ? Math.floor(at.height - pad) + 30 : Math.floor(floor - ceil);'],
  ['the lines that wait are not said (HR-15)', 'src/shell/hud-room.js', "if (cut) alerts.setAttribute('data-shown', cut); else", 'if (cut) ; else'],
  ['the hero is in no alert\'s way (HR-15)', 'src/shell/hud.js', 'for (const obst of [way.concat(hero), way]) {', 'for (const obst of [way]) {'],
  ['a hero who walks under an alert does not move it (HR-15)', 'src/shell/shell.js', '    if (heroUnder()) placeWidgets();\n', ''],
  ['every alert in a hunt moves the camera (HR-15)', 'src/shell/shell.js', '(phoneMq.matches || onSpot())', '(phoneMq.matches || true)'],
  ['the away card keeps the line it came up with (HR-7)', 'src/shell/alerts.js', 'const line = a.kind === \'away\' ? awayLineNow(cs, a) : a.text;', 'const line = a.text;'],
  ['the away card stays after the hunt ended (HR-7)', 'src/shell/away-recap.js', 'if (!h || h.sessionId !== a.session || (h.ended && !a.ended && !endedOnReturn(h, a))) return null;', 'if (!h || h.sessionId !== a.session) return null;'],
  ['a hunt in view is judged as an absence (HR-9)', 'src/shell/alerts.js', 'if (judged && awaySettled(cs)) returning.delete(cs.slot);', ''],
  /* two walls keep the away line out of the alerts beside the card: no line stands while the card does, and the away line is never one
     (each alone is proved in confirm-press CP-AWAY), so this real-page mutant takes both down */
  ['the away line is a paragraph in the alerts again (HR-12)', 'src/shell/widgets/alerts.js', "  if (ctx.wm && typeof ctx.wm.isOpen === 'function' && (ctx.wm.isOpen('away') || (ctx.wm.isOpen('hunt-summary') && returnOf(ctx)))) return [];\n  const all = ctx.alerts ? ctx.alerts.list().filter((a) => a.kind !== 'away')", '  const all = ctx.alerts ? ctx.alerts.list()'],
  ['the summary stays under the away card (HR-12)', 'src/shell/windows/away.js', "if (at === 'away' && ctx.wm.isOpen('hunt-summary') && top && list.some(", 'if (false && list.some('],
  ['Hunt again sends nothing (HR-12)', 'src/shell/windows/away.js', 'try { r = await cs.restartHunt(a.session, friendRisk(ctx.account, cs, (huntOf(cs) || {}).huntId)); }', 'try { r = { ok: true }; }'],
  ['the card reads the stamp\'s Level as none (HR-12)', 'src/shell/away-party.js', "name: a.facts.name || '', from: int(a.facts.lvFrom), to: int(a.facts.lvTo)", "name: a.facts.name || '', from: null, to: int(a.facts.lvTo)"],
  ['OK leaves the lines unread (HR-12)', 'src/shell/windows/away.js', '  readTold(ctx, linesOf(ctx).map((a) => a.slot));\n  for (const a of linesOf(ctx)) ctx.alerts.dismiss(a.key);\n', ''],
  ['the card\'s one press is gone on a phone (HR-13)', 'src/styles/summary.css', '  .haway-lead-acts .hh-tool.is-primary { flex: 1 1 auto; }', '  .haway-lead-acts .hh-tool.is-primary { flex: 1 1 auto; display: none; }'],
  ['the hub is as wide as its words (HR-14)', 'src/styles/hunt.css', 'grid-template-columns: min(79px, 50vw - 428px) 120px min(79px, 50vw - 428px);', 'grid-template-columns: auto 120px auto;'],
  ['the hub\'s words reach the slots in a fallback face (HR-14)', 'src/styles/hunt.css', '.hb-read, .hb-socket-k, .hb-xp { font-size-adjust: var(--f-ui-aspect); }', ''],
  ['a phone\'s bar runs to the screen\'s edge (HR-14)', 'src/styles/hunt.css', 'max-width: calc(100vw - 18px); border-width', 'max-width: calc(100vw - 8px); border-width'],
  ['a cut setup name is whole nowhere (HR-14)', 'src/shell/widgets/action-bar.js', '  if (set) tipName(nm, setName);', ''],
  ['the away card\'s OK scrolls off a phone (HR-12)', 'src/styles/summary.css', '  .haway-foot { position: sticky; z-index: 1; bottom: -10px;', '  .haway-foot { position: static; z-index: 1; bottom: -10px;'],
  ['the desktop\'s room reaches the phone (HR-8)', 'src/shell/hud-room.js', 'if (phone) { if (!room.has(e)) room.set(e, null); continue; }', ''],
  ['the launcher row stays at the top of the page, over the banner (HR-10)', 'src/styles/app.css', '.client-page.has-site-notice .app { position: relative; flex: 1;', '.client-page.has-site-notice .app { flex: 1;'],
  ['the Town Crier takes the field\'s room (HR-21)', 'src/styles/hunt.css', '.hs-win.is-sized .hc-field { flex-basis: 186px; padding: 0 2px; }', '.hs-win.is-sized .hc-field { flex-basis: 120px; } .hs-win.is-sized .hc-crier-open { min-width: 90px; }'],
  ['Chat in a hunt has no line of messages (HR-21)', 'src/shell/window-box.js', 'RESIZE_MIN = Object.freeze({ w: 280, h: 240 })', 'RESIZE_MIN = Object.freeze({ w: 280, h: 160 })'],
  ['Chat opened in a hunt slides out over the fight (HR-19, QA pass 16)', 'src/shell/shell.js', 'minH, !hunting);', 'minH, true);'],
];

async function main() {
  const at = process.argv.indexOf('--shots');
  const shots = at > 0 ? resolve(process.argv[at + 1] || 'hud-shots') : null;
  if (shots) await mkdir(shots, { recursive: true });
  if (!process.argv.includes('--mutate')) {
    const rule = (process.argv.find((a) => a.startsWith('--rule=')) || '').slice(7);   // one rule's blocks, while working on it
    const fails = await checks(null, shots, rule ? { rules: [rule] } : {});
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'hud-reachable: ' + fails.length + ' rule(s) RED' : 'hud-reachable: every panel and window in reach at ' + SIZES.length + ' desktop sizes, solo and in a party of 4; the away card follows the server and blocks nothing');
    process.exit(fails.length ? 1 : 0);
  }
  /* --shard=K/N (lane/ci-reds-1127: 27 mutants ran 27-33 min alone, in-page-46 36.5 min whole on 45948810667): every Nth mutant of the
     MUTANTS literal from the Kth (tests/_mutant-shard.mjs; tests/page-mutant-shards.mjs books each shard's job against its timeout), then a
     gated push proves only the shard's mutants its diff touches (tools/lib/mutant-scope.mjs), the nightly all of them. Malformed: exit 2. */
  const shard = mutantShard('tests/hud-reachable.mjs', MUTANTS);
  if (shard.harness) { console.error('  ' + shard.harness); process.exit(2); }
  if (shard.line) console.log(shard.line);
  const MINE = scopedMutants('tests/hud-reachable.mjs', shard.list, { tag: shard.tag });
  if (!MINE.length) process.exit(0);
  const clean = await cleanControl(() => checks(null, null), { samePlain: true });
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  const counts = { caught: 0, harness: 0, escaped: 0 };
  const only = process.argv.indexOf('--only') > 0 ? process.argv[process.argv.indexOf('--only') + 1] : null;
  for (const [name, file, from, to] of MINE) {
    if (only && !name.includes(only)) continue;
    const text = await readFile(join(ROOT, file), 'utf8');
    if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
    console.log(report(name, await judge(() => checks({ [file]: text.replace(from, to) }, null, { stopAtFirst: true, rules: rulesOf(name) })), counts));
  }
  console.log(exitOf(counts) ? 'hud-reachable --mutate' + shard.tag + ': ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)' : 'hud-reachable --mutate' + shard.tag + ': ' + MINE.length + '/' + MINE.length + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}

main().catch((e) => { console.error(e); process.exit(2); });
