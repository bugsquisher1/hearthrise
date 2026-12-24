#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/clan-boss-db.mjs — THE CLAN BOSS ON THE REPLAYED CHAIN WITH THE SHIPPED ENGINE (supabase/migrations/2285-clan-boss.sql).
// ci-step: db-replay-4 | The Clan Boss - one Health bar two members empty, an attack broken once for all, Spoils rolled once, off means nothing
// ci-run: node tests/clan-boss-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/clan-boss-db.mjs --mutate
//
//   node tests/clan-boss-db.mjs            the guard
//   node tests/clan-boss-db.mjs --mutate   every planted defect must turn it red
//
// mutant-anchors: supabase/migrations/2285-clan-boss.sql src/data/clan-boss.js src/data/danger.js tools/balance-program/world-boss-points.mjs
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
//   CB-CACHE   a cache for each two hours, once, to Storage and the journal; the same key replays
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
import { CALL_ATTACKS, FOE_ATTACKS, FOE_ATTACK_SPELLS } from '../src/data/foe-attacks.js';
import { EVENT_GROUNDS } from '../src/data/danger.js';
import { pointsOfFall, calledStep } from '../tools/balance-program/world-boss-points.mjs';
import { H, as, bossFour, idem, num } from './_boss-four.mjs';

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
    fall_points: c.fallPoints, hours_each: c.hoursEach, party_full: c.partyFull, cap_hours: c.capHours, reward_hours: c.rewardHours, spoils_of: c.spoils.of, spoils_per: c.spoils.per, claim_hours: c.spoils.claimHours,
    roll_max: c.rollMax, luck_each: c.luckEach, signature_one_in: c.signatureOneIn, ref_step: g.refStep, ref_level: g.refLevel, level_steps: g.levelSteps };
  for (const [k, v] of Object.entries(want)) if (!same(typeof v === 'number' ? Number(r[k]) : r[k], v)) bad.push('CB-DATA the rule\'s ' + k + ' is ' + r[k] + ', the data says ' + v);
  const mine = (await q(db, 'select attack_id, counter, risk, break_each from public.hr_clan_boss_attacks order by attack_id')).map((a) => [a.attack_id, a.counter, a.risk, a.break_each]);
  const wantAttacks = ATTACKS.map((a) => [a.id, FOE_ATTACK_SPELLS[a.id].counter, a.risk, c.breakEach[a.id]]).sort((x, y) => (x[0] < y[0] ? -1 : 1));
  if (!same(mine, wantAttacks)) bad.push('CB-DATA his attacks are ' + JSON.stringify(mine) + ', the data says ' + JSON.stringify(wantAttacks));
  if (!same(Object.keys(CALL_ATTACKS[c.monster].rows), Object.keys(c.breakEach))) bad.push('CB-DATA an attack he uses cannot be Broken');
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
  if (v.replayed !== true || await num(db, 'select size from public.hr_clan_boss_fights') !== c.hoursEach * c.pointsPartyHour) bad.push('CB-DOOR the same key again answered ' + short(v) + ', his Health ' + await num(db, 'select size from public.hr_clan_boss_fights'));

  /* A CLAN DISBANDED AND FOUNDED AGAIN is not a second fight that week, and what its fall left is still its members' */
  await db.query('begin');
  await db.query('delete from public.clans where id = $1', [clan]);
  await db.query('delete from public.clan_members where user_id in ($1, $2, $3)', [A, B, C]);
  await clanOf(db, A);
  if ((await call(db, A)).ok !== true) bad.push('CB-REFOUND the new clan\'s Call was refused');
  await refuse('a member of a disbanded clan, in its new one', enter(db, A), 'clan_boss_other_clan');
  await db.query('update public.hr_clan_boss_fighters set fight_ms = $1, milli = 5000', [2 * HOUR]);
  await db.query('update public.hr_clan_boss_fights set size = 1 where clan_id is null');
  await tick(db);
  if (await num(db, 'select count(*) from public.hr_clan_boss_fights where clan_id is null and fell_at is not null') !== 1 || await num(db, 'select count(*) from public.hr_clan_boss_fighters where may_claim') !== 1) bad.push('CB-REFOUND a disbanded clan\'s fight was lost');
  await db.query('rollback');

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
  if (await num(db, 'select size from public.hr_clan_boss_fights') !== 2 * c.hoursEach * c.pointsPartyHour) bad.push('CB-FIGHT two fours made his Health ' + await num(db, 'select size from public.hr_clan_boss_fights'));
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
  const [a2, b2] = [await fighter(db, A), await fighter(db, B)];
  await hunt(db, M, A, 'closed', from + 30 * 60000, 30); await hunt(db, M, B, 'viewed', from + 30 * 60000, 30);
  const [a3, b3] = [await fighter(db, A), await fighter(db, B)];
  for (const [u, x, y] of [[A, a2, a3], [B, b2, b3]]) {
    if (y.countered[FIRST] !== x.countered[FIRST]) bad.push('CB-BROKEN ' + NAMES[u] + '\'s four countered a broken attack ' + (y.countered[FIRST] - x.countered[FIRST]) + ' more times');
    if (!(Number(y.milli) > Number(x.milli))) bad.push('CB-FIGHT ' + NAMES[u] + '\'s next half hour added nothing');
  }
  if ((await viewOf(db, A)).fight.attacks.find((a) => a.id === FIRST).counter === null) bad.push('CB-BROKEN a broken attack\'s Counter is still hidden');

  /* CB-FALL */
  await db.query('update public.hr_clan_boss_fighters set fight_ms = case when user_id = $1 then $2::bigint else $3::bigint end', [A, 4.5 * HOUR, HOUR]);
  await db.query('update public.hr_clan_boss_fights set size = dealt + 1');
  /* one hour is no claim for a member already home as he falls; it is one for a member still in his room */
  await db.query('begin');
  await db.query('update public.hunt_sessions set leave_at = now() where user_id = $1 and ended_at is null', [B]);
  await tick(db);
  const early = await q(db, 'select user_id from public.hr_clan_boss_fighters where may_claim');
  await db.query('rollback');
  if (!same(early.map((x) => x.user_id), [A])) bad.push('CB-FALL a member an hour in and already home may claim, or the other may not: ' + JSON.stringify(early));
  await tick(db); await tick(db);
  const f = await fight();
  if (!f.fell_at || await lines(db, 'fell in the Great Drain%') !== 1) return [...bad, 'CB-FALL he lost all his Health and stands, or fell ' + await lines(db, 'fell in the Great Drain%') + ' times'];
  if (await num(db, 'select count(*) from public.hunt_sessions where user_id in ($1, $2) and ended_at is null and leave_at is null', [A, B])) bad.push('CB-FALL a hunt stays in his room after he fell');
  const pieces = () => q(db, 'select * from public.hr_clan_boss_spoils order by n');
  if ((await pieces()).length !== 1) return [...bad, 'CB-FALL two fighters left ' + (await pieces()).length + ' pieces, want 1'];
  if ((await call(db, A)).error !== 'clan_boss_open' || (await enter(db, A)).ok === true) bad.push('CB-FALL a fallen boss can be entered or called');

  /* CB-SPOILS */
  for (const u of [A, B]) { const v = await claim(db, u, 1); if (v.ok !== true || v.clan_boss.mine.piece !== 1) bad.push('CB-SPOILS ' + NAMES[u] + '\'s claim answered ' + short(v)); }
  if (!same((await viewOf(db, A)).fight.spoils[0].claims.length, 2)) bad.push('CB-SPOILS the piece names ' + JSON.stringify((await viewOf(db, A)).fight.spoils[0]));
  let v = await claim(db, A, null);
  if (v.ok !== true || v.clan_boss.mine.piece !== null) bad.push('CB-SPOILS a withdrawal answered ' + short(v));
  await claim(db, A, 1);
  if ((await claim(db, A, 2)).error !== 'clan_boss_no_piece') bad.push('CB-SPOILS a piece that is not there was claimed');
  await tick(db);
  if ((await pieces())[0].winner) bad.push('CB-SPOILS a piece was given before the claims closed');
  await db.query('update public.hr_clan_boss_fights set claims_end = now()');
  await tick(db); await tick(db);
  const p = (await pieces())[0], lost = p.winner === A ? B : A;
  const held = await num(db, 'select count(*) from public.trait_pieces where instance_id = $1', [f.id]), rows = await num(db, "select count(*) from public.player_ledger where intent = 'clan_boss_spoils'");
  if (![A, B].includes(p.winner) || held !== 1 || rows !== 1 || await lines(db, 'won %') !== 1) bad.push('CB-SPOILS the piece reads ' + JSON.stringify(p) + ', ' + held + ' held, ' + rows + ' journal rows');
  const luck = async (u) => (await viewOf(db, u)).luck;
  if (await luck(lost) !== c.luckEach || await luck(p.winner) !== 0) bad.push('CB-SPOILS the bonuses read ' + await luck(lost) + ' for the loser and ' + await luck(p.winner) + ' for the winner');
  if ((await claim(db, lost, 1)).error !== 'clan_boss_no_claims') bad.push('CB-SPOILS a claim after the rolls was taken');

  /* CB-CACHE: 4.5 hours are two caches */
  const key = idem();
  v = await collect(db, A, key);
  const owed = Math.floor(4.5 / c.rewardHours), stored = () => num(db, "select coalesce(sum(qty), 0) from public.account_bank where user_id = $1 and item_id = $2", [A, v.paid && v.paid.item]);
  if (v.ok !== true || v.paid.qty !== owed || await stored() !== owed) bad.push('CB-CACHE 4.5 hours paid ' + short(v));
  const again = await collect(db, A, key), fresh = await collect(db, A);
  if (again.replayed !== true || fresh.error !== 'nothing_to_claim' || await stored() !== owed || await num(db, "select count(*) from public.player_ledger where user_id = $1 and intent = 'clan_boss_collect'", [A]) !== 1) bad.push('CB-CACHE a second Collect answered ' + short(again) + ' and ' + short(fresh));

  /* CB-HOURS: the next week's fight, and one member's eight hours */
  if ((await call(db, A)).error !== 'clan_boss_called') bad.push('CB-DOOR a second fight in one week was called');
  for (const [u, door] of [[A, 'closed'], [B, 'viewed']]) {
    await db.query('update public.hunt_sessions set leave_at = to_timestamp($2::bigint) where user_id = $1 and ended_at is null', [u, from / 1000 + 61 * 60]);
    await hunt(db, M, u, door, from + 60 * 60000, 6);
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
  return bad;
}

