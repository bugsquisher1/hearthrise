#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hall-works-window.mjs — THE HOUSE'S HALL WORKS, PLAYED AGAINST THE REPLAY (lane/sw3-works-client; 12-targets 9.5,
//   11-build-audit SW-3; CLAUDE.md §6 rules 6 and 11).
//
//   node tests/hall-works-window.mjs   the happy path and the window's rules
//
// ci-step: db-replay-16 | Hall works - the House section buys a work at the server's price and shows the envelope (SW-3)
// ci-run: node tests/hall-works-window.mjs
//
// The client half of the hall's works, on the real modules (src/session/hall-works-sections.js, hall-works-intents.js,
// src/shell/windows/house-works-body.js worksView and workName, src/data/refusal-words.js) and the real server (the replayed
// chain, PGlite, hr_hall_work_buy called as PostgREST calls it). The character is a test double that holds the envelope it was given,
// as CharacterSession does: load(env) replaces it, resync() re-reads hr_load.
//   HK-HIDE   a hall one deed short: the section is hidden (the server's `open` false), whatever the purse
//   HK-PLAY   the hall whole: the section shows the 20 works by name and the next one at the server's price, Buy on; the press sends ONE
//             hr_hall_work_buy at that price, and the answer's envelope (rule 11) is what the section shows next: the work built, the
//             next one priced, the purse down by exactly the price; a reload (hr_load) says the same
//   HK-STALE  a press at the price the screen saw before the buy is refused by the server (work_out_of_order), said in the verb's words,
//             re-reads the hero once, and moves no gold
//   HK-OFF    Buy is off while a press is out, while the purse is short, and on the server's daily cap; every work built says so
//   HK-WORDS  every refusal the House can meet has its own words under the verb (no fallback)
//   HK-CARD   the works rule's one offer on the coach card: "Save for the next work" at the server's next price, or no card
//   HK-SINK   no gold-sinks.js row is also a hall work or a glow (one look, one price; the check left gold-sinks.js so the works leave
//             the boot path)
// Exit: 0 green · 1 a red arm · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { bootReplay, ROOT } from './schema-replay.mjs';

const mod = (f) => import(pathToFileURL(join(ROOT, f)).href);
const { HALL_WORKS, WEAPON_GLOW } = await mod('src/data/hall-works.js');
const { SINK_RULES } = await mod('src/data/gold-sinks.js');
const { REFUSAL_VERB_WORDS } = await mod('src/data/refusal-words.js');
const { hallWorksOf } = await mod('src/session/hall-works-sections.js');
const { buyHallWork } = await mod('src/session/hall-works-intents.js');
const { worksView, workName } = await mod('src/shell/windows/house-works-body.js');
const workNames = () => HALL_WORKS.rows.map((_, n) => workName(n));
const { refusalText } = await mod('src/shell/intent-words.js');

const UID = '000000c0-0000-4000-a000-00000000a2a3';
const q = async (db, sql, params) => (await db.query(sql, params)).rows;
const one = async (db, sql, params) => { const r = await q(db, sql, params); return r[0] ? Object.values(r[0])[0] : undefined; };
const purseOf = async (db) => Number(await one(db, 'select coalesce((select gold from public.account_wallet where user_id = $1), 0)::text', [UID]));

/* As PostgREST calls it: the JWT subject set and `set role authenticated`, in a savepoint (a refusal by the database leaves the arm usable). */
async function as(db, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [UID, JSON.stringify({ sub: UID, role: 'authenticated' })]);
  await db.query('savepoint hk_as');
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; await db.exec('reset role'); await db.query('release savepoint hk_as'); return r ? Object.values(r)[0] : undefined; }
  catch (e) { await db.query('rollback to savepoint hk_as'); await db.exec('reset role'); return { thrown: String(e.message).split('\n')[0] }; }
  finally { await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
}

/* The account as tests/hall-work-buy.mjs makes it: hero 0 through the real verb and named, every deed and rung but `but` (FIXTURE rows),
   its purse `gold`. */
async function account(db, gold, but = null) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [UID]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'hall-works-window test') on conflict (user_id) do nothing", [UID]);
  const v = await as(db, 'select public.hr_create_character(0)', []);
  if (!v || v.ok !== true) throw new Error('HARNESS: hr_create_character answered ' + JSON.stringify(v).slice(0, 200));
  await db.query("insert into public.character_names (user_id, slot, name, canonical) values ($1, 0, 'Hallkeep', public.hr_canon_display_name('Hallkeep'))", [UID]);
  await db.query(`insert into public.player_progress (user_id, slot, kind, key, value, period_key)
                  select $1, 0, u.progress_kind, o.unlock_id, max(o.value), ''
                    from public.hr_unlock_offers o join public.hr_unlocks u on u.unlock_id = o.unlock_id
                   where o.refusal is null and u.namespace in ('room', 'property') and o.unlock_id is distinct from $2
                   group by u.progress_kind, o.unlock_id
                  on conflict (user_id, slot, kind, key, period_key) do update set value = greatest(player_progress.value, excluded.value)`, [UID, but]);
  await db.query('update public.account_wallet set gold = $2::bigint where user_id = $1', [UID, String(gold)]);
}
const topDeed = (db) => one(db, `select o.unlock_id from public.hr_unlock_offers o join public.hr_unlocks u on u.unlock_id = o.unlock_id
                                  where o.refusal is null and u.namespace = 'property' order by o.value desc limit 1`);

