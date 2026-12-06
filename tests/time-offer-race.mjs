#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/time-offer-race.mjs — THE BLOCK CARD ANSWERED TWICE AT ONCE, ON REAL BACKENDS: THE RACE PGLITE CAN'T RUN
//   (Security review of S-80, 2026-12-06; supabase/migrations/1174-block-card-again.sql, docs/design/redesign/13-security-list.md S-80).
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/time-offer-race.mjs [--mutate] [--only=R1a,R2]
//
// PostgreSQL 17, real connections, each press its own transaction as PostgREST sends it (`authenticated`, the claim local). Each race is
// pinned open by a GATE connection that holds the lock the presses meet, until pg_stat_activity shows each press parked on a Lock, so the
// interleaving is the one named, every run. tests/time-offer-card.mjs OC-AGAIN plays the card again on PGlite, ONE backend: there a second
// answer can only run after the first committed, so it can never show that the locks admit only that order.
//   R1a two tabs answer the card AGAIN at once ("Up to 1" parked first on the card's row, "Not now" second): one lands, the other is
//       offer_answered; the row, the rules and the journal are the winner's alone
//   R1b the same, "Not now" first and "Up to 2" second
//   R2  two tabs answer the FIRST card at once (no row yet; the gate is an open insert of that row): one row, one rule set, the other
//       offer_answered and never a unique-key fault (1174 restates the whole answer, so the first answer's race is re-proved)
//   R3  one key pressed twice at once on the card again: the second answers intent_in_flight at once and parks on nothing, the first
//       lands, and the ask-again with the same key reads the first decision; one journal row
// THE TWO SERIALIZERS. Every 'hunt'-bucket press of an account upserts its rate bucket (hr_rpc_gate -> hr_rate_ok) and holds that row to
//   commit, so two presses of one account already queue there, BY ACCIDENT: a bucket can be moved or dropped. The answer's CONTRACT is
//   every hero's lock, in slot order, before the decision is read (1174 §3, header CONCURRENCY). So the controls take the bucket out and
//   must stay green on the hero locks alone, and every concurrency mutant takes the bucket out with the defect it plants.
// mutant-anchors: supabase/migrations/1174-block-card-again.sql
// ci-step: pg17 | Block card again races - two answers at once, one lands (PostgreSQL 17)
// ci-run: node tests/time-offer-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/time-offer-race.mjs --mutate
// Never touches production or the machine's own PostgreSQL service: it starts tools/pg-replay.mjs's scratch cluster. HR_PG_TEMPLATE = an
// existing chain database to clone, 1174 applied over it, instead of the build of the whole chain.
// Exit: 0 green (--mutate: every mutant caught, every control green) · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bootPg, attachPg } from '../tools/pg-replay.mjs';
import { ownHeroSlots } from './_slots.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MUTATE = process.argv.includes('--mutate');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const TEMPLATE = process.env.HR_PG_TEMPLATE || undefined;
const LANE_FILES = ['1174-block-card-again.sql'];
const ANSWER = 'public.hr_time_offer_answer(integer,integer,uuid,text)';
/* The purse at the first answer; the card again needs twice it (1174 §2 (b)), so the races run at three times it. */
const P = 1000000000;
const idem = () => crypto.randomUUID();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const js = (x) => JSON.stringify(x);
let serial = 0;
const newUser = () => '000000c0-0000-4000-a000-0000117e' + String(++serial).padStart(4, '0');

/* ── THE PLANTS: each a list of [find, replacement] in the answer's live body, every anchor found exactly once ── */
const BUCKET = "  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;\n";
const HERO_LOCK = '    perform public.hr_hunt_lock(v_uid, h.slot);\n';
const LOCKS_AT = "  -- EVERY HERO'S LOCK, IN SLOT ORDER (the order every multi-hero locker takes)";
const DECIDE = "(public.hr_time_offer_of(v_uid)->>'again') is not distinct from 'true'";
const RECEIPT = "         || case when v_again then jsonb_build_object('again', true) else '{}'::jsonb end;\n"
  + '  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)\n'
  + '    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;\n';
