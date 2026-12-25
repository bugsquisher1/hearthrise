#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/fastforward/ready.mjs — A LOCAL WORLD WITH A READY ACCOUNT, SO EVERY SCREEN OPENS WITHOUT LEVELING (2026-12-23, for the owner's play of ?ui=iron).
//
//   node tools/qa/fastforward/ready.mjs --port 8787        the game at http://127.0.0.1:8787/play.html?ui=iron, the door at http://127.0.0.1:8788
//   ... --level 40 --hours 10                              the heroes' Level, and the hours of their last hunt
//   ... --party scythe,javelin,grimoire,healer            the ways the four fight (the first leads); tank,healer,ranger,club when left out
//
// It is tools/qa/fastforward/serve.mjs beside this process, then one player at its real screens: signs up, makes the first hero, recruits the other three (one of
// each way), wears what the jump gave them, hunts and comes home. The jump, the gold and the Storage goods are FAKED (serve.mjs /boost and /sql); the Rares, the
// caches, the kills and the Hunt Report are the engine's own. Any other address and password makes a fresh account in the same world. Nothing leaves the machine
// and the world ends with this process (the seeding browser's profile stays in the temp folder). It prints READY with the sign-in, or NOT READY with the step
// that failed and exits 1.
// mutant-anchors: none — a manual QA tool, no guard
// ════════════════════════════════════════════════════════════════════════
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ITEMS } from '../../../src/data/items.js';

const opt = (n, d) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : d);
const port = Number(opt('--port', 8787)), level = Number(opt('--level', 40)), hours = Number(opt('--hours', 10));
const WAYS = opt('--party', 'tank,healer,ranger,club').split(',');
if (WAYS.length !== 4) { console.error('NOT READY: --party takes four ways, got ' + WAYS.length); process.exit(1); }
const ACCOUNT = 'ready', LEAD = 'Aldric', MATES = ['Maela', 'Corin', 'Brannoc'], GOLD = 3000000;
/* Storage: what the trades take and make, a few hundred of each (an id this build does not have is left out) */
const STORED = { oak_log: 600, willow_log: 400, maple_log: 300, iron_ore: 500, coal: 500, mithril_ore: 200, iron_bar: 200, steel_bar: 200, mithril_bar: 80,
  raw_trout: 300, raw_salmon: 200, cooked_trout: 200, cooked_salmon: 150, cooked_lobster: 150, bones: 400, wheat: 300, turnip: 200, carrot: 150 };
/* THE MARKET OPENS IN THIS WORLD ONLY (it is closed in the released settings), with one other seller so Browse has goods: [item, how many, gp each]. The seller is a
   real second account; its goods are faked into its Storage and listed by the server's own listing body, at its fee and its price limits */
const SELLER = { account: 'stall', hero: 'Wickham' };
const STALL = [['mithril_ore', 180, 44], ['mithril_bar', 40, 265], ['rune_ore', 90, 56], ['rune_bar', 12, 540], ['coal', 400, 11], ['maple_log', 250, 17], ['oak_log', 300, 9],
  ['cooked_lobster', 150, 12], ['cooked_shark', 80, 31], ['mithril_temper_salts', 10, 115], ['mithril_whetstone', 25, 14], ['mithril_sword', 1, 1650], ['mithril_sword_fine', 1, 2100],
  ['mithril_platebody', 1, 4700], ['mithril_platelegs', 1, 3400], ['mithril_hatchets_true', 1, 1900], ['rune_helm', 1, 5600], ['rune_gauntlets_fitted', 1, 3450], ['rune_platebody', 1, 14200]];
/* what stays in the bags between the two hunts: food, ammunition, runes, salts, stones, seeds, Caches and keys. The jump's gear and the first hunt's go, so the last
   hunt's loot leaves room (played on the owner's PC 2026-12-23: 81 to 97 of 100 kinds, and the next hunt opened on a full-bag warning) */
