#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/world-boss-db.mjs — THE WORLD BOSS ON THE REPLAYED CHAIN WITH THE SHIPPED ENGINE (supabase/migrations/1562-world-boss.sql).
// ci-step: db-replay-4 | The world boss - one pool two accounts empty, marks paid once, one door, off means nothing
// ci-run: node tests/world-boss-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/world-boss-db.mjs --mutate
//
//   node tests/world-boss-db.mjs            the guard
//   node tests/world-boss-db.mjs --mutate   every planted defect must turn it red
//
// mutant-anchors: supabase/migrations/1562-world-boss.sql supabase/migrations/1796-world-boss-hunt-points.sql supabase/migrations/1801-world-boss-after.sql src/data/world-boss.js src/data/danger.js tools/balance-program/world-boss-points.mjs supabase/migrations/1912-party-told-before-bold.sql
//
//   WB-DATA   the server's rule, marks, cloaks and points of a fall are the data's, number for number
//   WB-OFF    the switch off: no section, both verbs refuse world_boss_closed, his room is refused at every other door too, and nothing is written; on
//             January 1 with it off the town's event list and the announcer say nothing of him
//   WB-DOOR   the ordinary door and a party's Start refuse his room by name; under Level 13, a member under it, a member's own press and a party out hunting
//             are each refused, nobody in
//   WB-TOLD   another player's hero in the party is told of his room, by name and ten seconds ahead, before the leader's press takes it in
//   WB-TEST   the switch on one named account while his calendar window is open: a test event, its points counted, no mark, claim, fire mark or System line,
//             and nobody else sees him
//   WB-POOL   two accounts, each its own four on the real engine: one hunts with the browser closed (the tick), one watches (the edge's settle). Each earns its
//             own points, both come off one pool, their sum is what the pool lost, and he falls once: one fire mark, one System line
//   WB-FREE   neither hunt costs its party a coin or a meal: the purse, the hunt bags and the journal's supply rows stand where they were (`freeSupplies`, src/data/world-boss.js)
//   WB-PAID   each account claims once: the mark's buff, claw and cloak; the same key replays, a new key is refused, Storage and the journal hold one of each
//   WB-LATE   points after the fall still count to the account's marks and move no second fall
//   WB-REPORT each hunt keeps what it earned (1796-world-boss-hunt-points.sql, played 2026-12-23: the Hunt Report named no points and an event that ended read
//             "Left the hunt"): a second hunt starts from nothing while the account's total goes on, every hero of the four reads its own session, a pressed
//             Leave is no event's end, and the hunts his closing window sends home say when
//   WB-AFTER  a hunt his event closed goes on to what its hero's player picked under "When the hunt ends" (1801-world-boss-after.sql), with the browser closed
//             and with the hunt viewed: back to the last job (picked, or never picked), town for "Wait in town", the yard for a hero alone and
//             for one in a party, each started once; the page says each. A Leave pressed before he went keeps its hero in town
//   WB-BUFF   the damage buff is on every hero of the account, and on nobody else's; a mark claimed mid-hunt plays from the next Enter
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { reachableSources } from '../src/data/catalogue-coherence.js';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { WORLD_BOSS, WORLD_BOSS_MARKS, WORLD_BOSS_CLOAKS, WORLD_BOSS_CLOAK_CUTS, WORLD_BOSS_TROPHY, WORLD_BOSS_BUFF } from '../src/data/world-boss.js';
import { EVENT_GROUNDS } from '../src/data/danger.js';
import { ITEMS } from '../src/data/items.js';
import { pointsOfFall, calledStep } from '../tools/balance-program/world-boss-points.mjs';
import { normalisePerkState, permanentBonus } from '../src/core/perks.js';
import { huntOf } from '../src/session/hunt-sections.js';
import { endedSessionOf } from '../src/hunt-view/summary-model.js';
import { afterDoneWords } from '../src/shell/hunt-after.js';
import { huntGroundOf } from '../src/core/hunt-ground.js';
import { jobRecipes } from '../src/core/trades.js';
import { pressTold } from './_told-party.mjs';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q } = H;
const ROOM = WORLD_BOSS.hunt;
const FROM = 'mosslight_glade';
const SPAN = 90000;                                    // one closed settle's window
const [A, B, C, D] = ['0a', '0b', '0c', '0d'].map((n) => '00000000-0000-4000-8000-0000001562' + n);
const NAMES = { [A]: 'Aldor', [B]: 'Brena', [C]: 'Corin', [D]: 'Delwyn' };
let GROUNDS;                                           // a planted fault's room: hunt-settle.js's own seam, undefined on the real one
/* a four in Level 40 steel: tank, melee, ranger, healer */
const PLATE = Object.freeze({ helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword' });
const CLOTH = Object.freeze({ helmet: 'scholar_helmet', body: 'scholar_body', pants: 'scholar_pants', boots: 'scholar_boots', weapon: 'willow_staff' });
const FOUR = [{ ...PLATE, shield: 'coppercap_shield' }, PLATE, PLATE, CLOTH];
const idem = () => crypto.randomUUID();
const num = async (db, sql, p) => Number(await one(db, sql, p));
const short = (v) => JSON.stringify(v && v.error ? { error: v.error, need: v.need, have: v.have, who: v.who } : v && typeof v === 'object' ? { ok: v.ok, paid: v.paid } : v);

async function as(db, uid, sql, params) {
  await db.query('begin');
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  try { const v = await one(db, sql, params); await db.query('commit'); return v; } catch (e) { await db.query('rollback'); throw e; }
}
const enter = (db, uid, slot = 0, key) => as(db, uid, 'select public.hr_world_boss_enter($1, $2::uuid)', [slot, key || idem()]);
const claim = (db, uid, key) => as(db, uid, 'select public.hr_world_boss_claim(0, $1::uuid)', [key || idem()]);
const scope = (db, to, who = []) => db.query('update public.hr_feature_switches set scope = $2, accounts = $3::uuid[] where switch_id = $1', [WORLD_BOSS.switch, to, who]);
const inRoom = (db, uid) => num(db, 'select count(*) from public.hunt_sessions where user_id = $1 and hunt_id = $2 and ended_at is null', [uid, ROOM]);
const viewOf = (db, uid) => one(db, 'select public.hr_world_boss_view($1::uuid, 0)', [uid]);

async function booted(boot) {
  const { db } = await boot();
  await H.pinDice(db);
  const M = await H.loadEdge(H.ROOT);
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query('update public.hr_tick_config set enabled = true where id');
  /* his window: opened three and a half hours ago for everyone. Never on the hour: from 03:00 to 03:59 UTC three hours back was midnight, the
     start a rehearsal keys its window on (1562 hr_world_boss_window), so WB-TEST met the calendar's window and its fall (v0.3.38 run 51231568099) */
  await db.query(`update public.hr_live_events set first_at = date_trunc('hour', now()) - interval '3 hours 30 minutes' where event_id = $1`, [WORLD_BOSS.event]);
  return { db, M };
}

const hero0 = async (db, M, uid, o) => { await db.query('begin'); await H.character(db, M, uid, o); await db.query('commit'); };
/* one account's four, named, in steel, its party led by the hero in slot 0 */
async function four(db, M, uid, { level = 40, levels = [], heroes = 4 } = {}) {
  await hero0(db, M, uid, { level, inv: { cooked_shrimp: 400 }, gold: 200000 });
  for (let s = 0; s < heroes; s++) {
    const lv = levels[s] ?? level;
    if (s > 0) {
      await db.query('update public.player_state set level_xp = greatest(level_xp, $2) where user_id = $1', [uid, M.XP.charXpForLevel(30)]);   // recruits open by the company's Level
      const c = await as(db, uid, 'select public.hr_create_character($1)', [s]);
      if (!c || c.created !== true) throw new Error('harness: hero ' + s + ' refused: ' + JSON.stringify(c).slice(0, 200));
      await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, 'cooked_shrimp', 400) on conflict (user_id, slot, item_id) do update set qty = 400`, [uid, s]);
      for (const k of ['melee', 'ranged', 'magic', 'defense']) {
        await db.query('insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, $2, $3, $4) on conflict (user_id, slot, skill_id) do update set xp = excluded.xp', [uid, s, k, M.XP.skillXpForLevel(k, lv)]);
      }
    }
    await db.query("update public.player_state set level_xp = $3, talent_auto = true, active_kind = 'idle', active_id = null where user_id = $1 and slot = $2", [uid, s, M.XP.charXpForLevel(lv)]);
    for (const [slot, item] of Object.entries(FOUR[s])) {
      await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, $2, $3, $4) on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id', [uid, s, slot, item]);
    }
    const named = await as(db, uid, 'select public.hr_character_name_set($1, $2, $3::uuid)', [s, NAMES[uid] + 'abcd'[s], idem()]);
    if (!named || named.ok !== true) throw new Error('harness: name refused: ' + JSON.stringify(named).slice(0, 200));
    if (s > 0) {
      const inv = await as(db, uid, 'select public.hr_hunt_party_invite_own(0, $1, $2::uuid)', [s, idem()]);
      if (!inv || inv.ok !== true) throw new Error('harness: hero ' + s + ' did not join: ' + JSON.stringify(inv).slice(0, 200));
    }
  }
  /* the levels again: creating a hero may have raised nobody, but the company's gate read above did */
  for (let s = 0; s < heroes; s++) await db.query('update public.player_state set level_xp = $3 where user_id = $1 and slot = $2', [uid, s, M.XP.charXpForLevel(levels[s] ?? level)]);
}

/* the account's open hunt, walked back to start at `anchorMs` */
async function backdate(db, uid, anchorMs) {
  const t = `to_timestamp(${Math.floor(anchorMs / 1000)})`;
  const inst = await one(db, 'select instance_id from public.hunt_sessions where user_id = $1 and ended_at is null limit 1', [uid]);
  await db.query(`update public.player_state ps set stamina_at = ${t} where user_id = $1 and stamina_at > ${t}`, [uid]);
  await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where instance_id = $1 and ended_at is null`, [inst]);
  await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where id = $1`, [inst]);
  return inst;
}
const makeExec = (db) => async (text, params) => { await db.exec('set role hr_engine'); try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); } };

/* `minutes` of the account's hunt, from `fromMs`: closed (the world tick) or viewed (the edge's own settle) */
async function hunt(db, M, uid, door, fromMs, minutes, after = null) {
  const exec = makeExec(db);
  for (let at = fromMs + SPAN; at <= fromMs + minutes * 60000; at += SPAN) {
    if (!await inRoom(db, uid)) return;
    if (door === 'closed') {
      await db.query('delete from public.hunt_tick_lease');
      const hunts = (await q(db, 'select id, slot from public.hunt_sessions where user_id = $1 and ended_at is null order by slot', [uid])).map((s) => ({ user_id: uid, slot: s.slot, session_id: s.id }));
      const r = (await M.TK.runTick({ exec, atMs: at, grounds: GROUNDS, body: { op: 'tick', roster: [], cadence_ms: 10000, flush_ms: SPAN, hunts } })).body;
      if (!r.hunts || r.hunts.settled < 1) throw new Error('harness: the tick settled nothing: ' + JSON.stringify(r.hunts || r).slice(0, 300));
    } else {
      const v = await M.HS.settleHunt({ exec, user: uid, slot: 0, mode: 'settle', bucket: null, project: true, live: true, atMs: at, minWindowMs: 0, grounds: GROUNDS });
      if (v.outcome !== 'paid') throw new Error('harness: the viewed settle paid nothing: ' + JSON.stringify({ o: v.outcome, r: v.reason, d: v.body && v.body.detail }).slice(0, 300));
    }
    if (after) await after();
  }
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ── WB-DATA, WB-OFF, WB-DOOR ─────────────────────────────────────────────── */
async function doorArm(boot) {
  const bad = [];
  const { db, M } = await booted(boot);
  const g = EVENT_GROUNDS[ROOM];
  const r = (await q(db, 'select * from public.hr_world_boss_rule where id'))[0];
  const want = { event_id: WORLD_BOSS.event, switch_id: WORLD_BOSS.switch, hunt_id: ROOM, monster_id: WORLD_BOSS.monster, min_level: WORLD_BOSS.minLevel, hour_points: WORLD_BOSS.pointsPartyHour,
    fall_points: WORLD_BOSS.fallPoints, pool_floor_hours: WORLD_BOSS.poolFloorHours, pool_hours_each: WORLD_BOSS.poolHoursEach, aim_hour: WORLD_BOSS.resizeAimHour, resize_max_pm: WORLD_BOSS.resizeMaxPm,
    trophy_item: WORLD_BOSS_TROPHY.id, ref_step: g.refStep, ref_level: g.refLevel, level_steps: g.levelSteps };
  for (const [k, v] of Object.entries(want)) if (!same(typeof v === 'number' ? Number(r[k]) : r[k], v)) bad.push('WB-DATA the rule\'s ' + k + ' is ' + r[k] + ', the data says ' + v);
  const marks = (await q(db, 'select mark, hours, buff_days, trophy, cloak from public.hr_world_boss_marks order by mark')).map((m) => [m.mark, Number(m.hours), m.buff_days, m.trophy, m.cloak]);
  const wantMarks = WORLD_BOSS_MARKS.map((m) => [m.mark, m.hours, m.buffDays || 0, !!m.trophy, !!m.cloak]);
  if (!same(marks, wantMarks)) bad.push('WB-DATA the marks are ' + JSON.stringify(marks) + ', the data says ' + JSON.stringify(wantMarks));
  const cloaks = (await q(db, 'select role, min_level, item_id from public.hr_world_boss_cloaks')).map((c) => c.role + ' ' + c.min_level + ' ' + c.item_id).sort();
  const wantCloaks = WORLD_BOSS_CLOAKS.flatMap((c) => WORLD_BOSS_CLOAK_CUTS[c.cut].roles.map((role) => role + ' ' + (ITEMS[c.twin].reqLv || 1) + ' ' + c.id)).sort();
  if (!same(cloaks, wantCloaks)) bad.push('WB-DATA the cloaks differ: ' + cloaks.filter((x) => !wantCloaks.includes(x)).concat(wantCloaks.filter((x) => !cloaks.includes(x))).slice(0, 4).join(' | '));
  /* a sidegrade: a cloak's twin is no better, in any number it wears, than a plain cloak a player can get by that Level (the event is never the only way to a tier) */
  const gettable = [...reachableSources().keys()].filter((id) => ITEMS[id] && ITEMS[id].slot === 'cape' && !ITEMS[id].event);
  const NUMBERS = ['iL', 'steadyPm', 'strB', 'rangeStrB', 'magicStrB'];
  const ahead = (twin) => !gettable.some((id) => (ITEMS[id].reqLv || 1) <= ITEMS[twin].reqLv && NUMBERS.every((k) => (ITEMS[id][k] || 0) >= (ITEMS[twin][k] || 0)));
  const over = [...new Set(WORLD_BOSS_CLOAKS.map((c) => c.twin))].filter(ahead);
  if (over.length) bad.push('WB-DATA his cloaks outrank every cloak a player can get: ' + over.join(', '));
  if (!ahead('archmage_cloak')) bad.push('WB-DATA (control) the Archmage Cloak, which has no source, reads as one a player can get: give his cloaks its rung, and this control another');
  for (const lv of [13, 41, 90, 180]) for (const d of [-400, -30, 0, 45, 5000]) {
    const step = calledStep(lv) + d, got = await num(db, 'select public.hr_world_boss_points($1, $2)', [step, lv]);
    if (got !== pointsOfFall(step, lv)) bad.push('WB-DATA a fall at step ' + step + ', Level ' + lv + ' is ' + got + ' points, the data\'s rule ' + pointsOfFall(step, lv));
  }

  /* THE SWITCH AS IT SHIPS */
  const shipped = await one(db, 'select scope from public.hr_feature_switches where switch_id = $1', [WORLD_BOSS.switch]);
  if (shipped !== 'off') bad.push('WB-OFF the switch ships ' + shipped);
  await four(db, M, A);
  let v = await enter(db, A);
  if (v.error !== 'world_boss_closed') bad.push('WB-OFF Enter answered ' + short(v));
  v = await claim(db, A);
  if (v.error !== 'world_boss_closed') bad.push('WB-OFF Claim answered ' + short(v));
  await one(db, 'select public.hr_world_boss_tick()');
  if (await viewOf(db, A) !== null) bad.push('WB-OFF the section is there');
  if (((await as(db, A, 'select public.hr_state_of($1::uuid, 0)', [A])) || {}).world_boss) bad.push('WB-OFF the hero\'s state carries the section');
  if (await num(db, 'select count(*) from public.hr_world_boss_windows')) bad.push('WB-OFF a pool was opened');
  const events = await as(db, A, 'select public.hr_live_events_view($1::uuid, 0)', [A]);
  if (JSON.stringify(events).includes(WORLD_BOSS.event)) bad.push('WB-OFF the town\'s event list names him: ' + JSON.stringify(events).slice(0, 200));
  const chat = await num(db, "select count(*) from public.chat_messages where body ilike '%mossback%'");
  await one(db, 'select public.hr_live_events_announce()');
  if (await num(db, "select count(*) from public.chat_messages where body ilike '%mossback%'") !== chat) bad.push('WB-OFF the announcer named him');

  /* THE ONE DOOR */
  await scope(db, 'everyone');
  await hero0(db, M, C, { level: 12, inv: { cooked_shrimp: 50 }, gold: 1000 });
  v = await as(db, C, `select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid)`, [ROOM, idem()]);
  if (v.ok === true || !JSON.stringify(v).includes('world_boss_only')) bad.push('WB-DOOR the ordinary door answered ' + short(v));
  v = await as(db, A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [ROOM, idem()]);
  if (v.ok === true || !JSON.stringify(v).includes('world_boss_only')) bad.push('WB-DOOR a party\'s Start answered ' + short(v));
  v = await enter(db, A, 1);
  if (v.ok === true || v.error !== 'not_leader') bad.push('WB-DOOR a member\'s press answered ' + short(v));
  await db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 2', [A, M.XP.charXpForLevel(12)]);
  v = await enter(db, A);
  if (v.error !== 'world_boss_party_level' || v.who !== NAMES[A] + 'c' || v.need !== WORLD_BOSS.minLevel || v.have !== 12) bad.push('WB-DOOR a member under his Level answered ' + short(v));
  await db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 2', [A, M.XP.charXpForLevel(13)]);
  v = await enter(db, C);
  if (v.error !== 'world_boss_level' || v.have !== 12) bad.push('WB-DOOR a hero under his Level answered ' + short(v));
  v = await claim(db, C);
  if (v.error !== 'nothing_to_claim') bad.push('WB-DOOR a claim with no points answered ' + short(v));
  if (await inRoom(db, A) || await inRoom(db, C)) bad.push('WB-DOOR a refused press left ' + await inRoom(db, A) + ' and ' + await inRoom(db, C) + ' heroes in his room');
  /* a door that let the lone hero in is told here: a hero in his room can take no invite, so WB-TOLD below would throw and lose it */
  if (await inRoom(db, C)) return bad;
  const k = idem();
  v = await enter(db, A, 0, k);
  if (v.ok !== true || await inRoom(db, A) !== 4) bad.push('WB-DOOR a member at Level 13 is his Level: answered ' + short(v) + ' with ' + await inRoom(db, A) + ' in');
  v = await enter(db, A, 0, k);
  if (v.ok !== true || v.replayed !== true || await num(db, 'select count(*) from public.hunt_sessions where user_id = $1 and hunt_id = $2', [A, ROOM]) !== 4) bad.push('WB-DOOR the same key again answered ' + short(v));
  v = await enter(db, A);
  if (v.error !== 'party_hunting') bad.push('WB-DOOR a second press in his room answered ' + short(v));
  /* WB-TOLD (1912-party-told-before-bold.sql): another player's hero is told of his room before the leader's press takes it there; nobody is in until then */
  await hero0(db, M, D, { level: 20, inv: { cooked_shrimp: 50 }, gold: 1000 });
  await db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 0', [C, M.XP.charXpForLevel(20)]);
  await as(db, D, 'select public.hr_character_name_set(0, $1, $2::uuid)', [NAMES[D], idem()]);
  v = await as(db, C, 'select public.hr_hunt_party_invite(0, $1, $2::uuid)', [NAMES[D], idem()]);
  if (v.ok !== true) throw new Error('harness: the invite answered ' + short(v));
  v = await as(db, D, 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid)', [await one(db, 'select id from public.hunt_party_invites where to_user = $1', [D]), idem()]);
  if (v.ok !== true) throw new Error('harness: the accept answered ' + short(v));
  v = await as(db, C, 'select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['bold', idem()]);
  if (v.ok !== true) throw new Error('harness: the Risk answered ' + short(v));
  const told = await pressTold(db, () => enter(db, C), async () => [await inRoom(db, C), await inRoom(db, D)]);
  if (told.wrong) bad.push('WB-TOLD ' + told.wrong);
  if (told.made.ok !== true || await inRoom(db, C) !== 1 || await inRoom(db, D) !== 1) bad.push('WB-TOLD the press after the wait answered ' + short(told.made) + ' with ' + await inRoom(db, C) + ' and ' + await inRoom(db, D) + ' in');

  /* the switch closes: the tick sends the four home, as a Leave does */
  await scope(db, 'off');
  await one(db, 'select public.hr_world_boss_tick()');
  if (await num(db, 'select count(*) from public.hunt_sessions where user_id = $1 and ended_at is null and leave_at is null', [A])) bad.push('WB-OFF a four stayed in his room after the switch closed');

  /* WB-TEST: one named account, with his calendar window open (booted): a test event, no pay, and nobody else sees him */
  await scope(db, 'accounts', [B]);
  await four(db, M, B);
  v = await enter(db, B);
  if (v.ok !== true || await inRoom(db, B) !== 4) return [...bad, 'WB-TEST the named account did not get in: ' + short(v)];
  const from = Math.floor(Date.now() / 1000) * 1000 - 50 * 60000;
  await backdate(db, B, from);
  await hunt(db, M, B, 'closed', from, 45);
  await one(db, 'select public.hr_world_boss_tick()');
  const t = await viewOf(db, B);
  if (!t || t.live !== true || t.rehearsal !== true || !(t.points > 0)) bad.push('WB-TEST the named account\'s section reads ' + JSON.stringify(t));
  await db.query('update public.hr_world_boss_shares set milli = $1 where user_id = $2', [WORLD_BOSS_MARKS[2].hours * WORLD_BOSS.pointsPartyHour * 1000, B]);
  await one(db, 'select public.hr_world_boss_tick()');
  if (!((await viewOf(db, B)).pool || {}).fell) bad.push('WB-TEST he did not fall to the test pool\'s points');
  v = await claim(db, B);
  if (v.error !== 'nothing_to_claim') bad.push('WB-TEST a claim in the test answered ' + short(v));
  const paid = await num(db, "select (select count(*) from public.account_bank where user_id = $1 and item_id like 'mossback%') + (select count(*) from public.hr_world_boss_accounts where user_id = $1 and buff_until is not null) + (select count(*) from public.hr_hearth_fire_boss) + (select count(*) from public.chat_messages where from_name = 'Havora' and body like 'Havora drove Mossback off%')", [B]);
  if (paid) bad.push('WB-TEST the test paid or announced ' + paid + ' things');
  if (await viewOf(db, A) !== null || (await enter(db, A)).error !== 'world_boss_closed') bad.push('WB-TEST an account that is not named sees him');
  return bad;
}

/* ── WB-POOL, WB-PAID, WB-LATE, WB-BUFF ───────────────────────────────────── */
async function poolArm(boot) {
  const bad = [];
  const { db, M } = await booted(boot);
  await scope(db, 'everyone');
  await four(db, M, A); await four(db, M, B);
  for (const u of [A, B]) { const v = await enter(db, u); if (v.ok !== true || await inRoom(db, u) !== 4) return ['WB-POOL ' + NAMES[u] + ' did not get in: ' + short(v)]; }
  if (await num(db, 'select count(*) from public.hr_world_boss_windows') !== 1) bad.push('WB-POOL two accounts opened more than one pool');
  const from = Math.floor(Date.now() / 1000) * 1000 - 100 * 60000;
  await backdate(db, A, from); await backdate(db, B, from);
  /* WB-FREE: what a party holds before and after its hunt in his room, and every supply the database priced or took from it */
  const holds = async (u) => ({ gold: await num(db, 'select gold from public.account_wallet where user_id = $1', [u]),
    bag: await num(db, 'select coalesce(sum(b.qty_left), 0) from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id join public.hr_hunt_supplies p on p.item_id = b.item_id where h.user_id = $1', [u]),
    billed: await num(db, "select count(*) from public.player_ledger where user_id = $1 and intent in ('supply_own', 'supply_buy')", [u]) });
  const took = async (u, was, how) => { const now = await holds(u); if (!(was.bag > 0) || !same(now, was)) bad.push('WB-FREE ' + how + ' his room moved ' + JSON.stringify(was) + ' to ' + JSON.stringify(now)); };
  const heldA = await holds(A), heldB = await holds(B);
  const milli = async (u) => num(db, 'select coalesce((select milli from public.hr_world_boss_shares where user_id = $1), 0)', [u]);
  const kept = [];
  await hunt(db, M, A, 'closed', from, 45, async () => { kept.push(await milli(A)); });
  await took(A, heldA, 'with the browser closed');
  await one(db, 'select public.hr_world_boss_tick()');
  const pool = async () => (await q(db, 'select size, dealt, fell_at from public.hr_world_boss_windows'))[0];
  const a1 = await milli(A);
  if (!(a1 > 0)) return [...bad, 'WB-POOL 45 minutes with the browser closed earned no points'];
  /* every settle adds to the points before it: they never fall, and they pass what the first paying settle gave */
  if (kept.some((x, i) => i > 0 && x < kept[i - 1]) || a1 <= kept.find((x) => x > 0)) bad.push('WB-POOL the points after each settle read ' + [...new Set(kept)].join(', '));
  if (await milli(B)) bad.push('WB-POOL one account\'s falls paid another\'s points');
  /* a pool the two empty together and neither alone: A's points now and half as many again */
  await db.query('update public.hr_world_boss_windows set size = $1', [Math.ceil(1.5 * a1 / 1000)]);
  await one(db, 'select public.hr_world_boss_tick()');
  if ((await pool()).fell_at) bad.push('WB-POOL he fell with health left');
  await hunt(db, M, B, 'viewed', from, 45);
  await took(B, heldB, 'watched');
  const b1 = await milli(B);
  if (!(b1 > 0)) return [...bad, 'WB-POOL 45 minutes watched earned no points'];
  if (await milli(A) !== a1) bad.push('WB-POOL the second account\'s falls moved the first\'s points');
  await one(db, 'select public.hr_world_boss_tick()'); await one(db, 'select public.hr_world_boss_tick()');
  const p = await pool();
  if (Number(p.dealt) !== Math.floor((a1 + b1) / 1000)) bad.push('WB-POOL the pool lost ' + p.dealt + ', the accounts earned ' + (a1 + b1) / 1000);
  if (!p.fell_at) bad.push('WB-POOL ' + p.dealt + ' points off ' + p.size + ' and he stands');
  const marks = () => num(db, 'select count(*) from public.hr_hearth_fire_boss'), lines = () => num(db, "select count(*) from public.chat_messages where from_name = 'Havora' and body like 'Havora drove Mossback off%'");
  if (await marks() !== 1 || await lines() !== 1) bad.push('WB-POOL his fall made ' + await marks() + ' fire marks and ' + await lines() + ' System lines, want one each');
  for (const u of [A, B]) {
    const v = await viewOf(db, u);
    if (!v || !v.pool || v.pool.left !== 0 || v.pool.fell !== true || v.points !== Math.floor((u === A ? a1 : b1) / 1000)) bad.push('WB-POOL ' + NAMES[u] + '\'s section reads ' + JSON.stringify(v && { pool: v.pool, points: v.points }));
  }
  /* the falls the engine played are the points: each hero's kills are its falls, a fall split over four */
  const kills = await num(db, `select coalesce(sum(t.kills), 0) from public.hunt_session_tally t join public.hunt_sessions h on h.id = t.session_id where h.user_id = $1 and h.hunt_id = $2`, [A, ROOM]);
  const falls = await num(db, 'select hero_falls from public.hr_world_boss_shares where user_id = $1', [A]);
  if (kills !== falls) bad.push('WB-POOL ' + kills + ' hero kills in the tally and ' + falls + ' falls counted');
  if (await num(db, `select count(*) from public.player_inventory where user_id in ($1, $2) and item_id like 'mossback%'`, [A, B])) bad.push('WB-POOL his body dropped a reward');

  /* WB-LATE: he has fallen, the points go on */
  await hunt(db, M, A, 'closed', from + 45 * 60000, 15);
  await one(db, 'select public.hr_world_boss_tick()');
  if (!(await milli(A) > a1)) bad.push('WB-LATE falls after his fall earned nothing');
  if (await marks() !== 1 || await lines() !== 1) bad.push('WB-LATE a second fall was marked');
  /* WB-POOL ADDS: one fall credited by hand lands ON TOP of the points before it, then is put back (the settles alone can't tell
     an add from a replace once a climbing party's later settles each pay more than the first: the mutant escaped on v0.3.38) */
  {
    const a2 = await milli(A), f2 = await num(db, 'select hero_falls from public.hr_world_boss_shares where user_id = $1', [A]);
    const lvA = await num(db, 'select public.hr_level_of($1, 0)', [A]), step = calledStep(lvA) + 45;
    const pts = await num(db, 'select public.hr_world_boss_points($1, $2)', [step, lvA]);
    await db.query("select public.hr_world_boss_credit(null, $1, now() - interval '1 minute', now(), $2::jsonb)", [step, JSON.stringify([{ user: A, slot: 0, delta: { journal: { meta: { kills: 1 } } } }])]);
    const a3 = await milli(A);
    if (!(pts > 0) || a3 !== a2 + pts * 1000) bad.push('WB-POOL one more fall of ' + pts + ' points left ' + a3 + ' milli on ' + a2 + ': a settle does not add to the points before it');
    await db.query('update public.hr_world_boss_shares set milli = $1, hero_falls = $2 where user_id = $3', [a2, f2, A]);
  }

  /* WB-PAID: lift each account to Mark 2 (the play above is minutes, the mark is six party hours) and claim */
  const items = async (u) => (await q(db, 'select item_id, qty from public.account_bank where user_id = $1 order by item_id', [u])).map((i) => i.item_id + ' x' + i.qty);
  const journal = (u) => num(db, "select count(*) from public.player_ledger where user_id = $1 and intent = 'world_boss_claim'", [u]);
  if ((await claim(db, A)).error !== 'nothing_to_claim') bad.push('WB-PAID a mark was paid under its points');
  await db.query('update public.hr_world_boss_shares set milli = $1', [WORLD_BOSS_MARKS[1].hours * WORLD_BOSS.pointsPartyHour * 1000]);
  for (const u of [A, B]) {
    const key = idem(), v = await claim(db, u, key);
    const got = await items(u);
    if (v.ok !== true || !same(v.paid.marks, [1, 2]) || got.length !== 2 || !got.includes(WORLD_BOSS_TROPHY.id + ' x1') || !got.some((x) => /^mossback_cloak_\w+ x1$/.test(x))) bad.push('WB-PAID ' + NAMES[u] + ' claimed ' + short(v) + ' and holds ' + got.join(', '));
    const again = await claim(db, u, key), fresh = await claim(db, u);
    if (again.ok !== true || again.replayed !== true) bad.push('WB-PAID the same key again answered ' + short(again));
    if (fresh.error !== 'nothing_to_claim') bad.push('WB-PAID a new key answered ' + short(fresh));
    if (!same(await items(u), got) || await journal(u) !== 3) bad.push('WB-PAID ' + NAMES[u] + ' was paid twice: ' + (await items(u)).join(', ') + ', ' + await journal(u) + ' journal rows');
  }
  /* Mark 3 adds days to Mark 1's, no second claw */
  const until = await one(db, 'select buff_until from public.hr_world_boss_accounts where user_id = $1', [A]);
  await db.query('update public.hr_world_boss_shares set milli = $1 where user_id = $2', [WORLD_BOSS_MARKS[2].hours * WORLD_BOSS.pointsPartyHour * 1000, A]);
  const third = await claim(db, A);
  const days = await one(db, 'select extract(epoch from (buff_until - $2::timestamptz)) / 86400 from public.hr_world_boss_accounts where user_id = $1', [A, until]);
  if (third.ok !== true || !same(third.paid.marks, [3]) || third.paid.items.length || Math.abs(Number(days) - WORLD_BOSS_MARKS[2].buffDays) > 0.001) bad.push('WB-PAID Mark 3 answered ' + short(third) + ' and moved the buff by ' + days + ' days');

  /* WB-BUFF: every hero of the account, and nobody else's; and a mark claimed mid-hunt waits for the next Enter (lever horizon): A's four
     entered before the claim, so they play without it until the mark is one that began before their Enter */
  await hero0(db, M, C, { level: 20, gold: 0 });
  const cases = [[A, 0, false], [A, 3, false], [C, 0, false]];
  for (const [u, slot] of [[A, 0], [A, 3]]) {
    if ('worldBossBuff' in await one(db, 'select public.hr_perks_of($1::uuid, $2)', [u, slot])) bad.push('WB-BUFF ' + NAMES[u] + '\'s hero ' + slot + ' plays a mark claimed in its running hunt');
  }
  await db.query('update public.hr_world_boss_accounts set buff_from = (select min(h.entered_at) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null) where user_id = $1', [A]);
  cases.splice(0, 2, [A, 0, true], [A, 3, true]);
  for (const [u, slot, on] of cases) {
    const perks = await one(db, 'select public.hr_perks_of($1::uuid, $2)', [u, slot]);
    if (('worldBossBuff' in perks) !== on) bad.push('WB-BUFF ' + NAMES[u] + '\'s hero ' + slot + (on ? ' has no mark' : ' has the mark'));
    const more = permanentBonus('damage', normalisePerkState(perks)) - permanentBonus('damage', normalisePerkState({ ...perks, worldBossBuff: false }));
    if (Math.abs(more - (on ? WORLD_BOSS_BUFF.damagePm / 1000 : 0)) > 1e-9) bad.push('WB-BUFF ' + NAMES[u] + '\'s hero ' + slot + ' deals ' + more + ' more damage');
  }
  return bad;
}

/* ── WB-REPORT ────────────────────────────────────────────────────────────── */
async function reportArm(boot) {
  const bad = [];
  const { db, M } = await booted(boot);
  await scope(db, 'everyone');
  await four(db, M, A);
  const lastOf = async (slot = 0) => ((await one(db, 'select public.hr_world_boss_view($1::uuid, $2)', [A, slot])) || {}).last;
  const total = async () => (await viewOf(db, A)).points;
  const session = (slot) => one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = $2 order by entered_at desc limit 1', [A, slot]);
  /* the page's own reading of the hero's state: why the hunt ended (the alerts' and the summary's), and the summary's points */
  const browser = async () => { const st = await as(db, A, 'select public.hr_state_of($1::uuid, 0)', [A]), cs = { read: (k) => st[k] }, h = huntOf(cs), e = endedSessionOf(cs); return [h && h.ended ? h.endReason : null, e && e.reason, e && e.points]; };
  if (await lastOf() !== null) bad.push('WB-REPORT a four that never hunted him reads ' + JSON.stringify(await lastOf()));
  const now = Math.floor(Date.now() / 1000) * 1000, first = now - 80 * 60000, second = now - 40 * 60000;
  if ((await enter(db, A)).ok !== true) return [...bad, 'WB-REPORT the four did not get in'];
  await backdate(db, A, first);
  await hunt(db, M, A, 'closed', first, 24);
  const t1 = await total();
  for (const slot of [0, 3]) {
    const l = await lastOf(slot);
    if (!(t1 > 0) || !l || l.session !== await session(slot) || Math.abs(l.points - t1) > 1 || l.home !== null) bad.push('WB-REPORT hero ' + slot + '\'s first hunt reads ' + JSON.stringify(l) + ', the account earned ' + t1);
  }
  /* the player's own Leave: the event sent nobody home */
  for (let i = 0; i < 4; i++) await db.query('select public.hr_hunt_leave_pending($1::uuid, $2)', [A, i]);
  await one(db, 'select public.hr_world_boss_tick()');
  if ((await lastOf()).home !== null) bad.push('WB-REPORT a pressed Leave reads as the event\'s end');
  await db.query('update public.hunt_sessions set leave_at = to_timestamp($2::bigint) where user_id = $1 and ended_at is null', [A, (first + 25 * 60000) / 1000]);
  await hunt(db, M, A, 'closed', first + 24 * 60000, 6);
  const t2 = await total(), left = await browser();
  if (left[0] !== 'left' || left[1] !== 'left') bad.push('WB-REPORT a pressed Leave is read in the browser as ' + JSON.stringify(left));
  const again = await enter(db, A);
  if (again.ok !== true) return [...bad, 'WB-REPORT the four did not get in again: ' + short(again)];
  await backdate(db, A, second);
  if ((await lastOf()).points !== 0) bad.push('WB-REPORT a hunt just begun reads ' + JSON.stringify(await lastOf()));
  await hunt(db, M, A, 'viewed', second, 24);
  const t3 = await total(), l2 = await lastOf();
  if (!(t3 > t2) || l2.session !== await session(0) || Math.abs(l2.points - (t3 - t2)) > 1) bad.push('WB-REPORT the second hunt reads ' + JSON.stringify(l2) + ', the account went from ' + t2 + ' to ' + t3);
  /* his window closes: the tick sends the four home and each hunt says when */
  await db.query("update public.hr_live_events set first_at = now() + interval '20 days' where event_id = $1", [WORLD_BOSS.event]);
  await one(db, 'select public.hr_world_boss_tick()');
  for (const slot of [0, 3]) if (!(await lastOf(slot)).home) bad.push('WB-REPORT the hunt his leaving ended reads ' + JSON.stringify(await lastOf(slot)) + ' for hero ' + slot);
  /* ...and once their last settle lands, the browser reads the event's end and this hunt's points off the real answer */
  await db.query('update public.hunt_sessions set leave_at = to_timestamp($2::bigint) where user_id = $1 and ended_at is null', [A, (second + 25 * 60000) / 1000]);
  await hunt(db, M, A, 'closed', second + 24 * 60000, 6);
  const over = await browser(), t4 = await total();
  if (over[0] !== 'event_over' || over[1] !== 'event_over' || Math.abs(over[2] - (t4 - t2)) > 1) bad.push('WB-REPORT the hunt his leaving ended is read in the browser as ' + JSON.stringify(over) + ', the account earned ' + (t4 - t2));
  /* a hero whose latest hunt was elsewhere carries none */
  await db.query('update public.hunt_sessions set hunt_id = $2 where id = $1', [await session(0), FROM]);
  if (await lastOf() !== null) bad.push('WB-REPORT a hunt elsewhere reads ' + JSON.stringify(await lastOf()));
  /* the next event: the account's first settle in it takes its last event's hunts away, and nobody else's */
  await hero0(db, M, B, { level: 40, inv: {}, gold: 0 });
  await db.query('insert into public.hr_world_boss_hunts (user_id, session_id, milli) values ($1, $2::uuid, 5000)', [B, idem()]);
  await db.query("update public.hr_world_boss_hunts set last_at = now() - interval '1 day'");
  await db.query("update public.hr_live_events set first_at = date_trunc('minute', now()) - interval '10 minutes' where event_id = $1", [WORLD_BOSS.event]);
  const next = await enter(db, A), third = now - 8 * 60000;
  if (next.ok !== true) return [...bad, 'WB-REPORT the four did not get in to the next event: ' + short(next)];
  await backdate(db, A, third);
  /* a hunt still running keeps what it has: a test event's window is a day, and a hunt may cross midnight */
  await db.query("insert into public.hr_world_boss_hunts (user_id, session_id, milli, last_at) values ($1, $2, 7000, now() - interval '1 day')", [A, await session(0)]);
  await hunt(db, M, A, 'closed', third, 6);
  const old = (await q(db, "select user_id, count(*)::int as n, sum(milli)::int as milli from public.hr_world_boss_hunts where last_at < now() - interval '1 hour' group by 1")).map((r) => [r.user_id, r.n, r.milli]);
  if (!same(old, [[B, 1, 5000]])) bad.push('WB-REPORT once the next event is hunted, the last one\'s hunts are ' + JSON.stringify(old) + ', want the other account\'s one alone');
  const t5 = await total(), l5 = (await lastOf()).points;
  if (!(t5 > 0) || Math.abs(l5 - t5 - 7) > 1) bad.push('WB-REPORT a running hunt that had 7 points reads ' + l5 + ' in the next event, the account earned ' + t5);
  return bad;
}

/* ── WB-AFTER ─────────────────────────────────────────────────────────────── */
/* `slot` works one lot of `JOB` to its end by the real verbs, two hours ago */
const JOB = 'ore_b0', JOB_NAME = jobRecipes().find((j) => j.id === JOB).name;
async function worked(db, uid, slot) {
  const quote = await one(db, 'select public.hr_trade_job_quote($1, $2, $3, 1)', [uid, slot, JOB]);
  const r = await as(db, uid, 'select public.hr_trade_job_start($1, $2, 1, $3, $4::uuid)', [slot, JOB, Number(quote.work && quote.work.gold !== undefined ? quote.work.gold : quote.fee), idem()]);
  if (!r || r.ok !== true) throw new Error('harness: the job refused: ' + short(r));
  await db.query("update public.trade_jobs set started_at = now() - interval '3 hours', ends_at = now() - interval '2 hours' where user_id = $1 and slot = $2 and settled_at is null", [uid, slot]);
  await db.query('select public.hr_trade_jobs_sweep(500, $1)', [uid]);
}
async function afterArm(boot) {
  const bad = [];
  const { db, M } = await booted(boot);
  await scope(db, 'everyone');
  await db.query("update public.hr_flags set enabled = true where key = 'trade_jobs'");
  /* two fours, one hunting with the browser closed and one watched, and a hero alone; each hero's own choice (none: it never picked) */
  const PICKS = [['job', null], [null, null], ['wait', null], ['train', 'melee']];
  const who = [[A, 'closed', PICKS], [B, 'viewed', PICKS], [C, 'closed', [['train', 'melee']]]];
  const last = async (uid, slot) => (await q(db, 'select id, end_reason, after_done from public.hunt_sessions where user_id = $1 and slot = $2 and hunt_id = $3 order by entered_at desc limit 1', [uid, slot, ROOM]))[0];
  const jobs = (uid, slot) => num(db, 'select count(*) from public.trade_jobs where user_id = $1 and slot = $2 and settled_at is null and recipe = $3', [uid, slot, JOB]);
  const words = async (uid, slot) => { const st = await as(db, uid, 'select public.hr_state_of($1::uuid, $2)', [uid, slot]); return afterDoneWords({ read: (k) => st[k] }, (await last(uid, slot)).id, 'Hero'); };
  const window = (at) => db.query(`update public.hr_live_events set first_at = ${at} where event_id = $1`, [WORLD_BOSS.event]);
  const now = Math.floor(Date.now() / 1000) * 1000, before = now - 80 * 60000, late = now - 30 * 60000;
  const out = async (uid, picks, start) => {
    for (const [slot, [choice, skill]] of picks.entries()) await db.query('update public.player_state set after_choice = $3, after_skill = $4 where user_id = $1 and slot = $2', [uid, slot, choice, skill]);
    const r = await enter(db, uid);
    if (r.ok !== true) throw new Error('harness: ' + NAMES[uid] + ' did not get in: ' + short(r));
    await backdate(db, uid, start);
  };
  const home = async (uid, door, start) => {
    await hunt(db, M, uid, door, start, 6);
    await one(db, 'select public.hr_world_boss_tick()');
    await db.query('update public.hunt_sessions set leave_at = to_timestamp($2::bigint) where user_id = $1 and ended_at is null', [uid, (start + 7 * 60000) / 1000]);
    await hunt(db, M, uid, door, start + 6 * 60000, 6);
  };
  for (const [uid, , picks] of who) {
    await four(db, M, uid, { heroes: picks.length });
    for (let s = 0; s < picks.length; s++) await worked(db, uid, s);
  }
  /* a Leave pressed while he stood: his window closes on a hunt already leaving, and its hero waits in town with nothing done */
  await out(A, PICKS, before);
  await hunt(db, M, A, 'closed', before, 3);   // points of its own, so his section has the hunt
  for (let s = 0; s < 4; s++) await db.query('select public.hr_hunt_leave_pending($1::uuid, $2)', [A, s]);
  await window("now() + interval '20 days'");
  await home(A, 'closed', before + 3 * 60000);
  await one(db, 'select public.hr_hunt_after_sweep(500)');
  for (let s = 0; s < 4; s++) {
    const l = await last(A, s), n = await jobs(A, s);
    if (l.end_reason !== 'left' || l.after_done !== null || n || await inRoom(db, A)) bad.push('WB-AFTER a Leave pressed before he went left hero ' + s + ' at ' + JSON.stringify({ ...l, jobs: n }));
  }
  if (bad.length) return bad;
  /* the event closes on the hunts nobody was leaving */
  await window("date_trunc('hour', now()) - interval '3 hours 30 minutes'");
  for (const [uid, , picks] of who) await out(uid, picks, late);
  await window("now() + interval '20 days'");
  for (const [uid, door, picks] of who) {
    await home(uid, door, late);
    const ends = await Promise.all(picks.map((_, s) => last(uid, s)));
    if (ends.some((e) => e.end_reason !== 'left')) return [...bad, 'WB-AFTER harness: the ends ' + JSON.stringify(ends)];
    const going = await words(uid, 0), alone = picks.length === 1;
    if (going !== (alone ? 'Hero is heading to the yard to train Melee.' : `Hero is going back to work. Job: ${JOB_NAME}.`)) bad.push(`WB-AFTER ${door}: before the sweep the page reads ` + JSON.stringify(going));
    await one(db, 'select public.hr_hunt_after_sweep(500)');
    await one(db, 'select public.hr_hunt_after_sweep(500)');
    for (const [s, [choice]] of picks.entries()) {
      const d = (await last(uid, s)).after_done, n = await jobs(uid, s), yard = await num(db, "select count(*) from public.hunt_sessions h join public.hr_training_grounds g on g.hunt_id = h.hunt_id where h.user_id = $1 and h.slot = $2 and h.ended_at is null", [uid, s]);
      const said = await words(uid, s), got = JSON.stringify({ done: d, jobs: n, yard, said });
      if (choice === 'wait') { if (n || yard || !d || d.why !== 'chose_wait' || said !== 'Hero waited in town') bad.push(`WB-AFTER ${door}: a hero set to wait reads ` + got); }
      else if (choice === 'train') { if (n || yard !== 1 || !d || d.state !== 'started' || said !== 'Hero is training Melee at the yard.') bad.push(`WB-AFTER ${door}: a hero set to train reads ` + got); }
      else if (n !== 1 || yard || !d || d.state !== 'started' || said !== `Hero went back to work. Job: ${JOB_NAME}.`) bad.push(`WB-AFTER ${door}: a hero set to ${choice || 'nothing'} stands in town: ` + got);
    }
  }
  return bad;
}

const ARMS = { door: doorArm, pool: poolArm, report: reportArm, after: afterArm };

const F = (n, a) => 'public.' + n + '(' + a + ')';
/* his room as the engine reads it, but charging for supplies as any other does */
const PRICED = () => { const g = huntGroundOf(ROOM); return { [ROOM]: { ...g, ground: { ...g.ground, freeSupplies: false } } }; };
const MUTANTS = [
  { name: 'his room charges for supplies', arm: 'pool', grounds: PRICED, want: /WB-FREE/ },
  { name: 'the switch is not asked', arm: 'door', fn: F('hr_world_boss_window', 'uuid,timestamptz'), find: 'or not public.hr_feature_on(r.switch_id, p_user) then', repl: 'then', want: /WB-OFF/ },
  { name: 'a named account gets the real event', arm: 'door', fn: F('hr_world_boss_window', 'uuid,timestamptz'), find: "and f.scope = 'everyone')", repl: "and f.scope <> 'off')", want: /WB-TEST/ },
  { name: 'every door opens his room', arm: 'door', fn: F('hr_hunt_admit', 'uuid,integer,text'), find: "if current_setting('hr.world_boss', true) is distinct from p_hunt then", repl: 'if false then', want: /WB-DOOR/ },
  { name: 'his room opens before the party is told', arm: 'door', fn: F('hr_party_told_ms', 'uuid,integer,uuid,integer,text,text'), find: 'select case when min(n.at) is null then null', repl: 'select case when true then 0', want: /WB-TOLD the party was not told first/ },
  { name: 'his door takes back what it told', arm: 'door', fn: F('hr_world_boss_enter', 'integer,uuid'), find: "    if v_r->>'error' = 'party_told' then return v_r; end if;\n", repl: '', want: /WB-TOLD it left/ },
  { name: 'only the leader\'s Level is read', arm: 'door', fn: F('hr_world_boss_enter', 'integer,uuid'), find: 'where m.party_id = v_party and l.lv < r.min_level', repl: 'where false', want: /WB-DOOR a member under/ },
  { name: 'a fall pays by a flat rate', arm: 'door', fn: F('hr_world_boss_points', 'integer,integer'), find: 'least(d.gap_max, p_step - public.hr_world_boss_called(p_level))', repl: '0', want: /WB-DATA a fall/ },
  { name: 'a closed switch leaves heroes in his room', arm: 'door', fn: F('hr_world_boss_tick', ''), find: 'perform public.hr_hunt_leave_pending(s.user_id, s.slot);', repl: 'null;', want: /WB-OFF a four stayed/ },
  { name: 'a settle forgets the points before it', arm: 'pool', fn: F('hr_world_boss_credit', 'text,integer,timestamptz,timestamptz,jsonb'), find: 'milli = s.milli + excluded.milli', repl: 'milli = excluded.milli', want: /WB-/ },
  { name: 'he falls again every minute', arm: 'pool', fn: F('hr_world_boss_tick', ''), find: 'if v_sum = w.dealt then continue; end if;', repl: 'delete from public.hr_hearth_fire_boss; w.fell_at := null;', want: /WB-POOL his fall made/ },
  { name: 'a mark is paid on every press', arm: 'pool', fn: F('hr_world_boss_claim', 'integer,uuid'), find: 'and m.mark <> all (h.claimed)', repl: '', want: /WB-PAID/ },
  { name: 'a mark is paid with no points', arm: 'pool', fn: F('hr_world_boss_claim', 'integer,uuid'), find: 'h.milli >= m.hours::bigint * r.hour_points * 1000', repl: 'true', want: /WB-PAID a mark was paid under/ },
  { name: 'everybody has the buff', arm: 'pool', fn: F('hr_perks_of', 'uuid,integer'), find: 'where b.user_id = p_user and b.buff_until > now()', repl: 'where b.buff_until > now()', want: /WB-BUFF/ },
  { name: 'a hunt keeps its last settle alone', arm: 'report', fn: F('hr_world_boss_credit', 'text,integer,timestamptz,timestamptz,jsonb'), find: 'milli = x.milli + excluded.milli', repl: 'milli = excluded.milli', want: /WB-REPORT hero/ },
  { name: 'every hunt reads the whole event\'s points', arm: 'report', fn: F('hr_world_boss_view', 'uuid,integer'), find: 'coalesce(x.milli, 0) / 1000', repl: 'coalesce(h.milli, 0) / 1000', want: /WB-REPORT (a hunt just begun|the second hunt)/ },
  { name: 'the event sends a hunt home and does not say so', arm: 'report', fn: F('hr_world_boss_tick', ''), find: 'values (s.user_id, s.id, now())', repl: 'values (s.user_id, s.id, null)', want: /WB-REPORT the hunt his leaving ended/ },
  { name: 'the last event\'s hunts stay for good', arm: 'report', fn: F('hr_world_boss_credit', 'text,integer,timestamptz,timestamptz,jsonb'), find: 'if not exists (select 1 from public.hr_world_boss_shares s where s.window_start = w.starts and s.user_id = v_m.u) then', repl: 'if false then', want: /WB-REPORT once the next event is hunted/ },
  { name: 'one account\'s first settle takes every account\'s hunts', arm: 'report', fn: F('hr_world_boss_credit', 'text,integer,timestamptz,timestamptz,jsonb'), find: 'where x.user_id = v_m.u and x.last_at < w.starts', repl: 'where x.last_at < w.starts', want: /WB-REPORT once the next event is hunted/ },
  { name: 'a hunt that crosses into the next window loses its points', arm: 'report', fn: F('hr_world_boss_credit', 'text,integer,timestamptz,timestamptz,jsonb'), find: 'and not exists (select 1 from public.hunt_sessions h where h.id = x.session_id and h.ended_at is null)', repl: '', want: /WB-REPORT a running hunt that had 7/ },
  { name: 'a hunt elsewhere carries his points', arm: 'report', fn: F('hr_world_boss_view', 'uuid,integer'), find: ' where l.hunt_id = r.hunt_id', repl: '', want: /WB-REPORT a hunt elsewhere/ },
  { name: 'the event\'s end starts nothing (as before)', arm: 'after', fn: F('hr_hunt_resume', 'uuid,integer,uuid,text,bigint'), find: 'if p_end is null or not (v_event or ', repl: 'if p_end is null or not (false or ', want: /WB-AFTER closed: (before|a hero set to job)/ },
  { name: 'the town job starts after stamina alone', arm: 'after', fn: F('hr_hunt_resume', 'uuid,integer,uuid,text,bigint'), find: 'v_spent := v_event or ', repl: 'v_spent := ', want: /WB-AFTER closed: (before|a hero set to job)/ },
  { name: 'a pressed Leave starts the choice', arm: 'after', fn: F('hr_hunt_resume', 'uuid,integer,uuid,text,bigint'), find: ' and x.session_id = p_session and x.home_at is not null);', repl: ' and x.session_id = p_session);', want: /WB-AFTER a Leave pressed/ },
  { name: 'the event overrules a Leave pressed first', arm: 'after', fn: F('hr_world_boss_tick', ''), find: 'and h.leave_at is null and h.change_at is null', repl: '', want: /WB-AFTER a Leave pressed/ },
  { name: 'a mark claimed mid-hunt plays in that hunt', arm: 'pool', fn: F('hr_perks_of', 'uuid,integer'),
    find: ' and b.buff_until > now()\n           and b.buff_from <= coalesce(', repl: ' and b.buff_until > now()\n           and b.buff_from <= greatest(now(), ', want: /WB-BUFF .* plays a mark claimed/ },
];

async function main() {
  const only = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);
  if (process.argv.includes('--mutate') || process.argv.includes('--selftest')) {
    if (process.env.HR_MUTANT_CONTROL) {
      const bad = await ARMS.door(() => bootReplay());
      console.log('world-boss-db --mutate: control ran the clean tree: ' + (bad.length ? bad.join('; ') : 'green'));
      process.exit(0);
    }
    let escaped = 0;
    const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9);
    const list = MUTANTS.filter((m) => (!pick || m.name.includes(pick)) && (!only || m.arm === only));
    for (const m of list) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.grounds) return b;
        const def = String(await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
        if (!def.includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 70)));
        await b.db.exec(def.replace(m.find, () => m.repl));
        return b;
      };
      let got = [];
      GROUNDS = m.grounds ? m.grounds() : undefined;
      try { got = await ARMS[m.arm](boot); } catch (e) { if (/HARNESS/.test(String(e.message))) throw e; got = ['WB-THREW ' + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + String(got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? `world-boss-db --mutate: ${escaped} ESCAPED` : `world-boss-db --mutate: ${list.length}/${list.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  const bad = [];
  for (const arm of Object.keys(ARMS)) if (!only || arm === only) { bad.push(...await ARMS[arm](() => bootReplay())); await closeReplays(); }
  for (const p of bad) console.log('FAIL  ' + p);
  console.log(bad.length ? 'world-boss-db: ' + bad.length + ' FAILED'
    : 'world-boss-db: green (the data, the switch off, one door, one pool two accounts emptied with the browser open and closed, each mark paid once)');
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
