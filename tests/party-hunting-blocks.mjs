#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/party-hunting-blocks.mjs — A BOUGHT HUNTING BLOCK IS THE PARTY'S (audit 2026-11-29 R-06: one hero's 138k of blocks sent its
//   three partners home and hunted alone; supabase/migrations/1090-party-hunting-blocks.sql, src/shell/widgets/stamina-buy.js, the
//   ruling in .claude/coordination/CONFLICTS.md 2026-11-29; CLAUDE.md §1, §4 both paths, §6 rule 11).
//
//   node tests/party-hunting-blocks.mjs              the guard (the replayed chain, the real engine, the real client modules)
//   node tests/party-hunting-blocks.mjs --arm=PB-X   one arm
//   node tests/party-hunting-blocks.mjs --mutate     every planted defect must turn its arm red (--mutant=<part of a name>)
//
// ci-step: db-replay | The party's hunting block - one press covers the account's seated heroes, the rule buys all or none, both paths, the panel
// ci-run: node tests/party-hunting-blocks.mjs
// ci-run: node tools/mutant-gate.mjs node tests/party-hunting-blocks.mjs --mutate
//
// mutant-anchors: supabase/migrations/1090-party-hunting-blocks.sql supabase/migrations/1126-frame-at-commit.sql src/shell/widgets/stamina-buy.js src/session/item-sections.js src/session/account-session.js src/session/character-session.js
//
// THE FIXTURE: one account's heroes Wren (0) and Bryn (1) seated in one party, Tess (2) alone, Level 25, on the harness's fixture ground
// (tests/hunt-sessions-settle.mjs HARNESS), the beta Premium switch off (a 10 h day); Marlow, another account's hero.
//   PB-QUOTE  the section: Tess alone reads her own quote byte for byte; a seated hero reads the party's block, both heroes named at
//             their own counts (Bryn bought one alone first, so hers is the day's second), the price their sum; the real client reads
//             the same (item-sections.js huntBlockOf)
//   PB-PRESS  THE RULE: a press from Bryn (not the leader) at that total buys both, one shop row each at its own price, the purse down
//             by exactly the total, both pools +2 h, Tess untouched, the receipt under the key; the key again moves nothing; another
//             total is quote_changed; Bryn at her cap is skipped by name (block_limit) and the press buys Wren's alone; Marlow seated
//             with Tess is named other_player, never charged or touched, and Tess's press is her own block
//   PB-KEY    a second press of one key that waited on the locks (hr_time_buy's first key read cut, as tests/key-under-lock.mjs plays
//             it, on a flat price table so only the key can stop it) answers the first press's receipt and moves nothing
//   PB-RULE   THE STANDING RULE, the hunt-end reserve: Wren and Bryn hunting with an hour left, the rule on Wren only: a purse that pays
//             one hero's block above the reserve and not both buys NONE (rule_reserve); a full purse buys both at once (journalled auto,
//             by Wren's rule, each under its own sweep key); Bryn's own rule then reads not_yet
//   PB-BOTH   BOTH PATHS: Wren and Bryn hunt with an hour each; ten minutes in, Bryn's press buys the party's block; the server hunts
//             both to the `stamina` end at exactly 3 h, together, on the tick door (browser closed) and on the player door (hunt
//             viewed) alike, each paying its own price
//   PB-PANEL  THE PANEL (src/shell/widgets/stamina-buy.js) on the REAL session layer over the replayed server: Bryn's panel says
//             "Party block: +2 h each for <total>", for whom and at what price each, what a block is priced at, and who it does not
//             cover (Marlow, another player); Buy asks naming both, the second press sends ONE hr_time_buy at the total, and Wren's open
//             session takes the envelope the answer carries for her (no hr_load of her); Tess alone reads one block at her Level
//   PB-LOST   THE ANSWER LOST (QA pass 14: "Brannoc 82,044, Oswin 54,696", stamina unchanged; 1126-frame-at-commit.sql): Wren and Bryn open
//             in the real client, push on (a stand-in transport); Bryn's party press lands and its answer never arrives. No state frame
//             leaves before the commit; at the commit each topic carries ONE whole frame, the state the press left; the client takes the
//             frames through its own onFrame and shows each hero's committed purse and pool, with no read of its own
// Exit: 0 green · 1 red · 2 harness.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// TRUE CONCURRENCY: PGlite is one backend; the second press after the locks is played as what it runs (PB-KEY). The sweep's try-locks
// against a settle holding a hero are 1071's (busy), unchanged. The panel's look (CSS, a phone) is the visual gate's.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q } = H;
const ROOT = H.ROOT;
const [A, B] = H.UIDS;
const LEVEL = 25;
const HOUR = 3600000, BLOCK = 2 * HOUR;
const HUNT = 'mill_cellar';   // the harness's fixture ground takes the Cellar's id
const NAMES = Object.freeze({ 0: 'Wren', 1: 'Bryn', 2: 'Tess' });
const idem = () => crypto.randomUUID();
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

