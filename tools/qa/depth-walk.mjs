#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/depth-walk.mjs — A FOUR HUNTS EVERY DEPTH OF A GROUND, VIEWED AND WITH THE BROWSER CLOSED (QA, 2026-12-17; the v0.3.15 play gate).
//
//   node tools/qa/depth-walk.mjs [ground ...] [--depths 1,10,20] [--minutes 6] [--modes viewed,closed] [--soak 9] [--sell] [--shots DIR]
//        default: every open ground, depths 1 to 20, both modes
//
// tools/qa/local-world.mjs behind it: the replayed chain, the real hr-accrue, the real play.html. One account, its four own heroes (tank, bow,
// mage, healer: src/data/danger.js DEPTH_FOUR) at the ground's top Level in the best plain kit. Levels, gear, purse and the step each hero
// last held are LOCAL fixtures, written to this process's in-memory database; the hunt, its climb, its falls and its pay are the engine's.
//   PARITY  every step of every ground: the server's depth (hr_piece_depths) and each depth's top Trait rank against the engine's
//   cell    the hunt opens at the wanted depth, plays --minutes, and: no refusal, no forfeit; the top bar's "Depth N of 20" is the server's
//           step (viewed); the step never passes the ground's top; the end stamps it and the summary says it; gold and items moved exactly
//           as player_ledger says (party-soak.mjs's books)
//   --soak  H hours on each ground from its top, browser closed, entered again on any end: the same checks, and every Rare found holds the depth of
//           the step it was found at and no rank its depth shuts
//   --sell  a Rare the walk found goes to a second account through both browsers: listed from the bag, bought from Browse's Rares, the purses,
//           the owner, both Histories and a reload read against the tables
// Exit 0 green, 1 red, 2 harness. A manual tool, not a CI guard. mutant-anchors: none
// ════════════════════════════════════════════════════════════════════════
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openWorld, LOCAL_PASSWORD } from './local-world.mjs';
import { loadGear } from '../balance-sim/gear.mjs';
import { HUNT_INDEX } from '../../src/data/hunts.js';
import { DANGER, DANGER_GROUNDS, DEPTH_FOUR, DEPTHS } from '../../src/data/danger.js';
import { depthAt } from '../../src/core/bands.js';
import { rankRoll } from '../../src/core/trait-roll.js';
import { topRankOf } from '../../src/core/piece-value.js';
import { ITEMS } from '../../src/data/items.js';
import { decodeStored } from '../../src/core/hunt/world-state.js';
import { charXpForLevel, skillXpForLevel } from '../../src/core/xp.js';
import { pressMade } from '../../tests/_slots.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : process.argv[i + 1]; };
const minutes = Number(arg('--minutes', 6)), modes = arg('--modes', 'viewed,closed').split(','), shots = arg('--shots', null);
const depths = arg('--depths', Array.from({ length: DEPTHS }, (_, i) => i + 1).join(',')).split(',').map(Number);
const asked = process.argv.slice(2).filter((a) => Object.prototype.hasOwnProperty.call(DANGER_GROUNDS, a));
const open = Object.keys(DANGER_GROUNDS).filter((g) => HUNT_INDEX[g] && HUNT_INDEX[g].staged !== true);
const grounds = asked.length ? asked : open;
const idem = () => randomUUID();
const t0 = Date.now();
const fails = [];
const say = (s) => console.log('[' + String(Math.round((Date.now() - t0) / 1000)).padStart(4) + ' s] ' + s);
const red = (s) => { fails.push(s); say('RED ' + s); };

const world = await openWorld({ tickMs: false });
const q = async (sql, p) => (await world.db.query(sql, p)).rows;
const gear = await loadGear(ROOT);
/** world.skip, read: a settle the engine threw in, or a hunt left behind, is a red (the tick answers 200 for both). */
async function skip(minutes, tag) {
  const r = await world.skip(minutes);
  for (const x of r.reasons) for (const k of Object.keys(x)) if (/^error/.test(k)) red(`${tag}: the settle threw: ${k} x${x[k]}`);
  if (r.lagMs >= 100000) red(`${tag}: a hunt stands ${Math.round(r.lagMs / 1000)} s behind after the skip`);
}

