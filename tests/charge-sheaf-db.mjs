#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/charge-sheaf-db.mjs — THE SERVER SELLS A STORE CHARGE IN A SHEAF, PROVES THE CARRY AND BILLS THE BUYS, ON BOTH DOORS
// (1097-charge-sheaf.sql, hr_hunt_basic_supplies.sheaf in 1069's catalogue; lane/charge-sheaf, systems-engineer, 2026-11-30; the game
// designer's ruling, CONFLICTS 2026-11-29 lane/lone-ranged; CLAUDE.md section 4 both paths).
//
// THE MEASURE: the replayed chain (PGlite), the shipped world tick and the viewed hello (tools/settle-cost.mjs prepare), the real engine,
// pinned dice. A lone Ranger on the Glade at Level 20, a Shortbow with Iron Arrows loaded and none carried (every shot is the store's
// Plain Iron Arrows), seven and a half minutes: the browser closed (the tick's `fire` door, 90 s windows) and the hunt viewed (the `viewed` door,
// 30 s windows). Each door is played twice from one anchor: as shipped, and with every store row's sheaf set to 1 in the replay (the
// CONTROL: gold never binds, so the fight is the same, and every store use is a buy).
//   CSDB-PROOF  the live hr_charge_carry on probes: honest windows answer their store uses a kind, and a carry never bought, a buy beside
//               a use in hand, more carried than a buy gives, a meal carried and a row of no catalogue are refused bad_carry
//   CSDB-READ   the engine's input (hr_hunt_member_read): every store row carries the catalogue's sheaf, and `carry` is the session's stored
//               carry (hunt_session_tally.carry)
//   CSDB-SHEAF  per charge row, the server's buys (hunt_session_tally.bought) are ceil(the control's buys / sheaf), and the stored carry is
//               the sheaf's rest (buys x sheaf - uses, under a sheaf): the carry rode every settle window, on both doors
//   CSDB-BILL   every supply_buy row debits exactly its items' qty x price, and the buys it journals sum to the tally's
//   CSDB-DOORS  the closed and the viewed hunt end with the same buys and the same carry (one engine, any cut)
//   CSDB-REFUSED no window was refused, either run, either door
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
//
//   node tests/charge-sheaf-db.mjs            the guard
//   node tests/charge-sheaf-db.mjs --mutate   each SQL mutant, planted in a live body on a booted replay, turns its own arm red
//
// mutant-anchors: none — every mutant is planted in a live function body read from the booted replay (pg_get_functiondef); no tracked
//   file is patched
// ci-step: db-replay-17 | Store charge sheaf - the server proves the carry and bills the buys, closed and viewed (1097)
// ci-run: node tests/charge-sheaf-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/charge-sheaf-db.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { BASIC_SUPPLIES, BASIC_INDEX, sheafOf } from '../src/data/supply-basics.js';

const ANCHOR = Date.UTC(2026, 10, 1, 12, 0, 0);
const GROUND = 'mosslight_glade', LEVEL = 20;
const GEAR = Object.freeze({ weapon: 'shortbow', ammo: 'iron_arrows' });
const ARROW = BASIC_SUPPLIES.find((b) => b.kind === 'ammo' && b.partner === 'iron_arrows').id;
/* the two doors over the same seven and a half minutes (the warm window and the steps): the tick's 90 s windows, the viewed hello's 30 s */
export const DOORS = Object.freeze({ fire: { windows: 4, windowMs: 90000 }, viewed: { windows: 14, windowMs: 30000 } });
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const isCharge = (id) => !!BASIC_INDEX[id] && BASIC_INDEX[id].kind === 'ammo';

