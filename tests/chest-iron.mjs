#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/chest-iron.mjs — THE HEARTH CHEST UNDER THE NEW INTERFACE (?ui=iron; the owner's approved prototype, 2026-12-22):
// src/shell/windows/tower-iron/chest.js and chest-*.js, their sheet src/styles/iron-chest.css.
//
//   node tests/chest-iron.mjs                 every rule, in the real page on a stub server
//   node tests/chest-iron.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                           the tab at each size and state, for the visual gate
//
//   HC-1  at 1366×768, 1440×900, 1911×936 (the owner's window, where the fire and the chest stand too) and 1920×1080, one chest and several, a boost that adds nothing and Cinders short: Open, the number, the boosts, the count, the odds and
//         the cost in view with no scrolling (a short screen scrolls the keys away for several chests), over no action bar, no words cut; the number is the server's chance at the saved boost
//   HC-2  a boost press sends ONE hr_chest_stoke_default; Open sends ONE hr_chest_open for every chest, naming the boost on screen, and a second press none
//   HC-3  a boost the Cinders do not cover on every chest is never sent: Open is off with the Cinders missing, and Reduce and the lower boost each turn it on
//   HC-4  a boost that adds nothing says so and names the cheapest one that is sure; its press saves that one
//   HC-5  the opening plays chest by chest and Skip All ends it; every find, each chest's chance and the cost are listed; Back shows the keys; with reduced
//         motion there is no opening
//   HC-6  a refusal for Cinders (short_cinders) is said in plain words on the foot, no chest opened, the character read again
//   HC-7  why Open is off: a hunt, no key and who of the account's other heroes holds one, the week's limit with the time left as a length, never a clock
//   HC-8  the switch off: the live tab as it was, Use sending the saved default, and the new sheet never asked for
//   HC-9  a key's card shows under the mouse, and a press puts it away with the page drawn anew, until the mouse comes back
//   The chances and Cinder sums themselves: tests/chest-odds.mjs, against the server's SQL.
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-22 | Hearth Chest under the new interface - Open in view, one press one open, no boost the Cinders do not cover
// ci-run: node tests/chest-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/chest-iron.mjs --mutate
// mutant-anchors: src/shell/windows/tower-iron/chest-tips.js src/shell/windows/tower-iron/chest.js src/shell/windows/tower-iron/chest-model.js src/shell/windows/tower-iron/chest-view.js src/shell/windows/tower-iron/chest-loot.js src/shell/windows/tower.js src/styles/iron-chest.css
// ════════════════════════════════════════════════════════════════════════
import { wait, openWin, sent, clone, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { bootAnswer } from './_boot-answer.mjs';
import { withServerLevel } from './_server-level.mjs';
import { chestSection } from './_chest-section.mjs';
import { charXpForLevel } from '../src/core/xp.js';

/* the chest is a page of the Great Hearth's window; the old look keeps it in the Tower's */
const W = '[data-hs-win="havora"] ', C = W + '.ic-chest ', OLD = '[data-hs-win="tower"] ';
const SIZES = [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1911, height: 936 }, { width: 1920, height: 1080 }];
const town = (o) => (e) => {
  for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, level_xp: charXpForLevel(60) });
  e.equipment = { weapon: 'iron_sword', helmet: 'iron_helm', boots: 'iron_boots' };
  e.tower = chestSection(Object.assign({ now: e.now, held: { bronze: 3, silver: 1, waterlogged_bronze: 2 }, dry: { tower: 1 }, opened: { tower: 2 }, stokes: { bronze: 1 }, cinders: { bag: 900, storage: 340 } }, o));
};
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
/* an account of two heroes: `o` on the first one's section, and three Bronze Keys on `name`'s */
const two = (o, name) => {
  let env = null, version = 100;
  const of = (slot) => { const e = withServerLevel(clone(env)); if (slot) Object.assign(e, { name, tower: chestSection({ now: e.now, held: { bronze: 3 } }) }); return Object.assign(e, { version: ++version }); };
  return { mutateEnv: (e) => { town(o)(e); e.hero_slots = [0, 1]; e.account = Object.assign({}, e.account, { max_concurrent: 4 }); env = e; },
    answer: { hr_boot: (b) => bootAnswer(b, of), hr_load: (b) => of(b.p_slot), 'hr-accrue': (b) => Object.assign({ accrued: true }, of(b.slot)) } };
};
/* the Great Hearth's second pennant; in the old look the Tower opens from Havora's Hearth, its Chest tab by its own press */
async function openChest(page, ready = C + '.ic-num') {
  if (!(await openWin(page, 'x', 'havora'))) return false;
  const at = ready.startsWith(OLD) ? OLD : W;
  if (at === OLD) await page.click('[data-hs-win="havora"] [data-hs-act="tower"]');
  if (!(await wait(page, (w) => !!document.querySelector(w + '[data-hs-act="tab"][data-tab="chest"]'), at))) return false;
  await page.click(at + '[data-hs-act="tab"][data-tab="chest"]');
  return wait(page, (q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; }, ready);
}
const press = async (page, q, ms = 350) => { await page.click(C + q); await page.waitForTimeout(ms); };
const more = async (page, n) => { for (let i = 0; i < n; i++) await press(page, '[data-hs-act="ic-count"][aria-label="More Chests"]', 120); };
const foot = (page) => page.$eval(C + '.ic-sill', (e) => ({ says: e.firstElementChild.textContent, why: !!e.querySelector('.ic-why'), open: !!e.querySelector('[data-hs-act="ic-open"]:not(:disabled)'), presses: Array.from(e.querySelectorAll('button')).map((b) => b.textContent + (b.disabled ? ' (off)' : '')) }));

