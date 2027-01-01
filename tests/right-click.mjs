#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/right-click.mjs — A RIGHT-CLICK IS THE GAME'S OR NOTHING, ON EVERY SCREEN (Tyler, 2026-12-26: "make right click either do something or nothing
// throughout the entire game").
//
//   node tests/right-click.mjs                 every rule, in the real page on a stub server
//   node tests/right-click.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                            each menu, for the visual gate
//
//   RC-1  the browser's own menu never opens: not on the world, a window's empty ground, a press that is off or the sign-in screen; a text field keeps it
//   RC-2  a Rare in the bag has a menu: Item Details' own presses, with why each that is off is off; Sell asks in Item Details first, and sends nothing
//   RC-3  a worn piece has a menu: Unequip sends the one unequip; an empty equipment square has none
//   RC-4  a stack's menu stands alone: Item Details never opens under it, and shut with nothing pressed leaves what was picked before
//   RC-5  an item in a window with no menu of its own (the Shop) has the item menu: Item Details of one the hero holds, a Rare too, never of one
//         the hero does not; the Shop's own act first; a pick closes it
//   RC-6  a hunting ground and a creature in a window open their page of the Book, and an item a creature drops its own
//   RC-7  a finger held on a ware of the Shop opens the same menu (a tablet, a phone on its side), and the release picks nothing; a tap still picks
//   RC-8  the Shop's open menu answers for what stands there at the press: a shelf drawn again is still sold from, a sold item's menu does nothing; a
//         locked Rare has no Sell
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-74 | A right-click opens the game's own menu or nothing, on every screen
// ci-run: node tests/right-click.mjs
// ci-run: node tools/mutant-gate.mjs node tests/right-click.mjs --mutate
// mutant-anchors: src/app/boot.js src/shell/watch-doors.js src/shell/item-menu.js src/shell/windows/inventory/actions.js src/shell/windows/inventory/item-facts.js src/shell/windows/inventory/item-acts.js src/shell/windows/inventory/item-presses.js src/shell/windows/inventory/thing-menu.js
// ════════════════════════════════════════════════════════════════════════
import { wait, openWin, pageRun, plain, mutate, LEVEL_5_XP } from './_alpha-windows.mjs';

