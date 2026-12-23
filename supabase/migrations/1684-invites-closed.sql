-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1684-invites-closed.sql — AN INVITE REACHES A PLAYER ONLY IF THEIR "INVITES FROM" LETS THE SENDER THROUGH, TO A PARTY OR A CLAN.
--
-- STATUS: supabase/migration-notes/1684-invites-closed.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-233.
-- ORDER: after 1682-contact-picks.sql (hr_contact_ok, account_contact); the bodies are 1238-party-join-with.sql's (hr_party_invite_core),
--   1653-hidden-hero-doors.sql's (hr_hunt_leave_invite) and 1129-clan-review-d.sql's (hr_clan_invite).
--
-- ── EVERY DOOR ANOTHER PLAYER'S INVITE COMES THROUGH ────────────────────────
--   hr_party_invite_core   the one body that writes hunt_party_invites. By name (hr_hunt_party_invite), by account and hero
--                     (hr_hunt_party_invite_player), from a hunt (hr_hunt_leave_invite, hr_leave_then_run, both through hr_party_invite_known): all
--                     end here. invites_closed after the block check and before a party is made, a standing invite is renewed or a push is sent.
--   hr_hunt_leave_invite   and says so at the press, before the hero comes home for an invite that would be refused (as the block check does).
--   hr_clan_invite    invites_closed after the block check, before the answer says anything about the target's clan, a ban is lifted or a push is sent.
--   NOT INVITES, unchanged: a hero of one's own account (it takes a seat, no invite is made); the player's own asks (hr_clan_request, hr_friend_request)
--   and their answers; accepting an invite sent before the pick closed (it lapses in its hour, or its days for a clan); the friend link; clan_invite,
--   the 2026-08 body no client role may call (§2(a) holds that).
--
-- WHAT IT TELLS THE SENDER: that this player is not taking their invites. Never which pick, and the same word for friends and nobody.
-- CONCURRENCY: one plain read, no lock. An invite that passed before a pick was saved stands. A second apply is byte-identical.
-- EXPLOIT SURFACE: no new verb, argument, grant or table; each verb refuses more than before and never less.
-- COST: one read by primary key an invite, one more by primary key when the pick is friends.
-- EDGE: none. CLIENT: either order; without the word in refusal-words.js the refusal reads as the plain fallback.
-- REVERSIBLE: re-run the three bodies' own files, named above (1268-leave-then.sql's hr_hunt_leave_invite, then 1653's splices).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
-- A retry of the whole tail also finds hr_party_invite_core as 1707-party-closed-while-waiting.sql splices it over this file's own
-- (46e548ab): this file lays its own body again and 1707's retry splices it again, so the end state is the same.
do $mig$
declare r record; v_md5 text;
begin
  if to_regprocedure('public.hr_contact_ok(uuid,uuid,text)') is null then raise exception 'PRECONDITION: apply 1682-contact-picks.sql first'; end if;
  for r in select * from (values
    ('public.hr_party_invite_core(uuid,integer,uuid,integer,text,uuid)', '30e065b396f501abe1419ba798e50dbc', '0b0c53f1da35d6dcc3702cd5929e243d', '46e548ab28708ff3efd574e0cfc95e9f'),
    ('public.hr_hunt_leave_invite(integer,uuid,integer,text,uuid)', 'c41fcafe98c10f85f21c37fd7d2fb96f', '554e09061b8ebf1105069af02f59c8f2', null),
    ('public.hr_clan_invite(text)', '849d919ca2505dc33e0ea50009c696d4', '1aef91e0c329e69b7b836bc2c5cf1f73', null)) p(sig, pre, own, later) loop
    v_md5 := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = to_regprocedure(r.sig));
    if v_md5 is null or v_md5 not in (r.pre, r.own, coalesce(r.later, r.own)) then
      raise exception 'PIN: % is not the body this file restates (md5 %): another file moved it; re-derive', r.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE BODIES, restated whole from the replayed chain; the only lines added are INVITES-CLOSED's ──
