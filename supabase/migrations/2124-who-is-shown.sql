-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2124-who-is-shown.sql — A PLAYER IS SHOWN BY THE HERO ANOTHER PLAYER KNOWS
--
-- STATUS: supabase/migration-notes/2124-who-is-shown.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. Nothing after 1041, 1534, 1650, 1653, 1684, 1797 and 1804 restates these bodies, so it applies on any release that
--   holds 1804-market-word-push.sql (the seller's list).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-324.
-- ── THE RULE ───────────────────────────────────────────────────────────────
--   A friend request, a block, a clan invitation, a whisper and an offer are between ACCOUNTS, and stay so. What their answer, and every list of them, NAMES is the
--   hero that was typed. When an account's id was asked for, it is the first hero if that shows, else the hero that player last spoke with, else one that
--   doesn't hide. A typed hero that hides comes with no account id and no slot. A friend, a clan mate and a player who asked first read the first hero, as
--   before (1586, 1653: hr_hero_shows_to stays the one rule for who a hidden hero shows to).
-- ── WHAT CHANGES ───────────────────────────────────────────────────────────
--   friend_requests, chat_blocks, clan_invites   + hero_slot, named_only: the hero the row's writer named, and whether that is all the writer was told
--   chat_whispers                                + to_slot, named_only: the same for a line's receiver; answered from that hero, the line says the account
--   hr_social_named, hr_social_person_to, hr_whisper_row_to   NEW, internal (no client or engine role)
--   hr_friend_request, hr_friend_remove, hr_block_set, hr_clan_invite, hr_clan_roster, hr_social_state, hr_whisper_send, hr_whispers_recent,
--   hr_whispers_with, clan_invite_revoke         spliced to ask them. The roster's `invited` rows carry `invite`, the invitation's id, which
--     clan_invite_revoke takes as well as an account's; it journals the invitation it took back, and nothing when there was none
--   hr_offer_send, hr_offer_view, hr_market_mine   an offer's answer names the hero that was typed; the two lists, which hold the account alone, its first hero
--     that shows, or none
--   hr_town_view       a player on either side of a block leaves the other's screen once, when the block is made, and isn't listed after that
--   hr_ground_presence a party whose leader hides, is blocked either way or isn't admitted is left out, as one with such a member is
--   DIRECT READS (the client makes none, every read of its is an RPC): a player's own row of profiles and display_names; clans without its founder's
--     account, clan_ledger without the accounts; of a player's own blocks and sent whispers, those whose account it was told.
-- LOCKS: unchanged. COST: hr_social_person_to is plpgsql (planned once a backend); hr_social_state and hr_clan_roster ask it only for requests, blocks
--   and invitations, never for friends or members.
-- EDGE: none. CLIENT: either; one older than this file leaves a row with no account id out of its lists, and shows nothing for a whisper to a hidden hero
--   until it is answered.
-- NOT CHANGED: who can be asked, blocked, invited or whispered to, and every refusal: each still holds for the whole account.
-- REVERSIBLE: put the old lines back (§3 holds both texts), restore the four policies and the two grants, drop the three functions and the columns.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 WHICH HERO A ROW NAMES ──
alter table public.friend_requests add column if not exists hero_slot smallint, add column if not exists named_only boolean not null default false;
alter table public.chat_blocks     add column if not exists hero_slot smallint, add column if not exists named_only boolean not null default false;
alter table public.clan_invites    add column if not exists hero_slot smallint, add column if not exists named_only boolean not null default false;
alter table public.chat_whispers   add column if not exists to_slot smallint,   add column if not exists named_only boolean not null default false;

create or replace function public.hr_social_named(p_viewer uuid, p_target text, out target_user uuid, out hero_slot int, out named_only boolean)
language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- WHO-IS-SHOWN (2124-who-is-shown.sql): the account a target is (hr_social_target, the one resolver) and the hero p_viewer may hear it named by.
  select t.target_user, t.target_slot into target_user, hero_slot from public.hr_social_target(p_target) t;
  named_only := false;
  if target_user is null or public.hr_hero_shows_to(p_viewer, target_user, hero_slot) then return; end if;
  if p_target !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then named_only := true; return; end if;
  hero_slot := coalesce(
    (select w.from_slot from public.chat_whispers w where w.to_id = p_viewer and w.from_id = target_user and w.from_slot is not null
      order by w.created_at desc limit 1),
    (select m.from_slot from public.chat_messages m where m.channel in ('global', 'trade') and m.from_id = target_user and m.from_slot is not null
        and m.created_at >= public.hr_chat_history_floor() order by m.created_at desc limit 1),
    (select min(ps.slot) from public.player_state ps where ps.user_id = target_user and not ps.presence_quiet));
end $fn$;

create or replace function public.hr_social_person_to(p_viewer uuid, p_user uuid, p_slot int, p_named_only boolean)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_slot int := p_slot; v_shows boolean;
begin
  -- WHO-IS-SHOWN (2124-who-is-shown.sql): { id, name, slot } of p_user as p_viewer may read it. The first hero for those it is known to
  -- (hr_hero_shows_to's three) and for an account with no hero; else the hero the row names, and the account's id unless a name is all the row holds.
  if exists (select 1 from public.friend_links f where f.user_lo = least(p_viewer, p_user) and f.user_hi = greatest(p_viewer, p_user))
     or exists (select 1 from public.clan_members a join public.clan_members b on b.clan_id = a.clan_id where a.user_id = p_viewer and b.user_id = p_user)
     or exists (select 1 from public.friend_requests q where q.from_id = p_user and q.to_id = p_viewer)
     or not exists (select 1 from public.player_state ps where ps.user_id = p_user) then
    return public.hr_social_person(p_user); end if;
  if v_slot is null then v_slot := (select min(ps.slot) from public.player_state ps where ps.user_id = p_user and not ps.presence_quiet); end if;
  v_shows := v_slot is not null and (not coalesce((select ps.presence_quiet from public.player_state ps where ps.user_id = p_user and ps.slot = v_slot), false)
                                     or public.hr_hero_shows_to(p_viewer, p_user, v_slot));
  return jsonb_build_object('id', case when v_shows or p_named_only is not true then p_user end,
    'name', case when v_slot is null then 'Adventurer' else left(public.hr_character_name(p_user, v_slot), 24) end,
    'slot', case when v_shows then v_slot end);
end $fn$;

create or replace function public.hr_whisper_row_to(p_viewer uuid, w public.chat_whispers)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v jsonb := public.hr_whisper_row(w); v_p jsonb;
begin
  -- WHO-IS-SHOWN (2124-who-is-shown.sql): a private line as p_viewer reads it. Its writer reads the receiver as the hero it was sent to (an older line:
  -- the hero that last answered); once that hero has written back, the line says the account too. Its receiver reads hr_whisper_row's as it is.
  if w.from_id is distinct from p_viewer then return v; end if;
  v_p := public.hr_social_person_to(p_viewer, w.to_id,
    coalesce(w.to_slot::int, (select a.from_slot::int from public.chat_whispers a where a.to_id = p_viewer and a.from_id = w.to_id and a.from_slot is not null
                               order by a.created_at desc limit 1)),
    w.named_only and not exists (select 1 from public.chat_whispers a where a.to_id = p_viewer and a.from_id = w.to_id and a.from_slot = w.to_slot));
  return v || jsonb_build_object('to_id', v_p->'id', 'to_name', v_p->'name');
end $fn$;

revoke execute on function public.hr_social_named(uuid, text), public.hr_social_person_to(uuid, uuid, int, boolean),
  public.hr_whisper_row_to(uuid, public.chat_whispers) from public, anon, authenticated, service_role;

-- ── §2 THE DIRECT READS ──
drop policy if exists "blocks own read" on public.chat_blocks;
create policy "blocks own read" on public.chat_blocks for select to authenticated using ((select auth.uid()) = blocker_id and not named_only);
drop policy if exists "whispers readable by the two" on public.chat_whispers;
create policy "whispers readable by the two" on public.chat_whispers for select to authenticated
  using ((select auth.uid()) = to_id or ((select auth.uid()) = from_id and not named_only));

drop policy if exists "profiles readable" on public.profiles;
drop policy if exists "profiles own read" on public.profiles;
create policy "profiles own read" on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "display names readable" on public.display_names;
drop policy if exists "display names own read" on public.display_names;
create policy "display names own read" on public.display_names for select to authenticated using ((select auth.uid()) = user_id);

revoke select on public.clans, public.clan_ledger from authenticated, anon;
grant select (id, name, level, treasury, upgrades, castle_tier, created_at, standing, upkeep_state, upkeep_settled_at, ration_debt, join_policy, tag) on public.clans to authenticated;
grant select (id, clan_id, kind, item_id, qty, cp, standing, at) on public.clan_ledger to authenticated;

-- ── §3 THE SPLICES ──
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_friend_request(text)', '9456c98ce6941693272954a91933a93d', '68ae98a4c91e177c92ad79603287270c'),
    ('public.hr_friend_remove(text)', 'cdb9c889da951f87d4940ba394d54c87', '575a590ae224dab88356b19381289030'),
    ('public.hr_block_set(text,boolean)', '39a1420f232a44f69a05e98c356fe401', 'b6d1cb293cfb77183ca5c5a821771bb3'),
    ('public.hr_clan_invite(text)', '1aef91e0c329e69b7b836bc2c5cf1f73', '3e6520f2f68bfe0cd6b660c2bd30c33d'),
    ('public.clan_invite_revoke(uuid)', '9473e2b3478cb6b404a9c94ed42b6726', 'e57b243735c0b594ef4ce7171064b5be'),
    ('public.hr_clan_roster()', '99aa5d67d8fea705310a4be37005c3cb', '0c3bf341844b7737c2e0772022f4f9ed'),
    ('public.hr_social_state(integer)', '1f375dd12d10ba0724b4a8a762c094f8', '8e2b178291ea9fc00ac1b89c5395f5bb'),
    ('public.hr_whisper_send(integer,text,text,uuid)', '53bcc5dee5cc5e891168fffa5361a83c', '5d87ef8448d9355af9ebf45b5bfa0d95'),
    ('public.hr_whispers_recent()', 'c3919a636695f6e82846698776314243', '793a7d074b6223f0f945a0db4935338e'),
    ('public.hr_whispers_with(uuid,uuid)', 'f058530855f80b0d4eb13dab10d76472', '4d5a13a38fe8250c4280684e459839fe'),
    ('public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)', 'e7ae281330d6c856d485efebb1935d99', '83f6a9b91486314326242ecb8b21f950'),
    ('public.hr_ground_presence(integer,text)', '9196fef5691c173afcf8872156fd24e3', '6d0ac32b104578b639fdcb74aa2cd2ba'),
    ('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', '4ea70180e5ca2bec7dbea502bbeb5af7', '3f5add08bd103f5cca903efd010c6bf5'),
    ('public.hr_offer_view(integer)', 'fc82c65b2a0aa2510a320a3cd68c38e2', '1080b2a334cc4956b4cf1b7231109c6f'),
    ('public.hr_market_mine(uuid,integer)', 'fc072be46776adf1d39fcc734beac9e7', '38e6411353bc2af1e6023be8f17ae73d')) q(sig, pre, post) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 = f.post;   -- a second apply changes nothing
    if v_md5 is distinct from f.pre then raise exception 'WHO-IS-SHOWN: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      -- the friend's list
      ('public.hr_friend_request(text)', $o$v_uid uuid := auth.uid(); v_t uuid;$o$, $n$v_uid uuid := auth.uid(); v_t uuid; v_n record;$n$),
      ('public.hr_friend_request(text)', $o$  v_t := public.hr_social_resolve(p_target);
$o$, $n$  -- WHO-IS-SHOWN (2124-who-is-shown.sql): the hero this target names, kept on the request and in the answer
  select * into v_n from public.hr_social_named(v_uid, p_target);
  v_t := v_n.target_user;
$n$),
      ('public.hr_friend_request(text)', $o$'state', 'friends', 'person', public.hr_social_person(v_t));$o$, $n$'state', 'friends', 'person', public.hr_social_person_to(v_uid, v_t, v_n.hero_slot, v_n.named_only));$n$),
      ('public.hr_friend_request(text)', $o$insert into public.friend_requests (from_id, to_id) values (v_uid, v_t) on conflict do nothing;$o$,
       $n$insert into public.friend_requests as q (from_id, to_id, hero_slot, named_only) values (v_uid, v_t, v_n.hero_slot, v_n.named_only)
    on conflict (from_id, to_id) do update set hero_slot = excluded.hero_slot, named_only = false where q.named_only and not excluded.named_only;$n$),
      ('public.hr_friend_request(text)', $o$'state', 'requested', 'person', public.hr_social_person(v_t));$o$, $n$'state', 'requested', 'person', public.hr_social_person_to(v_uid, v_t, v_n.hero_slot, v_n.named_only));$n$),
      ('public.hr_friend_remove(text)', $o$'person', public.hr_social_person(v_t));$o$,
       $n$'person', (select public.hr_social_person_to(v_uid, v_t, n.hero_slot, n.named_only) from public.hr_social_named(v_uid, p_target) n));$n$),
      -- a block
      ('public.hr_block_set(text,boolean)', $o$v_uid uuid := auth.uid(); v_t uuid;$o$, $n$v_uid uuid := auth.uid(); v_t uuid; v_n record;$n$),
      ('public.hr_block_set(text,boolean)', $o$  v_t := public.hr_social_resolve(p_target);
$o$, $n$  -- WHO-IS-SHOWN (2124-who-is-shown.sql): the hero this target names, kept on the block and in the answer
  select * into v_n from public.hr_social_named(v_uid, p_target);
  v_t := v_n.target_user;
$n$),
      ('public.hr_block_set(text,boolean)', $o$insert into public.chat_blocks (blocker_id, blocked_id) values (v_uid, v_t) on conflict do nothing;$o$,
       $n$insert into public.chat_blocks as b (blocker_id, blocked_id, hero_slot, named_only) values (v_uid, v_t, v_n.hero_slot, v_n.named_only)
      on conflict (blocker_id, blocked_id) do update set hero_slot = excluded.hero_slot, named_only = false where b.named_only and not excluded.named_only;$n$),
      ('public.hr_block_set(text,boolean)', $o$'person', public.hr_social_person(v_t));$o$, $n$'person', public.hr_social_person_to(v_uid, v_t, v_n.hero_slot, v_n.named_only));$n$),
      -- a clan's invitation
      ('public.hr_clan_invite(text)', $o$  select * into v_t from public.hr_social_target(p_target);
$o$, $n$  -- WHO-IS-SHOWN (2124-who-is-shown.sql): the hero this target names, kept on the invitation and in the answer; a renewal keeps the first
  select * into v_t from public.hr_social_named(v_uid, p_target);
$n$),
      ('public.hr_clan_invite(text)', $o$insert into public.clan_invites (clan_id, user_id, invited_by, expires_at)
    values (v_clan, v_t.target_user, v_uid, now() + make_interval(days => v_days))$o$, $n$insert into public.clan_invites (clan_id, user_id, invited_by, expires_at, hero_slot, named_only)
    values (v_clan, v_t.target_user, v_uid, now() + make_interval(days => v_days), v_t.hero_slot, v_t.named_only)$n$),
      ('public.hr_clan_invite(text)', $o$'person', public.hr_social_person(v_t.target_user),$o$, $n$'person', public.hr_social_person_to(v_uid, v_t.target_user, v_t.hero_slot, v_t.named_only),$n$),
      ('public.clan_invite_revoke(uuid)', $o$  update public.clan_invites set revoked_at = now()
   where clan_id = v_clan and user_id = p_user_id
     and accepted_at is null and revoked_at is null;
  get diagnostics v_n = row_count;
  insert into public.clan_ledger (clan_id, user_id, kind, item_id)
    values (v_clan, p_user_id, 'member', 'invite_revoke');
$o$, $n$  -- WHO-IS-SHOWN (2124-who-is-shown.sql): by the invitation's own id too; one row in the journal for one taken back
  with gone as (update public.clan_invites set revoked_at = now()
                 where clan_id = v_clan and p_user_id in (user_id, id) and accepted_at is null and revoked_at is null returning user_id),
       noted as (insert into public.clan_ledger (clan_id, user_id, kind, item_id) select v_clan, g.user_id, 'member', 'invite_revoke' from gone g)
  select count(*)::int into v_n from gone;
$n$),
      ('public.hr_clan_roster()', $o$select jsonb_agg(public.hr_social_person(i.user_id) || jsonb_build_object('expires_ms',$o$,
       $n$select jsonb_agg(public.hr_social_person_to(v_uid, i.user_id, i.hero_slot, i.named_only) || jsonb_build_object('invite', i.id, 'expires_ms',$n$),
      -- the lists
      ('public.hr_social_state(integer)', $o$jsonb_agg(public.hr_social_person(r.to_id) order by r.created_at)$o$, $n$jsonb_agg(public.hr_social_person_to(v_uid, r.to_id, r.hero_slot, r.named_only) order by r.created_at)$n$),
      ('public.hr_social_state(integer)', $o$jsonb_agg(public.hr_social_person(b.blocked_id) order by b.created_at)$o$, $n$jsonb_agg(public.hr_social_person_to(v_uid, b.blocked_id, b.hero_slot, b.named_only) order by b.created_at)$n$),
      -- a private line
      ('public.hr_whisper_send(integer,text,text,uuid)', $o$  v_ids uuid[];
$o$, $n$  v_ids uuid[]; v_named boolean;
$n$),
      ('public.hr_whisper_send(integer,text,text,uuid)', $o$w.from_id = v_uid limit 1;
  if found then return jsonb_build_object('ok', true, 'line', public.hr_whisper_row(v_row), 'replayed', true); end if;
  -- GM-TOOLS$o$, $n$w.from_id = v_uid limit 1;
  if found then return jsonb_build_object('ok', true, 'line', public.hr_whisper_row_to(v_uid, v_row), 'replayed', true); end if;
  -- GM-TOOLS$n$),
      ('public.hr_whisper_send(integer,text,text,uuid)', $o$  select t.target_user, t.target_slot into v_to, v_to_slot from public.hr_social_target(p_target) t;
$o$, $n$  -- WHO-IS-SHOWN (2124-who-is-shown.sql): the hero this target names, kept on the line and in the answer
  select t.target_user, t.hero_slot, t.named_only into v_to, v_to_slot, v_named from public.hr_social_named(v_uid, p_target) t;
$n$),
      ('public.hr_whisper_send(integer,text,text,uuid)', $o$  if found then return jsonb_build_object('ok', true, 'line', public.hr_whisper_row(v_row), 'replayed', true); end if;
  -- WHISPERS-CLOSED$o$, $n$  if found then return jsonb_build_object('ok', true, 'line', public.hr_whisper_row_to(v_uid, v_row), 'replayed', true); end if;
  -- WHISPERS-CLOSED$n$),
      ('public.hr_whisper_send(integer,text,text,uuid)', $o$from_role, to_id, to_name, body)$o$, $n$from_role, to_id, to_name, body, to_slot, named_only)$n$),
      ('public.hr_whisper_send(integer,text,text,uuid)', $o$left(public.hr_character_name(v_to, coalesce(v_to_slot, 0)), 24), v_body)$o$,
       $n$left(public.hr_character_name(v_to, v_to_slot), 24), v_body, v_to_slot, v_named)$n$),
      ('public.hr_whisper_send(integer,text,text,uuid)', $o$  return jsonb_build_object('ok', true, 'line', public.hr_whisper_row(v_row));$o$, $n$  return jsonb_build_object('ok', true, 'line', public.hr_whisper_row_to(v_uid, v_row));$n$),
      ('public.hr_whispers_recent()', $o$jsonb_agg(public.hr_whisper_row(a.w) ||$o$, $n$jsonb_agg(public.hr_whisper_row_to(v_uid, a.w) ||$n$),
      -- (a conversation is opened by an account's id: a line whose writer knows a name alone is in the sign-in read, not here)
      ('public.hr_whispers_with(uuid,uuid)', $o$or (w.to_id = p_other and w.from_id = v_uid));$o$,
       $n$or (w.to_id = p_other and w.from_id = v_uid and (not w.named_only or public.hr_whisper_row_to(v_uid, w)->>'to_id' is not null)));$n$),
      ('public.hr_whispers_with(uuid,uuid)', $o$jsonb_agg(public.hr_whisper_row(p.w) ||$o$, $n$jsonb_agg(public.hr_whisper_row_to(v_uid, p.w) ||$n$),
      ('public.hr_whispers_with(uuid,uuid)', $o$where w.to_id = p_other and w.from_id = v_uid and w.created_at >= v_floor
$o$, $n$where w.to_id = p_other and w.from_id = v_uid and w.created_at >= v_floor
                -- WHO-IS-SHOWN (2124-who-is-shown.sql): a line sent to a hero that hides joins its player's conversation once that hero answers
                and (not w.named_only or public.hr_whisper_row_to(v_uid, w)->>'to_id' is not null)
$n$),
      -- an offer to one player: the answer names the hero that was typed; the lists, which hold the account alone, its first hero that shows
      ('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', $o$'replayed', true, 'to', public.hr_social_name(v_was)); end if;$o$,
       $n$'replayed', true,
                    -- WHO-IS-SHOWN (2124-who-is-shown.sql): with no read token, the account the key was decided for, whatever was typed
                    'to', (select public.hr_social_person_to(v_uid, v_was, n.hero_slot, n.named_only)->>'name' from public.hr_social_named(v_uid, case when v_read then v_to else v_was::text end) n)); end if;$n$),
      ('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', $o$    -- The recipient by the server's name for that player, never the text that was typed.
    return public.hr_state_of(v_uid, v_slot) || v_out || jsonb_build_object('to', public.hr_social_name(v_for));$o$,
       $n$    -- WHO-IS-SHOWN (2124-who-is-shown.sql): the hero this target names, by the server's name for it, never the text that was typed.
    return public.hr_state_of(v_uid, v_slot) || v_out || jsonb_build_object('to',
      (select public.hr_social_person_to(v_uid, v_for, n.hero_slot, n.named_only)->>'name' from public.hr_social_named(v_uid, v_to) n));$n$),
      ('public.hr_offer_view(integer)', $o$'to', public.hr_social_name(l.reserved_for),$o$, $n$'to', public.hr_social_person_to(v_uid, l.reserved_for, null, false)->>'name',$n$),
      ('public.hr_market_mine(uuid,integer)', $o$else public.hr_social_name(l.reserved_for) end$o$, $n$else public.hr_social_person_to(v_uid, l.reserved_for, null, false)->>'name' end$n$),
      -- the town: told once when the block is made, and never listed after
      ('public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)', $o$h.slot = t.slot and h.hid_at > v_since))
