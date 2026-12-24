#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// tests/claude-spend.mjs — THE ONE DOOR TO THE CLAUDE API (supabase/functions/_shared/claude-call.js, supabase/migrations/2180-claude-spend.sql):
// no call without a key, a switch and room under every cap, and nothing it meets ever throws into the game. The API is a stand-in: no key, no network.
//
//   node tests/claude-spend.mjs             the guard, on the replayed chain, as hr_engine
//   node tests/claude-spend.mjs --mutate    every planted defect must turn its arm red
//
//   CS-DOOR    an ordinary player, a visitor and the tick role reach none of the tables or functions; the engine reaches two functions and no table
//   CS-KEY     no key: no request leaves and the database is not asked; the key is in one header and nowhere else (body, answer, log)
//   CS-ASK     the request: one user message, no tools, the schema, the version; the prompt is never larger than what was set aside
//   CS-CAPS    off, a model with no price, the day's cap, the month's, the total and the day's calls each stop the call before a request leaves
//   CS-FAIL    out of credit, a bad key, busy, down, a dropped line, a timeout, a refusal, a cut answer, nonsense: each a named reason, never a throw
//   CS-COST    a good call costs its tokens; a refused request costs nothing; a call that never answered keeps its whole amount; so does one that never reports
//
// Exit: 0 green · 1 red · 2 harness.
// ci-step: db-replay-4 | The Claude API's one door - no call without a key, a switch and room under every cap (2180)
// ci-run: node tests/claude-spend.mjs
// ci-run: node tools/mutant-gate.mjs node tests/claude-spend.mjs --mutate
// ═══════════════════════════════════════════════════════════════════════════
// mutant-anchors: supabase/functions/_shared/claude-call.js
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bootReplay } from './schema-replay.mjs';

const FILE = fileURLToPath(new URL('../supabase/functions/_shared/claude-call.js', import.meta.url));
const SRC = readFileSync(FILE, 'utf8').replace(/\r/g, '');
const load = (src) => import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const KEY = 'sk-test-not-a-key-000';
const MODEL = 'claude-haiku-5-5';
const SCHEMA = { type: 'object', additionalProperties: false, required: ['line'], properties: { line: { type: 'string' } } };
const one = async (db, sql, p) => { const r = (await db.query(sql, p)).rows[0]; return r && Object.values(r)[0]; };
const js = JSON.stringify;

/* postgres.js, as hr_engine */
const engineSql = (db) => ({ unsafe: async (text, params) => {
  await db.exec('set local role hr_engine');
  try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); }
} });
const answer = (o = {}) => ({ id: 'msg_1', type: 'message', role: 'assistant', model: MODEL, stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: js({ line: 'Hello' }) }],
  usage: { input_tokens: 4000, output_tokens: 1000 }, ...o });
const reply = (status, body) => new Response(typeof body === 'string' ? body : js(body), { status });

function api(respond) {
  const seen = [];
  return { seen, fetch: async (url, init) => { seen.push({ url, init, body: JSON.parse(init.body) }); return respond(init); } };
}
const ask = (M, db, a, o = {}) => M.callClaude({ feature: 'bug_digest', model: MODEL, system: 'Read this.', input: 'Olá żółw 🐢 '.repeat(20), schema: SCHEMA, maxTokens: 2000, timeoutMs: 200,
  ...M.spendDoors(engineSql(db)), fetchImpl: a.fetch, env: (n) => (n === 'ANTHROPIC_API_KEY' ? KEY : undefined), ...o });
const last = async (db) => (await db.query('select * from public.hr_ai_calls order by id desc limit 1')).rows[0];
const calls = (db) => one(db, 'select count(*)::int from public.hr_ai_calls');

