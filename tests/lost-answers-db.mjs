#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/lost-answers-db.mjs — THE REPLY DROPPED AFTER THE SERVER ACTED, ON THE REAL VERBS: ONE CHARGE, ONE KEY, THE TRUTH.
//
//   node tests/lost-answers-db.mjs                    the arms
//   node tests/lost-answers-db.mjs --mutate           every planted defect must turn an arm RED
//
// ci-step: db-replay-17 | Lost answers on the replayed chain - the reply dropped after the real RPC or engine verb acted is one charge under one key
// ci-run: node tests/lost-answers-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/lost-answers-db.mjs --mutate
//
// mutant-anchors: src/session/press-keys.js src/session/server.js supabase/functions/hr-accrue/press-decided.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
// QA pass 13 P1 (exports/qa13-b): the Shop, the +2 h stamina, a Works gift, Enter, Leave and a called boss, each with its reply lost.
// tests/lost-answers.mjs proves the client's rule over a fake server; here the client's REAL link (src/session/server.js, press-keys.js)
// speaks to the REAL functions: Postgres verbs on the replayed chain as the signed-in user, engine verbs through the shipped hr-accrue
// modules. For each verb the server acts and the reply is thrown away; the arm then asks
//   LD-ONE   the press ends with the server's yes, its effect made exactly ONCE, every send under one key
//   LD-TWICE the same verb under a second key DOES act again (or is refused by its own state): the arm can see a second charge
//   LD-NO    a press the server refused, its refusal lost: the resend answers the same refusal, nothing moved
//   LD-DRY   a press the server decided, its reply lost, resent into a budget spent dry: the resend answers its decision (and the words'
//            receipt), never rate_limited, nothing moved twice (1121-press-key-first.sql; hr-accrue press-decided.js decidedFirst)
//   LD-FRESH a press refused by the RPC that read its key asks nothing more: no hr_press_decided statement, its own refusal (not
//            `replayed`, its stage kept) (next run 47240334179, market-edge E1: an ask after every refusal was a statement each)
// ════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, runPureGuard } from './_pure-guard.mjs';
import { bootReplay } from './schema-replay.mjs';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
/* the engine's modules from `base`: a mutant planted in the edge (press-decided.js) reaches the verbs the arms press */
const edgeOf = async (base) => { const e = (f) => import(pathToFileURL(join(base, 'supabase/functions/hr-accrue', f)).href);
  return { ...await e('shop-buy.js'), ...await e('vendor-sell.js'), ...await e('unlock-buy.js'), ...await e('equip.js') }; };
const REQ = await import(pathToFileURL(join(ROOT, 'supabase/functions/hr-accrue', 'request.js')).href);
const key = () => globalThis.crypto.randomUUID();
const tick = () => new Promise((r) => setImmediate(r));
let boot = null;   // one replay for every run of the arms; each arm plays its own fresh hero

async function world() {
  if (boot) return boot;
  const { db } = await bootReplay({ keepClosed: false });
  await H.pinDice(db);
  await db.query('update public.hr_hunt_config set enabled = true where id');
  const M = await H.loadEdge(H.ROOT);
  const sigs = new Map();
  const q = async (s, p) => (await db.query(s, p)).rows;
  const exec = async (text, params) => {
    await db.exec('set role hr_engine');
    try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); }
  };
  /* PostgREST's call: named arguments, as the signed-in user (tests/hunt-sessions-settle.mjs asUser) */
  async function rpc(uid, name, args) {
    if (!sigs.has(name)) sigs.set(name, (await q(`select p.proargnames[1:p.pronargs] as names, (select array_agg(format_type(t, null) order by i) from unnest(p.proargtypes::oid[]) with ordinality a(t, i)) as types
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = $1`, [name]))[0]);
    const sig = sigs.get(name);
    if (!sig) return { status: 404, body: { code: 'PGRST202' } };
    const params = [], list = Object.entries(args).map(([k, v]) => {
      params.push(v === null || v === undefined ? null : typeof v === 'object' ? JSON.stringify(v) : String(v));
      return k + ' := $' + params.length + '::text::' + sig.types[sig.names.indexOf(k)];
    });
    await db.query('begin');
    try {
      await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.headers', $2, true)", [uid, JSON.stringify({ 'cf-connecting-ip': '198.51.' + (Number(uid.slice(-6)) % 250) + '.7' })]);
      const out = (await db.query('select to_jsonb(public.' + name + '(' + list.join(', ') + ')) as r', params)).rows[0].r;
      await db.query('commit');
      return { status: 200, body: out };
    } catch (e) { await db.query('rollback'); return { status: 400, body: { code: e.code, message: e.message } }; }
  }
  /* index.ts's dispatch of the four verbs here, field by field */
  async function engine(uid, body, EDGE) {
    const i = REQ.parseIntent(body), o = { exec, user: uid, slot: i.slot, intentId: i.intentId };
    const out = i.verb === 'shop_buy' ? await EDGE.runShopBuy({ ...o, offer: i.offer, qty: i.qty }) : i.verb === 'vendor_sell_many' ? await EDGE.runVendorSellMany({ ...o, lines: i.lines })
      : i.verb === 'unlock_buy' ? await EDGE.runUnlockBuy({ ...o, offer: i.offer }) : await EDGE.runEquip({ ...o, equip: i.equip });
    return { status: out.status, body: out.body };
  }
  boot = { db, M, q, rpc, engine, exec };
  return boot;
}

