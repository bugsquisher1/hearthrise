#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/slot-doors-world.mjs — THE SLOT LINE'S IMBUE BLOCK AND CARRY OVER PANEL LOAD ON NEED, PLAYED (lane/boot-path-cut).
//
//   node tests/slot-doors-world.mjs [--shots DIR]     exit 0 green, 1 red, 2 harness
//
// tools/qa/local-world.mjs: the real play.html and engine on the replayed chain, a fresh account, only this process's in-memory database
// moves. The two panels left the town's boot path (src/shell/windows/inventory/slot-doors.js; tools/build-site.mjs SITE-10, tests/module-
// preload.mjs MP-7): this walks them through their door.
//   SD-1  the page boots without either panel's module (a first town never fetches imbue-line.js or carry.js)
//   SD-2  the weapon's line, the `imbuements` switch on and Brute Edges in the bag: the Imbue block comes, with its row and Imbue at the
//         server's fee, off only with its why beside it (nothing sent)
//   SD-3  the body's line with a free Trait piece: Carry over opens the panel, its head names the piece's Traits, a target row and its
//         press drawn from the server's quote (nothing sent)
//   SD-4  no console errors, nothing left the machine
// mutant-anchors: none — a manual walk of the real game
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
             values ($1, 0, 'steel_platebody', 'body', 40, 'rare', '[{"id":"first_rank","rank":2}]'::jsonb, null, 'muster_barrows', 600, 3, gen_random_uuid(), 1, $2, null)`, [uid, Date.now()]);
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
  step('SD-2 the weapon line draws the Imbue block through its door', !!imb && imb.on && /[\d,]+ gp$/.test(imb.btn || '') && imb.off === !!imb.why, JSON.stringify(imb));
  step('SD-2 the Imbue block\'s module came when the line asked', asked.some((u) => u.includes('imbue-line.js')), asked.join(' '));
  if (shots) await a.shot('slot-imbue');

  /* ── SD-3 ── */
  await page.click('.hw-slot[data-slot="body"]');
  await page.waitForSelector('.hw-piece-fits [data-hs-act="carry-piece"]', { timeout: 15000 }).catch(() => {});
  await page.click('.hw-piece-fits [data-hs-act="carry-piece"]');
  await page.waitForFunction(() => { const b = document.querySelector('.hw-slotline .hw-carry'); return b && !b.hidden && b.querySelector('.hw-carry-head').textContent; }, null, { timeout: 15000 }).catch(() => {});
  const car = await page.evaluate(() => {
    const b = document.querySelector('.hw-slotline .hw-carry');
    return b ? { hidden: b.hidden, head: b.querySelector('.hw-carry-head').textContent, why: b.querySelector('.hw-carry-why').textContent,
      rows: [...b.querySelectorAll('.hw-carry-to li')].map((li) => ({ name: li.querySelector('b').textContent, btn: li.querySelector('button').textContent, need: li.querySelector('.hw-fit-need').textContent })) } : null;
  });
  step('SD-3 Carry over opens its panel through its door, from the server\'s answer', !!car && !car.hidden && car.head.length > 0 && (car.rows.length > 0 || car.why.length > 0), JSON.stringify(car));
  step('SD-3 the Carry over module came', asked.some((u) => u.includes('carry.js')), asked.join(' '));
  const moved = (await sql("select count(*)::int as n from public.player_ledger where user_id = $1 and (intent like 'carry_over:%' or intent like 'imbue\\_apply:%')", [uid]))[0].n;
  step('SD-2/3 nothing sent', moved === 0, moved);
  if (shots) await a.shot('slot-carry');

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
