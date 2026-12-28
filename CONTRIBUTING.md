# Contributing to @rapturedotsh/envy

Thanks for being here. You do not need permission to start, though opening an issue first
is a good way to talk something through. A clearer error message, a platform where the git
check answers wrongly, or a sharper example is the most useful place to begin.

## The contract

Read [AGENTS.md](AGENTS.md). It is the actual contract for this repo: layout, code style,
testing conventions, and the rules below in full. Everything here assumes it.

Using an AI agent to help? Point it at `AGENTS.md` and the matching playbook in
`.agents/`. The same rules apply to code it writes, including the one about attribution in
commit messages.

Two rules outrank everything else here.

> **Primitives, not a framework.** envy is seven functions a setup script calls, in the
> order the script chooses. There is no pipeline, no step registry, no lifecycle, no
> schema, no prompt and no adapter. The files are plain JSON, layered in one fixed order.
> If a change means a repository has to restructure itself around envy's ideas, it is the
> wrong change.

> **Nothing secret is printed, and nothing goes through a shell.** envy prints nothing at
> all, no value reaches an error, a stack or anything thrown, and the one process it
> starts is git, with an argument array. Both of these are tested, and both are the kind
> of thing that breaks quietly.

## Good contributions

- **A clearer refusal.** Every error names the file and the key and says what to do. If
  one left you guessing, that is a bug.
- **The git check.** A setup where git says a local file is safe and it is not, or the
  other way round, is worth an issue with the `.gitignore` that caused it.
- **Windows.** Spawning, path handling and line endings are where this breaks first, and
  the people who notice are usually the ones who can fix it.
- **An example.** A shape of repository the three in `examples/` do not cover, as long as
  it runs in CI with nothing running.
- **Documentation.** If something took you an hour to work out, that is a bug in the
  README.

Not sure if an idea fits? Open an issue describing it. That is cheaper than building it
and finding out. The settled non-goals: no prompts, no schema, no pipeline or step DSL, no
adapters around other CLIs, no secret manager, no remote config, no encryption, no process
supervision, and no file format but plain JSON. Each of those is either a few lines in the
script that calls envy, or a different tool.

## Setup

Node 22+ and pnpm 10+. The version is pinned through `packageManager`, so Corepack picks
it up.

```bash
pnpm install
```

```bash
pnpm test:watch
```

`examples/` holds small fake repositories that use the package the way a caller does,
against `src/` rather than a build. It is the quickest way to see a change from the
outside, and every one of them runs in CI:

```bash
pnpm examples
```

Everything they write is gitignored by the `.gitignore` next to it, so running them
leaves your tree clean.

## Checks

Run this before opening a PR, and make sure it passes:

```bash
pnpm check
```

That is lint, typecheck, the test suite with its coverage floor, the type tests, the
examples, the build, and the published package checks (`publint` and `attw`) in one go.
The parts, when one of them fails and you want a shorter loop:

```bash
pnpm lint
```

```bash
pnpm typecheck
```

```bash
pnpm test
```

```bash
pnpm test:types
```

Formatting is Biome's call, not yours: `pnpm lint:fix` rather than arguing with it. A
pre-commit hook formats staged files, so a commit should never fail on formatting alone.

## Tests

Two tiers.

**Runtime tests** live in `tests/`, one file per module a caller reaches. Each test makes
its own temp directory and touches nothing outside it: no network, no shell, no reading
your own `.gitignore`. The one real process is git, run in that temp directory, because
the git check is git's own answer.

**Type tests** live in `tests/types/` and run under `vitest --typecheck`. Most of them are
negative: they assert that `load<"API_URL">().API_ULR` does not compile. A change that
adds type surface is not done until a type test would fail without it.

Every test name starts with `should`. Coverage has a floor in `vitest.config.mts`: raise
it when the suite rises, never lower it to make a change pass. See `AGENTS.md` for the
rest.

Two things every contribution has to keep proving:

- **Idempotence.** Run a writer twice, assert the second run wrote nothing.
- **No value in an error.** Put a secret-looking value in a broken file, assert it is in
  nothing that was thrown.

## Dependencies

The answer is no. envy has no runtime dependencies and no peers, and installing
`@rapturedotsh/envy` must not install anything else.

## Commits

Commit messages are `feat: ...` or `fix: ...` and **at most two sentences**. No other
prefixes, no essays, no emoji.

```
feat: add missing, for the keys still blank after a load
fix: refuse a local file that a negation in .gitignore brings back
```

No `Co-Authored-By:` trailers and no tool or AI attribution footers, in commit messages or
PR descriptions. The person opening the PR is the author.

Branches: `feat/<short-name>` or `fix/<short-name>`, cut from `main`.

## Pull requests

- One logical change per PR.
- Say what it does and why.
- Type tests for new type surface, a regression test for any bug fixed.
- A changeset (`pnpm changeset`) for anything users would notice. Patch for a fix, minor
  for a feature, major for a change to the guarantees in the README.
- Never include a real credential, a real `envy.local.json`, or anything out of one. If
  you do it by accident, say so and rotate the value.
