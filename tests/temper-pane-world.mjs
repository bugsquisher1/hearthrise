#!/usr/bin/env node
// ci-step: in-page-80 | Temper, played - asked first, one rank for the fee, kept over a reload
// ci-run: node tools/mutant-gate.mjs node tests/temper-pane-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/temper-pane-world.mjs — TEMPER UNDER THE SHOP'S SERVICES, PLAYED: A FRESH ACCOUNT, THE REAL GAME, NO PRODUCTION (lane/temper-pane).
//
//   node tests/temper-pane-world.mjs [--shots DIR] [--viewport 1440x900]     exit 0 green, 1 red, 2 harness
//
// tools/qa/local-world.mjs: the real play.html and engine on the replayed chain. Only this process's in-memory database moves: the
// `temper_steps` switch planted off, then on (1142-temper-armed.sql lights it; the pane must hide before it is applied), and the hero brought to where the smith's crier speaks to it
// (Level 40, Steel worn, a few Fine Tempering Salts, a purse). A walk, played by night (in-page-80); the rules are mutation-proven
// in CI by tests/temper-pane.mjs.
//
//   TW-1  dark (the switch off, as before 1142): R opens the Shop on Services, and Stamina and Blessings show with no Temper section
//   TW-2  lit: a new hero reads "Opens at Level 15" and no rows; a Level 40 hero on Steel: the section lists each worn piece with its Temper, the next rank's gold and salts (the server's
//         quote, hr_temper_rank_quote) and Temper for that gold
//   TW-3  the first press asks (Confirm, the ask's words on the section's line) and sends nothing; the next tempers the weapon to 1 from the
//         answer; the slots now short of salts say how many more and link where they are made
//   TW-4  a reload keeps Temper 1 (the server's hero_temper), the purse moved by exactly the fee
//   TW-5  no console errors, nothing left the machine
// screen: tablet (the old Shop's Services, which phones and tablets still draw; a computer's is read by shop-iron)
// mutant-anchors: none — a walk of the real game
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';
/* The words come from the text home and the formatter the section uses (src/data/text/shop.js, src/render/format.js), never a pasted copy. */
import { t } from '../src/render/player-text.js';
import { gold } from '../src/render/format.js';
import { TEMPER_STEPS } from '../src/data/temper.js';

const args = process.argv.slice(2);
const shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
const vp = args.includes('--viewport') ? args[args.indexOf('--viewport') + 1].split('x').map(Number) : [1440, 900];
if (shots) mkdirSync(shots, { recursive: true });
const fails = [];
const step = (name, ok, got) => {
  console.log((ok ? '✓ ' : '✗ ') + name + (ok ? '' : ' :: ' + String(got === undefined ? '' : got).slice(0, 400)));
  if (!ok) fails.push(name);
};
const GEAR = Object.freeze({ weapon: 'steel_sword', body: 'steel_platebody', helmet: 'steel_helm' });
const SALTS = 'fine_temper_salts', PURSE = 50000;

