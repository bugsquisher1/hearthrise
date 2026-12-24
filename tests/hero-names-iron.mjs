#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hero-names-iron.mjs — A HERO'S NAME WHOLE, AND THE HUNT'S SUPPLIES IN THE BAG (?ui=iron; review of 2026-12-23, H09 and H12).
//
//   node tests/hero-names-iron.mjs              the guard
//   node tests/hero-names-iron.mjs --mutate     each rule goes red on its own planted defect
//   ... --shots DIR                             each window at each size, in the game's own faces
//
//   HN-1  a name of twenty letters stands whole over the hero in the Inventory: nothing of it cut, over no socket and inside the window
//   HN-2  ...and in Preparation's Supplies table and over the hero on the Character screen
//   HN-3  in a hunt the Food tab shows the food and drink the hero carries, each with the server's count, and Gear the ammunition; All shows the
//         bag alone until a search names one; a hover opens the item's card, and a press asks the server nothing
//   HN-5  Item Details with four such heroes: every name whole in the rows, in the full comparison's heads and on the presses, none past its pane
//   HN-6  the Heroes list with four such heroes: every name whole beside its role, and the facts under it (hunting review H104, "Bartholomew As…")
//   HN-4  in town, where the bag holds them, no such section shows
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-74 | Hero names and hunt supplies under the new interface - whole names, the carried food in the Food tab
// ci-run: node tests/hero-names-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hero-names-iron.mjs --mutate
// mutant-anchors: src/shell/windows/characters-iron.js src/shell/windows/inventory/hunt-supplies.js src/shell/windows/inventory/actions.js src/styles/iron-inventory.css src/styles/hunts-iron.css src/styles/iron-character.css
// ════════════════════════════════════════════════════════════════════════
import { openWin, wait, pageRun, plain, mutate } from './_alpha-windows.mjs';

const NAMES = ['Maximilian Thornfiel', 'Wolframbartholomewed'];   // twenty letters, in two words and in one
const IV = '[data-hs-win="inventory"] ';
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const SIZES = [[1366, 768], [1920, 1080]];
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const BAG = [['cooked_shrimp', 117], ['turnip_juice', 40], ['bronze_arrows', 260]];
const env = (name, town) => (e) => {
  e.name = name;
  e.inventory = { cooked_trout: 9, raw_shrimp: 292, bones: 4 };
  if (e.hunt && e.hunt.hero) e.hunt.hero.name = name;
  if (town) { for (const k of HUNT) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); } else e.hunt.session = Object.assign({}, e.hunt.session, { bag: BAG.map(([item, left]) => ({ item, left })) });
};

