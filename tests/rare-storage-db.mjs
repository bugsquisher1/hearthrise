#!/usr/bin/env node
// tests/rare-storage-db.mjs — A RARE GOES INTO STORAGE AND COMES OUT THE SAME PIECE, ONCE (1512-rare-storage.sql; owner, 2026-12-22: "yes to
// the rares going into storage").
//
//   node tests/rare-storage-db.mjs            the guard
//   node tests/rare-storage-db.mjs --mutate   the proof: each planted SQL defect turns its case red
//
// THE MEASURE: the replayed chain (PGlite), every press as the client role (the Market's as the engine role, as the edge sends it).
//   RT-1 IN AND OUT: a Rare, a Very Rare and a Signature go in with one press on a full bag, and come out the rows they were (item, Traits,
//        Level, finder, history); no bag line, Storage line, gold or journal row moves; the answer is the envelope and says `stored`; the
//        same press again changes nothing. A list with one piece that may not go moves none.
//   RT-2 KEPT: from Storage the store sale, Break Down, a gift, Carry Over and a reroll each refuse piece_stored and leave it as it was.
//   RT-3 EQUIP FROM STORAGE: another hero of the account puts it on in town, and by a saved setup; it is worn once, out of Storage, no
//        copy of its base reaches a bag, and taken off it is in the Inventory.
//   RT-4 DURING A HUNT (1627-rare-storage-town.sql): the hunting hero may neither deposit nor withdraw (hunt_open) and nothing moves; a hero
//        in town may. It puts one on straight from Storage: on its way it is held and out of Storage, and the same settle that lands any
//        piece lands it, once, with its Traits.
//   RT-5 THE MARKET: listed straight from Storage it is held by the listing alone; cancelled it is back, free, the same row.
//
// mutant-anchors: supabase/migrations/1512-rare-storage.sql supabase/migrations/1627-rare-storage-town.sql
// ci-step: db-replay-17 | Rare storage - a Rare goes into Storage and comes out the same piece, once, and nothing takes it from there (1512)
// ci-run: node tests/rare-storage-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/rare-storage-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { fixture, jsBand, UID } from './market-pieces-db.mjs';

const idem = () => crypto.randomUUID();
const S = UID.S, OTHER = UID.B;
const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : null; };
const short = (v) => JSON.stringify(v && v.ok === true ? { ok: true } : v).slice(0, 200);

