#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/job-took-from.mjs — A TOWN JOB SAYS WHAT IT TOOK AND FROM WHERE, AT ITS START AND ITS COLLECT, VIEWED AND CLOSED
//   (lane/work-storage-supplies, backend-architect, 2026-12-08; supabase/migrations/1192-job-took-from.sql. The work-bugs lane's finding:
//   a Cook Shrimp job took its Raw Shrimp out of Storage, nothing said so, and they looked lost.)
//
//   node tests/job-took-from.mjs            the guard (the replayed chain, the real client: a CharacterSession and the Work window's presses)
//   node tests/job-took-from.mjs --mutate   every planted defect must turn its arm red
//
// mutant-anchors: supabase/migrations/1192-job-took-from.sql src/session/job-quotes.js src/session/trade-sections.js src/shell/job-words.js src/shell/windows/work-jobs.js
// mutant-writes-tree: no — a DB mutant is planted in the live body on the replayed chain and put back; a client mutant in a temp copy of src/
//
// ci-step: in-page-6 | Job took from - a town job's start and Collect say what it took and from where, viewed and closed (1192)
// ci-run: node tests/job-took-from.mjs
// ci-run: node tools/mutant-gate.mjs node tests/job-took-from.mjs --mutate
//
// Every arm plays a fresh hero on the replayed chain through the real client: a CharacterSession on the hero's hr_load, the Work window's
// read (job-quotes.js askJobQuotes, hr_trade_job_quotes) and its presses (work-jobs.js actJobsPane: one hr_trade_job_start or
// hr_trade_job_end each), every RPC as the signed-in user. Cook Shrimp (meal_b0) takes PER Raw Shrimp a set (146 as shipped); two sets.
//   JT-START   THE START SAYS ITS TAKE: 100 Raw Shrimp in the bag and the rest of two sets in Storage. The window's Start: the answer line
//              reads "Job started · Used 292 Raw Shrimp (100 from the bag, 192 from Storage)", the numbers the server took (the bag and
//              Storage moved by exactly them, the job row's `took` the same)
//   JT-VIEWED  THE JOB VIEWED: the same split start, run to its end; the window's Collect (one hr_trade_job_end, not early). Its answer's
//              `took` is the start's; its `back` is what the journal handed back; the next read's last line ends "Used 292 Raw Shrimp
//              (100 from the bag, 192 from Storage)"
//   JT-STOP    A STOP HANDS THE BAG'S SHRIMP BACK TO STORAGE: the split start, the window's Stop at once. The answer's `back` is every
//              set's Raw Shrimp to Storage, equal to the trade_refund row's items and to what Storage gained; the bag keeps none. The last
//              line reads "Last job: Cook Shrimp stopped · Fee returned · Used 292 Raw Shrimp (100 from the bag, 192 from Storage) ·
//              292 Raw Shrimp back in Storage"
//   JT-CLOSED  THE BROWSER CLOSED: two sets from Storage only; the start says "Used 292 Raw Shrimp from Storage"; the job runs to its end
//              and the cron's sweep collects it with no page; the page comes back and the read's last line says the same take and the
//              hand-back the journal wrote (none said when it wrote none)
//   JT-WORDS   the words on the server's keys alone: the bag only, Storage only, split, two items, nothing taken, no key at all (a result
//              from before the server said: nothing, never "Used 0"); the hand-back to Storage; the answer line only beside Job started
// Exit: 0 green · 1 a red arm or a missed mutant · 2 harness.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// TRUE CONCURRENCY (PGlite is one backend): the settle builds `back` in the loop that credits Storage under the hero and depot locks, read
// from the body (1192's header). The drawn window (the line's room, its ellipsis): the visual gate's.
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { caseMiss, caseVerdict } from './_mutant-verdict.mjs';
import { bootReplay, ROOT } from './schema-replay.mjs';

const js = (v) => String(JSON.stringify(v === undefined ? null : v)).slice(0, 300);
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const canon = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
let N = 0;

/** The client modules under test, from `base` (the tree, or a mutant's own temp copy: its own module URLs). Plain URLs, as src/ imports
    them, so the read this guard asks and the one the window's press reads are one module (one held list). */
