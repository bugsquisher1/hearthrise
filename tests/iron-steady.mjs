#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/iron-steady.mjs — NOTHING MOVES UNDER THE HAND AND NOTHING COVERS THE BAG (?ui=iron; the owner's play notes of 2026-12-22).
//
//   node tests/iron-steady.mjs                 every rule: the pure words, then the real page on a stub server
//   node tests/iron-steady.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                            each state at 1366x768
//
//   IY-0  (pure) the loot-rules tip names More and Loot Rules under the new UI and today's words without it; a screen with no keys is told none;
//         the first hunt's tip names Start Hunt, the new Hunts window's press
//   IY-1  Configure Action keeps one size and one place whatever ability, food or ammunition the pointer is on, on every tab (it grew from 607 to
//         680 px and jumped 37), the live UI's too
//   IY-2  a cache under the Hunt Report's Loot Kept has Open beside Deposit: it opens the Cache window over the report, asks before it spends, sends ONE
//         hr_cache_open at the quoted fee, and is off while the hunt is live
//   IY-3  Hunt Loot stands in the Inventory only during a hunt, pressed while it is the page; in town the same rows are Loot Rules behind More;
//         both say which page they are, Back to Inventory leads back, and the page is left when its hunt ends
//   IY-4  with a job at work no notice lies on the bag: an answer, a selection and a sale's question take their room from the grid, and the window
//         keeps its size; a Ctrl+click only selects, and a plain click opens Item Details beside the bag (over Chat in its corner, never over the bag)
//   IY-5  Configure Action with a change not saved reads Unsaved Changes, with Save and Discard: Escape and the X leave it standing, Save under the keyboard
//         (owner: "clicking the x isn't intuitive"); Discard sends nothing, Save sends the bar once, and both close it; with no change, and in the live UI, Escape closes
//   IY-6  a menu is the tooltip's plate: a stack's own holds each press once, its loot rule one row of choices under its name; a question about another
//         player keeps the menu's width under the pointer; with the switch off both read as today
//   IY-9  Supplies in a hunt stands in the middle of the screen, off the party's cards, under the hunt's bar with Leave Hunt in reach; each "is below"
//         is one line; Add Supply is a page in it with every offer in sight and its foot where it was; Unsaved Changes stands from the first change with Discard
//         beside Save, and the X and every Escape answer (Save takes the focus) and keep it; Save sends the bar once (hunting review 2026-12-23 H24, H43, H63)
//   IY-7  a choice Equip Upgrades leaves to the player opens on its pieces: the Tasks list names it, its press opens the Inventory with that slot's list up, and
//         in the Inventory the button is Choose Upgrade, lit, and opens the same list, each slot's from its top (it was off, its reason in a tooltip; hunting review 2026-12-23 H39)
//   IY-10 a hero's name over the medallion is whole or not there: hidden while a window lies on it, back when that closes; each kind of Supplies names its switches,
//         Automation; Tamsin's Tally shows nine tasks whole at 1366x768 with Reward over them, and on a lower page ends on a whole row with an arrow for the rest; a picture dropped on the World is not opened (Fable reviews 2026-12-23 A2, B3, B5)
//   IY-8  Supplies comes out on top of what is open: over Chat in town, and in the place of a window it would lie through, which is back when it closes
//         (2026-12-23: its Add Supply stood under Chat, and it opened behind Hunts)
//   IY-11 a Rare is picked with Ctrl, Shift and Ctrl+A as a stack is, and the bar counts and values it; Deposit sends the stacks in one ask and the Rares in one;
//         Sell names them before it sends anything, then sells each at the server's price, and a refusal half way says what was sold and keeps the rest picked
//   IY-12 a small fire moves at its own pace, not the screen's: left alone, in town and in a hunt, the page restyles itself at most PACE.most times a second (it was 60
//         and over), and the medallion's hearth still turns through its pictures; what ends by itself, and a quick smooth motion, keep every frame (iron-embers.js)
//   IY-13 in Supplies and Ammo a rule's picture, name and effect are one press that lights up whole and opens Configure Action on that item (only the name was,
//         and the picture did nothing: owner 2026-12-24); the arrows, the percent, the count, Automation and × keep their own ground
//   IY-14 with the browser zoomed out (90, 80, 75 and 67 %) the hero's facts beside the bag keep their own room: every row and button inside the column,
//         none on another, nothing on the foot (outside audit 2026-12-25: Equip Upgrades lay on the last rows);
//         at 1440 × 900 the foot's line ends with the bag and the search shows its whole word, in all three languages
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-15 | The new interface holds still - Configure Action's size, the report's cache Open, the bag's pages and its notices
// ci-run: node tests/iron-steady.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-steady.mjs --mutate
// mutant-anchors: src/shell/widgets/iron-embers.js src/styles/iron.css src/shell/shell.js src/shell/context-menu.js src/shell/bar-draft.js src/shell/start-open.js src/shell/windows/configure-action.js src/styles/hunt.css src/styles/report.css src/shell/windows/report-cache.js src/shell/windows/report-stage.js src/shell/windows/inventory/iron.js src/shell/windows/inventory/grid.js src/styles/iron-inventory.css src/shell/windows/inventory/item-facts.js src/shell/windows/inventory/item-place.js src/shell/widgets/iron-draft.js src/shell/widgets/iron-layers.js src/shell/widgets/iron-supplies.js src/shell/widgets/iron-bar.js src/styles/iron-hud.css src/shell/company-chores.js src/shell/widgets/upgrade-line.js src/shell/windows/inventory/actions.js src/shell/windows/inventory/state.js src/shell/windows/inventory/iron-menu.js src/shell/windows/action-iron/page.js src/shell/windows/tally.js src/shell/windows/inventory/rare-picks.js src/shell/windows/inventory/item-acts.js
// ════════════════════════════════════════════════════════════════════════
import { wait, openWin, sent, pushEnvelope, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { tradeJobsFixture, UID } from './_client-harness.mjs';
import { readFileSync } from 'node:fs';
import { coachWords } from '../src/shell/key-words.js';
import { HUNT_TUTORIAL } from '../src/data/hunt-tutorial.js';
import { pictureMs } from '../src/shell/widgets/iron-embers.js';

const VIEW = { width: 1366, height: 768 }, B = '[data-hs-win="inventory"] ', R = '[data-hs-win="hunt-summary"] ', C = 'cache_mosslight_glade';
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const skin = (v) => (pg) => pg.addInitScript((s) => localStorage.setItem('hr-ui-skin', s), v);
const iron = skin('iron');
/* in town, at work: the job whose notice stood over the bag */
const town = (e) => {
  for (const k of HUNT) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, bank_cap: 100 });
  e.trade_jobs = tradeJobsFixture(e.now);
  e.trade_jobs.job = { id: '33333333-3333-4333-8333-333333333333', recipe: 'chop_normal', count: 10, level: 3, started_at: e.now, ends_at: new Date(Date.parse(e.now) + 4 * 3600000).toISOString(), attempt_ms: 1440000, due: false };
};
/* two of your own heroes in a party the first leads */
const pair = (e) => {
  town(e);
  Object.assign(e, { hero_slots: [0, 1], account: { ...e.account, max_concurrent: 4 } });
  e.party = { id: '22222222-2222-4222-8222-222222222222', hunt: null, max: 4, self_seat: 0, leader_seat: 0, hold_seat: null, leave_together: false, invited: [], members: [0, 1].map((seat) => ({ seat, name: 'Hero ' + seat, weapon: 'sword', unit: null, hunting: false })) };
  e.party_people = [0, 1].map((n) => ({ seat: n, user: UID, slot: n, name: 'Hero ' + n }));
};
const QUOTE = { ok: true, caches: { [C]: { fee: 2060, coin: 6864 } }, offer: null, day: { done: 0, max: 60 }, press: 15 };
const CARD = { id: '11111111-0000-4000-8000-000000000001', hunt: 'mosslight_glade', at: Date.parse('2026-10-17T12:30:00Z'), reason: 'left', ms: 3600000, kills: 240, xp: 5200, gold: 3100, lootValue: 900, balance: 2800,
  loot: [[C, 1], ['rat_tail', 4]], supplies: [], bag: [], deaths: [], seen: true };
/* the bag open and drawn: its new face loads with its first opening */
const openBag = async (page) => await openWin(page, 'b', 'inventory') && wait(page, (b) => { const w = document.querySelector(b + '.iv-well'); return !!w && w.getBoundingClientRect().height > 0 && !!document.querySelector(b + '.hw-pocket[data-item]'); }, B);
const go = async (page, q, o) => { await page.click(q, Object.assign({ timeout: 4000 }, o)); await page.waitForTimeout(300); };

/* IY-12: measured 11 to 18 a second with the fires held, 60 to 86 without */
const PACE = { settleMs: 9000, watchMs: 3000, most: 32 };

function pure() {
  const bad = [], card = { id: 'loot_rules', text: 'today', textIn: 'today in' }, say = (c, ...a) => coachWords(c, ...a).text;
  if (say(card, false, false, false) !== 'today' || say(card, true, false, false) !== 'today in') bad.push('IY-0 today\'s tip changed its words');
  if (!/More.*Loot Rules/.test(say(card, false, false, true)) || !/More.*Loot Rules/.test(say(card, true, false, true))) bad.push('IY-0 the new UI\'s tip reads ' + JSON.stringify(say(card, true, false, true)));
  if (say({ id: 'x', text: 'a' }, true, false, true) !== 'a') bad.push('IY-0 another tip changed its words');
  const [on, off] = ['steps(12)', 'ease-in-out'].map((easing) => [0, 1].map((computedOffset) => ({ computedOffset, easing }))), pace = (duration, frames, iterations = Infinity) => pictureMs({ duration, iterations }, frames);
  const held = [pace(1800, on), pace(17000, off), pace(900, off), pace(2000, on, 1), pace(1200, [0, 0.5, 1].map((computedOffset) => ({ computedOffset, easing: 'steps(1)' }))), pace(300, on)].join();
  if (held !== '150,150,0,0,600,50') bad.push('IY-12 the pace of a twelve-picture fire, a breath, a quick motion, one that ends, a beat and a fast fire: ' + held);
  /* the first hunt is started on the first screen (src/app/first-entry.js), never picked in Hunts: the card names no other window, and inside it only that window's own press */
  const cellar = HUNT_TUTORIAL.find((c) => c.id === 'to_the_cellar'), inCellar = { ...cellar, textIn: cellar.inWindow };
  if (cellar.start !== 'mill_cellar' || /Enter|Hunts/.test(say(cellar, false, false, true) + say(inCellar, true, false, true)) || say(inCellar, true, false, true) !== 'Press Start Hunt.') bad.push('IY-0 the new UI\'s first hunt tip reads ' + JSON.stringify([say(cellar, false, false, true), say(inCellar, true, false, true)]));
  if (say(cellar, false, false, false) !== cellar.text) bad.push('IY-0 today\'s first hunt tip changed its words');
  /* Town / Home: the place on screen wears the HUD's selected colour, the other the muted label (copy-tonight QA #4: Home looked lit in Havora) */
  const css = readFileSync(new URL('../src/styles/iron.css', import.meta.url), 'utf8');
  if (!/\.world-scene\[aria-pressed="true"\][^}]*color: var\(--k-btn-sel\)/.test(css) || !/\.world-scene\[aria-pressed="false"\][^}]*color: var\(--k-label\)/.test(css)) bad.push('IY-0 Town / Home do not say which place is shown');
  return bad;
}

