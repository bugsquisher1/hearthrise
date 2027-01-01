#!/bin/sh
# services/one-machine/setup.sh — A FRESH UBUNTU 24.04 BECOMES A MACHINE THAT IS SAFE TO LEAVE ON THE INTERNET. Run it as root; running it again changes nothing that is right.
#   sh setup.sh lock            updates, Docker, the firewall, sign-in by key alone
#   sh setup.sh confirm         from a NEW window, within 10 minutes: the key still opens it, so the lock stays
#   sh setup.sh undo            sign-in and the firewall as they were before an unconfirmed lock
#   sh setup.sh keeper <.env>   the keeper as a service (after the game is up)
# Its owner can't be locked out: it asks for proof first (someone who may become root came in by key within a day, on port 22), and puts sign-in and the firewall back by
# itself after 10 minutes, also after a restart, unless `confirm` has seen a new sign-in by key. Ports open to the world: 22, 80 and 443. Docker opens its own published ports
# past this firewall, so compose.yml publishes two: the locked door, and the gate to this machine alone.
set -eu; umask 022
here=$(cd "$(dirname "$0")" && pwd); [ "$(id -u)" = 0 ] || { echo "run it as root (sudo)"; exit 2; }
export DEBIAN_FRONTEND=noninteractive
conf=/etc/ssh/sshd_config.d/00-hearthrise.conf; kept=/var/lib/hearthrise/setup; was=$kept/was; undo=$kept/undo.sh; sure=$kept/confirmed; unit=/etc/systemd/system/hearthrise-undo
stop() { echo "$1. Nothing was changed."; exit 1; }
# who came in by key since then: the sign-in program's own words, which no user can write
came() { journalctl -q _UID=0 _COMM=sshd --since "$1" -o cat 2>/dev/null | sed -n 's/^Accepted publickey for \([^ ]*\) from .*/\1/p' | sort -u; }
# may become root: without a word, or with one that the account has
roots() { runuser -u "$1" -- sudo -k -n true 2>/dev/null || { id -nG "$1" | tr ' ' '\n' | grep -qx sudo && [ "$(passwd -S "$1" | cut -d' ' -f2)" = P ]; }; }   # OVH's own user is in no group: a file in sudoers.d lets it
# as sign-in really treats each account, from outside: a rule for one user or address (Match) shows only when asked this way
open_for() {
  for u in $(awk -F: '$7 !~ /(nologin|false|sync)$/ {print $1}' /etc/passwd); do
    sshd -T -C "user=$u,host=visitor.example,addr=203.0.113.9,laddr=127.0.0.1,lport=22" > "$kept/seen" || { echo "$u: unknown"; continue; }
    for want in 'passwordauthentication no' 'permitrootlogin no' 'kbdinteractiveauthentication no'; do grep -qx "$want" "$kept/seen" || echo "$u: not \"$want\""; done
  done
}
# every file sign-in reads, also one brought in from elsewhere
files() ( cd /etc/ssh; all=sshd_config; seen=; while [ "$all" != "$seen" ]; do seen=$all; for f in $(awk 'tolower($1) == "include" {gsub(/"/, ""); for (i = 2; i <= NF; i++) print $i}' $all); do [ ! -f "$f" ] || case " $all " in *" $f "*) ;; *) all="$all $f";; esac; done; done; for f in $all; do case $f in /*) echo "$f";; *) echo "/etc/ssh/$f";; esac; done )
walls() { ufw status verbose | grep -q '^Status: active' && ufw status verbose | grep -q 'deny (incoming)' && [ "$(ufw status | awk '$2 == "ALLOW" {print $1}' | sort -u | tr '\n' ' ')" = '22/tcp 443/tcp 80/tcp ' ]; }
case ${1:-} in lock|confirm|undo) exec 9> /run/hearthrise-setup.lock; flock -n 9 || stop "another setup.sh is at work";; esac
case ${1:-} in
lock)
  . /etc/os-release; [ "$ID $VERSION_ID" = "ubuntu 24.04" ] || { echo "made for Ubuntu 24.04, this is $ID $VERSION_ID"; exit 2; }
  # PROOF FIRST. A key that only looks right (cut short, in a folder others may write to, for an account that has run out) has never opened the door
  install -d -m 755 /run/sshd; sshd -t || stop "sign-in's own settings have a fault"
  who=; for u in $(came -1day); do [ "$u" != root ] && id "$u" >/dev/null 2>&1 && roots "$u" && who="$who $u"; done
  [ -n "$who" ] || stop "nobody who may become root has signed in with a key in the last day. Do that once (ssh -i <the key> <user>@<this machine>), then run this again"
  ports=$({ sshd -T | sed -n 's/^port //p'; systemctl show -p Listen ssh.socket 2>/dev/null | sed -n 's/^.*:\([0-9]*\) (Stream)$/\1/p'; } | sort -u | tr '\n' ' ')
  [ "$ports" = '22 ' ] || stop "sign-in listens on port ${ports% }, and the firewall would open 22 alone"
  own=$(awk 'FNR == 1 {m = 0} tolower($1) == "match" {m = 1; next} m && tolower($1) ~ /^(passwordauthentication|kbdinteractiveauthentication|challengeresponseauthentication|permitrootlogin|pubkeyauthentication|include)/ && !(tolower($1) != "pubkeyauthentication" && tolower($2) == "no") {print FILENAME ": " $0}' $(files))
  [ -z "$own" ] || { echo "$own"; stop "a Match block above has a rule of its own for some users, and it would win over the lock. Take it out first"; }

  apt-get -qq update; apt-get -qqy -o Dpkg::Options::=--force-confold upgrade >/dev/null
  apt-get -qqy install docker.io docker-compose-v2 ufw unattended-upgrades curl >/dev/null
  # security updates every day; a new kernel waits for 4:30 AM Central, and the game is back about a minute later
  cat > /etc/apt/apt.conf.d/52hearthrise <<'A'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "10:30";
A
  timedatectl set-timezone Etc/UTC 2>/dev/null || ln -sf /usr/share/zoneinfo/Etc/UTC /etc/localtime
  if [ -z "$(swapon --show --noheadings)" ] && [ ! -e /swapfile ]; then fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab || { rm -f /swapfile; echo "NOTE: no swap file could be made"; }; fi
  echo 'vm.swappiness=10' > /etc/sysctl.d/90-hearthrise.conf; sysctl -qp /etc/sysctl.d/90-hearthrise.conf 2>/dev/null || true
  systemctl enable --now docker >/dev/null 2>&1; docker compose version >/dev/null

  mkdir -p "$kept"; chmod 700 "$kept"
  # 00: the first word counts, and the host's own file (50-cloud-init.conf) lets passwords in
  cat > "$kept/new.conf" <<'A'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
PubkeyAuthentication yes
MaxAuthTries 3
X11Forwarding no
AllowAgentForwarding no
A
  if [ -e "$sure" ] && cmp -s "$kept/new.conf" "$conf" && walls; then
    bad=$(open_for); [ -z "$bad" ] || { echo "$bad"; echo "sign-in is NOT locked"; exit 1; }
    echo "locked already, and confirmed: nothing to do"; exit 0
  fi
  # THE WAY BACK, before the first change. A lock that waits for its word keeps the older one's: what was there before both
  if [ ! -d "$was" ]; then
    rm -rf "$was.new"; mkdir "$was.new"; [ ! -e "$conf" ] || cp -p "$conf" "$was.new/conf"; ! ufw status | grep -q '^Status: active' || : > "$was.new/ufw.on"
    [ ! -e "$sure" ] || : > "$was.new/confirmed"; tar -cpf "$was.new/ufw.tar" -C / etc/ufw etc/default/ufw; mv "$was.new" "$was"
  fi
  cat > "$undo" <<'A'
#!/bin/sh
# sign-in and the firewall as they were before a lock nobody confirmed (setup.sh)
{
  kept=/var/lib/hearthrise/setup; was=$kept/was; conf=/etc/ssh/sshd_config.d/00-hearthrise.conf; unit=/etc/systemd/system/hearthrise-undo
  [ -d "$was" ] || exit 0
  rm -f "$conf"; [ ! -e "$was/conf" ] || cp -p "$was/conf" "$conf"; systemctl reload ssh 2>/dev/null
  ufw --force disable >/dev/null; tar -xpf "$was/ufw.tar" -C /; [ ! -e "$was/ufw.on" ] || ufw --force enable >/dev/null
  rm -f "$kept/confirmed"; [ ! -e "$was/confirmed" ] || : > "$kept/confirmed"
  rm -rf "$was"; date -u > "$kept/undone"; logger -t hearthrise "the lock was not confirmed: sign-in and the firewall are as they were before it"
  systemctl disable hearthrise-undo.timer 2>/dev/null; rm -f "$unit.timer" "$unit.service"; systemctl stop hearthrise-undo.timer 2>/dev/null; systemctl daemon-reload
  exit 0
}
A
  printf '[Unit]\nDescription=Hearthrise: puts sign-in back unless the lock was confirmed\n[Service]\nType=oneshot\nExecStart=/bin/sh %s\n' "$undo" > "$unit.service"
  printf '[Unit]\nDescription=Hearthrise: ten minutes to confirm the lock\n[Timer]\nOnActiveSec=%s\nAccuracySec=1s\n[Install]\nWantedBy=timers.target\n' "${UNDO_AFTER:-10min}" > "$unit.timer"
  rm -f "$sure" "$kept/undone" "$kept/since"; systemctl daemon-reload; systemctl enable -q hearthrise-undo.timer; systemctl restart hearthrise-undo.timer; systemctl is-active -q hearthrise-undo.timer || { sh "$undo"; stop "the way back could not be set"; }
  trap 'sh "$undo"; echo "sign-in and the firewall are as they were before"; exit 1' EXIT; trap 'exit 1' INT TERM HUP

  cp "$kept/new.conf" "$conf"; chmod 644 "$conf"; sshd -t; systemctl reload ssh 2>/dev/null || true   # Ubuntu starts it at the first visitor: then there is nothing to reload
  ufw --force reset >/dev/null; ufw default deny incoming >/dev/null; ufw default allow outgoing >/dev/null
  ufw allow 22/tcp >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; ufw --force enable >/dev/null
  bad=$(open_for); [ -z "$bad" ] || { echo "$bad"; echo "sign-in is NOT locked"; exit 1; }
  walls || { echo "the firewall is NOT as it should be"; exit 1; }
  sleep 1; date +%s > "$kept/since"; trap - EXIT INT TERM HUP
  echo "locked, for 10 minutes: sign-in by key alone for$who; open ports 22, 80, 443; $(docker --version | cut -d, -f1)"
  echo "NOW, keeping this window: sign in from a new one (ssh -o IdentitiesOnly=yes -i <the key> ...) and run: sudo sh $here/setup.sh confirm"
  echo "Without that, sign-in and the firewall go back to what they were.";;
confirm)
  [ -d "$was" ] || { if [ -e "$sure" ]; then echo "confirmed already"; exit 0; fi; echo "no lock is waiting$([ ! -e "$kept/undone" ] || echo ": it was undone at $(cat "$kept/undone"). Run setup.sh lock again")"; exit 1; }
  [ -s "$kept/since" ] || { echo "the lock has not finished"; exit 1; }
  ok=; for u in $(came "@$(cat "$kept/since")"); do [ "$u" != root ] && roots "$u" && ok="$ok $u"; done
  [ -n "$ok" ] || { echo "nobody has signed in with a key since the lock: do it from a new window, then run this there. An open window proves nothing."; exit 1; }
  case " $ok " in *" ${SUDO_USER:-none} "*) ;; *) echo "run it in that new window, through sudo of the one who signed in ($ok ): that shows they can still become root"; exit 1;; esac
  systemctl disable -q --now hearthrise-undo.timer; : > "$sure"; rm -rf "$was" "$unit.timer" "$unit.service" "$kept/since"; systemctl daemon-reload; echo "confirmed: the key opens it for$ok. The lock stays.";;
undo)
  [ -d "$was" ] || { echo "no lock is waiting to be confirmed: nothing to undo"; exit 1; }; sh "$undo"; echo "sign-in and the firewall are as they were before the lock";;
keeper)
  env_file=${2:?which .env?}; [ -f "$here/$env_file" ] || { echo "$env_file is not here"; exit 2; }
  sed "s#DIR#$here#; s#ENV\$#$env_file#" "$here/keep.service" > /etc/systemd/system/hearthrise-keep.service
  systemctl daemon-reload; systemctl enable -q hearthrise-keep; systemctl restart hearthrise-keep; sleep 3
  systemctl is-active -q hearthrise-keep || { journalctl -u hearthrise-keep -n 5 --no-pager; exit 1; }; echo "the keeper runs";;
*) echo "setup.sh lock | confirm | undo | keeper <.env file>"; exit 2;;
esac
