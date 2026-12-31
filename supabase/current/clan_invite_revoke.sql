-- supabase/current/clan_invite_revoke.sql: clan_invite_revoke AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_invite_revoke

CREATE OR REPLACE FUNCTION public.clan_invite_revoke(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_clan uuid; v_myrole text; v_n int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('clan_invite_revoke') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;
  select clan_id into v_clan from public.clan_members where user_id = v_uid;
  if v_clan is null then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  v_myrole := public.hr_clan_may_admit(v_clan, v_uid);
  if v_myrole is null then return jsonb_build_object('ok', false, 'error', 'not_permitted'); end if;

  -- WHO-IS-SHOWN (2124-who-is-shown.sql): by the invitation's own id too; one row in the journal for one taken back
  with gone as (update public.clan_invites set revoked_at = now()
                 where clan_id = v_clan and p_user_id in (user_id, id) and accepted_at is null and revoked_at is null returning user_id),
       noted as (insert into public.clan_ledger (clan_id, user_id, kind, item_id) select v_clan, g.user_id, 'member', 'invite_revoke' from gone g)
  select count(*)::int into v_n from gone;
  return jsonb_build_object('ok', true, 'revoked', v_n);
end $function$;
