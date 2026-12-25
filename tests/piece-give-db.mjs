#!/usr/bin/env node
// tests/piece-give-db.mjs — A RARE FOUND TOGETHER GOES TO A FRIEND WHO WAS THERE, ONCE, ON THE SERVER'S WORD (1267-piece-give.sql,
// lane/k9778z-give, backend-architect, 2026-12-14; critic audit 2026-12-13 "handing a piece to a friend", CLAUDE.md §1, §4 both paths, §6).
//
//   node tests/piece-give-db.mjs            the guard
//   node tests/piece-give-db.mjs --mutate   the proof: each planted SQL defect turns its case red
//   node tests/piece-give-db.mjs --case=<give|carry|paths>   one case
//
// THE MEASURE: the replayed chain (PGlite). Every press goes in as the CLIENT ROLE (`authenticated`, the JWT subject), so the grants are
// exercised, not assumed. Never a lone hero: the party is FOUR heroes of TWO accounts, made, befriended, grouped and started through the
// real verbs (hr_create_character, hr_friend_request / _answer, hr_hunt_party_invite_own, hr_hunt_party_invite_player,
// hr_hunt_party_join_with, hr_hunt_party_start).
//   PG-1 THE GIVE (A0 A1 + B0 B1 on the Mill Cellar, A and B friends; C a friend of A hunting elsewhere): a Rare that lands in the party's
//        instance (planted as the land writes it: tests/trait-pieces-db.mjs proves the land) seats B's two heroes, never A's own, never C;
//        the section's give names B's lowest hero once, by name, with the 48 h deadline, and give_left is 3. A1 gives it to B1: the piece
//        is B's, found by B1, unworn; its seats are gone; one `trait` journal row on each account; the answer is A1's envelope, the piece
//        gone from it; B's section says A1 gave it. Refused, each moving nothing: C (not in the instance), a piece of a drop before B
//        entered, a give after 48 h, the same piece again (back from B), a worn piece, a Signature, the fourth give of a UTC day, a hero
//        no longer a friend's (hr_friend_remove: the section still names the seat, friendship is the client's friend list's to show, so
//        friend_links stays off the envelope, rule 11), the switch off; a replayed key answers the envelope and moves nothing.
//   PG-1 A CARRIED PIECE (Security S-114 C-1, the reviewer's probe kept): a Rare that dropped with a friend in the instance is carried over
//        by the real hr_carry_over onto a higher-tier plain base from the giver's own bag (base and item Level rewritten in place, the fee
//        paid). Before the carry the section offers it to the friend; after it the section offers it to nobody and the give is refused
//        piece_changed, moving nothing: only the piece the hunt found crosses to another account.
//   PG-3 THE SETTLE NEVER WAITS ON A SEAT (the review of 2026-12-15): the seats' trigger runs in the settle after it holds every member's
//        hero and purse, so (a) no seat key reaches a hero row (a foreign key to player_state key-shares a hero the settle does not hold),
//        and (b) the prune of the finder's old seats takes only rows no other transaction holds (a sale's DELETE holds its piece's seats
//        until it reaches the purse the settle holds: a waiting prune is a deadlock, 40P01 on a real PostgreSQL). PGlite is ONE backend, so
//        a wait here would hang it: (b) is read off the body the replay holds, as the migration's own §7 does. And a seat that names no
//        hero is refused (not_shared), moving nothing.
//   PG-4 THE GAME MASTER'S WALL (2027-03-13-gm-tools.sql): a give moves a piece to another account, so the door's list
//        (hr_gm_wall_allow, default deny: a row is a decision that the RPC touches no other player) never names hr_piece_give, and a gift
//        row naming a walled account is refused by the wall's row lock (hr_gm_wall_guard on trait_piece_gifts), whatever path writes it.
//   PG-2 BOTH PATHS: a real drop through the settle, browser closed (the world tick, `fire`) and hunt viewed (`viewed`), on an edge whose
//        Rare hours are planted short (trait-pieces-db's plant): every window lands (none refused with the seats' trigger in the land),
//        every Rare seats exactly the other three accounts' heroes, the two doors record the same seats, and a real dropped Rare is
//        given to a friend who sat in that hunt.
//
// mutant-anchors: supabase/migrations/1267-piece-give.sql
// ci-step: db-replay | Piece give - a Rare to a friend who sat in the hunt, once, three a day, both paths (1267)
// ci-run: node tests/piece-give-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/piece-give-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { plant } from './hunt-core/fixtures/h1.js';
import { pityStep } from '../tools/gen-trait-pieces.mjs';
import * as DR from '../src/core/drop-rate.js';
import * as DH from '../src/data/drop-hours.js';
import * as PARTY from '../src/data/party.js';
import * as FLAME from '../src/data/inner-flame.js';
import * as DANGER from '../src/data/danger.js';
import { HUNT_GROUNDS } from '../src/data/hunt-grounds.js';

const CELLAR = 'mill_cellar';
const MUSTER = 'muster_barrows';
/* the hunt starts minutes ago (settle-cost's compare anchor), the SAME instant for both doors: a seat lives 48 h from its drop, so a
   fixed calendar anchor would hand seats already past their time */
