#!/usr/bin/env node
// screen: tablet (the panels under a worn piece, Imbue and Carry Over among them, are the old Inventory's; a computer's own are played by all-heroes-world)
// ci-step: in-page-80 | Imbues and Carry Over, played - their code loads on need
// ci-run: node tools/mutant-gate.mjs node tests/slot-doors-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/slot-doors-world.mjs — THE SLOT LINE'S IMBUE BLOCK AND CARRY OVER PAGE LOAD ON NEED, PLAYED (lane/boot-path-cut).
//
//   node tests/slot-doors-world.mjs [--shots DIR]     exit 0 green, 1 red, 2 harness
//
// tools/qa/local-world.mjs: the real play.html and engine on the replayed chain, a fresh account, only this process's in-memory database
// moves. The two panels left the town's boot path (src/shell/windows/inventory/slot-doors.js; tools/build-site.mjs SITE-10, tests/module-
// preload.mjs MP-7): this walks them through their door.
//   SD-1  the page boots without either panel's module (a first town never fetches imbue-line.js or carry.js)
//   SD-2  the weapon's line, the `imbuements` switch on and Brute Edges in the bag: the Imbue block comes, with its row and Imbue at the
//         server's fee, off only with its why beside it (nothing sent)
//   SD-3  the body's line with a free Trait piece: Carry over turns the window to its page (the head says Carry over and holds Back), one row a
//         piece the server quoted, the best first, the press at the server's fee; the arrows move the pick, the first press only asks, Back and
//         Escape go back to the line (nothing sent)
//   SD-5  the second press carries it: the page shows the piece as it is now, its Trait grown, and Equip, or only the Level it asks (70 here, the hero's 40); one carry in the ledger
//   SD-6  How it works opens the Book on its Traits, with Carry over's fold open
//   SD-4  no console errors, nothing left the machine
// mutant-anchors: none — a walk of the real game
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';

const args = process.argv.slice(2);
const shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
if (shots) mkdirSync(shots, { recursive: true });
const fails = [];
const step = (name, ok, got) => {
  console.log((ok ? '✓ ' : '✗ ') + name + (ok ? '' : ' :: ' + String(got === undefined ? '' : got).slice(0, 400)));
  if (!ok) fails.push(name);
};
const GEAR = Object.freeze({ weapon: 'steel_sword', body: 'steel_platebody' });

/* three plain bodies to carry onto, and the Trait's home-ground parts */
const BAG = Object.freeze({ steel_platebody: 1, mithril_platebody: 1, rune_platebody: 1, bronze_platebody: 1, granary_whisker: 12 });

