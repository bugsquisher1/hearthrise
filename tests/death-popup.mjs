#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/death-popup.mjs — THE DEATH POPUP (Tyler 2026-10-19; tracker r15), IN A REAL CHROMIUM.
//
//   node tests/death-popup.mjs                the rules
//   node tests/death-popup.mjs --mutate       every planted defect must turn a NAMED rule RED (--only TEXT: just the mutants whose name
//                                             holds it); a throw, a plant that does not parse or a line with no DP id is HARNESS, never
//                                             a catch (tests/_mutant-verdict.mjs)
//   node tests/death-popup.mjs --at 922x423   one screen size alone (both by default)
//   node tests/death-popup.mjs --shots <dir>  also write the visual-gate screenshots (1440x900, 922x423)
//
// mutant-anchors: src/shell/death-popup.js src/shell/windows/death.js src/shell/alerts.js src/session/character-sections.js src/shell/widgets/hunt-topbar.js src/shell/shell.js src/styles/app.css src/world/world-boot.js src/hunt-view/summary-recorder.js src/styles/hunt.css src/app/boot.js src/app/world-pane.js src/shell/start-open.js
// mutant-writes-tree: no — page mutants are served overrides
//
// play.html with supabase-js and the REST paths stubbed (tests/_client-harness.mjs), on
// tests/fixtures/party-envelope.json's slot 0 (hunting in The Sewer). The death row is the
// shape hr_death_log_view projects (2026-11-07-death-popup-blessing.sql, whose §2 proves
// the server half: the session and the Blessing's saving on each row).
//   DP-0 PURE      the words are the row's: no `saved` key says nothing about a Blessing,
//                  saved null says none was active, a saving names its XP; an unpriced row
//                  (xp null) says nothing about the cost
//   DP-0c BLESSINGS THAT FIRED (audit 2026-11-18 A3)  three Blessings that saved 26,130 XP read as saved and used up, never "No Blessings",
//                  and the press back to Shop -> Services reads "Bless again" (DP-1 reads it on the card)
//   DP-0b A LEVEL TAKEN (Tyler 2026-11-09)  a row whose level_to is under its level_from says the hero dropped
//                  a Level, none otherwise; the why reads the Level died at; "Your 3 Blessings kept ..."
//   DP-1 ATTENDED  the hunt section ends `died` in a new envelope: the death popup opens,
//                  centred, and every line is the death row's (where, the killer, the XP
//                  dying cost, what the Blessing kept, back in town); no side alert line for
//                  it and no hunt summary over it; a reload before OK shows it again with the
//                  same cost; OK closes it and stores the dismissal in the residue; a re-read
//                  does not reopen it, nor a reload
//   DP-2 AWAY      the hero died while the browser was closed: the first load opens the
//                  popup with the server's cost; Hunt summary closes it, opens the hunt
//                  summary and stores the dismissal
//   DP-3 OLDER ROW a death row the server says nothing of a Blessing on (no `saved`: past its ledger's 30 days) still
//                  opens the popup with its cost and says nothing about a Blessing
//   DP-4 RELOAD IN TOWN  an ordinary end opens its summary; closed, the hunt bar leaves town. A reload
//                  brings neither back and the Town / Home strip stands (the panel 2026-11-01, twice:
//                  "Last Hunt: Wickstead | Summary" in its place until Summary was pressed)
//   DP-5 BAR IN TOWN  a hunt bar left standing in town (a death's summary opens by no one) keeps the Town / Home
//                  row, clear of the bar; a running hunt hides the row (Andy 2026-11-01: no way out of the house)
//   DP-6 HERO SWITCH  a CLOSED summary, then a switch of the viewed hero: on the way back the "Last hunt" bar stays out of
//                  town and the summary stays shut (a switch remounts the shell). A summary still UP at the switch is not
//                  closed by it (QA pass 9): on the way back the bar stands as the way back to it, and the summary does not
//                  pop open again by itself
//   DP-14 A SWITCH KEEPS THE WINDOWS  (2026-12-18) the windows open on one hero, and the tab each stands on, are open on the hero switched to;
//                  the Inventory there is that hero's (its worn weapon) and stands where it stood (owner 2026-12-22)
//                  (a phone: its one sheet); a summary already seen, left unclosed and the page loaded again since, does not open with them
//   DP-8 OK STAYS ON SCREEN  at 667x375 with the longest why line the card scrolls, its answers do not (risk ruling, 2026-11-04 UTC).
//   DP-9 THE PLATE BEHIND A WINDOW  with the popup up (a phone's sheet rule hides a RUNNING hunt's name), the bar
//                  still reads "Last Hunt: ..." beside Summary, never an empty box (v0.2.131 visual gate, 922x423)
//   DP-10 A NEWER FIGHT  the Defeated card up (undismissed, as after a reload), the server's hunt section names a newer running session: the
//                  card yields (QA pass 15 B: it sat over the next boss fight)
//   DP-7 AN END ALREADY SEEN IS OVER  (party panel 2026-11-03) "Pip left the hunt, so Kell came home too", of a hero it ended off screen, stands
//                  once that hero is shown with its summary (none beside the summary of the hero on screen: QA pass 13), and goes when the summary is closed, with no new answer from the server, and with or without a stored card to mark closed
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-24, step "Death popup (play.html)"):
//  THE DEATH POPUP (tracker r15, Tyler 2026-10-19): a death opens a centred
//  popup whose every line is the server's death row (where, the killer, the
//  XP dying cost, what a Blessing kept, back in town), viewed, after a reload
//  and on return from away; OK / Hunt summary store the dismissal so it never
//  shows twice. --mutate plants nine defects.
// ════════════════════════════════════════════════════════════════════════
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, UID, serve, SDK_STUB } from './_client-harness.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { withServerLevel, levelBlock } from './_server-level.mjs';
import { scopedMutants } from '../tools/lib/mutant-scope.mjs';
import { harnessFail, judge, judgePlanted, report, exitOf, cleanControl, stopAtFirstRed, FIRST_RED } from './_mutant-verdict.mjs';
import { bootAnswer } from './_boot-answer.mjs';

const FIXTURE = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/party-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const { MONSTERS } = await imp('src/data/monsters.js');
const { HUNT_INDEX } = await imp('src/data/hunts.js');
const { SKILLS_DEF } = await imp('src/data/skills.js');

const SESSION = FIXTURE.characters[0].hunt.session_id;
const SEEN = 'died:' + SESSION;
/* One death row as hr_death_log_view projects it. */
/* It took a Level (2027-03-25-death-share.sql): died two over the ground's floor, now one over; two Blessings used up. */
const FLOOR = HUNT_INDEX.millrace_sewer.band[0];
const ROW = { id: 777, at: '2026-10-17T12:29:58Z', hunt: 'millrace_sewer', session: SESSION, monster: 'rat_king', xp: 1240,
  xp_lost: { melee: 40, level: 1200 }, saved: { level: 300 }, blessings: 2, level_from: FLOOR + 2, level_to: FLOOR + 1 };
const WANT = {
  title: 'Tyler was killed by ' + MONSTERS.rat_king.name + ' in ' + HUNT_INDEX.millrace_sewer.name,
  lost: '1,200 Level XP and 40 ' + SKILLS_DEF.melee.name + ' XP lost',
  level: 'You dropped from Level ' + (FLOOR + 2) + ' to Level ' + (FLOOR + 1) + '.',
  saved: '2 Blessings saved 300 Level XP and are now used up.',
  town: 'Back in town',
};
/* The why reads the Level died at (the row's level_from, in range), not the hero's Level now (the fixture's is 1). */
const WHY_IN_RANGE = 'Wear better armor, eat sooner, or lower the Depth Limit in Hunts.';

