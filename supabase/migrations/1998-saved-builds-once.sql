-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1998-saved-builds-once.sql: GOING BACK TO A SAVED BUILD KEEPS NO SECOND COPY OF IT
--
-- STATUS: supabase/migration-notes/1998-saved-builds-once.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1946-talent-roads.sql (whose hr_talent_build_use this splices).
--
-- WHY (the review, 2026-12-24): a hero with a Sword build and a Staff build who switched there and back got "Build 3" and "Build 4", copies nobody asked
--   for. A press keeps what it is about to replace; the build it puts on was never looked at, so the Sword Roads it was putting back on were saved again.
-- RULE: the Roads of the weapon type it goes to are not kept when the build it puts on holds every step, rank and pick of them, and the build it leaves is of
--   another weapon type with a point spent, so that one's own keep saves the Hearth. Anything learned that the build lacks is still saved first.
-- FUNCTIONS: hr_talent_build_use (spliced after one line). SECURITY: it writes fewer rows, so it can only give fewer free returns (hr_talent_copied), never more.
-- EDGE: none reads it. REVERSIBLE: the splice undone. No table, no row; copies already made stay until their player deletes them.
-- ════════════════════════════════════════════════════════════════════════
do $mig$
declare
  c_fn   constant regprocedure := 'public.hr_talent_build_use(integer,integer,bigint,uuid)';
  c_mark constant text := 'SAVED-BUILDS-ONCE (1998-saved-builds-once.sql)';
  c_pin  constant text := '71fad1756bc99c1063a1e56f824ec52b';
  c_find constant text := $o$  select count(*) into v_new from unnest(v_lost) w where public.hr_talent_keep(v_uid, p_slot, s, w, null, p_id, false) = 0;$o$;
  c_new  constant text := $n$  -- SAVED-BUILDS-ONCE (1998-saved-builds-once.sql): the Roads it goes to, all in the build it puts on, are no loss; the build it leaves keeps the Hearth
  if exists (select 1 from public.hero_talent_builds x where x.user_id = v_uid and x.slot = p_slot and x.id = (s->>'active')::int and x.weapon <> b.weapon
              and coalesce(public.hr_talent_spent(s->'weapons'->x.weapon), 0) > 0)
     and public.hr_talent_grown(s->'weapons'->b.weapon->'steps', b.build->'steps') and public.hr_talent_grown(s->'weapons'->b.weapon->'bonus', b.build->'bonus')
     and coalesce(b.build->'picks', '{}'::jsonb) @> coalesce(s->'weapons'->b.weapon->'picks', '{}'::jsonb)
     and coalesce(b.build->'both', '[]'::jsonb) @> coalesce(s->'weapons'->b.weapon->'both', '[]'::jsonb) then
    v_lost := array_remove(v_lost, b.weapon);
  end if;
$n$;
  v_def text := replace(pg_get_functiondef('public.hr_talent_build_use(integer,integer,bigint,uuid)'::regprocedure), chr(13), ''); v_md5 text; v_n int;
begin
  if strpos(v_def, c_mark) > 0 then return; end if;
  v_md5 := md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g'));
  if v_md5 <> c_pin then raise exception 'PIN: % is not the image this file was cut from: md5 % - another file moved it; re-derive', c_fn, v_md5; end if;
  v_n := (length(v_def) - length(replace(v_def, c_find, ''))) / length(c_find);
  if v_n <> 1 then raise exception 'SPLICE: % holds the count''s line % times', c_fn, v_n; end if;
  execute replace(v_def, c_find, c_new || c_find);
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4): the line is in once, the grants stand (the press itself: tests/talent-roads.mjs TR-SWITCH) ──
do $chk$
begin
  if (select count(*) from pg_proc p where p.oid = 'public.hr_talent_build_use(integer,integer,bigint,uuid)'::regprocedure and p.prosrc like '%SAVED-BUILDS-ONCE (1998%') <> 1 then
    raise exception 'VERIFY: the press does not hold the build''s own line'; end if;
  if has_function_privilege('anon', 'public.hr_talent_build_use(integer,integer,bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_talent_build_use(integer,integer,bigint,uuid)', 'execute') then raise exception 'VERIFY: hr_talent_build_use has the wrong client grants'; end if;
end $chk$;
