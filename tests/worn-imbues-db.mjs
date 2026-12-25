#!/usr/bin/env node
// tests/worn-imbues-db.mjs — THE IMBUEMENTS A HERO WEARS ARE THE SERVER'S, AND RUN OUT AT ONE INSTANT ON BOTH DOORS (1077-worn-imbues.sql,
// lane/worn-imbues, backend-architect, 2026-11-27; 21-flame-temper-imbue-loot.md sections 3 and 10, CLAUDE.md §1, §4 both paths, §6). Their
// hours run only while worn and their fee is the band's (1078-imbue-fee-timer.sql, lane/imbue-fee-timer, 2026-11-28; 21 section 11, D-19, D-20).
// The engine's half (the run-out instant, heroSetup's set surviving the engine's re-read) is tests/imbue.mjs IM-8.
//
//   node tests/worn-imbues-db.mjs            the guard
//   node tests/worn-imbues-db.mjs --mutate   the proof: each planted SQL or edge defect turns its case red
//   node tests/worn-imbues-db.mjs --only <dark|projection|bothPaths|partyEnd|fee|leech|refill>   one case, or with --mutate that case's mutants
//                                            (WI_TRACE=1 prints the lit and dark fights)
//
// THE MEASURE: the replayed chain (PGlite), the shipped world tick (browser closed, the `fire` door, the 90 s flush) and the viewed hello
// (hunt viewed, the `viewed` door, 30 s windows) through tools/settle-cost.mjs, the real engine: a Level 60 four from four accounts in the
// play-ground's Level 60 kit (a mithril sword and shield tank, three mithril hammers) on Hask's Ford on Steady.
// Every hero wears a Brute Edge (band 70) that runs out 90.037 s into the hunt, 37 ms after the closed hunt's first window ends.
// The leader also wears a Fire Ward and a Life Leech; the second hero has a Life Leech row on a bare head, the third a Brute Edge row in
// its helmet (another kind's slot).
//   WI-1 DARK: with the switch as applied (off) the read hands every member worn_imbues null, the plan's heroes wear none, and the timer
//        moves no row in 270 hunted seconds.
//   WI-2 BOTH PATHS, AND THE RUN-OUT: lit, the closed hunt (three 90 s windows) and the viewed one (nine 30 s windows) from one anchor store
//        the SAME world, bags, Level XP, tallies (damage dealt, taken, healed, kills) and worn rows; the Edge ran out inside a window on
//        both doors (its row gone, the Ward's 270 s shorter); every live start point the viewer was handed carries the Edge to the one
//        instant anchor + 90.037 s, then not at all; and the fight differs from the same four dark (the imbuements played). ONLY WHILE
//        WORN (D-20): on both doors the second hero's Life Leech on a bare head and the third's Brute Edge in its helmet (another kind's
//        slot) keep every hour: the fight plays neither, so neither runs.
//   WI-3 THE PROJECTION: the read hands the leader its three, in equip-slot order, and every other hero its Edge alone (not a row on a
//        bare head, not one in another kind's slot); the plan hands each hero each one to the read's settled_to plus its msLeft.
//   WI-4 IN TOWN: lit, an apply while the hero hunts answers hunt_open and journals nothing.
//   WI-5 A PARTY END MID-WINDOW (lane/imbue-timer-door): lit, the third hero's pool runs out at +100 s, inside a window on both doors,
//        while the other three hunt on to 270 s: on each door its session settles to its end + 1 ms and its body's Fire Ward loses exactly
//        that (its helmet's Edge, in another kind's slot, nothing), the leader's rows lose the whole 270 s, and the two doors store the
//        same heroes (CONFLICTS 2026-11-27 worn imbuements (5)).
//   WI-6 NO FEE (owner 2026-12-23): lit, in town, the section shows Brute Edge at 0 on a Bronze and a Mithril sword at Levels 60 and 200;
//        a page still quoting the old band's price is quote_changed and moves nothing; it applies on each piece for nothing.
//   WI-7 A LIT LEECH FOUR (lane/imbue-engine, 21 D-18): every hero wears a Life Leech on a helmed head; the closed hunt (three 90 s windows)
//        and the viewed one (nine 30 s windows) store the same world and heroes (bags, Level XP, tallies), every hero healed by its Leech,
//        and the stored world carries each hero's carry (src/core/hunt/imbue-leech.js leechMilli, 0 to 999 thousandths).
//   WI-8 THE NEXT ONE GOES ON BY ITSELF (2755-imbue-nine.sql): both doors: one more in Storage goes on as the hunt begins and is taken once; the
//        hours saved from a replaced one go on first; the last one's end is in the Hunt Report on its own instant.
//
// THE IMBUEMENTS HERE ARE THREE OF THE RETIRED TEN on purpose: nobody makes them any more, players may still wear one, and each fights as its heir
// (src/data/imbue-rules.js `as`), so this guard also proves the old ones still work. The new ones run the same code.
//
// mutant-anchors: supabase/migrations/1077-worn-imbues.sql supabase/functions/hr-accrue/hunt-settle.js src/core/combat-sim.js
// mutant-anchors: supabase/migrations/2755-imbue-nine.sql supabase/migrations/1069-gear-phase-b-flame-temper-catalogue.generated.sql
// mutant-anchors: supabase/functions/hr-accrue/accrue-hunt.js supabase/migrations/2027-03-21-scaled-hunts.sql
// mutant-anchors: src/core/hunt/world-state.js src/core/hunt/damage.js src/data/imbue-rules.js
// ci-step: in-page-25 | Worn imbuements - the read's projection, both paths with a run-out mid-window, applied in town only (1077)
// ci-run: node tests/worn-imbues-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/worn-imbues-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { plant } from './hunt-core/fixtures/h1.js';
import { decodeStored } from '../src/core/hunt/world-state.js';

const GROUND = 'hasks_ford';
const ANCHOR = Date.UTC(2026, 10, 1, 12, 0, 0);
const HELD = 570;
/* the hunt: 270 s, three windows closed (the 90 s flush), nine viewed (30 s). The Edge runs out inside the closed hunt's second window
   [90, 180) and the viewed hunt's fourth [90, 120): an Edge played to its window's end would fight 60 s longer closed than viewed */
const SPAN_MS = 270000;
const RUN_MS = 90037;
const LONG_MS = 72000000;
/* WI-8: the hours a replaced one left, so the third hero's Edge ends at RUN_MS + SAVED_MS, inside a window on both doors */
const SAVED_MS = 100000;
/* the play-ground's Level 60 kit (tests/hunt-core/fixtures/play-ground.mjs kitFor): a tank, then three hammers; the second hero's head is
   bare, so its Life Leech row has no piece to sit on */