async function client(base) {
  const u = (p) => pathToFileURL(join(base, p)).href;
  return {
    CSN: await import(u('src/session/character-session.js')),
    JQ: await import(u('src/session/job-quotes.js')),
    TJ: await import(u('src/session/trade-sections.js')),
    WJ: await import(u('src/shell/windows/work-jobs.js')),
    JW: await import(u('src/shell/job-words.js')),
  };
}

const one = async (db, sql, p = []) => Object.values((await db.query(sql, p)).rows[0] || {})[0];
/** One RPC as the signed-in user, PostgREST's way: named arguments, its own transaction, the claim local to it. */
async function asUser(db, uid, name, args) {
  const k = Object.keys(args);
  await db.query('reset role');
  await db.query('begin');
  try {
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
    const r = await one(db, 'select to_jsonb(public.' + name + '(' + k.map((x, i) => x + ' => $' + (i + 1)).join(', ') + ')) as r', k.map((x) => args[x]));
    await db.query('commit');
    return r;
  } catch (e) { await db.query('rollback'); throw e; }
}

/** A fresh hero, idle on a fresh work day, `bag` and `storage` Raw Shrimp, a purse that pays any fee. */
async function hero(db, o) {
  const uid = '00000000-0000-4000-8000-' + String(119000000000 + ++N);
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  const c = await asUser(db, uid, 'hr_create_character', { p_slot: 0 });
  if (!c || c.ok !== true) throw Object.assign(new Error('HARNESS: hr_create_character refused ' + js(c)), { harness: true });
  /* a named hero (the client takes no unnamed one): letters only, one a hero */
  const name = 'Took' + String(N).split('').map((d) => 'abcdefghij'[Number(d)]).join('');
  const nm = await asUser(db, uid, 'hr_character_name_set', { p_slot: 0, p_name: name, p_idem: globalThis.crypto.randomUUID() });
  if (!nm || nm.ok !== true) throw Object.assign(new Error('HARNESS: the name ' + name + ' was refused ' + js(nm)), { harness: true });
  await db.query("update public.player_state set active_kind = 'idle', active_id = null, work_day = null, work_ms = 0 where user_id = $1 and slot = 0", [uid]);
  await db.query("delete from public.player_inventory where user_id = $1 and slot = 0 and item_id in ('shrimp', 'cooked_shrimp')", [uid]);
  await db.query("delete from public.account_bank where user_id = $1 and item_id in ('shrimp', 'cooked_shrimp')", [uid]);
  if (o.bag) await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'shrimp', $2)", [uid, o.bag]);
  if (o.storage) await db.query("insert into public.account_bank (user_id, item_id, qty) values ($1, 'shrimp', $2)", [uid, o.storage]);
  await db.query(`insert into public.account_wallet as w (user_id, gold) values ($1, 100000000)
                    on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now()`, [uid]);
  return uid;
}

/** The hero as the page holds it: a CharacterSession on its own hr_load, the server link every press and read goes through. */
async function page(db, C, uid) {
  const calls = [];
  const server = { rpc: async (name, args) => {
    await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
    try {
      const body = await asUser(db, uid, name, args);
      calls.push({ name, args, body });
      return { ok: true, status: 200, body };
    } catch (e) { calls.push({ name, args, error: e.message }); return { ok: false, status: 400, error: 'http_400', body: { message: e.message } }; }
  } };
  let clock = 1e6;
  const cs = new C.CSN.CharacterSession({ slot: 0, uid, server, now: () => (clock += 6000) });
  const load = async () => cs._take(await asUser(db, uid, 'hr_load', { p_slot: 0 }), 'load');
  if (!(await load())) throw Object.assign(new Error('HARNESS: the client refused the hero: ' + cs.lastVerdict), { harness: true });
  const account = { server };
  const read = async () => { await new Promise((ok) => { if (!C.JQ.askJobQuotes(account, cs, true, ok)) ok(); }); return C.JQ.jobListOf(cs); };
  const sc = { pending: false, msg: '' };
  const ctx = { character: cs, account };
  /* a press in the Work window as its handler takes it (work-jobs.js actJobsPane), then its answer as the window shows it */
  const press = async (action, id = 'meal_b0') => {
    const el = { getAttribute: (k) => (k === 'data-id' ? id : null) };
    const before = calls.length;
    C.WJ.actJobsPane(ctx, action, el, sc, () => {});
    for (let i = 0; i < 2000 && sc.pending; i++) await sleep(2);
    if (sc.pending) throw Object.assign(new Error('HARNESS: the press never answered'), { harness: true });
    return calls.slice(before).filter((c) => /^hr_trade_job_(start|end)$/.test(c.name));
  };
  return { cs, calls, load, read, press, sc, said: () => C.WJ.answerLine(sc) };
}

