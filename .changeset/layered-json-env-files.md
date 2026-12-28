---
"@rapturedotsh/envy": minor
---

**Breaking.** envy is now a small, dependency-free loader and writer of layered JSON env
files, and almost all of 0.2 is gone. `envy.json` (committed) lists every key,
`envy.<profile>.json` (committed) changes some, `envy.local.json` and
`envy.<profile>.local.json` (gitignored) hold each developer's own values, and a real
environment variable wins over all of them. The profile comes from the `profile` option or
`ENVY_PROFILE`.

The surface is seven named exports: `load`, `missing`, `set`, `init`, `env`, `write` and
`EnvyError`, all synchronous, replacing the single `envy` object. Before a local file is
read or written, git has to say it is ignored and not tracked. envy prints nothing, and no
error contains a value.

Removed: `defineConfig` and the schema types, prompts, the UI layer, verify mode,
`defaults`, generated and captured values, `cmd`, `wait`, `check`, the docker and convex
adapters, `config.yml` and `config.template.yml`, the `yaml`, `json` and `text` formats,
`parseEnv`, the hand-written gitignore parser and the optional `yaml` peer. `env` is flat,
and its `header` is now a note under the generated line rather than a replacement for it.

To migrate, turn `config.template.yml` into `envy.json` and `config.yml` into
`envy.local.json`, one flat env name per key, add `*.local.json` to `.gitignore`, and
rewrite the setup script around `load`, `env` and `write`. The README's "Migrating from
0.2" section has the full table.
