#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/catacombs-window.mjs — THE UNMARKED CATACOMBS ON SCREEN, IN A REAL CHROMIUM (lane/b-catacombs-client).
//
//   node tests/catacombs-window.mjs            the rules
//   node tests/catacombs-window.mjs --mutate   every planted defect must turn a named rule RED, each run in only its arm (`CT-2 …`)
//   node tests/catacombs-window.mjs --shots <dir>   also write the desktop (1440x900) and phone (922x423) screenshots
//
// mutant-anchors: src/shell/windows/tower.js src/shell/windows/tower-catacombs.js src/shell/windows/tower-chest.js src/shell/tower-words.js src/session/character-sections.js src/hunt-view/summary-recorder.js src/hunt-view/summary-model.js src/session/catacomb-sections.js src/shell/windows/hunt-summary.js src/world/hunt-maps.js src/shell/widgets/tower-bar.js src/data/text/catacomb.js
//
// play.html with supabase-js and the REST paths stubbed (tests/_client-harness.mjs); the hero is tests/fixtures/alpha-envelope.json ("Tyler",
// slot 0), with a `tower` section (tests/tower-window.mjs's shape) and a `catacomb` section in the shape of 2027-05-08-catacombs.sql
// hr_catacomb_section (its `chest`: hr_chest_section with both key families on). The server half on the real chain is tests/catacombs.mjs
// and tests/envelope-contract.mjs (the reader on the real section).
//   CT-1  SWITCH OFF: no `catacomb` section, so the Tower window draws no Catacombs tab, a forged tab press shows nothing, and no
//         hr_catacomb_start is ever sent; the section arriving shows it, and going away again takes it (the window falls back to Climb)
//   CT-2  THE TAB: the two wings the server lists (name, Deepest Room), the wing that ran last picked; the vault doors of the picked wing
//         top to bottom (the entrance, then a door every 10 rooms with the key the server's rows give in THAT wing, two past the deepest),
//         the start its last descent used picked (the server's last_start), only the wing's checkpoints are presses; the Start Room select
//         is the same pick; Deepest Room, Rank and Party Rank are the server's boards; the keys box says each family's week and the
//         Catacomb keys held; the last descent and the party as label rows; Enter sends ONE hr_catacomb_start naming only the slot, the
//         picked wing, the picked door and a key; a wing pressed moves the doors and the pick to that wing's own
//   CT-3  OFF WITH WHY: the section's gate under the Level holds Enter off ("Requires Level 10") and names the seat under it; no gate
//         from the server reads "Checking…"; a hunt running holds it off; a checkpoint list out of the server's shape is no start; a
//         catacomb_party_level refusal says the seat's numbers and re-reads the character; a member
//         held by its leader's job is offered Leave party beside the reason that names it (QA pass 9 item 7); a member led by the
//         account's own hero may press Enter, one led by another account's hero reads "Party leader only"
//   CT-4  THE CHEST: a Catacomb key pressed opens the Chest tab on it, the key family picked; its slot says "Armor chance", a key whose armor
//         is not in the chest says "Armor coming soon" (on the slot and on Use, which stays off and sends nothing); Use sends ONE
//         hr_chest_open for that key; an armor answer draws the piece with its slot and weight, the reveal in its metal
//   CT-5  A DESCENT ON THE HUNT BAR AND ITS END: the bar says the room ("Room 10, Keeper" on a vault door); a fall costs nothing: a descent that ended `died` opens no death popup, its card says "Carried up, no XP lost" and offers no Hunt
//         again: its press is Descend again (gold when no step leads), opening the Catacombs tab (QA pass 15 B: a greyed gold Hunt again stood there), and "What happened" says "was carried up" (the Tower's "spat out" stays the Tower's)
//   CT-6  THE PHONE (922x423): the Tower window a sheet inside the screen, the Catacombs tab's wings, doors and Enter inside it, nothing
//         overflowing sideways, no text under 12 px
//   CT-8  THE TAB ABOVE THE BAR, IN ONE FACE (QA pass 11: the Descent rows lay wholly under the sticky door, and the vault doors stood in the browser's
//         own font): at 1440x900 and 1366x768 the window ends above the bar and keeps at least 420 px, Enter whole in view; every wing, door and key
//         press has the window's face, the chest's keys too; scrolled to its end, every Descent row stands whole over the door
//   CT-7  THE WINGS' ROOMS: a descent watched routes to the Catacombs' own map (src/world/hunt-maps.js RUN_MAPS, the vault lane/a-catacomb-art
//         painted), while the staged 165-185 hunting ground on that map and its monsters route nowhere and every shipped map stays first
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-39, step "Catacombs tab (play.html)"):
//  THE UNMARKED CATACOMBS ON SCREEN (lane/b-catacombs-client, 2026-11-18): the Tower window's Catacombs tab only with the
//  `catacomb` section; the server's wings, vault doors and checkpoints the only picks and one Enter one hr_catacomb_start (wing and
//  door); off with why (the door's Level, a stale list, a hunt); the chest's key families and armor keys ("Armor coming soon");
//  a fall costs nothing (no death popup, "carried up"), the hunt bar's room; the wings drawn on the Catacombs' own map
//  (src/world/hunt-maps.js RUN_MAPS); a sheet on the phone. --mutate: each mutant runs only the arm its name starts with.
// ════════════════════════════════════════════════════════════════════════
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { ROOT, serve, SDK_STUB } from './_client-harness.mjs';
import { openWin } from './_alpha-windows.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { bootAnswer } from './_boot-answer.mjs';
import { FALL_HOLD } from '../src/session/fall-hold.js';

const BASE_ENV = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const TOWN = { hunt: null, state: Object.assign(clone(BASE_ENV.state), { active_kind: 'idle', active_id: null }) };
const DAY = 86400000;
const SID = '0a0a0a0a-0000-4000-8000-00000000cc01';
const FLOODED = 'unmarked_flooded_wing', BONE = 'unmarked_bone_wing';

/* THE CHEST as hr_chest_section answers it with both families on: the Tower's Bronze, then each wing's Bronze, Silver and Gold (Gold's
   armor not in the chest yet: ready false, the server's chest_not_ready). */
const fam = (family, name, opened, held) => ({ family, name, max: 6, held_max: family === 'tower' ? 30 : 120, per_hero: 30, opened, held, dry: 0, warmth_pm: 1000 });
const KEY = (key, family, item, name, from, ground, gear, helmet, ready) => ({ key, family, item, name, from, skill_plus: gear === 'weapon' ? 1 : 0, gear, ground,
  helmet_pm: helmet, base_pm: 160, chance_ppm: 160000, stokes_default: 0, stokes: [{ n: 1, pm: 1700, cost: 150 }],
  inside: { tower_cinders: 50 }, ready, outfits: [],
  armor: gear === 'armor' ? [{ slot: 'helmet', weight: 'heavy', item: 'tinkers_kettle' }] : null });
function chest(o = {}) {
  const held = o.held || {};
  const keys = [KEY('bronze', 'tower', 'tower_key_bronze', 'Bronze Key', 10, 'the_burning_tower', 'weapon', null, true),
    KEY('waterlogged_bronze', 'catacomb', 'waterlogged_key_bronze', 'Bronze Waterlogged Key', 10, FLOODED, 'armor', 300, true),
    KEY('waterlogged_silver', 'catacomb', 'waterlogged_key_silver', 'Silver Waterlogged Key', 40, FLOODED, 'armor', 300, true),
    KEY('bone_bronze', 'catacomb', 'bone_key_bronze', 'Bronze Bone Key', 10, BONE, 'armor', 700, true),
    KEY('bone_silver', 'catacomb', 'bone_key_silver', 'Silver Bone Key', 40, BONE, 'armor', 700, true),
    KEY('bone_gold', 'catacomb', 'bone_key_gold', 'Gold Bone Key', 70, BONE, 'armor', 700, false)]
    .map((k) => Object.assign(k, { held: held[k.key] || { bag: 0, storage: 0, ring: 0 } }));
  return { on: true, dry: 0, opens: 3, per_call: 20, own_pm: 500, own_family: 'bow', warmth_pm: 1000, week_ends: new Date(Date.now() + 3 * DAY).toISOString(),
    cinders: { bag: 400, storage: 0, ring: 0 }, families: [fam('catacomb', 'Catacomb', 2, 5), fam('tower', 'Tower', 1, 0)], keys };
}
/* The hero's plan for when a hunt ends and the yard's quotes, as hr_hunt_after_section and hr_training_section answer them (alpha-windows AW-35's). */
const AFTER = Object.freeze({ choice: 'train', skill: 'melee', grace_s: 60, job: null, now: null, last: null });
const TRAINING = Object.freeze({ skills: ['melee', 'ranged', 'magic', 'defense'], max_hours: 12,
  quotes: ['melee', 'ranged', 'magic', 'defense'].map((skill) => ({ skill, level: 12, fee_h: 122 })), rate: { xp_h: 30000, xp_h_item: 90000, boost_pm: 3000, min_level: 10, level: 12 } });