/* ── DP-0: the words, in node ── */
async function pure(base) {
  const fails = [];
  /* DP-9b (QA pass 2, 922x423): a sheet over a RUNNING hunt left only the timer. No rule behind a window hides the ground or its depth mark. */
  const huntCss = await readFile(join(base, 'src/styles/hunt.css'), 'utf8');
  if (/\.hs-win[^{]*\.ht-(ground|mark|name)\s*\{[^}]*display:\s*none/.test(huntCss)) fails.push('DP-9 behind a window the hunt bar hides its ground or depth');
  const { deathWords, deathPopupOf } = await import(pathToFileURL(join(base, 'src/shell/death-popup.js')).href);
  const { deathLogOf } = await import(pathToFileURL(join(base, 'src/session/character-sections.js')).href);
  const csOf = (rows) => ({ read: (k) => (k === 'name' ? 'Tyler' : k === 'death_log' ? rows : null), record: { residue: {} } });
  const words = (r) => { const cs = csOf([r]); return deathWords(cs, { session: SESSION, row: deathLogOf(cs)[0] }); };
  /* DP-0r A RUN GROUND'S END IS NO DEATH (QA pass 8: "Spat out Floor 13" beside "Death cost 0 Level XP · No Blessing active"): the Tower's and
     the Catacombs' rows leave the death log every surface reads (summary, away card, Needs you, Deaths tab), a real death's row stays */
  for (const run of ['the_burning_tower', 'unmarked_flooded_wing']) {
    const kept = deathLogOf(csOf([Object.assign({}, ROW, { hunt: run, xp: 0, xp_lost: {} }), ROW]));
    if (kept.length !== 1 || kept[0].hunt !== ROW.hunt) fail(fails, 'DP-0r a ' + run + ' end stays in the death log: ' + JSON.stringify(kept.map((r) => r.hunt)));
  }
  /* ...so the popup opens on this hunt's own row alone: a Tower fall never brings back the last real death, and a row that names no session is
     nobody's (the server names every row's, hr_death_log_view) */
  for (const [what, last] of [['the last real death', Object.assign({}, ROW, { session: '0a0a0a0a-0000-4000-8000-00000000dead' })], ['a row with no session', Object.assign({}, ROW, { session: null })]]) {
    const rows = [Object.assign({}, ROW, { id: 778, hunt: 'the_burning_tower', xp: 0, xp_lost: {} }), last];
    const hunt = { session_id: SESSION, hunt_id: 'the_burning_tower', ended: true, session: { end_reason: 'died' } };
    const popup = deathPopupOf({ read: (k) => (k === 'name' ? 'Tyler' : k === 'death_log' ? rows : k === 'hunt' ? hunt : null), record: { residue: {} } });
    if (popup) fail(fails, 'DP-0r a Tower fall opens the death popup on ' + what + ': ' + JSON.stringify(popup.row.hunt));
  }
  const own = deathPopupOf({ read: (k) => (k === 'death_log' ? [ROW] : k === 'hunt' ? { session_id: SESSION, hunt_id: ROW.hunt, ended: true, session: { end_reason: 'died' } } : null), record: { residue: {} } });
  if (!own || own.row.id !== ROW.id) fail(fails, 'DP-0r CONTROL: the hunt\'s own death row opens no popup');
  const w = words(ROW);
  for (const k of Object.keys(WANT)) if (w[k] !== WANT[k]) fail(fails, 'DP-0 ' + k + ' reads ' + JSON.stringify(w[k]) + ', want ' + JSON.stringify(WANT[k]));
  const old = Object.assign({}, ROW); delete old.saved;
  if (words(old).saved !== '') fail(fails, 'DP-0 a row with no `saved` key (an older server) still says something about a Blessing: ' + JSON.stringify(words(old).saved));
  if (!/^No Blessing was active/.test(words(Object.assign({}, ROW, { saved: null })).saved)) fail(fails, 'DP-0 saved null does not say no Blessing was active');
  /* DP-0c BLESSINGS THAT FIRED READ AS FIRED (full-game audit 2026-11-18 A3: the Rat King took 8,710 Level XP after all three Blessings saved
     26,130, and the card read "No Blessings"; no press offered them again). The row's saving and count say what they saved and that they are
     used up, and the press back to Shop → Services reads "Bless Again"; a death with none held offers "Blessings". */
  const king = words(Object.assign({}, ROW, { xp: 8710, xp_lost: { level: 8710 }, saved: { level: 26130 }, blessings: 3 }));
  if (king.saved !== '3 Blessings saved 26,130 Level XP and are now used up.' || /no Blessing/i.test(king.saved)) fail(fails, 'DP-0c three Blessings that fired read ' + JSON.stringify(king.saved));
  if (king.bless !== 'Bless Again') fail(fails, 'DP-0c the press after Blessings were used up reads ' + JSON.stringify(king.bless) + ', want "Bless Again"');
  if (words(Object.assign({}, ROW, { saved: null, blessings: null })).bless !== 'Blessings') fail(fails, 'DP-0c a death with none held offers ' + JSON.stringify(words(Object.assign({}, ROW, { saved: null })).bless));
  const unpriced = words(Object.assign({}, ROW, { xp: null, xp_lost: null }));
  if (unpriced.lost !== '') fail(fails, 'DP-0 an unpriced death states a cost: ' + JSON.stringify(unpriced.lost));
  /* THE WHY (Tyler 2026-11-04 UTC: a death teaches): how far under the ground, what that did to every blow, what would have helped. The server's Level and row; an older hunt's row says nothing. */
  const { charXpForLevel } = await import(pathToFileURL(join(base, 'src/core/xp.js')).href);
  /* A row from before the server named the Level pair: the why reads the hero's own Level. */
  const BARE = Object.assign({}, ROW); delete BARE.level_from; delete BARE.level_to;
  const whyAt = (level, session) => { const hunt = { session_id: session, hunt_id: ROW.hunt, ended: true, session: { end_reason: 'died' } };
    const cs = { read: (k) => (k === 'name' ? 'Tyler' : k === 'death_log' ? [BARE] : k === 'state' ? { level_xp: charXpForLevel(level) } : k === 'level' ? levelBlock(charXpForLevel(level)) : k === 'hunt' ? hunt : null), record: { residue: {} } };
    return deathWords(cs, { session: SESSION, row: deathLogOf(cs)[0] }).why; };
  const under = whyAt(2, SESSION), floor = HUNT_INDEX[ROW.hunt].band[0];
  if (under !== 'You were ' + (floor - 2) + ' Levels too low for this ground.') fail(fails, 'DP-0 a death under the floor reads ' + JSON.stringify(under));
  /* DP-11 THE WAY ON under the party's own way back (tests/fallen-hero.mjs): "Change ground" under its Level, else none */
  const { deathWayWords } = await import(pathToFileURL(join(base, 'src/shell/death-popup.js')).href);
  const wayAt = (level, hunts, where = ROW.hunt) => { const member = (seat, hunting) => ({ seat, slot: seat, name: 'H' + seat, hunting, own: true });
    const party = hunts === null ? null : { id: '11111111-0000-4000-8000-00000000000b', self_seat: 0, leader_seat: 0, max: 4, hunt: where, members: [member(0, false), member(1, hunts)] };
    const cs = { read: (k) => ({ name: 'Tyler', death_log: [BARE], state: { level_xp: charXpForLevel(level) }, level: levelBlock(charXpForLevel(level)), party,
      hunt: { session_id: SESSION, hunt_id: ROW.hunt, ended: true, session: { end_reason: 'died' } } })[k] ?? null, record: { residue: {} } };
    return deathWayWords(cs, { session: SESSION, row: deathLogOf(cs)[0] }); };
  const ways = [wayAt(2, null), wayAt(floor, null), wayAt(floor, true), wayAt(2, true), wayAt(2, false), wayAt(floor, true, 'mill_cellar')].join('|');
  if (ways !== 'Change ground|||Change ground|Change ground|') fail(fails, 'DP-11 the ways on read ' + ways);
  if (whyAt(floor, SESSION) !== WHY_IN_RANGE) fail(fails, 'DP-0 a death in range reads ' + JSON.stringify(whyAt(floor, SESSION)));
  if (whyAt(2, 'an-older-hunt') !== '') fail(fails, 'DP-0 an older hunt\'s death guesses at its Level: ' + JSON.stringify(whyAt(2, 'an-older-hunt')));
  /* A BOSS ROOM IS ONE PULL (March play-through 2026-11-14: Krell's Hall said "a smaller pull would help"): a death in range in a hall or a called room never says it. */
  /* A ROOM'S GAP IS TO ITS BOSS (QA audit 2026-11-18 N4): a Level 5 hero the Level 25 Rat King killed read "3 Levels under this ground",
     the room's band floor of 8. It says the boss's own Level gap, and at or over his Level it is the room's tip, as above. */
  const { MONSTERS } = await import(pathToFileURL(join(base, 'src/data/monsters.js')).href);
  const { roomOfHunt } = await import(pathToFileURL(join(base, 'src/data/boss-halls.js')).href);
  const roomCs = (room, lvl) => { const rr = Object.assign({}, BARE, { hunt: room });
    return { read: (k) => (k === 'name' ? 'Tyler' : k === 'death_log' ? [rr] : k === 'state' ? { level_xp: charXpForLevel(lvl) } : k === 'level' ? levelBlock(charXpForLevel(lvl)) : k === 'hunt' ? { session_id: SESSION, hunt_id: room, ended: true, session: { end_reason: 'died' } } : null), record: { residue: {} } }; };
  const kingWhy = (() => { const cs = roomCs('millrace_sewer_called', 5); return deathWords(cs, { session: SESSION, row: deathLogOf(cs)[0] }).why; })();
  /* his Level is the data's (1450 called him at Level 16, Tyler 2026-12-20), so the gap reads from his row, never a frozen number */
  const kingLvl = MONSTERS[roomOfHunt('millrace_sewer_called').monster].level;
  if (kingWhy !== 'You were ' + (kingLvl - 5) + ' Levels below the Rat King.') fail(fails, 'DP-0 a Level 5 hero the Rat King (Level ' + kingLvl + ') killed reads ' + JSON.stringify(kingWhy) + ', want the gap to him');
  for (const room of ['krells_hold_hall', 'millrace_sewer_called']) {
    const lvl = Math.max(HUNT_INDEX[room].band[0], MONSTERS[roomOfHunt(room).monster].level);
    const cs = roomCs(room, lvl);
    const why = deathWords(cs, { session: SESSION, row: deathLogOf(cs)[0] }).why;
    if (why !== 'Wear better armor, eat sooner, or bring a healer.') fail(fails, 'DP-0 a death in ' + room + ' reads ' + JSON.stringify(why));
    /* ...and a party that HAD a Healer is never told to bring one (the v0.2.132 re-play, a four with a Healer at Krell) */
    const party = { members: [{ seat: 0, weapon: 'sword', name: 'Tankard' }, { seat: 1, weapon: 'staff', role_pick: 'healer', name: 'Mender' }] };
    const healed = { read: (k) => (k === 'party' ? party : cs.read(k)), record: { residue: {} } };
    const why2 = deathWords(healed, { session: SESSION, row: deathLogOf(healed)[0] }).why;
    if (why2 !== 'Wear better armor, bring better food, or heal sooner.') fail(fails, 'DP-0 a death in ' + room + ' with a Healer in the party reads ' + JSON.stringify(why2));
  }
  /* DP-0b A DEATH CAN TAKE A LEVEL (Tyler 2026-11-09; 2027-03-25-death-share.sql): the row's level_from / level_to say so, the
     why reads the Level the hero died at, and the Blessings line counts the tiers the death used. */
  const took = Object.assign({}, ROW, { level_from: floor, level_to: floor - 1, blessings: 3 });
  if (words(took).level !== 'You dropped from Level ' + floor + ' to Level ' + (floor - 1) + '.') fail(fails, 'DP-0b a death that took a Level reads ' + JSON.stringify(words(took).level));
  if (words(Object.assign({}, took, { level_to: floor })).level !== '') fail(fails, 'DP-0b a death that took no Level still names one');
  if (words(BARE).level !== '') fail(fails, 'DP-0b an older row (no Level pair) names a Level: ' + JSON.stringify(words(BARE).level));
  if (words(took).saved !== '3 Blessings saved 300 Level XP and are now used up.') fail(fails, 'DP-0b three Blessings read ' + JSON.stringify(words(took).saved));
  if (words(Object.assign({}, took, { saved: {} })).saved !== '3 Blessings were used up.') fail(fails, 'DP-0b three Blessings that kept nothing read ' + JSON.stringify(words(Object.assign({}, took, { saved: {} })).saved));
  if (words(Object.assign({}, ROW, { saved: null })).saved !== 'No Blessing was active.') fail(fails, 'DP-0b no Blessing reads ' + JSON.stringify(words(Object.assign({}, ROW, { saved: null })).saved));
  const tookCs = { read: (k) => (k === 'name' ? 'Tyler' : k === 'death_log' ? [took] : k === 'state' ? { level_xp: charXpForLevel(2) } : k === 'level' ? levelBlock(charXpForLevel(2)) : k === 'hunt' ? { session_id: SESSION, hunt_id: ROW.hunt, ended: true, session: { end_reason: 'died' } } : null), record: { residue: {} } };
  const tookWhy = deathWords(tookCs, { session: SESSION, row: deathLogOf(tookCs)[0] }).why;
  if (tookWhy !== WHY_IN_RANGE) fail(fails, 'DP-0b a hero who died in range and lost Levels is told it stood under the ground: ' + JSON.stringify(tookWhy));
  return fails;
}
function fail(list, msg) { list.push(msg); }

function dead(env, row) {
  env.hunt.ended = true;
  env.hunt.session = Object.assign({}, env.hunt.session, { end_reason: 'died', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' });
  env.death_log = [clone(row || ROW)];
  /* the death used them up: the server's Blessings section holds none (2026-10-25-blessings.sql hr_blessings_view) */
  env.blessings = { permille: 0, free_until: 30, tiers: [1, 2, 3].map((tier) => ({ tier, permille: 250 * tier, price: 0, held: false })) };
  env.state = Object.assign({}, env.state, { level_xp: 0 });
}
function scripted(died, row) {
  const s = { env: clone(FIXTURE.characters), version: 1, calls: [], residue: { 0: {}, 1: {} } };
  if (died) dead(s.env[0], row);
  /* The server states the Level itself (hr_state_of's `level` block): the stub states it for the XP a case set (./_server-level.mjs). */
  s.next = (slot) => withServerLevel(Object.assign(clone(s.env[slot]), { version: ++s.version, client_state: clone(s.residue[slot] || {}) }));
  return s;
}

async function stub(page, s) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const body = JSON.parse(r.request().postData() || '{}');
    s.calls.push({ name, body });
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(JSON.parse(r.request().postData() || '{}'), (slot) => ((body) => s.env[body.p_slot] ? s.next(body.p_slot) : { ok: false, error: 'no_character' })({ p_slot: slot })));
    if (name === 'hr_load') return json(s.env[body.p_slot] ? s.next(body.p_slot) : { ok: false, error: 'no_character' });
    if (name === 'hr-accrue') return json(Object.assign({ accrued: true }, s.next(body.slot)));
    if (name === 'hr_put_client_states') { for (const [slot, p] of Object.entries(body.p_puts || {})) Object.assign(s.residue[slot], p); return json({ ok: true }); }
    return json({ ok: true });
  });
}

