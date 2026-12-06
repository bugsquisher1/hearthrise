#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/lever-horizon-sweep.mjs — EVERY CLIENT WRITE A SETTLE READS COUNTS FROM THE SEED HORIZON OR WAITS FOR TOWN
// (pre-EA Security review 2026-12-04, part C finding C-2 and part E finding E-2; 1129-carry-horizon.sql, 1130-lever-sweep.sql)
//
//   node tests/lever-horizon-sweep.mjs              the guard
//   node tests/lever-horizon-sweep.mjs --list       every settle-read column a client verb writes, and how each writer is held
//   node tests/lever-horizon-sweep.mjs --selftest   each planted defect turns it red; the clean chain is green
//
// ci-step: db-replay | Lever sweep - every client write a settle reads is refused in a hunt or held to the seed horizon (C-2, E-2)
// ci-run: node tests/lever-horizon-sweep.mjs
// ci-run: node tools/mutant-gate.mjs node tests/lever-horizon-sweep.mjs --selftest
//
// mutant-anchors: none — --selftest plants each defect as a body restated inside a rolled-back transaction on the replay (the bar's hold
//   trigger loses its horizon; hr_imbue_apply and hr_item_lock lose their hunt_open refusal; hr_party_leave_together_set writes the
//   column directly; a NEW client verb writes the leader's line unguarded; hr_talent_build_save saves the walked ground's build mid-hunt,
//   1141-talents-armed.sql); no tracked file is patched
//
// ── WHY ────────────────────────────────────────────────────────────────────
// A settle plays its window from the window's START with the inputs it reads as they stand when it runs, and the browser holds the next
// 32 s of combat seeds. So any input a player can change after seeing a death coming, and that a settle reads back to the window start,
// dodges it (CLAUDE.md §6). 1005-lever-horizon.sql made the rule: a client-writable input a settle reads either REFUSES while a hunt is
// open or COUNTS FROM THE SEED HORIZON. Review part C found the carry (C-1) and three more (C-2) breaking it; part E found a second writer
// of the same column (E-2: the company line). Each was found by reading verbs one by one. This guard finds them by what they WRITE.
//
// ── HOW (derived, never a list of verb names) ──────────────────────────────
//   THE SETTLE'S READS  the functions the edge's settle names (hunt-settle.js HUNT_READ_SQL and HUNT_APPLY_SQL, parsed), closed over every
//                       call and every trigger their writes fire, plus hr_talents_view (the build the engine reads); for each, the columns
//                       of each table it reads that its body names. That is the set of (table, column) a settle reads.
//   THE CLIENT WRITES   every verb `authenticated` may call (hr_client_rpc_baseline), closed over its calls and the triggers its writes
//                       fire (an UPDATE trigger only on its own columns); each `update ... set`, `insert (...)`, `on conflict ... set` and
//                       `delete`'s columns.
//   THE VERDICT         each (verb, column) in both is one of:
//     REFUSES  the verb (or a call at most two deep) answers an open hunt: `'error', 'hunt_open'` / `'party_hunting'` /
//              hr_hunt_open_refusal / hr_reject('hunt_open'), the shapes the chain uses;
//     HOLDS    the write is horizon-held: the table carries a BEFORE trigger whose body counts from the horizon (hr_hunt_setup_hold), or the
//              function that writes the column counts from it itself or one call down (hr_hunt_seed_horizon, hr_hunt_lever_at,
//              hr_hunt_live_horizon_at, hr_hunt_close_at: hr_party_leave_together_put, hr_party_hold_put, hr_hunt_restock, a Leave);
//     ACCEPTED a column named in ACCEPTED below, with the reason the Security review rules on (13-security-list.md S-58);
//   anything else is RED, named with the verb, the column and the function that writes it. An ACCEPTED row no verb still writes is RED
//   too (stale), so the list cannot outlive its reason.
//
// ── WHAT IT CANNOT SEE ─────────────────────────────────────────────────────
// It does not descend into hr_apply (VALUE_DOORS): a NEW client verb that hands hr_apply a fight-stat delta mid-hunt is not seen here.
// It reads SQL text: a column read through dynamic SQL, or a refusal on a path the verb never takes, is not told apart (each would need a
// play test; tests/hunt-sessions-settle.mjs CARRY-HORIZON and NO-DODGE-LEVERS and tests/party-flow.mjs play the live levers). It judges
// shapes, not instants: hr_hunt_lever_at named in a writer is HOLDS, whatever it does with it (the play tests own the instant).
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';

