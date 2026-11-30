#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/weapon-glow-buy.mjs — THE WEAPON GLOW IS SOLD BY THE SERVER ONLY: A HERO'S GOLD TIERS IN ORDER, AT ITS OWN LEVEL, KEPT, ONE SHOWN
//   (1100-weapon-glow-catalogue.generated.sql, 1101-weapon-glow.sql; lane/gl2-glow-buy, backend-architect, 2026-11-30;
//   docs/design/redesign/12-targets.md section 9.5a, 11-build-audit.md GL-2; CLAUDE.md §1 and §6 rule 11).
//
//   node tests/weapon-glow-buy.mjs            the guard (every arm)
//   node tests/weapon-glow-buy.mjs --mutate   the proof: each SQL mutant planted in a live body must turn its own arm red
//
// mutant-anchors: none — every mutant is planted in a live function body read from the booted replay (pg_get_functiondef); no tracked
//   file is patched
// ci-step: db-replay-16 | Weapon glow - sold by the server only, a hero's gold tiers in order at its own Level, one shown (1100, 1101)
// ci-run: node tools/gen-weapon-glow.mjs --check
// ci-run: node tools/mutant-gate.mjs node tools/gen-weapon-glow.mjs --selftest
// ci-run: node tests/weapon-glow-buy.mjs
// ci-run: node tools/mutant-gate.mjs node tests/weapon-glow-buy.mjs --mutate
//
// THE MEASURE: the replayed chain (PGlite), the real verbs called as PostgREST calls them (the JWT subject set, `set role authenticated`).
//   WG-TWIN     the server's catalogue is the data: one row a gold tier of src/data/hall-works.js WEAPON_GLOW.gold, in order, its hours the
//               data's; hr_weapon_glow_price is src/data/wage.js wagePrice for every tier at every Level 1 to 400 and the wage's last
//               step; no other tier is priced
//   WG-SURFACE  anon may neither buy nor pick; the signed-in player may; the section `weapon_glow` rides every hero's envelope
//   WG-FORGE    a forged price (one gold under, over, 1 gold, none, negative), a forged tier (the second first, one the data does not
//               name, a capital, a quote) and a forged slot move nothing: quote_changed carrying the server's price and the envelope,
//               glow_out_of_order, unknown_tier, bad_tier, bad_quote, bad_slot
//   WG-BUY      the right press debits exactly the server's price at the hero's own Level, writes one owned row and one journal row
//               (shop, shop, the purse after), shows the tier and answers the envelope (rule 11) carrying it at the hero's next version
//   WG-REPLAY   the same key answers replayed and charges nothing; a new key for the bought tier is glow_owned
//   WG-KEY      a second press of one key that waited on the lock (the body with its first key read cut out) answers the first one's
//               decision and charges nothing
//   WG-RELOAD   a reload (hr_load) shows the tier owned and shown and the next one priced at the hero's Level
//   WG-HERO     the glow is the hero's: a second hero of the account owns nothing and is priced at its own Level; the first hero is not
//               priced at the second's (higher) Level; both pay from the one account purse
//   WG-PICK     none, the same choice again (no version move), an unowned tier, a malformed one, another hero's tier: refused or set as
//               the server says, and a pick moves no gold and writes no journal
//   WG-GOLD     one gold short is insufficient_gold, nothing moved, and the same key buys once the purse holds the price
//   WG-ORDER    both tiers in order, then every tier owned is glows_complete with nothing next, and any press is glow_owned
//   WG-FK       the database itself refuses a shown tier the hero does not own, and a hero's glows and choice go with the hero
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// TRUE CONCURRENCY: PGlite is one backend. Two presses racing on the hero's lock are played as what the second runs after the lock
// (WG-KEY, the house pattern of tests/key-under-lock.mjs); two heroes of one account buying at once serialise on the purse row
// (hr_purse_move), which a real Postgres proves and this file does not.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { bootReplay, ROOT } from './schema-replay.mjs';

const mod = (f) => import(pathToFileURL(join(ROOT, f)).href);
const { WEAPON_GLOW } = await mod('src/data/hall-works.js');
const { wagePrice } = await mod('src/data/wage.js');
const { DANGER } = await mod('src/data/danger.js');

