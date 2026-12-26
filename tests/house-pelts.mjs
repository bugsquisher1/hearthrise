#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/house-pelts.mjs — A HERO EARNS THE KEEP'S BEAR PELTS AND BUYS THE KEEP (Andy's report, 2026-10-31: "don't forget
// about getting bear pelts into the game or changing the house level 5 requirements").
//
//   node tests/house-pelts.mjs             the guard
//   node tests/house-pelts.mjs --only=HP-2 one arm
//   node tests/house-pelts.mjs --selftest  every planted defect must turn its arm red
//
// Real RPCs and the REAL hunt settle (hunt-settle.js over the replayed chain, the tests/hunt-sessions-settle.mjs harness),
// on the real Glade and the real tables, production untouched:
//   HP-1 CLOSED + THE BUY  browser closed (the world tick): a Level 24 hero ALONE at Mosslight Glade on NORMAL, the room as built
//                (the bear stands in Vine Hollow since lane/c-brook-bear, the designer's ruling 3, 2026-11-10), kills Brook
//                Bears and is credited 5 Bear Pelts by the settle, never refused (the 10-29 raw_bear_meat refusal: bound 0,
//                value_over). Those pelts, and only the rest of the price seeded, buy the ladder to the Keep through
//                hr_unlock_buy; then every Trophy Room rung is refused by name (held, 1008-trophy-room-held) and takes no pelt.
//   HP-2 VIEWED  hunt viewed (the player's settle): the same hunt on the other door credits a pelt the same way.
//   HP-3 THE TOP  the Castle and the rung 5s are SOLD for what the Barrow March drops and the top crafts make (lane/d-audit-balance-2,
//                2026-11-15: they were held for dragon scales nothing drops): under the Keep the Castle is refused by its tier, never as
//                held; a Keep owner buys it with its price and is home tier 5; hr_home_view lists the Castle and five rungs a room; and
//                no sellable row costs an item the catalogue cannot reach. THE TROPHY ROOM IS HELD (2026-11-20, its wall hangs nothing):
//                at the Castle every rung is refused offer_unsupported (held:), a House owning none does not list it, and an account
//                that bought rung 4 before the hold still sees it, owned and held, nothing next (1007-home-view-held-rooms).
//   HP-4 SELF-CHECK the two 2027-02-16 files refuse their own apply on a visible rung with a dead item, a sold Castle, and a
//                bear whose kill bound forgets the pelt; a second apply of both, on the chain as of the later of them, is
//                byte-identical (later full replaces own these rows at the chain end).
//   HP-5 THE WORDS (no database) the Brook Bear stands in the Glade as built (the pull's own rows: a hero alone on Normal meets
//                it), and the player reading for a pelt is told: the item tip's "Comes from" and the House's short cost line name the
//                bear at the Glade (and not the six monsters no ground spawns), the Glade's page lists it with the creatures there and
//                says no bigger pull is needed for it, a held-enough line says nothing, and no word says a party brings it (Tyler
//                2026-11-11: one pack on Normal for every group). The words for a creature ONLY a harder hunt summons (no open ground has one
//                since the bear moved) are played on a planted tree with the bear back in the fill rows: "Only a harder hunt at Mosslight
//                Glade summons the Brook Bear", its link the creature's facts, and the page's "A harder hunt summons the Brook Bear.", the
//                name a link, no drop list (Tyler 2026-11-11).
// ════════════════════════════════════════════════════════════════════════
import { offScale } from './_off-scale.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { plant } from './hunt-core/fixtures/h1.js';
import { isMain } from './_is-main.mjs';

const OFFERS = '2027-02-16-house-pelts-unlock-offers.generated.sql';
const BOUNDS = '2027-02-16-house-pelts-hunt-sessions-catalogue.generated.sql';
const GLADE = 'mosslight_glade';
const NEEDED = 5;
const STEP_MS = 2 * 60000;           // one settle fire's reach (HUNT_SETTLE_SPAN_MS: a longer backlog lands in slices)
const MAX_HOURS = 3;                 // past the hour the pace promises (drop-tables big-pull): a miss here is a wall
const idem = () => crypto.randomUUID();

async function q(db, sql, p) { return (await db.query(sql, p)).rows; }
async function one(db, sql, p) { const r = await q(db, sql, p); return r[0] ? Object.values(r[0])[0] : undefined; }
const asUser = (db, uid) => db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
const calm = (db) => db.query('delete from public.hr_rate_counters');
const bagOf = async (db, uid, item) => Number(await one(db, 'select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)::text', [uid, item]));

/* A hero alone on the real Glade MAX_HOURS + 1 ago, on Normal: the room as built, where the bear now stands (lane/c-brook-bear). */
async function gladeHunter(db, H, M, uid) {
  await H.character(db, M, uid, { level: 24, gold: 5000000, inv: {} });
  /* IN THE IRON PLATE A LEVEL 24 HERO HAS WORN SINCE 15 (Tyler's harder Glade, 2026-11-02): in the practice set alone it now dies at a pull of 3, which is the
     ground's own words ("in weak armor ... or die"), not this guard's claim. A local fixture, like the Level above. */
  /* AND THE REST OF THAT KIT (lane/b-one-difficulty, 2026-11-08): since a monster has its row's HP for one hero or four, a Level 24 hero alone with the
     start kit's weapon in iron plate died on the Glade's Dangerous at 66 min (closed) and 6 min (viewed). Either strong enough or not (Tyler 11-08): it
     wears the smiths' ladder kit a Level 24 Melee wears (tools/balance-sim/gear.mjs kitOf('tank', 24)), weapon, shield, gauntlets and belt too. */
  for (const [equipSlot, item] of [['weapon', 'iron_sword'], ['shield', 'ironbound_shield'], ['helmet', 'iron_helm'], ['body', 'iron_platebody'], ['pants', 'iron_platelegs'],
    ['boots', 'iron_boots'], ['gloves', 'iron_gauntlets'], ['belt', 'iron_belt']]) {
    await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3) on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id', [uid, equipSlot, item]);
  }
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await asUser(db, uid);
  await calm(db);
  /* HP-1 reads the room as built (a hero alone meets the bear there: the designer's ruling 3, 2026-11-10), so the fixture takes the Glade off
     the scale (tests/_off-scale.mjs; its re-aim onto the scale's pulls is named debt, CONFLICTS 2026-11-26) */
  await offScale(db, [GLADE]);
  const e = await one(db, "select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid)", [GLADE, idem()]);
  if (!e || e.ok !== true) throw new Error('enter refused: ' + JSON.stringify(e));
  await asUser(db, '');
  const sid = e.session.id;
  const t = `date_trunc('second', now() - make_interval(hours => ${MAX_HOURS + 1}))`;
  await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = $1`, [sid]);
  const inst = await one(db, 'select instance_id from public.hunt_sessions where id = $1', [sid]);
  await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where id = $1`, [inst]);
  await db.query('update public.player_state set stamina_ms = 43200000, stamina_at = (select hunt_from from public.hunt_sessions where id = $2) where user_id = $1 and slot = 0', [uid, sid]);
  const from = Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_instances where id = $1', [inst]));
  return { sid, from };
}

