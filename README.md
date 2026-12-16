# claude-skills
This repo is for common, application-agnostic Claude skills.

## Skills

| Skill | What it does |
|---|---|
| [anti-slop-ui](skills/anti-slop-ui/README.md) | Review and fix a web front end so it stops reading as generic AI-generated design: house checklist, project context, pass log, scripted audits. |
| [analyze-server](skills/analyze-server/README.md) | Audit a Linux server and write a PDF report on its services, logs, configuration, resources and security. Runs only when you say "Use the skill Analyze Server". |

Each skill lives in `skills/<name>/` with a `SKILL.md` (what Claude reads),
a `README.md` (an overview for people), and a `CREDITS.md` for any outside
work it draws on.

## Using a skill locally

Link it into your personal skills folder, so Claude Code picks it up in
every project and updates when you pull:

```bash
ln -s ~/repos/claude-skills/skills/anti-slop-ui ~/.claude/skills/anti-slop-ui
```

Or into one project only, at `<project>/.claude/skills/anti-slop-ui`. To
keep a copy that doesn't change when you pull, copy the folder instead of
linking it.
