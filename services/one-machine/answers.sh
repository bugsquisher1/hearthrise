# services/one-machine/answers.sh — DOES EACH PART ANSWER? Read by update.sh and keep.sh (`. ./answers.sh`), so both mean the same by "the game answers".
# They set env_file first. Every question has its own time limit: a frozen part is an answer too, and it is no.
stack=$(sed -n "s/^STACK='\(.*\)'$/\1/p" "$env_file" | tail -1); stack=${stack:-hearthrise}
port=$(sed -n "s/^GATE_PORT='\(.*\)'$/\1/p" "$env_file" | tail -1); port=${port:-8000}
SETUP=$(sed -n "s/^KEEP_SETUP='\(.*\)'$/\1/p" "$env_file" | tail -1); SETUP=${SETUP:-compose.yml}   # hunts.yml: the hunt program alone
front=; ! grep -q "^COMPOSE_PROFILES='front'" "$env_file" || front='--profile front'   # compose forgets that line as soon as a profile is named
c() { f=$SETUP; if [ "$1" = -f ]; then f=$2; shift 2; fi; docker compose -f "$f" --env-file "$env_file" --profile backup $front "$@"; }
sql() { c exec -T db psql -U supabase_admin -d postgres -qXAt "$@"; }
# a part's container, by what it is and never by its name: an update cut off halfway leaves some under another one
box() { for a in -q -aq; do b=$(docker ps $a --filter "label=com.docker.compose.project=$stack" --filter "label=com.docker.compose.service=$1" --filter label=com.docker.compose.oneoff=False | head -1); [ -z "$b" ] || break; done; echo "${b:-none}"; }
web() { timeout 8 docker exec "$(box gate)" wget -q -T 5 -O /dev/null "$1" 2>/dev/null; }
# what the hunt program says of itself: 200, or 503 while it can't ask its database
health() { timeout -k 2 10 docker exec "$(box hunts)" node -e "fetch('http://127.0.0.1:8787/health',{signal:AbortSignal.timeout(5000)}).then(r=>console.log(r.status),()=>console.log(0))" 2>/dev/null; }
answers() {
  case $1 in
    db)       timeout -k 2 10 docker exec "$(box db)" psql -U supabase_admin -d postgres -qXAt -c "create temp table t as select 1" >/dev/null 2>&1;;
    auth)     web http://auth:9999/health;;
    realtime) web http://realtime:4000/healthcheck;;
    hunts)    if [ "$SETUP" = compose.yml ]; then web http://hunts:8787/health; else [ "$(health)" = 200 ]; fi;;
    # The game's own check of every call, asked as a visitor: it takes the database, and a plain page read would be refused and fill its log. A 5xx is no answer, but for 504. That is the door saying, after 10 s, that every page connection is taken:
    # it is busy serving, and starting it again would cut those pages off. So the question waits longer than that.
    rest)     timeout 16 docker exec "$(box gate)" wget -S -T 13 -O /dev/null --header 'content-type: application/json' --post-data '{}' http://rest:3000/rpc/hr_access_check 2>&1 | grep -qE 'HTTP/1\.[01] ([1-4]|504)';;
    gate)     [ "$(curl -s --noproxy 127.0.0.1 -m 5 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/rest/v1/nothing_here")" = 401 ];;
    front)    h=$(sed -n "s/^PUBLIC_HOST='\(.*\)'$/\1/p" "$env_file" | tail -1); s=$(sed -n "s/^FRONT_HTTPS='\(.*\)'$/\1/p" "$env_file" | tail -1); s=${s:-443}   # its certificate is checked too
              [ "$(curl -s --noproxy '*' ${FRONT_CA:+--cacert "$FRONT_CA"} -m 8 -o /dev/null -w '%{http_code}' --resolve "$h:$s:127.0.0.1" "https://$h:$s/rest/v1/nothing_here")" = 401 ];;
    *)        [ "$(docker inspect "$(box "$1")" -f '{{.State.Status}}' 2>/dev/null)" = running ];;
  esac
}