const settleOf = (H, M, db, uid, h, door) => {
  const exec = H.makeExec(db);
  return (atMs) => M.HS.settleHunt(door === 'closed'
    ? { exec, user: uid, slot: 0, mode: 'tick', session: h.sid, grounds: {}, atMs }
    : { exec, user: uid, slot: 0, mode: 'settle', bucket: null, project: true, live: true, grounds: {}, atMs, minWindowMs: 0 });
};

/** Settle on one door until the bag holds `want` pelts. Answers { pelts, atMs, hours, problems }. */
async function hunt(db, H, M, uid, h, door, want) {
  const go = settleOf(H, M, db, uid, h, door);
  const problems = [];
  let t = h.from;
  const end = h.from + MAX_HOURS * 3600000;
  let pelts = 0;
  while (t < end && pelts < want) {
    t += STEP_MS;
    const r = await go(t);
    if (!r || r.outcome !== 'paid') { problems.push(`${door}: the settle to +${(t - h.from) / 60000} min answered ${r && r.outcome}/${r && r.reason}`); break; }
    if (r.ended) { problems.push(`${door}: the hunt ended at +${(t - h.from) / 60000} min`); break; }
    pelts = await bagOf(db, uid, 'bear_pelt');
  }
  return { pelts, atMs: t, hours: (t - h.from) / 3600000, problems };
}

/* Leave and settle home, the way a player comes back to town (tests/tally-tasks.mjs leaveAt). */
async function comeHome(db, H, M, uid, h, atMs) {
  await asUser(db, uid);
  await calm(db);
  const lv = await one(db, 'select public.hr_hunt_leave(0, $1::uuid)', [idem()]);
  await asUser(db, '');
  if (!lv || lv.ok !== true) throw new Error('the leave was refused: ' + JSON.stringify(lv));
  await db.query('update public.hunt_sessions set leave_at = to_timestamp($2::bigint / 1000.0) where id = $1', [h.sid, atMs + 60000]);
  const go = settleOf(H, M, db, uid, h, 'closed');
  for (let i = 0; i < 4; i++) {
    const r = await go(atMs + 120000);
    if (!r || r.ended || r.outcome !== 'paid') break;
  }
  return one(db, 'select ended_at is not null from public.hunt_sessions where id = $1', [h.sid]);
}

