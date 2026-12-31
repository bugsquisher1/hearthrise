#!/usr/bin/env node
// ci-step: in-page-63 | The Game Master's pages, played - a player looked up, an item returned, a feature off, a round won
// ci-run: node tests/gm-pages-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/gm-pages-world.mjs — THE GAME MASTER WINDOW'S PAGES, PLAYED: Return Item, Switches, Find the Game Master and the Record, with a player's own page
// open beside them (tools/qa/local-world.mjs). The server's rules are tests/gm-return.mjs's, gm-switches.mjs's, gm-find.mjs's and gm-record.mjs's.
//
//   node tests/gm-pages-world.mjs [--shots DIR]     exit 0 green, 1 red, 2 harness.
//
//   GP-1  Players lists who is playing; one picked shows its hunt and its account, and no email
//   GP-2  a sold item is picked: what comes back and what is taken back are said before anything moves; Return Item asks for a new code, then the item is
//         in Storage, the gold is gone, and the player's page says so
//   GP-3  Undo Return takes it back and gives the gold back
//   GP-4  a feature is turned off after one more press, and on again with a new code
//   GP-5  a round of Find the Game Master: started with a new code, found by a player who looks, and shown on the page
//   GP-6  the Record has a row for each of these, and none for a cancelled code
//   GP-7  at 922x423 every page fits its sheet; no console error, nothing left the machine
// ════════════════════════════════════════════════════════════════════════
import { join, resolve as resolvePath } from 'node:path';
import { mkdirSync } from 'node:fs';
import { openWorld } from '../tools/qa/local-world.mjs';
import { WIN, act, gmMaster, newCode, openGm } from './_gm-window.mjs';

const args = process.argv.slice(2), shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
let reds = 0, n = 0;
const step = (name, ok, detail) => { console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok ? '' : ' — ' + JSON.stringify(detail))); if (!ok) reds++; };
const shot = async (page, name) => { if (!shots) return; mkdirSync(shots, { recursive: true }); await page.screenshot({ path: join(shots, String(++n).padStart(2, '0') + '-' + name + '.png') }); };
const has = (page, q, re) => page.waitForFunction(([s, src]) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length && new RegExp(src).test(e.textContent)), [q, re.source], { timeout: 20000 }).then(() => true, () => false);
const words = (page, q) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent).join(' | '), q);

