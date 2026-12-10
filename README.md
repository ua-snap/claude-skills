# claude-skills
This repo is for common, application-agnostic Claude skills.

## Skills

| Skill | Version | What it does |
|---|---|---|
| [anti-slop-ui](skills/anti-slop-ui/README.md) | 1.1.0 | Review and fix a web front end so it stops reading as generic AI-generated design: house checklist, project context, pass log, scripted audits. |

Each skill lives in `skills/<name>/` with a `SKILL.md` (what Claude reads),
its version in the frontmatter (`metadata.version`), a `README.md` (an
overview for people), and a `CREDITS.md` for any outside work it draws on.
Releases are tagged `<name>/vX.Y.Z`.

## Using a skill locally

Link it into your personal skills folder, so Claude Code picks it up in
every project and updates when you pull:

```bash
ln -s ~/repos/claude-skills/skills/anti-slop-ui ~/.claude/skills/anti-slop-ui
```

Or into one project only, at `<project>/.claude/skills/anti-slop-ui`. To pin
a version, check out its tag (`git checkout anti-slop-ui/v1.0.0`) or copy the
folder at that tag.
