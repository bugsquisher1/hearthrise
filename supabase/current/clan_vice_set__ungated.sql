-- supabase/current/clan_vice_set__ungated.sql: clan_vice_set__ungated AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_vice_set__ungated

CREATE OR REPLACE FUNCTION public.clan_vice_set__ungated(p_clan_id uuid, p_user uuid, p_grant boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_me text; v_them text; v_charge text;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  select role into v_me from public.clan_members where clan_id = p_clan_id and user_id = auth.uid();
  select role, charge into v_them, v_charge from public.clan_members
   where clan_id = p_clan_id and user_id = p_user;
  if v_me is null or v_them is null then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  if v_me <> 'leader' then return jsonb_build_object('ok', false, 'error', 'not_leader'); end if;
  if v_them = 'leader' then return jsonb_build_object('ok', false, 'error', 'not_permitted'); end if;

  if p_grant then
    update public.clan_members set charge = 'vice'
     where clan_id = p_clan_id and user_id = p_user;
    v_charge := 'vice';
  else
    update public.clan_members set charge = null
     where clan_id = p_clan_id and user_id = p_user and coalesce(charge,'') in ('vice','steward');
    select charge into v_charge from public.clan_members
     where clan_id = p_clan_id and user_id = p_user;
  end if;

  insert into public.clan_ledger (clan_id, user_id, kind, item_id)
    values (p_clan_id, p_user, 'role', case when p_grant then 'vice' else 'vice_revoked' end);
  return jsonb_build_object('ok', true, 'user_id', p_user, 'charge', v_charge, 'granted', p_grant);
end $function$;
