#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/crowns-store.mjs — THE CROWNS BOOK AND STORE: CLOSED UNTIL THE SERVER OPENS IT, SPENT ONLY AT THE SERVER'S PRICE, JOURNALLED,
//   NEVER CREDITED, AND A LOOK BOUGHT IS EVERY HERO'S OF THE ACCOUNT
//   (1261-crown-store-catalogue.generated.sql, 1263-crowns-book.sql; lane/crowns-book, backend-architect, 2026-12-14;
//   docs/design/redesign/10-premium.md section 4; CLAUDE.md §1 and §6 rule 11).
//
//   node tests/crowns-store.mjs            the guard (every arm)
//   node tests/crowns-store.mjs --mutate   the proof: each SQL mutant planted in a live body (or one DDL statement) turns its own arm red
//
// mutant-anchors: none — every mutant is planted in a live function body read from the booted replay (pg_get_functiondef) or is one DDL
//   statement run in the booted replay; no tracked file is patched
// ci-step: db-replay-16 | Crowns book and store - closed until the server opens it, spent at the server's price, journalled, never credited (1261, 1263)
// ci-run: node tools/gen-crown-store.mjs --check
// ci-run: node tools/mutant-gate.mjs node tools/gen-crown-store.mjs --selftest
// ci-run: node tests/crowns-store.mjs
// ci-run: node tools/mutant-gate.mjs node tests/crowns-store.mjs --mutate
//
// THE MEASURE: the replayed chain (PGlite), the real verbs called as PostgREST calls them (the JWT subject set, `set role authenticated`).
// FIXTURES (rolled back with each arm): every store look an hr_outfits premium row (the wardrobe lane lands the real ones; a row already
// there is left as it is), Premium off (so only the account's door can own a store look), the `crowns` switch naming the accounts an arm
// opens it for, and a balance written straight into account_crowns (nothing on the chain credits a Crown: that is CS-JOURNAL's point).
//   CS-TWIN     the server's catalogue is the data: one row a store item of src/data/crown-store.js CROWN_STORE, in order, its kind, look
//               and price; the rule's per_day is CROWN_STORE_RULE.perDay
//   CS-SURFACE  anon may not buy; no client role holds a privilege on the book, the journal or the kept looks; the switch lands off; the
//               section `crowns` rides every hero's envelope (closed, 0, nothing owned, the store in shelf order, per_day, today 0)
//   CS-CLOSED   with the switch off, or naming another account, a funded press at the right price is crowns_closed carrying the envelope,
//               and nothing moves; the section says closed
//   CS-FORGE    a forged price (one under, over, 1, none, 0, negative, past the cap), a forged item (one the data does not name, a
//               capital, a quote, a colon, none, too long) and a forged slot move nothing: quote_changed carrying the server's price and
//               the envelope, bad_item, bad_quote, bad_slot, no_character; a malformed item reaches no rate gate and no key
//   CS-BUY      the right press spends exactly the price, writes one journal row (spend, the balance after, the item, the key, the slot),
//               one kept look tied to it, claims the key and answers the envelope (rule 11) at the hero's next version, carrying the look
//               and the balance
//   CS-ACCOUNT  the look is every hero's of the account (one made before the buy, one after), none of another account's; the other hero
//               wears it through hr_outfit_set and a reload shows it worn and owned; with Premium off nobody owned it before
//   CS-REPLAY   the same key answers replayed and spends nothing; a new key for a kept look is owned (with the envelope); one key for
//               another item is intent_mismatch
//   CS-KEY      a second press of one key that waited on the lock (the body with its first key read cut out) answers the first one's
//               decision and spends nothing
//   CS-SHORT    one Crown short is short_crowns (price and balance), nothing moved and the key free, so the same key buys once funded
//   CS-DAY      per_day buys a UTC day, then crowns_daily_cap; another account's buys and yesterday's spends do not count
//   CS-MISSING  a store look with no outfit row, a free row, a bundle row or a faction look is not on offer: catalogue_missing with the
//               envelope, nothing moved, and the section's store leaves it out; the table refuses a premium bundle row and a premium
//               faction look (the store sells premium rows only and trusts those CHECKs)
//   CS-JOURNAL  the journal refuses an UPDATE, a DELETE, a TRUNCATE and a row that raises a balance; the book's balance is its journal's
//               last; no function in any schema names the book, the journal or a kept look (schema or none, any case, a quoted
//               literal, its source or a SQL-standard body) but hr_crown_store_buy, hr_crowns_view, hr_outfit_owned,
//               hr_crowns_journal_frozen and the paid shop's two readers of a kept look (2141: hr_shop_offers does not sell one
//               again, hr_shop_recompute leaves it on a hero after a refund), and of those only hr_crown_store_buy writes one (insert, update, delete, merge or truncate,
//               schema or none, or any dynamic EXECUTE) (S-115 C-1)
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// TRUE CONCURRENCY: PGlite is one backend. Two presses racing on the hero's lock are played as what the second runs after the lock
// (CS-KEY, the house pattern of tests/key-under-lock.mjs); two heroes of one account pressing at once serialise on the book's row
// (account_crowns FOR UPDATE), which a real Postgres proves and this file does not: removing the FOR UPDATE is not a mutant here.
// A NAME BUILT AT RUN TIME: CS-JOURNAL's door scan reads function text. A NEW function whose dynamic statement assembles a table's name
// from pieces, or reads it from a catalogue, names none of the three and escapes it (one of the four doing so is caught: any EXECUTE in
// them is a write); Security's review of the migration that adds it is the line there.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { bootReplay, ROOT } from './schema-replay.mjs';

