#!/bin/sh
# services/one-machine/restore.sh — the game back from the other company's bucket, onto an EMPTY machine (or a test one beside it).
#   sh restore.sh <file> ["2026-12-31 07:00:00+00"]      to that second (any since the oldest full copy); without it, or with a second after them all, to the last change that was sent
# <file> is a recovery file (machine.mjs recovery): the machine's own keys then come out of the backup, into .env.<stack>. Or a whole .env, for a machine with new keys. It lies beside this script.
# Names in the file win over the backup's: STACK, GATE_PORT, PUBLIC_URL, SITE_URL. It refuses a stack that already has a database. A restore that fails removes what it made.
# A restored machine sends no backups of its own until it is told that it is the game now: `docker compose --env-file <file> --profile backup run --rm backup-send node /backup.mjs take-over`.
# Never for a test restore: the real game's machine would stop sending.
set -eu
env_file=$1; until=${2:-}
cd "$(dirname "$0")"
export ENV_FILE="$env_file"
c() { docker compose --env-file "$env_file" --profile backup "$@"; }
get() { sed -n "s/^$1='\(.*\)'$/\1/p" "$2" | tail -1; }
image=$(sed -n 's/^ *image: \(supabase\/postgres:.*\)$/\1/p' compose.yml | head -1)
stack=$(get STACK "$env_file"); stack=${stack:-hearthrise}
if docker volume inspect "${stack}_data" >/dev/null 2>&1; then echo "$stack already has a database; nothing was touched"; exit 1; fi
kept=$(for v in custom backup restore; do docker volume inspect "${stack}_$v" >/dev/null 2>&1 && echo "$v"; done || true); full=; feeder=
undo() {   # only what this run made: nothing of a machine that was here before
  [ -z "$feeder" ] || docker rm -f "$feeder" >/dev/null 2>&1 || true
  c rm -sf db >/dev/null 2>&1 || true
  for v in data custom backup restore; do echo "$kept" | grep -qx "$v" || docker volume rm "${stack}_$v" >/dev/null 2>&1 || true; done
  [ -z "$full" ] || rm -f "$full"
  docker network rm "${stack}_default" >/dev/null 2>&1 || true; echo "nothing of it was left behind"
}
trap undo EXIT; trap 'exit 1' INT TERM   # until it is up
start=$(date +%s)
c run --rm --no-deps -T backup-send node /backup.mjs base /restore "$until" 2>/dev/null || { echo "the full copy did not come"; exit 1; }
if [ -z "$(get POSTGRES_PASSWORD "$env_file")" ]; then   # a recovery file: this machine becomes the lost one, keys and all
  [ ! -e ".env.$stack" ] || { echo ".env.$stack is already there and stays as it is"; exit 1; }; full=.env.$stack
  ( umask 077; c run --rm --no-deps -T backup-send cat /restore/machine.env 2>/dev/null | grep -v -E "^(ENV_FILE|STACK|GATE_PORT)=" > "$full"
    echo "ENV_FILE='$full'" >> "$full"; grep -E "^(STACK|GATE_PORT|PUBLIC_URL|SITE_URL)=" "$env_file" >> "$full" )
  env_file=$full; export ENV_FILE="$env_file"
