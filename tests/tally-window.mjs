#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/tally-window.mjs — TAMSIN'S TALLY ON SCREEN, IN A REAL CHROMIUM (lane c-tally-tasks).
//
//   node tests/tally-window.mjs            the rules
//   node tests/tally-window.mjs --mutate   every planted defect must turn a NAMED rule RED (stopping at the first); a run that throws or a
//                                          line with no TW id is HARNESS, never a catch (tests/_mutant-verdict.mjs, lane/c-hollow-proofs)
//   node tests/tally-window.mjs --mutate --shard=K/N   every Nth mutant from the Kth (smoke.yml's in-page-20, -47, -48)
//   node tests/tally-window.mjs --shots <dir>   also write TW-11's screenshots (moved, folded; desktop and phone)
//
// mutant-anchors: src/styles/hunt.css src/styles/windows.css src/render/format.js src/shell/windows/tally.js src/shell/windows/hunts.js src/shell/shell.js src/shell/widget-stack.js src/shell/widgets/tally-hud.js src/shell/widget-move.js src/shell/hud-room.js src/styles/shell.css
//
// THE PURE HALF RUNS IN NODE (lane/c-rules-in-node 2026-11-20, architecture audit item 8): tests/tally-window-pure.mjs holds TW-9's
// source scan, TW-18's stylesheet scan, the pure halves of TW-15 and TW-17 (they never needed the page), the logic half of TW-1, TW-3,
// TW-6, TW-7, TW-13 and TW-14 (her words per state, the marks, the HUD line, the Take's body, the weight that suits, the fail-safe
// read), and the 12 mutants planted in those modules, each caught there by the rule the page named for it. Every page rule stays here.
//
// play.html with supabase-js and the REST paths stubbed (tests/_client-harness.mjs);
// the character is tests/fixtures/alpha-envelope.json plus a `tally` section
// (2026-12-23-tally-tasks.sql): Gray Wolves 112/200 held, Giant Rats done (120/120),
// light armour, 1 paid today of 3. Her board is hr_tally_view's answer.
//   TW-1  Q opens her window with zero console errors; it draws the SERVER's tallies as her
//         ledger entries (Gray Wolves 112 / 200, five of ten marks cut, the piece in its pocket,
//         "You'll get 480 gp and …", the done one lifted and saying what happens next), her
//         day count with its reset, and her board of the tasks you don't hold (two lines a row,
//         the ground a take-me-there link, the pay piece, a real Take)
//   TW-14 HER LINE PER STATE (mocks 2026-11-11): first visit, just taken, counting while hunting
//         (and "counting here" on that ground), done while hunting, done in town, just paid (an
//         older pay is not), the day's pay used up; her pick folded to one line, Change opens the
//         weights and her slot chips, a chip sends ONE hr_tally_set with that slot first
//   TW-15 SHE GIVES IT ONCE: a piece on two rows says so on both (the 11-11 bug: sharedPieces read
//         pick.pick while tally-intents.js hands over pick.kind, so the note never showed); the
//         pure helpers (sharedPieces, cutMarks, resetWords, keeperSay)
//   TW-18 THE COACH CARD HAS ITS OWN SLOT (UI audit 2026-11-18 UI-6): in town the coach card stands under the Tally in the World's right
//         column, on neither the Tally nor the Town and Home tabs, and the Tally keeps its own place
//   TW-20 ONE TOP BAR (UI audit 2026-11-18 #10, UI-10): the place's name and Town / Home stand in the character strip, the World starts
//         under it, the icon row is the bar's height and a ring on it stands inside its icon; with nothing above it in the column the
//         town's card hangs from the ringed icon, its tip under the ring's middle
//   TW-21 HER BOARD ON A PHONE (QA phone 2026-12-11): at 922x423 every row's words stand left of its reward box (the Level line, drawn
//         unbroken whole, ran under it), each piece of the Level line unbroken, and no board line ends or starts on a dot
//   TW-17 THE CREATURE'S HEAD (art brief 15, 2026-11-12): an entry draws the 32 px head of its creature in its own 44 px well when the head set
//         has it (assets/icons-bundle/pixel/heads/<monster>.png, src/data/monster-art.js) and nothing, no broken image, when it does not (faceOf)
//   TW-16 TAKE ME THERE: an entry's ground link opens the Hunts window on that ground
//   TW-2  IN TOWN a done task due today is handed in by ONE hr_tally_collect naming
//         only the slot and a key, then the character is re-read
//   TW-3  Take sends ONE hr_tally_accept with catalogue ids only (no count, no price)
//         and every control is off until the server answers
//   TW-4  a refusal reads in plain words (tally_full)
//   TW-5  WHILE HUNTING her board says it is on the Common, Take is off and nothing
//         is handed in (the settle that brings the hero home pays)
//   TW-6  the HUD's tally and the hunt list read the server's count ("Gray Wolves 112/200")
//   TW-7  FAIL SAFE: with no tally section nothing is drawn and nothing can be taken
//   TW-10 A NEW HERO (board 2026-10-25 #13): never met Tamsin (no weight, nothing held or paid) = no Tally box in town; met = her line
//   TW-9  HER WORDS in plain English: the greeting says what happens (Tyler 2026-10-24), and no line
//         a player reads from her keeps the old riddles ("your half of the stick", "a piece for your back")
//   TW-8  THE HUD'S PLACE (v0.2.37 run 40020854780): hunting with three tasks held, the tally
//         overlaps no World panel at 1440x900, 1100x800 or 1024x700 (it stacks under the
//         analyzer), nor on the phone (922x423) when the player shows it there (under the
//         hunt bar); beside a docked window (Inventory, Character at 1440x900) every held line shows whole and the layout never
//         loops (v0.2.130 gate D1: stacked under an analyzer the bag hid, squeezed to 51 px), and beside the Party window, which
//         ends above the hidden analyzer's foot, it never stacks under that hidden box; with nothing to show it takes no room (its empty box sat on the analyzer
//         and pushed the town camera off the hero, window-camera WC-3)
//   TW-11 MOVE AND FOLD (Tyler 2026-10-25: "need to be able to move and minimize hunt analyzer and Tally"),
//         hunting with three tasks held at 1440x900: the analyzer's dash folds it to its title and the Tally
//         under it rises (clear of it); a reload keeps the fold. Its title drags it to the bottom-left, the
//         unmoved Tally rises to its own top, and a reload puts the analyzer back on the same px; a smaller
//         desktop keeps it bottom-left and on screen. The Tally drags by its title without opening her window
//         (a plain press still does) and, moved, sits where it was dropped, stacked under nothing; Put back
//         (HUD layout) returns the analyzer. The phone (844x390) folds and keeps the fold, and never drags.
//   TW-25 HER DAY ENDS UNDER AN OPEN WINDOW: no reload, her new board is asked for and the done task is handed in once (its clock: tally-window-pure TW-23)
//   TW-26 HER NAME AND HER DAY: the count, the reset and the cache wrap at their dots, never over her name
//   TW-27 ABANDON ON A FINISHED TASK ASKS FIRST, naming the pay that goes with it; an unfinished one goes on one press
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-20, step "Tally window (play.html)"):
//  TAMSIN'S TALLY ON SCREEN (lane c-tally-tasks): her window (Q) draws the server's
//  tallies and her board, hands a due tally in once in town, Take sends ids only,
//  refusals in words, nothing taken or handed in mid-hunt, the HUD and the hunt
//  list read the server's count, fails safe. --mutate plants eight defects.
// ════════════════════════════════════════════════════════════════════════
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { ROOT, serve, SDK_STUB, waitWin } from './_client-harness.mjs';
import { scopedMutants } from '../tools/lib/mutant-scope.mjs';
import { judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';
import { COACH_TEXT } from '../src/data/text/coach.js';
import { pinFonts } from './_test-fonts.mjs';
import { bootAnswer } from './_boot-answer.mjs';
import { charXpForLevel } from '../src/core/xp.js';

const BASE_ENV = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
/* TW-10's phone: the hunt screen's own fixture, whose action bar keeps HS-22's 100 px (alpha's runs 104 px at 844x390). */
const HUNT_ENV = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/hunt-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const ORDER = ['helmet', 'body', 'pants', 'boots', 'gloves', 'belt'];
const TALLY = {
  held: [
    { place: 1, task: 'thicket_gray_wolves', hunt: 'meadowbrook_thicket', monster: 'gray_wolf', kills: 112, target: 200, keep: false, done: false, done_at: null, wait: null },
    { place: 2, task: 'cellar_giant_rats', hunt: 'mill_cellar', monster: 'rat', kills: 120, target: 120, keep: true, done: true, done_at: '2026-10-23T10:00:00.000Z', wait: null }],
  /* the fixture's server clock is its hunt_server_now_ms, 2025-10-17T12:00Z (its `now` string says 2026), so the day resets in 6 h */
  paid_today: 1, per_day: 3, held_max: 3, weight: 'light', order: ORDER, recent: [], day_ends_at: '2025-10-17T18:00:00.000Z',
};
/* TW-8: her three tasks held at once (held_max), so the HUD's tally is as tall as it gets. */
const TALLY3 = Object.assign(clone(TALLY), { held: TALLY.held.concat([
  { place: 3, task: 'glade_poachers', hunt: 'mosslight_glade', monster: 'glade_poacher', kills: 20, target: 60, keep: false, done: false, done_at: null, wait: null }]) });
const BOARD = { ok: true, hunting: false, tally: TALLY, board: [
  { task: 'cellar_giant_rats', hunt: 'mill_cellar', monster: 'rat', target: 120, gold: 100, party: false, band_min: 1, held: true, pick: { pick: 'material', item: 'slime_gel', qty: 4 } },
  { task: 'thicket_gray_wolves', hunt: 'meadowbrook_thicket', monster: 'gray_wolf', target: 200, gold: 480, party: false, band_min: 5, held: true, pick: { pick: 'piece', item: 'apprentice_body', qty: 1 } },
  { task: 'glade_poachers', hunt: 'mosslight_glade', monster: 'glade_poacher', target: 60, gold: 920, party: false, band_min: 16, held: false, pick: { pick: 'piece', item: 'adept_helmet', qty: 1 } },
  /* the same piece on two rows (she gives it once): TW-15 */
  { task: 'wickstead_turncoats', hunt: 'wickstead', monster: 'turncoat', target: 50, gold: 780, party: false, band_min: 8, held: false, pick: { pick: 'piece', item: 'adept_helmet', qty: 1 } }] };
/* TW-13 a first visit (fresh-account play 11-13): with no weight asked her answer falls back to the ground's material ("4 Slime Gel"),
   though the first Take paid a helmet; asked in medium (the fixture's Leather Boots) she answers in its helmet. */
/* (the first task her board offers: the Mill Cellar's is held from the start and never offered, Tyler 2026-12-25) */
const FIRST_ROW = { task: 'thicket_gray_whelps', hunt: 'meadowbrook_thicket', monster: 'gray_whelp', target: 10, gold: 25, party: false, band_min: 8, held: false };
const FIRST_BOARD = { ok: true, hunting: false, tally: null, board: [Object.assign({ pick: { pick: 'material', item: 'slime_gel', qty: 4 } }, FIRST_ROW)] };
const FIRST_WEIGHTED = { ok: true, hunting: false, tally: null, board: [Object.assign({ pick: { pick: 'piece', item: 'leather_helmet', qty: 1 } }, FIRST_ROW)] };
const TOWN = { hunt: null, state: Object.assign(clone(BASE_ENV.state), { active_kind: 'idle', active_id: null }), tally: TALLY };
const RPCS = ['hr_tally_accept', 'hr_tally_drop', 'hr_tally_set', 'hr_tally_collect'];
const wait = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

async function stub(page, s) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const body = JSON.parse(r.request().postData() || '{}');
    s.calls.push({ name, body });
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(JSON.parse(r.request().postData() || '{}'), (slot) => ((body) => Object.assign(clone(s.env), { version: ++s.version, ok: true }))({ p_slot: slot })));
    if (name === 'hr_load' || name === 'hr-accrue') return json(Object.assign(clone(s.env), { version: ++s.version, ok: true }));
    if (name === 'hr_tally_view') return json(s.board);
    /* the server keeps what hr_put_client_states sends and hands it back in every envelope (as hr_state_of does) */
    if (name === 'hr_put_client_states') { s.env.client_state = Object.assign({}, s.env.client_state, ...Object.values(body.p_puts || {})); return json({ ok: true }); }
    if (RPCS.includes(name)) {
      await new Promise((ok) => setTimeout(ok, 400));
      /* a weight asked for is kept (hero_tally), and her board is then answered in it (`weighted`, when the case has one) */
      if (name === 'hr_tally_set' && body.p_weight && !s.answers[name]) {
        if (s.env.tally) s.env.tally = Object.assign(clone(s.env.tally), { weight: body.p_weight });
        s.board = Object.assign(clone(s.weighted || s.board), { tally: s.env.tally || null });
      }
      return json(s.answers[name] || (name === 'hr_tally_collect' ? { ok: true, paid: [{ claim: 'c1', task: 'cellar_giant_rats', gold: 100, item: 'slime_gel', qty: 4, pick: 'material' }], wait: null } : { ok: true }));
    }
    return json({ ok: true });
  });
}

/* A reload keeps the signed-in session: the sign-in form, the character list or the World, whichever comes; then
   `ready` (default: the three held tallies). */
async function backIn(page, ready = () => document.querySelectorAll('[data-hs-widget="tally"] .hs-tally-row').length === 3) {
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await wait(page, () => document.querySelector('form[data-auth="sign-in"], [data-app="play"][data-slot="0"], .hs-launchers'));
  if (await page.$('form[data-auth="sign-in"]')) {
    await page.fill('input[name=email]', 'qa@example.test');
    await page.fill('input[name=password]', 'not-a-real-password');
    await page.click('.auth-submit');
    await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"], .hs-launchers'));
  }
  if (await page.$('[data-app="play"][data-slot="0"]')) await page.click('[data-app="play"][data-slot="0"]');
  return wait(page, ready);
}

/* TW-10: a widget's box on the screen, and whether it is folded or moved. */
const box = (page, id) => page.evaluate((w) => { const e = document.querySelector('[data-hs-hud="world"] [data-hs-widget="' + w + '"]');
  if (!e) return null; const r = e.getBoundingClientRect();
  return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height),
    folded: e.classList.contains('is-folded'), moved: e.classList.contains('is-moved') }; }, id);
