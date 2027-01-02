#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/iron-item-look.mjs — AN ITEM READS THE SAME, AND WHOLE, WHEREVER IT IS LOOKED AT (?ui=iron; the hunting review of 2026-12-23, H42 H45 H46 H53).
//
//   node tests/iron-item-look.mjs                 every rule, in the real page on a stub server
//   node tests/iron-item-look.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                               each state at 1366x768 and 1920x1080, for the visual gate
//
//   IL-1  Compare All Stats with four heroes: every cell's words stand inside their own column, the verdicts in the last row too
//   IL-2  Item Details keeps its top, its foot and its presses' place through Loot Rule and Show Summary: it never shrinks on the item it is open on
//   IL-3  a Rare: its Trait's name on its own line in the rarity's color, the effect under it; its name in the display lettering; each verdict framed
//   IL-4  a right-click: the menu is the new interface's, no label stands twice, none is today's sentence case, and a shut Market is one line; Item Details
//         says it once too
//   IL-5  the hover card: Loot Rule, never Loot Plan; no sentence on what the weight does; no heading with nothing under it; one name per stat; a stack's
//         description in Item Details ends as a sentence, as on its card (hunting review 2026-12-23 H172)
//   IL-7  Item Details over Chat folds it to one press in its own corner; Link in Chat closes Item Details, the linked item in Chat's field in view
//   IL-8  Escape shuts a slot's list and leaves the Inventory open, with no item picked; the next Escape is the window's
//   IL-9  a name of 20 letters stands whole in every press of Item Details, and breaks no word of Compare All Stats' first column (T40)
//   IL-10 an alert never lies over Item Details at 1366 x 768: it waits, and is back once the item closes (T63)
//   IL-11 beside Storage at 1366 x 768 the bag keeps its four rows on every page of its own: Key Ring and Loot Rules froze the game (T79)
//   IL-12 a Rare put on in a hunt: Item Details shuts and the Inventory's own line says it is on its way; never the next item with that line in it (H79)
//   IL-13 a worn plate body: "Equipped" stands whole in Compare All Stats, and its Attributes say the Max Health its weight gives; a Level 1 Rare
//         says Item Level 1; a weaker Whetstone than the one loaded reads as a Downgrade by the damage it gives up, and a rune has no comparison (H94 to H97, G1, G3)
//   IL-14 the menu's Equip of a two-handed weapon opens the question about the other hand at once, with no line about a Confirm there isn't (T105)
//   IL-15 at 1366 x 768, in English, Polish and Portuguese: every press whole, four heroes in view beside a piece that trades three numbers and a sword that empties the other hand of a maul, every number whole, the title whole on its plate, the
//         one lit press with its ember line, the open item and the piece it is compared with ringed, as in the approved prototype
//   IL-6  in a hunt a shield over a two-handed weapon is held off as a change of role, never as gear to take off; why a piece cannot be given stands once (H174)
//   IL-16 at 1366 x 641, in the three languages: Equip and Sell stand beside More, which holds every other press; the heroes under the presses are
//         counted on the line over them and a press on it brings them up; Escape shuts More before the window. At 768 every press is out, with no More
//   IL-24 a Trade-off reads Compare; a verdict's press and the pointer over the worn piece show both items side by side; Escape shuts only that
//   IL-17 a Signature names the ability its rule starts from, plain with it on the action bar, in red without it or with a weapon that has none;
//         a rule that starts from no ability has no such row
//   IL-18 at 1366 x 641 in Portuguese, and 566 tall, the longest hover card stands whole on the page, its last row too
//   IL-19 a Trait beside a worn one of its kind says which piece takes its place; its tooltip names every other of the kind
//   IL-20 a ring with Surge: its name on its own line, then the chance and the 50% as label and value rows, each on one line, in the three languages
//         (owner, 2026-12-23, on "6.7% of your spells, abilities and heals land half again as hard")
//   IL-22 an item given to another hero, or put on it, shuts the window: the next item's Equip never stands where Give was (new-player review 2026-12-23)
//   IL-21 a worn weapon with an imbuement for it held: Imbue stands beside Change Equipment and opens the list, its press free to use and naming no price (0 since 2026-12-23); with none held there is no Imbue.
//         Each fact of that list has its own line, also once Work's sheet has come (its .hw-fit-name ran them together: 2026-12-23)
//   IL-25 a locked Rare's padlock stands on its Item Level, never behind it (v0.3.52's play session, 2026-12-25: only the shackle showed)
//   IL-23 a helm for an empty head says the basic attack it comes to, least to most with its change, under Attributes, and Compare All Stats says it for
//         every hero (owner 2026-12-25: "min/max hits")
//   IL-24 an imbuement over the hero's Level reads whole in the Inventory and the Shop, in three languages: the card says what it does with the Level under it,
//         marked as short; the picked item's facts never stand on each other or leave their window (2026-12-25: its effect ran over "Required Level")
//   IL-26 a plain Steel Sword beside a Fine one says whose upgrade its Masterwork is, on the card under the pointer, in the open window and in View Upgrades; one that is nobody's says nothing, and nothing does while the jobs are closed
//         (Tyler 2026-12-27: "know when it's worth to increase base items")
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-74 | An item under the new interface - its comparison, its menu and its hover card read whole and alike
// ci-run: node tests/iron-item-look.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-item-look.mjs --mutate
// mutant-anchors: src/shell/made-better.js src/shell/pair-view.js src/shell/hud-room.js src/styles/iron-inventory.css src/styles/iron.css src/shell/windows/inventory/item-place.js src/shell/windows/inventory/iron-item.js src/shell/windows/inventory/item-presses.js src/shell/windows/inventory/iron-menu.js src/shell/windows/item-tip.js src/shell/iron-stats.js src/shell/gear-gate.js src/shell/windows/inventory/actions.js src/shell/piece-words.js src/shell/item-verdicts.js src/shell/windows/inventory/item-facts.js src/shell/windows/shop-iron.js
// ════════════════════════════════════════════════════════════════════════
import { reopened } from './_masterwork-open.mjs';
import { wait, openWin, pageRun, plain, mutate, LEVEL_5_XP } from './_alpha-windows.mjs';
import { charXpForLevel } from '../src/core/xp.js';

