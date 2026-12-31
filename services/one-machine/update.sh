#!/bin/sh
# services/one-machine/update.sh — NEWER VERSIONS, AND BACK IF THE GAME DOES NOT ANSWER.
#   sh update.sh <.env file> check     what runs, and the newest of each kind (run weekly; PostgreSQL's own security releases come out in February, May, August and November)
#   sh update.sh <.env file> good      what runs now is good: the setup to go back to (once, after the first start; `apply` does it itself when it went well)
#   sh update.sh <.env file> apply     after compose.yml names the new versions and they passed on a test machine: a full copy leaves first, then the parts are
#                                      replaced; if the game does not answer in 3 minutes the old versions are put back
# A small PostgreSQL step (17.x to 17.y) keeps the data folder and can go back. A big one (17 to 18) can't: that is a move (move.mjs), not this.
set -eu
env_file=$1; what=${2:-check}; cd "$(dirname "$0")"; export ENV_FILE="$env_file"
c() { f=compose.yml; if [ "$1" = -f ]; then f=$2; shift 2; fi; docker compose -f "$f" --env-file "$env_file" --profile backup "$@"; }
sql() { c exec -T db psql -U supabase_admin -d postgres -qXAt "$@"; }
images() { c config --images | sort -u; }
stack=$(sed -n "s/^STACK='\(.*\)'$/\1/p" "$env_file" | tail -1); stack=${stack:-hearthrise}; good=.good.$stack.yml   # the whole setup, not the versions alone: a setting can stop a start as well
if [ "$what" = check ]; then
  docker run --rm -i ${CA_FILE:+-v "$CA_FILE:/ca.crt:ro" -e NODE_EXTRA_CA_CERTS=/ca.crt} node:24-bookworm-slim node --input-type=module - $(images) <<'JS'
const kind = (t) => t.replace(/\d+/g, '#'), num = (t) => (t.match(/\d+/g) || []).map(Number), less = (a, b) => { for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
let old = 0;
for (const image of process.argv.slice(2)) {
  const [name, tag] = image.split(':'), repo = name.includes('/') ? name : `library/${name}`, { token } = await (await fetch(`https://auth.docker.io/token?service=registry.docker.io&scope=repository:${repo}:pull`)).json();
  let url = `/v2/${repo}/tags/list?n=1000`, best = tag;
  for (let i = 0; url && i < 30; i += 1) { const r = await fetch(`https://registry-1.docker.io${url}`, { headers: { authorization: `Bearer ${token}` } }); if (!r.ok) throw new Error(`${repo}: ${r.status}`);
    for (const t of (await r.json()).tags || []) if (kind(t) === kind(tag) && num(t)[0] === num(tag)[0] && less(num(best), num(t))) best = t; url = /<([^>]+)>/.exec(r.headers.get('link') || '')?.[1]; }
  if (best !== tag) old += 1; console.log(`${best === tag ? 'newest' : 'OLD   '} ${image}${best === tag ? '' : ` -> ${best}`}`);
}
process.exit(old ? 1 : 0);
JS
  exit $?
fi
[ "$what" = apply ] || [ "$what" = good ] || { echo "update.sh <.env file> check | good | apply"; exit 2; }
well() {   # the game answers: the database takes a save, sign-in and the page's requests come back through the front door
  i=0; port=$(sed -n "s/^GATE_PORT='\(.*\)'$/\1/p" "$env_file" | tail -1); port=${port:-8000}
  while [ $i -lt 60 ]; do
    sql -c "create temp table t as select 1" >/dev/null 2>&1 && c exec -T gate wget -q -T 3 -O /dev/null http://auth:9999/health 2>/dev/null \
      && [ "$(curl -s --noproxy 127.0.0.1 -m 3 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/rest/v1/nothing_here")" = 401 ] && return 0
    i=$((i+1)); [ $i -lt 10 ] || [ "$(docker inspect "$(c ps -aq db)" -f '{{.State.Restarting}}')" != true ] || return 1   # half a minute of failed starts is an answer
    sleep 3
  done; return 1
}
if [ "$what" = good ]; then well || { echo "the game does not answer: that is not a setup to go back to"; exit 1; }; cp compose.yml "$good"; echo "noted"; exit 0; fi
[ -e "$good" ] || { echo "no setup to go back to: run update.sh $env_file good first, on the old one"; exit 1; }
had=$(c logs --no-log-prefix backup-send 2>/dev/null | grep -c full_copy_sent || true)
c exec -T backup-take touch /backup/ask/now; echo "a full copy leaves first"
i=0; until [ "$(c logs --no-log-prefix backup-send 2>/dev/null | grep -c full_copy_sent || true)" -gt "$had" ]; do i=$((i+1)); [ $i -lt 600 ] || { echo "no full copy reached the store in 10 minutes; nothing was changed"; exit 1; }; sleep 1; done
c pull -q >/dev/null 2>&1 || { echo "the new versions did not download; nothing was changed"; exit 1; }
start=$(date +%s); c up -d >/dev/null 2>&1 || true
if ! well; then
  echo "THE GAME DID NOT ANSWER: the old versions go back"; c -f "$good" up -d >/dev/null 2>&1 || true
  well && { echo "back on the old versions after $(( $(date +%s) - start )) s"; exit 1; } || { echo "NOT ANSWERING EITHER: restore.sh brings back the full copy just sent"; exit 1; }
fi
cp compose.yml "$good"; echo "closed for $(( $(date +%s) - start )) s; $(sql -c 'show server_version')"
# text sorted by another version of its rules, and the indexes PostgreSQL's own notes name (pg_trgm, unpadded char), are built again
if [ "$(sql -c "select coalesce(datcollversion, '') = coalesce(pg_database_collation_actual_version(oid), '') from pg_database where datname = 'postgres'")" = f ]; then
  sql -c "reindex database concurrently postgres" && sql -c "alter database postgres refresh collation version"; echo "sorting rules changed: every index was built again"; fi
sql -c "select format('reindex index concurrently %s', i.indexrelid::regclass) from pg_index i join pg_opclass o on o.oid = any(i.indclass) where o.opcname in ('gist_trgm_ops', 'bpchar_ops') and i.indexrelid::regclass::text !~ '^pg_'" | while read -r q; do sql -c "$q" </dev/null; echo "$q"; done