const CONTROLS = {
  hero_locks_alone: { race: 'R1a', why: 'with no rate bucket in the way, every hero\'s lock alone lets one answer again land', edits: [[BUCKET, '']] },
  first_hero_locks_alone: { race: 'R2', why: 'with no rate bucket in the way, every hero\'s lock alone lets one first answer land', edits: [[BUCKET, '']] },
};
const MUTANTS = {
  no_hero_locks: { race: 'R1a', why: 'no bucket and no hero lock: both tabs read the card before either answers, and both land', edits: [[BUCKET, ''], [HERO_LOCK, '    null;\n']] },
  decided_before_locks: { race: 'R1b', why: 'the card read before the hero locks: the second tab decides on what it read before the first landed',
    edits: [[BUCKET, ''], [LOCKS_AT, '  v_prev := public.hr_time_offer_of(v_uid);\n' + LOCKS_AT], [DECIDE, "(v_prev->>'again') is not distinct from 'true'"]] },
  first_no_hero_locks: { race: 'R2', why: 'no bucket and no hero lock on the first card: the second insert meets the first row as a unique-key fault',
    edits: [[BUCKET, ''], [HERO_LOCK, '    null;\n']] },
  receipt_gone: { race: 'R3', why: 'the decision is never kept under its key, so the ask-again is refused instead of answered', edits: [[RECEIPT, "         || case when v_again then jsonb_build_object('again', true) else '{}'::jsonb end;\n"]] },
};

async function world(plant) {
  const { db, name } = await bootPg({ template: TEMPLATE, log: (s) => console.log(s) });
  if (TEMPLATE) for (const f of LANE_FILES) await db.exec(readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8').replace(/\r\n/g, '\n'));
  if (plant) {
    let body = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [ANSWER])).rows[0].d).split(String.fromCharCode(13)).join('');
    for (const [find, repl] of plant.edits) {
      if (body.split(find).length !== 2) throw Object.assign(new Error('mutant anchor not found once: ' + find.slice(0, 80)), { harness: true });
      body = body.replace(find, () => repl);
    }
    await db.exec(body);
  }
  const conns = [];
  const open = async () => { const c = await attachPg(name); c.pid = (await c.query('select pg_backend_pid() as p')).rows[0].p; conns.push(c); return c; };
  const w = { db, name, conns };
  w.gate = await open(); w.watch = await open(); w.A = await open(); w.B = await open();
  w.close = async () => { for (const c of conns) await c.close().catch(() => {}); await db.close().catch(() => {}); };
  return w;
}

/* One client intent, as PostgREST sends it: its own transaction, `authenticated`, the claim local to it. */
async function asClient(c, uid, sql, params) {
  await c.exec('begin');
  try {
    await c.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true), set_config('request.headers', $3, true)`,
      [uid, js({ sub: uid, role: 'authenticated' }), js({ 'cf-connecting-ip': '198.51.100.' + (parseInt(uid.slice(-2), 16) % 200 + 10) })]);
    await c.exec('set local role authenticated');
    const r = await c.query(sql, params);
    await c.exec('commit');
    return Object.values(r.rows[0])[0];
  } catch (e) { await c.exec('rollback').catch(() => {}); throw e; }
}
/* The card's answer as the client sends it (src/session/time-intents.js answerTimeOffer): p_kind null names the block card. The answer
   carries `envelope` and `time_blocks` (rule 11); the races read only its decision. */
const answer = async (c, uid, slot, upTo, key = idem()) => {
  const r = await asClient(c, uid, 'select public.hr_time_offer_answer($1::int, $2::int, $3::uuid, null) r', [slot, upTo, key]);
  return r && typeof r === 'object' ? Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'envelope' && k !== 'time_blocks')) : r;
};

async function account(w, heroes) {
  const u = newUser();
  await w.db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
  await w.db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'time-offer-race') on conflict (user_id) do nothing`, [u]);
  const dye = (await w.db.query('select min(idx) m from public.hr_outfit_dyes')).rows[0].m;
  for (let s = 0; s < heroes; s++) {
    if (s === 1) await ownHeroSlots((sql, params) => w.db.query(sql, params), u, heroes - 1);
    const r = await asClient(w.watch, u, 'select public.hr_create_hero($1::int, $2, $3::jsonb, $4::uuid) r',
      [s, 'Racer' + 'abcdefghijklmnopqrstuvwxyz'[serial % 26] + 'abcdefghijklmnopqrstuvwxyz'[s], js({ head: dye, body: dye, legs: dye, feet: dye }), idem()]);
    if (!r || r.ok !== true) throw Object.assign(new Error('hr_create_hero: ' + js(r)), { harness: true });
  }
  await w.db.query('update public.account_wallet set gold = $2 where user_id = $1', [u, P]);
  return u;
}
const setPurse = (w, u, gold) => w.db.query('update public.account_wallet set gold = $2 where user_id = $1', [u, gold]);
const offerOf = async (w, u) => (await w.db.query('select public.hr_time_offer_of($1) o', [u])).rows[0].o;
const rowOf = async (w, u) => (await w.db.query(`select up_to, purse, answered_at > now() - interval '5 minutes' as fresh
  from public.account_time_offers where user_id = $1 and kind = 'hunt'`, [u])).rows;
