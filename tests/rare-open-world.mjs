#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/rare-open-world.mjs — RARES OPENED BY HAND, PLAYED: THE REAL GAME UNDER ?ui=iron, NO PRODUCTION.
//
//   node tests/rare-open-world.mjs [--shots DIR] [--viewport 1366x768]     exit 0 green, 1 red, 2 harness
//
// Owner 2026-12-22: Rares open by hand by default, wait in one square with their count, or Auto Open. tools/qa/local-world.mjs plays the real
// play.html and engine on the replayed chain, in this process's own database. The finds are planted there (a Rare is one in 15 hours), in the
// words 1510-rare-open.sql's trigger gives a hunt's own. A manual tool as end-card-world.mjs is (tests/guards-unregistered.json); the rules
// are proven in CI by tests/rare-open-db.mjs (the server) and tests/rare-open-client.mjs.
//   RW-1  the first page that draws the seal writes the default: this account opens by hand
//   RW-2  the Hunt Report stands on the seal, the square counts what waits, and no word on the page names an unopened Rare
//   RW-3  Break Seal opens ONE, the oldest; the sheet names it and the count falls by one
//   RW-4  Equip puts it on the hero named; the server holds it worn
//   RW-5  Auto Open opens what waits and is the server's after a reload
//   RW-6  with the switch off the page opens what waits, so the same account sees every Rare as it always did
//   RW-8  a Rare opens with a hunt on, and the hunt goes on
//   RW-9  the return (the Hunt Report's Welcome Back) shows the seal, never the Rare's name, and Break Seal opens it where it stands
//   RW-10 a Rare moves in town only (1627): Deposit is off during a hunt; in town it goes into Storage from the Hunt Report, stands there after a reload,
//         and comes out from the Storage window
//   RW-11 several opened in a running hunt and put on one after another: each leaves the Seals row, the next is picked, Found This Hunt keeps them all
//   RW-7  no console error, nothing left the machine
// mutant-anchors: none — a manual walk of the real game; the rules are mutation-proven in tests/rare-open-db.mjs
// ════════════════════════════════════════════════════════════════════════
import { resolve as resolvePath } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';

const args = process.argv.slice(2);
const arg = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const shots = arg('--shots') ? resolvePath(arg('--shots')) : null;
const [width, height] = (arg('--viewport') || '1366x768').split('x').map(Number);
const fails = [];
const step = (name, ok, got) => { console.log((ok ? '  ok   ' : '  RED  ') + name + (ok ? '' : ' -- ' + String(got).slice(0, 600))); if (!ok) fails.push(name); };
const WIN = '[data-hs-win="hunt-summary"]';
const FINDS = [['hunter_necklace', 'necklace'], ['leather_boots', 'boots'], ['bronze_sword', 'weapon']];

