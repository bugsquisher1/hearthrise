#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// ci-step: in-page-63 | The Store, played - the game asked for at sign-in, bought with pretend money, worn, upgraded, refunded; off, it is nowhere
// ci-run: node tests/store-world.mjs
// tests/store-world.mjs — THE PAID SHOP, PLAYED: the real page, the shipped Edge functions and the replayed chain, with a payment company made up on this
//                         machine (tools/qa/pretend-shop.mjs). What the server owes each side of a purchase is tests/paid-shop.mjs.
//
//   node tests/store-world.mjs [--shots DIR]     exit 0 green, 1 red
//
//   SW-1  the game asks to be bought: a new account sees Buy Hearthrise and its prices, and cannot pay before the terms are accepted
//   SW-2  the page alone grants nothing: with the payment page open and unpaid the account is still outside; paid, it is let in and makes a hero
//   SW-3  the Store opens from the Menu; the owned pack says Owned; its title is worn, its look equipped, its name stands on the Founders' Stone
//   SW-4  Premium starts on a press, not before
//   SW-5  the next pack costs the difference, and the purchase log holds both
//   SW-6  the upgrade refunded: the pack below is owned again
//   SW-7  the switch off: no Store in the Menu
//   SW-8  no console errors but the refusal of SW-1; nothing left the machine
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';
import { shopTier, tierLooks, usd } from '../src/data/paid-shop.js';

const args = process.argv.slice(2), shots = args.includes('--shots') ? resolve(args[args.indexOf('--shots') + 1]) : null;
let reds = 0, n = 0;
const step = (name, ok, detail) => { console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok || !detail ? '' : ': ' + detail)); if (!ok) reds++; };
const TORCH = shopTier(3), HEARTH = shopTier(4);

