#!/usr/bin/env node
// tests/salvage-db.mjs — SALVAGE (3690-salvage.sql; Tyler, 2026-12-30: "salvage gives weapon/armor parts, sell gives gold. one or the other"): spare Rares for
// parts of their kind and no gold, and the parts buy one Rare a second Trait.
//
//   node tests/salvage-db.mjs            the guard
//   node tests/salvage-db.mjs --mutate   the proof: each planted SQL defect turns its case red
//
// THE MEASURE: the replayed chain (PGlite), every press as the client role.
//   SV-1 ALL OR NONE: a locked, worn, stored, listed or unopened one, a Signature, another account's and a malformed list each refuse in their own word, and
//        no Rare, gold, part, item or journal row moves.
//   SV-2 THE PRESS: 48 at once, past the day's 40 sales: every row gone, 4 Weapon Parts a Rare weapon and 20 a Very Rare one, 1 and 5 Armor Parts for any other,
//        a jewel too; not one gp, not one item, ONE journal row, and nothing the store could be asked to give back.
//   SV-3 ONE OR THE OTHER: the day's sales are as they were, and a Rare sold gives its gold and no part.
//   SV-4 AGAIN: the same press again answers replayed and gives nothing.
//   SV-6 A SECOND TRAIT: short of parts of ITS kind (whatever the other count holds), at another price or short of gold it refuses and nothing moves. Paid, the
//        fee and the parts go once and the Rare is held with two Traits its slot can carry and it has not; held, it cannot be salvaged, sold, worn or raised
//        again. The one chosen makes it a Very Rare of the same item Level and first Trait. A weapon takes Weapon Parts alone.
//   SV-7 DOORS: no client role reads or writes the counts, and with the switch off both presses answer not_open.
//
// mutant-anchors: supabase/migrations/3690-salvage.sql
// ci-step: db-replay-17 | Salvage - spare Rares for Weapon or Armor Parts and no gold, all or none, and a second Trait for them (3690)
// ci-run: node tests/salvage-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/salvage-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { fixture, UID } from './market-pieces-db.mjs';

const idem = () => crypto.randomUUID();
const S = UID.S, SALV = 'public.hr_piece_salvage(integer,uuid[],uuid)', RAISE = 'public.hr_salvage_raise(integer,uuid,bigint,uuid)';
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
const salvage = (db, ids, key = idem()) => press(db, 'select public.hr_piece_salvage(0, $1::uuid[], $2::uuid)', [ids, key]);
const raise = (db, id, fee, key = idem()) => press(db, 'select public.hr_salvage_raise(0, $1::uuid, $2::bigint, $3::uuid)', [id, fee, key]);
const rows = async (db, sql) => (await db.query(sql, [S])).rows;
const world = async (db) => JSON.stringify([
  (await db.query('select to_jsonb(p) p from public.trait_pieces p order by id')).rows, (await db.query('select to_jsonb(f) f from public.hearth_forgings f order by piece_id')).rows,
  await rows(db, 'select slot, item_id, qty::text q from public.player_inventory where user_id = $1 order by 1, 2'), await rows(db, 'select item_id, qty::text q from public.account_bank where user_id = $1 order by 1'),
  await rows(db, 'select weapon::text, armor::text from public.salvage_counts where user_id = $1'),
  await one(db, 'select public.hr_purse_of($1::uuid)::text', [S]), await one(db, 'select count(*)::text from public.player_ledger where user_id = $1', [S])]);
const have = async (db) => (await rows(db, 'select weapon::int weapon, armor::int armor from public.salvage_counts where user_id = $1'))[0] || { weapon: 0, armor: 0 };
const canon = (o) => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
const purse = async (db) => Number(await one(db, 'select public.hr_purse_of($1)', [S]));

