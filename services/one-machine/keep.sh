#!/bin/sh
# services/one-machine/keep.sh — A FROZEN PART IS NOTICED AND STARTED AGAIN, WITH NOBODY AWAKE.
#   sh keep.sh <.env file>      runs always, on the machine itself beside Docker (a systemd unit with Restart=always; "restart: unless-stopped" only sees a part that ENDS, never one that hangs)
# Every KEEP_REST seconds (10) it asks each part a real question with a time limit (answers.sh). After three silences in a row it looks at WHY, and tells ALARM_URL:
#   the database answers a plain read but takes no save   told, never started again: with a full disk it could not start at all, and now it still shows the game
#   the game was closed on purpose (move.mjs close)       told only once it has been closed for KEEP_TELL seconds: a move takes a minute, and a forgotten one shuts players out
#   it says it is reading its changes back after a crash  told, never cut off, however long it takes
#   it falls over each time it starts                     told as that; Docker is already trying, and only a person can mend it
#   the hunt program says it can't ask its database       told: starting it again mends nothing
#   anything else (frozen, paused, stopped)               started again, at most once in KEEP_AGAIN seconds (180)
# The same trouble is told again every KEEP_TELL seconds (1800), and once more when the part is back. The others are asked only while the database answers.
# KEEP_HEARTBEAT_URL is called after every round in which the database AND the page's door answered (alone, the hunt program): the company behind it tells when the calls stop for
# two minutes, so a machine that is gone, or this script itself, is noticed from outside as well. (backup.mjs watch has its own, HEARTBEAT_URL: they are two different checks there.)
# KEEP_PARTS in the .env: which parts to ask, when not all of them are here (hunts.yml).
set -u
env_file=$1; cd "$(dirname "$0")"; export ENV_FILE="$env_file"; . ./answers.sh
get() { sed -n "s/^$1='\(.*\)'$/\1/p" "$env_file" | tail -1; }
ALARM=$(get ALARM_URL); BEAT=$(get KEEP_HEARTBEAT_URL); REST=${KEEP_REST:-10}; AGAIN=${KEEP_AGAIN:-180}; TELL=${KEEP_TELL:-1800}; PARTS=$(get KEEP_PARTS); PARTS=${PARTS:-db rest auth realtime hunts gate ${front:+front}}
[ -n "$ALARM" ] || { echo "ALARM_URL is not set: a keeper that can tell nobody does not run"; exit 2; }
say() { echo "$(date -u +%FT%TZ) $*"; }
tell() { say "$1"; curl -s -m 15 -o /dev/null -H 'content-type: application/json' -d "{\"content\":\"$1\"}" "$ALARM" || say "ALARM NOT SENT"; }
S=$(mktemp -d); trap 'rm -rf "${S:?}"' EXIT; trap 'exit 0' INT TERM
num() { cat "$S/$1" 2>/dev/null || echo 0; }
# the same words about the same part once in TELL seconds; a part started again is told each time
once() { [ "$(num "$1.told")" = "$2" ] && [ $(( $(date +%s) - $(num "$1.when") )) -lt "$TELL" ] || { echo "$2" > "$S/$1.told"; date +%s > "$S/$1.when"; tell "Server problem: the part \\\"$1\\\" $3"; }; }
full() { df -P "$(docker inspect "$(box db)" -f '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Source}}{{end}}{{end}}' 2>/dev/null)" 2>/dev/null | awk 'NR==2{print " Its disk is " $5 " full."}'; }
falls() { docker inspect "$1" -f '{{.RestartCount}}' 2>/dev/null || echo 0; }
shut() { case $(timeout -k 2 10 docker exec "$(box db)" psql -U supabase_admin -d postgres -qXAtc "select shobj_description(oid, 'pg_database') from pg_database where datname = current_database()" 2>/dev/null) in 'closed by move.mjs '*) ;; *) return 1;; esac; }
why() {   # reads | falls | back | dark | silent
  b=$(box "$1"); now=$(falls "$b"); more=$(( now - $(num "$1.falls") ))   # since it fell silent
  [ "$1" != db ] || ! timeout -k 2 10 docker exec "$b" psql -U supabase_admin -d postgres -qXAtc 'select 1' >/dev/null 2>&1 || { echo reads; return; }
  [ $more -lt 2 ] || { echo falls; return; }
  # its words, never the number: docker answers 1 as well for a part that is paused or gone
  [ "$1" != db ] || ! timeout -k 2 10 docker exec "$b" pg_isready -h 127.0.0.1 -t 5 2>/dev/null | grep -q rejecting || { echo back; return; }
  [ "$1" != hunts ] || [ "$(health)" != 503 ] || { echo dark; return; }
  echo silent
}
while true; do
  [ -z "$(find . -maxdepth 1 -name "updating.$stack" -mmin -15)" ] || { sleep "$REST"; continue; }   # update.sh is at work and asks for itself; one killed long ago doesn't count
  up=1
  for p in $PARTS; do
    if answers "$p"; then
      [ "$(num "$p.told")" = 0 ] || tell "Fixed: the server's part \\\"$p\\\" answers again."
      echo 0 > "$S/$p.told"; echo 0 > "$S/$p.no"; [ "$p" != db ] || echo 0 > "$S/db.shut"; continue
    fi
    if [ "$p" = db ] && shut; then
      up=0; [ "$(num db.shut)" != 0 ] || { date +%s > "$S/db.shut"; say "the game is closed for a move"; }; echo 0 > "$S/db.no"
      [ $(( $(date +%s) - $(num db.shut) )) -lt "$TELL" ] || once db closed "is still closed for a move, so nobody can play. Open it again with move.mjs open when the move is off."
      break
    fi
    n=$(( $(num "$p.no") + 1 )); echo $n > "$S/$p.no"; say "no answer from $p ($n)"
    case $p in db|rest|gate|front) up=0;; hunts) case $PARTS in *db*) ;; *) up=0;; esac;; esac
    [ $n -ge 2 ] || falls "$(box "$p")" > "$S/$p.falls"
    if [ $n -ge 3 ]; then case $(why "$p") in
      reads) once "$p" reads "can be read but takes no save. It is not started again: that would close the game.$(full)";;
      back)  once "$p" back "is starting up and reading its changes back. It is left alone until it is done.";;
      falls) once "$p" falls "falls over each time it starts. It needs a person.$([ "$p" != db ] || full)";;
      dark)  once "$p" dark "runs but can't reach its database.";;
      *) if [ $(( $(date +%s) - $(num "$p.at") )) -ge "$AGAIN" ]; then
          date +%s > "$S/$p.at"; date +%s > "$S/$p.when"; echo silent > "$S/$p.told"; tell "Server problem: the part \\\"$p\\\" stopped answering and is being started again."
          b=$(box "$p"); docker unpause "$b" >/dev/null 2>&1; timeout 90 docker restart -t 10 "$b" >/dev/null 2>&1 || c up -d --no-deps "$p" >/dev/null 2>&1 || say "$p did not start"
          echo 0 > "$S/$p.falls"   # Docker counts from nothing after this
        fi;;
    esac; fi
    [ "$p" = db ] && break   # without it none of the others can answer
  done
  [ $up = 0 ] || [ -z "$BEAT" ] || curl -s -m 10 -o /dev/null "$BEAT" || say "heartbeat not sent"
  sleep "$REST" & wait $!
done
