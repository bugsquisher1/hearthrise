-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3695-clan-boss-who-fought.sql — A CLAN BOSS FIGHT PAYS WHAT FOUGHT, AND HIS HEALTH FITS THE CLAN THAT CALLED HIM
--
-- STATUS: supabase/migration-notes/3695-clan-boss-who-fought.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name: after 2962 and 3694 (the images it splices).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. A member's row held the most heroes and the highest Level it ever came in with, and the caches, the Spoils and his Health read those. Now a member counts
--   the heroes and the Level it really fought with, over all its time, and his Health never sits under the largest party in his room now. And the first party of
--   the week could empty him alone, so the rest of a big clan came to nothing: he now has the Health of a clan from the Call.
--
-- hr_clan_boss_fighters.hero_ms, level_ms   heroes and Level, each times the milliseconds fought with them (hr_clan_boss_credit)
-- hr_clan_boss_mean                          their mean, at least 1 and at most what the row says; a row with neither reads as it did
-- hr_clan_boss_lay, _collect, _view          read the mean for a member's heroes and Level; a cache's journal row names the Level it was paid at
-- hr_clan_boss_fights.roster                 the members beside the caller with a hero of his Level that hunted in the last 7 days, counted at the Call
-- hr_clan_boss_rule.roster_each              the Health each of them adds at the least, in thousandths of a hero (src/data/clan-boss.js rosterEach). A lone member: none.
--                                            One full party can still fell him inside its eight hours for a clan of eleven
-- hr_clan_boss_tick                          his Health by both; the 14-day clean-up of names runs with no fight open and takes a piece's winner too
--
-- EXPLOIT SURFACE: no new verb, grant or client value: the columns are written by the settle's own credit and by the Call. All bodies pinned.
-- COST: two sums on a row already written; one indexed count a Call. LOCKS: the four small tables, no fight open. EDGE: none.
-- REVERSIBLE: put the old lines back (§2 holds both); the columns can stay.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE COLUMNS AND THE MEAN ──
do $mig$
begin
  if to_regprocedure('public.hr_clan_boss_mean(bigint,bigint,integer)') is null
     and exists (select 1 from public.hr_clan_boss_fights f where f.claims_end is null and f.closed_at is null) then raise exception 'PRECONDITION: a Clan Boss fight is open; apply this once its Spoils are laid'; end if;
end $mig$;
alter table public.hr_clan_boss_fighters add column if not exists hero_ms bigint not null default 0 check (hero_ms >= 0), add column if not exists level_ms bigint not null default 0 check (level_ms >= 0);
alter table public.hr_clan_boss_fights add column if not exists roster int not null default 0 check (roster >= 0);
alter table public.hr_clan_boss_rule add column if not exists roster_each int not null default 1000 check (roster_each >= 0);
update public.hr_clan_boss_rule set roster_each = 1000 where id and roster_each <> 1000;
comment on column public.hr_clan_boss_fighters.hero_ms is '3695-clan-boss-who-fought.sql: the heroes in his room, times the milliseconds fought with them.';
comment on column public.hr_clan_boss_fighters.level_ms is '3695-clan-boss-who-fought.sql: the party''s highest Level, times the milliseconds fought at it.';
comment on column public.hr_clan_boss_fights.roster is '3695-clan-boss-who-fought.sql: the clan''s other members who hunted in the 7 days before the Call.';
create or replace function public.hr_clan_boss_mean(p_sum bigint, p_ms bigint, p_most int)
returns int language sql immutable set search_path = public, pg_catalog as $fn$
  -- WHO-FOUGHT (3695-clan-boss-who-fought.sql)
  select case when p_sum > 0 and p_ms > 0 then greatest(1, least(p_most, round(p_sum::numeric / p_ms)::int)) else p_most end;
$fn$;
revoke all on function public.hr_clan_boss_mean(bigint, bigint, int) from public, anon, authenticated, service_role;