const UID = '000000c0-0000-4000-a000-00000000a2b1';
const VERB = 'public.hr_weapon_glow_buy(integer,text,bigint,uuid)';
const PICK = 'public.hr_weapon_glow_pick(integer,text)';
const QUOTE = 'public.hr_weapon_glow_quote(uuid,integer)';
const TIERS = WEAPON_GLOW.gold;
const [FIRST, SECOND] = TIERS;
const HOURS = Object.fromEntries(TIERS.map((t) => [t.id, t.hoursPm]));
/* the hero's Level in the fixture: above 1, so a price read at Level 1 (or at another hero's) is a different number */
const L0 = 30;
const idem = () => crypto.randomUUID();
const q = async (db, sql, params) => (await db.query(sql, params)).rows;
const one = async (db, sql, params) => { const r = await q(db, sql, params); return r[0] ? Object.values(r[0])[0] : undefined; };
const BIG = 9000000000000000n;

/* As PostgREST calls it: the JWT subject set, `set role <role>`, inside a savepoint so a refusal by the database (a permission, a key)
   leaves the arm's transaction usable. A thrown error answers { thrown }. */
async function as(db, sql, params, role = 'authenticated') {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [UID, JSON.stringify({ sub: UID, role })]);
  await db.query('savepoint wg_as');
  await db.exec('set role ' + role);
  try { const r = (await db.query(sql, params)).rows[0]; await db.exec('reset role'); await db.query('release savepoint wg_as'); return r ? Object.values(r)[0] : undefined; }
  catch (e) { await db.query('rollback to savepoint wg_as'); await db.exec('reset role'); return { thrown: String(e.message).split('\n')[0] }; }
  finally { await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
}
const buy = (db, slot, tier, price, key = idem(), role = 'authenticated') =>
  as(db, 'select public.hr_weapon_glow_buy($1, $2, $3::bigint, $4::uuid)', [slot, tier, price === null ? null : String(price), key], role);
const pick = (db, slot, tier, role = 'authenticated') => as(db, 'select public.hr_weapon_glow_pick($1, $2)', [slot, tier], role);
const load = (db, slot) => as(db, 'select public.hr_load($1)', [slot]);
const quote = (db, slot = 0) => one(db, 'select public.hr_weapon_glow_quote($1::uuid, $2)', [UID, slot]);
const level = async (db, slot) => Number(await one(db, 'select public.hr_level_of($1, $2)', [UID, slot]));
const version = async (db, slot) => Number(await one(db, 'select version from public.player_state where user_id = $1 and slot = $2', [UID, slot]));
const purse = async (db) => BigInt(await one(db, 'select coalesce((select gold from public.account_wallet where user_id = $1), 0)::text', [UID]));
const setPurse = (db, g) => db.query('update public.account_wallet set gold = $2::bigint where user_id = $1', [UID, String(g)]);
const setLevel = (db, slot, L) => db.query('update public.player_state set level_xp = public.hr_char_xp_for_level($3) where user_id = $1 and slot = $2', [UID, slot, L]);
/* what a press may move: the purse, the glows, the choices, the journal rows of the glows, the keys of the glows */
const moved = async (db) => JSON.stringify({
  purse: String(await purse(db)),
  glows: await one(db, 'select count(*)::int from public.hero_weapon_glows where user_id = $1', [UID]),
  picks: await one(db, "select coalesce(string_agg(slot || ':' || tier, ',' order by slot), '') from public.hero_weapon_glow_pick where user_id = $1", [UID]),
  journal: await one(db, "select count(*)::int from public.player_ledger where user_id = $1 and intent like 'weapon\\_glow:%'", [UID]),
  keys: await one(db, "select count(*)::int from public.player_intents where user_id = $1 and intent like 'weapon\\_glow:%'", [UID]),
});

/* A hero made through the real verb and named (a FIXTURE row: hr_load lets a hero into the world only with a claimed name) */
async function hero(db, slot) {
  const v = await as(db, 'select public.hr_create_character($1)', [slot]);
  if (!v || v.ok !== true) throw new Error('HARNESS: hr_create_character(' + slot + ') answered ' + JSON.stringify(v).slice(0, 200));
  const name = ['Glowmere', 'Glowden'][slot];
  await db.query('insert into public.character_names (user_id, slot, name, canonical) values ($1, $2, $3, public.hr_canon_display_name($3))', [UID, slot, name]);
}
/* The account: hero 0 made through the real verb at Level L0 and its purse set (FIXTURE writes) */
async function account(db) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [UID]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'weapon-glow-buy test') on conflict (user_id) do nothing", [UID]);
  await hero(db, 0);
  await setLevel(db, 0, L0);
  if (await level(db, 0) !== L0) throw new Error('HARNESS: the fixture hero reads Level ' + await level(db, 0) + ', not ' + L0);
  await setPurse(db, BIG);
}
async function inTx(db, fn) {
  await db.exec('begin');
  try { return await fn(); } finally { await db.exec('rollback'); }
}
const bought = async (db, slot = 0) => {
  const v = await buy(db, slot, (await quote(db, slot)).next.tier, (await quote(db, slot)).next.price);
  if (!v || v.ok !== true) throw new Error('CONTROL: a right press on hero ' + slot + ' answered ' + JSON.stringify(v && (v.error || v.thrown)));
  return v;
};

