-- supabase/current/hr_time_blocks_view.sql: hr_time_blocks_view AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_time_blocks_view

CREATE OR REPLACE FUNCTION public.hr_time_blocks_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v jsonb := '{}'::jsonb; k text; q jsonb;
begin
  -- THE SECTION `time_blocks` (1058-hunting-blocks.sql; WORK-BLOCKS, 1071-work-blocks.sql): the next block of every kind as the server
  -- prices it (or why there is none), each with the hero's standing rule; and `offer`, the account's block-rule offer while it stands.
  -- PARTY-BLOCKS (1090-party-hunting-blocks.sql): `hunt` is the block one press buys (hr_time_hunt_block): a hero alone reads its own
  -- quote byte for byte; a hero seated in a party reads its own quote with the party's purchase over it (heroes, skipped, the total).
  for k in select kind from public.hr_time_blocks order by kind loop
    q := case when k = 'hunt' then public.hr_time_hunt_block(p_user, p_slot) else public.hr_time_quote(p_user, p_slot, k) end;
    -- FRAME-SLIM (1184-frame-slim.sql): the pool AT ITS INSTANT (`at`, `ms`; each covered hero's too) is the `stamina` section's
    -- reading. Restated in a price quote it moved this section at every save of a hunting hero; the quote is the same without it.
    if k = 'hunt' and q is not null then
      q := q - 'at' - 'ms';
      if jsonb_typeof(q->'heroes') = 'array' then
        q := q || jsonb_build_object('heroes', (select coalesce(jsonb_agg(x.h - 'at' - 'ms' order by x.o), '[]'::jsonb)
                                                  from jsonb_array_elements(q->'heroes') with ordinality x(h, o)));
      end if;
    end if;
    -- BLOCK-RESERVE-SHOWN (1577-block-reserve-shown.sql): what the standing rule keeps in the purse after a block, by its own expression
    if q is not null then v := v || jsonb_build_object(k, q || coalesce((select jsonb_build_object('reserve',
      ceil(s.reserve_hours_pm::numeric * public.hr_wage(greatest(1, coalesce((q->>'level')::int, 1))) / 1000)::bigint)
      from public.hr_time_standing s where s.id), '{}'::jsonb)); end if;
  end loop;
  q := public.hr_time_offer_of(p_user);
  if q is not null then v := v || jsonb_build_object('offer', q); end if;
  return case when v = '{}'::jsonb then null else v end;
end $function$;
