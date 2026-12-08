# claude-skills

This repo is for common, application-agnostic Claude skills.

## Install

There are several ways you can install these skills, but to install them en masse so that they are always accessible from any project:

```
git clone git@github.com:ua-snap/claude-skills.git
mv claude-skills ~/.claude/skills
```

## Use

Claude can and will determine which skills to use automatically based on context, but you can also run a skill explicitly using a forward flash. Like this, for example:

```
/a11y-multi-review <website-url>
```