/** One purchase as the edge makes it: the engine names the offer. A raised refusal answers { error }, as the edge reads it. */
async function buy(db, uid, offer) {
  await asUser(db, uid);
  await calm(db);
  const ver = Number(await one(db, 'select version::text from public.player_state where user_id = $1 and slot = 0', [uid]));
  await db.query('savepoint hp_buy');
  await db.exec('set local role hr_engine');
  try {
    const v = await one(db, 'select public.hr_unlock_buy($1, 0, $2, $4::uuid, $3) v', [uid, ver, offer, idem()]);
    await db.exec('reset role');
    return v;
  } catch (e) {
    await db.query('rollback to savepoint hp_buy');
    await db.exec('reset role');
    return { error: String(e && e.message).split(/[\s:]/)[0], raised: String(e && e.message) };
  }
}
/* A hero's materials for a purchase, seeded EXCEPT `keep` (the items the settle must have paid). */
async function seedPrice(db, uid, offer, keep = []) {
  const items = await one(db, 'select items from public.hr_unlock_offers where offer_id = $1', [offer]);
  if (!items) throw new Error(offer + ' has no price');
  for (const [item, qty] of Object.entries(items)) {
    if (keep.includes(item)) continue;
    await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3)
                    on conflict (user_id, slot, item_id) do update set qty = public.player_inventory.qty + excluded.qty`, [uid, item, qty]);
  }
}

const ARMS = {
  'HP-1': async (db, H, M) => {
    const U = H.UIDS[0];
    const h = await gladeHunter(db, H, M, U);
    const r = await hunt(db, H, M, U, h, 'closed', NEEDED);
    const problems = [...r.problems];
    if (r.pelts < NEEDED) { problems.push(`closed: ${r.pelts} Bear Pelts after ${r.hours} h at the Glade, the Keep asks for ${NEEDED}`); return problems; }
    const loot = await one(db, 'select loot from public.hunt_session_tally where session_id = $1', [h.sid]);
    if (!loot || Number(loot.bear_pelt) !== r.pelts) problems.push(`closed: the hunt's tally says ${loot && loot.bear_pelt} pelts, the bag ${r.pelts}`);
    const paid = await one(db, `select count(*)::int from public.player_ledger where user_id = $1 and session_id = $2 and meta::text like '%bear_pelt%'`, [U, h.sid]);
    if (!(paid > 0)) problems.push('closed: no ledger row journals a Bear Pelt');
    console.log(`  closed: ${r.pelts} pelts in ${r.hours.toFixed(2)} h`);
    if (!(await comeHome(db, H, M, U, h, r.atMs))) { problems.push('CONTROL: the hero did not come home'); return problems; }
    const earned = await bagOf(db, U, 'bear_pelt');
    for (const offer of ['property.homestead', 'property.farmstead', 'property.manor']) {
      await seedPrice(db, U, offer);
      const v = await buy(db, U, offer);
      if (!v || v.ok !== true) problems.push(`${offer} refused: ${JSON.stringify(v).slice(0, 200)}`);
    }
    await seedPrice(db, U, 'property.keep', ['bear_pelt']);
    const keep = await buy(db, U, 'property.keep');
    if (!keep || keep.ok !== true) problems.push(`the Keep refused with ${earned} earned pelts: ${JSON.stringify(keep).slice(0, 240)}`);
    const tier = await one(db, 'select public.hr_account_property_tier($1)', [U]);
    if (tier !== 4) problems.push(`the account's home is tier ${tier} after the Keep, want 4`);
    const left = await bagOf(db, U, 'bear_pelt');
    if (left !== earned - NEEDED) problems.push(`the Keep took ${earned - left} pelts, want ${NEEDED}`);
    /* The Trophy Room, the other house line that asked for pelts, is HELD (1008-trophy-room-held: its wall hangs nothing): at the
       Keep, pelts in the bag, every rung is refused by name and takes none of them. */
    const before = await bagOf(db, U, 'bear_pelt');
    for (let n = 1; n <= 5; n++) {
      const v = await buy(db, U, 'room.trophy.' + n);
      if (!v || v.error !== 'offer_unsupported' || !/^held:/.test((v.detail || {}).reason || '')) problems.push(`room.trophy.${n} at the Keep answered ${JSON.stringify(v).slice(0, 200)}, want offer_unsupported (held:)`);
    }
    if (await bagOf(db, U, 'bear_pelt') !== before) problems.push('a refused Trophy rung took pelts');
    return problems;
  },
  'HP-2': async (db, H, M) => {
    const U = H.UIDS[0];
    const h = await gladeHunter(db, H, M, U);
    const r = await hunt(db, H, M, U, h, 'viewed', 1);
    const problems = [...r.problems];
    if (r.pelts < 1) problems.push(`viewed: no Bear Pelt after ${r.hours} h at the Glade`);
    if (!problems.length) console.log(`  viewed: ${r.pelts} pelt(s) in ${r.hours.toFixed(2)} h`);
    return problems;
  },
  'HP-3': async (db, H, M) => {
    const U = H.UIDS[0];
    const problems = [];
    await H.character(db, M, U, { level: 24, gold: 5000000, inv: {} });
    /* under the Keep: refused, and by its tier or its price, never as a held row */
    const early = await buy(db, U, 'property.castle');
    if (!early || early.ok === true || early.error === 'offer_unsupported') problems.push(`the Castle under the Keep answered ${JSON.stringify(early).slice(0, 200)}, want a refusal that is not offer_unsupported`);
    const home = await one(db, 'select public.hr_home_view($1, 0)', [U]);
    const names = home.tiers.map((t) => t.offer);
    if (!names.includes('property.castle')) problems.push('the House window does not list the Castle');
    const short = home.rooms.filter((r) => r.rungs !== 5);
    if (short.length) problems.push(`rooms not at five visible rungs: ${short.map((r) => r.room + '=' + r.rungs).join(', ')}`);
    /* a Keep owner pays the Castle's price, then the Trophy Room to its top */
    /* a held row has no price to seed: said as a problem, not thrown past the checks above */
    const priced = async (offer) => { try { await seedPrice(db, U, offer); return true; } catch (e) { problems.push(String(e.message)); return false; } };
    for (const offer of ['property.homestead', 'property.farmstead', 'property.manor', 'property.keep', 'property.castle']) {
      if (!(await priced(offer))) continue;
      const v = await buy(db, U, offer);
      if (!v || v.ok !== true) problems.push(`${offer} refused: ${JSON.stringify(v).slice(0, 200)}`);
    }
    const tier = await one(db, 'select public.hr_account_property_tier($1)', [U]);
    if (tier !== 5) problems.push(`the account's home is tier ${tier} after the Castle, want 5`);
    /* THE TROPHY ROOM IS HELD (1008-trophy-room-held): at the Castle, gold in the purse, every rung is refused by name, and a House
       that owns none does not list it */
    for (let n = 1; n <= 5; n++) {
      const v = await buy(db, U, 'room.trophy.' + n);
      if (!v || v.error !== 'offer_unsupported' || !/^held:/.test((v.detail || {}).reason || '')) problems.push(`room.trophy.${n} at the Castle answered ${JSON.stringify(v).slice(0, 200)}, want offer_unsupported (held:)`);
    }
    if ((await one(db, 'select public.hr_home_view($1, 0)', [U])).rooms.some((r) => r.room === 'trophy')) problems.push('the House lists a held room the account owns no rung of');
    /* AN OWNER KEEPS WHAT IT BOUGHT (1007-home-view-held-rooms): rung 4, bought before the hold (the two real accounts' state, planted
       here because no rung sells now), stays in the House: owned, held, nothing to buy */
    await db.query(`insert into public.player_progress (user_id, slot, kind, key, value, period_key)
                    select $1, 0, u.progress_kind, u.unlock_id, 4, '' from public.hr_unlocks u where u.unlock_id = 'room:trophy'`, [U]);
    const owned = (await one(db, 'select public.hr_home_view($1, 0)', [U])).rooms.find((r) => r.room === 'trophy');
    if (!owned || owned.level !== 4 || owned.rungs !== 5 || owned.held !== true || owned.next !== null || owned.rung_name !== 'Hall of Banners' || owned.name !== 'Trophy Room')
      problems.push('the owner\'s held Trophy Room reads ' + JSON.stringify(owned));
    /* The class, as the server holds it: no price in the window names an item the catalogue cannot reach. */
    const { reachableSources } = await import('../src/data/catalogue-coherence.js');
    const reach = reachableSources();
    const rows = await q(db, `select o.offer_id, k as item from public.hr_unlock_offers o, jsonb_object_keys(coalesce(o.items, '{}'::jsonb)) k where o.refusal is null`);
    const dead = rows.filter((r) => !reach.has(r.item));
    if (dead.length) problems.push('sellable rows cost unreachable items: ' + dead.map((r) => r.offer_id + ':' + r.item).join(', '));
    return problems;
  },
  /* The two files' own self-checks refuse the apply: the file's text, one row edited, run over the chain. */
  'HP-4': async (db, H) => {
    const problems = [];
    const refuses = async (file, pairs, want, what) => {
      let sql = readFileSync(join(H.ROOT, 'supabase', 'migrations', file), 'utf8').split('\r\n').join('\n');
      for (const [find, repl] of pairs) {
        if (sql.split(find).length !== 2) { problems.push(`${what}: the anchor is not in ${file} exactly once: ${find.slice(0, 70)}`); return; }
        sql = sql.replace(find, () => repl);
      }
      await db.query('savepoint hp_self');
      let err = null;
      try { await db.exec(sql); } catch (e) { err = String(e && e.message); }
      await db.query('rollback to savepoint hp_self');
      if (!err || !err.includes(want)) problems.push(`${what}: the self-check answered ${err ? err.slice(0, 160) : 'nothing (it applied)'}, want "${want}"`);
    };
    /* BOTH FILES ARE READ WHERE THEY STAND (AGAIN_UP_TO, the second apply's rule below): each is a whole-table catalogue, and at the
       chain's end a later file has moved rows its old text names (the tier 7 item ids, renamed 2026-11-14; the bench cut's timber_beam,
       iron_fitting and field_ration, gone from hr_items at 1085, which 1011's re-rendered offers no longer cost), so its first check would
       answer for that row instead of the edited one. */
    const { bootReplay } = await import('./schema-replay.mjs');
    const here = db;
    db = (await bootReplay({ upTo: AGAIN_UP_TO })).db;
    try {
      await db.query('begin');   // refuses() rolls back to a savepoint, as in the arm's own transaction
      await refuses(OFFERS, [[`'{"bear_pelt":4}'::jsonb`, `'{"dragon_scale":2}'::jsonb`]], 'cost an item no player can reach', 'a visible rung on a dead item');
      await refuses(OFFERS, [[`('property.castle', 'property', 'Hearthrise Castle', 'property:castle', 5, null, null, null, null, 'held:its_materials_have_no_source_yet', 'gen-unlock-offers')`,
        `('property.castle', 'property', 'Hearthrise Castle', 'property:castle', 5, 150000, '{"mithril_bar":40}'::jsonb, 4, null, null, 'gen-unlock-offers')`],
      ['if v_n <> 36 then', 'if v_n <> 37 then']], 'held house rows are sellable', 'the Castle sold');
      await refuses(BOUNDS, [[`'{"raw_bear_meat":1,"bear_pelt":1,"brook_bear_tooth":1,"bear_claw":1}'::jsonb`, `'{"raw_bear_meat":1,"brook_bear_tooth":1,"bear_claw":1}'::jsonb`]],
        'item bound is under', 'the bear\'s bound forgets the pelt');
    } finally { await db.close().catch(() => {}); db = here; }
    problems.push(...await secondApply(H));
    return problems;
  },
};

