#!/usr/bin/env node
// tests/salvage-db.mjs — SALVAGE (3440-salvage.sql; Tyler, 2026-12-28): spare Rares for the store's gold, their parts and a count that buys a second Trait.
//
//   node tests/salvage-db.mjs            the guard
//   node tests/salvage-db.mjs --mutate   the proof: each planted SQL defect turns its case red
//
// THE MEASURE: the replayed chain (PGlite), every press as the client role.
//   SV-1 ALL OR NONE: a locked, worn, stored, listed or unopened one, a Signature, another account's, a wrong price, one past the day's count and a
//        malformed list each refuse in their own word, and no Rare, gold, part, count or journal row moves.
//   SV-2 THE PRESS: a day's whole count (40) at once: every row gone, the purse up by the section's own prices, the parts of Break Down whole in Storage,
//        the count up by 1 a Rare and 5 a Very Rare, ONE journal row that pays, and nothing the store could be asked to give back.
//   SV-3 ONE DAY'S COUNT for sales and salvage: after 40 salvaged the store buys none; after a sale, one fewer is salvaged.
//   SV-4 AGAIN: the same press again answers replayed and pays nothing.
//   SV-5 ROOM: with Storage full the parts go whole to the bag of a hero in town; with both full it refuses and nothing moves.
//   SV-6 A SECOND TRAIT: under the count, at another price or short of gold it refuses and nothing moves. Paid, the fee and the count go once and the Rare
//        is held with two Traits its slot can carry and it has not; held, it cannot be salvaged, sold, worn or raised again. The one chosen makes it a Very
//        Rare of the same item Level and first Trait, 10 item Levels better.
//   SV-7 DOORS: no client role reads or writes the counts, and with the switch off both presses answer not_open.
//
// mutant-anchors: supabase/migrations/3440-salvage.sql
// ci-step: db-replay-17 | Salvage - spare Rares for gold, parts and a second Trait, all or none, in the day's one count (3440)
// ci-run: node tests/salvage-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/salvage-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { fixture, UID } from './market-pieces-db.mjs';
import { breakParts } from '../src/core/break-down.js';

const idem = () => crypto.randomUUID();
const S = UID.S, SALV = 'public.hr_piece_salvage(integer,uuid[],bigint[],uuid)', RAISE = 'public.hr_salvage_raise(integer,uuid,bigint,uuid)', DAY = 'public.hr_piece_sales_today(uuid)';
const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : null; };
const short = (v) => JSON.stringify(v && v.ok === true ? { ok: true, replayed: v.replayed, salvaged: v.salvaged } : v).slice(0, 220);

