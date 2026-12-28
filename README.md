# @rapturedotsh/envy

Layered JSON env files for a repository. A committed `envy.json` lists every key, a profile
changes a few, each developer keeps their own values in a gitignored `envy.local.json`, and
a short script of yours turns the merged result into the `.env` files your apps read.

```bash
pnpm add -D @rapturedotsh/envy
```

No runtime dependencies, Node 22 or newer, ESM.

## Contents

- [What it is, and is not](#what-it-is-and-is-not)
- [The files](#the-files)
- [The format](#the-format)
- [A setup script](#a-setup-script)
- [API](#api)
- [The git check](#the-git-check)
- [It never prints a value](#it-never-prints-a-value)
- [Migrating from 0.2](#migrating-from-02)
- [Examples](#examples)
- [Contributing](#contributing)
- [License](#license)

## What it is, and is not

envy reads and merges a handful of JSON files, writes a value into a local one, and renders
a dotenv file. That is all of it: seven exports and nothing to configure.

It does not ask anybody anything. There is no prompt, no schema and no list of steps. The
committed `envy.json` is the list of keys, a blank in it is what a developer has to fill
in, and everything else a setup needs (starting containers, waiting for them, generating a
secret, capturing a key one of them prints) is a few lines of your own script, where you
can read it.

## The files

All of them sit in one directory, the root of the repository unless you say otherwise.
Later wins:

| | File | Committed | Holds |
| --- | --- | --- | --- |
| 1 | `envy.json` | yes | every key that exists, with the values everybody shares |
| 2 | `envy.<profile>.json` | yes | what a profile changes, such as `envy.e2e.json` |
| 3 | `envy.local.json` | no | this developer's own values and secrets |
| 4 | `envy.<profile>.local.json` | no | this developer's own values for that profile only |
| 5 | the environment | | a variable of the same name wins over every file |

This is the layering of Vite's `.env` modes, in JSON: the same four files, and a real
environment variable winning over all of them. One difference is deliberate: here a
developer's own `envy.local.json` wins over a committed profile, where Vite puts
`.env.[mode]` above `.env.local`. A value that has to win inside one profile alone goes in
`envy.<profile>.local.json`.

`envy.json` is the list of every key. A key in any other file that `envy.json` does not
have is an error naming the file and the key, which is what turns a typo into a failure
rather than a value nothing reads. A value of `""` in `envy.json` means each developer
fills it in.

A blank in a local file is a gap still to fill rather than a value, so it never hides a
value from a file beneath it. A blank in a committed profile is a value like any other: it
says that under this profile, each developer brings their own.

The profile comes from the `profile` option, or from `ENVY_PROFILE` when the call gives
none. `profile: ""` asks for no profile, whatever `ENVY_PROFILE` says. A profile name is
lowercase letters, digits and dashes, starting with a letter or a digit, and `local` is
not one.

Every local file has to be gitignored. One line covers all of them:

```gitignore
*.local.json
```

## The format

Plain JSON, the way `package.json` and `vercel.json` are: no comments, no trailing commas.
One flat object, whose keys are env names exactly as they are written
(`^[A-Za-z_][A-Za-z0-9_]*$`) and whose values are strings.

```json
{
  "API_URL": "http://localhost:4000",
  "DATABASE_URL": "postgres://postgres:postgres@localhost:5432/app",
  "PORT": "3000",
  "STRIPE_SECRET_KEY": ""
}
```

No sections, no nesting, no conversion of names and no schema. A port is `"3000"`, not
`3000`, because an env file holds strings and so does this. Anything else is an error
naming the file and the key, or the line and column of a syntax error, and never a value.

## A setup script

```ts
// scripts/setup.ts
import { randomBytes } from "node:crypto";
import { env, init, load, missing, set, write } from "@rapturedotsh/envy";

// The first run creates envy.local.json, holding every key that is still blank.
init();

// envy generates nothing. Your script does, once, and keeps it.
if (load().SESSION_SECRET === "") {
  set("SESSION_SECRET", randomBytes(32).toString("base64url"));
}

const values = load();

write("services/api/.env", env({
  DATABASE_URL: values.DATABASE_URL,
  SESSION_SECRET: values.SESSION_SECRET,
  STRIPE_SECRET_KEY: values.STRIPE_SECRET_KEY,
}));

write("apps/web/.env.local", env({
  NEXT_PUBLIC_API_URL: values.API_URL,
}, { header: "Everything here reaches the browser." }));

const blank = missing(values);

if (blank.length > 0) {
  console.error(`Fill these in, in envy.local.json: ${blank.join(", ")}`);
  process.exit(1);
}
```

Run it twice and the second run writes nothing at all: `set` keeps the secret it already
has, and `write` leaves a file that already holds exactly this alone.

## API

Everything is a named export, and everything is synchronous.

```ts
import { env, EnvyError, init, load, missing, set, write } from "@rapturedotsh/envy";
```

### `load(options?)`

Reads the files, merges them in order, lets the environment win, and returns the result as
a frozen object of strings, in the order `envy.json` has the keys.

```ts
const values = load();
const e2e = load({ profile: "e2e" });
const typed = load<"API_URL" | "DATABASE_URL">();
```

| Option | Default | |
| --- | --- | --- |
| `cwd` | `process.cwd()` | where the files are |
| `profile` | `ENVY_PROFILE` | which profile to layer in, `""` for none |
| `base` | `true` | `false` reads only the local files and the environment, skipping `envy.json` and `envy.<profile>.json`, and with them the unknown key check |
| `env` | `true` | `false` leaves the environment out |

A missing file is fine, except `envy.json` while `base` is `true`. Only names some file has
are looked up in the environment, because envy cannot know which of everything else in it
is meant for this.

The type parameter names the keys for the compiler, so `values.API_ULR` does not compile.
It checks nothing at run time: `envy.json` is what says which keys exist.

### `missing(values)`

The names whose value is `""`, in order. Names only, so the result is safe to print.

### `set(key, value, options?)`

Writes one value into `envy.local.json`, or into `envy.<profile>.local.json` with a
profile, creating the file if it is not there. It refuses a key `envy.json` does not have.

This is for what a script makes or captures rather than what a person types: a secret it
generated, an admin key a container printed. The file comes out the same way every time:
the keys in `envy.json`'s order, then any others, two spaces, a trailing newline. Setting
the value a file already holds writes nothing. Returns whether it wrote.

Options are `cwd` and `profile`, as for `load`.

### `init(options?)`

Creates the local file, holding every key that is still `""` once the committed files are
merged, each set to `""`, so a new developer has the list of what to fill in. For a
profile's local file, what `envy.local.json` already fills in is left out. It never
touches a file that is already there. Returns whether it created one.

Options are `cwd` and `profile`, as for `load`.

### `env(vars, options?)`

Renders a dotenv file, in the order the variables are given:

```ts
env({ PORT: "3000", GREETING: "two words" }, { header: "For apps/web." });
```

```dotenv
# Generated by envy. Run the setup again rather than editing this file.
# For apps/web.

PORT=3000
GREETING="two words"
```

A value is left bare where that changes nothing, and otherwise double quoted with
backslash escapes, which is the one form shells, dotenv parsers and docker compose all read
the same way. A value of `undefined` is left out, which is not the same as `""`: absent
falls back to a default, empty overrides it. The first line is always written, and
`header` is a note of one or more lines under it.

### `write(path, content)`

Writes a string to a file, creating its directory. A file that already holds exactly this
is left alone, so a second run changes no mtime and wakes no watcher. Returns whether it
wrote.

### `EnvyError`

Everything envy refuses, it refuses with an `EnvyError`. Its message names files and keys,
and never a value, so a script can print it as it is. Anything else that escapes is a bug.

## The git check

Before reading a local file that is there, and before `set` or `init` writes one, envy asks
git two things about it:

- `git ls-files --error-unmatch <file>` has to fail, because a local file that is committed
  has already leaked.
- `git check-ignore -q <file>` has to succeed, because one that is not ignored is a
  `git add .` away from it.

Otherwise it throws an `EnvyError` saying the file is committed or must be gitignored.
Asking git rather than reading `.gitignore` means every rule git applies counts: nested
ignore files, negations, `.git/info/exclude` and the global excludes file. git is spawned
directly with an argument list, never through a shell. Outside a git work tree, or where
git is not installed, there is nothing to commit the file to and the check is skipped.

## It never prints a value

envy writes nothing to stdout or stderr, ever. No message, stack or field of anything it
throws contains a value, and the suite checks that with a secret-looking value in a file
broken in each of the ways the parser refuses.

That includes a syntax error. `JSON.parse` would say
`Unexpected token ... "sk_test_..." is not valid JSON`, quoting the input, so envy reads
its files with a small parser of its own and reports a line and a column instead.

## Migrating from 0.2

0.3 is a different, much smaller package. There is no automatic migration, and it takes a
few minutes by hand.

| 0.2 | 0.3 |
| --- | --- |
| `config.yml` | `envy.local.json` |
| `config.template.yml` | `envy.json`, with every key and the shared values |
| `section.key` in YAML | one flat env name, such as `STRIPE_SECRET_KEY` |
| `defineConfig` and the schema | gone: `envy.json` is the list of keys |
| prompts, `ask` | gone: `init`, then the developer fills in `envy.local.json` |
| `generate` | your script makes the value and keeps it with `set` |
| `cfg.capture` | your script reads the output and keeps it with `set` |
| `cfg.get`, `cfg.env` | `load()`, then plain property access |
| `envy.env` | `env`, flat: a group becomes a `header` note on a file of its own |
| the `yaml`, `json` and `text` formats | `JSON.stringify` or a template string, then `write` |
| `envy.write` and verify mode | `write`, which returns whether it wrote |
| `envy.cmd`, `envy.check`, `envy.wait` | `execFileSync`, `fetch` and a loop in your script |
| `envy.docker`, `envy.convex` | the CLI itself, through `execFileSync` |
| `envy.ui`, warnings, `defaults` | gone: envy prints nothing |
| `parseEnv` | gone |
| the `yaml` peer | gone, along with every dependency |

1. Turn `config.template.yml` into `envy.json`: one key per value, named as the env file
   names it, with the shared values filled in and the rest `""`.
2. Turn your `config.yml` into `envy.local.json` the same way, with only your own values.
3. Add `*.local.json` to `.gitignore`, and remove `config.yml` from it if nothing else
   uses that name.
4. Rewrite `scripts/setup.ts` around `load`, `env` and `write`, as in
   [the setup script above](#a-setup-script).
5. Delete `config.yml` and `config.template.yml`.

## Examples

Small fake repositories in [`examples/`](examples), each run in CI:

| | |
| --- | --- |
| [single-app](examples/single-app) | `envy.json`, a local file, one `.env` |
| [monorepo](examples/monorepo) | one root setup writing each app its own file, with its own prefix |
| [profiles](examples/profiles) | `envy.e2e.json` over the same base |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The rules a change has to keep are in
[AGENTS.md](AGENTS.md).

## License

MIT
