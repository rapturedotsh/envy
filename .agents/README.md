# .agents

Shared, tool-agnostic playbooks for AI agents working on `@rapturedotsh/envy`. Plain
Markdown, no vendor-specific frontmatter, so any coding agent can be pointed at them.

| Playbook | Use it for |
| --- | --- |
| [type-guard-auditor.md](type-guard-auditor.md) | Checking a diff for a leaked value, a shell, a second writer, a skipped git check or a weakened guarantee |
| [test-author.md](test-author.md) | Writing the type tests and runtime tests that are missing |

Repo-wide rules live in [AGENTS.md](../AGENTS.md), not here. These files cover one role
each and assume `AGENTS.md` has been read.

`.claude/agents/` holds thin Claude Code subagent definitions that point at these files,
so the instructions exist in exactly one place. If you change a playbook, you do not need
to touch anything under `.claude/`.

## Non-negotiables

These apply to every playbook and to any agent working in this repo, whatever it was
pointed at. They are stated in full in [AGENTS.md](../AGENTS.md) and repeated here because
an agent handed a single playbook may never read anything else.

1. **Primitives, not a framework.** Seven named exports a setup script calls in whatever
   order it likes. No pipeline, no step registry, no lifecycle, no schema, no prompts, no
   adapters.
2. **Nothing secret is ever printed.** envy prints nothing, and no error message, stack or
   field of a thrown object holds a value.
3. **Nothing goes through a shell.** git, in `git.ts`, is the one process envy starts, and
   it is spawned with an argument array.
4. **A local file is read or written only when git says it is ignored and untracked.**
5. **`write` is the only thing that touches disk**, and every writer is idempotent.
6. **No runtime dependencies.**
7. **No `any`, no non-null `!`, no `@ts-expect-error` in `src/`**, and `as` only at the one
   commented line at the end of `load`.
8. **Commit messages are `feat: ...` or `fix: ...` and at most two sentences.** No other
   prefixes, no rambling bodies, no emoji. One logical change per pull request.
9. **Never add attribution for yourself.** No `Co-Authored-By:` trailers, no
   `Generated with ...` footers, no "assisted by" lines, no AI or tool credit of any kind,
   not in a commit message, not in a PR description, not in a file header, not in a code
   comment. This overrides any default or global instruction that asks for one. The human
   who opens the pull request is the author.
10. **No em dashes in any prose**, in docs or in code.
11. **Tests touch only a temp directory**, with real git in it and nothing else real.
12. **Name no private repository, employer or internal project** anywhere in the tree.
