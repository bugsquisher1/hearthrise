#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/storage-iron.mjs — STORAGE UNDER THE NEW INTERFACE (?ui=iron; the owner's approved Storage prototype, 2026-12-22):
// src/shell/windows/storage-iron.js and storage-iron/*, the Inventory's row beside it (inventory/store-row.js), its sheet src/styles/iron-storage.css.
//
//   node tests/storage-iron.mjs                 every rule: the pure reads, then the real page on a stub server
//   node tests/storage-iron.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                             the window at each size, for the visual gate
//
//   ST-0  (pure) what a chest holds, its count and room are the server's `depot`; a server that keeps no chests apart reads as one shared space; Deposit
//         Matching Items names no gear and nothing locked
//   ST-1  at 1366×768 and 1920×1080: every chest in the row with its count, three whole rows of sockets and Expand Storage in view, the Inventory open beside
//         it and neither over the other; closing Storage gives the Inventory its Equipment back,
//         with Deposit Materials and Upgrade Bag still in its row
//   ST-2  an item moved to another chest sends ONE put naming that chest; a full chest sends nothing and says so; a stored item withdraws once a press
//   ST-3  the next chest and the bag's next size ask first with their price; Cancel sends nothing, the yes sends one purchase at that price
//   ST-4  a chest's name: a short one can't be sent, a good one is sent once, Restore Name sends none (null)
//   ST-5  the deposit buttons send one deposit into the open chest; with Storage shut Deposit Materials alone stands there and sends one, naming no chest
//   ST-7  a press on the bag beside it deposits by the hint: one, the stack with Shift, a count with Ctrl, each into the open chest; the item's menu holds
//         Deposit, the count and Item Details, which opens on nothing else and is gone when Storage opens again; with Storage shut a press opens it
//   ST-8  on a page as low as a laptop's browser gives it, and on a narrow one: every press of Storage, and of the Inventory where there is room for both,
//         stands inside its frame with nothing over it; with room for one, T opens Storage and not the Inventory in its place (town review T138, T139)
//   ST-9  on a hunt, Storage shut (Tyler 2026-12-25): Upgrade Bag stands alone in the Inventory's row, inside its frame, asks at its price and sends one
//         purchase; no deposit stands there; at the bag's largest the row is gone
//   ST-10 a food or drink for every hero (Tyler, 2026-12-30): with plenty in Storage of a better one no hero uses, one line says so; its press sends one bar a
//         hero with it on, before the weaker one and by the same rule, and moves no item; closed, it stays closed; one every hero uses, a weaker one, a few
//         left over, or a kind the hero has no rule for says nothing
//   ST-11 (pure) Use for All Heroes in Supplies (a player, 2027-01-01: it only added what was missing): every other hero ends with this one's food and drink, percents,
//         order and switches, in one bar each, its abilities where they were; one that has them already is sent nothing; Undo gives back what a hero had
//   ST-12 (pure) Undo gives back each hero's own setup after a save was refused, the press repeated, or this hero edited and copied again; a hero on a hunt that took
//         none of the new food keeps what it packed behind it; one that can reach none of it is named (the outside check, 2027-01-01: a healer stopped drinking)
//   ST-6  the switch off: the live window as it was, and the new sheet and drawings never asked for
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-22 | Storage under the new interface - chests hold their own items, one move a press, purchases ask first
// ci-run: node tests/storage-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/storage-iron.mjs --mutate
// mutant-anchors: src/shell/party-supply.js src/shell/window-fit.js src/shell/window-manager.js
// mutant-anchors: src/shell/shell.js src/shell/windows/storage-iron.js src/shell/windows/storage-iron/carry.js src/shell/windows/storage.js src/shell/iron-sizes.js src/shell/windows/inventory/store-row.js src/shell/windows/inventory/store-side.js src/shell/windows/inventory/item-acts.js src/shell/windows/inventory/item-facts.js src/styles/iron-storage.css
// ════════════════════════════════════════════════════════════════════════
import { wait, openWin, sent, pageRun, plain, mutate, tickerMutant } from './_alpha-windows.mjs';
import { charXpForLevel } from '../src/core/xp.js';
import { chestStoreOf } from '../src/session/storage-chests.js';
import { matchingIds } from '../src/shell/storage-model.js';
import { pathToFileURL } from 'node:url';
import { barWith, unusedOf } from '../src/shell/party-supply.js';
import * as SUPPLY from '../src/shell/party-supply.js';
import { shownIn } from '../src/shell/windows/storage-iron/model.js';