/* the page as a player sees it: what stands outside the window or the screen, what scrolls, what is cut */
const LOOK = (c) => {
  const root = document.querySelector(c), win = root.closest('.hs-win'), w = win.getBoundingClientRect(), bar = document.querySelector('.hb-bar'), out = [], shown = (e) => e.getClientRects().length > 0;
  const right = root.querySelector('.ic-right'), sill = root.querySelector('.ic-sill').getBoundingClientRect(), seen = (b) => b.top >= w.top && b.left >= w.left + 6 && b.right <= w.right - 6 && b.bottom <= w.bottom - 6;
  /* what a player chooses by never leaves the view; what else the right column holds may scroll there, on a short screen with several chests */
  for (const q of ['.ic-num', '.ic-boosts', '.ic-advice', '.ic-count', '.ic-several', '.ic-costs', '.ic-pieces', '.ic-sill']) for (const e of root.querySelectorAll(q)) {
    const b = e.getBoundingClientRect(), top = right.contains(e) ? right.getBoundingClientRect().top : w.top;
    if (!seen(b) || b.top < top - 1 || (q !== '.ic-sill' && b.bottom > sill.top + 1)) out.push('out of view: ' + q);
  }
  for (const e of root.querySelectorAll('button, .ik-sec, .ik-row, .ic-fact, .ic-piece, .ic-note, .ic-num, .ic-odd, .ic-week')) {
    if (!shown(e)) continue;
    const b = e.getBoundingClientRect(), name = (e.className + ' ' + e.textContent).slice(0, 60);
    if (!right.contains(e) && !seen(b)) out.push('outside the window: ' + name);
    if ((e.scrollWidth > e.clientWidth + 1 || b.right > w.right - 6) && getComputedStyle(e).display !== 'inline') out.push('cut or over: ' + name);
  }
  /* a piece cut by its own column's edge is inside the window all the same (the ten weapons stood in one row, and three were cut off) */
  const left = root.querySelector('.ic-left').getBoundingClientRect();
  for (const e of root.querySelectorAll('.ic-piece')) if (e.getBoundingClientRect().right > left.right + 1) out.push('cut by its column: ' + e.textContent);
  const scrolls = [win, ...win.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.className);
  const go = root.querySelector('[data-hs-act="ic-open"]').getBoundingClientRect();
  return { out, scrolls, big: root.querySelector('.ic-num > b').textContent, first: root.querySelector('.ic-facts:not(.is-rare) .ic-fact').textContent, over: !!bar && bar.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && w.bottom > bar.getBoundingClientRect().top + 1, go: document.elementFromPoint(go.left + go.width / 2, go.top + go.height / 2)?.getAttribute('data-hs-act') || null, tall: Math.round(w.height), screen: w.bottom <= innerHeight && w.top >= 0 };
};