/* The bag as drawn: the frame, the grid's box, every notice on screen, and what lies over the grid that the grid does not hold. */
const LOOK = (b) => {
  const win = document.querySelector(b.trim()), r = win.getBoundingClientRect(), g = win.querySelector('.iv-well').getBoundingClientRect();
  const says = [...win.querySelectorAll('.iv-says > *, .iv-foot > .hw-bulk')].filter((e) => e.getClientRects().length && e.textContent.trim()).map((e) => ({ c: e.className, q: e.getBoundingClientRect() }));
  const over = [];
  for (let x = g.left + 8; x < g.right - 8; x += 20) for (let y = g.top + 8; y < g.bottom - 4; y += 12) { const at = document.elementFromPoint(x, y); if (at && !win.querySelector('.iv-well').contains(at) && !at.contains(win.querySelector('.iv-well'))) over.push(String(at.className).slice(0, 40)); }
  const shown = (q) => { const e = win.querySelector(q); return !!e && e.getClientRects().length > 0; };
  const hunt = win.querySelector('.iv-foot > .hw-tab[data-tab="hunt"]');
  return { box: [r.top, r.height].map(Math.round).join(), grid: Math.round(g.height), says: says.map((x) => x.c), lap: says.filter((x) => x.q.top < g.bottom - .5).length, over: [...new Set(over)], job: shown('.hw-burying'),
    hunt: shown('.iv-foot > .hw-tab[data-tab="hunt"]'), pressed: hunt.getAttribute('aria-pressed') === 'true', head: shown('.iv-page') ? win.querySelector('.iv-page .ik-sec').textContent : '', back: shown('.iv-page [data-tab="bag"]'), bag: shown('[data-pane="bag"]') };
};

/* the open menu: its frame, width and rows; the loot rule's choices and how many lines they stand on */
const MENU = () => {
  const e = document.querySelector('.hw-menu.is-on'); if (!e) return { rows: [], rules: [], heads: [] };
  const rows = [...e.querySelectorAll('button')], rules = [...e.querySelectorAll('.hw-menu-rules > button')], say = e.querySelector('.hw-menu-say');
  return { frame: getComputedStyle(e).borderImageSource.split('/').pop(), w: Math.round(e.getBoundingClientRect().width), rows: rows.map((b) => ({ act: b.getAttribute('data-hs-act'), says: b.textContent })), heads: [...e.querySelectorAll('.hw-menu-sub')].map((x) => x.textContent),
    rules: rules.map((b) => b.textContent), lines: new Set(rules.map((b) => b.offsetTop)).size, say: say && !say.hidden ? say.textContent : '' };
};

/* the Item Details window as drawn, or null */
const ITEM = (b) => { const e = document.querySelector(b + '.iv-item'), r = e && e.getBoundingClientRect(); return r && r.width ? { over: e.classList.contains('is-over'), box: [r.left, r.top, r.right, r.bottom].map(Math.round).join() } : null; };

const TALLY = { held: [], paid_today: 0, per_day: 3, held_max: 3, order: [], recent: [], day_ends_at: '2030-01-01T00:00:00Z' };
const job = (task, hunt, monster, target, gold, band_min, item) => ({ task, hunt, monster, target, gold, party: false, band_min, held: false, pick: { pick: 'piece', item, qty: 1 } });
const BOARD = [job('cellar_giant_rats', 'mill_cellar', 'rat', 120, 100, 1, 'apprentice_body'), job('thicket_gray_wolves', 'meadowbrook_thicket', 'gray_wolf', 200, 480, 5, 'apprentice_body'), job('cellar_slimes', 'mill_cellar', 'slime', 30, 90, 1, 'apprentice_body'),
  job('ford_fordsunk', 'hasks_ford', 'fordsunk', 30, 5400, 40, 'apprentice_body'), job('warrens_diggers', 'coppercap_warrens', 'goblin_digger', 30, 5300, 32, 'apprentice_body'), job('glade_poachers', 'mosslight_glade', 'glade_poacher', 60, 920, 16, 'apprentice_body')];
/* a full board: nine tasks near the hero */
const NINE = [['cellar_giant_rats', 'mill_cellar', 'rat'], ['thicket_gray_whelps', 'meadowbrook_thicket', 'gray_whelp'], ['thicket_gray_wolves', 'meadowbrook_thicket', 'gray_wolf'], ['thicket_briarcoats', 'meadowbrook_thicket', 'briarcoat_wolf'], ['wickstead_turncoats', 'wickstead', 'turncoat'],
  ['glade_poachers', 'mosslight_glade', 'glade_poacher'], ['warrens_goblin_diggers', 'coppercap_warrens', 'goblin_digger'], ['ford_fordsunk', 'hasks_ford', 'fordsunk'], ['slake_mudlarks', 'the_slake', 'mudlark']].map(([task, hunt, foe], i) => job(task, hunt, foe, 10 + i, 1400 + i * 500, 1, 'apprentice_body'));