const wait = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
async function open(page, base) {
  await page.goto(base + '/play.html', { waitUntil: 'load' });
  await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
  await page.fill('input[name=email]', 'qa@example.test');
  await page.fill('input[name=password]', 'not-a-real-password');
  await page.click('.auth-submit');
  return play(page);
}
async function play(page) {
  /* 20 s, not 8: a loaded GitHub runner once took longer than 8 s to show hero select after a reload (run 51109657888, both sizes), and
     the click then threw on a screen that was still booting. A screen that never comes is named, never clicked blind. */
  if (!(await wait(page, () => document.querySelector('.hs-launchers') || document.querySelector('[data-app="play"][data-slot="0"]'), null, 20000)))
    throw new Error('neither the town nor hero select showed within 20 s; the page shows: ' + JSON.stringify((await page.evaluate(() => document.body.innerText)).slice(0, 160)));
  if (!(await page.$('.hs-launchers'))) await page.click('[data-app="play"][data-slot="0"]');
  return wait(page, () => document.querySelector('#panel-world[data-slot="0"]') && document.querySelector('.hs-launchers'));
}
/* A new full envelope, the way the live game gets one: a pushed frame carrying the whole character at the next
   version (2026-12-25-frame-push-revive.sql), applied like a load. */
async function pushEnvelope(page, s, slot) {
  const e = s.next(slot);
  await page.evaluate(([t, env]) => window.__hub.send(t, { t: 'state', frame: env.version, env }), ['hr:' + UID + ':' + slot, e]);
  await page.waitForTimeout(300);
}
const POP = '[data-hs-win="death"]:not(.is-leaving)';
const popOpen = (page) => page.evaluate((q) => !!document.querySelector(q + ' .hdeath-card'), POP);
const popWaits = (page) => wait(page, (q) => !!document.querySelector(q + ' .hdeath-card'), POP, 4000);
const popRead = (page) => page.evaluate((q) => {
  const w = document.querySelector(q);
  const t = (sel) => { const n = w.querySelector(sel); return n && getComputedStyle(n).display !== 'none' ? n.textContent : ''; };
  const r = w.getBoundingClientRect();
  return { modal: w.classList.contains('is-modal'), cx: r.left + r.width / 2, cy: r.top + r.height / 2, vw: innerWidth, vh: innerHeight,
    inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
    title: t('.hdeath-title'), why: t('.hdeath-why'), lost: t('.hdeath-lost'), level: t('.hdeath-level'), saved: t('.hdeath-saved'), town: t('.hdeath-town'), bless: t('[data-hs-act="death-bless"]'),
    summary: !!document.querySelector('[data-hs-win="hunt-summary"]:not(.is-leaving)'),
    minPx: Math.min(...Array.from(w.querySelectorAll('.hdeath-card *')).filter((n) => n.childNodes.length && n.textContent.trim() && getComputedStyle(n).display !== 'none').map((n) => parseFloat(getComputedStyle(n).fontSize))) };
}, POP);
const seenOf = (s) => ((s.residue[0].alerts || {}).seen || []);
const words = (r, fails, tag, rule) => { for (const k of Object.keys(WANT)) if (r[k] !== WANT[k]) fails.push(rule + ' [' + tag + '] ' + k + ' reads ' + JSON.stringify(r[k]) + ', want ' + JSON.stringify(WANT[k])); };