/* what of `sel`'s words a player can't read: cut by its own box, over one of `clear`, or out of its window */
const NAME = ([sel, clear]) => {
  const el = document.querySelector(sel);
  if (!el || !el.getClientRects().length) return { gone: true };
  const range = document.createRange();
  range.selectNodeContents(el);
  const b = range.getBoundingClientRect(), win = el.closest('.hs-win').getBoundingClientRect(), css = getComputedStyle(el), hits = [...document.querySelectorAll(clear)].filter((o) => {
    const q = o.getBoundingClientRect();
    return q.height && b.left < q.right - 1 && q.left < b.right - 1 && b.top < q.bottom - 1 && q.top < b.bottom - 1;
  });
  return { says: el.textContent, cut: css.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1, over: hits.map((o) => o.getAttribute('data-slot') || o.className), out: b.left < win.left || b.right > win.right || b.top < win.top };
};
const whole = (r, name) => !r.gone && r.says === name && !r.cut && !r.over.length && !r.out;
const carried = (page) => page.evaluate((w) => { const s = document.querySelector(w + '.iv-sup'); return !s || !s.getClientRects().length ? null : [...s.querySelectorAll('li')].map((l) => l.dataset.item + ':' + l.querySelector('.hw-count').textContent).sort().join(' '); }, IV);

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    const start = (o) => open(Object.assign({ before: iron, shippedFonts: true, residue: { coach: { read: ['talent_point'], taught: [] } } }, o));
    /* the short set: at 1366 x 768 the window has room for the full one in a hunt too since the hunt's bar moves up (H22), so a lower screen asks for it */
    if (runs('HN-1')) for (const [i, name] of NAMES.entries()) {
      const at = name + ' over the short set at 1366 x 660', { ctx, page, up } = await start({ viewport: { width: 1366, height: 660 }, mutateEnv: env(name, false) });
      if (!up || !(await openWin(page, 'b', 'inventory')) || !(await wait(page, (w) => !!document.querySelector(w + '.iv[data-form="short"] .hw-stand-name'), IV, 6000))) fails.push('HN-1 CONTROL: the Inventory shows no short set: ' + at);
      else {
        await page.waitForTimeout(500);
        const bag = await page.evaluate(NAME, [IV + '.hw-stand-name', IV + '.hw-doll > .hw-slot']);
        if (!whole(bag, name)) fails.push('HN-1 the name is not whole: ' + at + ' ' + JSON.stringify(bag));
        await shot(page, 'name-bag-short-' + i);
      }
      await ctx.close();
    }
    if (runs('HN-1', 'HN-2')) await Promise.all(SIZES.map(async ([width, height]) => {
      for (const [i, name] of NAMES.entries()) for (const town of [true, false]) {
        const at = name + ' at ' + width + (town ? ' in town' : ' in a hunt');
        const { ctx, page, up } = await start({ viewport: { width, height }, mutateEnv: env(name, town) });
        if (!up || !(await openWin(page, 'b', 'inventory')) || !(await wait(page, (w) => !!document.querySelector(w + '.hw-stand-name') && document.querySelector(w + '.iv-well').clientHeight > 0, IV))) { fails.push('HN-1 the Inventory did not open: ' + at); await ctx.close(); continue; }
        await page.waitForTimeout(500);
        const bag = await page.evaluate(NAME, [IV + '.hw-stand-name', IV + '.hw-doll > .hw-slot']);
        if (!whole(bag, name)) fails.push('HN-1 the name is not whole: ' + at + ' ' + JSON.stringify(bag));
        await shot(page, 'name-bag-' + width + '-' + i + (town ? '' : '-hunt'));
        await page.keyboard.press('b');
        if (runs('HN-2') && await openWin(page, 'c', 'character')) {
          await wait(page, () => { const n = document.querySelector('[data-hs-win="character"] .ic-name'); return !!n && !!n.textContent && n.getClientRects().length > 0; });
          await page.waitForTimeout(500);
          const self = await page.evaluate(NAME, ['[data-hs-win="character"] .ic-name', '[data-hs-win="character"] .ic-doll > .ik-sock, [data-hs-win="character"] .ic-lv > b']);
          if (!whole(self, name)) fails.push('HN-2 the Character screen: ' + at + ' ' + JSON.stringify(self));
          await shot(page, 'name-character-' + width + '-' + i + (town ? '' : '-hunt'));
          await page.keyboard.press('c');
        }
        if (runs('HN-2') && town) {
          const open2 = await openWin(page, 'h', 'hunts') && await wait(page, () => !!document.querySelector('[data-hs-win="hunts"] [data-hs-act="to-ready"]'));
          if (open2) { await page.click('[data-hs-win="hunts"] [data-hs-act="to-ready"]'); await wait(page, () => { const e = document.querySelector('.rdy-name h3'); return !!e && !!e.textContent && e.getClientRects().length > 0; }); await page.waitForTimeout(500); }
          const row = await page.evaluate(NAME, ['.rdy-name h3', '.rdy-name > span, .rdy-plate .hi-face']);
          if (!whole(row, name)) fails.push('HN-2 Preparation: ' + at + ' ' + JSON.stringify(row));
          await shot(page, 'name-prep-' + width + '-' + i);
        }
        await ctx.close();
      }
    }));
    if (runs('HN-5')) await Promise.all(SIZES.map(async ([width, height]) => {
      for (const name of NAMES) {
        const at = name + ' at ' + width, four = (e) => { env(name, true)(e); e.hero_slots = [0, 1, 2, 3]; e.account = Object.assign({}, e.account, { max_concurrent: 4 }); e.inventory = { bronze_helm: 1 }; e.equipment = { weapon: 'bronze_sword' }; };
        const { ctx, page, up } = await start({ viewport: { width, height }, mutateEnv: four });
        if (!up || !(await openWin(page, 'b', 'inventory')) || !(await wait(page, () => document.querySelectorAll('[data-app="show"]').length === 4))) { fails.push('HN-5 the Inventory did not open for four heroes: ' + at); await ctx.close(); continue; }
        await page.click(IV + '.hw-pocket[data-item="bronze_helm"]');
        await page.waitForTimeout(500);
        for (const wide of [false, true]) {
          if (wide) { await page.click(IV + '[data-hs-act="it-wide"]'); await page.waitForTimeout(300); }
          const r = await page.evaluate(([w, n]) => {
            const pane = document.querySelector(w + '.iv-item'), f = pane.getBoundingClientRect(), said = [...pane.querySelectorAll('.it-hero, .it-table th[scope="col"], .it-acts button')].filter((e) => e.getClientRects().length && e.textContent.includes(n));
            const split = said.filter((e) => e.tagName !== 'BUTTON' && n.split(' ').some((word) => { if (word.length > 10) return false; const q = document.createRange(), i = e.firstChild.data.indexOf(word); q.setStart(e.firstChild, i); q.setEnd(e.firstChild, i + word.length); return new Set([...q.getClientRects()].map((b) => Math.round(b.top))).size > 1; })).length;
            return { split, heroes: said.filter((e) => e.tagName !== 'BUTTON').length, cut: said.filter((e) => { const q = document.createRange(); q.selectNodeContents(e); const b = q.getBoundingClientRect(), c = e.getBoundingClientRect(); return b.right > c.right + 1 || b.left < c.left - 1 || b.bottom > c.bottom + 2 || c.right > f.right; }).map((e) => e.className + ' ' + e.textContent) };
          }, [IV, name]);
          await shot(page, 'details-' + width + '-' + NAMES.indexOf(name) + (wide ? '-all' : ''));
          if (r.heroes !== 4 || r.cut.length || r.split) fails.push('HN-5 ' + (wide ? 'the comparison: ' : 'the rows: ') + at + ' ' + JSON.stringify(r));
        }
        await ctx.close();
      }
    }));
    if (runs('HN-6')) await Promise.all(SIZES.map(async ([width, height]) => {
      for (const name of NAMES) {
        const at = name + ' at ' + width, W = '[data-hs-win="characters"] ', four = (e) => { env(name, true)(e); e.hero_slots = [0, 1, 2, 3]; e.account = Object.assign({}, e.account, { max_concurrent: 4 }); };
        const { ctx, page, up } = await start({ viewport: { width, height }, shippedFonts: true, mutateEnv: four });
        if (!up || !(await openWin(page, 'o', 'characters')) || !(await wait(page, (w) => document.querySelectorAll(w + '.hz-list .hz-role:not(:empty)').length === 4 && getComputedStyle(document.querySelector(w + '.hz')).visibility === 'visible', W, 6000))) { fails.push('HN-6 the Heroes window did not open for four heroes: ' + at); await ctx.close(); continue; }
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(500);
        const r = await page.$$eval(W + '.hz-list .hz-who', (l) => l.map((who) => [...who.children].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent + ' in ' + e.clientWidth + ' px').join()).filter(Boolean));
        const said = await page.$$eval(W + '.hz-list .hz-name', (l) => l.map((e) => e.textContent));
        await shot(page, 'heroes-' + width + '-' + NAMES.indexOf(name));
        const under = await page.$$eval(W + '.hz-list .hz-line', (l) => l.filter((e) => e.querySelector('.hz-role').getBoundingClientRect().top > e.querySelector('.hz-name').getBoundingClientRect().bottom - 4).length);
        if (under) fails.push('HN-6 a role stands under its name, not beside it: ' + at + ', ' + under + ' of 4');
        if (r.length || said.some((x) => x !== name)) fails.push('HN-6 a row is cut: ' + at + ' ' + JSON.stringify(r.length ? r : said));
        await ctx.close();
      }
    }));
    if (runs('HN-3', 'HN-4')) for (const [width, height] of SIZES) {
      const { ctx, page, s, errors, up } = await start({ viewport: { width, height }, mutateEnv: env('Ada', false) });
      if (!up || !(await openWin(page, 'b', 'inventory')) || !(await wait(page, (w) => !!document.querySelector(w + '.iv-sup'), IV))) { fails.push('HN-3 the Inventory did not open at ' + width); await ctx.close(); continue; }
      const say = (why) => fails.push('HN-3 ' + why + ' at ' + width), pick = async (cat) => { await page.click(IV + '[data-cat="' + cat + '"]'); await page.waitForTimeout(250); return carried(page); };
      const all = await pick('all'), gear = await pick('gear'), food = await pick('food');
      if (all !== null) say('All shows ' + all);
      if (gear !== 'bronze_arrows:260') say('Gear shows ' + gear);
      if (food !== 'cooked_shrimp:117 turnip_juice:40') say('Food shows ' + food);
      const from = s.calls.filter((c) => /move|store|sell|eat|equip/.test(c.name)).length;
      const box = await page.$(IV + '.iv-sup li[data-item="cooked_shrimp"]');
      if (box) {
        await box.click();
        await page.waitForTimeout(400);
        if (s.calls.filter((c) => /move|store|sell|eat|equip/.test(c.name)).length !== from) say('a press asked the server for something');
        await page.mouse.move(4, 4);
        await page.waitForTimeout(200);
        await box.hover();
        if (!(await wait(page, () => [...document.querySelectorAll('.hw-tip')].some((t) => t.getClientRects().length && /Cooked Shrimp/i.test(t.textContent)), null, 2500))) say('a hover opens no card');
        await shot(page, 'supplies-' + width);
      }
      await pick('all');
      await page.fill(IV + '.hw-q', 'shrimp');
      await page.waitForTimeout(400);
      const found = await carried(page);
      if (found !== 'cooked_shrimp:117') say('a search for shrimp shows ' + found);
      if (errors.length) say('console errors ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
      if (!runs('HN-4') || width !== 1920) continue;
      const t = await start({ viewport: { width, height }, mutateEnv: env('Ada', true) });
      if (!t.up || !(await openWin(t.page, 'b', 'inventory'))) fails.push('HN-4 the Inventory did not open in town');
      else { await t.page.click(IV + '[data-cat="food"]'); await t.page.waitForTimeout(250); const r = await carried(t.page); if (r !== null) fails.push('HN-4 in town the Food tab shows ' + r); }
      await t.ctx.close();
    }
  });
}