const world = await openWorld({ tickMs: false });
let code = 0;
try {
  const sql = async (q, a) => (await world.db.query(q, a || [])).rows;
  const p = await world.play({ account: 'opener', viewport: { width, height }, shots });
  await p.createHero('Sella');
  const uid = (await sql('select id from auth.users where email = $1', [p.email]))[0].id;
  const section = async () => (await sql("select public.hr_state_of($1, 0)->'pieces' as s", [uid]))[0].s;
  const enter = async (query) => {
    await p.page.goto(world.url + query, { waitUntil: 'load' });
    await p.page.waitForSelector('[data-app="play"], .hs-launchers', { timeout: 60000 });
    if (await p.page.$('[data-app="play"]')) await p.page.click('[data-app="play"]');
    await p.page.waitForSelector('.hs-launchers', { timeout: 60000 });
    await p.page.waitForTimeout(1500);
  };
  const open = async () => { if (!(await p.page.$(WIN))) await p.page.keyboard.press('l'); await p.page.waitForSelector(WIN + ' .hsum-card.is-on', { timeout: 20000 }); await p.page.waitForTimeout(1200); };
  const press = (sel) => p.page.click(WIN + ' ' + sel);

  await p.enterHunt('mill_cellar');
  const last = 'select id, instance_id, end_reason, ended_at from public.hunt_sessions where user_id = $1 order by entered_at desc limit 1';
  let s = (await sql(last, [uid]))[0];
  for (let i = 0; i < 12 && !s.ended_at; i++) { await world.skip(5); s = (await sql(last, [uid]))[0]; }
  step('CONTROL the first hunt ended', !!s.ended_at, JSON.stringify(s));
  await p.page.waitForSelector(WIN + ' .hsum-card.is-on', { timeout: 60000 });   // the four hunted it together, so the stage holds four

  await enter('?ui=iron');
  step('RW-1 the default is written: this account opens by hand', (await section()).auto_open === false, JSON.stringify(await section()));
  const trait = (await sql('select trait_id from public.hr_piece_traits limit 1').catch(() => []))[0];
  const id = trait ? trait.trait_id : 'early';
  for (const [i, [base, slot]] of FINDS.entries()) {
    await sql(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, session_id, kill_unit, at_ms, unopened)
      values ($1, 0, $2, $3, 5, $4, $5::jsonb, 'mill_cellar', 1, 1, $6, $7, $8, $9, true)`,
    [uid, base, slot, i === 1 ? 'very_rare' : 'rare', JSON.stringify([{ id, rank: 1 }].concat(i === 1 ? [{ id: 'ledge_footing', rank: 1 }] : [])), s.instance_id, s.id, 900 + i, Date.now() - 60000 + i * 1000]);
  }
  await enter('?ui=iron');
  await open();
  const text = () => p.page.evaluate((w) => document.querySelector(w).innerText + ' ' + [...document.querySelectorAll(w + ' [title]')].map((e) => e.title).join(' '), WIN);
  const count = () => p.page.evaluate((w) => [...document.querySelectorAll(w + ' .rr-kind')].reduce((n, b) => n + Number(b.querySelector('.ik-q').textContent || 1), 0), WIN);
  /* the report stands before the seals the server named have reached it */
  for (let i = 0; i < 40 && (await count()) !== 3; i++) await p.page.waitForTimeout(250);
  step('RW-2 a stack a rarity, three waiting', (await count()) === 3, await count());
  const said = await p.page.evaluate(() => document.body.innerText);
  step('RW-2 ...and nothing on the page names one', !/Bronze Platelegs|Leather Boots|Bronze Sword/i.test((await text()) + said), said);
  const shut = (await section()).pieces;
  step('RW-2 ...nor does the server say what one is', shut.length === 3 && shut.every((x) => x.unopened === true && !('base' in x) && !('traits' in x) && !('sell' in x)), JSON.stringify(shut));
  await press('.rr-kind[data-r="rare"]');
  await p.shot('rare-sealed');
  await press('.rr-break');
  await p.page.waitForTimeout(700); await p.shot('rare-breaking');
  await p.page.waitForTimeout(1800);
  const sec = await section();
  step('RW-3 one press opened the oldest alone', sec.pieces.filter((x) => x.unopened).length === 2 && sec.pieces.some((x) => x.base === FINDS[0][0] && x.unopened !== true) && (await count()) === 2, JSON.stringify(sec));
  await p.shot('rare-open');
  if (process.env.HR_BOXES) console.log(await p.page.evaluate((w) => ['.hs-win-body','.rr-cols','.rr','.rr-sheet','.rr-tabs','.rr-heroes','.rr-ledge','.rr-facts','.hsum-foot','.hsum-actions'].map((q) => { const e = document.querySelector(w + ' ' + q); if (!e) return q + ' -'; const r = e.getBoundingClientRect(); return q + ' ' + Math.round(r.top) + '..' + Math.round(r.bottom) + ' sh' + e.scrollHeight + ' ch' + e.clientHeight; }).join('\n'), WIN));
  await press('.rr-wear:not([hidden]):not([disabled])').catch(() => {});
  await p.page.waitForTimeout(1500);
  const worn = (await section()).pieces.find((x) => x.base === FINDS[0][0]).worn;
  step('RW-4 Equip put it on', !!worn, JSON.stringify(worn));
  await p.shot('rare-worn');
  await press('.rr-auto');
  await p.page.waitForTimeout(1500);
  await p.shot('rare-auto');
  await enter('?ui=iron');
  const after = await section();
  step('RW-5 Auto Open opened what waited and is remembered', after.auto_open === true && !after.pieces.some((x) => x.unopened), JSON.stringify(after));
  await open();
  await p.shot('rare-none-waiting');
  await sql('update public.trait_pieces set unopened = true where user_id = $1 and base = $2', [uid, FINDS[2][0]]);
  await enter('?ui=off'); if (process.env.DBG) { await open(); await p.page.screenshot({ path: '/tmp/rep/off.png' }); console.log(await p.page.evaluate(() => document.querySelector('[data-hs-win="hunt-summary"]').outerHTML.slice(0, 1500))); await p.page.keyboard.press('Escape'); }
  await p.page.waitForTimeout(1500);
  await open();
  step('RW-6 with the switch off what waits is opened, and the card names every Rare, and has no seal', /Bronze Sword/i.test(await text()) && !(await p.page.$('.rr')), await text());
  await p.shot('rare-switch-off');
  /* a hunt open, by hand again: what waits opens there as it does in town */
  await enter('?ui=iron');
  await open();
  if (process.env.DBG) { await p.page.screenshot({ path: '/tmp/rep/on.png' }); console.log(await p.page.evaluate(() => { const e = document.querySelector('.rr-auto'); return e && JSON.stringify([e.disabled, e.getBoundingClientRect(), document.elementFromPoint(e.getBoundingClientRect().x + 5, e.getBoundingClientRect().y + 5)?.outerHTML.slice(0, 200)]); })); }
  await press('.rr-auto');
  await p.page.waitForTimeout(1200);
  await sql('update public.trait_pieces set unopened = true where user_id = $1 and base = $2', [uid, FINDS[1][0]]);
  await enter('?ui=iron');
  await p.enterHunt('millrace_sewer');
  await p.page.waitForTimeout(2500);
  await open();
  await p.shot('rare-in-hunt');
  await press('.rr-break');
  await p.page.waitForTimeout(2500);
  let going = (await sql(last, [uid]))[0];
  step('RW-8 opened with the hunt on, and the hunt goes on', (await section()).pieces.every((x) => !x.unopened) && !going.ended_at, JSON.stringify([await section(), going]));
  await p.shot('rare-in-hunt-open');
  const kept = async () => (await section()).pieces.filter((x) => x.stored === true).map((x) => x.base).join();
  const offWhy = await p.page.evaluate((w) => { const e = document.querySelector(w + ' .rr-store'); return e && !e.hidden && e.disabled ? e.title : null; }, WIN);
  step('RW-10 Deposit is off during a hunt and says why', /town/i.test(offWhy || ''), offWhy);
  /* RW-11: three more found in the running hunt, opened, then put on one after another (or, off for this hero, left): each leaves the row as it goes on */
  for (const [i, [base, slot]] of [['leather_gloves', 'gloves'], ['bronze_belt', 'belt'], ['bronze_helm', 'helmet']].entries()) {
    await sql(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, session_id, kill_unit, at_ms, unopened)
      values ($1, 0, $2, $3, 5, 'rare', $4::jsonb, 'millrace_sewer', 1, 1, $5, $6, $7, $8, true)`, [uid, base, slot, JSON.stringify([{ id, rank: 1 }]), going.instance_id, going.id, 950 + i, Date.now() - 30000 + i * 1000]);
  }
  await enter('?ui=iron');
  await open();
  const shelf = () => p.page.evaluate((w) => ({ row: [...document.querySelectorAll(w + ' .rp-shelf [data-piece]')].map((b) => b.getAttribute('data-piece')), on: (document.querySelector(w + ' .rp-shelf .is-sel') || { getAttribute: () => null }).getAttribute('data-piece'), left: [...document.querySelectorAll(w + ' .rr-kind')].length, found: ((/Found This Hunt\s*(\d+)/i.exec(document.querySelector(w + ' .rp-seals').innerText)) || [])[1] }), WIN);
  for (let i = 0; i < 4 && (await shelf()).left; i++) { if (!(await p.page.$(WIN + ' .rr-break:not([hidden])'))) await press('.rr-kind'); await press('.rr-break').catch(() => {}); await p.page.waitForTimeout(2500); }
  let seen = await shelf();
  const all = seen.found;
  step('RW-11 CONTROL three seals opened in a running hunt wait in the row', seen.row.length >= 3 && !seen.left, JSON.stringify(seen));
  await p.shot('rare-row-before');
  for (let i = 0; i < 3 && seen.row.length; i++) {
    if (!seen.on) { await press('.rp-shelf [data-piece]'); await p.page.waitForTimeout(600); seen = await shelf(); }
    const was = seen;
    await press('.rr-wear');
    await p.page.waitForTimeout(2500);
    seen = await shelf();
    const mine = (await section()).pieces.find((x) => x.id === was.on) || {};
    step('RW-11 Equip ' + (i + 1) + ': it leaves the row, the next is picked, the count stays', !seen.row.includes(was.on) && seen.row.length === was.row.length - 1 && (!seen.row.length || seen.row.includes(seen.on)) && seen.found === all, JSON.stringify([was, seen, mine, await text()]));
  }
  await p.shot('rare-row-after');
  /* Leave Hunt, asked once, with the report closed */
  await p.page.keyboard.press('Escape'); await p.page.waitForTimeout(500);
  await p.page.click('[data-hs-act="leave"]:not([hidden])'); await p.page.waitForTimeout(600);
  await p.page.click('[data-hs-act="leave"]:not([hidden])').catch(() => {});
  /* the leave lands at the hunt's next settle, after the fight on screen: this world has no clock of its own, so it is moved on */
  await p.page.waitForTimeout(4000);
  for (let i = 0; i < 12 && !(await sql(last, [uid]))[0].ended_at; i++) await world.skip(1);
  step('CONTROL the hunt was left', !!(await sql(last, [uid]))[0].ended_at, JSON.stringify((await sql(last, [uid]))[0]));
  /* town's report holds the last hunt's own finds, so this one is a find of the hunt just left */
  await sql('update public.trait_pieces set session_id = $2 where user_id = $1 and base = $3', [uid, going.id, FINDS[1][0]]);
  await enter('?ui=iron');
  await open();
  if (await p.page.$(WIN + ' .rr-square')) await press('.rr-square').catch(() => {});
  await press('.rr-store');
  await p.page.waitForTimeout(1500);
  step('RW-10 ...and Deposit in town puts it in Storage', (await kept()) === FINDS[1][0], JSON.stringify(await section()));
  await p.shot('rare-stored');
  await enter('?ui=iron');
  await p.page.keyboard.press('t');
  const BANK = '[data-hs-win="storage"] .stg [data-piece]';   // the new Storage's own grid (storage-iron.js)
  await p.page.waitForSelector(BANK, { timeout: 20000 });
  await p.page.waitForTimeout(800);
  await p.shot('rare-in-storage');
  await p.page.click(BANK);
  await p.page.waitForTimeout(1500);
  step('RW-10 ...and Withdraw from the Storage window', (await kept()) === '' && !(await p.page.$(BANK)), JSON.stringify(await section()));
  if (process.env.HR_BOXES) console.log(await p.page.evaluate((w) => [...document.querySelectorAll(w + ' .rr-left > *')].filter((e) => e.offsetHeight).map((e) => e.className + ' ' + e.offsetHeight + ' ' + e.innerHTML.slice(0, 90)).join('\n'), WIN));

  /* the page closed while a hunt runs on, and the return card: the seal and its count, never the name */
  await p.enterHunt('millrace_sewer');
  going = (await sql(last, [uid]))[0];
  await sql('update public.trait_pieces set unopened = true, session_id = $2, at_ms = $3 where user_id = $1 and base = $4', [uid, going.id, Date.now(), FINDS[2][0]]);
  await p.page.goto('about:blank');
  await world.skip(60, { away: true });
  await enter('?ui=iron');
  /* a return to one hunt is the Hunt Report itself, open on the seal (the approved early game prototype's Welcome Back) */
  await p.page.waitForSelector(WIN + ' .rr-break:not([hidden])', { timeout: 20000 });
  await p.page.waitForTimeout(1500);
  const told = await text();
  await p.shot('rare-return-card');
  step('RW-9 the return shows the seal and names nothing', /Welcome Back/i.test(told) && /Break Seal/i.test(told) && !/Bronze Sword/i.test(told), told);
  /* the hour away may have found seals of its own: the press opens one of them all */
  const sealed = async () => (await section()).pieces.filter((x) => x.unopened).length, before = await sealed();
  await press('.rr-break');
  await p.page.waitForTimeout(2500);
  step('RW-9 its press opens one where it stands', before > 0 && (await sealed()) === before - 1, JSON.stringify([before, await section()]));

  step('RW-7 no console error, nothing left the machine', !p.errors.length && !p.offsite.length, JSON.stringify([p.errors, p.offsite]));
} catch (e) { console.error('rare-open-world: HARNESS ' + (e && e.stack || e)); code = 2; }
await world.close();
code = code || (fails.length ? 1 : 0);
console.log(code === 2 ? 'rare-open-world: HARNESS' : code ? 'rare-open-world: RED, ' + fails.length + ' step(s)' : 'rare-open-world: opened by hand, one square, Auto Open remembered, the old card unchanged');
process.exit(code);
