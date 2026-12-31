#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/clan-boss-db.mjs — THE CLAN BOSS ON THE REPLAYED CHAIN WITH THE SHIPPED ENGINE (supabase/migrations/2785-clan-boss.sql).
// ci-step: db-replay-4 | The Clan Boss - one Health bar two members empty, an attack broken once for all, Spoils rolled once, off means nothing
// ci-run: node tests/clan-boss-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/clan-boss-db.mjs --mutate
//
//   node tests/clan-boss-db.mjs            the guard
//   node tests/clan-boss-db.mjs --mutate   every planted defect must turn it red
//
// mutant-anchors: supabase/migrations/2785-clan-boss.sql supabase/migrations/2961-signature-names.sql supabase/migrations/2962-clan-boss-party-weight.sql supabase/migrations/3695-clan-boss-who-fought.sql src/data/clan-boss.js src/data/danger.js tools/balance-program/world-boss-points.mjs
//
//   CB-DATA    the server's rule, his attacks and the points of a fall are the data's, number for number
//   CB-OFF     the switch as it ships: no section, every verb refuses clan_boss_closed, his room is refused at the other doors, nothing written; closed again
//              under a hunt, the tick sends it home
//   CB-DOOR    the ordinary door and a party's Start refuse his room by name; no clan, no fight, a member's Call, a hero under his Level, a member who joined
//              after the Call and a second fight in the week are each refused, nobody in
//   CB-FIGHT   two members, each its own four on the real engine: one with the browser closed (the tick), one watched (the edge's settle). Each earns its own
//              points and time, both come off one Health bar, and the attacks each countered are counted
//   CB-BROKEN  an attack broken once is named once, is in what the engine reads of both hunts, closed and viewed, and is never countered again
//   CB-FALL    he falls once: one clan line, both hunts sent home, one piece for two fighters
//   CB-SPOILS  a claim and a withdrawal; the piece goes to one claimer, the other's next roll is 20 better; a second resolve moves nothing
//   CB-NAMES   a won Signature is announced by its own name, and the server's names are the data's
//   CB-CACHE   a cache for each two hours, once, to Storage and the journal; the same key replays
//   CB-WHO     what a fight pays follows who fought: a Level 104 hero at the door while a Level 10 fights pays the Level 10's cache, three heroes gone at once
//              count for no piece, a four seen for half a minute leaves his Health where it was, and he has the Health of the clan that called him
//   CB-HOURS   the eighth hour ends the account's part: its hunt goes home, the door refuses it and a settle past it adds nothing
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { CLAN_BOSS } from '../src/data/clan-boss.js';
import { SIGNATURES } from '../src/data/signatures.js';
import { CALL_ATTACKS, FOE_ATTACKS, FOE_ATTACK_SPELLS } from '../src/data/foe-attacks.js';
import { EVENT_GROUNDS } from '../src/data/danger.js';
import { pointsOfFall, calledStep } from '../tools/balance-program/world-boss-points.mjs';
import { H, as, bossFour, idem, num, whatIf } from './_boss-four.mjs';

