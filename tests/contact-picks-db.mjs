#!/usr/bin/env node
// tests/contact-picks-db.mjs — WHO MAY WHISPER TO A PLAYER AND WHO MAY INVITE THEM, ON THE REPLAYED CHAIN (1682-contact-picks.sql,
// 1683-whispers-closed.sql, 1684-invites-closed.sql; Settings, Chat & Social, Privacy: "Whispers From" and "Invites From").
//
//   node tests/contact-picks-db.mjs            the arms
//   node tests/contact-picks-db.mjs --mutate   the proof: each planted SQL defect turns its arm red
//
// mutant-anchors: supabase/migrations/1682-contact-picks.sql supabase/migrations/1683-whispers-closed.sql supabase/migrations/1684-invites-closed.sql
//
// Each arm runs in its own transaction, rolled back; every press is the request role with the JWT's subject, as PostgREST runs it. A DOOR is a way
// another player reaches this one: a whisper, a party invite by name, by account and from a hunt, and a clan invite.
//   CP-DEFAULT  nobody picked: a stranger gets through every door, and both picks read everyone
//   CP-SET      the setting: its answer, its journal row (one a change), the envelope of every hero read again later; null leaves a pick; a forged word,
//               an empty intent, a slot with no hero, the seventh in a minute and a write to the table are refused and move nothing
//   CP-FRIENDS  friends: a friend through every door; a stranger, and one whose friend request waits, through none
//   CP-NOBODY   nobody: a friend through none, and nothing is left: no line, invite, party, hero called home or push. An invite from a hunt pressed
//               before the pick closed is refused when the hero gets home, and says why
//   CP-ANSWER   the one they whispered to may answer for 24 hours and not after, and nobody else may; the same press reads the line it made
//   CP-OWN      an account's own heroes join each other under any pick
//   CP-BLOCK    a block, either way, still answers `unavailable` at every door, over any pick and over the answer
//   CP-ASKS     what a player asks for is no invite: a friend request reaches one who takes no invites, and an invite sent before the pick stands
//   CP-DATA     the picks are in their owner's data download and in nobody else's, and go with the account
//
// Exit: 0 green · 1 red · 2 harness.
//
// ci-step: db-replay-17 | Contact picks - who may whisper to a player and invite them, asked at every door (1682, 1683, 1684)
// ci-run: node tests/contact-picks-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/contact-picks-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';

const A = '000000c0-0000-4000-a000-0000c0a7ac01';   // the sender
const B = '000000c0-0000-4000-a000-0000c0a7ac02';   // the player whose picks are asked
const C = '000000c0-0000-4000-a000-0000c0a7ac03';   // a third player
const HUNTER = 2;                                    // A's hero out hunting
const HUNT = 'mill_cellar', FOOD = 'cooked_shrimp';
const key = () => crypto.randomUUID();
const js = (v) => JSON.stringify(v === undefined ? null : v);
const harness = (m) => Object.assign(new Error('harness: ' + m), { harness: true });

const one = async (db, sql, args) => { const r = (await db.query(sql, args)).rows[0]; return r ? Object.values(r)[0] : null; };
/* one press, in a savepoint: a call that raises reads as { raised }, never as a broken arm */
async function as(db, uid, sql, args, keepRate) {
  if (!keepRate) await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await db.query('savepoint cp');
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
  try {
    await db.query('set local role authenticated');
    const v = await one(db, sql, args);
    await db.query('reset role');
    await db.query('release savepoint cp');
    return v;
  } catch (e) { await db.query('rollback to savepoint cp'); return { raised: String(e.message).slice(0, 160) }; }
  finally { await db.query(`select set_config('request.jwt.claim.sub', '', true)`); }
}
const set = (db, uid, whispers, invites, slot = 0, keepRate = false) => as(db, uid, 'select public.hr_contact_set($1, $2, $3)', [slot, whispers, invites], keepRate);
const whisper = (db, from, to, body, k = key()) => as(db, from, 'select public.hr_whisper_send(0, $1, $2, $3::uuid)', [to, body, k]);
const befriend = (db, x, y) => db.query('insert into public.friend_links (user_lo, user_hi) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid)) on conflict do nothing', [x, y]);
const envelope = async (db, uid, slot) => { const v = await as(db, uid, 'select public.hr_load($1)', [slot]); return v && v.presence; };

