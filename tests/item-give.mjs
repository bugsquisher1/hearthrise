#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/item-give.mjs — GIVE A STACK TO ANOTHER OF YOUR OWN HEROES IN ONE CALL
// (lane/give-to-hero, 2026-12-21; the middle-game plan, fix 5).
//
//   node tests/item-give.mjs             the guard
//   node tests/item-give.mjs --list      the mutation catalogue
//   node tests/item-give.mjs --selftest  every mutation must be CAUGHT
//   node tests/item-give.mjs --mutate=<id>
//
// ci-step: economy-selftests-2 | Item give — a stack moves between two of one account's heroes in one call
// ci-run: node tests/item-give.mjs
// ci-run: node tools/mutant-gate.mjs node tests/item-give.mjs --selftest
//
// Ships with: supabase/migrations/1456-item-give.sql (hr_item_give).
//
// Real RPCs on a fully replayed PGlite chain. One account, two heroes (slots 0 and 1); a second account for the reach check.
//   G1  A GIVE. Part of a stack leaves the giver's bag and lands in the taker's; the rest stays; two ledger rows (bank_give -n on the
//       giver, bank_take +n on the taker, meta {give, from_slot, to_slot, qty}); both versions bump once; Storage untouched.
//   G2  THE WHOLE STACK. Giving every unit deletes the giver's row and adds onto the taker's existing stack.
//   G3  THE KEY. A replayed key moves nothing and answers the envelope, the first answer's item, qty and to_slot, and replayed; the
//       key under another ask is intent_mismatch.
//   G1 also: the answer carries the giver's envelope (rule 11, CLAUDE.md §6), every key of hr_state_of at the new version.
//   G4  REFUSALS move nothing, write no row and keep no key: same_hero, bad_slot, bad_qty, qty_clamp, unknown_item (named),
//       insufficient_item {have, need}, no_target.
//   G5  A HUNTING HERO, giver or taker, is refused hunt_open {hunt, slot}.
//   G6  A FULL BAG on the taker refuses a NEW stack (bag_full {cap}); onto a stack it already holds the give still lands.
//   G7  ONE TOKEN of the bank_move bucket a give; a replay counts none.
//   G8  ONE ACCOUNT ONLY. Another account's call moves its own heroes, never these (no_character on an empty slot).
//   G9  THE ACL. Authenticated-only, not hr_engine; on hr_client_rpc_baseline; the body names the rate gate.
//   G10 RE-APPLY IS A NO-OP. A second apply leaves the schema fingerprint and the baseline rows identical.
// ════════════════════════════════════════════════════════════════════════
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bootReplay, inventory, ROOT } from './schema-replay.mjs';

const MIG = '1456-item-give.sql';

