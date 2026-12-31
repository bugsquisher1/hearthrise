-- supabase/current/hr_validate_display_name.sql: hr_validate_display_name AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_validate_display_name

CREATE OR REPLACE FUNCTION public.hr_validate_display_name(p_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_name  text;
  v_canon text;
begin
  -- TEXT-COST (2121-text-cost.sql): a name is at most 20 letters, so this much typed is too long whatever its spaces
  if length(p_name) > 200 then return jsonb_build_object('ok', false, 'reason', 'long'); end if;
  v_name := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  if length(v_name) < 3  then return jsonb_build_object('ok', false, 'reason', 'short');   end if;
  if length(v_name) > 20 then return jsonb_build_object('ok', false, 'reason', 'long');    end if;
  -- Hyphen is LAST in the bracket expression so it is a literal, not a range.
  if v_name !~ '^[A-Za-z0-9][A-Za-z0-9 _''’.-]*[A-Za-z0-9]$' then
    return jsonb_build_object('ok', false, 'reason', 'charset');
  end if;
  v_canon := public.hr_canon_display_name(v_name);
  if length(v_canon) < 3 then return jsonb_build_object('ok', false, 'reason', 'short'); end if;
  -- CLAN-REVIEW-D (1129-clan-review-d.sql, Security D-2): the staff and system words, whole or as any word of the name, the same rule a
  -- clan's name and tag answer to. Was a whole-name list here (2026-08-08) and the GM plate (2027-03-13): "Hearthrise Staff" passed.
  if public.hr_name_reserved(v_name) then
    return jsonb_build_object('ok', false, 'reason', 'reserved');
  end if;
  -- (2026-10-11) THE PLACEHOLDER SHAPE IS THE MODERATOR'S. `Adventurer-1234` is
  -- what hr_mod_force_rename assigns; a player wearing one by choice would read
  -- as moderated, and a player keeping theirs would never leave the rename.
  if regexp_replace(v_canon, '\s+', '', 'g') ~ '^adventurer[0-9]+$' then
    return jsonb_build_object('ok', false, 'reason', 'reserved');
  end if;
  -- (2026-10-11) CONTENT. No stem, no name, no canonical in the answer.
  if public.hr_name_blocked(v_name) then
    return jsonb_build_object('ok', false, 'reason', 'blocked');
  end if;
  return jsonb_build_object('ok', true, 'name', v_name, 'canonical', v_canon);
end $function$;
