#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hearth-storage.mjs — THE ONE TOWN RUN LEFT DRAWS ON THE BAG, THEN THE ACCOUNT'S STORAGE: ITS RACE, ITS KEY, A FULL BAG, ITS LOCK ORDER
//   (lane/bench-cut-guards; supabase/migrations/1079-one-town-work-cut.sql. tests/skills-from-storage.mjs SS-3, SS-5, SS-6 and SS-9 judge the
//   hr_apply and the farm verbs of an EARLIER file (`upTo`) on a bench the cut removes: these are those cases on the installed bodies.)
//
//   node tests/hearth-storage.mjs            the guard (the whole replayed chain, the shipped edge verb set-activity.js as hr_engine)
//   node tests/hearth-storage.mjs --mutate   the proof: each planted defect turns the guard red
//
// mutant-anchors: supabase/functions/hr-accrue/envelope.js src/session/item-sections.js
//   (the JS mutants patch a temporary copy of the edge, and of the client for HS-COUNT's; the SQL mutants are planted in live bodies read
//   from the replayed chain)
//
// ci-step: db-replay-17 | Hearth fuel from Storage - the race and its key, a full bag spends nothing, the depot before the purse
// ci-run: node tests/hearth-storage.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hearth-storage.mjs --mutate
//
//   HS-RACE   (SS-3's) a run of 3 from Storage only, through the real edge; another hero of the account withdraws between the engine's read
//             and its apply: refused insufficient_item with the server's counts, nothing moves, THE KEY IS FREE, the next stop re-reads and
//             pays what is left; a shortfall of any other line is the hero's own and keeps its key
//   HS-FULL   (SS-6's) a window that needs a new stack in a bag at its cap is refused bank_full and the fuel it took from Storage is back;
//             a bag over its cap may still burn, and a window that frees a stack may fill it
//   HS-ORDER  (SS-9's) the depot key before the purse, hero -> farm -> seed, hero -> farm -> plot -> day's sum -> company row, read from the
//             installed bodies; (SS-5's) a harvest-and-replant with a Storage seed buys nothing
//   HS-COUNT  (SS-4's bag half) the client's held count (item-sections.js heldOf, the Work window's job inputs) is the bag PLUS Storage,
//             read by the real client reader off the server's own envelope: one in the bag and five in Storage read 6
// THE FUEL RUN THIS GUARD DRIVES LEFT THE GAME with the old Inner Flame skill (lane/cloud-retire-flame-skill, 2026-12-05): hr_apply's
// Storage take is inert machinery until its own retirement, so the run's rows are the fixture's (tests/_fuel-runs.mjs), planted in the
// replayed catalogue and the loaded edge. The bag's "Burn all" left with it (bury_bag_only retired; HS-COUNT reads heldOf).
// (skills-from-storage.mjs is retired with the bench: its other cases are OTW-TAKE (any line), farm-company FC-PLANT (the seed) and
//   hunt-sessions-settle RESUME (the resume, Storage only); its Work window and the engine's bag-full stop left with the bench.)
// Exit: 0 green · 1 a red arm or a missed mutant · 2 harness.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// TRUE CONCURRENCY: PGlite is one backend, so HS-RACE interleaves the statements and HS-ORDER pins the order.
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bootReplay, ROOT } from './schema-replay.mjs';
import { plantFuelRuns, plantEdgeDir } from './_fuel-runs.mjs';
import { isMain } from './_is-main.mjs';
import { caseMiss, caseVerdict } from './_mutant-verdict.mjs';

