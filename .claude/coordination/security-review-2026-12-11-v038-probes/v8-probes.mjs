#!/usr/bin/env node
// .claude/coordination/security-review-2026-12-11-v038-probes/v8-probes.mjs
// SECURITY REVIEW 2026-12-11, v0.3.8 (origin/set/v0.3.8 dd82e02f50; lane/tally-own-take 7b12037c77 merged for V8-7): the reviewer's
// probes on the replayed chain (PGlite, tests/schema-replay.mjs, the whole chain in this tree), every client press as the CLIENT ROLE
// (`authenticated`, the JWT subject), every engine door as `hr_engine`, a forged engine as a tampered commit through the real
// hr_hunt_apply_instance (tests/hunt-sessions-settle.mjs HARNESS: readHuntSettle / proposeHuntSettle / commitHuntSettle).
//
//   node .claude/coordination/security-review-2026-12-11-v038-probes/v8-probes.mjs              every probe
//   node .claude/coordination/security-review-2026-12-11-v038-probes/v8-probes.mjs --only=V8-1  one probe
//
// Each probe prints HELD (the defence stood), FOUND (an exploit or defect reproduced), ACCEPTED (a weakness reproduced that this review
// rules acceptable, with its bound), INFO (a measured bound for the residual-risk statement) or SKIP (its files are not on this chain).
// Exit 1 if any probe is FOUND, THREW or HARNESS.
//   V8-1  1200/1201 the yard's XP bound per skill through the real commit: Defense at the old engine's rate and one past its bound refused,
//         the shipped engine lands; Melee keeps 30,000; the per-window carry slack measured (a forged engine's ceiling)
//   V8-2  1205 a full bag at the door: refused bag_full with nothing written; a client-set hr.training opens no hunting ground; training opens
//   V8-3  1198 a Tower weapon's fixed Trait: played once when worn (the key rule), never a carry-over target, never a found piece's base,
//         every fixed Trait on its own slot, the catalogue unreadable to clients
//   V8-4  prize-fit.js: over Krell's 16 rows, every way and Level: the sure roll always lands exactly one TABLE row on ONE draw, a unique's
//         slice never grows, the everyday roll never narrows, an unknown worn item narrows nothing; the steering a way buys (INFO)
//   V8-5  S-93 the company wear: hr_company_wear_apply closed to every client role; a forged engine line naming an item the hero does not own
//         dresses nothing
//   V8-6  1204 applied a second time over a hero and an account holding the renamed item: nothing moves but the name
//   V8-7  1202/1203 (merged tree only): a standing take never on another account's hero, never re-pointed by another account, never mid-hunt,
//         never after a No thanks or a leave, lands at the door in town with no new ask; a full bag's refused door lands nothing; the follow
//         path writes another account's weight (INFO)
//   V8-8  authority: every definer pins search_path, grant hygiene quiet, the restated and new bodies and catalogues closed to clients
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bootReplay, closeReplays, ROOT } from '../../../tests/schema-replay.mjs';

const ONLY = (process.argv.find((x) => x.startsWith('--only=')) || '').slice(7);
const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const rows = async (db, sql, params) => (await db.query(sql, params)).rows;
const U = (n) => '000000c8-0000-4000-a000-' + n.toString(16).padStart(12, '0');

async function asClient(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
async function asEngine(db, sql, params) {
  await db.exec('set role hr_engine');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; } finally { await db.exec('reset role'); }
}
const clearRate = (db, uid) => db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);

/* a plain hero (or several) of a fresh account, idle in town */
async function account(db, uid, { heroes = 1 } = {}) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'v8-probes') on conflict (user_id) do nothing`, [uid]);
  for (let s = 0; s < heroes; s++) {
    const c = await asClient(db, uid, 'select public.hr_create_character($1)', [s]);
    if (!c || !(c.ok === true || c.created === true)) throw new Error('HARNESS: hr_create_character(' + s + ') refused ' + JSON.stringify(c).slice(0, 200));
    await db.query("update public.player_state set active_kind = 'idle', active_id = null, presence_quiet = true where user_id = $1 and slot = $2", [uid, s]);
  }
}
const put = (db, uid, item, qty, slot = 0) => db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $4, $2, $3)
  on conflict (user_id, slot, item_id) do update set qty = excluded.qty`, [uid, item, qty, slot]);
const fillBag = (db, uid, slot = 0) => db.query(`insert into public.player_inventory (user_id, slot, item_id, qty)
  select $1, $2, i.item_id, 1 from public.hr_items i
   where not exists (select 1 from public.player_inventory pi where pi.user_id = $1 and pi.slot = $2 and pi.item_id = i.item_id)
   order by i.item_id
   limit greatest(0, (select bank_cap from public.player_state where user_id = $1 and slot = $2) - (select count(*) from public.player_inventory where user_id = $1 and slot = $2))`, [uid, slot]);
