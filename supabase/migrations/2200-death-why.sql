-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2200-death-why.sql — WHY A HERO DIED: THE FACTS OF ITS HUNT, AND THE WORDED ANSWERS (Tyler, 2026-12-24: "Why did we die?")
--
-- STATUS: supabase/migration-notes/2200-death-why.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-310.
-- ORDER: after 2180-claude-spend.sql (the switch it reads, and link 32 of the grant detector, which already names this file's two engine doors).
--
-- THE FACTS. hr_death_facts(session, language): asked when a player presses the button on a hunt report, never in the envelope. For the caller's own hunt:
--   who was in the party when the last hero died, each one's Level, bar, worn tiers and what its bar waited on (hunt_session_tally.report, which every
--   settle already writes), the monster and the Danger step. src/core/hunt/why-died.js reads the cause from them. Nothing is stored for it.
--   Another account's hero: its bar and worn tiers as its party already sees them; that it was short of GOLD reads as short of stock.
-- THE WORDED ANSWERS. When two causes weigh about the same, hr-accrue's death_why verb may ask Claude to put them in two sentences. hr_death_ask claims that
--   one try, hr_death_save keeps the words. One row a death and language, written BEFORE the call and never asked again, so a report is paid for once at
--   most, whoever in the party presses. A player may start 5 a day (UTC). The day's and the month's money caps are 2180's (`death_why`, OFF as shipped).
-- COST: nothing a settle and nothing in the envelope. A press: a handful of indexed reads. A row lives as long as its hunt (the newest 20 a hero).
-- EDGE: hr-accrue, verb death_why (death-why.js). It has no words to give until this file, 2180's switch and the key are there; the button works without it.
-- REVERSIBLE: drop the four functions and hr_death_answers.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 WHAT IT STANDS ON ──
do $$
begin
  if to_regclass('public.hr_ai_features') is null
     or position('''hr_death_ask(uuid,uuid,text)''' in (select prosrc from pg_proc where oid = to_regprocedure('public.hr_assert_grant_hygiene(boolean)'))) = 0 then
    raise exception '2200: apply 2180-claude-spend.sql first (its switch, and the grant detector''s two rows for this file)'; end if;
end $$;

