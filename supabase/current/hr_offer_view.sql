-- supabase/current/hr_offer_view.sql: hr_offer_view AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_offer_view

CREATE OR REPLACE FUNCTION public.hr_offer_view(p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_read constant int := 120;   -- the 'market_read' bucket (hr_market_read_gate's size and key)
  v_uid uuid := auth.uid(); v_for jsonb; v_yours jsonb; v_n int;
begin
  -- THE READ GATE, hr_market_read_gate's three steps for the signed-in caller (no account argument to check).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if coalesce(p_slot, 0) < 0 or coalesce(p_slot, 0) > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not public.hr_rate_ok(v_uid, 'market_read', c_read, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'item_id', l.item_id, 'qty', l.qty, 'each', l.ask_each,
                  'from', public.hr_social_person_to(v_uid, l.user_id, l.slot, true)->>'name',   -- OFFER-NAMES (3110-offer-names.sql): the hero that sent it
                   'posted_at', l.posted_at, 'expires_at', l.expires_at)
                  order by l.posted_at desc), '[]'::jsonb)
    into v_for
    from (select * from public.market_listings where reserved_for = v_uid and expires_at > now()
           order by posted_at desc limit 50) l;
  select count(*) into v_n from public.market_listings where reserved_for = v_uid and expires_at > now();
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'item_id', l.item_id, 'qty', l.qty, 'each', l.ask_each,
                  'to', case when l.for_slot is null then '{"name":"Adventurer"}'::jsonb else public.hr_social_person_to(v_uid, l.reserved_for, l.for_slot, true) end->>'name', 'posted_at', l.posted_at, 'expires_at', l.expires_at)
                  order by l.posted_at desc), '[]'::jsonb)
    into v_yours
    from (select * from public.market_listings where user_id = v_uid and reserved_for is not null and expires_at > now()
           order by posted_at desc limit 50) l;
  return jsonb_build_object('ok', true, 'for_you', v_for, 'for_you_total', v_n, 'yours', v_yours,
                            'rules', public.hr_market_rules(), 'locked', not public.hr_market_eligible(v_uid));
end $function$;