/* CSDB-PROOF: the live proof on probes (the file's own §4 cases), any sheaf */
async function proof(db) {
  const problems = [];
  const arrow = await one(db, `select basic_id from public.hr_hunt_basic_supplies where kind = 'ammo' order by sheaf desc, basic_id limit 1`);
  const S = Number(await one(db, 'select sheaf from public.hr_hunt_basic_supplies where basic_id = $1', [arrow]));
  const meal = await one(db, `select basic_id from public.hr_hunt_basic_supplies where kind = 'heal' order by basic_id limit 1`);
  const A = (n) => ({ [arrow]: n }), M = (n) => ({ [meal]: n });
  const cases = [
    ['a buy, a shot, the rest carried', {}, A(1), A(S - 1), { ammo: 1 }],
    ['two buys, every use spent', {}, A(2), {}, { ammo: 2 * S }],
    ['the carry spent, no buy', A(S - 1), {}, {}, { ammo: S - 1 }],
    ['held, unspent', A(S - 1), {}, A(S - 1), { ammo: 0 }],
    ['the carry first, then a buy', A(S - 1), A(1), {}, { ammo: 2 * S - 1 }],
    ['a meal: a buy a use', {}, M(3), {}, { heal: 3 }],
    ['a carry past the sheaf spends down', A(S + 3), {}, A(2), { ammo: S + 1 }],
    ['carried, never bought', {}, {}, A(1), null],
    ['a buy beside a use in hand', A(S - 1), A(1), A(S), null],
    ['more carried than a buy gives', {}, A(1), A(S), null],
    ['a meal carried', {}, M(1), M(1), null],
    ['a row of no catalogue', {}, {}, { no_such_row: 1 }, null],
  ];
  for (const [name, c0, buys, c1, want] of cases) {
    let got;
    try { got = await one(db, 'select public.hr_charge_carry($1::jsonb, $2::jsonb, $3::jsonb)', [JSON.stringify(c0), JSON.stringify(buys), JSON.stringify(c1)]); }
    catch (e) { got = { refused: String(e && e.message) }; }
    const ok = want === null ? got && got.refused === 'bad_carry' : JSON.stringify(got) === JSON.stringify(want);
    if (!ok) problems.push(`CSDB-PROOF ${name}: ${JSON.stringify(c0)} / ${JSON.stringify(buys)} / ${JSON.stringify(c1)} answered ${JSON.stringify(got)}, want ${want === null ? 'bad_carry' : JSON.stringify(want)}`);
  }
  return problems;
}

/* One door, one run: the hunt's server rows at its end */
async function play(db, which, control) {
  if (control) await db.query('update public.hr_hunt_basic_supplies set sheaf = 1');
  const d = DOORS[which];
  const run = await prepare({ heroes: 1, windows: d.windows, windowMs: d.windowMs, hunt: GROUND, door: which, still: true, db, level: LEVEL, anchorMs: ANCHOR, gear: GEAR });
  const sid = run.sessions[0];
  const after0 = Number(await one(db, 'select coalesce(max(id), 0) from public.player_ledger'));
  /* a window the server refuses outright (the harness's "settled nothing") is the run's verdict, never a harness fault */
  try { await run.warm(); for (let w = 2; w <= d.windows + 1; w++) await run.step(w); } catch (e) { return { threw: String(e && e.message).slice(0, 200) }; }
  const tally = (await db.query('select bought, carry from public.hunt_session_tally where session_id = $1', [sid])).rows[0] || {};
  const read = await one(db, 'select public.hr_hunt_member_read(s) from public.hunt_sessions s where s.id = $1', [sid]);
  const sheaves = Object.fromEntries((await db.query('select basic_id, sheaf from public.hr_hunt_basic_supplies')).rows.map((r) => [r.basic_id, Number(r.sheaf)]));
  const ledger = (await db.query(`select gold, meta from public.player_ledger where session_id = $1 and intent = 'supply_buy' and id > $2 order by id`, [sid, after0 - 1])).rows;
  const refused = Number(await one(db, 'select refusals from public.hunt_instances where id = $1', [run.instance]));
  const ended = await one(db, 'select end_reason from public.hunt_sessions where id = $1', [sid]);
  return { bought: tally.bought || {}, carry: tally.carry || {}, read, sheaves, ledger, refused, ended };
}