/* One call as a player of `uid` (its rate counters cleared: a fixture presses faster than a hand). */
async function as(db, uid, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  try { return await one(db, sql, params); }
  finally { await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
}
const press = (db, slot, price, key = idem()) => as(db, A, 'select public.hr_time_buy($1, $2, $3::bigint, $4::uuid)', ['hunt', slot, price, key]);
const purse = async (db, uid = A) => Number(await one(db, 'select public.hr_purse_of($1::uuid)::text', [uid]));
const pool = async (db, slot, uid = A) => Number(await one(db, 'select stamina_ms::text from public.player_state where user_id = $1 and slot = $2', [uid, slot]));
const blockRows = async (db, uid = A) => q(db, `select slot, intent, gold::text as gold, meta from public.player_ledger
  where user_id = $1 and kind = 'shop' and intent like 'time\\_buy:%' order by id`, [uid]);
const block = (db, slot) => one(db, 'select public.hr_time_hunt_block($1::uuid, $2)', [A, slot]);
const price = (db, n) => one(db, "select public.hr_time_block_price('hunt', $1, $2)::bigint", [LEVEL, n]).then(Number);

/* THE COMPANY: Wren (0) and Bryn (1) seated in one party; Tess (2) alone when o.third. The harness makes Wren (Level 25, food, the
   fixture ground) through its own solo start, closed at once. Every hero rested to the 10 h day, or, with o.hunt, Wren and Bryn hunting
   from o.minutesAgo with o.pool ms each at the hunt's start. o.before runs before the invite (a block bought alone). */
async function company(db, M, o = {}) {
  await db.query("update public.hr_flags set enabled = false where key = 'beta_premium'");
  const h = await H.hunter(db, M, { ...H.STRONG, level: LEVEL, minutesAgo: o.minutesAgo || 30, inv: { cooked_shrimp: 400 }, bag: [{ item: 'cooked_shrimp', qty: 300 }], gold: 1000000000 });
  await db.query("select public.hr_hunt_close($1, 'left', now(), true)", [h.sid]);
  const slots = o.third ? [1, 2] : [1];
  for (const s of slots) {
    const c = await as(db, A, 'select public.hr_create_character($1)', [s]);
    if (!c || c.ok !== true) throw new Error('HARNESS: hero ' + s + ' refused: ' + JSON.stringify(c));
    await db.query(`insert into public.player_skills (user_id, slot, skill_id, xp) select user_id, $2, skill_id, xp from public.player_skills
                     where user_id = $1 and slot = 0 on conflict (user_id, slot, skill_id) do update set xp = excluded.xp`, [A, s]);
    await db.query(`update public.player_state ps set level_xp = w.level_xp, active_kind = 'idle', active_id = null, premium_until = null
                     from public.player_state w where w.user_id = $1 and w.slot = 0 and ps.user_id = $1 and ps.slot = $2`, [A, s]);
    await db.query('delete from public.player_inventory where user_id = $1 and slot = $2', [A, s]);
    await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, 'cooked_shrimp', 400)", [A, s]);
  }
  for (const s of [0, ...slots]) {
    const n = await as(db, A, 'select public.hr_character_name_set($1, $2, $3::uuid)', [s, NAMES[s], idem()]);
    if (!n || n.ok !== true) throw new Error('HARNESS: name ' + s + ' refused: ' + JSON.stringify(n));
  }
  await db.query("update public.player_state set stamina_ms = 0, stamina_at = now() - interval '11 hours' where user_id = $1", [A]);
  if (typeof o.before === 'function') await o.before();
  const inv = await as(db, A, 'select public.hr_hunt_party_invite_own(0, 1, $1::uuid)', [idem()]);
  if (!inv || inv.ok !== true) throw new Error('HARNESS: the own invite: ' + JSON.stringify(inv));
  const party = await one(db, 'select public.hr_hunt_party_of($1::uuid, 1)', [A]);
  await db.query('update public.hunt_parties set hunt_id = $2 where id = $1', [party, HUNT]);
  if (!o.hunt) return { party };
  const sids = [];
  for (const s of [0, 1]) {
    const e = await as(db, A, 'select public.hr_hunt_enter($1, $2, $3::jsonb, 0, null, $4::uuid)', [s, HUNT, JSON.stringify([{ item: 'cooked_shrimp', qty: 300 }]), idem()]);
    if (!e || e.ok !== true) throw new Error('HARNESS: hero ' + s + ' could not enter: ' + JSON.stringify(e).slice(0, 300));
    sids.push(e.session.id);
  }
  const t = `date_trunc('second', now() - make_interval(mins => ${Number(o.minutesAgo)}))`;
  for (const sid of sids) {
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = $1`, [sid]);
  }
  const inst = await one(db, 'select instance_id from public.hunt_sessions where id = $1', [sids[0]]);
  if (await one(db, 'select instance_id from public.hunt_sessions where id = $1', [sids[1]]) !== inst) throw new Error('HARNESS: the two heroes hunt apart');
  await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where id = $1`, [inst]);
  await db.query(`update public.player_state set stamina_ms = $2, stamina_at = ${t} where user_id = $1 and slot in (0, 1)`, [A, o.pool]);
  const from = Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_instances where id = $1', [inst]));
  return { party, sids, inst, from };
}

/* Marlow: another account's hero, seated with Tess (one party of the two, as an accepted invite leaves them). */
async function marlowBesideTess(db) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [B]);
  const c = await as(db, B, 'select public.hr_create_character(0)', []);
  if (!c || c.ok !== true) throw new Error('HARNESS: Marlow refused: ' + JSON.stringify(c));
  await as(db, B, 'select public.hr_character_name_set(0, $1, $2::uuid)', ['Marlow', idem()]);
  await db.query('update public.account_wallet set gold = 777777 where user_id = $1', [B]);
  const pid = await one(db, `insert into public.hunt_parties (hunt_id, leader_user, leader_slot, max_size) values ($1, $2, 2, 4) returning id`, [HUNT, A]);
  await db.query('insert into public.hunt_party_members (party_id, user_id, slot, seat) values ($1, $2, 2, 0), ($1, $3, 0, 1)', [pid, A, B]);
  return pid;
}

/* Settle the hunt to `toMs` on one door: `fire` the server's tick (browser closed), `viewed` the player door (hunt viewed). */
async function settleOn(db, M, door, toMs) {
  await db.query('delete from public.hr_rate_counters');
  if (door === 'fire') return H.settleTo(db, M, toMs);
  for (let i = 0; i < 2000; i++) {
    await db.query('delete from public.hr_rate_counters');
    const v = await M.HS.settleHunt({ exec: H.makeExec(db), user: A, slot: 0, mode: 'settle', bucket: null, project: false, grounds: H.groundsOf(M), atMs: toMs, minWindowMs: 0 });
    if (v && v.body && v.body.error === 'no_hunt') return v;
    if (!v || v.status !== 200 || !v.body || v.body.ok !== true) throw new Error('the player-door settle answered ' + JSON.stringify(v && v.body).slice(0, 300));
    const s = (await q(db, 'select ended_at, floor(extract(epoch from settled_to) * 1000)::bigint::text as to_ms from public.hunt_sessions where user_id = $1 and slot = 0 order by entered_at desc limit 1', [A]))[0];
    if (!s || s.ended_at !== null || Number(s.to_ms) >= toMs) return v;
  }
  throw new Error('HARNESS: the player door never reached ' + new Date(toMs).toISOString());
}
async function huntTo(db, M, door, from, toMs, stepMs = 10 * 60000) {
  for (let t = from + stepMs; ; t = Math.min(toMs, t + stepMs)) { await settleOn(db, M, door, t); if (t >= toMs) break; }
}

/* ── THE PANEL'S PAGE: the bar's markup as elements, enough of a DOM for paint.js (text, attr, cls, prop) and the widget's queries ── */
function fakeBar(html) {
  const els = [];
  const make = (classes, hidden) => {
    const e = {
      classes: new Set(classes), attrs: {}, textContent: '', disabled: false, hidden: !!hidden, style: {}, offsetWidth: 280,
      classList: { contains: (c) => e.classes.has(c), toggle: (c, on) => { if (on) e.classes.add(c); else e.classes.delete(c); } },
      getAttribute: (n) => (Object.prototype.hasOwnProperty.call(e.attrs, n) ? e.attrs[n] : null),
      setAttribute: (n, v) => { e.attrs[n] = String(v); }, hasAttribute: (n) => Object.prototype.hasOwnProperty.call(e.attrs, n),
      removeAttribute: (n) => { delete e.attrs[n]; }, contains: (x) => x === e,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 600, height: 40 }),
      querySelector: (sel) => els.find((x) => x !== e && x.classes.has(sel.replace(/^\./, ''))) || null,
    };
    els.push(e);
    return e;
  };
  const root = make(['hb-root']);
  const bar = make(['hb-bar']);
  make(['hb-stam-buy']);
  let first = null;
  for (const m of html.matchAll(/<([a-z]+)([^>]*)>/g)) {
    const c = /class="([^"]*)"/.exec(m[2]);
    const x = make(c ? c[1].split(/\s+/) : [], /\shidden(\s|$|>)/.test(m[2] + ' '));
    if (!first) first = x;
  }
  /* the panel stands in the bar, as the classic bar holds it (action-bar.js; under ?ui=iron its stamina row, iron-stamina.js), and is placed in what holds it */
  first.parentElement = bar;
  return root;
}
const fakeDocument = () => ({ addEventListener() {}, removeEventListener() {} });
const until = async (cond, n = 400) => { for (let i = 0; i < n && !cond(); i++) await new Promise((r) => setTimeout(r, 10)); return cond(); };

