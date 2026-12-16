# analyze-server

Audits a Linux server and writes a PDF report that answers:

1. What system-level services and systems are running?
2. Which log files are part of that?
3. Are there any issues identified in the logs?
4. Are the services' configuration files set up correctly?
5. Is anything running that we do not expect to be running?
6. How are storage, memory and CPU doing?
7. How can we monitor this system's security proactively, and automate it?

## How to use it

Say:

> Use the skill Analyze Server

or type `/analyze-server`. It is written not to start any other way.

1. Claude asks what the server is for and what should be running on it.
2. It gives you commands that copy a script to the server, run it as your
   normal user, and bring back one `.tar.gz` file.
3. It reads that file, then gives you a list of `sudo` commands for what a
   normal user can't see. You run them and send back the output.
4. It writes the PDF, with findings ranked by severity and commands to fix
   them.

Claude is told never to use `sudo`, and the script refuses to run as root.
You run every `sudo` command yourself, and you decide which fixes to make.

## What you need

- **Server:** Linux with `bash`, and a normal account that may use `sudo`. It works best with
  systemd. Tested on Ubuntu 24.04 and Rocky Linux 9, in containers.
- **Your computer:** Chrome, Chromium, Edge, WeasyPrint or wkhtmltopdf, to
  make the PDF.

## Before you share the results

The bundle, the `sudo` output and the PDF describe the server in detail: accounts, ports,
missing updates. Keep them private and out of git. The script redacts common
password and token patterns, but can't catch every one, so look through the
files before giving them to Claude.

## Files

| File | Purpose |
|---|---|
| [SKILL.md](SKILL.md) | What Claude follows |
| [scripts/collect.sh](scripts/collect.sh) | Runs on the server as a normal user. Read-only |
| [references/sudo-commands.md](references/sudo-commands.md) | The `sudo` commands Claude picks from for you to run |
| [scripts/render-pdf.sh](scripts/render-pdf.sh) | Turns the report into a PDF |
| [assets/report.html](assets/report.html) | Report template |
| [references/analysis.md](references/analysis.md) | How to read the results |
| [references/monitoring.md](references/monitoring.md) | Monitoring advice and a daily check |
