-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1653-hidden-hero-doors.sql — A HERO THAT HIDES: THE INVITATION AND THE TOWN KEEP IT TOO (Security review 2026-12-23).
--
-- STATUS: supabase/migration-notes/1653-hidden-hero-doors.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-216.
-- ORDER: after 1652-board-profile-looks.sql (hr_inspect's hidden-hero rule, moved here into one helper). Each body it splices is found by its
--   own lines, once each; a line that moved refuses.
--
-- ── ONE RULE ────────────────────────────────────────────────────────────────
--   hr_hero_shows_to(viewer, user, slot)   true for a hero that does not hide (presence_quiet), for its own account, for whoever shares an open
--     party with that hero or holds its party invitation, and, where it is the account's first hero, for a friend, a clan mate and someone it
--     asked to be a friend. 1652's rule in hr_inspect, unchanged; hr_inspect now reads it here.
-- ── WHAT CHANGES ────────────────────────────────────────────────────────────
--   hr_hunt_party_invite_player, hr_hunt_leave_invite   asked by account id and slot they answered `invited`, the hero's name, for a hidden hero and
--     `no_player` for an empty slot, so a stranger could count and name the hidden ones. Now both answer `no_player`. With no slot named, a hero on
--     screen that hides is passed over for the account's first. By NAME nothing moves: whoever typed the name knows it (hr_hunt_party_invite), and an
--     invite already pressed is finished as pressed (hr_leave_then_run); those two go through hr_party_invite_known, the server's alone.
--   hr_town_view   a hidden hero was never among `walkers`, but each time it moved a partial answer listed its id and slot under `gone`. Now it is
--     listed once, when it hides (town_bodies.hid_at), so it leaves the screens it was on, and never again.
-- SECURITY: no value moves; no new verb or grant. Every answer says less than before.
-- COST: an invite reads up to six more keys, on a press. A town read asks one key more for a hidden body, none for the rest. One trigger on
--   player_state that fires only when presence_quiet is written.
-- EDGE: none. CLIENT: either order; one that is told `no_player` for a hero it read by name in chat asks again by that name.
-- REVERSIBLE: put each splice's old line back (§4 holds both), 1652's hr_inspect included; drop the two helpers, the trigger, its function
--   and the column.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE RULE ──
create or replace function public.hr_hero_shows_to(p_viewer uuid, p_user uuid, p_slot integer)
returns boolean language sql stable set search_path = public, pg_catalog as $fn$
  -- HIDDEN-DOORS (1653-hidden-hero-doors.sql): who may be told of a hero that hides.
  select p_viewer = p_user
      or not coalesce((select ps.presence_quiet from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot), false)
      or (p_slot = public.hr_social_slot(p_user)
          and (public.hr_social_friends(p_viewer, p_user)
               or exists (select 1 from public.clan_members a join public.clan_members b on b.clan_id = a.clan_id where a.user_id = p_viewer and b.user_id = p_user)
               or exists (select 1 from public.friend_requests q where q.from_id = p_user and q.to_id = p_viewer)))
      or exists (select 1 from public.hunt_party_members a join public.hunt_party_members b on b.party_id = a.party_id
                   join public.hunt_parties p on p.id = a.party_id and p.closed_at is null
                  where a.user_id = p_viewer and b.user_id = p_user and b.slot = p_slot)
      or exists (select 1 from public.hunt_party_invites i join public.hunt_parties p on p.id = i.party_id and p.closed_at is null
                  where i.to_user = p_viewer and i.from_user = p_user and i.from_slot = p_slot and i.created_at > now() - public.hr_party_invite_ttl())
$fn$;
revoke all on function public.hr_hero_shows_to(uuid, uuid, integer) from public, anon, authenticated, service_role;

-- ── §2 THE INVITE WHOSE HERO THE CALLER ALREADY KNOWS (typed by name, or pressed before the hero went home): the verb's own steps, no hiding rule ──
create or replace function public.hr_party_invite_known(p_slot integer, p_target uuid, p_target_slot integer, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'hunt_party_invite_player'; v_uid uuid := auth.uid(); v_r jsonb;
begin
  -- HIDDEN-DOORS (1653-hidden-hero-doors.sql): the server's alone (hr_hunt_leave_invite, hr_leave_then_run); both checked the caller and the target.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = p_target and slot = p_target_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_player')); end if;
  if p_target = v_uid and p_target_slot = p_slot then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'self')); end if;
  v_r := public.hr_party_invite_core(v_uid, p_slot, p_target, p_target_slot, c_verb, p_idem);
  if coalesce(v_r->>'ok', 'false') <> 'true' then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  return v_r;