CREATE OR REPLACE FUNCTION public.hr_party_invite_core(p_uid uuid, p_slot integer, p_t_user uuid, p_t_slot integer, p_verb text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PARTY-JOIN-WITH (1238-party-join-with.sql): a full company invites a friend; the room is made when the friend joins.
declare
  c_max_open constant int := 8;
  v_r jsonb; v_pid uuid; v_p public.hunt_parties%rowtype;
begin
  if not exists (select 1 from public.player_state where user_id = p_uid and slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- YOUR OWN CHARACTER (same account): no accept step, it takes a seat now.
  if p_t_user = p_uid then
    v_r := public.hr_party_seat_own(p_uid, p_slot, p_t_slot);
    if coalesce(v_r->>'ok', 'false') <> 'true' then return v_r; end if;
  else
    v_pid := public.hr_hunt_party_of(p_uid, p_slot);
    -- A BLOCK EITHER WAY, with the inviter or with any member, refuses (before any party is made).
    if public.hr_social_blocked(p_uid, p_t_user)
       or (v_pid is not null and exists (select 1 from public.hunt_party_members m where m.party_id = v_pid
                                           and m.user_id <> p_t_user and public.hr_social_blocked(p_t_user, m.user_id))) then
      return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
    -- INVITES-CLOSED (1684-invites-closed.sql): who the invited account lets invite it (before any party is made, too).
    if not public.hr_contact_ok(p_uid, p_t_user, 'invites') then return jsonb_build_object('ok', false, 'error', 'invites_closed'); end if;
    if v_pid is null then
      -- THE FIRST INVITE MAKES THE PARTY: the inviter leads; the ground is picked at Start.
      if (public.hr_hunt_lock(p_uid, p_slot)).id is not null then
        return jsonb_build_object('ok', false, 'error', 'hunt_open'); end if;
      v_pid := public.hr_party_open(p_uid, p_slot);
    end if;
    select * into v_p from public.hunt_parties where id = v_pid for update;
    -- A FULL PARTY makes room at the Join: the inviter's account steps out its newest seats (hr_party_room_seats), in town only.
    if (select count(*) from public.hunt_party_members m where m.party_id = v_pid) >= v_p.max_size then
      if not exists (select 1 from public.hr_party_room_seats(v_pid, p_uid, p_slot)) then
        return jsonb_build_object('ok', false, 'error', 'party_full', 'max', v_p.max_size); end if;
      if exists (select 1 from public.hunt_sessions h where h.instance_id = v_pid and h.ended_at is null) then
        return jsonb_build_object('ok', false, 'error', 'party_hunting'); end if;
    end if;
    if exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = p_t_user and m.slot = p_t_slot) then
      return jsonb_build_object('ok', false, 'error', 'already_member'); end if;
    -- Expired invites are pruned where they are next touched: this party's, and the invitee's.
    delete from public.hunt_party_invites i where i.created_at <= now() - public.hr_party_invite_ttl()
       and (i.party_id = v_pid or (i.to_user = p_t_user and i.to_slot = p_t_slot));
    if (select count(*) from public.hunt_party_invites i where i.party_id = v_pid
          and not (i.to_user = p_t_user and i.to_slot = p_t_slot)) >= c_max_open then
      return jsonb_build_object('ok', false, 'error', 'too_many_invites', 'max', c_max_open); end if;
    insert into public.hunt_party_invites as i (party_id, from_user, from_slot, to_user, to_slot, created_at)
      values (v_pid, p_uid, p_slot, p_t_user, p_t_slot, now())
      on conflict (party_id, to_user, to_slot) do update set from_user = excluded.from_user, from_slot = excluded.from_slot, created_at = now();
    v_r := jsonb_build_object('ok', true, 'invited', public.hr_character_name(p_t_user, p_t_slot));
  end if;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (p_uid, p_idem, p_slot, p_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_hunt_leave_invite(p_slot integer, p_target uuid, p_target_slot integer, p_name text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- LEAVE-THEN (1268-leave-then.sql): the Invite, pressed on a hero out hunting. See the file header.
declare
  c_verb constant text := 'hunt_leave_invite';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_t record; v_tu uuid; v_ts int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  -- ONE TARGET: an account (and its hero, or none: the server's pick, as hr_hunt_party_invite_player) or a name (as hr_hunt_party_invite).
  if (p_target is null) = (p_name is null) or (p_target_slot is not null and (p_target_slot < 0 or p_target_slot > 5))
     or (p_name is not null and p_target_slot is not null) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_player')); end if;
  if p_name is not null and length(btrim(p_name)) not between 3 and 40 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_name')); end if;
  v_verb := c_verb || ':' || coalesce(p_target::text || ':' || coalesce(p_target_slot::text, '-'), 'name:' || left(md5(lower(btrim(p_name))), 16));
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- THE PLAN KEY BEFORE THE RATE GATE (the header's lock order)
  perform public.hr_leave_then_key(v_uid, true);
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE TARGET, resolved by the invite verbs' own lookups (a name, else the account's hero on screen, else its first).
  if p_name is not null then
    select * into v_t from public.hr_character_by_name(p_name);
    if v_t.user_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_such_name')); end if;
    v_tu := v_t.user_id; v_ts := v_t.slot;
  else
    v_tu := p_target;
    v_ts := coalesce(p_target_slot, (select sp.slot from public.social_presence sp where sp.user_id = p_target), 0);
    -- HIDDEN-DOORS (1653-hidden-hero-doors.sql): as hr_hunt_party_invite_player
    if p_target_slot is null and not public.hr_hero_shows_to(v_uid, v_tu, v_ts) then v_ts := coalesce(public.hr_social_slot(v_tu), v_ts); end if;
    if not public.hr_hero_shows_to(v_uid, v_tu, v_ts) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_player')); end if;
  end if;
  if not exists (select 1 from public.player_state where user_id = v_tu and slot = v_ts) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_player')); end if;
  if v_tu = v_uid and v_ts = p_slot then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'self')); end if;
  -- THE HERO COMES HOME ONLY WHEN THE INVITE NEEDS IT: another account's hero, this hero in no party, out hunting (the first invite makes
  --   the party, in town: hr_party_invite_core's hunt_open). An own hero is planned in by the door; a hero in a party invites from a hunt.
  if v_tu = v_uid or public.hr_hunt_party_of(v_uid, p_slot) is not null
     or not exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot and h.ended_at is null) then
    v_r := public.hr_party_invite_known(p_slot, v_tu, v_ts, md5('leave_then_now:' || p_idem::text)::uuid);
    if coalesce(v_r->>'ok', 'false') <> 'true' then return v_r || jsonb_build_object('now', true); end if;
    v_r := v_r || jsonb_build_object('now', true);
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
      values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
    return v_r || jsonb_build_object('envelopes', jsonb_build_object(p_slot::text, public.hr_state_of(v_uid, p_slot)));
  end if;
  -- A BLOCK EITHER WAY refuses now, before the hero leaves for nothing (the invite refuses it again at the finish).
  if public.hr_social_blocked(v_uid, v_tu) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unavailable')); end if;
  -- INVITES-CLOSED (1684-invites-closed.sql): so does an account that takes no invite from the caller.
  if not public.hr_contact_ok(v_uid, v_tu, 'invites') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'invites_closed')); end if;
  v_r := public.hr_leave_then_open(v_uid, p_slot, 'invite', jsonb_build_object('user', v_tu, 'slot', v_ts), array[p_slot],
                                    public.hr_character_name(v_tu, v_ts), p_idem);
  if coalesce(v_r->>'ok', 'false') <> 'true' then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  v_r := jsonb_build_object('ok', true, 'pending', true, 'leave_then', public.hr_leave_then_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('envelopes', jsonb_build_object(p_slot::text, public.hr_state_of(v_uid, p_slot)));   -- rule 11
end $function$;

CREATE OR REPLACE FUNCTION public.hr_clan_invite(p_target text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_clan uuid; v_role text; v_t record; v_theirs uuid; v_n int; v_cap int; v_id uuid; v_exp timestamptz; v_days int;
  v_ban public.clan_bans%rowtype;
begin
  -- SOCIAL-CLANS (1041-social-clans.sql): one resolver for every social target (hr_social_target); nothing about the target crosses from the client.
  -- CLAN-REVIEW-D (1129-clan-review-d.sql): a ban is lifted only by the leader or by the one who set it (Security D-4), and an account
  -- that said no to this clan is not asked again for invite_days (D-3).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('clan_invite') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select m.clan_id, m.role into v_clan, v_role from public.clan_members m where m.user_id = v_uid;
  if v_clan is null then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  if v_role not in ('leader', 'officer') then return jsonb_build_object('ok', false, 'error', 'not_permitted'); end if;
  select * into v_t from public.hr_social_target(p_target);
  if v_t.target_user is null then return jsonb_build_object('ok', false, 'error', 'no_such_player'); end if;
  if v_t.target_user = v_uid then return jsonb_build_object('ok', false, 'error', 'cannot_invite_self'); end if;
  if public.hr_social_blocked(v_uid, v_t.target_user) then return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
  -- INVITES-CLOSED (1684-invites-closed.sql): who the invited account lets invite it; asked before anything about its clan is said.
  if not public.hr_contact_ok(v_uid, v_t.target_user, 'invites') then return jsonb_build_object('ok', false, 'error', 'invites_closed'); end if;
  select m.clan_id into v_theirs from public.clan_members m where m.user_id = v_t.target_user;
  if v_theirs is not null then
    return jsonb_build_object('ok', false, 'error', case when v_theirs = v_clan then 'already_member' else 'target_in_clan' end); end if;
  v_cap := ((public.hr_clan_card(v_clan))->>'member_cap')::int;
  select count(*)::int into v_n from public.clan_members where clan_id = v_clan;
  if v_n >= v_cap then return jsonb_build_object('ok', false, 'error', 'clan_full'); end if;
  v_days := coalesce((select r.invite_days from public.hr_clan_rules r where r.id), 7);
  -- CLAN-REVIEW-D (D-3): the invited account said no to this clan inside invite_days: no invite, so no renewal and no push either.
  if exists (select 1 from public.clan_invites i
              where i.clan_id = v_clan and i.user_id = v_t.target_user and i.declined_at > now() - make_interval(days => v_days)) then
    return jsonb_build_object('ok', false, 'error', 'declined'); end if;
  -- CLAN-REVIEW-D (D-4): a STANDING ban stays unless the caller leads the clan or set the ban itself (an officer never lifts the
  -- leader's); a lifted one is journalled. An expired ban row is cleared as before. The row is locked first (clan_kick upserts it).
  select * into v_ban from public.clan_bans b where b.clan_id = v_clan and b.user_id = v_t.target_user for update;
  if v_ban.user_id is not null then
    if v_ban.until > now() then
      if v_role <> 'leader' and v_ban.by_user is distinct from v_uid then
        return jsonb_build_object('ok', false, 'error', 'target_banned'); end if;
      insert into public.clan_ledger (clan_id, user_id, kind, item_id) values (v_clan, v_t.target_user, 'member', 'unban');
    end if;
    delete from public.clan_bans where clan_id = v_clan and user_id = v_t.target_user;
  end if;
  insert into public.clan_invites (clan_id, user_id, invited_by, expires_at)
    values (v_clan, v_t.target_user, v_uid, now() + make_interval(days => v_days))
    on conflict (clan_id, user_id) where accepted_at is null and revoked_at is null
    do update set invited_by = excluded.invited_by, created_at = now(), expires_at = excluded.expires_at
    returning id, expires_at into v_id, v_exp;
  insert into public.clan_ledger (clan_id, user_id, kind, item_id) values (v_clan, v_t.target_user, 'member', 'invite');
  return jsonb_build_object('ok', true, 'invite_id', v_id, 'person', public.hr_social_person(v_t.target_user),
                            'expires_ms', floor(extract(epoch from v_exp) * 1000)::bigint);
end $function$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) the grants as they were, and the old clan verb still no client's; (b) nobody: a friend is refused by name, by account, from a hunt and by a clan,
-- with no invite, no party and no hero sent home; friends: a friend gets through each, a stranger none; (c) a hero of one's own always joins;
-- (d) a block still says `unavailable`.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000168401'; v_b constant uuid := '000000c0-0000-4000-a000-000000168402';
  c_shut constant jsonb := '{"ok": false, "error": "invites_closed"}';
  c_hunt constant text := 'mill_cellar'; c_food constant text := 'cooked_shrimp';
  v_u uuid; v_sig text; v jsonb; v_clan uuid; v_what text;
begin
  -- (a)
  foreach v_sig in array array['public.hr_hunt_leave_invite(integer,uuid,integer,text,uuid)', 'public.hr_clan_invite(text)'] loop
    if not has_function_privilege('authenticated', v_sig, 'execute') or has_function_privilege('anon', v_sig, 'execute') then raise exception 'invites-closed §2(a): % is not a player''s alone', v_sig; end if;
  end loop;
  foreach v_sig in array array['public.hr_party_invite_core(uuid,integer,uuid,integer,text,uuid)', 'public.clan_invite(text)'] loop
    if has_function_privilege('authenticated', v_sig, 'execute') or has_function_privilege('anon', v_sig, 'execute') then raise exception 'invites-closed §2(a): a client may call %', v_sig; end if;
  end loop;
  begin
    update public.hr_hunt_config set enabled = true where id;
    foreach v_u in array array[v_a, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u, 'Probe ' || right(v_u::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'invites-closed probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'invites-closed: hr_create_character refused: %', v; end if;
    end loop;
    insert into public.player_state (user_id, slot) values (v_a, 1), (v_a, 2);
    insert into public.friend_links (user_lo, user_hi) values (v_a, v_b);
    insert into public.clans (name, created_by, tag) values ('Probe Clan 1684', v_a, 'PRI') returning id into v_clan;
    insert into public.clan_members (clan_id, user_id, role) values (v_clan, v_a, 'leader');
    -- hero 2 of A is out hunting (the invite from a hunt)
    delete from public.player_inventory where user_id = v_a and slot = 2;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_a, 2, c_food, 20);
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_hunt_enter(2, c_hunt, jsonb_build_array(jsonb_build_object('item', c_food, 'qty', 20)), 0, null, gen_random_uuid());
    if v->>'ok' is distinct from 'true' then raise exception 'invites-closed: the probe hero could not enter: %', v; end if;

    -- (b) nobody shuts a friend out of every door, and nothing is left behind
    insert into public.account_contact (user_id, invites) values (v_b, 'nobody');
    v := public.hr_hunt_party_invite(0, public.hr_character_name(v_b, 0), gen_random_uuid());
    if v is distinct from c_shut then raise exception 'invites-closed §2(b): by name, nobody read %', v; end if;
    v := public.hr_hunt_party_invite_player(0, v_b, 0, gen_random_uuid());
    if v is distinct from c_shut then raise exception 'invites-closed §2(b): by account, nobody read %', v; end if;
    v := public.hr_hunt_leave_invite(2, v_b, 0, null, gen_random_uuid());
    if v is distinct from c_shut then raise exception 'invites-closed §2(b): from a hunt, nobody read %', v; end if;
    v := public.hr_clan_invite(v_b::text);
    if v is distinct from c_shut then raise exception 'invites-closed §2(b): a clan, nobody read %', v; end if;
    v_what := concat_ws(', ', case when exists (select 1 from public.hunt_party_invites where to_user = v_b) then 'a party invite' end,
      case when exists (select 1 from public.clan_invites where user_id = v_b) then 'a clan invite' end,
      case when exists (select 1 from public.hunt_party_members where user_id = v_a) then 'a party' end,
      case when exists (select 1 from public.hunt_leave_plans where user_id = v_a) then 'a hero called home' end);
    if v_what <> '' then raise exception 'invites-closed §2(b): the refused invites left %', v_what; end if;
    -- friends: a friend through each door, a stranger through none
    update public.account_contact set invites = 'friends' where user_id = v_b;
    delete from public.hr_rate_counters where user_id = v_a;
    delete from public.friend_links where user_lo = v_a and user_hi = v_b;
    if public.hr_hunt_party_invite_player(0, v_b, 0, gen_random_uuid()) is distinct from c_shut or public.hr_clan_invite(v_b::text) is distinct from c_shut
       or public.hr_hunt_leave_invite(2, v_b, 0, null, gen_random_uuid()) is distinct from c_shut then raise exception 'invites-closed §2(b): friends let a stranger through'; end if;
    insert into public.friend_links (user_lo, user_hi) values (v_a, v_b);
    v := public.hr_hunt_party_invite_player(0, v_b, 0, gen_random_uuid());
    if v->>'ok' is distinct from 'true' or not exists (select 1 from public.hunt_party_invites where to_user = v_b) then raise exception 'invites-closed §2(b): friends, a friend''s party read %', v; end if;
    v := public.hr_clan_invite(v_b::text);
    if v->>'ok' is distinct from 'true' then raise exception 'invites-closed §2(b): friends, a friend''s clan read %', v; end if;
    v := public.hr_hunt_leave_invite(2, v_b, 0, null, gen_random_uuid());
    if v->>'ok' is distinct from 'true' or v->>'pending' is distinct from 'true' then raise exception 'invites-closed §2(b): friends, a friend''s invite from a hunt read %', v; end if;
    -- (c) one's own heroes, under one's own nobody
    insert into public.account_contact (user_id, invites) values (v_a, 'nobody');
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_hunt_party_invite_player(0, v_a, 1, gen_random_uuid());
    if v->>'ok' is distinct from 'true' or not exists (select 1 from public.hunt_party_members where user_id = v_a and slot = 1) then raise exception 'invites-closed §2(c): one''s own hero read %', v; end if;
    -- (d)
    insert into public.chat_blocks (blocker_id, blocked_id) values (v_b, v_a);
    if public.hr_hunt_party_invite_player(0, v_b, 0, gen_random_uuid())->>'error' is distinct from 'unavailable' or public.hr_clan_invite(v_b::text)->>'error' is distinct from 'unavailable' then
      raise exception 'invites-closed §2(d): the pick answers before the block'; end if;
    raise exception using errcode = 'HR684', message = 'invites-closed self-check complete - rolling back';
  exception when sqlstate 'HR684' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_a, v_b)) or exists (select 1 from public.hunt_sessions where user_id = v_a) or exists (select 1 from public.clans where id = v_clan) then
    raise exception 'invites-closed: a probe row leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1684-invites-closed: a party and a clan ask the invited player''s pick at every door, and blocks win; all green';
end $chk$;