/* A mutant needs one red rule, and a push proves only the mutants its diff touches: 19 full runs were 17.6 min of v0.2.86 (41787071357). */
async function pageRules(overrides, shots, { stopAtFirst = false } = {}) {
  const fails = [];
  if (stopAtFirst) stopAtFirstRed(fails);   // tests/_mutant-verdict.mjs
  const { server, port } = await serve(overrides);
  const base = 'http://127.0.0.1:' + port;
  const browser = await leaseBrowser(chromium);
  try {
    /* --at 922x423: that size alone, so the two can run side by side */
    const size = process.argv.includes('--at') ? process.argv[process.argv.indexOf('--at') + 1] : null;
    for (const vp of [{ width: 1440, height: 900 }, { width: 922, height: 423 }].filter((v) => !size || size === v.width + 'x' + v.height)) {
      const tag = vp.width + 'x' + vp.height;
      const errors = [];
      const fresh = async (s) => {
        const ctx = await browser.newContext({ viewport: vp });
        const page = await ctx.newPage();
        page.setDefaultTimeout(6000);
        page.setDefaultNavigationTimeout(30000);   // a page load is the machine's, not a rule (window-camera's note: a cold module graph took 12 s on a slow disk)
        page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
        page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
        await stub(page, s);
        return { ctx, page, s, ok: await open(page, base) };
      };
      try {
        /* DP-1 ATTENDED */
        const s = scripted(false);
        const a = await fresh(s);
        if (!a.ok) { fails.push('DP-1 [' + tag + '] the character did not open: ' + errors.slice(0, 2).join(' | ')); await a.ctx.close(); continue; }
        await a.page.waitForTimeout(500);
        if (await popOpen(a.page)) fails.push('DP-1 [' + tag + '] a death popup opened with no death');
        dead(s.env[0]);
        await pushEnvelope(a.page, s, 0);
        if (!(await popWaits(a.page))) fails.push('DP-1 [' + tag + '] the death did not open the popup');
        else {
          await a.page.waitForTimeout(400);
          const r = await popRead(a.page);
          if (!r.modal || Math.abs(r.cx - r.vw / 2) > 40 || !r.inside) fails.push('DP-1 [' + tag + '] the popup is not a centred modal on screen: ' + JSON.stringify({ modal: r.modal, cx: r.cx, vw: r.vw, inside: r.inside }));
          words(r, fails, tag, 'DP-1');
          /* DP-1 A3 (audit 2026-11-18): the row's two Blessings were used up, so the press back to Shop → Services reads "Bless again" */
          if (r.bless !== 'Bless Again') fails.push('DP-1 [' + tag + '] after Blessings were used up the press reads ' + JSON.stringify(r.bless) + ', want "Bless Again"');
          if (!(r.minPx >= 12)) fails.push('DP-1 [' + tag + '] popup text at ' + r.minPx + ' px (under 12)');
          if (r.why !== WHY_IN_RANGE) fails.push('DP-1 [' + tag + '] the card never says what would have helped at the Level died at: ' + JSON.stringify(r.why));
          if (r.summary) fails.push('DP-1 [' + tag + '] the hunt summary opened over the death popup');
          const side = await a.page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-widget="alerts"] li')).map((li) => li.textContent).filter((t) => /died|killed/.test(t)));
          if (side.length) fails.push('DP-1 [' + tag + '] the death also raised a side line: ' + side.join(' | '));
          if (shots) await a.page.screenshot({ path: join(shots, 'death-popup-' + tag + '.png') });
          /* DP-9 THE PLATE BEHIND A WINDOW (v0.2.131 gate, 922x423: an empty box with only Summary in it): over, the bar keeps its name. */
          const plate = await a.page.evaluate(() => { const g = document.querySelector('.ht-bar .ht-ground'), r = g && g.getClientRects().length ? g.getBoundingClientRect() : null;
            return { words: g ? g.textContent : null, w: r ? Math.round(r.width) : 0 }; });
          if (!/^Last Hunt: \S/.test(plate.words || '') || plate.w < 40) fails.push('DP-9 [' + tag + '] behind the popup the hunt bar names nothing: ' + JSON.stringify(plate));
          /* DP-8 OK STAYS ON SCREEN: the smallest phone the game plays on, the longest why line (the card scrolls; its answers do not). */
          if (vp.height < 500) {
            await a.page.setViewportSize({ width: 667, height: 375 });
            await a.page.waitForTimeout(200);
            /* the longest why line the words can say, twice over: a card well past a 375 px sheet whatever the other lines read. Put and
               measured in ONE task: the card's own repaint re-wrote the words within the old 200 ms wait (rehearsal 44869461943: the why
               line read its 48 real characters, the card overflowed by 4 px, and the mutant that drops the sticky answers escaped). */
            const hit = await a.page.evaluate((q) => {
              const put = (sel, t) => { const n = document.querySelector(q + ' ' + sel); n.textContent = t; n.classList.add('is-on'); };
              const why = 'You were 31 Levels under this ground, and its monsters are stronger than you. Better armor, food eaten sooner, a healer or a few more Levels would help.';
              document.querySelector(q + ' .hdeath-more').open = true;
              put('.hdeath-why', why + ' ' + why); put('.hdeath-saved', "No Blessing was active. Blessings, in the Shop's Services tab, lower what dying costs, and they're free until Level 30.");
              const body = document.querySelector(q + ' .hs-win-body'); body.scrollTop = 0;
              const b = document.querySelector(q + ' [data-hs-act="death-ok"]').getBoundingClientRect(); const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
              return { bottom: b.bottom, edge: body.getBoundingClientRect().bottom, over: body.scrollHeight - body.clientHeight, ok: !!e && !!e.closest('[data-hs-act="death-ok"]') };
            }, POP);
            /* the card must really be longer than the sheet, or OK is on screen whatever the answers' rule says: a card that does not scroll
               is a fixture line (HARNESS), never a pass */
            if (hit.over < 40) fails.push('DP-8 fixture: the long card overflows its sheet by ' + hit.over + ' px at 667x375, too little to test OK');
            else if (!hit.ok || hit.bottom > hit.edge + 0.5) fails.push('DP-8 [667x375] OK runs past the card on a long card: ' + JSON.stringify(hit));
            await a.page.setViewportSize(vp);
          }
          /* A reload before OK: the popup comes back, with the same server cost. */
          await a.page.reload({ waitUntil: 'load' });
          if (!(await play(a.page)) || !(await popWaits(a.page))) fails.push('DP-1 [' + tag + '] a reload before OK lost the death popup');
          else {
            await a.page.waitForTimeout(300);
            words(await popRead(a.page), fails, tag, 'DP-1 (reload)');
            await a.page.click(POP + ' [data-hs-act="death-ok"]');
            if (!(await wait(a.page, () => !document.querySelector('[data-hs-win="death"]'), null, 3000))) fails.push('DP-1 [' + tag + '] OK did not close the popup');
            await a.page.waitForTimeout(600);   // the residue put (sent at once on a dismissal)
            if (!seenOf(s).includes(SEEN)) fails.push('DP-1 [' + tag + '] the dismissal was not stored: ' + JSON.stringify(seenOf(s)));
            await pushEnvelope(a.page, s, 0);
            await a.page.waitForTimeout(400);
            if (await popOpen(a.page)) fails.push('DP-1 [' + tag + '] a re-read reopened a dismissed death');
            await a.page.reload({ waitUntil: 'load' });
            await play(a.page);
            await a.page.waitForTimeout(1200);
            if (await popOpen(a.page)) fails.push('DP-1 [' + tag + '] a reload showed a dismissed death again');
          }
        }
        await a.ctx.close();
        /* DP-2 AWAY */
        const s2 = scripted(true);
        const c = await fresh(s2);
        if (!c.ok) fails.push('DP-2 [' + tag + '] the character did not open');
        else if (!(await popWaits(c.page))) fails.push('DP-2 [' + tag + '] a death while away opened no popup on load');
        else {
          await c.page.waitForTimeout(300);
          words(await popRead(c.page), fails, tag, 'DP-2');
          await c.page.click(POP + ' .hdeath-more > summary');
          await c.page.click(POP + ' [data-hs-act="death-summary"]');
          if (!(await wait(c.page, () => !document.querySelector('[data-hs-win="death"]') && document.querySelector('[data-hs-win="hunt-summary"]'), null, 3000))) {
            fails.push('DP-2 [' + tag + '] Hunt Summary did not close the popup and open the hunt summary');
          }
          await c.page.waitForTimeout(800);
          if (!seenOf(s2).includes(SEEN)) fails.push('DP-2 [' + tag + '] Hunt Summary did not store the dismissal');
        }
        await c.ctx.close();
        /* DP-10 AN END CARD NEVER COVERS A NEWER FIGHT (QA pass 15 B: an undismissed Defeated card came back on every reload and sat over the next
           boss fight): with the card up, the server's hunt section names a newer running session and the card yields */
        const s10 = scripted(true);
        const g10 = await fresh(s10);
        if (!g10.ok || !(await popWaits(g10.page))) fails.push('DP-10 [' + tag + '] CONTROL: a death while away opened no popup on load');
        else {
          s10.env[0].hunt = Object.assign(clone(FIXTURE.characters[0].hunt), { session_id: '5d1c0f2e-0000-4000-8000-0000000000aa', ended: false });
          await pushEnvelope(g10.page, s10, 0);
          if (!(await wait(g10.page, (q) => !document.querySelector(q), POP, 3000))) fails.push('DP-10 [' + tag + '] a new hunt started and the Defeated card still covers it');
        }
        await g10.ctx.close();
        /* DP-3 AN OLDER ROW: a death row with no `saved` key (past the ledger's 30 days, hr_death_log_view) says
           nothing about a Blessing; every other line is still the row's. */
        const older = clone(ROW); delete older.saved; delete older.blessings; delete older.level_from; delete older.level_to;
        const d = await fresh(scripted(true, older));
        if (!d.ok || !(await popWaits(d.page))) fails.push('DP-3 [' + tag + '] an older death row opened no popup');
        else {
          await d.page.waitForTimeout(300);
          const r = await popRead(d.page);
          if (r.saved !== '') fails.push('DP-3 [' + tag + '] a row with no Blessing key reads ' + JSON.stringify(r.saved));
          if (r.lost !== WANT.lost || r.title !== WANT.title) fails.push('DP-3 [' + tag + '] an older row reads ' + JSON.stringify([r.title, r.lost]));
          /* DP-11 the way on is the one gold press. This party still hunts the ground (the fixture's Mira): it walks the hero back in and closes
             the card; with no party, a ground over his Level offers Change ground, which opens Hunts */
          const gold = (page) => page.evaluate((q) => Array.from(document.querySelectorAll(q + ' .hh-tool.is-primary')).filter((b) => !b.hidden).map((b) => b.textContent).join(), POP);
          const way = await gold(d.page), press = () => d.page.click(POP + ' [data-hs-act="death-way"]');
          await press();
          await d.page.waitForTimeout(300);
          if (/Enter anyway/i.test(await gold(d.page).catch(() => ''))) await press();   // what Enter asks first, it asks too
          const went = await wait(d.page, (q) => !document.querySelector(q), POP, 4000);
          if (way !== 'Rejoin Party' || !went || !d.s.calls.some((x) => x.name === 'hr_hunt_enter' && x.body.p_slot === 0 && x.body.p_hunt === ROW.hunt)) fails.push('DP-11 [' + tag + '] the gold press reads ' + JSON.stringify(way) + ', closed: ' + went + ', asked: ' + d.s.calls.slice(-5).map((x) => x.name));
          const s11 = scripted(true, older);
          s11.env[0].party = null;
          const f = await fresh(s11);
          if (!f.ok || !(await popWaits(f.page))) fails.push('DP-11 [' + tag + '] CONTROL: no popup for a hero with no party');
          else {
            const on = await gold(f.page);
            await f.page.click(POP + ' [data-hs-act="death-way"]');
            if (on !== 'Change ground' || !(await wait(f.page, (q) => !document.querySelector(q) && !!document.querySelector('[data-hs-win="hunts"]:not(.is-leaving)'), POP, 4000))) fails.push('DP-11 [' + tag + '] with no party the gold press reads ' + JSON.stringify(on));
          }
          await f.ctx.close();
        }
        await d.ctx.close();
        /* DP-4 A RELOAD IN TOWN LEAVES THE TOWN CLEAR */
        const s4 = scripted(false);
        s4.env[0].state = Object.assign({}, s4.env[0].state, { active_kind: 'idle', active_id: null });
        s4.env[0].hunt.ended = true;
        s4.env[0].hunt.session = Object.assign({}, s4.env[0].hunt.session, { end_reason: 'stamina', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' });
        const e = await fresh(s4);
        const SUM = '[data-hs-win="hunt-summary"]:not(.is-leaving)';
        const townView = (page) => page.evaluate((q) => {
          const seen = (n) => !!n && n.getClientRects().length > 0;
          return { bar: seen(document.querySelector('.ht-bar')), summary: !!document.querySelector(q), home: seen(document.querySelector('[data-world-choice="home"]')) };
        }, SUM);
        if (!e.ok || !(await wait(e.page, (q) => !!document.querySelector(q), SUM, 4000))) fails.push('DP-4 [' + tag + '] an ended hunt opened no summary on its first load');
        else {
          await e.page.click('[data-hs-close="hunt-summary"]');
          await wait(e.page, (q) => !document.querySelector(q), SUM, 3000);
          await e.page.waitForTimeout(800);   // the close's residue put, sent at once: under the 1.5 s debounce on purpose (v0.2.79)
          const closed = await townView(e.page);
          if (closed.bar || !closed.home) fails.push('DP-4 [' + tag + '] closing the summary left ' + JSON.stringify(closed));
          await e.page.reload({ waitUntil: 'load' });
          await play(e.page);
          await e.page.waitForTimeout(1200);
          const back = await townView(e.page);
          if (back.bar || back.summary || !back.home) fails.push('DP-4 [' + tag + '] a reload in town reads ' + JSON.stringify(back));
        }
        await e.ctx.close();
        /* DP-5 A HUNT BAR LEFT STANDING IN TOWN KEEPS THE TOWN / HOME ROW (Andy 2026-11-01: "the button's not there to go back").
           A death's summary never opens by itself, so its bar stands in town ("Last Hunt: ... Summary") until Summary is pressed and
           closed; the row of Town / Home buttons shares its way out with the house and must stand under it. A running hunt hides the row. */
        const rowView = (page) => page.evaluate(() => {
          const box = (n) => { const r = n && n.getClientRects().length ? n.getBoundingClientRect() : null; return r ? { top: r.top, bottom: r.bottom } : null; };
          return { bar: box(document.querySelector('.ht-bar')), chrome: box(document.querySelector('.world-chrome')),
            town: box(document.querySelector('[data-world-choice="town"]')), home: box(document.querySelector('[data-world-choice="home"]')) };
        });
        const s5 = scripted(true);
        s5.env[0].state = Object.assign({}, s5.env[0].state, { active_kind: 'idle', active_id: null });
        const g = await fresh(s5);
        if (!g.ok || !(await popWaits(g.page))) fails.push('DP-5 [' + tag + '] a death in town opened no popup');
        else {
          await g.page.click(POP + ' [data-hs-act="death-ok"]');
          await wait(g.page, () => !document.querySelector('[data-hs-win="death"]'), null, 3000);
          await g.page.waitForTimeout(600);
          const left = await rowView(g.page);
          if (!left.bar) fails.push('DP-5 [' + tag + '] the scenario did not leave the hunt bar standing in town: ' + JSON.stringify(left));
          else if (!left.town || !left.home) fails.push('DP-5 [' + tag + '] the hunt bar standing in town took the Town / Home buttons: ' + JSON.stringify(left));
          else if (left.bar.top < left.chrome.bottom - 1) fails.push('DP-5 [' + tag + '] the hunt bar overlaps the Town / Home row: ' + JSON.stringify(left));
        }
        await g.ctx.close();
        const live = await fresh(scripted(false));
        await live.page.waitForTimeout(1200);
        const running = await rowView(live.page);
        if (!live.ok || !running.bar) fails.push('DP-5 [' + tag + '] a running hunt showed no hunt bar: ' + JSON.stringify(running));
        else if (running.chrome || running.town || running.home) fails.push('DP-5 [' + tag + '] a running hunt still shows the Town / Home row: ' + JSON.stringify(running));
        await live.ctx.close();
        /* DP-6 A HERO SWITCH DOESN'T BRING A CLOSED SUMMARY'S "LAST HUNT" BAR BACK (v0.2.82, played): a switch of the viewed hero remounts the shell, and "the
           summary was closed" went with the old one. Closed then switched: on the way back the town stays clear, and the summary stays shut. Switched away
           with the summary UP (QA pass 9: a glance at another hero lost the way back): only the player's Close closes it, so on the way back the bar stands
           as the way back to it, and the summary does not pop open again by itself. */
        const endedHere = () => {
          const s6 = scripted(false);
          s6.env[0].state = Object.assign({}, s6.env[0].state, { active_kind: 'idle', active_id: null });
          s6.env[0].hunt.ended = true;
          s6.env[0].hunt.session = Object.assign({}, s6.env[0].hunt.session, { end_reason: 'stamina', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' });
          return s6;
        };
        const showHero = async (page, slot) => {
          await wait(page, (k) => document.querySelector('.char-tab[data-slot="' + k + '"]'), slot);
          await page.evaluate((k) => document.querySelector('.char-tab[data-slot="' + k + '"]').click(), slot);
          return wait(page, (k) => document.querySelector('#panel-world[data-slot="' + k + '"]') && document.querySelector('.hs-launchers'), slot);
        };
        for (const closeIt of [true, false]) {
          const say = closeIt ? 'closed, then a switch' : 'a switch with the summary up';
          const w = await fresh(endedHere());
          if (!w.ok || !(await wait(w.page, (q) => !!document.querySelector(q), SUM, 4000))) fails.push('DP-6 [' + tag + '] [' + say + '] the ended hunt opened no summary');
          else {
            if (closeIt) {
              await w.page.click('[data-hs-close="hunt-summary"]');
              await wait(w.page, (q) => !document.querySelector(q), SUM, 3000);
              await w.page.waitForTimeout(300);
            }
            const before = await townView(w.page);
            if (closeIt && (before.bar || !before.home)) fails.push('DP-6 [' + tag + '] [' + say + '] closing it left ' + JSON.stringify(before));
            if (!(await showHero(w.page, 1))) fails.push('DP-6 [' + tag + '] [' + say + '] the other hero did not show');
            else if (!(await showHero(w.page, 0))) fails.push('DP-6 [' + tag + '] [' + say + '] the hero did not show again');
            else {
              await w.page.waitForTimeout(600);
              const back = await townView(w.page);
              /* closed: a clear town; left up: the bar is the way back (DP-5: a bar standing in town keeps the Town / Home row) */
              if (back.bar !== !closeIt || back.summary || !back.home) fails.push('DP-6 [' + tag + '] [' + say + '] back on the hero the town reads ' + JSON.stringify(back));
            }
          }
          await w.ctx.close();
        }
        /* DP-14 A SWITCH KEEPS THE WINDOWS, AND OPENS NO SUMMARY ALREADY SEEN */
        {
          const s11 = endedHere();
          s11.env[1].state = Object.assign({}, s11.env[1].state, { active_kind: 'idle', active_id: null });
          const k = await fresh(s11), desk = vp.width > 1000;
          if (!k.ok || !(await wait(k.page, (q) => !!document.querySelector(q), SUM, 4000))) fails.push('DP-14 [' + tag + '] CONTROL: the ended hunt opened no summary');
          else if (!(await showHero(k.page, 1))) fails.push('DP-14 [' + tag + '] the other hero did not show');
          else {
            await k.page.waitForTimeout(2200);   // the residue's debounce: the server holds "seen"
            await k.page.reload({ waitUntil: 'load' });
            if (!(await wait(k.page, () => document.querySelector('#panel-world[data-slot="1"]') && document.querySelector('.hs-launchers') && !document.querySelector('.is-opening')))) fails.push('DP-14 [' + tag + '] CONTROL: the reload did not come back to the hero shown');
            await k.page.waitForTimeout(600);
            await k.page.evaluate(() => document.activeElement && document.activeElement.blur());
            for (const key of desk ? ['b', 'v'] : ['v']) { await k.page.keyboard.press(key); await k.page.waitForTimeout(300); }
            if (!(await wait(k.page, () => document.querySelector('[data-hs-win="shop"] .hw-tab[data-tab="sell"]'), null, 4000))) fails.push('DP-14 [' + tag + '] CONTROL: V opened no Shop');
            await k.page.evaluate(() => { const b = document.querySelector('[data-hs-win="shop"] .hw-tab[data-tab="sell"]'); if (b) b.click(); });
            const openNow = () => k.page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-win]:not(.is-leaving):not([data-hs-win="chat"])')).map((w) => {
              const on = w.querySelector('[role="tab"][aria-selected="true"]'); return w.getAttribute('data-hs-win') + ':' + (on ? on.getAttribute('data-tab') : ''); }).sort().join());
            const want = desk ? 'inventory:bag,shop:sell' : 'shop:sell';
            /* a slow machine draws a window's inside after its frame: read once it stands, or as it is after 5 s */
            const until = async (ok) => { for (let i = 0; i < 25 && !(await ok()); i++) await k.page.waitForTimeout(200); };
            const dressed = async (weapon) => { if (!desk) return true; const b = await bag(); return !!b && b.weapon === weapon; };
            /* the Inventory open over the switch is the shown hero's, where it stood (owner 2026-12-22): its weapon socket is the fixture's own
               for each hero (slot 1 the Druid's oak_staff, slot 0 Tyler's iron_sword), never the hero left */
            const bag = () => k.page.evaluate(() => { const w = document.querySelector('[data-hs-win="inventory"]:not(.is-leaving)'); if (!w) return null;
              const r = w.getBoundingClientRect(), s = w.querySelector('.hw-doll .hw-slot[data-slot="weapon"]');
              return { at: Math.round(r.x) + ',' + Math.round(r.y), weapon: s && s.getAttribute('data-item') }; });
            await until(async () => (await openNow()) === want && dressed('oak_staff'));
            const was = await openNow();
            if (was !== want) fails.push('DP-14 [' + tag + '] CONTROL: before the switch ' + was + ' is open, want ' + want);
            const bagWas = desk ? await bag() : null;
            if (desk && (!bagWas || bagWas.weapon !== 'oak_staff')) fails.push('DP-14 [' + tag + '] CONTROL: the Inventory on slot 1 reads ' + JSON.stringify(bagWas) + ', want the oak_staff worn');
            await showHero(k.page, 0);
            await k.page.waitForTimeout(900);
            await until(async () => (await openNow()) === want && dressed('iron_sword'));
            const now = await openNow();
            if (now !== want) fails.push('DP-14 [' + tag + '] a switch from ' + was + ' stands on ' + (now || 'no window') + ', want the same windows and tabs and no summary already seen');
            const bagNow = desk ? await bag() : null;
            if (desk && bagWas && (!bagNow || bagNow.weapon !== 'iron_sword' || bagNow.at !== bagWas.at)) fails.push('DP-14 [' + tag + '] the Inventory open over a switch to slot 0 reads ' + JSON.stringify(bagNow) + ', want its iron_sword worn, at ' + bagWas.at + ' (the hero shown, where it stood)');
            if (shots) await k.page.screenshot({ path: join(shots, 'switch-' + tag + '.png') });
          }
          await k.ctx.close();
        }
        /* DP-7, with the summary's card kept, and with it forgotten (a page left inside the summary's read time and come back to, the browser's back-forward
           cache: summary-recorder.js forgetUnreadSummary takes the card off the list, so the close has none to mark and writes nothing) */
        for (const card of vp.width > 1000 ? ['kept', 'forgotten'] : []) {
          const s7 = scripted(false);
          const homeLine = (page) => page.evaluate(() => Array.from(document.querySelectorAll('.hw-alert-text')).filter((n) => /Your party returned to town. |Party came home\. |Party ended: /.test(n.textContent)).length);
          const cameHome = (env) => {
            env.state = Object.assign({}, env.state, { active_kind: 'idle', active_id: null });
            env.hunt.ended = true;
            env.hunt.session = Object.assign({}, env.hunt.session, { end_reason: 'party_member_left', end_by: 'Bramwell', end_by_why: 'left', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' });
            /* the party came home with it: no seat hunts (alerts.js partyStillHunts, QA pass 4) */
            if (env.party && Array.isArray(env.party.members)) env.party.members = env.party.members.map((m) => Object.assign({}, m, { hunting: false }));
          };
          /* the hero on screen: its summary is the notice, and no line stands beside it (QA pass 13: card, toast and System line for one end) */
          if (card === 'kept') {
            const s7b = scripted(false); cameHome(s7b.env[0]);
            const y = await fresh(s7b);
            if (!y.ok || !(await wait(y.page, (q) => !!document.querySelector(q), SUM, 4000))) fails.push('DP-7 [' + tag + '] the hunt ended on screen opened no summary');
            else { await y.page.waitForTimeout(700); if ((await homeLine(y.page)) !== 0) fails.push('DP-7 [' + tag + '] a came-home line stands beside the summary that says it'); }
            await y.ctx.close();
          }
          const z = await fresh(s7);
          /* it ends while another hero is on screen, so its line stands; then its hero is shown, and its summary opens */
          if (z.ok && await showHero(z.page, 1)) { cameHome(s7.env[0]); await pushEnvelope(z.page, s7, 0); await wait(z.page, () => Array.from(document.querySelectorAll('.hw-alert-text')).some((n) => /Your party returned to town. |Party came home\. |Party ended: /.test(n.textContent)), null, 4000); await showHero(z.page, 0); }
          if (!z.ok || !(await wait(z.page, (q) => !!document.querySelector(q), SUM, 4000))) fails.push('DP-7 [' + tag + '] the ended hunt opened no summary');
          else {
            if ((await homeLine(z.page)) !== 1) fails.push('DP-7 [' + tag + '] CONTROL: no came-home line stands with the summary of a hero it ended off screen');
            if (card === 'forgotten') {
              await z.page.evaluate(() => { window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); });
              await z.page.waitForTimeout(400);
              const puts = s7.calls.filter((c) => c.name === 'hr_put_client_states').flatMap((c) => Object.values(c.body.p_puts || {})).filter((p) => Array.isArray(p.huntSummaries));
              if (!puts.length || puts[puts.length - 1].huntSummaries.some((x) => x.id === s7.env[0].hunt.session_id)) fails.push('DP-7 [' + tag + '] CONTROL: the page left did not forget the summary\'s card');
              if ((await homeLine(z.page)) !== 1 || !(await z.page.evaluate((q) => !!document.querySelector(q), SUM))) fails.push('DP-7 [' + tag + '] CONTROL: the page come back to lost its summary or its line');
            }
            const reads = s7.calls.length;
            await z.page.click('[data-hs-close="hunt-summary"]');
            await wait(z.page, (q) => !document.querySelector(q), SUM, 3000);
            await z.page.waitForTimeout(700);
            if ((await homeLine(z.page)) !== 0) fails.push('DP-7 [' + tag + '] [card ' + card + '] the came-home line outlived its summary (' + (s7.calls.length - reads) + ' calls since the close)');
          }
          await z.ctx.close();
        }
        if (errors.length) fails.push('DP [' + tag + '] console errors: ' + errors.slice(0, 3).join(' | '));
      } catch (e) {
        if (e === FIRST_RED) throw e;
        /* a step that threw is HARNESS, never a rule (tests/_mutant-verdict.mjs) */
        fails.push(harnessFail('[' + tag + '] a page step', e));
      }
    }
  } catch (e) {
    if (e !== FIRST_RED) throw e;
  } finally {
    await browser.close();
    server.close();
  }
  return fails;
}