const B = '[data-hs-win="inventory"] ', RARE = '44444444-4444-4444-8444-444444444444';
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const bag = (e) => {
  e.hero_slots = [0, 1, 2, 3];
  e.account = Object.assign({}, e.account, { max_concurrent: 4 });
  e.state = Object.assign({}, e.state, { bank_cap: 100, level_xp: LEVEL_5_XP * 400 });
  e.inventory = Object.assign({}, e.inventory, { apprentice_staff: 1, apprentice_primer: 1 });
  e.bag_rules = Object.assign({}, e.bag_rules, { loot: { iron_helm: 'deposit', rat_tail: 'ignore' } });
  e.pieces = { pieces: [{ id: RARE, base: 'steel_helm', slot: 'helmet', rarity: 'rare', traits: [{ id: 'last_file', rank: 2 }], il: 40, worn: null, escrow: null, sell: 18886, forge_fee: 50000 }], salvage: { need: 20, rare: 1, very_rare: 5, have: 12 }, sell_left: 20, give_left: 3 };
};
const town = (e) => { bag(e); for (const k of HUNT) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); };
const openBag = async (page) => await openWin(page, 'b', 'inventory') && wait(page, (b) => { const w = document.querySelector(b + '.iv-well'); return !!w && w.getBoundingClientRect().height > 0 && !!document.querySelector(b + '.hw-pocket[data-item="iron_helm"]'); }, B);
/* a free Rare stands under the Rares tab, a stack under All (Tyler 2026-12-31) */
const tab = async (page, c) => { const q = B + '.iv-tabs > [data-cat="' + c + '"][aria-selected="false"]'; if (await page.$(q)) { await page.click(q); await page.waitForTimeout(200); } return true; };
const go = async (page, q, o) => { const c = /\.hw-pocket\[data-item/.test(q) ? 'all' : /^\S+ (\.hw-pockets > li)?\[data-piece/.test(q) ? 'rares' : ''; if (c) await tab(page, c); await page.click(q, Object.assign({ timeout: 4000 }, o)); await page.waitForTimeout(300); };
/* the window and the first press in it, rounded: what must hold still */
const SEAT = (b) => { const e = document.querySelector(b + '.iv-item.is-on'), r = e.getBoundingClientRect(), a = e.querySelector('.it-acts').getBoundingClientRect(); return { box: [r.top, r.bottom].map(Math.round).join(), acts: Math.round(a.bottom), ask: !!e.querySelector('.it-ask') }; };
const CARD = () => { const c = document.querySelector('.hw-tip.is-on'); return c ? { words: c.innerText, heads: [...c.children].filter((x, i, all) => x.matches('.hw-tip-cmp') && (!all[i + 1] || !all[i + 1].matches('ul, .hw-tip-cmp'))).map((x) => x.textContent) } : null; };

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    /* a WORN Rare's Trait has its name on a line of its own over the effect, in the Rare's color (the bag's Rare names it beside the heading, below) */
    if (runs('IL-3')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: (e) => { town(e); const base = e.equipment.boots;
        e.pieces.pieces.push(Object.assign({}, e.pieces.pieces[0], { id: RARE.slice(0, -1) + '7', base, slot: 'boots', il: 10, sell: 900, traits: [{ id: 'floodmark', rank: 1 }], worn: { slot: 0, equip_slot: 'boots' } })); } });
      if (up && await openBag(page)) await go(page, B + '.hw-doll [data-slot="boots"]');
      const r = up ? await page.evaluate((b) => {
        const p = document.querySelector(b + '.it-trait.is-named'), n = p && p.querySelector('b'), name = document.querySelector(b + '.it-name > b'); if (!n || !name) return null;
        const g = document.createRange(); g.selectNodeContents(p.lastChild);
        return { under: g.getBoundingClientRect().top >= n.getBoundingClientRect().bottom - 1, trait: getComputedStyle(n).color, rare: getComputedStyle(name).color, plain: getComputedStyle(p).color };
      }, B) : null;
      await shot(page, 'item-worn-rare');
      if (!r) fails.push('IL-3 CONTROL: no worn Rare with a Trait is open');
      else if (!r.under) fails.push('IL-3 a worn Trait\'s effect stands on its name\'s line');
      else if (r.trait !== r.rare || r.trait === r.plain) fails.push('IL-3 a worn Trait\'s name is ' + r.trait + ', the Rare ' + r.rare);
      await ctx.close();
    }
    for (const viewport of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      if (!runs('IL-1', 'IL-2', 'IL-3', 'IL-4', 'IL-5', 'IL-23')) break;
      const at = ' at ' + viewport.width + 'x' + viewport.height, tag = 'item-' + viewport.width + '-';
      const { ctx, page, errors, up } = await open({ viewport, before: iron, shippedFonts: true, mutateEnv: town });
      if (!up || !(await openBag(page))) { fails.push('IL-1 CONTROL: the Inventory did not open' + at); await ctx.close(); continue; }
      await page.waitForTimeout(700);
      if (runs('IL-1', 'IL-2', 'IL-23')) for (const id of ['iron_helm', 'apprentice_staff']) {
        await go(page, B + '.hw-pocket[data-item="' + id + '"]');
        await shot(page, tag + id);
        const basic = await page.evaluate((b) => [...document.querySelectorAll(b + '.it-facts .ik-row')].map((x) => x.textContent).filter((x) => x.startsWith('Basic Attack')), B);
        if (basic.length !== 1 || !/^Basic Attack\d+–\d+ \([+−][\d.]+%\)$/.test(basic[0])) fails.push('IL-23 ' + id + ' says of the basic attack ' + JSON.stringify(basic) + at);
        await go(page, B + '[data-hs-act="it-wide"]');
        const t = await page.evaluate((b) => {
          const trs = [...document.querySelectorAll(b + '.it-table tr')], bad = [];
          for (const tr of trs) for (const c of tr.children) { const g = document.createRange(); g.selectNodeContents(c); const w = g.getBoundingClientRect(), r = c.getBoundingClientRect(); if (w.width && (w.left < r.left - .5 || w.right > r.right + .5)) bad.push(c.textContent + ' ' + Math.round(w.width) + '>' + Math.round(r.width)); }
          return { cols: trs.length ? trs[0].children.length - 1 : 0, end: trs.length ? [...trs[trs.length - 1].children].map((c) => c.textContent) : [], bad };
        }, B);
        await shot(page, tag + id + '-all');
        if (t.cols !== 4) fails.push('IL-1 CONTROL: the comparison has ' + t.cols + ' heroes, not four' + at);
        if (t.bad.length) fails.push('IL-1 words run out of their column' + at + ': ' + t.bad.slice(0, 4).join(', '));
        const hits = await page.evaluate((b) => [...document.querySelectorAll(b + '.it-table tr')].filter((x) => x.firstElementChild.textContent === 'Basic Attack').flatMap((x) => [...x.children].slice(1).map((c) => c.innerText.trim().replace(/\s+/g, ' '))), B);
        if (hits.length !== 4 || hits.some((x) => !/^\d+–\d+ \([+−][\d.]+%\)$/.test(x))) fails.push('IL-23 Compare All Stats says of the basic attack ' + JSON.stringify(hits) + at);
        const wide = await page.evaluate(SEAT, B);
        await go(page, B + '[data-hs-act="it-wide"]');
        const back = await page.evaluate(SEAT, B);
        await go(page, B + '[data-hs-act="it-ask"][data-ask="rule"]');
        const ask = await page.evaluate(SEAT, B);
        await shot(page, tag + id + '-rule');
        if (!ask.ask) fails.push('IL-2 CONTROL: Loot Rule asks nothing' + at);
        for (const [what, s] of [['Show Summary', back], ['Loot Rule', ask]]) if (s.box !== wide.box || s.acts !== wide.acts) fails.push('IL-2 ' + what + ' moves the window or its presses' + at + ': ' + JSON.stringify(wide) + ' then ' + JSON.stringify(s));
        await go(page, B + '[data-hs-act="it-no"]');
      }
      if (runs('IL-3')) {
        await go(page, B + '.hw-pockets > li[data-piece]');
        await shot(page, tag + 'rare');
        const r = await page.evaluate((b) => {
          const q = (s) => document.querySelector(b + s), p = q('.it-trait'), n = q('.it-by'), name = q('.it-name > b'), v = q('.it-v');
          if (!n || !name || !v) return null;
          const g = document.createRange();
          g.selectNodeContents(p.lastChild);
          return { under: g.getBoundingClientRect().top >= n.getBoundingClientRect().bottom - 1, trait: getComputedStyle(n).color, rare: getComputedStyle(name).color, plain: getComputedStyle(p).color, face: getComputedStyle(name).fontFamily, frame: getComputedStyle(v).boxShadow };
        }, B);
        if (!r) fails.push('IL-3 CONTROL: no Rare with a Trait is open' + at);
        else {
          if (!r.under) fails.push('IL-3 the Trait\'s effect stands on its name\'s line' + at);
          if (r.trait !== r.rare || r.trait === r.plain) fails.push('IL-3 the Trait\'s name is ' + r.trait + ', the Rare ' + r.rare + at);
          if (!/Cinzel/.test(r.face)) fails.push('IL-3 the item\'s name is not in the display lettering: ' + r.face + at);
          if (r.frame === 'none') fails.push('IL-3 a verdict has no frame' + at);
        }
      }
      if (runs('IL-4')) {
        /* the Market as it is while trading is off: the server's answer, noted as the window notes it */
        if (!await page.evaluate(async () => { const q = new URL(document.querySelector('link[rel="modulepreload"]').href).search; (await import('/src/shell/windows/market-door.js' + q)).noteTrading({}, false); return true; })) fails.push('IL-4 CONTROL: the Market could not be shut' + at);
        await go(page, B + '.hw-pocket[data-item="iron_helm"]', { button: 'right' });
        await shot(page, tag + 'menu');
        const m = await page.evaluate(() => { const e = document.querySelector('.hw-menu.is-on'), of = (q) => [...e.querySelectorAll(q)].map((x) => x.textContent); return e && { all: of('.hw-mi'), subs: of('.hw-menu-sub'), why: of('.hw-mi-why'), frame: getComputedStyle(e).borderImageSource }; });
        if (!m) fails.push('IL-4 a right-click opens no menu' + at);
        else {
          const twice = m.all.filter((w, i) => !/^Give to /.test(w) && m.all.indexOf(w) !== i), low = m.all.filter((w) => w.split(' ').some((x) => /^[a-z]/.test(x) && !/^(for|gp|to|a|in|on|the|over)$/.test(x)));
          if (twice.length) fails.push('IL-4 the menu says ' + twice.join() + ' twice' + at);
          if (low.length) fails.push('IL-4 not in title case: ' + low.join(' | ') + at);
          if (m.subs.join() !== 'Loot Rule' || !m.all.includes('Ignore')) fails.push('IL-4 the Loot Rule reads ' + JSON.stringify(m) + at);
          if (/none/.test(m.frame)) fails.push('IL-4 the menu has today\'s frame' + at);
          if (m.all.concat(m.why).filter((w) => w === 'Market Closed').length !== 1 || /Trading opens/.test(m.all.join())) fails.push('IL-4 the shut Market is said ' + JSON.stringify(m.all.concat(m.why)) + at);
        }
        await page.keyboard.press('Escape');
        await go(page, B + '.hw-pocket[data-item="iron_helm"]');
        const said = await page.evaluate((b) => { const e = document.querySelector(b + '.iv-item.is-on'); return { shut: /Market Closed/.test(e.textContent), rows: [...e.querySelectorAll('.it-why .ik-row')].map((x) => x.textContent) }; }, B);
        if (!said.shut) fails.push('IL-4 CONTROL: Item Details does not say the Market is shut' + at);
        if (said.rows.some((x) => /Market/.test(x))) fails.push('IL-4 Item Details repeats the shut Market under its press: ' + said.rows.join(' | ') + at);
        await page.keyboard.press('Escape');
      }
      if (runs('IL-5')) {
        const of = async (sel, name) => { await page.mouse.move(5, 5); await page.hover(sel); await page.waitForTimeout(250); await shot(page, tag + 'tip-' + name); return page.evaluate(CARD); };
        const cards = { helm: await of(B + '.hw-pocket[data-item="iron_helm"]', 'helm'), worn: await of(B + '.hw-doll [data-slot="boots"]', 'worn'), staff: await of(B + '.hw-pocket[data-item="apprentice_staff"]', 'staff') };
        for (const [k, c] of Object.entries(cards)) {
          if (!c) { fails.push('IL-5 CONTROL: no card on ' + k + at); continue; }
          if (/Loot Plan|On Pickup|It adds|This piece|Halls, Tower|Summoned Bosses/.test(c.words)) fails.push('IL-5 the card says today\'s words on ' + k + at + ': ' + c.words.replace(/\n/g, ' · '));
          if (/Full Set of|Damage per Hit|Enemy Hit Chance/.test(c.words)) fails.push('IL-5 the card keeps today\'s lines on its weight on ' + k + at + ': ' + c.words.replace(/\n/g, ' · '));
          if (c.heads.length || /^Equipped$/m.test(c.words)) fails.push('IL-5 a heading with nothing under it on ' + k + at + ': ' + c.heads.join());
        }
        if (cards.helm && !/Loot Rule\s*Deposit/.test(cards.helm.words)) fails.push('IL-5 the card names no Loot Rule' + at);
        if (cards.helm && !(/Heavy Armor, Tier/.test(cards.helm.words) && /Defense\s*\+/.test(cards.helm.words) && !/Heavy Armor\s*\+|\+\d+ Heavy Armor/.test(cards.helm.words))) fails.push('IL-5 a helmet\'s Defense has another name' + at + ': ' + cards.helm.words.replace(/\n/g, ' · '));
        if (cards.staff && !/Magic Strength/.test(cards.staff.words)) fails.push('IL-5 a staff\'s card has no Magic Strength' + at + ': ' + cards.staff.words.replace(/\n/g, ' · '));
      }
      if (runs('IL-5')) {
        const stack = await page.evaluate((b) => { const p = [...document.querySelectorAll(b + '.hw-pocket[data-item]')].find((e) => /^(rat_tail|bones|copper_ore|trout|bread|shrimp|cooked_shrimp)$/.test(e.getAttribute('data-item'))); return p ? p.getAttribute('data-item') : null; }, B);
        if (stack) await go(page, B + '.hw-pocket[data-item="' + stack + '"]');
        const lore = stack && await wait(page, (b) => !!document.querySelector(b + '.it-lore'), B, 4000) ? await page.$eval(B + '.it-lore', (e) => e.textContent) : null;
        if (!lore) fails.push('IL-5 CONTROL: no description on the stack ' + stack + at); else if (!/[^.][.!?]$/.test(lore)) fails.push('IL-5 the description ends without its period' + at + ': ' + lore);
      }
      if (errors.length) fails.push('IL-1 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('IL-25')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: (e) => { town(e); e.pieces.pieces[0].locked = true; } });
      const at = up && await openBag(page) && await tab(page, 'rares') ? await page.evaluate((b) => { const c = document.querySelector(b + '.hw-pocket[data-piece].is-locked'), k = c && c.querySelector('.hw-lock svg, .hw-lock .hs-glyph'), l = c && c.querySelector('.gm-il');
        return k && l && k.getClientRects().length ? { lock: k.getBoundingClientRect().bottom, level: l.getBoundingClientRect().top } : null; }, B) : null;
      if (!at) fails.push('IL-25 CONTROL: no locked Rare with its padlock and Item Level in the bag');
      /* the number's own ink starts 3 px down its line */
      else if (at.lock > at.level + 3) fails.push('IL-25 the padlock is ' + Math.round(at.lock - at.level) + ' px into its Item Level');
      await ctx.close();
    }
    if (runs('IL-7')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: town });
      const SEEN = (b) => { const c = document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'), k = document.querySelector(b + '.it-chat'), r = (e) => e && e.getClientRects().length > 0 && e.getBoundingClientRect(), q = r(k), w = r(c);
        return { chat: !!w && getComputedStyle(c).opacity !== '0', press: q ? k.textContent : '', home: !!q && !!w && Math.abs(q.left - w.left) < 3 && Math.abs(q.bottom - w.bottom) < 3, hit: !!q && document.elementFromPoint(q.left + 8, q.top + 8) === k, item: !!document.querySelector(b + '.iv-item.is-on') }; };
      if (!up || !(await openBag(page)) || !(await wait(page, () => !!document.querySelector('[data-hs-win="chat"]')))) fails.push('IL-7 CONTROL: the bag and Chat are not both open');
      else {
        const click = async () => { await go(page, B + '.hw-pocket[data-item="iron_helm"]'); return page.evaluate(SEEN, B); };
        const a = await click();
        await shot(page, 'item-over-chat');
        if (a.chat || !a.press || !a.home || !a.hit) fails.push('IL-7 Item Details cuts through Chat: ' + JSON.stringify(a));
        if (a.press) { await go(page, B + '.it-chat'); const b = await page.evaluate(SEEN, B); if (!b.chat || b.item) fails.push('IL-7 the press does not bring Chat back: ' + JSON.stringify(b)); await click(); }
        await go(page, B + '.it-tools [data-hs-act="m-link"]');
        await page.waitForTimeout(400);
        const c = await page.evaluate(SEEN, B), said = await page.evaluate(() => { const f = document.querySelector('[data-hs-win="chat"] .hc-field'); return f ? f.value : null; });
        await shot(page, 'item-linked');
        if (!c.chat || c.item) fails.push('IL-7 Link in Chat leaves the two over each other: ' + JSON.stringify(c));
        if (!/Iron Helm/.test(said || '')) fails.push('IL-7 CONTROL: Chat\'s field holds ' + JSON.stringify(said));
      }
      await ctx.close();
    }
    if (runs('IL-10')) {   // a party invite is the one notice that may stand over a window (tests/iron-top.mjs IT-38)
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: (e) => { town(e); e.party_notices = [{ id: '22222222-0000-4000-8000-000000000001', kind: 'declined', who: 'Rook' }]; } });
      const LINE = (b) => { const l = document.querySelector('.hw-alert'), r = l && l.getBoundingClientRect(), p = document.querySelector(b + '.iv-item.is-on'), q = p && p.getBoundingClientRect(), shown = !!r && r.height > 0 && l.checkVisibility({ visibilityProperty: true, opacityProperty: true });
        return { shown, item: !!q, over: shown && !!q && r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom }; };
      if (!up || !(await openBag(page)) || !(await wait(page, () => !!document.querySelector('.hw-alert')))) fails.push('IL-10 CONTROL: no alert beside the open bag');
      else {
        await page.waitForTimeout(500);
        const before = await page.evaluate(LINE, B);
        await go(page, B + '.hw-pocket[data-item="iron_helm"]');
        const open1 = await page.evaluate(LINE, B);
        await shot(page, 'item-and-alert');
        await page.keyboard.press('Escape'); await page.waitForTimeout(400);
        const after = await page.evaluate(LINE, B);
        if (!before.shown || !open1.item) fails.push('IL-10 CONTROL: ' + JSON.stringify([before, open1]));
        if (open1.over) fails.push('IL-10 an alert lies over Item Details: ' + JSON.stringify(open1));
        if (after.item || !after.shown) fails.push('IL-10 the alert does not come back when Item Details closes: ' + JSON.stringify(after));
      }
      await ctx.close();
    }
    if (runs('IL-11')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: town });
      const FORM = (b) => { const r = document.querySelector(b + '.iv'), w = r && r.closest('.hs-win'), k = r && r.querySelector('.hw-pane.is-on'); return r ? [r.classList.contains('is-folded'), r.getAttribute('data-form'), w.offsetHeight, k && k.getAttribute('data-pane')].join() : ''; };
      const soon = (ask) => Promise.race([ask, new Promise((r) => { setTimeout(() => r('no answer'), 8000); })]);   // a frozen page answers nothing
      if (!up || !(await openWin(page, 't', 'storage')) || !(await wait(page, (b) => !!document.querySelector(b + '.iv.is-folded .hw-pocket[data-item="iron_helm"]'), B))) fails.push('IL-11 CONTROL: no bag beside Storage');
      else {
        await page.waitForTimeout(500);
        const bagForm = await soon(page.evaluate(FORM, B));
        if (!/^true,short,\d+,bag$/.test(bagForm)) fails.push('IL-11 CONTROL: the bag beside Storage reads ' + bagForm);
        for (const tab of ['ring', 'hunt', 'bag']) {
          /* pressed in a task of its own, so a page that never comes back can't hold the test */
          await soon(page.evaluate(([b, k]) => { setTimeout(() => document.querySelector(b + '[data-hs-act="tab"][data-tab="' + k + '"]').click(), 0); }, [B, tab]));
          await new Promise((r) => { setTimeout(r, 200); });
          /* read for a second: a form that is measured wrong turns back and forth, and one look can fall between */
          let now = '';
          for (let i = 0; i < 20 && (!i || now === bagForm.replace(/bag$/, tab)); i++) { now = await soon(page.evaluate(FORM, B)); await new Promise((r) => { setTimeout(r, 50); }); }
          if (now !== bagForm.replace(/bag$/, tab)) { fails.push('IL-11 beside Storage the page "' + tab + '" reads ' + now + ', the bag ' + bagForm); break; }
        }
      }
      await soon(ctx.close());
    }
    if (runs('IL-8', 'IL-9')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: (e) => { town(e); e.name = 'Bartholomew Ironwood'; } });
      const OPEN = (b) => ({ bag: !!document.querySelector(b.trim() + ':not(.is-leaving)'), list: !!document.querySelector(b + '.iv-slot .hw-slotline.is-on') });
      if (!up || !(await openBag(page))) fails.push('IL-8 CONTROL: the Inventory did not open');
      else {
        await go(page, B + '.hw-doll [data-slot="necklace"]');
        const a = await page.evaluate(OPEN, B);
        if (!a.list) fails.push('IL-8 CONTROL: the necklace square opens no list');
        await page.keyboard.press('Escape'); await page.waitForTimeout(400);
        const c = await page.evaluate(OPEN, B);
        if (!c.bag || c.list) fails.push('IL-8 Escape on a slot\'s list leaves ' + JSON.stringify(c));
        if (c.bag) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); if ((await page.evaluate(OPEN, B)).bag) fails.push('IL-8 the next Escape does not close the Inventory'); }
        if (!(await page.evaluate(OPEN, B)).bag) await openBag(page);
        await go(page, B + '.hw-pocket[data-item="apprentice_staff"]');
        for (const id of ['apprentice_staff', 'iron_platebody']) {
          await go(page, B + '.hw-pocket[data-item="' + id + '"]'); await go(page, B + '[data-hs-act="it-wide"]');
          await shot(page, 'item-long-name-all-' + id);
          const cut = await page.evaluate((b) => [...document.querySelectorAll(b + '.it-table tr > :first-child')].flatMap((c) => { const tn = document.createTreeWalker(c, 4).nextNode(); if (!tn) return []; const g = document.createRange();
            return [...tn.data.matchAll(/\S+/g)].filter((m) => { g.setStart(tn, m.index); g.setEnd(tn, m.index + m[0].length); return new Set([...g.getClientRects()].map((r) => Math.round(r.top))).size > 1; }).map((m) => m[0]); }), B);
          if (cut.length) fails.push('IL-9 Compare All Stats breaks ' + cut.join(', ') + ' on ' + id);
          await go(page, B + '[data-hs-act="it-wide"]');
        }
        await go(page, B + '.hw-pocket[data-item="apprentice_staff"]');
        /* the fixture's four heroes are alike, so a second press (another hero's, as on a sword Liss needs) is set beside the first */
        await page.evaluate((b) => { const f = document.querySelector(b + '.it-first'), two = f.firstElementChild.cloneNode(true); two.textContent = 'Give to Liss'; f.prepend(two); }, B);
        await shot(page, 'item-long-name');
        const n = await page.evaluate((b) => [...document.querySelectorAll(b + '.it-acts button')].map((x) => { const g = document.createRange(); g.selectNodeContents(x); const w = g.getBoundingClientRect(), r = x.getBoundingClientRect(); return { say: x.textContent, cut: w.left < r.left || w.right > r.right || x.scrollWidth > x.clientWidth, w: [w.left, w.right, r.left, r.right, x.scrollWidth, x.clientWidth].map(Math.round).join() }; }), B);
        if (!n.some((x) => /Bartholomew Ironwood/.test(x.say))) fails.push('IL-9 CONTROL: no press names the hero: ' + n.map((x) => x.say).join(' | '));
        for (const x of n) if (x.cut) fails.push('IL-9 a press cuts its words: ' + x.say + ' ' + x.w);
      }
      await ctx.close();
    }
    if (runs('IL-6')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: (e) => { bag(e); e.equipment = { weapon: 'stone_maul' }; } });
      if (!up || !(await openBag(page))) fails.push('IL-6 CONTROL: the hunt\'s Inventory did not open');
      else {
        await go(page, B + '.hw-doll [data-slot="shield"]');
        await shot(page, 'item-hunt-shield');
        const words = await page.evaluate((b) => { const e = document.querySelector(b + '.iv-slot'); return e ? e.innerText : ''; }, B);
        if (!/Primer/i.test(words)) fails.push('IL-6 CONTROL: the slot lists no off-hand piece: ' + words);
        if (/Take gear off/i.test(words) || !/change your role/i.test(words)) fails.push('IL-6 a shield to put on is held off by: ' + words.replace(/\n/g, ' · '));
      }
      await ctx.close();
      /* a helmet the hero on screen has and the others lack goes on one in one press (4030-item-wear.sql), and a reason stands once: its
         foot said "Give to a Hero" and under it "Deposit, Give to a Hero", both Available in Town (H174) */
      const two = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: bag, names: { 1: 'Mira', 2: 'Wren', 3: 'Bram' }, each: (e, slot) => { e.equipment = { weapon: 'bronze_sword', helmet: slot ? null : 'iron_helm' }; } });
      if (!two.up || !(await openBag(two.page))) fails.push('IL-6 CONTROL: the second hunt\'s Inventory did not open');
      else {
        await go(two.page, B + '.hw-pocket[data-item="iron_helm"]');
        await shot(two.page, 'item-hunt-give');
        const r = await two.page.evaluate((b) => { const e = document.querySelector(b + '.iv-item.is-on'); return e && { first: e.querySelector('.it-first').textContent, why: [...e.querySelectorAll('.it-why .ik-row')].map((x) => x.textContent) }; }, B);
        if (!r || !/Equip on /.test(r.first)) fails.push('IL-6 CONTROL: no hero to give the helmet to: ' + JSON.stringify(r));
        else if (r.why.filter((x) => /Available in Town/.test(x)).length !== 1 || !/Equip.*Give to a Hero/.test(r.why.join(' '))) fails.push('IL-6 why it cannot be put on or given stands twice: ' + r.why.join(' | '));
        /* a lock and a Loot Rule are taken in a hunt too (4031-account-item-rules.sql) */
        const rule = await two.page.evaluate((b) => { const e = document.querySelector(b + '.iv-item.is-on [data-ask="rule"]'); return e && !e.disabled; }, B);
        if (!rule || /Loot Rule/.test(r.why.join(' '))) fails.push('IL-6 Loot Rule is off in a hunt: ' + (r ? r.why.join(' | ') : ''));
      }
      await two.ctx.close();
    }
    /* the two ways a piece leaves for another hero: on it in one press, and Give in the hero list */
    if (runs('IL-22')) for (const [way, verb, doors] of [['Equip', 'hr_item_wear', ['.it-first [data-hs-act="it-equip"]']], ['Give', 'hr_item_give', ['[data-ask="give"]', '[data-hs-act="m-give"]']]]) {
      const { ctx, page, s, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: town, names: { 1: 'Mira', 2: 'Wren', 3: 'Bram' }, each: (e, slot) => { e.equipment = { weapon: 'bronze_sword', helmet: slot ? null : 'iron_helm' }; } });
      if (!up || !(await openBag(page))) fails.push('IL-22 CONTROL: the Inventory did not open');
      else {
        await go(page, B + '.hw-pocket[data-item="iron_helm"]');
        const press = doors.map((d) => B + d + ':not([disabled])'), last = press.pop();
        for (const d of press) await go(page, d);
        if (!(await page.$(last))) fails.push('IL-22 CONTROL: no hero for the helmet by ' + way);
        else {
          s.answer = Object.assign({}, s.answer, { [verb]: () => { s.env.inventory = Object.fromEntries(Object.entries(s.env.inventory).filter(([k]) => k !== 'iron_helm')); return { ok: true, qty: 1, wore: 'iron_helm', off: [], stored: [] }; } });
          await page.click(last);
          if (!(await wait(page, (b) => !document.querySelector(b + '.hw-pocket[data-item="iron_helm"]'), B, 6000))) fails.push('IL-22 CONTROL: the helmet stayed in the bag after ' + way);
          await page.waitForTimeout(500);
          await shot(page, 'item-' + way.toLowerCase() + '-other');
          const on = await page.evaluate((b) => { const e = document.querySelector(b + '.iv-item.is-on'); return e ? e.innerText.replace(/\n/g, ' · ').slice(0, 90) : ''; }, B);
          if (on) fails.push('IL-22 after ' + way + ' to another hero the window stands on ' + on);
        }
      }
      await ctx.close();
    }
    if (runs('IL-12')) {
      const { ctx, page, s, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: (e) => { bag(e); e.pieces.pieces[0].base = 'iron_helm'; e.pieces.pieces.push({ ...e.pieces.pieces[0], id: RARE.replaceAll('4', '5'), base: 'shortbow', slot: 'weapon' }); } });
      if (!up || !(await openBag(page))) fails.push('IL-12 CONTROL: the hunt\'s Inventory did not open');
      else {
        await go(page, B + '[data-piece="' + RARE + '"]');
        const press = B + '.iv-item.is-on [data-hs-act="primary"]:not([disabled])';
        if (!(await page.$(press))) fails.push('IL-12 CONTROL: the Rare has no Equip: ' + await page.evaluate((b) => (document.querySelector(b + '.iv-item') || {}).innerText, B));
        else {
          await shot(page, 'item-hunt-equip-before');
          /* the server takes the piece when the press reaches it: gone any sooner, a poll in between closes Item Details under the press */
          await page.route(/\/(functions|rest)\/v1\//, (q) => { if ((q.request().postData() || '').includes(RARE)) s.env.pieces.pieces = s.env.pieces.pieces.filter((p) => p.id !== RARE); return q.fallback(); });
          await go(page, press); await page.waitForTimeout(900);
          await shot(page, 'item-hunt-equip-after');
          const r = await page.evaluate((b) => { const on = document.querySelector(b + '.iv-item.is-on'), line = [...document.querySelectorAll(b + '.hh-intent-msg')].find((x) => x.textContent && x.getBoundingClientRect().height); return { on: on ? on.innerText.slice(0, 60) : null, line: line ? line.textContent : null }; }, B);
          if (r.on || !/within a minute/.test(r.line || '')) fails.push('IL-12 after Equip in a hunt the window reads ' + JSON.stringify(r));
          if (!r.on) await go(page, B + '.hw-pocket[data-item="apprentice_staff"]');
          const next = await page.evaluate((b) => { const e = document.querySelector(b + '.iv-item.is-on'); return e ? e.innerText : ''; }, B);
          if (r.on || !/staff/i.test(next) || /within a minute/.test(next)) fails.push('IL-12 the next item opened reads ' + next.replace(/\n/g, ' · '));
        }
      }
      await ctx.close();
    }
    /* IL-24 BOTH ITEMS SIDE BY SIDE (owner 2026-12-25: "instead of Trade-off, hit "compare""): a Trade-off reads Compare; every verdict opens the two items; the
       worn slot it is read against shows the same under the pointer, and its plain card with nothing open */
    if (runs('IL-24')) {
      const { ctx, page, up, errors } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: (e) => { town(e); e.equipment = { weapon: 'oak_staff', body: 'banded_robe_body' }; e.inventory = Object.assign({}, e.inventory, { banded_platebody: 1 }); } });
      const READ = (b) => ({ ends: [...document.querySelectorAll(b + '.it-rows .it-v')].map((e) => e.textContent.trim()), heads: [...document.querySelectorAll('.pv-over .pv-head b')].map((e) => e.textContent), tip: [...document.querySelectorAll('.hw-tip.is-on .pv-head b')].map((e) => e.textContent) });
      if (!up || !(await openBag(page))) fails.push('IL-24 CONTROL: the Inventory did not open');
      else {
        await page.hover(B + '.hw-doll [data-slot="body"]'); await page.waitForTimeout(400);
        const bare = await page.evaluate(READ, B);
        await go(page, B + '.hw-pocket[data-item="banded_platebody"]');
        const side = await page.evaluate(READ, B);
        await page.hover(B + '.hw-doll [data-slot="body"]'); await page.waitForTimeout(900);
        const over = await page.evaluate(READ, B);
        await go(page, B + '.it-rows > li:nth-child(2) .it-v'); await page.waitForTimeout(500);
        const both = await page.evaluate(READ, B);
        await shot(page, 'item-side-by-side');
        await page.keyboard.press('Escape'); await page.waitForTimeout(300);
        const shut = await page.evaluate(READ, B), open24 = await page.$(B + '.iv-item.is-on');
        if (bare.tip.length) fails.push('IL-24 a worn slot compares with nothing open: ' + bare.tip);
        if (side.ends.length !== 4 || side.ends.some((x) => /Trade-off/i.test(x)) || !side.ends.includes('Compare')) fails.push('IL-24 a Trade-off reads ' + side.ends);
        for (const [what, got] of [['the pointer over the worn body', over.tip], ['a verdict pressed', both.heads]]) if (got.join() !== 'Banded Robe Top,Banded Platebody') fails.push('IL-24 ' + what + ' shows ' + JSON.stringify(got));
        if (shut.heads.length || !open24) fails.push('IL-24 Escape closes more than the comparison');
      }
      if (errors.length) fails.push('IL-24 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('IL-13')) for (const viewport of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      const { ctx, page, up } = await open({ viewport, before: iron, shippedFonts: true, mutateEnv: (e) => { town(e); e.equipment = { weapon: 'bronze_sword', body: 'bronze_platebody', ammo: 'mithril_whetstone' };
        Object.assign(e.pieces.pieces[0], { base: 'leather_boots', slot: 'boots', il: 0 }); e.inventory = Object.assign({}, e.inventory, { iron_whetstone: 50, chalked_fire_rune: 90 });
        e.imbues = { worn: { body: { imbue: 'iron_ward_1', band: 20, quality: 'plain', ms_left: 72000000 } }, fees: {}, wearable: {} }; } });
      const at = ' at ' + viewport.width + ': ', said = () => page.evaluate((b) => { const e = document.querySelector(b + '.iv-item.is-on'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; }, B);
      if (!up || !(await openBag(page))) fails.push('IL-13 CONTROL: the Inventory did not open' + at);
      else {
        await go(page, B + '.hw-doll [data-slot="body"]');
        const body = await said();
        await shot(page, 'item-' + viewport.width + '-worn-body');
        if (!/Max Health \+4\.6%/i.test(body)) fails.push('IL-13 a plate body does not say what it gives' + at + body);
        /* an Imbuement's name and hours printed over the word Imbuement in the 390 px it has beside Chat on a 1536 screen (played 2026-12-30) */
        const laid = await page.evaluate((b) => { const pane = document.querySelector(b + '.iv-item.is-on'), was = pane.style.width; pane.style.width = '390px'; const out = [...document.querySelectorAll(b + '.iv-item.is-on .it-two > .ik-row')].map((e) => { const box = (x) => { const g = document.createRange(); g.selectNodeContents(x); return g.getBoundingClientRect(); }, k = box(e.firstElementChild), v = box(e.lastElementChild); return [e.textContent, v.left < k.right + 2 && v.top < k.bottom - 2 && k.top < v.bottom - 2]; }); pane.style.width = was; return out; }, B);
        if (!laid.some((r) => /Iron Ward/.test(r[0]))) fails.push('IL-13 CONTROL: no Imbuement on the plate' + at + body);
        if (laid.some((r) => r[1])) fails.push('IL-13 a value lies over its label' + at + JSON.stringify(laid.filter((r) => r[1])));
        await go(page, B + '[data-hs-act="it-wide"]');
        const over = await page.evaluate((b) => [...document.querySelectorAll(b + '.it-over > td')].map((c) => { c.style.fontSize = '125%';   /* room for a machine whose letters run wider: on GitHub's the word just fitted */ const g = document.createRange(); g.selectNodeContents(c); return [c.textContent, new Set([...g.getClientRects()].map((r) => Math.round(r.top))).size]; }), B);
        await shot(page, 'item-' + viewport.width + '-worn-body-all');
        if (!over.some((c) => c[0] === 'Equipped')) fails.push('IL-13 CONTROL: nobody reads Equipped' + at + JSON.stringify(over));
        if (over.some((c) => c[0] === 'Equipped' && c[1] !== 1)) fails.push('IL-13 "Equipped" breaks' + at + JSON.stringify(over));
        await go(page, B + '[data-piece="' + RARE + '"]');
        const boots = await said();
        await shot(page, 'item-' + viewport.width + '-rare-one');
        if (!/Item Level 14(?!\d)/i.test(boots)) fails.push('IL-13 a Level 1 Rare says no Item Level' + at + boots);
        await go(page, B + '.hw-pocket[data-item="iron_whetstone"]');
        const stone = await said();
        await shot(page, 'item-' + viewport.width + '-whetstone');
        if (!/Damage \+1\.4%.*Damage −2\.9% Downgrade/i.test(stone)) fails.push('IL-13 a weaker Whetstone\'s row' + at + stone);
        await go(page, B + '.hw-pocket[data-item="chalked_fire_rune"]');
        const rune = await said();
        await shot(page, 'item-' + viewport.width + '-rune');
        if (!/Rune/i.test(rune) || /Cannot Equip|No Matching Weapon|Equipment Comparison/i.test(rune)) fails.push('IL-13 a rune is compared as gear' + at + rune);
      }
      await ctx.close();
    }
    if (runs('IL-14')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: (e) => { town(e); e.equipment = { weapon: 'bronze_sword', shield: 'ironbound_shield' }; e.inventory = Object.assign({}, e.inventory, { stone_maul: 1 }); } });
      if (!up || !(await openBag(page))) fails.push('IL-14 CONTROL: the Inventory did not open');
      else {
        await go(page, B + '.hw-pocket[data-item="stone_maul"]', { button: 'right' });
        await go(page, '.hw-menu [data-hs-act="m-equip"]:not([disabled])');
        await shot(page, 'item-1366-menu-equip-asks');
        const r = await page.evaluate((b) => { const e = document.querySelector(b + '.iv-item.is-on'), q = e && e.querySelector('.it-ask'); return { ask: q ? q.innerText.replace(/\s+/g, ' ') : '', all: e ? e.innerText.replace(/\s+/g, ' ') : '' }; }, B);
        if (!/Removes Ironbound Shield/i.test(r.ask) || /Press Confirm/i.test(r.all)) fails.push('IL-14 the menu\'s Equip of a two-handed weapon reads ' + JSON.stringify(r));
      }
      await ctx.close();
    }
    if (runs('IL-15')) for (const lang of ['en', 'pl-PL', 'pt-BR']) {
      const speak = (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (l !== 'en') localStorage.setItem('hr.lang', l + '@1'); }, lang);
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: speak, shippedFonts: true, mutateEnv: (e) => { town(e); e.state.level_xp = LEVEL_5_XP * 9000; e.equipment = { weapon: 'stone_maul', body: 'bronze_platebody' }; e.inventory = Object.assign({}, e.inventory, { studded_body_fine: 1, steel_sword: 1, archmage_cloak: 1, iron_platebody: 1 }); } });
      if (!up || !(await openBag(page))) fails.push('IL-15 CONTROL: the Inventory did not open in ' + lang);
      /* three long numbers on a short screen's one line: a row says fewer, not more lines (no item in this party's bag moves three at once since gear counts twice) */
      const said = await page.evaluate(async () => {
        const { rowHtml } = await import(new URL('src/shell/windows/inventory/iron-item.js', location.href).href + '').catch((e) => ({ rowHtml: () => 'CONTROL: ' + e.message }));
        const r = { verdict: 'upgrade', gain: [], lost: [], levels: 0, changes: ['magicStrB', 'critB', 'defB'].map((key) => ({ key, delta: 12, main: true })) };
        return [1, 9].map((lines) => rowHtml(r, 3, lines).split('<b').length - 1);
      });
      if (!(said[0] >= 1 && said[0] < said[1] && said[1] === 3)) fails.push('IL-15 a row on one line says ' + said[0] + ' numbers, on nine ' + said[1]);
      if (up) for (const id of ['studded_body_fine', 'archmage_cloak', 'steel_sword', 'iron_platebody']) {
        await go(page, B + '.hw-pocket[data-item="' + id + '"]');
        await shot(page, 'item-1366-' + lang + '-' + id);
        const bad = await page.evaluate(([b, id]) => {
          const pane = document.querySelector(b + '.iv-item.is-on'), body = pane && pane.querySelector('.it-body'), plate = pane && pane.querySelector('.ik-plate');
          if (!body) return ['CONTROL: no Item Details'];
          const f = body.getBoundingClientRect(), words = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, out = [];
          if (body.querySelectorAll('.it-rows > li').length !== 4) out.push('CONTROL: not four heroes');
          if (id === 'steel_sword' && body.querySelectorAll('.it-chg .is-loss').length < 4) out.push('a one-handed weapon over a two-handed one does not name the empty off-hand');
          if ([...body.querySelectorAll('.it-rows > li')].some((e) => e.getBoundingClientRect().bottom > f.bottom + 1)) out.push('a hero is out of view');
          for (const e of body.querySelectorAll('.ik-row > :last-child, .it-v, .it-chg > *')) if (words(e).right > f.right + 1) out.push('cut: ' + e.textContent);
          for (const e of body.querySelectorAll('.it-rows > li')) if (words(e.querySelector('.it-chg')).right > e.querySelector('.it-v').getBoundingClientRect().left) out.push('under the verdict: ' + e.textContent);
          for (const e of body.querySelectorAll('.it-rest > *')) if (e.scrollWidth > e.clientWidth + 1 || words(e).right > e.getBoundingClientRect().right) out.push('press cut: ' + e.textContent);
          const lit = body.closest('.iv-item').querySelector('.hw-primary'), cell = document.querySelector(b + '.hw-pocket.is-cur'), worn = document.querySelector(b + '.hw-slot.is-versus');
          if (id === 'iron_platebody' && !lit) out.push('CONTROL: a plain upgrade has no lit press');
          if (lit && !/btn-sel\.png/.test(getComputedStyle(lit).borderImageSource)) out.push('the lit press has no ember line');
          if (!cell || getComputedStyle(cell).boxShadow === 'none') out.push('the open item has no ring');
          if (worn && getComputedStyle(worn).boxShadow === 'none') out.push('the worn piece has no ring');
          const p = words(plate), r = plate.getBoundingClientRect();
          if (p.left < r.left + 1 || p.right > r.right - 1 || (getComputedStyle(plate).overflow !== 'visible' && plate.scrollWidth > plate.clientWidth + 1)) out.push('the title is cut');
          return out;
        }, [B, id]);
        if (bad.length) fails.push('IL-15 ' + id + ' in ' + lang + ': ' + bad.slice(0, 4).join(', '));
      }
      await ctx.close();
    }
    if (runs('IL-18')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 641 }, before: (pg) => pg.addInitScript(() => { localStorage.setItem('hr-ui-skin', 'iron'); localStorage.setItem('hr.lang', 'pt-BR@1'); }), shippedFonts: true, mutateEnv: (e) => {
        town(e); e.equipment = { weapon: 'bronze_sword', body: 'bronze_platebody' };
        e.pieces.pieces = [Object.assign({}, e.pieces.pieces[0], { base: 'adept_body', slot: 'body', rarity: 'signature', signature: 'lamplighters_robe', traits: [], sell: 900 })];
      } });
      if (!up || !(await openBag(page))) fails.push('IL-18 CONTROL: the Inventory did not open');
      else {
        await tab(page, 'rares');
        await page.hover(B + '.hw-pockets > li[data-piece]');
        await wait(page, () => !!document.querySelector('.hw-tip.is-on'), null, 4000);
        await shot(page, 'item-card-641-pt');
        const c = await page.evaluate(() => { const e = document.querySelector('.hw-tip.is-on'), r = e && e.getBoundingClientRect(); return e && { rows: e.children.length, top: Math.round(r.top), foot: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }; });
        if (!c || c.rows < 8) fails.push('IL-18 CONTROL: no long card: ' + JSON.stringify(c));
        else if (c.top < 0 || c.foot > 641 || c.left < 0 || c.right > 1366) fails.push('IL-18 the card runs off the page: ' + JSON.stringify(c));
        /* a shorter page yet: only its comparison in two columns keeps it whole */
        await page.setViewportSize({ width: 1366, height: 566 }); await page.mouse.move(2, 2); await page.waitForTimeout(300);
        await tab(page, 'rares');
        await page.hover(B + '.hw-pockets > li[data-piece]');
        await wait(page, () => !!document.querySelector('.hw-tip.is-on'), null, 4000);
        const low = await page.evaluate(() => { const r = document.querySelector('.hw-tip.is-on').getBoundingClientRect(); return { top: Math.round(r.top), foot: Math.round(r.bottom) }; });
        if (low.top < 0 || low.foot > 566) fails.push('IL-18 on a page 566 px tall the card runs off: ' + JSON.stringify(low));
      }
      await ctx.close();
    }
    if (runs('IL-19')) for (const lang of ['en', 'pl-PL', 'pt-BR']) {
      const speak = (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (l !== 'en') localStorage.setItem('hr.lang', l + '@1'); }, lang);
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 641 }, before: speak, shippedFonts: true, mutateEnv: (e) => {
        town(e); e.equipment = { weapon: 'bronze_sword', ring1: 'copper_ring' };
        e.pieces.pieces = [Object.assign({}, e.pieces.pieces[0], { base: 'bronze_rimmed_shield', slot: 'shield', il: 10, sell: 900, traits: [{ id: 'stand_between', rank: 1 }] }),
          Object.assign({}, e.pieces.pieces[0], { id: RARE.slice(0, -1) + '5', base: 'copper_ring', slot: 'ring', il: 10, sell: 900, traits: [{ id: 'banded_oath', rank: 1 }], worn: { slot: 0, equip_slot: 'ring1' } })];
      } });
      if (!up || !(await openBag(page))) fails.push('IL-19 CONTROL: the Inventory did not open in ' + lang);
      else {
        await go(page, B + '.hw-pockets > li[data-piece]');
        await page.evaluate((b) => { const r = document.querySelector(b + '.iv-item .it-needs'); if (r) r.scrollIntoView({ block: 'center' }); }, B);
        await shot(page, 'item-stack-641-' + lang);
        const c = await page.evaluate((b) => { const p = document.querySelector(b + '.iv-item.is-on'), r = p && p.querySelector('.it-facts .it-needs'); return { row: r ? r.innerText.replace(/\s+/g, ' ') : '', wide: r ? r.scrollWidth - r.clientWidth : 0 }; }, B);
        /* the row's hover card is the worn Trait's own, and lists every Trait of the kind */
        if (c.row) await page.hover(B + '.iv-item.is-on .it-facts .it-needs'); await page.waitForTimeout(400);
        c.tip = await page.evaluate(() => [...document.querySelectorAll('.hw-tip.is-on .hw-tip-line')].map((e) => e.innerText.replace(/\s+/g, ' ')).filter((x) => x.includes(', ')).join(' / '));
        if (!/\(.+\)/.test(c.row) || (lang === 'en' && !/^Doesn't Stack With Banded Oath \(.*Copper Ring\)$/i.test(c.row)) || c.wide > 1) fails.push('IL-19 in ' + lang + ' the worn ring that takes the Trait\'s place reads ' + JSON.stringify(c));
        if (c.tip.split(', ').length < 2) fails.push('IL-19 in ' + lang + ' the worn Trait\'s card names what it never stacks with as ' + JSON.stringify(c.tip));
      }
      await ctx.close();
    }
    if (runs('IL-16')) for (const lang of ['en', 'pl-PL', 'pt-BR']) {
      const speak = (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (l !== 'en') localStorage.setItem('hr.lang', l + '@1'); }, lang);
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 641 }, before: speak, shippedFonts: true, mutateEnv: (e) => { town(e); } });
      /* `foot`: scrolled to its foot and read as that scroll is told, before the next repaint writes the line anyway */
      const read = (foot = false) => page.evaluate(async ([b, down]) => {
        const p = document.querySelector(b + '.iv-item.is-on'), body = p && p.querySelector('.it-body');
        if (!body) return null;
        if (down) await new Promise((r) => { body.addEventListener('scroll', r, { once: true }); setTimeout(r, 1000); body.scrollTop = body.scrollHeight; });
        const says = p.querySelector('.it-below > *'), line = (says || p.querySelector('.it-acts')).getBoundingClientRect().top, words = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
        const btns = [...p.querySelectorAll('.it-acts button')];
        const pl = p.querySelector('.ik-plate'), was = p.style.width;   // at the 390 px it has beside Chat on a 1536 screen
        p.style.width = '390px';
        const pw = words(pl), pr = pl.getBoundingClientRect(), title = (getComputedStyle(pl).overflow === 'visible' || pl.scrollWidth <= pl.clientWidth + 1) && pw.left > pr.left && pw.right < pr.right;
        p.style.width = was;
        return { title, says: says ? says.textContent : '', under: [...p.querySelectorAll('.it-rows > li')].filter((e) => e.getBoundingClientRect().bottom > line + 2).length, acts: btns.map((e) => e.getAttribute('data-hs-act')),
          cut: btns.concat(says || []).filter((e) => words(e).left < e.getBoundingClientRect().left || words(e).right > e.getBoundingClientRect().right).map((e) => e.textContent) };
      }, [B, foot]);
      if (!up || !(await openBag(page))) fails.push('IL-16 CONTROL: the Inventory did not open in ' + lang);
      else for (const [what, sel] of [['a helmet', '.hw-pocket[data-item="iron_helm"]'], ['a Rare', '.hw-pockets > li[data-piece]'], ['a Rare on a 530 px page', '.hw-pockets > li[data-piece]']]) {
        const at = ' for ' + what + ' in ' + lang, low = what.endsWith('page'), rare = what.startsWith('a Rare');
        /* since week audit 89 the window ends at the page's foot, so at 641 every hero is in view and only a lower page puts some under the presses */
        if (low) { await page.setViewportSize({ width: 1366, height: 530 }); await page.waitForTimeout(300); await go(page, B + '.hw-pocket[data-item="iron_helm"]'); }
        await go(page, B + sel);
        await shot(page, 'item-641-' + lang + '-' + what.slice(2));
        const shut = await read();
        if (!shut) { fails.push('IL-16 CONTROL: no Item Details' + at); continue; }
        if (!shut.title) fails.push('IL-16 the title is cut' + at);
        if (shut.acts.join() !== (rare ? 'primary,it-sell,it-rework,it-rest' : 'primary,it-sell,it-rest')) fails.push('IL-16 the presses beside More read ' + shut.acts.join() + at);
        if (shut.under ? !shut.says.includes(String(shut.under)) : shut.says) fails.push('IL-16 ' + shut.under + ' heroes are under the presses and the line says "' + shut.says + '"' + at);
        if (rare && !low && shut.under) fails.push('IL-16 ' + shut.under + ' heroes are under the presses at 641' + at);
        if (low && !shut.under) fails.push('IL-16 CONTROL: every hero is in view' + at);
        if (shut.says) {
          const wheel = await read(true);
          if (wheel.under || wheel.says) fails.push('IL-16 scrolled to its foot the line still says "' + wheel.says + '"' + at);
          await page.evaluate((b) => { document.querySelector(b + '.it-body').scrollTop = 0; }, B);
          await page.waitForTimeout(150);
          await go(page, B + '.it-below > *');
          const foot = await read();
          if (foot.under || foot.says) fails.push('IL-16 the line leaves ' + foot.under + ' heroes out of view and says "' + foot.says + '"' + at);
        }
        await go(page, B + '[data-hs-act="it-rest"]');
        const all = await read();
        for (const act of rare ? ['it-market', 'it-store'] : ['it-market', 'deposit-one', 'it-ask']) if (!all.acts.includes(act)) fails.push('IL-16 More does not hold ' + act + at);
        const cut = [...new Set(shut.cut.concat(all.cut))];
        if (cut.length) fails.push('IL-16 press cut: ' + cut.join(', ') + at);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(250);
        const back = await read();
        if (!back || back.acts.length !== shut.acts.length) fails.push('IL-16 Escape with More open leaves ' + (back ? back.acts.join() : 'no window') + at);
      }
      if (lang === 'en') {
        await page.setViewportSize({ width: 1366, height: 768 });
        await page.waitForTimeout(900);
        await go(page, B + '.hw-pocket[data-item="iron_helm"]');
        const tall = await read();
        if (!tall || tall.acts.includes('it-rest') || tall.acts.length < 5) fails.push('IL-16 at 1366 x 768 the presses read ' + (tall && tall.acts.join()));
      }
      await ctx.close();
    }
    if (runs('IL-26')) for (const [weapon, want, shut] of [['steel_sword_fine', 'Masterwork Steel Sword Upgrade for Maren, Oswin'], ['mithril_sword', ''], ['steel_sword_fine', '', true]]) {   // `shut`: as shipped, the jobs closed
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: shut ? iron : reopened(iron), shippedFonts: true, names: { 0: 'Maren', 1: 'Oswin', 2: 'Tilda', 3: 'Corvin' },
        each: (e, slot) => { e.equipment = { weapon: slot < 2 ? weapon : 'willow_wand' }; }, mutateEnv: (e) => { town(e); e.state.level_xp = charXpForLevel(52); e.inventory = { ...e.inventory, iron_helm: 1, steel_sword: 1 }; e.pieces.pieces = []; } });
      const at = ' beside a ' + weapon;
      if (!up || !(await openBag(page))) { fails.push('IL-26 CONTROL: the Inventory did not open'); await ctx.close(); continue; }
      const flat = (q) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.innerText.replace(/\s+/g, ' ')).filter((x) => /Masterwork/.test(x)).join(' / '), q);
      await page.hover(B + '.hw-pocket[data-item="steel_sword"]'); await page.waitForTimeout(400);
      const tip = await flat('.hw-tip.is-on .hw-tip-line.is-row');
      await go(page, B + '.hw-pocket[data-item="steel_sword"]');
      const win = await flat(B + '.iv-item.is-on .it-made');
      await shot(page, 'item-made-' + weapon);
      if (tip !== want || win !== want) fails.push('IL-26 a plain Steel Sword' + at + ' reads ' + JSON.stringify([tip, win]) + ', want ' + JSON.stringify(want));
      await ctx.close();
    }
    if (runs('IL-17')) {
      const sig = (n, base, signature) => ({ id: RARE.slice(0, -1) + n, base, slot: 'necklace', rarity: 'signature', signature, traits: [], il: 60, worn: null, escrow: null, sell: 900 });
      for (const [what, weapon, ability, red] of /* an old bar's Flame Strike plays as Spirit Blades' own Burning Blades; a weapon with neither reads both */
        [['Burning Blades on the bar', 'iron_spirit_blades', 'burning_blades', false], ['an old bar\'s Flame Strike', 'iron_spirit_blades', 'flame_strike', false], ['no Burning Blades on the bar', 'iron_spirit_blades', 'mend', true], ['a hammer', 'iron_warhammer', 'flame_strike', true]]) {
        const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: (e) => {
          town(e); e.equipment = { weapon }; e.pieces.pieces = [sig(1, 'cobalt_necklace', 'kobold_idol'), Object.assign(sig(2, 'mithril_belt', 'cairn_belt'), { slot: 'belt' })];
          e.hunt_settings = Object.assign({}, e.hunt_settings, { slots: e.hunt_settings.slots.map((x) => (x && x.action && x.action.type === 'ability' ? Object.assign({}, x, { action: Object.assign({}, x.action, { id: ability }) }) : x)) });
        } });
        if (!up || !(await openBag(page))) { fails.push('IL-17 CONTROL: the Inventory did not open'); await ctx.close(); continue; }
        await go(page, B + '[data-piece="' + RARE.slice(0, -1) + '1"]');
        await shot(page, 'item-signature-' + what.replace(/ /g, '-').toLowerCase());
        const row = await page.evaluate((b) => { const e = document.querySelector(b + '.iv-item.is-on .it-needs'), v = e && e.lastElementChild; return e && { words: e.innerText.replace(/\s+/g, ' '), red: v.classList.contains('is-loss'), whole: e.scrollWidth <= e.clientWidth + 1 }; }, B);
        if (!row || !/Burning Blades or Frozen Blades \(Spirit Blades\)/.test(row.words) || /Flame Strike or Rime Strike/.test(row.words) !== (weapon !== 'iron_spirit_blades') || !row.whole) fails.push('IL-17 Kobold Idol with ' + what + ' names its ability as ' + JSON.stringify(row));
        else if (row.red !== red) fails.push('IL-17 Kobold Idol with ' + what + ' is ' + (row.red ? 'red' : 'not red') + ': ' + row.words);
        await go(page, B + '[data-piece="' + RARE.slice(0, -1) + '2"]');
        const none = await page.evaluate((b) => { const e = document.querySelector(b + '.iv-item.is-on'); return e && { effect: /Signature Effect/i.test(e.innerText), row: !!e.querySelector('.it-needs') }; }, B);
        if (!none || !none.effect) fails.push('IL-17 CONTROL: Cairn Belt is not open');
        else if (none.row) fails.push('IL-17 Cairn Belt, whose rule starts from no ability, names one');
        await ctx.close();
      }
    }
    if (runs('IL-20')) for (const lang of ['en', 'pt-BR', 'pl-PL']) {
      const speak = (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (l !== 'en') localStorage.setItem('hr.lang', l + '@1'); }, lang);
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: speak, shippedFonts: true, mutateEnv: (e) => { town(e); e.inventory = Object.assign({}, e.inventory, { bellows_ring: 1 }); } });
      if (!up || !(await openBag(page))) { fails.push('IL-20 CONTROL: the Inventory did not open in ' + lang); await ctx.close(); continue; }
      await go(page, B + '.hw-pocket[data-item="bellows_ring"]');
      await shot(page, 'item-surge-' + lang);
      const r = await page.evaluate((b) => {
        const n = document.querySelector(b + '.iv-item.is-on .it-trait.is-perk'), out = [];
        for (let e = n && n.nextElementSibling; e && e.matches('.ik-row'); e = e.nextElementSibling) out.push({ label: e.children[0].innerText, value: e.children[1].innerText, flat: e.getBoundingClientRect().height < 30 });
        return { name: n && n.innerText.trim(), rows: out };
      }, B);
      if (!r.name || r.rows.length !== 2 || !/^6[.,]7%$/.test(r.rows[0].value) || r.rows[1].value !== '+50%' || r.rows.some((x) => !x.label || !x.flat)) fails.push('IL-20 Surge in ' + lang + ' reads ' + JSON.stringify(r));
      await ctx.close();
    }
    if (runs('IL-24')) for (const lang of ['en', 'pt-BR', 'pl-PL']) {
      const speak = (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (l !== 'en') localStorage.setItem('hr.lang', l + '@1'); }, lang), id = 'imbue_thrift_3';
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: speak, shippedFonts: true, mutateEnv: (e) => { town(e); e.inventory = Object.assign({}, e.inventory, { [id]: 2 }); } });
      if (!up || !(await openBag(page))) { fails.push('IL-24 CONTROL: the Inventory did not open in ' + lang); await ctx.close(); continue; }
      for (const [where, at, facts] of [['Inventory', B + '.hw-pocket[data-item="' + id + '"]', B + '.iv-item.is-on .it-two'], ['Shop', '[data-hs-win="shop"] [data-hs-act="good"][data-item="' + id + '"]', '[data-hs-win="shop"] .sp-pan .sp-pairs']]) {
        if (where === 'Shop') {
          await page.keyboard.press('Escape');
          if (!(await openWin(page, 'v', 'shop')) || !(await wait(page, () => !!document.querySelector('[data-hs-win="shop"] .sp-sign[data-tab="sell"]'), null, 8000))) { fails.push('IL-24 CONTROL: the Shop did not open in ' + lang); break; }
          await go(page, '[data-hs-win="shop"] .sp-sign[data-tab="sell"]');
        }
        await page.hover(at);
        await page.waitForTimeout(250);
        const card = await page.evaluate(() => { const c = document.querySelector('.hw-tip.is-on'), n = c && c.querySelector('.hw-tip-need'), e = c && c.querySelector('.hw-tip-rule'); return n && e ? { short: n.classList.contains('is-short'), under: n.getBoundingClientRect().top >= e.getBoundingClientRect().bottom - 1, does: /%/.test(e.textContent), says: n.textContent } : null; });
        if (!card || !card.short || !card.under || !card.does) fails.push('IL-24 the card in the ' + where + ' in ' + lang + ' reads ' + JSON.stringify(card));
        await go(page, at);
        await shot(page, 'item-imbue-over-' + where + '-' + lang);
        const r = await page.evaluate((q) => {
          const box = [...document.querySelectorAll(q)].at(-1), out = [];
          if (!box) return null;
          for (const e of box.querySelectorAll('.ik-row > *')) { const g = document.createRange(); g.selectNodeContents(e); for (const c of g.getClientRects()) out.push([e.textContent, c.left, c.top, c.right, c.bottom]); }
          const b = box.getBoundingClientRect(), over = [];
          out.forEach((x, i) => { if (x[1] < b.left - 1 || x[3] > b.right + 1) over.push(x[0] + ' leaves'); for (const y of out.slice(i + 1)) if (x[1] < y[3] - 1 && y[1] < x[3] - 1 && x[2] < y[4] - 3 && y[2] < x[4] - 3) over.push(x[0] + ' on ' + y[0]); });
          return { n: out.length, over };
        }, facts);
        if (!r || r.n < 8 || r.over.length) fails.push('IL-24 the facts in the ' + where + ' in ' + lang + ': ' + JSON.stringify(r));
      }
      await ctx.close();
    }
    if (runs('IL-21')) for (const [lang, held] of [['en', 2], ['pt-BR', 2], ['pl-PL', 2], ['en', 0]]) {
      const speak = (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (l !== 'en') localStorage.setItem('hr.lang', l + '@1'); }, lang);
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: speak, shippedFonts: true, mutateEnv: (e) => {
        town(e); e.equipment = { weapon: 'iron_sword' }; e.state.gold = 9000; e.imbues = { worn: {}, fees: { fire_edge: 0 }, wearable: { fire_edge: true } };
        if (held) e.inventory = Object.assign({}, e.inventory, { imbue_fire_edge: held });
      } });
      if (!up || !(await openBag(page))) { fails.push('IL-21 CONTROL: the Inventory did not open in ' + lang); await ctx.close(); continue; }
      await page.evaluate(() => new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/src/styles/work.css'; l.onload = ok; l.onerror = no; document.head.append(l); }));
      await go(page, B + '.hw-doll [data-slot="weapon"]');
      await shot(page, 'item-imbue-' + lang + '-' + held);
      const acts = await page.evaluate((b) => { const l = [...document.querySelectorAll(b + '.iv-item.is-on .it-first > button')]; return { n: l.length, rows: new Set(l.map((e) => Math.round(e.getBoundingClientRect().top))).size, cut: l.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent) }; }, B);
      if (acts.n !== (held ? 3 : 2) || acts.rows !== 1 || acts.cut.length) fails.push('IL-21 a worn sword with ' + held + ' Fire Edge held, in ' + lang + ', offers ' + JSON.stringify(acts));
      if (held && acts.n === 3) {
        await page.click(B + '.iv-item.is-on .it-first > button:nth-child(3)');
        await wait(page, (b) => !!document.querySelector(b + '.iv-slot [data-hs-act="imbue"]'), B, 6000);
        const row = await page.evaluate((b) => {
          const e = document.querySelector(b + '.iv-slot [data-hs-act="imbue"]'), li = e && e.closest('li'), r = e && e.getBoundingClientRect(), top = r && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return li && { off: e.disabled, seen: !!top && e.contains(top), price: /\d/.test(e.textContent), lines: [...li.querySelectorAll('.hw-fit-name > *')].filter((x) => x.textContent).map((x) => { const q = x.getBoundingClientRect(); return [q.top, q.bottom].map(Math.round); }) };
        }, B);
        if (!row || row.off || !row.seen || row.price) fails.push('IL-21 Imbue in ' + lang + ' opens ' + JSON.stringify(row));
        else if (row.lines.length < 3 || row.lines.some((l, i) => i && l[0] < row.lines[i - 1][1] - 2)) fails.push('IL-21 the imbuement\'s facts run together in ' + lang + ': ' + JSON.stringify(row.lines));
      }
      await ctx.close();
    }
  });
}