const ARMS = { door: doorArm, fight: fightArm };
const F = (n, a) => 'public.' + n + '(' + a + ')';
const CREDIT = F('hr_clan_boss_credit', 'text,integer,timestamptz,timestamptz,jsonb'), TICK = F('hr_clan_boss_tick', '');
const MUTANTS = [
  { name: 'the switch is not asked', arm: 'door', fn: F('hr_clan_boss_begin', 'text,integer,uuid'), find: 'if not public.hr_feature_on(', repl: 'if false and not public.hr_feature_on(', want: /CB-OFF/ },
  { name: 'every door opens his room', arm: 'door', fn: F('hr_hunt_admit', 'uuid,integer,text'), find: "if current_setting('hr.clan_boss', true) is distinct from p_hunt then", repl: 'if false then', want: /CB-DOOR the ordinary door/ },
  { name: 'a refused four stays in', arm: 'door', fn: F('hr_clan_boss_enter', 'integer,uuid'), find: 'and public.hr_level_of(h.user_id, h.slot) < r.min_level', repl: 'and h.slot = p_slot and public.hr_level_of(h.user_id, h.slot) < r.min_level', want: /CB-DOOR a four with one under/ },
  { name: 'a member joins after the Call', arm: 'door', fn: F('hr_clan_boss_enter', 'integer,uuid'), find: 'm.joined_at > f.starts', repl: 'false', want: /CB-DOOR a member who joined/ },
  { name: 'a new clan is a second fight', arm: 'door', fn: F('hr_clan_boss_enter', 'integer,uuid'), find: 'x.user_id is not null and x.fight_id <> f.id', repl: 'false', want: /CB-DOOR a member of a disbanded clan/ },
  { name: 'a fall pays by a flat rate', arm: 'door', fn: F('hr_clan_boss_points', 'integer,integer'), find: 'p_step - public.hr_clan_boss_called(p_level)', repl: '0', want: /CB-DATA a fall/ },
  { name: 'a closed switch leaves heroes in his room', arm: 'door', fn: TICK, find: 'perform public.hr_hunt_leave_pending(s.user_id, s.slot);', repl: 'null;', want: /CB-OFF a four stayed/ },
  { name: 'a settle forgets the points before it', arm: 'fight', fn: CREDIT, find: 'set milli = h.milli + ', repl: 'set milli = ', want: /CB-/ },
  { name: 'the eighth hour is not the last', arm: 'fight', fn: CREDIT, find: 'least(v_ms, r.cap_hours * 3600000::bigint - x.fight_ms)', repl: 'v_ms', want: /CB-HOURS past/ },
  { name: 'the engine is not told what is broken', arm: 'fight', fn: F('hr_clan_boss_broken', 'uuid'), find: "e.value->'id' order by", repl: "'\"none\"'::jsonb order by", want: /CB-BROKEN/ },
  { name: 'an attack breaks every minute', arm: 'fight', fn: TICK, find: "or f.broken @> jsonb_build_array(jsonb_build_object('id', a.attack_id))", repl: '', want: /CB-BROKEN one break|more than one row/ },
  { name: 'he falls again every minute', arm: 'fight', fn: TICK, find: 'fell_at = least(now(), q.ends)', repl: 'fell_at = null', want: /CB-FALL|hr_clan_boss_spoils_pkey/ },
  { name: 'only two hours make a claim', arm: 'fight', fn: TICK, find: 'or (x.milli > 0 and', repl: 'or (x.milli < 0 and', want: /CB-FALL|CB-SPOILS/ },
  { name: 'who left early claims too', arm: 'fight', fn: TICK, find: 'or (x.milli > 0 and', repl: 'or (x.milli > 0 or', want: /CB-FALL a member an hour/ },
  { name: 'a lost roll leaves no bonus', arm: 'fight', fn: F('hr_clan_boss_resolve', 'uuid'), find: 'set bonus = l.bonus + excluded.bonus', repl: 'set bonus = 0', also: { find: 'select c.user_id, r.luck_each', repl: 'select c.user_id, 0' }, want: /CB-SPOILS the bonuses/ },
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
