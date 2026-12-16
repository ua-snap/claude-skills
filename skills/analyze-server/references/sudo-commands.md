# Commands for the user to run with sudo

Claude never runs these. Give the user only the ones whose titles the bundle
marks `[needs sudo]`, drop any that don't apply, and say in a few words what
each group is for. Change `7 days` to the agreed number of days.

Rules for changing or adding a command:

- It only reads. Nothing that writes, restarts, installs or reloads.
- `sudo` goes in front of one standard system tool at a time. Never
  `sudo bash`, `sudo sh`, `sudo su`, or `sudo` on `collect.sh` or any other
  script from this skill.
- The user's own account does the filtering and saving, after the pipe.

Put the chosen commands inside this wrapper, up to about 15 per block. It
hides common secrets and adds the output to one file. The user runs it in the
folder that holds `collect.sh`.

```bash
sudo -v    # asks for your password once
{
echo '### Title of the check'
sudo some-command
} 2>&1 | bash collect.sh --redact | tee -a sudo-output.txt
```

## Containers

```bash
echo '### Docker containers'
sudo docker ps -a --format '{{.Names}} | {{.Image}} | {{.Status}} | {{.Ports}}'
echo '### Docker disk use'
sudo docker system df
echo '### Podman containers run by root'
sudo podman ps -a
echo '### Problem lines in container logs'
for c in $(sudo docker ps --format '{{.Names}}' </dev/null); do echo "== $c"; sudo docker logs --since 168h --tail 20000 "$c" 2>&1 </dev/null | bash collect.sh --problems | head -8; done
```

`--since` takes hours here: 168h is 7 days.

## Logs

```bash
echo '### Log files held open by every service'
sudo find /proc/[0-9]*/fd -lname '*log*' -printf '%p %l\n' 2>/dev/null | grep -vE '/log/journal/|socket:' | while read -r p f; do echo "$(cat "/proc/$(echo "$p" | cut -d/ -f3)/comm" 2>/dev/null) $f"; done | sort -u
echo '### Problem lines in log files only root can read'
for f in $(sudo find /var/log -type f -mtime -7 ! -perm -0004 ! -name '*.gz' ! -name '*.xz' ! -name '*.zst' ! -name '*.journal*' ! -name 'btmp*' ! -path '*/apt/*' -print 2>/dev/null </dev/null); do echo "== $f"; sudo tail -n 20000 "$f" 2>/dev/null </dev/null | bash collect.sh --problems | head -8; done
```

If the bundle marks an access log `[needs sudo]`, use its path here:

```bash
echo '### Web server status codes'
sudo tail -n 20000 /var/log/nginx/access.log | grep -aoE '" [1-5][0-9]{2} ' | tr -d '" ' | sort | uniq -c | sort -rn
```

If the bundle marks the journal `[needs sudo]`:

```bash
echo '### Journal errors, grouped'
sudo journalctl -p err --since '7 days ago' -q --no-pager -o short | bash collect.sh --group
echo '### Journal warnings, grouped'
sudo journalctl -p warning..warning --since '7 days ago' -q --no-pager -o short | bash collect.sh --group
echo '### Problem words in lines logged as notice or info, grouped'
sudo journalctl -p notice..info --since '7 days ago' -q --no-pager -o short -n 200000 | bash collect.sh --problems
echo '### Latest errors, with times'
sudo journalctl -p err --since '7 days ago' -q --no-pager -o short-iso -n 60
echo '### Kernel: memory, disk and hardware'
sudo journalctl -k --since '7 days ago' -q --no-pager | grep -iE 'out of memory|oom-kill|killed process|i/o error|fs.*(error|corrupt)|mce:|hardware error|segfault|hung task|read-only' | tail -60
echo '### Reboots'
sudo journalctl --list-boots --no-pager | tail -10
echo '### SSH: failed logins by address'
sudo journalctl -t sshd -t sshd-session --since '7 days ago' -q --no-pager -o cat | grep -E 'Failed|Invalid user' | grep -oE 'from [0-9a-fA-F.:]+' | sort | uniq -c | sort -rn | head -20
echo '### SSH: accepted logins'
sudo journalctl -t sshd -t sshd-session --since '7 days ago' -q --no-pager -o cat | grep -E '^Accepted' | awk '{print $2, $4, $6}' | sort | uniq -c | sort -rn | head -40
echo '### sudo use, by user'
sudo journalctl -t sudo --since '7 days ago' -q --no-pager -o cat | grep COMMAND= | awk '{print $1}' | sort | uniq -c | sort -rn
```

## Configuration

