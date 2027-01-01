#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/shop-iron.mjs — THE SHOP UNDER THE NEW INTERFACE (?ui=iron; the owner's approved Shop prototype, 2026-12-22):
// src/shell/windows/shop-iron.js and shop-iron/*, its sheet src/styles/iron-shop.css.
//
//   node tests/shop-iron.mjs                 every rule, in the real page on a stub server
//   node tests/shop-iron.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                          the window at each size, for the visual gate
//
//   SI-1  at 1366×768 and 1920×1080: the shelves, a picked piece's comparison (every hero, a verdict each) and its Buy stand in view
//   SI-2  picking a ware sends nothing; Buy sends ONE purchase, of that ware, at the shown price, for the hero the comparison has lit; the line says when it went to Storage
//   SI-3  a gear sale asks first: Cancel sends nothing, the yes sends one sale of that piece; a plain stack sells at once, the amount picked and no more
//   SI-4  a service that costs gold asks first with its price; Cancel sends nothing
//   SI-6  the town's mounts: no shelf, tab or press without the server's `mounts` section; with it each is drawn at its price, an owned one is Owned and never sold
//         again, Buy asks first, Cancel sends nothing, the yes sends ONE hr_mount_buy of that mount at the shown price, and the bought one reads Equipped
//   SI-5  the switch off: the live window as it was, and the new sheet and drawings never asked for
//   SI-17 a hero whose bag is full is named over the Party Upgrades and left out of Buy and Equip All, which the others keep (the 50-party audit, 2026-12-26)
//   SI-7  Party Upgrades (play-through fin2 5): a hero with more upgrades than the row holds draws five or fewer, apart and clear of the price,
//         and counts the rest, at both sizes
//   SI-8  the shelves fill the window: the list gives up less than one row of wares and a shelf's name to end on a whole row
//         (2026-12-22: at 1911×936 it stopped after the first shelf, half the window empty under it)
//   SI-9  Services for a party of four, at both sizes: Extra Hunting Time lists each hero with its own price, then their sum, what the next purchase costs
//         and how long until the day resets (a length, never a clock time); Tempering's rank, Item Level and salts read whole; no row of either is out of view
//   SI-10 Sell with nothing picked: today's limits stand in view under the spare gear at both sizes
//   SI-12 the Services key (R) leaves no mark on the Shop's own: V after it opens the shelves
//   SI-11 a food picked to sell says what it restores
//   SI-16 over a hunt at 1920x911 and 2560x911, in three languages: 16 wares or more stand in view whole, no name is cut, the categories stand clear of the signs
//         (mounts too), the party's gold is in view, all four heroes' comparisons are, and no room of Services stands wider than its drawing
//   SI-13 a party of four at 1920×1080 and 1911×936: every hero's comparison with a piece that moves four numbers stands in view, none under the scroll
//   SI-15 at 1366x641 in a hunt, in three languages: the four services are one row of tabs with their words whole, and all four heroes under Blessings and the press
//         for the rest stand in view; at 1366x768 with both rows of the action bar open the rooms keep their pictures
//   SI-20 on First Steps' visit for better gear at 1366x768, in three languages: what a kill pays at Depths 1, 10 and 25 stands whole, each number on its name's line (new player review, 2026-12-30)
//   SI-19 a Temper rank short of salts another hero in town has enough of: Held by that hero, and Move to Storage is that hero's one deposit, after which Temper opens
//   SI-18 many Rares at once (a player's ask, 2026-12-27): identical ones share a square at what they all come to; Select Spare Rares picks only what no hero can
//         use and sells nothing; a plain press then adds or takes out a square, Shift a range; a locked one is never picked; more than the day has left sells the
//         dearest; the question names a Signature apart, Cancel sends nothing, the yes sends ONE hr_piece_sell_many with each Rare's own price; two of three
//         alike sell from their own square; in three languages every word and press of the counter stands whole and in view
//   What a piece is to a hero, and which shelf it stands on, are pure: tests/shop-window-pure.mjs SH-9 and SH-10
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-22 | Shop under the new interface - pieces in view, one purchase a press, sales and services ask first
// ci-run: node tests/shop-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/shop-iron.mjs --mutate
// mutant-anchors: src/shell/held-by.js src/shell/windows/shop-iron/services.js src/data/shell-windows.js src/shell/windows/shop-iron.js src/shell/windows/shop-iron/mounts.js src/shell/windows/shop-iron/sell.js src/shell/windows/shop-iron/sell-rares.js src/shell/windows/shop-iron/spare-rares.js src/shell/windows/shop-iron/shelves.js src/shell/windows/shop-iron/compare.js src/shell/windows/shop.js src/styles/iron-shop.css src/shell/window-fit.js src/shell/buyback-note.js
// ════════════════════════════════════════════════════════════════════════
import { UID } from './_client-harness.mjs';
import { inHunt } from './_social-scenes.mjs';
import { wait, openWin, sent, pageRun, plain, mutate, reloadAndPlay } from './_alpha-windows.mjs';
import { charXpForLevel } from '../src/core/xp.js';
import { blockPrice } from '../src/core/wage.js';
import { ITEMS } from '../src/data/items.js';
import { FIRST_STEPS } from '../src/data/quests.js';

const W = '[data-hs-win="shop"] ';
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const gear = (item, price) => ({ offer: 'gear.' + item, item, kind: 'gear', price });
const account = (e) => {
  for (const k of HUNT) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, level_xp: charXpForLevel(31) });
  e.gold = 9000;
  e.hero_slots = [0, 1, 2, 3];
  e.account = Object.assign({}, e.account, { max_concurrent: 4 });
  e.equipment = { weapon: 'bronze_sword' };
  e.inventory = { iron_sword: 1, iron_bar: 40, cooked_trout: 12 };
  e.shop = { offers: [gear('copper_ring', 180), gear('banded_signet', 390), gear('iron_warhammer', 8000)], bids: { iron_sword: 70, iron_bar: 6, cooked_trout: 2 } };
  e.blessings = { held: [], permille: 0, free_until: 30, tiers: [{ tier: 1, permille: 500, price: 110, held: false }] };
};
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const ROW = '[data-hs-act="ware"][data-item="banded_signet"]';
const openShop = async (page) => await openWin(page, 'v', 'shop') && wait(page, (q) => { const e = document.querySelector(q); return !!e && getComputedStyle(e).position === 'relative'; }, W + '.sp-ware', 8000);
const tab = async (page, name) => { await page.click(W + '.sp-sign[data-tab="' + name + '"]'); await page.waitForTimeout(250); };
const buys = (s) => s.calls.filter((c) => c.body && ['shop_buy', 'vendor_sell_many', 'vendor_sell'].includes(c.body.verb)).map((c) => ({ verb: c.body.verb, slot: c.body.slot, p: JSON.stringify(c.body) }));

/* the picked ware's counter, as a player sees it */
const LOOK = (w) => {
  const root = document.querySelector(w + '.sp'), pan = root && root.querySelector('.sp-pan');
  if (!pan) return null;
  const v = pan.getBoundingClientRect(), win = root.closest('.hs-win').getBoundingClientRect(), buy = root.querySelector('[data-hs-act="buy"]');
  const inWin = (e) => { const b = e.getBoundingClientRect(); return b.height > 8 && b.bottom <= win.bottom && b.top >= win.top; };
  const fits = Array.from(root.querySelectorAll('.sp-fit')).map((f) => ({ said: (f.querySelector('.sp-v') || f.parentElement.querySelector('[data-hs-act="pair"]')).textContent, lit: f.getAttribute('aria-pressed') === 'true', seen: f.getBoundingClientRect().top + 16 <= v.bottom, slot: f.getAttribute('data-slot') }));
  return { fits, wares: root.querySelectorAll('.sp-ware').length, buy: !!buy && inWin(buy) && !buy.disabled, says: buy && buy.textContent };
};