const ANCHOR = Math.floor((Date.now() - (4 + 3) * 90000) / 1000) * 1000;
const GEAR = Object.freeze({ helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword', shield: 'coppercap_shield' });
const UID = Object.freeze({ A: '0000000a-0000-4000-a000-000000001250', B: '0000000b-0000-4000-a000-000000001250', C: '0000000c-0000-4000-a000-000000001250' });
const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const short = (v) => JSON.stringify(v && typeof v === 'object' && v.ok === true ? { ok: true, replayed: v.replayed } : v).slice(0, 160);

/* ONE PRESS AS THE CLIENT: the JWT subject and the `authenticated` role, as PostgREST runs it */
async function asClient(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
const give = (db, uid, slot, piece, to, toSlot, key = idem()) =>
  asClient(db, uid, 'select public.hr_piece_give($1, $2::uuid, $3::uuid, $4, $5::uuid)', [slot, piece, to, toSlot, key]);
const section = (db, uid) => one(db, 'select public.hr_trait_pieces_view($1::uuid, 0)', [uid]);
const rowOf = async (db, uid, piece) => ((await section(db, uid)) || { pieces: [] }).pieces.find((p) => p.id === piece) || null;
const nameOf = (db, uid, slot) => one(db, 'select public.hr_character_name($1::uuid, $2)', [uid, slot]);
const seatsOf = async (db, piece) => (await db.query('select to_user::text || \':\' || to_slot as s from public.trait_piece_seats where piece_id = $1 order by 1', [piece])).rows.map((r) => r.s);
const ownerOf = (db, piece) => one(db, "select user_id::text || ':' || found_slot || ':' || coalesce(worn_slot::text, '-') from public.trait_pieces where id = $1", [piece]);
const journal = async (db) => (await db.query("select user_id::text || ':' || slot || ':' || intent as j from public.player_ledger where kind = 'trait' and (intent like 'piece_give:%' or intent like 'piece_got:%') order by 1")).rows.map((r) => r.j);
const versionOf = async (db, uid, slot) => Number(await one(db, 'select version from public.player_state where user_id = $1 and slot = $2', [uid, slot]));
const nowMs = async (db) => Number(await one(db, 'select floor(extract(epoch from clock_timestamp()) * 1000)::bigint'));

/* a piece row as the land writes it (hr_trait_pieces_land: the land is trait-pieces-db's to prove; the seats' trigger fires on any insert) */
async function land(db, uid, slot, o) {
  return one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, session_id, kill_unit, at_ms)
                  values ($1, $2, $3, 'body', 20, $4, $5::jsonb, $6, $7, 0, 1, $8, $9, $10, $11) returning id`,
    [uid, slot, o.base, o.rarity || 'rare', JSON.stringify(o.rarity === 'signature' ? [] : [{ id: 'first_rank', rank: 1 }]), o.signature || null, CELLAR,
      o.instance, o.session || null, o.kill, o.at]);
}

/* THE FOUR: A's two heroes and B's two, friends, one party on the Mill Cellar, started by its leader A0; C, a friend of A, hunts alone */
async function party(db) {
  for (const u of Object.values(UID)) {
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
    for (const s of u === UID.C ? [0] : [0, 1]) {
      const c = await asClient(db, u, 'select public.hr_create_character($1)', [s]);
      if (!c || (c.ok !== true && c.created !== true)) throw new Error('HARNESS: hr_create_character(' + s + ') refused ' + JSON.stringify(c).slice(0, 160));
    }
  }
  await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = any ($1::uuid[])", [Object.values(UID)]);
  for (const [n, s] of [[UID.A, 0], [UID.A, 1], [UID.B, 0], [UID.B, 1], [UID.C, 0]]) {
    const r = await asClient(db, n, 'select public.hr_character_name_set($1, $2, $3::uuid)', [s, 'Giver' + String.fromCharCode(65 + Object.values(UID).indexOf(n)) + 'x' + 'ab'[s], idem()]);
    if (!r || r.ok !== true) throw new Error('HARNESS: a name refused ' + JSON.stringify(r).slice(0, 160));
  }
  for (const other of [UID.B, UID.C]) {
    const q = await asClient(db, UID.A, 'select public.hr_friend_request($1)', [other]);
    const a = await asClient(db, other, 'select public.hr_friend_answer($1, true)', [UID.A]);
    if (!q || q.ok !== true || !a || a.ok !== true) throw new Error('HARNESS: the friendship refused ' + JSON.stringify({ q, a }).slice(0, 200));
  }
  let r = await asClient(db, UID.A, 'select public.hr_hunt_party_invite_own(0, 1, $1::uuid)', [idem()]);
  if (!r || r.ok !== true) throw new Error('HARNESS: A1 would not join A0 ' + JSON.stringify(r).slice(0, 200));
  r = await asClient(db, UID.A, 'select public.hr_hunt_party_invite_player(0, $1::uuid, 0, $2::uuid)', [UID.B, idem()]);
  if (!r || r.ok !== true) throw new Error('HARNESS: the invite to B refused ' + JSON.stringify(r).slice(0, 200));
  const invite = await one(db, 'select id from public.hunt_party_invites where to_user = $1 and to_slot = 0 order by created_at desc limit 1', [UID.B]);
  r = await asClient(db, UID.B, 'select public.hr_hunt_party_join_with(0, $1::uuid, array[1], $2::uuid)', [invite, idem()]);
  if (!r || r.ok !== true) throw new Error('HARNESS: B\'s join refused ' + JSON.stringify(r).slice(0, 200));
  r = await asClient(db, UID.A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [CELLAR, idem()]);
  if (!r || r.ok !== true || r.entered !== 4) throw new Error('HARNESS: the Start answered ' + JSON.stringify(r).slice(0, 300));
  r = await asClient(db, UID.C, "select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid)", [CELLAR, idem()]);
  if (!r || r.ok !== true) throw new Error('HARNESS: C would not hunt ' + JSON.stringify(r).slice(0, 200));
  const sess = (await db.query('select user_id, slot, id, instance_id, entered_at from public.hunt_sessions where ended_at is null order by user_id, slot')).rows;
  const four = sess.filter((x) => x.user_id !== UID.C);
  if (four.length !== 4 || new Set(four.map((x) => x.instance_id)).size !== 1) throw new Error('HARNESS: the four are not one instance: ' + JSON.stringify(sess).slice(0, 300));
  const base = await one(db, "select min(item_id) from public.hr_item_slots where equip_slot = 'body'");
  return { inst: four[0].instance_id, a0: four.find((x) => x.user_id === UID.A && x.slot === 0), cInst: sess.find((x) => x.user_id === UID.C).instance_id, base };
}

async function giveCase(boot) {
  const problems = [];
  const { db } = await boot();
  const P = await party(db);
  const { A, B, C } = UID;
  let k = 0;
  const drop = async (o = {}) => land(db, o.uid || A, o.slot ?? 0, { base: P.base, instance: o.instance || P.inst, session: P.a0.id, kill: ++k, at: o.at || await nowMs(db), ...o });

  /* PG-3 the settle never waits on a seat: no seat key reaches player_state, and the prune passes over a held row */
  if (Number(await one(db, "select count(*) from pg_constraint where conrelid = 'public.trait_piece_seats'::regclass and contype = 'f' and confrelid = 'public.player_state'::regclass")) !== 0) {
    problems.push('PG-3 a seat keys the hero row (a foreign key to player_state: the settle\'s land would key-share a hero it does not hold)');
  }
  const note = String(await one(db, "select pg_get_functiondef('public.hr_piece_seats_note()'::regprocedure)")).replace(/\r/g, '');
  const prune = (/\n  delete from public\.trait_piece_seats[\s\S]*?;\n/.exec(note) || [''])[0];
  if (!prune || !/user_id = new\.user_id/.test(prune) || !/for update skip locked/.test(prune)) {
    problems.push('PG-3 the prune of the finder\'s old seats waits on a held row (no FOR UPDATE SKIP LOCKED): a settle deadlocks against a sale of that piece: ' + JSON.stringify(prune.slice(0, 200)));
  }

  /* who sat in the hunt: B's two heroes, never A's own, never C (another instance) */
  const p1 = await drop();
  if ((await seatsOf(db, p1)).join(',') !== [B + ':0', B + ':1'].join(',')) problems.push('PG-1 a Rare of the four seats ' + JSON.stringify(await seatsOf(db, p1)) + ', want B\'s two heroes only');
  const row = await rowOf(db, A, p1);
  const want = { to: [{ name: await nameOf(db, B, 0), slot: 0, user: B }] };
  if (!row || !row.give || JSON.stringify(row.give.to) !== JSON.stringify(want.to) || row.give.until_ms !== Number(row.at_ms) + 48 * 3600 * 1000) {
    problems.push('PG-1 the section\'s give reads ' + JSON.stringify(row && row.give) + ', want B0 by name and the drop + 48 h');
  }
  if ((await section(db, A)).give_left !== 3) problems.push('PG-1 give_left reads ' + (await section(db, A)).give_left);

  /* PG-4 the Game Master's wall: not on the door's list, and the gift row refuses a walled account */
  if (Number(await one(db, "select count(*) from public.hr_gm_wall_allow where rpc = 'hr_piece_give'")) !== 0) {
    problems.push('PG-4 the door lets a walled account give (hr_piece_give on hr_gm_wall_allow: it touches another player)');
  }
  const gm = '0000000d-0000-4000-a000-000000001250';
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [gm]);
  await db.query("insert into public.hr_gm_accounts (user_id, note) values ($1, 'piece-give PG-4') on conflict (user_id) do nothing", [gm]);
  let walled = null;
  try {
    const leak = await one(db, "insert into public.trait_piece_gifts (piece_id, from_user, from_slot, to_user, to_slot) values (gen_random_uuid(), $1, 0, $2, 0) returning piece_id", [A, gm]);
    await db.query('delete from public.trait_piece_gifts where piece_id = $1', [leak]);   // the day count below stays the case's own
  } catch (e) { walled = String(e && e.message); }
  if (!walled || !/gm_walled/.test(walled)) problems.push('PG-4 a gift naming a Game Master\'s walled account was written (no row lock on trait_piece_gifts): ' + walled);

  /* refusals before the give, each moving nothing */
  const refusals = [
    ['C, who hunted elsewhere', () => give(db, A, 0, p1, C, 0), 'not_shared'],
    ['A\'s own other hero', () => give(db, A, 0, p1, A, 1), 'bad_target'],
    ['a piece of a drop before B entered', async () => give(db, A, 0, await drop({ at: new Date(P.a0.entered_at).getTime() - 60000 }), B, 0), 'not_shared'],
    ['a Signature', async () => give(db, A, 0, await drop({ rarity: 'signature', signature: 'cairn_belt' }), B, 0), 'not_giftable'],
    ['a worn piece', async () => { const w = await drop(); await db.query("update public.trait_pieces set worn_slot = 1, worn_equip_slot = 'body', worn_at = now() where id = $1", [w]); return give(db, A, 0, w, B, 0); }, 'piece_worn'],
    ['B\'s piece by A', async () => give(db, A, 0, await drop({ uid: B, slot: 0 }), B, 0), 'unknown_piece'],
    ['a give past 48 h', async () => { const x = await drop(); await db.query("update public.trait_piece_seats set until_at = now() - interval '1 second' where piece_id = $1", [x]); return give(db, A, 0, x, B, 0); }, 'give_expired'],
    /* a seat names the receiving ACCOUNT, not its hero row (PG-3): a slot with no hero is the verb's to refuse */
    ['a hero that does not exist', async () => { const x = await drop(); await db.query("insert into public.trait_piece_seats (piece_id, user_id, to_user, to_slot, until_at, base, item_level) select p.id, $2, $3, 3, now() + interval '1 hour', p.base, p.item_level from public.trait_pieces p where p.id = $1", [x, A, B]); return give(db, A, 0, x, B, 3); }, 'not_shared'],
  ];
  for (const [what, call, code] of refusals) {
    let r;
    try { r = await call(); } catch (e) { r = { threw: String(e && e.message).split('\n')[0] }; }
    if (!r || r.error !== code) problems.push('PG-1 ' + what + ' answered ' + short(r) + ', want ' + code);
  }
  if ((await journal(db)).length) problems.push('PG-1 a refusal journalled ' + JSON.stringify(await journal(db)));

  /* THE GIVE: A1 hands p1 to B1 */
  const key = idem();
  const v0 = await versionOf(db, A, 1);
  const ok = await give(db, A, 1, p1, B, 1, key);
  if (!ok || ok.ok !== true) return [...problems, 'PG-1 the give refused ' + short(ok)];
  if (await ownerOf(db, p1) !== B + ':1:-') problems.push('PG-1 the given piece reads ' + await ownerOf(db, p1) + ', want B\'s, found by B1, unworn');
  if ((await seatsOf(db, p1)).length) problems.push('PG-1 the given piece keeps its seats');
  if ((await journal(db)).join(',') !== [A + ':1:piece_give:' + p1, B + ':1:piece_got:' + p1].sort().join(',')) problems.push('PG-1 the journal holds ' + JSON.stringify(await journal(db)));
  if (!ok.pieces || !Array.isArray(ok.pieces.pieces) || ok.pieces.pieces.some((p) => p.id === p1)) problems.push('PG-1 the answer is not A1\'s envelope without the piece');
  if (await versionOf(db, A, 1) !== v0 + 1) problems.push('PG-1 the giver\'s version did not move once');
  const got = await rowOf(db, B, p1);
  if (!got || !got.given || got.given.by !== await nameOf(db, A, 1) || got.give !== null || got.found_by !== 1) problems.push('PG-1 B\'s section reads ' + JSON.stringify(got && { given: got.given, give: got.give, found_by: got.found_by }));
  const replay = await give(db, A, 1, p1, B, 1, key);
  if (!replay || replay.replayed !== true || await versionOf(db, A, 1) !== v0 + 1 || (await journal(db)).length !== 2) problems.push('PG-1 a replayed give moved something: ' + short(replay));
  /* once, ever: B cannot hand it on or back */
  const back = await give(db, B, 1, p1, A, 0);
  if (!back || back.error !== 'piece_given') problems.push('PG-1 the given piece was given again: ' + short(back));

  /* the day fuse: two more gives land, the fourth is refused */
  for (const n of [2, 3]) {
    const r = await give(db, A, 0, await drop(), B, 0);
    if (!r || r.ok !== true) problems.push('PG-1 give ' + n + ' of the day refused ' + short(r));
  }
  if ((await section(db, A)).give_left !== 0) problems.push('PG-1 give_left after three reads ' + (await section(db, A)).give_left);
  const fourth = await drop();
  const cap = await give(db, A, 0, fourth, B, 0);
  if (!cap || cap.error !== 'give_day_cap' || cap.given !== 3 || await ownerOf(db, fourth) !== A + ':0:-') problems.push('PG-1 the fourth give of a day answered ' + short(cap));

  /* the receiver's day fuse (coordinator 2026-12-15): B took three today from anyone, so a give from a giver with gifts left is refused */
  await db.query("delete from public.trait_piece_gifts where from_user = $1", [A]);   // A's own fuse out of the way
  for (let i = 0; i < 3; i++) await db.query("insert into public.trait_piece_gifts (piece_id, from_user, from_slot, to_user, to_slot) values (gen_random_uuid(), $1, 0, $2, 0)", [C, B]);
  const flood = await drop();
  const rcap = await give(db, A, 0, flood, B, 0);
  if (!rcap || rcap.error !== 'receive_day_cap' || rcap.got !== 3 || await ownerOf(db, flood) !== A + ':0:-') problems.push('PG-1 the fourth gift B received in a day answered ' + short(rcap));
  await db.query("delete from public.trait_piece_gifts where from_user = $1", [C]);

  /* no longer friends: the give is refused. The section still names the seat: friendship is the verb's to check and the client's
     friend list's to show (src/social/friends.js), so friend_links stays off the envelope and the friend verbs answer their own result
     (rule 11, tests/write-answers-state.mjs) */
  const lone = await drop();
  const rm = await asClient(db, A, 'select public.hr_friend_remove($1)', [B]);
  if (!rm || rm.ok !== true) problems.push('PG-1 CONTROL: the unfriend refused ' + short(rm));
  const seatLeft = (await rowOf(db, A, lone)).give;
  if (!seatLeft || !seatLeft.to.some((x) => x.user === B && x.slot === 0)) problems.push('PG-1 the section hides a seat by friendship (friend_links on the envelope, rule 11): ' + JSON.stringify(seatLeft));
  await db.query("delete from public.trait_piece_gifts where from_user = $1", [A]);   // the fuse out of the way: this asks the friend rule alone
  const nf = await give(db, A, 0, lone, B, 0);
  if (!nf || nf.error !== 'not_friend') problems.push('PG-1 a give to a hero no longer a friend\'s answered ' + short(nf));
  /* dark */
  await db.query("update public.hr_flags set enabled = false where key = 'trait_pieces'");
  const dark = await give(db, A, 0, lone, B, 0);
  if (!dark || dark.error !== 'pieces_dark' || await section(db, A) !== null) problems.push('PG-1 a dark give answered ' + short(dark));
  await db.query("update public.hr_flags set enabled = true where key = 'trait_pieces'");
  if (await ownerOf(db, lone) !== A + ':0:-') problems.push('PG-1 a refused give moved the piece');
  return problems;
}

/* PG-1 A CARRIED PIECE: the reviewer's probe (Security S-114 C-1), kept. Two Level 60 heroes, friends, home from one shared instance; a
   Rare Steel body (item Level 40) dropped for A with B seated; A carries it over onto a Rune body from A's own bag, then gives it to B.
   Its Trait dropped at rank III, the Rune body's own, so this carry raises nothing: the seat stands and the give itself must refuse (a carry that
   raises a rank drops the seat, 1410-changed-trait-no-give.sql, held by carry-over-db CO-9). */
async function carryCase(boot) {
  const problems = [];
  const { db } = await boot();
  const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
  const M = await H.loadEdge(H.ROOT);
  const [a, b] = H.UIDS;
  await db.query('begin');
  for (const uid of [a, b]) await H.character(db, M, uid, { level: 60, gold: 10000000 });
  await db.query('commit');
  await db.query("update public.hr_flags set enabled = true where key in ('trait_pieces', 'carry_over')");
  await db.query('insert into public.friend_links (user_lo, user_hi) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid)) on conflict do nothing', [a, b]);
  /* the shared hunt, both heroes home again (a carry is a town verb): entered an hour ago, ended ten minutes ago */
  const ins = '000000c0-0000-4000-a000-0000000ca001';
  await db.query("insert into public.hunt_instances (id, hunt_id, kind) values ($1, $2, 'party')", [ins, MUSTER]);
  for (const uid of [a, b]) {
    await db.query(`insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id, ended_at, end_reason)
                    values ($1, 0, $2, now() - interval '1 hour', now() - interval '1 hour', now() - interval '10 minutes', now() - interval '10 minutes', $3, now() - interval '10 minutes', 'left')`, [uid, MUSTER, ins]);
  }
  const p = await one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
                           values ($1, 0, 'steel_platebody', 'body', 40, 'rare', '[{"id": "first_rank", "rank": 3}]'::jsonb, $2, 600, 3, $3, 1, $4) returning id`,
    [a, MUSTER, ins, Date.now() - 30 * 60000]);
  const before = await rowOf(db, a, p);
  if (!before || !before.give || !before.give.to.some((x) => x.user === b && x.slot === 0)) problems.push('PG-1 CONTROL: before the carry the section reads ' + JSON.stringify(before && before.give) + ', want B0');
  /* the giver's own plain base and parts (as carry-over-db CO-2 stocks them), then the real carry at the server's own quote */
  await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'rune_platebody', 1), ($1, 0, 'orchard_boar_tusk', 2) on conflict (user_id, slot, item_id) do update set qty = excluded.qty", [a]);
  await db.query("insert into public.account_bank (user_id, item_id, qty) values ($1, 'loft_web', 5) on conflict (user_id, item_id) do update set qty = excluded.qty", [a]);
  const quotes = await asClient(db, a, 'select public.hr_carry_quotes(0, $1::uuid)', [p]);
  const t = ((quotes && quotes.targets) || []).find((x) => x.base === 'rune_platebody');
  const carry = t && t.quote ? await asClient(db, a, 'select public.hr_carry_over(0, $1::uuid, $2, $3::bigint, $4::uuid)', [p, 'rune_platebody', t.quote.fee, idem()]) : null;
  const was = (await db.query('select base, item_level from public.trait_pieces where id = $1', [p])).rows[0];
  if (!carry || carry.ok !== true || !was || was.base !== 'rune_platebody') return [...problems, 'PG-1 CONTROL: the carry refused ' + short(carry || quotes) + ' (the piece reads ' + JSON.stringify(was) + ')'];
  const after = await rowOf(db, a, p);
  if (!after || after.give !== null) problems.push('PG-1 the section offers a carried piece: ' + JSON.stringify(after && after.give));
  const g = await give(db, a, 0, p, b, 0);
  if (!g || g.error !== 'piece_changed' || await ownerOf(db, p) !== a + ':0:-') problems.push('PG-1 a carried piece was given (or refused otherwise): ' + short(g) + ', it reads ' + await ownerOf(db, p));
  if ((await journal(db)).length || Number(await one(db, 'select count(*) from public.trait_piece_gifts')) !== 0) problems.push('PG-1 a refused give of a carried piece moved something');
  return problems;
}