const SHEET = 'src/styles/iron-inventory.css', INV = 'src/shell/windows/inventory/';
const MUTANTS = [
  ['IL-25 the padlock sits a text line lower', 'src/styles/iron.css', 'top: calc(9 * var(--m-ap)); line-height: 0; }', 'top: calc(9 * var(--m-ap)); }'],
  ['IL-24 the word Trade-off comes back', INV + 'iron-item.js', "const v = r.verdict, side = v === 'tradeoff'", 'const v = r.verdict, side = false'],
  ['IL-24 the worn slot shows only itself', INV + 'iron-item.js', 'attr(s, k, on ? v : null)', 'attr(s, k, null)'],
  ['IL-24 Escape reaches the window under it', 'src/shell/pair-view.js', "if (e.key === 'Escape') { e.preventDefault(); shut(); } else if (e.key === 'Tab') { e.preventDefault(); close.focus(); } e.stopPropagation();", "if (e.key === 'Escape') shut();"],
  ['IL-23 the change in hits is left out', 'src/shell/windows/inventory/iron-item.js', "else if (hits && (hits.basicPm || hits.hitPm))", 'else if (false)'],
  ['IL-23 the comparison leaves the hits out', 'src/shell/windows/inventory/iron-item.js', "(moved('basicPm') ?", '(false ?'],
  ['IL-22 Equip on another hero picks the next item', INV + 'item-acts.js', "afterIt(st, sub, mine ? { slot: row.slot } : HANDED)", 'afterIt(st, sub)'],
  ['IL-22 Give picks the next item', INV + 'item-acts.js', "action === 'm-give' ? HANDED : null", 'null'],
  ['IL-24 an effect shares its line with the next fact', INV + 'iron-item.js', "{ cls: r[1].length > HALF_ROW ? 'is-wide' : '' }", '{}'],
  ['IL-24 the Shop\'s card does not know the hero\'s Level', 'src/shell/windows/shop-iron.js', ', level: (levelOf(cs) || {}).level }', ' }'],
  ['IL-21 a worn piece offers no Imbue', INV + 'item-presses.js', 'if (imbuesFor(st.cs, sub.slot)) btn(', 'if (false) btn('],
  ['IL-21 Imbue shows with none held', INV + 'item-presses.js', '  return !!sec && (held.some((x) => imbueSlotOf(', '  return !!sec && (true || held.some((x) => imbueSlotOf('],
  ['IL-21 Work\'s sheet takes the names of every list', 'src/styles/work.css', '.hw-job-fit-name { display: block;', '.hw-fit-name { display: block;'],
  ['IL-11 the two rows are read off squares a page hides', INV + 'iron.js', "root.querySelector('.iv-view').offsetHeight * 24", "((root.querySelector('.iv-cells .hw-pocket') || root).offsetHeight ? root.querySelector('.iv-view').offsetHeight : 0) * 24"],
  ['IL-10 the alerts do not count Item Details', 'src/shell/hud-room.js', ", .hs-win:not(.is-leaving) .iv-item.is-on'", "'"],
  ['IL-10 nothing says the item closed', INV + 'iron-item.js', 'versus(root, st, null); tellHud(pane, ctx); return;', 'versus(root, st, null); return;'],
  ['IL-1 four columns of one width', SHEET, '.it-table { width: 100%; ', '.it-table { width: 100%; table-layout: fixed; '],
  ['IL-13 a long name prints over its label', INV + 'iron-item.js', "k.length + v.length > HALF_ROW - 2 ? 'is-wide' : ''", "''"],
  ['IL-2 the window shrinks to a question', INV + 'item-place.js', 'Math.max(own, held)', 'own'],
  ['IL-3 the effect runs on after the name', SHEET, '.it-trait.is-named > b { display: block; ', '.it-trait.is-named > b { '],
  ['IL-3 a Trait\'s name in gold on every rarity', SHEET, '.it-trait > b { color: var(--it-rar, var(--k-gold)); }', '.it-trait > b { color: var(--k-gold); }'],
  ['IL-4 today\'s menu under the new interface', INV + 'iron-menu.js', 'MENU.draw = ironMenuHtml;', ''],
  ['IL-5 the card keeps today\'s weight sentence', 'src/shell/windows/item-tip.js', 'const wt = iron ? null : pieceWords(id)', 'const wt = pieceWords(id)'],
  ['IL-5 a staff\'s number says where it counts', 'src/shell/iron-stats.js', "magicStrB: 'bag.iv_magic_str'", "magicStrB: 'bag.iv_magic'"],
  ['IL-5 a helmet\'s Defense by its weight\'s word', 'src/shell/iron-stats.js', "defB: 'satchel.defense', ", ''],
  ['IL-5 a description ends without its period (H172)', INV + 'iron-item.js', "/[.!?]$/.test(words) ? words : words + '.'", 'words'],
  ['IL-7 Chat stays drawn under Item Details', SHEET, ':not(:focus-within) { opacity: 0; pointer-events: none; }', ':not(:focus-within) { }'],
  ['IL-7 Link in Chat leaves Item Details open', INV + 'actions.js', "if (body.querySelector('.iv-item.is-lapping'))", 'if (false)'],
  ['IL-8 Escape on a slot\'s list closes the bag', INV + 'item-acts.js', "ev.key === 'Escape' && sc.slot && !(", "ev.key === 'Escape' && sub && sc.slot && !("],
  ['IL-9 two presses share one line whatever they say', SHEET, 'flex: 1 1 0; min-width: max-content;', 'flex: 1 1 0; min-width: 0;'],
  ['IL-9 the first column gives its words up to a long name', SHEET, 'overflow-wrap: normal;', 'overflow-wrap: anywhere;'],
  ['IL-12 the next item takes the place of the piece put on', INV + 'item-acts.js', 'afterIt(st, sub, mine ? { slot: row.slot } : HANDED);', 'afterIt(st, sub);'],
  ['IL-26 a good base says nothing', 'src/shell/made-better.js', 'return names.length ?', 'return 0 ?'],
  ['IL-12 the next item opened carries the answer', INV + 'item-facts.js', "if (!subjectOf(st) && sc.msgAt === 'item') sc.msgAt = null;", ''],
  ['IL-15 every hero says three numbers', INV + 'iron-item.js', 'while (room > least && linesOf(shown.map(said).concat(words)) > lines) shown = bothWays(main, --room, up);', 'shown = bothWays(main, 9, up);'],
  ['IL-15 a label never folds', SHEET, '.it-body .ik-row > :first-child { min-width: 0; white-space: normal; ', '.it-body .ik-row > :first-child { '],
  ['IL-15 a press is a third of the row in every language', SHEET, 'width: auto; min-width: max-content; padding-inline: calc(2 * var(--m-ap));', 'flex: 0 0 30%; min-width: 0;'],
  ['IL-15 the open item is not ringed', SHEET, '.hw-pocket.is-cur) { box-shadow: inset 0 0 0', '.hw-pocket.is-cur) { outline: 0 none; --x: 0 0 0'],
  ['IL-15 the lit press is a plain one', 'src/styles/shell.css', 'padding-bottom: calc(3 * var(--m-ap)); border-image-source:', 'padding-bottom: calc(3 * var(--m-ap)); --x:'],
  ['IL-16 a title is cut on a small laptop', SHEET, 'letter-spacing: .06em; justify-content: center; overflow: visible; }', 'letter-spacing: .06em; }'],
  ['IL-14 the menu\'s Equip only warns', INV + 'item-acts.js', "action !== 'm-equip' || !id", 'true || !id'],
  ['IL-13 Equipped breaks like an item name', INV + 'iron-item.js', "r.verdict === 'worn' ? 'is-whole' : ''", "''"],
  ['IL-13 a plate body keeps its Max Health to itself', INV + 'iron-item.js', 'if (v || w) rows.push(', 'if (false) rows.push('],
  ['IL-13 a Level 1 Rare has no Item Level', 'src/shell/piece-words.js', '? shownLevel(il) : null', '? null : null'],
  ['IL-13 a Whetstone is an Upgrade with no numbers', 'src/shell/item-verdicts.js', '.filter((c) => c.delta);\n    return judge(row);', ".filter((c) => c.delta);\n    row.verdict = 'upgrade';\n    return row;"],
  ['IL-13 a rune is compared as gear', INV + 'item-facts.js', ' && !isRune(ITEMS[id]);', ';'],
  ['IL-16 every press stands out on a very short screen', INV + 'item-presses.js', 'o.tiny && !folds && rest.length > 2', 'false'],
  ['IL-16 More on a 768 px screen', INV + 'item-place.js', 'TINY_VIEW = 740', 'TINY_VIEW = 800'],
  ['IL-16 nothing says heroes are under the presses', INV + 'item-place.js', 'markup(below, more ?', 'markup(below, false ?'],
  ['IL-16 the line stays at the foot', INV + 'item-place.js', '() => tellBelow(pane), { passive', '() => {}, { passive'],
  ['IL-16 the line goes nowhere', INV + 'item-place.js', 'b.scrollTop = b.scrollHeight', 'b.scrollTop = b.scrollTop'],
  ['IL-16 Escape shuts the window with More open', INV + 'item-acts.js', 'else if (sc.itMore && sc.itMore.startsWith(sub.key)) sc.itMore = null; else', 'else'],
  ['IL-17 a Signature names no ability', INV + 'iron-item.js', "+ (need ? IK.row(", "+ (false ? IK.row("],
  ['IL-17 the row is never red', INV + 'iron-item.js', "need.short ? 'loss' : ''", "''"],
  ['IL-17 the action bar is not read', INV + 'iron-item.js', 'bar: barAbilities(cs) }', 'bar: null }'],
  ['IL-20 a perk is one line of words', INV + 'iron-item.js', "perkRows(p, pm).map(([k, v]) => IK.row(k, v)).join('')", "'<p>' + perkRows(p, pm).map((x) => x.join(' ')).join(' ') + '</p>'"],
  ['IL-6 a press says twice why it is off (H174)', 'src/shell/windows/inventory/item-presses.js', 'whyRows([...why.values()])', '[...why.values()]'],
  ['IL-6 Loot Rule is off in a hunt', 'src/shell/windows/inventory/item-presses.js', "'it-ask', '', { 'data-ask': 'rule' }", "'it-ask', st.away ? k.town : '', { 'data-ask': 'rule' }"],
  ['IL-18 a tall card compares in one column', 'src/styles/iron.css', '.is-tall .hw-tip-delta { columns: 2; }', '.is-tall .hw-tip-delta { columns: 1; }'],
  ['IL-18 a tall card keeps its width', 'src/shell/windows/item-tip.js', "el.classList.add('is-tall')", 'void 0'],
  ['IL-19 a Trait that does not stack says nothing', INV + 'iron-item.js', "return hit ? IK.row", "return 0 ? IK.row"],
  ['IL-6 a shield put on reads as gear to take off', 'src/shell/gear-gate.js', "id && r && r.error === 'hunt_take_off'", 'false'],
];

async function main() {
  const g = { guard: 'tests/iron-item-look.mjs', green: 'four heroes\' comparison stands in its columns; Item Details holds its size; a Rare\'s Trait has its own line; the menu and the hover card speak the new interface\'s words',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  const only = process.argv.indexOf('--only');   // while a rule is written: --only IL-13,IL-15
  if (only > 0) g.checks = (o, s, opts) => checks(o, s, Object.assign({}, opts, { rules: process.argv[only + 1].split(',') }));
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
