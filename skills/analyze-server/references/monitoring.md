# Monitoring and automation

Material for question 7. Answer both halves: what to watch, and yes, most of
it can be automated. Check `07-security.txt` first and recommend only what is
missing. If the organization already has central monitoring, recommend
joining that over adding a new tool.

## What to watch

| Watch for | Tool | Automatic? |
|---|---|---|
| Missing security updates | `unattended-upgrades` (Debian, Ubuntu), `dnf-automatic` (RHEL family) | Yes. Reboots still need a plan |
| Password guessing | SSH keys only, plus `fail2ban` | Yes |
| New services, ports, accounts, system cron jobs | The snapshot timer below | Detection yes, review no |
| Changed system files | AIDE | Detection yes, review no |
| Changes to SSH keys, sudo rules and user cron jobs, and who made them | `auditd`, with logs sent to another machine | Collection yes, review no |
| Disk, memory, CPU, service down | `node_exporter` with Prometheus and Alertmanager, Zabbix, or what the team already runs | Yes |
| Hardening gaps | Lynis | Yes, monthly |
| Certificate expiry | The renewal timer, plus an alert at 21 days | Yes |
| Backups | An alert on failure, and a test restore every quarter | The restore test is manual |

Two rules for the report:

- An alert nobody receives is not monitoring. Name who gets it and how.
- Logs kept only on the server can be erased by whoever breaks in. Recommend
  sending them elsewhere.

## Daily snapshot timer

This runs the collector's `--snapshot` mode every day and compares the result
with an approved baseline. A difference makes the unit fail, so it shows in
`systemctl --failed` and in any tool that watches for failed units. It needs
`diff` (package `diffutils`).

The check itself has no root access: systemd runs it as the
unprivileged `nobody` user. Only the setup needs `sudo`, and the user runs it. Put it
in the report as commands for them.

Set it up after the report's findings are dealt with, so the baseline doesn't
approve a problem:

```bash
sudo install -o root -g root -m 755 collect.sh /usr/local/bin/server-snapshot
sudo install -d -m 755 /etc/server-snapshot

sudo tee /etc/systemd/system/server-snapshot.service >/dev/null <<'UNIT'
[Unit]
Description=Compare this server with its approved baseline

[Service]
Type=oneshot
User=nobody
NoNewPrivileges=yes
Nice=10
IOSchedulingClass=idle
ExecStart=/bin/bash -o pipefail -c '/usr/local/bin/server-snapshot --snapshot | diff -U0 /etc/server-snapshot/baseline.txt -'
UNIT

sudo tee /etc/systemd/system/server-snapshot.timer >/dev/null <<'UNIT'
[Unit]
Description=Daily server baseline check

[Timer]
OnCalendar=daily
RandomizedDelaySec=1h
Persistent=true

[Install]
WantedBy=timers.target
UNIT

sudo systemctl daemon-reload
sudo systemctl enable --now server-snapshot.timer

# Approve the current state. "-u nobody" means this doesn't run as root.
sudo -u nobody /usr/local/bin/server-snapshot --snapshot | sudo tee /etc/server-snapshot/baseline.txt >/dev/null
```

See what changed:

```bash
sudo systemctl start server-snapshot.service
sudo journalctl -u server-snapshot.service -n 50 -o cat
```

After a planned change, review the difference and run the approve command
again. For email, add `OnFailure=` pointing to a unit that sends it; that
needs working mail on the server.

Limits to state in the report:

- Without root it can't see SSH keys, sudo rules, each user's cron jobs, or
  which program owns a port. It does see new ports, accounts, admin group
  members, services, unit files, system cron files and SUID files.
- It notices changes after the fact, up to a day later.
- Someone with root can edit the baseline. Keep a copy elsewhere.

To cover what it can't see, recommend `auditd` rules, which the user adds to
`/etc/audit/rules.d/access.rules` and loads with `sudo augenrules --load`:

```
-w /etc/sudoers -p wa -k access
-w /etc/sudoers.d/ -p wa -k access
-w /root/.ssh/ -p wa -k access
-w /var/spool/cron/ -p wa -k access
```

Add a line for the `.ssh` folder of each person who logs in. Read the results
with `sudo ausearch -k access`. Leave out paths that don't exist.

## Suggested routine

| How often | What |
|---|---|
| Constantly | Resource and service alerts, login blocking |
| Daily | Security updates, snapshot comparison |
| Monthly | Lynis, review of accounts and keys |
| Quarterly | This skill again, compared with the last bundle; a test restore |