const B = '[data-hs-win="inventory"] ', S = '[data-hs-win="shop"] ', RARE = '44444444-4444-4444-8444-444444444444', LOCKED = '55555555-5555-4555-8555-555555555555';
const iron = (pg) => pg.addInitScript(() => {
  localStorage.setItem('hr-ui-skin', 'iron');
  /* after every handler of the page's: did anything take the browser's menu away? */
  window.__rc = [];
  window.addEventListener('contextmenu', (e) => window.__rc.push(e.defaultPrevented));
});
const town = (e) => {
  for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, bank_cap: 100, level_xp: LEVEL_5_XP * 400 });
  e.pieces = { pieces: [{ id: RARE, base: 'steel_helm', slot: 'helmet', rarity: 'rare', traits: [{ id: 'last_file', rank: 2 }], il: 40, worn: null, escrow: null, sell: 18886 }, { id: LOCKED, base: 'steel_boots', slot: 'feet', rarity: 'rare', traits: [{ id: 'last_file', rank: 2 }], il: 40, worn: null, escrow: null, sell: 9000, locked: true }], sell_left: 20, give_left: 3 };
  e.shop = Object.assign({}, e.shop, { offers: [{ offer: 'gear.banded_signet', item: 'banded_signet', kind: 'gear', price: 180 }] });
};
const right = async (page, q, o) => { await page.click(q, Object.assign({ button: 'right', timeout: 4000 }, o)); await page.waitForTimeout(350); };
const menu = (page) => page.evaluate(() => { const m = document.querySelector('.hw-menu.is-on'); return m && { title: m.querySelector('.hw-menu-title').textContent, all: [...m.querySelectorAll('.hw-mi')].map((b) => b.textContent), off: [...m.querySelectorAll('.hw-mi:disabled')].length }; });
const details = (page) => page.evaluate((b) => { const e = document.querySelector(b + '.iv-item.is-on'); return e ? e.querySelector('.it-title').textContent : ''; }, B);
const tab = async (page, id) => { await page.click(B + '.iv-tabs > [data-cat="' + id + '"]'); await page.waitForTimeout(300); return true; };   // a free Rare stands under Rares, a stack under All
const esc = async (page) => { await page.keyboard.press('Escape'); await page.waitForTimeout(250); };
const pick = async (page, act) => { await page.click('.hw-menu.is-on [data-hs-act="' + act + '"]', { timeout: 3000 }); await page.waitForTimeout(400); };

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    const { ctx, page, s, up } = await open({ viewport: { width: 1440, height: 900 }, before: iron, shippedFonts: true, mutateEnv: town });
    const bag = up && await openWin(page, 'b', 'inventory') && await tab(page, 'rares') && await wait(page, (b) => !!document.querySelector(b + '.hw-pocket[data-piece]'), B);
    if (!bag) { fails.push('RC-1 CONTROL: the Inventory did not open'); await ctx.close(); return; }
    await page.waitForTimeout(500);
    const native = () => page.evaluate(() => window.__rc.splice(0));

    if (runs('RC-2')) {
      await right(page, B + '[data-piece="' + RARE + '"]');
      await shot(page, 'rare');
      const m = await menu(page);
      if (!m || !m.all.some((w) => w.startsWith('Equip')) || !m.all.some((w) => w.startsWith('Sell for')) || !m.all.includes('Lock Item') || !m.all.includes('Item Details')) fails.push('RC-2 a Rare\'s menu reads ' + JSON.stringify(m));
      else {
        if (await details(page)) fails.push('RC-2 Item Details opened under the menu');
        const n = s.calls.length;
        await pick(page, 'it-sell');
        await shot(page, 'rare-sell');
        const ask = await page.evaluate((b) => (document.querySelector(b + '.iv-item.is-on .it-ask .it-q') || {}).textContent || '', B);
        if (!ask || s.calls.slice(n).some((c) => /sell/.test(JSON.stringify(c)))) fails.push('RC-2 Sell from the menu asked "' + ask + '" and sent ' + JSON.stringify(s.calls.slice(n)));
        await page.click(B + '[data-hs-act="it-no"]').catch(() => {});
      }
      await esc(page);
      native();
    }
    await tab(page, 'all');
    if (runs('RC-3')) {
      const worn = B + '.hw-doll > .hw-slot:not(.is-empty)';
      await right(page, worn);
      await shot(page, 'worn');
      const m = await menu(page), n = s.calls.length;
      if (!m || !m.all.includes('Unequip') || !m.all.includes('Item Details')) fails.push('RC-3 a worn piece\'s menu reads ' + JSON.stringify(m));
      else {
        await pick(page, 'it-unequip');
        const sent = s.calls.slice(n).filter((c) => /equip/.test(JSON.stringify(c)));
        if (sent.length !== 1) fails.push('RC-3 Unequip from the menu sent ' + sent.length + ' equips');
      }
      await esc(page);
      await page.waitForTimeout(300);
      if (await page.$(B + '.hw-doll > .hw-slot.is-empty')) {
        await right(page, B + '.hw-doll > .hw-slot.is-empty');
        if (await menu(page)) fails.push('RC-3 an empty square opens a menu');
      } else fails.push('RC-3 CONTROL: no empty square');
      native();
    }
    if (runs('RC-4')) {
      await esc(page);
      if (!await page.$(B + '.hw-pocket[data-item]')) await openWin(page, 'b', 'inventory');
      await right(page, B + '.hw-pocket[data-item="iron_helm"]');
      await shot(page, 'stack');
      const under = await details(page), m = await menu(page);
      if (!m) fails.push('RC-4 CONTROL: a stack has no menu');
      if (under) fails.push('RC-4 Item Details stands under the menu: ' + under);
      await esc(page);
      if (await details(page)) fails.push('RC-4 the menu shut with nothing pressed left Item Details open');
      await page.click(B + '.hw-pocket[data-item="rat_tail"]');
      await page.waitForTimeout(250);
      const was = await details(page);
      await right(page, B + '.hw-pocket[data-item="iron_helm"]');
      await esc(page);
      if (!was || await details(page) !== was) fails.push('RC-4 ' + (was || 'nothing') + ' was picked before the menu, "' + await details(page) + '" after it');
      native();
    }
    if (runs('RC-1')) {
      await esc(page);
      if (!await page.$(B + '.iv-foot')) { await openWin(page, 'b', 'inventory'); await page.waitForTimeout(400); }
      const at = await page.evaluate((b) => { const r = document.querySelector(b + '.iv-foot').getBoundingClientRect(); return { x: r.left + 3, y: r.top + 3 }; }, B);
      await page.mouse.click(at.x, at.y, { button: 'right' });
      await page.mouse.click(5, 450, { button: 'right' });
      const off = await page.evaluate((b) => { const x = document.createElement('button'); x.disabled = true; x.id = 'rc-off'; x.textContent = 'off'; document.querySelector(b + '.iv-foot').append(x); const r = x.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, B);
      await page.mouse.click(off.x, off.y, { button: 'right' });
      const kept = await native();
      if (kept.length < 3 || kept.some((x) => !x)) fails.push('RC-1 the browser\'s menu opens on the game: ' + JSON.stringify(kept));
      await page.click(B + '.hw-q', { button: 'right' });
      const field = await native();
      if (field.length !== 1 || field[0]) fails.push('RC-1 a text field lost the browser\'s menu, and Paste with it: ' + JSON.stringify(field));
      await page.evaluate(() => { const x = document.getElementById('rc-off'); if (x) x.remove(); });
    }
    if (runs('RC-5')) {
      await page.mouse.click(5, 450);
      await esc(page);
      const shop = await openWin(page, 'v', 'shop') && await wait(page, (q) => !!document.querySelector(q + '.sp-ware[data-item]'), S);
      if (!shop) { await shot(page, 'shop-none'); fails.push('RC-5 CONTROL: the Shop did not open'); }
      else {
        /* the shelves are drawn again right after the press, as an answer of the server does, before the menu is up: it is the menu of the ware that stands there now */
        await page.evaluate((q) => window.addEventListener('contextmenu', () => queueMicrotask(() => { for (const e of document.querySelectorAll(q)) e.replaceWith(e.cloneNode(true)); }), { once: true, capture: true }), S + '.sp-ware');
        await right(page, S + '.sp-ware[data-item]');
        await wait(page, () => !!document.querySelector('.hw-menu.is-on'), null, 3000);
        await shot(page, 'shop');
        const m = await menu(page);
        if (!m || m.all[0] !== 'Buy' || !m.all.includes('Link in Chat') || m.all.includes('Item Details') || m.all.includes('List on Market')) fails.push('RC-5 a ware the hero does not hold has the menu ' + JSON.stringify(m));
        await esc(page);
        await page.click(S + '.sp-sign[data-tab="sell"]');
        await page.waitForTimeout(400);
        const sock = S + '.sp-lot .ik-sock[data-item]';
        await right(page, sock);
        await wait(page, () => !!document.querySelector('.hw-menu.is-on'), null, 3000);
        await shot(page, 'shop-sell');
        const h = await menu(page);
        if (!h || !h.all.includes('Item Details') || h.all[0] !== 'Sell') fails.push('RC-5 what the hero holds has no Item Details in the Shop: ' + JSON.stringify(h));
        else {
          await page.click('.hw-menu.is-on .hw-mi:text-is("Item Details")'); await page.waitForTimeout(400);
          await wait(page, (b) => !!document.querySelector(b + '.iv-item.is-on .it-title'), B, 4000);
          await shot(page, 'shop-look');
          if (!h.title.includes(await details(page) || '?')) fails.push('RC-5 Item Details of ' + h.title + ' opened on "' + await details(page) + '"');
          if (await menu(page)) fails.push('RC-5 the menu stays after a pick');
        }
      }
    }
    if (runs('RC-8')) {
      await page.mouse.click(5, 450);
      await esc(page);
      const sell = S + '.sp-sign[data-tab="sell"]', lot = S + '.sp-lot:not(.is-off) .ik-sock[data-good^="item:"]', kept = S + '.ik-sock[data-good="piece:' + LOCKED + '"]';
      if (!await page.$(sell)) await openWin(page, 'v', 'shop');
      await page.click(sell);
      if (!await wait(page, (q) => q.every((x) => !!document.querySelector(x)), [lot, kept], 4000)) fails.push('RC-8 CONTROL: no stack to sell, or no locked Rare');
      else {
        const open8 = async (q) => { await right(page, q); await wait(page, () => !!document.querySelector('.hw-menu.is-on'), null, 3000); return menu(page); };
        /* the shelf changes and the menu is pressed in one turn: nothing else can have closed it */
        const press = (q, words, gone) => page.evaluate(([x, w, g]) => {
          for (const e of document.querySelectorAll(x)) { if (g) e.remove(); else e.replaceWith(e.cloneNode(true)); }
          const b = [...document.querySelectorAll('.hw-menu.is-on .hw-mi')].find((m) => m.textContent === w);
          if (b) /** @type {HTMLElement} */ (b).click();
          return !!b;
        }, /** @type {[string, string, boolean]} */ ([q, words, gone]));
        const locked = await open8(kept);
        if (!locked || locked.all.includes('Sell') || !locked.all.includes('Item Details')) fails.push('RC-8 a locked Rare\'s menu in the Shop reads ' + JSON.stringify(locked));
        await esc(page);
        const id = await page.$eval(lot, (e) => e.getAttribute('data-good')), one = S + '.ik-sock[data-good="' + id + '"]';
        await open8(one);
        const sent = await press(one, 'Sell', false);
        await page.waitForTimeout(400);
        if (!sent || !await page.$(one + '[aria-pressed="true"]')) fails.push('RC-8 Sell on a shelf drawn again picks nothing (' + id + ')');
        await open8(one);
        if (!await press(one, 'Item Details', true)) fails.push('RC-8 CONTROL: no Item Details to press');
        await page.waitForTimeout(600);
        if (await details(page)) fails.push('RC-8 the menu of an item that just sold opened "' + await details(page) + '"');
      }
    }
    if (runs('RC-6')) {
      await page.mouse.click(5, 450);
      await esc(page);
      const book = async (q, title) => {
        await right(page, q);
        await wait(page, () => !!document.querySelector('.hw-menu.is-on'), null, 3000);
        const m = await menu(page);
        if (!m || !m.all.includes('View in Book')) { fails.push('RC-6 ' + q + ' has the menu ' + JSON.stringify(m)); return; }
        await shot(page, 'book-' + title);
        await page.click('.hw-menu.is-on .hw-mi:text-is("View in Book")');
        const at = await wait(page, (w) => [...document.querySelectorAll('[data-hs-win="wiki"] .bk-leaf')].some((l) => l.textContent.toLowerCase().includes(w)), m.title.toLowerCase(), 6000);
        if (!at) fails.push('RC-6 View in Book on ' + m.title + ' opened another page');
        await page.evaluate(() => { const x = document.querySelector('[data-hs-win="wiki"] [data-hs-close]'); if (x) x.click(); });
        await page.waitForTimeout(300);
      };
      if (!await openWin(page, 'h', 'hunts')) fails.push('RC-6 CONTROL: Hunts did not open');
      else {
        await book('[data-hs-win="hunts"] .hw-hunt[data-hunt]', 'ground');
        if (!await page.$('[data-hs-win="hunts"]')) await openWin(page, 'h', 'hunts');
        await page.click('[data-hs-win="hunts"] button:text-is("Creatures")');
        await page.waitForTimeout(400);
        await book('[data-hs-win="hunts"] .hi-mon[data-monster]', 'creature');
      }
    }
    await ctx.close();
    if (runs('RC-7')) for (const [tag, viewport, q, words] of /** @type {[string, any, string, string][]} */ ([['tablet', { width: 1180, height: 820 }, S + '[data-hs-act="ware"][data-item]', 'Buy'], ['phone', { width: 844, height: 390 }, S + 'li[data-item]', 'Link in Chat']])) {
      const { ctx: c2, page: p2, up: up2 } = await open({ viewport, touch: true, before: tag === 'tablet' ? iron : undefined, shippedFonts: true, mutateEnv: town });
      if (up2) await p2.keyboard.press('v');
      if (!up2 || !await wait(p2, (w) => !!document.querySelector(w), q, 6000)) { await shot(p2, 'touch-none'); fails.push('RC-7 CONTROL: the Shop did not open on a ' + tag); await c2.close(); continue; }
      await p2.waitForTimeout(500);
      const cdp = await c2.newCDPSession(p2), at = await p2.$eval(q, (e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + 20, y: r.top + r.height / 2 }; });
      const touch = async (ms) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] }); await p2.waitForTimeout(ms); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p2.waitForTimeout(400); };
      const picked = () => p2.$eval(q, (e) => e.matches('[aria-pressed="true"]')), was = await picked();
      await touch(1200);   // well past the hold: at 750 ms a slow phone's page met the lift first (52624335437)
      await shot(p2, 'touch-' + tag);
      let m = await menu(p2);
      for (let i = 0; i < 20 && !m; i++) { await p2.waitForTimeout(100); m = await menu(p2); }
      if (!m || !m.all.includes(words)) fails.push('RC-7 [' + tag + '] a finger held on a ware opens ' + JSON.stringify(m));
      if (await picked() !== was) fails.push('RC-7 [' + tag + '] the release after a hold picked the ware');
      await p2.keyboard.press('Escape');
      await p2.waitForTimeout(900);
      await touch(60);
      if (tag === 'tablet' && await picked() === was) fails.push('RC-7 a tap no longer picks the ware');
      if (await menu(p2)) fails.push('RC-7 [' + tag + '] a tap opens the menu');
      await c2.close();
    }
  });
}

