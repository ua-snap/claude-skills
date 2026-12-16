#!/usr/bin/env bash
# Collect facts about a Linux server for the analyze-server skill, as a normal
# user. It refuses to run as root or with sudo. Checks that need root are
# marked "[needs sudo]"; references/sudo-commands.md has the commands for them.
#
#   bash collect.sh [--days N] [--out DIR]   write a .tar.gz bundle
#   bash collect.sh --snapshot               print a stable list of what exists,
#                                            for diffing over time
# Filters, for piping the output of sudo commands through:
#   --redact      hide common secret patterns
#   --group       count repeated log lines
#   --problems    keep lines that look like problems, then count repeats
#   --programs    read "PID PATH" lines, list programs that need explaining
#
# It changes no settings, restarts nothing, installs nothing and sends nothing
# over the network. It writes one bundle, plus a temp folder it removes.
# Redaction is best effort.

set -u
export LC_ALL=C SYSTEMD_PAGER= SYSTEMD_COLORS=0
PATH=$PATH:/usr/local/sbin:/usr/sbin:/sbin
umask 077

DAYS=7
OUT=$PWD
MODE=bundle
while [ $# -gt 0 ]; do
  case $1 in
    --days) DAYS=${2:-}; shift 2 || exit 2 ;;
    --out) OUT=${2:-}; shift 2 || exit 2 ;;
    --snapshot|--redact|--group|--problems|--programs) MODE=${1#--}; shift ;;
    -h|--help) sed -n '2,18p' "$0"; exit 0 ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done
case $DAYS in ''|*[!0-9]*) echo "--days needs a whole number" >&2; exit 2 ;; esac
[ "$(uname -s)" = Linux ] || { echo "Run this on the Linux server, not here." >&2; exit 2; }
export DAYS SINCE="$DAYS days ago"
if [ "$(id -u)" -eq 0 ]; then
  echo "This script doesn't run as root or with sudo. Run it as a normal user: bash collect.sh" >&2
  exit 2
fi

have() { command -v "$1" >/dev/null 2>&1; }

redact() {
  sed -E \
    -e '/-----BEGIN [A-Z ]*PRIVATE KEY-----/,/-----END [A-Z ]*PRIVATE KEY-----/c\[REDACTED PRIVATE KEY]' \
    -e 's#(://)[^/@[:space:]]+@#\1[REDACTED]@#g' \
    -e 's/((passw(or)?d|passwd|pwd|passphrase|secret|token|credential|api[_-]?key|access[_-]?key|private[_-]?key)[A-Za-z0-9_-]*["'\'']?[[:space:]]*[=:][[:space:]]*)("[^"]*"|'\''[^'\'']*'\''|[^[:space:],;&]+)/\1[REDACTED]/gI' \
    -e 's/(--?[a-z-]*(password|passwd|passphrase|secret|token|api-?key)[a-z-]*[[:space:]]+)[^[:space:]]+/\1[REDACTED]/gI' \
    -e 's/((mysql|mariadb)[a-z-]*[[:space:]].*-p)[^[:space:]]+/\1[REDACTED]/g' \
    -e 's/(authorization["'\'']?([=:]|[[:space:]]+["'\'']))[[:space:]]*.*/\1 [REDACTED]/I' \
    -e 's/(bearer[[:space:]]+)[A-Za-z0-9._~+\/=-]{8,}/\1[REDACTED]/gI' \
    -e 's/((ro|rw)community6?[[:space:]]+)[^[:space:]]+/\1[REDACTED]/gI' \
    -e 's/AKIA[0-9A-Z]{16}/[REDACTED AWS KEY]/g'
}

# Replace the parts of a log line that vary, so repeats can be counted.
norm() {
  sed -E -e 's/[0-9a-fA-F]{12,}/<hex>/g' -e 's/[0-9]+/N/g' | cut -c1-300 |
    sort | uniq -c | sort -rn
}
export -f norm have
PROBLEMS='error|fail|crit|fatal|panic|segfault|denied|exception|timed ?out|refused|out of memory|no space|corrupt'
# Drop the leading timestamp and, for syslog and journal lines, the host name.
undate() {
  sed -E -e 's/^([A-Z][a-z]{2} +[0-9]+ [0-9:]{8}|[0-9]{4}-[0-9]{2}-[0-9]{2}T[^ ]+) [^ ]+ //' \
    -e 's/^[0-9]{4}[-\/][0-9]{2}[-\/][0-9]{2}[T ][^ ]+ //'
}
group() { undate | norm | head -"${1:-60}"; }
problems() { grep -aiE "$PROBLEMS" | group "${1:-60}"; }
export PROBLEMS; export -f undate group problems

LIMIT=200   # lines kept per command
SECS=60     # seconds allowed per command

clip() { redact | sed -E 's/[[:space:]]+$//' | cut -c1-600 | awk -v n="$LIMIT" 'NR<=n {print} END {if (NR>n) print "[truncated: " NR-n " more lines]"}'; }

# run "title" 'command': record the command, its output, and any failure.
run() {
  local title=$1 cmd=$2 rc
  printf '\n### %s\n$ %s\n' "$title" "$cmd"
  timeout -k 5 "$SECS" bash -c "$cmd" 2>&1 </dev/null | clip
  rc=${PIPESTATUS[0]}
  case $rc in
    0) ;;
    124|137) echo "[timed out after ${SECS}s: output is incomplete]" ;;
    *) echo "[exit status $rc]" ;;
  esac
}
# try tool "title" 'command': the same, or a note when the tool is missing.
try() {
  if have "$1"; then run "$2" "$3"; else printf '\n### %s\n[%s is not installed]\n' "$2" "$1"; fi
}
# Note a check that only the user can do, with sudo.
needs_sudo() { printf '\n### %s\n[needs sudo]\n' "$1"; }
# runf "title" function: the same, for a function in this script.
runf() { printf '\n### %s\n' "$1"; "$2" 2>&1 </dev/null | clip; }