const opened = (rows, haul, spent) => ({ ok: true, cinders_spent: spent, haul, opens: rows.map((r) => Object.assign({ stokes: 1, chance_ppm: 748000, weapon: null, family: null }, r)) });

async function inView({ fails, open, shot }) {
  const CASES = [['one', {}, 0, '74.8%'], ['three', {}, 2, '74.8%'], ['armor', { held: { waterlogged_bronze: 2 } }, 1, '16%'], ['nothing', { dry: { tower: 3 }, stokes: { bronze: 3 }, cinders: { bag: 2400 } }, 0, '100%'], ['short', { stokes: { bronze: 2 }, cinders: { bag: 840 } }, 2, '100%'], ['six', { held: { bronze: 6 }, opened: {}, stokes: {}, dry: { tower: 2 } }, 5, '72%']];
  for (const viewport of SIZES) for (const [name, o, n, big] of CASES) {
    const at = ' (' + name + ') at ' + viewport.width + 'x' + viewport.height, { ctx, page, errors, up } = await open({ viewport, before: iron, mutateEnv: town(o), shippedFonts: true });
    if (!up || !(await openChest(page))) { fails.push('HC-1 the Hearth Chest did not open' + at); await ctx.close(); continue; }
    await more(page, n);
    await page.mouse.move(2, 2);
    await page.waitForTimeout(500);
    const r = await page.evaluate(LOOK, C.trim());
    await shot(page, 'chest-' + name + '-' + viewport.width);
    const free = viewport.height < 800 && n ? r.scrolls.filter((x) => x !== 'ic-right') : r.scrolls;
    if (r.out.length || free.length || r.over || r.go !== 'ic-open' || !r.screen) fails.push('HC-1 the page' + at + ' reads ' + JSON.stringify(r).slice(0, 900));
    if (viewport.height > 900 && !(await page.isVisible(C + '.ic-left > .ic-scene'))) fails.push('HC-1 the fire and the chest are not drawn' + at);
    if (!/Cinders$/.test(r.first)) fails.push('HC-1 In Every Chest' + at + ' starts with ' + r.first + ', not the Cinders');
    if (r.big !== big) fails.push('HC-1 the chance' + at + ' reads ' + r.big + ', not ' + big);
    if (errors.length) fails.push('HC-1 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
}

async function presses({ fails, open, shot, runs }) {
  const at = async (o, fn, more_ = {}) => {
    const h = await open(Object.assign({ viewport: SIZES[0], before: iron, mutateEnv: town(o) }, more_));
    if (!h.up || !(await openChest(h.page))) fails.push('HC-2 CONTROL: the Hearth Chest did not open'); else await fn(h.page, h.s);
    if (h.errors.length) fails.push('HC-2 console errors: ' + h.errors.slice(0, 2).join(' | '));
    await h.ctx.close();
  };
  const saves = (s) => sent(s, 'hr_chest_stoke_default').map((c) => c.body), opens = (s) => sent(s, 'hr_chest_open').map((c) => c.body);
  const server = (s, o, answer) => { s.answer = { hr_chest_stoke_default: (b) => { o.stokes = Object.assign({}, o.stokes, { [b.p_key]: b.p_stokes }); town(o)(s.env); return { ok: true }; }, hr_chest_open: answer }; };
  if (runs('HC-2')) {
    const o = { stokes: { bronze: 1 } };
    await at(o, async (page, s) => {
      server(s, o, () => opened([{}, { weapon: 'palisade_sword', family: 'sword', chance_ppm: 1000000 }], { tower_cinders: 100, temper_salts: 30, cooked_shrimp: 40, palisade_sword: 1 }, 300));
      await press(page, '[data-hs-act="ic-boost"][data-n="2"]', 700);
      const b = saves(s), pressed = await page.$eval(C + '.ic-boost[aria-pressed="true"]', (e) => e.getAttribute('data-n'));
      if (b.length !== 1 || b[0].p_key !== 'bronze' || b[0].p_stokes !== 2 || pressed !== '2') fails.push('HC-2 a boost press sent ' + JSON.stringify(b) + ' and shows ' + pressed);
      await more(page, 1);
      await page.$eval(C + '[data-hs-act="ic-open"]', (e) => { e.click(); e.click(); });
      await page.waitForTimeout(600);
      const p = opens(s);
      if (p.length !== 1 || p[0].p_count !== 2 || p[0].p_stokes !== 2 || p[0].p_key !== 'bronze' || p[0].p_chest !== 'great_hearth') fails.push('HC-2 Open 2 Chests sent ' + JSON.stringify(p));
    });
  }
  if (runs('HC-9')) await at({}, async (page) => {
    const tip = () => page.evaluate(() => { const e = document.querySelector('.hw-tip.is-on'); return e ? e.textContent.slice(0, 40) : ''; }), silver = C + '[data-ic-tip="key:silver"]';
    await page.hover(silver); await page.waitForTimeout(150);
    const over = await tip();
    await page.click(silver); await page.waitForTimeout(500);
    const box = await page.$eval(silver, (e) => { const r = e.getBoundingClientRect(); return [r.left + 9, r.top + 9]; });
    await page.mouse.move(box[0], box[1]); await page.waitForTimeout(150);
    const after = await tip();
    await page.mouse.move(2, 2); await page.waitForTimeout(150);
    await page.hover(silver); await page.waitForTimeout(150);
    const back = await tip();
    if (!/^Silver Key/.test(over) || after || !/^Silver Key/.test(back)) fails.push('HC-9 a key\'s card under the mouse, after its press and on coming back: ' + JSON.stringify([over, after, back]));
  });
  if (runs('HC-3')) {
    const o = { stokes: { bronze: 2 }, cinders: { bag: 840 } };
    await at(o, async (page, s) => {
      server(s, o, () => opened([{}], { tower_cinders: 50 }, 0));
      await more(page, 2);
      const f = await foot(page);
      if (f.open || !f.why || f.says !== 'Need 110 more Cinders for this boost.' || f.presses.join() !== 'Reduce to 2,Use ×1.7,Open 3 Chests (off)') fails.push('HC-3 with 840 of 950 Cinders the foot reads ' + JSON.stringify(f));
      await page.$eval(C + '[data-hs-act="ic-open"]', (e) => { e.disabled = false; e.click(); });
      await page.waitForTimeout(300);
      if (opens(s).length) fails.push('HC-3 a boost the Cinders do not cover was sent: ' + JSON.stringify(opens(s)));
      await press(page, '.ic-sill [data-hs-act="ic-count"]');
      const two = await foot(page);
      if (!two.open || !/^Uses 2 Bronze Keys and 700 Cinders$/.test(two.says)) fails.push('HC-3 after Reduce to 2 the foot reads ' + JSON.stringify(two));
      await more(page, 1);
      await press(page, '.ic-sill [data-hs-act="ic-boost"]', 700);
      const low = await foot(page), b = saves(s);
      if (!low.open || b.length !== 1 || b[0].p_stokes !== 1) fails.push('HC-3 after Use ×1.7 the foot reads ' + JSON.stringify(low) + ' and it sent ' + JSON.stringify(b));
    });
  }
  if (runs('HC-4')) {
    const o = { dry: { tower: 3 }, stokes: { bronze: 3 }, cinders: { bag: 2400 } };
    await at(o, async (page, s) => {
      server(s, o, () => ({ ok: true }));
      const a = await page.$eval(C + '.ic-advice', (e) => ({ bad: e.classList.contains('is-bad'), says: e.textContent }));
      if (!a.bad || a.says !== 'This boost adds nothing. The chance is already 100% without it.Remove Boost') fails.push('HC-4 a boost that adds nothing reads ' + JSON.stringify(a));
      await press(page, '.ic-advice [data-hs-act="ic-boost"]', 700);
      const b = saves(s), now = await page.$eval(C + '.ic-advice', (e) => e.textContent);
      if (b.length !== 1 || b[0].p_stokes !== 0 || now !== 'No boost needed.') fails.push('HC-4 its press sent ' + JSON.stringify(b) + ' and now reads ' + now);
    });
    await at({}, async (page) => {
      const says = await page.$eval(C + '.ic-advice', (e) => e.textContent);
      if (says !== 'Cheapest guaranteed find: ×2.5 for 350 Cinders.Use ×2.5') fails.push('HC-4 the cheapest sure boost reads ' + says);
    });
  }
  if (runs('HC-5')) {
    const o = { dry: {} }, rows = [{ chance_ppm: 272000 }, { chance_ppm: 748000, outfit: 'sweeps_coat', bundle: 'sweeps_coat_bundle' }, { chance_ppm: 1000000, weapon: 'fowling_bow', family: 'bow' }];
    const haul = { tower_cinders: 150, temper_salts: 45, cooked_shrimp: 60, fowling_bow: 1, sweeps_coat_bundle: 1 };
    const answer = (s) => () => { town(Object.assign({}, o, { held: { silver: 1 }, opened: { tower: 5 }, cinders: { bag: 940 } }))(s.env); return Object.assign(opened(rows, haul, 450), { stored: { fowling_bow: 1 } }); };
    const loot = (page) => page.$eval(C + '.ic-loot', (e) => ({ got: Array.from(e.querySelectorAll('.ic-got b')).map((x) => x.textContent).join(), log: Array.from(e.querySelectorAll('.ic-log .ik-row')).map((x) => x.textContent).join(), by: e.querySelector('.ic-after .ik-sec').textContent, always: Array.from(e.querySelectorAll('.ic-fact b')).map((x) => x.textContent).join(), cost: e.querySelector('.ic-after > :last-child').textContent }));
    const WANT = { got: 'Key Warden,Fowling Bow', log: 'Chest 1, 27.2% ChanceNot Found,Chest 2, 74.8% ChanceNot Found,Chest 3, 100% ChanceFowling Bow', by: 'Chance to Find a Weapon', always: '×150,×45,×60', cost: 'CostKeys3 BronzeCinders Spent−450Net Cinders−300Cinder Boost×1.7' };
    await at(o, async (page, s) => {
      server(s, o, answer(s));
      await more(page, 2);
      await press(page, '[data-hs-act="ic-open"]', 400);
      await wait(page, (c) => !!document.querySelector(c + '.ic-say > b'), C, 12000);
      const one = await page.$eval(C, (e) => ({ says: e.querySelector('.ic-say').textContent, seat: e.querySelector('.ic-seat').textContent }));
      await shot(page, 'chest-opening-none-1366');
      if (one.says !== 'No Weapon FoundHearth\'s Warmth Rises to ×2.75Next Chest: 74.8%' || one.seat !== 'Chest 1 of 3') fails.push('HC-5 the first chest reads ' + JSON.stringify(one));
      await press(page, '[data-hs-act="ic-next"]', 200);
      await wait(page, (c) => /Key Warden/.test(document.querySelector(c + '.ic-say').textContent), C, 12000);
      await page.waitForTimeout(600);
      await shot(page, 'chest-opening-find-1366');
      const drawn = await page.$eval(C + '.ic-stage canvas', (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, seen = new Set(); for (let i = 0; i < d.length; i += 4) seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return seen.size; });
      if (drawn < 60) fails.push('HC-5 the opening drew ' + drawn + ' colors');
      await press(page, '[data-hs-act="ic-skip"]', 400);
      const r = await loot(page);
      await shot(page, 'chest-loot-1366');
      if (JSON.stringify(r) !== JSON.stringify(WANT)) fails.push('HC-5 the loot reads ' + JSON.stringify(r));
      /* what a full bag sent to Storage (2343-chests-to-storage.sql), once, by name */
      const kept = await page.$$eval(C + '.ic-loot .ic-note', (es) => es.map((e) => e.textContent).filter((w) => /Storage/.test(w)));
      if (kept.join('|') !== 'Sent to Storage: Fowling Bow') fails.push('HC-5 the chest says of Storage ' + JSON.stringify(kept));
      const f = await foot(page);
      if (f.says !== 'No Bronze Keys owned.' && f.says !== 'Weekly Opens Left: 1 / 6') fails.push('HC-5 the loot\'s foot reads ' + JSON.stringify(f));
      await press(page, '[data-hs-act="ic-back"]');
      if (!(await page.$(C + '.ic-num'))) fails.push('HC-5 Back to Keys does not show the keys');
    });
    await at(o, async (page, s) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      server(s, o, answer(s));
      await more(page, 2);
      await press(page, '[data-hs-act="ic-open"]', 900);
      if (await page.$(C + '.ic-stage canvas') || (await loot(page)).got !== WANT.got) fails.push('HC-5 with reduced motion the opening played, or its loot is not there');
    });
  }
  if (runs('HC-6')) {
    const o = {};
    await at(o, async (page, s) => {
      server(s, o, () => ({ ok: false, error: 'short_cinders', need: 150, have: 20 }));
      const n = sent(s, 'hr_load').length;
      await press(page, '[data-hs-act="ic-open"]', 900);
      const f = await foot(page);
      if (!f.why || f.says !== 'Not enough Cinders' || !(await page.$(C + '.ic-num'))) fails.push('HC-6 a refusal for Cinders reads ' + JSON.stringify(f));
      if (sent(s, 'hr_load').length <= n) fails.push('HC-6 the character was not read again after the refusal');
    });
  }
  if (runs('HC-7')) {
    for (const [o, want] of [[{ held: { silver: 1 } }, /^No Bronze Keys owned\.$/], [{ opened: { tower: 6 } }, /^Weekly limit reached\. Resets in 3d 6h\.$/]]) await at(o, async (page) => {
      if (o.held) await press(page, '[data-key="bronze"]');
      const f = await foot(page);
      if (f.open || !want.test(f.says)) fails.push('HC-7 Open off reads ' + JSON.stringify(f));
    });
    /* ...and who of the account's other heroes holds it (town review T120), names of twenty letters whole */
    const holder = 'Wolframbartholomewed';
    await at({ held: { silver: 1 } }, async (page) => {
      await press(page, '[data-key="bronze"]');
      await wait(page, (q) => /Held/.test(document.querySelector(q).textContent), C + '.ic-sill', 4000);
      const f = await foot(page), cut = await page.$eval(C + '.ic-sill', (e) => { const w = e.firstElementChild, b = w.getBoundingClientRect(), p = e.querySelector('[data-hs-act="ic-open"]').getBoundingClientRect(); return w.scrollWidth > w.clientWidth + 1 || b.right > p.left; });
      await shot(page, 'chest-held-by');
      if (f.open || f.says !== 'No Bronze Keys owned. Held by ' + holder + '.' || cut) fails.push('HC-7 a key another hero holds reads ' + JSON.stringify({ ...f, cut }));
    }, two({ held: { silver: 1 } }, holder));
  }
}

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async (h) => {
    if (h.runs('HC-1')) await inView(h);
    if (h.runs('HC-2', 'HC-3', 'HC-4', 'HC-5', 'HC-6', 'HC-7', 'HC-9')) await presses(h);
    if (h.runs('HC-8')) {
      const { ctx, page, s, up } = await h.open({ viewport: SIZES[0], mutateEnv: town({}) });
      if (!up || !(await openChest(page, OLD + '.tc-use'))) h.fails.push('HC-8 the live tab did not open');
      else {
        await page.click(OLD + '.tc-use');
        await page.waitForTimeout(500);
        const b = sent(s, 'hr_chest_open').map((c) => c.body), asked = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /iron-chest/.test(u)).length);
        if (b.length !== 1 || b[0].p_stokes !== null || asked || await page.$(OLD + '.ic-chest')) h.fails.push('HC-8 with the switch off the tab is not the live one: ' + JSON.stringify({ b, asked }));
      }
      await ctx.close();
    }
  });
}