/** Move the hero's open job back by its whole length (and a minute): it has run to its end. */
async function runToEnd(db, uid) {
  await db.query(`update public.trade_jobs set started_at = started_at - (ends_at - started_at) - interval '1 minute', ends_at = now() - interval '1 minute'
                   where user_id = $1 and slot = 0 and settled_at is null`, [uid]);
}
const stock = async (db, uid) => ({
  bag: Number(await one(db, "select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = 'shrimp'), 0)", [uid])),
  storage: Number(await one(db, "select coalesce((select qty from public.account_bank where user_id = $1 and item_id = 'shrimp'), 0)", [uid])),
});
/** What the journal says a job handed back: its trade_return and trade_refund rows' items, summed. */
const journalBack = async (db, job) => (await one(db, `select coalesce(jsonb_object_agg(k, s), '{}'::jsonb) from (
    select e.key as k, sum(e.value::bigint) as s from public.player_ledger p, jsonb_each_text(p.meta->'items') e
     where p.meta->>'job' = $1 and p.meta->>'reason' in ('trade_return', 'trade_refund') group by e.key) x`, [job])) || {};

/** Start two Cook Shrimp sets from the window: the list read, then its Start on the row's whole quote. */
async function startTwo(db, C, uid, P, PER) {
  const list = await P.read();
  const row = list.rows.find((r) => r.id === 'meal_b0');
  if (!row || !row.quote || !row.quote.ok || row.quote.count !== 2) return 'fixture: Cook Shrimp reads ' + js(row && row.quote) + ' with ' + 2 * PER + ' Raw Shrimp held, want two sets';
  const sent = await P.press('work-go');
  const start = sent.find((c) => c.name === 'hr_trade_job_start');
  /* no mutant here stops the press going out: a Start that sent nothing is the harness's (a copy that cannot read its own list) */
  if (!start) return 'fixture: the Start sent nothing (' + js(P.said()) + ')';
  if (!start.body || start.body.ok !== true) return 'the Start answered ' + js(start);
  return start;
}