const FN = 'supabase/functions/hr-accrue';
const idem = () => crypto.randomUUID();
const APPLY = 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)';
const SQL_MUTANTS = {
  key_kept: { why: 'a Storage shortfall keeps its key: the re-derived key replays the refusal for a day', fn: APPLY,
    find: "          or (v_out->>'error' = 'insufficient_item' and v_out ? 'storage')) then", repl: '          or false) then' },
  key_freed_for_all: { why: 'every shortfall frees its key: one key is an endless retry against a moving bag', fn: APPLY,
    find: "          or (v_out->>'error' = 'insufficient_item' and v_out ? 'storage')) then", repl: "          or v_out->>'error' = 'insufficient_item') then" },
  bag_only: { why: 'the hearth run\'s fuel comes from the bag only', fn: APPLY,
    find: 'v_skill_take := public.hr_materials_take(v_uid, v_slot, v_skill_cost, true);', repl: 'v_skill_take := public.hr_materials_take(v_uid, v_slot, v_skill_cost, false);' },
  double_debit: { why: 'the item loop debits the fuel the take already paid', fn: APPLY, find: '        if v_skill_cost ? k then continue; end if;\n', repl: '' },
  /* the cap's line as 2580-hunt-loot-to-storage.sql left it: a hunt settle alone may pass it, up to Storage's room */
  no_bag_cap: { why: 'a full bag takes a new stack', fn: APPLY,
    find: 'v_stacks > v_st.bank_cap and v_stacks > v_stacks_before\n         and (coalesce(', repl: 'false\n         and (coalesce(' },
  over_cap_stuck: { why: 'a bag over its cap can do nothing, not even burn', fn: APPLY,
    find: 'v_stacks > v_st.bank_cap and v_stacks > v_stacks_before\n         and (coalesce(', repl: 'v_stacks > v_st.bank_cap\n         and (coalesce(' },
  cap_counted_late: { why: 'the bag is counted after the take: a window that empties a stack and opens one is refused as growth', fn: APPLY,
    find: "    if (p_delta ? 'items') or (p_delta ? 'equip') then\n      select count(*) into v_stacks from", repl: "    select count(*) into v_stacks_before from public.player_inventory where user_id = v_uid and slot = v_slot and not (coalesce(p_delta->'items', '{}'::jsonb) ? item_id);\n    if (p_delta ? 'items') or (p_delta ? 'equip') then\n      select count(*) into v_stacks from" },
  after_purse: { why: 'hr_apply takes the fuel AFTER the purse (the depot key locked after the purse)', plant: plantAfterPurse },
  replant_buys: { why: 'harvest-and-replant buys a seed while one sits in Storage', fn: 'public.hr_farm_harvest_replant(integer,integer,uuid)',
    find: '         + coalesce((select qty from public.account_bank where user_id = v_uid and item_id = v_seed), 0)\n', repl: '' },
};
const JS_MUTANTS = {
  engine_bag_only: { why: 'the engine prices the run against the bag only: it makes nothing from Storage', file: FN + '/envelope.js',
    find: "  return from && from.includes('storage') && bank && typeof bank === 'object' && !Array.isArray(bank) ? bank : null;", repl: '  return null;' },
  /* the client's half (skills-from-storage.mjs SS-4's, moved here when the bench left): `client` copies the whole client tree */
  client_bag_only: { why: 'the client counts the bag only: a job input reads less than the server takes', file: 'src/session/item-sections.js', client: true,
    find: '  if (drawsOnStorage(cs)) for (const r of bankOf(cs) || []) out[r.id] = (out[r.id] || 0) + r.qty;\n', repl: '' },
  /* (bury_bag_only retired with the bag's "Burn all": lane/cloud-retire-flame-skill) */
};
const ALL = [...Object.keys(SQL_MUTANTS), ...Object.keys(JS_MUTANTS)];
/* the arm each mutant must turn red */
const RULE = { key_kept: 'HS-RACE', key_freed_for_all: 'HS-RACE', bag_only: 'HS-RACE', double_debit: 'HS-RACE', engine_bag_only: 'HS-RACE',
  no_bag_cap: 'HS-FULL', over_cap_stuck: 'HS-FULL', cap_counted_late: 'HS-FULL', after_purse: 'HS-ORDER', replant_buys: 'HS-ORDER',
  client_bag_only: 'HS-COUNT' };