const D = 'src/shell/windows/tower-iron/';
const MUTANTS = [
  ['HC-9 a key\'s card stays over the page it changed', D + 'chest-tips.js', "picked = el.getAttribute('data-ic-tip'); hideTip(doc);", ''],
  ['HC-5 the rows do not say which chance came up empty', D + 'chest-loot.js', "IK.sec(t('hearthchest.sec_' + m.kind)) + '<div class=\"ic-log\">'", "IK.sec(t('hearthchest.sec_cost')) + '<div class=\"ic-log\">'"],
  ['HC-1 ten weapons stand in one row, and the last are cut off', 'src/styles/iron-chest.css', '.ic-pieces:is([data-n="10"], [data-n="11"]) { display: grid;', '.ic-pieces:is([data-n="10"], [data-n="11"]) { display: flex;'],
  ['HC-1 a short screen keeps the scene and pushes the cost out of view', 'src/styles/iron-chest.css', '.ic-left > .ic-scene, ', ''],
  ['HC-1 the contents come in the order the server\'s row happens to have', D + 'chest-model.js', 'Number(b === CINDERS) - Number(a === CINDERS)', '0'],
  ['HC-2 Open sends the saved default, not the boost on screen', D + 'chest.js', 'CHEST_ID, m.k.key, n, m.boost.n)', 'CHEST_ID, m.k.key, n)'],
  ['HC-2 Open opens one chest whatever the count', D + 'chest.js', "if (action === 'ic-open') { open(ctx, sc, m.n, repaint)", "if (action === 'ic-open') { open(ctx, sc, 1, repaint)"],
  ['HC-3 a boost the Cinders do not cover can be sent', D + 'chest-model.js', 'if (short > 0) return', 'if (false) return'],
  ['HC-4 a boost that adds nothing is not said', D + 'chest-view.js', 'b.cost > m.sure.cost', 'false'],
  ['HC-5 a Super Rare is left out of the loot', D + 'chest-loot.js', 'if (o.bundle) out.push(', 'if (false) out.push('],
  ['HC-5 a chest of several names the chance of one with no Cinders, not the next one\'s own', D + 'chest-loot.js', 'const next = then ? then.ppm : k', 'const next = k'],
  ['HC-5 the opening plays with reduced motion on', D + 'chest.js', 'sc.icPlay = still(ctx) ? null :', 'sc.icPlay = false ? null :'],
  ['HC-6 a refusal says nothing', D + 'chest-view.js', "sc.pending ? '' : sc.msg || (w && w.words)", "sc.pending ? '' : (w && w.words)"],
  ['HC-7 the hero who holds the key is not named', D + 'chest-model.js', ', ...holders(m)]', ']'],
  ['HC-7 the week\'s limit does not hold Open off', D + 'chest-model.js', 'if (m.left === 0) return', 'if (false) return'],
];

async function main() {
  const g = { guard: 'tests/chest-iron.mjs', green: 'Open and the whole page in view at both sizes; one press one save or one open, at the boost on screen; no boost the Cinders do not cover is sent; the opening, the loot and why Open is off; the switch off is the live tab',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
