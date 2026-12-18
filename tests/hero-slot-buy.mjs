#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hero-slot-buy.mjs — FOUR HERO SLOTS FROM THE START, NOTHING FOR SALE, GRADED AGAINST REAL POSTGRESQL.
//   (Tyler 2026-11-21, executive decision: "just allow all 4 characters from the start"; FB-5 lane/c-first-hour;
//   supabase/migrations/1036-four-starter-slots.sql. The file keeps its name: it is the slot guard the build plan names.)
//
//   node tests/hero-slot-buy.mjs             the guard
//   node tests/hero-slot-buy.mjs --mutate    every planted defect must turn its own arm red (a mutant replays up to FB-5's last file, 1039)
//
// The REAL chain into PGlite (tests/schema-replay.mjs), with a LIVE-SHAPED account planted before 1036 (it bought slot 1 under the
// old ladder for 300,000 gold and holds heroes in 0 and 1), then real players through the real RPCs.
//   HS-BIND  src/data/shops.js HERO_SLOTS ({ count, free }) is what the server holds: hr_hero_slots slots 1..count-1, every one a
//            starter at no cost, and count = the play-at-once cap; shops.js sells no character_slot row
//   HS-OWN   a NEW account owns every slot before its first hero; hr_account_view offers nothing, hero_slots_max = count
//   HS-MAKE  that account makes a hero in each slot through hr_create_hero; slot 4 and 5 are slot_not_owned, 6 bad_slot
//   HS-GONE  the purchase is gone: no hr_buy_hero_slot in the schema or on the client surface, no character_slot unlock row
//   HS-LIVE  the live-shaped account: its heroes byte for byte, its purse not refunded, all four slots owned
//   HS-LARGER an account holding MORE than the four (heroes in slots 0-4, as production has one: apply dry run 2026-12-04) applies
//            1036 untouched: all five heroes byte for byte, all five still there at the chain's end, slots 0-4 still owned
//
// mutant-anchors: supabase/migrations/1036-four-starter-slots.sql
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-11, step "Hero slots — mutation proof (four free slots, the purchase gone, a live account kept whole)"):
//  PROOF ARMS (2026-11-13, lane/a-audit-guards): money and credit, plain runs in run-smoke.mjs (plot-tier-price-replay: spawned plain by plot-tier-parity's REPLAY arm). Measured locally: 136 s.
// ════════════════════════════════════════════════════════════════════════
import { bootReplay, closeReplays, chainFiles } from './schema-replay.mjs';
import { isMain } from './_is-main.mjs';
import { HERO_SLOTS, SHOP_OFFERS } from '../src/data/shops.js';
import { pressMade } from './_slots.mjs';

const MIG = '1036-four-starter-slots.sql';
/* FB-5's last file: the live account's heroes are measured right after it, so a later lane's own change to player_state (1040-rested-bank-cut.sql
   drops columns) is never read as FB-5 moving a hero (run 44959863591's set, 2026-11-21) */
const FB5_LAST = '1039-account-coach.sql';
const OLD = '00000000-0000-4000-8000-0000000f5001';
const NEW = '00000000-0000-4000-8000-0000000f5002';
const BIG = '00000000-0000-4000-8000-0000000f5003';
const HEROES_OF = (uid) => `(select md5(string_agg(to_jsonb(ps)::text, '|' order by ps.slot)) from public.player_state ps where ps.user_id = '${uid}')`;
const AFTER_FB5 = `create temp table zz_hsb_after as select ${HEROES_OF(OLD)} as heroes, ${HEROES_OF(BIG)} as big;`;
/* Each mutant drops 1036's own §3 self-check, so it is this guard that must see the defect. */
const NO_SELF_CHECK = ['  -- (a) the catalogue: three starter rows at no cost; with slot 0 an account holds exactly as many heroes as may play at once.\n', '  return;\n'];

/* An account as production holds one: heroes in 0 and 1, slot 1 bought (the flag row), a purse. Planted before 1036 by its owner's
   own creation calls, so every row is what the chain makes. BIG is the other live shape: heroes in slots 0-4, slot 4 from the older
   catalogue that sold it (2026-09-08-hero-slot-buy.sql, slots 1-4), so the plant lists slot 4 for its creation call and takes it out
   again, and the hero there owns it by clause 1 (grandfather) as production's does. */