const ARMS = {
  'WG-TWIN': async (db) => {
    const p = [];
    const rows = await q(db, 'select tier, ordinal, hours_pm::text as h from public.hr_weapon_glows order by ordinal');
    const want = TIERS.map((t, n) => ({ tier: t.id, ordinal: n, h: String(t.hoursPm) }));
    if (JSON.stringify(rows) !== JSON.stringify(want)) p.push(`WG-TWIN the server holds ${JSON.stringify(rows)}, the data ${JSON.stringify(want)}`);
    if (WEAPON_GLOW.scope !== 'hero') p.push('WG-TWIN CONTROL: the data\'s scope is ' + WEAPON_GLOW.scope + ', not hero');
    const levels = [...Array.from({ length: 400 }, (_, i) => i + 1), 1000, 2000, DANGER.stepMax];
    const ids = [...TIERS.map((t) => t.id), 'no_such_glow'];
    const got = await q(db, `select t, l, public.hr_weapon_glow_price(t, l)::text as g from unnest($1::text[]) t, unnest($2::int[]) l`,
      ['{' + ids.join(',') + '}', '{' + levels.join(',') + '}']);
    let off = 0, first = '';
    for (const r of got) {
      const w = HOURS[r.t] ? String(wagePrice(HOURS[r.t], r.l)) : null;
      if (r.g !== w) { off++; if (!first) first = `tier ${r.t} at Level ${r.l}: SQL ${r.g}, JS ${w}`; }
    }
    if (got.length !== ids.length * levels.length) p.push(`WG-TWIN priced ${got.length} cells, want ${ids.length * levels.length}`);
    if (off) p.push(`WG-TWIN ${off} of ${got.length} prices disagree with src/data/wage.js wagePrice (${first})`);
    return p;
  },

  'WG-SURFACE': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    for (const [name, v] of [['buy', await buy(db, 0, FIRST.id, 1, idem(), 'anon')], ['pick', await pick(db, 0, null, 'anon')]]) {
      if (!v || !v.thrown || !/permission denied/.test(v.thrown)) p.push(`WG-SURFACE anon ran the ${name} and got ` + JSON.stringify(v).slice(0, 160));
    }
    await hero(db, 1);
    for (const s of [0, 1]) {
      const env = await load(db, s);
      const g = env && env.weapon_glow;
      if (!env || env.ok !== true || !g || !Array.isArray(g.owned) || g.owned.length !== 0 || g.shown !== null || !g.next || g.next.tier !== FIRST.id
          || g.count !== TIERS.length || g.level !== await level(db, s)) p.push(`WG-SURFACE hero ${s}'s envelope carries weapon_glow ` + JSON.stringify(g));
    }
    return p;
  }),

  'WG-FORGE': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    const qt = await quote(db);
    const price = qt.next.price;
    if (price !== wagePrice(FIRST.hoursPm, L0)) p.push(`WG-FORGE CONTROL: the first tier quotes ${price} at Level ${L0}, the data ${wagePrice(FIRST.hoursPm, L0)}`);
    const before = await moved(db);
    for (const [name, slot, tier, sent, code] of [
      ['one gold under', 0, FIRST.id, price - 1, 'quote_changed'], ['1 gold', 0, FIRST.id, 1, 'quote_changed'],
      ['one gold over', 0, FIRST.id, price + 1, 'quote_changed'],
      ['the second tier first', 0, SECOND.id, price, 'glow_out_of_order'], ['the second tier at its own price', 0, SECOND.id, wagePrice(SECOND.hoursPm, L0), 'glow_out_of_order'],
      ['a tier the data does not name', 0, 'gold_glow', price, 'unknown_tier'], ['a capital', 0, FIRST.id.toUpperCase(), price, 'bad_tier'],
      ['a quote in the tier', 0, FIRST.id + "'", price, 'bad_tier'], ['a colon in the tier', 0, FIRST.id + ':1', price, 'bad_tier'],
      ['no tier', 0, null, price, 'bad_tier'], ['no gold', 0, FIRST.id, 0, 'bad_quote'], ['a negative price', 0, FIRST.id, -price, 'bad_quote'],
      ['no price', 0, FIRST.id, null, 'bad_quote'], ['a slot past the last', 6, FIRST.id, price, 'bad_slot'], ['a hero not made', 3, FIRST.id, price, 'no_character']]) {
      const v = await buy(db, slot, tier, sent);
      if (!v || v.ok !== false || v.error !== code) p.push(`WG-FORGE ${name} answered ${JSON.stringify(v && (v.error || v.ok || v.thrown))}, want ${code}`);
      else if ((code === 'quote_changed' || code === 'glow_out_of_order') && (!v.weapon_glow || v.weapon_glow.next.price !== price || typeof v.version !== 'number')) {
        p.push(`WG-FORGE ${name}: ${code} did not carry the envelope with the server's price`); }
      else if (code === 'quote_changed' && (!v.detail || v.detail.price !== price)) p.push(`WG-FORGE ${name}: quote_changed did not name the server's price (${JSON.stringify(v.detail)})`);
    }
    if (await moved(db) !== before) p.push('WG-FORGE a forged press moved ' + before + ' -> ' + await moved(db));
    return p;
  }),

  'WG-BUY': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    await setPurse(db, 5000000000n);
    const price = wagePrice(FIRST.hoursPm, L0);
    const ver = await version(db, 0);
    const v = await buy(db, 0, FIRST.id, price);
    if (!v || v.ok !== true) { p.push('WG-BUY the right press answered ' + JSON.stringify(v && (v.error || v.thrown))); return p; }
    const g = v.weapon_glow;
    if (!v.state || v.version !== ver + 1 || !g || JSON.stringify(g.owned) !== JSON.stringify([FIRST.id]) || g.shown !== FIRST.id
        || !g.next || g.next.tier !== SECOND.id || !v.charged || v.charged.gold !== price || v.charged.tier !== FIRST.id || v.charged.level !== L0) {
      p.push(`WG-BUY the answer is not the envelope with the glow (version ${v.version} want ${ver + 1}, glow ${JSON.stringify(g)}, charged ${JSON.stringify(v.charged)})`); }
    if (!v.state || Number(v.state.gold) !== 5000000000 - price) p.push(`WG-BUY the envelope's purse reads ${v.state && v.state.gold}, want ${5000000000 - price}`);
    if (await purse(db) !== 5000000000n - BigInt(price)) p.push(`WG-BUY the purse holds ${await purse(db)}, want ${5000000000 - price} (the price ${price} at Level ${L0})`);
    const rows = await q(db, 'select slot, tier, paid_in, price::text as price, level from public.hero_weapon_glows where user_id = $1', [UID]);
    if (JSON.stringify(rows) !== JSON.stringify([{ slot: 0, tier: FIRST.id, paid_in: 'gold', price: String(price), level: L0 }])) p.push('WG-BUY the glows read ' + JSON.stringify(rows));
    const shown = await q(db, 'select slot, tier from public.hero_weapon_glow_pick where user_id = $1', [UID]);
    if (JSON.stringify(shown) !== JSON.stringify([{ slot: 0, tier: FIRST.id }])) p.push('WG-BUY the tier bought is not the one shown: ' + JSON.stringify(shown));
    const j = await q(db, `select slot, kind, intent, gold::text as gold, purse::text as purse, gold_kind, meta from public.player_ledger
                            where user_id = $1 and intent like 'weapon\\_glow:%'`, [UID]);
    if (j.length !== 1 || j[0].slot !== 0 || j[0].kind !== 'shop' || j[0].intent !== `weapon_glow:${FIRST.id}:${price}` || j[0].gold !== String(-price)
        || j[0].purse !== String(5000000000 - price) || j[0].gold_kind !== 'shop' || j[0].meta.reason !== 'weapon_glow' || j[0].meta.level !== L0
        || j[0].meta.tier !== FIRST.id) {
      p.push('WG-BUY the journal reads ' + JSON.stringify(j)); }
    return p;
  }),

  'WG-REPLAY': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    const price = (await quote(db)).next.price;
    const key = idem();
    const a = await buy(db, 0, FIRST.id, price, key);
    if (!a || a.ok !== true) { p.push('WG-REPLAY CONTROL: the first press answered ' + JSON.stringify(a && (a.error || a.thrown))); return p; }
    const before = await moved(db);
    const b = await buy(db, 0, FIRST.id, price, key);
    if (!b || b.ok !== true || b.replayed !== true || !b.weapon_glow || b.weapon_glow.owned.length !== 1) p.push('WG-REPLAY the same key answered ' + JSON.stringify(b && (b.error || b.thrown || b.replayed)));
    const c = await buy(db, 0, FIRST.id, price);
    if (!c || c.error !== 'glow_owned' || !c.weapon_glow) p.push('WG-REPLAY a new key for the bought tier answered ' + JSON.stringify(c && (c.error || c.ok)));
    const d = await buy(db, 0, SECOND.id, price, key);
    if (!d || d.error !== 'intent_mismatch') p.push('WG-REPLAY one key for another tier answered ' + JSON.stringify(d && (d.error || d.ok)));
    if (await moved(db) !== before) p.push('WG-REPLAY a replay moved ' + before + ' -> ' + await moved(db));
    return p;
  }),

  /* The second press after the lock: the live body with its key read BEFORE the lock cut out (that read ran before the first press
     committed and saw nothing), installed as a throwaway function inside the arm's transaction, called on the first press's key. */
  'WG-KEY': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    const price = (await quote(db)).next.price;
    const key = idem();
    const a = await buy(db, 0, FIRST.id, price, key);
    if (!a || a.ok !== true) { p.push('WG-KEY CONTROL: the first press answered ' + JSON.stringify(a && (a.error || a.thrown))); return p; }
    const def = (await one(db, `select pg_get_functiondef('${VERB}'::regprocedure)`)).replace(/\r/g, '');
    const first = def.indexOf('  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);');
    const gate = def.indexOf("  if not public.hr_rpc_gate('outfit')");
    if (first < 0 || gate < first) throw new Error('HARNESS: hr_weapon_glow_buy has no key read before its gate');
    const waited = def.slice(0, first) + def.slice(gate);
    await db.exec(waited.replace('FUNCTION public.hr_weapon_glow_buy(', 'FUNCTION public.hr_weapon_glow_buy_waited(')
      + ';\ngrant execute on function public.hr_weapon_glow_buy_waited(integer, text, bigint, uuid) to authenticated;');
    const before = await moved(db);
    const b = await as(db, 'select public.hr_weapon_glow_buy_waited($1, $2, $3::bigint, $4::uuid)', [0, FIRST.id, String(price), key]);
    if (!b || b.ok !== true || b.replayed !== true) p.push('WG-KEY the press that waited answered ' + JSON.stringify(b && (b.error || b.thrown || b.ok)));
    if (await moved(db) !== before) p.push('WG-KEY the press that waited moved ' + before + ' -> ' + await moved(db));
    return p;
  }),

  'WG-RELOAD': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    await bought(db);
    const env = await load(db, 0);
    const g = env && env.weapon_glow;
    if (!g || JSON.stringify(g.owned) !== JSON.stringify([FIRST.id]) || g.shown !== FIRST.id || !g.next || g.next.tier !== SECOND.id
        || g.next.price !== wagePrice(SECOND.hoursPm, L0) || g.next.hours_pm !== SECOND.hoursPm || g.level !== L0 || g.available !== true) {
      p.push('WG-RELOAD the reloaded envelope carries ' + JSON.stringify(g)); }
    return p;
  }),

  'WG-HERO': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    await bought(db, 0);
    await hero(db, 1);
    const L1 = L0 + 60;
    await setLevel(db, 1, L1);
    const e0 = (await load(db, 0)).weapon_glow;
    const e1 = (await load(db, 1)).weapon_glow;
    if (!e1 || e1.owned.length !== 0 || e1.shown !== null || e1.level !== L1 || !e1.next || e1.next.tier !== FIRST.id || e1.next.price !== wagePrice(FIRST.hoursPm, L1)) {
      p.push(`WG-HERO the second hero reads ${JSON.stringify(e1)}, want nothing owned and ${FIRST.id} at ${wagePrice(FIRST.hoursPm, L1)} (Level ${L1})`); }
    if (!e0 || e0.level !== L0 || !e0.next || e0.next.price !== wagePrice(SECOND.hoursPm, L0)) {
      p.push(`WG-HERO the first hero reads ${JSON.stringify(e0)}, want ${SECOND.id} at ${wagePrice(SECOND.hoursPm, L0)} (its own Level ${L0})`); }
    const high = await buy(db, 0, SECOND.id, wagePrice(SECOND.hoursPm, L1));
    if (!high || high.error !== 'quote_changed') p.push('WG-HERO the first hero bought at the second hero\'s (higher) Level: ' + JSON.stringify(high && (high.error || high.ok)));
    const g0 = await purse(db);
    const b = await buy(db, 1, FIRST.id, wagePrice(FIRST.hoursPm, L1));
    if (!b || b.ok !== true || JSON.stringify(b.weapon_glow.owned) !== JSON.stringify([FIRST.id]) || await purse(db) !== g0 - BigInt(wagePrice(FIRST.hoursPm, L1))) {
      p.push('WG-HERO the second hero\'s press answered ' + JSON.stringify(b && (b.error || b.thrown)) + ', purse ' + await purse(db)); }
    const own = await q(db, 'select slot, tier from public.hero_weapon_glows where user_id = $1 order by slot, tier', [UID]);
    if (JSON.stringify(own) !== JSON.stringify([{ slot: 0, tier: FIRST.id }, { slot: 1, tier: FIRST.id }])) p.push('WG-HERO the glows read ' + JSON.stringify(own));
    return p;
  }),

  'WG-PICK': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    await bought(db, 0);
    await hero(db, 1);
    const before = await moved(db);
    const glowOf = (v) => (v && v.weapon_glow ? v.weapon_glow.shown : 'NO ENVELOPE');
    let ver = await version(db, 0);
    const none = await pick(db, 0, null);
    if (!none || none.ok !== true || glowOf(none) !== null || none.version !== ver + 1) p.push(`WG-PICK none answered ${JSON.stringify(none && (none.error || none.thrown))} shown ${glowOf(none)} version ${none && none.version} want ${ver + 1}`);
    ver = await version(db, 0);
    const again = await pick(db, 0, null);
    if (!again || again.ok !== true || again.version !== ver || await version(db, 0) !== ver) p.push(`WG-PICK the same choice again moved the version ${ver} -> ${again && again.version}`);
    const unowned = await pick(db, 0, SECOND.id);
    if (!unowned || unowned.error !== 'glow_not_owned' || glowOf(unowned) !== null || typeof unowned.version !== 'number') p.push('WG-PICK an unowned tier answered ' + JSON.stringify(unowned && (unowned.error || unowned.ok || unowned.thrown)));
    const bad = await pick(db, 0, FIRST.id.toUpperCase());
    if (!bad || bad.error !== 'bad_tier') p.push('WG-PICK a malformed tier answered ' + JSON.stringify(bad && (bad.error || bad.ok || bad.thrown)));
    const other = await pick(db, 1, FIRST.id);
    if (!other || other.error !== 'glow_not_owned') p.push('WG-PICK a hero picking another hero\'s tier answered ' + JSON.stringify(other && (other.error || other.ok || other.thrown)));
    ver = await version(db, 0);
    const back = await pick(db, 0, FIRST.id);
    if (!back || back.ok !== true || glowOf(back) !== FIRST.id || back.version !== ver + 1) p.push(`WG-PICK the owned tier answered ${JSON.stringify(back && (back.error || back.thrown))} shown ${glowOf(back)}`);
    const reload = (await load(db, 0)).weapon_glow;
    if (!reload || reload.shown !== FIRST.id) p.push('WG-PICK the reload shows ' + JSON.stringify(reload && reload.shown));
    if (await moved(db) !== before) p.push('WG-PICK picks moved value: ' + before + ' -> ' + await moved(db));
    return p;
  }),

  'WG-GOLD': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    const price = (await quote(db)).next.price;
    await setPurse(db, BigInt(price) - 1n);
    const key = idem();
    const before = await moved(db);
    const v = await buy(db, 0, FIRST.id, price, key);
    if (!v || v.error !== 'insufficient_gold' || !v.detail || v.detail.price !== price || !v.weapon_glow) p.push('WG-GOLD one gold short answered ' + JSON.stringify(v && (v.error || v.ok)));
    if (await moved(db) !== before) p.push('WG-GOLD one gold short moved ' + before + ' -> ' + await moved(db));
    await setPurse(db, BigInt(price));
    const w = await buy(db, 0, FIRST.id, price, key);
    if (!w || w.ok !== true || w.replayed === true || await purse(db) !== 0n) p.push('WG-GOLD the same key with the price in the purse answered ' + JSON.stringify(w && (w.error || w.replayed || w.thrown)) + ', purse ' + await purse(db));
    return p;
  }),

  'WG-ORDER': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    for (const t of TIERS) {
      const qt = await quote(db);
      if (!qt.next || qt.next.tier !== t.id) { p.push(`WG-ORDER the next tier reads ${JSON.stringify(qt.next)}, want ${t.id}`); return p; }
      const v = await buy(db, 0, t.id, qt.next.price);
      if (!v || v.ok !== true || v.weapon_glow.shown !== t.id) { p.push(`WG-ORDER ${t.id} answered ` + JSON.stringify(v && (v.error || v.thrown))); return p; }
    }
    const all = await quote(db);
    if (all.why !== 'glows_complete' || all.next !== null || all.available !== false || JSON.stringify(all.owned) !== JSON.stringify(TIERS.map((t) => t.id))) {
      p.push('WG-ORDER every tier owned quotes ' + JSON.stringify(all)); }
    const before = await moved(db);
    for (const t of TIERS) {
      const v = await buy(db, 0, t.id, wagePrice(t.hoursPm, L0));
      if (!v || v.error !== 'glow_owned') p.push(`WG-ORDER a press for ${t.id} with every tier owned answered ${JSON.stringify(v && (v.error || v.ok))}`);
    }
    if (await moved(db) !== before) p.push('WG-ORDER a press past the last tier moved ' + before + ' -> ' + await moved(db));
    return p;
  }),

  'WG-FK': async (db) => inTx(db, async () => {
    const p = [];
    await account(db);
    await bought(db, 0);
    await db.query('savepoint wg_fk');
    let refused = false;
    try { await db.query('update public.hero_weapon_glow_pick set tier = $2 where user_id = $1 and slot = 0', [UID, SECOND.id]); }
    catch (e) { refused = /foreign key/i.test(String(e.message)); }
    await db.query('rollback to savepoint wg_fk');
    if (!refused) p.push('WG-FK the database let a hero show a tier it does not own');
    await db.query('delete from public.player_state where user_id = $1 and slot = 0', [UID]);
    const left = await one(db, 'select (select count(*) from public.hero_weapon_glows where user_id = $1) + (select count(*) from public.hero_weapon_glow_pick where user_id = $1)', [UID]);
    if (Number(left) !== 0) p.push('WG-FK a deleted hero left ' + left + ' glow rows');
    return p;
  }),
};