const TANK = Object.freeze({ weapon: 'mithril_sword', shield: 'coppercap_shield', body: 'mithril_platebody', helmet: 'steel_helm' });
const HAMMER = Object.freeze({ weapon: 'mithril_warhammer', shield: null, body: 'mithril_platebody', helmet: 'steel_helm' });
const gearOf = (i) => (i === 0 ? TANK : i === 1 ? { ...HAMMER, helmet: null } : HAMMER);
/* WI-7's four: every head helmed, so every hero's Leech sits on a piece and plays */
const helmedOf = (i) => (i === 0 ? TANK : HAMMER);
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const exec = (db) => async (text, params) => { await db.exec('set role hr_engine'); try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); } };

/* the held step and the stance (danger-db's planWith), the worn rows, and the switch as the four enters. `leech`: every hero wears a Life
   Leech on its helmet and nothing else (WI-7) in place of the mixed rows */
const fixture = ({ lit, leech, refill }) => async ({ db, uids, asUser, one: q, idem: id }) => {
  for (const uid of uids) {
    await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 0, $3) on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held', [uid, GROUND, HELD]);
  }
  await asUser(uids[0]);
  const r = await q(db, 'select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['steady', id()]);
  if (!r || r.ok !== true) throw new Error('the stance was refused: ' + JSON.stringify(r).slice(0, 200));
  if (leech) {
    await db.query(`insert into public.hero_worn_imbue (user_id, slot, equip_slot, imbue_id, band, quality, ms_left)
      select u, 0, 'helmet', 'life_leech', 50, 'plain', $2 from unnest($1::uuid[]) u`, [uids, LONG_MS]);
  } else {
    await db.query(`insert into public.hero_worn_imbue (user_id, slot, equip_slot, imbue_id, band, quality, ms_left) values
      ($1, 0, 'weapon', 'brute_edge', 70, 'plain', $4), ($1, 0, 'body', 'fire_ward', 45, 'plain', $5), ($1, 0, 'helmet', 'life_leech', 50, 'plain', $5),
      ($2, 0, 'weapon', 'brute_edge', 70, 'plain', $4), ($2, 0, 'helmet', 'life_leech', 50, 'plain', $5),
      ($3, 0, 'weapon', 'brute_edge', 70, 'plain', $4), ($3, 0, 'helmet', 'brute_edge', 70, 'plain', $5),
      ($6, 0, 'weapon', 'brute_edge', 70, 'plain', $4)`, [uids[0], uids[1], uids[2], RUN_MS, LONG_MS, uids[3]]);
  }
  /* WI-8: the leader's Edge has another in Storage, the third's has saved hours alone */
  if (refill) {
    await db.query("insert into public.account_bank (user_id, item_id, qty) values ($1, 'imbue_brute_edge', 1) on conflict (user_id, item_id) do update set qty = excluded.qty", [uids[0]]);
    await db.query("insert into public.company_imbue_hours (user_id, imbue_id, ms_left) values ($1, 'brute_edge', $2)", [uids[2], SAVED_MS]);
  }
  await db.query("update public.hr_flags set enabled = $1 where key = 'imbuements'", [lit === true]);
};

const EVIDENCE = [];
async function door(db, which, o = {}) {
  const windowMs = which === 'viewed' ? 30000 : 90000;
  const windows = SPAN_MS / windowMs - 1;
  const run = await prepare({ heroes: 4, windows, windowMs, hunt: GROUND, door: which, still: true, db, level: 60, anchorMs: ANCHOR, gear: o.leech ? helmedOf : gearOf,
    edgeRoot: o.edgeRoot, beforeEnter: fixture(o) });
  if (o.enterOnly) return { run, db, users: run.users };
  if (o.afterEnter) await o.afterEnter(run);
  await run.warm();
  for (let w = 2; w <= windows + 1; w++) await run.step(w);
  const inst = (await db.query('select id, refusals, world::text as world, ceil(extract(epoch from settled_to) * 1000)::bigint::text as to_ms from public.hunt_instances where hunt_id = $1', [GROUND])).rows[0];
  return { run, db, inst, users: run.users, evidence: which === 'viewed' ? await run.evidence() : null };
}

/* each seat's bag, Level XP, worn rows and its hunt's tally (kills, and the damage it dealt, took and healed: the stored world is cut at
   a pull's boundary, where a blow that landed one HP more leaves no trace, so the tally is what shows an imbuement played): one text */
const stateOf = async (db) => JSON.stringify((await db.query(`select s.seat, p.level_xp::text as xp,
      (select coalesce(jsonb_agg(jsonb_build_array(i.item_id, i.qty::text) order by i.item_id), '[]'::jsonb) from public.player_inventory i where i.user_id = s.user_id and i.slot = s.slot) as bag,
      (select coalesce(jsonb_agg(jsonb_build_array(w.equip_slot, w.imbue_id, w.ms_left::text) order by w.equip_slot), '[]'::jsonb) from public.hero_worn_imbue w where w.user_id = s.user_id and w.slot = s.slot) as worn,
      (select jsonb_build_array(t.kills::text, t.dealt, t.taken, t.healed) from public.hunt_session_tally t where t.session_id = s.id) as tally
    from public.hunt_sessions s join public.player_state p on p.user_id = s.user_id and p.slot = s.slot
   where s.hunt_id = $1 order by s.seat`, [GROUND])).rows);
/* what the Hunt Report was told of a hero's imbuements: { imb, dry } */
const toldOf = async (db, uid) => (await db.query(`select t.report->'imb' as imb, t.report->'dry' as dry from public.hunt_session_tally t join public.hunt_sessions s on s.id = t.session_id
  where s.user_id = $1 and s.hunt_id = $2`, [uid, GROUND])).rows[0] || {};
/* the same, less the worn rows (a dark hunt's timer never moved them): what the fight did */
const fightOf = (text) => JSON.stringify(JSON.parse(text).map(({ worn, ...rest }) => rest));
const wornOf = async (db, uid) => JSON.stringify((await db.query(`select equip_slot, imbue_id, ms_left::text as ms from public.hero_worn_imbue where user_id = $1 and slot = 0 order by equip_slot`, [uid])).rows);