const rulesOf = async (w, u) => (await w.db.query("select slot, up_to from public.hero_time_rules where user_id = $1 and kind = 'hunt' order by slot", [u])).rows;
const journalOf = async (w, u) => (await w.db.query(`select intent, meta from public.player_ledger
  where user_id = $1 and kind = 'shop' and (intent like 'time\\_offer:%' or intent like 'time\\_auto:%') order by at, intent`, [u])).rows;

/* An account whose card stands AGAIN: two heroes, Not now answered at P through the real verb, 8 server days on, the purse at 3P. */
async function cardAgain(w) {
  const u = await account(w, 2);
  const first = await answer(w.watch, u, 0, 0);
  if (!first || first.ok !== true) throw Object.assign(new Error('the first Not now answered ' + js(first)), { harness: true });
  await w.db.query("update public.account_time_offers set answered_at = answered_at - interval '8 days' where user_id = $1 and kind = 'hunt'", [u]);
  await setPurse(w, u, 3 * P);
  const o = await offerOf(w, u);
  if (!o || o.again !== true || o.kind !== 'hunt') throw Object.assign(new Error('the card does not stand again: ' + js(o)), { harness: true });
  return u;
}

/* until pg_stat_activity shows this press parked on a lock, or it answered first */
async function blocked(w, c, promise, ms = 15000) {
  let done = false;
  promise.then(() => { done = true; }, () => { done = true; });
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (done) return false;
    const r = (await w.watch.query('select wait_event_type t from pg_stat_activity where pid = $1', [c.pid])).rows[0];
    if (r && r.t === 'Lock') return true;
    await sleep(25);
  }
  throw Object.assign(new Error('a press neither parked nor answered within ' + ms + ' ms'), { harness: true });
}
/* THE GATES: the card's own row held FOR UPDATE (released by commit), or an open insert of the row a first answer writes (released by
   rollback, so the row is never there). */
const holdRow = async (w, u) => { await w.gate.exec('begin'); await w.gate.query("select 1 from public.account_time_offers where user_id = $1 and kind = 'hunt' for update", [u]); };
const holdInsert = async (w, u) => { await w.gate.exec('begin'); await w.gate.query("insert into public.account_time_offers (user_id, kind, up_to, purse) values ($1, 'hunt', 0, 0)", [u]); };
/* both answers, or what stopped them: { a, b } values, or a list of problems */
async function both(pa, pb) {
  const settled = await Promise.race([Promise.allSettled([pa, pb]), sleep(30000).then(() => null)]);
  if (!settled) return { problems: ['the two answers never finished (a deadlock or a lost wake)'] };
  const dead = settled.map((s, i) => (s.status === 'rejected' ? ['first', 'second'][i] + ' press threw: ' + String(s.reason && s.reason.message).slice(0, 200) : null)).filter(Boolean);
  if (dead.length) return { problems: dead };
  return { a: settled[0].value, b: settled[1].value, problems: [] };
}