/* THE REAL ACCOUNT over the replayed server: every rpc the verb as player A; hr_load and hr_time_buy only (the rest of the page's asks
   are not this test's subject); every call counted by name and slot. */
async function accountOf(db, calls) {
  const { AccountSession } = await imp('src/session/account-session.js');
  const ALLOW = new Set(['hr_load', 'hr_time_buy']);
  const server = {
    rpc: async (name, args) => {
      calls.push(name + ':' + (args && args.p_slot));
      if (!ALLOW.has(name)) return { ok: true, status: 200, body: { ok: false, error: 'not_in_this_test' }, closed: false };
      const keys = Object.keys(args);
      const body = await as(db, A, `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`,
        keys.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k])));
      return { ok: true, status: 200, body, closed: false };
    },
    accrue: async () => ({ ok: false, status: 0, error: 'network' }),
  };
  const tab = { get: () => null, set: () => true, remove: () => {}, keys: () => [] };
  return new AccountSession({ auth: { userId: () => A, token: () => 'jwt', signOut: async () => {} }, server, tab, channel: () => () => {},
    timers: { setTimer: () => 0, clearTimer: () => {}, now: () => Date.now() } });
}
/* One panel: the bar, its ctx, open it and read its lines. */
async function panelOf(acc, slot) {
  const SB = await imp('src/shell/widgets/stamina-buy.js');
  const el = fakeBar(SB.staminaBuyHtml());
  const ctx = { character: acc.character(slot), account: acc, doc: fakeDocument() };
  const repaint = () => SB.patchStaminaBuy(el, ctx);
  const read = () => Object.fromEntries(['quote', 'for', 'cost', 'day', 'why', 'skip', 'go', 'msg'].map((k) => [k, el.querySelector('.hb-buy-' + k).textContent]));
  const act = async (a) => { SB.actStaminaBuy(ctx, el, a, { type: 'click' }, repaint); await new Promise((r) => setTimeout(r, 0)); };
  await act('stam-buy');
  await until(() => !el.querySelector('.hb-buy-go').disabled || el.querySelector('.hb-buy-why').textContent !== '');
  repaint();
  return { el, read, act, repaint, go: () => el.querySelector('.hb-buy-go') };
}

