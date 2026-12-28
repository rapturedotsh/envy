# Security Policy

## Reporting a vulnerability

Please do **not** open a public issue for a security problem.

Report it privately through GitHub:
[Security → Report a vulnerability](https://github.com/rapturedotsh/envy/security/advisories/new).

Include what you found, how to reproduce it, and what an attacker could do with it. Expect
an acknowledgement within a few days.

## Read this first

envy is a development-time library that handles secrets on purpose. It reads them out of
files, writes some of them into a local file, and renders the env files other programs
read. That is its job, so it is worth being precise about where they end up.

**What envy reads and writes, and where:**

- `envy.json` and `envy.<profile>.json`, committed. They list every key and hold the
  values everybody shares. A secret does not belong in them, and envy cannot tell whether
  one is there.
- `envy.local.json` and `envy.<profile>.local.json`, this machine's own values, in plain
  text. They are not encrypted and are not meant to be. envy refuses to read one that git
  would commit, and refuses to write one through `set` or `init` either.
- Whatever your script passes to `write`. Those files are usually gitignored by the
  repository that uses envy. envy does not decide that for you, which is why `env` puts a
  line at the top of each saying it is generated.

**What envy promises not to do:**

- No value is ever printed. envy writes nothing to stdout or stderr, and no error message,
  stack or field of anything it throws contains a value, including for a file that is not
  valid JSON.
- Nothing goes through a shell. The only process envy starts is git, spawned directly
  with an argument array, to ask whether a local file is ignored and whether it is
  tracked.
- Nothing is sent anywhere. envy makes no network request at all. There is no telemetry.
- Files are written with the current process umask and nothing more permissive.

## What does count

- **A secret reaching stdout, stderr, an error, a stack or a field of a thrown object.**
  Including through a syntax error in a file, or a refusal of a key or a value.
- **The git check being wrong in the unsafe direction**, so envy reads or writes a local
  file that git would commit.
- **Command injection.** Any path by which a file name, a profile name, a key or a value
  becomes an executed command or an extra argument to git.
- **Path escape.** A profile name or a key that makes envy read or write outside the
  directory it was given. Profile names are refused outside `^[a-z0-9][a-z0-9-]*$` for
  this reason.
- **Reading a file as code.** Every envy file is data, read by a parser that knows only
  strings and objects of them, and builds nothing but a map of names to strings.
- **Supply chain.** envy has no runtime dependencies and no peers, which is part of why.

## What does not

These are documented behaviour, and reports about them will be closed:

- **The local files are plain text.** They are local development files holding local
  development credentials. Encrypting them would mean a key to manage, which is the
  problem they exist to avoid. If a value is too sensitive to sit in a file on a
  developer's laptop, it does not belong in a local setup at all.
- **Outside a git repository, or without git, there is no git check.** There is nothing to
  commit the file to.
- **A secret in a committed file.** `envy.json` and `envy.<profile>.json` are committed by
  design. envy does not know a key from a random string, and does not guess.
- **A generated file is only as private as where you put it.** envy writes where you ask.
  Ignoring the output is the repository's job.

## Supported versions

The latest published version on npm and `main` are supported. There are no backported
fixes to older majors.

Published tarballs carry [npm provenance](https://docs.npmjs.com/generating-provenance-statements),
so you can verify which commit and which workflow built the version you installed.
