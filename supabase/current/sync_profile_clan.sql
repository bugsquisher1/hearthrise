-- supabase/current/sync_profile_clan.sql: sync_profile_clan AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> sync_profile_clan

CREATE OR REPLACE FUNCTION public.sync_profile_clan()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if (tg_op = 'INSERT') then
    update public.profiles set clan_id = new.clan_id where id = new.user_id;
    return new;
  elsif (tg_op = 'DELETE') then
    update public.profiles set clan_id = null where id = old.user_id;
    return old;
  end if;
  return null;
end $function$;