const ARMS = {
  'PB-QUOTE': async (db, M) => {
    const p = [];
    const p1 = await price(db, 1), p2 = await price(db, 2);
    await company(db, M, { third: true, before: async () => {
      const r = await press(db, 1, p1);
      if (!r || r.ok !== true || r.envelopes) throw new Error('HARNESS: Bryn\'s block alone answered ' + JSON.stringify(r).slice(0, 200));
    } });
    const tess = await one(db, "select public.hr_state_of($1::uuid, 2)->'time_blocks'->'hunt'", [A]);
    /* her own quote, less the pool AT ITS INSTANT (`at`, `ms`): the section leaves that reading to `stamina` (1184-frame-slim.sql), so it
       does not move at every save */
    const own = await one(db, "select public.hr_time_quote($1::uuid, 2, 'hunt') - 'at' - 'ms'", [A]);
    /* and what the standing rule keeps in the purse after a block (1577-block-reserve-shown.sql), by the rule's own hours at her level's wage */
    own.reserve = Number(await one(db, 'select ceil(s.reserve_hours_pm::numeric * public.hr_wage($1::int) / 1000)::bigint from public.hr_time_standing s where s.id', [own.level]));
    const flat = (o) => JSON.stringify(Object.entries(o || {}).sort(([a], [b]) => (a < b ? -1 : 1)));
    if (flat(tess) !== flat(own)) p.push('Tess alone reads ' + JSON.stringify(tess) + ', not her own quote ' + JSON.stringify(own));
    for (const s of [0, 1]) {
      const sec = await one(db, "select public.hr_state_of($1::uuid, $2)->'time_blocks'->'hunt'", [A, s]);
      const hs = (sec && sec.heroes || []).map((h) => [h.slot, h.name, h.price, h.n]);
      if (!sec || sec.party !== true || sec.available !== true || Number(sec.price) !== p1 + p2 || JSON.stringify(hs) !== JSON.stringify([[0, 'Wren', p1, 1], [1, 'Bryn', p2, 2]])
          || (sec.skipped || []).length || sec.bought !== (s === 1 ? 1 : 0)) {
        p.push(`${NAMES[s]}'s section reads ${JSON.stringify(sec).slice(0, 400)}, want both heroes (${p1} at n 1, ${p2} at n 2), ${p1 + p2} in all`);
      }
    }
    /* the client reads the same (a real CharacterSession over the server's hr_load) */
    const calls = [];
    const acc = await accountOf(db, calls);
    try {
      const o = await acc.open(1);
      if (!o || o.ok !== true) return [...p, 'HARNESS: Bryn did not open: ' + JSON.stringify(o)];
      const { huntBlockOf } = await imp('src/session/item-sections.js');
      const c = huntBlockOf(acc.character(1));
      if (!c || c.party !== true || c.price !== p1 + p2 || JSON.stringify(c.heroes.map((h) => [h.slot, h.name, h.price, h.n])) !== JSON.stringify([[0, 'Wren', p1, 1], [1, 'Bryn', p2, 2]])
          || c.boughtToday !== 1 || c.level !== LEVEL || c.skipped.length) {
        p.push('the client reads Bryn\'s block as ' + JSON.stringify(c));
      }
    } finally { await acc.signOut().catch(() => {}); }
    return p;
  },

  'PB-PRESS': async (db, M) => {
    const p = [];
    const p1 = await price(db, 1), p2 = await price(db, 2);
    /* Bryn buys her first block alone before she sits with Wren (1071's path): the party's block is then Wren's first and Bryn's second */
    await company(db, M, { third: true, before: async () => { await press(db, 1, p1); } });
    const g0 = await purse(db), pools = [await pool(db, 0), await pool(db, 1), await pool(db, 2)];
    /* another total is quote_changed and moves nothing */
    const wrong = await press(db, 1, p1);
    if (!wrong || wrong.error !== 'quote_changed' || Number(wrong.time_blocks && wrong.time_blocks.hunt && wrong.time_blocks.hunt.price) !== p1 + p2 || await purse(db) !== g0) {
      p.push('one hero\'s price pressed for two answered ' + JSON.stringify(wrong).slice(0, 240) + ', want quote_changed carrying ' + (p1 + p2));
    }
    const k = idem();
    const r = await press(db, 1, p1 + p2, k);
    if (!r || r.ok !== true || Number(r.gold) !== -(p1 + p2) || (r.heroes || []).length !== 2 || !r.envelope || !r.envelopes || !r.envelopes['0'] || r.envelopes['1']) {
      p.push('Bryn\'s press at the total answered ' + JSON.stringify(r).slice(0, 300));
    }
    const after = [await pool(db, 0), await pool(db, 1), await pool(db, 2)];
    if (await purse(db) !== g0 - p1 - p2) p.push(`the purse moved ${g0} -> ${await purse(db)}, want exactly -${p1 + p2}`);
    /* Wren rested to the 10 h day takes 2 h at her instant; Bryn's 12 h (her block alone) takes 2 h more; Tess is untouched */
    if (after[0] !== 12 * HOUR || after[1] !== pools[1] + BLOCK || pools[1] !== 12 * HOUR || after[2] !== pools[2]) {
      p.push('the pools went ' + JSON.stringify(pools) + ' -> ' + JSON.stringify(after) + ', want Wren 12 h, Bryn 14 h and Tess untouched');
    }
    const rows = (await blockRows(db)).map((x) => [x.slot, x.intent, Number(x.gold), x.meta.press || null, x.meta.by_slot ?? null, x.meta.n]);
    if (JSON.stringify(rows) !== JSON.stringify([[1, 'time_buy:hunt:' + p1, -p1, null, null, 1], [0, 'time_buy:hunt:' + p1, -p1, k, 1, 1], [1, 'time_buy:hunt:' + p2, -p2, k, 1, 2]])) {
      p.push('the journal reads ' + JSON.stringify(rows) + ', want Bryn\'s own block, then one row each at its own price by Bryn\'s press');
    }
    const receipt = await one(db, 'select jsonb_build_object(\'intent\', intent, \'ok\', result->\'ok\') from public.player_intents where user_id = $1 and intent_id = $2', [A, k]);
    if (!receipt || receipt.intent !== 'time_buy:hunt:' + (p1 + p2) || receipt.ok !== true) p.push('the press\'s key holds ' + JSON.stringify(receipt));
    /* the key again moves nothing */
    const g1 = await purse(db);
    const again = await press(db, 1, p1 + p2, k);
    if (!again || again.ok !== true || await purse(db) !== g1 || (await blockRows(db)).length !== 3) p.push('the press\'s key again answered ' + JSON.stringify(again).slice(0, 200) + ' and moved something');
    /* Bryn at her cap: skipped by name; the press from her buys Wren's second alone; then neither can take one */
    const one0 = await block(db, 1);
    if (!one0 || Number(one0.price) !== p2 || (one0.heroes || []).map((h) => h.slot).join() !== '0'
        || H.canon(one0.skipped) !== H.canon([{ slot: 1, name: 'Bryn', why: 'block_limit', bought: 2, per_day: 2 }])) {
      p.push('with Bryn at her cap the block reads ' + JSON.stringify(one0));
    }
    const g2 = await purse(db);
    const wren = await press(db, 1, p2);
    if (!wren || wren.ok !== true || await purse(db) !== g2 - p2 || await pool(db, 0) !== 14 * HOUR || await pool(db, 1) !== 14 * HOUR) {
      p.push('Bryn\'s press for Wren alone answered ' + JSON.stringify(wren).slice(0, 200));
    }
    const capped = await block(db, 0);
    if (!capped || capped.available !== false || capped.why !== 'block_limit' || capped.price !== null) p.push('with both at their cap the block reads ' + JSON.stringify(capped));
    const past = await press(db, 0, p2);
    if (!past || past.error !== 'block_limit') p.push('a press past both caps answered ' + JSON.stringify(past).slice(0, 200));
    /* Marlow, another account's hero, seated with Tess: named, never charged or touched; Tess's press is her own block */
    await marlowBesideTess(db);
    const tess = await block(db, 2);
    if (!tess || tess.party !== true || Number(tess.price) !== p1 || (tess.heroes || []).map((h) => h.slot).join() !== '2'
        || H.canon(tess.skipped) !== H.canon([{ name: 'Marlow', why: 'other_player' }])) {
      p.push('Tess beside Marlow reads ' + JSON.stringify(tess));
    }
    const mPool = await pool(db, 0, B), mPurse = await purse(db, B);
    const t = await press(db, 2, p1);
    if (!t || t.ok !== true || t.envelopes || await purse(db, B) !== mPurse || await pool(db, 0, B) !== mPool || (await blockRows(db, B)).length) {
      p.push('Tess\'s press beside Marlow answered ' + JSON.stringify(t).slice(0, 200) + ' (Marlow\'s purse ' + mPurse + ' -> ' + await purse(db, B) + ')');
    }
    /* A PARTY THAT MOVED UNDER THE PRESS: Tess pressed seated, and reads as alone once the party row is hers (Marlow gone). The party path
       buys her own block at her own price, never an "ok" that bought nothing */
    await db.query('delete from public.hunt_party_members where user_id = $1 and slot = 2', [A]);
    const gT = await purse(db), tPool = await pool(db, 2), tRows = (await blockRows(db)).length;
    const moved = await as(db, A, 'select public.hr_time_party_buy($1::uuid, 2, $2::bigint, $3::uuid, $4)', [A, p2, idem(), 'time_buy:hunt:' + p2]);
    if (!moved || moved.ok !== true || (moved.heroes || []).length !== 1 || await purse(db) !== gT - p2 || await pool(db, 2) !== tPool + BLOCK
        || (await blockRows(db)).length !== tRows + 1) {
      p.push('Tess\'s press after her party moved answered ' + JSON.stringify(moved).slice(0, 200) + ' (purse ' + gT + ' -> ' + await purse(db) + ', pool ' + tPool + ' -> ' + await pool(db, 2) + ')');
    }
    return p;
  },

  'PB-KEY': async (db, M) => {
    const p = [];
    await company(db, M, {});
    /* A FLAT TABLE (the server accepts growth_num = growth_den): the second press quotes the first's total, so only the key stops it */
    await db.query("update public.hr_time_blocks set growth_num = growth_den where kind = 'hunt'");
    const total = Number((await block(db, 1)).price);
    const k = idem();
    const a = await press(db, 1, total, k);
    const snap = async () => JSON.stringify({ purse: await purse(db), pools: [await pool(db, 0), await pool(db, 1)], rows: (await blockRows(db)).length });
    const s1 = await snap();
    if (!a || a.ok !== true || Number((await block(db, 1)).price) !== total) return ['HARNESS: the first press answered ' + JSON.stringify(a).slice(0, 200)];
    /* the second press of the key as it runs after waiting on the locks: hr_time_buy's first key read cut out */
    const def = String(await one(db, "select pg_get_functiondef('public.hr_time_buy(text,integer,bigint,uuid)'::regprocedure)")).replace(/\r/g, '');
    const READ = 'v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);';
    const at = def.indexOf(READ), end = def.indexOf('end if;', at) + 'end if;'.length;
    if (at < 0) return ['HARNESS: hr_time_buy has no first key read'];
    await db.exec(def.slice(0, at).replace('FUNCTION public.hr_time_buy(', 'FUNCTION public.hr__pb_buy(') + def.slice(end));
    const b = await as(db, A, 'select public.hr__pb_buy($1, 1, $2::bigint, $3::uuid)', ['hunt', total, k]);
    const s2 = await snap();
    if (s2 !== s1) p.push('a second press of one key, run after the locks it waited on, moved ' + s1 + ' to ' + s2 + ' (the party bought twice)');
    else if (!b || b.ok !== true) p.push('the second press after the locks answered ' + JSON.stringify(b).slice(0, 200) + ', want the first press\'s receipt');
    return p;
  },

  'PB-RULE': async (db, M) => {
    const p = [];
    const c = await company(db, M, { hunt: true, minutesAgo: 30, pool: HOUR });
    await db.query("insert into public.hero_time_rules (user_id, slot, kind, up_to, max_price) values ($1, 0, 'hunt', 1, null)", [A]);
    const b = await block(db, 0);
    const p1 = Number(b.heroes[0].price);
    const reserve = Number(await one(db, `select ceil(s.reserve_hours_pm::numeric * public.hr_wage($1) / 1000)::bigint from public.hr_time_standing s`, [LEVEL]));
    if (!b || b.available !== true || b.heroes.length !== 2 || Number(b.price) !== 2 * p1) return ['HARNESS: the hunting party\'s block reads ' + JSON.stringify(b)];
    const rule = (slot) => as(db, A, "select public.hr_time_auto_buy($1::uuid, $2, 'hunt')", [A, slot]);
    /* a purse for one hero's block above the reserve, not both: nothing */
    await db.query('update public.account_wallet set gold = $2 where user_id = $1', [A, p1 + reserve]);
    const short = await rule(0);
    if (!short || short.why !== 'rule_reserve' || await purse(db) !== p1 + reserve || (await blockRows(db)).length) {
      p.push('a purse for one hero\'s block answered ' + JSON.stringify(short) + ' and left ' + await purse(db) + ' with ' + (await blockRows(db)).length + ' block rows, want rule_reserve and nothing bought');
    }
    await db.query('update public.account_wallet set gold = 1000000000 where user_id = $1', [A]);
    const ok = await rule(0);
    const rows = (await blockRows(db)).map((x) => [x.slot, Number(x.gold), x.meta.auto, x.meta.by_slot]);
    if (!ok || ok.ok !== true || ok.heroes !== 2 || await purse(db) !== 1000000000 - 2 * p1 || JSON.stringify(rows) !== JSON.stringify([[0, -p1, true, 0], [1, -p1, true, 0]])) {
      p.push('Wren\'s due rule answered ' + JSON.stringify(ok) + ' with the journal ' + JSON.stringify(rows) + ', want both heroes\' blocks by her rule');
    }
    const day = String(await one(db, "select ((now() at time zone 'utc')::date)::text"));
    for (const s of [0, 1]) {
      const key = await one(db, "select md5('time_auto:' || $1 || ':' || $2 || ':hunt:' || $3 || ':1')::uuid::text", [A, String(s), day]);
      if (!(await one(db, 'select count(*)::int from public.player_intents where user_id = $1 and slot = $2 and intent_id = $3::uuid', [A, s, key]))) {
        p.push(NAMES[s] + '\'s block is not under her own sweep key (no second path can buy block 1 again)');
      }
      if (await pool(db, s) !== HOUR + BLOCK) p.push(NAMES[s] + ' holds ' + await pool(db, s) + ' ms, want 3 h');
    }
    await db.query("insert into public.hero_time_rules (user_id, slot, kind, up_to, max_price) values ($1, 1, 'hunt', 2, null)", [A]);
    const bryn = await rule(1);
    if (!bryn || bryn.why !== 'not_yet') p.push('Bryn\'s own rule, her pool raised by the party\'s block, answered ' + JSON.stringify(bryn));
    if (c.sids.length !== 2) p.push('HARNESS: two hunts');
    return p;
  },

  'PB-BOTH': async (db, M) => {
    const p = [];
    const ends = {};
    for (const door of ['fire', 'viewed']) {
      await db.query('savepoint pb_door');
      try {
        const c = await company(db, M, { hunt: true, minutesAgo: 3 * 60 + 40, pool: HOUR });
        await huntTo(db, M, door, c.from, c.from + 10 * 60000);
        const b = await block(db, 1);
        const at = (b.heroes || []).map((h) => [h.slot, h.ms]);
        if (!b || b.available !== true || JSON.stringify(at) !== JSON.stringify([[0, 50 * 60000], [1, 50 * 60000]])) {
          p.push(door + ': ten minutes in, the party\'s block reads ' + JSON.stringify(b).slice(0, 300) + ', want both heroes at 50 min');
          continue;
        }
        const r = await press(db, 1, Number(b.price));
        if (!r || r.ok !== true) { p.push(door + ': Bryn\'s press mid-hunt answered ' + JSON.stringify(r).slice(0, 240)); continue; }
        await huntTo(db, M, door, c.from + 10 * 60000, c.from + 3 * HOUR + 20 * 60000);
        const s = await q(db, `select slot, end_reason, floor(extract(epoch from ended_at) * 1000)::bigint - floor(extract(epoch from hunt_from) * 1000)::bigint as after
                               from public.hunt_sessions where id = any($1::uuid[]) order by slot`, [c.sids]);
        const paid = (await blockRows(db)).map((x) => [x.slot, Number(x.gold)]);
        ends[door] = JSON.stringify({ s, paid });
        if (s.length !== 2 || s.some((x) => x.end_reason !== 'stamina' || Number(x.after) !== 3 * HOUR)) {
          p.push(door + ': the hunts ended ' + JSON.stringify(s) + ', want both on `stamina` at exactly 3 h, together');
        }
        if (JSON.stringify(paid) !== JSON.stringify([[0, -Number(b.heroes[0].price)], [1, -Number(b.heroes[1].price)]])) p.push(door + ': the journal reads ' + JSON.stringify(paid));
      } finally { await db.query('rollback to savepoint pb_door'); }
    }
    if (ends.fire && ends.viewed && ends.fire !== ends.viewed) p.push('the two doors differ: closed ' + ends.fire + ', viewed ' + ends.viewed);
    return p;
  },

  'PB-PANEL': async (db, M) => {
    const p = [];
    /* THE PRICE IN THIS COMPANY'S OWN PAY (12-targets 22.5): the price a head over the server's own gold an hour on the ground its window recommends */
    const { advisedHunt } = await imp('src/shell/hunt-list.js'), { HUNT_INDEX } = await imp('src/data/hunts.js');
    const costOf = (acc, slot, each, none) => { const cs = acc.character(slot), hunt = advisedHunt(cs), gold = hunt && cs.read('gold_estimate').grounds[hunt].gold;
      if (none) return hunt ? 'CONTROL: a company with a Level 1 reads ' + hunt : '';   // (this replay plays the Cellar off the scale: nothing measured, nothing said)
      if (!(gold > 0)) p.push('CONTROL: the server sent ' + NAMES[slot] + ' no pay: ' + JSON.stringify(cs.read('gold_estimate')));
      return 'That\'s about ' + Math.max(1, Math.round(each / gold)) + ' h of hunting pay in ' + (hunt && HUNT_INDEX[hunt].name) + '.'; };
    const p1 = await price(db, 1), p2 = await price(db, 2);
    const { gold: g } = await imp('src/render/format.js');
    await company(db, M, { third: true });
    await marlowBesideTess(db);
    const calls = [];
    const acc = await accountOf(db, calls);
    try {
      for (const s of [0, 1, 2]) { const o = await acc.open(s); if (!o || o.ok !== true) return ['HARNESS: ' + NAMES[s] + ' did not open: ' + JSON.stringify(o)]; }
      const { staminaOf } = await imp('src/session/hunt-sections.js');
      const wren0 = staminaOf(acc.character(0)).msLeft;
      const panel = await panelOf(acc, 1);
      let l = panel.read();
      const want = { quote: 'Party block: +2 h each for ' + g(2 * p1), for: 'For Wren and Bryn, ' + g(p1) + ' each',
        skip: '', go: 'Buy +2 h each for ' + g(2 * p1) };
      if (l.cost !== costOf(acc, 1, p1)) p.push(`Bryn's panel cost reads "${l.cost}", want "${costOf(acc, 1, p1)}"`);
      for (const [k, v] of Object.entries(want)) if (l[k] !== v) p.push(`Bryn's panel ${k} reads "${l[k]}", want "${v}"`);
      /* Buy asks first, naming both; the second press sends ONE hr_time_buy at the total */
      await panel.act('stam-go');
      await until(() => /\?$/.test(panel.read().quote));
      panel.repaint();
      l = panel.read();
      if (l.quote !== 'Buy 2 h of stamina each for Wren and Bryn for ' + g(2 * p1) + '?') p.push('Buy asks "' + l.quote + '"');
      const before = calls.length;
      await panel.act('stam-go');
      await until(() => panel.read().msg === 'Stamina added');
      const sent = calls.slice(before);
      if (sent.filter((x) => x.startsWith('hr_time_buy:')).join() !== 'hr_time_buy:1') p.push('the second press sent ' + JSON.stringify(sent));
      if (sent.includes('hr_load:0')) p.push('Wren was read again after the press: the answer\'s envelope for her was not taken');
      const wren1 = staminaOf(acc.character(0)).msLeft;
      if (wren1 !== wren0 + BLOCK) p.push(`Wren's open session shows ${wren1} ms after Bryn's press (was ${wren0}), want +2 h from the answer's envelope`);
      if (panel.read().msg !== 'Stamina added') p.push('the panel says "' + panel.read().msg + '" after the press');
      /* the day's second, both at n 2: one price each again, and the price says more hours */
      panel.repaint();
      l = panel.read();
      if (l.for !== 'For Wren and Bryn, ' + g(p2) + ' each' || l.cost !== costOf(acc, 1, p2)) p.push('after one block Bryn\'s panel reads ' + JSON.stringify(l));
      /* Tess, seated with another account's hero: her own block, and Marlow named */
      const tess = await panelOf(acc, 2);
      const t = tess.read();
      const wantT = { quote: 'Party block: +2 h for ' + g(p1), for: 'For Tess', cost: costOf(acc, 2, p1, true), skip: 'Not covered: Marlow (another player)', go: 'Buy +2 h for ' + g(p1) };
      for (const [k, v] of Object.entries(wantT)) if (t[k] !== v) p.push(`Tess's panel ${k} reads "${t[k]}", want "${v}"`);
      /* a hero alone: one block at her Level, no party lines */
      await db.query('delete from public.hunt_party_members where user_id = $1 and slot = 2', [A]);
      await acc.character(2).load();
      tess.repaint();
      const alone = tess.read();
      if (alone.quote !== 'One block: +2 h for ' + g(p1) || alone.for !== '' || alone.skip !== '' || alone.cost !== costOf(acc, 2, p1)) {
        p.push('Tess alone reads ' + JSON.stringify(alone));
      }
    } finally { await acc.signOut().catch(() => {}); }
    return p;
  },

  /* PB-LOST (QA pass 14: a dropped +2 h showed "Brannoc 82,044, Oswin 54,696" with stamina unchanged): THE ANSWER IS LOST, the frames are
     all the client gets. Wren and Bryn open in the real client (hr_load), both on screen, push on; Bryn's party press lands on the server
     and its answer never reaches the client. Nothing leaves before the commit; at the commit each topic carries ONE frame; the client takes
     each through its own onFrame, and every hero then shows the server's committed purse and pool. Never the purse after one price, never
     a pool before its block. (1126-frame-at-commit.sql; before it hr_apply pushed each hero from the middle of the press.) */
  'PB-LOST': async (db, M) => {
    const p = [];
    const p1 = await price(db, 1);
    await company(db, M, {});
    await probeTransport(db);
    await db.query("insert into public.character_presence (user_id, slot, seen_at) values ($1, 0, now()), ($1, 1, now()) on conflict (user_id, slot) do update set seen_at = now()", [A]);
    const calls = [];
    const acc = await accountOf(db, calls);
    try {
      for (const s of [0, 1]) { const o = await acc.open(s); if (!o || o.ok !== true) return ['HARNESS: ' + NAMES[s] + ' did not open: ' + JSON.stringify(o)]; }
      const { goldOf } = await imp('src/session/item-sections.js'), { staminaOf } = await imp('src/session/hunt-sections.js');
      const shown = (s) => ({ gold: goldOf(acc.character(s)), ms: (staminaOf(acc.character(s)) || {}).msLeft });
      const before = [shown(0), shown(1)], loads = () => calls.filter((c) => c.startsWith('hr_load:')).length, loaded = loads();
      /* a join's rebase: the next frame on each topic is whole (1076); the setup's own writes are an earlier transaction */
      await db.query('delete from public.hr_frame_memo where user_id = $1', [A]);
      await freshTx(db);
      const g0 = await purse(db);
      const r = await press(db, 1, 2 * p1);   // THE PRESS; its answer is thrown away
      if (!r || r.ok !== true || (r.heroes || []).length !== 2) return ['HARNESS: Bryn\'s party press answered ' + JSON.stringify(r).slice(0, 240)];
      const mid = await stateFrames(db);
      if (mid.length) p.push(`${mid.length} state frame(s) left before the press committed (${mid.map((m) => m.topic.slice(-1) + ': gold ' + (m.payload.env && m.payload.env.state && m.payload.env.state.gold)).join(', ')}): a half-written state on the wire`);
      await commitHook(db);
      const frames = await stateFrames(db);
      const server = {};
      for (const s of [0, 1]) {
        const env = await one(db, 'select public.hr_state_of($1::uuid, $2)', [A, s]);
        server[s] = { gold: Number(env.state.gold), ms: Number(env.stamina.ms), version: Number(env.version) };
        const mine = frames.filter((f) => f.topic === 'hr:' + A + ':' + s);
        if (mine.length !== 1) p.push(`${NAMES[s]}'s topic carried ${mine.length} frames for one press, want one`);
        for (const f of mine) {
          const e = f.payload.env || {};
          if (f.payload.t !== 'state' || Number(f.payload.frame) !== server[s].version || Number(e.state && e.state.gold) !== server[s].gold || Number(e.stamina && e.stamina.ms) !== server[s].ms) {
            p.push(`${NAMES[s]}'s frame says gold ${e.state && e.state.gold}, pool ${e.stamina && e.stamina.ms} at version ${f.payload.frame}; the press left gold ${server[s].gold}, pool ${server[s].ms} at ${server[s].version}`);
          }
        }
      }
      if (server[0].gold !== g0 - 2 * p1 || server[1].ms < before[1].ms + BLOCK - 60000) p.push('CONTROL: the press left ' + JSON.stringify(server) + ' from gold ' + g0);
      /* the client, with only the frames: every hero shows what the server committed, at once */
      for (const f of frames) { const s = Number(f.topic.split(':').pop()); acc.character(s).onFrame(f.payload); }
      for (const s of [0, 1]) {
        const now = shown(s);
        if (now.gold !== server[s].gold || now.ms !== server[s].ms) {
          p.push(`with the answer lost ${NAMES[s]} shows gold ${now.gold} and a pool of ${now.ms} ms; the server holds ${server[s].gold} and ${server[s].ms} (before the press: ${before[s].gold}, ${before[s].ms})`);
        }
      }
      if (loads() !== loaded) p.push('the client read a hero again: the frames were not enough (' + calls.join() + ')');
    } finally { await acc.signOut().catch(() => {}); }
    return p;
  },
};