let at = 0;
/** The client's real link for a hero: `lose` replies thrown away after the server acted. */
function linkFor(MS, MP, w, uid, EDGE) {
  const t = { lose: 0, sent: [], waits: [], now: 1e6, dry: false };
  const fetch = async (url, init) => {
    const name = String(url).split('?')[0].split('/').pop(), body = JSON.parse(init.body);
    t.sent.push(body.p_idem || body.intentId || null);
    /* every send on a fresh budget, or (LD-DRY) every resend on one spent dry */
    if (t.dry && t.sent.length > 1) await w.q('update public.hr_rate_counters set n = 100000, window_start = now() where user_id = $1', [uid]);
    else await w.q('delete from public.hr_rate_counters where user_id = $1', [uid]);
    const out = name === 'hr-accrue' ? await w.engine(uid, body, EDGE) : await w.rpc(uid, name, body);
    if (t.lose > 0) { t.lose--; throw new TypeError('connection reset'); }
    return { ok: out.status < 300, status: out.status, json: async () => out.body };
  };
  t.link = MS.createServerLink({ url: 'http://x', publishableKey: 'k', token: () => 'jwt', fetch,
    press: (po) => MP.createPressKeys({ ...po, now: () => t.now, setTimer: (fn, ms) => { t.waits.push({ fn, ms }); } }) });
  t.press = async (ask) => {
    let done = false;
    const p = ask(t.link).then((r) => { done = true; return r; });
    for (let i = 0; i < 4000 && !done; i++) { const x = t.waits.shift(); if (x) { t.now += x.ms; x.fn(); } await new Promise((r) => setTimeout(r, x ? 0 : 1)); await tick(); }
    return p;
  };
  return t;
}

