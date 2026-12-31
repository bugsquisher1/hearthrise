-- supabase/current/handle_new_user.sql: handle_new_user AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> handle_new_user

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $function$;