const world = await openWorld({ tickMs: false });
let code = 0;
try {
  const sql = async (s, p) => (await world.db.query(s, p)).rows;
  const a = await world.play({ account: 'doorman', viewport: { width: 1440, height: 900 }, shots });
  const page = a.page;
  const asked = [];
  page.on('request', (r) => { if (/inventory\/(imbue-line|carry)\.js/.test(r.url())) asked.push(r.url().replace(/^.*\/src\//, 'src/')); });
  await a.createHero('Doorman');
  await page.waitForSelector('.hs-launchers');
  const uid = (await sql(`select user_id from public.character_names where name = 'Doorman'`))[0].user_id;
  await sql("update public.hr_flags set enabled = true where key = any (array['imbuements', 'trait_pieces', 'carry_over'])");
  await sql('update public.player_state set level_xp = public.hr_char_xp_for_level(40) where user_id = $1 and slot = 0', [uid]);
  for (const [slot, item] of Object.entries(GEAR)) {
    await sql('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3) on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id', [uid, slot, item]);
  }
  await sql("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'imbue_brute_edge', 3) on conflict (user_id, slot, item_id) do update set qty = excluded.qty", [uid]);
  await sql('update public.account_wallet set gold = 500000 where user_id = $1', [uid]);
  await sql(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms, escrow)
             values ($1, 0, 'steel_platebody', 'body', 40, 'rare', '[{"id":"first_rank","rank":1}]'::jsonb, null, 'wickstead', 600, 1, gen_random_uuid(), 1, $2, null)`, [uid, Date.now()]);
  for (const [item, n] of Object.entries(BAG)) await sql('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [uid, item, n]);
  await a.reload(); await page.waitForSelector('.hs-launchers');
  await page.waitForTimeout(1500);
  step('SD-1 the town boots without either panel', asked.length === 0, asked.join(' '));

  /* ── SD-2 ── */
  if (!(await page.$('.hw-doll'))) await page.keyboard.press('b');
  await page.waitForSelector('.hw-slot[data-slot="weapon"]');
  await page.click('.hw-slot[data-slot="weapon"]');
  await page.waitForFunction(() => { const b = document.querySelector('.hw-slotline .hw-imb'); return b && b.classList.contains('is-on') && b.querySelector('[data-hs-act="imbue"]'); }, null, { timeout: 15000 }).catch(() => {});
  const imb = await page.evaluate(() => {
    const b = document.querySelector('.hw-slotline .hw-imb'), btn = b && b.querySelector('[data-hs-act="imbue"]');
    return b ? { on: b.classList.contains('is-on'), now: b.querySelector('.hw-imb-now').textContent, btn: btn && btn.textContent, off: btn && btn.disabled, why: btn ? btn.closest('li').querySelector('.hw-fit-need').textContent : null } : null;
  });
  step('SD-2 the weapon line draws the Imbue block through its door', !!imb && imb.on && /^Imbue$|[\d,]+ gp$/.test(imb.btn || '') && imb.off === !!imb.why, JSON.stringify(imb));
  step('SD-2 the Imbue block\'s module came when the line asked', asked.some((u) => u.includes('imbue-line.js')), asked.join(' '));
  if (shots) await a.shot('slot-imbue');

  /* ── SD-3 ── */
  await page.click('.hw-slot[data-slot="body"]');
  await page.waitForSelector('.hw-piece-fits [data-hs-act="carry-piece"]', { timeout: 15000 }).catch(() => {});
  await page.click('.hw-piece-fits [data-hs-act="carry-piece"]');
  const ready = () => page.waitForFunction(() => { const b = document.querySelector('.hw-co-foot > button'); return b && b.getClientRects().length && /gp$/.test(b.textContent); }, null, { timeout: 15000 }).catch(() => {});
  const read = () => page.evaluate(() => {
    const win = document.querySelector('.hs-win[data-hs-win="inventory"]'), p = win.querySelector('.hw-co'), s = (q) => { const el = p.querySelector(q); return el ? el.textContent : null; };
    return { head: win.querySelector('.hs-win-title').textContent, back: !!win.querySelector('[data-hs-act="carry-back"]'), open: win.querySelector('.hw-inv').classList.contains('is-carry'),
      doll: win.querySelector('.hw-doll').getClientRects().length, lead: s('.hw-co-lead > span'), trait: s('.hw-co-trait'), why: s('.hw-co-foot > .hw-why'), btn: s('.hw-co-foot > button'), hidden: (p.querySelector('.hw-co-foot > button') || {}).hidden, off: (p.querySelector('.hw-co-foot > button') || {}).disabled,
      rows: [...p.querySelectorAll('.hw-co-list li')].map((li) => li.querySelector('b').textContent + (li.getAttribute('aria-checked') === 'true' ? '*' : '')), focus: document.activeElement.className + '|' + (document.activeElement.getAttribute('data-hs-act') || '') };
  });
  const carried = async () => (await sql("select count(*)::int as n from public.player_ledger where user_id = $1 and (intent like 'carry_over:%' or intent like 'imbue\\_apply:%')", [uid]))[0].n;
  await ready();
  const car = await read();
  step('SD-3 Carry over turns the window to its page', car.open && !car.doll && car.back && car.head === 'Move Trait' && car.lead === 'Keeps the Trait and destroys the old item', JSON.stringify(car));
  step('SD-3 the rows stand best first, the first picked', car.rows.join() === 'Rune Platebody*,Mithril Platebody,Steel Platebody' && !car.off, JSON.stringify(car));
  step('SD-3 the Carry over module came', asked.some((u) => u.includes('carry.js')), asked.join(' '));
  if (shots) await a.shot('carry-ready');
  await page.setViewportSize({ width: 922, height: 423 }); await page.waitForTimeout(400);
  const phone = await page.evaluate(() => { const r = document.querySelectorAll('.hw-co-list li')[1].getBoundingClientRect(), f = document.querySelector('.hw-co-foot').getBoundingClientRect(); return { row: Math.round(r.bottom), foot: Math.round(f.top) }; });
  step('SD-3 on a phone the first two pieces to choose from stand whole over the foot, before any scroll', phone.row <= phone.foot, JSON.stringify(phone));
  if (shots) await a.shot('carry-ready-phone');
  { await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(400); }
  await page.focus('.hw-co-list [aria-checked="true"]');
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150);
  const low = await read();
  step('SD-3 an arrow moves the pick and the stage follows', low.rows[1] === 'Mithril Platebody*' && low.btn !== car.btn && /hw-fit/.test(low.focus), JSON.stringify(low));
  await page.keyboard.press('Home'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  const hand = await read();
  step('SD-3 Enter takes the pick and puts the hand on the press', hand.rows[0] === 'Rune Platebody*' && /carry-to/.test(hand.focus), JSON.stringify(hand));
  const boxOf = () => page.evaluate(() => { const r = document.querySelector('.hw-co-foot > button').getBoundingClientRect(); return [r.left, r.top, r.bottom].map(Math.round); });
  const was = await boxOf();
  await page.click('.hw-co-foot > button'); await page.waitForTimeout(150);
  const ask = await read(), now = await boxOf();
  step('SD-3 the second press stands where the first did', Math.abs(was[1] - now[1]) < 6 && now[0] - was[0] < 40, JSON.stringify([was, now]));
  step('SD-3 the first press asks, saying what it destroys', /^Destroys Steel Platebody\./.test(ask.why) && ask.btn !== car.btn, JSON.stringify(ask));
  if (shots) await a.shot('carry-ask');
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  const shut = await read();
  step('SD-3 Escape goes back to the line, the hand on Carry over', !shut.open && shut.doll > 0 && !shut.back && shut.head === 'Inventory' && /carry-piece/.test(shut.focus), JSON.stringify(shut));
  step('SD-2/3 nothing sent', (await carried()) === 0);
  if (shots) await a.shot('slot-line');

  /* ── SD-5 ── */
  await page.click('.hw-piece-fits [data-hs-act="carry-piece"]'); await ready();
  await page.click('.hw-co-foot > button'); await page.waitForTimeout(150);
  await page.click('.hw-co-foot > button');
  await page.waitForFunction(() => { const b = document.querySelector('.hw-co-stage.is-done'); return !!b; }, null, { timeout: 15000 }).catch(() => {});
  const done = await read();
  step('SD-5 the page shows the piece as it is now, its Level asked in words and no dead press', done.open && done.lead === 'First Rank III moved to Rune Platebody.' && done.btn === 'Equip' && done.hidden && /70/.test(done.why), JSON.stringify(done));
  step('SD-5 one carry in the ledger', (await carried()) === 1);
  if (shots) { await page.waitForTimeout(600); await a.shot('carry-done'); await page.setViewportSize({ width: 922, height: 423 }); await page.waitForTimeout(400); await a.shot('carry-done-phone'); await page.setViewportSize({ width: 1440, height: 900 }); }

  /* ── SD-6 ── */
  await page.click('[data-hs-act="carry-back"]'); await page.waitForTimeout(150);
  await page.click('.hw-piece-fits [data-hs-act="carry-piece"]'); await page.waitForTimeout(400);
  await page.click('.hw-co-lead .hs-goto'); await page.waitForTimeout(1500);
  const book = await page.evaluate(() => { const d = document.querySelector('.hs-win[data-hs-win="wiki"] details[data-hs-find="carry_over"]'); return d ? { open: d.open, seen: d.getClientRects().length > 0 } : null; });
  step('SD-6 How it works opens the Book on Carry over, its fold open', !!book && book.open && book.seen, JSON.stringify(book));
  if (shots) {
    await a.shot('book-carry-over');
    const W = '.hs-win[data-hs-win="wiki"] ';
    await page.click(W + '[data-hs-find="carry_over"] > summary');
    await page.mouse.move(20, 500); await page.waitForTimeout(1800); await a.shot('book-traits');
    await page.click(W + '[data-hs-act="wk-rank"][data-rank="3"]'); await page.click(W + '[data-hs-act="wk-slot"][data-slot="gloves"]'); await page.waitForTimeout(200); await a.shot('book-traits-gloves');
    await page.click(W + '[data-hs-act="wk-slot"][data-slot="all"]'); await page.click(W + '.wk-trait-later > summary'); await page.waitForTimeout(200); await a.shot('book-traits-later');
    await page.setViewportSize({ width: 922, height: 423 }); await page.waitForTimeout(400);
    await page.evaluate((w) => document.querySelector(w + '.wk-trait-tools').scrollIntoView(), W); await page.waitForTimeout(200); await a.shot('book-traits-phone');
    await page.setViewportSize({ width: 1440, height: 900 });
  }

  /* ── SD-4 ── */
  step('SD-4 no console errors', a.errors.length === 0, a.errors.join(' | '));
  step('SD-4 nothing left the machine', a.offsite.length === 0, a.offsite.join(' '));
} catch (e) {
  console.error('slot-doors-world: harness', e && e.stack || e);
  code = 2;
} finally {
  await world.close();
}
if (!code) code = fails.length ? 1 : 0;
console.log(code === 0 ? 'slot-doors-world: green' : 'slot-doors-world: RED (' + fails.length + ')');
process.exit(code);
