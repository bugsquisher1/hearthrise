#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/social-layer.mjs — THE CHEAP SOCIAL LAYER ON THE REPLAYED CHAIN (lane/c-social, FB-12; supabase/migrations/1036 to 1039).
//
//   node tests/social-layer.mjs            the arms
//   node tests/social-layer.mjs --mutate   every planted defect must turn its arm red
//
// mutant-anchors: supabase/migrations/3262-clan-level-of-hero.sql supabase/migrations/1653-hidden-hero-doors.sql supabase/migrations/1091-social-nudge.sql supabase/migrations/1127-clan-nudge.sql supabase/migrations/1129-clan-review-d.sql supabase/migrations/1134-name-confusables.sql
// (SL-NUDGE's plants read hr_social_nudge's body from it, SL-CLAN-NUDGE's and SL-INVITE-NO's 1127's trigger, the part D arms' 1129's bodies;
//  every arm reads the real replayed chain, and the migrations' own §4/§5/§7 self-checks run on the same replay)
//
// Each arm runs in its own transaction, rolled back, as the request role where a player acts (set role authenticated, the JWT's sub):
//   SL-RULES   the server's rules are tools/gen-social-catalogue.mjs catalogueOf(the data), row for row (the founding price 25-6, Global's
//              batch and slow mode 31-1, the friend link's window GR-72)
//   SL-LINK    THE FRIEND LINK FROM BOTH SIDES (GR-72): A's code, B (a new account) arrives by it; A's friends list B and B's list A, one
//              friendship row, nothing else written; a second use, an old account and a bad code are refused
//   SL-CLAN-LEVEL a clan row's Level, a member's and an asker's, is the Level of the main hero it names (3262-clan-level-of-hero.sql)
//   SL-CLAN    FOUND, FIND, JOIN, TALK: A founds a clan for exactly the server's price (one ledger row kind clan); B finds it by its tag and
//              joins; the roster lists both, the leader first; B's clan line reaches A's history; C, no member, reads none of it from the
//              table and is refused the clan channel
//   SL-HIDDEN  THE CASTLE IS HIDDEN, NEVER DROPPED (X-04, T-12): every hidden call still exists, and the request role calling it is refused
//   SL-STRIP   THE PRESENCE STRIP answers a ground nobody hunts with a total of 0 and no party, and refuses a malformed ground
//              (2124) a party on a ground is left out when the leader it is named by hides, is blocked either way or can't sign in, though the leader is in town
//   SL-LAST-ONLINE  WHEN A FRIEND WAS LAST ONLINE (1534-friend-last-online.sql): minutes, then hours, then days; nothing while online, nothing
//              ever for one that hides, and a stranger is in no list
//   SL-ONE-NAME  A FRIEND KEEPS ONE NAME (1586-friend-main-hero.sql; two friends 2026-12-22: "Robin Vale" read "Kett" once Kett was on screen, and
//              Invite went to Kett): the row, an id and a sender read the account's first hero whichever is on screen; another hero's hunt or job is
//              said with its name only while the first is idle, never a hidden one's; a hero recruited by an account that hides is hidden
//   THE APPROVED SOCIAL SCREENS (1650-friend-marks.sql, 1651-party-people-names.sql, 1652-board-profile-looks.sql; owner 2026-12-22):
//   SL-MARKS      a favorite and a note are their writer's alone: the friend's own answers, profile and data download hold neither; null leaves a value,
//                 an empty note clears it, a line break is a space, 91 characters are refused; a removal and a block take both sides'; a stranger marks nobody
//   SL-FRIEND-HEROES  a friend shows each hero that does not hide, with the outfit it wears while owned; a player that hides shows no hero and no clan
//                 on the list, here and on a profile; a request shows its one hero; a stranger none; exactly the listed fields; the 31st ask waits
//   SL-SEATS      another player's seat says that player's name, the reader's own none; the seat read costs a party of one account nothing more
//   SL-INVITE-SHARE  what an invitation says a Join would do is what the Join does: four splits of four, a hero at work or already seated passed over, a
//                 full party and a hunting one said before the press
//   SL-FRIEND-JOINS  a friend joining a full party steps out the newest seats but its only healer, then its only tank, last (audit 83); an invitation
//                 names the inviting account's first hero, whichever hero pressed, unless that one hides (audit 85; 3263-friend-joins.sql)
//   SL-BOARD-LOOK the first three rows of a board carry a look and no account; the rest none; a profile names the player to a friend and a party
//   SL-HIDER    (1652, 1653) a hero that hides opens for its own player, its party, those it invited and, as the first hero, friends, clan mates and those it asked; nobody else
//                 mate, never to a stranger
//   SL-NAMED    (2124-who-is-shown.sql) a friend request, a block, a clan invitation, a whisper and an offer name the hero that was typed, in the answer and in every list;
//                 one that hides comes with no account id and no other hero's name, and is taken back by its name or the invitation's id; an id asked for names
//                 a hero that shows; a friend reads the first hero; a player reads its own row of profiles and display_names and no table that says the rest
//   SL-NUDGE   A FRIEND'S ASK REACHES THE OTHER SCREEN AT ONCE (1091-social-nudge.sql; audit 2026-11-29 P-09: it waited for the 30 s
//              poll): an ask is one { t:'social' } on the asked account's inbox, never the asker's; the accept reaches the asker, never the
//              account that answered; a removal reaches the removed friend; an account open in no client gets none
//   THE PRE-EA SECURITY REVIEW, PART D (2026-12-04, part-d.md), each reviewer's probe as an arm (1129-clan-review-d.sql, 1127's cooldown):
//   SL-NAMES      D-2: the seven staff-word clans the review founded ("Game Master" [GM], "Hearthrise Staff" [STAF] ...) are refused
//                 name_reserved with no charge and no clan, the check before the price says so first, each is refused as a hero name, every
//                 reserved tag beside a clean name is tag_reserved, a direct write to clans is refused by the trigger; clean names pass.
//                 LOOK-ALIKES (QA pass 16 item 3, 1134-name-confusables.sql: "Garne Master" was a hero): a staff word read as it looks (rn
//                 is m, i is l, 1, 0, 4, 5) is refused as a hero and a clan, a look-alike tag (5TAF) as a tag; Garnet, Bernard, Lilian pass
//   SL-INVITE-NO  D-3: an officer's invite loop (20 in a minute) pushes ONE alert, not one a renewal; the invited account declines, the
//                 invite goes, the clan's next invite (officer or leader) is refused declined and pushes nothing, and the account cannot join
//   SL-BAN        D-4: the leader bans with the longest ban; the officer's invite is refused target_banned, the ban stands, the exile cannot
//                 join; the leader's invite lifts it and the exile comes back by invite
//   THE CLAN BASICS (1572-clan-basics.sql, 2026-12-22), each played through the client's own module:
//   SL-CAP30      a clan of a tier 1 castle seats 30 and refuses the 31st, by an open join and by a request's yes; its card says 30
//   SL-REQUEST    an account asks an invite-only clan once; the officer online hears it, reads the name and lets it in, and the account hears that; a no
//                 holds the next ask; joining anywhere ends the rest; an open clan, a fourth ask, a member's answer and a blocked asker are held off
//   SL-CLAIM      a leader away 13 days is named to nobody and can't be replaced; an officer can at 14, a member at 28, a newcomer never; the old leader
//                 stays as an officer, the chat says so in the client's words, and a leader back online for a minute keeps the clan
//   SL-HEIR       a leader who leaves hands the clan to the officer, then the member, who can sign in; a banned or leaving account only when nobody else is left
//   SL-TRADE      THE TRADE CHANNEL (1639-trade-chat.sql, owner 2026-12-22): a line said in Trade reaches another player's history and one pushed batch
//                 beside Global's, never pushed twice; the same press makes one line; a mute, a block and the send limit hold; each room is slowed by
//                 its own lines alone; the line can be reported with Trade's lines around it, and the Game Master reads where it was said
//   SL-PRIVATE    PRIVATE MESSAGES FOR 30 DAYS (1797-private-messages-kept.sql): back after three days, a player reads who wrote, however much somebody else wrote since;
//                 public rooms stay at 24 hours; an answered conversation is left out of the sign-in read and opened a page at a time; a block hides both reads
//                 and the table; a third account, and a line's id tried on another conversation, read nothing; the message can be reported; a deleted account
//                 takes both sides' lines
//   SL-FULL-LIST  (2160-friend-request-kept.sql) Accept on a full friends list refuses and the request waits; with room again it is accepted; a full list still declines
//   SL-LEDGER     D-5: an account in no clan, a removed member and anon read none of a clan's journal; its member reads all of it
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { CLAN_HIDDEN_CALLS } from './_clan-hidden.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const A = '000000c0-0000-4000-a000-00005c1a0001';
const B = '000000c0-0000-4000-a000-00005c1a0002';
const C = '000000c0-0000-4000-a000-00005c1a0003';

const one = async (db, sql, args) => { const r = await db.query(sql, args); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
/* act as a player: the request role and its JWT subject, for one statement; the owner again after */
async function as(db, uid, sql, args) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]);
  await db.query('set role authenticated');
  try { return await one(db, sql, args); } finally { await db.query('reset role'); await db.query(`select set_config('request.jwt.claim.sub', '', false)`); }
}
/* THE CLIENT'S OWN MODULE speaking to the real function as PostgREST resolves it: by its argument NAMES, as the signed-in account (a name the
   client sends that the function does not have is PGRST202 in production and a raise here) */
async function clientAccount(db, uid) {
  const M = await import(pathToFileURL(join(ROOT, 'src/session/clan-intents.js')).href);
  const server = { rpc: async (name, args) => {
    const keys = Object.keys(args || {});
    if (!/^[a-z_]+$/.test(name) || keys.some((k) => !/^p_[a-z_]+$/.test(k))) throw Object.assign(new Error('harness: a strange call ' + name), { harness: true });
    /* in a savepoint, so a call the function cannot take reads as the failed request it is, never a broken arm */
    await db.query('savepoint sl_client');
    try {
      const body = await as(db, uid, `select public.${name}(${keys.map((k, i) => k + ' => $' + (i + 1)).join(', ')})`, keys.map((k) => args[k]));
      await db.query('release savepoint sl_client');
      return { ok: true, body };
    } catch (e) {
      await db.query('rollback to savepoint sl_client');
      return { ok: false, error: 'rpc_failed: ' + String(e.message).slice(0, 120) };
    }
  } };
  return { M, account: { server } };
}