```bash
echo '### sshd: configuration check'
sudo sshd -t && echo OK
sudo sshd -T | grep -E '^(port|listenaddress|permitrootlogin|passwordauthentication|kbdinteractiveauthentication|pubkeyauthentication|permitemptypasswords|x11forwarding|allowtcpforwarding|maxauthtries|allowusers|allowgroups|denyusers|denygroups|ciphers|macs|kexalgorithms) '
echo '### visudo: configuration check'
sudo visudo -c
sudo grep -rhvE '^[[:space:]]*(#|$)' /etc/sudoers /etc/sudoers.d
echo '### nginx: configuration check'
sudo nginx -t
sudo nginx -T 2>/dev/null | grep -E '^# configuration file|^[[:space:]]*(listen|server_name|root|proxy_pass|ssl_protocols|ssl_certificate|access_log|error_log|server_tokens|autoindex|user|add_header|return|location)[[:space:]]'
echo '### apache2ctl: configuration check'
sudo apache2ctl configtest; sudo apache2ctl -S
echo '### httpd: configuration check'
sudo httpd -t; sudo httpd -S
echo '### haproxy: configuration check'
sudo haproxy -c -f /etc/haproxy/haproxy.cfg
echo '### named-checkconf: configuration check'
sudo named-checkconf -z | tail -20
echo '### dovecot: configuration check'
sudo dovecot -n
echo '### squid: configuration check'
sudo squid -k parse 2>&1 | grep -iE 'error|warn|fatal'
echo '### rsyslogd: configuration check'
sudo rsyslogd -N1
echo '### logrotate: configuration check (debug mode, rotates nothing)'
sudo logrotate -d /etc/logrotate.conf 2>&1 | grep -iE '^error|warning|insecure'
echo '### TLS certificate expiry'
for f in $(sudo find /etc/letsencrypt/live -name cert.pem </dev/null 2>/dev/null; sudo grep -rhsiE '^[[:space:]]*(ssl_certificate|SSLCertificateFile)[[:space:]]' /etc/nginx /etc/apache2 /etc/httpd </dev/null | awk '{print $2}' | tr -d '";' | sort -u); do echo "$f"; sudo openssl x509 -noout -enddate -subject -in "$f" </dev/null; done
```

For PHP-FPM, use the name shown in the bundle: `sudo php-fpm8.3 -t`.

`nginx -t` creates nginx's log files if they are missing. It is the only
command here known to write anything. Mention it when you include it.

These two can take several minutes. Use the one for the distribution:

```bash
echo '### Package files changed from the packaged version'
sudo dpkg --verify | grep -vE '^missing .*/usr/share/(doc|man|locale|info)/'
sudo rpm -Va | grep -vE '^missing .*/usr/share/(doc|man|locale|info|licenses)/'
```

## What is running

```bash
echo '### Listening ports with program names'
sudo ss -tulpn
echo '### Established connections with program names'
sudo ss -tnp state established | head -100
echo '### Programs that need explaining'
sudo find /proc/[0-9]*/exe -maxdepth 0 -printf '%p %l\n' 2>/dev/null | sed 's|^/proc/||; s|/exe | |' | bash collect.sh --programs
echo '### Cron jobs of each user, and at jobs'
sudo grep -rvE '^[[:space:]]*(#|$)' /var/spool/cron
sudo atq
echo '### Accounts with an empty password'
sudo awk -F: '$2==""{print $1}' /etc/shadow
echo '### Authorized SSH keys (fingerprints only)'
for h in $(getent passwd | cut -d: -f6 | sort -u); do sudo test -f "$h/.ssh/authorized_keys" </dev/null && echo "== $h" && sudo ssh-keygen -lf "$h/.ssh/authorized_keys" </dev/null; done
```

If the bundle marks a file in `/etc/cron.d` `[needs sudo]`, add
`sudo cat /etc/cron.d/NAME`.

## Storage

The first command reads the whole disk and can take several minutes. Repeat
it for each local filesystem in `06-resources.txt`.

```bash
echo '### Largest directories, complete'
sudo du -xh --max-depth=2 / 2>/dev/null | sort -rh | head -20
echo '### Files over 500 MB, complete'
sudo find / -xdev -type f -size +500M -printf '%s %TY-%Tm-%Td %p\n' 2>/dev/null | sort -rn | head -30
echo '### Deleted files still using space'
sudo find /proc/[0-9]*/fd -lname '/* (deleted)' ! -lname '/memfd:*' -printf '%p %l: ' -exec stat -Lc '%s bytes' {} \; 2>/dev/null | head -30
echo '### LVM'
sudo vgs; sudo lvs
echo '### Disk health'
for d in $(lsblk -dno NAME,TYPE | awk '$2=="disk"{print $1}'); do echo "== $d"; sudo smartctl -H "/dev/$d" </dev/null; done
```

## Security

```bash
echo '### Firewall rules'
sudo ufw status verbose
sudo firewall-cmd --list-all
sudo nft list ruleset
sudo iptables -S; sudo ip6tables -S
echo '### fail2ban-client: status'
sudo fail2ban-client status
echo '### aa-status: status'
sudo aa-status
echo '### auditctl: status'
sudo auditctl -s; sudo auditctl -l
```

Keep only the firewall tools that fit: `ufw` on Ubuntu, `firewall-cmd` on the
RHEL family, plus `nft`. Use `iptables` where `nft` is missing.

```bash
echo '### Pending updates'
sudo dnf -C -q updateinfo list --security    # RHEL family
sudo dnf -C -q check-update
sudo yum -C -q check-update                  # older RHEL family
sudo zypper --no-refresh list-patches        # SUSE
```