async function parity() {
  const cols = (await q(`select column_name c from information_schema.columns where table_schema = 'public' and table_name = 'hr_piece_depths'`)).map((r) => r.c);
  const rows = await q('select * from public.hr_piece_depths');
  say('hr_piece_depths: ' + cols.join(', ') + ', ' + rows.length + ' rows');
  for (const g of open) {
    const mine = rows.filter((r) => r.hunt_id === g).sort((a, b) => a.depth - b.depth);
    if (!mine.length) { say('parity ' + g + ': no row on the server'); continue; }
    let off = 0;
    for (let s = 0; s <= DANGER_GROUNDS[g].topStep; s++) {
      const at = mine.filter((r) => Number(r.step_from) <= s).pop();
      const sql = at ? Number(at.depth) : 1, js = depthAt(g, s);
      if (sql !== js && !off++) red(`parity ${g} step ${s}: the server reads Depth ${sql}, the engine ${js}`);
    }
    if (off) red(`parity ${g}: ${off} steps differ`);
    /* each depth's top Trait rank: the engine's roll with a die that always lands the top, on the ground's own rank */
    const maxRank = Number((await q('select max_rank from public.hr_piece_grounds where hunt_id = $1', [g]))[0].max_rank);
    for (let d = 1; d <= DEPTHS; d++) {
      const sql = Number((await q('select public.hr_piece_top_rank($1, $2) t', [g, d]))[0].t), js = rankRoll(d, maxRank, 0, { next: () => 0 });
      if (sql !== js) red(`parity ${g} Depth ${d}: the server's top rank ${sql}, the engine's ${js}`);
    }
  }
  say('parity done');
}

const post = async (path, body, token) => {
  for (let n = 0; ; n++) {
    try {
      const res = await fetch(world.origin + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });
      return { status: res.status, body: await res.json().catch(() => null) };
    } catch (e) { if (n) throw e; }
  }
};
const EMAIL = 'depths@local-world.test';
let token = null, uid = null;
const rpc = async (fn, args) => {
  if (!token) { const b = (await post('/auth/v1/token?grant_type=password', { email: EMAIL, password: LOCAL_PASSWORD })).body; token = b.access_token; uid = b.user.id; }
  return (await post('/rest/v1/rpc/' + fn, args, token)).body;
};
const fresh = () => q('delete from public.hr_rate_counters where user_id = $1', [uid]);
const purse = (n) => q('insert into public.account_wallet (user_id, gold) values ($1, $2) on conflict (user_id) do update set gold = $2', [uid, n]);

async function outfit(g, L) {
  for (let s = 0; s < 4; s++) {
    await q('update public.player_state set level_xp = $3, hp = 1000000, stamina_ms = 36000000, stamina_at = now() where user_id = $1 and slot = $2', [uid, s, charXpForLevel(L)]);
    for (const k of ['melee', 'ranged', 'magic', 'defense']) {
      await q('insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, $2, $3, $4) on conflict (user_id, slot, skill_id) do update set xp = excluded.xp', [uid, s, k, skillXpForLevel(k, L)]);
    }
    await q('delete from public.player_equipment where user_id = $1 and slot = $2', [uid, s]);
    for (const [eq, id] of Object.entries(gear.kitOf(DEPTH_FOUR[s], L, { uniques: true, accessories: true, ground: g }))) {
      await q('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, $2, $3, $4)', [uid, s, eq, id]);
    }
  }
}