$o$, $n$h.slot = t.slot and h.hid_at > v_since))
            -- WHO-IS-SHOWN (2124-who-is-shown.sql): so is one on either side of a block made since
            or (t.user_id = any (v_blocked) and exists (select 1 from public.chat_blocks k where k.created_at > v_since
                  and ((k.blocker_id = v_uid and k.blocked_id = t.user_id) or (k.blocker_id = t.user_id and k.blocked_id = v_uid))))
$n$),
      ('public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)', $o$                         and case when s.quiet then exists$o$,
       $n$                         and (s.user_id <> all (v_blocked) or exists (select 1 from public.chat_blocks k where k.created_at > v_since
                                and ((k.blocker_id = v_uid and k.blocked_id = s.user_id) or (k.blocker_id = s.user_id and k.blocked_id = v_uid))))
                         and case when s.quiet then exists$n$),
      ('public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)', $o$else s.changed > v_since or (s.seen_until$o$, $n$else s.user_id = any (v_blocked) or s.changed > v_since or (s.seen_until$n$),
      -- a ground's parties
      ('public.hr_ground_presence(integer,text)', $o$     where not g.mine and not g.quiet and not g.blocked and not g.hidden),
$o$, $n$     where not g.mine and not g.quiet and not g.blocked and not g.hidden
       -- WHO-IS-SHOWN (2124-who-is-shown.sql): the leader is the name shown, so it is asked the same three, hunting here or not
       and coalesce(p.leader_user, g.u0) <> all (v_blocked) and public.hr_admitted(coalesce(p.leader_user, g.u0))
       and not exists (select 1 from public.player_state q where q.user_id = coalesce(p.leader_user, g.u0) and q.slot = coalesce(p.leader_slot, g.s0) and q.presence_quiet)),
$n$)) q(sig, was, now) where q.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
        raise exception 'WHO-IS-SHOWN: % does not hold this line exactly once: %', f.sig, left(r.was, 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 is distinct from f.post then raise exception 'WHO-IS-SHOWN: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- A player with two heroes that both hide, and another player that knows the second one's name alone. (a) a friend request, (b) a clan invitation, (c) a
-- whisper and (d) a block name that hero, and neither the answer nor a list says the account or the other hero; each is taken back by the name or by the
-- invitation's id; the hero's own answer to the whisper names its account. (e) a hero that doesn't hide is named as typed, with its account. (f) the
-- caller reads its own row of profiles and display_names and no column or row that says an account it wasn't told; its clan's journal and chat, and its own lines, as before.
do $chk$
declare
  v_u constant uuid[] := array['000000c0-0000-4000-a000-000000212401', '000000c0-0000-4000-a000-000000212402', '000000c0-0000-4000-a000-000000212403']::uuid[];
  v jsonb; v_all text := ''; v_clan uuid; v_inv uuid; i int;
begin
  begin
    for i in 1..3 loop
      insert into auth.users (id) values (v_u[i]) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u[i], 'who-is-shown probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u[i]::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'who-is-shown: hr_create_character refused: %', v - 'envelope'; end if;
      insert into public.profiles (id, display_name) values (v_u[i], 'Zqwho ' || i) on conflict (id) do update set display_name = excluded.display_name;
    end loop;
    insert into public.player_state (user_id, slot) values (v_u[2], 1), (v_u[3], 1);
    insert into public.character_names (user_id, slot, name, canonical) values
      (v_u[2], 0, 'Zqfirst Two', public.hr_canon_display_name('Zqfirst Two')), (v_u[2], 1, 'Zqsecond Two', public.hr_canon_display_name('Zqsecond Two')),
      (v_u[3], 0, 'Zqfirst Three', public.hr_canon_display_name('Zqfirst Three')), (v_u[3], 1, 'Zqsecond Three', public.hr_canon_display_name('Zqsecond Three'))
      on conflict (user_id, slot) do update set name = excluded.name, canonical = excluded.canonical;
    update public.player_state set presence_quiet = true where user_id = v_u[2];
    insert into public.clans (name, tag, created_by, join_policy) values ('Zq Who Is Shown', 'ZQWS', v_u[1], 'invite') returning id into v_clan;
    insert into public.clan_members (clan_id, user_id, role) values (v_clan, v_u[1], 'leader');
    perform set_config('request.jwt.claim.sub', v_u[1]::text, true);
    -- (a)
    v := public.hr_friend_request('zqsecond two');
    if v->>'state' is distinct from 'requested' or v->'person' is distinct from '{"id": null, "name": "Zqsecond Two", "slot": null}'::jsonb then raise exception 'who-is-shown §4(a): the request read %', v; end if;
    v_all := v_all || v::text; v := public.hr_social_state(0); v_all := v_all || v::text;
    if v->'outgoing' is distinct from '[{"id": null, "name": "Zqsecond Two", "slot": null}]'::jsonb then raise exception 'who-is-shown §4(a): the sent requests read %', v->'outgoing'; end if;
    v := public.hr_friend_remove('Zqsecond Two'); v_all := v_all || v::text;
    if exists (select 1 from public.friend_requests where from_id = v_u[1]) then raise exception 'who-is-shown §4(a): a request taken back by its name stands'; end if;
    -- (b)
    v := public.hr_clan_invite('Zqsecond Two'); v_inv := (v->>'invite_id')::uuid; v_all := v_all || v::text;
    if v_inv is null then raise exception 'who-is-shown §4(b): the invitation read %', v; end if;
    v := public.hr_clan_roster()->'invited'; v_all := v_all || v::text;
    if jsonb_array_length(v) <> 1 or v->0->>'invite' is distinct from v_inv::text or v->0->>'name' is distinct from 'Zqsecond Two' then raise exception 'who-is-shown §4(b): the roster reads %', v; end if;
    v := jsonb_build_array(public.clan_invite_revoke(v_inv)->'revoked', public.clan_invite_revoke(v_u[3])->'revoked');
    if v is distinct from '[1, 0]'::jsonb
       or (select count(*) from public.clan_ledger l where l.clan_id = v_clan and l.item_id = 'invite_revoke' and l.user_id = v_u[2]) <> 1
       or (select count(*) from public.clan_ledger l where l.clan_id = v_clan and l.item_id = 'invite_revoke') <> 1 then
      raise exception 'who-is-shown §4(b): an invitation taken back, and one that never was, read %, or left the wrong journal', v; end if;
    -- (c)
    v := public.hr_whisper_send(0, 'Zqsecond Two', 'zq hello', gen_random_uuid()); v_all := v_all || v::text;
    if coalesce(v->>'ok', '') <> 'true' or v->'line'->'to_id' <> 'null'::jsonb or v->'line'->>'to_name' is distinct from 'Zqsecond Two' then raise exception 'who-is-shown §4(c): the whisper read %', v; end if;
    v := public.hr_whispers_recent(); v_all := v_all || v::text;
    if jsonb_array_length(v->'lines') <> 1 or jsonb_array_length(public.hr_whispers_with(v_u[2])->'lines') <> 0 then raise exception 'who-is-shown §4(c): the whispers read %', v; end if;
    -- (d)
    v := public.hr_block_set('Zqsecond Two', true); v_all := v_all || v::text;
    v := public.hr_social_state(0); v_all := v_all || v::text;
    if v->'blocks' is distinct from '[{"id": null, "name": "Zqsecond Two", "slot": null}]'::jsonb then raise exception 'who-is-shown §4(d): the blocks read %', v->'blocks'; end if;
    if position(v_u[2]::text in v_all) > 0 or position('Zqfirst Two' in v_all) > 0 then raise exception 'who-is-shown §4: an answer says the account or its other hero: %', left(v_all, 600); end if;
    v := public.hr_block_set('Zqsecond Two', false);
    if exists (select 1 from public.chat_blocks where blocker_id = v_u[1]) then raise exception 'who-is-shown §4(d): an unblock by the name left the block'; end if;
    perform set_config('request.jwt.claim.sub', v_u[2]::text, true);
    v := public.hr_whisper_send(1, v_u[1]::text, 'zq hello back', gen_random_uuid());
    perform set_config('request.jwt.claim.sub', v_u[1]::text, true);
    v := public.hr_whispers_recent();
    if jsonb_array_length(v->'lines') <> 2 or exists (select 1 from jsonb_array_elements(v->'lines') l where l->>'from_id' = v_u[1]::text and l->>'to_id' is distinct from v_u[2]::text) or jsonb_array_length(public.hr_whispers_with(v_u[2])->'lines') <> 2 then
      raise exception 'who-is-shown §4(c): answered, the whispers read %', v; end if;
    -- (e)
    v := public.hr_friend_request('Zqsecond Three')->'person';
    if v is distinct from jsonb_build_object('id', v_u[3], 'name', 'Zqsecond Three', 'slot', 1) then raise exception 'who-is-shown §4(e): a hero that does not hide reads %', v; end if;
    -- (f)
    insert into public.chat_messages (channel, from_id, from_name, body) values ('clan:' || v_clan, v_u[1], 'x', 'zq clan line');
    update public.profiles set clan_id = v_clan where id = v_u[1];
    set local role authenticated;
    if (select count(*) from public.profiles) <> 1 or exists (select 1 from public.display_names d where d.user_id <> v_u[1]) then raise exception 'who-is-shown §4(f): another player''s row is read'; end if;
    if (select count(*) from public.clan_ledger) = 0 or not exists (select 1 from public.chat_messages m where m.body = 'zq clan line')
       or (select count(*) from public.chat_whispers w) <> 1 or not exists (select 1 from public.clans c where c.id = v_clan) then raise exception 'who-is-shown §4(f): the caller''s own clan or lines are not read'; end if;
    if has_column_privilege('public.clans', 'created_by', 'select') or has_column_privilege('public.clan_ledger', 'user_id', 'select') then
      raise exception 'who-is-shown §4(f): a column that says another player''s account is read'; end if;
    reset role;
    raise exception 'WHO-IS-SHOWN-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'WHO-IS-SHOWN-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