/* PB-LOST's stand-in transport (Realtime is absent in the replay): realtime.send records each message in send order, as
   2027-02-11-party-nudge.sql's probe does, inside the arm's own transaction (rolled back with it). */
async function probeTransport(db) {
  if (await one(db, "select to_regnamespace('realtime') is not null")) throw new Error('HARNESS: a realtime schema already stands in the replay');
  await db.exec(`create schema realtime;
    create table realtime.messages (n bigserial primary key, topic text not null, extension text not null default 'broadcast', event text, payload jsonb, private boolean);
    create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
      'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
    update public.hr_tick_config set frame_push = true where id;`);
}
/* The commit's own hook, run here because the arm's transaction never commits: SET CONSTRAINTS ... IMMEDIATE fires every deferred
   event now, exactly as COMMIT would (1126-frame-at-commit.sql §5). */
const commitHook = (db) => db.exec('set constraints public.hr_frame_at_commit immediate; set constraints public.hr_frame_at_commit deferred;');
const stateFrames = (db) => q(db, "select topic, payload from realtime.messages where coalesce(payload->>'t', '') <> 'nudge' order by n", []);
/* The arm is one transaction; a press is its own in play. This ends the one before (its hook, its marks) so the next starts clean. */
const freshTx = async (db) => {
  await commitHook(db);
  await db.query("select set_config('hr.frame_due', '', true), set_config('hr.frame_asked', '', true), set_config('hr.frame_sent', '', true)");
  await db.query('delete from realtime.messages');
};