async function dark(boot) {
  const problems = [];
  const r = await door((await boot()).db, 'fire', { lit: false });
  if (Number(r.inst.refusals) !== 0) problems.push('WI-1 ' + r.inst.refusals + ' window(s) refused');
  const read = await one(r.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [r.users[0]]);
  if (!read || read.open !== true || read.members.length !== 4) return [...problems, 'WI-1 CONTROL: the hunt is not open with four (' + JSON.stringify(read).slice(0, 120) + ')'];
  for (const m of read.members) if (!Object.prototype.hasOwnProperty.call(m, 'worn_imbues') || m.worn_imbues !== null) problems.push('WI-1 a dark read hands ' + JSON.stringify(m.worn_imbues));
  const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
  const M = await H.loadEdge(H.ROOT);
  const plan = await M.HS.readHuntSettle({ exec: exec(r.db), user: r.users[0], slot: 0, atMs: ANCHOR + SPAN_MS + 90000 }, 'tick');
  if (plan.answer) problems.push('WI-1 CONTROL: no plan (' + plan.answer.reason + ')');
  else for (const m of plan.members) if (m.hero.wornImbues) problems.push('WI-1 a dark plan hands ' + m.key + ' ' + JSON.stringify(m.hero.wornImbues));
  const worn = await wornOf(r.db, r.users[0]);
  const want = JSON.stringify([{ equip_slot: 'body', imbue_id: 'fire_ward', ms: String(LONG_MS) }, { equip_slot: 'helmet', imbue_id: 'life_leech', ms: String(LONG_MS) },
    { equip_slot: 'weapon', imbue_id: 'brute_edge', ms: String(RUN_MS) }]);
  if (worn !== want) problems.push('WI-1 a dark hunt moved the timer: ' + worn);
  /* WI-4: lit now, the leader still hunting: the apply is refused hunt_open and journals nothing */
  await r.db.query("update public.hr_flags set enabled = true where key = 'imbuements'");
  await r.db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 1) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [r.users[0], 'imbue_brute_edge']);
  const rows = async () => Number(await one(r.db, 'select count(*) from public.player_ledger where user_id = $1', [r.users[0]]));
  const before = await rows();
  await r.db.query('begin');
  try {
    await r.db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [r.users[0]]);
    const fee = Number(await one(r.db, "select public.hr_imbue_fee(band) from public.hr_imbue_rules where imbue_id = 'brute_edge'"));
    const a = await one(r.db, "select public.hr_imbue_apply(0, 'weapon', 'brute_edge', $1::bigint, $2::uuid)", [fee, crypto.randomUUID()]);
    if (!a || a.error !== 'hunt_open' || !a.session) problems.push('WI-4 an apply while hunting answered ' + JSON.stringify(a).slice(0, 200));
    EVIDENCE.push('WI-4 an apply mid-hunt answered ' + (a && a.error));
    await r.db.query('commit');
  } catch (e) { await r.db.query('rollback'); throw e; }
  if (await rows() !== before || await wornOf(r.db, r.users[0]) !== want) problems.push('WI-4 a refused apply journalled a row or moved a worn row');
  EVIDENCE.push('WI-1 dark: every read worn_imbues null, the plan wears none, the rows after 270 s ' + worn);
  return problems;
}

async function projection(boot) {
  const problems = [];
  const r = await door((await boot()).db, 'pieces', { lit: true, enterOnly: true });
  const read = await one(r.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [r.users[0]]);
  if (!read || read.open !== true || read.members.length !== 4) return ['WI-3 CONTROL: the hunt is not open with four (' + JSON.stringify(read).slice(0, 120) + ')'];
  const lead = [{ id: 'fire_ward', band: 45, msLeft: LONG_MS }, { id: 'life_leech', band: 50, msLeft: LONG_MS }, { id: 'brute_edge', band: 70, msLeft: RUN_MS }];
  /* every other hero: its Edge alone (the second's Leech sits on a bare head, the third's second Edge in its helmet) */
  const edgeOnly = [{ id: 'brute_edge', band: 70, msLeft: RUN_MS }];
  for (const m of read.members) {
    const want = JSON.stringify(m.user === r.users[0] ? lead : edgeOnly);
    if (JSON.stringify(m.worn_imbues) !== want) problems.push('WI-3 the read hands ' + (m.user === r.users[0] ? 'the leader' : 'seat ' + m.seat) + ' ' + JSON.stringify(m.worn_imbues));
  }
  const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
  const M = await H.loadEdge(H.ROOT);
  const plan = await M.HS.readHuntSettle({ exec: exec(r.db), user: r.users[0], slot: 0, atMs: ANCHOR + 90000 }, 'tick');
  if (plan.answer) return [...problems, 'WI-3 CONTROL: no plan (' + plan.answer.reason + ')'];
  const until = (ms) => ANCHOR + ms;
  for (const m of plan.members) {
    const edge = { id: 'brute_edge', band: 70, kind: 'edge', untilMs: until(RUN_MS) };
    const want = JSON.stringify(m.user === r.users[0] ? [{ id: 'fire_ward', band: 45, kind: 'ward', untilMs: until(LONG_MS) }, { id: 'life_leech', band: 50, kind: 'leech', untilMs: until(LONG_MS) },
      edge] : [edge]);
    if (JSON.stringify(m.hero.wornImbues || null) !== want) problems.push('WI-3 the plan hands ' + m.key + ' ' + JSON.stringify(m.hero.wornImbues || null));
  }
  EVIDENCE.push('WI-3 the read hands the leader ' + JSON.stringify(lead.map((x) => x.id)) + ' and the others their Edge alone; the plan to ' + until(RUN_MS) + ' for the Edge');
  return problems;
}

