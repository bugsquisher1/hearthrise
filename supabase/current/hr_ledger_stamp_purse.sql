-- supabase/current/hr_ledger_stamp_purse.sql: hr_ledger_stamp_purse AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_ledger_stamp_purse

CREATE OR REPLACE FUNCTION public.hr_ledger_stamp_purse()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v bigint;
begin
  if new.folded is not null then return new; end if;   -- HOURLY-JOURNAL (1047): an hour row keeps its last row's purse
  if coalesce(new.gold, 0) = 0 and new.purse is null then return new; end if;
  select w.gold into v from public.account_wallet w where w.user_id = new.user_id;
  if v is null or (new.purse is not null and new.purse <> v) then
    perform public.hr_reject('ledger_purse', jsonb_build_object('gold', new.gold, 'purse', new.purse, 'wallet', v,
      'intent', left(coalesce(new.intent, ''), 64)));
  end if;
  new.purse := v;
  new.gold_kind := coalesce(new.gold_kind, public.hr_gold_kind(new.kind, new.intent, new.session_id));
  return new;
end $function$;
