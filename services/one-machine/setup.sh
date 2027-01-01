#!/bin/sh
# services/one-machine/setup.sh — A FRESH UBUNTU 24.04 BECOMES A MACHINE THAT IS SAFE TO LEAVE ON THE INTERNET. Run it as root; running it again changes nothing that is right.
#   sh setup.sh lock            updates, Docker, the firewall, sign-in by key alone
#   sh setup.sh keeper <.env>   the keeper as a service (after the game is up)
# It never locks anyone out: without a key for a user who may become root it stops before touching sign-in. Ports open to the world: 22, 80 and 443. Docker opens its own
# published ports past this firewall, so compose.yml publishes two: the locked door, and the gate to this machine alone.
set -eu
here=$(cd "$(dirname "$0")" && pwd); [ "$(id -u)" = 0 ] || { echo "run it as root (sudo)"; exit 2; }
export DEBIAN_FRONTEND=noninteractive
case ${1:-} in
lock)
  . /etc/os-release; [ "$ID $VERSION_ID" = "ubuntu 24.04" ] || { echo "made for Ubuntu 24.04, this is $ID $VERSION_ID"; exit 2; }
  who=; for u in $(getent group sudo | cut -d: -f4 | tr ',' ' '); do k=$(getent passwd "$u" | cut -d: -f6)/.ssh/authorized_keys; grep -qE '^(ssh|ecdsa|sk)-' "$k" 2>/dev/null && who="$who $u"; done
  [ -n "$who" ] || { echo "no user who may become root has a key yet: put one in first, or nobody could sign in again. Nothing was changed."; exit 1; }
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
  # 00: the first word counts, and the host's own file (50-cloud-init.conf) lets passwords in
  cat > /etc/ssh/sshd_config.d/00-hearthrise.conf <<'A'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
PubkeyAuthentication yes
MaxAuthTries 3
X11Forwarding no
AllowAgentForwarding no
A
  mkdir -p /run/sshd; sshd -t; systemctl reload ssh 2>/dev/null || true   # Ubuntu starts it at the first visitor: then there is nothing to reload
  ufw --force reset >/dev/null; ufw default deny incoming >/dev/null; ufw default allow outgoing >/dev/null
  ufw allow 22/tcp >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; ufw --force enable >/dev/null
  if [ -z "$(swapon --show --noheadings)" ] && [ ! -e /swapfile ]; then fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab || { rm -f /swapfile; echo "NOTE: no swap file could be made"; }; fi
  echo 'vm.swappiness=10' > /etc/sysctl.d/90-hearthrise.conf; sysctl -qp /etc/sysctl.d/90-hearthrise.conf 2>/dev/null || true
  systemctl enable --now docker >/dev/null 2>&1
  for want in 'passwordauthentication no' 'permitrootlogin no' 'kbdinteractiveauthentication no'; do sshd -T | grep -qx "$want" || { echo "sign-in is NOT locked: $want"; exit 1; }; done
  ufw status | grep -q '^Status: active' || { echo "the firewall is NOT on"; exit 1; }
  docker compose version >/dev/null; echo "locked: sign-in by key alone for$who; open ports 22, 80, 443; $(docker --version | cut -d, -f1)"; echo "Before you close this window, sign in once more from another one.";;
keeper)
  env_file=${2:?which .env?}; [ -f "$here/$env_file" ] || { echo "$env_file is not here"; exit 2; }
  sed "s#DIR#$here#; s#ENV\$#$env_file#" "$here/keep.service" > /etc/systemd/system/hearthrise-keep.service
  systemctl daemon-reload; systemctl enable -q hearthrise-keep; systemctl restart hearthrise-keep; sleep 3
  systemctl is-active -q hearthrise-keep || { journalctl -u hearthrise-keep -n 5 --no-pager; exit 1; }; echo "the keeper runs";;
*) echo "setup.sh lock | setup.sh keeper <.env file>"; exit 2;;
esac