/* A SECOND APPLY IS BYTE-IDENTICAL: both files over themselves, on the chain AS OF the later of them (the boss call's BD-AGAIN rule):
   every later full-replace catalogue owns these rows at the chain end, so a re-apply there rolls that lane's rows back by design,
   and only the chain up to these two can say they are idempotent where they stand. `again` (the mutant) edits the re-applied text. */
const AGAIN_UP_TO = OFFERS;
async function secondApply(H, again = (sql) => sql) {
  const { bootReplay } = await import('./schema-replay.mjs');
  const { db } = await bootReplay({ upTo: AGAIN_UP_TO });
  try {
    const image = async () => {
      const out = {};
      for (const t of ['hr_unlock_offers', 'hr_hunt_kill_bounds', 'hr_hunt_ground_spawns', 'hr_hunt_grounds', 'hr_hunt_limits', 'hr_hunt_vendor_value', 'hr_hunt_cover_items', 'hr_hunt_world_shape']) {
        out[t] = await one(db, `select md5(coalesce(string_agg(x.r, '|' order by x.r), '')) from (select t::text r from public.${t} t) x`);
      }
      out.functions = await one(db, `select md5(string_agg(p.oid::regprocedure::text || pg_get_functiondef(p.oid), '|' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f'`);
      return JSON.stringify(out);
    };
    const before = await image();
    for (const f of [BOUNDS, OFFERS]) {
      try { await db.exec(again(readFileSync(join(H.ROOT, 'supabase', 'migrations', f), 'utf8'), f)); }
      catch (e) { return [`${f} refused a second apply: ${String(e.message).split('\n')[0].slice(0, 200)}`]; }
    }
    const after = await image();
    return before !== after ? [`a second apply moved something: ${before} -> ${after}`] : [];
  } finally { await db.close().catch(() => {}); }
}

/* HP-4's second apply, made to move a row: each must turn it red (`node tests/house-pelts.mjs --selftest`). */
const AGAIN_MUTANTS = [
  { name: 'the bounds file moves a limit on every apply', again: (sql, f) => (f === BOUNDS ? sql + "\nupdate public.hr_hunt_limits set value = value + 1 where key = 'armour_slots';\n" : sql) },
  { name: 'the offers file moves a price on every apply', again: (sql, f) => (f === OFFERS ? sql + "\nupdate public.hr_unlock_offers set gold = gold + 1 where offer_id = 'property.keep';\n" : sql) },
];