/* PG-2: the hunt (trait-pieces-db's planted Rare hours) on both doors, the four of four accounts tools/settle-cost.mjs makes. The server's
   pity step is planted at the same hours (the settle bounds the pity by it: tools/gen-trait-pieces.mjs pityStep, the catalogue's formula) */
const PLANTED_RARE = 0.005;
const PLANTED_STEP = pityStep({ dr: DR, party: PARTY, flame: FLAME, danger: DANGER,
  dh: { ...DH, DROP_HOURS: { ...DH.DROP_HOURS, rarity: { ...DH.DROP_HOURS.rarity, rare: { ...DH.DROP_HOURS.rarity.rare, everyHours: PLANTED_RARE } } } } },
  HUNT_GROUNDS[MUSTER], 'rare');
function fastEdge() {
  return plant([
    ['src/data/drop-hours.js', 'rare: Object.freeze({ everyHours: 8, valueHours: 20, band', 'rare: Object.freeze({ everyHours: ' + PLANTED_RARE + ', valueHours: 20, band'],
    ['src/data/drop-hours.js', 'signature: Object.freeze({ everyHours: 45, band', 'signature: Object.freeze({ everyHours: 1e12, band'],
  ], ['supabase/functions/hr-accrue']);
}
const steady = async ({ db, uids, asUser, one: q, idem: id }) => {
  for (const uid of uids) {
    await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 0, 20) on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held', [uid, MUSTER]);
  }
  await asUser(uids[0]);
  const r = await q(db, 'select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['steady', id()]);
  if (!r || r.ok !== true) throw new Error('HARNESS: the stance was refused: ' + JSON.stringify(r).slice(0, 200));
  await db.query('update public.hr_piece_grounds set pity_step_rare = $2 where hunt_id = $1', [MUSTER, PLANTED_STEP]);
};
async function door(boot, which, edgeRoot) {
  const { db } = await boot();
  const run = await prepare({ heroes: 4, windows: 4, hunt: MUSTER, door: which, still: true, db, level: 60, anchorMs: ANCHOR, gear: GEAR, edgeRoot, beforeEnter: steady });
  await run.warm();
  for (let w = 2; w <= 5; w++) await run.step(w);
  const inst = (await db.query('select id, refusals from public.hunt_instances where hunt_id = $1', [MUSTER])).rows[0];
  const seat = new Map((await db.query('select user_id, seat from public.hunt_sessions where instance_id = $1', [inst.id])).rows.map((r) => [r.user_id, r.seat]));
  const pieces = (await db.query(`select p.id, p.user_id, p.at_ms::text as at, p.kill_unit,
      coalesce((select array_agg(s.to_user::text order by s.to_user) from public.trait_piece_seats s where s.piece_id = p.id), '{}') as seats
      from public.trait_pieces p where p.instance_id = $1 and p.rarity = 'rare' order by p.at_ms, p.kill_unit, p.user_id`, [inst.id])).rows;
  return { db, inst, seat, pieces, users: run.users };
}
async function pathsCase(boot) {
  const problems = [];
  const edge = fastEdge();
  try {
    const closed = await door(boot, 'fire', edge.root);
    const viewed = await door(boot, 'viewed', edge.root);
    for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed]]) {
      if (Number(r.inst.refusals) !== 0) problems.push('PG-2 ' + name + ': ' + r.inst.refusals + ' window(s) refused with the seats\' trigger in the land');
      if (r.pieces.length < 2) problems.push('PG-2 CONTROL: ' + name + ' found ' + r.pieces.length + ' Rares on the planted hours');
      for (const p of r.pieces) {
        const others = r.users.filter((u) => u !== p.user_id).sort();
        if (JSON.stringify(p.seats) !== JSON.stringify(others)) problems.push('PG-2 ' + name + ': a Rare of seat ' + r.seat.get(p.user_id) + ' seats ' + JSON.stringify(p.seats.map((u) => r.seat.get(u))) + ', want the other three');
      }
    }
    const canon = (r) => JSON.stringify(r.pieces.map((p) => [r.seat.get(p.user_id), p.at, p.kill_unit, p.seats.map((u) => r.seat.get(u))]));
    if (canon(closed) !== canon(viewed)) problems.push('PG-2 the two doors record different seats: ' + canon(closed).slice(0, 120) + ' / ' + canon(viewed).slice(0, 120));
    console.log('  PG-2 ' + closed.pieces.length + ' Rares, each seating the other three; doors ' + (canon(closed) === canon(viewed) ? 'identical' : 'DIFFER'));
    /* a real dropped Rare goes to a friend who sat in that hunt */
    /* ...one who found none from that very kill (the give refuses a twin, PG's piece_twin): the first Rare's pity lands on more than one seat at once */
    const twin = (x, u) => closed.pieces.some((o) => o.user_id === u && o.at === x.at && String(o.kill_unit) === String(x.kill_unit));
    const p = closed.pieces.find((x) => closed.users.some((u) => u !== x.user_id && !twin(x, u)));
    if (!p) problems.push('PG-2 CONTROL: every Rare of the hunt fell to all four seats');
    if (p) {
      const to = closed.users.find((u) => u !== p.user_id && !twin(p, u));
      const q = await asClient(closed.db, p.user_id, 'select public.hr_friend_request($1)', [to]);
      const a = await asClient(closed.db, to, 'select public.hr_friend_answer($1, true)', [p.user_id]);
      if (!q || q.ok !== true || !a || a.ok !== true) return [...problems, 'PG-2 CONTROL: the friendship refused'];
      const r = await give(closed.db, p.user_id, 0, p.id, to, 0);
      if (!r || r.ok !== true || await ownerOf(closed.db, p.id) !== to + ':0:-') problems.push('PG-2 a real dropped Rare would not go to a friend who sat in the hunt: ' + short(r));
    }
  } finally { edge.done(); }
  return problems;
}