/* a Longbow worn (a practice weapon is replaced outright) and four better bows in the bag, one with a Trait of its own: no clear best, so the pick is the player's */
const BOWS = ['ferrymans_bow', 'maple_bow_fine', 'maple_bow_heavy', 'maple_bow_true'];
const bows = (e) => {
  town(e); delete e.trade_jobs; e.tally = TALLY;
  e.level = Object.assign({}, e.level, { level: 64 }); e.skills = Object.assign({}, e.skills, { ranged: { xp: 20000000, level: 90, frac: 0 } });
  e.equipment = { weapon: 'longbow' }; e.inventory = Object.fromEntries(BOWS.map((b) => [b, 1]));
};
/* the Inventory's open slot list as drawn: its pieces with an Equip that is on, and the upgrade button */
const PIECES = (b) => {
  const w = document.querySelector(b.trim()); if (!w) return null;
  const on = (e) => !!e && e.getClientRects().length > 0, btn = w.querySelector('.hw-upgrade button');
  return { list: on(w.querySelector('.iv-slot')) ? [...w.querySelectorAll('.hw-bag-fits .hw-fit')].filter((e) => on(e) && !e.querySelector('button').disabled).map((e) => e.getAttribute('data-item')).sort().join() : '', btn: on(btn) ? btn.textContent : '', off: !!btn && btn.disabled };
};
/* food and drink on the presses' own condition, as a new hero's bar has them */
const below = (e) => { for (const sl of e.hunt_settings.slots) if (sl && sl.action.type === 'consume') sl.conditions[0].op = 'lt'; };
/* the open Supplies window as drawn, or null: `off` the middle in px, whether it lies over the party, what of Leave Hunt it covers, and its words */
const SUPPLIES = (w) => {
  const win = document.querySelector(w.trim()); if (!win) return null;
  const r = win.getBoundingClientRect(), q = (s) => { const e = win.querySelector(s); return e && e.offsetWidth ? e : null; }, words = (s) => { const e = q(s); return e ? e.textContent : ''; };
  const cards = document.querySelector('[data-hs-widget="party"]').getBoundingClientRect(), leave = [...document.querySelectorAll('.ht-bar.is-iron button')].find((e) => /Leave Hunt/.test(e.textContent)), l = leave && leave.getBoundingClientRect();
  const top = l && document.elementFromPoint(l.left + l.width / 2, l.top + l.height / 2), page = q('.hi-add'), pb = page && page.getBoundingClientRect();
  const offers = [...win.querySelectorAll('.hi-add .hh-seg')].filter((e) => e.offsetWidth);
  return { off: Math.round(r.left + r.width / 2 - document.documentElement.clientWidth / 2), party: cards.right > r.left && cards.bottom > r.top, leave: !l ? '' : leave.contains(top) ? 'clear' : String((top || {}).className).slice(0, 40), title: words('.ik-plate'),
    rules: [...win.querySelectorAll('.hi-rule')].filter((e) => e.offsetWidth).length, broken: [...win.querySelectorAll('.hi-when > span')].filter((e) => e.offsetWidth && e.getClientRects()[0].height > 20).map((e) => e.textContent),
    offers: offers.length, cut: offers.filter((e) => { const o = e.getBoundingClientRect(); return o.bottom > pb.bottom + 1 || o.top < pb.top - 1; }).length, foot: Math.round((q('.hi-sup-foot') || win).getBoundingClientRect().top), back: words('[data-x="add"]'),
    ask: words('.hi-ask'), discard: words('[data-hs-act="hi-sup-discard"]'), save: words('[data-hs-act="hi-sup-save"]'), focus: document.activeElement ? document.activeElement.textContent : '' };
};

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, async () => pure(), async ({ fails, open, shot, runs }) => {
    if (runs('IY-1')) for (const ui of ['iron', 'off']) {
      const { ctx, page, errors, up } = await open({ viewport: ui === 'iron' ? { width: 1920, height: 1080 } : VIEW, before: skin(ui) }), at = ' (' + (ui === 'iron' ? 'new' : 'live') + ' UI)', W = '[data-hs-win="configure-action"] ';
      if (!up || !(await openWin(page, 'k', 'configure-action'))) fails.push('IY-1 CONTROL: Configure Action did not open' + at);
      else {
        await page.waitForTimeout(500);
        const box = () => page.evaluate((w) => { const r = document.querySelector(w.trim()).getBoundingClientRect(); return [r.top, r.height].map(Math.round).join(); }, W);
        const first = await box(), moved = [];
        let n = 0;
        for (const tab of await page.$$eval(W + '[data-x="tab"]', (t) => t.map((x) => x.dataset.tab))) {
          await page.$eval(W + '[data-x="tab"][data-tab="' + tab + '"]', (e) => e.click());   // pressed by script: a window that moved can put its own head over the tab, and the size below says so
          await page.waitForTimeout(300);
          const all = await page.$(W + ':is([data-x="all"], [data-x="every"]):visible');
          if (all && /All/i.test(await all.textContent())) { await all.evaluate((e) => e.click()); await page.waitForTimeout(150); }
          const rows = await page.$$(W + '[data-x="pick"]');
          for (const row of rows) {
            await row.hover({ force: true });
            await page.waitForTimeout(60);
            n++;
            const b = await box();
            if (b !== first) moved.push(tab + ' ' + b);
          }
        }
        if (shots) await shot(page, 'steady-configure-' + ui);
        if (n < 8) fails.push('IY-1 CONTROL: only ' + n + ' rows to point at' + at);
        if (moved.length) fails.push('IY-1 the window moves under the pointer' + at + ': ' + first + ' then ' + moved.slice(0, 3).join(' | '));
      }
      if (errors.length) fails.push('IY-1 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('IY-2')) {
      const { ctx, page, errors, s, up } = await open({ viewport: VIEW, before: iron, residue: { huntSummaries: [CARD] },
        mutateEnv: (e) => { town(e); e.gold = 90000; e.gold_v = 1; e.inventory = Object.assign({}, e.inventory, { [C]: 1 }); } });
      s.answer = { hr_cache_quote: () => QUOTE };
      if (up) await page.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-hs-open', 'hunt-summary'); document.querySelector('.hs-launchers').appendChild(b); b.click(); b.remove(); });
      const drawn = up && await wait(page, (w) => { const e = document.querySelector(w + '.rp-loot [data-it]'); return !!e && e.getClientRects().length > 0; }, R, 30000);   // a slow machine opens the report late (52641195793)
      if (!drawn) fails.push('IY-2 CONTROL: the Hunt Report shows no Loot Kept');
      else {
        await go(page, R + '.rp-loot [data-it="' + C + '"]');
        const read = () => page.evaluate((w) => { const q = (x) => document.querySelector(w + x), on = (e) => !!e && e.getClientRects().length > 0; const nm = q('.rp-act b'); return { cut: nm.scrollWidth > nm.clientWidth + 1, open: on(q('.rp-open')) && !q('.rp-open').disabled, stow: on(q('[data-hs-act="rare-stow"]')), box: on(q('.rp-cache')) ? q('.rp-cache').textContent : '' }; }, R);
        const a = await read();
        /* H82: a browser that draws its scrollbars takes 10 px from the squares' row, twice where the column scrolls too */
        const shelf = await page.evaluate((w) => { const e = document.querySelector(w + '.rp-loot .rp-shelf'), full = e.clientWidth; e.style.width = full - 20 + 'px'; const r = { over: e.scrollWidth - e.clientWidth, full }; e.style.width = ''; return r; }, R);
        if (shelf.over > 0) fails.push('IY-2 with scrollbars drawn the loot squares are ' + shelf.over + ' px wider than their row of ' + (shelf.full - 20));
        if (a.cut) fails.push('IY-2 the cache\'s name is cut short beside its presses');
        /* town review 2026-12-23: a Granary Barrel picked, everything under its two presses moved down 40 px, and back up on the next pick */
        const under = () => page.evaluate((w) => { const e = document.querySelector(w + '.rp-act'), b = e.getBoundingClientRect(); return [Math.round(b.height), e.scrollHeight - e.clientHeight]; }, R), two = await under();
        await go(page, R + '.rp-loot [data-it="rat_tail"]');
        const one = await under();
        await go(page, R + '.rp-loot [data-it="' + C + '"]');
        if (one[0] !== two[0] || two[1] > 0) fails.push('IY-2 the picked find\'s row goes from ' + two[0] + ' px on a cache to ' + one[0] + ' on a rat tail, ' + two[1] + ' px over its room');
        if (!a.open || !a.stow) fails.push('IY-2 a cache in the report offers ' + JSON.stringify(a) + ', want Open and Deposit');
        else {
          await go(page, R + '.rp-open');
          const W = '[data-hs-win="cache"] ', pay = W + '[data-hs-act="cb-open"]', pays = () => sent(s, 'hr_cache_open').map((c) => c.body);
          await wait(page, (w) => { const e = document.querySelector(w); return !!e && !e.disabled && /2,060/.test(e.textContent); }, pay, 6000);
          const b = { box: await page.evaluate((w) => { const e = document.querySelector(w); return e ? e.textContent : ''; }, pay) };
          if (shots) await shot(page, 'steady-report-cache');
          if (!/2,060/.test(b.box)) fails.push('IY-2 Open shows ' + JSON.stringify(b.box) + ', not the server\'s fee');
          if (await page.$(pay)) {
            await go(page, pay);
            const p = pays();
            if (p.length !== 1 || p[0].p_fee !== 2060 || p[0].p_item !== C) fails.push('IY-2 the press sent ' + JSON.stringify(p));
          } else fails.push('IY-2 the window has no press that opens the cache: ' + JSON.stringify(b.box));
        }
        await page.keyboard.press('Escape');
        if (!(await wait(page, (w) => !document.querySelector('[data-hs-win="cache"]') && !!document.querySelector(w + '.rp-loot'), R, 3000))) fails.push('IY-2 closing the Cache does not lead back to the report');
        else await go(page, R + '.rp-loot [data-it="rat_tail"]');
        if ((await read()).open) fails.push('IY-2 a rat tail offers Open');
      }
      if (errors.length) fails.push('IY-2 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('IY-3')) {
      const { ctx, page, errors, s, up } = await open({ viewport: VIEW, before: iron });
      if (!up || !(await openBag(page))) fails.push('IY-3 CONTROL: the hunt\'s Inventory did not open');
      else {
        await page.waitForTimeout(600);
        const a = await page.evaluate(LOOK, B);
        if (!a.hunt || a.pressed) fails.push('IY-3 in a hunt the bag reads ' + JSON.stringify(a) + ', want Hunt Loot, not pressed');
        else {
          await go(page, B + '.iv-foot > .hw-tab[data-tab="hunt"]');
          const b = await page.evaluate(LOOK, B);
          if (shots) await shot(page, 'steady-hunt-loot');
          if (!b.pressed || b.head !== 'Hunt Loot' || !b.back || b.bag || b.box !== a.box) fails.push('IY-3 Hunt Loot reads ' + JSON.stringify(b));
          if (b.back) { await go(page, B + '.iv-page [data-tab="bag"]'); const c = await page.evaluate(LOOK, B); if (!c.bag || c.head || c.pressed) fails.push('IY-3 Back to Inventory leads to ' + JSON.stringify(c)); }
          if (!b.pressed) await openBag(page);
          await go(page, B + '.iv-foot > .hw-tab[data-tab="hunt"]');
          town(s.env);
          await pushEnvelope(page, s);
          await page.waitForTimeout(700);
          const e = await page.evaluate(LOOK, B);
          if (e.hunt || !e.bag || e.head) fails.push('IY-3 the hunt over, its page still stands: ' + JSON.stringify(e));
        }
      }
      if (errors.length) fails.push('IY-3 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('IY-3', 'IY-4')) {
      const { ctx, page, errors, up } = await open({ viewport: VIEW, before: iron, mutateEnv: town });
      if (!up || !(await openBag(page))) fails.push('IY-4 CONTROL: the town\'s Inventory did not open');
      else {
        await page.waitForTimeout(700);
        const a = await page.evaluate(LOOK, B), clear = (d, what) => { if (d.lap || d.over.length || d.job || d.box !== a.box) fails.push('IY-4 ' + what + ' covers the bag or moves the window: ' + JSON.stringify(d) + ' (was ' + a.box + ')'); };
        if (runs('IY-4')) {
          if (!/Working/.test(await page.evaluate(() => document.body.textContent))) fails.push('IY-4 CONTROL: no job is at work on screen');
          clear(a, 'the job at work');
          await go(page, B + '.hw-pocket[data-item="bones"]', { modifiers: ['Control'] });
          if (await page.evaluate(ITEM, B)) fails.push('IY-4 a Ctrl+click opens Item Details, over the stacks still to pick');
          await go(page, B + '.hw-pocket[data-item="rat_tail"]', { modifiers: ['Control'] });
          const two = await page.evaluate(LOOK, B);
          if (!two.says.some((c) => /hw-bulk/.test(c))) fails.push('IY-4 CONTROL: no selection strip with two stacks picked: ' + JSON.stringify(two.says));
          clear(two, 'the selection');
          /* the selection's line stands in the foot: over the grid's end it took two rows of the bag and cut a third (owner 2026-12-23) */
          if (two.grid !== a.grid) fails.push('IY-4 the selection takes room from the bag: its grid is ' + two.grid + ' px, was ' + a.grid);
          /* said and measured in one step: the window's own repaint takes the words away */
          const said = await page.evaluate('(() => { document.querySelector(' + JSON.stringify(B + '.hh-intent-msg') + ").textContent = 'Equipped 2 pieces.'; return (" + LOOK + ')(' + JSON.stringify(B) + '); })()');
          if (!said.says.some((c) => /intent-msg/.test(c)) || said.grid >= a.grid) fails.push('IY-4 CONTROL: the answer takes no room: ' + JSON.stringify(said));
          clear(said, 'an answer');
          if (shots) await shot(page, 'steady-town-bag');
          await go(page, B + '.hw-pocket[data-item="bones"]');
          const it = await page.evaluate(ITEM, B);
          if (shots) await shot(page, 'steady-town-item');
          if (!it) fails.push('IY-4 a plain click after a selection does not open Item Details');
          else if (it.over) fails.push('IY-4 Item Details lies over the bag in town: ' + JSON.stringify(it));
        }
        if (runs('IY-3')) {
          if (a.hunt) fails.push('IY-3 Hunt Loot is offered in town');
          await go(page, B + '.iv-more > summary');
          /* More: the sorts as presses (the browser's own list stood there), its buttons one width, Health by its name (town review, fourteenth check) */
          const m = await page.evaluate((b) => { const p = document.querySelector(b + '.hs-more-in'), seen = (e) => e.getClientRects().length; return { list: !!p.querySelector('select'), says: p.innerText.replace(/\s+/g, ' '),
            wide: [...new Set([...p.querySelectorAll('.hh-tool:not(.is-link)')].filter(seen).map((e) => Math.round(e.getBoundingClientRect().width)))], n: [...p.querySelectorAll('.hh-tool:not(.is-link)')].filter(seen).length }; }, B);
          if (m.list || /\bHP\b/.test(m.says) || !/ Armor \d\/6/.test(m.says)) fails.push('IY-3 More reads ' + JSON.stringify(m));
          if (m.n < 2 || m.wide.length !== 1) fails.push('IY-3 More\'s ' + m.n + ' buttons are ' + m.wide.join(', ') + ' px wide');
          const names = () => page.evaluate((b) => [...document.querySelectorAll(b + '.hw-pocket[data-item]:not([data-piece])')].map((e) => e.getAttribute('data-item')).join(), B), was = await names();
          await go(page, B + '[data-sort="name"]'); const byName = await names(), on = await page.$eval(B + '.iv-sorts [aria-pressed="true"]', (e) => e.getAttribute('data-sort'));
          if (on !== 'name' || byName === was) fails.push('IY-3 Name pressed: the sort is ' + on + ', the bag ' + byName);
          await go(page, B + '[data-sort="type"]');
          await go(page, B + '.iv-rules');
          const r = await page.evaluate(LOOK, B);
          if (shots) await shot(page, 'steady-loot-rules');
          if (r.head !== 'Loot Rules' || !r.back || r.bag || r.box !== a.box) fails.push('IY-3 Loot Rules reads ' + JSON.stringify(r));
          if (!(await page.$(B + '[data-pane="hunt"].is-on [data-rule-item]'))) fails.push('IY-3 no loot rule can be set in town');
        }
      }
      if (errors.length) fails.push('IY-4 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('IY-5')) for (const ui of ['iron', 'off']) {
      const { ctx, page, errors, s, up } = await open({ viewport: VIEW, before: skin(ui) }), W = '[data-hs-win="configure-action"]', X = W + ' [data-x=', bars = () => sent(s, 'hr_action_set_options').length;
      const stands = async () => { await page.waitForTimeout(350); return page.evaluate((w) => { const e = document.querySelector(w + ':not(.is-leaving)'); return e ? { msg: e.querySelector('.ca-msg, .cfa-say').textContent, no: e.querySelector(':is(.ca-foot, .cfa-foot) [data-x="cancel"]:not([hidden])')?.textContent, lit: document.activeElement.getAttribute('data-x') } : null; }, W); };
      const pick = async () => { await go(page, X + '"tab"] >> nth=1'); await go(page, X + '"pick"]:not([aria-selected="true"])'); };
      if (!up || !(await openWin(page, 'k', 'configure-action'))) fails.push('IY-5 CONTROL: Configure Action did not open (' + ui + ')');
      else {
        await page.keyboard.press('Escape');
        if (await stands()) fails.push('IY-5 with nothing changed Escape does not close it (' + ui + ')');
        await openWin(page, 'k', 'configure-action'); await pick();
        await page.keyboard.press('Escape');
        const a = await stands();
        if (ui === 'off') { if (a) fails.push('IY-5 the live UI asks too: ' + JSON.stringify(a)); }
        else if (!a || a.msg !== 'Unsaved Changes' || a.no !== 'Discard' || a.lit !== 'save') fails.push('IY-5 Escape with a change not saved: ' + JSON.stringify(a));
        else {
          if (shots) await shot(page, 'steady-unsaved');
          await go(page, X + '"tab"] >> nth=0');
          const on = await stands();
          if (!on || on.msg !== 'Unsaved Changes' || on.no !== 'Discard') fails.push('IY-5 going on hides that the change is not saved: ' + JSON.stringify(on));
          await go(page, '[data-hs-close="configure-action"]');
          const x = await stands();
          if (!x || x.msg !== 'Unsaved Changes' || x.lit !== 'save') fails.push('IY-5 the X drops the change: ' + JSON.stringify(x));
          else await go(page, X + '"cancel"]:visible');
          if ((await stands()) || bars()) fails.push('IY-5 Discard leaves it open or sends ' + bars() + ' bars');
          await openWin(page, 'k', 'configure-action'); await pick();
          await page.keyboard.press('Escape'); await stands();
          await go(page, X + '"save"]');
          await page.waitForTimeout(500);
          if ((await stands()) || bars() !== 1) fails.push('IY-5 Save leaves it open or sent ' + bars() + ' bars');
        }
      }
      if (errors.length) fails.push('IY-5 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('IY-6')) for (const ui of ['iron', 'off']) {
      const { ctx, page, errors, up, s } = await open({ viewport: VIEW, before: skin(ui), shippedFonts: true, mutateEnv: pair });
      s.answer = { 'hr-accrue': (b) => ({ accrued: true, ...s.next(), ...(b.verb === 'vendor_sell_many' ? { ok: true, receipt: { gold: 246 } } : {}) }) };
      const menu = () => page.evaluate(MENU);
      if (!up || !(ui === 'iron' ? await openBag(page) : await openWin(page, 'b', 'inventory'))) fails.push('IY-6 CONTROL: the Inventory did not open (' + ui + ')');
      else {
        await go(page, B + '.hw-pocket[data-item="rat_tail"]', { button: 'right' });
        const m = await menu();
        if (shots) await shot(page, 'steady-menu-' + ui);
        await page.keyboard.press('Escape');
        /* a player's name as a chat line or a party row carries it (src/shell/context-menu.js markPlayer) */
        const named = (id, name, slot) => page.evaluate((who) => { const e = document.getElementById('iy6') || document.createElement('b'); e.textContent = who.name; e.id = 'iy6'; e.style.cssText = 'position:absolute;left:500px;top:300px;z-index:99;pointer-events:auto';
          for (const [k, v] of [['', ''], ['-id', who.id], ['-name', who.name], ['-slot', who.slot]]) if (v !== null) e.setAttribute('data-hs-player' + k, v); document.querySelector('.hs-shell').appendChild(e); }, { id, name, slot });
        await named('22222222-2222-4222-8222-222222222222', 'Tobin', null);
        await page.click('#iy6', { button: 'right', timeout: 3000, force: true }).catch(() => {});
        await page.waitForTimeout(200);
        const was = await menu();
        await page.click('.hw-menu [data-hs-act="block"]', { timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(150);
        const asks = await menu(), of = (x) => (x.rows.find((r) => r.act === 'block') || {}).says;
        if (shots) await shot(page, 'steady-ask-' + ui);
        await page.keyboard.press('Escape');
        await named(UID, 'Hero 1', 1);
        await page.click('#iy6', { button: 'right', timeout: 3000, force: true }).catch(() => {});
        await page.waitForTimeout(200);
        const own = (await menu()).rows.map((r) => r.act).filter((a) => /^party-(leave|remove)$/.test(a)).join();
        if (own !== (ui === 'iron' ? 'party-leave' : 'party-leave,party-remove')) fails.push('IY-6 your own hero\'s menu offers ' + JSON.stringify(own) + ' (' + ui + ')');
        await page.keyboard.press('Escape');
        /* what a sale did, in the words of the deposit and the gift beside it */
        for (const id of ['rat_tail', 'slime_gel']) await page.click(B + '.hw-pocket[data-item="' + id + '"]', { modifiers: ['Control'], timeout: 3000 }).catch(() => {});
        for (const act of ['sell-sel', 'confirm-yes']) await page.click(B + '[data-hs-act="' + act + '"]', { timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(500);
        const told = await page.evaluate((b) => (document.querySelector(b).innerText.match(/Sold for[^\n]*|The shop paid[^\n]*|Sold\./) || [''])[0], B.trim());
        if (told !== (ui === 'iron' ? 'Sold for 246 gp' : 'The shop paid 246 gp.')) fails.push('IY-6 a sale says ' + JSON.stringify(told) + ' (' + ui + ')');
        if (ui === 'iron') {
          if (!/tip\.png/.test(m.frame) || m.heads.join() !== 'Loot Rule' || m.rules.join() !== 'Keep,Deposit,Sell,Ignore' || m.lines !== 1) fails.push('IY-6 a stack\'s menu: ' + JSON.stringify(m));
          if (!was.rows.some((r) => r.says === 'Add Friend')) fails.push('IY-6 a player\'s menu reads ' + was.rows.map((r) => r.says).join());
          if (of(was) !== 'Block' || of(asks) !== 'Confirm' || asks.say !== 'Block Tobin?' || asks.w !== was.w) fails.push('IY-6 Block pressed once: ' + JSON.stringify([was, asks]));
        } else if (/tip\.png/.test(m.frame) || m.heads.join() !== 'Loot Rule,On pickup' || of(asks) !== 'Confirm') fails.push('IY-6 with the switch off: ' + JSON.stringify([m, asks]));
      }
      if (errors.length) fails.push('IY-6 console errors (' + ui + '): ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('IY-7')) {
      const { ctx, page, errors, up } = await open({ viewport: VIEW, before: iron, mutateEnv: bows }), W = '.hk-tasks [data-hs-act="task-do"][data-step="choose"]';
      if (up) await go(page, '.hk-tasks-go');
      if (!up || !(await wait(page, (w) => { const e = document.querySelector(w); return !!e && e.getClientRects().length > 0; }, W, 6000))) fails.push('IY-7 the Tasks list names no choice of gear');
      else {
        if (shots) await shot(page, 'steady-choose-task');
        await go(page, W); await wait(page, (b) => { const e = document.querySelector(b + '.iv-slot'); return !!e && e.getClientRects().length > 0; }, B, 5000);
        const a = await page.evaluate(PIECES, B);
        if (shots) await shot(page, 'steady-choose');
        if (!a || a.list !== BOWS.join()) fails.push('IY-7 Choose an Upgrade opens ' + JSON.stringify(a));
        else {
          await go(page, B + '.iv-slot .ik-cell');
          const b = await page.evaluate(PIECES, B);
          if (b.list || b.btn !== 'Choose Upgrade' || b.off) fails.push('IY-7 with only a choice left the Inventory offers ' + JSON.stringify(b));
          else {
            await go(page, B + '.hw-upgrade button');
            const c = await page.evaluate(PIECES, B);
            if (c.list !== BOWS.join()) fails.push('IY-7 Choose Upgrade opens ' + JSON.stringify(c));
            /* the last list left scrolled down: the next slot's starts at its best piece, and the same slot's is left where the hand put it (H164) */
            const L = B + '.iv-slot', at = () => page.$eval(L, (e) => Math.round(e.scrollTop));
            await page.$eval(L, (e) => { e.style.paddingBottom = '900px'; e.scrollTop = 240; });
            const held = await at();
            await go(page, B + '[data-hs-act="slot"][data-slot="helmet"]');
            if (held !== 240 || (await at()) !== 0) fails.push('IY-7 the next slot\'s list opens ' + (await at()) + ' px down, the last one held at ' + held);
            /* the list goes with its window: opened again with B, it lay over the bag (H175) */
            await go(page, B + '.hw-upgrade button');
            const d = (await page.evaluate(PIECES, B) || {}).list;
            await page.keyboard.press('b'); await page.waitForTimeout(300); await page.keyboard.press('b');
            await wait(page, (b) => { const e = document.querySelector(b + '.hw-upgrade button'); return !!e && e.getClientRects().length > 0; }, B, 5000);
            const f = await page.evaluate(PIECES, B);
            if (!d || !f || f.list || f.btn !== 'Choose Upgrade') fails.push('IY-7 the Inventory closed over a list (' + d + ') and opened again shows ' + JSON.stringify(f));
          }
        }
      }
      if (errors.length) fails.push('IY-7 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('IY-9')) for (const viewport of [VIEW, { width: 1920, height: 1080 }]) {
      const { ctx, page, errors, s, up } = await open({ viewport, before: iron, shippedFonts: true, mutateEnv: below }), at = ' at ' + viewport.width, W = '.hi-supwin.is-open ', bars = () => sent(s, 'hr_action_set_options').length;
      const see = async () => { await page.waitForTimeout(300); return page.evaluate(SUPPLIES, W); };
      if (up) await go(page, '.hi-sup[data-kind="food"]');
      const a = up && await see();
      if (!a || !a.rules || !a.leave) fails.push('IY-9 CONTROL: Supplies did not open in a hunt' + at + ': ' + JSON.stringify(a));
      else {
        if (Math.abs(a.off) > 1 || a.party) fails.push('IY-9 Supplies stands ' + a.off + ' px off the middle' + (a.party ? ', over the party' : '') + at);
        if (a.broken.length) fails.push('IY-9 ' + JSON.stringify(a.broken[0]) + ' takes two lines' + at);
        if (a.leave !== 'clear') fails.push('IY-9 Supplies covers ' + a.leave + at);
        if (a.ask || a.discard) fails.push('IY-9 with nothing changed it says ' + JSON.stringify([a.ask, a.discard]) + at);
        await go(page, W + '[data-x="add"]');
        const b = await see();
        if (shots) await shot(page, 'steady-add-supply-' + viewport.width);
        if (b.title !== 'Add Supply' || b.offers < 6 || b.cut || b.leave !== 'clear' || b.back !== 'Back') fails.push('IY-9 Add Supply shows ' + JSON.stringify(b) + at);
        if (b.foot !== a.foot || b.rules) fails.push('IY-9 Add Supply moves the foot from ' + a.foot + ' to ' + b.foot + ', or leaves the rules up' + at);
        await page.keyboard.press('Escape');
        const c = await see();
        if (!c || c.title !== 'Supplies' || c.offers) fails.push('IY-9 Escape on Add Supply leads to ' + JSON.stringify(c) + at);
        await go(page, W + '.hi-r-more');
        const d = await see();
        if (d.ask !== 'Unsaved Changes' || !d.discard || !d.save || !d.back) fails.push('IY-9 a change not saved reads ' + JSON.stringify(d) + at);
        for (const [how, press] of [['the X', () => go(page, W + '.ik-cell.is-close')], ['Escape', () => page.keyboard.press('Escape')], ['a second Escape', () => page.keyboard.press('Escape')]]) {
          await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); });
          await press();
          const e = await see();
          if (!e || e.focus !== 'Save' || e.ask !== 'Unsaved Changes') { fails.push('IY-9 with a change not saved ' + how + ' gives ' + JSON.stringify(e) + at); break; }
        }
        if (bars()) fails.push('IY-9 a press sent the bar before Save' + at);
        if (await see()) { await go(page, W + '[data-hs-act="hi-sup-save"]'); await page.waitForTimeout(400); }
        if ((await see()) || bars() !== 1) fails.push('IY-9 Save leaves it open or sent ' + bars() + ' bars' + at);
      }
      if (errors.length) fails.push('IY-9 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('IY-11')) {
      const id = (n) => '44444444-4444-4444-8444-44444444444' + n, rare = (n, base, slot, sell, trait) => ({ id: id(n), base, slot, rarity: 'rare', traits: [{ id: trait, rank: 1 }], il: 40, worn: null, escrow: null, sell });
      const FREE = [rare(1, 'steel_helm', 'helmet', 1000, 'last_file'), rare(2, 'steel_helm', 'helmet', 1000, 'last_file'), rare(3, 'iron_belt', 'belt', 200, 'banked_coals'), rare(4, 'iron_boots', 'boots', 300, 'banked_coals')];
      const { ctx, page, errors, s, up } = await open({ viewport: VIEW, before: iron, mutateEnv: (e) => { town(e); delete e.trade_jobs; e.pieces = { pieces: FREE, sell_left: 20, give_left: 3 }; } });
      const cell = (n) => B + '.hw-pocket[data-piece="' + id(n) + '"]', ctrl = { modifiers: ['Control'] }, without = (ids) => { s.env.pieces = Object.assign({}, s.env.pieces, { pieces: s.env.pieces.pieces.filter((p) => !ids.includes(p.id)) }); };
      /* the Rares stand under their own tab (Tyler 2026-12-31), and what is picked there stays picked while a stack is picked on All */
      const tab = (c) => go(page, B + '.iv-tabs > [data-cat="' + c + '"]');
      const see = () => page.evaluate((b) => { const w = document.querySelector(b.trim()), on = (e) => !!e && e.getClientRects().length > 0, q = (x) => w.querySelector(x);
        return { rares: [...w.querySelectorAll('.hw-pocket[data-piece][aria-selected="true"]')].length, all: [...w.querySelectorAll('.hw-pocket[data-item]')].every((e) => e.getAttribute('aria-selected') === 'true'),
          bar: on(q('.hw-bulk')) ? q('.hw-selcount').textContent : '', lock: on(q('[data-hs-act="lock-sel"]')), item: on(q('.iv-item')), ask: on(q('.hw-confirm')) ? [q('.hw-confirm-q').textContent, q('[data-hs-act="confirm-yes"]').textContent].join(' | ') : '', msg: q('.hh-intent-msg').textContent }; }, B);
      if (!up || !(await openBag(page))) fails.push('IY-11 CONTROL: the town\'s Inventory did not open');
      else {
        await page.waitForTimeout(500);
        const want = (got, w, what) => { for (const k of Object.keys(w)) if (w[k] instanceof RegExp ? !w[k].test(got[k]) : got[k] !== w[k]) fails.push('IY-11 ' + what + ': ' + k + ' is ' + JSON.stringify(got[k])); };
        await tab('rares');
        await go(page, cell(3), ctrl); await go(page, cell(4), ctrl);
        want(await see(), { rares: 2, bar: /^2 selected, worth 500 gp$/, lock: true, item: false }, 'two Rares picked with Ctrl');
        /* Lock on the bar locks the Rares themselves (2950-rare-lock.sql); this server answers without locking, so the picks below go on as before */
        s.answer = { hr_piece_lock: () => Object.assign({ ok: true }, s.next()) };
        await go(page, B + '[data-hs-act="lock-sel"]'); await page.waitForTimeout(600);
        const locks = sent(s, 'hr_piece_lock').map((x) => x.body);
        if (locks.length !== 1 || locks[0].p_locked !== true || locks[0].p_pieces.slice().sort().join() !== [id(3), id(4)].join()) fails.push('IY-11 Lock sent ' + JSON.stringify(locks));
        await go(page, cell(3), ctrl); await go(page, cell(4), ctrl);   // a Lock lets the picks go
        if (shots) await shot(page, 'steady-rares-picked');
        await go(page, cell(4), ctrl); await go(page, cell(1), ctrl);
        want(await see(), { rares: 2, bar: /^2 selected, worth 2,200 gp$/ }, 'one let go, and a square of two alike picked');
        await page.keyboard.press('Escape'); await page.waitForTimeout(200);
        want(await see(), { rares: 0, bar: '' }, 'Escape');
        await go(page, cell(1)); want(await see(), { rares: 0, item: true }, 'a plain press');
        await go(page, cell(4), { modifiers: ['Shift'] });   // on a stack, with Chat open, Shift links it there
        want(await see(), { rares: 3, item: false }, 'Shift from one Rare to another');
        await page.keyboard.press('Escape'); await page.keyboard.press('Control+a'); await page.waitForTimeout(200);
        want(await see(), { rares: 3, all: true }, 'Ctrl+A');
        await page.keyboard.press('Control+a'); await page.waitForTimeout(200);
        /* Deposit: the stack in its one ask, both Rares in theirs */
        let refuse = false;
        s.answer = { hr_bank_move_many: () => { delete s.env.inventory.rat_tail; return Object.assign({ ok: true, count: 1 }, s.next()); },
          hr_piece_store: (b) => { without(b.p_pieces); return Object.assign({ ok: true }, s.next()); },
          hr_piece_sell_many: (b) => { if (refuse) return { ok: false, error: 'sell_day_cap', sold: 20, max: 20 }; without(b.p_pieces); return Object.assign({ ok: true }, s.next()); } };
        await go(page, cell(3), ctrl); await go(page, cell(4), ctrl); await tab('all'); await go(page, B + '.hw-pocket[data-item="rat_tail"]', ctrl); await tab('rares');
        await go(page, B + '[data-hs-act="deposit-sel"]'); await page.waitForTimeout(600);
        const put = sent(s, 'hr_piece_store'), moved = sent(s, 'hr_bank_move_many');
        if (put.length !== 1 || put[0].body.p_stored !== true || put[0].body.p_pieces.slice().sort().join() !== [id(3), id(4)].join() || moved.length !== 1 || moved[0].body.p_items.map((x) => x.item).join() !== 'rat_tail') fails.push('IY-11 Deposit sent ' + JSON.stringify([put, moved].map((l) => l.map((x) => x.body))));
        want(await see(), { rares: 0, bar: '', msg: 'Deposited 1 stack, 2 Rares' }, 'after Deposit');
        /* ...and one refused after the stack went in: what went in, why it ended, and the Rare still picked */
        s.env.inventory.rat_tail = 5; s.answer.hr_piece_store = () => ({ ok: false, error: 'storage_full', used: 40, max: 40 });
        await pushEnvelope(page, s); await page.waitForTimeout(300);
        await go(page, cell(1), ctrl); await tab('all'); await go(page, B + '.hw-pocket[data-item="rat_tail"]', ctrl); await tab('rares');
        await go(page, B + '[data-hs-act="deposit-sel"]'); await page.waitForTimeout(600);
        want(await see(), { rares: 1, msg: /^Deposited 1 stack\. .*full/i }, 'a Deposit stopped half way');
        await page.keyboard.press('Escape'); await page.waitForTimeout(200);
        /* Sell: asked with the Rares named, nothing sent before the yes; the stack sold and the Rares refused, so the stack is said as sold and the square is
           still picked; then both Rares in ONE ask, each at its own price */
        await go(page, cell(1), ctrl); await page.keyboard.press('Delete'); await page.waitForTimeout(300);
        want(await see(), { ask: 'Sell 2 Rares? | Sell for 2,000 gp' }, 'the sale\'s question');
        /* a Signature and a Very Rare beside a Rare are named, not counted as Rares (playtest 2026-12-24) */
        const named = await page.evaluate(async () => { const m = await import(performance.getEntriesByType('resource').map((r) => r.name).find((u) => u.includes('/inventory/rare-picks.js'))), p = (o) => Object.assign({ base: 'iron_belt', slot: 'belt', rarity: 'rare', traits: [], sell: 1 }, o);
          return m.pickWords(1, [p({}), p({ rarity: 'signature', signature: 'cairn_belt' }), p({ rarity: 'very_rare' }), p({})]); });
        if (named !== '1 stack, 1 Signature, 1 Very Rare, 2 Rares') fails.push('IY-11 a sale of four finds and a stack names ' + JSON.stringify(named));
        if (shots) await shot(page, 'steady-rares-sale');
        if (sent(s, 'hr_piece_sell_many').length) fails.push('IY-11 a Rare was sold before the yes');
        await go(page, B + '[data-hs-act="confirm-yes"]'); await page.waitForTimeout(600);
        const asks = () => sent(s, 'hr_piece_sell_many').map((x) => x.body.p_pieces.map((p, i) => p.slice(-1) + ':' + x.body.p_gold[i]).join()).join(' | ');
        if (asks() !== '2:1000,1:1000') fails.push('IY-11 the yes sent ' + asks());
        want(await see(), { rares: 0, bar: '', msg: /2,000 gp/ }, 'after the sale');
        s.env.inventory.rat_tail = 5; s.env.pieces = Object.assign({}, s.env.pieces, { pieces: [FREE[2]] }); refuse = true;
        s.answer['hr-accrue'] = (b) => { if (b.verb === 'vendor_sell_many') delete s.env.inventory.rat_tail; return { accrued: true, ...s.next(), ...(b.verb === 'vendor_sell_many' ? { ok: true, receipt: { gold: 246 } } : {}) }; };
        await pushEnvelope(page, s); await page.waitForTimeout(300);
        await go(page, cell(3), ctrl); await tab('all'); await go(page, B + '.hw-pocket[data-item="rat_tail"]', ctrl); await page.keyboard.press('Delete'); await page.waitForTimeout(300);
        want(await see(), { ask: /^Sell 1 stack, 1 Rare\? / }, 'the question for a stack and a Rare');
        await go(page, B + '[data-hs-act="confirm-yes"]'); await page.waitForTimeout(600); await tab('rares');
        want(await see(), { rares: 1, msg: /246 gp\. .*limit/ }, 'a sale stopped half way');
      }
      if (errors.length) fails.push('IY-11 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('IY-10')) {
      const { ctx, page, errors, s, up } = await open({ viewport: VIEW, before: iron, shippedFonts: true, mutateEnv: (e) => { town(e); delete e.trade_jobs; below(e); e.tally = Object.assign({}, TALLY, { order: BOARD.map((r) => r.item) }); } });
      s.answer = { hr_tally_view: () => ({ ok: true, hunting: false, tally: TALLY, board: BOARD }) };
      const names = () => page.evaluate(() => [...document.querySelectorAll('.hi-medal > :is(.hi-name, .hi-xp)')].map((e) => {
        const r = e.getBoundingClientRect(), wins = [...document.querySelectorAll('.hs-win:not(.is-leaving)')].map((w) => w.getBoundingClientRect()).filter((w) => w.width);
        return { on: getComputedStyle(e).visibility === 'visible', met: wins.some((w) => w.left < r.right && r.left < w.right && w.top < r.bottom && r.top < w.bottom) };
      }));
      let met = 0;
      if (!up) fails.push('IY-10 CONTROL: the town did not open ' + errors.slice(0, 2).join(' | '));
      else {
        for (const [key, id] of [['c', 'character'], ['b', 'inventory'], ['h', 'hunts']]) {
          await openWin(page, key, id); await page.waitForTimeout(500);
          const seen = await names();
          met += seen.filter((x) => x.met).length;
          if (seen.length !== 2 || seen.some((x) => x.on === x.met)) fails.push('IY-10 with ' + id + ' open the name and XP over the medallion are ' + JSON.stringify(seen));
          await page.keyboard.press(key); await page.waitForTimeout(500);
          if ((await names()).some((x) => !x.on)) fails.push('IY-10 with ' + id + ' closed the name does not come back');
        }
        if (!met) fails.push('IY-10 CONTROL: no window reached the hero\'s name');
        await go(page, '.hi-sup[data-kind="food"]'); await page.waitForTimeout(300);
        const heads = await page.evaluate(() => [...document.querySelectorAll('.hi-supwin.is-open .hi-rules .ik-sec')].map((h) => [h.nextElementSibling && h.nextElementSibling.tagName, h.querySelector('small') ? h.querySelector('small').textContent : '']));
        if (!heads.some((h) => h[0] === 'OL') || heads.some(([list, says]) => (list === 'OL') !== (says === 'Automation'))) fails.push('IY-10 the kinds of Supplies head their switches ' + JSON.stringify(heads));
        await page.keyboard.press('Escape'); await page.waitForTimeout(300);
        s.answer = { hr_tally_view: () => ({ ok: true, hunting: false, tally: TALLY, board: NINE }) };
        /* a picture let go over the World, from another window, leaves the game where it is; the chat line still takes text */
        const drops = await page.evaluate(() => ['#panel-world', '.hs-win.is-home input, .hk-line input, input'].map((q) => { const e = document.querySelector(q); return ['dragover', 'drop'].map((type) => { const ev = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() }); e.dispatchEvent(ev); return ev.defaultPrevented; }).join(); }));
        if (drops.join(' ') !== 'true,true false,false') fails.push('IY-10 a drop on the World and on a field is held back: ' + drops.join(' ') + ', want true,true false,false');
        await openWin(page, 'q', 'tally'); await page.waitForTimeout(600);
        /* TAMSIN'S BOARD, nine tasks and the Mill Cellar's among them never offered (it is the tutorial's own): at 1366x768 every row stands whole with its Take, under Reward; on a lower page it ends on a whole row and an arrow says there are more */
        const board = () => page.evaluate(() => {
          const w = document.querySelector('[data-hs-win="tally"]'), b = w && w.querySelector('.hs-win-body'), p = w && w.querySelector('.ht-pick'); if (!p) return null;
          const v = b.getBoundingClientRect(), foot = v.top + b.clientHeight, rows = [...w.querySelectorAll('.ht-list > .ht-row')].map((r) => { const q = r.getBoundingClientRect(), k = r.querySelector('.ht-take'), t = k.getBoundingClientRect(); return { cut: q.top < foot - 1 && q.bottom > foot + 1, in: q.bottom <= foot + 1, hit: k.contains(document.elementFromPoint(t.left + t.width / 2, t.top + t.height / 2)) }; });
          return { rows: rows.length, whole: rows.filter((r) => r.in).length, cut: rows.filter((r) => r.cut).length, covered: rows.filter((r) => r.in && !r.hit).length, over: p.getBoundingClientRect().bottom <= w.querySelector('.ht-board-head').getBoundingClientRect().top + 1,
            more: b.scrollHeight > b.clientHeight + 2, says: getComputedStyle(w.querySelector('.hw-tally'), '::after').position === 'sticky' };
        });
        for (const height of [768, 560]) {
          await page.setViewportSize({ width: 1366, height }); await page.waitForTimeout(1300);
          const f = await board(), at = ' at 1366x' + height;
          if (!f || f.rows !== 8 || (height === 560 && !f.more)) fails.push('IY-10 CONTROL: the Tally' + at + ' ' + JSON.stringify(f));
          else if (f.cut || f.covered || !f.over || f.more !== f.says || (height === 768 && f.whole !== 8)) fails.push('IY-10 the Tally\'s tasks' + at + ': ' + JSON.stringify(f));
          await shot(page, 'steady-tally-' + height);
        }
        await page.setViewportSize(VIEW);
      }
      if (errors.length) fails.push('IY-10 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('IY-12')) for (const where of ['town', 'hunt']) {
      const o = await open({ viewport: VIEW, before: iron, mutateEnv: where === 'town' ? town : undefined }), p = o.page;
      if (!o.up || !(await wait(p, () => !!document.querySelector('.hi-hearth')?.getClientRects().length, null, 9000))) { fails.push('IY-12 no medallion in ' + where); await o.ctx.close(); continue; }
      await p.waitForTimeout(PACE.settleMs);   // the row of slots low on supplies pulses four times, then rests
      const cdp = await o.ctx.newCDPSession(p);
      await cdp.send('Performance.enable');
      const restyles = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'RecalcStyleCount').value, from = await restyles();
      await p.waitForTimeout(PACE.watchMs);
      const each = Math.round((await restyles() - from) / PACE.watchMs * 1000);
      /* a window that closes cancels its fires at once and says so a moment later: a clock set between the two wakes the fire, and the page keeps the whole closed window (check E, 2026-12-31) */
      if (where === 'town') {
        const woken = await p.evaluate(async () => {
          const url = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /widgets\/iron-embers\.js/.test(n)), { paceFires } = await import(url);
          let turn = null, now = 0, set = 0;
          const fire = { animationName: 'x', effect: { getTiming: () => ({ duration: 600, iterations: Infinity }), getKeyframes: () => [0, 1].map((computedOffset) => ({ computedOffset, easing: 'steps(6)' })) }, pause() {}, addEventListener() {}, at: 0, get currentTime() { return this.at; }, set currentTime(v) { set++; } };
          paceFires({ hidden: false, defaultView: { performance: { now: () => now }, setInterval: (f) => { turn = f; return 1; }, clearInterval() {} }, addEventListener() {}, getAnimations: () => [fire] });
          now = 150; turn(); const lit = set;
          fire.at = null; now = 350; turn();
          return lit + ',' + (set - lit);
        });
        if (woken !== '1,0') fails.push('IY-12 a held fire is moved once, and a cancelled one never again: ' + woken);
      }
      if (each > PACE.most) fails.push('IY-12 in ' + where + ' a page nobody touches restyles ' + each + ' times a second, want ' + PACE.most + ' at most');
      /* ...and the fires are held, read off the animations themselves: a runner that draws under PACE.most frames a second restyles too seldom to tell (runs 51910674927, 51915197559) */
      const free = await p.evaluate(() => document.getAnimations().filter((a) => a.animationName && a.playState === 'running' && a.effect && a.effect.getTiming().iterations === Infinity && a.effect.getKeyframes().some((k) => /^steps/.test(k.easing))).map((a) => a.animationName));
      if (free.length) fails.push('IY-12 in ' + where + ' these fires run with the screen: ' + [...new Set(free)].join(', '));
      const seen = await p.evaluate(async (ms) => { const at = new Set(), h = document.querySelector('.hi-hearth'), end = performance.now() + ms;
        while (performance.now() < end) { at.add(getComputedStyle(h).backgroundPositionX); await new Promise((r) => setTimeout(r, 40)); }
        return at.size; }, 2000);
      if (seen < 10) fails.push('IY-12 in ' + where + ' the hearth shows ' + seen + ' of its twelve pictures in two seconds');
      await o.ctx.close();
    }
    if (runs('IY-14')) for (const scale of [1, 0.9, 0.8, 0.75, 0.67]) {
      const { ctx, page, up } = await open({ viewport: { width: Math.round(1920 / scale), height: Math.round(950 / scale) }, scale, before: iron, shippedFonts: true, mutateEnv: town });
      if (!up || !(await openBag(page))) fails.push('IY-14 CONTROL: the Inventory did not open at ' + scale);
      else {
        if (shots) await shot(page, 'steady-zoom-' + Math.round(scale * 100));
        const bad = await page.evaluate((b) => {
          const col = document.querySelector(b + '.iv-col'), box = col.getBoundingClientRect(), foot = document.querySelector(b + '.iv-foot').getBoundingClientRect(), out = [];
          const kids = [...col.querySelectorAll('.iv-sums > *, .iv-col > :not(.iv-sums)')].filter((e) => e.getClientRects().length).map((e) => ({ c: e.className, r: e.getBoundingClientRect(), over: e.scrollHeight - e.clientHeight }));
          kids.forEach((k, i) => { if (k.over > 1) out.push(k.c + ' is ' + k.over + ' px short'); if (k.r.bottom > box.bottom + 1) out.push(k.c + ' ends ' + Math.round(k.r.bottom - box.bottom) + ' px under the column');
            if (i && kids[i - 1].r.bottom > k.r.top + 1) out.push(k.c + ' lies on ' + kids[i - 1].c); });
          if (box.bottom > foot.top + 1) out.push('the column lies on the foot'); if (kids.length < 6) out.push('CONTROL: ' + kids.length + ' parts'); return out; }, B);
        if (bad.length) fails.push('IY-14 at ' + Math.round(scale * 100) + ' %: ' + bad.join('; '));
      }
      await ctx.close();
    }
    if (runs('IY-14')) for (const lang of ['en', 'pt-BR', 'pl-PL']) {
      /* a rich hero in a hunt (Hunt Loot stands there too) at 1440 × 900: the foot's line ran 17 px past the bag and its search read "Searc"; in Polish All Heroes left the screen (play session 2026-12-25) */
      const { ctx, page, up } = await open({ viewport: { width: 1440, height: 900 }, before: (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (l !== 'en') localStorage.setItem('hr.lang', l + '@1'); }, lang), shippedFonts: true, mutateEnv: (e) => { Object.assign(e.state, { gold: 1215107, gold_v: 9, bank_cap: 200 }); } });
      if (!up || !(await openBag(page))) fails.push('IY-14 CONTROL: the Inventory did not open for the foot in ' + lang);
      else {
        const r = await page.evaluate((b) => { const f = document.querySelector(b + '.iv-foot'), q = f.querySelector('.ik-search > input'), last = f.querySelector('.iv-heroes'), c = document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(q).font;
          return { slots: f.querySelector('.hw-captext').textContent, loot: !!f.querySelector('[data-tab="hunt"]')?.getClientRects().length, heroes: !!last.getClientRects().length, over: Math.round(last.getBoundingClientRect().right - f.getBoundingClientRect().right), short: Math.ceil(c.measureText(q.placeholder).width) - q.clientWidth }; }, B);
        if (!/200/.test(r.slots) || !r.loot || !r.heroes) fails.push('IY-14 CONTROL: in ' + lang + ' the foot shows ' + JSON.stringify(r));
        if (r.over > 1) fails.push('IY-14 the foot runs ' + r.over + ' px past the bag in ' + lang);
        if (r.short > 0) fails.push('IY-14 the search field cuts its own word by ' + r.short + ' px in ' + lang);
      }
      await ctx.close();
    }
    if (runs('IY-13')) for (const [kind, item] of [['food', 'cooked_trout'], ['ammo', 'iron_arrows']]) {
      const { ctx, page, errors, up } = await open({ viewport: VIEW, before: iron, shippedFonts: true, mutateEnv: (e) => {
        below(e);
        if (kind !== 'ammo') return;
        e.hunt_settings.role = 'ranger';
        e.inventory = Object.assign({}, e.inventory, { iron_arrows: 50 });
        e.hunt_settings.slots[e.hunt_settings.slots.findIndex((sl) => sl && sl.action && sl.action.type === 'ability')] = { action: { type: 'attack_with_item', id: item }, conditions: [], join: 'and', enabled: true };
      } }), at = ' (' + kind + ')', ROW = '.hi-supwin.is-open .hi-rule[data-rule][data-kind="' + kind + '"] ';
      if (up) await go(page, '.hi-sup[data-kind="' + kind + '"]');
      /* what a press on the middle of each part of the row lands on, and how the press looks */
      const see = () => page.evaluate((q) => {
        const row = document.querySelector(q.trim()); if (!row) return null;
        const lands = (sel) => { const e = row.querySelector(sel); if (!e) return 'none'; const b = e.getBoundingClientRect(), h = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2), p = h && h.closest('button'); return p ? p.getAttribute('data-x') : 'row'; };
        const css = getComputedStyle(row.querySelector('.hi-r-edit'));
        return { edit: ['.hi-r-ico', '.hi-r-name', '.hi-r-name > b', '.hi-gives', '.hi-gives > small'].map(lands).join(), own: ['.hi-r-up', '.hi-r-down', '.hi-r-less', '.hi-when > b', '.hi-r-more', '.hi-stock', '.hi-r-toggle', '.hi-r-remove'].map(lands).join(),
          back: css.backgroundColor, name: getComputedStyle(row.querySelector('.hi-r-edit b')).color, hand: css.cursor };
      }, ROW);
      const a = up && await see();
      if (!a) fails.push('IY-13 CONTROL: no rule in the window' + at);
      else {
        if (a.edit !== 'edit,edit,edit,edit,edit') fails.push('IY-13 the picture, the name and the effect lead to ' + a.edit + at);
        const own = kind === 'food' ? 'up,down,less,row,more,row,toggle,remove' : 'up,down,none,none,none,row,toggle,remove';
        if (a.own !== own) fails.push('IY-13 the row\'s other parts lead to ' + a.own + ', want ' + own + at);
        await page.hover(ROW + '.hi-r-ico'); await page.waitForTimeout(500);
        const b = await see();
        if (b.back === a.back || b.name === a.name || b.hand !== 'pointer') fails.push('IY-13 the pointer on the picture lights nothing: ' + JSON.stringify([a, b]) + at);
        await shot(page, 'steady-rule-lit-' + kind);
        await go(page, ROW + '.hi-r-ico');
        if (!(await wait(page, (id) => { const on = document.querySelector('[data-hs-win="configure-action"] .cfa-list .is-on'); return !!on && on.getAttribute('data-id') === id; }, item, 6000))) fails.push('IY-13 a press on the picture did not open Configure Action on ' + item + at);
        await shot(page, 'steady-rule-pressed-' + kind);
      }
      if (errors.length) fails.push('IY-13 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('IY-8')) for (const id of ['chat', 'character']) {   // Chat in town; a window in a hunt (in town it has the bar's place)
      const { ctx, page, up } = await open({ viewport: VIEW, before: iron, shippedFonts: true, mutateEnv: (e) => { if (id === 'chat') town(e); below(e); } });
      const see = () => page.evaluate((other) => {
        const w = document.querySelector('.hi-supwin.is-open'), o = document.querySelector('.hs-win[data-hs-win="' + other + '"]:not(.is-leaving)'), css = o && getComputedStyle(o);
        const out = { other: !o ? 'gone' : css.visibility === 'visible' && css.opacity === '1' ? 'seen' : 'put by' };
        if (!w) return out;
        const r = w.getBoundingClientRect(), q = o && o.getBoundingClientRect(), hit = (x, y) => w.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height * y));
        out.meets = !!q && q.left < r.right && r.left < q.right && q.top < r.bottom && r.top < q.bottom;
        out.top = hit(.03, .2) && hit(.12, .82) && hit(.5, .5) && hit(.9, .82);
        return out;
      }, id);
      if (!up || (id !== 'chat' && !(await openWin(page, 'c', id)))) { fails.push('IY-8 CONTROL: ' + id + ' did not open'); await ctx.close(); continue; }
      await page.waitForTimeout(400); await go(page, '.hi-sup[data-kind="food"]'); await page.waitForTimeout(400);
      const a = await see(); await shot(page, 'supplies-over-' + id);
      if (id === 'chat' && !a.meets) fails.push('IY-8 CONTROL: Chat does not reach Supplies: ' + JSON.stringify(a));
      if (!a.top || a.other !== (id === 'chat' ? 'seen' : 'put by')) fails.push('IY-8 with ' + id + ' open Supplies is ' + JSON.stringify(a));
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      const b = await see();
      if (b.other !== 'seen' || 'top' in b) fails.push('IY-8 Escape on Supplies leaves ' + id + ' ' + JSON.stringify(b));
      await ctx.close();
    }
  });
}

const IRON = 'src/shell/windows/inventory/iron.js', SHEET = 'src/styles/iron-inventory.css';
/* what holds the new Configure Action still: its own height, and a body that takes no size from what it holds */
const HELD = `:root[data-ui="iron"] .hs-win[data-hs-win="configure-action"] { height: 552px; }
/* a lesson over it takes about 90 px: with the height for it the window grows, or it fell back to the low window's narrow words (Tyler's screen 1911 x 936, 2026-12-30) */
:root[data-ui="iron"] .hs-win[data-hs-win="configure-action"]:has(> .hs-win-coach:not(:empty)) { height: 648px; }
:root[data-ui="iron"] .hs-shell .hs-win[data-hs-win="configure-action"] > .hs-win-body:not([hidden]) { display: flex; flex-direction: column; min-height: 0; margin-top: -12px; padding: 2px 12px 4px; overflow: hidden; }
:root[data-ui="iron"] .hs-shell .hs-win > .is-page[data-hs-win="configure-action"]:not([hidden]) { display: flex; flex-direction: column; min-height: 0; margin-top: -12px; padding-top: 2px; padding-bottom: 4px; overflow: hidden; }
:root[data-ui="iron"] .cfa-host { flex: 1; display: flex; flex-direction: column; min-height: 0; container: cfa / size; }`;
const LOOSE = HELD.replace('height: 552px;', 'height: auto;').replace('height: 648px;', 'height: auto;').replace('container: cfa / size;', 'container: cfa / inline-size;');
const MUTANTS = [
  ['IY-14 the foot spreads past the bag', 'src/styles/iron-inventory.css', 'align-items: center; gap: calc(3.5 * var(--m-ap)); white-space: nowrap;', 'align-items: center; gap: calc(20 * var(--m-ap)); white-space: nowrap;'],
  ['IY-14 All Heroes leaves the screen in Polish', 'src/styles/iron-inventory.css', ':not(:lang(en)) .iv-foot { flex-wrap: wrap;', ':not(:lang(en)) .iv-foot { flex-wrap: nowrap;'],
  ['IY-14 the facts are held to the bag\'s height', 'src/styles/iron-inventory.css', 'min-height: calc(var(--iv-rows) * var(--iv-step) - 2 * var(--m-ap)); display', 'height: calc(var(--iv-rows) * var(--iv-step) - 2 * var(--m-ap)); display'],
  ['IY-6 the menu keeps the old steel frame', 'src/styles/iron.css', ':root[data-ui="iron"] :is(.hw-menu, .hs-launch-menu) { padding', ':root[data-ui="iron"] .hs-launch-menu { padding'],
  ['IY-6 Deposit and Sell read twice', 'src/shell/windows/inventory/iron-menu.js', 'MENU.draw = ironMenuHtml;', ''],
  ['IY-6 the question widens the menu', 'src/styles/iron.css', '.hw-menu-say { contain: inline-size;', '.hw-menu-say { contain: none; padding-right: 200px !important;'],
  ['IY-6 a player\'s menu keeps today\'s sentence case', 'src/shell/context-menu.js', 'if (iron) for (const e of list)', 'if (false) for (const e of list)'],
  ['IY-6 a sale keeps today\'s words', 'src/shell/windows/inventory/actions.js', 'ironOn() ? t(', 'false ? t('],
  ['IY-6 your own hero\'s menu says Leave Party twice', 'src/shell/context-menu.js', 'iron ? actOnce(all) : all', 'all'],
  ['IY-1 the window is as tall as what it says', 'src/styles/iron-action.css', HELD, LOOSE],
  ['IY-2 a cache in the report has no Open', 'src/shell/windows/report-cache.js', "prop(open, 'hidden', !item || !(holder || (live && newest)));", "prop(open, 'hidden', true);"],
  ['IY-2 every find offers Open', 'src/shell/windows/report-cache.js', "prop(open, 'hidden', !item || !(holder || (live && newest)));", "prop(open, 'hidden', false);"],
  ['IY-2 the loot squares are wider than their row', 'src/styles/report.css', 'justify-content: space-between; row-gap: calc(2 * var(--m-ap)); max-height', 'gap: calc(2 * var(--m-ap)); max-height'],
  ['IY-2 the report moves as a cache is picked', 'src/styles/report.css', '.rp-loot.is-cached > .rp-act {', '.rp-loot.is-cached > .rp-none {'],
  ['IY-2 the presses cut the cache\'s name short', 'src/styles/report.css', '.rp-act:has(.rp-open:not([hidden])) { grid-template-columns: minmax(0, 1fr);', '.rp-act:has(.rp-open:not([hidden])) { grid-template-columns: 48px auto;'],
  ['IY-3 Hunt Loot stands in town', IRON, "'hidden', !out);", "'hidden', false);"],
  ['IY-3 More sorts by nothing', 'src/shell/windows/inventory/actions.js', "case 'sort-by':", "case 'sort-off':"],
  ['IY-3 More\'s buttons have their own widths', 'src/styles/iron-inventory.css', 'flex-direction: column; align-items: stretch; gap', 'flex-direction: column; align-items: center; gap'],
  ['IY-3 a page with no name and no way back', IRON, "prop(head, 'hidden', sc.tab === 'bag');", "prop(head, 'hidden', true);"],
  ['IY-3 the page outlives its hunt', IRON, "sc.pageOut !== out) sc.tab = 'bag';", 'sc.pageOut !== out) void out;'],
  ['IY-4 Chat open in town, Item Details hides the bag', 'src/shell/windows/inventory/item-place.js', "blocks.some((b) => b.soft)", 'false'],
  ['IY-4 the selection stands under the grid again', 'src/shell/windows/inventory/grid.js', "(msg ? '' : selBarHtml())", 'selBarHtml()'],
  ['IY-4 what the bag says lies over its grid', SHEET, ':root[data-ui="iron"] .iv-says { grid-row: 3; ', ':root[data-ui="iron"] .iv-says { grid-row: 2; align-self: end; z-index: 3; '],
  ['IY-4 a Ctrl+click opens Item Details over the bag', 'src/shell/windows/inventory/item-facts.js', '!sc.picking && ', ''],
  ['IY-12 the fire of a closed window is lit again', 'src/shell/widgets/iron-embers.js', "if (a.currentTime === null) { held.delete(a); continue; }", ''],
  ['IY-5 a change not saved is dropped by Escape', 'src/shell/bar-draft.js', '  return !s.ask;\n', '  return true;\n'],
  ['IY-5 the live UI asks', 'src/shell/start-open.js', "!uiIron(ctx.doc) || ", ''],
  ['IY-5 a second try is not answered', 'src/shell/windows/action-iron/page.js', "if (s.ask) { s.ask = false; answerShut(say, foot('save')); }", ''],
  ['IY-7 Choose opens the bag and nothing more', 'src/shell/windows/inventory/iron.js', "if (asked) Object.assign(sc,", 'if (asked && !sc) Object.assign(sc,'],
  ['IY-7 a slot\'s list outlives its window (H175)', 'src/shell/windows/inventory/state.js', '...(ironOn() ? { slot: null } : {})', '...(ironOn() ? {} : {})'],
  ['IY-7 the next list opens where the last was left (H164)', 'src/shell/windows/inventory/iron.js', 'if (sc.slot && sc.slot !== was) line.scrollTop = 0;', ''],
  ['IY-7 with only a choice left the button is off', 'src/shell/widgets/upgrade-line.js', '(!plan.picks.length && !pick)', '!plan.picks.length'],
  ['IY-9 Supplies stands under the medallion, off the middle', 'src/shell/widgets/iron-layers.js', 'documentElement.clientWidth - w) / 2;', 'documentElement.clientWidth - w) / 2 + 20;'],
  ['IY-9 Add Supply shows a part of its offers', 'src/styles/iron-hud.css', 'max-height: calc(var(--hi-room, 300px) + 24px);', 'max-height: 200px;'],
  ['IY-9 Add Supply stands under the rules, not in their place', 'src/styles/iron-hud.css', ', :root[data-ui="iron"] .hi-supwin:has(.hi-add.is-open) .hi-rules { display: none; }', ' { display: none; }'],
  ['IY-9 a change not saved is not said', 'src/shell/widgets/iron-supplies.js', 'const changed = isChanged(ctx.character);', 'const changed = false;'],
  ['IY-9 the X drops the change', 'src/shell/widgets/iron-draft.js', 'mayClose = (cs) => !isChanged(cs);', 'mayClose = () => true;'],
  ['IY-10 half a name stands out under a window', 'src/shell/shell.js', 'if (iron) nameUnder(', 'if (false) nameUnder('],
  ['IY-10 a row of switches with no name', 'src/shell/widgets/iron-supplies.js', "rules ? '<div class=\"ik-sec has-switch\">'", "false ? '<div class=\"ik-sec has-switch\">'"],
  ['IY-10 a picture dropped on the page takes the game\'s place', 'src/shell/shell.js', ' holdDrops(doc);', ''],
  ['IY-10 the board stands one abreast', 'src/styles/iron.css', '.hw-tally :is(.ht-list, .ht-mine) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));', '.hw-tally :is(.ht-list, .ht-mine) { display: grid; grid-template-columns: minmax(0, 1fr);'],
  ['IY-10 nothing says the board goes on', 'src/shell/windows/tally.js', 'if (uiIron(ctx.doc)) cueMore(body, root);', ''],
  ['IY-11 a Ctrl+click on a Rare opens it', 'src/shell/windows/inventory/item-acts.js', "action === 'piece-open' && pickRare(st, ev, el)", 'false'],
  ['IY-11 Lock on the bar leaves the Rares out', 'src/shell/windows/inventory/actions.js', 'const on = !allLocked(st, ids, pieces);', 'const on = !allLocked(st, ids, pieces); if (pieces.length) return;'],
  ['IY-11 Ctrl+A leaves the Rares out', 'src/shell/windows/inventory/actions.js', 'selectKey(sc, k, mods, orderOf(st))', 'selectKey(sc, k, mods, st.shown)'],
  ['IY-11 Deposit leaves the Rares in the bag', 'src/shell/windows/inventory/rare-picks.js', 'if (!r.ok || !pieces.length) return r;', 'return r;'],
  ['IY-11 a Deposit stopped half way says nothing of what went in', 'src/shell/windows/inventory/rare-picks.js', 'return count || put.length ? { ok: true, count, pieces: put, stopped: r } : r;', 'return r;'],
  ['IY-11 the sale does not name the Rares', 'src/shell/windows/inventory/state.js', 'else if (picked.list.length) lines', 'else if (false) lines'],
  ['IY-11 a Signature is sold as a Rare', 'src/shell/windows/inventory/rare-picks.js', "p.rarity === 'signature' || p.signature ? 'signature' : ", ''],
  ['IY-11 a sale stopped half way says nothing of what it sold', 'src/shell/windows/inventory/rare-picks.js', 'return sold ? { ok: true, paid, stopped: r } : r;', 'return r;'],
  ['IY-12 the small fires run with the screen', 'src/shell/widgets/iron-embers.js', '    a.pause();\n', ''],
  ['IY-12 a held fire stands still', 'src/shell/widgets/iron-embers.js', 'if (at === f.at) continue;', 'continue;'],
  ['IY-8 Supplies lies under Chat', 'src/styles/iron-hud.css', '> .hs-hud:has(.hi-supwin.is-open, .hi-menu.is-open', '> .hs-hud:has(.hi-menu.is-open'],
  ['IY-8 Supplies opens behind the window that is open', 'src/shell/widgets/iron-bar.js', '  back = standAlone(win);\n', ''],
  ['IY-8 the window put by never comes back', 'src/shell/widgets/iron-bar.js', 'went); back(); closePop(el);', 'went); closePop(el);'],
  ['IY-13 the picture is no part of the press', 'src/shell/widgets/iron-supplies.js', `press('edit', r.slot, named + ': ' + t('ironhud.configure'), '<span class="hi-r-ico">' + (r.id ? itemIconHtml(ctx.glyphs, r.id) : '') + '</span><span`, `'<span class="hi-r-ico">' + (r.id ? itemIconHtml(ctx.glyphs, r.id) : '') + '</span>' + press('edit', r.slot, named + ': ' + t('ironhud.configure'), '<span`],
  ['IY-13 nothing lights up under the pointer', 'src/styles/iron-hud.css', '.hi-supwin ol:not(.is-eq) > .hi-rule > .hi-r-edit:is(:hover, :focus-visible) { background: var(--k-rule-dark); }', '.hi-supwin ol:not(.is-eq) > .hi-rule > .hi-r-edit:focus-visible { background: var(--k-rule-dark); }'],
  ['IY-9 the X and Escape answer nothing', 'src/shell/widgets/iron-bar.js', `  win.querySelector('[data-hs-act="hi-sup-save"]').focus({ preventScroll: true });\n`, ''],
];

/* today's Configure Action keeps no copy, so its own answer lets it close too: with that answer planted as "ask" for a window with no copy (the new one always
   has one), only the switch lets today's window close */
const COMPANION = { 'IY-5 the live UI asks': ['src/shell/bar-draft.js', 's.ask = !!h && !!h.send &&', 's.ask = !h || !!h.send &&'] };
const g = { guard: 'tests/iron-steady.mjs', green: 'Configure Action keeps its size, the report opens a cache, the bag names its pages and leads back, no notice covers it, Configure Action asks about a change not saved, and Supplies shows every offer, in the middle, and keeps a change until it is saved or discarded; a choice of gear opens on its pieces; Supplies opens on top; the small fires move at their own pace', pure: null, checks, mutants: MUTANTS, companion: COMPANION, judges: {} };
process.exit(process.argv.includes('--mutate') ? await mutate(g) : await plain(g));