const ARMS = {
  'CS-DOOR': async (M, db) => {
    const bad = [];
    for (const role of ['anon', 'authenticated', 'service_role', 'hr_tick', 'hr_engine']) {
      for (const sql of ['select * from public.hr_ai_calls', 'select * from public.hr_ai_features', 'select * from public.hr_ai_budget', 'select * from public.hr_ai_models',
        "update public.hr_ai_features set enabled = true", "select public.hr_ai_cost('claude-haiku-5-5', 1, 1)", "select public.hr_ai_spent(null, now())",
        "select public.hr_ai_reserve('bug_digest', 'claude-haiku-5-5', 1, 1)", "select public.hr_ai_settle(1, 'free', 0, 0, 'x')"]) {
        await db.exec('savepoint d');
        let refused = false;
        try { await db.exec('set local role ' + role); await db.query(sql); } catch (e) { refused = e.code === '42501'; }
        await db.exec('rollback to savepoint d');
        const door = role === 'hr_engine' && /reserve|settle/.test(sql);
        if (refused === door) bad.push(role + (door ? ' is refused: ' : ' reached: ') + sql);
      }
    }
    return bad;
  },
  'CS-KEY': async (M, db) => {
    const bad = [], a = api(() => reply(200, answer())), before = await calls(db);
    for (const env of [() => undefined, () => '', () => '  ']) {
      const r = await ask(M, db, a, { env });
      if (js(r) !== js({ ok: false, reason: 'no_key' })) bad.push('no key was answered ' + js(r));
    }
    if (a.seen.length || (await calls(db)) !== before) bad.push('with no key something was sent or set aside');
    const r = await ask(M, db, a);
    const { init, url } = a.seen[0] || { init: { headers: {} } };
    if (init.headers['x-api-key'] !== KEY) bad.push('the key is not in its header');
    if ([url, init.body, js(r), js(await last(db))].some((s) => String(s).includes(KEY))) bad.push('the key is somewhere it should not be');
    return bad;
  },
  'CS-ASK': async (M, db) => {
    const bad = [], a = api(() => reply(200, answer())), r = await ask(M, db, a);
    const { url, init, body } = a.seen[0];
    if (url !== 'https://api.anthropic.com/v1/messages' || init.method !== 'POST' || init.redirect !== 'error') bad.push('the request went ' + js([url, init.method, init.redirect]));
    if (init.headers['anthropic-version'] !== '2026-10-21') bad.push('the version is ' + init.headers['anthropic-version']);
    if (js(Object.keys(body).sort()) !== js(['max_tokens', 'messages', 'model', 'output_config', 'system'])) bad.push('the request carries ' + js(Object.keys(body)));
    if (body.messages.length !== 1 || body.messages[0].role !== 'user' || js(body.output_config.format) !== js({ type: 'json_schema', schema: SCHEMA })) bad.push('the request is ' + js(body));
    const set = Number((await last(db)).reserved), most = Math.ceil((Buffer.byteLength(init.body) * 0.1) + 2000 * 0.5);
    if (set < most) bad.push('set aside ' + set + ', and the bytes sent could cost ' + most);
    if (!r.ok || r.data.line !== 'Hello') bad.push('a good answer came back as ' + js(r));
    return bad;
  },
  'CS-CAPS': async (M, db) => {
    const bad = [], a = api(() => reply(200, answer()));
    const set = (s) => db.exec('update public.hr_ai_features set ' + s + " where feature = 'bug_digest'");
    const want = async (reason, o) => { const n = a.seen.length, r = await ask(M, db, a, o); if (r.ok || r.reason !== reason || a.seen.length !== n) bad.push(reason + ' was answered ' + js(r) + (a.seen.length !== n ? ', and a request left' : '')); };
    await set('enabled = false'); await want('off'); await want('off', { feature: 'nothing_here' }); await set('enabled = true');
    await want('model', { model: 'claude-opus-5-6' });
    if (!(await ask(M, db, a)).ok) bad.push('the first call was stopped');
    await set('day_calls = 1'); await want('calls_day'); await set('day_calls = 6');
    /* the call cost 900; the next needs more than 1,000 set aside */
    await set('day_cap = 1500'); await want('cap_day'); await set('day_cap = 100000');
    await set('month_cap = 1500'); await want('cap_month'); await set('month_cap = 1000000');
    await db.exec('update public.hr_ai_budget set month_cap = 1500'); await want('cap_total'); await want('cap_total', { feature: 'death_why' });
    /* last month's spending is last month's */
    await db.exec("update public.hr_ai_calls set at = at - interval '40 days'");
    if (!(await ask(M, db, a)).ok) bad.push('last month\'s spending still counts');
    await want('db', { reserve: async () => { throw new Error('down'); } });
    return bad;
  },
  'CS-FAIL': async (M, db) => {
    const bad = [];
    const err = (type, message) => ({ type: 'error', error: { type, message } });
    for (const [reason, respond, status] of [
      ['no_credit', () => reply(400, err('invalid_request_error', 'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.')), 'free'],
      ['bad_key', () => reply(401, err('authentication_error', 'invalid x-api-key')), 'free'], ['busy', () => reply(429, err('rate_limit_error', 'slow')), 'free'],
      ['down', () => reply(529, err('overloaded_error', 'Overloaded')), 'free'], ['refused_request', () => reply(400, err('invalid_request_error', 'bad')), 'free'],
      ['down', () => { throw new TypeError('connection reset'); }, 'lost'], ['down', () => reply(200, '<html>'), 'lost'],
      ['timeout', (init) => new Promise((_, no) => init.signal.addEventListener('abort', () => no(new Error('aborted')))), 'lost'],
      ['refusal', () => reply(200, answer({ stop_reason: 'refusal', content: [] })), 'failed'], ['too_long', () => reply(200, answer({ stop_reason: 'max_tokens' })), 'failed'],
      ['bad_answer', () => reply(200, answer({ stop_reason: 'schema_enforcement_failed' })), 'failed'], ['bad_answer', () => reply(200, answer({ content: [{ type: 'text', text: 'I will not' }] })), 'failed'],
      ['bad_answer', () => reply(200, answer({ content: [{ type: 'text', text: '["a"]' }] })), 'failed'], ['bad_answer', () => reply(200, 'null'), 'failed'],
    ]) {
      let r;
      await db.exec("update public.hr_ai_features set day_calls = 1000 where feature = 'bug_digest'");
      try { r = await ask(M, db, api(respond)); } catch (e) { bad.push(reason + ' threw ' + e.message); continue; }
      const row = await last(db);
      if (r.ok || r.reason !== reason || row.status !== status || row.reason !== reason) bad.push(reason + ' was answered ' + js(r) + ' and logged ' + row.status + ', ' + row.reason);
    }
    return bad;
  },
  'CS-COST': async (M, db) => {
    const bad = [];
    const cost = async (what, want, respond, o) => {
      const r = await ask(M, db, api(respond), o), row = await last(db), got = row.cost === null ? null : Number(row.cost);
      const need = want === 'all' ? Number(row.reserved) : want;
      if (got !== need) bad.push(what + ' cost ' + got + ' of ' + row.reserved + ' set aside, not ' + need);
      return r;
    };
    /* 4,000 in at $0.10 and 1,000 out at $0.50 a million: $0.0009 */
    await cost('a good call', 900, () => reply(200, answer()));
    await cost('a call read in part from a cache', 910, () => reply(200, answer({ usage: { input_tokens: 4000, cache_read_input_tokens: 100, output_tokens: 1000 } })));
    await cost('a refused request', 0, () => reply(429, '{}'));
    await cost('a call that never answered', 'all', () => { throw new Error('reset'); });
    await cost('an answer with no count of tokens', 'all', () => reply(200, answer({ usage: undefined })));
    const spent = () => one(db, "select public.hr_ai_spent('bug_digest', now() - interval '1 day')::int");
    const was = await spent();
    const r = await cost('a call whose report is lost', null, () => reply(200, answer()), { settle: async () => { throw new Error('db gone'); } });
    if (!r.ok) bad.push('a lost report lost the answer too');
    if ((await spent()) - was !== Number((await last(db)).reserved)) bad.push('a call that never reported is not counted whole');
    return bad;
  },
};