async function pure(base) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const MS = await imp('src/session/server.js'), MP = await imp('src/session/press-keys.js'), EDGE = await edgeOf(base);
  const w = await world(), { q, M } = w, fails = [];
  const one = async (s, p) => Object.values((await q(s, p))[0] || {})[0];
  const gold = async (u) => Number(await one('select gold from public.account_wallet where user_id = $1', [u]));
  const bag = async (u, item) => Number(await one('select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)', [u, item]));
  const store = async (u, item) => Number(await one('select coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0)', [u, item]));
  const hunts = async (u) => Number(await one('select count(*) from public.hunt_sessions where user_id = $1', [u]));
  const open = async (u) => Number(await one('select count(*) from public.hunt_sessions where user_id = $1 and ended_at is null', [u]));
  const stam = async (u) => Number(await one('select public.hr_stamina_of(user_id, slot, now()) from public.player_state where user_id = $1 and slot = 0', [u]));
  const hero = async (o = {}) => {
    const uid = '00000000-0000-4000-8000-' + String(105700000000 + ++at);
    await w.db.query('begin');
    await H.character(w.db, M, uid, { level: 20, gold: 900000, inv: { cooked_shrimp: 40, bronze_sword: 2, ...o.inv } });
    await w.db.query('commit');
    if (o.sql) await w.db.query(o.sql, [uid]);
    return uid;
  };
  const quote = async (u) => (await one('select public.hr_state_of($1, 0)', [u])).time_blocks.hunt.price;

  /* each verb: the ask under a key, what one press does ([what, read, by]), and what a second key does: 'again' (acts twice) or a refusal */
  const ARMS = [
    ['shop_buy', {}, async () => (l, k) => l.accrue({ verb: 'shop_buy', slot: 0, offer: 'supply.copper_studs', qty: 1, intentId: k }),
      [['gold', gold, -90]], 'again'],
    ['vendor_sell_many', {}, async () => (l, k) => l.accrue({ verb: 'vendor_sell_many', slot: 0, lines: [{ item: 'bronze_sword', qty: 1 }], intentId: k }),
      [['swords', (u) => bag(u, 'bronze_sword'), -1]], 'again'],
    ['unlock_buy', {}, async () => (l, k) => l.accrue({ verb: 'unlock_buy', slot: 0, offer: 'bank.0', intentId: k }),
      [['gold', gold, async () => -Number(await one("select gold from public.hr_unlock_offers where offer_id = 'bank.0'", []))]], 'refused'],
    ['equip', {}, async () => (l, k) => l.accrue({ verb: 'equip', slot: 0, equip: { weapon: 'bronze_sword' }, intentId: k }),
      [['swords', (u) => bag(u, 'bronze_sword'), -1]], null],
    ['hr_time_buy', { sql: 'update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = $1' },
      async (u) => { const p = await quote(u); return (l, k) => l.rpc('hr_time_buy', { p_kind: 'hunt', p_slot: 0, p_price: p, p_idem: k }); },
      [['gold', gold, async (u, p) => -p], ['stamina', stam, (u, p, d) => d >= 2 * 3600000 - 60000 && d <= 2 * 3600000 + 60000]], 'refused', (u) => quote(u)],
    ['hr_town_works_give', {}, async () => { const pr = await one("select project_id from public.hr_town_works order by sort limit 1", []).catch(async () => one('select project_id from public.hr_town_works limit 1', []));
      return (l, k) => l.rpc('hr_town_works_give', { p_slot: 0, p_project: pr, p_amount: 1000, p_idem: k }); }, [['gold', gold, -1000]], 'again'],
    ['hr_bank_move', {}, async () => (l, k) => l.rpc('hr_bank_move', { p_slot: 0, p_item: 'cooked_shrimp', p_qty: 5, p_dir: 'deposit', p_idem: k }),
      [['bag', (u) => bag(u, 'cooked_shrimp'), -5], ['storage', (u) => store(u, 'cooked_shrimp'), 5]], 'again'],
    ['hr_hunt_enter', {}, async () => (l, k) => l.rpc('hr_hunt_enter', { p_slot: 0, p_hunt: 'meadowbrook_thicket', p_bag: [{ item: 'cooked_shrimp', qty: 10 }], p_preset: 0, p_hours: null, p_idem: k }),
      [['hunts', hunts, 1], ['open', open, 1], ['bag', (u) => bag(u, 'cooked_shrimp'), -10]], 'refused'],
    ['hr_hunt_leave', { enter: true }, async () => (l, k) => l.rpc('hr_hunt_leave', { p_slot: 0, p_idem: k }), [['hunts', hunts, 0]], null],
    ['hr_boss_call', { sql: "insert into public.player_progress (user_id, slot, kind, key, period_key, value) values ($1, 0, 'stat', 'ev:kill_monster:rat_king', '', 50)" },
      async () => (l, k) => l.rpc('hr_boss_call', { p_slot: 0, p_call: 'rat_king', p_fights: 1, p_price: 0, p_idem: k }),
      [['hunts', hunts, 1], ['open', open, 1], ['stamina', stam, (u, p, d) => d <= -2 * 60000 + 5000 && d >= -2 * 60000 - 60000]], 'refused'],
  ];
  for (const [verb, o, make, effects, second, priceOf] of ARMS) {
    try {
      const u = await hero(o), t = linkFor(MS, MP, w, u, EDGE);
      if (o.enter) await t.press((l) => l.rpc('hr_hunt_enter', { p_slot: 0, p_hunt: 'meadowbrook_thicket', p_bag: [], p_preset: 0, p_hours: null, p_idem: key() }));
      const price = priceOf ? await priceOf(u) : null, ask = await make(u);
      const read = () => Promise.all(effects.map(([, f]) => f(u)));
      const once = async (before, after, what) => {
        for (let i = 0; i < effects.length; i++) {
          const [n, , by] = effects[i], d = after[i] - before[i];
          const ok = typeof by === 'number' ? d === by : by.length >= 3 ? by(u, price, d) : d === await by(u, price);
          if (!ok) fails.push(`LD-ONE ${verb}: ${what}: ${n} moved ${d}`);
        }
      };
      const b0 = await read();
      t.lose = 1; t.sent.length = 0;
      const r = await t.press((l) => ask(l, key()));
      if (!(r.ok && r.body && r.body.ok === true)) fails.push(`LD-ONE ${verb}: the press ended ${JSON.stringify(r).slice(0, 220)}`);
      if (t.sent.length < 2 || new Set(t.sent).size !== 1) fails.push(`LD-ONE ${verb}: ${t.sent.length} sends under ${new Set(t.sent).size} keys`);
      const b1 = await read();
      await once(b0, b1, 'a press whose reply was lost');
      if (second) {
        const s = await t.press((l) => ask(l, key()));
        const b2 = await read(), moved = b2.some((x, i) => (effects[i][1] === stam ? Math.abs(x - b1[i]) > 60000 : x !== b1[i]));
        if (second === 'again' ? !(s.ok && s.body.ok === true && moved) : !!(s.body && s.body.ok === true) || moved) fails.push(`LD-TWICE ${verb}: a second key answered ${JSON.stringify(s.body || s.error).slice(0, 160)}, moved ${moved}`);
      }
    } catch (e) { fails.push(`LD-ONE ${verb} threw: ${String(e.message).split('\n')[0]}`); }
  }
  { // LD-NO
    const u = await hero(), t = linkFor(MS, MP, w, u, EDGE);
    await w.q('update public.account_wallet set gold = 5 where user_id = $1', [u]);
    t.lose = 1;
    const r = await t.press((l) => l.accrue({ verb: 'shop_buy', slot: 0, offer: 'supply.copper_studs', qty: 1, intentId: key() }));
    if (!r.body || r.body.error !== 'insufficient_gold' || await gold(u) !== 5 || new Set(t.sent).size !== 1) fails.push('LD-NO a refused press whose refusal was lost ended ' + JSON.stringify(r.body || r).slice(0, 200) + ', gold ' + await gold(u));
  }
  { // LD-DRY
    const u = await hero(), t = linkFor(MS, MP, w, u, EDGE), g0 = await gold(u);
    t.lose = 1; t.dry = true; t.sent.length = 0;
    const r = await t.press((l) => l.accrue({ verb: 'shop_buy', slot: 0, offer: 'supply.copper_studs', qty: 1, intentId: key() }));
    const b = r.body || {};
    if (!(r.ok && b.ok === true && b.replayed === true && b.decided && b.decided.gold === -90) || await gold(u) !== g0 - 90 || t.sent.length < 2 || new Set(t.sent).size !== 1) {
      fails.push('LD-DRY a decided press resent into a dry budget ended ' + JSON.stringify(b).slice(0, 220) + ', gold moved ' + (await gold(u) - g0) + ', ' + t.sent.length + ' sends'); }
  }
  { // LD-FRESH
    const u = await hero(), texts = [];
    await w.q('update public.account_wallet set gold = 5 where user_id = $1', [u]);
    await w.q('delete from public.hr_rate_counters where user_id = $1', [u]);
    const exec = (s, p) => { texts.push(s); return w.exec(s, p); };
    const out = await EDGE.runShopBuy({ exec, user: u, slot: 0, intentId: key(), offer: 'supply.copper_studs', qty: 1 });
    const b = out.body || {};
    if (out.status !== 409 || b.error !== 'insufficient_gold' || b.stage !== 'apply' || b.replayed === true || texts.some((x) => x.includes('hr_press_decided'))) {
      fails.push('LD-FRESH a press refused by its own RPC answered ' + JSON.stringify({ status: out.status, error: b.error, stage: b.stage, replayed: b.replayed }) + ' after '
        + texts.length + ' statements' + (texts.some((x) => x.includes('hr_press_decided')) ? ', one of them asking whether it was decided' : '')); }
  }
  return fails;
}