/* --mutate: a SQL defect planted in a replayed function body */
const GIVE = 'public.hr_piece_give(integer,uuid,uuid,integer,uuid)';
const NOTE = 'public.hr_piece_seats_note()';
const VIEW = 'public.hr_trait_pieces_view(uuid,integer)';
const MUTANTS = [
  /* the table's own check (trait_piece_seats_other) refuses the row outright, so the mutant drops it with the filter: the defect is both */
  { name: 'the seats take the finder\'s own heroes', fn: NOTE, find: 'h.instance_id = new.instance_id and h.user_id <> new.user_id', repl: 'h.instance_id = new.instance_id', want: /^PG-1 a Rare of the four seats/, test: giveCase,
    also: 'alter table public.trait_piece_seats drop constraint trait_piece_seats_other' },
  { name: 'the seats ignore when a hero entered', fn: NOTE, find: 'and h.entered_at <= v_at and', repl: 'and', want: /^PG-1 a piece of a drop before B entered/, test: giveCase },
  { name: 'the prune waits on a held seat', fn: NOTE, find: '        for update skip locked);', repl: '        );', want: /^PG-3 the prune/, test: giveCase },
  /* no body moves: the table gains the key the review took out */
  { name: 'a seat keys the hero row', want: /^PG-3 a seat keys the hero row/, test: giveCase,
    also: 'alter table public.trait_piece_seats add constraint trait_piece_seats_hero_fk foreign key (to_user, to_slot) references public.player_state (user_id, slot) on delete cascade' },
  { name: 'the door lets a walled account give', want: /^PG-4 the door/, test: giveCase,
    also: "insert into public.hr_gm_wall_allow (rpc, why) values ('hr_piece_give', 'a mutant')" },
  { name: 'the gifts carry no row lock', want: /^PG-4 a gift naming a Game Master/, test: giveCase,
    also: 'drop trigger hr_gm_wall on public.trait_piece_gifts' },
  { name: 'the give asks not what dropped (a carried piece crosses)', fn: GIVE, find: '  if v_p.base is distinct from v_seat.base or v_p.item_level is distinct from v_seat.item_level then', repl: '  if false then',
    want: /^PG-1 a carried piece was given/, test: carryCase },
  { name: 'the section offers a carried piece', fn: VIEW, find: ' and p.base = s.base and p.item_level = s.item_level', repl: '', want: /^PG-1 the section offers a carried piece/, test: carryCase },
  { name: 'the give asks no hero', fn: GIVE, find: ' or not exists (select 1 from public.player_state ps where ps.user_id = p_to_user and ps.slot = p_to_slot) then', repl: ' then', want: /^PG-1 a hero that does not exist/, test: giveCase },
  { name: 'the give asks no seat', fn: GIVE, find: '  if v_seat.piece_id is null or not exists', repl: '  if false and v_seat.piece_id is null or not exists', want: /^PG-1 C, who hunted elsewhere/, test: giveCase },
  { name: 'the give has no deadline', fn: GIVE, find: '  if v_seat.until_at <= now() then', repl: '  if false then', want: /^PG-1 a give past 48 h/, test: giveCase },
  { name: 'a piece is given twice', fn: GIVE, find: '  if exists (select 1 from public.trait_piece_gifts g where g.piece_id = v_p.id) then', repl: '  if false then', want: /^PG-1 the given piece was given again/, test: giveCase },
  { name: 'the give keeps the seats', fn: GIVE, find: '  delete from public.trait_piece_seats where user_id = v_uid and piece_id = v_p.id;', repl: '', want: /^PG-1 the given piece keeps its seats/, test: giveCase },
  { name: 'the receiver has no day fuse', fn: GIVE, find: '  if v_n >= v_max then', repl: '  if false then', want: /^PG-1 the fourth gift B received/, test: giveCase },
  { name: 'the give has no day fuse', fn: GIVE, find: '  if v_max is null or v_n >= v_max then', repl: '  if false then', want: /^PG-1 the fourth give of a day/, test: giveCase },
  { name: 'the give asks no friendship', fn: GIVE, find: '  if not exists (select 1 from public.friend_links f where f.user_lo = least(v_uid, p_to_user)', repl: '  if false and not exists (select 1 from public.friend_links f where f.user_lo = least(v_uid, p_to_user)', want: /^PG-1 a give to a hero no longer a friend's/, test: giveCase },
  { name: 'the give moves a worn piece', fn: GIVE, find: '  if v_p.worn_slot is not null then', repl: '  if false then', want: /^PG-1 a worn piece/, test: giveCase },
  { name: 'the give moves a Signature', fn: GIVE, find: "  if v_p.rarity not in ('rare', 'very_rare', 'mold') then", repl: '  if false then', want: /^PG-1 a Signature/, test: giveCase },
  { name: 'the receiver is not journalled', fn: GIVE, find: "    (p_to_user, p_to_slot, 'trait', 'piece_got:' || v_p.id, v_p.base,", repl: "    (v_uid, p_slot, 'trait', 'piece_got:' || v_p.id, v_p.base,", want: /^PG-1 the journal holds/, test: giveCase },
  { name: 'the section reads friendship (friend_links on the envelope)', fn: VIEW, find: '               where s.user_id = p_user and s.until_at > now() and p.worn_slot is null and p.escrow is null and not p.stored\n',
    repl: '               where s.user_id = p_user and s.until_at > now() and p.worn_slot is null and p.escrow is null and not p.stored\n                 and exists (select 1 from public.friend_links f where f.user_lo = least(p_user, s.user_id) and f.user_hi = greatest(p_user, s.user_id))\n',
    want: /^PG-1 the section hides a seat by friendship/, test: giveCase },
  { name: 'the section counts no gives', fn: VIEW, find: "- (select count(*) from public.trait_piece_gifts g where g.from_user = p_user", repl: "- 0 * (select count(*) from public.trait_piece_gifts g where g.from_user = p_user", want: /^PG-1 give_left after three/, test: giveCase },
  { name: 'the trigger seats nobody in a settle', fn: NOTE, find: '  insert into public.trait_piece_seats (piece_id, user_id, to_user, to_slot, until_at, base, item_level)', repl: '  insert into public.trait_piece_seats (piece_id, user_id, to_user, to_slot, until_at, base, item_level) select * from (', want: /^PG-2 .*seats/, test: pathsCase,
    /* the planted body must still compile: the select becomes a subquery that yields nothing */
    post: (def) => def.replace('    on conflict do nothing;\n  return null;', '    ) z where false\n    on conflict do nothing;\n  return null;') },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    const pick = (process.argv.find((x) => x.startsWith('--mutant=')) || '').slice(9);
    const list = MUTANTS.filter((m) => !pick || m.name.includes(pick));
    for (const m of list) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.fn) {
          const def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
          if (!def.includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
          let planted = def.replace(m.find, () => m.repl);
          if (m.post) planted = m.post(planted);
          await b.db.exec(planted);
        }
        if (m.also) await b.db.exec(m.also);
        return b;
      };
      let got = [];
      try { got = await m.test(boot); } catch (e) { got = [(/HARNESS/.test(String(e && e.message)) ? '' : 'THREW ') + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (got.find((p) => m.want.test(p)) || got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? 'piece-give-db --mutate: ' + escaped + ' ESCAPED' : 'piece-give-db --mutate: ' + list.length + '/' + list.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const boot = () => bootReplay();
  const problems = [];
  const only = (process.argv.find((x) => x.startsWith('--case=')) || '').slice(7);
  for (const [name, c] of [['give', giveCase], ['carry', carryCase], ['paths', pathsCase]]) {
    if (only && name !== only) continue;
    problems.push(...await c(boot));
    await closeReplays();
  }
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'piece-give-db: ' + problems.length + ' FAILED' : 'piece-give-db: green (a Rare to a friend who sat in the hunt: the seats at the drop, once ever, three a day, every refusal, never a carried piece, both paths)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
