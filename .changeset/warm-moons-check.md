---
"@rapturedotsh/envy": minor
---

Add verify mode, a run that writes nothing and fails on drift. `envy.defaults({ mode:
"verify" })`, or `mode` on a single `write` or `load`, renders everything a setup script
would write, compares it to what is on disk, touches nothing at all, and fails the run
naming whatever no longer matches. It covers every `write`, the committed
`config.template.yml`, every required value with nothing in it and every generated value
that was never generated, it asks nothing whatever `ask` says, and it never prints a value:
a path and a reason is all a line can hold.

`WriteResult` gains `written`, `writeTemplate` takes write options so the template goes
through `write` like everything else, and `cfg.capture` refuses a value it has never
captured while verifying rather than running the producer.
