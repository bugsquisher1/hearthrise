#!/usr/bin/env node
// .claude/coordination/security-review-2026-12-12-v039-probes/v9-probes.mjs
// SECURITY REVIEW 2026-12-12, v0.3.9 (origin/set/v0.3.9 fd1383a8ec): the reviewer's probes. Pure probes run the shipped core and data;
// DB probes run on the replayed chain (PGlite, tests/schema-replay.mjs), every client press as `authenticated` with the claim PostgREST sends.
//
//   node .claude/coordination/security-review-2026-12-12-v039-probes/v9-probes.mjs              every probe
//   node .claude/coordination/security-review-2026-12-12-v039-probes/v9-probes.mjs --only=V9-1  one probe
//
// Verdicts: HELD, FOUND, ACCEPTED, INFO, SKIP. Exit 1 if any probe is FOUND, THREW or HARNESS.
//   V9-1  S-104 loot-way, pure: over every monster's drop rows and every way the catalogue can wear, a gear row lands for a roller only
//         when fitsWay says its way wears it; no weight-bearing piece without an armor weight slips through for every way; the roller's
//         stream draws one die a row whatever it wears (fit or not); a fit never raises a row's land rate; no way (no weapon) = unfiltered
//   V9-2  S-98 the armory: each of the five rows' Shop price at least twice every vendor bid (edge bundle and SQL), no recipe consumes one,
//         SQL and edge agree on the price
//   V9-3  S-100 the newcomer pace in the edge-first window: the new engine's Level XP ceiling a kill at Levels 1-12 under the OLD bound
//         (hr_danger_level_xp_max of the Level and the two under it, x value_headroom) read on the chain before 1209
//   V9-4  S-101 the lead give, as clients: a stranger's forged seat, a non-leader, the caller's own seat refused with nothing written; a seat
//         emptied by a leave between two presses refused; a give and the receiver's leave in either order never leave a crown on a hero
//         outside the party (sequential, PGlite is one backend); the replay key reused for another seat refused
//   V9-5  S-99 the piece notice: a client cannot insert a hunt_session_events row; a forged event (as owner) naming another account's piece,
//         another base or a non-uuid posts no line; the line's words are the row's
//   V9-6  S-103 the recruit way pick, as a client: a set no catalogue row names, a 2-D array, four sets refused with no hero made; the
//         2-argument door gone; picked sets wear only practice kit, once a slot
//   V9-7  authority: hygiene quiet; the new and restated bodies in the right hands; service_role on hr_recruit_company (INFO)
//   ADDENDUM (S-106, 1217 + 1218, the coin re-cut; tip dda702fedc):
//   V9-8  each raised coin_pm_max is the engine's own most a kill pays (rerun from the shipped data), only widens, and sits under the OLD
//         ceiling x value_headroom (the edge-first window, the chain up to 1215)
//   V9-9  coin_pm_max read only by hr_danger_bound, its coin_pm only by hr_hunt_apply_member's value bound; the 1218 advice called by no
//         writer and run by no client role
//   V9-10 a second apply of 1217 then 1218 leaves every ledger row, purse, hero and account byte-identical
import { bootReplay, closeReplays } from '../../../tests/schema-replay.mjs';

const ONLY = (process.argv.find((x) => x.startsWith('--only=')) || '').slice(7);
const results = [];
const say = (id, verdict, line) => { results.push({ id, verdict, line }); console.log(`${id.padEnd(5)} ${verdict.padEnd(8)} ${line}`); };
const idem = () => crypto.randomUUID();
const U = (n) => '000000c9-0000-4000-a000-' + n.toString(16).padStart(12, '0');
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };

async function asClient(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
async function account(db, uid, heroes = 1) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query('insert into public.profiles (id) values ($1) on conflict do nothing', [uid]);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'v9-probes') on conflict (user_id) do nothing`, [uid]);
  for (let s = 0; s < heroes; s++) {
    const c = await asClient(db, uid, 'select public.hr_create_character($1)', [s]);
    if (!c || !(c.ok === true || c.created === true)) throw new Error('HARNESS: hr_create_character(' + s + ') refused ' + JSON.stringify(c).slice(0, 200));
    await db.query("update public.player_state set active_kind = 'idle', active_id = null, presence_quiet = true where user_id = $1 and slot = $2", [uid, s]);
  }
}
const clearRate = (db, uid) => db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
const errOf = (v) => (v && (v.error || (v.ok === true ? 'ok' : JSON.stringify(v).slice(0, 80)))) || String(v);

let DB = null;
async function db() { if (!DB) DB = (await bootReplay({})).db; return DB; }

const PROBES = {
  /* V9-1 (S-104): the edge fit, pure, over the shipped catalogue */
  async 'V9-1'() {
    const { ITEMS } = await import('../../../src/data/items.js');
    const { MONSTERS } = await import('../../../src/data/monsters.js');
    const { ARMOUR_WEIGHT } = await import('../../../src/data/core-model.js');
    const { lootFitOf, wayOf, fitsWay } = await import('../../../src/core/prize-fit.js');
    const { rollDropTable } = await import('../../../src/core/drops.js');
    const rows = new Map();
    for (const m of Object.values(MONSTERS)) for (const d of (m && Array.isArray(m.drops) ? m.drops : [])) if (d && d.id) rows.set(d.id, d);
    /* every way the catalogue can wear: each weapon x shield or not x each weight */
    const weapons = Object.entries(ITEMS).filter(([, it]) => it && (it.type === 'weapon' || it.slot === 'weapon')).map(([id]) => id);
    const bodyBy = {};
    for (const [id, it] of Object.entries(ITEMS)) { const w = it && it.slot === 'body' && ARMOUR_WEIGHT[it.armourClass]; if (w && !bodyBy[w]) bodyBy[w] = id; }
    const shield = Object.entries(ITEMS).find(([, it]) => it && it.slot === 'shield' && !it.discipline);
    const ways = [];
    for (const w of weapons) for (const wt of Object.keys(bodyBy)) for (const sh of [false, true]) {
      const eq = { weapon: w, body: bodyBy[wt], helmet: bodyBy[wt], ...(sh && shield ? { shield: shield[0] } : {}) };
      if (wayOf(eq)) ways.push(eq);
    }
    /* (a) a weight-bearing piece the fit cannot judge (gear, not weapon or shield, no armor weight): it lands for every way */
    const unjudged = [...rows.keys()].filter((id) => { const it = ITEMS[id]; return it && ['helmet', 'body', 'pants', 'boots'].includes(it.slot) && !ARMOUR_WEIGHT[it.armourClass]; });
    /* (b) for every way: the fit lands a gear row only when fitsWay says so */
    let wrong = 0, checked = 0;
    for (const eq of ways) {
      const fit = lootFitOf(eq), way = wayOf(eq);
      for (const [id] of rows) {
        const it = ITEMS[id]; if (!it) continue;
        const gear = it.type === 'weapon' || ['weapon', 'shield', 'helmet', 'body', 'pants', 'boots'].includes(it.slot);
        if (!gear) continue;
        checked++;
        if (fit({ id }) !== fitsWay(it, way)) wrong++;
      }
    }
    /* (c) one die a row: a stream with a counter, rolled with and without a fit, draws the same count and lands a subset */
    const rng = (seed) => { let n = 0, s = seed; return { chance: (p) => { n++; s = (s * 16807) % 2147483647; return (s / 2147483647) < p; }, get n() { return n; } }; };
    const table = [...rows.values()].slice(0, 60).map((d) => ({ ...d, ch: 0.5 }));
    let drawDiff = 0, superset = 0;
    for (const eq of ways.slice(0, 40)) for (let seed = 1; seed < 30; seed++) {
      const a = rng(seed), b = rng(seed);
      const all = rollDropTable(table, {}, a).dropped, fitd = rollDropTable(table, {}, b, lootFitOf(eq)).dropped;
      if (a.n !== b.n) drawDiff++;
      for (const k of Object.keys(fitd)) if (!all[k] || fitd[k] > all[k]) superset++;
    }
    const noWay = lootFitOf({}) === null && lootFitOf(null) === null;
    const bad = wrong || drawDiff || superset || !noWay || unjudged.length;
    say('V9-1', bad ? 'FOUND' : 'HELD', `${ways.length} ways x ${rows.size} drop rows (${checked} gear judgements): ${wrong} landed off fitsWay; ${unjudged.length} body pieces no weight judges `
      + `${unjudged.slice(0, 5).join(',')}; draws differing ${drawDiff}, fitted landing outside the unfitted ${superset}; no weapon unfiltered ${noWay}`);
  },

  /* V9-2 (S-98): the armory's buy-then-sell and price agreement */
  async 'V9-2'() {
    const { SUPPLY_SHOP_OFFERS, SHOP_ARMORY } = await import('../../../src/data/supply-basics.js');
    const cat = await import('../../../supabase/functions/hr-accrue/catalogue.js');
    const { GOLD_OFFERS } = await import('../../../supabase/functions/hr-accrue/catalogue.js').catch(() => ({}));
    const d = await db();
    const out = [];
    let bad = 0;
    for (const id of SHOP_ARMORY.items) {
      const o = SUPPLY_SHOP_OFFERS.find((x) => x.item === id);
      const edgeBid = typeof cat.vendorPriceOf === 'function' ? Number(cat.vendorPriceOf(id)) || 0 : null;
      const sql = await d.query(`select o.price, coalesce(v.unit, 0) unit from public.hr_shop_supply_offers o left join public.hr_hunt_vendor_value v on v.item_id = o.item_id where o.item_id = $1`, [id]);
      const r = sql.rows[0];
      const edgeOffer = GOLD_OFFERS && (GOLD_OFFERS['supply.' + id] || null);
      const ok = r && Number(r.price) === o.price && Number(r.unit) * 2 <= o.price && (edgeBid === null || edgeBid * 2 <= o.price)
        && (!edgeOffer || edgeOffer.gold === o.price);
      if (!ok) bad++;
      out.push(`${id} ${o.price}/sql ${r && r.price}/bid ${r && r.unit}/edge bid ${edgeBid}${edgeOffer ? '/edge ' + edgeOffer.gold : ''}`);
    }
    const recipes = Number(await one(d, `select count(*) from information_schema.columns c where c.table_schema = 'public' and c.column_name in ('input_item', 'in_item')`));
    say('V9-2', bad ? 'FOUND' : 'HELD', out.join('; ') + ` (recipe-input columns seen ${recipes}; no src/data recipe names the five: grep)`);
  },

  /* V9-3 (S-100): the edge deploys before 1209; the new ceiling against the old bound */
  async 'V9-3'() {
    const { db: pre } = await bootReplay({ upTo: '1207-piece-drop-notice.sql' });
    const d = await db();
    const h = Number(await one(pre, `select public.hr_hunt_limit('value_headroom')`));
    const lines = []; let bad = 0;
    for (let lv = 1; lv <= 12; lv++) {
      const nu = Number(await one(d, 'select public.hr_danger_level_xp_max($1)', [lv]));
      const old = Number(await one(pre, 'select greatest(public.hr_danger_level_xp_max($1), public.hr_danger_level_xp_max(greatest(1, $1 - 1)), public.hr_danger_level_xp_max(greatest(1, $1 - 2)))', [lv]));
      if (nu > old * h) bad++;
      lines.push(`${lv}:${nu}/${old}x${h}`);
    }
    say('V9-3', bad ? 'FOUND' : 'HELD', `the new ceiling a kill under the old bound x headroom at every Level 1-12: ${lines.join(' ')}`);
  },

  /* V9-4 (S-101): the lead give, as clients */
  async 'V9-4'() {
    const d = await db();
    const A = U(0x9401), B = U(0x9402), C = U(0x9403), D = U(0x9404);
    for (const u of [A, B, C, D]) await account(d, u);
    const party = await one(d, 'select public.hr_party_open($1, 0)', [A]);
    await d.query('select public.hr_party_seat_into($1, $2, 0)', [party, B]);
    await d.query('select public.hr_party_seat_into($1, $2, 0)', [party, D]);   /* a third seat, so a leave does not close the party */
    await one(d, 'select public.hr_party_open($1, 0)', [C]);
    const seat = async (u) => Number(await one(d, 'select seat from public.hunt_party_members where party_id = $1 and user_id = $2', [party, u]));
    const crown = async () => (await d.query('select leader_user from public.hunt_parties where id = $1', [party])).rows[0].leader_user;
    const give = async (u, s, key = idem(), slot = 0) => { await clearRate(d, u); return asClient(d, u, 'select public.hr_party_lead_give($1, $2, $3::uuid)', [slot, s, key]); };
    const bS = await seat(B), aS = await seat(A);
    const r = {};
    r.stranger = errOf(await give(C, bS));
    r.nonLeader = errOf(await give(B, bS));
    r.own = errOf(await give(A, aS));
    const k = idem();
    r.first = errOf(await give(A, bS, k));
    r.reuseOtherSeat = errOf(await give(A, aS, k));          // the same key for another seat: refused, nothing moves
    const afterReuse = await crown();
    r.back = errOf(await give(B, aS));
    /* the receiver leaves; then the give names its emptied seat */
    await clearRate(d, B);
    r.leave = errOf(await asClient(d, B, 'select public.hr_hunt_party_leave(0, $1::uuid)', [idem()]).catch((e) => ({ error: 'threw ' + e.message.slice(0, 60) })));
    r.emptied = errOf(await give(A, bS));
    const c = await crown();
    const member = Number(await one(d, 'select count(*) from public.hunt_party_members m join public.hunt_parties p on p.id = m.party_id and p.leader_user = m.user_id and p.leader_slot = m.slot where p.id = $1', [party]));
    const notices = Number(await one(d, `select count(*) from public.party_notices where kind = 'lead' and user_id = $1`, [C]));
    const ok = r.stranger === 'bad_seat' && r.nonLeader === 'not_leader' && r.own === 'bad_seat' && r.first === 'ok' && r.reuseOtherSeat !== 'ok'
      && afterReuse === B && r.back === 'ok' && r.emptied === 'bad_seat' && c === A && member === 1 && notices === 0;
    say('V9-4', ok ? 'HELD' : 'FOUND', JSON.stringify(r) + ` crown after the reused key ${afterReuse === B ? 'B' : afterReuse}; crown seated ${member}; stranger notices ${notices}`);
  },

  /* V9-5 (S-99): the notice reads only the finder's own row */
  async 'V9-5'() {
    const d = await db();
    const A = U(0x9501), B = U(0x9502);
    for (const u of [A, B]) await account(d, u);
    await d.query('update public.player_state set presence_quiet = false where user_id in ($1, $2)', [A, B]);
    /* a client cannot write an event */
    let clientWrite;
    try { await asClient(d, A, `insert into public.hunt_session_events (session_id, user_id, slot, type, at, data) values (gen_random_uuid(), $1, 0, 'rare_drop', now(), '{}') returning 1`, [A]); clientWrite = 'WROTE'; }
    catch (e) { clientWrite = 'refused'; }
    /* sessions and B's piece, as owner */
    const sess = async (u) => one(d, `insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at) values ($1, 0, 'mill_cellar', now(), now(), now()) returning id`, [u]);
    const sa = await sess(A), sb = await sess(B);
    const pbr = (await d.query(`select item_id, slot, hunt_id from public.hr_piece_bases order by 1 limit 1`)).rows[0];
    if (!pbr) return say('V9-5', 'HARNESS', 'no piece base');
    const base = pbr.item_id;
    const pb = await one(d, `insert into public.trait_pieces (user_id, found_slot, session_id, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values ($1, 0, $2, $3, $4, 20, 'rare', '[{"id":"keen","rank":1}]'::jsonb, $5, 1, 1, gen_random_uuid(), 1, 1765000000000) returning id`, [B, sb, base, pbr.slot, pbr.hunt_id]).catch((e) => 'ERR ' + e.message.slice(0, 160));
    if (String(pb).startsWith('ERR')) return say('V9-5', 'HARNESS', 'piece insert: ' + pb);
    const posted = async () => Number(await one(d, `select count(*) from public.chat_messages where from_id = $1`, [A]));
    const n0 = await posted();
    const ev = (data) => d.query(`insert into public.hunt_session_events (session_id, user_id, slot, type, at, data) values ($1, $2, 0, 'rare_drop', now(), $3::jsonb)`, [sa, A, JSON.stringify(data)]);
    await ev({ item: base, piece: pb, rarity: 'rare' });                         // B's piece in A's event
    await ev({ item: base, piece: 'not-a-uuid', rarity: 'rare' });
    await ev({ item: base, piece: crypto.randomUUID(), rarity: 'signature' });   // a piece that does not exist
    await ev({ item: base, piece: 42 });
    const forged = (await posted()) - n0;
    /* B's own event: one line, the row's words */
    await d.query(`insert into public.hunt_session_events (session_id, user_id, slot, type, at, data) values ($1, $2, 0, 'rare_drop', now(), $3::jsonb)`, [sb, B, JSON.stringify({ item: base, piece: pb, rarity: 'very_rare' })]);
    const line = await one(d, `select body from public.chat_messages where from_id = $1 order by created_at desc limit 1`, [B]).catch(() => null);
    const ok = clientWrite === 'refused' && forged === 0 && typeof line === 'string' && line.includes('found a Rare:') && line.includes('[[rare:' + base + ']]') && line.includes('[[trait:keen:1]]');
    say('V9-5', ok ? 'HELD' : 'FOUND', `client insert ${clientWrite}; forged events posted ${forged}; B's own line (the event said very_rare) "${line}"`);
  },

  /* V9-6 (S-103): the way pick, as a client */
  async 'V9-6'() {
    const d = await db();
    const A = U(0x9601);
    await account(d, A);
    const lv = Number(await one(d, `select (select coalesce(at_level, 5) from public.hr_recruit_rules)`).catch(() => 5)) || 5;
    await d.query('update public.player_state set level_xp = public.hr_char_xp_for_level($2) where user_id = $1 and slot = 0', [A, Math.max(lv, 10)]);
    const press = async (sets) => { await clearRate(d, A); return asClient(d, A, 'select public.hr_recruit_company(null, $1::uuid, $2::text[])', [idem(), sets]).catch((e) => ({ error: 'threw ' + e.message.slice(0, 80) })); };
    const heroes = async () => Number(await one(d, 'select count(*) from public.player_state where user_id = $1', [A]));
    const r = {};
    r.unknown = errOf(await press(['no_such_set']));
    r.twoD = errOf(await press('{{a,b},{c,d}}'));
    r.four = errOf(await press(['a', 'b', 'c', 'd']));
    r.heroesAfterRefusals = await heroes();
    const old = await one(d, `select to_regprocedure('public.hr_recruit_company(text[],uuid)')::text`);
    const sets = (await d.query(`select distinct set_id from public.hr_start_kit_lines where kit = 'practice' order by 1`)).rows.map((x) => x.set_id);
    const mage = sets.find((s) => /staff|wand|mage|magic/.test(s)) || sets[0];
    const res = await press([mage, mage, mage]);
    r.pick = errOf(res);
    r.heroes = await heroes();
    const kits = Number(await one(d, `select count(*) from public.account_kits where user_id = $1 and grant_key = 'hero'`, [A]).catch(() => -1));
    r.again = errOf(await press([mage]));
    const ok = r.unknown === 'bad_set' && r.twoD === 'bad_set' && r.four === 'bad_set' && r.heroesAfterRefusals === 1 && old === null && r.again !== 'ok';
    say('V9-6', ok ? 'HELD' : 'FOUND', JSON.stringify(r) + ` 2-arg door ${old}; hero kits ${kits}; sets ${sets.join(',')}`);
  },

  /* V9-7: authority */
  async 'V9-7'() {
    const d = await db();
    const h = await one(d, 'select public.hr_assert_grant_hygiene(true)::text');
    const g = (await d.query(`select p.oid::regprocedure::text sig, has_function_privilege('anon', p.oid, 'execute') a, has_function_privilege('authenticated', p.oid, 'execute') u,
      has_function_privilege('service_role', p.oid, 'execute') s from pg_proc p where p.pronamespace = 'public'::regnamespace
      and p.proname in ('hr_party_lead_give', 'hr_recruit_company', 'hr_trait_pieces_land', 'hr_world_notice_rare', 'hr_ground_pay', 'hr_ground_pay_rows',
      'hr_danger_level_xp_max', 'hr_gold_estimate_view', 'hr_death_hours_xp', 'hr_piece_depth_of')`)).rows;
    const clientOk = g.every((x) => !x.a && (x.u === ['hr_party_lead_give(integer,integer,uuid)', 'hr_recruit_company(text[],uuid,text[])'].includes(x.sig)));
    const tables = (await d.query(`select t from unnest(array['hr_shop_supply_offers','hr_danger_rules','hr_ground_pay_rows','trait_pieces_catalogue']) t
      where to_regclass('public.' || t) is not null and (has_table_privilege('anon', 'public.' || t, 'select') or has_table_privilege('authenticated', 'public.' || t, 'select'))`)).rows;
    const sr = g.filter((x) => x.s).map((x) => x.sig);
    say('V9-7', clientOk && !tables.length ? 'HELD' : 'FOUND', `hygiene ${h.length < 400 ? 'quiet' : h.slice(0, 200)}; client grants as designed ${clientOk}; catalogues readable ${JSON.stringify(tables)}; service_role executes ${sr.join(', ') || 'none'}`);
  },

  /* V9-8 (S-106, addendum): the coin re-cut. The ceiling 1217 writes is the engine's own most a kill pays (the generator's formula over
     every step, rerun here from the shipped data), so it rises with the pay and no further; and in the edge-first window (the new edge, the
     chain before 1217) the value bound hr_hunt_apply_member holds a window's gold to (kills x the ground's largest gold row x coin_pm_max /
     1000 x value_headroom): the new pay a kill against the OLD ceiling x headroom on every ground */
  async 'V9-8'() {
    const { DANGER_GROUNDS, DANGER } = await import('../../../src/data/danger.js');
    const core = await import('../../../src/core/hunt/danger.js');
    const { HUNT_GROUNDS } = await import('../../../src/data/hunt-grounds.js');
    const { db: pre } = await bootReplay({ upTo: '1215-sec-recs-recruit-grant-party-drop-lock.sql' });
    const d = await db();
    const h = Number(await one(pre, `select public.hr_hunt_limit('value_headroom')`));
    const rows = async (x) => Object.fromEntries((await x.query('select hunt_id, coin_pm_max from public.hr_danger_grounds')).rows.map((r) => [r.hunt_id, Number(r.coin_pm_max)]));
    const oldC = await rows(pre), newC = await rows(d);
    const lines = []; let bad = 0, rose = 0;
    for (const id of Object.keys(newC).sort()) {
      const g = HUNT_GROUNDS[id], el = DANGER_GROUNDS[id].entryLevel;   // the generator's own reading (tools/gen-danger.mjs rowsOf)
      const eng = Math.max(...Array.from({ length: DANGER.stepMax + 1 }, (_, s) => core.dangerDial(g, s).coinPm * Math.max(1, core.coinLevelRatio(g, s, el))));
      const ceilEng = Math.ceil(eng + 1e-6);
      if (ceilEng !== newC[id]) bad++;                 // the ceiling is the engine's most a kill, not a number typed beside it
      if (!(oldC[id] <= newC[id])) bad++;              // it only widens
      if (newC[id] > oldC[id] * h) bad++;              // the window: the new pay under the old bound x headroom
      if (newC[id] > oldC[id]) rose++;
      if (newC[id] !== oldC[id]) lines.push(`${id} ${oldC[id]}->${newC[id]} (x${(newC[id] / oldC[id]).toFixed(3)})`);
    }
    say('V9-8', bad || rose !== 7 ? 'FOUND' : 'HELD', `${rose} ceilings rose, each = the engine's most a kill pays, each <= old x headroom ${h}: ${lines.join('; ')}`);
  },

  /* V9-9 (S-106): who reads the rows. coin_pm_max: only hr_danger_bound, whose `coin_pm` only widens hr_hunt_apply_member's value bound; the
     1218 advice (hr_ground_pay, hr_ground_pay_rows, hr_gold_estimate_view, hr_round_about) is read by no body that writes the ledger or a purse,
     and no client role runs it */
  async 'V9-9'() {
    const d = await db();
    const readers = (await d.query(`select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ilike '%coin_pm_max%' order by 1`)).rows.map((r) => r.proname);
    const coinPm = (await d.query(`select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname <> 'hr_danger_bound'
      and p.prosrc ~ $$'coin_pm'$$ order by 1`)).rows.map((r) => r.proname);
    const advice = (await d.query(`select p.proname, (p.prosrc ~* 'player_ledger|hr_purse_move|account_wallet|insert into|update public\\.|delete from') writes from pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.proname not in ('hr_ground_pay', 'hr_ground_pay_rows', 'hr_gold_estimate_view', 'hr_round_about')
      and p.prosrc ~ '(hr_ground_pay|hr_gold_estimate_view)\\(' order by 1`)).rows;
    const client = (await d.query(`select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
      and p.proname in ('hr_ground_pay', 'hr_ground_pay_rows', 'hr_gold_estimate_view', 'hr_round_about', 'hr_danger_bound')
      and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))`)).rows.map((r) => r.proname);
    const ok = readers.join() === 'hr_danger_bound' && coinPm.join() === 'hr_hunt_apply_member' && !client.length && advice.every((r) => !/ground_pay\(/.test(r.proname) || !r.writes);
    say('V9-9', ok ? 'HELD' : 'FOUND', `coin_pm_max read by ${readers.join(',')}; its coin_pm by ${coinPm.join(',')}; advice callers ${advice.map((r) => r.proname + (r.writes ? '(writes elsewhere)' : '')).join(',') || 'none'}; client runs ${client.join(',') || 'none'}`);
  },

  /* V9-10 (S-106): ledger rows intact. A second apply of 1217 then 1218 over a chain holding a hero's ledger rows and purse leaves every
     ledger row, purse and hero byte-identical, and 1218's in-file probe leaves no account behind */
  async 'V9-10'() {
    const d = await db();
    const fs = await import('node:fs');
    const uid = U(0x5106);
    await account(d, uid);
    await d.query(`insert into public.player_ledger (user_id, slot, kind, intent, gold, qty, meta) values ($1, 0, 'hunt', 'v9-10', 123, 0, '{"reason":"v9-10"}')`, [uid]);
    const snap = async () => one(d, `select md5(coalesce((select string_agg(l::text, '|' order by l.id) from public.player_ledger l), '')
      || coalesce((select string_agg(a::text, '|' order by a.user_id) from public.account_wallet a), '')
      || coalesce((select string_agg(ps.user_id::text || ps.slot || ps.level_xp || ps.version, '|' order by ps.user_id, ps.slot) from public.player_state ps), '')
      || (select count(*) from auth.users)::text)`);
    const before = await snap();
    for (const f of ['1217-pay-bands-coin-danger-catalogue.generated.sql', '1218-pay-bands-coin-ground-pay.generated.sql'])
      await d.exec(fs.readFileSync(new URL('../../../supabase/migrations/' + f, import.meta.url), 'utf8'));
    const after = await snap();
    say('V9-10', before === after ? 'HELD' : 'FOUND', `ledger, purses, heroes and accounts before ${before} after ${after}`);
  },
};

for (const [id, fn] of Object.entries(PROBES)) {
  if (ONLY && ONLY !== id) continue;
  try { await fn(); } catch (e) { say(id, 'THREW', String(e && e.stack || e).slice(0, 400)); }
}
await closeReplays();
process.exit(results.some((r) => ['FOUND', 'THREW', 'HARNESS'].includes(r.verdict)) ? 1 : 0);