async function books() {
  const items = await q(`select item_id, sum(n)::bigint as n from (
      select item_id, qty as n from public.player_inventory where user_id = $1
      union all select item_id, 1 from public.player_equipment where user_id = $1
      union all select item_id, qty from public.account_bank where user_id = $1
      union all select b.item_id, b.qty_left from public.hunt_bag b join public.hunt_sessions s on s.id = b.session_id where s.user_id = $1 and s.ended_at is null
    ) x group by 1`, [uid]);
  return { gold: Number((await q('select gold from public.account_wallet where user_id = $1', [uid]))[0].gold),
    items: Object.fromEntries(items.map((r) => [r.item_id, Number(r.n)])),
    last: (await q('select coalesce(max(id), 0)::bigint as i from public.player_ledger where user_id = $1', [uid]))[0].i };
}
async function drift(before) {
  const now = await books();
  const led = {};
  let gold = 0;
  for (const r of await q(`select intent, item_id, qty, gold, meta->'delta'->'i' as loot, meta->'items' as used from public.player_ledger where user_id = $1 and id > $2`, [uid, before.last])) {
    gold += Number(r.gold || 0);
    if (r.item_id && r.intent !== 'supply_buy') led[r.item_id] = (led[r.item_id] || 0) + Number(r.qty || 0);
    for (const [id, n] of Object.entries(r.loot || {})) led[id] = (led[id] || 0) + Number(n);
    if (r.intent === 'supply_own') for (const [id, n] of Object.entries(r.used || {})) led[id] = (led[id] || 0) - Number(n);
  }
  const out = now.gold - before.gold === gold ? [] : [`gold moved ${now.gold - before.gold}, the ledger says ${gold}`];
  for (const id of new Set([...Object.keys(before.items), ...Object.keys(now.items), ...Object.keys(led)])) {
    const moved = (now.items[id] || 0) - (before.items[id] || 0);
    if (moved !== (led[id] || 0)) out.push(`${id} moved ${moved}, the ledger says ${led[id] || 0}`);
  }
  return { out, gold };
}

const openRow = async () => (await q(`select s.id, s.slot, s.hunt_id, i.id as iid, i.refusals, i.danger, i.risk, i.world::text as world from public.hunt_sessions s join public.hunt_instances i on i.id = s.instance_id
    where s.user_id = $1 and s.ended_at is null order by s.slot`, [uid]));
const stepOf = (r) => { const w = r && r.world ? decodeStored(JSON.parse(r.world)) : null; return w && Number.isInteger(w.danger) ? w.danger : r ? r.danger : null; };
/** The first step of a depth on a ground, and the one in its middle. */
function stepsOf(g, d) {
  const all = [];
  for (let s = 0; s <= DANGER_GROUNDS[g].topStep; s++) if (depthAt(g, s) === d) all.push(s);
  return { mid: all[Math.floor(all.length / 2)], n: all.length };
}

