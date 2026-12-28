# profiles

A committed `envy.e2e.json` over the same `envy.json`, for a stack that runs the end to end
tests.

```bash
pnpm example:profiles
```

That runs the script twice, once plain and once with the `e2e` profile, and writes `.env`
and `.env.e2e`. Setting `ENVY_PROFILE=e2e` picks the profile the same way, without changing
the command.

What is worth looking at:

- **[`envy.e2e.json`](envy.e2e.json) holds only what the profile changes**: a database of its
  own, the seed switched on, and a key for the local mail stand-in, which is no secret, so
  it is committed and nobody has to fill it in.
- **The plain run reports `EMAIL_API_KEY` as blank, and the e2e run does not**, because the
  profile filled it in. `missing` is about the merged result, not any one file.
- **A key the base does not have is an error.** Add `EMAIL_API_KYE` to `envy.e2e.json` and
  the run fails naming the file and the key, rather than writing a value nothing reads.
- **A developer's own values for this profile alone** would go in `envy.e2e.local.json`,
  which wins over `envy.local.json` and is gitignored the same way.
