-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1706-party-invite-cancel.sql — A PARTY INVITATION CAN BE TAKEN BACK
--
-- STATUS: supabase/migration-notes/1706-party-invite-cancel.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1653-hidden-hero-doors.sql.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-247.
--
-- WHY. An invitation stood for its hour and nobody could take it back: a name typed wrong could walk in, and the party waited on it.
-- WHAT. hr_hunt_party_invite_cancel(slot, invite, idem)  NEW, a player's: takes back ONE open invitation of the party the hero in `slot` sits in. The account
--   that sent it may, and the account whose hero leads. Any other id (another party's, answered, run out, unknown) answers no_invite: one answer for all.
--   It deletes one invite row. The asked hero is nudged to read again, so the invitation leaves its screen; nobody is sent a message.
--   A party of one left waiting for nobody closes at once (hr_party_close_if_alone), as after a kick.
--   hr_hunt_party_view gains `invites` [{ id, name, can }] beside `invited`: ids the party's own members see; an id opens nothing (Join and Decline check the
--   asked account, this verb the party and the sender or leader).
-- LOCKS: the party row, then the invite's (hr_party_invite_core's and the Join's order). A Join and a cancel at once: whichever deletes the row first wins.
-- EDGE: none. CLIENT: src/session/party-intents.js cancelInvite; without the `invites` key no Cancel is drawn.
-- REVERSIBLE: drop the verb and its baseline row, and the view's added lines.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_hunt_party_view(uuid,integer)', '158a247d7349054ee41f86ad6e675dc0', '537aa7dcd0eaab533afa596c763f7b82')) q(sig, pre, post) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 = f.post;   -- a second apply changes nothing
    if v_md5 is distinct from f.pre then raise exception 'INVITE-CANCEL: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      ('public.hr_hunt_party_view(uuid,integer)',
       $o$and i.created_at > now() - public.hr_party_invite_ttl()) end,
$o$,
       $n$and i.created_at > now() - public.hr_party_invite_ttl()) end,
    -- INVITE-CANCEL (1706-party-invite-cancel.sql): the same invites with their ids, and `can`: this account sent it or leads, so it may take it back.
    'invites', case when v_pid is not null then (
                 select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'name', public.hr_character_name(i.to_user, i.to_slot),
                                                              'can', i.from_user = p_user or v_p.leader_user = p_user) order by i.created_at, i.id), '[]'::jsonb)
                   from public.hunt_party_invites i where i.party_id = v_pid and i.created_at > now() - public.hr_party_invite_ttl()) end,