/* R1: two tabs answer the card again at once; the first parked wins (the gate's queue is first come, first served). */
async function againAtOnce(w, first, second) {
  const out = [];
  const u = await cardAgain(w);
  await holdRow(w, u);
  const pa = answer(w.A, u, 0, first);
  const ba = await blocked(w, w.A, pa);
  const pb = answer(w.B, u, 1, second);
  const bb = await blocked(w, w.B, pb);
  await w.gate.exec('commit');
  const r = await both(pa, pb);
  if (!ba || !bb) out.push('the race never opened: ' + js({ ba, bb }));
  if (r.problems.length) return out.concat(r.problems);
  const landed = [r.a, r.b].filter((x) => x && x.ok === true);
  const refused = [r.a, r.b].filter((x) => x && x.error === 'offer_answered');
  if (landed.length !== 1 || refused.length !== 1) return out.concat('TWO ANSWERS AT ONCE answered ' + js([r.a, r.b]));
  const win = landed[0] === r.a ? first : second;
  if (landed[0] !== r.a) out.push('the second tab landed over the first parked: ' + js([r.a, r.b]));
  if (landed[0].again !== true || landed[0].up_to !== win) out.push('the answer that landed reads ' + js(landed[0]));
  const row = await rowOf(w, u);
  if (row.length !== 1 || row[0].up_to !== win || Number(row[0].purse) !== 3 * P || row[0].fresh !== true) out.push('the card\'s row reads ' + js(row));
  const rules = await rulesOf(w, u);
  const wantRules = win ? [{ slot: 0, up_to: win }, { slot: 1, up_to: win }] : [];
  if (js(rules) !== js(wantRules)) out.push('the rules read ' + js(rules) + ', the winner\'s are ' + js(wantRules));
  const led = await journalOf(w, u);
  const again = led.filter((l) => l.meta && l.meta.again === true);
  const ruleRows = led.filter((l) => l.meta && l.meta.why === 'offer_again');
  if (again.length !== 1 || again[0].intent !== 'time_offer:hunt:' + (win ? String(win) : 'off')) out.push('the journal holds ' + again.length + ' answers again: ' + js(again.map((l) => l.intent)));
  if (ruleRows.length !== (win ? 2 : 0)) out.push('the journal holds ' + ruleRows.length + ' rule rows of the card again: ' + js(ruleRows.map((l) => l.intent)));
  const o = await offerOf(w, u);
  if (o && o.again === true) out.push('the card still stands after one answer landed: ' + js(o));
  return out;
}