async function runArm(db, M, name) {
  try { return await H.inTx(db, () => ARMS[name](db, M)); } catch (e) { return ['THREW ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')]; }
}

/* ── THE MUTANTS: a defect planted in the booted chain's live body (SQL) or in a client module (run in a child), and the arm that must
   go red (`want` matches its line) ── */
const MUTANTS = [
  { arm: 'PB-PRESS', want: /answered|journal|pools|purse/, name: 'the press buys for the pressing hero alone (no party branch)', fn: 'public.hr_time_buy(text,integer,bigint,uuid)',
    find: "  if p_kind = 'hunt' and cardinality(public.hr_time_party_slots(v_uid, p_slot)) > 1 then", replace: '  if false then' },
  { arm: 'PB-BOTH', want: /ended|journal|answered/, name: 'the party is the pressing hero alone (the seats never read)', fn: 'public.hr_time_party_slots(uuid,integer)',
    find: '  if v_pid is null then return array[p_slot]; end if;', replace: '  return array[p_slot];' },
  { arm: 'PB-QUOTE', want: /section reads|client reads/, name: 'the party\'s price is the hero\'s own', fn: 'public.hr_time_hunt_block(uuid,integer)',
    find: "           'price', case when jsonb_array_length(v_heroes) > 0 then v_total end,", replace: "           'price', v_self->'price'," },
  { arm: 'PB-PRESS', want: /Marlow/, name: 'another account\'s hero is covered as one of the account\'s', fn: 'public.hr_time_hunt_block(uuid,integer)',
    find: '    if r.user_id is distinct from p_user then\n', replace: '    if false then\n' },
  { arm: 'PB-QUOTE', want: /Tess alone|section reads|client reads/, name: 'the section reads each hero\'s own quote, never the party\'s', fn: 'public.hr_time_blocks_view(uuid,integer)',
    find: "    q := case when k = 'hunt' then public.hr_time_hunt_block(p_user, p_slot) else public.hr_time_quote(p_user, p_slot, k) end;",
    replace: '    q := public.hr_time_quote(p_user, p_slot, k);' },
  { arm: 'PB-PRESS', want: /answered|journal|pools|purse/, name: 'the press buys the first covered hero and stops', fn: 'public.hr_time_party_buy(uuid,integer,bigint,uuid,text)',
    find: "    for h in select e from jsonb_array_elements(v_q->'heroes') e order by (e->>'slot')::int loop",
    replace: "    for h in select e from jsonb_array_elements(v_q->'heroes') e order by (e->>'slot')::int limit 1 loop" },
  { arm: 'PB-BOTH', want: /ended/, name: 'the party press charges and never writes the pools', fn: 'public.hr_time_party_buy(uuid,integer,bigint,uuid,text)',
    find: '      update public.player_state set stamina_ms = (h->>\'ms\')::bigint + v_block, stamina_at = v_at where user_id = p_user and slot = v_s;',
    replace: '      update public.player_state set stamina_ms = (h->>\'ms\')::bigint + v_block, stamina_at = v_at where false;' },
  { arm: 'PB-PRESS', want: /party moved/, name: 'a hero whose party moved under the press is answered ok and bought nothing', fn: 'public.hr_time_block_heroes(uuid,integer,jsonb)',
    find: "  if not coalesce((p_q->>'available')::boolean, false) then return '[]'::jsonb; end if;\n", replace: "  return '[]'::jsonb;\n" },
  { arm: 'PB-PRESS', want: /quote_changed/, name: 'the party press charges a total it never showed', fn: 'public.hr_time_party_buy(uuid,integer,bigint,uuid,text)',
    find: "  if (v_q->>'price')::bigint is distinct from p_price then", replace: '  if false then' },
  { arm: 'PB-KEY', want: /bought twice|receipt/, name: 'the party press reads its key only before the locks', fn: 'public.hr_time_party_buy(uuid,integer,bigint,uuid,text)',
    find: "  v_r := public.hr_intent_replay(p_user, p_slot, p_idem, p_verb);\n  if v_r is not null then return public.hr_note_rejection('time_buy', p_slot, v_r); end if;\n",
    replace: '' },
  { arm: 'PB-RULE', want: /rule_reserve|one hero/, name: 'the rule reads the reserve on one hero\'s block, not the party\'s', fn: 'public.hr_time_auto_party(uuid,integer)',
    find: '    if public.hr_purse_of(p_user) - v_price < v_res then', replace: "    if public.hr_purse_of(p_user) - (v_q->'heroes'->0->>'price')::bigint < v_res then" },
  { arm: 'PB-RULE', want: /due rule|sweep key|holds/, name: 'the rule buys the swept hero\'s block alone (no party branch)', fn: 'public.hr_time_auto_buy(uuid,integer,text)',
    find: "  if p_kind = 'hunt' and cardinality(public.hr_time_party_slots(p_user, p_slot)) > 1 then", replace: '  if false then' },
  { arm: 'PB-RULE', want: /sweep key/, name: 'the rule buys under a key of its own, not each hero\'s sweep key', fn: 'public.hr_time_auto_party(uuid,integer)',
    find: "      v_idem := md5('time_auto:' || p_user::text || ':' || v_s::text || ':' || 'hunt' || ':' || v_day || ':' || (h->>'n'))::uuid;",
    replace: "      v_idem := md5('party_auto:' || p_user::text || ':' || v_s::text || ':' || v_day || ':' || (h->>'n'))::uuid;" },
  /* THE FRAME (1126-frame-at-commit.sql): the old sender, hr_apply's frame from the middle of the press; a hook that frames nobody (one frame a
     hero a transaction when one hero is written twice is the migration's own §5(a2)) */
  { arm: 'PB-LOST', want: /before the press committed|shows gold|frame says/, name: 'hr_apply pushes its hero from the middle of the press (no commit gate)', fn: 'public.hr_frame_send(uuid,integer,jsonb)',
    find: "    if p_env is not null and strpos(coalesce(current_setting('hr.frame_due', true), ''),\n", replace: "    if false and strpos(coalesce(current_setting('hr.frame_due', true), ''),\n" },
  { arm: 'PB-LOST', want: /frames for one press|shows gold/, name: 'the commit frames nobody', fn: 'public.hr_frame_commit()',
    find: "    perform public.hr_frame_send(new.user_id, new.slot, null);", replace: '    perform 1;' },
  /* the client: the panel, the reader and the session that hands the other heroes their envelopes */
  { arm: 'PB-PANEL', want: /for reads/, name: 'the panel never says who the block is for',
    src: ['src/shell/widgets/stamina-buy.js', "  text(box.querySelector('.hb-buy-for'), q && q.available && !s.asking ? forWords(q) : '');", "  text(box.querySelector('.hb-buy-for'), '');"] },
  { arm: 'PB-PANEL', want: /skip reads/, name: 'the panel never says who it does not cover',
    src: ['src/shell/widgets/stamina-buy.js', "  text(box.querySelector('.hb-buy-skip'), skipWords(q));", "  text(box.querySelector('.hb-buy-skip'), '');"] },
  { arm: 'PB-PANEL', want: /Buy asks/, name: 'Buy asks for one hero\'s block when it buys the party\'s',
    src: ['src/shell/widgets/stamina-buy.js', "  if (!q.party) return t('hud.stam_ask', { hours, price });", "  return t('hud.stam_ask', { hours, price });"] },
  { arm: 'PB-PANEL', want: /cost reads/, name: 'the panel never says what a block is priced at',
    src: ['src/shell/widgets/stamina-buy.js', "  text(box.querySelector('.hb-buy-cost'), s.asking ? '' : costWords(cs, q));", "  text(box.querySelector('.hb-buy-cost'), '');"] },
  { arm: 'PB-PANEL', want: /quote reads|for reads/, name: 'the client reads no party in the section',
    src: ['src/session/item-sections.js', '  const party = q.party === true;', '  const party = false;'] },
  { arm: 'PB-PANEL', want: /Wren/, name: 'the account never hands the other heroes their envelopes',
    src: ['src/session/account-session.js', "      const envs = why === 'siblings' ? s.siblingEnvelopes : null;", '      const envs = null;'] },
  { arm: 'PB-PANEL', want: /Wren/, name: 'the press never says it changed other heroes',
    src: ['src/session/character-session.js', "this.siblingEnvelopes = b.envelopes; this._emit('siblings');", 'this.siblingEnvelopes = b.envelopes;'] },
];

