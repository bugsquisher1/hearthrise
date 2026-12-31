#!/usr/bin/env node
// ci-step: in-page-79 | Hearth Molds, played - opened, filled, emptied, an item forged
// ci-run: node tools/mutant-gate.mjs node tests/hearth-forge-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/hearth-forge-world.mjs — HEARTH MOLDS, PLAYED: a mold opened, filled and emptied in the Inventory, an item forged at the Great Hearth, in both
// looks (tools/qa/local-world.mjs, Node 23.6+). The server's rules are tests/hearth-molds-db.mjs's.
//
//   node tests/hearth-forge-world.mjs [--shots DIR [--sharp]]     exit 0 green, 1 red, 2 harness. A manual guard, as tests/gm-scrolls-world.mjs is.
//
//   FW-1  with the switch off the Inventory has no mold and the Great Hearth no Forge tab
//   FW-2  a sealed mold is a square of its own; opened it shows its recipe; Add Parts moves the counts to the server's, leaves the parts imbuements use, and
//         those go in only on a second press; Take Parts Back returns every one
//   FW-3  the Great Hearth's Forge: a full mold and an item, what it makes and costs, a first press that spends nothing, then two Traits
//   FW-4  the two Traits still wait after a reload; the one chosen is on the item, Hearthforged, with its maker's name, and it stays after a reload
//         a part says its type in Item Details and is found by it
//   FW-5  the other look on a phone: the mold's panel and a Rare forged into a Very Rare, nothing wider than its window
//   FW-6  no console error, nothing left the machine
// ════════════════════════════════════════════════════════════════════════
import { join, resolve as resolvePath } from 'node:path';
import { mkdirSync } from 'node:fs';
import { openWorld } from '../tools/qa/local-world.mjs';
import { settleHero } from '../tools/qa/settled-hero.mjs';
import { moldParts } from '../src/core/hearth-mold.js';
import { imbuePartUses } from '../src/data/imbue-rules.js';
import { pressBar } from './_bar.mjs';

const args = process.argv.slice(2), shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
let reds = 0, n = 0;
const step = (name, ok, detail) => { console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok ? '' : ' — ' + JSON.stringify(detail))); if (!ok) reds++; };
const shot = async (page, name) => { if (!shots) return; mkdirSync(shots, { recursive: true }); await page.waitForTimeout(400); await page.screenshot({ path: join(shots, String(++n).padStart(2, '0') + '-' + name + '.png') }); };
const has = (page, q, re) => page.waitForFunction(([s, src]) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length && new RegExp(src).test(e.textContent)), [q, re.source], { timeout: 20000 }).then(() => true, () => false);
const words = (page, q) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => e.innerText).join(' | '), q);
const INV = '[data-hs-win="inventory"]', RARES = INV + ' .iv-tabs > [data-cat="rares"]', HEARTH = '[data-hs-win="hearth"]', SQUARE = INV + ' .hm-square', act = (w, a) => w + ' [data-hs-act="' + a + '"]';
const wide = (page, w) => page.evaluate((q) => { const b = document.querySelector(q + ' .hs-win-body') || document.querySelector(q); return b.scrollWidth - b.clientWidth; }, w);
async function open(page, id) {
  for (let i = 0; i < 20; i++) {
    if (await page.$('[data-hs-win="' + id + '"]:visible')) return;
    const icon = page.locator('[data-hs-open="' + id + '"]:visible').first();
    if (await icon.count()) await icon.click().catch(() => {}); else await pressBar(page, id, { timeout: 2500 }).catch(() => {});
    await page.waitForTimeout(500);
  }
}