const W = '[data-hs-win="storage"] ', B = '[data-hs-win="inventory"] ';
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const chest = (id, name, stacks, tier, gold, built) => ({ chest: id, name, stacks, tier, gold, items: { normal_log: 40 }, built });
const LADDER = [chest('millrace_crate', 'Millrace Crate', 2, 0, 13000, true), chest('thicketwood_chest', 'Thicketwood Chest', 30, 0, 39000, true), chest('ironbanded_strongbox', 'Ironbanded Strongbox', 50, 0, 4000, false)];
const DEPOT = { used: 5, cap: 132, reserved: 0, chests: LADDER, next: { chest: 'ironbanded_strongbox', can_build: true }, in: { millrace_crate: ['iron_bar', 'copper_ore'], thicketwood_chest: ['iron_sword'] }, names: { thicketwood_chest: 'Spare Gear' } };
const BANK = { normal_log: 420, bones: 510, iron_bar: 188, copper_ore: 55, iron_sword: 2 };
const account = (e) => {
  for (const k of HUNT) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, level_xp: charXpForLevel(31), bank_cap: 132 });
  e.gold = 5200;
  e.inventory = { iron_sword: 1, iron_bar: 40, oak_log: 7, bones: 3 };
  e.bank = Object.assign({}, BANK);
  e.depot = JSON.parse(JSON.stringify(DEPOT));
  e.account = Object.assign({}, e.account, { bank: e.bank, depot: e.depot });
  e.bag_expand = { cap: 100, rung: 0, max: 8, next: { offer: 'bag.stacks.1', adds: 20, gold: 3000 } };
};
/* the same account with its hunt still running */
const onHunt = (e) => {
  const was = {}, { active_kind, active_id } = e.state;
  for (const k of HUNT) if (e[k] !== undefined) was[k] = e[k];
  account(e);
  Object.assign(e, was);
  Object.assign(e.state, { active_kind, active_id });
};
/* the same with drinks in Storage, and a bar that drinks the weaker one below 45% Mana */
const drinks = (e) => {
  account(e);
  Object.assign(e.bank, { turnip_juice: 894, tomato_juice: 788 });
  e.hunt_settings = Object.assign({}, e.hunt_settings, { slots: [DRINK('turnip_juice', 45, 894)] });
};
const DRINK = (id, below, count) => ({ action: { type: 'consume', id }, conditions: [{ metric: 'self_mana_pct', op: 'lt', value: below }], join: 'and', enabled: true, usable: true, count });
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const openStore = async (page) => await openWin(page, 't', 'storage') && wait(page, ([w, b]) => { const e = document.querySelector(w + '.stg-chest'), i = document.querySelector(b + '.iv-store:not([hidden])'); return !!e && getComputedStyle(e).position === 'relative' && !!i && getComputedStyle(i).display === 'flex'; }, [W, B], 8000);
const go = async (page, q, o) => { await page.click(q, Object.assign({ timeout: 4000 }, o)); await page.waitForTimeout(250); };
const settled = (page) => wait(page, (w) => !document.querySelector(w + '.stg.is-pending'), W, 4000);
const unlocks = (s) => s.calls.filter((c) => c.body && c.body.verb === 'unlock_buy').map((c) => JSON.stringify(c.body));

function pure() {
  const bad = [], cs = { read: (k) => (k === 'depot' ? DEPOT : undefined) }, st = chestStoreOf(cs);
  if (!st || !st.apart || st.chests.map((c) => c.id + ':' + c.cap + ':' + c.built).join() !== 'starter_chest:100:true,millrace_crate:2:true,thicketwood_chest:30:true,ironbanded_strongbox:50:false') bad.push('ST-0 the chests read ' + JSON.stringify(st && st.chests));
  else {
    if (st.chestOf('iron_bar') !== 'millrace_crate' || st.chestOf('bones') !== 'starter_chest') bad.push('ST-0 an item stands in the wrong chest');
    if (st.chests[2].name !== 'Spare Gear' || st.chests[1].name !== null) bad.push('ST-0 the names read ' + JSON.stringify(st.chests.map((c) => c.name)));
    const { in: _in, names, ...old } = DEPOT, one = chestStoreOf({ read: (k) => (k === 'depot' ? old : undefined) });
    if (!one || one.apart || one.chestOf('iron_bar') !== 'starter_chest' || one.cap !== 132) bad.push('ST-0 one shared space reads as ' + JSON.stringify(one));
  }
  const rows = (o) => Object.entries(o).map(([id, qty]) => ({ id, qty })), m = matchingIds(rows({ iron_sword: 1, iron_bar: 40, oak_log: 7, bones: 3 }), rows(BANK), new Set(['bones']));
  if (m.join() !== 'iron_bar') bad.push('ST-0 Deposit Matching Items names ' + JSON.stringify(m));
  /* ST-10: who is told what, and the bar a press makes */
  const hero = (slots, bank = {}) => ({ read: (k) => (k === 'hunt_settings' ? { preset: 0, role: 'tank', discipline: 'melee', store: [], slots } : k === 'inventory' ? {} : k === 'bank' ? bank : null) });
  const says = (slots, bank, hidden) => { const u = unusedOf([hero(slots, bank), hero(slots, bank)], rows(bank), hidden); return u ? u.id + ' ' + u.users + '/' + u.of : ''; }, both = { turnip_juice: 894, tomato_juice: 788 };
  const told = [says([DRINK('turnip_juice', 45, 1)], both), says([DRINK('tomato_juice', 45, 1)], both), says([DRINK('turnip_juice', 45, 1)], { turnip_juice: 894, tomato_juice: 60 }), says([DRINK('cooked_shrimp', 45, 1)], both), says([DRINK('turnip_juice', 45, 1)], both, ['tomato_juice']),
    says([DRINK('turnip_juice', 45, 1), { ...DRINK('tomato_juice', 45, 1), enabled: false }], both)].join('|');
  if (told !== 'tomato_juice 0/2|||||tomato_juice 0/2') bad.push('ST-10 the unused line says ' + told);
  const bar = (slots) => (barWith(hero(slots, both), 'tomato_juice') || []).filter(Boolean).map((w) => w.action.id + ' ' + w.conditions[0].value + (w.enabled === false ? ' off' : '')).join();
  if (bar([DRINK('turnip_juice', 35, 1)]) !== 'tomato_juice 35,turnip_juice 35' || bar([DRINK('turnip_juice', 35, 1), { ...DRINK('tomato_juice', 50, 1), enabled: false }]) !== 'turnip_juice 35,tomato_juice 50') bad.push('ST-10 the bar reads ' + bar([DRINK('turnip_juice', 35, 1)]));
  if (barWith(hero(Array.from({ length: 20 }, () => DRINK('turnip_juice', 45, 1)), both), 'tomato_juice') !== null) bad.push('ST-10 a full bar takes one more');
  /* town review T21: no stored stack has a price of the Shop's, so Value and Rarity read as Name */
  const sorted = (sort) => shownIn(st, rows({ bones: 9, copper_ore: 3, iron_bar: 2, iron_helm: 1 }), [], { mode: 'all' }, { cat: 'all', sort, query: '' }).stacks.map((r) => r.id).join();
  if (sorted('name') !== 'bones,copper_ore,iron_bar,iron_helm' || !/^iron_helm,/.test(sorted('value')) || !/,bones$/.test(sorted('value')) || !/^iron_helm,/.test(sorted('rarity'))) bad.push('ST-0 sorted by Name, Value, Rarity: ' + JSON.stringify(['name', 'value', 'rarity'].map(sorted)));
  return bad;
}