/* The Tower's section (the window needs it: the Tower window is the Catacombs' home). */
const towerSection = (o = {}) => ({ hunt: 'the_burning_tower', rules: { room_size: 5, landing_every: 10, floor_limit_ms: 180000, landing_limit_ms: 600000, floor_top: 300 },
  pays: { xp_pm: 375, coin: false, drops: false, bestiary: false, death_loss_pm: 0, blessings: false, stamina: true },
  best_floor: 12, record: 12, checkpoints: [0, 10], run: null, last: null, party: [], chest: chest(o) });
/* The section as hr_catacomb_section answers it: the Bone Wing ran last (from door 10), deepest 23; the Flooded Wing deepest 41. */
function catSection(o = {}) {
  return {
    wings: o.wings || [{ wing: 'bone', hunt: BONE, name: 'Bone Wing', best: 23, record: 23, checkpoints: [0, 10, 20], last_start: 10 },
      { wing: 'flooded', hunt: FLOODED, name: 'Flooded Wing', best: 41, record: 41, checkpoints: [0, 10, 20, 30, 40], last_start: null }],
    last_wing: 'bone',
    rules: { room_size: 5, door_every: 10, room_limit_ms: 180000, door_limit_ms: 600000, room_top: 300 },
    gate: o.gate === null ? undefined : o.gate || { need: 10, level: 25, ok: true, short: [] },
    pays: { xp_pm: 375, coin: false, drops: false, bestiary: false, death_loss_pm: 0, blessings: false, stamina: true },
    run: null,
    last: { session: SID, wing: 'bone', start: 11, top: 23, floors: 13, end_reason: 'died', ended_at: new Date().toISOString(),
      keys: [{ door: 20, key: 'bone_bronze' }], withheld: 1, board: { rank: 7, passed: 2, name: 'Bram' } },
    party: o.party || [],
    field: { solo: { rank: 7, above: [], below: [] }, party: { over: 1000, above: [], below: [] } },
    chest: chest(o),
  };
}
const wait = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

async function stub(page, s) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const body = JSON.parse(r.request().postData() || '{}');
    s.calls.push({ name, body });
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    const loadEnv = () => {
      const env = Object.assign(clone(s.env), { version: ++s.version, ok: true, hunt_server_now_ms: Date.now(), client_state: clone(s.residue) });
      env.tower = clone(s.tower);
      if (s.catacomb) env.catacomb = clone(s.catacomb); else delete env.catacomb;
      env.entry_gates = { tower: { need: 10, level: 25, ok: true, short: [] }, calls: {} };
      return env;
    };
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(body, () => loadEnv()));
    if (name === 'hr_load' || name === 'hr-accrue') return json(loadEnv());
    if (name === 'hr_put_client_states') { for (const p of Object.values(body.p_puts || {})) Object.assign(s.residue, p); return json({ ok: true }); }
    if (/^hr_(tower|chest|catacomb)_/.test(name)) return json(s.answer ? s.answer(name, body) : { ok: true });
    return json({ ok: true });
  });
}
async function signInAndPlay(page, base) {
  await page.goto(base + '/play.html', { waitUntil: 'load' });
  await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
  await page.fill('input[name=email]', 'qa@example.test');
  await page.fill('input[name=password]', 'not-a-real-password');
  await page.click('.auth-submit');
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
  await page.click('[data-app="play"][data-slot="0"]');
  return wait(page, () => document.querySelector('.hs-launchers'));
}
async function replay(page) {
  await page.reload({ waitUntil: 'load' });
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'), null, 4000) && await page.click('[data-app="play"][data-slot="0"]');
  return wait(page, () => document.querySelector('.hs-launchers'));
}
const verbs = (s) => s.calls.filter((c) => /^hr_(tower|chest|catacomb)_/.test(c.name));
const loads = (s) => s.calls.filter((c) => c.name === 'hr_load').length;
/* The Tower window through the Havora window's Hearth door, then a tab (true when it is up). */
async function openTower(page, tab) {
  if (!(await page.evaluate(() => !!document.querySelector('[data-hs-win="havora"]')))) await openWin(page, 'x', 'havora');
  await wait(page, () => document.querySelector('[data-hs-win="havora"] .hv-tower:not([hidden])'));
  await page.click('[data-hs-win="havora"] [data-hs-act="tower"]');
  const up = await wait(page, () => document.querySelector('[data-hs-win="tower"] .tt-pane.is-on'));
  if (up && tab) {
    const shown = await page.evaluate((x) => { const b = document.querySelector('[data-hs-win="tower"] .hw-tab[data-tab="' + x + '"]'); return !!b && !b.hidden; }, tab);
    if (!shown) return false;
    await page.click('[data-hs-win="tower"] .hw-tab[data-tab="' + tab + '"]');
    return wait(page, (x) => document.querySelector('[data-hs-win="tower"] [data-pane="' + x + '"].is-on'), tab);
  }
  return up;
}
const tabView = (page) => page.evaluate(() => {
  const w = document.querySelector('[data-hs-win="tower"] [data-pane="catacomb"]');
  if (!w) return null;
  const words = (e) => Array.from(e.children).map((c) => c.textContent.trim()).filter(Boolean).join(' ');
  const rowsOf = (q) => Array.from(w.querySelectorAll(q + ' .tt-row')).filter((r) => !r.hidden && r.getClientRects().length).map((r) => r.querySelector('.tt-k').textContent + ': ' + r.querySelector('.tt-v').textContent);
  const go = w.querySelector('.tk-go'), sel = w.querySelector('.tk-start-pick');
  return {
    tab: (() => { const b = document.querySelector('[data-hs-win="tower"] .hw-tab[data-tab="catacomb"]'); return b ? (b.hidden ? 'hidden' : b.textContent) : null; })(),
    on: w.classList.contains('is-on'),
    wings: Array.from(w.querySelectorAll('.tk-wing')).map((b) => words(b.querySelector('.tk-wing-words')) + (b.getAttribute('aria-checked') === 'true' ? '*' : '')),
    doors: Array.from(w.querySelectorAll('.tk-door')).map((b) => [b.getAttribute('data-landing'), [b.querySelector('.tk-door-room').textContent, b.querySelector('.tk-door-key').textContent].filter(Boolean).join(' '),
      b.querySelector('.tk-door-tag').hidden ? '' : b.querySelector('.tk-door-tag').textContent, b.disabled ? 'off' : 'on',
      (b.querySelector('.tk-door-ico').hidden ? '' : b.querySelector('.tk-door-ico').getAttribute('src').split('/').pop())].join('|')),
    best: w.querySelector('.tk-big').textContent,
    ranks: Array.from(w.querySelectorAll('.tk-rank')).filter((r) => !r.hidden).map((r) => words(r)),
    fams: Array.from(w.querySelectorAll('.tk-fam')).map((d) => Array.from(d.children).filter((c) => !c.hidden).map((c) => (c.children.length ? words(c) : c.textContent)).join(' | ')),
    keys: Array.from(w.querySelectorAll('.tk-key')).map((b) => [b.querySelector('.tk-key-name'), b.querySelector('.tk-key-sub'), b.querySelector('.tk-key-open')].map((e) => e.textContent.trim()).filter(Boolean).join(' ')),
    /* a line that says the keys held a second time ("Catacomb keys: 0" under "Keys held 0 / 30", the 2026-11-18 shots) */
    keysTwice: Array.from(w.querySelectorAll('*')).filter((e) => e.children.length === 0 && e.getClientRects().length && /^Catacomb keys:/i.test(e.textContent.trim())).length,
    /* the band's name (window-head.js paintHead: the renderer's own title on this tab) */
    title: (document.querySelector('[data-hs-win="tower"] .hs-win-head .hs-win-name') || {}).textContent || null,
    /* Before entering, read whole: every line shown inside the window's body and clear of the Start Room (beside it on a desktop), none under the foot */
    before: Array.from(w.querySelectorAll('.tk-before li')).filter((li) => li.getClientRects().length).map((li) => li.textContent),
    beforeWhole: (() => {
      const body = w.closest('[data-hs-body]') || w, b = body.getBoundingClientRect(), start = w.querySelector('.tt-start-row').getBoundingClientRect();
      return Array.from(w.querySelectorAll('.tk-before li')).filter((li) => li.getClientRects().length)
        .every((li) => { const r = li.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1 && (r.right <= start.left + 1 || r.bottom <= start.top + 1); });
    })(),
    /* When the hunt ends on the foot (./hunt-after-pane.js): shown, the server's pick and fee, over Enter */
    after: (() => {
      const sec = w.querySelector('.tk-foot .hw-after');
      if (!sec) return null;
      const sel = sec.querySelector('.hw-after-pick');
      return { shown: !sec.hidden && !!sec.getClientRects().length, value: sel.value, off: sel.disabled, note: sec.querySelector('.hw-after-note').textContent,
        overEnter: !!(sec.compareDocumentPosition(w.querySelector('.tk-go')) & Node.DOCUMENT_POSITION_FOLLOWING) };
    })(),
    /* each wing slot's "Deepest" line on one line */
    wingLines: Array.from(w.querySelectorAll('.tk-wing-best')).map((e) => { const lh = parseFloat(getComputedStyle(e).lineHeight) || 18; return e.getBoundingClientRect().height < lh * 1.5 ? 1 : 2; }),
    last: rowsOf('.tk-last-box'), party: rowsOf('.tk-party-box'), rules: rowsOf('.tk-rules-box'),
    starts: Array.from(sel.options).map((o) => o.textContent + (o.selected ? '*' : '')),
    go: go.disabled ? 'off' : 'on', why: w.querySelector('.tk-off-why').textContent, gate: Array.from(w.querySelectorAll('.tk-gate li')).map((li) => li.textContent),
    now: w.querySelector('.tk-now').hidden ? '' : w.querySelector('.tk-now').textContent,
    story: (() => { const b = document.querySelector('[data-hs-win="tower"] .tt-story-link'); return !!b && !b.hidden; })(),
    msg: document.querySelector('[data-hs-win="tower"] .hh-intent-msg').textContent,
  };
});
/* Every visible line of the tab (a leaf with its own text): labels, never sentences (tests/tower-window.mjs TW-8's rule). */
const notLabels = (page) => page.evaluate(() => {
  const w = document.querySelector('[data-hs-win="tower"] [data-pane="catacomb"]');
  return Array.from(w.querySelectorAll('*')).filter((e) => e.getClientRects().length && [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()))
    /* the yard's hourly price is a message every door shares (away.train_cost), so it reads as sentences */
    .map((e) => e.textContent.trim()).filter((l) => !/^Training costs \d+ gp\/h for up to \d+h\. If you run out of gold, your hero waits in town\.$/.test(l) && (/\.$/.test(l) || /\byour?\b/i.test(l) || /\. [A-Z]/.test(l)));
});