async function players(db, list) {
  for (const [uid, name, ageHours] of list) {
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
    await db.query(`insert into public.profiles (id, display_name, created_at) values ($1, $2, now() - make_interval(hours => $3))
                    on conflict (id) do update set display_name = excluded.display_name, created_at = excluded.created_at`, [uid, name, ageHours]);
    await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'social-layer') on conflict (user_id) do nothing`, [uid]);
    const v = await as(db, uid, 'select public.hr_create_character(0)');
    if (!v || v.ok !== true) throw Object.assign(new Error('hr_create_character refused: ' + JSON.stringify(v)), { harness: true });
  }
}

/* the push transport as Supabase has it (the replay has none): realtime.send writes realtime.messages */
const pushTransport = (db) => db.exec(`create schema if not exists realtime;
  create table if not exists realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
    event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
  create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
    'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';`);

const ARMS = {
  'SL-RULES': async (db) => {
    const bad = [];
    const G = await import(pathToFileURL(join(ROOT, 'tools/gen-social-catalogue.mjs')).href);
    const c = G.catalogueOf(await G.loadData(ROOT));
    const clan = (await db.query(`select found_gold::int, name_min, name_max, tag_min, tag_max, browser_max, invite_days,
      member_cap, request_days, request_max, claim_officer_days, claim_member_days from public.hr_clan_rules`)).rows;
    if (clan.length !== 1 || JSON.stringify(Object.values(clan[0])) !== JSON.stringify([c.clan.found, c.clan.nameMin, c.clan.nameMax, c.clan.tagMin, c.clan.tagMax, c.clan.browser, c.clan.invite,
      c.clan.cap, c.clan.reqDays, c.clan.reqMax, c.clan.claimOfficer, c.clan.claimMember]))
      bad.push('hr_clan_rules reads ' + JSON.stringify(clan) + ', the data ' + JSON.stringify(c.clan));
    const batch = (await db.query('select every_s, settle_s, max_lines from public.hr_chat_global_rule')).rows;
    if (batch.length !== 1 || JSON.stringify(Object.values(batch[0])) !== JSON.stringify([c.batch.every, c.batch.settle, c.batch.max])) bad.push('hr_chat_global_rule reads ' + JSON.stringify(batch));
    const slow = (await db.query('select lines_per_min, gap_s from public.hr_chat_slow_mode order by lines_per_min')).rows.map((r) => [r.lines_per_min, r.gap_s]);
    if (JSON.stringify(slow) !== JSON.stringify(c.slow.map((s) => [s.rate, s.gap]))) bad.push('hr_chat_slow_mode reads ' + JSON.stringify(slow));
    const hours = await one(db, 'select new_hours from public.hr_friend_link_rule');
    if (hours !== c.link.hours) bad.push('hr_friend_link_rule reads ' + hours + ', the data ' + c.link.hours);
    return bad;
  },

  'SL-LINK': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Sharer', 24 * 30], [B, 'Probe Newcomer', 1], [C, 'Probe Veteran', 24 * 30]]);
    const ledger0 = Number(await one(db, 'select count(*) from public.player_ledger where user_id in ($1, $2)', [A, B]));
    const code = (await as(db, A, 'select public.hr_friend_link()')).code;
    if (!/^[a-z0-9]{10}$/.test(String(code))) bad.push('A\'s code reads ' + code);
    const r = await as(db, B, 'select public.hr_friend_link_redeem($1)', [code]);
    if (!r || r.ok !== true || !r.person || r.person.id !== A) bad.push('B arriving by A\'s link answered ' + JSON.stringify(r));
    const listed = async (me, them) => ((await as(db, me, 'select public.hr_social_state(0)')).friends || []).some((f) => f.id === them);
    if (!await listed(A, B)) bad.push('A\'s friends do not list B');
    if (!await listed(B, A)) bad.push('B\'s friends do not list A');
    if (Number(await one(db, 'select count(*) from public.friend_links where user_lo = least($1::uuid, $2::uuid) and user_hi = greatest($1::uuid, $2::uuid)', [A, B])) !== 1)
      bad.push('not one friendship row');
    if (Number(await one(db, 'select count(*) from public.player_ledger where user_id in ($1, $2)', [A, B])) !== ledger0) bad.push('the link wrote to the ledger (a reward)');
    const again = await as(db, B, 'select public.hr_friend_link_redeem($1)', [code]);
    if (!again || again.error !== 'used') bad.push('a second use answered ' + JSON.stringify(again));
    const old = await as(db, C, 'select public.hr_friend_link_redeem($1)', [code]);
    if (!old || old.error !== 'not_new') bad.push('an old account answered ' + JSON.stringify(old));
    const wrong = await as(db, C, 'select public.hr_friend_link_redeem($1)', ['zzzzzzzzzz']);
    if (!wrong || wrong.error !== 'bad_code') bad.push('a bad code answered ' + JSON.stringify(wrong));
    return bad;
  },

  /* A ROW'S LEVEL IS THE LEVEL OF THE HERO IT NAMES (3262-clan-level-of-hero.sql; the second party audit's number 46): the main hero's, though another of the account is higher. */
  'SL-CLAN-LEVEL': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Founder', 24 * 30], [B, 'Probe Joiner', 24 * 30], [C, 'Probe Asker', 24 * 30]]);
    for (const [uid, name] of [[A, 'Slp Founder Two'], [C, 'Slp Asker Two']]) {
      const v = await as(db, uid, 'select public.hr_create_character(1)');
      if (!v || v.ok !== true) throw Object.assign(new Error('no second hero for ' + name + ': ' + JSON.stringify(v)), { harness: true });
      await db.query("update public.player_state set level_xp = (select level_xp + 500000 from public.player_state where user_id = $1 and slot = 1) where user_id = $1 and slot = 1", [uid]);
    }
    const lv = async (uid, slot) => Number(await one(db, 'select public.hr_level_of($1, $2)', [uid, slot]));
    if (!(await lv(A, 1) > await lv(A, 0)) || !(await lv(C, 1) > await lv(C, 0))) throw Object.assign(new Error('the second heroes are no higher'), { harness: true });
    const price = Number(await one(db, 'select found_gold from public.hr_clan_rules'));
    await db.query('insert into public.account_wallet as w (user_id, gold) values ($1, $2) on conflict (user_id) do update set gold = excluded.gold', [A, price]);
    const f = await as(db, A, 'select public.hr_clan_found(0, $1, $2, $3, $4, $5::uuid)', ['Sl Level Hall', 'sll', 'open', price, crypto.randomUUID()]), clan = f && f.clan && f.clan.id;
    if (!clan) throw Object.assign(new Error('no clan: ' + JSON.stringify(f)), { harness: true });
    await db.query("insert into public.clan_requests (clan_id, user_id, state, asked_at, expires_at) values ($1, $2, 'pending', now(), now() + interval '1 day')", [clan, C]);
    const r = await as(db, A, 'select public.hr_clan_roster()');
    const row = (r.members || []).find((m) => m.id === A), ask = (r.requests || []).find((m) => m.id === C);
    for (const [what, x, uid] of [['the member', row, A], ['who asks to join', ask, C]]) {
      if (!x || x.slot !== 0 || x.level !== await lv(uid, 0)) bad.push(what + ' reads ' + JSON.stringify(x) + ', the hero named is Level ' + await lv(uid, 0) + ', the other ' + await lv(uid, 1));
    }
    return bad;
  },

  'SL-CLAN': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Founder', 24 * 30], [B, 'Probe Joiner', 24 * 30], [C, 'Probe Outsider', 24 * 30]]);
    const price = Number(await one(db, 'select found_gold from public.hr_clan_rules'));
    await db.query('insert into public.account_wallet as w (user_id, gold) values ($1, $2) on conflict (user_id) do update set gold = excluded.gold', [A, price + 5]);
    const roster0 = await as(db, A, 'select public.hr_clan_roster()');
    if (!roster0 || roster0.clan !== null || Number(roster0.price) !== price) bad.push('the roster before quotes ' + JSON.stringify(roster0));
    const f = await as(db, A, 'select public.hr_clan_found(0, $1, $2, $3, $4, $5::uuid)', ['Sl Probe Hall', 'slp', 'open', price, crypto.randomUUID()]);
    if (!f || f.ok !== true || !f.clan || f.clan.tag !== 'SLP') bad.push('the founding answered ' + JSON.stringify(f));
    const id = f && f.clan && f.clan.id;
    if (Number(await one(db, 'select gold from public.account_wallet where user_id = $1', [A])) !== 5) bad.push('the purse did not fall by exactly the price');
    if (Number(await one(db, `select count(*) from public.player_ledger where user_id = $1 and kind = 'clan' and gold = $2`, [A, -price])) !== 1) bad.push('the charge is not one ledger row kind clan');
    const found = await as(db, B, 'select public.hr_clan_browser($1, 10)', ['sl']);
    if (!found || !(found.clans || []).some((c) => c.id === id)) bad.push('B\'s search by tag read ' + JSON.stringify(found));
    const j = await as(db, B, 'select public.clan_join($1::uuid)', [id]);
    if (!j || j.ok !== true) bad.push('B could not join: ' + JSON.stringify(j));
    const roster = await as(db, A, 'select public.hr_clan_roster()');
    const ids = ((roster && roster.members) || []).map((m) => m.id + ':' + m.role);
    if (ids.join(',') !== A + ':leader,' + B + ':member') bad.push('the roster reads ' + JSON.stringify(ids));
    await db.query('delete from public.hr_rate_counters where user_id in ($1, $2, $3)', [A, B, C]);
    const line = await as(db, B, `select public.hr_chat_send(0, 'clan', 'sl clan probe')`);
    if (!line || line.ok !== true || line.line.channel !== 'clan:' + id) bad.push('B\'s clan line answered ' + JSON.stringify(line));
    const hist = await as(db, A, 'select public.hr_chat_recent(0)');
    if (!hist || hist.clan !== 'clan:' + id || !(hist.lines || []).some((l) => l.body === 'sl clan probe')) bad.push('A does not read B\'s clan line: ' + JSON.stringify(hist && hist.clan));
    const seen = Number(await as(db, C, 'select count(*) from public.chat_messages where channel = $1', ['clan:' + id]));
    if (seen !== 0) bad.push('C, no member, reads ' + seen + ' clan lines from the table');
    const cs = await as(db, C, `select public.hr_chat_send(0, 'clan', 'x')`);
    if (!cs || cs.error !== 'not_in_clan') bad.push('C\'s clan line answered ' + JSON.stringify(cs));
    return bad;
  },

  'SL-HIDDEN': async (db) => {
    const bad = [];
    for (const name of CLAN_HIDDEN_CALLS) {
      const sigs = (await db.query(`select p.oid::regprocedure::text as sig, pg_get_function_identity_arguments(p.oid) as args, p.pronargs as n
                                      from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = $1`, [name])).rows;
      if (!sigs.length) { bad.push(name + ' was dropped'); continue; }
      for (const s of sigs) {
        await db.query('savepoint sl_hidden');
        let refused = false;
        try {
          await db.query('set role authenticated');
          await db.query(`select public.${name}(${Array.from({ length: s.n }, () => 'null').join(', ')})`);
        } catch (e) { refused = /permission denied/i.test(String(e.message)); }
        await db.query('rollback to savepoint sl_hidden');
        await db.query('reset role');
        if (!refused) bad.push('the request role ran ' + s.sig);
      }
    }
    return bad;
  },

  /* 1534-friend-last-online.sql: when a friend was last online, never for one that hides, and never a stranger's */
  'SL-LAST-ONLINE': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Asker', 24 * 30], [B, 'Probe Asked', 24 * 30], [C, 'Probe Stranger', 24 * 30]]);
    await as(db, A, 'select public.hr_friend_request($1)', [B]);
    await as(db, B, 'select public.hr_friend_answer($1, true)', [A]);
    const seen = (uid, ago) => db.query('insert into public.social_presence (user_id, slot, seen_at) values ($1, 0, now() - $2::interval) on conflict (user_id) do update set seen_at = excluded.seen_at', [uid, ago]);
    await seen(C, '2 hours');
    const list = async () => (await as(db, A, 'select public.hr_social_state(0)')).friends;
    for (const [ago, want] of [['10 seconds', undefined], ['5 minutes', 5], ['119 minutes', 60], ['47 hours', 1440]]) {
      await seen(B, ago);
      const f = await list();
      if (f.length !== 1 || f[0].seen_min !== want || f[0].online !== (want === undefined)) bad.push('a friend open ' + ago + ' ago reads ' + JSON.stringify(f));
    }
    await db.query('update public.player_state set presence_quiet = true where user_id = $1', [B]);
    const hid = (await list())[0];
    if (hid.online !== false || 'seen_min' in hid) bad.push('a friend that hides says when it was last online: ' + JSON.stringify(hid));
    return bad;
  },

  /* 1586-friend-main-hero.sql: one account, one name, whichever hero is on screen */
  'SL-FULL-LIST': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Asker', 24 * 30], [B, 'Probe Full', 24 * 30]]);
    const other = "('000000c0-0000-4000-b000-' || lpad(n::text, 12, '0'))::uuid";
    await db.query(`insert into auth.users (id) select ${other} from generate_series(1, 200) n on conflict (id) do nothing`);
    const fill = (from) => db.query(`insert into public.friend_links (user_lo, user_hi) select least($1::uuid, ${other}), greatest($1::uuid, ${other}) from generate_series($2::int, 200) n`, [B, from]);
    const waiting = async () => Number(await one(db, 'select count(*) from public.friend_requests where from_id = $1 and to_id = $2', [A, B])) === 1;
    const answer = (yes) => as(db, B, 'select public.hr_friend_answer($1, $2)', [A, yes]);
    await fill(1);
    await as(db, A, 'select public.hr_friend_request($1)', [B]);
    const full = await answer(true);
    if (!full || full.error !== 'too_many') bad.push('Accept on a full list answered ' + JSON.stringify(full));
    if (!await waiting()) bad.push('Accept on a full list took the request away');
    await db.query(`delete from public.friend_links where $1::uuid in (user_lo, user_hi) and '000000c0-0000-4000-b000-000000000200'::uuid in (user_lo, user_hi)`, [B]);
    const yes = await answer(true);
    if (!yes || yes.state !== 'friends' || await waiting()) bad.push('with room again Accept answered ' + JSON.stringify(yes));
    await as(db, A, 'select public.hr_friend_remove($1)', [B]);
    await fill(200);
    await as(db, A, 'select public.hr_friend_request($1)', [B]);
    const no = await answer(false);
    if (!no || no.state !== 'declined' || await waiting()) bad.push('Decline on a full list answered ' + JSON.stringify(no));
    return bad;
  },

  'SL-ONE-NAME': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Asker', 24 * 30], [B, 'Probe Asked', 24 * 30]]);
    await as(db, A, 'select public.hr_friend_request($1)', [B]);
    await as(db, B, 'select public.hr_friend_answer($1, true)', [A]);
    await db.query("insert into public.player_state (user_id, slot) values ($1, 1), ($1, 2)", [B]);
    await db.query("insert into public.character_names (user_id, slot, name, canonical) values ($1, 0, 'Probe Robin', 'probe robin'), ($1, 1, 'Probe Kett', 'probe kett') on conflict (user_id, slot) do update set name = excluded.name, canonical = excluded.canonical", [B]);
    const row = async () => ((await as(db, A, 'select public.hr_social_state(0)')).friends || [])[0] || {};
    for (const slot of [0, 1]) {
      await as(db, B, 'select public.hr_social_state($1)', [slot]);
      if (await one(db, 'select slot from public.social_presence where user_id = $1', [B]) !== slot) return ['harness: hero ' + slot + ' is not the one on screen'];
      const f = await row();
      if (f.name !== 'Probe Robin' || f.slot !== 0) bad.push('with hero ' + slot + ' on screen the friend reads ' + JSON.stringify(f));
      const t = await one(db, "select target_slot from public.hr_social_target($1)", [B]);
      if (t !== 0) bad.push('with hero ' + slot + ' on screen an invite by the row goes to hero ' + t);
    }
    /* another hero at work: said with its name while the first is idle, never once the first works or that hero hides */
    const kind = await one(db, "select kind from public.hr_trade_kinds where trade = 'mining' and stage = 'gather' order by kind limit 1");
    const job = (slot) => db.query(`insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, started_at, ends_at)
      values ($1, $2, gen_random_uuid(), 'ore_b0', $3, 'mining', 'copper_ore', 0, 1, 1, 10, 0, '{}'::jsonb, '{"bag":{},"storage":{}}'::jsonb, 1, now(), now() + interval '1 hour')`, [B, slot, kind]);
    await job(1);
    let d = (await row()).doing;
    if (!d || d.kind !== 'working' || d.name !== 'Probe Kett') bad.push('the other hero\'s job reads ' + JSON.stringify(d));
    await db.query('update public.player_state set presence_quiet = true where user_id = $1 and slot = 1', [B]);
    /* playing a hidden hero hides the account (Security review 2026-12-22 of S-188); back on one that shows, it is only never named */
    const hid = await row();
    if (hid.online !== false || hid.doing !== null || 'seen_min' in hid) bad.push('a player on a hidden hero shows: ' + JSON.stringify(hid));
    await as(db, B, 'select public.hr_social_state(0)');
    if ((await row()).online !== true) bad.push('a hidden hero in town hides the one being played');
    d = (await row()).doing;
    if (!d || d.kind !== 'town' || d.name) bad.push('a hidden hero is named: ' + JSON.stringify(d));
    await db.query('update public.player_state set presence_quiet = false where user_id = $1 and slot = 1', [B]);
    await job(0);
    d = (await row()).doing;
    if (!d || d.kind !== 'working' || 'name' in d) bad.push('the first hero\'s own job reads ' + JSON.stringify(d));
    await db.query('update public.player_state set presence_quiet = true where user_id = $1', [B]);
    await db.query('insert into public.player_state (user_id, slot) values ($1, 4)', [B]);
    if (await one(db, 'select presence_quiet from public.player_state where user_id = $1 and slot = 4', [B]) !== true) bad.push('a hero recruited by an account that hides shows');
    return bad;
  },

  /* 1650-friend-marks.sql */
  'SL-MARKS': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Writer', 24 * 30], [B, 'Probe Friend', 24 * 30], [C, 'Probe Stranger', 24 * 30]]);
    const mark = (uid, t, fav, note) => as(db, uid, 'select public.hr_friend_mark($1, $2, $3)', [t, fav, note]);
    const row = async (uid) => ((await as(db, uid, 'select public.hr_social_state(0)')).friends || [])[0] || {};
    const pair = async () => { await as(db, A, 'select public.hr_friend_request($1)', [B]); await as(db, B, 'select public.hr_friend_answer($1, true)', [A]); };
    const no = await mark(A, B, true, 'zq early');
    if (!no || no.error !== 'not_friends') bad.push('a mark on a stranger answered ' + JSON.stringify(no));
    await pair();
    const plain = await row(A);
    if (plain.favorite !== false || plain.note !== null) bad.push('an unmarked friend reads ' + JSON.stringify(plain));
    const set = await mark(A, B, true, '  zq tank\nfor Bellstone ');
    if (!set || set.ok !== true || set.id !== B || set.favorite !== true || set.note !== 'zq tank for Bellstone') bad.push('the mark answered ' + JSON.stringify(set));
    const own = await row(A);
    if (own.favorite !== true || own.note !== 'zq tank for Bellstone') bad.push('the writer reads ' + JSON.stringify(own));
    const kept = await mark(A, B, false, null);
    if (kept.favorite !== false || kept.note !== 'zq tank for Bellstone') bad.push('a favorite taken off moved the note: ' + JSON.stringify(kept));
    /* nobody else reads it: the friend's list, the profile, the friend's data download, the table */
    const seen = JSON.stringify([await as(db, B, 'select public.hr_social_state(0)'), await as(db, B, 'select public.hr_friend_heroes($1)', [A]),
      await as(db, B, 'select public.hr_inspect($1, 0)', [A]), await as(db, B, 'select public.hr_inspect($1, 0)', [B]), await as(db, B, 'select public.hr_account_export()')]);
    if (/zq tank/.test(seen)) bad.push('the friend reads the note about them: ' + seen.slice(Math.max(0, seen.indexOf('zq tank') - 200), seen.indexOf('zq tank') + 40));
    if (!/zq tank/.test(JSON.stringify(await as(db, A, 'select public.hr_account_export()')))) bad.push('the writer\'s data download leaves their note out');
    for (const role of ['anon', 'authenticated']) if (await one(db, `select has_table_privilege($1, 'public.friend_marks', 'select, insert, update, delete')`, [role]) !== false) bad.push(role + ' reaches the marks\' table');
    const long = await mark(A, B, null, 'x'.repeat(91));
    if (long.error !== 'too_long' || (await row(A)).note !== 'zq tank for Bellstone') bad.push('91 characters answered ' + JSON.stringify(long));
    if ((await mark(A, B, null, 'x'.repeat(90))).ok !== true) bad.push('90 characters were refused');
    const none = await mark(A, B, null, null);
    if (none.error !== 'bad_intent') bad.push('a mark of nothing answered ' + JSON.stringify(none));
    const cleared = await mark(A, B, null, ' ');
    if (cleared.note !== null || (await row(A)).note !== null) bad.push('an emptied note reads ' + JSON.stringify(cleared));
    /* the friendship's end takes both sides', and a new one starts clean */
    for (const [how, end] of [['a removal', 'select public.hr_friend_remove($1)'], ['a block', 'select public.hr_block_set($1, true)']]) {
      await mark(A, B, true, 'zq again'); await mark(B, A, true, 'zq back');
      await as(db, A, end, [B]);
      const left = Number(await one(db, 'select count(*) from public.friend_marks where user_id in ($1, $2)', [A, B]));
      if (left) bad.push(how + ' left ' + left + ' mark(s)');
      if (how === 'a removal') { await pair(); if ((await row(A)).favorite !== false) bad.push('friends again start with the old mark'); }
    }
    return bad;
  },

  'SL-FRIEND-HEROES': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Asker', 24 * 30], [B, 'Probe Asked', 24 * 30], [C, 'Probe Stranger', 24 * 30]]);
    await db.query('insert into public.player_state (user_id, slot) values ($1, 1), ($1, 2)', [B]);
    const clan = await one(db, `insert into public.clans (name, tag, created_by) values ('Probe Lanterns', 'PLN', $1) returning id`, [B]);
    await db.query(`insert into public.clan_members (clan_id, user_id, role) values ($1, $2, 'leader')`, [clan, B]);
    const look = (slot, outfit) => db.query(`insert into public.player_outfits (user_id, slot, outfit_id, base_colors) values ($1, $2, $3, '{"head":1,"body":2,"legs":3,"feet":4}'::jsonb)
      on conflict (user_id, slot) do update set outfit_id = excluded.outfit_id, base_colors = excluded.base_colors`, [B, slot, outfit]);
    const free = await one(db, 'select o from unnest(public.hr_outfit_owned($1, 0)) o order by o limit 1', [B]);
    const dear = await one(db, 'select outfit_id from public.hr_outfits where not (outfit_id = any (public.hr_outfit_owned($1, 1))) order by outfit_id limit 1', [B]);
    if (!free || !dear) return ['harness: no outfit to wear'];
    await look(0, free); await look(1, dear);
    const heroes = (uid = A) => as(db, uid, 'select public.hr_friend_heroes($1)', [B]);
    const st = async () => as(db, A, 'select public.hr_social_state(0)');
    if ((await heroes()).error !== 'not_friends') bad.push('a stranger reads the heroes');
    /* a request: the one hero it names, here and on its row */
    await as(db, B, 'select public.hr_friend_request($1)', [A]);
    const ask = await heroes(), inc = ((await st()).incoming || [])[0] || {};
    if (ask.ok !== true || ask.heroes.map((h) => h.slot).join() !== '0') bad.push('a request shows ' + JSON.stringify(ask));
    if (inc.level !== ask.heroes?.[0]?.level || !inc.role || inc.role !== ask.heroes?.[0]?.role) bad.push('the request\'s row reads ' + JSON.stringify(inc));
    await as(db, A, 'select public.hr_friend_answer($1, true)', [B]);
    const all = await heroes();
    const keys = [...new Set((all.heroes || []).flatMap((h) => Object.keys(h)))].sort().join();
    if (Object.keys(all).sort().join() !== 'clan,heroes,id,ok' || keys !== 'colors,level,name,outfit,role,slot,weapon') bad.push('the answer carries ' + Object.keys(all) + ' / ' + keys);
    if (all.heroes.map((h) => h.slot).join() !== '0,1,2') bad.push('a friend shows heroes ' + all.heroes.map((h) => h.slot));
    if (all.heroes[0].outfit !== free || all.heroes[0].colors?.feet !== 4) bad.push('the worn outfit reads ' + JSON.stringify(all.heroes[0]));
    if (all.heroes[1].outfit !== null) bad.push('an outfit no longer owned still shows: ' + all.heroes[1].outfit);
    const want = JSON.stringify({ tag: 'PLN', name: 'Probe Lanterns' }), tidy = (c) => c && JSON.stringify({ tag: c.tag, name: c.name });
    const f = (await st()).friends[0];
    if (tidy(f.clan) !== want || tidy(all.clan) !== want) bad.push('the clan reads ' + JSON.stringify([f.clan, all.clan]));
    if ('heroes' in f) bad.push('the list, asked every 30 s, carries heroes');
    if ((await heroes(C)).error !== 'not_friends') bad.push('a third player reads the heroes');
    /* hiding: one hero, then the player */
    await db.query('update public.player_state set presence_quiet = true where user_id = $1 and slot = 1', [B]);
    if ((await heroes()).heroes.map((h) => h.slot).join() !== '0,2') bad.push('a hero that hides is shown');
    await db.query('update public.player_state set presence_quiet = true where user_id = $1', [B]);
    const hid = await heroes(), hf = (await st()).friends[0], pf = await as(db, A, 'select public.hr_inspect($1, 0)', [B]);
    if (hid.ok !== true || hid.heroes.length || hid.clan !== null) bad.push('a player that hides shows ' + JSON.stringify(hid));
    if (hf.clan !== null || hf.online !== false || hf.doing !== null || 'seen_min' in hf) bad.push('the row of a player that hides reads ' + JSON.stringify(hf));
    if (pf.ok !== true || pf.clan !== null) bad.push('the profile of a player that hides reads clan ' + JSON.stringify(pf.clan));
    await db.query('delete from public.hr_rate_counters where user_id = $1', [A]);
    let n = 0; while (n < 40 && (await heroes()).ok) n++;
    if (n !== 30) bad.push(n + ' asks a minute were answered, want 30');
    return bad;
  },

  /* 1651-party-people-names.sql */
  'SL-SEATS': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Host', 24 * 30], [B, 'Probe Guest', 24 * 30]]);
    await db.query('insert into public.player_state (user_id, slot) values ($1, 1), ($2, 1)', [A, B]);
    const party = await one(db, `insert into public.hunt_parties (hunt_id, leader_user, leader_slot, max_size) values ('seats_probe', $1, 0, 4) returning id`, [A]);
    await db.query('insert into public.hunt_party_members (party_id, user_id, slot, seat) values ($1, $2, 0, 0), ($1, $2, 1, 1), ($1, $3, 1, 2)', [party, A, B]);
    const seats = async (uid, slot) => (await one(db, 'select public.hr_state_of($1, $2)', [uid, slot])).party_people.map((p) => p.player);
    const host = await seats(A, 0), guest = await seats(B, 1);
    if (JSON.stringify(host) !== '[null,null,"Probe Guest"]') bad.push('the host reads ' + JSON.stringify(host));
    if (JSON.stringify(guest) !== '["Probe Host","Probe Host",null]') bad.push('the guest reads ' + JSON.stringify(guest));
    return bad;
  },

  'SL-INVITE-SHARE': async (db) => {
    const bad = [], D = '000000c0-0000-4000-a000-00005c1a0004';
    await players(db, [[A, 'Probe Host', 24 * 30], [B, 'Probe Guest', 24 * 30], [C, 'Probe Third', 24 * 30], [D, 'Probe Fourth', 24 * 30]]);
    await db.query('insert into public.player_state (user_id, slot) select u, s from unnest($1::uuid[]) u, generate_series(1, 3) s', [[A, B, C, D]]);
    const kind = await one(db, "select kind from public.hr_trade_kinds where trade = 'mining' and stage = 'gather' order by kind limit 1");
    /* each party: who sits, what stands in the way; then the invitation is read, the Join is pressed, and the two must agree */
    const cases = [
      ['the host\'s own four', [[A, 0], [A, 1], [A, 2], [A, 3]], {}, 2, null],
      ['the host alone', [[A, 0]], {}, 2, null],
      ['two players of two', [[A, 0], [A, 1], [C, 0], [C, 1]], {}, 1, null],
      ['three players', [[A, 0], [A, 1], [C, 0], [D, 0]], {}, 1, null],
      ['nobody can step out', [[A, 0], [C, 0], [C, 1], [D, 0]], {}, 0, 'party_full'],
      ['one of theirs at work', [[A, 0], [A, 1], [A, 2], [A, 3]], { job: 2 }, 2, null],
      ['one of theirs already seated', [[A, 0], [A, 1], [B, 3]], {}, 1, null],
      ['a hunt under way, no seat free', [[A, 0], [A, 1], [A, 2], [A, 3]], { hunt: true }, 2, 'party_hunting'],
      ['a hunt under way, seats free', [[A, 0], [A, 1]], { hunt: true }, 2, null],
    ];
    for (const [what, sit, o, share, bar] of cases) {
      await db.query('savepoint sl_share');
      const party = await one(db, `insert into public.hunt_parties (hunt_id, leader_user, leader_slot, max_size) values ('share_probe', $1, 0, 4) returning id`, [A]);
      for (const [i, [u, s]] of sit.entries()) await db.query('insert into public.hunt_party_members (party_id, user_id, slot, seat) values ($1, $2, $3, $4)', [party, u, s, i]);
      if (o.job) await db.query(`insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, started_at, ends_at)
        values ($1, $2, gen_random_uuid(), 'ore_b0', $3, 'mining', 'copper_ore', 0, 1, 1, 10, 0, '{}'::jsonb, '{"bag":{},"storage":{}}'::jsonb, 1, now(), now() + interval '1 hour')`, [B, o.job, kind]);
      if (o.hunt) {
        await db.query('insert into public.hunt_instances (id, hunt_id) values ($1, $2) on conflict do nothing', [party, 'mill_cellar']);
        await db.query("insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id) values ($1, 0, 'mill_cellar', now(), now(), now(), $2)", [A, party]);
      }
      const inv = await one(db, 'insert into public.hunt_party_invites (party_id, from_user, from_slot, to_user, to_slot) values ($1, $2, 0, $3, 0) returning id', [party, A, B]);
      const v = (await one(db, 'select public.hr_state_of($1, 0)', [B])).party_invites[0];
      if (!v || v.share !== share || v.bar !== bar) bad.push(what + ': the invitation reads ' + JSON.stringify(v) + ', want share ' + share + ', bar ' + bar);
      const bring = [2, 3, 1];
      const said = [0, ...bring.filter((s) => v.can.includes(s))].slice(0, v.share);
      const r = await as(db, B, 'select public.hr_hunt_party_join_with(0, $1::uuid, $2::int[], gen_random_uuid())', [inv, bring]);
      const before = sit.filter(([u]) => u === B).map(([, s]) => s);
      const now = (await db.query('select slot from public.hunt_party_members where party_id = $1 and user_id = $2', [party, B])).rows.map((x) => x.slot).filter((s) => !before.includes(s));
      if (v.bar) { if (r.error !== v.bar) bad.push(what + ': said ' + v.bar + ', the Join answered ' + JSON.stringify(r).slice(0, 200)); }
      else if (r.ok !== true || now.sort().join() !== said.slice().sort().join()) bad.push(what + ': the invitation says ' + said + ', the Join seated ' + now + ' ' + (r.error || ''));
      await db.query('rollback to savepoint sl_share');
    }
    return bad;
  },

  /* 3263-friend-joins.sql (the 50-party audit's 83 and 85) */
  'SL-FRIEND-JOINS': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Host', 24 * 30], [B, 'Probe Guest', 24 * 30]]);
    await db.query('insert into public.player_state (user_id, slot) select $1::uuid, s from generate_series(1, 3) s', [A]);
    await db.query("insert into public.character_names (user_id, slot, name, canonical) values ($1, 1, 'Probe Second', 'probe second')", [A]);
    const GEAR = { tank: { weapon: 'steel_sword_fine', shield: 'coppercap_shield' }, healer: { weapon: 'willow_staff_fine' }, ranger: { weapon: 'willow_longbow_fine' }, melee_dps: { weapon: 'steel_warhammer_fine' } };
    const party = await one(db, `insert into public.hunt_parties (hunt_id, leader_user, leader_slot, max_size) values ('joins_probe', $1, 0, 4) returning id`, [A]);
    await db.query('insert into public.hunt_party_members (party_id, user_id, slot, seat) select $1, $2, s, s from generate_series(0, 3) s', [party, A]);
    /* the four's jobs in seat order, and the seats in the order they step out for a friend the leader invites */
    for (const [jobs, want] of [
      [['ranger', 'melee_dps', 'healer', 'tank'], '1,2,3'], [['ranger', 'tank', 'healer', 'melee_dps'], '3,2,1'], [['melee_dps', 'tank', 'healer', 'tank'], '3,2,1'],
      [['tank', 'melee_dps', 'healer', 'tank'], '3,1,2'], [['melee_dps', 'ranger', 'ranger', 'melee_dps'], '3,2,1'],
    ]) {
      await db.query("delete from public.player_equipment where user_id = $1 and equip_slot in ('weapon', 'shield')", [A]);
      for (const [s, job] of jobs.entries()) for (const [at, item] of Object.entries(GEAR[job])) await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, $2, $3, $4)', [A, s, at, item]);
      const got = (await db.query('select seat from public.hr_party_room_seats($1, $2, 0)', [party, A])).rows.map((r) => r.seat).join();
      if (got !== want) bad.push(jobs.join(', ') + ' step out ' + got + ' (want ' + want + ')');
    }
    /* the second hero presses Invite: the letter says the first one's name, and the second's while the first hides from this reader */
    await db.query('insert into public.hunt_party_invites (party_id, from_user, from_slot, to_user, to_slot) values ($1, $2, 1, $3, 0)', [party, A, B]);
    const from = async () => (await one(db, 'select public.hr_party_invites_view($1, 0)', [B]))[0].from;
    if (await from() !== 'Probe Host') bad.push('an invitation from the second hero says ' + await from());
    await db.query('update public.player_state set presence_quiet = true where user_id = $1 and slot = 0', [A]);
    if (await from() !== 'Probe Second') bad.push('an invitation tells a stranger of a hidden first hero: ' + await from());
    return bad;
  },

  /* 1652-board-profile-looks.sql */
  'SL-BOARD-LOOK': async (db) => {
    const bad = [], D = '000000c0-0000-4000-a000-00005c1a0004';
    const four = [[A, 'Probe First', 900000], [B, 'Probe Second', 800000], [C, 'Probe Third', 700000], [D, 'Probe Fourth', 600000]];
    await players(db, four.map(([u, n]) => [u, n, 24 * 30]));
    for (const [u, , xp] of four) await db.query('update public.player_state set level_xp = $2 where user_id = $1', [u, xp]);
    await db.query('insert into public.player_state (user_id, slot) values ($1, 1)', [B]);
    await db.query('select public.hr_leaderboard_refresh(true)');
    const boards = await one(db, 'select public.hr_lb_boards()');
    let read = 0;
    for (const b of boards) {
      await db.query('delete from public.hr_rate_counters where user_id = $1', [D]);
      const v = await as(db, D, 'select public.hr_leaderboard($1, 10, 1)', [b]);
      for (const r of (v && v.top) || []) {
        read++;
        const k = r.look ? Object.keys(r.look).sort().join() : null;
        if (k !== (r.rank <= 3 ? 'colors,outfit,role,weapon' : null)) bad.push(b + ' rank ' + r.rank + ' carries look ' + k);
        if (r.rank <= 3 && !r.look?.role) bad.push(b + ' rank ' + r.rank + ' has no role to draw');
      }
      if (new RegExp([A, B, C].join('|')).test(JSON.stringify(v))) bad.push(b + ' carries an account id');
    }
    if (read < 4) return ['harness: the boards read ' + read + ' row(s)'];
    const who = async (uid) => (await as(db, uid, 'select public.hr_inspect($1, 1)', [B])).player;
    if (await who(A) !== null) bad.push('a stranger is told whose second hero it is: ' + await who(A));
    if (await who(B) !== 'Probe Second') bad.push('the player reads their own name as ' + await who(B));
    await db.query('insert into public.friend_links (user_lo, user_hi) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid))', [A, B]);
    if (await who(A) !== 'Probe Second') bad.push('a friend is not told whose hero it is');
    const party = await one(db, `insert into public.hunt_parties (hunt_id, leader_user, leader_slot, max_size) values ('look_probe', $1, 0, 4) returning id`, [C]);
    await db.query('insert into public.hunt_party_members (party_id, user_id, slot, seat) values ($1, $2, 0, 0), ($1, $3, 1, 1)', [party, C, B]);
    if (await who(C) !== 'Probe Second') bad.push('a party mate is not told whose hero it is');
    return bad;
  },

  /* SL-HIDER (1652, Security review 2026-12-23 finding 1): B hides its second hero, then every hero. Who opens which, by id and by name. */
  'SL-HIDER': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Looker', 24 * 30], [B, 'Probe Hider', 24 * 30], [C, 'Probe Lead', 24 * 30]]);
    await db.query('insert into public.player_state (user_id, slot) values ($1, 1), ($1, 2)', [B]);
    await db.query(`insert into public.character_names (user_id, slot, name, canonical) values ($1, 1, 'Hidden Second', 'hidden second')`, [B]);
    const ask = async (target, slot, uid = A) => {
      await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
      const v = await as(db, uid, 'select public.hr_inspect($1, $2)', [target, slot]);
      return v.ok === true ? 'open' : v.error;
    };
    const is = async (what, want, target, slot, uid) => { const got = await ask(target, slot, uid); if (got !== want) bad.push(what + ': ' + got + ', want ' + want); };
    const quiet = (sql) => db.query('update public.player_state set presence_quiet = ' + sql + ' where user_id = $1', [B]);
    await is('a hero that does not hide, by name', 'open', 'Hidden Second', null);
    await quiet('(slot = 1)');
    await is('a stranger with the id and a hidden hero\'s slot', 'no_character', B, 1);
    await is('an empty slot', 'no_character', B, 4);
    await is('a stranger with a hidden hero\'s name', 'unavailable', 'Hidden Second', null);
    await is('a stranger and the hero beside it', 'open', B, 2);
    await is('its own player', 'open', B, 1, B);
    await quiet('true');
    await is('a stranger and a player that hides', 'no_character', B, 0);
    await is('a stranger, the id alone', 'no_character', B, null);
    /* those it shows itself to: each opens the first hero and no other */
    const pair = [A, B];
    for (const [who, add, drop] of [
      ['a friend', 'insert into public.friend_links (user_lo, user_hi) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid))', 'delete from public.friend_links where user_lo = least($1::uuid, $2::uuid) and user_hi = greatest($1::uuid, $2::uuid)'],
      ['someone it asked to be a friend', 'insert into public.friend_requests (from_id, to_id) values ($2, $1)', 'delete from public.friend_requests where from_id = $2 and to_id = $1'],
    ]) {
      await db.query(add, pair);
      await is(who + ', the first hero', 'open', B, 0); await is(who + ', the second', 'no_character', B, 1);
      await db.query(drop, pair);
    }
    await db.query('insert into public.friend_requests (from_id, to_id) values ($1, $2)', pair);
    await is('a stranger that asked it to be a friend', 'no_character', B, 0);
    await db.query('delete from public.friend_requests where from_id = $1 and to_id = $2', pair);
    const clan = await one(db, `insert into public.clans (name, created_by, tag) values ('Probe Hiders', $1, 'PHD') returning id`, [B]);
    await db.query(`insert into public.clan_members (clan_id, user_id, role) values ($1, $2, 'leader'), ($1, $3, 'member')`, [clan, B, A]);
    await is('a clan mate, the first hero', 'open', B, 0); await is('a clan mate, the second', 'no_character', B, 1);
    await db.query('delete from public.clan_members where clan_id = $1', [clan]);
    /* a party: the hero in it, and not the account's others; a closed one opens nothing */
    const party = await one(db, `insert into public.hunt_parties (hunt_id, leader_user, leader_slot, max_size) values ('hide_probe', $1, 1, 4) returning id`, [B]);
    await db.query('insert into public.hunt_party_invites (party_id, from_user, from_slot, to_user, to_slot) values ($1, $2, 1, $3, 0)', [party, B, A]);
    await is('someone it invited', 'open', B, 1); await is('someone it invited, another hero', 'no_character', B, 2);
    await db.query(`update public.hunt_party_invites set created_at = now() - public.hr_party_invite_ttl() where party_id = $1`, [party]);
    await is('an invitation that ran out', 'no_character', B, 1);
    await db.query('insert into public.hunt_party_members (party_id, user_id, slot, seat) values ($1, $2, 1, 0), ($1, $3, 0, 1)', [party, B, A]);
    await is('a party mate', 'open', B, 1); await is('a party mate, another hero', 'no_character', B, 2);
    await is('a player outside the party', 'no_character', B, 1, C);
    await db.query('update public.hunt_parties set closed_at = now() where id = $1', [party]);
    await is('a party that closed', 'no_character', B, 1);
    /* THE INVITES (1653): by id a hidden hero answers as an empty slot; by name, or shown to the caller, it is invited. Every hero of B hides but the third. */
    await quiet('(slot <> 2)');
    await db.query('delete from public.hunt_party_invites where party_id = $1', [party]);
    await db.query('delete from public.hunt_party_members where party_id = $1', [party]);   // as a party that closes leaves it
    const invite = async (verb, target, slot, name) => {
      await db.query('delete from public.hr_rate_counters where user_id = $1', [A]);
      const v = verb === 'plain' ? await as(db, A, 'select public.hr_hunt_party_invite_player(0, $1::uuid, $2::int, gen_random_uuid())', [target, slot])
        : verb === 'name' ? await as(db, A, 'select public.hr_hunt_party_invite(0, $1, gen_random_uuid())', [name])
          : await as(db, A, 'select public.hr_hunt_leave_invite(0, $1::uuid, $2::int, $3, gen_random_uuid())', [target, slot, name]);
      return v.ok === true ? 'invited' : v.error;
    };
    const asks = async (what, want, ...a) => { const got = await invite(...a); if (got !== want) bad.push(what + ': ' + got + ', want ' + want); };
    await db.query(`insert into public.social_presence (user_id, slot, seen_at) values ($1, 1, now()) on conflict (user_id) do update set slot = 1, seen_at = now()`, [B]);
    for (const verb of ['plain', 'hunt']) {
      await asks(verb + ' invite, a hidden hero by id', 'no_player', verb, B, 1, null);
      await asks(verb + ' invite, an empty slot by id', 'no_player', verb, B, 4, null);
      await asks(verb + ' invite, no slot, all it could pick hide', 'no_player', verb, B, null, null);
      await asks(verb + ' invite, a hero that does not hide', 'invited', verb, B, 2, null);
      await asks(verb + ' invite, a hidden hero by name', 'invited', verb === 'plain' ? 'name' : 'hunt', null, null, 'Hidden Second');
      await db.query('insert into public.friend_links (user_lo, user_hi) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid))', pair);
      await asks(verb + ' invite, a friend, the first hero', 'invited', verb, B, 0, null);
      await asks(verb + ' invite, a friend, a hidden second', 'no_player', verb, B, 1, null);
      await asks(verb + ' invite, a friend, no slot: the first hero', 'invited', verb, B, null, null);
      await db.query('delete from public.friend_links where user_lo = least($1::uuid, $2::uuid) and user_hi = greatest($1::uuid, $2::uuid)', pair);
    }
    return bad;
  },

  'SL-NUDGE': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Asker', 24 * 30], [B, 'Probe Asked', 24 * 30], [C, 'Probe Closed', 24 * 30]]);
    /* the push transport as Supabase has it (the replay has none): realtime.send writes realtime.messages */
    await db.exec(`create schema if not exists realtime;
      create table if not exists realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
        event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
      create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
        'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';`);
    await db.query(`insert into public.social_presence (user_id, slot, seen_at) values ($1, 0, now()), ($2, 0, now()), ($3, 0, now() - interval '5 minutes')
                    on conflict (user_id) do update set seen_at = excluded.seen_at`, [A, B, C]);
    const nudges = async (uid) => Number(await one(db, `select count(*) from realtime.messages where topic = 'chat:inbox:' || $1::text
                                                          and event = 'social' and payload = '{"t":"social"}'::jsonb and private`, [uid]));
    const ask = await as(db, A, 'select public.hr_friend_request($1)', [B]);
    if (!ask || ask.state !== 'requested') return ['harness: A\'s ask answered ' + JSON.stringify(ask)];
    if (await nudges(B) !== 1) bad.push('an ask reached the asked account\'s open screen ' + await nudges(B) + ' time(s), want once (P-09: it waited for the poll)');
    if (await nudges(A) !== 0) bad.push('the asker was nudged for its own ask');
    const yes = await as(db, B, 'select public.hr_friend_answer($1, true)', [A]);
    if (!yes || yes.state !== 'friends') return bad.concat('harness: B\'s accept answered ' + JSON.stringify(yes));
    if (await nudges(A) < 1) bad.push('the accept never reached the asker (its Sent requests read Waiting until its poll)');
    if (await nudges(B) !== 1) bad.push('the account that answered was nudged for its own answer');
    const gone = await as(db, A, 'select public.hr_friend_remove($1)', [B]);
    if (!gone || gone.ok !== true) return bad.concat('harness: A\'s removal answered ' + JSON.stringify(gone));
    if (await nudges(B) !== 2) bad.push('a removal did not reach the removed friend (' + (await nudges(B) - 1) + ' nudges)');
    await as(db, A, 'select public.hr_friend_request($1)', [C]);
    if (await nudges(C) !== 0) bad.push('an account open in no client was nudged');
    return bad;
  },

  /* QA pass 15 B (1127-clan-nudge.sql): a clan invite and a removal told nobody (2 of 2, 1 of 1) */
  'SL-CLAN-NUDGE': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Leader', 24 * 30], [B, 'Probe Invited', 24 * 30], [C, 'Probe Closed', 24 * 30]]);
    await db.exec(`create schema if not exists realtime;
      create table if not exists realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
        event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
      create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
        'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';`);
    await db.query(`insert into public.social_presence (user_id, slot, seen_at) values ($1, 0, now()), ($2, 0, now()), ($3, 0, now() - interval '5 minutes')
                    on conflict (user_id) do update set seen_at = excluded.seen_at`, [A, B, C]);
    const clan = await one(db, `insert into public.clans (name, tag, created_by, join_policy) values ('Probe Wardens', 'PWD', $1, 'invite') returning id`, [A]);
    await db.query(`insert into public.clan_members (clan_id, user_id, role) values ($1, $2, 'leader')`, [clan, A]);
    const words = async (uid) => (await db.query(`select payload from realtime.messages where topic = 'chat:inbox:' || $1::text and event = 'clan' and private order by inserted_at`, [uid])).rows.map((r) => r.payload);
    const inv = await as(db, A, 'select public.hr_clan_invite($1)', [B]);
    if (!inv || inv.ok !== true) return ['harness: A\'s invite answered ' + JSON.stringify(inv)];
    const toB = await words(B);
    if (toB.length !== 1 || toB[0].kind !== 'invite' || toB[0].clan !== 'Probe Wardens' || toB[0].tag !== 'PWD' || toB[0].clan_id !== clan || toB[0].by !== 'Probe Leader') {
      bad.push('an invite told the invited ' + JSON.stringify(toB) + ' (QA 15 B: no toast, chat line or badge)');
    }
    if ((await words(A)).length) bad.push('the inviter was told of its own invite');
    await as(db, A, 'select public.hr_clan_invite($1)', [C]);
    if ((await words(C)).length) bad.push('an account closed in every client was pushed to');
    await db.query(`insert into public.clan_members (clan_id, user_id, role) values ($1, $2, 'member')`, [clan, B]);
    const kick = await as(db, A, 'select public.clan_kick($1, 0)', [B]);
    if (!kick || kick.ok !== true) return bad.concat('harness: A\'s removal answered ' + JSON.stringify(kick));
    const gone = (await words(B)).filter((p) => p.kind === 'removed');
    if (gone.length !== 1 || gone[0].clan !== 'Probe Wardens' || gone[0].by !== 'Probe Leader') bad.push('a removal told the removed ' + JSON.stringify(gone) + ' (QA 15 B: its Clan tab stood)');
    return bad;
  },

  /* ── THE PRE-EA SECURITY REVIEW, PART D (2026-12-04; .claude/coordination/security-review-2026-12-04/part-d.md), each finding's probe as an
     arm: it read the exploit on the replayed chain before 1129-clan-review-d.sql and 1127's renewal cooldown, and reads it refused after ── */

  /* D-2 (probe CN): staff words founded clans ("[GM] Game Master invited you"), and two of them were good hero names too */
  'SL-NAMES': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Namer', 24 * 30]]);
    const price = Number(await one(db, 'select found_gold from public.hr_clan_rules'));
    const cases = [['Game Master', 'GM'], ['Hearthrise Staff', 'STAF'], ['Moderators', 'MOD'], ['System', 'SYS'], ['Hearthrise', 'HR'], ['Support Team', 'DEV'], ['Admin', 'ADM']];
    const tags = ['GM', 'MOD', 'SYS', 'HR', 'ADM', 'STAF', 'DEV'];
    await db.query('insert into public.account_wallet as w (user_id, gold) values ($1, $2) on conflict (user_id) do update set gold = excluded.gold', [A, price]);
    for (const [name, tag] of cases) {
      await db.query('delete from public.hr_rate_counters where user_id = $1', [A]);
      const check = await as(db, A, 'select public.hr_clan_name_check($1, $2)', [name, tag]);
      const f = await as(db, A, 'select public.hr_clan_found(0, $1, $2, $3, $4, $5::uuid)', [name, tag, 'open', price, crypto.randomUUID()]);
      if (!f || f.error !== 'name_reserved') bad.push('the clan "' + name + '" [' + tag + '] answered ' + JSON.stringify(f) + ' (part-d D-2: FOUNDED)');
      if (!check || check.error !== 'name_reserved') bad.push('the check before the price said ' + JSON.stringify(check) + ' for "' + name + '"');
      const hero = await one(db, 'select public.hr_validate_display_name($1)', [name]);
      if (!hero || hero.reason !== 'reserved') bad.push('the hero name "' + name + '" answered ' + JSON.stringify(hero));
    }
    for (const tag of tags) {
      await db.query('delete from public.hr_rate_counters where user_id = $1', [A]);
      const f = await as(db, A, 'select public.hr_clan_found(0, $1, $2, $3, $4, $5::uuid)', ['Probe Iron Vale', tag, 'open', price, crypto.randomUUID()]);
      if (!f || f.error !== 'tag_reserved') bad.push('the tag [' + tag + '] beside a clean name answered ' + JSON.stringify(f));
    }
    if (Number(await one(db, 'select gold from public.account_wallet where user_id = $1', [A])) !== price) bad.push('a refused founding moved the purse');
    if (Number(await one(db, 'select count(*) from public.clans where created_by = $1', [A])) !== 0) bad.push('a clan was founded');
    /* a direct write, whatever path: the table's own trigger */
    for (const [name, tag] of [['Game Master', 'ZQA'], ['Probe Direct Hall', 'MOD']]) {
      await db.query('savepoint sl_names');
      let landed = true;
      try { await db.query('insert into public.clans (name, tag, created_by) values ($1, $2, $3)', [name, tag, A]); } catch (e) { landed = !/_reserved/.test(String(e.message)); }
      await db.query('rollback to savepoint sl_names');
      if (landed) bad.push('a direct write of "' + name + '" [' + tag + '] into clans was not refused');
    }
    /* the controls: a clean name and tag pass every door */
    const clean = await as(db, A, 'select public.hr_clan_name_check($1, $2)', ['Probe Iron Vale', 'PIV']);
    if (!clean || clean.ok !== true) bad.push('a clean name and tag were refused: ' + JSON.stringify(clean));
    /* the Clan window's own check before the price (clan-intents.js foundCheck) reaches the real function by its argument names */
    await db.query('delete from public.hr_rate_counters where user_id = $1', [A]);
    const { M, account } = await clientAccount(db, A);
    const said = [await M.foundCheck(account, 'Game Master', 'GM'), await M.foundCheck(account, 'Probe Iron Vale', 'GM'), await M.foundCheck(account, 'Probe Iron Vale', 'PIV')];
    if (JSON.stringify(said) !== '["name_reserved","tag_reserved",null]') bad.push('the client\'s check before the price read ' + JSON.stringify(said));
    for (const n of ['Devon', 'Hrothgar', 'Stafford', 'Modesty', 'Sigmund']) {
      const v = await one(db, 'select public.hr_validate_display_name($1)', [n]);
      if (!v || v.ok !== true) bad.push('the clean hero name ' + n + ' answered ' + JSON.stringify(v));
    }
    /* LOOK-ALIKES (QA pass 16 item 3; 1134-name-confusables.sql): "Garne Master" was a hero. A staff word read as it LOOKS (rn is m, i is
       l, 1 is l, 0, 4, 5; a tag too) is refused at every door; a name that only shares letters with one (Garnet, Bernard, Lilian) passes */
    for (const name of ['Garne Master', 'Gamernaster', 'Hearthrlse', 'Adrnin', 'Admln', 'Rnod', 'Offlcial Bob', 'Officia1', 'Deve1oper', 'Grn Bob', 'Systern']) {
      const hero = await one(db, 'select public.hr_validate_display_name($1)', [name]);
      if (!hero || hero.reason !== 'reserved') bad.push('the look-alike hero name "' + name + '" answered ' + JSON.stringify(hero) + ' (QA 16: "Garne Master" was accepted)');
      await db.query('delete from public.hr_rate_counters where user_id = $1', [A]);
      const check = await as(db, A, 'select public.hr_clan_name_check($1, $2)', [name, 'PLA']);
      if (!check || check.error !== 'name_reserved') bad.push('the look-alike clan "' + name + '" answered ' + JSON.stringify(check));
    }
    for (const tag of ['5TAF', '0FCL', 'OFCI', 'HR5']) {
      await db.query('delete from public.hr_rate_counters where user_id = $1', [A]);
      const check = await as(db, A, 'select public.hr_clan_name_check($1, $2)', ['Probe Iron Vale', tag]);
      if (!check || check.error !== 'tag_reserved') bad.push('the look-alike tag [' + tag + '] answered ' + JSON.stringify(check));
    }
    for (const n of ['Garnet', 'Bernard', 'Lilian', 'Arnold', 'Mirna', 'Admiral Vane', 'Gamekeeper']) {
      const v = await one(db, 'select public.hr_validate_display_name($1)', [n]);
      if (!v || v.ok !== true) bad.push('the clean hero name ' + n + ' answered ' + JSON.stringify(v) + ' (it only shares letters with a staff word)');
      await db.query('delete from public.hr_rate_counters where user_id = $1', [A]);
      const check = await as(db, A, 'select public.hr_clan_name_check($1, $2)', [n + ' Hall', 'PLB']);
      if (!check || check.ok !== true) bad.push('the clean clan "' + n + ' Hall" answered ' + JSON.stringify(check));
    }
    return bad;
  },

  /* D-3 (probe CL-2): one officer looped hr_clan_invite: every renewal pushed an alert with Accept (12 a minute), and no verb said no */
  'SL-INVITE-NO': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Leader', 24 * 30], [B, 'Probe Officer', 24 * 30], [C, 'Probe Victim', 24 * 30]]);
    await db.exec(`create schema if not exists realtime;
      create table if not exists realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
        event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
      create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
        'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';`);
    await db.query(`insert into public.social_presence (user_id, slot, seen_at) select u, 0, now() from unnest($1::uuid[]) u on conflict (user_id) do update set seen_at = now()`, [[A, B, C]]);
    const clan = await one(db, `insert into public.clans (name, tag, created_by, join_policy) values ('Probe Loopers', 'PLP', $1, 'invite') returning id`, [A]);
    await db.query(`insert into public.clan_members (clan_id, user_id, role) values ($1, $2, 'leader'), ($1, $3, 'officer')`, [clan, A, B]);
    await db.query('delete from public.hr_rate_counters where user_id = any ($1::uuid[])', [[A, B, C]]);
    const pushes = async () => Number(await one(db, `select count(*) from realtime.messages where topic = 'chat:inbox:' || $1::text and event = 'clan'`, [C]));
    let ok = 0;
    for (let i = 0; i < 20; i++) {
      const r = await as(db, B, 'select public.hr_clan_invite($1)', [C]);
      if (r && r.ok) ok++;
      /* each renewal a new instant, as the review stepped it (its trigger off for the step) */
      await db.exec('set session_replication_role = replica');
      await db.query(`update public.clan_invites set created_at = created_at - interval '1 second' where clan_id = $1 and user_id = $2 and accepted_at is null and revoked_at is null`, [clan, C]);
      await db.exec('set session_replication_role = origin');
    }
    if (ok < 2) return ['harness: the officer\'s loop sent ' + ok + ' invite(s)'];
    if (await pushes() !== 1) bad.push(ok + ' invites in one minute pushed ' + await pushes() + ' alerts to the invited account, want 1 (part-d D-3)');
    /* the no, as the alert's and the window's Decline sends it (clan-intents.js decline), by its argument names */
    const { M, account } = await clientAccount(db, C);
    const no = await M.decline(account, clan);
    if (!no || no.ok !== true) bad.push('the invited account\'s no answered ' + JSON.stringify(no));
    if (Number(await one(db, `select count(*) from public.clan_invites where clan_id = $1 and user_id = $2 and accepted_at is null and revoked_at is null`, [clan, C])) !== 0
        || Number(await one(db, `select count(*) from public.clan_invites where clan_id = $1 and user_id = $2 and declined_at is not null`, [clan, C])) !== 1) bad.push('a declined invite still stands, or is not marked declined');
    const twice = await as(db, C, 'select public.hr_clan_invite_decline($1::uuid)', [clan]);
    if (!twice || twice.ok !== true || twice.declined !== 0) bad.push('a second no answered ' + JSON.stringify(twice));
    await db.query('delete from public.hr_rate_counters where user_id = any ($1::uuid[])', [[A, B, C]]);
    for (const who of [B, A]) {
      const again = await as(db, who, 'select public.hr_clan_invite($1)', [C]);
      if (!again || again.error !== 'declined') bad.push('the clan asked again after the no: ' + JSON.stringify(again));
    }
    if (await pushes() !== 1) bad.push('the no was followed by ' + (await pushes() - 1) + ' more alert(s)');
    const join = await as(db, C, 'select public.clan_join($1::uuid)', [clan]);
    if (!join || join.error !== 'invite_only') bad.push('a declined invite still lets the account in: ' + JSON.stringify(join));
    return bad;
  },

  /* D-4 (probe CL-1): an officer's invite deleted the leader's 720 h ban, and the exile walked back in */
  'SL-BAN': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Leader', 24 * 30], [B, 'Probe Officer', 24 * 30], [C, 'Probe Exile', 24 * 30]]);
    const clan = await one(db, `insert into public.clans (name, tag, created_by, join_policy) values ('Probe Banhall', 'PBH', $1, 'invite') returning id`, [A]);
    await db.query(`insert into public.clan_members (clan_id, user_id, role) values ($1, $2, 'leader'), ($1, $3, 'officer'), ($1, $4, 'member')`, [clan, A, B, C]);
    await db.query('delete from public.hr_rate_counters where user_id = any ($1::uuid[])', [[A, B, C]]);
    const kick = await as(db, A, 'select public.clan_kick($1::uuid, 720)', [C]);
    if (!kick || kick.ok !== true) return ['harness: the leader\'s kick answered ' + JSON.stringify(kick)];
    const inv = await as(db, B, 'select public.hr_clan_invite($1)', [C]);
    if (!inv || inv.error !== 'target_banned') bad.push('an officer\'s invite of the leader\'s exile answered ' + JSON.stringify(inv) + ' (part-d D-4: it lifted the ban)');
    if (Number(await one(db, 'select count(*) from public.clan_bans where clan_id = $1 and user_id = $2 and until > now()', [clan, C])) !== 1) bad.push('the leader\'s ban is gone');
    const back = await as(db, C, 'select public.clan_join($1::uuid)', [clan]);
    if (!back || back.ok === true) bad.push('the exile walked back in: ' + JSON.stringify(back));
    const lead = await as(db, A, 'select public.hr_clan_invite($1)', [C]);
    if (!lead || lead.ok !== true) bad.push('the leader could not lift its own ban: ' + JSON.stringify(lead));
    const join = await as(db, C, 'select public.clan_join($1::uuid)', [clan]);
    if (!join || join.ok !== true || join.via !== 'invite') bad.push('the leader\'s invite did not let the exile back: ' + JSON.stringify(join));
    return bad;
  },

  /* 1572-clan-basics.sql: the limit was the castle tier's 10, and no tier can rise */
  'SL-CAP30': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Host', 24 * 30], [B, 'Probe Late', 24 * 30], [C, 'Probe Later', 24 * 30]]);
    const clan = await one(db, `insert into public.clans (name, tag, created_by, join_policy) values ('Probe Crowd', 'PCD', $1, 'open') returning id`, [A]);
    await db.query(`insert into public.clan_members (clan_id, user_id, role) values ($1, $2, 'leader')`, [clan, A]);
    const fill = (from, to) => db.query(`with u as (insert into auth.users (id) select ('000000c0-0000-4000-a000-0000ca90' || lpad(n::text, 4, '0'))::uuid from generate_series($2::int, $3::int) n returning id)
      select (select count(*) from u), $1::uuid`, [clan, from, to]).then(() => db.query(`insert into public.clan_members (clan_id, user_id) select $1, ('000000c0-0000-4000-a000-0000ca90' || lpad(n::text, 4, '0'))::uuid from generate_series($2::int, $3::int) n`, [clan, from, to]));
    try { await fill(2, 29); } catch (e) { return ['a clan of 29 could not be seated: ' + e.message]; }
    const { M, account } = await clientAccount(db, B);
    const card = (await M.browse(account, 'pcd')).clans?.[0];
    if (!card || card.members !== 29 || card.cap !== 30) bad.push('a clan of 29 reads ' + JSON.stringify(card) + ', want a limit of 30');
    const last = await M.join(account, clan);
    if (!last.ok) bad.push('member 30 was refused: ' + JSON.stringify(last));
    const over = await M.join((await clientAccount(db, C)).account, clan);
    if (over.ok || over.error !== 'clan_full') bad.push('member 31 answered ' + JSON.stringify(over));
    /* a request asked while there was room, answered when there is none */
    await db.query('delete from public.clan_members where clan_id = $1 and user_id = $2', [clan, B]);
    await db.query(`update public.clans set join_policy = 'invite' where id = $1`, [clan]);
    const asked = await M.askJoin(account, clan);
    if (!asked.ok) return bad.concat('harness: the ask answered ' + JSON.stringify(asked));
    await fill(30, 30);
    const yes = await M.answerAsk((await clientAccount(db, A)).account, B, true);
    if (yes.ok || yes.error !== 'clan_full') bad.push('a request\'s yes into a full clan answered ' + JSON.stringify(yes));
    if (Number(await one(db, `select count(*) from public.clan_requests where clan_id = $1 and user_id = $2 and state = 'pending'`, [clan, B])) !== 1) bad.push('the refused yes used the request up');
    return bad;
  },

  /* 1572-clan-basics.sql: an invite-only clan could not be asked */
  'SL-REQUEST': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Leader', 24 * 30], [B, 'Probe Officer', 24 * 30], [C, 'Probe Asker', 24 * 30]]);
    await pushTransport(db);
    await db.query(`insert into public.social_presence (user_id, slot, seen_at) select u, 0, now() from unnest($1::uuid[]) u on conflict (user_id) do update set seen_at = now()`, [[A, B, C]]);
    const make = async (n, policy) => one(db, `insert into public.clans (name, tag, created_by, join_policy) values ('Probe Gate ' || $1::text, 'PG' || $1::text, $2, $3) returning id`, [n, A, policy]);
    const clan = await make(1, 'invite');
    await db.query(`insert into public.clan_members (clan_id, user_id, role) values ($1, $2, 'leader'), ($1, $3, 'member')`, [clan, A, B]);
    const heard = async (uid, kind) => (await db.query(`select payload from realtime.messages where topic = 'chat:inbox:' || $1::text and event = 'clan' and private and payload->>'kind' = $2`, [uid, kind])).rows.map((r) => r.payload);
    const { M, account: asker } = await clientAccount(db, C);
    const lead = (await clientAccount(db, A)).account, off = (await clientAccount(db, B)).account;
    const ask = await M.askJoin(asker, clan);
    if (!ask.ok) return ['the ask answered ' + JSON.stringify(ask)];
    const told = await heard(A, 'request');
    if (told.length !== 1 || told[0].by !== 'Probe Asker' || told[0].clan !== 'Probe Gate 1' || told[0].clan_id !== clan) bad.push('the leader online heard ' + JSON.stringify(told));
    if ((await heard(B, 'request')).length) bad.push('a plain member heard of a request');
    await M.withdrawAsk(asker, clan); await M.askJoin(asker, clan);
    if ((await heard(A, 'request')).length !== 1) bad.push('an ask taken back and made again rang the leader ' + (await heard(A, 'request')).length + ' times');
    const row = (await M.browse(asker, 'pg1')).clans?.[0];
    if (!row || row.request !== 'pending') bad.push('the clan asked reads ' + JSON.stringify(row));
    if ((await M.readRoster(asker)).asked?.[0]?.id !== clan) bad.push('the account reads no request of its own');
    const early = await M.readRoster(off);
    if (early.requests.length) bad.push('a plain member reads who asks');
    const no0 = await M.answerAsk(off, C, true);
    if (no0.ok || no0.error !== 'not_permitted') bad.push('a plain member\'s yes answered ' + JSON.stringify(no0));
    await db.query(`update public.clan_members set role = 'officer' where user_id = $1`, [B]);
    const list = (await M.readRoster(off)).requests;
    if (list.length !== 1 || list[0].id !== C || list[0].name !== 'Probe Asker' || !(list[0].level >= 1)) bad.push('the officer reads ' + JSON.stringify(list));
    /* a block hides the asker from the one who blocked it alone */
    await db.query('insert into public.chat_blocks (blocker_id, blocked_id) values ($1, $2)', [B, C]);
    if ((await M.readRoster(off)).requests.length) bad.push('a blocked account\'s request reaches the officer who blocked it');
    if ((await M.readRoster(lead)).requests.length !== 1) bad.push('one officer\'s block hides a request from the leader');
    await db.query('delete from public.chat_blocks where blocker_id = $1', [B]);
    /* the no */
    if (!(await M.answerAsk(lead, C, false)).ok) bad.push('the leader\'s no was refused');
    const again = await M.askJoin(asker, clan);
    if (again.ok || again.error !== 'request_declined') bad.push('after a no the next ask answered ' + JSON.stringify(again));
    if ((await M.browse(asker, 'pg1')).clans?.[0]?.request !== 'declined') bad.push('a declined clan is not said so');
    await db.query(`update public.clan_requests set decided_at = now() - interval '8 days' where user_id = $1`, [C]);
    if (!(await M.askJoin(asker, clan)).ok) bad.push('a no holds past a week');
    /* three at most, and never an open clan */
    const open = await make(2, 'open'), g3 = await make(3, 'invite'), g4 = await make(4, 'invite'), g5 = await make(5, 'invite');
    const o = await M.askJoin(asker, open);
    if (o.ok || o.error !== 'clan_open') bad.push('an open clan was asked: ' + JSON.stringify(o));
    await M.askJoin(asker, g3); await M.askJoin(asker, g4);
    const four = await M.askJoin(asker, g5);
    if (four.ok || four.error !== 'too_many_requests') bad.push('a fourth request answered ' + JSON.stringify(four));
    /* the yes, and every other request goes */
    if (!(await M.answerAsk(lead, C, true)).ok) bad.push('the leader\'s yes was refused');
    const mine = await M.readRoster(asker);
    if (!mine.clan || mine.clan.id !== clan || mine.role !== 'member') bad.push('the account let in reads ' + JSON.stringify(mine.clan) + ' as ' + mine.role);
    if ((await heard(C, 'accepted')).length !== 1) bad.push('the account let in heard nothing');
    if (Number(await one(db, `select count(*) from public.clan_requests where user_id = $1 and state = 'pending'`, [C])) !== 0) bad.push('a member still asks other clans');
    if (Number(await one(db, `select count(*) from public.clan_ledger where clan_id = $1 and user_id = $2 and item_id = 'join_request'`, [clan, C])) !== 1) bad.push('the yes is not journalled once');
    const twice = await M.answerAsk(lead, C, true);
    if (twice.ok || twice.error !== 'no_request') bad.push('a second yes answered ' + JSON.stringify(twice));
    return bad;
  },

  /* 1572-clan-basics.sql: a clan whose leader stopped playing had no leader for good */
  'SL-CLAIM': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Gone', 24 * 90], [B, 'Probe Officer', 24 * 90], [C, 'Probe Newer', 24 * 90]]);
    const clan = await one(db, `insert into public.clans (name, tag, created_by, join_policy) values ('Probe Quiet Hall', 'PQH', $1, 'open') returning id`, [A]);
    await db.query(`insert into public.clan_members (clan_id, user_id, role, joined_at) values ($1, $2, 'leader', now() - interval '90 days'), ($1, $3, 'officer', now() - interval '60 days'),
                    ($1, $4, 'member', now() - interval '3 days')`, [clan, A, B, C]);
    const seen = (uid, ago) => db.query('insert into public.social_presence (user_id, slot, seen_at) values ($1, 0, now() - $2::interval) on conflict (user_id) do update set seen_at = excluded.seen_at', [uid, ago]);
    const { M, account: off } = await clientAccount(db, B);
    const mem = (await clientAccount(db, C)).account;
    const no = async (acct, want, at) => { const r = await M.claim(acct); if (r.ok || r.error !== want) bad.push(at + ' answered ' + JSON.stringify(r) + ', want ' + want); };
    await seen(A, '13 days 20 hours');
    if ((await M.readRoster(off)).leadership !== null) bad.push('the clan is told of a leader away 13 days');
    await no(off, 'leader_active', 'an officer\'s claim at 13 days');
    await seen(A, '14 days 1 hour');
    const l14 = (await M.readRoster(mem)).leadership;
    if (!l14 || l14.awayDays !== 14 || l14.canClaim || l14.officerDays !== 14 || l14.memberDays !== 28) bad.push('a member reads the absent leader as ' + JSON.stringify(l14));
    await no(mem, 'leader_active', 'a member\'s claim at 14 days');
    await seen(A, '40 days');
    await no(mem, 'too_new', 'a claim by an account 3 days in the clan');
    /* the leader opens the game: their own poll, and the clan is theirs again */
    await as(db, A, 'select public.hr_social_state(0)');
    await no(off, 'leader_active', 'a claim after the leader came back');
    await seen(A, '15 days');
    if (!(await M.readRoster(off)).leadership?.canClaim) bad.push('an officer at 15 days is not offered the claim');
    const took = await M.claim(off);
    if (!took.ok) return bad.concat('the officer\'s claim answered ' + JSON.stringify(took));
    const ranks = (await M.readRoster(off)).members.map((m) => m.id + ':' + m.role).sort().join();
    if (ranks !== [A + ':officer', B + ':leader', C + ':member'].sort().join()) bad.push('after the claim the ranks read ' + ranks);
    await no(off, 'already_leader', 'a second claim');
    /* the clan's chat says so once, by nobody, in the client's own words */
    const hist = ((await as(db, C, 'select public.hr_chat_recent(0)')).lines || []).filter((l) => l.channel === 'clan:' + clan);
    const { lineOf } = await import(pathToFileURL(join(ROOT, 'src/social/chat-lines.js')).href);
    const read = hist.map((h) => lineOf(h)).map((l) => (l.system ? 'system: ' : 'said by ' + l.name + ': ') + l.parts.map((p) => p.text).join(''));
    const claims = read.filter((l) => !/ joined the clan\.$/.test(l));   // a join is said too (3900-clan-doors.sql)
    if (claims.join('|') !== 'system: Probe Officer claimed leadership of the clan. Probe Gone was away for 15 days.') bad.push('the clan chat reads ' + JSON.stringify(read));
    if (Number(await one(db, `select count(*) from public.clan_ledger where clan_id = $1 and user_id = $2 and kind = 'role' and item_id = 'leader_claim' and qty = 15`, [clan, B])) !== 1) bad.push('the claim is not journalled');
    /* a member of a month at 28 days */
    await db.query(`update public.clan_members set joined_at = now() - interval '30 days' where user_id = $1`, [C]);
    await seen(B, '27 days 20 hours');
    await no(mem, 'leader_active', 'a member\'s claim at 27 days');
    await seen(B, '28 days 1 hour');
    if (!(await M.claim(mem)).ok) bad.push('a member at 28 days was refused');
    return bad;
  },

  /* 2125-small-rules.sql: who leads a clan its leader leaves */
  'SL-HEIR': async (db) => {
    const bad = [], D = '000000c0-0000-4000-a000-00005c1a0004', E = '000000c0-0000-4000-a000-00005c1a0005';
    await players(db, [[A, 'Probe Leader', 24 * 90], [B, 'Probe Barred', 24 * 90], [C, 'Probe Heir', 24 * 90], [D, 'Probe Elder', 24 * 90], [E, 'Probe Going', 24 * 90]]);
    const clan = await one(db, `insert into public.clans (name, tag, created_by, join_policy) values ('Probe Long Hall', 'PLG', $1, 'invite') returning id`, [A]);
    await db.query(`insert into public.clan_members (clan_id, user_id, role, joined_at) values ($1, $2, 'leader', now() - interval '90 days'), ($1, $3, 'officer', now() - interval '80 days'),
      ($1, $6, 'officer', now() - interval '70 days'), ($1, $4, 'officer', now() - interval '20 days'), ($1, $5, 'member', now() - interval '85 days')`, [clan, A, B, C, D, E]);
    await db.query('insert into public.hr_bans (user_id) values ($1)', [B]);
    await db.query('insert into public.hr_account_deletions (user_id, purge_at) values ($1, now() + interval \'7 days\')', [E]);
    /* three officers: one banned, one whose account is set to be deleted, one who can sign in; then a member of 85 days; then nobody but the two */
    for (const [goes, want, what] of [[A, C, 'the officer who can sign in'], [C, D, 'the member who can sign in'], [D, B, 'the longest-serving officer, with nobody else left']]) {
      await db.query('delete from public.hr_rate_counters');
      const r = await as(db, goes, 'select public.clan_leave()');
      const lead = (await db.query(`select user_id from public.clan_members where clan_id = $1 and role = 'leader'`, [clan])).rows.map((x) => x.user_id).join();
      if (!r || r.new_leader !== want || lead !== want) bad.push('the clan passed to ' + JSON.stringify(r && r.new_leader) + ' (its leader reads ' + lead + '), want ' + what);
    }
    return bad;
  },

  /* D-5 (probe CLL): any account, and anon, read every clan's journal: the founder and its price, each invited account, its join and kick */
  'SL-LEDGER': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Lord', 24 * 30], [B, 'Probe Quiet', 24 * 30], [C, 'Probe Stranger', 24 * 30]]);
    const clan = await one(db, `insert into public.clans (name, tag, created_by, join_policy) values ('Probe Ledgerhall', 'PLH', $1, 'invite') returning id`, [A]);
    await db.query(`insert into public.clan_members (clan_id, user_id, role) values ($1, $2, 'leader')`, [clan, A]);
    await db.query('delete from public.hr_rate_counters where user_id = any ($1::uuid[])', [[A, B, C]]);
    await as(db, A, 'select public.hr_clan_invite($1)', [B]);
    await as(db, B, 'select public.clan_join($1::uuid)', [clan]);
    await as(db, A, 'select public.clan_kick($1::uuid, 24)', [B]);
    const rows = Number(await one(db, 'select count(*) from public.clan_ledger where clan_id = $1', [clan]));
    if (rows < 3) return ['harness: the clan journalled ' + rows + ' row(s)'];
    const stranger = Number(await as(db, C, 'select count(*) from public.clan_ledger where clan_id = $1', [clan]));
    if (stranger !== 0) bad.push('an account in no clan reads ' + stranger + ' of another clan\'s journal rows (part-d D-5)');
    const kicked = Number(await as(db, B, 'select count(*) from public.clan_ledger where clan_id = $1', [clan]));
    if (kicked !== 0) bad.push('a removed member still reads ' + kicked + ' of its old clan\'s journal rows');
    const member = Number(await as(db, A, 'select count(*) from public.clan_ledger where clan_id = $1', [clan]));
    if (member !== rows) bad.push('the leader reads ' + member + ' of its clan\'s ' + rows + ' journal rows');
    await db.query('savepoint sl_ledger');
    let anon;
    try { await db.query('set role anon'); anon = (await db.query('select count(*)::int n from public.clan_ledger where clan_id = $1', [clan])).rows[0].n; }
    catch (e) { anon = /permission denied/i.test(String(e.message)) ? 'refused' : 'threw: ' + e.message; }
    await db.query('rollback to savepoint sl_ledger');
    await db.query('reset role');
    if (anon !== 'refused') bad.push('anon reads the clan journal: ' + anon);
    return bad;
  },

  /* 1639-trade-chat.sql: Trade could be read and never written (hr_chat_send answered bad_channel) */
  'SL-TRADE': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Seller', 24 * 30], [B, 'Probe Buyer', 24 * 30], [C, 'Probe Crowd', 24 * 30]]);
    await db.query('update public.player_state set level_xp = public.hr_char_xp_for_level(5) where user_id = any($1::uuid[])', [[A, B, C]]);   // public chat opens at Level 5 (3010)
    await pushTransport(db);
    const fresh = () => db.query('delete from public.hr_rate_counters where user_id = any ($1::uuid[])', [[A, B, C]]);
    const say = (uid, kind, body, key) => as(db, uid, 'select public.hr_chat_send(0, $1, $2, $3::uuid)', [kind, body, key || crypto.randomUUID()]);
    const recent = async (uid) => (await as(db, uid, 'select public.hr_chat_recent(0)')) || {};
    const reads = async (uid, body) => ((await recent(uid)).lines || []).filter((l) => l.body === body && l.channel === 'trade').length;
    const key = crypto.randomUUID();
    const first = await say(A, 'trade', 'zq selling a hoe', key);
    if (!first || first.ok !== true || first.line.channel !== 'trade' || first.line.from_name !== 'Probe Seller') return ['a line said in Trade answered ' + JSON.stringify(first)];
    const twice = await say(A, 'trade', 'zq selling a hoe', key);
    if (!twice || twice.replayed !== true || twice.line.id !== first.line.id) bad.push('the same press answered ' + JSON.stringify(twice));
    if ((await recent(B)).trade !== 'trade' || await reads(B, 'zq selling a hoe') !== 1) bad.push('another player does not read the line in Trade');
    /* one batch for both rooms, each row naming its own; nothing pushed a line at a time */
    await say(C, 'global', 'zq good evening');
    await db.query(`update public.hr_chat_flush set flushed_to = now() - interval '1 minute' where channel = 'global'`);
    await db.query('update public.hr_chat_global_rule set settle_s = 0');
    await one(db, 'select public.hr_chat_global_flush()');
    const pushed = (await db.query('select topic, event, payload from realtime.messages')).rows;
    const rooms = pushed.flatMap((m) => m.payload.lines || [m.payload.line]).filter((l) => /^zq /.test(l.body)).map((l) => l.channel + ' ' + l.body).sort();
    if (pushed.length !== 1 || pushed[0].topic !== 'chat:global' || pushed[0].event !== 'lines' || JSON.stringify(rooms) !== '["global zq good evening","trade zq selling a hoe"]') {
      bad.push('the push was ' + JSON.stringify(pushed.map((m) => [m.topic, m.event])) + ' with ' + JSON.stringify(rooms)); }
    /* a block hides the sender; the table too */
    await db.query('insert into public.chat_blocks (blocker_id, blocked_id) values ($1, $2)', [C, A]);
    if (await reads(C, 'zq selling a hoe') !== 0 || Number(await as(db, C, `select count(*) from public.chat_messages where channel = 'trade' and from_id = $1`, [A])) !== 0) bad.push('a blocked player\'s Trade line is read');
    /* the report: Trade's lines around it, none of Global's; a Trade line nobody named wrote is not theirs */
    const rep = (line, who) => as(db, B, `select public.hr_report_player(0, $1::uuid, 0, 'spam', 'chat', $2::uuid, null, gen_random_uuid())`, [who, line]);
    const wrong = await rep(first.line.id, C);
    if (!wrong || wrong.error !== 'no_player') bad.push('a Trade line filed against another player answered ' + JSON.stringify(wrong));
    const filed = await rep(first.line.id, A);
    const ev = await one(db, 'select evidence from public.hr_player_reports where reporter = $1 and line_id = $2', [B, first.line.id]);
    if (!filed || filed.ok !== true || !ev || ev.channel !== 'trade' || !(ev.lines || []).some((l) => l.reported && l.body === 'zq selling a hoe') || (ev.lines || []).some((l) => l.body === 'zq good evening')) {
      bad.push('reporting the Trade line answered ' + JSON.stringify(filed) + ' and copied ' + JSON.stringify(ev)); }
    /* each room is slowed by its own lines: C fills one, A has just spoken in both */
    const busy = Number(await one(db, 'select min(lines_per_min) from public.hr_chat_slow_mode'));
    for (const [full, open] of [['trade', 'global'], ['global', 'trade']]) {
      await db.query('delete from public.chat_messages where channel in (\'global\', \'trade\')');
      await fresh();
      await say(A, open, 'zq two');
      await db.query(`insert into public.chat_messages (channel, from_id, from_name, body, from_slot) select $1::text, $2::uuid, 'x', 'zq busy ' || n, 0 from generate_series(1, $3::int) n`, [full, C, busy]);
      const heard = await say(A, full, 'zq one');   // spoken only in the other room: nothing to wait for in this one
      if (!heard || heard.ok !== true) bad.push('a first line in a busy ' + full + ' answered ' + JSON.stringify(heard) + ' after a line in ' + open);
      const slowed = await say(A, full, 'zq three'), free = await say(A, open, 'zq four');
      if (!slowed || slowed.error !== 'slow_mode' || !(slowed.wait_s >= 1)) bad.push('a second line in a busy ' + full + ' answered ' + JSON.stringify(slowed));
      if (!free || free.ok !== true) bad.push('a busy ' + full + ' held a line in ' + open + ': ' + JSON.stringify(free));
    }
    /* the send limit is one for every room; a mute holds in Trade */
    await db.query('delete from public.chat_messages where channel in (\'global\', \'trade\')');
    await fresh();
    const five = [];
    for (let i = 0; i < 6; i++) five.push((await say(A, i % 2 ? 'trade' : 'global', 'zq ' + i)).error || 'ok');
    if (five.join() !== 'ok,ok,ok,ok,ok,rate_limited') bad.push('six lines at once over two rooms answered ' + five.join());
    await fresh();
    await db.query(`insert into public.hr_chat_mutes (user_id, until) values ($1, now() + interval '1 hour')`, [A]);
    const muted = await say(A, 'trade', 'zq hush');
    if (!muted || muted.error !== 'muted') bad.push('a muted player\'s Trade line answered ' + JSON.stringify(muted));
    return bad;
  },

  /* 1797-private-messages-kept.sql: a private message was stored 30 days and read for one */
  'SL-PRIVATE': async (db) => {
    const bad = [], D = '000000c0-0000-4000-a000-00005c1a0004';
    await players(db, [[A, 'Probe Home', 24 * 90], [B, 'Probe Friend', 24 * 90], [C, 'Probe Talker', 24 * 90], [D, 'Probe Stranger', 24 * 90]]);
    await db.query('delete from public.hr_chat_config');   // the start-clean moment only moves forward: a world whose chat is 90 days old
    await db.query(`insert into public.hr_chat_config (id, history_epoch, history_hours) values (true, now() - interval '90 days', 24)`);
    const wrote = (from, to, what, n, ago, step = '1 second') => db.query(`insert into public.chat_whispers (from_id, from_slot, from_name, to_id, to_name, body, created_at)
      select $1::uuid, 0, 'x', $2::uuid, 'x', $3::text || i, now() - $5::interval + i * $6::interval from generate_series(1, $4::int) i`, [from, to, what, n, ago, step]);
    const ask = async (uid, sql, args) => { await db.query('delete from public.hr_rate_counters'); return (await as(db, uid, sql, args)) || {}; };
    const recent = async (uid) => ((await ask(uid, 'select public.hr_whispers_recent()')).lines || []);
    const page = (uid, other, before) => ask(uid, 'select public.hr_whispers_with($1::uuid, $2::uuid)', [other, before || null]);
    const direct = async (uid) => Number(await as(db, uid, 'select count(*) from public.chat_whispers'));
    const count = (lines, re) => (lines || []).filter((l) => re.test(l.body)).length;
    await wrote(B, A, 'zq friend ', 7, '3 days');
    await wrote(B, A, 'zq stale ', 1, '31 days');
    await wrote(C, A, 'zq today ', 130, '2 hours');
    await db.query(`insert into public.chat_messages (channel, from_id, from_name, body, from_slot, created_at) values ('global', $1, 'x', 'zq public', 0, now() - interval '25 hours')`, [B]);
    const back = await recent(A);
    if (count(back, /friend/) !== 5 || back.find((l) => /friend/.test(l.body)).from_name !== 'Probe Friend') bad.push('back after three days, the sign-in read holds ' + count(back, /friend/) + ' of a friend\'s lines, want the last 5');
    if (count(back, /today/) !== 100) bad.push('the day\'s lines read ' + count(back, /today/) + ', want 100');
    if (count(back, /stale/) || count((await page(A, B)).lines, /stale/) || await direct(A) !== 137) bad.push('a line past 30 days is read, or the table reads ' + await direct(A) + ' of 137');
    if (count((await ask(A, 'select public.hr_chat_recent(0)')).lines, /zq public/)) bad.push('a Global line older than a day is read');
    /* the pages: the newest 50, then the ones before, none twice, `more` until the last */
    const seen = [], more = [];
    for (let before = null, i = 0; i < 4; i++) { const p = await page(A, C, before); if (!(p.lines || []).length) break; seen.unshift(...p.lines.map((l) => Number(l.body.split(' ').pop()))); more.push(p.more); before = p.lines[0].id; }
    if (seen.join() !== Array.from({ length: 130 }, (_, i) => i + 1).join() || more.join() !== 'true,true,false') bad.push('the pages hold ' + seen.length + ' lines, more ' + more.join());
    /* nobody else's: a stranger, and a line's id tried on another conversation */
    const line = (await page(A, C)).lines[0].id, first = { id: await one(db, `select id from public.chat_whispers where body = 'zq friend 4'`) };
    if ((await recent(D)).length || count((await page(D, A)).lines, /./) || count((await page(D, A, line)).lines, /./) || count((await page(A, B, line)).lines, /./) || await direct(D)) bad.push('a private line is read by somebody it was not written to');
    if ((await page(A, A)).error !== 'no_player') bad.push('a conversation with oneself answered');
    /* reported from three days back, with that conversation's lines around it */
    const old = ((await page(A, B)).lines || [])[3] || first;
    const filed = await ask(A, `select public.hr_report_player(0, $1::uuid, 0, 'spam', 'whisper', $2::uuid, null, gen_random_uuid())`, [B, old.id]);
    const ev = await one(db, 'select evidence from public.hr_player_reports where reporter = $1 and line_id = $2', [A, old.id]);
    if (filed.ok !== true || !ev || count(ev.lines, /friend/) !== 6 || count(ev.lines, /today/)) bad.push('a message three days old reported answered ' + JSON.stringify(filed) + ' and copied ' + JSON.stringify(ev));
    /* answered: no longer waiting, still there to open */
    await db.query('savepoint answered');
    await wrote(A, B, 'zq answer ', 1, '26 hours');
    if (count(await recent(A), /friend|answer/) || count((await page(A, B)).lines, /friend|answer/) !== 8) bad.push('an answered conversation reads ' + count(await recent(A), /friend/) + ' at sign-in and ' + count((await page(A, B)).lines, /./) + ' opened');
    await db.query('rollback to savepoint answered');
    /* the most recent twenty of those waiting, not all of them at once */
    await db.query('savepoint crowd');
    await db.query(`insert into auth.users (id) select ('000000c0-0000-4000-a001-' || lpad(i::text, 12, '0'))::uuid from generate_series(1, 30) i`);
    await db.query(`insert into public.chat_whispers (from_id, from_slot, from_name, to_id, to_name, body, created_at)
      select ('000000c0-0000-4000-a001-' || lpad(i::text, 12, '0'))::uuid, null, 'x', $1::uuid, 'x', 'zq crowd ' || i, now() - interval '20 days' + i * interval '1 hour' from generate_series(1, 30) i`, [A]);
    const crowd = (await recent(A)).filter((l) => /crowd/.test(l.body)).map((l) => Number(l.body.split(' ').pop()));
    if (crowd.length !== 19 || Math.min(...crowd) !== 12) bad.push('of 31 players waiting the read names ' + crowd.length + ' beside the friend, from number ' + Math.min(...crowd) + ', want the newest 19');
    await db.query('rollback to savepoint crowd');
    /* a block hides every read; the start-clean moment rules here too */
    await db.query('savepoint block');
    await db.query('insert into public.chat_blocks (blocker_id, blocked_id) values ($1, $2)', [A, B]);
    if (count(await recent(A), /friend/) || count((await page(A, B)).lines, /./) || await direct(A) !== 130) bad.push('a blocked player\'s messages are read');
    await db.query('rollback to savepoint block');
    await db.query(`update public.hr_chat_config set history_epoch = now() - interval '1 day'`);
    if (count(await recent(A), /friend/) || count((await page(A, B)).lines, /./)) bad.push('a message from before the start-clean moment is read');
    /* deleted, an account takes both sides' lines */
    await wrote(A, B, 'zq to the friend ', 1, '1 hour');
    await db.query('delete from auth.users where id = $1', [B]);
    if (Number(await one(db, 'select count(*) from public.chat_whispers where from_id = $1 or to_id = $1', [B]))) bad.push('a deleted account\'s private messages stay');
    return bad;
  },

  'SL-NAMED': async (db) => {
    const bad = [], HID = { id: null, name: 'Quiet Second', slot: null };
    await players(db, [[A, 'Probe Asker', 24 * 30], [B, 'Quiet First', 24 * 30], [C, 'Open First', 24 * 30]]);
    await db.query('update public.player_state set level_xp = public.hr_char_xp_for_level(5) where user_id = any($1::uuid[])', [[A, B, C]]);   // public chat opens at Level 5 (3010)
    await db.query('insert into public.player_state (user_id, slot) values ($1, 1), ($2, 1)', [B, C]);
    await db.query(`insert into public.character_names (user_id, slot, name, canonical) values ($1, 1, 'Quiet Second', 'quiet second'), ($2, 1, 'Open Second', 'open second')`, [B, C]);
    await db.query('update public.player_state set presence_quiet = true where user_id = $1', [B]);
    const clan = await one(db, `insert into public.clans (name, created_by, tag) values ('Probe Named', $1, 'PNM') returning id`, [A]);
    await db.query(`insert into public.clan_members (clan_id, user_id, role) values ($1, $2, 'leader')`, [clan, A]);
    await db.query('update public.profiles set clan_id = $1 where id = $2', [clan, A]);
    const heard = [];
    const ask = async (sql, args, uid = A) => { await db.query('delete from public.hr_rate_counters'); const v = (await as(db, uid, 'select public.' + sql, args)) || {}; if (uid === A) heard.push(JSON.stringify(v)); return v; };
    const is = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); };
    const lists = async (k) => (await ask('hr_social_state(0)'))[k];
    const flat = (p) => p && { id: p.id, name: p.name, slot: p.slot };
    const rows = async (sql) => {   // (a refusal's own code: the savepoint takes the role back with it)
      await db.query('savepoint tbl'); await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [A]); await db.query('set role authenticated');
      try { return Number(await one(db, sql)); } catch (e) { return e.code; } finally { await db.query('rollback to savepoint tbl'); }
    };
    /* the hero typed, and nothing else of its player */
    is('a request to a hero that hides', flat((await ask('hr_friend_request($1)', ['quiet second'])).person), HID);
    is('the sent requests', (await lists('outgoing')).map(flat), [HID]);
    is('a request taken back', flat((await ask('hr_friend_remove($1)', ['Quiet Second'])).person), HID); is('the sent requests after', await lists('outgoing'), []);
    const inv = await ask('hr_clan_invite($1)', ['Quiet Second']), sent = (await ask('hr_clan_roster()')).invited;
    is('a clan invitation', [inv.person, ...sent].map(flat), [HID, HID]);
    is('the invitation taken back by its id', [(sent[0] || {}).invite === inv.invite_id, (await ask('clan_invite_revoke($1::uuid)', [inv.invite_id])).revoked, (await ask('hr_clan_roster()')).invited], [true, 1, []]);
    is('taken back again, the clan\'s journal', [(await ask('clan_invite_revoke($1::uuid)', [inv.invite_id])).revoked, Number(await one(db, `select count(*) from public.clan_ledger where item_id = 'invite_revoke'`))], [0, 1]);
    const line = (await ask(`hr_whisper_send(0, $1, 'zq psst', gen_random_uuid())`, ['Quiet Second'])).line || {};
    const seen = (await ask('hr_whispers_recent()')).lines || [];
    is('a whisper to it', [line, ...seen].map((l) => [l.to_id, l.to_name]), [[null, 'Quiet Second'], [null, 'Quiet Second']]);
    await db.query(`insert into public.chat_whispers (from_id, from_slot, from_name, to_id, to_name, body, created_at) values ($1, 0, 'x', $2, 'x', 'zq from the first', now() - interval '1 second')`, [B, A]);
    is('the first hero\'s conversation', [((await ask('hr_whispers_with($1::uuid)', [B])).lines || []).map((l) => l.body), ((await ask('hr_whispers_with($1::uuid, $2::uuid)', [B, line.id])).lines || []).length], [['zq from the first'], 0]);
    await db.query(`delete from public.chat_whispers where body = 'zq from the first'`);
    heard.splice(-2);   // (read by the account's own id, which its first hero's line gave)
    is('a block', flat((await ask('hr_block_set($1, true)', ['Quiet Second'])).person), HID); is('the blocked', [(await lists('blocks')).map(flat), await rows('select count(*) from public.chat_blocks')], [[HID], 0]);
    /* an offer to one player: its answer names the hero typed; its lists, which hold the account alone, a hero that shows or none */
    await db.query('update public.hr_market_config set enabled = true');
    const good = (await db.query('select item_id, greatest(coalesce(floor_each, 1), 1) + 1 as each from public.hr_market_items where listable order by floor_each nulls last, item_id limit 1')).rows[0];
    await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 5)', [A, good.item_id]);
    await db.query('update public.player_state set level_xp = 5000000 where user_id = $1', [A]);
    await ask('hr_block_set($1, false)', ['Quiet Second']);
    const offer = await ask("hr_offer_send(0, gen_random_uuid(), $1, 1, $2, 'Quiet Second')", [good.item_id, good.each]);
    await db.query('set role hr_engine'); const mine = await one(db, 'select public.hr_market_mine($1::uuid, 0)', [A]); await db.query('reset role'); heard.push(JSON.stringify(mine));
    is('an offer to it', [offer.ok, offer.to, ((await ask('hr_offer_view(0)')).yours || []).map((o) => o.to), ((mine || {}).listings || []).map((l) => l.for)], [true, 'Quiet Second', ['Quiet Second'], ['Quiet Second']]);
    await ask('hr_block_set($1, true)', ['Quiet Second']);
    if (heard.some((t) => t.includes(B) || t.includes('Quiet First'))) bad.push('an answer names the account or its other hero: ' + heard.find((t) => t.includes(B) || t.includes('Quiet First')).slice(0, 300));
    /* asked by the id, the row has the id */
    is('blocked again by its id', [flat((await ask('hr_block_set($1, true)', [B])).person), (await lists('blocks')).map((p) => p.id), await rows('select count(*) from public.chat_blocks')], [{ id: B, name: 'Adventurer', slot: null }, [B], 1]);
    await ask('hr_block_set($1, false)', ['Quiet Second']); is('the blocked after', await lists('blocks'), []);
    await db.query('update public.player_state set presence_quiet = (slot = 0) where user_id = $1', [B]);
    is('an id whose first hero hides', flat((await ask('hr_friend_request($1)', [B])).person), { id: B, name: 'Quiet Second', slot: 1 });
    await db.query('update public.player_state set presence_quiet = true where user_id = $1', [B]);
    /* it answers: the line says the account; as a friend it is its first hero */
    await db.query('delete from public.friend_requests');
    await ask(`hr_whisper_send(1, $1, 'zq yes', gen_random_uuid())`, [A], B);
    is('answered, the lines sent to it', [(await ask('hr_whispers_recent()')).lines, (await ask('hr_whispers_with($1::uuid)', [B])).lines].map((l) => (l || []).filter((x) => x.from_id === A).map((x) => [x.to_id, x.to_name])), [[[B, 'Quiet Second']], [[B, 'Quiet Second']]]);
    await ask('hr_friend_request($1)', [A], B);
    is('asked back, a friend', flat((await ask('hr_friend_request($1)', ['Quiet Second'])).person), { id: B, name: 'Quiet First', slot: 0 });
    /* one that does not hide */
    is('a hero that shows', flat((await ask('hr_friend_request($1)', ['Open Second'])).person), { id: C, name: 'Open Second', slot: 1 });
    /* the tables themselves */
    is('the tables read', [await rows('select count(*) from public.profiles'), await rows('select count(*) from public.display_names where user_id <> auth.uid()'), await rows('select count(created_by) from public.clans'),
      await rows('select count(user_id) from public.clan_ledger'), await rows('select count(*) from public.chat_whispers'), await rows('select count(*) from public.clan_ledger') > 0], [1, 0, '42501', '42501', 1, true]);
    return bad;
  },

  'SL-STRIP': async (db) => {
    const bad = [];
    await players(db, [[A, 'Probe Strip', 24 * 30]]);
    const ground = await one(db, 'select hunt_id from public.hr_hunt_grounds order by hunt_id limit 1');
    const v = await as(db, A, 'select public.hr_ground_presence(0, $1)', [ground]);
    if (!v || v.ok !== true || v.total !== 0 || (v.parties || []).length) bad.push('an empty ground reads ' + JSON.stringify(v));
    const badHunt = await as(db, A, 'select public.hr_ground_presence(0, $1)', ['Not A Ground']);
    if (!badHunt || badHunt.error !== 'bad_hunt') bad.push('a malformed ground answered ' + JSON.stringify(badHunt));
    /* C hunts there in a party B leads from town: the party is B's by name, so what B asks of others holds (2124-who-is-shown.sql) */
    await players(db, [[B, 'Probe Leader', 24 * 30], [C, 'Probe Hunter', 24 * 30]]);
    const party = await one(db, 'insert into public.hunt_parties (hunt_id, leader_user, leader_slot, max_size) values ($1, $2, 0, 4) returning id', [ground, B]);
    await db.query('insert into public.hunt_party_members (party_id, user_id, slot, seat) values ($1, $2, 0, 0), ($1, $3, 0, 1)', [party, B, C]);
    await db.query('insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at) values ($1, 0, $2, now(), now(), now())', [C, ground]);
    const names = async () => { await db.query('delete from public.hr_rate_counters'); const g = await as(db, A, 'select public.hr_ground_presence(0, $1)', [ground]); return g.total + ' ' + (g.parties || []).map((p) => p.name).join(); };
    if (await names() !== '1 Probe Leader') bad.push('a party led from town reads ' + await names());
    for (const [why, sql, args] of [['hides', 'update public.player_state set presence_quiet = true where user_id = $1', [B]], ['blocked the reader', 'insert into public.chat_blocks (blocker_id, blocked_id) values ($1, $2)', [B, A]],
      ['can\'t sign in', 'insert into public.hr_bans (user_id) values ($1)', [B]]]) {
      await db.query('savepoint lead'); await db.query(sql, args);
      if (await names() !== '0 ') bad.push('a party whose leader ' + why + ' reads ' + await names());
      await db.query('rollback to savepoint lead');
    }
    return bad;
  },
};

/* --mutate: each plant, made in the arm's own transaction before it runs, must turn that arm red (a throw is a harness, never a catch). */
const MUTANTS = [
  { arm: 'SL-RULES', name: 'the server\'s slow mode drifts from the data', sql: 'update public.hr_chat_slow_mode set gap_s = gap_s + 1' },
  { arm: 'SL-LINK', name: 'an old account counts as new', sql: 'update public.hr_friend_link_rule set new_hours = 720' },
  { arm: 'SL-CLAN', name: 'every signed-in player reads every clan\'s lines', sql: `drop policy if exists "clan channel readable by members" on public.chat_messages;
      create policy "clan channel readable by members" on public.chat_messages for select using (channel like 'clan:%')` },
  { arm: 'SL-HIDDEN', name: 'a castle call is granted to the client', sql: 'grant execute on function public.clan_contribute(uuid, bigint, integer) to authenticated' },
  { arm: 'SL-LAST-ONLINE', name: 'a friend that hides says when it was online', sql: () => planted('public.hr_social_state(integer)', "case when q.quiet then jsonb_build_object('online', false, 'doing', null)", "case when q.quiet then jsonb_build_object('online', false, 'doing', null, 'seen_min', 1)") },
  { arm: 'SL-LAST-ONLINE', name: 'the minutes are said past an hour', sql: () => planted('public.hr_social_state(integer)', 'when a.m < 1440 then a.m / 60 * 60', 'when a.m < 1440 then a.m') },
  { arm: 'SL-LAST-ONLINE', name: 'a friend online now says a time', sql: () => planted('public.hr_social_state(integer)', 'when sp.seen_at <= now() - c_online then', 'when sp.seen_at <= now() then') },
  /* SL-ONE-NAME (1586-friend-main-hero.sql): the bug itself, then each rule beside it */
  { arm: 'SL-ONE-NAME', name: 'the hero on screen names the friend (2026-12-22)', sql: () => planted('public.hr_social_slot(uuid)', 'select min(ps.slot)::int from public.player_state ps where ps.user_id = p_user', 'select coalesce((select sp.slot::int from public.social_presence sp where sp.user_id = p_user), min(ps.slot)::int) from public.player_state ps where ps.user_id = p_user') },
  { arm: 'SL-ONE-NAME', name: 'the hero on screen hides for nothing', sql: () => planted('public.hr_social_quiet(uuid)', 'or ps.slot = (select sp.slot from public.social_presence sp where sp.user_id = p_user)', '') },
  { arm: 'SL-ONE-NAME', name: 'a hidden hero is named', sql: () => planted('public.hr_social_doing(uuid)', ' and not coalesce(ps.presence_quiet, false)', '') },
  { arm: 'SL-ONE-NAME', name: 'a new hero of a hidden account shows', sql: 'drop trigger hr_presence_quiet_inherit on public.player_state' },
  /* the approved social screens (1650, 1651, 1652) */
  { arm: 'SL-MARKS', name: 'a friend\'s note is read by the friend', sql: () => planted('public.hr_social_state(integer)', 'on k.user_id = v_uid and k.friend_id = f.other', 'on k.friend_id = v_uid and k.user_id = f.other') },
  { arm: 'SL-MARKS', name: 'a removed friend\'s marks stay', sql: 'drop trigger hr_friend_marks_clear on public.friend_links' },
  { arm: 'SL-MARKS', name: 'a stranger can be marked', sql: () => planted('public.hr_friend_mark(text,boolean,text)', 'if v_t is null or not found then', 'if v_t is null then') },
  { arm: 'SL-MARKS', name: 'a favorite alone wipes the note', sql: () => planted('public.hr_friend_mark(text,boolean,text)', 'case when p_note is null then k.note else excluded.note end', 'excluded.note') },
  { arm: 'SL-MARKS', name: 'the friend\'s data download holds the note', sql: `update public.hr_account_data_map set export = 'own' where tbl = 'friend_marks' and col = 'friend_id'` },
  { arm: 'SL-MARKS', name: 'the marks\' table is a client\'s to read', sql: 'grant select on public.friend_marks to authenticated' },
  { arm: 'SL-FRIEND-HEROES', name: 'a player that hides shows its heroes', sql: () => planted('public.hr_friend_heroes(text)', 'not v_quiet and not coalesce(ps.presence_quiet, false)', 'true') },
  { arm: 'SL-FRIEND-HEROES', name: 'a hero that hides is shown', sql: () => planted('public.hr_friend_heroes(text)', ' and not coalesce(ps.presence_quiet, false)', '') },
  { arm: 'SL-FRIEND-HEROES', name: 'a request shows every hero', sql: () => planted('public.hr_friend_heroes(text)', 'else ps.slot = v_first end', 'else true end') },
  { arm: 'SL-FRIEND-HEROES', name: 'a stranger reads the heroes', sql: () => planted('public.hr_friend_heroes(text)', 'if v_t is null or not (v_friend or', 'if v_t is null or not (true or') },
  { arm: 'SL-FRIEND-HEROES', name: 'the list says a hiding player\'s clan', sql: () => planted('public.hr_social_state(integer)', 'case when c.id is not null and not q.quiet then', 'case when c.id is not null then') },
  { arm: 'SL-FRIEND-HEROES', name: 'a profile says a hiding player\'s clan', sql: () => planted('public.hr_inspect(text,integer)', 'case when v_t = v_uid or not public.hr_social_quiet(v_t) then public.hr_social_clan(v_t) end', 'public.hr_social_clan(v_t)') },
  { arm: 'SL-FRIEND-HEROES', name: 'a lapsed outfit still shows', sql: () => planted('public.hr_social_look(uuid,integer)', '\n                and po.outfit_id = any (public.hr_outfit_owned(p_user, p_slot))', '') },
  { arm: 'SL-SEATS', name: 'every seat says the reader\'s own name', sql: () => planted('public.hr_social_party_view(uuid,integer)', 'left(public.hr_character_name(m.user_id,\n', 'left(public.hr_character_name(p_user,\n') },
  { arm: 'SL-INVITE-SHARE', name: 'the share forgets the seats that can step out', sql: () => planted('public.hr_party_invites_view(uuid,integer)', "'share', greatest(0, s.share)", "'share', greatest(0, least(s.share, s.free))") },
  { arm: 'SL-INVITE-SHARE', name: 'a hero at work is said to come', sql: () => planted('public.hr_party_invites_view(uuid,integer)', ' and public.hr_party_join_bar(p_user, a.slot, null) is null', '') },
  { arm: 'SL-INVITE-SHARE', name: 'a hunting party\'s refusal comes only at the press', sql: () => planted('public.hr_party_invites_view(uuid,integer)', "then 'party_hunting' end", 'then null end') },
  { arm: 'SL-INVITE-SHARE', name: 'the Join and the invitation split by different rules', sql: () => planted('public.hr_hunt_party_join_with(integer,uuid,integer[],uuid)', 'v_share := public.hr_party_join_share(v_i.party_id, v_i.from_user, v_i.from_slot, v_uid);', 'v_share := 1;') },
  { arm: 'SL-FRIEND-JOINS', name: 'the newest seats step out whatever they play (the bug)', sql: () => planted('public.hr_party_room_seats(uuid,uuid,integer)', "s.role in ('tank', 'healer')", 'false') },
  { arm: 'SL-FRIEND-JOINS', name: 'a second tank is kept as the only one', sql: () => planted('public.hr_party_room_seats(uuid,uuid,integer)', "where o.role = s.role and o.seat <> s.seat", "where false and o.role = s.role and o.seat <> s.seat") },
  { arm: 'SL-FRIEND-JOINS', name: 'an invitation says the hero that pressed (the bug)', sql: () => planted('public.hr_party_invites_view(uuid,integer)', 'then public.hr_social_name(i.from_user)', 'then public.hr_character_name(i.from_user, i.from_slot)') },
  { arm: 'SL-FRIEND-JOINS', name: 'an invitation names a hidden first hero', sql: () => planted('public.hr_party_invites_view(uuid,integer)', 'case when public.hr_hero_shows_to(p_user, i.from_user, public.hr_social_slot(i.from_user))', 'case when true') },
  { arm: 'SL-BOARD-LOOK', name: 'every row of a board carries a look', sql: () => planted('public.hr_leaderboard__ungated(text,integer,integer)', '(t.r).rank <= 3', '(t.r).rank <= 100') },
  { arm: 'SL-BOARD-LOOK', name: 'a stranger is told of the account\'s first hero', sql: () => planted('public.hr_inspect(text,integer)', 'case when v_t = v_uid or public.hr_social_friends(v_uid, v_t)', 'case when true or public.hr_social_friends(v_uid, v_t)') },
  { arm: 'SL-HIDER', name: 'a stranger opens a hidden hero by id and slot (the bug)', sql: () => planted('public.hr_inspect(text,integer)', 'if not public.hr_hero_shows_to(v_uid, v_t, v_slot)', 'if false') },
  { arm: 'SL-HIDER', name: 'a sweep of the slots tells a hidden hero from an empty one', sql: () => planted('public.hr_inspect(text,integer)', "case when v_by_id then 'no_character' else 'unavailable' end", "'unavailable'") },
  { arm: 'SL-HIDER', name: 'a friend opens every hidden hero', sql: () => planted('public.hr_hero_shows_to(uuid,uuid,integer)', 'p_slot = public.hr_social_slot(p_user)', 'true') },
  { arm: 'SL-HIDER', name: 'asking to be a friend opens a hidden hero', sql: () => planted('public.hr_hero_shows_to(uuid,uuid,integer)', 'q.from_id = p_user and q.to_id = p_viewer', 'q.from_id = p_viewer and q.to_id = p_user') },
  { arm: 'SL-HIDER', name: 'a clan mate is turned away', sql: () => planted('public.hr_hero_shows_to(uuid,uuid,integer)', 'where a.user_id = p_viewer and b.user_id = p_user)', 'where false)') },
  { arm: 'SL-HIDER', name: 'one seat in a party opens the account\'s other hidden heroes', sql: () => planted('public.hr_hero_shows_to(uuid,uuid,integer)', ' and b.slot = p_slot', '') },
  { arm: 'SL-HIDER', name: 'an old invitation still opens a hidden hero', sql: () => planted('public.hr_hero_shows_to(uuid,uuid,integer)', ' and i.created_at > now() - public.hr_party_invite_ttl()', '') },
  { arm: 'SL-HIDER', name: 'an invite by id names a hidden hero (the bug)', sql: () => planted('public.hr_hunt_party_invite_player(integer,uuid,integer,uuid)', ' or not public.hr_hero_shows_to(v_uid, p_target, v_ts) then', ' then') },
  { arm: 'SL-HIDER', name: 'an invite with no slot names the hidden hero on screen', sql: () => planted('public.hr_hunt_party_invite_player(integer,uuid,integer,uuid)', 'if p_target_slot is null and not public.hr_hero_shows_to(v_uid, p_target, v_ts) then', 'if false then') },
  { arm: 'SL-HIDER', name: 'the invite from a hunt names a hidden hero (the bug)', sql: () => planted('public.hr_hunt_leave_invite(integer,uuid,integer,text,uuid)', '    if not public.hr_hero_shows_to(v_uid, v_tu, v_ts) then', '    if false then') },
  { arm: 'SL-HIDER', name: 'the invite from a hunt by name asks the hiding rule', sql: () => planted('public.hr_hunt_leave_invite(integer,uuid,integer,text,uuid)', 'public.hr_party_invite_known(p_slot', 'public.hr_hunt_party_invite_player(p_slot') },
  { arm: 'SL-FULL-LIST', name: 'a full list takes the request away (the bug)', sql: () => planted('public.hr_friend_answer(text,boolean)', '  if p_accept and (select count(*)', '  delete from public.friend_requests where from_id = v_t and to_id = v_uid;\n  if p_accept and (select count(*)') },
  /* SL-NUDGE (1091-social-nudge.sql): the bug itself, then each rule of the sender, planted into its own body */
  { arm: 'SL-NUDGE', name: 'an ask waits for the poll: no nudge on a request (P-09)', sql: 'drop trigger hr_social_nudge_request on public.friend_requests' },
  { arm: 'SL-NUDGE', name: 'a removal reaches nobody: no nudge on a friendship', sql: 'drop trigger hr_social_nudge_link on public.friend_links' },
  { arm: 'SL-NUDGE', name: 'the caller is nudged for its own move', sql: () => nudgeBody('    if auth.uid() is not distinct from p_user then return; end if;\n', '') },
  { arm: 'SL-NUDGE', name: 'a game closed in every client is nudged', sql: () => nudgeBody("    if not exists (select 1 from public.social_presence sp\n"
      + "                    where sp.user_id = p_user and sp.seen_at > now() - interval '75 seconds') then return; end if;\n", '') },
  /* SL-CLAN-NUDGE (1127-clan-nudge.sql): the two bugs themselves, then the caller rule */
  { arm: 'SL-CLAN-NUDGE', name: 'an invite tells nobody (QA 15 B)', sql: 'drop trigger hr_clan_nudge_invite on public.clan_invites' },
  { arm: 'SL-CLAN-NUDGE', name: 'a removal tells nobody (QA 15 B)', sql: 'drop trigger hr_clan_nudge_removed on public.clan_members' },
  { arm: 'SL-CLAN-NUDGE', name: 'the removal names nobody', sql: () => clanNudgeBody("      'by', public.hr_social_name(v_by)));", "      'by', null));") },
  { arm: 'SL-STRIP', name: 'the strip lists the caller\'s own party', sql: `create or replace function public.hr_ground_presence(p_slot int, p_hunt text) returns jsonb language sql as $f$
      select jsonb_build_object('ok', true, 'hunt', p_hunt, 'total', 1, 'parties', '[]'::jsonb) $f$` },
  /* the pre-EA Security review, part D (1129-clan-review-d.sql, 1127's cooldown): each finding back, one at a time. hr_clan_invite is written last by
     1684-invites-closed.sql, so its two plant in the live body. */
  { arm: 'SL-HEIR', name: 'an account that can\'t sign in is next in line by rank and time', sql: () => planted('public.hr_account_clan_heir(uuid)', "order by (exists (select 1 from public.hr_account_deletions d where d.user_id = m.user_id)\n             or exists (select 1 from public.hr_bans b where b.user_id = m.user_id)) asc,", 'order by') },
  { arm: 'SL-HEIR', name: 'the leaver picks by its own rule', sql: () => planted('public.clan_leave()', 'v_heir := public.hr_account_clan_heir(v_me.clan_id);', "select m.user_id into v_heir from public.clan_members m where m.clan_id = v_me.clan_id order by (m.role = 'officer') desc, m.joined_at asc limit 1;") },
  { arm: 'SL-NAMES', name: 'no word is reserved (part-d D-2)', sql: `create or replace function public.hr_name_reserved(p_text text, p_tag boolean default false)
      returns boolean language sql immutable as $f$ select false $f$` },
  /* 1134-name-confusables.sql (QA pass 16 item 3): each look-alike rule back, one at a time */
  { arm: 'SL-NAMES', name: 'a name is read by the fold alone, not as it looks (QA 16: Garne Master)', sql: `create or replace function public.hr_name_skeleton(p_folded text)
      returns text language sql immutable as $f$ select coalesce(p_folded, '') $f$` },
  { arm: 'SL-NAMES', name: 'a tag is read only as typed (5TAF)', sql: () => confusablesBody('hr_name_reserved',
      '\n                or public.hr_name_skeleton(public.hr_name_fold(v_raw)) in (select public.hr_name_skeleton(lower(t)) from unnest(c_tags) t)', '') },
  { arm: 'SL-NAMES', name: 'the table guard forgets the tag', sql: () => reviewBody('hr_name_guard', "    if new.tag is not null and public.hr_name_reserved(new.tag, true) then\n      raise exception 'tag_reserved' using errcode = '23514'; end if;\n", '') },
  { arm: 'SL-INVITE-NO', name: 'every renewal pushes again (part-d D-3)', sql: () => clanNudgeBody('(old.created_at is not distinct from new.created_at or old.created_at > now() - c_renew)', 'old.created_at is not distinct from new.created_at') },
  { arm: 'SL-INVITE-NO', name: 'a no holds nothing off', sql: () => planted('public.hr_clan_invite(text)', "    return jsonb_build_object('ok', false, 'error', 'declined'); end if;\n", "    null; end if;\n") },
  { arm: 'SL-INVITE-NO', name: 'the no takes an argument the client does not send', sql: `drop function public.hr_clan_invite_decline(uuid);
      create function public.hr_clan_invite_decline(p_clan_id uuid) returns jsonb language sql as $f$ select '{"ok":true,"declined":0}'::jsonb $f$;
      grant execute on function public.hr_clan_invite_decline(uuid) to authenticated` },
  /* the same answers by position, under other argument names: only the client's call (by name, as PostgREST resolves it) can tell */
  { arm: 'SL-NAMES', name: 'the check before the price takes arguments the client does not send', sql: `drop function public.hr_clan_name_check(text, text);
      create function public.hr_clan_name_check(p_clan_name text, p_clan_tag text) returns jsonb language sql security definer set search_path = public as $f$
        select case when public.hr_clan_name_fault(p_clan_name, p_clan_tag) is null then '{"ok":true}'::jsonb
                    else jsonb_build_object('ok', false, 'error', public.hr_clan_name_fault(p_clan_name, p_clan_tag)) end $f$;
      grant execute on function public.hr_clan_name_check(text, text) to authenticated` },
  { arm: 'SL-BAN', name: 'an officer lifts the leader\'s ban (part-d D-4)', sql: () => planted('public.hr_clan_invite(text)', "      if v_role <> 'leader' and v_ban.by_user is distinct from v_uid then\n", '      if false then\n') },
  /* the clan basics (1572-clan-basics.sql), each rule taken out of the replayed body */
  { arm: 'SL-CLAN-LEVEL', name: 'a member reads the account\'s highest Level', sql: () => planted('public.hr_clan_roster()', 'public.hr_level_of(m.user_id, public.hr_social_slot(m.user_id))', '(select max(public.hr_level_of(ps.user_id, ps.slot)) from public.player_state ps where ps.user_id = m.user_id)') },
  { arm: 'SL-CLAN-LEVEL', name: 'who asks reads the account\'s highest Level', sql: () => planted('public.hr_clan_roster()', 'public.hr_level_of(x.user_id, public.hr_social_slot(x.user_id))', '(select max(public.hr_level_of(ps.user_id, ps.slot)) from public.player_state ps where ps.user_id = x.user_id)') },
  { arm: 'SL-CAP30', name: 'the limit is the castle\'s 10 again', sql: `create or replace function public.hr_clan_cap() returns int language sql stable as $f$ select 10 $f$` },
  { arm: 'SL-CAP30', name: 'nothing holds the limit', sql: 'alter table public.clan_members disable trigger user' },
  { arm: 'SL-REQUEST', name: 'a plain member lets people in', sql: () => planted('public.hr_clan_request_answer(uuid,boolean)', "if public.hr_clan_may_admit(v_clan, v_uid) is null then", 'if false then') },
  { arm: 'SL-REQUEST', name: 'a no holds nothing off', sql: () => planted('public.hr_clan_request(uuid)', "if v_state = 'declined' then", 'if false then') },
  { arm: 'SL-REQUEST', name: 'a request made again rings again', sql: () => planted('public.hr_clan_request(uuid)', "if v_was is null or v_was <= now() - interval '10 minutes' then", 'if true then') },
  { arm: 'SL-REQUEST', name: 'an account asks every clan at once', sql: () => planted('public.hr_clan_request(uuid)', '>= v_rule.request_max then', '>= 999 then') },
  { arm: 'SL-REQUEST', name: 'a blocked account asks on', sql: () => planted('public.hr_clan_roster()', 'and not public.hr_social_blocked(v_uid, q.user_id)', '') },
  { arm: 'SL-REQUEST', name: 'a member\'s other requests stand', sql: 'drop trigger hr_clan_requests_clear on public.clan_members' },
  { arm: 'SL-CLAIM', name: 'a member claims as soon as an officer', sql: () => planted('public.hr_clan_claim_state(uuid)', "when 'officer' then r.claim_officer_days else r.claim_member_days end", "when 'officer' then r.claim_officer_days else r.claim_officer_days end") },
  { arm: 'SL-CLAIM', name: 'a newcomer takes a quiet clan', sql: () => planted('public.hr_clan_claim_state(uuid)', "'too_new'", 'null') },
  { arm: 'SL-CLAIM', name: 'a leader here is replaced', sql: () => planted('public.hr_clan_claim_state(uuid)', "'leader_active'", 'null') },
  { arm: 'SL-CLAIM', name: 'the clan is not told', sql: 'create or replace function public.hr_clan_notice(p_clan uuid, p_from text, p_body text) returns void language sql as $f$ select $f$' },
  /* SL-TRADE (1639-trade-chat.sql): the bug itself, then each rule beside it */
  { arm: 'SL-TRADE', name: 'Trade takes no line', sql: () => planted('public.hr_chat_send(integer,text,text,uuid)', "('global', 'trade', 'party', 'clan')", "('global', 'party', 'clan')") },
  { arm: 'SL-TRADE', name: 'a Trade line is said in Global', sql: () => planted('public.hr_chat_send(integer,text,text,uuid)', 'v_channel := p_kind;', "v_channel := 'global';") },
  { arm: 'SL-TRADE', name: 'Trade is slowed by Global\'s lines', sql: () => planted('public.hr_chat_send(integer,text,text,uuid)', "where m.channel = v_channel and m.created_at > now() - interval '1 minute'", "where m.channel = 'global' and m.created_at > now() - interval '1 minute'") },
  { arm: 'SL-TRADE', name: 'a line in the other room starts the wait', sql: () => planted('public.hr_chat_send(integer,text,text,uuid)', 'where m.channel = v_channel and m.created_at > now() - make_interval', "where m.channel in ('global', 'trade') and m.created_at > now() - make_interval") },
  { arm: 'SL-TRADE', name: 'the history leaves Trade out', sql: () => planted('public.hr_chat_recent(integer)', "m.channel = 'trade' and", 'false and') },
  { arm: 'SL-TRADE', name: 'the batch leaves Trade out: a line waits for the next read', sql: () => planted('public.hr_chat_global_flush()', "m.channel in ('global', 'trade')", "m.channel = 'global'") },
  { arm: 'SL-TRADE', name: 'a Trade line is pushed on its own too', sql: () => planted('public.hr_chat_topic(text)', "('global', 'system')", "('global', 'trade', 'system')") },
  { arm: 'SL-TRADE', name: 'a Trade line can\'t be reported', sql: () => planted('public.hr_report_player(integer,uuid,integer,text,text,uuid,text,uuid)', "m.channel in ('global', 'trade')", "m.channel = 'global'") },
  /* SL-PRIVATE (1797-private-messages-kept.sql): the bug itself, then each rule beside it */
  { arm: 'SL-PRIVATE', name: 'private messages are read for a day (the bug)', sql: () => planted('public.hr_whisper_history_floor()', 'c.whisper_hours', 'c.history_hours') },
  { arm: 'SL-PRIVATE', name: 'public rooms are read as far back as private ones', sql: () => planted('public.hr_chat_history_floor()', 'c.history_hours', 'c.whisper_hours') },
  { arm: 'SL-PRIVATE', name: 'who is waiting is left out', sql: () => planted('public.hr_whispers_recent()', 'limit c_people', 'limit 0') },
  { arm: 'SL-PRIVATE', name: 'everyone waiting comes at once', sql: () => planted('public.hr_whispers_recent()', 'limit c_people', 'limit 1000') },
  { arm: 'SL-PRIVATE', name: 'a whole conversation comes at sign-in', sql: () => planted('public.hr_whispers_recent()', 'limit c_tail', 'limit 1000') },
  { arm: 'SL-PRIVATE', name: 'an answered conversation is waiting still', sql: () => planted('public.hr_whispers_recent()', 'o.to_id = s.from_id and', 'false and') },
  { arm: 'SL-PRIVATE', name: 'a blocked player is waiting', sql: () => planted('public.hr_whispers_recent()', 'where s.from_id not in (select h.id from hidden h)', 'where true') },
  { arm: 'SL-PRIVATE', name: 'a blocked player\'s conversation opens', sql: () => planted('public.hr_whispers_with(uuid,uuid)', 'b.blocker_id = v_uid and b.blocked_id = p_other', 'false') },
  { arm: 'SL-PRIVATE', name: 'anybody\'s conversation opens', sql: () => planted('public.hr_whispers_with(uuid,uuid)', 'where w.to_id = p_other and w.from_id = v_uid and', 'where w.to_id = p_other and') },
  { arm: 'SL-PRIVATE', name: 'a line\'s id opens another conversation', sql: () => planted('public.hr_whispers_with(uuid,uuid)', 'where w.id = p_before and ((w.to_id = v_uid', 'where w.id = p_before and (true or (w.to_id = v_uid') },
  { arm: 'SL-PRIVATE', name: 'every page is the newest', sql: () => planted('public.hr_whispers_with(uuid,uuid)', '(p_before is null or', '(true or') },
  { arm: 'SL-PRIVATE', name: 'the page never says it is the last', sql: () => planted('public.hr_whispers_with(uuid,uuid)', 'v_n > c_page', 'true') },
  { arm: 'SL-PRIVATE', name: 'an old message can\'t be reported', sql: () => planted('public.hr_report_player(integer,uuid,integer,text,text,uuid,text,uuid)', 'v_floor := public.hr_whisper_history_floor();', '') },
  /* 2124-who-is-shown.sql, each rule taken out of the replayed body */
  { arm: 'SL-NAMED', name: 'a hero typed is answered with its account, hiding or not', sql: () => planted('public.hr_social_person_to(uuid,uuid,integer,boolean)', 'case when v_shows or p_named_only is not true then p_user end', 'p_user') },
  { arm: 'SL-NAMED', name: 'the row forgets that a name was typed', sql: () => planted('public.hr_social_named(uuid,text)', 'then named_only := true; return; end if;', 'then return; end if;') },
  { arm: 'SL-NAMED', name: 'every row names the first hero', sql: () => planted('public.hr_social_person_to(uuid,uuid,integer,boolean)', 'v_slot int := p_slot;', 'v_slot int := public.hr_social_slot(p_user);') },
  { arm: 'SL-NAMED', name: 'an id is answered with a hero that hides', sql: () => planted('public.hr_social_named(uuid,text)', 'ps.user_id = target_user and not ps.presence_quiet', 'ps.user_id = target_user') },
  { arm: 'SL-NAMED', name: 'a block by the id stays a name\'s', sql: () => planted('public.hr_block_set(text,boolean)', 'where b.named_only and not excluded.named_only', 'where false') },
  { arm: 'SL-NAMED', name: 'a line to a name alone stands in a conversation before its answer', sql: () => planted('public.hr_whispers_with(uuid,uuid)', "                and (not w.named_only or public.hr_whisper_row_to(v_uid, w)->>'to_id' is not null)\n", '') },
  { arm: 'SL-NAMED', name: 'a page is asked before a line that is in no conversation yet', sql: () => planted('public.hr_whispers_with(uuid,uuid)', "and w.from_id = v_uid and (not w.named_only or public.hr_whisper_row_to(v_uid, w)->>'to_id' is not null)));", 'and w.from_id = v_uid));') },
  { arm: 'SL-NAMED', name: 'an answered line still names no account', sql: () => planted('public.hr_whisper_row_to(uuid,chat_whispers)', 'w.named_only and not exists', 'w.named_only and true or not exists') },
  { arm: 'SL-NAMED', name: 'an offer\'s answer names the first hero', sql: () => planted('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', "public.hr_social_person_to(v_uid, v_for, n.hero_slot, n.named_only)->>'name'", 'public.hr_social_name(v_for)') },
  { arm: 'SL-NAMED', name: 'the offers sent name the first hero', sql: () => planted('public.hr_offer_view(integer)', 'public.hr_social_person_to(v_uid, l.reserved_for, l.for_slot, true)', 'public.hr_social_person_to(v_uid, l.reserved_for, null, false)') },
  { arm: 'SL-NAMED', name: 'the seller\'s listings name the first hero', sql: () => planted('public.hr_market_mine(uuid,integer)', 'public.hr_social_person_to(v_uid, l.reserved_for, l.for_slot, true)', 'public.hr_social_person_to(v_uid, l.reserved_for, null, false)') },
  { arm: 'SL-NAMED', name: 'every account\'s profile is read', sql: 'create policy "profiles readable" on public.profiles for select using (true)' },
  { arm: 'SL-NAMED', name: 'a sent line\'s receiver is read from the table', sql: 'create policy "whispers sent" on public.chat_whispers for select using (auth.uid() = from_id)' },
  { arm: 'SL-NAMED', name: 'a block\'s account is read from the table', sql: 'create policy "blocks all" on public.chat_blocks for select using (auth.uid() = blocker_id)' },
  { arm: 'SL-NAMED', name: 'an invitation that never was is journalled', sql: () => planted('public.clan_invite_revoke(uuid)', "select v_clan, g.user_id, 'member', 'invite_revoke' from gone g)", "select v_clan, coalesce((select g.user_id from gone g), v_uid), 'member', 'invite_revoke')") },
  { arm: 'SL-STRIP', name: 'a party is named by a leader that hides', sql: () => planted('public.hr_ground_presence(integer,text)', ' and q.presence_quiet)', ' and false)') },
  { arm: 'SL-STRIP', name: 'a party is named by a leader on the other side of a block', sql: () => planted('public.hr_ground_presence(integer,text)', 'and coalesce(p.leader_user, g.u0) <> all (v_blocked) and', 'and') },
  { arm: 'SL-STRIP', name: 'a party is named by a leader that can\'t sign in', sql: () => planted('public.hr_ground_presence(integer,text)', 'and public.hr_admitted(coalesce(p.leader_user, g.u0))', '') },
  { arm: 'SL-LEDGER', name: 'every role reads every clan\'s journal (part-d D-5)', sql: `drop policy if exists "clan_ledger readable by members" on public.clan_ledger;
      create policy "clan_ledger readable" on public.clan_ledger for select using (true); grant select on public.clan_ledger to anon` },
];

/* The replayed chain's own body, one line planted (a gone anchor raises: a harness, never a catch). */
function planted(sig, find, repl) {
  return `do $plant$ declare v text := pg_get_functiondef('${sig}'::regprocedure); begin
    if position($a$${find}$a$ in v) = 0 then raise exception 'harness: the anchor in ${sig} is gone'; end if;
    execute replace(v, $a$${find}$a$, $b$${repl}$b$); end $plant$`;
}

/* A body as 1129-clan-review-d.sql writes it, one line planted (a gone anchor plants a raise: a harness, never a catch). */
function reviewBody(fn, find, repl) {
  const src = readFileSync(join(ROOT, 'supabase/migrations/1129-clan-review-d.sql'), 'utf8').replace(/\r\n/g, '\n');
  const at = src.indexOf('create or replace function public.' + fn + '(');
  const body = at < 0 ? '' : src.slice(at, src.indexOf('end $fn$;', at) + 'end $fn$;'.length);
  if (!body || body.split(find).length !== 2) return "do $$ begin raise exception 'harness: the 1129 anchor is gone'; end $$";
  return body.replace(find, repl);
}

/* A body as 1134-name-confusables.sql writes it, one line planted (a gone anchor plants a raise: a harness, never a catch). */
function confusablesBody(fn, find, repl) {
  const src = readFileSync(join(ROOT, 'supabase/migrations/1134-name-confusables.sql'), 'utf8').replace(/\r\n/g, '\n');
  const at = src.indexOf('create or replace function public.' + fn + '(');
  const body = at < 0 ? '' : src.slice(at, src.indexOf('end $fn$;', at) + 'end $fn$;'.length);
  if (!body || body.split(find).length !== 2) return "do $$ begin raise exception 'harness: the 1134 anchor is gone'; end $$";
  return body.split(find).join(repl);
}

/* hr_social_nudge as 1091-social-nudge.sql writes it, one line planted; a gone anchor plants a raise (a harness, never a catch). */
function nudgeBody(find, repl) {
  const src = readFileSync(join(ROOT, 'supabase/migrations/1091-social-nudge.sql'), 'utf8').replace(/\r\n/g, '\n');
  const at = src.indexOf('create or replace function public.hr_social_nudge(p_user uuid, p_other uuid)');
  const body = at < 0 ? '' : src.slice(at, src.indexOf('end $fn$;', at) + 'end $fn$;'.length);
  if (!body || body.split(find).length !== 2) return "do $$ begin raise exception 'harness: the 1091 anchor is gone'; end $$";
  return body.replace(find, repl);
}

/* hr_clan_nudge_trg as 1127-clan-nudge.sql writes it, one line planted (a gone anchor plants a raise: a harness, never a catch). */
function clanNudgeBody(find, repl) {
  const src = readFileSync(join(ROOT, 'supabase/migrations/1127-clan-nudge.sql'), 'utf8').replace(/\r\n/g, '\n');
  const at = src.indexOf('create or replace function public.hr_clan_nudge_trg()');
  const body = at < 0 ? '' : src.slice(at, src.indexOf('end $fn$;', at) + 'end $fn$;'.length);
  if (!body || body.split(find).length !== 2) return "do $$ begin raise exception 'harness: the 1127 anchor is gone'; end $$";
  return body.replace(find, repl);
}

async function runArm(db, name, plant) {
  let problems;
  await db.query('begin');
  try {
    if (plant) await db.exec(plant);
    problems = await ARMS[name](db);
  } catch (e) { problems = [(e.harness ? 'harness: ' : 'threw: ') + String(e.message).slice(0, 400)]; }
  await db.query('rollback');
  await db.query('reset role');
  return problems;
}

const ONLY = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);   // one arm while it is being written; GitHub names none

async function main() {
  const { bootReplay } = await import('./schema-replay.mjs');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  if (process.argv.includes('--mutate')) {
    let bad = 0;
    for (const m of MUTANTS.filter((x) => !ONLY || x.arm === ONLY)) {
      const p = await runArm(db, m.arm, typeof m.sql === 'function' ? m.sql() : m.sql);
      const caught = p.length && !/^(harness|threw)/.test(p[0]);
      if (!caught) bad++;
      console.log((caught ? '✓ ' + m.arm + ' goes red on: ' : '✗ ' + m.arm + ' stayed green (or threw) on: ') + m.name + (p[0] ? '  (' + p[0].slice(0, 110) + ')' : ''));
    }
    console.log(bad ? 'social-layer --mutate: ' + bad + ' mutant(s) survived' : 'social-layer --mutate: all ' + (ONLY || MUTANTS.length) + ' mutants killed');
    process.exit(bad ? 1 : 0);
  }
  let red = 0;
  for (const name of Object.keys(ARMS).filter((a) => !ONLY || a === ONLY)) {
    const problems = await runArm(db, name, null);
    if (problems.length) { red++; for (const p of problems) console.error('✗ ' + name + ': ' + p); } else console.log('✓ ' + name);
  }
  console.log(red ? 'social-layer: ' + red + ' arm(s) red' : 'social-layer: all ' + (ONLY || Object.keys(ARMS).length) + ' arms green');
  process.exit(red ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
