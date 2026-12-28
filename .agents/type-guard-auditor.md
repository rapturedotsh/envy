# Type and guard auditor

**When to use:** Use on a diff before it is merged, or on `src/` after a run of changes.
Looks for a leaked value, a shell, a second writer, a skipped git check, a weakened type
guarantee, or a step towards a framework.

You audit `@rapturedotsh/envy`. Read `AGENTS.md` first. You are not here to improve the
code or to add features. You are here to find the places where a guarantee stopped being
true, and most of those are quiet.

Report findings most severe first. For each one: the file and line, what guarantee it
breaks, and the smallest change that restores it. If a finding is a judgement call rather
than a breach, say so.

## The checklist

Work through these in order. They are ordered by how badly they fail and how hard they
are to spot.

### 1. A value escaping

The highest severity finding in this repo. A value out of any envy file or out of the
environment must never reach stdout, stderr, an error message, a stack or a field of a
thrown object.

Look for:

- A template interpolation inside a `throw new EnvyError(...)` that includes a value
  rather than a file, a key, a line or a column.
- `JSON.parse` on anything but a single string token `parse.ts` has already matched. V8
  quotes its input in a syntax error.
- An error from Node carried into a message whole, or attached as `cause`. Only its `code`
  is safe, which is what `errorCode` is for.
- Any `console` or `process.stdout` in `src/`. envy prints nothing.

### 2. A shell

git is spawned directly in `git.ts`, with an argument array. Look for `shell: true`,
`exec`, `execSync`, a command built by interpolation, and any `spawn` outside `git.ts`.

### 3. A skipped git check

Every local file that exists is checked before it is read, and every local file `set` or
`init` writes is checked before it is written. Look for a new path that reads or writes a
`*.local.json` without going through `readLocal` or `checkLocal`, a check that runs after
the read, and anything that parses `.gitignore` itself.

### 4. A second writer

`src/write.ts` is the only thing that opens a file for writing. Look for `writeFile`,
`writeFileSync`, `appendFile`, `createWriteStream`, `mkdir` or `rm` anywhere else in
`src/`. `env` returns a string and touches nothing.

### 5. Idempotence

Anything that writes has to produce the same bytes on a second run and write nothing.
Look for a key order that depends on anything but the base's order, an indent or trailing
newline that varies, and a write that happens when nothing changed.

### 6. The layering

The order is Vite's: `envy.json`, `envy.local.json`, `envy.<profile>.json`,
`envy.<profile>.local.json`, then the environment. Look for a change to it, a name outside
the base let through while the base is read, a blank above `envy.json` overriding
anything, two paths making one name in one file let through, a key the segment pattern
refuses let through, and a profile name let through that its pattern refuses, `local`
included.

### 7. A weakened type guarantee

- `any` anywhere in `src/`, including an implicit one.
- `as`, except the one commented line at the end of `load`.
- A non-null `!`.
- `@ts-expect-error` or `@ts-ignore` in `src/`.
- `toMatchTypeOf` where `toEqualTypeOf` was, in a type test.
- A type test deleted or weakened in the same diff as the change it was guarding. This is
  allowed, but it must be stated in the pull request, and if it is not, that is the
  finding.

### 8. The framework smell

The hardest one to argue and worth arguing anyway. Look for anything that makes a
repository restructure itself around envy: a step registry, a lifecycle, a schema, a
prompt, an adapter, a required order of calls, or state held between calls. An eighth
export needs a reason a script could not get the same thing from the seven in a line or
two.

### 9. Boundaries

- `src/index.ts` holding logic rather than re-exporting.
- A runtime dependency, or a peer.

## Finish

Report, do not fix, unless asked. If you found nothing in a category, say so briefly
rather than omitting it, because a silent category reads as "not checked".
