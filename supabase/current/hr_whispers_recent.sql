-- supabase/current/hr_whispers_recent.sql: hr_whispers_recent AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_whispers_recent

CREATE OR REPLACE FUNCTION public.hr_whispers_recent()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PRIVATE-KEPT (1797-private-messages-kept.sql): the last day's lines, then the last few of every player still waiting for an answer.
declare
  c_lines   constant int := 100;   -- the last day's lines
  c_people  constant int := 20;    -- players still waiting
  c_tail    constant int := 5;     -- lines each
  c_senders constant int := 500;   -- senders looked at
  v_uid uuid := auth.uid(); v_floor timestamptz; v_day timestamptz;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'social:read', 20, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_floor := public.hr_whisper_history_floor();
  v_day := greatest(v_floor, now() - interval '24 hours');
  return jsonb_build_object('ok', true, 'lines', coalesce((
    with recursive
    hidden as materialized (select b.blocked_id as id from public.chat_blocks b where b.blocker_id = v_uid),
    day as materialized (
      select q.w, (q.w).from_id as from_id, (q.w).created_at as at, (q.w).id as id from (
        (select w from public.chat_whispers w where w.to_id = v_uid and w.created_at >= v_day
            and w.from_id not in (select h.id from hidden h) order by w.created_at desc limit c_lines)
        union all
        (select w from public.chat_whispers w where w.from_id = v_uid and w.created_at >= v_day order by w.created_at desc limit c_lines)) q
      order by 3 desc limit c_lines),
    -- one index probe a sender, whatever number of lines each wrote
    senders(from_id, n) as (
      (select w.from_id, 1 from public.chat_whispers w where w.to_id = v_uid order by w.from_id limit 1)
      union all
      select x.from_id, s.n + 1 from senders s
        cross join lateral (select w.from_id from public.chat_whispers w where w.to_id = v_uid and w.from_id > s.from_id order by w.from_id limit 1) x
       where s.n < c_senders),
    waiting as (
      select s.from_id from senders s
        cross join lateral (select w.created_at from public.chat_whispers w where w.to_id = v_uid and w.from_id = s.from_id and w.created_at >= v_floor
                             order by w.created_at desc limit 1) l
       where s.from_id not in (select h.id from hidden h)
         and not exists (select 1 from day d where d.from_id = s.from_id)
         and not exists (select 1 from public.chat_whispers o where o.to_id = s.from_id and o.from_id = v_uid and o.created_at > l.created_at)
       order by l.created_at desc limit c_people),
    older as (
      select x.w, x.at, x.id from waiting k
        cross join lateral (select w, w.created_at as at, w.id from public.chat_whispers w where w.to_id = v_uid and w.from_id = k.from_id and w.created_at >= v_floor
                             order by w.created_at desc limit c_tail) x)
    select jsonb_agg(public.hr_whisper_row_to(v_uid, a.w) || jsonb_build_object('body', public.hr_chat_mask((a.w).body)) order by a.at, a.id)
      from (select d.w, d.at, d.id from day d union all select o.w, o.at, o.id from older o) a), '[]'::jsonb));
end $function$;
