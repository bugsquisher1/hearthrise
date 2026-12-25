#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-check-door.mjs — AN OPEN PAGE'S ROUTINE HUNT CHECK, ANSWERED BY THE DATABASE, IS THE ENGINE'S ANSWER
// (supabase/migrations/2571-hunt-check-door.sql hr_hunt_check, src/session/hunt-ask.js askHunt)
//
//   node tests/hunt-check-door.mjs            the guard
//   node tests/hunt-check-door.mjs --mutate   every planted defect must go RED
//
// mutant-anchors: supabase/migrations/2571-hunt-check-door.sql src/session/hunt-ask.js
//
// ci-step: db-replay-14 | Hunt check door - the check the database answers an open page is the engine's own, to the key
// ci-run: node tests/hunt-check-door.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hunt-check-door.mjs --mutate
//
//   SAME    ★ on the replayed chain with the shipped edge: a watched hunt's look-ahead is stored, then at instants all through it both doors
//             are asked in one transaction (one clock): the bodies are equal, and where the engine would save, the database sends the page to it
//   SEEDS   ★ never more than HUNT_TUNING.liveSeeds, and its two constants are the game's
//   OWN     ★ another account, a signed-out caller and another version are never told the hunt; a changed setting sends the page to the engine
//   BUDGET  ★ both doors spend one counter: 30 a minute in all
//   PAGE    ★ the page asks the database only after a check, for the version it holds, and the engine whenever the database has none, was refused
//             or is missing; a lost answer or a spent budget asks nobody twice
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { HARNESS } from './hunt-sessions-settle.mjs';
import { FIXTURES, lightSwitches } from './per-player-cost.mjs';
import { bootReplay } from './schema-replay.mjs';
import { isMain } from './_is-main.mjs';
import { HUNT_TUNING } from '../src/data/hunt-tuning.js';
import { COMBAT_BALANCE } from '../src/core/combat.js';

const { ROOT, loadEdge, pinDice, one, q, makeExec, groundsOf } = HARNESS;
const FILE = '2571-hunt-check-door.sql';
const ASK = '{"ok":true,"ask":"engine"}';
/* index.ts hunterAnswer's wrapper over a settle's body */
const wrapped = (hv) => ({ ...hv.body, ok: true, accrued: hv.outcome === 'paid', reason: hv.reason });

