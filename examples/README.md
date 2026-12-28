# Examples

Small fake repositories, each showing one thing. They run against `src/` rather than a
build, so they break the moment the public surface moves, which is the point of having
them.

| | | |
| --- | --- | --- |
| [single-app](single-app) | `pnpm example:single` | `envy.json`, a local file, one `.env` |
| [monorepo](monorepo) | `pnpm example:monorepo` | nested keys, and one root setup writing each app its own file, with its own prefix |
| [profiles](profiles) | `pnpm example:profiles` | `envy.e2e.json` over the same base |

All three run in CI, with `pnpm examples`, because they need nothing running.

## What they write

Each one writes into its own directory, and everything it writes is gitignored by the
`.gitignore` next to it: `envy.local.json`, which `init` creates on the first run, and every
`.env`. The committed files are `envy.json`, any `envy.<profile>.json` and the script.

Running them leaves your tree clean, and running them twice writes nothing the second time.
If `git status` disagrees after a run, that is a genuine bug in idempotence and worth an
issue.
