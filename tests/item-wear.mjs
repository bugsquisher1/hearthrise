#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/item-wear.mjs — A PIECE ONE HERO CARRIES GOES ON ANOTHER OF YOUR HEROES IN ONE CALL (4030-item-wear.sql).
//
//   node tests/item-wear.mjs             the guard
//   node tests/item-wear.mjs --mutate    every planted defect must turn it red
//
// ci-step: economy-selftests-2 | Equip on another hero — one call gives the piece and puts it on, all of it or none
// ci-run: node tests/item-wear.mjs
// ci-run: node tools/mutant-gate.mjs node tests/item-wear.mjs --mutate
//
// Real RPCs on the replayed chain: hero 0 carries, hero 1 wears; every arm in one transaction rolled back.
//   I1 the piece is worn, the old one lies in the wearer's bag, no unit made or lost, three journal rows, both versions moved
//   I2 the same key again moves nothing; under another ask it is intent_mismatch
//   I3 the wearer's Inventory is full: what came off goes to Storage     I4 and Storage full too: refused, NOTHING moved
//   I5 a staff over a sword and shield: both come off in the one call    I6 nothing worn: one on, nothing off
//   I7 refused, nothing moved: above its Level, a slot it does not fit, a piece the giver does not hold, either hero hunting, a wearer with a job, the same hero,
//      ops that name another item, another account's heroes, no sign-in
//   I8 the grants, the client list's row
//   I9 THE PAGE: session/wear-from.js asks once; `busy` falls back to the two calls
// ════════════════════════════════════════════════════════════════════════
import { bootReplay } from './schema-replay.mjs';

const FN = 'public.hr_item_wear(integer,integer,text,jsonb,uuid)';
const MUTANTS = [
  ['the giver keeps its unit', "if v_have = 1 then delete from public.player_inventory where user_id = v_uid and slot = p_from_slot and item_id = p_item;", 'if v_have = 1 then null;'],
  ['what came off stays past the cap', 'exit when v_after <= greatest(v_before, v_st.bank_cap);', 'exit;', "if v_after > greatest(v_before, v_st.bank_cap) then\n      v_r :=", "if false then\n      v_r :="],
  ['what came off goes to Storage though it has a space', 'exit when v_after <= greatest(v_before, v_st.bank_cap);', ''],
  ['a refused equip keeps the give', "if coalesce(v_r->>'ok', 'false') <> 'true' then raise", 'if false then raise'],
  ['a hero out hunting gives or is dressed', 'if v_s.id is not null and public.hr_hunt_away(v_s.hunt_id) then', 'if false then'],
  ['a wearer with a job loses its unpaid work', "v_st.active_kind is distinct from 'idle'", 'false'],
  ['the ops may name another item', "and o.value #>> '{}' <> p_item and o.key <> 'ammo'", 'and false'],
  ['one key answers for every ask', "v_verb := c_verb || ':' || p_from_slot || ':' || p_item || ':' || md5(p_ops::text);", 'v_verb := c_verb;'],
];
const J = (x) => JSON.stringify(x);

