-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2121-text-cost.sql — THE TEXT RULES READ A LINE ONCE AND A NAME TO ITS 200TH LETTER
--
-- STATUS: supabase/migration-notes/2121-text-cost.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1340-chat-clean-invisible.sql, 1129-clan-review-d.sql, 2026-11-15-preset-names.sql and 2027-03-13-gm-tools.sql, whose bodies this
--   splices (md5 pinned before and after). It does not touch hr_gm_open or hr_gm_close.
-- ON THE PRE-EA SECURITY LIST (docs/design/redesign/13-security-list.md, S-321).
--
-- THE RULES, unchanged in what they answer:
--   hr_chat_clean             a line keeps its first wide glyph and no other. That step now reads the line once: everything up to the first one stays,
--                             and every later one goes. Same letters out for every line (tests/prelaunch-server.mjs PS-COST holds the old body beside it).
--   hr_gm_reason              cleans the reason once and measures that.
--   hr_validate_display_name  a name is 3 to 20 letters, so one typed longer than 200 is `long` before anything else is asked. Every name door asks it.
--   hr_setup_name, hr_clan_name_check, hr_clan_found
--                             read the first 200 letters typed (a loadout's name is at most 24, a clan's 24), as hr_storage_chest_name does.
-- WHAT A PLAYER SEES: nothing. The name boxes stop at their own length; no answer's code changes.
-- NOT CHANGED: any word list, any limit a name or a line must meet, any rate limit, any grant.
-- CONCURRENCY, LOCKS: none in any of the six. EDGE: none. CLIENT: either.
-- ROLLBACK: put the pieces of §1 back (it holds both texts).
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_chat_clean(text)', '54b3fec12afa8c6e1a01f67d2b9886cf', '03268df98c76cc3bac9a596c4b79acb3'),
    ('public.hr_gm_reason(text)', 'b1fb5e496db221ce4d3fe3b063c2bb10', '590c3790a24f6924ac427dd5332fab7d'),
    ('public.hr_validate_display_name(text)', '348ea06c6aa79fdb91adadfcb1cf4ebf', 'f888b53fa0328975f20dcedcbf580727'),
    ('public.hr_setup_name(text)', '40891c96bc98a02ef00c957aec8b60fa', '08429973a0da11e97d002b8e76f47291'),
    ('public.hr_clan_name_check(text,text)', 'dbf320cb413a9c6299d4b9545d8762df', '5b2e9a7145161ede89a34bd9b5afb063'),
    ('public.hr_clan_found(integer,text,text,text,bigint,uuid)', 'c14a1364e9af9e4e5203bbeb834003bb', '5612f964209cafcdacd30fe0328128ac')) q(sig, pre, post) loop
    select replace(pg_get_functiondef(f.sig::regprocedure), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 = f.post;   -- a second apply changes nothing
    if v_md5 is distinct from f.pre then raise exception 'TEXT-COST: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      ('public.hr_chat_clean(text)',
       $o$  v := regexp_replace(v, '(?<=' || c_wide || '.*)' || c_wide, '', 'g');
$o$,
       $n$  -- TEXT-COST (2121-text-cost.sql): the line keeps its first and no other, read once: all of it up to that one, then the rest without any
  v := left(v, regexp_instr(v, c_wide)) || regexp_replace(substr(v, regexp_instr(v, c_wide) + 1), c_wide, '', 'g');
$n$),
      ('public.hr_gm_reason(text)',
       $o$  select case when length(public.hr_chat_clean(p_reason)) between 3 and 200 then public.hr_chat_clean(p_reason) end
$o$,
       $n$  -- TEXT-COST (2121-text-cost.sql): cleaned once (`offset 0` keeps the planner from writing the call out twice)
  select case when length(r.v) between 3 and 200 then r.v end from (select public.hr_chat_clean(p_reason) as v offset 0) r
$n$),
      ('public.hr_validate_display_name(text)',
       $o$begin
  v_name := btrim($o$,
       $n$begin
  -- TEXT-COST (2121-text-cost.sql): a name is at most 20 letters, so this much typed is too long whatever its spaces
  if length(p_name) > 200 then return jsonb_build_object('ok', false, 'reason', 'long'); end if;
  v_name := btrim($n$),
      ('public.hr_setup_name(text)',
       $o$regexp_replace(coalesce(p_name, ''), $o$, $n$regexp_replace(left(coalesce(p_name, ''), 200), $n$),
      ('public.hr_clan_name_check(text,text)',
       $o$regexp_replace(coalesce(p_name, ''), $o$, $n$regexp_replace(left(coalesce(p_name, ''), 200), $n$),
      ('public.hr_clan_found(integer,text,text,text,bigint,uuid)',
       $o$regexp_replace(coalesce(p_name, ''), $o$, $n$regexp_replace(left(coalesce(p_name, ''), 200), $n$)) q(sig, was, now) where q.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
        raise exception 'TEXT-COST: % does not hold this text exactly once: %', f.sig, left(r.was, 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 is distinct from f.post then raise exception 'TEXT-COST: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED: what each rule answers. No row is written. ──
do $chk$
declare
  c_w constant text := chr(65021); v_long text := repeat('Bo ', 100000); r record; v text; j jsonb;
begin
  for r in select * from (values
      ('no wide glyph', 'Hello there', 'Hello there'), ('one', 'a' || c_w || 'b', 'a' || c_w || 'b'), ('two', 'a' || c_w || 'b' || c_w || 'c', 'a' || c_w || 'bc'),
      ('two kinds', chr(65018) || ' x ' || chr(73728) || 'y', chr(65018) || ' x y'), ('over a line break', c_w || chr(10) || c_w || 'z', c_w || ' z'),
      ('a tower between them', 'Z' || repeat(chr(769) || chr(770) || c_w, 20), 'Z' || chr(769) || chr(770) || c_w || chr(769) || chr(770)),
      ('4,000 of them', repeat(c_w, 4000), c_w), ('empty', '', ''), ('none given', null, '')) q(name, body, want) loop
    v := public.hr_chat_clean(r.body);
    if v is distinct from r.want then raise exception 'text-cost: hr_chat_clean (%) answered %, want %', r.name, left(v, 60), left(r.want, 60); end if;
  end loop;
  if public.hr_gm_reason('  two  words ') is distinct from 'two words' or public.hr_gm_reason('ab') is not null or public.hr_gm_reason(repeat('a', 201)) is not null
     or public.hr_gm_reason(null) is not null then raise exception 'text-cost: hr_gm_reason answers another rule'; end if;
  j := public.hr_validate_display_name(v_long);
  if j->>'reason' is distinct from 'long' then raise exception 'text-cost: a long name answered %', j; end if;
  if public.hr_validate_display_name('  Mossy   Finch ')->>'name' is distinct from 'Mossy Finch' or public.hr_validate_display_name(null)->>'reason' is distinct from 'short' then
    raise exception 'text-cost: hr_validate_display_name answers another rule'; end if;
  if public.hr_setup_name('  Bow   run ') is distinct from 'Bow run' or public.hr_setup_name(v_long) is not null then raise exception 'text-cost: hr_setup_name answers another rule'; end if;
end $chk$;
