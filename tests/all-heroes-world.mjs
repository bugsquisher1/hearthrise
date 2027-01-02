#!/usr/bin/env node
// ci-step: in-page-78 | All Heroes, played - every press and drag of the full screen Inventory against the server
// ci-run: node tools/mutant-gate.mjs node tests/all-heroes-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/all-heroes-world.mjs — ALL HEROES, THE FULL SCREEN INVENTORY, PLAYED (?ui=iron; claude/full-inventory).
//
//   node tests/all-heroes-world.mjs [--shots DIR] [--only part,part] [--training]     exit 0 green, 1 red, 2 harness
//   --training: all four heroes train at the yard first, and every press still works (2730-training-in-town.sql: the yard is in town)
//
// tools/qa/local-world.mjs: the real play.html and engine on the replayed chain, a fresh account of four heroes, only this process's in-memory
// database moves. Every step presses or drags in the window and reads what the server then holds.
// mutant-anchors: none — a walk of the real game
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';

const args = process.argv.slice(2), arg = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const shots = arg('--shots') ? resolvePath(arg('--shots')) : null, only = arg('--only') ? arg('--only').split(',') : null;
if (shots) mkdirSync(shots, { recursive: true });
const fails = [], t0 = Date.now();
const step = (name, ok, got) => { console.log((ok ? '✓ ' : '✗ ') + name + (ok ? '' : ' :: ' + String(typeof got === 'string' ? got : JSON.stringify(got)).slice(0, 500)) + '  (' + Math.round((Date.now() - t0) / 1000) + ' s)'); if (!ok) fails.push(name); };