const crosses = (a, b) => !!a && !!b && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
/* a widget's box once layout has settled (two reads 100 ms apart agree, or 3 s): a drag aims from where it IS */
async function steadyBox(page, id) {
  let a = await box(page, id);
  for (const end = Date.now() + 3000; Date.now() < end;) {
    await page.waitForTimeout(100);
    const b = await box(page, id);
    if (a && b && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height) return b;
    a = b;
  }
  return a;
}
/* a press on `sel`'s middle dragged by (dx, dy) in small steps, as a hand moves a mouse */
async function dragBy(page, sel, dx, dy) {
  const r = await page.evaluate((q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
  if (!r) return false;
  await page.mouse.move(r.x, r.y);
  await page.mouse.down();
  await page.mouse.move(r.x + dx / 2, r.y + dy / 2, { steps: 6 });
  await page.mouse.move(r.x + dx, r.y + dy, { steps: 6 });
  await page.mouse.up();
  return true;
}
/* the HUD layout puts the stub has seen since call `from`, once `want(layout)` holds for one of them (or 3 s) */
async function putsOf(s, from, want) {
  const got = () => s.calls.slice(from).filter((c) => c.name === 'hr_put_client_states').flatMap((c) => Object.values(c.body.p_puts || {})).filter((p) => p.hudLayout).map((p) => p.hudLayout);
  for (const end = Date.now() + 3000; !got().some(want) && Date.now() < end;) await new Promise((ok) => setTimeout(ok, 50));
  return got();
}
/* until `fn(state)` holds for the widget boxes, or 4 s; the last state either way */
async function settle(page, fn) {
  let st;
  for (const end = Date.now() + 4000; ;) {
    st = { an: await box(page, 'analyzer'), tally: await box(page, 'tally') };
    if (fn(st) || Date.now() > end) return st;
    await page.waitForTimeout(80);
  }
}

async function signInAndPlay(page, base) {
  await page.goto(base + '/play.html', { waitUntil: 'load', timeout: 60000 });
  await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
  await page.fill('input[name=email]', 'qa@example.test');
  await page.fill('input[name=password]', 'not-a-real-password');
  await page.click('.auth-submit');
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
  await page.click('[data-app="play"][data-slot="0"]');
  return wait(page, () => document.querySelector('.hs-launchers'));
}

/* TW-9 THE WORDS (Tyler 2026-10-24: "this is weird dialogue"; 2026-11-11: Tamsin in the first person, one line per state,
   src/data/text/tally.js): her first-visit line is her story, and no line her window or the HUD shows keeps the riddles it replaced.
   The source scan (no string in her data, window, HUD, refusals, alerts or the log keeps them) is pure: tests/tally-window-pure.mjs TW-9. */
const FIRST_LINE = 'Rats took over my mill, so now I pay people to hunt. Take a task, do it, and come back for your pay.';
const OLD_WORDS = /half of the stick|piece for your back|tally-keeper|picks for|her pick for you|tallies a day|you hold no tally|loads from the server|Tamsin has work/i;
/* TW-18 (page side): every dot DRAWN in `root` (a text dot wider than 0 px, or a src/render/format.js sepHtml dot: hunt.css
   .hh-sep's fill on its space) has words on its own line on both sides: no line starts or ends on one (the v0.2.130 gate
   "Meadowbrook Thicket ·" / "Level 5", the v0.2.131 gate "Level 22" / "· uncommon"), with `root` as drawn or squeezed to `px`. */
const DANGLING_DOTS = ({ root, px }) => {
  const w = document.querySelector(root);
  if (!w) return ['no ' + root];
  const was = w.style.width;
  if (px) w.style.width = px + 'px';
  const lines = [], dots = [];
  const say = (e) => (e.closest('li, p, header, small') || e).textContent.replace(/\u00a0/g, ' ').trim().slice(0, 60);
  for (let it = document.createTreeWalker(w, NodeFilter.SHOW_TEXT), n; (n = it.nextNode());) {
    if (!n.data.trim() || !n.parentElement || !n.parentElement.getClientRects().length) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    for (const b of r.getClientRects()) if (b.width) lines.push(b);
    for (let k = n.data.indexOf('·'); k >= 0; k = n.data.indexOf('·', k + 1)) {
      const d = document.createRange(); d.setStart(n, k); d.setEnd(n, k + 1);
      const b = d.getBoundingClientRect(); if (b.width) dots.push([b, say(n.parentElement)]);
    }
  }
  w.querySelectorAll('.hh-sep').forEach((e) => { const b = e.getBoundingClientRect(); if (b.width > 0.5 && e.getClientRects().length) dots.push([b, say(e)]); });
  const same = (x, y) => Math.abs((x.top + x.bottom) / 2 - (y.top + y.bottom) / 2) < Math.min(x.height, y.height) / 2;
  const out = dots.filter(([d]) => !(lines.some((l) => same(l, d) && l.left < d.left - 1) && lines.some((l) => same(l, d) && l.right > d.right + 1)))
    .map(([, words]) => 'dangles: ' + words);
  w.style.width = was;
  return out;
};
/* TW-19 (page side): each coach body as the town draws it (a .hs-pointer: its title, then the words), at every card width from a
   phone's to the desktop's: [] when the last line always holds two words or more. */
const COACH_BODIES = [COACH_TEXT.tamsins_task.replace('{label}', 'Giant Rats').replace('{count}', '25'),
  COACH_TEXT.tamsins_task_in.replace('{label}', 'Giant Rats').replace('{weight}', 'medium')];
const LONE_LAST_WORD = (bodies) => {
  const out = [];
  for (const body of bodies) {
    for (let px = 200; px <= 420; px += 4) {
      const town = document.createElement('div'), p = document.createElement('div');
      town.className = 'hs-launchers';
      p.className = 'hs-pointer';
      p.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;width:' + px + 'px';
      p.innerHTML = '<b>Tamsin\'s rats</b> <span class="hs-coach-text"></span>';
      p.lastChild.textContent = body;
      town.appendChild(p);
      document.body.appendChild(town);
      const n = p.lastChild.firstChild, s = n.data.trimEnd(), last = s.lastIndexOf(' ');
      const at = (k) => { const r = document.createRange(); r.setStart(n, k); r.setEnd(n, k + 1); return r.getBoundingClientRect().top; };
      if (at(last + 1) - at(last - 1) > 2) out.push(px + ' px: ' + s.slice(last + 1));
      town.remove();
    }
  }
  return out;
};
/* TW-14: what she says and shows in one state, read off her window. */
const STATE = () => { const w = document.querySelector('[data-hs-win="tally"]'); const e = w.querySelector('.ht-entry');
  return { voice: w.querySelector('.ht-voice').textContent, day: w.querySelector('.ht-day-paid').textContent, read: w.querySelector('.ht-day').innerText.replace(/\u00a0/g, ' '), full: w.querySelector('.ht-day').classList.contains('is-full'),
    entries: w.querySelectorAll('.ht-entry').length, rows: w.querySelectorAll('.ht-row').length, why: w.querySelector('.ht-board-why').classList.contains('is-on') ? w.querySelector('.ht-board-why span').textContent : '',
    first: e && { task: e.getAttribute('data-task'), cut: e.querySelectorAll('.ht-five i.is-cut').length, done: e.classList.contains('is-done'), get: e.querySelector('.ht-get').textContent, where: e.querySelector('.ht-where').textContent },
    takes: Array.from(w.querySelectorAll('.ht-take')).map((b) => b.disabled) }; };

/* TW-18 NO WORDS OR SEPARATORS DRAWN BY CSS (lane a-first-board-copy, 2026-11-13): the stylesheet scan is pure and runs in Node
   (tests/tally-window-pure.mjs TW-18); the page side here reads the dots as drawn (DANGLING_DOTS). */

/* A mutant needs ONE red rule (hunt-screen's stopAtFirst): its run stops at the first, so a planted defect costs one page block, not
   every rule after it (each mutant ran ALL rules, 52-121 s). The clean control and the plain run read every rule. */
const STOP = Symbol('first red');
async function checks(overrides, shots, { stopAtFirst = false } = {}) {
  const fails = [];
  if (stopAtFirst) fails.push = function (...a) { Array.prototype.push.apply(this, a); throw STOP; };
  const { server, port } = await serve(overrides);
  const browser = await leaseBrowser(chromium);
  const W = '[data-hs-win="tally"] ';
  const open = async (sections, answers, board, weighted, init) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    page.setDefaultNavigationTimeout(60000);   // a load on a busy machine is no rule of this test
    if (init) await page.addInitScript(init);
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    const s = { env: Object.assign(clone(BASE_ENV), sections), version: 1, calls: [], answers: answers || {}, board: board || clone(BOARD), weighted: weighted || null };
    await stub(page, s);
    const up = await signInAndPlay(page, 'http://127.0.0.1:' + port);
    return { ctx, page, errors, s, up };
  };
  /* Q, her window, and THEN her board's answer: the window opens before hr_tally_view answers, so a rule that read the rows after a fixed
     300 ms read an empty list on a slow runner (TW-21, run 51031153327). A board that never comes is left to the rule to say. */
  const show = async (page) => {
    await page.keyboard.press('q');
    if (!(await wait(page, () => document.querySelector('[data-hs-win="tally"] .hw-tally'), null, 4000))) return false;
    await wait(page, () => { const w = document.querySelector('[data-hs-win="tally"] .ht-wait'); return w && !w.classList.contains('is-on'); }, null, 4000);
    return true;
  };
  const sent = (s, n) => s.calls.filter((c) => c.name === n);
  const press = async (page, sel, rule) => { try { await page.click(sel, { timeout: 1500 }); return true; } catch { fails.push(rule + ' could not press ' + sel); return false; } };
  const tap = async (page, sel, rule) => { try { await page.tap(sel, { timeout: 1500 }); return true; } catch { fails.push(rule + ' could not tap ' + sel); return false; } };
  const txt = (page, sel) => page.evaluate((q) => { const e = document.querySelector(q); return e ? e.textContent : null; }, sel);
  const idle = (page) => wait(page, () => !document.querySelector('[data-hs-win="tally"] .hw-tally.is-pending'), null, 4000);
  const off = (page, sel) => page.evaluate((q) => { const e = document.querySelector(q); return !e || e.disabled; }, sel);
  try {
    { // TW-1, TW-2, TW-3, TW-6: a Level 17 hero, so the Glade's row (Level 16) is the nearest and stands over Wickstead's
      const { ctx, page, errors, s, up } = await open(Object.assign(clone(TOWN), { level: { xp: charXpForLevel(17), level: 17, into: 0, need: 100 } }));
      const opened = up && await show(page);
      if (!opened) fails.push('TW-1 her window did not open from Q');
      else {
        /* the two held tasks leave her board: of the four rows she answered, the two not held are listed */
        await wait(page, () => document.querySelectorAll('[data-hs-win="tally"] .ht-row').length === 2, null, 4000);
        if (errors.length) fails.push('TW-1 console errors: ' + errors.join(' | ').slice(0, 300));
        const entries = await page.evaluate((cut) => [...document.querySelectorAll('[data-hs-win="tally"] .ht-entry')].map((li) => ({
          task: li.getAttribute('data-task'), name: li.querySelector('.ht-entry-top > b').textContent, count: li.querySelector('.ht-count').innerText,
          get: li.querySelector('.ht-get').textContent, done: li.classList.contains('is-done'), cut: li.querySelectorAll('.ht-five i.is-cut').length, icon: !!li.querySelector('.ht-pocket .hh-icon'),
          face: li.querySelector('.ht-face img')?.getAttribute('src') || null, hasFace: li.classList.contains('has-face'), faceBox: Math.round(li.querySelector('.ht-face').getBoundingClientRect().width),
          where: li.querySelector('.ht-where').textContent, go: li.querySelector('.ht-where .hs-goto')?.getAttribute('data-hs-goto') || null })));
        const wolves = entries[0], rats = entries[1];
        if (entries.length !== 2 || wolves.task !== 'thicket_gray_wolves' || wolves.name !== 'Gray Wolves' || wolves.count !== '112 / 200' || wolves.cut !== 5 || wolves.done
          || wolves.get !== 'Reward per Hero: 480 gp and an Apprentice Robe Top. If a hero already wears equal or better gear in that slot, another item is given instead.' || !wolves.icon || wolves.where !== 'Meadowbrook Thicket' || wolves.go !== 'hunts|meadowbrook_thicket|') fails.push('TW-1 the wolves\' entry reads ' + JSON.stringify(wolves));
        if (!rats || rats.count !== '120 / 120' || rats.cut !== 10 || !rats.done || !/^Complete\. Paying out… Reward per Hero: 100 gp and 4 Slime Gel$/.test(rats.get)) fails.push('TW-1 the done entry reads ' + JSON.stringify(rats));
        /* TW-17 THE CREATURE'S HEAD (art brief 15): an entry whose creature has a head set draws it, 32 px, in its own well beside the name; the pick keeps its pocket */
        if (!wolves.hasFace || wolves.face !== 'assets/icons-bundle/pixel/heads/gray_wolf.png' || !rats.hasFace || rats.face !== 'assets/icons-bundle/pixel/heads/rat.png' || wolves.faceBox !== 44 || !wolves.icon) fails.push('TW-17 the entries\' heads read ' + JSON.stringify([wolves.face, wolves.hasFace, wolves.faceBox, wolves.icon, rats.face]));
        /* `read`: the day's count as a text reader gets it (fresh-account play 11-13: "Paid today 0 of 3resets in 24 h", the dot was CSS) */
        const head = await page.evaluate(() => ({ day: document.querySelector('[data-hs-win="tally"] .ht-day-paid').textContent, reset: document.querySelector('[data-hs-win="tally"] .ht-day-new').textContent,
          read: document.querySelector('[data-hs-win="tally"] .ht-day').innerText, where: document.querySelector('[data-hs-win="tally"] .ht-row[data-task="glade_poachers"] .ht-row-name small')?.innerText,
          who: document.querySelector('[data-hs-win="tally"] .ht-who').textContent, mine: document.querySelector('[data-hs-win="tally"] .ht-mine-head small').textContent, voice: document.querySelector('[data-hs-win="tally"] .ht-voice').textContent }));
        const sp = (s) => String(s).replace(/\u00a0/g, ' ');
        if (head.who !== 'Tamsin Reeve' || head.day !== 'Paid Today: 1 / 3' || head.reset !== '' || sp(head.read).trim() !== 'Paid Today: 1 / 3' || sp(head.where) !== 'Mosslight Glade\nLevel 16, about 25m' || head.mine !== '2 of 3') fails.push('TW-1 her line\'s head reads ' + JSON.stringify(head));
        /* TW-18 NO LINE ENDS ON A DOT (the v0.2.130 gate: "Meadowbrook Thicket ·" / "Level 5"): her window as drawn and squeezed to a phone's 300 px */
        for (const px of [0, 300]) {
          const dangling = await page.evaluate(DANGLING_DOTS, { root: '[data-hs-win="tally"]', px });
          if (dangling.length) fails.push('TW-18 at ' + (px || 'full') + ' width a line ends on a dot: ' + JSON.stringify(dangling.slice(0, 3)));
        }
        /* TW-19 A COACH CARD'S BODY NEVER ENDS ON ONE WORD (the gate: "…gold and a" / "helmet.", desktop and phone), at every card width */
        const lone = await page.evaluate(LONE_LAST_WORD, COACH_BODIES);
        if (lone.length) fails.push('TW-19 a coach card ends on one word: ' + JSON.stringify(lone.slice(0, 3)));
        if (head.voice !== 'That\'s all 120. Let me get your pay.') fails.push('TW-14 with a done task in town she says ' + JSON.stringify(head.voice));
        /* TW-1 THE BOX ON A HELD TASK SAYS WHAT IT DOES (audit 2026-11-15 F6: it read "Keep" beside Abandon): its label names taking the task again, its hover both states */
        const box = await page.evaluate(() => { const l = document.querySelector('[data-hs-win="tally"] .ht-entry[data-task="thicket_gray_wolves"] .ht-keep'); return l && { label: l.textContent, why: l.getAttribute('title') }; });
        if (!box || box.label !== 'Repeat' || box.why !== 'Takes this task again as soon as Tamsin pays for it.') fails.push('TW-1 the box on a held task reads ' + JSON.stringify(box));
        /* TW-9 no line on screen keeps the riddles (Tyler 2026-10-24: "this is weird dialogue") */
        const all = await page.evaluate(() => (document.querySelector('[data-hs-win="tally"]') || {}).textContent + ' ' + (document.querySelector('.hs-tally') || {}).textContent);
        if (OLD_WORDS.test(all)) fails.push('TW-9 her window still says "' + OLD_WORDS.exec(all)[0] + '"');
        const row = await page.evaluate(() => { const li = document.querySelector('[data-hs-win="tally"] .ht-row[data-task="glade_poachers"]'); return li && { name: li.querySelector('.ht-row-name b').textContent,
          go: li.querySelector('.ht-row-go .hs-goto')?.getAttribute('data-hs-goto'), ground: li.querySelector('.ht-row-go').textContent, lvl: li.querySelector('.ht-row-lvl').textContent,
          gold: li.querySelector('.ht-pay b').textContent, piece: li.querySelector('.ht-pay-name').textContent, icon: !!li.querySelector('.ht-pocket .hh-icon'), take: li.querySelector('.ht-take').textContent }; });
        if (!row || row.name !== '60 Glade Poachers' || row.go !== 'hunts|mosslight_glade|' || row.ground !== 'Mosslight Glade' || sp(row.lvl) !== 'Level 16, about 25m' || row.gold !== '920\u00a0gp' || row.piece !== 'Adept Hat' || !row.icon || row.take !== 'Take') fails.push('TW-1 the board row reads ' + JSON.stringify(row));
        /* a party's pay is longer ("18,400 gp per Hero"): it wraps in its own column, never under Take (phone review 2026-12-29) */
        const over = await page.evaluate(() => { const b = document.querySelector('[data-hs-win="tally"] .ht-row .ht-pay b'), was = b.textContent; b.textContent = '18,400\u00a0gp per Hero'; const o = b.scrollWidth - b.closest('.ht-pay').clientWidth; b.textContent = was; return o; });
        if (over > 0) fails.push('TW-1 a party\'s pay runs ' + over + ' px out of its column');
        /* TW-15 SHE GIVES IT ONCE (the mock lane 2026-11-11): the Adept Hat is on two rows, so her board says so, ONCE over its rows (the v0.2.130
           gate: the note sat under 5 of 6 rows). sharedPieces read pick.pick while tally-intents.js hands it over as pick.kind, so it never showed. */
        const once = await page.evaluate(() => { const w = document.querySelector('[data-hs-win="tally"]');
          return { notes: [...w.querySelectorAll('.ht-board-once')].filter((n) => n.getClientRects().length).map((n) => n.textContent), told: (w.textContent.match(/First Completed Task Only/g) || []).length }; });
        if (once.notes.length !== 1 || !/^First Completed Task Only: Adept Hat$/.test(once.notes[0]) || once.told !== 1) fails.push('TW-15 the once note reads ' + JSON.stringify(once));
        // TW-2: the visit hands the done task in, once
        await idle(page);
        const cl = sent(s, 'hr_tally_collect');
        if (cl.length !== 1 || Object.keys(cl[0].body).sort().join() !== 'p_idem,p_slot' || cl[0].body.p_slot !== 0) fails.push('TW-2 the visit sent ' + JSON.stringify(cl.map((c) => c.body)));
        if ((await txt(page, W + '.hh-intent-msg')) !== 'Tamsin paid for 1 task') fails.push('TW-2 after the visit the line reads ' + JSON.stringify(await txt(page, W + '.hh-intent-msg')));
        // TW-3: Take
        /* TW-23 THE NEXT ROW STAYS UNDER THE POINTER (playtest loop 23: the take grew her tallies above, the board slid, the next press took
           the wrong task): the server's answer holds the task, so her tallies grow and the row leaves her board, and the row below stays put */
        const topOf = (task) => page.evaluate((q) => { const li = document.querySelector('[data-hs-win="tally"] .ht-row[data-task="' + q + '"]'); return li ? li.getBoundingClientRect().top : null; }, task);
        /* her note stands over the rows now, so this Take can start under the fold: a player scrolls to it first, and what is measured is the move after the press */
        await page.locator(W + '.ht-row[data-task="glade_poachers"] .ht-take').scrollIntoViewIfNeeded();
        const nextBefore = await topOf('wickstead_turncoats');
        s.env.tally = clone(TALLY3);
        s.board = Object.assign(clone(BOARD), { tally: clone(TALLY3), board: BOARD.board.map((r) => (r.task === 'glade_poachers' ? Object.assign(clone(r), { held: true }) : r)) });
        await press(page, W + '.ht-row[data-task="glade_poachers"] .ht-take', 'TW-3');
        await page.waitForTimeout(60);
        if (!(await off(page, W + '[data-hs-act="weight"]'))) fails.push('TW-3 a control stayed on while the take was in flight');
        await idle(page);
        const tk = sent(s, 'hr_tally_accept');
        if (tk.length !== 1 || tk[0].body.p_task !== 'glade_poachers' || tk[0].body.p_slot !== 0 || tk[0].body.p_weight !== null
          || Object.keys(tk[0].body).sort().join() !== 'p_idem,p_slot,p_task,p_weight') fails.push('TW-3 Take sent ' + JSON.stringify(tk.map((c) => c.body)));
        const grown = await wait(page, () => document.querySelectorAll('[data-hs-win="tally"] .ht-entry').length === 3 && !document.querySelector('[data-hs-win="tally"] .ht-row[data-task="glade_poachers"]'), null, 4000);
        await page.waitForTimeout(150);
        const nextAfter = await topOf('wickstead_turncoats');
        if (!grown || nextBefore === null || nextAfter === null || Math.abs(nextAfter - nextBefore) > 2) fails.push('TW-23 after a Take the next row moved from ' + nextBefore + ' to ' + nextAfter + ' px (her tallies grown: ' + grown + ')');
        // TW-6: the HUD and the hunt list
        const hud = await page.evaluate(() => [...document.querySelectorAll('.hs-tally-row span:first-child')].map((e) => e.textContent));
        if (!hud.includes('Gray Wolves 112/200')) fails.push('TW-6 the HUD tally reads ' + JSON.stringify(hud));
        /* a done task says how it is paid, under its line (lane/b-first-hour: "· Done" never said to come home); one
           still counting says nothing more */
        const rowsSaid = await page.evaluate(() => [...document.querySelectorAll('.hs-tally-row')].map((li) => [li.querySelector('span').textContent, (li.querySelector('.hs-tally-wait') || {}).textContent || '']));
        const doneRow = rowsSaid.find(([l]) => / done$/.test(l));
        if (!doneRow || !/Tamsin|bag/.test(doneRow[1]) || /^Done/.test(doneRow[1])) fails.push('TW-6 the HUD\'s done task says how it is paid: ' + JSON.stringify(rowsSaid));
        if (rowsSaid.some(([l, w]) => !/ done$/.test(l) && w)) fails.push('TW-6 a task still counting has a pay line: ' + JSON.stringify(rowsSaid));
        await page.keyboard.press('h');
        await wait(page, () => document.querySelector('[data-hs-win="hunts"] .hw-hunt[data-hunt="meadowbrook_thicket"]'), null, 4000);
        const card = await txt(page, '[data-hs-win="hunts"] .hw-hunt[data-hunt="meadowbrook_thicket"] .hw-hunt-tally');
        if (card !== 'Gray Wolves 112/200') fails.push('TW-6 the Thicket\'s hunt line reads ' + JSON.stringify(card));
        /* TW-18 the Hunts list too (its tally line, band and advice): as drawn and squeezed to a phone's 300 px */
        for (const px of [0, 300]) {
          const dangling = await page.evaluate(DANGLING_DOTS, { root: '[data-hs-win="hunts"] .hw-hunt-list', px });
          if (dangling.length) fails.push('TW-18 at ' + (px || 'full') + ' width a Hunts line starts or ends on a dot: ' + JSON.stringify(dangling.slice(0, 3)));
        }
      }
      await ctx.close();
    }
    { // TW-4
      const { ctx, page, up } = await open(clone(TOWN), { hr_tally_accept: { ok: false, error: 'tally_full', held_max: 3 } });
      if (!(up && await show(page))) fails.push('TW-4 her window did not open');
      else {
        await wait(page, () => document.querySelectorAll('[data-hs-win="tally"] .ht-row').length === 2, null, 4000);
        await idle(page);
        await press(page, W + '.ht-row[data-task="glade_poachers"] .ht-take', 'TW-4');
        await idle(page);
        const line = await txt(page, W + '.hh-intent-msg');
        if (!/^Your tally is full/.test(line || '')) fails.push('TW-4 a refused take reads ' + JSON.stringify(line));
      }
      await ctx.close();
    }
    { // TW-5: hunting (the fixture's own hunt)
      const { ctx, page, s, up } = await open({ tally: clone(TALLY) }, null, Object.assign(clone(BOARD), { hunting: true }));
      if (!(up && await show(page))) fails.push('TW-5 her window did not open while hunting');
      else {
        await wait(page, () => document.querySelectorAll('[data-hs-win="tally"] .ht-row').length === 2, null, 4000);
        await page.waitForTimeout(500);
        if (!(await off(page, W + '.ht-row[data-task="glade_poachers"] .ht-take'))) fails.push('TW-5 Take is on while hunting');
        if (sent(s, 'hr_tally_collect').length) fails.push('TW-5 a done task was handed in mid-hunt');
        /* TW-5b A MOUSE PRESS ON THE GREY TAKE SAYS WHY (playtest loop 24: it "did nothing", the why-line out of the eye's way) */
        const box = await page.evaluate((q) => { document.querySelector(q).scrollIntoView({ block: 'center' }); const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, W + '.ht-row[data-task="glade_poachers"] .ht-take');
        await page.mouse.click(box[0], box[1]);
        const bubble = await page.evaluate(() => { const e = document.querySelector('.hs-off-why'); return e ? e.textContent : null; });
        if (bubble !== 'Tasks can only be taken in town.') fails.push('TW-5b a mouse press on the grey Take says ' + JSON.stringify(bubble));
        const hunting = await page.evaluate(() => { const w = document.querySelector('[data-hs-win="tally"]'); const why = w.querySelector('.ht-board-why');
          return { why: why.classList.contains('is-on') ? why.querySelector('span').textContent : '', voice: w.querySelector('.ht-voice').textContent,
            done: w.querySelector('.ht-entry[data-task="cellar_giant_rats"] .ht-get').textContent, where: w.querySelector('.ht-entry[data-task="thicket_gray_wolves"] .ht-where').textContent }; });
        if (hunting.why !== 'Tasks can only be taken in town.') fails.push('TW-5 hunting, her board reads ' + JSON.stringify(hunting.why));
        if (hunting.voice !== 'That\'s all 120. Come back to town and I\'ll pay you.') fails.push('TW-14 done while hunting she says ' + JSON.stringify(hunting.voice));
        if (!/^Complete\. Collect in town\. Reward per Hero: /.test(hunting.done)) fails.push('TW-5 the done entry reads ' + JSON.stringify(hunting.done));
        /* hunting the Cellar, the wolves' entry says its ground is not this one */
        if (hunting.where.replace(/\u00a0/g, ' ') !== 'Meadowbrook Thicket · Not counting here') fails.push('TW-5 the wolves\' entry reads ' + JSON.stringify(hunting.where));
      }
      await ctx.close();
    }
    { // TW-8 (v0.2.37 run 40020854780): with three tasks held, hunting, the HUD's tally sits on no World panel
      const over = () => page8.evaluate(() => {
        const els = Array.from(document.querySelectorAll('[data-hs-hud="world"] [data-hs-widget]')).map((e) => [e.getAttribute('data-hs-widget'), e.getBoundingClientRect()]);
        const out = [];
        for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
          const [a, p] = els[i], [b, q] = els[j];
          if (p.width && q.width && p.left < q.right - 1 && p.right > q.left + 1 && p.top < q.bottom - 1 && p.bottom > q.top + 1) out.push(a + ' x ' + b);
        }
        return out;
      });
      const { ctx, page: page8, up } = await open({ tally: clone(TALLY3) });
      /* AT A LAPTOP'S 1366x768 the lines themselves show, under the analyzer: the panel's box alone said nothing (a 32 px head and no row) */
      const rowsSeen = () => page8.evaluate(() => { const l = document.querySelector('[data-hs-widget="tally"] .hs-tally-list'); if (!l) return null; const b = l.getBoundingClientRect(); return Array.from(l.querySelectorAll('.hs-tally-row')).filter((r) => { const q = r.getBoundingClientRect(); return q.height > 0 && q.top >= b.top - 1 && q.bottom <= b.bottom + 1; }).length; });
      const shown = up && await wait(page8, () => document.querySelectorAll('[data-hs-widget="tally"] .hs-tally-row').length === 3
        && !!document.querySelector('[data-hs-hud="world"] [data-hs-widget="analyzer"]'));
      if (!shown) fails.push('TW-8 the three held tallies and the analyzer never showed while hunting');
      else {
        await page8.setViewportSize({ width: 1366, height: 768 });
        await page8.waitForTimeout(600);
        const seen = await rowsSeen();
        if (seen !== 3) fails.push('TW-8 at 1366x768 the Tally shows ' + seen + ' of its 3 lines');
        for (const vp of [{ width: 1440, height: 900 }, { width: 1100, height: 800 }, { width: 1024, height: 700 }]) {
          await page8.setViewportSize(vp);
          await page8.waitForTimeout(500);
          let o = await over();
          for (const end = Date.now() + 3000; o.length && Date.now() < end; o = await over()) await page8.waitForTimeout(100);
          if (o.length) fails.push('TW-8 the HUD panels overlap at ' + vp.width + 'x' + vp.height + ': ' + o.join(', '));
        }
      }
      await ctx.close();
    }
    { // TW-8 BESIDE A DOCKED WINDOW (v0.2.130 visual gate D1, 1440x900: the bag open in a hunt slid the Tally left under the analyzer,
      // squeezed to 51 px, its list 7 px for a 31 px row, "Giant Rats 0/25" cut through the letters; and the shell's observer looped)
      /* the init script tags every element the page's ResizeObservers watch (read for Chat below); it changes no behaviour */
      const tagWatched = () => { const o = ResizeObserver.prototype.observe; ResizeObserver.prototype.observe = function (el, opts) { (window.__roWatched = window.__roWatched || new Set()).add(el); return o.call(this, el, opts); }; };
      const { ctx, page, errors, up } = await open({ tally: Object.assign(clone(TALLY), { held: [TALLY.held[1]] }) }, undefined, undefined, undefined, tagWatched);
      const shown = up && await wait(page, () => document.querySelectorAll('[data-hs-widget="tally"] .hs-tally-row').length === 1);
      if (!shown) fails.push('TW-8 docked: the held tally never showed while hunting');
      else {
        /* the loop error is an ErrorEvent on the window, not a console line */
        await page.evaluate(() => { window.__roLoop = 0; window.addEventListener('error', (e) => { if (/ResizeObserver/.test(e.message || '')) window.__roLoop++; }); });
        /* in a hunt Chat stands only where the player opens it (chat-social CW-8d): Enter, then out of its field */
        await page.keyboard.press('Enter');
        await wait(page, () => document.querySelector('.hs-win.is-home[data-hs-win="chat"]'), null, 3000);
        await page.keyboard.press('Escape');
        /* the analyzer's sections open (tall, 560 px): with it waiting under a docked window each layout pass re-fired the shell's
           observer on its own writes and looped (lane/layout-loop, shell.js settledObserver) */
        for (const b of await page.$$('[data-hs-widget="analyzer"] .ha-fold[aria-expanded="false"]')) await b.click();
        await page.waitForTimeout(300);
        /* THE HIDDEN ANALYZER'S FOOT, READ BESIDE A SHORT WINDOW (lane/set-reds-1211e, run 48858376318 in-page-48: the stack-under-a-hidden-
           analyzer mutant escaped). A Tally stacked under the hidden box lands below its foot; beside a window that reaches past that foot
           (measured on set/v0.3.8 aa16f6411b: the bag's foot 639 and the Character sheet's 591, the hidden analyzer's 571) it still slides
           left of the dock, and the pass's second stack puts it back, so nothing on screen differs. Only beside a window that ends ABOVE the foot does it stay in the column under
           the hidden box. The Party window (Y) is that window here, and `short` proves it was (a check that read nothing is no pass). */
        let short = '';
        for (const [key, id] of [['b', 'inventory'], ['c', 'character'], ['y', 'hunt-party']]) {
          await page.keyboard.press(key);
          if (!(await waitWin(page, id, 3000))) { fails.push('TW-8 docked: ' + id + ' did not open'); continue; }
          await page.waitForTimeout(700);
          if (id === 'hunt-party') {
            short = await page.evaluate(() => {
              const a = document.querySelector('[data-hs-widget="analyzer"]'), w = document.querySelector('.hs-win[data-hs-win="hunt-party"]');
              if (!a || !w || !a.offsetWidth) return 'the analyzer is not drawn';
              if (!a.classList.contains('is-under-dock')) return 'the analyzer does not wait under the Party window';
              const p = a.getBoundingClientRect(), q = w.getBoundingClientRect();
              return q.bottom < p.bottom ? 'ok' : 'the Party window (foot ' + Math.round(q.bottom) + ') reaches past the hidden analyzer\'s foot (' + Math.round(p.bottom) + ')';
            });
          }
          const cut = await page.evaluate(() => {
            const t = document.querySelector('[data-hs-widget="tally"]');
            if (!t || !t.offsetWidth || t.classList.contains('is-under-dock')) return '';   // waiting beside the dock, not squeezed
            const l = t.querySelector('.hs-tally-list'), b = l.getBoundingClientRect();
            const bad = Array.from(l.querySelectorAll('.hs-tally-row')).filter((r) => { const q = r.getBoundingClientRect(); return !(q.top >= b.top - 1 && q.bottom <= b.bottom + 1); });
            return bad.length ? 'its list shows ' + Math.round(b.height) + ' px, a row is ' + Math.round(bad[0].getBoundingClientRect().height) + ' px (--hs-room ' + t.style.getPropertyValue('--hs-room') + ')' : '';
          });
          /* the analyzer waiting under the dock is in nobody's way: the Tally never stacks under its hidden box (widget-stack.js) */
          const hid = await page.evaluate(() => {
            const a = document.querySelector('[data-hs-widget="analyzer"]'), t = document.querySelector('[data-hs-widget="tally"]');
            if (!a || !t || !a.classList.contains('is-under-dock') || !t.offsetWidth) return '';
            const p = a.getBoundingClientRect(), q = t.getBoundingClientRect();
            return q.top >= p.bottom ? 'the Tally (top ' + Math.round(q.top) + ') stacks under the hidden analyzer (foot ' + Math.round(p.bottom) + ')' : '';
          });
          if (hid) fails.push('TW-8 docked: with ' + id + ' open ' + hid);
          if (cut) fails.push('TW-8 docked: with ' + id + ' open the Tally is cut: ' + cut);
          await page.keyboard.press(key);
          await page.waitForTimeout(400);
        }
        if (short !== 'ok') fails.push('TW-8 docked: the Tally beside a window shorter than the hidden analyzer is not read: ' + (short || 'the Party window never opened'));
        /* Chat at its home is sized by capDock inside the observer's own pass (shell.js), so the observer must not watch it: watched, any
           pass that moves its cap loops. Read from the page's own observer (the init script below tags what it watches), since nothing in
           this hunt moves Chat's cap any more (lane/c-first-hour: Chat never moves for the coach card). */
        const chat = await page.evaluate(() => { const w = document.querySelector('.hs-win.is-home[data-hs-win="chat"]'); return w ? { watched: !!(window.__roWatched && window.__roWatched.has(w)), any: window.__roWatched ? window.__roWatched.size : 0 } : null; });
        if (!chat) fails.push('TW-8 docked: Chat never stood at its home, so its place in the layout pass is not proven');
        else if (!chat.any) fails.push('TW-8 docked: the page\'s layout observer watched nothing, so the watch on Chat is not read');
        else if (chat.watched) fails.push('TW-8 docked: Chat at its home is watched by the layout observer, which sizes it in its own pass (a loop)');
        const loop = errors.filter((e) => /ResizeObserver/.test(e));
        const roLoop = await page.evaluate(() => window.__roLoop);
        if (roLoop) loop.push(roLoop + ' window error(s): ResizeObserver loop completed with undelivered notifications');
        if (loop.length) fails.push('TW-8 docked: the layout loops (' + loop.length + 'x ' + loop[0] + ')');
      }
      await ctx.close();
    }
    { // TW-8 on the phone (922x423, landscape): a player who shows the tally there (HUD layout) gets it under the hunt bar
      const phoneLayout = { client_state: { hudLayout: { phone: { tally: { visible: true } } } } };
      const ctx = await browser.newContext({ viewport: { width: 922, height: 423 }, hasTouch: true, isMobile: false });
      const page = await ctx.newPage();
      page.setDefaultTimeout(6000); page.setDefaultNavigationTimeout(60000);
      const s = { env: Object.assign(clone(BASE_ENV), { tally: clone(TALLY3) }, phoneLayout), version: 1, calls: [], answers: {}, board: clone(BOARD) };
      await stub(page, s);
      const up = await signInAndPlay(page, 'http://127.0.0.1:' + port);
      const shown = up && await wait(page, () => document.querySelectorAll('[data-hs-widget="tally"] .hs-tally-row').length === 3
        && !!document.querySelector('[data-hs-hud="world"] [data-hs-widget="hunt-topbar"]'));
      if (!shown) fails.push('TW-8 the phone never showed the tally the player asked for');
      else {
        await page.waitForTimeout(500);
        const o = await page.evaluate(() => {
          const els = Array.from(document.querySelectorAll('[data-hs-hud="world"] [data-hs-widget]')).map((e) => [e.getAttribute('data-hs-widget'), e.getBoundingClientRect()]);
          const out = [];
          for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
            const [a, p] = els[i], [b, q] = els[j];
            if (p.width && q.width && p.left < q.right - 1 && p.right > q.left + 1 && p.top < q.bottom - 1 && p.bottom > q.top + 1) out.push(a + ' x ' + b);
          }
          const t = document.querySelector('[data-hs-widget="tally"]').getBoundingClientRect();
          if (t.bottom > innerHeight || t.right > innerWidth) out.push('tally off the screen');
          return out;
        });
        if (o.length) fails.push('TW-8 the phone HUD panels overlap: ' + o.join(', '));
      }
      await ctx.close();
    }
    { // TW-21 HER BOARD ON A PHONE (QA phone 2026-12-11, lane/qa-phone-1211): at 922x423 "Level 5 · 15–30 m alone · 15 m in a party of 4", drawn
      // unbroken, ran under the reward box. Every row's words stand left of its pocket, and no line of her board ends or starts on a dot.
      /* a Level 5 hero, so her Level 16 rows carry the longest line there is */
      const { ctx, page, up } = await open(Object.assign(clone(TOWN), { level: { xp: 100, level: 5, into: 1, need: 100 } }));
      await page.setViewportSize({ width: 922, height: 423 });
      if (!(up && await show(page))) fails.push('TW-21 her window did not open on the phone');
      else {
        await page.waitForTimeout(300);
        const rows = await page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-win="tally"] .ht-row')).filter((li) => li.getClientRects().length).map((li) => {
          const r = document.createRange(); r.selectNodeContents(li.querySelector('.ht-row-name'));
          const right = Math.max(...Array.from(r.getClientRects(), (b) => (b.width ? b.right : -Infinity)));
          return { task: li.getAttribute('data-task'), right: Math.round(right), pocket: Math.round(li.querySelector('.ht-pocket').getBoundingClientRect().left),
            lvl: li.querySelector('.ht-row-lvl').textContent.replace(/ /g, ' ') };
        }));
        /* her rows far above this hero wait behind one line (the plain-words pass 2026-12-19), so no row says "Far above your Level" beside it:
           the fold names them once, and the rows behind it are measured with the rest (a closed fold's rows still have their boxes) */
        const fold = await page.evaluate(() => { const d = document.querySelector('[data-hs-win="tally"] .ht-far-more'); return d && { open: d.open, said: d.querySelector('summary').textContent, rows: d.querySelectorAll('.ht-row').length }; });
        if (!fold || fold.open || fold.said !== '1 more task from Level 16' || fold.rows !== 1 || !rows.some((x) => x.task === 'glade_poachers' && x.lvl === 'Level 16, about 25m') || rows.some((x) => /Far above/.test(x.lvl)))
          fails.push('TW-21 CONTROL: the far row on the phone reads ' + JSON.stringify([fold, rows]));
        const under = rows.filter((x) => x.right > x.pocket);
        if (under.length) fails.push('TW-21 on the phone a row\'s words run under its reward box: ' + JSON.stringify(under));
        const dangling = await page.evaluate(DANGLING_DOTS, { root: '[data-hs-win="tally"] .ht-list', px: 0 });
        if (dangling.length) fails.push('TW-21 on the phone a board line ends or starts on a dot: ' + JSON.stringify(dangling.slice(0, 3)));
      }
      await ctx.close();
      /* with every task far above the hero none folds, and a row says it beside its Level: the longest line her board draws, the one with a dot */
      const far = await open(Object.assign(clone(TOWN), { level: { xp: 100, level: 5, into: 1, need: 100 } }), null,
        Object.assign(clone(BOARD), { board: BOARD.board.filter((r) => r.task === 'glade_poachers').map((r) => Object.assign({}, r, { held: false })) }));
      await far.page.setViewportSize({ width: 922, height: 423 });
      if (!(far.up && await show(far.page))) fails.push('TW-21 her window did not open on the phone for the far board');
      else {
        await far.page.waitForTimeout(300);
        const row = await far.page.evaluate(() => { const li = document.querySelector('[data-hs-win="tally"] .ht-list .ht-row'); if (!li) return null;
          const r = document.createRange(); r.selectNodeContents(li.querySelector('.ht-row-name'));
          return { right: Math.round(Math.max(...Array.from(r.getClientRects(), (b) => (b.width ? b.right : -Infinity)))), pocket: Math.round(li.querySelector('.ht-pocket').getBoundingClientRect().left),
            lvl: li.querySelector('.ht-row-lvl').textContent.replace(/\u00a0/g, ' '), dots: li.querySelectorAll('.ht-row-lvl .hh-sep').length }; });
        if (!row || row.dots !== 1 || !/^Level 16, about 25m · /.test(row.lvl)) fails.push('TW-21 CONTROL: a board of far tasks alone reads ' + JSON.stringify(row));
        else if (row.right > row.pocket) fails.push('TW-21 on the phone a far row\'s words run under its reward box: ' + JSON.stringify(row));
        for (const px of [0, 340, 300, 260]) {
          const dangling = await far.page.evaluate(DANGLING_DOTS, { root: '[data-hs-win="tally"]', px });
          if (dangling.length) fails.push('TW-18 at ' + (px || 'full') + ' width a far row starts or ends on a dot: ' + JSON.stringify(dangling.slice(0, 3)));
        }
      }
      await far.ctx.close();
    }
    { // TW-8: with nothing to show (no section) the tally takes NO room: its empty box sat on the analyzer and moved the camera
      const { ctx, page, up } = await open({});
      if (!up || !(await wait(page, () => !!document.querySelector('[data-hs-hud="world"] [data-hs-widget="analyzer"]')))) fails.push('TW-8 the hunt HUD did not mount without a tally');
      else {
        await page.waitForTimeout(400);
        const box = await page.evaluate(() => { const t = document.querySelector('[data-hs-widget="tally"]'); return t ? [t.offsetWidth, t.offsetHeight] : [0, 0]; });
        if (box[0] || box[1]) fails.push('TW-8 the tally holds a ' + box.join('x') + ' box with nothing to show');
      }
      await ctx.close();
    }
    { // TW-13 HER BOARD FIRST (newcomer panel 2026-11-01): the board stands over the weight picker. A FIRST VISIT (fresh-account play 11-13: the rat row
      // read "25 gp · 4 Slime Gel" and the first Take paid a helmet; the weight line was said twice): with a weight that suits (the fixture's Leather Boots)
      // her window asks for it ONCE, then her board is the server's answer in it. No row ever names the material she would not pay, no line says the weight
      // twice, her story outlives the answer, and the Take that follows names no weight (the server holds it).
      const fresh = Object.assign(clone(TALLY), { held: [], recent: [], weight: null, paid_today: 0 });
      const { ctx, page, s, up } = await open(Object.assign(clone(TOWN), { tally: fresh }), null, clone(FIRST_BOARD), clone(FIRST_WEIGHTED));
      if (!(up && await show(page))) fails.push('TW-13 her window did not open');
      else {
        const READ = () => {
          const w = document.querySelector('[data-hs-win="tally"]'), why = w.querySelector('.ht-board-why'), r = w.querySelector('.ht-row[data-task="thicket_gray_whelps"]');
          return { first: !!(w.querySelector('.ht-list').compareDocumentPosition(w.querySelector('.ht-weights')) & Node.DOCUMENT_POSITION_FOLLOWING),
            why: why.classList.contains('is-on') ? why.querySelector('span').textContent : '', toPicker: !w.querySelector('[data-hs-act="to-weight"]').hidden,
            pay: r ? r.querySelector('.ht-pay-name').textContent : null, icon: r ? !!r.querySelector('.ht-pocket .hh-icon') : null,
            voice: w.querySelector('.ht-voice').textContent, mine: w.querySelector('.ht-mine-head').getClientRects().length > 0, folded: w.querySelector('.ht-pick-open').hidden,
            pick: w.querySelector('.ht-pick-line').textContent, msg: w.querySelector('.hh-intent-msg').textContent };
        };
        await wait(page, () => document.querySelector('[data-hs-win="tally"] .ht-row'), null, 4000);
        const before = await page.evaluate(READ);
        if (/Slime Gel/.test(before.pay || '') || before.icon) fails.push('TW-13 before the weight lands her board names what she would not pay: ' + JSON.stringify(before));
        if (before.why && before.pick && before.why === before.pick) fails.push('TW-13 the weight line is said twice: ' + JSON.stringify(before));
        const landed = await wait(page, () => /Leather Hood/.test(document.querySelector('[data-hs-win="tally"] .ht-row[data-task="thicket_gray_whelps"] .ht-pay-name')?.textContent || ''), null, 5000);
        const seen = await page.evaluate(READ);
        const asks = sent(s, 'hr_tally_set');
        if (asks.length !== 1 || asks[0].body.p_weight !== 'medium' || asks[0].body.p_task !== null || asks[0].body.p_order !== null) fails.push('TW-13 a first visit asked ' + JSON.stringify(asks.map((c) => c.body)));
        if (!landed || !seen.icon) fails.push('TW-13 once the weight landed the first row reads ' + JSON.stringify(seen));
        if (!seen.first) fails.push('TW-13 the weight picker stands over her board');
        if (seen.why || seen.toPicker || seen.msg || seen.pick !== 'Reward: medium armor') fails.push('TW-13 a first visit reads ' + JSON.stringify(seen));
        /* TW-14 FIRST VISIT: her story (it outlives the weight's answer), no Your tallies section, the picker folded to one line */
        if (seen.voice !== FIRST_LINE) fails.push('TW-14 on a first visit she says ' + JSON.stringify(seen.voice));
        if (seen.mine || !seen.folded) fails.push('TW-14 a first visit shows ' + JSON.stringify({ mine: seen.mine, folded: seen.folded }));
        if (sent(s, 'hr_tally_accept').length) fails.push('TW-13 a task was taken before a press');
        await idle(page);
        await page.click('[data-hs-win="tally"] [data-hs-act="take"][data-task="thicket_gray_whelps"]', { timeout: 3000 }).catch(() => fails.push('TW-13 the first Take is not pressable'));
        await page.waitForTimeout(200);
        const tk = sent(s, 'hr_tally_accept');
        if (tk.length !== 1 || tk[0].body.p_weight !== null || tk[0].body.p_task !== 'thicket_gray_whelps') fails.push('TW-13 a first Take sent ' + JSON.stringify(tk.map((c) => c.body)));
        if (sent(s, 'hr_tally_set').length !== 1) fails.push('TW-13 the weight was asked ' + sent(s, 'hr_tally_set').length + ' times');
        /* TW-13b HER ANSWER LIES ON NO ROW (QA pass 9: "Taken: Giant Rats" stuck to the window's foot over her board's rows): on a World
           short enough that her window scrolls, the line the press left stands clear of every tally and board row */
        await page.setViewportSize({ width: 1440, height: 460 });
        await page.waitForTimeout(700);
        const lie = await page.evaluate(() => {
          const w = document.querySelector('[data-hs-win="tally"]'), msg = w && w.querySelector('.hh-intent-msg');
          if (!msg || !msg.textContent.trim()) return null;
          const body = w.querySelector('.hs-win-body'), m = msg.getBoundingClientRect();
          const rows = Array.from(w.querySelectorAll('.ht-list > li, .ht-mine > li, .hw-tally > :not(.hh-intent-msg)')).filter((li) => { const r = li.getBoundingClientRect(); return r.height > 0 && r.top < m.bottom - 1 && m.top + 1 < r.bottom; });
          return { msg: msg.textContent, under: rows.length, scrolls: !!body && body.scrollHeight > body.clientHeight + 1 };
        });
        if (!lie) fails.push('TW-13b the first Take left no line to read');
        else if (!lie.scrolls) fails.push('TW-13b CONTROL: her window does not scroll at 1440x460, so the rule reads nothing: ' + JSON.stringify(lie));
        else if (lie.under) fails.push('TW-13b her answer "' + lie.msg + '" lies on ' + lie.under + ' of her rows');
      }
      await ctx.close();
    }
    { // TW-13 the weight's ask refused (rate_limited): the window says nothing of an ask the player never made, and the first Take names the weight
      const fresh = Object.assign(clone(TALLY), { held: [], recent: [], weight: null, paid_today: 0 });
      const { ctx, page, s, up } = await open(Object.assign(clone(TOWN), { tally: fresh }), { hr_tally_set: { ok: false, error: 'rate_limited' } }, clone(FIRST_BOARD), clone(FIRST_WEIGHTED));
      if (!(up && await show(page))) fails.push('TW-13 her window did not open (refused ask)');
      else {
        await wait(page, () => document.querySelector('[data-hs-win="tally"] .ht-row'), null, 4000);
        await wait(page, () => false, null, 900);
        await idle(page);
        const msg = await txt(page, W + '.hh-intent-msg');
        if (sent(s, 'hr_tally_set').length !== 1 || msg) fails.push('TW-13 a refused weight ask was sent ' + sent(s, 'hr_tally_set').length + ' times and reads ' + JSON.stringify(msg));
        await page.click(W + '[data-hs-act="take"][data-task="thicket_gray_whelps"]', { timeout: 3000 }).catch(() => fails.push('TW-13 after a refused ask the first Take is not pressable'));
        await page.waitForTimeout(200);
        const tk = sent(s, 'hr_tally_accept');
        if (tk.length !== 1 || tk[0].body.p_weight !== 'medium') fails.push('TW-13 after a refused ask the first Take sent ' + JSON.stringify(tk.map((c) => c.body)));
      }
      await ctx.close();
    }
    { // TW-13 with nothing to go on (nothing worn, the server has not said the role): grey Takes and the line that says why, said once; never a guess, never
      // a material she would not pay, and the press over her board opens the picker in view
      const fresh = Object.assign(clone(TALLY), { held: [], recent: [], weight: null, paid_today: 0 });
      const env = Object.assign(clone(TOWN), { tally: fresh, equipment: { weapon: 'iron_sword' } });
      const { ctx, page, s, up } = await open(env, null, clone(FIRST_BOARD));
      if (!(up && await show(page))) fails.push('TW-13 her window did not open with nothing worn');
      else {
        await wait(page, () => document.querySelector('[data-hs-win="tally"] .ht-row'), null, 4000);
        await page.waitForTimeout(600);
        const seen = await page.evaluate(() => { const w = document.querySelector('[data-hs-win="tally"]'), why = w.querySelector('.ht-board-why');
          return { why: why.querySelector('span').textContent, off: Array.from(w.querySelectorAll('[data-hs-act="take"]')).every((b) => b.disabled), pick: w.querySelector('.ht-pick-line').textContent,
            pay: w.querySelector('.ht-row .ht-pay-name').textContent, toPicker: !w.querySelector('[data-hs-act="to-weight"]').hidden }; });
        if (!seen.off || !/^Select an armor weight first/.test(seen.why) || seen.pay || /armor weight first/.test(seen.pick)) fails.push('TW-13 with no worn weight and no role her board reads ' + JSON.stringify(seen));
        if (sent(s, 'hr_tally_set').length) fails.push('TW-13 with nothing to go on a weight was guessed');
        if (seen.toPicker) {
          await page.click('[data-hs-win="tally"] [data-hs-act="to-weight"]');
          await page.waitForTimeout(200);
          const inView = await page.evaluate(() => { const w = document.querySelector('[data-hs-win="tally"] .hs-win-body').getBoundingClientRect(), p = document.querySelector('[data-hs-win="tally"] .ht-weights').getBoundingClientRect(); return p.height > 0 && p.top >= w.top && p.bottom <= w.bottom; });
          if (!inView) fails.push('TW-13 the press over her board did not open the picker and bring it into view');
        } else fails.push('TW-13 with no weight there is no press to the picker');
      }
      await ctx.close();
    }
    { // TW-10 a new hero who has not met Tamsin (no weight asked, nothing held or paid): no Tally box in town; once met, her line
      const fresh = Object.assign(clone(TALLY), { held: [], recent: [], weight: null, paid_today: 0 });
      const { ctx, page, up } = await open(Object.assign(clone(TOWN), { tally: fresh }));
      const quiet =() => page.evaluate(() => { const w = document.querySelector('[data-hs-widget="tally"]'); return !w || w.classList.contains('is-quiet') || !w.getClientRects().length; });
      if (!up) fails.push('TW-10 the town did not mount');
      else {
        await page.waitForTimeout(500);
        if (!(await quiet())) fails.push('TW-10 a hero who never met Tamsin sees her Tally box beside the coach (board 2026-10-25 #13)');
      }
      await ctx.close();
      const met = await open(Object.assign(clone(TOWN), { tally: Object.assign(clone(fresh), { weight: 'light' }) }));
      if (met.up) {
        await met.page.waitForTimeout(500);
        /* it says what her tasks pay and reads as the press it is: a real click on those words opens her window (2026-12-18: a gray line nobody pressed) */
        const go = await met.page.$('[data-hs-widget="tally"] .hs-tally-go');
        const line = await met.page.evaluate(() => (document.querySelector('[data-hs-widget="tally"] .hs-tally-none') || {}).innerText || '');
        if (line.replace(/\s+/g, ' ') !== "Kill tasks pay gold and armor Open Tamsin's Board") fails.push('TW-10 once met (a weight asked), the empty Tally box reads ' + JSON.stringify(line));
        if (shots) await met.page.screenshot({ path: join(shots, 'tally-none-1440x900.png') });
        if (go) await go.click({ timeout: 3000 }).catch(() => null);
        if (!(await wait(met.page, () => document.querySelector('[data-hs-win="tally"]:not(.is-leaving)'), null, 3000))) fails.push('TW-10 a press on "Open Tamsin\'s board" opens nothing');
      }
      await met.ctx.close();
    }
    { // TW-18 THE COACH CARD HAS ITS OWN SLOT (UI audit 2026-11-18 UI-6: hung under the icon row it lay over the Tally and reached Town and Home)
      /* in town at 1440x900 with her two tasks held: the coach's card stands under the Tally in the World's right column, on neither the Tally
         nor the Town and Home tabs, and the Tally stands at its own place (its row's corner, dx 12 / dy 12), nothing moved for the card */
      const { ctx, page, up } = await open(clone(TOWN));
      const shown = up && await wait(page, () => document.querySelectorAll('[data-hs-widget="tally"] .hs-tally-row').length === 2, null, 6000);
      if (!shown) fails.push('TW-18 the town Tally never showed');
      else {
        await wait(page, () => document.querySelector('.hs-launchers > .hs-pointer'), null, 4000);
        await page.waitForTimeout(600);
        const m = await page.evaluate(() => {
          const r = (e) => { if (!e || !e.getClientRects().length) return null; const q = e.getBoundingClientRect(); return { l: Math.round(q.left), t: Math.round(q.top), r: Math.round(q.right), b: Math.round(q.bottom) }; };
          const card = r(document.querySelector('.hs-launchers > .hs-pointer')), tally = r(document.querySelector('[data-hs-widget="tally"]'));
          const world = r(document.querySelector('[data-hs-widget="tally"]').parentElement), tabs = Array.from(document.querySelectorAll('.world-scene')).map(r).filter(Boolean);
          const over = (a, b) => !!a && !!b && a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
          return { card, tally, world, overTally: over(card, tally), overTabs: tabs.some((x) => over(card, x)), tabs: tabs.length };
        });
        if (!m.card) fails.push('TW-18 CONTROL: no coach card in town to place');
        else if (m.overTally || m.overTabs || !m.tabs || m.card.t < m.tally.b) fails.push('TW-18 the coach card lies on the Tally or the Town and Home tabs, or stands above the Tally: ' + JSON.stringify(m));
        if (m.tally && m.world && (m.world.r - m.tally.r !== 12 || m.tally.t - m.world.t !== 12)) fails.push('TW-18 the Tally moved for the card: ' + JSON.stringify(m));
        if (shots) await page.screenshot({ path: join(shots, 'tw-coach-slot-1440x900.png') });
      }
      await ctx.close();
    }
    { // TW-20 ONE TOP BAR, AND THE TOWN'S CARD HANGS FROM ITS RING (UI audit 2026-11-18 #10, UI-10)
      /* in town at 1440x900, no Tally up (a hero who has not met Tamsin): the place's name and its Town / Home switch stand in the character
         strip, the World starts under it (no second strip), the icon row is the strip's height, and the coach's card, nothing above it in the
         column, hangs from the icon its words are about: its tip under the ringed icon's middle, the ring whole inside the bar */
      const fresh = Object.assign(clone(TALLY), { held: [], recent: [], weight: null, paid_today: 0 });
      const { ctx, page, up } = await open(Object.assign(clone(TOWN), { tally: fresh }));
      if (!up) fails.push('TW-20 the town did not mount');
      else {
        await wait(page, () => document.querySelector('.hs-launchers > .hs-pointer') && document.querySelector('.hs-launch[data-coach-ring]'), null, 4000);
        await page.waitForTimeout(600);
        const m = await page.evaluate(() => {
          const r = (e) => { if (!e || !e.getClientRects().length) return null; const q = e.getBoundingClientRect(); return { l: Math.round(q.left), t: Math.round(q.top), r: Math.round(q.right), b: Math.round(q.bottom) }; };
          const strip = r(document.querySelector('nav.char-strip')), town = r(document.querySelector('[data-world-choice="town"]')), title = r(document.querySelector('.world-title'));
          const stage = r(document.querySelector('.world-stage')), row = r(document.querySelector('.hs-launchers'));
          const ring = document.querySelector('.hs-launch[data-coach-ring]'), card = document.querySelector('.hs-launchers > .hs-pointer');
          const widget = document.querySelector('[data-hs-widget="launchers"]');
          const tip = widget && widget.classList.contains('has-coach-tip') && card && getComputedStyle(card, '::before').display !== 'none' ? parseFloat(widget.style.getPropertyValue('--coach-tip')) : null;
          const rb = ring && ring.getBoundingClientRect();
          const offset = ring ? parseFloat(getComputedStyle(ring).outlineOffset) : null;
          return { strip, town, title, stage, row, ring: rb ? Math.round((rb.left + rb.right) / 2) : null, card: r(card), tipAt: tip === null || !card ? null : Math.round(card.getBoundingClientRect().right - tip), offset };
        });
        const inBar = (x) => !!x && !!m.strip && x.t >= m.strip.t && x.b <= m.strip.b;
        if (!inBar(m.town) || !inBar(m.title)) fails.push('TW-20 the place\'s name and Town / Home stand outside the top bar (a second strip): ' + JSON.stringify(m));
        if (!m.stage || !m.strip || m.stage.t - m.strip.b > 10) fails.push('TW-20 the World starts ' + (m.stage && m.strip ? m.stage.t - m.strip.b : '?') + ' px under the top bar');
        if (!m.row || !m.strip || m.row.b > m.strip.b || m.strip.b - m.row.b > 8) fails.push('TW-20 the icon row is not the top bar\'s height: ' + JSON.stringify({ row: m.row, strip: m.strip }));
        if (m.ring === null || !m.card) fails.push('TW-20 CONTROL: no ringed icon or no card in town: ' + JSON.stringify(m));
        else if (m.tipAt === null || Math.abs(m.tipAt - m.ring) > 2) fails.push('TW-20 the town\'s card does not hang from its ring (tip at ' + m.tipAt + ', ring at ' + m.ring + ')');
        if (m.offset !== null && m.offset > 0) fails.push('TW-20 the ring on the top bar stands outside its icon (runs off the screen\'s top edge): offset ' + m.offset);
        if (shots) await page.screenshot({ path: join(shots, 'tw-top-bar-1440x900.png') });
      }
      await ctx.close();
    }
    { // TW-11 move and fold, desktop (Tyler 2026-10-25)
      const { ctx, page, errors, s, up } = await open({ tally: clone(TALLY3) });
      const shown = up && await wait(page, () => document.querySelectorAll('[data-hs-widget="tally"] .hs-tally-row').length === 3
        && !!document.querySelector('[data-hs-hud="world"] [data-hs-widget="analyzer"] .ha-stats dd'));
      if (!shown) fails.push('TW-11 the analyzer and the three tallies never showed while hunting');
      else {
        const shot = async (name) => { if (shots) await page.screenshot({ path: join(shots, name + '.png') }); };
        const under = (st) => st.an && st.tally && st.tally.top >= st.an.bottom + 11 && !crosses(st.an, st.tally);
        let st = await settle(page, under);
        const before = st;
        if (!under(st)) fails.push('TW-11 CONTROL: the tally does not stack under the analyzer: ' + JSON.stringify(st));
        /* ...and on the screen, above the action bar (v0.2.46: the 170 px bar pushed it off under a full analyzer): the
           analyzer makes room for it (hud.js stackRoom) */
        const barTop = await page.evaluate(() => { const e = document.querySelector('[data-hs-hud="world"] [data-hs-widget="action-bar"]'); return e ? Math.round(e.getBoundingClientRect().top) : null; });
        st = await settle(page, (x) => under(x) && barTop !== null && x.tally.bottom <= barTop);
        if (!(barTop !== null && st.tally && st.tally.bottom <= barTop && st.tally.top >= 0)) fails.push('TW-11 the stacked tally is not on screen above the action bar (top ' + barTop + '): ' + JSON.stringify(st));
        await shot('desktop-1440x900-default');
        /* FOLD: the dash folds the analyzer to its title; the stacked tally rises under it; one press, one put at once */
        const putsAtFold = s.calls.length;
        await press(page, '[data-hs-widget="analyzer"] [data-hs-wfold]', 'TW-11');
        st = await settle(page, (x) => x.an && x.an.height < 80 && under(x) && x.tally.top < before.tally.top);
        if (!(st.an && st.an.folded && st.an.height < 80)) fails.push('TW-11 the analyzer did not fold to its title: ' + JSON.stringify(st.an));
        else if (!(under(st) && st.tally.top < before.tally.top)) fails.push('TW-11 the tally did not rise under the folded analyzer: ' + JSON.stringify(st));
        const label = await page.evaluate(() => { const b = document.querySelector('[data-hs-widget="analyzer"] [data-hs-wfold]'); return b && b.getAttribute('aria-expanded') + '|' + b.getAttribute('aria-label'); });
        if (label !== 'false|Show Hunt Analyzer') fails.push('TW-11 the folded analyzer\'s button reads ' + JSON.stringify(label));
        await shot('desktop-1440x900-analyzer-folded');
        const foldPuts = await putsOf(s, putsAtFold, (l) => !!(l.desktop && l.desktop.analyzer && l.desktop.analyzer.folded === true));
        if (!foldPuts.some((l) => l.desktop && l.desktop.analyzer && l.desktop.analyzer.folded === true)) fails.push('TW-11 the fold was never put: ' + JSON.stringify(foldPuts));
        if (!(await backIn(page))) fails.push('TW-11 the hunt did not come back after a reload');
        st = await settle(page, (x) => x.an && x.an.folded && under(x));
        if (!(st.an && st.an.folded && st.an.height < 80)) fails.push('TW-11 a reload opened the folded analyzer again: ' + JSON.stringify(st.an));
        const putsAtOpen = s.calls.length;
        await press(page, '[data-hs-widget="analyzer"] [data-hs-wfold]', 'TW-11');
        st = await settle(page, (x) => x.an && !x.an.folded && x.an.height > 120 && under(x));
        if (!(st.an && !st.an.folded && st.an.height > 120)) fails.push('TW-11 the plus did not open the analyzer again: ' + JSON.stringify(st.an));
        /* the open's own put lands first (it is sent a beat after the box opens: run 45005524881 counted it as a second drop put) */
        await putsOf(s, putsAtOpen, (l) => !!(l.desktop && l.desktop.analyzer && l.desktop.analyzer.folded === false));
        /* MOVE: its title drags it to the bottom-left; the unmoved tally rises to its own top */
        const puts = s.calls.length;
        st.an = await steadyBox(page, 'analyzer');
        await dragBy(page, '[data-hs-widget="analyzer"] .hh-panel-title', 260 - st.an.left - st.an.width / 2, 860 - st.an.bottom - 40);
        st = await settle(page, (x) => x.an && x.an.moved && x.tally && x.tally.top < 120);
        const dropped = st.an;
        if (!(dropped && dropped.moved && dropped.left < 200 && dropped.bottom > 600 && dropped.bottom <= barTop)) fails.push('TW-11 the analyzer did not move to the bottom-left by its title: ' + JSON.stringify(dropped));
        else if (!(st.tally && st.tally.top < 120)) fails.push('TW-11 the unmoved tally still stacks where the analyzer was: ' + JSON.stringify(st.tally));
        const sent = await putsOf(s, puts, (l) => !!(l.desktop && l.desktop.analyzer && l.desktop.analyzer.anchor === 'bl'));
        if (sent.length !== 1 || !(sent[0].desktop && sent[0].desktop.analyzer && sent[0].desktop.analyzer.anchor === 'bl')) fails.push('TW-11 the drop was not put once, bottom-left: ' + JSON.stringify(sent));
        await shot('desktop-1440x900-analyzer-moved');
        if (!(await backIn(page))) fails.push('TW-11 the hunt did not come back after the second reload');
        st = await settle(page, (x) => x.an && x.an.moved);
        if (!(st.an && dropped && Math.abs(st.an.left - dropped.left) <= 1 && Math.abs(st.an.bottom - dropped.bottom) <= 1)) fails.push('TW-11 a reload did not put the moved analyzer back where it was dropped: ' + JSON.stringify([dropped, st.an]));
        await page.setViewportSize({ width: 1024, height: 700 });
        st = await settle(page, (x) => x.an && x.an.bottom <= 700 && x.an.top >= 0);
        if (!(st.an && st.an.left === (dropped && dropped.left) && st.an.top >= 0 && st.an.bottom <= 700 && st.an.right <= 1024)) fails.push('TW-11 at 1024x700 the moved analyzer left its corner or the screen: ' + JSON.stringify(st.an));
        await page.setViewportSize({ width: 1440, height: 900 });
        st = await settle(page, (x) => x.an && x.an.bottom > 600);
        /* The Tally drags by its title without opening her window, and sits where it was dropped */
        const t0 = await steadyBox(page, 'tally');
        await dragBy(page, '[data-hs-widget="tally"] .hs-tally-open', 1100 - t0.left, 150 - t0.top);   // clear of the right edge's clamp at any font's width (" · Not here" reads 259 px on Linux)
        st = await settle(page, (x) => x.tally && x.tally.moved);
        const tallyAt = st.tally;
        if (!(tallyAt && tallyAt.moved && Math.abs(tallyAt.left - 1100) <= 2 && Math.abs(tallyAt.top - 150) <= 2)) fails.push('TW-11 the tally did not move where its title was dropped: ' + JSON.stringify(tallyAt));
        await page.waitForTimeout(300);
        if (await page.$('[data-hs-win="tally"]')) fails.push('TW-11 dragging the tally by its title opened her window');
        /* Put back (HUD layout) returns the analyzer to the top-right, across the moved tally's column: the tally, moved,
           stacks under nothing and keeps the place it was dropped on */
        await page.keyboard.press('u');
        await wait(page, () => document.querySelector('[data-hs-win="hud"] [data-hs-act="put-back"][data-wid="analyzer"]'), null, 3000);
        await press(page, '[data-hs-win="hud"] [data-hs-act="put-back"][data-wid="analyzer"]', 'TW-11');
        if (!(await wait(page, () => !document.querySelector('[data-hs-win="hud"] [data-hs-act="put-back"][data-wid="analyzer"]'), null, 3000))) fails.push('TW-11 the HUD layout still offers Put back for the analyzer');
        await shot('desktop-1440x900-hud-layout');
        await page.keyboard.press('Escape');
        await wait(page, () => !document.querySelector('[data-hs-win="hud"]'), null, 3000);
        st = await settle(page, (x) => x.an && !x.an.moved && x.an.top < 120 && x.an.right > 1300);
        if (!(st.an && !st.an.moved && st.an.right > 1300 && st.an.top < 120)) fails.push('TW-11 Put back did not return the analyzer to the top-right: ' + JSON.stringify(st.an));
        if (!(st.tally && tallyAt && st.tally.left === tallyAt.left && st.tally.top === tallyAt.top)) fails.push('TW-11 the moved tally was stacked under the analyzer: ' + JSON.stringify([tallyAt, st.tally]));
        /* moved again, under the Party panel on the left, it folds to its title like the analyzer */
        const party = await page.evaluate(() => { const e = document.querySelector('[data-hs-hud="world"] [data-hs-widget="party"]'); const r = e ? e.getBoundingClientRect() : { left: 21, bottom: 351 }; return { left: Math.round(r.left), bottom: Math.round(r.bottom) }; });
        st.tally = await steadyBox(page, 'tally');
        await dragBy(page, '[data-hs-widget="tally"] .hs-tally-open', party.left - st.tally.left, party.bottom + 12 - st.tally.top);
        st = await settle(page, (x) => x.tally && x.tally.left === party.left);
        if (!(st.tally && st.tally.left === party.left && st.tally.top >= party.bottom)) fails.push('TW-11 the tally did not move under the Party panel: ' + JSON.stringify([party, st.tally]));
        await shot('desktop-1440x900-tally-moved');
        await press(page, '[data-hs-widget="tally"] [data-hs-wfold]', 'TW-11');
        st = await settle(page, (x) => x.tally && x.tally.folded && x.tally.height < 60);
        if (!(st.tally && st.tally.folded && st.tally.height < 60 && st.tally.left === party.left)) fails.push('TW-11 the moved tally did not fold to its title in place: ' + JSON.stringify(st.tally));
        await shot('desktop-1440x900-tally-folded');
        await press(page, '[data-hs-widget="tally"] [data-hs-wfold]', 'TW-11');
        await settle(page, (x) => x.tally && !x.tally.folded);
        await press(page, '[data-hs-widget="tally"] .hs-tally-open', 'TW-11');
        if (!(await wait(page, () => document.querySelector('[data-hs-win="tally"]'), null, 3000))) fails.push('TW-11 a plain press on the moved tally\'s title did not open her window');
        if (errors.length) fails.push('TW-11 console errors: ' + errors.join(' | ').slice(0, 300));
      }
      await ctx.close();
    }
    for (const vp of [{ width: 844, height: 390 }, { width: 667, height: 375 }]) { // TW-11 on the phone: the analyzer shown (HUD layout) folds, a reload keeps it, nothing drags
      const tag = vp.width + 'x' + vp.height;
      const phoneLayout = { client_state: { hudLayout: { phone: { analyzer: { visible: true } } } } };
      const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: false });
      const page = await ctx.newPage();
      page.setDefaultTimeout(6000); page.setDefaultNavigationTimeout(60000);
      const s = { env: Object.assign(clone(HUNT_ENV), phoneLayout), version: 1, calls: [], answers: {}, board: clone(BOARD) };
      await stub(page, s);
      const ready = () => !!document.querySelector('[data-hs-hud="world"] [data-hs-widget="analyzer"] .ha-tab');
      const up = await signInAndPlay(page, 'http://127.0.0.1:' + port);
      if (!(up && await wait(page, ready))) fails.push('TW-11 [' + tag + '] the phone never showed the analyzer the player asked for');
      else {
        let st = await settle(page, (x) => x.an && x.an.bottom <= vp.height);
        if (!(st.an && st.an.bottom <= vp.height)) fails.push('TW-11 [' + tag + '] CONTROL: the open analyzer is not on screen: ' + JSON.stringify(st.an));
        if (shots) await page.screenshot({ path: join(shots, 'phone-' + tag + '-analyzer-open.png') });
        const putsAtFold = s.calls.length;
        await tap(page, '[data-hs-widget="analyzer"] [data-hs-wfold]', 'TW-11 [' + tag + ']');
        st = await settle(page, (x) => x.an && x.an.folded && x.an.height <= 60);
        if (!(st.an && st.an.folded && st.an.height <= 60)) fails.push('TW-11 [' + tag + '] the phone analyzer did not fold to one row: ' + JSON.stringify(st.an));
        const title = await page.evaluate(() => { const t = document.querySelector('[data-hs-widget="analyzer"] .hh-panel-title'); return t && t.getClientRects().length ? t.textContent : null; });
        if (title !== 'Hunt Analyzer') fails.push('TW-11 [' + tag + '] the folded phone analyzer does not say what it is: ' + JSON.stringify(title));
        const fold = await page.evaluate(() => { const e = document.querySelector('[data-hs-widget="analyzer"] [data-hs-wfold]'); const b = e ? e.getBoundingClientRect() : { width: 0, height: 0 }; return [Math.round(b.width), Math.round(b.height)]; });
        if (fold[0] < 40 || fold[1] < 40) fails.push('TW-11 [' + tag + '] the phone fold is not thumb-sized: ' + fold.join('x'));
        if (shots) await page.screenshot({ path: join(shots, 'phone-' + tag + '-analyzer-folded.png') });
        const foldPuts = await putsOf(s, putsAtFold, (l) => !!(l.phone && l.phone.analyzer && l.phone.analyzer.folded === true));
        if (!foldPuts.some((l) => l.phone && l.phone.analyzer && l.phone.analyzer.folded === true && l.phone.analyzer.visible === true)) fails.push('TW-11 [' + tag + '] the phone fold was never put: ' + JSON.stringify(foldPuts));
        if (!(await backIn(page, ready))) fails.push('TW-11 [' + tag + '] the phone hunt did not come back after a reload');
        st = await settle(page, (x) => x.an && x.an.folded);
        if (!(st.an && st.an.folded)) fails.push('TW-11 [' + tag + '] a phone reload opened the folded analyzer again');
        const a0 = await steadyBox(page, 'analyzer');
        await dragBy(page, '[data-hs-widget="analyzer"] .hh-panel-title', -300, 120);
        await page.waitForTimeout(400);
        const a1 = await box(page, 'analyzer');
        if (!a0 || !a1 || a1.moved || Math.abs(a1.left - a0.left) > 1 || Math.abs(a1.top - a0.top) > 1) fails.push('TW-11 [' + tag + '] the phone dragged the analyzer: ' + JSON.stringify([a0, a1]));
        await tap(page, '[data-hs-widget="analyzer"] [data-hs-wfold]', 'TW-11 [' + tag + ']');
        st = await settle(page, (x) => x.an && !x.an.folded && x.an.height > 100);
        if (!(st.an && !st.an.folded)) fails.push('TW-11 [' + tag + '] the plus did not open the phone analyzer');
      }
      await ctx.close();
    }
    { // TW-14 HER LINE PER STATE (mocks 2026-11-11, Tyler: "plain / confusing / boring"): just taken, counting while hunting, just paid, the day's pay used up
      const held = (kills, target, task, hunt, monster, done = false) => ({ place: 1, task, hunt, monster, kills, target, keep: false, done, done_at: done ? '2025-10-17T11:00:00.000Z' : null, wait: null });
      const wolves = (kills, done) => held(kills, 200, 'thicket_gray_wolves', 'meadowbrook_thicket', 'gray_wolf', done);
      const boardHeld = (...tasks) => Object.assign(clone(BOARD), { board: BOARD.board.map((r) => Object.assign({}, r, { held: tasks.includes(r.task) })) });
      const cases = [
        ['taken', clone(TOWN), { held: [wolves(0)], paid_today: 0 }, boardHeld('thicket_gray_wolves'), (st) => st.voice === '200 Gray Wolves in Meadowbrook Thicket. Every kill counts, even while you\'re away, so off you go.'
          && st.entries === 1 && st.first.cut === 0 && st.rows === 2 && st.takes.every((d) => !d) && st.why === ''],
        ['hunting', { tally: null }, { held: [wolves(112)], paid_today: 0 }, Object.assign(boardHeld('thicket_gray_wolves'), { hunting: true }), (st) => st.voice === '112 down, 88 to go. Every one counts, even while you\'re away.'
          && st.first.cut === 5 && st.first.where.replace(/\u00a0/g, ' ') === 'Meadowbrook Thicket · Not counting here' && st.why === 'Tasks can only be taken in town.' && st.takes.every((d) => d)],
        /* hunting the Cellar with the rats held: the entry says it counts here */
        /* (a board counts no Mill Cellar row: the tutorial's task is never offered) */
        ['here', { tally: null }, { held: [held(9, 25, 'cellar_giant_rats', 'mill_cellar', 'rat')], paid_today: 0 }, Object.assign(boardHeld('cellar_giant_rats'), { hunting: true }),
          (st) => st.voice === '9 down, 16 to go. Every one counts, even while you\'re away.' && st.first.cut === 3 && st.first.where === 'Counting in Mill Cellar'],
        ['paid', clone(TOWN), { held: [], paid_today: 1, recent: [{ claim: 'c9', at: '2025-10-17T11:40:00.000Z', task: 'cellar_giant_rats', gold: 100, item: 'slime_gel', qty: 4, pick: 'material' }] }, boardHeld(),
          (st) => st.voice === 'There you go, 100 gp and 4 Slime Gel. Want another?' && st.entries === 0 && st.rows === 3],
        /* a pay from an older day is not "just paid": her board line */
        ['none', clone(TOWN), { held: [], paid_today: 0, recent: [{ claim: 'c8', at: '2025-10-16T11:40:00.000Z', task: 'cellar_giant_rats', gold: 100, item: 'slime_gel', qty: 4, pick: 'material' }] }, boardHeld(),
          (st) => st.voice === 'Board\'s full of work. Take one and go hunt, and I\'ll pay you when you\'re back.' && st.rows === 3],
        ['capped', clone(TOWN), { held: [held(50, 50, 'wickstead_turncoats', 'wickstead', 'turncoat', true), wolves(140)], paid_today: 3 }, boardHeld('wickstead_turncoats', 'thicket_gray_wolves'),
          (st) => st.voice === 'That\'s three today, and three\'s all I pay for. Bring the Turncoats back tomorrow.' && st.day === 'Paid Today: 3 / 3' && st.read === 'Paid Today: 3 / 3 · Resets in 6h' && st.full && st.first.done
            && st.first.get === 'Complete. Paid after the daily reset. Reward per Hero: 780 gp and an Adept Hat. If a hero already wears equal or better gear in that slot, another item is given instead.' && st.first.cut === 10],
      ];
      for (const [name, env, tally, board, want] of cases) {
        const { ctx, page, s, up } = await open(Object.assign(env, { tally: Object.assign(clone(TALLY), tally) }), null, board);
        if (!(up && await show(page))) { fails.push('TW-14 [' + name + '] her window did not open'); await ctx.close(); continue; }
        await wait(page, () => document.querySelector('[data-hs-win="tally"] .ht-row'), null, 4000);
        await page.waitForTimeout(300);
        const st = await page.evaluate(STATE);
        if (!want(st)) fails.push('TW-14 [' + name + '] her window reads ' + JSON.stringify(st));
        if (name === 'capped' && sent(s, 'hr_tally_collect').length) fails.push('TW-14 [capped] a done task was handed in over the day\'s cap');
        await ctx.close();
      }
    }
    { // TW-14 HER PICK behind Change: the weights, the chosen weight's sentence, her slot order as chips; a chip sends ONE hr_tally_set with that slot first
      const { ctx, page, s, up } = await open(clone(TOWN));
      if (!(up && await show(page))) fails.push('TW-14 [pick] her window did not open');
      else {
        await wait(page, () => document.querySelector('[data-hs-win="tally"] .ht-row'), null, 4000);
        await idle(page);
        const line = await txt(page, W + '.ht-pick-line');
        if (line !== 'Reward: light armor') fails.push('TW-14 [pick] her pick line reads ' + JSON.stringify(line));
        await press(page, W + '[data-hs-act="pick-toggle"]', 'TW-14 [pick]');
        await page.waitForTimeout(100);
        const open = await page.evaluate(() => { const w = document.querySelector('[data-hs-win="tally"]');
          return { shown: !w.querySelector('.ht-pick-open').hidden, toggle: w.querySelector('[data-hs-act="pick-toggle"]').textContent, on: w.querySelector('.ht-weights [aria-pressed="true"]')?.getAttribute('data-weight'),
            words: w.querySelector('.ht-weight-words').textContent, chips: Array.from(w.querySelectorAll('.ht-slots button')).map((b) => b.textContent + (b.disabled ? '*' : '')) }; });
        if (!open.shown || open.toggle !== 'Close' || open.on !== 'light' || !/^Light: /.test(open.words) || open.chips.join(',') !== '1Head*,2Body,3Legs,4Feet,5Hands,6Waist') fails.push('TW-14 [pick] Change opened ' + JSON.stringify(open));
        await press(page, W + '.ht-slots [data-slot-name="pants"]', 'TW-14 [pick]');
        await idle(page);
        const set = sent(s, 'hr_tally_set');
        if (set.length !== 1 || JSON.stringify(set[0].body.p_order) !== JSON.stringify(['pants', 'helmet', 'body', 'boots', 'gloves', 'belt']) || set[0].body.p_weight !== null || set[0].body.p_task !== null) fails.push('TW-14 [pick] the chip sent ' + JSON.stringify(set.map((c) => c.body)));
        /* TW-16 TAKE ME THERE: the ground on an entry is a link that opens the Hunts window on that ground */
        await press(page, W + '.ht-entry[data-task="thicket_gray_wolves"] .ht-where .hs-goto', 'TW-16');
        const picked = await wait(page, () => document.querySelector('[data-hs-win="hunts"] .hw-hunt[data-hunt="meadowbrook_thicket"].is-picked'), null, 4000);
        if (!picked) fails.push('TW-16 the ground link did not open the Hunts window on Meadowbrook Thicket');
      }
      await ctx.close();
    }
    // TW-16b ENTER FROM HER LINK CLEARS THE WAY IN (QA audit 2026-11-18 N12: her window stayed over the hunt): once the server says the hero is hunting,
    // the Hunts window her ground link opened closes, and so does hers. Played twice: one window at a time (the default, where opening Hunts
    // already took her window's place) and with Keep several windows open (src/data/the-path.js STACK_WINDOWS), where only the Enter's own
    // clearing shuts her window: without that run the mutant below read caught by nothing (run 50818132047, after lane/one-window)
    for (const several of [false, true]) {
      const mode = several ? ' (several windows open)' : '';
      const free = Object.assign(clone(BOARD), { tally: null, board: BOARD.board.map((r) => Object.assign({}, r, { held: false })) });
      const SEVERAL = several ? { client_state: { stackWindows: { on: true, at: 1 } } } : {};
      /* Level 8, where the Thicket opens: under it Enter asks once more (hunt-floor-warning.mjs) and this arm reads one press */
      const at8 = clone(TOWN);
      at8.state.level_xp = charXpForLevel(8);
      at8.level = { xp: charXpForLevel(8), level: 8, into: 0, need: charXpForLevel(9) - charXpForLevel(8) };
      const { ctx, page, s, up } = await open(Object.assign(at8, { party: null, tally: Object.assign(clone(TALLY), { held: [] }) }, SEVERAL), null, free);
      if (!(up && await show(page))) fails.push('TW-16b her window did not open' + mode);
      else {
        /* the Thicket's row: the hero is Level 8 and the Cellar's hunt ends at 5, so its Enter is off (hunt-floor-warning.mjs G9) */
        await wait(page, () => document.querySelector('[data-hs-win="tally"] .ht-row[data-task="thicket_gray_wolves"] .ht-row-go .hs-goto'), null, 4000);
        await press(page, W + '.ht-row[data-task="thicket_gray_wolves"] .ht-row-go .hs-goto', 'TW-16b');
        await wait(page, () => document.querySelector('[data-hs-win="hunts"] .hw-hunt[data-hunt="meadowbrook_thicket"].is-picked'), null, 4000);
        /* the server's answer to Enter: the hero is hunting (the fixture's own running hunt) */
        s.env = Object.assign(clone(BASE_ENV), { party: null, tally: s.env.tally, client_state: s.env.client_state });
        await press(page, '[data-hs-win="hunts"] .hw-hunt-detail .hw-hunt-enter', 'TW-16b');
        const gone = await wait(page, () => !document.querySelector('[data-hs-win="hunts"]:not(.is-leaving)') && !document.querySelector('[data-hs-win="tally"]:not(.is-leaving)'), null, 5000);
        if (!gone) fails.push('TW-16b after Enter from her link' + mode + ': ' + JSON.stringify(await page.evaluate(() => ({ hunts: !!document.querySelector('[data-hs-win="hunts"]:not(.is-leaving)'),
          tally: !!document.querySelector('[data-hs-win="tally"]:not(.is-leaving)'), msg: document.querySelector('[data-hs-win="hunts"] .hh-intent-msg')?.textContent || null }))));
      }
      await ctx.close();
    }
    /* (TW-15's and TW-17's pure halves, sharedPieces, cutMarks, resetWords, keeperSay and faceOf, run in Node: tests/tally-window-pure.mjs) */
    { // TW-7
      const { ctx, page, s, up } = await open({ hunt: null }, null, { ok: true, hunting: false, tally: null, board: BOARD.board });
      if (!(up && await show(page))) fails.push('TW-7 her window did not open without the section');
      else {
        await page.waitForTimeout(600);
        if (await page.evaluate(() => document.querySelectorAll('[data-hs-win="tally"] .ht-entry').length) !== 0) fails.push('TW-7 tallies were invented');
        if (!(await off(page, W + '.ht-row[data-task="glade_poachers"] .ht-take'))) fails.push('TW-7 Take is on with no tally from the server');
        if (!(await off(page, W + '[data-hs-act="weight"]'))) fails.push('TW-7 a weight can be chosen with no tally from the server');
        if (await txt(page, W + '.ht-voice')) fails.push('TW-7 she speaks with no tally from the server: ' + JSON.stringify(await txt(page, W + '.ht-voice')));
        const today = await txt(page, W + '.ht-day-paid');
        if (today) fails.push('TW-7 the day\'s count reads ' + JSON.stringify(today) + ' with no tally from the server');
        if (sent(s, 'hr_tally_collect').length) fails.push('TW-7 a visit was sent with no tally from the server');
      }
      await ctx.close();
    }
    { // TW-17 the fallback: a held task whose creature the head set lacks draws no well and no broken image, and still reads
      const noHead = Object.assign(clone(TALLY), { held: [Object.assign(clone(TALLY.held[0]), { monster: 'no_such_creature' })] });
      const { ctx, page, up } = await open(Object.assign(clone(TOWN), { tally: noHead }), null, Object.assign(clone(BOARD), { tally: noHead }));
      if (!(up && await show(page))) fails.push('TW-17 her window did not open for a creature with no head');
      else {
        await wait(page, () => document.querySelector('[data-hs-win="tally"] .ht-entry .ht-count b'), null, 4000);
        const e = await page.evaluate(() => { const li = document.querySelector('[data-hs-win="tally"] .ht-entry'); return { name: li.querySelector('.ht-entry-top > b').textContent, face: !!li.querySelector('.ht-face img'), has: li.classList.contains('has-face'),
          shown: getComputedStyle(li.querySelector('.ht-face')).display, cols: getComputedStyle(li).gridTemplateColumns.split(' ').length }; });
        if (e.face || e.has || e.shown !== 'none' || e.cols !== 2 || !e.name) fails.push('TW-17 a creature with no head leaves ' + JSON.stringify(e));
      }
      await ctx.close();
    }
    { // TW-25 HER DAY ENDS UNDER AN OPEN WINDOW (played 2026-12-23, town-poll.js settleNewDay): 3 of 3 paid, the page left open in town over the reset.
      // No reload: the hero is read again and her new board is asked for. A done task that waited is handed in ONCE (`done`); with none waiting nothing
      // but the new day asks for her board (`open`), so each has its own page, both at once (a page asks within DAY_SPREAD_MS of the reset)
      const turn = async (held, what) => {
        const capped = Object.assign(clone(TALLY), { paid_today: 3, held, day_ends_at: '2025-10-17T12:00:06.000Z' });
        const { ctx, page, s, up } = await open(Object.assign(clone(TOWN), { tally: capped }), null, Object.assign(clone(BOARD), { tally: capped, daily: { cache_paid: true } }));
        if (!(up && await show(page))) fails.push('TW-25 her window did not open (' + what + ')');
        else {
          await page.evaluate(() => { window.__stay = 1; });
          const day = (await page.evaluate(STATE)).day, pays = () => sent(s, 'hr_tally_collect').length, due = held.filter((h) => h.done).length;
          if (day !== 'Paid Today: 3 / 3' || pays()) fails.push('TW-25 CONTROL: before the reset (' + what + ') ' + JSON.stringify([day, pays()]));
          /* the server's new day: nothing paid, another day's end, another board */
          const next = Object.assign(clone(capped), { paid_today: 0, day_ends_at: '2025-10-18T12:00:06.000Z' });
          s.env.tally = next;
          s.env.hunt_server_now_ms = Date.parse('2025-10-17T12:00:30.000Z');
          s.board = Object.assign(clone(BOARD), { tally: next, daily: { cache_paid: false }, board: BOARD.board.map((r) => Object.assign({}, r, { gold: r.gold + 7 })) });
          if (!(await wait(page, () => document.querySelector('[data-hs-win="tally"] .ht-day-paid').textContent === 'Paid Today: 0 / 3', null, 30000))) fails.push('TW-25 the day ended and her open window still reads ' + JSON.stringify((await page.evaluate(STATE)).day) + ' (' + what + ')');
          else {
            await wait(page, () => /927/.test(document.querySelector('[data-hs-win="tally"] .ht-row[data-task="glade_poachers"]')?.textContent || ''), null, 4000);
            await idle(page);
            await page.waitForTimeout(700);
            const board = await txt(page, W + '.ht-row[data-task="glade_poachers"]'), cache = await txt(page, W + '.ht-day-cache');
            if (!/927/.test(board || '') || cache !== 'Daily Cache: Available') fails.push('TW-25 her new day\'s board reads ' + JSON.stringify([board, cache]) + ' (' + what + ')');
            if (pays() !== due) fails.push('TW-25 after the reset her pay was asked for ' + pays() + ' times (want ' + due + ', ' + what + ')');
            if (!(await page.evaluate(() => window.__stay))) fails.push('TW-25 the page reloaded (' + what + ')');
          }
        }
        await ctx.close();
      };
      await Promise.all([turn([TALLY.held[1]], 'done'), turn([TALLY.held[0]], 'open')]);
    }
    { // TW-26 HER NAME AND HER DAY SHARE ONE ROW (played 2026-12-23, 1440x900: "Paid today: 3 of 3 · resets in 6 h · Daily Cache: Claimed" was printed over
      // "Tamsin Reeve"), and TW-27 ABANDON ON A DONE TASK ASKS FIRST (one press threw away a finished task and its pay); one not done goes on one press
      const capped = Object.assign(clone(TALLY), { paid_today: 3 });
      const { ctx, page, s, up } = await open(Object.assign(clone(TOWN), { tally: capped }), null, Object.assign(clone(BOARD), { tally: capped, daily: { cache_paid: true } }));
      if (!(up && await show(page))) fails.push('TW-26 her window did not open');
      else {
        for (const vp of [{ width: 1440, height: 900 }, { width: 1366, height: 768 }, { width: 844, height: 390 }]) {
          await page.setViewportSize(vp);
          await page.waitForTimeout(300);
          const r = await page.evaluate(() => { const box = (q) => { const g = document.createRange(); g.selectNodeContents(document.querySelector('[data-hs-win="tally"] ' + q)); return [...g.getClientRects()].filter((b) => b.width > 0); };
            const who = box('.ht-who'), day = box('.ht-day'), win = document.querySelector('[data-hs-win="tally"] .ht-say').getBoundingClientRect();
            return { day: document.querySelector('[data-hs-win="tally"] .ht-day').innerText.replace(/\s+/g, ' '), over: day.some((d) => who.some((w) => d.left < w.right && d.right > w.left && d.top < w.bottom - 2 && d.bottom > w.top + 2)), out: day.some((d) => d.left < win.left - 1 || d.right > win.right + 1) }; });
          if (!/^Paid Today: 3 \/ 3 · Resets in .+ · Daily Cache: Claimed$/.test(r.day.trim())) fails.push('TW-26 CONTROL: her day reads ' + JSON.stringify(r.day));
          if (r.over || r.out) fails.push('TW-26 at ' + vp.width + 'x' + vp.height + ' her day\'s line ' + (r.over ? 'is printed over her name' : 'runs out of her window'));
        }
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.waitForTimeout(300);
        const drop = (task) => W + '.ht-entry[data-task="' + task + '"] [data-hs-act="drop"]';
        await press(page, drop('cellar_giant_rats'), 'TW-27');
        await page.waitForTimeout(700);
        const asked = [await txt(page, drop('cellar_giant_rats')), await txt(page, W + '.hh-intent-msg'), sent(s, 'hr_tally_drop').length];
        if (asked[2] !== 0 || asked[0] !== 'Confirm' || !/100 gp and 4 Slime Gel/.test((asked[1] || '').replace(/\u00a0/g, ' '))) fails.push('TW-27 one press on a finished task\'s Abandon gives ' + JSON.stringify(asked));
        await press(page, drop('cellar_giant_rats'), 'TW-27');
        await idle(page);
        const gone = sent(s, 'hr_tally_drop').map((c) => c.body.p_task);
        if (JSON.stringify(gone) !== '["cellar_giant_rats"]') fails.push('TW-27 the second press sent ' + JSON.stringify(gone));
        await press(page, drop('thicket_gray_wolves'), 'TW-27');
        await page.waitForTimeout(700); await idle(page);
        const all = sent(s, 'hr_tally_drop').map((c) => c.body.p_task);
        if (all[1] !== 'thicket_gray_wolves' || all.length !== 2) fails.push('TW-27 one press on an unfinished task\'s Abandon sent ' + JSON.stringify(all.slice(1)));
      }
      await ctx.close();
    }
  } catch (e) { if (e !== STOP) throw e; } finally {
    await browser.close();
    server.close();
  }
  return fails;
}

