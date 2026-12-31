-- supabase/current/hr_chat_global_flush.sql: hr_chat_global_flush AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_chat_global_flush

CREATE OR REPLACE FUNCTION public.hr_chat_global_flush()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare r public.hr_chat_global_rule%rowtype; v_from timestamptz; v_to timestamptz; v_lines jsonb; v_n int; v_max timestamptz;
begin
  -- SOCIAL-CLANS (1041-social-clans.sql): 31-1's small batches. A push failure never loses a line: it is stored, and a (re)join re-reads.
  if not pg_try_advisory_xact_lock(hashtext('hr_chat_global_flush')) then return 0; end if;
  select * into r from public.hr_chat_global_rule where id;
  select f.flushed_to into v_from from public.hr_chat_flush f where f.channel = 'global' for update;
  if r.id is null or v_from is null then return 0; end if;
  v_to := now() - make_interval(secs => r.settle_s);
  if v_to <= v_from then return 0; end if;
  select coalesce(jsonb_agg(public.hr_chat_row(x) || jsonb_build_object('body', public.hr_chat_mask(x.body)) order by x.created_at, x.id), '[]'::jsonb),
         count(*)::int, max(x.created_at)
    into v_lines, v_n, v_max
    -- TRADE-CHAT (1639-trade-chat.sql): Trade's lines ride the same batch; each row names its channel.
    from (select * from public.chat_messages m where m.channel in ('global', 'trade') and m.created_at > v_from and m.created_at <= v_to
           order by m.created_at, m.id limit r.max_lines) x;
  if v_n > 0 and to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
    begin
      perform realtime.send(jsonb_build_object('t', 'lines', 'lines', v_lines), 'lines', 'chat:global', true);
    exception when others then
      raise warning 'hr_chat_global_flush: % lines not pushed (%) — they are stored; the next read shows them', v_n, sqlerrm;
    end;
  end if;
  update public.hr_chat_flush set flushed_to = case when v_n >= r.max_lines then v_max else v_to end, flushed_at = now() where channel = 'global';
  return v_n;
end $function$;
