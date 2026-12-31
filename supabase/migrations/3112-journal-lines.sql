-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3112-journal-lines.sql — AN OLD LISTING'S JOURNAL LINE SAYS WHAT WAS LISTED, AS A NEW ONE DOES
--
-- STATUS: supabase/migration-notes/3112-journal-lines.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 3110-offer-names.sql (its own lines are written that way already).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-422.
-- ── WHAT CHANGES ───────────────────────────────────────────────────────────
--   player_ledger            the `intent` of a listing written before 3110 loses its last part. No amount, item, hero, time or balance moves.
--   hr_ops.journal_lines_was NEW, the owner's alone: each changed row's id and the text it had, so it can be put back. A deleted account's rows go with it.
-- THE JOURNAL IS APPEND-ONLY: its trigger is off for this one statement, inside this transaction, under the table's lock, and on again before the check.
-- WAY BACK: the same two alter lines around
--   update public.player_ledger l set intent = w.intent from hr_ops.journal_lines_was w where w.id = l.id;
-- ════════════════════════════════════════════════════════════════════════
set local lock_timeout = '3s';
create table if not exists hr_ops.journal_lines_was (
  id      bigint primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  intent  text not null,
  at      timestamptz not null default now()
);
alter table hr_ops.journal_lines_was enable row level security;
revoke all on table hr_ops.journal_lines_was from public, anon, authenticated, service_role;

do $mig$
declare v_n int; v_sum text; v_after text;
begin
  lock table public.player_ledger in share row exclusive mode;
  insert into hr_ops.journal_lines_was (id, user_id, intent)
    select l.id, l.user_id, l.intent from public.player_ledger l where l.kind = 'trade' and l.intent like 'market\_list:%:for:%' on conflict (id) do nothing;
  if not exists (select 1 from public.player_ledger l where l.kind = 'trade' and l.intent like 'market\_list:%:for:%') then return; end if;
  select md5(string_agg((to_jsonb(l) - 'intent')::text, '|' order by l.id)) into v_sum from public.player_ledger l join hr_ops.journal_lines_was w on w.id = l.id;
  alter table public.player_ledger disable trigger hr_ledger_immutable;
  update public.player_ledger l set intent = split_part(l.intent, ':for:', 1) where l.kind = 'trade' and l.intent like 'market\_list:%:for:%';
  get diagnostics v_n = row_count;
  alter table public.player_ledger enable trigger hr_ledger_immutable;
  select md5(string_agg((to_jsonb(l) - 'intent')::text, '|' order by l.id)) into v_after from public.player_ledger l join hr_ops.journal_lines_was w on w.id = l.id;
  if v_after is distinct from v_sum then raise exception 'journal-lines: more than the text moved'; end if;
  raise notice 'journal-lines: % line(s)', v_n;
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4) ──
do $chk$
begin
  if exists (select 1 from public.player_ledger l where l.intent like 'market\_list:%:for:%') then raise exception 'journal-lines: an old line stands'; end if;
  if exists (select 1 from hr_ops.journal_lines_was w join public.player_ledger l on l.id = w.id where l.intent is distinct from split_part(w.intent, ':for:', 1)) then
    raise exception 'journal-lines: a line does not match the text kept for it'; end if;
  if (select t.tgenabled from pg_trigger t where t.tgrelid = 'public.player_ledger'::regclass and t.tgname = 'hr_ledger_immutable') <> 'O' then
    raise exception 'journal-lines: the journal''s trigger is off'; end if;
end $chk$;
