-- supabase/current/hr_clan_invite.sql: hr_clan_invite AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_clan_invite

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
  -- WHO-IS-SHOWN (2124-who-is-shown.sql): the hero this target names, kept on the invitation and in the answer; a renewal keeps the first
  select * into v_t from public.hr_social_named(v_uid, p_target);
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
  insert into public.clan_invites (clan_id, user_id, invited_by, expires_at, hero_slot, named_only)
    values (v_clan, v_t.target_user, v_uid, now() + make_interval(days => v_days), v_t.hero_slot, v_t.named_only)
    on conflict (clan_id, user_id) where accepted_at is null and revoked_at is null
    do update set invited_by = excluded.invited_by, created_at = now(), expires_at = excluded.expires_at
    returning id, expires_at into v_id, v_exp;
  insert into public.clan_ledger (clan_id, user_id, kind, item_id) values (v_clan, v_t.target_user, 'member', 'invite');
  return jsonb_build_object('ok', true, 'invite_id', v_id, 'person', public.hr_social_person_to(v_uid, v_t.target_user, v_t.hero_slot, v_t.named_only),
                            'expires_ms', floor(extract(epoch from v_exp) * 1000)::bigint);
end $function$;
