#!/usr/bin/env node
// ci-step: in-page-80 | Signature upgrades, played
// ci-run: node tools/mutant-gate.mjs node tests/signature-upgrade-world.mjs
// tests/signature-upgrade-world.mjs — THE SIGNATURE UPGRADE, PLAYED ON SCREEN, MONEY AND WEAPON COUNTED (core/signature-upgrade.js, 2833-signature-upgrade.sql).
//
// One hero with Klappa's Klub, a Steel Warhammer in the bag and a Rune Warhammer in Storage opens the Klub in the Inventory, reads the before and after,
// picks a weapon, presses once (asked, nothing moved), presses again (paid once, that weapon gone, the other untouched), puts the Klub on and hunts with it.
// Then armor (3330-signature-armor-upgrade.sql): a Lamplighter's Robe takes a robe and never a platebody, a Bannerman's Pavise a shield and never a spellbook, each at its slot's price.
// `--lang pt-BR` or `pl-PL` plays only the armor part in that language, for the pictures, read by a person. A phone's own Inventory has no Upgrade page yet.
//   node tests/signature-upgrade-world.mjs [--shots DIR [--sharp]] [--lang pt-BR|pl-PL]     exit 0 green, 1 red, 2 harness. A manual guard, as tests/hearth-forge-world.mjs is.
import { mkdirSync } from 'node:fs';
import { join, resolve as resolvePath } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';
import { settleHero } from '../tools/qa/settled-hero.mjs';
import { upgradeFee } from '../src/core/signature-upgrade.js';
import { ITEMS } from '../src/data/items.js';
import { SIGNATURE_DROPS, SIGNATURES } from '../src/data/signatures.js';
import { pressBar } from './_bar.mjs';

