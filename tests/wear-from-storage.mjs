#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/wear-from-storage.mjs — A STORED PIECE GOES ON WITH EVERY INVENTORY SPACE TAKEN (3261-wear-from-storage.sql, the second party audit's number 51).
//
//   node tests/wear-from-storage.mjs             the guard
//   node tests/wear-from-storage.mjs --mutate    every planted defect must turn it red
//
// ci-step: economy-selftests-2 | Equip from Storage — a full Inventory and a full Storage swap one piece for another, all or nothing
// ci-run: node tests/wear-from-storage.mjs
// ci-run: node tools/mutant-gate.mjs node tests/wear-from-storage.mjs --mutate
//
// Real RPCs on the replayed chain, one hero whose Inventory is at its cap; every arm in one transaction rolled back.
//   W1 Inventory and Storage full: the stored piece is worn, the old one lies in Storage where it lay, both counts as before, no unit made or lost, three journal rows
//   W2 the same key again answers the same and moves nothing; under another piece it is intent_mismatch
//   W3 Storage has room: the same, the Inventory untouched      W4 the old piece joins a stack the Inventory holds: nothing goes to Storage
//   W5 the Inventory has room: the old piece lies there         W6 nothing was worn: one on, nothing off
//   W7 a second unit stays in a full Storage, so no square is freed: refused bank_full, and NOTHING moved
//   W8 refused, nothing moved: a piece above the hero's Level, a slot it does not fit, one Storage does not hold, a hero out hunting, one with a job, another account's, no sign-in
//   W9 a hero over its cap (a hunt's loot) swaps too, and never ends with more stacks than it had
//   W11 THE PAGE: Heroes' own move (all-heroes/moves.js) asks once, with this verb, only where the Inventory has no space; a hero with room is dressed in the two asks as before
//   W10 the grants, the client list's row
// ════════════════════════════════════════════════════════════════════════
import { bootReplay } from './schema-replay.mjs';

const FN = 'public.hr_bank_wear(integer,text,text,uuid)';
const MUTANTS = [
  ['the withdraw asks the Inventory for a space (the finding)', "'withdraw', greatest(v_before, v_st.bank_cap) + 1)", "'withdraw', v_st.bank_cap)"],
  ['the old piece stays in a full Inventory', "and v_was is not null then\n      v_r :=", "and false then\n      v_r :="],
  ['an Inventory past its cap is left so', "    if v_after > greatest(v_before, v_st.bank_cap) then\n      v_r := jsonb_build_object('ok', false", "    if false then\n      v_r := jsonb_build_object('ok', false", "and v_was is not null then\n      v_r :=", "and false then\n      v_r :="],
  ['the old piece goes to Storage though it had a place', 'if v_after > greatest(v_before, v_st.bank_cap) and v_was is not null then', 'if v_was is not null then'],
  ['a refused deposit keeps the piece on', "'deposit', v_st.bank_cap);\n      if v_r is not null then", "'deposit', v_st.bank_cap);\n      if false then"],
  ['a refused equip keeps the withdraw', "    if coalesce(v_r->>'ok', 'false') <> 'true' then raise exception", "    if false then raise exception"],
  ['a hero out hunting is dressed from Storage', 'else public.hr_hunt_away(v_s.hunt_id) end) then', 'else false end) then'],
  ['a hero with a job is dressed and its unpaid work lost', "then v_st.active_kind is distinct from 'idle' else", 'then false else'],
  ['one key answers for every piece', "v_verb := c_verb || ':' || p_item || ':' || p_equip_slot;", 'v_verb := c_verb;'],
];

const J = (x) => JSON.stringify(x);