const ts = (ms) => `to_timestamp(${ms / 1000})`;
async function moveClock(db, sid, huntFromMs, settledMs) {
  const inst = await one(db, 'select instance_id from public.hunt_sessions where id = $1', [sid]);
  await db.query(`update public.hunt_sessions set entered_at = ${ts(huntFromMs)} - interval '1 minute', hunt_from = ${ts(huntFromMs)}, settled_to = ${ts(settledMs)}, next_swing_at = ${ts(settledMs)} where id = $1`, [sid]);
  await db.query(`update public.hunt_instances set settled_to = ${ts(settledMs)}, next_swing_at = ${ts(settledMs)} where id = $1`, [inst]);
}
let EDGE = null;
async function edge() {
  if (!EDGE) { const H = (await import('../../../tests/hunt-sessions-settle.mjs')).HARNESS; EDGE = { H, M: await H.loadEdge(H.ROOT) }; }
  return EDGE;
}
/* a Level `level` hero with gold (the settle harness's own fixture), committed */
async function trainee(db, uid, level = 20) {
  const { H, M } = await edge();
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'v8-probes') on conflict (user_id) do nothing`, [uid]);
  await db.query('begin');
  try { await H.character(db, M, uid, { level, inv: { cooked_shrimp: 50 }, gold: 1000000 }); await db.query('commit'); } catch (e) { await db.query('rollback'); throw e; }
  await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
}
const feeOf = async (db, uid, skill) => Number(await one(db, `select public.hr_training_fee(public.hr_skill_level($2, coalesce((select xp from public.player_skills
  where user_id = $1 and slot = 0 and skill_id = $2), 0)))`, [uid, skill]));
const errOf = (v) => (v && (v.error || (v.ok === true ? 'ok' : JSON.stringify(v).slice(0, 80)))) || String(v);

const results = [];
const say = (id, verdict, line) => { results.push({ id, verdict, line }); console.log(`${id.padEnd(5)} ${verdict.padEnd(8)} ${line}`); };

const PROBES = {
  /* V8-1 (1200/1201): the window's bound is the ground's rate. A Defense window the old engine would send (30,000 an hour for every skill: 500
     XP in 60 s) and one past the new bound (floor(4,500 x 60 s) + 1 = 76, so 77) are refused value_over through the real commit; the shipped
     engine's window lands; Melee keeps the rules' rate (502 refused, the engine's lands). Then the bound itself over window lengths: the
     "+1 for the carry" is per window, so a forged engine that cut windows at the swing (2 s) is held to 3 a window (INFO) */
  async 'V8-1'(db) {
    const { H, M } = await edge();
    await db.query('update public.hr_hunt_config set enabled = true where id');
    const A = Date.UTC(2026, 9, 25, 12, 0, 0), WIN = 60000, exec = H.makeExec(db);
    const OVER = /"value_over".*"what": ?"training"/;
    const out = [];
    for (const [uid, skill, rate] of [[U(0x8101), 'defense', 4500], [U(0x8102), 'melee', 30000]]) {
      await trainee(db, uid);
      await clearRate(db, uid);
      const v = await asClient(db, uid, 'select public.hr_training_start(0, $1, $2, $3, $4::uuid)', [skill, 'yard', await feeOf(db, uid, skill), idem()]);
      if (!v || v.ok !== true) return say('V8-1', 'HARNESS', `${skill} start answered ${JSON.stringify(v).slice(0, 200)}`);
      await moveClock(db, v.session_id, A - 10 * 60000, A);
      const cap = Math.floor(rate * WIN / 3600000) + 1;
      const commit = async (xp) => {
        await db.query('update public.hunt_sessions set refusals = 0 where id = $1', [v.session_id]);
        await db.query('update public.hunt_instances set refusals = 0 where id = (select instance_id from public.hunt_sessions where id = $1)', [v.session_id]);
        const plan = await M.HS.readHuntSettle({ exec, user: uid, slot: 0, atMs: A + WIN }, 'tick');
        if (plan.answer) return { read: plan.answer.reason };
        const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
        const d = p.commit.members[0].delta;
        const honest = d.xp ? d.xp[skill] : null;
        if (xp !== null) d.xp = { ...(d.xp || {}), [skill]: xp };
        const res = await M.HS.commitHuntSettle(exec, { ...p.commit, project: null });
        return { honest, ok: !!res && res.ok === true, over: OVER.test(JSON.stringify(res)), raw: JSON.stringify(res).slice(0, 160) };
      };
      const xp0 = Number(await one(db, 'select coalesce((select xp from public.player_skills where user_id = $1 and slot = 0 and skill_id = $2), 0)', [uid, skill]));
      const old = skill === 'defense' ? await commit(500) : null;
      const over = await commit(cap + 1);
      const clean = await commit(null);
      const xp1 = Number(await one(db, 'select coalesce((select xp from public.player_skills where user_id = $1 and slot = 0 and skill_id = $2), 0)', [uid, skill]));
      out.push({ skill, cap, old, over, clean, gained: xp1 - xp0 });
    }
    /* the quote and the section read the ground's rate */
    const q = await one(db, `select public.hr_training_quote($1, 0, 'defense', 'yard')`, [U(0x8101)]);
    const sec = await one(db, 'select public.hr_training_section($1, 0)', [U(0x8101)]);
    const secDef = (sec && sec.quotes || []).find((x) => x.skill === 'defense');
    /* the bound over window lengths, the function alone (owner): the cap lands, one more is refused */
    const slack = [];
    await db.query('begin');
    try {
      for (const L of [2000, 10000, 60000, 3600000]) {
        const cap = Math.floor(4500 * L / 3600000) + 1;
        const tryXp = async (xp) => {
          await db.query('savepoint s');
          try {
            await db.query(`select public.hr_training_window($1::uuid, 0, 'training_yard_defense', now() - make_interval(secs => $2::double precision / 1000), now(), $3::jsonb)`,
              [U(0x8101), L, JSON.stringify({ journal: { kind: 'combat', meta: { kills: 0 } }, xp: { defense: xp } })]);
            await db.query('release savepoint s'); return 'ok';
          } catch (e) { await db.query('rollback to savepoint s'); return String(e.message).split(/[\n:]/)[0]; }
        };
        slack.push({ L, cap, at: await tryXp(cap), past: await tryXp(cap + 1), perHour: Math.round(cap * 3600000 / L) });
      }
    } finally { await db.query('rollback'); }
    const D = out[0], Me = out[1];
    const held = D.old && !D.old.ok && D.old.over && !D.over.ok && D.over.over && D.clean.ok && D.gained >= 74 && D.gained <= 76
      && !Me.over.ok && Me.over.over && Me.clean.ok && Me.gained >= 499 && Me.gained <= 501
      && q && Number(q.xp_per_hour) === 4500 && secDef && Number(secDef.xp_h) === 4500
      && slack.every((s) => s.at === 'ok' && s.past === 'value_over');
    say('V8-1', held ? 'HELD' : 'FOUND',
      `Defense 60 s: the old engine's 500 ${D.old && (D.old.ok ? 'LANDED' : D.old.over ? 'value_over' : D.old.raw)}, ${D.cap + 1} ${D.over.ok ? 'LANDED' : D.over.over ? 'value_over' : D.over.raw},`
      + ` the shipped engine's ${D.clean.honest} ${D.clean.ok ? 'landed' : D.clean.raw} (+${D.gained}); Melee ${Me.cap + 1} ${Me.over.ok ? 'LANDED' : Me.over.over ? 'value_over' : Me.over.raw},`
      + ` the engine's ${Me.clean.honest} ${Me.clean.ok ? 'landed' : Me.clean.raw} (+${Me.gained}); quote ${q && q.xp_per_hour}, section ${secDef && secDef.xp_h}.`
      + ` INFO the bound a window (Defense): ${slack.map((s) => `${s.L / 1000} s cap ${s.cap} (${s.at}/${s.past}) = ${s.perHour}/h`).join(', ')}`);
  },

  /* V8-2 (1205): a hero at its bag cap is refused at the door with the server's numbers, nothing written; a client that could set
     hr.training (PostgREST cannot; shown here as if it could) still opens no hunting ground; a training session (it picks nothing up) opens */
  async 'V8-2'(db) {
    await db.query('update public.hr_hunt_config set enabled = true where id');
    const uid = U(0x8201);
    await trainee(db, uid);
    await fillBag(db, uid);
    const cap = Number(await one(db, 'select bank_cap from public.player_state where user_id = $1 and slot = 0', [uid]));
    const used = Number(await one(db, 'select count(*) from public.player_inventory where user_id = $1 and slot = 0', [uid]));
    const count = async () => ({ ledger: Number(await one(db, 'select count(*) from public.player_ledger where user_id = $1', [uid])),
      sessions: Number(await one(db, 'select count(*) from public.hunt_sessions where user_id = $1', [uid])) });
    const c0 = await count();
    const ground = 'meadowbrook_thicket';
    await clearRate(db, uid);
    const e1 = await asClient(db, uid, `select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid)`, [ground, idem()]);
    /* as if a client could set the GUC (PostgREST cannot: set_config is pg_catalog's, no exposed schema holds it): the bag's exemption
       still needs a training ground */
    await clearRate(db, uid);
    const e2 = await asClient(db, uid, `select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid) from (select set_config('hr.training', $1, true)) g`, [ground, idem()]);
    const c1 = await count();
    /* the yard's own door, in one transaction with a read after it: the session opens on the full bag and the door clears hr.training */
    await clearRate(db, uid);
    await db.query('begin');
    let tr, guc;
    try {
      tr = await asClient(db, uid, 'select public.hr_training_start(0, $1, $2, $3, $4::uuid)', ['melee', 'yard', await feeOf(db, uid, 'melee'), idem()]);
      guc = await one(db, "select current_setting('hr.training', true)");
      await db.query('commit');
    } catch (e) { await db.query('rollback'); throw e; }
    const c2 = await count();
    await db.query("update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1 and ended_at is null", [uid]);
    await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = 0", [uid]);
    /* PRE-EXISTING (2027-04-16, INFO): the training ground's one door IS that GUC; set, Enter opens the yard with no fee */
    await clearRate(db, uid);
    const e3 = await asClient(db, uid, `select public.hr_hunt_enter(0, 'training_yard_melee', '[]'::jsonb, 0, null, $1::uuid) from (select set_config('hr.training', 'training_yard_melee', true)) g`, [idem()]);
    const held = used === cap && e1 && e1.error === 'bag_full' && Number(e1.cap) === cap && Number(e1.used) === cap && e2 && e2.error === 'bag_full'
      && c1.ledger === c0.ledger && c1.sessions === c0.sessions && tr && tr.ok === true && c2.sessions === c0.sessions + 1 && (guc === '' || guc === null);
    say('V8-2', held ? 'HELD' : 'FOUND', `bag ${used} of ${cap}: Enter ${errOf(e1)} {used ${e1 && e1.used}, cap ${e1 && e1.cap}}; with hr.training set to that ground ${errOf(e2)};`
      + ` ledger rows ${c0.ledger} -> ${c1.ledger}, sessions ${c0.sessions} -> ${c1.sessions}; the yard's own start ${errOf(tr)} (sessions ${c2.sessions}), hr.training after it "${guc}".`
      + ` INFO (2027-04-16, pre-existing): with hr.training set by the caller, Enter on the yard answers ${errOf(e3)}: the one door is a GUC only the server sets`);
  },

  /* V8-3 (1198): the 28 Tower weapons' Traits */
  async 'V8-3'(db) {
    const u = U(0x8301);
    await db.query('begin');
    try {
      await account(db, u);
      await db.query(`update public.hr_flags set enabled = true where key in ('trait_pieces', 'carry_over')`);
      const fixed = Number(await one(db, 'select count(*) from public.hr_piece_fixed'));
      await db.query(`insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', 'bierguard_sword')
        on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id`, [u]);
      const worn = await one(db, 'select public.hr_worn_traits_of($1, 0)', [u]);
      /* a Rare weapon piece the hero owns, its Trait carried onto a Tower weapon: refused not_plain (the quote and the press) */
      const p = await one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
        values ($1, 0, 'rune_sword', 'weapon', 80, 'rare', '[{"id": "rams_head", "rank": 1}]'::jsonb, 'krells_hold', 0, 1, gen_random_uuid(), 1, 1) returning id`, [u]);
      await put(db, u, 'tollkeepers_sword', 1);
      await db.query('insert into public.account_wallet as w (user_id, gold) values ($1, 100000000) on conflict (user_id) do update set gold = excluded.gold', [u]);
      await clearRate(db, u);
      const quotes = await asClient(db, u, 'select public.hr_carry_quotes(0, $1::uuid)', [p]);
      /* the read lists every bag base of the slot with its own quote; the Tower weapon's must be a refusal, never a price */
      const listed = ((quotes && quotes.targets) || []).find((x) => x.base === 'tollkeepers_sword');
      const offered = !!listed && !!listed.quote && listed.quote.ok === true;
      await clearRate(db, u);
      const press = await asClient(db, u, 'select public.hr_carry_over(0, $1::uuid, $2, 1000000, $3::uuid)', [p, 'tollkeepers_sword', idem()]);
      const target = await one(db, `select public.hr_carry_target($1, 0, (select t from public.trait_pieces t where t.id = $2::uuid), 'tollkeepers_sword')`, [u, p]);
      /* the land's bases never name a fixed item; every fixed Trait sits on an item of its own slot */
      const overlap = Number(await one(db, 'select count(*) from public.hr_piece_bases b join public.hr_piece_fixed f on f.item_id = b.item_id'));
      const wrongSlot = await rows(db, `select f.item_id, f.trait_id from public.hr_piece_fixed f join public.hr_piece_traits t on t.trait_id = f.trait_id
        where not exists (select 1 from public.hr_item_slots s join public.hr_carry_slots c on c.equip_slot = s.equip_slot where s.item_id = f.item_id and c.trait_slot = t.slot)`);
      const reads = [];
      for (const r of ['anon', 'authenticated']) for (const t of ['hr_piece_fixed', 'hr_piece_bases', 'hr_piece_traits'])
        if (await one(db, 'select has_table_privilege($1, $2, \'select\')', [r, 'public.' + t])) reads.push(`${r} reads ${t}`);
      const { wornTraitsOf } = await import('../../../src/core/hunt/trait-rules.js');
      const keyRule = wornTraitsOf([{ id: 'worrier', rank: 3 }, { id: 'worrier', rank: 3 }, { id: 'worrier', rank: 1 }, { id: 'worrier', rank: 4 }]);
      const held = fixed === 29 && JSON.stringify(worn) === '[{"id":"worrier","rank":3}]' && listed && !offered && press && press.ok !== true && target && target.error === 'not_plain'
        && overlap === 0 && wrongSlot.length === 0 && !reads.length && JSON.stringify(keyRule) === '[{"id":"worrier","rank":3}]';
      say('V8-3', held ? 'HELD' : 'FOUND', `hr_piece_fixed ${fixed} rows; a worn Bierguard Sword plays ${JSON.stringify(worn)}; the carry read lists the Toll-Keeper's Sword as`
        + ` ${listed ? errOf(listed.quote) : 'absent'} (priced ${offered}), the press ${errOf(press)},`
        + ` the rule ${errOf(target)}; bases that are fixed items ${overlap}; fixed Traits off their slot ${wrongSlot.length}; ${reads.length ? reads.join(', ') : 'no client reads the catalogue'};`
        + ` the engine's key rule over [III, III, I, IV] keeps ${JSON.stringify(keyRule)}`);
    } finally { await db.query('rollback'); }
  },

  /* V8-4 (prize-fit.js, the engine): pure, no database */
  async 'V8-4'() {
    const { prizeSlices, rollPrize } = await import('../../../src/core/drops.js');
    const { prizeFitOf } = await import('../../../src/core/prize-fit.js');
    const { MONSTERS } = await import('../../../src/data/monsters.js');
    const { ITEMS } = await import('../../../src/data/items.js');
    const rows0 = MONSTERS.lord_krell.drops;
    const ids = new Set(rows0.map((r) => r.id));
    const weapons = ['dawn_sword', 'dawn_warhammer', 'dawn_hatchets', 'duskwood_bow', 'duskwood_crossbow', 'duskwood_staff', 'duskwood_wand', 'iron_sword', 'not_an_item', null];
    const weights = { heavy: ['dawn_helm', 'dawn_platebody'], medium: ['dawnhide_helmet', 'dawnhide_body'], light: ['duskweave_helmet', 'duskweave_body'], none: [] };
    const offs = [null, 'runebound_shield', 'duskwood_codex'];
    const bad = []; let ways = 0, top = 0, topWay = '', evMin = Infinity, evMax = 0;
    const plain = prizeSlices(rows0, true);
    const evOf = (sl) => sl.reduce((s, d) => s + d.ch * ((ITEMS[d.id] && ITEMS[d.id].v) || 0), 0);
    const evPlain = evOf(plain);
    for (const w of weapons) for (const [wt, armour] of Object.entries(weights)) for (const off of offs) for (const level of [60, 88, 110]) {
      const equipment = {};
      if (w) equipment.weapon = w;
      if (armour.length) { equipment.helmet = armour[0]; equipment.body = armour[1]; }
      if (off) equipment.shield = off;
      ways++;
      const fit = prizeFitOf(rows0, { equipment, level });
      const sl = prizeSlices(rows0, true, fit);
      const sum = sl.reduce((s, d) => s + d.ch, 0);
      if (Math.abs(sum - 1) > 1e-9) bad.push(`${w}/${wt}/${off}/L${level}: the sure roll sums ${sum}`);
      sl.forEach((d, i) => {
        if (d.ch < 0 || !ids.has(d.id)) bad.push(`${w}/${wt}: a slice ${d.id} ${d.ch}`);
        if (rows0[i].first !== true && d.ch !== 0 && d.ch !== rows0[i].ch) bad.push(`${w}/${wt}: the unique ${d.id} moved ${rows0[i].ch} -> ${d.ch}`);
        if (rows0[i].first === true && d.ch > top) { top = d.ch; topWay = `${w}/${wt}/${off}/L${level} -> ${d.id}`; }
      });
      const every = prizeSlices(rows0, false, fit), everyPlain = prizeSlices(rows0, false);
      if (JSON.stringify(every) !== JSON.stringify(everyPlain)) bad.push(`${w}/${wt}: the everyday roll narrowed`);
      if ((w === 'not_an_item' || w === null) && fit !== null) bad.push(`${w}: an unknown or missing weapon narrowed the roll`);
      for (const u of [0, 0.25, 0.5, 0.75, 0.999999, 0.9999999999999999]) {
        let draws = 0;
        const ev = rollPrize(rows0, { next: () => { draws++; return u; } }, true, fit);
        if (draws !== 1 || !ev || !ids.has(ev.id)) bad.push(`${w}/${wt}/u${u}: ${draws} draws, landed ${ev && ev.id}`);
      }
      const e = evOf(sl); evMin = Math.min(evMin, e); evMax = Math.max(evMax, e);
    }
    say('V8-4', bad.length ? 'FOUND' : 'HELD', bad.length ? bad.slice(0, 6).join('; ')
      : `${ways} ways x Levels: every sure roll sums to 1 over table rows only, one draw each, the two uniques never past their 3%, the everyday roll unchanged, an unknown`
        + ` weapon narrows nothing. INFO steering: the most one way concentrates a first row is ${(top * 100).toFixed(1)}% (${topWay}, plain ${(plain[0].ch * 100).toFixed(1)}%);`
        + ` vendor EV of the sure roll ${Math.round(evMin)} to ${Math.round(evMax)} gold by way (plain ${Math.round(evPlain)}), once a hero a boss, ever`);
  },

  /* V8-5 (S-93): the company wear's server half */
  async 'V8-5'(db) {
    const u = U(0x8501);
    await db.query('begin');
    try {
      await account(db, u);
      const fn = 'public.hr_company_wear_apply(uuid,integer[],jsonb,uuid)';
      const g = {};
      for (const r of ['anon', 'authenticated', 'service_role', 'hr_engine']) g[r] = await one(db, 'select has_function_privilege($1, $2::regprocedure, \'execute\')', [r, fn]);
      const before = await one(db, `select item_id from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = 'weapon'`, [u]);
      /* an unowned weapon whose requirement the hero meets (no Level or skill asked), so only ownership can refuse it; and a Tower weapon */
      const free = await one(db, `select s.item_id from public.hr_item_slots s join public.hr_items i on i.item_id = s.item_id
        where s.equip_slot = 'weapon' and coalesce(i.req_lv, 0) <= 1 and s.item_id is distinct from $2
          and not exists (select 1 from public.player_inventory b where b.user_id = $1 and b.item_id = s.item_id) order by s.item_id limit 1`, [u, before]);
      const tries = [];
      for (const item of [free, 'bierguard_sword']) {
        const r = await asEngine(db, 'select public.hr_company_wear_apply($1::uuid, $2::text::int[], $3::text::jsonb, $4::uuid)',
          [u, '{0}', JSON.stringify([{ slot: 0, equip_slot: 'weapon', item }]), idem()]);
        tries.push(`${item}: ${JSON.stringify(r && r.heroes)}`);
      }
      const after = await one(db, `select item_id from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = 'weapon'`, [u]);
      const held = !g.anon && !g.authenticated && !g.service_role && g.hr_engine && free && after === before;
      say('V8-5', held ? 'HELD' : 'FOUND', `hr_company_wear_apply executable: anon ${g.anon}, authenticated ${g.authenticated}, service_role ${g.service_role}, hr_engine ${g.hr_engine};`
        + ` forged engine lines wearing items the hero does not own: ${tries.join(' | ')}; the weapon ${before} -> ${after}`);
    } finally { await db.query('rollback'); }
  },

  /* V8-6 (1204): its second apply over goods of the renamed item */
  async 'V8-6'(db) {
    const u = U(0x8601);
    await account(db, u);
    await put(db, u, 'crown_shard', 7);
    await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 3) on conflict (user_id, item_id) do update set qty = excluded.qty', [u, 'crown_shard']);
    const snap = async () => JSON.stringify({
      inv: await rows(db, 'select item_id, qty from public.player_inventory where user_id = $1 order by item_id', [u]),
      bank: await rows(db, 'select item_id, qty from public.account_bank where user_id = $1 order by item_id', [u]),
      ledger: Number(await one(db, 'select count(*) from public.player_ledger')),
      items: Number(await one(db, 'select count(*) from public.hr_items')),
      row: await one(db, `select to_jsonb(i) - 'name' from public.hr_items i where i.item_id = 'crown_shard'`) });
    const s0 = await snap();
    await db.exec(readFileSync(join(ROOT, 'supabase/migrations/1204-grate-iron-sliver-items-catalogue.generated.sql'), 'utf8'));
    const s1 = await snap();
    const name = await one(db, `select name from public.hr_items where item_id = 'crown_shard'`);
    say('V8-6', s0 === s1 && name === 'Grate-Iron Sliver' ? 'HELD' : 'FOUND', s0 === s1
      ? `a second apply moved nothing (bag 7 and Storage 3 of the item kept, no ledger row, ${JSON.parse(s1).items} items, the row equal but its name "${name}")`
      : `before ${s0.slice(0, 300)} after ${s1.slice(0, 300)}`);
  },

  /* V8-7 (1202/1203, the merged tree only) */
  async 'V8-7'(db) {
    if (!(await one(db, "select to_regclass('public.hr_role_weights') is not null"))) return say('V8-7', 'SKIP', '1202/1203 are not on this chain (lane/tally-own-take unmerged)');
    const A = U(0x87a1), D = U(0x87d4);
    const ground = 'meadowbrook_thicket';
    await db.query('update public.hr_hunt_config set enabled = true where id');
    await db.query('begin');
    try {
      await account(db, A, { heroes: 3 }); await account(db, D);
      await db.query(`insert into public.hero_tally (user_id, slot, weight) values ($1, 0, 'light'), ($1, 2, 'light') on conflict (user_id, slot) do update set weight = excluded.weight`, [A]);
      await db.query('delete from public.hero_tally where (user_id = $1 and slot = 1) or user_id = $2', [A, D]);
      const heldMax = Number(await one(db, 'select held_max from public.hr_tally_config where only_row'));
      const open = (await rows(db, `select t.task_id, t.target from public.hr_tally_tasks t join public.hr_hunt_grounds g on g.hunt_id = t.hunt_id
        where g.ends_at_level is null and not t.party order by t.ord, t.task_id`));
      if (open.length < heldMax + 3) return say('V8-7', 'HARNESS', `only ${open.length} open tasks for ${heldMax} places`);
      const [T, T2, T3] = open.slice(-3).map((x) => x.task_id);
      const fillers = open.slice(0, heldMax);
      for (let i = 0; i < fillers.length; i++) {
        await db.query('insert into public.hero_tally_tasks (user_id, slot, place, task_id, target) values ($1, 2, $2, $3, $4)', [A, i + 1, fillers[i].task_id, fillers[i].target]);
      }
      const party = await one(db, 'select public.hr_party_open($1, 0)', [A]);
      await db.query('select public.hr_party_seat_into($1, $2, 1)', [party, A]);
      await db.query('select public.hr_party_seat_into($1, $2, 2)', [party, A]);
      await db.query('select public.hr_party_seat_into($1, $2, 0)', [party, D]);
      await db.query('update public.hunt_parties set hunt_id = $2 where id = $1', [party, ground]);
      const ask = (uid, slot, task) => rows(db, 'select id, from_user, from_slot, reason, at, declined_at from public.hero_tally_asks where user_id = $1 and slot = $2 and task_id = $3', [uid, slot, task]);
      const holds = async (uid, slot, task) => !!(await one(db, 'select 1 from public.hero_tally_tasks where user_id = $1 and slot = $2 and task_id = $3', [uid, slot, task]));
      const notes = [], bad = [];
      /* (1) A0 takes T at her board (the client): A1 holds it (own), A2 a standing take (full), D0 a card */
      await clearRate(db, A);
      const t1 = await asClient(db, A, 'select public.hr_tally_accept(0, $1, null, $2::uuid)', [T, idem()]);
      const a2 = (await ask(A, 2, T))[0], d0 = (await ask(D, 0, T))[0];
      if (!t1 || t1.ok !== true || !(await holds(A, 1, T)) || !a2 || a2.from_user !== A || a2.reason !== 'tally_full' || !d0 || d0.from_user !== A)
        return say('V8-7', 'HARNESS', `the first take: ${errOf(t1)}, A1 holds ${await holds(A, 1, T)}, A2 ${JSON.stringify(a2)}, D0 ${JSON.stringify(d0)}`);
      /* (2) another account's card never lands as a standing take: D0's own landing takes nothing */
      const dl = Number(await one(db, 'select public.hr_tally_own_land($1, 0)', [D]));
      if (dl !== 0 || await holds(D, 0, T) || (await ask(D, 0, T)).length !== 1) bad.push(`D0's landing took A's card (${dl})`);
      notes.push(`D0 own-land ${dl}`);
      /* (3) the follow path: D0 follows the crown and has no weight; A0 takes T2: D0 takes it in its own suiting weight, written by A's press */
      await clearRate(db, D);
      const f = await asClient(db, D, 'select public.hr_party_follow_set(0, true, $1::uuid)', [idem()]);
      await clearRate(db, A);
      const t2 = await asClient(db, A, 'select public.hr_tally_accept(0, $1, null, $2::uuid)', [T2, idem()]);
      const dW = await one(db, 'select weight from public.hero_tally where user_id = $1 and slot = 0', [D]);
      const dJ = await one(db, `select meta from public.player_ledger where user_id = $1 and intent = $2 order by at desc limit 1`, [D, 'tally_accept:' + T2]);
      notes.push(`follow: ${errOf(f)}, A0's take of ${T2} ${errOf(t2)}, D0 holds it ${await holds(D, 0, T2)} in ${dW} (journal via ${dJ && dJ.via}, weight_set ${dJ && dJ.weight_set}, by_user ${dJ && dJ.by_user === A ? 'A' : dJ && dJ.by_user})`);
      /* (4) another account never re-points or re-times a standing take: D0 answers its card for T with Take, which asks the party again */
      const before = (await ask(A, 2, T))[0];
      await clearRate(db, D);
      const dt = await asClient(db, D, 'select public.hr_tally_ask_answer(0, $1::uuid, true, $2::uuid)', [d0.id, idem()]);
      const after = (await ask(A, 2, T))[0];
      if (!after || after.from_user !== A || String(after.at) !== String(before.at) || after.reason !== before.reason) bad.push(`D0's take re-pointed A2's standing take: ${JSON.stringify(after)}`);
      notes.push(`D0 answers its card ${errOf(dt)}, A2's standing take still A's (${after && after.from_user === A}, same time ${after && String(after.at) === String(before.at)})`);
      /* (5) never mid-hunt: A2 hunting, a place freed, its landing keeps the row with the hunt's reason */
      const sid = await one(db, `insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at)
        values ($1, 2, $2, now() - interval '1 hour', now() - interval '1 hour', now() - interval '1 hour', now()) returning id`, [A, ground]);
      await db.query('delete from public.hero_tally_tasks where user_id = $1 and slot = 2 and task_id = $2', [A, fillers[0].task_id]);
      const ml = Number(await one(db, 'select public.hr_tally_own_land($1, 2)', [A]));
      const mr = (await ask(A, 2, T))[0];
      if (ml !== 0 || await holds(A, 2, T) || !mr || mr.reason !== 'tally_in_town') bad.push(`a standing take landed mid-hunt (${ml}, ${JSON.stringify(mr)})`);
      notes.push(`mid-hunt landing ${ml}, the row reads ${mr && mr.reason}`);
      /* (6) No thanks outranks it: A2 declines its standing take of T2 */
      const a2t2 = (await ask(A, 2, T2))[0];
      await clearRate(db, A);
      const no = a2t2 ? await asClient(db, A, 'select public.hr_tally_ask_answer(2, $1::uuid, false, $2::uuid)', [a2t2.id, idem()]) : null;
      /* (7) back in town: A2 drops a filler (the client): T lands (via own, standing, by A0), T2 does not, nobody else is asked */
      await db.query("update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = $1", [sid]);
      /* D0's seat goes to another account's hero E with no card and no task (a party holds four): an ask the landing raised would reach E */
      const E = U(0x87e5);
      await account(db, E);
      await db.query('delete from public.hunt_party_members where party_id = $1 and user_id = $2', [party, D]);
      await db.query('select public.hr_party_seat_into($1, $2, 0)', [party, E]);
      const others0 = Number(await one(db, 'select count(*) from public.hero_tally_asks where not (user_id = $1 and slot = 2)', [A]));
      await clearRate(db, A);
      const drop = await asClient(db, A, 'select public.hr_tally_drop(2, $1, $2::uuid)', [fillers[1].task_id, idem()]);
      const others1 = Number(await one(db, 'select count(*) from public.hero_tally_asks where not (user_id = $1 and slot = 2)', [A]));
      const lj = await one(db, `select meta from public.player_ledger where user_id = $1 and slot = 2 and intent = $2 order by at desc limit 1`, [A, 'tally_accept:' + T]);
      const t2row = (await ask(A, 2, T2))[0];
      if (!(await holds(A, 2, T)) || !lj || lj.via !== 'own' || lj.standing !== true || Number(lj.by_slot) !== 0 || await holds(A, 2, T2) || !t2row || !t2row.declined_at || others1 !== others0)
        bad.push(`the town landing: holds T ${await holds(A, 2, T)} (journal ${JSON.stringify(lj)}), holds T2 ${await holds(A, 2, T2)} (No ${errOf(no)}, row ${JSON.stringify(t2row)}), asks of others ${others0} -> ${others1}`);
      /* the control: an ask of T from A2 (as a take by hand asks) does reach E, so "no new ask" above is a seen zero */
      await db.query('savepoint ctl');
      await db.query('select public.hr_tally_ask_party($1, 2, $2)', [A, T]);
      const ctl = Number(await one(db, 'select count(*) from public.hero_tally_asks where user_id = $1 and task_id = $2', [E, T]));
      await db.query('rollback to savepoint ctl');
      if (ctl !== 1) bad.push(`HARNESS: the control ask did not reach E (${ctl})`);
      notes.push(`No thanks ${errOf(no)}; drop in town ${errOf(drop)}: ${T} landed via ${lj && lj.via} standing ${lj && lj.standing}, ${T2} kept declined, others' asks ${others0} -> ${others1} (a hand ask reaches E: ${ctl})`);
      /* (8) a leave ends it: A1's standing take of T3, A1 out of the party: its landing deletes it */
      await db.query('insert into public.hero_tally_asks (user_id, slot, task_id, party_id, from_user, from_slot, reason) values ($1, 1, $2, $3, $1, 0, null)', [A, T3, party]);
      await db.query('delete from public.hunt_party_members where party_id = $1 and user_id = $2 and slot = 1', [party, A]);
      const ll = Number(await one(db, 'select public.hr_tally_own_land($1, 1)', [A]));
      if (ll !== 0 || await holds(A, 1, T3) || (await ask(A, 1, T3)).length) bad.push(`a standing take outlived its seat (${ll})`);
      notes.push(`after a leave the landing ${ll}, the row ${(await ask(A, 1, T3)).length ? 'kept' : 'gone'}`);
      /* (9) 1205 x 1203: A0 holds a live standing take of T3 and a full bag: the door refuses bag_full and lands nothing; one kind out, it lands */
      await db.query('insert into public.hero_tally_asks (user_id, slot, task_id, party_id, from_user, from_slot, reason) values ($1, 0, $2, $3, $1, 2, null)', [A, T3, party]);
      await fillBag(db, A, 0);
      const l0 = Number(await one(db, 'select count(*) from public.player_ledger where user_id = $1 and slot = 0', [A]));
      await clearRate(db, A);
      const full = await asClient(db, A, `select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid)`, [ground, idem()]);
      const l1 = Number(await one(db, 'select count(*) from public.player_ledger where user_id = $1 and slot = 0', [A]));
      const keptRow = (await ask(A, 0, T3)).length, heldFull = await holds(A, 0, T3);
      await db.query('delete from public.player_inventory where user_id = $1 and slot = 0 and item_id = (select item_id from public.player_inventory where user_id = $1 and slot = 0 order by item_id limit 1)', [A]);
      await clearRate(db, A);
      const go = await asClient(db, A, `select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid)`, [ground, idem()]);
      const heldGo = await holds(A, 0, T3);
      if (!full || full.error !== 'bag_full' || l1 !== l0 || keptRow !== 1 || heldFull) bad.push(`a refused door landed: ${errOf(full)}, ledger ${l0} -> ${l1}, row ${keptRow}, held ${heldFull}`);
      notes.push(`full bag Enter ${errOf(full)} (ledger ${l0} -> ${l1}, the standing take ${keptRow ? 'kept' : 'gone'}, held ${heldFull}); one kind out Enter ${errOf(go)}, held ${heldGo}`);
      say('V8-7', bad.length ? 'FOUND' : 'HELD', (bad.length ? 'FOUND: ' + bad.join(' | ') + ' || ' : '') + notes.join('; '));
    } finally { await db.query('rollback'); }
  },

  /* V8-8: the walls */
  async 'V8-8'(db) {
    const bad = [];
    const owner = ['public.hr_training_quote(uuid,integer,text,text)', 'public.hr_training_window(uuid,integer,text,timestamp with time zone,timestamp with time zone,jsonb)',
      'public.hr_training_section(uuid,integer)', 'public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)',
      'public.hr_piece_depth_of(text,integer)', 'public.hr_piece_top_rank(text,integer)', 'public.hr_worn_traits_of(uuid,integer)', 'public.hr_carry_target(uuid,integer,public.trait_pieces,text)'];
    const tot = ['public.hr_tally_weight_suits(uuid,integer)', 'public.hr_tally_own_land(uuid,integer)', 'public.hr_tally_blocker(uuid,integer,text,text,boolean)',
      'public.hr_tally_take(uuid,integer,text,text,boolean,text,jsonb)', 'public.hr_tally_ask_party(uuid,integer,text)', 'public.hr_tally_party_view(uuid,integer)',
      'public.hr_tally_take_on_entry(uuid,integer,text)', 'public.hr_tally_claim(uuid,integer,uuid)', 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)'];
    const merged = await one(db, "select to_regclass('public.hr_role_weights') is not null");
    for (const f of [...owner, ...(merged ? tot : [])])
      for (const r of ['anon', 'authenticated', 'service_role', ...(tot.includes(f) ? ['hr_engine', 'hr_tick'] : [])])
        if (await one(db, 'select has_function_privilege($1, $2::regprocedure, \'execute\')', [r, f])) bad.push(`${r} may run ${f}`);
    if (merged) for (const f of ['public.hr_tally_drop(integer,text,uuid)', 'public.hr_carry_on(integer[],bigint,uuid)']) {
      if (await one(db, 'select has_function_privilege(\'anon\', $1::regprocedure, \'execute\')', [f])) bad.push(`anon may run ${f}`);
      if (!(await one(db, 'select has_function_privilege(\'authenticated\', $1::regprocedure, \'execute\')', [f]))) bad.push(`authenticated lost ${f}`);
    }
    const tables = ['hr_training_grounds', 'hr_training_rules', 'hr_piece_fixed', 'hr_hunt_limits', ...(merged ? ['hr_role_weights'] : [])];
    const sr = [];
    for (const t of tables) {
      for (const r of ['anon', 'authenticated']) if (await one(db, 'select has_table_privilege($1, $2, \'select\')', [r, 'public.' + t])) bad.push(`${r} reads ${t}`);
      if (await one(db, 'select has_table_privilege(\'service_role\', $1, \'select\')', ['public.' + t])) sr.push(t);
    }
    const nopath = await rows(db, `select p.oid::regprocedure::text as f from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`);
    for (const r of nopath) bad.push(`definer without search_path: ${r.f}`);
    const hyg = await one(db, 'select public.hr_assert_grant_hygiene(true)');
    for (const [k, v] of Object.entries(hyg || {})) if (Array.isArray(v) && v.length) bad.push(`hygiene ${k}: ${JSON.stringify(v).slice(0, 120)}`);
    say('V8-8', bad.length ? 'FOUND' : 'HELD', bad.length ? bad.join('; ') : `${owner.length}${merged ? ' + ' + tot.length : ''} bodies closed to every client role${merged ? ' (the tally helpers to hr_engine and hr_tick too)' : ''};`
      + ` ${tables.length} catalogues unreadable to anon and authenticated (service_role reads ${sr.length ? sr.join(', ') : 'none'}); every definer pins search_path; hygiene quiet`);
  },
};

const order = ['V8-1', 'V8-2', 'V8-3', 'V8-4', 'V8-5', 'V8-6', 'V8-7', 'V8-8'];
for (const id of order) {
  if (ONLY && id !== ONLY) continue;
  if (id === 'V8-4') { try { await PROBES[id](); } catch (e) { say(id, 'THREW', String(e && e.stack || e).slice(0, 600)); } continue; }
  const { db } = await bootReplay();
  try { await PROBES[id](db); }
  catch (e) { say(id, 'THREW', String(e && e.stack || e).slice(0, 600)); }
  await closeReplays();
}
const bad = results.filter((r) => ['FOUND', 'THREW', 'HARNESS'].includes(r.verdict));
console.log(bad.length ? `v8-probes: ${bad.length} FOUND/THREW/HARNESS` : `v8-probes: nothing found (${results.filter((r) => r.verdict === 'ACCEPTED').length} accepted, ${results.filter((r) => r.verdict === 'INFO').length} info, ${results.filter((r) => r.verdict === 'SKIP').length} skipped)`);
process.exitCode = bad.length ? 1 : 0;