const args = process.argv.slice(2), shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
const lang = args.includes('--lang') ? args[args.indexOf('--lang') + 1] : null;
let reds = 0, n = 0;
const step = (name, ok, detail) => { console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok ? '' : ' — ' + JSON.stringify(detail))); if (!ok) reds++; };
const shot = async (page, name) => { if (!shots) return; mkdirSync(shots, { recursive: true }); await page.waitForTimeout(400); await page.screenshot({ path: join(shots, String(++n).padStart(2, '0') + '-' + name + '.png') }); };
const words = (page, q) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => e.innerText).join(' | '), q);
const has = (page, q, re) => page.waitForFunction(([s, src]) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length && new RegExp(src).test(e.innerText)), [q, re.source], { timeout: 15000 }).then(() => true, () => false);
const INV = '[data-hs-win="inventory"]', RARES = INV + ' .iv-tabs > [data-cat="rares"]', ALL = '[data-hs-win="all-heroes"]', act = (w, a) => w + ' [data-hs-act="' + a + '"]';
const STEEL = 'steel_warhammer', RUNE = 'rune_warhammer', GOLD = 900000;
/* Upgrade stands under Rework in the item's presses (item-presses.js rarePresses) */
const toUpgrade = async (page) => { if (!await page.locator(act(INV, 'it-carry')).count()) await page.click(act(INV, 'it-rework')); await page.click(act(INV, 'it-carry')); };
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
    const p = await world.play({ account: 'marlow', viewport: { width: 1440, height: 900 }, locale: lang || 'en-US', ...(args.includes('--sharp') ? { scale: 2 } : {}) }), { page } = p;
    seen = page; page.setDefaultTimeout(8000);
    await page.addInitScript(() => localStorage.setItem('hr-ui-skin', localStorage.getItem('test-look') || 'iron'));
    const uid = await settleHero(p, sql);
    await sql('update public.account_wallet set gold = $2 where user_id = $1', [uid, GOLD]);
    await sql("update public.hr_flags set enabled = true where key in ('trait_pieces', 'signature_upgrade')");
    let kill = 0;
    const klub = async () => (await sql(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values ($1, 0, 'klappas_club', 'weapon', 5, 'signature', '[]', 'klappas_club', 'meadowbrook_thicket', 600, 1, gen_random_uuid(), $2, $3) returning id`, [uid, ++kill, Date.now()]))[0].id;
    /* armor and shields: the item in the bag that fits, and one of another kind that must not be offered */
    const armor = async () => {
      for (const [sig, good, other] of [['lamplighters_robe', 'warlock_body', 'mithril_platebody'], ['bannermans_pavise', 'mithril_faced_shield', 'maple_spellbook']]) {
        const slot = SIGNATURES[sig].slot, base = SIGNATURE_DROPS[sig].base, fee = upgradeFee(slot, ITEMS[good].iL);
        const piece = (await sql(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
          values ($1, 0, $2, $3, $4, 'signature', '[]', $5, 'meadowbrook_thicket', 600, 1, gen_random_uuid(), $6, $7) returning id`, [uid, base, slot, ITEMS[base].iL, sig, ++kill, Date.now()]))[0].id;
        for (const i of [good, other]) await sql('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 1)', [uid, i]);
        await sql('update public.account_wallet set gold = $2 where user_id = $1', [uid, GOLD]);
        await p.reload().catch(() => {});
        await open(page, 'inventory');
        await page.click(RARES);
        await page.click(INV + ' [data-piece="' + piece + '"]');
        await toUpgrade(page);
        const priced = await has(page, INV + ' .hw-co-foot', new RegExp(fee.toLocaleString(lang || 'en-US').replace(/[^0-9]/g, '.'))), said = await words(page, INV + ' .hw-co');
        const offered = await page.locator(INV + ' .hw-co-list [data-base="' + other + '"]').count();
        await shot(page, sig + '-page');
        await page.click(act(INV, 'carry-to')); await page.waitForTimeout(500); await shot(page, sig + '-ask');
        await page.click(act(INV, 'carry-to')); await page.waitForTimeout(2500); await shot(page, sig + '-done');
        const now = (await sql('select base, item_level as il, signature from public.trait_pieces where id = $1', [piece]))[0];
        const left = (await sql('select item_id from public.player_inventory where user_id = $1 and item_id = any($2) and qty > 0', [uid, [good, other]])).map((x) => x.item_id);
        const paid = GOLD - Number((await sql('select gold::bigint g from public.account_wallet where user_id = $1', [uid]))[0].g);
        step('UW-8 ' + sig + ' takes ' + good + ', never ' + other + ', at ' + fee + ' gp', priced && !offered && now.base === good && now.il === ITEMS[good].iL && now.signature === sig && paid === fee && left.length === 1 && left[0] === other,
          { priced, offered, now, left, paid, said });
      }
    };
    if (lang) { await armor(); step('UW-6 no page error', !p.errors.length, p.errors); return; }
    const id = await klub();
    await sql('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 1)', [uid, STEEL]);
    await sql('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 1)', [uid, RUNE]);
    const held = async () => { const q = async (t, i) => Number((await sql('select coalesce(sum(qty), 0)::int q from public.' + t + ' where user_id = $1 and item_id = $2', [uid, i]))[0].q);
      return { bag: await q('player_inventory', STEEL), bank: await q('account_bank', RUNE), gold: Number((await sql('select gold::bigint g from public.account_wallet where user_id = $1', [uid]))[0].g), piece: (await sql('select base, item_level as il, signature from public.trait_pieces where id = $1', [id]))[0] }; };

    /* a weapon the hero has locked stands in the list with its press off, and the other one is the pick */
    const lock = (item, on) => sql(on ? 'insert into public.player_item_rules (user_id, slot, item_id, locked) values ($1, 0, $2, true) on conflict (user_id, slot, item_id) do update set locked = true' : 'delete from public.player_item_rules where user_id = $1 and item_id = $2', [uid, item]);
    await lock(STEEL, true);
    await p.reload().catch(() => {});
    await open(page, 'inventory');
    await page.click(RARES);
    await page.click(INV + ' [data-piece="' + id + '"]');
    await toUpgrade(page);
    await has(page, INV + ' .hw-co', /Unchanged/);
    const pick1 = await words(page, INV + ' .hw-co-list [aria-checked="true"]');
    await page.click(INV + ' .hw-co-list [data-base="' + STEEL + '"]');
    const shut = await has(page, INV + ' .hw-co-foot', /Unlock it first/), off = await page.locator(act(INV, 'carry-to')).isDisabled();
    await shot(page, 'upgrade-locked');
    step('UW-7 a locked weapon says so and cannot go in', /Rune Warhammer/.test(pick1) && /Item Locked/i.test(await words(page, INV + ' .hw-co-list')) && shut && off, { pick1, shut, off });
    await lock(STEEL, false);

    await p.reload().catch(() => {});
    await open(page, 'inventory');
    await page.click(RARES); await page.click(INV + ' [data-piece="' + id + '"]');
    await has(page, INV, /Grand Slam|Signature Effect/); await shot(page, 'klub-details');
    await toUpgrade(page);
    const at = await has(page, INV + ' .hw-co', /Unchanged/), first = await words(page, INV + ' .hw-co');
    await shot(page, 'upgrade-page');
    step('UW-1 the page says what is used up, before and after, and the price', at && /Rune Warhammer/.test(first) && /Destroyed/.test(first) && first.includes(upgradeFee('weapon', ITEMS[RUNE].iL).toLocaleString('en-US')) && /Klappa/.test(first), first);
    await page.click(INV + ' .hw-co-list [data-base="' + STEEL + '"]');
    const picked = await has(page, act(INV, 'carry-to'), new RegExp(upgradeFee('weapon', ITEMS[STEEL].iL).toLocaleString('en-US')));
    const before = await held();
    await page.click(act(INV, 'carry-to'));
    const asked = await has(page, INV + ' .hw-co-foot', /Destroys Steel Warhammer/), same = JSON.stringify(await held()) === JSON.stringify(before);
    await shot(page, 'upgrade-ask');
    step('UW-2 the first press asks and moves nothing', picked && asked && same, { picked, asked, same });
    await page.click(act(INV, 'carry-to'));
    const done = await has(page, INV + ' .hw-co', /is now Item Level/), after = await held();
    await shot(page, 'upgrade-done');
    step('UW-3 the second pays once: that weapon gone, the other kept, the Klub still the Klub', done && after.bag === 0 && after.bank === 1 && after.gold === GOLD - upgradeFee('weapon', ITEMS[STEEL].iL) && after.piece.base === STEEL && after.piece.il === ITEMS[STEEL].iL && after.piece.signature === 'klappas_club',
      { after, said: await words(page, INV + ' .hw-co') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    /* Esc leads back to the Item Details the page was opened from, so nothing is clicked again (a second click on the item would close them) */
    const still = await words(page, INV + ' .iv-item, ' + INV + ' .iv');
    await shot(page, 'klub-upgraded');
    step('UW-4 its details keep the name and the effect', /Klappa/.test(still) && /third|3 or more|Sweeping Blow/i.test(still), still.slice(0, 600));

    /* the All Heroes screen, with what is left in Storage */
    await p.reload().catch(() => {});
    const id2 = await klub();
    await p.reload().catch(() => {});
    await open(page, 'inventory');
    await page.click(act(INV, 'all-heroes'));
    await page.waitForTimeout(800);
    const tile = page.locator(ALL + ' [data-key*="' + id2 + '"], ' + ALL + ' [data-piece="' + id2 + '"]').first();
    if (await tile.count()) {
      await tile.click();
      await page.click(act(ALL, 'ah-view') + '[data-view="carry"]');
      const aside = await has(page, ALL, /Item Consumed/);
      await shot(page, 'all-heroes');
      await page.click(act(ALL, 'ah-carry-go')); await has(page, ALL, /Destroys Rune Warhammer/); await page.click(act(ALL, 'ah-carry-go'));
      await page.waitForTimeout(2500);
      const row = (await sql('select base, item_level as il from public.trait_pieces where id = $1', [id2]))[0];
      await shot(page, 'all-heroes-done');
      step('UW-5 All Heroes upgrades the second with the one in Storage', aside && row.base === RUNE && (await held()).bank === 0, { aside, row, said: (await words(page, ALL)).slice(-500) });
    } else step('UW-5 All Heroes shows the Klub', false, (await words(page, ALL)).slice(0, 500));
    await armor();
    step('UW-6 no page error', !p.errors.length, p.errors);
  } catch (e) {
    if (seen) await shot(seen, 'stopped').catch(() => {});
    throw e;
  } finally { await world.close(); }
}
main().then(() => process.exit(reds ? 1 : 0), (e) => { console.error('HARNESS', e); process.exit(2); });