-- ── §1 THE ANSWERS ──
create table if not exists public.hr_death_answers (
  session_id  uuid not null references public.hunt_sessions (id) on delete cascade,
  lang        text not null check (lang in ('en', 'pt-BR', 'pl-PL')),
  user_id     uuid not null references auth.users (id) on delete cascade,
  asked_at    timestamptz not null default now(),
  lines       jsonb check (jsonb_typeof(lines) = 'array' and jsonb_array_length(lines) = 2 and octet_length(lines::text) <= 1400),
  primary key (session_id, lang)
);
create index if not exists hr_death_answers_asked on public.hr_death_answers (user_id, asked_at);
comment on table public.hr_death_answers is '2200-death-why.sql: one worded answer a death and language; the session is the dead hero''s; no lines while it is asked, or when none came. No names: a hero is {0} to {3}, its seat.';
alter table public.hr_death_answers enable row level security;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hr_death_answers', 'user_id', 'fk', 'own', '{}', '{}', 'Who asked why their party lost a hero. Goes with the account by its foreign key.'),
  ('hr_death_answers', 'session_id', 'none', 'no', '{}', '{}', 'Not an account id: the hunt session the death was in. The row goes with that session or with the account that asked.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE FACTS ──
create or replace function public.hr_death_facts_of(p_user uuid, p_session uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_s public.hunt_sessions%rowtype; v_d record; v_seats jsonb;
begin
  -- DEATH-WHY (2200-death-why.sql): the hunt must be this account's; its own death first, else the last one its party had while this hero was there.
  select * into v_s from public.hunt_sessions s where s.id = p_session and s.user_id = p_user;
  if not found then return null; end if;
  select e.session_id, e.at, e.data, o.hunt_id, t.report into v_d
    from public.hunt_sessions o
    join public.hunt_session_events e on e.session_id = o.id and e.type = 'death'
    left join public.hunt_session_tally t on t.session_id = o.id
   where (o.id = v_s.id or o.instance_id = v_s.instance_id) and o.hunt_id = v_s.hunt_id
     and e.at >= v_s.entered_at and e.at <= coalesce(v_s.ended_at, now()) + interval '5 seconds'
   order by (o.id = v_s.id) desc, e.at desc, e.id desc limit 1;
  if not found then return null; end if;
  -- the heroes there at that moment, one a seat; a hero that died reads its Level from its death, a living one its Level now
  select jsonb_agg(jsonb_build_object('seat', q.seat, 'name', q.name, 'died', q.lv_death is not null, 'level', coalesce(q.lv_death, q.lv_now),
                     'report', jsonb_build_object('bar', coalesce(q.report->'bar', '[]'::jsonb), 'fired', coalesce(q.report->'fired', '{}'::jsonb),
                       'gear', q.report->'gear',
                       'waits', case when q.user_id = p_user then coalesce(q.report->'waits', '{}'::jsonb)
                                     else replace(coalesce(q.report->'waits', '{}'::jsonb)::text, '"gold_short"', '"no_stock"')::jsonb end)) order by q.seat)
    into v_seats
    from (select distinct on (coalesce(o.seat, 0)) coalesce(o.seat, 0) as seat, o.user_id, public.hr_character_name(o.user_id, o.slot) as name, t.report,
                 public.hr_char_level(ps.level_xp) as lv_now,
                 (select coalesce((e.data->>'level_from')::int, public.hr_char_level(ps.level_xp)) from public.hunt_session_events e
                   where e.session_id = o.id and e.type = 'death' order by e.at desc, e.id desc limit 1) as lv_death
            from public.hunt_sessions o
            join public.player_state ps on ps.user_id = o.user_id and ps.slot = o.slot
            left join public.hunt_session_tally t on t.session_id = o.id
           where (o.id = v_d.session_id or o.instance_id = v_s.instance_id) and o.hunt_id = v_s.hunt_id
             and o.entered_at <= v_d.at and coalesce(o.ended_at, now()) >= v_d.at - interval '5 seconds'
           order by coalesce(o.seat, 0), (o.id = v_d.session_id) desc, o.entered_at desc) q;
  return jsonb_build_object('session', v_d.session_id, 'hunt', v_d.hunt_id, 'monster', v_d.data->>'monster',
                            'step', v_d.report->'died'->'from', 'seats', coalesce(v_seats, '[]'::jsonb));
end $fn$;

create or replace function public.hr_death_facts(p_session uuid, p_lang text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v jsonb; v_lines jsonb; v_asked boolean;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v := public.hr_death_facts_of(v_uid, p_session);
  if v is null then return jsonb_build_object('ok', false, 'error', 'no_death'); end if;
  select a.lines into v_lines from public.hr_death_answers a where a.session_id = (v->>'session')::uuid and a.lang = p_lang;
  v_asked := found;
  -- `ask`: a worded answer may still be asked for; `lines`: the one kept
  return jsonb_build_object('ok', true, 'facts', v, 'lines', v_lines,
    'ask', not v_asked and coalesce((select f.enabled from public.hr_ai_features f where f.feature = 'death_why'), false));
end $fn$;

-- ── §3 THE ENGINE'S TWO DOORS ──
create or replace function public.hr_death_ask(p_user uuid, p_session uuid, p_lang text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v jsonb; v_lines jsonb;
begin
  if not public.hr_rate_ok(p_user, 'death_why', 10, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(p_user, 'death_why') - 10) > 0 then
      perform public.hr_record_rejection(p_user, 0, 'death_why', 'rate_limited', jsonb_build_object('limit', 10, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(p_user, 'death_why') - 10));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;
  if p_lang is null or p_lang not in ('en', 'pt-BR', 'pl-PL') then return jsonb_build_object('ok', false, 'error', 'bad_lang'); end if;
  if not coalesce((select f.enabled from public.hr_ai_features f where f.feature = 'death_why'), false) then return jsonb_build_object('ok', false, 'error', 'off'); end if;
  v := case when public.hr_admitted(p_user) then public.hr_death_facts_of(p_user, p_session) end;
  if v is null then return jsonb_build_object('ok', false, 'error', 'no_death'); end if;
  -- one player's presses one at a time, so the day's count cannot be passed by two at once
  perform pg_advisory_xact_lock(hashtextextended('hr:death_why:' || p_user::text, 0));
  select a.lines into v_lines from public.hr_death_answers a where a.session_id = (v->>'session')::uuid and a.lang = p_lang;
  if found then return jsonb_build_object('ok', true, 'lines', v_lines); end if;
  if (select count(*) from public.hr_death_answers a where a.user_id = p_user and a.asked_at >= date_trunc('day', now(), 'UTC')) >= 5 then
    return jsonb_build_object('ok', false, 'error', 'limit'); end if;
  insert into public.hr_death_answers (session_id, lang, user_id) values ((v->>'session')::uuid, p_lang, p_user) on conflict do nothing;
  if not found then return jsonb_build_object('ok', true, 'lines', null); end if;   -- a party mate asked in the same moment
  return jsonb_build_object('ok', true, 'facts', v);
end $fn$;

-- The words, once, while the try is young. Answers whether they were kept.
create or replace function public.hr_death_save(p_session uuid, p_lang text, p_lines jsonb)
returns boolean language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) <> 2 or octet_length(p_lines::text) > 1400
     or exists (select 1 from jsonb_array_elements(p_lines) l where jsonb_typeof(l) <> 'string') then return false; end if;
  update public.hr_death_answers a set lines = p_lines
   where a.session_id = p_session and a.lang = p_lang and a.lines is null and a.asked_at > now() - interval '5 minutes';
  return found;
end $fn$;

revoke all on public.hr_death_answers from public, anon, authenticated, service_role;
revoke all on function public.hr_death_facts_of(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.hr_death_facts(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.hr_death_ask(uuid, uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.hr_death_save(uuid, text, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.hr_death_facts(uuid, text) to authenticated;
do $grants$
declare v_role text;
begin
  for v_role in select rolname from pg_roles where rolname in ('hr_engine', 'hr_tick') loop
    execute format('revoke all on public.hr_death_answers from %I', v_role);
    execute format('revoke all on function public.hr_death_facts_of(uuid, uuid) from %I', v_role);
    execute format('revoke all on function public.hr_death_facts(uuid, text) from %I', v_role);
    execute format('revoke all on function public.hr_death_ask(uuid, uuid, text) from %I', v_role);
    execute format('revoke all on function public.hr_death_save(uuid, text, jsonb) from %I', v_role);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    grant execute on function public.hr_death_ask(uuid, uuid, text) to hr_engine;
    grant execute on function public.hr_death_save(uuid, text, jsonb) to hr_engine;
  end if;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_death_facts';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_death_facts', 'p_session uuid, p_lang text', 'authenticated', 'added 2200-death-why: what a death in the caller''s own hunt was made of, for the hunt report''s button; a read, on the hunt gate');

-- ── §4 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) a party's death reads as its members were, each by its seat, and the dead hero's Level is the one it fell from; (b) a mate of another account reads no
-- gold, a stranger reads nothing, a hunt with no death answers so; (c) off asks nothing; one try a death and language, for the whole party; five a player a
-- day; the words are kept once; (d) who may run what.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000022001'; v_o constant uuid := '000000c0-0000-4000-a000-000000022002'; v_x constant uuid := '000000c0-0000-4000-a000-000000022003';
  v jsonb; v_g text; v_inst uuid; v_dead uuid; v_mate uuid; v_none uuid; v_id uuid; v_u1 uuid; r record; i int;
  v_rep constant jsonb := '{"bar":[["r1","fried_shrimp",1]],"fired":{"r1":3},"waits":{"r1":{"gold_short":4}},"gear":{"w":1,"a":4,"n":4},"died":{"at":1,"from":31}}';
begin
  begin
    foreach v_u1 in array array[v_u, v_o, v_x] loop
      insert into auth.users (id) values (v_u1) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u1, 'Probe Why ' || right(v_u1::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u1, 'death-why probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u1::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'death-why: hr_create_character refused: %', v; end if;
    end loop;
    select g.hunt_id into v_g from public.hr_hunt_grounds g join public.hr_hunts h using (hunt_id) order by h.band_min, g.hunt_id limit 1;
    v_inst := gen_random_uuid();
    insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_inst, v_g, 'party', now(), now());
    for r in select * from (values (v_u, 0, 'died'), (v_o, 1, 'left')) t(u, seat, why) loop
      insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, seat, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason)
        select r.u, 0, v_g, v_inst, r.seat, t.at, t.at, t.at, t.at, now() - interval '1 hour', r.why from (select now() - interval '2 hours' as at) t returning id into v_id;
      insert into public.hunt_session_tally (session_id, user_id, slot, report) values (v_id, r.u, 0, v_rep) on conflict (session_id) do update set report = excluded.report;
      if r.seat = 0 then v_dead := v_id; else v_mate := v_id; end if;
    end loop;
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      values (v_dead, v_u, 0, 'death', now() - interval '1 hour', '{"monster":"probe_rat","level_from":7,"level_to":6}');
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason)
      select v_u, 0, v_g, t.at, t.at, t.at, t.at, now() - interval '3 hours', 'left' from (select now() - interval '4 hours' as at) t returning id into v_none;

    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_death_facts(v_dead, 'en');
    if v->'ok' <> 'true' or v#>>'{facts,monster}' <> 'probe_rat' or v#>>'{facts,step}' <> '31' or jsonb_array_length(v#>'{facts,seats}') <> 2
       or v#>>'{facts,seats,0,level}' <> '7' or v#>>'{facts,seats,0,died}' <> 'true' or v#>>'{facts,seats,1,died}' <> 'false'
       or v#>>'{facts,seats,0,report,waits,r1,gold_short}' <> '4' then raise exception 'death-why §4(a): the read says %', v; end if;
    if v#>>'{facts,seats,1,report,waits,r1,no_stock}' <> '4' or (v#>'{facts,seats,1}')::text like '%gold%' or v::text like '%' || v_o::text || '%' then
      raise exception 'death-why §4(b): a mate of another account reads %', v; end if;
    if v->'ask' <> 'false' then raise exception 'death-why §4(c): shipped on'; end if;
    if public.hr_death_facts(v_none, 'en')->>'error' <> 'no_death' then raise exception 'death-why §4(b): a hunt with no death was answered'; end if;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    if public.hr_death_facts(v_mate, 'en')#>>'{facts,session}' <> v_dead::text then raise exception 'death-why §4(a): the mate''s report does not find the death'; end if;
    perform set_config('request.jwt.claim.sub', v_x::text, true);
    if public.hr_death_facts(v_dead, 'en')->>'error' <> 'no_death' then raise exception 'death-why §4(b): a stranger reads the hunt'; end if;

    if public.hr_death_ask(v_u, v_dead, 'en')->>'error' <> 'off' or exists (select 1 from public.hr_death_answers) then raise exception 'death-why §4(c): off, and asked'; end if;
    update public.hr_ai_features set enabled = true where feature = 'death_why';
    if public.hr_death_ask(v_x, v_dead, 'en')->>'error' <> 'no_death' or public.hr_death_ask(v_u, v_dead, 'xx')->>'error' <> 'bad_lang' then raise exception 'death-why §4(c): a stranger or an unknown language asks'; end if;
    v := public.hr_death_ask(v_u, v_dead, 'en');
    if not v ? 'facts' then raise exception 'death-why §4(c): the first ask says %', v; end if;
    v := public.hr_death_ask(v_o, v_mate, 'en');
    if v ? 'facts' or v->'ok' <> 'true' then raise exception 'death-why §4(c): one death was asked twice: %', v; end if;
    if public.hr_death_save(v_dead, 'en', '["one"]') or not public.hr_death_save(v_dead, 'en', '["One.", "Two."]') or public.hr_death_save(v_dead, 'en', '["Three.", "Four."]') then
      raise exception 'death-why §4(c): the words were not kept once'; end if;
    if public.hr_death_ask(v_o, v_mate, 'en')->'lines' is distinct from '["One.", "Two."]'::jsonb then raise exception 'death-why §4(c): the kept words are not answered'; end if;
    for i in 1 .. 4 loop
      insert into public.hr_death_answers (session_id, lang, user_id)
        select x.id, x.lang, v_u from (values (v_none, 'en'), (v_none, 'pt-BR'), (v_none, 'pl-PL'), (v_mate, 'en')) x(id, lang) offset i - 1 limit 1;
    end loop;
    if public.hr_death_ask(v_u, v_dead, 'pt-BR')->>'error' is distinct from 'limit' then raise exception 'death-why §4(c): a sixth ask in a day went'; end if;
    raise exception using errcode = 'HR220', message = 'death-why self-check complete - rolling back';
  exception when sqlstate 'HR220' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if public.hr_death_facts(gen_random_uuid(), 'en')->>'error' is distinct from 'not_signed_in' then raise exception 'death-why §4(d): a signed-out caller was answered'; end if;
  if exists (select 1 from auth.users where id in (v_u, v_o, v_x)) then raise exception 'death-why: a probe account leaked'; end if;
  for r in select p.role, f.fn, (f.fn like '%facts(%' and p.role = 'authenticated') or (f.fn ~ 'ask|save' and p.role = 'hr_engine') as may
             from (values ('anon'), ('authenticated'), ('service_role'), ('hr_engine'), ('hr_tick')) p(role)
             join pg_roles on rolname = p.role
             cross join (values ('public.hr_death_facts_of(uuid,uuid)'), ('public.hr_death_facts(uuid,text)'), ('public.hr_death_ask(uuid,uuid,text)'), ('public.hr_death_save(uuid,text,jsonb)')) f(fn) loop
    if has_function_privilege(r.role, r.fn, 'execute') is distinct from r.may then raise exception 'death-why §4(d): % on % is not %', r.role, r.fn, r.may; end if;
    if has_table_privilege(r.role, 'public.hr_death_answers', 'select') then raise exception 'death-why §4(d): % reads the answers', r.role; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'death-why: a death reads as its party was, one try a death, five a player a day, off as shipped; all green';
end $chk$;
