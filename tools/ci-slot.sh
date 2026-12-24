#!/usr/bin/env bash
# tools/ci-slot.sh <script> [N] - THE SHELL OF A JOB THAT RUNS ITS GUARDS SIDE BY SIDE (smoke.yml `defaults: run: shell:`).
#
# WHY (2026-12-24). A GitHub runner has 4 cores and a guard keeps about one busy, so a job that ran its guards one after another left
# three idle: the sweep was 2,800 machine-minutes on 40 machines. The guard steps of such a job carry `background: true`; GitHub starts
# up to 10 of them at once, and this lets N of them work at a time (default 3), each in a copy of the checkout of its own.
#
# A COPY EACH. Many guards plant a fault in a file of the tree and put it back. The step gets its own mount namespace with an overlay on
# the checkout: it reads the same files at the same path, and what it writes is its alone, so no guard can read another's plant. It
# has a temp folder of its own too (TMPDIR), for the guards that keep a file under a fixed name there. Only
# tests/.pglite-cache is shared, whose writes are renamed into place (tests/pglite-template.mjs). A red step's pictures and logs are
# copied back for the job's upload.
#
# FAILS CLOSED: a slot or a mount that cannot be had is exit 97 before the guard starts, never a run in the shared tree.
set -euo pipefail
script=$(realpath "$1")
slots=${2:-3}
[ "${HR_SLOT_INNER:-}" != 1 ] || . "$HR_SLOT_DIR/env"   # the job's own variables, before anything reads one
ws=${GITHUB_WORKSPACE:-$PWD}
tmp=${RUNNER_TEMP:-/tmp}
if [ "${HR_SLOT_INNER:-}" = 1 ]; then
  # inside the namespace, as root: the cache aside, the overlay over the checkout, the cache back, then the step as the runner's user
  rm -f "$HR_SLOT_DIR/env"
  mkdir -p "$HR_SLOT_DIR"/{up,work,cache,tmp}
  mount --bind "$ws/tests/.pglite-cache" "$HR_SLOT_DIR/cache"
  mount -t overlay overlay -o "lowerdir=$ws,upperdir=$HR_SLOT_DIR/up,workdir=$HR_SLOT_DIR/work" "$ws"
  mount --bind "$HR_SLOT_DIR/cache" "$ws/tests/.pglite-cache"
  chown "$HR_SLOT_UID:$HR_SLOT_GID" "$HR_SLOT_DIR/up" "$HR_SLOT_DIR/tmp"
  export TMPDIR=$HR_SLOT_DIR/tmp
  touch "$HR_SLOT_DIR/isolated"
  cd "$ws"
  uid=$HR_SLOT_UID gid=$HR_SLOT_GID
  unset HR_SLOT_INNER HR_SLOT_DIR HR_SLOT_UID HR_SLOT_GID SUDO_COMMAND SUDO_USER SUDO_UID SUDO_GID
  export HR_SLOT_ISOLATED=1
  exec setpriv --reuid "$uid" --regid "$gid" --init-groups bash --noprofile --norc -eo pipefail "$script"
fi

mkdir -p "$tmp/hr-slots" "$ws/tests/.pglite-cache"
while :; do
  for i in $(seq "$slots"); do
    exec {slot}>"$tmp/hr-slots/$i"
    if flock -n "$slot"; then break 2; fi
    exec {slot}>&-
  done
  sleep 0.3
done
dir=$(mktemp -d "$tmp/hr-slot-XXXXXX")
# The mutant gate's plan is made once a job, in the checkout itself: it may deepen the clone, which every copy then reads.
if [ "${GITHUB_ACTIONS:-}" = true ]; then
  (flock 9; [ -e "$tmp/hr-gate-planned" ] || { node tools/mutant-gate.mjs --plan || true; touch "$tmp/hr-gate-planned"; }) 9>"$tmp/hr-gate-plan.lock"
fi
as_root() { if [ "$(id -u)" = 0 ]; then env -i "PATH=$PATH" "$@"; else sudo env "PATH=$PATH" "$@"; fi; }
# The job's variables go by file: GitHub's newer machines have a sudo that ignores -E, and the step ran without one of them (v0.3.45's
# run 51613826762: no GITHUB_ACTIONS, so every proof ran as if on a desk). The folder is this user's alone; the step's copy is gone before it starts.
export -p > "$dir/env"
start=$SECONDS
rc=0
as_root env HR_SLOT_INNER=1 "HR_SLOT_DIR=$dir" "HR_SLOT_UID=$(id -u)" "HR_SLOT_GID=$(id -g)" \
  unshare --mount --propagation private bash "$0" "$script" {slot}>&- || rc=$?
if [ ! -e "$dir/isolated" ]; then echo "ci-slot: the step got no copy of the checkout, so its guard did not run" >&2; exit 97; fi
if [ "$rc" != 0 ] && [ -d "$dir/up/tests" ]; then
  (cd "$dir/up" && find tests -type f \( -name '*.png' -o -name '*.log' \) -exec cp --parents -f {} "$ws" \;) || true
fi
as_root rm -rf "$dir"
echo "ci-slot: $((SECONDS - start)) s of work, exit $rc"
exit "$rc"