/* A client mutant: the module's text, planted in place for the child's run and put back after (restored even on a throw). */
async function withSrc([file, find, replace], fn) {
  const { writeFileSync } = await import('node:fs');
  const path = join(ROOT, file);
  const was = readFileSync(path, 'utf8');
  const lf = was.replace(/\r\n/g, '\n');
  if (lf.split(find).length !== 2) throw new Error(`HARNESS: ${file} has no single ${JSON.stringify(find.slice(0, 70))}`);
  writeFileSync(path, lf.replace(find, () => replace));
  try { return await fn(); } finally { writeFileSync(path, was); }
}

async function main() {
  const M = await H.loadEdge(ROOT);
  const mutate = process.argv.includes('--mutate');
  const only = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);
  let db;
  try { ({ db } = await bootReplay()); await H.pinDice(db); }
  catch (e) { console.error('party-hunting-blocks: the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  await db.query('update public.hr_hunt_config set enabled = true where id');
  if (mutate) {
    const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9);
    const list = MUTANTS.filter((m) => !pick || m.name.includes(pick));
    let escaped = 0;
    for (const m of list) {
      let got = [];
      if (m.fn) {
        const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).split('\r').join('');
        if (def.split(m.find).length !== 2) { console.error(`HARNESS: ${m.fn} has no single ${JSON.stringify(m.find.slice(0, 70))}`); process.exit(2); }
        await db.exec(def.replace(m.find, () => m.replace));
        try { got = await runArm(db, M, m.arm); } finally { await db.exec(def); }
      } else {
        /* a fresh process per plant: the module cache would keep the unplanted copy */
        got = await withSrc(m.src, async () => {
          const { spawnSync } = await import('node:child_process');
          const r = spawnSync(process.execPath, [join(ROOT, 'tests', 'party-hunting-blocks.mjs'), '--arm=' + m.arm], { encoding: 'utf8', cwd: ROOT, maxBuffer: 1 << 26 });
          return String(r.stdout || '').split('\n').filter((x) => x.startsWith('FAIL  ')).map((x) => x.slice(6));
        });
      }
      if (got.some((x) => /^THREW|HARNESS/.test(x))) { console.error(`HARNESS: ${m.arm} broke on "${m.name}": ${got.find((x) => /^THREW|HARNESS/.test(x)).slice(0, 200)}`); process.exit(2); }
      const hit = got.some((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${m.name}: ${String(got[0] || 'every check held').slice(0, 160)}`);
    }
    console.log(escaped ? `party-hunting-blocks --mutate: ${escaped} ESCAPED` : `party-hunting-blocks --mutate: ${list.length}/${list.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  const bad = [], ran = [];
  for (const name of Object.keys(ARMS)) {
    if (only && name !== only) continue;
    ran.push(name);
    const got = await runArm(db, M, name);
    console.log((got.length ? '✗ ' : '✓ ') + name);
    bad.push(...got.map((x) => name + ': ' + x));
  }
  for (const x of bad) console.log('FAIL  ' + x);
  console.log(bad.length ? `party-hunting-blocks: ${bad.length} FAILED` : 'party-hunting-blocks: green (' + ran.join(', ') + ')');
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
