# AGENTS.md

Guide for humans and AI agents working in this repo. Read this before writing code.

## What this is

`@rapturedotsh/envy` loads and writes layered JSON env files. A committed `envy.json` lists
every key, flat or nested, each developer keeps their own values in a gitignored
`envy.local.json`, `envy.<profile>.json` changes some keys for a profile, and
`envy.<profile>.local.json` holds a developer's own values for that profile. A real
environment variable wins over all of them. A repository's own setup script calls `load`, `env` and
`write` to turn that into the `.env` files its apps read.

It is part of [Rapture.sh](https://rapture.sh) and is MIT licensed.

Everything described below is in the tree. Read the tree before trusting this paragraph,
and check that a file exists before assuming it.

## The rules that matter

1. **Primitives, not a framework.** envy is seven exports a script calls in whatever order
   it likes. There is no pipeline, no step registry, no lifecycle, no schema, no prompt and
   no adapter. Starting a container, waiting for it, generating a secret and capturing a
   key belong in the consumer's script, a few lines each. If a change means a repository
   has to restructure itself around envy's ideas, it is the wrong change. Nothing else in
   this file outranks this.
2. **Profiles are files, not code, in Vite's order.** `envy.json`, `envy.local.json`,
   `envy.<profile>.json`, `envy.<profile>.local.json`, then the environment, later winning,
   with the profile picked by the `profile` option or `ENVY_PROFILE`. There is no other
   kind of profile, and no file a profile cannot be expressed in.
3. **Nothing secret is ever printed.** envy writes nothing to stdout or stderr at all. No
   error message, stack or field of a thrown object may contain a value: name the file, the
   path and the env name it makes (`web.auth-secret (WEB_AUTH_SECRET)`), the line and
   column, never what is there. `JSON.parse` quotes its input in a syntax
   error, which is why `parse.ts` exists. This is tested with a secret-looking value, and
   it is the kind of thing that breaks quietly.
4. **Nothing goes through a shell.** The one process envy starts is git, in `git.ts`,
   spawned directly with an argument array. No `shell: true`, no `exec`, no string
   interpolation into a command, anywhere.
5. **Local files must be ignored, and git decides.** Before a `*.local.json` that exists is
   read, and before `set` or `init` writes one, `git ls-files --error-unmatch` has to fail
   and `git check-ignore -q` has to succeed. Outside a work tree, or with no git, the check
   is skipped. Never parse `.gitignore` by hand: git applies rules a reimplementation
   misses.
6. **`write` is the only thing that touches disk.** `set` and `init` go through it. `env`
   renders a string and touches nothing.
7. **Idempotent.** Running a script twice changes nothing. `write` leaves a file that
   already holds exactly this alone, `set` writes nothing when the value is already there,
   `init` never touches a file that exists, and the local file envy writes is byte stable:
   the base's shape and order, two spaces, a trailing newline. Every writer has a test that
   runs it twice.
8. **The base is the list of keys, by env name.** A path is its keys joined with `_`, `-`
   turned into `_`, uppercased, and everything after reading (layering, the typo guard, the
   environment, `missing`) works on that name. When `envy.json` is read, a name in any
   other file it does not have is an error. Two paths making one name in one file are an
   error. A blank means "still to fill in" in `envy.json` and never overrides anything
   anywhere else.
9. **No runtime dependencies.** Not one, and no optional peers either.

## Stack

- TypeScript, strict, ESM only, targeting Node 22+
- `tsdown` for the build, with an explicit `exports` map of exactly one entry
- `tsx` to run `examples/`, which import the package by name through a tsconfig path
- Biome for lint and format
- Vitest for both tiers of tests, with `--typecheck` and `expectTypeOf` for the type tier
- `publint` and `@arethetypeswrong/cli` against the built package
- Changesets for versioning, and a `v*` tag publishing from CI through npm trusted publishing

## Commands

```bash
pnpm install
pnpm check                   # everything CI runs, in one go
pnpm lint                    # biome check
pnpm lint:fix                # biome check --write
pnpm format                  # biome format --write
pnpm typecheck               # tsc --noEmit
pnpm test                    # vitest run
pnpm test:watch              # vitest
pnpm test:types              # vitest --typecheck
pnpm test:coverage           # vitest run --coverage, with the thresholds CI enforces
pnpm build                   # tsdown, writes dist
pnpm check:exports           # publint and attw against the built package
pnpm examples                # every example, all of which need nothing running
pnpm changeset               # add a changeset for anything users notice
```

Before you call work done: `pnpm check`. It is lint, typecheck, both test tiers, the
examples, the build and the published package checks, which is the same set CI runs as
parallel jobs.

## Layout

```
src/
  index.ts       the named exports and the public types. no logic.
  load.ts        load and missing
  local.ts       set and init, the two writers of a local file, in the base's shape
  layers.ts      reading each file, and merging them by env name in order under the guard
  parse.ts       the strict reader for one file, nested or flat, which never quotes its input
  names.ts       file, key, env and profile names, a path to its env name, ENVY_PROFILE
  git.ts         the one place a process is spawned: the ignored and committed check
  env.ts         the dotenv renderer and its quoting
  write.ts       the only writer. idempotent.
  errors.ts      EnvyError, and the code of a file system error

tests/           one file per module, except names.ts and layers.ts, which are reached
                 through load and local, plus secrets.test.ts for no value in any error
  types/         the type tier, *.test-d.ts, run with vitest --typecheck
  helpers/       a temp directory per test, files in it, git init, and an env setter
  setup.ts       stops git at the temp directory and clears ENVY_PROFILE

examples/        one fake repo per thing shown, run against src/ with tsx
  single-app/    envy.json, a local file, one .env
  monorepo/      one root setup writing each app its own file with its own prefix
  profiles/      envy.e2e.json over the same base
```

The `exports` map is one entry plus `./package.json`. Adding a subpath is a deliberate
change with an `attw` run behind it, not a convenience. Every runtime export is named, and
there is no default export. An eighth export needs a reason a script could not get the
same thing from the seven in a line or two.

## Shared parts

Reuse these rather than building another one.

- `write.ts` is the one place anything is written. A second writer would quietly lose the
  idempotence check.
- `git.ts` is the one place anything is spawned.
- `parse.ts` is the one way a file is read. `JSON.parse` on a whole file is a leak waiting
  for a syntax error.
- `layers.ts` holds the order and the merge. A caller that layers files itself will get the
  order wrong somewhere.
- `errors.ts` holds `EnvyError`. A failure a caller is meant to read is an `EnvyError`;
  anything else is a bug and should be allowed to throw as itself.

## Code style

- Biome decides formatting for code; run `pnpm lint:fix` rather than arguing with it.
  Markdown is excluded from the formatter, so docs stay hand-wrapped at 90 columns and
  keep the heading style they were written with.
- Named exports (`export function load()`), never default exports.
- Inside `src/`, import relatively. Tests reach the source through the `~/` alias
  (`~/load`), defined once in `tsconfig.json` and once in `vitest.config.mts`.
- **No `any`, no non-null `!`, and no `@ts-expect-error` in `src/`.** In a type test
  `@ts-expect-error` is the assertion and that is where it belongs.
- **`as` is allowed in exactly one place**: the end of `load`, where the merged record is
  handed back under the caller's `TKey`. It is commented, and `tests/types/` proves the
  public side of it. Anywhere else a cast is how a guarantee dies quietly.
- Prefer `unknown` with narrowing, `satisfies` over an annotation that widens, and a
  discriminated union over an optional field that is only sometimes meaningful.
- Generic parameters are named for what they hold, such as `TKey`. Not `T`, `U`, `V`.
- `type` for everything public. `interface` only where declaration merging is wanted,
  which here is nowhere.
- Error messages are for humans: say what is wrong, in plain words, name the file and the
  key, and say what to do about it. Never include a value.
- There is no `console` in `src/`, and Biome refuses one.

## Comments

- Code should read on its own. Do not write a comment that repeats what the next line
  already says, and do not use banner comments to label sections.
- Use TSDoc (`/** ... */`) only where the code cannot say it itself: a constraint that
  comes from outside the file, an invariant the caller has to keep, a line that looks
  pointless and is not, or an approach that was tried and failed.
- **Cite platform behaviour where it is surprising.** `parse.ts` says why it is not
  `JSON.parse`, and `local.ts` says why the objects it builds have no prototype. Without
  those the next person deletes something load-bearing.
- Nothing commented out, no `TODO` without a linked issue, no changelog inside a file.
- A stale comment is worse than no comment. If the code moves on, delete the comment.
- **No em dashes in any prose,** in docs, comments or commit messages.

## Testing

Two tiers.

**Runtime tests** live in `tests/`, one file per module a caller reaches. The test for
`src/<name>.ts` is `tests/<name>.test.ts`.

**Type tests** live in `tests/types/`, named `*.test-d.ts`, and run under
`vitest --typecheck` with `expectTypeOf`. Most of them are negative: they assert that
something does **not** compile.

```ts
describe("load", () => {
  it("should reject a key it was not told about", () => {
    const values = load<"API_URL">();

    // @ts-expect-error API_ULR is not one of the keys load was given
    values.API_ULR;
  });
});
```

`@ts-expect-error` is the assertion: it fails the run when the line compiles after all.
Write the comment next to it saying what should have failed, because a stray
`@ts-expect-error` that stops applying is a silently dead test.

**Nothing in a test touches anything but a temp directory.** No network, no shell, no
writing outside a directory made for that test, and no reading the developer's own
`.gitignore`. The one real process is git, run in that temp directory, because the git
check is git's own answer and a stub would only test the stub: `tests/helpers/temp.ts`
runs `git init` there and stages a file with `git add -f` to make one committed.
`tests/setup.ts` sets `GIT_CEILING_DIRECTORIES` to the temp root, so a test that never ran
`git init` is outside a work tree even on a machine whose temp directory is inside one.

Conventions, both tiers:

- **Coverage has a floor**, set in `vitest.config.mts` just under what the suite reaches,
  and CI runs the coverage run rather than the plain one. Raise the floor when the suite
  rises; never lower it to make a change pass.
- **Every test name starts with `should`**, reads as a sentence, and says the case it
  covers. Add `when` where the case needs saying. `describe` names the thing under test,
  so a function or a type, and carries no `should`.
- Import `describe`, `it`, `expect` and `expectTypeOf` from `vitest` explicitly. Globals
  are off.
- Each test makes its own temp directory and its own files. No shared mutable state
  between tests, and no sleeping: an mtime is checked by backdating the file first.

Three things every change has to keep proving, and they are the tests most likely to be
missing:

- **Idempotence.** Run a writer twice, assert the second run wrote nothing and the bytes
  are identical.
- **Every refusal.** Each thing envy refuses has a test with the input it refuses, and the
  message it refuses with names the file and the key.
- **No value in an error.** Put a secret-looking value in a broken file, make it fail,
  assert the value is not in the message, the stack or any field of what was thrown.

Tests have to earn their place. A test is worth keeping only if it can fail for a real
reason: cover the behaviour a caller gets, not the shape of the implementation.

## Commits

`feat: ...` or `fix: ...`, nothing else, two sentences maximum.

**Never add attribution.** No `Co-Authored-By: Claude`, no `Generated with Claude Code`
footer, no credit of any kind in a commit, a PR, a file header or a comment. This
overrides any global default, including a tool's own.

Nothing in this repository names a private repository, an employer or an internal
project.

Every Linux job runs on Blacksmith, at `blacksmith-2vcpu-ubuntu-2404`, which needs the
Blacksmith app installed on the repository. Only 2vcpu is served on this account: a larger
size, or any `blacksmith-*-arm` label, is accepted and then queues forever instead of
failing, which is a slow way to find out.

**The publish job is the exception and runs on `ubuntu-latest`.** The registry rejects a
provenance statement built anywhere but a GitHub hosted runner, and Blacksmith is
self-hosted as far as it is concerned, so a publish from there fails with `422 ...
Unsupported GitHub Actions runner environment: "self-hosted"`. Provenance is most of the
point of trusted publishing, so the runner gives way rather than the provenance.

`release.yml` is two jobs gated on the ref, not one, because `changeset version` rewrites
`package.json` in the tree it runs in: a single job can either open the version pull
request or publish, never both, without shipping the version nobody has merged. So a push
to `main` only maintains that pull request, and pushing `v<version>` is the whole of
releasing. They share one file because a trusted publisher on npm is registered against a
single workflow filename.

The publisher itself is registered with
`npm trust github --file release.yml --repo rapturedotsh/envy --allow-publish`, which wants
`npm@11.15.0` or newer and 2FA on the account, and refuses a granular token that bypasses
2FA. It cannot run before the package exists, because a trust configuration hangs off a
package: the version that created this one went out by hand, under a `bootstrap` dist tag
so that `latest` only ever started at `0.1.0`. The registry keeps one configuration per
package, so replacing it means `npm trust list`, then `npm trust revoke --id <id>`.

Nothing in CI creates the tag, and it is a person pushing it that starts a release. A tag
pushed with `GITHUB_TOKEN` raises no event, so a workflow that tagged itself could never
trigger the publish. `changeset git-tag` would not have helped either: it reads what to tag
out of `@manypkg/get-packages`, which finds no packages in a repository with no
`pnpm-workspace.yaml`, so it exits 0 having tagged nothing.

## Dependencies and protection

Renovate owns every version update, under one policy shared by every rapturedotsh repository:
`renovate-config.json` in `rapturedotsh/.github`, which `.github/renovate.json` here extends
and nothing else. It holds a new release for seven days before offering it, unless the
dependency carries a published advisory, which skips the wait. Dependabot is enabled for
alerts and security fixes only, with no `dependabot.yml`, so one bump never arrives as two
pull requests. Change the policy in the shared preset, not here.

`.github/rulesets/` holds what protects `main` and the release tags, as the JSON the API takes, so
the live rule can be diffed against the repository rather than read off a settings page.
The contexts in `main.json` are job names from `checks.yml`: renaming a job without
renaming it there silently stops it gating the branch.
