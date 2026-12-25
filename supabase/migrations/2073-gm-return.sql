-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2073-gm-return.sql — RETURN ITEM: A THING A PLAYER SOLD OR BROKE DOWN BY MISTAKE, BACK FROM THAT PLAYER'S OWN JOURNAL.
--
-- STATUS: supabase/migration-notes/2073-gm-return.sql.json (STAGED until the Coordinator applies it). ON THE PRE-EA SECURITY LIST.
-- ORDER: the sequence in this file's name: after 2070-gm-lock.sql, 2071-gm-notices.sql (whose hr_notices_view this restates), 2072-gm-record.sql
--   (hr_gm_powers) and 1540-storage-chests-apart.sql (a stored piece).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §5 self-check.
--
-- WHO SAID SO: CLAUDE.md §2 forbids changing a real player's belongings. The owner made this one exception on 2026-12-24 ("Build all six", asked by name
--   about returning a player's own sold or broken down item). It covers what the server's journal says that player had, and nothing else.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
--   hr_gm_items(user, what, before)                what one account sold, broke down, found or traded, thirty a page, each with whether it can come back
--                                                  (`what`: all, sold, broken). The journal keeps most lines 30 days (1611), so an item can be
--                                                  returned for about 30 days; the 90 days in the reads below are only their bound
--   hr_gm_return(user, row, item, reason, check, idem)   one line of that journal undone: the item to Storage, the gold it was sold for (or the parts it broke
--                                                  into) taken back. `check` true judges it, says what would move and writes nothing. Verb `item_return`.
--   hr_gm_return_undo(id, reason, idem)            that return undone, within a day, while the item still lies in Storage. Verb `item_undo`.
--   hr_return_seen(slot, id)                       the PLAYER closes the line that told of it (its own row alone). Answers the envelope.
--
-- ── THE BOUNDS ───────────────────────────────────────────────────────────────
-- - Nothing is typed in: the item, its count, its Traits and the gold are read from the player's own append-only ledger row. The caller names the row.
-- - A row's item comes back once, ever (a unique key). Undone, it can come back once more; that is the end of it.
-- - Five a UTC day, a new code each, a reason each. The gold or the parts come out in the same transaction, or nothing moves.
-- - Never to a Game Master account, nor to a player account of the same person (the same mailbox without its +tag).
-- - A piece returns as the row it was: the same id, base, Level, rarity and Traits. While a piece of that id stands anywhere it can't return.
-- - The player is told in the game, and hears of an undo too. Every return and undo is a ledger row of kind `admin`, and a line of the Game Master's log.
--
-- ── CONCURRENCY ──────────────────────────────────────────────────────────────
-- Lock order as the shop's and the Market's: the hero (only when parts may come out of its bag), the account's Storage lock, the pieces, the purse. Two
-- presses for one row wait on the Game Master's own lock (hr_gm_open) and the second reads it returned.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Three calls for one account, behind the lock. One call for every player that stamps `seen_at` on its own row: no item, gold or text moves by it.
-- COST: the ledger's own (user_id, slot, at) index, on a press. The envelope's `notices` reads one more partial index, empty but for the few returns.
-- REVERSIBLE: drop the functions and the table, restate 2071's hr_notices_view.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $pre$
declare v_md5 text;
begin
  if to_regclass('public.hr_gm_powers') is null or to_regprocedure('public.hr_purse_move(uuid,bigint,bigint)') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'trait_pieces' and column_name = 'chest_id') then
    raise exception '2073: apply 2072-gm-record.sql and 1540-storage-chests-apart.sql first'; end if;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure('public.hr_notices_view(uuid,integer)');
  if v_md5 is null or v_md5 not in ('85203c9d90da7329098daa749970ff2f', '44ebb83afd9c71e91bbaf1b44b39211d', 'c48d505a2f596ea87f0deff6eb78bfe3') then
    raise exception 'PIN: hr_notices_view is neither 2071''s body, this file''s nor 2380''s (md5 %): another file moved it', v_md5; end if;
end $pre$;