$n$)) q(sig, was, now) where q.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
        raise exception 'INVITE-CANCEL: % does not hold this line exactly once: %', f.sig, left(r.was, 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 is distinct from f.post then raise exception 'INVITE-CANCEL: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §2 THE VERB ──
create or replace function public.hr_hunt_party_invite_cancel(p_slot integer, p_invite uuid, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'hunt_party_invite_cancel';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_pid uuid; v_p public.hunt_parties%rowtype; v_i public.hunt_party_invites%rowtype; v_own int[]; v_envs jsonb;
begin
  -- INVITE-CANCEL (1706-party-invite-cancel.sql)
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_invite is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_invite')); end if;
  v_verb := c_verb || ':' || p_invite;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_pid := public.hr_hunt_party_of(v_uid, p_slot);
  if v_pid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  select * into v_p from public.hunt_parties where id = v_pid for update;
  -- the hero may have left while this waited for the row: its seat is read again under the lock
  if not exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = v_uid and m.slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  delete from public.hunt_party_invites i
   where i.id = p_invite and i.party_id = v_pid and i.created_at > now() - public.hr_party_invite_ttl() and (i.from_user = v_uid or v_p.leader_user = v_uid)
   returning i.* into v_i;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_invite')); end if;
  v_own := array(select m.slot::int from public.hunt_party_members m where m.party_id = v_pid and m.user_id = v_uid order by m.slot);
  perform public.hr_party_close_if_alone(v_pid);
  perform public.hr_party_nudge(v_i.to_user, v_i.to_slot);
  v_r := jsonb_build_object('ok', true, 'canceled', public.hr_character_name(v_i.to_user, v_i.to_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- rule 11: each hero of the account that sat in the party, as this left it (a replayed key answers its receipt alone)
  select jsonb_object_agg(o.s::text, public.hr_state_of(v_uid, o.s)) into v_envs from unnest(v_own) o(s);
  return v_r || jsonb_build_object('envelopes', v_envs);
end $fn$;
revoke all on function public.hr_hunt_party_invite_cancel(integer, uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.hr_hunt_party_invite_cancel(integer, uuid, uuid) to authenticated;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_hunt_party_invite_cancel', 'p_slot integer, p_invite uuid, p_idem uuid', 'authenticated',
   'added 1706-party-invite-cancel.sql: take back one open invitation of the hero''s own party; only the account that sent it or the one whose hero leads; the party bucket')
on conflict do nothing;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- (a) nobody signed out may call it; (b) a stranger and the asked hero's own account can't take it back, and the asked hero still sees it; (c) the sender can: the row goes,
-- the lone party closes, the answer carries the hero; (d) the same key answers its receipt and an answered id says no_invite; (e) a member who did not send it can't,
-- the leader can take back a member's.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000170101'; v_b constant uuid := '000000c0-0000-4000-a000-000000170102';
  v_c constant uuid := '000000c0-0000-4000-a000-000000170103'; v_k constant uuid := '000000c0-0000-4000-b000-000000170101';
  v jsonb; v_u uuid; v_id uuid; v_pid uuid; c_sig constant text := 'public.hr_hunt_party_invite_cancel(integer,uuid,uuid)';
begin
  if has_function_privilege('anon', c_sig, 'execute') or not has_function_privilege('authenticated', c_sig, 'execute') then raise exception 'invite-cancel §3(a): the grant is wrong'; end if;
  begin
    foreach v_u in array array[v_a, v_b, v_c] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'invite-cancel probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'invite-cancel: hr_create_character refused: %', v - 'envelope'; end if;
    end loop;
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_hunt_party_invite_player(0, v_b, 0, gen_random_uuid());
    v_id := (public.hr_hunt_party_view(v_a, 0)->'invites'->0->>'id')::uuid; v_pid := public.hr_hunt_party_of(v_a, 0);
    if v_id is null or public.hr_hunt_party_view(v_a, 0)->'invites'->0->>'can' is distinct from 'true' then raise exception 'invite-cancel: the invite answered % and the view shows none', v; end if;
    -- (b)
    foreach v_u in array array[v_b, v_c] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      v := public.hr_hunt_party_invite_cancel(0, v_id, gen_random_uuid());
      if v->>'ok' = 'true' or jsonb_array_length(public.hr_party_invites_view(v_b, 0)) <> 1 then raise exception 'invite-cancel §3(b): % took it back: %', v_u, v; end if;
    end loop;
    -- (c)
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_hunt_party_invite_cancel(0, v_id, v_k);
    if coalesce(v->>'ok', '') <> 'true' or v->>'canceled' is distinct from public.hr_character_name(v_b, 0) or not coalesce(v->'envelopes' ? '0', false)
       or jsonb_array_length(public.hr_party_invites_view(v_b, 0)) <> 0 or public.hr_hunt_party_of(v_a, 0) is not null then raise exception 'invite-cancel §3(c): read %', v - 'envelopes'; end if;
    -- (d)
    v := public.hr_hunt_party_invite_cancel(0, v_id, v_k);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'invite-cancel §3(d): the same key read %', v; end if;
    -- (e)
    v := public.hr_hunt_party_invite_player(0, v_b, 0, gen_random_uuid());
    v_id := (public.hr_hunt_party_view(v_a, 0)->'invites'->0->>'id')::uuid; v_pid := public.hr_hunt_party_of(v_a, 0);
    perform public.hr_party_seat_into(v_pid, v_b, 0);
    if public.hr_hunt_party_invite_cancel(0, v_id, gen_random_uuid())->>'error' is distinct from 'no_invite' then raise exception 'invite-cancel §3(d): a taken seat was taken back'; end if;
    v := public.hr_hunt_party_invite_player(0, v_c, 0, gen_random_uuid());
    v_id := (public.hr_hunt_party_view(v_b, 0)->'invites'->0->>'id')::uuid;
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    if public.hr_hunt_party_view(v_b, 0)->'invites'->0->>'can' is distinct from 'false' or public.hr_hunt_party_invite_cancel(0, v_id, gen_random_uuid())->>'error' is distinct from 'no_invite' then
      raise exception 'invite-cancel §3(e): a member took back the leader''s invitation'; end if;
    update public.hunt_party_invites set from_user = v_b where id = v_id;
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_hunt_party_invite_cancel(0, v_id, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or public.hr_hunt_party_of(v_b, 0) is distinct from v_pid then raise exception 'invite-cancel §3(e): the leader''s cancel read %', v - 'envelopes'; end if;
    raise exception 'INVITE-CANCEL-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'INVITE-CANCEL-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