/* THE BEAR BACK IN THE FILL ROWS, as it stood before lane/c-brook-bear: no open ground has a creature only a bigger pull brings since it moved, so
   the words for one are played on a planted tree with this edit (wordsFails `fill`): the bear eighth in both its boxes, past the seven Depth 1 pulls. */
const FILL_BEAR = [['src/data/hunt-grounds.js', "['walking_vine', 'brook_bear'], ['carrion_crow', 'walking_vine', 'glade_poacher', 'carrion_crow', 'carrion_crow', 'walking_vine']",
  "['walking_vine', 'carrion_crow'], ['walking_vine', 'glade_poacher', 'carrion_crow', 'carrion_crow', 'walking_vine', 'brook_bear']"],
['src/data/hunt-grounds.js', "['walking_vine', 'walking_vine'], ['brook_bear', 'walking_vine', 'carrion_crow', 'goblin_sluicer', 'walking_vine', 'carrion_crow']",
  "['walking_vine', 'walking_vine'], ['walking_vine', 'carrion_crow', 'goblin_sluicer', 'walking_vine', 'carrion_crow', 'brook_bear']"]];

/* HP-5, on the tree at `root` (a planted copy for its mutants). `fill`: the tree carries FILL_BEAR, and only the words for a
   creature a bigger pull brings are read (the rest of HP-5 reads the shipped tree). */