/* The character double: holds the envelope it was given (CharacterSession's load(held) / resync()), and the account whose server is the replay. */
async function session(db) {
  const rpcs = [];
  const cs = {
    slot: 0, status: 'open', env: null, resyncs: 0,
    read(k) { return this.env ? this.env[k] : undefined; },
    async load(held) { this.env = held || await as(db, 'select public.hr_load(0)', []); return true; },
    async resync() { this.resyncs++; return this.load(); },
  };
  const account = {
    characters: () => [cs],
    server: { rpc: async (name, args) => {
      rpcs.push({ name, args });
      if (name !== 'hr_hall_work_buy') return { ok: false, error: 'not_in_test' };
      const body = await as(db, 'select public.hr_hall_work_buy($1, $2, $3::bigint, $4::uuid)', [args.p_slot, args.p_work, String(args.p_price), args.p_idem]);
      return body && body.thrown ? { ok: false, error: 'http', status: 400 } : { ok: true, body };
    } },
  };
  await cs.load();
  return { cs, account, rpcs };
}
const purseIn = (cs) => (cs.env && cs.env.state && Number.isFinite(Number(cs.env.state.gold)) ? Number(cs.env.state.gold) : null);
async function inTx(db, fn) { await db.exec('begin'); try { return await fn(); } finally { await db.exec('rollback'); } }