/* One door: shipped and control, judged */
async function door(boot, which) {
  const problems = [];
  const tag = (arm) => arm + ' ' + which + ':';
  const two = await play((await boot()).db, which, false);
  const ctl = await play((await boot()).db, which, true);
  for (const [k, r] of [['shipped', two], ['control', ctl]]) if (r.threw) problems.push(`${tag('CSDB-REFUSED')} the ${k} run's settle was refused: ${r.threw}`);
  if (two.threw || ctl.threw) return { problems, two, ctl };
  for (const [k, r] of [['shipped', two], ['control', ctl]]) if (r.refused !== 0) problems.push(`${tag('CSDB-REFUSED')} the ${k} run had ${r.refused} window(s) refused`);
  /* CSDB-READ */
  const basics = (two.read && two.read.basics) || {};
  const off = Object.entries(two.sheaves).filter(([id, s]) => !basics[id] || basics[id].sheaf !== s || s !== sheafOf(BASIC_INDEX[id] || {}));
  if (!Object.keys(basics).length || off.length) problems.push(`${tag('CSDB-READ')} the engine is handed ${off.slice(0, 3).map(([id, s]) => id + ' sheaf ' + (basics[id] && basics[id].sheaf) + ' (catalogue ' + s + ', data ' + sheafOf(BASIC_INDEX[id] || {}) + ')').join(', ') || 'no store rows'}`);
  if (!two.read || JSON.stringify(two.read.carry) !== JSON.stringify(two.carry)) problems.push(`${tag('CSDB-READ')} the engine is handed carry ${JSON.stringify(two.read && two.read.carry)}, the session stores ${JSON.stringify(two.carry)}`);
  /* CSDB-SHEAF */
  const uses = ctl.bought[ARROW] || 0;
  if (!(uses > 20)) problems.push(`${tag('CSDB-SHEAF')} CONTROL: the hunt sold one a use bought ${JSON.stringify(ctl.bought)} (want store arrows; it ended ${ctl.ended})`);
  for (const id of new Set([...Object.keys(ctl.bought), ...Object.keys(two.bought), ...Object.keys(two.carry)])) {
    const S = two.sheaves[id], u = Number(ctl.bought[id] || 0), p = Number(two.bought[id] || 0), c = Number(two.carry[id] || 0);
    const want = isCharge(id) ? Math.ceil(u / S) : u;
    if (p !== want || p * S - u !== c || !(c < S)) problems.push(`${tag('CSDB-SHEAF')} ${u} store uses of ${id} took ${p} buys holding ${c} after, want ${want} buys holding ${want * S - u} (sheaf ${S})`);
  }
  /* CSDB-BILL */
  const journalled = {};
  for (const r of two.ledger) {
    let g = 0;
    for (const [id, x] of Object.entries((r.meta && r.meta.items) || {})) { g += Number(x.qty) * Number(x.price); journalled[id] = (journalled[id] || 0) + Number(x.qty); }
    if (Number(r.gold) !== -g) problems.push(`${tag('CSDB-BILL')} a supply_buy row debits ${r.gold}, its items price ${g}`);
  }
  if (JSON.stringify(Object.entries(journalled).sort()) !== JSON.stringify(Object.entries(two.bought).map(([k, v]) => [k, Number(v)]).sort())) {
    problems.push(`${tag('CSDB-BILL')} the ledger journalled buys ${JSON.stringify(journalled)}, the tally ${JSON.stringify(two.bought)}`);
  }
  return { problems, two, ctl };
}

async function plain(boot, doors, log = () => {}) {
  const b = await boot();
  const problems = [...await proof(b.db)];
  const seen = {};
  for (const which of doors) {
    const r = await door(boot, which);
    problems.push(...r.problems);
    seen[which] = r;
    log(`  ${which.padEnd(6)} control ${JSON.stringify(r.ctl.bought)} · shipped ${JSON.stringify(r.two.bought)}, holding ${JSON.stringify(r.two.carry)}`);
  }
  /* CSDB-DOORS */
  const [first, ...rest] = Object.keys(seen);
  for (const which of rest) {
    for (const k of ['bought', 'carry']) {
      if (JSON.stringify(seen[which].two[k]) !== JSON.stringify(seen[first].two[k])) problems.push(`CSDB-DOORS the ${first} hunt's ${k} ${JSON.stringify(seen[first].two[k])}, the ${which} one's ${JSON.stringify(seen[which].two[k])}`);
    }
  }
  return problems;
}

