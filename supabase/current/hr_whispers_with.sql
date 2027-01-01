-- supabase/current/hr_whispers_with.sql: hr_whispers_with AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_whispers_with

CREATE OR REPLACE FUNCTION public.hr_whispers_with(p_other uuid, p_before uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PRIVATE-KEPT (1797-private-messages-kept.sql): one conversation, a page at a time.
declare
  c_page constant int := 50;
  v_uid uuid := auth.uid(); v_floor timestamptz; v_at timestamptz; v_lines jsonb; v_n int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_other is null or p_other = v_uid then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;
  if not public.hr_rate_ok(v_uid, 'chat:read', 30, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_floor := public.hr_whisper_history_floor();
  if p_before is not null then
    select w.created_at into v_at from public.chat_whispers w
     where w.id = p_before and ((w.to_id = v_uid and w.from_id = p_other) or (w.to_id = p_other and w.from_id = v_uid and (not w.named_only or public.hr_whisper_row_to(v_uid, w)->>'to_id' is not null)));
  end if;
  if (p_before is not null and v_at is null) or exists (select 1 from public.chat_blocks b where b.blocker_id = v_uid and b.blocked_id = p_other) then
    return jsonb_build_object('ok', true, 'lines', '[]'::jsonb, 'more', false); end if;
  select count(*)::int, jsonb_agg(public.hr_whisper_row_to(v_uid, p.w) || jsonb_build_object('body', public.hr_chat_mask((p.w).body)) order by p.at, p.id)
           filter (where p.n <= c_page)
    into v_n, v_lines
    from (select q.w, q.at, q.id, row_number() over (order by q.at desc, q.id desc) as n from (
            (select w, w.created_at as at, w.id from public.chat_whispers w
              where w.to_id = v_uid and w.from_id = p_other and w.created_at >= v_floor
                and (p_before is null or (w.created_at <= v_at and (w.created_at, w.id) < (v_at, p_before)))
              order by w.created_at desc, w.id desc limit c_page + 1)
            union all
            (select w, w.created_at as at, w.id from public.chat_whispers w
              where w.to_id = p_other and w.from_id = v_uid and w.created_at >= v_floor
                -- WHO-IS-SHOWN (2124-who-is-shown.sql): a line sent to a hero that hides joins its player's conversation once that hero answers
                and (not w.named_only or public.hr_whisper_row_to(v_uid, w)->>'to_id' is not null)
                and (p_before is null or (w.created_at <= v_at and (w.created_at, w.id) < (v_at, p_before)))
              order by w.created_at desc, w.id desc limit c_page + 1)) q
          order by q.at desc, q.id desc limit c_page + 1) p;
  return jsonb_build_object('ok', true, 'lines', coalesce(v_lines, '[]'::jsonb), 'more', v_n > c_page);
end $function$;
