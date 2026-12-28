## What this changes

<!-- One or two sentences. Link the issue if there is one. -->

## Why

<!-- What problem does it solve? For a spawning or path fix: what actually happens on the
platform you saw it on, and how you know. -->

## Checklist

- [ ] envy is still primitives: no pipeline, no step registry, no schema, no prompts, no
      config a repository has to restructure itself around
- [ ] No value out of an envy file or the environment can reach stdout, an error, a stack
      or anything thrown
- [ ] Nothing new goes through a shell, and git is still the only process
- [ ] A local file is still read or written only once git says it is ignored and untracked
- [ ] `pnpm check` passes
- [ ] New type surface has a type test that fails without the change
- [ ] Bug fixes have a regression test
- [ ] A changeset is included, if users would notice this
- [ ] Commit messages are `feat: ...` or `fix: ...`, two sentences at most

## Idempotence

<!-- Delete if this touches no writer. What you ran twice and what you asserted was
unchanged. -->

## Type tests

<!-- What the new or changed type tests assert. If a guarantee got weaker, say which test
was removed and why. -->

## New dependencies

<!-- None. If not none, why it cannot be avoided, because the answer is usually no. -->
