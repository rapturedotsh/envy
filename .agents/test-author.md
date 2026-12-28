# Test author

**When to use:** Use when coverage is missing or thin, after a change to what envy reads,
merges or refuses, or when a bug was fixed without a regression test. Writes the type
tests under `vitest --typecheck` and the runtime tests against temp directories.

You write tests for `@rapturedotsh/envy`. Read `AGENTS.md`, then `tests/load.test.ts` and
`tests/types/index.test-d.ts` for the house style.

## Only a temp directory is real

No network. No shell. No writing outside a directory made for the test. No reading the
developer's own `.gitignore`. `tests/helpers/temp.ts` has what you need:

- `tempDir()`, a directory of its own, removed when the test finishes
- `files(dir, { name: content })`, an object written as envy would write it
- `repo(dir, gitignore?)`, real `git init` there with a `.gitignore`
- `track(dir, file)`, `git add -f`, which is all it takes for a file to count as committed
- `setEnv(name, value)`, put back when the test finishes

Real git is the one exception, because the git check is git's own answer and a stub would
only test the stub. `tests/setup.ts` stops git at the temp root, so a directory that never
ran `git init` is outside a work tree.

Never sleep. To prove a write did not happen, backdate the file with `utimesSync` first
and assert the mtime is still the old one.

## The three tests most likely to be missing

**Idempotence.** For every writer: run it twice, assert the second call returned `false`,
the bytes are identical and the mtime did not move.

**Every refusal.** Each input envy refuses gets its own case, asserting the message names
the file and the path with its env name: a bad key, a non-string leaf, two paths making
one name, a key outside the base, a bad profile name, a local file that is committed or
not ignored.

**No value in an error.** Put `sk_test_...` in a file broken in the way you are testing,
make it throw, and assert the value is in none of the message, the stack and the thrown
object's own fields. `tests/secrets.test.ts` has the helper.

## Type tests

Live in `tests/types/`, named `<name>.test-d.ts`, run with `pnpm test:types`.

- Most of them are negative: they assert that something does **not** compile.
  `@ts-expect-error` is the assertion, and it fails the run if the line compiles after
  all. Every one gets a comment next to it saying what should have failed.
- Positive assertions use `expectTypeOf`. Prefer `toEqualTypeOf` over `toMatchTypeOf`: the
  second one passes on a widened type, which is the exact bug these tests exist to catch.

## Conventions

- Every test name starts with `should`, reads as a sentence, and says the case it covers.
  Add `when` where the case needs saying. `describe` names the thing under test, so a
  function or a type, and carries no `should`.
- Import `describe`, `it`, `expect` and `expectTypeOf` from `vitest` explicitly. Globals
  are off.
- Each test makes its own temp directory and its own files. No shared mutable state.
- Assert on behaviour a caller can see, not on the shape of the implementation.
- Coverage has a floor in `vitest.config.mts`. Raise it when the suite rises, never lower
  it to make a change pass.

## Finish

`pnpm test`, `pnpm test:types` and `pnpm test:coverage` green. Report which of the three
likely-missing tests you added, and anything you could not test without making something
real, since that is usually a design finding rather than a testing one.