/* a hero with nothing worn and a ware for every slot: more upgrades than one row of the counter holds */
const KIT = ['copper_ring', 'banded_signet', 'leather_gloves', 'leather_boots', 'bronze_helm', 'bronze_rimmed_shield', 'copper_studs', 'bronze_belt', 'traveler_cape', 'hunter_necklace', 'bronze_platebody', 'bronze_platelegs', 'iron_sword', 'fang_studs', 'wolfbone_necklace', 'graypelt_cloak', 'iron_belt_fine', 'iron_boots_fine', 'iron_gauntlets_fine', 'iron_helm_fine', 'iron_platebody_fine', 'iron_platelegs_fine', 'wolfbone_torc'];
/* as long as a name goes, on the row that also holds the most upgrades */
const LONG = 'Bartholomew Ironwood';
const kitted = (e) => { account(e); e.state.level_xp = charXpForLevel(10); e.state.gold = e.gold = 900000; e.equipment = {}; e.hero_slots = [0, 1]; e.name = LONG; e.shop = { offers: [...KIT, 'banded_platebody'].map((item, i) => gear(item, 100 + i * 10)), bids: {} }; };
/* a first shelf of one row or two and a second of three or more, which the window's foot crosses past its first row at every width */
const SHELVES = ['copper_ring', 'leather_gloves', 'copper_studs', 'bronze_belt', 'traveler_cape', 'hunter_necklace', 'bronze_rimmed_shield'];
/* four healers in robes and a plate body on the shelf: a Trade-off with numbers on two lines for each */
const robed = (e) => { account(e); e.equipment = { weapon: 'oak_staff', body: 'banded_robe_body' }; e.gold = e.state.gold = 90000; e.shop = { offers: [gear('banded_platebody', 22000), gear('copper_ring', 180)], bids: {} }; };
const shelved = (e) => { account(e); e.shop = { offers: [...SHELVES.map((item, i) => gear(item, 100 + i * 10)), ...KIT.map((item) => ({ offer: 'seed.' + item, item, kind: 'seed', price: 90 }))], bids: {} }; };
/* the Shop's own first shelves as live sells them, with a name of two boards in Portuguese (Grimório de Capa de Carvalho), and the mounts' category */
const STALL = ['copper_studs', 'bronze_rimmed_shield', 'leather_gloves', 'bronze_belt', 'copper_ring', 'traveler_cape', 'hunter_necklace', 'fang_studs', 'banded_signet', 'wolfbone_necklace', 'iron_sword', 'iron_warhammer', 'iron_hatchets', 'iron_javelin', 'iron_scythe', 'oak_staff', 'oak_crossbow', 'oakboard_spellbook',
  ...Object.keys(ITEMS).filter((id) => /^banded_/.test(id) && id !== 'banded_signet')].filter((id) => ITEMS[id]);
const stalled = (e) => { mounted(e); e.gold = e.state.gold = 90000; e.shop = { offers: STALL.map((item, i) => gear(item, 100 + i * 10)), bids: {} }; };
/* In the page: the wares whole in view, the boards that cut a name, the px between the last sign and the first category */
const WIDE = (w) => {
  const box = document.querySelector(w + '.sp-case').getBoundingClientRect(), all = (q) => [...document.querySelectorAll(w + q)], at = (e) => e.getBoundingClientRect();
  const legend = document.querySelector(w + '.sp-legend'), pan = document.querySelector(w + '.sp-pan');
  return { seen: all('.sp-ware:not(.is-blank)').filter((e) => at(e).top >= box.top - 1 && at(e).bottom <= box.bottom + 1).length, cut: all('.sp-bd').filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
    wide: all('.sp-ware.is-wide').length, gap: Math.round(at(all('.sp-cats > *')[0]).left - at(all('.sp-sign').pop()).right), oneLine: Math.abs(at(all('.sp-cats > *')[0]).top - at(all('.sp-sign')[0]).top) < 24, gold: !!legend && at(legend).bottom <= at(pan).bottom + 1 };
};
/* In the page: each upgrade row's icons as drawn against each other and the price beside them, and how many upgrades the row holds (its sockets and its
   "+N" count) */