const world = await openWorld({ tickMs: false });
let code = 0;
try {
  const sql = async (s, p) => (await world.db.query(s, p)).rows;
  const a = await world.play({ account: 'temperer', viewport: { width: vp[0], height: vp[1] }, shots });
  const page = a.page;
  await a.createHero('Temperer');
  await a.shutFirstScreen();   // an account of one hero is met by Recruit Heroes
  await page.waitForSelector('.hs-launchers');
  const uid = (await sql(`select user_id from public.character_names where name = 'Temperer'`))[0].user_id;
  const openServices = async () => {
    if (!(await page.$('.hw-services'))) await page.keyboard.press('r');
    await page.waitForSelector('.hw-services');
    await page.waitForTimeout(1500);   // the sheet's open transition finishes before any shot
  };
  const read = () => page.evaluate(() => {
    const box = document.querySelector('.hw-services .hw-temper');
    const rows = [...document.querySelectorAll('.hw-temper-row')].map((li) => ({ slot: li.getAttribute('data-slot'), name: li.querySelector('b').textContent,
      now: li.querySelector('.hw-temper-now').textContent, next: li.querySelector('.hw-temper-next').textContent, cost: li.querySelector('.hw-temper-cost').textContent,
      why: li.querySelector('.hw-temper-why').textContent, where: li.querySelector('.hw-temper-where').textContent,
      btn: li.querySelector('[data-hs-act="temper"]').textContent, off: li.querySelector('[data-hs-act="temper"]').disabled,
      btnHidden: li.querySelector('[data-hs-act="temper"]').hidden, link: !!li.querySelector('.hw-temper-where .hs-goto') }));
    return { shown: !!box && !box.hidden && box.getClientRects().length > 0, rows, msg: (document.querySelector('.hw-temper-msg') || {}).textContent || '',
      stamina: !!document.querySelector('.hw-services .hw-stam-now'), blessings: document.querySelectorAll('.hw-services .hw-bless li').length };
  });

  /* ── TW-1 ── the switch off, as a database before 1142 holds it */
  await sql("update public.hr_flags set enabled = false where key = 'temper_steps'");
  await a.reload(); await page.waitForSelector('.hs-launchers'); await a.shutFirstScreen();
  await openServices();
  let r = await read();
  step('TW-1 dark: Services shows Stamina and Blessings and no Temper', !r.shown && r.stamina && r.blessings > 0 && r.rows.length === 0, JSON.stringify(r));
  if (shots) await a.shot('services-dark');

  /* ── TW-2 ── lit: a new hero under Level 15 (lane/temper-early) reads when Temper opens, no row of locks */
  await sql("update public.hr_flags set enabled = true where key = 'temper_steps'");
  await a.reload(); await page.waitForSelector('.hs-launchers'); await a.shutFirstScreen(); await openServices();
  await page.waitForFunction(() => { const b = document.querySelector('.hw-services .hw-temper'); return b && !b.hidden; }, null, { timeout: 15000 }).catch(() => {});
  r = await read();
  const opens = await page.evaluate(() => { const e = document.querySelector('.hw-temper-none'); return e && e.getClientRects().length ? e.textContent : null; });
  step('TW-2 lit under Level 15: one line says when Temper opens', r.shown && r.rows.length === 0 && opens === t('shop.temper_opens', { level: 15 }), JSON.stringify(r) + ' | ' + opens);
  if (shots) await a.shot('services-under-40');
  /* the hero where the smith's crier speaks to it */
  await sql('update public.player_state set level_xp = public.hr_char_xp_for_level(40) where user_id = $1 and slot = 0', [uid]);
  for (const [slot, item] of Object.entries(GEAR)) {
    await sql('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3) on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id', [uid, slot, item]);
  }
  const q = (await sql("select public.hr_temper_rank_quote('weapon', 1, 40) as q"))[0].q;
  await sql('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [uid, SALTS, q.kits]);
  await sql('update public.account_wallet set gold = $2 where user_id = $1', [uid, PURSE]);
  await a.reload(); await page.waitForSelector('.hs-launchers'); await a.shutFirstScreen(); await openServices();
  await page.waitForFunction(() => document.querySelectorAll('.hw-temper-row').length > 0, null, { timeout: 15000 }).catch(() => {});
  r = await read();
  const w = r.rows.find((x) => x.slot === 'weapon');
  const press = t('shop.temper_press', { gold: gold(q.fee) });
  step('TW-2 lit: the section lists the three worn pieces', r.shown && r.rows.length === 3, JSON.stringify(r.rows.map((x) => x.slot)));
  step('TW-2 the weapon row reads Temper 0 and the server\'s quote', !!w && w.name === 'Steel Sword' && w.now === t('shop.temper_status', { slot: 'Weapon', rank: 0, max: 5, level: 40 })
    && w.cost === t('shop.temper_needs', { kits: String(q.kits), kit: 'Fine Tempering Salts', held: String(q.kits) }) && w.btn === press && !w.off, JSON.stringify(w));
  if (shots) await a.shot('services-temper');

  /* ── TW-3 ── */
  await page.click('.hw-temper-row[data-slot="weapon"] [data-hs-act="temper"]');
  await page.waitForTimeout(800);
  r = await read();
  const asked = r.rows.find((x) => x.slot === 'weapon');
  step('TW-3 the first press asks and sends nothing', asked.btn === t('controls.sure') && r.msg === t('shop.temper_ask', { slot: 'Weapon', next: 1, kits: String(q.kits), kit: 'Fine Tempering Salts', gold: gold(q.fee), left: gold(PURSE - q.fee) })
    && (await sql('select count(*)::int as n from public.hero_temper where user_id = $1', [uid]))[0].n === 0, JSON.stringify(asked) + ' | ' + r.msg);
  if (shots) await a.shot('temper-asked');
  await page.waitForTimeout(700);
  await page.click('.hw-temper-row[data-slot="weapon"] [data-hs-act="temper"]');
  const plus = t('shop.temper_status_plus', { slot: 'Weapon', rank: 1, max: 5, level: 40 + TEMPER_STEPS.ilPerRank, plus: TEMPER_STEPS.ilPerRank });
  const said = t('shop.temper_done', { slot: 'Weapon', rank: 1 });
  /* the row moves with the answer's envelope, the line with the answer's words a moment after */
  await page.waitForFunction(([want, line]) => { const e = document.querySelector('.hw-temper-row[data-slot="weapon"] .hw-temper-now'), m = document.querySelector('.hw-temper-msg');
    return e && e.textContent === want && m && m.textContent === line; }, [plus, said], { timeout: 20000 }).catch(() => {});
  r = await read();
  const done = r.rows.find((x) => x.slot === 'weapon'), body = r.rows.find((x) => x.slot === 'body');
  step('TW-3 the next press tempers the weapon to 1, from the answer', done.now === plus && done.next === t('shop.temper_next_at', { level: 2 * TEMPER_STEPS.rankEvery }) && done.btnHidden
    && r.msg === said, JSON.stringify(done) + ' | ' + r.msg);
  step('TW-3 a slot now short of salts says how many more and where they are made', !!body && body.off && /^Requires \d+ more Fine Tempering Salts$/.test(body.why) && /Smithing/.test(body.where) && body.link && /^Temper — [\d,]+ gp$/.test(body.btn), JSON.stringify(body));
  if (shots) await a.shot('temper-done');
  /* the section where the smith's crier link brings it (its data-hs-find): the slots short of salts, in view */
  if (shots) { await page.evaluate(() => document.querySelector('.hw-temper').scrollIntoView({ block: 'start' })); await page.waitForTimeout(300); await a.shot('temper-short'); }

  /* ── TW-4 ── */
  await a.reload(); await page.waitForSelector('.hs-launchers'); await a.shutFirstScreen(); await openServices();
  await page.waitForFunction(() => document.querySelectorAll('.hw-temper-row').length > 0, null, { timeout: 15000 }).catch(() => {});
  r = await read();
  const kept = r.rows.find((x) => x.slot === 'weapon');
  const rank = (await sql("select rank from public.hero_temper where user_id = $1 and slot = 0 and equip_slot = 'weapon'", [uid]))[0];
  const purse = Number((await sql('select gold from public.account_wallet where user_id = $1', [uid]))[0].gold);
  step('TW-4 a reload keeps Temper 1, the server\'s rank', !!kept && kept.now === plus && rank && rank.rank === 1, JSON.stringify(kept) + ' ' + JSON.stringify(rank));
  step('TW-4 the purse moved by exactly the fee', purse === PURSE - q.fee, purse + ' vs ' + (PURSE - q.fee));

  /* ── TW-5 ── */
  step('TW-5 no console errors', a.errors.length === 0, a.errors.join(' | '));
  step('TW-5 nothing left the machine', a.offsite.length === 0, a.offsite.join(' '));
} catch (e) {
  console.error('temper-pane-world: harness', e && e.stack || e);
  code = 2;
} finally {
  await world.close();
}
if (!code) code = fails.length ? 1 : 0;
console.log(code === 0 ? 'temper-pane-world: green' : 'temper-pane-world: RED (' + fails.length + ')');
process.exit(code);
