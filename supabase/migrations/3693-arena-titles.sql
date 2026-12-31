-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3693-arena-titles.sql — THE ARENA: THREE TITLES EARNED BY A RATING (claude/project-thread-crjd7v, 2026-12-31).
--
-- STATUS: supabase/migration-notes/3693-arena-titles.sql.json (STAGED until the Coordinator applies it). One transaction by the apply tool;
-- never begin/commit here. Ends with its §4 self-check.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-480. A ranked surface that now gives a title.
--
-- ── WHY ─────────────────────────────────────────────────────────────────────
-- A ranked fight changed a number and nothing else: once a player had seen the Arena there was nothing to come back for.
--
-- ── WHAT ────────────────────────────────────────────────────────────────────
-- §1 hr_arena_titles: three titles and the rating each takes. Their words are three rows of hr_titles from order 10020 up, which no catalogue refill touches.
-- §2 hr_arena_ranked_put (3201's body): a WON ranked fight that leaves the account at a title's rating gives it to the four heroes that fought, for good, and says
--    the highest new one. The house parties it accepts go up to 1500 (three stronger ones, src/data/arena.js).
-- §3 hr_arena_ranked (3201's body) also answers the three titles, their ratings and whether the caller holds each.
--
-- ── WHAT A PLAYER CAN REACH ─────────────────────────────────────────────────
-- A title beside a hero's name: no gold, item, XP or power. The rating is the server's, moved only by a fight the engine judged, ten a day. The heroes are the
-- slots hr_arena_people already proved are the caller's own. Never bought: hr_titles counts a monster that does not exist. No new door, grant or client value.
-- REVERSIBLE: re-run 3201's two bodies; the titles given stay, or go with the three hr_titles rows and hr_arena_titles.
-- COST: at most twelve rows once in an account's life; three rows more a board read.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 ──
do $$
declare r record;
begin
  if to_regprocedure('public.hr_arena_ranked_put(uuid,jsonb,jsonb,jsonb,uuid)') is null or to_regclass('public.player_titles') is null then raise exception '3693 PRECONDITION: 3201-arena-ladder.sql and 2027-02-28-titles.sql first'; end if;
  if position('ord < 10000' in (select coalesce(obj_description('public.hr_titles'::regclass), ''))) = 0 then raise exception '3693 PRECONDITION: 3280-boss-trial-titles-catalogue.generated.sql first (a refill that keeps these titles)'; end if;
  -- both bodies are 3201's word for word, or this file's own from an earlier apply
  for r in select * from (values ('public.hr_arena_ranked_put(uuid,jsonb,jsonb,jsonb,uuid)', '44bf50722659c99124c529fff9f58886'), ('public.hr_arena_ranked()', '95157a11e7743d075e75dbb3062e1cfb')) v(fn, was) loop
    if (select md5(p.prosrc) <> r.was and position('3693-arena-titles.sql' in p.prosrc) = 0 from pg_proc p where p.oid = r.fn::regprocedure) then
      raise exception '3693 PRECONDITION: % is not the body this file was written from: carry the newer one in', r.fn; end if;
  end loop;
end $$;

-- ── §1 THE TITLES ───────────────────────────────────────────────────────────
insert into public.hr_titles (title_id, words, price, kills, monsters, ord, slayer) values
  ('arena_sand', 'the Sand-Scarred', 0, 1, array['arena_rating']::text[], 10020, true),
  ('arena_crowd', 'the Crowd''s Choice', 0, 1, array['arena_rating']::text[], 10021, true),
  ('arena_last', 'the Last Standing', 0, 1, array['arena_rating']::text[], 10022, true)
  on conflict (title_id) do update set words = excluded.words, price = excluded.price, kills = excluded.kills, monsters = excluded.monsters, ord = excluded.ord, slayer = excluded.slayer;
create table if not exists public.hr_arena_titles (
  title_id text primary key references public.hr_titles (title_id) on delete cascade,
  rating   integer not null unique check (rating between 1001 and 3000)
);
insert into public.hr_arena_titles (title_id, rating) values ('arena_sand', 1100), ('arena_crowd', 1250), ('arena_last', 1400)
  on conflict (title_id) do update set rating = excluded.rating;
alter table public.hr_arena_titles enable row level security;
revoke all on public.hr_arena_titles from public, anon, authenticated, service_role;
do $$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on public.hr_arena_titles from %I', v_role); end if;
  end loop;
end $$;
comment on table public.hr_arena_titles is '3693-arena-titles.sql: the rating each arena title takes. Server-only.';

-- ── §2 A WIN THAT REACHES ONE GIVES IT: 3201-arena-ladder.sql's body ──
create or replace function public.hr_arena_ranked_put(p_user uuid, p_party jsonb, p_fight jsonb, p_foe jsonb, p_idem uuid)
returns jsonb language plpgsql volatile set search_path = public, pg_catalog as $fn$
declare
  c_day constant int := 10; c_step constant int := 32; c_foe_step constant int := 8; c_again constant int := 3;
  v_season text := public.hr_arena_season(); v_today date := (now() at time zone 'utc')::date; v_mine public.arena_ranks; v_other public.arena_ranks;
  v_win text := p_fight->>'winner'; v_score numeric; v_expect numeric; v_met int; v_now int; v_foe_now int; v_result text; v_title text;
begin
  -- ARENA LADDER (3201-arena-ladder.sql): Elo, on the ratings held here
  if p_foe->>'foe' is not null then
    select * into v_other from public.arena_ranks a where a.id = (p_foe->>'foe')::uuid and a.season = v_season and a.user_id <> p_user for update;
    -- asked again here: presses sent together were all matched before any was judged
    if v_other.id is null or exists (select 1 from (select g.foe_id from public.arena_rank_log g where g.user_id = p_user order by g.id desc limit c_again) l where l.foe_id = v_other.user_id) then
      return jsonb_build_object('ok', false, 'error', 'no_opponent'); end if;
    v_met := coalesce(v_other.guard, v_other.rating);
  elsif p_foe->>'house' is not null and (p_foe->>'rating')::int between 0 and 1500 then v_met := (p_foe->>'rating')::int;
  else return jsonb_build_object('ok', false, 'error', 'no_opponent'); end if;
  insert into public.arena_ranks (season, user_id, rating, day, heroes, after) values (v_season, p_user, public.hr_arena_start_rating(p_user), v_today, p_party->'heroes', p_party->>'after')
    on conflict (season, user_id) do nothing;
  select * into v_mine from public.arena_ranks a where a.season = v_season and a.user_id = p_user for update;
  if v_mine.day = v_today and v_mine.fights >= c_day then return jsonb_build_object('ok', false, 'error', 'arena_day'); end if;
  v_score := case when v_win = '0' then 1 when v_win = '1' then 0 when v_win is null then 0.5 end;
  if v_score is null then raise exception 'arena: a ranked fight won by %', v_win; end if;
  v_result := case v_score when 1 then 'won' when 0 then 'lost' else 'drawn' end;
  v_expect := 1 / (1 + power(10::numeric, (v_met - v_mine.rating) / 400.0));
  v_now := greatest(0, v_mine.rating + round(c_step * (v_score - v_expect))::int);
  v_foe_now := case when v_other.id is null then v_met else greatest(0, v_other.rating - round(c_foe_step * (v_score - v_expect))::int) end;
  update public.arena_ranks a set rating = v_now, won = a.won + (v_result = 'won')::int, lost = a.lost + (v_result = 'lost')::int, drawn = a.drawn + (v_result = 'drawn')::int,
      fights = case when a.day = v_today then a.fights else 0 end + 1, day = v_today, heroes = p_party->'heroes', after = p_party->>'after', fought_at = now()
    where a.season = v_season and a.user_id = p_user;
  if v_other.id is not null then
    update public.arena_ranks a set rating = v_foe_now, guard = greatest(0, v_met - round(c_step * (v_score - v_expect))::int), held = a.held + (v_result = 'lost')::int, beaten = a.beaten + (v_result = 'won')::int where a.id = v_other.id; end if;
  insert into public.arena_rank_log (season, user_id, foe_id, house, result, seed, was, now_at, foe_was, foe_now, foe_guard, heroes, foe_heroes, idem)
    values (v_season, p_user, v_other.user_id, case when v_other.id is null then p_foe->>'house' end, v_result, p_fight->>'seed', v_mine.rating, v_now, coalesce(v_other.rating, v_met), v_foe_now, v_met, p_fight#>'{parties,0,heroes}', p_fight#>'{parties,1,heroes}', p_idem);
  delete from public.arena_rank_log g where g.id in (select x.id from public.arena_rank_log x where x.at < now() - interval '90 days' order by x.at limit 50);
  -- ARENA TITLES (3693-arena-titles.sql): the rating it left with earns every title up to it, for the four that fought; the highest new one is told
  with given as (
    insert into public.player_titles (user_id, slot, title_id, paid)
      select p_user, (h->>'slot')::int, t.title_id, 0 from public.hr_arena_titles t, jsonb_array_elements(p_party->'heroes') h where v_score = 1 and t.rating <= v_now
      on conflict do nothing returning title_id)
  select w.words into v_title from given g join public.hr_arena_titles t using (title_id) join public.hr_titles w using (title_id) order by t.rating desc limit 1;
  return jsonb_build_object('ok', true, 'was', v_mine.rating, 'now', v_now, 'foe', v_met) || case when v_title is null then '{}'::jsonb else jsonb_build_object('title', v_title) end;
end $fn$;

-- ── §3 THE PLAYER'S READ: 3201-arena-ladder.sql's body ──
create or replace function public.hr_arena_ranked()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare c_day constant int := 10; c_top constant int := 50; v_uid uuid := auth.uid(); v_season text := public.hr_arena_season(); v_me jsonb; v_top jsonb; a public.arena_ranks;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('hunt_read') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- ARENA LADDER (3201-arena-ladder.sql): the caller's rating and rank, and the fifty highest. No account is named.
  if not public.hr_feature_on('arena', v_uid) then return jsonb_build_object('ok', false, 'error', 'feature_off'); end if;
  select * into a from public.arena_ranks x where x.season = v_season and x.user_id = v_uid;
  v_me := jsonb_build_object('rating', coalesce(a.rating, public.hr_arena_start_rating(v_uid)), 'won', coalesce(a.won, 0), 'lost', coalesce(a.lost, 0), 'drawn', coalesce(a.drawn, 0),
    'held', coalesce(a.held, 0), 'beaten', coalesce(a.beaten, 0), 'left', c_day - case when a.day = (now() at time zone 'utc')::date then a.fights else 0 end,
    'rank', case when a.id is not null then 1 + (select count(*) from public.arena_ranks x where x.season = v_season and (x.rating > a.rating or (x.rating = a.rating and x.fought_at < a.fought_at))
      and not exists (select 1 from public.hr_lb_hidden h where h.user_id = x.user_id and h.slot is null)) end);
  select coalesce(jsonb_agg(jsonb_build_object('rank', z.n, 'name', public.hr_arena_name(z.user_id, (z.heroes#>>'{0,slot}')::int), 'weapons', (select jsonb_agg(h.v->'weapon' order by h.i) from jsonb_array_elements(z.heroes) with ordinality h(v, i)),
      'rating', z.rating, 'won', z.won, 'lost', z.lost, 'mine', z.user_id = v_uid) order by z.n), '[]'::jsonb) into v_top
    from (select x.*, row_number() over (order by x.rating desc, x.fought_at) as n from public.arena_ranks x where x.season = v_season
            and not exists (select 1 from public.hr_lb_hidden h where h.user_id = x.user_id and h.slot is null) order by x.rating desc, x.fought_at limit c_top) z;
  return jsonb_build_object('ok', true, 'season', v_season, 'ends', round(extract(epoch from (date_trunc('month', now() at time zone 'utc') + interval '1 month') at time zone 'utc') * 1000)::bigint, 'me', v_me, 'top', v_top,
    -- ARENA TITLES (3693-arena-titles.sql): each title, the rating it takes and whether a hero of the caller's holds it
    'titles', (select jsonb_agg(jsonb_build_object('words', w.words, 'rating', t.rating, 'held', exists (select 1 from public.player_titles p where p.user_id = v_uid and p.title_id = t.title_id)) order by t.rating)
      from public.hr_arena_titles t join public.hr_titles w using (title_id)));
end $fn$;

-- both keep 3201's grants, said again so this file stands on its own
revoke all on function public.hr_arena_ranked_put(uuid, jsonb, jsonb, jsonb, uuid) from public, anon, authenticated, service_role;
revoke all on function public.hr_arena_ranked() from public, anon, authenticated, service_role;
grant execute on function public.hr_arena_ranked() to authenticated;

-- ── §4 SELF-CHECK (every probe row rolls back) ──────────────────────────────
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000369301';
  c_party constant jsonb := '{"after":"nearest","heroes":[{"slot":0,"weapon":"shield","target":"leader"},{"slot":1,"weapon":"club","target":"leader"},{"slot":2,"weapon":"ranged","target":"leader"},{"slot":3,"weapon":"restoration","target":"leader"}]}';
  v jsonb; v_role text; v_n int;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(v_role, 'public.hr_arena_titles', 'select,insert,update,delete') or has_function_privilege(v_role, 'public.hr_arena_ranked_put(uuid,jsonb,jsonb,jsonb,uuid)', 'execute') then raise exception '3693 (a): % reaches the titles', v_role; end if;
  end loop;
  if has_function_privilege('anon', 'public.hr_arena_ranked()', 'execute') or not has_function_privilege('authenticated', 'public.hr_arena_ranked()', 'execute') then raise exception '3693 (a): the read''s grants moved'; end if;
  begin
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, '3693 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '3693 harness: hr_create_character refused: %', v - 'envelope'; end if;
    insert into public.player_state (user_id, slot) select v_u, s from generate_series(1, 3) s on conflict do nothing;
    update public.hr_feature_switches set scope = 'accounts', accounts = array[v_u] where switch_id = 'arena';
    -- (b) below the rating a win gives nothing
    v := public.hr_arena_put(v_u, c_party, '{"mode":"ranked","seed":"a","winner":0,"ranked":{"house":"weighhouse","rating":1000}}');
    if v->'ok' <> 'true' or v->'ranked' ? 'title' or exists (select 1 from public.player_titles p where p.user_id = v_u) then raise exception '3693 (b): a first win says %', left(v::text, 300); end if;
    -- (c) a loss that leaves it above gives nothing; the win does, to the four, once
    update public.arena_ranks x set rating = 1250 where x.user_id = v_u;
    v := public.hr_arena_put(v_u, c_party, '{"mode":"ranked","seed":"b","winner":1,"ranked":{"house":"weighhouse","rating":1500}}');
    if v->'ok' <> 'true' or exists (select 1 from public.player_titles p where p.user_id = v_u) then raise exception '3693 (c): a loss gave a title: %', left(v::text, 300); end if;
    v := public.hr_arena_put(v_u, c_party, '{"mode":"ranked","seed":"c","winner":0,"ranked":{"house":"weighhouse","rating":1500}}');
    select count(*) into v_n from public.player_titles p where p.user_id = v_u;
    if v#>>'{ranked,title}' is distinct from 'the Crowd''s Choice' or v_n <> 8 then raise exception '3693 (c): the win says % and gave % rows', left(v::text, 300), v_n; end if;
    v := public.hr_arena_put(v_u, c_party, '{"mode":"ranked","seed":"d","winner":0,"ranked":{"house":"weighhouse","rating":1000}}');
    if v->'ranked' ? 'title' or (select count(*) from public.player_titles p where p.user_id = v_u) <> 8 then raise exception '3693 (c): a title was given twice: %', left(v::text, 300); end if;
    -- (d) the read
    v := public.hr_arena_ranked();
    if (select string_agg((x->>'rating') || (x->>'held'), ' ' order by (x->>'rating')::int) from jsonb_array_elements(v->'titles') x) is distinct from '1100true 1250true 1400false' then raise exception '3693 (d): the read says %', left((v->'titles')::text, 300); end if;
    -- (e) no house party above 1500
    if public.hr_arena_put(v_u, c_party, '{"mode":"ranked","seed":"e","winner":0,"ranked":{"house":"weighhouse","rating":1501}}')->>'error' is distinct from 'no_opponent' then raise exception '3693 (e): a house party of 1501'; end if;
    raise exception 'ARENA-TITLES-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'ARENA-TITLES-PROBE-ROLLBACK' then raise; end if;
  end;
  raise notice '3693: a title is given for a won fight at its rating, once, to the four that fought; all green';
end $chk$;
