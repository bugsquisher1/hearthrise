#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/party-flow.mjs — THE ONE-WAY PARTY FLOW, EVERY STEP, ON THE REAL CHAIN.
//
//   node tests/party-flow.mjs            the guard (every arm)
//   node tests/party-flow.mjs --mutate   every planted defect must be CAUGHT by its arm
//
// mutant-anchors: supabase/migrations/1684-invites-closed.sql supabase/migrations/1388-own-party-stays.sql supabase/migrations/1205-full-bag-stays-home.sql supabase/migrations/1117-boss-room-risk.sql supabase/migrations/1115-far-pick-taken-back.sql supabase/migrations/1116-party-nudge-own.sql supabase/migrations/2027-05-11-party-alone.sql supabase/migrations/1124-removed-by.sql supabase/migrations/2027-04-26-party-stamina-truth.sql supabase/migrations/2027-04-09-own-hunt-nudge.sql supabase/migrations/1106-party-pending-start.sql supabase/migrations/1183-boot-one-read.sql supabase/migrations/2027-02-18-party-truth.sql supabase/migrations/2027-02-11-party-nudge.sql supabase/migrations/2026-10-28-party-flow.sql supabase/migrations/2026-10-29-party-security.sql supabase/migrations/2026-10-30-party-invite-player.sql supabase/migrations/2026-10-30-town-activity-yields.sql supabase/migrations/2026-12-05-hunt-setup-per-ground.sql supabase/migrations/2026-12-07-party-finder.sql supabase/migrations/2027-01-19-play-cap.sql supabase/migrations/1322-account-privacy.sql supabase/migrations/2027-02-10-party-instance-reset.sql src/shell/menu-providers.js supabase/migrations/1059-no-party-finder.sql supabase/migrations/1112-party-notice-risk.sql supabase/migrations/1912-party-told-before-bold.sql supabase/migrations/2130-party-start-rules.sql
// mutant-writes-tree: no — each mutant is ONE statement of its migration, patched in memory and run on the chain end inside a rolled-back transaction
//
// Ships with supabase/migrations/2026-10-28-party-flow.sql (PARTY_SPEC.md,
// Tyler 2026-10-19). Its §7 runs once, at apply; this re-runs every step of the
// flow on each push, as `authenticated` (the real grants), one arm per step:
//   PF-INVITE   the first invite makes the party (the inviter leads, no ground);
//               oneself and an unknown name make nothing
//   PF-OWN      an own character joins at once, by slot (the strip) and by
//               name, with no invite row; again = already_member; a ground-less
//               member's own solo enter is refused (one way in: the start)
//   PF-ACCEPT   a stranger's accept takes the seat and uses the invite up
//   PF-LEAVE    leave frees the seat; the leader leaving hands the lead on
//   PF-ALONE    (2027-05-11-party-alone.sql, the full-game sweep's A9) a party a leave, a kick or a lost seat leaves with one seat
//               and nothing to wait for closes, the seat left pushed once; a declined invite's leftover goes on the next sweep; a
//               live invite, a listing and a running hunt are worth waiting for; the hunt viewed (Leave party in town) and the
//               browser closed (the other seat swept while this one hunts on): the after-hunt start reads no leftover
//   PF-ALONE-IDEM a second apply of 2027-05-11-party-alone.sql is byte-identical
//   PF-KICK     only the leader kicks, by seat; the removed member's open invitations go with it, the leader's stay (2125-small-rules.sql)
//   PF-DISBAND  only the leader, only in town; then every seat goes
//   PF-START    (1127-party-start-leaves-away.sql, QA pass 15 B) start takes the seats that are here: a
//               seat that is here and cannot go holds it back, named, nobody enters and no ground is kept;
//               an away member stays in town, named in `left`, its seat kept on the same clock, and the
//               rest walk in on the leader's ground; back, its own Enter joins the running hunt; a new
//               ground mid-hunt is refused
//   PF-BAGFULL  (1205-full-bag-stays-home.sql, FF round 3 pass G) a seat at its bag cap holds the Start back, named bag_full, the party
//               view reads it not ready, its own Enter is refused; one kind out, everyone walks in
//   PF-LEADER   (2027-02-20-party-leader-starts.sql) a seated member cannot open the party's ground when nobody is on it
//               (`not_party_leader`, nothing written), own second character included; the leader can; then the member goes in
//   PF-KEEP     a member unseen 9 minutes keeps the seat, 11 loses it; the
//               leader dropped hands the lead on (a party of three); a hunter is never dropped;
//               the last one swept closes the party
//   PF-OWN-AWAY (1388-own-party-stays.sql, 2026-12-20) the browser closed overnight: a party of one account's heroes is still a party in
//               the morning and goes out as one hunt; it ends after 30 days unseen. Two heroes of one account that lapse out of a friend's party
//               leave it together, and the friend hears it
//   (PF-LISTED retired with the party finder, 1059-no-party-finder.sql: no listing, no Join by id; a seat is an accepted invite)
//   PF-BLOCK    (#1, #3) a block either way, with the inviter or any member, refuses the invite
//               and the accept
//   PF-KICK-HUNT (#2) a kicked hunter leaves its hunt: a stale session gets leave_at (the next
//               settle ends it, so it is out of every later split), a walking one pends at the
//               close its own Leave lands at (1191-leave-one-hero.sql: never at once), and its
//               seat goes now
//   PF-RESTART  (#60) the real Start twice on one party instance: the second hunt plays the
//               server's density (0: the leader's tier pick that set it left with the tiers, 1072-retire-tier-chain.sql), never
//               the first hunt's, and none of its strikes
//   PF-ROLE     (2027-02-18-party-truth.sql, blind panel 2026-11-01) a seat's weapon is what it wears NOW, in the view,
//               with no re-forming; the frozen column is gone; a swap nudges the seat-mate's open client
//   PF-CROSS    two friends' crossing invites: a party of one gives way to a Join, its invites with it; company refuses
//   PF-FRIEND-SEAT (2161-friend-seat-kept.sql) an own hero seated with a friend stays there: hunting, an own invite is refused as in town; planned
//               first and seated with the friend after, the next Start leaves it; an own party still gives it up
//   PF-NOTICE   a decline, a leave, a removal, a Disband and a lost seat each reach the other account, by name; none to
//               the actor's own account; an hour and 16 rows at most; no client reads the table
//   PF-WARN     the leader's warning: leader only, catalogue grounds only, names the seats under the floor and tells them;
//               starts nothing, refuses nothing
//   PF-FRIENDS-STAY (1587-friends-stay-grouped.sql, 2026-12-22) two friends away overnight are still a party, a stranger's seat goes after ten
//               minutes; the friend back first leads (told once) and starts; no lead passes in a hunt or after nine minutes; 49 hours end it
//   PF-WARN-RISK (1112-party-notice-risk.sql, 12-targets 12) that notice says the Risk the party would hunt on: the LEADER's plan, else the
//               catalogue's default, never the member's own; null off the scale and for a stance the catalogue does not hold; a Risk
//               changed after asking is told again; the Start freezes what was told; the real client reads each in words; the
//               internals are nobody's
//   PF-END-WHY  a friend's end names its cause (hr_hunt_view end_by_why); a hunting seat's stamina shows only when low
//   PF-STAMINA-POOL (2027-04-26-party-stamina-truth.sql, the full-game audit's F7) that stamina is the seat's POOL, never the
//               stored column: a seat that rested since its last hunt reads rested from the Start, before any settle writes
//               it, in the view and in the leader's envelope; ten minutes rested from empty is 600000; a hunting seat does
//               not rest (the pool is read at its settled_to, the number its own stamina section shows)
//   PF-TRUTH-IDEM a second apply of the file is byte-identical
//   PF-OWN-NUDGE (2027-04-09-own-hunt-nudge.sql, qa 11-11) a hunt opened or closed for an own hero reaches the account's
//               OTHER open clients at once: a solo start, the leader's Start (each own seat) and an end each nudge the
//               hero's own topic, whoever the caller; a replayed key and a write that ends nothing send none; never a hero
//               open in no client, never with frames off. Inside an
//               instance settle (2027-04-10-own-hunt-nudge-once.sql) a close its commit point frames is not nudged too
//   PF-OWN-PARTY (1116-party-nudge-own.sql, QA pass 11) a party verb reaches every own seat's open clients, the caller's other devices
//               included: an own invite, the party's rule, a Start, a disband; a replayed key, a refusal and every read a nudged page
//               makes send none (no loop); never a hero open in no client, never with frames off
//   PF-TOLD     (1912-party-told-before-bold.sql) a Start on Bold tells each friend first and opens nothing: the friend reads the ground and the
//               Risk, the leader's page counts ten seconds down and presses again by itself; Steady, a friend whose game is closed and one who leaves meanwhile hold
//               nobody; a pick already told is not waited on twice
//   PF-KEPT     (3260-start-kept.sql) the leader's page closes inside that countdown: the server starts the hunt itself, once, with the friend told its whole ten
//               seconds; an open page's own press goes first; a dropped pick, another Risk, a hero gone out and two minutes start nothing; a boss's door is never kept
//   PF-OWN-PRESS (2130-party-start-rules.sql) a friend that died on the leader's Start stays in town on Bold until its own player joins or takes the seat again, told
//               once, named in `left`; Steady takes it and changes nothing, 22 hunts long; the leader's own heroes always go; a fall in the Tower is no death; a Start's key answers one ground
//   PF-SHOWN    (1912) a join names the Risk its page showed; the running hunt on another refuses it risk_changed with the Risk as it is, nobody in
//   PF-PICK     (1115-far-pick-taken-back.sql, 12-targets 12) a far pick's notice goes with the pick: a ground the member is not under and a
//               dropped pick (p_hunt null) take it back and nudge that seat once; a replayed drop takes nothing newer; only the leader's
//               own ground_warn goes; it is listed while its leader leads the hero's party, two minutes at most
//   PF-OWN-IDEM a second apply of 2027-04-09-own-hunt-nudge.sql is byte-identical
//   PF-ONCE-IDEM a second apply of 2027-04-10-own-hunt-nudge-once.sql is byte-identical
//   PF-M8       (#4) the dormant M8 verbs and their baseline rows are gone
//   PF-IDEM     a second apply of both files is byte-identical
//   PF-PLANT    every `file` mutant plants in the file the apply order applies LAST that writes its function whole (database-free,
//               read on the plain run too: a later restatement leaves an older plant dead)
//   PF-GRANT    the four verbs are authenticated-only; the sweep and the
//               helpers are nobody's
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-15, step "Party flow — invite, own join, accept, leave, kick, disband, start, seat keep"):
//  THE ONE-WAY PARTY FLOW (2026-10-28-party-flow.sql, PARTY_SPEC + Tyler
//  10-19): every step on the real chain as `authenticated` — the first
//  invite makes the party, an own character joins at once (slot or name),
//  accept, leave (the lead passes on), kick, disband (leader, town only),
//  start on the leader's ground all-or-none (an away member holds it back),
//  the 10-minute seat keep (a hunter is never dropped), a byte-identical
//  second apply, the grants. --mutate plants nine defects into the file,
//  applied in a rolled-back transaction after a clean control.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bootReplay, inventory, ROOT } from './schema-replay.mjs';
import { isMain } from './_is-main.mjs';
import { plantFuelRuns } from './_fuel-runs.mjs';
import { ownHeroSlots } from './_slots.mjs';
import { loadApplyOrder } from '../tools/lib/apply-order.mjs';
import { pressTold } from './_told-party.mjs';

const MUTATE = process.argv.includes('--mutate');
const ONLY = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);   // one arm while it is being written; GitHub names none
/* The real client modules PF-MENU drives (the town walker reader, the menu, its providers). */
const client = (f) => import(pathToFileURL(join(ROOT, f)).href);
const CLIENT = { TP: await client('src/session/town-presence.js'), MP: await client('src/shell/menu-providers.js'), CM: await client('src/shell/context-menu.js') };
const FILE = '2026-10-28-party-flow.sql';
const SEC = '2026-10-29-party-security.sql';
/* 1388-own-party-stays.sql restates hr_hunt_party_sweep last (an own party stays while its player is away): its mutants plant there. */
const OWNSTAYS = '1388-own-party-stays.sql';
const INV = '2026-10-30-party-invite-player.sql';
const TOWN = '2026-10-30-town-activity-yields.sql';
/* 2026-10-28-hunt-enter-after-stamina.sql restates hr_hunt_enter_for between SEC and INV; TOWN pins its image. */
const STAM = '2026-10-28-hunt-enter-after-stamina.sql';
/* 2026-10-31-live-horizon.sql restates SEC's hr_hunt_party_kick: the kick mutants plant there. */
const LIVE = '2026-10-31-live-horizon.sql';
/* Party start (2026-12-07-party-finder.sql's seat readiness): their mutants plant there. */
const FINDER = '2026-12-07-party-finder.sql';
/* 1322-account-privacy.sql restates hr_party_seat_ready last (a seat whose account the door refuses is away; 1183-play-cap-account.sql's
   per-account play cap kept verbatim): its mutants plant there. */
const PRIVACY = '1322-account-privacy.sql';
/* 2027-02-10-party-instance-reset.sql restates hr_hunt_enter_for last (#60: the restart resets density and strikes). */
const RESET = '2027-02-10-party-instance-reset.sql';
/* 2027-02-11-party-nudge.sql made a party move reach another player's open client; 2027-04-09-own-hunt-nudge.sql restates
   hr_party_nudge (through the one hr_hero_nudge) and hr_party_nudge_trg last, and makes a hunt's open and close reach
   every client of the hero, the caller's own included: every nudge mutant plants there. */
const OWN = '2027-04-09-own-hunt-nudge.sql';
/* 2027-04-10-own-hunt-nudge-once.sql restates hr_hunt_nudge_trg last (an end inside a settle is one push): its mutants plant there. */
const ONCE = '2027-04-10-own-hunt-nudge-once.sql';
/* 2027-02-18-party-truth.sql restates the seat, join, decline, kick, disband, leave, sweep and finder bodies last: their mutants plant there. */
const TRUTH = '2027-02-18-party-truth.sql';
/* 2027-04-26-party-stamina-truth.sql writes hr_hunt_party_view's seat and stamina lines (a seat's low stamina is its pool, not the stored column),
   and 1025-own-heroes-apart.sql splices its leave_together line in place: those mutants plant in the chain end's live body (`fn`). */
/* 2027-02-20-party-leader-starts.sql restated hr_hunt_enter (only the leader starts); 1106-party-pending-start.sql restates it and
   hr_hunt_party_start last (a pending seat joins at the next Start): their mutants plant there. */
/* 1183-boot-one-read.sql restates hr_hunt_party_start last (1127's away-seat rule, verbatim, and the caller's envelopes): its mutants plant there. */
const AWAY = '1183-boot-one-read.sql';
/* hr_hunt_enter_for: 1127-storage-first.sql writes it last whole and 1176-hunt-restock-storage.sql SPLICES it (the top-up after the draw): PF-RESTART's
   reset mutant is the fn form, planted in the live body (PF-PLANT refused the file plant once 1176 spliced it). */
/* 2027-05-11-party-alone.sql restates the leave and sweep bodies last (and hr_hunt_after_start, which 1575-stamina-to-work.sql splices: the fn form): their mutants plant there. */
const ALONE = '2027-05-11-party-alone.sql';
/* 1124-removed-by.sql restates hr_hunt_party_kick last (ALONE's body + the remover beside the leave it schedules): the kick mutants plant there. */
const REMOVED = '1124-removed-by.sql';
/* 1112-party-notice-risk.sql restates hr_party_notice last (the Risk in the far-pick notice): its mutants plant there. */
const RISKN = '1112-party-notice-risk.sql';
/* 1115-far-pick-taken-back.sql restates hr_party_notices_view last (a far pick's notice goes with the pick): its mutants plant there. */
const PICK = '1115-far-pick-taken-back.sql';
/* 1117-boss-room-risk.sql restates hr_hunt_party_warn last (a boss room's Risk): its mutants plant there (hr_danger_freeze, which 1562-world-boss.sql splices: the fn form). */
/* 1116-party-nudge-own.sql restates hr_party_nudge last (the caller's own heroes too). */
const OWNP = '1116-party-nudge-own.sql';
const SRC = (f = FILE) => readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8').replace(/\r\n/g, '\n');
const U = ['000000c0-0000-4000-8000-0000000f1001', '000000c0-0000-4000-8000-0000000f1002', '000000c0-0000-4000-8000-0000000f1003'];
const [A, B, C] = U;
const idem = () => crypto.randomUUID();
/* the one Depth rule (3600-one-depth-rule.sql): the player sets a Depth Limit and the plan's stance follows it, bold past Depth 25 */
const LIMIT = { bold: 35, steady: 25 };
/* a plan row as it was before that rule: written with its trigger off */
const oldPlan = async (db, sql, args) => {
  await db.query('alter table public.hero_plans disable trigger user');
  try { await db.query(sql, args); } finally { await db.query('alter table public.hero_plans enable trigger user'); }
};

/* As PostgREST calls it: the JWT subject set, `set role authenticated`. The first column of the first row. */
async function as(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally { await db.exec('reset role'); }
}
const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; };
const partyOf = (db, uid, slot = 0) => one(db, 'select public.hr_hunt_party_of($1, $2)', [uid, slot]);
const invite = (db, uid, name, slot = 0) => as(db, uid, 'select public.hr_hunt_party_invite($1, $2, $3::uuid)', [slot, name, idem()]);
const own = (db, uid, slot, other) => as(db, uid, 'select public.hr_hunt_party_invite_own($1, $2, $3::uuid)', [slot, other, idem()]);
const start = (db, uid, hunt) => as(db, uid, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [hunt, idem()]);
const disband = (db, uid) => as(db, uid, 'select public.hr_hunt_party_disband(0, $1::uuid)', [idem()]);
const leave = (db, uid, slot = 0) => as(db, uid, 'select public.hr_hunt_party_leave($1, $2::uuid)', [slot, idem()]);
const kick = (db, uid, seat) => as(db, uid, 'select public.hr_hunt_party_kick(0, $1, $2::uuid)', [seat, idem()]);
async function accept(db, uid) {
  const inv = await one(db, "select public.hr_state_of($1, 0)->'party_invites'", [uid]);
  return as(db, uid, 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid)', [inv && inv[0] && inv[0].id, idem()]);
}
const seen = (db, uid, ago) => db.query(`update public.social_presence set seen_at = now() - $2::interval where user_id = $1`, [uid, ago]);
const joined = (db, uid, ago) => db.query(`update public.hunt_party_members set joined_at = now() - $2::interval where user_id = $1`, [uid, ago]);
const err = (r) => (r && r.ok === true ? 'ok' : r && r.error);
/* The push transport as the replay knows it (Supabase's realtime.send and its table), frames armed; and the nudges one
   hero's topic got. Every client of a hero (the tab that acted, a second tab, a phone) joins that one topic. */
const pushProbe = (db) => db.exec(`create schema if not exists realtime;
  create table if not exists realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
    event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
  create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
    'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
  update public.hr_tick_config set frame_push = true where id;`);
const nudgesOn = async (db, uid, slot = 0) => Number(await one(db, `select count(*) from realtime.messages where topic = public.hr_frame_topic($1, $2)
                                                                     and event = 'frame' and payload = '{"t":"nudge"}'::jsonb`, [uid, slot]));

/* Three players with the game open; A and C play a second character (C's is named). Grounds from the chain. */
async function world(db) {
  const hunt = await one(db, `select g.hunt_id from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
                              order by coalesce(h.band_min, 0), g.hunt_id limit 1`);
  const other = await one(db, 'select hunt_id from public.hr_hunt_grounds where hunt_id <> $1 order by hunt_id limit 1', [hunt]);
  if (!hunt) throw new Error('HARNESS: the chain has no hunt ground');
  await db.query('update public.hr_hunt_config set enabled = true where id');
  for (const [i, uid] of U.entries()) {
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
    await db.query('insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name', [uid, 'Flow ' + 'ABC'[i]]);
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'party-flow') on conflict (user_id) do nothing", [uid]);
    for (const slot of uid === B ? [0] : [0, 1]) {
      if (slot > 0) await ownHeroSlots((sql, p) => db.query(sql, p), uid, slot);   // one slot to start (2027-03-25-hero-slots-one.sql)
      const c = await as(db, uid, 'select public.hr_create_character($1)', [slot]);
      if (!c || c.ok !== true) throw new Error('HARNESS: hr_create_character refused: ' + JSON.stringify(c));
      await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = $2", [uid, slot]);
    }
    await db.query('insert into public.social_presence (user_id, slot, seen_at) values ($1, 0, now()) on conflict (user_id) do update set seen_at = now()', [uid]);
  }
  const n = await as(db, C, 'select public.hr_character_name_set(1, $1, $2::uuid)', ['Flow Calt', idem()]);
  if (!n || n.ok !== true) throw new Error('HARNESS: naming C/1 refused: ' + JSON.stringify(n));
  await db.query('delete from public.hr_rate_counters');
  return { hunt, other };
}

/* A page loads a named hero only (hr_load `needs_name`): the first heroes take their account's own name. */
const named = (db, uids) => db.query("insert into public.character_names (user_id, slot, name, canonical) select id, 0, display_name, lower(display_name) from public.profiles where id = any($1::uuid[])", [uids]);