const LEVELS = [44, 41, 40, 38];
const WORN = [
  { weapon: 'steel_sword', shield: 'ironbound_shield', helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', ring1: 'copper_ring', cape: 'woolen_cloak' },
  { weapon: 'willow_staff', body: 'adept_body', helmet: 'adept_helmet', pants: 'adept_pants', necklace: 'spidersilk_choker' },
  { weapon: 'willow_longbow', ammo: 'steel_arrows', body: 'studded_body', pants: 'studded_pants', gloves: 'studded_gloves' },
  { weapon: 'iron_hatchets', body: 'iron_platebody', earrings: 'fang_studs' },
];
const BAGS = [
  { steel_platebody: 1, mithril_platebody: 1, iron_sword: 1, cooked_trout: 730, oak_log: 214, granary_whisker: 12, imbue_brute_edge: 1, iron_ore: 88, wolfbone_torc: 1, longbow: 1, apprentice_body: 1, copper_ore: 41 },
  { steel_warhammer: 1, cooked_shrimp: 60, iron_helm: 1, imbue_fire_ward: 2, coal: 120, scored_fire_rune: 900, willow_wand: 1, tusker_charm: 1 },
  { bronze_platebody: 1, bronze_arrows: 900, willow_log: 77, cooked_trout: 50, boarhide_body: 1, boarhide_helmet: 1, flint_ring: 1 },
  { iron_boots: 1, rune_platebody: 1, coal: 40, iron_ore: 12, steel_hatchets: 1, steel_helm: 1, graypelt_cloak: 1 },
];
const BANK = { oak_log: 5200, iron_ore: 1430, coal: 990, mithril_helm: 1, steel_gauntlets: 1, imbue_life_leech: 1, imbue_might_1: 1, imbue_swarm_edge: 1, cooked_trout: 300, willow_log: 61, gold_ore: 210, scholar_body: 1, steel_belt: 1 };

const world = await openWorld({ tickMs: false });
let code = 0;
try {
  const sql = async (q, p) => (await world.db.query(q, p || [])).rows;
  const known = new Set((await sql('select item_id from public.hr_items')).map((r) => r.item_id));
  const real = (o) => Object.entries(o).filter(([, v]) => known.has(typeof v === 'string' ? v : '') || typeof v === 'number').filter(([k, v]) => typeof v === 'string' || known.has(k));
  const missing = [...WORN.flatMap((w) => Object.values(w)), ...BAGS.flatMap(Object.keys), ...Object.keys(BANK)].filter((id) => !known.has(id));
  if (missing.length) console.log('not in the catalogue: ' + [...new Set(missing)].join(' '));
  const a = await world.play({ account: 'quartermaster', viewport: { width: 1920, height: 1080 }, shots });
  const { page } = a;
  await a.createHero('Aldric');
  await page.waitForSelector('.hs-launchers');
  const uid = (await sql("select user_id from public.character_names where name = 'Aldric'"))[0].user_id;
  await sql("update public.hr_flags set enabled = true where key = any (array['imbuements', 'trait_pieces', 'carry_over'])");
  await sql("update public.hr_flags set enabled = false where key = 'piece_salvage'");   // a Rare is sold and bought back; part 'rest' plays it on
  /* three more heroes, copied from the first as the server keeps one */
  for (const [slot, name] of [[1, 'Maren'], [2, 'Tobin'], [3, 'Brannoc']]) {
    const cols = (await sql("select column_name c from information_schema.columns where table_schema = 'public' and table_name = 'player_state' and is_generated = 'NEVER' order by ordinal_position")).map((r) => r.c).filter((c) => c !== 'slot');
    await sql('insert into public.player_state (slot, ' + cols.join(', ') + ') select ' + slot + ', ' + cols.join(', ') + ' from public.player_state where user_id = $1 and slot = 0 on conflict do nothing', [uid]);
    await sql('insert into public.character_names (user_id, slot, name, canonical) values ($1, $2, $3, lower($3)) on conflict do nothing', [uid, slot, name]);
  }
  for (let s = 0; s < 4; s++) {
    await sql('update public.player_state set level_xp = public.hr_char_xp_for_level($2) where user_id = $1 and slot = $3', [uid, LEVELS[s], s]);
    await sql('delete from public.player_equipment where user_id = $1 and slot = $2', [uid, s]);
    await sql('delete from public.player_inventory where user_id = $1 and slot = $2', [uid, s]);
    for (const [k, id] of real(WORN[s])) await sql('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, $2, $3, $4)', [uid, s, k, id]);
    for (const [id, n] of real(BAGS[s])) await sql('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, $4)', [uid, s, id, n]);
  }
  for (const [id, n] of real(BANK)) await sql('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3) on conflict (user_id, item_id) do update set qty = excluded.qty', [uid, id, n]);
  await sql('update public.account_wallet set gold = 412380 where user_id = $1', [uid]);
  const rare = (base, slot, rarity, trait, n) => sql(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms, escrow)
    values ($1, 0, $2, $3, 40, $4, $5::jsonb, null, 'wickstead', 600, 1, gen_random_uuid(), $6, $7, null)`, [uid, base, slot, rarity, JSON.stringify(trait.split(' ').map((id) => ({ id, rank: 1 }))), n, Date.now() - n * 1000]);
  await rare('steel_platebody', 'body', 'rare', 'first_rank', 1);
  await rare('steel_sword', 'weapon', 'very_rare', 'first_rank file_breaker', 2);
  const trains = args.includes('--training');
  if (trains) for (let s = 0; s < 4; s++) {
    const claims = JSON.stringify({ sub: uid, role: 'authenticated' });
    const [{ v }] = await sql(`with me as materialized (select set_config('request.jwt.claims', $1, false), set_config('request.jwt.claim.sub', $2, false))
      select public.hr_training_start($3, 'melee', 'yard', (public.hr_training_quote($2::uuid, $3, 'melee', 'yard')->>'price')::bigint, gen_random_uuid()) as v from me`, [claims, uid, s]);
    if (!v || v.ok !== true) throw new Error('the yard refused hero ' + s + ': ' + JSON.stringify(v).slice(0, 300));
  }
  await page.goto(page.url().replace(/[?#].*$/, '') + '?ui=iron');
  await page.waitForSelector('.hs-launchers', { timeout: 60000 });
  await page.waitForTimeout(2500);

  const W = '.hs-win[data-hs-win="all-heroes"] ', qty = async (s, id) => Number(((await sql('select qty from public.player_inventory where user_id = $1 and slot = $2 and item_id = $3', [uid, s, id]))[0] || { qty: 0 }).qty);
  const bank = async (id) => Number(((await sql('select qty from public.account_bank where user_id = $1 and item_id = $2', [uid, id]))[0] || { qty: 0 }).qty);
  const worn = async (s, k) => ((await sql('select item_id from public.player_equipment where user_id = $1 and slot = $2 and equip_slot = $3', [uid, s, k]))[0] || { item_id: null }).item_id;
  const cell = (key) => page.locator(W + '[data-key="' + key + '"]').first(), msg = () => page.locator(W + '.ah-msg').textContent(), idle = async () => { await page.waitForTimeout(250); await page.waitForFunction((w) => !/…$/.test(document.querySelector(w + '.ah-msg').textContent), W, { timeout: 20000 }); await page.waitForTimeout(300); };
  page.on('pageerror', (e) => console.error('  thrown:', String(e.stack).split('\n').slice(0, 5).join(' ')));
  const part = async (name, fn) => { if (only && !only.includes(name)) return; try { await fn(); } catch (e) { step(name + ' ran to its end', false, String(e && e.message || e)); await a.shot('stuck-' + name).catch(() => null); } };

  await page.keyboard.press('b');
  await page.waitForTimeout(1500);
  await a.shot('inventory');
  await page.locator('.hs-win[data-hs-win="inventory"] .iv-heroes').click();
  await page.waitForSelector(W + '.ah-hero', { timeout: 20000 });
  await page.waitForTimeout(1500);
  step('AH-1 every hero stands with its bag', await page.locator(W + '.ah-hero').count() === 4, await page.locator(W + '.ah-hero').count());
  await a.shot('open');

  await part('sizes', async () => {
    for (const [w, h] of [[1366, 768], [1366, 641], [1920, 1080], [2560, 1440]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(700);
      await a.shot('open-' + w + 'x' + h);
      const over = await page.evaluate((sel) => { const out = []; for (const e of document.querySelectorAll(sel + '.ah *')) { const cs = getComputedStyle(e); if (/hidden|auto|scroll/.test(cs.overflowX)) continue; if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth && !e.closest('.ik-sock')) out.push(e.className + ' ' + e.scrollWidth + '>' + e.clientWidth); } return [...new Set(out)].slice(0, 8); }, W);
      step('AH-2 nothing runs out of its box at ' + w + 'x' + h, !over.length, over);
    }
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(500);
  });

  /* a tab's own items stand at the top of every hero's box, with no scroll (the 50-party audit, 2026-12-26: Food showed the worn set alone at 1366x641) */
  await part('tabs', async () => {
    await page.setViewportSize({ width: 1366, height: 641 });
    for (const [tab, key] of [['food', 'b:0:cooked_trout'], ['material', 'b:0:oak_log'], ['rare', null], ['gear', null]]) {
      await page.locator(W + '.ah-top [data-tab="' + tab + '"]').click();
      await page.waitForTimeout(400);
      await a.shot('tab-' + tab);
      const r = await page.evaluate(([w, k]) => { const h = document.querySelector(w + '.ah-hero[data-slot="0"]'), b = h.getBoundingClientRect(), c = k && h.querySelector('[data-key="' + k + '"]'), q = c && c.getBoundingClientRect();
        return { worn: h.querySelector('.ah-worn').getClientRects().length > 0, seen: !k || (!!q && q.height > 8 && q.bottom <= b.bottom && c.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2))) }; }, [W, key]);
      step('AH-19 ' + tab + ' shows its own items first', r.seen && r.worn === (tab === 'gear'), r);
    }
    await page.locator(W + '.ah-top [data-tab="all"]').click();
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(500);
  });

  await part('move', async () => {
    await cell('b:0:cooked_trout').click();
    await page.waitForTimeout(300);
    await a.shot('stack-open');
    await page.fill(W + '.ah-amt input', '130');
    await page.locator(W + '[data-hs-act="ah-move"][data-to="1"]').click();
    await idle();
    step('AH-3 part of a stack goes to another hero', await qty(0, 'cooked_trout') === 600 && await qty(1, 'cooked_trout') === 130, [await qty(0, 'cooked_trout'), await qty(1, 'cooked_trout'), await msg()]);
    await page.locator(W + '[data-hs-act="ah-undo"]').click();
    await idle();
    step('AH-3 ...and Undo brings it back', await qty(0, 'cooked_trout') === 730 && await qty(1, 'cooked_trout') === 0, [await qty(0, 'cooked_trout'), await msg()]);
    await cell('b:0:oak_log').dragTo(page.locator(W + '.ah-hero[data-slot="2"] .ah-bag'));
    await idle();
    step('AH-4 a stack dragged to a hero lands in its bag', await qty(2, 'oak_log') === 214 && await qty(0, 'oak_log') === 0, [await qty(2, 'oak_log'), await msg()]);
    await cell('b:2:oak_log').dragTo(page.locator(W + '.ah-store .ah-well'));
    await idle();
    step('AH-4 ...and dragged to Storage it joins the stack there', await bank('oak_log') === 5414, [await bank('oak_log'), await msg()]);
    await cell('s:steel_gauntlets').dragTo(page.locator(W + '.ah-hero[data-slot="0"] .ah-worn'));
    await idle();
    step('AH-5 gear from Storage dropped on a worn set goes on', await worn(0, 'gloves') === 'steel_gauntlets', [await worn(0, 'gloves'), await msg()]);
    await page.locator(W + '[data-hs-act="ah-undo"]').click();
    await idle();
    step('AH-5 ...and Undo puts both back', !(await worn(0, 'gloves')) && await bank('steel_gauntlets') === 1, [await worn(0, 'gloves'), await bank('steel_gauntlets'), await msg()]);
    const body = await worn(3, 'body');
    await cell('w:3:body').dragTo(page.locator(W + '.ah-hero[data-slot="1"] .ah-bag'));
    await idle();
    step('AH-6 worn gear dragged to another hero comes off and goes over', !(await worn(3, 'body')) && await qty(1, body) === 1, [await worn(3, 'body'), await qty(1, body), await msg()]);
  });

  await part('group', async () => {
    const before = [await qty(0, 'iron_ore'), await qty(0, 'copper_ore'), await qty(3, 'iron_ore')];
    await cell('b:0:iron_ore').click();
    await cell('b:0:copper_ore').click({ modifiers: ['Control'] });
    await page.waitForTimeout(300);
    await a.shot('group');
    await cell('b:0:copper_ore').dragTo(page.locator(W + '.ah-hero[data-slot="3"] .ah-bag'));
    await idle();
    step('AH-7 a group goes to another hero in one call', await qty(3, 'iron_ore') === before[2] + before[0] && await qty(3, 'copper_ore') === before[1], [before, await qty(3, 'iron_ore'), await qty(3, 'copper_ore'), await msg()]);
    await page.locator(W + '[data-hs-act="ah-undo"]').click();
    await idle();
    step('AH-7 ...and Undo brings all of it back', await qty(0, 'iron_ore') === before[0] && await qty(3, 'iron_ore') === before[2], [await qty(0, 'iron_ore'), await qty(3, 'iron_ore'), await msg()]);
  });

  await part('rare', async () => {
    await page.locator(W + '.ah-rares [data-key]').first().click();
    await page.waitForTimeout(400);
    await a.shot('rare-compare');
    await page.locator(W + '.ah-aside [data-view="carry"]').click();
    await page.waitForTimeout(2500);
    await a.shot('carry');
    const go = page.locator(W + '[data-hs-act="ah-carry-go"]');
    step('AH-8 Carry Over lists items across the heroes', await page.locator(W + '[data-hs-act="ah-carry-pick"]').count() > 0, await page.locator(W + '.ah-aside').innerText());
    if (await go.count() && await go.isEnabled()) { await go.click(); await page.waitForTimeout(300); await go.click(); await idle(); step('AH-8 ...and carries it', (await sql("select count(*)::int c from public.player_ledger where user_id = $1 and intent like '%carry%'", [uid]))[0].c > 0, await msg()); }
  });

  await part('imbue', async () => {
    await page.locator(W + '[data-tab="imbue"]').click();
    await page.waitForTimeout(500);
    await a.shot('imbuements');
    await page.locator(W + '[data-im="fire_ward"].ah-im').click();
    await page.waitForTimeout(300);
    await a.shot('imbuement-open');
    await page.locator(W + '[data-hs-act="ah-imbue"][data-slot="0"]').click();
    await idle();
    step('AH-9 an imbuement in another hero\'s bag goes on this one', (await sql("select count(*)::int c from public.hero_worn_imbue where user_id = $1 and slot = 0", [uid]))[0].c === 1, await msg());
    await page.locator(W + '[data-tab="all"]').click();
    await cell('w:0:weapon').click();
    await page.waitForTimeout(400);
    await a.shot('weapon-open');
    step('AH-9 ...and a worn weapon lists the owned ones that fit', await page.locator(W + '.ah-aside [data-im="brute_edge"]').count() === 1, await page.locator(W + '.ah-aside').innerText());
    /* one press each: the second takes the first one's place, and the hours left on the first stay with the account */
    const press = async (id) => { await page.locator(W + '.ah-aside [data-hs-act="ah-imbue"][data-im="' + id + '"]').click(); await idle(); };
    await press('swarm_edge');
    await press('might_1');
    const now = await sql("select w.imbue_id, (select h.ms_left from public.company_imbue_hours h where h.user_id = w.user_id and h.imbue_id = 'swarm_edge') as kept from public.hero_worn_imbue w where w.user_id = $1 and w.slot = 0 and w.equip_slot = 'weapon'", [uid]);
    step('AH-10 one press puts another imbuement in its place and the unused hours are kept', now.length === 1 && now[0].imbue_id === 'might_1' && Number(now[0].kept) > 19 * 3600000, JSON.stringify(now) + ' ' + await msg());
    await page.locator(W + '[data-tab="imbue"]').click();
    await page.waitForTimeout(400);
    await a.shot('imbuement-kept');
    /* the best size of each a hero can wear and what the account has; every other one behind Show All */
    const cards = () => page.locator(W + '.ah-iml .ah-im').count(), few = await cards();
    await page.locator(W + '[data-hs-act="ah-im-all"]').click();
    await page.waitForTimeout(300);
    const every = await cards();
    step('AH-10 the tab opens on the sizes worth a look, and Show All lists all 25', few >= 9 && few <= 15 && every >= 25 && await page.locator(W + '[data-hs-act="ah-im-all"]').count() === 0, few + ' then ' + every);
    const card = page.locator(W + '[data-im="swarm_edge"].ah-im');
    step('AH-10 ...and the list still shows the old one, with its unused time', await card.count() === 1 && /Unused Time/.test(await card.innerText()), await page.locator(W + '.ah-iml').innerText());
  });

  await part('sell', async () => {
    await page.locator(W + '.ah-top [data-tab="all"]').click();   // the walk before leaves the Imbuements tab open
    const gold = async () => Number((await sql('select gold from public.account_wallet where user_id = $1', [uid]))[0].gold), had = await gold(), n = await qty(1, 'coal');
    await cell('b:1:coal').click();
    await page.locator(W + '.ah-aside [data-view="sell"]').click();
    await page.waitForTimeout(300);
    await a.shot('sell');
    await page.locator(W + '[data-hs-act="ah-sell"]').click();
    await idle();
    step('AH-10 a stack in another hero\'s bag sells to the Shop', await qty(1, 'coal') === 0 && n > 0 && await gold() > had, [n, await qty(1, 'coal'), had, await gold(), await msg()]);
    await page.locator(W + '[data-hs-act="ah-buyback"][data-item="coal"]').first().waitFor();
    const all = page.locator(W + '[data-hs-act="ah-buyback"][data-item="coal"]'), back = all.first(), many = await all.count();
    await a.shot('sold');
    await back.click();
    await idle();
    step('AH-10 ...and buys back whole at the same price', await qty(1, 'coal') === n && await gold() === had && await all.count() === many - 1, [await qty(1, 'coal'), had, await gold(), await msg()]);
    /* a Rare: the same row again, its Traits with it */
    const rares = async () => JSON.stringify(await sql('select id, base, item_level, rarity, traits, hunt_id, step, instance_id, kill_unit from public.trait_pieces where user_id = $1 order by id', [uid])), was = await rares();
    await page.locator(W + '.ah-rares [data-key]').last().click();
    await page.locator(W + '.ah-aside [data-view="sell"]').click();
    await page.locator(W + '[data-hs-act="ah-sell"]').click();
    await idle();
    step('AH-11 a Rare sells', await rares() !== was, await msg());
    await page.locator(W + '[data-hs-act="ah-buyback"]').first().click();
    await idle();
    step('AH-11 ...and comes back as it was', await rares() === was && await gold() === had, [await rares(), was, await msg()]);
  });

  await part('menu', async () => {
    const words = () => page.evaluate(() => [...document.querySelectorAll('.hw-menu.is-on .hw-mi')].map((b) => b.textContent)), right = async (key) => { if (await page.locator('.hw-menu.is-on').count()) await page.keyboard.press('Escape'); await cell(key).click({ button: 'right' }); await page.waitForTimeout(350); return words(); };
    const gear = await right('b:0:iron_sword');
    await a.shot('menu-gear');
    step('AH-18 a piece of gear\'s right-click menu puts it on a hero, stores, sells and locks it', gear.some((w) => /^Equip on/.test(w)) && !gear.some((w) => /^Give to/.test(w)) && ['Deposit', 'Sell', 'Lock Item'].every((w) => gear.includes(w)), gear);
    const had = await qty(1, 'coal'), ore = await qty(0, 'copper_ore'), m = await right('b:0:copper_ore');
    await a.shot('menu-stack');
    await page.locator('.hw-menu.is-on .hw-mi[data-to="1"]').click();
    await idle();
    step('AH-18 a stack is given to the hero named', !m.some((w) => /^Equip on/.test(w)) && ore > 0 && await qty(0, 'copper_ore') === 0 && await qty(1, 'copper_ore') >= ore, [m, ore, await qty(1, 'copper_ore'), await msg()]);
    await right('b:1:coal');
    await page.locator('.hw-menu.is-on [data-view="sell"]').click();
    await page.waitForTimeout(300);
    step('AH-18 Sell asks in the panel first and sells nothing', await page.locator(W + '[data-hs-act="ah-sell"]').isVisible() && await qty(1, 'coal') === had, [had, await qty(1, 'coal')]);
    await cell('b:1:cooked_shrimp').click({ modifiers: ['Control'] });   // coal is the one picked already
    const several = await right('b:1:cooked_shrimp'), title = await page.locator('.hw-menu.is-on .hw-menu-title').innerText();
    await a.shot('menu-several');
    step('AH-18 a right-click on one of several picked is for all of them', /^2 /.test(title) && several.includes('Deposit'), [title, several]);
    await page.keyboard.press('Escape');
    await page.locator(W + '[data-hs-act="ah-clear"]').click();
  });

  await part('gear', async () => {
    const bagOf = async (slot) => Object.fromEntries((await sql('select item_id, qty from public.player_inventory where user_id = $1 and slot = $2 and qty > 0', [uid, slot])).map((r) => [r.item_id, Number(r.qty)]));
    await page.locator(W + '.ah-top [data-tab="all"]').click();
    step('AH-17 the All tab stays one bag, no groups', await page.locator(W + '.ah-gh').count() === 0, 'groups on the All tab');
    await page.locator(W + '.ah-view-up').click();
    step('AH-17 View Upgrades opens the Gear tab in groups', await page.locator(W + '.ah-top [data-tab="gear"].is-on').count() === 1 && await page.locator(W + '.ah-gh').count() > 0, await page.locator(W + '.ah-cols').innerText());
    const press = page.locator(W + '.ah-gsell:enabled').first(), slot = await press.getAttribute('data-slot'), was = await bagOf(slot);
    const shown = await press.evaluate((b) => { const o = {}; for (let n = b.closest('.ah-gh').nextElementSibling; n && !n.matches('.ah-gh'); n = n.nextElementSibling) o[n.dataset.key.split(':')[2]] = Number((n.querySelector('.ik-q') || { textContent: '1' }).textContent.replace('×', '')); return o; });
    await a.shot('gear-groups');
    await press.click();
    step('AH-17 Sell All asks first', JSON.stringify(await bagOf(slot)) === JSON.stringify(was), await msg());
    await page.locator(W + '.ah-gsell[data-slot="' + slot + '"]').click();
    await idle();
    const now = await bagOf(slot), gone = Object.fromEntries(Object.keys(was).filter((id) => was[id] !== (now[id] || 0)).map((id) => [id, was[id] - (now[id] || 0)])), sorted = (o) => JSON.stringify(Object.entries(o).sort());
    step('AH-17 ...then sells exactly the squares under Spare Gear', Object.keys(shown).length > 0 && sorted(gone) === sorted(shown), { shown, gone });
    await page.locator(W + '.ah-top [data-tab="all"]').click();
  });

  /* one place left in the bag and more pieces to put on than that: they go on, and what came off waits in Storage (the 50-party audit, 2026-12-26: Equip (4) did nothing) */
  await part('wear', async () => {
    const [{ bank_cap: cap }] = await sql('select bank_cap from public.player_state where user_id = $1 and slot = 3', [uid]);
    for (const [id, n] of real({ steel_helm: 2, steel_platebody: 2, steel_hatchets: 2, steel_platelegs: 2 })) await sql('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 3, $2, $3) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [uid, id, n]);
    for (const [k, id] of real({ weapon: 'iron_hatchets', body: 'iron_platebody', helmet: 'bronze_helm', pants: 'bronze_platelegs' })) await sql('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 3, $2, $3) on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id', [uid, k, id]);
    await sql('update public.player_state set bank_cap = (select count(*) + 1 from public.player_inventory where user_id = $1 and slot = 3) where user_id = $1 and slot = 3', [uid]);
    await page.evaluate(() => localStorage.setItem('hr.lang', 'pt-BR@1'));
    await page.setViewportSize({ width: 1280, height: 593 });
    await page.reload(); await page.waitForSelector('.hs-launchers'); await page.waitForTimeout(2500);
    await page.keyboard.press('b'); await page.locator('.hs-win[data-hs-win="inventory"] .iv-heroes').click(); await page.locator(W + '.ah').waitFor(); await page.waitForTimeout(1200);
    await a.shot('tight-pt');
    const past = () => page.evaluate((w) => { const edge = document.querySelector(w + '.ah').parentElement.getBoundingClientRect().right; return [...document.querySelectorAll(w + '.ah-top > *,' + w + '.ah-aside')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > edge + 1).map((e) => e.className + ' ' + e.textContent.slice(0, 20)); }, W);
    step('AH-20 at 1280x593 in Portuguese the top row and the item panel stand whole', !(await past()).length, await past());
    await page.locator(W + '.ah-hero[data-slot="3"] .ah-up').click();
    await page.waitForTimeout(500); await idle();
    await a.shot('worn-with-a-full-bag');
    const on = [await worn(3, 'weapon'), await worn(3, 'body'), await worn(3, 'helmet'), await worn(3, 'pants')], put = [await bank('iron_hatchets'), await bank('iron_platebody'), await bank('bronze_helm'), await bank('bronze_platelegs')];
    step('AH-21 with one place left every piece goes on, the old ones to Storage', !on.some((id) => /^(iron|bronze)_/.test(id)) && put.every((n) => n >= 1), { on, put, says: await msg() });
    const line = await page.evaluate((w) => { const e = document.querySelector(w + '.ah-msg'), r = e.getBoundingClientRect(); return { text: e.textContent, whole: e.scrollWidth <= e.clientWidth + 1 && r.height > 8 }; }, W);
    step('AH-21 the answer is read whole', line.whole && /4/.test(line.text), line);
    /* every space taken: a stored piece dropped on the worn set goes on, and what it replaces lies in Storage (3261-wear-from-storage.sql) */
    await sql("insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 3, 'gloves', 'studded_gloves') on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id", [uid]);
    await sql("insert into public.account_bank (user_id, item_id, qty) values ($1, 'steel_gauntlets', 1) on conflict (user_id, item_id) do update set qty = 1", [uid]);
    await sql('update public.player_state set bank_cap = (select count(*) from public.player_inventory where user_id = $1 and slot = 3) where user_id = $1 and slot = 3', [uid]);
    await page.reload(); await page.waitForSelector('.hs-launchers'); await page.waitForTimeout(2500);
    await page.keyboard.press('b'); await page.locator('.hs-win[data-hs-win="inventory"] .iv-heroes').click(); await page.locator(W + '.ah').waitFor(); await page.waitForTimeout(1200);
    await cell('s:steel_gauntlets').dragTo(page.locator(W + '.ah-hero[data-slot="3"] .ah-worn'));
    await idle();
    await a.shot('worn-from-storage-with-a-full-bag');
    step('AH-23 with no place left a stored piece goes on and the old one lies in Storage', await worn(3, 'gloves') === 'steel_gauntlets' && await bank('studded_gloves') === 1 && await bank('steel_gauntlets') === 0, [await worn(3, 'gloves'), await bank('studded_gloves'), await msg()]);
    await sql('update public.player_state set bank_cap = $2 where user_id = $1 and slot = 3', [uid, cap]);
    await page.evaluate(() => localStorage.setItem('hr.lang', 'en@2'));
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.reload(); await page.waitForSelector('.hs-launchers'); await page.waitForTimeout(2500);
    await page.keyboard.press('b'); await page.locator('.hs-win[data-hs-win="inventory"] .iv-heroes').click(); await page.locator(W + '.ah').waitFor(); await page.waitForTimeout(1200);
  });

  /* one press for the party (logic audit 2026-12-27: All Heroes took one press a hero, the Hunt Report had Equip All) */
  await part('equip', async () => {
    const every = page.locator(W + '.ah-equip-all'), ups = page.locator(W + '.ah-up'), size = page.viewportSize();
    await page.setViewportSize({ width: 1366, height: 641 });
    await page.waitForTimeout(800);
    await ups.first().waitFor({ timeout: 15000 }).catch(() => null);   // each hero's is drawn in its turn
    await a.shot('equip-all');
    const each = (await ups.allTextContents()).map((w) => Number(w.replace(/\D/g, ''))), says = Number((await every.textContent()).replace(/\D/g, ''));
    step('AH-24 Equip All counts at least what the heroes\' own presses count', each.length > 1 && says >= each.reduce((x, y) => x + y, 0), { each, says });
    const past = await page.evaluate((w) => { const edge = document.querySelector(w + '.ah').parentElement.getBoundingClientRect().right; return [...document.querySelectorAll(w + '.ah-top > *')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > edge + 1).map((e) => e.className); }, W);
    step('AH-24 the top row stands whole at 1366x641', !past.length, past);
    /* what each hero wears, its worn Rares with it */
    const all = async () => { const by = [[], [], [], []]; for (const x of await sql("select slot, equip_slot || ':' || item_id as on from public.player_equipment where user_id = $1 union all select worn_slot, worn_equip_slot || ':' || id from public.trait_pieces where user_id = $1 and worn_slot is not null order by 1, 2", [uid])) by[x.slot].push(x.on); return by.map(String); }, was = await all();
    await every.click();
    await page.waitForFunction((w) => { const b = document.querySelector(w + '.ah-equip-all'); return b && b.hidden; }, W, { timeout: 60000 }).catch(() => null);
    await idle();
    await a.shot('equip-all-done');
    step('AH-24 one press equips every hero', await ups.count() === 0 && /^Equipped \d+ pieces\./.test(await msg()) && (await all()).filter((on, i) => on !== was[i]).length >= each.length, { each, was, now: await all(), left: await ups.allTextContents(), says: await msg() });
    /* A PIECE IN ANOTHER HERO'S BAG, AND ONE IN STORAGE (tutorial reviews 2026-12-28: a hero stood with an empty Belt while a mate carried one): with
       every hero's own bag done the press counts both, and one press puts both on */
    const beltOf = async (slot) => (await sql("select item_id from public.player_equipment where user_id = $1 and slot = $2 and equip_slot = 'belt'", [uid, slot]))[0]?.item_id, belts = ['studded_belt', 'iron_belt'];
    await sql("delete from public.player_equipment where user_id = $1 and slot in (2, 3) and equip_slot = 'belt'", [uid]);
    await sql('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 1) on conflict (user_id, slot, item_id) do update set qty = 1', [uid, belts[0]]);
    await sql('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 1) on conflict (user_id, item_id) do update set qty = 1', [uid, belts[1]]);
    await page.reload(); await page.waitForSelector('.hs-launchers'); await page.waitForTimeout(2500);
    await page.keyboard.press('b'); await page.locator('.hs-win[data-hs-win="inventory"] .iv-heroes').click(); await page.locator(W + '.ah').waitFor(); await page.waitForTimeout(1200);
    const far = Number((await every.textContent()).replace(/\D/g, ''));
    await every.click();
    await page.waitForFunction((w) => { const b = document.querySelector(w + '.ah-equip-all'); return b && b.hidden; }, W, { timeout: 60000 }).catch(() => null);
    await idle();
    step('AH-24 a piece in a mate\'s bag and one in Storage are counted and put on', far === 2 && await beltOf(2) === belts[0] && await beltOf(3) === belts[1], { belts, far, now: [await beltOf(2), await beltOf(3)] });
    await page.setViewportSize(size);
  });

  /* the browser snapped to half the screen with the window open (it opens from 1240 wide; the 50-party audit, 2026-12-26): the item panel ran off the window, and Levels, grounds and bag counts were cut */
  await part('half', async () => {
    /* the two stacks AH-25 picks: earlier parts may have moved them */
    for (const id of ['oak_log', 'iron_ore']) await sql('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 9) on conflict (user_id, slot, item_id) do update set qty = 9', [uid, id]);
    for (const lang of ['pl-PL@1', 'pt-BR@1', 'en@2']) {
      await page.evaluate((l) => localStorage.setItem('hr.lang', l), lang);
      await page.reload(); await page.waitForSelector('.hs-launchers'); await page.waitForTimeout(2500);
      await page.keyboard.press('b'); await page.locator('.hs-win[data-hs-win="inventory"] .iv-heroes').click(); await page.locator(W + '.ah').waitFor(); await page.waitForTimeout(1200);
      await page.setViewportSize({ width: 955, height: 936 }); await page.waitForTimeout(900);
      await a.shot('half-' + lang.slice(0, 2));
      const cut = await page.evaluate((w) => {
        const all = (q) => [...document.querySelectorAll(q.split(',').map((s) => w + s).join())].filter((e) => e.getClientRects().length), edge = document.querySelector(w + '.ah').parentElement.getBoundingClientRect().right, says = (e) => e.className + ' ' + e.textContent.slice(0, 24);
        const rolls = all('.ah-roll').filter((e) => { e.scrollTop = 1e6; const g = e.querySelector('.ah-bag').getBoundingClientRect(), r = e.getBoundingClientRect(); e.scrollTop = 0; return g.bottom <= r.bottom + 2 && g.height > 40; }).length;
        return { seen: all('.ah-nm > small').length, rolls, past: all('.ah-top > *,.ah-aside,.ah-aside button').filter((e) => e.getBoundingClientRect().right > edge + 1).map(says),
          cut: all('.ah-nm,.ah-st,.ah-bh,.ah-aside,.ah-bag,.ah-roll').filter((e) => e.scrollWidth > e.clientWidth + 1).map(says) };
      }, W);
      step('AH-22 at 955x936 in ' + lang.slice(0, 2) + ' the item panel, every Level, ground and bag count stand whole, and every bag is reached', cut.seen === 4 && cut.rolls === 4 && !cut.past.length && !cut.cut.length, cut);
      /* several picked: every press under them holds its own words ("Clear Selection" ran out of its button, Tyler 2026-12-27) */
      const presses = async (what, width, height, least) => {
        await page.setViewportSize({ width, height }); await page.waitForTimeout(500);
        const press = await page.evaluate((w) => [...document.querySelectorAll(w + '.ah-aside .ah-foot > button, ' + w + '.ah-aside .ah-mv > button, ' + w + '.ah-aside .ah-col > button')].map((e) => { const r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(), b = e.getBoundingClientRect(); return { says: e.textContent, out: t.left < b.left || t.right > b.right }; }), W);
        step('AH-25 at ' + width + 'x' + height + ' in ' + lang.slice(0, 2) + ' every press for ' + what + ' holds its words', press.length >= least && !press.some((x) => x.out), press.filter((x) => x.out || press.length < least));
      };
      const SIZES = [[1920, 1080], [1366, 641], [1229, 584], [955, 936]];
      await cell('b:0:oak_log').click();
      for (const [w, h] of SIZES) await presses('one picked', w, h, 4);
      await cell('b:0:iron_ore').click({ modifiers: ['Control'] });
      for (const [w, h] of SIZES) { await presses('several picked', w, h, 7); if (w === 1366) await a.shot('many-' + lang.slice(0, 2)); }
      await page.locator(W + '.ah-aside [data-view="sell"]').click(); await page.waitForTimeout(300);
      for (const [w, h] of SIZES) await presses('a sale waiting for a yes', w, h, 1);
      await a.shot('many-ask-' + lang.slice(0, 2));
      await page.locator(W + '.ah-aside [data-hs-act="ah-back"]').click(); await page.waitForTimeout(300);
      await page.locator(W + '[data-hs-act="ah-lock"]').click(); await idle();
      await presses('several locked', 955, 936, 7);
      await a.shot('many-half-' + lang.slice(0, 2));
      await page.locator(W + '[data-hs-act="ah-lock"]').click(); await idle();
      await page.setViewportSize({ width: 1920, height: 1080 });
    }
  });

  await part('full', async () => {
    /* every bag at its size and one stack sold since: it is bought back into Storage, and so is a purchase from the Shop (2346-shop-to-storage.sql) */
    /* Equip All (the part `equip`) gives the charm to a hero it suits, out of this bag: this part sells one, so it lays its own */
    if (await qty(1, 'tusker_charm') === 0) {
      const wearer = (await sql("select slot from public.player_equipment where user_id = $1 and item_id = 'tusker_charm'", [uid]))[0];
      step('AH-24 the charm that left the bag is worn by a hero', !!wearer, wearer);
      await sql("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 1, 'tusker_charm', 1)", [uid]);
      await page.reload(); await page.waitForSelector('.hs-launchers'); await page.waitForTimeout(2500);
      await page.keyboard.press('b'); await page.locator('.hs-win[data-hs-win="inventory"] .iv-heroes').click(); await page.locator(W + '.ah').waitFor(); await page.waitForTimeout(1200);
    }
    await cell('b:1:tusker_charm').click();
    await page.locator(W + '.ah-aside [data-view="sell"]').click();
    await page.locator(W + '[data-hs-act="ah-sell"]').click();
    await idle();
    const caps = await sql('select slot, bank_cap from public.player_state where user_id = $1', [uid]);
    await sql('update public.player_state s set bank_cap = (select count(*) from public.player_inventory i where i.user_id = s.user_id and i.slot = s.slot) where s.user_id = $1', [uid]);
    await page.reload(); await page.waitForSelector('.hs-launchers'); await page.waitForTimeout(2500);
    await page.keyboard.press('b'); await page.locator('.hs-win[data-hs-win="inventory"] .iv-heroes').click(); await page.locator(W + '.ah').waitFor(); await page.waitForTimeout(1200);
    await page.locator(W + '[data-hs-act="ah-buyback"][data-item="tusker_charm"]').first().click();
    await idle();
    await a.shot('back-to-storage');
    step('AH-15 with every bag full a sale comes back to Storage and says so', await bank('tusker_charm') === 1 && await qty(1, 'tusker_charm') === 0 && /bought back for .*Sent to Storage\./.test(await msg()), [await bank('tusker_charm'), await msg()]);
    const S = '.hs-win[data-hs-win="shop"] ';
    await page.locator(W + '[data-hs-close]').first().click();
    await page.keyboard.press('v'); await page.waitForSelector(S + '.sp-ware'); await page.waitForTimeout(600);
    const ware = page.locator(S + '[data-hs-act="ware"][data-item="copper_studs"]').first(), had = await bank('copper_studs');
    await ware.click(); await page.waitForTimeout(400);
    await page.locator(S + '[data-hs-act="buy"]').click(); await page.waitForTimeout(400);
    if (await page.locator(S + '[data-hs-act="confirm-yes"]').count()) await page.locator(S + '[data-hs-act="confirm-yes"]').click();
    await page.waitForFunction((q) => /bought for/.test(document.querySelector(q).textContent), S + '.sp-foot', { timeout: 15000 });
    await a.shot('shop-to-storage');
    step('AH-15 ...and so does a purchase', await bank('copper_studs') === had + 1 && /Sent to Storage\./.test(await page.locator(S + '.sp-foot').innerText()), [await bank('copper_studs'), await page.locator(S + '.sp-foot').innerText()]);
    for (const c of caps) await sql('update public.player_state set bank_cap = $3 where user_id = $1 and slot = $2', [uid, c.slot, c.bank_cap]);
    await page.reload(); await page.waitForSelector('.hs-launchers'); await page.waitForTimeout(2500);
    await page.keyboard.press('b'); await page.locator('.hs-win[data-hs-win="inventory"] .iv-heroes').click(); await page.locator(W + '.ah').waitFor(); await page.waitForTimeout(1200);
  });

  /* practice items in Storage and no bag, picked with a thing the Shop has no price for: they sell at 1 gp each (Tyler, 2026-12-27) */
  await part('practice', async () => {
    const kit = ['practice_sword', 'practice_bow', 'practice_wand', 'practice_shield'], all = kit.concat('bronze_arrows');
    await sql('delete from public.player_inventory where user_id = $1 and item_id = any($2)', [uid, all]);
    for (const id of all) await sql('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 1) on conflict (user_id, item_id) do update set qty = 1', [uid, id]);
    await page.reload(); await page.waitForSelector('.hs-launchers'); await page.waitForTimeout(2500);
    await page.keyboard.press('b'); await page.locator('.hs-win[data-hs-win="inventory"] .iv-heroes').click(); await page.locator(W + '.ah').waitFor(); await page.waitForTimeout(1200);
    for (const id of all) await cell('s:' + id).click({ modifiers: ['Control'] });
    const said = await page.locator(W + '.ah-aside').innerText();
    await a.shot('practice');
    step('AH-24 practice items in Storage are priced, and what has no Shop price is counted', /\b4 gp\b/.test(said) && /1 item has no Shop price\./.test(said), said);
    await page.locator(W + '.ah-aside [data-view="sell"]').click();
    await page.locator(W + '[data-hs-act="ah-sell"]').click(); await idle(); await page.waitForTimeout(1500);
    const left = []; for (const id of all) left.push(await bank(id));
    step('AH-24 ...and every one of them sells', left.join() === '0,0,0,0,1' && /4 gp/.test(await msg()), [left, await msg()]);
  });

  await part('rest', async () => {
    await sql("insert into public.account_storage_chests (user_id, chest_id, built_slot) select $1, chest_id, 0 from public.hr_storage_chests order by ord limit 2 on conflict do nothing", [uid]);
    await sql("update public.account_bank set chest_id = (select chest_id from public.hr_storage_chests order by ord limit 1) where user_id = $1 and item_id = 'coal'", [uid]);
    await sql("update public.trait_pieces set unopened = true where user_id = $1 and base = 'steel_sword'", [uid]);
    await sql("update public.hr_flags set enabled = true where key = 'piece_salvage'");
    await page.reload(); await page.waitForSelector('.hs-launchers'); await page.waitForTimeout(2500);
    await page.keyboard.press('b'); await page.locator('.hs-win[data-hs-win="inventory"] .iv-heroes').click(); await page.locator(W + '.ah').waitFor(); await page.waitForTimeout(1200);
    const tabs = page.locator(W + '[data-hs-act="ah-chest"]');
    await tabs.nth(2).waitFor({ timeout: 20000 }).catch(() => null);
    await a.shot('chests');
    step('AH-14 every built chest is a tab of Storage', await tabs.count() >= 3, await page.locator(W + '.ah-store').innerText());
    await tabs.nth(await tabs.count() - 2).click(); await page.waitForTimeout(300);
    step('AH-14 a sealed Rare waits as a Seal, its name untold', await page.locator(W + '.ah-seals').isVisible() && !/Steel Sword/.test(await page.locator(W + '.ah-rares').innerText()), await page.locator(W + '.ah-rares').innerText());
    await page.locator(W + '[data-key="b:1:coal"]').click();
    const see = async (v) => { await page.locator(W + '.ah-aside [data-view="' + v + '"]').first().click(); await page.waitForTimeout(250); };
    await see('rule');
    await a.shot('rule');
    const rule = page.locator(W + '[data-hs-act="ah-rule"][aria-pressed="false"]').first(), pick = await rule.getAttribute('data-rule');
    await rule.click(); await idle();
    step('AH-14 a Loot Rule is saved', await page.locator(W + '[data-hs-act="ah-rule"][data-rule="' + pick + '"]').first().getAttribute('aria-pressed') === 'true', await msg());
    const left = async () => Number((await sql('select count(*)::text n from public.trait_pieces where user_id = $1', [uid]))[0].n), had = await left();
    await page.locator(W + '.ah-rares [data-key]').last().click();
    await see('salvage');
    await a.shot('salvage');
    const asked = await page.locator(W + '.ah-aside').innerText();
    step('AH-14 a Rare\'s salvage says its parts, the count and that it is final, and no gold', /(Armor|Weapon) Parts\s+\+\d+ \(\d+ \/ 10\)/.test(asked) && /Buy Back\s+Unavailable/.test(asked) && !/ gp/.test(asked), asked);
    /* what can be bought back is the ledger's lines that paid gold (1992): the list is out of sight while a salvage is asked about, and an hour of other sales stands in it */
    const paid = async () => Number((await sql("select count(*)::text n from public.player_ledger where user_id = $1 and gold > 0 and intent like 'piece_sell:%'", [uid]))[0].n), backs = await paid();
    await page.locator(W + '[data-hs-act="ah-salvage"]').click(); await idle();
    step('AH-14 ...and the press takes it, with no way back', await left() === had - 1 && await paid() === backs, await msg());
    await page.locator(W + '.ah-seals').click(); await page.waitForTimeout(1200);
    await a.shot('seal');
    step('AH-14 a Seal opens the Hunt Report on it', await page.locator('.hs-win[data-hs-win="hunt-summary"]').isVisible(), await page.evaluate(() => [...document.querySelectorAll('.hs-win')].map((w) => w.dataset.hsWin).join(' ')));
    await page.keyboard.press('Escape'); await page.locator('.hs-win[data-hs-win="hunt-summary"]').waitFor({ state: 'detached' });
  });

  await part('hunt', async () => {
    const own = page.locator(W + '[data-hs-close]').first(); if (await own.isVisible()) await own.click();
    await page.click('[data-hs-open="hunts"]');
    await page.click('.hw-hunt[data-hunt="hasks_ford"]');
    await page.click('.hw-hunt-enter');
    await page.getByRole('button', { name: 'Enter Alone' }).click();   // one hero out, three in town
    await page.waitForSelector('[data-hs-act="leave"]');
    await page.waitForTimeout(1500);
    await page.keyboard.press('b');
    await page.waitForTimeout(800);
    await page.locator('.hs-win[data-hs-win="inventory"] .iv-heroes').click();
    await page.waitForTimeout(1200);
    await a.shot('hunting');
    const out = page.locator(W + '.ah-hero.is-out');
    step('AH-12 a hunting hero says why its items stay', await out.count() >= 1 && /hunt ends/.test(await out.first().innerText()), await page.locator(W + '.ah-cols').innerText());
  });

  if (trains) { const n = (await sql("select count(*)::int c from public.hunt_sessions where user_id = $1 and ended_at is null and hunt_id = 'training_yard_melee'", [uid]))[0].c; step('AH-14 all four still train', n === 4, n); }
  step('AH-13 no console errors', a.errors.length === 0, a.errors.join(' | '));
  step('AH-13 nothing left the machine', a.offsite.length === 0, a.offsite.join(' '));
} catch (e) {
  console.error('all-heroes-world: harness', e && e.stack || e);
  code = 2;
} finally {
  await world.close();
}
if (!code) code = fails.length ? 1 : 0;
console.log(code === 0 ? 'all-heroes-world: green' : 'all-heroes-world: RED (' + fails.length + ')');
process.exit(code);
