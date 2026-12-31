-- Runs once, on an empty data folder, as the database's owner: what Supabase's own setup adds for live updates.
create schema if not exists _realtime;
alter schema _realtime owner to supabase_admin;
create extension if not exists pg_net;
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all on all tables in schema cron to postgres;
