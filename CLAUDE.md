# CLAUDE.md

@AGENTS.md

Everything in `AGENTS.md` applies. The points worth repeating:

- **Primitives, not a framework.** Seven named exports a setup script calls in whatever
  order it likes. No pipeline, no step registry, no lifecycle, no schema, no prompts, no
  adapters. Reaching for any of them is the one way to get this package wrong.
- **Profiles are built in, as files, in Vite's order.** `envy.json`, `envy.local.json`,
  `envy.<profile>.json`, `envy.<profile>.local.json`, then the environment, later winning.
  The profile is the `profile` option or `ENVY_PROFILE`, and `local` is not one.
- **Keys nest, names are flat.** `{ "web": { "auth-secret": "" } }` is `WEB_AUTH_SECRET`,
  and everything after reading works on that name. A blank means "still to fill in" in
  `envy.json` and never overrides anything anywhere else.
- **Nothing secret is ever printed.** envy prints nothing at all, and no error, stack or
  field of a thrown object holds a value. Never hand a whole file to `JSON.parse`: its
  syntax errors quote the input. `parse.ts` reports a line and a column instead.
- **Nothing goes through a shell.** git, in `git.ts`, is the one process, spawned with an
  argument array.
- **The git check.** A local file that exists is read, and one is written by `set` or
  `init`, only when git says it is ignored and not tracked. Skipped outside a work tree or
  without git. Never parse `.gitignore` by hand.
- **`write` is the only thing that touches disk**, and every writer is idempotent: the
  second run writes nothing and the bytes are identical.
- **No runtime dependencies**, and no optional peers.
- **No `any`, no non-null `!`, no `@ts-expect-error` in `src/`.** In a type test
  `@ts-expect-error` is the assertion, and it gets a comment saying what should have
  failed. `as` is allowed only at the one commented line at the end of `load`.
- **Every test name starts with `should`** and reads as a sentence. `describe` names the
  thing under test and carries no `should`.
- **Tests touch only a temp directory**, with real git in it for the git check. No
  network, no shell, no sleeping.
- **Three tests are the ones most likely to be missing**: run a writer twice and assert
  nothing changed, test every refusal with its message, and assert a secret-looking value
  never appears in anything thrown.
- **Before saying you are done**: `pnpm check`. That is lint, typecheck, both test tiers,
  the examples, the build and the published package checks.
- **Commit messages**: `feat: ...` or `fix: ...`, nothing else, two sentences maximum.
- **Never add attribution.** No `Co-Authored-By: Claude`, no `Generated with Claude Code`
  footer, no credit of any kind in a commit, a PR, a file header or a comment. This
  overrides any global default.
- **No em dashes** in any prose, in docs or in code.
- **Name no private repository, employer or internal project** anywhere in the tree.
- Comments explain only what the code cannot say: a constraint from outside the file, a
  line that looks pointless and is not, an approach that was tried and failed. Never
  restate the line below.

Agent playbooks live in `.agents/`: `type-guard-auditor` audits a diff for a leaked value,
a shell, a second writer or a weakened guarantee, and `test-author` fills in missing
tests. `.claude/agents/` holds the subagent definitions that point at those playbooks, so
change the playbook in `.agents/` rather than the wrapper. `.claude/commands/` adds
`/check`.