end $fn$;
revoke all on function public.hr_party_invite_known(integer, uuid, integer, uuid) from public, anon, authenticated, service_role;

-- ── §3 THE TOWN: when a hero hid ──
alter table public.town_bodies add column if not exists hid_at timestamptz;
comment on column public.town_bodies.hid_at is '1653-hidden-hero-doors.sql: when this hero last began to hide; hr_town_view tells the screens it was on once';
create or replace function public.hr_town_body_hid()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- HIDDEN-DOORS (1653-hidden-hero-doors.sql)
  update public.town_bodies b set hid_at = now() where b.user_id = new.user_id and b.slot = new.slot;
  return null;
end $fn$;
revoke all on function public.hr_town_body_hid() from public, anon, authenticated, service_role;
drop trigger if exists hr_town_body_hid on public.player_state;
create trigger hr_town_body_hid after update of presence_quiet on public.player_state
  for each row when (new.presence_quiet and not coalesce(old.presence_quiet, false)) execute function public.hr_town_body_hid();

-- ── §4 THE SPLICES: (function, its line, the line in its place); a line that is not there exactly once refuses ──
do $mig$
declare r record; v_def text;
begin
  for r in select * from (values
    ('public.hr_inspect(text,integer)', $o$  if v_t <> v_uid and (select coalesce(ps.presence_quiet, false) from public.player_state ps where ps.user_id = v_t and ps.slot = v_slot)
     and not (v_slot = public.hr_social_slot(v_t)
              and (public.hr_social_friends(v_uid, v_t)
                   or exists (select 1 from public.clan_members a join public.clan_members b on b.clan_id = a.clan_id where a.user_id = v_uid and b.user_id = v_t)
                   or exists (select 1 from public.friend_requests q where q.from_id = v_t and q.to_id = v_uid)))
     and not exists (select 1 from public.hunt_party_members a join public.hunt_party_members b on b.party_id = a.party_id
                       join public.hunt_parties p on p.id = a.party_id and p.closed_at is null
                      where a.user_id = v_uid and b.user_id = v_t and b.slot = v_slot)
     and not exists (select 1 from public.hunt_party_invites i join public.hunt_parties p on p.id = i.party_id and p.closed_at is null
                      where i.to_user = v_uid and i.from_user = v_t and i.from_slot = v_slot and i.created_at > now() - public.hr_party_invite_ttl())$o$, $n$  if not public.hr_hero_shows_to(v_uid, v_t, v_slot)$n$),
    ('public.hr_hunt_party_invite_player(integer,uuid,integer,uuid)',
     $o$  if not exists (select 1 from public.player_state where user_id = p_target and slot = v_ts) then
$o$, $n$  -- HIDDEN-DOORS (1653-hidden-hero-doors.sql): asked by id, a hero that hides from the caller is no player; no slot named, the pick is the first hero
  if p_target_slot is null and not public.hr_hero_shows_to(v_uid, p_target, v_ts) then v_ts := coalesce(public.hr_social_slot(p_target), v_ts); end if;
  if not exists (select 1 from public.player_state where user_id = p_target and slot = v_ts) or not public.hr_hero_shows_to(v_uid, p_target, v_ts) then
$n$),
    ('public.hr_hunt_leave_invite(integer,uuid,integer,text,uuid)',
     $o$    v_ts := coalesce(p_target_slot, (select sp.slot from public.social_presence sp where sp.user_id = p_target), 0);
  end if;
$o$, $n$    v_ts := coalesce(p_target_slot, (select sp.slot from public.social_presence sp where sp.user_id = p_target), 0);
    -- HIDDEN-DOORS (1653-hidden-hero-doors.sql): as hr_hunt_party_invite_player
    if p_target_slot is null and not public.hr_hero_shows_to(v_uid, v_tu, v_ts) then v_ts := coalesce(public.hr_social_slot(v_tu), v_ts); end if;
    if not public.hr_hero_shows_to(v_uid, v_tu, v_ts) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_player')); end if;
  end if;
$n$),
    ('public.hr_hunt_leave_invite(integer,uuid,integer,text,uuid)',
     $o$public.hr_hunt_party_invite_player(p_slot, v_tu, v_ts, md5('leave_then_now:' || p_idem::text)::uuid)$o$,
     $n$public.hr_party_invite_known(p_slot, v_tu, v_ts, md5('leave_then_now:' || p_idem::text)::uuid)$n$),
    ('public.hr_leave_then_run(uuid)',
     $o$public.hr_hunt_party_invite_player(v_p.slot, (v_p.args->>'user')::uuid, (v_p.args->>'slot')::int, v_key)$o$,
     $n$public.hr_party_invite_known(v_p.slot, (v_p.args->>'user')::uuid, (v_p.args->>'slot')::int, v_key)$n$),
    ('public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)',
     $o$            or (t.seen_until > v_since and t.seen_until <= v_now)
$o$, $n$            or (t.seen_until > v_since and t.seen_until <= v_now)
            -- HIDDEN-DOORS (1653-hidden-hero-doors.sql): a hero that began to hide is told once, and its moves after that never
            or (t.quiet and exists (select 1 from public.town_bodies h where h.user_id = t.user_id and h.slot = t.slot and h.hid_at > v_since))
$n$),
    ('public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)',
     $o$                         and (s.changed > v_since or (s.seen_until > v_since and s.seen_until <= v_now))
$o$, $n$                         and case when s.quiet then exists (select 1 from public.town_bodies h where h.user_id = s.user_id and h.slot = s.slot and h.hid_at > v_since)
                                  else s.changed > v_since or (s.seen_until > v_since and s.seen_until <= v_now) end
$n$)) q(sig, was, now) loop
    v_def := replace(pg_get_functiondef(r.sig::regprocedure), chr(13), '');
    continue when strpos(v_def, r.now) > 0;
    if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
      raise exception 'PIN: % no longer holds a line this file moves; re-derive: %', r.sig, left(r.was, 80); end if;
    execute replace(v_def, r.was, r.now);
  end loop;