const world = await openWorld({ tickMs: false, shop: 'door' });
try {
  const p = await world.play({ account: 'wren', viewport: { width: 1440, height: 900 } }), { page } = p;
  const shot = async (name) => { if (shots) { mkdirSync(shots, { recursive: true }); await page.screenshot({ path: join(shots, String(++n).padStart(2, '0') + '-' + name + '.png') }); } };
  const words = (sel) => page.locator(sel).innerText().then((s) => s.replace(/\s+/g, ' '));
  const pay = async (link) => {
    const [tab] = await Promise.all([page.context().waitForEvent('page'), page.click(link)]);
    await tab.click('#pay');
    const said = await tab.locator('#done').innerText();
    await tab.close();
    return said;
  };

  /* SW-1, SW-2 */
  await page.waitForSelector('[data-unpaid-notice] .buy-pick');
  const list = await words('.buy-list');
  await page.locator('.buy-pick', { has: page.locator('[value="3"]') }).click();
  const shut = await page.locator('[data-buy="go"]').isDisabled();
  await shot('buy-hearthrise');
  step('SW-1 the prices, and no payment before the terms', list.includes('$14.99') && list.includes(usd(TORCH.cents)) && shut, list);
  await page.click('[data-buy="agree"]');
  await page.click('[data-buy="go"]');
  await page.waitForSelector('.buy-go');
  await world.db.query('select 1');
  const outside = (await world.db.query("select count(*)::int as n from public.account_shop where tier > 0")).rows[0].n === 0 && await page.locator('[data-unpaid-notice]').isVisible();
  const said = await pay('.buy-go');
  await page.waitForSelector('.char-row', { timeout: 30000 });
  step('SW-2 paid, it is let in, and not before', outside && /^Paid/.test(said), said);
  await p.createHero('Wren');
  await page.goto(world.url + '?ui=iron', { waitUntil: 'load' });
  await page.waitForSelector('.hs-launchers, .id-enter, [data-app="play"]');
  if (!(await page.$('.hs-launchers'))) { await page.click('.id-enter, [data-app="play"]'); await page.waitForSelector('.hs-launchers', { timeout: 40000 }); }

  /* SW-3 */
  const openStore = async () => { await page.click('[data-hs-group="menu"]'); await page.click('[data-hs-open="store"]'); await page.waitForSelector('.st-rung'); };
  const tab = (k) => page.click('.st .ik-tab[data-tab="' + k + '"]');
  const rung = (t) => page.locator('.st-rung[data-tier="' + t + '"]');
  await openStore();
  await rung(3).click();
  const owned = await rung(3).innerText();
  await page.click('[data-what="title"][data-on="1"]');
  await page.waitForSelector('[data-what="title"][data-on="0"]');
  await page.click('[data-what="stone"][data-on="1"]');
  await page.waitForSelector('[data-what="stone"][data-on="0"]');
  await shot('torch-owned');
  await tab('stone');
  await page.waitForSelector('.st-slab [data-founder="3"]');
  const stone = await words('.st-slab');
  const held = (await world.db.query('select looks, tier from public.account_shop')).rows[0];
  step('SW-3 owned, its title worn, its name on the stone', /Owned/.test(owned) && stone.includes('Wren') && held.tier === 3 && tierLooks(3).length > 0, owned + ' | ' + stone);

  /* SW-4 */
  await tab('premium');
  const before = await words('.st-page-two');
  await page.click('[data-hs-act="st-start"]');
  await page.waitForFunction(() => /Active until/.test(document.querySelector('.st-page-two').textContent));
  const after = await words('.st-page-two');
  await shot('premium');
  step('SW-4 Premium starts on the press', /Not Active/.test(before) && before.includes('60 days') && after.includes('30 days'), before + ' | ' + after);

  /* SW-5 */
  await tab('packs');
  await rung(4).click();
  await page.click('[data-hs-act="st-buy"]');
  const ask = await words('.st-ask');
  await page.click('.st-mark');
  await page.click('[data-hs-act="st-pay"]:not([disabled])');
  await page.waitForSelector('.st-go');
  await pay('.st-go');
  await page.waitForFunction(() => /Owned/.test(document.querySelector('.st-rung[data-tier="4"]').textContent), null, { timeout: 20000 });
  await tab('log');
  const log = await words('.st-log');
  await shot('purchases');
  const diff = usd(HEARTH.cents - TORCH.cents);
  step('SW-5 the upgrade costs the difference, stated with tax and refund, and is logged', ask.includes(diff) && ask.includes('14 days') && ask.includes('Added at checkout') && log.includes(diff) && log.includes(usd(TORCH.cents)), ask + ' | ' + log);

  /* SW-6 */
  const back = await world.shop.refund();
  await page.click('.hs-win[data-hs-win="store"] [data-hs-close], .hs-win[data-hs-win="store"] .hs-win-x').catch(() => {});
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.hs-launchers, .id-enter, [data-app="play"]');
  if (!(await page.$('.hs-launchers'))) { await page.click('.id-enter, [data-app="play"]'); await page.waitForSelector('.hs-launchers', { timeout: 40000 }); }
  await openStore();
  await page.waitForFunction(() => /Owned/.test(document.querySelector('.st-rung[data-tier="3"]').textContent), null, { timeout: 20000 }).catch(() => {});
  const down = await words('.st-ladder');
  await tab('log');
  step('SW-6 refunded, the pack below is owned again', back === 200 && /Torch Pack Owned/i.test(down) && /Refunded/.test(await words('.st-log')), back + ' | ' + down);

  /* SW-7 */
  await world.db.query("update public.hr_feature_switches set scope = 'off' where switch_id = 'paid_shop'");
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.hs-launchers, .id-enter, [data-app="play"]');
  if (!(await page.$('.hs-launchers'))) { await page.click('.id-enter, [data-app="play"]'); await page.waitForSelector('.hs-launchers', { timeout: 40000 }); }
  await page.click('[data-hs-group="menu"]');
  await page.waitForTimeout(500);
  step('SW-7 switched off, the Menu holds no Store', (await page.locator('[data-hs-open="store"]').count()) === 0 && (await page.locator('[data-hs-open]').count()) > 3);

  /* SW-8 */
  const errors = p.errors.filter((e) => !/status of 403/.test(e));
  step('SW-8 no console errors, nothing left the machine', !errors.length && !p.offsite.length && !world.offsite.length, JSON.stringify([errors.slice(0, 5), p.offsite.slice(0, 3)]));
} catch (e) { console.error(e); reds++; } finally { await world.close(); }
console.log(reds ? 'store-world: RED (' + reds + ')' : 'store-world: green');
process.exit(reds ? 1 : 0);