const words = (n, item, from) => n + ' ' + item + ' from ' + from;
const ARMS = {
  async 'JT-START'(db, C, PER) {
    const uid = await hero(db, { bag: 100, storage: 2 * PER - 100 }), P = await page(db, C, uid);
    const start = await startTwo(db, C, uid, P, PER);
    if (typeof start === 'string') return [start];
    const p = [], want = 'Job started. Used ' + 2 * PER + ' Raw Shrimp (100 from the bag, ' + (2 * PER - 100) + ' from Storage).';
    if (P.said() !== want) p.push('the window says ' + js(P.said()) + ', want ' + js(want));
    const took = await one(db, 'select took from public.trade_jobs where user_id = $1 and settled_at is null', [uid]);
    if (!same(start.body.job && start.body.job.took, took) || !same(took, { bag: { shrimp: 100 }, storage: { shrimp: 2 * PER - 100 } })) p.push('the start answered took ' + js(start.body.job && start.body.job.took) + ', the row holds ' + js(took));
    if (!same(await stock(db, uid), { bag: 0, storage: 0 })) p.push('after the start the bag and Storage hold ' + js(await stock(db, uid)) + ', want none of either');
    return p;
  },

  async 'JT-VIEWED'(db, C, PER) {
    const uid = await hero(db, { bag: 100, storage: 2 * PER - 100 }), P = await page(db, C, uid);
    const start = await startTwo(db, C, uid, P, PER);
    if (typeof start === 'string') return [start];
    await runToEnd(db, uid);
    const end = (await P.press('tjob-collect')).find((c) => c.name === 'hr_trade_job_end');
    if (!end || !end.body || end.body.ok !== true || end.args.p_early !== false) return ['the Collect answered ' + js(end)];
    const p = [], b = end.body, back = await journalBack(db, b.job);
    if (!same(b.took, start.body.job.took)) p.push('the Collect\'s took is ' + js(b.took) + ', the start took ' + js(start.body.job.took));
    if (!same(b.back, { storage: back })) p.push('the Collect\'s back is ' + js(b.back) + ', the journal handed back ' + js(back));
    const list = await P.read(), last = list.last;
    if (!last || last.id !== b.job) return p.concat('the read\'s last job is ' + js(last));
    const line = C.WJ.lastLineOf(null, last, list.rows);
    const tail = '. Used ' + 2 * PER + ' Raw Shrimp (100 from the bag, ' + (2 * PER - 100) + ' from Storage).' + backTail(back);
    if (!line.startsWith('Last job: ') || !line.endsWith(tail)) p.push('the last line reads ' + js(line) + ', want it to end ' + js(tail));
    return p;
  },

  async 'JT-STOP'(db, C, PER) {
    const uid = await hero(db, { bag: 100, storage: 2 * PER - 100 }), P = await page(db, C, uid);
    const start = await startTwo(db, C, uid, P, PER);
    if (typeof start === 'string') return [start];
    const end = (await P.press('tjob-stop')).find((c) => c.name === 'hr_trade_job_end');
    if (!end || !end.body || end.body.ok !== true || end.args.p_early !== true) return ['the Stop answered ' + js(end)];
    const p = [], b = end.body, back = await journalBack(db, b.job);
    if (b.attempts !== 0) return ['fixture: the stop at once worked ' + b.attempts + ' sets'];
    if (!same(b.took, { bag: { shrimp: 100 }, storage: { shrimp: 2 * PER - 100 } })) p.push('the Stop\'s took is ' + js(b.took));
    if (!same(back, { shrimp: 2 * PER }) || !same(b.back, { storage: back })) p.push('the Stop\'s back is ' + js(b.back) + ', the journal handed back ' + js(back));
    if (!same(await stock(db, uid), { bag: 0, storage: 2 * PER })) p.push('after the stop the bag and Storage hold ' + js(await stock(db, uid)) + ', want every set in Storage');
    const list = await P.read();
    const line = list.last ? C.WJ.lastLineOf(null, list.last, list.rows) : null;
    const want = 'Last job: Cook Shrimp stopped, fee refunded. Used ' + 2 * PER + ' Raw Shrimp (100 from the bag, ' + (2 * PER - 100) + ' from Storage). '
      + 2 * PER + ' Raw Shrimp back in Storage.';
    if (line !== want) p.push('the last line reads ' + js(line) + ', want ' + js(want));
    return p;
  },

  async 'JT-CLOSED'(db, C, PER) {
    const uid = await hero(db, { storage: 2 * PER }), P = await page(db, C, uid);
    const start = await startTwo(db, C, uid, P, PER);
    if (typeof start === 'string') return [start];
    const p = [], used = 'Used ' + words(2 * PER, 'Raw Shrimp', 'Storage');
    if (P.said() !== 'Job started. ' + used + '.') p.push('the window says ' + js(P.said()) + ', want ' + js('Job started. ' + used + '.'));
    /* the browser closes; the job runs to its end and the cron's sweep collects it, nobody signed in */
    await runToEnd(db, uid);
    await db.query('reset role');
    const swept = await one(db, 'select public.hr_trade_jobs_sweep(10, $1::uuid)', [uid]);
    const row = (await db.query('select id::text as id, result from public.trade_jobs where user_id = $1 order by started_at desc limit 1', [uid])).rows[0];
    if (!swept || swept.settled !== 1 || !row || !row.result) return ['the sweep answered ' + js(swept)];
    const back = await journalBack(db, row.id);
    if (!same(row.result.took, start.body.job.took) || !same(row.result.back, { storage: back })) p.push('the swept result holds took ' + js(row.result.took) + ' back ' + js(row.result.back) + ', the start took ' + js(start.body.job.took) + ', the journal handed back ' + js(back));
    /* the page comes back */
    await P.load();
    const list = await P.read(), last = list.last;
    const line = last && last.id === row.id ? C.WJ.lastLineOf(null, last, list.rows) : null;
    if (!line || !line.startsWith('Last job: ') || !line.endsWith('. ' + used + '.' + backTail(back))) p.push('the page back reads ' + js(line) + ', want it to end ' + js('. ' + used + '.' + backTail(back)));
    return p;
  },

  async 'JT-WORDS'(db, C) {
    const p = [], T = C.JW.tookWords, B = C.JW.backWords, at = (o) => C.TJ.placesOf(o);
    const cases = [
      ['the bag only', T(at({ bag: { shrimp: 146 }, storage: {} })), 'Used 146 Raw Shrimp from the bag'],
      ['Storage only', T(at({ bag: {}, storage: { shrimp: 146 } })), 'Used 146 Raw Shrimp from Storage'],
      ['split', T(at({ bag: { shrimp: 100 }, storage: { shrimp: 192 } })), 'Used 292 Raw Shrimp (100 from the bag, 192 from Storage)'],
      ['two items', T(at({ bag: { copper_ore: 5 }, storage: { shrimp: 1460 } })), 'Used 5 Copper Ore from the bag and 1,460 Raw Shrimp from Storage'],
      ['nothing taken (a gather)', T(at({ bag: {}, storage: {} })), ''],
      ['no key (a result from before the server said)', T(at(undefined)), ''],
      ['a forged count is not a count', T(at({ bag: { shrimp: -3 }, storage: { shrimp: 'x' } })), ''],
      ['the hand-back', B(at({ storage: { shrimp: 292 } })), '292 Raw Shrimp back in Storage'],
      ['no hand-back', B(at({ storage: {} })), ''],
      ['no key', B(at(null)), ''],
      ['beside Job started', C.WJ.answerLine({ msg: 'Job started', took: 'Used 146 Raw Shrimp from Storage' }), 'Job started. Used 146 Raw Shrimp from Storage.'],
      ['beside any other answer', C.WJ.answerLine({ msg: 'Collected', took: 'Used 146 Raw Shrimp from Storage' }), 'Collected'],
      ['a start that took nothing', C.WJ.answerLine({ msg: 'Job started', took: '' }), 'Job started'],
    ];
    for (const [what, got, want] of cases) if (got !== want) p.push(what + ' reads ' + js(got) + ', want ' + js(want));
    /* a last job the server settled before it said: the line has no Used */
    const old = { id: 'j', recipe: 'meal_b0', name: 'Cook Shrimp', face: 'cooked_shrimp', attempts: 2, plain: 292, fine: 0, master: 0, refunded: 0, xp: 40, sets: 2, took: null, back: null };
    const line = C.WJ.lastLineOf(null, old, [{ id: 'meal_b0', trade: 'cooking' }]);
    if (line !== 'Last job: 292 Cooked Shrimp in Storage (+40 Cooking XP)') p.push('a result from before reads ' + js(line));
    if (C.WJ.lastLineOf({ id: 'k' }, { ...old, took: at({ storage: { shrimp: 292 } }) }, []) !== '') p.push('a running job\'s box says a last job');
    return p;
  },
};
/* the hand-back the journal wrote, as the last line says it ('' when none) */
const backTail = (back) => (Object.values(back).some((n) => Number(n) > 0)
  ? ' ' + Object.keys(back).sort().map((k) => back[k] + ' ' + (k === 'shrimp' ? 'Raw Shrimp' : k)).join(', ') + ' back in Storage.' : '');