end $mig$;

-- ── §5 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) nothing here is a client's to call but the verb; (b) by id a hidden hero reads as an empty slot at the profile and the invite, a plain one
-- and a friend's first hero open; (c) hiding marks the body once.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000165301'; v_b constant uuid := '000000c0-0000-4000-a000-000000165302'; v_u uuid; v_sig text; v jsonb; v_map text; v_hid timestamptz;
begin
  foreach v_sig in array array['public.hr_hero_shows_to(uuid,uuid,integer)', 'public.hr_party_invite_known(integer,uuid,integer,uuid)', 'public.hr_town_body_hid()'] loop
    if has_function_privilege('anon', v_sig, 'execute') or has_function_privilege('authenticated', v_sig, 'execute') then raise exception 'hidden-doors §5(a): a client may call %', v_sig; end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_hunt_party_invite_player(integer,uuid,integer,uuid)', 'execute') then raise exception 'hidden-doors §5(a): the invite lost its grant'; end if;
  begin
    foreach v_u in array array[v_a, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u, 'Probe ' || right(v_u::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'hidden-doors probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'hidden-doors: hr_create_character refused: %', v; end if;
    end loop;
    insert into public.player_state (user_id, slot) values (v_b, 1), (v_b, 2);
    -- (c)
    select m.map_id into v_map from public.hr_town_maps m order by m.map_id limit 1;
    insert into public.town_bodies (user_id, slot, map_id, inst, why, since, changed_at) values (v_b, 1, v_map, 1, 'gone', now(), now())
      on conflict (user_id, slot) do update set hid_at = null;
    update public.player_state set presence_quiet = true where user_id = v_b and slot in (0, 1);
    select hid_at into v_hid from public.town_bodies where user_id = v_b and slot = 1;
    if v_hid is null then raise exception 'hidden-doors §5(c): hiding left no mark'; end if;
    -- (b)
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    if public.hr_inspect(v_b::text, 1)->>'error' is distinct from 'no_character' or public.hr_inspect(v_b::text, 2)->>'ok' is distinct from 'true' then
      raise exception 'hidden-doors §5(b): the profile'; end if;
    if public.hr_hunt_party_invite_player(0, v_b, 1, gen_random_uuid())->>'error' is distinct from 'no_player'
       or public.hr_hunt_party_invite_player(0, v_b, 4, gen_random_uuid())->>'error' is distinct from 'no_player' then
      raise exception 'hidden-doors §5(b): the invite tells a hidden hero from an empty slot'; end if;
    v := public.hr_hunt_party_invite_player(0, v_b, 2, gen_random_uuid());
    if v->>'ok' is distinct from 'true' then raise exception 'hidden-doors §5(b): a plain hero is refused: %', v; end if;
    insert into public.friend_links (user_lo, user_hi) values (v_a, v_b);
    v := public.hr_hunt_party_invite_player(0, v_b, 0, gen_random_uuid());
    if v->>'ok' is distinct from 'true' then raise exception 'hidden-doors §5(b): a friend is refused: %', v; end if;
    raise exception using errcode = 'HR653', message = 'hidden-doors self-check complete - rolling back';
  exception when sqlstate 'HR653' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_a, v_b)) then raise exception 'hidden-doors: a probe account leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1653-hidden-hero-doors: a hero that hides is named by no invite and listed by no town read; all green';
end $chk$;
