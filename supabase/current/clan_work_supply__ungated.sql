-- supabase/current/clan_work_supply__ungated.sql: clan_work_supply__ungated AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_work_supply__ungated

CREATE OR REPLACE FUNCTION public.clan_work_supply__ungated(p_clan_id uuid, p_order uuid, p_items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_o public.clan_work_orders%rowtype;
  k text; v_qty bigint; v_need bigint; v_has bigint; v_take bigint;
  v_supplied jsonb;
  v_complete boolean := true;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not exists (select 1 from public.clan_members where clan_id = p_clan_id and user_id = auth.uid()) then
    return jsonb_build_object('ok', false, 'error', 'not_member');
  end if;
  select * into v_o from public.clan_work_orders where id = p_order and clan_id = p_clan_id;
  if v_o.id is null then return jsonb_build_object('ok', false, 'error', 'no_order'); end if;
  if v_o.phase <> 'supply' then return jsonb_build_object('ok', false, 'error', 'wrong_phase', 'phase', v_o.phase); end if;

  v_supplied := v_o.supplied;
  for k, v_qty in select key, greatest(0, coalesce(nullif(value,'')::bigint, 0)) from jsonb_each_text(coalesce(p_items,'{}'::jsonb)) loop
    v_need := coalesce(nullif(v_o.materials->>k,'')::bigint, 0)
              - coalesce(nullif(v_supplied->>k,'')::bigint, 0);
    if v_need <= 0 then continue; end if;
    select coalesce(qty,0) into v_has from public.clan_stores where clan_id = p_clan_id and item_id = k;
    v_take := least(v_qty, v_need, coalesce(v_has, 0));
    if v_take <= 0 then continue; end if;
    update public.clan_stores set qty = qty - v_take where clan_id = p_clan_id and item_id = k;
    v_supplied := v_supplied || jsonb_build_object(k,
      coalesce(nullif(v_supplied->>k,'')::bigint, 0) + v_take);
  end loop;

  for k in select jsonb_object_keys(v_o.materials) loop
    if coalesce(nullif(v_supplied->>k,'')::bigint, 0)
       < coalesce(nullif(v_o.materials->>k,'')::bigint, 0) then
      v_complete := false;
    end if;
  end loop;

  if v_complete then
    -- Phase 3 opens, and the TIME FLOOR starts now. The floor is why a Work
    -- Order is a job rather than a purchase: even a clan that can pay for it
    -- instantly has to live with it for a while.
    update public.clan_work_orders
       set supplied = v_supplied, phase = 'labour', labour_from = now(),
           floor_until = now() + make_interval(secs =>
             least(48, 2 * power(1.15, to_level - 1)) * 3600)
     where id = p_order returning * into v_o;
  else
    update public.clan_work_orders set supplied = v_supplied where id = p_order returning * into v_o;
  end if;

  return jsonb_build_object('ok', true, 'phase', v_o.phase, 'supplied', v_o.supplied,
    'materials', v_o.materials, 'floor_until', v_o.floor_until);
end $function$;