async function bothPaths(boot, o = {}) {
  const problems = [];
  const edge = o.edits && o.edits.length ? plant(o.edits, ['supabase/functions/hr-accrue']) : null;
  try {
    const closed = await door((await boot()).db, 'fire', { lit: true, edgeRoot: edge && edge.root });
    const viewed = await door((await boot()).db, 'viewed', { lit: true, edgeRoot: edge && edge.root });
    const off = await door((await boot()).db, 'fire', { lit: false, edgeRoot: edge && edge.root });
    for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed], ['dark', off]]) {
      if (Number(r.inst.refusals) !== 0) problems.push('WI-2 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
      if (Number(r.inst.to_ms) !== ANCHOR + SPAN_MS) problems.push('WI-2 CONTROL: ' + name + ' settled to ' + r.inst.to_ms + ', want ' + (ANCHOR + SPAN_MS));
    }
    const a = await stateOf(closed.db), b = await stateOf(viewed.db);
    if (closed.inst.world !== viewed.inst.world) problems.push('WI-2 the doors stored different worlds (the Edge ran out on another boundary)');
    if (a !== b) problems.push('WI-2 the doors stored different heroes:\n      closed ' + a.slice(0, 400) + '\n      viewed ' + b.slice(0, 400));
    /* the imbuements played: the lit fight is not the dark one (the world, or what each hero dealt, took, healed, killed and found) */
    const fa = fightOf(a), fd = fightOf(await stateOf(off.db));
    const played = closed.inst.world !== off.inst.world || fa !== fd;
    if (!played) problems.push('WI-2 the imbuements changed nothing: the lit hunt stored the dark hunt\'s world and fight');
    if (!decodeStored(JSON.parse(closed.inst.world)).risk) problems.push('WI-2 CONTROL: the stored world is not on the Danger scale');
    if (process.env.WI_TRACE) console.log('  . lit ', fa.slice(0, 600), '\n  . dark', fd.slice(0, 600));
    /* the timer: the Edge spent and gone on both doors, the Ward and the Leech 270 s shorter */
    const want = JSON.stringify([{ equip_slot: 'body', imbue_id: 'fire_ward', ms: String(LONG_MS - SPAN_MS) }, { equip_slot: 'helmet', imbue_id: 'life_leech', ms: String(LONG_MS - SPAN_MS) }]);
    for (const [name, r] of [['closed', closed], ['viewed', viewed]]) {
      const got = await wornOf(r.db, r.users[0]);
      if (got !== want) problems.push('WI-2 the ' + name + ' leader\'s worn rows after the hunt are ' + got);
    }
    /* THE HUNT REPORT (2755-imbue-nine.sql): what each did, the same on both doors, and the instant the Edge ran out */
    const told = [await toldOf(closed.db, closed.users[0]), await toldOf(viewed.db, viewed.users[0])];
    if (JSON.stringify(told[0]) !== JSON.stringify(told[1])) problems.push('WI-2 the doors told the leader different reports: ' + JSON.stringify(told));
    if (!told[0].imb || !(told[0].imb.brute_edge > 0) || !(told[0].imb.life_leech > 0)) problems.push('WI-2 the report says the imbuements did ' + JSON.stringify(told[0].imb));
    if (!told[0].dry || Number(told[0].dry.imbue_brute_edge) !== ANCHOR + RUN_MS) problems.push('WI-2 the report says the Edge ran out at ' + JSON.stringify(told[0].dry) + ', want ' + (ANCHOR + RUN_MS));
    /* ONLY WHILE WORN (1078-imbue-fee-timer.sql, 21 D-20): a row the fight never plays runs nothing on either door. The second hero's Life
       Leech sits on a bare head and the third hero's helmet holds a Brute Edge (another kind's slot): each keeps every hour of 270 s */
    const keeps = [[1, [{ equip_slot: 'helmet', imbue_id: 'life_leech', ms: String(LONG_MS) }], 'a Life Leech on a bare head'],
      [2, [{ equip_slot: 'helmet', imbue_id: 'brute_edge', ms: String(LONG_MS) }], 'a Brute Edge in its helmet (another kind\'s slot)']];
    for (const [name, r] of [['closed', closed], ['viewed', viewed]]) {
      for (const [i, rows, what] of keeps) {
        const got = await wornOf(r.db, r.users[i]);
        if (got !== JSON.stringify(rows)) problems.push('WI-2 the ' + name + ' seat ' + (i + 1) + ' hero holds ' + got + ' of ' + what + ' after 270 s, want ' + JSON.stringify(rows) + ' (it plays nothing, so its hours do not run)');
      }
    }
    /* every live start point the viewer was handed: the Edge to the one instant, while it stands, then gone */
    const lives = (viewed.evidence.answers || []).map((x) => x.hunt_live).filter(Boolean);
    let carried = 0, after = 0;
    for (const live of lives) {
      const self = live.members.find((m) => m.self);
      const edgeOn = ((self && self.hero && self.hero.wornImbues) || []).find((w) => w.id === 'brute_edge');
      const at = Number(live.instance.settled_to_ms);
      if (at < ANCHOR + RUN_MS) {
        if (!edgeOn || edgeOn.untilMs !== ANCHOR + RUN_MS) problems.push('WI-2 a live start point at +' + (at - ANCHOR) + ' ms carries the Edge as ' + JSON.stringify(edgeOn || null));
        else carried++;
      } else if (edgeOn) problems.push('WI-2 a live start point at +' + (at - ANCHOR) + ' ms still carries the spent Edge');
      else after++;
    }
    if (!carried || !after) problems.push('WI-2 CONTROL: the viewer was handed ' + carried + ' start point(s) with the Edge standing and ' + after + ' after it ran out (want both)');
    EVIDENCE.push('WI-2 lit: doors ' + (closed.inst.world === viewed.inst.world && a === b ? 'store one world and the same heroes' : 'DIFFER') + ', '
      + (played ? 'a different' : 'the SAME') + ' fight from dark (world ' + (closed.inst.world === off.inst.world ? 'equal' : 'differs') + ', tallies ' + (fa === fd ? 'equal' : 'differ') + '); the leader after 270 s ' + await wornOf(closed.db, closed.users[0])
      + '; live start points ' + carried + ' with the Edge to +' + RUN_MS + ' ms, ' + after + ' after');
  } finally { if (edge) edge.done(); }
  return problems;
}

/* WI-5 THE PARTY END (lane/imbue-timer-door; CONFLICTS 2026-11-27 worn imbuements (5)): the third hero's pool holds END_MS of hunting
   (player_state.stamina_ms stamped at the anchor), so its hunt ends `stamina` inside the closed hunt's second window [90, 180) and the
   viewed hunt's fourth [90, 120) while the other three hunt on to 270 s (every hero's leave-together box unticked). The server proves a
   member's settled window to the millisecond (hr_hunt_apply_member 5a: paid_ms is the window, swings x the interval), so its session
   stops one millisecond past ITS end, and the timer (hr_flame_temper_settle) takes exactly that off its imbuements on every door: a cut
   of the windows never charges a hero who went home the rest of the party's window. */
