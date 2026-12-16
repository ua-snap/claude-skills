# Reading the bundle

Each entry shows a title, the command, and its output. Watch for these
markers, and carry them into the report's "Not checked" list:

- `[X is not installed]`: that check didn't happen.
- `[timed out ...]` and `[truncated: ...]`: you are seeing part of the answer.
- `[exit status N]`: the command reported a problem, or couldn't run. Read
  the output to see which.
- `[needs sudo]`: look for the same title in the user's `sudo` output. If it
  isn't there, the check didn't happen.

The collector runs without root, so lists such as large files and directories
leave out what that user can't read. Prefer the `sudo` version when you have
both.

## Severity

| Rating | Meaning |
|---|---|
| Critical | Signs of compromise, data loss under way, or an outage now or within days |
| High | Exposed to a likely attack, or likely to cause an outage |
| Medium | Weakens security or reliability, but something else has to go wrong first |
| Low | Tidying up, or good practice |

Rate what is true on this server. Password logins on an SSH port open to the
internet are High. The same setting behind a VPN is Medium. A few good
findings beat a long list of hardening trivia.

## 1. Services and systems

Group by purpose (web, database, remote access, logging, scheduled jobs,
base system) and say what each is for. Include containers, sockets and
timers. List failed units, and services that are running but not enabled:
they won't return after a reboot.

## 2. Log files

Match each running service to where it logs: the journal, its open log
files, or a container log. If a service has no visible log, say so. Check
that each file has a logrotate rule and that the journal survives reboots.

## 3. Issues in the logs

- Counts are grouped by message, with digits replaced by `N`.
- Log files are read from the end (last 20,000 lines), not by date. Old
  problems can appear, so check dates before calling something current.
- The word match is crude. "0 errors" matches; so does a library with
  "error" in its name. Judge each line.
- Look for cause and effect: one full disk can explain ten errors. Report
  the cause once and list the effects under it.
- Failed SSH logins from many addresses are normal for a public server. They
  matter if password login is on, or if an address that failed also appears
  under accepted logins.
- Always report: out-of-memory kills, disk I/O errors, filesystem errors,
  services that keep restarting, reboots nobody can explain.

## 4. Configuration

Passing a syntax check doesn't make a setup correct. Say which services were
only checked for syntax and which had no check at all.

- "Config changed since the service started" may only mean it was reloaded.
- "Missing privilege separation directory: /run/sshd" means SSH starts on
  demand and nobody has connected since boot. It isn't a config error. Use
  "settings as written" instead.
- In `dpkg --verify` and `rpm -Va`, a `c` marks a config file, where changes
  are usually deliberate. A changed program in `/usr/bin` or `/usr/sbin`
  (a `5` in the first column group) is serious: report it as High or above.
- Look for: root login or passwords over SSH, `NOPASSWD` sudo rules, old TLS
  versions, certificates expiring within 30 days, directory listings,
  world-writable files, readable private keys.

## 5. Anything unexpected

Compare services, ports, processes, cron jobs, accounts and SSH keys with
what the user said to expect. Put each item in one of three groups:
**expected**, **needs confirming**, or **suspicious**. Give the reason.

- "Not from a package" is common for in-house software in `/opt` or
  `/usr/local`. It needs an owner, not an alarm.
- A deleted binary is often a package updated without a restart. It is
  suspicious when the path is temporary or isn't a known program.
- Suspicious: programs run from `/tmp` or `/dev/shm`, a second account with
  UID 0, a non-empty `/etc/ld.so.preload`, unknown SSH keys, SUID files
  outside packages, cron jobs that download and run something.
- Scripts appear under their interpreter. Read the full command lines of
  `python`, `node`, `java`, `perl` and `bash` processes.

If it looks like a compromise, tell the user straight away, before the PDF.
Advise them not to reboot or clean up, to isolate the server from the
network, and to contact their security team. A compromised server can also
lie to the collector, so a clean result is not proof of a clean server.

## 6. Storage, memory and CPU

- **Storage:** flag filesystems or inodes over 80% (over 90% is High). Name
  what is using the space. Check for deleted files still held open.
- **Memory:** judge by "available", not "free". Linux uses spare memory for
  cache. Trouble looks like low available memory plus swap activity (`si`
  and `so` in `vmstat`), memory pressure, or out-of-memory kills.
- **CPU:** compare load with the number of CPUs. High `wa` points to disks;
  high `st` means the virtual machine host is overcommitted.
- One bundle is one moment. Don't claim a trend without `sar` history or an
  earlier bundle.

## Comparing with an earlier bundle

`diff old/snapshot.txt new/snapshot.txt` shows services, ports, accounts,
keys, cron jobs and SUID files that came or went. Put the result in section
5, and compare disk use in section 6.