const CLOSE = 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)';
/* planted in the live body on the replayed chain (pg_get_functiondef), then put back */
const DB_MUTANTS = [
  { arm: 'JT-VIEWED', fn: CLOSE, name: 'the result says nothing it took', find: "'took', j.took, 'back',", replace: "'back'," },
  { arm: 'JT-STOP', fn: CLOSE, name: 'the result hands nothing back', find: "v_back := v_back || jsonb_build_object(l.item, v_n + l.per * coalesce((v_had->>'returned')::bigint, 0));", replace: 'null;' },
  { arm: 'JT-STOP', fn: CLOSE, name: 'the result forgets the bag', find: "'took', j.took, 'back',", replace: "'took', jsonb_build_object('bag', '{}'::jsonb, 'storage', j.took->'storage'), 'back'," },
  { arm: 'JT-STOP', fn: CLOSE, name: 'the hand-back is said to go where it came from', find: "'back', jsonb_build_object('storage', v_back))", replace: "'back', jsonb_build_object('bag', v_back))" },
  { arm: 'JT-CLOSED', fn: CLOSE, name: 'the sweep\'s settle says nothing it took', find: "'took', j.took, 'back',", replace: "'took', '{}'::jsonb, 'back'," },
];
/* planted in a temp copy of src/ */
const CLIENT_MUTANTS = [
  ['JT-VIEWED', 'src/session/job-quotes.js', 'took: placesOf(r.took), back: placesOf(r.back) };', 'took: null, back: placesOf(r.back) };'],
  ['JT-STOP', 'src/session/job-quotes.js', 'took: placesOf(r.took), back: placesOf(r.back) };', 'took: placesOf(r.took), back: null };'],
  ['JT-WORDS', 'src/session/trade-sections.js', 'return { bag: side(o.bag), storage: side(o.storage) };', 'return { bag: side(o.bag), storage: side(o.bag) };'],
  ['JT-WORDS', 'src/shell/job-words.js', "from: t(b ? 'work.job_from_bag' : 'work.job_from_storage')", "from: t(b ? 'work.job_from_storage' : 'work.job_from_bag')"],
  ['JT-STOP', 'src/shell/job-words.js', 'return [b && s ? t(', 'return [false ? t('],
  ['JT-WORDS', 'src/shell/job-words.js', 'const m = (back && back.storage) || {};', 'const m = (back && back.bag) || {};'],
  ['JT-START', 'src/shell/windows/work-jobs.js', "t('work.job_starting'), (a) => startedSaid(sc, a), cs);", "t('work.job_starting'), () => t('work.job_started'), cs);"],
  ['JT-START', 'src/shell/windows/work-jobs.js', "sc.msg === t('work.job_started') && sc.took ? sentences([sc.msg, sc.took]) : sc.msg", 'sc.msg'],
  ['JT-WORDS', 'src/shell/windows/work-jobs.js', "sc.msg === t('work.job_started') && sc.took ?", 'sc.took ?'],
  ['JT-VIEWED', 'src/shell/windows/work-jobs.js', "sentences([line, nothingMadeWords(last) ? '' : short, tookWords(last.took), backWords(last.back)]);", "sentences([line, nothingMadeWords(last) ? '' : short, backWords(last.back)]);"],
  ['JT-CLOSED', 'src/shell/windows/work-jobs.js', "sc.took = tookWords(placesOf(job && typeof job === 'object' ? job.took : null));", "sc.took = '';"],
];

