-- supabase/current/clan_vote_read__ungated.sql: clan_vote_read__ungated AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_vote_read__ungated

CREATE OR REPLACE FUNCTION public.clan_vote_read__ungated(p_clan_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_role text; v_v public.clan_order_votes%rowtype; v_mine text;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  select role into v_role from public.clan_members
   where clan_id = p_clan_id and user_id = auth.uid();
  if v_role is null then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;

  perform public.hr_clan_vote_settle(p_clan_id);

  select * into v_v from public.clan_order_votes
   where clan_id = p_clan_id order by (closed_at is null) desc, opened_at desc limit 1;
  if v_v.id is null then
    return jsonb_build_object('ok', true, 'vote', null, 'may_open', public.hr_clan_may_post(p_clan_id, auth.uid()));
  end if;
  select building into v_mine from public.clan_order_ballots
   where vote_id = v_v.id and user_id = auth.uid();

  return jsonb_build_object('ok', true,
    'may_open', public.hr_clan_may_post(p_clan_id, auth.uid()),
    'vote', jsonb_build_object(
      'id', v_v.id, 'candidates', v_v.candidates, 'deadline', v_v.deadline,
      'opened_at', v_v.opened_at, 'closed_at', v_v.closed_at, 'outcome', v_v.outcome,
      'outcome_error', v_v.outcome_error, 'winner_building', v_v.winner_building,
      'order_id', v_v.order_id, 'my_vote', v_mine,
      'tally', public.hr_clan_vote_tally(v_v.id),
      'voters', (select count(*)::int from public.clan_order_ballots where vote_id = v_v.id),
      'members', (select count(*)::int from public.clan_members where clan_id = p_clan_id)));
end $function$;
