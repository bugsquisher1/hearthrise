#!/bin/sh
# services/one-machine/backup-take.sh — beside the database, with PostgreSQL's own tools: every change as it is written (pg_receivewal, packed),
# and a full copy each night (pg_basebackup). backup.mjs locks both, sends them to another company and watches that they arrive.
#   NO ROOM    past BACKUP_DISK_MB, or on a nearly full disk, it stops reading: the database keeps the next 4 GB (compose.yml max_slot_wal_keep_size) and then lets go
#   LOST PLACE when the database let go, the place can't be had back: it takes a new one, marks the hole and asks for a full copy at once
# What it knows is in /backup/state, for the watch: full (no room), gap (when the hole began, and the first change file after it).
set -u
export PGHOST=${PGHOST:-db} PGPORT=${PGPORT:-6543} PGUSER=${PGUSER:-supabase_admin}
B=${BACKUP_AT:-/backup}; W=$B/wal; S=$B/state; REST=${BACKUP_REST:-5}
mkdir -p "$W" "$B/left" "$B/base" "$B/ask" "$S"
say() { echo "$(date -u +%FT%TZ) $*"; }
sql() { psql -d postgres -qXAtc "$1"; }
room() {
  [ "$(du -sm "$B" | cut -f1)" -lt "${BACKUP_DISK_MB:-10000}" ] && [ "$(df -P "$B" | awk 'NR==2{print int($3*100/($3+$4+1))}')" -lt "${BACKUP_DISK_FULL:-85}" ]
}
new_place() {
  sql "select pg_drop_replication_slot('backup') from pg_replication_slots where slot_name = 'backup' and not active" >/dev/null || return 1
  for f in "$W"/*.gz; do [ -e "$f" ] && mv "$f" "$B/left/"; done   # what was read is whole and still goes out
  rm -f "${W:?}"/*.partial
  sql "select pg_create_physical_replication_slot('backup', true)" >/dev/null || return 1
  from=$(sql "select pg_walfile_name(restart_lsn) from pg_replication_slots where slot_name = 'backup'") || return 1
  if [ -e "$S/began" ]; then echo "$(date -u +%Y%m%d-%H%M%S) $from" > "$S/gap"; : > "$B/ask/now"; say "THE DATABASE LET GO OF THE BACKUP'S PLACE: changes have a hole here, a full copy is next"; fi
  : > "$S/began"
}
changes() {
  while true; do
    if ! room; then [ -e "$S/full" ] || say "NO ROOM for more changes: waiting for the store"; : > "$S/full"; sleep "$REST"; continue; fi
    rm -f "${S:?}/full"
    place=$(sql "select coalesce((select coalesce(wal_status, 'new') from pg_replication_slots where slot_name = 'backup'), 'none')") || { sleep "$REST"; continue; }
    case $place in none|lost) new_place || { sleep "$REST"; continue; };; esac
    # --no-loop: left to itself it would ask for ever for changes the database no longer has, and nobody here would hear of it
    pg_receivewal --no-loop -D "$W" -S backup --compress=gzip:6 --no-password 2> "$S/why" & reader=$!
    while kill -0 $reader 2>/dev/null; do sleep "$REST"; room || kill -INT $reader 2>/dev/null; done
    wait $reader
    if grep -q "already been removed" "$S/why"; then new_place; fi
    say "changes stopped, trying again: $(tail -1 "$S/why" | cut -c1-200)"; sleep 1
  done
}
until pg_isready -q; do sleep 2; done
changes &
last=$(ls "$B/base" 2>/dev/null | grep -v tmp | tail -1 | cut -c1-8)
while true; do
  day=$(date -u +%Y%m%d)
  if { [ "$day" != "${last:-}" ] && [ "$(date -u +%H)" -ge "${BACKUP_HOUR:-9}" ]; } || [ -e "$B/ask/now" ] || [ -z "${last:-}" ]; then
    if [ "$(ls "$B/base" | grep -vc tmp)" -ge 2 ] || ! room; then sleep "$REST"; continue; fi   # two are waiting to leave already
    rm -f "${B:?}/ask/now"; at=$(date -u +%Y%m%d-%H%M%S); rm -rf "${B:?}"/base/*.tmp
    if pg_basebackup -D "$B/base/$at.tmp" -Ft -z -X fetch -c fast --no-password; then
      cp "${VAULT_KEY:-/custom/pgsodium_root.key}" "$B/base/$at.tmp/vault.key" && date -u +%Y%m%d-%H%M%S > "$B/base/$at.tmp/ended" && mv "$B/base/$at.tmp" "$B/base/$at" && last=$day && say "full copy $at"
    else say "full copy FAILED"; : > "$B/ask/now"; sleep 60; fi
  fi
  sleep "$REST"
done