async function wordsFails(root, fill = false) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href);
  const F = await imp('src/shell/hunt-ground-facts.js');
  const { sourcesOf } = await imp('src/shell/item-lore.js');
  const { costLines } = await imp('src/shell/windows/house.js');
  const G = await imp('src/data/hunt-grounds.js');
  const out = [];
  const glade = G.HUNT_GROUNDS[GLADE];
  const at = (n) => glade.pockets.some((_, p) => G.pullRows(glade, p, n).some((s) => s.monster === 'brook_bear'));
  const step = { gold: 40000, items: [{ id: 'bear_pelt', qty: 5 }, { id: 'oak_log', qty: 1 }] };
  const shortLine = costLines(step, 50000, [], []).lines.find((l) => l.key === 'bear_pelt');
  const src = sourcesOf('bear_pelt').join('. ');
  const page = F.bigPullLine(GLADE);
  /* NO PARTY WORDS (Tyler 2026-11-11: one pack on Normal for every group): nothing a player reads for the bear says a party brings it */
  for (const [what, words] of [['the tip', src], ['the House', shortLine.where], ['the page', page]]) if (/party/i.test(words)) out.push((fill ? 'fill: ' : '') + what + ' says a party changes Normal: ' + words);
  if (fill) {
    if (at(0) || at(7) || !at(8)) out.push('CONTROL: on the fill tree the engine brings the bear as built ' + at(0) + ', at pull 7 (the Glade\'s Depth 1) ' + at(7) + ', at pull 8 ' + at(8) + ': the words below are for a creature only a deeper pull brings');
    /* Tyler 2026-11-11: "just link the monster fact, don't do the parenthesis", then "say summons": one plain sentence, the name a link to its facts */
    const told = /^Only a harder hunt at Mosslight Glade summons the Brook Bear$/;
    if (!told.test(src)) out.push('fill: the tip\'s Comes from reads: ' + src);
    if (!told.test(shortLine.where) || !shortLine.short) out.push('fill: the House\'s short pelt line reads: ' + shortLine.where);
    const place = F.dropPlaceOf('bear_pelt');
    if (!place || place.kind !== 'monster' || place.id !== 'brook_bear') out.push('fill: the source line\'s link opens ' + JSON.stringify(place) + ', not the Brook Bear\'s facts');
    if (page !== 'A harder hunt summons the Brook Bear.') out.push('fill: the Glade\'s page reads: ' + page);
    const parts = F.bigPullParts(GLADE, (id) => ({ win: 'monster', tab: id }));
    const link = parts.find((p) => typeof p === 'object');
    if (!link || link.words !== 'Brook Bear' || !link.target || link.target.tab !== 'brook_bear' || parts.map((p) => (typeof p === 'string' ? p : p.words)).join('') !== page) out.push('fill: the page\'s line is not the sentence with the name a link to its facts: ' + JSON.stringify(parts));
    if (F.residentsOf(GLADE).some((x) => x.id === 'brook_bear')) out.push('fill: the Glade\'s page lists the bear with the creatures that stand there');
    return out;
  }
  /* THE BEAR STANDS AS BUILT (the designer's ruling 3, 2026-11-10): a hero alone on Normal meets it, and every word says it is simply there. */
  if (!at(0)) out.push('CONTROL: the engine does not bring the bear in the Glade as built: a hero alone on Normal never meets it');
  const there = /^Dropped by (?:.*\b)?Brook Bear\b.* at Mosslight Glade/;
  if (!there.test(src)) out.push('the tip\'s Comes from reads: ' + src);
  if (!there.test(shortLine.where) || !shortLine.short) out.push('the House\'s short pelt line reads: ' + shortLine.where);
  const heldLine = costLines(step, 50000, [{ id: 'bear_pelt', qty: 5 }], []).lines.find((l) => l.key === 'bear_pelt');
  /* the cache tester: what is out on the hunt is named beside a short line, never counted (the server builds from bag and Storage) */
  const outLine = costLines({ gold: 1, items: [{ id: 'cooked_shrimp', qty: 10 }] }, 9, [], [], [{ id: 'cooked_shrimp', qty: 144 }]).lines.find((l) => l.key === 'cooked_shrimp');
  if (!outLine || !outLine.short || !/none in bag or Storage, 144 in the hunt bag/.test(outLine.label)) out.push('a short line with 144 on the hunt reads ' + JSON.stringify(outLine && outLine.label));
  if (heldLine.where) out.push('the House tells a hero holding the pelts where to get them: ' + heldLine.where);
  if (page !== '' || F.bigPullParts(GLADE, () => null).length) out.push('the Glade\'s page still says a harder hunt summons the bear: ' + page);
  const { ITEM_DESC } = await imp('src/data/item-descriptions.js');
  if (/party/i.test(ITEM_DESC.bear_pelt || '')) out.push('the Bear Pelt\'s description says a party brings it: ' + ITEM_DESC.bear_pelt);
  const { MONSTER_TEXT } = await imp('src/data/text/monster.js');
  if (/party/i.test((MONSTER_TEXT || {}).how_pull || '')) out.push('the monster page says a party brings a creature: ' + MONSTER_TEXT.how_pull);
  if (!F.residentsOf(GLADE).some((x) => x.id === 'brook_bear')) out.push('the Glade\'s page leaves the bear out of the creatures that stand there');
  if (F.raresOf(GLADE).every((x) => x.id !== 'bear_claw')) out.push('the Glade\'s Rare list leaves out the Bear Claw');
  if (/pull/.test(F.dropWhereWords('wolf_pelt'))) out.push('an as-built creature\'s item is told to pull more: ' + F.dropWhereWords('wolf_pelt'));
  /* PANEL 2026-11-01: the source line names creatures on open grounds and the ground, for every monster material. */
  const pelt = F.dropWhereWords('wolf_pelt');
  if (!/^Dropped by Briarcoat Wolf and Old Grayjaw at Meadowbrook Thicket, and at /.test(pelt)) out.push('the Wolf Pelt\'s source reads: ' + pelt);
  const { MONSTERS } = await imp('src/data/monsters.js');
  const openIds = new Set(Object.values(G.OPEN_GROUNDS).flatMap((g) => g.pockets.flatMap((p) => (p.pack || p.spawns).concat(p.spawns).map((s) => s.monster))));
  /* AN OPEN KEYED HALL'S BOSS is a creature a player can meet (src/data/boss-halls.js; lane/c-krell-uniques: before it every piece of Lord Krell's
     prize read "grounds that aren't open yet"): his hall is where his pieces come from, named as the hall. A staged hall's boss is still unmet. */
  const BH = await imp('src/data/boss-halls.js');
  const HUNT_NAMES = (await imp('src/data/hunts.js')).HUNT_INDEX;
  for (const g of Object.values(G.OPEN_HALL_GROUNDS)) {
    const boss = BH.hallBossOf(g);
    openIds.add(boss);
    for (const d of MONSTERS[boss].drops || []) {
      const said = F.dropWhereWords(d.id);
      if (!said.includes('Dropped by ' + MONSTERS[boss].name + ' at ' + HUNT_NAMES[g.hunt].name)) out.push('an open hall\'s prize names no source a player can reach: ' + d.id + ' reads ' + JSON.stringify(said));
    }
  }
  for (const [hid, g] of Object.entries(G.HALL_GROUNDS)) if (!G.OPEN_HALL_GROUNDS[hid] && openIds.has(BH.hallBossOf(g))) out.push('CONTROL: a staged hall\'s boss ' + BH.hallBossOf(g) + ' is counted as met');
  const openNames = new Set([...openIds].map((id) => MONSTERS[id].name));
  for (const [mid, m] of Object.entries(MONSTERS)) {
    if (openIds.has(mid) || openNames.has(m.name)) continue;
    for (const d of m.drops || []) if (d && d.id && new RegExp('(?:by |and |, )' + m.name + '(?: at| and|,)').test(F.dropWhereWords(d.id))) out.push('a creature no open ground spawns is named: ' + m.name + ' for ' + d.id);
  }
  const shortSilk = costLines({ gold: 1, items: [{ id: 'silk_thread', qty: 8 }] }, 9, [], []).lines.find((l) => l.key === 'silk_thread');
  if (!/Dropped by .* at Mill Cellar/.test(shortSilk.where)) out.push('the House\'s short Silk Thread names no source: ' + shortSilk.where);
  /* a made good names the job that makes it and the trade Level that opens it (09-crafting 4.17), never a creature no ground spawns */
  const shortPlank = costLines({ gold: 1, items: [{ id: 'oak_plank', qty: 6 }] }, 9, [], []).lines.find((l) => l.key === 'oak_plank');
  if (!/^Made with Woodcrafting \d+$/.test(shortPlank.where)) out.push('the House\'s short Oak Plank reads: ' + shortPlank.where);
  /* The Drops list names materials, with the engine's own chance. */
  const thicket = F.materialsOf('meadowbrook_thicket');
  const wolfRow = thicket.find((x) => x.id === 'wolf_pelt');
  if (!wolfRow || !wolfRow.carriers.includes('Briarcoat Wolf') || !(wolfRow.chance > 0 && wolfRow.chance < 1)) out.push('the Thicket\'s Materials miss the Wolf Pelt: ' + JSON.stringify(thicket));
  /* A PURE SELL ITEM is never called a material: the Grayjaw Whisker, which no recipe, House price, Tempering rung or carry-over spends.
     (The Gray Dewclaw read here until lane/loot-choices 2026-12-12: the Thicket became a Trait home when Rares came from Level 1, and its
     uncommon drops are that Trait's carry parts (src/data/carry-parts.js rule 3), so the dewclaw is now spent and rightly listed.) */
  if (thicket.some((x) => x.id === 'grayjaw_whisker')) out.push('a pure sell item is called a material');
  if (!thicket.some((x) => x.id === 'gray_dewclaw')) out.push('the Thicket\'s Materials leave out the Gray Dewclaw, a part its Trait\'s carry-over spends');
  /* (the Kobolds' Bone Chips: the Bat Wing turned Junk when its only recipes, the spellbook and Adept cloth, were cut, lane/d-drop-homes 2026-11-18) */
  if (!F.materialsOf('millrace_sewer').some((x) => x.id === 'bone_chips') || !F.materialsOf('mill_cellar').some((x) => x.id === 'silk_thread')) out.push('Bone Chips or Silk Thread is on no ground\'s Materials');
  if (F.bigPullLine('mill_cellar') !== '') out.push('a ground with no such creature says: ' + F.bigPullLine('mill_cellar'));
  return out;
}
const WORD_TREES = ['src/shell', 'src/render', 'src/session', 'src/utils', 'src/net', 'src/platform', 'src/app', 'src/social', 'src/world', 'src/hunt-view'];
const WORD_MUTANTS = [
  { name: 'the House forgets what is out on the hunt', edits: [['src/shell/windows/house.js', 'held: short && out.get(it.id) ?', 'held: false ?']] },
  { name: 'the source lists every catalogue creature again', edits: [['src/shell/hunt-ground-facts.js', "return droppedByWords(first.names, groundName(first.g))", "return 'Dropped by ' + listWords(Object.values(MONSTERS).filter((m) => (m.drops || []).some((d) => d && d.id === item)).map((m) => m.name), 99) + ' at ' + groundName(first.g)"]] },
  { name: 'the tip drops the harder hunt (the bear in the fill rows)', fill: true, edits: [...FILL_BEAR, ['src/shell/hunt-ground-facts.js', "return t('hunting.only_a_harder_hunt_at_summons_the'", "return '' && t('hunting.only_a_harder_hunt_at_summons_the'"]] },
  { name: 'the tip says a party summons it again (the bear in the fill rows)', fill: true, edits: [...FILL_BEAR, ['src/shell/hunt-ground-facts.js', "return t('hunting.only_a_harder_hunt_at_summons_the'", "return 'Only a party or a harder hunt at ' + t('hunting.only_a_harder_hunt_at_summons_the'"]] },
  { name: 'the source line links the hunt, not the creature it summons (the bear in the fill rows)', fill: true, edits: [...FILL_BEAR, ['src/shell/hunt-ground-facts.js', ": best ? { kind: 'monster', id: best.id } : null;", ": best ? { kind: 'hunt', hunt: best.g.hunt } : null;"]] },
  { name: 'the House\'s short line drops the source', edits: [['src/shell/windows/house.js', "const places = short ? wherePlaces(it.id) : [];", "const places = [];"]] },
  { name: 'the House tells everyone', edits: [['src/shell/windows/house.js', "const places = short ? wherePlaces(it.id) : [];", 'const places = wherePlaces(it.id);']] },
  { name: 'a hall boss\'s prize comes from nowhere again', edits: [['src/shell/hunt-ground-facts.js', "    if (boss && ((rowsOn(g)[boss] || {}).drops || []).some((d) => d && d.id === item)) standing.push({ g, names: [MONSTERS[boss].name] });\n", '']] },
  { name: 'the source names no ground', edits: [['src/shell/hunt-ground-facts.js', "droppedByWords(first.names, groundName(first.g)) + (more.length", "'Dropped by ' + listWords(first.names) + (more.length"]] },
  { name: 'a material with no drop on Materials: gear-only Drops again', edits: [['src/shell/hunt-ground-facts.js', "(hunt, (d) => (isSpentMaterial(d.id) ? share(d) : 0), at)", "(hunt, () => 0)"]] },
  { name: 'Materials lists a pure sell item', edits: [['src/shell/hunt-ground-facts.js', "(hunt, (d) => (isSpentMaterial(d.id) ? share(d) : 0), at)", "(hunt, () => 1)"]] },
  { name: 'the page names no bear (the bear in the fill rows)', fill: true, edits: [...FILL_BEAR, ['src/shell/hunt-ground-facts.js', "return said.length ? SUMMONS + listWords(said, Infinity) + '.' : '';", "return said.length > 9 ? SUMMONS + listWords(said, Infinity) + '.' : '';"]] },
  { name: 'the page lists the drops in parentheses again (the bear in the fill rows)', fill: true, edits: [...FILL_BEAR, ['src/shell/hunt-ground-facts.js', "const said = bigPullOf(hunt).map((m) => t('hunting.the', { name: m.name }));", "const said = bigPullOf(hunt).map((m) => t('hunting.the', { name: m.name }) + ' (Bear Pelt)');"]] },
  { name: 'the page\'s name is no link (the bear in the fill rows)', fill: true, edits: [...FILL_BEAR, ['src/shell/hunt-ground-facts.js', "{ words: m.name, target: link ? link(m.id) : null }", "m.name"]] },
  { name: 'the Bear Pelt\'s description says a party brings it again', edits: [['src/data/item-descriptions.js', "heavy pelt, from Mosslight Glade.", "heavy pelt, from a party or a harder hunt at Mosslight Glade."]] },
  { name: 'the monster page says a party brings a creature again', edits: [['src/data/text/monster.js', "how_pull: 'summoned only on harder hunts',", "how_pull: 'only with a party or a harder hunt',"]] },
  /* lane/c-brook-bear: the ruling's own claim, and the page that has to follow it by itself */
  { name: 'the bear back in the fill rows: a hero alone on Normal meets none', edits: FILL_BEAR },
  { name: 'the page sends a hero to a party for a creature that stands there', edits: [['src/shell/hunt-ground-facts.js', '.filter((id) => !here[id]).sort()', '.filter(() => true).sort()']] },
];