const DB = 'public.hr_ai_reserve(text,text,integer,integer)', SETTLE = 'public.hr_ai_settle(bigint,text,integer,integer,text)', SPENT = 'public.hr_ai_spent(text,timestamptz)';
const JS = 'js';
const MUTANTS = [
  ['CS-DOOR', 'players may set money aside', 'sql', 'grant execute on function ' + DB + ' to authenticated'], ['CS-DOOR', 'a visitor reads the log', 'sql', 'alter table public.hr_ai_calls disable row level security; grant select on public.hr_ai_calls to anon'],
  ['CS-KEY', 'asks with no key', JS, "if (!key) return { ok: false, reason: 'no_key' };", ''], ['CS-KEY', 'the key goes in the body', JS, 'model, max_tokens: maxTokens, system,', 'model, max_tokens: maxTokens, system: system + key,'],
  ['CS-ASK', 'a tool is sent', JS, 'max_tokens: maxTokens, system,', 'max_tokens: maxTokens, system, tools: [],'], ['CS-ASK', 'the prompt is counted in characters', JS, 'new TextEncoder().encode(body).byteLength + PROMPT_EXTRA', 'Math.floor(body.length / 4)'],
  ['CS-CAPS', 'a feature that is off', DB, 'if not found or not v_f.enabled then', 'if not found then'], ['CS-CAPS', 'no cap a day', DB, '+ v_most > v_f.day_cap', '+ v_most < 0'], ['CS-CAPS', 'no cap a month', DB, '+ v_most > v_f.month_cap', '+ v_most < 0'],
  ['CS-CAPS', 'no cap on everything', DB, '+ v_most > coalesce(', '- 99999999999 > coalesce('], ['CS-CAPS', 'no bound on calls', DB, '>= v_f.day_calls', '>= 1000000'], ['CS-CAPS', 'a refusal still asks', JS, "if (!held || held.ok !== true) return { ok: false, reason: (held && held.error) || 'db' };", ''],
  ['CS-FAIL', 'a dropped line throws', JS, "const reason = stop.signal.aborted ? 'timeout' : 'down';", "const reason = stop.signal.aborted ? 'timeout' : 'down'; if (reason === 'down') throw new Error('x');"], ['CS-FAIL', 'a cut answer is taken', JS, "if (stop === 'max_tokens' || stop === 'model_context_window_exceeded') return { reason: 'too_long' };", ''],
  ['CS-COST', 'a lost call is free', SETTLE, "when p_status = 'lost' or p_in is null", "when p_status = 'lost' then 0 when p_in is null"], ['CS-COST', 'an open call is not counted', SPENT, 'coalesce(c.cost, c.reserved)', 'c.cost'],
];