-- ── §2 THE SPLICES, md5 pinned before and after ──
do $mig$
declare f record; v_def text; v_md5 text; i int;
begin
  for f in select * from (values
    ('public.hr_clan_boss_call(integer,uuid)', '0481189ecdcd58536e7db87dd4ea297f', 'cee4fd07e693ff5355147b2d38962f90', array[
      $o$(clan_id, week, ends) values (m.clan_id, public.hr_clan_week_start(now()), now() + make_interval(hours => r.hours))$o$],
     array[
      $n$(clan_id, week, ends, roster) values (m.clan_id, public.hr_clan_week_start(now()), now() + make_interval(hours => r.hours),
      -- WHO-FOUGHT (3695-clan-boss-who-fought.sql): the clan he is called for, its members of his Level who hunted this week, beside the first
      (select greatest(0, count(*) - 1) from public.clan_members q where q.clan_id = m.clan_id and exists (select 1 from public.hunt_sessions h
        where h.user_id = q.user_id and coalesce(h.ended_at, now()) > now() - interval '7 days' and public.hr_level_of(h.user_id, h.slot) >= r.min_level)))$n$]),
    ('public.hr_clan_boss_credit(text,integer,timestamptz,timestamptz,jsonb)', '661c673be719a336cef927c997ef811d', '4b5997470ee424cc132db4526dec4259', array[
      $o$fight_ms = h.fight_ms + v_left, counted_to = v_to, falls = h.falls + (v_m.falls * v_left / v_ms)::int, last_at$o$,
      $o$fight_ms = h.fight_ms + v_left, counted_to = v_to, falls = h.falls + (v_m.falls * v_left / v_ms)::int, countered$o$],
     array[
      $n$fight_ms = h.fight_ms + v_left, hero_ms = h.hero_ms + v_m.n * v_left, level_ms = h.level_ms + v_m.lv * v_left, counted_to = v_to, falls = h.falls + (v_m.falls * v_left / v_ms)::int, last_at$n$,
      $n$-- WHO-FOUGHT (3695-clan-boss-who-fought.sql): the heroes and the Level each moment was fought with
           fight_ms = h.fight_ms + v_left, hero_ms = h.hero_ms + v_m.n * v_left, level_ms = h.level_ms + v_m.lv * v_left, counted_to = v_to, falls = h.falls + (v_m.falls * v_left / v_ms)::int, countered$n$]),
    ('public.hr_clan_boss_lay(uuid,bigint)', '9ba6096028b6ca69717c5af8372d8b6a', '67aae9da3409f9c6b0684d027850ae09', array[
      $o$q.heroes >= w.k$o$,
      $o$array_agg(q.level order by$o$],
     array[
      $n$public.hr_clan_boss_mean(q.hero_ms, q.fight_ms, q.heroes) >= w.k$n$,
      $n$array_agg(public.hr_clan_boss_mean(q.level_ms, q.fight_ms, q.level) order by$n$]),
    ('public.hr_clan_boss_collect(integer,uuid)', '0b3ede47de7bffeec14c1476690378f6', '4384e95a171b96a57aa9b38f2614a98a', array[
      $o$public.hr_clan_boss_cache(x.level)$o$,
      $o$'falls', x.falls))$o$],
     array[
      $n$public.hr_clan_boss_cache(public.hr_clan_boss_mean(x.level_ms, x.fight_ms, x.level))$n$,
      $n$'falls', x.falls, 'level', public.hr_clan_boss_mean(x.level_ms, x.fight_ms, x.level)))$n$]),
    ('public.hr_clan_boss_view(uuid,integer)', 'bf00aa56e3fd2d9bc97cfd2454224941', '99f43c4455c825ed82c12ec77a4892c0', array[
      $o$public.hr_clan_boss_cache(q.level)$o$],
     array[
      $n$public.hr_clan_boss_cache(public.hr_clan_boss_mean(q.level_ms, q.fight_ms, q.level))$n$]),
    ('public.hr_clan_boss_tick()', 'f3a3fd917ffbeb3e3d99c52d332763d8', '0321717fadcb7a8e80201d5f506a2e4e', array[
      $o$  -- the names on a fight nobody is shown any more (the section's 14 days) go, so a deleted account's name does not stay on it
  update public.hr_clan_boss_fights q set board = '[]'::jsonb, broken = '[]'::jsonb where q.closed_at < now() - interval '14 days' and (q.board <> '[]'::jsonb or q.broken <> '[]'::jsonb);
$o$,
      $o$  -- nothing to do is no fight open$o$,
      $o$coalesce(r.party_weight[max(x.heroes) filter (where x.fight_ms > 0)], 0))$o$],
     array[
      $n$$n$,
      $n$  -- the names on a fight nobody is shown any more (the section's 14 days) go, so a deleted account's name does not stay on it
  update public.hr_clan_boss_fights q set board = '[]'::jsonb, broken = '[]'::jsonb where q.closed_at < now() - interval '14 days' and (q.board <> '[]'::jsonb or q.broken <> '[]'::jsonb);
  update public.hr_clan_boss_spoils w set winner_name = '' from public.hr_clan_boss_fights q where q.id = w.fight_id and q.closed_at < now() - interval '14 days' and w.winner_name <> '';
  -- nothing to do is no fight open$n$,
      $n$
           -- WHO-FOUGHT (3695-clan-boss-who-fought.sql): never under the largest party in his room now, or the clan that called him
           coalesce(r.party_weight[(select max(least(r.party_full, c.n)) from (select count(*)::int as n from public.hunt_sessions h
             join public.hr_clan_boss_fighters y on y.user_id = h.user_id and y.fight_id = f.id and y.fight_ms > 0 where h.hunt_id = r.hunt_id and h.ended_at is null group by h.user_id) c)], 0), f.roster * r.roster_each)$n$])) q(sig, pre, post, was, now) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 = f.post;   -- a second apply changes nothing
    if v_md5 <> f.pre then raise exception 'WHO-FOUGHT: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for i in 1..array_length(f.was, 1) loop
      if (length(v_def) - length(replace(v_def, f.was[i], ''))) <> length(f.was[i]) then raise exception 'WHO-FOUGHT: % does not hold line % exactly once', f.sig, i; end if;
      v_def := replace(v_def, f.was[i], f.now[i]);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 <> f.post then raise exception 'WHO-FOUGHT: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- (a) the mean: what was fought, never over the row's most, the row's own with nothing counted; (b) an hour with one hero counts one hero at its own Level, whatever