const MUTANTS = [
  ['TW-1 a party\'s pay lies under Take', 'src/styles/windows.css', '.ht-pay b { font-weight: 700; color: var(--ink); }', '.ht-pay b { font-weight: 700; color: var(--ink); white-space: nowrap; }'],
  ['TW-1 an amount breaks from its gp', 'src/shell/windows/tally.js', "s.replace(/ /g, '\\u00a0');", 's;'],
  ['TW-5b: a mouse press on a grey button says nothing', 'src/shell/off-why.js', '  function onPress(e) {\n', '  function onPress(e) {\n    if (!e.touches && e.pointerType === \'mouse\') return;\n'],
  ['TW-23: the row under the pointer slides after a Take', 'src/shell/windows/tally.js', '  keepHeld(root, sc);\n', ''],
  /* TW-25 to TW-27 (played 2026-12-23) */
  ['the shell never asks about a day that ended (TW-25)', 'src/shell/shell.js', ' settleNewDay(p);', ''],
  ['a new day keeps yesterday\'s board (TW-25)', 'src/shell/windows/tally.js', 'if (sc.day !== null) { sc.stale = true; sc.paidNow = false; }', ''],
  ['her day\'s line never wraps (TW-26)', 'src/styles/windows.css', '.ht-day > .hh-sep { white-space: normal; }', ''],
  ['Abandon on a finished task asks nothing (TW-27)', 'src/shell/windows/tally.js', 'asksFirst(sc, own && own.done ? {', 'asksFirst(sc, false ? {'],
  ['every Abandon asks first (TW-27)', 'src/shell/windows/tally.js', 'asksFirst(sc, own && own.done ? {', 'asksFirst(sc, own ? {'],
  ['TW-10 the empty Tally says nothing to press', 'src/shell/widgets/tally-hud.js', "'hidden', !tl || held.length > 0);", "'hidden', true);"],
  ['TW-13b her answer sticks to the foot over her rows', 'src/styles/windows.css', '.hs-win .hw-tally > .ht-msg { top: 0; bottom: auto; margin: 0 0 10px; }', '.hs-win .hw-tally > .ht-msg { order: 9; }'],
  /* The mutants planted where no page is needed (her words, the stylesheet `content:` text, the section reader, the Take's body, the
     window's pure helpers) are proven in Node (tests/tally-window-pure.mjs): a new one goes there, by the rule that catches it here. */
  /* TW-8 docked: Chat at its home is sized inside the observer's own pass (shell.js), so it is not watched (lane/a-chat-opens) */
  ['Chat at home is watched by the observer and the layout loops (TW-8)', 'src/shell/shell.js', 'if (sized && !(wm.row(p.id).home && !p.phone)) sized.ro.observe', 'if (sized) sized.ro.observe'],
  /* TW-18 the coach card's own slot (UI audit 2026-11-18 UI-6) */
  ['the town coach card hangs under the icon row over the Tally again', 'src/shell/hud-room.js', '  function dockCoach() {\n    dockTownCoach();', '  function dockCoach() {'],
  ['the town coach card docks on top of the Tally', 'src/shell/hud-room.js', '        for (const q of way) if (q.top < top + h + gap && q.bottom + gap > top) { top = q.bottom + gap; moved = true; }', ''],
  /* TW-20 one top bar, the town card hung from its ring (UI audit 2026-11-18 #10, UI-10) */
  ['TW-20 the place\'s row is back over the World', 'src/app/world-pane.js', '  if (placeSlot) placeSlot.replaceChildren(chrome);\n', ''],
  ['TW-20 the town card points at nothing', 'src/shell/hud-room.js', 'const tip = iron ? null : hangFromRing(host, top === wb.top + gap, right, top, w, h, shown, gap);', 'const tip = null;'],
  ['TW-20 the icon row stands short of the bar', 'src/styles/shell.css', '.hs-launchers { display: flex; align-items: stretch; height: calc(54px - var(--art-3));', '.hs-launchers { display: flex; align-items: stretch; height: 40px;'],
  ['TW-20 the ring runs off the top bar', 'src/styles/shell.css', ':is(.hs-launchers, .char-strip) [data-coach-ring] { outline-offset: -4px; }', ''],
  /* TW-8 docked (v0.2.130 gate D1) */
  ['the Tally stacks under an analyzer waiting under the dock', 'src/shell/widget-stack.js', ".filter((a) => a && !a.classList.contains('is-under-dock')).map(rel);", '.filter(Boolean).map(rel);'],
  ['Take stays on while hunting', 'src/shell/windows/tally.js', "prop(btn, 'disabled', r.held || full || st.sc.pending || st.away || !tally || (!tally.weight && !st.suggest));", "prop(btn, 'disabled', r.held || full || st.sc.pending || !tally || !tally.weight);"],
  ['a done task is handed in mid-hunt', 'src/shell/windows/tally.js', "const due = tally && !hunting && tally.paidToday < tally.perDay", 'const due = tally && tally.paidToday < tally.perDay'],
  /* TW-17: the creature's head */
  ['an entry never draws its creature\'s head', 'src/shell/windows/tally.js', '  patchFace(li, h.monster, st);\n', ''],
  /* TW-14, TW-15, TW-16: her ledger (mocks 2026-11-11) */
  ['a pay from yesterday reads as just paid', 'src/shell/windows/tally.js', "const justPaid = sc.paidNow || !!(paid && paid.at && nowMs - Date.parse(paid.at) < PAID_FRESH_MS);", "const justPaid = sc.paidNow || !!paid;"],
  ['the once note never shows on her board', 'src/shell/windows/tally.js', "text(root.querySelector('.ht-board-once'), onceWords(sharedPieces(near.concat(board.filter((r) => r.held)))));", "text(root.querySelector('.ht-board-once'), '');"],
  /* TW-13 a first visit (fresh-account play 11-13) */
  ['her board names the material she would not pay before a weight', 'src/shell/windows/tally.js', '  const pick = st.tally && st.tally.weight ? r.pick : null;', '  const pick = r.pick;'],
  ['a first visit never asks for the weight that suits', 'src/shell/windows/tally.js', '  if (tally && !tally.weight && suggest && sc.board', '  if (false && tally && !tally.weight && suggest && sc.board'],
  ['the weight is asked on every repaint', 'src/shell/windows/tally.js', ' && !sc.asking && !sc.weightAsked && !sc.pending && ctx.account) {', ' && !sc.asking && !sc.pending && ctx.account) {'],
  ['a refused weight ask reads its refusal', 'src/shell/windows/tally.js', ".then((r) => { if (!r.ok && !sc.pending) { sc.msg = ''; repaint(); } });", '.then(() => {});'],
  ['her story goes once the weight lands', 'src/shell/windows/tally.js', 'keeperSay(tally, hunting, justPaid, !!sc.firstMeet)', 'keeperSay(tally, hunting, justPaid, undefined)'],
  ['the ground link goes nowhere', 'src/shell/windows/tally.js', "const groundLink = (hunt) => ({ words: huntName(hunt), target: targetOf({ kind: 'hunt', hunt }) });", "const groundLink = (hunt) => ({ words: huntName(hunt), target: null });"],
  ['a slot chip sends the old order', 'src/shell/windows/tally.js', "    order.splice(i, 1);\n    order.unshift(s);", "    order.splice(i, 1);\n    order.push(s);"],
  ['the reset is said before the day is used up', 'src/shell/windows/tally.js', 'const left = cappedOf(tally) ? resetWords(', 'const left = tally ? resetWords('],
  ['the day count hides its reset', 'src/shell/windows/tally.js', "text(root.querySelector('.ht-day-new'), left ? t('tally.day_resets', { left }) : '');", "text(root.querySelector('.ht-day-new'), '');"],
  ['the day count and its reset run together in text', 'src/shell/windows/tally.js', "prop(root.querySelector('.ht-day-sep'), 'hidden', !tally || !left);", "prop(root.querySelector('.ht-day-sep'), 'hidden', true);"],
  /* TW-18 a dot that lets the line break after it ("Meadowbrook Thicket ·" / "Level 5"), TW-19 a coach body left to end on one word */
  ['a dot can end a line again', 'src/styles/hunt.css', '.hh-sep-t { font-size: 0; font-size-adjust: none; word-spacing: 0; }', '.hh-sep-t { font-size-adjust: none; word-spacing: 0; }'],
  ['a dot can start a line again', 'src/render/format.js', '<span class="hh-sep-t">\\u00a0\\u00b7</span> </span>', '<span class="hh-sep-t"></span> \\u00b7\\u00a0</span>'],
  ['a coach card can end on one word again', 'src/styles/shell.css', ':is(.hs-launchers, .hs-widget) > .hs-pointer { text-wrap: pretty; }', ''],
  /* TW-18: a separator drawn by CSS again (the old .hw-hunt-fit dot) */
  ['an entry\'s count runs together in text', 'src/shell/windows/tally.js', '<span class="ht-count"><b></b> <small></small></span>', '<span class="ht-count"><b></b><small></small></span>'],
  /* TW-21 the Level line drawn unbroken whole again (QA phone 2026-12-11: under the reward box at 922x423) */
  ['a row\'s Level line never wraps (TW-21)', 'src/styles/windows.css', '.ht-row-lvl { text-wrap: balance; }', '.ht-row-lvl { white-space: nowrap; }'],
  ['a row\'s ground and its Level run together in text', 'src/styles/windows.css', '.ht-row-go, .ht-row-lvl { display: block; }\n', ''],
  ['held tasks stay on her board', 'src/shell/windows/tally.js', '!r.held && !(HUNT_GROUNDS', '!(HUNT_GROUNDS'],
  ['a done entry is not lifted', 'src/shell/windows/tally.js', "  cls(li, 'is-done', h.done);", "  cls(li, 'is-done', false);"],
  ['an entry says its ground counts here while hunting elsewhere', 'src/shell/windows/tally.js', "const here = st.hunting && countsIn(h, st.huntId);", "const here = st.hunting;"],
  ['the visit is sent on every repaint', 'src/shell/windows/tally.js', '  if (due.length && sc.collected !== key && !sc.pending && ctx.account) {', '  if (due.length && !sc.pending && ctx.account) {'],
  ['a refusal reads as a generic line', 'src/shell/windows/tally.js', "  const run = (send, busy, done) => runIntent(sc, repaint, send, busy, (r) => { sc.stale = true; return done(r); }, cs);", "  const run = (send, busy, done) => runIntent(sc, repaint, async () => { const r = await send(); if (!r.ok) r.error = 'refused'; return r; }, busy, (r) => { sc.stale = true; return done(r); }, cs);"],
  ['Enter from her link leaves her window over the hunt (TW-16b, QA audit 2026-11-18 N12)', 'src/shell/windows/hunts.js', " if (by && by !== 'hunts' && !(ctx.wm.row(by) || {}).home) ctx.wm.close(by); ctx.wm.close('tally'); if (ctx.wm.clearWay) ctx.wm.clearWay();", ''],
  ['the hunt list drops the tally line', 'src/shell/windows/hunts.js', "patchParts(li.querySelector('.hw-hunt-tally'), withSeps(heldOn(tally, r.hunt).map(tallyLine)));", "patchParts(li.querySelector('.hw-hunt-tally'), []);"],
  ['the Tally is held at its capped height', 'src/shell/hud-room.js', 'phone ? rel(el) : Object.assign(rel(el), { height: wholeHeight(el) })', 'rel(el)'],
  ['her board says nothing of a missing weight', 'src/shell/windows/tally.js', "const why = !sc.board ? '' : st.away ? t('tally.board_hunting') : takeWhyOf(tally, st.away, suggest);", "const why = !sc.board ? '' : st.away ? t('tally.board_hunting') : '';"],
  ['every Take stays grey until a weight is picked', 'src/shell/windows/tally.js', "st.away || !tally || (!tally.weight && !st.suggest));", "st.away || !tally || !tally.weight);"],
  ['a first Take names no weight', 'src/shell/windows/tally.js', "takeTask(ctx.account, cs, task, first ? first.weight : null)", "takeTask(ctx.account, cs, task, null)"],
  ['the weight picker stands over her board again', 'src/shell/windows/tally.js', "    + '<h3 class=\"hw-ledger-head is-on ht-head ht-board-head\"><span></span></h3>'", "    + '<div class=\"ht-weights\"></div><h3 class=\"hw-ledger-head is-on ht-head ht-board-head\"><span></span></h3>'"],
  ['the tally sits at its anchor, over the analyzer', 'src/shell/widget-stack.js', '      const top = stackBelow(at, above, DOCK_EDGE);', '      const top = Math.round(at.top);'],
  ['a tally with nothing to show keeps its box', 'src/shell/widgets/tally-hud.js', "  cls(el, 'is-quiet', !tl || inBar || (!held.length && (hunting || !met)));", "  cls(el.querySelector('.hs-tally'), 'is-quiet', !tl || inBar || (!held.length && (hunting || !met)));"],
  ['a new hero\'s first screen carries Tamsin\'s line beside the coach', 'src/shell/widgets/tally-hud.js', '  const met = !!tl && (!!tl.weight || tl.recent.length > 0);', '  const met = !!tl;'],
  /* TW-11: move and fold (Tyler 2026-10-25) */
  ['a folded analyzer keeps its full minimum height', 'src/shell/shell.js', "      el.style.minHeight = L.folded || phoneLook(doc) ? '' : phoneMq.matches", "      el.style.minHeight = phoneMq.matches"],
  ['the fold press does nothing', 'src/shell/widget-move.js', '    hud.setFolded(id, !hud.layoutOf(id).folded);', ''],
  ['a moved tally still stacks under the analyzer', 'src/shell/widget-stack.js', '      if (!row.below || hud.isMoved(row.id)) continue;', '      if (!row.below) continue;'],
  ['the drop is never kept', 'src/shell/widget-move.js', 'else hud.setPlace(id, hud.layoutOf(id), true);', 'else hud.setPlace(id, hud.layoutOf(id), false);'],
  ['dragging the tally opens her window', 'src/shell/widget-move.js', '    if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); return; }', ''],
  ['the phone drags a widget', 'src/shell/widget-move.js', "    if (e.button !== 0 || o.isPhone()) return;", "    if (e.button !== 0) return;"],
  ['the analyzer makes no room for the tally above the bar', 'src/shell/hud-room.js', 'take(a, r === null && crosses ? DOCK_CAP_MIN_PX : r);', ''],
];

