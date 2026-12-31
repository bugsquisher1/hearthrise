-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3391-mace-swing-chat.sql: THE CLAN CHAT CALLS THE RAT KING'S MACE BY ITS NEW NAME
--
-- STATUS: supabase/migration-notes/3391-mace-swing-chat.sql.json (STAGED until the Coordinator applies it).
-- WHY: he has no tail, and his attack is a mace brought down in front of him, so Tail Lash is Mace Swing in the game (src/data/foe-attacks.js, monster-spells.js).
--   The clan's chat line for a Broken attack spells the name in SQL (2785-clan-boss.sql hr_clan_boss_tick): that one word is spliced. No id changes.
-- WHERE: after 2785-clan-boss.sql. FUNCTION: hr_clan_boss_tick(), one string.
-- SECURITY: no gold, item, XP or rank moves; the function keeps its owner, search_path and grants.
-- EDGE-ORDER: with the engine that says Mace Swing, either side of it. REVERSIBLE: splice the word back.
-- ════════════════════════════════════════════════════════════════════════
do $mig$
declare
  c_sig  constant regprocedure := 'public.hr_clan_boss_tick()'::regprocedure;
  c_find constant text := $o$else 'Tail Lash' end$o$;
  c_repl constant text := $n$else 'Mace Swing' end$n$;
  v_def text := replace(pg_get_functiondef(c_sig), chr(13), ''); v_acl text; v_n int;
begin
  if strpos(v_def, c_repl) = 0 then
    v_n := (length(v_def) - length(replace(v_def, c_find, ''))) / length(c_find);
    if v_n <> 1 then raise exception 'SPLICE: hr_clan_boss_tick names the attack % times', v_n; end if;
    select proacl::text into v_acl from pg_proc where oid = c_sig;
    execute replace(v_def, c_find, c_repl);
    if (select proacl::text from pg_proc where oid = c_sig) is distinct from v_acl then raise exception 'mace-swing §4: the grants moved'; end if;
  end if;
  -- §4
  v_def := pg_get_functiondef(c_sig);
  if strpos(v_def, c_repl) = 0 or strpos(v_def, 'Tail Lash') > 0 then raise exception 'mace-swing §4: the chat still says Tail Lash'; end if;
end $mig$;