/* THE ACCEPTED COLUMNS: settle-read columns client verbs write mid-hunt, neither refused nor held, each with the reason it is not a dodge
   of a foreseen death, or the finding that says it is open. A `verbs` list scopes a row to those writers; none = every writer. */
export const ACCEPTED = Object.freeze([
  { col: 'player_state.version', why: 'the hero\'s concurrency token: a settle reads it to key its CAS and its intent; a bump moves no fight' },
  { col: 'player_ledger.*', why: 'the journal: a settle reads only rows stamped with its own session (hr.hunt_session), which no client verb writes; a client row is another session\'s or none' },
  { col: 'account_wallet.*', why: 'OPEN (13-security-list.md S-58 R1, raised by lane/sec-fix-c): the account purse, read as the window\'s store budget. Every economy verb of every hero of the account moves it, so it cannot wait for town; a purse drained mid-window ends a store-fed hunt gold_out (a safe end) from the window start, before a death the seeds showed. For the Security review to rule (hold the purse a settle reads to the horizon, or accept)' },
  { col: 'player_inventory.*', why: 'OPEN (S-58 R2): the bag, read for its room (bag_full) and the sell-to-cover stock. Filled from Storage mid-window, a new kind\'s drop ends the hunt bag_full (a safe end) from the window start. For the Security review to rule' },
  { col: 'player_state.bank_cap', why: 'the bag\'s room only ever grows (a bought or earned upgrade): it can delay a bag_full end, never bring one forward' },
  { col: 'player_state.stamina_ms', verbs: ['hr_time_buy'], why: 'bought hunting time (Tyler 2026-11-22, a priced, clamped, journalled block) only lengthens a hunt: it can delay a stamina end, never bring an end forward' },
  { col: 'player_state.stamina_at', verbs: ['hr_time_buy'], why: 'the stamp beside the bought time (above)' },
  { col: 'player_progress.*', verbs: ['hr_farm_harvest', 'hr_farm_harvest_clear', 'hr_farm_harvest_replant', 'hr_farm_plant', 'hr_farm_tend', 'hr_login_claim', 'hr_trait_buy'],
    why: 'a settle reads only the deaths stat rows (kind stat, key deaths); these verbs write farm, login and trait rows' },
  { col: 'hero_plans.*', verbs: ['hr_hunt_risk_set', 'hr_hunt_room_risk_set', 'hr_hunt_party_invite_own'],
    why: 'the plan, not the hunt: hr_danger_freeze freezes the stance and start step on the instance at its first session, and a room\'s Risk in the insert that opens it (Security part C cleared S-17, S-50, H-4)' },
  { col: 'hunt_parties.*', verbs: ['hr_hunt_party_invite_own', 'hr_hunt_party_kick'],
    why: 'a seat added or a party opened changes no open session (a hero joins a hunt only by entering: hr_hunt_enter_check refuses an open one); a kick closes the kicked session at the horizon (hr_hunt_close_at) and its read flag only stops the kicked end sending anyone home, which can bring no end forward' },
  { col: 'hunt_party_members.*', verbs: ['hr_hunt_party_invite_own', 'hr_hunt_party_kick'], why: 'the seats, as hunt_parties above' },
  { col: 'player_item_rules.*', verbs: ['hr_hunt_preset_apply'],
    why: 'a setup writes each rule\'s restock count only: locked and loot_rule pass through hr_item_rule_put as the row holds them' },
  { col: 'trait_pieces.*', verbs: ['hr_chest_open', 'hr_piece_sell'],
    why: 'a settle reads only worn pieces (hr_worn_traits_of): a sale refuses a worn piece (piece_worn), and a Chest\'s Signature lands unworn (1142, worn_slot null); wearing it is hr_piece_wear, which answers hunt_open' },
  { col: 'player_training_gear.*', verbs: ['hr_training_gear_open', 'hr_training_gear_switch'],
    why: 'training gear plays only on a yard, where nobody dies (hr_hunt_close_at closes a yard at the press); its item hours are server-banked and spent once' },
  { col: 'hero_talents.*', verbs: ['hr_gm_grant_level', 'hr_recruit_company'], why: 'a GM hero never hunts (the GM wall trigger, Security part C S-21); a recruited hero is new, with no hunt' },
  { col: 'player_state.level_xp', verbs: ['hr_gm_grant_level', 'hr_recruit_company'], why: 'as hero_talents above' },
  ...['player_state.*', 'player_equipment.*', 'player_skills.*'].map((col) => ({ col, verbs: ['hr_create_character', 'hr_create_hero', 'hr_recruit_company'],
    why: 'a hero these verbs create is new: it has no hunt open, so no settle reads it yet' })),
]);