const SUP = 'src/shell/windows/inventory/hunt-supplies.js';
const MUTANTS = [
  ['HN-6 a long name keeps the wide type in the Heroes list', 'src/shell/windows/characters-iron.js', "'is-long', sum.name.length > LONG_NAME);", "'is-long', false);"],
  ['HN-1 the name over the hero is cut to one line', 'src/styles/iron-inventory.css', 'text-align: center; text-wrap: balance; overflow-wrap: anywhere;', 'text-align: center; white-space: nowrap; overflow: hidden;'],
  ['HN-1 a long name runs down over the short set', 'src/styles/iron-inventory.css', 'top: auto; bottom: 100%; left: auto; right: 0;', 'top: calc(-16 * var(--m-ap)); left: auto; right: 0;'],
  ['HN-2 Preparation cuts the name', 'src/styles/hunt-ready.css', 'color: var(--k-head); overflow-wrap: anywhere; }', 'color: var(--k-head); max-width: 60px; white-space: nowrap; overflow: hidden; }'],
  ['HN-2 the Character screen cuts the name', 'src/styles/iron-character.css', 'letter-spacing: 0; text-wrap: balance; overflow-wrap: anywhere; }', 'letter-spacing: 0; white-space: nowrap; overflow: hidden; }'],
  ['HN-3 the Food tab leaves the carried food out', SUP, "  if (!carried || (group === 'all' && !query)) return [];", '  if (true) return [];'],
  ['HN-3 every tab shows every supply', SUP, 'carried.filter((r) => inGroup(r.id, group))', 'carried'],
  ['HN-3 a hover says nothing', 'src/shell/windows/inventory/actions.js', "action === 'hunt-supply') { tipFor(ctx, st, el); return false; }", "action === 'hunt-supply') return false;"],
  ['HN-5 Item Details cuts the names in its rows', 'src/styles/iron-inventory.css', 'min-width: 56px; line-height: 1; text-wrap: balance; overflow-wrap: anywhere;', 'min-width: 56px; max-width: 62px; overflow: hidden; white-space: nowrap;'],
  ['HN-5 a long name runs over the next one in the comparison', 'src/styles/iron-inventory.css', '.it-table th { overflow-wrap: anywhere; }', '.it-table th { overflow-wrap: normal; }'],
  ['HN-5 the comparison splits an ordinary name inside a word', 'src/styles/iron-inventory.css', 'padding-left: 2px; letter-spacing: -.035em;', 'padding-left: 16px;'],
  ['HN-4 the bag\'s own food reads as a hunt\'s', SUP, 'carriedShown(huntBagOf(st.cs),', 'carriedShown(huntBagOf(st.cs) || st.items,'],
];

const G = { guard: 'tests/hero-names-iron.mjs', green: 'a twenty-letter name stands whole in the Inventory, Item Details, Preparation and the Character screen at both sizes; in a hunt Food and Gear show what is carried, with the server\'s counts',
  pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
(process.argv.includes('--mutate') ? mutate(G) : plain(G)).then((code) => process.exit(code));