const stays = (id) => { const it = ITEMS[id] || {}; return it.slot === 'ammo' || !!it.heal || /^cooked_|^cache_|_key$|temper|whetstone|_seed$|_rune$/.test(id); };

/* its own process: the world refuses every fetch off its own port, and the door is one */
const world = spawn(process.execPath, [fileURLToPath(new URL('./serve.mjs', import.meta.url)), '--port', String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
process.on('exit', () => world.kill());
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(0));
await new Promise((up, down) => { world.stdout.on('data', (b) => { process.stdout.write(b); if (String(b).includes('fastforward: game')) up(); }); world.on('exit', (c) => { console.error('NOT READY: the world stopped (' + c + ')'); process.exitCode = 1; down(new Error('the world stopped')); }); });
const { session, PASSWORD } = await import('./player.mjs');
let at = 'open the page', s = null, failed = false;
try {
  s = await session({ port, account: ACCOUNT, profile: mkdtempSync(join(tmpdir(), 'hr-ready-')), viewport: { width: 1911, height: 936 } });
  const { page } = s, wait = (ms) => page.waitForTimeout(ms), act = (win, name) => `[data-hs-win="${win}"] [data-hs-act="${name}"]`;
  page.setDefaultTimeout(30000);
  await page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
  const back = async () => { await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.hs-launchers, [data-id-hero], [data-app="play"]'); await s.enter(); await wait(2500); };
  const boost = async (name, way, to) => { const r = await s.door('boost', { name, way, level: to, gold: GOLD, food: 400 }); if (!r.ok) throw new Error(r.error); return r; };

  at = 'sign up'; await s.ensureSignedIn();
  at = 'make the first hero'; await s.createHero(LEAD, WAYS[0]); await wait(2000);
  at = 'recruit the other three'; await boost(LEAD, WAYS[0], 5); await back();
  await page.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-hs-open', 'recruit'); document.querySelector('.hs-shell').append(b); b.click(); });
  await page.waitForSelector('[data-hs-win="recruit"] .rc-name input');
  const names = await page.$$('[data-hs-win="recruit"] .rc-name input');
  for (const [i, n] of names.entries()) await n.fill(MATES[i]);
  for (const [i] of names.entries()) await page.click(`[data-hs-act="recruit-way"][data-i="${i}"][data-set="${WAYS[i + 1]}"]`);
  await page.click(act('recruit', 'recruit-send'));
  for (let i = 0; (await s.sql('select 1 from public.character_names where name = any($1)', [MATES])).length < 3; i++) { if (i > 40) throw new Error('three recruits never came'); await wait(500); }
  at = 'jump them to Level ' + level;
  for (const [name, way] of [LEAD, ...MATES].map((n, i) => [n, WAYS[i]])) await boost(name, way, level);
  const uid = (await s.sql('select user_id from public.character_names where name = $1', [LEAD]))[0].user_id;
  for (const [id, n] of Object.entries(STORED)) if (ITEMS[id]) await s.sql('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3) on conflict do nothing', [uid, id, n]);
  /* the purse is faked, so its one offer (Extra Hunting Time, src/shell/time-offer-card.js) is answered Not Now here */
  await s.sql("insert into public.account_time_offers (user_id, kind, up_to, purse) values ($1, 'hunt', 0, $2) on conflict do nothing", [uid, GOLD * 100]);
  await back();

  /* each hero wears the better pieces, at the Inventory's own press */
  const see = async (slot) => { await page.click(`.char-tab[data-slot="${slot}"]`); await wait(1500); };
  const open = async (code, win) => { if (!(await page.$(`[data-hs-win="${win}"]`))) await page.keyboard.press(code); await page.waitForSelector(`[data-hs-win="${win}"]`); await wait(1000); };
  for (const slot of [0, 1, 2, 3]) {
    at = 'gear hero ' + (slot + 1); await see(slot); await open('KeyB', 'inventory');
    const up = await page.$(act('inventory', 'equip-upgrades') + ':not([disabled])');
    if (up) { await up.click(); await wait(2500); }
  }
  await page.keyboard.press('Escape'); await see(0);

  /* two hunts with the browser away, a day in town after each: their finds, their reports, full Stamina. The recommended ground comes last: Hunts opens on a
     harder ground this hero came home from, so the other way round Start Hunt meant The Icehouse */
  for (const [ground, h] of [[level < 55 ? 'the_icehouse' : 'muster_barrows', Math.ceil(hours / 3)], [null, hours]]) {
    at = 'hunt ' + (ground || 'the recommended ground') + ' for ' + h + ' h'; console.log('fastforward: ' + at);
    await open('KeyH', 'hunts');
    await page.locator(ground ? `[data-hs-win="hunts"] [data-hunt="${ground}"]` : '[data-hs-win="hunts"] .hw-hunt.is-rec').first().click(); await wait(800);   // the list is in Level order, the recommended ground marked in its place
    await page.click('[data-hs-win="hunts"] button:has-text("Start Hunt")'); await wait(1500);
    const anyway = await page.$('[data-hs-win="hunts"] button:has-text("Enter Anyway")'); if (anyway) await anyway.click();   // a ground above their Level, a full bag: it asks once
    await page.waitForSelector('[data-hs-widget="hunt-topbar"]'); await wait(3000);
    await page.goto('about:blank');
    await s.door('wait', { minutes: h * 60, away: 1 });
    await page.goto(s.base + '/play.html'); await page.waitForSelector('.hs-launchers, [data-id-hero], [data-app="play"]'); await s.enter(); await wait(3000);
    at = 'leave the hunt'; const leave = page.locator('[data-hs-act="leave"]:has-text("Leave Hunt")').first();
    await leave.click(); await wait(400); await leave.click(); await wait(6000);
    await page.goto('about:blank'); await s.door('wait', { minutes: 24 * 60 });
    if (ground) {
      const held = (await s.sql('select distinct item_id from public.player_inventory where user_id = $1', [uid])).map((r) => r.item_id).filter((id) => !stays(id));
      await s.sql('delete from public.player_inventory where user_id = $1 and item_id = any($2)', [uid, held]);
    }
    await page.goto(s.base + '/play.html'); await page.waitForSelector('.hs-launchers, [data-id-hero], [data-app="play"]'); await s.enter(); await wait(2500);
  }
  at = 'open the Market';
  await s.sql('update public.hr_market_config set enabled = true where only_row and not enabled');
  const other = await session({ port, account: SELLER.account, profile: mkdtempSync(join(tmpdir(), 'hr-stall-')) });
  await other.ensureSignedIn(); await other.createHero(SELLER.hero, 'club'); await other.close();
  await boost(SELLER.hero, 'club', level);
  const seller = (await s.sql('select user_id from public.character_names where name = $1', [SELLER.hero]))[0].user_id;
  for (const [id, n, each] of STALL) {
    await s.sql('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3) on conflict do nothing', [seller, id, n]);
    const r = (await s.sql("select public.hr_market_place($1, 0, null, gen_random_uuid(), 'storage', $2, $3, $4, null) as r", [seller, id, n, each]))[0].r;
    if (!r.ok) throw new Error(id + ' was not listed: ' + r.error);
  }
} catch (e) {
  failed = true; console.error('NOT READY at "' + at + '": ' + String((e && e.message) || e).slice(0, 400));
  if (s) await s.page.screenshot({ path: join(tmpdir(), 'hr-not-ready.png') }).catch(() => {});
}
if (s) await s.close().catch(() => {});
if (failed) process.exit(1);
console.log(`READY  http://127.0.0.1:${port}/play.html?ui=iron   ${ACCOUNT}@local-world.test   ${PASSWORD}`);