/* The edge, copied with the planted file: the working tree is never touched, and each copy is a fresh module graph. */
const TEMP = [];
function tempEdge(m) {
  const dir = mkdtempSync(join(tmpdir(), 'hr-hearth-'));
  TEMP.push(dir);
  /* a client mutant's readers import the shell and the session: the whole client tree */
  for (const d of m.client ? ['src', FN] : ['src/core', 'src/data', FN]) cpSync(join(ROOT, d), join(dir, d), { recursive: true });
  if (!m.client) cpSync(join(ROOT, 'src/build-info.js'), join(dir, 'src/build-info.js'));
  const src = readFileSync(join(dir, m.file), 'utf8').replace(/\r\n/g, '\n');
  if (src.split(m.find).length !== 2) throw Object.assign(new Error('HARNESS: anchor not found once in ' + m.file), { harness: true });
  writeFileSync(join(dir, m.file), src.replace(m.find, () => m.repl));
  return dir;
}

/* The installed bodies, on the hearth's fuel run, through the shipped edge. One account, two heroes. */
async function play(mutant) {
  const problems = [];
  const ok = (cond, msg) => { if (!cond) problems.push(msg); };
  const harness = (msg) => { const e = new Error('HARNESS: ' + msg); e.harness = true; return e; };
  const { db } = await bootReplay();
  try {
    await plantFuelRuns(db);
    const m = mutant && SQL_MUTANTS[mutant];
    const base = mutant && JS_MUTANTS[mutant] ? tempEdge(JS_MUTANTS[mutant]) : ROOT;
    await plantEdgeDir(join(base, FN));
    if (m && m.plant) await m.plant(db);
    else if (m) {
      const def = (await db.query('select pg_get_functiondef($1::regprocedure) d', [m.fn])).rows[0].d.replace(/\r/g, '');
      if (def.split(m.find).length !== 2) throw harness(`${mutant}: anchor found ${def.split(m.find).length - 1} times in ${m.fn}`);
      await db.exec(def.replace(m.find, () => m.repl));
    }
    const SA = await import(pathToFileURL(join(base, 'supabase/functions/hr-accrue/set-activity.js')).href);
    const q = async (sql, p) => (await db.query(sql, p)).rows;
    const one = async (sql, p) => { const r = (await q(sql, p))[0]; return r ? Object.values(r)[0] : undefined; };
    const gate = () => q('delete from public.hr_rate_counters');
    const as = async (uid, sql, params) => {
      await gate();
      await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
      await db.exec('set role authenticated');
      try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
      finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)"); }
    };
    const engineExec = (before) => { let pending = before || null; return async (text, params) => {
      if (pending && /hr_apply\(/.test(text)) { const f = pending; pending = null; await f(); }
      await db.exec('set role hr_engine');
      try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); }
    }; };
    const setAct = (user, slot, activity, before) => SA.runSetActivity({ exec: engineExec(before), user, slot, intentId: idem(), activity });
    const bag = async (u, s, item) => Number(await one('select coalesce((select qty from public.player_inventory where user_id=$1 and slot=$2 and item_id=$3), 0)::text', [u, s, item]));
    const sto = async (u, item) => Number(await one('select coalesce((select qty from public.account_bank where user_id=$1 and item_id=$2), 0)::text', [u, item]));
    const put = async (u, item, b, st) => {
      await q('delete from public.player_inventory where user_id = $1 and item_id = $2', [u, item]);
      await q('delete from public.account_bank where user_id = $1 and item_id = $2', [u, item]);
      if (b > 0) await q('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3)', [u, item, b]);
      if (st > 0) await q('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3)', [u, item, st]);
    };
    /* the first hearth run a new hero may start, its one fuel, and an item it does not burn */
    const RUN = await one(`select a.activity_id from public.hr_activities a where a.kind = 'artisan' and public.hr_hearth_fuel_of(a.activity_id) is not null
      and coalesce(a.req_lv, 1) <= 1 order by a.activity_id limit 1`);
    const IN = RUN && await one('select public.hr_hearth_fuel_of($1)', [RUN]);
    const OTHER = await one("select i.item_id from public.hr_items i where i.item_id <> $1 and not exists (select 1 from public.hr_hearthfind_items h where h.item_id = i.item_id) and public.hr_hearth_fuel_of('fuel_' || i.item_id) is null order by i.item_id limit 1", [IN]);
    const crop = (await q("select c.crop_id, c.seed_item from public.hr_crops c join public.hr_crop_plot_tier t using (crop_id) where c.req_lv <= 1 and not c.regrows and t.plot_tier <= 1 order by c.crop_id limit 1"))[0];
    if (!RUN || !IN || !OTHER || !crop) throw harness('no level-1 hearth run, other item or first crop: ' + JSON.stringify([RUN, IN, OTHER, crop]));
    const A = await one('select gen_random_uuid()::text');
    await q('insert into auth.users (id) values ($1)', [A]);
    await q("insert into public.hr_access_allowlist (user_id, note) values ($1, 'hearth-storage') on conflict (user_id) do nothing", [A]);
    for (const s of [0, 1]) {
      const c = await as(A, 'select public.hr_create_character($1)', [s]);
      if (!c || c.ok !== true) throw harness('hr_create_character refused: ' + JSON.stringify(c));
      const nm = await as(A, 'select public.hr_character_name_set($1, $2, $3::uuid)', [s, 'Hst ' + 'ab'[s] + 'ilver', idem()]);
      if (!nm || nm.ok !== true) throw harness('naming refused: ' + JSON.stringify(nm));
    }
    const ver = () => one('select version::text from public.player_state where user_id = $1 and slot = 0', [A]);
    const rows = () => one('select count(*)::int from public.player_ledger where user_id = $1', [A]);
    const pointer = (kind, id) => q("update public.player_state set active_kind = $2, active_id = $3, active_since = now() - interval '2 minutes', accrued_to = now() - interval '2 minutes', work_day = null, work_ms = 0 where user_id = $1 and slot = 0", [A, kind, id]);
    const window = async (items, key) => { await gate();
      const [row] = await engineExec()('select public.hr_apply($1::uuid, 0, $2::bigint, $3::uuid, $4::text::jsonb) as res',
        [A, await ver(), key || idem(), JSON.stringify({ accrued_to: new Date().toISOString(), items, journal: { kind: 'craft', intent: 'accrue' } })]);
      return row && row.res; };
    const brief = (x) => String(JSON.stringify(x && (x.error ? { ...x, state: undefined } : { ok: x.ok, replayed: x.replayed }))).slice(0, 220);

    // ── HS-RACE ── the race, through the real edge verb: start, time passes, the sibling withdraws under the stop's settle
    {
      await put(A, IN, 0, 3);
      await gate();
      const s0 = await setAct(A, 0, { kind: 'artisan', id: RUN, count: 3 });
      if (s0.status !== 200) throw harness('the hearth run did not start: ' + JSON.stringify(s0.body).slice(0, 200));
      await q("update public.player_state set active_since = now() - interval '30 minutes', accrued_to = now() - interval '30 minutes' where user_id = $1 and slot = 0", [A]);
      const v0 = await ver(), n0 = await rows();
      const withdraw = async () => { const w = await as(A, 'select public.hr_bank_move($1, $2, $3, $4, $5::uuid)', [1, IN, 1, 'withdraw', idem()]);
        if (!w || w.ok !== true) throw harness('the sibling could not withdraw: ' + JSON.stringify(w)); };
      let banked = 0;
      const r = await setAct(A, 0, { kind: 'idle' }, async () => { await withdraw(); banked = await rows() - n0; });
      const det = r.body && r.body.detail && typeof r.body.detail === 'object' ? r.body.detail : (r.body || {});
      ok(r.status === 409 && r.body.stage === 'collect' && det.error === 'insufficient_item', 'HS-RACE the stale settle answered ' + r.status + ' ' + JSON.stringify(det).slice(0, 240));
      ok(det.item_id === IN && Number(det.need) === 3 && Number(det.bag) === 0 && Number(det.storage) === 2 && Number(det.have) === 2,
        'HS-RACE the refusal does not state the server\'s counts (have 2 = bag 0 + Storage 2, need 3): ' + JSON.stringify(det).slice(0, 200));
      ok(await sto(A, IN) === 2 && await bag(A, 0, IN) === 0 && await ver() === v0 && await rows() === n0 + banked,
        `HS-RACE a refused settle moved something: Storage ${await sto(A, IN)}, bag ${await bag(A, 0, IN)}, version ${v0} -> ${await ver()}, rows +${await rows() - n0 - banked}`);
      ok(await one("select count(*)::int from public.player_intents where user_id = $1 and result->>'error' = 'insufficient_item'", [A]) === 0, 'HS-RACE the refusal is stored under the accrue key: the next settle replays it for a day');
      const p = (await q('select active_kind from public.player_state where user_id = $1 and slot = 0', [A]))[0];
      await gate();
      const r2 = p.active_kind === 'artisan' ? await setAct(A, 0, { kind: 'idle' }) : { status: 0, body: 'the run is already over' };
      ok(r2.status === 200 && await sto(A, IN) === 0 && await bag(A, 0, IN) === 0 && await bag(A, 1, IN) === 1, 'HS-RACE the next stop answered ' + r2.status + ' ' + JSON.stringify(r2.body).slice(0, 160) + `, Storage ${await sto(A, IN)}, sibling ${await bag(A, 1, IN)}`);
      /* THE SAME KEY, once the Storage it counted is back: a first run, paid once */
      await put(A, IN, 1, 1); await pointer('artisan', RUN);
      const k = idem();
      const a = await window({ [IN]: -4 }, k);
      await put(A, IN, 1, 5); await pointer('artisan', RUN);
      const b = await window({ [IN]: -4 }, k);
      ok(a && a.error === 'insufficient_item' && 'storage' in a && b && b.ok === true && !b.replayed && await bag(A, 0, IN) === 0 && await sto(A, IN) === 2,
        'HS-RACE the same key after a Storage shortfall answered ' + brief(a) + ' then ' + brief(b) + `, bag ${await bag(A, 0, IN)}, Storage ${await sto(A, IN)}`);
      await pointer('artisan', RUN);
      const c = await window({ [IN]: -4 }, k);
      ok(c && c.ok === true && c.replayed === true && await sto(A, IN) === 2, 'HS-RACE the paid key pressed again answered ' + brief(c) + ', Storage ' + await sto(A, IN));
      /* any OTHER line's shortfall is a fact about the hero's own bag: its key keeps the answer */
      await put(A, OTHER, 1, 9); await pointer('artisan', RUN);
      const k2 = idem();
      const d = await window({ [OTHER]: -2 }, k2);
      await put(A, OTHER, 5, 9); await pointer('artisan', RUN);
      const e = await window({ [OTHER]: -2 }, k2);
      ok(d && d.error === 'insufficient_item' && !('storage' in d) && e && e.error === 'insufficient_item' && e.replayed === true && await bag(A, 0, OTHER) === 5 && await sto(A, OTHER) === 9,
        'HS-RACE another line\'s shortfall answered ' + brief(d) + ' then ' + brief(e) + `, bag ${await bag(A, 0, OTHER)}, Storage ${await sto(A, OTHER)}`);
      await put(A, OTHER, 0, 0);
    }

    // ── HS-FULL ── a full bag: nothing is spent, not even from Storage; over its cap it may still burn
    {
      await put(A, IN, 0, 5); await put(A, OTHER, 0, 0); await pointer('artisan', RUN);
      const cap0 = await one('select bank_cap::text from public.player_state where user_id = $1 and slot = 0', [A]);
      const stacks = async () => Number(await one('select count(*)::text from public.player_inventory where user_id = $1 and slot = 0', [A]));
      const capTo = (n) => q('update public.player_state set bank_cap = $2 where user_id = $1 and slot = 0', [A, n]);
      const n = await stacks();
      if (n < 2) throw harness('the hero holds ' + n + ' stacks; a full and an over-full bag need two');
      await capTo(n);
      const v0 = await ver(), l0 = await rows();
      const r = await window({ [IN]: -2, [OTHER]: 1 });
      ok(r && r.error === 'bank_full' && Number(r.stacks) === n + 1 && Number(r.cap) === n, 'HS-FULL a window that needs a new stack in a full bag answered ' + brief(r));
      ok(await sto(A, IN) === 5 && await bag(A, 0, OTHER) === 0 && await ver() === v0 && await rows() === l0, `HS-FULL the refused window moved something: Storage ${await sto(A, IN)}, ${OTHER} ${await bag(A, 0, OTHER)}, version ${v0} -> ${await ver()}`);
      /* the bag's last fuel burned as the new stack opens: no bigger, so it lands */
      await put(A, IN, 1, 5); await capTo(await stacks()); await pointer('artisan', RUN);
      const f = await window({ [IN]: -1, [OTHER]: 1 });
      ok(f && f.ok === true && await bag(A, 0, IN) === 0 && await bag(A, 0, OTHER) === 1 && await sto(A, IN) === 5, 'HS-FULL a window that frees a stack and fills it answered ' + brief(f));
      /* OVER THE CAP: burning shrinks or holds it; a new stack is refused */
      await put(A, OTHER, 0, 0); await put(A, IN, 1, 5); await capTo(await stacks() - 1); await pointer('artisan', RUN);
      const g = await window({ [IN]: -3 });
      ok(g && g.ok === true && await bag(A, 0, IN) === 0 && await sto(A, IN) === 3, 'HS-FULL a bag over its cap cannot burn: ' + brief(g) + ', Storage ' + await sto(A, IN));
      await put(A, IN, 2, 5); await pointer('artisan', RUN);
      const h = await window({ [IN]: -1 });
      ok(h && h.ok === true, 'HS-FULL an over-cap bag that holds its size was refused: ' + brief(h));
      await pointer('artisan', RUN);
      const i = await window({ [IN]: -1, [OTHER]: 1 });
      ok(i && (i.error === 'bank_full' || (i.ok === true && await bag(A, 0, IN) === 0)), 'HS-FULL an over-cap bag grew: ' + brief(i));
      await capTo(Number(cap0)); await pointer('idle', null);
    }

    // ── HS-ORDER ── the lock order in the installed bodies; a replant from a Storage seed buys nothing
    {
      const src = async (sig) => (await one("select regexp_replace(prosrc, '--[^' || chr(10) || ']*', '', 'g') from pg_proc where oid = $1::regprocedure", [sig])) || '';
      const ap = await src(APPLY);
      const iTake = ap.indexOf('public.hr_materials_take(v_uid, v_slot, v_skill_cost, true)'), iPurse = ap.indexOf('public.hr_purse_move(');
      ok(iTake > 0 && iPurse > iTake, `HS-ORDER hr_apply takes the fuel at ${iTake}, the purse at ${iPurse}: the depot key must come first`);
      const pl = await src('public.hr_farm_plant(integer,integer,text,uuid)');
      const p1 = pl.indexOf("hashtextextended(v_uid::text || ':' || p_slot::text, 0)"), p2 = pl.indexOf('public.hr_farm_lock(v_uid)'), p3 = pl.indexOf('public.hr_materials_take(');
      ok(p1 > 0 && p2 > p1 && p3 > p2, `HS-ORDER hr_farm_plant order hero ${p1} -> farm ${p2} -> materials ${p3}`);
      const hv = await src('public.hr_farm_harvest(integer,integer,uuid)');
      const h1 = hv.indexOf('for update'), h2 = hv.indexOf('public.hr_farm_lock(v_uid)'), h3 = hv.indexOf('from public.account_farm_plots'), h4 = hv.indexOf('from public.player_ledger l'), h5 = hv.indexOf('insert into public.company_trade_xp');
      ok(h1 > 0 && h2 > h1 && h3 > h2 && h4 > h3 && h5 > h4, `HS-ORDER hr_farm_harvest order hero ${h1} -> farm ${h2} -> plot ${h3} -> the day's sum ${h4} -> the company's row ${h5}`);
      await put(A, crop.seed_item, 0, 1);
      await q("insert into public.account_wallet as w (user_id, gold) values ($1, 1000000) on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now()", [A]);
      await q('delete from public.account_farm_plots where user_id = $1', [A]);
      await q("insert into public.account_farm_plots (user_id, plot_idx, crop_id, planted_at, waterings, regrow_count, planted_by) values ($1, 0, $2, now() - interval '2000 hours', '{}', 0, 0)", [A, crop.crop_id]);
      await q('update public.player_state set accrued_to = now() where user_id = $1', [A]);
      const h = await as(A, 'select public.hr_farm_harvest_replant(0, 0, $1::uuid)', [idem()]);
      ok(h && h.ok === true && h.replant && h.replant.ok === true && Number(h.replant.bought) === 0 && await sto(A, crop.seed_item) === 0
        && Number(await one('select gold::text from public.account_wallet where user_id = $1', [A])) === 1000000, 'HS-ORDER harvest-and-replant with a Storage seed answered ' + String(JSON.stringify(h)).slice(0, 240));
    }

    // ── HS-COUNT ── the client's held count is the bag plus Storage: the real client reader over the server's own envelope
    {
      /* the client tree: the plant's own copy for a client mutant, the repo's for every other (an edge copy holds no client) */
      const cbase = mutant && JS_MUTANTS[mutant] && JS_MUTANTS[mutant].client ? base : ROOT;
      const IS = await import(pathToFileURL(join(cbase, 'src/session/item-sections.js')).href);
      await put(A, IN, 1, 5); await pointer('idle', null);
      const env = await one('select public.hr_state_of($1::uuid, 0)', [A]);
      const cs = { read: (k) => (env ? env[k] : undefined) };
      ok(IS.drawsOnStorage(cs) === true, 'HS-COUNT CONTROL: the envelope does not say town work draws on Storage: ' + JSON.stringify(env && env.skill_inputs));
      const n = IS.heldOf(cs)[IN];
      ok(n === 6, `HS-COUNT the client holds ${n} ${IN} (1 in the bag, 5 in Storage: want 6)`);
      await put(A, IN, 0, 0);
    }
  } finally { try { await db.close(); } catch { /* the replay owns its lifetime */ } }
  return problems;
}