-- ── §1 THE RETURNS ───────────────────────────────────────────────────────────
create table if not exists public.hr_gm_returns (
  id         bigint      generated always as identity primary key,
  user_id    uuid        not null references auth.users (id) on delete cascade,
  slot       int         not null,
  ledger_id  bigint      not null,
  item_id    text        not null,
  qty        bigint      not null check (qty > 0),
  piece      uuid,
  gold       bigint      not null default 0 check (gold >= 0),
  parts      jsonb       not null default '{}'::jsonb check (jsonb_typeof(parts) = 'object'),
  times      int         not null default 1 check (times between 1 and 2),
  at         timestamptz not null default clock_timestamp(),
  undone_at  timestamptz,
  seen_at    timestamptz,
  unique (user_id, ledger_id, item_id)
);
create index if not exists hr_gm_returns_unseen on public.hr_gm_returns (user_id) where seen_at is null;
alter table public.hr_gm_returns enable row level security;
comment on table public.hr_gm_returns is '2073-gm-return.sql: each item the Game Master gave back from its owner''s own ledger row, once a row and item. Written by hr_gm_return and hr_gm_return_undo; seen_at by its owner (hr_return_seen).';
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hr_gm_returns', 'user_id', 'fk', 'withheld', '{}', '{}', 'Items given back. The ledger, which is exported, carries the same movement. Goes with the account by its foreign key.'),
  ('hr_gm_returns', 'piece', 'none', 'no', '{}', '{}', 'An item''s id. Names no account.')
on conflict do nothing;
insert into public.hr_gm_risky_verbs (verb, why) values ('item_return', 'puts an item in a player''s Storage and takes its gold back'), ('item_undo', 'takes an item out of a player''s Storage')
on conflict (verb) do update set why = excluded.why;
insert into public.hr_gm_powers (power, verbs, per_day, ord) values ('item', '{item_return}', 5, 6)
on conflict (power) do update set verbs = excluded.verbs, per_day = excluded.per_day, ord = excluded.ord;

-- WHAT A PLAYER READS. RESTATED WHOLE from 2071: the same notices for everyone, and this account's own returns until it closes them.
-- Applied again after 2380-death-scrolls.sql, which restates it, this file leaves that body where it is.
do $view$
begin
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = to_regprocedure('public.hr_notices_view(uuid,integer)')) = 'c48d505a2f596ea87f0deff6eb78bfe3' then return; end if;
  execute $body$
create or replace function public.hr_notices_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  return (select jsonb_agg(y.j order by y.kind desc, y.id desc) from (
    (select n.kind, n.id, jsonb_build_object('id', n.id, 'kind', n.kind, 'state', n.state, 'words', n.words, 'starts', n.starts_at,
                                      'until', n.starts_at + make_interval(mins => n.minutes), 'changed', n.changed_at) as j
      from (select * from public.hr_gm_notices x
           where x.in_game and x.changed_at > now() - interval '16 days'
             and case when x.state = 'on' and x.kind = 'notice' then x.starts_at + make_interval(mins => x.minutes) > now()
                      when x.state = 'on' then x.starts_at < now() + interval '7 days' and x.starts_at + make_interval(mins => x.minutes) > now() - interval '6 hours'
                      else x.kind = 'shutdown' and x.changed_at > now() - interval '10 minutes' end
           order by x.id desc limit 4) n)
    union all
    -- GM-RETURN (2073-gm-return.sql)
    (select 'returned', r.id, jsonb_build_object('id', r.id, 'kind', 'returned', 'state', case when r.undone_at is null then 'on' else 'canceled' end, 'item', r.item_id, 'qty', r.qty,
                                      'gold', r.gold, 'changed', coalesce(r.undone_at, r.at))
      from public.hr_gm_returns r where r.user_id = p_user and r.seen_at is null order by r.id desc limit 3)) y);
end $fn$;
  $body$;
end $view$;