const INV = 'src/shell/windows/inventory/';
const MUTANTS = [
  ['RC-1 the browser\'s menu opens on the game', 'src/app/boot.js', "!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault()", "false) e.preventDefault()"],
  ['RC-1 a text field loses its menu', 'src/app/boot.js', "&& !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)", ''],
  ['RC-2 a Rare has no menu', INV + 'item-acts.js', 'if (asksMenu(action, ev, el))', 'if (false)'],
  ['RC-3 an empty square has a menu', INV + 'thing-menu.js', "'.hw-slot:not(.is-empty)'", "'.nothing'"],
  ['RC-4 Item Details opens under a stack\'s menu', INV + 'item-facts.js', 'sc.menu ? sc.menu.was : sc.cursor', 'sc.cursor'],
  ['RC-4 a menu shut keeps its item picked', INV + 'actions.js', 'if (sc.menu) { sc.cursor = sc.menu.was; ', 'if (sc.menu) { '],
  ['RC-5 a ware drawn again before its menu is up has no Buy', 'src/shell/item-menu.js', 'let el = standing(ctx.doc, pressed);', 'let el = pressed;'],
  ['RC-5 no item menu outside the bag', 'src/shell/watch-doors.js', 'e.defaultPrevented ? null :', 'true ? null :'],
  ['RC-5 a Rare on the Shop\'s counter is taken for a plain item', 'src/shell/item-menu.js', " || (/^piece:(.+)/.exec(at('data-good') || '') || [])[1]", ''],
  ['RC-8 the menu answers for the shelf it was opened on', 'src/shell/item-menu.js', 'const now = el && standing(ctx.doc, el), same', 'const now = pressed, same'],
  ['RC-8 a locked Rare offers Sell', 'src/shell/item-menu.js', " && !el.closest('.sp-lot.is-off') ?", ' ?'],
  ['RC-7 a held finger opens nothing', 'src/shell/watch-doors.js', "(e.type === 'contextmenu' || !el.closest(OWN_HOLD))", "e.type === 'contextmenu'"],
  ['RC-6 a ground has no page', 'src/shell/item-menu.js', "ground: grounds.has(id) && 'grounds'", "ground: ''"],
];

async function main() {
  const g = { guard: 'tests/right-click.mjs', green: 'a right-click opens the game\'s own menu or nothing; Rares, worn gear, stacks and the Shop\'s wares each have theirs',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
