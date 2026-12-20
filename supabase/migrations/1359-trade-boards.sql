-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1359-trade-boards.sql — THE GATHERING AND CRAFTING BOARDS
--   (lane/trade-boards, 2026-12-19; Tyler the same day: "no high scores for gathering/crafting?").
--
-- STATUS: supabase/migration-notes/1359-trade-boards.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). Applied as ONE transaction by the apply tool; never begin/commit here.
--   Ends with its §4 self-check. EDGE: none. CLIENT: the boards' rows in src/data/honor-roll.js go live after this applies.
--
-- WHY. 1079-one-town-work-cut.sql took the old trade skills off the boards: a trade's Level is the account's now (company_trade_xp), and
--   the boards had no branch for it. So nothing ranked a gatherer or a crafter.
-- WHAT. Ten boards of ACCOUNTS, one row each, as Gold Given is (2027-02-27-gold-given.sql):
--   'trade:<id>'    the account's XP in one trade, its Level hr_trade_level's
--   'trade_total'   its trade Levels added together, an untrained trade at Level 1; an account with no trade XP holds no place
--   The row's hero is the account's highest by Level XP (lowest slot on a tie). Names and hiding are the boards' own rules
--   (hr_character_name, hr_lb_hidden, hr_lb_row's "Name hidden").
-- RESTATED WHOLE from 2027-02-27-gold-given.sql, pinned in §0: hr_lb_boards(), leaderboard_ranked, and hr_lb_row (it takes the view's row
--   type, so the drop takes it too). The reader (1342) and the refresh are not touched.
-- SURFACE. Read-only. The XP is written only by the server's settles (hr_trade_job_close, hr_farm_harvest); no account id crosses.
-- COST. At most ten more rows an account, and one scan of company_trade_xp a refresh. No timestamp is ranked, so a quiet refresh rewrites nothing.
-- REVERSIBLE: re-apply 2027-02-27-gold-given.sql §2 and §3 and drop hr_lb_trades(). Derived data only; nothing a player holds moves.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ──
do $mig$
declare v_md5 text; v_def text;
begin
  if to_regclass('public.company_trade_xp') is null or to_regprocedure('public.hr_trade_level(bigint)') is null then
    raise exception 'PRECONDITION: company_trade_xp or hr_trade_level is absent'; end if;
  v_md5 := md5(regexp_replace(pg_get_functiondef('public.hr_lb_boards()'::regprocedure), '[[:space:]]+', ' ', 'g'));
  if v_md5 is distinct from '6bea12b5ce733c1f006805f237811e49' and strpos(pg_get_functiondef('public.hr_lb_boards()'::regprocedure), 'hr_lb_trades') = 0 then
    raise exception 'PIN: hr_lb_boards() is neither 2027-02-27-gold-given.sql''s nor this file''s: md5 %', v_md5; end if;
  v_def := pg_get_viewdef('public.leaderboard_ranked'::regclass);
  if strpos(v_def, 'account_gold_given') = 0 or strpos(v_def, 'hr_lb_hidden') = 0 or strpos(v_def, 'total_level') = 0 or strpos(v_def, 'wealth') > 0 then
    raise exception 'PIN: leaderboard_ranked is not 2027-02-27-gold-given.sql''s view'; end if;
end $mig$;

-- ── §1 THE TRADES THAT RANK: the nine that ship (src/data/trades.js TRADES; tests/leaderboard-server-source.mjs LB-17 holds the two equal) ──
create or replace function public.hr_lb_trades()
returns text[] language sql immutable set search_path = public, pg_catalog as $function$
  select array['mining','woodcutting','fishing','farming','cooking','smithing','woodcrafting','runecutting','artificing']
$function$;
revoke all on function public.hr_lb_trades() from public, anon, authenticated, service_role;

-- ── §2 THE BOARD LIST ──
CREATE OR REPLACE FUNCTION public.hr_lb_boards()
 RETURNS text[]
 LANGUAGE sql
 STABLE
AS $function$
  select array['renown','total_level','level','bosses','gold_given','trade_total']
      || array(select 'skill:' || s from unnest(public.hr_lb_skills()) s)
      || array(select 'trade:' || t from unnest(public.hr_lb_trades()) t)
$function$;

-- ── §3 THE RANKED VIEW, RESTATED WHOLE: + the trades' rows ──
drop materialized view if exists public.leaderboard_ranked cascade;
create materialized view public.leaderboard_ranked as
with heroes as (
  select ps.user_id, ps.slot, ps.level_xp,
         public.hr_character_name(ps.user_id, ps.slot) as name
  from public.player_state ps
  where not exists (select 1 from public.hr_lb_hidden h
                     where h.user_id = ps.user_id and (h.slot is null or h.slot = ps.slot))
),
lv as (
  select s.user_id, s.slot, s.skill_id, s.xp, public.hr_skill_level(s.skill_id, s.xp) as level
  from public.player_skills s
  join heroes h on h.user_id = s.user_id and h.slot = s.slot
  where s.skill_id = any (public.hr_lb_skills())
),
agg as (
  select h.user_id, h.slot, coalesce(sum(l.level), 0)::bigint as total_level
  from heroes h
  left join lv l on l.user_id = h.user_id and l.slot = h.slot
  group by h.user_id, h.slot
),
-- GOLD GIVEN: this UTC month's rows. The account's total counts every hero; a hidden hero can't lead it (heroes leaves it out).
given as (
  select g.user_id, g.slot, g.gold
  from public.account_gold_given g
  where g.month = date_trunc('month', now() at time zone 'utc')::date
),
given_lead as (
  select distinct on (g.user_id) g.user_id, g.slot, h.name
  from given g
  join heroes h on h.user_id = g.user_id and h.slot = g.slot
  order by g.user_id, g.gold desc, g.slot
),
-- TRADES (1359-trade-boards.sql): a trade's XP is the account's. The account is shown as its highest hero still on the boards (the lowest
-- slot on a tie); an account with no hero left to show holds no place.
lead as (
  select distinct on (h.user_id) h.user_id, h.slot, h.name
  from heroes h
  order by h.user_id, h.level_xp desc, h.slot
),
trade as (
  select l.user_id, l.slot, l.name, x.trade_id, x.xp, public.hr_trade_level(x.xp) as level
  from public.company_trade_xp x
  join lead l on l.user_id = x.user_id
  where x.xp > 0 and x.trade_id = any (public.hr_lb_trades())
),
scores as (
  select 'total_level'::text as board, h.user_id, h.slot, h.name,
         a.total_level as score, a.total_level::int as level
  from heroes h join agg a on a.user_id = h.user_id and a.slot = h.slot
  union all
  select 'level', h.user_id, h.slot, h.name, h.level_xp, public.hr_char_level(h.level_xp)
  from heroes h
  union all
  select 'skill:' || l.skill_id, l.user_id, l.slot, h.name, l.xp, l.level
  from lv l join heroes h on h.user_id = l.user_id and h.slot = l.slot
  union all
  select 'gold_given', l.user_id, l.slot, l.name, (select sum(x.gold) from given x where x.user_id = l.user_id)::bigint, 0
  from given_lead l
  union all
  select 'trade:' || t.trade_id, t.user_id, t.slot, t.name, t.xp, t.level
  from trade t
  union all
  -- every trade counts, an untrained one at its Level 1, as the Work window's ledger shows it
  select 'trade_total', t.user_id, t.slot, t.name,
         (sum(t.level) + cardinality(public.hr_lb_trades()) - count(*))::bigint,
         (sum(t.level) + cardinality(public.hr_lb_trades()) - count(*))::int
  from trade t
  group by t.user_id, t.slot, t.name
  -- NOTE: no 'renown', 'bosses', 'wealth' or 'clan_power' branch (2027-02-12-leaderboard-heroes.sql §2).
)
select board, user_id, slot, name, score, level,
       rank() over (partition by board order by score desc) as place,
       row_number() over (partition by board order by score desc, user_id, slot) as rank
from scores
where score is not null
  and score > 0;
create unique index if not exists leaderboard_ranked_hero_idx on public.leaderboard_ranked (board, user_id, slot);
create index if not exists leaderboard_ranked_rank_idx on public.leaderboard_ranked (board, rank);
revoke all on public.leaderboard_ranked from public, anon, authenticated, service_role;

-- hr_lb_row takes the view's row type, so the drop above took it with the view: the same body, recreated.
create or replace function public.hr_lb_row(r public.leaderboard_ranked, p_viewer uuid)
returns jsonb language sql stable set search_path = public, pg_catalog as $$
  select jsonb_build_object(
           'rank', r.rank, 'place', r.place,
           'name', case when public.hr_name_blocked(r.name) then 'Name hidden' else r.name end,
           'level', r.level, 'score', r.score)
         || case when p_viewer is not null and r.user_id = p_viewer
                 then jsonb_build_object('mine', true, 'slot', r.slot) else '{}'::jsonb end
$$;
revoke all on function public.hr_lb_row(public.leaderboard_ranked, uuid) from public, anon, authenticated, service_role;

refresh materialized view public.leaderboard_ranked;
update public.leaderboard_meta set refreshed_at = now() where id = 1;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000013570001';
  v_b constant uuid := '000000c0-0000-4000-a000-000013570002';
  v jsonb; v_role text; v_row record; v_n int := cardinality(public.hr_lb_trades()); v_x21 bigint;
begin
  select xp into v_x21 from public.hr_trade_xp where level = 21;
  if v_x21 is null or public.hr_trade_level(v_x21) <> 21 then raise exception 'trade-boards §4: the trades'' table has no Level 21'; end if;
  begin
    insert into auth.users (id) values (v_a), (v_b) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_a, 'trade-boards §4 probe'), (v_b, 'trade-boards §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'trade-boards §4: hr_create_character refused: %', v; end if;
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'trade-boards §4: hr_create_character for B refused: %', v; end if;
    insert into public.company_trade_xp (user_id, trade_id, xp) values (v_a, 'mining', v_x21), (v_a, 'cooking', 0), (v_a, 'alchemy', 5000000);
    refresh materialized view public.leaderboard_ranked;
    -- (a) the trade's XP and Level, under the hero's name; a trade at 0 XP and one that does not ship rank nobody
    select * into v_row from public.leaderboard_ranked where board = 'trade:mining' and user_id = v_a;
    if v_row.score is distinct from v_x21 or v_row.level is distinct from 21 or v_row.name is distinct from public.hr_character_name(v_a, 0) then
      raise exception 'trade-boards §4(a): mining reads %', to_jsonb(v_row); end if;
    if exists (select 1 from public.leaderboard_ranked where user_id = v_a and board in ('trade:cooking', 'trade:alchemy')) then
      raise exception 'trade-boards §4(a): an untrained or unshipped trade ranks'; end if;
    -- (b) the total: Level 21 and the rest at Level 1; an account with no trade XP holds no place
    if (select score from public.leaderboard_ranked where board = 'trade_total' and user_id = v_a) is distinct from (20 + v_n)::bigint then
      raise exception 'trade-boards §4(b): the total is wrong'; end if;
    if exists (select 1 from public.leaderboard_ranked where user_id = v_b and board like 'trade%') then
      raise exception 'trade-boards §4(b): an account with no trade XP ranks'; end if;
    -- (c) the reader: the account's one row, marked for its owner, with no account id
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_leaderboard__ungated('trade:mining', 25, 1);
    if v->>'ok' is distinct from 'true' or jsonb_array_length(v->'mine') <> 1 or (v->'mine'->0->>'level')::int <> 21
       or exists (select 1 from jsonb_array_elements(v->'top') e where e ? 'id' or e ? 'user_id') then
      raise exception 'trade-boards §4(c): the reader answered %', left(v::text, 300); end if;
    -- (d) a hidden account holds no place
    insert into public.hr_lb_hidden (user_id, slot, reason, note) values (v_a, null, 'test', 'trade-boards §4');
    refresh materialized view public.leaderboard_ranked;
    if exists (select 1 from public.leaderboard_ranked where user_id = v_a) then raise exception 'trade-boards §4(d): a hidden account ranks'; end if;
    raise exception using errcode = 'HR937', message = 'trade-boards §4 complete - rolling back';
  exception when sqlstate 'HR937' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_table_privilege(v_role, 'public.leaderboard_ranked', 'select') or has_function_privilege(v_role, 'public.hr_lb_trades()', 'execute')
       or has_function_privilege(v_role, 'public.hr_lb_row(public.leaderboard_ranked,uuid)', 'execute') then
      raise exception 'trade-boards §4(e): % reaches the view or its helpers', v_role; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'trade-boards: nine trades and their total rank accounts; all green';
end $chk$;