async function arm(name, M, db) {
  await db.exec('begin');
  try {
    await db.exec("delete from public.hr_ai_calls; update public.hr_ai_features set enabled = true, day_cap = 100000, month_cap = 1000000, day_calls = 1000; update public.hr_ai_budget set month_cap = 10000000");
    return await ARMS[name](M, db);
  } catch (e) { return ['threw: ' + String(e && e.message).slice(0, 300)]; } finally { await db.exec('rollback'); }
}

async function main() {
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  const M = await load(SRC);
  let red = 0;
  if (!process.argv.includes('--mutate')) {
    for (const name of Object.keys(ARMS)) { const bad = await arm(name, M, db); red += bad.length ? 1 : 0; console.log(bad.length ? '✗ ' + name + ': ' + bad.join('\n    ') : '✓ ' + name); }
    console.log(red ? 'claude-spend: ' + red + ' arm(s) red' : 'claude-spend: all arms green');
    process.exit(red ? 1 : 0);
  }
  for (const [name, what, where, find, put] of MUTANTS) {
    let m = M, undo = null;
    if (where === JS) {
      if (!SRC.includes(find)) { console.error('✗ "' + what + '": anchor not found'); red++; continue; }
      m = await load(SRC.replace(find, put));
    } else if (where === 'sql') {
      await db.exec(find);
      undo = name === 'CS-DOOR' && /function/.test(find) ? 'revoke execute on function ' + DB + ' from authenticated' : 'revoke select on public.hr_ai_calls from anon; alter table public.hr_ai_calls enable row level security';
    } else {
      undo = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [where])).replace(/\r/g, '');
      if (!undo.includes(find)) { console.error('✗ "' + what + '": anchor not found in ' + where); red++; continue; }
      await db.exec(undo.replace(find, put));
    }
    const bad = await arm(name, m, db);
    if (undo) await db.exec(undo);
    if (!bad.length) { console.error('✗ ' + name + ' stayed green on: ' + what); red++; } else console.log('✓ ' + name + ' goes red on: ' + what + '  (' + bad[0].slice(0, 110) + ')');
  }
  console.log(red ? 'claude-spend --mutate: ' + red + ' survived' : 'claude-spend --mutate: every mutant killed');
  process.exit(red ? 1 : 0);
}
main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