const mod = (f) => import(pathToFileURL(join(ROOT, f)).href);
const { CROWN_STORE, CROWN_STORE_RULE, CROWN_PRICE_MAX } = await mod('src/data/crown-store.js');
const { hasVersion } = await mod('src/data/hunt-outfits.js');

const A = '000000c0-0000-4000-a000-0000000c4001';
const B = '000000c0-0000-4000-a000-0000000c4002';
const VERB = 'public.hr_crown_store_buy(integer,text,bigint,uuid)';
const VIEW = 'public.hr_crowns_view(uuid,integer)';
const OFFERS = 'public.hr_crown_store_offers()';
const OWNED = 'public.hr_outfit_owned(uuid,integer)';
const PER_DAY = CROWN_STORE_RULE.perDay;
const FUND = 1000000;
/* FIRST: the first store look a fresh hero (a tank: sword and shield) has a version for, so CS-ACCOUNT's other hero can wear it
   (1265-outfit-versions.sql refuses no_version for any other role); SECOND: the next one in shelf order */
const FIRST = CROWN_STORE.find((r) => hasVersion(r.look, 'tank'));
const SECOND = CROWN_STORE.find((r) => r !== FIRST);
const idem = () => crypto.randomUUID();
const q = async (db, sql, params) => (await db.query(sql, params)).rows;
const one = async (db, sql, params) => { const r = await q(db, sql, params); return r[0] ? Object.values(r[0])[0] : undefined; };

/* As PostgREST calls it: the JWT subject set, `set role <role>`, inside a savepoint so a refusal by the database (a permission, a key)
   leaves the arm's transaction usable. A thrown error answers { thrown }. `keepGate` leaves the rate counters as they are. */
async function as(db, uid, sql, params, role = 'authenticated', keepGate = false) {
  if (!keepGate) await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role })]);
  await db.query('savepoint cs_as');
  await db.exec('set role ' + role);
  try { const r = (await db.query(sql, params)).rows[0]; await db.exec('reset role'); await db.query('release savepoint cs_as'); return r ? Object.values(r)[0] : undefined; }
  catch (e) { await db.query('rollback to savepoint cs_as'); await db.exec('reset role'); return { thrown: String(e.message).split('\n')[0] }; }
  finally { await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
}
const buy = (db, uid, slot, item, price, key = idem(), role = 'authenticated') =>
  as(db, uid, 'select public.hr_crown_store_buy($1, $2, $3::bigint, $4::uuid)', [slot, item, price === null ? null : String(price), key], role);
const load = (db, uid, slot) => as(db, uid, 'select public.hr_load($1)', [slot]);
const wear = (db, uid, slot, look) => as(db, uid, "select public.hr_outfit_set($1, $2, '{}'::jsonb, $3::uuid)", [slot, look, idem()]);
const owned = async (db, uid, slot) => (await one(db, 'select public.hr_outfit_owned($1::uuid, $2)', [uid, slot])) || [];
const view = (db, uid, slot = 0) => one(db, 'select public.hr_crowns_view($1::uuid, $2)', [uid, slot]);
const version = async (db, uid, slot) => Number(await one(db, 'select version from public.player_state where user_id = $1 and slot = $2', [uid, slot]));
const balance = async (db, uid) => Number(await one(db, 'select coalesce((select balance from public.account_crowns where user_id = $1), 0)::text', [uid]));
const fund = (db, uid, n) => db.query('insert into public.account_crowns (user_id, balance) values ($1, $2) on conflict (user_id) do update set balance = excluded.balance', [uid, n]);
const openFor = (db, uids) => db.query("update public.hr_feature_switches set scope = 'accounts', accounts = $1::uuid[] where switch_id = 'crowns'", ['{' + uids.join(',') + '}']);
const closeAll = (db) => db.query("update public.hr_feature_switches set scope = 'off', accounts = '{}' where switch_id = 'crowns'");
/* what a press may move: the book, the journal, the kept looks, the store keys, the rate gate (for the shape check) */
const moved = async (db, uid) => JSON.stringify({
  balance: await balance(db, uid),
  journal: await one(db, 'select count(*)::int from public.crowns_journal where user_id = $1', [uid]),
  looks: await one(db, "select coalesce(string_agg(look, ',' order by look), '') from public.account_looks where user_id = $1", [uid]),
  keys: await one(db, "select count(*)::int from public.player_intents where user_id = $1 and intent like 'crown\\_store:%'", [uid]),
});

/* A hero made through the real verb and named (a FIXTURE row: hr_load lets a hero into the world only with a claimed name) */
async function hero(db, uid, slot) {
  const v = await as(db, uid, 'select public.hr_create_character($1)', [slot]);
  if (!v || v.ok !== true) throw new Error('HARNESS: hr_create_character(' + slot + ') answered ' + JSON.stringify(v).slice(0, 200));
  const name = 'Crown' + uid.slice(-2) + 'abcdef'[slot];
  await db.query('insert into public.character_names (user_id, slot, name, canonical) values ($1, $2, $3, public.hr_canon_display_name($3))', [uid, slot, name]);
  await db.query('update public.player_state set premium_until = null where user_id = $1 and slot = $2', [uid, slot]);
}
/* An account: hero 0 made through the real verb, Premium off */
async function account(db, uid) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'crowns-store test') on conflict (user_id) do nothing", [uid]);
  await hero(db, uid, 0);
}
/* The world the store sells into: every store look a premium outfit row (sort past the shipped rows), Premium off for everyone */
async function looks(db) {
  await db.query("insert into public.hr_outfits (outfit_id, premium, regions, sort) select c.look, true, '{}', 9000 + c.ordinal from public.hr_crown_store_items c on conflict (outfit_id) do nothing");
  await db.query("update public.hr_flags set enabled = false where key = 'beta_premium'");
}
/* An open, funded account A with its looks on offer */
async function ready(db, uids = [A]) {
  await looks(db);
  for (const u of uids) { await account(db, u); await fund(db, u, FUND); }
  await openFor(db, uids);
}
async function inTx(db, fn) {
  await db.exec('begin');
  try { return await fn(); } finally { await db.exec('rollback'); }
}
const bought = async (db, uid, row, slot = 0) => {
  const v = await buy(db, uid, slot, row.item, row.crowns);
  if (!v || v.ok !== true) throw new Error('CONTROL: a right press for ' + row.item + ' answered ' + JSON.stringify(v && (v.error || v.thrown)));
  return v;
};