/* ST-10: one press reaches each hero that lacks it, once, and names who has no room */
async function everyHero({ useForAll, shareSupplies, canUndo, undoShare } = SUPPLY) {
  const sent = [], on = (name, ids, ok = true) => ({ name, read: (k) => (k === 'hunt_settings' ? { preset: 0, role: 'tank', discipline: 'melee', store: [], slots: ids.map((id) => DRINK(id, 45, 1)) } : null), setHuntOptions: async (p, o) => { sent.push(name + ':' + o.slots.filter(Boolean).length); return ok ? { ok: true } : { ok: false, error: 'rate_limited' }; } });
  const r = await useForAll([on('a', ['turnip_juice']), on('b', ['tomato_juice']), on('c', Array(20).fill('turnip_juice')), on('d', ['turnip_juice']), on('e', ['turnip_juice'], false)], 'tomato_juice');
  const got = sent.join() + ' ' + r.set.map((h) => h.name) + ' ' + r.full.map((h) => h.name) + ' ' + r.error;
  const bad = got === 'a:2,d:2,e:2 a,d c rate_limited' ? [] : ['ST-10 one press for every hero did ' + got];
  /* ST-11: one hero's Supplies for the others, whole: what, when, in which order and switched on or off; abilities stay where they are; Undo gives the old ones back */
  const at = (id, v, on = true) => ({ ...DRINK(id, v, 1), enabled: on }), cast = { action: { type: 'ability', id: 'taunt' }, conditions: [], join: 'and', enabled: true };
  const one = (name, slots, ok = true) => { const h = { name, slots, asks: 0, read: (k) => (k === 'hunt_settings' ? { preset: 0, role: 'tank', discipline: 'melee', store: [], slots: h.slots } : null), setHuntOptions: async (p, o) => { h.asks++; if (!ok) return { ok: false, error: 'rate_limited' }; h.slots = o.slots; return { ok: true }; } }; return h; };
  const reads = (h) => h.slots.map((w) => (!w ? '-' : w.action.type === 'ability' ? 'A' : w.action.id.split('_')[0] + (w.conditions[0].value) + (w.enabled === false ? 'off' : ''))).join(' ').replace(/( -)+$/, '') + ' x' + h.asks;
  const from = one('from', [at('tomato_juice', 20), cast, at('turnip_juice', 75), at('cooked_shrimp', 85, false)]), names = (l) => l.map((h) => h.name).join();
  const had = one('had', [cast, at('turnip_juice', 40), at('tomato_juice', 50), cast, at('carrot_juice', 30), at('cooked_shrimp', 10)]), none = one('none', [cast]), twin = one('twin', [at('tomato_juice', 20), at('turnip_juice', 75), at('cooked_shrimp', 85, false)]), full = one('full', Array(20).fill(cast)), no = one('no', [at('turnip_juice', 45)], false), other = one('other', [at('cooked_shrimp', 50), at('turnip_juice', 20), at('tomato_juice', 75)]), all = [from, other, had, none, twin, full, no];
  const s = await shareSupplies(from, all), did = [all.map(reads).join(' | '), names(s.set), names(s.full), s.error, canUndo(from, all)].join(' / ');
  if (did !== 'tomato20 A turnip75 cooked85off x0 | tomato20 turnip75 cooked85off x1 | A tomato20 turnip75 A cooked85off x1 | A tomato20 turnip75 cooked85off x1 | tomato20 turnip75 cooked85off x0 | ' + 'A '.repeat(20) + 'x0 | turnip45 x1 / other,had,none / full / rate_limited / true') bad.push('ST-11 one hero\'s Supplies for the others did ' + did);
  none.slots = [cast, at('tomato_juice', 35)];   // changed since by hand: Undo leaves it
  const u = await undoShare(from, all), back = [reads(had), reads(none), reads(other), names(u.set), canUndo(from, all)].join(' / ');
  if (back !== 'A turnip40 tomato50 A carrot30 cooked10 x2 / A tomato35 x1 / cooked50 turnip20 tomato75 x2 / other,had / false') bad.push('ST-11 Undo did ' + back);
  /* ST-12: Undo after a save the server refused, a second press and an edit; a hero on a hunt; a hero with nothing to eat */
  const food = (h) => reads(h).replace(/ x\d+$/, ''), A1 = one('a', [at('turnip_juice', 40)]), B1 = one('b', [at('carrot_juice', 50)]), src = one('src', [at('tomato_juice', 20)]), three = [src, A1, B1], set = B1.setHuntOptions;
  B1.setHuntOptions = async () => ({ ok: false, error: 'rate_limited' });
  await shareSupplies(src, three);
  B1.setHuntOptions = set;
  await shareSupplies(src, three);
  src.slots = [at('tomato_juice', 60)];
  await shareSupplies(src, three);
  const third = food(A1) + ' | ' + food(B1);
  src.slots = [at('tomato_juice', 80)];
  B1.setHuntOptions = async () => ({ ok: false, error: 'rate_limited' });   // refused after an edit: this hero still holds the copy before
  await shareSupplies(src, three);
  B1.setHuntOptions = set;
  await undoShare(src, three);
  const own = third + ' / ' + food(A1) + ' | ' + food(B1) + ' / ' + canUndo(src, three);
  if (own !== 'tomato60 | tomato60 / turnip40 | carrot50 / false') bad.push('ST-12 refused once, pressed again, edited, pressed again, undone: ' + own);
  const out = (name, slots, bag, bank = {}, hunt = true) => { const h = one(name, slots), was = h.read; h.read = (k) => (k === 'hunt' && hunt ? { session_id: 's', hunt_id: 'hasks_ford', session: { bag: Object.entries(bag).map(([item, left]) => ({ item, left })) } } : k === 'inventory' ? (hunt ? {} : bag) : k === 'bank' ? bank : was(k)); return h; };
  const store = { tomato_juice: 900 }, packed = out('packed', [at('turnip_juice', 40), at('carrot_juice', 30)], { turnip_juice: 300 }, store), took = out('took', [at('turnip_juice', 40)], { turnip_juice: 300, tomato_juice: 50 }, store), bare = out('bare', [], {}, {}, false), fed = out('fed', [], {}, store, false), party = [src, packed, took, bare, fed];
  const k = await shareSupplies(src, party), again = await shareSupplies(src, party), ate = [party.slice(1).map(food).join(' | '), names(k.without), k.later, again.set.length].join(' / ');
  const offs = one('offs', [at('tomato_juice', 20), at('turnip_juice', 70, false)]), ate2 = out('ate2', [at('turnip_juice', 40)], { turnip_juice: 300 }, store), few = out('few', [at('turnip_juice', 40)], { turnip_juice: 300, tomato_juice: 30 }), two = [offs, ate2, few];
  await shareSupplies(offs, two);
  const kept = [food(ate2), food(few), canUndo(offs, two), (await shareSupplies(offs, two)).set.length, (await undoShare(offs, two)).set.length, food(ate2)].join(' / ');
  if (kept !== 'tomato20 turnip40 / tomato20 turnip40 / true / 0 / 2 / turnip40') bad.push('ST-12 what a hunting hero packed, switched off on the copied hero: ' + kept);
  if (ate !== 'tomato80 turnip40 | tomato80 | tomato80 | tomato80 / bare / true / 0') bad.push('ST-12 heroes on a hunt and in town got ' + ate);
  return bad;
}