const PK = 'src/session/press-keys.js';
const MUTANTS = [
  ['a fresh key on the retry (LD-ONE)', PK, '        ans = await send(body);\n      }', "        ans = await send({ ...body, [Object.keys(body).find((k) => k === 'p_idem' || k === 'intentId')]: globalThis.crypto.randomUUID() });\n      }"],
  ['a lost answer is never asked about (LD-ONE)', PK, '    if (!p.kept && !lostAnswer(ans)) {', '    if (!p.kept) {'],
  ['a refused press never asks whether it was decided (LD-DRY)', 'supabase/functions/hr-accrue/press-decided.js',
    '  if ((out.status !== 409 && out.status !== 429) || !press.name || !o.intentId) return out;', '  return out;'],
  ['a refusal from the RPC that read the key asks again (LD-FRESH)', 'supabase/functions/hr-accrue/press-decided.js',
    '  if (keyRead && out.status !== 429) return out;\n', ''],
  ['the engine\'s intents are not keyed (LD-ONE)', 'src/session/server.js', "asked && typeof asked.intentId === 'string' ? keys.press('hr-accrue', asked, 'intentId', ask) : ask(asked);", 'ask(asked);'],
];

runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/lost-answers-db.mjs', pure, mutants: MUTANTS, copy: ['supabase/functions'],
  green: 'a reply lost after the real verb acted is one charge under one key (shop, sell, unlock, equip, time, works, storage, enter, leave, call), and its resend into a dry budget answers its decision; a refusal its own RPC gave asks nothing more' })
  .then((code) => process.exit(code));