/* The migration's own §3 self-check short-circuited, so every catch below is the guard's. */
const GATE_BLIND = [
  ['do $mig$\nbegin\n  if not has_function_privilege(', 'do $mig$\nbegin\n  if true then return; end if;   -- selftest: §3 short-circuited\n  if not has_function_privilege('],
];
const BODY = {
  hunt_ignored: {
    why: 'a hero out hunting hands its bag over from the field',
    find: "  v_s := public.hr_hunt_lock(v_uid, v_lo);\n  if v_s.id is not null then",
    repl: "  v_s := public.hr_hunt_lock(v_uid, v_lo);\n  if false then",
  },
  have_ignored: {
    why: 'the giver may give more than it holds (units made from nothing)',
    find: '  if coalesce(v_have, 0) < p_qty then',
    repl: '  if v_have is null then',
  },
  bag_ignored: {
    why: 'the taker opens a new stack past its bag size',
    find: '    if v_stacks >= v_to.bank_cap then',
    repl: '    if false then',
  },
  same_allowed: {
    why: 'a hero may give to itself (two ledger rows, no move)',
    find: "  if p_slot = p_to_slot then return",
    repl: "  if false then return",
  },
  replay_off: {
    why: 'a replayed key gives again',
    find: "  if v_cached is not null then return public.hr_state_of(v_uid, p_slot) || (v_cached - 'version' - 'to_version') || jsonb_build_object('replayed', true); end if;\n\n  if not public.hr_rpc_gate('bank_move')",
    repl: "\n  if not public.hr_rpc_gate('bank_move')",
  },
  envelope_dropped: {
    why: 'the give answers without the giver\'s envelope, so the client re-reads the whole hero (rule 11)',
    find: '  return public.hr_state_of(v_uid, p_slot) || v_cached;\nend $$;',
    repl: '  return v_cached;\nend $$;',
  },
  ledger_one_side: {
    why: 'only the giver is journaled: the taker\'s units arrive without a row',
    find: "    (v_uid, p_slot, 'bank', 'bank_give', p_item, -p_qty, jsonb_build_object('give', true, 'from_slot', p_slot, 'to_slot', p_to_slot, 'qty', p_qty)),\n    (v_uid, p_to_slot, 'bank', 'bank_take', p_item, p_qty, jsonb_build_object('give', true, 'from_slot', p_slot, 'to_slot', p_to_slot, 'qty', p_qty));",
    repl: "    (v_uid, p_slot, 'bank', 'bank_give', p_item, -p_qty, jsonb_build_object('give', true, 'from_slot', p_slot, 'to_slot', p_to_slot, 'qty', p_qty));",
  },
  taker_unbumped: {
    why: 'only the giver\'s version bumps: the taker\'s client never reconciles',
    find: 'where user_id = v_uid and slot in (p_slot, p_to_slot);',
    repl: 'where user_id = v_uid and slot = p_slot;',
  },
  gate_off: {
    why: 'the give takes no rate token',
    find: "  if not public.hr_rpc_gate('bank_move') then",
    repl: "  if false and not public.hr_rpc_gate('bank_move') then",
  },
  anon_granted: {
    why: 'anon may execute hr_item_give',
    find: 'grant  execute on function public.hr_item_give(integer, integer, text, bigint, uuid) to authenticated;',
    repl: 'grant  execute on function public.hr_item_give(integer, integer, text, bigint, uuid) to authenticated, anon;',
  },
};
const MUTATIONS = {};
for (const [id, m] of Object.entries(BODY)) MUTATIONS[id] = { ...m, also: GATE_BLIND };

const problems = [];
const ok = (cond, msg) => { if (!cond) problems.push(msg); };
const patchList = (mutate) => {
  if (!mutate) return [];
  const m = MUTATIONS[mutate];
  if (!m) { const e = new Error(`unknown mutation: ${mutate}`); e.harness = true; throw e; }
  return [[m.find, m.repl], ...(m.also || [])];
};
const migrationText = async (mutate) => {
  let sql = (await readFile(join(ROOT, 'supabase', 'migrations', MIG), 'utf8')).replace(/\r\n/g, '\n');
  for (const [find, repl] of patchList(mutate)) sql = sql.replace(find, () => repl);
  return sql;
};