async function arms(db) {
  const bad = [], ok = (c, m) => { if (!c) bad.push(m); };
  const q = async (s, p) => (await db.query(s, p)).rows, val = async (s, p) => Object.values((await q(s, p))[0] || {})[0];
  const uuid = () => crypto.randomUUID(), as = (u) => q("select set_config('request.jwt.claim.sub', $1, true)", [u || '']);
  const A = uuid(), B = uuid();
  for (const u of [A, B]) {
    await q('insert into auth.users (id) values ($1)', [u]);
    await q("insert into public.hr_access_allowlist (user_id, note) values ($1, 'wear-from-storage test')", [u]);
    await as(u); const v = await val('select public.hr_create_character(0)'); if (!v || v.ok !== true) bad.push('HARNESS: no hero: ' + J(v).slice(0, 200));
  }
  await q("insert into public.character_names (user_id, slot, name, canonical) values ($1, 0, 'Wfs Probe', 'wfs probe')", [A]);
  /* two plain one-handed pieces of one slot any Level wears, one far above it */
  const free = (await q("select s.item_id i from public.hr_item_slots s where s.equip_slot = 'helmet' and public.hr_item_requirement_unmet($1, 0, s.item_id) is null order by 1 limit 3", [A])).map((r) => r.i);
  const [NEW, OLD, NONE] = free, HIGH = await val("select s.item_id from public.hr_item_slots s where s.equip_slot = 'helmet' and public.hr_item_requirement_unmet($1, 0, s.item_id) is not null order by 1 limit 1", [A]);
  if (free.length < 3 || !HIGH) return ['HARNESS: no helmets to swap: ' + J([free, HIGH])];
  const fill = (await q("select item_id i from public.hr_items where item_id <> all ($1) order by 1", [[...free, HIGH]])).map((r) => r.i);
  const bagN = () => val('select count(*)::int from public.player_inventory where user_id = $1 and slot = 0', [A]), bankN = () => val('select count(*)::int from public.account_bank where user_id = $1', [A]);
  const cap = await val('select bank_cap from public.player_state where user_id = $1 and slot = 0', [A]), room = await val('select public.hr_storage_room_cap($1)', [A]);
  const look = async () => J([await q('select item_id i, qty::text n from public.player_inventory where user_id = $1 order by 1', [A]), await q('select item_id i, qty::text n, chest_id c from public.account_bank where user_id = $1 order by 1', [A]),
    await q('select equip_slot s, item_id i from public.player_equipment where user_id = $1 order by 1', [A]), (await val('select version::text from public.player_state where user_id = $1 and slot = 0', [A]))]);
  const has = async (table, item) => Number(await val(`select coalesce(sum(qty), 0)::text from public.${table} where user_id = $1 and item_id = $2`, [A, item]));
  const worn = () => val("select item_id from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = 'helmet'", [A]);
  /* the hero as the arm wants it: `bag` and `bank` stacks in all, OLD worn, `stored` of NEW in Storage */
  const set = async ({ bag = cap, bank = room, stored = 1, wears = OLD, bagHas = [] } = {}) => {
    for (const t of ['player_inventory', 'account_bank', 'player_equipment', 'hr_rate_counters']) await q(`delete from public.${t} where user_id = $1`, [A]);
    await q("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [A]);
    if (wears) await q("insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'helmet', $2)", [A, wears]);
    for (const i of [...bagHas, ...fill].slice(0, bag)) await q('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 1)', [A, i]);
    await q('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3)', [A, NEW, stored]);
    for (const i of fill.slice(-(bank - 1))) await q('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 1)', [A, i]);
  };
  const wear = async (item = NEW, slot = 'helmet', key = uuid(), u = A) => { await as(u); return val('select public.hr_bank_wear(0, $1, $2, $3::uuid)', [item, slot, key]); };
  const said = (v) => (v && v.ok ? 'ok' : v && v.error);

  await set();
  if (await bagN() !== cap || await bankN() !== room) bad.push('HARNESS: not full: ' + J([await bagN(), cap, await bankN(), room]));
  const key = uuid(), led = await val('select coalesce(max(id), 0)::text from public.player_ledger');
  let v = await wear(NEW, 'helmet', key);
  ok(said(v) === 'ok' && await worn() === NEW && await has('account_bank', OLD) === 1 && await has('account_bank', NEW) === 0 && await has('player_inventory', OLD) === 0, 'W1 both full: ' + said(v) + ', worn ' + await worn());
  ok(await bagN() === cap && await bankN() === room, 'W1 the counts moved: ' + J([await bagN(), cap, await bankN(), room]));
  const rows = (await q('select kind, intent, item_id i, qty::text n from public.player_ledger where user_id = $1 and id > $2 order by id', [A, led])).map((r) => r.intent + ' ' + (r.i || '') + ' ' + (r.n || ''));
  ok(rows.length === 3 && rows[0] === `bank_withdraw ${NEW} 1` && rows[1].startsWith('bank_wear') && rows[2] === `bank_deposit ${OLD} -1`, 'W1 the journal reads ' + J(rows));
  ok(v && v.equipment && J(v.equipment).includes(NEW), 'W1 the answer is not the hero as it stands: ' + J(Object.keys(v || {}).slice(0, 6)));
  let was = await look();
  v = await wear(NEW, 'helmet', key);
  ok(said(v) === 'ok' && await look() === was, 'W2 the same press again: ' + said(v));
  v = await wear(OLD, 'helmet', key);
  ok(said(v) === 'intent_mismatch' && await look() === was, 'W2 one key, another piece: ' + said(v));

  await set({ bank: 3 }); v = await wear();
  ok(said(v) === 'ok' && await worn() === NEW && await has('account_bank', OLD) === 1 && await bagN() === cap, 'W3 Storage has room: ' + said(v));
  await set({ bagHas: [OLD] }); v = await wear();
  ok(said(v) === 'ok' && await has('player_inventory', OLD) === 2 && await has('account_bank', OLD) === 0 && await bagN() === cap, 'W4 the old piece has a stack in the Inventory: ' + said(v) + ' ' + await has('player_inventory', OLD));
  await set({ bag: 4 }); v = await wear();
  ok(said(v) === 'ok' && await has('player_inventory', OLD) === 1 && await has('account_bank', OLD) === 0, 'W5 the Inventory has room: ' + said(v));
  await set({ wears: null }); v = await wear();
  ok(said(v) === 'ok' && await worn() === NEW && await bagN() === cap && await bankN() === room - 1, 'W6 nothing worn: ' + said(v));

  const refused = async (what, want, act) => { was = await look(); const r = said(await act()); ok(r === want && await look() === was, what + ': ' + r + ', want ' + want + (await look() === was ? '' : ', and something moved')); };
  await set({ stored: 2 }); await refused('W7 no square is freed', 'bank_full', () => wear());
  await set(); await q('delete from public.account_bank where user_id = $1 and item_id = $2', [A, fill[fill.length - 1]]);
  await q('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 1)', [A, HIGH]);
  await refused('W8 above its Level', 'requirement_not_met', () => wear(HIGH));
  await refused('W8 a slot it does not fit', 'wrong_slot', () => wear(NEW, 'weapon'));
  await refused('W8 not in Storage', 'insufficient_bank', () => wear(NONE));
  await refused('W8 another account', 'insufficient_bank', () => wear(NEW, 'helmet', uuid(), B));
  await refused('W8 no sign-in', 'not_signed_in', () => wear(NEW, 'helmet', uuid(), null));
  await q("update public.player_state set active_kind = 'gather', active_id = 'x' where user_id = $1", [A]);
  await refused('W8 a hero with a job', 'bag_full', () => wear());
  await set(); const i = uuid();
  await q("insert into public.hunt_instances (id, hunt_id) values ($1, 'mill_cellar')", [i]);
  await q("insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id) values ($1, 0, 'mill_cellar', now(), now(), now(), $2)", [A, i]);
  await refused('W8 a hero out hunting', 'bag_full', () => wear());
  await q('delete from public.hunt_sessions where user_id = $1', [A]);

  await set({ bag: cap + 3 }); v = await wear();
  ok(said(v) === 'ok' && await worn() === NEW && await bagN() === cap + 3, 'W9 a hero over its cap: ' + said(v) + ', ' + await bagN() + ' stacks of ' + cap);

  /* the real client over the same tables: one hero of A, and what the press sent */
  const src = (f) => import(new URL('../src/' + f, import.meta.url).href), MV = await src('shell/windows/all-heroes/moves.js'), CS = await src('session/character-session.js');
  const press = async (opts) => {
    await set(opts);
    const sent = [], rpc = async (name, args) => { sent.push(name); await as(A); await q('delete from public.hr_rate_counters'); const k = Object.keys(args || {}); return { ok: true, status: 200, closed: false,
      body: await val('select public.' + name + '(' + k.map((x, n) => x + ' => $' + (n + 1)).join(', ') + ')', k.map((x) => (args[x] && typeof args[x] === 'object' ? J(args[x]) : args[x]))) }; };
    const server = { rpc, accrue: async (b) => { sent.push(b && b.verb); return { ok: false, status: 0, closed: false, error: 'network' }; } };
    const cs = new CS.CharacterSession({ slot: 0, uid: A, server, setTimer: () => 0, clearTimer: () => {}, viewed: true });
    await cs.load(); sent.length = 0;
    const sc = { sel: new Set(), pending: null }, r = await MV.move({ account: { server, character: () => cs, characters: () => [cs] }, character: cs }, sc, [{ kind: 's', id: NEW, qty: 1, key: 's:' + NEW }], { cs, wear: 'helmet' }, () => {});
    return { r, sc, sent: sent.filter((n) => n !== 'hr_load') };
  };
  let pg = await press({});
  ok(pg.r && pg.r.ok && J(pg.sent) === '["hr_bank_wear"]' && await worn() === NEW && await has('account_bank', OLD) === 1, 'W11 a full Inventory: ' + J([pg.r, pg.sent, pg.sc.msg]));
  pg = await press({ bag: 4 });
  ok(pg.sent[0] === 'hr_bank_move' && !pg.sent.includes('hr_bank_wear'), 'W11 an Inventory with room: ' + J(pg.sent));

  ok(await val("select has_function_privilege('authenticated', $1, 'execute') and not has_function_privilege('anon', $1, 'execute')", [FN]) === true, 'W10 the grants');
  ok(await val("select count(*)::int from public.hr_client_rpc_baseline where proname = 'hr_bank_wear' and grantee = 'authenticated'") === 1, 'W10 no row on the client list');
  return bad;
}

const { db } = await bootReplay();
const play = async (plant) => { await db.query('begin'); try { if (plant) await db.exec(plant); return await arms(db); } finally { await db.query('rollback'); } };
let red = 0;
const plain = await play(null);
for (const x of plain) { red++; console.error('✗ ' + x); }
if (process.argv.includes('--mutate') && !red) {
  const def = (await db.query('select replace(pg_get_functiondef($1::regprocedure), chr(13), \'\') d', [FN])).rows[0].d;
  for (const [why, ...pairs] of MUTANTS) {
    let sql = def;
    for (let n = 0; n < pairs.length; n += 2) { if (sql.split(pairs[n]).length !== 2) { red++; console.error('✗ ' + why + ': the anchor is not held once: ' + pairs[n].slice(0, 60)); } sql = sql.replace(pairs[n], () => pairs[n + 1]); }
    let got; try { got = await play(sql); } catch (e) { got = ['HARNESS: ' + e.message]; }
    const caught = got.filter((x) => !x.startsWith('HARNESS'));
    if (caught.length) console.log('✓ caught: ' + why + ' — ' + caught[0].slice(0, 110)); else { red++; console.error('✗ MISSED: ' + why + ' ' + J(got).slice(0, 200)); }
  }
}
await db.close().catch(() => {});
console.log(red ? `wear-from-storage: ${red} red` : 'wear-from-storage: green');
process.exit(red ? 1 : 0);
