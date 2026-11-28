# @rapturedotsh/envy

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