const ARMS = {
  'HK-HIDE': (db) => inTx(db, async () => {
    const p = [];
    await account(db, 9e15, await topDeed(db));
    const { cs } = await session(db);
    const w = hallWorksOf(cs);
    if (!w || w.open !== false || w.why !== 'hall_incomplete') p.push('HK-HIDE one deed short reads ' + JSON.stringify(w));
    if (worksView(w, workNames(), purseIn(cs), false).shown) p.push('HK-HIDE the section shows for a hall one deed short');
    return p;
  }),

  'HK-PLAY': (db) => inTx(db, async () => {
    const p = [];
    await account(db, 5000000000);
    const { cs, account: acct, rpcs } = await session(db);
    const w = hallWorksOf(cs);
    const v = worksView(w, workNames(), purseIn(cs), false);
    if (!w || !w.open || !w.next || w.next.work !== 0 || !v.shown || !v.canBuy) { p.push('HK-PLAY the whole hall shows ' + JSON.stringify({ w, shown: v.shown, canBuy: v.canBuy })); return p; }
    if (v.lines.length !== HALL_WORKS.rows.length || v.lines[0].name !== HALL_WORKS.rows[0].name || v.lines[0].state !== 'next' || v.lines[1].state !== 'later') {
      p.push('HK-PLAY the list reads ' + JSON.stringify(v.lines.slice(0, 2)) + ' of ' + v.lines.length); }
    if (!v.next.includes(HALL_WORKS.rows[0].name)) p.push('HK-PLAY the next line says ' + v.next);
    const price = w.next.price, before = purseIn(cs);
    const r = await buyHallWork(acct, cs, w.next.work, price);
    if (!r || r.ok !== true) { p.push('HK-PLAY the buy answered ' + JSON.stringify(r)); return p; }
    if (rpcs.length !== 1 || rpcs[0].args.p_price !== price || rpcs[0].args.p_work !== 0) p.push('HK-PLAY sent ' + JSON.stringify(rpcs));
    const after = hallWorksOf(cs), v2 = worksView(after, workNames(), purseIn(cs), false);
    if (!after || after.owned !== 1 || !after.next || after.next.work !== 1 || v2.lines[0].state !== 'built' || v2.lines[1].state !== 'next') {
      p.push('HK-PLAY after the buy the section reads ' + JSON.stringify(after)); }
    if (purseIn(cs) !== before - price) p.push(`HK-PLAY the envelope's purse reads ${purseIn(cs)}, want ${before - price}`);
    if (await purseOf(db) !== before - price) p.push(`HK-PLAY the server's purse holds ${await purseOf(db)}, want ${before - price}`);
    const reload = await as(db, 'select public.hr_load(0)', []);
    if (!reload || !reload.hall_works || reload.hall_works.owned !== 1 || reload.hall_works.next.price !== after.next.price) p.push('HK-PLAY a reload reads ' + JSON.stringify(reload && reload.hall_works));
    return p;
  }),

  'HK-STALE': (db) => inTx(db, async () => {
    const p = [];
    await account(db, 5000000000);
    const a = await session(db), b = await session(db);
    const seen = hallWorksOf(b.cs).next;
    const r1 = await buyHallWork(a.account, a.cs, seen.work, seen.price);
    if (!r1.ok) { p.push('HK-STALE the first press answered ' + JSON.stringify(r1)); return p; }
    const purse = await purseOf(db);
    const r2 = await buyHallWork(b.account, b.cs, seen.work, seen.price);
    if (r2.ok !== false || r2.error !== 'work_out_of_order' || r2.verb !== 'hall_work_buy') p.push('HK-STALE the stale press answered ' + JSON.stringify(r2));
    if (b.cs.resyncs !== 1 || hallWorksOf(b.cs).owned !== 1) p.push(`HK-STALE the refusal re-read the hero ${b.cs.resyncs} times, owned ${hallWorksOf(b.cs).owned}`);
    if (refusalText(r2, b.cs) !== REFUSAL_VERB_WORDS.hall_work_buy.work_out_of_order) p.push('HK-STALE the refusal said ' + JSON.stringify(refusalText(r2, b.cs)));
    if (await purseOf(db) !== purse) p.push('HK-STALE the stale press moved gold');
    return p;
  }),

  'HK-OFF': async () => {
    const p = [];
    const names = workNames();
    const w = { owned: 3, count: 20, open: true, missing: 0, perDay: 5, boughtToday: 0, available: true, why: null, next: { work: 3, price: 1000 }, last: null };
    if (!worksView(w, names, 1000, false).canBuy) p.push('HK-OFF a purse that holds the price has Buy off');
    if (worksView(w, names, 1000, true).canBuy) p.push('HK-OFF Buy is on while a press is out');
    const short = worksView(w, names, 999, false);
    if (short.canBuy || !short.why) p.push('HK-OFF a purse one gold short has Buy on or no why');
    const cap = worksView({ ...w, available: false, why: 'work_daily_cap' }, names, 1e9, false);
    if (cap.canBuy || !/5/.test(cap.why)) p.push('HK-OFF the daily cap reads ' + JSON.stringify(cap.why));
    const done = worksView({ ...w, owned: 20, available: false, why: 'works_complete', next: null }, names, 1e9, false);
    if (done.canBuy || !done.lines.every((l) => l.state === 'built') || !done.next) p.push('HK-OFF every work built reads ' + JSON.stringify(done.next));
    if (worksView(w, null, 1e9, false).shown) p.push('HK-OFF the section shows before the names load');
    return p;
  },

  'HK-WORDS': async () => {
    const w = REFUSAL_VERB_WORDS.hall_work_buy || {};
    return ['hall_incomplete', 'works_complete', 'work_daily_cap', 'work_out_of_order', 'bad_work', 'quote_changed', 'insufficient_gold']
      .filter((c) => typeof w[c] !== 'string' || !w[c].trim()).map((c) => 'HK-WORDS no words for ' + c);
  },

  /* the works rule's one offer, on the block rule's card (12-targets 9.5): the server's offer of kind `works` reads "Save for the next work"
     with the next work's price from the server's quote; with no offer in the envelope, no card */
  'HK-CARD': async () => {
    const { offerCardHtml } = await mod('src/shell/time-offer-card.js');
    const cs = (offer) => ({ read: (k) => (k === 'time_blocks' ? { offer } : k === 'hall_works' ? { open: true, next: { work: 2, price: 646550 } } : null) });
    const html = offerCardHtml(cs({ kind: 'works', choices: [1], threshold: 10 }));
    const p = [];
    if (!/Save for the next work/.test(html) || !/646,550/.test(html) || !/data-n="1"/.test(html) || !/data-n="0"/.test(html)) p.push('HK-CARD the works offer reads ' + html.replace(/<[^>]+>/g, ' ').slice(0, 200));
    if (offerCardHtml(cs(null))) p.push('HK-CARD a card shows with no offer in the envelope');
    return p;
  },

  'HK-SINK': async () => {
    const ids = ['hall_works', 'weapon_glow', ...HALL_WORKS.rows.map((r) => r.id), ...WEAPON_GLOW.gold.map((g) => g.id)];
    return ids.filter((id) => SINK_RULES[id]).map((id) => 'HK-SINK ' + id + ' is a gold-sinks.js row and priced by hall-works.js');
  },
};

async function main() {
  if (!workNames() || workNames().length !== HALL_WORKS.rows.length) { console.error('HARNESS: the works did not load by name'); process.exit(2); }
  const { db } = await bootReplay();
  const problems = [];
  for (const [name, arm] of Object.entries(ARMS)) problems.push(...await arm(db));
  for (const x of problems) console.log('FAIL  ' + x);
  console.log(problems.length ? 'hall-works-window: ' + problems.length + ' FAILED' : `hall-works-window: green (${Object.keys(ARMS).length} arms)`);
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