-- the row came in with, and leaves no piece four heroes would; (c) three more members of the clan are three heroes of Health at the least; (d) no client role
-- executes the mean.
do $chk$
declare r public.hr_clan_boss_rule%rowtype; v_f uuid := '00000000-0000-4000-8000-000000369500'; v_c uuid := '00000000-0000-4000-8000-000000369599'; v_u uuid[] := '{}'; v_id uuid; x record; v_n bigint; i int; v_from timestamptz := now() + interval '1 minute';
begin
  if has_function_privilege('anon', 'public.hr_clan_boss_mean(bigint,bigint,integer)', 'execute') or has_function_privilege('authenticated', 'public.hr_clan_boss_mean(bigint,bigint,integer)', 'execute') then
    raise exception 'who-fought §4(d): a client role executes the mean'; end if;
  if public.hr_clan_boss_mean(0, 0, 4) <> 4 or public.hr_clan_boss_mean(7200000, 3600000, 4) <> 2 or public.hr_clan_boss_mean(36000000, 3600000, 4) <> 4 or public.hr_clan_boss_mean(1, 3600000, 4) <> 1 then
    raise exception 'who-fought §4(a): the mean is wrong'; end if;
  select * into r from public.hr_clan_boss_rule q where q.id;
  begin
    for i in 1..3 loop
      v_id := ('00000000-0000-4000-8000-0000003695' || lpad(i::text, 2, '0'))::uuid; v_u := v_u || v_id;
      insert into auth.users (id) values (v_id) on conflict (id) do nothing;
    end loop;
    insert into public.clans (id, name, created_by) values (v_c, 'Fought Probe', v_u[1]);
    insert into public.hr_clan_boss_fights (id, clan_id, week, ends, roster) values (v_f, v_c, now(), now() + interval '60 hours', 3);
    insert into public.hr_clan_boss_fighters (fight_id, user_id, week, slot, level, heroes, weight) select v_f, u, now(), 0, 104, 4, 0 from unnest(v_u) u;
    perform public.hr_clan_boss_credit(null, public.hr_clan_boss_called(45), v_from, v_from + interval '1 hour',
      jsonb_build_array(jsonb_build_object('user', v_u[1], 'slot', 0, 'delta', jsonb_build_object('journal', jsonb_build_object('meta', jsonb_build_object('kills', 9))))));
    select q.*, public.hr_clan_boss_mean(q.hero_ms, q.fight_ms, q.heroes) as n, public.hr_clan_boss_mean(q.level_ms, q.fight_ms, q.level) as lv into x from public.hr_clan_boss_fighters q where q.fight_id = v_f and q.user_id = v_u[1];
    if x.n <> 1 or x.lv is distinct from greatest(1, public.hr_level_of(v_u[1], 0)) then raise exception 'who-fought §4(b): an hour with one hero counts % heroes at Level %', x.n, x.lv; end if;
    /* a full party beside it, and points past his Health for every hero still owed: five heroes leave no piece, eight would */
    update public.hr_clan_boss_fighters q set may_claim = q.user_id <> v_u[3], weight = case when q.user_id = v_u[2] then 4000 else q.weight end, late_milli = 1000000000 where q.fight_id = v_f;
    if public.hr_clan_boss_lay(v_f, 0) <> 0 then raise exception 'who-fought §4(b): three heroes who never fought count for a piece'; end if;
    update public.hr_clan_boss_fighters q set hero_ms = 0, level_ms = 0 where q.fight_id = v_f;
    if public.hr_clan_boss_lay(v_f, 0) <> 1 then raise exception 'who-fought §4(b): CONTROL: eight heroes left no piece'; end if;
    update public.hr_clan_boss_fighters q set weight = 0, milli = 0, late_milli = 0, may_claim = false where q.fight_id = v_f;
    update public.hr_feature_switches q set scope = 'everyone' where q.switch_id = r.switch_id;
    perform public.hr_clan_boss_tick();
    select q.size into v_n from public.hr_clan_boss_fights q where q.id = v_f;
    if v_n is distinct from 3 * r.roster_each * r.hours_each * r.hour_points / (1000 * r.party_full) then raise exception 'who-fought §4(c): three more members left his Health at %', v_n; end if;
    raise exception 'WHO-FOUGHT-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'WHO-FOUGHT-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