const CLEAR = (w) => {
  const out = { most: 0, over: [], names: [], cut: [] };
  for (const row of document.querySelectorAll(w + '.sp-pu')) {
    const its = row.querySelector('.sp-its'), price = row.lastElementChild.getBoundingClientRect(), more = its.querySelector('.sp-more');
    const icons = [...its.querySelectorAll('.ik-sock .hh-icon')].map((i) => i.getBoundingClientRect()), who = row.textContent.trim().slice(0, 12);
    out.most = Math.max(out.most, icons.length + (more ? Number(more.textContent.replace('+', '')) : 0));
    const name = row.children[1], lines = document.createRange(), box = name.getBoundingClientRect();
    lines.selectNodeContents(name); out.names.push(name.textContent);
    if (name.scrollWidth > name.clientWidth + 1 || lines.getClientRects().length > 2 || [...lines.getClientRects()].some((r) => r.right > box.right + 1)) out.cut.push(name.textContent);
    icons.forEach((r, k) => {
      if (r.right > price.left - 1) out.over.push(who + ' icon to ' + Math.round(r.right) + ', price at ' + Math.round(price.left));
      if (k && r.left < icons[k - 1].right - 1) out.over.push(who + ' icon ' + k + ' over icon ' + (k - 1));
    });
    if (more && more.getBoundingClientRect().right > price.left - 1) out.over.push(who + ' count over the price');
  }
  return out;
};
const MOUNT_ROWS = [['bellstone_ram', 2500000], ['mosslight_elk', 6000000], ['hold_charger', 12000000], ['war_bull', 25000000]].map(([mount, price]) => ({ mount, price }));
const mounted = (e) => { account(e); e.state.gold = 14000000; e.mounts = { owned: ['bellstone_ram'], riding: null, mounts: MOUNT_ROWS }; };
/* the mounts' shelf as a player sees it: each one's name and tag, and whether its picture has any px */
const STABLE = (w) => Array.from(document.querySelectorAll(w + '.sp-ware[data-offer^="mount:"]')).map((b) => {
  const c = b.querySelector('canvas'), px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  return { id: b.getAttribute('data-offer').slice(6), tag: b.querySelector('.sp-pt').textContent, drawn: px.some((v, i) => i % 4 === 3 && v > 0), cut: Array.from(b.querySelectorAll('.sp-bd, .sp-tag')).some((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().width > b.getBoundingClientRect().width), edge: px.slice(0, 64 * 4).some((v, i) => i % 4 === 3 && v > 0) };
});

async function mountRules(open, shot, fails) {
  {
    const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: account });
    if (!up || !(await openShop(page))) fails.push('SI-6 CONTROL: the Shop did not open');
    else if (await page.$(W + ':is([data-offer^="mount:"], [data-cat="mount"], canvas[data-mount])')) fails.push('SI-6 mounts are shown while the server sends none');
    await ctx.close();
  }
  for (const viewport of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
    const at = ' at ' + viewport.width + 'x' + viewport.height, { ctx, page, errors, s, up } = await open({ viewport, before: iron, mutateEnv: mounted });
    if (!up || !(await openShop(page))) { fails.push('SI-6 the Shop did not open' + at); await ctx.close(); continue; }
    s.answer = { hr_mount_buy: (b) => { s.env.state.gold -= b.p_price; s.env.state.gold_v = (s.env.state.gold_v || 0) + 1; s.env.mounts = { owned: ['bellstone_ram', b.p_mount], riding: b.p_mount, mounts: MOUNT_ROWS }; return Object.assign(s.next(), { ok: true, charged: { gold: b.p_price } }); } };
    const bought = () => sent(s, 'hr_mount_buy'), act = (a) => page.click(W + '.sp-counter [data-hs-act="' + a + '"]');
    const foot = () => page.$eval(W + '.sp-foot', (e) => { const b = e.getBoundingClientRect(), w = e.closest('.hs-win').getBoundingClientRect(); return { says: e.textContent, seen: b.bottom <= w.bottom + 1, buy: !!e.querySelector('[data-hs-act="buy"]') }; });
    await page.click(W + '[data-hs-act="cat"][data-cat="mount"]');
    await page.waitForTimeout(700);
    const shelf = await page.evaluate(STABLE, W);
    await shot(page, 'shop-iron-mounts-' + viewport.width);
    if (shelf.map((m) => m.id + ' ' + m.tag).join() !== 'bellstone_ram Owned,mosslight_elk 6,000,000 gp,hold_charger 12,000,000 gp,war_bull 25,000,000 gp' || shelf.some((m) => !m.drawn || m.edge || m.cut)) fails.push('SI-6 the shelf' + at + ' reads ' + JSON.stringify(shelf));
    await page.click(W + '[data-offer="mount:bellstone_ram"]');
    await page.waitForTimeout(250);
    const own = await foot();
    if (own.buy || !/^Equip/.test(own.says)) fails.push('SI-6 an owned mount\'s counter' + at + ' reads ' + JSON.stringify(own));
    await page.click(W + '[data-offer="mount:war_bull"]');
    await page.waitForTimeout(250);
    if (!(await page.$(W + '.sp-foot [data-hs-act="buy"]:disabled'))) fails.push('SI-6 a mount the gold does not cover can be bought' + at);
    await page.click(W + '[data-offer="mount:mosslight_elk"]');
    await page.waitForTimeout(500);
    await shot(page, 'shop-iron-mount-picked-' + viewport.width);
    await act('buy');
    await page.waitForTimeout(250);
    const q = await foot();
    await shot(page, 'shop-iron-mount-ask-' + viewport.width);
    if (!/^Buy Mosslight Elk for 6,000,000 gp\?/.test(q.says) || !q.seen || bought().length) fails.push('SI-6 Buy' + at + ' asked ' + JSON.stringify(q) + ' and sent ' + bought().length);
    else {
      await act('confirm-no');
      await page.waitForTimeout(250);
      if (bought().length) fails.push('SI-6 Cancel bought it' + at);
      await act('buy');
      await page.waitForTimeout(250);
      await act('confirm-yes');
      await wait(page, (w) => /Equipped/.test(document.querySelector(w + '.sp-foot').textContent), W, 4000);
      const b = bought().map((c) => c.body), after = await foot();
      if (b.length !== 1 || b[0].p_mount !== 'mosslight_elk' || b[0].p_price !== 6000000) fails.push('SI-6 the yes sent ' + JSON.stringify(b) + at);
      if (after.buy || !/^Equipped/.test(after.says) || !/Mosslight Elk bought for 6,000,000 gp/.test(after.says)) fails.push('SI-6 after the purchase the counter' + at + ' reads ' + JSON.stringify(after));
      await shot(page, 'shop-iron-mount-bought-' + viewport.width);
    }
    if (errors.length) fails.push('SI-6 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
}

/* In the page: what the shelves' list gave up of its own height to end on a whole row, against one row of wares and a shelf's name */
const SPARE = (w) => {
  const box = document.querySelector(w + '.sp-case'), h = box.offsetHeight, was = box.style.maxHeight;
  box.style.maxHeight = '';
  const full = box.offsetHeight;
  box.style.maxHeight = was;
  return { spare: full - h, row: box.querySelector('.sp-ware').offsetHeight + box.querySelector('.sp-head').offsetHeight, more: box.scrollHeight > h + 1, shelves: box.querySelectorAll('.sp-shelf').length };
};

/* a party of four on a day with no hunting time bought: each hero's own price, as hr_state_of quotes it (1090-party-hunting-blocks.sql) */
const SEATS = [['Aldric', 40], ['Maela', 38], ['Corwin', 36], ['Isolde', 34]].map(([name, level], slot) => ({ slot, name, level, n: 1, price: blockPrice({ kind: 'hunt', level, n: 1 }) }));
const sum = (n) => SEATS.reduce((s, h) => s + blockPrice({ kind: 'hunt', level: h.level, n }), 0);
const served = (e) => {
  account(e);
  e.gold = 900000;
  e.inventory = Object.assign({}, e.inventory, { iron_helm: 2, iron_boots: 2, iron_belt: 1, copper_ring: 2, bronze_helm: 1, bronze_sword: 3 });
  e.shop.bids = Object.assign({}, e.shop.bids, { iron_helm: 40, iron_boots: 30, iron_belt: 20, copper_ring: 90, bronze_helm: 9, bronze_sword: 12 });
  e.shop.store = { limit: 20000, left: 20000, goods: ['iron_bar'] };
  e.pieces = { pieces: [], sell_left: 0 };   // an account with no Rare: the server works out no count for it
  e.time_blocks = { hunt: { available: true, why: null, block_ms: 7200000, price: sum(1), n: 1, bought: 0, per_day: 2, level: 40, party: true, heroes: SEATS, skipped: [], auto: null } };
};
/* a panel as it is read: its words, whether it scrolls, and any row whose words are cut */
const PANEL = (w) => {
  const pan = document.querySelector(w + '.sp-pan'), foot = document.querySelector(w + '.sp-foot'), win = pan.closest('.hs-win').getBoundingClientRect();
  return { covers: Array.from(pan.querySelectorAll('.sp-covers > .sp-hero')).map((e) => e.innerText.replace(/\s+/g, ' ')), says: pan.innerText, foot: foot.innerText, footSeen: foot.getBoundingClientRect().bottom <= win.bottom, unseen: Array.from(pan.querySelectorAll('.ik-row, .sp-hero, .hh-seg, .sp-line, .sp-acts button')).filter((e) => e.getBoundingClientRect().bottom > pan.getBoundingClientRect().bottom + 1).map((e) => e.textContent),
    cut: Array.from(pan.querySelectorAll('.ik-row > *, .sp-covers b')).filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent) };
};
const gp = (n) => n.toLocaleString('en-US') + ' gp';
async function mateSaltsRule(open, shot, fails) {
  let moved = false;
  const { ctx, page, s, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: (e) => { account(e); e.account = Object.assign({}, e.account, { max_concurrent: 4 }); }, names: { 0: 'Corin', 1: 'Tansy' }, each: (e, slot) => {
    e.gold = 90000; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, gold: 90000, gold_v: 9 });
    for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
    e.equipment = Object.assign({}, e.equipment, { weapon: 'steel_sword' });
    e.temper_steps = { weapon: { rank: 0, cap: 2, seated: false, item_level: 41, next_at: null, quote: { rank: 1, fee: 900, kits: 6, kit: 'temper_salts', kits_owed: false } } };
    e.inventory = slot === 1 && !moved ? { temper_salts: 9 } : {};
    e.bank = moved ? { temper_salts: 9 } : {};
  } });
  if (!up || !(await openShop(page))) fails.push('SI-19 the Shop did not open');
  else {
    s.answer = { hr_bank_move_many: () => { moved = true; return { ok: true, count: 1 }; } };
    await tab(page, 'services');
    await page.click(W + '[data-hs-act="svc"][data-svc="temper"]');
    await page.waitForTimeout(250);
    const foot = () => page.$eval(W + '.sp-foot', (e) => e.innerText.replace(/\s+/g, ' ')), was = await foot();
    await shot(page, 'si19-temper-held');
    if (!/Held by Tansy Tempering Salts ×9 Move to Storage/i.test(was) || !(await page.$(W + '.sp-foot [data-hs-act="temper"]:disabled'))) fails.push('SI-19 with the salts in Tansy\'s bag the foot reads ' + JSON.stringify(was));
    else {
      await page.click(W + '[data-hs-act="held-fetch"]');
      const ok = await wait(page, (q) => { const b = document.querySelector(q); return !!b && !b.disabled; }, W + '.sp-foot [data-hs-act="temper"]', 6000), sent = s.calls.filter((c) => c.name === 'hr_bank_move_many').map((c) => c.body), now = await foot();
      if (sent.length !== 1 || sent[0].p_slot !== 1 || JSON.stringify(sent[0].p_items) !== '[{"item":"temper_salts","dir":"deposit"}]') fails.push('SI-19 the press sent ' + JSON.stringify(sent) + ', want Tansy\'s salts to Storage, once');
      if (!ok || /Tansy/.test(now)) fails.push('SI-19 with the salts in Storage the foot reads ' + JSON.stringify(now));
    }
  }
  await ctx.close();
}
async function serviceRules(open, shot, fails, runs) {
  for (const viewport of [{ width: 1366, height: 768 }, { width: 1911, height: 936 }]) {
    const at = ' at ' + viewport.width, { ctx, page, errors, up } = await open({ viewport, before: iron, mutateEnv: served });
    if (!up || !(await openShop(page))) { fails.push('SI-9 the Shop did not open' + at); await ctx.close(); continue; }
    if (runs('SI-9')) {
      await tab(page, 'services');
      await page.click(W + '[data-hs-act="svc"][data-svc="stam"]');
      await page.waitForTimeout(250);
      const r = await page.evaluate(PANEL, W);
      await shot(page, 'si9-stam-' + viewport.width);
      if (r.covers.length !== 4 || SEATS.some((h, i) => !r.covers[i].includes(h.name) || !r.covers[i].endsWith(gp(h.price)))) fails.push('SI-9 the heroes covered' + at + ' read ' + JSON.stringify(r.covers));
      if (!r.says.includes(gp(sum(1))) || !r.says.includes(gp(sum(2)))) fails.push('SI-9 the total ' + gp(sum(1)) + ' or the next purchase ' + gp(sum(2)) + ' is missing' + at + ': ' + r.says.replace(/\n+/g, ' | '));
      if (!/Resets In\s+(\d+h( \d+m)?|\d+m)/.test(r.says) || /\d:\d\d|\b[AP]M\b/.test(r.says)) fails.push('SI-9 the reset is not a length' + at + ': ' + r.says.replace(/\n+/g, ' | '));
      if (r.unseen.length || r.cut.length) fails.push('SI-9 Extra Hunting Time is cut' + at + ': ' + JSON.stringify([r.unseen, r.cut]));
      await page.click(W + '[data-hs-act="svc"][data-svc="temper"]');
      await page.waitForTimeout(250);
      const q = await page.evaluate(PANEL, W);
      await shot(page, 'si9-temper-' + viewport.width);
      if (q.unseen.length || q.cut.length) fails.push('SI-9 Tempering is cut' + at + ': ' + JSON.stringify([q.unseen, q.cut]));
    }
    if (runs('SI-10')) {
      await tab(page, 'sell');
      const r = await page.evaluate(PANEL, W);
      await shot(page, 'si10-' + viewport.width);
      if (!/Sales Left Today[\s\S]*Town Goods\s+20,000 gp[\s\S]*Resets In\s+\d/i.test(r.foot) || !r.footSeen) fails.push('SI-10 today\'s limits' + at + ' read ' + JSON.stringify(r.foot));
      if (/Rares/i.test(r.foot)) fails.push('SI-10 a hero with no Rare is told how many it may still sell' + at + ': ' + JSON.stringify(r.foot));
      if (!/Sell Spare Gear/i.test(r.foot) || r.unseen.length) fails.push('SI-10 CONTROL: the spare gear' + at + ' reads ' + JSON.stringify([r.unseen, r.says, r.foot]));
    }
    if (errors.length) fails.push('SI-9 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
}

/* SI-18: a sword and shield hero in mithril at Level 31, its helmet slot bare. Three Rares are worth a try, the rest are for nobody or spoken for */
const PID = (n) => '66666666-6666-4666-8666-' + String(n).padStart(12, '0');
const rareRow = (n, base, sell, o = {}) => ({ id: PID(n), base, slot: ITEMS[base].slot, rarity: 'rare', traits: [{ id: 'banked_coals', rank: 1 }], il: 13, worn: null, escrow: null, sell, ...o });
const RARES = [rareRow(1, 'iron_helm', 700), rareRow(2, 'iron_helm', 700), rareRow(3, 'iron_helm', 700), rareRow(4, 'bronze_platelegs', 300), rareRow(5, 'bronze_platelegs', 300), rareRow(6, 'bronze_boots', 250),
  rareRow(7, 'bronze_boots', 260, { locked: true }), rareRow(8, 'bronze_platelegs', 9000, { rarity: 'signature', signature: 'cairn_belt', traits: [] }), rareRow(9, 'bronze_boots', 2000, { rarity: 'very_rare' }), rareRow(10, 'bronze_boots', 240), rareRow(11, 'rune_platebody', 8000)];
const collector = (left, wide) => (e) => {
  account(e); e.hero_slots = [0];
  e.equipment = { weapon: 'steel_sword', shield: 'steel_shield', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots' };
  e.inventory = {}; e.hunt_presets = [{ preset: 0, name: 'Mill', gear: {}, pieces: { boots: PID(10) } }];
  e.pieces = { pieces: RARES.concat(wide ? Array.from({ length: 30 }, (_, i) => rareRow(20 + i, 'bronze_platelegs', 310 + i)) : []), sell_left: left, give_left: 3 };
};
/* the page reads its heroes again, as it does when the server has news of them */
const reread = async (page) => {
  await page.evaluate(async () => {
    const { CharacterSession: C } = await import('/src/session/character-session.js' + new URL(document.querySelector('script[src*="boot.js"]').src).search), had = C.prototype.read, seen = new Set();
    C.prototype.read = function (k) { seen.add(this); return had.call(this, k); };
    window.dispatchEvent(new Event('resize')); await new Promise((ok) => setTimeout(ok, 1500));
    C.prototype.read = had;
    if (!seen.size) throw new Error('no hero was read');
    await Promise.all([...seen].map((cs) => cs.load()));
  });
  await page.waitForTimeout(400);
};
async function manyRares(open, shot, fails) {
  const sq = (n) => W + '[data-good="piece:' + PID(n) + '"]', act = (a) => W + '[data-hs-act="' + a + '"]';
  const look = (page) => page.evaluate((w) => { const q = (x) => document.querySelector(w + x), say = (e) => (e ? e.innerText.replace(/\s+/g, ' ').trim() : '');
    return { on: [...document.querySelectorAll(w + '.sp-lot > [aria-pressed="true"]')].map((e) => Number(e.getAttribute('data-good').slice(-12))).join(), tags: [...document.querySelectorAll(w + '.sp-lot')].map(say).join(' | '), pan: say(q('.sp-pan')), foot: say(q('.sp-foot')) }; }, W);
  {
    const { ctx, page, errors, s, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: collector(40) });
    const go = async (q, o) => { await page.click(q, o); await page.waitForTimeout(150); };
    if (!up || !(await openShop(page))) fails.push('SI-18 the Shop did not open');
    else {
      await tab(page, 'sell');
      s.answer = { hr_piece_sell_many: (b) => { s.env.pieces = Object.assign({}, s.env.pieces, { pieces: s.env.pieces.pieces.filter((p) => !b.p_pieces.includes(p.id)), sell_left: s.env.pieces.sell_left - b.p_pieces.length }); return Object.assign({ ok: true }, s.next()); } };
      const asks = () => sent(s, 'hr_piece_sell_many').map((c) => c.body.p_pieces.map((id, i) => Number(id.slice(-12)) + ':' + c.body.p_gold[i]).join()).join(' | ');
      const r0 = await look(page);
      if (!/×3 2,100 gp/.test(r0.tags) || !/×2 600 gp/.test(r0.tags)) fails.push('SI-18 the squares read ' + r0.tags);
      await shot(page, 'si18-start');
      await go(act('pick-rares'));
      const r1 = await look(page);
      if (r1.on !== '1,4,6' || !/Quantity 5 Shop Pays 2,250 gp Rare Sales Left Today 40/i.test(r1.foot) || !/2\/3/.test(r1.tags) || asks()) fails.push('SI-18 Select Spare Rares picked ' + JSON.stringify([r1.on, r1.foot, r1.tags, asks()]));
      await shot(page, 'si18-spare');
      await go(sq(4)); await go(sq(7)); await go(sq(8));
      const r2 = await look(page);
      if (r2.on !== '1,6,8') fails.push('SI-18 a square taken out, a locked one and a Signature pressed: picked ' + r2.on);
      await go(act('sell-rares'));
      const q = await look(page);
      if (!/^Sell 1 Signature, 3 Rares for 10,650 gp\?/.test(q.foot) || /Buy Back/.test(q.foot)) fails.push('SI-18 the question reads ' + JSON.stringify(q.foot));
      await shot(page, 'si18-ask');
      await go(act('confirm-no'));
      if (asks()) fails.push('SI-18 Cancel sold ' + asks());
      await go(sq(8)); await go(act('sell-rares')); await go(act('confirm-yes')); await page.waitForTimeout(500);
      const r3 = await look(page);
      if (!/^(\d+:700,){2}6:250$/.test(asks()) || r3.on || !/Sold for 1,650 gp/.test(r3.foot)) fails.push('SI-18 the yes sent ' + asks() + ' and left ' + JSON.stringify([r3.on, r3.foot]));
      /* two alike left in one square: opened as one thing, sold by the amount */
      await go(sq(4)); await go(act('amt') + '[data-n="2"]'); await go(act('sell-piece'));
      const r4 = await look(page);
      if (!/^Sell 2 Rares for 600 gp\?/.test(r4.foot)) fails.push('SI-18 two of one square ask ' + JSON.stringify(r4.foot));
      await go(act('confirm-no'));
      /* a price the server moves under the question: it is asked again, never sold at a price nobody read (one Rare, and several) */
      const sent0 = asks() + sent(s, 'hr_piece_sell').length;
      for (const [n, from, to] of [['2', 600, 200], ['1', 200, 150]]) {
        await go(act('amt') + '[data-n="' + n + '"]'); await go(act('sell-piece'));
        const was = (await look(page)).foot;
        s.env.pieces = { ...s.env.pieces, pieces: s.env.pieces.pieces.map((p) => ([PID(4), PID(5)].includes(p.id) ? { ...p, sell: to } : p)) };
        await reread(page);
        const now = (await look(page)).foot, yes = await page.$(act('confirm-yes'));
        if (yes) await yes.click();
        await page.waitForTimeout(300);
        const last = asks() + sent(s, 'hr_piece_sell').length;
        if (!was.includes('for ' + from + ' gp?')) fails.push('SI-18 CONTROL: ' + n + ' of the square ask ' + JSON.stringify(was));
        if (yes || last !== sent0) fails.push('SI-18 the price moved from ' + from + ' to ' + to + ' gp under the question and it stands: ' + JSON.stringify([now, last]));
      }
      /* Ctrl starts it, Shift takes the range and never the locked one */
      await go(act('back')); await go(sq(4), { modifiers: ['Control'] }); await go(sq(10), { modifiers: ['Shift'] });
      const r5 = await look(page);
      if (r5.on !== '4,8,9,10') fails.push('SI-18 Ctrl then Shift picked ' + r5.on);
      if (errors.length) fails.push('SI-18 console errors: ' + errors.slice(0, 2).join(' | '));
    }
    await ctx.close();
  }
  {
    /* a new tab opens one hero: the Shop opens the rest, for nothing is spare until each one's gear is known (played 2026-12-27: Select Rares stood for good) */
    const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: (e) => { collector(40)(e); e.hero_slots = [0, 1]; } });
    /* as a tab that had only the first hero open comes back */
    if (up) await page.evaluate((uid) => window.HearthriseStorage.session.set('hr-open', JSON.stringify({ uid, slots: [0], viewed: 0 })), UID);
    if (!up || !(await reloadAndPlay(page)) || !(await openShop(page))) fails.push('SI-18 the Shop did not open for two heroes');
    else {
      const opened = () => page.evaluate(() => { const k = Object.keys(sessionStorage).find((x) => x.endsWith('hr-open')); return k ? JSON.parse(sessionStorage.getItem(k)).slots.length : 0; }), before = await opened();
      await tab(page, 'sell');
      if (!(await wait(page, (q) => { const b = document.querySelector(q); return !!b && /^Select Spare Rares \(\d+\)$/.test(b.textContent); }, act('pick-rares'), 5000))) fails.push('SI-18 with a hero not opened yet the press reads ' + JSON.stringify((await look(page)).foot));
      const after = await opened();
      if (before !== 1 || after !== 2) fails.push('SI-18 CONTROL: ' + before + ' heroes were open before the Sell page asked, and ' + after + ' after');
    }
    await ctx.close();
  }
  for (const lang of ['en', 'pt-BR', 'pl-PL']) {
    const { ctx, page, up } = await open({ viewport: { width: 1366, height: 641 }, before: async (p) => { await iron(p); if (lang !== 'en') await p.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, shippedFonts: true, mutateEnv: collector(20, true) });
    if (!up || !(await openShop(page))) fails.push('SI-18 the Shop did not open ' + lang);
    else {
      const cut = () => page.evaluate((w) => { const win = document.querySelector(w.trim()).getBoundingClientRect(), out = [];
        for (const e of document.querySelectorAll(w + '.sp-foot button, ' + w + '.sp-foot .ik-row')) { const b = e.getBoundingClientRect(); if (b.bottom > win.bottom + 1 || b.right > win.right + 1 || e.scrollWidth > e.clientWidth + 1) out.push(e.textContent); }
        const l = document.querySelector(w + '.sp-pan'); return out.concat(l.clientHeight < 40 ? ['list ' + l.clientHeight] : []); }, W);
      await tab(page, 'sell');
      const a = await cut(); await shot(page, 'si18-low-start-' + lang);
      await page.click(act('pick-rares')); await page.waitForTimeout(200);
      const b = await cut(), r = await look(page); await shot(page, 'si18-low-' + lang);
      if (a.length || b.length) fails.push('SI-18 cut at 1366x641 ' + lang + ': ' + JSON.stringify([a, b]));
      if (lang === 'en' && !/Quantity 20 of 35 .*Over the Daily Limit 15 .*Sell 20 for/i.test(r.foot)) fails.push('SI-18 more than the day has left reads ' + JSON.stringify(r.foot));
      await page.click(act('sell-rares')); await page.waitForTimeout(200);
      const c = await cut(), ask = (await look(page)).foot; await shot(page, 'si18-low-ask-' + lang);
      if (c.length || !new RegExp({ en: 'keeps only the last 10 items sold, for 1 hour', 'pt-BR': 'apenas os últimos 10 itens vendidos', 'pl-PL': 'tylko 10 ostatnio sprzedanych przedmiotów' }[lang]).test(ask)) fails.push('SI-18 twenty at once ask, ' + lang + ': ' + JSON.stringify([c, ask]));
    }
    await ctx.close();
  }
}

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    if (runs('SI-1')) for (const viewport of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      const at = ' at ' + viewport.width + 'x' + viewport.height, { ctx, page, errors, up } = await open({ viewport, before: iron, mutateEnv: account });
      if (!up || !(await openShop(page))) fails.push('SI-1 the Shop did not open' + at);
      else {
        await shot(page, 'shop-iron-' + viewport.width);
        await page.click(W + ROW);
        await page.waitForTimeout(300);
        const r = await page.evaluate(LOOK, W);
        await shot(page, 'shop-iron-picked-' + viewport.width);
        if (!r || r.wares < 3 || !r.fits.length || r.fits.some((f) => !f.said) || r.fits.some((f) => !f.seen) || !r.buy) fails.push('SI-1 the picked piece' + at + ' reads ' + JSON.stringify(r));
        for (const name of ['sell', 'wardrobe', 'services']) { await tab(page, name); await shot(page, 'shop-iron-' + name + '-' + viewport.width); }
      }
      if (errors.length) fails.push('SI-1 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('SI-14')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 641 }, before: iron, shippedFonts: true, mutateEnv: inHunt((e) => { kitted(e); e.hero_slots = [0, 1, 2, 3]; }) });
      if (!up || !(await openShop(page))) fails.push('SI-14 the Shop did not open');
      else {
        /* the counter in a small laptop's hunt: every hero's upgrades, and on Sell the press that sells */
        const seen = (q) => page.evaluate(([w, s]) => { const v = document.querySelector(w + '.sp-pan').getBoundingClientRect(), win = document.querySelector(w).getBoundingClientRect(); return [...document.querySelectorAll(w + s)].map((e) => { const b = e.getBoundingClientRect(), box = e.closest('.sp-pan') ? v : win; return b.height > 8 && b.top >= box.top - 1 && b.bottom <= box.bottom + 1; }); }, [W, q]);
        const rows = await seen('.sp-pu');
        await shot(page, 'shop-iron-laptop');
        await tab(page, 'sell');
        const sell = await seen('[data-hs-act="sell-spare"]');
        await shot(page, 'shop-iron-laptop-sell');
        if (rows.length !== 4 || rows.includes(false) || !sell.length || sell.includes(false)) fails.push('SI-14 the counter at 1366x641 in a hunt reads ' + JSON.stringify([rows, sell]));
      }
      await ctx.close();
    }
    if (runs('SI-20')) for (const lang of ['en', 'pt-BR', 'pl-PL']) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: async (p) => { await iron(p); if (lang !== 'en') await p.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, shippedFonts: true, mutateEnv: (e) => { account(e); e.hero_slots = [0]; e.gold = 900; const at = FIRST_STEPS.findIndex((q) => q.id === 'gear'); e.quests = { claimed: FIRST_STEPS.slice(0, at).map((q) => q.id), open: [{ id: 'gear', at: '2026-12-01T00:00:00Z', goals: [{ need: 1, have: 0 }], done: false, gives: [] }] }; } });
      if (!up || !(await openShop(page))) fails.push('SI-20 the Shop did not open ' + lang);
      else {
        await page.waitForTimeout(400);
        await shot(page, 'si20-depths-' + lang);
        const d = await page.evaluate((w) => { const pan = document.querySelector(w + '.sp-pan'), box = pan.querySelector('.st-deep'); if (!box) return null; const p = pan.getBoundingClientRect(), cells = [...box.querySelectorAll('.ik-sec, th, td')].filter((c) => c.textContent);
          const of = (c) => { const g = document.createRange(); g.selectNodeContents(c); return g.getBoundingClientRect(); }; return { cells: cells.length, cut: cells.filter((c) => { const r = of(c); return r.left < p.left - 1 || r.right > p.right + 1 || r.top < p.top - 1 || r.bottom > p.bottom + 1 || r.height > 24; }).map((c) => c.textContent), panel: [p.width, p.height].map(Math.round), table: Math.round(box.querySelector('table').getBoundingClientRect().width) }; }, W);
        if (!d || d.cells !== 21 || d.cut.length) fails.push('SI-20 what a kill pays in ' + lang + ' reads ' + JSON.stringify(d));
      }
      await ctx.close();
    }
    if (runs('SI-15')) for (const lang of ['en', 'pt-BR', 'pl-PL']) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 641 }, before: async (p) => { await iron(p); if (lang !== 'en') await p.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, shippedFonts: true, mutateEnv: inHunt(served) });
      if (!up || !(await openShop(page))) fails.push('SI-15 the Shop did not open ' + lang);
      else {
        await tab(page, 'services');
        await page.waitForTimeout(400);
        const look = () => page.evaluate((w) => {
          const all = (s) => [...document.querySelectorAll(w + s)], box = (e) => e.getBoundingClientRect(), v = box(document.querySelector(w + '.sp-pan')), win = box(document.querySelector(w.trim()));
          const rooms = all('.sp-niche'), cut = all('.sp-niche-b > *').filter((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(), n = box(e.closest('.sp-niche')); return b.left < n.left || b.right > n.right || b.top < n.top || b.bottom > n.bottom + 1; }).map((e) => e.textContent);
          const press = all('.sp-acts button').map(box);
          return { lines: new Set(rooms.map((e) => Math.round(box(e).top))).size, high: Math.round(box(rooms[0]).height), cut, heroes: all('.sp-hero').filter((e) => box(e).top >= v.top - 1 && box(e).bottom <= v.bottom + 1 && box(e.lastElementChild).right <= v.right + 1).length, press: press.length === 1 && press[0].bottom <= win.bottom };
        }, W);
        const r = await look();
        await shot(page, 'shop-iron-laptop-services-' + lang);
        if (r.lines !== 1 || r.high > 60 || r.cut.length || r.heroes !== 4 || !r.press) fails.push('SI-15 Services at 1366x641 in a hunt ' + lang + ' reads ' + JSON.stringify(r));
        if (lang === 'en') {
          await page.setViewportSize({ width: 1366, height: 768 });
          await page.evaluate(() => { for (const b of document.querySelectorAll('.hb-bar button')) if (['Abilities', 'Combat Rules'].includes(b.textContent.trim())) b.click(); });
          await page.waitForTimeout(700);
          const big = await look();
          if (big.lines !== 2) fails.push('SI-15 at 1366x768 with both rows open the rooms are tabs: ' + JSON.stringify(big));
        }
      }
      await ctx.close();
    }
    if (runs('SI-13')) for (const viewport of [{ width: 1920, height: 1080 }, { width: 1911, height: 936 }]) {
      const at = ' at ' + viewport.width + 'x' + viewport.height, plate = W + '.sp-ware[data-item="banded_platebody"]';
      const { ctx, page, up } = await open({ viewport, before: iron, mutateEnv: robed });
      if (!up || !(await openShop(page)) || !(await wait(page, (q) => !!document.querySelector(q), plate, 6000))) fails.push('SI-13 the Shop did not open' + at);
      else {
        await page.click(plate);
        const four = await wait(page, (w) => document.querySelectorAll(w + '.sp-fit').length === 4, W, 9000);
        await page.waitForTimeout(300);
        const r = await page.evaluate(LOOK, W);
        await shot(page, 'shop-iron-four-' + viewport.width);
        /* a Trade-off's one word is the press over both items (owner 2026-12-25), and it never picks who the purchase goes to */
        await page.click(W + '.sp-fit-row:nth-child(2) [data-hs-act="pair"]'); await page.waitForTimeout(500);
        const pair = await page.evaluate((w) => ({ heads: [...document.querySelectorAll('.pv-over .pv-head b')].map((e) => e.textContent), lit: [...document.querySelectorAll(w + '.sp-fit')].findIndex((e) => e.getAttribute('aria-pressed') === 'true'), words: document.querySelector(w + '.sp-fits').textContent }), W);
        if (pair.heads.length !== 2 || pair.heads[1] !== 'Banded Platebody' || pair.lit !== 0 || /Trade-off/i.test(pair.words)) fails.push('SI-13 Compare at the counter' + at + ' reads ' + JSON.stringify(pair));
        await page.keyboard.press('Escape');
        if (!four || !r || r.fits.length !== 4 || r.fits.some((f) => !f.said || !f.seen) || !r.buy) fails.push('SI-13 the four comparisons' + at + ' read ' + JSON.stringify(r));
      }
      await ctx.close();
    }
    /* `late`: the game's own faces come after the Shop is open, as on a first visit over a slow line; the shelves were measured in the stand-in face until then */
    if (runs('SI-16')) for (const [lang, width, late] of [['en', 1920], ['en', 2560], ['pt-BR', 1920], ['pl-PL', 1920], ['pt-BR', 1920, true]]) {
      const at = ' at ' + width + 'x911 in a hunt ' + lang + (late ? ' with its faces late' : '');
      let go; const facesGo = new Promise((r) => { go = r; });
      const { ctx, page, up } = await open({ viewport: { width, height: 911 }, residue: { hudFolds: { 'hb.second': true } }, mutateEnv: inHunt(stalled), shippedFonts: true,
        before: async (pg) => { await iron(pg); if (lang !== 'en') await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang);
          if (late) await pg.route('**/*.woff2', async (r) => { await facesGo; await r.continue(); }); } });
      if (!up || !(await openShop(page))) fails.push('SI-16 the Shop did not open' + at);
      else {
        await page.waitForTimeout(700);
        go();
        let r = await page.evaluate(WIDE, W);
        for (let i = 0; i < 12 && r.seen < 16; i++) { await page.waitForTimeout(500); r = await page.evaluate(WIDE, W); }   // a busy runner lays the long names out later than 0.7 s (run 52004852527); a shelf that stays short is still red
        await shot(page, 'si16-' + width + '-' + lang);
        if (r.seen < 16 || r.cut.length || r.gap < 16 || !r.oneLine || !r.gold) fails.push('SI-16 the shelves' + at + ' read ' + JSON.stringify(r));
        if (lang === 'pt-BR' && !r.wide) fails.push('SI-16 CONTROL: no name takes two boards' + at);
        await page.click(W + ROW); await page.waitForTimeout(400);
        const p = await page.evaluate(LOOK, W);
        if (!p || p.fits.length !== 4 || p.fits.some((f) => !f.seen) || !p.buy) fails.push('SI-16 the picked piece' + at + ' reads ' + JSON.stringify(p));
        await tab(page, 'services');
        const rooms = await page.evaluate((w) => [...document.querySelectorAll(w + '.sp-niche')].map((e) => Math.round(e.getBoundingClientRect().width)), W);
        if (rooms.length !== 4 || rooms.some((n) => n > 408)) fails.push('SI-16 a room stands wider than its drawing' + at + ': ' + rooms.join());
      }
      await ctx.close();
    }
    if (runs('SI-12')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: account });
      const on = () => page.$eval(W + '.sp-sign[aria-selected="true"]', (e) => e.getAttribute('data-tab')).catch(() => null);
      if (!up || !(await openWin(page, 'r', 'shop')) || !(await wait(page, (q) => !!document.querySelector(q + '.sp-sign'), W, 8000)) || await on() !== 'services') fails.push('SI-12 CONTROL: R did not open Services but ' + await on());
      else if (!(await openShop(page)) || await on() !== 'buy') fails.push('SI-12 V after R opened ' + await on());
      await ctx.close();
    }
    if (runs('SI-2', 'SI-3', 'SI-4', 'SI-11')) {
      const { ctx, page, errors, s, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: account });
      if (!up || !(await openShop(page))) fails.push('SI-2 CONTROL: the Shop did not open');
      else {
        if (runs('SI-2')) {
          await page.click(W + ROW);
          await page.waitForTimeout(250);
          const lit = (await page.evaluate(LOOK, W)).fits.find((f) => f.lit);
          if (buys(s).length) fails.push('SI-2 picking a ware sent ' + JSON.stringify(buys(s)));
          /* two of it cost twice as much everywhere the counter says a price: the Total, what is left, and the press */
          const priced = async (n) => { await page.click(W + '.sp-qty [data-n="' + n + '"]'); await page.waitForTimeout(200);
            return page.evaluate((w) => { const t = document.querySelector(w + '.sp-foot').innerText.replace(/\s+/g, ' '), g = (r) => Number(((r.exec(t) || [])[1] || 'NaN').replace(/,/g, ''));
              return [g(/Total ([\d,]+) gp/i), g(/Gold Left ([\d,]+) gp/i), Number((/([\d,]+) gp/.exec(document.querySelector(w + '[data-hs-act="buy"]').textContent) || [])[1].replace(/,/g, ''))]; }, W); };
          const two = await priced(2), one = await priced(1);
          if (one.join() !== [390, one[1], 390].join() || two.join() !== [780, one[1] - 390, 780].join()) fails.push('SI-2 the Total, what is left and the press read ' + JSON.stringify({ one, two }) + ' for one and two at 390 gp');
          await page.click(W + '[data-hs-act="buy"]');
          await wait(page, () => false, null, 500);
          const b = buys(s);
          if (b.length !== 1 || b[0].verb !== 'shop_buy' || !/"gear\.banded_signet"/.test(b[0].p) || !/390/.test(b[0].p) || !lit || !new RegExp('"slot":' + lit.slot + '\\b').test(b[0].p)) fails.push('SI-2 Buy sent ' + JSON.stringify(b) + ' with hero ' + JSON.stringify(lit) + ' lit');
          /* the bag had no space: the answer names what went to Storage (2346-shop-to-storage.sql), and so does the line; else it says nothing of it */
          for (const stored of [null, { banded_signet: 1 }]) {
            const n = buys(s).length;
            s.answer = { 'hr-accrue': (m) => Object.assign({ ok: true, accrued: true, verb: m.verb }, s.next(), m.verb === 'shop_buy' ? { receipt: { offer: m.offer, qty: 1, gold: -390 } } : null, stored && m.verb === 'shop_buy' ? { stored } : null) };
            await page.click(W + '[data-hs-act="buy"]');
            await wait(page, (x) => /bought for/.test(document.querySelector(x).textContent), W + '.sp-foot', 5000);
            const says = await page.$eval(W + '.sp-foot', (e) => e.textContent);
            if (buys(s).length !== n + 1 || !/Banded Signet bought for 390 gp\./.test(says) || /Sent to Storage\./.test(says) !== !!stored) fails.push('SI-2 a purchase ' + (stored ? 'sent to Storage' : 'in the bag') + ' reads ' + JSON.stringify(says));
            await page.waitForTimeout(300);
          }
          if (shot) await shot(page, 'shop-iron-stored');
          s.answer = null;
        }
        if (runs('SI-3', 'SI-11')) {
          await tab(page, 'sell');
          const n = buys(s).length, act = (a) => page.click(W + '.sp-counter [data-hs-act="' + a + '"]'), pick = async (id) => { await page.click(W + '[data-hs-act="good"][data-item="' + id + '"]'); await page.waitForTimeout(200); };
          await pick('iron_sword');
          await act('sell');
          await page.waitForTimeout(200);
          const q = await page.$eval(W + '.sp-foot', (e) => e.textContent);
          if (!/Sell Iron Sword for 70 gp\?/.test(q) || buys(s).length !== n) fails.push('SI-3 a gear sale asked ' + JSON.stringify(q) + ' and sent ' + (buys(s).length - n));
          else {
            await act('confirm-no');
            await page.waitForTimeout(300);
            if (buys(s).length !== n) fails.push('SI-3 Cancel sold it');
            await act('sell');
            await page.waitForTimeout(200);
            await act('confirm-yes');
            await page.waitForTimeout(400);
            const b = buys(s).slice(n);
            if (b.length !== 1 || !/"iron_sword"/.test(b[0].p)) fails.push('SI-3 the yes sent ' + JSON.stringify(b));
          }
          await wait(page, (w) => !document.querySelector(w + '.sp.is-pending'), W, 4000);
          await pick('cooked_trout');
          const eat = await page.evaluate((w) => document.querySelector(w + '.sp-pan').innerText.replace(/\s+/g, ' '), W);
          if (!new RegExp('Restores Health ' + ITEMS.cooked_trout.heals + '\\b').test(eat)) fails.push('SI-11 a food picked to sell reads ' + JSON.stringify(eat));
          await pick('iron_bar');
          await page.click(W + '.sp-qty [data-n="10"]');
          const m = buys(s).length;
          await act('sell');
          await page.waitForTimeout(400);
          const c = buys(s).slice(m);
          if (c.length !== 1 || !/"iron_bar"/.test(c[0].p) || !/"qty":10\b/.test(c[0].p)) fails.push('SI-3 10 of a plain stack sent ' + JSON.stringify(c));
        }
        if (runs('SI-4')) {
          await tab(page, 'services');
          await page.click(W + '[data-hs-act="svc"][data-svc="bless"]');
          const n = sent(s, 'hr_blessing_buy').length;
          await page.click(W + '.sp-counter [data-hs-act="bless"]');
          await page.waitForTimeout(250);
          const q = await page.$eval(W + '.sp-foot', (e) => e.textContent);
          if (!/^Bless .+ for 110 gp\?/.test(q) || sent(s, 'hr_blessing_buy').length !== n) fails.push('SI-4 a paid blessing asked ' + JSON.stringify(q) + ', sent ' + (sent(s, 'hr_blessing_buy').length - n));
          else {
            await page.click(W + '[data-hs-act="confirm-no"]');
            await page.waitForTimeout(250);
            if (sent(s, 'hr_blessing_buy').length !== n) fails.push('SI-4 Cancel bought it');
          }
        }
      }
      if (errors.length) fails.push('SI-2 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('SI-6')) await mountRules(open, shot, fails);
    if (runs('SI-7')) for (const viewport of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      const at = ' at ' + viewport.width, { ctx, page, up } = await open({ viewport, before: iron, shippedFonts: true, mutateEnv: kitted });
      if (!up || !(await openShop(page)) || !(await wait(page, (w) => !!document.querySelector(w + '.sp-pu .sp-its'), W, 6000))) fails.push('SI-7 the Party Upgrades did not draw' + at);
      else {
        const r = await page.evaluate(CLEAR, W);
        if (r.most < 9) fails.push('SI-7 CONTROL: no hero has more upgrades than its row holds' + at + ' (' + r.most + ')');
        if (!r.names.includes(LONG)) fails.push('SI-7 CONTROL: the long name is not in the list: ' + r.names.join());
        if (r.cut.length) fails.push('SI-7 a hero\'s name is cut or takes three lines' + at + ': ' + r.cut.join());
        if (r.over.length) fails.push('SI-7 an upgrade is drawn over the price' + at + ': ' + r.over.slice(0, 2).join(' | '));
        await shot(page, 'si7-' + viewport.width);
        /* the counter's comparison beside the longest name: what stands in the way is whole, and no number's name is shortened */
        await page.click(W + '[data-item="banded_platebody"]');
        await page.waitForTimeout(300);
        const fit = await page.evaluate((w) => [...document.querySelectorAll(w + '.sp-fit')].map((f) => { const b = f.getBoundingClientRect(), v = (f.querySelector('.sp-v') || f.parentElement.querySelector('[data-hs-act="pair"]')).getBoundingClientRect();
          return { says: f.textContent, cut: [...f.querySelectorAll('.sp-fit-n, .sp-fit-w')].some((e) => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 || r.right > b.right || (r.right > v.left && r.top < v.bottom - 2 && r.bottom > v.top + 2); }) }; }), W);
        const mine = fit.find((f) => f.says.startsWith(LONG));
        if (!mine || !/Requires Level \d+/.test(mine.says)) fails.push('SI-7 CONTROL: the long name\'s row reads ' + JSON.stringify(fit) + at);
        if (fit.some((f) => f.cut)) fails.push('SI-7 the comparison is cut' + at + ': ' + JSON.stringify(fit.filter((f) => f.cut)));
        await shot(page, 'si7b-' + viewport.width);
      }
      await ctx.close();
    }
    if (runs('SI-17')) for (const viewport of [{ width: 955, height: 936 }, { width: 1366, height: 768 }]) {
      const at = ' at ' + viewport.width, bag = { oak_log: 1, raw_shrimp: 1 };
      const { ctx, page, up } = await open({ viewport, before: iron, shippedFonts: true, mutateEnv: kitted, names: { 0: 'Corin', 1: 'Tansy' },
        each: (e, slot) => { e.inventory = slot === 1 ? { ...bag } : {}; e.state = Object.assign({}, e.state, { bank_cap: slot === 1 ? 2 : 100 }); } });
      if (!up || !(await openShop(page)) || !(await wait(page, (w) => !!document.querySelector(w + '.sp-pu .sp-its'), W, 6000))) fails.push('SI-17 the Party Upgrades did not draw' + at);
      else {
        const r = await page.evaluate((w) => { const e = document.querySelector(w + '.sp-full'); return { rows: [...document.querySelectorAll(w + '.sp-pu > b:nth-child(2)')].map((b) => b.textContent), says: e && e.textContent, whole: !!e && e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().height > 8, press: !!document.querySelector(w + '[data-hs-act="outfit"]') }; }, W);
        if (r.rows.join() !== 'Corin' || r.says !== 'Tansy: Bag full' || !r.whole || !r.press) fails.push('SI-17 beside a full bag the Party Upgrades read ' + JSON.stringify(r) + at);
        await shot(page, 'si17-' + viewport.width);
      }
      await ctx.close();
    }
    if (runs('SI-8')) for (const viewport of [{ width: 1366, height: 768 }, { width: 1600, height: 800 }]) {
      const at = ' at ' + viewport.width, { ctx, page, up } = await open({ viewport, before: iron, mutateEnv: shelved });
      if (!up || !(await openShop(page))) fails.push('SI-8 the Shop did not open' + at);
      else {
        await page.waitForTimeout(600);
        const r = await page.evaluate(SPARE, W);
        if (!r.more || r.shelves < 2) fails.push('SI-8 CONTROL: the shelves all fit' + at + ' ' + JSON.stringify(r));
        if (r.spare > r.row) fails.push('SI-8 the shelves leave ' + r.spare + ' px of the window empty' + at + ', a row is ' + r.row);
        await shot(page, 'si8-' + viewport.width);
      }
      await ctx.close();
    }
    if (runs('SI-19')) await mateSaltsRule(open, shot, fails);
    if (runs('SI-18')) await manyRares(open, shot, fails);
    if (runs('SI-9', 'SI-10')) await serviceRules(open, shot, fails, runs);
    if (runs('SI-5')) {
      const { ctx, page, up } = await open({ tablet: true, viewport: { width: 1366, height: 768 }, mutateEnv: account });
      if (!up || !(await openWin(page, 'v', 'shop')) || !(await wait(page, (w) => !!document.querySelector(w + '.hw-shop-list li, ' + w + '[data-hs-act="buy"]'), W, 5000))) fails.push('SI-5 the live window did not open');
      const r = await page.evaluate((w) => ({ sp: document.querySelectorAll('.sp, .sp-ware').length, tabs: document.querySelectorAll(w + '.hw-tab').length, asked: performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /iron-shop|shop-iron|assets\/ui\/iron\/shop/.test(u)) }), W);
      if (r.sp || r.tabs < 4 || r.asked.length) fails.push('SI-5 with the switch off the window is not the live one: ' + JSON.stringify(r));
      await ctx.close();
    }
  });
}