const MUTANTS = [
  ['the card offers a ground to a hero who was in range (DP-11)', 'src/shell/death-popup.js', "g && g.gap > 0 ? t('death.change_ground')", "g ? t('death.change_ground')"],
  ['a party still hunting is no way back (DP-11)', 'src/shell/fallen.js', 'p.seats.some((s) => s.seat !== p.me && s.hunting) ? to(p) : null', 'false ? to(p) : null'],
  ['the way on opens nothing (DP-11)', 'src/shell/windows/death.js', "  if (action === 'death-way') ctx.show('hunts');\n", ''],
  ['Rejoin Party on the card walks nobody back (DP-11)', 'src/shell/windows/death.js', '{ rejoin(ctx, body); return true; }', '{ return true; }'],
  ['the Defeated card covers the next fight (DP-10, QA pass 15 B)', 'src/shell/death-popup.js', "h.sessionId !== showing.session && ctx.wm.isOpen('death')) {", 'h.sessionId !== showing.session && false) {'],
  ['a boss room\'s death reads the room\'s floor, not his Level (DP-0, QA audit 2026-11-18 N4)', 'src/shell/death-popup.js', 'gap: (boss && Number.isInteger(boss.level) ? boss.level : band[0]) - at };', 'gap: band[0] - at };'],
  ['OK scrolls off a phone on a long card', 'src/styles/summary.css', 'position: sticky; bottom: -10px; z-index: 1; ', ''],
  ['a death teaches nothing: the card has no why', 'src/shell/death-popup.js', '    why: whyWords(cs, d),', "    why: '',"],  ['a death opens no popup', 'src/shell/death-popup.js', "    ctx.wm.open('death');", '    void 0;'],
  ['a Tower fall opens the popup on the last real death (DP-0r)', 'src/shell/death-popup.js', '  if (!row || row.session !== h.sessionId) return null;', '  if (!row) return null;'],
  ['a row that names no session is this hunt\'s death (DP-0r)', 'src/shell/death-popup.js', '  if (!row || row.session !== h.sessionId) return null;', '  if (!row || (row.session !== null && row.session !== h.sessionId)) return null;'],
  ['the dismissal is not kept', 'src/shell/death-popup.js', '{ const s = showing; showing = null; dismissDeath(s.cs, s.session); }', '{ showing = null; }'],
  ['the cost is not the row\'s', 'src/shell/death-popup.js', "t('death.lost', { xp: xpWords(row.xpLost) })", "t('death.lost', { xp: xpWords({ level: row.xp }) })"],
  ['the press after Blessings were used up still reads "Blessings" (DP-1, audit 2026-11-18 A3)', 'src/shell/death-popup.js', "    bless: t(used ? 'death.bless_again' : 'death.bless'),", "    bless: t('death.bless'),"],
  ['the Blessing line ignores the row', 'src/shell/death-popup.js', "return Object.keys(row.saved).length ? t('death.blessing_kept'", "return false ? t('death.blessing_kept'"],
  ['the Blessings a death used are always one (DP-0b)', 'src/shell/death-popup.js', 'row.blessings > 1 ? row.blessings : 1;', 'false ? row.blessings : 1;'],
  ['a Level the death took is not said (DP-0b)', 'src/shell/death-popup.js', '&& row.levelTo < row.levelFrom', '&& false'],
  ['the why reads the Level after the death, not the one died at (DP-0b)', 'src/shell/death-popup.js',
    'const at = d.row.levelFrom !== null && d.row.levelFrom !== undefined ? d.row.levelFrom : lv ? lv.level : null;', 'const at = lv ? lv.level : null;'],
  ['the projection drops the Level pair (DP-0b)', 'src/session/character-sections.js', 'levelFrom: pair ? from : null, levelTo: pair ? to : null', 'levelFrom: null, levelTo: null'],
  ['an older row is read as no Blessing', 'src/shell/death-popup.js', "    saved: row.saved === undefined ? ''\n", "    saved: row.saved === undefined ? 'You had no Blessing'\n"],
  ['the own death is a side line again', 'src/shell/alerts.js', 'own: true, log, ...deathLine', 'own: true, ...deathLine'],
  ['the projection drops the Blessing', 'src/session/character-sections.js', "      saved: !('saved' in r) ? undefined : isObj(r.saved) ? xpMap(r.saved) : null,", '      saved: undefined,'],
  ['Hunt Summary only closes', 'src/shell/windows/death.js', "  if (action === 'death-summary') ctx.show('hunt-summary');\n", ''],
  ['a reload stands a closed summary hunt bar back up in town', 'src/hunt-view/summary-recorder.js', 'const a = attach(cs); return a.closed === sessionId || closedCard(cs, sessionId);', 'const a = attach(cs); return a.closed === sessionId;'],
  ['a way home is a line beside the summary that says it (DP-7)', 'src/shell/widgets/alerts.js', '.filter((a) => !a.log)', ''],
  ['a seen end stays in the lines (DP-7)', 'src/shell/alerts.js', 'if (stale || seenEnd || ', 'if (stale || '],
  ['closing a summary judges no line (DP-7)', 'src/shell/shell.js', 'if (ctx.alerts) ctx.alerts.rescan(ctx.character);', ''],
  /* the close is marked in memory AND on the stored card (QA pass 8): the defect is a close marked nowhere */
  ['a hero switch stands the hunt bar back up in town (DP-6)', 'src/hunt-view/summary-recorder.js', '  attach(cs).closed = h.sessionId;\n  const all = summariesOf(cs);\n', '  void attach(cs);\n  const all = [];\n'],
  /* QA pass 9 re-aimed it: the defect is now a switch that closes the summary (the old rule's code, planted back) */
  ['a hero switch closes the summary and loses the hunt bar\'s way back (DP-6)', 'src/shell/shell.js', '      offDeaths(); offPlayCap();', "      if (wm.isOpen('hunt-summary')) summaryClosedBy(ctx.character);\n      offDeaths(); offPlayCap();"],
  ['a switch of heroes shuts every window (DP-14)', 'src/app/boot.js', 'standing = pane.standing();', 'standing = { windows: [], view: null };'],
  ['the windows open over a switch read the hero left (DP-14)', 'src/app/world-pane.js', 'shell = mountShell(stage, { character, screen:',
    "shell = mountShell(stage, { character: (opts.standing && typeof opts.peers === 'function' && opts.peers().find((p) => p !== character)) || character, screen:"],
  ['a switch of heroes forgets the tab (DP-14)', 'src/shell/start-open.js', 'if (w.tab) wm.openTab(w.id, w.tab); else wm.open(w.id);', 'wm.open(w.id);'],
  /* re-pointed 2026-12-21: since the seen report stays shut on a load (attach) as well as on a switch (passEnded), one read of a card's seen mark
     holds both, and the defect is that read lost */
  ['a switch of heroes opens a summary already seen (DP-14)', 'src/hunt-view/summary-recorder.js', 'const seenCard = (cs, sessionId) => summariesOf(cs).some((x) => x.id === sessionId && x.seen === true);', 'const seenCard = () => false;'],
  ['a closed summary waits out the residue debounce', 'src/hunt-view/summary-recorder.js', "if (typeof cs.flushResidue === 'function') cs.flushResidue().catch(() => {});", 'void 0;'],
  ['the hunt bar alone hides the Town / Home row', 'src/styles/app.css', '.app.is-game:has(#panel-world[data-scene="hunt"] .ht-bar) .char-place', '.app.is-game:has(.ht-bar) .char-place'],
  ['the pane never names its scene', 'src/world/world-boot.js', "    panel.setAttribute('data-scene', sc.kind);", '    void 0;'],
  ['the plate behind a window names nothing (DP-9)', 'src/styles/hunt.css', '  .app:has(.hs-win:not(.is-leaving)) .ht-bar .ht-ground { display: flex; min-width: 0; }', '  .app:has(.hs-win:not(.is-leaving)) .ht-bar .ht-ground { display: none; }'],
  ['the summary opens over the popup','src/shell/shell.js', "if (cs && moment.ready(ctx) && (takeFresh(cs, ctx.peers()) || standOver(ctx)) && !deathPopupOf(cs) && !(wm.isOpen('death') && (!uiIron(doc) || deathSubject(ctx))) && !moment.holds(ctx))", 'if (cs && takeFresh(cs))'],
];