/* THE VALUE DOOR: hr_apply applies whatever delta its caller builds (gold, items, XP, gear, buffs, the journal), so its writes are its
   caller's, not its own: the sweep does not descend into it (every column it can write would read as written by all of its ~80 callers).
   What a client verb's delta may carry mid-hunt is the rest of the rule: a fight stat (gear, a buff, health) is refused in a hunt upstream
   (the edge's eat and equip, hr_piece_wear); a client delta's gold and items are the purse and the bag (ACCEPTED, open). See WHAT IT
   CANNOT SEE. */
const VALUE_DOORS = ['hr_apply'];
/* the read's door, not its input: the rate gate (HUNT_READ_SQL's first term) can refuse an ask, never shape a window */
const DOOR = ['hr_rate_gate'];
const HORIZON = /\bhr_hunt_(?:seed_horizon|lever_at|live_horizon_at|close_at)\s*\(/;
const REFUSAL = /'error'\s*,\s*'(?:hunt_open|party_hunting)'|\bhr_hunt_open_refusal\s*\(|\bhr_reject\s*\(\s*'hunt_open'/;
const strip = (s) => String(s).replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
const sqlFns = (s) => [...String(s).matchAll(/public\.(hr_[a-z0-9_]+)\s*\(/g)].map((m) => m[1]);

/** The model of the chain: every public function's body, its calls, its reads and writes by column, the triggers. */
export async function modelOf(db, root) {
  const q = async (s, p) => (await db.query(s, p)).rows;
  const HS = await import(pathToFileURL(join(root, 'supabase', 'functions', 'hr-accrue', 'hunt-settle.js')).href);
  const cols = new Map();
  for (const r of await q(`select table_name t, column_name c from information_schema.columns where table_schema = 'public'`)) {
    if (!cols.has(r.t)) cols.set(r.t, new Set());
    cols.get(r.t).add(r.c);
  }
  const src = new Map();
  for (const f of await q(`select p.proname, p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`)) {
    src.set(f.proname, (src.get(f.proname) || '') + '\n' + strip(f.prosrc));
  }
  const calls = new Map(), reads = new Map(), writes = new Map();
  const word = (c) => new RegExp('\\b' + c + '\\b');
  for (const [n, s] of src) {
    calls.set(n, new Set([...s.matchAll(/\b(hr_[a-z0-9_]+)\s*\(/g)].map((m) => m[1]).filter((x) => x !== n && src.has(x))));
    const rd = new Map();
    for (const m of s.matchAll(/\b(?:from|join)\s+(?:public\.)?([a-z_][a-z0-9_]*)\b/gi)) {
      const t = m[1].toLowerCase();
      if (cols.has(t) && !rd.has(t)) rd.set(t, new Set([...cols.get(t)].filter((c) => word(c).test(s))));
    }
    reads.set(n, rd);
    const w = [];
    const add = (t, op, cs) => { t = t.toLowerCase(); if (cols.has(t)) w.push({ t, op, cols: new Set(cs.map((c) => c.trim().toLowerCase()).filter((c) => cols.get(t).has(c))) }); };
    for (const m of s.matchAll(/\bupdate\s+(?:public\.)?([a-z_][a-z0-9_]*)(?:\s+(?:as\s+)?[a-z_][a-z0-9_]*)?\s+set\s+([\s\S]*?)(?=\bwhere\b|\breturning\b|\bfrom\b|;|$)/gi)) {
      add(m[1], 'update', [...m[2].matchAll(/(?:^|,)\s*([a-z_][a-z0-9_]*)\s*=/gi)].map((x) => x[1]));
    }
    for (const m of s.matchAll(/\binsert\s+into\s+(?:public\.)?([a-z_][a-z0-9_]*)(?:\s+as\s+[a-z_]+)?\s*\(([^)]*)\)([\s\S]*?)(?=;|$)/gi)) {
      add(m[1], 'insert', m[2].split(','));
      const up = /\bdo\s+update\s+set\s+([\s\S]*?)(?=\bwhere\b|\breturning\b|$)/i.exec(m[3]);
      if (up) add(m[1], 'update', [...up[1].matchAll(/(?:^|,)\s*([a-z_][a-z0-9_]*)\s*=/gi)].map((x) => x[1]));
    }
    for (const m of s.matchAll(/\bdelete\s+from\s+(?:public\.)?([a-z_][a-z0-9_]*)/gi)) if (cols.has(m[1].toLowerCase())) add(m[1], 'delete', [...cols.get(m[1].toLowerCase())]);
    writes.set(n, w);
  }
  /* triggers: table -> [{ fn, before, ins, upd, del, cols (update of; empty = any) }] */
  const trg = new Map();
  for (const t of await q(`select c.relname tbl, p.proname fn, t.tgtype::int tt,
                                  coalesce((select array_agg(a.attname::text) from pg_attribute a where a.attrelid = t.tgrelid and a.attnum = any (t.tgattr)), '{}') as ucols
                             from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid
                             join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and not t.tgisinternal`)) {
    if (!trg.has(t.tbl)) trg.set(t.tbl, []);
    trg.get(t.tbl).push({ fn: t.fn, before: (t.tt & 2) !== 0, ins: (t.tt & 4) !== 0, del: (t.tt & 8) !== 0, upd: (t.tt & 16) !== 0, ucols: new Set(t.ucols) });
  }
  const fires = (w) => (trg.get(w.t) || []).filter((g) => (w.op === 'insert' && g.ins) || (w.op === 'delete' && g.del)
    || (w.op === 'update' && g.upd && (!g.ucols.size || [...w.cols].some((c) => g.ucols.has(c)))));
  /* the closure of `roots` over calls and fired triggers; `edges` notes how each function was reached */
  const closure = (roots, viaTriggers = true, leaves = []) => {
    const seen = new Set(); const st = [...roots];
    while (st.length) {
      const f = st.pop();
      if (seen.has(f) || !src.has(f)) continue;
      seen.add(f);
      if (leaves.includes(f)) continue;
      for (const c of calls.get(f) || []) st.push(c);
      if (viaTriggers) for (const w of writes.get(f) || []) for (const g of fires(w)) st.push(g.fn);
    }
    return seen;
  };
  const roots = [...new Set([...sqlFns(HS.HUNT_READ_SQL).filter((f) => !DOOR.includes(f)), 'hr_talents_view'])];
  const settleFns = closure(roots, false);
  const R = new Map();
  for (const f of settleFns) for (const [t, cs] of reads.get(f)) {
    if (!R.has(t)) R.set(t, new Set());
    for (const c of cs) R.get(t).add(c);
  }
  return { src, calls, reads, writes, trg, fires, closure, roots, settleFns, R, cols };
}

const acceptedFor = (verb, t, c) => ACCEPTED.find((a) => (a.col === t + '.' + c || a.col === t + '.*') && (!a.verbs || a.verbs.includes(verb)));

/** The verdict over the chain in `db`: { rows: [{ verb, col, by, how }], red: [strings], stale: [cols] }. */
export async function sweep(db, root) {
  const M = await modelOf(db, root);
  const verbs = (await db.query(`select distinct proname from public.hr_client_rpc_baseline where grantee = 'authenticated' order by 1`)).rows.map((r) => r.proname);
  const near = (f, depth) => { const out = new Set([f]); let edge = [f]; for (let d = 0; d < depth; d++) { const nx = []; for (const x of edge) for (const c of M.calls.get(x) || []) if (!out.has(c)) { out.add(c); nx.push(c); } edge = nx; } return out; };
  const refuses = (verb) => [...near(verb, 2)].some((f) => REFUSAL.test(M.src.get(f) || ''));
  const heldTable = (t) => (M.trg.get(t) || []).some((g) => g.before && HORIZON.test(M.src.get(g.fn) || ''));
  const heldWriter = (f) => [...near(f, 1)].some((x) => HORIZON.test(M.src.get(x) || ''));
  const rows = [], red = [], used = new Set();
  for (const verb of verbs) {
    const fns = M.closure([verb], true, VALUE_DOORS);
    for (const f of fns) for (const w of (VALUE_DOORS.includes(f) ? [] : M.writes.get(f) || [])) {
      const rc = M.R.get(w.t);
      if (!rc) continue;
      for (const c of w.cols) {
        if (!rc.has(c)) continue;
        let how = null;
        if (refuses(verb)) how = 'REFUSES';
        else if (heldTable(w.t) || heldWriter(f)) how = 'HOLDS';
        else { const a = acceptedFor(verb, w.t, c); if (a) { how = 'ACCEPTED'; used.add(a.col); } }
        rows.push({ verb, col: w.t + '.' + c, by: f, how });
        if (!how) red.push(`${verb} writes ${w.t}.${c} (in ${f}), which a settle reads, with no hunt refusal, no horizon hold and no ACCEPTED reason`);
      }
    }
  }
  const stale = ACCEPTED.filter((a) => !used.has(a.col)).map((a) => a.col);
  return { rows, red: [...new Set(red)], stale, model: M };
}

/* THE PLAY (C-2, C-4, E-2, every verb 1130-lever-sweep.sql refuses, called the way a client calls it): a hero with its hunt open (the
   switches lit inside the rolled-back transaction) asks each verb that answers hunt_open, and each answers hunt_open and moves nothing; the
   same hero in town is not refused it (control). C-4: two stoke rules under two keys, then the FIRST key again: it answers its stored
   answer and the newer rule stands. Returns the problems. */
export async function play(db) {
  const problems = [];
  const one = async (s, p) => { const r = (await db.query(s, p)).rows[0]; return r ? Object.values(r)[0] : undefined; };
  const U = '000000c1-0000-4000-a000-00001130a001';
  const key = () => crypto.randomUUID();
  await db.query('begin');
  try {
    await db.query("update public.hr_flags set enabled = true where key in ('temper_steps', 'inner_flame')");
    await db.query('update public.hr_talent_rules set live = true where id');
    await db.query('update public.hr_hunt_config set enabled = true where id');
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [U]);
    await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'lever-horizon-sweep play') on conflict (user_id) do nothing`, [U]);
    await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [U]);
    const c = await one('select public.hr_create_character(0)');
    if (!c || !(c.ok === true || c.created === true)) return [`HARNESS: hr_create_character answered ${JSON.stringify(c)}`];
    const item = await one('select item_id from public.hr_items order by item_id limit 1');
    const eslot = await one('select equip_slot from public.hr_temper_slots order by equip_slot limit 1');
    const ground = await one('select g.hunt_id from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id order by coalesce(h.band_min, 0), g.hunt_id limit 1');
    const ASK = [
      ['hr_temper_rank', 'select public.hr_temper_rank(0, $1, 0, $2::uuid)', () => [eslot, key()]],
      ['hr_temper_seat', 'select public.hr_temper_seat(0, $1, 0, $2::uuid)', () => [eslot, key()]],
      ['hr_talent_spend', 'select public.hr_talent_spend(0, $1, null, $2::uuid)', () => ['no_such_node', key()]],
      ['hr_talent_spend_plan', 'select public.hr_talent_spend_plan(0, $1, $2::uuid)', () => [ground, key()]],
      ['hr_talent_spend_suggested', `select public.hr_talent_spend_suggested(0, 'solo', $1::uuid)`, () => [key()]],
      ['hr_talent_auto_set', `select public.hr_talent_auto_set(0, 'solo', $1::uuid)`, () => [key()]],
      ['hr_talent_reset', 'select public.hr_talent_reset(0, 0, $1::uuid)', () => [key()]],
      /* 1141-talents-armed.sql: the saved build the standing rule walks while the hero hunts (the hunted ground's) is saved in town only */
      ['hr_talent_build_save', `select public.hr_talent_build_save(0, $1, '{"mend.r1": true}'::jsonb, $2::uuid)`, () => [ground, key()]],
      ['hr_item_lock', 'select public.hr_item_lock(0, $1, true, $2::uuid)', () => [item, key()]],
      ['hr_item_lock_many', 'select public.hr_item_lock_many(0, $1::jsonb, true, $2::uuid)', () => [JSON.stringify([item]), key()]],
      ['hr_loot_plan_copy', 'select public.hr_loot_plan_copy(0, 1, $1::uuid)', () => [key()]],
      ['hr_loot_rule_set', `select public.hr_loot_rule_set(0, $1, 'keep', $2::uuid)`, () => [item, key()]],
      ['hr_companion_equip', 'select public.hr_companion_equip(0, null, true)', () => []],
      ['hr_flame_stoke_set', `select public.hr_flame_stoke_set('{"keep": "off"}'::jsonb, 0, $1::uuid)`, () => [key()]],
    ];
    const ask = async (sql, args) => { await db.query('delete from public.hr_rate_counters where user_id = $1', [U]); return one(sql, args); };
    /* CONTROL, in town: none of them answers hunt_open (each may refuse for its own reasons: a quote, a node, a source) */
    await db.query('savepoint town');
    for (const [verb, sql, args] of ASK) {
      const r = await ask(sql, args());
      if (r && r.error === 'hunt_open') problems.push(`${verb}: CONTROL: answered hunt_open in town`);
    }
    await db.query('rollback to savepoint town');
    /* C-4: one key, one rule (in town) */
    const k1 = key();
    const r1 = await ask(`select public.hr_flame_stoke_set('{"keep": "off"}'::jsonb, 0, $1::uuid)`, [k1]);
    const r2 = await ask(`select public.hr_flame_stoke_set('{"keep": "full"}'::jsonb, 0, $1::uuid)`, [key()]);
    const r3 = await ask(`select public.hr_flame_stoke_set('{"keep": "off"}'::jsonb, 0, $1::uuid)`, [k1]);
    const kept = await one('select stoke->>\'keep\' from public.company_flame where user_id = $1', [U]);
    if (!r1 || r1.ok !== true || !r2 || r2.ok !== true) problems.push(`C-4: CONTROL: the two stoke rules answered ${JSON.stringify(r1)} / ${JSON.stringify(r2)}`);
    else if (kept !== 'full' || !r3 || r3.ok !== true || (r3.stoke && r3.stoke.keep) !== 'off') {
      problems.push(`C-4: a late retry of the first stoke key answered ${JSON.stringify(r3).slice(0, 160)} and left the rule ${kept}, want its stored answer and the newer rule (full) standing`);
    }
    /* the hunt open: every one answers hunt_open, and its table is unmoved */
    const e = await ask('select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [ground, '[]', key()]);
    if (!e || e.ok !== true) return [...problems, `HARNESS: hr_hunt_enter answered ${JSON.stringify(e).slice(0, 200)}`];
    const image = () => one(`select md5(concat_ws('|', (select jsonb_agg(t order by t.equip_slot) from public.hero_temper t where t.user_id = $1),
        (select jsonb_agg(t) from public.hero_talents t where t.user_id = $1), (select talent_auto from public.player_state where user_id = $1 and slot = 0),
        (select jsonb_agg(b.nodes order by b.hunt_id) from public.hero_talent_builds b where b.user_id = $1),
        (select jsonb_agg(r order by r.item_id) from public.player_item_rules r where r.user_id = $1),
        (select companion_equipped from public.player_state where user_id = $1 and slot = 0), (select stoke::text from public.company_flame where user_id = $1)))`, [U]);
    const before = await image();
    for (const [verb, sql, args] of ASK) {
      const r = await ask(sql, args());
      if (!r || r.error !== 'hunt_open') problems.push(`${verb}: with the hero's hunt open it answered ${JSON.stringify(r).slice(0, 200)}, not hunt_open`);
    }
    if (await image() !== before) problems.push('a verb refused hunt_open moved what a settle reads');
  } finally {
    await db.query('rollback');
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
  return problems;
}

const PLAY_VERBS = 14;
/* the play's plants (each restated over the whole chain, put back after) */
const PLAY_PLANTS = [
  { name: 'hr_talent_build_save saves the walked ground\'s build mid-hunt again (1141: the standing rule\'s plan, held for the hunt)',
    fn: 'public.hr_talent_build_save(integer,text,jsonb,uuid)',
    find: "    v_r := public.hr_hunt_open_refusal('talent_build', v_uid, p_slot);\n    if v_r is not null then return v_r; end if;\n", replace: '' },
  { name: 'hr_temper_rank answers an open hunt again (C-2, dark)', fn: 'public.hr_temper_rank(integer,text,bigint,uuid)',
    find: '  v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);\n  if v_r is not null then return v_r; end if;\n', replace: '' },
  { name: 'hr_flame_stoke_set records its key no more (C-4: a late retry overwrites the newer rule)', fn: 'public.hr_flame_stoke_set(jsonb,integer,uuid)',
    find: '  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)\n    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;\n', replace: '' },
];
/* --selftest: each plant is one body restated (or one verb added) in a rolled-back transaction; each must turn the sweep red */
const PLANTS = [
  { name: 'the bar\'s hold trigger loses its horizon (hr_hunt_setup_hold: the setup held to now, so a bar change plays at once)',
    fn: 'public.hr_hunt_setup_hold()', find: 'v_until := greatest(public.hr_hunt_seed_horizon(v_s.id),', replace: 'v_until := greatest(now(),' },
  { name: 'hr_imbue_apply loses its hunt_open refusal', fn: 'public.hr_imbue_apply(integer,text,text,bigint,uuid)',
    find: "'error', 'hunt_open'", replace: "'error', 'busy'" },
  { name: 'hr_item_lock loses its hunt_open refusal (E-2)', fn: 'public.hr_item_lock(integer,text,boolean,uuid)',
    find: "  v_r := public.hr_hunt_open_refusal('item_lock', v_uid, p_slot);\n  if v_r is not null then return v_r; end if;\n", replace: '' },
  { name: 'hr_party_leave_together_set writes the leader\'s line directly again (C-2)', fn: 'public.hr_party_leave_together_set(integer,boolean,uuid)',
    find: '  perform public.hr_party_leave_together_put(v_uid, p_slot, p_on);', replace: '  update public.player_state set party_leave_together = p_on where user_id = v_uid and slot = p_slot;' },
  { name: 'hr_company_line_set writes every hero\'s line directly again (E-2)', fn: 'public.hr_company_line_set(text,text,uuid)',
    find: "        perform public.hr_party_leave_together_put(v_uid, v_slot, p_value = 'all_home');",
    replace: "        update public.player_state set party_leave_together = (p_value = 'all_home') where user_id = v_uid and slot = v_slot;" },
  { name: 'hr_companion_equip loses its hunt_open refusal (the companion\'s perk)', fn: 'public.hr_companion_equip(integer,text,boolean)',
    find: "    return public.hr_hunt_open_refusal('companion_equip', v_uid, p_slot); end if;", replace: '    return null; end if;' },
  { name: 'a NEW client verb writes the leader\'s line with no refusal and no hold (found by its column, not its name)', sql: `
      create function public.hr_zz_sweep_probe_line(p_slot int, p_on boolean) returns jsonb language plpgsql security definer
        set search_path = public, pg_catalog as $f$ begin
        update public.player_state set party_leave_together = p_on where user_id = auth.uid() and slot = p_slot;
        return jsonb_build_object('ok', true); end $f$;
      grant execute on function public.hr_zz_sweep_probe_line(int, boolean) to authenticated;
      insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values ('hr_zz_sweep_probe_line', 'p_slot integer, p_on boolean', 'authenticated', 'lever-horizon-sweep --selftest plant');` },
];

async function main() {
  const { bootReplay, closeReplays, ROOT } = await import('./schema-replay.mjs');
  let db;
  try { ({ db } = await bootReplay({})); } catch (e) { console.error(`✗ HARNESS: the chain would not replay: ${String(e.message).slice(0, 400)}`); process.exit(2); }
  const one = async (s, p) => { const r = (await db.query(s, p)).rows[0]; return r ? Object.values(r)[0] : undefined; };
  try {
    if (process.argv.includes('--selftest')) {
      let bad = 0;
      const clean = await sweep(db, ROOT);
      if (clean.red.length || clean.stale.length) { console.error(`✗ CONTROL: the clean chain is red: ${clean.red.length + clean.stale.length}`); bad++; }
      else console.log(`✓ CONTROL: the clean chain is green (${clean.rows.length} settle-read writes judged)`);
      for (const p of PLANTS) {
        await db.query('begin');
        try {
          if (p.sql) await db.exec(p.sql);
          else {
            const def = String(await one('select pg_get_functiondef($1::regprocedure)', [p.fn])).split('\r').join('');
            if (def.split(p.find).length !== 2) { console.error(`✗ plant "${p.name}": its anchor is not in ${p.fn} exactly once`); bad++; continue; }
            await db.exec(def.replace(p.find, () => p.replace));
          }
          const v = await sweep(db, ROOT);
          if (v.red.length || v.stale.length) console.log(`✓ red on: ${p.name}\n    ${(v.red[0] || 'stale ' + v.stale[0]).slice(0, 220)}`);
          else { console.error(`✗ stayed GREEN on: ${p.name}`); bad++; }
        } finally { await db.query('rollback'); }
      }
      const cleanPlay = await play(db);
      if (cleanPlay.length) { console.error(`✗ CONTROL: the play is red on the clean chain: ${cleanPlay[0]}`); bad++; }
      for (const p of PLAY_PLANTS) {
        const def = String(await one('select pg_get_functiondef($1::regprocedure)', [p.fn])).split('\r').join('');
        if (def.split(p.find).length !== 2) { console.error(`✗ plant "${p.name}": its anchor is not in ${p.fn} exactly once`); bad++; continue; }
        await db.exec(def.replace(p.find, () => p.replace));
        try {
          const pr = await play(db);
          if (pr.length) console.log(`✓ the play is red on: ${p.name}\n    ${pr[0].slice(0, 220)}`);
          else { console.error(`✗ the play stayed GREEN on: ${p.name}`); bad++; }
        } finally { await db.exec(def); }
      }
      const n = PLANTS.length + PLAY_PLANTS.length;
      console.log(bad ? `lever-horizon-sweep --selftest: ${bad} plant(s) survived` : `lever-horizon-sweep --selftest: all ${n} plants caught`);
      process.exit(bad ? 1 : 0);
    }
    const v = await sweep(db, ROOT);
    if (process.argv.includes('--list')) {
      const by = new Map();
      for (const r of v.rows) { const k = r.col + '  ' + (r.how || 'RED'); if (!by.has(k)) by.set(k, new Set()); by.get(k).add(r.verb); }
      for (const [k, vs] of [...by].sort()) console.log(k.padEnd(60), [...vs].sort().join(' '));
      console.log(`roots: ${v.model.roots.join(' ')}; ${v.model.settleFns.size} settle functions`);
    }
    for (const r of v.red) console.error('✗ ' + r);
    for (const c of v.stale) console.error(`✗ ACCEPTED row ${c} is stale: no client verb writes it any more (drop the row)`);
    const n = new Set(v.rows.map((r) => r.verb)).size;
    const pr = await play(db);
    for (const p of pr) console.error('✗ PLAY: ' + p);
    if (v.red.length || v.stale.length || pr.length) { console.error(`lever-horizon-sweep: ${v.red.length + v.stale.length + pr.length} problem(s)`); process.exit(1); }
    console.log(`✓ the play: ${PLAY_VERBS} verbs answer hunt_open with the hero's hunt open, none in town; a stoke key replays its answer (C-4)`);
    console.log(`✓ lever-horizon-sweep: ${v.rows.length} settle-read writes by ${n} client verbs, each refused in a hunt, held to the horizon or ACCEPTED`);
    process.exit(0);
  } finally { await db.close?.(); await closeReplays?.(); }
}

if (isMain(import.meta.url)) main();