export async function database(db, M) {
  const bad = [];
  const signIn = (u) => db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [u || '', u ? JSON.stringify({ sub: u, role: 'authenticated' }) : '']);
  const door = async (u, slot, have) => { await signIn(u); try { return await one(db, 'select public.hr_hunt_check($1::int, $2::bigint)', [slot, have]); } finally { await signIn(null); } };
  await db.query('begin');
  try {
    await lightSwitches(db);
    const fx = await FIXTURES.krell4_L80_deadly_watched.build(db, M);
    const [u, s] = fx.heroes[0];
    const settle = (o) => M.HS.settleHunt({ exec: makeExec(db), user: u, slot: s, mode: 'settle', bucket: null, project: true, live: true, poll: true, confirm: true, look: true, grounds: groundsOf(M), ...o });
    let same = 0; let engine = 0; const swings = new Set();
    for (let ago = 17; ago <= 101; ago += 6) {
      await db.query('savepoint at');
      await db.query(`update public.hunt_sessions set entered_at = now() - interval '10 minutes', hunt_from = now() - make_interval(secs => $2), settled_to = now() - make_interval(secs => $2), next_swing_at = now() - make_interval(secs => $2) where id = any ($1::uuid[])`, [fx.sids, ago]);
      await db.query(`update public.hunt_instances i set settled_to = h.settled_to, next_swing_at = h.settled_to from public.hunt_sessions h where h.instance_id = i.id and h.id = any ($1::uuid[])`, [fx.sids]);
      const have = Number(await one(db, 'select version from public.player_state where user_id = $1 and slot = $2', [u, s]));
      if (JSON.stringify(await door(u, s, have)) !== ASK) bad.push(`SAME ${ago} s: nothing is stored and the database answered a check`);
      const from = Number(await one(db, 'select ceil(extract(epoch from settled_to) * 1000)::bigint from public.hunt_sessions where id = $1', [fx.sids[0]]));
      await settle({ atMs: from + 16037, have });   // the first ask after a save: the engine runs ahead and stores it
      const mine = await door(u, s, have);
      if (Number(await one(db, 'select version from public.player_state where user_id = $1 and slot = $2', [u, s])) !== have) bad.push(`SAME ${ago} s: the hunt saved before the ask`);
      if (mine.reason === 'confirmed') {
        const other = fx.heroes[1];
        if (JSON.stringify(await door(u, s, have + 1)) !== ASK) bad.push(`OWN ${ago} s: another version was told its check`);
        if (JSON.stringify(await door('00000000-0000-4000-a000-0000000000aa', s, have)) !== '{"ok":false,"error":"rate_limited"}' && (await door('00000000-0000-4000-a000-0000000000aa', s, have)).hunt_check) bad.push(`OWN ${ago} s: another account was told it`);
        if ((await door(null, s, have)).error !== 'not_signed_in') bad.push(`OWN ${ago} s: a signed-out caller was answered`);
        await db.query('savepoint moved');
        await db.query('update public.hunt_sessions set swing_index = swing_index where user_id = $1 and slot = $2 and ended_at is null', other);
        if (JSON.stringify(await door(u, s, have)) !== ASK) bad.push(`OWN ${ago} s: a mate's setting was written and the old run was still told`);
        await db.query('rollback to savepoint moved');
        await db.query('update public.hunt_look set quiet_ms = floor(extract(epoch from now()) * 1000)::bigint - 1');
        if (JSON.stringify(await door(u, s, have)) !== ASK) bad.push(`DUE ${ago} s: a run with something due was still told`);
        await db.query('rollback to savepoint moved');
      }
      const hv = await settle({ have });
      if (hv.outcome === 'confirmed') {
        same += 1; swings.add(mine.hunt_check && mine.hunt_check.world_swing);
        const want = JSON.parse(JSON.stringify(wrapped(hv)));
        if (!isDeepStrictEqual(mine, want)) bad.push(`SAME ${ago} s: the database says ${JSON.stringify(mine).slice(0, 260)}, the engine ${JSON.stringify(want).slice(0, 260)}`);
        const n = mine.hunt_check ? mine.hunt_check.seeds.list.length : 0;
        if (n > HUNT_TUNING.liveSeeds) bad.push(`SEEDS ${ago} s: ${n} seeds told`);
      } else { engine += 1; if (JSON.stringify(mine) !== ASK) bad.push(`SAME ${ago} s: the engine ${hv.outcome} and the database answered ${JSON.stringify(mine).slice(0, 160)}`); }
      await db.query('rollback to savepoint at');
    }
    if (same < 5 || swings.size !== same) bad.push(`SAME: only ${same} checks compared on ${swings.size} swings`);
    if (!engine) bad.push('SAME: no instant came where the engine saves');
    /* one counter: 30 a minute for both doors */
    await db.query('delete from public.hr_rate_counters where user_id = $1', [u]);
    for (let i = 0; i < 20; i++) await db.query(`select public.hr_rate_gate($1::uuid, $2::int, 'accrue')`, [u, s]);
    const said = []; for (let i = 0; i < 12; i++) said.push((await door(u, s, 0)).error || 'ok');
    if (said.filter((x) => x === 'ok').length !== 10 || said[11] !== 'rate_limited') bad.push(`BUDGET: after 20 engine asks the database answered ${said.join(' ')}`);
    const src = String(await one(db, `select prosrc from pg_proc where proname = 'hr_hunt_check'`));
    const con = (n) => Number((new RegExp(`${n} constant \\w+ +:= (\\d+)`).exec(src) || [])[1]);
    if (con('c_seeds') !== HUNT_TUNING.liveSeeds || con('c_swing') !== COMBAT_BALANCE.tickMs || con('c_floor') !== M.HS.HUNT_SETTLE_MIN_MS) bad.push('SEEDS: a constant is not the game\'s');
    return { bad, say: `${same} checks equal to the engine's on ${swings.size} swings, ${engine} saves sent to it` };
  } finally { await db.query('rollback'); }
}

/** The page's side: which door each ask goes to. */
export async function page(askHunt) {
  const { askBody } = await import('../src/session/hunt-ask.js');
  const bad = [];
  const check = { ok: true, status: 200, body: { ok: true, reason: 'confirmed', accrued: false, hunt_slim: true, version: 7, hunt_check: { world_swing: 3 } } };
  const paid = { ok: true, status: 200, body: { ok: true, reason: null, accrued: true, version: 8 } };
  const run = async (says, { confirm = true, wholeAt = 7, checked = true } = {}) => {
    const log = [];
    const cs = { slot: 2, _wholeAt: wholeAt, _checked: checked, _closed: false, _huntOpen: () => true,
      _server: { rpc: async (n, a) => { log.push(`${n} ${a.p_slot} ${a.p_have}`); return says; }, accrue: async (b) => { log.push('engine ' + JSON.stringify(b)); return checked === 'then check' ? check : paid; } } };
    const ans = await askHunt(cs, confirm, () => cs._server.accrue(askBody(cs.slot, true, cs._wholeAt, confirm)));
    return { log: log.join(' | '), ans, checked: cs._checked };
  };
  const db = 'hr_hunt_check 2 7', eng = 'engine {"slot":2,"have":7,"confirm":true}';
  const want = async (what, r, log, more = true) => { const x = await r; if (x.log !== log || !(more === true || more(x))) bad.push(`PAGE ${what}: ${x.log} -> ${JSON.stringify(x.ans).slice(0, 120)}, checked ${x.checked}`); };
  await want('a stored check', run(check), db, (x) => x.ans === check && x.checked === true);
  await want('nothing stored', run({ ok: true, status: 200, body: JSON.parse(ASK) }), `${db} | ${eng}`, (x) => x.ans === paid && x.checked === false);
  await want('the first ask after a save', run(check, { checked: false }), eng);
  await want('a start point', run(check, { confirm: false }), 'engine {"slot":2,"have":7}');
  await want('a hunt\'s end played', run(check, { confirm: 'end' }), 'engine {"slot":2,"have":7,"confirm":"end"}');
  await want('no version held', run(check, { wholeAt: -1 }), 'engine {"slot":2,"confirm":true}');
  await want('a database without the door', run({ ok: false, status: 404, body: { code: 'PGRST202' }, error: 'http_404' }), `${db} | ${eng}`);
  await want('another version\'s check', run({ ...check, body: { ...check.body, version: 6 } }), `${db} | ${eng}`);
  await want('the budget spent', run({ ok: true, status: 200, body: { ok: false, error: 'rate_limited' } }), db, (x) => x.ans.ok === false && x.ans.status === 429);
  await want('an answer lost', run({ ok: false, status: 0, error: 'network' }), db, (x) => x.ans.status === 0);
  await want('the game closed', run({ ok: false, status: 403, closed: true, body: {} }), db, (x) => x.ans.closed === true);
  await want('the engine checks again', run(check, { checked: 'then check', wholeAt: 7, confirm: 'end' }), 'engine {"slot":2,"have":7,"confirm":"end"}', (x) => x.checked === true);
  return bad;
}

