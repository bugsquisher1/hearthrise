#!/bin/sh
# services/one-machine/restore.sh — the game back from the other company's bucket, onto an EMPTY machine (or a test one beside it).
#   sh restore.sh <.env file> ["2026-12-31 07:00:00+00"]      to that second; without it, to the last change that was sent
# The .env names the stack, the bucket and the passphrase. It refuses a stack that already has a database.
set -eu
env_file=$1; until=${2:-}
cd "$(dirname "$0")"
c() { docker compose --env-file "$env_file" --profile backup "$@"; }
stack=$(c config --format json | sed -n 's/^ *"name": "\([a-z]*\)",$/\1/p' | head -1)
[ -n "$stack" ] || { echo "no stack name in $env_file"; exit 2; }
if docker volume inspect "${stack}_data" >/dev/null 2>&1; then echo "$stack already has a database; nothing was touched"; exit 1; fi
start=$(date +%s)
c create db backup-send >/dev/null 2>&1
c run --rm --no-deps backup-send sh -c 'rm -rf /backup/restore && node /backup.mjs fetch /backup/restore'
docker run --rm -i -v "${stack}_data:/data" -v "${stack}_custom:/custom" -v "${stack}_backup:/backup:ro" -e UNTIL="$until" --user 0 --entrypoint sh supabase/postgres:17.6.1.136 -eu <<'IN'
[ -z "$(ls -A /data)" ] || { echo "the data folder is not empty"; exit 1; }
tar -xzf /backup/restore/base.tar.gz -C /data
cp /backup/restore/vault.key /custom/pgsodium_root.key; chown 100:101 /custom/pgsodium_root.key; chmod 640 /custom/pgsodium_root.key
{ echo "restore_command = 'cp /backup/restore/wal/%f %p'"; echo "recovery_target_action = 'promote'"; [ -z "$UNTIL" ] || echo "recovery_target_time = '$UNTIL'"; } > /data/postgresql.auto.conf
touch /data/recovery.signal; chown -R 100:101 /data; chmod 700 /data
IN
RESTORE_FROM=backup c up -d db >/dev/null 2>&1 || true
i=0; until c exec -T db psql -U supabase_admin -d postgres -qXAtc 'select 1 where not pg_is_in_recovery()' 2>/dev/null | grep -q 1; do i=$((i+1)); [ $i -lt 600 ] || { echo "it did not come up"; c logs --tail 20 db; exit 1; }; sleep 1; done
# the copy carries the lost machine's passwords: each part signs in with this one's
{ echo "\\getenv pw POSTGRES_PASSWORD"; for r in supabase_admin postgres authenticator supabase_auth_admin supabase_storage_admin pgbouncer; do echo "alter role $r password :'pw';"; done; } | c exec -T db psql -U supabase_admin -d postgres -qXAt -v ON_ERROR_STOP=1
# its scheduled jobs wait for move.mjs arrive, and its settings are this machine's again
c exec -T db psql -U supabase_admin -d postgres -qXAt -c 'alter system reset all' -c 'select pg_reload_conf()' -c "update cron.job set active = false" >/dev/null
echo "restored in $(( $(date +%s) - start )) s"
