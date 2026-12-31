#!/bin/sh
# services/one-machine/keep.sh — A FROZEN PART IS NOTICED AND STARTED AGAIN, WITH NOBODY AWAKE.
#   sh keep.sh <.env file>      runs always, on the machine itself beside Docker (a systemd unit with Restart=always; "restart: unless-stopped" only sees a part that ENDS, never one that hangs)
# Every KEEP_REST seconds (10) it asks each part a real question with a time limit (answers.sh). Three silences in a row and that part is started again, the database first and
# the others only while the database answers. It tells ALARM_URL each time, and says when the part is back. A part is started again at most once in KEEP_AGAIN seconds (180), and a database
# that says it is reading its changes back after a crash is never cut off, however long it takes.
# KEEP_HEARTBEAT_URL is called after every round in which the database AND the page's door answered: the company behind it tells when the calls stop for two minutes, so a machine
# that is gone, or this script itself, is noticed from outside as well. (backup.mjs watch has its own, HEARTBEAT_URL: they are two different checks there.)
set -u
env_file=$1; cd "$(dirname "$0")"; export ENV_FILE="$env_file"; . ./answers.sh
get() { sed -n "s/^$1='\(.*\)'$/\1/p" "$env_file" | tail -1; }
ALARM=$(get ALARM_URL); BEAT=$(get KEEP_HEARTBEAT_URL); REST=${KEEP_REST:-10}; AGAIN=${KEEP_AGAIN:-180}; PARTS="db rest auth realtime hunts gate"
[ -n "$ALARM" ] || { echo "ALARM_URL is not set: a keeper that can tell nobody does not run"; exit 2; }
say() { echo "$(date -u +%FT%TZ) $*"; }
tell() { say "$1"; curl -s -m 15 -o /dev/null -H 'content-type: application/json' -d "{\"content\":\"$1\"}" "$ALARM" || say "ALARM NOT SENT"; }
S=$(mktemp -d); trap 'rm -rf "${S:?}"' EXIT; trap 'exit 0' INT TERM
num() { cat "$S/$1" 2>/dev/null || echo 0; }
while true; do
  [ -z "$(find . -maxdepth 1 -name "updating.$stack" -mmin -15)" ] || { sleep "$REST"; continue; }   # update.sh is at work and asks for itself; one killed long ago doesn't count
  up=1
  for p in $PARTS; do
    if answers "$p"; then
      [ "$(num "$p.told")" = 0 ] || tell "Fixed: the server's part \\\"$p\\\" answers again."
      echo 0 > "$S/$p.told"; echo 0 > "$S/$p.no"; continue
    fi
    n=$(( $(num "$p.no") + 1 )); echo $n > "$S/$p.no"; say "no answer from $p ($n)"
    case $p in db|rest|gate) up=0;; esac
    if [ "$p" = db ] && [ $n -ge 3 ] && { timeout -k 2 10 docker exec "$(box db)" pg_isready -q -h 127.0.0.1 -t 5 >/dev/null 2>&1; [ $? = 1 ]; }; then   # 1: it is there and says "starting up". Started again now, it would begin all over
      [ "$(num db.told)" = 1 ] || { echo 1 > "$S/db.told"; tell "Server problem: the part \\\"db\\\" is starting up and reading its changes back. It is left alone until it is done."; }
      break
    fi
    if [ $n -ge 3 ] && [ $(( $(date +%s) - $(num "$p.at") )) -ge "$AGAIN" ]; then
      date +%s > "$S/$p.at"; echo 1 > "$S/$p.told"; tell "Server problem: the part \\\"$p\\\" stopped answering and is being started again."
      b=$(box "$p"); docker unpause "$b" >/dev/null 2>&1; timeout 90 docker restart -t 10 "$b" >/dev/null 2>&1 || c up -d --no-deps "$p" >/dev/null 2>&1 || say "$p did not start"
    fi
    [ "$p" = db ] && break   # without it none of the others can answer
  done
  [ $up = 0 ] || [ -z "$BEAT" ] || curl -s -m 10 -o /dev/null "$BEAT" || say "heartbeat not sent"
  sleep "$REST" & wait $!
done