async function main() {
  const at = process.argv.indexOf('--shots');
  const shots = at > 0 ? resolve(process.argv[at + 1] || 'death-shots') : null;
  if (shots) await mkdir(shots, { recursive: true });
  if (!process.argv.includes('--mutate')) {
    const fails = [...await pure(ROOT), ...await pageRules(null, shots)];
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'death-popup: ' + fails.length + ' rule(s) RED' : 'death-popup: opens once per death with the server\'s cost, viewed, after a reload and away; dismissal kept' + (shots ? ' (shots in ' + shots + ')' : ''));
    process.exit(fails.length ? 1 : 0);
  }
  const MINE = scopedMutants('tests/death-popup.mjs', MUTANTS);
  if (!MINE.length) process.exit(0);
  const clean = await cleanControl(async () => [...await pure(ROOT), ...await pageRules(null, null)], { samePlain: true });
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  /* A mutant is caught only by a NAMED rule (DP-n); a plant that does not parse, a step that throws ("DP [tag] threw" was a catch), or
     a line with no rule id ("DP [tag] console errors") is HARNESS, never a catch (tests/_mutant-verdict.mjs; lane/c-hollow-proofs-browser
     2026-11-20: this loop scored ANY fail line as the catch). */
  const counts = { caught: 0, harness: 0, escaped: 0 };
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
  const chosen = MINE.filter((m) => !only || m[0].includes(only));
  for (const [name, file, from, to] of chosen) {
    const text = await readFile(join(ROOT, file), 'utf8');
    if (text.split(from).length !== 2) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found once in ' + file); counts.harness++; continue; }
    const plant = { [file]: text.replace(from, to) };
    let v = await judgePlanted(plant, () => pageRules(plant, null, { stopAtFirst: true }));
    /* DP-0 runs in node on the files themselves, never on the page's served overrides: a mutant only DP-0 can see (the boss room's
       gap, release run 44238664696) is judged on a throwaway copy of src/ outside the tree, so it is caught where its rule lives.
       A page arm that did not judge (HARNESS) stays HARNESS unless DP-0 names the catch. */
    if (v.kind !== 'caught' && !String(v.why || '').includes('does not parse')) {
      const tmp = mkdtempSync(join(tmpdir(), 'dp-mutant-'));
      try {
        cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true }); writeFileSync(join(tmp, file), plant[file]);
        const p = await judge(() => pure(tmp));
        if (p.kind === 'caught' || v.kind === 'escaped') v = p;
      } finally { rmSync(tmp, { recursive: true, force: true }); }
    }
    console.log(report(name, v, counts));
  }
  console.log(exitOf(counts) ? 'death-popup --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'death-popup --mutate: ' + chosen.length + '/' + chosen.length + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}

main();