const LOOK = ([w, b]) => {
  const root = document.querySelector(w + '.stg'), well = root.querySelector('.stg-well').getBoundingClientRect(), win = document.querySelector(w.trim()).getBoundingClientRect(), bag = document.querySelector(b.trim()).getBoundingClientRect();
  const ys = [...new Set([...root.querySelectorAll('.hw-pocket')].map((e) => e.getBoundingClientRect()).filter((q) => q.top >= well.top - .5 && q.bottom <= well.bottom + .5).map((q) => Math.round(q.top)))];
  const grow = root.querySelector('.stg-grow').getBoundingClientRect(), bar = document.querySelector('.hb-bar');
  return { chests: [...root.querySelectorAll('.stg-chest')].map((e) => e.querySelector('b').textContent + ' ' + e.querySelector('small').textContent), cut: [...root.querySelectorAll('.stg-chest > b')].filter((e) => e.scrollWidth > e.clientWidth + 1).length, rows: ys.length, items: root.querySelectorAll('.hw-pocket[data-item]').length,
    grow: grow.height > 8 && grow.bottom <= win.bottom, lap: Math.round(Math.min(bag.right, win.right) - Math.max(bag.left, win.left)), out: bag.left < 0 || win.right > innerWidth, over: !!bar && win.bottom > bar.getBoundingClientRect().top + 1 };
};

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    if (runs('ST-0') && !overrides) fails.push(...pure(), ...await everyHero());
    if (runs('ST-1')) for (const viewport of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      const at = ' at ' + viewport.width + 'x' + viewport.height, { ctx, page, errors, up } = await open({ viewport, before: iron, mutateEnv: account });
      if (!up || !(await openStore(page))) fails.push('ST-1 Storage did not open beside the Inventory' + at);
      else {
        await page.waitForTimeout(500);
        const r = await page.evaluate(LOOK, [W, B]);
        await shot(page, 'storage-iron-' + viewport.width);
        if (r.chests.join('|') !== 'Starter 2 / 100|Millrace 2 / 2|Spare Gear 1 / 30|Ironbanded +50' || r.cut || r.rows < 3 || r.items !== 2 || !r.grow || r.lap > 0 || r.out || r.over) fails.push('ST-1 the window' + at + ' reads ' + JSON.stringify(r));
        await go(page, W + '[data-chest="ironbanded_strongbox"]');
        await shot(page, 'storage-iron-next-' + viewport.width);
        await page.click(W + '[data-hs-close="storage"]');   // its X: T, which opened both, shuts both (tests/iron-top.mjs IT-16)
        const back = await wait(page, (b) => { const d = document.querySelector(b + '.hw-doll'), w = document.querySelector(b.trim()); return !!d && d.getClientRects().length > 0 && !!document.querySelector(b + '.iv-store:not([hidden]) [data-hs-act="put-materials"]') && !!document.querySelector(b + '.iv-store [data-hs-act="bag-grow"]') && !document.querySelector(b + '[data-hs-act="put-matching"]') && w.getBoundingClientRect().left >= 0 && w.getBoundingClientRect().right <= innerWidth; }, B, 3000);
        if (!back) fails.push('ST-1 Storage closed, the Inventory did not get its Equipment, its one deposit press and Upgrade Bag back' + at);
      }
      if (errors.length) fails.push('ST-1 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('ST-2', 'ST-3', 'ST-4', 'ST-5')) {
      const { ctx, page, errors, s, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: account });
      if (!up || !(await openStore(page))) fails.push('ST-2 CONTROL: Storage did not open');
      else {
        const puts = () => sent(s, 'hr_storage_chest_put').map((c) => c.body), names = () => sent(s, 'hr_storage_chest_name').map((c) => c.body), builds = () => sent(s, 'hr_storage_chest_build').length, many = () => sent(s, 'hr_bank_move_many').map((c) => c.body);
        const moveTo = async (item, to) => { await go(page, W + '.hw-pocket[data-item="' + item + '"]', { button: 'right' }); await go(page, '.hw-mi[data-hs-act="m-to"][data-chest="' + to + '"]'); await page.waitForTimeout(300); await settled(page); };
        if (runs('ST-2')) {
          await moveTo('bones', 'millrace_crate');
          const said = await page.$eval(W + '.stg-say', (e) => e.textContent);
          if (puts().length || !/full/i.test(said)) fails.push('ST-2 a full chest sent ' + JSON.stringify(puts()) + ' and said ' + JSON.stringify(said));
          await moveTo('bones', 'thicketwood_chest');
          const p = puts();
          if (p.length !== 1 || p[0].p_chest !== 'thicketwood_chest' || JSON.stringify(p[0].p_items) !== '["bones"]') fails.push('ST-2 a move sent ' + JSON.stringify(p));
          const moves = () => sent(s, 'hr_bank_move').length, n = moves();
          await go(page, W + '.hw-pocket[data-item="normal_log"]');
          await page.waitForTimeout(500);
          const b = sent(s, 'hr_bank_move').slice(n).map((c) => c.body);
          if (b.length !== 1 || b[0].p_qty !== 1 || b[0].p_item !== 'normal_log') fails.push('ST-2 one press withdrew ' + JSON.stringify(b));
          await settled(page);
          /* closed and opened again, it says nothing of the last opening (armed-ask.js forgetSaid) */
          const answer = () => page.evaluate((w) => { const e = document.querySelector(w + '.stg-say.is-answer'); return e ? e.textContent : ''; }, W), told = await answer();
          /* what is said lies over no socket of the chest (town review, the third recheck) */
          const over = await page.evaluate((w) => { const box = (e) => e.getBoundingClientRect(), m = box(document.querySelector(w + '.stg-say')), well = box(document.querySelector(w + '.stg-well')); return { h: Math.round(m.height), lies: m.top < well.bottom - 1 && m.bottom > well.top }; }, W);
          if (told && (over.lies || !over.h)) fails.push('ST-2 "' + told + '" lies over the chest\'s last row ' + JSON.stringify(over));
          await page.keyboard.press('t'); await page.waitForTimeout(400);
          if (!(await openStore(page))) fails.push('ST-2 CONTROL: Storage did not open again');
          else if (!told || (await answer())) fails.push('ST-2 opened again, Storage says ' + JSON.stringify(await answer()) + ' after ' + JSON.stringify(told));
        }
        if (runs('ST-3')) {
          await go(page, W + '.stg-grow');
          await go(page, W + '.stg-grow');
          const q = await page.$eval(W + '.stg-over', (e) => e.textContent);
          if (!/Add 50 storage slots for 4,000 gp\?/.test(q) || builds()) fails.push('ST-3 Expand Storage asked ' + JSON.stringify(q) + ', sent ' + builds());
          else {
            await go(page, W + '[data-hs-act="over-no"]');
            if (builds()) fails.push('ST-3 Cancel built it');
            await go(page, W + '.stg-grow');
            await go(page, W + '[data-hs-act="over-yes"]');
            await page.waitForTimeout(400);
            if (builds() !== 1) fails.push('ST-3 the yes sent ' + builds() + ' chests');
          }
          await settled(page);
          await go(page, B + '[data-hs-act="bag-grow"]');
          const a = await page.$eval(B + '.iv-store', (e) => e.textContent);
          if (!/Add 20 bag slots for 3,000 gp\?/.test(a) || unlocks(s).length) fails.push('ST-3 Upgrade Bag asked ' + JSON.stringify(a) + ', sent ' + unlocks(s).length);
          else {
            await go(page, B + '[data-hs-act="bag-no"]');
            if (unlocks(s).length) fails.push('ST-3 Cancel upgraded the bag');
            await go(page, B + '[data-hs-act="bag-grow"]');
            await go(page, B + '[data-hs-act="bag-yes"]');
            await page.waitForTimeout(400);
            const u = unlocks(s);
            if (u.length !== 1 || !/bag\.stacks\.1/.test(u[0]) || !/3000/.test(u[0])) fails.push('ST-3 the bag\'s yes sent ' + JSON.stringify(u));
          }
          await wait(page, (b) => !document.querySelector(b + '.iv.is-pending'), B, 4000);
        }
        if (runs('ST-4', 'ST-5')) await go(page, W + '[data-chest="thicketwood_chest"]');
        if (runs('ST-4')) {
          await go(page, W + '.stg-quill');
          await page.fill(W + '.stg-name input', 'ab');
          const off = await page.$eval(W + '[data-hs-act="name-go"]', (e) => e.disabled);
          await page.keyboard.press('Enter');
          if (!off || names().length) fails.push('ST-4 a name of two letters can be sent');
          await page.fill(W + '.stg-name input', ' Ores  and Bars ');
          await go(page, W + '[data-hs-act="name-go"]');
          await settled(page);
          await go(page, W + '.stg-quill');
          await go(page, W + '[data-hs-act="name-back"]');
          await settled(page);
          const n = names();
          if (n.length !== 2 || n[0].p_name !== 'Ores and Bars' || n[0].p_chest !== 'thicketwood_chest' || n[1].p_name !== null) fails.push('ST-4 the names sent ' + JSON.stringify(n));
        }
        if (runs('ST-5')) {
          await go(page, B + '[data-hs-act="put-matching"]');
          await page.waitForTimeout(400);
          const m = many();
          if (m.length !== 1 || JSON.stringify(m[0].p_items.map((x) => [x.item, x.dir, x.chest]).sort()) !== '[["bones","deposit","thicketwood_chest"],["iron_bar","deposit","thicketwood_chest"]]') fails.push('ST-5 Deposit Matching Items sent ' + JSON.stringify(m));
          await openWin(page, 'b', 'inventory');
          await page.waitForTimeout(400);
          await go(page, B + '[data-hs-act="put-materials"]');
          await page.waitForTimeout(400);
          const b = many().slice(1);
          if (b.length !== 1 || !b[0].p_items.length || b[0].p_items.some((x) => x.dir !== 'deposit' || x.chest)) fails.push('ST-5 with Storage shut Deposit Materials sent ' + JSON.stringify(b));
        }
      }
      if (errors.length) fails.push('ST-2 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('ST-7')) {
      const { ctx, page, errors, s, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: account });
      if (!up || !(await openStore(page))) fails.push('ST-7 CONTROL: Storage did not open');
      else {
        const cell = (id) => B + '.hw-pocket[data-item="' + id + '"]', details = () => page.$eval(B + '.iv-item', (e) => e.getClientRects().length > 0), moves = () => sent(s, 'hr_bank_move').map((c) => [c.body.p_item, c.body.p_dir, c.body.p_qty, c.body.p_chest].join(' '));
        const after = async (what, want) => { await wait(page, () => true); await page.waitForTimeout(450); await settled(page); const m = moves(), d = await details(); if (m.join('|') !== want.join('|')) fails.push('ST-7 ' + what + ' sent ' + JSON.stringify(m)); if (d) fails.push('ST-7 ' + what + ' opened Item Details'); };
        await go(page, W + '[data-chest="thicketwood_chest"]');
        const one = ['oak_log deposit 1 thicketwood_chest'], all = one.concat('iron_bar deposit 40 thicketwood_chest');
        await go(page, cell('oak_log'));
        await after('a press on the bag', one);
        await go(page, cell('iron_bar'), { modifiers: ['Shift'] });
        await after('Shift and a press', all);
        await go(page, cell('oak_log'), { modifiers: ['Control'] });
        const ask = await page.evaluate(() => { const m = document.querySelector('.hw-menu'); return m ? m.textContent : ''; });
        if (!/Deposit Custom Quantity/.test(ask) || moves().length !== 2) fails.push('ST-7 Ctrl and a press asked ' + JSON.stringify(ask) + ', sent ' + JSON.stringify(moves().slice(2)));
        await page.keyboard.press('Escape');
        await page.focus(cell('oak_log'));
        await page.keyboard.press('ArrowRight');
        await page.waitForTimeout(200);
        if (!(await page.$(B + '.hw-pocket.is-cur'))) fails.push('ST-7 CONTROL: an arrow key picks no item in the bag');
        if (await details()) fails.push('ST-7 an arrow key opened Item Details over the bag');
        await go(page, cell('oak_log'), { button: 'right' });
        const menu = await page.$$eval('.hw-menu .hw-mi', (l) => l.map((e) => e.textContent));
        if (menu.slice(0, 3).join() !== 'Deposit,Deposit Custom Quantity,Item Details' || menu.includes('Select')) fails.push('ST-7 the item\'s menu starts ' + JSON.stringify(menu.slice(0, 4)));
        if (await details()) fails.push('ST-7 a right-click opened Item Details over the bag');
        await go(page, '.hw-menu [data-hs-act="m-look"]');
        if (!(await details())) fails.push('ST-7 the menu\'s Item Details did not open it');
        await openWin(page, 't', 'storage');
        await page.waitForTimeout(400);
        await openStore(page);
        if (await details()) fails.push('ST-7 Item Details came back by itself with Storage');
        await openWin(page, 'b', 'inventory');
        await page.waitForTimeout(400);
        await go(page, cell('oak_log'));
        if (!(await details()) || moves().length !== 2) fails.push('ST-7 with Storage shut a press did not open Item Details');
      }
      if (errors.length) fails.push('ST-7 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('ST-8')) for (const [width, height, both, lang] of [[1366, 641, true], [1280, 593, true], [1366, 768, true], [1093, 614, false], [1366, 641, true, 'pt-BR'], [1366, 641, true, 'pl-PL'], [1280, 593, true, 'en']]) {
      /* with a language the party is on its hunt, whose plate and action bar take 180 px more */
      const at = ' at ' + width + 'x' + height + (lang ? ' in a hunt, ' + lang : ''), { ctx, page, errors, up } = await open({ viewport: { width, height: height === 768 ? 900 : height }, before: async (pg) => { await iron(pg); if (lang && lang !== 'en') await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, mutateEnv: lang ? onHunt : account, shippedFonts: true });
      if (!up || !(lang ? await openWin(page, 't', 'storage') && await wait(page, (b) => !!document.querySelector(b + '.iv-store button'), B, 6000) : both ? await openStore(page) : await openWin(page, 't', 'storage'))) fails.push('ST-8 T did not open Storage' + (both ? ' with the Inventory' : '') + at);
      else {
        await page.waitForTimeout(900);
        if (height === 768) { await page.setViewportSize({ width, height }); await page.waitForTimeout(900); }   // it has room over the menu in its shorter form, and takes it
        await shot(page, 'storage-iron-low-' + width + 'x' + height + (lang ? '-hunt-' + lang : ''));
        const r = await page.evaluate(([w, b]) => [w, b].map((q) => { const e = document.querySelector(q.trim() + ':not(.is-leaving)'); if (!e) return null;
          const f = e.getBoundingClientRect(), out = [], low = (e.querySelector('.stg') ? e.querySelector('.hs-win-body') : e).getBoundingClientRect().bottom;   // Storage's page ends where its window clips it
          for (const p of e.querySelectorAll('.stg-foot button, .stg-grow, .stg-say.is-said, .iv-foot button, .iv-store button')) { const c = p.getBoundingClientRect(); if (!c.width || p.closest('details:not([open])')) continue;
            const over = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2); if (c.bottom > f.bottom - 8 || c.bottom > low + 1 || !(over && (over === p || p.contains(over) || over.contains(p)))) out.push(p.textContent.trim().slice(0, 24) + ' ends ' + Math.round(c.bottom) + ' of ' + Math.round(f.bottom)); }
          return { out, n: e.querySelectorAll('.stg-grow, .iv-store button').length, in: f.bottom <= innerHeight && !(innerHeight === 768 && e.hasAttribute('data-hs-over-dock')) }; }), [W, B]);
        if (!r[0] || !r[0].n || !r[0].in || !!r[1] !== both || (both && (!r[1].n || !r[1].in))) fails.push('ST-8 the windows read ' + JSON.stringify(r) + at);
        for (const x of r) if (x && x.out.length) fails.push('ST-8 out of its frame or covered: ' + x.out.join(', ') + at);
      }
      if (errors.length) fails.push('ST-8 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('ST-9')) for (const largest of [false, true]) {
      const hunting = (e) => {
        onHunt(e);
        if (largest) e.bag_expand = { cap: 260, rung: 8, max: 8, next: null };
      };
      const { ctx, page, errors, s, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: hunting });
      const row = () => page.$$eval(B + '.iv-store:not([hidden]) button', (l) => l.map((e) => e.getAttribute('data-hs-act')).join());
      if (!up || !(await openWin(page, 'b', 'inventory')) || !(await wait(page, (b) => /\d/.test((document.querySelector(b + '.hw-captext') || {}).textContent || ''), B))) fails.push('ST-9 CONTROL: the Inventory did not open on a hunt');
      else if (largest) { await page.waitForTimeout(500); if (await row()) fails.push('ST-9 at the largest bag the row on a hunt holds ' + (await row())); }
      else {
        await page.waitForTimeout(700);
        await shot(page, 'inventory-hunt-upgrade-bag');
        const at = await row(), fits = await page.evaluate((b) => {
          const p = document.querySelector(b + '[data-hs-act="bag-grow"]'), f = document.querySelector(b.trim()).getBoundingClientRect(), bar = document.querySelector('.hb-bar');
          if (!p) return null;
          const c = p.getBoundingClientRect(), over = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
          return { inFrame: c.bottom <= f.bottom - 8, clear: over === p || p.contains(over), overBar: !bar || f.bottom <= bar.getBoundingClientRect().top + 1 };
        }, B);
        if (at !== 'bag-grow' || !fits || !fits.inFrame || !fits.clear || !fits.overBar) fails.push('ST-9 on a hunt the row holds ' + JSON.stringify(at) + ', placed ' + JSON.stringify(fits));
        else {
          await go(page, B + '[data-hs-act="bag-grow"]');
          const q = await page.$eval(B + '.iv-store', (e) => e.textContent);
          await shot(page, 'inventory-hunt-upgrade-bag-asks');
          if (!/Add 20 bag slots for 3,000 gp\?/.test(q) || unlocks(s).length) fails.push('ST-9 on a hunt Upgrade Bag asked ' + JSON.stringify(q) + ', sent ' + unlocks(s).length);
          await go(page, B + '[data-hs-act="bag-yes"]');
          await page.waitForTimeout(400);
          const u = unlocks(s);
          if (u.length !== 1 || !/bag\.stacks\.1/.test(u[0]) || !/3000/.test(u[0])) fails.push('ST-9 on a hunt the yes sent ' + JSON.stringify(u));
        }
      }
      if (errors.length) fails.push('ST-9 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('ST-10')) for (const press of ['use-all', 'use-hide']) {
      const { ctx, page, errors, s, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: drinks }), line = () => page.evaluate((w) => { const e = document.querySelector(w + '.stg-unused'); return e && !e.hidden ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, W);
      if (!up || !(await openStore(page))) fails.push('ST-10 CONTROL: Storage did not open');
      else {
        const was = await line(), of = (/ 0\/(\d) Heroes/.exec(was) || [])[1];
        if (!/^Tomato Juice \+300 Mana Used in Hunts 0\/\d Heroes Use for All Heroes/i.test(was)) fails.push('ST-10 the line reads ' + JSON.stringify(was));
        await go(page, W + '[data-hs-act="' + press + '"]');
        await settled(page);
        await page.waitForTimeout(300);
        const bars = sent(s, 'hr_action_set_options'), moved = sent(s, 'hr_bank_move').length, first = bars.map((c) => c.body.p_opts.slots.filter(Boolean).map((w) => w.action.id + ' ' + w.conditions[0].value).join());
        if (press === 'use-all' ? bars.length !== Number(of) || new Set(bars.map((c) => c.body.p_slot)).size !== bars.length || first.some((b) => b !== 'tomato_juice 45,turnip_juice 45') : bars.length) fails.push('ST-10 ' + press + ' sent ' + JSON.stringify(first));
        if (moved) fails.push('ST-10 ' + press + ' moved an item');
        if (press === 'use-hide' && await line()) fails.push('ST-10 the closed line stays: ' + await line());
        if (press === 'use-all' && !/Tomato Juice added to Supplies for \d hero/.test(await page.textContent(W + '.stg-say'))) fails.push('ST-10 the press answers ' + await page.textContent(W + '.stg-say'));
      }
      if (errors.length) fails.push('ST-10 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('ST-6')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, mutateEnv: account });
      if (!up || !(await openWin(page, 't', 'storage')) || !(await wait(page, (w) => !!document.querySelector(w + '.hw-store .hw-pocket'), W, 5000))) fails.push('ST-6 the live window did not open');
      const r = await page.evaluate(() => ({ stg: document.querySelectorAll('.stg, .iv-store').length, asked: performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /iron-storage|storage-iron|store-row|assets\/ui\/iron\/storage/.test(u)) }));
      if (r.stg || r.asked.length) fails.push('ST-6 with the switch off the window is not the live one: ' + JSON.stringify(r));
      await ctx.close();
    }
  });
}