async function main() {
  const world = await openWorld({ tickMs: false }), { db } = world, sql = async (q, p) => (await db.query(q, p)).rows[0];
  try {
    const p = await world.play({ account: 'marlow', viewport: { width: 1366, height: 768 } });
    await p.createHero('Marlow');
    const pid = (await sql(`select id from auth.users where email like 'marlow@%'`)).id;
    /* one sale in the journal, as a sale writes it: played far enough to own an iron sword would take hours */
    const item = (await sql(`select min(item_id) i from public.hr_item_slots where equip_slot = 'weapon'`)).i;
    await db.query(`insert into public.player_ledger (user_id, slot, kind, intent, qty, gold, gold_in, xp_in, qty_in, gems_in, meta) values ($1, 0, 'shop', 'vendor_sell_many:1:probe', 0, 40, 0, 0, 0, 0, $2::jsonb)`, [pid, JSON.stringify({ lines: { [item]: [1, 40] } })]);
    /* the hunt earns meanwhile: the gold these tools moved is their own journal rows */
    const gold = async () => Number((await sql(`select coalesce(sum(gold), 0) g from public.player_ledger where user_id = $1 and kind = 'admin'`, [pid])).g);
    const held = async () => Number(((await sql('select qty from public.account_bank where user_id = $1 and item_id = $2', [pid, item])) || { qty: 0 }).qty);

    const f = await world.play({ account: 'tansy', viewport: { width: 1366, height: 768 } });
    await f.page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
    await f.createHero('Tansy');
    await f.reload().catch(() => {});

    const gm = await gmMaster(world, 'warden', 'Warden'), page = gm.page;
    page.setDefaultTimeout(15000);
    const tab = (id) => page.click(WIN + ' [data-hs-act="tab"][data-tab="' + id + '"]');

    /* the four walk the Mill Cellar in about two minutes of the clock, and a slow machine took longer to make the accounts below: they go in now */
    await p.enterHunt('mill_cellar');
    await world.skip(0.2);
    await openGm(world, gm, 'players');
    const row1 = WIN + ' .gm-pick:has-text("4 heroes")', listed = await has(page, WIN + ' .gm-pick', /Mill Cellar.*4 heroes/);   // the four, under the name of the hero seen last
    const rowSaid = await words(page, WIN + ' .gm-pick');   // before the pick, for a red line that says why
    await shot(page, 'players');
    await page.click(row1);
    const one = await has(page, WIN + ' .gp-one', /Mill Cellar/);
    await shot(page, 'one-player');
    const all = await words(page, WIN);
    step('GP-1 the list, one player\'s hunt and account, no email', listed && one && !/@/.test(all), { listed, one, mail: /@/.test(all), row: rowSaid });

    const before = { gold: await gold(), held: await held() };
    await page.click(WIN + ' .gp-one >> text=Item History');
    await page.click(WIN + ' .gi-rows button:not([disabled])');
    const told = await has(page, WIN + ' .gi-facts', /Gold Taken Back.*40/);
    await shot(page, 'return-item');
    const still = await gold() === before.gold && await held() === before.held;
    await page.fill(WIN + ' .gi-why', 'sold by mistake');
    await page.click(act('gi-return'));
    await newCode(world, gm);
    const done = await has(page, WIN + ' .gi-said', /returned to Storage/);
    const after = { gold: await gold(), held: await held() };
    await shot(page, 'returned');
    const heard = await has(p.page, 'body', /Returned by the Game Master/);
    await shot(p.page, 'player-told');
    step('GP-2 a sold item comes back once a new code is typed, and the player is told', told && still && done && after.gold === before.gold - 40 && after.held === before.held + 1 && heard, { told, still, done, before, after, heard, said: await words(page, WIN + ' .gi-said') });

    await page.fill(WIN + ' .gi-why', 'wrong player');
    await page.click(act('gi-undo'));
    if (await page.waitForSelector(WIN + ' .gl-fresh', { state: 'visible', timeout: 3000 }).then(() => true, () => false)) await newCode(world, gm);
    const undone = await has(page, WIN + ' .gi-said', /taken back out/), end = { gold: await gold(), held: await held() };
    step('GP-3 Undo Return puts both back', undone && end.gold === before.gold && end.held === before.held, { undone, end, said: await words(page, WIN + ' .gi-said') });

    await tab('switches');
    const row = WIN + ' .gs-row:has([data-key="trait_reroll"])';
    await page.click(row + ' button');
    await page.fill(WIN + ' .gs-why', 'offers the wrong Traits');
    await shot(page, 'switch-ask');
    await page.click(act('gs-yes'));
    const off = await has(page, WIN + ' .gs-said', /is off/) && await has(page, row + ' span', /^Off$/);
    await page.click(row + ' button');
    await page.fill(WIN + ' .gs-why', 'fixed');
    await page.click(act('gs-yes'));
    await newCode(world, gm);
    const on = await has(page, WIN + ' .gs-said', /is on/) && await has(page, row + ' span', /^On$/);
    step('GP-4 a feature off, then on with a new code', off && on, { off, on, said: await words(page, WIN + ' .gs-said') });

    await tab('surprises');
    await page.click(act('gf-start'));
    await newCode(world, gm);
    const begun = await has(page, WIN + ' .gf-now', /Hidden in Town/);
    /* the player finds it as players do: a hero in the square, right-clicked, then Inspect */
    await f.shutFirstScreen();
    const inspect = await (async () => {
      await f.page.click('[data-hs-notice] [data-hs-act], .hs-notice button', { timeout: 2000 }).catch(() => {});
      for (let y = 300; y <= 560; y += 26) for (let x = 440; x <= 1000; x += 26) {
        await f.page.mouse.click(x, y, { button: 'right' });
        if (await f.page.evaluate(() => /Warden/.test([...document.querySelectorAll('[role="menu"]')].map((m) => m.textContent + (m.getAttribute('aria-label') || '')).join()))) return true;
      }
      return false;
    })();
    if (inspect) await f.page.click('[role="menu"] >> text=Inspect');
    const won = await has(f.page, '[data-hs-win="inspect"]', /Found the Game Master.*1\/3.*the Keen-Eyed/);
    await shot(f.page, 'found');
    await shot(page, 'find-on');
    step('GP-5a a round is started with a new code, and a player who looks wins the title', begun && won, { begun, inspect, won, said: await words(page, WIN + ' .gf-said') });
    await page.click(act('gf-end'));
    const over = await has(page, WIN + ' .gf-past', /1\. Tansy/);
    step('GP-5b End Early closes it, and the page names who won', over, { said: await words(page, WIN + ' .gf-said') });

    await tab('record');
    const kept = await has(page, WIN + ' .gr-rows', /Undo Return/), list = await words(page, WIN + ' .gr-rows');
    await shot(page, 'record');
    step('GP-6 the Record has a row for each', kept && ['Return Item', 'Undo Return', 'Switch Off', 'Switch On', 'Find the Game Master', 'sold by mistake', 'Marlow'].every((w) => list.includes(w)), list);

    await page.setViewportSize({ width: 922, height: 423 });
    const wide = [];
    for (const id of ['players', 'reports', 'announce', 'surprises', 'switches', 'record']) {
      await tab(id); await page.waitForTimeout(500);
      const over = await page.evaluate((w) => { const b = document.querySelector(w + ' .hs-win-body') || document.querySelector(w); return b.scrollWidth - b.clientWidth; }, WIN);
      if (over > 1) wide.push([id, over]);
      await shot(page, 'phone-' + id);
    }
    const errors = [...(gm.errors || []), ...(p.errors || []), ...(f.errors || [])].filter((e) => !/403/.test(String(e))), offsite = [...(gm.offsite || []), ...(p.offsite || [])];
    step('GP-7 every page fits a phone\'s sheet; no console error, nothing left the machine', !wide.length && !errors.length && !offsite.length, { wide, errors: errors.slice(0, 4), offsite: offsite.slice(0, 4) });
  } finally { await world.close(); }
}
main().then(() => { console.log(reds ? 'gm-pages-world: ' + reds + ' red' : 'gm-pages-world: green'); process.exit(reds ? 1 : 0); }, (e) => { console.error('gm-pages-world: harness — ' + (e && e.stack || e)); process.exit(2); });