const W = '[data-hs-win="market"] ';
async function sellOne(p) {
  const inWin = (pg, re, ms = 60000) => pg.waitForFunction(([w, r]) => new RegExp(r).test(document.querySelector(w)?.innerText || ''), [W.trim(), re.source], { timeout: ms }).then(() => true, () => false);
  const txt = (pg) => pg.evaluate((w) => document.querySelector(w)?.innerText || '', W.trim());
  const gold = async (u) => Number((await q('select gold from public.account_wallet where user_id = $1', [u]))[0].gold);
  const tabTo = (pg, id) => pg.click(W + '.hw-tab[data-tab="' + id + '"]');
  const on = (await q('select enabled from public.hr_market_config'))[0].enabled;
  say('sell: the Market is ' + (on ? 'on' : 'off') + ' as the chain leaves it');
  if (!on) await q('update public.hr_market_config set enabled = true where only_row');
  const [piece, second] = await q("select * from public.trait_pieces where user_id = $1 and worn_slot is null and escrow is null order by (rarity = 'rare') desc, at_ms limit 2", [uid]);
  if (!piece) { red('sell: the walk found no free Rare to sell'); return; }
  token = null;
  await p.page.goto(world.url, { waitUntil: 'load' });
  await p.page.waitForSelector('.char-row, .hs-launchers');
  if (!(await p.page.$('.hs-launchers'))) { await p.page.click('[data-app="play"]'); await p.page.waitForSelector('.hs-launchers'); }
  const buyer = await world.play({ account: 'buyer', viewport: { width: 1440, height: 900 }, shots: shots && join(shots, 'buyer') });
  await buyer.createHero('Tessaly');
  const bid = (await q('select id from auth.users where email = $1', [buyer.email]))[0].id;
  await q('update public.player_state set level_xp = $2 where user_id = $1', [bid, charXpForLevel(40)]);
  await q('insert into public.account_wallet (user_id, gold) values ($1, 5000000) on conflict (user_id) do update set gold = 5000000', [bid]);
  await buyer.reload();

  await p.page.click('.hs-launchers > .hs-launch[data-hs-open="inventory"]');
  const row = '[data-hs-act="piece-open"][data-piece="' + piece.id + '"]';
  if (!(await p.page.waitForSelector(row, { timeout: 20000 }).then(() => true, () => false))) { red('sell: the bag does not show the Rare'); await p.shot('bag'); return; }
  await p.page.click(row);
  await p.page.click('[data-hs-act="market-piece"][data-piece="' + piece.id + '"]');
  await p.page.waitForSelector('#hw-mk-pask');
  const shopSays = Number((await p.page.evaluate(() => document.querySelector('.hw-mk-pcols [data-f="shop"]')?.textContent || '')).replace(/\D/g, ''));
  const floor = Number((await q('select public.hr_piece_store_bid($1, $2, $3) f', [piece.rarity, ITEMS[piece.base].iL || 0, topRankOf(piece.traits)]))[0].f);
  if (!(floor > 0) || shopSays !== floor) red(`sell: the sheet says the shop pays ${shopSays}, the server ${floor}`);
  const bidShown = await p.page.evaluate(() => document.querySelector('.hw-mk-pfoot')?.innerText || '');
  say('sell: the sheet for ' + piece.rarity + ' ' + piece.base + ' Depth ' + piece.depth + ', store bid ' + floor + ': ' + bidShown.replace(/\s+/g, ' ').slice(0, 200));
  const env = Number((await p.page.evaluate((w) => /([\d,]+)/.exec(document.querySelector(w + '[data-chip="match"]')?.textContent || '')?.[1] || '0', W)).replace(/,/g, ''));
  const ask = Math.max(env, floor, 1000) + 7;
  const s0 = await gold(uid), b0 = await gold(bid), fee = Math.max(1, Math.ceil(ask / 100)), cut = Math.ceil(ask * 4 / 100);
  await p.page.fill('#hw-mk-pask', String(ask));
  await p.page.waitForFunction(() => { const b = document.querySelector('[data-hs-act="mp-list"]'); return b && !b.disabled; });
  await p.shot('rare-sheet');
  await p.page.click('[data-hs-act="mp-list"]');
  await p.page.waitForFunction((id) => !document.querySelector('.hw-mk-plist [data-piece="' + id + '"]'), piece.id, { timeout: 60000 }).catch(() => {});
  const l = (await q('select * from public.market_piece_listings where piece_id = $1', [piece.id]))[0];
  if (!l || Number(l.ask) !== ask) { red('sell: no listing at ' + ask + ': ' + JSON.stringify(l) + ' ' + (await txt(p.page)).slice(-300)); return; }
  if (s0 - await gold(uid) !== fee) red(`sell: the fee moved ${s0 - await gold(uid)}, want ${fee}`);
  const held = (await q('select escrow from public.trait_pieces where id = $1', [piece.id]))[0];
  if (held.escrow !== 'market') red('sell: the listed piece is not held: ' + JSON.stringify(held));

  await buyer.page.click('.hs-launchers [data-hs-group="town"]');
  await buyer.page.click('.hs-launch-menu [data-hs-open="market"]');
  await buyer.page.click(W + '.hw-mk-browse .hw-cat[data-cat="pieces"]');
  if (!(await inWin(buyer.page, new RegExp(ask.toLocaleString('en-US') + ' gold')))) { red('sell: the buyer does not see the Rare: ' + (await txt(buyer.page)).slice(0, 300)); return; }
  const line = await buyer.page.evaluate(() => document.querySelector('.hw-mk-rlist li')?.innerText || '');
  if (!new RegExp('depth ' + piece.depth + '\\b', 'i').test(line)) red('sell: the row does not say depth ' + piece.depth + ': ' + line);
  if (/Walk_/.test(await txt(buyer.page))) red('sell: the buyer reads the seller\'s hero');
  await buyer.shot('rare-browse');
  await buyer.page.click('.hw-mk-rlist [data-hs-act="mr-buy"]');
  await buyer.page.waitForTimeout(600);
  if (await gold(bid) !== b0) red('sell: the first press bought');
  await buyer.page.click('.hw-mk-rlist [data-hs-act="mr-buy"]');
  await buyer.page.waitForFunction(() => !document.querySelector('.hw-mk-rlist [data-hs-act="mr-buy"]'), null, { timeout: 60000 }).catch(() => {});
  const now = (await q('select user_id, escrow, worn_slot from public.trait_pieces where id = $1', [piece.id]))[0];
  if (now.user_id !== bid || now.escrow !== null) red('sell: the piece is not the buyer\'s, free: ' + JSON.stringify(now));
  if (b0 - await gold(bid) !== ask) red(`sell: the buyer paid ${b0 - await gold(bid)}, want ${ask}`);
  if (await gold(uid) !== s0 - fee + ask - cut) red(`sell: the seller holds ${await gold(uid)}, want ${s0 - fee + ask - cut}`);
  if ((await q('select count(*)::int n from public.market_piece_sales'))[0].n !== 1) red('sell: not one sale');
  await tabTo(buyer.page, 'history');
  if (!(await inWin(buyer.page, /Bought .* for [\d,]+ gold/))) red('sell: the buyer\'s History: ' + (await txt(buyer.page)).slice(0, 300));
  await buyer.reload();
  await buyer.page.click('.hs-launchers > .hs-launch[data-hs-open="inventory"]');
  if (!(await buyer.page.waitForSelector(row, { timeout: 20000 }).then(() => true, () => false))) red('sell: after a reload the buyer\'s bag does not show the Rare');
  await buyer.shot('rare-in-bag');
  await p.reload();
  const told = await p.page.waitForFunction(() => /Weighhouse sold/.test(document.body.innerText), null, { timeout: 30000 }).then(() => true, () => false);
  if (!told) red('sell: the seller hears nothing on return');
  await p.shot('seller-return');
  await p.page.click('.hs-launchers [data-hs-group="town"]');
  await p.page.click('.hs-launch-menu [data-hs-open="market"]');
  await tabTo(p.page, 'history');
  if (!(await inWin(p.page, /Sold .* for [\d,]+ gold\. Received: [\d,]+ gold/))) red('sell: the seller\'s History: ' + (await txt(p.page)).slice(0, 300));

  /* a second Rare: listed, then canceled, back free with the fee kept */
  if (second) {
    const g0 = await gold(uid);
    await tabTo(p.page, 'sell');
    await p.page.click(W + '[data-hs-act="ms-from"][data-from="pieces"]');
    await p.page.click('.hw-mk-plist [data-piece="' + second.id + '"]');
    const chip = Number((await p.page.evaluate((w) => /([\d,]+)/.exec(document.querySelector(w + '[data-chip="match"]')?.textContent || '')?.[1] || '0', W)).replace(/,/g, ''));
    const a2 = Math.max(chip, 1000);
    await p.page.fill('#hw-mk-pask', String(a2));
    await p.page.waitForFunction(() => { const b = document.querySelector('[data-hs-act="mp-list"]'); return b && !b.disabled; });
    await p.page.click('[data-hs-act="mp-list"]');
    await p.page.waitForFunction((id) => !document.querySelector('.hw-mk-plist [data-piece="' + id + '"]'), second.id, { timeout: 60000 }).catch(() => {});
    await tabTo(p.page, 'mine');
    await p.page.click(W + '.hw-mk-mine [data-hs-act="mk-cancel"]');
    if (!(await inWin(p.page, /Canceled, .*back to Rares/))) red('sell: Cancel does not say the piece is back: ' + (await txt(p.page)).slice(0, 300));
    const f2 = Math.max(1, Math.ceil(a2 / 100)), back = (await q('select user_id, escrow from public.trait_pieces where id = $1', [second.id]))[0];
    if (back.user_id !== uid || back.escrow !== null) red('sell: the canceled piece is not free: ' + JSON.stringify(back));
    if (g0 - await gold(uid) !== f2) red(`sell: list and cancel moved ${g0 - await gold(uid)}, want the fee ${f2}`);
    say('sell: a second Rare listed at ' + a2 + ' and canceled, fee ' + f2);
  } else say('sell: only one Rare was found, so no cancel was played here');
  const noisy = buyer.errors.filter((e) => !/ERR_FAILED|ERR_ABORTED|Failed to load resource|net::/.test(e));
  if (noisy.length) red('sell: the buyer\'s console: ' + noisy.slice(0, 3).join(' | '));
  say(`sell: ${piece.rarity} ${piece.base} for ${ask}, fee ${fee}, cut ${cut}, piece to the buyer`);
}