async function theCase(boot) {
  const problems = [], { db } = await boot(), { P } = await fixture(db);
  await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [S]);
  await db.query("update public.hr_flags set enabled = true where key in ('trait_pieces', 'piece_salvage')");
  await db.query('delete from public.account_bank where user_id = $1', [S]);

  /* 49 Rares of the account's own: armor, every fifth a weapon, every tenth a Very Rare, one a ring; the last two are kept to raise, an armor and a weapon */
  const ids = [], section = () => one(db, 'select public.hr_trait_pieces_view($1::uuid, 0)', [S]);
  const src = async (slot) => { const t = (await db.query('select trait_id, source from public.hr_piece_traits where slot = $1 order by trait_id', [slot])).rows; return { slot, base: await one(db, 'select min(b.item_id) from public.hr_item_slots b where b.equip_slot like $1::text || chr(37) and not exists (select 1 from public.hr_piece_fixed f where f.item_id = b.item_id)', [slot]), t, hunt: t[0].source }; };
  const [body, weapon, ring] = [await src('body'), await src('weapon'), await src(await one(db, "select min(slot) from public.hr_piece_traits where slot like 'ring%'"))];
  const plant = (i, k, rarity) => one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values ($1, 0, $2, $3, $4, $5, $6::jsonb, $7, 0, 1, gen_random_uuid(), $8, 1000) returning id`,
    [S, k.base, k.slot, 20 + i % 9, rarity, JSON.stringify(k.t.slice(0, rarity === 'rare' ? 1 : 2).map((x) => ({ id: x.trait_id, rank: 1 }))), k.hunt, 900 + i]);
  const kinds = [];
  for (let i = 0; i < 51; i++) { const k = i === 50 ? weapon : i === 49 ? body : i === 7 ? ring : i % 5 === 0 ? weapon : body, r = i < 49 && (i % 10 === 4 || i === 10) ? 'very_rare' : 'rare'; kinds.push([k === weapon ? 'weapon' : 'armor', r]); ids.push(await plant(i, k, r)); }
  const sec = await section(), at = new Map(sec.pieces.map((p) => [p.id, p])), RULE = { need: 20, weapon: { have: 0, rare: 4, very_rare: 12 }, armor: { have: 0, rare: 1, very_rare: 5 } };
  if (canon(sec.salvage) !== canon(RULE)) throw new Error('HARNESS: the section reads ' + JSON.stringify(sec.salvage));
  const lot = ids.slice(0, 48), worth = { weapon: 0, armor: 0 };
  for (const [k, r] of kinds.slice(0, 48)) worth[k] += RULE[k][r];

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
    const r = await salvage(db, [a, b, c]);
    await db.query('update public.trait_pieces set ' + off + ' where id = $1', [c]);
    if (!await still(what, r, want, c)) return problems;
  }
  for (const [what, want, list] of [['another account\'s Rare', 'unknown_piece', [a, P.bs]], ['one named twice', 'bad_pieces', [a, a]], ['no Rare', 'bad_pieces', []], ['more than 100', 'bad_pieces', Array.from({ length: 101 }, idem)]]) {
    if (!await still(what, await salvage(db, list), want)) return problems;
  }
  await db.query("update public.hr_flags set enabled = false where key = 'piece_salvage'");
  const shut = [await salvage(db, [a]), await raise(db, a, 1)];
  if (shut.some((r) => !r || r.error !== 'not_open') || (await section()).salvage || await world(db) !== was) problems.push('SV-7 with the switch off the presses answered ' + shut.map(short).join(' and '));
  await db.query("update public.hr_flags set enabled = true where key = 'piece_salvage'");

  /* SV-2, SV-4 */
  const items = () => one(db, `select (select coalesce(sum(qty), 0) from public.player_inventory where user_id = $1)::text || '/' || (select coalesce(sum(qty), 0) from public.account_bank where user_id = $1)::text`, [S]);
  const p0 = await purse(db), i0 = await items(), key = idem(), ok = await salvage(db, lot, key), got = await have(db);
  if (!ok || ok.ok !== true) return [...problems, 'SV-2 48 Rares answered ' + short(ok)];
  if (await purse(db) !== p0 || await items() !== i0) problems.push('SV-2 the press moved ' + (await purse(db) - p0) + ' gp, and items from ' + i0 + ' to ' + await items());
  if (canon(got) !== canon(worth) || canon(ok.salvaged) !== canon(worth) || !ok.pieces || ok.pieces.salvage.weapon.have !== worth.weapon || ok.pieces.salvage.armor.have !== worth.armor) problems.push('SV-2 the parts are ' + JSON.stringify(got) + ', the answer says ' + JSON.stringify([ok.salvaged, ok.pieces && ok.pieces.salvage]) + ', they come to ' + JSON.stringify(worth));
  if (Number(await one(db, 'select count(*) from public.trait_pieces where id = any ($1::uuid[])', [lot])) || ok.pieces.pieces.some((p) => lot.includes(p.id))) problems.push('SV-2 salvaged Rares are still there');
  const told = await rows(db, "select gold::int gold, meta from public.player_ledger where user_id = $1 and intent like 'piece\\_salvage:%'");
  if (told.length !== 1 || told[0].gold !== 0 || told[0].meta.count !== 48 || told[0].meta.pieces.length !== 48 || told[0].meta.weapon !== worth.weapon) problems.push('SV-2 the journal holds ' + told.length + ' rows: ' + JSON.stringify(told.map((r) => [r.gold, r.meta.count])));
  if (((await one(db, 'select public.hr_store_sales_of($1)', [S])) || []).length) problems.push('SV-2 the store offers a salvaged Rare back');
  was = await world(db);
  const again = await salvage(db, lot, key);
  if (!again || again.ok !== true || again.replayed !== true || await world(db) !== was) problems.push('SV-4 the same press again answered ' + short(again) + ' or gave parts again');

  /* SV-3 */
  const s1 = await press(db, 'select public.hr_piece_sell(0, $1::uuid, $2::bigint, $3::uuid)', [ids[48], at.get(ids[48]).sell, idem()]);
  if (ok.pieces.sell_left !== sec.sell_left || !s1 || s1.ok !== true || await purse(db) !== p0 + at.get(ids[48]).sell || canon(await have(db)) !== canon(worth)) problems.push('SV-3 after a salvage the day has ' + ok.pieces.sell_left + ' of ' + sec.sell_left + ' sales left, and a sale answered ' + short(s1) + ' with ' + JSON.stringify(await have(db)));

  /* SV-6: `mine` its kind's count, `other` the other's, which never pays */
  for (const [keep, k, mine, other] of [[ids[49], body, 'armor', 'weapon'], [ids[50], weapon, 'weapon', 'armor']]) {
    const set = (m, o) => db.query('update public.salvage_counts set ' + mine + ' = $2, ' + other + ' = $3 where user_id = $1', [S, m, o]);
    const before = (await section()).pieces.find((p) => p.id === keep), fee = before.forge_fee;
    if (!Number.isSafeInteger(fee) || fee < 1) return [...problems, 'SV-6 the section shows no fee for a Rare: ' + fee];
    await set(19, 500); was = await world(db);
    const under = await raise(db, keep, fee);
    if (!under || under.error !== 'salvage_short' || under.have !== 19 || await world(db) !== was) problems.push('SV-6 at 19 of 20 ' + mine + ' it answered ' + short(under));
    await set(23, 500); await db.query('select public.hr_purse_move($1, $2, 0)', [S, fee - await purse(db) - 1]); was = await world(db);
    const poor = await raise(db, keep, fee);
    if (!poor || poor.ok || await world(db) !== was) problems.push('SV-6 short of gold it answered ' + short(poor));
    await db.query('select public.hr_purse_move($1, 50, 0)', [S]); was = await world(db);
    const off = await raise(db, keep, fee - 1);
    if (!off || off.error !== 'quote_changed' || off.fee !== fee || await world(db) !== was) problems.push('SV-6 another price answered ' + short(off));
    const g0 = await purse(db), rkey = idem(), up = await raise(db, keep, fee, rkey), held = up && up.ok === true ? up.pieces.pieces.find((p) => p.id === keep) : null, offer = held && held.forge ? held.forge.offer : [];
    if (!held || await purse(db) !== g0 - fee || canon(await have(db)) !== canon({ [mine]: 3, [other]: 500 })) problems.push('SV-6 it answered ' + short(up) + ', took ' + (g0 - await purse(db)) + ' gp of ' + fee + ' and left ' + JSON.stringify(await have(db)));
    const first = k.t[0].trait_id;
    if (offer.length !== 2 || offer[0] === offer[1] || offer.includes(first)) problems.push('SV-6 the two Traits are ' + JSON.stringify(offer));
    was = await world(db);
    const re = await raise(db, keep, fee, rkey), twice = await raise(db, keep, fee), gone = await salvage(db, [keep]);
    if (!re || re.ok !== true || re.replayed !== true || !twice || twice.ok || !gone || gone.error !== 'piece_escrowed' || await world(db) !== was) problems.push('SV-6 held, it answered ' + [re, twice, gone].map(short).join(' / '));
    const took = await press(db, 'select public.hr_forge_pick(0, $1::uuid, $2, $3::uuid)', [keep, offer[1] || '', idem()]), now = took && took.ok === true ? took.pieces.pieces.find((p) => p.id === keep) : null;
    if (!now || now.rarity !== 'very_rare' || now.escrow || JSON.stringify(now.traits.map((t) => t.id)) !== JSON.stringify([first, offer[1]]) || now.il !== before.il) problems.push('SV-6 the Trait chosen answered ' + short(took) + ' and the Rare reads ' + JSON.stringify(now));
  }
  return problems;
}

const MUTANTS = [
  { name: 'the owner is not asked', fn: SALV, find: 'if v_n <> cardinality(p_pieces) then', repl: 'if false then', want: /^SV-1 another/ },
  { name: 'a locked or worn one goes too', fn: SALV, find: 'else public.hr_carry_piece_refusal(v_p) end', repl: 'else null end', want: /^SV-1 a locked/ },
  { name: 'it pays gold as well', fn: SALV, find: "jsonb_build_object('journal',", repl: "jsonb_build_object('gold', 100, 'journal',", want: /^SV-2 the press moved/ },
  { name: 'a weapon gives Armor Parts', fn: SALV, find: "if v_p.slot = 'weapon' then", repl: 'if false then', want: /^SV-2 the parts/ },
  { name: 'a Very Rare gives a Rare\'s parts', fn: SALV, find: 'then v_u.very_rare_armor', repl: 'then v_u.rare_armor', want: /^SV-2 the parts/ },
  { name: 'the Rares are kept', fn: SALV, find: 'delete from public.trait_pieces where user_id = v_uid and id = any (p_pieces);', repl: '', want: /^SV-2 salvaged/ },
  { name: 'the parts are not taken', fn: RAISE, find: 'then 0 else v_need end', repl: 'then 0 else 0 end', want: /^SV-6 it answered/ },
  { name: 'the other kind pays', fn: RAISE, find: 'case when v_weapon then c.weapon else c.armor end into v_have', repl: 'c.weapon + c.armor into v_have', want: /^SV-6 at 19|THREW/ },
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
  console.log(problems.length ? 'salvage-db: ' + problems.length + ' problem(s)' : '✓ salvage-db: spare Rares go all or none for parts of their kind and no gold, and 20 of a kind and a fee buy one Rare a second Trait');
  process.exitCode = problems.length ? 1 : 0;
}
if (isMain(import.meta.url)) await main();