async function arms(db) {
  const bad = [], ok = (c, m) => { if (!c) bad.push(m); };
  const q = async (s, p) => (await db.query(s, p)).rows, val = async (s, p) => Object.values((await q(s, p))[0] || {})[0];
  const uuid = () => crypto.randomUUID(), as = (u) => q("select set_config('request.jwt.claim.sub', $1, true)", [u || '']);
  const A = uuid(), B = uuid();
  for (const u of [A, B]) {
    await q('insert into auth.users (id) values ($1)', [u]);
    await q("insert into public.hr_access_allowlist (user_id, note) values ($1, 'item-wear test')", [u]);
    await as(u);
    for (const s of [0, 1]) {
      if (s) await q("insert into public.player_progress (user_id, slot, kind, key, value, period_key, updated_at) values ($1, 0, 'flag', 'character_slot:1', 1, '', now()) on conflict do nothing", [u]);
      const v = await val('select public.hr_create_character($1)', [s]); if (!v || v.ok !== true) bad.push('HARNESS: no hero ' + s + ': ' + J(v).slice(0, 200));
    }
  }
  const pick = (slot, unmet, more = '') => q(`select s.item_id i from public.hr_item_slots s join public.hr_items t on t.item_id = s.item_id where s.equip_slot = $2 and public.hr_item_requirement_unmet($1, 1, s.item_id) is ${unmet ? 'not null' : 'null'} ${more} order by 1 limit 3`, [A, slot]).then((r) => r.map((x) => x.i));
  const [NEW, OLD, NONE] = await pick('helmet'), [HIGH] = await pick('helmet', true), [STAFF] = await pick('weapon', false, 'and t.two_handed'), [SWORD] = await pick('weapon', false, 'and not t.two_handed'), [SHIELD] = await pick('shield');
  if (![NEW, OLD, NONE, HIGH, STAFF, SWORD, SHIELD].every(Boolean)) return ['HARNESS: pieces ' + J([NEW, OLD, NONE, HIGH, STAFF, SWORD, SHIELD])];
  const fill = (await q('select item_id i from public.hr_items where item_id <> all ($1) order by 1', [[NEW, OLD, NONE, HIGH, STAFF, SWORD, SHIELD]])).map((r) => r.i);
  const cap = await val('select bank_cap from public.player_state where user_id = $1 and slot = 1', [A]), room = await val('select public.hr_storage_room_cap($1)', [A]);
  const n = async (item, slot) => Number(await val('select coalesce(sum(qty), 0)::text from public.player_inventory where user_id = $1 and slot = $2 and item_id = $3', [A, slot, item]));
  const stored = async (item) => Number(await val('select coalesce(sum(qty), 0)::text from public.account_bank where user_id = $1 and item_id = $2', [A, item]));
  const bagN = () => val('select count(*)::int from public.player_inventory where user_id = $1 and slot = 1', [A]);
  const worn = async () => Object.fromEntries((await q('select equip_slot s, item_id i from public.player_equipment where user_id = $1 and slot = 1', [A])).map((r) => [r.s, r.i]));
  const vers = async () => (await q('select version::text v from public.player_state where user_id = $1 order by slot', [A])).map((r) => Number(r.v));
  const look = async () => J([await q('select slot, item_id i, qty::text n from public.player_inventory where user_id = $1 order by 1, 2', [A]), await q('select item_id i, qty::text n from public.account_bank where user_id = $1 order by 1', [A]),
    await q('select slot, equip_slot s, item_id i from public.player_equipment where user_id = $1 order by 1, 2', [A]), await vers()]);
  const set = async ({ bag = 2, bank = 0, gives = { [NEW]: 1 }, wears = { helmet: OLD } } = {}) => {
    for (const t of ['player_inventory', 'account_bank', 'player_equipment', 'hr_rate_counters', 'hunt_sessions']) await q(`delete from public.${t} where user_id = $1`, [A]);
    await q("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [A]);
    for (const [k, i] of Object.entries(wears)) await q('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 1, $2, $3)', [A, k, i]);
    for (const [i, c] of Object.entries(gives)) await q('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3)', [A, i, c]);
    for (const i of fill.slice(0, bag)) await q('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 1, $2, 1)', [A, i]);
    for (const i of fill.slice(-(bank || 1)).slice(bank ? 0 : 1)) await q('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 1)', [A, i]);
  };
  const wear = async ({ item = NEW, ops = { helmet: item }, key = uuid(), u = A, from = 0, to = 1 } = {}) => { await as(u); return val('select public.hr_item_wear($1, $2, $3, $4::jsonb, $5::uuid)', [to, from, item, J(ops), key]); };
  const said = (v) => (v && v.ok ? 'ok' : v && v.error);

  await set({ gives: { [NEW]: 2 } });
  const key = uuid(), led = await val('select coalesce(max(id), 0)::text from public.player_ledger'), v0 = await vers();
  let v = await wear({ key }), w = await worn(), v1 = await vers();
  ok(said(v) === 'ok' && w.helmet === NEW && await n(NEW, 0) === 1 && await n(NEW, 1) === 0 && await n(OLD, 1) === 1 && await stored(OLD) === 0, 'I1 ' + said(v) + ' ' + J([w, await n(NEW, 0), await n(OLD, 1)]));
  ok(v1[0] > v0[0] && v1[1] > v0[1], 'I1 a version stood still: ' + J([v0, v1]));
  const rows = (await q('select slot, intent, item_id i, qty::text n from public.player_ledger where user_id = $1 and id > $2 order by id', [A, led])).map((r) => r.slot + ' ' + r.intent + ' ' + (r.i || '') + ' ' + (r.n || ''));
  ok(rows.length === 3 && rows[0] === `0 bank_give ${NEW} -1` && rows[1] === `1 bank_take ${NEW} 1` && rows[2].startsWith('1 item_wear'), 'I1 the journal reads ' + J(rows));
  ok(v && J(v.equipment || null).includes(NEW) && J(v.off) === J([OLD]) && J(v.stored) === '[]', 'I1 the answer: ' + J([v && v.off, v && v.stored]));
  let was = await look();
  ok(said(await wear({ key })) === 'ok' && await look() === was, 'I2 the same press again');
  v = await wear({ key, item: OLD }); ok(said(v) === 'intent_mismatch' && await look() === was, 'I2 one key, another ask: ' + said(v));

  await set({ bag: cap }); v = await wear();
  ok(said(v) === 'ok' && (await worn()).helmet === NEW && await n(NEW, 0) === 0 && await stored(OLD) === 1 && await bagN() === cap && J(v.stored) === J([OLD]), 'I3 a full Inventory: ' + said(v) + ' ' + await bagN());
  const refused = async (what, want, act) => { was = await look(); const r = said(await act()); const same = await look() === was; ok(r === want && same, what + ': ' + r + ', want ' + want + (same ? '' : ', and something moved')); };
  await set({ bag: cap, bank: room }); await refused('I4 both full', 'bank_full', () => wear());
  await set({ gives: { [STAFF]: 1 }, wears: { weapon: SWORD, shield: SHIELD } }); v = await wear({ item: STAFF, ops: { weapon: STAFF, shield: null } }); w = await worn();
  ok(said(v) === 'ok' && w.weapon === STAFF && !w.shield && await n(SWORD, 1) === 1 && await n(SHIELD, 1) === 1, 'I5 a staff over sword and shield: ' + said(v) + ' ' + J(w));
  await set({ wears: {} }); v = await wear(); ok(said(v) === 'ok' && (await worn()).helmet === NEW && J(v.off) === '[]', 'I6 nothing worn: ' + said(v));

  await set({ gives: { [HIGH]: 1 } }); await refused('I7 above its Level', 'requirement_not_met', () => wear({ item: HIGH }));
  await set({ gives: { [STAFF]: 1 }, wears: { shield: SHIELD } }); await refused('I7 two hands, the shield left on', 'two_handed', () => wear({ item: STAFF, ops: { weapon: STAFF } }));
  await set();
  await refused('I7 a slot it does not fit', 'wrong_slot', () => wear({ ops: { weapon: NEW } }));
  await refused('I7 the giver has none', 'insufficient_item', () => wear({ item: NONE }));
  await refused('I7 the same hero', 'same_hero', () => wear({ from: 1 }));
  await q('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 1, $2, 1)', [A, SWORD]);
  await refused('I7 ops that name another item', 'bad_intent', () => wear({ ops: { helmet: NEW, weapon: SWORD } }));
  await refused('I7 another account', 'insufficient_item', () => wear({ u: B }));
  await refused('I7 no sign-in', 'not_signed_in', () => wear({ u: null }));
  await q("update public.player_state set active_kind = 'gather', active_id = 'x', accrued_to = now() where user_id = $1 and slot = 1", [A]);
  await refused('I7 a wearer with a job', 'busy', () => wear());
  for (const s of [0, 1]) {
    await set(); const i = uuid();
    await q("insert into public.hunt_instances (id, hunt_id) values ($1, 'mill_cellar')", [i]);
    await q("insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id) values ($1, $3, 'mill_cellar', now(), now(), now(), $2)", [A, i, s]);
    await refused('I7 hero ' + s + ' out hunting', 'hunt_open', () => wear());
  }

  /* the real client over the same tables */
  const src = (f) => import(new URL('../src/' + f, import.meta.url).href), WF = await src('session/wear-from.js'), CS = await src('session/character-session.js');
  const press = async (job) => {
    await set();
    if (job) await q("update public.player_state set active_kind = 'gather', active_id = 'x', accrued_to = now() where user_id = $1 and slot = 1", [A]);
    const sent = [], rpc = async (name, args) => { sent.push(name); await as(A); await q('delete from public.hr_rate_counters'); const k = Object.keys(args || {}); return { ok: true, status: 200, closed: false,
      body: await val('select public.' + name + '(' + k.map((x, i) => x + ' => $' + (i + 1)).join(', ') + ')', k.map((x) => (args[x] && typeof args[x] === 'object' ? J(args[x]) : args[x]))) }; };
    const server = { rpc, accrue: async (b) => { sent.push(b && b.verb); return { ok: false, status: 0, closed: false, error: 'network' }; } };
    const mk = (slot) => new CS.CharacterSession({ slot, uid: A, server, setTimer: () => 0, clearTimer: () => {}, viewed: slot === 0 });
    const from = mk(0), to = mk(1); await from.load(); await to.load(); sent.length = 0;
    const r = await WF.wearFrom({ server }, from, NEW, { helmet: NEW }, to);
    return { r, sent: sent.filter((x) => x !== 'hr_load') };
  };
  let pg = await press(false);
  ok(pg.r && pg.r.ok && J(pg.sent) === '["hr_item_wear"]' && (await worn()).helmet === NEW, 'I9 one press, one ask: ' + J([pg.r, pg.sent]));
  pg = await press(true);
  ok(J(pg.sent.slice(0, 3)) === '["hr_item_wear","hr_item_give","equip"]', 'I9 a wearer with a job: ' + J(pg.sent));

  ok(await val("select has_function_privilege('authenticated', $1, 'execute') and not has_function_privilege('anon', $1, 'execute')", [FN]) === true, 'I8 the grants');
  ok(await val("select count(*)::int from public.hr_client_rpc_baseline where proname = 'hr_item_wear' and grantee = 'authenticated'") === 1, 'I8 no row on the client list');
  return bad;
}

const { db } = await bootReplay();
const play = async (plant) => { await db.query('begin'); try { if (plant) await db.exec(plant); return await arms(db); } finally { await db.query('rollback'); } };
let red = 0;
for (const x of await play(null)) { red++; console.error('✗ ' + x); }
if (process.argv.includes('--mutate') && !red) {
  const def = (await db.query("select replace(pg_get_functiondef($1::regprocedure), chr(13), '') d", [FN])).rows[0].d;
  for (const [why, ...pairs] of MUTANTS) {
    let sql = def;
    for (let i = 0; i < pairs.length; i += 2) { if (sql.split(pairs[i]).length !== 2) { red++; console.error('✗ ' + why + ': the anchor is not held once: ' + pairs[i].slice(0, 60)); } sql = sql.replace(pairs[i], () => pairs[i + 1]); }
    let got; try { got = await play(sql); } catch (e) { got = ['HARNESS: ' + e.message]; }
    const caught = got.filter((x) => !x.startsWith('HARNESS'));
    if (caught.length) console.log('✓ caught: ' + why + ' — ' + caught[0].slice(0, 110)); else { red++; console.error('✗ MISSED: ' + why + ' ' + J(got).slice(0, 200)); }
  }
}
await db.close().catch(() => {});
console.log(red ? `item-wear: ${red} red` : 'item-wear: green');
process.exit(red ? 1 : 0);