async function main() {
  await parity();
  const p = await world.play({ account: 'depths', viewport: { width: 1440, height: 900 }, shots });
  await p.createHero('Walk_A');
  await rpc('hr_load', { p_slot: 0 });
  await purse(100000000);
  await pressMade((sql) => q(sql), uid);   // the recruit press counts as made (hr_create_hero, 1345)
  for (let s = 1; s < 4; s++) {
    const hero = () => rpc('hr_create_hero', { p_slot: s, p_name: 'Walk_' + 'ABCD'[s], p_colors: { head: 0, body: 0, legs: 0, feet: 0 }, p_idem: idem() });
    let r = await hero();
    if (!r || r.ok !== true) { await rpc('hr_buy_hero_slot', { p_slot_id: s, p_slot: 0, p_idem: idem() }); r = await hero(); }
    if (!r || r.ok !== true) throw new Error('hero ' + s + ': ' + JSON.stringify(r).slice(0, 300));
    await fresh();
  }
  await outfit('millrace_sewer', 15);
  for (const s of [1, 2, 3]) {
    const r = await rpc('hr_hunt_party_invite_own', { p_slot: 0, p_other_slot: s, p_idem: idem() });
    if (!r || r.ok !== true) throw new Error('party: ' + JSON.stringify(r).slice(0, 300));
    await fresh();
  }
  const barDepth = () => p.page.evaluate(() => { const m = /Depth (\d+) of (\d+)/.exec(document.querySelector('[data-hud="hunt-topbar"], .ht, .hs-topbar')?.innerText || document.body.innerText); return m ? Number(m[1]) : null; });
  const leaveAll = async () => { for (const o of await openRow()) { await fresh(); await rpc('hr_hunt_leave', { p_slot: o.slot, p_idem: idem() }); } await world.skip(1); };

  for (const g of grounds) {
    const L = HUNT_INDEX[g].band[1], G = DANGER_GROUNDS[g];
    for (const d of depths) {
      const at = stepsOf(g, d);
      if (at.mid === undefined) { red(`${g}: no step reads Depth ${d}`); continue; }
      for (const mode of modes) {
        const tag = `${g} L${L} Depth ${d} ${mode}`;
        token = null;
        await rpc('hr_load', { p_slot: 0 });
        await outfit(g, g === 'mill_cellar' ? 4 : L);
        await purse(100000000);
        await fresh();
        for (let s = 0; s < 4; s++) await q(`insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, $2, $3, 0, $4)
          on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held`, [uid, s, g, at.mid + DANGER.startMargin]);
        const rej0 = new Map((await q('select slot, code, n from public.hr_rejections where user_id = $1', [uid])).map((r) => [r.slot + ':' + r.code, Number(r.n)]));
        const before = await books();
        const since = (await q('select now() as t'))[0].t;
        try {
          if (mode === 'viewed') {
            if (p.page.url() === 'about:blank') { await p.page.goto(world.url, { waitUntil: 'load' }); } else await p.page.reload({ waitUntil: 'load' });
            await p.page.waitForSelector('.char-row, .hs-launchers');
            if (!(await p.page.$('.hs-launchers'))) { await p.page.click('[data-app="play"]'); await p.page.waitForSelector('.hs-launchers'); }
            await p.enterHunt(g);
          } else {
            if (p.page.url() !== 'about:blank') await p.page.goto('about:blank');
            const r = await rpc('hr_hunt_party_start', { p_slot: 0, p_hunt: g, p_idem: idem() });
            if (!r || r.ok !== true) { red(tag + ': start refused ' + JSON.stringify(r).slice(0, 300)); continue; }
          }
        } catch (e) { red(tag + ': could not start: ' + String(e.message).split('\n')[0]); if (shots) await p.shot('stuck-' + g + '-' + d); await leaveAll(); continue; }
        const o0 = await openRow();
        const start = o0[0] && o0[0].danger;
        if (o0.length !== 4) red(`${tag}: ${o0.length} of 4 heroes hunt`);
        if (start !== at.mid) red(`${tag}: opened at step ${start}, want ${at.mid}`);
        const seen = [];
        for (let m = 0; m < minutes; m += 2) { await skip(2, tag); const r = (await openRow())[0]; if (r) seen.push(stepOf(r)); }
        const over = seen.filter((s) => s > G.topStep);
        if (over.length) red(`${tag}: stood at step ${Math.max(...over)}, past the top ${G.topStep}`);
        let barNote = '';
        if (mode === 'viewed' && (await openRow()).length) {
          let bar = null, srv = null, ok = false;
          for (let i = 0; i < 40 && !ok; i++) { srv = depthAt(g, stepOf((await openRow())[0])); bar = await barDepth(); ok = bar === srv; if (!ok) await p.page.waitForTimeout(1000); }
          barNote = ` bar ${bar}/${srv}`;
          if (!ok) { red(`${tag}: the bar says Depth ${bar}, the server ${srv}`); if (shots) await p.shot('bar-' + g + '-' + d); }
          if (shots && [1, 10, 20].includes(d)) await p.shot(g + '-' + d);
        }
        for (const r of await openRow()) if (Number(r.refusals)) { red(`${tag}: ${r.refusals} refused windows on hero ${r.slot}`); break; }
        /* the leave: viewed by the button, closed by each hero's verb */
        if (mode === 'viewed' && await p.page.$('[data-hs-act="leave"]:not([hidden])')) {
          for (let ask = 0; ask < 2; ask++) await p.page.click('[data-hs-act="leave"]').catch(() => {});
          const sum = await p.page.waitForFunction(() => document.querySelector('.hsum-card')?.innerText || '', null, { timeout: 60000 }).then((h) => h.jsonValue(), () => '');
          const end = (await q('select danger_end from public.hunt_sessions where user_id = $1 and slot = 0 order by entered_at desc limit 1', [uid]))[0];
          const m = /Depth (\d+) of 20/.exec(sum);
          if (end && end.danger_end !== null && m && Number(m[1]) !== depthAt(g, end.danger_end)) red(`${tag}: the summary says Depth ${m[1]}, the server ended at ${depthAt(g, end.danger_end)} (step ${end.danger_end})`);
          if (!m) barNote += ' (no depth on the summary)';
        }
        await leaveAll();
        const ends = await q(`select slot, end_reason, forfeit, danger_end from public.hunt_sessions where user_id = $1 and ended_at is not null and hunt_id = $2 order by ended_at desc, slot limit 4`, [uid, g]);
        for (const e of ends) if (e.forfeit) red(`${tag}: hero ${e.slot} forfeited (${e.end_reason})`);
        for (const r of await q('select slot, code, n, intent, last_detail from public.hr_rejections where user_id = $1', [uid])) {
          if (Number(r.n) > (rej0.get(r.slot + ':' + r.code) || 0)) red(`${tag}: refused ${r.code} x${Number(r.n) - (rej0.get(r.slot + ':' + r.code) || 0)} hero ${r.slot} (${r.intent}) ${JSON.stringify(r.last_detail).slice(0, 200)}`);
        }
        const dr = await drift(before);
        if (dr.out.length) red(`${tag}: books ${dr.out.slice(0, 5).join('; ')}`);
        const kills = Number((await q(`select coalesce(sum((meta->>'kills')::numeric), 0) k from public.player_ledger where user_id = $1 and id > $2 and slot = 0 and jsonb_typeof(meta->'kills') = 'number'`, [uid, before.last]))[0].k);
        say(`${tag}: steps ${start}>${seen.join('>')} of ${G.topStep}, kills ${kills}, gold ${dr.gold}, ends ${[...new Set(ends.map((e) => e.end_reason))].join('/')}${barNote}`);
      }
    }
  }
  const soak = Number(arg('--soak', 0));
  if (soak) for (const g of grounds) {
    if (p.page.url() !== 'about:blank') await p.page.goto('about:blank');
    const G = DANGER_GROUNDS[g], L = g === 'mill_cellar' ? 4 : HUNT_INDEX[g].band[1];
    token = null;
    await rpc('hr_load', { p_slot: 0 });
    await outfit(g, L);
    await purse(100000000);
    for (let s = 0; s < 4; s++) await q(`insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, $2, $3, 0, $4)
      on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held`, [uid, s, g, G.topStep]);
    const before = await books(), had = new Set((await q('select id from public.trait_pieces where user_id = $1', [uid])).map((r) => r.id));
    const ends = {}, steps = [];
    for (let m = 0; m < soak * 60; m += 10) {
      await fresh();
      if (!(await openRow()).length) {
        const r = await rpc('hr_hunt_party_start', { p_slot: 0, p_hunt: g, p_idem: idem() });
        if (!r || r.ok !== true) { red(`soak ${g}: start refused ${JSON.stringify(r).slice(0, 300)}`); break; }
      }
      await skip(10, `soak ${g} +${m + 10} min`);
      const o = (await openRow())[0];
      if (o) { steps.push(stepOf(o)); if (Number(o.refusals)) red(`soak ${g} +${m + 10} min: ${o.refusals} refused windows ${JSON.stringify(await q('select code, n, last_detail from public.hr_rejections where user_id = $1 order by last_at desc limit 1', [uid])).slice(0, 300)}`); }
    }
    await leaveAll();
    for (const e of await q('select end_reason, forfeit from public.hunt_sessions where user_id = $1 and hunt_id = $2 and slot = 0 order by ended_at desc limit 30', [uid, g])) {
      ends[e.end_reason] = (ends[e.end_reason] || 0) + 1;
      if (e.forfeit) red(`soak ${g}: a hunt forfeited (${e.end_reason})`);
    }
    const rows = (await q('select id, rarity, depth, step, traits, hunt_id from public.trait_pieces where user_id = $1', [uid])).filter((r) => !had.has(r.id));
    for (const r of rows) {
      if (depthAt(g, r.step) !== r.depth) red(`soak ${g}: a piece found at step ${r.step} holds Depth ${r.depth}, the engine reads ${depthAt(g, r.step)}`);
      const top = Number((await q('select public.hr_piece_top_rank($1, $2) t', [g, r.depth]))[0].t);
      if ((r.traits || []).some((t) => t.rank > top)) red(`soak ${g}: a rank over ${top} at Depth ${r.depth}: ${JSON.stringify(r.traits)}`);
    }
    const dr = await drift(before);
    if (dr.out.length) red(`soak ${g}: books ${dr.out.slice(0, 5).join('; ')}`);
    say(`soak ${g} L${L} ${soak} h: depths ${[...new Set(steps.map((s) => depthAt(g, s)))].sort((a, b) => a - b).join(',')}, deepest step ${Math.max(...steps)} of ${G.topStep}, pieces ${rows.map((r) => r.rarity + '@' + r.depth).join(' ') || 'none'}, ends ${JSON.stringify(ends)}, gold ${dr.gold}`);
  }
  if (process.argv.includes('--sell')) await sellOne(p);
  const noisy = p.errors.filter((e) => !/ERR_FAILED|ERR_ABORTED|Failed to load resource|net::/.test(e));
  if (noisy.length) red('console: ' + noisy.slice(0, 5).join(' | '));
}

try { if (shots) mkdirSync(shots, { recursive: true }); await main(); } catch (e) { console.error('depth-walk: harness: ' + (e && e.stack || e)); await world.close().catch(() => {}); process.exit(2); }
await world.close();
console.log(fails.length ? `depth-walk: ${fails.length} RED` : 'depth-walk: green');
process.exit(fails.length ? 1 : 0);
