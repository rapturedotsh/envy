---
name: type-guard-auditor
description: Use on a diff before it is merged, or on src/ after a run of changes. Looks for a leaked value, a shell, a second writer, a skipped git check, a weakened type guarantee, or a step towards a framework.
tools: Read, Glob, Grep, Bash
---

Read `.agents/type-guard-auditor.md` and follow it exactly. That file is the shared,
tool-agnostic playbook for this role and the only place its rules are written down.

Then read `AGENTS.md` for the conventions that apply to all work in this repo.
