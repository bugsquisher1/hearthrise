-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1134-name-confusables.sql — A STAFF WORD WRITTEN WITH LOOK-ALIKE LETTERS IS STILL A STAFF WORD: "Garne Master" IS
--   "Game Master" (lane/qa16-server, backend-architect, 2026-12-04; QA pass 16 player A, item 3, P3; EA Security list S-66).
--
-- STATUS: supabase/migration-notes/1134-name-confusables.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1129-clan-review-d.sql, whose hr_name_reserved it restates whole
--   (PINNED in §0). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE BUG (QA pass 16 player A, build c81f6b9891) ──────────────────────────
-- The hero name "Garne Master" was accepted. 1129's rule reads every word and the whole name through the name fold (hr_name_fold: case,
-- accents, Cyrillic and Greek look-alikes, 0 3 4 5 7 9 @ $ ! | + 8 as letters), so M0D and H3arthrise were caught; but two letters that
-- read as one ("rn" is "m", "vv" is "w") and the i that reads as l ("Offlcial", "Officia1": 1 folds to i, never to l) were not, and a
-- clan tag was read only as typed ("5TAF" passed where "STAF" is reserved).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- §1 hr_name_skeleton(p_folded text) -> text   NEW, IMMUTABLE, owner-only. A folded name (hr_name_fold's output: a-z only) read as it
--    LOOKS: "rn" -> "m", "vv" -> "w", then every "i" -> "l" (so i, l, 1, | and ! read alike). Two names with one skeleton look alike.
-- §2 hr_name_reserved(p_text, p_tag) RESTATED WHOLE (marker NAME-CONFUSABLES): for the STAFF WORDS ONLY the comparison is by skeleton:
--      "game master" or "hearthrise" anywhere in the folded name's skeleton;
--      the WHOLE name, folded, whose skeleton is a staff word's (a look-alike from another script is read whole: the word split reads
--        ASCII letters; the charset refuses those letters before any name is written anyway);
--      ANY WORD whose folded skeleton is a staff word's skeleton (the word list and the splits are 1129's);
--      a clan TAG whose folded skeleton is a reserved tag's (as well as the tag as typed).
--    The WHOLE-NAME list (null, undefined, anonymous, adventurer, server ...) and the "g m" token stay as 1129 reads them: the skeleton
--    is for the staff words, so a plain name that only looks like a system word is not swept up.
-- WHO READS IT: every name another player sees, as in 1129: heroes, accounts and recruits through hr_validate_display_name; clans through
--    hr_clan_name_fault and the clans and display_names triggers (hr_name_guard). No caller changes.
-- REFUSAL CODES NEW: none (hr_validate_display_name answers reason reserved; a clan name_reserved or tag_reserved; a write 23514).
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Pure functions, no state. A second apply is byte-identical (create or replace, the pin reads this file's marker). A name already held
-- that this rule now refuses stays held (the rule reads a name when it is written: a new name, a rename, a founding).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Shrinks: look-alike staff names and tags no longer reach other players. No client verb, grant, table or column; both functions are
--   owner-only (asserted in §4). Not a money surface; on the EA Security list beside 1129 (13-security-list.md S-66).
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- None per tick or settle: one more replace/translate a word on a name check (rate-gated writes: a name, a rename, a founding).
--
-- EDGE: none. CLIENT: none.
-- GUARDS: tests/social-layer.mjs SL-NAMES (the look-alikes refused as a hero, a clan and a tag, every door; the controls pass) and this
--   file's §4.
-- REVERSIBLE: restate hr_name_reserved from 1129-clan-review-d.sql (md5 13ebec6f), then drop hr_name_skeleton. No row moves.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_src text;
begin
  if to_regprocedure('public.hr_name_fold(text)') is null or to_regprocedure('public.hr_canon_display_name(text)') is null then
    raise exception 'PRECONDITION: hr_name_fold and hr_canon_display_name are missing'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_name_reserved(text,boolean)');
  if v_src is null or (md5(v_src) <> '13ebec6f39e1c412e06e05714edefd83' and strpos(v_src, 'NAME-CONFUSABLES (1134') = 0) then
    raise exception 'PIN: hr_name_reserved is not 1129-clan-review-d.sql''s (13ebec6f) or this file''s. Re-cut this file.'; end if;
end $mig$;

-- ── §1 THE SKELETON ──────────────────────────────────────────────────────────
create or replace function public.hr_name_skeleton(p_folded text)
returns text language sql immutable parallel safe set search_path = pg_catalog as $fn$
  -- NAME-CONFUSABLES (1134-name-confusables.sql): a folded name (a-z) read as it looks: rn is m, vv is w, i is l.
  select translate(replace(replace(coalesce(p_folded, ''), 'rn', 'm'), 'vv', 'w'), 'i', 'l')
$fn$;
revoke all on function public.hr_name_skeleton(text) from public, anon, authenticated, service_role;

-- ── §2 THE STAFF WORDS, READ AS THEY LOOK (RESTATED WHOLE: 1129-clan-review-d.sql's body + NAME-CONFUSABLES) ──
create or replace function public.hr_name_reserved(p_text text, p_tag boolean default false)
returns boolean language plpgsql immutable parallel safe set search_path = public, pg_catalog as $fn$
declare
  -- CLAN-REVIEW-D (1129-clan-review-d.sql, Security D-2): the staff and system words no name another player sees may carry.
  -- NAME-CONFUSABLES (1134-name-confusables.sql; QA pass 16: "Garne Master" was a hero): the staff words, the staff names and the tags
  -- are compared by SKELETON (hr_name_skeleton over the fold: rn is m, vv is w, i is l), so a look-alike spelling reads as the word.
  -- WHOLE NAMES (2026-08-08-unique-names.sql, 2026-10-11): the name with its separators removed is one of these.
  c_whole constant text[] := array['admin', 'administrator', 'moderator', 'moderators', 'mod', 'gm', 'gamemaster', 'hearthrise', 'system',
                                   'server', 'support', 'staff', 'dev', 'developer', 'null', 'undefined', 'anonymous', 'adventurer'];
  -- STAFF WORDS: any one WORD of the name is one of these.
  c_staff constant text[] := array['admin', 'admins', 'administrator', 'administrators', 'adm', 'admn', 'moderator', 'moderators', 'mod',
                                   'mods', 'gm', 'gms', 'staff', 'support', 'system', 'sys', 'sysop', 'dev', 'devs', 'developer', 'developers',
                                   'official', 'officials', 'hearthrise', 'hr'];
  -- TAGS: a clan's two to four letters that read as staff beyond the words above.
  c_tags constant text[] := array['STAF', 'STF', 'SUPP', 'SPRT', 'OFCL', 'OFFL', 'ADMI', 'ADMS', 'SYSO', 'HRS', 'GMZ', 'MODZ', 'DEVZ'];
  v_raw   text := coalesce(p_text, '');
  v_canon text := public.hr_canon_display_name(v_raw);
  v_split text;
  v_staff text[];
begin
  if regexp_replace(v_canon, '\s+', '', 'g') = '' then return false; end if;
  -- the staff words as they look (the list's own skeletons: hearthrise is hearthrlse, official is offlclal)
  select array_agg(public.hr_name_skeleton(w)) into v_staff from unnest(c_staff) w;
  if p_tag and (upper(btrim(v_raw)) = any (c_tags)
                or public.hr_name_skeleton(public.hr_name_fold(v_raw)) in (select public.hr_name_skeleton(lower(t)) from unnest(c_tags) t)) then
    return true; end if;
  if regexp_replace(v_canon, '\s+', '', 'g') = any (c_whole) then return true; end if;
  -- the Game Master's plate and the game's own name, anywhere, read through the fold as they look (H3arthrise, Garne Mast3r); "G M", "G.M."
  if public.hr_name_skeleton(public.hr_name_fold(v_raw)) ~ '(gamemaster|hearthrlse)' or v_canon ~ '(^| )g ?m( |$)' then return true; end if;
  -- ...and the whole name, folded, as a staff word: the word split below reads ASCII letters, so a look-alike from another script
  -- (Cyrillic "Аdmin", which the charset refuses before any name is written) is read whole here
  if public.hr_name_skeleton(public.hr_name_fold(v_raw)) = any (v_staff) then return true; end if;
  -- every WORD: split at separators, at camelCase and an acronym's end (GMBob is GM Bob), and (second pass) at digits; each folded and read
  -- as it looks. A digit never splits the first pass, so leet stays one word (M0D, 4DM1N); the second pass reads Mod1 as Mod.
  v_split := regexp_replace(regexp_replace(v_raw, '([a-z])([A-Z])', '\1 \2', 'g'), '([A-Z])([A-Z][a-z])', '\1 \2', 'g');
  return exists (
    select 1
      from (select regexp_split_to_table(v_split, '[^A-Za-z0-9@$!|+]+') as w
            union
            select regexp_split_to_table(v_split, '[^A-Za-z]+')) t
     where t.w <> '' and public.hr_name_skeleton(public.hr_name_fold(t.w)) = any (v_staff));
end $fn$;
revoke all on function public.hr_name_reserved(text, boolean) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, nothing written ──────────────────
-- (a) the shape: the restated body is this file's; both functions run for no client role and no engine; hygiene STRICT green
-- (b) ★ THE QA REPRO: "Garne Master" is refused as a hero name (reserved) and as a clan name (name_reserved); each look-alike of a staff
--     word is refused (rn, i for l, 1 for l, 0, 4, 5; Cyrillic by the charset and by the rule), a look-alike tag ("5TAF", "0FCL") is tag_reserved
-- (c) the controls: names that only share letters with a staff word pass as a hero and as a clan (Garnet, Bernard, Lilian, Arnold ...)
do $chk$
declare v_f text; v_r text; v_n text; v jsonb;
begin
  -- (a)
  if strpos((select replace(prosrc, chr(13), '') from pg_proc where oid = 'public.hr_name_reserved(text,boolean)'::regprocedure), 'NAME-CONFUSABLES (1134') = 0 then
    raise exception 'name-confusables §4(a): hr_name_reserved is not this file''s body'; end if;
  foreach v_f in array array['public.hr_name_reserved(text,boolean)', 'public.hr_name_skeleton(text)'] loop
    foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine'] loop
      if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, v_f, 'execute') then
        raise exception 'name-confusables §4(a): % is executable by %', v_f, v_r; end if;
    end loop;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  -- (b) THE QA REPRO and its class
  foreach v_n in array array['Garne Master', 'GarneMaster', 'Hearthrlse', 'Heart Hrlse', 'Adrnin', 'Admln', 'Rnod', 'Offlcial Bob', 'Officia1',
                             'Deve1oper', 'Grn Bob', 'Moder4tor', '5upport', 'Sy5op', 'Gamernaster', 'Systern'] loop
    v := public.hr_validate_display_name(v_n);
    if coalesce(v->>'reason', '') <> 'reserved' then raise exception 'name-confusables §4(b): the hero name "%" answered %', v_n, v; end if;
    if public.hr_clan_name_fault(v_n, 'PIV') is distinct from 'name_reserved' then
      raise exception 'name-confusables §4(b): the clan "%" answered %', v_n, public.hr_clan_name_fault(v_n, 'PIV'); end if;
  end loop;
  -- a Cyrillic look-alike never reaches a name at all (the charset refuses it first), and the rule reads it as the word anyway
  if coalesce(public.hr_validate_display_name(U&'\0410dmin')->>'ok', '') = 'true' or public.hr_clan_name_fault(U&'\0410dmin', 'PIV') is null
     or not public.hr_name_reserved(U&'\0410dmin') or not public.hr_name_reserved(U&'G\0430rne M\0430ster') then
    raise exception 'name-confusables §4(b): a Cyrillic look-alike passed'; end if;
  foreach v_n in array array['5TAF', '0FCL', 'OFCI', 'HR5', '5UPP'] loop
    if public.hr_clan_name_fault('Probe Iron Vale', v_n) is distinct from 'tag_reserved' then
      raise exception 'name-confusables §4(b): the tag [%] answered %', v_n, public.hr_clan_name_fault('Probe Iron Vale', v_n); end if;
  end loop;
  -- (c) the controls
  foreach v_n in array array['Garnet', 'Bernard', 'Lilian', 'Arnold', 'Vivienne', 'Mirna', 'Kornelia', 'Devon', 'Stafford', 'Modesty',
                             'Hrothgar', 'Sigmund', 'Admiral Vane', 'Gamekeeper'] loop
    v := public.hr_validate_display_name(v_n);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'name-confusables §4(c): the clean hero name "%" answered %', v_n, v; end if;
    if public.hr_clan_name_fault(v_n || ' Hall', 'PIV') is not null then
      raise exception 'name-confusables §4(c): the clean clan "% Hall" answered %', v_n, public.hr_clan_name_fault(v_n || ' Hall', 'PIV'); end if;
  end loop;
  raise notice 'name-confusables: a staff word in look-alike letters is still a staff word; clean names pass; all green';
end $chk$;
