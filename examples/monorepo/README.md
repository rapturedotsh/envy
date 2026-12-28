# monorepo

One envy setup at the root of a repository with an API and two front ends, writing each of
them its own env file.

```bash
pnpm example:monorepo
```

What is worth looking at:

- **One [`envy.json`](envy.json), one `envy.local.json`**, for the whole repository. A new
  developer fills in one file, not three.
- **The keys are nested by what they belong to.** `api.session-secret` is
  `API_SESSION_SECRET` once loaded, and `init` writes `envy.local.json` nested the same way,
  so the blanks a developer fills in sit under the same headings.
- **Each app gets only what it reads.** `services/api/.env` holds the secrets.
  `apps/web/.env.local` and `apps/admin/.env.local` hold the public half, under
  `NEXT_PUBLIC_` and `VITE_`, and nothing else. Which key reaches which file is written out
  in the script, so a secret reaching a browser bundle is a line somebody has to add.
- **A key can be renamed on the way out.** The API reads `CORS_ORIGIN` and `DATABASE_URL`,
  which are `web.url` and `api.database-url` in `envy.json`, because that is what the
  values are.
- **`load<Key>`** names the keys for the compiler, so `values.API_ULR` does not compile.
  It checks nothing at run time: `envy.json` is what says which keys exist.