-- ── §2 THE JOURNAL, ITEM BY ITEM ─────────────────────────────────────────────
-- One ledger row as the things that left or came by it. A sale of many is a line an item: its count and the gold it brought.
create or replace function public.hr_gm_item_lines(l public.player_ledger)
returns table (item text, qty bigint, gold bigint, how text, piece uuid, rarity text, traits jsonb, parts jsonb)
language sql immutable set search_path = public, pg_catalog as $fn$
  select e.key, (e.value->>0)::bigint, (e.value->>0)::bigint * (e.value->>1)::bigint, 'sold', null::uuid, null::text, null::jsonb, null::jsonb
    from jsonb_each(case when l.kind = 'shop' and l.intent like 'vendor\_sell\_many:%' and jsonb_typeof(l.meta->'lines') = 'object' then l.meta->'lines' else '{}'::jsonb end) e
   where jsonb_typeof(e.value) = 'array' and e.value->>0 ~ '^[0-9]{1,12}$' and e.value->>1 ~ '^[0-9]{1,12}$' and (e.value->>0)::bigint > 0
  union all
  select l.meta->>'base', 1, case when l.kind = 'shop' then coalesce(l.gold, 0) else 0 end, case when l.kind = 'shop' then 'sold' else 'broken' end,
         (l.meta->>'piece')::uuid, l.meta->>'rarity', l.meta->'traits', case when l.kind = 'equip' then l.meta->'parts' end
   where ((l.kind = 'shop' and l.intent like 'piece\_sell:%') or (l.kind = 'equip' and l.intent like 'piece\_break:%')) and l.meta->>'piece' ~ '^[0-9a-f-]{36}$'
  union all
  select coalesce(l.item_id, l.meta->>'base'), greatest(1, abs(coalesce(l.qty, 1))), abs(coalesce(l.gold, 0)),
         case when l.kind = 'admin' then case when l.qty < 0 then 'taken' else 'returned' end when l.kind = 'trait' then 'found' when l.intent = 'market_buy' then 'bought' when l.intent = 'market_sold' then 'traded' else 'listed' end,
         null, l.meta->>'rarity', l.meta->'traits', null
   where (l.kind = 'trait' and l.item_id is not null) or (l.kind = 'trade' and l.intent in ('market_buy', 'market_sold', 'market_list')) or (l.kind = 'admin' and l.intent like 'item\_%' and l.item_id is not null)
$fn$;