/* THE PLANTED DEFECTS: each runs inside its arm's transaction, before the arm. `js` plants on the edge's own data. */
const MUTANTS = {
  bear_has_no_pelt: { arm: 'HP-2', why: 'the bug Andy hit: the bear drops no pelt, so nothing can pay the Keep',
    js: (M) => { const b = M.MONSTERS.brook_bear; const was = b.drops; b.drops = was.filter((d) => d.id !== 'bear_pelt'); return () => { b.drops = was; }; } },
  bound_forgets_pelt: { arm: 'HP-2', why: 'the 10-29 class: the kill bound omits the drop, a window with a pelt is refused value_over',
    ddl: "update public.hr_hunt_kill_bounds set drops = drops - 'bear_pelt'" },
  castle_on_scales: { arm: 'HP-3', why: 'the Castle is sold for dragon scales again, an item nothing drops',
    ddl: `update public.hr_unlock_offers set items = items || '{"dragon_scale": 4}'::jsonb where offer_id = 'property.castle'` },
  castle_held: { arm: 'HP-3', why: 'the Castle is held again: the House stops at the Keep',
    ddl: `update public.hr_unlock_offers set refusal = 'held:its_materials_have_no_source_yet', gold = null, items = null, req_property_tier = null where offer_id = 'property.castle'` },
  /* planted on the Garden: the Shrine is held whole since 1011-approved-rows-unlock-offers (its room not built yet), and the Forge since
     the bench cut (a bench room), so a plant on their rungs moves nothing the House shows (both missed on next run 44863151394, and on
     the Forge after the cut) */
  rung5_held: { arm: 'HP-3', why: 'a fifth rung is held again: the Garden stops at four',
    ddl: `update public.hr_unlock_offers set refusal = 'held:its_materials_have_no_source_yet', gold = null, items = null, req_property_tier = null where offer_id = 'room.garden.5'` },
  rung_needs_dead_item: { arm: 'HP-3', why: 'a visible rung costs an item nobody can hold',
    ddl: `update public.hr_unlock_offers set items = items || '{"dragon_gem": 1}'::jsonb where offer_id = 'room.garden.3'` },
  trophy_sells: { arm: 'HP-3', why: 'the Trophy Room sells a rung again: a wall that hangs nothing',
    ddl: `update public.hr_unlock_offers set refusal = null, gold = 2000, items = '{"wolf_pelt": 5}'::jsonb, req_property_tier = 4 where offer_id = 'room.trophy.1'` },
  owner_loses_room: { arm: 'HP-3', why: 'the hold carries no held: reason, and the owner\'s Trophy Room drops out of the House',
    ddl: `update public.hr_unlock_offers set refusal = 'withheld' where unlock_id = 'room:trophy'` },
  keep_asks_more: { arm: 'HP-1', why: 'the Keep\'s price drifts past what the hero earned',
    ddl: `update public.hr_unlock_offers set items = items || '{"bear_pelt": 500}'::jsonb where offer_id = 'property.keep'` },
};

