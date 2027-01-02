-- supabase/current/clan_leave.sql: clan_leave AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_leave

CREATE OR REPLACE FUNCTION public.clan_leave()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid  uuid := auth.uid();
  v_me   public.clan_members%rowtype;
  v_heir uuid;
  v_left int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('clan_leave') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  select * into v_me from public.clan_members where user_id = v_uid for update;
  if v_me.user_id is null then
    return jsonb_build_object('ok', true, 'already_out', true);   -- replay-safe
  end if;

  insert into public.clan_ledger (clan_id, user_id, kind, item_id, qty, cp)
    values (v_me.clan_id, v_uid, 'member', 'leave', v_me.contributed, v_me.cp);
  delete from public.clan_members where clan_id = v_me.clan_id and user_id = v_uid;

  if v_me.role = 'leader' then
    -- SMALL-RULES (2125-small-rules.sql): one rule for the next leader, a deleted account's clan's too (1322-account-privacy.sql)
    v_heir := public.hr_account_clan_heir(v_me.clan_id);
    if v_heir is not null then
      update public.clan_members set role = 'leader'
       where clan_id = v_me.clan_id and user_id = v_heir;
      insert into public.clan_ledger (clan_id, user_id, kind, item_id)
        values (v_me.clan_id, v_heir, 'role', 'leader');
    end if;
  end if;

  select count(*)::int into v_left from public.clan_members where clan_id = v_me.clan_id;
  if v_left = 0 then
    delete from public.clans where id = v_me.clan_id;
    return jsonb_build_object('ok', true, 'clan_id', v_me.clan_id, 'disbanded', true,
      'forfeited_contributed', v_me.contributed, 'forfeited_cp', v_me.cp);
  end if;

  return jsonb_build_object('ok', true, 'clan_id', v_me.clan_id, 'disbanded', false,
    'members', v_left, 'new_leader', v_heir,
    'forfeited_contributed', v_me.contributed, 'forfeited_cp', v_me.cp);
end $function$;
