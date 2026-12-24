-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1997-runes-out-renamed.sql: A HUNT THAT LEAVES ON EMPTY RUNES ENDS UNDER THE SPELL'S NEW NAME TOO
--
-- STATUS: supabase/migration-notes/1997-runes-out-renamed.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1931 (hr_hunt_abilities.takes) and 1933 (the server's own bar takes the new names).
--
-- WHY (the review, 2026-12-24): a bar saved before the weapon types had their own abilities still names the shared one (Flame Strike). The engine
--   plays the one that took its place (Kindled Edge) and says that name when a "Leave the hunt" slot runs dry. This proof read the saved bar's own
--   words, so it refused the end, six saves in a row, and the hunt was forfeited with its last window unpaid.
-- RULE: the saved slot and the spell that ran dry are the same slot when they are one ability, or both took over from one (hr_hunt_abilities.takes).
-- FUNCTIONS: hr_hunt_settle_session (spliced on one line). SECURITY: it can only accept an END, and the bag is still asked for a rune left.
-- EDGE: either order. REVERSIBLE: the splice undone. No table, no row.
-- ════════════════════════════════════════════════════════════════════════
do $mig$
declare
  c_fn   constant regprocedure := 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)';
  c_mark constant text := 'RUNES-OUT-RENAMED (1997-runes-out-renamed.sql)';
  c_pin  constant text := '76987201da846704a5ce6ca635aa4ee0';
  c_find constant text := $o$where jsonb_typeof(e) = 'object' and e->'action'->>'id' = p_delta->'ended'->>'ability'$o$;
  c_repl constant text := $n$where jsonb_typeof(e) = 'object'
                                      -- RUNES-OUT-RENAMED (1997-runes-out-renamed.sql): the slot's own ability, or one that took over from the same one
                                      and (e->'action'->>'id' = p_delta->'ended'->>'ability'
                                           or exists (select 1 from public.hr_hunt_abilities a join public.hr_hunt_abilities z on coalesce(z.takes, z.ability_id) = coalesce(a.takes, a.ability_id)
                                                       where a.ability_id = e->'action'->>'id' and z.ability_id = p_delta->'ended'->>'ability'))$n$;
  v_def text := replace(pg_get_functiondef('public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure), chr(13), ''); v_md5 text; v_n int;
begin
  if strpos(v_def, c_mark) > 0 then return; end if;
  v_md5 := md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g'));
  if v_md5 <> c_pin then raise exception 'PIN: % is not the image this file was cut from: md5 % - another file moved it; re-derive', c_fn, v_md5; end if;
  v_n := (length(v_def) - length(replace(v_def, c_find, ''))) / length(c_find);
  if v_n <> 1 then raise exception 'SPLICE: % holds the slot''s line % times', c_fn, v_n; end if;
  execute replace(v_def, c_find, c_repl);
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4): the line is in once, and Flame Strike's slot answers for Kindled Edge and not for Firepot ──
do $chk$
declare v_n int; v_same int; v_other int;
begin
  select count(*) into v_n from pg_proc p where p.oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure and p.prosrc like '%RUNES-OUT-RENAMED (1997%';
  if v_n <> 1 then raise exception 'VERIFY: the settle does not hold the renamed slot''s line'; end if;
  select count(*) filter (where z.ability_id = 'kindled_edge'), count(*) filter (where z.ability_id = 'firepot') into v_same, v_other
    from public.hr_hunt_abilities a join public.hr_hunt_abilities z on coalesce(z.takes, z.ability_id) = coalesce(a.takes, a.ability_id) where a.ability_id = 'flame_strike';
  if v_same <> 1 or v_other <> 0 then raise exception 'VERIFY: Flame Strike answers for Kindled Edge % times and for Firepot % times', v_same, v_other; end if;
end $chk$;