const ARMS = ['CT-1', 'CT-2', 'CT-3', 'CT-4', 'CT-5', 'CT-6', 'CT-7', 'CT-8'];
const armOf = (name) => ARMS.find((a) => name.startsWith(a + ' ')) || null;
const STOP = Symbol('first red');

async function checks(overrides, shots, { arm = null } = {}) {
  const fails = [];
  if (arm) fails.push = function (...a) { Array.prototype.push.apply(this, a); throw STOP; };
  const runs = (id) => !arm || arm === id;
  const { server, port } = await serve(overrides);
  const browser = await leaseBrowser(chromium);
  const open = async (viewport, s0) => {
    const ctx = await browser.newContext({ viewport, hasTouch: false, isMobile: false });
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    page.setDefaultNavigationTimeout(30000);   // a page load is the machine's, not a rule (a cold load on a busy runner passed 6 s: run 44979114749 in-page-39)
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    const s = Object.assign({ env: Object.assign(clone(BASE_ENV), clone(TOWN)), version: 1, calls: [], residue: {}, tower: towerSection(), catacomb: null, answer: null }, s0);
    await stub(page, s);
    const up = await signInAndPlay(page, 'http://127.0.0.1:' + port);
    return { ctx, page, errors, s, up };
  };
  try {
    if (runs('CT-1')) { // CT-1
      const { ctx, page, errors, s } = await open({ width: 1440, height: 900 }, {});
      if (!(await openTower(page))) fails.push('CT-1 the Tower window never opened');
      let v = await tabView(page);
      if (!v || v.tab !== 'hidden' || v.on) fails.push('CT-1 with the switch off the Catacombs tab reads ' + JSON.stringify(v && [v.tab, v.on]));
      /* the band keeps the Tower's name off the Catacombs tab */
      if (!v || v.title !== 'The Burning Tower') fails.push('CT-1 the Tower window\'s band reads ' + JSON.stringify(v && v.title));
      /* a forged press on the hidden tab shows nothing and sends nothing */
      await page.evaluate(() => document.querySelector('[data-hs-win="tower"] .hw-tab[data-tab="catacomb"]').click());
      await page.evaluate(() => { const b = document.querySelector('[data-hs-win="tower"] .tk-go'); b.disabled = false; b.click(); });
      await page.waitForTimeout(250);
      v = await tabView(page);
      if (!v || v.on || verbs(s).length) fails.push('CT-1 a forged press with the switch off shows ' + JSON.stringify(v && v.on) + ' and sent ' + verbs(s).map((c) => c.name));
      /* the section arrives: the tab shows; it goes away again: the tab is gone and the window is on Climb */
      s.catacomb = catSection();
      await replay(page);
      if (!(await openTower(page, 'catacomb'))) fails.push('CT-1 with the section the Catacombs tab never opened');
      v = await tabView(page);
      if (!v || v.tab !== 'Catacombs' || !v.on) fails.push('CT-1 with the section the tab reads ' + JSON.stringify(v && [v.tab, v.on]));
      s.catacomb = null;
      await replay(page);
      await openTower(page);
      v = await tabView(page);
      const climb = await page.evaluate(() => !!document.querySelector('[data-hs-win="tower"] [data-pane="climb"].is-on'));
      if (!v || v.tab !== 'hidden' || v.on || !climb) fails.push('CT-1 the switch going off leaves the tab ' + JSON.stringify(v && [v.tab, v.on, climb]));
      if (errors.length) fails.push('CT-1 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    if (runs('CT-2')) { // CT-2
      const { ctx, page, errors, s } = await open({ width: 1440, height: 900 },
        { env: Object.assign(clone(BASE_ENV), clone(TOWN), { hunt_after: AFTER, training: TRAINING }), catacomb: catSection({ held: { bone_bronze: { bag: 2, storage: 1, ring: 0 }, bone_gold: { bag: 1, storage: 0, ring: 0 } }, party: [{ seat: 1, name: 'Bram', best: { bone: 19, flooded: 0 }, outfit: null }] }) });
      s.answer = (name) => (name === 'hr_catacomb_start' ? { ok: true, session_id: SID, wing: 'bone', landing: 20, floor: 21, checkpoints: [0, 10, 20] } : { ok: true });
      if (!(await openTower(page, 'catacomb'))) fails.push('CT-2 the Catacombs tab never opened');
      let v = await tabView(page);
      /* the wings: the server's two, the one that ran last picked */
      if (!v || v.wings.join(' || ') !== 'Bone Wing Deepest: 23* || Flooded Wing Deepest: 41') fails.push('CT-2 the wings read ' + JSON.stringify(v && v.wings));
      /* THE 2026-11-18 SHOTS: the band names the Catacombs on this tab; the keys held are said once (the family's line); Before entering
         stands whole over the Start Room, never cut under the foot */
      if (!v || v.title !== 'Unmarked Catacombs') fails.push('CT-2 the window\'s band on the Catacombs tab reads ' + JSON.stringify(v && v.title));
      if (!v || v.keysTwice) fails.push('CT-2 the keys held are said twice');
      if (!v || v.before.length < 3 || !v.beforeWhole) fails.push('CT-2 Before entering is cut or missing: ' + JSON.stringify(v && [v.before, v.beforeWhole]));
      /* WHEN THE HUNT ENDS at the door (the designer, 2026-11-18: a descent's end runs the one plan): the server's pick and the yard's fee,
         on the foot under Before entering, over Enter */
      if (!v || !v.after || !v.after.shown || v.after.value !== 'train:melee' || v.after.note !== 'Training costs 122 gp/h for up to 12h. If you run out of gold, your hero waits in town.'
        || !v.after.overEnter || v.after.off) fails.push('CT-2 When the hunt ends at the Catacombs\' door reads ' + JSON.stringify(v && v.after));
      /* the Bone Wing's doors: the entrance, then 10, 20, 30, 40 (two past the deepest 23), each with the BONE key its rows give, the last
         descent's start (door 10) picked, the first door past the deepest the next key, only the wing's checkpoints pressable */
      const DOORS = ['0|Room 1 Entrance||on|', '10|Room 10 Bronze Bone Key|Start 11|on|bone_key_bronze.png', '20|Room 20 Bronze Bone Key||on|bone_key_bronze.png',
        '30|Room 30 Bronze Bone Key|Next Key|off|bone_key_bronze.png', '40|Room 40 Silver Bone Key||off|bone_key_silver.png'];
      if (!v || v.doors.join(' / ') !== DOORS.join(' / ')) fails.push('CT-2 the Bone Wing\'s doors read ' + JSON.stringify(v && v.doors));
      if (!v || v.starts.join() !== 'Room 1,Room 11*,Room 21' || v.go !== 'on' || v.why) fails.push('CT-2 the Start Room and Enter read ' + JSON.stringify(v && [v.starts, v.go, v.why]));
      /* the column: the boards, each family's week, the keys held, the last descent, the party, the rules */
      if (!v || v.best !== '23' || v.ranks.join() !== 'Rank #7,Party Rank #1,000+') fails.push('CT-2 Deepest Room and the boards read ' + JSON.stringify(v && [v.best, v.ranks]));
      if (!v || v.fams.join(' || ') !== 'Catacomb Keys | Opens left 4 / 6 | Keys Held (All Heroes) 5 / 120 || Tower Keys | Opens left 5 / 6 | Keys Held (All Heroes) 0 / 30')
        fails.push('CT-2 the key families read ' + JSON.stringify(v && v.fams));
      if (!v || v.keys.join(' || ') !== 'Bronze Bone Key x3 Open Chest || Gold Bone Key x1 Armor Coming Soon Open Chest') fails.push('CT-2 the keys held read ' + JSON.stringify(v && v.keys));
      if (!v || v.last.join(' | ') !== 'Wing: Bone Wing | Rooms Cleared: 11 to 23 | Keys Earned: Bronze Bone Key x1 | Key Limit Reached: Not Dropped: 1 | Rank: #7')
        fails.push('CT-2 the last descent reads ' + JSON.stringify(v && v.last));
      if (!v || v.party.join() !== 'Bram: Room 19') fails.push('CT-2 the party reads ' + JSON.stringify(v && v.party));
      if (!v || v.rules.join(' | ') !== 'Kill XP: 37.5% of hunting | Death Penalty: None | Uses: Stamina, supplies | Time Limit: 3m per room | Vault Door Time Limit: 10m')
        fails.push('CT-2 the rules read ' + JSON.stringify(v && v.rules));
      if (!v || v.story) fails.push('CT-2 the Tower\'s Story link shows on the Catacombs tab');
      const bad = await notLabels(page);
      if (bad.length) fails.push('CT-2 the tab says sentences: ' + JSON.stringify(bad));
      if (shots) { await page.waitForTimeout(500); await page.screenshot({ path: join(shots, 'catacombs-tab-desktop-1440x900.png') }); }
      /* a door pressed picks it (the select follows); a door past the record forged into a press picks nothing */
      await page.click('[data-hs-win="tower"] .tk-door[data-landing="20"]');
      await wait(page, () => document.querySelector('[data-hs-win="tower"] .tk-start-pick')?.value === '20');
      await page.evaluate(() => { const b = document.querySelector('[data-hs-win="tower"] .tk-door[data-landing="30"]'); b.disabled = false; b.click(); });
      await page.waitForTimeout(200);
      v = await tabView(page);
      if (!v || v.starts.join() !== 'Room 1,Room 11,Room 21*') fails.push('CT-2 a door pressed picks ' + JSON.stringify(v && v.starts));
      /* the other wing: its own doors (its Waterlogged keys), its own deepest, its own checkpoints (no last start: the deepest door) */
      await page.click('[data-hs-win="tower"] .tk-wing[data-wing="flooded"]');
      await wait(page, () => document.querySelector('[data-hs-win="tower"] .tk-wing[data-wing="flooded"]')?.getAttribute('aria-checked') === 'true');
      v = await tabView(page);
      if (!v || v.best !== '41' || v.starts.join() !== 'Room 1,Room 11,Room 21,Room 31,Room 41*' || !v.doors.some((d) => d === '40|Room 40 Silver Waterlogged Key|Start 41|on|waterlogged_key_silver.png')
        || v.party.join() !== 'Bram: None') fails.push('CT-2 the Flooded Wing reads ' + JSON.stringify(v && [v.best, v.starts, v.doors, v.party]));
      /* back on the Bone Wing its own pick is kept; Enter sends ONE hr_catacomb_start: the slot, the wing, the door, a key */
      await page.click('[data-hs-win="tower"] .tk-wing[data-wing="bone"]');
      await wait(page, () => document.querySelector('[data-hs-win="tower"] .tk-start-pick')?.value === '20');
      await page.click('[data-hs-win="tower"] .tk-go');
      await wait(page, () => / started the descent\.$/.test(document.querySelector('[data-hs-win="tower"] .hh-intent-msg')?.textContent || ''));
      const sent = verbs(s);
      if (sent.length !== 1 || sent[0].name !== 'hr_catacomb_start' || Object.keys(sent[0].body).sort().join() !== 'p_idem,p_landing,p_slot,p_wing'
        || sent[0].body.p_wing !== 'bone' || sent[0].body.p_landing !== 20 || sent[0].body.p_slot !== 0 || !/^[0-9a-f-]{36}$/.test(sent[0].body.p_idem))
        fails.push('CT-2 Enter sent ' + JSON.stringify(sent));
      if (errors.length) fails.push('CT-2 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    if (runs('CT-3')) { // CT-3
      const short = { need: 10, level: 25, ok: false, short: [{ seat: 1, name: 'Bram', level: 8 }] };
      const { ctx, page, errors, s } = await open({ width: 1440, height: 900 }, { catacomb: catSection({ gate: short }) });
      await openTower(page, 'catacomb');
      let v = await tabView(page);
      if (!v || v.go !== 'off' || v.why !== 'Requires Level 10' || v.gate.join() !== 'Bram: Level 8') fails.push('CT-3 a seat under the Level reads ' + JSON.stringify(v && [v.go, v.why, v.gate]));
      const n0 = verbs(s).length;
      await page.click('[data-hs-win="tower"] .tk-go', { force: true }).catch(() => {});
      await page.waitForTimeout(200);
      if (verbs(s).length !== n0) fails.push('CT-3 an off Enter sent ' + verbs(s).slice(n0).map((c) => c.name));
      /* no gate from the server: locked, never guessed open */
      s.catacomb = catSection({ gate: null });
      await replay(page); await openTower(page, 'catacomb');
      v = await tabView(page);
      if (!v || v.go !== 'off' || v.why !== 'Checking…') fails.push('CT-3 no gate reads ' + JSON.stringify(v && [v.go, v.why]));
      /* a checkpoint list out of the server's shape: no start, Enter off */
      s.catacomb = catSection({ wings: [{ wing: 'bone', hunt: BONE, name: 'Bone Wing', best: 23, record: 23, checkpoints: [20, 10], last_start: 10 }] });
      await replay(page); await openTower(page, 'catacomb');
      v = await tabView(page);
      if (!v || v.starts.length || v.go !== 'off' || v.why !== 'No start room available') fails.push('CT-3 a forged checkpoint list reads ' + JSON.stringify(v && [v.starts, v.go, v.why]));
      /* A MEMBER HELD BY ITS LEADER'S JOB (QA pass 9 item 7: the door said "Leave party to go alone" with no Leave party anywhere on it): the real pane patched
         for a member beside its leader's open hero at a job. Leave party stands beside the reason, shown only then, and its press is ONE party leave. */
      s.catacomb = catSection();
      await replay(page); await openTower(page, 'catacomb');
      const held = await page.evaluate(async (sec) => {
        const C = await import('/src/shell/windows/tower-catacombs.js?v=0.1.0'), S = await import('/src/session/catacomb-sections.js?v=0.1.0');
        const pane = document.querySelector('[data-hs-win="tower"] [data-pane="catacomb"]'), now = new Date().toISOString();
        const party = (me) => ({ id: '22222222-2222-4222-8222-222222222222', max: 4, open: false, leader_seat: 0, self_seat: me, members: [{ seat: 0, name: 'Brenna' }, { seat: 1, name: 'Tyler' }] });
        const job = { id: '11111111-1111-4111-8111-111111111111', recipe: 'fish_b0', name: 'Catch Shrimp', face: 'shrimp', trade: 'fishing', band: 0, count: 143, fee: 0, level: 1, started_at: now,
          ends_at: new Date(Date.now() + 4 * 3600000).toISOString(), attempt_ms: 250000, due: false };
        const hero = (secs) => ({ slot: 0, record: { version: 1 }, now: () => Date.now(), serverNow: () => Date.now(), read: (k) => secs[k] });
        const jobs = (j) => ({ trades: { fishing: { xp: 10, level: 2 } }, job: j });
        const boss = hero({ name: 'Brenna', trade_jobs: jobs(job), party: party(0) }), member = hero({ name: 'Tyler', trade_jobs: jobs(null), party: party(1), catacomb: sec });
        const free = hero({ name: 'Brenna', trade_jobs: jobs(null), party: party(0) });
        const at = (peer) => { C.patchCatacombs(pane, member, S.catacombOf(member), { pending: false }, () => [], peer ? [member, peer] : [member]);
          const b = pane.querySelector('[data-hs-act="leave-party"]'); return [pane.querySelector('.tk-off-why').textContent, !!b && !b.hidden && b.getClientRects().length > 0]; };
        const idle = at(free), strange = at(null), busy = at(boss), b = pane.querySelector('[data-hs-act="leave-party"]');
        if (b) { b.click(); b.click(); } /* Leave party asks first (Confirm), the second press leaves */
        return { idle, strange, busy };
      }, catSection());
      if (JSON.stringify(held.busy) !== JSON.stringify(['Your party leader Brenna is at a job (Catch Shrimp). Leave the party to go alone.', true])) fails.push('CT-3 a member held by its leader\'s job reads ' + JSON.stringify(held.busy));
      /* its leader is one of the account's own heroes, so any of them starts the wing (go-ask.js starterOf); another account's leader starts its own */
      if (JSON.stringify(held.idle) !== JSON.stringify(['', false])) fails.push('CT-3 a member led by the account\'s own idle hero reads ' + JSON.stringify(held.idle));
      if (JSON.stringify(held.strange) !== JSON.stringify(['Party leader only', false])) fails.push('CT-3 a member led by another account\'s hero reads ' + JSON.stringify(held.strange));
      for (let i = 0; i < 40 && !s.calls.some((c) => c.name === 'hr_hunt_party_leave'); i++) await page.waitForTimeout(50);
      if (s.calls.filter((c) => c.name === 'hr_hunt_party_leave').length !== 1) fails.push('CT-3 Leave party sent ' + s.calls.filter((c) => c.name === 'hr_hunt_party_leave').length + ' leaves');
      /* a hunt running holds it off */
      s.catacomb = catSection();
      s.env = Object.assign(clone(BASE_ENV), {});
      await replay(page); await openTower(page, 'catacomb');
      v = await tabView(page);
      if (!v || v.go !== 'off' || v.why !== 'Tyler is hunting.') fails.push('CT-3 a hunt running reads ' + JSON.stringify(v && [v.go, v.why]));
      /* the server refuses a seat's Level: its numbers said, the character re-read */
      s.env = Object.assign(clone(BASE_ENV), clone(TOWN));
      s.answer = (name) => (name === 'hr_catacomb_start' ? { ok: false, error: 'catacomb_party_level', who: 'Bram', need: 10, have: 8 } : { ok: true });
      await replay(page); await openTower(page, 'catacomb');
      const l0 = loads(s);
      await page.click('[data-hs-win="tower"] .tk-go');
      const said = await wait(page, () => (document.querySelector('[data-hs-win="tower"] .hh-intent-msg')?.textContent || '').includes('Bram is Level 8, and this requires Level 10.'));
      if (!said || loads(s) <= l0) fails.push('CT-3 a catacomb_party_level refusal reads ' + JSON.stringify(await page.evaluate(() => document.querySelector('[data-hs-win="tower"] .hh-intent-msg')?.textContent)) + ' after ' + (loads(s) - l0) + ' re-reads');
      if (errors.length) fails.push('CT-3 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    if (runs('CT-4')) { // CT-4
      const held = { bone_bronze: { bag: 2, storage: 0, ring: 0 }, bone_gold: { bag: 1, storage: 0, ring: 0 } };
      const { ctx, page, errors, s } = await open({ width: 1440, height: 900 }, { catacomb: catSection({ held }), tower: towerSection({ held }) });
      s.answer = (name, body) => (name === 'hr_chest_open' ? { ok: true, opens: [{ n: 1, stokes: 0, chance_ppm: 160000, weapon: null, family: null, armor: 'tinkers_kettle', slot: 'helmet', weight: 'heavy', outfit: null, bundle: null }],
        haul: { tinkers_kettle: 1, tower_cinders: 50 }, cinders_spent: 0 } : { ok: true });
      await openTower(page, 'catacomb');
      await page.click('[data-hs-win="tower"] .tk-key[data-key="bone_gold"]');
      const onChest = await wait(page, () => document.querySelector('[data-hs-win="tower"] [data-pane="chest"].is-on'));
      const chestView = () => page.evaluate(() => {
        const w = document.querySelector('[data-hs-win="tower"] [data-pane="chest"]');
        const st = (q) => { const b = w.querySelector(q); return !b || b.hidden ? 'none' : b.disabled ? 'off' : 'on'; };
        return { fams: Array.from(w.querySelectorAll('.tc-fam-pick')).map((b) => b.textContent + (b.getAttribute('aria-checked') === 'true' ? '*' : '')),
          picks: Array.from(w.querySelectorAll('.tc-pick')).map((b) => b.querySelector('.tc-pick-name').textContent + ' ' + b.querySelector('.tc-pick-pct').textContent + (b.getAttribute('aria-checked') === 'true' ? '*' : '')),
          use: st('.tc-use'), why: w.querySelector('.tc-off-why').textContent, tip: (w.querySelector('.tc-pick[aria-checked="true"]') || {}).title || '',
          /* a loot item's text column, as tower.css addresses it (a piece that stands out draws its icon in a span frame too) */
          result: w.querySelector('.tt-result').hidden ? null : Array.from(w.querySelectorAll('.tt-result .tc-loot-item')).map((e) => e.querySelector(':scope > span:not(.hh-icon)').textContent).join(' | '),
          reveal: (w.querySelector('.tc-reveal') || { getAttribute: () => null }).getAttribute('data-key') };
      });
      let c = onChest ? await chestView() : null;
      /* the Catacomb family picked, its keys only, the Gold key picked: armor coming soon, on its slot and on Use */
      if (!c || c.fams.join() !== 'Catacomb Keys*,Tower Keys' || c.picks.join(' | ') !== 'Bronze Waterlogged Key Armor Chance: 16% | Silver Waterlogged Key Armor Chance: 16% | Bronze Bone Key Armor Chance: 16% | Silver Bone Key Armor Chance: 16% | Gold Bone Key Armor Coming Soon*')
        fails.push('CT-4 the chest on a Catacomb key reads ' + JSON.stringify(c && [c.fams, c.picks]));
      if (!c || c.use !== 'off' || c.why !== 'Armor Coming Soon') fails.push('CT-4 Use on a key with no armor yet reads ' + JSON.stringify(c && [c.use, c.why]));
      const n0 = verbs(s).length;
      await page.click('[data-hs-win="tower"] .tc-use', { force: true }).catch(() => {});
      await page.waitForTimeout(200);
      if (verbs(s).length !== n0) fails.push('CT-4 an off Use sent ' + verbs(s).slice(n0).map((c) => c.name));
      /* the Bronze Bone Key: its armor chance, its lean on the tip; Use sends ONE hr_chest_open for that key; the piece drawn with its slot and weight */
      await page.click('[data-hs-win="tower"] .tc-pick[data-key="bone_bronze"]');
      await wait(page, () => document.querySelector('[data-hs-win="tower"] .tc-pick[data-key="bone_bronze"]')?.getAttribute('aria-checked') === 'true');
      c = await chestView();
      if (!c || c.use !== 'on' || !/^Helmet Chance: 70%/.test(c.tip) || /Equipped type/.test(c.tip)) fails.push('CT-4 the Bronze Bone Key reads ' + JSON.stringify(c && [c.use, c.tip]));
      await page.click('[data-hs-win="tower"] .tc-use');
      await wait(page, () => !document.querySelector('[data-hs-win="tower"] .tt-result').hidden);
      const sent = verbs(s).slice(n0);
      if (sent.length !== 1 || sent[0].name !== 'hr_chest_open' || sent[0].body.p_key !== 'bone_bronze' || sent[0].body.p_count !== 1 || sent[0].body.p_stokes !== null)
        fails.push('CT-4 Use sent ' + JSON.stringify(sent));
      c = await chestView();
      if (!c || !/^Tinker's Kettle ?Helmet, Heavy/.test(c.result || '') || c.reveal !== 'bronze') fails.push('CT-4 the armor answer reads ' + JSON.stringify(c && [c.result, c.reveal]));
      if (shots) { await page.waitForTimeout(1500); await page.screenshot({ path: join(shots, 'catacombs-chest-armor-desktop-1440x900.png') }); }
      if (errors.length) fails.push('CT-4 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    if (runs('CT-5')) { // CT-5
      const hunt = Object.assign(clone(BASE_ENV.hunt), { hunt_id: BONE });
      /* the session kept its setup (preset 1): a hunt's card would offer Hunt again with it, a descent's never does */
      const ended = Object.assign(clone(hunt), { ended: true, session_id: SID, session: Object.assign({}, hunt.session || {}, { end_reason: 'died', ended_at: new Date().toISOString(), preset: 1 }) });
      /* a descent running: the hunt bar says the room, a vault door's Keeper (the section's run.room: no prediction runs in this stub) */
      const { ctx, page, errors, s } = await open({ width: 1440, height: 900 }, { env: Object.assign(clone(BASE_ENV), { hunt }),
        catacomb: Object.assign(catSection(), { run: { session: SID, wing: 'bone', start: 1, top: 9, floors: 9, room: 10 } }) });
      const bar = await wait(page, () => document.querySelector('.ht-tower:not([hidden]) .ht-floor')?.textContent === 'Room 10, Keeper');
      if (!bar) fails.push('CT-5 the hunt bar on a vault door reads ' + JSON.stringify(await page.evaluate(() => { const e = document.querySelector('.ht-tower'); return e && [e.hidden, e.textContent]; })));
      s.catacomb = catSection();
      s.env = Object.assign(clone(BASE_ENV), { hunt: ended, death_log: [{ id: 1, at: new Date().toISOString(), hunt: BONE, session: SID, monster: 'keeper_dunn', xp: 0, xp_lost: 0, saved: 0 }] });
      await replay(page);
      /* the end card opens by itself; L opens it only where it has not, since on an open one L closes it */
      if (!(await wait(page, () => !!document.querySelector('[data-hs-win="hunt-summary"]'), null, 3000))) await page.keyboard.press('l');
      await wait(page, () => !!document.querySelector('[data-hs-win="hunt-summary"] .hsum-card.is-on'), null, 8000);
      const card = await page.evaluate(() => {
        const w = document.querySelector('[data-hs-win="hunt-summary"]');
        const again = w && w.querySelector('[data-hs-act="again"]');
        return { death: !!document.querySelector('[data-hs-win="death"]'), reason: w && !w.querySelector('.hsum-reason').hidden ? w.querySelector('.hsum-reason').textContent : '',
          again: again ? (again.hidden ? 'hidden' : (again.disabled ? 'off' : 'on') + ':' + (again.getAttribute('title') || '')) : null,
          door: (() => { const b = w && w.querySelector('[data-hs-act="tower-climb"]'); return !b ? null : b.hidden ? 'hidden' : (b.disabled ? 'off' : 'on') + (b.classList.contains('is-primary') ? '*' : '') + ':' + b.textContent; })(),
          offLine: w ? w.querySelector('.hsum-actions + .hh-intent-msg, .hh-intent-msg').textContent : '' };
      });
      if (card.death) fails.push('CT-5 the death popup opened for a descent');
      if (!/^Carried up, no XP lost/.test(card.reason) || /died/i.test(card.reason)) fails.push('CT-5 the card\'s reason reads ' + JSON.stringify(card.reason));
      /* QA pass 15 B: no greyed gold Hunt again on a descent: its own door, the Catacombs tab, is the card's press */
      if (card.again !== 'hidden' || !/^on\*?:Descend Again$/.test(card.door) || /You outgrew this ground|settings weren't saved|A hunt is already running|picks the hunt|hunting somewhere else/.test(card.offLine)) fails.push('CT-5 the descent presses read ' + JSON.stringify([card.again, card.door, card.offLine]));
      else {
        await page.evaluate(() => document.querySelector('[data-hs-win="hunt-summary"] [data-hs-act="tower-climb"]').click());
        if (!(await wait(page, () => document.querySelector('[data-hs-win="tower"] [data-pane="catacomb"].is-on')))) fails.push('CT-5 Descend again opened no Catacombs tab');
      }
      /* A DEATH POPUP MAY COME LATE: on a hunt the screen was showing, death-popup.js followDeaths holds the card for the hero's fall
         (session/fall-hold.js, up to FALL_HOLD.MAX_MS from the end's first look). Read only with the summary card, a popup still on its hold
         read as "none" (run 49356626670 in-page-39: the CT-5 popup mutant escaped on the runner). Watch the whole hold and a margin. */
      if (!card.death && await wait(page, () => !!document.querySelector('[data-hs-win="death"]'), null, FALL_HOLD.MAX_MS + 1500)) fails.push('CT-5 the death popup opened for a descent (after the fall hold)');
      const falls = await page.evaluate(async () => {
        const src = Array.from(document.querySelectorAll('script[type="module"]')).map((e) => e.src).find((u) => u.includes('?v=')) || '';
        const v = src ? '?v=' + src.split('?v=')[1] : '';
        const R = await import(new URL('src/hunt-view/summary-recorder.js' + v, document.baseURI).href);
        const D = await import(new URL('src/hunt-view/death-explain.js' + v, document.baseURI).href);
        const evs = [{ id: 1, type: 'dmg', atMs: 9000, an: 'Keeper Dunn', t: 7, amount: 42 }, { id: 2, type: 'death', atMs: 10000, u: 7, an: 'Ashby' }];
        const say = (hunt) => D.explainDeaths(evs, { whoOf: R.whoOf, words: R.fallWordsOf(hunt) }).deaths.map((d) => d.lines.join(' ')).join(' ');
        return { bone: say('unmarked_bone_wing'), tower: say('the_burning_tower') };
      }).catch((e) => ({ error: String(e && e.message || e) }));
      if (!/^Ashby was carried up\. /.test(falls.bone || '') || !/^Ashby was knocked out\. /.test(falls.tower || '')) fails.push('CT-5 a fall in What happened reads ' + JSON.stringify(falls));
      if (errors.length) fails.push('CT-5 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    if (runs('CT-6')) { // CT-6
      /* the Flooded Wing never descended (the 2026-11-18 phone shots: "Deepest Room: None" wrapped, and "Rank #1" stood beside it) */
      const wings = [{ wing: 'bone', hunt: BONE, name: 'Bone Wing', best: 23, record: 23, checkpoints: [0, 10, 20], last_start: 10 },
        { wing: 'flooded', hunt: FLOODED, name: 'Flooded Wing', best: 0, record: 0, checkpoints: [0], last_start: null }];
      /* a Waterlogged key held too: its long name is the one that ran under Open chest in the narrow column (2026-11-18 local-world read) */
      const { ctx, page, errors } = await open({ width: 922, height: 423 }, { catacomb: catSection({ wings, held: { bone_bronze: { bag: 2, storage: 0, ring: 0 },
        waterlogged_silver: { bag: 1, storage: 0, ring: 0 } } }) });
      if (!(await openTower(page, 'catacomb'))) fails.push('CT-6 the Catacombs tab never opened on the phone');
      await page.waitForTimeout(400);
      let pv = await tabView(page);
      if (!pv || pv.wings.join(' || ') !== 'Bone Wing Deepest: 23* || Flooded Wing Deepest: —' || pv.wingLines.some((n) => n !== 1) || pv.ranks.join() !== 'Rank #7,Party Rank #1,000+')
        fails.push('CT-6 the phone\'s wings read ' + JSON.stringify(pv && [pv.wings, pv.wingLines, pv.ranks]));
      await page.click('[data-hs-win="tower"] .tk-wing[data-wing="flooded"]');
      await wait(page, () => document.querySelector('[data-hs-win="tower"] .tk-wing[data-wing="flooded"]')?.getAttribute('aria-checked') === 'true');
      pv = await tabView(page);
      if (!pv || pv.best !== '—' || pv.ranks.length) fails.push('CT-6 a wing never descended shows ' + JSON.stringify(pv && [pv.best, pv.ranks]));
      if (shots) await page.screenshot({ path: join(shots, 'catacombs-tab-phone-922x423-flooded.png') });
      await page.click('[data-hs-win="tower"] .tk-wing[data-wing="bone"]');
      await page.waitForTimeout(300);
      const fit = await page.evaluate(() => {
        const win = document.querySelector('[data-hs-win="tower"]'), pane = win.querySelector('[data-pane="catacomb"]');
        const r = win.getBoundingClientRect();
        const small = Array.from(pane.querySelectorAll('*')).filter((e) => e.getClientRects().length && [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()))
          .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.textContent.trim());
        const wide = Array.from(pane.querySelectorAll('.tk-wing, .tk-door, .tk-go, .tk-start-pick')).filter((e) => e.getClientRects().length)
          .filter((e) => { const b = e.getBoundingClientRect(); return b.left < r.left - 1 || b.right > r.right + 1; }).map((e) => e.className);
        const body = win.querySelector('.hs-win-body') || pane;
        /* what sticks out sideways, when anything does (the red names it) */
        const br = body.getBoundingClientRect();
        const over = body.scrollWidth > body.clientWidth + 1 ? Array.from(pane.querySelectorAll('*')).filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > br.right + 1)
          .map((e) => e.className || e.tagName).slice(0, 6) : [];
        /* a key row whose name sticks out of its box or runs under its Open chest label (the text's own line boxes, a Range's) */
        const keysCut = Array.from(pane.querySelectorAll('.tk-key')).filter((k) => k.getClientRects().length).filter((k) => {
          const name = k.querySelector('.tk-key-name'), o = k.querySelector('.tk-key-open').getBoundingClientRect(), rg = document.createRange();
          rg.selectNodeContents(name);
          return name.scrollWidth > name.clientWidth + 1
            || [...rg.getClientRects()].some((x) => x.right > o.left + 1 && x.left < o.right - 1 && x.bottom > o.top + 1 && x.top < o.bottom - 1);
        }).map((k) => k.getAttribute('data-key'));
        return { inside: r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1, wings: pane.querySelectorAll('.tk-wing').length,
          sideways: body.scrollWidth > body.clientWidth + 1, small, wide, over, keysCut, keys: pane.querySelectorAll('.tk-key').length };
      });
      if (!fit.inside || fit.wings !== 2 || fit.sideways || fit.small.length || fit.wide.length || fit.keysCut.length || fit.keys !== 2) fails.push('CT-6 the phone sheet reads ' + JSON.stringify(fit));
      if (shots) await page.screenshot({ path: join(shots, 'catacombs-tab-phone-922x423.png') });
      /* Enter is reachable: scrolled into the sheet, it is on screen and pressable */
      const reach = await page.evaluate(() => { const b = document.querySelector('[data-hs-win="tower"] .tk-go'); b.scrollIntoView({ block: 'nearest' });
        const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && !b.disabled; });
      if (!reach) fails.push('CT-6 Enter cannot be reached on the phone');
      if (shots) await page.screenshot({ path: join(shots, 'catacombs-tab-phone-922x423-enter.png') });
      if (errors.length) fails.push('CT-6 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    if (runs('CT-8')) { // CT-8
      const { ctx, page, errors } = await open({ width: 1440, height: 900 }, { catacomb: catSection({ held: { bone_bronze: { bag: 2, storage: 0, ring: 0 } },
        party: [{ seat: 1, name: 'Torrinvald Holtstead', best: { bone: 4, flooded: 0 } }] }) });
      for (const vp of [{ width: 1440, height: 900 }, { width: 1366, height: 768 }]) {
        const at = vp.width + 'x' + vp.height;
        await page.setViewportSize(vp);
        const shut = await page.$('[data-hs-win="tower"] .hs-win-head .hs-close');
        if (shut) { await shut.click(); await wait(page, () => !document.querySelector('[data-hs-win="tower"]')); }
        if (!(await openTower(page, 'catacomb'))) { fails.push('CT-8 [' + at + '] the Catacombs tab never opened'); continue; }
        await page.waitForTimeout(600);
        const r = await page.evaluate(async () => {
          const w = document.querySelector('[data-hs-win="tower"]'), body = w.querySelector('[data-hs-body]'), q = (e) => e.getBoundingClientRect(), v = q(body), bar = q(document.querySelector('.hb-bar'));
          const shown = (sel) => Array.from(w.querySelectorAll(sel)).filter((e) => e.getClientRects().length);
          const face = getComputedStyle(body).fontFamily, go = q(w.querySelector('.tk-go'));
          const presses = shown('.tk-wing, .tk-door, .tk-key'), odd = presses.filter((e) => getComputedStyle(e).fontFamily !== face).map((e) => e.className);
          const out = { bottom: Math.round(q(w).bottom), h: Math.round(q(w).height), bar: Math.round(bar.top), go: go.height > 0 && go.top >= v.top && go.bottom <= v.bottom + 1, presses: presses.length, odd };
          out.door = q(w.querySelector('.tk-foot')).height / v.height;
          /* as it opens, no head of the column stands over the door with its rows under it */
          const low = q(w.querySelector('.tk-foot')).top;
          out.alone = shown('.tk-side h3').filter((h) => q(h).top >= v.top && q(h).top < low && !Array.from(h.parentElement.querySelectorAll('.tt-row, .tk-fam, .tt-best')).some((e) => e.getClientRects().length && q(e).bottom <= low + 1)).map((h) => h.textContent);
          body.scrollTop = body.scrollHeight;
          await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
          const foot = q(w.querySelector('.tk-foot')), rows = shown('.tk-rules-box .tt-row');
          out.rows = rows.length;
          out.hid = rows.filter((e) => { const b = q(e); return !(b.height > 0 && b.top >= v.top - 1 && b.bottom <= foot.top + 1); }).map((e) => e.textContent);
          w.querySelector('.hw-tab[data-tab="chest"]').click();
          await new Promise((f) => setTimeout(f, 400));
          const keys = shown('.tc-pick');
          out.keys = keys.length;
          out.odd.push(...keys.filter((e) => getComputedStyle(e).fontFamily !== face).map((e) => e.className));
          return out;
        });
        if (!(r.bar > 0) || r.bottom > r.bar || r.h < 420) fails.push('CT-8 [' + at + '] the window is ' + r.h + ' px, ends at ' + r.bottom + ' with the bar at ' + r.bar);
        if (!r.go) fails.push('CT-8 [' + at + '] Enter is not whole in the window\'s view');
        if (process.env.HR_DEBUG) console.log(at, JSON.stringify(r));
        if (vp.height === 900 && r.door > 0.4) fails.push('CT-8 [' + at + '] the door takes ' + Math.round(r.door * 100) + '% of the window');
        if (r.alone.length) fails.push('CT-8 [' + at + '] a head with its rows under the door: ' + JSON.stringify(r.alone));
        if (!(r.presses > 6) || !r.keys) fails.push('CT-8 CONTROL [' + at + '] ' + r.presses + ' presses, ' + r.keys + ' chest keys');
        else if (r.odd.length) fails.push('CT-8 [' + at + '] not in the window\'s face: ' + JSON.stringify(Array.from(new Set(r.odd))));
        if (!(r.rows > 3)) fails.push('CT-8 CONTROL [' + at + '] ' + r.rows + ' Descent rows');
        else if (r.hid.length) fails.push('CT-8 [' + at + '] the Descent rows under the door: ' + JSON.stringify(r.hid));
        if (shots) await page.screenshot({ path: join(shots, 'catacombs-above-bar-' + at + '.png') });
      }
      if (errors.length) fails.push('CT-8 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    /* THE WINGS' ROOMS (src/world/hunt-maps.js RUN_MAPS), read as the page loads them: a descent watched draws the Catacombs' own map, its
       painted vault; the staged 165-185 hunting ground on that map and its monsters route nowhere (the pack is not served), and no
       shipped map moves */
    if (runs('CT-7')) { // CT-7
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.goto('http://127.0.0.1:' + port + '/play.html', { waitUntil: 'load' });
      const r = await page.evaluate(async (w) => {
        const src = Array.from(document.querySelectorAll('script[type="module"]')).map((e) => e.src).find((x) => x.includes('?v=')) || '';
        const v = src ? '?v=' + src.split('?v=')[1] : '';
        const HM = await import(new URL('src/world/hunt-maps.js' + v, document.baseURI).href);
        const MAPS = await import(new URL('src/data/world/maps/index.js' + v, document.baseURI).href);
        const got = Object.fromEntries(Object.keys(w).map((h) => [h, HM.HUNT_MAP_INDEX[h] || null]));
        const leak = ['unmarked_catacombs', 'shrouded_pauper', 'vault_leech', 'bone_wall', 'night_carter', 'keeper_dunn'].filter((id) => id in HM.HUNT_MAP_INDEX);
        const shipped = MAPS.WORLD_MAPS.map((m) => m.id), drawn = HM.DRAWN_MAPS.map((m) => m.id);
        return { got, leak, head: drawn.slice(0, shipped.length).join() === shipped.join(), extra: drawn.filter((id) => !shipped.includes(id)).join() };
      }, { [FLOODED]: 'unmarked_catacombs', [BONE]: 'unmarked_catacombs', the_burning_tower: 'burning_tower', mill_cellar: 'mill_cellar' });
      if (Object.values(r.got).join() !== 'unmarked_catacombs,unmarked_catacombs,burning_tower,mill_cellar') fails.push('CT-7 a fight routes to ' + JSON.stringify(r.got));
      if (r.leak.length) fails.push('CT-7 the staged hunting ground leaks into the World: ' + r.leak.join(', '));
      if (!r.head || r.extra !== 'unmarked_catacombs') fails.push('CT-7 the World draws ' + JSON.stringify(r));
      await ctx.close();
    }
  } catch (e) {
    if (e !== STOP) fails.push('a page step threw: ' + String(e && e.message || e).split('\n')[0]);
  } finally {
    await browser.close().catch(() => {});
    server.close();
  }
  /* THE READER, pure (src/session/catacomb-sections.js): no section is no tab; a wing out of shape is dropped, never mended */
  if (!arm || arm === 'CT-1') {
    const C = await import(new URL('../src/session/catacomb-sections.js', import.meta.url).href);
    const cs = (sec) => ({ read: (k) => (k === 'catacomb' ? sec : undefined) });
    if (C.catacombOf(cs(undefined)) !== null || C.catacombOf(cs(null)) !== null) fails.push('CT-1 the reader reads a tab out of no section');
    const one = C.catacombOf(cs(Object.assign(catSection(), { wings: [{ wing: 'Bone!', hunt: BONE, name: 'Bone Wing', best: 1, checkpoints: [0] }, catSection().wings[1]] })));
    if (!one || one.wings.map((w) => w.wing).join() !== 'flooded' || one.lastWing !== null) fails.push('CT-1 the reader keeps a forged wing: ' + JSON.stringify(one && one.wings));
    /* the next key is a door that gives one (QA pass 10, the Tower's nextKeyLanding): on the game's own rows the first stands at Room 40 */
    const { CATACOMB_KEYS } = await import(new URL('../src/data/chests.js', import.meta.url).href);
    const sec = catSection();
    for (const k of sec.chest.keys) { const own = CATACOMB_KEYS.find((x) => x.item === k.item); if (own) k.from = own.from; }
    const cat = C.catacombOf(cs(sec)), w0 = cat.wings.find((w) => w.hunt === BONE);
    const first = Math.min(...CATACOMB_KEYS.filter((k) => k.ground === BONE).map((k) => k.from));
    for (const [best, want] of [[0, first], [16, first], [first, first + cat.rules.doorEvery]]) {
      const got = C.nextKeyDoor(cat, Object.assign({}, w0, { best }));
      if (!(first > 20) || got !== want) fails.push('CT-1 from Room ' + best + ' the next key is at door ' + got + ', want ' + want);
    }
    /* a wing's name comes from the server in English and is read in the player's language, by the words the tables hold for it */
    const L = await import(new URL('../src/data/lang.js', import.meta.url).href);
    for (const [code, words] of [['pt-BR', 'Ala dos Ossos || Ala Inundada'], ['pl-PL', 'Skrzydło Kości || Zalane Skrzydło']]) {
      const table = Object.values(await import(new URL('../src/data/text/' + code + '/data/more-words.js', import.meta.url).href)).find((t) => t && t['Bone Wing']);
      L.setLang(code, { rows: {}, src: table });
      const got = C.catacombOf(cs(catSection())).wings.map((w) => w.name).join(' || ');
      L.setLang('en');
      if (got !== words) fails.push('CT-1 the wings in ' + code + ' read ' + got + ', want ' + words);
    }
  }
  return fails;
}

/* Each plants one defect the rules above exist for. [name, file, from, to] */
const MUTANTS = [
  ['CT-1 the tab shows with the switch off', 'src/shell/windows/tower.js', "prop(root.querySelector('.hw-tab[data-tab=\"catacomb\"]'), 'hidden', !cat);", "prop(root.querySelector('.hw-tab[data-tab=\"catacomb\"]'), 'hidden', false);"],
  ['CT-1 a forged tab press shows the tab with no section', 'src/shell/windows/tower.js', "const offered = (cs, id) => TABS.includes(id) && (id !== 'catacomb' || !!catacombOf(cs));", 'const offered = (cs, id) => TABS.includes(id);'],
  ['CT-2 Enter sends the entrance, not the pick', 'src/shell/windows/tower-catacombs.js', 'startDescent(ctx.account, by, w.wing, door)', 'startDescent(ctx.account, by, w.wing, 0)'],
  ['CT-2 the Catacombs\' door hides When the hunt ends', 'src/shell/windows/tower-catacombs.js', "    + after + '<label class=\"tt-start-row\">", "    + '<label class=\"tt-start-row\">"],
  ['CT-2 the start the last descent used is forgotten', 'src/shell/windows/tower-catacombs.js', '  if (w.lastStart !== null && w.checkpoints.includes(w.lastStart)) return w.lastStart;', '  if (false) return 0;'],
  ['CT-2 a door past the record is a press', 'src/shell/windows/tower-catacombs.js', "      prop(b, 'disabled', pending || !listed);", "      prop(b, 'disabled', pending);"],
  ['CT-2 a door names another wing\'s key', 'src/session/catacomb-sections.js', '  return cat.chest.keys.filter((k) => k.ground === w.hunt)', '  return cat.chest.keys.filter((k) => k.family === \'catacomb\')'],
  ['CT-2 the wing that ran last is not picked', 'src/shell/windows/tower-catacombs.js', ' || wingRow(cat, cat.lastWing) || cat.wings[0];', ' || cat.wings[cat.wings.length - 1];'],
  ['CT-3 Enter ignores the door\'s Level', 'src/shell/windows/tower-catacombs.js', "  if (!cat.gate.ok) return t('tower.off_level', { level: cat.gate.need });", "  if (false) return '';"],
  ['CT-3 a member led by another account\'s hero may press Enter', 'src/shell/windows/tower-catacombs.js', "  if (party && !starterOf(cs, peers)) return t('tower.off_leader');", "  if (false) return '';"],
  ['CT-3 a member led by the account\'s own hero may not press Enter', 'src/shell/windows/tower-catacombs.js', '  if (party && !starterOf(cs, peers))', '  if (party && !party.isLeader)'],
  ['CT-3 a member held by its leader\'s job has no way out (QA9)', 'src/shell/windows/tower-catacombs.js', "prop(pane.querySelector('[data-hs-act=\"leave-party\"]'), 'hidden', !leaderJobHolds(cs, peers, block));", ''],
  ['CT-3 a gate not read yet opens Enter', 'src/shell/windows/tower-catacombs.js', "  if (!cat.gate) return t('tower.off_checking');", "  if (!cat.gate) return '';"],
  ['CT-3 a seat\'s Level refusal says no numbers', 'src/shell/tower-words.js', "    if (r.error === 'catacomb_party_level' && r.who && num(r.need) && num(r.have))", "    if (false)"],
  ['CT-4 an armor key reads as a weapon chance', 'src/shell/windows/tower-chest.js', ": k.gear === 'armor' ? t('catacomb.armor_chance', { pct }) :", ': false ? \'\' :'],
  ['CT-4 a key with no armor yet says nothing on its slot', 'src/shell/windows/tower-chest.js', "  const soon = k.gear === 'armor' && !k.ready;", '      const soon = false;'],
  ['CT-4 the armor piece is not drawn', 'src/shell/windows/tower-chest.js', '    + armor.map((o) => well(o.armor, itemName(o.armor), armorWords(o.slot, o.weight), true)).join(\'\')', "    + ''"],
  ['CT-4 a key pressed opens the chest on another family', 'src/shell/windows/tower-catacombs.js', "sc.tab = 'chest'; sc.fam = k.family; sc.key = k.key;", "sc.tab = 'chest'; sc.fam = 'tower'; sc.key = k.key;"],
  ['CT-5 the death popup opens in the Catacombs', 'src/session/character-sections.js', "if (typeof r.hunt === 'string' && sessionModeOfHunt(r.hunt).deathLossPm === 0) continue;", "if (r.hunt === 'the_burning_tower') continue;"],
  ['CT-5 a Catacombs fall said as the Tower\'s', 'src/hunt-view/summary-model.js', "fell: (name) => t(up ? 'catacomb.fell' : 'tower.fell', { name }),", "fell: (name) => t('tower.fell', { name }),"],
  ['CT-5 a descent\'s card says knocked out', 'src/hunt-view/summary-model.js', "own: t(up ? 'catacomb.end_carried' : 'summary.end_spat')", "own: t('summary.end_spat')"],
  ['CT-2 the band says The Burning Tower on the Catacombs tab', 'src/shell/windows/tower.js', "return cs && scratchOf(cs).tab === 'catacomb' && offered(cs, 'catacomb') ? t('catacomb.title') : null;", 'return null;'],
  ['CT-6 a Rank beside a wing never descended', 'src/shell/windows/tower-catacombs.js', "prop(el, 'hidden', !f || !ranked);", "prop(el, 'hidden', !f);"],
  ['CT-6 the empty wing says the long label', 'src/data/text/catacomb.js', "wing_none: 'Deepest: —',", "wing_none: 'Deepest Room: None',"],
  ['CT-6 a long key name runs under Open Chest on the phone', 'src/styles/tower.css', '  .tk-key-open { flex-basis: 100%; padding-left: calc(var(--icon-1) + 8px); }\n', ''],
  ['CT-6 Deepest Room says None for a wing never descended', 'src/data/text/tower.js', "  best_none: '—',", "  best_none: 'None',"],
  ['CT-5 the hunt bar says nothing in the Catacombs','src/shell/widgets/tower-bar.js', '  if (!w) return null;', '  return null;'],
  ['CT-8 a control keeps the browser\'s own face', 'src/styles/app.css', ':where(button, input, select, textarea) { font-family: inherit; font-size: 100%; }\n', ''],
  ['CT-8 the window rises over the bar again', 'src/data/shell-windows.js', "width: 660, object: 'ledger', menuTabs", "width: 660, object: 'ledger', rise: true, menuTabs"],
  ['CT-8 the door\'s boxes stand one under the other, over the column', 'src/styles/tower.css', '.tt-climb-foot, .tk-foot { display: grid;', '.tt-climb-foot { display: grid;'],
  ['CT-8 the vault doors scroll with the column', 'src/styles/tower.css', '.tk-doors-box { position: sticky; top: 0; }\n', ''],
  ['CT-7 a descent watched draws the town','src/world/hunt-maps.js', 'export const HUNT_MAP_INDEX = huntMapIndex(DRAWN_MAPS, HUNT_INDEX);', 'export const HUNT_MAP_INDEX = huntMapIndex(WORLD_MAPS, HUNT_INDEX);'],
  ['CT-7 the staged hunting ground routes to its map', 'src/world/hunt-maps.js', '{ hunts: Object.freeze(m.hunts.filter((h) => runRulesOf(h))) }', '{ hunts: m.hunts }'],
  ['CT-5 a descent\'s card keeps its greyed Hunt Again and no door (QA pass 15 B)', 'src/shell/windows/hunt-summary.js', "    const descent = !climb && !cur.live && !!run && run.family === 'catacomb' && !!catacombOf(cs);", '    const descent = false;'],
  /* a descent's Hunt again is now hidden by its door's branch (QA pass 15 B): this plants the offer there, where the player would see it */
  ['CT-5 Hunt Again offered on a descent','src/shell/windows/hunt-summary.js', "    } else if (descent) {\n      prop(go, 'hidden', true);", "    } else if (descent) {\n      prop(go, 'hidden', false);"],
];

async function main() {
  const at = process.argv.indexOf('--shots');
  const shots = at > 0 ? resolve(process.argv[at + 1] || 'catacombs-shots') : null;
  if (shots) await mkdir(shots, { recursive: true });
  if (!process.argv.includes('--mutate')) {
    const fails = await checks(null, shots);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'catacombs-window: ' + fails.length + ' rule(s) RED'
      : 'catacombs-window: no tab with the switch off; the server\'s wings, doors and checkpoints are the only picks and one Enter sends one wing and one door; off with why; the chest opens a Catacomb key on its own family and draws its armor; a fall costs nothing and says so; a sheet on the phone');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(() => checks(null), { samePlain: true });
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9);
  const list = MUTANTS.filter(([name]) => !pick || name.includes(pick));
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of list) {
    const arm = armOf(name);
    if (!arm) { console.log('  ✗ ' + name + ' — HARNESS: its name starts with no arm (' + ARMS.join(', ') + ')'); counts.harness++; continue; }
    const text = (await readFile(join(ROOT, file), 'utf8')).replace(/\r\n/g, '\n');
    if (text.split(from).length !== 2) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found once in ' + file); counts.harness++; continue; }
    console.log(report(name, await judge(() => checks({ [file]: text.replace(from, () => to) }, null, { arm })), counts));
  }
  console.log(exitOf(counts) ? 'catacombs-window --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'catacombs-window --mutate: ' + list.length + '/' + list.length + ' mutants caught, each by a named rule in its own arm');
  process.exit(exitOf(counts));
}

main();