const askOf = async (src) => {
  if (!src) return (await import('../src/session/hunt-ask.js')).askHunt;
  const f = join(ROOT, 'src/session', `.hunt-ask-${process.pid}-${Math.random().toString(36).slice(2)}.js`);
  writeFileSync(f, src);
  try { return (await import(pathToFileURL(f).href)).askHunt; } finally { rmSync(f, { force: true }); }
};

const MUTANTS = [
  ['the check is told past the first thing due', 'sql', ' and v_now <= l.quiet_ms;', ';', /DUE/],
  ['it hands out a seed more', 'sql', 'v_n + c_seeds - 1)', 'v_n + c_seeds)', /SAME|SEEDS/],
  ['it answers the swing before', 'sql', 'ceil((v_now - v_at)::numeric / c_swing)', 'floor((v_now - v_at)::numeric / c_swing)', /SAME/],
  ['a run of another setting is told', 'sql', "or v_l.sig is distinct from public.hr_hunt_look_sig(v_i.id) then", 'then', /OWN/],
  ['a page on another version is told', 'sql', 'if v_ver is distinct from p_have then return c_ask; end if;', '', /OWN/],
  ['it spends no budget', 'sql', "if public.hr_rate_gate(v_uid, p_slot, 'accrue') is not true then", "if public.hr_rate_gate(v_uid, p_slot, 'accrue') is null then", /BUDGET/],
  ['the page always asks the database first', 'js', 'body.confirm === true && cs._checked && ', 'body.confirm === true && ', /PAGE/],
  ['a missing door is a failed ask', 'js', 'cs._closed || ans.closed || ans.status === 0', 'cs._closed || !ans.ok', /PAGE/],
  ['the page never goes back to the database', 'js', "ans.body.reason === 'confirmed');", 'false);', /PAGE/],
];

/* The door's own statement out of its file, `from` swapped for `to`: laid over the replayed chain, the shipped one put back after. */
const doorSql = (text) => /create or replace function public\.hr_hunt_check\([\s\S]*?\nend \$function\$;/.exec(text)[0];

if (isMain(import.meta.url)) {
  const file = readFileSync(join(ROOT, 'supabase/migrations', FILE), 'utf8'); const js = readFileSync(join(ROOT, 'src/session/hunt-ask.js'), 'utf8');
  const { db } = await bootReplay({});
  await pinDice(db);
  const M = await loadEdge(ROOT);
  if (process.argv.includes('--mutate')) {
    let missed = 0;
    for (const [what, kind, from, to, red] of MUTANTS) {
      const text = kind === 'sql' ? doorSql(file) : js;
      if (text.split(from).length !== 2) { console.error(`✗ anchor: ${what}`); missed += 1; continue; }
      let bad;
      if (kind === 'js') bad = await page(await askOf(js.replace(from, () => to)));
      else { await db.exec(text.replace(from, () => to)); bad = (await database(db, M)).bad; await db.exec(text); }
      const hit = bad.some((b) => red.test(b));
      if (!hit) missed += 1;
      console.log(`${hit ? '✓ caught' : '✗ MISSED'}: ${what}${hit ? '' : ' -> ' + bad.join(' / ')}`);
    }
    process.exit(missed ? 1 : 0);
  }
  const r = await database(db, M); const bad = [...await page(await askOf(null)), ...r.bad]; const say = r.say;
  for (const b of bad) console.error('✗ ' + b);
  if (bad.length) process.exit(1);
  console.log(`✓ hunt-check-door: ${say}; the page asks each door when it should`);
}