const { one, q } = H;
const ROOM = CLAN_BOSS.hunt;
const [A, B, C] = ['0a', '0b', '0c'].map((n) => '00000000-0000-4000-8000-0000002285' + n);
const NAMES = { [A]: 'Aldor', [B]: 'Brena', [C]: 'Corin' };
const { hero0, four, backdate, inRoom, hunt } = bossFour({ room: ROOM, names: NAMES });
const HOUR = 3600000;
const ATTACKS = FOE_ATTACKS[CLAN_BOSS.of];
const short = (v) => JSON.stringify(v && v.error ? { error: v.error, need: v.need, who: v.who } : v && typeof v === 'object' ? { ok: v.ok, entered: v.entered, paid: v.paid, piece: v.piece } : v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const call = (db, uid, key) => as(db, uid, 'select public.hr_clan_boss_call(0, $1::uuid)', [key || idem()]);
const enter = (db, uid, key) => as(db, uid, 'select public.hr_clan_boss_enter(0, $1::uuid)', [key || idem()]);
const claim = (db, uid, n) => as(db, uid, 'select public.hr_clan_boss_claim(0, $1, $2::uuid)', [n, idem()]);
const collect = (db, uid, key) => as(db, uid, 'select public.hr_clan_boss_collect(0, $1::uuid)', [key || idem()]);
const tick = (db) => one(db, 'select public.hr_clan_boss_tick()');
const viewOf = (db, uid) => one(db, 'select public.hr_clan_boss_view($1::uuid, 0)', [uid]);
const scope = (db, to) => db.query('update public.hr_feature_switches set scope = $2 where switch_id = $1', [CLAN_BOSS.switch, to]);
const fighter = async (db, uid) => (await q(db, 'select * from public.hr_clan_boss_fighters where user_id = $1', [uid]))[0];
const lines = (db, like) => num(db, "select count(*) from public.chat_messages where channel like 'clan:%' and body like $1", [like]);

async function booted(boot) {
  const { db } = await boot();
  await H.pinDice(db);
  const M = await H.loadEdge(H.ROOT);
  /* his attacks wait for the boss release's own switch (src/data/foe-attacks.js): he is opened only after it, so every case here plays with it on */
  (await import(pathToFileURL(join(H.ROOT, 'src/data/foe-attacks.js')).href + sourceQuery(H.ROOT))).ATTACK_SWITCH.live = true;
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query('update public.hr_tick_config set enabled = true where id');
  return { db, M };
}
/* one clan: the first its leader, all in it since yesterday */
async function clanOf(db, ...uids) {
  const id = await one(db, "insert into public.clans (id, name, created_by) values (gen_random_uuid(), 'Drainwatch', $1) returning id", [uids[0]]);
  for (const [i, u] of uids.entries()) await db.query("insert into public.clan_members (clan_id, user_id, role, joined_at) values ($1, $2, $3, now() - interval '1 day')", [id, u, i ? 'member' : 'leader']);
  return id;
}

/* ── CB-DATA, CB-OFF, CB-DOOR ─────────────────────────────────────────────── */
async function doorArm(boot) {
  const bad = [];
  const { db, M } = await booted(boot);
  const g = EVENT_GROUNDS[ROOM], c = CLAN_BOSS;
  const r = (await q(db, 'select * from public.hr_clan_boss_rule where id'))[0];
  const want = { switch_id: c.switch, hunt_id: ROOM, monster_id: c.monster, mode_id: c.mode, of_monster: c.of, min_level: c.minLevel, hours: c.hours, join_close_hours: c.joinCloseHours, hour_points: c.pointsPartyHour,
    fall_points: c.fallPoints, hours_each: c.hoursEach, party_full: c.partyFull, weigh_minutes: c.weighMinutes, party_weight: c.partyWeight, roster_each: c.rosterEach, claim_falls: c.claimFalls, cap_hours: c.capHours, reward_hours: c.rewardHours, spoils_of: c.spoils.of, spoils_per: c.spoils.per, hero_first: c.spoils.heroFirst, hero_next: c.spoils.heroNext, claim_hours: c.spoils.claimHours,
    roll_max: c.rollMax, luck_each: c.luckEach, signature_one_in: c.signatureOneIn, ref_step: g.refStep, ref_level: g.refLevel, level_steps: g.levelSteps };
  for (const [k, v] of Object.entries(want)) if (!same(typeof v === 'number' ? Number(r[k]) : r[k], v)) bad.push('CB-DATA the rule\'s ' + k + ' is ' + r[k] + ', the data says ' + v);
  const mine = (await q(db, 'select attack_id, counter, break_each from public.hr_clan_boss_attacks order by attack_id')).map((a) => [a.attack_id, a.counter, a.break_each]);
  const wantAttacks = ATTACKS.map((a) => [a.id, FOE_ATTACK_SPELLS[a.id].counter, c.breakEach[a.id]]).sort((x, y) => (x[0] < y[0] ? -1 : 1));
  if (!same(mine, wantAttacks)) bad.push('CB-DATA his attacks are ' + JSON.stringify(mine) + ', the data says ' + JSON.stringify(wantAttacks));
  if (!same(Object.keys(CALL_ATTACKS[c.monster].rows), Object.keys(c.breakEach))) bad.push('CB-DATA an attack he uses cannot be Broken');
  /* the clan's chat line spells each attack in SQL: it is the name the game shows (3391: he has no tail, so Tail Lash is Mace Swing) */
  const said = await one(db, "select prosrc from pg_proc where oid = 'public.hr_clan_boss_tick()'::regprocedure");
  for (const id of Object.keys(c.breakEach)) if (!said.includes("'" + FOE_ATTACK_SPELLS[id].n + "'")) bad.push('CB-NAMES the clan chat has no "' + FOE_ATTACK_SPELLS[id].n + '"');
  for (const lv of [10, 41, 90, 180]) for (const d of [-400, -30, 0, 45, 5000]) {
    const step = calledStep(lv, g) + d, got = await num(db, 'select public.hr_clan_boss_points($1, $2)', [step, lv]), exp = pointsOfFall(step, lv, g, c.fallPoints);
    if (got !== exp) bad.push('CB-DATA a fall at step ' + step + ', Level ' + lv + ' is ' + got + ' points, the data\'s rule ' + exp);
  }

  /* THE SWITCH AS IT SHIPS */
  const shipped = await one(db, 'select scope from public.hr_feature_switches where switch_id = $1', [c.switch]);
  if (shipped !== 'off') bad.push('CB-OFF the switch ships ' + shipped);
  await four(db, M, A);
  await hero0(db, M, B, { level: 9, inv: { cooked_shrimp: 50 }, gold: 1000 });
  await hero0(db, M, C, { level: 40, inv: { cooked_shrimp: 50 }, gold: 1000 });
  const closed = async (why) => { for (const [name, f] of Object.entries({ Call: call, Enter: enter, Claim: (d, u) => claim(d, u, 1), Collect: collect })) { const v = await f(db, A); if (v.error !== 'clan_boss_closed') bad.push('CB-OFF ' + why + ': ' + name + ' answered ' + short(v)); } };
  await closed('as shipped');
  await tick(db);
  if (await viewOf(db, A) !== null || ((await as(db, A, 'select public.hr_state_of($1::uuid, 0)', [A])) || {}).clan_boss) bad.push('CB-OFF the section is there');

  await scope(db, 'everyone');
  let v = await as(db, C, `select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid)`, [ROOM, idem()]);
  if (v.ok === true || !JSON.stringify(v).includes('clan_boss_only')) bad.push('CB-DOOR the ordinary door answered ' + short(v));
  v = await as(db, A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [ROOM, idem()]);
  if (v.ok === true || !JSON.stringify(v).includes('clan_boss_only')) bad.push('CB-DOOR a party\'s Start answered ' + short(v));
  const refuse = async (what, p, error) => { const x = await p; if (x.error !== error) bad.push('CB-DOOR ' + what + ' answered ' + short(x) + ', want ' + error); };
  await refuse('a Call without a clan', call(db, A), 'no_clan');
  await refuse('Enter without a clan', enter(db, A), 'no_clan');
  const clan = await clanOf(db, A, B);
  await refuse('Enter with no fight', enter(db, A), 'clan_boss_none');
  await refuse('a member\'s Call', call(db, B), 'clan_boss_rank');
  v = await call(db, A);
  if (v.ok !== true || !v.clan_boss || !v.clan_boss.fight || v.clan_boss.fight.live !== true || await lines(db, 'called the Rat King%') !== 1) bad.push('CB-DOOR the leader\'s Call answered ' + short(v));
  await refuse('a second Call', call(db, A), 'clan_boss_open');
  await refuse('a hero under his Level', enter(db, B), 'clan_boss_level');
  await db.query("insert into public.clan_members (clan_id, user_id, role, joined_at) values ($1, $2, 'member', now() + interval '1 minute')", [clan, C]);
  await refuse('a member who joined after the Call', enter(db, C), 'clan_boss_new_member');
  await db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 2', [A, M.XP.charXpForLevel(9)]);
  v = await enter(db, A);
  if (v.error !== 'clan_boss_level' || v.who !== NAMES[A] + 'c' || v.need !== c.minLevel) bad.push('CB-DOOR a four with one under his Level answered ' + short(v));
  for (const u of [A, B, C]) if (await inRoom(db, u)) bad.push('CB-DOOR a refused press left ' + NAMES[u] + ' in his room');
  if (await num(db, 'select size + (select count(*) from public.hr_clan_boss_fighters) from public.hr_clan_boss_fights')) bad.push('CB-DOOR a refused press grew his Health or left a fighter');
  await db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 2', [A, M.XP.charXpForLevel(40)]);
  const k = idem();
  v = await enter(db, A, k);
  if (v.ok !== true || v.entered !== 4 || await inRoom(db, A) !== 4) return [...bad, 'CB-DOOR the four answered ' + short(v)];
  v = await enter(db, A, k);
  if (v.replayed !== true || await num(db, 'select size + (select count(*) from public.hr_clan_boss_fighters) from public.hr_clan_boss_fights') !== 1) bad.push('CB-DOOR the same key again answered ' + short(v) + ', his Health ' + await num(db, 'select size from public.hr_clan_boss_fights'));

  await refuse('a second hunt of one account', enter(db, A), 'clan_boss_one_hunt');

  /* A CLAN DISBANDED AND FOUNDED AGAIN is not a second fight that week, and what its fall left is still its members' */
  await whatIf(db, async () => {
    await db.query('delete from public.clans where id = $1', [clan]);
    await db.query('delete from public.clan_members where user_id in ($1, $2, $3)', [A, B, C]);
    await clanOf(db, A);
    if ((await call(db, A)).ok !== true) bad.push('CB-REFOUND the new clan\'s Call was refused');
    await refuse('a member of a disbanded clan, in its new one', enter(db, A), 'clan_boss_other_clan');
    await db.query('update public.hr_clan_boss_fighters set fight_ms = $1, falls = $2, weight = 4000, milli = 100000000', [2 * HOUR, c.claimFalls]);
    await db.query("update public.hr_clan_boss_fights set starts = now() - interval '73 hours', ends = now() - interval '61 minutes' where clan_id is null");
    await tick(db);
    if (await num(db, 'select count(*) from public.hr_clan_boss_fights where clan_id is null and fell_at is not null') !== 1 || await num(db, 'select count(*) from public.hr_clan_boss_fighters where may_claim') !== 1) bad.push('CB-REFOUND a disbanded clan\'s fight was lost');
  });

  /* NO FIGHT OPEN ANYWHERE: a hunt left in his room is still sent home */
  await whatIf(db, async () => {
    await db.query('update public.hr_clan_boss_fights set closed_at = now()');
    await tick(db);
    if (await num(db, 'select count(*) from public.hunt_sessions where user_id = $1 and ended_at is null and leave_at is null', [A])) bad.push('CB-HOME a party stays in his room after the last fight closed');
  });

  await scope(db, 'off');
  await closed('closed under a hunt');
  await tick(db);
  if (await num(db, 'select count(*) from public.hunt_sessions where user_id = $1 and ended_at is null and leave_at is null', [A])) bad.push('CB-OFF a four stayed in his room after the switch closed');
  return bad;
}

/* ── CB-FIGHT, CB-BROKEN, CB-FALL, CB-SPOILS, CB-CACHE, CB-HOURS ──────────── */
async function fightArm(boot) {
  const bad = [];
  const { db, M } = await booted(boot);
  const c = CLAN_BOSS, FIRST = 'sewer_fever';   // this four's healer counters it on its own bar
  await scope(db, 'everyone');
  await four(db, M, A); await four(db, M, B);
  await clanOf(db, A, B);
  if ((await call(db, A)).ok !== true) return ['CB-FIGHT the Call was refused'];
  const from = Math.floor(Date.now() / 1000) * 1000 - 100 * 60000;
  await db.query('update public.hr_clan_boss_fights set starts = to_timestamp($1::bigint)', [from / 1000 - 600]);
  for (const u of [A, B]) { const v = await enter(db, u); if (v.ok !== true) return ['CB-FIGHT ' + NAMES[u] + ' did not get in: ' + short(v)]; await backdate(db, u, from); }
  if (await num(db, 'select size from public.hr_clan_boss_fights')) bad.push('CB-WEIGHT two fours at the door already made his Health ' + await num(db, 'select size from public.hr_clan_boss_fights'));
  await hunt(db, M, A, 'closed', from, 30);
  const a1 = await fighter(db, A);
  if (!(a1.milli > 0) || a1.fight_ms < 25 * 60000 || a1.fight_ms > 31 * 60000 || !(a1.countered[FIRST] > 0)) return [...bad, 'CB-FIGHT 30 minutes with the browser closed read ' + JSON.stringify(a1)];
  if ((await fighter(db, B)).milli > 0) bad.push('CB-FIGHT one member\'s falls paid another\'s points');
  await hunt(db, M, B, 'viewed', from, 30);
  const b1 = await fighter(db, B);
  if (!(b1.milli > 0) || !(b1.countered[FIRST] > 0)) return [...bad, 'CB-FIGHT 30 minutes watched read ' + JSON.stringify(b1)];
  await tick(db);
  const fight = async () => (await q(db, 'select * from public.hr_clan_boss_fights'))[0];
  if (Number((await fight()).dealt) !== Math.floor((Number(a1.milli) + Number(b1.milli)) / 1000)) bad.push('CB-FIGHT he lost ' + (await fight()).dealt + ', the members earned ' + (Number(a1.milli) + Number(b1.milli)) / 1000);
  const v0 = (await as(db, B, 'select public.hr_state_of($1::uuid, 0)', [B])).clan_boss;
  const atk = v0.fight.attacks.find((a) => a.id === FIRST);
  if (v0.fight.members.length !== 2 || !v0.fight.members.some((m) => m.me) || JSON.stringify(v0).includes(A) || atk.counter !== null || atk.n !== a1.countered[FIRST] + b1.countered[FIRST]) bad.push('CB-FIGHT the section reads ' + JSON.stringify(v0.fight).slice(0, 400));

  /* CB-BROKEN: the clan's count is lifted to one short of enough, and the next counter breaks it */
  await db.query('update public.hr_clan_boss_fighters set countered = countered || jsonb_build_object($1::text, $2::int) where user_id = $3', [FIRST, c.breakEach[FIRST] * 2, A]);
  await tick(db); await tick(db);
  if (await lines(db, 'broke the Rat King%') !== 1 || !same(await one(db, 'select public.hr_clan_boss_broken($1)', [B]), [FIRST])) bad.push('CB-BROKEN one break made ' + await lines(db, 'broke the Rat King%') + ' lines, the engine reads ' + JSON.stringify(await one(db, 'select public.hr_clan_boss_broken($1)', [B])));
  /* the poison he left on a four just before the break may still be cured, once, in the first 90 seconds (2026-12-27: Brena's healer does); after that never again */
  const [a1b, b1b] = [await fighter(db, A), await fighter(db, B)];
  await hunt(db, M, A, 'closed', from + 30 * 60000, 1.5); await hunt(db, M, B, 'viewed', from + 30 * 60000, 1.5);
  const [a2, b2] = [await fighter(db, A), await fighter(db, B)];
  for (const [u, x, y] of [[A, a1b, a2], [B, b1b, b2]]) if (y.countered[FIRST] - x.countered[FIRST] > 1) bad.push('CB-BROKEN ' + NAMES[u] + '\'s four countered a broken attack ' + (y.countered[FIRST] - x.countered[FIRST]) + ' times in its first 90 seconds');
  await hunt(db, M, A, 'closed', from + 31.5 * 60000, 28.5); await hunt(db, M, B, 'viewed', from + 31.5 * 60000, 28.5);
  const [a3, b3] = [await fighter(db, A), await fighter(db, B)];
  for (const [u, x, y] of [[A, a2, a3], [B, b2, b3]]) {
    if (y.countered[FIRST] !== x.countered[FIRST]) bad.push('CB-BROKEN ' + NAMES[u] + '\'s four countered a broken attack ' + (y.countered[FIRST] - x.countered[FIRST]) + ' more times');
    if (!(Number(y.milli) > Number(x.milli))) bad.push('CB-FIGHT ' + NAMES[u] + '\'s next half hour added nothing');
  }
  if ((await viewOf(db, A)).fight.attacks.find((a) => a.id === FIRST).counter === null) bad.push('CB-BROKEN a broken attack\'s Counter is still hidden');

  await tick(db);
  if (!(a1.weight > 1500 && a1.weight < 2200) || await num(db, 'select size from public.hr_clan_boss_fights') !== Math.floor((a3.weight + b3.weight) * c.hoursEach * c.pointsPartyHour / 1000 / c.partyFull) || !(a3.weight > 3500 && a3.weight <= 4000))
    bad.push('CB-WEIGHT a four half an hour in weighs ' + a1.weight + ', an hour in ' + a3.weight + ', his Health ' + await num(db, 'select size from public.hr_clan_boss_fights'));
  /* one hero alone, an hour in, adds what one hero can remove, and his attacks are Broken by its share */
  await whatIf(db, async () => {
    await db.query('delete from public.hr_clan_boss_fighters where user_id = $1', [A]);
    await db.query('update public.hr_clan_boss_fights set roster = 0');
    await db.query('update public.hr_clan_boss_fighters set weight = 0, heroes = 1, milli = 0, fight_ms = 0, hero_ms = 0, level_ms = 0, counted_to = null');
    await db.query("update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1 and slot > 0 and ended_at is null", [B]);
    await one(db, `select public.hr_clan_boss_credit(null, $1, now() - interval '1 hour', now(), $2::jsonb)`, [calledStep(40, EVENT_GROUNDS[ROOM]), JSON.stringify([{ user: B, slot: 0, delta: { journal: { meta: { kills: 10 } } } }])]);
    await tick(db);
    const lone = await fighter(db, B), size = Number((await fight()).size), need = (await viewOf(db, B)).fight.attacks.find((a) => a.id !== FIRST), w = c.partyWeight[0];
    if (lone.weight !== w || size !== Math.floor(w * c.hoursEach * c.pointsPartyHour / 1000 / c.partyFull) || need.need !== Math.ceil(c.breakEach[need.id] * w / 1000 / c.partyFull)) bad.push('CB-WEIGHT a lone hero an hour in weighs ' + lone.weight + ', his Health ' + size + ', ' + need.id + ' Broken at ' + need.need);
  });
  if (!(a3.falls >= c.claimFalls)) bad.push('CB-FIGHT an hour of a four reads ' + a3.falls + ' falls of its own');

  /* CB-FALL: he falls once, his room stays open, and what a member does there after it is time and nothing else */
  /* another clan's fight that cannot be read is an alert, and this one goes on */
  await db.query('update public.hr_clan_boss_fighters set milli = milli + 100000000 where user_id = $1', [A]);
  await hero0(db, M, C, { level: 40, inv: { cooked_shrimp: 50 }, gold: 1000 });
  await db.query(`with k as (insert into public.clans (id, name, created_by) values (gen_random_uuid(), 'Brokenwatch', $1) returning id),
    x as (insert into public.hr_clan_boss_fights (id, clan_id, week, ends) select '00000000-0000-4000-8000-000000000001', k.id, public.hr_clan_week_start(now()), now() + interval '9 hours' from k returning id, week)
    insert into public.hr_clan_boss_fighters (fight_id, user_id, week, slot, level, heroes, countered) select x.id, $1, x.week, 0, 40, 1, '{"sewer_fever": "none"}' from x`, [C]);
  await tick(db); await tick(db);
  if (await num(db, "select count(*) from public.maintenance_alerts where ref like 'clan-boss:fight:%'") !== 1) bad.push('CB-ALONE a fight that cannot be read raised ' + await num(db, "select count(*) from public.maintenance_alerts where ref like 'clan-boss:fight:%'") + ' alerts, want 1');
  await db.query("delete from public.clans where name = 'Brokenwatch'"); await db.query("delete from public.hr_clan_boss_fights where clan_id is null");
  let f = await fight();
  if (!f.fell_at || await lines(db, 'fell in the Great Drain%') !== 1) return [...bad, 'CB-FALL he lost all his Health and stands, or fell ' + await lines(db, 'fell in the Great Drain%') + ' times'];
  const pieces = () => q(db, 'select * from public.hr_clan_boss_spoils order by n');
  if (f.claims_end || f.closed_at || (await pieces()).length || await inRoom(db, A) !== 4 || await inRoom(db, B) !== 4) bad.push('CB-FALL the fall closed his room or laid the Spoils');
  if ((await claim(db, A, 1)).error !== 'clan_boss_no_claims') bad.push('CB-FALL a piece was claimed before the Spoils were laid');
  const open = (await viewOf(db, A)).fight;
  if (open.live !== false || open.open !== true || open.join_until !== open.ends) bad.push('CB-FALL the section reads ' + JSON.stringify({ live: open.live, open: open.open, join_until: open.join_until, ends: open.ends }));
  const b4 = await fighter(db, B);
  await hunt(db, M, B, 'closed', from + 60 * 60000, 20); await hunt(db, M, A, 'viewed', from + 60 * 60000, 20);
  const b5 = await fighter(db, B);
  if (!(Number(b5.fight_ms) > Number(b4.fight_ms) + 15 * 60000) || Number(b5.milli) !== Number(b4.milli) || !same(b5.countered, b4.countered)) bad.push('CB-FALL twenty minutes after the fall read ' + JSON.stringify(b5) + ', before ' + JSON.stringify(b4));
  /* a member who plays late: refused while he stands past the last hour to join, let in once he has fallen, and adds no Health */
  await whatIf(db, async () => {
    await db.query("insert into public.clan_members (clan_id, user_id, role, joined_at) select clan_id, $1, 'member', starts - interval '1 hour' from public.hr_clan_boss_fights", [C]);
    await db.query("update public.hr_clan_boss_fights set ends = now() + interval '3 hours', fell_at = null");
    const early = await enter(db, C);
    await db.query('update public.hr_clan_boss_fights set fell_at = now()');
    const late = await enter(db, C);
    await tick(db);
    if (early.error !== 'clan_boss_join_over' || late.ok !== true || Number((await fight()).size) !== Number(f.size)) bad.push('CB-LATE a member in the last hours was answered ' + short(early) + ' with him standing, ' + short(late) + ' after the fall, his Health ' + (await fight()).size + ' of ' + f.size);
  });
  if (!(Number(b5.late_milli) > 0)) bad.push('CB-SHARE the falls after his fall made no points of their own: ' + JSON.stringify(b5));
  /* the 72 hours end: two hours of time are the only way to a claim, and everyone goes home */
  await db.query('update public.hr_clan_boss_fighters set fight_ms = case when user_id = $1 then $2::bigint else $3::bigint end', [A, 4.5 * HOUR, HOUR]);
  await db.query("update public.hr_clan_boss_fights set starts = now() - interval '73 hours', ends = now() - interval '61 minutes'");
  const may = [];
  for (const [ms, falls] of [[HOUR, 99], [2 * HOUR, c.claimFalls - 1]]) {
    await db.query('update public.hr_clan_boss_fighters set fight_ms = $2, falls = $3 where user_id = $1', [B, ms, falls]);
    await whatIf(db, async () => {
      await tick(db);
      may.push((await q(db, 'select user_id from public.hr_clan_boss_fighters where may_claim')).map((x) => x.user_id));
    });
  }
  if (!same(may, [[A], [A]])) bad.push('CB-FALL a member an hour in, or a fall short, may claim, or the other may not: ' + JSON.stringify(may));
  await db.query('update public.hr_clan_boss_fighters set fight_ms = $2, falls = $3 where user_id = $1', [B, 2 * HOUR, c.claimFalls]);
  /* THE PIECES, beside a full party with all its Health in: what the other member's heroes put in before the fall, the most it brought, and the clan's points past his
     Health. Every hero counts the same, a lone one a quarter of a full party; one brought after the fall counts as the points reach its Health, the cheapest first */
  const W = c.partyWeight, share = c.hoursEach * c.pointsPartyHour / c.partyFull, enough = Math.ceil(W[1] * share / 1000), laid = [];
  const CASES = [['a full party', 4000, 4, 0, 1], ['two heroes', W[1], 2, 0, 1], ['a lone hero', W[0], 1, 0, 0], ['two heroes, then four after the fall', W[1], 4, 0, 1],
    ['a four after the fall, nothing dealt for it', 0, 4, 0, 0], ['a four after the fall, a point under', 0, 4, enough - 1, 0], ['a four after the fall, enough dealt', 0, 4, enough, 1]];
  for (const [, weight, heroes, over] of CASES) await whatIf(db, async () => {
    await db.query('update public.hr_clan_boss_fighters set weight = $2, heroes = $3, hero_ms = 0, level_ms = 0, milli = 0, late_milli = $4::bigint * 1000 where user_id = $1', [B, weight, heroes, over]);
    await db.query('update public.hr_clan_boss_fighters set weight = 4000, heroes = 4, hero_ms = 0, level_ms = 0, milli = (select size from public.hr_clan_boss_fights) * 1000, late_milli = 0 where user_id = $1', [A]);
    await tick(db);
    laid.push(await num(db, 'select count(*) from public.hr_clan_boss_fighters where may_claim') === 2 ? (await pieces()).length : 'a claim lost');
  });
  /* NOBODY WHO COMES LATE TAKES A PIECE AWAY: clans drawn at random, laid as they stand and again once a member joins late or comes back with more heroes and deals a little.
     Each fall is laid by the server and by the rule in plain words: points buy the cheapest hero still owed */
  await whatIf(db, async () => {
    const F0 = '00000000-0000-4000-8000-00000000c1a0', ids = Array.from({ length: 9 }, (_, i) => '00000000-0000-4000-8000-0000000c1a' + String(i).padStart(2, '0'));
    await db.query("insert into public.hr_clan_boss_fights (id, clan_id, week, ends) values ($1, null, now(), now() + interval '9 hours')", [F0]);
    await db.query('insert into auth.users (id) select unnest($1::uuid[]) on conflict (id) do nothing', [ids]);
    await db.query('insert into public.hr_clan_boss_fighters (fight_id, user_id, week, slot, level, heroes) select $1, u, now(), 0, 45, 1 from unnest($2::uuid[]) u', [F0, ids]);
    const steps = W.map((w, i) => w - (W[i - 1] || 0)), dear = steps.map((_, i) => i).sort((x, y) => steps[x] - steps[y]);
    const rule = (clan, points) => {
      let paid = Math.floor(Math.floor(points) * 1000 * c.partyFull / (c.hoursEach * c.pointsPartyHour)), heroes = 0;
      for (const i of dear) for (const m of clan) { const had = Math.min(steps[i], Math.max(0, m.weight - (W[i - 1] || 0))), owed = m.heroes > i ? steps[i] - had : 0, buy = Math.min(owed, paid); paid -= buy; heroes += (had + buy) / steps[i]; }
      return Math.floor(heroes * c.spoils.of / (c.spoils.per * c.partyFull) + 1e-6);
    };
    const lay = async (clan, points) => {
      await db.query(`update public.hr_clan_boss_fighters f set may_claim = m.w is not null, weight = coalesce(m.w, 0), heroes = coalesce(m.h, 1), milli = 0, late_milli = case when f.user_id = $4 then $5::bigint * 1000 else 0 end
        from unnest($2::uuid[]) with ordinality u(id, n) left join unnest($3::int[], $6::int[]) with ordinality m(w, h, n) using (n) where f.fight_id = $1 and f.user_id = u.id`, [F0, ids, clan.map((m) => m.weight), ids[0], points, clan.map((m) => m.heroes)]);
      await db.query('delete from public.hr_clan_boss_spoils where fight_id = $1', [F0]);
      return num(db, 'select public.hr_clan_boss_lay($1, 0)', [F0]);
    };
    let seed = 2962; const die = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    const at = (fought, heroes) => ({ weight: fought ? W[fought - 1] : 0, heroes }), ones = Array.from({ length: 5 }, () => at(1, 1));
    /* the review's own: five lone heroes and a sixth who came late, then a four who barely fights; and two who come back for their last heroes */
    for (const [clan, points, more, extra] of [[[...ones, at(0, 1)], 315, [...ones, at(0, 1), at(0, 4)], 132], [[at(3, 4), at(2, 2)], 1024, [at(3, 4), at(2, 4)], 0]]) {
      const laidTwice = [await lay(clan, points), await lay(more, points + extra)];
      if (!same(laidTwice, [1, 1])) bad.push('CB-SHARE a late party beside the piece already earned left ' + laidTwice + ', want 1,1');
    }
    for (let i = 0; i < 120; i++) {
      const clan = Array.from({ length: 2 + die(6) }, () => { const now = die(5), brought = Math.max(1, now, die(5)); return { weight: now ? W[now - 1] : 0, heroes: brought }; }), points = die(2) ? 0 : die(2600);
      const back = die(2) ? clan.findIndex((m) => m.heroes < 4) : -1, more = back < 0 ? [...clan, { weight: 0, heroes: 1 + die(4) }] : clan.map((m, n) => (n === back ? { ...m, heroes: 4 } : m)), extra = die(200);
      const before = await lay(clan, points), after = await lay(more, points + extra);
      if (before !== rule(clan, points) || after !== rule(more, points + extra)) bad.push(`CB-SHARE the server laid ${before} then ${after}, the rule ${rule(clan, points)} then ${rule(more, points + extra)}: ` + JSON.stringify([clan, points, more, extra]));
      if (after < before) bad.push(`CB-SHARE help brought late took a piece away (${before} to ${after}): ` + JSON.stringify([clan, points, more, extra]));
    }
  });
  CASES.forEach(([what, , , , want], n) => { if (laid[n] !== want) bad.push('CB-SHARE ' + what + ' beside a full party left ' + laid[n] + ' pieces, want ' + want); });
  /* each kind of piece can be drawn at every Level, not only the kind the die happens to give */
  for (const [kind, oneIn] of [['Signature', 1], ['Very Rare', 1000000]]) for (const lv of [10, 40, 90, 150]) await whatIf(db, async () => {
    await db.query('update public.hr_clan_boss_rule set signature_one_in = $1', [oneIn]);
    await db.query('update public.hr_clan_boss_fighters set weight = 4000, heroes = 4, level = $1, hero_ms = 0, level_ms = 0', [lv]);
    await tick(db);
    if ((await pieces()).length !== 1) bad.push('CB-DRAW no ' + kind + ' at Level ' + lv + ': ' + JSON.stringify(await q(db, "select detail from public.maintenance_alerts where ref like 'clan-boss:%'")).slice(0, 300));
  });
  /* a hunt still open in his room holds the claims back, an hour at most */
  await whatIf(db, async () => {
    const at = async (min) => { await db.query('update public.hr_clan_boss_fights set ends = now() - make_interval(mins => $1)', [min]); await tick(db); return (await fight()).claims_end !== null; };
    const held = await at(59), past = await at(61);
    if (held || !past) bad.push('CB-SHUT the claims opened ' + (held ? 'with a hunt still open in his room' : 'not an hour after the end'));
  });
  await tick(db); await tick(db);
  f = await fight();
  if (await num(db, 'select count(*) from public.hunt_sessions where user_id in ($1, $2) and ended_at is null and leave_at is null', [A, B])) bad.push('CB-FALL a hunt stays in his room after the end');
  if (!f.claims_end || (await pieces()).length !== 1 || await lines(db, 'left 1 piece%') !== 1) return [...bad, 'CB-FALL two fighters left ' + (await pieces()).length + ' pieces, ' + await lines(db, 'left 1 piece%') + ' lines, want 1'];
  if ((await call(db, A)).error !== 'clan_boss_open' || (await enter(db, A)).ok === true) bad.push('CB-FALL a room that closed can be entered, or he called again');

  /* CB-SPOILS */
  for (const u of [A, B]) { const v = await claim(db, u, 1); if (v.ok !== true || v.clan_boss.mine.piece !== 1) bad.push('CB-SPOILS ' + NAMES[u] + '\'s claim answered ' + short(v)); }
  if (!same((await viewOf(db, A)).fight.spoils[0].claims.length, 2)) bad.push('CB-SPOILS the piece names ' + JSON.stringify((await viewOf(db, A)).fight.spoils[0]));
  let v = await claim(db, A, null);
  if (v.ok !== true || v.clan_boss.mine.piece !== null) bad.push('CB-SPOILS a withdrawal answered ' + short(v));
  /* a withdrawal is a pass: with both passing nobody is given the piece, or a bonus */
  await whatIf(db, async () => {
    await claim(db, B, null);
    await db.query('update public.hr_clan_boss_fights set claims_end = now()');
    await tick(db);
    if ((await pieces())[0].winner || await num(db, 'select count(*) from public.hr_clan_boss_luck') || (await fight()).closed_at === null || v.clan_boss.mine.passed !== true) bad.push('CB-PASS two members who passed: ' + JSON.stringify((await pieces())[0]));
  });
  await claim(db, A, 1);
  const none = await claim(db, A, 2);
  if (none.error !== 'clan_boss_no_piece') bad.push('CB-SPOILS a piece that is not there was answered ' + short(none));
  await tick(db);
  if ((await pieces())[0].winner) bad.push('CB-SPOILS a piece was given before the claims closed');
  await db.query('update public.hr_clan_boss_fights set claims_end = now()');
  /* CB-NAMES: a Signature is announced by its own name, never its base item's, and the server's names are the data's */
  const names = await q(db, 'select signature_id as id, name from public.hr_signature_names order by 1'), mine = Object.values(SIGNATURES).map((s) => ({ id: s.id, name: s.name })).sort((a, b) => (a.id < b.id ? -1 : 1));
  const off = mine.filter((s) => !names.some((x) => same(x, s))).concat(names.filter((x) => !mine.some((s) => same(x, s))));
  if (off.length) bad.push('CB-NAMES hr_signature_names and src/data/signatures.js differ on ' + off.slice(0, 3).map((x) => x.id).join(', ') + ' (a new Signature adds its row in its own migration)');
  await whatIf(db, async () => {
    const sig = SIGNATURES.bannermans_pavise;
    await db.query("update public.hr_clan_boss_spoils set rarity = 'signature', traits = '[]', signature_id = $1, base = (select base from public.hr_signature_drops where signature_id = $1), slot = 'shield'", [sig.id]);
    await tick(db);
    if (await lines(db, 'won ' + sig.name + ' from the Rat King%') !== 1) bad.push('CB-NAMES a won ' + sig.name + ' is announced as ' + JSON.stringify(await q(db, "select body from public.chat_messages where body like 'won %'")));
  });
  await tick(db); await tick(db);
  const p = (await pieces())[0], lost = p.winner === A ? B : A;
  const held = await num(db, 'select count(*) from public.trait_pieces where instance_id = $1', [f.id]), rows = await num(db, "select count(*) from public.player_ledger where intent = 'clan_boss_spoils'");
  if (![A, B].includes(p.winner) || held !== 1 || rows !== 1 || await lines(db, 'won %') !== 1) bad.push('CB-SPOILS the piece reads ' + JSON.stringify(p) + ', ' + held + ' held, ' + rows + ' journal rows');
  const alerts = await q(db, "select detail from public.maintenance_alerts where ref like 'clan-boss:%' and ref not like '%:00000000-0000-4000-8000-000000000001:%'");
  if (alerts.length || !p.winner) return [...bad, 'CB-ALONE a fight that is well raised ' + JSON.stringify(alerts)];
  const luck = async (u) => (await viewOf(db, u)).luck;
  if (await luck(lost) !== c.luckEach || await luck(p.winner) !== 0) bad.push('CB-SPOILS the bonuses read ' + await luck(lost) + ' for the loser and ' + await luck(p.winner) + ' for the winner');
  if ((await claim(db, lost, 1)).error !== 'clan_boss_no_claims') bad.push('CB-SPOILS a claim after the rolls was taken');

  /* CB-CACHE: 4.5 hours are two caches, for two caches' falls */
  await whatIf(db, async () => {
    await db.query('update public.hr_clan_boss_fighters set falls = $2 where user_id = $1', [A, 2 * c.claimFalls - 1]);
    const one1 = await collect(db, A);
    if (one1.ok !== true || one1.paid.qty !== 1 || one1.clan_boss.owed) bad.push('CB-CACHE 4.5 hours a fall short of two caches paid ' + short(one1));
  });
  const key = idem();
  v = await collect(db, A, key);
  const owed = Math.floor(4.5 / c.rewardHours), stored = () => num(db, "select coalesce(sum(qty), 0) from public.account_bank where user_id = $1 and item_id = $2", [A, v.paid && v.paid.item]);
  if (v.ok !== true || v.paid.qty !== owed || await stored() !== owed) bad.push('CB-CACHE 4.5 hours paid ' + short(v));
  const again = await collect(db, A, key), fresh = await collect(db, A);
  if (again.replayed !== true || fresh.error !== 'nothing_to_claim' || await stored() !== owed || await num(db, "select count(*) from public.player_ledger where user_id = $1 and intent = 'clan_boss_collect'", [A]) !== 1) bad.push('CB-CACHE a second Collect answered ' + short(again) + ' and ' + short(fresh));

  /* CB-HOURS: the next week's fight, and one member's eight hours */
  if ((await call(db, A)).error !== 'clan_boss_called') bad.push('CB-DOOR a second fight in one week was called');
  for (const [u, door] of [[A, 'closed'], [B, 'viewed']]) {
    await db.query('update public.hunt_sessions set leave_at = to_timestamp($2::bigint) where user_id = $1 and ended_at is null', [u, from / 1000 + 81 * 60]);
    await hunt(db, M, u, door, from + 80 * 60000, 6);
    if (await inRoom(db, u)) bad.push('CB-FALL ' + NAMES[u] + '\'s hunt did not end');
  }
  await db.query("update public.hr_clan_boss_fights set week = week - interval '7 days', starts = starts - interval '7 days'");
  await db.query("update public.hr_clan_boss_fighters set week = week - interval '7 days'");
  v = await call(db, A);
  if (v.ok !== true) return [...bad, 'CB-HOURS the next week\'s Call answered ' + short(v)];
  v = await enter(db, A);
  if (v.ok !== true) return [...bad, 'CB-HOURS the next week\'s door answered ' + JSON.stringify(v).slice(0, 300)];
  await db.query('update public.hr_clan_boss_fighters set fight_ms = $1, milli = 5000 where fight_id = (select id from public.hr_clan_boss_fights where closed_at is null)', [c.capHours * HOUR]);
  await one(db, `select public.hr_clan_boss_credit(null, $1, now() - interval '1 hour', now(), $2::jsonb)`, [calledStep(40, EVENT_GROUNDS[ROOM]), JSON.stringify([{ user: A, slot: 0, delta: { journal: { meta: { kills: 10 } } } }])]);
  await tick(db);
  const over = (await q(db, 'select * from public.hr_clan_boss_fighters where user_id = $1 order by week desc limit 1', [A]))[0];
  if (Number(over.milli) !== 5000 || await num(db, 'select count(*) from public.hunt_sessions where user_id = $1 and ended_at is null and leave_at is null', [A])) bad.push('CB-HOURS past the eighth hour the member reads ' + JSON.stringify(over));
  v = await enter(db, A);
  if (v.error !== 'clan_boss_hours') bad.push('CB-HOURS the door after eight hours answered ' + short(v));
  /* a settle adds to what the member's falls made before it */
  const HERE = 'where fight_id = (select id from public.hr_clan_boss_fights where closed_at is null)';
  await db.query('update public.hr_clan_boss_fighters set fight_ms = 0, milli = 5000000 ' + HERE);
  await one(db, `select public.hr_clan_boss_credit(null, $1, now() - interval '1 hour', now(), $2::jsonb)`, [calledStep(40, EVENT_GROUNDS[ROOM]), JSON.stringify([{ user: A, slot: 0, delta: { journal: { meta: { kills: 10 } } } }])]);
  const added = await num(db, 'select max(milli) from public.hr_clan_boss_fighters ' + HERE);
  if (!(added > 5000000)) bad.push('CB-FIGHT 10 falls on top of 5,000 points left the member at ' + added + ' thousandths');
  return bad;
}

/* ── CB-WHO (3695-clan-boss-who-fought.sql) ───────────────────────────────── */
async function whoArm(boot) {
  const bad = [], c = CLAN_BOSS, { db, M } = await booted(boot), from = Math.floor(Date.now() / 1000) * 1000 - 600 * 60000;
  await scope(db, 'everyone');
  for (const u of [A, B, C]) await four(db, M, u);
  await clanOf(db, A, B, C);
  const level = (u, s, lv) => db.query('update public.player_state set level_xp = $3 where user_id = $1 and slot = $2', [u, s, M.XP.charXpForLevel(lv)]);
  const credit = (u, slots, atMs, hours, falls, lv) => db.query('select public.hr_clan_boss_credit(null, $1, to_timestamp($2::numeric / 1000), to_timestamp($3::numeric / 1000), $4::jsonb)',
    [calledStep(lv, EVENT_GROUNDS[ROOM]), atMs, atMs + hours * HOUR, JSON.stringify(slots.map((slot) => ({ user: u, slot, delta: { journal: { meta: { kills: falls } } } })))]);
  const size = async () => { await tick(db); return num(db, 'select size from public.hr_clan_boss_fights'); };
  const roster = () => num(db, 'select roster from public.hr_clan_boss_fights');
  const health = (weight) => Math.floor(weight * c.hoursEach * c.pointsPartyHour / 1000 / c.partyFull);
  /* `u`'s heroes in his room from `at`: 34 seconds together, then only the ones in `stay` */
  const visit = async (u, at, stay) => {
    const v = await enter(db, u);
    if (v.ok !== true) throw new Error('HARNESS: the door answered ' + short(v));
    await backdate(db, u, at);
    await credit(u, [0, 1, 2, 3], at, 34 / 3600, 0, 40);
    await db.query("update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1 and ended_at is null and not (slot = any($2::int[]))", [u, stay]);
  };

  /* the clan at the Call: nobody else has hunted; one has, this week; one only before it; one under his Level */
  const hunted = async (u, ago) => {
    const v = await as(db, u, "select public.hr_hunt_party_start(0, 'millrace_sewer', $1::uuid)", [idem()]);
    if (v?.ok !== true) throw new Error('HARNESS: a hunt before the Call answered ' + short(v));
    await db.query("update public.hunt_sessions set entered_at = now() - $2::interval - interval '1 hour', ended_at = now() - $2::interval, end_reason = 'left' where user_id = $1 and ended_at is null", [u, ago]);
  };
  const rosters = [];
  for (const setUp of [async () => {}, async () => { await hunted(B, '1 day'); }, async () => { await hunted(B, '1 day'); await hunted(C, '8 days'); }, async () => { await hunted(B, '1 day'); await hunted(C, '1 day'); },
    async () => { await hunted(B, '1 day'); await hunted(C, '1 day'); for (const n of [0, 1, 2, 3]) await level(C, n, c.minLevel - 1); }]) await whatIf(db, async () => { await hunted(A, '1 day'); await setUp(); await call(db, A); rosters.push([await roster(), await size()]); });
  const wantRosters = [0, 1, 1, 2, 1].map((n) => [n, health(n * c.rosterEach)]);
  if (!same(rosters, wantRosters)) bad.push('CB-WHO the clan he is called for reads ' + JSON.stringify(rosters) + ', want ' + JSON.stringify(wantRosters));

  if ((await call(db, A)).ok !== true) return ['CB-WHO the Call was refused'];
  await db.query('update public.hr_clan_boss_fights set starts = to_timestamp($1::bigint)', [from / 1000 - 600]);
  /* a Level 104 hero for half a minute, a Level 10 for the hours */
  await whatIf(db, async () => {
    await level(A, 0, 104); await level(A, 3, 10);
    await visit(A, from, [3]);
    await credit(A, [3], from + 60000, 2.1, 8, 10);
    const item = await one(db, 'select public.hr_clan_boss_cache(10)'), owed = (await viewOf(db, A)).owed, v = await collect(db, A);
    const row = await one(db, "select meta->>'level' from public.player_ledger where user_id = $1 and intent = 'clan_boss_collect'", [A]);
    if (item === await one(db, 'select public.hr_clan_boss_cache(104)')) throw new Error('HARNESS: both Levels have one cache');
    if (!owed || owed.item !== item || !v.paid || v.paid.item !== item || row !== '10') bad.push('CB-WHO two hours with a Level 10 pay ' + JSON.stringify([owed, v.paid, row]) + ', want ' + item);
    await db.query('update public.hr_clan_boss_fighters set may_claim = true, weight = 4000, hero_ms = 4 * fight_ms');
    await db.query('update public.hr_clan_boss_rule set spoils_per = 1, signature_one_in = 1000000');
    await one(db, 'select public.hr_clan_boss_lay((select id from public.hr_clan_boss_fights), 0)');
    const il = await one(db, 'select max(item_level) from public.hr_clan_boss_spoils'), most = await one(db, 'select max(item_level) from public.hr_cache_traits where cache = $1', [item]);
    if (il === null || il > most) bad.push('CB-WHO a piece for two hours with a Level 10 is Item Level ' + il + ', want ' + most + ' at most');
  });
  /* three of four gone at once: beside a full party, with every point it could need, five heroes leave no piece */
  await whatIf(db, async () => {
    await visit(A, from, [0, 1, 2, 3]); await credit(A, [0, 1, 2, 3], from + 60000, 2, 60, 40);
    await visit(B, from, [3]); await credit(B, [3], from + 60000, 2, 8, 40);
    await db.query('update public.hr_clan_boss_fighters set may_claim = true, late_milli = 1000000000');
    const laid = [await one(db, 'select public.hr_clan_boss_lay((select id from public.hr_clan_boss_fights), 0)')];
    await db.query('delete from public.hr_clan_boss_spoils'); await db.query('update public.hr_clan_boss_fighters set hero_ms = heroes * fight_ms');
    laid.push(await one(db, 'select public.hr_clan_boss_lay((select id from public.hr_clan_boss_fights), 0)'));
    if (!same(laid, [0, 1])) bad.push('CB-WHO five heroes who fought and three who left at once laid ' + laid[0] + ' pieces, eight who fought ' + laid[1] + ', want 0 and 1');
  });
  /* a four seen for half a minute leaves his Health where it was; while it is there, he has a four's */
  await whatIf(db, async () => {
    await visit(A, from, [3]); await credit(A, [3], from + 60000, 1, 8, 40);
    const before = await size();
    await visit(B, from, [0, 1, 2, 3]);
    const during = await size();
    await db.query("update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1 and ended_at is null", [B]);
    const after = await size();
    if (before > health(c.partyWeight[0] + c.partyWeight[3] / 60) || during !== health(c.partyWeight[3]) || after > before + health(c.partyWeight[3] / 60)) bad.push('CB-WHO a four at the door for half a minute moved his Health from ' + before + ' to ' + during + ' and left it at ' + after);
  });
  /* the names go after 14 days with no fight open */
  await whatIf(db, async () => {
    await visit(A, from, [3]);
    await db.query("update public.hr_clan_boss_fights set closed_at = now() - interval '15 days', board = '[{\"name\": \"Aldor\"}]'");
    await db.query('update public.hr_clan_boss_fighters set may_claim = true, weight = 4000'); await db.query('update public.hr_clan_boss_rule set spoils_per = 1');
    if (!(await one(db, 'select public.hr_clan_boss_lay((select id from public.hr_clan_boss_fights), 0)') > 0)) throw new Error('HARNESS: no piece was laid');
    await db.query("update public.hr_clan_boss_spoils set winner_name = 'Aldor'");
    await tick(db);
    const left = (await q(db, 'select f.board, s.winner_name from public.hr_clan_boss_fights f join public.hr_clan_boss_spoils s on s.fight_id = f.id order by s.n limit 1'))[0];
    if (!same(left, { board: [], winner_name: '' })) bad.push('CB-WHO 15 days after a fight its names read ' + JSON.stringify(left));
  });
  return bad;
}

const ARMS = { door: doorArm, fight: fightArm, who: whoArm };
const F = (n, a) => 'public.' + n + '(' + a + ')';
const CREDIT = F('hr_clan_boss_credit', 'text,integer,timestamptz,timestamptz,jsonb'), TICK = F('hr_clan_boss_tick', '');
const MUTANTS = [
  { name: 'a Signature is announced by its base item', arm: 'fight', fn: F('hr_clan_boss_resolve', 'uuid'), find: 'where g.signature_id = s.signature_id', repl: 'where false', want: /CB-NAMES a won/ },
  { name: 'every hero adds a quarter party of Health', arm: 'fight', fn: CREDIT, find: 'least(r.party_weight[v_m.n],', repl: 'least(v_m.n * 1000,', also: { find: 'h.weight + r.party_weight[v_m.n] *', repl: 'h.weight + v_m.n * 1000 *' }, want: /CB-WEIGHT a lone hero/ },
  { name: 'the switch is not asked', arm: 'door', fn: F('hr_clan_boss_begin', 'text,integer,uuid'), find: 'if not public.hr_feature_on(', repl: 'if false and not public.hr_feature_on(', want: /CB-OFF/ },
  { name: 'every door opens his room', arm: 'door', fn: F('hr_hunt_admit', 'uuid,integer,text'), find: "if current_setting('hr.clan_boss', true) is distinct from p_hunt then", repl: 'if false then', want: /CB-DOOR the ordinary door/ },
  { name: 'a refused four stays in', arm: 'door', fn: F('hr_clan_boss_enter', 'integer,uuid'), find: 'and public.hr_level_of(h.user_id, h.slot) < r.min_level', repl: 'and h.slot = p_slot and public.hr_level_of(h.user_id, h.slot) < r.min_level', want: /CB-DOOR a four with one under/ },
  { name: 'a member joins after the Call', arm: 'door', fn: F('hr_clan_boss_enter', 'integer,uuid'), find: 'm.joined_at > f.starts', repl: 'false', want: /CB-DOOR a member who joined/ },
  { name: 'a new clan is a second fight', arm: 'door', fn: F('hr_clan_boss_enter', 'integer,uuid'), find: 'x.user_id is not null and x.fight_id <> f.id', repl: 'false', want: /CB-DOOR a member of a disbanded clan/ },
  { name: 'a fall pays by a flat rate', arm: 'door', fn: F('hr_clan_boss_points', 'integer,integer'), find: 'p_step - public.hr_clan_boss_called(p_level)', repl: '0', want: /CB-DATA a fall/ },
  { name: 'a closed switch leaves heroes in his room', arm: 'door', fn: TICK, find: 'perform public.hr_hunt_leave_pending(s.user_id, s.slot);', repl: 'null;', want: /CB-OFF a four stayed/ },
  { name: 'a settle forgets the points before it', arm: 'fight', fn: CREDIT, find: 'set milli = h.milli + ', repl: 'set milli = ', want: /CB-/ },
  { name: 'the eighth hour is not the last', arm: 'fight', fn: CREDIT, find: ', r.cap_hours * 3600000::bigint - x.fight_ms);', repl: ');', want: /CB-HOURS past/ },
  { name: 'the engine is not told what is broken', arm: 'fight', fn: F('hr_clan_boss_broken', 'uuid'), find: "e.value->'id' order by", repl: "'\"none\"'::jsonb order by", want: /CB-BROKEN/ },
  { name: 'an attack breaks every minute', arm: 'fight', fn: TICK, find: "or f.broken @> jsonb_build_array(jsonb_build_object('id', a.attack_id))", repl: '', want: /CB-BROKEN one break|more than one row/ },
  { name: 'the chat says an attack\'s old name', arm: 'door', fn: TICK, find: "else 'Mace Swing' end", repl: "else 'Tail Lash' end", want: /CB-NAMES/ },
  { name: 'he falls again every minute', arm: 'fight', fn: TICK, find: 'fell_at = f.fell_at, claims_end', repl: 'fell_at = null, claims_end', want: /CB-FALL|hr_clan_boss_spoils_pkey/ },
  { name: 'an hour makes a claim', arm: 'fight', fn: TICK, find: 'x.fight_ms >= r.reward_hours * 3600000::bigint and', repl: '', want: /CB-FALL a member an hour/ },
  { name: 'the Spoils are laid at the fall', arm: 'fight', fn: TICK, find: 'if v_shut and f.fell_at is not null then', repl: 'if f.fell_at is not null then', want: /CB-FALL the fall closed/ },
  { name: 'who plays late is shut out', arm: 'fight', fn: F('hr_clan_boss_enter', 'integer,uuid'), find: 'when x.user_id is null and f.fell_at is null and now()', repl: 'when x.user_id is null and now()', want: /CB-LATE/ },
  { name: 'his Health is there at the door', arm: 'fight', fn: CREDIT, find: 'h.weight + r.party_weight[v_m.n] * (x.fight_ms + v_left) / (r.weigh_minutes * 60000) - r.party_weight[v_m.n] * x.fight_ms / (r.weigh_minutes * 60000)', repl: 'r.party_weight[v_m.n]', want: /CB-WEIGHT/ },
  { name: 'who never felled him may claim', arm: 'fight', fn: TICK, find: 'and x.falls >= r.claim_falls', repl: '', want: /CB-FALL a member an hour/ },
  { name: 'who passed is given a piece', arm: 'fight', fn: F('hr_clan_boss_resolve', 'uuid'), find: 'and c.user_id = x.user_id and c.n is null)', repl: 'and false)', want: /CB-PASS/ },
  { name: "one fight's error stops the rest", arm: 'fight', fn: TICK, find: "exception when others then perform public.hr_clan_boss_alert('fight', f.id, sqlstate, sqlerrm); end;", repl: 'end;', want: /CB-THREW|CB-ALONE/ },
  { name: 'the last fight closed strands a party', arm: 'door', fn: TICK, find: 'and not exists (select 1 from public.hunt_sessions h where h.hunt_id = (select', repl: 'and (true or not exists (select 1 from public.hunt_sessions h where h.hunt_id = (select', also: { find: 'and h.leave_at is null and h.change_at is null) then', repl: 'and h.leave_at is null and h.change_at is null)) then' }, want: /CB-HOME/ },
  { name: 'one account in two hunts', arm: 'door', fn: F('hr_clan_boss_enter', 'integer,uuid'), find: "if exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.hunt_id = r.hunt_id", repl: 'if false and exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.hunt_id = r.hunt_id', want: /CB-DOOR a second hunt/ },
  { name: 'a fall after the fall pays points', arm: 'fight', fn: CREDIT, find: 'if x.fell_at is not null then', repl: 'if false then', want: /CB-FALL twenty/ },
  { name: 'a late member\'s share is not asked', arm: 'fight', fn: F('hr_clan_boss_lay', 'uuid,bigint'), find: 'least(s.owed, greatest(0, v_paid - s.before))', repl: 's.owed', want: /CB-SHARE a four after the fall, nothing/ },
  { name: 'a member counts whole with one hero', arm: 'fight', fn: F('hr_clan_boss_lay', 'uuid,bigint'), find: 'then r.hero_first else', repl: 'then 5 else', want: /CB-SHARE a lone hero/ },
  { name: 'help brought later takes a piece away', arm: 'fight', fn: F('hr_clan_boss_lay', 'uuid,bigint'), find: 'q.may_claim group by', repl: 'q.may_claim and q.weight >= r.party_weight[q.heroes] group by', want: /CB-SHARE two heroes, then four/ },
  { name: 'the dearest hero is paid for first', arm: 'fight', fn: F('hr_clan_boss_lay', 'uuid,bigint'), find: 'order by t.step::numeric / t.worth, t.k', repl: 'order by t.step::numeric / t.worth desc, t.k', want: /CB-SHARE help brought late took a piece away/ },
  { name: 'a third hero is paid for before a fourth', arm: 'fight', fn: F('hr_clan_boss_lay', 'uuid,bigint'), find: 'order by t.step::numeric / t.worth, t.k', repl: 'order by t.k', want: /CB-SHARE a late party beside the piece/ },
  { name: 'the claims open under a hunt', arm: 'fight', fn: TICK, find: 'and h.hunt_id = r.hunt_id and h.ended_at is null));', repl: 'and false));', want: /CB-SHUT the claims opened with/ },
  { name: 'a hunt that never ends holds the claims', arm: 'fight', fn: TICK, find: "f.ends < now() - interval '60 minutes' or", repl: 'false or', want: /CB-SHUT the claims opened not/ },
  { name: 'time alone makes a cache', arm: 'fight', fn: F('hr_clan_boss_caches', 'bigint,integer'), find: ', p_falls / r.claim_falls)', repl: ')', want: /CB-CACHE 4.5 hours a fall short/ },
  { name: 'a lost roll leaves no bonus', arm: 'fight', fn: F('hr_clan_boss_resolve', 'uuid'), find: 'set bonus = l.bonus + excluded.bonus', repl: 'set bonus = 0', also: { find: 'select c.user_id, r.luck_each', repl: 'select c.user_id, 0' }, want: /CB-SPOILS the bonuses/ },
  { name: 'the highest Level at the door is the cache\'s', arm: 'who', fn: F('hr_clan_boss_collect', 'integer,uuid'), find: 'public.hr_clan_boss_cache(public.hr_clan_boss_mean(x.level_ms, x.fight_ms, x.level))', repl: 'public.hr_clan_boss_cache(x.level)', want: /CB-WHO two hours with a Level 10/ },
  { name: 'the page names another cache than it pays', arm: 'who', fn: F('hr_clan_boss_view', 'uuid,integer'), find: 'public.hr_clan_boss_mean(q.level_ms, q.fight_ms, q.level)', repl: 'q.level', want: /CB-WHO two hours with a Level 10/ },
  { name: 'the highest Level at the door is the piece\'s', arm: 'who', fn: F('hr_clan_boss_lay', 'uuid,bigint'), find: 'public.hr_clan_boss_mean(q.level_ms, q.fight_ms, q.level)', repl: 'q.level', want: /CB-WHO a piece for two hours/ },
  { name: 'heroes who left at once count for a piece', arm: 'who', fn: F('hr_clan_boss_lay', 'uuid,bigint'), find: 'public.hr_clan_boss_mean(q.hero_ms, q.fight_ms, q.heroes) >= w.k', repl: 'q.heroes >= w.k', want: /CB-WHO five heroes/ },
  { name: 'a visit of half a minute stays in his Health', arm: 'who', fn: TICK, find: 'and h.ended_at is null group by h.user_id) c)', repl: 'group by h.user_id) c)', want: /CB-WHO a four at the door/ },
  { name: 'he has no Health of the clan\'s', arm: 'who', fn: TICK, find: 'f.roster * r.roster_each', repl: '0', want: /CB-WHO the clan he is called for/ },
  { name: 'a member who stopped playing counts', arm: 'who', fn: F('hr_clan_boss_call', 'integer,uuid'), find: "> now() - interval '7 days'", repl: "> now() - interval '700 days'", want: /CB-WHO the clan he is called for/ },
  { name: 'a member under his Level counts', arm: 'who', fn: F('hr_clan_boss_call', 'integer,uuid'), find: 'and public.hr_level_of(h.user_id, h.slot) >= r.min_level', repl: '', want: /CB-WHO the clan he is called for/ },
  { name: 'a winner\'s name stays', arm: 'who', fn: TICK, find: "and w.winner_name <> ''", repl: 'and false', want: /CB-WHO 15 days/ },
  { name: 'the caches are paid on every press', arm: 'fight', fn: F('hr_clan_boss_collect', 'integer,uuid'), find: 'set caches = q.caches + v_due', repl: 'set caches = q.caches', want: /CB-CACHE/ },
];

async function main() {
  const only = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);
  if (process.argv.includes('--mutate') || process.argv.includes('--selftest')) {
    if (process.env.HR_MUTANT_CONTROL) {
      const bad = await ARMS.door(() => bootReplay());
      console.log('clan-boss-db --mutate: control ran the clean tree: ' + (bad.length ? bad.join('; ') : 'green'));
      process.exit(0);
    }
    let escaped = 0;
    const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9);
    const list = MUTANTS.filter((m) => (!pick || m.name.includes(pick)) && (!only || m.arm === only));
    for (const m of list) {
      const boot = async () => {
        const b = await bootReplay();
        let def = String(await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
        for (const e of [m, m.also].filter(Boolean)) {
          if (!def.includes(e.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(e.find.slice(0, 70)));
          def = def.replace(e.find, () => e.repl);
        }
        await b.db.exec(def);
        return b;
      };
      let got = [];
      try { got = await ARMS[m.arm](boot); } catch (e) { if (/HARNESS/.test(String(e.message))) throw e; got = ['CB-THREW ' + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + String(got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? `clan-boss-db --mutate: ${escaped} ESCAPED` : `clan-boss-db --mutate: ${list.length}/${list.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  const bad = [];
  for (const arm of Object.keys(ARMS)) if (!only || arm === only) { bad.push(...await ARMS[arm](() => bootReplay())); await closeReplays(); }
  for (const p of bad) console.log('FAIL  ' + p);
  console.log(bad.length ? 'clan-boss-db: ' + bad.length + ' FAILED'
    : 'clan-boss-db: green (the data, the switch off, one door, one Health bar emptied with the browser open and closed, one break for all, one roll, caches once)');
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