fi
c create db >/dev/null 2>&1
docker run --rm -i -v "${stack}_data:/data" -v "${stack}_custom:/custom" -v "${stack}_restore:/restore:ro" -e UNTIL="$until" --user 0 --entrypoint sh "$image" -eu <<'IN'
[ -z "$(ls -A /data)" ] || { echo "the data folder is not empty"; exit 1; }
tar -xzf /restore/base.tar.gz -C /data
cp /restore/vault.key /custom/pgsodium_root.key; chown 100:101 /custom/pgsodium_root.key; chmod 640 /custom/pgsodium_root.key
{ echo "restore_command = 'sh /restore-get.sh %f %p'"; echo "recovery_target_action = 'promote'"; [ -z "$UNTIL" ] || echo "recovery_target_time = '$UNTIL'"; } > /data/postgresql.auto.conf
touch /data/recovery.signal; chown -R 100:101 /data; chmod 700 /data
IN
feeder=$(c run -d --rm --no-deps backup-send node /backup.mjs feed /restore 2>/dev/null | tail -1)
c up -d db >/dev/null 2>&1 || true
db=$(c ps -aq db); i=0
until c exec -T db psql -U supabase_admin -d postgres -qXAtc 'select 1 where not pg_is_in_recovery()' 2>/dev/null | grep -q 1; do
  i=$((i+1))
  # the asked second is after the last change that was sent: PostgreSQL stops there; the end is what there is, so it goes to the end, and says so below
  if [ -n "$until" ] && docker logs "$db" 2>&1 | grep -q "recovery ended before configured recovery target was reached"; then
    asked=$until; until=; c stop -t 5 db >/dev/null 2>&1
    docker run --rm -v "${stack}_data:/data" --user 0 --entrypoint sed "$image" -i '/^recovery_target_time/d' /data/postgresql.auto.conf
    c up -d --force-recreate db >/dev/null 2>&1 || true; db=$(c ps -aq db)
  fi
  if [ $i -gt "${RESTORE_WAIT:-7200}" ] || [ "$(docker inspect "$db" -f '{{.RestartCount}}')" -gt 2 ]; then echo "IT DID NOT COME UP:"; docker logs "$db" 2>&1 | grep -E "FATAL|PANIC" | tail -3; docker logs --tail 3 "$feeder" 2>&1; exit 1; fi
  sleep 1
done
until c exec -T db psql -U supabase_admin -d postgres -qXAtc 'select 1' >/dev/null 2>&1; do sleep 1; done
# the copy carries the lost machine's passwords: each part signs in with this one's. A game that was closed when it was copied (move.mjs close) takes no change unless asked this way; arrive opens it
{ echo "\\getenv pw POSTGRES_PASSWORD"; for r in supabase_admin postgres authenticator supabase_auth_admin supabase_storage_admin pgbouncer; do echo "alter role $r password :'pw';"; done; } | c exec -T -e PGOPTIONS='-c default_transaction_read_only=off' db psql -U supabase_admin -d postgres -qXAt -v ON_ERROR_STOP=1
last=$(c exec -T db psql -U supabase_admin -d postgres -qXAtc "select pg_last_xact_replay_timestamp()")
newer=$(docker exec "$feeder" cat /restore/newer 2>/dev/null || true)
hole=$(docker exec "$feeder" cat /restore/hole 2>/dev/null || true)
# its scheduled jobs wait for move.mjs arrive, and its settings are this machine's again
c exec -T -e PGOPTIONS='-c default_transaction_read_only=off' db psql -U supabase_admin -d postgres -qXAt -c 'alter system reset all' -c 'select pg_reload_conf()' -c "update cron.job set active = false" -c "select pg_drop_replication_slot(slot_name) from pg_replication_slots where slot_name = 'backup'" >/dev/null
trap - EXIT; docker rm -f "$feeder" >/dev/null 2>&1; c run --rm --no-deps -T backup-send find /restore -mindepth 1 -delete >/dev/null 2>&1   # it held the machine's keys, open
[ -z "${asked:-}" ] || echo "NOTE: no change saved at $asked or later was ever sent. This is the game as it stood at the last one that was."
echo "restored in $(( $(date +%s) - start )) s; the last thing saved in it was at $last"
echo "It sends no backups yet. If it is the game from now on: docker compose --env-file $env_file --profile backup run --rm backup-send node /backup.mjs take-over"
[ -z "$newer" ] || echo "WARNING: a newer server took over the backups ($newer) and has no full copy there yet. This is the older server's game: what was played on the newer one is missing."
[ -z "$hole" ] || { echo "WARNING: the backup has a hole at $hole and newer changes after it. This is the game up to the hole."; exit 3; }
