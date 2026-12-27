-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3262-clan-level-of-hero.sql — THE CLAN LIST'S LEVEL IS THE LEVEL OF THE HERO IT NAMES
--
-- STATUS: supabase/migration-notes/3262-clan-level-of-hero.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- splices: public.hr_clan_roster()
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. A clan's member row names the account's main hero (hr_social_person: hr_social_slot, the first hero) and put the account's HIGHEST Level beside it, so a main hero of Level 24 read as
--   Level 31 where another hero of the account had passed it (the second party audit, 2026-12-27, number 46). The rows of those who asked to join did the same.
-- THE RULE. Both read hr_level_of for the hero the row names. Clan rules that ask for an account's best hero (the clan boss, the chat Level) are unchanged.
-- EDGE, CLIENT: none; the page draws what it is sent.
-- REVERSIBLE: put the two reads back (1572-clan-basics.sql).
-- ════════════════════════════════════════════════════════════════════════
do $mig$
declare v_def text; v_md5 text; v_now text; v_was text; v_pair text[];
begin
  select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = to_regprocedure('public.hr_clan_roster()');
  if v_def is null then raise exception 'CLAN-LEVEL: hr_clan_roster is missing'; end if;
  if position('(3262-clan-level-of-hero.sql)' in v_def) > 0 then return; end if;   -- in already: a second apply changes nothing
  if v_md5 is distinct from '0c3bf341844b7737c2e0772022f4f9ed' then raise exception 'CLAN-LEVEL: hr_clan_roster is not the body this file edits (md5 %); re-derive', v_md5; end if;
  foreach v_pair slice 1 in array array[
    array['(select max(public.hr_level_of(ps.user_id, ps.slot)) from public.player_state ps where ps.user_id = m.user_id)', 'public.hr_level_of(m.user_id, public.hr_social_slot(m.user_id))'],
    array['(select max(public.hr_level_of(ps.user_id, ps.slot)) from public.player_state ps where ps.user_id = x.user_id)', 'public.hr_level_of(x.user_id, public.hr_social_slot(x.user_id))']] loop
    v_was := v_pair[1]; v_now := v_pair[2];
    if (length(v_def) - length(replace(v_def, v_was, ''))) <> length(v_was) then raise exception 'CLAN-LEVEL: hr_clan_roster does not hold % once', v_was; end if;
    v_def := replace(v_def, v_was, v_now);
  end loop;
  v_was := '  -- CLAN-BASICS (1572-clan-basics.sql)';
  if (length(v_def) - length(replace(v_def, v_was, ''))) <> length(v_was) then raise exception 'CLAN-LEVEL: hr_clan_roster does not hold its first note once'; end if;
  execute replace(v_def, v_was, '  -- CLAN-LEVEL (3262-clan-level-of-hero.sql): a row''s Level is the Level of the hero it names.' || chr(10) || v_was);
end $mig$;

-- ── §4 SELF-CHECK ── (played: tests/social-layer.mjs)
do $check$
begin
  if pg_get_functiondef('public.hr_clan_roster()'::regprocedure) ~ 'max\(public\.hr_level_of' then raise exception 'CLAN-LEVEL §4: the list still reads the account''s highest Level'; end if;
  if to_regrole('authenticated') is not null and not has_function_privilege('authenticated', 'public.hr_clan_roster()', 'execute') then raise exception 'CLAN-LEVEL §4: a player can no longer read the clan'; end if;
end $check$;