/* ONE PRESS AS THE CLIENT: the JWT subject and the `authenticated` role, as PostgREST runs it (tests/piece-give-db.mjs) */
async function asClient(db, uid, sql, params) {
  await db.query('delete from public.hr_rate_counters');
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { return await one(db, sql, params); }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
async function asEngine(db, sql, params) {
  await db.exec('set role hr_engine');
  try { return await one(db, sql, params); } finally { await db.exec('reset role'); }
}
const store = (db, uid, slot, ids, on) => asClient(db, uid, 'select public.hr_piece_store($1, $2::uuid[], $3)', [slot, ids, on]);
const wear = (db, slot, id, k) => asClient(db, S, 'select public.hr_piece_wear($1, $2::uuid, $3, $4::uuid)', [slot, id, k, idem()]);
const row = (db, id) => one(db, 'select to_jsonb(p) from public.trait_pieces p where p.id = $1', [id]);
/* everything a trip to Storage must leave alone: every piece but its mark, both heroes' bags, the bank, the purse and the journal */
const world = async (db) => JSON.stringify([
  (await db.query("select to_jsonb(p) - 'stored' as p from public.trait_pieces p order by id")).rows,
  (await db.query('select slot, item_id, qty::text as q from public.player_inventory where user_id = $1 order by 1, 2', [S])).rows,
  (await db.query('select to_jsonb(b) as b from public.account_bank b where user_id = $1 order by 1', [S])).rows,
  await one(db, 'select public.hr_purse_of($1::uuid)::text', [S]), await one(db, 'select count(*)::text from public.player_ledger where user_id = $1', [S])]);
const copies = async (db, item) => Number(await one(db, 'select coalesce(sum(qty), 0) from public.player_inventory where user_id = $1 and item_id = $2', [S, item]));
const told = (env) => (env && env.pieces ? env.pieces.pieces.filter((p) => p.stored === true).map((p) => p.id).sort().join() : 'no section');

async function theCase(boot) {
  const problems = [];
  const { db } = await boot();
  const { P, base, cfg, R1 } = await fixture(db);
  await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [S]);
  await db.query("update public.hr_flags set enabled = true where key in ('trait_pieces', 'piece_break', 'carry_over', 'trait_reroll')");

  /* RT-1 */
  await db.query('update public.player_state set bank_cap = greatest(1, (select count(*) from public.player_inventory i where i.user_id = $1 and i.slot = 0)) where user_id = $1 and slot = 0', [S]);
  const three = [P.cheap, P.vr, P.sig], was = await world(db);
  const refused = await store(db, S, 0, [P.cheap, P.worn], true);
  if (!refused || refused.error !== 'piece_worn' || refused.piece !== P.worn) problems.push('RT-1 a list with a worn piece answered ' + short(refused));
  const foreign = await store(db, S, 0, [P.cheap, P.bs], true);
  if (!foreign || foreign.error !== 'unknown_piece') problems.push('RT-1 another account\'s piece answered ' + short(foreign));
  if (Number(await one(db, 'select count(*) from public.trait_pieces where stored')) !== 0) return [...problems, 'RT-1 a refused press moved a piece'];
  const into = await store(db, S, 0, three, true);
  if (!into || into.ok !== true || told(into) !== three.slice().sort().join()) problems.push('RT-1 the deposit answered ' + short(into) + ', stored ' + told(into));
  if (await world(db) !== was) problems.push('RT-1 the deposit changed a piece, a bag, the bank, the purse or the journal');
  const ver = () => one(db, 'select version::text from public.player_state where user_id = $1 and slot = 0', [S]);
  const v0 = await ver();
  const again = await store(db, S, 0, three, true);
  if (!again || again.ok !== true || await ver() !== v0) problems.push('RT-1 the same press again changed something: ' + short(again));
  /* RT-2, while they are in */
  const g = jsBand(cfg, 'rare', R1);
  for (const [name, sql, args] of [
    ['the store sale', 'select public.hr_piece_sell(0, $1::uuid, $2::bigint, $3::uuid)', [P.cheap, g.floor, idem()]],
    ['Break Down', 'select public.hr_piece_break(0, $1::uuid, $2::uuid)', [P.cheap, idem()]],
    ['a gift', 'select public.hr_piece_give(0, $1::uuid, $2::uuid, 0, $3::uuid)', [P.cheap, UID.D, idem()]],
    ['Carry Over', 'select public.hr_carry_over(0, $1::uuid, $2::text, 0, $3::uuid)', [P.cheap, base, idem()]],
    ['a reroll', 'select public.hr_trait_reroll(0, $1::uuid, 1, $2::uuid)', [P.cheap, idem()]]]) {
    const r = await asClient(db, S, sql, args);
    if (!r || r.error !== 'piece_stored') problems.push('RT-2 ' + name + ' answered ' + short(r));
    const now = await row(db, P.cheap);
    if (!now || !now.stored || now.user_id !== S) { problems.push('RT-2 ' + name + ' took the piece out of Storage'); return problems; }
  }
  if ((into.pieces.pieces.find((p) => p.id === P.cheap) || {}).give) problems.push('RT-2 the section offers a gift from Storage');
  const outOf = await store(db, S, 1, three, false);
  if (!outOf || outOf.ok !== true || told(outOf) !== '') problems.push('RT-1 the way out answered ' + short(outOf) + ', stored ' + told(outOf));
  if (await world(db) !== was) problems.push('RT-1 a piece came out changed, or a refused press moved something');

  /* RT-3 */
  await db.query("delete from public.player_equipment where user_id = $1 and slot = 1 and equip_slot = 'body'", [S]);
  const plain = await copies(db, base);
  await store(db, S, 0, [P.dear], true);
  const w = await wear(db, 1, P.dear, 'body');
  const on = await row(db, P.dear);
  if (!w || w.ok !== true || on.worn_slot !== 1 || on.stored) problems.push('RT-3 hero 1 from Storage: ' + short(w) + ', worn by ' + on.worn_slot + ', stored ' + on.stored);
  await db.query(`insert into public.player_hunt_presets (user_id, slot, preset, name, action_set, gear, pieces) values ($1, 1, 1, 'Rare', 0, jsonb_build_object('body', $2::text), jsonb_build_object('body', $3::text))
    on conflict (user_id, slot, preset) do update set gear = excluded.gear, pieces = excluded.pieces`, [S, base, P.dear]);
  await db.query("update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = $1", [P.dear]);
  await db.query("delete from public.player_equipment where user_id = $1 and slot = 1 and equip_slot = 'body'", [S]);
  await db.query(`update public.player_hunt_presets set pieces = jsonb_build_object('body', $2::text) where user_id = $1 and slot = 1 and preset = 1`, [S, P.dear]);
  await store(db, S, 0, [P.dear], true);
  const use = await asClient(db, S, 'select public.hr_hunt_preset_apply(1, 1, $1::uuid)', [idem()]);
  const by = await row(db, P.dear);
  if (!use || use.ok !== true || by.worn_slot !== 1 || by.stored) problems.push('RT-3 a saved setup from Storage: ' + short(use) + ', worn by ' + by.worn_slot);
  if (await copies(db, base) !== plain) problems.push('RT-3 a copy of the base reached a bag (DUPLICATION)');

  /* RT-4 */
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query('update public.player_state set level_xp = 0 where user_id = $1 and slot = 0', [S]);   // the Cellar is a new hero's
  await db.query("update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = $1", [P.worn]);
  await db.query('delete from public.player_equipment where user_id = $1 and slot = 0', [S]);
  await db.query("insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', 'practice_sword'), ($1, 0, 'helmet', 'bronze_helm')", [S]);
  await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'cooked_shrimp', 20) on conflict (user_id, slot, item_id) do update set qty = 20", [S]);
  await db.query('update public.player_state set bank_cap = 40 where user_id = $1 and slot = 0', [S]);
  const helm = await one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
    values ($1, 0, 'bronze_helm', 'helmet', 5, 'rare', $2::jsonb, 'mill_cellar', 0, 1, gen_random_uuid(), 0, 1) returning id`, [S, JSON.stringify(R1)]);
  await store(db, S, 0, [helm], true);
  const enter = await asClient(db, S, "select public.hr_hunt_enter(0, 'mill_cellar', jsonb_build_array(jsonb_build_object('item', 'cooked_shrimp', 'qty', 20)), 0, null, $1::uuid)", [idem()]);
  if (!enter || enter.ok !== true) throw new Error('HARNESS: the hunt was refused: ' + short(enter));
  const sid = enter.session.id, helms = await copies(db, 'bronze_helm');
  const a = await store(db, S, 0, [helm], false), b = await store(db, S, 0, [P.cheap], true);
  if (![a, b].every((r) => r && r.error === 'hunt_open' && r.hunt === 'mill_cellar') || !(await row(db, helm)).stored || (await row(db, P.cheap)).stored) problems.push('RT-4 the hunting hero used Storage: ' + [a, b].map(short).join(' '));
  const c = await store(db, S, 1, [P.cheap], true), d = await store(db, S, 1, [P.cheap], false);
  if (![c, d].every((r) => r && r.ok === true)) problems.push('RT-4 the hero in town could not use Storage: ' + [c, d].map(short).join(' '));
  const put = await asClient(db, S, 'select public.hr_hunt_equip(0, $1::jsonb, $2::uuid)', [JSON.stringify({ helmet: { piece: helm } }), idem()]);
  const way = await row(db, helm);
  if (!put || put.ok !== true || way.escrow !== 'hunt_equip' || way.stored) problems.push('RT-4 from Storage in a hunt: ' + short(put) + ', held ' + way.escrow + ', stored ' + way.stored);
  const late = await store(db, S, 1, [helm], true);
  if (!late || late.error !== 'piece_escrowed') problems.push('RT-4 a piece on its way went into Storage: ' + short(late));
  await db.query('update public.hunt_sessions s set settled_to = p.lands_at from public.hunt_equip_pending p where p.session_id = s.id and s.id = $1', [sid]);
  const landed = await row(db, helm), traits = JSON.stringify(await one(db, 'select public.hr_worn_traits_of($1::uuid, 0)', [S]));
  if (landed.worn_slot !== 0 || landed.escrow || landed.stored || traits !== JSON.stringify(R1)) problems.push('RT-4 it landed worn by ' + landed.worn_slot + ', stored ' + landed.stored + ', Traits ' + traits);
  if (await copies(db, 'bronze_helm') !== helms + 1) problems.push('RT-4 the plain helm off is not the one helm in the bag');

  /* RT-5 */
  await store(db, S, 1, [P.spare], true);
  const l = await asEngine(db, 'select public.hr_market_piece_list($1::uuid, 1, $2::uuid, $3::uuid, $4::bigint)', [S, idem(), P.spare, String(g.floor)]);
  const listed = await row(db, P.spare);
  if (!l || l.ok !== true || listed.escrow !== 'market' || listed.stored) problems.push('RT-5 listed from Storage: ' + short(l) + ', held ' + listed.escrow + ', stored ' + listed.stored);
  else {
    const x = await asEngine(db, 'select public.hr_market_cancel($1::uuid, 1, $2::uuid, $3::uuid)', [S, idem(), l.listed.listing_id]);
    const home = await row(db, P.spare);
    if (!x || x.ok !== true || home.escrow || home.stored || home.user_id !== S) problems.push('RT-5 the cancel left it ' + JSON.stringify([short(x), home.escrow, home.stored]));
  }
  if (Number(await one(db, 'select count(*) from public.trait_pieces where user_id = $1', [OTHER])) !== 1) problems.push('RT-5 another account\'s pieces moved');
  return problems;
}

const STORE = 'public.hr_piece_store(integer,uuid[],boolean)';
const NOT_STORED = (fn) => ({ fn, find: 'if v_p.stored then', repl: 'if false then' });
const MUTANTS = [
  { name: 'the press asks no owner', fn: STORE, find: 'from public.trait_pieces where user_id = v_uid and id = any', repl: 'from public.trait_pieces where id = any', want: /^RT-1 another/ },
  { name: 'a refused list keeps what it moved', fn: STORE, find: '    v_n := v_n + 1;', repl: '    v_n := v_n + 1; update public.trait_pieces set stored = p_stored where id = v_p.id and v_p.worn_slot is null;', want: /^RT-1 a refused/ },
  { name: 'the same press counts again', fn: STORE, find: ' and stored is distinct from p_stored', repl: '', want: /^RT-1 the same press/ },
  { name: 'a hunting hero uses Storage', fn: STORE, find: 'if public.hr_hunt_away(v_s.hunt_id) then', repl: 'if false then', want: /^RT-4 the hunting/ },
  { name: 'the section says nothing', fn: 'public.hr_trait_pieces_view(uuid,integer)', find: 'case when p.stored then', repl: 'case when false then', want: /^RT-1 the deposit answered/ },
  { name: 'the section offers its gift', fn: 'public.hr_trait_pieces_view(uuid,integer)', find: ' and not p.stored', repl: '', want: /^RT-2 the section/ },
  { name: 'the store buys it', ...NOT_STORED('public.hr_piece_sell(integer,uuid,bigint,uuid)'), want: /^RT-2 the store sale/ },
  { name: 'a gift takes it', ...NOT_STORED('public.hr_piece_give(integer,uuid,uuid,integer,uuid)'), want: /^RT-2 a gift/ },
  { name: 'Break Down takes it', fn: 'public.hr_carry_piece_refusal(public.trait_pieces)', find: 'if p_piece.stored then', repl: 'if false then', want: /^RT-2 Break Down/ },
  { name: 'a reroll changes it', fn: 'public.hr_reroll_refusal(public.trait_pieces,integer)', find: 'if p_piece.stored then', repl: 'if false then', want: /^RT-2 a reroll/ },
  { name: 'worn, it stays in Storage', also: 'drop trigger hr_piece_stored_used on public.trait_pieces; alter table public.trait_pieces drop constraint trait_pieces_stored_free', want: /^RT-3 hero 1/ },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of MUTANTS) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.fn) {
          const def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
          if (!def.includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
          await b.db.exec(def.replace(m.find, () => m.repl));
        }
        if (m.also) await b.db.exec(m.also);
        return b;
      };
      let got = [];
      try { got = await theCase(boot); } catch (e) { got = ['THREW ' + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.find((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || got[0] || 'every check held').slice(0, 160));
    }
    console.log('rare-storage-db --mutate: ' + (escaped ? escaped + ' ESCAPED' : MUTANTS.length + '/' + MUTANTS.length + ' caught'));
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = await theCase(() => bootReplay());
  await closeReplays();
  for (const p of problems) console.log('  ✗ ' + p);
  console.log(problems.length ? 'rare-storage-db: ' + problems.length + ' problem(s)' : '✓ rare-storage-db: a Rare goes in and out of Storage the same piece, is worn or listed straight from it, and nothing else takes it from there');
  process.exitCode = problems.length ? 1 : 0;
}
if (isMain(import.meta.url)) await main();