create or replace function public.hr_gm_items(p_target uuid, p_what text, p_before bigint)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare c_page constant int := 30; v_uid uuid := auth.uid(); v_no jsonb; v_rows jsonb;
begin
  v_no := public.hr_gm_open(v_uid, 'items', p_target, null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:read', 120, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state p where p.user_id = p_target) then
    return public.hr_gm_close(v_uid, 'items', null, null, null, null, jsonb_build_object('ok', false, 'error', 'no_player')); end if;
  -- whole ledger rows a page, so a sale of many is never cut in two
  with rows as (
    select l.* from public.player_ledger l
     where l.user_id = p_target and l.at > now() - interval '90 days' and (p_before is null or l.id < p_before)
       and case coalesce(p_what, 'all')
             when 'sold' then l.kind = 'shop' and (l.intent like 'vendor\_sell\_many:%' or l.intent like 'piece\_sell:%')
             when 'broken' then l.kind = 'equip' and l.intent like 'piece\_break:%'
             else (l.kind = 'shop' and (l.intent like 'vendor\_sell\_many:%' or l.intent like 'piece\_sell:%')) or (l.kind = 'equip' and l.intent like 'piece\_break:%')
               or (l.kind = 'trait' and l.item_id is not null) or (l.kind = 'trade' and l.intent in ('market_buy', 'market_sold', 'market_list')) or (l.kind = 'admin' and l.intent like 'item\_%') end
     order by l.id desc limit c_page + 1)
  select coalesce(jsonb_agg(jsonb_build_object('row', l.id, 'at', l.at, 'hero', public.hr_character_name(l.user_id, l.slot), 'lines',
           (select coalesce(jsonb_agg(jsonb_build_object('item', x.item, 'qty', x.qty, 'gold', x.gold, 'how', x.how, 'rarity', x.rarity, 'traits', x.traits, 'parts', x.parts,
                     'returned', (select jsonb_build_object('id', r.id, 'at', r.at, 'undone', r.undone_at is not null, 'undo', r.undone_at is null and r.at > now() - interval '24 hours')
                                    from public.hr_gm_returns r where r.user_id = l.user_id and r.ledger_id = l.id and r.item_id = x.item)) order by x.gold desc, x.item), '[]'::jsonb)
              from public.hr_gm_item_lines(l::public.player_ledger) x)) order by l.id desc), '[]'::jsonb) into v_rows from rows l;
  return public.hr_gm_close(v_uid, 'items', p_target, null, null, null, jsonb_build_object('ok', true, 'more', jsonb_array_length(v_rows) > c_page,
    'rows', case when jsonb_array_length(v_rows) > c_page then v_rows - c_page else v_rows end));
end $fn$;

-- ── §3 THE RETURN ────────────────────────────────────────────────────────────
-- A Game Master's own things, under any of its accounts: the same mailbox, whatever follows a `+` in it. An account with no address is nobody's.
create or replace function public.hr_gm_own_account(p_user uuid)
returns boolean language sql stable security definer set search_path = public, pg_catalog as $fn$
  select public.hr_gm_walled(p_user) or exists (
    select 1 from auth.users t join auth.users g on lower(regexp_replace(to_jsonb(g)->>'email', '\+[^@]*@', '@')) = lower(regexp_replace(to_jsonb(t)->>'email', '\+[^@]*@', '@'))
      join public.hr_gm_accounts a on a.user_id = g.id where t.id = p_user)
$fn$;

-- The door is told whose hero the row is, so a key pressed for it reads as the same press.
create or replace function public.hr_gm_return(p_target uuid, p_row bigint, p_item text, p_reason text, p_check boolean, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  c_day constant int := 5; c_verb constant text := 'item_return';
  v_uid uuid := auth.uid(); v_check boolean := coalesce(p_check, false); v_slot int; v_no jsonb; v_reason text := public.hr_gm_reason(p_reason); v_err text; v_more jsonb := '{}'::jsonb;
  l public.player_ledger%rowtype; x record; r public.hr_gm_returns%rowtype; v_hunt public.hunt_sessions%rowtype; v_purse bigint; v_from bigint; v_bag bigint; k record; v_found record; v_id bigint;
begin
  if public.hr_gm_walled(v_uid) then select g.slot into v_slot from public.player_ledger g where g.user_id = p_target and g.id = p_row and g.at > now() - interval '90 days'; end if;
  v_no := public.hr_gm_open(v_uid, case when v_check then 'item_check' else c_verb end, p_target, v_slot, p_reason, case when v_check then null else p_idem end);
  -- a key that already answered for another row returns nothing: it may not read as a yes
  if v_no->>'ok' = 'true' and (v_no->>'row', v_no->>'item') is distinct from (p_row::text, p_item) then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if v_no is not null then return v_no; end if;
  if not v_check and p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(v_uid, 'gm:act', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select * into l from public.player_ledger g where g.user_id = p_target and g.id = p_row and g.at > now() - interval '90 days';
  if l.id is not null then select * into x from public.hr_gm_item_lines(l) y where y.item = p_item and y.how in ('sold', 'broken'); end if;
  if l.id is null or x.item is null then v_err := 'no_record';
  elsif public.hr_gm_own_account(p_target) then v_err := 'own_account';
  elsif not v_check and v_reason is null then v_err := 'needs_reason';
  elsif not exists (select 1 from public.hr_items i where i.item_id = p_item) then v_err := 'item_retired';
  elsif x.how = 'broken' and (jsonb_typeof(x.parts) is distinct from 'object' or exists (select 1 from jsonb_each_text(x.parts) e where e.value !~ '^[1-9][0-9]{0,5}$')) then v_err := 'no_record';
  elsif x.gold < 0 or (x.how = 'sold' and x.gold > coalesce(l.gold, 0)) then v_err := 'no_record';
  end if;
  if v_err is null then
    if (select count(*) from public.hr_gm_log g where g.actor = v_uid and g.verb = c_verb and g.outcome = 'ok' and g.at >= public.hr_utc_day_start(now())) >= c_day then
      v_err := 'day_limit'; v_more := jsonb_build_object('per_day', c_day); end if;
  end if;
  if v_err is null then
    -- the hero first, whose bag the parts went into, then Storage, then the pieces, then the purse
    if x.how = 'broken' then v_hunt := public.hr_hunt_lock(p_target, l.slot); end if;
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || p_target::text, 0));
    select * into r from public.hr_gm_returns g where g.user_id = p_target and g.ledger_id = l.id and g.item_id = p_item for update;
    if r.id is not null and (r.undone_at is null or r.times >= 2) then v_err := 'already_returned';
    elsif x.piece is not null and exists (select 1 from public.trait_pieces t where t.id = x.piece) then v_err := 'already_returned';
    end if;
  end if;
  if v_err is null and x.how = 'broken' then
    for k in select e.key as part, e.value::bigint as n from jsonb_each_text(x.parts) e order by 1 loop
      select coalesce((select b.qty from public.account_bank b where b.user_id = p_target and b.item_id = k.part for update), 0) into v_from;
      -- a hunting hero's bag is the hunt's: only Storage is counted then
      select case when v_hunt.id is null then coalesce((select b.qty from public.player_inventory b where b.user_id = p_target and b.slot = l.slot and b.item_id = k.part for update), 0) else 0 end into v_bag;
      if v_from + v_bag < k.n then v_err := 'parts_gone'; v_more := jsonb_build_object('item', k.part, 'need', k.n, 'have', v_from + v_bag); exit; end if;
    end loop;
  end if;
  if v_err is null then
    v_purse := public.hr_purse_lock(p_target);
    if coalesce(v_purse, 0) < x.gold then v_err := 'gold_gone'; v_more := jsonb_build_object('need', x.gold, 'have', coalesce(v_purse, 0)); end if;
  end if;
  if v_err is not null then
    return public.hr_gm_close(v_uid, case when v_check then 'item_check' else c_verb end, p_target, l.slot, v_reason, case when v_check then null else p_idem end, jsonb_build_object('ok', false, 'error', v_err) || v_more); end if;
  v_more := jsonb_build_object('ok', true, 'row', l.id, 'item', p_item, 'qty', x.qty, 'gold', x.gold, 'parts', x.parts);
  if v_check then return public.hr_gm_close(v_uid, 'item_check', p_target, l.slot, v_reason, null, v_more || jsonb_build_object('check', true)); end if;

  -- THE GOLD OR THE PARTS OUT, THEN THE ITEM IN. Each of them, or none: a surprise from here on raises, and nothing of this call stands.
  if x.gold > 0 then
    v_purse := public.hr_purse_move(p_target, -x.gold, 0);
    if v_purse is null then raise exception '2073: the purse moved under its lock'; end if;
  end if;
  if x.how = 'broken' then
    for k in select e.key as part, e.value::bigint as n from jsonb_each_text(x.parts) e order by 1 loop
      select coalesce((select b.qty from public.account_bank b where b.user_id = p_target and b.item_id = k.part), 0) into v_from;
      perform public.hr_gm_storage_take(p_target, k.part, least(v_from, k.n));
      if v_from < k.n then
        delete from public.player_inventory b where b.user_id = p_target and b.slot = l.slot and b.item_id = k.part and b.qty = k.n - v_from;
        if not found then
          update public.player_inventory b set qty = b.qty - (k.n - v_from) where b.user_id = p_target and b.slot = l.slot and b.item_id = k.part and b.qty > k.n - v_from;
          if not found then raise exception '2073: the bag moved under its lock'; end if;
        end if;
        update public.player_state s set version = s.version + 1 where s.user_id = p_target and s.slot = l.slot;
      end if;
      insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
        values (p_target, l.slot, 'admin', 'item_parts:' || l.id, k.part, -k.n, 0, 0, 0, 0, 0, jsonb_build_object('reason', 'gm_return', 'row', l.id, 'storage', least(v_from, k.n), 'bag', k.n - least(v_from, k.n)));
    end loop;
  end if;
  if x.piece is not null then
    -- the same piece: its own id, and where it was found if the journal still holds it
    select t.meta->>'step' as step, t.meta->>'kill' as kill into v_found from public.player_ledger t
     where t.user_id = p_target and t.kind = 'trait' and t.item_id = p_item and t.meta->>'piece' = x.piece::text and t.at > now() - interval '90 days' order by t.at limit 1;
    insert into public.trait_pieces (id, user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms, stored)
      values (x.piece, p_target, coalesce((l.meta->>'found_by')::int, l.slot), p_item, l.meta->>'slot', (l.meta->>'il')::int, x.rarity, x.traits, l.meta->>'signature', l.meta->>'ground',
              coalesce(v_found.step::int, 0), greatest(1, (l.meta->>'depth')::int), gen_random_uuid(), coalesce(v_found.kill::int, 0), greatest(1, (l.meta->>'at_ms')::bigint), true);
    -- hr_life_rare (1533) counts every Signature that enters as one found: this one was counted the day it was
    if x.rarity = 'signature' then
      update public.player_progress q set value = greatest(0, q.value - 1), updated_at = now()
       where q.user_id = p_target and q.slot = coalesce((l.meta->>'found_by')::int, l.slot) and q.kind = 'stat' and q.key = 'life:rares' and q.period_key = ''; end if;
  else
    insert into public.account_bank as b (user_id, item_id, qty, updated_at) values (p_target, p_item, x.qty, now())
      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
  end if;
  insert into public.hr_gm_returns as g (user_id, slot, ledger_id, item_id, qty, piece, gold, parts) values (p_target, l.slot, l.id, p_item, x.qty, x.piece, x.gold, coalesce(x.parts, '{}'::jsonb))
    on conflict (user_id, ledger_id, item_id) do update set times = g.times + 1, at = clock_timestamp(), undone_at = null, seen_at = null returning g.id into v_id;
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
    values (p_target, l.slot, 'admin', 'item_return:' || l.id || ':' || left(p_item, 40), p_item, x.qty, -x.gold, 0, 0, x.qty, 0,
            jsonb_build_object('reason', 'gm_return', 'row', l.id, 'return', v_id, 'returned', 'storage', 'sold_at', l.at) || case when x.piece is not null then jsonb_build_object('piece', x.piece, 'rarity', x.rarity, 'traits', x.traits) else '{}'::jsonb end);
  -- every hero of the account open on a screen reads itself: the Storage and the purse are the account's
  perform public.hr_hero_nudge(s.user_id, s.slot) from public.player_state s where s.user_id = p_target;
  return public.hr_gm_close(v_uid, c_verb, p_target, l.slot, v_reason, p_idem, v_more || jsonb_build_object('id', v_id));
end $fn$;

-- So many of one item out of an account's Storage, under the caller's Storage lock.
create or replace function public.hr_gm_storage_take(p_user uuid, p_item text, p_n bigint)
returns void language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
begin
  if p_n <= 0 then return; end if;
  delete from public.account_bank b where b.user_id = p_user and b.item_id = p_item and b.qty = p_n;
  if found then return; end if;
  update public.account_bank b set qty = b.qty - p_n, updated_at = now() where b.user_id = p_user and b.item_id = p_item and b.qty > p_n;
  if not found then raise exception '2073: Storage moved under its lock'; end if;
end $fn$;

create or replace function public.hr_gm_return_undo(p_id bigint, p_reason text, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'item_undo'; v_uid uuid := auth.uid(); v_no jsonb; v_reason text := public.hr_gm_reason(p_reason); v_err text; r public.hr_gm_returns%rowtype; v_user uuid; v_slot int; k record;
begin
  if public.hr_gm_walled(v_uid) then select g.user_id, g.slot into v_user, v_slot from public.hr_gm_returns g where g.id = p_id; end if;
  v_no := public.hr_gm_open(v_uid, c_verb, v_user, v_slot, p_reason, p_idem);
  -- a key that already answered for another return undoes nothing: it may not read as a yes
  if v_no->>'ok' = 'true' and v_no->>'id' is distinct from p_id::text then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if v_no is not null then return v_no; end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(v_uid, 'gm:act', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if v_user is not null then
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_user::text, 0));
    select * into r from public.hr_gm_returns g where g.id = p_id for update;
  end if;
  if r.id is null or r.undone_at is not null then v_err := 'no_return';
  elsif v_reason is null then v_err := 'needs_reason';
  elsif r.at < now() - interval '24 hours' then v_err := 'undo_late';
  elsif r.piece is not null then
    -- the piece as it was given back: one carried over or rerolled since is its owner's work
    delete from public.trait_pieces t using public.player_ledger g
     where t.id = r.piece and t.user_id = r.user_id and t.stored and t.worn_slot is null and t.escrow is null
       and g.user_id = r.user_id and g.id = r.ledger_id and t.base = r.item_id and t.item_level = (g.meta->>'il')::int
       and t.traits = (select y.traits from public.hr_gm_item_lines(g) y where y.item = r.item_id and y.piece = r.piece limit 1);
    if not found then v_err := 'item_used'; end if;
  elsif not exists (select 1 from public.account_bank b where b.user_id = r.user_id and b.item_id = r.item_id and b.qty >= r.qty for update) then v_err := 'item_used';
  else perform public.hr_gm_storage_take(r.user_id, r.item_id, r.qty);
  end if;
  if v_err is not null then return public.hr_gm_close(v_uid, c_verb, r.user_id, r.slot, v_reason, p_idem, jsonb_build_object('ok', false, 'error', v_err)); end if;
  for k in select e.key as part, e.value::bigint as n from jsonb_each_text(r.parts) e order by 1 loop
    insert into public.account_bank as b (user_id, item_id, qty, updated_at) values (r.user_id, k.part, k.n, now()) on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
      values (r.user_id, r.slot, 'admin', 'item_parts:' || r.ledger_id, k.part, k.n, 0, 0, 0, k.n, 0, jsonb_build_object('reason', 'gm_undo', 'return', r.id));
  end loop;
  if r.gold > 0 and public.hr_purse_move(r.user_id, r.gold, 0) is null then raise exception '2073: the purse took no gold'; end if;
  update public.hr_gm_returns g set undone_at = clock_timestamp(), seen_at = null where g.id = r.id;
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
    values (r.user_id, r.slot, 'admin', 'item_undo:' || r.id, r.item_id, -r.qty, r.gold, r.gold, 0, 0, 0, jsonb_build_object('reason', 'gm_undo', 'return', r.id, 'row', r.ledger_id));
  perform public.hr_hero_nudge(s.user_id, s.slot) from public.player_state s where s.user_id = r.user_id;
  return public.hr_gm_close(v_uid, c_verb, r.user_id, r.slot, v_reason, p_idem, jsonb_build_object('ok', true, 'id', r.id, 'item', r.item_id, 'qty', r.qty, 'gold', r.gold));
end $fn$;

-- THE PLAYER closes the line. Its own row alone; the row stays, only the line goes.
create or replace function public.hr_return_seen(p_slot int, p_id bigint)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'return_seen', 20, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  update public.hr_gm_returns r set seen_at = clock_timestamp() where r.id = p_id and r.user_id = v_uid and r.seen_at is null;
  return public.hr_state_of(v_uid, p_slot);
end $fn$;

-- ── §4 GRANTS, THE CLIENT BASELINE AND THE WALL ──────────────────────────────
do $grants$
declare r record; f text;
begin
  for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
    execute format('revoke all on public.hr_gm_returns from %I', r.rolname);
    execute format('revoke all on sequence public.hr_gm_returns_id_seq from %I', r.rolname);
  end loop;
  foreach f in array array['public.hr_notices_view(uuid,integer)', 'public.hr_gm_item_lines(public.player_ledger)', 'public.hr_gm_own_account(uuid)', 'public.hr_gm_storage_take(uuid,text,bigint)',
                           'public.hr_gm_items(uuid,text,bigint)', 'public.hr_gm_return(uuid,bigint,text,text,boolean,uuid)', 'public.hr_gm_return_undo(bigint,text,uuid)', 'public.hr_return_seen(integer,bigint)'] loop
    execute 'revoke execute on function ' || f || ' from public';
    for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
      execute format('revoke execute on function %s from %I', f, r.rolname);
    end loop;
  end loop;
  grant execute on function public.hr_gm_items(uuid, text, bigint) to authenticated;
  grant execute on function public.hr_gm_return(uuid, bigint, text, text, boolean, uuid) to authenticated;
  grant execute on function public.hr_gm_return_undo(bigint, text, uuid) to authenticated;
  grant execute on function public.hr_return_seen(int, bigint) to authenticated;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_gm_items', 'hr_gm_return', 'hr_gm_return_undo', 'hr_return_seen');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_gm_items', 'p_target uuid, p_what text, p_before bigint', 'authenticated', 'added 2073-gm-return.sql: one account''s sold, broken down, found and traded items; refuses anyone but an unlocked GM account; journalled'),
  ('hr_gm_return', 'p_target uuid, p_row bigint, p_item text, p_reason text, p_check boolean, p_idem uuid', 'authenticated',
   'added 2073-gm-return.sql: ITEMS and MONEY - one line of a player''s own ledger undone, once, its gold or parts taken back; refuses anyone but an unlocked GM account with a new code; five a day; never to the GM''s own accounts'),
  ('hr_gm_return_undo', 'p_id bigint, p_reason text, p_idem uuid', 'authenticated', 'added 2073-gm-return.sql: ITEMS and MONEY - a return undone within a day while unused; refuses anyone but an unlocked GM account with a new code'),
  ('hr_return_seen', 'p_slot integer, p_id bigint', 'authenticated', 'added 2073-gm-return.sql: the caller closes the line about its own returned item; moves no value; answers the envelope');