/* ONE PRESS AS THE CLIENT: the JWT subject and the `authenticated` role, as PostgREST runs it */
async function press(db, sql, params) {
  await db.query('delete from public.hr_rate_counters');
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [S, JSON.stringify({ sub: S, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { return await one(db, sql, params); }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
const salvage = (db, ids, gold, key = idem()) => press(db, 'select public.hr_piece_salvage(0, $1::uuid[], $2::bigint[], $3::uuid)', [ids, gold, key]);
const raise = (db, id, fee, key = idem()) => press(db, 'select public.hr_salvage_raise(0, $1::uuid, $2::bigint, $3::uuid)', [id, fee, key]);
const rows = async (db, sql) => (await db.query(sql, [S])).rows;
const world = async (db) => JSON.stringify([
  (await db.query('select to_jsonb(p) p from public.trait_pieces p order by id')).rows, (await db.query('select to_jsonb(f) f from public.hearth_forgings f order by piece_id')).rows,
  await rows(db, 'select slot, item_id, qty::text q from public.player_inventory where user_id = $1 order by 1, 2'), await rows(db, 'select item_id, qty::text q from public.account_bank where user_id = $1 order by 1'),
  await rows(db, 'select have::text from public.salvage_counts where user_id = $1'),
  await one(db, 'select public.hr_purse_of($1::uuid)::text', [S]), await one(db, 'select count(*)::text from public.player_ledger where user_id = $1', [S])]);
const have = async (db) => Number(await one(db, 'select have from public.salvage_counts where user_id = $1', [S]) || 0);
const purse = async (db) => Number(await one(db, 'select public.hr_purse_of($1)', [S]));
const sum = (o) => Object.values(o).reduce((n, x) => n + Number(x), 0);

async function theCase(boot) {
  const problems = [], { db } = await boot(), { P } = await fixture(db);
  await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [S]);
  await db.query("update public.hr_flags set enabled = true where key in ('trait_pieces', 'piece_salvage')");
  await db.query('delete from public.account_bank where user_id = $1', [S]);

  /* 48 Rares of the account's own, every tenth a Very Rare */
  const ids = [], section = () => one(db, 'select public.hr_trait_pieces_view($1::uuid, 0)', [S]);
  const T0 = (await one(db, 'select traits from public.trait_pieces where id = $1', [P.cheap]));
  const T2 = [...T0, { id: await one(db, 'select (public.hr_forge_pool(p))[1] from public.trait_pieces p where id = $1', [P.cheap]), rank: T0[0].rank }];
  const plant = (i, rarity) => one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      select user_id, 0, base, slot, 20 + $2::int, $4::text, $5::jsonb, hunt_id, step, depth, gen_random_uuid(), $3::int, at_ms from public.trait_pieces where id = $1 returning id`,
    [P.cheap, i % 9, 900 + i, rarity, JSON.stringify(rarity === 'rare' ? T0 : T2)]);
  for (let i = 0; i < 48; i++) ids.push(await plant(i, i % 10 === 4 ? 'very_rare' : 'rare'));
  const sec = await section(), at = new Map(sec.pieces.map((p) => [p.id, p])), g = (l) => l.map((id) => at.get(id).sell);
  if (!sec.salvage || sec.salvage.need !== 20 || sec.salvage.have !== 0 || new Set(g(ids)).size < 5) throw new Error('HARNESS: the section reads ' + JSON.stringify(sec.salvage));
  const max = Number(await one(db, 'select sell_day from public.hr_piece_value_rules')), day = ids.slice(0, max);
  const partsOf = (l) => l.reduce((o, id) => { for (const x of breakParts({ id, traits: at.get(id).traits })) o[x.id] = (o[x.id] || 0) + x.qty; return o; }, {});
  const worth = (l) => l.reduce((n, id) => n + (at.get(id).rarity === 'very_rare' ? 5 : 1), 0), total = (l) => g(l).reduce((n, x) => n + x, 0);

  /* SV-7 */
  for (const role of ['anon', 'authenticated', 'service_role']) for (const tbl of ['salvage_counts', 'hr_salvage_rules']) for (const priv of ['select', 'insert', 'update', 'delete']) {
    if (await one(db, 'select has_table_privilege($1, $2, $3)', [role, 'public.' + tbl, priv])) problems.push('SV-7 ' + role + ' may ' + priv + ' ' + tbl);
  }
  if (await one(db, "select has_function_privilege('anon', $1, 'execute') or has_function_privilege('anon', $2, 'execute')", [SALV, RAISE])) problems.push('SV-7 anon may press');

  /* SV-1 */
  let was = await world(db); const [a, b, c] = ids;
  const still = async (what, r, want, piece) => {
    if (!r || r.error !== want || (piece && r.piece !== piece)) problems.push('SV-1 ' + what + ' answered ' + short(r));
    if (await world(db) === was) return true;
    problems.push('SV-1 a press with ' + what + ' moved something'); return false;
  };
  for (const [what, want, on, off] of [
    ['a locked Rare', 'item_locked', 'locked = true', 'locked = false'], ['a stored Rare', 'piece_stored', 'stored = true', 'stored = false'], ['a listed Rare', 'piece_escrowed', "escrow = 'market'", 'escrow = null'],
    ['an unopened Rare', 'piece_sealed', 'unopened = true', 'unopened = false'],
    ['a worn Rare', 'piece_worn', "worn_slot = 0, worn_equip_slot = 'ring2', worn_at = now()", 'worn_slot = null, worn_equip_slot = null, worn_at = null']]) {
    await db.query('update public.trait_pieces set ' + on + ' where id = $1', [c]);
    const r = await salvage(db, [a, b, c], g([a, b, c]));
    await db.query('update public.trait_pieces set ' + off + ' where id = $1', [c]);
    if (!await still(what, r, want, c)) return problems;
  }
  for (const [what, want, list, gold] of [
    ['another account\'s Rare', 'unknown_piece', [a, P.bs], g([a, a])], ['a wrong price', 'quote_changed', [a, b, c], [at.get(a).sell, at.get(b).sell, at.get(c).sell + 1]],
    ['one past the day\'s count', 'sell_day_cap', ids.slice(0, max + 1), g(ids.slice(0, max + 1))], ['one named twice', 'bad_pieces', [a, a], g([a, a])], ['no Rare', 'bad_pieces', [], []], ['a price short', 'bad_quote', [a, b], g([a])]]) {
    if (!await still(what, await salvage(db, list, gold), want)) return problems;
  }
  await db.query("update public.hr_flags set enabled = false where key = 'piece_salvage'");
  const shut = [await salvage(db, [a], g([a])), await raise(db, a, 1)];
  if (shut.some((r) => !r || r.error !== 'not_open') || (await section()).salvage || await world(db) !== was) problems.push('SV-7 with the switch off the presses answered ' + shut.map(short).join(' and '));
  await db.query("update public.hr_flags set enabled = true where key = 'piece_salvage'");

  /* SV-6, before the day's salvage: under the count */
  const keep = ids[47], fee = (await section()).pieces.find((p) => p.id === keep).forge_fee;
  if (!Number.isSafeInteger(fee) || fee < 1) return [...problems, 'SV-6 the section shows no fee for a Rare: ' + fee];
  await db.query('insert into public.salvage_counts (user_id, have) values ($1, 19) on conflict (user_id) do update set have = 19', [S]); was = await world(db);
  const under = await raise(db, keep, fee);
  if (!under || under.error !== 'salvage_short' || await world(db) !== was) problems.push('SV-6 at 19 of 20 it answered ' + short(under));
  await db.query('delete from public.salvage_counts where user_id = $1', [S]);

  /* SV-2, SV-3, SV-4 */
  const p0 = await purse(db), key = idem(), parts = partsOf(day), ok = await salvage(db, day, g(day), key);
  if (!ok || ok.ok !== true) return [...problems, 'SV-2 a day\'s Rares answered ' + short(ok)];
  const bank = Object.fromEntries((await rows(db, 'select item_id, qty::int q from public.account_bank where user_id = $1')).map((r) => [r.item_id, r.q]));
  if (await purse(db) !== p0 + total(day)) problems.push('SV-2 the press paid ' + (await purse(db) - p0) + ', the prices come to ' + total(day));
  if (Object.keys(parts).some((k) => bank[k] !== parts[k]) || sum(bank) !== sum(parts)) problems.push('SV-2 Storage holds ' + JSON.stringify(bank) + ', the parts are ' + JSON.stringify(parts));
  if (await have(db) !== worth(day) || !ok.pieces || ok.pieces.salvage.have !== worth(day)) problems.push('SV-2 the count is ' + await have(db) + ' and the answer says ' + JSON.stringify(ok.pieces && ok.pieces.salvage) + ', it is worth ' + worth(day));
  if (Number(await one(db, 'select count(*) from public.trait_pieces where id = any ($1::uuid[])', [day])) || ok.pieces.pieces.some((p) => day.includes(p.id))) problems.push('SV-2 salvaged Rares are still there');
  const paid = await rows(db, "select gold::int gold, meta from public.player_ledger where user_id = $1 and intent like 'piece\\_salvage:%' and gold <> 0");
  if (paid.length !== 1 || paid[0].gold !== total(day) || paid[0].meta.count !== max || paid[0].meta.pieces.length !== max) problems.push('SV-2 the journal holds ' + paid.length + ' rows that pay: ' + JSON.stringify(paid.map((r) => [r.gold, r.meta.count])));
  if (((await one(db, 'select public.hr_store_sales_of($1)', [S])) || []).length) problems.push('SV-2 the store offers a salvaged Rare back');
  was = await world(db);
  const again = await salvage(db, day, g(day), key);
  if (!again || again.ok !== true || again.replayed !== true || await world(db) !== was) problems.push('SV-4 the same press again answered ' + short(again) + ' or paid again');
  const sold = await press(db, 'select public.hr_piece_sell(0, $1::uuid, $2::bigint, $3::uuid)', [ids[max], at.get(ids[max]).sell, idem()]);
  if (ok.pieces.sell_left !== 0 || !sold || sold.error !== 'sell_day_cap') problems.push('SV-3 after a day of salvage the store answered ' + short(sold) + ', left ' + ok.pieces.sell_left);
  await db.query('update public.hr_piece_value_rules set sell_day = 43 where id');
  const s1 = await press(db, 'select public.hr_piece_sell(0, $1::uuid, $2::bigint, $3::uuid)', [ids[max], at.get(ids[max]).sell, idem()]), three = ids.slice(max + 1, max + 4);
  const over = await salvage(db, three, g(three));
  if (!s1 || s1.ok !== true || !over || over.error !== 'sell_day_cap' || over.sold !== 41) problems.push('SV-3 after a sale three more answered ' + short(over));
  await db.query('update public.hr_piece_value_rules set sell_day = 60 where id');

  /* SV-5 */
  const fill = await one(db, 'select greatest(0, public.hr_storage_room_cap($1) - public.hr_storage_room_used($1))', [S]);
  await db.query(`delete from public.account_bank where user_id = $1`, [S]);
  await db.query(`insert into public.account_bank (user_id, item_id, qty) select $1::uuid, i.item_id, 1 from public.hr_items i where not (i.item_id = any ($2::text[])) order by 1, 2 limit public.hr_storage_room_cap($1::uuid) - public.hr_storage_room_used($1::uuid)`, [S, Object.keys(parts)]);
  const [x, y] = ids.slice(max + 1, max + 3), px = partsOf([x]), item = Object.keys(px)[0], inBag = async () => Number(await one(db, 'select coalesce(sum(qty), 0) from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2', [S, item]));
  const b0 = await inBag(), bagged = await salvage(db, [x], g([x]));
  if (!bagged || bagged.ok !== true || bagged.salvaged.to !== 'bag' || await inBag() !== b0 + px[item]) problems.push('SV-5 with Storage full (' + fill + ' were free) it answered ' + short(bagged) + ' and the bag holds ' + await inBag());
  await db.query('delete from public.player_inventory where user_id = $1 and slot = 0 and item_id = any ($2::text[])', [S, Object.keys(parts)]);
  await db.query('update public.player_state set bank_cap = (select count(*) from public.player_inventory where user_id = $1 and slot = 0) where user_id = $1 and slot = 0', [S]); was = await world(db);
  const full = await salvage(db, [y], g([y]));
  if (!full || full.error !== 'bag_and_storage_full' || await world(db) !== was) problems.push('SV-5 with both full it answered ' + short(full));

  /* SV-6 */
  const other = await raise(db, keep, fee - 1);
  if (!other || other.error !== 'quote_changed' || other.fee !== fee || await world(db) !== was) problems.push('SV-6 another price answered ' + short(other));
  const g0 = await purse(db), h0 = await have(db), rkey = idem(), before = at.get(keep), up = await raise(db, keep, fee, rkey);
  const held = up && up.ok === true ? up.pieces.pieces.find((p) => p.id === keep) : null, offer = held && held.forge ? held.forge.offer : [];
  if (!held || await purse(db) !== g0 - fee || await have(db) !== h0 - 20) problems.push('SV-6 it answered ' + short(up) + ', took ' + (g0 - await purse(db)) + ' gp of ' + fee + ' and ' + (h0 - await have(db)) + ' of the count');
  if (offer.length !== 2 || offer[0] === offer[1] || offer.includes(T0[0].id)) problems.push('SV-6 the two Traits are ' + JSON.stringify(offer));
  was = await world(db);
  const re = await raise(db, keep, fee, rkey), twice = await raise(db, keep, fee), gone = await salvage(db, [keep], g([keep]));
  if (!re || re.ok !== true || re.replayed !== true || !twice || twice.ok || !gone || gone.error !== 'piece_escrowed' || await world(db) !== was) problems.push('SV-6 held, it answered ' + [re, twice, gone].map(short).join(' / '));
  const took = await press(db, 'select public.hr_forge_pick(0, $1::uuid, $2, $3::uuid)', [keep, offer[1] || '', idem()]), now = took && took.ok === true ? took.pieces.pieces.find((p) => p.id === keep) : null;
  if (!now || now.rarity !== 'very_rare' || now.escrow || JSON.stringify(now.traits.map((t) => t.id)) !== JSON.stringify([T0[0].id, offer[1]]) || now.il !== before.il) problems.push('SV-6 the Trait chosen answered ' + short(took) + ' and the Rare reads ' + JSON.stringify(now));
  return problems;
}

const MUTANTS = [
  { name: 'a wrong price is paid', fn: SALV, find: 'when v_bid <> v_q.gold then', repl: 'when false then', want: /^SV-1 a wrong price/ },
  { name: 'the owner is not asked', fn: SALV, find: 'if v_n <> cardinality(p_pieces) then', repl: 'if false then', want: /^SV-1 another/ },
  { name: 'a locked or worn one goes too', fn: SALV, find: 'else public.hr_carry_piece_refusal(v_p) end', repl: 'else null end', want: /^SV-1 a locked/ },
  { name: 'the day has no end', fn: SALV, find: 'v_n + cardinality(p_pieces) > v_max', repl: 'false', want: /^SV-1 one past/ },
  { name: 'salvage is left out of the day\'s count', fn: DAY, find: "or l.intent like 'piece_salvage:%'", repl: '', want: /^SV-3/ },
  { name: 'a Very Rare counts as a Rare', fn: SALV, find: 'then v_u.very_rare', repl: 'then v_u.rare', want: /^SV-2 the count/ },
  { name: 'the parts are lost when Storage is full', fn: SALV, find: "jsonb_build_object('items', v_parts)", repl: "'{}'::jsonb", want: /^SV-5/ },
  { name: 'the count is not taken', fn: RAISE, find: 'set have = have - v_need', repl: 'set have = have', want: /^SV-6 it answered/ },
  { name: 'the count is not asked', fn: RAISE, find: 'coalesce(v_have, 0) < v_need', repl: 'false', want: /^SV-6 at 19|THREW/ },
  { name: 'another fee is taken', fn: RAISE, find: 'if v_fee <> p_fee then', repl: 'if false then', want: /^SV-6 another price/ },
  { name: 'a client may write the counts', also: 'grant update on public.salvage_counts to authenticated', want: /^SV-7 authenticated/ },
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
    console.log('salvage-db --mutate: ' + (escaped ? escaped + ' ESCAPED' : MUTANTS.length + '/' + MUTANTS.length + ' caught'));
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = await theCase(() => bootReplay());
  await closeReplays();
  for (const p of problems) console.log('  ✗ ' + p);
  console.log(problems.length ? 'salvage-db: ' + problems.length + ' problem(s)' : '✓ salvage-db: spare Rares go all or none for their gold, parts and count, and the count and a fee buy one Rare a second Trait');
  process.exitCode = problems.length ? 1 : 0;
}
if (isMain(import.meta.url)) await main();
