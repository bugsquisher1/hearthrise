#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/one-town-work-cut.mjs — THE BENCH CUT'S SERVER HALF, EXECUTED AT THE CHAIN END
//   (lane/bench-cut-server; supabase/migrations/1079-one-town-work-cut.sql; docs/design/redesign/09-crafting.md 4.12 and 4.17).
//
//   node tests/one-town-work-cut.mjs            the guard (the whole replayed chain; OTW-IN-ORDER-SKILLS waits for the proof)
//   node tests/one-town-work-cut.mjs --mutate   the proof: each planted defect turns its arm red
//
// mutant-anchors: none — a mutant is planted in a live body (pg_get_functiondef) or in 1079's own block text, in memory
//
// ci-step: economy-selftests-2 | Bench cut - the hearth's Storage take, nothing of a player's goods deleted, the old trades journalled, the switch lit last
// ci-run: node tests/one-town-work-cut.mjs
// ci-run: node tools/mutant-gate.mjs node tests/one-town-work-cut.mjs --mutate
//
//   OTW-TAKE      hr_apply's craft window (as hr_engine): a hearth run's fuel leaves the bag, then Storage; any other spent line, and a
//                 cut bench's input, leaves the bag only and is refused from Storage with nothing moved; `bench_tax` is no delta key
//   OTW-GOLD      A TOWN WINDOW MOVES NO GOLD (town_window_gold, 2027-02-19-bench-tax.sql's refusal by its own name). Window open (hr_apply
//                 as hr_engine) and browser closed (hr_tick_settle): a credit or a debit on a hearth, gather, idle or sessionless combat
//                 window, or the crew's, under any journal kind, moves nothing and frees its key; the hunt settle's coin, a claim and a
//                 job's fee still move, and a craft row's gold files as town_work, never as the tax that is gone
//   OTW-RETRY     every forward file before 1079 whose sidecar is STAGED or APPLIED (a release retry or a re-run reaches either) that
//                 restates, patches or reads what 1079 restated or dropped, applied ALONE at the chain end: it refuses, or each of 1079's
//                 bodies (and the work-day bodies 1071 and 1075 restated after 1059) is left byte for byte, nothing dropped is back and
//                 nothing names it. Its control: every file a mutant below plants in is among the files it retries
//   OTW-DARK      THE SWITCH IS 1079'S TO LIGHT: on the replay of every file before it, a first apply with trade_jobs dark lands and lights it,
//                 and with it lit (a file between 1073 and 1079, or a hand) is refused by name with nothing landed; after its own success a
//                 retry passes with the switch on, and passes with it turned off by hand AND LEAVES IT OFF (a retry relights nothing); over
//                 2342-farm-to-storage.sql's later farm edits its pin refuses the retry, nothing moved
//   OTW-STRANDED  1079's §0 refuses, naming the table, an unknown item in each of the seven places one is held, and deletes none (1079's
//                 work deletes no held good); 1085's held-goods block removes it with ONE bench_cut_removed ledger row of its place, item
//                 and units, and a retry finds nothing and writes nothing (Tyler 2026-11-29, "Delete, journalled")
//   OTW-IN-ORDER-STRANDED  the chain IN ORDER, a hero seeded before 1079 holding cut items in the bag, Storage, worn and in an open hunt's
//                 bag beside a kept line: at the chain end none is held, one ledger row each (the hunt's with its session), the hero's
//                 vitals read, the hunt's end returns only the kept line, and a second apply of 1085 writes no ledger row
//   OTW-SKILLS    §6: the old trades' rows leave with one ledger row an account holding every XP; combat rows stay; a second run writes
//                 nothing; an hr_skills missing a combat skill refuses instead of reading as "every skill left"
//   OTW-IN-ORDER-SKILLS  the chain IN ORDER, a hero holding Mining and Smithing seeded before 1079 (hr_skills still holds both there): at
//                 the chain end both rows are gone, Melee is kept, and one one_town_work_cut row journals the XP removed. A second whole
//                 replay for a removal production made on 2026-12-05: played by --mutate alone, where it is its mutant's control
//   OTW-POINTERS  a gather or bench pointer, errand and last activity are cleared; a hearth run's are kept
//   OTW-LIT       the chain end has trade_jobs lit, and lighting it is the file's last statement
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { bootReplay, chainFiles, closeReplays, ROOT } from './schema-replay.mjs';
/* The fuel runs left with the old skill (lane/cloud-retire-flame-skill, 1162-1166): 1079's blocks run here at the chain end read the
   hearth run (hr_hearth_fuel_of) and the Inner Flame row, inert machinery until its own retirement: the fixture rows are planted. */
import { plantFuelRuns } from './_fuel-runs.mjs';
import { isMain } from './_is-main.mjs';
import { caseMiss, caseVerdict } from './_mutant-verdict.mjs';
import { markSql, windowFrom } from './_tick-mark.mjs';
import { claimOf } from './apply-order-honesty.mjs';

const FILE = '1079-one-town-work-cut.sql';
const TEXT = readFileSync(join(ROOT, 'supabase', 'migrations', FILE), 'utf8').replace(/\r/g, '');
/* The catalogue that removes the cut's items (tools/gen-catalogues.mjs): where a held good of a removed item is seen. */
const F85 = '1085-bench-cut-items-catalogue.generated.sql';
const TEXT85 = readFileSync(join(ROOT, 'supabase', 'migrations', F85), 'utf8').replace(/\r/g, '');
const heldOf85 = (text) => {
  const s = text.indexOf("-- ── THE CUT'S HELD GOODS LEAVE"), a = text.indexOf('do $$', s), z = text.indexOf('end $$;', a);
  if (s < 0 || a < 0 || z < 0) throw Object.assign(new Error("no THE CUT'S HELD GOODS block in " + F85), { harness: true });
  return text.slice(a, z + 'end $$;'.length);
};
/* THE BLOCK'S LATER CARRIERS: a forward items catalogue carries 1085's held-goods block whole (tools/gen-catalogues.mjs writes it into
   every new catalogue file: 1164-retire-flame-skill-items-catalogue.generated.sql), so a defect planted in 1085 alone was mended at the
   chain end by its carrier and the in-order arm read clean (lane/sig-flame, GitHub 47617974531: the hunt-bag mutant uncaught). An
   in-order mutant plants into 1085 AND every later file that carries the block and holds each anchor once. */