async function play(db, C, PER, name) {
  /* JT-STOP's job paid a fee, as one started before Workstations opened did (2370); the rest play with them on, as the chain ends */
  await db.query("update public.hr_flags set enabled = $1 where key = 'work_benches'", [name !== 'JT-STOP']);
  try { return await ARMS[name](db, C, PER); }
  catch (e) { if (e.harness) throw e; return ['threw: ' + String(e.message).split('\n')[0].slice(0, 300)]; }
}

async function main() {
  let db, C, PER;
  try {
    ({ db } = await bootReplay());
    C = await client(ROOT);
    PER = Number(await one(db, "select (inputs->>'shrimp')::bigint from public.hr_trade_recipes where recipe = 'meal_b0'"));
    if (!(PER > 100)) throw new Error('Cook Shrimp takes ' + PER + ' Raw Shrimp a set, want over 100 (the split puts 100 in the bag)');
    if (!(await one(db, "select enabled from public.hr_flags where key = 'trade_jobs'"))) throw new Error('trade_jobs is dark at the chain end');
  } catch (e) { console.error('job-took-from: HARNESS ' + String(e.message).split('\n')[0]); process.exit(2); }
  try {
    if (!process.argv.includes('--mutate')) {
      let red = 0;
      for (const name of Object.keys(ARMS)) {
        const p = await play(db, C, PER, name); red += p.length ? 1 : 0;
        console.log((p.length ? '✗ ' : '✓ ') + name + (p.length ? ': ' + p.join(' | ') : ''));
      }
      console.log('job-took-from: ' + (red ? red + ' arm(s) RED' : 'green: a town job\'s start and its Collect say what it took and from where, viewed, stopped and closed'));
      process.exit(red ? 1 : 0);
    }
    let bad = 0;
    const green = new Map();
    const control = async (arm) => {
      if (!green.has(arm)) { const c = await play(db, C, PER, arm); green.set(arm, c.length === 0); if (c.length) console.log('✗ ' + arm + ' is red with no mutant: ' + c[0]); }
      return green.get(arm);
    };
    for (const m of DB_MUTANTS) {
      if (!(await control(m.arm))) { bad++; continue; }
      await db.query('reset role');
      const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
      if (def.split(m.find).length !== 2) { bad++; console.log('✗ anchor not found once: ' + m.name); continue; }
      await db.exec(def.replace(m.find, () => m.replace));
      let v;
      try { v = await caseVerdict(() => play(db, C, PER, m.arm), m.arm); } finally { await db.query('reset role'); await db.exec(def); }
      const miss = caseMiss(m.name, m.arm, v);
      bad += miss ? 1 : 0;
      console.log(miss ? '✗ ' + miss : '  caught  ' + m.arm + ': ' + m.name + ' (' + v.why.slice(0, 110) + ')');
    }
    /* THE COPY'S OWN CONTROL: every arm green on a temp copy of src with nothing planted, so a copy that cannot play is never a catch */
    const planted = async (file, from, to, run) => {
      const dir = mkdtempSync(join(tmpdir(), 'job-took-from-'));
      try {
        cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
        if (file) {
          const f = join(dir, file);
          const src = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
          if (src.split(from).length !== 2) return { anchor: false };
          writeFileSync(f, src.replace(from, () => to));
        }
        return { anchor: true, out: await run(await client(dir)) };
      } finally { rmSync(dir, { recursive: true, force: true }); }
    };
    const copyRed = (await planted(null, null, null, async (MC) => {
      const red = [];
      for (const arm of Object.keys(ARMS)) { const c = await play(db, MC, PER, arm); if (c.length) red.push(arm + ': ' + c[0]); }
      return red;
    })).out;
    if (copyRed.length) { console.log('✗ the unplanted copy of src is red (no client mutant can be judged): ' + copyRed.join(' | ')); bad += CLIENT_MUTANTS.length; }
    else console.log('  ✓ clean control: every arm green on an unplanted copy of src');
    for (const [arm, file, from, to] of copyRed.length ? [] : CLIENT_MUTANTS) {
      if (!(await control(arm))) { bad++; continue; }
      const r = await planted(file, from, to, (MC) => caseVerdict(() => play(db, MC, PER, arm), arm));
      if (!r.anchor) { bad++; console.log('✗ anchor not found once: ' + file + ': ' + from.slice(0, 60)); continue; }
      const miss = caseMiss(file + ': ' + from.slice(0, 50), arm, r.out);
      bad += miss ? 1 : 0;
      console.log(miss ? '✗ ' + miss : '  caught  ' + arm + ': ' + file + ' (' + r.out.why.slice(0, 110) + ')');
    }
    const total = DB_MUTANTS.length + CLIENT_MUTANTS.length;
    console.log('job-took-from --mutate: ' + (bad ? bad + ' failure(s)' : 'all ' + total + ' caught'));
    process.exit(bad ? 1 : 0);
  } catch (e) { console.error('job-took-from: HARNESS ' + String(e.stack || e.message).slice(0, 400)); process.exit(2); }
}
if (isMain(import.meta.url)) await main();