async function runArm(db, H, M, id, mutant) {
  await db.query('begin');
  let undo = null;
  try {
    if (mutant && mutant.js) undo = mutant.js(M);
    if (mutant && mutant.ddl) await db.query(mutant.ddl);
    return await ARMS[id](db, H, M);
  } finally {
    if (undo) undo();
    await db.query('rollback');
  }
}

async function main() {
  const { bootReplay } = await import('./schema-replay.mjs');
  const { HARNESS: H } = await import('./hunt-sessions-settle.mjs');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(1); }
  await H.pinDice(db);
  const M = await H.loadEdge(H.ROOT);
  if (process.argv.includes('--selftest')) {
    let missed = 0;
    for (const [id, m] of Object.entries(MUTANTS)) {
      let p;
      try { p = await runArm(db, H, M, m.arm, m); } catch (e) { p = ['threw: ' + String(e && e.message).slice(0, 200)]; }
      console.log(`  ${p.length ? 'CAUGHT' : 'MISSED'} ${id} [${m.arm}]: ${m.why}${p.length ? ' (' + p[0].slice(0, 110) + ')' : ''}`);
      if (!p.length) missed++;
    }
    for (const mu of WORD_MUTANTS) {
      const p = plant(mu.edits, WORD_TREES);
      let f;
      try { f = await wordsFails(p.root, mu.fill === true); } catch (e) { f = ['threw: ' + String(e && e.message).slice(0, 200)]; } finally { p.done(); }
      console.log(`  ${f.length ? 'CAUGHT' : 'MISSED'} ${mu.name} [HP-5]${f.length ? ' (' + f[0].slice(0, 110) + ')' : ''}`);
      if (!f.length) missed++;
    }
    for (const mu of AGAIN_MUTANTS) {
      let f;
      try { f = await secondApply(H, mu.again); } catch (e) { f = ['threw: ' + String(e && e.message).slice(0, 200)]; }
      const real = f.filter((x) => x.startsWith('a second apply moved'));
      console.log(`  ${real.length ? 'CAUGHT' : 'MISSED'} ${mu.name} [HP-4]${f.length ? ' (' + f[0].slice(0, 110) + ')' : ''}`);
      if (!real.length) missed++;
    }
    console.log(`house-pelts --selftest: ${Object.keys(MUTANTS).length + WORD_MUTANTS.length + AGAIN_MUTANTS.length} mutants, ${missed} missed`);
    process.exit(missed ? 1 : 0);
  }
  const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);
  const ids = Object.keys(ARMS).filter((k) => !only || only.split(',').includes(k));
  let bad = 0;
  for (const id of ids) {
    let p;
    try { p = await runArm(db, H, M, id, null); } catch (e) { p = ['threw: ' + String(e && e.stack || e).slice(0, 500)]; }
    if (p.length) { bad++; for (const m of p) console.error(`✗ ${id}: ${m}`); } else console.log(`✓ ${id}`);
  }
  if (!only || only.split(',').includes('HP-5')) {
    const f = await wordsFails(H.ROOT);
    /* the words for a creature only a bigger pull brings, on a planted tree with the bear back in the fill rows */
    const p = plant(FILL_BEAR, WORD_TREES);
    try { f.push(...await wordsFails(p.root, true)); } catch (e) { f.push('fill tree threw: ' + String(e && e.message).slice(0, 200)); } finally { p.done(); }
    if (f.length) { bad++; for (const m of f) console.error(`✗ HP-5: ${m}`); } else console.log('✓ HP-5');
  }
  console.log(bad ? `house-pelts: ${bad} arm(s) red` : 'house-pelts: green');
  process.exit(bad ? 1 : 0);
}

if (isMain(import.meta.url)) main();