const CARRIERS = readdirSync(join(ROOT, 'supabase', 'migrations')).filter((f) => /^\d{4}-.+\.sql$/.test(f) && f > F85)
  .filter((f) => readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8').includes("-- ── THE CUT'S HELD GOODS LEAVE")).sort();
const carriersOf = (pairs) => CARRIERS.filter((f) => {
  const x = readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8').replace(/\r/g, '');
  return pairs.every(([a]) => x.split(a).length === 2);
});
/* An in-order arm's planted defect (--mutate only): file -> [[find, replace]], handed to its own bootReplay. */
let PATCH = null;
/* ...and 1085's text under that defect, for the arm's own second apply */
let PATCHED85 = null;
const inOrder = (seed) => bootReplay({ seedBefore: new Map([[FILE, seed]]),
  ...(PATCH ? { patches: PATCH, fullChain: 'the in-order arm judges the chain END: 1085, after 1079, is where the cut is seen' } : {}) });
/** 1085's held-goods removal, its section whole as the file writes it (the retry's own text; its NOTHING STRANDED check pins 1085's own hr_items). */
const removalOf = (text) => {
  const cut = (head, next) => { const a = text.indexOf('-- ── ' + head), z = text.indexOf('-- ── ' + next, a); if (a < 0 || z < 0) throw Object.assign(new Error('no section ' + head + ' in ' + F85), { harness: true }); return text.slice(a, z); };
  return cut('THE CUT\'S HELD GOODS LEAVE', 'Replace the contents');
};
const js = (v) => String(JSON.stringify(v === undefined ? null : v)).slice(0, 260);
const U = '000000c0-0000-4000-a000-0000c0107955';
const OLD = ['mining', 'woodcutting', 'fishing', 'farming', 'cooking', 'crafting', 'smithing', 'runecrafting'];
/** The `do` block of a section, as the file writes it. */
const blockOf = (text, head) => {
  const s = text.indexOf('-- ── ' + head), a = text.indexOf('do $mig$', s), z = text.indexOf('end $mig$;', a);
  if (s < 0 || a < 0 || z < 0) throw Object.assign(new Error('no block ' + head + ' in ' + FILE), { harness: true });
  return text.slice(a, z + 'end $mig$;'.length);
};
const pointersOf = (text) => {
  const a = text.indexOf('-- THE POINTERS.'), z = text.indexOf('\n-- ── §7', a);
  if (a < 0 || z < a) throw Object.assign(new Error('no pointer sweep in ' + FILE), { harness: true });
  return text.slice(a, z);
};

const ARMS = {
  async 'OTW-TAKE'(db, text, t) {
    const p = [];
    let n = 0;
    const put = async (item, bag, sto) => {
      await db.query('delete from public.player_inventory where user_id = $1 and item_id = $2', [U, item]);
      await db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [U, item]);
      if (bag) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3)', [U, item, bag]);
      if (sto) await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3)', [U, item, sto]);
    };
    const held = async (item) => [Number(await t.one('select coalesce(sum(qty), 0)::text from public.player_inventory where user_id = $1 and item_id = $2', [U, item])),
      Number(await t.one('select coalesce(sum(qty), 0)::text from public.account_bank where user_id = $1 and item_id = $2', [U, item]))];
    const craft = async (id, items, extra = {}) => {
      await db.query("update public.player_state set active_kind = 'artisan', active_id = $2, active_since = now() - interval '10 minutes', accrued_to = now() - interval '10 minutes', work_day = null, work_ms = 0 where user_id = $1 and slot = 0", [U, id]);
      await db.query('delete from public.hr_rate_counters');
      const v = await t.one('select version::text from public.player_state where user_id = $1 and slot = 0', [U]);
      const key = '000000c0-0000-4000-a000-' + String(107950000000 + (++n)).padStart(12, '0');
      await db.exec('set role hr_engine');
      try {
        return await t.one('select public.hr_apply($1::uuid, 0, $2::bigint, $3::uuid, $4::jsonb)', [U, v, key,
          JSON.stringify({ accrued_to: new Date().toISOString(), items, journal: { kind: 'craft', intent: 'accrue' }, ...extra })]);
      } finally { await db.exec('reset role'); }
    };
    await put('pithwood', 2, 3);
    const a = await craft('fuel_pithwood', { pithwood: -5 });
    if (!a || a.ok !== true || js(await held('pithwood')) !== '[0,0]') p.push('a hearth run of 5 over 2 in the bag and 3 in Storage answered ' + js(a) + ', held ' + js(await held('pithwood')));
    const st = await t.one("select meta #>> '{delta,st,pithwood}' from public.player_ledger where user_id = $1 and kind = 'craft' order by id desc limit 1", [U]);
    if (st !== '3') p.push('the journal says Storage paid ' + js(st) + ', not 3');
    await put('pithwood', 5, 5); await put('shrimp', 0, 4);
    const b = await craft('fuel_pithwood', { pithwood: -1, shrimp: -2 });
    if (!b || b.error !== 'insufficient_item' || js(await held('shrimp')) !== '[0,4]' || js(await held('pithwood')) !== '[5,5]') p.push('a line that is not the fuel answered ' + js(b) + ', shrimp ' + js(await held('shrimp')) + ', fuel ' + js(await held('pithwood')));
    const c = await craft('cook_shrimp', { shrimp: -2 });
    if (!c || c.error !== 'insufficient_item' || js(await held('shrimp')) !== '[0,4]') p.push('a cut bench took its input from Storage: ' + js(c) + ', shrimp ' + js(await held('shrimp')));
    const d = await craft('fuel_pithwood', { pithwood: -1 }, { bench_tax: { crafts: 1 } });
    if (!d || d.error !== 'unknown_delta_key') p.push('a bench_tax key answered ' + js(d));
    return p;
  },

  async 'OTW-GOLD'(db, text, t) {
    const p = [];
    let n = 0;
    const nextKey = () => '000000c0-0000-4000-a000-' + String(107956000000 + (++n)).padStart(12, '0');
    const node = await t.one("select activity_id from public.hr_activities where kind = 'gather' order by 1 limit 1") || 'mine_copper';
    const foe = await t.one("select activity_id from public.hr_activities where kind = 'combat' order by 1 limit 1");
    const at = async (kind, id) => {
      await db.query('delete from public.player_inventory where user_id = $1 and item_id = $2', [U, 'pithwood']);
      await db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [U, 'pithwood']);
      await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'pithwood', 5)", [U]);
      await db.query("insert into public.account_bank (user_id, item_id, qty) values ($1, 'pithwood', 5)", [U]);
      await db.query("insert into public.account_wallet as w (user_id, gold) values ($1, 1000) on conflict (user_id) do update set gold = 1000", [U]);
      await db.query("update public.player_state set active_kind = $2, active_id = $3, active_since = now() - interval '2 minutes', accrued_to = now() - interval '2 minutes', work_day = null, work_ms = 0 where user_id = $1 and slot = 0", [U, kind, id]);
      await db.query('delete from public.hr_rate_counters');
    };
    const face = async () => js((await db.query(`select (select gold::text from public.account_wallet where user_id = $1) as purse, (select version::text from public.player_state where user_id = $1 and slot = 0) as v,
      (select coalesce(sum(qty), 0)::text from public.player_inventory where user_id = $1 and item_id = 'pithwood') as bag, (select coalesce(sum(qty), 0)::text from public.account_bank where user_id = $1 and item_id = 'pithwood') as sto,
      (select count(*)::text from public.player_ledger where user_id = $1) as rows`, [U])).rows[0]);
    const apply = async (delta, key, session = '') => {
      const v = await t.one('select version::text from public.player_state where user_id = $1 and slot = 0', [U]);
      await db.query("select set_config('hr.hunt_session', $1, true)", [session]);
      await db.exec('set role hr_engine');
      try { return await t.one('select public.hr_apply($1::uuid, 0, $2::bigint, $3::uuid, $4::jsonb)', [U, v, key, JSON.stringify(delta)]); }
      finally { await db.exec('reset role'); await db.query("select set_config('hr.hunt_session', '', true)"); }
    };
    const held = (key) => t.one('select count(*)::int from public.player_intents where user_id = $1 and intent_id = $2', [U, key]);
    const now = () => new Date().toISOString();
    const win = (gold, kind = 'craft', items = { pithwood: -1 }) => ({ accrued_to: now(), gold, items, journal: { kind, intent: kind === 'craft' ? 'accrue' : 'x' } });
    const refused = async (what, delta, session = '') => {
      const key = nextKey(), was = await face();
      const r = await apply(delta, key, session);
      if (!r || r.error !== 'town_window_gold') p.push(what + ' answered ' + js(r && (r.error || (r.ok ? 'PAID' : r))));
      if (await face() !== was) p.push(what + ' moved something: ' + was + ' -> ' + await face());
      if (await held(key) !== 0) p.push(what + ' kept its key: the refusal replays for a day');
    };
    /* (1) the hearth's own window: a credit to the clamp's edge, and a debit */
    for (const g of [1, 49999999, -1]) { await at('artisan', 'fuel_pithwood'); await refused('a hearth window with gold ' + g, win(g)); }
    /* (2) whatever the journal calls itself */
    for (const k of ['accrue', 'gather', 'combat', 'farm', 'shop', 'quest', 'admin', 'worker', 'hunt']) { await at('artisan', 'fuel_pithwood'); await refused('a hearth window journalled ' + k, win(7, k)); }
    /* (3) every other pointer, and a work pointer even under a session */
    for (const [kind, id] of [['gather', node], ['idle', null], ['combat', foe]]) { await at(kind, id); await refused('a window on a ' + kind + ' pointer', win(7, kind === 'idle' ? 'admin' : kind, {})); }
    await at('artisan', 'fuel_pithwood'); await refused('a hearth window under a hunt session', win(7), '000000c0-0000-4000-a000-00000000a11e');
    /* (4) the crew's window, alone and beside the hero's */
    await at('idle', null); await refused('the crew\'s window', { workers_accrued_to: 'now', gold: 7, journal: { kind: 'worker', intent: 'worker_accrue' } });
    await at('artisan', 'fuel_pithwood'); await refused('a hearth window with the crew\'s', { ...win(7), workers_accrued_to: 'now' });
    /* (5) THE KEY WORKS ONCE THE GOLD IS GONE (an engine fixed under a derived key) */
    { await at('artisan', 'fuel_pithwood'); const key = nextKey();
      await apply(win(7), key);
      const r = await apply({ accrued_to: now(), items: { pithwood: -1 }, journal: { kind: 'craft', intent: 'accrue' } }, key);
      if (!r || r.ok !== true || r.replayed) p.push('the same key with no gold answered ' + js(r && (r.error || { replayed: r.replayed }))); }
    /* (6) CONTROLS: the hunt settle's coin, a claim's and a debit with no window still move; a whole-number 0 is no gold */
    { await at('combat', foe); const was = JSON.parse(await face());
      const r = await apply({ accrued_to: now(), gold: 7, journal: { kind: 'combat', intent: 'accrue' } }, nextKey(), '000000c0-0000-4000-a000-00000000a11e');
      if (!r || r.ok !== true || Number(JSON.parse(await face()).purse) !== Number(was.purse) + 7) p.push('CONTROL: a hunt settle\'s coin answered ' + js(r && (r.error || r.ok)) + ' ' + await face()); }
    for (const [what, delta, d] of [['a claim', { gold: 7, journal: { kind: 'quest', intent: 'claim:x' } }, 7], ['a shop line', { gold: -7, journal: { kind: 'shop', intent: 'shop_buy:x' } }, -7], ['a window with gold 0', win(0), 0]]) {
      await at('artisan', 'fuel_pithwood');
      await db.query('update public.player_state set accrued_to = now() where user_id = $1 and slot = 0', [U]);
      const r = await apply(delta, nextKey());
      const purse = Number(JSON.parse(await face()).purse);
      if (!r || r.ok !== true || purse !== 1000 + d) p.push('CONTROL: ' + what + ' answered ' + js(r && (r.error || r.ok)) + ', purse ' + purse);
    }
    /* (7) BROWSER CLOSED: the world tick's fence hands the same window to the same body */
    { await db.query("insert into public.hr_flags (key, enabled, note) values ('town_presence', true, 'one-town-work-cut') on conflict (key) do update set enabled = true");
      await db.query('update public.hr_tick_config set enabled = true where id');
      const settle = async (gold) => {
        await at('artisan', 'fuel_pithwood');
        await db.query('delete from public.hr_return_anchor where user_id = $1', [U]);
        await db.query('insert into public.hr_return_anchor (user_id, slot, real_return_at) values ($1, 0, now() - interval \'3 minutes\')', [U]);
        await db.query('select public.hr_tick_enrol(200)');
        const holder = await t.one("select left('cron:' || coalesce(current_database(), 'db'), 64)");
        await db.query("select count(*) from public.hr_tick_roster((select channels from public.hr_tick_config where id), 0, 200, $1, 30000, null, null, null)", [holder]);
        const st = (await db.query(`select version::text as v, ${markSql('accrued_to')} as a from public.player_state where user_id = $1 and slot = 0`, [U])).rows[0];
        const to = await t.one("select (now() - interval '10 seconds')::timestamptz::text");
        const delta = { accrued_to: to, items: { pithwood: -1 }, journal: { kind: 'craft', intent: 'accrue', meta: { src: 'tick' } }, ...(gold ? { gold } : {}) };
        await db.exec('set role hr_engine');
        try { return await t.one("select public.hr_tick_settle($1, $2::uuid, 0, 'artisan', $3::bigint, $4::timestamptz, $5::timestamptz, $6::uuid, $7::jsonb)",
          [holder, U, st.v, windowFrom(st.a), to, nextKey(), JSON.stringify(delta)]); }
        finally { await db.exec('reset role'); }
      };
      const bad = await settle(7);
      if (!bad || bad.error !== 'town_window_gold' || bad.mode !== 'armed' || Number(JSON.parse(await face()).purse) !== 1000) p.push('BROWSER CLOSED: a hearth window with gold answered ' + js(bad) + ', ' + await face());
      const good = await settle(0);
      if (!good || good.ok !== true || good.paid !== true) p.push('CONTROL: the tick\'s hearth window with no gold answered ' + js(good && (good.error || { ok: good.ok, paid: good.paid, mode: good.mode }))); }
    /* (8) what the ledger calls a craft row's gold now: a job's fee and refund, gather, refine and make alike */
    const kinds = await t.one("select jsonb_build_array(public.hr_gold_kind('craft', 'trade_job:meal_b0', null), public.hr_gold_kind('gather', 'trade_job:ore_b0', null), public.hr_gold_kind('craft', 'accrue', null))");
    if (js(kinds) !== '["town_work","town_work","town_work"]') p.push('a craft row\'s gold files as ' + js(kinds));
    return p;
  },

  async 'OTW-RETRY'(db, text, t, files) {
    const p = [];
    const RESTATED = ['hr_apply', 'hr_bench_makes', 'hr_hearth_fuel_of', 'hr_market_eligible', 'hr_lb_skills', 'hr_gold_kind',
      'hr_farm_harvest', 'hr_farm_plant', 'hr_farm_water', 'hr_farm_upgrade_plot', 'hr_farm_tend_plan', 'hr_farm_tend_view'];
    /* 1059 restates these three and 1071 and 1075 restated them after it; with 1079's hr_apply in its pin a retry reaches them */
    const LATER = ['hr_work_fold', 'hr_work_state', 'hr_work_extra_ms'];
    const GONE = /(hr_bench_inputs|hr_bench_tax|hr_recipe_learn|hr_recipes_of|hr_trade_row_sync|hr_trade_lock|hr_trade_is|company_trades)/;
    const picture = async (d = db) => js2({
      bodies: (await d.query("select p.oid::regprocedure::text s, md5(pg_get_functiondef(p.oid)) m, coalesce(array_to_string(p.proacl, ','), '') a from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any ($1) order by 1", [[...RESTATED, ...LATER]])).rows,
      gone: (await d.query("select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname ~ $1 or (p.prosrc ~ $1 and p.proname <> 'hr_rpc_gate')) order by 1", [GONE.source])).rows.map((r) => r.proname),
      rels: (await d.query("select jsonb_build_array(to_regclass('public.hr_bench_tax_rates'), to_regclass('public.hr_bench_tax_fees'), to_regclass('public.company_trades')) v")).rows[0].v,
      section: (await d.query("select count(*)::int v from public.hr_state_sections where key = 'bench_tax'")).rows[0].v,
      lit: (await d.query("select enabled v from public.hr_flags where key = 'trade_jobs'")).rows[0].v,
    });
    const js2 = (v) => JSON.stringify(v);
    const chain = await chainFiles();
    const order = chain.map(([name]) => name);
    /* a file production runs (STAGED) or ran (APPLIED), read by its sidecar's leading claim: tools/apply-migration.mjs refuses neither, so a
       re-run reaches an applied file as surely as a release retry reaches a staged one (v0.3.0 applied 1017-1075 with 1079 on 2026-12-05) */
    const runs = (name) => {
      let n;
      try { n = JSON.parse(readFileSync(join(ROOT, 'supabase', 'migration-notes', name + '.json'), 'utf8')).note; } catch { return false; }
      const kind = claimOf(Array.isArray(n) ? n.join(' ') : String(n || '')).kind;
      return kind === 'staged' || kind === 'applied';
    };
    const RX = new RegExp('function public\\.(' + RESTATED.join('|') + ')\\(|pg_get_functiondef\\(\'public\\.(' + RESTATED.join('|') + ')|' + GONE.source, 'i');
    const list = [];
    for (const [name, path] of chain) {
      if (order.indexOf(name) >= order.indexOf(FILE) || !/^1\d{3}-/.test(name) || !runs(name)) continue;
      const src = (files && files[name]) || readFileSync(path, 'utf8').replace(/\r/g, '');
      if (RX.test(src.replace(/^\s*--.*$/gm, ''))) list.push([name, src]);
    }
    /* THE CONTROL: every file this arm's proof plants a defect in is a file it retries (else that mutant judges a file nobody runs) */
    const proofFiles = [...new Set(MUTANTS.filter((m) => m.arm === 'OTW-RETRY').map((m) => m.file))];
    if (!proofFiles.length) p.push('CONTROL: no OTW-RETRY mutant names a file');
    for (const must of proofFiles) {
      if (!list.some(([name]) => name === must)) p.push('CONTROL: ' + must + ' is not among the files this arm retries (its sidecar is neither STAGED nor APPLIED, or it no longer touches what 1079 restated)');
    }
    /* 1040 BEFORE THE BATCHED PUT (set/v0.3.5): 1183-presence-batch.sql drops hr_put_client_state__ungated, the body 1040 reads by its
       signature, so on the full chain a retry of 1040 can only refuse. Its retry is judged where it can still land, on the chain to the
       file before 1183 (the same bite as on v0.3.4), and on the full chain it must refuse cleanly: raise, nothing landed. */
    const pre = await beforeTheBatch();
    const was = await picture();
    await pre.query('begin');
    try {
    /* EACH PROOF'S FILE ON THE BODIES IT KNOWS: 2342 edited hr_farm_harvest since and 2346, 2580 and 3950 hr_apply, so at the chain end 1017, 1059 and 1075 can
       only refuse by their pins; each is retried on the bodies from before those edits as well, where it lands and must keep what it found */
    const farmed = list.filter(([name]) => name !== RETRY_BEFORE_BATCH && proofFiles.includes(name)).map(([name, src]) => [name, src, true]);
    for (const [name, src, old] of [...list, ...farmed]) {
      if (old) { await db.query('savepoint old_farm'); await db.exec(await farmBefore(db)); }
      try {
      const d = name === RETRY_BEFORE_BATCH ? pre : db;
      if (d === pre) {
        await db.query('savepoint full_chain');
        let threw = null;
        try { await db.exec(src); } catch (e) { threw = String(e.message).split('\n')[0]; }
        const after = threw ? null : await picture();
        await db.query('rollback to savepoint full_chain');
        if (!threw) p.push(name + ' retried alone on the full chain landed (want a refusal: 1183 drops the body it reads)' + (after !== was ? ', and moved something' : ''));
        else t.note(name + ': full chain refused (' + threw.slice(0, 120) + ')');
      }
      const before = d === db && !old ? was : await picture(d);
      await d.query('savepoint retry');
      let refused = null;
      try { await d.exec(src); } catch (e) { refused = String(e.message).split('\n')[0]; }
      const at = d === pre ? ' (before 1183)' : old ? ' (before 2342, 2346, 2580 and 3950)' : '';
      if (refused) { await d.query('rollback to savepoint retry'); t.note(name + at + ': refused (' + refused.slice(0, 120) + ')'); continue; }
      const is = await picture(d);
      await d.query('rollback to savepoint retry');
      t.note(name + at + ': applied alone');
      if (is !== before) {
        const a = JSON.parse(before), b = JSON.parse(is);
        const moved = b.bodies.filter((x) => !a.bodies.some((y) => js2(y) === js2(x))).map((x) => x.s);
        p.push(name + at + ' retried alone after 1079 is neither refused nor harmless: moved ' + js(moved) + ', names what left ' + js(b.gone.filter((x) => !a.gone.includes(x))) + ', sections ' + b.section + ', lit ' + b.lit);
      }
      } finally { if (old) await db.query('rollback to savepoint old_farm'); }
    }
    } finally { await pre.query('rollback'); }
    return p;
  },

  async 'OTW-DARK'(db, text, t) {
    const p = [];
    const state = async (d) => JSON.stringify((await d.query(`select (select enabled from public.hr_flags where key = 'trade_jobs') as lit, to_regprocedure('public.hr_hearth_fuel_of(text)') is not null as cut,
      (select md5(string_agg(p.oid::regprocedure::text || md5(pg_get_functiondef(p.oid)), '|' order by p.oid::regprocedure::text)) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f') as bodies`)).rows[0]);
    /* one whole apply inside a transaction, undone: what it answered, and what stood before and after it */
    const apply = async (d, before) => {
      await d.query(d === db ? 'savepoint dark' : 'begin');
      await d.query("select set_config('request.jwt.claim.sub', '', true)");
      if (before) await d.exec(before);
      const was = await state(d);
      await d.query('savepoint apply');
      let threw = null;
      try { await d.exec(text); } catch (e) { threw = String(e.message).split('\n')[0]; await d.query('rollback to savepoint apply'); }
      const is = await state(d);
      await d.query(d === db ? 'rollback to savepoint dark' : 'rollback');
      return { threw, was: JSON.parse(was), is: JSON.parse(is), same: was === is };
    };
    const ON = "update public.hr_flags set enabled = true where key = 'trade_jobs'", OFF = "update public.hr_flags set enabled = false where key = 'trade_jobs'";
    const pre = await beforeTheCut();
    const a = await apply(pre);
    if (a.was.cut || a.was.lit !== false) p.push('CONTROL: the replay before the cut is ' + js({ cut: a.was.cut, lit: a.was.lit }));
    if (a.threw || a.is.lit !== true || !a.is.cut) p.push('a first apply with the switch dark answered ' + js(a.threw) + ', lit ' + a.is.lit);
    const b = await apply(pre, ON);
    if (!b.threw || !/^PRECONDITION: trade_jobs is lit before the cut/.test(b.threw)) p.push('a first apply with the switch lit answered ' + js(b.threw) + ', cut ' + b.is.cut);
    else if (!b.same || b.is.cut) p.push('a refused first apply left something behind');
    const farm = await farmBefore(db), end = await apply(db);
    if (!/^PIN: hr_(apply|farm_harvest) /.test(end.threw || '') || !end.same) p.push('a retry over 2342 and 2346 answered ' + js(end.threw) + (end.same ? '' : ', and moved something') + ' (want 1079\'s pin to refuse it, nothing moved)');
    const c = await apply(db, farm);
    if (c.was.lit !== true || !c.was.cut) p.push('CONTROL: the chain end is ' + js({ cut: c.was.cut, lit: c.was.lit }));
    if (c.threw || !c.same) p.push('a retry after its own success answered ' + js(c.threw) + (c.same ? '' : ', and moved something'));
    const d = await apply(db, farm + OFF);
    if (d.threw || d.is.bodies !== d.was.bodies) p.push('a retry with the switch turned off by hand answered ' + js(d.threw));
    if (d.was.lit !== false || d.is.lit !== false) p.push('a retry relit the switch an operator turned off: ' + js({ was: d.was.lit, is: d.is.lit }));
    return p;
  },

  async 'OTW-STRANDED'(db, text, t, files) {
    const p = [];
    const t85 = (files && files[F85]) || TEXT85;
    const f79 = blockOf(text, '§0'), f85 = heldOf85(t85);
    const once = async (sql) => { await db.query('savepoint s'); try { await db.exec(sql); await db.query('release savepoint s'); return null; } catch (e) { await db.query('rollback to savepoint s'); return String(e.message); } };
    await db.exec(await farmBefore(db));
    for (const [who, sql] of [['1079 §0', f79], ['1085', f85]]) { const clean = await once(sql); if (clean) return ['CONTROL: ' + who + ' refuses a clean chain: ' + clean.slice(0, 200)]; }
    const led = () => db.query("select qty::int q, meta->>'source' s, meta->>'units' u from public.player_ledger where kind = 'admin' and intent = 'bench_cut_removed' and item_id = 'otw_gone'");
    for (const tab of ['player_inventory', 'account_bank', 'player_equipment', 'hunt_bag', 'company_stock', 'market_listings', 'clan_stores']) {
      await db.query('savepoint place');
      await db.exec('set session_replication_role = replica');
      const seed = async (into, item) => {
        const cols = (await db.query(`select column_name c, data_type d, is_nullable n, column_default f from information_schema.columns where table_schema = 'public' and table_name = $1`, [into])).rows;
        const need = cols.filter((x) => (item && (x.c === 'item_id' || x.c === 'qty')) || (!item && (x.c === 'id' || x.c === 'created_by')) || (x.n === 'NO' && x.f === null));
        const val = (x) => (x.c === 'item_id' ? "'otw_gone'" : x.d === 'uuid' ? `'${U}'` : /timestamp/.test(x.d) ? 'now()' : x.c === 'source' ? "'bag'" : x.d === 'boolean' ? 'false' : /char|text/.test(x.d) ? "'weapon'" : '1');
        await db.exec(`alter table public.${into} disable trigger user; insert into public.${into} (${need.map((x) => x.c).join(', ')}) values (${need.map(val).join(', ')})`);
      };
      /* a clan store's row is journalled to its clan's founder */
      if (tab === 'clan_stores') await seed('clans', false);
      await seed(tab, true);
      const left = () => t.one(`select count(*)::int from public.${tab} where item_id = 'otw_gone'`);
      const got79 = await once(f79);
      if (!got79 || !got79.includes('STRANDED') || !got79.includes('public.' + tab + ' ') || !got79.includes('otw_gone')) p.push(tab + ': 1079 §0 answered ' + js(got79));
      if (await left() !== 1) p.push(tab + ': 1079 §0 touched the stranded row');
      const got85 = await once(f85);
      const rows = (await led()).rows;
      if (got85) p.push(tab + ': 1085 refused instead of removing it: ' + got85.slice(0, 200));
      else if (await left() !== 0) p.push(tab + ': 1085 left the row of a cut item held');
      else if (rows.length !== 1 || rows[0].s !== tab || rows[0].q !== -1 || rows[0].u !== '1') p.push(tab + ': 1085 journalled ' + js(rows) + ', not one row of its place, item and units');
      const again = await once(f85);
      if (again || (await led()).rows.length !== rows.length) p.push(tab + ': a retry of 1085 answered ' + js(again) + ' and left ' + (await led()).rows.length + ' ledger row(s), was ' + rows.length);
      await db.query('rollback to savepoint place');
    }
    /* 1079's own work deletes no held good (the §8 probe's own rows aside): the cut's removal is 1085's, journalled */
    const work = text.slice(0, text.indexOf('-- ── §8')).replace(/CREATE OR REPLACE FUNCTION[\s\S]*?\$function\$;/g, '');
    const del = /delete from public\.(player_inventory|account_bank|player_equipment|hunt_bag|company_stock|market_listings|clan_stores)\b/.exec(work);
    if (del) p.push('1079 deletes a held good: ' + del[0]);
    /* and 1085 deletes a held good only inside its journalled block */
    const out85 = t85.replace(heldOf85(t85), '');
    const del85 = /delete from public\.(player_inventory|account_bank|player_equipment|hunt_bag|company_stock|market_listings|clan_stores)\b/.exec(out85);
    if (del85) p.push('1085 deletes a held good outside its journalled block: ' + del85[0]);
    return p;
  },

  async 'OTW-IN-ORDER-STRANDED'(db, text, t) {
    const p = [];
    const pre = await beforeTheCut();
    const end = new Set((await db.query('select item_id from public.hr_items')).rows.map((r) => r.item_id));
    const gone = (await pre.query('select item_id from public.hr_items order by 1')).rows.map((r) => r.item_id).filter((id) => !end.has(id));
    if (gone.length < 3) return ['CONTROL: fewer than three items leave hr_items after 1079: ' + js(gone)];
    const worn = (await pre.query('select s.item_id i, s.equip_slot e from public.hr_item_slots s where s.item_id = any ($1) order by 1, 2 limit 1', [gone])).rows[0];
    if (!worn) return ['CONTROL: no item 1085 removes can be worn before the cut'];
    const kept = (await pre.query("select item_id from public.hr_items where item_id = any ($1) and heals > 0 order by 1 limit 1", [[...end]])).rows[0]?.item_id;
    const hunt = await pre.query('select hunt_id from public.hr_hunt_grounds order by 1 limit 1').then((r) => r.rows[0]?.hunt_id);
    if (!kept || !hunt) return ['CONTROL: no kept food or no ground before the cut: ' + js({ kept, hunt })];
    const [bag, sto, hb] = gone;
    const V = '000000c0-0000-4000-a000-0000c0107958', I = '000000c0-0000-4000-a000-0000c010795a', S = '000000c0-0000-4000-a000-0000c010795b';
    let r;
    try {
      r = await inOrder(`insert into auth.users (id) values ('${V}') on conflict do nothing;
select set_config('request.jwt.claim.sub', '${V}', false);
insert into public.hr_access_allowlist (user_id, note) values ('${V}', 'one-town-work-cut held goods') on conflict (user_id) do nothing;
select public.hr_create_character(0);
select set_config('request.jwt.claim.sub', '', false);
insert into public.player_inventory (user_id, slot, item_id, qty) values ('${V}', 0, '${bag}', 3) on conflict (user_id, slot, item_id) do update set qty = 3;
insert into public.account_bank (user_id, item_id, qty) values ('${V}', '${sto}', 3) on conflict (user_id, item_id) do update set qty = 3;
insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ('${V}', 0, '${worn.e}', '${worn.i}')
  on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id;
insert into public.hunt_instances (id, hunt_id) values ('${I}', '${hunt}');
insert into public.hunt_sessions (id, user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id) values ('${S}', '${V}', 0, '${hunt}', now(), now(), now(), '${I}');
insert into public.hunt_bag (session_id, user_id, slot, item_id, qty_loaded, qty_left, essential) values ('${S}', '${V}', 0, '${hb}', 5, 4, true), ('${S}', '${V}', 0, '${kept}', 2, 2, false);`);
    } catch (e) { if (e.harness && !e.replay) throw e; return ['the in-order replay with cut items held refused: ' + String(e.message).split('\n').slice(0, 2).join(' ').slice(0, 300)]; }
    try {
      const q = async (sql, args = [V]) => (await r.db.query(sql, args)).rows;
      const held = await q(`select 'bag' w, item_id from public.player_inventory where user_id = $1 and item_id = any ($2) union all select 'storage', item_id from public.account_bank where user_id = $1 and item_id = any ($2)
        union all select 'worn', item_id from public.player_equipment where user_id = $1 and item_id = any ($2) union all select 'hunt', item_id from public.hunt_bag where user_id = $1 and item_id = any ($2)`, [V, gone]);
      if (held.length) p.push('at the chain end the hero still holds ' + js(held));
      const led = async () => q("select meta->>'source' s, item_id i, qty::int n, session_id::text sid, meta->>'open' o from public.player_ledger where user_id = $1 and kind = 'admin' and intent = 'bench_cut_removed' order by 1");
      const rows = await led();
      const want = [['account_bank', sto, -3, null], ['hunt_bag', hb, -4, S], ['player_equipment', worn.i, -1, null], ['player_inventory', bag, -3, null]];
      if (js(rows.map((x) => [x.s, x.i, x.n, x.sid])) !== js(want) || rows[1]?.o !== 'true') p.push('the removal is journalled as ' + js(rows) + ', want one row each ' + js(want) + ' (the hunt line open)');
      const vit = await q("select (public.hr_vitals_of($1, 0) ->> 'max_hp')::int m");
      if (!(vit[0]?.m > 0)) p.push('the hero\'s vitals read ' + js(vit) + ' after the worn piece left');
      /* the hunt's end returns only what is left: the kept line, never the cut one */
      await r.db.query("select public.hr_hunt_close($1::uuid, 'left', now(), true)", [S]);
      const home = await q('select item_id i, qty::int n from public.player_inventory where user_id = $1 and item_id = any ($2) order by 1', [V, [kept, ...gone]]);
      const hp = await q("select hp, (public.hr_vitals_of($1, 0) ->> 'max_hp')::int m from public.player_state where user_id = $1 and slot = 0");
      if (home.some((x) => gone.includes(x.i)) || !home.some((x) => x.i === kept && x.n >= 2)) p.push('the hunt\'s end brought home ' + js(home) + ', want the kept ' + kept + ' and no cut item');
      if (!hp[0] || hp[0].hp !== hp[0].m) p.push('the hero came home at ' + js(hp[0]));
      /* A RETRY: the whole file again finds nothing held and writes nothing */
      /* (rows of the items the cut removed: an item newer than 1085 is not on its list, so run here, at the chain END, it takes those too, as it
         does the 50 Bronze Bolts 1956 gives this hero. Production never runs 1085 again) */
      const total = async () => Number((await q("select count(*)::int n from public.player_ledger where kind = 'admin' and intent = 'bench_cut_removed' and item_id = any ($1)", [gone]))[0].n);
      const was = await total();
      let threw = null;
      /* (the removal, as 1085 writes it: its catalogue part and the check that pins its own catalogue, run at the chain END, would put back the old
         hr_items under a later catalogue's grant sources, gear cuts 1232-1233 among them, which its own §4 rightly refuses) */
      try { await r.db.exec(removalOf(PATCHED85 || TEXT85)); } catch (e) { threw = String(e.message).split('\n')[0]; }
      if (threw || await total() !== was) p.push('a second apply of 1085 answered ' + js(threw) + ' and left ' + await total() + ' bench_cut_removed row(s), was ' + was);
    } finally { await r.db.close(); }
    return p;
  },

  async 'OTW-SKILLS'(db, text, t) {
    const p = [];
    await db.exec(`delete from public.hr_skills where skill_id in (${OLD.map((x) => `'${x}'`).join(', ')})`);
    for (const [i, k] of [...OLD, 'melee'].entries()) {
      await db.query('insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, 0, $2, $3) on conflict (user_id, slot, skill_id) do update set xp = excluded.xp', [U, k, 100 + i]);
    }
    const rows = () => t.one("select count(*)::int from public.player_ledger where user_id = $1 and intent = 'one_town_work_cut'", [U]);
    await db.exec(blockOf(text, '§6'));
    const left = await t.one('select count(*)::int from public.player_skills where user_id = $1 and skill_id = any ($2)', [U, OLD]);
    const melee = await t.one("select xp::int from public.player_skills where user_id = $1 and slot = 0 and skill_id = 'melee'", [U]);
    const meta = await t.one("select meta from public.player_ledger where user_id = $1 and intent = 'one_town_work_cut'", [U]);
    if (left !== 0 || melee !== 108) p.push('old rows left ' + left + ', melee ' + melee + ' (want 0 and 108)');
    if (await rows() !== 1 || !meta || OLD.some((k, i) => Number(meta.skills['0:' + k]) !== 100 + i)) p.push('the journal is ' + js(meta) + ' in ' + await rows() + ' row(s)');
    await db.exec(blockOf(text, '§6'));
    if (await rows() !== 1) p.push('a second run journalled again');
    await db.exec("delete from public.hr_skills where skill_id = 'melee'");
    await db.query('savepoint s');
    let threw = null; try { await db.exec(blockOf(text, '§6')); } catch (e) { threw = String(e.message); }
    await db.query('rollback to savepoint s');
    if (!threw || !threw.includes('PRECONDITION')) p.push('an hr_skills with no Melee answered ' + js(threw));
    return p;
  },

  async 'OTW-IN-ORDER-SKILLS'(db, text, t) {
    const p = [];
    const V = '000000c0-0000-4000-a000-0000c0107959';
    let r;
    try {
      r = await inOrder(`insert into auth.users (id) values ('${V}') on conflict do nothing;
select set_config('request.jwt.claim.sub', '${V}', false);
insert into public.hr_access_allowlist (user_id, note) values ('${V}', 'one-town-work-cut in order') on conflict (user_id) do nothing;
select public.hr_create_character(0);
insert into public.player_skills (user_id, slot, skill_id, xp) values ('${V}', 0, 'mining', 13034431), ('${V}', 0, 'smithing', 5000000), ('${V}', 0, 'melee', 777)
  on conflict (user_id, slot, skill_id) do update set xp = excluded.xp;
select set_config('request.jwt.claim.sub', '', false);`);
    } catch (e) { if (e.harness && !e.replay) throw e; return ['the in-order replay with an old trade held refused: ' + String(e.message).split('\n').slice(0, 2).join(' ').slice(0, 300)]; }
    try {
      const q = async (sql) => (await r.db.query(sql, [V])).rows;
      const rows = await q('select skill_id, xp::bigint::text xp from public.player_skills where user_id = $1 order by 1');
      const left = rows.filter((x) => OLD.includes(x.skill_id)).map((x) => x.skill_id);
      const melee = rows.find((x) => x.skill_id === 'melee');
      if (left.length) p.push('at the chain end the hero still holds ' + js(left) + ' (hr_skills had them when §6 ran, so it took none)');
      if (!melee || melee.xp !== '777') p.push('Melee is ' + js(melee) + ', not the 777 seeded');
      const led = await q("select meta from public.player_ledger where user_id = $1 and intent = 'one_town_work_cut'");
      if (led.length !== 1 || Number(led[0].meta?.skills?.['0:mining']) !== 13034431 || Number(led[0].meta?.skills?.['0:smithing']) !== 5000000) {
        p.push('the removal is journalled as ' + js(led.map((x) => x.meta)) + ' in ' + led.length + ' row(s), not one row with the XP removed');
      }
    } finally { await r.db.close(); }
    return p;
  },

  async 'OTW-POINTERS'(db, text, t) {
    const p = [];
    const run = async (kind, id) => {
      await db.exec('alter table public.player_state disable trigger user');
      await db.query(`update public.player_state set active_kind = $2, active_id = $3, errand_kind = $2, errand_id = $3, last_activity_kind = $2, last_activity_id = $3 where user_id = $1 and slot = 0`, [U, kind, id]);
      await db.exec(pointersOf(text));
      return js(Object.values((await db.query('select active_kind, active_id, errand_kind, last_activity_kind from public.player_state where user_id = $1 and slot = 0', [U])).rows[0]));
    };
    const gone = '["idle",null,null,null]', kept = '["artisan","fuel_pithwood","artisan","artisan"]';
    const node = await t.one("select activity_id from public.hr_activities where kind = 'gather' order by 1 limit 1") || 'mine_copper';
    for (const [kind, id, want] of [['gather', node, gone], ['artisan', 'cook_shrimp', gone], ['artisan', 'fuel_pithwood', kept]]) {
      await db.query('savepoint s');
      const got = await run(kind, id);
      if (got !== want) p.push(kind + ':' + id + ' reads ' + got + ', want ' + want);
      await db.query('rollback to savepoint s');
    }
    return p;
  },

  async 'OTW-LIT'(db, text, t) {
    const p = [];
    if (await t.one("select enabled from public.hr_flags where key = 'trade_jobs'") !== true) p.push('the chain end leaves trade_jobs dark');
    const last = text.replace(/^--.*$/gm, '').trim().split('\n').pop().trim();
    if (last !== LIGHT) p.push('the last statement is ' + js(last));
    return p;
  },
};