async function main() {
  const at = process.argv.indexOf('--shots');
  const shots = at > 0 ? resolve(process.argv[at + 1] || 'tally-shots') : null;
  if (shots) await mkdir(shots, { recursive: true });
  if (!process.argv.includes('--mutate')) {
    const fails = await checks(null, shots);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'tally-window: ' + fails.length + ' rule(s) RED'
      : 'tally-window: opens on Q; the server\'s tallies and her board; a due tally handed in once in town; Take sends ids only, controls off in flight; refusals in words; nothing taken or handed in mid-hunt; HUD and hunt list read the server; fails safe; the analyzer and the tally move and fold; her line per state, the marks, the once note, the ground link, a chip puts a slot first');
    process.exit(fails.length ? 1 : 0);
  }
  /* A gated push proves only the mutants its diff touches (tools/lib/mutant-scope.mjs); the nightly proves them all. */
  const MINE = scopedMutants('tests/tally-window.mjs', MUTANTS);
  if (!MINE.length) process.exit(0);
  const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9);
  const picked = MINE.filter((m) => !pick || m[0].includes(pick));
  /* --shard=K/N (lane/ci-speed, 2026-11-18: --mutate took 61 of in-page-20's 66 min on the full sweep 44144849725): every Nth
     mutant from the Kth, as tests/client-boot.mjs does; the clean control runs in every shard that holds one. Malformed: exit 2. */
  const sh = process.argv.find((a) => a.startsWith('--shard'));
  const sm = sh && /^--shard=(\d+)\/(\d+)$/.exec(sh);
  if (sh && (!sm || +sm[1] < 1 || +sm[1] > +sm[2])) { console.error('  HARNESS: bad ' + sh + ' (want --shard=K/N, 1 <= K <= N)'); process.exit(2); }
  const list = sm ? picked.filter((_, i) => i % +sm[2] === +sm[1] - 1) : picked;
  if (sm) console.log('  shard ' + sm[1] + '/' + sm[2] + ': ' + list.length + ' of ' + picked.length + ' mutants');
  if (!list.length) process.exit(0);
  const clean = await cleanControl(() => checks(null), { samePlain: true });
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  /* A mutant is caught only by a NAMED rule (TW-n); a run that throws, or a fail line with no rule id, is HARNESS, never a catch
     (tests/_mutant-verdict.mjs; lane/c-hollow-proofs 2026-11-20: this loop scored the first word of ANY fail line as the catch). */
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of list) {
    const text = (await readFile(join(ROOT, file), 'utf8')).replace(/\r\n/g, '\n');
    if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
    console.log(report(name, await judge(() => checks({ [file]: text.replace(from, () => to) }, null, { stopAtFirst: true })), counts));
  }
  console.log(exitOf(counts) ? 'tally-window --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'tally-window --mutate: ' + list.length + '/' + list.length + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}

main();