const PLANT = `
insert into auth.users (id) values ('${OLD}') on conflict do nothing;
insert into public.profiles (id) values ('${OLD}') on conflict do nothing;
insert into public.hr_access_allowlist (user_id, note) values ('${OLD}', 'hero-slot-buy live') on conflict do nothing;
select set_config('request.jwt.claim.sub', '${OLD}', false);
select public.hr_create_character(0);
insert into public.player_progress (user_id, slot, kind, key, value, period_key) values ('${OLD}', 0, 'flag', 'character_slot:1', 1, '');
select public.hr_create_character(1);
update public.account_wallet set gold = 12345 where user_id = '${OLD}';
select set_config('request.jwt.claim.sub', '', false);
insert into auth.users (id) values ('${BIG}') on conflict do nothing;
insert into public.profiles (id) values ('${BIG}') on conflict do nothing;
insert into public.hr_access_allowlist (user_id, note) values ('${BIG}', 'hero-slot-buy five') on conflict do nothing;
insert into public.hr_hero_slots (slot_id, name, cost_gold, starter) values (4, 'hero-slot-buy fifth', 0, true);
select set_config('request.jwt.claim.sub', '${BIG}', false);
select public.hr_create_character(0);
insert into public.player_progress (user_id, slot, kind, key, value, period_key)
  values ('${BIG}', 0, 'flag', 'character_slot:1', 1, ''), ('${BIG}', 0, 'flag', 'character_slot:2', 1, ''), ('${BIG}', 0, 'flag', 'character_slot:3', 1, '');
select public.hr_create_character(1);
select public.hr_create_character(2);
select public.hr_create_character(3);
select public.hr_create_character(4);
select set_config('request.jwt.claim.sub', '', false);
delete from public.hr_hero_slots where slot_id = 4;
create temp table zz_hsb_before as select ${HEROES_OF(OLD)} as heroes, ${HEROES_OF(BIG)} as big,
  (select jsonb_agg(ps.slot order by ps.slot) from public.player_state ps where ps.user_id = '${BIG}') as big_slots;
`;

const one = async (db, sql, params = []) => { const r = await db.query(sql, params); return r.rows[0] ? Object.values(r.rows[0])[0] : null; };
async function as(db, uid, sql, params = []) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]);
  try { return await one(db, sql, params); } finally { await db.query(`select set_config('request.jwt.claim.sub', '', false)`); }
}