/* after_purse: the installed hr_apply with its Storage take moved AFTER the GOLD block, the defect a restatement could make. */
async function plantAfterPurse(db) {
  let def = (await db.query("select pg_get_functiondef('public.hr_apply(uuid,integer,bigint,uuid,jsonb)'::regprocedure) d")).rows[0].d.replace(/\r/g, '');
  const start = def.indexOf('    -- ── SKILLS-FROM-STORAGE (2027-01-24-skills-from-storage.sql; Tyler 2026-10-25, a universal truth) ──');
  const gold = def.indexOf('    -- ── GOLD ─');
  const gems = def.indexOf('    -- ── GEMS (review S5)');
  if (start < 0 || gold < start || gems < gold) { const e = new Error('HARNESS: apply_after_purse cannot find the block'); e.harness = true; throw e; }
  const block = def.slice(start, gold);
  def = def.slice(0, start) + def.slice(gold, gems) + block + def.slice(gems);
  await db.exec(def);
}

async function main() {
  try {
    if (!process.argv.includes('--mutate')) {
      const p = await play(null);
      for (const x of p) console.log('  ✗ ' + x);
      console.log(p.length ? `hearth-storage: ${p.length} RED` : 'hearth-storage: green — HS-RACE, HS-FULL, HS-ORDER, HS-COUNT');
      return p.length ? 1 : 0;
    }
    const clean = await play(null);
    if (clean.length) { for (const x of clean) console.log('  ✗ clean control RED: ' + x); return 1; }
    let bad = 0;
    for (const id of ALL) {
      /* caught only by the arm that names the rule: a throw, or another arm's red, is no catch (tests/_mutant-verdict.mjs) */
      const rule = RULE[id];
      const v = await caseVerdict(async () => (await play(id)).filter((x) => x.startsWith(rule + ' ')), rule);
      const miss = caseMiss(id + ': ' + (SQL_MUTANTS[id] || JS_MUTANTS[id]).why, rule, v);
      console.log(miss ? '  ✗ ' + miss : '  ✓ ' + rule + ' goes red on ' + id + ': ' + v.why.slice(0, 150));
      bad += miss ? 1 : 0;
    }
    console.log(bad ? `hearth-storage --mutate: ${bad} escaped` : `hearth-storage --mutate: ${ALL.length}/${ALL.length} mutants caught`);
    return bad ? 1 : 0;
  } finally { for (const d of TEMP) rmSync(d, { recursive: true, force: true }); }
}

if (isMain(import.meta.url)) main().then((c) => process.exit(c), (e) => { console.error(e && e.harness ? 'hearth-storage: HARNESS ' + e.message : e); process.exit(2); });
