-- supabase/current/clan_work_post__ungated.sql: clan_work_post__ungated AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_work_post__ungated

CREATE OR REPLACE FUNCTION public.clan_work_post__ungated(p_clan_id uuid, p_building text, p_to_level integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_role text; v_cur int; v_clan public.clans%rowtype;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  select role into v_role from public.clan_members
   where clan_id = p_clan_id and user_id = auth.uid();
  if v_role is null then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  if not public.hr_clan_may_post(p_clan_id, auth.uid()) then
    return jsonb_build_object('ok', false, 'error', 'not_vice');
  end if;
  -- The client still names the level it believes it is buying. Disagreeing with
  -- the server is a stale panel, not a permitted write.
  select * into v_clan from public.clans where id = p_clan_id;
  v_cur := coalesce(nullif(v_clan.upgrades->>p_building,'')::int, 0);
  if p_to_level is distinct from v_cur + 1 then
    return jsonb_build_object('ok', false, 'error', 'bad_level', 'current', v_cur);
  end if;
  return public.hr_clan_order_create(p_clan_id, p_building, auth.uid());
end $function$;