const RACES = {
  R1a: (w) => againAtOnce(w, 1, 0),
  R1b: (w) => againAtOnce(w, 0, 2),
  R2: async (w) => {
    const out = [];
    const u = await account(w, 2);
    const o = await offerOf(w, u);
    if (!o || o.kind !== 'hunt' || o.again) throw Object.assign(new Error('the first card does not stand: ' + js(o)), { harness: true });
    await holdInsert(w, u);
    const pa = answer(w.A, u, 0, 2);
    const ba = await blocked(w, w.A, pa);
    const pb = answer(w.B, u, 1, 0);
    const bb = await blocked(w, w.B, pb);
    await w.gate.exec('rollback');
    const r = await both(pa, pb);
    if (!ba || !bb) out.push('the race never opened: ' + js({ ba, bb }));
    if (r.problems.length) return out.concat(r.problems);
    if (!r.a || r.a.ok !== true || r.a.up_to !== 2 || r.a.again) out.push('the first parked answered ' + js(r.a));
    if (!r.b || r.b.error !== 'offer_answered') out.push('TWO FIRST ANSWERS AT ONCE: the second answered ' + js(r.b));
    const row = await rowOf(w, u);
    if (row.length !== 1 || row[0].up_to !== 2 || Number(row[0].purse) !== P) out.push('the card\'s row reads ' + js(row));
    if (js(await rulesOf(w, u)) !== js([{ slot: 0, up_to: 2 }, { slot: 1, up_to: 2 }])) out.push('the rules read ' + js(await rulesOf(w, u)));
    const led = await journalOf(w, u);
    if (led.filter((l) => l.meta && l.meta.why === 'offer').length !== 2 || led.some((l) => l.intent === 'time_offer:hunt:off')) out.push('the journal reads ' + js(led.map((l) => l.intent)));
    return out;
  },
  R3: async (w) => {
    const out = [];
    const u = await cardAgain(w);
    const key = idem();
    await holdRow(w, u);
    const pa = answer(w.A, u, 0, 1, key);
    const ba = await blocked(w, w.A, pa);
    const pb = answer(w.B, u, 0, 1, key);
    const bb = await blocked(w, w.B, pb);
    await w.gate.exec('commit');
    const r = await both(pa, pb);
    if (!ba) out.push('the first press never parked on the card\'s row');
    if (bb) out.push('the second press of one key parked instead of answering at once');
    if (r.problems.length) return out.concat(r.problems);
    if (!r.a || r.a.ok !== true || r.a.again !== true) out.push('the first press answered ' + js(r.a));
    if (!r.b || r.b.error !== 'intent_in_flight') out.push('the second press of one key answered ' + js(r.b));
    const ask = await answer(w.B, u, 0, 1, key);
    if (!ask || ask.ok !== true || ask.again !== true || ask.up_to !== 1) out.push('ONE KEY ASKED AGAIN answered ' + js(ask) + ', not the first decision');
    const led = await journalOf(w, u);
    if (led.filter((l) => l.meta && l.meta.again === true).length !== 1 || led.filter((l) => l.meta && l.meta.why === 'offer_again').length !== 2) out.push('the journal reads ' + js(led.map((l) => l.intent)));
    return out;
  },
};

async function runRace(id, plant) {
  const w = await world(plant);
  try { return await RACES[id](w); } catch (e) { if (e.harness) throw e; return ['threw: ' + String(e && e.stack || e).slice(0, 500)]; } finally { await w.close(); }
}

async function main() {
  if (!MUTATE) {
    let red = 0, n = 0;
    for (const id of Object.keys(RACES)) {
      if (ONLY.length && !ONLY.includes(id)) continue;
      n++;
      const p = await runRace(id, null);
      if (p.length) { red++; for (const m of p) console.error(`✗ ${id}: ${m}`); } else console.log(`✓ ${id}`);
    }
    console.log(red ? `time-offer-race: ${red} of ${n} race(s) red` : `time-offer-race: all ${n} races green, one answer lands`);
    process.exit(red ? 1 : 0);
  }
  let missed = 0;
  for (const [id, m] of Object.entries(CONTROLS)) {
    if (ONLY.length && !ONLY.includes(id)) continue;
    const p = await runRace(m.race, m);
    if (p.length) { console.error(`✗ the control ${id} went RED: ${p.join('; ').slice(0, 300)}`); missed++; }
    else console.log(`✓ control ${id}: ${m.why}`);
  }
  for (const [id, m] of Object.entries(MUTANTS)) {
    if (ONLY.length && !ONLY.includes(id)) continue;
    const p = await runRace(m.race, m);
    if (p.length) console.log(`✓ ${m.race} goes red on ${id}: ${m.why} (${p[0].slice(0, 140)})`);
    else { console.error(`✗ ${m.race} stayed GREEN on ${id}: ${m.why}`); missed++; }
  }
  console.log(missed ? `time-offer-race --mutate: ${missed} survived or red` : `time-offer-race --mutate: all ${Object.keys(MUTANTS).length} caught, ${Object.keys(CONTROLS).length} controls green`);
  process.exit(missed ? 1 : 0);
}

main().catch((e) => { console.error('time-offer-race: HARNESS ' + String(e && e.message || e).slice(0, 800)); process.exit(2); });