async function main() {
  let seen = null;
  const world = await openWorld({ tickMs: false }), { db } = world, sql = async (q, p) => (await db.query(q, p)).rows;
  try {
    const p = await world.play({ account: 'marlow', viewport: { width: 1440, height: 900 }, ...(args.includes('--sharp') ? { scale: 2 } : {}) }), { page } = p;
    const lost = []; page.on('response', (r) => { if (r.status() === 404) lost.push(r.url()); });
    seen = page; page.setDefaultTimeout(8000);
    await page.addInitScript(() => localStorage.setItem('hr-ui-skin', localStorage.getItem('test-look') || 'iron'));
    const uid = await settleHero(p, sql);
    await sql('update public.account_wallet set gold = 900000 where user_id = $1', [uid]);
    const PARTS = moldParts(), spares = imbuePartUses(), of = (type, spare) => PARTS.find((x) => x.type === type && x.band === 0 && !x.named && spares.has(x.item) === spare);
    const main_ = ['raider', 'beast', 'vermin', 'undead'].find((ty) => of(ty, true) && of(ty, false)), second = ['raider', 'beast', 'vermin', 'undead'].find((ty) => ty !== main_ && of(ty, false));
    const named = PARTS.find((x) => x.named && x.band === 0 && x.type !== main_ && x.type !== second && !spares.has(x.item)) || PARTS.find((x) => x.named && x.band === 0);
    let kill = 1;
    const piece = async (base, slot, il, rarity, traits, unopened = false) => (await sql(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms, unopened)
      values ($1, 0, $2, $3, $4, $5, $6::jsonb, 'mill_cellar', 600, 3, gen_random_uuid(), $7, $8, $9) returning id`, [uid, base, slot, il, rarity, JSON.stringify(traits), ++kill, Date.now(), unopened]))[0].id;
    const mold = async (unopened) => { const id = await piece('hearth_mold', 'mold', 20, 'mold', [], unopened); await sql('insert into public.hearth_molds (piece_id, band, main, second, named, parts) values ($1, 0, $2, $3, $4, $5::jsonb)', [id, main_, second, named.item, '{}']); return id; };
    const sealed = await mold(true), sword = await piece('steel_sword', 'weapon', 20, 'very_rare', [{ id: 'file_breaker', rank: 1 }, { id: 'worrier', rank: 1 }]), helm = await piece('iron_helm', 'helmet', 10, 'rare', [{ id: 'first_rank', rank: 1 }]);
    const PLAIN = of(main_, false).item, SPARE = of(main_, true).item, SECOND = of(second, false).item, bank = (id, q) => sql('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3) on conflict (user_id, item_id) do update set qty = excluded.qty', [uid, id, q]);
    await bank(PLAIN, 500); await bank(SPARE, 900); await bank(SECOND, 300); await bank(named.item, 100);
    const stock = async () => Object.fromEntries((await sql('select item_id, sum(qty)::int as q from (select item_id, qty from public.account_bank where user_id = $1 union all select item_id, qty from public.player_inventory where user_id = $1) x where item_id = any($2) group by 1 order by 1', [uid, [PLAIN, SPARE, SECOND, named.item]])).map((r) => [r.item_id, r.q]));

    await p.reload().catch(() => {});
    await open(page, 'hearth');
    const dark = [await has(page, HEARTH, /Luck/), await page.locator(act(HEARTH, 'forge-tab')).count()];
    await page.keyboard.press('Escape');
    await sql("update public.hr_flags set enabled = true where key in ('hearth_molds', 'trait_pieces')");
    step('FW-1 switched off, the Great Hearth has no Forge tab', dark[0] && dark[1] === 0, dark);

    await p.reload().catch(() => {});
    await open(page, 'inventory');
    await page.waitForSelector(SQUARE); await shot(page, 'bag');
    await page.click(SQUARE);
    await page.click(act(INV, 'mold-unseal'));
    const opened = await has(page, INV + ' .hm', /0 \/ /);
    await shot(page, 'mold-open');
    const finds = async (q, some = true) => {   // the count once the list has answered the search, on a slow machine too
      await page.fill(INV + ' .hw-q', q);
      const n = () => page.locator(INV + ' .hw-pocket:visible').count();
      await page.waitForTimeout(300);
      for (let i = 0; i < 40 && (await n() > 0) !== some; i++) await page.waitForTimeout(200);
      return n();
    };
    await sql('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 5) on conflict (user_id, slot, item_id) do update set qty = 5', [uid, SPARE]);
    const before = await stock();
    await page.click(act(INV, 'mold-add'));
    const added = await has(page, INV + ' .hm', /Parts Added/), after = await stock();
    await shot(page, 'mold-part');
    await page.click(act(INV, 'mold-spare'));
    const asked = await has(page, act(INV, 'mold-spare'), /./), same = JSON.stringify(await stock()) === JSON.stringify(after);
    await page.click(act(INV, 'mold-spare'));
    await page.waitForTimeout(2500);
    const spent = await stock();
    await shot(page, 'mold-spare');
    await page.click(act(INV, 'mold-take'));
    const back = await has(page, INV + ' .hm', /Parts Returned/), returned = await stock();
    step('FW-2 a mold opened, filled and emptied by the server\'s counts', opened && added && after[SPARE] === before[SPARE] && (after[PLAIN] || 0) < before[PLAIN] && asked && same && (spent[SPARE] || 0) < before[SPARE] && back && JSON.stringify(returned) === JSON.stringify(before),
      { opened, added, before, after, spent, returned, asked, same, panel: await words(page, INV + ' .hm') });

    /* the rest of the parts, filled by hand here: two hours of hunting */
    await sql("update public.hearth_molds set parts = $2::jsonb where piece_id = $1", [sealed, JSON.stringify({ [PLAIN]: 550, [SECOND]: 350, [named.item]: 100 })]);
    const fullMold = (await sql("select public.hr_state_of($1::uuid, 0)->'pieces' as p", [uid]))[0].p.pieces.find((x) => x.id === sealed);
    if (fullMold.mold.piles.some((x) => x.have < x.need)) await sql('update public.hearth_molds set parts = $2::jsonb where piece_id = $1', [sealed, JSON.stringify({ [PLAIN]: fullMold.mold.piles[0].need, [SECOND]: fullMold.mold.piles[1].need, [named.item]: 100 })]);
    await p.reload().catch(() => {});
    await open(page, 'hearth');
    await page.click(act(HEARTH, 'forge-tab') + '[data-tab="forge"]');
    await shot(page, 'forge-choose');
    await page.click(act(HEARTH, 'forge-item') + '[data-id="' + sword + '"]');
    const facts = await words(page, HEARTH + ' .ti-pan'), press = await words(page, act(HEARTH, 'forge-pay')), gold0 = (await sql('select gold::bigint g from public.account_wallet where user_id = $1', [uid]))[0].g;
    await shot(page, 'forge-ready');
    await page.click(act(HEARTH, 'forge-pay'));
    const sure = await has(page, act(HEARTH, 'forge-pay'), /Confirm/), gold1 = (await sql('select gold::bigint g from public.account_wallet where user_id = $1', [uid]))[0].g;
    await shot(page, 'forge-ask');
    await page.click(act(HEARTH, 'forge-pay'));
    const two = await page.waitForFunction((q) => document.querySelectorAll(q).length === 2, act(HEARTH, 'forge-pick')).then(() => true, () => false);
    await page.waitForTimeout(700); await shot(page, 'forge-first'); await page.waitForTimeout(1500); await shot(page, 'forge-both');
    const gold2 = (await sql('select gold::bigint g from public.account_wallet where user_id = $1', [uid]))[0].g;
    step('FW-3 a mold and an item: the fee asked for once, paid once, then two Traits', /Hearthforged/.test(facts) && /80,000/.test(facts) && /80,000/.test(press) && sure && Number(gold1) === Number(gold0) && Number(gold2) === Number(gold0) - 80000 && two,
      { facts, press, sure, two, gold0, gold1, gold2, said: await words(page, HEARTH + ' .ti-foot') });

    await p.reload().catch(() => {});
    await open(page, 'hearth');
    await page.click(act(HEARTH, 'forge-tab') + '[data-tab="forge"]');
    await page.click(HEARTH + ' .hg-offer > h4');
    const kept = await page.locator(act(HEARTH, 'forge-pick')).count(), chosen = await page.locator(act(HEARTH, 'forge-pick')).first().getAttribute('data-trait');
    await page.locator(act(HEARTH, 'forge-pick')).first().click();
    const made = await has(page, HEARTH + ' .hg-done', /Hearthforged[\s\S]*Marlow/), row = (await sql('select rarity, traits, escrow from public.trait_pieces where id = $1', [sword]))[0];
    await shot(page, 'forged');
    await p.reload().catch(() => {});
    await open(page, 'inventory');
    await page.waitForTimeout(1200);
    await shot(page, 'bag-forged');
    const typed = await finds('beast'), none = await finds('zzz', false); await finds('');
    await page.click(INV + ' .hw-pocket[data-item="' + SPARE + '"]');
    const type = await has(page, INV + ' .iv-item', /Part Type/);
    await page.keyboard.press('Escape');
    await page.click(RARES); await page.click(INV + ' [data-piece="' + sword + '"]');
    const signed = await has(page, INV + ' .iv-item', /Forged By\s*Marlow/);
    await shot(page, 'details-forged');
    const worn = await page.locator(INV + ' .is-hearthforged, ' + INV + ' .r-legendary').count();
    step('FW-4 the Traits wait through a reload; the one chosen is on the item, Hearthforged and signed', kept === 2 && made && row.rarity === 'hearthforged' && row.traits.length === 3 && row.traits[2].id === chosen && !row.escrow && worn > 0 && typed > 0 && none === 0 && type && signed, { typed, none, type, signed, panel: await words(page, INV + ' .iv-item'), kept, made, row, chosen, worn });

    /* the other look, on a phone */
    const again = await mold(false);
    await sql('update public.hearth_molds set parts = $2::jsonb where piece_id = $1', [again, JSON.stringify({ [PLAIN]: fullMold.mold.piles[0].need, [SECOND]: fullMold.mold.piles[1].need, [named.item]: 100 })]);
    await page.evaluate(() => localStorage.setItem('test-look', 'today'));
    await page.setViewportSize({ width: 922, height: 423 });
    await p.reload().catch(() => {});
    await open(page, 'inventory');
    await page.click(SQUARE);
    const ready = await has(page, INV + ' .hm', /Ready to Forge/), over = [await wide(page, INV)];
    await shot(page, 'phone-mold');
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    await open(page, 'hearth');
    await page.locator(act(HEARTH, 'forge-item') + '[data-id="' + helm + '"]').click();
    await page.locator(act(HEARTH, 'forge-pay')).click(); await page.locator(act(HEARTH, 'forge-pay')).click();
    const offer = await page.waitForFunction((q) => document.querySelectorAll(q).length === 2, act(HEARTH, 'forge-pick')).then(() => true, () => false);
    await page.waitForTimeout(2200);
    await page.locator(act(HEARTH, 'forge-pick')).first().scrollIntoViewIfNeeded(); await shot(page, 'phone-forge'); over.push(await wide(page, HEARTH));
    await page.locator(act(HEARTH, 'forge-pick')).last().click();
    const up = await has(page, HEARTH + ' .hg-done', /Very Rare/), helmRow = (await sql('select rarity, traits from public.trait_pieces where id = $1', [helm]))[0];
    await shot(page, 'phone-forged');
    step('FW-5 the other look on a phone: a Rare becomes a Very Rare', ready && offer && up && helmRow.rarity === 'very_rare' && helmRow.traits.length === 2 && over.every((x) => x <= 1), { ready, offer, up, helmRow, over });
    step('FW-6 no console error, nothing left the machine', !(p.errors || []).length && !(p.offsite || []).length, { errors: (p.errors || []).slice(0, 5), offsite: (p.offsite || []).slice(0, 5), lost });
  } catch (e) {
    if (seen) { console.log('  at the stop: ' + (await words(seen, '.hs-win').catch(() => '')).replace(/\s+/g, ' ').slice(0, 900)); await shot(seen, 'stopped').catch(() => {}); }
    throw e;
  } finally { await world.close(); }
}
main().then(() => { console.log(reds ? 'hearth-forge-world: ' + reds + ' red' : 'hearth-forge-world: green'); process.exit(reds ? 1 : 0); }, (e) => { console.error('hearth-forge-world: harness — ' + (e && e.stack || e)); process.exit(2); });
