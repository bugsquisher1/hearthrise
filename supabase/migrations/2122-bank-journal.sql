-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2122-bank-journal.sql — ONE STORAGE PRESS, ONE JOURNAL ROW
--
-- STATUS: supabase/migration-notes/2122-bank-journal.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1540-storage-chests-apart.sql and 2027-04-27-tower-chest.sql, whose hr_bank_move_many and hr_bank_move_stack this splices (md5 pinned
--   before and after). Nothing after them restates either. 1970 and 1971 call hr_bank_move_stack, whose signature and answers do not change.
-- ON THE PRE-EA SECURITY LIST (docs/design/redesign/13-security-list.md, S-322).
--
-- THE RULE. A press that moves many stacks (hr_bank_move_many) journals the press, as Dispatch loot does (2027-01-23): one player_ledger row a direction,
--   which for the Storage window is one row, holding every item and its count:
--     kind 'bank', intent 'bank_deposit' | 'bank_withdraw' (the single move's), item_id null, qty the units moved, signed as the bag sees them,
--     meta { dir, depot: 'account', items: { item: count }, stacks }
--   A move of one stack (hr_bank_move and every other caller of hr_bank_move_stack) writes the row it always did: item_id, qty, meta { dir, qty, depot }.
--   Every unit moved is still written, in the transaction that moved it, and a refused press writes nothing. What an account moved is
--     sum of qty over kind 'bank', and an item's share is item_id's rows plus meta.items'.
-- WHO READS THESE ROWS. No server function reads a 'bank' row's item. The hourly journal folds none of them (hr_ledger_fold_model); the prune's month
--   rollup sums qty by kind, the same total from one row as from many. The day's budgets read gold_in, xp_in and qty_in, which a move never fills.
--   tools/balance-program/real-players.local.mjs reads both shapes.
-- HOW. hr_bank_move_many says so for its own loop (hr.bank_press, local to the transaction, as hr.hunt_session is), hr_bank_move_stack then leaves the
--   row to it, and the mark is taken off before the press writes its own. A refusal unwinds the mark with the stacks.
-- CONCURRENCY: unchanged (the hero, the Storage key, the rows; the journal last). EDGE: none. CLIENT: either.
-- COST. 100 stacks: 1 row and about 1.5 KB.
-- ROLLBACK: put the pieces of §1 back (it holds both texts). Rows already written stay readable as they are.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_bank_move_stack(uuid,integer,text,bigint,text,integer)', 'b0b23c15d81fe49df8cb5b635be2d1e0', '7a2e7c1ec24e986ea6e0e00d992f76f2'),
    ('public.hr_bank_move_many(integer,jsonb,uuid)', '1e2719fdcb55da6352770a4d763a7db6', '6231ee945e2871669fd5e415d79509dd')) q(sig, pre, post) loop
    select replace(pg_get_functiondef(f.sig::regprocedure), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 = f.post;   -- a second apply changes nothing
    if v_md5 is distinct from f.pre then raise exception 'BANK-JOURNAL: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      ('public.hr_bank_move_stack(uuid,integer,text,bigint,text,integer)',
       $o$  -- the acting character's, meta.depot says the other side is the account's.
$o$,
       $n$  -- the acting character's, meta.depot says the other side is the account's.
  -- BANK-JOURNAL (2122-bank-journal.sql): a press of many stacks writes the row for all of them itself (hr_bank_move_many)
  if coalesce(current_setting('hr.bank_press', true), '') = 'on' then return null; end if;
$n$),
      ('public.hr_bank_move_many(integer,jsonb,uuid)', $o$  v_place  boolean;
begin$o$, $n$  v_place  boolean;
  v_in     jsonb := '{}'::jsonb;   -- item -> units into Storage, and out of it
  v_out    jsonb := '{}'::jsonb;
begin$n$),
      ('public.hr_bank_move_many(integer,jsonb,uuid)', $o$  -- subtransaction, so the first refusal unwinds every earlier stack and nothing is kept.
  begin
$o$, $n$  -- subtransaction, so the first refusal unwinds every earlier stack and nothing is kept.
  begin
    perform set_config('hr.bank_press', 'on', true);   -- BANK-JOURNAL (2122-bank-journal.sql): this press writes one row for all its stacks, below
$n$),
      ('public.hr_bank_move_many(integer,jsonb,uuid)', $o$      v_n := v_n + 1;
    end loop;
$o$, $n$      v_n := v_n + 1;
      if v_dir = 'deposit' then v_in := v_in || jsonb_build_object(v_item, v_qty); else v_out := v_out || jsonb_build_object(v_item, v_qty); end if;
    end loop;
    perform set_config('hr.bank_press', '', true);
    -- THE JOURNAL (BANK-JOURNAL, 2122-bank-journal.sql): the press's one row a direction, every item and its count in it. qty is the units moved as the bag sees them.
    insert into public.player_ledger (user_id, slot, kind, intent, qty, meta)
      select v_uid, p_slot, 'bank', 'bank_' || d.dir, d.sign * (select sum(e.value::bigint) from jsonb_each_text(d.items) e)::bigint,
             jsonb_build_object('dir', d.dir, 'depot', 'account', 'items', d.items, 'stacks', (select count(*) from jsonb_object_keys(d.items)))
        from (values ('deposit', -1, v_in), ('withdraw', 1, v_out)) d(dir, sign, items) where d.items <> '{}'::jsonb;
$n$)) q(sig, was, now) where q.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
        raise exception 'BANK-JOURNAL: % does not hold this text exactly once: %', f.sig, left(r.was, 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 is distinct from f.post then raise exception 'BANK-JOURNAL: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- One hero with three kinds. (a) all three in one press: one row, whose items are the stacks that moved and whose qty is their sum; (b) a press that puts one
-- in and takes one out: one row each way; (c) a press refused at its second stack writes no row and moves nothing; (d) a move of one stack, right after,
-- writes the single row it always did.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000212201'; v jsonb; v_k text[]; v_id bigint; r record; v_n int;
begin
  if has_function_privilege('authenticated', 'public.hr_bank_move_stack(uuid,integer,text,bigint,text,integer)', 'execute')
     or has_function_privilege('anon', 'public.hr_bank_move_many(integer,jsonb,uuid)', 'execute') then raise exception 'bank-journal: a grant moved'; end if;
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'bank-journal probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'bank-journal: hr_create_character refused: %', v - 'envelope'; end if;
    delete from public.player_inventory where user_id = v_u and slot = 0;
    select array_agg(x.item_id order by x.item_id) into v_k from (select i.item_id from public.hr_items i
      where i.item_id !~ 'key' and not exists (select 1 from public.hr_chest_keys k where k.item_id = i.item_id) order by i.item_id limit 3) x;
    insert into public.player_inventory (user_id, slot, item_id, qty) select v_u, 0, k, n * 10 from unnest(v_k) with ordinality q(k, n);
    select coalesce(max(id), 0) into v_id from public.player_ledger where user_id = v_u;
    -- (a)
    v := public.hr_bank_move_many(0, (select jsonb_agg(jsonb_build_object('item', k, 'dir', 'deposit')) from unnest(v_k) k), gen_random_uuid());
    select count(*) into v_n from public.player_ledger where user_id = v_u and id > v_id;
    select * into r from public.player_ledger where user_id = v_u and id > v_id order by id desc limit 1;
    if coalesce(v->>'ok', '') <> 'true' or v_n <> 1 or r.kind <> 'bank' or r.intent <> 'bank_deposit' or r.item_id is not null or r.qty <> -60 or (r.meta->>'stacks')::int <> 3
       or r.meta->'items' is distinct from (select jsonb_object_agg(b.item_id, b.qty) from public.account_bank b where b.user_id = v_u) then
      raise exception 'bank-journal §2(a): % rows, the last %, the press %', v_n, left(to_jsonb(r)::text, 300), left(v::text, 200); end if;
    -- (b)
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_k[1], 5);
    v_id := r.id;
    v := public.hr_bank_move_many(0, jsonb_build_array(jsonb_build_object('item', v_k[1], 'dir', 'deposit'), jsonb_build_object('item', v_k[2], 'dir', 'withdraw')), gen_random_uuid());
    select count(*) into v_n from public.player_ledger l where l.user_id = v_u and l.id > v_id
       and (l.intent, l.qty, l.meta->'items') in (('bank_deposit', -5, jsonb_build_object(v_k[1], 5)), ('bank_withdraw', 20, jsonb_build_object(v_k[2], 20)));
    if coalesce(v->>'ok', '') <> 'true' or v_n <> 2 or (select count(*) from public.player_ledger where user_id = v_u and id > v_id) <> 2 then
      raise exception 'bank-journal §2(b): a press both ways wrote % of its two rows: %', v_n, left(v::text, 200); end if;
    -- (c)
    select max(id) into v_id from public.player_ledger where user_id = v_u;
    v := public.hr_bank_move_many(0, jsonb_build_array(jsonb_build_object('item', v_k[2], 'dir', 'deposit'), jsonb_build_object('item', v_k[3], 'dir', 'deposit')), gen_random_uuid());
    if v->>'error' is distinct from 'insufficient_item' or exists (select 1 from public.player_ledger where user_id = v_u and id > v_id)
       or (select qty from public.player_inventory where user_id = v_u and slot = 0 and item_id = v_k[2]) is distinct from 20 then
      raise exception 'bank-journal §2(c): a refused press answered %', left(v::text, 200); end if;
    -- (d)
    v := public.hr_bank_move(0, v_k[2], 7, 'deposit', gen_random_uuid());
    select * into r from public.player_ledger where user_id = v_u and id > v_id order by id desc limit 1;
    if coalesce(v->>'ok', '') <> 'true' or r.item_id is distinct from v_k[2] or r.qty is distinct from -7 or r.meta is distinct from jsonb_build_object('dir', 'deposit', 'qty', 7, 'depot', 'account') then
      raise exception 'bank-journal §2(d): one stack wrote %', left(to_jsonb(r)::text, 300); end if;
    raise exception 'BANK-JOURNAL-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'BANK-JOURNAL-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