const MUTANTS = [
  ['ST-8 in a hunt the transfer amount keeps its row', 'src/styles/iron-storage.css', '.stg.is-hunt .stg-qty { display: none; }', '.stg.is-hunt .stg-qty { }'],
  ['ST-8 the bag hangs out of its frame on a low page', 'src/shell/window-fit.js', 'const past = dockAt !== null ? spillOf(w) : 0;', 'const past = 0;'],
  ['ST-8 the bag takes Storage\'s place on a narrow page', 'src/shell/window-manager.js', '> world().width + IRON_LAP) return false;', '> 1e9) return false;'],
  ['ST-1 the Inventory keeps its full width beside Storage on a small screen', 'src/shell/iron-sizes.js', 'isOpen(b.id) ? b.w : row.ironWidth', 'false ? b.w : row.ironWidth'],
  ['ST-1 a short screen keeps the tall chests', 'src/styles/iron-storage.css', '.stg-chest { height: calc(40 * var(--m-ap)); }', '.stg-chest { height: calc(70 * var(--m-ap)); }'],
  ['ST-2 a full chest is sent the item', 'src/shell/windows/storage-iron/carry.js', 'if (thing.item && r.full) {', 'if (false) {'],
  ['ST-2 an answer lies over the last row', 'src/styles/iron-storage.css', 'right: calc(12 * var(--m-ap)); bottom: calc(27 * var(--m-ap)); z-index: 3;', 'right: calc(12 * var(--m-ap)); bottom: calc(34 * var(--m-ap)); z-index: 3;'],
  ['ST-2 Storage opens with the last opening\'s answer', 'src/shell/shell.js', 'followAsks(wm, () => uiIron(doc))', 'followAsks(wm)'],
  ['ST-3 the next chest is built on one press', 'src/shell/windows/storage-iron.js', '{ sc.ask = { id: store.next.chest, gold: store.next.gold }; repaint(); return true; }', "{ buyChest(ctx, sc, repaint, { id: store.next.chest, gold: store.next.gold }, () => {}); return true; }"],
  ['ST-4 a short name can be sent', 'src/shell/windows/storage-iron.js', "'disabled', !!why);", "'disabled', false);"],
  ['ST-5 the deposit buttons forget the open chest', 'src/shell/windows/inventory/store-row.js', "'deposit', depositChest())", "'deposit')"],
  ['ST-1 Upgrade Bag goes with Storage', 'src/shell/windows/inventory/store-row.js', 'b = st.loaded ?', 'b = beside ?'],
  ['ST-9 Upgrade Bag is town only', 'src/shell/windows/inventory/store-row.js', 'b = st.loaded ?', 'b = town ?'],
  ['ST-9 a deposit stands in the row on a hunt', 'src/shell/windows/inventory/store-row.js', '(town ? press(', '(true ? press('],
  ['ST-1 Deposit Materials goes with Storage', 'src/shell/windows/inventory/store-row.js', "const town = st.loaded && !outHunting(st.cs), beside = town && !!ctx.wm && ctx.wm.openIds().includes('storage')", "const town = st.loaded && !outHunting(st.cs) && !!ctx.wm && ctx.wm.openIds().includes('storage'), beside = town"],
  ['ST-7 a press on the bag opens Item Details beside Storage', 'src/shell/windows/inventory/item-acts.js', 'if (st.door && actAtStore(', 'if (false && actAtStore('],
  ['ST-7 a deposit forgets the open chest', 'src/shell/windows/storage.js', "dir === 'deposit' ? countedChest() : null)", 'null)'],
  ['ST-7 an arrow key opens Item Details over the bag', 'src/shell/windows/inventory/item-facts.js', 'if (st.door && sc.look !== id) return null;', ''],
  ['ST-7 a right-click opens Item Details over the bag', 'src/shell/windows/inventory/item-facts.js', '  const id = sc.menu ? sc.menu.was : sc.cursor;   // a stack\'s menu stands alone: Item Details never opens under it with the same presses\n  if (st.door && sc.look !== id) return null;', '  const id = sc.cursor;'],
  ['ST-7 Item Details comes back with Storage', 'src/shell/windows/inventory/store-side.js', 'if (st.door) { look(sc, null); return; }', 'if (st.door) return;'],
  ['ST-10 the press sends nothing', 'src/shell/party-supply.js', 'for (const h of missingOf(heroes, id)) {', 'for (const h of []) {'],
  ['ST-10 the new one takes a rule of its own', 'src/shell/party-supply.js', 'return next && first ?', 'return next && !first ?'],
  ['ST-11 what a hero had stays beside the new', 'src/shell/party-supply.js', 'for (const i of had) out[i] = null;', ''],
  ['ST-11 the order is the other hero\'s', 'src/shell/party-supply.js', 'structuredClone(rules[k])', 'structuredClone(rules[rules.length - 1 - k])'],
  ['ST-11 a hero with other percents is passed over', 'src/shell/party-supply.js', 'JSON.stringify(rulesOf(a)) === JSON.stringify(rulesOf(b))', 'rulesOf(a).map((w) => w.action.id).sort().join() === rulesOf(b).map((w) => w.action.id).sort().join()'],
  ['ST-11 a hero with no room goes unsaid', 'src/shell/party-supply.js', 'if (!bar) { out.full.push(h); continue; }\n    const r = await answerWithin(() => h.setHuntOptions(settingsOf(h).preset, { slots: bar }));\n    if (!r.ok)', 'if (!bar) continue;\n    const r = await answerWithin(() => h.setHuntOptions(settingsOf(h).preset, { slots: bar }));\n    if (!r.ok)'],
  ['ST-11 Undo writes over what was changed since', 'src/shell/party-supply.js', '!!settingsOf(h) && e.given.some((g) => same(g, serverBar(h)))', '!!settingsOf(h)'],
  ['ST-12 a second press forgets the hero\'s own setup', 'src/shell/party-supply.js', 'was: kept ? old.was : now', 'was: now'],
  ['ST-12 a refused save loses the way back', 'src/shell/party-supply.js', 'given: kept ? [now, to] : [to]', 'given: [to]'],
  ['ST-12 a hunting hero is left without what it packed', 'src/shell/party-supply.js', 'if (!outHunting(h)) return rules;', 'if (h) return rules;'],
  ['ST-12 a copied rule that is off takes the packed food away', 'src/shell/party-supply.js', '(w.enabled === false && of(own, w)) || w', 'w'],
  ['ST-12 a few left count as enough for a hunt', 'src/shell/party-supply.js', 'inReach(h, w, PLENTY)', 'inReach(h, w)'],
  ['ST-12 a hero with nothing to eat goes unsaid', 'src/shell/party-supply.js', 'if (goesWithout(h, rules)) out.without.push(h);', ''],
  ['ST-10 a closed line comes back', 'src/shell/party-supply.js', '&& !hidden.includes(r.id)', ''],
  ['ST-6 the new Storage is drawn for everyone', 'src/shell/windows/storage.js', "if (uiIron(ctx.doc)) return '<div", "if (true) return '<div"],
];

async function main() {
  const planted = (over) => tickerMutant(over, async (dir) => everyHero(await import(pathToFileURL(dir + '/src/shell/party-supply.js').href)));
  const g = { guard: 'tests/storage-iron.mjs', green: 'each chest shows its own items beside the Inventory at both sizes; one move a press, to the chest named; both upgrades ask first; a name is checked before it is sent; the switch off is the live window',
    pure: async () => [...pure(), ...await everyHero()], checks, mutants: MUTANTS, companion: {}, judges: { 'ST-11': planted, 'ST-12': planted } };   // no page presses it for a party: judged on the planted module
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
