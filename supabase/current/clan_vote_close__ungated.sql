-- supabase/current/clan_vote_close__ungated.sql: clan_vote_close__ungated AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_vote_close__ungated

CREATE OR REPLACE FUNCTION public.clan_vote_close__ungated(p_clan_id uuid, p_vote uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_role text; v_v public.clan_order_votes%rowtype;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  select role into v_role from public.clan_members
   where clan_id = p_clan_id and user_id = auth.uid();
  if v_role is null then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  select * into v_v from public.clan_order_votes where id = p_vote and clan_id = p_clan_id;
  if v_v.id is null then return jsonb_build_object('ok', false, 'error', 'no_vote'); end if;
  if v_v.closed_at is null and v_v.deadline > now()
     and not public.hr_clan_may_post(p_clan_id, auth.uid()) then
    return jsonb_build_object('ok', false, 'error', 'not_vice');
  end if;
  return public.hr_clan_vote_settle_one(p_vote,
    case when v_v.deadline > now() then auth.uid() else null end);
end $function$;