async function run(db, only) {
  const problems = [];
  for (const [name, arm] of Object.entries(ARMS)) {
    if (only && !only.includes(name)) continue;
    try { problems.push(...await arm(db)); }
    catch (e) { if (/HARNESS/.test(String(e && e.message))) throw e; problems.push(`${name} THREW ${String(e && e.message).split('\n')[0].slice(0, 200)}`); }
  }
  return problems;
}

/* SQL mutants, planted in the booted replay: the body as it landed, one change. `want`: the arm that must turn red. */
const MUTANTS = [
  { name: 'the price is not compared', fn: VERB, find: '  if v_price <> p_price then', repl: '  if false then', want: /^WG-FORGE / },
  { name: 'the order is not compared', fn: VERB, find: "  if (v_q #>> '{next,tier}') is distinct from p_tier then", repl: '  if false then', want: /^WG-FORGE / },
  { name: 'ownership is not asked', fn: VERB, find: "  if (v_q->'owned') ? p_tier then", repl: '  if false then', want: /^WG-(REPLAY|ORDER) / },
  { name: 'the tier is not checked against its form', fn: VERB, find: "  if p_tier is null or p_tier !~ '^[a-z0-9_]{1,32}$' then", repl: '  if p_tier is null then', want: /^WG-FORGE / },
  { name: 'priced at Level 1, not the hero', fn: QUOTE, find: '  v_level := public.hr_level_of(p_user, p_slot);', repl: '  v_level := 1;', want: /^WG-(FORGE|BUY|RELOAD|HERO) / },
  { name: 'priced at the top hero, not the hero', fn: QUOTE, find: '  v_level := public.hr_level_of(p_user, p_slot);', repl: '  v_level := public.hr_faction_top_level(p_user);', want: /^WG-HERO / },
  { name: 'the next tier ignores what is owned', fn: QUOTE, find: '   where not exists (select 1 from public.hero_weapon_glows w where w.user_id = p_user and w.slot = p_slot and w.tier = c.tier)\n', repl: '   where true\n', want: /^WG-(BUY|RELOAD|ORDER) / },
  { name: 'a hero reads the account\'s glows', fn: QUOTE, find: '   where w.user_id = p_user and w.slot = p_slot;', repl: '   where w.user_id = p_user;', want: /^WG-HERO / },
  { name: 'the purse is never debited', fn: VERB, find: '  v_purse := public.hr_purse_move(v_uid, -v_price, 0);', repl: '  v_purse := public.hr_purse_move(v_uid, 0, 0);', want: /^WG-(BUY|GOLD) / },
  { name: 'no journal row', fn: VERB, find: "  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, purse, gold_kind, meta)\n  values (", repl: '  perform (', want: /^WG-BUY / },
  { name: 'the answer is not the envelope (rule 11)', fn: VERB, find: "  return public.hr_state_of(v_uid, p_slot)\n         || jsonb_build_object('charged'", repl: "  return jsonb_build_object('ok', true)\n         || jsonb_build_object('charged'", want: /^WG-BUY / },
  { name: 'the key is not read again under the lock', fn: VERB, find: "  -- A SECOND PRESS OF ONE KEY that waited on that lock answers the first one's decision (2027-04-19-key-under-lock.sql).\n  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);", repl: "  -- (cut)\n  v_r := null;", want: /^WG-KEY / },
  { name: 'a short purse keeps the key claimed', fn: VERB, find: '    delete from public.player_intents where user_id = v_uid and intent_id = p_idem;\n', repl: '', want: /^WG-GOLD / },
  { name: 'the buy does not bump the version', fn: VERB, find: "  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;\n  -- rule 11 (CLAUDE.md §6): the hero as the purchase left it", repl: "  perform 1;\n  -- rule 11 (CLAUDE.md §6): the hero as the purchase left it", want: /^WG-BUY / },
  { name: 'the tier bought is not shown', fn: VERB, find: '  insert into public.hero_weapon_glow_pick (user_id, slot, tier) values (v_uid, p_slot, p_tier)\n  on conflict (user_id, slot) do update set tier = excluded.tier, picked_at = now();\n  -- THE JOURNAL', repl: '  -- THE JOURNAL', want: /^WG-(BUY|RELOAD|ORDER) / },
  { name: 'the pick does not ask what is owned', fn: PICK, find: '  if p_tier is not null and not exists (select 1 from public.hero_weapon_glows w where w.user_id = v_uid and w.slot = p_slot and w.tier = p_tier) then', repl: '  if false then', want: /^WG-PICK / },
  { name: 'the pick of none writes nothing', fn: PICK, find: '      delete from public.hero_weapon_glow_pick where user_id = v_uid and slot = p_slot;', repl: '      perform 1;', want: /^WG-PICK / },
  { name: 'the same choice again bumps the version', fn: PICK, find: '  if v_cur is distinct from p_tier then', repl: '  if true then', want: /^WG-PICK / },
  { name: 'the pick does not bump the version', fn: PICK, find: '    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;', repl: '    perform 1;', want: /^WG-PICK / },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of MUTANTS) {
      const b = await bootReplay();
      const def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])) || '';
      const body = def.replace(/\r/g, '');
      if (body.split(m.find).length !== 2) { console.log('  HARNESS ' + m.name + ': ' + m.fn + ' has no single ' + JSON.stringify(m.find.slice(0, 80))); process.exitCode = 2; return; }
      await b.db.exec(body.replace(m.find, () => m.repl));
      let got;
      try { got = await run(b.db); } catch (e) { console.log('  HARNESS ' + m.name + ': ' + String(e && e.message).slice(0, 200)); process.exitCode = 2; return; }
      const hit = got.find((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || got[0] || 'every check held').slice(0, 170));
    }
    console.log(escaped ? 'weapon-glow-buy --mutate: ' + escaped + ' ESCAPED' : 'weapon-glow-buy --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const { db } = await bootReplay();
  const problems = await run(db);
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'weapon-glow-buy: ' + problems.length + ' FAILED'
    : `weapon-glow-buy: green (${Object.keys(ARMS).length} arms: the catalogue is the data and the twin the JS, anon refused, forged prices and tiers, the buy and its journal and envelope, replay, the key under the lock, reload, the hero's own Level, the pick, the purse, the order, the keys the database holds)`);
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