const MUTANTS = [
  ['SI-19 a mate\'s salts are not offered', 'src/shell/windows/shop-iron/services.js', "heldByHtml(holderAmong(ctx, h, [{ item: r.kit, lack: r.kits - r.held }], 'shop'), sc.pending, 'sp-acts') || ", ''],
  ['SI-19 the press does nothing', 'src/shell/windows/shop-iron/services.js', "if (action === 'held-fetch') {", "if (action === 'held-nothing') {"],
  ['SI-18 a Very Rare is called spare', 'src/shell/windows/shop-iron/spare-rares.js', "p.rarity !== 'rare' || p.signature", 'false'],
  ['SI-18 a saved loadout loses its Rare', 'src/shell/windows/shop-iron/spare-rares.js', 'saved.has(p.id) || read', 'read'],
  ['SI-18 no copy is kept for the hero who could wear it', 'src/shell/windows/shop-iron/spare-rares.js', '.length * places', '.length * 0'],
  ['SI-18 the other heroes are never opened', 'src/shell/windows/shop-iron/sell.js', "if (sales.pieces.length) openRest(ctx, 'shop');", ''],
  ['SI-18 a sale of many never says ten can be bought back', 'src/shell/buyback-note.js', 'n > BUYBACK_LINES', 'false'],
  ['SI-2 the Total is one ware\'s price whatever the amount', 'src/shell/windows/shop-iron/counter.js', "[[t('stall.total'), gold(b.total), { tone: 'gold' }], short", "[[t('stall.total'), gold(o.price), { tone: 'gold' }], short"],
  ['SI-18 a Rare whose price moved is sold unasked', 'src/shell/windows/shop-iron/sell.js', 's && !s.why && s.price === c.total ?', 's && !s.why ?'],
  ['SI-18 several whose price moved are sold unasked', 'src/shell/windows/shop-iron/sell-rares.js', ' || list.reduce((n, p) => n + p.sell, 0) !== c.total) return null;', ') return null;'],
  ['SI-18 a locked Rare is picked', 'src/shell/windows/shop-iron/sell-rares.js', 'const open = (stack) => !stack.locked && stack.price !== null;', 'const open = () => true;'],
  ['SI-18 more is sent than the day has left', 'src/shell/windows/shop-iron/sell-rares.js', 'all.slice(0, sales.left)', 'all.slice()'],
  ['SI-18 a plain press opens the square while picking', 'src/shell/windows/shop-iron/sell-rares.js', 'view.rares || ctrl || shift', 'ctrl || shift'],
  ['SI-17 a full bag\'s pieces are offered', 'src/shell/party-outfit.js', 'picks = all.filter((p) => bagTakes(h, p.id));', 'picks = all;'],
  ['SI-13 Compare at the counter opens nothing', 'src/shell/windows/shop-iron.js', 'if (actPair(ctx, action, ev, el)) return false;', ''],
  ['SI-13 the counter says Trade-off', 'src/shell/windows/shop-iron/compare.js', "f.verdict === 'side' ? '' : t(", "false ? '' : t("],
  ['SI-16 the Shop is as narrow as it was', 'src/data/shell-windows.js', "width: 480, object: 'ledger', help: 'windows.help_shop'", "width: 480, ironWidth: 1240, object: 'ledger', help: 'windows.help_shop'"],
  ['SI-16 one long name costs every shelf its wares', 'src/shell/windows/shop-iron/shelves.js', 'const FEW = 8;', 'const FEW = 999;'],
  ['SI-16 what the stand-in face measured is kept', 'src/shell/windows/shop-iron/shelves.js', 'box.spCols = null; if (box.isConnected) again();', ''],
  ['SI-16 a wide Shop leaves black beside the rooms', 'src/styles/iron-shop.css', 'grid-template-columns: 836px minmax(0, 1fr);', 'grid-template-columns: minmax(0, 1fr) 372px;'],
  ['SI-16 the categories keep a line of their own', 'src/styles/iron-shop.css', 'height: 34px; margin: -36px 0 2px;', 'height: 34px; margin: 0 0 2px;'],
  ['SI-15 the rooms take a small laptop\'s Services', 'src/styles/iron-shop.css', '@container sp-services (max-height: 370px)', '@container sp-services (max-height: 1px)'],
  ['SI-15 every laptop loses the rooms\' pictures', 'src/shell/window-fit.js', 'const SQUAT_PX = 700;', 'const SQUAT_PX = 800;'],
  ['SI-15 a hero a line', 'src/styles/iron-shop.css', '.sp-pan:has(> .sp-hero) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));', '.sp-pan:has(> .sp-hero) { display: grid; grid-template-columns: minmax(0, 1fr);'],
  ['SI-20 a name and its number take two lines', 'src/styles/iron-shop.css', '.st-deep :is(th, td) { padding: 1px 8px; font-weight: 400; text-align: right; white-space: nowrap; }', '.st-deep :is(th, td) { display: block; }'],
  ['SI-14 the stall takes a small laptop\'s counter', 'src/shell/windows/shop-iron/parts.js', 'host.clientHeight > 0 && host.clientHeight < LOW_PX', 'false'],
  ['SI-1 the picked counter keeps the tall stall on a short screen', 'src/styles/iron-shop.css', '.sp-counter.is-picked:has(.sp-fit-row:nth-child(3)) .sp-stage { height: calc(52 * var(--m-ap));', '.sp-counter.is-picked:has(.sp-fit-row:nth-child(3)) .sp-stage { height: calc(170 * var(--m-ap));'],
  ['SI-2 a ware is bought as it is picked', 'src/shell/windows/shop-iron.js', "if (action === 'ware') return pick(el.getAttribute('data-offer'), el.getAttribute('data-slot'));", "if (action === 'ware') { pick(el.getAttribute('data-offer')); buyPicked(ctx, st, sc, view, repaint); return true; }"],
  ['SI-2 a purchase sent to Storage says nothing of it', 'src/shell/windows/shop-iron.js', "(r && r.stored ? ' ' + t('town.stored') : '')", "''"],
  ['SI-11 a food on the counter says nothing of what it restores', 'src/shell/windows/shop-iron/sell.js', "(gear ? '' : pairsHtml(", "(true ? '' : pairsHtml("],
  ['SI-4 a paid blessing is bought on one press', 'src/shell/windows/shop-iron/services.js', 'else if (total(want) > 0) ask(', 'else if (false) ask('],
  ['SI-6 a mount is bought on one press', 'src/shell/windows/shop-iron/mounts.js', "if (action === 'buy') { const now", "if (action === 'buy') { buyMount(ctx.account, cs, w.id, w.price); const now"],
  ['SI-6 an owned mount is sold again', 'src/shell/windows/shop-iron/mounts.js', 'if (w.owned) return { pan', 'if (false) return { pan'],
  ['SI-7 a long name keeps the narrow column', 'src/shell/windows/shop-iron/counter.js', 'const NAME_FITS = 7;', 'const NAME_FITS = 99;'],
  ['SI-7 what stands in the way is cut beside a long name', 'src/styles/iron-shop.css', '.sp-fit-w { display: inline-block; max-width: 100%;', '.sp-fit-w { display: inline-block; max-width: 24px; overflow: hidden; white-space: nowrap;'],
  ['SI-7 every upgrade is a socket in the row', 'src/shell/windows/shop-iron/counter.js', 'const UPGRADES_SHOWN = 5;', 'const UPGRADES_SHOWN = 99;'],
  ['SI-13 four heroes keep the tall stall on a large screen', 'src/styles/iron-shop.css', '.sp-counter.is-picked:has(.sp-fit-row:nth-child(3)) .sp-stage { height: calc(52 * var(--m-ap));', '.sp-counter.is-picked:has(.sp-fit-row:nth-child(9)) .sp-stage { height: calc(52 * var(--m-ap));'],
  ['SI-8 a shelf counts as one row', 'src/shell/windows/shop-iron/shelves.js', "const SHELF = 'section';", "const SHELF = 'div';"],
  ['SI-9 the party panel names the sum only', 'src/shell/windows/shop-iron/services.js', "'<b class=\"ik-gold\">' + gold(c.price) + '</b>'", "''"],
  ['SI-10 the limits stand under the spare gear and scroll away', 'src/shell/windows/shop-iron/sell.js', "return { item: null, pan, foot: acts + IK.sec(", "return { item: null, foot: acts, pan: pan + '<div style=\"height:400px\"></div>' + IK.sec("],
  ['SI-10 no Rares reads as none left to sell', 'src/shell/windows/shop-iron/sell.js', "sales.left > 0 || holdsRares(st.cs) ? [[", "sales ? [["],
  ['SI-12 the Shop remembers Services', 'src/shell/windows/shop.js', "if (!want && !root.hasAttribute('data-opened') && st.sc.tab === 'services') st.sc.tab = 'buy';", ''],
  ['SI-5 the new Shop is drawn for everyone', 'src/shell/windows/shop.js', "if (ctx && uiIron(ctx.doc)) return '<div", "if (true) return '<div"],
];

async function main() {
  const g = { guard: 'tests/shop-iron.mjs', green: 'a picked piece, its comparison and its Buy stand in view at both sizes; one purchase a press, for the lit hero; gear sales and paid services ask first; the switch off is the live window',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