running_services() {
  systemctl list-units --type=service --state=running --no-legend --plain --no-pager 2>/dev/null | awk '{print $1}'
}
prop() { systemctl show "$1" -p "$2" 2>/dev/null | cut -d= -f2-; }

unit_pids() {
  local cg base; cg=$(prop "$1" ControlGroup); [ -n "$cg" ] || return 0
  for base in /sys/fs/cgroup /sys/fs/cgroup/systemd /sys/fs/cgroup/unified; do
    [ -d "$base$cg" ] && find "$base$cg" -name cgroup.procs -exec cat {} + 2>/dev/null
  done | sort -un
}

# Files a process holds open that look like logs.
open_logs() {
  local fd t
  for fd in /proc/"$1"/fd/*; do
    t=$(readlink "$fd" 2>/dev/null) || continue
    case $t in
      /var/log/journal/*|/run/log/journal/*) ;;
      /var/log/*|/*.log|/*/logs/*|/*/log/*) echo "$t" ;;
    esac
  done
}

service_log_map() {
  local u p logs
  for u in $(running_services); do
    logs=$(for p in $(unit_pids "$u"); do open_logs "$p"; done | sort -u | tr '\n' ' ')
    echo "$u | stdout=$(prop "$u" StandardOutput) stderr=$(prop "$u" StandardError) | open log files seen without root: ${logs:-none}"
  done
}

recent_logs() {
  {
    find /var/log -xdev -type f -mtime "-$DAYS" 2>/dev/null
    for p in /proc/[0-9]*; do open_logs "${p#/proc/}"; done
  } | grep -vE '\.(gz|xz|bz2|zst|journal|journal~)$|/(wtmp|btmp|lastlog|faillog|tallylog)|/var/log/(sa|sysstat|apt|installer)/|/var/log/(dpkg|bootstrap|alternatives|dnf[a-z.]*|yum|hawkey)\.log| \(deleted\)$' | sort -u
}

scan_log_files() {
  local f hits n=0
  while IFS= read -r f; do
    [ -f "$f" ] || continue
    [ -r "$f" ] || { echo "== $f: [needs sudo]"; continue; }
    n=$((n + 1)); [ $n -le 80 ] || { echo "[stopped after 80 files]"; break; }
    case $f in *access*log*) continue ;; esac
    hits=$(tail -n 20000 "$f" | problems 8)
    if [ -n "$hits" ]; then echo "== $f"; echo "$hits"; else echo "== $f: no matches"; fi
  done < <(recent_logs)
}

http_status_counts() {
  local f
  while IFS= read -r f; do
    case $f in *access*log*) ;; *) continue ;; esac
    [ -f "$f" ] && [ -r "$f" ] || continue
    echo "== $f (last 20000 lines)"
    tail -n 20000 "$f" | grep -aoE '" [1-5][0-9]{2} ' | tr -d '" ' | sort | uniq -c | sort -rn | head -12
  done < <(recent_logs)
}

# Config files changed after the service using them last started.
stale_configs() {
  local u b ts f hits
  for u in $(running_services); do
    b=${u%.service}; b=${b%%@*}
    ts=$(prop "$u" ActiveEnterTimestamp); [ -n "$ts" ] || continue
    hits=$(for f in "/etc/$b" "/etc/$b.conf" "/etc/default/$b" "/etc/sysconfig/$b" "/etc/${b%d}"; do
      [ -e "$f" ] && find -L "$f" -type f -newermt "$ts" 2>/dev/null
    done | sort -u | head -5)
    [ -n "$hits" ] && echo "$u started $ts; changed since: $(echo $hits)"
  done
  echo "[a service reloaded after the change will also appear here]"
}

# Is this path owned by an installed package? Checks both sides of /usr merge.
packaged() {
  local p=$1 alt
  case $p in /usr/*) alt=${p#/usr} ;; *) alt=/usr$p ;; esac
  if have dpkg-query; then dpkg-query -S "$p" >/dev/null 2>&1 || dpkg-query -S "$alt" >/dev/null 2>&1
  elif have rpm; then rpm -qf "$p" >/dev/null 2>&1 || rpm -qf "$alt" >/dev/null 2>&1
  else return 2; fi
}
pkg_tool() { have dpkg-query || have rpm || { echo "[no dpkg or rpm: package ownership not checked]"; return 1; }; }

# Reads "PID PATH" lines.
odd_programs() {
  local pid exe where n
  while read -r pid exe; do
    [ -n "$exe" ] || continue
    where=host
    grep -qE 'docker|containerd|libpod|kubepods|lxc' "/proc/$pid/cgroup" 2>/dev/null && where=container
    echo "$where $exe"
  done | sort | uniq -c | while read -r n where exe; do
    case $exe in
      *' (deleted)') echo "DELETED BINARY: $exe ($where, $n processes)" ;;
      /tmp/*|/var/tmp/*|/dev/shm/*|/run/user/*|/memfd:*) echo "TEMPORARY LOCATION: $exe ($where, $n processes)" ;;
      *) [ "$where" = container ] && { echo "in a container: $exe ($n processes)"; continue; }
         pkg_tool >/dev/null && ! packaged "$exe" && echo "NOT FROM A PACKAGE: $exe ($n processes)" ;;
    esac
  done
  pkg_tool
}

# Command lines are readable by everyone. A script shows up as its
# interpreter, so look at the arguments as well.
temp_paths() {
  local d
  for d in /proc/[0-9]*; do
    tr '\0' '\n' < "$d/cmdline" 2>/dev/null | head -4 | grep -E '^(/var)?/tmp/|^/dev/shm/' |
      sed "s|^|RUN FROM OR GIVEN A TEMPORARY PATH: pid ${d#/proc/}: |"
  done
}

odd_units() {
  local f
  pkg_tool || return 0
  find /etc/systemd/system /usr/lib/systemd/system /lib/systemd/system /usr/local/lib/systemd/system \
    -maxdepth 1 -type f \( -name '*.service' -o -name '*.timer' -o -name '*.socket' \) 2>/dev/null |
    sort -u | while IFS= read -r f; do
      packaged "$f" || echo "$f | $(grep -m1 '^ExecStart=' "$f")"
    done
}

local_mounts() { findmnt -rn -o TARGET -t ext2,ext3,ext4,xfs,btrfs,zfs,f2fs | sort -u; }

suid_files() {
  local m
  while IFS= read -r m; do
    timeout 120 find "$m" -xdev \( -path /var/lib/docker -o -path /var/lib/containers -o -path /var/lib/containerd -o -path /snap \) -prune \
      -o -type f -perm /6000 -print 2>/dev/null
  done < <({ echo /; local_mounts; } | sort -u) | sort -u
}
odd_suid() {
  local f
  pkg_tool || return 0
  suid_files | while IFS= read -r f; do packaged "$f" || ls -l "$f"; done
}

cron_files() {
  find /etc/crontab /etc/anacrontab /etc/cron.* -type f 2>/dev/null | sort
}
cron_jobs() {
  local f
  cron_files | while IFS= read -r f; do
    case $f in
      */.placeholder) ;;
      /etc/cron.hourly/*|/etc/cron.daily/*|/etc/cron.weekly/*|/etc/cron.monthly/*) echo "== $f (script)" ;;
      *) [ -r "$f" ] || { echo "== $f: [needs sudo]"; continue; }
         echo "== $f"; grep -vE '^[[:space:]]*(#|$)' "$f" ;;
    esac
  done
}

disk_use() {
  local m
  while IFS= read -r m; do
    echo "== $m"
    timeout -k 5 120 du -xh --max-depth=2 "$m" 2>/dev/null | sort -rh | head -15
  done < <({ echo /; local_mounts; } | sort -u | head -10)
}

# Only things any user can see, so it gives the same answer for every user.
# Admins can read more files than others, hence the check on "other" access.
hash_public() {
  local f
  while IFS= read -r f; do
    [ -n "$(find -L "$f" -maxdepth 0 -perm -0004 2>/dev/null)" ] && [ -r "$f" ] &&
      echo "$1 $f $(sha256sum < "$f" | cut -c1-16)"
  done
}
snapshot() {
  {
    systemctl list-unit-files --state=enabled --no-legend --no-pager 2>/dev/null | awk '{print "enabled-unit " $1}'
    # Services that start on demand or per login come and go, so leave them out.
    running_services | grep -vE '^(user@|getty@|serial-getty@|systemd-(hostnamed|timedated|localed)|packagekit|fwupd|udisks2|apt-|dnf-|run-)' | sed 's/^/running-service /'
    ss -Htuln 2>/dev/null | awk '{print "listening " $1, $5}'
    getent passwd | awk -F: '{print "user " $1 " uid=" $3 " shell=" $7}'
    getent group sudo wheel admin | awk -F: '{print "admin-group " $1 " members=" $4}'
    cron_files | hash_public cron
    find /etc/systemd/system -type f 2>/dev/null | hash_public unit-file
    ls /etc/ssh/sshd_config /etc/ssh/sshd_config.d/*.conf /etc/ld.so.preload 2>/dev/null | hash_public config
    suid_files | sed 's/^/suid /'
  } 2>/dev/null | sort -u
}

case $MODE in
  snapshot) snapshot; exit 0 ;;
  redact) redact; exit 0 ;;
  group) group | redact; exit 0 ;;
  problems) problems | redact; exit 0 ;;
  programs) odd_programs; exit 0 ;;
esac

[ -d "$OUT" ] && [ -w "$OUT" ] || { echo "Can't write to $OUT" >&2; exit 2; }
TMP=$(mktemp -d) || exit 1
trap 'rm -rf "$TMP"' EXIT
NAME="server-data-$(uname -n | cut -d. -f1)-$(date +%Y%m%d-%H%M%S)"
D=$TMP/$NAME; mkdir "$D"
step() { echo "  $1" >&2; }
echo "Collecting (read-only, usually a few minutes)..." >&2

step "server details"
{
  echo "collected: $(date)"; echo "ran as: $(id)"; echo "log window: $DAYS days"
  run "Operating system" 'cat /etc/os-release'
  run "Kernel" 'uname -a'
  run "Uptime and load" 'uptime'
  try hostnamectl "Host" 'hostnamectl'
  try systemd-detect-virt "Virtualization (none means physical)" 'systemd-detect-virt; true'
  run "Init system" 'cat /proc/1/comm'
} > "$D/00-server.txt"

step "services"
{
  try systemctl "Overall state" 'systemctl is-system-running; true'
  try systemctl "Running services" 'systemctl list-units --type=service --state=running --no-pager --plain --no-legend'
  try systemctl "Failed units" 'systemctl --failed --no-pager --plain --no-legend'
  try systemctl "Enabled at boot" 'systemctl list-unit-files --state=enabled --no-pager --no-legend'
  try systemctl "Sockets" 'systemctl list-sockets --no-pager'
  try systemctl "Timers" 'systemctl list-timers --all --no-pager'
  have systemctl || run "Services (no systemd)" 'service --status-all 2>&1 || rc-status -a || ls /etc/init.d'
  if have docker; then
    if docker ps >/dev/null 2>&1; then run "Docker containers" 'docker ps -a --format "table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}"'
    else needs_sudo "Docker containers"; fi
  fi
  have podman && run "Podman containers (this user only)" 'podman ps -a' && needs_sudo "Podman containers run by root"
  try kubectl "Kubernetes client present" 'command -v kubectl'
  try pm2 "pm2 present (process list is per user)" 'command -v pm2'
} > "$D/01-services.txt"

step "log files"
{
  have systemctl && runf "Where each running service logs" service_log_map
  needs_sudo "Log files held open by every service"
  run "Is the journal kept across reboots?" 'ls -ld /var/log/journal 2>/dev/null || echo "no /var/log/journal: journal is lost at reboot unless configured otherwise"; cat /etc/systemd/journald.conf /etc/systemd/journald.conf.d/*.conf 2>/dev/null | grep -vE "^(#|$)"'
  run "Largest files in /var/log" 'find /var/log -type f -printf "%s\t%TY-%Tm-%Td\t%u:%g %m\t%p\n" 2>/dev/null | sort -rn | head -60'
  run "Logrotate rules" 'ls -l /etc/logrotate.conf /etc/logrotate.d/'
  run "rsyslog rules" 'grep -hvE "^[[:space:]]*(#|$)" -r /etc/rsyslog.conf /etc/rsyslog.d'
} > "$D/02-logfiles.txt"

step "log problems (last $DAYS days)"
{
  echo "Counted lines have digits replaced by N so repeats group together."
  SECS=120
  try systemctl "Services that restarted on their own" 'systemctl show "*.service" -p Id,NRestarts | awk -F= "/^Id=/{i=\$2} /^NRestarts=/{n=\$2} /^$/{if(n>0)print n,i; n=0} END{if(n>0)print n,i}" | sort -rn'
  # Users outside the adm, systemd-journal or wheel group see only their own lines.
  if ! have journalctl; then printf '\n### Journal\n[journalctl is not installed]\n'
  elif ! journalctl --system -q -n 1 -o cat 2>/dev/null | grep -q .; then needs_sudo "Journal"
  else
    run "Journal errors, grouped" 'journalctl -p err --since "$SINCE" -q --no-pager -o short | group 60'
    run "Journal warnings, grouped" 'journalctl -p warning..warning --since "$SINCE" -q --no-pager -o short | group 40'
    run "Problem words in lines logged as notice or info, grouped (last 200000 lines)" 'journalctl -p notice..info --since "$SINCE" -q --no-pager -o short -n 200000 | grep -iE "error|fail|fatal|panic|denied|exception|timed ?out|refused|no space" | grep -vE "sshd(-session)?\[" | group 40'
    run "Latest errors, with times" 'journalctl -p err --since "$SINCE" -q --no-pager -o short-iso -n 60'
    run "Kernel: memory, disk and hardware" 'journalctl -k --since "$SINCE" -q --no-pager | grep -iE "out of memory|oom-kill|killed process|i/o error|ext4-fs (error|warning)|xfs.*(error|corrupt)|mce:|hardware error|segfault|hung task|link is down|read-only" | tail -60; true'
    run "Reboots" 'journalctl --list-boots --no-pager | tail -10'
    run "SSH: failed logins by address" 'journalctl -t sshd -t sshd-session --since "$SINCE" -q --no-pager -o cat | grep -E "Failed|Invalid user" | grep -oE "from [0-9a-fA-F.:]+" | sort | uniq -c | sort -rn | head -20'
    run "SSH: accepted logins" 'journalctl -t sshd -t sshd-session --since "$SINCE" -q --no-pager -o cat | grep -E "^Accepted" | awk "{print \$2, \$4, \$6}" | sort | uniq -c | sort -rn | head -40'
    run "sudo use, by user" 'journalctl -t sudo --since "$SINCE" -q --no-pager -o cat | grep COMMAND= | awk "{print \$1}" | sort | uniq -c | sort -rn'
  fi
  LIMIT=400
  runf "Problem lines in log files (last 20000 lines of each)" scan_log_files
  runf "Web server status codes" http_status_counts
  { have docker || have podman; } && needs_sudo "Problem lines in container logs"
} > "$D/03-log-problems.txt"

step "configuration checks"
{
  LIMIT=200; SECS=60
  for c in sshd visudo nginx apache2ctl httpd haproxy named-checkconf dovecot squid rsyslogd logrotate; do
    have "$c" && needs_sudo "$c: configuration check"
  done
  for f in $(compgen -c php-fpm | sort -u); do needs_sudo "$f: configuration check"; done
  have sshd && run "sshd: settings as written" 'grep -rhE "^[[:space:]]*[A-Z]" /etc/ssh/sshd_config /etc/ssh/sshd_config.d; true'
  # "postfix check" can create directories, so only read the settings.
  have postconf && run "Postfix: changed settings" 'postconf -n'
  have testparm && run "Samba: syntax" 'testparm -s'
  have promtool && run "Prometheus: syntax" 'promtool check config /etc/prometheus/prometheus.yml'
  try findmnt "fstab" 'findmnt --verify'
  if have systemctl; then
    run "Unit files edited but not reloaded" 'systemctl show "*" -p Id,NeedDaemonReload | awk -F= "/^Id=/{i=\$2} /^NeedDaemonReload=yes/{r=1} /^$/{if(r)print i; r=0} END{if(r)print i}"'
    run "Local changes to units" 'systemd-delta --type=overridden,extended,masked --no-pager; true'
    run "Problems in locally written units" 'find /etc/systemd/system -maxdepth 1 -type f \( -name "*.service" -o -name "*.timer" -o -name "*.socket" \) -print0 | xargs -0 -r systemd-analyze verify'
    runf "Config changed since the service started" stale_configs
  fi
  needs_sudo "TLS certificate expiry"
  run "World-writable files in /etc" 'find /etc -xdev -type f -perm -0002 -ls 2>/dev/null; true'
  run "Permissions on sensitive files" 'ls -l /etc/passwd /etc/shadow /etc/gshadow /etc/sudoers /etc/ssh/sshd_config /etc/ssh/*_key 2>/dev/null; true'
  needs_sudo "Package files changed from the packaged version"
} > "$D/04-configuration.txt"

step "what is running"
{
  SECS=60; LIMIT=400
  try ss "Listening ports" 'ss -tuln'
  needs_sudo "Listening ports with program names"
  try ss "Established connections" 'ss -tn state established | head -100'
  run "Processes (kernel threads left out)" 'ps -eo user:20,pid,ppid,etime,pcpu,pmem,args --sort=-pcpu | awk "NR==1 || (\$2!=2 && \$3!=2)"'
  runf "Programs run from temporary folders" temp_paths
  needs_sudo "Programs that need explaining"
  runf "Unit files not from a package" odd_units
  runf "System cron jobs" cron_jobs
  needs_sudo "Cron jobs of each user, and at jobs"
  run "Accounts that can log in" 'getent passwd | grep -vE "(nologin|false|sync|shutdown|halt)$"'
  run "Accounts with UID 0" 'getent passwd | awk -F: "\$3==0{print \$1}"'
  run "Admin group members" 'getent group sudo wheel admin docker; true'
  needs_sudo "Accounts with an empty password"
  needs_sudo "Authorized SSH keys"
  try last "Recent logins" 'last -n 30'
  runf "SUID and SGID files not from a package" odd_suid
  run "Forced library preload (normally absent)" 'cat /etc/ld.so.preload 2>/dev/null || echo absent'
} > "$D/05-running.txt"

step "storage, memory and CPU"
{
  LIMIT=200
  run "Filesystems" 'df -lhT -x tmpfs -x devtmpfs -x overlay -x squashfs'
  run "Inodes" 'df -li -x tmpfs -x devtmpfs -x overlay -x squashfs'
  run "Block devices" 'lsblk -o NAME,SIZE,TYPE,FSTYPE,MOUNTPOINT,ROTA,MODEL'
  run "Network mounts" 'findmnt -t nfs,nfs4,cifs,ceph,glusterfs,fuse.sshfs || echo none'
  runf "Largest directories (only what this user can read)" disk_use
  needs_sudo "Largest directories, complete"
  SECS=120
  run "Files over 500 MB (root filesystem, only what this user can read)" 'find / -xdev -type f -size +500M -printf "%s\t%TY-%Tm-%Td\t%p\n" 2>/dev/null | sort -rn | head -30'
  SECS=60
  needs_sudo "Deleted files still using space"
  run "Software RAID" 'cat /proc/mdstat 2>/dev/null || echo none'
  have vgs && needs_sudo "LVM"
  have zpool && run "ZFS" 'zpool status; zpool list'
  if have smartctl; then needs_sudo "Disk health"; else printf '\n### Disk health\n[smartctl is not installed]\n'; fi
  have docker && needs_sudo "Docker disk use"
  run "Memory" 'free -h'
  run "Memory detail" 'grep -E "^(MemTotal|MemAvailable|Cached|Slab|SwapTotal|SwapFree|Dirty|Committed_AS|CommitLimit)" /proc/meminfo'
  run "Swap" 'cat /proc/swaps; sysctl vm.swappiness'
  run "Most memory" 'ps -eo user:20,pid,rss,pmem,args --sort=-rss | head -16'
  run "CPU" 'lscpu | grep -E "^(Architecture|CPU\(s\)|Model name|Thread|Core|Socket|Hypervisor)"'
  run "Load average" 'cat /proc/loadavg; echo "CPUs: $(nproc)"'
  try vmstat "Activity over 10 seconds (ignore the first row)" 'vmstat 1 10'
  run "Pressure (share of time stalled)" 'head /proc/pressure/cpu /proc/pressure/memory /proc/pressure/io'
  run "Most CPU (average since each process started)" 'ps -eo user:20,pid,pcpu,etime,args --sort=-pcpu | head -16'
  try sar "CPU history" 'sar -u | tail -40'
  try sar "Memory history" 'sar -r | tail -40'
} > "$D/06-resources.txt"

step "security and monitoring"
{
  needs_sudo "Firewall rules"
  for c in fail2ban-client aa-status auditctl; do
    if have "$c"; then needs_sudo "$c: status"; else printf '\n### %s\n[%s is not installed]\n' "$c" "$c"; fi
  done
  try getenforce "SELinux" 'getenforce'
  try timedatectl "Time sync" 'timedatectl'
  run "Reboot needed" 'ls /run/reboot-required* /var/run/reboot-required* 2>/dev/null || { command -v needs-restarting >/dev/null && needs-restarting -r; } || echo "no marker found"'
  if have apt-get; then
    run "Package lists last refreshed" 'stat -c "%y" /var/lib/apt/periodic/update-success-stamp 2>/dev/null || stat -c "%y" /var/lib/apt/lists'
    run "Pending updates (from the cached lists)" 'apt list --upgradable 2>/dev/null'
    run "Automatic updates" 'apt-config dump | grep -E "APT::Periodic|Unattended-Upgrade::(Allowed-Origins|Automatic-Reboot|Mail)"'
  elif have dnf; then
    needs_sudo "Pending updates"
    run "Automatic updates" 'systemctl is-enabled dnf-automatic.timer dnf-automatic-install.timer; grep -vE "^(#|$)" /etc/dnf/automatic.conf; true'
  elif have yum; then needs_sudo "Pending updates"
  elif have zypper; then needs_sudo "Pending updates"; fi
  run "Kernel settings" 'sysctl net.ipv4.ip_forward net.ipv4.tcp_syncookies net.ipv4.conf.all.rp_filter net.ipv4.conf.all.accept_redirects net.ipv4.conf.all.send_redirects kernel.randomize_va_space kernel.dmesg_restrict kernel.kptr_restrict fs.protected_hardlinks fs.protected_symlinks fs.suid_dumpable'
  run "Monitoring, audit and backup tools found" 'for t in auditctl aide tripwire lynis rkhunter chkrootkit clamscan osqueryi logwatch monit node_exporter prometheus-node-exporter zabbix_agentd zabbix_agent2 telegraf netdata datadog-agent wazuh-control nrpe check_mk_agent sar restic borg duplicity rsnapshot bacula-fd veeamconfig; do command -v $t; done; ls -d /var/ossec /opt/* 2>/dev/null; true'
} > "$D/07-security.txt"

step "snapshot"
snapshot > "$D/snapshot.txt"

FILE=$OUT/$NAME.tar.gz
tar -czf "$FILE" -C "$TMP" "$NAME" || exit 1
echo "Done. Bundle: $FILE" >&2
echo "Review it before sharing: it describes this server in detail." >&2