insert into public.hr_gm_wall_allow (rpc, why) values ('hr_gm_items', 'the powers'), ('hr_gm_return', 'the powers'), ('hr_gm_return_undo', 'the powers')
on conflict (rpc) do update set why = excluded.why;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the grants are exact. (b) a stranger is refused. (c) a sold item comes back once, its gold out of the purse, and goes again by an undo; the second
-- press moves nothing; the totals are what they were. (d) the player's line is its own.
do $chk$
declare
  c_gm constant uuid := '000000c9-0000-4000-a000-000000207301'; c_p constant uuid := '000000c9-0000-4000-a000-000000207302'; c_s constant uuid := '000000c9-0000-4000-a000-000000207303';
  v_now bigint := floor(extract(epoch from clock_timestamp()))::bigint; f text; v_role text; v jsonb; v_item text; v_row bigint; v_gm jsonb; v_pl jsonb;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_table_privilege(v_role, 'public.hr_gm_returns', 'select,insert,update,delete,truncate') then raise exception '2073 §5(a): % reaches hr_gm_returns', v_role; end if;
    foreach f in array array['hr_gm_items(uuid,text,bigint)', 'hr_gm_return(uuid,bigint,text,text,boolean,uuid)', 'hr_gm_return_undo(bigint,text,uuid)', 'hr_return_seen(integer,bigint)'] loop
      if has_function_privilege(v_role, 'public.' || f, 'execute') <> (v_role = 'authenticated') then raise exception '2073 §5(a): % and % are wrong', v_role, f; end if;
    end loop;
    foreach f in array array['hr_gm_storage_take(uuid,text,bigint)', 'hr_gm_own_account(uuid)', 'hr_notices_view(uuid,integer)'] loop
      if has_function_privilege(v_role, 'public.' || f, 'execute') then raise exception '2073 §5(a): % may call %', v_role, f; end if;
    end loop;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  begin
    insert into auth.users (id) values (c_gm), (c_p) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_gm, '2073 §5 probe'), (c_p, '2073 §5 probe') on conflict (user_id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (c_gm, '2073 §5 probe') on conflict do nothing;
    insert into public.player_state (user_id, slot) values (c_p, 0);
    insert into public.account_wallet (user_id, gold) values (c_p, 100) on conflict (user_id) do update set gold = 100;
    select min(i.item_id) into v_item from public.hr_items i;
    insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, gems_in, meta)
      values (c_p, 0, 'shop', 'vendor_sell_many:1:probe', 60, 60, 0, 0, 0, jsonb_build_object('lines', jsonb_build_object(v_item, jsonb_build_array(2, 30)))) returning id into v_row;
    insert into auth.sessions (id, user_id, aal, factor_id) values (c_s, c_gm, 'aal2', c_s);
    update public.hr_gm_lock set tools_on = true, factors = array[c_s] where id;
    perform set_config('request.path', '/rpc/hr_gm_return', true);
    v_pl := json_build_object('sub', c_p, 'role', 'authenticated');
    v_gm := json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_s, 'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_now)));
    -- (b)
    perform set_config('request.jwt.claim.sub', c_p::text, true), set_config('request.jwt.claims', v_pl::text, true);
    if public.hr_gm_return(c_p, v_row, v_item, 'mine', false, gen_random_uuid())->>'error' is distinct from 'refused' or public.hr_gm_items(c_p, 'sold', null)->>'error' is distinct from 'refused'
       or public.hr_gm_return_undo(1, 'mine', gen_random_uuid())->>'error' is distinct from 'refused' then raise exception '2073 §5(b): a stranger got through'; end if;
    -- (c)
    insert into public.hr_gm_unlocks (user_id, session_id, until_at, spent_at) values (c_gm, c_s, clock_timestamp() + interval '10 minutes', 0);
    perform set_config('request.jwt.claim.sub', c_gm::text, true), set_config('request.jwt.claims', v_gm::text, true);
    v := public.hr_gm_return(c_p, v_row, v_item, 'sold by mistake', false, gen_random_uuid());
    if v->>'ok' is distinct from 'true' or (select b.qty from public.account_bank b where b.user_id = c_p and b.item_id = v_item) is distinct from 2 or (select w.gold from public.account_wallet w where w.user_id = c_p) <> 40 then
      raise exception '2073 §5(c): a return was answered %', v; end if;
    update public.hr_gm_unlocks set spent_at = 0 where user_id = c_gm;
    if public.hr_gm_return(c_p, v_row, v_item, 'again', false, gen_random_uuid())->>'error' is distinct from 'already_returned' then raise exception '2073 §5(c): it came back twice'; end if;
    v := public.hr_notices_view(c_p, 0);
    if v->0->>'kind' is distinct from 'returned' or public.hr_notices_view(c_gm, 0) @> '[{"kind":"returned"}]'::jsonb then raise exception '2073 §5(d): the line reads %', v; end if;
    v := public.hr_gm_return_undo((v->0->>'id')::bigint, 'wrong one', gen_random_uuid());
    if v->>'ok' is distinct from 'true' or exists (select 1 from public.account_bank b where b.user_id = c_p and b.item_id = v_item) or (select w.gold from public.account_wallet w where w.user_id = c_p) <> 100 then
      raise exception '2073 §5(c): an undo was answered %', v; end if;
    -- (d)
    perform set_config('request.jwt.claim.sub', c_p::text, true), set_config('request.jwt.claims', v_pl::text, true);
    perform public.hr_return_seen(0, (v->>'id')::bigint);
    if public.hr_notices_view(c_p, 0) @> '[{"kind":"returned"}]'::jsonb then raise exception '2073 §5(d): a closed line stays'; end if;
    raise exception using errcode = 'HRM73', message = '2073 §5 complete - rolling back';
  exception when sqlstate 'HRM73' then null;
  end;
  if exists (select 1 from public.hr_gm_accounts where user_id = c_gm) then raise exception '2073 §5: a probe row stayed'; end if;
end $chk$;
