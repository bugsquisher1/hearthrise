#!/bin/bash
# dbrun.sh <template db> <worker args...>: clone, run one or more workers, read what PostgreSQL itself spent, audit, keep the clone's hash.
set -e; cd "$(dirname "$0")"; TPL=$1; shift; D=run_$$_$RANDOM; P="psql -h 127.0.0.1 -p 55417 -U postgres -XAtq"
$P -c "create database $D template $TPL" ; $P $D -c "create extension if not exists pg_stat_statements" >/dev/null 2>&1 || true
pgcpu() { for p in $(pgrep -x postgres); do awk '{print $14+$15+$16+$17}' /proc/$p/stat 2>/dev/null; done | awk '{s+=$1} END{print s*10}'; }
stat() { $P $D -c "select (select wal_bytes from pg_stat_wal)||' '||xact_commit||' '||tup_returned||' '||tup_fetched||' '||tup_inserted||' '||tup_updated||' '||tup_deleted||' '||blks_hit||' '||blks_read from pg_stat_database where datname='$D'"; }
$P $D -c "select pg_stat_force_next_flush()" >/dev/null; sleep 1; A=$(stat); C0=$(pgcpu)
N=${WORKERS:-1}; for i in $(seq $N); do node worker.mjs $D "$@" >> /tmp/worker.$D.out 2>&1 & done; wait || true
sleep 0.5; C1=$(pgcpu); sleep 1; B=$(stat); [ -n "$THEN" ] && node worker.mjs $D $THEN >> /tmp/worker.$D.out 2>&1
cat /tmp/worker.$D.out
SV=$($P $D -c "select count(*) from public.player_ledger where kind='combat' and intent='accrue' and at > now() - interval '20 minutes'")
echo "$A $B" | awk -v c=$((C1-C0)) -v D=$D -v sv=$SV '{printf "{\"pg\":\"%s\",\"pgCpuMs\":%d,\"heroSaves\":%d,\"pgCpuPerPartySave\":%.1f,\"walKB\":%.1f,\"commits\":%.1f,\"rowsRead\":%.0f,\"rowsWritten\":%.1f,\"blksHit\":%.0f,\"blksRead\":%.1f}\n",D,c,sv,c/(sv/4),($10-$1)/1024/(sv/4),($11-$2)/(sv/4),($12-$3+$13-$4)/(sv/4),($14-$5+$15-$6+$16-$7)/(sv/4),($17-$8)/(sv/4),($18-$9)/(sv/4)}'
$P $D < audit.sql
[ -n "$KEEP" ] || $P -c "drop database $D"
