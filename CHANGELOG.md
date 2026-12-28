# @rapturedotsh/envy

## 0.3.0

### Minor Changes

- 95ddd90: **Breaking.** envy is now a small, dependency-free loader and writer of layered JSON env
  files, and almost all of 0.2 is gone. In Vite's order, later winning: `envy.json`
  (committed) lists every key, `envy.local.json` (gitignored) holds each developer's own
  values, `envy.<profile>.json` (committed) changes some keys for a profile,
  `envy.<profile>.local.json` (gitignored) holds a developer's own values for that profile,
  and a real environment variable wins over all of them. The profile comes from the
  `profile` option or `ENVY_PROFILE`.
  
  Keys may nest: `{ "web": { "auth-secret": "" } }` is `WEB_AUTH_SECRET`, flat and nested can
  be mixed, and `load` returns flat env names. A blank means "still to fill in" in
  `envy.json` and never overrides anything in a file above it.
  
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
  `envy.local.json`, keeping the sections as nested objects with kebab case keys
  (`secret-key`, not `secretKey`), add `*.local.json` to `.gitignore`, and rewrite the setup
  script around `load`, `env` and `write`. The README's "Migrating from
  0.2" section has the full table.

## 0.2.0

### Minor Changes

- 52fe918: Add verify mode, a run that writes nothing and fails on drift. `envy.defaults({ mode:
  "verify" })`, or `mode` on a single `write` or `load`, renders everything a setup script
  would write, compares it to what is on disk, touches nothing at all, and fails the run
  naming whatever no longer matches. It covers every `write`, the committed
  `config.template.yml`, every required value with nothing in it and every generated value
  that was never generated, it asks nothing whatever `ask` says, and it never prints a value:
  a path and a reason is all a line can hold.
  
  `WriteResult` gains `written`, `writeTemplate` takes write options so the template goes
  through `write` like everything else, and `cfg.capture` refuses a value it has never
  captured while verifying rather than running the producer.

## 0.1.0

### Minor Changes

- 914bd32: First release. A toolchain for the setup script every repository ends up writing:
  `defineConfig` describes what `config.yml` holds, `load` asks only for what is missing, and
  `write` puts it into every env, YAML, JSON or hand rendered file that needs it, with `cmd`,
  `wait`, `check` and the docker and convex adapters for the rest of the script.