const END_MS = 100000;
async function partyEnd(boot, o = {}) {
  const problems = [];
  const edge = o.edits && o.edits.length ? plant(o.edits, ['supabase/functions/hr-accrue']) : null;
  const got = {};
  try {
    for (const [which, name] of [['fire', 'closed'], ['viewed', 'viewed']]) {
      const { db } = await boot();
      const windowMs = which === 'viewed' ? 30000 : 90000;
      let r;
      try {
        r = await door(db, which, { lit: true, edgeRoot: edge && edge.root, afterEnter: async (run) => {
          await db.query('update public.player_state set party_leave_together = false where user_id = any($1::uuid[]) and slot = 0', [run.users]);
          await db.query('update public.player_state set stamina_ms = $2, stamina_at = to_timestamp($3 / 1000.0) where user_id = $1 and slot = 0', [run.users[2], END_MS, ANCHOR]);
          /* the witness: a Fire Ward on its worn body (its helmet's Brute Edge sits in another kind's slot, so it plays and runs nothing) */
          await db.query(`insert into public.hero_worn_imbue (user_id, slot, equip_slot, imbue_id, band, quality, ms_left) values ($1, 0, 'body', 'fire_ward', 45, 'plain', $2)`, [run.users[2], LONG_MS]);
        } });
      } catch (e) { problems.push('WI-5 the ' + name + ' hunt did not settle: ' + String(e && e.message).slice(0, 200)); continue; }
      if (Number(r.inst.refusals) !== 0) problems.push('WI-5 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
      if (Number(r.inst.to_ms) !== ANCHOR + SPAN_MS) problems.push('WI-5 CONTROL: the ' + name + ' party settled to ' + r.inst.to_ms + ', want ' + (ANCHOR + SPAN_MS) + ' (the others hunt on)');
      const s = (await r.db.query(`select end_reason, (floor(extract(epoch from ended_at) * 1000)::bigint - $2)::int as end_ms,
                                          (floor(extract(epoch from settled_to) * 1000)::bigint - $2)::int as to_ms
                                     from public.hunt_sessions where user_id = $1 and slot = 0 and hunt_id = $3`, [r.users[2], ANCHOR, GROUND])).rows[0];
      if (!s || s.end_reason !== 'stamina' || !(s.end_ms > 90037 && s.end_ms < SPAN_MS) || s.end_ms % windowMs === 0) {
        problems.push('WI-5 CONTROL: the ' + name + ' third hero did not end mid-window by its pool (' + JSON.stringify(s) + ')'); continue;
      }
      if (s.to_ms !== s.end_ms + 1) problems.push('WI-5 the ' + name + ' third hero\'s hunt settled to +' + s.to_ms + ' ms, ended at +' + s.end_ms);
      /* its Edge ran out at +90.037 s (before its end); its body's Ward lost exactly the time it hunted, to its own end; its helmet's
         Edge (another kind's slot) lost nothing (1078-imbue-fee-timer.sql: only a row the fight plays runs) */
      const worn = await wornOf(r.db, r.users[2]);
      const want = JSON.stringify([{ equip_slot: 'body', imbue_id: 'fire_ward', ms: String(LONG_MS - (s.end_ms + 1)) }, { equip_slot: 'helmet', imbue_id: 'brute_edge', ms: String(LONG_MS) }]);
      if (worn !== want) problems.push('WI-5 the ' + name + ' third hero (ended at +' + s.end_ms + ' ms) keeps ' + worn + ', want ' + want);
      /* the leader hunted the whole 270 s: its Ward and Leech lost all of it */
      const lead = JSON.stringify([{ equip_slot: 'body', imbue_id: 'fire_ward', ms: String(LONG_MS - SPAN_MS) }, { equip_slot: 'helmet', imbue_id: 'life_leech', ms: String(LONG_MS - SPAN_MS) }]);
      if (await wornOf(r.db, r.users[0]) !== lead) problems.push('WI-5 the ' + name + ' leader keeps ' + await wornOf(r.db, r.users[0]));
      got[name] = { end: s.end_ms, worn, heroes: await stateOf(r.db) };
    }
  } finally { if (edge) edge.done(); }
  if (got.closed && got.viewed) {
    if (got.closed.end !== got.viewed.end || got.closed.worn !== got.viewed.worn) {
      problems.push('WI-5 the doors charged the third hero differently: closed ended +' + got.closed.end + ' keeps ' + got.closed.worn + ', viewed ended +' + got.viewed.end + ' keeps ' + got.viewed.worn);
    }
    if (got.closed.heroes !== got.viewed.heroes) problems.push('WI-5 the doors stored different heroes:\n      closed ' + got.closed.heroes.slice(0, 400) + '\n      viewed ' + got.viewed.heroes.slice(0, 400));
    EVIDENCE.push('WI-5 party end: the third hero ended +' + got.closed.end + ' ms (closed) / +' + got.viewed.end + ' ms (viewed), mid-window on both; keeps ' + got.closed.worn + ' closed, ' + got.viewed.worn + ' viewed');
  }
  return problems;
}

/* WI-7 A LIT LEECH FOUR, BOTH PATHS (lane/imbue-engine, 21 D-18): every hero wears a Life Leech (band 50) on a helmed head. Its heal is
   floor((took x 45 + carry) / 1000) a blow (Life Leech II's 45 permille, the old one's heir; the rule
   is tests/imbue.mjs IM-10's), the remainder carried on the unit (src/core/hunt/imbue-leech.js leechMilli, persisted with
   the world): a closed hunt (three 90 s windows) and a viewed one (nine 30 s windows) cut the carry at different boundaries, so they store
   the same world and the same heroes (bags, Level XP, each tally's healing) only if the carry rides every stored world. Each hero healed
   by its Leech (the tally's `life_leech` source), and the stored world carries a hero's carry. */
async function leech(boot, o = {}) {
  const problems = [];
  const edge = o.edits && o.edits.length ? plant(o.edits, ['supabase/functions/hr-accrue']) : null;
  try {
    const closed = await door((await boot()).db, 'fire', { lit: true, leech: true, edgeRoot: edge && edge.root });
    const viewed = await door((await boot()).db, 'viewed', { lit: true, leech: true, edgeRoot: edge && edge.root });
    for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed]]) {
      if (Number(r.inst.refusals) !== 0) problems.push('WI-7 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
      if (Number(r.inst.to_ms) !== ANCHOR + SPAN_MS) problems.push('WI-7 CONTROL: ' + name + ' settled to ' + r.inst.to_ms + ', want ' + (ANCHOR + SPAN_MS));
    }
    const a = await stateOf(closed.db), b = await stateOf(viewed.db);
    if (closed.inst.world !== viewed.inst.world) problems.push('WI-7 the doors stored different worlds (the Leech\'s carry did not survive a window cut)');
    if (a !== b) problems.push('WI-7 the doors stored different heroes:\n      closed ' + a.slice(0, 400) + '\n      viewed ' + b.slice(0, 400));
    /* the Leech played on every seat: its healing is the tally's life_leech source */
    const leeched = JSON.parse(a).map((s) => { const h = s.tally && s.tally[3]; return Number((h && h.bySource && h.bySource.life_leech) || 0); });
    if (leeched.length !== 4 || leeched.some((n) => !(n > 0))) problems.push('WI-7 a hero\'s Leech healed nothing: ' + JSON.stringify(leeched));
    /* the carry rides the stored world (thousandths, 0 to 999 a hero) */
    const carries = decodeStored(JSON.parse(closed.inst.world)).units.filter((u) => u.side === 'hero').map((u) => u.leechMilli);
    if (!carries.every((c) => Number.isInteger(c) && c >= 0 && c < 1000) || !carries.some((c) => c > 0)) problems.push('WI-7 the stored world carries ' + JSON.stringify(carries) + ' as the heroes\' carry');
    EVIDENCE.push('WI-7 a Leech four: doors ' + (closed.inst.world === viewed.inst.world && a === b ? 'store one world and the same heroes' : 'DIFFER') + '; healed by the Leech '
      + JSON.stringify(leeched) + ' HP a seat over 270 s; the stored carries ' + JSON.stringify(carries));
  } finally { if (edge) edge.done(); }
  return problems;
}