export async function rules(db, before) {
  const fails = [];
  const arm = (id, cond, msg) => { if (!cond) fails.push(id + ' ' + msg); };
  /* HS-BIND */
  const rows = (await db.query('select slot_id, cost_gold, starter from public.hr_hero_slots order by slot_id')).rows;
  const want = Array.from({ length: HERO_SLOTS.count - 1 }, (_, i) => i + 1);
  arm('HS-BIND', HERO_SLOTS.free === true && JSON.stringify(rows.map((r) => r.slot_id)) === JSON.stringify(want)
    && rows.every((r) => r.starter === true && Number(r.cost_gold) === 0), 'the server holds ' + JSON.stringify(rows) + ' for ' + JSON.stringify(HERO_SLOTS));
  arm('HS-BIND', Number(await one(db, "select public.hr_hunt_limit('max_concurrent')")) === HERO_SLOTS.count, 'the play-at-once cap is not the slot count');
  arm('HS-BIND', !SHOP_OFFERS.some((o) => o && o.table === 'character_slot'), 'src/data/shops.js still sells a hero slot');
  /* HS-OWN, HS-MAKE */
  await db.query(`insert into auth.users (id) values ('${NEW}') on conflict do nothing`);
  await db.query(`insert into public.profiles (id) values ('${NEW}') on conflict do nothing`);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ('${NEW}', 'hero-slot-buy new') on conflict do nothing`);
  const all = JSON.stringify(Array.from({ length: HERO_SLOTS.count }, (_, i) => i));
  arm('HS-OWN', JSON.stringify(await one(db, 'select public.hr_hero_slots_of($1)', [NEW])) === all, 'a new account owns ' + JSON.stringify(await one(db, 'select public.hr_hero_slots_of($1)', [NEW])));
  const view = await one(db, 'select public.hr_account_view($1, 0)', [NEW]);
  arm('HS-OWN', view && view.hero_slot_offer === null && view.hero_slots_max === HERO_SLOTS.count, 'the account view reads ' + JSON.stringify(view));
  const sets = ['club', 'tank', 'healer', 'ranger'];
  await pressMade((sql) => db.query(sql), NEW);   // heroes past slot 0 need the recruit press (1345)
  for (let s = 0; s < HERO_SLOTS.count; s++) {
    const r = await as(db, NEW, "select public.hr_create_hero($1, $2, '{\"head\":0,\"body\":0,\"legs\":0,\"feet\":0}'::jsonb, gen_random_uuid(), $3)", [s, 'Slotprobe ' + 'abcd'[s], sets[s]]);
    arm('HS-MAKE', r && r.ok === true, 'a hero in slot ' + s + ' answered ' + JSON.stringify(r));
  }
  for (const [s, e] of [[4, 'slot_not_owned'], [5, 'slot_not_owned'], [6, 'bad_slot']]) {
    const r = await as(db, NEW, 'select public.hr_create_character($1)', [s]);
    arm('HS-MAKE', r && r.error === e, 'slot ' + s + ' answered ' + JSON.stringify(r) + ', want ' + e);
  }
  /* HS-GONE */
  arm('HS-GONE', !(await one(db, "select count(*)::int from pg_proc where proname in ('hr_buy_hero_slot', 'hr_buy_hero_slot__ungated')")), 'the purchase body is still in the schema');
  arm('HS-GONE', !(await one(db, "select count(*)::int from public.hr_client_rpc_baseline where proname = 'hr_buy_hero_slot'")), 'the purchase is still on the client surface');
  arm('HS-GONE', !(await one(db, "select count(*)::int from public.hr_unlocks where unlock_id like 'character_slot%'")), 'a character_slot unlock row is still derived');
  /* HS-LIVE: the heroes as FB-5's files left them (AFTER_FB5), the purse and the slots at the chain's end */
  arm('HS-LIVE', before.afterFb5 === before.heroes, 'the live account\'s heroes moved');
  arm('HS-LIVE', Number(await one(db, 'select gold from public.account_wallet where user_id = $1', [OLD])) === 12345, 'the live account\'s purse moved (no refund, no charge)');
  arm('HS-LIVE', JSON.stringify(await one(db, 'select public.hr_hero_slots_of($1)', [OLD])) === all, 'the live account does not own all four slots');
  /* HS-LARGER: the plant made five heroes, FB-5 moved none of them, and at the chain's end all five stand and own their slots */
  const five = JSON.stringify([0, 1, 2, 3, 4]);
  arm('HS-LARGER', JSON.stringify(before.bigSlots) === five && typeof before.big === 'string', 'the plant made heroes in ' + JSON.stringify(before.bigSlots) + ', not slots 0-4');
  arm('HS-LARGER', before.bigAfterFb5 === before.big, 'an account with five heroes had its heroes moved by FB-5');
  arm('HS-LARGER', JSON.stringify(await one(db, 'select jsonb_agg(slot order by slot) from public.player_state where user_id = $1', [BIG])) === five, 'an account with five heroes lost one');
  arm('HS-LARGER', JSON.stringify(await one(db, 'select public.hr_hero_slots_of($1)', [BIG])) === five, 'an account with five heroes owns ' + JSON.stringify(await one(db, 'select public.hr_hero_slots_of($1)', [BIG])));
  return fails;
}

/* A mutant replays up to FB-5's last file and stops (upTo, tests/schema-replay.mjs replayScopeError): 1037-1039 read hr_hero_slots and must
   still apply, and no newer file may judge first. Over the whole chain, 1183-play-cap-account.sql §6(e) refused the HS-GONE mutant's stale
   baseline row by its grant hygiene before HS-GONE could read it (nightly 48355164805, db-replay-11). The plain guard reads the chain end. */
async function boot(patches) {
  const order = (await chainFiles()).map(([n]) => n);
  if (order.indexOf(FB5_LAST) < 0) throw Object.assign(new Error('hero-slot-buy: ' + FB5_LAST + ' is not in the chain'), { harness: true });
  const next = patches ? undefined : order[order.indexOf(FB5_LAST) + 1];
  const seeds = new Map([[MIG, PLANT]]);
  if (next) seeds.set(next, AFTER_FB5);
  const r = await bootReplay(Object.assign({ seedBefore: seeds }, patches ? { patches: new Map([[MIG, patches]]), upTo: FB5_LAST } : {}));
  const db = r.db || r;
  if (!next) await db.exec(AFTER_FB5);   // the replay stopped at FB-5's last file (a mutant), or it is the chain's last
  const before = { heroes: await one(db, 'select heroes from zz_hsb_before'), afterFb5: await one(db, 'select heroes from zz_hsb_after'),
    big: await one(db, 'select big from zz_hsb_before'), bigSlots: await one(db, 'select big_slots from zz_hsb_before'),
    bigAfterFb5: await one(db, 'select big from zz_hsb_after') };
  return { db, before };
}

/** The plain guard for tests/run-smoke.mjs: its problems, [] when green. */
export async function heroSlotBuyGuard() {
  const { db, before } = await boot(null);
  try { return await rules(db, before); } finally { await closeReplays(); }
}

const MUTANTS = [
  /* a starter that keeps its price: every account still owns it (so no other file refuses), and only the binding sees the price */
  ['a free slot keeps its old price (HS-BIND)', [NO_SELF_CHECK, ['     set starter = true, cost_gold = 0', '     set starter = true']], 'HS-BIND'],
  ['the purchase stays on the client surface (HS-GONE)', [NO_SELF_CHECK, ["delete from public.hr_client_rpc_baseline where proname = 'hr_buy_hero_slot';\n", '']], 'HS-GONE'],
  /* the catch envelope-contract.mjs gave up when its two hr_account_view rename mutants retired (run 44959863591): no client reads the
     offer any more, and the server saying "nothing for sale" is this guard's subject, read strictly (=== null) */
  ['the account view renames its slot offer (HS-OWN)', [NO_SELF_CHECK, ['-- ── §2 THE PURCHASE LEAVES ─', "do $zz$ begin execute replace(replace(pg_get_functiondef('public.hr_account_view(uuid,integer)'::regprocedure), chr(13), ''), '''hero_slot_offer'', (', '''slot_offer'', ('); end $zz$;\n-- ── §2 THE PURCHASE LEAVES ─"]], 'HS-OWN'],
  ['the free slots refund the gold paid (HS-LIVE)', [NO_SELF_CHECK, ['-- ── §2 THE PURCHASE LEAVES ─', "update public.account_wallet set gold = gold + 300000 where user_id in (select user_id from public.player_progress where key like 'character_slot:%');\n-- ── §2 THE PURCHASE LEAVES ─"]], 'HS-LIVE'],
  /* the apply dry run's refusal (2026-12-04): §1 demanding EXACTLY four slots refuses the five-hero account, so the file cannot apply */
  ['§1 demands exactly the four slots (HS-LARGER)', [NO_SELF_CHECK, ["      or not (public.hr_hero_slots_of(b.key::uuid) @> '[0,1,2,3]'::jsonb);", "      or public.hr_hero_slots_of(b.key::uuid) is distinct from '[0,1,2,3]'::jsonb;"]], 'replay: ' + MIG + ': four-starter-slots §1'],
  /* a §1 that "makes room" by evicting the fifth hero instead of passing it untouched */
  ['§1 evicts a hero past the four (HS-LARGER)', [NO_SELF_CHECK, ['-- ── §2 THE PURCHASE LEAVES ─', "delete from public.player_state where slot > 3;\n-- ── §2 THE PURCHASE LEAVES ─"]], 'HS-LARGER'],
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let missed = 0;
    for (const [name, patch, expect] of MUTANTS) {
      let fails;
      try { const { db, before } = await boot(patch); fails = await rules(db, before); }
      catch (e) {
        if (e && e.harness) throw e;
        /* a file that refuses names itself and its refusal (e.failures), so a mutant a migration's own assertion refuses is caught by name */
        fails = e && Array.isArray(e.failures) && e.failures.length ? e.failures.map((f) => 'replay: ' + f.file + ': ' + f.error)
          : ['replay: ' + String(e && e.message).split('\n')[0]];
      }
      await closeReplays();
      const caught = fails.some((f) => f.startsWith(expect));
      console.log((caught ? '  ✓ ' : '  ✗ MISSED ') + name + (caught ? '' : ' (' + fails.join(' | ') + ')'));
      if (!caught) missed++;
    }
    console.log(missed ? 'hero-slot-buy --mutate: ' + missed + ' MISSED' : 'hero-slot-buy --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught, each by its own arm');
    process.exit(missed ? 1 : 0);
  }
  const { db, before } = await boot(null);
  const fails = await rules(db, before);
  await closeReplays();
  for (const f of fails) console.log('  ✗ ' + f);
  console.log(fails.length ? 'hero-slot-buy: RED, ' + fails.length + ' finding(s)' : 'hero-slot-buy: four hero slots from the start, nothing for sale, the live account untouched');
  process.exit(fails.length ? 1 : 0);
}
if (isMain(import.meta.url)) await main();