/* SQL mutants, planted in the booted replay: the body as it landed, one change. `want`: the arm that must turn red. */
const APPLY = 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)';
const READ = 'public.hr_hunt_member_read(public.hunt_sessions)';
const PROOF = 'public.hr_charge_carry(jsonb,jsonb,jsonb)';
const MUTANTS = [
  { name: 'a buy beside a use in hand is accepted', fn: PROOF, find: ' or (x.p > 0 and x.c1 >= q.sheaf)', repl: '', want: /^CSDB-PROOF / },
  { name: 'a carry never bought is accepted', fn: PROOF, find: ' or x.c1 > x.c0 + q.sheaf * x.p', repl: '', want: /^CSDB-PROOF / },
  { name: 'a row of no catalogue is accepted', fn: PROOF, find: 'case when q.basic_id is null or ', repl: 'case when false or ', want: /^CSDB-PROOF / },
  { name: 'the proof counts a buy as one use (no sheaf)', fn: PROOF, find: 'x.c0 + q.sheaf * x.p - x.c1 as used', repl: 'x.c0 + x.p - x.c1 as used', want: /^CSDB-PROOF / },
  { name: 'the settle never stores the carry', fn: APPLY, find: '           carry = v_carry,  -- CHARGE-SHEAF', repl: "           carry = '{}'::jsonb,  -- CHARGE-SHEAF", want: /^CSDB-(SHEAF|READ|DOORS) / },
  { name: 'the engine is never handed the carry', fn: READ, find: "    'carry', coalesce((select t.carry from public.hunt_session_tally t where t.session_id = p_s.id), '{}'::jsonb),\n", repl: "    'carry', '{}'::jsonb,\n", want: /^CSDB-(SHEAF|READ) / },
  { name: 'the engine is handed every row as one a use', fn: READ, find: "                          'sheaf', b.sheaf))", repl: "                          'sheaf', 1))", want: /^CSDB-(SHEAF|READ|REFUSED) / },
  { name: 'the carry reaches the session half', fn: APPLY, find: " - 'tower' - 'carry';", repl: " - 'tower';", want: /^CSDB-(REFUSED|SHEAF) / },
];
const needsDoor = (m) => m.fn !== PROOF;

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of MUTANTS) {
      const boot = async () => {
        const b = await bootReplay();
        const def = await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn]);
        if (!def || def.replace(/\r/g, '').split(m.find).length !== 2) throw new Error('HARNESS: ' + m.fn + ' has no single ' + JSON.stringify(m.find.slice(0, 70)));
        await b.db.exec(def.replace(/\r/g, '').replace(m.find, () => m.repl));
        return b;
      };
      let got = [];
      try { got = await plain(boot, needsDoor(m) ? ['fire'] : []); } catch (e) { got = ['THREW ' + String(e && e.message).slice(0, 200)]; }
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got.find((p) => /HARNESS/.test(p))); process.exitCode = 2; return; }
      const hit = got.find((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || got[0] || 'every check held').slice(0, 170));
    }
    console.log(escaped ? 'charge-sheaf-db --mutate: ' + escaped + ' ESCAPED' : 'charge-sheaf-db --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = await plain(() => bootReplay(), Object.keys(DOORS), (line) => console.log(line));
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'charge-sheaf-db: ' + problems.length + ' FAILED' : 'charge-sheaf-db: green (the proof on probes, the engine handed the sheaf and the carry, buys = ceil(uses / sheaf) with the carry stored, the bill, closed and viewed alike, nothing refused)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