/* WI-8 THE NEXT ONE GOES ON BY ITSELF, BOTH PATHS (2755-imbue-nine.sql): the leader's Edge has 90 s left and one more in Storage: the hunt's
   begin takes it, so it fights on. The third's has 90 s and 100 s saved from a replaced one: those go on, then it runs out and the report says
   so. The second and fourth have nothing more: theirs run out as WI-2's do. */
async function refill(boot) {
  const problems = [], got = [];
  /* AS THE HUNT BEGINS, before a window settles: the first window is fought on what the hero holds here */
  const begun = await door((await boot()).db, 'pieces', { lit: true, refill: true, enterOnly: true });
  for (const [i, ms] of [[0, RUN_MS + LONG_MS], [2, RUN_MS + SAVED_MS]]) {
    const got0 = Number(await one(begun.db, "select ms_left::text from public.hero_worn_imbue where user_id = $1 and slot = 0 and equip_slot = 'weapon'", [begun.users[i]]));
    if (got0 !== ms) problems.push('WI-8 seat ' + (i + 1) + ' begins the hunt with ' + got0 + ' ms of its Edge, want ' + ms + ' (the next hours go on before the first window)');
  }
  for (const [which, name] of [['fire', 'closed'], ['viewed', 'viewed']]) {
    const r = await door((await boot()).db, which, { lit: true, refill: true });
    if (Number(r.inst.refusals) !== 0) problems.push('WI-8 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
    const edge = async (i) => (await r.db.query("select ms_left::text as ms from public.hero_worn_imbue where user_id = $1 and equip_slot = 'weapon'", [r.users[i]])).rows.map((x) => Number(x.ms))[0] || null;
    const lead = await edge(0), want = RUN_MS + LONG_MS - SPAN_MS;
    if (lead !== want) problems.push('WI-8 the ' + name + ' leader\'s Edge has ' + lead + ' ms left, want ' + want + ' (the next one from Storage)');
    const left = Number(await one(r.db, "select count(*) from public.account_bank where user_id = $1 and item_id = 'imbue_brute_edge'", [r.users[0]]));
    const refills = Number(await one(r.db, "select count(*) from public.player_ledger where user_id = $1 and intent = 'imbue_refill'", [r.users[0]]));
    if (left !== 0 || refills !== 1) problems.push('WI-8 the ' + name + ' leader took it ' + refills + ' time(s) and Storage still holds ' + left);
    const third = await toldOf(r.db, r.users[2]);
    if (await edge(2) !== null || !third.dry || Number(third.dry.imbue_brute_edge) !== ANCHOR + RUN_MS + SAVED_MS
        || Number(await one(r.db, 'select count(*) from public.company_imbue_hours where user_id = $1', [r.users[2]])) !== 0) {
      problems.push('WI-8 the ' + name + ' third hero\'s Edge ran out at ' + JSON.stringify(third.dry) + ', want ' + (ANCHOR + RUN_MS + SAVED_MS) + ' (its saved hours first)');
    }
    got.push({ world: r.inst.world, heroes: await stateOf(r.db), told: JSON.stringify([await toldOf(r.db, r.users[0]), third]) });
  }
  for (const k of ['world', 'heroes', 'told']) if (got[0][k] !== got[1][k]) problems.push('WI-8 the doors stored different ' + k + (k === 'told' ? ': ' + got[0].told + ' closed, ' + got[1].told + ' viewed' : ''));
  EVIDENCE.push('WI-8 the leader\'s next Edge came from Storage as the hunt began and the third\'s saved hours went on first, the same on both doors; the third was told ' + got[0].told.slice(0, 200));
  return problems;
}

/* WI-6 NO FEE (1927's catalogue over 1078; owner 2026-12-23): lit and in town, a Level 60 hero with a Bronze sword, then a Mithril one, then the
   same pieces at Level 200, is shown Brute Edge (band 70) at 0 gold (tests/imbue.mjs IM-3 pins the JS); the 6,813 gold a page open since before
   the change still quotes is quote_changed and moves nothing; it applies on the cheap piece and again on the dear one, each journalled at 0. */
const OLD_FEE = 6813, FEE_PM = 400;
async function fee(boot) {
  const problems = [];
  const { db } = await boot();
  const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
  const M = await H.loadEdge(H.ROOT);
  const { applyFee } = await import('../src/core/imbue.js');
  const { imbueBandOf } = await import('../src/data/imbue-rules.js');
  const { goldOf } = await import('./_gold.mjs');
  const uid = H.UIDS[0], band = imbueBandOf('brute_edge'), want = applyFee(band);
  if (band !== 70 || want !== 0) return ['WI-6 CONTROL: Brute Edge is band ' + band + ' at ' + want + ' gold (IM-3 holds nothing at any band)'];
  /* one transaction, rolled back: the signed-in subject (set_config local) holds for the probe and every apply */
  await H.inTx(db, () => feeIn(db, H, M, { uid, want, goldOf, problems }));
  /* and with the fee's lever set again, at the band: the price is a lever, so what reads it stays proven */
  return H.inTx(db, async () => { await db.query('update public.hr_imbue_levers set fee_hours_pm = $1', [FEE_PM]); return feeIn(db, H, M, { uid, want: OLD_FEE, goldOf, problems }); });
}
async function feeIn(db, H, M, { uid, want, goldOf, problems }) {
  await H.character(db, M, uid, { level: 60, gold: 10000000 });
  await db.query("update public.hr_flags set enabled = true where key = 'imbuements'");
  await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'imbue_brute_edge', 2) on conflict (user_id, slot, item_id) do update set qty = excluded.qty", [uid]);
  const wear = (item) => db.query(`insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', $2)
    on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id`, [uid, item]);
  const level = (L) => db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 0', [uid, M.XP.charXpForLevel(L)]);
  const shown = async () => { const s = await one(db, 'select public.hr_imbues_view($1::uuid, 0)', [uid]); return s && s.fees ? Number(s.fees.brute_edge) : null; };
  const purse = () => goldOf((sql, p) => db.query(sql, p).then((r) => r.rows), uid, 0);
  const shopRows = async () => (await db.query("select intent, gold::text as gold from public.player_ledger where user_id = $1 and intent like 'imbue\\_apply:%' order by at, id", [uid])).rows;
  const apply = async (price) => {
    await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
    return (await one(db, "select public.hr_imbue_apply(0, 'weapon', 'brute_edge', $1::bigint, $2::uuid)", [price, crypto.randomUUID()])) || {};
  };
  for (const [item, L] of [['bronze_sword', 60], ['mithril_sword', 60], ['mithril_sword', 200], ['bronze_sword', 200]]) {
    await wear(item); await level(L);
    const got = await shown();
    if (got !== want) problems.push('WI-6 the section shows Brute Edge at ' + got + ' on a ' + item + ' at Level ' + L + ', want ' + want);
  }
  await level(60);
  const g0 = await purse();
  const pieceFee = want === 0 ? OLD_FEE : Number(await one(db, "select public.hr_imbue_fee(item_level) from public.hr_item_levels where item_id = 'mithril_sword'"));
  if (!(pieceFee > 0) || pieceFee === want) return [...problems, 'WI-6 CONTROL: a price read off the Mithril sword is ' + pieceFee + ', not apart from the band\'s ' + want];
  await wear('mithril_sword');
  const off = await apply(pieceFee);
  if (off.error !== 'quote_changed' || await purse() !== g0 || (await shopRows()).length) {
    problems.push('WI-6 a price read off the worn Mithril sword (' + pieceFee + ') answered ' + JSON.stringify({ ...off, imbues: undefined }).slice(0, 160) + ', want quote_changed and nothing moved');
  }
  await wear('bronze_sword');
  const cheap = await apply(want);
  await wear('mithril_sword');
  const dear = await apply(want);
  const rows = await shopRows();
  const g1 = await purse();
  if (cheap.ok !== true || dear.ok !== true || g1 !== g0 - 2 * want || rows.length !== 2
      || rows.some((x) => x.intent !== 'imbue_apply:brute_edge:' + want || Number(x.gold) !== -want)) {
    problems.push('WI-6 the band\'s price on a Bronze then a Mithril sword answered ' + JSON.stringify([cheap.ok ? 'ok' : cheap.error, dear.ok ? 'ok' : dear.error])
      + ', the purse moved ' + (g0 - g1) + ' (want ' + 2 * want + '), journalled ' + JSON.stringify(rows));
  }
  EVIDENCE.push('WI-6 the fee: Brute Edge shown at ' + want + ' on a Bronze and a Mithril sword at Levels 60 and 200; the piece\'s price ' + pieceFee + ' answered ' + off.error
    + '; charged ' + (g0 - g1) + ' for two applies');
  return problems;
}