/* The real page's heroes of `uid` over the chain, each loaded; every verb they send is noted in `sent`. */
async function pages(db, uid, slots, sent = []) {
  const C = await client('src/session/character-session.js');
  const rpc = async (name, args) => {
    sent.push(name); await db.query('delete from public.hr_rate_counters');
    const keys = Object.keys(args || {}), vals = keys.map((k) => (args[k] && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
    return { ok: true, status: 200, closed: false, body: await as(db, uid, 'select public.' + name + '(' + keys.map((k, n) => k + ' => $' + (n + 1)).join(', ') + ')', vals) };
  };
  const server = { rpc, accrue: async () => ({ ok: false, status: 0, closed: false, error: 'network' }) };
  const cs = slots.map((slot) => new C.CharacterSession({ slot, uid, server, setTimer: () => 0, clearTimer: () => {}, viewed: slot === slots[0] }));
  for (const c of cs) await c.load();
  return { cs, server };
}

/* A and its own second character, then B by invite + accept: a party of three, A leading. */
async function threeOf(db) {
  const p = [];
  if (err(await invite(db, A, 'Flow B')) !== 'ok') p.push('the first invite was refused');
  if (err(await own(db, A, 0, 1)) !== 'ok') p.push('the own invite was refused');
  if (err(await accept(db, B)) !== 'ok') p.push('the accept was refused');
  return p;
}

// ═══════════════════════════════════════════════════════════════════════
const ARMS = {
  'PF-INVITE': async (db) => {
    const p = [];
    await world(db);
    if (err(await invite(db, A, 'Flow A')) !== 'self' || await partyOf(db, A)) p.push('inviting oneself was not refused `self`, or made a party');
    if (err(await invite(db, A, 'Nobody Of That Name')) !== 'no_such_name' || await partyOf(db, A)) p.push('an unknown name was not refused, or made a party');
    const r = await invite(db, A, 'flow b');
    const pid = await partyOf(db, A);
    if (err(r) !== 'ok' || !pid) return [...p, 'the first invite did not make a party: ' + JSON.stringify(r)];
    const row = (await db.query('select hunt_id, leader_user, leader_slot from public.hunt_parties where id = $1', [pid])).rows[0];
    if (row.hunt_id !== null || row.leader_user !== A || row.leader_slot !== 0) p.push('the new party is ' + JSON.stringify(row) + ', want no ground and A leading');
    const inv = await one(db, "select public.hr_state_of($1, 0)->'party_invites'", [B]);
    if (!Array.isArray(inv) || inv.length !== 1 || inv[0].party !== pid || inv[0].hunt !== null || inv[0].from !== 'Flow A') p.push('B sees ' + JSON.stringify(inv));
    return p;
  },

  'PF-OWN': async (db) => {
    const p = [];
    const { hunt } = await world(db);
    if (err(await own(db, A, 0, 0)) !== 'self') p.push('an own invite to the same slot was not refused `self`');
    const r = await own(db, A, 0, 1);
    const pid = await partyOf(db, A);
    if (err(r) !== 'ok' || !pid || await partyOf(db, A, 1) !== pid) p.push('the own invite by slot did not seat A/1: ' + JSON.stringify(r));
    if (Number(await one(db, 'select count(*) from public.hunt_party_invites where to_user = $1', [A])) !== 0) p.push('the own invite wrote an invite row (an accept step)');
    if (err(await own(db, A, 0, 1)) !== 'already_member') p.push('a second own invite was not refused `already_member`');
    const c = await invite(db, C, 'Flow Calt');
    const cp = await partyOf(db, C);
    if (err(c) !== 'ok' || !cp || await partyOf(db, C, 1) !== cp) p.push('an own character invited by NAME was not seated at once: ' + JSON.stringify(c));
    const e = await as(db, C, 'select public.hr_hunt_enter(1, $1, $2::jsonb, 0, null, $3::uuid)', [hunt, '[]', idem()]);
    if (err(e) !== 'party_hunt_mismatch') p.push('a ground-less member entered on its own: ' + JSON.stringify(e));
    return p;
  },

  'PF-ACCEPT': async (db) => {
    await world(db);
    await invite(db, A, 'Flow B');
    const pid = await partyOf(db, A);
    const r = await accept(db, B);
    const p = [];
    if (err(r) !== 'ok' || await partyOf(db, B) !== pid) p.push('the accept did not seat B: ' + JSON.stringify(r));
    if (Number(await one(db, 'select count(*) from public.hunt_party_invites where to_user = $1', [B])) !== 0) p.push('the accept left the invite');
    return p;
  },

  'PF-LEAVE': async (db) => {
    await world(db);
    const p = await threeOf(db);
    const pid = await partyOf(db, A);
    /* the leader goes first: two seats are left, so the party stays and the lead passes (one left alone closes: PF-ALONE) */
    if (err(await leave(db, A)) !== 'ok' || await partyOf(db, A)) p.push('the leader could not leave');
    const lead = (await db.query('select leader_user, leader_slot, closed_at from public.hunt_parties where id = $1', [pid])).rows[0];
    if (lead.leader_user !== A || lead.leader_slot !== 1 || lead.closed_at !== null) p.push('the lead did not pass to the next seat: ' + JSON.stringify(lead));
    if (err(await leave(db, B)) !== 'ok' || await partyOf(db, B)) p.push('B could not leave');
    return p;
  },

  /* THE FULL-GAME SWEEP'S A9 (2027-05-11-party-alone.sql): a player invited their own second hero and pressed Leave party on the
     first; the second sat on alone in "Bryony's party", so her after-hunt yard was refused "training is solo" on every return for
     nine days. Both paths: the hunt viewed (Leave party in town, a kick, a decline) and the browser closed (the other seat is swept
     while this one hunts on, then this hunt ends with a training plan: the deferred start finds no party). */
  'PF-ALONE': async (db) => {
    const { hunt } = await world(db);
    const p = [];
    const gate = () => db.query('delete from public.hr_rate_counters');
    const closed = async (pid) => !!(await one(db, 'select closed_at from public.hunt_parties where id = $1', [pid]));
    /* LEAVE PARTY (the finding): A's own second hero, seated at once; A leaves; A/1 is in no party, the party closed */
    if (err(await own(db, A, 0, 1)) !== 'ok') return ['HARNESS: the own invite was refused'];
    let pid = await partyOf(db, A, 1);
    if (err(await leave(db, A, 0)) !== 'ok' || await partyOf(db, A, 1) || !(await closed(pid))) p.push('[A9] after Leave party the other hero sits on in ' + (await partyOf(db, A, 1)));
    /* A KICK: the leader left alone is in no party, and its answer says so */
    await gate();
    await invite(db, A, 'Flow B'); await accept(db, B);
    pid = await partyOf(db, A);
    const k = await kick(db, A, Number(await one(db, 'select seat from public.hunt_party_members where user_id = $1', [B])));
    if (err(k) !== 'ok' || k.party !== null || await partyOf(db, A) || !(await closed(pid))) p.push('a leader a kick left alone answered ' + JSON.stringify(k && k.party) + ' and sits in ' + (await partyOf(db, A)));
    /* ONE PUSH A SEAT: B leaves A alone in town, or B's browser closes and the sweep drops its seat. A's open client hears the
       party go ONCE (its own seat row), never twice (the seat that went, then its own): the rule PF-NOTICE keeps for a decline */
    await pushProbe(db);
    await db.query('insert into public.character_presence (user_id, slot, seen_at) values ($1, 0, now()) on conflict (user_id, slot) do update set seen_at = now()', [A]);
    for (const how of ['leave', 'sweep']) {
      await gate();
      await invite(db, A, 'Flow B'); await accept(db, B);
      pid = await partyOf(db, A);
      const n0 = await nudgesOn(db, A);
      if (how === 'leave') await leave(db, B);
      else { await seen(db, B, '11 minutes'); await joined(db, B, '11 minutes'); await db.query('select public.hr_hunt_party_sweep(200)'); await seen(db, B, '0 seconds'); }
      const heard = (await nudgesOn(db, A)) - n0;
      if (await partyOf(db, A) || !(await closed(pid)) || heard !== 1) p.push(`[A9] B's ${how} left A in ${await partyOf(db, A)} and pushed A ${heard} time(s), want no party and 1`);
    }
    /* A LIVE INVITE IS WORTH WAITING FOR (the first invite makes the party); after the decline the sweep closes it (closing it
       inside the decline would push the idle inviter twice: its seat and the `declined` notice) */
    await gate();
    await invite(db, A, 'Flow B');
    pid = await partyOf(db, A);
    await db.query('select public.hr_hunt_party_sweep(200)');
    /* (returned at once: the decline below needs the invite this would have taken with the party) */
    if (await partyOf(db, A) !== pid) return [...p, 'a party waiting on a live invite was closed'];
    const inv = await one(db, "select public.hr_state_of($1, 0)->'party_invites'", [B]);
    await as(db, B, 'select public.hr_hunt_party_decline(0, $1::uuid, $2::uuid)', [inv[0].id, idem()]);
    await db.query('select public.hr_hunt_party_sweep(200)');
    if (await partyOf(db, A) || !(await closed(pid))) p.push('the inviter sits on in its party of one after the decline and a sweep');
    /* A JOINER WHO LEAVES leaves a party of one with nothing to wait for (no listing since 1059-no-party-finder.sql): the sweep closes it */
    await gate();
    await invite(db, A, 'Flow C'); await accept(db, C);
    pid = await partyOf(db, A);
    await leave(db, C);
    await db.query('select public.hr_hunt_party_sweep(200)');
    if (await partyOf(db, A) || !(await closed(pid))) p.push('a party a joiner left sits on with one seat and nothing to wait for');
    /* THE BROWSER CLOSED: A and B hunt; B goes home and its browser closes (unseen, swept); A hunts on, so the party waits */
    await gate();
    await invite(db, A, 'Flow B'); await accept(db, B);
    pid = await partyOf(db, A);
    if (err(await start(db, A, hunt)) !== 'ok') return [...p, 'HARNESS: the start was refused'];
    const sid = (u) => one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 0 and instance_id = $2 order by entered_at desc limit 1', [u, pid]);
    await db.query("select public.hr_hunt_close($1::uuid, 'left', now(), true)", [await sid(B)]);
    await seen(db, B, '11 minutes'); await joined(db, B, '11 minutes');
    await db.query('select public.hr_hunt_party_sweep(200)');
    if (await partyOf(db, B)) return [...p, 'HARNESS: the sweep kept B\'s seat'];
    if (await partyOf(db, A) !== pid) p.push('a party was closed under its running hunt');
    /* ...A's hunt ends with a training plan; the deferred start (hr_hunt_after_start, before any sweep) finds A in no party */
    const sa = await sid(A);
    await db.query("select public.hr_hunt_close($1::uuid, 'stamina', now(), true)", [sa]);
    await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = 0", [A]);
    await db.query(`update public.hunt_sessions set after_choice = (select c.choice from public.hr_hunt_after_choices c where c.runs = 'training' order by c.choice limit 1),
                    after_done = '{"state": "pending"}'::jsonb where id = $1`, [sa]);
    const done = await one(db, 'select public.hr_hunt_after_start($1::uuid)', [sa]);
    if (await partyOf(db, A) || (done && done.why === 'in_party')) p.push('[A9] the after-hunt yard read a party of one: ' + JSON.stringify(done));
    return p;
  },

  'PF-KICK': async (db) => {
    await world(db);
    const p = await threeOf(db);
    const seat = Number(await one(db, 'select seat from public.hunt_party_members where user_id = $1', [B]));
    if (err(await kick(db, B, 1)) !== 'not_leader') p.push('a member kicked');
    /* THE INVITATIONS IT MADE GO WITH THE SEAT (2125-small-rules.sql); the leader's own stands */
    if (err(await invite(db, B, 'Flow C')) !== 'ok' || err(await invite(db, A, 'Flow Calt')) !== 'ok') p.push('HARNESS: an invite was refused');
    const from = async (uid) => one(db, 'select id from public.hunt_party_invites where from_user = $1', [uid]);
    const his = await from(B);
    if (err(await kick(db, A, seat)) !== 'ok' || await partyOf(db, B)) p.push('the leader could not kick B');
    const late = await as(db, C, 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid)', [his, idem()]);
    if (err(late) !== 'no_invite' || await partyOf(db, C)) p.push('a removed member\'s invitation answered ' + JSON.stringify(late));
    if (!await from(A)) p.push('the leader\'s own invitation went with B');
    return p;
  },

  'PF-DISBAND': async (db) => {
    const { hunt } = await world(db);
    const p = await threeOf(db);
    const pid = await partyOf(db, A);
    if (err(await disband(db, B)) !== 'not_leader') p.push('a member disbanded the party');
    const s = await start(db, A, hunt);
    if (err(s) !== 'ok') return [...p, 'HARNESS: the start was refused: ' + JSON.stringify(s)];
    if (err(await disband(db, A)) !== 'party_hunting') p.push('the party was disbanded mid-hunt');
    await db.query("select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.instance_id = $1 and h.ended_at is null", [pid]);
    if (err(await disband(db, A)) !== 'ok') p.push('the leader could not disband in town');
    const left = Number(await one(db, 'select count(*) from public.hunt_party_members where party_id = $1', [pid]));
    if (left || !(await one(db, 'select closed_at from public.hunt_parties where id = $1', [pid]))) p.push('the disbanded party kept ' + left + ' seats or stayed open');
    return p;
  },

  'PF-START': async (db) => {
    const { hunt, other } = await world(db);
    const p = await threeOf(db);
    const pid = await partyOf(db, A);
    if (err(await start(db, B, hunt)) !== 'not_leader') p.push('a member started the hunt');
    await seen(db, B, '2 minutes');
    await joined(db, B, '2 minutes');
    const view = await one(db, 'select public.hr_hunt_party_view($1, 0)', [A]);
    const mb = (view.members || []).find((m) => m.name === 'Flow B');
    if (!mb || mb.away !== true || !(mb.seat_ms > 470000 && mb.seat_ms <= 480000)) p.push('the party section says B is ' + JSON.stringify(mb));
    if (err(await start(db, A, 'no_such_ground')) !== 'no_ground') p.push('an unknown ground was not refused');
    const open = () => one(db, 'select count(*)::int from public.hunt_sessions where user_id = any ($1::uuid[]) and ended_at is null', [U]);
    /* A SEAT THAT IS HERE AND CANNOT GO STILL HOLDS THE START BACK (PARTY_SPEC §1.5): A's own second hero out of stamina is named, nobody
       enters, no ground is kept; B, away, is not among the seats that held it back */
    await db.query('update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = $1 and slot = 1', [A]);
    const held = await start(db, A, hunt);
    const heldBy = (held && held.seats || []).map((x) => x.error).join();
    if (err(held) !== 'not_ready' || heldBy !== 'no_stamina' || await open()) p.push('a here seat with no stamina did not hold the start back alone (answer ' + JSON.stringify(held) + ', ' + (await open()) + ' entered)');
    if (await one(db, 'select hunt_id from public.hunt_parties where id = $1', [pid]) !== null) p.push('a refused start kept its ground');
    await db.query('update public.player_state set stamina_ms = 36000000, stamina_at = now() where user_id = $1 and slot = 1', [A]);
    /* QA PASS 15 B (1127-party-start-leaves-away.sql): AN AWAY SEAT STAYS IN TOWN WITH ITS SEAT KEPT AND THE SEATS THAT ARE HERE GO, as a Carry on
       leaves it: B is named in `left`, never entered, still seated on the same clock (seat kept ~8 min) */
    const r = await start(db, A, hunt);
    const onIt = await one(db, 'select count(*)::int from public.hunt_sessions where instance_id = $1 and ended_at is null and user_id = $2', [pid, A]);
    const bSeat = await one(db, 'select seat from public.hunt_party_members where party_id = $1 and user_id = $2', [pid, B]);
    if (err(r) !== 'ok' || r.entered !== 2 || onIt !== 2 || JSON.stringify(r.left) !== JSON.stringify([{ name: 'Flow B', seat: bSeat, error: 'away' }])) {
      p.push('the start with B away did not walk the two that are here in and name B (answer ' + JSON.stringify(r && (r.left || r.seats || r.error)) + ', entered ' + (r && r.entered) + ', ' + onIt + ' of A on it)');
    }
    if (await one(db, 'select count(*)::int from public.hunt_sessions where user_id = $1', [B]) || await partyOf(db, B) !== pid) p.push('the away seat was entered or unseated');
    const kept = (await one(db, 'select public.hr_hunt_party_view($1, 0)', [A]).then((v) => (v.members || []).find((m) => m.name === 'Flow B'))) || {};
    if (kept.away !== true || !(kept.seat_ms > 470000 && kept.seat_ms <= 480000)) p.push('the away seat\'s clock moved: ' + JSON.stringify({ away: kept.away, seat_ms: kept.seat_ms }));
    if (await one(db, 'select hunt_id from public.hunt_parties where id = $1', [pid]) !== hunt) p.push('the start did not set the leader\'s ground');
    /* ...B comes back inside the keep: its own Enter (Join) walks into the party's running hunt, the same instance */
    await seen(db, B, '0 seconds');
    const back = await as(db, B, 'select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [hunt, '[]', idem()]);
    const n = await one(db, 'select count(*)::int from public.hunt_sessions where instance_id = $1 and ended_at is null', [pid]);
    if (err(back) !== 'ok' || n !== 3) p.push('B, back, could not join the running hunt: ' + JSON.stringify(back && (back.error || back.ok)) + ', ' + n + ' on it');
    if (other && err(await start(db, A, other)) !== 'party_hunting') p.push('a new ground was taken mid-hunt');
    return p;
  },

  /* PF-BAGFULL (1205-full-bag-stays-home.sql; fast-forward round 3 pass G: a hero at 100 of 100 kinds stayed seated, and every Enter marched
     him in to take damage and go home bag_full in seconds): A's own second hero at its bag cap holds the party's Start back, named `bag_full`,
     nobody enters; its own Enter is refused the same; one kind out, the Start walks every seat in */
  'PF-BAGFULL': async (db) => {
    const { hunt } = await world(db);
    const p = [];
    if (err(await own(db, A, 0, 1)) !== 'ok') return ['HARNESS: the own invite was refused'];
    const pid = await partyOf(db, A);
    const cap = Number(await one(db, 'select bank_cap from public.player_state where user_id = $1 and slot = 1', [A]));
    await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty)
      select $1, 1, i.item_id, 1 from public.hr_items i
       where not exists (select 1 from public.player_inventory pi where pi.user_id = $1 and pi.slot = 1 and pi.item_id = i.item_id)
       order by i.item_id limit greatest(0, $2 - (select count(*) from public.player_inventory where user_id = $1 and slot = 1))`, [A, cap]);
    const used = Number(await one(db, 'select count(*) from public.player_inventory where user_id = $1 and slot = 1', [A]));
    /* ...and Storage full too, else the hunt's loot has room there and the hero goes (2580-hunt-loot-to-storage.sql) */
    await db.query('insert into public.account_bank (user_id, item_id, qty) select $1, i.item_id, 1 from public.hr_items i order by i.item_id desc limit public.hr_storage_room_cap($1)', [A]);
    if (used !== cap) return ['HARNESS: the full bag holds ' + used + ' of ' + cap + ' kinds'];
    const open = () => one(db, 'select count(*)::int from public.hunt_sessions where user_id = $1 and ended_at is null', [A]);
    const held = await start(db, A, hunt);
    const by = (held && held.seats || []).map((x) => x.error).join();
    if (err(held) !== 'not_ready' || by !== 'bag_full' || await open()) p.push('a seat at its bag cap did not hold the start back, named (answer ' + JSON.stringify(held) + ', ' + (await open()) + ' entered)');
    const view = await one(db, 'select public.hr_hunt_party_view($1, 0)', [A]);
    const mine = (view.members || []).find((m) => m.seat !== undefined && m.ready === false);
    if (!mine || mine.ready_why !== 'bag_full') p.push('the party view does not read the full seat not ready: ' + JSON.stringify((view.members || []).map((m) => [m.name, m.ready, m.ready_why])));
    await db.query('delete from public.hunt_party_members where party_id = $1 and user_id = $2 and slot = 1', [pid, A]);
    const alone = await as(db, A, 'select public.hr_hunt_enter(1, $1, $2::jsonb, 0, null, $3::uuid)', [hunt, '[]', idem()]);
    if (err(alone) !== 'bag_full' || alone.cap !== cap || alone.used !== cap) p.push('a hero at its bag cap entered alone: ' + JSON.stringify(alone));
    if (err(await own(db, A, 0, 1)) !== 'ok') p.push('HARNESS: the own invite back was refused');
    await db.query('delete from public.player_inventory where user_id = $1 and slot = 1 and item_id = (select item_id from public.player_inventory where user_id = $1 and slot = 1 order by item_id limit 1)', [A]);
    await db.query('delete from public.hr_rate_counters');
    const r = await start(db, A, hunt);
    if (err(r) !== 'ok' || r.entered !== 2 || (await open()) !== 2) p.push('one space short, the start did not walk both seats in: ' + JSON.stringify(r && (r.seats || r.error || r.entered)));
    return p;
  },

  'PF-LEADER': async (db) => {
    const { hunt } = await world(db);
    const p = await threeOf(db);
    const pid = await partyOf(db, A);
    const enter = (uid, slot, g = hunt) => as(db, uid, 'select public.hr_hunt_enter($1, $2, $3::jsonb, 0, null, $4::uuid)', [slot, g, '[]', idem()]);
    /* A hunt has ended: the party keeps its ground and no seat is on it. */
    if (err(await start(db, A, hunt)) !== 'ok') return [...p, 'HARNESS: the first start was refused'];
    await db.query("select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.instance_id = $1 and h.ended_at is null", [pid]);
    await db.query('update public.player_state set active_kind = $2, active_id = null where user_id = any ($1::uuid[])', [U, 'idle']);
    await db.query('delete from public.hr_rate_counters');
    const open = async () => Number(await one(db, 'select count(*) from public.hunt_sessions where instance_id = $1 and ended_at is null', [pid]));
    if (await one(db, 'select hunt_id from public.hunt_parties where id = $1', [pid]) !== hunt) p.push('HARNESS: the party lost its ground');
    const m = await enter(B, 0);
    if (err(m) !== 'not_party_leader' || await open()) p.push('a member started the party\'s hunt: ' + JSON.stringify(m).slice(0, 160) + ', ' + (await open()) + ' on the ground');
    const o = await enter(A, 1);
    if (err(o) !== 'not_party_leader' || await open()) p.push('the leader\'s own second character, a member, started it: ' + JSON.stringify(o).slice(0, 160));
    if (!Number(await one(db, "select count(*) from public.hr_rejections where user_id = $1 and code = 'not_party_leader'", [B]))) p.push('the refusal was not journalled');
    const l = await enter(A, 0);
    if (err(l) !== 'ok' || (await open()) !== 1) p.push('the leader could not start: ' + JSON.stringify(l).slice(0, 160));
    const back = await enter(B, 0);
    if (err(back) !== 'ok' || (await open()) !== 2) p.push('a member could not go into the hunt the party is on: ' + JSON.stringify(back).slice(0, 160));
    return p;
  },

  'PF-KEEP': async (db) => {
    const { hunt } = await world(db);
    const p = [];
    /* a party of three: the leader's lost seat leaves two, so the party stays and the lead passes (one left alone closes: PF-ALONE) */
    await invite(db, A, 'Flow B');
    await invite(db, A, 'Flow C');
    await accept(db, B);
    await accept(db, C);
    const pid = await partyOf(db, A);
    await joined(db, A, '1 hour');
    await joined(db, B, '1 hour');
    await joined(db, C, '1 hour');
    await seen(db, A, '9 minutes');
    await db.query('select public.hr_hunt_party_sweep(200)');
    if (await partyOf(db, A) !== pid) p.push('a seat unseen for 9 minutes was dropped');
    await seen(db, A, '11 minutes');
    await db.query('select public.hr_hunt_party_sweep(200)');
    const lead = await one(db, 'select leader_user from public.hunt_parties where id = $1', [pid]);
    if (await partyOf(db, A) || await partyOf(db, B) !== pid || await partyOf(db, C) !== pid || lead !== B) p.push('the 11-minute sweep left A seated or the lead with ' + lead);
    /* A hunter keeps its seat however long unseen (it hunts on, server-side). */
    await seen(db, A, '0 seconds');
    await invite(db, B, 'Flow A');
    await accept(db, A);
    const s = await start(db, B, hunt);
    if (err(s) !== 'ok') return [...p, 'HARNESS: the start was refused: ' + JSON.stringify(s)];
    await seen(db, A, '1 hour');
    await joined(db, A, '1 hour');
    await db.query('select public.hr_hunt_party_sweep(200)');
    if (await partyOf(db, A) !== pid) p.push('the sweep dropped a hunter');
    await db.query("select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.instance_id = $1 and h.ended_at is null", [pid]);
    for (const u of [B, C]) { await seen(db, u, '1 hour'); await joined(db, u, '1 hour'); }
    await db.query('select public.hr_hunt_party_sweep(200)');
    if (!(await one(db, 'select closed_at from public.hunt_parties where id = $1', [pid]))) p.push('the last seats swept did not close the party');
    return p;
  },

  /* THE BROWSER CLOSED OVERNIGHT (1388-own-party-stays.sql): the hunt ends on the server, hours pass, the sweep runs every minute of them. */
  'PF-OWN-AWAY': async (db) => {
    const { hunt } = await world(db);
    const p = [];
    const sweep = () => db.query('select public.hr_hunt_party_sweep(200)');
    const closed = (id) => one(db, 'select closed_at from public.hunt_parties where id = $1', [id]);
    const away = async (uid, t) => { await seen(db, uid, t); await joined(db, uid, t); };
    if (err(await own(db, A, 0, 1)) !== 'ok') return ['HARNESS: the own invite was refused'];
    const pid = await partyOf(db, A);
    if (err(await start(db, A, hunt)) !== 'ok') return ['HARNESS: the start was refused'];
    await db.query("select public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.instance_id = $1 and h.ended_at is null", [pid]);
    await away(A, '9 hours');
    await sweep(); await sweep();
    if (await partyOf(db, A) !== pid || await partyOf(db, A, 1) !== pid) return ['a night away broke up a party of one account\'s heroes'];
    await seen(db, A, '0 seconds');
    await db.query("update public.hunt_sessions set entered_at = entered_at - interval '10 hours', ended_at = ended_at - interval '9 hours' where user_id = $1", [A]);
    await db.query('delete from public.hr_rate_counters');
    const again = await start(db, A, hunt);
    const out = (await db.query('select slot, instance_id from public.hunt_sessions where user_id = $1 and ended_at is null order by slot', [A])).rows;
    if (err(again) !== 'ok' || out.length !== 2 || out.some((h) => h.instance_id !== pid)) p.push('the morning\'s Start did not send them out as one party: ' + JSON.stringify([err(again), out]));
    await db.query("select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null", [A]);
    await away(A, '31 days');
    await sweep();
    if (!(await closed(pid))) p.push('an own party nobody came back to in 31 days still stands');
    /* A friend's party: B leads, A brings two. A goes away: B's seat is free of them in ten minutes and B is told; A's two stay together. */
    await seen(db, A, '0 seconds'); await seen(db, B, '0 seconds');
    await db.query('delete from public.hr_rate_counters');
    await invite(db, B, 'Flow A');
    await accept(db, A);
    const friends = await partyOf(db, B);
    const planned = await own(db, A, 0, 1);
    if (!friends || await partyOf(db, A) !== friends || await partyOf(db, A, 1) !== friends) return [...p, 'HARNESS: the friends\' party did not form: ' + JSON.stringify(planned)];
    await db.query('delete from public.party_notices');
    await away(A, '11 minutes');
    await sweep();
    const pair = await partyOf(db, A);
    if (pair === friends || await partyOf(db, A, 1) === friends) p.push('a friend\'s party still waits on seats unseen for 11 minutes');
    if (!pair || await partyOf(db, A, 1) !== pair) p.push('two heroes that lapsed out of a friend\'s party were split up: ' + JSON.stringify([pair, await partyOf(db, A, 1)]));
    const told = Number(await one(db, "select count(*)::int from public.party_notices where user_id = $1 and kind = 'dropped'", [B]));
    if (told !== 2) p.push(`the friend heard of ${told} lost seats, not 2`);
    if (Number(await one(db, 'select count(*)::int from public.party_notices where user_id = $1', [A]))) p.push('the heroes that went were told of each other');
    return p;
  },

  /* TWO FRIENDS THE NEXT DAY (1587-friends-stay-grouped.sql; play report 2026-12-22): both close the game for the night; the party stands in the
     morning, the one who is back first leads it and starts, the other walks in. */
  'PF-FRIENDS-STAY': async (db) => {
    const { hunt } = await world(db);
    const p = [];
    const sweep = () => db.query('select public.hr_hunt_party_sweep(200)');
    const away = async (uid, t) => { await seen(db, uid, t); await joined(db, uid, t); };
    const lead = (id) => one(db, 'select leader_user from public.hunt_parties where id = $1', [id]);
    await db.query('insert into public.friend_links (user_lo, user_hi) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid))', [A, B]);
    await invite(db, A, 'Flow B'); await invite(db, A, 'Flow C');
    await accept(db, B); await accept(db, C);
    const pid = await partyOf(db, A);
    if (!pid || await partyOf(db, B) !== pid || await partyOf(db, C) !== pid) return ['HARNESS: the three did not form a party'];
    for (const u of [A, B, C]) await away(u, '9 hours');
    await sweep(); await sweep();
    if (await partyOf(db, A) !== pid || await partyOf(db, B) !== pid) return ['a night away broke up two friends'];
    if (await partyOf(db, C)) p.push('a stranger\'s seat is kept overnight');
    const mb = (await one(db, 'select public.hr_hunt_party_view($1, 0)', [A])).members.find((m) => m.name === 'Flow B');
    if (!(mb && mb.seat_ms > 38 * 3600000 && mb.seat_ms <= 39 * 3600000)) p.push('the friend\'s seat says it is kept ' + (mb && mb.seat_ms) + ' ms, want 39 hours');
    /* a stranger who is here never leads a party whose leader is away (Security review 2026-12-22 of S-189) */
    await seen(db, A, '0 seconds');
    await db.query('delete from public.hr_rate_counters');
    await invite(db, A, 'Flow C'); await accept(db, C);
    if (await partyOf(db, C) !== pid) return ['HARNESS: the stranger did not come back in'];
    await away(A, '9 hours');
    await sweep();
    if (await lead(pid) !== A) p.push('a stranger leads a party whose leader is away');
    /* B is back, A is not: B leads and is told; B starts, A stays seated in town */
    await seen(db, B, '0 seconds');
    await sweep();
    if (await lead(pid) !== B) p.push('the friend who is back waits on a leader who is not here');
    if (Number(await one(db, "select count(*)::int from public.party_notices where user_id = $1 and kind = 'lead'", [B])) !== 1) p.push('the new leader was not told once');
    const heard = (await db.query("select user_id from public.party_notices where kind = 'led' order by user_id")).rows.map((n) => n.user_id);
    if (JSON.stringify(heard) !== JSON.stringify([A, C].sort())) p.push('who leads now was told to ' + heard.length + ' of the two other seats');
    await leave(db, C);
    await db.query("update public.party_notices set at = now() - interval '9 hours' where kind = 'led'");
    if (!(await one(db, 'select public.hr_state_of($1, 0)', [A])).party_notices.some((n) => n.kind === 'led')) p.push('the old leader, back in the morning, does not read who leads');
    await db.query('delete from public.hr_rate_counters');
    const s = await start(db, B, hunt);
    if (err(s) !== 'ok' || s.entered !== 1 || await partyOf(db, A) !== pid) p.push('the friend who is back could not start: ' + JSON.stringify(s).slice(0, 200));
    /* A comes back mid-hunt and walks in; a hunting party keeps its leader */
    await seen(db, A, '0 seconds');
    const back = await as(db, A, 'select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [hunt, '[]', idem()]);
    if (err(back) !== 'ok' || Number(await one(db, 'select count(*)::int from public.hunt_sessions where instance_id = $1 and ended_at is null', [pid])) !== 2) p.push('the other friend could not walk in: ' + JSON.stringify(back).slice(0, 160));
    await away(B, '1 hour');
    await sweep();
    if (await lead(pid) !== B) p.push('the lead passed in the middle of a hunt');
    await db.query("select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.instance_id = $1 and h.ended_at is null", [pid]);
    /* nine minutes away costs nobody the lead; two days end it */
    await away(B, '9 minutes');
    await sweep();
    if (await lead(pid) !== B) p.push('nine minutes away cost the leader the lead');
    for (const u of [A, B]) await away(u, '49 hours');
    await sweep();
    if (await partyOf(db, A) || await partyOf(db, B)) p.push('two friends nobody saw for 49 hours are still a party');
    return p;
  },

  /* A FALLEN HERO'S WAY BACK, THE BROWSER CLOSED (Tyler 2026-12-19, src/session/party-home.js backToParty): it dies, its seat goes, it hunts
     alone. One press plans it in beside its party mate, brings it home, seats it and walks it into the party's running hunt. */
  'PF-FALLEN': async (db) => {
    const { hunt } = await world(db);
    const p = [];
    if (err(await own(db, A, 0, 1)) !== 'ok') return ['HARNESS: the own invite was refused'];
    const pid = await partyOf(db, A);
    if (err(await start(db, A, hunt)) !== 'ok') return ['HARNESS: the start was refused'];
    const open = async () => (await db.query('select id, instance_id from public.hunt_sessions where user_id = $1 and slot = 1 and ended_at is null', [A])).rows[0];
    const enter = () => as(db, A, 'select public.hr_hunt_enter(1, $1, $2::jsonb, 0, null, $3::uuid)', [hunt, '[]', idem()]);
    const home = async (why) => {
      await db.query('select public.hr_hunt_close($1::uuid, $2, now(), true)', [(await open()).id, why]);
      await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = 1", [A]);
    };
    await home('died');
    /* (an own seat is not swept since 1388: it is out by Leave, as it would be from a party of friends by the ten minutes) */
    await leave(db, A, 1);
    if (await partyOf(db, A, 1) || await partyOf(db, A) !== pid) return ['HARNESS: the leave left the fallen hero seated, or took the hunter'];
    if (err(await enter()) !== 'ok' || (await open()).instance_id === pid) return ['HARNESS: the fallen hero did not go out alone'];
    await db.query('delete from public.hr_rate_counters');
    const planned = await own(db, A, 0, 1);
    if (err(planned) !== 'ok' || planned.pending !== true) p.push('a fallen hero out alone was not planned in: ' + JSON.stringify(planned));
    await home('left');
    if (err(await own(db, A, 0, 1)) !== 'ok' || await partyOf(db, A, 1) !== pid) p.push('home, it did not take its seat beside the running hunt');
    const back = await enter();
    const now = await open();
    if (err(back) !== 'ok' || !now || now.instance_id !== pid) p.push('it did not walk into the party\'s hunt: ' + JSON.stringify(back && (back.error || now)));
    return p;
  },

  'PF-IDEM': async (chainDb) => {
    /* Idempotence is a property of the files over the state THEY produced (hunt-sessions-db C1, the same move):
       a later file may restate a body these write (2026-10-28-hunt-enter-after-stamina.sql restates
       hr_hunt_enter_for), and a chain-END re-apply of these would correctly put their own body back. So the
       chain is booted to TOWN, the last of these, and STAM (which restates hr_hunt_enter_for between them) re-applies in its place. */
    void chainDb;
    const { db } = await bootReplay({ upTo: TOWN });
    const snap = async () => JSON.stringify([await inventory(db),
      (await db.query(`select p.oid::regprocedure::text f, md5(p.prosrc) h, coalesce(p.proacl::text, '') a from pg_proc p
                       where p.pronamespace = 'public'::regnamespace order by 1`)).rows,
      (await db.query('select proname, identity_args, grantee, note from public.hr_client_rpc_baseline order by 1, 2, 3')).rows]);
    const before = await snap();
    /* Both files, in their order: the security file restates bodies the flow file also writes. */
    for (const f of [FILE, SEC, STAM, INV, TOWN]) {
      try { await db.exec(SRC(f)); } catch (e) { return ['the second apply of ' + f + ' RAISED: ' + String(e.message).split('\n')[0]]; }
    }
    const same = before === await snap();
    await db.close?.();
    return same ? [] : ['a second apply moved the schema, a body, an ACL or a baseline row'];
  },

  'PF-BLOCK': async (db) => {
    const p = [];
    await world(db);
    await invite(db, A, 'Flow C');
    await accept(db, C);
    if (err(await invite(db, A, 'Flow B')) !== 'ok') p.push('HARNESS: the invite before the block was refused');
    await db.query('insert into public.chat_blocks (blocker_id, blocked_id) values ($1, $2)', [C, B]);   // a MEMBER blocks B
    if (err(await invite(db, A, 'Flow B')) !== 'unavailable') p.push('an invite across a member’s block was not refused');
    if (err(await accept(db, B)) !== 'unavailable' || await partyOf(db, B)) p.push('an accept across a member’s block seated B');
    await db.query('delete from public.chat_blocks where blocker_id = $1', [C]);
    await db.query('insert into public.chat_blocks (blocker_id, blocked_id) values ($1, $2)', [B, A]);   // B blocks the INVITER
    if (err(await invite(db, A, 'Flow B')) !== 'unavailable') p.push('an invite to a player who blocked the inviter was not refused');
    return p;
  },

  /* A hero idle in town asks nothing, so another player's move reaches its open screen only as a nudge on its own topic
     (2027-02-11-party-nudge.sql): the invite (its toast), the leader's Start, a kick, its own accept (its other devices,
     1116-party-nudge-own.sql); never a hero closed in every client, never with frames off. */
  'PF-NUDGE': async (db) => {
    const { hunt } = await world(db);
    await pushProbe(db);
    await db.query('insert into public.character_presence (user_id, slot, seen_at) values ($1, 0, now()) on conflict (user_id, slot) do update set seen_at = now()', [B]);
    await db.query('delete from public.character_presence where user_id = $1', [C]);
    const nudges = (uid) => nudgesOn(db, uid);
    const out = [];
    if (err(await invite(db, A, 'Flow B')) !== 'ok') out.push('HARNESS: the invite was refused');
    if (await nudges(B) !== 1) out.push(`the invite sent B ${await nudges(B)} nudge(s), want 1 (its toast never shows)`);
    if (err(await invite(db, A, 'Flow C')) !== 'ok') out.push('HARNESS: the second invite was refused');
    if (await nudges(C) !== 0) out.push('a hero open in no client was nudged');
    if (await nudges(A) !== 0) out.push('a caller open in no client was nudged for its own invite');
    if (err(await accept(db, B)) !== 'ok') out.push('HARNESS: the accept was refused');
    if (await nudges(B) !== 2) out.push(`B's own accept sent its other devices ${await nudges(B) - 1} nudge(s), want 1`);
    const before = await nudges(B);
    await db.query('delete from public.hr_rate_counters');
    if (err(await start(db, A, hunt)) !== 'ok') out.push('HARNESS: the start was refused');
    if (!(await nudges(B) > before)) out.push('the leader\'s Start did not reach B (its screen shows town while its hero hunts)');
    const afterStart = await nudges(B);
    const seat = await one(db, 'select seat from public.hunt_party_members where user_id = $1', [B]);
    await db.query('delete from public.hr_rate_counters');
    if (err(await kick(db, A, seat)) !== 'ok') out.push('HARNESS: the kick was refused');
    if (await nudges(B) !== afterStart + 1) out.push('the kick did not reach the kicked hero');
    await db.exec('update public.hr_tick_config set frame_push = false where id');
    const off = await nudges(B);
    await db.query('delete from public.hr_rate_counters');
    if (err(await invite(db, A, 'Flow B')) !== 'ok') out.push('HARNESS: the invite with frames off was refused');
    if (await nudges(B) !== off) out.push('a nudge went out with frames off');
    return out;
  },

  /* qa 11-11 (2027-04-09-own-hunt-nudge.sql): a hunt started for an own hero from ANOTHER tab or a phone showed "In town,
     idle" here until the world tick's first 90 s flush, and one that ended sooner never showed. A hero idle in town asks
     nothing, so the hero's own topic must hear every open and close, whoever caused it: the tab that acted reads once more
     (coalesced), the account's other clients read for the first time. */
  'PF-OWN-NUDGE': async (db) => {
    const { hunt } = await world(db);
    await pushProbe(db);
    const present = (slot) => db.query('insert into public.character_presence (user_id, slot, seen_at) values ($1, $2, now()) on conflict (user_id, slot) do update set seen_at = now()', [A, slot]);
    await present(0); await present(1);
    const n = (slot) => nudgesOn(db, A, slot);
    const enter = (slot, key) => as(db, A, 'select public.hr_hunt_enter($1, $2, $3::jsonb, 0, null, $4::uuid)', [slot, hunt, '[]', key]);
    const closeOpen = (slot) => db.query("select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.slot = $2 and h.ended_at is null", [A, slot]);
    const idle = async () => {
      await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [A]);
      await db.query('delete from public.hr_rate_counters');
    };
    const out = [];
    /* A solo start from one session: its own hero's topic hears it once; the same key again opens and sends nothing. */
    const key = idem();
    const e = await enter(0, key);
    if (err(e) !== 'ok') return ['HARNESS: the solo enter answered ' + JSON.stringify(e).slice(0, 160)];
    if (await n(0) !== 1) out.push(`a solo start sent its own hero ${await n(0)} nudge(s), want 1 (the account's other tab shows town)`);
    await enter(0, key);
    if (await n(0) !== 1) out.push('a replayed start nudged again');
    /* A write that ends nothing sends nothing; the end reaches it, once; an ended session written again sends nothing. */
    await db.query("update public.hunt_sessions set leave_at = now() + interval '1 minute' where user_id = $1 and slot = 0 and ended_at is null", [A]);
    if (await n(0) !== 1) out.push('a session write that ended nothing nudged');
    await closeOpen(0);
    if (await n(0) !== 2) out.push(`the end sent its own hero ${await n(0) - 1} nudge(s), want 1 (a short hunt never shows on the other tab)`);
    await db.query('update public.hunt_sessions set ended_at = ended_at where user_id = $1 and slot = 0', [A]);
    if (await n(0) !== 2) out.push('an ended session written again nudged');
    /* ONE PUSH AN END (2027-04-10-own-hunt-nudge-once.sql): inside an instance settle (hr.frame_defer around its members, the
       world tick here: no requester) the commit point frames every hero hr_frame_wanted wants, so that close is not nudged too. */
    await idle();
    if (err(await enter(0, idem())) !== 'ok') out.push('HARNESS: the second solo enter was refused');
    if (await n(0) !== 3) out.push(`a second solo start sent its own hero ${await n(0) - 2} nudge(s), want 1`);
    await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('hr.frame_self', '', true), set_config('hr.frame_defer', 'instance', true)");
    await closeOpen(0);
    await db.query("select set_config('hr.frame_defer', '', true)");
    if (await n(0) !== 3) out.push('a close inside a settle nudged a hero its commit point frames: two pushes for one end');
    const was0 = await n(0);
    /* A hero open in no client (its last stamp past the 75 s window) hears nothing, open or close. */
    await db.query("update public.character_presence set seen_at = now() - interval '2 minutes' where user_id = $1 and slot = 1", [A]);
    await idle();
    if (err(await enter(1, idem())) !== 'ok') out.push('HARNESS: the second hero\'s enter was refused');
    await closeOpen(1);
    if (await n(1) !== 0) out.push('a hero open in no client was nudged');
    await present(1);
    /* The leader's Start reaches every own seat (the party's own nudges are PF-OWN-PARTY's). */
    await idle();
    if (err(await own(db, A, 0, 1)) !== 'ok') out.push('HARNESS: the own invite was refused');
    const s0 = await n(0), s1 = await n(1);
    if (err(await start(db, A, hunt)) !== 'ok') out.push('HARNESS: the start was refused');
    if (!(await n(0) > s0) || !(await n(1) > s1)) out.push(`the leader's Start sent its own seats ${await n(0) - s0}/${await n(1) - s1} nudge(s), want one each at least`);
    /* Frames off: silence, and the ends still land. */
    await db.exec('update public.hr_tick_config set frame_push = false where id');
    const off0 = await n(0), off1 = await n(1);
    await closeOpen(0); await closeOpen(1);
    if (Number(await one(db, 'select count(*) from public.hunt_sessions where user_id = $1 and ended_at is null', [A])) !== 0) out.push('HARNESS: a session stayed open');
    if (await n(0) !== off0 || await n(1) !== off1) out.push('a nudge went out with frames off');
    return out;
  },
  /* QA pass 11 (1116-party-nudge-own.sql): the phone of the same player read the desk's party verbs only at its next read. Every client of a hero joins
     its one topic, so a nudge on it is the other device's read; the page that acted reads once more. A read sends nothing, so two devices never go round. */
  'PF-OWN-PARTY': async (db) => {
    const { hunt } = await world(db);
    await pushProbe(db);
    for (const slot of [0, 1]) await db.query('insert into public.character_presence (user_id, slot, seen_at) values ($1, $2, now()) on conflict (user_id, slot) do update set seen_at = now()', [A, slot]);
    const n = (slot) => nudgesOn(db, A, slot);
    const out = [];
    /* both own seats hear `what`, at least once each and at most once a row it wrote (never a burst the page's 400 ms cannot fold) */
    const hears = async (what, run, seats = [0, 1]) => {
      await db.query('delete from public.hr_rate_counters');
      const was = [await n(0), await n(1)], r = await run();
      if (err(r) !== 'ok') out.push('HARNESS: ' + what + ' answered ' + JSON.stringify(r).slice(0, 160));
      const d = [await n(0) - was[0], await n(1) - was[1]];
      for (const seat of [0, 1]) if (seats.includes(seat) ? !(d[seat] >= 1 && d[seat] <= 5) : d[seat] !== 0) out.push(`${what} sent the caller's own hero ${seat} ${d[seat]} nudge(s) (its other device shows the old party)`);
    };
    const silent = async (what, run) => { const was = await n(0) + await n(1); await run(); const d = await n(0) + await n(1) - was; if (d) out.push(what + ' nudged ' + d + ' time(s)'); };
    const key = idem();
    const inviteOwn = (k) => as(db, A, 'select public.hr_hunt_party_invite_own(0, 1, $1::uuid)', [k]);
    await hears('an own invite', () => inviteOwn(key));
    await silent('a replayed key', () => inviteOwn(key));
    await silent('a refusal', () => as(db, A, 'select public.hr_hunt_party_kick(0, 7, $1::uuid)', [idem()]));
    /* NO LOOP: the reads a nudged page makes, again and again */
    await silent('a read', async () => {
      for (let i = 0; i < 2; i++) for (const slot of [0, 1]) await as(db, A, 'select public.hr_load($1)', [slot]);
      await as(db, A, 'select public.hr_social_poll(0, $1::int[])', [[0, 1]]);
      await as(db, A, 'select public.hr_social_state(0)');
    });
    const rule = (on) => as(db, A, 'select public.hr_party_leave_together_set(0, $1, $2::uuid)', [on, idem()]);
    const now = (await one(db, 'select public.hr_state_of($1, 0)', [A])).party.leave_together;
    await hears('the party\'s rule', () => rule(!now), [1]);
    await hears('the leader\'s Start', () => start(db, A, hunt));
    await db.query("select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null", [A]);
    await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [A]);
    await hears('a disband', () => disband(db, A));
    await db.query("update public.character_presence set seen_at = now() - interval '2 minutes' where user_id = $1 and slot = 1", [A]);
    await hears('an own invite with the second hero closed', () => inviteOwn(idem()), [0]);
    await db.exec('update public.hr_tick_config set frame_push = false where id');
    await silent('a disband with frames off', () => disband(db, A));
    for (const role of ['anon', 'authenticated', 'service_role']) if (await one(db, "select has_function_privilege($1, 'public.hr_party_nudge(uuid,integer)', 'execute')", [role])) out.push(role + ' can call hr_party_nudge');
    return out;
  },
  'PF-KICK-HUNT': async (db) => {
    const { hunt } = await world(db);
    const p = await threeOf(db);
    const pid = await partyOf(db, A);
    if (err(await start(db, A, hunt)) !== 'ok') return [...p, 'HARNESS: the start was refused'];
    /* B's session minutes behind (no settle ran): the kick must schedule its leave, as B's own Leave would. */
    const sb = await one(db, 'select id from public.hunt_sessions where user_id = $1 and ended_at is null', [B]);
    await db.query(`update public.hunt_sessions set entered_at = now() - interval '7 minutes', hunt_from = now() - interval '6 minutes', settled_to = now() - interval '5 minutes',
                    next_swing_at = now() - interval '5 minutes' where id = $1`, [sb]);
    const seatOf = async (uid, slot) => Number(await one(db, 'select seat from public.hunt_party_members where user_id = $1 and slot = $2', [uid, slot]));
    const k = await kick(db, A, await seatOf(B, 0));
    const s = (await db.query('select leave_at, ended_at from public.hunt_sessions where id = $1', [sb])).rows[0];
    if (err(k) !== 'ok' || k.leaving !== true || (s.leave_at === null && s.ended_at === null)) p.push('a kicked hunter keeps hunting: ' + JSON.stringify([k, s]));
    if (await partyOf(db, B)) p.push('a kicked hunter keeps its seat');
    /* A/1 is still walking in (settled_to ahead): the kick pends at the one close, exactly as its own Leave would (hr_hunt_close_at,
       1191-leave-one-hero.sql: the exit window, never before a settled step), never at once. */
    const s1 = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 1 and ended_at is null', [A]);
    await kick(db, A, await seatOf(A, 1));
    /* ON THE HUNT CLOCK (lane/us-clock-class): hunt_sessions keeps whole milliseconds (hr_hunt_clock_ms cuts leave_at as it is
       written), so the stored leave is the close cut to its millisecond; one transaction, so now() is the kick's */
    const w = (await db.query(`select ended_at, leave_at, leave_at = date_trunc('milliseconds', public.hr_hunt_close_at(id)) as at_close,
                                      settled_to::text as settled_to, now()::text as now, public.hr_hunt_close_at(id)::text as close
                                 from public.hunt_sessions where id = $1`, [s1])).rows[0];
    if (w.ended_at !== null || w.at_close !== true) p.push('a kicked walking hunter did not pend at the close its own Leave lands at: ' + JSON.stringify(w));
    if (await partyOf(db, A, 1)) p.push('a kicked walking hunter keeps its seat');
    if (await one(db, 'select count(*)::int from public.hunt_sessions where instance_id = $1 and ended_at is null and leave_at is null', [pid]) !== 1) {
      p.push('the instance still holds a kicked hunter with no leave scheduled');
    }
    return p;
  },

  /* #60 (P1, live 10-29): a party's instance IS its party id, reused for every hunt it starts; the restart never cleared
     the density frozen on it (nor its strikes), so a party played its FIRST hunt's pick on every later hunt and ground.
     The real Start, twice (2027-02-10-party-instance-reset.sql): the party hunts; the hunt ends with a density and strikes
     left on the instance; the leader starts again: the instance, and what the engine reads for every member, hold the
     server's density (0 since the tier pick retired, 1072-retire-tier-chain.sql) and no strikes. */
  'PF-RESTART': async (db) => {
    const { hunt } = await world(db);
    const p = await threeOf(db);
    const pid = await partyOf(db, A);
    const inst = async () => (await db.query('select density, refusals, hunt_id from public.hunt_instances where id = $1', [pid])).rows[0];
    const played = async () => {
      const r = await one(db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [A]);
      return ((r && r.members) || []).map((m) => m.session && m.session.options && m.session.options.density);
    };
    if (err(await start(db, A, hunt)) !== 'ok') return [...p, 'HARNESS: the first start was refused'];
    const first = await inst();
    if (!first || first.density !== 0) p.push(`the first hunt froze density ${first && first.density}, the server's is 0`);
    /* the hunt ends with a density and a refused window's strikes left on the instance (a first hunt's leftovers); every seat's hunt closes */
    await db.query('update public.hunt_instances set density = 3, refusals = 4 where id = $1', [pid]);
    for (const { id } of (await db.query('select id from public.hunt_sessions where instance_id = $1 and ended_at is null', [pid])).rows) {
      await db.query(`select public.hr_hunt_close($1::uuid, 'left', now(), true)`, [id]);
    }
    await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = any ($1::uuid[])", [U]);
    await db.query('delete from public.hr_rate_counters');
    const s = await start(db, A, hunt);
    if (err(s) !== 'ok' || s.entered !== 3) return [...p, 'HARNESS: the restart did not walk all three in: ' + JSON.stringify(s)];
    const again = await inst();
    if (again.density !== 0) p.push(`the restarted hunt plays density ${again.density}, the server's is 0 (the first hunt's 3 kept)`);
    if (again.refusals !== 0) p.push(`the restarted hunt inherited ${again.refusals} strikes from the last one`);
    const eng = await played();
    if (eng.length !== 3 || eng.some((d) => d !== 0)) p.push(`the engine reads density ${JSON.stringify(eng)} for the members, want 0 each`);
    /* ...AND THE RISK THE LAST HUNT FROZE (QA pass 12, P1: after any Danger ground a party's call was a 409 until it was remade; 1117-boss-room-risk.sql
       hr_danger_freeze): the same instance restarted from a Danger ground into a called room and back. Each start opens, on its own Risk alone. */
    const on = await one(db, 'select g.hunt_id from public.hr_danger_grounds g join public.hr_hunts h using (hunt_id) order by h.band_min, g.hunt_id limit 1');
    const called = (await db.query('select call_id, hunt_id, boss_id, wins from public.hr_boss_calls order by boss_level, call_id limit 1')).rows[0];
    const def = await one(db, 'select default_risk from public.hr_danger_rules where id');
    for (const [uid, slot] of [[A, 0], [A, 1], [B, 0]]) {
      await db.query(`insert into public.player_progress (user_id, slot, kind, key, period_key, value, updated_at) values ($1, $2, 'stat', 'ev:kill_monster:' || $3::text, '', $4, now())
        on conflict (user_id, slot, kind, key, period_key) do update set value = excluded.value`, [uid, slot, called.boss_id, called.wins]);
    }
    for (const [n, step] of ['ground', 'room', 'ground', 'room', 'room', 'ground'].entries()) {
      for (const { id } of (await db.query('select id from public.hunt_sessions where instance_id = $1 and ended_at is null', [pid])).rows) {
        await db.query(`select public.hr_hunt_close($1::uuid, 'left', now(), true)`, [id]);
      }
      await db.query("update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 36000000, stamina_at = now() where user_id = any ($1::uuid[])", [U]);
      await db.query('delete from public.hr_rate_counters');
      let ans;
      await db.query('savepoint pf_restart');   // the arm is one transaction: a raised check is this start's answer, not the harness's end
      try { ans = step === 'ground' ? await start(db, A, on) : await as(db, A, 'select public.hr_boss_call(0, $1, 1, 0, $2::uuid)', [called.call_id, idem()]); } catch (e) { ans = { ok: false, error: String(e.message).split('\n')[0] }; await db.query('rollback to savepoint pf_restart'); }
      const at = (await db.query('select hunt_id, risk, room_risk from public.hunt_instances where id = $1', [pid])).rows[0];
      const want = step === 'ground' ? { hunt_id: on, risk: def, room_risk: null } : { hunt_id: called.hunt_id, risk: null, room_risk: def };
      if (err(ans) !== 'ok' || ans.entered !== 3 || JSON.stringify(at) !== JSON.stringify(want)) p.push(`the restart ${n + 1}, a ${step}, answered ${JSON.stringify(err(ans))}, the instance reads ${JSON.stringify(at)}, want ${JSON.stringify(want)}`);
    }
    return p;
  },

  /* LIVE v0.2.11: right-clicking an unnamed player ("Adventurer") offered no Invite to party. The target is
     built the way the game builds it: hr_town_view's REAL answer on this chain -> walkerOf -> the town scene's
     ref.player -> worldTargetOf -> the one menu; its press goes through the real party-intents to the real RPC. */
  'PF-MENU': async (db) => {
    const p = [];
    await world(db);
    await db.query("update public.profiles set display_name = null where id = $1", [B]);
    await db.query("update public.hr_flags set enabled = true where key = 'town_presence'");
    /* B stands in the Common (its keepalive: the server stands it on its stand, 2027-01-28-town-stands.sql) and A reads the town */
    await as(db, B, "select public.hr_town_here(array[0], 'town_common')");
    const walkers = await as(db, A, "select public.hr_town_view(0, 'town_common', null, null, null, null, null)");
    const raw = (walkers && walkers.walkers || []).find((w) => w.id === B);
    if (!raw) return ['HARNESS: hr_town_view did not list B: ' + JSON.stringify(walkers).slice(0, 200)];
    const w = CLIENT.TP.walkerOf(raw);
    const target = CLIENT.MP.worldTargetOf({ hits: [{ id: 'walker', ref: { player: { id: w.id, name: w.name, slot: w.slot } } }] });
    let state = await one(db, 'select public.hr_state_of($1, 0)', [A]);
    const cs = { slot: 0, status: 'ready', read: (k) => (state ? state[k] : undefined), load: async () => { state = await one(db, 'select public.hr_state_of($1, 0)', [A]); },
      inviteByName: async () => ({ ok: false, error: 'by_name' }) };
    const server = { rpc: async (name, args) => {
      const keys = Object.keys(args);
      const body = await as(db, A, `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')})`, keys.map((k) => args[k]));
      return { ok: true, status: 200, body };
    } };
    const ctx = { account: { userId: A, server, social: null, characters: () => [cs], character: () => cs }, character: cs, peers: () => [cs] };
    const entries = () => CLIENT.CM.entriesFor(target, CLIENT.MP.menuProvidersOf(ctx));
    const e = entries().find((x) => x.id === 'party-invite');
    if (target.name !== 'Adventurer' || !e || e.off) return [...p, 'the unnamed town peer ' + JSON.stringify(target) + ' gets ' + JSON.stringify(entries().map((x) => x.id))];
    const said = await e.run(target, {});
    if (!(await partyOf(db, A)) || Number(await one(db, 'select count(*) from public.hunt_party_invites where to_user = $1', [B])) !== 1) {
      p.push('the menu press did not invite B: ' + JSON.stringify(said));
    }
    /* Hidden across a block; "Party full" and off when the party has no seat. */
    await db.query('insert into public.chat_blocks (blocker_id, blocked_id) values ($1, $2)', [B, A]);
    const blocks = { has: (id) => id === B };
    ctx.account.social = { blocks, menuProviders: () => ({}), isSelf: () => false };
    if (entries().some((x) => x.id === 'party-invite')) p.push('Invite to party shows across a block');
    ctx.account.social = null;
    await db.query('delete from public.chat_blocks where blocker_id = $1', [B]);
    await db.query('update public.hunt_parties set max_size = 1 where id = $1', [await partyOf(db, A)]);
    await cs.load();
    const full = entries().find((x) => x.id === 'party-invite');
    if (!full || !full.off || full.label !== 'Party Full') p.push('a full party shows ' + JSON.stringify(full));
    return p;
  },

  /* LIVE v0.2.11 "busy in town": a member at town work does not hold the start back; its activity yields. The town run the bench cut
     keeps is the Great Hearth's fuel run (09-crafting.md 4.17: no gather activity survives). The fuel runs left with the old Inner
     Flame skill (lane/cloud-retire-flame-skill): the artisan pointer is inert machinery until its own retirement, so the fixture rows
     are planted here (tests/_fuel-runs.mjs). */
  'PF-TOWN': async (db) => {
    await plantFuelRuns(db);
    const { hunt } = await world(db);
    const p = [];
    await invite(db, A, 'Flow B');
    await accept(db, B);
    const g = await one(db, "select activity_id from public.hr_activities where kind = 'artisan' and activity_id like 'fuel\\_%' order by req_lv nulls first, activity_id limit 1");
    if (!g) return ['HARNESS: no Great Hearth fuel run in hr_activities'];
    await db.query("update public.player_state set active_kind = 'artisan', active_id = $2, active_since = now() where user_id = $1 and slot = 0", [B, g]);
    const st = await start(db, A, hunt);
    if (err(st) !== 'ok' || st.entered !== 2) p.push('a member at the hearth held the start back: ' + JSON.stringify(st));
    if (!(await one(db, "select count(*)::int from public.player_ledger where user_id = $1 and intent = 'activity_yield'", [B]))) p.push('the yield was not journalled');
    return p;
  },

  /* THE ROLE IS WHAT IS WORN NOW (blind panel 2026-11-01): a seat's weapon was photographed at the join. */
  'PF-ROLE': async (db) => {
    const p = [];
    await world(db);
    await invite(db, A, 'Flow B');
    await accept(db, B);
    const pid = await partyOf(db, A);
    const seen = async (reader, name) => {
      const v = await one(db, 'select public.hr_state_of($1, 0)', [reader]);
      return ((v.party || {}).members || []).find((m) => m.name === name) || {};
    };
    if ((await seen(A, 'Flow B')).weapon !== await one(db, 'select public.hr_hunt_weapon_of($1, 0)', [B])) p.push('the seat did not start on what it wears');
    const wear = (uid, slot, item) => db.query(`insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3)
                                                on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id`, [uid, slot, item]);
    /* B swaps to a bow after joining: every reader moves, with no re-forming. */
    await db.query("delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = 'shield'", [B]);
    await wear(B, 'weapon', 'practice_bow');
    if (await one(db, 'select public.hr_hunt_weapon_of($1, 0)', [B]) !== 'ranged') p.push('HARNESS: the bow plays ' + await one(db, 'select public.hr_hunt_weapon_of($1, 0)', [B]));
    if ((await seen(A, 'Flow B')).weapon !== 'ranged') p.push('the leader\'s view of B after a swap to a bow reads ' + JSON.stringify((await seen(A, 'Flow B')).weapon));
    if ((await seen(B, 'Flow B')).weapon !== 'ranged') p.push('B\'s own view after the swap reads ' + JSON.stringify((await seen(B, 'Flow B')).weapon));
    /* Nothing can read a photograph again. */
    if (await one(db, "select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'hunt_party_members' and column_name = 'weapon_type'")) p.push('hunt_party_members.weapon_type survives');
    /* A swap reaches the seat-mate's open client, a town read nobody asks for otherwise; a ring or a same-item write sends nothing. */
    await db.exec(`create schema if not exists realtime;
      create table if not exists realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
        event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
      create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
        'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
      update public.hr_tick_config set frame_push = true where id;`);
    await db.query('insert into public.character_presence (user_id, slot, seen_at) values ($1, 0, now()) on conflict (user_id, slot) do update set seen_at = now()', [A]);
    const nudges = () => one(db, `select count(*)::int from realtime.messages where topic = public.hr_frame_topic($1, 0) and event = 'frame' and payload = '{"t":"nudge"}'::jsonb`, [A]);
    const n0 = await nudges();
    await wear(B, 'weapon', 'practice_staff');
    if (await nudges() !== n0 + 1) p.push('a swap of weapon sent the seat-mate ' + (await nudges() - n0) + ' nudge(s)');
    await wear(B, 'weapon', 'practice_staff');
    if (await nudges() !== n0 + 1) p.push('re-writing the same weapon nudged the seat-mate');
    await wear(B, 'helmet', 'bronze_helm');
    if (await nudges() !== n0 + 1) p.push('a helmet nudged the seat-mate: no role key reads it');
    return p;
  },

  /* A CROSSING INVITE: sending an invite makes a party of one, so two friends inviting each other were both "already in a party". */
  'PF-CROSS': async (db) => {
    const p = [];
    await world(db);
    await invite(db, A, 'Flow B');
    const pa = await partyOf(db, A);
    await invite(db, B, 'Flow A');
    const pb = await partyOf(db, B);
    const r = await accept(db, A);
    if (err(r) !== 'ok' || await partyOf(db, A) !== pb) p.push('A\'s Join on the crossing invite answered ' + JSON.stringify(r).slice(0, 200));
    if (!(await one(db, 'select closed_at from public.hunt_parties where id = $1', [pa]))) p.push('A\'s party of one stayed open');
    if (Number(await one(db, 'select count(*) from public.hunt_party_invites where party_id = $1', [pa])) !== 0) p.push('the given-up party\'s invite survives');
    const inv = await one(db, "select public.hr_state_of($1, 0)->'party_invites'", [B]);
    if (inv.length) p.push('B still sees an invite into the party that is gone: ' + JSON.stringify(inv));
    /* With anyone else in it the party is kept, and the code is the one whose words say what to press. */
    await invite(db, C, 'Flow A');
    const again = await accept(db, A);
    if (err(again) !== 'already_in_party' || await partyOf(db, A) !== pb) p.push('a hero with company answered ' + JSON.stringify(again).slice(0, 200));
    return p;
  },

  'PF-FRIEND-SEAT': async (db) => {
    const p = [];
    const { hunt } = await world(db);
    const plan = () => one(db, 'select party_with from public.hero_plans where user_id = $1 and slot = 0', [A]);
    const home = (uid, slot) => db.query("select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.slot = $2 and h.ended_at is null", [uid, slot])
      .then(() => db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = $2", [uid, slot]));
    /* A's first hero sits in B's party and hunts with it; A's second invites it */
    await invite(db, B, 'Flow A'); await accept(db, A);
    const pb = await partyOf(db, B);
    const s = await start(db, B, hunt);
    if (err(s) !== 'ok' || await partyOf(db, A) !== pb) throw new Error('HARNESS: the friend\'s Start: ' + JSON.stringify(s).slice(0, 200));
    const out = await own(db, A, 1, 0);
    if (err(out) !== 'already_in_party' || await plan() != null) p.push('an own invite to a hero hunting in a friend\'s party answered ' + JSON.stringify([err(out), out.pending, await plan()]));
    /* the plan came first: the hero hunts alone, is planned beside A/1, comes home and joins the friend */
    await home(A, 0); await home(B, 0); await leave(db, A); await db.query('delete from public.hr_rate_counters');
    await db.query('update public.hero_plans set party_with = null where user_id = $1', [A]);
    const e = await as(db, A, 'select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [hunt, '[]', idem()]);
    const q = await own(db, A, 1, 0);
    if (err(e) !== 'ok' || err(q) !== 'ok' || q.pending !== true || await plan() !== 1) throw new Error('HARNESS: the plan: ' + JSON.stringify([err(e), q, await plan()]).slice(0, 300));
    await home(A, 0);
    await invite(db, B, 'Flow A');
    const j = await accept(db, A), pj = await partyOf(db, B);
    if (err(j) !== 'ok' || await partyOf(db, A) !== pj) throw new Error('HARNESS: the Join: ' + JSON.stringify(j).slice(0, 200));
    const go = await as(db, A, 'select public.hr_hunt_party_start(1, $1, $2::uuid)', [hunt, idem()]);
    if (err(go) !== 'ok') p.push('the other own hero\'s Start answered ' + JSON.stringify(go).slice(0, 200));
    if (await partyOf(db, A) !== pj) p.push('the Start took the hero out of the friend\'s party');
    if (await plan() != null) p.push('the older plan stands after the hero joined the friend');
    return p;
  },

  /* THE SILENCES: a refusal, a removal, a closed party, a leaver and a lost seat each reach the other account, once, by name. */
  'PF-NOTICE': async (db) => {
    const p = [];
    await world(db);
    const notes = async (uid, slot = 0) => (await one(db, 'select public.hr_state_of($1, $2)', [uid, slot])).party_notices;
    const has = (list, kind, who) => list.some((n) => n.kind === kind && n.who === who);
    /* DECLINED: the inviter hears; the decliner does not; a stranger cannot read it. */
    await invite(db, A, 'Flow B');
    const inv = await one(db, "select public.hr_state_of($1, 0)->'party_invites'", [B]);
    const d = await as(db, B, 'select public.hr_hunt_party_decline(0, $1::uuid, $2::uuid)', [inv[0].id, idem()]);
    if (err(d) !== 'ok') p.push('the decline answered ' + JSON.stringify(d));
    if (!has(await notes(A), 'declined', 'Flow B')) p.push('the inviter reads ' + JSON.stringify(await notes(A)));
    /* The inviter stands idle in town: nothing but a nudge makes its open client read. */
    await db.exec(`create schema if not exists realtime;
      create table if not exists realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
        event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
      create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
        'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
      update public.hr_tick_config set frame_push = true where id;`);
    await db.query('insert into public.character_presence (user_id, slot, seen_at) values ($1, 0, now()) on conflict (user_id, slot) do update set seen_at = now()', [A]);
    const nudged = () => one(db, `select count(*)::int from realtime.messages where topic = public.hr_frame_topic($1, 0) and event = 'frame' and payload = '{"t":"nudge"}'::jsonb`, [A]);
    const n0 = await nudged();
    await invite(db, A, 'Flow B');
    const inv2 = await one(db, "select public.hr_state_of($1, 0)->'party_invites'", [B]);
    await as(db, B, 'select public.hr_hunt_party_decline(0, $1::uuid, $2::uuid)', [inv2[0].id, idem()]);
    if (await nudged() !== n0 + 1) p.push('a decline sent the idle inviter ' + (await nudged() - n0) + ' nudge(s)');
    if ((await notes(B)).length) p.push('the decliner got a notice');
    if (await one(db, "select has_table_privilege('authenticated', 'public.party_notices', 'select') or has_table_privilege('anon', 'public.party_notices', 'select')")) p.push('a client can read party_notices');
    /* LEFT: B joins and leaves; A hears. REMOVED: B joins and is removed; B hears. */
    await invite(db, A, 'Flow B');
    await accept(db, B);
    await leave(db, B);
    if (!has(await notes(A), 'left', 'Flow B')) p.push('the seat left behind reads ' + JSON.stringify(await notes(A)));
    await invite(db, A, 'Flow B');
    await accept(db, B);
    const seat = Number(await one(db, 'select seat from public.hunt_party_members where user_id = $1', [B]));
    await kick(db, A, seat);
    if (!has(await notes(B), 'removed', 'Flow A')) p.push('the removed hero reads ' + JSON.stringify(await notes(B)));
    /* DISBANDED: every other seat hears; the leader's own account is told nothing of its own move. */
    await invite(db, A, 'Flow B');
    await accept(db, B);
    await own(db, A, 0, 1);
    await disband(db, A);
    if (!has(await notes(B), 'disbanded', 'Flow A')) p.push('a seat of the closed party reads ' + JSON.stringify(await notes(B)));
    if ((await notes(A, 1)).some((n) => n.kind === 'disbanded')) p.push('the leader\'s own second hero was told of its own account\'s move');
    /* DROPPED: the sweep tells the seats left. */
    await invite(db, A, 'Flow B');
    await accept(db, B);
    await seen(db, B, '11 minutes');
    await joined(db, B, '11 minutes');
    await db.query('select public.hr_hunt_party_sweep(50)');
    if (!has(await notes(A), 'dropped', 'Flow B')) p.push('the sweep told nobody: ' + JSON.stringify(await notes(A)));
    /* THE HOUR AND THE CAP: an old notice leaves the section; a hero holds 16 rows however many it is sent. */
    await db.query("update public.party_notices set at = now() - interval '2 hours' where user_id = $1 and kind = 'declined'", [A]);
    if (has(await notes(A), 'declined', 'Flow B')) p.push('a notice two hours old is still shown');
    for (let i = 0; i < 40; i++) await db.query("select public.hr_party_notice($1, 0, 'left', $2, 0)", [A, B]);
    const held = Number(await one(db, 'select count(*) from public.party_notices where user_id = $1 and slot = 0', [A]));
    if (held > 16) p.push('a hero holds ' + held + ' notices');
    if ((await notes(A)).length > 8) p.push('the section carries ' + (await notes(A)).length);
    return p;
  },

  /* THE LEADER'S PICK WARNS FIRST: nothing refused, nothing started; only the seats under the floor hear. */
  'PF-WARN': async (db) => {
    const p = [];
    await world(db);
    const low = await one(db, `select g.hunt_id from public.hr_hunt_grounds g join public.hr_hunts h using (hunt_id) where h.band_min > 1 order by h.band_min, g.hunt_id limit 1`);
    const floor = Number(await one(db, 'select band_min from public.hr_hunts where hunt_id = $1', [low]));
    const warn = (uid, hunt) => as(db, uid, 'select public.hr_hunt_party_warn(0, $1, $2::uuid)', [hunt, idem()]);
    if (err(await warn(A, low)) !== 'no_party') p.push('a hero with no party warned');
    await invite(db, A, 'Flow B');
    await accept(db, B);
    await own(db, A, 0, 1);
    if (err(await warn(B, low)) !== 'not_leader') p.push('a member warned');
    if (err(await warn(A, 'no_such_ground')) !== 'no_ground') p.push('a ground off the catalogue answered');
    /* B stands at the floor's own Level: not under. A/1 stands under, and is A's: named to the leader, no row for its own account. */
    const { charXpForLevel } = await client('src/core/xp.js');
    await db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 0', [B, charXpForLevel(floor)]);
    const at = await warn(A, low);
    if (err(at) !== 'ok' || at.floor !== floor) p.push('the leader was answered ' + JSON.stringify(at));
    if ((at.under || []).some((s) => s.name === 'Flow B')) p.push('a seat AT the floor was warned: ' + JSON.stringify(at.under));
    const before = await one(db, "select count(*)::int from public.party_notices where kind = 'ground_warn'");
    if (before !== 0) p.push('a seat at the floor or the leader\'s own hero got a notice');
    await db.query('update public.player_state set level_xp = 0 where user_id = $1 and slot = 0', [B]);
    const under = await warn(A, low);
    if (!(under.under || []).some((s) => s.name === 'Flow B' && s.level === 1)) p.push('the seat under the floor was not named: ' + JSON.stringify(under));
    const note = (await one(db, 'select public.hr_state_of($1, 0)', [B])).party_notices.find((n) => n.kind === 'ground_warn');
    if (!note || note.hunt !== low || note.who !== 'Flow A') p.push('the seat under the floor reads ' + JSON.stringify(note));
    /* It started nothing, refused nothing: the leader's Start still walks them in. */
    if (await one(db, 'select count(*)::int from public.hunt_sessions where instance_id = $1', [await partyOf(db, A)])) p.push('the warning opened a hunt');
    const st = await start(db, A, low);
    if (err(st) !== 'ok') p.push('after the warning the start answered ' + JSON.stringify(st).slice(0, 200));
    return p;
  },

  /* THE RISK IN THAT NOTICE (12-targets 12): the leader's, read on the server; only Bold can kill, so the member must be told which. */
  'PF-WARN-RISK': async (db) => {
    const p = [];
    await world(db);
    const floorOf = (hunt) => one(db, 'select band_min from public.hr_hunts where hunt_id = $1', [hunt]);
    const on = await one(db, `select g.hunt_id from public.hr_hunt_grounds g join public.hr_hunts h using (hunt_id) join public.hr_danger_grounds d on d.hunt_id = g.hunt_id
                              where h.band_min > 1 order by h.band_min, g.hunt_id limit 1`);
    /* (every plain ground with a floor is on the scale since the rooms hold their own Risk, 1117: the next one over, its scale row taken out for its one probe) */
    const off = await one(db, `select g.hunt_id from public.hr_hunt_grounds g join public.hr_hunts h using (hunt_id) join public.hr_danger_grounds d on d.hunt_id = g.hunt_id
                               where h.band_min > 1 and g.hunt_id <> $1 order by h.band_min, g.hunt_id limit 1`, [on]);
    const room = await one(db, 'select hunt_id from public.hr_boss_calls order by boss_level limit 1');
    const def = await one(db, 'select default_risk from public.hr_danger_rules where id');
    if (!on || !off || !def || !(await floorOf(on) > 1)) return ['HARNESS: a ground on the scale ' + on + ', one off it ' + off + ', the default ' + def];
    const risk = (uid, r) => as(db, uid, 'select public.hr_hunt_depth_limit_set(0, $1, $2::uuid)', [LIMIT[r], idem()]);
    const warn = (hunt) => as(db, A, 'select public.hr_hunt_party_warn(0, $1, $2::uuid)', [hunt, idem()]);
    /* B plans its own Depth Limit while alone; A's second hero plans nothing. In the party only A's plan is the party's. */
    if (err(await risk(B, 'steady')) !== 'ok') p.push('HARNESS: B set no Depth Limit of its own');
    await invite(db, A, 'Flow B');
    await accept(db, B);
    await own(db, A, 0, 1);
    if (err(await risk(B, 'bold')) !== 'not_leader') p.push('a member set the party\'s Depth Limit');
    const PS = await client('src/session/party-sections.js');
    const PW = await client('src/data/party-words.js');
    /* what B is told after one warning: the notice, and the words the real client reads out of B's real envelope */
    const told = async (hunt) => {
      await db.query('delete from public.party_notices where user_id = $1', [B]);
      await db.query('delete from public.hr_rate_counters');
      const r = await warn(hunt);
      if (err(r) !== 'ok' || !(r.under || []).some((s) => s.name === 'Flow B')) return { bad: 'the warning of ' + hunt + ' answered ' + JSON.stringify(r) };
      const body = await one(db, 'select public.hr_state_of($1, 0)', [B]);
      const n = body.party_notices.filter((x) => x.kind === 'ground_warn');
      if (n.length !== 1 || !('risk' in n[0])) return { bad: 'B reads ' + JSON.stringify(body.party_notices) };
      const seen = PS.noticesOf({ read: (k) => body[k] });
      return { risk: n[0].risk, words: PW.noticeWords(seen[0], { name: 'Flow B', ground: PS.huntName(hunt) }) };
    };
    const line = (r, hunt = on) => 'Flow A picked ' + PS.huntName(hunt) + (r === 'bold' ? ', past Depth 25 and above Flow B’s Level. Flow B can die there.' : ', above Flow B’s Level');
    const want = async (why, hunt, r) => {
      const t = await told(hunt);
      if (t.bad || t.risk !== r || t.words !== line(r, hunt)) p.push(why + ' tells B ' + JSON.stringify(t) + ', want ' + JSON.stringify([r, line(r, hunt)]));
    };
    /* a limit past the safe Depths and one inside them, and a leader who changes it after asking is heard again; then a plan of before the one Depth rule that
       named no stance, then no plan at all: the default */
    for (const r of ['bold', 'steady', 'bold']) {
      if (err(await risk(A, r)) !== 'ok') p.push('HARNESS: the leader\'s Depth Limit ' + LIMIT[r] + ' was refused');
      await want('a leader at Depth Limit ' + LIMIT[r], on, r);
    }
    /* at a ground whose Levels B has reached, B is told only past the safe Depths, where it can die */
    const easy = await one(db, `select g.hunt_id from public.hr_hunt_grounds g join public.hr_hunts h using (hunt_id) join public.hr_danger_grounds d on d.hunt_id = g.hunt_id
                                where h.band_min <= 1 order by g.hunt_id limit 1`);
    if (!easy) p.push('HARNESS: no ground on the scale opens at Level 1');
    for (const [r, n] of [['steady', 0], ['bold', 1]]) {
      if (err(await risk(A, r)) !== 'ok') p.push('HARNESS: the leader\'s Depth Limit ' + LIMIT[r] + ' was refused');
      await db.query('delete from public.party_notices where user_id = $1', [B]);
      await db.query('delete from public.hr_rate_counters');
      const a = await warn(easy), told1 = (await one(db, 'select public.hr_state_of($1, 0)', [B])).party_notices.filter((x) => x.kind === 'ground_warn');
      if (err(a) !== 'ok' || told1.length !== n || told1.some((x) => x.risk !== r)) p.push('a leader at Depth Limit ' + LIMIT[r] + ', at a ground of B\'s own Levels, tells B ' + JSON.stringify([told1, a]) + ', want ' + n);
    }
    const row = (await db.query('delete from public.hr_danger_grounds where hunt_id = $1 returning *', [off])).rows[0];
    await want('a leader on bold, at a ground off the scale,', off, null);
    await db.query('insert into public.hr_danger_grounds (' + Object.keys(row).join(', ') + ') values (' + Object.keys(row).map((_, i) => '$' + (i + 1)).join(', ') + ')', Object.values(row));
    await oldPlan(db, 'update public.hero_plans set risk = null where user_id = $1 and slot = 0', [A]);
    await want('a leader who named no stance', on, def);
    await db.query('delete from public.hero_plans where user_id = $1 and slot = 0', [A]);
    await want('a leader with no plan', on, def);
    await oldPlan(db, "insert into public.hero_plans (user_id, slot, risk) values ($1, 0, 'no_such_stance')", [A]);
    await want('a stance the catalogue does not hold', on, null);
    /* A BOSS ROOM (3691-boss-no-risk.sql): nobody can die there, so B is told of none, whatever its Level, over an old Bold pick and a deep Depth Limit */
    await db.query(`insert into public.hero_plans (user_id, slot, depth_limit, room_risk) values ($1, 0, 100, jsonb_build_object($2::text, 'bold'))
      on conflict (user_id, slot) do update set depth_limit = 100, room_risk = excluded.room_risk`, [A, room]);
    await db.query('delete from public.party_notices where user_id = $1', [B]);
    await db.query('delete from public.hr_rate_counters');
    { const a = await warn(room), n = (await one(db, 'select public.hr_state_of($1, 0)', [B])).party_notices.filter((x) => x.kind === 'ground_warn');
      if (err(a) !== 'ok' || n.length) p.push('a boss room tells B ' + JSON.stringify([n, a])); }
    /* a replayed key tells nobody twice, though the Risk moved between */
    await risk(A, 'bold');
    await db.query('delete from public.party_notices where user_id = $1', [B]);
    const key = idem();
    const again = () => as(db, A, 'select public.hr_hunt_party_warn(0, $1, $2::uuid)', [on, key]);
    await again(); await risk(A, 'steady'); await again();
    const got = (await db.query('select risk from public.party_notices where user_id = $1', [B])).rows.map((x) => x.risk);
    if (got.join() !== 'bold') p.push('one key, asked twice, told B ' + JSON.stringify(got));
    /* every other kind carries none: the leave of A's second hero */
    if (err(await leave(db, A, 1)) !== 'ok') p.push('HARNESS: the leave was refused');
    const left = (await one(db, 'select public.hr_state_of($1, 0)', [B])).party_notices.find((n) => n.kind === 'left');
    if (!left || left.risk !== null) p.push('a leave reads ' + JSON.stringify(left));
    /* WHAT WAS TOLD IS WHAT IS FROZEN: warned on Bold, the Start freezes Bold */
    await db.query('delete from public.hr_rate_counters');
    await risk(A, 'bold');
    await want('a leader back on bold', on, 'bold');
    const st = await pressTold(db, () => start(db, A, on));
    const froze = await one(db, 'select risk from public.hunt_instances where id = $1', [await partyOf(db, A)]);
    if (err(st) !== 'ok' || froze !== 'bold') p.push('warned on Bold, the Start answered ' + JSON.stringify(st).slice(0, 160) + ' and froze ' + froze);
    /* no client role runs an internal, or writes the table */
    for (const role of ['anon', 'authenticated', 'service_role']) {
      for (const fn of ['public.hr_party_notice(uuid,integer,text,uuid,integer,text,text)', 'public.hr_party_notices_view(uuid,integer)']) {
        if (await one(db, "select has_function_privilege($1, $2, 'execute')", [role, fn])) p.push(role + ' can call ' + fn);
      }
      for (const right of ['select', 'insert', 'update', 'delete']) {
        if (await one(db, 'select has_table_privilege($1, $2, $3)', [role, 'public.party_notices', right])) p.push(role + ' can ' + right + ' party_notices');
      }
    }
    return p;
  },

  /* TOLD BEFORE THE HUNT (1912-party-told-before-bold.sql): the leader's Start on Bold went at once, and the friend beside it read of the Risk with its hero in the fight */
  'PF-TOLD': async (db) => {
    const p = [];
    const { hunt, other } = await world(db);
    await named(db, [B]);
    const [GI, PS, PW] = [await client('src/session/party-intents.js'), await client('src/session/party-sections.js'), await client('src/data/party-words.js')];
    const risk = (r) => as(db, A, 'select public.hr_hunt_depth_limit_set(0, $1, $2::uuid)', [LIMIT[r], idem()]);
    const party = async () => { p.push(...await threeOf(db)); return partyOf(db, A); };
    const out = async () => (await db.query('select user_id, slot from public.hunt_sessions where ended_at is null')).rows.map((h) => 'ABC'[U.indexOf(h.user_id)] + h.slot).sort().join();
    const read = async () => { const body = await one(db, 'select public.hr_state_of($1, 0)', [B]);
      return PS.noticesOf({ read: (k) => body[k] }).filter((n) => n.kind === 'ground_warn').map((n) => PW.noticeWords(n, { name: 'Flow B', ground: PS.huntName(n.hunt), under: false })).join('|'); };
    const later = (sec) => db.query("update public.party_notices set at = at - make_interval(secs => $1::int), read_at = read_at - make_interval(secs => $1::int) where kind = 'ground_warn'", [sec]);
    const home = async () => {
      await db.query("select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.ended_at is null");
      await db.query("update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 36000000, stamina_at = now()");
      await db.query('delete from public.party_notices'); await db.query('delete from public.hr_rate_counters');
    };
    const line = 'Flow A picked ' + PS.huntName(hunt) + ', past Depth 25. Flow B can die there.';
    /* B's open page: the nudge a line sends makes it load that hero, and that read is the receipt (party_notices.read_at) */
    const loads = async (via = 'load') => { const r = await as(db, B, via === 'boot' ? "select public.hr_boot(array[0], 0, false)" : 'select public.hr_load(0)');
      if (!r || r.ok === false || (via === 'boot' && !(r.heroes[0] && r.heroes[0].party_notices))) p.push('HARNESS: B\'s page read nothing: ' + JSON.stringify(r).slice(0, 160)); };
    await party();

    /* THE PRESS: nobody goes in, the friend reads the Risk, and the leader is told who and how long */
    if (err(await risk('bold')) !== 'ok') p.push('HARNESS: the leader\'s Depth Limit 35 was refused');
    let v = await start(db, A, hunt);
    if (err(v) !== 'party_told' || v.wait_ms !== 10000 || JSON.stringify((v.seats || []).map((s) => s.name)) !== '["Flow B"]' || await out()) p.push('a Start on Bold with a friend seated answered ' + JSON.stringify(v).slice(0, 200) + ', out ' + await out());
    if (await read() !== line) p.push('the friend reads ' + JSON.stringify(await read()) + ', want ' + JSON.stringify(line));
    await later(4);
    v = await start(db, A, hunt);
    if (err(v) !== 'party_told' || v.wait_ms !== 6000 || (await read()).includes('|')) p.push('pressed again after four seconds: ' + JSON.stringify(v).slice(0, 120) + ', the friend reads ' + await read());
    /* the ten seconds are the friend's own, from its page's read: read a moment before the leader's next press, it gets them whole (safety read 2026-12-23) */
    await later(5); await loads();
    v = await start(db, A, hunt);
    if (err(v) !== 'party_told' || v.wait_ms !== 10000 || await out()) p.push('read a second before its line\'s ten were up: ' + JSON.stringify(v).slice(0, 120) + ', out ' + await out());
    await later(10);
    v = await start(db, A, hunt);
    if (err(v) !== 'ok' || await out() !== 'A0,A1,B0') p.push('ten seconds after it was read: ' + JSON.stringify(v).slice(0, 160) + ', out ' + await out());

    /* A LINE NOBODY READ (safety read 2026-12-23): the friend shut the page a moment ago, or has another hero open, and is not `away` for another minute. The seat stays in
       town and the leader goes; a page that loads the hero in time, by its nudge or a reload, goes in */
    for (const [how, reads, want] of [['no page read it', null, 'A0,A1'], ['another hero is open', () => db.query('select public.hr_party_told_read($1, array[1])', [B]), 'A0,A1'], ['the page reloaded', () => loads('boot'), 'A0,A1,B0'],
      ['eight newer lines stand over it', async () => { await db.query("insert into public.party_notices (user_id, slot, kind, actor_user, actor_slot, at) select $1, 0, 'left', $2, 0, now() from generate_series(1, 8)", [B, C]); await loads(); }, 'A0,A1']]) {
      await home(); await start(db, A, hunt); await later(3); if (reads) await reads(); await later(10);
      v = await start(db, A, hunt);
      const left = ((v && v.left) || []).map((s) => s.name + ' ' + s.error).join();
      if (err(v) !== 'ok' || await out() !== want || left !== (want.includes('B0') ? '' : 'Flow B away')) p.push('told ten seconds ago, ' + how + ': ' + JSON.stringify(v).slice(0, 120) + ', left ' + left + ', out ' + await out());
    }
    /* ONE PICK STANDS: a page is sent the newest lines only, so a leader's Start on a second ground takes back what the first told */
    await home(); await start(db, A, hunt); await start(db, A, other);
    if (await read() !== line.replace(PS.huntName(hunt), PS.huntName(other))) p.push('two grounds told one after the other: the friend reads ' + await read());

    /* ANOTHER GROUND OR A LINE THAT IS GONE is told again; a pick already told is not waited on twice (the leader's own question, hr_hunt_party_warn) */
    await home();
    if (err(await as(db, A, 'select public.hr_hunt_party_warn(0, $1, $2::uuid)', [hunt, idem()])) !== 'ok' || await read() !== line) p.push('the pick on Bold told a friend in range ' + JSON.stringify(await read()));
    await loads(); await later(10);
    if (err(v = await start(db, A, hunt)) !== 'ok') p.push('told with the pick ten seconds ago, the Start still waits: ' + JSON.stringify(v).slice(0, 120));
    await home();
    await start(db, A, hunt); await later(121);
    if (err(v = await start(db, A, hunt)) !== 'party_told' || v.wait_ms !== 10000) p.push('a line two minutes old still counts: ' + JSON.stringify(v).slice(0, 120));

    /* NOBODY TO TELL, NOTHING TO WAIT FOR: a hunt nobody dies in; a friend whose game is closed, left in town as before */
    await home(); await risk('steady');
    if (err(v = await start(db, A, hunt)) !== 'ok' || await out() !== 'A0,A1,B0' || await read()) p.push('a Start on Steady: ' + JSON.stringify(v).slice(0, 120) + ', out ' + await out() + ', the friend reads ' + await read());
    await home(); await risk('bold'); await seen(db, B, '3 hours'); await joined(db, B, '3 hours');
    if (err(v = await start(db, A, hunt)) !== 'ok' || await out() !== 'A0,A1') p.push('a friend whose game is closed holds the Start: ' + JSON.stringify(v).slice(0, 160) + ', out ' + await out());

    /* THE PAGE: one press, a countdown, and it goes by itself; a friend that leaves meanwhile holds nobody */
    await home(); await seen(db, B, '0 seconds');
    const page = async (between) => {
      const sent = [], shown = [];
      const { cs, server } = await pages(db, A, [0, 1], sent);
      const r = await GI.startPartyHunt({ server, character: (s) => cs[s] || null, characters: () => cs }, cs[0], hunt, (n) => shown.push(n), async (ms) => { await later(ms / 1000); if (between) await between(shown.length); });
      return { r, sent: sent.filter((n) => n === 'hr_hunt_party_start').length, shown: shown.filter((n) => n > 0).join() };
    };
    let pg = await page((n) => (n === 1 ? loads() : null));
    if (!pg.r.ok || pg.sent !== 3 || pg.shown !== '10,9,8,7,6,5,4,3,2,1,1' || await out() !== 'A0,A1,B0') p.push('one press of the page: ' + JSON.stringify([pg.r.error || pg.r.ok, pg.sent, pg.shown]) + ', out ' + await out());
    await home();
    pg = await page(async (n) => { if (n === 3) await leave(db, B); });
    if (!pg.r.ok || await out() !== 'A0,A1') p.push('a friend who left while told: ' + JSON.stringify([pg.r.error || pg.r.ok, pg.sent]) + ', out ' + await out());
    return p;
  },

  /* THE PAGE CLOSED IN THE COUNTDOWN (3260-start-kept.sql; the second party audit, 2026-12-27, number 47): the Start that waits for a friend is kept, and the server's own sweep makes the
     second press the page never sent. */
  'PF-KEPT': async (db) => {
    const p = [];
    const { hunt, other } = await world(db);
    await named(db, [B]);
    const GI = await client('src/session/party-intents.js');
    const risk = (r) => as(db, A, 'select public.hr_hunt_depth_limit_set(0, $1, $2::uuid)', [LIMIT[r], idem()]);
    const out = async () => (await db.query('select user_id, slot from public.hunt_sessions where ended_at is null')).rows.map((h) => 'ABC'[U.indexOf(h.user_id)] + h.slot).sort().join();
    const kept = async () => (await db.query('select hunt_id, risk, tries, extract(epoch from due_at - pressed_at)::int as sec from public.hunt_start_kept')).rows;
    const later = async (sec) => {
      await db.query("update public.party_notices set at = at - make_interval(secs => $1::int), read_at = read_at - make_interval(secs => $1::int) where kind = 'ground_warn'", [sec]);
      await db.query('update public.hunt_start_kept set pressed_at = pressed_at - make_interval(secs => $1::int), due_at = due_at - make_interval(secs => $1::int)', [sec]);
    };
    const sweep = () => one(db, 'select public.hr_start_kept_sweep(20)');
    const home = async () => {
      await db.query("select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.ended_at is null");
      await db.query("update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 36000000, stamina_at = now()");
      await db.query('delete from public.party_notices'); await db.query('delete from public.hr_rate_counters'); await db.query('delete from public.hunt_start_kept');
      await db.query("delete from public.player_intents where intent like 'hunt_party_start%'");   // one transaction, one now(): the sweep's key is the press's own moment
      if (err(await risk('bold')) !== 'ok') p.push('HARNESS: the leader\'s Depth Limit 35 was refused');
    };
    const loads = () => as(db, B, 'select public.hr_load(0)');
    const press = async (g = hunt) => { const v = await start(db, A, g); if (err(v) !== 'party_told') p.push('HARNESS: the press on Bold answered ' + JSON.stringify(v).slice(0, 160)); return v; };
    p.push(...await threeOf(db));

    /* THE BROWSER CLOSED: one press, no page after it */
    await home();
    let v = await press();
    if (v.kept !== true || JSON.stringify(await kept()) !== JSON.stringify([{ hunt_id: hunt, risk: 'bold', tries: 0, sec: 18 }])) p.push('the press kept ' + JSON.stringify([v.kept, await kept()]));
    await loads(); await later(17);
    if (await sweep() !== 0 || await out()) p.push('the server pressed before an open page had its turn: out ' + await out());
    await later(1);
    const claim = await one(db, "select current_setting('request.jwt.claims', true)");
    if (await sweep() !== 1 || await out() !== 'A0,A1,B0' || (await kept()).length) p.push('the page closed in the countdown: out ' + await out() + ', kept ' + JSON.stringify(await kept()));
    if ((await one(db, "select current_setting('request.jwt.claims', true)") || '') !== (claim || '')) p.push('the sweep left the leader\'s account on its own transaction');
    const by = await one(db, 'select started_by_user from public.hunt_sessions where user_id = $1 and ended_at is null', [B]);
    if (by !== A) p.push('the friend\'s hunt is not on the leader\'s press: ' + by);
    if (await sweep() !== 0) p.push('a second sweep started something');

    /* A FRIEND'S TEN SECONDS ARE WHOLE: read a second before the server's press, it waits ten more, and the press stays kept, three times at most */
    await home(); await press(); await later(17); await loads(); await later(1);
    if (await sweep() !== 0 || await out() || (await kept())[0]?.tries !== 1) p.push('a line read a second ago: out ' + await out() + ', kept ' + JSON.stringify(await kept()));
    await later(18);
    if (await sweep() !== 1 || await out() !== 'A0,A1,B0') p.push('ten seconds after that: out ' + await out());
    await home(); await press();
    for (let n = 0; n < 4; n++) { await later(18); await db.query("update public.party_notices set at = now(), read_at = now() where kind = 'ground_warn'"); await sweep(); }
    if ((await kept()).length || await out()) p.push('a press that never gets its turn is kept for good: ' + JSON.stringify(await kept()));

    /* THE PAGE OPEN: its own second press starts the hunt and the kept one is over */
    await home();
    const sent = [], { cs, server } = await pages(db, A, [0, 1], sent);
    let asked = 0; const add = globalThis.addEventListener, rem = globalThis.removeEventListener;
    globalThis.addEventListener = (k) => { if (k === 'beforeunload') asked++; }; globalThis.removeEventListener = () => {};
    let r, first = true;
    try { r = await GI.startPartyHunt({ server, character: (s) => cs[s] || null, characters: () => cs }, cs[0], hunt, null, async (ms) => { if (first) { first = false; await loads(); } await later(ms / 1000); }); }
    finally { globalThis.addEventListener = add; globalThis.removeEventListener = rem; }
    if (!r.ok || await out() !== 'A0,A1,B0' || (await kept()).length) p.push('the open page: ' + JSON.stringify(r.error || r.ok) + ', out ' + await out() + ', kept ' + JSON.stringify(await kept()));
    if (asked) p.push('the page asks before it closes though the server keeps the Start');
    await later(60); if (await sweep() !== 0) p.push('the server pressed after the page');

    /* WHAT ENDS IT: nothing starts, nothing stays kept */
    for (const [what, act] of [
      ['the pick was dropped', () => as(db, A, 'select public.hr_hunt_party_warn(0, null, $1::uuid)', [idem()])],
      ['another ground was picked', () => as(db, A, 'select public.hr_hunt_party_warn(0, $1, $2::uuid)', [other, idem()])],
      ['the Risk is Steady now', () => risk('steady')],
      ['two minutes passed', async () => { await later(103); await db.query("update public.party_notices set at = now() where kind = 'ground_warn'"); }],
      ['the friend left the party', () => leave(db, B)],
    ]) {
      await home(); await press(); await loads(); await act(); await later(18);
      if (await sweep() !== 0 || await out() || (await kept()).length) p.push(what + ': out ' + await out() + ', kept ' + JSON.stringify(await kept()));
      if (what === 'the friend left the party' && (err(await invite(db, A, 'Flow B')) !== 'ok' || err(await accept(db, B)) !== 'ok')) p.push('HARNESS: the friend did not come back');
    }
    /* the leader's hero went out by itself in between: its own choice stands */
    await home(); await press(); await loads();
    await db.query("insert into public.hunt_sessions (id, user_id, slot, hunt_id, preset, entered_at, hunt_from, settled_to, next_swing_at) values ($1, $2, 0, $3, 0, now(), now(), now(), now())", [idem(), A, other]);
    await later(18);
    if (await sweep() !== 0 || await out() !== 'A0' || (await kept()).length) p.push('the leader\'s hero went elsewhere: out ' + await out() + ', kept ' + JSON.stringify(await kept()));

    /* ASKED AGAIN, NOT LOST: the account's own rate gate is shut for this sweep, or the Start raises; ten seconds later it goes */
    const gate = await one(db, "select pg_get_functiondef('public.hr_rpc_gate(text)'::regprocedure)");
    for (const [what, body] of [['a busy account', 'select false'], ['a press that raises', "select (1 / (p_verb is null)::int) = 1"]]) {
      await home(); await press(); await loads(); await later(18);
      await db.query(gate.replace(/\bLANGUAGE plpgsql\b/i, 'LANGUAGE sql').replace(/AS \$function\$[\s\S]*\$function\$/, () => 'AS $function$ ' + body.replace('p_verb', '$1') + ' $function$'));
      const n = await sweep(), k = await kept();
      await db.query(gate);
      if (n !== 0 || await out() || k.length !== 1) p.push(what + ': out ' + await out() + ', kept ' + JSON.stringify(k));
      await later(9); if (await sweep() !== 0) p.push(what + ' is asked again at once');
      await later(1); if (await sweep() !== 1 || await out() !== 'A0,A1,B0') p.push(what + ', ten seconds later: out ' + await out());
    }
    /* NEVER A DOOR'S START: it charges, or judges the party, after this. The world boss stands on the Mill Pond, a ground like any other, so each door's own name decides */
    const DOORS = ['boss_call', 'boss_hall', 'tower', 'world_boss', 'clan_boss'];
    for (const door of DOORS) {
      await home();
      await db.query("select set_config('hr.' || $1, $2, true)", [door, hunt]);
      v = await start(db, A, hunt);
      await db.query("select set_config('hr.' || $1, '', true)", [door]);
      if (err(v) !== 'party_told' || v.kept || (await kept()).length) p.push('a Start under hr.' + door + ': ' + JSON.stringify(v).slice(0, 200) + ', kept ' + JSON.stringify(await kept()));
    }
    const callers = (await db.query("select proname, prosrc from pg_proc where prosrc ~ 'hr_hunt_party_start\\(' and proname <> all (array['hr_hunt_party_start', 'hr_start_kept_sweep'])")).rows;
    const nameless = callers.filter((f) => !DOORS.some((d) => new RegExp("set_config\\('hr\\." + d + "', [a-z]").test(f.prosrc))).map((f) => f.proname);
    if (callers.length < DOORS.length || nameless.length) p.push('doors that start a party and name themselves in none of ' + DOORS.join() + ': ' + (nameless.join() || 'only ' + callers.length + ' found'));
    /* a hunt nobody dies in keeps nothing */
    await home(); await risk('steady'); await start(db, A, hunt);
    if ((await kept()).length) p.push('a Start on Steady is kept');
    return p;
  },

  /* AFTER A DEATH ON THE LEADER'S START, THE FRIEND'S OWN PLAYER SENDS IT (2130-party-start-rules.sql): until then a Start on Bold goes with the others and names it, its player is
     told once, and the leader's own heroes go on every press. */
  'PF-OWN-PRESS': async (db) => {
    const p = [];
    const { hunt, other } = await world(db);
    await named(db, [B]);
    const [PS, EL, GA] = [await client('src/session/party-sections.js'), await client('src/shell/party-end-lines.js'), await client('src/shell/go-ask.js')];
    const risk = (r) => as(db, A, 'select public.hr_hunt_depth_limit_set(0, $1, $2::uuid)', [LIMIT[r], idem()]);
    const out = async () => (await db.query('select user_id, slot from public.hunt_sessions where ended_at is null')).rows.map((h) => 'ABC'[U.indexOf(h.user_id)] + h.slot).sort().join();
    /* every open hunt ends as `why`, an hour ago for the next one's sake (this arm is one transaction, one now()) */
    const end = async (why) => { await db.query("select public.hr_hunt_close(h.id, $1, now(), true) from public.hunt_sessions h where h.ended_at is null", [why]);
      await db.query("update public.hunt_sessions set entered_at = entered_at - interval '1 minute'");
      await db.query("update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 36000000, stamina_at = now()"); await db.query('delete from public.hr_rate_counters'); };
    const go = async () => { const v = await pressTold(db, () => start(db, A, hunt)); return { v, said: err(v) + ' ' + await out() + ' ' + ((v && v.left) || []).map((s) => s.name + ' ' + s.error).join() }; };
    const lines = async () => { const body = await one(db, 'select public.hr_state_of($1, 0)', [B]);
      return PS.noticesOf({ read: (k) => body[k] }).filter((n) => n.kind === 'stayed').map((n) => EL.noticeLine(n, 'Flow B', [{}])); };
    const want = async (what, said) => { const r = await go(); if (r.said !== said) p.push(what + ': ' + r.said + ', want ' + said); return r.v; };
    p.push(...await threeOf(db));
    await joined(db, B, '3 hours'); await seen(db, B, '0 seconds');
    if (err(await risk('bold')) !== 'ok') p.push('HARNESS: the leader\'s Depth Limit 35 was refused');

    await want('the first Start on Bold', 'ok A0,A1,B0 '); await end('died');
    for (const n of [1, 2, 3]) {
      const v = await want('Start ' + n + ' after the friend died', 'ok A0,A1 Flow B bold_own'); await end('died');
      if (n === 1 && GA.partyWentWords(hunt, v) !== 'Your party is heading to ' + PS.huntName(hunt) + '. Flow B stayed in town and kept a spot in the party. Each player must join a hunt past Depth 25 themselves.') p.push('the leader reads ' + GA.partyWentWords(hunt, v));
    }
    if (JSON.stringify(await lines()) !== '["Flow B stays in town. Each player must join a hunt past Depth 25 themselves."]') p.push('one death, three Starts: the friend reads ' + JSON.stringify(await lines()));

    /* a hunt nobody dies in takes it as ever, and changes nothing, however many of them there are (the last 20 hunts are kept) */
    if (err(await risk('steady')) !== 'ok') p.push('HARNESS: the leader\'s Depth Limit 25 was refused');
    for (let n = 0; n < 22; n++) {
      await want('Steady after the death', 'ok A0,A1,B0 '); await end('stamina');
      if (n) continue;
      /* ...one of them followed by a hunt the server's Keep Going opened: the hunt before it names it, and is kept as long as it is */
      const kept = idem();
      await db.query(`insert into public.hunt_sessions (id, user_id, slot, hunt_id, preset, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason)
        values ($1, $2, 0, $3, 0, now() - interval '30 seconds', now(), now(), now(), now(), 'left')`, [kept, B, hunt]);
      await db.query(`update public.hunt_sessions set after_done = jsonb_build_object('state', 'kept', 'session', $1::text)
        where id = (select h.id from public.hunt_sessions h where h.user_id = $2 and h.id <> $1::uuid order by h.entered_at desc, h.id limit 1)`, [kept, B]);
    }
    if (err(await risk('bold')) !== 'ok') p.push('HARNESS: the leader\'s Depth Limit 35 was refused');
    await want('Bold after 22 hunts on Steady', 'ok A0,A1 Flow B bold_own');

    /* ITS OWN JOIN is the word it waited for: the next Start takes it */
    const j = await as(db, B, "select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid, 'bold')", [hunt, idem()]);
    if (err(j) !== 'ok' || await out() !== 'A0,A1,B0') p.push('its own Join: ' + JSON.stringify(j).slice(0, 120) + ', out ' + await out());
    await end('left'); await want('the Start after its own Join', 'ok A0,A1,B0 '); await end('died');
    await want('...and after the next death', 'ok A0,A1 Flow B bold_own'); await end('left');

    /* ...and so is taking its seat again */
    if (err(await leave(db, B)) !== 'ok' || err(await invite(db, A, 'Flow B')) !== 'ok' || err(await accept(db, B)) !== 'ok') p.push('HARNESS: B did not take its seat again');
    await want('the Start after it took its seat again', 'ok A0,A1,B0 '); await end('died');
    /* a fall in the Tower costs nothing and asks for nothing (hr_session_modes). The new seat's own clock is walked back past this one death alone */
    await joined(db, B, '90 seconds'); await want('...and after that death', 'ok A0,A1 Flow B bold_own'); await end('left'); await joined(db, B, '150 seconds');
    await db.query("update public.hunt_sessions set hunt_id = 'the_burning_tower' where user_id = $1 and end_reason = 'died'", [B]);
    await want('the Start after a fall in the Tower', 'ok A0,A1,B0 ');

    /* ONE KEY, ONE GROUND: the receipt answers the ground it was asked for */
    await end('left'); await risk('steady');
    const k = idem(), press = (g) => as(db, A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [g, k]);
    const a = [err(await press(hunt)), err(await press(hunt)), err(await press(other))].join();
    if (a !== 'ok,ok,intent_mismatch') p.push('one key, the ground twice and then another: ' + a);
    return p;
  },

  /* THE RISK SHOWN IS THE RISK PLAYED (1912): Join Hunt named one Risk, and the hero walked into whatever the hunt was on by then */
  'PF-SHOWN': async (db) => {
    const p = [];
    const { hunt } = await world(db);
    await named(db, [C]);
    p.push(...await threeOf(db));
    const risk = (r) => as(db, A, 'select public.hr_hunt_depth_limit_set(0, $1, $2::uuid)', [LIMIT[r], idem()]);
    const join = (shown) => as(db, B, "select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid, $3)", [hunt, idem(), shown]);
    const inHunt = async () => Number(await one(db, 'select count(*) from public.hunt_sessions where user_id = $1 and ended_at is null', [B]));
    const home = async (who) => { await db.query("select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.ended_at is null and h.user_id = any($1::uuid[])", [who]);
      await db.query("update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 36000000, stamina_at = now() where user_id = any($1::uuid[])", [who]); await db.query('delete from public.hr_rate_counters'); };
    for (const [on, wrong, above] of [['bold', ['steady', 'careful', 'none'], []], ['steady', ['careful', 'none'], ['bold']]]) {
      await home([A, B]);
      if (err(await risk(on)) !== 'ok') p.push('HARNESS: ' + on + ' was refused');
      const st = await pressTold(db, () => start(db, A, hunt));
      if (err(st) !== 'ok') p.push('HARNESS: the Start on ' + on + ' answered ' + JSON.stringify(st).slice(0, 120));
      await home([B]);
      for (const shown of wrong) {
        const v = await join(shown);
        if (err(v) !== 'risk_changed' || v.risk !== on || await inHunt()) p.push('shown ' + shown + ', into a hunt on ' + on + ': ' + JSON.stringify(v).slice(0, 160) + ', in ' + await inHunt());
      }
      let v = await join(on);
      if (err(v) !== 'ok' || await inHunt() !== 1) p.push('shown ' + on + ' as it is: ' + JSON.stringify(v).slice(0, 160));
      await home([B]);
      /* a hunt that fell to a lower Risk since is one the player agreed to: the press goes */
      for (const shown of above) { if (err(v = await join(shown)) !== 'ok' || await inHunt() !== 1) p.push('shown ' + shown + ', into a hunt now on ' + on + ': ' + JSON.stringify(v).slice(0, 160)); await home([B]); }
      /* a press that names none: into a hunt nobody dies in, never into one on Bold */
      v = await join(null);
      if (on === 'bold' ? err(v) !== 'risk_changed' || await inHunt() : err(v) !== 'ok' || await inHunt() !== 1) p.push('a page that names no Risk, into ' + on + ': ' + JSON.stringify(v).slice(0, 160) + ', in ' + await inHunt());
      /* THE PAGE'S OWN PRESSES (Join Hunt, Rejoin Party, and Hunt Again on a member's end card) say the Risk they are given */
      await home([B]);
      const { cs: [me] } = await pages(db, B, [0]);
      for (const [what, go] of [['Join Hunt', (r) => me.enterHunt(hunt, [], 0, r)], ['Hunt Again', (r) => me.huntAgain({ hunt, bag: [], preset: 0, hours: null, risk: r })]]) {
        const no = await go(wrong[0]), stood = await inHunt(), yes = await go(on);
        if (no.ok || no.error !== 'risk_changed' || stood || !yes.ok || await inHunt() !== 1) p.push('the page\'s ' + what + ' into ' + on + ': ' + JSON.stringify([no.error || no.ok, stood, yes.error || yes.ok, await inHunt()]));
        await home([B]); await me.load();
      }
    }
    /* A HERO PLANNED BESIDE ITS OWN (1106): C's first hero sits in A's party and hunts, its second waits in town for it, and that one's own Enter or Hunt Again takes its seat
       in the friend's hunt. It is in no party until then, so the page named no Risk and nothing was asked (safety read 2026-12-23) */
    await home([A, B, C]); await leave(db, B);
    await invite(db, A, 'Flow C'); await accept(db, C);
    await db.query('insert into public.hero_plans (user_id, slot, party_with) values ($1, 1, 0) on conflict (user_id, slot) do update set party_with = 0', [C]);
    if (err(await risk('bold')) !== 'ok' || err(await pressTold(db, () => start(db, A, hunt))) !== 'ok') p.push('HARNESS: the Start on bold with C was refused');
    const GA = await client('src/shell/go-ask.js'), second = async () => [await partyOf(db, C, 1), Number(await one(db, 'select count(*) from public.hunt_sessions where user_id = $1 and slot = 1 and ended_at is null', [C]))];
    const { cs: [c0, c1] } = await pages(db, C, [0, 1]), acct = { characters: () => [c0, c1], character: (s) => [c0, c1][s] };
    const shown = GA.friendRisk(acct, c1, hunt), asks = (GA.goAskOf(c1, hunt, { bold: GA.boldJoin(acct, c1, hunt) }) || {}).words || '';
    if (shown !== 'bold' || !/^This hunt goes past Depth 25\. Heroes can die\./.test(asks) || GA.friendRisk(acct, c1, 'no_such_ground') !== null) p.push('the page of a hero planned into a hunt on Bold shows ' + JSON.stringify([shown, asks]));
    const planned = async (what, go) => {
      const no = await go(null), stood = await second(), yes = await go(shown), now = await second();
      if (no.ok || no.error !== 'risk_changed' || stood[0] || stood[1] || !yes.ok || now[1] !== 1) p.push('a planned hero\'s ' + what + ' into a friend\'s hunt on Bold: ' + JSON.stringify([no.error || no.ok, stood, yes.error || yes.ok, now]));
      const last = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 1 order by entered_at desc limit 1', [C]);
      await db.query("select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.slot = 1 and h.ended_at is null", [C]);
      await db.query("update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 36000000, stamina_at = now() where user_id = $1 and slot = 1", [C]);
      await leave(db, C, 1); await db.query('update public.hero_plans set party_with = 0 where user_id = $1 and slot = 1', [C]); await db.query('delete from public.hr_rate_counters'); await c1.load();
      return last;
    };
    const last = await planned('Enter', (r) => c1.enterHunt(hunt, [], 0, r));
    await planned('Start Again', (r) => c1.restartHunt(last, r));

    /* A HERO JUST FELL: a death no longer makes the hunt a safe one (3600-one-depth-rule.sql: it lowers the Depth Limit), so the way back still says heroes can die */
    await home([A, B, C]); await leave(db, C); await invite(db, A, 'Flow B'); await accept(db, B);
    if (err(await risk('bold')) !== 'ok' || err(await pressTold(db, () => start(db, A, hunt))) !== 'ok') p.push('HARNESS: the last Start on bold was refused');
    const pid = await partyOf(db, A), says = async () => [await one(db, "select public.hr_hunt_party_view($1, 0)->>'hunt_risk'", [B]), await one(db, 'select public.hr_party_hunt_risk($1)', [pid])].join();
    await db.query(`update public.hunt_instances set settled_to = date_trunc('milliseconds', now()), next_swing_at = date_trunc('milliseconds', now()), world = (select jsonb_build_object('v', s.version, 's', s.shape, 'w',
        (select jsonb_agg(case when g = (s.fields->'world'->>'risk')::int then to_jsonb('bold'::text) else 'null'::jsonb end order by g)
           from generate_series(0, (select max(x.value::int) from jsonb_each_text(s.fields->'world') x)) g))::text from public.hr_hunt_world_shape s where s.id) where id = $1`, [pid]);
    await db.query("select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.ended_at is null and h.user_id = $1", [B]);
    if (await says() !== 'bold,bold') p.push('a hunt on Bold nobody died in reads ' + await says());
    await db.query("update public.hunt_sessions set end_reason = 'died', ended_at = (select settled_to from public.hunt_instances where id = $1) where id = (select id from public.hunt_sessions where user_id = $2 order by entered_at desc, ended_at desc limit 1)", [pid, B]);
    if (await says() !== 'bold,bold') p.push('saved as the hero died past Depth 25, the hunt reads ' + await says());
    await db.query("update public.hunt_instances set settled_to = settled_to + interval '2 seconds', next_swing_at = next_swing_at + interval '2 seconds' where id = $1", [pid]);
    if (await says() !== 'bold,bold') p.push('a later save on Bold reads an older death: ' + await says());
    return p;
  },

  /* A FAR PICK'S LINE ENDS WITH THE PICK (1115): "picked Krell's Hold on Bold, above Sorrel's Level · Death risk" stood two minutes over a pick that was gone. */
  'PF-PICK': async (db) => {
    const p = [];
    await world(db);
    await pushProbe(db);
    for (const u of [B, C]) await db.query('insert into public.character_presence (user_id, slot, seen_at) values ($1, 0, now()) on conflict (user_id, slot) do update set seen_at = now()', [u]);
    const far = await one(db, 'select g.hunt_id from public.hr_hunt_grounds g join public.hr_hunts h using (hunt_id) where h.band_min > 20 order by h.band_min desc, g.hunt_id limit 1');
    const near = await one(db, 'select g.hunt_id from public.hr_hunt_grounds g left join public.hr_hunts h using (hunt_id) where coalesce(h.band_min, 1) <= 1 order by g.hunt_id limit 1');
    const mid = await one(db, 'select g.hunt_id from public.hr_hunt_grounds g join public.hr_hunts h using (hunt_id) where h.band_min > 1 and h.band_min <= 20 order by h.band_min, g.hunt_id limit 1');
    if (!far || !near || !mid) return ['HARNESS: grounds ' + [far, near, mid]];
    const floor = Number(await one(db, 'select band_min from public.hr_hunts where hunt_id = $1', [mid]));
    const { charXpForLevel } = await client('src/core/xp.js');
    /* C stands over the middle ground and under the far one; B under both */
    await db.query('update public.player_state set level_xp = $2 where user_id = $1', [C, charXpForLevel(floor)]);
    await db.query('update public.player_state set level_xp = $2 where user_id = $1', [A, charXpForLevel(90)]);
    await invite(db, A, 'Flow B'); await accept(db, B);
    await invite(db, A, 'Flow C'); await accept(db, C);
    const warn = async (hunt, key = idem(), who = A) => { await db.query('delete from public.hr_rate_counters'); return as(db, who, 'select public.hr_hunt_party_warn(0, $1, $2::uuid)', [hunt, key]); };
    const PS = await client('src/session/party-sections.js');
    /* the pick a member reads: its notices through the real reader */
    const reads = async (u) => { const body = await one(db, 'select public.hr_state_of($1, 0)', [u]); return (PS.noticesOf({ read: (k) => body[k] }) || []).filter((x) => x.kind === 'ground_warn').map((x) => x.hunt).join(); };
    const step = async (what, run, want, nudged) => {
      const was = [await nudgesOn(db, B), await nudgesOn(db, C)], r = await run();
      if (err(r) !== 'ok') p.push(what + ' answered ' + JSON.stringify(r).slice(0, 160));
      const got = [await reads(B), await reads(C)], d = [await nudgesOn(db, B) - was[0], await nudgesOn(db, C) - was[1]];
      if (got.join('|') !== want.join('|')) p.push(what + ': B reads ' + (got[0] || 'nothing') + ' and C ' + (got[1] || 'nothing') + ', want ' + JSON.stringify(want));
      if (d.join() !== nudged.join()) p.push(what + ' nudged B and C ' + d.join('/') + ' times, want ' + nudged.join('/'));
      return r;
    };
    await step('a far pick', () => warn(far), [far, far], [1, 1]);
    await step('a ground C is not under', () => warn(mid), [mid, ''], [1, 1]);
    await step('a ground neither is under', () => warn(near), ['', ''], [1, 0]);
    await step('that ground again', () => warn(near), ['', ''], [0, 0]);
    await step('the far pick told again', () => warn(far), [far, far], [1, 1]);
    const key = idem();
    const drop = await step('the pick dropped', () => warn(null, key), ['', ''], [1, 1]);
    if (JSON.stringify(Object.entries(drop).sort()) !== JSON.stringify(Object.entries({ ok: true, floor: null, under: [] }).sort())) p.push('a dropped pick answers ' + JSON.stringify(drop));
    await step('nothing left to drop', () => warn(null), ['', ''], [0, 0]);
    await step('a new pick', () => warn(far), [far, far], [1, 1]);
    await step('the old drop, replayed', () => warn(null, key), [far, far], [0, 0]);
    /* what is not the leader's own pick stays */
    if (err(await warn(null, idem(), B)) !== 'not_leader' || await reads(C) !== far) p.push('a member dropped the leader\'s pick: C reads ' + (await reads(C)));
    await db.query("insert into public.party_notices (user_id, slot, kind, actor_user, actor_slot) values ($1, 0, 'left', $2, 0)", [B, A]);
    await db.query("insert into public.party_notices (user_id, slot, kind, actor_user, actor_slot, hunt_id) values ($1, 0, 'ground_warn', $2, 0, $3)", [B, C, far]);
    await warn(null);
    const left = (await db.query('select kind, actor_user from public.party_notices where user_id = $1 order by kind', [B])).rows.map((x) => x.kind + ':' + (x.actor_user === A ? 'A' : 'C')).join();
    if (left !== 'ground_warn:C,left:A') p.push('the drop left B ' + left);
    if (await reads(B) !== '') p.push('a pick no leader of B\'s made is listed: ' + (await reads(B)));
    await db.query('delete from public.party_notices');
    /* ...and it lives two minutes at most, while its leader leads the hero's party */
    await warn(far);
    await db.query("update public.party_notices set at = now() - interval '119 seconds'");
    if (await reads(B) !== far) p.push('a pick 119 s old is not listed');
    await db.query("update public.party_notices set at = now() - interval '121 seconds'");
    if (await reads(B) !== '') p.push('a pick two minutes old is listed');
    await db.query('update public.party_notices set at = now()');
    await db.query('delete from public.hr_rate_counters');
    const seatC = await one(db, 'select seat from public.hunt_party_members where user_id = $1', [C]);
    await kick(db, A, seatC);
    if (await reads(C) !== '') p.push('a kicked member is told of the party\'s pick: ' + (await reads(C)));
    if (await reads(B) !== far) p.push('CONTROL: the kick of C took B\'s');
    await leave(db, B);
    if (await reads(B) !== '') p.push('a member who left is told of the pick');
    if (await one(db, "select count(*)::int from public.hr_rejections where user_id = $1 and code = 'no_ground'", [A])) p.push('a dropped pick is recorded as a refusal');
    return p;
  },

  /* WHY A FRIEND CAME HOME, and the warning before it. */
  'PF-END-WHY': async (db) => {
    const p = [];
    const { hunt } = await world(db);
    await invite(db, A, 'Flow B');
    await accept(db, B);
    await own(db, A, 0, 1);
    if (err(await start(db, A, hunt)) !== 'ok') return ['HARNESS: the start was refused'];
    const pid = await partyOf(db, A);
    const session = (uid, slot = 0) => one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = $2 and instance_id = $3 and ended_at is null', [uid, slot, pid]);
    const [sa, sb, sa1] = [await session(A), await session(B), await session(A, 1)];
    const row = async (reader, name) => (((await one(db, 'select public.hr_hunt_party_view($1, 0)', [reader])).members) || []).find((m) => m.name === name) || {};
    await db.query('update public.player_state set stamina_ms = 600000, stamina_at = now() where user_id = $1 and slot = 0', [B]);
    await db.query('update public.player_state set stamina_ms = 960000, stamina_at = now() where user_id = $1 and slot = 0', [A]);
    if ((await row(A, 'Flow B')).stamina_low_ms !== 600000) p.push('a seat at 10 min reads ' + (await row(A, 'Flow B')).stamina_low_ms);
    if ((await row(B, 'Flow A')).stamina_low_ms !== null) p.push('a seat at 16 min shows its pool: ' + (await row(B, 'Flow A')).stamina_low_ms);
    /* B (seat 1) runs out; A (seat 0) and A's second hero, boxes ticked, are sent home at the same instant: the second hero's cause is
       B's stamina, never the lower seat's own cascade. */
    const at = await one(db, 'select now()::text');
    await db.query("select public.hr_hunt_close($1::uuid, 'stamina', $2::timestamptz, true)", [sb, at]);
    await db.query("select public.hr_hunt_close($1::uuid, 'party_member_left', $2::timestamptz, true)", [sa, at]);
    await db.query("select public.hr_hunt_close($1::uuid, 'party_member_left', $2::timestamptz, true)", [sa1, at]);
    const v = await one(db, 'select public.hr_hunt_view($1::uuid)', [sa1]);
    if (v.end_by !== 'Flow B' || v.end_by_why !== 'stamina') p.push('the hero sent home reads by ' + v.end_by + ' why ' + v.end_by_why);
    if ((await one(db, 'select public.hr_hunt_view($1::uuid)', [sb])).end_by_why !== null) p.push('a hero\'s own end names a cause');
    if ((await row(A, 'Flow B')).stamina_low_ms !== null) p.push('a seat out of its hunt still shows its stamina');
    return p;
  },

  /* A SEAT'S LOW STAMINA IS ITS POOL (2027-04-26-party-stamina-truth.sql). The audit's F7, 2026-11-15: a hero ran dry, rested twelve hours
     in town and entered a party hunt; nothing had written his pool, so the stored column still said 0 and every other seat read "1 min of
     stamina left" until his first settle, while the server held eleven hours for him. */
  'PF-STAMINA-POOL': async (db) => {
    const p = [];
    const { hunt } = await world(db);
    await invite(db, A, 'Flow B');
    await accept(db, B);
    await db.query("update public.player_state set stamina_ms = 0, stamina_at = now() - interval '12 hours' where user_id = $1 and slot = 0", [B]);
    if (err(await start(db, A, hunt)) !== 'ok') return ['HARNESS: the start was refused (it reads the rested pool)'];
    const sb = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 0 and instance_id = $2 and ended_at is null', [B, await partyOf(db, A)]);
    if (!sb || Number(await one(db, 'select stamina_ms from public.player_state where user_id = $1 and slot = 0', [B])) !== 0) return ['HARNESS: B is not a hunting seat whose stored pool is still 0'];
    const seatB = (party) => ((party && party.members) || []).find((m) => m.name === 'Flow B') || {};
    const view = async () => seatB(await one(db, 'select public.hr_hunt_party_view($1, 0)', [A]));
    const pool = (ms, at) => db.query(`update public.player_state ps set stamina_ms = $2, stamina_at = ${at} from public.hunt_sessions h
                                        where h.id = $1 and ps.user_id = h.user_id and ps.slot = h.slot`, [sb, ms]);
    let r = await view();
    if (r.hunting !== true || r.stamina_low_ms !== null) p.push('[F7] a seat rested twelve hours, its stored pool 0, is shown to its leader with ' + r.stamina_low_ms + ' ms left');
    r = seatB(((await one(db, 'select public.hr_state_of($1, 0)', [A])) || {}).party);
    if (r.hunting !== true || r.stamina_low_ms !== null) p.push('[F7] the leader\'s envelope shows the rested seat with ' + r.stamina_low_ms + ' ms left');
    await pool(0, "h.settled_to - interval '10 minutes'");
    if ((await view()).stamina_low_ms !== 600000) p.push('a seat rested ten minutes from empty reads ' + (await view()).stamina_low_ms + ', want 600000');
    /* Its settle runs five minutes behind: the 14 min it wrote at settled_to is still its pool. At now() it would be 19 and the warning gone. */
    await db.query(`update public.hunt_sessions set entered_at = now() - interval '7 minutes', hunt_from = now() - interval '6 minutes',
                                                    settled_to = now() - interval '5 minutes' where id = $1`, [sb]);
    await pool(840000, 'h.settled_to');
    const got = (await view()).stamina_low_ms;
    if (got !== 840000) p.push('a seat whose settle runs five minutes behind reads ' + got + ', want the 840000 it wrote: a hunting seat does not rest');
    const own = await one(db, 'select public.hr_stamina_view($1, 0)', [B]);
    if (!own || own.hunting !== true || own.ms !== got) p.push('the seat\'s own stamina section says ' + JSON.stringify(own) + ' and its party ' + got);
    return p;
  },

  /* A second apply of 2027-02-18-party-truth.sql over its own state is byte-identical. */
  'PF-TRUTH-IDEM': async (chainDb) => {
    void chainDb;
    const { db } = await bootReplay({ upTo: TRUTH });
    const snap = async () => JSON.stringify([await inventory(db),
      (await db.query(`select p.oid::regprocedure::text f, md5(p.prosrc) h, coalesce(p.proacl::text, '') a from pg_proc p
                       where p.pronamespace = 'public'::regnamespace order by 1`)).rows,
      (await db.query('select proname, identity_args, grantee, note from public.hr_client_rpc_baseline order by 1, 2, 3')).rows,
      (await db.query('select key, fn, note from public.hr_state_sections order by 1')).rows]);
    const before = await snap();
    try { await db.exec(SRC(TRUTH)); } catch (e) { await db.close().catch(() => {}); return ['the second apply RAISED: ' + String(e.message).split('\n')[0]]; }
    const after = await snap();
    await db.close().catch(() => {});
    return before === after ? [] : ['a second apply moved the schema, a body, a grant or a row'];
  },

  /* A second apply of 2027-05-11-party-alone.sql over its own state is byte-identical: §0 accepts its own post-images, §4 closes
     nothing more, §5's probe rows roll back. */
  'PF-ALONE-IDEM': async (chainDb) => {
    void chainDb;
    const { db } = await bootReplay({ upTo: ALONE });
    const snap = async () => JSON.stringify([await inventory(db),
      (await db.query(`select p.oid::regprocedure::text f, md5(p.prosrc) h, coalesce(p.proacl::text, '') a from pg_proc p
                       where p.pronamespace = 'public'::regnamespace order by 1`)).rows,
      (await db.query('select proname, identity_args, grantee, note from public.hr_client_rpc_baseline order by 1, 2, 3')).rows,
      (await db.query('select id, closed_at from public.hunt_parties order by 1')).rows]);
    const before = await snap();
    try { await db.exec(SRC(ALONE)); } catch (e) { await db.close().catch(() => {}); return ['the second apply RAISED: ' + String(e.message).split('\n')[0]]; }
    const after = await snap();
    await db.close().catch(() => {});
    return before === after ? [] : ['a second apply moved the schema, a body, a grant or a party row'];
  },

  /* A second apply of 2027-04-09-own-hunt-nudge.sql over its own state is byte-identical, trigger definitions included. */
  'PF-OWN-IDEM': async (chainDb) => {
    void chainDb;
    const { db } = await bootReplay({ upTo: OWN });
    const snap = async () => JSON.stringify([await inventory(db),
      (await db.query(`select p.oid::regprocedure::text f, md5(p.prosrc) h, coalesce(p.proacl::text, '') a from pg_proc p
                       where p.pronamespace = 'public'::regnamespace order by 1`)).rows,
      (await db.query(`select c.relname::text r, t.tgname::text n, pg_get_triggerdef(t.oid) d from pg_trigger t join pg_class c on c.oid = t.tgrelid
                       where c.relnamespace = 'public'::regnamespace and not t.tgisinternal order by 1, 2`)).rows]);
    const before = await snap();
    try { await db.exec(SRC(OWN)); } catch (e) { await db.close().catch(() => {}); return ['the second apply RAISED: ' + String(e.message).split('\n')[0]]; }
    const after = await snap();
    await db.close().catch(() => {});
    return before === after ? [] : ['a second apply moved the schema, a body, a grant or a trigger'];
  },

  /* A second apply of 2027-04-10-own-hunt-nudge-once.sql over its own state is byte-identical, trigger definitions included. */
  'PF-ONCE-IDEM': async (chainDb) => {
    void chainDb;
    const { db } = await bootReplay({ upTo: ONCE });
    const snap = async () => JSON.stringify([await inventory(db),
      (await db.query(`select p.oid::regprocedure::text f, md5(p.prosrc) h, coalesce(p.proacl::text, '') a from pg_proc p
                       where p.pronamespace = 'public'::regnamespace order by 1`)).rows,
      (await db.query(`select c.relname::text r, t.tgname::text n, pg_get_triggerdef(t.oid) d from pg_trigger t join pg_class c on c.oid = t.tgrelid
                       where c.relnamespace = 'public'::regnamespace and not t.tgisinternal order by 1, 2`)).rows]);
    const before = await snap();
    try { await db.exec(SRC(ONCE)); } catch (e) { await db.close().catch(() => {}); return ['the second apply RAISED: ' + String(e.message).split('\n')[0]]; }
    const after = await snap();
    await db.close().catch(() => {});
    return before === after ? [] : ['a second apply moved the schema, a body, a grant or a trigger'];
  },

  'PF-M8': async (db) => {
    const names = ['hr_party_create', 'hr_party_invite', 'hr_party_accept', 'hr_party_kick', 'hr_party_leave', 'hr_party_hunt_stop'];
    const left = (await db.query(`select proname from pg_proc where pronamespace = 'public'::regnamespace and proname = any ($1)
                                  union all select proname from public.hr_client_rpc_baseline where proname = any ($1)`, [names])).rows;
    return left.length ? ['the dormant M8 verbs are still installed or baselined: ' + left.map((r) => r.proname).join(', ')] : [];
  },

  'PF-GRANT': async (db) => {
    const p = [];
    const can = (role, fn) => one(db, 'select has_function_privilege($1, $2, \'execute\')', [role, fn]);
    for (const fn of ['public.hr_hunt_party_invite(integer,text,uuid)', 'public.hr_hunt_party_invite_own(integer,integer,uuid)',
      'public.hr_hunt_party_disband(integer,uuid)', 'public.hr_hunt_party_start(integer,text,uuid)']) {
      if (!(await can('authenticated', fn))) p.push('authenticated cannot call ' + fn);
      if (await can('anon', fn)) p.push('anon can call ' + fn);
    }
    for (const fn of ['public.hr_hunt_party_sweep(integer)', 'public.hr_party_seat_own(uuid,integer,integer)', 'public.hr_party_drop(uuid,uuid,integer)',
      'public.hr_party_open(uuid,integer)', 'public.hr_party_seat_into(uuid,uuid,integer)', 'public.hr_party_away(uuid,integer,timestamp with time zone)',
      'public.hr_party_alone(uuid,uuid,integer)', 'public.hr_party_close_if_alone(uuid,boolean,uuid,integer)']) {
      if (await can('authenticated', fn) || await can('anon', fn)) p.push('a client role can call ' + fn);
    }
    if (await one(db, "select to_regprocedure('public.hr_hunt_party_start(integer,uuid)') is not null")) p.push('the ground-less start (int, uuid) is still installed');
    return p;
  },
};

/* Each mutant: [find, replace] in the migration that defines the body the chain END runs, and the arm that
   must go red. Only the statement carrying the anchor runs (see plantedStatements). */
const MUTANTS = [
  { arm: 'PF-NUDGE', file: OWN, why: 'an invite reaches nobody\'s open screen',
    find: '    perform public.hr_party_nudge(new.to_user, new.to_slot);\n', repl: '    perform 1;\n' },
  /* 1116: the rule it took back, and a loop */
  { arm: 'PF-NUDGE', file: OWNP, why: 'a party verb spares the caller\'s own other devices (2027-02-11\'s rule)',
    find: '    perform public.hr_hero_nudge(p_user, p_slot);\n', repl: '    if auth.uid() is not distinct from p_user then return; end if;\n    perform public.hr_hero_nudge(p_user, p_slot);\n' },
  { arm: 'PF-OWN-PARTY', file: OWNP, why: 'a party verb spares the caller\'s own other devices (2027-02-11\'s rule)',
    find: '    perform public.hr_hero_nudge(p_user, p_slot);\n', repl: '    if auth.uid() is not distinct from p_user then return; end if;\n    perform public.hr_hero_nudge(p_user, p_slot);\n' },
  { arm: 'PF-OWN-PARTY', fn: 'hr_load', why: 'a read nudges: two devices go round',
    find: '  perform public.hr_play_net_note(v_uid);\n', repl: '  perform public.hr_play_net_note(v_uid);\n  perform public.hr_party_nudge(v_uid, coalesce(p_slot, 0));\n' },
  { arm: 'PF-OWN-PARTY', file: OWN, why: 'a hero closed in every client is nudged by its own verb',
    find: "    if not exists (select 1 from public.character_presence cp\n                    where cp.user_id = p_user and cp.slot = p_slot\n"
      + "                      and cp.seen_at >  now() - interval '75 seconds'\n                      and cp.seen_at <= now() + interval '60 seconds') then return; end if;\n",
    repl: '' },
  { arm: 'PF-OWN-PARTY', file: OWN, why: 'an own nudge goes out with frames off',
    find: '    if not coalesce(v_on, false) then return; end if;\n', repl: '' },
  { arm: 'PF-NUDGE', file: OWN, why: 'a hero open in no client is nudged',
    find: "    if not exists (select 1 from public.character_presence cp\n                    where cp.user_id = p_user and cp.slot = p_slot\n"
      + "                      and cp.seen_at >  now() - interval '75 seconds'\n                      and cp.seen_at <= now() + interval '60 seconds') then return; end if;\n",
    repl: '' },
  /* qa 11-11: the bug itself. A hunt's open and close took the party verbs' rule, so the caller's own other clients heard nothing. */
  { arm: 'PF-OWN-NUDGE', file: ONCE, why: 'a hunt\'s open and close spare the caller\'s own other clients (2027-02-11\'s party rule)',
    find: '  perform public.hr_hero_nudge(new.user_id, new.slot);\n', repl: '  if auth.uid() is distinct from new.user_id then perform public.hr_hero_nudge(new.user_id, new.slot); end if;\n' },
  /* 2027-04-10: the bug the settle guard fixes. An end inside a settle was nudged on top of the frame its commit point sends. */
  { arm: 'PF-OWN-NUDGE', file: ONCE, why: 'a close inside a settle is nudged on top of its frame (two pushes)',
    find: "    if coalesce(current_setting('hr.frame_defer', true), '') <> '' and public.hr_frame_wanted(new.user_id, new.slot) then\n      return null;\n    end if;\n",
    repl: '    null;\n' },
  { arm: 'PF-OWN-NUDGE', file: OWN, why: 'a hunt start sends nothing',
    find: 'create or replace trigger hr_hunt_nudge_open after insert on public.hunt_sessions\n  for each row execute function public.hr_hunt_nudge_trg();',
    repl: 'drop trigger if exists hr_hunt_nudge_open on public.hunt_sessions;' },
  { arm: 'PF-OWN-NUDGE', file: OWN, why: 'a hunt end sends nothing',
    find: 'create or replace trigger hr_hunt_nudge_close after update of ended_at on public.hunt_sessions\n  for each row when (old.ended_at is null and new.ended_at is not null) execute function public.hr_hunt_nudge_trg();',
    repl: 'drop trigger if exists hr_hunt_nudge_close on public.hunt_sessions;' },
  { arm: 'PF-OWN-NUDGE', file: OWN, why: 'every session write nudges',
    find: 'create or replace trigger hr_hunt_nudge_close after update of ended_at on public.hunt_sessions\n  for each row when (old.ended_at is null and new.ended_at is not null) execute function public.hr_hunt_nudge_trg();',
    repl: 'create or replace trigger hr_hunt_nudge_close after update on public.hunt_sessions\n  for each row execute function public.hr_hunt_nudge_trg();' },
  { arm: 'PF-OWN-NUDGE', file: OWN, why: 'an ended session written again nudges',
    find: 'create or replace trigger hr_hunt_nudge_close after update of ended_at on public.hunt_sessions\n  for each row when (old.ended_at is null and new.ended_at is not null) execute function public.hr_hunt_nudge_trg();',
    repl: 'create or replace trigger hr_hunt_nudge_close after update of ended_at on public.hunt_sessions\n  for each row when (new.ended_at is not null) execute function public.hr_hunt_nudge_trg();' },
  { arm: 'PF-OWN-NUDGE', file: OWN, why: 'a client gone past the 75 s window is still nudged',
    find: "                      and cp.seen_at >  now() - interval '75 seconds'\n", repl: '' },
  { arm: 'PF-OWN-NUDGE', file: OWN, why: 'a nudge goes out with frames off',
    find: '    select c.frame_push into v_on from public.hr_tick_config c where c.id;\n    if not coalesce(v_on, false) then return; end if;\n', repl: '' },
  { arm: 'PF-INVITE', fn: 'hr_party_invite_core', why: 'the first invite needs a party made first',
    find: '      v_pid := public.hr_party_open(p_uid, p_slot);\n    end if;\n    select * into v_p',
    repl: "      return jsonb_build_object('ok', false, 'error', 'no_party');\n    end if;\n    select * into v_p" },
  /* 1707-party-closed-while-waiting.sql splices hr_party_seat_own, hr_party_invite_core and hr_hunt_party_leave last: their mutants plant in the live body */
  /* 2161-friend-seat-kept.sql: the bug by each of its two ways */
  { arm: 'PF-FRIEND-SEAT', fn: 'hr_party_seat_own', why: 'a hunting hero is planned out of a friend\'s party',
    find: '  if v_tp is not null and exists (select 1 from public.hunt_party_members m', repl: '  if false and exists (select 1 from public.hunt_party_members m' },
  { arm: 'PF-FRIEND-SEAT', fn: 'hr_company_seat_pending', why: 'a Start takes a planned hero out of a friend\'s party',
    find: 'm.party_id = v_own and m.user_id <> p_uid', repl: 'm.party_id = v_own and false' },
  { arm: 'PF-OWN', fn: 'hr_party_seat_own', why: 'an own character is not seated',
    find: '  perform public.hr_party_seat_into(v_pid, p_user, p_other);', repl: '  perform 1;' },
  /* Every refusal of hr_hunt_enter_for is hr_hunt_enter_check's since 2026-12-05-hunt-setup-per-ground.sql;
     hr_hunt_party_start judges each seat by hr_party_seat_ready since 2026-12-07-party-finder.sql; hr_party_seat_ready is restated
     last by 1322-account-privacy.sql, where its mutants plant. hr_hunt_enter_check is spliced since
     (2027-04-16-combat-training.sql), so its mutants plant in the chain end's body. */
  /* 1205-full-bag-stays-home.sql (fast-forward round 3 pass G), its line reworded by 2580-hunt-loot-to-storage.sql: full only when Storage is too */
  { arm: 'PF-BAGFULL', fn: 'hr_hunt_enter_check', why: 'a full bag walks in (the pass G repro)',
    find: '>= v_st.bank_cap\n     and public.hr_storage_room_used', repl: '>= v_st.bank_cap + 1000000\n     and public.hr_storage_room_used' },
  { arm: 'PF-BAGFULL', fn: 'hr_hunt_enter_check', why: 'a bag at its cap less one is refused too',
    find: '>= v_st.bank_cap\n     and public.hr_storage_room_used', repl: '>= v_st.bank_cap - 1\n     and public.hr_storage_room_used' },
  { arm: 'PF-OWN', fn: 'hr_hunt_enter_check', why: 'a ground-less party matches any hunt',
    find: '    if v_ph is distinct from p_hunt then\n      return jsonb_build_object(\'ok\', false, \'error\', \'party_hunt_mismatch\'',
    repl: '    if v_ph <> p_hunt then\n      return jsonb_build_object(\'ok\', false, \'error\', \'party_hunt_mismatch\'' },
  { arm: 'PF-DISBAND', file: TRUTH, why: 'the party is disbanded mid-hunt',
    find: "  if exists (select 1 from public.hunt_sessions h where h.instance_id = v_pid and h.ended_at is null) then\n    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'party_hunting')); end if;\n  -- PARTY-TRUTH (2027-02-18-party-truth.sql): every other seat hears",
    repl: '  -- PARTY-TRUTH (2027-02-18-party-truth.sql): every other seat hears' },
  { arm: 'PF-START', file: PRIVACY, why: 'the start marches an away member in',
    find: '  if p_user is distinct from p_leader and public.hr_party_away(p_user, p_slot, p_joined) then',
    repl: '  if false then' },
  { arm: 'PF-START', fn: 'hr_hunt_party_start', why: 'the start never writes the leader\'s ground',
    find: '    update public.hunt_parties set hunt_id = p_hunt where id = v_pid and hunt_id is distinct from p_hunt;', repl: '    perform 1;' },
  /* QA pass 15 B: "Hunt not started. Corwenna is away." while Carry on had gone without her */
  { arm: 'PF-START', fn: 'hr_hunt_party_start', why: 'an away seat holds the start back again (QA pass 15 B)',
    find: "      if v_why->>'error' = 'away' then", repl: '      if false then' },
  { arm: 'PF-START', fn: 'hr_hunt_party_start', why: 'the seat left in town is not named to the leader',
    find: "      || case when jsonb_array_length(v_left) > 0 then jsonb_build_object('left', v_left) else '{}'::jsonb end;", repl: ';' },
  { arm: 'PF-START', fn: 'hr_hunt_party_start', why: 'a here seat that cannot go is left behind too',
    find: '      if coalesce(v_r->>\'ok\', \'false\') = \'true\' then v_n := v_n + 1;\n      else v_not', repl: '      if true then v_n := v_n + 1;\n      else v_not' },
  { arm: 'PF-LEADER', fn: 'hr_hunt_enter', why: 'a member opens the party\'s ground with nobody on it',
    find: "         and not (v_p.leader_user = v_uid and v_p.leader_slot = p_slot)\n", repl: "         and false\n" },
  { arm: 'PF-LEADER', fn: 'hr_hunt_enter', why: 'a member cannot join a hunt the party is on',
    find: "         and not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null) then\n        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_party_leader')); end if;",
    repl: "         then\n        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_party_leader')); end if;" },
  { arm: 'PF-KEEP', why: 'the sweep drops a seat the moment it is away',
    find: "returns interval language sql immutable set search_path = public, pg_catalog as $$ select interval '10 minutes' $$;",
    repl: "returns interval language sql immutable set search_path = public, pg_catalog as $$ select interval '75 seconds' $$;" },
  /* (the sweep proves "not hunting" twice, in its scan and again under the party lock: the mutant drops both) */
  { arm: 'PF-KEEP', fn: 'hr_hunt_party_sweep', why: 'the sweep drops a hunter',
    find: '     where not exists (select 1 from public.hunt_sessions h where h.user_id = m.user_id and h.slot = m.slot and ', repl: '     where not exists (select 1 from public.hunt_sessions h where h.user_id = m.user_id and h.slot = m.slot and false and ',
    also: ['       and not exists (select 1 from public.hunt_sessions h where h.user_id = m.user_id and h.slot = m.slot and ', '       and not exists (select 1 from public.hunt_sessions h where h.user_id = m.user_id and h.slot = m.slot and false and '] },
  /* 1587-friends-stay-grouped.sql: how long a seat is kept is hr_party_seat_keep_of's, for the sweep's scan, its proof under the lock and the view */
  { arm: 'PF-OWN-AWAY', fn: 'hr_party_seat_keep_of', why: 'a night away breaks up an own party (the report)',
    find: "then interval '30 days'", repl: 'then public.hr_party_seat_keep()' },
  { arm: 'PF-OWN-AWAY', fn: 'hr_party_seat_keep_of', why: 'an own party nobody comes back to stands for ever',
    find: "then interval '30 days'", repl: "then interval '300 days'" },
  { arm: 'PF-OWN-AWAY', fn: 'hr_party_seat_keep_of', why: 'a stranger\'s party waits on an away account\'s two heroes',
    find: 'when public.hr_party_is_own(p_party, p_user) then', repl: 'when true then' },
  { arm: 'PF-FRIENDS-STAY', fn: 'hr_party_seat_keep_of', why: 'a night away breaks up two friends (the report)',
    find: "then interval '48 hours'", repl: 'then public.hr_party_seat_keep()' },
  { arm: 'PF-FRIENDS-STAY', fn: 'hr_party_seat_keep_of', why: 'a stranger is kept as a friend is',
    find: ' and public.hr_social_friends(p_user, m.user_id)', repl: '' },
  { arm: 'PF-FRIENDS-STAY', fn: 'hr_hunt_party_sweep', why: 'the party waits on a leader who is not here',
    find: 'if public.hr_party_lead_pass(v_l.id, public.hr_party_seat_keep()) then', repl: 'if false then' },
  { arm: 'PF-FRIENDS-STAY', fn: 'hr_party_lead_heir', why: 'a stranger leads',
    find: 'public.hr_social_friends(p_leader, p_user)', repl: 'true' },
  { arm: 'PF-FRIENDS-STAY', fn: 'hr_party_notice_keep', why: 'the old leader reads nothing in the morning',
    find: "interval '48 hours'", repl: "interval '1 hour'" },
  { arm: 'PF-FRIENDS-STAY', fn: 'hr_party_lead_pass', why: 'the lead passes in the middle of a hunt',
    find: ' or exists (select 1 from public.hunt_sessions h where h.instance_id = p_party and h.ended_at is null)', repl: '' },
  { arm: 'PF-OWN-AWAY', fn: 'hr_hunt_party_sweep', why: 'two that lapse out of a friend\'s party are split up',
    find: 'if not v_own and cardinality(v_slots) > 1 then', repl: 'if false then' },
  { arm: 'PF-GRANT', file: OWNSTAYS, why: 'the sweep is granted to authenticated',
    find: 'revoke execute on function public.hr_hunt_party_sweep(int) from public, anon, authenticated, service_role;',
    repl: 'revoke execute on function public.hr_hunt_party_sweep(int) from public, anon, service_role;\ngrant execute on function public.hr_hunt_party_sweep(int) to authenticated;' },
];

/* Security's reopen must-fixes (2026-10-29-party-security.sql). */
MUTANTS.push(
  { arm: 'PF-TOWN', fn: 'hr_hunt_enter_check', why: 'a member at town work refuses the start',
    find: "  if v_st.active_kind not in ('gather', 'artisan', 'training') and v_st.active_kind <> 'idle' then",
    repl: "  if v_st.active_kind <> 'idle' then" },
  /* hr_party_join_for: 1059-no-party-finder.sql writes it last whole (no listing argument) and 2730-training-in-town.sql SPLICES it: planted in the live body */
  { arm: 'PF-BLOCK', fn: 'hr_party_join_for', why: 'an accept ignores a member’s block',
    find: "  if exists (select 1 from public.hunt_party_members m where m.party_id = p_party and m.user_id <> p_uid\n               and public.hr_social_blocked(p_uid, m.user_id)) then",
    repl: '  if false then' },
  { arm: 'PF-BLOCK', fn: 'hr_party_invite_core', why: 'an invite ignores a member’s block',
    find: 'and m.user_id <> p_t_user and public.hr_social_blocked(p_t_user, m.user_id))) then', repl: 'and false)) then' },
  { arm: 'PF-RESTART', fn: 'hr_hunt_enter_for', why: '[#60] a restarted party instance keeps its first hunt\'s density and strikes',
    find: '                                       density = null, refusals = 0, version = version + 1\n',
    repl: '                                       version = version + 1\n' },
  /* hr_danger_freeze: 1117-boss-room-risk.sql writes it last whole and 1562-world-boss.sql SPLICES it (the world boss's opening step): planted in the live body */
  { arm: 'PF-RESTART', fn: 'hr_danger_freeze', why: '[QA12] a room\'s Risk is written while the last ground\'s still stands',
    find: 'v_ls, new.slot), v_i.hunt_id);\n', repl: 'v_ls, new.slot), v_i.hunt_id);\n  if v_room is distinct from v_i.room_risk then update public.hunt_instances set room_risk = v_room where id = new.instance_id; end if;\n' },
  /* the kick's body as the chain ends it: 1191-leave-one-hero.sql splices it in place (its close is hr_hunt_close_at, the Leave's) */
  { arm: 'PF-KICK', fn: 'hr_hunt_party_kick', why: 'a removed member\'s invitations stay open',
    find: '  delete from public.hunt_party_invites where party_id = v_pid and from_user = v_t.user_id and from_slot = v_t.slot;\n', repl: '' },
  { arm: 'PF-KICK-HUNT', fn: 'hr_hunt_party_kick', why: 'a kicked hunter keeps hunting and sharing',
    find: '  if v_s.id is not null and v_s.instance_id = v_pid then\n    v_leaving := true;', repl: '  if false then\n    v_leaving := true;' },
  { arm: 'PF-KICK-HUNT', fn: 'hr_hunt_party_kick', why: 'a kick lands a walking hunter at now(), not at the close its own Leave lands at',
    find: '      update public.hunt_sessions set leave_at = public.hr_hunt_close_at(v_s.id), version = version + 1,\n             removed_by_user',
    repl: '      update public.hunt_sessions set leave_at = now(), version = version + 1,\n             removed_by_user' },
);

/* The party says what the server knows (2027-02-18-party-truth.sql, blind panel 2026-11-01). */
MUTANTS.push(
  { arm: 'PF-ROLE', fn: 'hr_hunt_party_view', why: 'the view reads a fixed weapon, not what is worn',
    find: "    select m.user_id, m.slot, m.seat::int as seat, public.hr_hunt_weapon_of(m.user_id, m.slot) as weapon, h.id as sid,",
    repl: "    select m.user_id, m.slot, m.seat::int as seat, 'shield'::text as weapon, h.id as sid," },
  /* hr_party_nudge_trg runs OWN's body (the hunt_sessions branch went to hr_hunt_nudge_trg): its mutants plant there. */
  { arm: 'PF-ROLE', file: OWN, why: 'a swap of weapon reaches no seat-mate\'s screen',
    find: "    if v_party is null then return null; end if;\n  elsif tg_table_name = 'hunt_party_members' then", repl: "    return null;\n  elsif tg_table_name = 'hunt_party_members' then" },
  { arm: 'PF-ROLE', file: OWN, why: 're-writing the same weapon nudges',
    find: "      if tg_op = 'UPDATE' and new.item_id is not distinct from old.item_id then return null; end if;\n", repl: '' },
  { arm: 'PF-ROLE', file: OWN, why: 'any worn slot nudges',
    find: "      if new.equip_slot not in ('weapon', 'shield') then return null; end if;\n", repl: '' },
  { arm: 'PF-CROSS', fn: 'hr_party_join_for', why: 'a party of one refuses a Join: the crossing invite is a dead end again',
    find: "(v_own = p_party or exists (select 1 from public.hunt_party_members m where m.party_id = v_own\n                                                         and (m.user_id, m.slot) is distinct from (p_uid, p_slot)))",
    repl: '(true)' },
  { arm: 'PF-CROSS', fn: 'hr_party_join_for', why: 'a hero with company walks out on it for an invite',
    find: "(v_own = p_party or exists (select 1 from public.hunt_party_members m where m.party_id = v_own\n                                                         and (m.user_id, m.slot) is distinct from (p_uid, p_slot)))",
    repl: '(v_own = p_party)' },
  { arm: 'PF-NOTICE', file: TRUTH, why: 'a refused invite tells nobody',
    find: "  perform public.hr_party_notice(v_from, v_from_slot, 'declined', v_uid, p_slot);\n", repl: '' },
  { arm: 'PF-NOTICE', fn: 'hr_hunt_party_kick', why: 'a removed hero is told nothing',
    find: "  perform public.hr_party_notice(v_t.user_id, v_t.slot, 'removed', v_uid, p_slot);\n", repl: '' },
  { arm: 'PF-NOTICE', file: TRUTH, why: 'a closed party tells no seat',
    find: "    perform public.hr_party_notice(v_m.user_id, v_m.slot, 'disbanded', v_uid, p_slot);\n", repl: '    perform 1;\n' },
  { arm: 'PF-NOTICE', fn: 'hr_hunt_party_leave', why: 'a leaver tells no seat',
    find: "    perform public.hr_party_notice(v_m.user_id, v_m.slot, 'left', v_uid, p_slot);\n", repl: '    perform 1;\n' },
  { arm: 'PF-NOTICE', fn: 'hr_hunt_party_sweep', why: 'a lost seat tells nobody',
    find: "        perform public.hr_party_notice(v_o.user_id, v_o.slot, 'dropped', v_m.user_id, v_slot);\n", repl: '        perform 1;\n' },
  { arm: 'PF-NOTICE', file: OWN, why: 'a decline reaches no idle inviter\'s screen',
    find: "    perform public.hr_party_nudge(new.user_id, new.slot);\n    return null;\n  elsif tg_table_name = 'player_equipment' then", repl: "    return null;\n  elsif tg_table_name = 'player_equipment' then" },
  { arm: 'PF-NOTICE', fn: 'hr_party_notice', why: 'an account is told of its own move',
    find: ' or p_actor_slot is null or p_user = p_actor then return; end if;', repl: ' or p_actor_slot is null then return; end if;' },
  { arm: 'PF-NOTICE', fn: 'hr_party_notice', why: 'a hero\'s notices pile up',
    find: "       and (n.at <= now() - public.hr_party_notice_keep(n.kind)\n            or n.id in (select o.id from public.party_notices o where o.user_id = p_user and o.slot = p_slot order by o.at desc, o.id offset 15));",
    repl: "       and (n.at <= now() - public.hr_party_notice_keep(n.kind));" },
  { arm: 'PF-NOTICE', fn: 'hr_party_notice', why: 'every kind of notice carries a Risk',
    find: 'p_risk text DEFAULT NULL::text)', repl: "p_risk text DEFAULT 'bold'::text)" },
  { arm: 'PF-NOTICE', fn: 'hr_party_notices_view', why: 'the section shows a notice past its hour',
    find: "where n.user_id = p_user and n.slot = p_slot and n.at > now() - public.hr_party_notice_keep(n.kind)", repl: 'where n.user_id = p_user and n.slot = p_slot' },
  { arm: 'PF-WARN', fn: 'hr_hunt_party_warn', why: 'a member can warn the party',
    find: "  if not (v_p.leader_user = v_uid and v_p.leader_slot = p_slot) then\n    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_leader')); end if;\n", repl: '' },
  { arm: 'PF-WARN', fn: 'hr_hunt_party_warn', why: 'a seat at the floor is warned',
    find: '       or (not v_kills and v_lv < v_floor) then\n', repl: '       or (not v_kills and v_lv <= v_floor) then\n' },
  { arm: 'PF-WARN', fn: 'hr_hunt_party_warn', why: 'the seat under the floor is never told',
    find: '       or (not v_kills and v_lv < v_floor) then\n', repl: '       or false then\n' },
  /* 1912-party-told-before-bold.sql: a ground on Bold is told whatever the Level */
  { arm: 'PF-TOLD', fn: 'hr_hunt_party_warn', why: 'a friend in range hears nothing of a pick on Bold',
    find: '    if (v_kills and not exists (select 1 from public.hunt_sessions h', repl: '    if (false and not exists (select 1 from public.hunt_sessions h' },
  /* the Risk in the notice (1112-party-notice-risk.sql, 12-targets 12) */
  { arm: 'PF-WARN-RISK', fn: 'hr_hunt_party_warn', why: 'the Risk is read from the member\'s plan',
    find: 'where hp.user_id = v_p.leader_user and hp.slot = v_p.leader_slot;', repl: 'where hp.user_id <> v_uid and hp.user_id in (select m.user_id from public.hunt_party_members m where m.party_id = v_pid) limit 1;' },
  { arm: 'PF-WARN-RISK', fn: 'hr_hunt_party_warn', why: 'a leader who named no stance tells no Risk',
    find: '    if v_risk is null then select r.default_risk into v_risk from public.hr_danger_rules r where r.id; end if;\n', repl: '' },
  { arm: 'PF-WARN-RISK', fn: 'hr_hunt_party_warn', why: 'a stance the catalogue does not hold reaches a member',
    find: '    if not exists (select 1 from public.hr_danger_stances s where s.risk = v_risk) then v_risk := null; end if;\n', repl: '' },
  { arm: 'PF-WARN-RISK', fn: 'hr_hunt_party_warn', why: 'a ground off the scale names a Risk',
    find: '  if exists (select 1 from public.hr_danger_grounds g where g.hunt_id = p_hunt) then\n', repl: '  if true then\n' },
  { arm: 'PF-WARN-RISK', fn: 'hr_hunt_party_warn', why: 'the notice is written without its Risk',
    find: "v_uid, p_slot, p_hunt, v_risk);\n", repl: 'v_uid, p_slot, p_hunt);\n' },
  /* hr_danger_stances.break_off decides who is told (1117-boss-room-risk.sql) */
  { arm: 'PF-WARN-RISK', fn: 'hr_hunt_party_warn', why: 'a hunt past the safe Depth tells nobody',
    find: '  v_kills := exists (select 1 from public.hr_danger_stances s where s.risk = v_risk and not s.break_off);\n', repl: '  v_kills := false;\n' },
  { arm: 'PF-WARN-RISK', fn: 'hr_hunt_party_warn', why: 'a room on a safe Risk warns',
    find: 's.risk = v_risk and not s.break_off);\n  -- FAR-PICK', repl: 's.risk = v_risk);\n  -- FAR-PICK' },
  { arm: 'PF-WARN-RISK', fn: 'hr_party_notices_view', why: 'the section drops the Risk',
    find: "'hunt', n.hunt_id, 'risk', n.risk) as j", repl: "'hunt', n.hunt_id) as j" },
  /* 1912-party-told-before-bold.sql: the Start waits for the friend it told; a join on a higher Risk than it was shown is refused */
  { arm: 'PF-TOLD', fn: 'hr_party_told_ms', why: 'the Start goes before the friend is told',
    find: 'select case when min(n.at) is null then null', repl: 'select case when min(n.at) is null then 0' },
  { arm: 'PF-TOLD', fn: 'hr_party_told_ms', why: 'a line that is gone still counts',
    find: " and n.at > now() - interval '2 minutes'", repl: '' },
  { arm: 'PF-TOLD', fn: 'hr_party_told_ms', why: 'the friend has no time to read it',
    find: "when coalesce(min(n.read_at), min(n.at)) + interval '10 seconds' > now() then", repl: "when min(n.at) + interval '0 seconds' > now() then" },
  { arm: 'PF-TOLD', fn: 'hr_party_told_ms', why: 'the ten seconds run from the writing, not the reading',
    find: "when coalesce(min(n.read_at), min(n.at)) + interval '10 seconds' > now() then", repl: "when min(n.at) + interval '10 seconds' > now() then" },
  { arm: 'PF-TOLD', fn: 'hr_party_told_ms', why: 'a friend whose page never read it is taken in',
    find: 'when min(n.read_at) is null then -1 else 0 end', repl: 'else 0 end' },
  { arm: 'PF-TOLD', fn: 'hr_party_told_read', why: 'another hero\'s page is taken for this one\'s',
    find: ' and n.slot = any (p_slots)', repl: '' },
  { arm: 'PF-TOLD', fn: 'hr_party_told_read', why: 'a line eight newer ones pushed off the page counts as read',
    find: "x->>'id' = n.id::text", repl: 'true' },
  { arm: 'PF-TOLD', fn: 'hr_load', why: 'the read a line\'s nudge makes is no receipt',
    find: '  perform public.hr_party_told_read(v_uid, array[coalesce(p_slot, 0)]);', repl: '' },
  { arm: 'PF-TOLD', fn: 'hr_boot', why: 'a page that reloaded has read nothing',
    find: '  perform public.hr_party_told_read(v_uid, v_open);', repl: '' },
  { arm: 'PF-TOLD', fn: 'hr_hunt_party_start', why: 'a second ground\'s line stands beside the first',
    find: "      delete from public.party_notices n where n.user_id = v_m.user_id and n.slot = v_m.slot and n.kind = 'ground_warn' and n.actor_user = v_uid and n.actor_slot = p_slot;\n", repl: '' },
  /* 3260-start-kept.sql: the Start the page never pressed again */
  { arm: 'PF-KEPT', fn: 'hr_hunt_party_start', why: 'the press is not kept (the finding)',
    find: 'if v_n < 3 and exists', repl: 'if false and exists' },
  { arm: 'PF-KEPT', fn: 'hr_hunt_party_start', why: 'a press nobody hears is kept for good',
    find: 'if v_n < 3 and exists', repl: 'if exists' },
  ...['boss_call', 'boss_hall', 'tower', 'world_boss', 'clan_boss'].map((d) => ({ arm: 'PF-KEPT', fn: 'hr_hunt_party_start', why: 'a Start of the ' + d + ' door is kept, and its price or entry rule passed by',
    find: "current_setting('hr." + d + "', true)", repl: "''" })),
  { arm: 'PF-KEPT', fn: 'hr_hunt_party_start', why: 'the page\'s own press leaves the kept one standing',
    find: '  delete from public.hunt_start_kept k where k.user_id = v_uid and k.slot = p_slot;\n', repl: '' },
  { arm: 'PF-KEPT', fn: 'hr_hunt_party_start', why: 'the server presses before the page had its turn',
    find: '(v_wait + 8000)', repl: '(v_wait)' },
  { arm: 'PF-KEPT', fn: 'hr_start_kept_sweep', why: 'a press before its time',
    find: 'where k.due_at <= now()', repl: 'where true' },
  { arm: 'PF-KEPT', fn: 'hr_start_kept_sweep', why: 'a press two minutes old still goes',
    find: "v_k.pressed_at < now() - interval '2 minutes'", repl: 'false' },
  { arm: 'PF-KEPT', fn: 'hr_start_kept_sweep', why: 'a dropped pick still starts',
    find: 'or not exists (select 1 from public.party_notices n', repl: 'or false and not exists (select 1 from public.party_notices n' },
  { arm: 'PF-KEPT', fn: 'hr_start_kept_sweep', why: 'a press on Bold starts on another Risk',
    find: 'is distinct from v_k.risk', repl: 'is null' },
  { arm: 'PF-KEPT', fn: 'hr_start_kept_sweep', why: 'a busy moment loses the press',
    find: "if v_r->>'error' in ('rate_limited', 'intent_in_flight') then", repl: 'if false then' },
  { arm: 'PF-KEPT', fn: 'hr_start_kept_sweep', why: 'a press that raised is asked every ten seconds from the top of the line',
    find: "      raise warning 'hr_start_kept_sweep: % for %/%', sqlerrm, v_k.user_id, v_k.slot;\n      update public.hunt_start_kept k set due_at = now() + interval '10 seconds'", repl: "      update public.hunt_start_kept k set due_at = k.due_at" },
  { arm: 'PF-KEPT', fn: 'hr_start_kept_sweep', why: 'the leader\'s account stays on the sweep\'s own transaction',
    find: "set_config('request.jwt.claims', coalesce(v_claims, ''), true)", repl: "set_config('request.jwt.claims', current_setting('request.jwt.claims', true), true)" },
  /* 2130-party-start-rules.sql: whose press a friend goes on after a death, and what a Start's receipt names */
  { arm: 'PF-OWN-PRESS', fn: 'hr_hunt_party_start', why: 'the leader\'s next Start takes the friend it lost',
    find: 'if v_id is not null then\n          v_left', repl: 'if false then\n          v_left' },
  { arm: 'PF-OWN-PRESS', fn: 'hr_hunt_party_start', why: 'the friend is told on every Start',
    find: "and n.kind = 'stayed'", repl: 'and false' },
  { arm: 'PF-OWN-PRESS', fn: 'hr_hunt_open_session', why: 'twenty hunts later the death is forgotten',
    find: "     and h.id is distinct from (select public.hr_own_press_due(p_user, p_slot, '-infinity'))", repl: '' },
  { arm: 'PF-OWN-PRESS', fn: 'hr_hunt_open_session', why: 'the hunt that names a kept one is let go',
    find: "and coalesce(h.after_done->>'session', '') not in (", repl: "and '' not in (" },
  { arm: 'PF-OWN-PRESS', fn: 'hr_own_press_due', why: 'a fall in the Tower counts as a death',
    find: 'and c.death_loss_pm = 0', repl: 'and false' },
  { arm: 'PF-OWN-PRESS', fn: 'hr_own_press_due', why: 'its own Join changes nothing',
    find: 'and o.started_by_user is null', repl: 'and false' },
  { arm: 'PF-OWN-PRESS', fn: 'hr_hunt_party_start', why: 'one key answers for every ground',
    find: "c_verb || ':' || coalesce(left(p_hunt, 64), '')", repl: 'c_verb', also: ["c_verb || ':' || p_hunt, v_r", 'c_verb, v_r'] },
  { arm: 'PF-SHOWN', fn: 'hr_hunt_enter', why: 'a join is let in on a Risk it was not shown',
    find: 'if public.hr_party_risk_above(v_party, v_uid, p_risk) then', repl: 'if false then' },
  { arm: 'PF-SHOWN', fn: 'hr_hunt_restart', why: 'a planned hero\'s Hunt Again asks no Risk',
    find: 'if public.hr_party_risk_above(public.hr_hunt_party_of(v_uid, p_slot), v_uid, p_risk) then', repl: 'if false then' },
  { arm: 'PF-SHOWN', fn: 'hr_party_risk_above', why: 'a hunt that fell to a lower Risk is refused',
    find: 's.rank > coalesce(k.rank, -1)', repl: 's.rank <> coalesce(k.rank, -1)' },
  { arm: 'PF-SHOWN', fn: 'hr_party_risk_above', why: 'a press that names no Risk is never judged',
    find: '(p_shown is not null or not s.break_off)', repl: 'p_shown is not null' },
  { arm: 'PF-SHOWN', fn: 'hr_party_hunt_risk', why: 'a hunt past Depth 25 says nobody dies there',
    find: 'coalesce(i.depth_limit, r.depth_limit_start) <= r.depth_limit_start', repl: 'true' },
  { arm: 'PF-SHOWN', fn: 'hr_party_hunt_risk', why: 'a hunt\'s Risk is always the default',
    find: 'else g.risk end', repl: 'else r.default_risk end' },
  /* 1115-far-pick-taken-back.sql: the pick and its notice are one */
  { arm: 'PF-PICK', fn: 'hr_hunt_party_warn', why: 'a pick the member is not under takes nothing back (the bug)',
    find: "       and n.kind = 'ground_warn' and n.actor_user = v_uid and n.actor_slot = p_slot\n", repl: "       and n.kind = 'ground_warn' and n.actor_user = v_uid and n.actor_slot = p_slot and false\n" },
  { arm: 'PF-PICK', fn: 'hr_hunt_party_warn', why: 'a notice taken back never reaches the seat\'s open screen',
    find: '      perform public.hr_party_nudge(v_m.user_id, v_m.slot);\n', repl: '      null;\n' },
  { arm: 'PF-PICK', fn: 'hr_hunt_party_warn', why: 'every seat at the floor is nudged by every pick',
    find: '    elsif v_m.seat = any (v_back) then\n', repl: '    else\n' },
  { arm: 'PF-PICK', fn: 'hr_hunt_party_warn', why: 'dropping the pick is refused as no ground',
    find: '  if p_hunt is not null and not exists (select 1 from public.hr_hunt_grounds', repl: '  if not exists (select 1 from public.hr_hunt_grounds' },
  { arm: 'PF-PICK', fn: 'hr_hunt_party_warn', why: 'a drop takes every kind of notice the leader wrote',
    find: "       and n.kind = 'ground_warn' and n.actor_user = v_uid", repl: '       and n.actor_user = v_uid' },
  { arm: 'PF-PICK', fn: 'hr_hunt_party_warn', why: 'a drop takes another actor\'s notice',
    find: ' and n.actor_user = v_uid and n.actor_slot = p_slot\n', repl: '\n' },
  { arm: 'PF-PICK', fn: 'hr_hunt_party_warn', why: 'a member can drop the leader\'s pick',
    find: "  if not (v_p.leader_user = v_uid and v_p.leader_slot = p_slot) then\n    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_leader')); end if;\n", repl: '' },
  { arm: 'PF-PICK', fn: 'hr_hunt_party_warn', why: 'a replayed drop takes a newer pick back',
    find: "  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);\n  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;\n", repl: "  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);\n" },
  { arm: 'PF-PICK', fn: 'hr_party_notices_view', why: 'a pick outlives its line',
    find: "(n.at > now() - interval '2 minutes'\n            and exists", repl: '(exists' },
  { arm: 'PF-PICK', fn: 'hr_party_notices_view', why: 'a pick of a party the hero left is listed',
    find: "                           and p.leader_user = n.actor_user and p.leader_slot = n.actor_slot)))", repl: ') or true))' },
  /* `fn`: planted into the LIVE body. TRUTH wrote this hr_hunt_view; 2027-03-12-boss-call.sql splices its CALL-OUT key into it
     (an anchored replace), so the body that runs is text no single file holds. */
  { arm: 'PF-END-WHY', fn: 'hr_hunt_view', why: 'a cascaded hero is named as the cause',
    find: "         and o.end_reason <> all (array['party_member_died', 'party_member_left'])\n", repl: '' },
  { arm: 'PF-END-WHY', fn: 'hr_hunt_party_view', why: 'a seat\'s whole stamina pool is shown',
    find: 'case when v_stam <= 900000 then', repl: 'case when v_stam is not null then' },
  { arm: 'PF-END-WHY', fn: 'hr_hunt_party_view', why: 'a seat in town is read too: its stored pool warns the party',
    find: 'v_stam := case when v_r.sid is not null then public.hr_stamina_of(', repl: 'v_stam := case when true then public.hr_stamina_of(' },
);

/* A PARTY OF ONE WITH NOTHING TO WAIT FOR IS NO PARTY (2027-05-11-party-alone.sql, the full-game sweep's A9): each rule, dropped. */
MUTANTS.push(
  { arm: 'PF-ALONE', fn: 'hr_hunt_party_leave', why: '[A9] a leave leaves a party of one (the finding)',
    find: '  if not public.hr_party_close_if_alone(v_pid, true, v_uid, p_slot) then\n', repl: '  if true then\n' },
  { arm: 'PF-ALONE', fn: 'hr_hunt_party_leave', why: 'a leave pushes the seat it leaves alone twice (the seat that went, then its own)',
    find: '  if not public.hr_party_close_if_alone(v_pid, true, v_uid, p_slot) then\n    delete from public.hunt_party_members where party_id = v_pid and user_id = v_uid and slot = p_slot;\n',
    repl: '  delete from public.hunt_party_members where party_id = v_pid and user_id = v_uid and slot = p_slot;\n  if not public.hr_party_close_if_alone(v_pid) then\n' },
  { arm: 'PF-ALONE', fn: 'hr_hunt_party_sweep', why: 'a lost seat pushes the seat it leaves alone twice (the drop, then the pass)',
    find: '      if not public.hr_party_close_if_alone(v_m.party_id, true, v_m.user_id, v_slot) then\n', repl: '      if true then\n' },
  { arm: 'PF-ALONE', fn: 'hr_hunt_party_kick', why: 'a kick leaves its leader in a party of one',
    find: "  perform public.hr_party_close_if_alone(v_pid);\n  v_r := jsonb_build_object('ok', true, 'leaving'", repl: "  v_r := jsonb_build_object('ok', true, 'leaving'" },
  { arm: 'PF-ALONE', fn: 'hr_hunt_party_sweep', why: 'the sweep never closes a party alone now (a declined invite, a listing taken down)',
    find: '     where p.closed_at is null and public.hr_party_alone(p.id)\n     order by p.created_at, p.id\n     limit greatest',
    repl: '     where false\n     order by p.created_at, p.id\n     limit greatest' },
  /* hr_party_alone runs 1059-no-party-finder.sql's splice of ALONE's body (no listing to wait for): planted in the live body. */
  { arm: 'PF-ALONE', fn: 'hr_party_alone', why: 'a party waiting on a live invite is closed',
    find: '\n                     and not exists (select 1 from public.hunt_party_invites i\n                                      where i.party_id = p.id and i.created_at > now() - public.hr_party_invite_ttl()) end',
    repl: ' end' },
  { arm: 'PF-ALONE', fn: 'hr_party_alone', why: 'a party is closed under its running hunt',
    find: '                     and not exists (select 1 from public.hunt_sessions h where h.instance_id = p.id and ', repl: '                     and not exists (select 1 from public.hunt_sessions h where h.instance_id = p.id and false and ' },
  /* hr_hunt_after_start: ALONE writes it last whole and 1575-stamina-to-work.sql SPLICES it (a hunt's last town job): planted in the live body */
  { arm: 'PF-ALONE', fn: 'hr_hunt_after_start', why: '[A9] the deferred after-hunt start reads a party of one (the browser closed)',
    find: '    perform public.hr_party_close_if_alone(public.hr_hunt_party_of(v_s.user_id, v_s.slot), false);\n', repl: '' },
);

/* A seat's low stamina is its POOL (2027-04-26-party-stamina-truth.sql; the full-game audit's F7, 2026-11-15). */
MUTANTS.push(
  { arm: 'PF-STAMINA-POOL', fn: 'hr_hunt_party_view', why: '[F7] the party reads the stored column again, so a rested seat reads empty',
    find: 'then public.hr_stamina_of(v_r.user_id, v_r.slot, v_r.settled_to) end;',
    repl: 'then (select q.stamina_ms from public.player_state q where q.user_id = v_r.user_id and q.slot = v_r.slot) end;' },
  { arm: 'PF-STAMINA-POOL', fn: 'hr_hunt_party_view', why: 'a hunting seat is rested to now(): a settle running behind hides the warning',
    find: 'then public.hr_stamina_of(v_r.user_id, v_r.slot, v_r.settled_to) end;', repl: 'then public.hr_stamina_of(v_r.user_id, v_r.slot, now()) end;' },
);

/* THE BODY THAT RUNS. A mutant runs ONE statement of its file on the chain end: the function create that carries
   its anchor (or the anchor itself, a whole statement such as a grant). Re-applying whole files put back bodies a
   later file restated: 2026-12-07-party-finder.sql re-signed hr_hunt_party_list, so a re-applied 3-argument one
   made every list call ambiguous, and the enter/start mutants planted bodies nothing runs any more. A function is
   planted only while the chain end runs THIS file's body of it; a later restatement fails the mutant by name. */
const CREATE_FN = /create\s+or\s+replace\s+function\s+public\.(\w+)\s*\(/gi;
function statementAt(text, at) {
  let fn = null;
  for (const m of text.matchAll(CREATE_FN)) {
    if (m.index > at) break;
    const open = /\$(\w*)\$/.exec(text.slice(m.index));
    if (!open) continue;
    const bodyAt = m.index + open.index + open[0].length;
    const close = text.indexOf(open[0], bodyAt);
    const end = close < 0 ? -1 : text.indexOf(';', close + open[0].length);
    if (end >= at) fn = { name: m[1], start: m.index, end: end + 1, body: text.slice(bodyAt, close) };
  }
  return fn;
}
/** [{ name|null, body|null, sql }] in file order: each statement an edit touches, planted (or as shipped). */
function plantedStatements(text, edits, plant = true) {
  const out = new Map();
  for (const [x, r] of edits) {
    const at = text.indexOf(x);
    if (at < 0 || text.indexOf(x, at + 1) >= 0) throw new Error('anchor must match exactly once: ' + x.slice(0, 60));
    const fn = statementAt(text, at);
    if (!fn) {
      if (!x.trimEnd().endsWith(';')) throw new Error('an anchor outside a function must be a whole statement: ' + x.slice(0, 60));
      out.set(at, { name: null, body: null, sql: plant ? r : x });
      continue;
    }
    if (at + x.length > fn.end) throw new Error('an anchor runs past its function ' + fn.name);
    const s = out.get(fn.start) || { name: fn.name, body: fn.body, sql: text.slice(fn.start, fn.end) };
    if (plant) s.sql = s.sql.replace(x, () => r);
    out.set(fn.start, s);
  }
  return [...out.entries()].sort((a, b) => a[0] - b[0]).map(([, s]) => s);
}

/* PF-PLANT A PLANT THE CHAIN NEVER RUNS (lane/set-reds-1204d: 1124-removed-by.sql restated hr_hunt_party_kick after 2027-05-11-party-alone.sql,
   and the four kick mutants still planted in ALONE's body went red only under --mutate, on GitHub): every `file` mutant plants in the file
   the apply order applies LAST that writes its function whole (tests/town-walk.mjs TW-PLANT, tests/alpha-server.mjs staleAnchors: the same
   rule). Database-free and read on the plain run too, so the push that restates a body says so. A later SPLICE of a body is the `fn` form's
   (planted into the live body); main()'s chain-end check still refuses a `file` plant whose body no longer runs. */
function lastWriterOf(fn, order) {
  const re = new RegExp('create\\s+or\\s+replace\\s+function\\s+(?:public\\.)?' + fn + '\\s*\\(', 'i');
  let last = null;
  for (const f of order) { let t; try { t = SRC(f); } catch { continue; } if (re.test(t)) last = f; }
  return last;
}
function deadPlants(mutants = MUTANTS) {
  const order = loadApplyOrder(ROOT).order;
  const out = [];
  for (const mu of mutants) {
    if (mu.fn) continue;
    const f = mu.file || FILE;
    let text;
    try { text = SRC(f); } catch { out.push(`PF-PLANT ${mu.arm} (${mu.why}): ${f} is not a migration`); continue; }
    for (const x of [mu.find, ...(mu.also ? [mu.also[0]] : [])]) {
      const at = text.indexOf(x);
      if (at < 0) { out.push(`PF-PLANT ${mu.arm} (${mu.why}): its anchor is not in ${f}`); continue; }
      const fn = statementAt(text, at);
      if (!fn) continue;   // a whole statement outside any function (a grant): it runs as written
      const last = lastWriterOf(fn.name, order);
      if (last !== f) out.push(`PF-PLANT ${mu.arm} (${mu.why}) plants ${fn.name} in ${f}, but the chain writes it last in ${last}: plant it there`);
    }
  }
  return out;
}

async function runArm(db, name, prelude) {
  await db.query('begin');
  try {
    if (prelude) await db.exec(prelude);
    return await ARMS[name](db);
  } catch (e) { return ['HARNESS: ' + String(e.message).slice(0, 300)]; }
  finally { await db.query('rollback'); }
}

async function main() {
  /* PF-PLANT, before the chain boots (database-free). Its own probe first: a plant in ALONE's superseded kick must be named as
     REMOVED's, or the check is blind. */
  const probe = deadPlants([{ arm: 'SELFTEST', file: ALONE, why: 'probe', find: '  if v_s.id is not null and v_s.instance_id = v_pid then\n    v_leaving := true;' }]);
  const dead = [...(probe.some((s) => s.endsWith(`the chain writes it last in ${REMOVED}: plant it there`)) ? []
    : ['PF-PLANT is blind: a plant in ' + ALONE + '\'s superseded hr_hunt_party_kick was not named as ' + REMOVED + '\'s: ' + JSON.stringify(probe)]),
  ...deadPlants()];
  for (const x of dead) console.error('✗ ' + x);
  if (!dead.length) console.log(`✓ PF-PLANT (${MUTANTS.filter((m) => !m.fn).length} file mutants plant in their function's last writer)`);
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 400)); process.exit(2); }
  if (!MUTATE) {
    let bad = dead.length ? 1 : 0;
    for (const name of Object.keys(ARMS).filter((a) => !ONLY || a === ONLY)) {
      const p = await runArm(db, name);
      if (p.length) { bad++; for (const x of p) console.error(`✗ ${name}: ${x}`); } else console.log(`✓ ${name}`);
    }
    console.log(bad ? `party-flow: ${bad} of ${Object.keys(ARMS).length + 1} arms red` : `party-flow: green — ${ONLY || Object.keys(ARMS).length + ' arms'} + PF-PLANT`);
    await db.close().catch(() => {});
    process.exit(bad ? 1 : 0);
  }
  let missed = dead.length;
  /* Each mutant's statements, as shipped and planted; a function its file no longer defines at the chain end is red. */
  const live = async (name) => (await db.query(`select replace(prosrc, chr(13), '') s from pg_proc
                                                 where pronamespace = 'public'::regnamespace and proname = $1`, [name])).rows.map((r) => r.s);
  const plans = [];
  for (const mu of MUTANTS.filter((m) => !ONLY || m.arm === ONLY)) {
    if (mu.fn) {
      /* A body a later file splices in place: read it from the chain end and plant there (tests/alpha-server.mjs plantLive). */
      const defs = (await db.query(`select replace(pg_get_functiondef(p.oid), chr(13), '') d from pg_proc p
                                     where p.pronamespace = 'public'::regnamespace and p.proname = $1`, [mu.fn])).rows.map((r) => r.d);
      const holders = defs.filter((d) => d.split(mu.find).length === 2);
      if (holders.length !== 1) { console.error(`✗ ${mu.arm} (${mu.why}): ${holders.length} of ${defs.length} live bodies of ${mu.fn} hold the anchor exactly once`); missed++; continue; }
      if (mu.also && holders[0].split(mu.also[0]).length !== 2) { console.error(`✗ ${mu.arm} (${mu.why}): ${mu.fn} does not hold the second anchor exactly once`); missed++; continue; }
      const planted = holders[0].replace(mu.find, () => mu.repl);
      plans.push({ mu, shipped: holders[0] + ';', planted: (mu.also ? planted.replace(mu.also[0], () => mu.also[1]) : planted) + ';' });
      continue;
    }
    const f = mu.file || FILE;
    const edits = [[mu.find, mu.repl], ...(mu.also ? [mu.also] : [])];
    let shipped; let planted;
    try { shipped = plantedStatements(SRC(f), edits, false); planted = plantedStatements(SRC(f), edits, true); } catch (e) {
      console.error(`✗ ${mu.arm} (${mu.why}): ${e.message} in ${f}`); missed++; continue;
    }
    let stale = null;
    for (const s of shipped) if (s.name && !(await live(s.name)).includes(s.body)) stale = s.name;
    if (stale) { console.error(`✗ ${mu.arm} (${mu.why}): the chain end runs a later body of ${stale} than ${f}'s; re-point the mutant`); missed++; continue; }
    plans.push({ mu, shipped: shipped.map((s) => s.sql).join('\n'), planted: planted.map((s) => s.sql).join('\n') });
  }
  /* The control: every mutant's statements run as shipped, nothing planted: every arm stays green. */
  for (const arm of new Set(plans.map((x) => x.mu.arm))) {
    const p = await runArm(db, arm, plans.filter((x) => x.mu.arm === arm).map((x) => x.shipped).join('\n'));
    if (p.length) { console.error(`✗ CONTROL ${arm} is red with nothing planted: ${p[0]}`); missed++; }
  }
  for (const { mu, planted } of plans) {
    const p = (await runArm(db, mu.arm, planted)).filter((x) => !x.startsWith('HARNESS'));
    if (p.length) console.log(`✓ ${mu.arm} catches: ${mu.why} — ${p[0].slice(0, 120)}`);
    else { console.error(`✗ ${mu.arm} MISSED: ${mu.why}`); missed++; }
  }
  await db.close().catch(() => {});
  console.log(missed ? `party-flow --mutate: ${missed} missed or red` : `party-flow --mutate: all ${plans.length} mutants caught`);
  process.exit(missed ? 1 : 0);
}

if (isMain(import.meta.url)) main();
