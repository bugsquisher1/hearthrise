#!/bin/sh
# services/one-machine/backup-take.sh — beside the database, with PostgreSQL's own tools: every change as it is written (pg_receivewal),
# and a full copy each night (pg_basebackup). backup.mjs locks both and sends them to another company.
# The slot keeps what this has not read yet, up to 4 GB (compose.yml max_slot_wal_keep_size), so a stopped backup never fills the disk.
set -u
export PGHOST=db PGPORT=6543 PGUSER=supabase_admin
mkdir -p /backup/wal /backup/base /backup/ask
until pg_isready -q; do sleep 2; done
psql -d postgres -qXAtc "select pg_create_physical_replication_slot('backup', true) where not exists (select 1 from pg_replication_slots where slot_name = 'backup')"
( while true; do pg_receivewal -D /backup/wal -S backup --no-password; echo "changes stopped, trying again"; sleep 5; done ) &
last=$(ls /backup/base 2>/dev/null | grep -v tmp | tail -1 | cut -c1-8)
while true; do
  day=$(date -u +%Y%m%d)
  if { [ "$day" != "${last:-}" ] && [ "$(date -u +%H)" -ge "${BACKUP_HOUR:-9}" ]; } || [ -e /backup/ask/now ] || [ -z "${last:-}" ]; then
    rm -f /backup/ask/now; at=$(date -u +%Y%m%d-%H%M%S); rm -rf /backup/base/*.tmp
    if pg_basebackup -D "/backup/base/$at.tmp" -Ft -z -X fetch -c fast --no-password; then
      cp /custom/pgsodium_root.key "/backup/base/$at.tmp/vault.key" && mv "/backup/base/$at.tmp" "/backup/base/$at" && last=$day && echo "full copy $at"
    else echo "full copy FAILED"; sleep 60; fi
  fi
  sleep 5
done