/* --mutate: a SQL defect planted in a replayed function body, or an edge or engine defect planted on a copy of the edge */
const MUTANTS = [
  { name: 'the projection ignores the switch', fn: 'public.hr_worn_imbues_of(uuid,integer)',
    find: "if not public.hr_flag_on('imbuements') then return null; end if;", repl: 'if false then return null; end if;', want: /^WI-1/, test: dark },
  { name: 'an apply mid-hunt is let through', fn: 'public.hr_imbue_apply(integer,text,text,bigint,uuid)',
    find: '  if public.hr_hunt_away(v_s.hunt_id) then\n', repl: '  if false then\n', want: /^WI-4/, test: dark },
  { name: 'a row on a bare slot plays', fn: 'public.hr_worn_imbues_of(uuid,integer)',
    find: '            join public.player_equipment e on e.user_id = w.user_id and e.slot = w.slot and e.equip_slot = w.equip_slot\n', repl: '', want: /^WI-3/, test: projection },
  { name: 'a row in another kind\'s slot plays', fn: 'public.hr_worn_imbues_of(uuid,integer)',
    find: 'on r.imbue_id = w.imbue_id and r.equip_slot = w.equip_slot', repl: 'on r.imbue_id = w.imbue_id', want: /^WI-3/, test: projection },
  { name: 'the read hands no worn imbuements', fn: 'public.hr_hunt_instance_read(uuid,integer)',
    find: "'worn_imbues', public.hr_worn_imbues_of(h.user_id, h.slot),", repl: "'worn_imbues', null::jsonb,", want: /^WI-3/, test: projection },
  { name: 'the edge never hands them to the hero', edits: [['supabase/functions/hr-accrue/hunt-settle.js', 'wornImbues: m._wornImbues, readAtMs: m._readAtMs,', 'wornImbues: null, readAtMs: m._readAtMs,']], want: /^WI-2/, test: bothPaths },
  { name: 'the edge hands no read instant (each plays to its window\'s end)', edits: [['supabase/functions/hr-accrue/hunt-settle.js', 'wornImbues: m._wornImbues, readAtMs: m._readAtMs,', 'wornImbues: m._wornImbues, readAtMs: null,']], want: /^WI-2/, test: bothPaths },
  { name: 'the fight never reads the run-out', edits: [['src/core/combat-sim.js', 'const imb = imbuesAt(m.hero.wornImbues, atMs);', 'const imb = imbuesAt(m.hero.wornImbues, NaN);']], want: /^WI-2/, test: bothPaths },
  /* WI-5: the defect CONFLICTS 2026-11-27 (5) described, planted (each member this window settled, its session to the window's end),
     and the edge proposing it (the server's clock proof refuses that window) */
  { name: 'the instance settles every member to its window\'s end', fn: 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)',
    find: '           settled_to = v_to, next_swing_at = v_to, refusals = 0, version = version + 1\n     where id = p_instance;\n',
    repl: '           settled_to = v_to, next_swing_at = v_to, refusals = 0, version = version + 1\n     where id = p_instance;\n'
      + "    update public.hunt_sessions set settled_to = v_to\n     where id in (select (e.value->>'session')::uuid from jsonb_array_elements(p_members) e) and settled_to < v_to;\n",
    want: /^WI-5/, test: partyEnd },
  { name: 'the edge settles an ended hero to its window\'s end', edits: [['supabase/functions/hr-accrue/accrue-hunt.js',
    'const settledTo = hs.endedReason ? hs.endedAtMs + 1 : Math.max(hs.nextSwingAtMs, fromMs + 1);', 'const settledTo = hs.endedReason ? toMs : Math.max(hs.nextSwingAtMs, fromMs + 1);']],
    want: /^WI-5/, test: partyEnd },
  /* WI-7 (lane/imbue-engine): the carry dropped from the stored world (the shape unmoved: a field missing from encode), and the Leech gone */
  { name: 'the Leech\'s carry is never stored with the world', edits: [['src/core/hunt/world-state.js',
    "const row = (part, obj) => FIELDS[part].map(([name]) => copy(obj[name]));", "const row = (part, obj) => FIELDS[part].map(([name]) => copy(name === 'leechMilli' ? 0 : obj[name]));"],
    ['src/core/hunt/world-state.js', "const seen = (part, obj) => FIELDS[part].map(([name]) => obj[name]);", "const seen = (part, obj) => FIELDS[part].map(([name]) => (name === 'leechMilli' ? 0 : obj[name]));"]],
    want: /^WI-7/, test: leech },
  { name: 'the Leech never reaches the blow', edits: [['src/core/hunt/damage.js', '&& r.dmg > 0 ? leechOn(source, target, r.dmg) : null;', '&& r.dmg > 0 ? null : null;']],
    want: /^WI-7/, test: leech },
  /* 1078-imbue-fee-timer.sql: the timer only while worn (WI-2, both doors), and the fee at the band (WI-6) */
  { name: 'the timer runs an imbuement on a bare slot', fn: 'public.hr_imbue_run(uuid,integer,uuid,timestamptz,bigint)',
    find: '             join public.player_equipment e on e.user_id = x.user_id and e.slot = x.slot and e.equip_slot = x.equip_slot\n', repl: '', want: /^WI-2/, test: bothPaths },
  { name: 'the timer runs an imbuement in another kind\'s slot', fn: 'public.hr_imbue_run(uuid,integer,uuid,timestamptz,bigint)',
    find: 'join public.hr_imbue_rules r on r.imbue_id = x.imbue_id and r.equip_slot = x.equip_slot', repl: 'join public.hr_imbue_rules r on r.imbue_id = x.imbue_id', want: /^WI-2/, test: bothPaths },
  { name: 'the report is never told the last one ran out', fn: 'public.hr_imbue_run(uuid,integer,uuid,timestamptz,bigint)',
    find: "'slot_dry'", repl: "'stamina_low'", want: /^WI-2/, test: bothPaths },
  { name: 'a hunt begins without the next one', fn: 'public.hr_imbue_enter()', find: "if public.hr_flag_on('imbuements') then", repl: 'if false then', want: /^WI-8/, test: refill },
  { name: 'the saved hours never go on', fn: 'public.hr_imbue_restock(uuid,integer,text,bigint,boolean)', find: 'v_ms := coalesce(v_back, 0);', repl: 'v_ms := 0;', want: /^WI-8/, test: refill },
  { name: 'Storage is never read', fn: 'public.hr_imbue_restock(uuid,integer,text,bigint,boolean)', find: 'if v_n is not null then', repl: 'if false then', want: /^WI-8/, test: refill },
  { name: 'the next one is not taken from Storage', fn: 'public.hr_imbue_restock(uuid,integer,text,bigint,boolean)', find: 'else delete from public.account_bank where user_id = p_user and item_id = v_item; end if;', repl: 'end if;', want: /^WI-8/, test: refill },
  { name: 'the apply prices the worn piece', fn: 'public.hr_imbue_apply(integer,text,text,bigint,uuid)',
    find: 'v_fee := public.hr_imbue_fee(i.band);', repl: 'v_fee := public.hr_imbue_fee(v_il);', want: /^WI-6/, test: fee },
  { name: 'the section prices the worn piece', fn: 'public.hr_imbues_view(uuid,integer)',
    find: 'public.hr_imbue_fee(i.band)', repl: 'public.hr_imbue_fee(public.hr_worn_level(p_user, p_slot, i.equip_slot))', want: /^WI-6/, test: fee },
  { name: 'the fee twin reads ten steps under the band', fn: 'public.hr_imbue_fee(integer)',
    find: 'public.hr_wage(greatest(1, coalesce(p_band, 1)))', repl: 'public.hr_wage(greatest(1, coalesce(p_band, 1) - 10))', want: /^WI-6/, test: fee },
];