const ARMS = {
  'CS-TWIN': async (db) => {
    const p = [];
    const rows = await q(db, 'select item, kind, look, crowns::int as crowns, ordinal from public.hr_crown_store_items order by ordinal');
    const want = CROWN_STORE.map((r, n) => ({ item: r.item, kind: r.kind, look: r.look, crowns: r.crowns, ordinal: n }));
    if (JSON.stringify(rows) !== JSON.stringify(want)) p.push(`CS-TWIN the server holds ${JSON.stringify(rows).slice(0, 300)}, the data ${JSON.stringify(want).slice(0, 300)}`);
    const per = await one(db, 'select per_day from public.hr_crown_store_rule');
    if (per !== PER_DAY) p.push(`CS-TWIN the rule's per_day is ${per}, the data ${PER_DAY}`);
    return p;
  },

  'CS-SURFACE': async (db) => inTx(db, async () => {
    const p = [];
    const sw = await q(db, "select scope from public.hr_feature_switches where switch_id = 'crowns'");
    if (sw.length !== 1 || sw[0].scope !== 'off') p.push('CS-SURFACE the crowns switch lands ' + JSON.stringify(sw) + ', want one row, off');
    for (const t of ['account_crowns', 'crowns_journal', 'account_looks']) {
      for (const role of ['anon', 'authenticated', 'service_role']) {
        const held = await one(db, `select has_table_privilege($1, 'public.${t}', 'select,insert,update,delete,truncate')`, [role]);
        if (held) p.push(`CS-SURFACE ${role} holds a privilege on ${t}`);
      }
    }
    await looks(db);
    await account(db, A);
    const anon = await buy(db, A, 0, FIRST.item, FIRST.crowns, idem(), 'anon');
    if (!anon || !anon.thrown || !/permission denied/.test(anon.thrown)) p.push('CS-SURFACE anon ran the buy and got ' + JSON.stringify(anon).slice(0, 160));
    await hero(db, A, 1);
    for (const s of [0, 1]) {
      const env = await load(db, A, s);
      const c = env && env.crowns;
      const store = CROWN_STORE.map((r) => ({ item: r.item, kind: r.kind, look: r.look, crowns: r.crowns }));
      if (!env || env.ok !== true || !c || c.open !== false || c.balance !== 0 || c.version !== 0 || JSON.stringify(c.owned) !== '[]'
          || JSON.stringify(c.store) !== JSON.stringify(store) || c.per_day !== PER_DAY || c.today !== 0) {
        p.push(`CS-SURFACE hero ${s}'s envelope carries crowns ` + JSON.stringify(c).slice(0, 300)); }
    }
    return p;
  }),

  'CS-CLOSED': async (db) => inTx(db, async () => {
    const p = [];
    await ready(db);
    await account(db, B);
    for (const [name, set] of [['off', () => closeAll(db)], ['naming another account', () => openFor(db, [B])]]) {
      await set();
      const before = await moved(db, A);
      const v = await buy(db, A, 0, FIRST.item, FIRST.crowns);
      if (!v || v.error !== 'crowns_closed' || !v.crowns || v.crowns.open !== false || typeof v.version !== 'number') {
        p.push(`CS-CLOSED the switch ${name}: the press answered ${JSON.stringify(v && (v.error || v.ok || v.thrown))} open ${v && v.crowns && v.crowns.open}`); }
      if (await moved(db, A) !== before) p.push(`CS-CLOSED the switch ${name}: the press moved ${before} -> ${await moved(db, A)}`);
      const s = await view(db, A);
      if (!s || s.open !== false) p.push(`CS-CLOSED the switch ${name}: the section says open ${s && s.open}`);
    }
    return p;
  }),

  'CS-FORGE': async (db) => inTx(db, async () => {
    const p = [];
    await ready(db);
    const price = FIRST.crowns;
    const before = await moved(db, A);
    for (const [name, slot, item, sent, code] of [
      ['one under', 0, FIRST.item, price - 1, 'quote_changed'], ['one over', 0, FIRST.item, price + 1, 'quote_changed'],
      ['1 Crown', 0, FIRST.item, 1, 'quote_changed'], ['no price', 0, FIRST.item, null, 'bad_quote'], ['0 Crowns', 0, FIRST.item, 0, 'bad_quote'],
      ['a negative price', 0, FIRST.item, -price, 'bad_quote'], ['past the cap', 0, FIRST.item, CROWN_PRICE_MAX + 1, 'bad_quote'],
      ['an item the data does not name', 0, 'look_golden_crown', price, 'bad_item'],
      ['a capital', 0, FIRST.item.toUpperCase(), price, 'bad_item'], ['a quote', 0, FIRST.item + "'", price, 'bad_item'],
      ['a colon', 0, FIRST.item + ':1', price, 'bad_item'], ['no item', 0, null, price, 'bad_item'], ['too long', 0, 'look_' + 'x'.repeat(40), price, 'bad_item'],
      ['a slot past the last', 6, FIRST.item, price, 'bad_slot'], ['a hero not made', 3, FIRST.item, price, 'no_character']]) {
      const v = await buy(db, A, slot, item, sent);
      if (!v || v.ok !== false || v.error !== code) { p.push(`CS-FORGE ${name} answered ${JSON.stringify(v && (v.error || v.ok || v.thrown))}, want ${code}`); continue; }
      if (code === 'quote_changed' && (!v.detail || v.detail.price !== price || !v.crowns || typeof v.version !== 'number')) {
        p.push(`CS-FORGE ${name}: quote_changed did not carry the server's price and the envelope (${JSON.stringify(v.detail)})`); }
      /* a malformed item is refused before the rate gate and any key: no client text reaches the key, the journal or the gate */
      if (code === 'bad_item' && item !== 'look_golden_crown') {
        const gate = await one(db, 'select count(*)::int from public.hr_rate_counters where user_id = $1', [A]);
        if (gate !== 0) p.push(`CS-FORGE ${name}: a malformed item reached the rate gate (${gate} counter rows)`);
      }
    }
    if (await moved(db, A) !== before) p.push('CS-FORGE a forged press moved ' + before + ' -> ' + await moved(db, A));
    return p;
  }),

  'CS-BUY': async (db) => inTx(db, async () => {
    const p = [];
    await ready(db);
    const ver = await version(db, A, 0);
    const key = idem();
    const v = await buy(db, A, 0, FIRST.item, FIRST.crowns, key);
    if (!v || v.ok !== true) { p.push('CS-BUY the right press answered ' + JSON.stringify(v && (v.error || v.thrown))); return p; }
    const c = v.crowns;
    if (!v.state || v.version !== ver + 1 || !c || JSON.stringify(c.owned) !== JSON.stringify([FIRST.look]) || c.balance !== FUND - FIRST.crowns
        || c.version !== 1 || c.today !== 1 || !v.charged || v.charged.item !== FIRST.item || v.charged.look !== FIRST.look
        || v.charged.crowns !== FIRST.crowns || v.charged.balance !== FUND - FIRST.crowns) {
      p.push(`CS-BUY the answer is not the envelope with the look (version ${v.version} want ${ver + 1}, crowns ${JSON.stringify(c)}, charged ${JSON.stringify(v.charged)})`); }
    if (await balance(db, A) !== FUND - FIRST.crowns) p.push(`CS-BUY the book holds ${await balance(db, A)}, want ${FUND - FIRST.crowns}`);
    const j = await q(db, 'select id::text as id, slot, kind, delta::int as delta, balance::int as balance, ref, idem::text as idem from public.crowns_journal where user_id = $1', [A]);
    if (j.length !== 1 || j[0].slot !== 0 || j[0].kind !== 'spend' || j[0].delta !== -FIRST.crowns || j[0].balance !== FUND - FIRST.crowns
        || j[0].ref !== FIRST.item || j[0].idem !== key) p.push('CS-BUY the journal reads ' + JSON.stringify(j));
    const l = await q(db, 'select look, item, crowns::int as crowns, slot, journal_id::text as journal_id from public.account_looks where user_id = $1', [A]);
    if (l.length !== 1 || l[0].look !== FIRST.look || l[0].item !== FIRST.item || l[0].crowns !== FIRST.crowns || l[0].slot !== 0 || !j[0] || l[0].journal_id !== j[0].id) {
      p.push('CS-BUY the kept looks read ' + JSON.stringify(l)); }
    const k = await q(db, 'select intent, result from public.player_intents where user_id = $1 and intent_id = $2', [A, key]);
    if (k.length !== 1 || k[0].intent !== `crown_store:${FIRST.item}:${FIRST.crowns}` || !k[0].result || k[0].result.ok !== true) p.push('CS-BUY the key reads ' + JSON.stringify(k));
    return p;
  }),

  'CS-ACCOUNT': async (db) => inTx(db, async () => {
    const p = [];
    await ready(db, [A, B]);
    await hero(db, A, 1);
    for (const s of [0, 1]) if ((await owned(db, A, s)).includes(FIRST.look)) p.push(`CS-ACCOUNT CONTROL: hero ${s} owns ${FIRST.look} before the buy (Premium is off)`);
    await bought(db, A, FIRST, 0);
    await hero(db, A, 2);
    for (const s of [0, 1, 2]) if (!(await owned(db, A, s)).includes(FIRST.look)) p.push(`CS-ACCOUNT hero ${s} of the account does not own the look it bought`);
    if ((await owned(db, B, 0)).includes(FIRST.look)) p.push('CS-ACCOUNT another account owns the look this one bought');
    const sb = await view(db, B);
    if (!sb || JSON.stringify(sb.owned) !== '[]') p.push('CS-ACCOUNT another account\'s section lists ' + JSON.stringify(sb && sb.owned));
    const w = await wear(db, A, 1, FIRST.look);
    if (!w || w.ok !== true || !w.outfit || w.outfit.worn !== FIRST.look) p.push('CS-ACCOUNT the other hero could not wear the kept look: ' + JSON.stringify(w && (w.error || w.thrown || w.outfit)));
    const env = await load(db, A, 1);
    if (!env || !env.outfit || env.outfit.worn !== FIRST.look || !env.outfit.owned.includes(FIRST.look) || !env.crowns
        || JSON.stringify(env.crowns.owned) !== JSON.stringify([FIRST.look])) {
      p.push('CS-ACCOUNT the other hero\'s reload reads outfit ' + JSON.stringify(env && env.outfit) + ' crowns ' + JSON.stringify(env && env.crowns && env.crowns.owned)); }
    const wb = await wear(db, B, 0, FIRST.look);
    if (!wb || wb.error !== 'not_owned') p.push('CS-ACCOUNT another account wore the look: ' + JSON.stringify(wb && (wb.error || wb.ok || wb.thrown)));
    return p;
  }),

  'CS-REPLAY': async (db) => inTx(db, async () => {
    const p = [];
    await ready(db);
    const key = idem();
    const a = await buy(db, A, 0, FIRST.item, FIRST.crowns, key);
    if (!a || a.ok !== true) { p.push('CS-REPLAY CONTROL: the first press answered ' + JSON.stringify(a && (a.error || a.thrown))); return p; }
    const before = await moved(db, A);
    const b = await buy(db, A, 0, FIRST.item, FIRST.crowns, key);
    if (!b || b.ok !== true || b.replayed !== true || !b.crowns || b.crowns.owned.length !== 1) p.push('CS-REPLAY the same key answered ' + JSON.stringify(b && (b.error || b.thrown || b.replayed)));
    const c = await buy(db, A, 0, FIRST.item, FIRST.crowns);
    if (!c || c.error !== 'owned' || !c.crowns) p.push('CS-REPLAY a new key for the kept look answered ' + JSON.stringify(c && (c.error || c.ok || c.thrown)));
    const d = await buy(db, A, 0, SECOND.item, SECOND.crowns, key);
    if (!d || d.error !== 'intent_mismatch') p.push('CS-REPLAY one key for another item answered ' + JSON.stringify(d && (d.error || d.ok || d.thrown)));
    if (await moved(db, A) !== before) p.push('CS-REPLAY a replay moved ' + before + ' -> ' + await moved(db, A));
    return p;
  }),

  /* The second press after the lock: the live body with its key read BEFORE the lock cut out (that read ran before the first press
     committed and saw nothing), installed as a throwaway function inside the arm's transaction, called on the first press's key. */
  'CS-KEY': async (db) => inTx(db, async () => {
    const p = [];
    await ready(db);
    const key = idem();
    const a = await buy(db, A, 0, FIRST.item, FIRST.crowns, key);
    if (!a || a.ok !== true) { p.push('CS-KEY CONTROL: the first press answered ' + JSON.stringify(a && (a.error || a.thrown))); return p; }
    const def = (await one(db, `select pg_get_functiondef('${VERB}'::regprocedure)`)).replace(/\r/g, '');
    const first = def.indexOf('  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);');
    const gate = def.indexOf("  if not public.hr_rpc_gate('outfit')");
    if (first < 0 || gate < first) throw new Error('HARNESS: hr_crown_store_buy has no key read before its gate');
    const waited = def.slice(0, first) + def.slice(gate);
    await db.exec(waited.replace('FUNCTION public.hr_crown_store_buy(', 'FUNCTION public.hr_crown_store_buy_waited(')
      + ';\ngrant execute on function public.hr_crown_store_buy_waited(integer, text, bigint, uuid) to authenticated;');
    const before = await moved(db, A);
    const b = await as(db, A, 'select public.hr_crown_store_buy_waited($1, $2, $3::bigint, $4::uuid)', [0, FIRST.item, String(FIRST.crowns), key]);
    if (!b || b.ok !== true || b.replayed !== true) p.push('CS-KEY the press that waited answered ' + JSON.stringify(b && (b.error || b.thrown || b.ok)));
    if (await moved(db, A) !== before) p.push('CS-KEY the press that waited moved ' + before + ' -> ' + await moved(db, A));
    return p;
  }),

  'CS-SHORT': async (db) => inTx(db, async () => {
    const p = [];
    await ready(db);
    await fund(db, A, FIRST.crowns - 1);
    const key = idem();
    const before = await moved(db, A);
    const v = await buy(db, A, 0, FIRST.item, FIRST.crowns, key);
    if (!v || v.error !== 'short_crowns' || !v.detail || v.detail.price !== FIRST.crowns || v.detail.balance !== FIRST.crowns - 1 || !v.crowns) {
      p.push('CS-SHORT one Crown short answered ' + JSON.stringify(v && (v.error || v.ok || v.thrown)) + ' ' + JSON.stringify(v && v.detail)); }
    if (await moved(db, A) !== before) p.push('CS-SHORT one Crown short moved ' + before + ' -> ' + await moved(db, A));
    await db.query('delete from public.account_crowns where user_id = $1', [A]);
    const none = await buy(db, A, 0, FIRST.item, FIRST.crowns, key);
    if (!none || none.error !== 'short_crowns' || !none.detail || none.detail.balance !== 0) p.push('CS-SHORT an account with no book answered ' + JSON.stringify(none && (none.error || none.ok || none.thrown)));
    if (await one(db, 'select count(*)::int from public.account_crowns where user_id = $1', [A]) !== 0) p.push('CS-SHORT a refused press made a book row');
    await fund(db, A, FIRST.crowns);
    const w = await buy(db, A, 0, FIRST.item, FIRST.crowns, key);
    if (!w || w.ok !== true || w.replayed === true || await balance(db, A) !== 0) p.push('CS-SHORT the same key with the Crowns there answered ' + JSON.stringify(w && (w.error || w.replayed || w.thrown)) + ', balance ' + await balance(db, A));
    return p;
  }),

  'CS-DAY': async (db) => inTx(db, async () => {
    const p = [];
    await ready(db, [A, B]);
    /* another account's buys today, and this account's spends yesterday (journal rows dated a day back: an insert, the one write the
       journal takes), count for nothing here */
    for (const r of CROWN_STORE.slice(0, 3)) await bought(db, B, r);
    for (let n = 0; n < PER_DAY; n++) {
      await db.query("insert into public.crowns_journal (user_id, slot, kind, delta, balance, ref, idem, at) values ($1, 0, 'spend', -1, $2, 'look_yesterday', gen_random_uuid(), public.hr_utc_day_start(now()) - interval '1 hour')", [A, FUND]);
    }
    for (let n = 0; n < PER_DAY; n++) {
      const r = CROWN_STORE[n];
      const v = await buy(db, A, 0, r.item, r.crowns);
      if (!v || v.ok !== true) { p.push(`CS-DAY buy ${n + 1} of ${PER_DAY} a day answered ${JSON.stringify(v && (v.error || v.thrown))} ${JSON.stringify(v && v.detail)}`); return p; }
    }
    const before = await moved(db, A);
    const r = CROWN_STORE[PER_DAY];
    const v = await buy(db, A, 0, r.item, r.crowns);
    if (!v || v.error !== 'crowns_daily_cap' || !v.detail || v.detail.per_day !== PER_DAY || v.detail.today !== PER_DAY || !v.crowns || v.crowns.today !== PER_DAY) {
      p.push('CS-DAY buy ' + (PER_DAY + 1) + ' of the day answered ' + JSON.stringify(v && (v.error || v.ok || v.thrown)) + ' ' + JSON.stringify(v && v.detail)); }
    if (await moved(db, A) !== before) p.push('CS-DAY the capped press moved ' + before + ' -> ' + await moved(db, A));
    return p;
  }),

  'CS-MISSING': async (db) => inTx(db, async () => {
    const p = [];
    await ready(db);
    const [none, free, bundle, faction] = CROWN_STORE.slice(0, 4);
    await db.query('delete from public.hr_outfits where outfit_id = $1', [none.look]);
    // The store sells premium rows only: the TABLE keeps a bundle's look and a faction look off them (the CHECKs 1263 §0 pins).
    for (const [name, sql] of [['a premium bundle row', "update public.hr_outfits set premium = true, bundle = 'crowns_probe_bundle' where outfit_id = $1"],
                               ['a premium faction look', "update public.hr_outfits set premium = true, pieces = '{flamebearer}' where outfit_id = $1"]]) {
      await db.query('savepoint cs_m');
      try { await db.query(sql, [bundle.look]); p.push(`CS-MISSING the table took ${name}: the store would sell it`); }
      catch (e) { if (!/check constraint/.test(String(e.message))) p.push(`CS-MISSING ${name} was refused for another reason: ${String(e.message).split('\n')[0]}`); }
      await db.query('rollback to savepoint cs_m');
    }
    await db.query('update public.hr_outfits set premium = false where outfit_id = $1', [free.look]);
    await db.query("update public.hr_outfits set premium = false, bundle = 'crowns_probe_bundle' where outfit_id = $1", [bundle.look]);
    await db.query("update public.hr_outfits set premium = false, pieces = '{flamebearer}' where outfit_id = $1", [faction.look]);
    const before = await moved(db, A);
    for (const [name, r] of [['no outfit row', none], ['a free row', free], ['a bundle row', bundle], ['a faction look', faction]]) {
      const v = await buy(db, A, 0, r.item, r.crowns);
      if (!v || v.error !== 'catalogue_missing' || !v.crowns) p.push(`CS-MISSING ${name} answered ${JSON.stringify(v && (v.error || v.ok || v.thrown))}`);
    }
    if (await moved(db, A) !== before) p.push('CS-MISSING a look not on offer moved ' + before + ' -> ' + await moved(db, A));
    const s = await view(db, A);
    const items = s && Array.isArray(s.store) ? s.store.map((x) => x.item) : null;
    const want = CROWN_STORE.slice(4).map((r) => r.item);
    if (JSON.stringify(items) !== JSON.stringify(want)) p.push('CS-MISSING the section offers ' + JSON.stringify(items) + ', want the 4 left out');
    return p;
  }),

  'CS-JOURNAL': async (db) => inTx(db, async () => {
    const p = [];
    await ready(db);
    await bought(db, A, FIRST);
    await bought(db, A, SECOND);
    const refused = async (name, sql, re) => {
      await db.query('savepoint cs_j');
      try { await db.query(sql, sql.includes('$1') ? [A] : []); p.push(`CS-JOURNAL the journal took ${name}`); }
      catch (e) { if (!re.test(String(e.message))) p.push(`CS-JOURNAL ${name} was refused for another reason: ${String(e.message).split('\n')[0]}`); }
      await db.query('rollback to savepoint cs_j');
    };
    await refused('an UPDATE', 'update public.crowns_journal set delta = -1 where user_id = $1', /append-only/);
    await refused('a DELETE', 'delete from public.crowns_journal where user_id = $1', /append-only/);
    await refused('a TRUNCATE', 'truncate public.crowns_journal cascade', /append-only/);
    await refused('a row that raises a balance', "insert into public.crowns_journal (user_id, slot, kind, delta, balance, ref, idem) values ($1, 0, 'spend', 500, 500, 'look_grave_warden', gen_random_uuid())", /crowns_journal_movement/);
    await refused('a credit row', "insert into public.crowns_journal (user_id, slot, kind, delta, balance, ref, idem) values ($1, 0, 'credit', 500, 500, 'steam', gen_random_uuid())", /crowns_journal_movement/);
    const last = Number(await one(db, 'select balance from public.crowns_journal where user_id = $1 order by id desc limit 1', [A]));
    const sum = Number(await one(db, 'select sum(delta) from public.crowns_journal where user_id = $1', [A]));
    if (last !== await balance(db, A) || FUND + sum !== await balance(db, A)) p.push(`CS-JOURNAL the book holds ${await balance(db, A)}, its journal's last balance ${last}, the fund plus its movements ${FUND + sum}`);
    /* no other door (S-115 C-1): every function in every schema whose body (its source, or a SQL-standard body, which has none) names
       the book, the journal or a kept look, with its schema or without, in any case, or as a quoted literal (a dynamic statement's
       'account_crowns'), is one of the six that must; of those only hr_crown_store_buy writes one: an insert, update, delete, merge or
       truncate of it (schema or none), or any dynamic statement (EXECUTE), whose target the text does not show */
    const namers = await q(db, `select n.nspname || '.' || p.proname as fn, b.body from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      cross join lateral (select coalesce(p.prosrc, '') || E'\\n' || coalesce(pg_get_function_sqlbody(p.oid), '') as body) b
      where b.body ~* '\\m(account_crowns|crowns_journal|account_looks)\\M'`);
    const BOOK = `(?:(?:"[^"]*"|\\w+)\\s*\\.\\s*)?"?(?:account_crowns|crowns_journal|account_looks)\\b`;
    const WRITE = new RegExp(`\\b(?:insert\\s+into|update|delete\\s+from|merge\\s+into|truncate(?:\\s+table)?(?:\\s+[^;]*?,)?)\\s+(?:only\\s+)?${BOOK}|\\bexecute\\b`, 'i');
    const named = namers.map((r) => r.fn).sort();
    const want = ['public.hr_crown_store_buy', 'public.hr_crowns_journal_frozen', 'public.hr_crowns_view', 'public.hr_outfit_owned', 'public.hr_shop_offers', 'public.hr_shop_recompute'];
    if (JSON.stringify(named) !== JSON.stringify(want)) p.push('CS-JOURNAL the functions that name the book are ' + JSON.stringify(named) + ', want exactly ' + JSON.stringify(want));
    const writers = namers.filter((r) => WRITE.test(r.body)).map((r) => r.fn).sort();
    if (JSON.stringify(writers) !== JSON.stringify(['public.hr_crown_store_buy'])) p.push('CS-JOURNAL the functions that write the book are ' + JSON.stringify(writers) + ', want only public.hr_crown_store_buy');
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

/* SQL mutants, planted in the booted replay: the body as it landed, one change (fn, find, repl), or one DDL statement (ddl).
   `want`: the arm that must turn red. */
const MUTANTS = [
  { name: 'the door is not asked', fn: VERB, find: "  if not public.hr_feature_on('crowns', v_uid) then", repl: '  if false then', want: /^CS-CLOSED / },
  { name: 'the price is not compared', fn: VERB, find: '  if v_o.crowns <> p_price_seen then', repl: '  if false then', want: /^CS-FORGE / },
  { name: 'the item is not checked against its form', fn: VERB, find: "  if p_item is null or p_item !~ '^[a-z0-9_]{1,40}$' then", repl: '  if p_item is null then', want: /^CS-FORGE / },
  { name: 'the price is not checked against its bounds', fn: VERB, find: '  if p_price_seen is null or p_price_seen < 1 or p_price_seen > 100000 then', repl: '  if p_price_seen is null then', want: /^CS-FORGE / },
  { name: 'what the account keeps is not asked', fn: VERB, find: '  if exists (select 1 from public.account_looks l where l.user_id = v_uid and l.look = v_o.look) then', repl: '  if false then', want: /^CS-REPLAY / },
  { name: 'the day is not counted', fn: VERB, find: '  if v_per is null or v_today >= v_per then', repl: '  if false then', want: /^CS-DAY / },
  { name: 'the day counts every account', fn: VERB, find: "   where j.user_id = v_uid and j.kind = 'spend' and j.at >= public.hr_utc_day_start(now());", repl: "   where j.kind = 'spend' and j.at >= public.hr_utc_day_start(now());", want: /^CS-DAY / },
  { name: 'the day counts every day', fn: VERB, find: "   where j.user_id = v_uid and j.kind = 'spend' and j.at >= public.hr_utc_day_start(now());", repl: "   where j.user_id = v_uid and j.kind = 'spend';", want: /^CS-DAY / },
  { name: 'the balance is never debited', fn: VERB, find: '  update public.account_crowns set balance = balance - v_o.crowns,', repl: '  update public.account_crowns set balance = balance,', want: /^CS-(BUY|JOURNAL) / },
  { name: 'the balance may fall under the price', fn: VERB, find: '   where user_id = v_uid and balance >= v_o.crowns\n', repl: '   where user_id = v_uid\n', want: /^CS-SHORT / },
  { name: 'the journal writes the balance before', fn: VERB, find: "  values (v_uid, p_slot, 'spend', -v_o.crowns, v_after, p_item, p_idem)", repl: "  values (v_uid, p_slot, 'spend', -v_o.crowns, v_bal, p_item, p_idem)", want: /^CS-(BUY|JOURNAL) / },
  { name: 'no kept look', fn: VERB, find: '  insert into public.account_looks (user_id, look, item, crowns, slot, journal_id)\n  values (v_uid, v_o.look, p_item, v_o.crowns, p_slot, v_jid);\n', repl: '', want: /^CS-(BUY|ACCOUNT) / },
  { name: 'the answer is not the envelope (rule 11)', fn: VERB, find: "  return public.hr_state_of(v_uid, p_slot)\n         || jsonb_build_object('charged'", repl: "  return jsonb_build_object('ok', true)\n         || jsonb_build_object('charged'", want: /^CS-BUY / },
  { name: 'the key is not read again under the lock', fn: VERB, find: "  -- A SECOND PRESS OF ONE KEY that waited on that lock answers the first one's decision (2027-04-19-key-under-lock.sql).\n  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);", repl: "  -- (cut)\n  v_r := null;", want: /^CS-KEY / },
  { name: 'a short balance keeps the key claimed', fn: VERB, find: '    delete from public.player_intents where user_id = v_uid and intent_id = p_idem;\n', repl: '', want: /^CS-SHORT / },
  { name: 'the buy does not bump the version', fn: VERB, find: "  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;\n  -- rule 11", repl: "  perform 1;\n  -- rule 11", want: /^CS-BUY / },
  { name: 'the account door is shut', fn: OWNED, find: '           where o.outfit_id = any (v_kept)\n              or case', repl: '           where case', want: /^CS-ACCOUNT / },
  { name: 'every account\'s looks are kept', fn: OWNED, find: '    from public.account_looks a where a.user_id = p_user;', repl: '    from public.account_looks a;', want: /^CS-ACCOUNT / },
  { name: 'a free outfit row is on offer', fn: OFFERS, find: '     where o.premium\n', repl: '     where true\n', want: /^CS-MISSING / },
  { name: 'a bundle\'s look may be premium', ddl: 'alter table public.hr_outfits drop constraint hr_outfits_bundle_shape', want: /^CS-MISSING / },
  { name: 'a faction look may be premium', ddl: 'alter table public.hr_outfits drop constraint hr_outfits_pieces_shape', want: /^CS-MISSING / },
  { name: 'the section says open whatever the switch', fn: VIEW, find: "    'open', public.hr_feature_on('crowns', p_user),", repl: "    'open', true,", want: /^CS-(SURFACE|CLOSED) / },
  { name: 'the section lists every account\'s looks', fn: VIEW, find: 'from public.account_looks a where a.user_id = p_user)', repl: 'from public.account_looks a)', want: /^CS-ACCOUNT / },
  { name: 'the section offers the whole catalogue', fn: VIEW, find: '                         from public.hr_crown_store_offers() s)', repl: '                         from public.hr_crown_store_items s)', want: /^CS-MISSING / },
  { name: 'the journal\'s append-only trigger is dropped', ddl: 'drop trigger hr_crowns_journal_frozen on public.crowns_journal', want: /^CS-JOURNAL / },
  { name: 'the journal admits a credit', ddl: 'alter table public.crowns_journal drop constraint crowns_journal_movement', want: /^CS-JOURNAL / },
  { name: 'a client reads the book', ddl: 'grant select on public.account_crowns to authenticated', want: /^CS-SURFACE / },
  { name: 'a second door writes the book', ddl: "create function public.hr_crowns_gift(p_user uuid) returns void language plpgsql as $$ begin update public.account_crowns set balance = balance + 100 where user_id = p_user; end $$", want: /^CS-JOURNAL / },
  /* S-115 C-1: Security's two doors the public-qualified scan passed (the book spelled without its schema, and named only as a dynamic
     statement's literal), then the scan's other halves: a door outside public, a SQL-standard body (no prosrc), and a reader of the four
     that writes the book unqualified or through a dynamic statement (the set of namers unchanged, so only the write half can bite) */
  { name: 'a second door writes the book unqualified', ddl: "create function public.hr_crowns_gift(p_user uuid) returns void language plpgsql set search_path = public as $$ begin update account_crowns set balance = balance + 100000 where user_id = p_user; end $$", want: /^CS-JOURNAL / },
  { name: 'a second door writes the book through a dynamic statement', ddl: "create function public.hr_crowns_gift(p_user uuid) returns void language plpgsql set search_path = public as $$ begin execute format('update %I set balance = balance + 100000 where user_id = $1', 'account_crowns') using p_user; end $$", want: /^CS-JOURNAL / },
  { name: 'a second door outside public', ddl: "create schema hr_crowns_side; create function hr_crowns_side.gift(p_user uuid) returns void language plpgsql as $$ begin update public.account_crowns set balance = balance + 100000 where user_id = p_user; end $$", want: /^CS-JOURNAL / },
  { name: 'a second door with a SQL-standard body', ddl: 'create function public.hr_crowns_gift(p_user uuid) returns void language sql begin atomic update public.account_crowns set balance = balance + 100000 where user_id = p_user; end', want: /^CS-JOURNAL / },
  { name: 'a reader writes the book unqualified', fn: VIEW, find: '  if p_user is null then return null; end if;\n', repl: '  if p_user is null then return null; end if;\n  if p_slot < 0 then update account_crowns set balance = balance + 100000 where user_id = p_user; end if;\n', want: /^CS-JOURNAL / },
  { name: 'a reader writes the book through a dynamic statement', fn: VIEW, find: '  if p_user is null then return null; end if;\n', repl: "  if p_user is null then return null; end if;\n  if p_slot < 0 then execute format('update %I set balance = balance + 100000 where user_id = $1', 'account_crowns') using p_user; end if;\n", want: /^CS-JOURNAL / },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of MUTANTS) {
      const b = await bootReplay();
      if (m.ddl) await b.db.exec(m.ddl);
      else {
        const def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])) || '';
        const body = def.replace(/\r/g, '');
        if (body.split(m.find).length !== 2) { console.log('  HARNESS ' + m.name + ': ' + m.fn + ' has no single ' + JSON.stringify(m.find.slice(0, 80))); process.exitCode = 2; return; }
        await b.db.exec(body.replace(m.find, () => m.repl));
      }
      let got;
      try { got = await run(b.db); } catch (e) { console.log('  HARNESS ' + m.name + ': ' + String(e && e.message).slice(0, 200)); process.exitCode = 2; return; }
      const hit = got.find((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || got[0] || 'every check held').slice(0, 170));
    }
    console.log(escaped ? 'crowns-store --mutate: ' + escaped + ' ESCAPED' : 'crowns-store --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const { db } = await bootReplay();
  const problems = await run(db);
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'crowns-store: ' + problems.length + ' FAILED'
    : `crowns-store: green (${Object.keys(ARMS).length} arms: the catalogue is the data, the surface, closed, forged prices and items, the buy and its journal and envelope, every hero of the account, replay, the key under the lock, short, the day, not on offer, the journal append-only and never credited)`);
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