async function run(mutate) {
  problems.length = 0;
  const { db } = await bootReplay({ patches: mutate ? new Map([[MIG, patchList(mutate)]]) : undefined, upTo: MIG });
  const q = async (sql, p) => (await db.query(sql, p)).rows;
  const one = async (sql, p) => (await q(sql, p))[0];
  const as = (uid) => q("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
  const uuid = async () => (await one('select gen_random_uuid() as i')).i;
  const tokens = async (uid) => Number((await one("select coalesce(sum(n), 0)::text t from public.hr_rate_counters where user_id = $1 and bucket = 'rpc:bank_move'", [uid])).t);
  const qty = async (u, slot, item) => Number((await one('select coalesce(sum(qty), 0)::text n from public.player_inventory where user_id = $1 and slot = $2 and item_id = $3', [u, slot, item])).n);
  const hasRow = async (u, slot, item) => (await one('select exists (select 1 from public.player_inventory where user_id = $1 and slot = $2 and item_id = $3) e', [u, slot, item])).e;
  const bags = async (u) => JSON.stringify(await q('select slot, item_id i, qty::text q from public.player_inventory where user_id = $1 order by slot, item_id', [u]));
  const bank = async (u) => JSON.stringify(await q('select item_id i, qty::text q from public.account_bank where user_id = $1 order by item_id', [u]));
  const ledgerMax = async (u) => (await one('select coalesce(max(id), 0)::text m from public.player_ledger where user_id = $1', [u])).m;
  const ledgerSince = async (u, since) => q('select slot, kind, intent, item_id, qty::text q, meta from public.player_ledger where user_id = $1 and id > $2 order by id', [u, since]);
  const version = async (u, slot) => Number((await one('select version::text v from public.player_state where user_id = $1 and slot = $2', [u, slot])).v);
  const keyHeld = async (u, key) => (await one('select exists (select 1 from public.player_intents where user_id = $1 and intent_id = $2) e', [u, key])).e;
  const give = async (u, from, to, item, n, key) => { await as(u); return (await one('select public.hr_item_give($1, $2, $3, $4::bigint, $5::uuid) v', [from, to, item, n, key || await uuid()])).v; };

  // One account with two heroes; a second account with one.
  const A = await uuid(), B = await uuid();
  for (const [u, slots] of [[A, [0, 1]], [B, [0]]]) {
    await q('insert into auth.users (id) values ($1)', [u]);
    await q("insert into public.hr_access_allowlist (user_id, note) values ($1, 'item-give test')", [u]);
    await as(u);
    for (const s of slots) {
      const v = (await one('select public.hr_create_character($1) v', [s])).v;
      ok(v && (v.ok === true || v.created === true), `setup: hr_create_character(${s}) answered ${JSON.stringify(v)}`);
    }
  }
  // A known stack to give: 10 of a catalogue item the taker does not hold.
  const item = (await one("select item_id from public.hr_items where item_id ~ '^[a-z0-9_]+$' and item_id not in (select item_id from public.player_inventory where user_id = $1) order by item_id limit 1", [A])).item_id;
  await q('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 10)', [A, item]);

  // G1 A GIVE.
  let l0 = await ledgerMax(A);
  const v0 = await version(A, 0), v1 = await version(A, 1);
  const bank0 = await bank(A);
  const t0 = await tokens(A);
  const key1 = await uuid();
  let v = await give(A, 0, 1, item, 4, key1);
  ok(v && v.ok === true && v.item === item && Number(v.qty) === 4 && v.to_slot === 1 && Number(v.version) === v0 + 1 && Number(v.to_version) === v1 + 1,
    `G1: a give answered ${JSON.stringify(v)} (wanted versions ${v0 + 1} / ${v1 + 1})`);
  /* RULE 11 (CLAUDE.md §6): the answer carries the giver's envelope, every key of hr_state_of at the new version */
  const env = (await one('select public.hr_state_of($1, 0) v', [A])).v;
  const envKeys = Object.keys(env || {});
  ok(envKeys.length > 2 && envKeys.every((k) => v && k in v) && Number(env.version) === v0 + 1,
    `G1: a give answered without the giver's envelope (missing ${envKeys.filter((k) => !(v && k in v)).slice(0, 6).join(', ')})`);
  ok(await qty(A, 0, item) === 6 && await qty(A, 1, item) === 4, `G1: the bags hold ${await qty(A, 0, item)} / ${await qty(A, 1, item)}, wanted 6 / 4`);
  const rows = await ledgerSince(A, l0);
  ok(rows.length === 2
    && rows.some((r) => r.slot === 0 && r.kind === 'bank' && r.intent === 'bank_give' && r.item_id === item && r.q === '-4' && r.meta.give === true && r.meta.to_slot === 1)
    && rows.some((r) => r.slot === 1 && r.kind === 'bank' && r.intent === 'bank_take' && r.item_id === item && r.q === '4' && r.meta.from_slot === 0),
    `G1: the journal wrote ${JSON.stringify(rows)}`);
  ok(await version(A, 0) === v0 + 1 && await version(A, 1) === v1 + 1, 'G1: the two versions did not each move one step');
  ok(await bank(A) === bank0, 'G1: the give touched Storage');

  // G7 ONE TOKEN (and G3 THE KEY: a replay counts none, moves nothing).
  ok(await tokens(A) === t0 + 1, `G7: a give counted ${await tokens(A) - t0} bank_move tokens, not 1`);
  const again = await give(A, 0, 1, item, 4, key1);
  ok(again && again.ok === true && again.replayed === true && again.item === v.item && Number(again.qty) === Number(v.qty) && again.to_slot === v.to_slot
    && envKeys.every((k) => k in again) && Number(again.version) === v0 + 1,
    `G3: a replayed key answered ${JSON.stringify(again).slice(0, 300)}, the first was ${JSON.stringify(v).slice(0, 300)}`);
  ok(await qty(A, 0, item) === 6 && await qty(A, 1, item) === 4 && (await ledgerSince(A, l0)).length === 2, 'G3: a replay moved something');
  ok(await tokens(A) === t0 + 1, 'G7: a replay counted a token');
  const mis = await give(A, 0, 1, item, 5, key1);
  ok(mis && mis.error === 'intent_mismatch', `G3: the key under another count answered ${JSON.stringify(mis)}`);

  // G2 THE WHOLE STACK, back onto an existing stack.
  v = await give(A, 1, 0, item, 4);
  ok(v && v.ok === true, `G2: giving the whole stack back answered ${JSON.stringify(v)}`);
  ok(!(await hasRow(A, 1, item)) && await qty(A, 0, item) === 10, `G2: after the whole stack: taker ${await qty(A, 0, item)}, giver row kept ${await hasRow(A, 1, item)}`);

  // G4 REFUSALS.
  const keyBad = await uuid();
  const before = await bags(A);
  l0 = await ledgerMax(A);
  const bad = [
    [[0, 0, item, 1], 'same_hero'],
    [[0, 6, item, 1], 'bad_slot'],
    [[-1, 1, item, 1], 'bad_slot'],
    [[0, 1, item, 0], 'bad_qty'],
    [[0, 1, item, 1000001], 'qty_clamp'],
    [[0, 1, 'no_such_item_zz', 1], 'unknown_item'],
    [[0, 1, item, 11], 'insufficient_item'],
    [[0, 2, item, 1], 'no_target'],
  ];
  for (const [[f, t, i, n], code] of bad) {
    v = await give(A, f, t, i, n, keyBad);
    ok(v && v.error === code, `G4: give(${f}, ${t}, ${i}, ${n}) answered ${JSON.stringify(v)} (wanted ${code})`);
    if (code === 'unknown_item') ok(v && v.item_id === 'no_such_item_zz', `G4: the unknown id was not named: ${JSON.stringify(v)}`);
    if (code === 'insufficient_item') ok(v && Number(v.have) === 10 && Number(v.need) === 11, `G4: insufficient_item did not say have/need: ${JSON.stringify(v)}`);
  }
  ok(await bags(A) === before && await ledgerMax(A) === l0 && !(await keyHeld(A, keyBad)), 'G4: a refusal moved something, wrote a row or kept the key');

  // G5 A HUNTING HERO, giver and taker.
  for (const slot of [0, 1]) {
    const inst = await uuid();
    await q("insert into public.hunt_instances (id, hunt_id) values ($1, 'mill_cellar')", [inst]);
    await q("insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id) values ($1, $2, 'mill_cellar', now(), now(), now(), $3)", [A, slot, inst]);
    v = await give(A, 0, 1, item, 1);
    ok(v && v.error === 'hunt_open' && v.hunt === 'mill_cellar' && v.slot === slot, `G5: a give with hero ${slot} hunting answered ${JSON.stringify(v)}`);
    ok(await bags(A) === before, `G5: a give with hero ${slot} hunting moved something`);
    await q('delete from public.hunt_sessions where user_id = $1 and instance_id = $2', [A, inst]);
    await q('delete from public.hunt_instances where id = $1', [inst]);
  }

  // G6 A FULL BAG: a new stack refused, an existing stack still lands.
  const held = Number((await one('select count(*)::text c from public.player_inventory where user_id = $1 and slot = 1', [A])).c);
  const cap0 = (await one('select bank_cap::text c from public.player_state where user_id = $1 and slot = 1', [A])).c;
  await q('update public.player_state set bank_cap = $2 where user_id = $1 and slot = 1', [A, held]);
  v = await give(A, 0, 1, item, 1);
  ok(v && v.error === 'bag_full' && Number(v.cap) === held, `G6: a new stack into a full bag answered ${JSON.stringify(v)}`);
  ok(await bags(A) === before, 'G6: the refused give moved something');
  const onto = (await one('select item_id from public.player_inventory where user_id = $1 and slot = 1 order by item_id limit 1', [A]))?.item_id;
  if (onto) {
    await q('insert into public.player_inventory as pi (user_id, slot, item_id, qty) values ($1, 0, $2, 1) on conflict (user_id, slot, item_id) do update set qty = pi.qty + 1', [A, onto]);
    v = await give(A, 0, 1, onto, 1);
    ok(v && v.ok === true, `G6: a give onto a stack the full bag already holds answered ${JSON.stringify(v)}`);
  } else ok(false, 'G6: setup: the taker holds no stack to add onto');
  await q('update public.player_state set bank_cap = $2 where user_id = $1 and slot = 1', [A, cap0]);

  // G8 ONE ACCOUNT ONLY.
  const aBags = await bags(A);
  v = await give(B, 0, 1, item, 1);
  ok(v && v.error === 'no_target', `G8: another account giving to its own empty slot 1 answered ${JSON.stringify(v)}`);
  ok(await bags(A) === aBags, 'G8: another account\'s call moved this account\'s items');

  // G9 THE ACL.
  const priv = async (role) => (await one(`select has_function_privilege('${role}','public.hr_item_give(integer,integer,text,bigint,uuid)','execute') e`)).e;
  ok(await priv('authenticated') && !(await priv('anon')) && !(await priv('service_role')), 'G9: hr_item_give is not authenticated-only');
  if ((await one("select exists (select 1 from pg_roles where rolname = 'hr_engine') e")).e) ok(!(await priv('hr_engine')), 'G9: hr_engine reaches hr_item_give');
  ok(Number((await one("select count(*)::text c from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_item_give' and identity_args = 'p_slot integer, p_to_slot integer, p_item text, p_qty bigint, p_idem uuid'")).c) === 1, 'G9: hr_item_give is not on hr_client_rpc_baseline');
  const src = (await one("select prosrc from pg_proc where oid = to_regprocedure('public.hr_item_give(integer,integer,text,bigint,uuid)')")).prosrc;
  ok(/hr_rpc_gate\('bank_move'\)/.test(src), 'G9: hr_item_give names no rate gate (A9)');

  // G10 RE-APPLY IS A NO-OP.
  await as('');
  const fp = JSON.stringify(await inventory(db));
  const baseline = () => q('select proname, identity_args, grantee, note from public.hr_client_rpc_baseline order by 1, 2, 3');
  const baseRows = JSON.stringify(await baseline());
  await db.exec(await migrationText(mutate));
  ok(JSON.stringify(await inventory(db)) === fp, 'G10: a second apply changed the schema fingerprint');
  ok(JSON.stringify(await baseline()) === baseRows, 'G10: a second apply changed the baseline rows');
  await db.close?.();
  return [...problems];
}

const argv = process.argv.slice(2);
try {
  if (argv.includes('--list')) { for (const [id, m] of Object.entries(MUTATIONS)) console.log(`${id}\n    ${m.why}`); process.exit(0); }
  const only = argv.find((a) => a.startsWith('--mutate='));
  if (argv.includes('--selftest') || only) {
    const ids = only ? [only.slice('--mutate='.length)] : Object.keys(MUTATIONS);
    let slipped = 0;
    for (const id of ids) {
      let caught;
      try { const p = await run(id); caught = p.length ? p[0] : null; }
      catch (e) { if (e.harness) throw e; caught = 'refused at apply: ' + String(e.message).split('\n')[0].slice(0, 160); }
      if (caught) console.log(`  CAUGHT  ${id}: ${caught}`);
      else { slipped++; console.log(`  SLIPPED ${id}: ${MUTATIONS[id].why}`); }
    }
    console.log(slipped ? `item-give --selftest: ${slipped} mutation(s) SLIPPED` : `item-give --selftest: all ${ids.length} mutations caught`);
    process.exit(slipped ? 1 : 0);
  }
  const p = await run(null);
  if (p.length) { console.log('item-give: RED\n  ' + p.join('\n  ')); process.exit(1); }
  console.log('item-give: a stack moves between two of one account\'s heroes in one call (G1-G10 green): two ledger rows, both versions, one key, one token, named refusals, hunting heroes and full bags refused, one account only, ACL closed, re-apply a no-op');
  process.exit(0);
} catch (e) {
  console.error(`item-give: HARNESS ERROR — ${e.message}`);
  process.exit(2);
}