async function main() {
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    const list = MUTANTS.filter((m) => !only || m.test.name === only);
    for (const m of list) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.fn) {
          const def = await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn]);
          if (!def.replace(/\r/g, '').includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
          await b.db.exec(def.replace(/\r/g, '').replace(m.find, () => m.repl));
        }
        return b;
      };
      let got = [];
      try { got = await m.test(boot, { edits: m.edits || [] }); } catch (e) { got = [(/HARNESS/.test(String(e && e.message)) ? '' : 'THREW ') + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? 'worn-imbues-db --mutate: ' + escaped + ' ESCAPED' : 'worn-imbues-db --mutate: ' + list.length + '/' + list.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const boot = () => bootReplay();
  /* one case's replays at a time (an unclosed replay is ~300 MB) */
  const problems = [];
  for (const c of [dark, projection, bothPaths, partyEnd, fee, leech, refill].filter((f) => !only || f.name === only)) { problems.push(...await c(boot)); await closeReplays(); }
  for (const e of EVIDENCE) console.log('  ' + e);
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'worn-imbues-db: ' + problems.length + ' FAILED' : 'worn-imbues-db: green (dark, the projection, both paths with a run-out mid-window and a bare slot kept, applied in town only, a party end mid-window, a Leech four on both paths, the next one from Storage, the fee at the band)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