/* A leads a clan and has a hero in town, two more, and one out hunting; every screen is open, so a push has somewhere to go */
async function world(db) {
  await db.exec(`create schema if not exists realtime;
    create table if not exists realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
      event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
    create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
      'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';`);
  await db.query('update public.hr_hunt_config set enabled = true where id');
  for (const [u, name] of [[A, 'Probe Sender'], [B, 'Probe Picker'], [C, 'Probe Third']]) {
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
    await db.query('insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name', [u, name]);
    await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'contact-picks') on conflict (user_id) do nothing`, [u]);
    const v = await as(db, u, 'select public.hr_create_character(0)');
    if (!v || v.ok !== true) throw harness('hr_create_character refused: ' + js(v));
    await db.query('insert into public.social_presence (user_id, slot, seen_at) values ($1, 0, now()) on conflict (user_id) do update set seen_at = now()', [u]);
  }
  await db.query('insert into public.player_state (user_id, slot) values ($1, 1), ($1, $3), ($2, 1)', [A, B, HUNTER]);
  /* the sender is Level 5: under it a stranger's whisper waits on the Level (3010), which tests/chat-level.mjs holds */
  await db.query('update public.player_state set level_xp = (select min(x) from generate_series(0, 200000) x where public.hr_char_level(x) >= 5) where user_id in ($1, $2, $3) and slot = 0', [A, B, C]);
  /* (a hero with no claimed name is not in the world: hr_load answers needs_name) */
  await db.query(`insert into public.character_names (user_id, slot, name, canonical) select $1, n.s, n.w, public.hr_canon_display_name(n.w) from (values (0, 'Pickworth'), (1, 'Pickering')) n(s, w)`, [B]);
  const clan = await one(db, `insert into public.clans (name, created_by, tag, join_policy) values ('Probe Contacts', $1, 'PCT', 'invite') returning id`, [A]);
  await db.query(`insert into public.clan_members (clan_id, user_id, role) values ($1, $2, 'leader')`, [clan, A]);
  await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, 20) on conflict (user_id, slot, item_id) do update set qty = 20', [A, HUNTER, FOOD]);
  const enter = await as(db, A, `select public.hr_hunt_enter($1, $2, jsonb_build_array(jsonb_build_object('item', $3::text, 'qty', 20)), 0, null, $4::uuid)`, [HUNTER, HUNT, FOOD, key()]);
  if (!enter || enter.ok !== true) throw harness('the hunter could not enter: ' + js(enter));
  await db.query('delete from realtime.messages');
  return { clan, name: await one(db, 'select public.hr_character_name($1, 0)', [B]) };
}
/* every door, pressed by A at B: the answer's error, or 'through' */
async function doors(db, w) {
  const answers = {
    whisper: await whisper(db, A, B, 'zq ' + key().slice(0, 8)),
    'party invite by name': await as(db, A, 'select public.hr_hunt_party_invite(0, $1, $2::uuid)', [w.name, key()]),
    'party invite by account': await as(db, A, 'select public.hr_hunt_party_invite_player(0, $1::uuid, 0, $2::uuid)', [B, key()]),
    'party invite from a hunt': await as(db, A, 'select public.hr_hunt_leave_invite($1, $2::uuid, 0, null, $3::uuid)', [HUNTER, B, key()]),
    'clan invite': await as(db, A, 'select public.hr_clan_invite($1)', [B]),
  };
  return Object.fromEntries(Object.entries(answers).map(([d, v]) => [d, v && v.ok === true ? 'through' : (v && (v.error || v.raised)) || js(v)]));
}
const shut = (d) => (d === 'whisper' ? 'whispers_closed' : 'invites_closed');
const wrong = (read, want) => Object.entries(read).filter(([d, r]) => r !== (typeof want === 'function' ? want(d) : want)).map(([d, r]) => d + ' read ' + r);
/* what A's presses left at B, each with its count */
const left = async (db) => {
  const n = async (sql) => Number(await one(db, sql, [A, B]));
  const out = { lines: await n('select count(*) from public.chat_whispers where from_id = $1 and to_id = $2'),
    'party invites': await n('select count(*) from public.hunt_party_invites where from_user = $1 and to_user = $2'),
    'clan invites': await n('select count(*) from public.clan_invites where invited_by = $1 and user_id = $2'),
    parties: await n('select count(*) from public.hunt_party_members where user_id = $1 and $2::uuid is not null'),
    'heroes called home': await n(`select count(*) from public.hunt_leave_plans where user_id = $1 and state = 'waiting' and $2::uuid is not null`),
    pushes: await n(`select count(*) from realtime.messages where topic like '%' || $2::text || '%' and $1::uuid is not null`) };
  return Object.entries(out).filter(([, c]) => c).map(([k, c]) => c + ' ' + k).join(', ');
};

const ARMS = {
  'CP-DEFAULT': async (db) => {
    const w = await world(db), bad = [];
    const env = await envelope(db, B, 0);
    if (!env || env.whispers !== 'everyone' || env.invites !== 'everyone' || env.quiet !== false) bad.push('the envelope of a player who never picked reads ' + js(env));
    bad.push(...wrong(await doors(db, w), 'through').map((x) => 'a stranger\'s ' + x));
    for (const what of ['lines', 'party invites', 'clan invites', 'parties', 'heroes called home', 'pushes']) if (!(await left(db)).includes(what)) bad.push('the open doors left no ' + what + ' (CP-NOBODY would prove nothing)');
    if (Number(await one(db, 'select count(*) from public.account_contact'))) bad.push('a row was written for a player who never picked');
    return bad;
  },

  'CP-SET': async (db) => {
    await world(db);
    const bad = [], journal = () => one(db, `select coalesce(jsonb_agg(jsonb_build_array(l.slot, l.intent, l.meta) order by l.id), '[]'::jsonb) from public.player_ledger l where l.user_id = $1 and l.intent like 'contact_set%'`, [B]);
    const kept = () => one(db, 'select jsonb_build_array(c.whispers, c.invites) from public.account_contact c where c.user_id = $1', [B]);
    const r = await set(db, B, 'friends', null);
    if (!r || r.ok !== true || r.whispers !== 'friends' || r.invites !== 'everyone' || r.changed !== true || Object.keys(r).sort().join() !== 'changed,envelope,invites,ok,whispers') bad.push('the pick answered ' + js({ ...r, envelope: undefined }));
    if (!r || !r.envelope || r.envelope.ok !== true || !r.envelope.presence || r.envelope.presence.whispers !== 'friends' || r.envelope.state.slot !== 0) bad.push('the answer is not the envelope of the hero on screen');
    const two = await set(db, B, null, 'nobody', 1);
    if (!two || two.whispers !== 'friends' || two.invites !== 'nobody' || !two.envelope || two.envelope.state.slot !== 1) bad.push('a null moved the other pick, or hero 1 was not answered: ' + js({ ...two, envelope: undefined }));
    /* it stands on every hero's envelope, read again later */
    for (const slot of [0, 1]) { const p = await envelope(db, B, slot); if (!p || p.whispers !== 'friends' || p.invites !== 'nobody' || p.quiet !== false) bad.push('read again, hero ' + slot + ' says ' + js(p)); }
    const same = await set(db, B, 'friends', 'nobody');
    if (!same || same.ok !== true || same.changed !== false) bad.push('the same picks again answered ' + js({ ...same, envelope: undefined }));
    const told = await journal();
    if (js(told) !== js([[0, 'contact_set:friends:everyone', { op: 'contact', to: { invites: 'everyone', whispers: 'friends' }, from: { invites: 'everyone', whispers: 'everyone' } }],
      [1, 'contact_set:friends:nobody', { op: 'contact', to: { invites: 'nobody', whispers: 'friends' }, from: { invites: 'everyone', whispers: 'friends' } }]])) bad.push('the journal reads ' + js(told));
    /* forged and empty intents */
    for (const [what, a, want] of [['a word outside the three', ['Everyone', null], 'bad_intent'], ['a word outside the three, for invites', ['everyone', 'clan'], 'bad_intent'],
      ['an empty word', ['', 'everyone'], 'bad_intent'], ['nothing', [null, null], 'bad_intent'], ['a slot with no hero', ['everyone', 'everyone', 4], 'no_character'], ['no slot', ['everyone', 'everyone', null], 'bad_slot']]) {
      const v = await as(db, B, 'select public.hr_contact_set($1, $2, $3)', [a.length > 2 ? a[2] : 0, a[0], a[1]]);
      if (!v || v.ok !== false || v.error !== want) bad.push(what + ' answered ' + js({ ...v, envelope: undefined }) + ', want ' + want);
    }
    for (const sql of [`update public.account_contact set whispers = 'everyone'`, 'delete from public.account_contact', `insert into public.account_contact (user_id, whispers) values ('${C}', 'nobody')`, 'select count(*) from public.account_contact',
      `select public.hr_contact_ok('${A}', '${B}', 'whispers')`, `select public.hr_presence_view('${B}', 0)`]) {
      const v = await as(db, B, sql);
      if (!v || !/permission denied/.test(String(v.raised))) bad.push('a client ran: ' + sql + ' -> ' + js(v));
    }
    if (js(await kept()) !== js(['friends', 'nobody'])) bad.push('a refused press left the picks at ' + js(await kept()));
    /* six a minute, for the account */
    await db.query('delete from public.hr_rate_counters where user_id = $1', [B]);
    const run = [];
    for (let i = 0; i < 7; i++) { const v = await set(db, B, i % 2 ? 'friends' : 'nobody', null, i % 2, true); run.push(v && v.ok === true ? 'ok' : v && v.error); }
    if (run.join() !== 'ok,ok,ok,ok,ok,ok,rate_limited') bad.push('seven in a minute read ' + run.join());
    return bad;
  },

  'CP-FRIENDS': async (db) => {
    const w = await world(db), bad = [];
    await whisper(db, A, B, 'zq while it was open');   // a line of the sender's own opens nothing for it later
    await set(db, B, 'friends', 'friends');
    bad.push(...wrong(await doors(db, w), shut).map((x) => 'a stranger\'s ' + x));
    const ask = await as(db, A, 'select public.hr_friend_request($1)', [B]);
    if (!ask || ask.state !== 'requested') throw harness('the friend request answered ' + js(ask));
    bad.push(...wrong(await doors(db, w), shut).map((x) => 'with the friend request waiting, ' + x));
    const yes = await as(db, B, 'select public.hr_friend_answer($1, true)', [A]);
    if (!yes || yes.state !== 'friends') throw harness('the accept answered ' + js(yes));
    bad.push(...wrong(await doors(db, w), 'through').map((x) => 'a friend\'s ' + x));
    return bad;
  },

  'CP-NOBODY': async (db) => {
    const w = await world(db), bad = [];
    await befriend(db, A, B);
    await set(db, B, 'nobody', 'nobody');
    await db.query('delete from realtime.messages');
    bad.push(...wrong(await doors(db, w), shut).map((x) => 'a friend\'s ' + x));
    const over = await left(db);
    if (over) bad.push('the refused presses left ' + over);
    /* each pick shuts its own doors: with whispers alone off, every invite gets through */
    await set(db, B, null, 'everyone');
    bad.push(...wrong(await doors(db, w), (d) => (d === 'whisper' ? 'whispers_closed' : 'through')).map((x) => 'whispers alone off: ' + x));
    await db.query('delete from public.hunt_leave_plans where user_id = $1', [A]);
    await db.query('delete from public.hunt_party_invites where from_user = $1', [A]);
    /* pressed from a hunt while the pick was open, finished after it closed: refused at the finish, and the plan says why */
    const plan = await as(db, A, 'select public.hr_hunt_leave_invite($1, $2::uuid, 0, null, $3::uuid)', [HUNTER, B, key()]);
    if (!plan || plan.pending !== true) return bad.concat('with invites open again, an invite from a hunt read ' + js(plan));
    await set(db, B, null, 'nobody');
    await db.query(`update public.hunt_sessions set ended_at = now(), end_reason = coalesce(end_reason, 'left') where user_id = $1 and slot = $2 and ended_at is null`, [A, HUNTER]);
    const done = await one(db, `select public.hr_leave_then_run(p.id) from public.hunt_leave_plans p where p.user_id = $1 and p.state = 'waiting'`, [A]);
    if (!done || done.state !== 'dropped' || done.why !== 'invites_closed') bad.push('the invite waiting for its hero ended ' + js(done));
    if ((await left(db)).includes('party invites')) bad.push('the invite waiting for its hero left ' + await left(db));
    return bad;
  },

  'CP-ANSWER': async (db) => {
    await world(db);
    const bad = [], k = key();
    const before = await whisper(db, A, B, 'zq before the pick', k);
    if (!before || before.ok !== true) throw harness('the open line answered ' + js(before));
    await set(db, B, 'nobody', null);
    const again = await whisper(db, A, B, 'zq before the pick', k);
    if (!again || again.replayed !== true || again.line.id !== before.line.id) bad.push('the press already made reads ' + js(again));
    const cold = await whisper(db, A, B, 'zq cold');
    if (!cold || cold.error !== 'whispers_closed') bad.push('nobody, before B wrote: ' + js(cold));
    const wrote = await whisper(db, B, A, 'zq from the picker');
    if (!wrote || wrote.ok !== true) bad.push('a player who takes no whispers could not send one: ' + js(wrote));
    const answer = await whisper(db, A, B, 'zq the answer');
    if (!answer || answer.ok !== true) bad.push('the answer read ' + js(answer));
    const third = await whisper(db, C, B, 'zq from a third');
    if (!third || third.error !== 'whispers_closed') bad.push('B wrote to A, and C got through: ' + js(third));
    for (const [ago, want] of [['23 hours 59 minutes', 'through'], ['24 hours 1 minute', 'whispers_closed']]) {
      await db.exec('alter table public.chat_whispers disable trigger user');   // (a line is immutable; only its age is moved, here)
      await db.query('update public.chat_whispers set created_at = now() - $2::interval where from_id = $1', [B, ago]);
      await db.exec('alter table public.chat_whispers enable trigger user');
      const v = await whisper(db, A, B, 'zq after ' + ago);
      if ((v && v.ok === true ? 'through' : v && v.error) !== want) bad.push('an answer ' + ago + ' later read ' + js(v) + ', want ' + want);
    }
    return bad;
  },

  'CP-OWN': async (db) => {
    await world(db);
    const bad = [];
    await set(db, A, 'nobody', 'nobody');
    const byId = await as(db, A, 'select public.hr_hunt_party_invite_player(0, $1::uuid, 1, $2::uuid)', [A, key()]);
    if (!byId || byId.ok !== true || Number(await one(db, 'select count(*) from public.hunt_party_members where user_id = $1', [A])) !== 2) bad.push('an own hero by account read ' + js(byId));
    await db.query('insert into public.player_state (user_id, slot) values ($1, 3)', [A]);
    const own = await as(db, A, 'select public.hr_hunt_party_invite_own(0, 3, $1::uuid)', [key()]);
    if (!own || own.ok !== true) bad.push('an own hero by its slot read ' + js(own));
    const hunting = await as(db, A, 'select public.hr_hunt_leave_invite(0, $1::uuid, $2, null, $3::uuid)', [A, HUNTER, key()]);
    if (!hunting || hunting.ok !== true) bad.push('an own hero out hunting read ' + js(hunting));
    for (const what of ['whispers', 'invites']) if (await one(db, 'select public.hr_contact_ok($1, $1, $2)', [A, what]) !== true) bad.push('the rule shuts an account out of its own ' + what);
    return bad;
  },

  'CP-BLOCK': async (db) => {
    const w = await world(db), bad = [];
    await befriend(db, A, B);
    await whisper(db, B, A, 'zq an open answer');
    for (const [who, from, to] of [['B blocked A', B, A], ['A blocked B', A, B]]) {
      await db.query('insert into public.chat_blocks (blocker_id, blocked_id) values ($1, $2)', [from, to]);
      for (const pick of ['everyone', 'friends', 'nobody']) {
        await set(db, B, pick, pick);
        bad.push(...wrong(await doors(db, w), 'unavailable').map((x) => who + ', ' + pick + ': ' + x));
      }
      await db.query('delete from public.chat_blocks where blocker_id = $1 and blocked_id = $2', [from, to]);
    }
    return bad;
  },

  'CP-ASKS': async (db) => {
    const w = await world(db), bad = [];
    const inv = await as(db, A, 'select public.hr_hunt_party_invite_player(0, $1::uuid, 0, $2::uuid)', [B, key()]);
    const seat = await as(db, A, 'select public.hr_clan_invite($1)', [B]);
    if (!inv || inv.ok !== true || !seat || seat.ok !== true) throw harness('the open invites answered ' + js([inv, seat]));
    await set(db, B, 'nobody', 'nobody');
    const ask = await as(db, C, 'select public.hr_friend_request($1)', [B]);
    if (!ask || ask.state !== 'requested') bad.push('a friend request read ' + js(ask));
    const id = await one(db, 'select id from public.hunt_party_invites where to_user = $1', [B]);
    const join = await as(db, B, 'select public.hr_hunt_party_join_with(0, $1::uuid, array[]::int[], $2::uuid)', [id, key()]);
    if (!join || join.ok !== true) bad.push('B\'s Join of an invite sent before the pick read ' + js({ ...join, envelopes: undefined }));
    const clan = await as(db, B, 'select public.clan_join($1::uuid)', [w.clan]);
    if (!clan || clan.ok !== true) bad.push('B\'s Join of a clan invite sent before the pick read ' + js(clan));
    return bad;
  },

  'CP-DATA': async (db) => {
    await world(db);
    const bad = [];
    await set(db, B, 'friends', 'nobody');
    const mine = js(await as(db, B, 'select public.hr_account_export()')), theirs = js(await as(db, A, 'select public.hr_account_export()'));
    if (!/account_contact/.test(mine) || !/"invites":\s*"nobody"/.test(mine)) bad.push('the owner\'s data download leaves the picks out');
    if (theirs.includes(B)) bad.push('another player\'s data download names the account');
    const row = (await db.query(`select purge, export from public.hr_account_data_map where tbl = 'account_contact' and col = 'user_id'`)).rows[0];
    if (!row || row.purge !== 'fk' || row.export !== 'own') bad.push('the data map reads ' + js(row));
    await db.query('insert into auth.users (id) values ($1)', ['000000c0-0000-4000-a000-0000c0a7ac09']);
    await db.query(`insert into public.account_contact (user_id, whispers) values ($1, 'nobody')`, ['000000c0-0000-4000-a000-0000c0a7ac09']);
    await db.query('delete from auth.users where id = $1', ['000000c0-0000-4000-a000-0000c0a7ac09']);
    if (Number(await one(db, 'select count(*) from public.account_contact where user_id = $1', ['000000c0-0000-4000-a000-0000c0a7ac09']))) bad.push('the picks outlived their account');
    return bad;
  },
};

const WHISPER = 'public.hr_whisper_send(integer,text,text,uuid)', CORE = 'public.hr_party_invite_core(uuid,integer,uuid,integer,text,uuid)';
const LEAVE = 'public.hr_hunt_leave_invite(integer,uuid,integer,text,uuid)', CLAN = 'public.hr_clan_invite(text)';
const OK = 'public.hr_contact_ok(uuid,uuid,text)', SET = 'public.hr_contact_set(integer,text,text)', VIEW = 'public.hr_presence_view(uuid,integer)';
const MUTANTS = [
  { arm: 'CP-DEFAULT', name: 'no row is friends', fn: OK, find: "coalesce(v_pick, 'everyone')", repl: "coalesce(v_pick, 'friends')", want: /^a stranger's/ },
  { arm: 'CP-NOBODY', name: 'a whisper asks no pick', fn: WHISPER, find: "if not public.hr_contact_ok(v_uid, v_to, 'whispers')", repl: 'if false', want: /^a friend's whisper read through/ },
  { arm: 'CP-NOBODY', name: 'a party invite asks no pick', fn: CORE, find: "if not public.hr_contact_ok(p_uid, p_t_user, 'invites') then", repl: 'if false then', want: /^a friend's party invite by name read through/ },
  { arm: 'CP-NOBODY', name: 'an invite from a hunt calls the hero home first', fn: LEAVE, find: "if not public.hr_contact_ok(v_uid, v_tu, 'invites') then", repl: 'if false then', want: /^a friend's party invite from a hunt read through/ },
  { arm: 'CP-NOBODY', name: 'a clan invite asks no pick', fn: CLAN, find: "if not public.hr_contact_ok(v_uid, v_t.target_user, 'invites') then", repl: 'if false then', want: /^a friend's clan invite read through/ },
  { arm: 'CP-NOBODY', name: 'a refused invite makes a party', fn: CORE, find: "if not public.hr_contact_ok(p_uid, p_t_user, 'invites') then return", repl: "if not public.hr_contact_ok(p_uid, p_t_user, 'invites') then perform public.hr_party_open(p_uid, p_slot); return", want: /^the refused presses left/ },
  { arm: 'CP-NOBODY', name: 'nobody lets friends through', fn: OK, find: 'else false end;', repl: 'else public.hr_social_friends(p_from, p_to) end;', want: /^a friend's/ },
  { arm: 'CP-FRIENDS', name: 'friends lets everyone through', fn: OK, find: 'public.hr_social_friends(p_from, p_to)', repl: 'true', want: /^a stranger's/ },
  { arm: 'CP-FRIENDS', name: 'a waiting request counts as a friend', fn: OK, find: 'public.hr_social_friends(p_from, p_to)', repl: '(public.hr_social_friends(p_from, p_to) or exists (select 1 from public.friend_requests q where q.from_id = p_from and q.to_id = p_to))', want: /^with the friend request waiting/ },
  { arm: 'CP-NOBODY', name: 'one pick is read for the other', fn: OK, find: "case p_kind when 'whispers' then c.whispers else c.invites end", repl: "case p_kind when 'whispers' then c.invites else c.whispers end", want: /^whispers alone off/ },
  { arm: 'CP-FRIENDS', name: 'the sender\'s own old line lets it back in', fn: WHISPER, find: 'w.from_id = v_to and w.to_id = v_uid and w.created_at', repl: 'w.from_id = v_uid and w.to_id = v_to and w.created_at', want: /^a stranger's whisper read through/ },
  { arm: 'CP-ANSWER', name: 'no answer gets through', fn: WHISPER, find: "and w.created_at > now() - interval '24 hours'", repl: 'and false', want: /^the answer read/ },
  { arm: 'CP-ANSWER', name: 'an answer never lapses', fn: WHISPER, find: "interval '24 hours'", repl: "interval '24 days'", want: /^an answer 24 hours 1 minute/ },
  { arm: 'CP-ANSWER', name: 'one line opens the door to everyone', fn: WHISPER, find: 'w.from_id = v_to and w.to_id = v_uid and w.created_at', repl: 'w.from_id = v_to and w.created_at', want: /^B wrote to A, and C got through/ },
  { arm: 'CP-OWN', name: 'the rule shuts an account out of itself', fn: OK, find: 'if p_from = p_to then return true; end if;', repl: '', want: /^the rule shuts/ },
  { arm: 'CP-BLOCK', name: 'a whisper names the pick across a block', fn: WHISPER, find: '  if public.hr_social_blocked(v_uid, v_to) or', repl: "  if not public.hr_contact_ok(v_uid, v_to, 'whispers') then return jsonb_build_object('ok', false, 'error', 'whispers_closed'); end if;\n  if public.hr_social_blocked(v_uid, v_to) or", want: /blocked.*whisper read whispers_closed/ },
  { arm: 'CP-BLOCK', name: 'a clan invite names the pick across a block', fn: CLAN, find: '  if public.hr_social_blocked(v_uid, v_t.target_user) then', repl: "  if not public.hr_contact_ok(v_uid, v_t.target_user, 'invites') then return jsonb_build_object('ok', false, 'error', 'invites_closed'); end if;\n  if public.hr_social_blocked(v_uid, v_t.target_user) then", want: /blocked.*clan invite read invites_closed/ },
  { arm: 'CP-SET', name: 'a forged word is taken', fn: SET, find: 'or not coalesce(p_invites = any (c_words), true)', repl: '', want: /^a word outside the three, for invites/ },
  { arm: 'CP-SET', name: 'a null puts the other pick back to everyone', fn: SET, find: 'coalesce(p_whispers, v_was.whispers)', repl: "coalesce(p_whispers, 'everyone')", want: /^a null moved the other pick/ },
  { arm: 'CP-SET', name: 'the same picks are journalled again', fn: SET, find: 'if v_changed then', repl: 'if true then', want: /^the journal reads/ },
  { arm: 'CP-SET', name: 'the envelope forgets a pick', fn: VIEW, find: "coalesce(min(c.invites), 'everyone')", repl: "'everyone'", want: /^read again, hero 0/ },
  { arm: 'CP-SET', name: 'no limit a minute', fn: SET, find: "'contact:set', 6,", repl: "'contact:set', 600,", want: /^seven in a minute/ },
  { arm: 'CP-SET', name: 'a client writes the table', also: 'grant select, insert, update, delete on public.account_contact to authenticated; alter table public.account_contact disable row level security', want: /^a client ran/ },
  { arm: 'CP-DATA', name: 'the owner\'s download leaves the picks out', also: `update public.hr_account_data_map set export = 'no' where tbl = 'account_contact'`, want: /^the owner's data download/ },
];

async function runArm(db, name, plant) {
  await db.query('begin');
  try {
    if (plant) await plant();
    return await ARMS[name](db);
  } catch (e) { return [(e.harness ? '' : 'threw: ') + String(e.message).slice(0, 400)]; }
  finally { await db.query('rollback'); await db.query('reset role'); }
}

async function main() {
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  let red = 0;
  if (process.argv.includes('--mutate')) {
    for (const m of MUTANTS) {
      const got = await runArm(db, m.arm, async () => {
        if (m.fn) {
          const def = (await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
          if (!def.includes(m.find)) throw harness(m.fn + ' has no ' + js(m.find.slice(0, 60)));
          await db.exec(def.replace(m.find, () => m.repl));
        }
        if (m.also) await db.exec(m.also);
      });
      if (got.some((p) => /^harness/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); await closeReplays(); process.exit(2); }
      const hit = got.find((p) => m.want.test(p) && !/^threw/.test(p));
      if (!hit) red++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.arm + ' ' + m.name + ': ' + (hit || got[0] || 'every check held').slice(0, 160));
    }
    console.log('contact-picks-db --mutate: ' + (red ? red + ' ESCAPED' : MUTANTS.length + '/' + MUTANTS.length + ' caught'));
  } else {
    for (const name of Object.keys(ARMS)) {
      const p = await runArm(db, name);
      if (p.length) { red++; for (const x of p) console.log('  ✗ ' + name + ': ' + x); } else console.log('  ✓ ' + name);
    }
    console.log(red ? 'contact-picks-db: ' + red + ' arm(s) red' : '✓ contact-picks-db: who may whisper to a player and invite them is asked at every door, an answer gets through for a day, and blocks win');
  }
  await closeReplays();
  process.exitCode = red ? 1 : 0;
}
if (isMain(import.meta.url)) await main();
