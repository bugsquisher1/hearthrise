-- supabase/current/hr_town_crier_quote.sql: hr_town_crier_quote AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_town_crier_quote

CREATE OR REPLACE FUNCTION public.hr_town_crier_quote(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare r public.hr_sink_rules%rowtype; v_n int; v_last timestamptz;
begin
  select * into r from public.hr_sink_rules where sink_id = 'crier';
  if not found then return null; end if;
  v_n := public.hr_sink_bought_today(p_user, 'crier');
  select max(m.created_at) into v_last from public.chat_messages m where m.crier;
  return jsonb_build_object('n', v_n, 'per_day', r.per_day, 'price', public.hr_sink_price('crier', v_n),
    'min_level', r.min_level, 'max_letters', r.max_letters, 'gap_s', r.gap_s, 'on', public.hr_flag_on('town_crier'),
    -- CRIER-MUTED (2027-03-16-crier-muted.sql): when a standing mute ends, else null: the tab says why before a press
    'muted_until', public.hr_chat_muted_until(p_user),
    'wait_s', greatest(0, ceil(r.gap_s - extract(epoch from (now() - coalesce(v_last, now() - interval '1 day')))))::int,
    -- the last line this account paid for: one press to cry it again
    'last_line', (select m.body from public.chat_messages m where m.from_id = p_user and m.crier order by m.created_at desc limit 1));
end $function$;