const LIGHT = "update public.hr_flags set enabled = true where key = 'trade_jobs' and current_setting('hr.f79_first', true) = 'true';";
const MUTANTS = [
  { arm: 'OTW-TAKE', name: 'the take serves every spent line', fn: 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)', find: 'and t.k = public.hr_hearth_fuel_of(v_st.active_id);', repl: 'and true;' },
  { arm: 'OTW-TAKE', name: 'the take serves no hearth run', fn: 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)', find: 'and t.k = public.hr_hearth_fuel_of(v_st.active_id);', repl: 'and false;' },
  { arm: 'OTW-TAKE', name: 'bench_tax is a delta key again', fn: 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)', find: "    'active_left',", repl: "    'active_left', 'bench_tax'," },
  ...[
    ['the refusal is gone', "if v_n <> 0 and (p_delta ? 'accrued_to' or p_delta ? 'workers_accrued_to')", 'if false'],
    ['only a credit is refused', "if v_n <> 0 and (p_delta ? 'accrued_to' or", "if v_n > 0 and (p_delta ? 'accrued_to' or"],
    ['the crew\'s window may pay', "(p_delta ? 'accrued_to' or p_delta ? 'workers_accrued_to')\n         and (coalesce", "(p_delta ? 'accrued_to')\n         and (coalesce"],
    ['only a window journalled craft is refused (the old tax\'s own test)', "if v_n <> 0 and (p_delta ? 'accrued_to' or", "if v_n <> 0 and p_delta #>> '{journal,kind}' = 'craft' and (p_delta ? 'accrued_to' or"],
    ['only an artisan pointer is refused', "and (coalesce(current_setting('hr.hunt_session', true), '') = '' or coalesce(v_st.active_kind, 'idle') in ('artisan', 'gather')) then", "and coalesce(v_st.active_kind, 'idle') = 'artisan' then"],
    ['a work pointer under a session may pay', " or coalesce(v_st.active_kind, 'idle') in ('artisan', 'gather')) then", ') then'],
    ['the hunt settle is refused too', "and (coalesce(current_setting('hr.hunt_session', true), '') = '' or coalesce(v_st.active_kind", "and (true or coalesce(v_st.active_kind"],
    ['every gold move is refused', "and (p_delta ? 'accrued_to' or p_delta ? 'workers_accrued_to')\n         and (coalesce", 'and (coalesce'],
    ['the refusal keeps its key', "    'town_window_gold',\n", "    'x_town_window_gold',\n"],
  ].map(([name, find, repl]) => ({ arm: 'OTW-GOLD', name, fn: 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)', find, repl })),
  { arm: 'OTW-GOLD', name: 'a job\'s fee files as the bench tax', fn: 'public.hr_gold_kind(text,text,uuid)', find: '  select case\n', repl: "  select case\n    when p_kind = 'craft' then 'bench_tax'\n" },
  ...['1017-tend-the-field.sql', '1040-rested-bank-cut.sql', '1059-company-trades.sql', '1075-work-blocks-midnight.sql'].map((name) => ({ arm: 'OTW-RETRY', name: name + ' forgets the body it found',
    file: name, find: "    execute current_setting('hr.keep_" + name.slice(0, 4) + "');", repl: '    null;' })),
  { arm: 'OTW-RETRY', name: '1040 remembers nothing', file: '1040-rested-bank-cut.sql', find: "and position('ONE-TOWN-WORK-CUT (1079' in p.prosrc) > 0", repl: 'and false' },
  ...['account_bank', 'market_listings', 'hunt_bag', 'clan_stores'].map((x) => ({ arm: 'OTW-STRANDED', name: 'no refusal for ' + x, text: [`'${x}'`, "'player_inventory'"] })),
  { arm: 'OTW-DARK', name: 'a lit switch is not refused', text: ["if to_regprocedure('public.hr_hearth_fuel_of(text)') is null and (select f.enabled", 'if false and (select f.enabled'] },
  { arm: 'OTW-DARK', name: 'a retry finding its own switch lit is refused too', text: ["if to_regprocedure('public.hr_hearth_fuel_of(text)') is null and (select f.enabled", 'if (select f.enabled'] },
  { arm: 'OTW-DARK', name: 'a dark switch is refused', text: ["is null and (select f.enabled from public.hr_flags f where f.key = 'trade_jobs') then", "is null and (select f.key = 'trade_jobs' from public.hr_flags f where f.key = 'trade_jobs') then"] },
  { arm: 'OTW-DARK', name: 'a retry with the switch off is refused', text: ["if to_regprocedure('public.hr_hearth_fuel_of(text)') is null and (select f.enabled from public.hr_flags f where f.key = 'trade_jobs') then", "if (to_regprocedure('public.hr_hearth_fuel_of(text)') is null) = (select f.enabled from public.hr_flags f where f.key = 'trade_jobs') then"] },
  { arm: 'OTW-DARK', name: 'the first apply does not light it', text: [LIGHT, ''] },
  { arm: 'OTW-DARK', name: 'a retry relights the switch (the first-apply gate is gone)', text: [LIGHT, "update public.hr_flags set enabled = true where key = 'trade_jobs';"] },
  { arm: 'OTW-DARK', name: 'every apply reads as the first', text: ["perform set_config('hr.f79_first', (to_regprocedure('public.hr_hearth_fuel_of(text)') is null)::text, true);", "perform set_config('hr.f79_first', 'true', true);"] },
  { arm: 'OTW-DARK', name: 'no apply reads as the first', text: ["perform set_config('hr.f79_first', (to_regprocedure('public.hr_hearth_fuel_of(text)') is null)::text, true);", "perform set_config('hr.f79_first', 'false', true);"] },
  { arm: 'OTW-STRANDED', name: 'the file deletes a held stack', text: ['-- THE POINTERS.', 'delete from public.account_bank b where not exists (select 1 from public.hr_items t where t.item_id = b.item_id);\n-- THE POINTERS.'] },
  { arm: 'OTW-SKILLS', name: 'the removal is journalled under no name of its own', text: ["'admin', 'one_town_work_cut', jsonb_build_object", "'admin', 'one_town_work_x', jsonb_build_object"] },
  { arm: 'OTW-SKILLS', name: 'the journal loses a row of the removal', text: ["returning s.slot, s.skill_id, s.xp)", "returning s.slot, 'mining'::text as skill_id, s.xp)"] },
  { arm: 'OTW-SKILLS', name: 'a broken hr_skills reads as every skill left', text: ["'inner_flame')) <> 5 then", "'inner_flame')) < 0 then"] },
  { arm: 'OTW-SKILLS', name: 'the removal reaches a combat skill', text: ["'smithing', 'runecrafting')\n               returning", "'smithing', 'runecrafting') or s.skill_id = 'melee'\n               returning"] },
  { arm: 'OTW-POINTERS', name: 'a bench pointer survives', text: ["where active_kind = 'gather' or (active_kind = 'artisan' and public.hr_hearth_fuel_of(active_id) is null)", "where active_kind = 'gather'"] },
  { arm: 'OTW-POINTERS', name: 'a hearth run is cleared too', text: ["(last_activity_kind = 'artisan' and public.hr_hearth_fuel_of(last_activity_id) is null)", "last_activity_kind = 'artisan'"] },
  { arm: 'OTW-LIT', name: 'the switch is not the last statement', text: [LIGHT, LIGHT + '\nselect 1;'] },
  /* 1085's held-goods block (Tyler 2026-11-29, "Delete, journalled"), planted in the file text the arm executes */
  { arm: 'OTW-STRANDED', name: '1085 skips the bag\'s ledger write', file: F85, find: '      from gone g order by g.slot, g.item_id;', repl: '      from gone g where false;' },
  { arm: 'OTW-STRANDED', name: '1085 skips the hunt bags', file: F85, find: 'for r in select distinct h.user_id from public.hunt_bag h where h.item_id <> all (c_keep) loop', repl: 'for r in select distinct h.user_id from public.hunt_bag h where false loop' },
  { arm: 'OTW-STRANDED', name: '1085 skips the clan stores', file: F85, find: 'for r in select distinct h.clan_id from public.clan_stores h where h.item_id <> all (c_keep) loop', repl: 'for r in select distinct h.clan_id from public.clan_stores h where false loop' },
  { arm: 'OTW-STRANDED', name: '1085 journals a row twice', file: F85, find: '      from gone g order by g.id;', repl: '      from gone g cross join generate_series(1, 2) order by g.id;' },
  { arm: 'OTW-STRANDED', name: '1085 refuses a held good again (a human decides)', file: F85, find: '  -- (1) THE BAG\n', repl: "  if v_all <> 0 then raise exception 'STRANDED: held'; end if;\n  -- (1) THE BAG\n" },
  { arm: 'OTW-IN-ORDER-STRANDED', name: 'the worn piece is not journalled', patch: [F85, '      from gone g order by g.slot, g.equip_slot;', '      from gone g where false;'] },
  { arm: 'OTW-IN-ORDER-STRANDED', name: 'the bag is not journalled and the block\'s own §4 is off', patch: [F85,
    ['      from gone g order by g.slot, g.item_id;', '      from gone g where false;'],
    ['      if v_n - (v_led0->>v_t)::bigint <> (v_held->>v_t)::bigint then', '      if false then']] },
  { arm: 'OTW-IN-ORDER-STRANDED', name: 'the open hunt\'s bag is skipped and both checks are off (the hunt\'s end mints it back)', patch: [F85,
    ['for r in select distinct h.user_id from public.hunt_bag h where h.item_id <> all (c_keep) loop', 'for r in select distinct h.user_id from public.hunt_bag h where false loop'],
    ["      if v_n <> 0 then raise exception 'VERIFY: % row(s) of public.% still hold a cut item after the removal'", "      if false then raise exception 'VERIFY: % row(s) of public.% still hold a cut item after the removal'"],
    ['      if v_n - (v_led0->>v_t)::bigint <> (v_held->>v_t)::bigint then', '      if false then'],
    ["      if v_n <> 0 then raise exception 'VERIFY: % row(s) of public.% still hold an item this catalogue removes (%)'", "      if false then raise exception 'VERIFY: % row(s) of public.% still hold an item this catalogue removes (%)'"]] },
  { arm: 'OTW-IN-ORDER-STRANDED', name: 'a retry journals again (the block\'s own §4 off)', patch: [F85,
    ["  -- every touched account's heroes move a version", "  if v_all = 0 then insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta) select distinct l.user_id, l.slot, l.kind, l.intent, l.item_id, l.qty, l.meta from public.player_ledger l where l.kind = 'admin' and l.intent = 'bench_cut_removed'; end if;\n  -- every touched account's heroes move a version"],
    ['      if v_n - (v_led0->>v_t)::bigint <> (v_held->>v_t)::bigint then', '      if false then']] },
  { arm: 'OTW-IN-ORDER-SKILLS', name: '§6 keys on "hr_skills no longer has it" again (the review\'s P2)', patch: [FILE, "'smithing', 'runecrafting') loop", "'smithing', 'runecrafting')\n              and not exists (select 1 from public.hr_skills k where k.skill_id = s.skill_id) loop"] },
];

/* 1079's OWN §8, PROVEN: the defect planted in the file's text (its pins judge only what stands before it) and the apply must refuse it */
const SELF = [
  ['(d) a second harvest replaces the total', 'do update set xp = x.xp + excluded.xp;', 'do update set xp = excluded.xp;', /VERIFY\(d\): a second harvest/],
  ['(d) the harvest\'s fuse is gone', 'if v_day_xp + v_xp > c_day_trade_xp then', 'if false then', /VERIFY\(d\): a harvest over the day's fuse/],
  ['(d) a spent key harvests again', "select public.hr_intent_replay(v_uid, p_slot, p_idem, 'farm_harvest') into v_cached;", 'v_cached := null;', /VERIFY\(d\): a spent key harvested again/],
  ['(d) a hearth window moves gold', "if v_n <> 0 and (p_delta ? 'accrued_to' or p_delta ? 'workers_accrued_to')", 'if false', /VERIFY\(d\): a town window \(accrued_to\)/],
  ['(d) the crew\'s window moves gold', "if v_n <> 0 and (p_delta ? 'accrued_to' or p_delta ? 'workers_accrued_to')", "if v_n <> 0 and (p_delta ? 'accrued_to')", /VERIFY\(d\): a town window \(workers_accrued_to\)/],
  ['(a) a job\'s fee files as the bench tax', "  select case\n    when p_intent like 'tally", "  select case\n    when p_kind = 'craft' then 'bench_tax'\n    when p_intent like 'tally", /VERIFY\(a\): (a job's gold|hr_gold_kind)/],
  ['(a) the fuse has no index', 'create index if not exists player_ledger_farm_harvest_idx', 'create index if not exists player_ledger_farm_x_idx', /VERIFY\(a\): the harvest fuse has no index/],
  ['(c) a client may call the gold kind', 'revoke all on function public.hr_gold_kind(text, text, uuid) from public, anon, authenticated, service_role;', 'grant execute on function public.hr_gold_kind(text, text, uuid) to authenticated;', /VERIFY\(c\): a privileged body/],
];

/* The chain to the file before 1183-presence-batch.sql, replayed once and kept (OTW-RETRY's 1040, each retry rolled back). */
const RETRY_BEFORE_BATCH = '1040-rested-bank-cut.sql', BATCH = '1183-presence-batch.sql';
let PRE_BATCH = null;
async function beforeTheBatch() {
  if (!PRE_BATCH) { const order = (await chainFiles()).map(([name]) => name); PRE_BATCH = (await bootReplay({ upTo: order[order.indexOf(BATCH) - 1] })).db; }
  return PRE_BATCH;
}

/* THE BODIES BEFORE 2342, 2346, 2580 AND 3950: 2342-farm-to-storage.sql edits hr_farm_harvest; 2346-shop-to-storage.sql, 2580-hunt-loot-to-storage.sql
   and 3950-signature-groups.sql
   edit hr_apply, after 1079 pinned them, so on the full chain a retry of 1079 can only refuse by that pin (OTW-DARK judges the refusal). What a retry
   does where it can land is judged on the bodies 1079 knows: each file's own edits taken back, the newest first, and each result held to the md5 that
   file itself expects to find. */
const FARM_SIG = 'public.hr_farm_harvest(integer,integer,uuid)', APPLY_SIG = 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)';
const EDITED_SINCE = [['3950-signature-groups.sql', APPLY_SIG], ['2342-farm-to-storage.sql', FARM_SIG], ['2580-hunt-loot-to-storage.sql', APPLY_SIG], ['2346-shop-to-storage.sql', APPLY_SIG]];
async function farmBefore(db) {
  const defs = new Map();
  const takeBack = async (file, sig, edits, want) => {
    const bad = (why) => { throw Object.assign(new Error(file + ': ' + why), { harness: true }); };
    let def = (await db.query('select pg_get_functiondef($1::regprocedure) d', [sig])).rows[0].d;
    for (const [, was, now] of edits.reverse()) { if (def.split(now).length !== 2) bad('an edit is not in the live body once'); def = def.replace(now, () => was); }
    await db.exec(def);
    const got = (await db.query("select md5(replace(prosrc, chr(13), '')) m from pg_proc where oid = $1::regprocedure", [sig])).rows[0].m;
    if (got !== want) bad('its edits taken back give ' + got + ', not the ' + want + ' it was written on');
    return def;
  };
  await db.query('savepoint farm');
  for (const [file, sig] of EDITED_SINCE) {
    const src = readFileSync(join(ROOT, 'supabase', 'migrations', file), 'utf8').replace(/\r/g, '');
    /* 3950 lists its functions with their one edit each: the signature, the md5 it expects, its own, then the text before and after */
    const row = src.indexOf("    ('" + sig + "', '");
    if (row >= 0) {
      const m = /^ {4}\('[^']+', '([0-9a-f]{32})', '[0-9a-f]{32}',\n\$o\$([\s\S]*?)\$o\$,\n\$n\$([\s\S]*?)\$n\$\)/.exec(src.slice(row));
      if (!m) throw Object.assign(new Error(file + ': no edit of ' + sig + ' to take back'), { harness: true });
      const got = await takeBack(file, sig, [[null, m[2], m[3]]], m[1]);
      defs.set(sig, got);
      continue;
    }
    const s = src.indexOf("v_sig constant text := '" + sig + "'"), block = src.slice(s, src.indexOf('end $mig$;', s));
    const edits = [...block.matchAll(/\(\d+, \$was\$([\s\S]*?)\$was\$, \$now\$([\s\S]*?)\$now\$\)/g)], want = /v_md5 is distinct from '([0-9a-f]{32})'/.exec(block);
    const bad = (why) => { throw Object.assign(new Error(file + ': ' + why), { harness: true }); };
    if (s < 0 || !edits.length || !want) bad('no edits of ' + sig + ' to take back');
    defs.set(sig, await takeBack(file, sig, edits, want[1]));
  }
  await db.query('rollback to savepoint farm');
  return [...defs.values()].map((d) => d + ';').join('\n');
}

/* The chain to the file before the cut, replayed once and kept (OTW-DARK's first applies, each rolled back). */
let PRE = null;
async function beforeTheCut() {
  if (!PRE) { const order = (await chainFiles()).map(([name]) => name); PRE = (await bootReplay({ upTo: order[order.indexOf(FILE) - 1] })).db; }
  return PRE;
}

const NOTES = [];
async function play(db, name, text, files = null) {
  const t = { note: (x) => NOTES.push(x), one: async (sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; } };
  await db.query('begin');
  try {
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [U]);
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'one-town-work-cut') on conflict (user_id) do nothing", [U]);
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [U]);
    const c = await t.one('select public.hr_create_character(0)');
    if (!c || c.ok !== true) throw Object.assign(new Error('hr_create_character refused: ' + js(c)), { harness: true });
    return await ARMS[name](db, text, t, files);
  } catch (e) { if (e.harness) throw e; return ['threw: ' + String(e.message).split('\n')[0].slice(0, 300)]; }
  finally { await db.query('rollback'); }
}

async function main() {
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('one-town-work-cut: HARNESS ' + String(e.message).split('\n')[0]); process.exit(2); }
  await plantFuelRuns(db);
  try {
    if (!process.argv.includes('--mutate')) {
      let red = 0;
      for (const name of Object.keys(ARMS).filter((n) => n !== 'OTW-IN-ORDER-SKILLS')) { const p = await play(db, name, TEXT); red += p.length ? 1 : 0; console.log((p.length ? '✗ ' : '✓ ') + name + (p.length ? ': ' + p.join(' | ') : '')); }
      if (process.argv.includes('--verbose')) for (const x of NOTES) console.log('    retry ' + x);
      console.log('one-town-work-cut: ' + (red ? red + ' arm(s) RED' : 'green'));
      process.exit(red ? 1 : 0);
    }
    let bad = 0;
    for (const m of MUTANTS) {
      /* the control: the arm is green before its mutant, so a red is the mutant's */
      const before = await play(db, m.arm, TEXT);
      if (before.length) { bad++; console.log('✗ ' + m.arm + ' is red with no mutant: ' + before[0]); continue; }
      let after;
      if (m.fn) {
        const def = (await db.query('select pg_get_functiondef($1::regprocedure) d', [m.fn])).rows[0].d;
        if (def.split(m.find).length !== 2) { bad++; console.log('✗ anchor not found once: ' + m.name); continue; }
        await db.exec(def.replace(m.find, () => m.repl));
        after = await play(db, m.arm, TEXT);
        await db.exec(def);
      } else if (m.patch) {
        const pairs = Array.isArray(m.patch[1]) ? m.patch.slice(1) : [[m.patch[1], m.patch[2]]];
        if (m.patch[0] === F85 && pairs.some(([a]) => TEXT85.split(a).length !== 2)) { bad++; console.log('✗ anchor not found once in ' + F85 + ': ' + m.name); continue; }
        PATCH = new Map([[m.patch[0], pairs], ...(m.patch[0] === F85 ? carriersOf(pairs).map((f) => [f, pairs]) : [])]);
        PATCHED85 = m.patch[0] === F85 ? pairs.reduce((x, [a, b]) => x.replace(a, () => b), TEXT85) : null;
        try { after = await play(db, m.arm, TEXT); } finally { PATCH = null; PATCHED85 = null; }
      } else if (m.file) {
        const src = readFileSync(join(ROOT, 'supabase', 'migrations', m.file), 'utf8').replace(/\r/g, '');
        if (src.split(m.find).length !== 2) { bad++; console.log('✗ anchor not found once in ' + m.file + ': ' + m.name); continue; }
        after = await play(db, m.arm, TEXT, { [m.file]: src.replace(m.find, () => m.repl) });
      } else {
        if (m.text[0] && TEXT.split(m.text[0]).length < 2) { bad++; console.log('✗ anchor not found: ' + m.name); continue; }
        after = await play(db, m.arm, TEXT.replace(m.text[0], () => m.text[1]));
      }
      /* a throw is HARNESS, never a catch (tests/_mutant-verdict.mjs) */
      const v = await caseVerdict(async () => after, m.arm), miss = caseMiss(m.name, m.arm, v);
      bad += miss ? 1 : 0;
      console.log(miss ? '✗ ' + miss : '  caught  ' + m.arm + ': ' + m.name + ' (' + v.why.slice(0, 90) + ')');
    }
    for (const [name, find, repl, want] of SELF) {
      let msg = null;
      try { const r = await bootReplay({ patches: new Map([[FILE, [[find, repl]]]]), upTo: FILE }); await r.db.close(); } catch (e) { msg = String(e.message); }
      const caught = msg !== null && want.test(msg);
      bad += caught ? 0 : 1;
      console.log((caught ? '  caught  ' : '✗ ' + (msg === null ? 'APPLIED ' : 'WRONG REASON ')) + '§8 ' + name + (msg ? ' (' + (msg.split('\n').find((l) => /VERIFY|failed/.test(l)) || msg).trim().slice(0, 150) + ')' : ''));
    }
    console.log('one-town-work-cut --mutate: ' + (bad ? bad + ' failure(s)' : 'all ' + (MUTANTS.length + SELF.length) + ' caught'));
    process.exit(bad ? 1 : 0);
  } catch (e) { console.error('one-town-work-cut: HARNESS ' + String(e.message).slice(0, 300)); process.exit(2); }
}
if (isMain(import.meta.url)) await main();
